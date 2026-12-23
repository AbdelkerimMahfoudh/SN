import { create } from 'zustand';
import type { Attachment } from '../types';

/** Composer draft + pages being reviewed after a scan. Not persisted. */
interface DraftState {
  attachments: Attachment[];
  scanPages: Attachment[];
  addAttachments: (a: Attachment[]) => void;
  removeAttachment: (id: string) => void;
  clearAttachments: () => void;
  setScanPages: (p: Attachment[]) => void;
  /** Receives the reviewed pages instead of the chat draft (a test, a correction, a student's paper). */
  onPages: ((p: Attachment[]) => void) | null;
  setOnPages: (f: DraftState['onPages']) => void;
}

export const useDraft = create<DraftState>()((set) => ({
  attachments: [],
  scanPages: [],
  addAttachments: (a) => set((s) => ({ attachments: [...s.attachments, ...a] })),
  removeAttachment: (id) => set((s) => ({ attachments: s.attachments.filter((x) => x.id !== id) })),
  clearAttachments: () => set({ attachments: [] }),
  setScanPages: (scanPages) => set({ scanPages }),
  onPages: null,
  setOnPages: (onPages) => set({ onPages }),
}));
