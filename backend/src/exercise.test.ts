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
import { drawScenarios, fitPoints, parseSpec, splitExercise, splitHead, sumPoints, type ExerciseSpec } from './exercise/spec.js';
import { renderBlocks, restoreBlocks } from './draw/blocks.js';
import { createExercise } from './exercise/create.js';
import { createSet, parseSet, takeApart, targets, type SetSpec } from './exercise/set.js';
import { newExercisePrompt } from './exercise/prompt.js';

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
  assert.equal(typeof parseSpec({ ...raw, serie: 'M', parties: ['reflexe'], chapitre: 'nerveux' }), 'string');
  assert.match(parseSpec({ ...raw, points: 2, parties: CHAPITRES[0].parties.map((p) => p.id) }) as string, /Trop de parties/);
  assert.ok((parseSpec({ ...raw, chapitre: 'nerveux', serie: 'M', parties: ['synapse'] }) as ExerciseSpec).exclues.some((p) => p.id === 'reflexe'));
});

test('drawn situations never need an unselected part, avoid used ones, and cover the selection', () => {
  const n = CHAPITRES[0].scenarios.length;
  for (let i = 0; i < n; i++) for (const s of drawScenarios(spec, (m) => i % m)) assert.ok(s.parties.every((p) => raw.parties.includes(p)));
  const [first] = drawScenarios(spec, () => 0);
  assert.notEqual(drawScenarios({ ...spec, eviter: [first.id] }, () => 0)[0].id, first.id);
  // Every part of every chapter reaches the model, through a situation or as a short question.
  for (const c of CHAPITRES) for (const serie of ['SN', 'M']) {
    const parties = c.parties.filter((p) => (p.series as string[]).includes(serie)).map((p) => p.id);
    if (!parties.length) continue;
    const s = parseSpec({ ...raw, chapitre: c.id, serie, parties, points: 8 }) as ExerciseSpec;
    const drawn = drawScenarios(s), prompt = newExercisePrompt(s, drawn), covered = drawn.flatMap((d) => d.parties);
    assert.ok(drawn.length >= 2 && drawn.length <= 3, c.id);
    for (const p of s.incluses) assert.ok(covered.includes(p.id) || prompt.split('Ces parties n’ont pas de document')[1]?.includes(p.nom), p.id);
  }
  assert.deepEqual((parseSpec({ ...raw, eviter: ['a,b', 'c'] }) as ExerciseSpec).eviter, ['a', 'b', 'c']);
});

test('points add up, whatever the notation, titles excluded', () => {
  assert.equal(sumPoints('# Exercice (4 pts)\n1- A (0,5 pt)\n2- B (1.25pt) (2 pts) (0,25pt)'), 4);
});

test('blocks: drawn, escaped, and restored to the same numbers', () => {
  const { text, errors } = renderBlocks(CURVE);
  assert.deepEqual(errors, []);
  assert.match(text, /^```svg\n<svg /);
  assert.match(text, /Doc &lt;1&gt;/);
  assert.equal((text.match(/<path/g) ?? []).length, 2);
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

const everything = CHAPITRES.map((c) => ({ id: c.id, parties: c.parties.map((p) => p.id) }));
const serieRaw = { mode: 'serie', serie: 'SN', chapitres: everything, type: 'document', difficulte: 'moyen', points: 5, nombre: 12, graine: 7 };

test('série: 2 to 20 exercises, every chapter and part used, same share-out each time', () => {
  for (const serie of ['SN', 'M'] as const) for (const nombre of [6, 12, 20]) {
    const s = parseSet({ ...serieRaw, serie, nombre }) as SetSpec;
    assert.equal(s.items.length, nombre);
    const seen = new Set(s.items.flatMap((i) => i.spec.incluses.map((p) => p.id)));
    for (const c of CHAPITRES) for (const p of c.parties) assert.equal(seen.has(p.id), (p.series as string[]).includes(serie), p.id);
    assert.deepEqual(parseSet({ ...serieRaw, serie, nombre }), s);
  }
  assert.match(parseSet({ ...serieRaw, nombre: 21 }) as string, /2 à 20/);
  assert.match(parseSet({ ...serieRaw, nombre: 3 }) as string, /chapitres pour 3/);
  assert.equal((parseSet({ ...serieRaw, nombre: 5, chapitres: [{ id: 'reproduction', parties: ['cycle'] }] }) as SetSpec).items.length, 5);
});

test('exam: 20 points, three chapters in the exercises, and what is left out is said', () => {
  for (let graine = 0; graine < 12; graine++) {
    const s = parseSet({ ...serieRaw, mode: 'examen', graine }) as SetSpec;
    assert.deepEqual(s.items.map((i) => i.label), ['QCM', 'QROC', 'Exercice 1', 'Exercice 2', 'Exercice 3']);
    assert.equal(s.items.reduce((n, i) => n + i.spec.points, 0), 20);
    assert.equal(new Set(s.items.slice(2).map((i) => i.spec.chapitre.id)).size, 3);
    const used = new Set(s.items.flatMap((i) => i.spec.incluses.map((p) => p.nom)));
    assert.ok(s.nonEvaluees.every((n) => !used.has(n)));
    for (const i of s.items) assert.ok(i.spec.incluses.length && i.spec.incluses.length <= i.spec.points * 4);
  }
  for (let exercices = 2; exercices <= 6; exercices++) {
    const s = parseSet({ ...serieRaw, mode: 'examen', exercices }) as SetSpec;
    assert.equal(s.items.length, exercices + 2);
    assert.equal(s.items.reduce((n, i) => n + i.spec.points, 0), 20);
    assert.ok(s.items.every((i) => i.spec.pointsFixes));
  }
  assert.match(parseSet({ ...serieRaw, mode: 'examen', exercices: 7 }) as string, /2 à 6/);
  const small = parseSet({ ...serieRaw, mode: 'examen', chapitres: [{ id: 'coeur', parties: ['pression'] }] }) as SetSpec;
  assert.ok(small.items.every((i) => i.spec.incluses.length === 1) && !small.nonEvaluees.length);
});

test('a set is put together, taken apart, and a follow-up changes only the exercise named', async () => {
  const set = parseSet({ ...serieRaw, nombre: 3, chapitres: [{ id: 'nerveux', parties: ['synapse', 'nerf', 'jonction'] }] }) as SetSpec;
  let n = 0;
  const make = (body: (i: { prompt: string; task?: string }) => string): CorrectionProvider => ({ id: 't', isMock: true, async correct(i) { return { text: i.task === 'controle' ? '{"problemes":[]}' : body(i) }; } });
  const steps: string[] = [];
  const first = await createSet(make(() => `Titre : T${++n}\n## Énoncé\n**Compétences méthodologiques — 5 points**\n\n${CURVE}\n1- Q (5 pts)\n## Corrigé\n1- R${n}`), set, '', [], () => {}, (p) => steps.push(p.step), () => () => {});
  assert.equal(takeApart(first.text).size, 3);
  assert.doesNotMatch(first.text, /Compétences/);
  assert.equal(steps.at(-1), 'ensemble:3/3');
  assert.equal(new Set(first.scenario!.split(',')).size, first.scenario!.split(',').length);
  const seen: string[] = [];
  const second = await createSet(make((i) => { seen.push(i.prompt); return '## Énoncé\nNOUVEAU (5 pts)\n## Corrigé\nNR'; }), set, 'Simplifie l’exercice n° 2', [{ role: 'correction', text: first.text }], () => {}, () => {}, () => () => {});
  const a = takeApart(first.text), b = takeApart(second.text);
  assert.equal(b.get('Exercice 2')!.enonce, 'NOUVEAU (5 pts)');
  assert.deepEqual(b.get('Exercice 1'), a.get('Exercice 1'));
  assert.deepEqual(b.get('Exercice 3'), a.get('Exercice 3'));
  const q = await createSet(make(() => 'Oui.'), set, 'Est-ce au programme ?', [{ role: 'correction', text: first.text }], () => {}, () => {}, () => () => {});
  assert.equal(q.text, 'Oui.');
  assert.deepEqual(targets('exercices 1 et 3, et le QCM', ['QCM', 'QROC', 'Exercice 1', 'Exercice 2', 'Exercice 3']), ['QCM', 'Exercice 1', 'Exercice 3']);
});

test('a set survives an exercise that fails, and stops when the budget does', async () => {
  const set = parseSet({ ...serieRaw, nombre: 2, chapitres: [{ id: 'nerveux', parties: ['synapse', 'nerf'] }] }) as SetSpec;
  const p: CorrectionProvider = { id: 't', isMock: true, async correct(i) { if (i.task === 'controle') return { text: '{"problemes":[]}' }; if (/n° 2/.test(i.prompt)) throw new Error('panne'); return { text: ex('5') }; } };
  const r = await createSet(p, set, '', [], () => {}, () => {}, () => () => {});
  assert.match(r.notice!, /Exercice 2 – Non créé/);
  assert.match(takeApart(r.text).get('Exercice 2')!.enonce, /pas pu être créé/);
  await assert.rejects(createSet(p, set, '', [], () => {}, () => {}, () => undefined), /budget/);
});

test('HTTP: an exam comes back through a ticket', async () => {
  const app = createApp({ ...loadConfig({}), appKeys: ['k'], usageFile: join(tmpdir(), `sn-u2-${process.pid}.jsonl`) }, mockProvider, createBudget(25, join(tmpdir(), `sn-b2-${process.pid}.json`)));
  const headers = { 'x-sn-app-key': 'k', 'x-sn-device': 'e2', 'x-sn-async': '1' };
  const f = new FormData(); f.append('payload', JSON.stringify({ prompt: '', history: [], exercise: { ...serieRaw, mode: 'examen' } }));
  const { job } = await (await app.request('/v1/corrections', { method: 'POST', body: f, headers })).json();
  await new Promise((ok) => setTimeout(ok, 300));
  const r = await (await app.request(`/v1/corrections/${job}`, { headers })).json();
  assert.equal(r.title, 'Sujet de Bac – série SN');
  assert.match(r.text, /\*\*II- Compétences méthodologiques \(15 points\)\*\*/);
  assert.equal(takeApart(r.text).size, 5);
});

test('série: 20 exercises on one small chapter never share a situation', async () => {
  const set = parseSet({ ...serieRaw, nombre: 20, chapitres: [{ id: 'nerveux', parties: ['synapse', 'nerf'] }] }) as SetSpec;
  const prompts: string[] = [];
  const p: CorrectionProvider = { id: 't', isMock: true, async correct(i) { if (i.task === 'controle') return { text: '{"problemes":[]}' }; prompts.push(i.prompt); return { text: ex('5') }; } };
  const r = await createSet(p, set, '', [], () => {}, () => {}, () => () => {});
  const ids = r.scenario!.split(',');
  assert.equal(new Set(ids).size, ids.length);
  assert.equal(takeApart(r.text).size, 20);
  assert.ok(prompts.filter((x) => /à ne pas reprendre :\n- /.test(x)).length >= 20 - ids.length);
});

test('exam points are made to add up, in the corrigé too', () => {
  const f = fitPoints('1- a (1 pt)\n2- b (0,5 pt)\n3- c (2 pts)', '1- A (1 pt)\n2- B (0,5 pt)\n3- C (2 pts)', 5)!;
  assert.equal(sumPoints(f.enonce), 5);
  assert.equal(sumPoints(f.corrige), 5);
  const g = fitPoints('1- a (3 pts)\n2- b (4 pts)', '1- A (3 pts)', 5)!;
  assert.equal(sumPoints(g.enonce), 5);
  assert.equal(g.aligned, false);
});

test('an exam keeps its total when the model gets it wrong, twice', async () => {
  const set = parseSet({ ...serieRaw, mode: 'examen', exercices: 4 }) as SetSpec;
  const p: CorrectionProvider = { id: 't', isMock: true, async correct(i) { return { text: i.task === 'controle' ? '{"problemes":[]}' : ex('5') }; } };
  for (const [prompt, history] of [['', []], ['Ajoute 3 points à l’exercice 2', null]] as const) {
    const first = history ?? [{ role: 'correction' as const, text: (await createSet(p, set, '', [], () => {}, () => {}, () => () => {})).text }];
    const r = await createSet(p, set, prompt, [...first], () => {}, () => {}, () => () => {});
    const total = [...takeApart(r.text).values()].reduce((n, x) => n + sumPoints(x.enonce), 0);
    assert.equal(total, 20);
  }
});
