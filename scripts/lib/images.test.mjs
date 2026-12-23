import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import sharp from "sharp";
import { toPublishedImage } from "./images.mjs";
import { rehostNotionFile } from "./notion-helpers.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");

async function cameraData(image) {
  const { exif, xmp, iptc } = await sharp(image).metadata();
  return Object.entries({ exif, xmp, iptc }).filter(([, value]) => value).map(([name]) => name);
}

/** A photo as a phone saves it: too large, turned by 90° and with camera data. */
function phonePhoto() {
  return sharp({ create: { width: 4000, height: 3000, channels: 3, background: "#4a6b8a" } })
    .withMetadata({ orientation: 6 })
    .withExifMerge({ IFD0: { Model: "Test phone" } })
    .jpeg()
    .toBuffer();
}

test("a photo loses its camera data and stays upright", async () => {
  const photo = await phonePhoto();
  assert.deepEqual(await cameraData(photo), ["exif"], "the test photo must carry camera data");

  const { suffix, data } = await toPublishedImage(photo);
  assert.equal(suffix, ".1600x2133.webp");
  assert.deepEqual(await cameraData(data), []);
});

test("small images are not enlarged, and drawings stay drawings", async () => {
  const small = await sharp({ create: { width: 300, height: 200, channels: 4, background: "#fff0" } }).png().toBuffer();
  assert.equal((await toPublishedImage(small)).suffix, ".300x200.webp");

  const svg = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="10" height="10"><rect width="10" height="10"/></svg>');
  assert.deepEqual(await toPublishedImage(svg), { suffix: ".svg", data: svg });
});

test("the sync cleans new photos and originals from older syncs, and leaves unreadable files out", async (t) => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "notion-images-"));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  t.mock.method(console, "warn", () => {});
  const dir = path.join(root, "public/notion-images");
  const photo = await phonePhoto();

  const fresh = await rehostNotionFile(`data:image/jpeg;base64,${photo.toString("base64")}`, "fresh", root);
  assert.equal(fresh, "/notion-images/fresh.1600x2133.webp");

  fs.writeFileSync(path.join(dir, "old.jpg"), photo);
  const old = await rehostNotionFile("https://unused.invalid/", "old", root);
  assert.equal(old, "/notion-images/old.1600x2133.webp");
  assert.equal(await rehostNotionFile("https://unused.invalid/", "old", root), old, "the next sync keeps the name");

  const broken = "data:application/octet-stream;base64,AAAA";
  assert.equal(await rehostNotionFile(broken, "broken", root), broken);
  assert.deepEqual(fs.readdirSync(dir).sort(), ["fresh.1600x2133.webp", "old.1600x2133.webp"]);
});

test("nothing that goes online carries camera data", async () => {
  const images = fs.readdirSync(path.join(ROOT, "public"), { recursive: true })
    .filter((name) => /\.(jpe?g|png|webp|avif|tiff?|heic|heif)$/i.test(name));
  assert.ok(images.length > 0);

  const leaks = [];
  for (const name of images) {
    if ((await cameraData(path.join(ROOT, "public", name))).length > 0) leaks.push(name);
  }
  assert.deepEqual(leaks, []);
});
