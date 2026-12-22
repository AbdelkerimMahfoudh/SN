/**
 * The model gives numbers, the server draws: ```courbe and ```tableau JSON blocks become SVG, so a figure always
 * shows exactly the values the corrigé was written from. The JSON travels inside the SVG as a comment, which lets
 * a follow-up request hand the model its original numbers back instead of drawing code.
 */
export class BlockError extends Error {}

const COLORS = ['#0B1B3F', '#C0392B', '#17734D', '#7A5200'];
/** Distinct dashes: exercises are photocopied in black and white. */
const DASHES = ['', '8 5', '2 4', '10 4 2 4'];

const esc = (s: unknown) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const fr = (n: number) => String(Math.round(n * 1000) / 1000).replace('.', ',');

function step(max: number, count: number) {
  const raw = max / count;
  const p = 10 ** Math.floor(Math.log10(raw));
  return ([1, 2, 2.5, 5, 10].find((m) => m * p >= raw - 1e-9) ?? 10) * p;
}

function wrap(s: string, max: number): string[] {
  const out: string[] = [];
  let line = '';
  for (const w of s.split(/\s+/)) {
    if (line && (line + ' ' + w).length > max) { out.push(line); line = w; } else line = line ? `${line} ${w}` : w;
  }
  return [...out, line];
}

const text = (x: number, y: number, s: string, extra = '') => `<text x="${+x.toFixed(1)}" y="${+y.toFixed(1)}" font-size="13" fill="#000" ${extra}>${esc(s)}</text>`;
const line = (x1: number, y1: number, x2: number, y2: number, extra = 'stroke="#000" stroke-width="1.5"') =>
  `<line x1="${+x1.toFixed(1)}" y1="${+y1.toFixed(1)}" x2="${+x2.toFixed(1)}" y2="${+y2.toFixed(1)}" ${extra}/>`;

const svg = (w: number, h: number, kind: string, json: string, body: string[]) =>
  `\`\`\`svg\n<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${Math.ceil(h)}"><!--sn:${kind}:${Buffer.from(json).toString('base64')}--><rect x="0" y="0" width="${w}" height="${Math.ceil(h)}" fill="#fff"/>${body.join('')}</svg>\n\`\`\``;

function courbe(raw: string): string {
  const d = JSON.parse(raw);
  const series = Array.isArray(d.series) ? d.series : [];
  if (!series.length || series.length > 4) throw new BlockError('courbe : il faut 1 à 4 séries');
  for (const s of series) {
    if (!Array.isArray(s.points) || s.points.length < 2 || !s.points.every((p: unknown) => Array.isArray(p) && p.length === 2 && p.every((n) => typeof n === 'number' && Number.isFinite(n))))
      throw new BlockError(`courbe : points invalides pour « ${s.nom} »`);
    if (s.points.some((p: number[], i: number) => i > 0 && p[0] < s.points[i - 1][0])) throw new BlockError(`courbe : abscisses non croissantes pour « ${s.nom} »`);
    if (s.points.some((p: number[]) => p[1] < 0)) throw new BlockError(`courbe : valeur négative pour « ${s.nom} »`);
  }
  const right = !!d.y2 && series.some((s: { axe?: number }) => s.axe === 2);
  const W = 420, L = 52, R = right ? 368 : 402, T = 40, B = 250;
  const xs = series.flatMap((s: { points: number[][] }) => s.points.map((p) => p[0]));
  const xMin = Math.min(...xs), xMax = Math.max(...xs);
  if (xMin === xMax) throw new BlockError('courbe : une seule abscisse');
  const X = (v: number) => L + ((v - xMin) / (xMax - xMin)) * (R - L);
  const axis = (n: 1 | 2) => {
    const vals = series.filter((s: { axe?: number }) => (right && s.axe === 2 ? 2 : 1) === n).flatMap((s: { points: number[][] }) => s.points.map((p) => p[1]));
    const st = step(Math.max(...vals, 1e-6), 5);
    const top = Math.ceil(Math.max(...vals, 1e-6) / st - 1e-9) * st;
    return { st, top, Y: (v: number) => B - (v / top) * (B - T) };
  };
  const a1 = axis(1), a2 = right ? axis(2) : null;
  const out: string[] = [];
  for (let v = 0; v <= a1.top + 1e-9; v += a1.st) {
    out.push(line(L, a1.Y(v), R, a1.Y(v), 'stroke="#ddd" stroke-width="1"'), text(L - 6, a1.Y(v) + 4, fr(v), 'text-anchor="end"'));
  }
  if (a2) for (let v = 0; v <= a2.top + 1e-9; v += a2.st) out.push(line(R, a2.Y(v), R + 4, a2.Y(v)), text(R + 7, a2.Y(v) + 4, fr(v)));
  const xs2 = step(xMax - xMin, 8);
  for (let v = Math.ceil(xMin / xs2 - 1e-9) * xs2; v <= xMax + 1e-9; v += xs2) out.push(line(X(v), B, X(v), B + 5), text(X(v), B + 19, fr(v), 'text-anchor="middle"'));
  out.push(line(L, T - 6, L, B), line(L, B, R, B));
  if (a2) out.push(line(R, T - 6, R, B));
  out.push(text(4, 18, d.y?.label ?? ''));
  if (a2) out.push(text(W - 4, 18, d.y2.label ?? '', 'text-anchor="end"'));
  out.push(text((L + R) / 2, B + 38, d.x?.label ?? '', 'text-anchor="middle"'));
  let y = B + 60;
  series.forEach((s: { nom: string; axe?: number; points: number[][] }, i: number) => {
    const a = a2 && s.axe === 2 ? a2 : a1;
    const style = `stroke="${COLORS[i]}" stroke-width="2.5"${DASHES[i] ? ` stroke-dasharray="${DASHES[i]}"` : ''}`;
    out.push(`<polyline fill="none" ${style} points="${s.points.map((p) => `${X(p[0]).toFixed(1)},${a.Y(p[1]).toFixed(1)}`).join(' ')}"/>`);
    out.push(line(L, y - 4, L + 34, y - 4, style), text(L + 42, y, s.nom + (a2 ? (s.axe === 2 ? ' (axe de droite)' : ' (axe de gauche)') : '')));
    y += 19;
  });
  for (const l of wrap(String(d.titre ?? ''), 56)) { out.push(text(W / 2, y + 6, l, 'text-anchor="middle" font-weight="bold"')); y += 17; }
  return svg(W, y + 4, 'courbe', raw, out);
}

function tableau(raw: string): string {
  const d = JSON.parse(raw);
  const cols: string[] = (d.colonnes ?? []).map(String);
  const rows: string[][] = (d.lignes ?? []).map((r: unknown[]) => (Array.isArray(r) ? r.map((v) => (typeof v === 'number' ? fr(v) : String(v ?? ''))) : []));
  if (cols.length < 2 || !rows.length) throw new BlockError('tableau : colonnes ou lignes manquantes');
  if (rows.some((r) => r.length !== cols.length)) throw new BlockError('tableau : une ligne n’a pas le même nombre de cases que l’en-tête');
  // Widths follow the content; a wide table gets a wider drawing rather than cut text.
  const all = [cols, ...rows];
  const want = cols.map((_, c) => {
    const longestWord = Math.max(...all.map((r) => Math.max(...r[c].split(/\s+/).map((w) => w.length))));
    const longest = Math.max(...all.map((r) => r[c].length));
    return Math.max(longestWord, Math.min(longest, 22)) * 7.4 + 14;
  });
  const total = want.reduce((a, b) => a + b, 0);
  const W = Math.max(420, Math.ceil(total) + 8);
  const k = (W - 8) / total;
  const w = want.map((v) => v * k);
  const out: string[] = [];
  let y = 4;
  all.forEach((r, i) => {
    const cells = r.map((s, c) => wrap(s, Math.max(3, Math.floor((w[c] - 10) / 7.2))));
    const h = Math.max(...cells.map((l) => l.length)) * 16 + 10;
    let x = 4;
    cells.forEach((ls, c) => {
      out.push(`<rect x="${x.toFixed(1)}" y="${y}" width="${w[c].toFixed(1)}" height="${h}" fill="${i === 0 ? '#EEF2F7' : '#fff'}" stroke="#000" stroke-width="1"/>`);
      ls.forEach((l, n) => out.push(text(x + w[c] / 2, y + 17 + n * 16 + (h - 10 - ls.length * 16) / 2, l, `text-anchor="middle"${i === 0 ? ' font-weight="bold"' : ''}`)));
      x += w[c];
    });
    y += h;
  });
  for (const l of wrap(String(d.titre ?? ''), Math.floor(W / 7.4))) { out.push(text(W / 2, y + 20, l, 'text-anchor="middle" font-weight="bold"')); y += 17; }
  return svg(W, y + 12, 'tableau', raw, out);
}

/** Draws every data block. Bad blocks are left out of `text` and described in `errors`. */
export function renderBlocks(md: string): { text: string; errors: string[] } {
  const errors: string[] = [];
  const out = md.replace(/```(courbe|tableau)\s*\n([\s\S]*?)```/g, (_, kind: string, raw: string) => {
    try {
      return kind === 'courbe' ? courbe(raw.trim()) : tableau(raw.trim());
    } catch (e) {
      errors.push(e instanceof BlockError ? e.message : `${kind} : JSON invalide`);
      return '> Document non dessiné : données invalides.';
    }
  });
  return { text: out, errors };
}

/** Reverse of renderBlocks, for the conversation history sent back to the model. */
export function restoreBlocks(md: string): string {
  return md.replace(/```svg\s*\n<svg[^>]*><!--sn:(courbe|tableau):([A-Za-z0-9+/=]+)-->[\s\S]*?```/g, (_, kind: string, b64: string) =>
    `\`\`\`${kind}\n${Buffer.from(b64, 'base64').toString('utf8')}\n\`\`\``);
}
