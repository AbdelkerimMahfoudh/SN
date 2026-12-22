import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createApp } from './app.js';
import { createBudget } from './budget.js';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { loadConfig } from './config.js';
import { mockProvider } from './providers/mock.js';
import { splitTitle } from './prompt.js';

const config = { ...loadConfig({}), appKeys: ['k1'], ratePerHour: 3 };
const app = createApp(config, mockProvider, createBudget(25, join(tmpdir(), `sn-budget-${process.pid}.json`)));
const JPEG = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0, 0, 0, 0]);
const PDF = new TextEncoder().encode('%PDF-1.7\n');

function req(opts: { key?: string; device?: string; prompt?: string; files?: [Uint8Array, string][] } = {}) {
  const form = new FormData();
  form.append('payload', JSON.stringify({ prompt: opts.prompt ?? 'Corrige l’exercice 1', history: [] }));
  for (const [data, name] of opts.files ?? []) form.append('files', new File([data], name));
  return app.request('/v1/corrections', { method: 'POST', body: form, headers: { 'x-sn-app-key': opts.key ?? 'k1', 'x-sn-device': opts.device ?? 'd1' } });
}

test('health', async () => {
  const r = await app.request('/health');
  assert.equal(r.status, 200);
});

test('rejects a wrong app key', async () => {
  assert.equal((await req({ key: 'nope' })).status, 401);
});

test('accepts images and PDFs and returns French text', async () => {
  const r = await req({ device: 'd2', files: [[JPEG, 'page-1.jpg'], [PDF, 'sujet.pdf']] });
  assert.equal(r.status, 200);
  const body = (await r.json()) as { text: string; isMock: boolean };
  assert.match(body.text, /Pièces reçues par le serveur : 2 \(dont 1 PDF\)/);
  assert.equal(body.isMock, true);
});

test('rejects a file that is not an image or PDF', async () => {
  const r = await req({ device: 'd3', files: [[new TextEncoder().encode('MZ...'), 'virus.jpg']] });
  assert.equal(r.status, 415);
});

test('rate-limits per device', async () => {
  for (let i = 0; i < 3; i++) assert.equal((await req({ device: 'd4' })).status, 200);
  assert.equal((await req({ device: 'd4' })).status, 429);
});

test('extracts the title line', () => {
  assert.deepEqual(splitTitle('Titre : Génétique — exercice 2\n\n## Correction'), { title: 'Génétique — exercice 2', text: '## Correction' });
});

test('async: ticket, then the answer for the same device only', async () => {
  const form = new FormData();
  form.append('payload', JSON.stringify({ prompt: 'Corrige l’exercice 1', history: [] }));
  const h = { 'x-sn-app-key': 'k1', 'x-sn-device': 'd9' };
  const r = await app.request('/v1/corrections', { method: 'POST', body: form, headers: { ...h, 'x-sn-async': '1' } });
  assert.equal(r.status, 202);
  const { job } = (await r.json()) as { job: string };
  let body: { pending?: boolean; text?: string } = { pending: true };
  for (let i = 0; i < 50 && body.pending; i++) {
    await new Promise((ok) => setTimeout(ok, 20));
    body = await (await app.request(`/v1/corrections/${job}`, { headers: h })).json();
  }
  assert.ok(body.text);
  assert.equal((await app.request(`/v1/corrections/${job}`, { headers: { ...h, 'x-sn-device': 'other' } })).status, 404);
  assert.equal((await app.request(`/v1/corrections/${job}`, { headers: { ...h, 'x-sn-app-key': 'nope' } })).status, 401);
});
