import { coeur, genetique, geologie, immunite, nerveux, spermaphytes } from './chapters.js';

/**
 * Chapters a teacher can create an exercise from. Drafted from the topics that recur in the IPN annales
 * (sessions 2016–2025, SN and M); a teacher must still check it against the programme in force.
 * The app reads it from GET /v1/catalogue, so adding a chapter needs no new app build.
 */
export type Serie = 'SN' | 'M';

export interface Partie {
  id: string;
  nom: string;
  /** What the part covers; also used to forbid it when the teacher leaves it out. */
  contenu: string;
  series: Serie[];
}

/** A situation to build the exercise on. Drawn at random by the server, among those whose parts are all selected. */
export interface Scenario {
  id: string;
  parties: string[];
  situation: string;
  /** Possible main documents; the server draws one (left to itself, the model always picks the table). */
  documents: string[];
}

export interface Chapitre {
  id: string;
  nom: string;
  /** Topics the programme leaves out, whatever the parts chosen. */
  horsProgramme?: string;
  /** Facts and orders of magnitude the model must respect in this chapter. */
  reperes?: string[];
  parties: Partie[];
  scenarios: Scenario[];
}

const TOUTES: Serie[] = ['SN', 'M'];

const reproduction: Chapitre = {
  id: 'reproduction',
  nom: 'Reproduction humaine',
  reperes: [
    "Chez la femme, l'ovulation survient 24 à 36 h après le début de la montée de LH, soit environ 10 à 12 h après son maximum : avec un dosage par jour, on la date du jour du pic ou du lendemain (accepter les deux) ; la phase lutéale dure environ 14 jours quelle que soit la durée du cycle ; la progestérone reste basse avant l'ovulation ; l'œstradiol a un pic préovulatoire et un second maximum plus faible en phase lutéale.",
    "L'ovocyte II est bloqué en métaphase II et ne finit la méiose qu'après l'entrée du spermatozoïde. ADN (Q = cellule diploïde en G1) : ovocyte II = Q ; entrée du spermatozoïde = 3Q/2 ; après le 2e globule polaire = Q ; réplication = 2Q ; Q par cellule après la première mitose.",
  ],
  parties: [
    { id: 'spermatogenese', nom: 'Spermatogenèse', contenu: "phases de la spermatogenèse, spermatogonies, spermatocytes I et II, spermatides, spermatozoïdes, quantité d'ADN et méiose chez le mâle", series: TOUTES },
    { id: 'hormones_male', nom: 'Régulation hormonale chez l’homme', contenu: "cellules de Leydig et de Sertoli, testostérone, ABP, inhibine, action de la LH et de la FSH sur le testicule, rétrocontrôle chez le mâle", series: TOUTES },
    { id: 'ovogenese', nom: 'Folliculogenèse et ovogenèse', contenu: "follicules ovariens et leur évolution, ovogonies, ovocytes I et II, méiose femelle, globules polaires, caryotype de l'ovocyte", series: TOUTES },
    { id: 'cycle', nom: 'Cycles ovarien et utérin', contenu: "phases folliculaire et lutéale, œstradiol et progestérone, corps jaune, endomètre, menstruation, ovulation, ménopause", series: TOUTES },
    { id: 'commande', nom: 'Commande hypothalamo-hypophysaire', contenu: "GnRH, FSH, LH, rétrocontrôles négatif et positif chez la femme", series: TOUTES },
    { id: 'fecondation', nom: 'Fécondation', contenu: "étapes de la fécondation, réaction acrosomique, zone pellucide, blocage de la polyspermie, pronucléi, évolution de l'ADN jusqu'au zygote", series: TOUTES },
    { id: 'grossesse', nom: 'Nidation et grossesse', contenu: "nidation, HCG, corps jaune gestatif, placenta, hormones de la grossesse, jumeaux", series: TOUTES },
    { id: 'accouchement', nom: 'Accouchement et allaitement', contenu: "parturition, ocytocine, prolactine, lactation, aménorrhée de lactation", series: TOUTES },
    { id: 'contraception', nom: 'Contraception', contenu: "pilules combinées, micropilules, RU-486 et autres méthodes contraceptives", series: TOUTES },
    { id: 'sterilite', nom: 'Stérilité', contenu: "causes de stérilité masculine et féminine, traitements hormonaux", series: TOUTES },
    { id: 'pma', nom: 'Procréation médicalement assistée', contenu: "FIVETE, ICSI, insémination artificielle", series: TOUTES },
    { id: 'prenatal', nom: 'Diagnostic prénatal', contenu: "échographie, amniocentèse, choriocentèse, caryotype fœtal", series: ['M'] },
  ],
  scenarios: [
    { id: 'prenatal-suivi', parties: ['grossesse', 'prenatal'], situation: "suivi de la grossesse de deux femmes : examens proposés, date et résultats", documents: ['tableau'] },
    { id: 'adn-testicule', parties: ['spermatogenese'], situation: "dosage de la quantité d'ADN dans des catégories de cellules germinales chez un sujet normal et un sujet dont la méiose est bloquée", documents: ['tableau (nombre de cellules et quantité d’ADN par catégorie)'] },
    { id: 'adn-courbe-male', parties: ['spermatogenese'], situation: "évolution de la quantité d'ADN par noyau au cours de la formation des gamètes mâles", documents: ['courbe de la quantité d’ADN'] },
    { id: 'rats-testosterone', parties: ['spermatogenese', 'hormones_male'], situation: "rats pubères stériles : hypophysectomie puis injections séparées ou combinées de LH et de FSH", documents: ['tableau d’expériences et de résultats'] },
    { id: 'castration', parties: ['hormones_male'], situation: "ablation d'un puis des deux testicules et suivi des hormones hypophysaires et de la testostérone", documents: ['courbe des taux plasmatiques en fonction du temps'] },
    { id: 'injection-testosterone', parties: ['hormones_male'], situation: "injection de testostérone à un mâle adulte et suivi de la LH", documents: ['courbe des taux de testostérone et de LH'] },
    { id: 'adn-ovocyte', parties: ['ovogenese', 'fecondation'], situation: "évolution de la quantité d'ADN depuis l'ovocyte II jusqu'à l'embryon de deux cellules", documents: ['courbe de la quantité d’ADN'] },
    { id: 'planche-ovaire', parties: ['ovogenese', 'cycle'], situation: "structures d'un ovaire de femme observées au microscope, désignées par des lettres, à identifier puis à classer dans l'ordre de leur évolution", documents: ['planche de structures (bloc « ovaire »), avec une structure légendée par des numéros'] },
    { id: 'stock-follicules', parties: ['ovogenese'], situation: "nombre de follicules ovariens de la vie fœtale à cinquante ans", documents: ['tableau de l’effectif', 'courbe de l’effectif'] },
    { id: 'reprise-meiose', parties: ['ovogenese'], situation: "cultures d'ovocytes I isolés, avec ou sans cellules folliculaires", documents: ['tableau d’expériences et de résultats'] },
    { id: 'dosage-cycle', parties: ['cycle'], situation: "dosages des hormones ovariennes chez une femme pendant un cycle dont la durée n'est pas de 28 jours", documents: ['courbe des deux hormones ovariennes'] },
    { id: 'endometre', parties: ['cycle'], situation: "épaisseur de l'endomètre et hormones ovariennes, comparaison d'une femme à cycle normal et d'une femme sans ovulation", documents: ['tableau', 'courbe'] },
    { id: 'ovariectomie', parties: ['cycle', 'commande'], situation: "guenon ovariectomisée recevant des doses faibles puis fortes d'œstradiol, dosage de la LH", documents: ['courbe de la LH et de l’œstradiol'] },
    { id: 'gnrh-pulses', parties: ['commande'], situation: "animal à hypothalamus lésé recevant la GnRH de façon continue ou pulsatile", documents: ['courbe de la LH et de la FSH'] },
    { id: 'polyspermie', parties: ['fecondation'], situation: "expériences de fécondation in vitro chez un mammifère, avec ou sans zone pellucide", documents: ['tableau d’expériences et de résultats'] },
    { id: 'hcg', parties: ['cycle', 'grossesse'], situation: "suivi de la progestérone et de l'HCG chez une femme qui présente un retard des règles", documents: ['courbe des deux hormones'] },
    { id: 'ablation-ovaires-grossesse', parties: ['grossesse'], situation: "ablation des ovaires à différents moments de la grossesse et conséquences", documents: ['tableau d’expériences et de résultats'] },
    { id: 'jumeaux', parties: ['fecondation', 'grossesse'], situation: "échographie montrant deux embryons et un ou deux corps jaunes", documents: ['tableau comparant deux femmes'] },
    { id: 'allaitement', parties: ['commande', 'accouchement'], situation: "comparaison de deux mères, l'une allaitant fréquemment et l'autre non : prolactine, LH et retour des règles", documents: ['tableau', 'courbe'] },
    { id: 'ocytocine', parties: ['accouchement'], situation: "suivi de l'ocytocine et des contractions utérines pendant l'accouchement", documents: ['tableau', 'courbe'] },
    { id: 'pilule-dosages', parties: ['cycle', 'contraception'], situation: "dosages hormonaux chez une femme au cours d'un cycle sans pilule puis d'un cycle avec pilule combinée", documents: ['tableau', 'courbe'] },
    { id: 'pilules-comparees', parties: ['contraception'], situation: "comparaison des effets de deux contraceptifs X et Y sur l'ovulation, l'endomètre et la glaire cervicale", documents: ['tableau'] },
    { id: 'sterilite-dosages', parties: ['commande', 'sterilite'], situation: "deux femmes stériles : dosages hormonaux et test à la FSH, hypothèses à valider ou à rejeter", documents: ['tableau de l’œstradiol avant et après traitement'] },
    { id: 'spermogramme', parties: ['spermatogenese', 'sterilite'], situation: "spermogrammes de deux hommes d'un couple stérile comparés aux valeurs normales", documents: ['tableau'] },
    { id: 'fivete', parties: ['fecondation', 'sterilite', 'pma'], situation: "couple stérile par obstruction des trompes suivi pour une FIVETE", documents: ['tableau du calendrier de traitement et des dosages'] },
  ],
};

export const CHAPITRES: Chapitre[] = [reproduction, spermaphytes, genetique, nerveux, coeur, immunite, geologie];

/** What the app needs to draw its form (scenarios stay on the server). */
export function publicCatalogue() {
  return { chapitres: CHAPITRES.map(({ id, nom, parties }) => ({ id, nom, parties: parties.map((p) => ({ id: p.id, nom: p.nom, series: p.series })) })) };
}
