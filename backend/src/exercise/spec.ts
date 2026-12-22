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
  return {
    chapitre, serie, incluses, points,
    exclues: chapitre.parties.filter((p) => !incluses.includes(p)),
    type: r.type as ExerciseSpec['type'],
    difficulte: r.difficulte as ExerciseSpec['difficulte'],
    eviter: Array.isArray(r.eviter) ? r.eviter.filter((e): e is string => typeof e === 'string').slice(-30) : [],
  };
}

export type DrawnScenario = Omit<Scenario, 'documents'> & { document: string };

/** The server draws the situation: a model asked to "be random" keeps coming back to the same exercise. */
export function drawScenario(spec: ExerciseSpec, pick = (n: number) => randomInt(n)): DrawnScenario | undefined {
  if (spec.type !== 'document') return undefined;
  const ok = new Set(spec.incluses.map((p) => p.id));
  const fit = spec.chapitre.scenarios.filter((s) => s.parties.every((p) => ok.has(p)));
  const fresh = fit.filter((s) => !spec.eviter.includes(s.id));
  const pool = fresh.length ? fresh : fit;
  if (!pool.length) return undefined;
  const { documents, ...s } = pool[pick(pool.length)];
  return { ...s, document: documents[pick(documents.length)] };
}

/** Points written in the énoncé, "(0,5 pt)" or "(1.25pt)". Used to check they add up. */
export function sumPoints(enonce: string): number {
  // Titles carry the total, not a question's points.
  const body = enonce.split('\n').filter((l) => !l.startsWith('#')).join('\n');
  let s = 0;
  for (const m of body.matchAll(/\(\s*(\d+(?:[.,]\d+)?)\s*(?:pts?|points?)\s*\)/gi)) s += Number(m[1].replace(',', '.'));
  return Math.round(s * 100) / 100;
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
