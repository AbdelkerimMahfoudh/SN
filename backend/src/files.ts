import type { InputFile } from './providers/types.js';

/** Identifies the file by its first bytes; the client-supplied type is not trusted. */
export function sniffMime(b: Uint8Array): InputFile['mime'] | null {
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return 'image/jpeg';
  if (b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47) return 'image/png';
  if (b[0] === 0x25 && b[1] === 0x50 && b[2] === 0x44 && b[3] === 0x46) return 'application/pdf';
  const brand = String.fromCharCode(...b.slice(4, 12));
  if (brand.startsWith('ftypheic') || brand.startsWith('ftypheix') || brand.startsWith('ftypmif1')) return 'image/heic';
  return null;
}
