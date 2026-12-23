import { test } from 'node:test';
import assert from 'node:assert/strict';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createApp } from './app.js';
import { createBudget } from './budget.js';
import { loadConfig } from './config.js';
import { analyseTest, clampMark, markCopy, parseQuestions, readMarks } from './marking/mark.js';
import type { Question } from './marking/types.js';
import { mockProvider } from './providers/mock.js';
import type { CorrectionInput, CorrectionProvider, InputFile } from './providers/types.js';

const q = (id: string, points: number, attendu = 'R'): Question => ({ id, partie: 'Exercice 1', numero: id, question: 'Q', attendu, points });
const page: InputFile = { name: 'p.jpg', mime: 'image/jpeg', data: new Uint8Array([0xff, 0xd8, 0xff]) };
const signal = new AbortController().signal;
function scripted(answers: unknown[]) {
  const seen: CorrectionInput[] = [];
  const p: CorrectionProvider = { id: 't', isMock: true, async correct(i) { seen.push(i); return { text: typeof answers[0] === 'string' ? answers.shift() as string : JSON.stringify(answers.shift()) }; } };
  return { p, seen };
}
const grid = (...points: number[]) => ({ titre: 'D', alertes: [], questions: points.map((x, i) => ({ partie: 'E', numero: `${i + 1}`, question: 'Q', attendu: 'R', points: x })) });

test('a grid must total exactly 20', () => {
  assert.equal((parseQuestions([q('q1', 12.5), q('q2', 7.5)]) as Question[]).length, 2);
  assert.match(parseQuestions([q('q1', 12), q('q2', 7.5)]) as string, /19,5/);
  assert.match(parseQuestions([q('q1', 12), q('q2', 8.25)]) as string, /20,25/);
  assert.equal((parseQuestions(Array.from({ length: 100 }, (_, i) => q(`q${i}`, 0.2))) as Question[]).length, 100);
  assert.equal(typeof parseQuestions([q('a', 10), q('a', 10)]), 'string');
});

test('marks stay within each question', () => {
  assert.equal(clampMark(3, 2), 2);
  assert.equal(clampMark(-1, 2), 0);
  assert.equal(clampMark(0.6, 2), 0.5);
  assert.equal(clampMark(0.2, 0.2), 0.2);
  const r = readMarks(JSON.stringify({ nom: 'A', notes: [{ id: 'q2', points: '99', reponse: '', justification: '' }, { id: 'q1', points: '0,5', reponse: '', justification: '' }] }), [q('q1', 1), q('q2', 19)])!;
  assert.deepEqual(r.notes.map((n) => [n.id, n.points]), [['q1', 0.5], ['q2', 19]]);
  assert.equal(readMarks('{"notes":[]}', [q('q1', 20)]), null);
});

test('a question the correction leaves out gets no mark of the model’s own', () => {
  const [n] = readMarks('{"notes":[{"id":"q1","points":20,"reponse":"x","justification":"juste"}]}', [q('q1', 20, '')])!.notes;
  assert.equal(n.points, 0);
  assert.equal(n.averifier, true);
});

test('analysis is read again when it does not total 20, and printed points are kept', async () => {
  const a = scripted([grid(10, 5), grid(10, 5, 5)]);
  const r = await analyseTest(a.p, [page], [page], signal, () => {});
  assert.equal(r.questions.length, 3);
  assert.match(a.seen[1].prompt, /totalisent 15/);
  assert.deepEqual(a.seen[0].files.map((f) => f.label!.split(',')[0]), ['SUJET', 'CORRIGÉ APPROUVÉ']);
  const b = scripted([grid(10, 9), grid(10, 9)]);
  assert.equal((await analyseTest(b.p, [page], [page], signal, () => {})).questions[1].points, 9);
});

test('marking uses the grid, and asks again when an answer is incomplete', async () => {
  const s = scripted(['pas de json', { nom: 'Sidi', notes: [{ id: 'q1', points: 11, reponse: 'x', justification: 'y' }] }]);
  const r = await markCopy(s.p, [q('q1', 20, 'NOTION-DU-PROF')], [page], signal, () => {});
  assert.equal(r.notes[0].points, 11);
  assert.match(s.seen[0].prompt, /NOTION-DU-PROF/);
  assert.equal(s.seen.length, 2);
});

test('routes: grid then marks, by ticket', async () => {
  const app = createApp({ ...loadConfig({}), appKeys: ['k'] }, mockProvider, createBudget(25, join(tmpdir(), `sn-mark-${process.pid}.json`)));
  const headers = { 'x-sn-app-key': 'k', 'x-sn-device': 'd' };
  const post = (fields: [string, number][], questions?: unknown) => {
    const f = new FormData();
    f.append('payload', JSON.stringify({ questions }));
    for (const [k, n] of fields) for (let i = 0; i < n; i++) f.append(k, new File([page.data], 'p.jpg'));
    return app.request('/v1/notation', { method: 'POST', body: f, headers });
  };
  const collect = async (r: Response) => { assert.equal(r.status, 202); const { job } = await r.json() as { job: string }; await new Promise((ok) => setTimeout(ok, 50)); return (await app.request(`/v1/corrections/${job}`, { headers })).json() as Promise<any>; };
  assert.equal((await post([['sujet', 1]])).status, 400);
  assert.equal((await post([['sujet', 21]])).status, 413);
  const { devoir } = await collect(await post([['sujet', 2], ['corrige', 1]]));
  assert.equal((await post([['copie', 1]], [{ ...devoir.questions[0] }])).status, 400);
  const all = await Promise.all(Array.from({ length: 8 }, async () => collect(await post([['copie', 2]], devoir.questions))));
  assert.ok(all.every((x) => x.copie.notes.length === 2));
});
