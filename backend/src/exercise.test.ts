import { test } from 'node:test';
import assert from 'node:assert/strict';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createApp } from './app.js';
import { createBudget } from './budget.js';
import { loadConfig } from './config.js';
import { mockProvider } from './providers/mock.js';
import type { CorrectionProvider } from './providers/types.js';
import { CHAPITRES } from './exercise/catalogue.js';
import { drawScenario, parseSpec, splitExercise, splitHead, sumPoints, type ExerciseSpec } from './exercise/spec.js';
import { renderBlocks, restoreBlocks } from './exercise/blocks.js';
import { createExercise } from './exercise/create.js';

const raw = { chapitre: 'reproduction', serie: 'SN', parties: ['cycle', 'commande'], type: 'document', difficulte: 'moyen', points: 4 };
const spec = parseSpec(raw) as ExerciseSpec;
const CURVE = '```courbe\n{"titre":"Doc <1>","x":{"label":"Jours"},"y":{"label":"LH"},"y2":{"label":"E2"},"series":[{"nom":"H1","points":[[1,5],[14,40],[28,4]]},{"nom":"H2","axe":2,"points":[[1,40],[12,220],[28,30]]}]}\n```';

test('catalogue: every scenario uses known parts and every part has one, in each série', () => {
  for (const c of CHAPITRES) {
    const ids = new Set(c.parties.map((p) => p.id));
    for (const s of c.scenarios) for (const p of s.parties) assert.ok(ids.has(p), `${s.id}: ${p}`);
    for (const p of ids) assert.ok(c.scenarios.some((s) => s.parties.includes(p)), p);
  }
});

test('spec: validation, and excluded parts include those outside the série', () => {
  assert.equal(typeof parseSpec({ ...raw, parties: [] }), 'string');
  assert.equal(typeof parseSpec({ ...raw, type: 'toString' }), 'string');
  assert.equal(typeof parseSpec({ ...raw, points: 40 }), 'string');
  assert.equal(typeof parseSpec({ ...raw, serie: 'M', parties: ['pma'] }), 'string');
  assert.ok((parseSpec({ ...raw, serie: 'M' }) as ExerciseSpec).exclues.some((p) => p.id === 'pma'));
});

test('a drawn scenario never needs an unselected part, and avoids used ones', () => {
  const n = CHAPITRES[0].scenarios.length;
  for (let i = 0; i < n; i++) assert.ok(drawScenario(spec, (m) => i % m)!.parties.every((p) => raw.parties.includes(p)));
  const first = drawScenario(spec, () => 0)!;
  assert.notEqual(drawScenario({ ...spec, eviter: [first.id] }, () => 0)!.id, first.id);
});

test('points add up, whatever the notation, titles excluded', () => {
  assert.equal(sumPoints('# Exercice (4 pts)\n1- A (0,5 pt)\n2- B (1.25pt) (2 pts) (0,25pt)'), 4);
});

test('blocks: drawn, escaped, and restored to the same numbers', () => {
  const { text, errors } = renderBlocks(CURVE);
  assert.deepEqual(errors, []);
  assert.match(text, /^```svg\n<svg /);
  assert.match(text, /Doc &lt;1&gt;/);
  assert.equal((text.match(/<polyline/g) ?? []).length, 2);
  assert.equal(restoreBlocks(text), CURVE);
  const t = '```tableau\n{"titre":"T","colonnes":["Lot","Résultat"],"lignes":[["A",2.5]]}\n```';
  assert.match(renderBlocks(t).text, />2,5</);
  assert.equal(restoreBlocks(renderBlocks(t).text), t);
});

test('blocks: bad data is reported, not drawn', () => {
  assert.equal(renderBlocks('```courbe\n{oops\n```').errors.length, 1);
  assert.equal(renderBlocks('```courbe\n{"series":[{"nom":"a","points":[[3,1],[1,2]]}]}\n```').errors.length, 1);
  assert.equal(renderBlocks('```tableau\n{"colonnes":["a","b"],"lignes":[["1"]]}\n```').errors.length, 1);
});

const ex = (pts: string) => `Titre : T\n## Énoncé\n1- Q (${pts} pts)\n## Corrigé\n1- R`;
function scripted(answers: string[]) {
  const seen: { system: string; prompt: string }[] = [];
  const p: CorrectionProvider = { id: 't', isMock: true, async correct(i) { seen.push(i); const text = answers.shift(); if (text === undefined) throw new Error('no answer'); return { text }; } };
  return { p, seen };
}
const run = (p: CorrectionProvider, prompt = '') => createExercise(p, spec, prompt, [], new AbortController().signal, () => {});

test('create: clean exercise takes two calls and names excluded parts', async () => {
  const { p, seen } = scripted([ex('4'), '{"problemes":[]}']);
  const r = await run(p);
  assert.equal(seen.length, 2);
  assert.match(seen[0].prompt, /NON traitées[\s\S]*Contraception/);
  assert.equal(r.notice, undefined);
  assert.ok(r.scenario);
});

test('create: wrong total or a checker finding triggers one repair, reported to the teacher', async () => {
  const { p, seen } = scripted([ex('3'), '{"problemes":["Question 1 : exige la contraception"]}', ex('4')]);
  const r = await run(p);
  assert.equal(seen.length, 3);
  assert.match(seen[2].prompt, /3 au lieu de 4[\s\S]*contraception/);
  assert.match(r.text, /4 pts/);
  assert.match(r.notice!, /contraception/);
});

test('create: a failed check is said, not hidden', async () => {
  const { p } = scripted([ex('4'), 'pas du JSON']);
  assert.match((await run(p)).notice!, /n’a pas pu être fait/);
});

test('create: a question about the exercise gets a plain answer', async () => {
  const { p, seen } = scripted(['Parce que le pic de LH précède l’ovulation.']);
  const r = await run(p, 'Pourquoi J15 ?');
  assert.equal(seen.length, 1);
  assert.equal(splitExercise(r.text), null);
});

test('HTTP: catalogue and creation through the same endpoint', async () => {
  const app = createApp({ ...loadConfig({}), appKeys: ['k'], usageFile: join(tmpdir(), `sn-u-${process.pid}.jsonl`) }, mockProvider, createBudget(25, join(tmpdir(), `sn-b-${process.pid}.json`)));
  const headers = { 'x-sn-app-key': 'k', 'x-sn-device': 'e1' };
  assert.equal((await app.request('/v1/catalogue')).status, 401);
  const cat = (await (await app.request('/v1/catalogue', { headers })).json()) as { chapitres: { parties: unknown[]; scenarios?: unknown }[] };
  assert.ok(cat.chapitres[0].parties.length > 5);
  assert.equal(cat.chapitres[0].scenarios, undefined);
  const post = (exercise: unknown) => { const f = new FormData(); f.append('payload', JSON.stringify({ prompt: '', history: [], exercise })); return app.request('/v1/corrections', { method: 'POST', body: f, headers }); };
  const body = (await (await post(raw)).json()) as { text: string; title: string };
  assert.equal(body.title, 'Exercice fictif');
  assert.match(splitExercise(body.text)!.enonce, /<svg/);
  assert.equal((await post({ ...raw, chapitre: 'x' })).status, 400);
});

test('title: found however the model writes it, and kept out of the text', () => {
  for (const head of ['Titre : Cycle ovarien', '**Cycle ovarien**', '# Cycle ovarien']) assert.deepEqual(splitHead(`${head}\n\n## Énoncé\n1`), { text: '## Énoncé\n1', title: 'Cycle ovarien' });
  assert.equal(splitHead('## Énoncé\n1').title, undefined);
});
