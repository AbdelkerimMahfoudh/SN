import { TOTAL, type Note, type Question } from './types.ts';

/** Added in hundredths, so that quarters and fifths never drift. */
export const total = (list: { points: number }[]) => list.reduce((n, x) => n + Math.round(x.points * 100), 0) / 100;
export const fr = (n: number) => String(n).replace('.', ',');
export const isExact = (questions: Question[]) => total(questions) === TOTAL;

/** Next value of a mark or of a question's points, by quarters, within limits. */
export function step(value: number, by: 1 | -1, min: number, max: number): number {
  const q = value * 4;
  const next = by > 0 ? Math.floor(q + 1e-9) + 1 : Math.ceil(q - 1e-9) - 1;
  return Math.min(max, Math.max(min, next / 4));
}

/** « 0,75 », « 1.5 » → a number, or null. */
export function readPoints(s: string): number | null {
  const n = Number(s.trim().replace(',', '.'));
  return s.trim() && Number.isFinite(n) && n > 0 && n <= TOTAL ? Math.round(n * 100) / 100 : null;
}

/** Brings the grid to exactly 20: in proportion, by quarters, each question keeping at least 0.25. */
export function scaleTo20(questions: Question[]): Question[] {
  const units = TOTAL * 4, sum = total(questions);
  if (!questions.length || questions.length > units || sum <= 0 || sum === TOTAL) return questions;
  const exact = questions.map((q) => (q.points / sum) * units);
  const out = exact.map((x) => Math.max(1, Math.floor(x)));
  for (let left = units - out.reduce((a, b) => a + b, 0); left; left += left > 0 ? -1 : 1) {
    // The one furthest from its fair share gives or receives a quarter.
    const gap = exact.map((x, i) => (left > 0 ? x - out[i] : out[i] > 1 ? out[i] - x : -Infinity));
    out[gap.indexOf(Math.max(...gap))] += left > 0 ? 1 : -1;
  }
  return questions.map((q, i) => ({ ...q, points: out[i] / 4, propose: undefined }));
}

export const toCheck = (notes: Note[]) => notes.filter((n) => n.averifier).length;
