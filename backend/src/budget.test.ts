import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createBudget, costUsd } from './budget.js';
import { createApp } from './app.js';
import { loadConfig } from './config.js';
import type { CorrectionProvider } from './providers/types.js';

const tmpFile = () => join(mkdtempSync(join(tmpdir(), 'sn-budget-')), 'budget.json');

test('Sonnet 5.5 pricing and the safe price for unknown models', () => {
  assert.equal(costUsd({ model: 'claude-sonnet-5-5', inputTokens: 1_000_000, outputTokens: 100_000 }), 3);
  assert.equal(costUsd({ model: 'something-new', inputTokens: 1_000_000, outputTokens: 0 }), 20);
  assert.equal(costUsd({ model: 'gpt-6.2-sol', inputTokens: 10_000, outputTokens: 2_000 }), 0.04);
});

test('reservations stop concurrent requests from overshooting the cap', () => {
  const b = createBudget(2, tmpFile());
  assert.ok(b.reserve(1));
  assert.ok(b.reserve(1));
  assert.equal(b.reserve(1), false);
  b.settle(1, 0.1);
  assert.equal(b.reserve(1), false); // 0.10 spent + 1 still held + 1
  b.settle(1, 0.1);
  assert.ok(b.reserve(1));
});

test('spend survives a restart and resets with the month', () => {
  const file = tmpFile();
  let date = new Date('2026-12-30T10:00:00Z');
  const a = createBudget(25, file, () => date);
  a.reserve(1);
  a.settle(1, 24.5);
  const b = createBudget(25, file, () => date);
  assert.equal(b.status().spentUsd, 24.5);
  assert.equal(b.reserve(1), false);
  date = new Date('2027-01-01T00:00:01Z');
  assert.ok(b.reserve(1));
  assert.equal(b.status().spentUsd, 0);
});

test('the endpoint answers 503 in French once the month is spent', async () => {
  const paid: CorrectionProvider = {
    id: 'paid', isMock: false,
    async correct() { return { text: 'ok', usage: { model: 'claude-sonnet-5-5', inputTokens: 1000, outputTokens: 1000 } }; },
  };
  const budget = createBudget(1.5, tmpFile());
  const app = createApp({ ...loadConfig({}), requestReserveUsd: 1 }, paid, budget);
  const send = () => {
    const fd = new FormData();
    fd.set('payload', JSON.stringify({ prompt: 'Corrige' }));
    return app.request('/v1/corrections', { method: 'POST', body: fd });
  };
  assert.equal((await send()).status, 200);
  assert.ok(Math.abs(budget.status().spentUsd - 0.012) < 1e-9);
  budget.reserve(0.5); // another request in flight
  const r = await send();
  assert.equal(r.status, 503);
  assert.match((await r.json()).error, /budget mensuel/);
});
