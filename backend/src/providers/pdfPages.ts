import { execFile } from 'node:child_process';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { promisify } from 'node:util';
import sharp from 'sharp';
import type { InputFile } from './types.js';

const run = promisify(execFile);

/** Page render resolution: small figure labels on photocopies need it. */
export const RENDER_DPI = 200;
/** Each tile's long edge: the most the vision models use without downscaling. */
export const TILE_EDGE = 1568;
/** Above this many pages the PDF is sent as is (cost and request size). */
export const MAX_TILED_PAGES = 12;
/** Top and bottom halves overlap by this share of the page, so no figure is cut in two. */
const OVERLAP = 0.06;

export interface Tile {
  label: string;
  media: 'image/jpeg';
  base64: string;
}

/**
 * Renders every page of a PDF and cuts it into a top and a bottom half, each sent as its own
 * image. A whole page reaches the model at ~1500 px tall; halves arrive about twice as sharp.
 * Returns null when poppler (pdftoppm) is missing or the PDF can't be read: the caller then
 * sends the PDF itself.
 */
export async function pdfToTiles(file: InputFile): Promise<Tile[] | null> {
  let dir: string | undefined;
  try {
    dir = await mkdtemp(join(tmpdir(), 'sn-pdf-'));
    const pdf = join(dir, 'in.pdf');
    await writeFile(pdf, file.data);
    const info = await run('pdfinfo', [pdf], { timeout: 15_000 });
    const pages = Number(/^Pages:\s+(\d+)/m.exec(info.stdout)?.[1] ?? 0);
    if (!pages || pages > MAX_TILED_PAGES) return null;

    const tiles: Tile[] = [];
    for (let p = 1; p <= pages; p++) {
      // JPEG: five times faster to produce than PNG on the server's half CPU.
      // One page at a time to stdout: bounded memory, nothing left in /tmp.
      const { stdout } = await run('pdftoppm', ['-f', String(p), '-l', String(p), '-r', String(RENDER_DPI), '-jpeg', '-jpegopt', 'quality=92', '-singlefile', pdf], {
        encoding: 'buffer',
        maxBuffer: 64 * 1024 * 1024,
        timeout: 30_000,
      });
      const page = sharp(stdout as Buffer);
      const { width = 0, height = 0 } = await page.metadata();
      if (!width || !height) return null;
      const half = Math.round(height * (0.5 + OVERLAP));
      const parts: [string, number][] = [['haut', 0], ['bas', height - half]];
      for (const [where, top] of parts) {
        const out = await sharp(stdout as Buffer)
          .extract({ left: 0, top, width, height: half })
          .resize({ width: TILE_EDGE, height: TILE_EDGE, fit: 'inside', withoutEnlargement: true })
          .jpeg({ quality: 85 })
          .toBuffer();
        tiles.push({ label: `« ${file.name} », page ${p}/${pages}, moitié ${where}`, media: 'image/jpeg', base64: out.toString('base64') });
      }
    }
    return tiles;
  } catch {
    return null;
  } finally {
    if (dir) await rm(dir, { recursive: true, force: true }).catch(() => {});
  }
}
