import type { CorrectionProvider } from './types.js';

const MOCK_EXERCISE = `Titre : Exercice fictif
## Énoncé
_Exercice fictif du serveur de test._
\`\`\`courbe
{"titre":"Document 1 : dosages au cours d'un cycle","x":{"label":"Temps (jours)"},"y":{"label":"LH (mUI/mL)"},"series":[{"nom":"LH","points":[[1,5],[13,8],[14,40],[16,6],[28,4]]}]}
\`\`\`
1- Datez l'ovulation. (2 pts)
2- Justifiez. (2 pts)
## Corrigé
1- Vers J15. (2 pts)
2- Elle suit le pic de LH. (2 pts)`;

export const mockProvider: CorrectionProvider = {
  id: 'mock',
  isMock: true,
  async correct(input, _signal, onText) {
    if (input.task === 'controle') return { text: '{"problemes":[]}' };
    if (input.task === 'analyse') return { text: JSON.stringify({ titre: 'Devoir fictif', alertes: [], questions: [{ partie: 'Exercice 1', numero: '1-', question: 'Q1', attendu: 'R1', points: 8 }, { partie: 'Exercice 2', numero: '1-', question: 'Q2', attendu: 'R2', points: 12 }] }) };
    if (input.task === 'notation') return { text: JSON.stringify({ nom: 'Élève fictif', remarque: '', notes: [...input.prompt.matchAll(/"id": "([^"]+)"/g)].map((m) => ({ id: m[1], reponse: 'fictive', justification: 'fictive', points: 1 })) }) };
    if (input.task === 'exercice') { onText?.(MOCK_EXERCISE); return { text: MOCK_EXERCISE }; }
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
    onText?.(lines.join('\n'));
    return { text: lines.join('\n'), title: input.history.length ? undefined : 'Exercice (serveur de test)' };
  },
};
