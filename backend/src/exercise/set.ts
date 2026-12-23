import type { Usage } from '../budget.js';
import { costUsd } from '../budget.js';
import { renderBlocks, restoreBlocks } from '../draw/blocks.js';
import { splitTitle } from '../prompt.js';
import type { CorrectionInput, CorrectionProvider } from '../providers/types.js';
import { CHAPITRES, type Chapitre, type Partie, type Serie } from './catalogue.js';
import { createExercise, type ExerciseResult, type OnCall } from './create.js';
import { DIFFICULTES, drawScenarios, splitExercise, TYPES, type ExerciseSpec } from './spec.js';

/** A série (2 to 20 exercises) or a whole exam out of 20, made of exercises written separately then put together. */
export interface SetSpec {
  mode: 'serie' | 'examen';
  items: { label: string; spec: ExerciseSpec }[];
  serie: Serie;
  /** Selected parts an exam has no room for. */
  nonEvaluees: string[];
  eviter: string[];
}

interface Selection { chapitre: Chapitre; parties: Partie[]; exclues: Partie[] }

/** Same share-out as the annales: a quarter for knowledge, the rest for the exercises (three by default). Always 20. */
export const EXAMEN = { total: 20, qcm: 2, qroc: 3, exercices: 15, min: 2, max: 6 };
/** Whole points per exercise, as even as possible: 4 exercises → 4, 4, 4, 3. */
export const shareExam = (n: number) => Array.from({ length: n }, (_, i) => Math.floor(EXAMEN.exercices / n) + (i < EXAMEN.exercices % n ? 1 : 0));
const QCM_ITEMS = 8, QROC_PARTS = 4, EXERCISE_PARTS = 5;
const AT_ONCE = 4;
const ITEM_TIMEOUT_MS = 300_000;
const MISSING = '> Cet exercice n’a pas pu être créé.';

export const isSet = (raw: unknown): boolean => ['serie', 'examen'].includes((raw as { mode?: string } | null)?.mode ?? '');

/** `n` consecutive parts from `from`, going round: neighbours in the catalogue belong together. */
const slice = <T>(list: T[], from: number, n: number) => Array.from({ length: Math.min(n, list.length) }, (_, i) => list[(from + i) % list.length]);

/** One part from each chapter in turn, so a short QCM still spans the programme. */
function interleave(lists: Partie[][]): Partie[] {
  const out: Partie[] = [];
  for (let i = 0; lists.some((l) => i < l.length); i++) for (const l of lists) if (i < l.length) out.push(l[i]);
  return out;
}

/** Checks what the app sent and shares the parts out. Deterministic, so « exercice 3 » means the same one in a follow-up. */
export function parseSet(raw: unknown): SetSpec | string {
  const r = (raw ?? {}) as Record<string, unknown>;
  const mode = r.mode === 'examen' ? 'examen' : 'serie';
  if (r.serie !== 'SN' && r.serie !== 'M') return 'Série inconnue.';
  const serie = r.serie;
  if (typeof r.difficulte !== 'string' || !Object.hasOwn(DIFFICULTES, r.difficulte)) return 'Difficulté inconnue.';
  const difficulte = r.difficulte as ExerciseSpec['difficulte'];
  const seed = Number.isInteger(r.graine) ? Math.abs(r.graine as number) % 100_000 : 0;
  const wanted = new Map((Array.isArray(r.chapitres) ? r.chapitres : []).map((c: { id?: unknown; parties?: unknown }) => [c?.id, new Set(Array.isArray(c?.parties) ? c.parties : [])]));
  const all: Selection[] = CHAPITRES.map((chapitre) => {
    const parties = chapitre.parties.filter((p) => p.series.includes(serie) && wanted.get(chapitre.id)?.has(p.id));
    return { chapitre, parties, exclues: chapitre.parties.filter((p) => !parties.includes(p)) };
  }).filter((s) => s.parties.length);
  if (!all.length) return 'Choisissez au moins une partie d’un chapitre.';
  const eviter = Array.isArray(r.eviter) ? r.eviter.filter((e): e is string => typeof e === 'string').flatMap((e) => e.split(',')).slice(-60) : [];
  const spec = (s: Selection, incluses: Partie[], type: ExerciseSpec['type'], points: number, consigne: string): ExerciseSpec => ({ chapitre: s.chapitre, serie, incluses, exclues: s.exclues, type, difficulte, points, eviter, consigne });

  if (mode === 'serie') {
    const n = Number(r.nombre), points = Number(r.points);
    if (!Number.isInteger(n) || n < 2 || n > 20) return 'Une série compte de 2 à 20 exercices.';
    if (!Number.isInteger(points) || points < 2 || points > 10) return 'Le nombre de points doit être compris entre 2 et 10.';
    if (typeof r.type !== 'string' || !Object.hasOwn(TYPES, r.type)) return 'Type d’exercice inconnu.';
    const type = r.type as ExerciseSpec['type'];
    if (n < all.length) return `${all.length} chapitres pour ${n} exercices : augmentez le nombre d’exercices ou retirez des chapitres.`;
    // One each, then the rest goes where most parts are still waiting per exercise.
    const count = all.map(() => 1);
    for (let k = all.length; k < n; k++) count[count.map((c, i) => all[i].parties.length / c).reduce((b, v, i, a) => (v > a[b] ? i : b), 0)]++;
    const items: SetSpec['items'] = [];
    for (const [i, s] of all.entries()) {
      const size = Math.max(Math.ceil(s.parties.length / count[i]), Math.min(2, s.parties.length));
      if (size > points * 4) return `Trop de parties par exercice pour ${points} points : ajoutez des exercices ou augmentez le barème.`;
      for (let j = 0; j < count[i]; j++) {
        const same = count[i] > 1 ? ` La série compte ${count[i]} exercices sur ce chapitre, celui-ci est le n° ${j + 1} : choisis des notions, un organisme et des données qui le distinguent des autres.` : '';
        items.push({ label: `Exercice ${items.length + 1}`, spec: spec(s, slice(s.parties, seed + j * size, size), type, points, `Cet exercice fait partie d’une série.${same}`) });
      }
    }
    return { mode, items, serie, nonEvaluees: [], eviter };
  }

  const nb = r.exercices === undefined ? 3 : Number(r.exercices);
  if (!Number.isInteger(nb) || nb < EXAMEN.min || nb > EXAMEN.max) return `Un examen compte de ${EXAMEN.min} à ${EXAMEN.max} exercices.`;
  const shares = shareExam(nb);
  const fixed = (s: ExerciseSpec): ExerciseSpec => ({ ...s, pointsFixes: true });
  // Exam: the exercises on as many different chapters as possible, then QCM and QROC on what is left.
  const used = new Set<Partie>();
  const slots = shares.map((_, i) => (seed + i) % all.length);
  const exercices = shares.map((points, i) => {
    const s = all[slots[i]], times = slots.filter((x) => x === slots[i]).length, nth = slots.slice(0, i).filter((x) => x === slots[i]).length;
    const size = Math.min(EXERCISE_PARTS, points + 1, Math.max(Math.ceil(s.parties.length / times), Math.min(2, s.parties.length)));
    const parties = slice(s.parties, seed + nth * size, size);
    parties.forEach((p) => used.add(p));
    return { label: `Exercice ${i + 1}`, spec: fixed(spec(s, parties, 'document', points, 'Cet exercice fait partie d’un sujet de Baccalauréat noté sur 20 : garde une longueur d’annales.')) };
  });
  const left = interleave(all.map((s) => slice(s.parties, seed, s.parties.length).filter((p) => !used.has(p))));
  const any = interleave(all.map((s) => slice(s.parties, seed, s.parties.length)));
  const mixed = (parties: Partie[]): Selection => {
    const from = all.filter((s) => s.parties.some((p) => parties.includes(p)));
    return {
      parties, exclues: from.flatMap((s) => s.exclues),
      chapitre: { id: 'epreuve', nom: from.map((s) => s.chapitre.nom).join(', '), parties, scenarios: [], reperes: from.flatMap((s) => s.chapitre.reperes ?? []), horsProgramme: from.map((s) => s.chapitre.horsProgramme).filter(Boolean).join(' ; ') || undefined },
    };
  };
  const qcm = left.length ? left.slice(0, QCM_ITEMS) : any.slice(0, QCM_ITEMS);
  const qroc = left.length > QCM_ITEMS ? left.slice(QCM_ITEMS, QCM_ITEMS + QROC_PARTS) : slice(any, QCM_ITEMS, QROC_PARTS);
  [...qcm, ...qroc].forEach((p) => used.add(p));
  const m1 = mixed(qcm), m2 = mixed(qroc);
  return {
    mode, serie, eviter,
    nonEvaluees: all.flatMap((s) => s.parties).filter((p) => !used.has(p)).map((p) => p.nom),
    items: [
      { label: 'QCM', spec: fixed(spec(m1, qcm, 'qcm', EXAMEN.qcm, `QCM d’un sujet de Baccalauréat : exactement ${QCM_ITEMS} items à 0,25 pt.`)) },
      { label: 'QROC', spec: fixed(spec(m2, qroc, 'qroc', EXAMEN.qroc, 'QROC d’un sujet de Baccalauréat.')) },
      ...exercices,
    ],
  };
}

interface Piece { title?: string; enonce: string; corrige: string }

const SECTION = /^\*\*(?:I|II)- [^\n]*\*\*\n*/gm;
const HEAD = /^\*\*(QCM|QROC|Exercice \d+)(?: : ([^\n]*?))? \([^)\n]*\)\*\*$/gm;
const pts = (n: number) => `${n} points`;
/** A heading the model wrote although the set has its own. */
const ownHead = (s: string) => s.replace(/^\*\*(?:Compétences méthodologiques|Maîtrise des connaissances|Exercice|QCM|QROC)[^\n]{0,90}\n+/i, '').trim();

/** Puts the pieces together under the two headings the app knows. */
export function assemble(set: SetSpec, pieces: (Piece | undefined)[]): string {
  const half = (key: 'enonce' | 'corrige') => set.items.map(({ label, spec }, i) => {
    const p = pieces[i];
    const section = set.mode !== 'examen' ? '' : label === 'QCM' ? `**I- Maîtrise des connaissances (${pts(EXAMEN.qcm + EXAMEN.qroc)})**\n\n` : label === 'Exercice 1' ? `**II- Compétences méthodologiques (${pts(EXAMEN.exercices)})**\n\n` : '';
    const name = p?.title && set.mode === 'serie' ? ` : ${p.title.replace(/[*()]/g, '')}` : '';
    return `${section}**${label}${name} (${pts(spec.points)})**\n\n${p ? ownHead(p[key]) : MISSING}`;
  }).join('\n\n');
  return `## Énoncé\n${half('enonce')}\n\n## Corrigé\n${half('corrige')}`;
}

/** Reads the pieces back from a set, even after the teacher edited it. */
export function takeApart(text: string): Map<string, Piece> {
  const out = new Map<string, Piece>();
  const parts = splitExercise(text);
  if (!parts) return out;
  const cut = (s: string) => {
    s = s.replace(SECTION, '');
    const heads = [...s.matchAll(HEAD)];
    return new Map(heads.map((h, i) => [h[1], { title: h[2], body: s.slice(h.index + h[0].length, heads[i + 1]?.index).trim() }]));
  };
  const e = cut(parts.enonce), c = cut(parts.corrige);
  for (const [label, { title, body }] of e) out.set(label, { title, enonce: body, corrige: c.get(label)?.body ?? '' });
  return out;
}

/** Which pieces a teacher's message is about. */
export function targets(prompt: string, labels: string[]): string[] {
  const out = new Set<string>();
  for (const m of prompt.matchAll(/\b(?:exercices?|exos?|ex\.?)\s*(?:n\s*[°o]\s*)?(\d+(?:\s*(?:,|et|&)\s*\d+)*)/gi)) for (const n of m[1].match(/\d+/g)!) out.add(`Exercice ${n}`);
  for (const l of ['QCM', 'QROC']) if (new RegExp(`\\b${l}\\b`, 'i').test(prompt)) out.add(l);
  return labels.filter((l) => out.has(l));
}

const QUESTION = `Tu aides un professeur de Sciences naturelles de Terminale (Mauritanie) à propos d'une série d'exercices ou d'un sujet que tu lui as proposé. Réponds brièvement à sa question, en français, sans réécrire l'ensemble et sans titre « ## Énoncé » ni « ## Corrigé ». S'il demande une modification sans dire de quel exercice il s'agit, demande-lui d'indiquer le numéro (par exemple « Dans l'exercice 3, … »).`;

export async function createSet(
  provider: CorrectionProvider, set: SetSpec, prompt: string, history: CorrectionInput['history'], onCall: OnCall,
  onProgress: (p: { step: string; text: string }) => void,
  /** Holds money for one more exercise; undefined when the month's budget is used up. */ hold: () => (() => void) | undefined,
): Promise<ExerciseResult> {
  const labels = set.items.map((i) => i.label);
  const isNew = !prompt.trim();
  const last = isNew ? undefined : [...history].reverse().find((h) => h.role === 'correction' && takeApart(h.text).size);
  const before = last ? takeApart(last.text) : new Map<string, Piece>();
  const chosen = isNew ? labels : targets(prompt, labels).filter((l) => before.has(l));

  if (!chosen.length) {
    const free = hold();
    if (!free) throw new Error('budget');
    const at = Date.now();
    try {
      const out = await provider.correct({ system: QUESTION, files: [], prompt, history: history.slice(-4).map((h) => ({ role: h.role, text: restoreBlocks(h.text).slice(0, 100_000) })) }, AbortSignal.timeout(ITEM_TIMEOUT_MS));
      onCall({ step: 'question', usage: out.usage, usd: out.usage ? costUsd(out.usage) : 0, ms: Date.now() - at });
      return { text: renderBlocks(splitTitle(out.text).text).text };
    } catch (e) {
      const usage = (e as { usage?: Usage }).usage;
      onCall({ step: 'question', usage, usd: usage ? costUsd(usage) : provider.isMock ? 0 : NaN, ms: Date.now() - at, error: e instanceof Error ? e.message : String(e) });
      throw e;
    } finally { free(); }
  }

  const pieces: (Piece | undefined)[] = labels.map((l) => before.get(l));
  const notices = new Map<string, string>();
  const answers: string[] = [];
  const scenarios: string[] = [];
  const taken: { chapitre: string; situation: string }[] = [];
  // Situations are drawn before anything is written, so that no two exercises of the set share one.
  const jobs = set.items.filter((i) => chosen.includes(i.label)).map(({ label, spec }) => {
    // Few parts or many exercises: the ready-made situations run out, and the model then invents one.
    const situations = drawScenarios({ ...spec, eviter: [...spec.eviter, ...scenarios] }).filter((s) => !scenarios.includes(s.id));
    const others = taken.filter((t) => t.chapitre === spec.chapitre.id).map((t) => `- ${t.situation}`);
    const consigne = spec.type === 'document' && !situations.length && others.length ? `${spec.consigne ?? ''}\nSituations déjà prises par d’autres exercices, à ne pas reprendre :\n${others.join('\n')}` : spec.consigne;
    if (isNew) scenarios.push(...situations.map((s) => s.id));
    taken.push(...situations.map((s) => ({ chapitre: spec.chapitre.id, situation: s.situation })));
    return { label, spec: { ...spec, situations, consigne }, at: labels.indexOf(label) };
  });
  let done = 0, changed = 0, broke = false;
  const report = () => {
    // Only the exercises already in order, so text the teacher is reading never moves.
    const ready = isNew ? pieces.findIndex((p) => !p) : -1;
    const shown = ready < 0 ? labels.length : ready;
    const text = isNew && shown ? splitExercise(assemble({ ...set, items: set.items.slice(0, shown) }, pieces))!.enonce : '';
    onProgress({ step: `ensemble:${done}/${jobs.length}`, text: text && `## Énoncé\n${text}` });
  };
  report();
  const queue = [...jobs];
  const one = async ({ label, spec, at }: (typeof jobs)[number]) => {
    const piece = before.get(label);
    const redo = isNew || !piece || piece.enonce.startsWith(MISSING);
    const past = redo ? [] : [{ role: 'enseignant' as const, text: 'Crée un exercice.' }, { role: 'correction' as const, text: `## Énoncé\n${piece.enonce}\n\n## Corrigé\n${piece.corrige}` }];
    // A new exercise that fails (network, malformed answer) gets a second chance; the rest of the set doesn't wait for it.
    for (let attempt = 0; attempt < (redo ? 2 : 1); attempt++) {
      const free = hold();
      if (!free) { broke = true; break; }
      try {
        const r = await createExercise(provider, spec, redo ? '' : prompt, past, AbortSignal.timeout(ITEM_TIMEOUT_MS), onCall);
        const halves = splitExercise(r.text);
        if (halves) { pieces[at] = { ...halves, title: r.title ?? piece?.title }; changed++; } else answers.push(jobs.length > 1 ? `**${label}**\n${r.text}` : r.text);
        if (r.notice) notices.set(label, r.notice);
        return;
      } catch (e) {
        console.error(JSON.stringify({ ev: 'set_item_error', label, attempt, error: e instanceof Error ? e.message : String(e) }));
      } finally { free(); }
    }
    notices.set(label, `${isNew ? 'Non créé' : 'Non modifié'}${broke ? ' : le budget mensuel est atteint' : ''}. Demandez « Refais ${label === 'QCM' || label === 'QROC' ? `le ${label}` : `l’${label.toLowerCase()}`} ».`);
  };
  await Promise.all(Array.from({ length: Math.min(AT_ONCE, queue.length) }, async () => {
    for (let j = queue.shift(); j; j = queue.shift()) { await one(j); done++; report(); }
  }));

  if (!changed) {
    if (answers.length) return { text: answers.join('\n\n') };
    throw new Error(broke ? 'budget' : 'set: nothing was created');
  }
  const notes = labels.filter((l) => notices.has(l)).map((l) => `${l} – ${notices.get(l)}`);
  if (isNew && set.nonEvaluees.length) notes.push(`Un sujet de 20 points ne peut pas tout évaluer. Parties sans question : ${set.nonEvaluees.join(', ')}.`);
  return {
    text: renderBlocks(assemble(set, pieces)).text,
    title: isNew ? (set.mode === 'examen' ? `Sujet de Bac – série ${set.serie}` : `Série de ${labels.length} exercices`) : undefined,
    notice: notes.join('\n\n') || undefined,
    scenario: scenarios.join(',') || undefined,
  };
}
