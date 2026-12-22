import type { Attachment, Message } from '../types';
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
  requestCorrection(req: CorrectionRequest, signal?: AbortSignal): Promise<CorrectionResult>;
  /** Chapters and parts an exercise can be created from. */
  getCatalogue(): Promise<Catalogue>;
}
