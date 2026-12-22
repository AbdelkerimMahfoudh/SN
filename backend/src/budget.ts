import { mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';

/** USD per million tokens. Anything not listed is priced at the most expensive rate, so an unknown model can't overspend. */
const PRICES: Record<string, { input: number; output: number }> = {
  'claude-sonnet-5-5': { input: 2, output: 10 },
  'claude-sonnet-5': { input: 2, output: 10 },
  'claude-opus-5-5': { input: 4, output: 20 },
  'claude-opus-5': { input: 5, output: 25 },
  'claude-opus-4-8': { input: 5, output: 25 },
  'claude-haiku-5-5': { input: 0.5, output: 2.5 },
  // OpenAI standard rates, short context (developers.openai.com/api/docs/pricing, read 2026-12-21).
  'gpt-6.2-sol': { input: 2, output: 10 },
  'gpt-6.1-sol': { input: 2, output: 10 },
  'gpt-6.1-terra': { input: 1, output: 5 },
  'gpt-6-luna': { input: 0.1, output: 0.5 },
  'gpt-6.3-astra': { input: 8, output: 40 },
};
const UNKNOWN_PRICE = { input: 20, output: 75 };

export interface Usage {
  model: string;
  inputTokens: number;
  outputTokens: number;
}

export function costUsd(u: Usage): number {
  const p = PRICES[u.model] ?? UNKNOWN_PRICE;
  return (u.inputTokens * p.input + u.outputTokens * p.output) / 1_000_000;
}

interface State {
  month: string;
  spentUsd: number;
}

export interface Budget {
  /** Holds `amount` against this month's limit before a model call; false when it would exceed the limit. */
  reserve(amount: number): boolean;
  /** Replaces a reservation with what the call really cost (0 when it failed before any tokens were billed). */
  settle(reserved: number, actual: number): void;
  status(): { month: string; spentUsd: number; reservedUsd: number; limitUsd: number };
}

/**
 * Monthly spending cap, persisted to a small JSON file so a restart doesn't reset it.
 * Reserving the worst case before each call keeps concurrent requests from overshooting together.
 * It's an estimate from token counts: keep a hard limit in the provider's console as well.
 */
export function createBudget(limitUsd: number, file: string, now = () => new Date()): Budget {
  const monthOf = () => now().toISOString().slice(0, 7);
  let state: State = { month: monthOf(), spentUsd: 0 };
  try {
    const saved = JSON.parse(readFileSync(file, 'utf8')) as State;
    if (typeof saved.month === 'string' && Number.isFinite(saved.spentUsd)) state = saved;
  } catch {
    // First start, or no file yet.
  }
  let reserved = 0;

  const rollover = () => {
    const m = monthOf();
    if (state.month !== m) state = { month: m, spentUsd: 0 };
  };
  const save = () => {
    mkdirSync(dirname(file), { recursive: true });
    const tmp = `${file}.tmp`;
    writeFileSync(tmp, JSON.stringify(state));
    renameSync(tmp, file);
  };

  return {
    reserve(amount) {
      rollover();
      if (state.spentUsd + reserved + amount > limitUsd) return false;
      reserved += amount;
      return true;
    },
    settle(amount, actual) {
      rollover();
      reserved = Math.max(0, reserved - amount);
      state.spentUsd = Math.round((state.spentUsd + actual) * 1e6) / 1e6;
      save();
    },
    status() {
      rollover();
      return { month: state.month, spentUsd: state.spentUsd, reservedUsd: reserved, limitUsd };
    },
  };
}
