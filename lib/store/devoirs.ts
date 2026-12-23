import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { appStorage } from './storage';
import { deleteFiles, relocate } from '../files';
import { newId } from '../id';
import type { Copie, Devoir } from '../notation/types';
import type { Attachment } from '../types';

interface DevoirsState {
  devoirs: Record<string, Devoir>;
  add: (sujet: Attachment[], corrige: Attachment[], titre: string) => string;
  update: (id: string, patch: Partial<Devoir>) => void;
  remove: (id: string) => void;
  addCopie: (id: string, pages: Attachment[], nom: string) => string;
  updateCopie: (id: string, copieId: string, patch: Partial<Copie>) => void;
  removeCopie: (id: string, copieId: string) => void;
}

/** Tests being marked. Each is independent: its own grid and its own papers. Kept on this phone. */
export const useDevoirs = create<DevoirsState>()(
  persist(
    (set, get) => {
      const patch = (id: string, f: (d: Devoir) => Partial<Devoir>) =>
        set((s) => (s.devoirs[id] ? { devoirs: { ...s.devoirs, [id]: { ...s.devoirs[id], ...f(s.devoirs[id]), updatedAt: Date.now() } } } : s));
      return {
        devoirs: {},
        add: (sujet, corrige, titre) => {
          const id = newId(), now = Date.now();
          set((s) => ({ devoirs: { ...s.devoirs, [id]: { id, titre, sujet, corrige, status: 'en_attente', questions: [], alertes: [], rev: 1, copies: [], createdAt: now, updatedAt: now } } }));
          return id;
        },
        update: (id, p) => patch(id, () => p),
        remove: (id) => {
          const d = get().devoirs[id];
          if (!d) return;
          set((s) => { const { [id]: _, ...rest } = s.devoirs; return { devoirs: rest }; });
          void deleteFiles([...d.sujet, ...d.corrige, ...d.copies.flatMap((x) => x.pages)]);
        },
        addCopie: (id, pages, nom) => {
          const copie: Copie = { id: newId(), nom, pages, status: 'en_attente', notes: [], rev: get().devoirs[id]?.rev ?? 1, createdAt: Date.now() };
          patch(id, (d) => ({ copies: [...d.copies, copie] }));
          return copie.id;
        },
        updateCopie: (id, copieId, p) => patch(id, (d) => ({ copies: d.copies.map((x) => (x.id === copieId ? { ...x, ...p } : x)) })),
        removeCopie: (id, copieId) => {
          const pages = get().devoirs[id]?.copies.find((x) => x.id === copieId)?.pages ?? [];
          patch(id, (d) => ({ copies: d.copies.filter((x) => x.id !== copieId) }));
          void deleteFiles(pages);
        },
      };
    },
    {
      name: 'sn-devoirs',
      storage: appStorage,
      version: 1,
      partialize: (s) => ({ devoirs: s.devoirs }) as DevoirsState,
      onRehydrateStorage: () => (state) => {
        const lost = 'La demande a été interrompue. Réessayez.';
        for (const d of Object.values(state?.devoirs ?? {})) {
          relocate([...d.sujet, ...d.corrige, ...d.copies.flatMap((x) => x.pages)]);
          // Without a ticket the server never got it.
          if (d.status === 'en_attente' && !d.job) { d.status = 'erreur'; d.error = lost; }
          for (const x of d.copies) if (x.status === 'en_attente' && !x.job) { x.status = 'erreur'; x.error = lost; }
        }
      },
    },
  ),
);
