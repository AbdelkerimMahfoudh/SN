// Monthly cost report from the usage log: node dist/tools/usage-report.js [YYYY-MM]
import { loadConfig } from '../config.js';
import { createBudget } from '../budget.js';
import { summarize } from '../usage.js';

const config = loadConfig();
const month = process.argv[2] ?? new Date().toISOString().slice(0, 7);
const rows = summarize(config.usageFile, month);
const budget = createBudget(config.monthlyBudgetUsd, config.budgetFile).status();

console.log(`SN usage, ${month}`);
if (!rows.length) console.log('No model calls recorded.');
for (const r of rows) {
  console.log(`- ${r.provider}: ${r.requests} requests (${r.errors} failed), ${r.inTok} in / ${r.outTok} out tokens, $${r.usd.toFixed(4)}, ${(r.avgMs / 1000).toFixed(1)} s on average`);
}
if (budget.month === month) console.log(`Budget counter: $${budget.spentUsd.toFixed(4)} of $${budget.limitUsd}`);
