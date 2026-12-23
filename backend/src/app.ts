import { Hono } from 'hono';
import { randomUUID, timingSafeEqual } from 'node:crypto';
import type { Config } from './config.js';
import type { CorrectionProvider, InputFile } from './providers/types.js';
import { sniffMime } from './files.js';
import { createRateLimiter } from './rateLimit.js';
import { SYSTEM_PROMPT, splitTitle } from './prompt.js';
import { costUsd, type Budget } from './budget.js';
import { appendUsage } from './usage.js';
import { publicCatalogue } from './exercise/catalogue.js';
import { parseSpec, type ExerciseSpec } from './exercise/spec.js';
import { createExercise, type OnCall } from './exercise/create.js';
import { createSet, isSet, parseSet, type SetSpec } from './exercise/set.js';
import { renderBlocks, restoreBlocks } from './draw/blocks.js';
import { repairDrawings } from './draw/repair.js';
import { analyseTest, markCopy, parseQuestions } from './marking/mark.js';
import type { Question } from './marking/types.js';
import { livePreview, type Progress } from './live.js';

const PROVIDER_TIMEOUT_MS = 300_000;
/** Past this, faulty drawings are left as they are rather than risk the whole answer. */
const LAST_REPAIR_MS = 220_000;
/** Finished answers wait this long for the app to collect them. */
const JOB_TTL_MS = 3 * 3600_000;
/** What one exercise of a série or an exam costs at most in practice, to refuse a set the month can't pay for. */
const SET_ITEM_USD = 0.15;
/** Marking a class sends many papers in a row: its own hourly limit, and a few at a time so the small server copes. */
const MARKING_PER_HOUR = 150;
const MARKING_AT_ONCE = 3;
/** Reading a long test and its correction takes three minutes, and twice that when it has to be read again. */
const MARKING_TIMEOUT_MS = 600_000;
const MARKING_MAX_FILES = 20;
const MARKING_MAX_BYTES = 60 * 1024 * 1024;
const BUDGET_USED = 'Le budget mensuel des corrections est atteint. Le service reprendra le 1er du mois prochain.';

function keyMatches(given: string, keys: string[]) {
  const g = Buffer.from(given);
  return keys.some((k) => {
    const b = Buffer.from(k);
    return b.length === g.length && timingSafeEqual(b, g);
  });
}

export function createApp(config: Config, provider: CorrectionProvider, budget: Budget) {
  const app = new Hono();
  const allow = createRateLimiter(config.ratePerHour);
  // Every refusal is logged (status and reason, plus upload size and device): never the prompt or the files.
  const err = (c: any, status: number, error: string) => {
    console.warn(JSON.stringify({ ev: 'rejected', status, error, bytes: Number(c.req.header('content-length') ?? 0), device: (c.req.header('x-sn-device') ?? '').slice(0, 12) }));
    return c.json({ error }, status);
  };

  const allowMarking = createRateLimiter(MARKING_PER_HOUR);
  let marking = 0;
  const waiting: (() => void)[] = [];
  const turn = async () => { if (marking >= MARKING_AT_ONCE) await new Promise<void>((ok) => waiting.push(ok)); else marking++; };
  /** Hands the place to the next paper, or frees it. */
  const leave = () => { const next = waiting.shift(); if (next) next(); else marking--; };

  const jobs = new Map<string, { device: string; at: number; result?: Record<string, unknown>; progress?: Progress; preview?: 'new' | 'follow-up' }>();
  setInterval(() => { const old = Date.now() - JOB_TTL_MS; for (const [k, j] of jobs) if (j.result && j.at < old) jobs.delete(k); }, 60_000).unref();

  // Ticket status: { pending: true, step, partial } while the model works (partial = the text written so far), then the same body as the synchronous answer.
  app.get('/v1/corrections/:id', (c) => {
    if (!keyMatches(c.req.header('x-sn-app-key') ?? '', config.appKeys)) return err(c, 401, 'Application non autorisée.');
    const j = jobs.get(c.req.param('id'));
    if (!j || j.device !== ((c.req.header('x-sn-device') ?? '').slice(0, 64) || 'inconnu')) return c.json({ error: 'Correction introuvable ou expirée. Renvoyez votre message.' }, 404);
    if (!j.result) return c.json({ pending: true, step: j.progress?.step, partial: j.progress ? livePreview(j.progress.text, j.preview) : undefined });
    return c.json(j.result, 'error' in j.result ? (j.result.status as 400) : 200);
  });

  app.get('/health', (c) => c.json({ ok: true, provider: provider.id }));

  // Chapters and parts for the "Créer un exercice" form.
  app.get('/v1/catalogue', (c) => {
    if (!keyMatches(c.req.header('x-sn-app-key') ?? '', config.appKeys)) return err(c, 401, 'Application non autorisée.');
    return c.json(publicCatalogue());
  });

  app.post('/v1/corrections', async (c) => {
    const started = Date.now();

    // 1. Shared app key. Required in production; optional locally when none is configured.
    if (config.appKeys.length || config.production) {
      if (!keyMatches(c.req.header('x-sn-app-key') ?? '', config.appKeys)) return err(c, 401, 'Application non autorisée.');
    }

    // 2. Per-device rate limit.
    const device = (c.req.header('x-sn-device') ?? '').slice(0, 64) || 'inconnu';
    if (!allow(device)) return err(c, 429, 'Trop de demandes. Réessayez dans un moment.');

    // 3. Body size guard before parsing.
    const maxBody = config.maxFiles * config.maxFileBytes + 1024 * 1024;
    if (Number(c.req.header('content-length') ?? 0) > maxBody) return err(c, 413, 'Fichiers trop volumineux.');

    let form: FormData;
    try {
      form = await c.req.raw.formData();
    } catch {
      return err(c, 400, 'Requête invalide.');
    }

    let payload: { prompt?: unknown; history?: unknown; exercise?: unknown };
    try {
      payload = JSON.parse(String(form.get('payload') ?? '{}'));
    } catch {
      return err(c, 400, 'Requête invalide.');
    }
    const prompt = typeof payload.prompt === 'string' ? payload.prompt.slice(0, config.maxPromptChars) : '';
    const history = Array.isArray(payload.history)
      ? payload.history
          .filter((h): h is { role: 'enseignant' | 'correction'; text: string } =>
            !!h && (h.role === 'enseignant' || h.role === 'correction') && typeof h.text === 'string')
          .slice(-20)
          // Drawings go back to the model as the data they were made from, much shorter than their SVG.
          .map((h) => ({ role: h.role, text: payload.exercise ? h.text.slice(0, isSet(payload.exercise) ? 3_000_000 : 120_000) : restoreBlocks(h.text.slice(0, 200_000)).slice(0, 20_000) }))
      : [];
    let exercise: ExerciseSpec | undefined;
    let set: SetSpec | undefined;
    if (isSet(payload.exercise)) {
      const spec = parseSet(payload.exercise);
      if (typeof spec === 'string') return err(c, 400, spec);
      set = spec;
    } else if (payload.exercise) {
      const spec = parseSpec(payload.exercise);
      if (typeof spec === 'string') return err(c, 400, spec);
      exercise = spec;
    }

    const entries = form.getAll('files').filter((f): f is File => typeof f !== 'string');
    if (entries.length > config.maxFiles) return err(c, 413, `Maximum ${config.maxFiles} pièces jointes.`);
    const files: InputFile[] = [];
    for (const f of entries) {
      if (f.size > config.maxFileBytes) return err(c, 413, `« ${f.name} » dépasse ${Math.round(config.maxFileBytes / 1048576)} Mo.`);
      const data = new Uint8Array(await f.arrayBuffer());
      const mime = sniffMime(data);
      if (!mime) return err(c, 415, `« ${f.name} » n’est ni une image ni un PDF.`);
      files.push({ name: f.name.slice(0, 120), mime, data });
    }
    if (!exercise && !set && !prompt.trim() && files.length === 0) return err(c, 400, 'Message vide.');

    // 4. Monthly spending cap (real models only): hold the worst case now, settle the real cost after.
    // An exercise takes up to three calls.
    if (set && !provider.isMock) {
      const { spentUsd, reservedUsd, limitUsd } = budget.status(), left = Math.max(0, limitUsd - spentUsd - reservedUsd);
      const n = prompt.trim() ? 1 : set.items.length;
      if (left < n * SET_ITEM_USD) return err(c, 503, left < 2 * SET_ITEM_USD ? 'Le budget mensuel des corrections est atteint. Le service reprendra le 1er du mois prochain.' : `Le budget restant ce mois-ci ne permet que ${Math.floor(left / SET_ITEM_USD)} exercices environ. Réduisez la demande.`);
    }
    // A set holds money exercise by exercise.
    const hold = provider.isMock || set ? 0 : config.requestReserveUsd * (exercise ? 1.5 : 1);
    if (hold && !budget.reserve(hold)) {
      console.warn(JSON.stringify({ ev: 'budget_exhausted', ...budget.status() }));
      return err(c, 503, 'Le budget mensuel des corrections est atteint. Le service reprendra le 1er du mois prochain.');
    }
    let spent = 0;

    // Long exams take minutes. Answer at once and send a space every 15 s while the model works, so neither the
    // phone nor Cloudflare drops an idle connection; the JSON comes last (leading spaces are valid JSON).
    // Status is 200 from the start, so failures are reported in the body as { error } (the app reads that).
    const work = async (onProgress?: (p: Progress) => void): Promise<Record<string, unknown>> => {
      const ctrl = new AbortController();
      const timer = setTimeout(() => ctrl.abort(), PROVIDER_TIMEOUT_MS);
      const fail = (status: number, error: string) => {
        console.warn(JSON.stringify({ ev: 'rejected', status, error, bytes: files.reduce((n, f) => n + f.data.length, 0), device: (c.req.header('x-sn-device') ?? '').slice(0, 12) }));
        return { error, status };
      };
      try {
        const onCall: OnCall = (k) => {
          const usd = Number.isFinite(k.usd) ? k.usd : config.requestReserveUsd / 2;
          spent += usd;
          appendUsage(config.usageFile, { ts: new Date().toISOString(), source: 'exercice', provider: provider.id, model: k.usage?.model, inTok: k.usage?.inputTokens, outTok: k.usage?.outputTokens, usd, ms: k.ms, files: 0, ok: !k.error, ...(k.error ? { error: k.error.slice(0, 200) } : {}) });
          console.log(JSON.stringify({ ev: 'exercise_call', step: k.step, provider: provider.id, ms: k.ms, inTok: k.usage?.inputTokens, outTok: k.usage?.outputTokens, usd, error: k.error }));
        };
        if (set) {
          // Many exercises: each has its own time limit, and its cost is counted as soon as it is known.
          clearTimeout(timer);
          const amount = config.requestReserveUsd / 2;
          const settle = (held: number) => { budget.settle(held, spent); spent = 0; };
          const out = await createSet(provider, set, prompt, history, onCall, onProgress ?? (() => {}), () => {
            if (provider.isMock) return () => {};
            return budget.reserve(amount) ? () => settle(amount) : undefined;
          });
          return { ...out, isMock: provider.isMock };
        }
        if (exercise) {
          const out = await createExercise(provider, exercise, prompt, history, ctrl.signal, onCall, onProgress);
          return { ...out, isMock: provider.isMock };
        }
        const out = await provider.correct({ system: SYSTEM_PROMPT, prompt, history, files }, ctrl.signal, onProgress && ((text) => onProgress({ step: 'redaction', text })));
        spent = out.usage ? costUsd(out.usage) : 0;
        const { text: raw, title } = out.title ? out : splitTitle(out.text);
        // Metadata only: no prompt text, no images in the logs.
        appendUsage(config.usageFile, { ts: new Date().toISOString(), source: 'app', provider: provider.id, model: out.usage?.model, inTok: out.usage?.inputTokens, outTok: out.usage?.outputTokens, usd: spent, ms: Date.now() - started, files: files.length, ok: true });
        console.log(JSON.stringify({ ev: 'correction', provider: provider.id, files: files.length, bytes: files.reduce((n, f) => n + f.data.length, 0), ms: Date.now() - started, model: out.usage?.model, inTok: out.usage?.inputTokens, outTok: out.usage?.outputTokens, usd: spent, ...(hold ? { monthUsd: budget.status().spentUsd + spent } : {}) }));
        let text = raw;
        if (Date.now() - started < LAST_REPAIR_MS) {
          const at = Date.now();
          try {
            const r = await repairDrawings(provider, raw, ctrl.signal);
            text = r.text;
            if (r.bad) {
              const usd = r.usage ? costUsd(r.usage) : 0;
              spent += usd;
              appendUsage(config.usageFile, { ts: new Date().toISOString(), source: 'dessin', provider: provider.id, model: r.usage?.model, inTok: r.usage?.inputTokens, outTok: r.usage?.outputTokens, usd, ms: Date.now() - at, files: 0, ok: true });
              console.log(JSON.stringify({ ev: 'drawing_repair', bad: r.bad, fixed: r.fixed, ms: Date.now() - at, usd }));
            }
          } catch (e) {
            // The correction itself is fine: keep it, and count a cautious cost for the failed call.
            const u = (e as { usage?: import('./budget.js').Usage }).usage;
            spent += u ? costUsd(u) : provider.isMock ? 0 : config.requestReserveUsd / 4;
            console.error(JSON.stringify({ ev: 'drawing_repair_error', ms: Date.now() - at, error: e instanceof Error ? e.message : String(e) }));
          }
        }
        return { text: renderBlocks(text).text, title: out.title ?? title, isMock: provider.isMock };
      } catch (e) {
        if (e instanceof Error && e.message === 'budget') return fail(503, 'Le budget mensuel des corrections est atteint. Le service reprendra le 1er du mois prochain.');
        if (exercise || set) {
          // Its calls are already logged and counted one by one.
          console.error(JSON.stringify({ ev: 'exercise_error', provider: provider.id, ms: Date.now() - started, error: e instanceof Error ? e.message : String(e) }));
          return ctrl.signal.aborted ? fail(504, 'La création a pris trop de temps. Réessayez.') : fail(502, 'L’exercice n’a pas pu être créé. Réessayez.');
        }
        // A failed call may still have been billed (a timeout mid-answer, a refusal): count the whole hold, to stay safe.
        const u = (e as { usage?: import('./budget.js').Usage }).usage;
        spent = u ? costUsd(u) : hold;
        appendUsage(config.usageFile, { ts: new Date().toISOString(), source: 'app', provider: provider.id, model: u?.model, inTok: u?.inputTokens, outTok: u?.outputTokens, usd: spent, ms: Date.now() - started, files: files.length, ok: false, error: (e instanceof Error ? e.message : String(e)).slice(0, 200) });
        console.error(JSON.stringify({ ev: 'correction_error', provider: provider.id, ms: Date.now() - started, error: e instanceof Error ? e.message : String(e) }));
        if (ctrl.signal.aborted) return fail(504, 'Le modèle a mis trop de temps à répondre. Envoyez moins de pages à la fois.');
        if (e instanceof Error && e.message === 'refusal') return fail(422, 'Le modèle n’a pas pu corriger ce contenu. Reformulez la demande ou vérifiez les pièces jointes.');
        return fail(502, 'La correction n’a pas pu être générée.');
      } finally {
        clearTimeout(timer);
        if (hold) budget.settle(hold, spent);
      }
    };

    // The app asks for a ticket (x-sn-async: 1) and polls GET /v1/corrections/:id: long exams take minutes, and a
    // connection held that long through Cloudflare and mobile networks can be cut, losing an answer already paid for.
    // Other callers (tests, curl, the comparison tool) get the answer in this response.
    if (c.req.header('x-sn-async') === '1') {
      const id = randomUUID();
      const preview = exercise || set ? (prompt.trim() ? 'follow-up' as const : 'new' as const) : undefined;
      jobs.set(id, { device, at: Date.now(), preview });
      void work((progress) => jobs.set(id, { device, at: Date.now(), preview, progress })).then((result) => jobs.set(id, { device, at: Date.now(), result }));
      return c.json({ job: id }, 202);
    }
    const result = await work();
    return c.json(result, 'error' in result ? (result.status as 400) : 200);
  });

  // Marking. « sujet » + « corrige » files: the grid. « copie » files + the grid: one student's marks. Always a ticket, collected as above.
  app.post('/v1/notation', async (c) => {
    if ((config.appKeys.length || config.production) && !keyMatches(c.req.header('x-sn-app-key') ?? '', config.appKeys)) return err(c, 401, 'Application non autorisée.');
    const device = (c.req.header('x-sn-device') ?? '').slice(0, 64) || 'inconnu';
    if (!allowMarking(device)) return err(c, 429, 'Trop de copies en une heure. Réessayez dans un moment.');
    if (Number(c.req.header('content-length') ?? 0) > MARKING_MAX_BYTES) return err(c, 413, 'Fichiers trop volumineux : envoyez moins de pages à la fois.');
    let form: FormData;
    let payload: { questions?: unknown };
    try {
      form = await c.req.raw.formData();
      payload = JSON.parse(String(form.get('payload') ?? '{}'));
    } catch {
      return err(c, 400, 'Requête invalide.');
    }
    const read = async (field: string): Promise<InputFile[] | string> => {
      const out: InputFile[] = [];
      for (const f of form.getAll(field)) {
        if (typeof f === 'string') continue;
        if (f.size > config.maxFileBytes) return `« ${f.name} » dépasse ${Math.round(config.maxFileBytes / 1048576)} Mo.`;
        const data = new Uint8Array(await f.arrayBuffer());
        const mime = sniffMime(data);
        if (!mime) return `« ${f.name} » n’est ni une image ni un PDF.`;
        out.push({ name: f.name.slice(0, 120), mime, data });
      }
      return out;
    };
    const [sujet, corrige, copie] = [await read('sujet'), await read('corrige'), await read('copie')];
    for (const x of [sujet, corrige, copie]) if (typeof x === 'string') return err(c, 415, x);
    const files = { sujet: sujet as InputFile[], corrige: corrige as InputFile[], copie: copie as InputFile[] };
    const count = files.sujet.length + files.corrige.length + files.copie.length;
    if (count > MARKING_MAX_FILES) return err(c, 413, `Maximum ${MARKING_MAX_FILES} pièces jointes.`);
    let questions: Question[] | undefined;
    if (files.copie.length) {
      const q = parseQuestions(payload.questions);
      if (typeof q === 'string') return err(c, 400, q);
      questions = q;
    } else if (!files.sujet.length || !files.corrige.length) return err(c, 400, 'Ajoutez le sujet et le corrigé approuvé.');

    const hold = provider.isMock ? 0 : config.requestReserveUsd / 2;
    if (hold && !budget.reserve(hold)) return err(c, 503, BUDGET_USED);

    const id = randomUUID();
    jobs.set(id, { device, at: Date.now() });
    void (async () => {
      let spent = 0;
      const onCall: OnCall = (k) => {
        const usd = Number.isFinite(k.usd) ? k.usd : hold / 2;
        spent += usd;
        appendUsage(config.usageFile, { ts: new Date().toISOString(), source: 'notation', provider: provider.id, model: k.usage?.model, inTok: k.usage?.inputTokens, outTok: k.usage?.outputTokens, usd, ms: k.ms, files: count, ok: !k.error, ...(k.error ? { error: k.error.slice(0, 200) } : {}) });
        console.log(JSON.stringify({ ev: 'marking_call', step: k.step, provider: provider.id, ms: k.ms, files: count, inTok: k.usage?.inputTokens, outTok: k.usage?.outputTokens, usd, error: k.error }));
      };
      await turn();
      const signal = AbortSignal.timeout(MARKING_TIMEOUT_MS);
      let result: Record<string, unknown>;
      try {
        result = questions
          ? { copie: await markCopy(provider, questions, files.copie, signal, onCall), isMock: provider.isMock }
          : { devoir: await analyseTest(provider, files.sujet, files.corrige, signal, onCall), isMock: provider.isMock };
      } catch (e) {
        console.error(JSON.stringify({ ev: 'marking_error', error: e instanceof Error ? e.message : String(e) }));
        const refused = e instanceof Error && e.message === 'refusal';
        result = signal.aborted ? { status: 504, error: 'Le modèle a mis trop de temps à répondre. Réessayez.' }
          : refused ? { status: 422, error: 'Le modèle n’a pas pu lire ce contenu. Vérifiez les pages.' }
          : { status: 502, error: questions ? 'La copie n’a pas pu être notée. Vérifiez que les pages sont nettes, puis réessayez.' : 'Le devoir n’a pas pu être analysé. Vérifiez que les pages sont nettes, puis réessayez.' };
      } finally {
        leave();
        if (hold) budget.settle(hold, spent);
      }
      jobs.set(id, { device, at: Date.now(), result });
    })();
    return c.json({ job: id }, 202);
  });

  return app;
}
