/** Exercise creation: the teacher's choices, and reading an exercise's two parts back from its text. */
export type Serie = 'SN' | 'M';
export type ExerciseType = 'document' | 'qcm' | 'qroc';
export type Difficulty = 'facile' | 'moyen' | 'difficile';

export interface ExerciseSpec {
  chapitre: string;
  serie: Serie;
  parties: string[];
  type: ExerciseType;
  difficulte: Difficulty;
  points: number;
  /** Situations already used in this conversation, so "Autre version" really changes. */
  eviter?: string[];
}

export interface Catalogue {
  chapitres: { id: string; nom: string; parties: { id: string; nom: string; series: Serie[] }[] }[];
}

export const TYPE_LABELS: Record<ExerciseType, string> = { document: 'Avec document', qcm: 'QCM', qroc: 'QROC' };
export const DIFFICULTY_LABELS: Record<Difficulty, string> = { facile: 'Facile', moyen: 'Moyen', difficile: 'Difficile' };

/** The two parts, or null when the text isn't an exercise (or its headings were edited away). */
export function splitExercise(text: string): { enonce: string; corrige: string } | null {
  const m = text.match(/^## Énoncé[^\n]*\n([\s\S]*?)^## Corrigé[^\n]*\n([\s\S]*)$/m);
  return m && m[1].trim() && m[2].trim() ? { enonce: m[1].trim(), corrige: m[2].trim() } : null;
}

/** The teacher's bubble for a creation request. */
export function describeSpec(spec: ExerciseSpec, cat: Catalogue): string {
  const ch = cat.chapitres.find((c) => c.id === spec.chapitre);
  const parts = (ch?.parties ?? []).filter((p) => spec.parties.includes(p.id)).map((p) => p.nom);
  return `Créer un exercice : ${ch?.nom ?? spec.chapitre} (série ${spec.serie})\n${TYPE_LABELS[spec.type]}, ${DIFFICULTY_LABELS[spec.difficulte].toLowerCase()}, ${spec.points} points\nParties : ${parts.join(', ')}`;
}
