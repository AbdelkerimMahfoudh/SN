import { costUsd, type Usage } from '../budget.js';
import { splitTitle } from '../prompt.js';
import type { CorrectionInput, CorrectionProvider } from '../providers/types.js';
import { badBlocks, renderBlocks, restoreBlocks } from '../draw/blocks.js';
import { CHECK_PROMPT, constraints, EXERCISE_PROMPT, newExercisePrompt } from './prompt.js';
import { drawScenarios, fitPoints, splitExercise, splitHead, sumPoints, type ExerciseSpec } from './spec.js';

/** Past this, no further model call starts: the whole request has 5 minutes. */
const LAST_START_MS = 170_000;
const HISTORY_CHARS = 30_000;

export interface ExerciseResult {
  text: string;
  title?: string;
  /** For the teacher only (never printed): what the automatic check found or couldn't do. */
  notice?: string;
  scenario?: string;
}

/** One model call, for the usage log. */
export type OnCall = (c: { step: string; usage?: Usage; usd: number; ms: number; error?: string }) => void;

function parseProblems(answer: string): string[] | null {
  try {
    const j = JSON.parse(answer.slice(answer.indexOf('{'), answer.lastIndexOf('}') + 1));
    return Array.isArray(j.problemes) ? j.problemes.filter((p: unknown): p is string => typeof p === 'string' && !!p.trim()).slice(0, 12) : null;
  } catch {
    return null;
  }
}

/** Problems code can see by itself: missing parts, undrawable documents, points that don't add up. */
export function structuralProblems(text: string, points?: number): string[] {
  const parts = splitExercise(text);
  if (!parts) return ['Les titres « ## Énoncé » et « ## Corrigé » sont absents ou une partie est vide.'];
  const out = badBlocks(text).map((b) => `Document à refaire : ${b.problem}.`);
  if (points !== undefined) {
    const sum = sumPoints(parts.enonce);
    if (sum !== points) out.push(`La somme des points de l’énoncé est ${sum} au lieu de ${points}.`);
  }
  return out;
}

/**
 * Writes an exercise (or answers the teacher about it), then has a second call solve and check it against the
 * selected parts, and repairs it once if needed.
 */
export async function createExercise(
  provider: CorrectionProvider, spec: ExerciseSpec, prompt: string, history: CorrectionInput['history'], signal: AbortSignal, onCall: OnCall,
  /** Current step, and the first draft as it is written. */ onProgress: (p: { step: string; text: string }) => void = () => {},
): Promise<ExerciseResult> {
  const started = Date.now();
  let shown = '';
  const call = async (step: string, input: Omit<CorrectionInput, 'files' | 'task'>, task: CorrectionInput['task']) => {
    const at = Date.now();
    onProgress({ step, text: shown });
    try {
      // A repair is not shown live: it would wipe the text the teacher is reading.
      const out = await provider.correct({ ...input, files: [], task }, signal, step === 'redaction' ? (text) => { shown = text; onProgress({ step, text }); } : undefined);
      onCall({ step, usage: out.usage, usd: out.usage ? costUsd(out.usage) : 0, ms: Date.now() - at });
      return out.text;
    } catch (e) {
      const usage = (e as { usage?: Usage }).usage;
      // Unknown cost (timeout mid-answer): NaN tells the caller to count its reserve.
      onCall({ step, usage, usd: usage ? costUsd(usage) : provider.isMock ? 0 : NaN, ms: Date.now() - at, error: e instanceof Error ? e.message : String(e) });
      throw e;
    }
  };

  const isNew = !prompt.trim();
  const scenarios = isNew ? spec.situations ?? drawScenarios(spec) : [];
  const request = isNew ? newExercisePrompt(spec, scenarios) : `${constraints(spec)}${spec.pointsFixes ? `\nLe total de ${spec.points} points est fixe : si le message ajoute, retire ou change des questions, répartis de nouveau les points pour le garder.` : ''}\n\nMessage de l’enseignant :\n${prompt}`;
  const past = isNew ? [] : history.slice(-8).map((h) => ({ role: h.role, text: restoreBlocks(h.text).slice(0, HISTORY_CHARS) }));

  let draft = await call('redaction', { system: EXERCISE_PROMPT, prompt: request, history: past }, 'exercice');
  // A plain answer to a question about the exercise.
  if (!isNew && !splitExercise(draft)) return { text: renderBlocks(splitTitle(draft).text).text };

  // A teacher's own request may change the total, so only a new exercise is held to it.
  const total = isNew || spec.pointsFixes ? spec.points : undefined;
  const structural = structuralProblems(draft, total);
  let checked: string[] | null = null;
  if (Date.now() - started < LAST_START_MS) {
    try {
      const limits = isNew ? constraints(spec) : `${constraints(spec)}\nDemande de l’enseignant (elle prime sur ces limites${spec.pointsFixes ? `, sauf le total de ${spec.points} points, qui ne change jamais` : ''}) : ${prompt}`;
      checked = parseProblems(await call('controle', { system: CHECK_PROMPT, prompt: `${limits}\n\nExercice à relire :\n\n${draft}`, history: [] }, 'controle'));
    } catch (e) {
      if (signal.aborted && !splitExercise(draft)) throw e;
    }
  }

  const problems = [...structural, ...(checked ?? [])];
  let repaired = false;
  if (problems.length && Date.now() - started < LAST_START_MS) {
    try {
      const fixed = await call('reprise', {
        system: EXERCISE_PROMPT,
        history: [{ role: 'enseignant', text: request }, { role: 'correction', text: draft }],
        prompt: `Corrige ces problèmes et renvoie l’exercice entier au même format. Ne change rien d’autre. Si une remarque est infondée, ignore-la.\n${problems.map((p) => `- ${p}`).join('\n')}`,
      }, 'exercice');
      // Keep the repair only if it is at least as sound as the draft.
      if (structuralProblems(fixed, total).length <= structural.length) { draft = fixed; repaired = true; }
    } catch (e) {
      // A draft with a flaw, reported to the teacher, is worth more than an error.
      if (!splitExercise(draft)) throw e;
    }
  }

  const adjusted: string[] = [];
  const halves = spec.pointsFixes ? splitExercise(draft) : null;
  if (halves && sumPoints(halves.enonce) !== spec.points) {
    const f = fitPoints(halves.enonce, halves.corrige, spec.points);
    if (!f) throw new Error('exam points cannot be made to add up');
    draft = `${draft.slice(0, draft.search(/^## Énoncé/m))}## Énoncé\n${f.enonce}\n\n## Corrigé\n${f.corrige}`;
    adjusted.push(`Les points de certaines questions ont été ajustés pour garder un total de ${spec.points}.${f.aligned ? '' : ' Reportez-les dans le corrigé.'}`);
  }
  const left = structuralProblems(draft, total);
  if (!splitExercise(draft)) throw new Error('exercise without énoncé/corrigé');
  const list = (ps: string[]) => ps.map((p) => `• ${p}`).join('\n');
  const notes: string[] = [...adjusted];
  if (left.length) notes.push(`À corriger avant usage :\n${list(left)}`);
  if (checked === null) notes.push('Le contrôle automatique n’a pas pu être fait : relisez toutes les réponses.');
  else if (checked.length) notes.push(`${repaired ? 'Le contrôle automatique a relevé ces points et l’exercice a été repris. Vérifiez-les en priorité' : 'Le contrôle automatique a relevé ces points, non corrigés'} :\n${list(checked)}`);

  const { text, title } = splitHead(draft);
  return { text: renderBlocks(text).text.trim(), title, notice: notes.join('\n\n') || undefined, scenario: scenarios.map((s) => s.id).join(',') || undefined };
}
