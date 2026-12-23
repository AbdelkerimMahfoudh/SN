import { block, BlockError, FONT, fr, text, textWidth, title, wrap } from './base.js';

export function tableau(raw: string): string {
  const d = JSON.parse(raw);
  const cols: string[] = (d.colonnes ?? []).map(String);
  const rows: string[][] = (d.lignes ?? []).map((r: unknown[]) => (Array.isArray(r) ? r.map((v) => (typeof v === 'number' ? fr(v) : String(v ?? ''))) : []));
  if (cols.length < 2 || !rows.length) throw new BlockError('tableau : colonnes ou lignes manquantes');
  if (rows.some((r) => r.length !== cols.length)) throw new BlockError('tableau : une ligne n’a pas le même nombre de cases que l’en-tête');
  // Widths follow the content; a wide table gets a wider drawing rather than cut text.
  const all = [cols, ...rows];
  const want = cols.map((_, c) => {
    const longestWord = Math.max(...all.map((r) => Math.max(...r[c].split(/\s+/).map((w) => textWidth(w, FONT, true)))));
    const longest = Math.max(...all.map((r) => textWidth(r[c], FONT, true)));
    return Math.max(longestWord, Math.min(longest, 150)) + 16;
  });
  const total = want.reduce((a, b) => a + b, 0);
  const W = Math.max(420, Math.ceil(total) + 8);
  const k = (W - 8) / total;
  const w = want.map((v) => v * k);
  const out: string[] = [];
  let y = 4;
  all.forEach((r, i) => {
    const cells = r.map((s, c) => (wrap(s, w[c] - 12, i === 0).length ? wrap(s, w[c] - 12, i === 0) : ['']));
    const h = Math.max(...cells.map((l) => l.length)) * 16 + 10;
    let x = 4;
    cells.forEach((ls, c) => {
      out.push(`<rect x="${x.toFixed(1)}" y="${y}" width="${w[c].toFixed(1)}" height="${h}" fill="${i === 0 ? '#EEF2F7' : '#fff'}" stroke="#000" stroke-width="1"/>`);
      ls.forEach((l, n) => out.push(text(x + w[c] / 2, y + 17 + n * 16 + (h - 10 - ls.length * 16) / 2, l, `text-anchor="middle"${i === 0 ? ' font-weight="bold"' : ''}`)));
      x += w[c];
    });
    y += h;
  });
  y = title(out, d.titre, W / 2, y + 2, W - 16);
  return block('tableau', raw, { x: 0, y: 0, w: W, h: y + 10 }, out);
}
