// Spots a photo with nothing in it: almost all black, as from a covered lens or a failed upload.
// A very dark photo that still has some light in it (a face lit by a window) is kept.
// Pure function over RGBA pixels (a small canvas sample is plenty), unit tested.

/** Average brightness below this (0–255) reads as a black square on a card. */
const DARK_MEAN = 18;
/** A photo darker than DARK_MEAN still counts as real when some of it is lit: brightness spread above this. */
const LIT_SPREAD = 12;

export function photoLooksBlank(rgba: Uint8ClampedArray | Uint8Array | number[]): boolean {
  const n = Math.floor(rgba.length / 4);
  if (n === 0) return true;
  let sum = 0;
  let sumSq = 0;
  for (let i = 0; i < n; i++) {
    const y = 0.2126 * rgba[i * 4] + 0.7152 * rgba[i * 4 + 1] + 0.0722 * rgba[i * 4 + 2];
    sum += y;
    sumSq += y * y;
  }
  const mean = sum / n;
  const spread = Math.sqrt(Math.max(0, sumSq / n - mean * mean));
  return mean < DARK_MEAN && spread < LIT_SPREAD;
}

/** Reads a small sample of an image that is already loaded (same origin) and checks it. False when it can't be read. */
export function imageLooksBlank(img: HTMLImageElement | ImageBitmap | HTMLCanvasElement, size = 24): boolean {
  try {
    const c = document.createElement("canvas");
    c.width = size;
    c.height = size;
    const ctx = c.getContext("2d", { willReadFrequently: true });
    if (!ctx) return false;
    ctx.drawImage(img, 0, 0, size, size);
    return photoLooksBlank(ctx.getImageData(0, 0, size, size).data);
  } catch {
    return false; // a cross-origin or broken image can't be sampled: never hide a photo on a guess
  }
}
