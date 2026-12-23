// Prepares images from Notion for publishing: web size, WebP, no camera data.

import path from "path";
import sharp from "sharp";

/** The reading column is about 740 px wide, so 1600 px stays sharp on high-density screens. */
const MAX_WIDTH = 1600;

/** Published as they are: re-encoding would flatten the shapes or stop the animation. */
const PASS_THROUGH = new Set(["svg", "gif"]);

/** The pixel size is part of the file name, so the page can reserve the space before the image loads. */
const READY_RE = /\.\d+x\d+\.webp$/;

/** True for files that already went through `toPublishedImage`. */
export function isPublishedImage(name) {
  return READY_RE.test(name) || PASS_THROUGH.has(path.extname(name).slice(1).toLowerCase());
}

/**
 * Turns an image into the file that goes online: `{ suffix, data }`, where `suffix` is
 * what follows the image's key in its file name (e.g. `.1600x1200.webp`).
 *
 * Re-encoding keeps only the picture and drops everything else a camera wrote into the
 * file. Throws for anything that is not a readable image, so that an untouched original
 * can never end up in `public/`.
 */
export async function toPublishedImage(buffer) {
  const { format } = await sharp(buffer).metadata();
  if (PASS_THROUGH.has(format)) return { suffix: `.${format}`, data: buffer };

  const { data, info } = await sharp(buffer)
    .autoOrient() // the orientation is stored in the camera data as well
    .resize({ width: MAX_WIDTH, withoutEnlargement: true })
    // PNGs are mostly screenshots, whose small text needs a higher quality than photos.
    .webp({ quality: format === "png" ? 90 : 80 })
    .toBuffer({ resolveWithObject: true });
  return { suffix: `.${info.width}x${info.height}.webp`, data };
}
