import { type Box, textWidth } from './base.js';

/**
 * Faults that can be seen in a drawing the model made freehand (anatomy, flowers): names cut off, written over each
 * other or wider than their box. Drawings with transforms are skipped rather than misjudged.
 */
export function svgProblems(svg: string): string[] {
  const vb = svg.match(/viewBox\s*=\s*["']\s*([-\d.]+)[\s,]+([-\d.]+)[\s,]+([\d.]+)[\s,]+([\d.]+)/i);
  if (!/<\/svg>\s*$/.test(svg.trim())) return ['dessin incomplet'];
  if (!vb) return ['« viewBox » manquant'];
  if (/transform\s*=|<tspan|<style/i.test(svg)) return [];
  const [x0, y0, w, h] = vb.slice(1).map(Number);
  const attr = (tag: string, a: string) => tag.match(new RegExp(`\\s${a}\\s*=\\s*["']([^"']*)["']`))?.[1];
  // Sizes and anchors may come from the enclosing group.
  const stack: { size?: string; anchor?: string }[] = [];
  const texts: { s: string; b: Box }[] = [];
  const rects: Box[] = [];
  for (const m of svg.matchAll(/<(\/?)(\w+)([^>]*?)(\/?)>([^<]*)/g)) {
    const [, close, tag, attrs, self, content] = m;
    if (tag === 'g' || tag === 'svg') {
      if (close) stack.pop();
      else if (!self) stack.push({ size: attr(attrs, 'font-size') ?? stack.at(-1)?.size, anchor: attr(attrs, 'text-anchor') ?? stack.at(-1)?.anchor });
    } else if (tag === 'rect') rects.push({ x: +(attr(attrs, 'x') ?? 0), y: +(attr(attrs, 'y') ?? 0), w: +(attr(attrs, 'width') ?? 0), h: +(attr(attrs, 'height') ?? 0) });
    else if (tag === 'text' && !close && content.trim()) {
      const s = content.trim().replace(/&(amp|lt|gt|quot|#\d+);/g, 'x');
      const size = parseFloat(attr(attrs, 'font-size') ?? stack.at(-1)?.size ?? '16'), anchor = attr(attrs, 'text-anchor') ?? stack.at(-1)?.anchor;
      const x = +(attr(attrs, 'x') ?? 0), y = +(attr(attrs, 'y') ?? 0), tw = textWidth(s, size) * 0.93;
      if ([size, x, y].every(Number.isFinite)) texts.push({ s, b: { x: anchor === 'middle' ? x - tw / 2 : anchor === 'end' ? x - tw : x, y: y - size * 0.75, w: tw, h: size * 0.85 } });
    }
  }
  const out: string[] = [];
  for (const { s, b } of texts) {
    if (b.x < x0 - 3 || b.x + b.w > x0 + w + 3 || b.y < y0 - 3 || b.y + b.h > y0 + h + 3) out.push(`« ${s} » sort du cadre`);
    const cy = b.y + b.h / 2;
    for (const r of rects) if (r.w < w * 0.9 && b.x >= r.x && b.x <= r.x + r.w && cy > r.y && cy < r.y + r.h && b.x + b.w > r.x + r.w + 2) { out.push(`« ${s} » dépasse de sa case`); break; }
  }
  texts.forEach((a, i) => texts.slice(i + 1).forEach((c) => {
    const ox = Math.min(a.b.x + a.b.w, c.b.x + c.b.w) - Math.max(a.b.x, c.b.x), oy = Math.min(a.b.y + a.b.h, c.b.y + c.b.h) - Math.max(a.b.y, c.b.y);
    if (ox > 3 && oy > 3) out.push(`« ${a.s} » et « ${c.s} » se chevauchent`);
  }));
  return out.slice(0, 6);
}
