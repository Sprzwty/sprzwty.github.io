import { createHash } from "node:crypto";

/**
 * Tells the browser where scripts, frames and data of a page may come from. Should a script of
 * somebody else ever get into the site, the browser refuses to run it.
 * GitHub Pages can't send headers, so this is a <meta> tag; it only covers what follows it.
 *
 * A new service (videos, maps, another counter) needs an entry here. Without one the browser blocks it
 * and names the missing rule in its console, and the browser tests fail.
 */
export function withContentPolicy(html, { counterUrl } = {}) {
  // The parser turns every line break into \n before it compares the scripts with their hashes.
  const inline = [...html.replace(/\r\n?/g, "\n").matchAll(/<script(?![^>]*\s(?:src|type)=)[^>]*>([\s\S]*?)<\/script>/g)];
  const hashes = inline.map(([, code]) => `'sha256-${createHash("sha256").update(code).digest("base64")}'`);
  const counter = counterUrl ? new URL(counterUrl).origin : "";

  const policy = {
    "default-src": ["'self'"],
    "script-src": ["'self'", ...new Set(hashes), counter && "https://gc.zgo.at"],
    "style-src": ["'self'", "'unsafe-inline'", "https://fonts.googleapis.com"],
    "font-src": ["'self'", "data:", "https://fonts.gstatic.com"],
    "img-src": ["'self'", "data:", "https:"], // pictures linked in Notion can be anywhere
    "connect-src": ["'self'", "https://api.notion.com", counter], // Notion: the deadline board
    "frame-src": ["https://giscus.app"], // comments
    "form-action": ["'self'"],
    "object-src": ["'none'"],
    "base-uri": ["'none'"],
  };
  const text = Object.entries(policy).map(([name, sources]) => `${name} ${sources.filter(Boolean).join(" ")}`).join("; ");

  const start = /<meta charset="UTF-8" ?\/?>/i;
  if (!start.test(html)) throw new Error("The page has no <meta charset> to put the content policy after");
  return html.replace(start, (tag) => `${tag}\n    <meta http-equiv="Content-Security-Policy" content="${text}" />`);
}
