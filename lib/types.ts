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
  /** True once the teacher has edited the proposed correction. */
  edited?: boolean;
  /** Teacher who validated this correction; cleared when the text is edited again. */
  validatedBy?: string;
  validatedAt?: number;
}

export interface Conversation {
  id: string;
  title: string;
  createdAt: number;
  updatedAt: number;
  messages: Message[];
}
