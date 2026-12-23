import type { CorrectionRequest, CorrectionResult, CorrectionService } from './types';
import { File } from 'expo-file-system';
import { getDeviceId } from '../device';
import type { Catalogue } from '../exercise';
import type { Analyse, CopieNotee } from '../notation/types';
import type { Attachment } from '../types';

/** Upload limit: sending the pages, before the server hands back a ticket. */
const UPLOAD_TIMEOUT_MS = 120_000;
/** The server limits each call itself; a série of 20 exercises takes a quarter of an hour. */
const TOTAL_WAIT_MS = 45 * 60_000;
/** Also the pace at which the text being written arrives. */
const POLL_EVERY_MS = 700;
const MAX_MISSES = 40;

type Body = { job?: string; pending?: boolean; step?: string; partial?: string; text?: string; title?: string; isMock?: boolean; notice?: string; scenario?: string; error?: string; devoir?: Omit<Analyse, 'isMock'>; copie?: CopieNotee };

const toResult = (b: Body): CorrectionResult => {
  if (!b.text) throw new Error('Réponse du serveur illisible.');
  return { text: b.text, title: b.title, isMock: b.isMock ?? false, notice: b.notice, scenario: b.scenario };
};

const sleep = (ms: number, signal?: AbortSignal) =>
  new Promise<void>((ok, ko) => {
    const t = setTimeout(ok, ms);
    signal?.addEventListener('abort', () => { clearTimeout(t); ko(new Error('Demande annulée.')); });
  });

/**
 * Talks only to the SN backend. The backend owns the provider keys and the model choice.
 * `appKey` is a light shared key that deters casual use of the endpoint; it is NOT a secret
 * (anything in the app binary can be extracted), so the backend also rate-limits per device.
 *
 * A long exam takes minutes, so the app sends the pages, gets a ticket at once, then keeps asking
 * for the text written so far, until it is complete. No connection stays open for minutes (those get cut by networks and proxies).
 */
export function createHttpCorrectionService(baseUrl: string, appKey: string): CorrectionService {
  /** Asks until the answer is ready. A failed check (network blip) is simply retried. */
  const collect = async (job: string, onProgress?: (p: { step?: string; text: string }) => void, signal?: AbortSignal): Promise<Body> => {
    const headers = { 'x-sn-app-key': appKey, 'x-sn-device': await getDeviceId(), accept: 'application/json' };
    const started = Date.now();
    let misses = 0;
    for (;;) {
      await sleep(POLL_EVERY_MS, signal);
      let res: Response;
      let data: Body;
      try {
        res = await fetch(`${baseUrl}/v1/corrections/${job}`, { headers, signal });
        data = (await res.json()) as Body;
      } catch {
        if (signal?.aborted) throw new Error('Demande annulée.');
        if (++misses >= MAX_MISSES) throw new Error('Connexion au serveur SN perdue pendant la rédaction.');
        // Longer and longer pauses: about two minutes without network before giving up.
        await sleep(Math.min(misses * 200, 4000), signal);
        continue;
      }
      misses = 0;
      if (res.ok && !data.pending && !data.error) return data;
      if (!data.pending) throw new Error(data.error ?? `Erreur serveur (${res.status})`);
      onProgress?.({ step: data.step, text: data.partial ?? '' });
      // Checked after an answer: the phone may have slept long past the limit while the server finished.
      if (Date.now() - started > TOTAL_WAIT_MS) throw new Error('Le serveur a mis trop de temps à répondre.');
    }
  };

  /** Sends a form and hands back the first answer: a ticket. */
  const send = async (path: string, form: FormData, signal?: AbortSignal): Promise<Body> => {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), UPLOAD_TIMEOUT_MS);
    signal?.addEventListener('abort', () => ctrl.abort());
    try {
      const res = await fetch(`${baseUrl}${path}`, { method: 'POST', body: form, signal: ctrl.signal, headers: { 'x-sn-app-key': appKey, 'x-sn-device': await getDeviceId(), accept: 'application/json', 'x-sn-async': '1' } });
      const first = (await res.json().catch(() => ({}))) as Body;
      if (!first.text && !first.job) throw new Error(first.error ?? `Erreur serveur (${res.status})`);
      return first;
    } catch (e) {
      if (ctrl.signal.aborted) throw new Error('L’envoi des pages a pris trop de temps. Vérifiez la connexion.');
      if (e instanceof TypeError) throw new Error(`Connexion impossible au serveur SN (${e.message}).`);
      throw e;
    } finally {
      clearTimeout(timer);
    }
  };

  const attach = (form: FormData, field: string, list: Attachment[]) => {
    for (const a of list) {
      // Expo's fetch reads the file itself from an expo-file-system File (React Native's { uri, name, type }
      // descriptor is not supported there). The server identifies the type from the content, not the name.
      const file = new File(a.uri);
      if (!file.exists) throw new Error(`Pièce jointe introuvable sur le téléphone (${a.name}).`);
      form.append(field, file as unknown as Blob, a.name);
    }
  };

  const toAnalyse = (b: Body): Analyse => { if (!b.devoir) throw new Error('Réponse du serveur illisible.'); return { ...b.devoir, isMock: b.isMock ?? false }; };
  const toCopie = (b: Body): CopieNotee => { if (!b.copie) throw new Error('Réponse du serveur illisible.'); return b.copie; };

  return {
    async analyserDevoir(sujet, corrige, onJob) {
      const form = new FormData();
      form.append('payload', '{}');
      attach(form, 'sujet', sujet);
      attach(form, 'corrige', corrige);
      const { job } = await send('/v1/notation', form);
      onJob(job!);
      return toAnalyse(await collect(job!));
    },
    resumeAnalyse: async (job) => toAnalyse(await collect(job)),

    async noterCopie(questions, pages, onJob) {
      const form = new FormData();
      form.append('payload', JSON.stringify({ questions }));
      attach(form, 'copie', pages);
      const { job } = await send('/v1/notation', form);
      onJob(job!);
      return toCopie(await collect(job!));
    },
    resumeCopie: async (job) => toCopie(await collect(job)),

    resume: async (job, onProgress) => toResult(await collect(job, onProgress)),

    async getCatalogue() {
      const ctrl = new AbortController();
      const timer = setTimeout(() => ctrl.abort(), 20_000);
      try {
        const res = await fetch(`${baseUrl}/v1/catalogue`, { signal: ctrl.signal, headers: { 'x-sn-app-key': appKey, 'x-sn-device': await getDeviceId(), accept: 'application/json' } });
        const data = (await res.json().catch(() => ({}))) as Partial<Catalogue> & { error?: string };
        if (!res.ok || !data.chapitres) throw new Error(data.error ?? `Erreur serveur (${res.status})`);
        return { chapitres: data.chapitres };
      } catch (e) {
        if (ctrl.signal.aborted) throw new Error('Le serveur SN ne répond pas. Vérifiez la connexion.');
        throw e;
      } finally {
        clearTimeout(timer);
      }
    },

    async requestCorrection(req: CorrectionRequest, onProgress?: (p: { step?: string; text: string }) => void, signal?: AbortSignal, onJob?: (job: string) => void): Promise<CorrectionResult> {
      const form = new FormData();
      form.append('payload', JSON.stringify({ conversationId: req.conversationId, prompt: req.prompt, history: req.history, exercise: req.exercise }));
      attach(form, 'files', req.attachments);

      // 1. Send the pages, get a ticket.
      const first = await send('/v1/corrections', form, signal);
      if (first.text) return toResult(first);

      // 2. Wait for the answer.
      onJob?.(first.job!);
      return toResult(await collect(first.job!, onProgress, signal));
    },
  };
}
