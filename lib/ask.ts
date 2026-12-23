import { correctionService, type CorrectionResult, type CorrectionService } from './correction';
import { uniqueAttachments } from './files';
import { newId } from './id';
import { useLive } from './store/live';
import { useConversations } from './store/conversations';
import type { Attachment, Message } from './types';

/**
 * Adds the teacher's message and the pending answer to a conversation, then waits for the server.
 * Works from the store, so it carries on if the screen that started it closes. Resolves when the answer is in.
 */
export async function ask(cid: string, { text, attachments = [], fresh = false }: { text: string; attachments?: Attachment[]; /** New exercise: no prompt or history sent. */ fresh?: boolean }) {
  const { conversations, addMessage, updateMessage } = useConversations.getState();
  const conv = conversations[cid];
  const before = conv?.messages ?? [];
  const history = before.filter((m) => m.status !== 'en_attente' && m.status !== 'erreur').map((m) => ({ role: m.role, text: m.text }));
  const now = Date.now();
  const teacher: Message = { id: newId(), role: 'enseignant', text, attachments, createdAt: now };
  addMessage(cid, teacher);
  const pending: Message = { id: newId(), role: 'correction', text: '', attachments: [], createdAt: now, status: 'en_attente' };
  addMessage(cid, pending);
  await settle(cid, pending.id, history.length === 0 || fresh, async (onProgress) => {
    // The model keeps no memory between requests: resend every page of this conversation, not only the new ones.
    const all = await uniqueAttachments([...before.flatMap((m) => m.attachments), ...attachments]);
    return correctionService.requestCorrection({ conversationId: cid, prompt: fresh ? '' : text, attachments: all, history: fresh ? [] : history, exercise: conv?.exercise }, onProgress, undefined,
      (job) => updateMessage(cid, pending.id, { job }));
  });
}

type Progress = Parameters<CorrectionService['requestCorrection']>[1];

/** Waits for an answer and writes it, or the reason it failed, into its message. */
async function settle(cid: string, mid: string, retitle: boolean, wait: (onProgress: Progress) => Promise<CorrectionResult>) {
  const { updateMessage, setTitle, setExercise } = useConversations.getState();
  try {
    const res = await wait((p) => useLive.getState().setLive(mid, p));
    updateMessage(cid, mid, { text: res.text, status: 'ok', isMock: res.isMock, notice: res.notice, job: undefined, createdAt: Date.now() });
    const exercise = useConversations.getState().conversations[cid]?.exercise;
    if (exercise && res.scenario) setExercise(cid, { ...exercise, eviter: [...(exercise.eviter ?? []), res.scenario] });
    if (res.title && retitle) setTitle(cid, res.title);
  } catch (e) {
    // Keep the reason: the bubble shows it so a teacher (and we) can tell a network problem from a refusal.
    const reason = e instanceof Error ? e.message : String(e);
    console.warn('[SN] request failed:', reason);
    updateMessage(cid, mid, { status: 'erreur', text: reason, job: undefined });
  } finally {
    useLive.getState().clearLive(mid);
  }
}

let resumed = false;
/** After a restart: collects the answers the server went on writing. Once per launch. */
export function resumePending() {
  if (resumed) return;
  resumed = true;
  for (const conv of Object.values(useConversations.getState().conversations)) {
    for (const m of conv.messages) {
      const job = m.job;
      if (m.status === 'en_attente' && job) void settle(conv.id, m.id, conv.messages.filter((x) => x.role === 'correction' && x.status === 'ok').length === 0, (onProgress) => correctionService.resume(job, onProgress));
    }
  }
}
