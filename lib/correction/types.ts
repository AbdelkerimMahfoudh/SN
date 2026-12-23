import type { Attachment, Message } from '../types';
import type { Analyse, CopieNotee, Question } from '../notation/types';
import type { Catalogue, ExerciseSpec } from '../exercise';

export interface CorrectionRequest {
  conversationId: string;
  /** The teacher's latest message (text may be empty if only pages were sent). */
  prompt: string;
  attachments: Attachment[];
  /** Earlier turns, oldest first, for follow-up requests. */
  history: Pick<Message, 'role' | 'text'>[];
  /** Creates an exercise (empty prompt) or discusses the one just created, instead of correcting. */
  exercise?: ExerciseSpec;
}

export interface CorrectionResult {
  /** Correction text. Light markdown: "## " headings, "- " lists, **gras**. */
  text: string;
  /** Short exercise title suggested for Historique (first turn only). */
  title?: string;
  /** Must be true for anything not produced by a real model. */
  isMock: boolean;
  /** Created exercises: remarks for the teacher, and the situation used. */
  notice?: string;
  scenario?: string;
}

/**
 * The only contract the UI knows about. Swap the implementation in ./index.ts.
 * Real implementations must call OUR backend; provider API keys never ship in the app.
 */
export interface CorrectionService {
  /** `onProgress` receives the text written so far while the model works. */
  requestCorrection(req: CorrectionRequest, onProgress?: (p: { step?: string; text: string }) => void, signal?: AbortSignal, /** The server's ticket, to collect the answer later. */ onJob?: (job: string) => void): Promise<CorrectionResult>;
  /** Waits for an answer whose ticket was kept. */
  resume(job: string, onProgress?: (p: { step?: string; text: string }) => void): Promise<CorrectionResult>;
  /** Chapters and parts an exercise can be created from. */
  getCatalogue(): Promise<Catalogue>;
  /** Marking: reads a test and the teacher's approved correction into a grid. */
  analyserDevoir(sujet: Attachment[], corrige: Attachment[], onJob: (job: string) => void): Promise<Analyse>;
  resumeAnalyse(job: string): Promise<Analyse>;
  /** Marks one student's pages against that grid. */
  noterCopie(questions: Question[], pages: Attachment[], onJob: (job: string) => void): Promise<CopieNotee>;
  resumeCopie(job: string): Promise<CopieNotee>;
}
