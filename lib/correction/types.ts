import type { Attachment, Message } from '../types';

export interface CorrectionRequest {
  conversationId: string;
  /** The teacher's latest message (text may be empty if only pages were sent). */
  prompt: string;
  attachments: Attachment[];
  /** Earlier turns, oldest first, for follow-up requests. */
  history: Pick<Message, 'role' | 'text'>[];
}

export interface CorrectionResult {
  /** Correction text. Light markdown: "## " headings, "- " lists, **gras**. */
  text: string;
  /** Short exercise title suggested for Historique (first turn only). */
  title?: string;
  /** Must be true for anything not produced by a real model. */
  isMock: boolean;
}

/**
 * The only contract the UI knows about. Swap the implementation in ./index.ts.
 * Real implementations must call OUR backend; provider API keys never ship in the app.
 */
export interface CorrectionService {
  requestCorrection(req: CorrectionRequest, signal?: AbortSignal): Promise<CorrectionResult>;
}
