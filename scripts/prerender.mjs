/**
 * After `vite build`, write every public page as a real HTML file, with its text, so that
 * search engines, link previews and slow connections don't have to wait for the scripts.
 * The pages are rendered by the site's own components (src/prerender.tsx); in the browser
 * the app replaces them as soon as it is ready (src/main.tsx).
 *
 * Every page becomes both `name.html` and `name/index.html`: GitHub Pages serves the first at
 * /name, without redirecting, and the second at /name/, where older links lead.
 * Unknown addresses get 404.html.
 */
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { createServer } from "vite";
import { posts } from "../src/app/data/posts.ts";
import { isStockCover } from "../src/app/lib/categoryColor.ts";
import { withImageSize } from "../src/app/lib/imageSize.ts";
import { displayTitle, LOCALE_HTML_LANG, pick } from "../src/app/lib/localized.ts";
import { pageTitle, SITE_NAME, SITE_URL } from "../src/app/lib/pageMeta.ts";
import { movedArticles } from "./lib/addresses.mjs";
import { withContentPolicy } from "./lib/content-policy.mjs";

const DIST = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../dist");
const MAX_DESCRIPTION = 180;

function escapeHtml(value) {
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function shorten(text) {
  const line = text.replace(/\s+/g, " ").trim();
  return line.length <= MAX_DESCRIPTION ? line : `${line.slice(0, MAX_DESCRIPTION - 1).trimEnd()}…`;
}

/**
 * Picks the version of the page for this visitor before anything is painted, by the same rules
 * as getInitialLocale() in i18n.tsx and pick() in localized.ts. Without scripts the first one shows.
 */
function languageChoice(languages) {
  if (languages.length < 2) return "";
  return `<style>#root>[data-page]~[data-page]{display:none}</style>
    <script>
      (function (here) {
        var known = ["en", "zh", "ja"], saved, tags = navigator.languages || [];
        try { saved = localStorage.getItem("locale"); } catch (e) {}
        if (!tags.length) tags = [navigator.language || ""];
        var own = known.indexOf(saved) >= 0 ? saved : tags.map(function (tag) { return tag.slice(0, 2).toLowerCase(); })
          .filter(function (language) { return known.indexOf(language) >= 0; })[0] || "zh";
        var shown = [own].concat(known).filter(function (language) { return here.indexOf(language) >= 0; })[0];
        if (shown === here[0]) return;
        var style = document.createElement("style");
        style.textContent = "#root>[data-page]{display:none!important}#root>[data-page=" + shown + "]{display:block!important}";
        document.head.appendChild(style);
      })(${JSON.stringify(languages)});
    </script>`;
}

/**
 * The files a page needs, so that the browser loads them together instead of one after the other.
 * Low priority: the text is there already and only waits for the styles.
 */
function pageFiles(manifest, name, text) {
  const files = new Set();
  const styles = new Set();
  const visit = (key) => {
    const chunk = manifest[key];
    if (!chunk || chunk.isEntry || files.has(chunk.file)) return;
    files.add(chunk.file);
    chunk.css?.forEach((file) => styles.add(file));
    chunk.imports?.forEach(visit);
  };
  visit(`src/app/pages/${name}.tsx`);
  if (files.size === 0) throw new Error(`No build output for ${name}`);
  if (text) visit(`src/app/data/${text}.json`);
  return [
    ...[...styles].map((file) => `<link rel="stylesheet" crossorigin href="/${file}">`),
    ...[...files].map((file) => `<link rel="modulepreload" fetchpriority="low" crossorigin href="/${file}">`),
  ].join("\n    ");
}

function setMeta(html, name, content) {
  const tag = new RegExp(`(<meta (?:name|property)="${name}" content=")[^"]*`);
  if (!tag.test(html)) throw new Error(`index.html has no <meta> tag for ${name}`);
  return html.replace(tag, (_, start) => start + escapeHtml(content));
}

function fillTemplate(template, { title, description, url, image, type = "website", languages, hidden, head = "", content }) {
  let html = template.replace(/<html lang="[^"]*"/, `<html lang="${LOCALE_HTML_LANG[languages[0]]}"`);
  html = html.replace(/<title>[^<]*/, () => `<title>${escapeHtml(title)}`);
  const values = { description, "og:title": title, "og:description": description, "og:type": type, "twitter:title": title, "twitter:description": description };
  if (url) values["og:url"] = url;
  if (image) Object.assign(values, { "og:image": image, "twitter:image": image, "twitter:card": "summary_large_image" });
  for (const [name, value] of Object.entries(values)) html = setMeta(html, name, value);
  html = html.replace(/<link rel="canonical"[^>]*>/, () => (url ? `<link rel="canonical" href="${escapeHtml(url)}" />` : ""));
  const extra = [hidden ? '<meta name="robots" content="noindex" />' : "", languageChoice(languages), head].filter(Boolean).join("\n    ");
  html = html.replace("</head>", () => `  ${extra}\n    </head>`);
  return html.replace(/<div id="root">\s*<\/div>/, () => `<div id="root">${content}</div>`);
}

function write(address, html) {
  const files = address === "" ? ["index.html"] : address === "404" ? ["404.html"] : [`${address}.html`, `${address}/index.html`];
  const page = withContentPolicy(html, { counterUrl: vite.config.env.VITE_GOATCOUNTER_URL?.trim() });
  for (const file of files) {
    const target = path.join(DIST, file);
    fs.mkdirSync(path.dirname(target), { recursive: true });
    fs.writeFileSync(target, page, "utf8");
  }
}

/** Title and description only: for pages without public text, and in case a page can't be rendered. */
function heading({ heading, description }) {
  return `<div class="site-container py-12 sm:py-16"><h1 class="text-3xl sm:text-4xl tracking-tight text-foreground">${escapeHtml(heading)}</h1><p class="mt-2 text-muted-foreground">${escapeHtml(description)}</p></div>`;
}

function articleData(post, { title, description, url, image }) {
  const data = {
    "@context": "https://schema.org",
    "@type": "BlogPosting",
    headline: title,
    description,
    inLanguage: post.languages.map((language) => LOCALE_HTML_LANG[language]),
    datePublished: post.publishedAt,
    dateModified: post.updatedAt ?? post.publishedAt,
    author: { "@type": "Person", name: SITE_NAME, url: `${SITE_URL}/about` },
    mainEntityOfPage: url,
    ...(image ? { image } : {}),
  };
  return `<meta property="article:published_time" content="${post.publishedAt}" />
    <meta property="article:modified_time" content="${data.dateModified}" />
    <script type="application/ld+json">${JSON.stringify(data).replace(/</g, "\\u003c")}</script>`;
}

process.env.NODE_ENV = "production"; // before React is loaded: its development version is slower
const template = fs.readFileSync(path.join(DIST, "index.html"), "utf8");
const manifest = JSON.parse(fs.readFileSync(path.join(DIST, ".vite/manifest.json"), "utf8"));
const vite = await createServer({
  mode: "production",
  logLevel: "error",
  appType: "custom",
  server: { middlewareMode: true, hmr: false, ws: false, watch: null },
  optimizeDeps: { noDiscovery: true },
});

try {
  const { renderPage, translations } = await vite.ssrLoadModule("/src/prerender.tsx");
  const t = translations.en;
  const all = ["en", "zh", "ja"];

  /** The page in each of its languages. One odd page must not stop the others from going live. */
  const render = async (address, languages, meta) => {
    try {
      const versions = await Promise.all(languages.map(async (language) => {
        const html = await renderPage(address, language);
        return `<div data-page="${language}" lang="${LOCALE_HTML_LANG[language]}">${html.replace(/<script\b[\s\S]*?<\/script>/g, "")}</div>`;
      }));
      return versions.join("");
    } catch (error) {
      console.warn(`::warning::${address} goes live without its text: ${error?.message ?? error}`);
      return heading(meta);
    }
  };

  const section = async (address, page, { title, description, text = true, hidden = false }) => {
    const meta = { title: pageTitle(title), heading: title ?? SITE_NAME, description, url: `${SITE_URL}/${address}`, languages: all, hidden };
    if (!text) meta.languages = ["en"];
    const content = text ? await render(`/${address}`, all, meta) : heading(meta);
    write(address, fillTemplate(template, { ...meta, head: pageFiles(manifest, page), content }));
  };

  await section("", "HomePage", { description: "Software engineer. Notes on engineering and everyday life." });
  await section("articles", "ArticlesPage", { title: t.nav.articles, description: t.articles.subtitle(posts.length) });
  await section("about", "AboutPage", { title: t.nav.about, description: t.about.bio1 });
  await section("contact", "ContactPage", { title: t.nav.contact, description: t.contact.subtitle });
  // The diary is personal: its entries stay out of the plain HTML that every robot can read.
  await section("life", "LifePage", { title: t.life.title, description: t.life.subtitle, text: false });
  // Behind a password. Without files of their own, these two would be answered with an error (404).
  await section("fitness", "FitnessPage", { title: t.fitness.title, description: "", text: false, hidden: true });
  await section("deadlines", "DeadlinesPage", { title: t.deadlines.title, description: "", text: false, hidden: true });

  for (const post of posts) {
    const languages = all.filter((language) => post.languages.includes(language));
    if (languages.length === 0) languages.push("en");
    const address = `articles/${post.slug}`;
    const title = displayTitle(post.title, languages[0]);
    const image = isStockCover(post.thumbnailUrl) ? undefined : new URL(withImageSize(post.thumbnailUrl), SITE_URL).href;
    const meta = { title, heading: title, description: shorten(pick(post.excerpt, languages[0])), url: encodeURI(`${SITE_URL}/${address}`), image };
    write(address, fillTemplate(template, {
      ...meta,
      title: pageTitle(title),
      type: "article",
      languages,
      head: `${pageFiles(manifest, "PostDetailPage", `post-bodies/${post.slug}`)}\n    ${articleData(post, meta)}`,
      content: await render(encodeURI(`/${address}`), languages, meta),
    }));
  }

  for (const [from, to] of Object.entries(movedArticles)) {
    if (!posts.some((post) => post.slug === to) || posts.some((post) => post.slug === from)) continue;
    const target = escapeHtml(encodeURI(`/articles/${to}`));
    write(`articles/${from}`, `<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <title>${SITE_NAME}</title>
    <link rel="canonical" href="${SITE_URL}${target}" />
    <meta http-equiv="refresh" content="0; url=${target}" />
  </head>
  <body><a href="${target}">${SITE_URL}${target}</a></body>
</html>
`);
  }

  const missing = { title: pageTitle(t.notFound.title), heading: t.notFound.title, description: t.notFound.desc };
  write("404", fillTemplate(template, {
    ...missing,
    languages: all,
    hidden: true,
    head: pageFiles(manifest, "NotFoundPage"),
    content: await render("/404", all, missing),
  }));
} finally {
  await vite.close();
}
fs.rmSync(path.join(DIST, ".vite"), { recursive: true });
console.log(`Wrote ${posts.length} articles, the section pages and 404.html to dist/`);
