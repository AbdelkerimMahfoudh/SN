import type { Usage } from '../budget.js';
import type { CorrectionProvider } from '../providers/types.js';
import { badBlocks, listBlocks } from './blocks.js';
import { DRAWING_RULES } from './prompt.js';

const SYSTEM = `Tu corriges des dessins refusés par un serveur de dessin. Pour chaque dessin reçu, renvoie un seul bloc corrigé, dans le même ordre, sans aucun autre texte. Garde le contenu scientifique ; ne change que ce qu'il faut pour régler le défaut signalé.

${DRAWING_RULES}`;

/** One extra call for the faulty drawings only; each is replaced only if the new one is sound. */
export async function repairDrawings(provider: CorrectionProvider, text: string, signal: AbortSignal): Promise<{ text: string; usage?: Usage; bad: number; fixed: number }> {
  const bad = badBlocks(text);
  if (!bad.length) return { text, bad: 0, fixed: 0 };
  const out = await provider.correct({
    system: SYSTEM, files: [], history: [], task: 'dessin',
    prompt: bad.map((b, i) => `Dessin ${i + 1}. Défaut : ${b.problem}\n${b.block}`).join('\n\n'),
  }, signal);
  const redone = listBlocks(out.text);
  let fixed = 0;
  if (redone.length === bad.length) bad.forEach((b, i) => {
    if (badBlocks(redone[i]).length) return;
    text = text.replace(b.block, () => redone[i]);
    fixed++;
  });
  return { text, usage: out.usage, bad: bad.length, fixed };
}
