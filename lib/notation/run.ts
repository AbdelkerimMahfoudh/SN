import { correctionService } from '../correction';
import { useDevoirs } from '../store/devoirs';
import type { Attachment } from '../types';

const reason = (e: unknown) => (e instanceof Error ? e.message : String(e));

/** Reads the test and the approved correction. Works from the store: the teacher can leave the screen. */
export async function analyser(id: string, job?: string) {
  const { update } = useDevoirs.getState();
  const d = useDevoirs.getState().devoirs[id];
  if (!d) return;
  update(id, { status: 'en_attente', error: undefined });
  try {
    const a = await (job ? correctionService.resumeAnalyse(job) : correctionService.analyserDevoir(d.sujet, d.corrige, (j) => update(id, { job: j })));
    update(id, { status: 'ok', job: undefined, questions: a.questions, alertes: a.alertes, isMock: a.isMock, titre: useDevoirs.getState().devoirs[id]?.titre || a.titre || 'Devoir' });
  } catch (e) {
    update(id, { status: 'erreur', job: undefined, error: reason(e) });
  }
}

/** Marks one paper with the grid as it is now. */
export async function noter(id: string, copieId: string, job?: string) {
  const { updateCopie } = useDevoirs.getState();
  const d = useDevoirs.getState().devoirs[id], copie = d?.copies.find((x) => x.id === copieId);
  if (!d || !copie) return;
  updateCopie(id, copieId, { status: 'en_attente', error: undefined, validatedAt: undefined, ...(job ? {} : { rev: d.rev }) });
  try {
    const r = await (job ? correctionService.resumeCopie(job) : correctionService.noterCopie(d.questions, copie.pages, (j) => updateCopie(id, copieId, { job: j })));
    const now = useDevoirs.getState().devoirs[id]?.copies.find((x) => x.id === copieId);
    updateCopie(id, copieId, { status: 'ok', job: undefined, notes: r.notes, remarque: r.remarque || undefined, nom: now?.nom || r.nom });
  } catch (e) {
    updateCopie(id, copieId, { status: 'erreur', job: undefined, error: reason(e) });
  }
}

export function ajouterCopie(id: string, pages: Attachment[], nom: string) {
  void noter(id, useDevoirs.getState().addCopie(id, pages, nom.trim()));
}

let resumed = false;
/** After a restart: collects what the server finished meanwhile. */
export function resumeNotation() {
  if (resumed) return;
  resumed = true;
  for (const d of Object.values(useDevoirs.getState().devoirs)) {
    if (d.status === 'en_attente' && d.job) void analyser(d.id, d.job);
    for (const x of d.copies) if (x.status === 'en_attente' && x.job) void noter(d.id, x.id, x.job);
  }
}
