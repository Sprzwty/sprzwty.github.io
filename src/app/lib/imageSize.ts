/** Unsplash delivers any width on request. 1200 px covers the widest cover on the site. */
export function withImageSize(src: string | undefined): string | undefined {
  if (!src || !src.includes('images.unsplash.com')) return src;
  try {
    const url = new URL(src);
    if (!url.searchParams.has('w')) url.searchParams.set('w', '1200');
    if (!url.searchParams.has('q')) url.searchParams.set('q', '70');
    if (!url.searchParams.has('auto')) url.searchParams.set('auto', 'format');
    return url.toString();
  } catch {
    return src;
  }
}

/**
 * The Notion sync writes the pixel size into the name of every image it saves
 * (`<key>.1600x1200.webp`), so the browser can reserve the space before the image loads.
 */
export function imageDimensions(src: string | undefined): { width?: number; height?: number } {
  const match = src?.match(/\.(\d+)x(\d+)\.webp$/);
  return match ? { width: Number(match[1]), height: Number(match[2]) } : {};
}
