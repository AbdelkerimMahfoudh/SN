import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { appStorage } from './storage';
import type { Conversation, Message } from '../types';
import type { ExerciseSpec } from '../exercise';
import { newId } from '../id';
import { deleteFiles, relocate } from '../files';

interface ConversationsState {
  conversations: Record<string, Conversation>;
  /** Conversation shown in the Chat tab; null = new, empty exercise. */
  activeId: string | null;
  setActive: (id: string | null) => void;
  /** New empty conversation; with `exercise`, one that creates an exercise. Returns its id. */
  create: (title: string, exercise?: ExerciseSpec) => string;
  setExercise: (conversationId: string, exercise: ExerciseSpec) => void;
  /** Creates a conversation if needed and appends the message. Returns the conversation id. */
  addMessage: (conversationId: string | null, message: Message, title?: string) => string;
  updateMessage: (conversationId: string, messageId: string, patch: Partial<Message>) => void;
  setTitle: (conversationId: string, title: string) => void;
  clearAll: () => Promise<void>;
}

export const useConversations = create<ConversationsState>()(
  persist(
    (set, get) => ({
      conversations: {},
      activeId: null,
      setActive: (activeId) => set({ activeId }),
      create: (title, exercise) => {
        const id = newId();
        const now = Date.now();
        set((s) => ({ conversations: { ...s.conversations, [id]: { id, title, createdAt: now, updatedAt: now, messages: [], exercise } } }));
        return id;
      },
      setExercise: (conversationId, exercise) =>
        set((s) => {
          const conv = s.conversations[conversationId];
          return conv ? { conversations: { ...s.conversations, [conversationId]: { ...conv, exercise } } } : s;
        }),
      addMessage: (conversationId, message, title) => {
        const id = conversationId ?? newId();
        set((s) => {
          const existing = s.conversations[id];
          const conv: Conversation = existing
            ? { ...existing, messages: [...existing.messages, message], updatedAt: message.createdAt }
            : { id, title: title ?? 'Nouvel exercice', createdAt: message.createdAt, updatedAt: message.createdAt, messages: [message] };
          return { conversations: { ...s.conversations, [id]: conv }, activeId: s.activeId ?? id };
        });
        return id;
      },
      updateMessage: (conversationId, messageId, patch) =>
        set((s) => {
          const conv = s.conversations[conversationId];
          if (!conv) return s;
          return {
            conversations: {
              ...s.conversations,
              [conversationId]: {
                ...conv,
                updatedAt: Date.now(),
                messages: conv.messages.map((m) => (m.id === messageId ? { ...m, ...patch } : m)),
              },
            },
          };
        }),
      setTitle: (conversationId, title) =>
        set((s) => {
          const conv = s.conversations[conversationId];
          return conv ? { conversations: { ...s.conversations, [conversationId]: { ...conv, title } } } : s;
        }),
      clearAll: async () => {
        // Only the chat's own files: the pages of tests being marked stay.
        const files = Object.values(get().conversations).flatMap((cv) => cv.messages.flatMap((m) => m.attachments));
        set({ conversations: {}, activeId: null });
        await deleteFiles(files);
      },
    }),
    {
      name: 'sn-conversations',
      storage: appStorage,
      version: 1,
      // A pending request survives a restart only with its server ticket (see resumePending): the others failed.
      onRehydrateStorage: () => (state) => {
        if (!state) return;
        for (const conv of Object.values(state.conversations)) {
          relocate(conv.messages.flatMap((m) => m.attachments));
          for (const m of conv.messages) if (m.status === 'en_attente' && !m.job) m.status = 'erreur';
        }
      },
    },
  ),
);

export function conversationPreview(conv: Conversation): string {
  const last = [...conv.messages].reverse().find((m) => m.text.trim().length > 0);
  if (!last) {
    const n = conv.messages.reduce((acc, m) => acc + m.attachments.length, 0);
    return n > 0 ? `${n} pièce${n > 1 ? 's' : ''} jointe${n > 1 ? 's' : ''}` : '';
  }
  return last.text.replace(/```svg[\s\S]*?```/g, '').replace(/[#*_>`-]/g, '').replace(/\s+/g, ' ').trim().slice(0, 120);
}
