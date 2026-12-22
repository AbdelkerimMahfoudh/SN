/** Words the model uses when it is not sure of a reading (prompt: « à vérifier sur l'original »). */
const UNCERTAIN = /(à vérifier|a verifier|peu lisible|peu nets?|peu nettes?|illisible|incertain|non lisible|probablement|identification probable|à contrôler|à confirmer)/i;

export function isUncertain(line: string): boolean {
  return UNCERTAIN.test(line);
}

/** Number of text lines (schemas, titles and notes excluded) the teacher should check before validating. */
export function countUncertain(text: string): number {
  return text
    .replace(/```svg[\s\S]*?```/g, '')
    .split('\n')
    .map((l) => l.trim())
    .filter((l) => l && !l.startsWith('## ') && !l.startsWith('> ') && isUncertain(l)).length;
}
