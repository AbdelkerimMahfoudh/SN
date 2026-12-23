import { block, BlockError, line, mid, rect, str, text, textWidth, title, wrap } from './base.js';

/** Cells and their chromosomes, for meiosis, fertilisation and crossing-over. */
interface Chromosome { taille?: number; couleur?: string; chromatides?: number; alleles?: unknown[]; echange?: unknown }
interface Cell { nom?: unknown; rows: Chromosome[][]; plate: boolean; poles: boolean }

const FILL: Record<string, string> = { p: '#4A78B5', m: '#F4C7AE' };
const LEN = [0, 34, 48, 64];
const W = 9, SLOT = 68, ROW = 84;

function draw(c: Chromosome, cx: number, cy: number): string[] {
  const len = LEN[c.taille ?? 2], n = c.chromatides ?? 1, out: string[] = [];
  const other = c.couleur === 'p' ? 'm' : 'p';
  const swapped = Array.isArray(c.echange) ? c.echange : [c.echange === true && c.chromatides !== 2];
  const xs = n === 2 ? [cx - W / 2 - 1.5, cx + W / 2 + 1.5] : [cx];
  xs.forEach((x, k) => {
    out.push(rect({ x: x - W / 2, y: cy - len / 2, w: W, h: len }, `rx="4.5" fill="${FILL[c.couleur ?? 'p']}" stroke="#000" stroke-width="1.3"`));
    if (swapped[k]) out.push(rect({ x: x - W / 2, y: cy + len / 2 - len * 0.36, w: W, h: len * 0.36 }, `rx="4.5" fill="${FILL[other]}" stroke="#000" stroke-width="1.3"`));
  });
  // Centromere a little above the middle, so the long arm carries the names.
  out.push(`<circle cx="${cx}" cy="${cy - len * 0.12}" r="${n === 2 ? 5 : 4}" fill="#000"/>`);
  (c.alleles ?? []).forEach((a, i, all) => {
    const y = cy + (all.length === 1 ? len * 0.32 : i * 17 - (all.length - 1) * 8.5 + len * 0.1) + 4.5;
    const pair = Array.isArray(a) ? a.map(str) : [str(a), str(a)];
    if (n === 2) out.push(text(xs[0] - W / 2 - 4, y, pair[0], 'text-anchor="end"'), text(xs[1] + W / 2 + 4, y, pair[1]));
    else out.push(text(cx + W / 2 + 4, y, pair[0]));
  });
  return out;
}

/** Alleles of one chromatid, with the size and origin of its chromosome. */
const chromatid = (c: Chromosome, k: number) => JSON.stringify([c.taille ?? 2, c.couleur ?? 'p', (c.alleles ?? []).map((a) => str(Array.isArray(a) ? a[k] : a))]);

/** A chromatid shown exchanged in one cell keeps its two colours once it is alone (anaphase II, gametes), even when the model forgets it. */
function carryExchanges(all: Chromosome[]) {
  const swapped = new Set<string>(), plain = new Set<string>();
  for (const c of all) if (c.chromatides === 2 && Array.isArray(c.echange) && c.alleles?.length) for (const k of [0, 1]) (c.echange[k] ? swapped : plain).add(chromatid(c, k));
  for (const c of all) if (c.chromatides !== 2 && c.echange === undefined && c.alleles?.length) {
    const id = chromatid(c, 0);
    if (swapped.has(id) && !plain.has(id)) c.echange = [true];
  }
}

export function cellules(raw: string): string {
  const d = JSON.parse(raw);
  const check = (c: Chromosome) => {
    if (!c || typeof c !== 'object' || ![undefined, 1, 2, 3].includes(c.taille) || ![undefined, 1, 2].includes(c.chromatides) || ![undefined, 'p', 'm'].includes(c.couleur) || (c.alleles !== undefined && (!Array.isArray(c.alleles) || c.alleles.length > 3)))
      throw new BlockError('cellules : chromosome invalide (taille 1 à 3, couleur "p" ou "m", chromatides 1 ou 2, 3 allèles au plus)');
    return c;
  };
  const cells: Cell[] = (Array.isArray(d.cellules) ? d.cellules : []).map((c: Record<string, unknown>) => {
    const list = (v: unknown): Chromosome[] => (Array.isArray(v) ? v.map(check) : []);
    if (Array.isArray(c?.paires)) {
      const pairs = c.paires.map(list);
      if (pairs.some((p) => p.length !== 2)) throw new BlockError('cellules : une paire a deux chromosomes');
      return { nom: c.nom, rows: [pairs.map((p) => p[0]), pairs.map((p) => p[1])], plate: true, poles: false };
    }
    if (Array.isArray(c?.poles)) return { nom: c.nom, rows: c.poles.map(list), plate: false, poles: true };
    const all = list(c?.chromosomes);
    if (c?.plaque) return { nom: c.nom, rows: [all], plate: true, poles: false };
    return { nom: c?.nom, rows: all.length > 4 ? [all.slice(0, Math.ceil(all.length / 2)), all.slice(Math.ceil(all.length / 2))] : [all], plate: false, poles: false };
  });
  if (!cells.length || cells.length > 8 || cells.some((c) => !c.rows.length || c.rows.length > 2 || c.rows.some((r) => !r.length || r.length > 6)))
    throw new BlockError('cellules : 1 à 8 cellules, contenant chacune 1 à 12 chromosomes (deux pôles au plus)');
  carryExchanges(cells.flatMap((c) => c.rows.flat()));
  const size = cells.map((c) => ({ w: Math.max(...c.rows.map((r) => r.length)) * SLOT + 34, h: c.rows.length * ROW + 22 + (c.poles ? 14 : 0) }));
  const width = Math.max(420, ...size.map((s) => s.w + 20));
  // Cells flow in centred rows.
  const flow: number[][] = [];
  let used = Infinity;
  size.forEach((s, i) => { if (used + s.w + 16 > width) { flow.push([]); used = 4; } flow[flow.length - 1].push(i); used += s.w + 16; });
  const out: string[] = [];
  let y = 8;
  for (const row of flow) {
    const h = Math.max(...row.map((i) => size[i].h));
    let x = (width - row.reduce((s, i) => s + size[i].w + 16, -16)) / 2, names = 0;
    for (const i of row) {
      const c = cells[i], { w, h: ch } = size[i], cx = x + w / 2, y0 = y + (h - ch) / 2, my = y0 + ch / 2;
      out.push(rect({ x, y: y0, w, h: ch }, 'rx="44" fill="#fff" stroke="#000" stroke-width="1.8"'));
      if (c.plate || c.poles) out.push(line(x + 12, my, x + w - 12, my, 'stroke="#777" stroke-width="1.2" stroke-dasharray="5 4"'));
      c.rows.forEach((r, k) => {
        const cy = c.rows.length === 1 ? my : my + (k ? 1 : -1) * (ROW / 2 + (c.poles ? 7 : 0));
        r.forEach((q, j) => out.push(...draw(q, cx + (j - (r.length - 1) / 2) * SLOT, cy)));
        if (c.poles) for (const ax of [x + 14, x + w - 14]) {
          const s = k ? 1 : -1;
          out.push(line(ax, my + s * 14, ax, my + s * 34), `<polygon points="${ax},${my + s * 42} ${ax - 5},${my + s * 33} ${ax + 5},${my + s * 33}" fill="#000"/>`);
        }
      });
      const ls = wrap(str(c.nom), Math.max(w, 90));
      ls.forEach((l, k) => out.push(text(cx, y + h + 18 + k * 16, l, mid)));
      names = Math.max(names, ls.length);
      x += w + 16;
    }
    y += h + names * 16 + 18;
  }
  const colors = new Set(cells.flatMap((c) => c.rows.flat().map((q) => q.couleur ?? 'p')));
  if (colors.size > 1) {
    let x = 14;
    for (const [k, t] of [['p', 'origine paternelle'], ['m', 'origine maternelle']] as const) {
      out.push(rect({ x, y: y + 2, w: 20, h: 9 }, `rx="4" fill="${FILL[k]}" stroke="#000" stroke-width="1.2"`), text(x + 27, y + 11, t));
      x += textWidth(t) + 50;
    }
    y += 16;
  }
  y = title(out, d.titre, width / 2, y + 2, width - 16);
  return block('cellules', raw, { x: 0, y: 0, w: width, h: y + 10 }, out);
}
