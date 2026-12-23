import { splitTitle } from './prompt.js';
import { renderBlocks } from './draw/blocks.js';

/** What the app shows while an answer is being made. */
export interface Progress { step: string; text: string }

const DRAWING = '_Dessin en cours…_';

/**
 * Turns the raw text written so far into something displayable: no title line, no half-written drawing code.
 * `exercise` "new": nothing before « ## Énoncé » (the title, however it is written).
 */
export function livePreview(raw: string, exercise?: 'new' | 'follow-up'): string {
  let text = raw;
  const at = exercise ? text.search(/^## Énoncé/m) : -1;
  if (at >= 0) text = text.slice(at);
  else if (exercise === 'new') return '';
  // The title line is still being written.
  else if (!text.includes('\n') && ('titre'.startsWith(text.trim().toLowerCase()) || /^\s*titre\s*(:|$)/i.test(text))) return '';
  else text = splitTitle(text).text;
  const fences = [...text.matchAll(/^```/gm)];
  if (fences.length % 2) text = text.slice(0, fences[fences.length - 1].index) + DRAWING;
  return renderBlocks(text).text;
}
