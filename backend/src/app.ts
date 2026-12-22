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
import { createExercise } from './exercise/create.js';

const PROVIDER_TIMEOUT_MS = 300_000;
/** Finished answers wait this long for the app to collect them. */
const JOB_TTL_MS = 30 * 60_000;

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

  const jobs = new Map<string, { device: string; at: number; result?: Record<string, unknown> }>();
  setInterval(() => { const old = Date.now() - JOB_TTL_MS; for (const [k, j] of jobs) if (j.result && j.at < old) jobs.delete(k); }, 60_000).unref();

  // Ticket status: { pending: true } while the model works, then the same body as the synchronous answer.
  app.get('/v1/corrections/:id', (c) => {
    if (!keyMatches(c.req.header('x-sn-app-key') ?? '', config.appKeys)) return err(c, 401, 'Application non autorisée.');
    const j = jobs.get(c.req.param('id'));
    if (!j || j.device !== ((c.req.header('x-sn-device') ?? '').slice(0, 64) || 'inconnu')) return c.json({ error: 'Correction introuvable ou expirée. Renvoyez votre message.' }, 404);
    if (!j.result) return c.json({ pending: true });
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
          // Exercises carry drawings, shortened later when their numbers are restored.
          .map((h) => ({ role: h.role, text: h.text.slice(0, payload.exercise ? 120_000 : 20_000) }))
      : [];
    let exercise: ExerciseSpec | undefined;
    if (payload.exercise) {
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
    if (!exercise && !prompt.trim() && files.length === 0) return err(c, 400, 'Message vide.');

    // 4. Monthly spending cap (real models only): hold the worst case now, settle the real cost after.
    // An exercise takes up to three calls.
    const hold = provider.isMock ? 0 : config.requestReserveUsd * (exercise ? 1.5 : 1);
    if (hold && !budget.reserve(hold)) {
      console.warn(JSON.stringify({ ev: 'budget_exhausted', ...budget.status() }));
      return err(c, 503, 'Le budget mensuel des corrections est atteint. Le service reprendra le 1er du mois prochain.');
    }
    let spent = 0;

    // Long exams take minutes. Answer at once and send a space every 15 s while the model works, so neither the
    // phone nor Cloudflare drops an idle connection; the JSON comes last (leading spaces are valid JSON).
    // Status is 200 from the start, so failures are reported in the body as { error } (the app reads that).
    const work = async (): Promise<Record<string, unknown>> => {
      const ctrl = new AbortController();
      const timer = setTimeout(() => ctrl.abort(), PROVIDER_TIMEOUT_MS);
      const fail = (status: number, error: string) => {
        console.warn(JSON.stringify({ ev: 'rejected', status, error, bytes: files.reduce((n, f) => n + f.data.length, 0), device: (c.req.header('x-sn-device') ?? '').slice(0, 12) }));
        return { error, status };
      };
      try {
        if (exercise) {
          const out = await createExercise(provider, exercise, prompt, history, ctrl.signal, (k) => {
            const usd = Number.isFinite(k.usd) ? k.usd : config.requestReserveUsd / 2;
            spent += usd;
            appendUsage(config.usageFile, { ts: new Date().toISOString(), source: 'exercice', provider: provider.id, model: k.usage?.model, inTok: k.usage?.inputTokens, outTok: k.usage?.outputTokens, usd, ms: k.ms, files: 0, ok: !k.error, ...(k.error ? { error: k.error.slice(0, 200) } : {}) });
            console.log(JSON.stringify({ ev: 'exercise_call', step: k.step, provider: provider.id, ms: k.ms, inTok: k.usage?.inputTokens, outTok: k.usage?.outputTokens, usd, error: k.error }));
          });
          return { ...out, isMock: provider.isMock };
        }
        const out = await provider.correct({ system: SYSTEM_PROMPT, prompt, history, files }, ctrl.signal);
        spent = out.usage ? costUsd(out.usage) : 0;
        const { text, title } = out.title ? out : splitTitle(out.text);
        // Metadata only: no prompt text, no images in the logs.
        appendUsage(config.usageFile, { ts: new Date().toISOString(), source: 'app', provider: provider.id, model: out.usage?.model, inTok: out.usage?.inputTokens, outTok: out.usage?.outputTokens, usd: spent, ms: Date.now() - started, files: files.length, ok: true });
        console.log(JSON.stringify({ ev: 'correction', provider: provider.id, files: files.length, bytes: files.reduce((n, f) => n + f.data.length, 0), ms: Date.now() - started, model: out.usage?.model, inTok: out.usage?.inputTokens, outTok: out.usage?.outputTokens, usd: spent, ...(hold ? { monthUsd: budget.status().spentUsd + spent } : {}) }));
        return { text, title: out.title ?? title, isMock: provider.isMock };
      } catch (e) {
        if (exercise) {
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
      jobs.set(id, { device, at: Date.now() });
      void work().then((result) => jobs.set(id, { device, at: Date.now(), result }));
      return c.json({ job: id }, 202);
    }
    const result = await work();
    return c.json(result, 'error' in result ? (result.status as 400) : 200);
  });

  return app;
}
