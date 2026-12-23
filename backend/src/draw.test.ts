import { test } from 'node:test';
import assert from 'node:assert/strict';
import { badBlocks, renderBlocks, restoreBlocks } from './draw/blocks.js';
import { svgProblems } from './draw/check.js';
import { smoothPath } from './draw/courbe.js';
import { contacts } from './draw/schema.js';
import { repairDrawings } from './draw/repair.js';
import { DRAWING_RULES } from './draw/prompt.js';
import { SAMPLES } from './draw/samples.js';
import type { CorrectionProvider } from './providers/types.js';

test('every sample and every example of the prompt is drawn cleanly and gives its data back', () => {
  const examples = [...DRAWING_RULES.matchAll(/^```(?!svg)\w+\n[\s\S]*?^```/gm)].map((m) => m[0]);
  assert.equal(examples.length, 6);
  for (const b of [...Object.values(SAMPLES), ...examples.filter((e) => !e.includes('"…","…"'))]) {
    const { text, errors } = renderBlocks(b);
    assert.deepEqual(errors, [], b);
    assert.doesNotMatch(text, /NaN|undefined|Infinity/);
    assert.deepEqual(svgProblems(text.replace(/^```svg\n|\n```$/g, '')), [], b);
    assert.equal(restoreBlocks(text), b);
  }
});

test('smoothing stays between neighbouring points', () => {
  const pts: [number, number][] = [[0, 10], [10, 10], [20, 100], [30, 20], [40, 20]];
  const c = [...smoothPath(pts).matchAll(/C([\d.]+) ([\d.]+) ([\d.]+) ([\d.]+) ([\d.]+) ([\d.]+)/g)].map((m) => m.slice(1).map(Number));
  c.forEach((s, i) => { const lo = Math.min(pts[i][1], pts[i + 1][1]), hi = Math.max(pts[i][1], pts[i + 1][1]); for (const y of [s[1], s[3]]) assert.ok(y >= lo - 0.1 && y <= hi + 0.1); });
});

test('impossible data is refused with a reason', () => {
  const bad = (k: string, d: unknown) => badBlocks(`\`\`\`${k}\n${JSON.stringify(d)}\n\`\`\``)[0]?.problem ?? '';
  assert.match(bad('schema', { lignes: [[{ id: 'a' }, { id: 'b' }]], fleches: [{ de: 'a', vers: 'z' }] }), /inconnue/);
  const ind = [{ id: 'I1', sexe: 'M' }, { id: 'I2', sexe: 'F' }, { id: 'I3', sexe: 'F' }, { id: 'II1', sexe: 'M' }];
  assert.match(bad('arbre', { individus: ind, couples: [{ parents: ['I1', 'I3'], enfants: ['II1'] }] }), /voisins/);
  assert.match(bad('cellules', { cellules: [{ nom: 'x', chromosomes: [{ taille: 9 }] }] }), /invalide/);
  assert.match(bad('cellules', { cellules: [{}] }), /cellules/);
});

test('freehand drawings: cut off, overflowing and overlapping names are seen', () => {
  const svg = (b: string) => `<svg viewBox="0 0 400 300">${b}</svg>`;
  assert.deepEqual(svgProblems(svg('<text x="20" y="40" font-size="13">Ovule</text>')), []);
  assert.match(svgProblems(svg('<text x="370" y="40" font-size="13">Sac embryonnaire</text>'))[0], /sort du cadre/);
  assert.match(svgProblems(svg('<rect x="10" y="20" width="60" height="30"/><text x="15" y="40" font-size="13">Cellules de Sertoli</text>'))[0], /dépasse/);
  assert.match(svgProblems(svg('<text x="20" y="40" font-size="13">Ovule</text><text x="30" y="42" font-size="13">Pollen</text>'))[0], /chevauchent/);
});

test('repair replaces only what was redone correctly, in one call', async () => {
  const good = SAMPLES.testicule, bad = '```courbe\n{"series":[]}\n```';
  const provider = (answer: string): CorrectionProvider => ({ id: 't', isMock: true, async correct() { return { text: answer }; } });
  const s = new AbortController().signal;
  assert.deepEqual(await repairDrawings(provider(SAMPLES.adn), `1-\n${bad}\n${good}`, s), { text: `1-\n${SAMPLES.adn}\n${good}`, usage: undefined, bad: 1, fixed: 1 });
  assert.equal((await repairDrawings(provider(bad), bad, s)).fixed, 0);
  assert.equal((await repairDrawings(provider('x'), good, s)).bad, 0);
});

test('cellules: a recombined chromatid keeps its two colours in the gametes', () => {
  const ana = { nom: 'Anaphase I', poles: [[{ taille: 3, couleur: 'p', chromatides: 2, alleles: [['A', 'A'], ['B', 'b']], echange: [false, true] }], [{ taille: 3, couleur: 'm', chromatides: 2, alleles: [['a', 'a'], ['b', 'B']], echange: [false, true] }]] };
  const gamete = (alleles: string[], couleur: string, more = {}) => ({ nom: 'G', chromosomes: [{ taille: 3, couleur, alleles, ...more }] });
  const segments = (cellules: unknown[]) => (renderBlocks('```cellules\n' + JSON.stringify({ titre: 'T', cellules }) + '\n```').text.match(/height="23"/g) ?? []).length;
  assert.equal(segments([ana]), 2);
  assert.equal(segments([ana, gamete(['A', 'B'], 'p'), gamete(['a', 'b'], 'm')]), 2);
  assert.equal(segments([ana, gamete(['A', 'b'], 'p'), gamete(['a', 'B'], 'm')]), 4);
  assert.equal(segments([gamete(['A', 'b'], 'p', { echange: true })]), 1);
});

/** The arrows as drawn, read back from the SVG (paths stop at the head, a few px before the box). */
const arrows = (svg: string) => [...svg.matchAll(/<path d="M([^"]+)" fill="none"/g)].map((m) => ({ pts: m[1].split('L').map((p) => p.split(' ').map(Number) as [number, number]) }));

test('schema: two arrows never merge into one', () => {
  const draw = (d: unknown) => arrows(renderBlocks('```schema\n' + JSON.stringify(d) + '\n```').text);
  const cell = (id: string, texte: string) => ({ id, texte });
  const f = (de: string, vers: string, texte: string, type?: string) => ({ de, vers, texte, type });
  // A real answer in which LH and « Stimulation » met and read as Leydig ↔ Sertoli.
  const real = { titre: 'T', lignes: [[cell('h', 'Hypothalamus')], [cell('a', 'Antéhypophyse')], [cell('l', 'Cellules de Leydig'), cell('s', 'Cellules de Sertoli')], [cell('t', 'Testostérone'), cell('i', 'Inhibine B')], [cell('g', 'Spermatogenèse')]], fleches: [f('h', 'a', 'GnRH pulsatile'), f('a', 'l', 'LH'), f('a', 's', 'FSH'), f('l', 't', 'Sécrétion'), f('s', 'i', 'Sécrétion'), f('t', 's', 'Stimulation'), f('s', 'g', 'Soutien'), f('t', 'h', 'RC négatif', '-'), f('t', 'a', 'Freine la LH', '-'), f('i', 'a', 'Freine la FSH', '-')] };
  const got = draw(real);
  assert.equal(got.length, 10);
  assert.equal(contacts(got), 0);
  let seed = 5;
  const rnd = (n: number) => (seed = (seed * 48271) % 2147483647) % n;
  let bad = 0;
  for (let k = 0; k < 60; k++) {
    const ids: string[] = [], lignes = Array.from({ length: 2 + rnd(3) }, () => Array.from({ length: 1 + rnd(3) }, () => { const id = `n${ids.length}`; ids.push(id); return cell(id, 'Cellules '.repeat(1 + rnd(2)) + id); }));
    const seen = new Set<string>(), fleches = [];
    for (let i = 0; i < ids.length + 1; i++) { const a = rnd(ids.length), b = rnd(ids.length); if (a !== b && !seen.has(`${a}-${b}`)) { seen.add(`${a}-${b}`); fleches.push(f(`n${a}`, `n${b}`, i % 2 ? 'Stimule' : '', i % 3 ? undefined : '-')); } }
    if (fleches.length && contacts(draw({ titre: 'T', lignes, fleches }))) bad++;
  }
  assert.equal(bad, 0);
});

test('ovary: every structure is drawn, its legends exist, and a wrong element is refused', () => {
  for (const type of ['primordial', 'primaire', 'secondaire', 'tertiaire', 'mur', 'rompu', 'corps_jaune', 'corps_blanc']) {
    const one = (legendes: unknown[]) => renderBlocks(`\`\`\`ovaire\n${JSON.stringify({ titre: 'T', structures: [{ type, nom: 'A', legendes }] })}\n\`\`\``);
    const bad = one([{ element: 'aile', texte: '1' }]);
    const names = bad.errors[0].match(/\(([^)]+)\)/)![1].split(', ');
    const ok = one(names.map((element, i) => ({ element, texte: String(i + 1) })));
    assert.deepEqual(ok.errors, []);
    assert.doesNotMatch(ok.text, /NaN|undefined/);
    assert.equal(restoreBlocks(ok.text).includes('"ovaire"'), false);
    assert.match(restoreBlocks(ok.text), /^```ovaire/);
  }
});
