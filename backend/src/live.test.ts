import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createApp } from './app.js';
import { createBudget } from './budget.js';
import { loadConfig } from './config.js';
import { livePreview } from './live.js';
import { readOpenAIStream } from './providers/openai.js';
import type { CorrectionProvider } from './providers/types.js';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

test('preview: the title never shows, whole or half-written', () => {
  for (const t of ['T', 'Titre', 'Titre : Gén', 'Titre : Génétique\n']) assert.equal(livePreview(t), '');
  assert.equal(livePreview('Titre : Génétique\n\n## Exercice 1\nLa F1'), '## Exercice 1\nLa F1');
  assert.equal(livePreview('**Cycle**\n\n', 'new'), '');
  assert.equal(livePreview('**Cycle**\n\n## Énoncé\nOn suit', 'new'), '## Énoncé\nOn suit');
  assert.equal(livePreview('Oui, car', 'follow-up'), 'Oui, car');
});

test('preview: drawing code is hidden until complete, then drawn', () => {
  const half = '## Énoncé\nVoici.\n```tableau\n{"titre":"D","colonnes":["A","B"],';
  assert.equal(livePreview(half, 'new'), '## Énoncé\nVoici.\n_Dessin en cours…_');
  assert.match(livePreview(half + '"lignes":[[1,2]]}\n```\n1- Q', 'new'), /```svg\n<svg[\s\S]*<\/svg>\n```\n1- Q$/);
  assert.equal(livePreview('A\n```svg\n<svg>'), 'A\n_Dessin en cours…_');
});

test('openai stream: text grows, usage and cut-off are kept, a broken stream is an error', async () => {
  const usage = { input_tokens: 10, output_tokens: 5 };
  async function* events(...list: unknown[]) { yield* list as never[]; }
  const d = (delta: string) => ({ type: 'response.output_text.delta', delta });
  const seen: string[] = [];
  const r = await readOpenAIStream(events(d('Bon'), d('jour'), { type: 'response.completed', response: { status: 'completed', usage } }), (t) => seen.push(t));
  assert.deepEqual(seen, ['Bon', 'Bonjour']);
  assert.equal(r.text, 'Bonjour');
  assert.deepEqual(r.response.usage, usage);
  const cut = await readOpenAIStream(events(d('x'), { type: 'response.incomplete', response: { status: 'incomplete', incomplete_details: { reason: 'max_output_tokens' }, usage } }));
  assert.equal(cut.response.incomplete_details?.reason, 'max_output_tokens');
  await assert.rejects(readOpenAIStream(events(d('x'))), /stream ended/);
  await assert.rejects(readOpenAIStream(events({ type: 'response.failed', response: { status: 'failed', usage, error: { message: 'panne' } } })), (e: Error & { usage?: unknown }) => /panne/.test(e.message) && !!e.usage);
});

test('HTTP: the ticket carries the text while it is written, for its own device only', async () => {
  let finish = () => {};
  const provider: CorrectionProvider = {
    id: 'mock', isMock: true,
    async correct(_i, _s, onText) { onText?.('Titre : T\n\nBonj'); await new Promise<void>((ok) => { finish = ok; }); return { text: 'Titre : T\n\nBonjour' }; },
  };
  const app = createApp({ ...loadConfig({}), appKeys: ['k'], ratePerHour: 9 }, provider, createBudget(25, join(tmpdir(), `sn-live-${process.pid}.json`)));
  const form = new FormData();
  form.append('payload', JSON.stringify({ prompt: 'Corrige', history: [] }));
  const h = { 'x-sn-app-key': 'k', 'x-sn-device': 'd' };
  const { job } = await (await app.request('/v1/corrections', { method: 'POST', body: form, headers: { ...h, 'x-sn-async': '1' } })).json();
  await new Promise((ok) => setTimeout(ok, 20));
  assert.deepEqual(await (await app.request(`/v1/corrections/${job}`, { headers: h })).json(), { pending: true, step: 'redaction', partial: 'Bonj' });
  assert.equal((await app.request(`/v1/corrections/${job}`, { headers: { ...h, 'x-sn-device': 'autre' } })).status, 404);
  finish();
  await new Promise((ok) => setTimeout(ok, 20));
  assert.equal((await (await app.request(`/v1/corrections/${job}`, { headers: h })).json()).text, 'Bonjour');
});
