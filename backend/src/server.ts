import { serve } from '@hono/node-server';
import { loadConfig } from './config.js';
import { getProvider } from './providers/index.js';
import { createApp } from './app.js';
import { createBudget } from './budget.js';
import { existsSync, readFileSync } from 'node:fs';

// Provider keys can come from files (NAME_FILE), so they never sit in the container's environment listing.
for (const name of ['OPENAI_API_KEY', 'ANTHROPIC_API_KEY']) {
  const file = process.env[`${name}_FILE`];
  if (file && !process.env[name] && existsSync(file)) process.env[name] = readFileSync(file, 'utf8').trim();
}

const config = loadConfig();
if (config.production && config.appKeys.length === 0) {
  console.error('SN_APP_KEYS must be set in production.');
  process.exit(1);
}
const provider = getProvider(config.provider);
const budget = createBudget(config.monthlyBudgetUsd, config.budgetFile);
console.log(JSON.stringify({ ev: 'start', provider: provider.id, port: config.port, budget: budget.status() }));
serve({ fetch: createApp(config, provider, budget).fetch, port: config.port });
console.log(`SN backend on :${config.port} (provider: ${provider.id})`);
