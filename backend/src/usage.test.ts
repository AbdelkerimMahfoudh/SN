import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { appendUsage, summarize } from './usage.js';

test('usage log sums per provider for the month only', () => {
  const file = join(mkdtempSync(join(tmpdir(), 'sn-usage-')), 'usage.jsonl');
  const base = { source: 'app' as const, files: 1, ms: 1000, ok: true };
  appendUsage(file, { ...base, ts: '2026-12-21T10:00:00Z', provider: 'openai:gpt-6.2-sol', inTok: 3000, outTok: 400, usd: 0.01 });
  appendUsage(file, { ...base, ts: '2026-12-21T11:00:00Z', provider: 'openai:gpt-6.2-sol', inTok: 1000, outTok: 200, usd: 0.004, ms: 3000 });
  appendUsage(file, { ...base, ts: '2026-12-21T12:00:00Z', provider: 'claude:claude-sonnet-5-5', usd: 1, ok: false });
  appendUsage(file, { ...base, ts: '2026-11-30T12:00:00Z', provider: 'openai:gpt-6.2-sol', usd: 5 });
  const s = summarize(file, '2026-12');
  assert.deepEqual(s.map((r) => [r.provider, r.requests, r.errors, r.usd]), [['claude:claude-sonnet-5-5', 1, 1, 1], ['openai:gpt-6.2-sol', 2, 0, 0.014]]);
  assert.equal(s[1].inTok, 4000);
  assert.equal(s[1].avgMs, 2000);
});
