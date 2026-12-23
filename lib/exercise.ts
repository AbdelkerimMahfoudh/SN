/** Exercise creation: the teacher's choices, and reading an exercise's two parts back from its text. */
export type Serie = 'SN' | 'M';
export type ExerciseType = 'document' | 'qcm' | 'qroc';
export type Difficulty = 'facile' | 'moyen' | 'difficile';

export type Mode = 'exercice' | 'serie' | 'examen';

export interface ExerciseSpec {
  /** Absent in conversations made before séries and exams: a single exercise. */
  mode?: Mode;
  serie: Serie;
  /** One exercise: its chapter and parts. */
  chapitre?: string;
  parties?: string[];
  /** Série or exam: several chapters. */
  chapitres?: { id: string; parties: string[] }[];
  /** Série: how many exercises. */
  nombre?: number;
  /** Exam: how many exercises share its 15 points (3 when absent). */
  exercices?: number;
  /** Fixes how the server shares the parts out, so follow-ups find the same exercises. */
  graine?: number;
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

export const MODE_LABELS: Record<Mode, string> = { exercice: 'Un exercice', serie: 'Une série', examen: 'Un examen' };

/** The server writes four exercises at a time, about two minutes each. */
export const setMinutes = (mode: Mode, nombre: number) => 2 * Math.ceil((mode === 'examen' ? nombre + 2 : nombre) / 4) + 1;

export const EXAM_TOTAL = 20;
/** Points of an exam's exercises, shared as the server does: 4 exercises → 4, 4, 4, 3. */
export const shareExam = (n: number) => Array.from({ length: n }, (_, i) => Math.floor(15 / n) + (i < 15 % n ? 1 : 0));

/** Why an exam can't be used as it is: its questions must add up to exactly 20. Empty when all is well. */
export function examProblem(text: string): string {
  const parts = splitExercise(text);
  if (!parts) return 'L’énoncé ou le corrigé est introuvable.';
  const body = parts.enonce.split('\n').filter((l) => !/^#|^\*\*(?:I|II)- |^\*\*(?:QCM|QROC|Exercice \d+)\b.*\*\*$/.test(l)).join('\n');
  let cents = 0;
  for (const m of body.matchAll(/\(\s*(\d+(?:[.,]\d+)?)\s*(?:pts?|points?)\s*\)/gi)) cents += Math.round(Number(m[1].replace(',', '.')) * 100);
  return cents === EXAM_TOTAL * 100 ? '' : `Les questions totalisent ${String(cents / 100).replace('.', ',')} points au lieu de ${EXAM_TOTAL}.`;
}

/** The two parts, or null when the text isn't an exercise (or its headings were edited away). */
export function splitExercise(text: string): { enonce: string; corrige: string } | null {
  const m = text.match(/^## Énoncé[^\n]*\n([\s\S]*?)^## Corrigé[^\n]*\n([\s\S]*)$/m);
  return m && m[1].trim() && m[2].trim() ? { enonce: m[1].trim(), corrige: m[2].trim() } : null;
}

/** The teacher's bubble for a creation request. */
export function describeSpec(spec: ExerciseSpec, cat: Catalogue): string {
  const level = DIFFICULTY_LABELS[spec.difficulte].toLowerCase();
  if (spec.mode === 'serie' || spec.mode === 'examen') {
    const lines = (spec.chapitres ?? []).map(({ id, parties }) => {
      const ch = cat.chapitres.find((c) => c.id === id);
      const all = (ch?.parties ?? []).filter((p) => p.series.includes(spec.serie));
      return `- ${ch?.nom ?? id}${parties.length < all.length ? ` : ${all.filter((p) => parties.includes(p.id)).map((p) => p.nom).join(', ')}` : ''}`;
    });
    return (spec.mode === 'examen' ? `Créer un sujet de Bac sur 20 (série ${spec.serie}), ${spec.exercices ?? 3} exercices, ${level}` : `Créer une série de ${spec.nombre} exercices (série ${spec.serie})\n${TYPE_LABELS[spec.type]}, ${level}, ${spec.points} points chacun`) + `\n${lines.join('\n')}`;
  }
  const ch = cat.chapitres.find((c) => c.id === spec.chapitre);
  const parts = (ch?.parties ?? []).filter((p) => spec.parties?.includes(p.id)).map((p) => p.nom);
  return `Créer un exercice : ${ch?.nom ?? spec.chapitre} (série ${spec.serie})\n${TYPE_LABELS[spec.type]}, ${level}, ${spec.points} points\nParties : ${parts.join(', ')}`;
}
