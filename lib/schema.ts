/** Corrections may contain drawn schemas as ```svg … ``` blocks. Helpers shared by the bubble and the PDF export. */

export type Segment = { kind: 'text'; text: string } | { kind: 'svg'; svg: string };

/** Splits a correction into text and SVG schema segments. An unterminated block (answer cut off) stays text. */
export function splitSchemas(md: string): Segment[] {
  const out: Segment[] = [];
  const re = /```svg\s*\n([\s\S]*?)```/g;
  let last = 0;
  for (let m = re.exec(md); m; m = re.exec(md)) {
    if (m.index > last) out.push({ kind: 'text', text: md.slice(last, m.index) });
    const svg = sanitizeSvg(m[1]);
    if (svg) out.push({ kind: 'svg', svg });
    last = m.index + m[0].length;
  }
  if (last < md.length) out.push({ kind: 'text', text: md.slice(last) });
  return out;
}

/** Keeps drawing markup only: no scripts, event handlers, external links or embedded HTML. */
export function sanitizeSvg(raw: string): string | null {
  const s = raw.trim();
  if (!/^<svg[\s>]/i.test(s) || !/<\/svg>\s*$/i.test(s)) return null;
  return s
    .replace(/<script[\s\S]*?<\/script>/gi, '')
    .replace(/<foreignObject[\s\S]*?<\/foreignObject>/gi, '')
    .replace(/\son\w+\s*=\s*("[^"]*"|'[^']*')/gi, '')
    .replace(/\s(?:xlink:)?href\s*=\s*("(?!#)[^"]*"|'(?!#)[^']*')/gi, '');
}

/** Width in the drawing's own units, when it has a viewBox. */
export function svgWidth(svg: string): number | undefined {
  const vb = svg.match(/viewBox\s*=\s*["']\s*[-\d.]+[\s,]+[-\d.]+[\s,]+([\d.]+)/i);
  return vb ? +vb[1] : undefined;
}

/** Width/height ratio from the viewBox (or width/height), for sizing. */
export function svgAspect(svg: string): number {
  const vb = svg.match(/viewBox\s*=\s*["']\s*[-\d.]+[\s,]+[-\d.]+[\s,]+([\d.]+)[\s,]+([\d.]+)/i);
  if (vb && +vb[1] > 0 && +vb[2] > 0) return +vb[1] / +vb[2];
  const w = svg.match(/\swidth\s*=\s*["']([\d.]+)/i), h = svg.match(/\sheight\s*=\s*["']([\d.]+)/i);
  return w && h && +h[1] > 0 ? +w[1] / +h[1] : 4 / 3;
}
