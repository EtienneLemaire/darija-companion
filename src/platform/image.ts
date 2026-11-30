import type { PhotoInput } from '../domain/types';

/** Longest side of a stored photo: enough to read a board, ~200–400 KB in JPEG. */
const MAX_SIDE = 1600;
const QUALITY = 0.82;

/**
 * A picked or taken photo, resized and re-encoded as JPEG before it is stored (a phone photo is
 * 3–8 MB). EXIF orientation is applied by `createImageBitmap`. Throws when the file isn't an image
 * the browser can decode.
 */
export async function preparePhoto(file: Blob): Promise<PhotoInput> {
  const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' });
  try {
    const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
    const width = Math.max(1, Math.round(bitmap.width * scale));
    const height = Math.max(1, Math.round(bitmap.height * scale));
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas indisponible');
    ctx.drawImage(bitmap, 0, 0, width, height);
    const blob = await new Promise<Blob>((resolve, reject) =>
      canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('Encodage impossible'))), 'image/jpeg', QUALITY),
    );
    return { data: await blob.arrayBuffer(), mime: 'image/jpeg', width, height };
  } finally {
    bitmap.close();
  }
}

/** Object URL for stored bytes, revoked by the caller. */
export function photoUrl(photo: { data: ArrayBuffer; mime: string }): string {
  return URL.createObjectURL(new Blob([photo.data], { type: photo.mime }));
}
