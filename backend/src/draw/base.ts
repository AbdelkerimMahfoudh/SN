/** Shared drawing helpers. Every drawing is plain SVG 1.1 shapes, so the phone, the PDF and a photocopy show the same thing. */
export class BlockError extends Error {}

export const FONT = 13;
export const COLORS = ['#0B1B3F', '#C0392B', '#17734D', '#7A5200'];
/** Distinct dashes: exercises are photocopied in black and white. */
export const DASHES = ['', '8 5', '2 4', '10 4 2 4'];

export interface Box { x: number; y: number; w: number; h: number }
export const overlap = (a: Box, b: Box, pad = 0) => a.x < b.x + b.w + pad && b.x < a.x + a.w + pad && a.y < b.y + b.h + pad && b.y < a.y + a.h + pad;

export const esc = (s: unknown) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
export const fr = (n: number) => String(Math.round(n * 1000) / 1000).replace('.', ',');
export const str = (v: unknown) => (typeof v === 'string' || typeof v === 'number' ? String(v).trim() : '');
const r1 = (n: number) => +n.toFixed(1);

/** Width of a text, a little over what Helvetica/Arial needs: the phone's font is not known here. */
export function textWidth(s: string, size = FONT, bold = false): number {
  let w = 0;
  for (const ch of s) w += /[iljtfrI.,;:'’|()\[\] !]/.test(ch) ? 0.36 : /[mwMW%Œœ—]/.test(ch) ? 0.92 : /[A-ZÀ-Ý]/.test(ch) ? 0.73 : 0.58;
  return w * size * (bold ? 1.08 : 1);
}

/** Lines no wider than `max`; a single longer word keeps its own line. */
export function wrap(s: string, max: number, bold = false): string[] {
  const out: string[] = [];
  let line = '';
  for (const w of s.split(/\s+/).filter(Boolean)) {
    if (line && textWidth(`${line} ${w}`, FONT, bold) > max) { out.push(line); line = w; } else line = line ? `${line} ${w}` : w;
  }
  return line ? [...out, line] : out;
}

export const text = (x: number, y: number, s: string, extra = '', fill = '#000') => `<text x="${r1(x)}" y="${r1(y)}" font-size="${FONT}" fill="${fill}" ${extra}>${esc(s)}</text>`;
export const mid = 'text-anchor="middle"';
export const line = (x1: number, y1: number, x2: number, y2: number, extra = 'stroke="#000" stroke-width="1.5"') =>
  `<line x1="${r1(x1)}" y1="${r1(y1)}" x2="${r1(x2)}" y2="${r1(y2)}" ${extra}/>`;
export const rect = (b: Box, extra: string) => `<rect x="${r1(b.x)}" y="${r1(b.y)}" width="${r1(b.w)}" height="${r1(b.h)}" ${extra}/>`;

/** Bold centred title under a drawing. Returns the new bottom. */
export function title(out: string[], s: unknown, cx: number, y: number, width: number): number {
  for (const l of wrap(str(s), width, true)) { y += 18; out.push(text(cx, y, l, `${mid} font-weight="bold"`)); }
  return y;
}

/** Wraps a body drawn anywhere into a block whose viewBox fits `b`. The source JSON travels inside, as a comment. */
export function block(kind: string, json: string, b: Box, body: string[]): string {
  const v = [Math.floor(b.x), Math.floor(b.y), Math.ceil(b.w), Math.ceil(b.h)];
  return `\`\`\`svg\n<svg xmlns="http://www.w3.org/2000/svg" viewBox="${v.join(' ')}"><!--sn:${kind}:${Buffer.from(json).toString('base64')}--><rect x="${v[0]}" y="${v[1]}" width="${v[2]}" height="${v[3]}" fill="#fff"/>${body.join('')}</svg>\n\`\`\``;
}
