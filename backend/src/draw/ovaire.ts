import { block, BlockError, line, mid, str, text, textWidth, title } from './base.js';

/**
 * Ovarian structures as they are identified at the Bac. Each is drawn here from what tells it apart (cell layers,
 * antrum, cumulus, thecae…), so the model only chooses the structures and their letters: it can't draw a wrong one.
 */
type P = [number, number];
interface Shape { r: number; body: string[]; /** What a legend can point at. */ points: Record<string, P>; /** Room above, for what leaves the follicle. */ up?: number }

const n1 = (n: number) => +n.toFixed(1);
const dot = ([x, y]: P, r: number) => `M${n1(x - r)} ${n1(y)}a${r} ${r} 0 1 0 ${n1(2 * r)} 0a${r} ${r} 0 1 0 ${n1(-2 * r)} 0`;
const polar = (r: number, a: number): P => [r * Math.cos(a), r * Math.sin(a)];
/** Same drawing every time, without looking printed. */
const jitter = (i: number, k = 1) => { const v = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return (v - Math.floor(v)) * 2 - 1; };

/** Many cells in two paths: a phone draws a whole plate at once. */
function cells(at: P[], r: number): string[] {
  const nuclei = at.map(([x, y], i): P => [x + jitter(i) * r * 0.2, y + jitter(i, 2) * r * 0.2]);
  return [`<path d="${at.map((p) => dot(p, r)).join('')}" fill="#fff" stroke="#000" stroke-width="0.8"/>`, `<path d="${nuclei.map((p) => dot(p, +(r * 0.36).toFixed(1))).join('')}" fill="#000"/>`];
}
function ring(radius: number, r: number, keep: (a: number) => boolean = () => true, shift = 0): P[] {
  const n = Math.floor((2 * Math.PI * radius) / (2 * r + 0.3));
  return Array.from({ length: n }, (_, i) => ((i + shift) / n) * 2 * Math.PI).filter(keep).map((a) => polar(radius, a));
}
const layers = (from: number, to: number, r: number, keep?: (a: number) => boolean) => {
  const out: P[] = [];
  for (let radius = from + r, k = 0; radius + r <= to + 0.6; radius += 2 * r + 0.2, k++) out.push(...ring(radius, r, keep, k % 2 ? 0.5 : 0));
  return out;
};
/** Cells packed wherever `inside` says so. */
function pack(size: number, r: number, inside: (p: P) => boolean): P[] {
  const out: P[] = [], step = 2 * r + 0.3;
  for (let j = 0, y = -size; y <= size; y += step * 0.87, j++) for (let x = -size + (j % 2 ? step / 2 : 0); x <= size; x += step) if (inside([x, y])) out.push([x, y]);
  return out;
}
const far = (a: P, b: P) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const circle = (r: number, extra: string, [x, y]: P = [0, 0]) => `<circle cx="${n1(x)}" cy="${n1(y)}" r="${r}" ${extra}/>`;
/** Flattened cells lying along a circle: thecae, primordial follicle. */
const flat = (radius: number, len: number, thick: number, n: number, keep: (a: number) => boolean = () => true, shift = 0) => {
  const d = Array.from({ length: n }, (_, i) => ((i + shift) / n) * 2 * Math.PI).filter(keep).map((a) => {
    const half = len / 2 / radius, [x1, y1] = polar(radius, a - half), [x2, y2] = polar(radius, a + half), [ox, oy] = polar(radius + thick, a), [ix, iy] = polar(radius - thick * 0.6, a);
    return `M${n1(x1)} ${n1(y1)}Q${n1(ox)} ${n1(oy)} ${n1(x2)} ${n1(y2)}Q${n1(ix)} ${n1(iy)} ${n1(x1)} ${n1(y1)}Z`;
  }).join('');
  return `<path d="${d}" fill="#555" stroke="#000" stroke-width="0.6"/>`;
};
/** Oocyte with its nucleus; the zona pellucida appears with the primary follicle. */
const ovocyte = (r: number, at: P = [0, 0], zone = true) => [
  ...(zone ? [circle(r + 2.6, 'fill="#fff" stroke="#000" stroke-width="1"', at)] : []),
  circle(r, 'fill="#F3E9D2" stroke="#000" stroke-width="1.3"', at),
  circle(+(r * 0.42).toFixed(1), 'fill="#fff" stroke="#000" stroke-width="1"', at),
  circle(+(r * 0.17).toFixed(1), 'fill="#000"', at),
];
const lobed = (r: number, n: number, depth: number) => `M${Array.from({ length: 72 }, (_, i) => { const a = (i / 72) * 2 * Math.PI, [x, y] = polar(r * (1 - depth / 2 + (depth / 2) * Math.cos(n * a) + 0.02 * Math.sin(3 * a)), a); return `${n1(x)} ${n1(y)}`; }).join('L')}Z`;

const THECA = (r: number, keep?: (a: number) => boolean) => [flat(r - 2, 13, 2.6, Math.round(r / 2.4), keep), flat(r - 7.5, 10, 2.6, Math.round(r / 2.2), keep, 0.5)];

const SHAPES: Record<string, () => Shape> = {
  primordial: () => ({ r: 17, body: [...ovocyte(12.5, [0, 0], false), flat(14.6, 12, 3.4, 7)], points: { ovocyte: [8, 5], noyau: [2, 0], cellules_folliculaires: polar(15.5, -0.9) } }),
  primaire: () => ({ r: 26, body: [...ovocyte(14), ...cells(ring(20.8, 3.9), 3.9), circle(25, 'fill="none" stroke="#000" stroke-width="1"')], points: { ovocyte: [9, 5], noyau: [3, 0], zone_pellucide: polar(15.4, 0.9), cellules_folliculaires: polar(20.8, -0.9) } }),
  secondaire: () => ({ r: 45, body: [...ovocyte(15.5), ...cells(layers(18.4, 37, 2.9), 2.9), circle(37.4, 'fill="none" stroke="#000" stroke-width="1"'), ...THECA(45)], points: { ovocyte: [10, 6], noyau: [4, 0], zone_pellucide: polar(17, 0.9), granulosa: polar(29, -0.8), theques: polar(41, 0.7) } }),
  tertiaire: () => {
    const o: P = [-10, 8], holes: [P, number, number][] = [[[15, -15], 15, 9], [[21, 8], 6, 10], [[-15, -23], 8, 4.5]];
    const free = (p: P) => holes.every(([h, a, b]) => ((p[0] - h[0]) / (a + 2.6)) ** 2 + ((p[1] - h[1]) / (b + 2.6)) ** 2 > 1);
    return { r: 52, body: [...cells(pack(44, 2.8, (p) => far(p, [0, 0]) < 41 && far(p, o) > 20.8 && free(p)), 2.8), ...holes.map(([[x, y], a, b]) => `<ellipse cx="${x}" cy="${y}" rx="${a}" ry="${b}" fill="#fff" stroke="#000" stroke-width="1"/>`), ...ovocyte(15.5, o), circle(44, 'fill="none" stroke="#000" stroke-width="1"'), ...THECA(52)], points: { ovocyte: [-1, 14], noyau: [-8, 9], zone_pellucide: [-10, 25.5], granulosa: [12, 30], antrum: [18, -15], theques: polar(48, 0.7) } };
  },
  mur: () => {
    const o: P = polar(41, -0.75), wall = 62;
    const mound = (p: P) => far(p, o) < 30 || (far(p, polar(56, -0.75)) < 27 && far(p, [0, 0]) > 46);
    const rim = pack(wall + 2, 2.9, (p) => far(p, [0, 0]) < wall - 2.4 && far(p, o) > 24.4 && (far(p, [0, 0]) > wall - 13 || mound(p)));
    return { r: 76, body: [circle(wall + 1, 'fill="#fff" stroke="#000" stroke-width="1.2"'), ...cells([...ring(18.7, 2.9).map(([x, y]): P => [x + o[0], y + o[1]]), ...rim], 2.9), ...ovocyte(13, o), ...THECA(76), flat(65.5, 10, 2.6, 34)], points: { ovocyte: [o[0] + 8, o[1] + 6], noyau: [o[0] + 2, o[1]], zone_pellucide: [o[0] - 11, o[1] + 11], corona_radiata: [o[0] - 13, o[1] + 14], cumulus: [o[0] - 24, o[1] + 9], granulosa: polar(wall - 7, 0.55), antrum: [-14, 14], theque_interne: polar(68, 0.95), theque_externe: polar(74.5, 1.2), theques: polar(72, 0.95) } };
  },
  rompu: () => {
    // Open at the top; the oocyte leaves with its corona radiata and the antral fluid.
    const open = (a: number) => Math.abs(a - 1.5 * Math.PI) > 0.42, [x1, y1] = polar(47, -Math.PI / 2 + 0.42), o: P = [10, -83];
    return { r: 60, up: 52, body: [`<path d="M${n1(x1)} ${n1(y1)}A47 47 0 1 1 ${n1(-x1)} ${n1(y1)}" fill="none" stroke="#000" stroke-width="1.2"/>`, ...cells(layers(33, 46, 2.9, open), 2.9), ...THECA(60, open), `<path d="${[-9, -3, 4].map((x, i) => `M${x} ${-26 - i * 3}C${x - 5} -45 ${x + 9} -52 ${x + 5} ${-60 - i}`).join('')}" fill="none" stroke="#000" stroke-width="1" stroke-dasharray="4 3"/>`, ...cells([...ring(15.8 + 2.9, 2.9), ...ring(15.8 + 8.5, 2.9, (a) => Math.sin(a * 3) > -0.3)].map(([x, y]): P => [x + o[0], y + o[1]]), 2.9), ...ovocyte(13, o)], points: { ovocyte: [o[0] + 8, o[1] + 5], zone_pellucide: [o[0] + 11, o[1] + 11], corona_radiata: [o[0] + 18, o[1] + 4], granulosa: polar(39, 0.4), antrum: [6, 4], liquide_folliculaire: [5, -48], theques: polar(56, 0.8) } };
  },
  corps_jaune: () => {
    const r = 58, edge = (p: P) => { const a = Math.atan2(p[1], p[0]); return r * (1 - 0.05 + 0.05 * Math.cos(9 * a)); };
    return { r, body: [`<path d="${lobed(r, 9, 0.1)}" fill="#fff" stroke="#000" stroke-width="1.4"/>`, ...cells(pack(r, 5.3, (p) => far(p, [0, 0]) < edge(p) - 7 && ((p[0] / 17) ** 2 + (p[1] / 12) ** 2) > 1), 5.3), '<path d="M-10 -3Q-3 -8 5 -4T10 3Q3 8 -4 4T-10 -3Z" fill="#ddd" stroke="#000" stroke-width="0.9"/>', flat(r * 0.945, 9, 2, 30)], points: { cellules_luteales: polar(37, 0.3), caillot: [4, 1], theques: polar(r * 0.94, 0.9) } };
  },
  corps_blanc: () => ({ r: 25, body: [`<path d="${lobed(25, 6, 0.22)}" fill="#fff" stroke="#000" stroke-width="1.3"/>`, `<path d="${[-13, -8, -3, 2, 7, 12].map((y, i) => { const w = 18 - Math.abs(y) * 0.6; return `M${n1(-w)} ${y}q${n1(w / 2)} ${i % 2 ? 5 : -5} ${n1(w)} 0t${n1(w)} 0`; }).join('')}" fill="none" stroke="#000" stroke-width="0.9"/>`, `<path d="${([[-8, -5], [6, -9], [3, 5], [-6, 10], [12, 1]] as P[]).map((p) => dot(p, 1)).join('')}" fill="#000"/>`], points: { tissu_fibreux: [10, 5] } }),
};

const GAP = 30, WIDTH = 470, ROW_GAP = 26, LETTER = 24, MARGIN = 14;

export function ovaire(raw: string): string {
  const d = JSON.parse(raw);
  const list = Array.isArray(d.structures) ? d.structures : [];
  if (!list.length || list.length > 10) throw new BlockError('ovaire : 1 à 10 structures');
  const items = list.map((s: { type?: unknown; nom?: unknown; legendes?: unknown }) => {
    const type = str(s?.type);
    if (!Object.hasOwn(SHAPES, type)) throw new BlockError(`ovaire : type « ${type} » inconnu (${Object.keys(SHAPES).join(', ')})`);
    const shape = SHAPES[type]();
    const legends = (Array.isArray(s.legendes) ? s.legendes : []).map((l: { element?: unknown; texte?: unknown }) => {
      const e = str(l?.element), t = str(l?.texte);
      if (!Object.hasOwn(shape.points, e)) throw new BlockError(`ovaire : « ${e} » n’existe pas dans « ${type} » (${Object.keys(shape.points).join(', ')})`);
      if (!t || t.length > 28) throw new BlockError('ovaire : texte de légende absent ou trop long (28 caractères au plus)');
      return { at: shape.points[e], t, w: textWidth(t) };
    });
    // Each name goes to the side its element is on; the fuller side gives some to the other. Then top to bottom, so lines don't cross.
    const side: Record<'l' | 'r', typeof legends> = { l: [], r: [] };
    for (const l of [...legends].sort((a, b) => a.at[0] - b.at[0])) (l.at[0] < 0 ? side.l : side.r).push(l);
    while (side.r.length > side.l.length + 2) side.l.push(side.r.shift()!);
    while (side.l.length > side.r.length + 2) side.r.push(side.l.pop()!);
    for (const k of ['l', 'r'] as const) side[k].sort((a: { at: P }, b: { at: P }) => a.at[1] - b.at[1]);
    const room = (k: 'l' | 'r') => (side[k].length ? 20 + Math.max(...side[k].map((l: { w: number }) => l.w)) : 0);
    const nom = str(s.nom), up = shape.r + (shape.up ?? 0);
    return { shape, nom, side, up, left: Math.max(shape.r + room('l'), textWidth(nom, 13, true) / 2), right: Math.max(shape.r + room('r'), textWidth(nom, 13, true) / 2) };
  });

  const rows: (typeof items)[] = [];
  let w = Infinity;
  for (const it of items) {
    const need = it.left + it.right;
    if (w + GAP + need > WIDTH) { rows.push([]); w = -GAP; }
    rows.at(-1)!.push(it);
    w += GAP + need;
  }
  const width = Math.max(...rows.map((r) => r.reduce((n: number, i: { left: number; right: number }) => n + i.left + i.right, 0) + GAP * (r.length - 1)), 260);
  const out: string[] = [];
  let y = MARGIN;
  for (const r of rows) {
    const used = r.reduce((n: number, i: { left: number; right: number }) => n + i.left + i.right, 0), gap = r.length > 1 ? Math.min(60, (width - used) / (r.length - 1)) : 0;
    const top = Math.max(...r.map((i: { up: number }) => i.up)), down = Math.max(...r.map((i: { shape: Shape }) => i.shape.r));
    let x = MARGIN + (width - used - gap * (r.length - 1)) / 2;
    for (const { shape, nom, side, left, right, up } of r) {
      const cx = x + left, cy = y + top;
      out.push(`<g transform="translate(${n1(cx)} ${n1(cy)})">${shape.body.join('')}</g>`);
      for (const k of ['l', 'r'] as const) {
        const s = k === 'l' ? -1 : 1, all = side[k];
        // Names at the height of their element when there is room, at least a line apart.
        const ys: number[] = [];
        for (const l of all) ys.push(Math.max(l.at[1], (ys.at(-1) ?? -Infinity) + 17));
        const over = ys.length ? ys.at(-1)! - (shape.r + 4) : 0;
        if (over > 0) for (let i = ys.length - 1; i >= 0; i--) ys[i] = Math.min(ys[i] - (i === ys.length - 1 ? over : 0), i < ys.length - 1 ? ys[i + 1] - 17 : Infinity);
        all.forEach((l: { at: P; t: string }, i: number) => {
          const ex = cx + s * (shape.r + 14), ly = cy + Math.max(ys[i], -up + 6 + i * 17);
          out.push(line(cx + l.at[0], cy + l.at[1], ex, ly, 'stroke="#fff" stroke-width="3"'), line(cx + l.at[0], cy + l.at[1], ex, ly, 'stroke="#000" stroke-width="1.1"'), `<circle cx="${n1(cx + l.at[0])}" cy="${n1(cy + l.at[1])}" r="1.8" fill="#000"/>`, text(ex + s * 4, ly + 4.5, l.t, s < 0 ? 'text-anchor="end"' : ''));
        });
      }
      if (nom) out.push(text(cx, cy + shape.r + 18, nom, `${mid} font-weight="bold"`));
      x += left + right + gap;
    }
    y += top + down + (r.some((i: { nom: string }) => i.nom) ? LETTER : 0) + ROW_GAP;
  }
  const bottom = title(out, d.titre, MARGIN + width / 2, y - ROW_GAP + 6, width);
  return block('ovaire', raw, { x: 0, y: 0, w: width + MARGIN * 2, h: bottom + 12 }, out);
}
