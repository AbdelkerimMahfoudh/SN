import { existsSync, readFileSync } from 'node:fs';

/** Same rule as the server: provider keys come from NAME_FILE when the variable itself isn't set. */
export function loadKeyFiles(env = process.env) {
  for (const name of ['OPENAI_API_KEY', 'ANTHROPIC_API_KEY']) {
    const file = env[`${name}_FILE`];
    if (file && !env[name] && existsSync(file)) env[name] = readFileSync(file, 'utf8').trim();
  }
}
