import { costUsd, type Usage } from '../budget.js';
import type { OnCall } from '../exercise/create.js';
import type { CorrectionInput, CorrectionProvider, InputFile } from '../providers/types.js';
import { ANALYSE_PROMPT, gradingPrompt, NOTATION_PROMPT } from './prompt.js';
import { round2, sum, TOTAL, type Analysis, type Mark, type Marked, type Question } from './types.js';

const MAX_QUESTIONS = 120;
const MAX_OUTPUT = 32_000;

const str = (v: unknown, max: number) => (typeof v === 'string' || typeof v === 'number' ? String(v).trim().slice(0, max) : '');
const num = (v: unknown) => (typeof v === 'string' ? Number(v.replace(',', '.')) : typeof v === 'number' ? v : NaN);

function json(answer: string): Record<string, unknown> | null {
  try {
    const j = JSON.parse(answer.slice(answer.indexOf('{'), answer.lastIndexOf('}') + 1));
    return j && typeof j === 'object' ? j : null;
  } catch {
    return null;
  }
}

/** The questions as the model read them, or null when the answer is unusable. */
export function readAnalysis(answer: string): Analysis | null {
  const j = json(answer);
  if (!j || !Array.isArray(j.questions) || !j.questions.length || j.questions.length > MAX_QUESTIONS) return null;
  const questions: Question[] = [];
  for (const q of j.questions as Record<string, unknown>[]) {
    const points = num(q?.points);
    if (!(points > 0) || points > TOTAL) return null;
    questions.push({ id: `q${questions.length + 1}`, partie: str(q.partie, 80), numero: str(q.numero, 30), question: str(q.question, 1500), attendu: str(q.attendu, 6000), points: round2(points), ...(q.propose === true ? { propose: true } : {}) });
  }
  return { titre: str(j.titre, 80), questions, alertes: Array.isArray(j.alertes) ? j.alertes.map((a) => str(a, 400)).filter(Boolean).slice(0, 12) : [] };
}

/** What the app sends back for marking: the teacher may have edited it. Returns a French message when it isn't usable. */
export function parseQuestions(raw: unknown): Question[] | string {
  if (!Array.isArray(raw) || !raw.length || raw.length > MAX_QUESTIONS) return 'Grille de notation invalide.';
  const out: Question[] = [];
  for (const q of raw as Record<string, unknown>[]) {
    const points = num(q?.points), id = str(q?.id, 20);
    if (!id || out.some((o) => o.id === id) || !(points > 0)) return 'Grille de notation invalide.';
    out.push({ id, partie: str(q.partie, 80), numero: str(q.numero, 30), question: str(q.question, 1500), attendu: str(q.attendu, 6000), points: round2(points) });
  }
  const total = sum(out);
  return total === TOTAL ? out : `Le barème totalise ${String(total).replace('.', ',')} points : il doit faire exactement ${TOTAL}.`;
}

/** By quarters, between 0 and the question's points (an item worth 0.2 is all or nothing). */
export function clampMark(points: number, max: number): number {
  if (!(points > 0)) return 0;
  return points >= max ? max : Math.min(max, Math.round(points * 4) / 4);
}

/** The marks, one per question and in order, or null when some are missing. The total is never the model's: it is added up here and in the app. */
export function readMarks(answer: string, questions: Question[]): Marked | null {
  const j = json(answer);
  if (!j || !Array.isArray(j.notes)) return null;
  const by = new Map((j.notes as Record<string, unknown>[]).map((n) => [str(n?.id, 20), n]));
  const notes: Mark[] = [];
  for (const q of questions) {
    const n = by.get(q.id), points = num(n?.points);
    if (!n || !Number.isFinite(points)) return null;
    const empty = !q.attendu;
    notes.push({
      id: q.id, max: q.points, points: empty ? 0 : clampMark(points, q.points), reponse: str(n.reponse, 1500),
      justification: empty ? 'Le corrigé ne donne pas de réponse à cette question : à noter par le professeur.' : str(n.justification, 800),
      ...(empty || n.averifier === true ? { averifier: true } : {}),
    });
  }
  return { nom: str(j.nom, 60), notes, remarque: str(j.remarque, 400) };
}

function caller(provider: CorrectionProvider, signal: AbortSignal, onCall: OnCall) {
  return async (step: string, input: Pick<CorrectionInput, 'system' | 'prompt' | 'files' | 'task'> & { history?: CorrectionInput['history'] }) => {
    const at = Date.now();
    try {
      const out = await provider.correct({ history: [], maxOutputTokens: MAX_OUTPUT, ...input }, signal);
      onCall({ step, usage: out.usage, usd: out.usage ? costUsd(out.usage) : 0, ms: Date.now() - at });
      return out.text;
    } catch (e) {
      const usage = (e as { usage?: Usage }).usage;
      onCall({ step, usage, usd: usage ? costUsd(usage) : provider.isMock ? 0 : NaN, ms: Date.now() - at, error: e instanceof Error ? e.message : String(e) });
      throw e;
    }
  };
}

const fr = (n: number) => String(n).replace('.', ',');

/** Reads the test and the teacher's correction into a marking grid. */
export async function analyseTest(provider: CorrectionProvider, sujet: InputFile[], corrige: InputFile[], signal: AbortSignal, onCall: OnCall): Promise<Analysis> {
  const call = caller(provider, signal, onCall);
  const files = [
    ...sujet.map((f, i) => ({ ...f, label: `SUJET, pièce ${i + 1}/${sujet.length}` })),
    ...corrige.map((f, i) => ({ ...f, label: `CORRIGÉ APPROUVÉ, pièce ${i + 1}/${corrige.length}` })),
  ];
  const request = { system: ANALYSE_PROMPT, prompt: 'Prépare la grille de notation de ce devoir à partir du sujet et du corrigé approuvé.', files, task: 'analyse' as const };
  const first = await call('analyse', request);
  let best = readAnalysis(first);
  const total = best ? sum(best.questions) : 0;
  if (total !== TOTAL) {
    // Usually a question missed, or a subtotal counted twice: look at the pages once more.
    const again = await call('relecture', {
      ...request,
      prompt: `Voici une première lecture de ce devoir :\n\n${first.slice(0, 60_000)}\n\n${best ? `Ses points totalisent ${fr(total)} au lieu de ${TOTAL}. Relis chaque question et chaque barème sur les pages : question oubliée, total d’un exercice compté comme une question, points mal lus ? Corrige ce qui a été mal lu. Si le sujet imprimé ne fait vraiment pas ${TOTAL}, garde les points imprimés et dis-le dans « alertes ».` : 'Ce JSON est inutilisable. Refais-le en entier.'} Renvoie le JSON complet.`,
    }).then(readAnalysis).catch((e) => { if (!best) throw e; return null; });
    if (again && (!best || Math.abs(sum(again.questions) - TOTAL) <= Math.abs(total - TOTAL))) best = again;
  }
  if (!best) throw new Error('unreadable analysis');
  return best;
}

/** Marks one student's pages against the grid. */
export async function markCopy(provider: CorrectionProvider, questions: Question[], pages: InputFile[], signal: AbortSignal, onCall: OnCall): Promise<Marked> {
  const call = caller(provider, signal, onCall);
  const files = pages.map((f, i) => ({ ...f, label: `COPIE DE L’ÉLÈVE, pièce ${i + 1}/${pages.length}` }));
  const prompt = gradingPrompt(questions);
  for (const step of ['notation', 'reprise']) {
    const out = readMarks(await call(step, { system: NOTATION_PROMPT, prompt: step === 'reprise' ? `${prompt}\nLa réponse précédente était incomplète : donne une entrée pour chacune des ${questions.length} questions.` : prompt, files, task: 'notation' }), questions);
    if (out) return out;
  }
  throw new Error('unreadable marks');
}
