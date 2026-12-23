/** Every test is marked out of 20, never more nor less. */
export const TOTAL = 20;

export interface Question {
  id: string;
  /** « Exercice 1 », « QCM »… */
  partie: string;
  /** « 2-a » */
  numero: string;
  /** What is asked, in short. */
  question: string;
  /** The teacher's expected answer, copied from the approved correction. Empty: the correction doesn't answer it. */
  attendu: string;
  points: number;
  /** The points were not printed: they are the model's proposal. */
  propose?: boolean;
}

export interface Analysis { titre: string; questions: Question[]; alertes: string[] }

export interface Mark {
  id: string;
  points: number;
  max: number;
  /** What the student wrote, in short. */
  reponse: string;
  justification: string;
  /** Hard to read, or an answer the correction doesn't foresee: the teacher decides. */
  averifier?: boolean;
}

export interface Marked { nom: string; notes: Mark[]; remarque: string }

export const round2 = (n: number) => Math.round(n * 100) / 100;
export const sum = (list: { points: number }[]) => round2(list.reduce((n, q) => n + q.points, 0));
