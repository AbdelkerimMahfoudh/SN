import Anthropic from '@anthropic-ai/sdk';
import type { CorrectionInput, CorrectionProvider, InputFile } from './types.js';
import { prepareImage } from './images.js';
import { pdfToTiles } from './pdfPages.js';

/** A full correction fits well within this; it also bounds the cost of a single request. */
// Room for thinking plus a whole exam with schemas (the model stops earlier when done).
export const MAX_OUTPUT_TOKENS = 48000;

type ContentBlock = Anthropic.Beta.BetaContentBlockParam;

export async function toBlock(file: InputFile): Promise<ContentBlock> {
  if (file.mime === 'application/pdf') {
    return { type: 'document', source: { type: 'base64', media_type: 'application/pdf', data: Buffer.from(file.data).toString('base64') } };
  }
  const img = await prepareImage(file);
  return { type: 'image', source: { type: 'base64', media_type: img.media, data: img.base64 } };
}

/** A PDF becomes sharp half-page images when poppler is available, otherwise a document block. */
export async function toBlocks(file: InputFile): Promise<ContentBlock[]> {
  if (file.mime === 'application/pdf') {
    const tiles = await pdfToTiles(file);
    if (tiles) {
      return tiles.flatMap((t): ContentBlock[] => [
        { type: 'text', text: t.label },
        { type: 'image', source: { type: 'base64', media_type: t.media, data: t.base64 } },
      ]);
    }
  }
  return [await toBlock(file)];
}

export function buildMessages(input: CorrectionInput, current: ContentBlock[]): Anthropic.Beta.BetaMessageParam[] {
  const msgs: Anthropic.Beta.BetaMessageParam[] = input.history
    .filter((h) => h.text.trim())
    .map((h) => ({ role: h.role === 'enseignant' ? ('user' as const) : ('assistant' as const), content: h.text }));
  while (msgs.length && msgs[0].role !== 'user') msgs.shift(); // the API needs a user turn first
  msgs.push({ role: 'user', content: current });
  return msgs;
}

export interface ClaudeOptions {
  model: string;
  effort: 'low' | 'medium' | 'high' | 'xhigh' | 'max';
}

/**
 * Claude provider. Reads ANTHROPIC_API_KEY from this server's environment (the SDK's default);
 * the key never reaches the app.
 */
export function createClaudeProvider(opts: ClaudeOptions): CorrectionProvider {
  const client = new Anthropic();
  return {
    id: `claude:${opts.model}`,
    isMock: false,
    async correct(input, signal, onText) {
      const blocks: ContentBlock[] = [];
      for (const f of input.files) blocks.push(...(f.label ? [{ type: 'text' as const, text: f.label }] : []), ...(await toBlocks(f)));
      const text = input.prompt.trim()
        || (input.files.length ? 'Corrige toute l’épreuve figurant dans les pièces jointes : chaque partie et chaque exercice.' : '');
      blocks.push({ type: 'text', text });

      const stream = client.beta.messages.stream(
        {
          model: opts.model,
          max_tokens: input.maxOutputTokens ?? MAX_OUTPUT_TOKENS,
          system: input.system,
          output_config: { effort: opts.effort },
          // If the model declines for a safety reason, the API retries on a suitable fallback model.
          betas: ['server-side-fallback-2026-07-01'],
          fallbacks: 'default',
          messages: buildMessages(input, blocks),
        },
        { signal },
      );
      if (onText) { let soFar = ''; stream.on('text', (delta) => { soFar += delta; onText(soFar); }); }
      const msg = await stream.finalMessage();

      if (msg.stop_reason === 'refusal') throw new Error('refusal');
      const answer = msg.content
        .filter((b): b is Anthropic.Beta.BetaTextBlock => b.type === 'text')
        .map((b) => b.text)
        .join('')
        .trim();
      if (!answer) throw new Error(`empty answer (stop_reason=${msg.stop_reason})`);
      const truncated = msg.stop_reason === 'max_tokens' ? '\n\n> Correction tronquée : demandez la suite.' : '';

      return { text: answer + truncated, usage: { model: msg.model, inputTokens: msg.usage.input_tokens, outputTokens: msg.usage.output_tokens } };
    },
  };
}
