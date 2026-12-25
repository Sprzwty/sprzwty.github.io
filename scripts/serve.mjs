#!/usr/bin/env node
/**
 * Show the finished site (dist/) on this computer by the rules of GitHub Pages: name.html answers
 * at /name, and unknown addresses get 404.html. For `npm run preview` and the browser tests.
 */
import fs from "fs";
import http from "http";
import path from "path";
import { fileURLToPath } from "url";

const DIST = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../dist");
const PORT = Number(process.env.PORT ?? 4173);
const TYPES = {
  ".css": "text/css; charset=utf-8",
  ".html": "text/html; charset=utf-8",
  ".ico": "image/x-icon",
  ".jpg": "image/jpeg",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json",
  ".png": "image/png",
  ".svg": "image/svg+xml",
  ".txt": "text/plain; charset=utf-8",
  ".webmanifest": "application/manifest+json",
  ".webp": "image/webp",
  ".woff2": "font/woff2",
  ".xml": "application/xml",
};

function findFile(url) {
  let address;
  try {
    address = decodeURIComponent(new URL(url, "http://localhost").pathname);
  } catch {
    return undefined;
  }
  const target = path.join(DIST, address);
  if (!target.startsWith(DIST)) return undefined;
  const candidates = address.endsWith("/") ? [path.join(target, "index.html")] : [target, `${target}.html`];
  return candidates.find((file) => fs.statSync(file, { throwIfNoEntry: false })?.isFile());
}

if (!fs.existsSync(DIST)) {
  console.error("There is no dist/ yet. Run `npm run build` first.");
  process.exit(1);
}

http.createServer((request, response) => {
  const file = findFile(request.url);
  const shown = file ?? path.join(DIST, "404.html");
  response.writeHead(file ? 200 : 404, { "Content-Type": TYPES[path.extname(shown)] ?? "application/octet-stream" });
  fs.createReadStream(shown).pipe(response);
}).listen(PORT, "127.0.0.1", () => console.log(`http://127.0.0.1:${PORT}`));
