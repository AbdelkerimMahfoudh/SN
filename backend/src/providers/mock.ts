import type { CorrectionProvider } from './types.js';

export const mockProvider: CorrectionProvider = {
  id: 'mock',
  isMock: true,
  async correct(input) {
    const pages = input.files.length;
    const pdfs = input.files.filter((f) => f.mime === 'application/pdf').length;
    const lines = [
      '> Correction fictive (serveur SN, aucun modèle connecté). Ne pas utiliser pour noter.',
      '',
      '## Proposition de correction',
      `**Demande :** ${input.prompt.trim() || '(aucune consigne écrite)'}`,
      `- Pièces reçues par le serveur : ${pages} (dont ${pdfs} PDF).`,
      `- Tours précédents dans la conversation : ${input.history.length}.`,
      '- Le modèle choisi rédigera ici la correction structurée et le barème.',
    ];
    return { text: lines.join('\n'), title: input.history.length ? undefined : 'Exercice (serveur de test)' };
  },
};
