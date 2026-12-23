/** Smooth reveal of an answer that arrives in bursts (about one per second, less on a poor network). */

/** How much of `next` can stay on screen when `shown` characters of `prev` were. */
export function keepShown(prev: string, next: string, shown: number): number {
  const max = Math.min(shown, prev.length, next.length);
  let i = 0;
  while (i < max && prev[i] === next[i]) i++;
  return i;
}

/** The next cut position: spreads what is left over about `ticks` steps, and never stops inside a drawing. */
export function advance(text: string, shown: number, ticks: number): number {
  const to = Math.min(text.length, shown + Math.max(2, Math.ceil((text.length - shown) / ticks)));
  for (const m of text.matchAll(/^```svg[\s\S]*?^```/gm)) {
    const end = m.index + m[0].length;
    if (to > m.index && to < end) return end;
  }
  return to;
}

/** The visible part, without half-written markup at its end. */
export function visible(text: string, shown: number): string {
  if (shown >= text.length && !text) return '';
  const cut = text.slice(0, shown);
  const at = cut.lastIndexOf('\n') + 1;
  let last = cut.slice(at);
  if (/^[#>`*_-]*\s*$/.test(last) && !/^```$/.test(last)) last = '';
  last = last.replace(/(^|[^*])\*$/, '$1');
  if ((last.match(/\*\*/g) ?? []).length % 2) last = last.endsWith('**') ? last.slice(0, -2) : `${last}**`;
  return cut.slice(0, at) + last;
}
