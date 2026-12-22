function int(name: string, fallback: number): number {
  const v = Number(process.env[name]);
  return Number.isFinite(v) && v > 0 ? v : fallback;
}

function num(name: string, fallback: number): number {
  const v = Number(process.env[name]);
  return Number.isFinite(v) && v > 0 ? v : fallback;
}

export interface Config {
  port: number;
  production: boolean;
  /** Shared app keys accepted in x-sn-app-key (comma-separated, allows rotation). */
  appKeys: string[];
  /** Which CorrectionProvider to use: "mock" until a model is chosen. */
  provider: string;
  maxFiles: number;
  maxFileBytes: number;
  maxPromptChars: number;
  ratePerHour: number;
  /** Monthly cap on estimated model spend, in USD. */
  monthlyBudgetUsd: number;
  /** Held against the cap for each request until its real cost is known. */
  requestReserveUsd: number;
  /** Where the month's spend is kept between restarts. */
  budgetFile: string;
  /** One JSON line per model call (cost log), next to the budget file. */
  usageFile: string;
}

export function loadConfig(env = process.env): Config {
  return {
    port: int('PORT', 8080),
    production: env.NODE_ENV === 'production',
    appKeys: (env.SN_APP_KEYS ?? '').split(',').map((s) => s.trim()).filter(Boolean),
    provider: env.SN_PROVIDER?.trim() || 'mock',
    maxFiles: int('SN_MAX_FILES', 10),
    maxFileBytes: int('SN_MAX_FILE_MB', 15) * 1024 * 1024,
    maxPromptChars: int('SN_MAX_PROMPT_CHARS', 4000),
    ratePerHour: int('SN_RATE_PER_HOUR', 40),
    monthlyBudgetUsd: num('SN_MONTHLY_BUDGET_USD', 25),
    requestReserveUsd: num('SN_REQUEST_RESERVE_USD', 1),
    budgetFile: env.SN_BUDGET_FILE?.trim() || './data/budget.json',
    usageFile: env.SN_USAGE_FILE?.trim() || './data/usage.jsonl',
  };
}
