import type { ExerciseSpec } from './exercise';

export type AttachmentKind = 'image' | 'pdf';

export interface Attachment {
  id: string;
  kind: AttachmentKind;
  /** Local file URI inside the app's document directory. */
  uri: string;
  name: string;
  width?: number;
  height?: number;
}

export type MessageRole = 'enseignant' | 'correction';

export interface Message {
  id: string;
  role: MessageRole;
  text: string;
  attachments: Attachment[];
  createdAt: number;
  status?: 'en_attente' | 'ok' | 'erreur';
  /** True while the correction comes from the mock service. */
  isMock?: boolean;
  /** Server ticket of an answer still being made: lets the app collect it after a restart. */
  job?: string;
  /** True once the teacher has edited the proposed correction. */
  edited?: boolean;
  /** Teacher who validated this correction; cleared when the text is edited again. */
  validatedBy?: string;
  validatedAt?: number;
  /** Remarks of the automatic check on a created exercise. For the teacher only: never exported. */
  notice?: string;
}

export interface Conversation {
  id: string;
  title: string;
  createdAt: number;
  updatedAt: number;
  messages: Message[];
  /** Set when the conversation creates an exercise instead of correcting one. */
  exercise?: ExerciseSpec;
}
