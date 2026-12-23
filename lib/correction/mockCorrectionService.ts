import type { CorrectionRequest, CorrectionResult, CorrectionService } from './types';

const BANNER = '> Correction fictive (maquette) — aucun modèle d’IA n’est connecté. Ne pas utiliser pour noter.';

const GENETIQUE = `## Exercice — Génétique (dihybridisme)
**1. Analyse du premier croisement**
- La F1 est homogène : les parents sont de lignée pure (1re loi de Mendel).
- Le phénotype de la F1 indique les allèles dominants : **L** (ailes longues) et **N** (corps normal).

**2. Analyse du croisement test**
- Quatre phénotypes en proportions inégales : les gènes sont **liés**.
- Phénotypes recombinés : (90 + 85) / 1000 = **17,5 %**.
- Distance entre les deux gènes : **17,5 cM**.

**3. Barème indicatif**
- Interprétation de la F1 : 1 pt
- Mise en évidence de la liaison : 1,5 pt
- Calcul du taux de recombinaison : 1,5 pt`;

const IMMUNO = `## Exercice — Immunologie
**1. Identification**
- Les cellules X sont des **lymphocytes T cytotoxiques (LTc)**.
- Elles reconnaissent le complexe **CMH I – peptide viral** grâce à leur TCR.

**2. Interprétation du document**
- Sans LT4, la prolifération des LT8 est faible : les **interleukines (IL-2)** sont nécessaires.
- La réponse est donc **à médiation cellulaire** et coopérative.

**3. Barème indicatif**
- Identification : 1 pt
- Rôle des LT4 : 1,5 pt
- Conclusion : 1 pt`;

const GENERIQUE = `## Proposition de correction
**1. Lecture de l’énoncé**
- Identifier les données du document et la question posée.

**2. Réponse attendue**
- Exploitation rigoureuse des résultats (valeurs, unités, comparaisons).
- Raisonnement : constat → interprétation → conclusion.

**3. Barème indicatif**
- Exploitation du document : 2 pts
- Raisonnement scientifique : 2 pts
- Qualité de la rédaction : 1 pt`;

function pick(text: string) {
  const t = text.toLowerCase();
  if (/(g[ée]n[ée]t|croisement|all[èe]le|mendel|recombin)/.test(t)) return { body: GENETIQUE, title: 'Génétique — dihybridisme' };
  if (/(immun|lymphocyte|anticorps|antig[èe]ne|cmh)/.test(t)) return { body: IMMUNO, title: 'Immunologie — réponse cellulaire' };
  return { body: GENERIQUE, title: undefined };
}

function wait(ms: number, signal?: AbortSignal) {
  return new Promise<void>((resolve, reject) => {
    const t = setTimeout(resolve, ms);
    signal?.addEventListener('abort', () => {
      clearTimeout(t);
      reject(new Error('annulé'));
    });
  });
}

const needsServer = async (): Promise<never> => { throw new Error('La notation des copies nécessite le serveur SN.'); };

export const mockCorrectionService: CorrectionService = {
  analyserDevoir: needsServer,
  resumeAnalyse: needsServer,
  noterCopie: needsServer,
  resumeCopie: needsServer,
  async getCatalogue() {
    throw new Error('La création d’exercices nécessite le serveur SN.');
  },
  async resume() {
    throw new Error('Demande interrompue.');
  },
  async requestCorrection(req: CorrectionRequest, _onProgress?: unknown, signal?: AbortSignal): Promise<CorrectionResult> {
    await wait(1200 + Math.random() * 800, signal);
    const pages = req.attachments.length;
    const pagesNote = pages ? `\n\n_${pages} pièce${pages > 1 ? 's' : ''} jointe${pages > 1 ? 's' : ''} reçue${pages > 1 ? 's' : ''} (non analysée${pages > 1 ? 's' : ''} dans la maquette)._` : '';

    if (req.history.length > 0) {
      return {
        isMock: true,
        text: `${BANNER}\n\n## Réponse à votre demande\n« ${req.prompt.trim() || 'Pages supplémentaires'} »\n- Dans la version finale, le modèle ajustera la correction précédente selon cette consigne.\n- Exemple : détailler la question 2 et préciser les unités attendues.${pagesNote}`,
      };
    }
    const { body, title } = pick(req.prompt);
    return { isMock: true, title, text: `${BANNER}\n\n${body}${pagesNote}` };
  },
};
