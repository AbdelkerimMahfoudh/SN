import { randomInt } from 'node:crypto';
import { CHAPITRES, type Chapitre, type Partie, type Scenario, type Serie } from './catalogue.js';

export const TYPES = { document: 'exercice avec document(s)', qcm: 'QCM', qroc: 'QROC (questions à réponse ouverte courte)' } as const;
export const DIFFICULTES = { facile: 'facile', moyen: 'moyenne (niveau habituel du Bac)', difficile: 'difficile' } as const;

export interface ExerciseSpec {
  chapitre: Chapitre;
  serie: Serie;
  incluses: Partie[];
  exclues: Partie[];
  type: keyof typeof TYPES;
  difficulte: keyof typeof DIFFICULTES;
  points: number;
  /** Scenario ids already used in this conversation. */
  eviter: string[];
  /** In a série or an exam: the situations drawn for this exercise, and how it fits in the whole. */
  situations?: DrawnScenario[];
  consigne?: string;
  /** In an exam: the points can never change, whatever the model or the teacher's message says. */
  pointsFixes?: boolean;
}

/** Checks what the app sent against the catalogue. Returns a French message when it isn't usable. */
export function parseSpec(raw: unknown): ExerciseSpec | string {
  const r = (raw ?? {}) as Record<string, unknown>;
  const chapitre = CHAPITRES.find((c) => c.id === r.chapitre);
  if (!chapitre) return 'Chapitre inconnu.';
  if (r.serie !== 'SN' && r.serie !== 'M') return 'Série inconnue.';
  const serie = r.serie;
  const wanted = new Set(Array.isArray(r.parties) ? r.parties : []);
  const offered = chapitre.parties.filter((p) => p.series.includes(serie));
  const incluses = offered.filter((p) => wanted.has(p.id));
  if (!incluses.length) return 'Choisissez au moins une partie du chapitre.';
  if (typeof r.type !== 'string' || !Object.hasOwn(TYPES, r.type)) return 'Type d’exercice inconnu.';
  if (typeof r.difficulte !== 'string' || !Object.hasOwn(DIFFICULTES, r.difficulte)) return 'Difficulté inconnue.';
  const points = Number(r.points);
  if (!Number.isInteger(points) || points < 2 || points > 10) return 'Le nombre de points doit être compris entre 2 et 10.';
  if (incluses.length > points * 4) return `Trop de parties pour ${points} points : augmentez le barème ou décochez des parties.`;
  return {
    chapitre, serie, incluses, points,
    exclues: chapitre.parties.filter((p) => !incluses.includes(p)),
    type: r.type as ExerciseSpec['type'],
    difficulte: r.difficulte as ExerciseSpec['difficulte'],
    eviter: Array.isArray(r.eviter) ? r.eviter.filter((e): e is string => typeof e === 'string').flatMap((e) => e.split(',')).slice(-60) : [],
  };
}

export type DrawnScenario = Omit<Scenario, 'documents'> & { document: string };

/**
 * The server draws the situations: a model asked to "be random" keeps coming back to the same exercise. Together they
 * cover as many of the selected parts as an exercise of this size can carry; short questions cover the rest.
 */
export function drawScenarios(spec: ExerciseSpec, pick = (n: number) => randomInt(n)): DrawnScenario[] {
  if (spec.type !== 'document') return [];
  const left = new Set(spec.incluses.map((p) => p.id)), ok = new Set(left);
  const fit = spec.chapitre.scenarios.filter((s) => s.parties.every((p) => ok.has(p)));
  const max = spec.points <= 3 ? 1 : spec.points <= 6 ? 2 : 3;
  const out: DrawnScenario[] = [];
  while (out.length < max && (left.size || !out.length)) {
    const gain = (s: Scenario) => s.parties.filter((p) => left.has(p)).length;
    const useful = fit.filter((s) => gain(s) && !out.some((o) => o.id === s.id));
    const fresh = useful.filter((s) => !spec.eviter.includes(s.id));
    const best = Math.max(0, ...(fresh.length ? fresh : useful).map(gain));
    // One short of the best also qualifies, so the same rich situations don't always win.
    const pool = (fresh.length ? fresh : useful).filter((s) => gain(s) >= Math.max(1, best - 1));
    if (!pool.length) break;
    const { documents, ...s } = pool[pick(pool.length)];
    out.push({ ...s, document: documents[pick(documents.length)] });
    s.parties.forEach((p) => left.delete(p));
  }
  return out;
}

/** Points written in the énoncé, "(0,5 pt)" or "(1.25pt)". Used to check they add up. */
export function sumPoints(enonce: string): number {
  // Titles carry the total, not a question's points.
  const body = enonce.split('\n').filter((l) => !l.startsWith('#')).join('\n');
  let s = 0;
  for (const m of body.matchAll(/\(\s*(\d+(?:[.,]\d+)?)\s*(?:pts?|points?)\s*\)/gi)) s += Number(m[1].replace(',', '.'));
  return Math.round(s * 100) / 100;
}

const POINTS = /\(\s*(\d+(?:[.,]\d+)?)\s*(pts?|points?)\s*\)/gi;

/**
 * Last resort when the model's points don't add up: moves them by quarters, the biggest questions giving and the
 * smallest receiving, until the total is exact. The corrigé follows when it carries the same points in the same order.
 */
export function fitPoints(enonce: string, corrige: string, total: number): { enonce: string; corrige: string; aligned: boolean } | null {
  const read = (s: string) => [...s.matchAll(POINTS)].map((m) => Math.round(Number(m[1].replace(',', '.')) * 100));
  const before = read(enonce), after = [...before];
  if (!before.length || before.length * 25 > total * 100) return null;
  for (let left = total * 100 - after.reduce((a, b) => a + b, 0); left; ) {
    const step = Math.min(25, Math.abs(left));
    const at = left > 0 ? after.indexOf(Math.min(...after)) : after.indexOf(Math.max(...after));
    after[at] += left > 0 ? step : -step;
    left -= left > 0 ? step : -step;
  }
  const write = (s: string) => { let i = 0; return s.replace(POINTS, () => { const v = after[i++] / 100; return `(${String(v).replace('.', ',')} pt${v >= 2 ? 's' : ''})`; }); };
  const aligned = read(corrige).join() === before.join();
  return { enonce: write(enonce), corrige: aligned ? write(corrige) : corrige, aligned };
}

/** The title, written « Titre : … » or in some other way above the énoncé, and the exercise without it. */
export function splitHead(text: string): { text: string; title?: string } {
  const at = text.search(/^## Énoncé/m);
  if (at < 0) return { text };
  const first = text.slice(0, at).split('\n').map((l) => l.replace(/[*#_]/g, '').replace(/^\s*Titre\s*:/i, '').trim()).find(Boolean);
  return { text: text.slice(at), title: first?.slice(0, 60) };
}

/** Splits at the two fixed headings the prompt imposes. */
export function splitExercise(text: string): { enonce: string; corrige: string } | null {
  const m = text.match(/^## Énoncé[^\n]*\n([\s\S]*?)^## Corrigé[^\n]*\n([\s\S]*)$/m);
  return m && m[1].trim() && m[2].trim() ? { enonce: m[1].trim(), corrige: m[2].trim() } : null;
}
