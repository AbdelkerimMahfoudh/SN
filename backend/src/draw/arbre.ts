import { block, BlockError, line, mid, str, text, textWidth, title } from './base.js';

/** Pedigree. Generations come from the ids (« II3 » = 2nd generation); people keep the order they are given in. */
interface Person { id: string; sexe: string; atteint: boolean; note: string; gen: number; x: number }
const ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI'];
const S = 13;

/** Nearest positions to the wanted ones that keep the order and a minimum gap (pool adjacent violators). */
function spread(want: number[], gap: number): number[] {
  const blocks: { sum: number; n: number }[] = [];
  want.forEach((w, i) => {
    blocks.push({ sum: w - i * gap, n: 1 });
    for (let k = blocks.length - 1; k > 0 && blocks[k - 1].sum / blocks[k - 1].n > blocks[k].sum / blocks[k].n; k--) {
      blocks[k - 1].sum += blocks[k].sum; blocks[k - 1].n += blocks[k].n; blocks.pop();
    }
  });
  return blocks.flatMap((b) => Array<number>(b.n).fill(b.sum / b.n)).map((v, i) => v + i * gap);
}

export function arbre(raw: string): string {
  const d = JSON.parse(raw);
  const people: Person[] = (Array.isArray(d.individus) ? d.individus : []).map((p: Record<string, unknown>) => {
    const id = str(p?.id).replace(/[\s_.-]/g, '');
    const g = typeof p?.generation === 'number' ? p.generation : ROMAN.indexOf(/^(VI|IV|V|I{1,3})\d+$/.exec(id)?.[1] ?? '') + 1;
    if (!id || g < 1 || g > 6) throw new BlockError(`arbre : génération inconnue pour « ${id} » (identifiant du type II3, ou champ « generation »)`);
    return { id, sexe: str(p.sexe).toUpperCase(), atteint: p.atteint === true, note: str(p.note), gen: g, x: 0 };
  });
  const by = new Map(people.map((p) => [p.id, p]));
  if (people.length < 3 || people.length > 40 || by.size !== people.length) throw new BlockError('arbre : 3 à 40 individus aux identifiants différents');
  for (const p of people) if (!['M', 'F', '?'].includes(p.sexe)) throw new BlockError(`arbre : « sexe » de ${p.id} doit être M, F ou ?`);
  const gens = [...new Set(people.map((p) => p.gen))].sort((a, b) => a - b).map((g) => people.filter((p) => p.gen === g));
  const clean = (v: unknown) => str(v).replace(/[\s_.-]/g, '');
  const couples = (Array.isArray(d.couples) ? d.couples : []).map((c: { parents?: unknown[]; enfants?: unknown[]; consanguin?: unknown }) => {
    const get = (v: unknown) => { const p = by.get(clean(v)); if (!p) throw new BlockError(`arbre : individu « ${str(v)} » inconnu dans un couple`); return p; };
    const parents = (Array.isArray(c?.parents) ? c.parents : []).map(get), enfants = (Array.isArray(c?.enfants) ? c.enfants : []).map(get);
    if (parents.length !== 2) throw new BlockError('arbre : un couple a deux parents');
    const [a, b] = parents, row = people.filter((p) => p.gen === a.gen);
    if (a.gen !== b.gen || Math.abs(row.indexOf(a) - row.indexOf(b)) !== 1) throw new BlockError(`arbre : ${a.id} et ${b.id} doivent être voisins dans la liste « individus »`);
    if (a.sexe !== '?' && a.sexe === b.sexe) throw new BlockError(`arbre : ${a.id} et ${b.id} ont le même sexe`);
    if (enfants.some((e) => e.gen !== a.gen + 1)) throw new BlockError(`arbre : les enfants de ${a.id} et ${b.id} doivent être à la génération suivante`);
    return { a, b, enfants, consanguin: c.consanguin === true };
  });
  if (!couples.length) throw new BlockError('arbre : il faut au moins un couple');
  const kids = couples.flatMap((c: { enfants: Person[] }) => c.enfants);
  if (new Set(kids).size !== kids.length) throw new BlockError('arbre : un enfant figure dans deux couples');

  const gap = Math.max(58, ...people.map((p) => Math.max(textWidth(p.id), textWidth(p.note)) + 16));
  for (const g of gens) g.forEach((p, i) => { p.x = (i - (g.length - 1) / 2) * gap; });
  const mean = (v: number[]) => v.reduce((a, b) => a + b, 0) / v.length;
  for (let k = 0; k < 400; k++) {
    for (const c of couples) if (c.enfants.length) {
      const off = ((c.a.x + c.b.x) / 2 - mean(c.enfants.map((e: Person) => e.x))) / 3;
      c.a.x -= off; c.b.x -= off;
      for (const e of c.enfants) e.x += off;
    }
    for (const g of gens) spread(g.map((p) => p.x), gap).forEach((x, i) => { g[i].x = x; });
  }
  const notes = people.some((p) => p.note);
  // Two families whose child bars would meet get bars at different heights.
  const level = new Map<unknown, number>();
  let levels = 1;
  for (const g of gens) {
    const bars: { l: number; r: number; k: number }[] = [];
    for (const c of couples) if (c.a.gen === g[0].gen && c.enfants.length) {
      const m = (c.a.x + c.b.x) / 2, xs = [m, ...c.enfants.map((e: Person) => e.x)], l = Math.min(...xs) - 6, r = Math.max(...xs) + 6;
      let k = 0; while (bars.some((b) => b.k === k && b.l < r && l < b.r)) k++;
      bars.push({ l, r, k }); level.set(c, k); levels = Math.max(levels, k + 1);
    }
  }
  const top = S + 6, below = S + (notes ? 36 : 20), rowH = below + 12 * levels + 18 + S;
  const Y = (p: Person) => top + gens.findIndex((g) => g[0].gen === p.gen) * rowH;
  const out: string[] = [];
  for (const c of couples) {
    const y = Y(c.a), m = (c.a.x + c.b.x) / 2;
    for (const o of c.consanguin ? [-2.5, 2.5] : [0]) out.push(line(c.a.x, y + o, c.b.x, y + o));
    if (!c.enfants.length) continue;
    const bar = y + below + 8 + level.get(c)! * 12, xs = c.enfants.map((e: Person) => e.x);
    out.push(line(m, y, m, bar), line(Math.min(m, ...xs), bar, Math.max(m, ...xs), bar));
    for (const e of c.enfants) out.push(line(e.x, bar, e.x, Y(e)));
  }
  const symbol = (x: number, y: number, sexe: string, atteint: boolean, s = S) => {
    const st = `fill="${atteint ? '#000' : '#fff'}" stroke="#000" stroke-width="1.8"`;
    return sexe === 'M' ? `<rect x="${(x - s).toFixed(1)}" y="${y - s}" width="${2 * s}" height="${2 * s}" ${st}/>` : sexe === 'F' ? `<circle cx="${x.toFixed(1)}" cy="${y}" r="${s}" ${st}/>`
      : `<polygon points="${x.toFixed(1)},${y - s - 2} ${(x + s + 2).toFixed(1)},${y} ${x.toFixed(1)},${y + s + 2} ${(x - s - 2).toFixed(1)},${y}" ${st}/>`;
  };
  for (const p of people) {
    out.push(symbol(p.x, Y(p), p.sexe, p.atteint), text(p.x, Y(p) + S + 16, p.id, mid));
    if (p.note) out.push(text(p.x, Y(p) + S + 32, p.note, `${mid} font-weight="bold"`));
  }
  let l = Math.min(...people.map((p) => p.x)) - gap / 2 - 30, r = Math.max(...people.map((p) => p.x)) + gap / 2 + 6;
  const legend: [string, boolean, string][] = [['M', false, 'homme sain'], ['F', false, 'femme saine'], ['M', true, 'homme atteint'], ['F', true, 'femme atteinte']];
  if (people.some((p) => p.sexe === '?')) legend.push(['?', false, 'sexe ou état inconnu']);
  if (r - l < 300) { const m = (300 - r + l) / 2; l -= m; r += m; }
  for (const g of gens) out.push(text(l + 4, Y(g[0]) + 5, ROMAN[g[0].gen - 1], 'font-weight="bold"'));
  let y = top + (gens.length - 1) * rowH + below + 22, x = l + 14;
  for (const [s, a, t] of legend) {
    const w = textWidth(t) + 34;
    if (x + w > r && x > l + 14) { x = l + 14; y += 20; }
    out.push(symbol(x, y - 4, s, a, 6), text(x + 13, y, t));
    x += w;
  }
  y = title(out, d.titre, (l + r) / 2, y + 6, r - l - 16);
  return block('arbre', raw, { x: l, y: 0, w: r - l, h: y + 10 }, out);
}
