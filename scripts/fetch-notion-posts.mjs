#!/usr/bin/env node
/**
 * Sync the blog Notion database → src/app/data/posts.ts.
 *
 * Requires env:
 *   NOTION_TOKEN              — integration secret
 *   NOTION_BLOG_DATABASE_ID   — blog database id
 *
 * Notion properties (simplified — see docs/NOTION_SYNC.md):
 *   Title (title, required) — 中文主标题; Title (EN) 英文标题; Title (JA) 日文标题.
 *   Category (select, optional — defaults to "Uncategorized"), Tags (multi_select, optional),
 *   Subtitle (rich_text, optional — 中文摘要), Subtitle (EN/JA), Pin, Publish.
 *
 * Slug, excerpt, cover image, and read time are all auto-derived when not explicitly set,
 * so writing a new post only ever requires a Title and a body. The slug stays the same afterwards,
 * whatever happens to the title (scripts/lib/addresses.mjs). To provide the body in more
 * than one language, tag sections with their own paragraph reading exactly `---LANG:EN---` /
 * `---LANG:ZH---` / `---LANG:JA---` — see docs/NOTION_SYNC.md. Untagged posts are treated as a
 * single language and shown regardless of site locale (unchanged legacy behavior).
 */

import path from "path";
import { fileURLToPath } from "url";
import { Client } from "@notionhq/client";
import {
  readProperty,
  fetchAllPages,
  pageToMarkdown,
  formatDateOnly,
  pageCoverUrl,
  slugify,
  excerptFromMarkdown,
  estimateReadTimeMin,
  createNotionToMd,
  splitLocalizedMarkdown,
  buildLocalizedTitleFromNotion,
} from "./lib/notion-helpers.mjs";
import { keepAddresses } from "./lib/addresses.mjs";
import { emitPosts } from "./lib/emit-content.mjs";
import { posts as published } from "../src/app/data/posts.ts";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");

const NOTION_TOKEN = process.env.NOTION_TOKEN;
const DATABASE_ID = process.env.NOTION_BLOG_DATABASE_ID;

const PROPERTIES = {
  title: "Title",
  titleEn: "Title (EN)",
  titleJa: "Title (JA)",
  date: "Date",
  category: "Category",
  tags: "Tags",
  subtitle: "Subtitle",
  subtitleEn: "Subtitle (EN)",
  subtitleJa: "Subtitle (JA)",
  pin: "Pin",
  publish: "Publish",
};

const AUTHOR = {
  name: "Wang Tongyu",
  avatarUrl: "/assets/profile.webp",
  initials: "WT",
  bio: {
    en: "Software engineer. Notes on engineering and everyday life.",
    zh: "软件工程师。记录工程与日常。",
    ja: "ソフトウェアエンジニア。エンジニアリングと日常の記録。",
  },
};

if (!NOTION_TOKEN || !DATABASE_ID) {
  console.error(
    "Missing NOTION_TOKEN or NOTION_BLOG_DATABASE_ID.\nSee docs/NOTION_SYNC.md for setup."
  );
  process.exit(1);
}

const notion = new Client({ auth: NOTION_TOKEN });
const n2m = createNotionToMd(notion, ROOT);

function shouldPublish(props) {
  if (!props[PROPERTIES.publish]) return true;
  return readProperty(props, PROPERTIES.publish) === true;
}

/** Per-language excerpt: Subtitle (中文) / Subtitle (EN) / Subtitle (JA), else auto from body. */
function buildLocalizedExcerpt(body, subtitleZh, subtitleEn, subtitleJa) {
  const excerpt = {};
  if (subtitleEn) excerpt.en = subtitleEn;
  else if (body.en) excerpt.en = excerptFromMarkdown(body.en);
  if (subtitleZh) excerpt.zh = subtitleZh;
  else if (body.zh) excerpt.zh = excerptFromMarkdown(body.zh);
  if (subtitleJa) excerpt.ja = subtitleJa;
  else if (body.ja) excerpt.ja = excerptFromMarkdown(body.ja);
  if (!excerpt.en) excerpt.en = excerpt.zh || excerpt.ja || "";
  return excerpt;
}

async function buildPost(page) {
  const props = page.properties;
  const notionTitle = readProperty(props, PROPERTIES.title) || "Untitled";
  const titleEn = readProperty(props, PROPERTIES.titleEn);
  const titleJa = readProperty(props, PROPERTIES.titleJa);
  const title = buildLocalizedTitleFromNotion(notionTitle, titleEn, titleJa);
  const dateRaw = readProperty(props, PROPERTIES.date) || page.created_time;
  const category = readProperty(props, PROPERTIES.category) || "Uncategorized";
  const subtitleZh = readProperty(props, PROPERTIES.subtitle);
  const subtitleEn = readProperty(props, PROPERTIES.subtitleEn);
  const subtitleJa = readProperty(props, PROPERTIES.subtitleJa);
  const pin = readProperty(props, PROPERTIES.pin) === true;
  const rawBody = (await pageToMarkdown(n2m, page.id)) || "";
  const body = splitLocalizedMarkdown(rawBody);
  const cover = await pageCoverUrl(page, ROOT);

  return {
    id: `notion-${page.id}`,
    slug: slugify(title.en || title.zh || notionTitle),
    title,
    excerpt: buildLocalizedExcerpt(body, subtitleZh, subtitleEn, subtitleJa),
    body,
    category,
    thumbnailUrl: cover || "",
    author: AUTHOR,
    publishedAt: formatDateOnly(dateRaw),
    readTimeMin: estimateReadTimeMin(body.en || body.zh || body.ja || ""),
    featured: pin,
  };
}

async function main() {
  const pages = await fetchAllPages(notion, DATABASE_ID);
  const built = await Promise.all(pages.filter((page) => shouldPublish(page.properties)).map(buildPost));
  const posts = keepAddresses(built, published);

  posts.sort((a, b) => new Date(b.publishedAt) - new Date(a.publishedAt));
  const written = emitPosts(posts, ROOT);
  console.log(`Wrote ${written.posts} posts (${written.bodies} bodies) under src/app/data/`);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
