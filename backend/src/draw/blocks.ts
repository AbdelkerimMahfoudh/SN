import { arbre } from './arbre.js';
import { BlockError } from './base.js';
import { cellules } from './cellules.js';
import { svgProblems } from './check.js';
import { courbe } from './courbe.js';
import { ovaire } from './ovaire.js';
import { schema } from './schema.js';
import { tableau } from './tableau.js';

/**
 * The model gives data, the server draws: these fenced JSON blocks become SVG, so a figure always shows exactly the
 * values the corrigé was written from. The JSON travels inside the SVG as a comment, which lets a follow-up request
 * hand the model its original data back instead of drawing code.
 */
const KINDS: Record<string, (raw: string) => string> = { courbe, tableau, schema, arbre, cellules, ovaire };
const NAMES = Object.keys(KINDS).join('|');
const BLOCK = new RegExp(`^\`\`\`(${NAMES}|svg)[ \\t]*\\n([\\s\\S]*?)^\`\`\``, 'gm');
export const NOT_DRAWN = '> Document non dessiné : données invalides.';

type Drawn = { text: string } | { error: string };
/** The live preview draws the same blocks again at every poll. */
const cache = new Map<string, Drawn>();

function drawBlock(kind: string, raw: string): Drawn {
  const key = kind + raw;
  const known = cache.get(key);
  if (known) return known;
  let r: Drawn;
  try {
    r = { text: KINDS[kind](raw.trim()) };
  } catch (e) {
    r = { error: e instanceof BlockError ? e.message : `${kind} : JSON invalide` };
  }
  if (cache.size >= 60) cache.delete(cache.keys().next().value!);
  cache.set(key, r);
  return r;
}

/** Draws every data block. Bad blocks are left out of `text` and described in `errors`. */
export function renderBlocks(md: string): { text: string; errors: string[] } {
  const errors: string[] = [];
  const text = md.replace(BLOCK, (all, kind: string, raw: string) => {
    if (kind === 'svg') return all;
    const r = drawBlock(kind, raw);
    if ('text' in r) return r.text;
    errors.push(r.error);
    return NOT_DRAWN;
  });
  return { text, errors };
}

export interface BadBlock { block: string; problem: string }

/** Drawings to redo: data that can't be drawn, and visible faults in freehand ones. */
export function badBlocks(md: string): BadBlock[] {
  const out: BadBlock[] = [];
  for (const m of md.matchAll(BLOCK)) {
    if (m[1] === 'svg') {
      const p = /<!--sn:/.test(m[2]) ? [] : svgProblems(m[2]);
      if (p.length) out.push({ block: m[0], problem: p.join(' ; ') });
    } else {
      const r = drawBlock(m[1], m[2]);
      if ('error' in r) out.push({ block: m[0], problem: r.error });
    }
  }
  return out;
}

/** The fenced drawings of an answer, in order. */
export const listBlocks = (md: string) => [...md.matchAll(BLOCK)].map((m) => m[0]);

/** Reverse of renderBlocks, for the conversation history sent back to the model. */
export function restoreBlocks(md: string): string {
  return md.replace(new RegExp(`\`\`\`svg\\s*\\n<svg[^>]*><!--sn:(${NAMES}):([A-Za-z0-9+/=]+)-->[\\s\\S]*?\`\`\``, 'g'), (_, kind: string, b64: string) =>
    `\`\`\`${kind}\n${Buffer.from(b64, 'base64').toString('utf8')}\n\`\`\``);
}
