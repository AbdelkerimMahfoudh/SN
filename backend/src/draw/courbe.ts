import { block, BlockError, COLORS, DASHES, FONT, fr, line, mid, str, text, textWidth, title, wrap } from './base.js';

type Pt = [number, number];
interface Serie { nom: string; axe?: number; points: Pt[]; trace?: string; mesures?: boolean }
interface Axis { label?: string; graduations?: [number, string][] }

const num = (n: unknown): n is number => typeof n === 'number' && Number.isFinite(n);

function step(span: number, count: number) {
  const raw = span / count;
  const p = 10 ** Math.floor(Math.log10(raw));
  return ([1, 2, 2.5, 5, 10].find((m) => m * p >= raw - 1e-9) ?? 10) * p;
}

/** Smooth path through every point that never rises above or dips below its neighbours (monotone cubic, Fritsch–Carlson). */
export function smoothPath(p: Pt[]): string {
  const n = p.length;
  const f = (v: number) => v.toFixed(1);
  if (n < 3) return `M${p.map((q) => `${f(q[0])} ${f(q[1])}`).join('L')}`;
  const h = p.slice(1).map((q, i) => q[0] - p[i][0]);
  const d = p.slice(1).map((q, i) => (q[1] - p[i][1]) / h[i]);
  const m = p.map((_, i) => {
    if (i === 0) return d[0];
    if (i === n - 1) return d[n - 2];
    if (d[i - 1] * d[i] <= 0) return 0;
    const a = 2 * h[i] + h[i - 1], b = h[i] + 2 * h[i - 1];
    return (a + b) / (a / d[i - 1] + b / d[i]);
  });
  let out = `M${f(p[0][0])} ${f(p[0][1])}`;
  for (let i = 0; i < n - 1; i++) out += `C${f(p[i][0] + h[i] / 3)} ${f(p[i][1] + (m[i] * h[i]) / 3)} ${f(p[i + 1][0] - h[i] / 3)} ${f(p[i + 1][1] - (m[i + 1] * h[i]) / 3)} ${f(p[i + 1][0])} ${f(p[i + 1][1])}`;
  return out;
}

export function courbe(raw: string): string {
  const d = JSON.parse(raw);
  const series: Serie[] = Array.isArray(d.series) ? d.series : [];
  if (!series.length || series.length > 4) throw new BlockError('courbe : il faut 1 à 4 séries');
  for (const s of series) {
    if (!Array.isArray(s.points) || s.points.length < 2 || !s.points.every((p) => Array.isArray(p) && p.length === 2 && p.every(num)))
      throw new BlockError(`courbe : points invalides pour « ${s.nom} »`);
    if (s.points.some((p, i) => i > 0 && p[0] < s.points[i - 1][0])) throw new BlockError(`courbe : abscisses non croissantes pour « ${s.nom} »`);
  }
  if (!str(d.x?.label) || !str(d.y?.label)) throw new BlockError('courbe : chaque axe doit avoir un « label »');
  const grads = (a?: Axis) => (Array.isArray(a?.graduations) ? a.graduations.filter((g) => Array.isArray(g) && num(g[0]) && str(g[1])) : []);
  const reperes: { x: number; texte: string }[] = (Array.isArray(d.reperes) ? d.reperes : []).filter((r: { x: unknown; texte: unknown }) => num(r?.x) && str(r?.texte));
  const notes: { x: number; y: number; texte: string }[] = (Array.isArray(d.etiquettes) ? d.etiquettes : []).filter((r: { x: unknown; y: unknown; texte: unknown }) => num(r?.x) && num(r?.y) && str(r?.texte));

  const right = !!d.y2 && series.some((s) => s.axe === 2);
  const onAxis = (s: Serie): 1 | 2 => (right && s.axe === 2 ? 2 : 1);
  const xs = series.flatMap((s) => s.points.map((p) => p[0]));
  const xMin = Math.min(...xs), xMax = Math.max(...xs);
  if (xMin === xMax) throw new BlockError('courbe : une seule abscisse');
  if (reperes.some((r) => r.x < xMin || r.x > xMax)) throw new BlockError('courbe : un repère est hors de l’axe des abscisses');

  const scale = (n: 1 | 2, axis: Axis) => {
    const g = grads(axis);
    const vals = [...series.filter((s) => onAxis(s) === n).flatMap((s) => s.points.map((p) => p[1])), ...g.map((v) => v[0])];
    const lo = Math.min(0, ...vals), hi = Math.max(0, ...vals);
    const st = step(hi - lo || 1, 5);
    const bottom = Math.floor(lo / st + 1e-9) * st, top = Math.max(Math.ceil(hi / st - 1e-9) * st, bottom + st);
    const ticks: [number, string][] = [];
    if (g.length) ticks.push(...g.map((v): [number, string] => [v[0], str(v[1])]));
    else for (let i = 0; bottom + i * st <= top + 1e-9; i++) ticks.push([bottom + i * st, fr(bottom + i * st)]);
    return { bottom, top, ticks, room: Math.max(...ticks.map((t) => textWidth(t[1]))) };
  };
  const s1 = scale(1, d.y), s2 = right ? scale(2, d.y2) : null;

  const W = 440, L = Math.max(40, s1.room + 16), R = s2 ? W - Math.max(34, s2.room + 14) : W - 18;
  const X = (v: number) => L + ((v - xMin) / (xMax - xMin)) * (R - L);
  const out: string[] = [];
  // Axis names above the plot, on two rows when they would meet.
  const y1 = str(d.y.label), y2 = s2 ? str(d.y2.label) : '';
  let y = 16;
  for (const l of wrap(y1, W - 8)) { out.push(text(4, y, l)); y += 16; }
  if (y2) {
    if (textWidth(y1) + textWidth(y2) + 24 < W) y -= 16;
    for (const l of wrap(y2, W - 8)) { out.push(text(W - 4, y, l, 'text-anchor="end"')); y += 16; }
  }
  // Markers: each name goes on the first row where it is free.
  const rows: number[] = [];
  const names = [...reperes].sort((a, b) => a.x - b.x).map((r) => {
    const w = textWidth(str(r.texte));
    const cx = Math.min(Math.max(X(r.x), w / 2 + 4), W - w / 2 - 4);
    let row = rows.findIndex((end) => end + 8 <= cx - w / 2);
    if (row < 0) row = rows.push(0) - 1;
    rows[row] = cx + w / 2;
    return { r, cx, row };
  });
  const T = y + 4 + rows.length * 16, B = T + 220;
  const Yof = (s: { bottom: number; top: number }) => (v: number) => B - ((v - s.bottom) / (s.top - s.bottom)) * (B - T);
  const Y1 = Yof(s1), Y2 = s2 ? Yof(s2) : Y1;

  for (const [v, l] of s1.ticks) out.push(line(L, Y1(v), R, Y1(v), 'stroke="#ddd" stroke-width="1"'), text(L - 7, Y1(v) + 4.5, l, 'text-anchor="end"'));
  if (s2) for (const [v, l] of s2.ticks) out.push(line(R, Y2(v), R + 4, Y2(v)), text(R + 7, Y2(v) + 4.5, l));
  if (s1.bottom < 0) out.push(line(L, Y1(0), R, Y1(0), 'stroke="#777" stroke-width="1" stroke-dasharray="4 3"'));

  const gx = grads(d.x).filter((g) => g[0] >= xMin && g[0] <= xMax);
  const st = step(xMax - xMin, 8);
  const ticks: [number, string][] = gx.length ? gx.map((g): [number, string] => [g[0], str(g[1])]).sort((a, b) => a[0] - b[0]) : [];
  if (!gx.length) for (let i = Math.ceil(xMin / st - 1e-9); i * st <= xMax + 1e-9; i++) ticks.push([i * st, fr(i * st)]);
  // Close graduations (dates) drop to a second or third row instead of touching.
  const ends: number[] = [];
  for (const [v, l] of ticks) {
    const w = textWidth(l), cx = Math.min(Math.max(X(v), w / 2 + 2), W - w / 2 - 2);
    let row = ends.findIndex((e) => e + 6 <= cx - w / 2);
    if (row < 0) row = ends.push(0) - 1;
    ends[row] = cx + w / 2;
    out.push(line(X(v), B, X(v), B + 5 + row * 16), text(cx, B + 19 + row * 16, l, mid));
  }
  let bottom = B + 19 + (Math.max(1, ends.length) - 1) * 16;
  for (const l of wrap(str(d.x.label), W - 20)) { bottom += 18; out.push(text((L + R) / 2, bottom, l, mid)); }

  for (const { r, cx, row } of names) out.push(line(X(r.x), T - 2 - row * 16, X(r.x), B, 'stroke="#555" stroke-width="1.2" stroke-dasharray="3 3"'), text(cx, T - 6 - row * 16, str(r.texte), mid));
  out.push(line(L, T - 4, L, B), line(L, B, R, B));
  if (s2) out.push(line(R, T - 4, R, B));

  series.forEach((s, i) => {
    const Y = onAxis(s) === 2 ? Y2 : Y1;
    const p = s.points.map((q): Pt => [X(q[0]), Y(q[1])]);
    // A repeated abscissa is a sudden change (DNA quantity): such a curve is drawn with straight lines.
    const jump = s.points.some((q, k) => k > 0 && q[0] === s.points[k - 1][0]);
    const path = jump || s.trace === 'droit' ? `M${p.map((q) => `${q[0].toFixed(1)} ${q[1].toFixed(1)}`).join('L')}` : smoothPath(p);
    const style = `stroke="${COLORS[i]}" stroke-width="2.5"${DASHES[i] ? ` stroke-dasharray="${DASHES[i]}"` : ''}`;
    out.push(`<path d="${path}" fill="none" stroke-linejoin="round" ${style}/>`);
    if (s.mesures) for (const q of p) out.push(`<circle cx="${q[0].toFixed(1)}" cy="${q[1].toFixed(1)}" r="3" fill="${COLORS[i]}"/>`);
  });
  for (const n of notes) {
    const w = textWidth(str(n.texte)), x = Math.min(Math.max(X(n.x), L + w / 2 + 3), R - w / 2 - 3);
    const py = Y1(n.y);
    out.push(text(x, py - 8 < T + 8 ? py + FONT + 6 : py - 8, str(n.texte), `${mid} font-weight="bold"`));
  }
  bottom += 8;
  if (series.length > 1 || str(series[0].nom)) series.forEach((s, i) => {
    const style = `stroke="${COLORS[i]}" stroke-width="2.5"${DASHES[i] ? ` stroke-dasharray="${DASHES[i]}"` : ''}`;
    const name = str(s.nom) + (s2 ? (onAxis(s) === 2 ? ' (axe de droite)' : ' (axe de gauche)') : '');
    wrap(name, W - L - 50).forEach((l, k) => {
      bottom += 18;
      if (!k) out.push(line(L, bottom - 4, L + 34, bottom - 4, style));
      out.push(text(L + 42, bottom, l));
    });
  });
  bottom = title(out, d.titre, W / 2, bottom + 4, W - 16);
  return block('courbe', raw, { x: 0, y: 0, w: W, h: bottom + 10 }, out);
}
