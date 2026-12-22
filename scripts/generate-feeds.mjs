#!/usr/bin/env node
/**
 * Generate public/feed.xml (RSS 2.0) and public/sitemap.xml from src/app/data/posts.ts.
 * Needs Node ≥ 22.18 (imports the site's TypeScript module via built-in type stripping).
 */

import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { posts } from "../src/app/data/posts.ts";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");
const SITE_URL = "https://sprzwty.github.io";
const SITE_TITLE = "Wang Tongyu";
const SITE_DESCRIPTION = "Personal blog of Wang Tongyu — engineering notes, thoughts, and life.";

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

function generateRss() {
  const sorted = [...posts].sort((a, b) => new Date(b.publishedAt) - new Date(a.publishedAt));
  const lastBuildDate = sorted[0] ? toRfc2822(sorted[0].publishedAt) : new Date().toUTCString();

  const items = sorted
    .map((post) => {
      const title = post.title.zh || post.title.en;
      const description = post.excerpt.zh || post.excerpt.en;
      const link = `${SITE_URL}/articles/${encodeURIComponent(post.slug)}`;
      return [
        "    <item>",
        `      <title>${escapeXml(title)}</title>`,
        `      <link>${escapeXml(link)}</link>`,
        `      <guid isPermaLink="true">${escapeXml(link)}</guid>`,
        `      <pubDate>${toRfc2822(post.publishedAt)}</pubDate>`,
        `      <category>${escapeXml(post.category)}</category>`,
        `      <description>${escapeXml(description)}</description>`,
        "    </item>",
      ].join("\n");
    })
    .join("\n");

  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">',
    "  <channel>",
    `    <title>${escapeXml(SITE_TITLE)}</title>`,
    `    <link>${SITE_URL}/</link>`,
    `    <description>${escapeXml(SITE_DESCRIPTION)}</description>`,
    `    <atom:link href="${SITE_URL}/feed.xml" rel="self" type="application/rss+xml" />`,
    `    <lastBuildDate>${lastBuildDate}</lastBuildDate>`,
    items,
    "  </channel>",
    "</rss>",
    "",
  ].join("\n");
}

function generateSitemap() {
  const latestDate = posts
    .flatMap((p) => [p.publishedAt, p.updatedAt ?? ""])
    .sort()
    .pop() || new Date().toISOString().slice(0, 10);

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

const publicDir = path.join(ROOT, "public");
fs.mkdirSync(publicDir, { recursive: true });
fs.writeFileSync(path.join(publicDir, "feed.xml"), generateRss(), "utf8");
fs.writeFileSync(path.join(publicDir, "sitemap.xml"), generateSitemap(), "utf8");
console.log(`Generated public/feed.xml (${posts.length} items) and public/sitemap.xml`);
