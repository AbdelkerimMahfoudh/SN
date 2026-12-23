import type { Attachment } from '../types';

export const TOTAL = 20;

/** One marked question of a test, with the teacher's expected answer. */
export interface Question {
  id: string;
  partie: string;
  numero: string;
  question: string;
  attendu: string;
  points: number;
  /** The points were not printed on the test: proposed, to be checked. */
  propose?: boolean;
}

export interface Note {
  id: string;
  points: number;
  max: number;
  reponse: string;
  justification: string;
  /** The teacher should look at this one. Cleared once they set the mark or validate. */
  averifier?: boolean;
  /** The teacher changed the proposed mark. */
  modifie?: boolean;
}

export type Etat = 'en_attente' | 'ok' | 'erreur';

export interface Copie {
  id: string;
  nom: string;
  pages: Attachment[];
  status: Etat;
  error?: string;
  /** Server ticket, to collect the answer after a restart. */
  job?: string;
  notes: Note[];
  remarque?: string;
  /** Version of the grid it was marked with. */
  rev: number;
  createdAt: number;
  validatedAt?: number;
}

export interface Devoir {
  id: string;
  titre: string;
  sujet: Attachment[];
  corrige: Attachment[];
  status: Etat;
  error?: string;
  job?: string;
  isMock?: boolean;
  questions: Question[];
  alertes: string[];
  /** Goes up each time the grid changes. */
  rev: number;
  copies: Copie[];
  createdAt: number;
  updatedAt: number;
}

export interface Analyse { titre: string; questions: Question[]; alertes: string[]; isMock: boolean }
export interface CopieNotee { nom: string; notes: Note[]; remarque: string }
