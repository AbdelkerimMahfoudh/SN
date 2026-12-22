import { test } from 'node:test';
import assert from 'node:assert/strict';
import sharp from 'sharp';
import { buildMessages, toBlock } from './providers/claude.js';
import { getProvider } from './providers/index.js';

test('large JPEG is downscaled to 2000px and stays JPEG', async () => {
  const big = await sharp({ create: { width: 3024, height: 4032, channels: 3, background: '#ffffff' } }).jpeg().toBuffer();
  const b = await toBlock({ name: 'p.jpg', mime: 'image/jpeg', data: new Uint8Array(big) });
  assert.equal(b.type, 'image');
  if (b.type !== 'image' || b.source.type !== 'base64') throw new Error('unexpected');
  assert.equal(b.source.media_type, 'image/jpeg');
  const meta = await sharp(Buffer.from(b.source.data, 'base64')).metadata();
  assert.equal(Math.max(meta.width!, meta.height!), 2000);
});

test('PDF becomes a document block', async () => {
  const b = await toBlock({ name: 's.pdf', mime: 'application/pdf', data: new TextEncoder().encode('%PDF-1.7') });
  assert.equal(b.type, 'document');
});

test('history maps roles and starts with the teacher', () => {
  const msgs = buildMessages(
    { system: 's', prompt: 'p', files: [], history: [{ role: 'correction', text: 'orphan' }, { role: 'enseignant', text: 'Q1' }, { role: 'correction', text: 'A1' }] },
    [{ type: 'text', text: 'Détaille la question 2' }],
  );
  assert.deepEqual(msgs.map((m) => m.role), ['user', 'assistant', 'user']);
});

test('claude provider refuses to start without a key', () => {
  assert.throws(() => getProvider('claude', {}), /ANTHROPIC_API_KEY/);
  assert.equal(getProvider('claude', { ANTHROPIC_API_KEY: 'x' }).id, 'claude:claude-sonnet-5-5');
});

test('openai provider: key required, default model, history shape', async () => {
  const { buildInput } = await import('./providers/openai.js');
  assert.throws(() => getProvider('openai', {}), /OPENAI_API_KEY/);
  assert.equal(getProvider('openai', { OPENAI_API_KEY: 'x' }).id, 'openai:gpt-6.2-sol');
  const items = buildInput(
    { system: 's', prompt: 'p', files: [], history: [{ role: 'correction', text: 'x' }, { role: 'enseignant', text: 'Q' }, { role: 'correction', text: 'A' }] },
    [{ type: 'input_text', text: 'suite' }],
  );
  assert.deepEqual(items.map((i) => (i as { role: string }).role), ['user', 'assistant', 'user']);
});
