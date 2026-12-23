import { create } from 'zustand';

/** Answers being written, by message id. Not persisted: saving every second would rewrite the whole history. */
interface LiveState {
  live: Record<string, { step?: string; text: string }>;
  setLive: (id: string, v: { step?: string; text: string }) => void;
  clearLive: (id: string) => void;
}

export const useLive = create<LiveState>()((set) => ({
  live: {},
  setLive: (id, v) => set((s) => ({ live: { ...s.live, [id]: v } })),
  clearLive: (id) => set((s) => { const { [id]: _, ...live } = s.live; return { live }; }),
}));
