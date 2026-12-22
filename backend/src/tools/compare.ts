// Sends the same exercise to every model whose key is set, and prints the answers and costs side by side (Markdown).
//   node dist/tools/compare.js "<consigne>" <file> [file…]
// Calls count against SN's monthly budget and go to the usage log (source "compare").
import { readFileSync } from 'node:fs';
import { basename } from 'node:path';
import { loadConfig } from '../config.js';
import { createBudget, costUsd } from '../budget.js';
import { appendUsage } from '../usage.js';
import { sniffMime } from '../files.js';
import { getProvider } from '../providers/index.js';
import { SYSTEM_PROMPT, splitTitle } from '../prompt.js';
import type { InputFile } from '../providers/types.js';
import { loadKeyFiles } from './keys.js';

loadKeyFiles();
const [prompt, ...paths] = process.argv.slice(2);
if (!prompt || !paths.length) {
  console.error('usage: compare.js "<consigne>" <file> [file…]');
  process.exit(2);
}
const config = loadConfig();
const budget = createBudget(config.monthlyBudgetUsd, config.budgetFile);

const files: InputFile[] = paths.map((p) => {
  const data = new Uint8Array(readFileSync(p));
  const mime = sniffMime(data);
  if (!mime) throw new Error(`${p} is neither an image nor a PDF.`);
  return { name: basename(p).replace(/^\d+-/, ''), mime, data };
});

const candidates = ['openai', 'claude'].flatMap((id) => {
  try { return [getProvider(id)]; } catch { return []; }
});
if (!candidates.length) { console.error('No provider key is set.'); process.exit(1); }

interface Result { provider: string; ms: number; usd: number; inTok?: number; outTok?: number; text?: string; error?: string }
const results: Result[] = [];
for (const provider of candidates) {
  if (!budget.reserve(config.requestReserveUsd)) { console.error(`Monthly budget reached: ${provider.id} skipped.`); continue; }
  const started = Date.now();
  let usd = config.requestReserveUsd;
  try {
    const out = await provider.correct({ system: SYSTEM_PROMPT, prompt, history: [], files }, AbortSignal.timeout(170_000));
    usd = out.usage ? costUsd(out.usage) : 0;
    const ms = Date.now() - started;
    appendUsage(config.usageFile, { ts: new Date().toISOString(), source: 'compare', provider: provider.id, model: out.usage?.model, inTok: out.usage?.inputTokens, outTok: out.usage?.outputTokens, usd, ms, files: files.length, ok: true });
    results.push({ provider: provider.id, ms, usd, inTok: out.usage?.inputTokens, outTok: out.usage?.outputTokens, text: splitTitle(out.text).text });
  } catch (e) {
    const ms = Date.now() - started;
    const error = e instanceof Error ? e.message : String(e);
    appendUsage(config.usageFile, { ts: new Date().toISOString(), source: 'compare', provider: provider.id, usd, ms, files: files.length, ok: false, error: error.slice(0, 200) });
    results.push({ provider: provider.id, ms, usd, error });
  } finally {
    budget.settle(config.requestReserveUsd, usd);
  }
}

const status = budget.status();
console.log([
  `# Comparaison SN — ${new Date().toISOString().slice(0, 16).replace('T', ' ')} UTC`,
  '',
  `Consigne : ${prompt}`,
  `Pièces jointes : ${files.map((f) => f.name).join(', ')}`,
  '',
  '| Modèle | Durée | Tokens (entrée / sortie) | Coût |',
  '|---|---|---|---|',
  ...results.map((r) => `| ${r.provider} | ${(r.ms / 1000).toFixed(1)} s | ${r.inTok ?? '–'} / ${r.outTok ?? '–'} | $${r.usd.toFixed(4)} |`),
  '',
  ...results.flatMap((r) => [`## ${r.provider}`, '', r.error ? `**Erreur :** ${r.error}` : r.text ?? '', '']),
  `Budget du mois : $${status.spentUsd.toFixed(4)} sur $${status.limitUsd}`,
].join('\n'));
