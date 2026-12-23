import type { Chapitre, Serie } from './catalogue.js';

/**
 * Chapters other than reproduction. Parts follow the IPN 7e année textbooks (2026, séries C and D/SN); situations follow
 * the topics of the annales. A teacher must still check them against the programme in force.
 */
const TOUTES: Serie[] = ['SN', 'M'];
const SN: Serie[] = ['SN'];
const M: Serie[] = ['M'];

export const genetique: Chapitre = {
  id: 'genetique',
  nom: 'Génétique',
  horsProgramme: 'le calcul des risques en génétique humaine',
  reperes: [
    'Effectifs réalistes : proches des proportions théoriques sans être exactement égaux ; chaque proportion du corrigé se retrouve à partir des effectifs.',
    'Drosophile : pas de crossing-over chez le mâle ; femelle XX, mâle XY. Notation des génotypes : AB//ab, XA//Xa, XA//Y ; phénotypes [AB]. Les symboles des allèles sont donnés en NB dans l’énoncé.',
    'Test-cross : % de recombinaison = recombinés / total ; 1 % = 1 cM.',
    'Arbre généalogique : vérifier chaque couple avant d’écrire l’énoncé ; un seul mode de transmission doit rester possible quand toutes les données (arbre et analyse d’ADN) sont utilisées.',
  ],
  parties: [
    { id: 'bases', nom: 'Méiose et brassages', contenu: 'chromosomes, gène, allèle, méiose, brassages interchromosomique et intrachromosomique, crossing-over', series: TOUTES },
    { id: 'mono', nom: 'Monohybridisme autosomal', contenu: 'dominance, codominance, races pures, F1, F2, test-cross, gène létal', series: TOUTES },
    { id: 'mono_x', nom: 'Hérédité liée au sexe (un gène)', contenu: 'gène porté par X, croisements réciproques, résultats différents selon le sexe', series: TOUTES },
    { id: 'di_indep', nom: 'Dihybridisme : gènes indépendants', contenu: 'deux gènes sur deux paires d’autosomes, 9/3/3/1, test-cross 1/1/1/1', series: TOUTES },
    { id: 'di_lies', nom: 'Dihybridisme : gènes liés et carte factorielle', contenu: 'liaison totale ou partielle, recombinaison, distance en cM, carte factorielle', series: TOUTES },
    { id: 'di_x', nom: 'Dihybridisme et chromosome X', contenu: 'deux gènes portés par X, ou un gène autosomal et un gène porté par X', series: TOUTES },
    { id: 'humaine', nom: 'Génétique humaine', contenu: 'arbres généalogiques, discussion des modes de transmission, analyse de l’ADN des allèles, génotypes', series: TOUTES },
    { id: 'anomalies', nom: 'Anomalies chromosomiques', contenu: 'caryotypes, trisomie 21, syndromes de Turner et de Klinefelter, non-disjonction, translocation, délétion', series: TOUTES },
  ],
  scenarios: [
    { id: 'meiose-schemas', parties: ['bases'], situation: 'cellules en division d’un animal à 2n = 4 ou 6 observées à différents stades de la méiose, à identifier et à classer', documents: ['cellules (bloc « cellules ») désignées par des lettres'] },
    { id: 'mono-f2', parties: ['mono'], situation: 'croisement de deux races pures d’une plante ou d’un petit mammifère pour un caractère, puis F2 et croisement de contrôle', documents: ['tableau des croisements et effectifs'] },
    { id: 'codominance', parties: ['mono'], situation: 'caractère à phénotype intermédiaire chez une plante ou un animal d’élevage et choix du croisement par un éleveur ou un agriculteur', documents: ['tableau des croisements et effectifs'] },
    { id: 'letal', parties: ['mono'], situation: 'croisements entre hétérozygotes dont la descendance s’écarte de 3/4–1/4 à cause d’un allèle létal', documents: ['tableau des croisements et effectifs'] },
    { id: 'croisements-reciproques', parties: ['mono_x'], situation: 'deux croisements réciproques de drosophiles de race pure donnant des F1 différentes', documents: ['tableau des croisements et effectifs par sexe'] },
    { id: 'dihybride-indep', parties: ['di_indep'], situation: 'deux caractères chez une plante cultivée : F1 homogène puis F2 ou test-cross', documents: ['tableau des phénotypes et effectifs'] },
    { id: 'indep-ou-lies', parties: ['di_indep', 'di_lies'], situation: 'deux test-cross portant sur deux couples de caractères, l’un à gènes indépendants, l’autre à gènes liés', documents: ['tableau des effectifs des deux croisements'] },
    { id: 'brassages-croisement', parties: ['bases', 'di_lies'], situation: 'femelle de drosophile F1 croisée avec un mâle double récessif ; origine des phénotypes recombinés à expliquer par un schéma', documents: ['tableau des phénotypes et effectifs'] },
    { id: 'carte-trois-genes', parties: ['di_lies'], situation: 'distances entre trois gènes liés pris deux à deux, à placer sur une carte factorielle', documents: ['tableau des pourcentages de recombinaison'] },
    { id: 'di-auto-et-x', parties: ['mono_x', 'di_x'], situation: 'drosophiles différant par deux caractères dont un seul est lié au sexe', documents: ['tableau des effectifs par sexe et phénotype'] },
    { id: 'di-deux-x', parties: ['di_x'], situation: 'deux gènes portés par le chromosome X de la drosophile : F1 et F2 obtenues', documents: ['tableau des effectifs par sexe et phénotype'] },
    { id: 'pedigree-adn', parties: ['humaine'], situation: 'famille dont certains membres sont atteints d’une maladie héréditaire : hypothèses à discuter puis analyse des allèles A1 et A2', documents: ['arbre généalogique, puis tableau des allèles de quelques individus'] },
    { id: 'pedigree-anomalie', parties: ['humaine', 'anomalies'], situation: 'famille où un enfant présente un phénotype inattendu, expliqué par une anomalie du nombre de chromosomes', documents: ['arbre généalogique, puis résultat du caryotype en tableau'] },
    { id: 'caryotypes', parties: ['anomalies'], situation: 'résultats de caryotypes de plusieurs individus, normaux ou non, et origine de l’anomalie pendant la méiose', documents: ['tableau (nombre d’autosomes, chromosomes sexuels, observation)'] },
  ],
};

export const nerveux: Chapitre = {
  id: 'nerveux',
  nom: 'Physiologie nerveuse',
  reperes: [
    'Ordres de grandeur : potentiel de repos −70 mV, seuil vers −50 mV, sommet du PA vers +30 mV, durée 1 à 2 ms ; PPSE = dépolarisation, PPSI = hyperpolarisation.',
    'Une fibre obéit à la loi du tout ou rien ; un nerf donne une réponse d’amplitude croissante (recrutement) jusqu’à un maximum. Dépolarisation : entrée de Na+ ; repolarisation et hyperpolarisation : sortie de K+.',
    'Un PA naît au cône axonique si la somme des PPS atteint le seuil : les valeurs de l’énoncé doivent être additionnables et cohérentes.',
  ],
  parties: [
    { id: 'organisation', nom: 'Organisation du tissu nerveux', contenu: 'neurone, substance grise et blanche, moelle épinière, racines, nerf, fibres myélinisées et amyélinisées, dégénérescence', series: TOUTES },
    { id: 'excitabilite', nom: 'Excitabilité', contenu: 'intensité et durée de stimulation, rhéobase, chronaxie, seuil, période réfractaire', series: TOUTES },
    { id: 'repos_pa', nom: 'Potentiel de repos et potentiel d’action', contenu: 'potentiel de repos, PA monophasique et diphasique, phases, canaux et mouvements ioniques, pompe Na+/K+, loi du tout ou rien', series: TOUTES },
    { id: 'nerf', nom: 'Réponse du nerf', contenu: 'potentiel global, recrutement des fibres, potentiel complexe', series: TOUTES },
    { id: 'conduction', nom: 'Conduction de l’influx', contenu: 'propagation, conduction saltatoire, vitesse selon le diamètre, la myéline et la température', series: TOUTES },
    { id: 'recepteur', nom: 'Potentiel de récepteur', contenu: 'récepteurs sensoriels, transduction, codage en fréquence du message nerveux', series: TOUTES },
    { id: 'synapse', nom: 'Transmission synaptique', contenu: 'synapses excitatrices et inhibitrices, neurotransmetteurs, étapes de la transmission, délai synaptique, PPSE et PPSI', series: TOUTES },
    { id: 'integration', nom: 'Intégration nerveuse', contenu: 'sommation spatiale et temporelle, rôle du neurone postsynaptique', series: TOUTES },
    { id: 'jonction', nom: 'Jonction neuro-musculaire', contenu: 'plaque motrice, acétylcholine, acétylcholinestérase, curare, potentiel de plaque motrice', series: TOUTES },
    { id: 'reflexe', nom: 'Réflexe inné', contenu: 'réflexe myotatique et réflexe de flexion, arc réflexe, fuseau neuromusculaire, innervation réciproque, grenouille spinale', series: SN },
    { id: 'psychotropes', nom: 'Substances psychotropes', contenu: 'action de la morphine, de la cocaïne, des amphétamines et d’autres substances sur les synapses', series: TOUTES },
  ],
  scenarios: [
    { id: 'sections-nerf', parties: ['organisation'], situation: 'sections de racines d’un nerf rachidien, effets sur la sensibilité et la motricité et dégénérescence des fibres', documents: ['tableau des sections et des résultats'] },
    { id: 'intensite-duree', parties: ['excitabilite'], situation: 'recherche des intensités efficaces pour différentes durées de stimulation d’un nerf', documents: ['courbe intensité-durée', 'tableau de mesures'] },
    { id: 'pa-ionique', parties: ['repos_pa'], situation: 'enregistrement sur un axone géant dans une eau de mer normale puis appauvrie en Na+', documents: ['courbe des deux enregistrements en mV'] },
    { id: 'pa-conductances', parties: ['repos_pa'], situation: 'potentiel d’action et conductances au Na+ et au K+, avec ou sans une toxine', documents: ['courbe', 'tableau'] },
    { id: 'fibre-et-nerf', parties: ['repos_pa', 'nerf'], situation: 'stimulations d’intensité croissante appliquées à une fibre isolée puis à un nerf', documents: ['tableau des amplitudes', 'courbe de l’amplitude en fonction de l’intensité'] },
    { id: 'vitesse', parties: ['conduction'], situation: 'mesure de la vitesse de conduction à partir des temps de latence à deux distances, pour des fibres différentes', documents: ['tableau (diamètre, myéline, distances, temps)'] },
    { id: 'latences-nerf', parties: ['nerf', 'conduction'], situation: 'potentiel global d’un nerf à plusieurs bosses enregistré loin du point de stimulation', documents: ['courbe de l’enregistrement'] },
    { id: 'etirement-recepteur', parties: ['recepteur'], situation: 'étirements croissants d’un muscle ou pressions croissantes sur un corpuscule : potentiel de récepteur et fréquence des PA', documents: ['tableau', 'courbe'] },
    { id: 'ppse-ppsi', parties: ['synapse', 'integration'], situation: 'stimulations isolées puis simultanées de trois terminaisons présynaptiques sur un même neurone', documents: ['tableau des ddp enregistrées en mV'] },
    { id: 'sommation-temporelle', parties: ['integration'], situation: 'stimulations d’un même axone présynaptique, espacées puis rapprochées', documents: ['courbe de la ddp du neurone postsynaptique'] },
    { id: 'calcium-synapse', parties: ['synapse'], situation: 'dépôt de neurotransmetteur, absence de Ca2+ et blocage des récepteurs au niveau d’une synapse', documents: ['tableau d’expériences et de résultats'] },
    { id: 'curare', parties: ['synapse', 'jonction'], situation: 'stimulation du nerf moteur puis du muscle, avant et après l’action du curare ou d’un anticholinestérasique', documents: ['tableau d’expériences et de résultats'] },
    { id: 'myotatique', parties: ['recepteur', 'reflexe'], situation: 'percussion du tendon d’Achille ou rotulien : enregistrements sur les fibres et les motoneurones des muscles antagonistes', documents: ['tableau des réponses par électrode'] },
    { id: 'grenouille-spinale', parties: ['organisation', 'reflexe'], situation: 'grenouille décérébrée ou à moelle détruite : réponses au pincement et suppression successive des éléments de l’arc réflexe', documents: ['tableau d’expériences et de résultats'] },
    { id: 'morphine', parties: ['synapse', 'psychotropes'], situation: 'effet d’une substance psychotrope sur une synapse : fréquence des PA et quantité de neurotransmetteur', documents: ['tableau', 'courbe'] },
  ],
};

export const spermaphytes: Chapitre = {
  id: 'spermaphytes',
  nom: 'Reproduction des spermaphytes',
  reperes: [
    'Sac embryonnaire : 7 cellules et 8 noyaux (oosphère n, 2 synergides n, 3 antipodes n, cellule centrale à 2 noyaux n). Double fécondation : zygote principal 2n, zygote accessoire (albumen) 3n.',
    'Grain de pollen : deux cellules haploïdes, végétative et reproductrice ; cette dernière donne deux gamètes mâles (spermatozoïdes ou noyaux spermatiques).',
    'Après la fécondation : ovule → graine, ovaire → fruit, zygote principal → embryon (plantule).',
  ],
  parties: [
    { id: 'fleur', nom: 'La fleur', contenu: 'pièces florales, étamines, pistil, fleurs hermaphrodites et unisexuées, diagramme et formule florale', series: SN },
    { id: 'gametes_v', nom: 'Organes reproducteurs et gamètes', contenu: 'anthère, formation du grain de pollen, ovule, formation du sac embryonnaire, méiose et mitoses', series: SN },
    { id: 'fecondation_v', nom: 'Pollinisation et fécondation', contenu: 'autopollinisation, pollinisation croisée, tube pollinique, double fécondation', series: SN },
    { id: 'graine', nom: 'Formation de la graine et du fruit', contenu: 'transformation de l’ovule et de l’ovaire, albumen, cotylédons, réserves, graines albuminées et exalbuminées', series: SN },
    { id: 'germination', nom: 'Germination', contenu: 'conditions internes et externes, étapes, utilisation des réserves, dormance', series: SN },
    { id: 'cycle_v', nom: 'Cycle de développement', contenu: 'phases haploïde et diploïde, sporophyte et gamétophytes, place de la méiose et de la fécondation, cycle chromosomique', series: SN },
  ],
  scenarios: [
    { id: 'fleurs-manipulees', parties: ['fleur', 'fecondation_v'], situation: 'fleurs dont on enlève les étamines, que l’on isole sous un sachet ou que l’on pollinise à la main : présence ou absence de fruits', documents: ['tableau d’expériences et de résultats'] },
    { id: 'pollen-adn', parties: ['gametes_v'], situation: 'quantité d’ADN par noyau, de la cellule mère du pollen au grain de pollen mûr', documents: ['courbe de la quantité d’ADN'] },
    { id: 'sac-embryonnaire', parties: ['gametes_v', 'cycle_v'], situation: 'nombre de chromosomes de différentes cellules d’une plante à fleurs dont le nombre 2n est donné', documents: ['tableau à compléter (cellule, nombre de chromosomes)'] },
    { id: 'tube-pollinique', parties: ['fecondation_v'], situation: 'germination de grains de pollen dans différents milieux ou sur différents stigmates, croissance du tube pollinique', documents: ['tableau', 'courbe de la longueur du tube'] },
    { id: 'dattier', parties: ['fleur', 'fecondation_v', 'graine'], situation: 'pollinisation artificielle du palmier dattier, plante à pieds mâles et femelles, dans une oasis de l’Adrar et récolte obtenue', documents: ['tableau des lots et du nombre de dattes'] },
    { id: 'ovule-graine', parties: ['graine'], situation: 'masse de l’albumen et de l’embryon, ou des cotylédons, pendant la formation de deux types de graines', documents: ['courbe', 'tableau'] },
    { id: 'conditions-germination', parties: ['germination'], situation: 'lots de graines placés dans des conditions différentes d’eau, de température et d’aération', documents: ['tableau des lots et du pourcentage de germination'] },
    { id: 'reserves', parties: ['graine', 'germination'], situation: 'évolution de l’amidon et du glucose dans une graine en germination', documents: ['courbe', 'tableau'] },
    { id: 'cycle-schema', parties: ['cycle_v'], situation: 'cycle de développement d’une plante à fleurs à reconstituer à partir d’étapes données dans le désordre', documents: ['schéma du cycle (bloc « schema ») dont des cases portent des lettres à identifier'] },
  ],
};

export const coeur: Chapitre = {
  id: 'coeur',
  nom: 'Activité cardiaque et pression artérielle',
  reperes: [
    'Au repos : fréquence voisine de 70 battements/min, révolution cardiaque voisine de 0,8 s, pression artérielle voisine de 120/80 mmHg. Débit cardiaque = volume d’éjection systolique × fréquence.',
    'Hausse de pression → barorécepteurs stimulés → plus de PA dans les nerfs de Hering et de Cyon → centre cardiomodérateur activé, centre sympathique inhibé → bradycardie et vasodilatation ; l’inverse pour une chute.',
    'Hypovolémie ou baisse de pression → rénine → angiotensine II → vasoconstriction et aldostérone → réabsorption de Na+ et d’eau ; ADH → réabsorption d’eau.',
    'Le cœur isolé bat à un rythme plus rapide que le cœur au repos car le frein parasympathique (nerf X) disparaît.',
  ],
  parties: [
    { id: 'automatisme', nom: 'Automatisme cardiaque', contenu: 'tissu nodal, nœud sinusal, nœud septal, faisceau de His, propriétés du cœur isolé', series: SN },
    { id: 'revolution', nom: 'Révolution cardiaque', contenu: 'systoles et diastole, pressions, ouverture et fermeture des valvules, bruits du cœur, ECG, débit cardiaque', series: SN },
    { id: 'innervation', nom: 'Innervation du cœur', contenu: 'nerfs parasympathique (X) et sympathique, acétylcholine et noradrénaline, centres bulbaires et médullaires', series: SN },
    { id: 'pression', nom: 'Pression artérielle et ses facteurs', contenu: 'pressions maximale et minimale, débit cardiaque, résistance périphérique, volémie', series: SN },
    { id: 'regulation_nerveuse', nom: 'Régulation nerveuse', contenu: 'barorécepteurs, nerfs de Hering et de Cyon, centres nerveux, correction rapide de la pression', series: SN },
    { id: 'regulation_hormonale', nom: 'Régulation hormonale', contenu: 'adrénaline, système rénine-angiotensine-aldostérone, ADH', series: SN },
  ],
  scenarios: [
    { id: 'coeur-isole', parties: ['automatisme'], situation: 'cœur isolé perfusé, ligatures ou destruction de parties du tissu nodal et rythme obtenu', documents: ['tableau d’expériences et de résultats'] },
    { id: 'pressions-cycle', parties: ['revolution'], situation: 'pressions dans l’oreillette gauche, le ventricule gauche et l’aorte au cours d’une révolution cardiaque', documents: ['courbe des pressions en fonction du temps'] },
    { id: 'greffe-coeur', parties: ['automatisme', 'innervation'], situation: 'fréquence cardiaque au repos et à l’effort chez un sujet normal et un sujet ayant reçu un cœur transplanté', documents: ['tableau'] },
    { id: 'loewi', parties: ['innervation'], situation: 'deux cœurs de grenouille perfusés en série : la stimulation du nerf X du premier agit sur le second', documents: ['tableau', 'courbe de la fréquence des deux cœurs'] },
    { id: 'nerfs-section', parties: ['innervation', 'regulation_nerveuse'], situation: 'sections et stimulations des nerfs X, sympathiques, de Hering et de Cyon chez le chien', documents: ['tableau d’expériences et de résultats'] },
    { id: 'effort', parties: ['revolution', 'pression'], situation: 'volume d’éjection, fréquence et pression chez un sportif et un sédentaire au repos et à l’effort', documents: ['tableau de mesures'] },
    { id: 'sinus-carotidien', parties: ['pression', 'regulation_nerveuse'], situation: 'sinus carotidien isolé et perfusé à des pressions différentes : fréquence des PA du nerf de Hering et pression générale', documents: ['tableau', 'courbe'] },
    { id: 'hemorragie', parties: ['pression', 'regulation_nerveuse', 'regulation_hormonale'], situation: 'hémorragie légère chez un animal : évolution de la pression, de la fréquence cardiaque et des hormones', documents: ['courbe de la pression et de la rénine', 'tableau'] },
    { id: 'artere-renale', parties: ['regulation_hormonale'], situation: 'rétrécissement de l’artère d’un rein ou régime très salé : rénine, angiotensine II, aldostérone et pression', documents: ['tableau', 'courbe'] },
  ],
};

export const immunite: Chapitre = {
  id: 'immunite',
  nom: 'Immunité spécifique',
  horsProgramme: 'l’immunité non spécifique (inflammation, phagocytose comme sujet principal, barrières naturelles)',
  reperes: [
    'RIMH : LB → plasmocytes → anticorps ; RIMC : LT8 → LTC → perforines. Les LT4 activés sécrètent l’IL2 qui amplifie les deux réponses. Le macrophage présente l’antigène.',
    'Réponse secondaire : plus rapide, plus forte, plus durable, spécifique du même antigène. Vaccin : lent, durable, préventif ; sérum : immédiat, passager, curatif.',
    'Le VIH détruit les LT4 : les deux réponses s’effondrent quand leur nombre devient très faible (< 200/mm3).',
  ],
  parties: [
    { id: 'soi', nom: 'Soi et non-soi', contenu: 'CMH ou système HLA, groupes sanguins, antigènes, tolérance, greffes et histocompatibilité', series: SN },
    { id: 'cellules', nom: 'Cellules et organes immunitaires', contenu: 'moelle osseuse, thymus, LB, LT4, LT8, macrophages, acquisition de l’immunocompétence', series: SN },
    { id: 'rimh', nom: 'Réponse à médiation humorale (RIMH)', contenu: 'LB, plasmocytes, structure et rôle des anticorps, complexe immun', series: SN },
    { id: 'rimc', nom: 'Réponse à médiation cellulaire (RIMC)', contenu: 'LT8, LTC, perforines, cellules infectées, cancéreuses ou greffées', series: SN },
    { id: 'cooperation', nom: 'Coopération cellulaire', contenu: 'présentation de l’antigène, LT4, interleukines, sélection et expansion clonales', series: SN },
    { id: 'memoire', nom: 'Mémoire immunitaire', contenu: 'réponses primaire et secondaire, cellules mémoires, spécificité', series: SN },
    { id: 'dysfonctionnements', nom: 'Dysfonctionnements', contenu: 'VIH et SIDA, allergie, maladies auto-immunes, déficits immunitaires', series: SN },
    { id: 'aides', nom: 'Aides à la réponse immunitaire', contenu: 'vaccination, sérothérapie, greffe de moelle osseuse', series: SN },
  ],
  scenarios: [
    { id: 'greffe-peau', parties: ['soi', 'rimc', 'memoire'], situation: 'greffes de peau successives entre souris de lignées A et B, avec transfert de lymphocytes ou de sérum', documents: ['tableau d’expériences et de délais de rejet'] },
    { id: 'groupes', parties: ['soi'], situation: 'détermination des groupes sanguins de plusieurs personnes et transfusions possibles', documents: ['tableau des agglutinations avec les sérums-tests'] },
    { id: 'thymus-moelle', parties: ['cellules'], situation: 'souris thymectomisées et irradiées recevant une greffe de moelle, de thymus ou des deux', documents: ['tableau d’expériences et de résultats'] },
    { id: 'diphterie-lots', parties: ['rimh', 'aides'], situation: 'lots de cobayes recevant une toxine, une anatoxine ou un sérum : survie et spécificité de la protection', documents: ['tableau d’expériences et de résultats'] },
    { id: 'deux-injections', parties: ['rimh', 'memoire'], situation: 'taux d’anticorps après une première puis une seconde injection du même antigène, et d’un autre antigène', documents: ['courbe des taux d’anticorps'] },
    { id: 'chrome', parties: ['rimc'], situation: 'mise en contact de lymphocytes de souris immunisées avec des cellules infectées ou non, de même CMH ou non', documents: ['tableau du pourcentage de cellules détruites'] },
    { id: 'cultures-lymphocytes', parties: ['cellules', 'cooperation'], situation: 'cultures de macrophages, de LB et de LT4 séparés ou réunis en présence d’un antigène : nombre de plasmocytes', documents: ['tableau d’expériences et de résultats'] },
    { id: 'marbrook', parties: ['cooperation', 'rimh'], situation: 'LB et LT4 séparés par une membrane perméable aux molécules : production d’anticorps', documents: ['tableau'] },
    { id: 'vih', parties: ['cooperation', 'dysfonctionnements'], situation: 'suivi d’une personne contaminée par le VIH : LT4, charge virale et anticorps anti-VIH', documents: ['courbe des trois paramètres', 'courbe des LT4 et des anticorps'] },
    { id: 'allergie', parties: ['dysfonctionnements'], situation: 'deux contacts d’une même personne avec un allergène : IgE, mastocytes et histamine', documents: ['tableau', 'courbe'] },
    { id: 'vaccin-serum', parties: ['aides', 'memoire'], situation: 'taux d’anticorps chez une personne vaccinée et une personne ayant reçu un sérum', documents: ['courbe des deux personnes'] },
  ],
};

export const geologie: Chapitre = {
  id: 'geologie',
  nom: 'Géologie de la Mauritanie',
  reperes: [
    'Ères : Précambrien (4 600 à 541 Ma), Paléozoïque (541 à 252 Ma), Mésozoïque (252 à 66 Ma), Cénozoïque (66 Ma à aujourd’hui).',
    'Cinq ensembles : dorsale Rgueibat (nord, socle cristallin précambrien, fer et or) ; bassin de Taoudéni (le plus vaste d’Afrique de l’Ouest, Protérozoïque supérieur à Carbonifère, potentiel pétrolier) ; chaîne des Mauritanides (arc nord-sud, plissée à l’hercynien vers 300 Ma, cuivre et or d’Akjoujt) ; bassin côtier sénégalo-mauritanien (Jurassique à Quaternaire) ; bassin de Tindouf (extrême nord).',
    'Fer : Kédia d’Idjil, hématite à 65–68 % ; guelbs, magnétite à environ 37 %, à enrichir ; transport par train jusqu’à Nouadhibou. Cuivre : Guelb Moghrein, minerai sulfuré 1,8 % (chalcopyrite), oxydé 2,7 % (malachite). Phosphate : Bofal, 130 Mt à 21 % P2O5 ; Loubboira, 29 Mt à 19 %. Or : Tasiast, exploité depuis 2007. Gypse : sebkha N’Drhamcha. Sel : sebkhas de N’Terert et d’Idjil.',
    'Pétrole : kérogène de la roche mère, transformé vers 60 à 100 °C ; gaz au-delà de 4 000 à 5 000 m ; migration vers une roche-réservoir poreuse (20 à 25 % au plus) sous une roche-couverture imperméable ; dans un piège, de haut en bas : gaz, pétrole, eau salée. Raffinage : distillation atmosphérique (vers 400 °C), distillation sous vide, craquage (vers 500 °C).',
    'Nappes : libre (phréatique) alimentée par la surface, ou captive entre deux couches imperméables. Bassin côtier : nappes du Trarza (Idini), de Boulanouar, de Bénichab ; socle de la Dorsale : aquifères discontinus, eaux souvent saumâtres, débits de 3 à 10 m3/h ; région d’Akjoujt : environ 30 m3/h.',
    'N’affirme aucune autre donnée chiffrée sur un gisement réel : si l’exercice a besoin de valeurs, prends un site fictif (« un gisement X », « un forage F1 »).',
  ],
  parties: [
    { id: 'notions', nom: 'Notions de géologie et ères géologiques', contenu: 'stratigraphie, paléontologie, tectonique, pétrographie, principes de superposition, fossiles, ères géologiques', series: M },
    { id: 'ensembles', nom: 'Grands ensembles géologiques', contenu: 'dorsale Rgueibat, bassin de Taoudéni, chaîne des Mauritanides, bassin côtier, bassin de Tindouf : situation, âge, roches', series: M },
    { id: 'mines', nom: 'Ressources minières', contenu: 'minerai, gisement, teneur, fer, cuivre, or, phosphate, gypse, sel : localisation, exploitation et importance', series: M },
    { id: 'petrole', nom: 'Pétrole et gaz', contenu: 'origine, roche mère, migration, roche-réservoir, roche-couverture, pièges', series: M },
    { id: 'prospection', nom: 'Prospection et raffinage', contenu: 'sismique réflexion et réfraction, forage, distillation, craquage, produits pétroliers', series: M },
    { id: 'eaux', nom: 'Ressources en eau', contenu: 'nappes libres et captives, niveau piézométrique, alimentation, eaux de surface et souterraines de Mauritanie', series: M },
  ],
  scenarios: [
    { id: 'coupe-strates', parties: ['notions'], situation: 'terrains superposés contenant des fossiles, à classer du plus ancien au plus récent et à situer dans les ères', documents: ['tableau des couches (roche, fossile, épaisseur)'] },
    { id: 'ensembles-tableau', parties: ['ensembles', 'notions'], situation: 'ensembles géologiques de Mauritanie désignés par des lettres, à identifier d’après leur position, leur âge et leurs roches', documents: ['tableau descriptif'] },
    { id: 'fer-enrichissement', parties: ['mines'], situation: 'comparaison du minerai de fer riche de la Kédia et du minerai pauvre des guelbs, nécessité de l’enrichissement', documents: ['tableau (minéral, teneur, traitement)'] },
    { id: 'gisements-ensembles', parties: ['ensembles', 'mines'], situation: 'substances exploitées en Mauritanie à relier à leur site et à leur ensemble géologique', documents: ['tableau à compléter'] },
    { id: 'rentabilite', parties: ['mines'], situation: 'tonnage et teneur de deux gisements fictifs, masse de métal contenue et choix du gisement à exploiter', documents: ['tableau de données'] },
    { id: 'kerogene-profondeur', parties: ['petrole'], situation: 'quantités de pétrole et de gaz formées selon la profondeur et la température d’un bassin', documents: ['courbe en fonction de la profondeur', 'tableau'] },
    { id: 'forages-roches', parties: ['petrole', 'prospection'], situation: 'roches traversées par trois forages, avec porosité et perméabilité : roche mère, réservoir et couverture à identifier', documents: ['tableau des roches traversées'] },
    { id: 'raffinage', parties: ['prospection'], situation: 'coupes obtenues par distillation d’un pétrole brut comparées à la demande du marché', documents: ['tableau (coupe, température, production, demande)'] },
    { id: 'piezometrie', parties: ['eaux'], situation: 'niveau de l’eau dans plusieurs puits et forages après une saison des pluies : nappe libre ou captive', documents: ['courbe du niveau piézométrique', 'tableau de mesures'] },
    { id: 'eau-qualite', parties: ['eaux', 'ensembles'], situation: 'profondeur, débit et salinité de forages situés dans deux ensembles géologiques différents', documents: ['tableau de mesures'] },
  ],
};
