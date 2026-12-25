#!/usr/bin/env node
/**
 * Packs the study app (public/saa/) into one HTML file that works without a server or a connection:
 * node scripts/build-saa-file.mjs <target.html>
 */
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { build } from "esbuild";

const DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../public/saa");
const target = process.argv[2];
if (!target) throw new Error("Give the file to write");

const read = (file) => fs.readFileSync(path.join(DIR, file), "utf8");
const folder = (name) => Object.fromEntries(fs.readdirSync(path.join(DIR, name)).map((file) => [path.basename(file, ".json"), JSON.parse(read(`${name}/${file}`))]));
const { notes, ...lessons } = folder("content");
const content = { lessons, notes, visuals: folder("visuals") };
const { outputFiles } = await build({ entryPoints: [path.join(DIR, "app.js")], bundle: true, format: "iife", charset: "utf8", write: false });
const safe = (code) => code.replace(/<\/(script)/gi, "<\\/$1").replace(/<!--/g, "<\\!--");

const html = read("index.html")
  .replace(/<meta http-equiv="Content-Security-Policy"[^>]*>\n/, "")
  .replace(/<link rel="(manifest|icon|apple-touch-icon)"[^>]*>\n/g, "")
  .replace(/<link rel="stylesheet"[^>]*>/, () => `<style>${read("style.css")}</style>`)
  .replace(/<script type="module"[^>]*><\/script>/, () => `<script>window.SAA_CONTENT = ${safe(JSON.stringify(content))};</script>\n<script>${safe(outputFiles[0].text)}</script>`);
if (/(src|href)="(?!#)[\w./-]+"/.test(html.split("<script>")[0])) throw new Error("The page still loads another file");
fs.mkdirSync(path.dirname(path.resolve(target)), { recursive: true });
fs.writeFileSync(target, html, "utf8");
console.log(`${target}: ${Math.round(html.length / 1024)} KB`);
