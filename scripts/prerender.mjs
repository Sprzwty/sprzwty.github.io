/**
 * After `vite build`, write a real HTML file per public route so link previews
 * and crawlers can read the title. GitHub Pages serves these files directly.
 * Unknown paths fall through to 404.html, which is the same app shell.
 */
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { posts } from "../src/app/data/posts.ts";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DIST = path.resolve(__dirname, "../dist");
const SITE = "https://sprzwty.github.io";

function escapeHtml(value) {
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function textOf(localized) {
  return (localized?.zh || localized?.en || "").replace(/\s+/g, " ").trim();
}

function apply(template, { title, description, url }) {
  const safeTitle = escapeHtml(title);
  const safeDescription = escapeHtml(description);
  const safeUrl = escapeHtml(url);
  let html = template;
  html = html.replace(/<title>[^<]*<\/title>/, `<title>${safeTitle}</title>`);
  html = html.replace(/<meta name="description" content="[^"]*"\s*\/?>/, `<meta name="description" content="${safeDescription}" />`);
  html = html.replace(/<meta property="og:title" content="[^"]*"\s*\/?>/, `<meta property="og:title" content="${safeTitle}" />`);
  html = html.replace(/<meta property="og:description" content="[^"]*"\s*\/?>/, `<meta property="og:description" content="${safeDescription}" />`);
  html = html.replace(/<meta property="og:url" content="[^"]*"\s*\/?>/, `<meta property="og:url" content="${safeUrl}" />`);
  html = html.replace(/<meta name="twitter:title" content="[^"]*"\s*\/?>/, `<meta name="twitter:title" content="${safeTitle}" />`);
  html = html.replace(/<meta name="twitter:description" content="[^"]*"\s*\/?>/, `<meta name="twitter:description" content="${safeDescription}" />`);
  html = html.replace(/<link rel="canonical" href="[^"]*"\s*\/?>/, `<link rel="canonical" href="${safeUrl}" />`);
  const fallback = `<article><h1>${safeTitle}</h1><p>${safeDescription}</p></article>`;
  html = html.replace(/<div id="root">\s*<\/div>/, `<div id="root">${fallback}</div>`);
  return html;
}

function writeRoute(template, routePath, meta) {
  const dir = routePath === "" ? DIST : path.join(DIST, routePath);
  fs.mkdirSync(dir, { recursive: true });
  const file = routePath === "" ? path.join(DIST, "index.html") : path.join(dir, "index.html");
  fs.writeFileSync(file, apply(template, meta), "utf8");
}

const template = fs.readFileSync(path.join(DIST, "index.html"), "utf8");
const home = {
  title: "Wang Tongyu",
  description: "Software engineer. Notes on engineering and everyday life.",
  url: `${SITE}/`,
};

writeRoute(template, "", home);
writeRoute(template, "articles", { ...home, title: "Articles — Wang Tongyu", url: `${SITE}/articles` });
writeRoute(template, "life", { ...home, title: "Life — Wang Tongyu", url: `${SITE}/life` });
writeRoute(template, "about", { ...home, title: "About — Wang Tongyu", url: `${SITE}/about` });
writeRoute(template, "contact", { ...home, title: "Contact — Wang Tongyu", url: `${SITE}/contact` });

for (const post of posts) {
  writeRoute(template, path.join("articles", post.slug), {
    title: `${textOf(post.title)} — Wang Tongyu`,
    description: textOf(post.excerpt).slice(0, 180),
    url: `${SITE}/articles/${encodeURIComponent(post.slug)}`,
  });
}

fs.copyFileSync(path.join(DIST, "index.html"), path.join(DIST, "404.html"));
console.log(`Prerendered ${posts.length} articles plus section pages, and wrote dist/404.html`);
