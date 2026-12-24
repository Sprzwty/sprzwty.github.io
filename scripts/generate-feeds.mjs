#!/usr/bin/env node
/**
 * After `vite build`, write dist/feed.xml (RSS 2.0) and dist/sitemap.xml from src/app/data/.
 * Needs Node ≥ 22.18 (imports the site's TypeScript modules via built-in type stripping).
 */

import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import ReactMarkdown, { defaultUrlTransform } from "react-markdown";
import remarkGfm from "remark-gfm";
import { posts } from "../src/app/data/posts.ts";
import { displayTitle, LOCALE_HTML_LANG, pick } from "../src/app/lib/localized.ts";
import { normalizeNotionMarkdown, remarkNotionHtml } from "../src/app/lib/remarkNotion.ts";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const DIST = path.join(ROOT, "dist");
const SITE_URL = "https://sprzwty.github.io";
const SITE_TITLE = "Wang Tongyu";
const SITE_DESCRIPTION = "Personal blog of Wang Tongyu — engineering notes, thoughts, and life.";

/** Nearly every article exists in this language, so the feed uses it wherever it can. */
const FEED_LANGUAGE = "zh";
/** Feed readers keep the older articles themselves. */
const FEED_LENGTH = 20;
/** A single one of these characters would make the whole feed unreadable. */
const NOT_ALLOWED_IN_XML = /[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]/g;

function escapeXml(str) {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function toRfc2822(dateStr) {
  const date = new Date(`${dateStr}T00:00:00Z`);
  return Number.isNaN(date.getTime()) ? new Date().toUTCString() : date.toUTCString();
}

/** The whole article as plain HTML, with full addresses, because it is read outside the site. */
function articleHtml(post, language, link) {
  const file = path.join(ROOT, "src/app/data/post-bodies", `${post.slug}.json`);
  const { body } = JSON.parse(fs.readFileSync(file, "utf8"));
  return renderToStaticMarkup(createElement(ReactMarkdown, {
    remarkPlugins: [remarkGfm, remarkNotionHtml],
    urlTransform: (address) => {
      const url = defaultUrlTransform(address);
      return URL.canParse(url, link) ? new URL(url, link).href : url;
    },
    children: normalizeNotionMarkdown(pick(body, language)),
  }));
}

/** The day of the last new or changed article. */
const latestDate = posts.flatMap((post) => [post.publishedAt, post.updatedAt ?? ""]).sort().pop()
  || new Date().toISOString().slice(0, 10);

function generateRss() {
  const sorted = [...posts].sort((a, b) => new Date(b.publishedAt) - new Date(a.publishedAt)).slice(0, FEED_LENGTH);

  const items = sorted
    .map((post) => {
      const language = post.languages.includes(FEED_LANGUAGE) ? FEED_LANGUAGE : post.languages[0] ?? FEED_LANGUAGE;
      const link = `${SITE_URL}/articles/${encodeURIComponent(post.slug)}`;
      return [
        "    <item>",
        `      <title>${escapeXml(displayTitle(post.title, language))}</title>`,
        `      <link>${escapeXml(link)}</link>`,
        `      <guid isPermaLink="true">${escapeXml(link)}</guid>`,
        `      <pubDate>${toRfc2822(post.publishedAt)}</pubDate>`,
        `      <category>${escapeXml(post.category)}</category>`,
        `      <dc:language>${LOCALE_HTML_LANG[language]}</dc:language>`,
        `      <description>${escapeXml(pick(post.excerpt, language))}</description>`,
        `      <content:encoded>${escapeXml(articleHtml(post, language, link))}</content:encoded>`,
        "    </item>",
      ].join("\n");
    })
    .join("\n");

  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom" xmlns:content="http://purl.org/rss/1.0/modules/content/" xmlns:dc="http://purl.org/dc/elements/1.1/">',
    "  <channel>",
    `    <title>${escapeXml(SITE_TITLE)}</title>`,
    `    <link>${SITE_URL}/</link>`,
    `    <description>${escapeXml(SITE_DESCRIPTION)}</description>`,
    `    <language>${LOCALE_HTML_LANG[FEED_LANGUAGE]}</language>`,
    `    <atom:link href="${SITE_URL}/feed.xml" rel="self" type="application/rss+xml" />`,
    `    <lastBuildDate>${toRfc2822(latestDate)}</lastBuildDate>`,
    items,
    "  </channel>",
    "</rss>",
    "",
  ].join("\n").replace(NOT_ALLOWED_IN_XML, "");
}

function generateSitemap() {
  const urls = [
    { loc: `${SITE_URL}/`, priority: "1.0" },
    { loc: `${SITE_URL}/articles`, priority: "0.8" },
    { loc: `${SITE_URL}/life`, priority: "0.8" },
    { loc: `${SITE_URL}/about`, priority: "0.5" },
    { loc: `${SITE_URL}/contact`, priority: "0.4" },
    ...posts.map((post) => ({
      loc: `${SITE_URL}/articles/${encodeURIComponent(post.slug)}`,
      priority: "0.7",
      lastmod: [post.publishedAt, post.updatedAt ?? ""].sort().pop(),
    })),
  ];

  const body = urls
    .map((url) =>
      [
        "  <url>",
        `    <loc>${escapeXml(url.loc)}</loc>`,
        `    <lastmod>${url.lastmod || latestDate}</lastmod>`,
        "    <changefreq>weekly</changefreq>",
        `    <priority>${url.priority}</priority>`,
        "  </url>",
      ].join("\n"),
    )
    .join("\n");

  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    body,
    "</urlset>",
    "",
  ].join("\n");
}

fs.writeFileSync(path.join(DIST, "feed.xml"), generateRss(), "utf8");
fs.writeFileSync(path.join(DIST, "sitemap.xml"), generateSitemap(), "utf8");
console.log(`Wrote feed.xml (${Math.min(posts.length, FEED_LENGTH)} articles) and sitemap.xml to dist/`);
