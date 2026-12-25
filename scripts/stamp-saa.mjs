#!/usr/bin/env node
/**
 * After `vite build`: names the cache of the offline study app after its content, so that every change
 * reaches the devices as one complete version (public/saa/sw.js).
 */
import { createHash } from "crypto";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../dist/saa");
const MARK = '"saa-study-dev"';

const hash = createHash("sha256");
for (const file of fs.readdirSync(DIR, { recursive: true }).map(String).sort()) {
  const full = path.join(DIR, file);
  if (path.basename(file) !== "sw.js" && fs.statSync(full).isFile()) hash.update(file.replaceAll("\\", "/")).update(fs.readFileSync(full));
}
const worker = path.join(DIR, "sw.js");
const code = fs.readFileSync(worker, "utf8");
if (!code.includes(MARK)) throw new Error(`sw.js has no ${MARK} to replace`);
const version = `saa-study-${hash.digest("hex").slice(0, 12)}`;
fs.writeFileSync(worker, code.replace(MARK, JSON.stringify(version)), "utf8");
console.log(`Study app version: ${version}`);
