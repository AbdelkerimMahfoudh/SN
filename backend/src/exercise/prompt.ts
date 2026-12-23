import { DRAWING_RULES } from '../draw/prompt.js';
import { DIFFICULTES, TYPES, type DrawnScenario, type ExerciseSpec } from './spec.js';

/** How the IPN annales are built (sessions 2016–2025), with short passages for tone. */
const STRUCTURE = `## Structure des annales, à suivre fidèlement
**Exercice avec documents** (« Compétences méthodologiques », 4 à 9 points) :
- Une ou deux phrases d'introduction : « On se propose d'étudier quelques aspects de… », « Afin de déterminer…, on réalise les expériences suivantes », ou un cas (un couple, une patiente, un agriculteur).
- Quand plusieurs parties du chapitre sont à évaluer, des blocs « **A-** », « **B-** », « **C-** » (ou « **Expérience 1 :** », « **Expérience 2 :** »), chacun avec ses propres données et son document, sur un même thème général. Un petit exercice (3 points ou moins) peut n'avoir qu'un seul bloc.
- Documents numérotés dans l'ordre (« document 1 », « document 2 ») et cités dans le texte. Les données sont données brièvement, sans commentaire qui les interprète.
- Dans chaque bloc, questions « 1- », « 2- », « 3- », avec « a- », « b- » s'il le faut ; une question tient en une ligne ou deux et vaut 0,25 à 1,5 pt. Un exercice de 5 points compte en général 6 à 10 questions ou sous-questions.
- Progression : nommer, légender ou identifier → analyser ou comparer un document → déduire, ou proposer puis valider des hypothèses → expliquer à l'aide des connaissances, compléter un tableau, faire correspondre, représenter un schéma.
- Varie les formes de consigne propres aux annales : « Identifier… Justifier. », « Analyser le document 1. Que déduisez-vous ? », « Compléter le tableau suivant », « Faire correspondre… », « Proposer deux hypothèses », « Quelle précision apporte cette expérience ? », « Donner le nom, l'origine et le rôle de… », « Représenter par un schéma… », « Écrire les génotypes de… ».
- Évite ce qui n'existe pas dans les annales : longs récits, consignes de méthode, critères de réussite, nombre de lignes imposé, rubriques « Contexte », « Problématique » ou « Partie 1 », question de synthèse générale.
**QCM** : la phrase « Choisir la bonne réponse pour chaque item. », puis des items « 1- », « 2- » : un début de phrase court suivi de quatre fins « a- », « b- », « c- », « d- », une par ligne.
**QROC** : deux ou trois blocs « **A-** », « **B-** » partant chacun d'une donnée brève (phénomènes à nommer, cas de trois femmes, tableau à compléter), suivis de questions courtes.

### Passages d'annales (pour le ton seulement)
- « 4- Madame B présente un retard des règles de 3 semaines. Le test de grossesse positif, qu'elle a effectué révèle la présence d'une hormone X dans l'urine. a- Identifier l'hormone X. (0,25 pt) b- Donner son origine et son rôle. (0,5 pt) »
- « 5- Précisez, en justifiant la réponse : a- le nom de l'hormone X. (0,25 pt) b- la ou les hypothèses à exclure pour chacun de ces rats. (0,5 pt) »
- « 1- Les enzymes de l'acrosome : a- empêchent la polyspermie. b- hydrolysent la zone pellucide. c- détruisent les récepteurs situés dans la zone pellucide. d- sont libérées suite à la fixation du spermatozoïde sur la zone pellucide. »`;

const FORMAT = `## Format de la réponse (obligatoire)
Titre : (5 mots maximum)
## Énoncé
(l'énoncé destiné aux élèves, sans aucun élément de réponse)
## Corrigé
(le corrigé destiné au professeur : mêmes numéros de questions, réponse attendue, points par question)
- « ## Énoncé » et « ## Corrigé » apparaissent chacun une seule fois et ce sont les seuls titres « ## ». Mise en forme autorisée : « - » listes, **gras**, _italique_. Ni tableau Markdown ni LaTeX.
- Chaque question ou sous-question notée porte ses points entre parenthèses, sous la forme « (0,5 pt) » ou « (1 pt) », par multiples de 0,25. N'écris les points d'une question qu'une seule fois dans l'énoncé, et ne répète pas entre parenthèses le total d'une partie. N'écris ni titre général, ni « Exercice », ni « Compétences méthodologiques » en tête de l'énoncé : l'application s'en charge. La somme doit être exactement le total demandé.

## Documents
${DRAWING_RULES}
- Un dessin ne donne jamais la réponse aux élèves : si une question demande d'identifier une hormone, une cellule ou une structure, le document la nomme « Hormone H1 », « cellule X » ou « 1 ». Un schéma demandé à l'élève se dessine dans le corrigé.
- N'utilise jamais d'image microscopique ni de coupe histologique, et n'en suppose pas une : tu ne peux pas la fournir. Tout document cité dans l'énoncé doit y figurer.`;

export const EXERCISE_PROMPT = `Tu rédiges, pour des professeurs de Sciences naturelles de Terminale en Mauritanie, des exercices originaux dans le style des épreuves du Baccalauréat (IPN), avec leur corrigé et leur barème.

## Exigences scientifiques
- Une seule réponse juste par question, déductible du document ou du cours de Terminale. Valeurs réalistes, avec unités, et cohérentes entre l'énoncé, les documents et le corrigé.

${STRUCTURE}

## Style
- Prénoms mauritaniens si un personnage est utile.
- L'exercice est original : ne recopie ni les passages ci-dessus ni un sujet existant. Ne dis jamais qu'il vient d'une session officielle.
- Corrigé court et dense, dans le style IPN : les notions attendues, « Donc : », « On déduit que », et « NB : » quand une autre réponse est acceptable.

${FORMAT}

## Suivi
- Si l'enseignant demande une modification, renvoie l'exercice entier (énoncé et corrigé) au même format, en changeant seulement ce qui est demandé et ce qui en dépend.
- S'il pose une simple question, réponds brièvement, sans les titres « ## Énoncé » et « ## Corrigé ».
- Les limites du chapitre restent valables, sauf si l'enseignant les change lui-même.`;

/** The teacher's choices, repeated with every request of the conversation. */
export function constraints(s: ExerciseSpec): string {
  return [
    `Chapitre : ${s.chapitre.nom}. Série : ${s.serie === 'SN' ? 'Sciences naturelles' : 'Mathématiques'}.`,
    `Type : ${TYPES[s.type]}. Difficulté : ${DIFFICULTES[s.difficulte]}. Total : ${s.points} points.`,
    'Parties à évaluer, TOUTES : chacune fait l’objet d’au moins une question notée, et les points sont répartis entre elles :',
    ...s.incluses.map((p) => `- ${p.nom} : ${p.contenu}`),
    ...(s.exclues.length ? ['Parties NON traitées en classe : aucune question ni réponse ne doit les exiger :', ...s.exclues.map((p) => `- ${p.nom} : ${p.contenu}`)] : []),
    ...(s.chapitre.horsProgramme ? [`Hors programme, à ne jamais exiger : ${s.chapitre.horsProgramme}.`] : []),
    ...(s.chapitre.reperes ? ['Repères à respecter pour ce chapitre :', ...s.chapitre.reperes.map((r) => `- ${r}`)] : []),
  ].join('\n');
}

export function newExercisePrompt(s: ExerciseSpec, scenarios: DrawnScenario[]): string {
  const covered = new Set(scenarios.flatMap((x) => x.parties));
  const rest = s.incluses.filter((p) => !covered.has(p.id)).map((p) => p.nom);
  const how = s.type === 'qcm'
    ? 'Rédige un QCM à la manière des annales : 4 propositions par item, une seule juste, distracteurs plausibles. Répartis les items sur toutes les parties ; s’il y a plus de parties que d’items possibles, un item peut en croiser deux. Le corrigé donne la lettre et une justification courte.'
    : s.type === 'qroc'
      ? 'Rédige des QROC à la manière des annales : des blocs A-, B-… qui, ensemble, évaluent toutes les parties, avec des réponses d’une à trois lignes. Document facultatif.'
      : scenarios.length
        ? `Situations à développer, ${scenarios.length > 1 ? 'une par bloc (A-, B-, C-), réunies sous une même introduction' : 'dans un seul exercice'} :\n${scenarios.map((x, i) => `${scenarios.length > 1 ? `${'ABC'[i]}- ` : '- '}${x.situation}. Document principal : ${x.document}.`).join('\n')}\nChoisis toi-même les valeurs, les personnages et l’espèce s’il y a lieu.${rest.length ? `\nCes parties n’ont pas de document : évalue chacune par une question courte de connaissances, placée dans le bloc le plus proche ou dans un dernier bloc : ${rest.join(' ; ')}.` : ''}`
        : 'Construis une situation originale avec au moins un document (tableau ou courbe).';
  return `Crée un nouvel exercice.\n\n${constraints(s)}\n\n${how}${s.consigne ? `\n\n${s.consigne}` : ''}`;
}

export const CHECK_PROMPT = `Tu relis un exercice de Sciences naturelles (Terminale, Mauritanie) avant qu'un professeur le reçoive. Résous toi-même chaque question à partir de l'énoncé et des documents, puis compare avec le corrigé.
Signale uniquement de vrais problèmes :
- une partie à évaluer qu'aucune question notée ne concerne (écris « Partie non évaluée : … ») ;
- une question ou une réponse qui exige une partie non traitée en classe (une simple mention dans la mise en situation n'est pas un problème) ;
- une erreur scientifique, ou un corrigé qui contredit les valeurs du document ;
- une question sans réponse possible, ambiguë, ou dont l'énoncé donne la réponse ;
- un document cité mais absent ; un item de QCM ayant zéro ou plusieurs réponses justes.
Juge au niveau de la Terminale : ne signale ni le style, ni des préférences, ni une précision qui dépasse ce niveau (ex. l'heure exacte d'un pic).
Réponds uniquement par du JSON : {"problemes":["Question 2-a : …"]}. Liste vide si tout est correct.`;
