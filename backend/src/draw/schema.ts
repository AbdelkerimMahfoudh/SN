import { block, BlockError, type Box, line, mid, overlap, rect, str, text, textWidth, title, wrap } from './base.js';

/** Functional diagram: the model names boxes (by row) and arrows; this places and routes them around the boxes. */
interface Node { id: string; lines: string[]; row: number; box: Box }
interface Edge { de: string; vers: string; texte: string; minus: boolean }
type P = [number, number];
interface Route { e: Edge; pts: P[] }

const G = 10;
/** Arrows keep this far from boxes, so there is always room for their heads. */
const CLEAR = 20;
const DIRS: P[] = [[0, -1], [1, 0], [0, 1], [-1, 0]];
const MINUS = '#A12B2B';

class Heap {
  a: [number, number][] = [];
  push(k: number, v: number) {
    const a = this.a; let i = a.push([k, v]) - 1;
    while (i) { const p = (i - 1) >> 1; if (a[p][0] <= a[i][0]) break; [a[p], a[i]] = [a[i], a[p]]; i = p; }
  }
  pop() {
    const a = this.a, top = a[0], last = a.pop()!;
    if (a.length) {
      a[0] = last;
      for (let i = 0; ;) { let s = i; for (const c of [2 * i + 1, 2 * i + 2]) if (c < a.length && a[c][0] < a[s][0]) s = c; if (s === i) break; [a[s], a[i]] = [a[i], a[s]]; i = s; }
    }
    return top;
  }
}

function layout(nodes: Node[], edges: Edge[], gapY: number, gapX: number) {
  let y = 0;
  for (let r = 0; r <= Math.max(...nodes.map((n) => n.row)); r++) {
    const row = nodes.filter((n) => n.row === r);
    const gaps = row.slice(1).map((n, i) => {
      const names = edges.filter((e) => (e.de === n.id && e.vers === row[i].id) || (e.vers === n.id && e.de === row[i].id)).map((e) => Math.max(0, ...wrap(e.texte, 120).map((l) => textWidth(l))));
      return Math.ceil(Math.max(gapX, ...names.map((w) => w + 40)) / (2 * G)) * 2 * G;
    });
    const total = row.reduce((s, n) => s + n.box.w, 0) + gaps.reduce((a, b) => a + b, 0);
    let x = -Math.round(total / 2 / G) * G;
    const h = Math.max(...row.map((n) => n.box.h));
    row.forEach((n, i) => { n.box.x = x; n.box.y = y + Math.round((h - n.box.h) / 2 / G) * G; x += n.box.w + (gaps[i] ?? 0); });
    y += h + gapY;
  }
}

function route(nodes: Node[], edges: Edge[]): Route[] {
  const pad = 40 + edges.length * G;
  const x0 = Math.min(...nodes.map((n) => n.box.x)) - pad, y0 = Math.min(...nodes.map((n) => n.box.y)) - 40;
  const nx = (Math.max(...nodes.map((n) => n.box.x + n.box.w)) + pad - x0) / G + 1, ny = (Math.max(...nodes.map((n) => n.box.y + n.box.h)) + 40 - y0) / G + 1;
  const blocked = new Uint8Array(nx * ny);
  for (const { box: b } of nodes) for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) {
    const x = x0 + i * G, yy = y0 + j * G;
    if (x > b.x - CLEAR && x < b.x + b.w + CLEAR && yy > b.y - CLEAR && yy < b.y + b.h + CLEAR) blocked[j * nx + i] = 1;
  }
  const usedPort = new Set<string>();
  const usedH = new Uint8Array(nx * ny), usedV = new Uint8Array(nx * ny), bends = new Uint8Array(nx * ny);
  /** Points around a box where an arrow may leave or arrive, middle of the side first. */
  const ports = (n: Node) => DIRS.flatMap((d, dir) => {
    const b = n.box, side = d[0] ? b.h : b.w, out: { key: string; at: P; cell: number; dir: number; cost: number }[] = [];
    for (let o = 0; o <= side / 2 - G; o += 2 * G) for (const s of o ? [-o, o] : [0]) {
      const c = Math.round(side / 2 / G) * G + s;
      const at: P = d[0] ? [d[0] > 0 ? b.x + b.w : b.x, b.y + c] : [b.x + c, d[1] > 0 ? b.y + b.h : b.y];
      const key = `${n.id}|${dir}|${s}`;
      if (!usedPort.has(key)) out.push({ key, at, cell: ((at[1] + d[1] * CLEAR - y0) / G) * nx + (at[0] + d[0] * CLEAR - x0) / G, dir, cost: o / G });
    }
    return out;
  });
  const rowOf = new Map(nodes.map((n) => [n.id, n]));
  const span = (e: Edge) => { const d = rowOf.get(e.vers)!.row - rowOf.get(e.de)!.row; return d === 1 ? 0 : d === 0 ? 1 : Math.abs(d) + 1; };
  const done: Route[] = [];
  for (const e of [...edges].sort((a, b) => span(a) - span(b))) {
    const from = ports(rowOf.get(e.de)!), to = ports(rowOf.get(e.vers)!);
    const goal = new Map(to.map((p) => [p.cell * 4 + ((p.dir + 2) % 4), p]));
    const dist = new Map<number, number>(), prev = new Map<number, number>(), start = new Map<number, (typeof from)[number]>();
    const heap = new Heap();
    for (const p of from) { const s = p.cell * 4 + p.dir; if (!blocked[p.cell] && p.cost < (dist.get(s) ?? Infinity)) { dist.set(s, p.cost); start.set(s, p); heap.push(p.cost, s); } }
    let end = -1, best = Infinity;
    while (heap.a.length) {
      const [k, s] = heap.pop();
      if (k >= best) break;
      if (k > dist.get(s)!) continue;
      const g = goal.get(s);
      if (g && k + g.cost < best) { best = k + g.cost; end = s; }
      const cell = s >> 2, dir = s & 3, i = cell % nx, j = (cell - i) / nx;
      for (let nd = 0; nd < 4; nd++) {
        if (nd === (dir + 2) % 4) continue;
        const ni = i + DIRS[nd][0], nj = j + DIRS[nd][1];
        if (ni < 0 || nj < 0 || ni >= nx || nj >= ny) continue;
        const c = nj * nx + ni;
        if (blocked[c]) continue;
        const along = nd % 2 ? usedH : usedV, across = nd % 2 ? usedV : usedH, side = nd % 2 ? nx : 1;
        const cost = k + 1 + (nd === dir ? 0 : 6) + (along[c] && along[cell] ? 60 : 0) + (across[c] ? 5 : 0)
          // Two arrows may cross, but one that bends where another passes would read as a fork.
          + (bends[c] ? 60 : 0) + (nd !== dir && (usedH[cell] || usedV[cell]) ? 60 : 0) + (along[c - side] || along[c + side] ? 2 : 0);
        const t = c * 4 + nd;
        if (cost < (dist.get(t) ?? Infinity)) { dist.set(t, cost); prev.set(t, s); start.delete(t); heap.push(cost, t); }
      }
    }
    if (end < 0) throw new BlockError(`schema : flèche impossible à tracer entre « ${e.de} » et « ${e.vers} »`);
    const cells: number[] = [];
    let s = end;
    for (; ; s = prev.get(s)!) { cells.unshift(s >> 2); if (start.has(s)) break; }
    const a = start.get(s)!, b = goal.get(end)!;
    usedPort.add(a.key); usedPort.add(b.key);
    cells.forEach((c, i) => { for (const o of [cells[i - 1], cells[i + 1]]) if (o !== undefined) (Math.abs(o - c) === 1 ? usedH : usedV)[c] = 1; });
    for (const c of cells) if (usedH[c] && usedV[c]) bends[c] = 1;
    const all: P[] = [a.at, ...cells.map((c): P => [x0 + (c % nx) * G, y0 + Math.floor(c / nx) * G]), b.at];
    done.push({ e, pts: all.filter((p, i) => !i || i === all.length - 1 || (p[0] - all[i - 1][0]) * (all[i + 1][1] - p[1]) !== (p[1] - all[i - 1][1]) * (all[i + 1][0] - p[0])) });
  }
  return done;
}

const segs = (r: Route): Box[] => r.pts.slice(1).map((q, i) => ({ x: Math.min(q[0], r.pts[i][0]), y: Math.min(q[1], r.pts[i][1]), w: Math.abs(q[0] - r.pts[i][0]), h: Math.abs(q[1] - r.pts[i][1]) }));

/** Places where two arrows share a stretch or one bends on the other: they would read as a single arrow. */
export function contacts(routes: { pts: P[] }[]): number {
  let n = 0;
  const on = (p: P, a: P, b: P) => (a[0] === b[0] ? p[0] === a[0] && p[1] >= Math.min(a[1], b[1]) && p[1] <= Math.max(a[1], b[1]) : p[1] === a[1] && p[0] >= Math.min(a[0], b[0]) && p[0] <= Math.max(a[0], b[0]));
  for (const r of routes) for (const q of routes) if (r !== q) for (const p of r.pts) if (q.pts.some((b, i) => i && on(p, q.pts[i - 1], b))) n++;
  return n;
}

/** Puts each arrow's name where it touches no box, no other name and, when possible, no line. */
function placeNames(nodes: Node[], routes: Route[]) {
  const placed: { b: Box; lines: string[]; minus: boolean }[] = [];
  let worst = 0;
  for (const r of [...routes].filter((q) => q.e.texte).sort((a, b) => textWidth(b.e.texte) - textWidth(a.e.texte))) {
    const lines = wrap(r.e.texte, 120);
    const w = Math.max(...lines.map((l) => textWidth(l))) + 6, h = lines.length * 16 + 2;
    const own = segs(r), others = routes.filter((q) => q !== r).flatMap(segs);
    let best: { b: Box; cost: number } | null = null;
    own.forEach((s, k) => {
      const vertical = s.h > s.w, len = Math.max(s.w, s.h);
      for (const t of [0.5, 0.35, 0.65, 0.2, 0.8]) for (const side of [1, -1, 0]) {
        const cx = s.x + s.w * t, cy = s.y + s.h * t;
        const b = vertical ? { x: cx - w / 2 + side * (w / 2 + 5), y: cy - h / 2, w, h } : { x: cx - w / 2, y: cy - h / 2 - side * (h / 2 + 4), w, h };
        const cost = nodes.filter((n) => overlap(n.box, b, 2)).length * 1000 + placed.filter((p) => overlap(p.b, b, 3)).length * 1000
          + others.filter((o) => overlap(o, b, 2)).length * 150 + own.filter((o, i) => i !== k && overlap(o, b, 2)).length * 60
          + (side ? 0 : len < (vertical ? h : w) + 24 ? 200 : 12) + Math.abs(t - 0.5) * 10 - Math.min(len, 120) / 12;
        if (!best || cost < best.cost) best = { b, cost };
      }
    });
    placed.push({ b: best!.b, lines, minus: r.e.minus });
    worst = Math.max(worst, best!.cost);
  }
  return { placed, worst };
}

export function schema(raw: string): string {
  const d = JSON.parse(raw);
  const grid: unknown[] = Array.isArray(d.lignes) ? d.lignes : [];
  const nodes: Node[] = [];
  grid.forEach((r, row) => (Array.isArray(r) ? r : [r]).forEach((n: { id?: unknown; texte?: unknown }) => {
    const id = str(n?.id), lines = wrap(str(n?.texte) || id, 130);
    if (!id || nodes.some((o) => o.id === id)) throw new BlockError('schema : chaque case doit avoir un « id » différent');
    const w = Math.ceil((Math.max(...lines.map((l) => textWidth(l))) + 24) / 20) * 20, h = Math.ceil((lines.length * 17 + 14) / 20) * 20;
    nodes.push({ id, lines, row, box: { x: 0, y: 0, w, h } });
  }));
  if (nodes.length < 2 || nodes.length > 14 || grid.length > 8 || grid.some((r) => !Array.isArray(r) || !r.length || r.length > 4))
    throw new BlockError('schema : 2 à 14 cases, sur 8 lignes au plus de 1 à 4 cases');
  const edges: Edge[] = (Array.isArray(d.fleches) ? d.fleches : []).map((f: Record<string, unknown>) => ({ de: str(f?.de), vers: str(f?.vers), texte: str(f?.texte), minus: str(f?.type) === '-' }));
  if (!edges.length || edges.length > 20) throw new BlockError('schema : il faut 1 à 20 flèches');
  for (const e of edges) if (e.de === e.vers || !nodes.some((n) => n.id === e.de) || !nodes.some((n) => n.id === e.vers)) throw new BlockError(`schema : flèche « ${e.de} → ${e.vers} » vers une case inconnue`);

  // More space between rows only when the names need it.
  let best: { nodes: Node[]; routes: Route[]; names: ReturnType<typeof placeNames> } | null = null;
  for (const [gap, gapX] of [[60, 60], [80, 60], [80, 120], [100, 160], [120, 200]]) {
    const ns = nodes.map((n) => ({ ...n, box: { ...n.box } }));
    layout(ns, edges, gap, gapX);
    const routes = route(ns, edges), names = placeNames(ns, routes);
    names.worst += contacts(routes) * 300;
    if (!best || names.worst < best.names.worst - 40) best = { nodes: ns, routes, names };
    if (names.worst < 60) break;
  }
  const { nodes: ns, routes, names } = best!;
  const out: string[] = [];
  for (const { e, pts } of routes) {
    const c = e.minus ? MINUS : '#000';
    const [a, b] = [pts[pts.length - 2], pts[pts.length - 1]], len = Math.hypot(b[0] - a[0], b[1] - a[1]), ux = (b[0] - a[0]) / len, uy = (b[1] - a[1]) / len;
    const tip: P = [b[0] - ux * 2, b[1] - uy * 2], back: P = e.minus ? [b[0] - ux * 5, b[1] - uy * 5] : [tip[0] - ux * 9, tip[1] - uy * 9];
    out.push(`<path d="M${[...pts.slice(0, -1), back].map((p) => `${+p[0].toFixed(1)} ${+p[1].toFixed(1)}`).join('L')}" fill="none" stroke="${c}" stroke-width="1.8"${e.minus ? ' stroke-dasharray="6 4"' : ''}/>`);
    out.push(e.minus ? line(back[0] - uy * 7, back[1] + ux * 7, back[0] + uy * 7, back[1] - ux * 7, `stroke="${c}" stroke-width="2.6"`)
      : `<polygon points="${[tip, [back[0] - uy * 5, back[1] + ux * 5], [back[0] + uy * 5, back[1] - ux * 5]].map((p) => p.map((v) => +v.toFixed(1)).join(',')).join(' ')}" fill="${c}"/>`);
  }
  for (const n of ns) {
    out.push(rect(n.box, 'rx="6" fill="#EEF2F7" stroke="#000" stroke-width="1.5"'));
    n.lines.forEach((l, i) => out.push(text(n.box.x + n.box.w / 2, n.box.y + n.box.h / 2 + 4.5 + (i - (n.lines.length - 1) / 2) * 17, l, `${mid} font-weight="bold"`)));
  }
  for (const p of names.placed) {
    out.push(rect(p.b, 'fill="#fff" fill-opacity="0.9"'));
    p.lines.forEach((l, i) => out.push(text(p.b.x + p.b.w / 2, p.b.y + 13 + i * 16, l, mid, p.minus ? MINUS : '#000')));
  }
  const all: Box[] = [...ns.map((n) => n.box), ...names.placed.map((p) => p.b), ...routes.flatMap(segs)];
  let l = Math.min(...all.map((b) => b.x)) - 10, r = Math.max(...all.map((b) => b.x + b.w)) + 10;
  if (r - l < 340) { const m = (340 - r + l) / 2; l -= m; r += m; }
  const top = Math.min(...all.map((b) => b.y)) - 10;
  let y = Math.max(...all.map((b) => b.y + b.h)) + 6;
  if (edges.some((e) => e.minus)) {
    y += 18;
    out.push(line(l + 12, y - 4, l + 44, y - 4, `stroke="${MINUS}" stroke-width="1.8" stroke-dasharray="6 4"`), line(l + 44, y - 11, l + 44, y + 3, `stroke="${MINUS}" stroke-width="2.6"`), text(l + 52, y, 'inhibition (action négative)'));
  }
  y = title(out, d.titre, (l + r) / 2, y + 4, r - l - 16);
  return block('schema', raw, { x: l, y: top, w: r - l, h: y + 10 - top }, out);
}
