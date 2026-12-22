import { correctionService } from './correction';
import { uniqueAttachments } from './files';
import { newId } from './id';
import { useConversations } from './store/conversations';
import type { Attachment, Message } from './types';

/**
 * Adds the teacher's message and the pending answer to a conversation, then waits for the server.
 * Works from the store, so it carries on if the screen that started it closes. Resolves when the answer is in.
 */
export async function ask(cid: string, { text, attachments = [], fresh = false }: { text: string; attachments?: Attachment[]; /** New exercise: no prompt or history sent. */ fresh?: boolean }) {
  const { conversations, addMessage, updateMessage, setTitle, setExercise } = useConversations.getState();
  const conv = conversations[cid];
  const before = conv?.messages ?? [];
  const history = before.filter((m) => m.status !== 'en_attente' && m.status !== 'erreur').map((m) => ({ role: m.role, text: m.text }));
  const now = Date.now();
  const teacher: Message = { id: newId(), role: 'enseignant', text, attachments, createdAt: now };
  addMessage(cid, teacher);
  const pending: Message = { id: newId(), role: 'correction', text: '', attachments: [], createdAt: now, status: 'en_attente' };
  addMessage(cid, pending);
  try {
    // The model keeps no memory between requests: resend every page of this conversation, not only the new ones.
    const all = await uniqueAttachments([...before.flatMap((m) => m.attachments), ...attachments]);
    const exercise = conv?.exercise;
    const res = await correctionService.requestCorrection({ conversationId: cid, prompt: fresh ? '' : text, attachments: all, history: fresh ? [] : history, exercise });
    updateMessage(cid, pending.id, { text: res.text, status: 'ok', isMock: res.isMock, notice: res.notice, createdAt: Date.now() });
    if (exercise && res.scenario) setExercise(cid, { ...exercise, eviter: [...(exercise.eviter ?? []), res.scenario] });
    if (res.title && (history.length === 0 || fresh)) setTitle(cid, res.title);
  } catch (e) {
    // Keep the reason: the bubble shows it so a teacher (and we) can tell a network problem from a refusal.
    const reason = e instanceof Error ? e.message : String(e);
    console.warn('[SN] request failed:', reason);
    updateMessage(cid, pending.id, { status: 'erreur', text: reason });
  }
}
