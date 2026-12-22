import sharp from 'sharp';
import type { InputFile } from './types.js';

/** Long edge cap: keeps handwriting legible while bounding image tokens. */
export const MAX_IMAGE_EDGE = 2000;

/** Straightens by EXIF, converts HEIC, downsizes anything larger than MAX_IMAGE_EDGE. */
export async function prepareImage(file: InputFile): Promise<{ media: 'image/jpeg' | 'image/png'; base64: string }> {
  const img = sharp(file.data, { failOn: 'none' }).rotate();
  const meta = await img.metadata();
  const tooBig = Math.max(meta.width ?? 0, meta.height ?? 0) > MAX_IMAGE_EDGE;
  if (file.mime === 'image/png' && !tooBig) return { media: 'image/png', base64: Buffer.from(file.data).toString('base64') };
  const out = await img.resize({ width: MAX_IMAGE_EDGE, height: MAX_IMAGE_EDGE, fit: 'inside', withoutEnlargement: true }).jpeg({ quality: 88 }).toBuffer();
  return { media: 'image/jpeg', base64: out.toString('base64') };
}
