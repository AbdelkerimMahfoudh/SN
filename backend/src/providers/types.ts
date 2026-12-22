export interface InputFile {
  name: string;
  mime: 'image/jpeg' | 'image/png' | 'image/heic' | 'application/pdf';
  data: Uint8Array;
}

export interface CorrectionInput {
  /** French system prompt (see prompt.ts). */
  system: string;
  prompt: string;
  history: { role: 'enseignant' | 'correction'; text: string }[];
  files: InputFile[];
  /** What the call is for; only the mock looks at it. Default: a correction. */
  task?: 'correction' | 'exercice' | 'controle';
}

export interface CorrectionOutput {
  /** Light markdown understood by the app: "## ", "- ", "> ", **gras**, _italique_. */
  text: string;
  title?: string;
  /** Tokens billed for this answer, for the monthly budget. Absent for the mock. */
  usage?: import('../budget.js').Usage;
}

/**
 * One implementation per AI model under comparison. Implementations read their API key
 * from this server's environment (e.g. process.env.PROVIDER_API_KEY) — never from the request.
 */
export interface CorrectionProvider {
  readonly id: string;
  /** False for anything that is not a real model; the app then shows the MAQUETTE badge. */
  readonly isMock: boolean;
  correct(input: CorrectionInput, signal: AbortSignal): Promise<CorrectionOutput>;
}
