import OpenAI from 'openai';
import type { CorrectionInput, CorrectionProvider, InputFile } from './types.js';
import { prepareImage } from './images.js';
import { pdfToTiles } from './pdfPages.js';

/** A full correction fits well within this; it also bounds the cost of a single request. */
export const MAX_OUTPUT_TOKENS = 16000;

type Part = OpenAI.Responses.ResponseInputContent;

export async function toPart(file: InputFile): Promise<Part> {
  if (file.mime === 'application/pdf') {
    return {
      type: 'input_file',
      filename: file.name.toLowerCase().endsWith('.pdf') ? file.name : `${file.name}.pdf`,
      file_data: `data:application/pdf;base64,${Buffer.from(file.data).toString('base64')}`,
    };
  }
  const img = await prepareImage(file);
  // "high": exam sheets carry small handwriting, tables and figure labels.
  return { type: 'input_image', detail: 'high', image_url: `data:${img.media};base64,${img.base64}` };
}

/** A PDF becomes sharp half-page images when poppler is available, otherwise the file itself. */
export async function toParts(file: InputFile): Promise<Part[]> {
  if (file.mime === 'application/pdf') {
    const tiles = await pdfToTiles(file);
    if (tiles) {
      return tiles.flatMap((t): Part[] => [
        { type: 'input_text', text: t.label },
        { type: 'input_image', detail: 'high', image_url: `data:${t.media};base64,${t.base64}` },
      ]);
    }
  }
  return [await toPart(file)];
}

export function buildInput(input: CorrectionInput, current: Part[]): OpenAI.Responses.ResponseInput {
  const items: OpenAI.Responses.ResponseInput = input.history
    .filter((h) => h.text.trim())
    .map((h) => ({ role: h.role === 'enseignant' ? ('user' as const) : ('assistant' as const), content: h.text }));
  while (items.length && (items[0] as { role: string }).role !== 'user') items.shift();
  items.push({ role: 'user', content: current });
  return items;
}

export interface OpenAIOptions {
  model: string;
  effort: 'low' | 'medium' | 'high';
  apiKey: string;
}

/** OpenAI provider (Responses API). Reads OPENAI_API_KEY from this server's environment only. */
export function createOpenAIProvider(opts: OpenAIOptions): CorrectionProvider {
  const client = new OpenAI({ apiKey: opts.apiKey, timeout: 290_000, maxRetries: 1 });
  return {
    id: `openai:${opts.model}`,
    isMock: false,
    async correct(input, signal) {
      const parts: Part[] = [];
      for (const f of input.files) parts.push(...(await toParts(f)));
      const text = input.prompt.trim()
        || (input.files.length ? 'Corrige toute l’épreuve figurant dans les pièces jointes : chaque partie et chaque exercice.' : '');
      parts.push({ type: 'input_text', text });

      const res = await client.responses.create(
        {
          model: opts.model,
          instructions: input.system,
          input: buildInput(input, parts),
          max_output_tokens: MAX_OUTPUT_TOKENS,
          reasoning: { effort: opts.effort },
          // Nothing kept on OpenAI's side beyond what the API requires.
          store: false,
        },
        { signal },
      );

      const usage = res.usage
        ? { model: opts.model, inputTokens: res.usage.input_tokens, outputTokens: res.usage.output_tokens }
        : undefined;
      if (res.incomplete_details?.reason === 'content_filter') throw Object.assign(new Error('refusal'), { usage });
      const answer = (res.output_text ?? '').trim();
      if (!answer) throw Object.assign(new Error(`empty answer (status=${res.status})`), { usage });
      const truncated = res.incomplete_details?.reason === 'max_output_tokens' ? '\n\n> Correction tronquée : demandez la suite.' : '';
      return { text: answer + truncated, usage };
    },
  };
}
