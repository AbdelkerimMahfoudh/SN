import { appendFileSync, existsSync, mkdirSync, readFileSync } from 'node:fs';
import { dirname } from 'node:path';

/** One line per model call, kept in SN's data volume so it survives restarts and model switches. Metadata only. */
export interface UsageRecord {
  ts: string;
  /** "app" for corrections, "exercice" for each call of an exercise creation, "compare" for the comparison tool. */
  source: 'app' | 'compare' | 'exercice' | 'dessin' | 'notation';
  provider: string;
  model?: string;
  inTok?: number;
  outTok?: number;
  usd: number;
  ms: number;
  files: number;
  ok: boolean;
  error?: string;
}

export function appendUsage(file: string, r: UsageRecord) {
  try {
    mkdirSync(dirname(file), { recursive: true });
    appendFileSync(file, JSON.stringify(r) + '\n');
  } catch (e) {
    // Never fail a correction because the log couldn't be written.
    console.error(JSON.stringify({ ev: 'usage_log_error', error: e instanceof Error ? e.message : String(e) }));
  }
}

export interface UsageSummary {
  provider: string;
  requests: number;
  errors: number;
  inTok: number;
  outTok: number;
  usd: number;
  avgMs: number;
}

/** Totals per provider for one month ("2026-12"), most expensive first. */
export function summarize(file: string, month: string): UsageSummary[] {
  if (!existsSync(file)) return [];
  const by = new Map<string, UsageSummary & { ms: number }>();
  for (const line of readFileSync(file, 'utf8').split('\n')) {
    if (!line.trim()) continue;
    let r: UsageRecord;
    try { r = JSON.parse(line); } catch { continue; }
    if (!r.ts?.startsWith(month)) continue;
    const s = by.get(r.provider) ?? { provider: r.provider, requests: 0, errors: 0, inTok: 0, outTok: 0, usd: 0, avgMs: 0, ms: 0 };
    s.requests++;
    if (!r.ok) s.errors++;
    s.inTok += r.inTok ?? 0;
    s.outTok += r.outTok ?? 0;
    s.usd += r.usd;
    s.ms += r.ms;
    by.set(r.provider, s);
  }
  return [...by.values()]
    .map(({ ms, ...s }) => ({ ...s, usd: Math.round(s.usd * 1e4) / 1e4, avgMs: Math.round(ms / s.requests) }))
    .sort((a, b) => b.usd - a.usd);
}
