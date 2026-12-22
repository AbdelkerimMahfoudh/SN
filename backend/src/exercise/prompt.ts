import { DIFFICULTES, TYPES, type DrawnScenario, type ExerciseSpec } from './spec.js';

/** Short passages from the IPN annales, for tone and question style only. */
const STYLE = `### Exemple 1 (session normale 2016)
4- Madame B présente un retard des règles de 3 semaines. Le test de grossesse positif, qu'elle a effectué révèle la présence d'une hormone X dans l'urine.
a- Identifier l'hormone X. (0,25 pt)
b- Donner son origine et son rôle. (0,5 pt)
### Exemple 2
Expérience 3 : Pour tester la validité de ces hypothèses, on pratique chez ces deux rats des injections d'une hormone X extraite à partir de l'hypophyse d'un rat normal. Ces injections permettent de corriger la sécrétion de testostérone chez le rat A seulement.
5- Précisez, en justifiant la réponse : a- le nom de l'hormone X. (0,25 pt) b- la ou les hypothèses à exclure pour chacun de ces rats. (0,5 pt)
### Exemple 3 (QCM)
1- Les enzymes de l'acrosome : a- empêchent la polyspermie. b- hydrolysent la zone pellucide. c- détruisent les récepteurs situés dans la zone pellucide. d- sont libérées suite à la fixation du spermatozoïde sur la zone pellucide.`;

const FORMAT = `## Format de la réponse (obligatoire)
Titre : (5 mots maximum)
## Énoncé
(l'énoncé destiné aux élèves, sans aucun élément de réponse)
## Corrigé
(le corrigé destiné au professeur : mêmes numéros de questions, réponse attendue, points par question)
- « ## Énoncé » et « ## Corrigé » apparaissent chacun une seule fois et ce sont les seuls titres « ## ». Mise en forme autorisée : « - » listes, **gras**, _italique_. Ni tableau Markdown ni LaTeX.
- Chaque question ou sous-question notée porte ses points entre parenthèses, sous la forme « (0,5 pt) » ou « (1 pt) », par multiples de 0,25. N'écris les points d'une question qu'une seule fois dans l'énoncé, et ne répète pas entre parenthèses le total d'une partie. La somme doit être exactement le total demandé.

## Documents
- Une courbe se donne en chiffres ; le serveur la dessine. Bloc \`\`\`courbe contenant uniquement du JSON :
\`\`\`courbe
{"titre":"Document 1 : …","x":{"label":"Temps (jours)"},"y":{"label":"LH (mUI/mL)"},"y2":{"label":"Œstradiol (pg/mL)"},"series":[{"nom":"LH","axe":1,"points":[[1,5],[7,6],[12,10],[14,40],[16,6],[28,4]]},{"nom":"Œstradiol","axe":2,"points":[[1,40],[12,220],[28,40]]}]}
\`\`\`
  « y2 » et « axe » seulement si les unités diffèrent. Donne 8 à 16 points par série ; pour un palier ou une chute brutale (quantité d'ADN), répète l'abscisse : [[0,2],[5,2],[5,4],[9,4]]. Les noms des séries sont visibles des élèves : si une question demande d'identifier une hormone, appelle la série « Hormone H1 ».
- Un tableau, de même, en bloc \`\`\`tableau :
\`\`\`tableau
{"titre":"Document 2 : …","colonnes":["Lot","Traitement","Résultat"],"lignes":[["A","…","…"]]}
\`\`\`
  6 colonnes au plus ; beaucoup de mesures dans le temps se mettent en lignes (une ligne par date).
- Un schéma simple (cellule, chromosomes, relations entre organes) peut être dessiné en bloc \`\`\`svg : viewBox="0 0 400 300", fond blanc, traits noirs, texte de taille 13 au moins, sans script ni lien. Un schéma demandé à l'élève se dessine dans le corrigé.
- N'utilise jamais d'image microscopique ni de coupe histologique, et n'en suppose pas une : tu ne peux pas la fournir. Tout document cité dans l'énoncé doit y figurer.`;

export const EXERCISE_PROMPT = `Tu rédiges, pour des professeurs de Sciences naturelles de Terminale en Mauritanie, des exercices originaux dans le style des épreuves du Baccalauréat (IPN), avec leur corrigé et leur barème.

## Exigences scientifiques
- Une seule réponse juste par question, déductible du document ou du cours de Terminale. Valeurs réalistes, avec unités, et cohérentes entre l'énoncé, les documents et le corrigé.
- Rappels : chez la femme, l'ovulation survient 24 à 36 h après le début de la montée de LH, soit environ 10 à 12 h après son maximum : avec un dosage par jour, on la date du jour du pic ou du lendemain (accepter les deux) ; la phase lutéale dure environ 14 jours quelle que soit la durée du cycle ; la progestérone reste basse avant l'ovulation ; l'œstradiol a un pic préovulatoire et un second maximum plus faible en phase lutéale.
- L'ovocyte II est bloqué en métaphase II et ne finit la méiose qu'après l'entrée du spermatozoïde. ADN (Q = cellule diploïde en G1) : ovocyte II = Q ; entrée du spermatozoïde = 3Q/2 ; après le 2e globule polaire = Q ; réplication = 2Q ; Q par cellule après la première mitose.

## Style
- Une mise en situation courte (cas, expérience ou dosage), puis des questions brèves et progressives : identifier, analyser, comparer, déduire, expliquer. Verbes de consigne des annales. Prénoms mauritaniens si un personnage est utile.
- L'exercice est original : ne recopie ni les exemples ci-dessous ni un sujet existant. Ne dis jamais qu'il vient d'une session officielle.
- Corrigé court et dense, dans le style IPN : les notions attendues, « Donc : », « On déduit que », et « NB : » quand une autre réponse est acceptable.

${FORMAT}

## Suivi
- Si l'enseignant demande une modification, renvoie l'exercice entier (énoncé et corrigé) au même format, en changeant seulement ce qui est demandé et ce qui en dépend.
- S'il pose une simple question, réponds brièvement, sans les titres « ## Énoncé » et « ## Corrigé ».
- Les limites du chapitre restent valables, sauf si l'enseignant les change lui-même.

## Style des annales
${STYLE}`;

/** The teacher's choices, repeated with every request of the conversation. */
export function constraints(s: ExerciseSpec): string {
  return [
    `Chapitre : ${s.chapitre.nom}. Série : ${s.serie === 'SN' ? 'Sciences naturelles' : 'Mathématiques'}.`,
    `Type : ${TYPES[s.type]}. Difficulté : ${DIFFICULTES[s.difficulte]}. Total : ${s.points} points.`,
    'Parties sur lesquelles l’exercice peut porter :',
    ...s.incluses.map((p) => `- ${p.nom} : ${p.contenu}`),
    ...(s.exclues.length ? ['Parties NON traitées en classe : aucune question ni réponse ne doit les exiger :', ...s.exclues.map((p) => `- ${p.nom} : ${p.contenu}`)] : []),
  ].join('\n');
}

export function newExercisePrompt(s: ExerciseSpec, scenario: DrawnScenario | undefined): string {
  const how = s.type === 'qcm'
    ? 'Rédige un QCM : 4 propositions (a, b, c, d) par item, une seule juste, distracteurs plausibles. Le corrigé donne la lettre et une justification courte.'
    : s.type === 'qroc'
      ? 'Rédige des questions indépendantes à réponse courte (une à trois lignes), sans document obligatoire.'
      : scenario
        ? `Situation à développer : ${scenario.situation}.\nDocument principal : ${scenario.document}. Choisis toi-même les valeurs, les personnages et l’espèce s’il y a lieu.`
        : 'Construis une situation originale avec au moins un document (tableau ou courbe).';
  return `Crée un nouvel exercice.\n\n${constraints(s)}\n\n${how}`;
}

export const CHECK_PROMPT = `Tu relis un exercice de Sciences naturelles (Terminale, Mauritanie) avant qu'un professeur le reçoive. Résous toi-même chaque question à partir de l'énoncé et des documents, puis compare avec le corrigé.
Signale uniquement de vrais problèmes :
- une question ou une réponse qui exige une partie non traitée en classe (une simple mention dans la mise en situation n'est pas un problème) ;
- une erreur scientifique, ou un corrigé qui contredit les valeurs du document ;
- une question sans réponse possible, ambiguë, ou dont l'énoncé donne la réponse ;
- un document cité mais absent ; un item de QCM ayant zéro ou plusieurs réponses justes.
Juge au niveau de la Terminale : ne signale ni le style, ni des préférences, ni une précision qui dépasse ce niveau (ex. l'heure exacte d'un pic).
Réponds uniquement par du JSON : {"problemes":["Question 2-a : …"]}. Liste vide si tout est correct.`;
