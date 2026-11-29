/** Largest side of a stored image, in px. Keeps notes small while staying sharp in PDFs. */
const MAX_SIDE = 1600;

/**
 * Reads an image file (pasted screenshot, copied picture, or picked file),
 * scales it down if it is very large and returns it as a data URL.
 */
export async function imageFileToDataUrl(file: Blob): Promise<string> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
  const w = Math.max(1, Math.round(bitmap.width * scale));
  const h = Math.max(1, Math.round(bitmap.height * scale));
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  ctx.drawImage(bitmap, 0, 0, w, h);
  bitmap.close();
  // WebP keeps screenshots crisp and photos small; transparency is preserved.
  return canvas.toDataURL('image/webp', 0.9);
}

/** Returns the image files carried by a paste or drop, if any. */
export function imageFilesFrom(data: DataTransfer | null): File[] {
  if (!data) return [];
  return Array.from(data.files).filter((f) => f.type.startsWith('image/'));
}
