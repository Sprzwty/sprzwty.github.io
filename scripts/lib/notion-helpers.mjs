// Shared helpers for the Notion → static-data sync scripts
// (fetch-notion-diary.mjs, fetch-notion-posts.mjs, migrate-legacy-posts-to-notion.mjs).

import fs from "fs";
import path from "path";
import { NotionToMarkdown } from "notion-to-md";
import { isPublishedImage, toPublishedImage } from "./images.mjs";

const NOTION_IMAGES_DIR = "public/notion-images";
const HEIC_CONTENT_TYPES = new Set(["image/heic", "image/heif"]);
const HEIC_NAME_RE = /\.(heic|heif)$/i;

async function convertHeicToJpeg(buffer) {
  const { default: heicConvert } = await import("heic-convert");
  const out = await heicConvert({ buffer, format: "JPEG", quality: 0.88 });
  return Buffer.from(out);
}

/** Transient Notion / network failures that are safe to retry. */
const RETRYABLE_NOTION_CODES = new Set([
  "rate_limited",
  "conflict_error",
  "internal_server_error",
  "service_unavailable",
  "notionhq_client_request_timeout",
]);

const RETRYABLE_NETWORK_CODES = new Set([
  "ECONNRESET",
  "ETIMEDOUT",
  "ECONNREFUSED",
  "ENOTFOUND",
  "EAI_AGAIN",
  "EPIPE",
  "EHOSTUNREACH",
  "UND_ERR_CONNECT_TIMEOUT",
  "UND_ERR_SOCKET",
]);

/**
 * True for Notion 429/5xx and common transport failures (empty FetchError, TLS blips).
 * @notionhq/client v2 does not retry these; CI schedules hit them occasionally.
 */
export function isRetryableNotionError(error) {
  if (!error || typeof error !== "object") {
    return false;
  }

  if (typeof error.code === "string") {
    if (RETRYABLE_NOTION_CODES.has(error.code) || RETRYABLE_NETWORK_CODES.has(error.code)) {
      return true;
    }
  }

  if (
    typeof error.status === "number"
    && (error.status === 429 || error.status === 500 || error.status === 502
      || error.status === 503 || error.status === 504)
  ) {
    return true;
  }

  // node-fetch FetchError: type "system", often with an empty message
  if (error.type === "system" || error.name === "FetchError") {
    return true;
  }

  if (error.errno != null || typeof error.syscall === "string") {
    return true;
  }

  return false;
}

function readRetryAfterMs(error) {
  const headers = error?.headers;
  if (!headers) {
    return undefined;
  }

  let raw;
  if (typeof headers.get === "function") {
    raw = headers.get("retry-after");
  } else if (typeof headers === "object") {
    const value = headers["retry-after"] ?? headers["Retry-After"];
    raw = Array.isArray(value) ? value[0] : value;
  }

  if (raw === undefined || raw === null || raw === "") {
    return undefined;
  }

  const seconds = Number(raw);
  if (!Number.isFinite(seconds) || seconds < 0) {
    return undefined;
  }

  return Math.round(seconds * 1000);
}

/** Notion has asked for waits of 47 s; retrying sooner is just refused again. */
const MAX_RETRY_AFTER_MS = 120000;

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Retry a Notion API call with exponential back-off (+ jitter).
 * Honors Retry-After when present (rate limits), up to MAX_RETRY_AFTER_MS.
 * `rateLimitOnly` is for calls that add content: Notion has not run a rate-limited call,
 * but after any other error it may have, and a retry would add the content twice.
 */
export async function withNotionRetry(
  fn,
  {
    maxAttempts = 5,
    initialDelayMs = 1000,
    maxDelayMs = 30000,
    label = "notion request",
    rateLimitOnly = false,
  } = {}
) {
  let lastError;

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      return await fn();
    } catch (error) {
      lastError = error;

      const retryable = rateLimitOnly ? error?.status === 429 : isRetryableNotionError(error);
      if (!retryable || attempt >= maxAttempts) {
        throw error;
      }

      const retryAfterMs = readRetryAfterMs(error);
      const expoMs = Math.min(maxDelayMs, initialDelayMs * 2 ** (attempt - 1));
      const jitterMs = Math.round(expoMs * (0.7 + Math.random() * 0.6));
      const delayMs = retryAfterMs !== undefined
        ? Math.min(MAX_RETRY_AFTER_MS, Math.max(retryAfterMs, jitterMs))
        : jitterMs;

      const code = error.code || error.name || error.type || "error";
      const detail = error.message || "(no message)";
      console.warn(
        `  ⚠ ${label} failed (${code}: ${detail}); retry ${attempt}/${maxAttempts - 1} in ${delayMs}ms`
      );
      await sleep(delayMs);
    }
  }

  throw lastError;
}

/** Run at most `max` calls of the returned function's tasks at once; the rest wait their turn. */
function createLimiter(max) {
  let active = 0;
  const waiting = [];

  return async function limit(task) {
    if (active >= max) {
      await new Promise((resolve) => waiting.push(resolve));
    } else {
      active++;
    }
    try {
      return await task();
    } finally {
      const next = waiting.shift();
      if (next) next(); // hands this slot over, so `active` stays the same
      else active--;
    }
  };
}

/**
 * The part of the Notion client that notion-to-md uses, with retries. The library calls the
 * client directly, so without this a single 429 fails the whole sync. Callers convert every
 * page in parallel; the limit keeps that from flooding the API.
 */
function createBlockReader(notion) {
  const limit = createLimiter(3);
  return {
    blocks: {
      children: {
        list: (args) =>
          limit(() =>
            withNotionRetry(() => notion.blocks.children.list(args), {
              maxAttempts: 8,
              label: "blocks.children.list",
            })
          ),
      },
    },
  };
}

async function downloadImage(url) {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  const contentType = (response.headers.get("content-type") || "").split(";")[0].trim();
  const isHeic = HEIC_CONTENT_TYPES.has(contentType) || HEIC_NAME_RE.test(url.split("?")[0]);
  return { buffer: Buffer.from(await response.arrayBuffer()), isHeic };
}

/**
 * Copies a Notion-hosted image (its `file.url` is a signed URL that expires after
 * ~1h) to `public/notion-images/`, so it survives past the sync run, and returns
 * its stable local path (e.g. `/notion-images/<key>.1600x1200.webp`).
 * Permanent "external" images should never be passed here — use the URL as-is.
 *
 * Every image is re-encoded on the way (see `toPublishedImage`), because photos
 * carry the place, the date and the phone they were taken with. Originals from
 * syncs that did not do this yet are converted in place.
 *
 * Cached by `key` (a stable id, e.g. a block/page id — NOT the signed URL,
 * which changes every time): re-running the sync skips the download if a
 * file for that key already exists. This means replacing the image *inside*
 * an existing Notion block won't pick up the new file automatically; delete
 * the corresponding file under `public/notion-images/` to force a re-fetch.
 */
export async function rehostNotionFile(url, key, rootDir) {
  const dir = path.join(rootDir, NOTION_IMAGES_DIR);
  fs.mkdirSync(dir, { recursive: true });

  const existing = fs.readdirSync(dir).find((name) => name.startsWith(`${key}.`));
  if (existing && isPublishedImage(existing)) return `/notion-images/${existing}`;

  try {
    const source = existing
      ? { buffer: fs.readFileSync(path.join(dir, existing)), isHeic: HEIC_NAME_RE.test(existing) }
      : await downloadImage(url);
    const buffer = source.isHeic ? await convertHeicToJpeg(source.buffer) : source.buffer;
    const { suffix, data } = await toPublishedImage(buffer);
    fs.writeFileSync(path.join(dir, `${key}${suffix}`), data);
    if (existing) fs.unlinkSync(path.join(dir, existing));
    return `/notion-images/${key}${suffix}`;
  } catch (error) {
    console.warn(`  ⚠ failed to rehost image (${key}): ${error.message}. Falling back to the temporary Notion URL.`);
    return url;
  }
}

/**
 * Creates a NotionToMarkdown client that automatically rehosts any directly
 * uploaded ("file"-type) inline image so the exported Markdown never links
 * to an expiring Notion URL. Images embedded via an external link pass
 * through untouched (their URL is already permanent).
 */
export function createNotionToMd(notion, rootDir) {
  const n2m = new NotionToMarkdown({ notionClient: createBlockReader(notion) });

  // Image: alt text = the Notion caption only (rendered as a figure caption by <MarkdownContent>).
  // notion-to-md would otherwise fall back to the file name for external images.
  n2m.setCustomTransformer("image", async (block) => {
    const image = block.image;
    const caption = escapeLinkText(richTextToPlain(image.caption));
    if (image.type === "file") {
      const localPath = await rehostNotionFile(image.file.url, block.id, rootDir);
      return `![${caption}](${localPath})`;
    }
    return `![${caption}](${image.external.url})`;
  });

  // Bookmark / embed / link preview: notion-to-md labels these with the literal block type
  // ("bookmark"). Use the caption, or the bare URL (which <MarkdownContent> renders as a link card).
  for (const type of ["bookmark", "embed", "link_preview"]) {
    n2m.setCustomTransformer(type, async (block) => {
      const { url, caption } = block[type];
      if (!url) return false;
      const label = escapeLinkText(richTextToPlain(caption)) || url;
      return `[${label}](${url})`;
    });
  }

  n2m.setCustomTransformer("link_to_page", async (block) => {
    const target = block.link_to_page;
    const id = target.page_id || target.database_id;
    if (!id) return false;
    const url = `https://www.notion.so/${id.replace(/-/g, "")}`;
    return `[${url}](${url})`;
  });

  return n2m;
}

function richTextToPlain(richText) {
  return (richText || []).map((t) => t.plain_text).join("").trim();
}

/** Keep `[` / `]` in captions from terminating the Markdown link/image label early. */
function escapeLinkText(text) {
  return text.replace(/([[\]])/g, "\\$1");
}

const MAX_SLUG = 60;

/** Turn a title into the last part of an address, cut between two words if it is long. */
export function slugify(text) {
  const words = text
    .trim()
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, "-")
    .replace(/^-+|-+$/g, "");
  if (words.length <= MAX_SLUG) return words || "untitled";
  const end = words.lastIndexOf("-", MAX_SLUG);
  return words.slice(0, end > MAX_SLUG / 2 ? end : MAX_SLUG);
}

/** Read a single Notion property value by its column name, regardless of type. */
export function readProperty(props, name) {
  if (!name || !props[name]) {
    return undefined;
  }
  const prop = props[name];

  switch (prop.type) {
    case "title":
      return prop.title.map((t) => t.plain_text).join("");
    case "rich_text":
      return prop.rich_text.map((t) => t.plain_text).join("");
    case "date":
      return prop.date?.start ?? undefined;
    case "select":
      return prop.select?.name ?? undefined;
    case "multi_select":
      return prop.multi_select.map((item) => item.name);
    case "checkbox":
      return prop.checkbox;
    case "number":
      return prop.number;
    case "url":
      return prop.url ?? undefined;
    default:
      return undefined;
  }
}

/** Fetch every page in a database, following pagination cursors. */
export async function fetchAllPages(notion, databaseId) {
  const pages = [];
  let cursor;

  do {
    const response = await withNotionRetry(
      () =>
        notion.databases.query({
          database_id: databaseId,
          start_cursor: cursor,
        }),
      { label: "databases.query" }
    );
    pages.push(...response.results);
    cursor = response.has_more ? response.next_cursor : undefined;
  } while (cursor);

  return pages;
}

/** Full page body as Markdown (headings, lists, code, images, math — everything notion-to-md supports). */
export async function pageToMarkdown(n2m, pageId) {
  const blocks = await n2m.pageToMarkdown(pageId);
  const result = n2m.toMarkdownString(blocks);
  return (result.parent || "").trim();
}

/** `YYYY-MM-DD`, defaulting to today when the source value is missing. */
export function formatDateOnly(value) {
  if (!value) {
    return new Date().toISOString().slice(0, 10);
  }
  return value.slice(0, 10);
}

/**
 * Best-effort cover image URL from a Notion page's cover.
 * External covers are returned as-is (permanent). Uploaded ("file") covers
 * are rehosted into `public/notion-images/` since Notion's URL expires.
 */
export async function pageCoverUrl(page, rootDir) {
  if (!page.cover) return undefined;
  if (page.cover.type === "external") return page.cover.external.url;
  if (page.cover.type === "file") return rehostNotionFile(page.cover.file.url, `cover-${page.id}`, rootDir);
  return undefined;
}

/** Strip Markdown syntax down to plain text, for auto-generated excerpts. */
export function excerptFromMarkdown(markdown, maxLen = 160) {
  const plain = markdown
    .replace(/```[\s\S]*?```/g, " ")
    .replace(/<\/?[a-zA-Z][^>]*>/g, " ")
    .replace(/!\[[^\]]*\]\([^)]*\)/g, " ")
    .replace(/\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/[#>*_`~-]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  if (plain.length <= maxLen) return plain;
  return `${plain.slice(0, maxLen).trim()}…`;
}

// Also matches a marker glued to the previous paragraph (`上周---LANG:JA---`),
// which Notion's Markdown export produces when the marker is not its own block, and
// markers that Notion changed while typing: "- " starts a list, "--" becomes a long dash.
const LANG_MARKER_RE = /(?:---|^[ \t]*(?:[-*+][ \t]+)?[-–—]+)LANG:(EN|ZH|JA)[-–—]+/gim;

const PLACEHOLDER_COPIES = [
  "this is the english version of the post.",
  "これはこの記事の日本語版です。",
];

/** Notion language-template sentences are not real translations. */
export function isPlaceholderCopy(value) {
  if (!value) return false;
  const normalized = String(value).trim().replace(/[。.]/g, "").toLowerCase();
  return PLACEHOLDER_COPIES.some((item) => item.replace(/[。.]/g, "").toLowerCase() === normalized);
}

/** Drop a leading YYYY-MM-DD / YYYY.MM.DD. The page already shows the date. */
export function stripDatePrefix(value) {
  return String(value).replace(/^(?:\d{4}-\d{2}-\d{2}|\d{4}\.\d{2}\.\d{2})[\s-]+/, "");
}

/** Remove placeholder language sections. Identical copies are not stored twice. */
export function omitPlaceholder(sections) {
  const next = {};
  for (const [key, value] of Object.entries(sections ?? {})) {
    if (typeof value === "string" && value.trim() && !isPlaceholderCopy(value)) next[key] = value;
  }
  if (next.zh && next.en === next.zh) delete next.en;
  if (next.ja && (next.ja === next.zh || next.ja === next.en)) delete next.ja;
  if (!next.en) next.en = next.zh || next.ja || "";
  if (next.zh && next.en === next.zh) next.en = "";
  return next;
}

export function sanitizeTitle(title) {
  const next = {};
  for (const [key, value] of Object.entries(title ?? {})) {
    if (typeof value !== "string") continue;
    const stripped = stripDatePrefix(value).trim();
    if (stripped) next[key] = stripped;
  }
  if (!next.en) next.en = next.zh || next.ja || "";
  return next;
}

/**
 * Splits a single page's Markdown into per-language sections using explicit
 * `---LANG:EN---` / `---LANG:ZH---` / `---LANG:JA---` markers. A marker on its own
 * paragraph is the intended form; one glued to the previous paragraph is still split,
 * and the text before the first marker is kept.
 * Pages that don't use any markers are
 * treated as a single un-tagged block and returned entirely under `en` — content isn't
 * lost, it's just not localized yet, which keeps older un-tagged pages working as-is.
 */
export function splitLocalizedMarkdown(markdown) {
  LANG_MARKER_RE.lastIndex = 0;
  const matches = [...markdown.matchAll(LANG_MARKER_RE)];
  if (matches.length === 0) {
    return omitPlaceholder({ en: markdown.trim() });
  }

  const sections = {};
  // Text before the first marker is the untagged body. A marker glued to the
  // previous paragraph (`上周---LANG:JA---`) must keep that paragraph.
  const lead = markdown.slice(0, matches[0].index).trim();
  for (let i = 0; i < matches.length; i++) {
    const lang = matches[i][1].toLowerCase();
    const start = matches[i].index + matches[i][0].length;
    const end = i + 1 < matches.length ? matches[i + 1].index : markdown.length;
    const text = markdown.slice(start, end).trim();
    if (text) sections[lang] = text;
  }

  if (lead) {
    if (!sections.en || isPlaceholderCopy(sections.en)) {
      sections.en = lead;
    } else {
      sections.en = `${lead}\n\n${sections.en}`;
    }
  }

  // LocalizedText requires `en` as the guaranteed fallback — if the author only tagged
  // ZH/JA sections, borrow one of those rather than leaving `en` empty.
  return omitPlaceholder(sections);
}

/** Combine a required base string with optional ZH/JA overrides into a `LocalizedText`. */
export function buildLocalizedText(base, zh, ja) {
  const result = { en: base };
  if (zh) result.zh = zh;
  if (ja) result.ja = ja;
  return result;
}

/**
 * Build a LocalizedText title from Notion blog properties.
 * Title = 中文, Title (EN) = English, Title (JA) = Japanese.
 */
export function buildLocalizedTitleFromNotion(notionTitle, notionTitleEn, notionTitleJa) {
  const result = {
    en: notionTitleEn || notionTitle,
    zh: notionTitle,
  };
  if (notionTitleJa) {
    result.ja = notionTitleJa;
  }
  return sanitizeTitle(result);
}

/**
 * Map YAML front matter → Notion Title fields (Chinese-primary).
 * title_zh → Title; title / title_en → Title (EN) when both are set.
 */
export function mapTitlesToNotionFields(data) {
  const titleEn = (data.title_en || data.title) ? String(data.title_en || data.title).trim() : "";
  const titleZh = data.title_zh ? String(data.title_zh).trim() : "";
  const titleJa = data.title_ja ? String(data.title_ja).trim() : "";

  const notionTitle = titleZh || titleEn;
  if (!notionTitle) {
    return null;
  }

  return {
    title: notionTitle,
    titleEn: titleZh && titleEn ? titleEn : undefined,
    titleJa: titleJa || undefined,
    matchTitles: [...new Set([notionTitle, titleEn].filter(Boolean))],
  };
}

/**
 * Map YAML front matter → Notion Subtitle fields (Chinese-primary).
 * subtitle_zh → Subtitle; subtitle / subtitle_en → Subtitle (EN) when both are set.
 */
export function mapSubtitlesToNotionFields(data) {
  const subtitleEn = (data.subtitle_en || data.subtitle)
    ? String(data.subtitle_en || data.subtitle).trim()
    : "";
  const subtitleZh = data.subtitle_zh ? String(data.subtitle_zh).trim() : "";
  const subtitleJa = data.subtitle_ja ? String(data.subtitle_ja).trim() : "";

  if (!subtitleZh && !subtitleEn && !subtitleJa) {
    return {};
  }

  return {
    subtitle: subtitleZh || subtitleEn || undefined,
    subtitleEn: subtitleZh && subtitleEn ? subtitleEn : undefined,
    subtitleJa: subtitleJa || undefined,
  };
}

/** Rough reading-time estimate (~200 words/min for English; ~400 chars/min for CJK). */
export function estimateReadTimeMin(markdown) {
  const cjkChars = (markdown.match(/[\u3000-\u9fff\uf900-\ufaff]/g) || []).length;
  const latinWords = markdown.replace(/[\u3000-\u9fff\uf900-\ufaff]/g, "").split(/\s+/).filter(Boolean).length;
  const minutes = cjkChars / 400 + latinWords / 200;
  return Math.max(1, Math.round(minutes));
}

/** Serialize a value as TypeScript source (used when hand-writing generated .ts data files). */
export function toTs(value, indent = 0) {
  const pad = "  ".repeat(indent);
  if (value === undefined) return "undefined";
  if (typeof value === "string") return JSON.stringify(value);
  if (typeof value === "boolean" || typeof value === "number") return String(value);
  if (Array.isArray(value)) {
    if (value.length === 0) return "[]";
    const items = value.map((v) => `${pad}  ${toTs(v, indent + 1)}`).join(",\n");
    return `[\n${items},\n${pad}]`;
  }
  if (typeof value === "object") {
    const entries = Object.entries(value).filter(([, v]) => v !== undefined);
    const body = entries.map(([k, v]) => `${pad}  ${JSON.stringify(k)}: ${toTs(v, indent + 1)}`).join(",\n");
    return `{\n${body},\n${pad}}`;
  }
  return JSON.stringify(value);
}
