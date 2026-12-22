import type { CorrectionProvider } from './types.js';
import { mockProvider } from './mock.js';
import { createClaudeProvider, type ClaudeOptions } from './claude.js';
import { createOpenAIProvider, type OpenAIOptions } from './openai.js';

const EFFORTS = ['low', 'medium', 'high', 'xhigh', 'max'] as const;

/**
 * SN_PROVIDER picks the implementation. Each provider reads its own key from this server's
 * environment (Claude: ANTHROPIC_API_KEY); nothing secret ever goes to the app.
 */
const providers: Record<string, (env: NodeJS.ProcessEnv) => CorrectionProvider> = {
  mock: () => mockProvider,
  openai: (env) => {
    if (!env.OPENAI_API_KEY) throw new Error('SN_PROVIDER=openai needs OPENAI_API_KEY (on the server: deploy/set-secret.sh openai).');
    const effort = (env.SN_OPENAI_EFFORT ?? 'medium') as OpenAIOptions['effort'];
    if (!['low', 'medium', 'high'].includes(effort)) throw new Error('SN_OPENAI_EFFORT must be low, medium or high');
    return createOpenAIProvider({ apiKey: env.OPENAI_API_KEY, model: env.SN_OPENAI_MODEL?.trim() || 'gpt-6.2-sol', effort });
  },
  claude: (env) => {
    if (!env.ANTHROPIC_API_KEY) throw new Error('SN_PROVIDER=claude needs ANTHROPIC_API_KEY (on the server: deploy/set-secret.sh claude).');
    const effort = (env.SN_CLAUDE_EFFORT ?? 'medium') as ClaudeOptions['effort'];
    if (!EFFORTS.includes(effort)) throw new Error(`SN_CLAUDE_EFFORT must be one of ${EFFORTS.join(', ')}`);
    return createClaudeProvider({ model: env.SN_CLAUDE_MODEL?.trim() || 'claude-sonnet-5-5', effort });
  },
};

export function getProvider(id: string, env = process.env): CorrectionProvider {
  const make = providers[id];
  if (!make) throw new Error(`Unknown SN_PROVIDER "${id}". Known: ${Object.keys(providers).join(', ')}`);
  return make(env);
}
