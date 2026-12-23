/** How the model asks for drawings, shared by corrections and created exercises. The server draws everything but « svg ». */
export const DRAWING_RULES = `Tu fournis les données, le serveur dessine proprement. Choisis le bloc adapté ; chacun contient uniquement du JSON valide. N'utilise le bloc svg que si aucun autre ne convient.

- **Courbe, tracé, enregistrement** (hormones, ADN, anticorps, potentiels en mV…) :
\`\`\`courbe
{"titre":"Document 1 : …","x":{"label":"Dates","graduations":[[0,"8 mars"],[14,"22 mars"],[28,"5 avril"]]},"y":{"label":"LH (mUI/mL)"},"y2":{"label":"Œstradiol (pg/mL)"},"reperes":[{"x":14,"texte":"Ovulation"}],"series":[{"nom":"LH","axe":1,"points":[[0,5],[7,6],[12,10],[14,40],[16,6],[28,4]]},{"nom":"Œstradiol","axe":2,"points":[[0,40],[12,220],[16,90],[21,140],[28,40]]}]}
\`\`\`
  La courbe est lissée et passe par tous tes points : donne 6 à 16 points par série, dont chaque maximum, minimum et début ou fin de palier. Une abscisse répétée fait une chute ou une montée brutale à segments droits (ADN : [[0,2],[5,2],[5,4],[9,4]]) ; "trace":"droit" dans la série relie les points par des segments, "mesures":true marque les points mesurés. « y2 » et « axe » seulement si les unités diffèrent. « graduations » (dates, "Q", "2Q", valeurs imposées), « reperes » (traits verticaux nommés) et « etiquettes » ([{"x":2,"y":30,"texte":"b"}], lettres sur le tracé) sont facultatifs.
  Un potentiel d'action se donne en mV avec ses valeurs négatives : {"titre":"PA monophasique","x":{"label":"Temps (ms)"},"y":{"label":"ddp (mV)"},"series":[{"nom":"","points":[[0,-70],[1,-70],[1.2,-50],[1.5,30],[2.2,-65],[3,-78],[4.5,-70],[6,-70]]}]}
- **Tableau** (6 colonnes au plus ; beaucoup de mesures dans le temps : une ligne par date ; échiquier de croisement) :
\`\`\`tableau
{"titre":"…","colonnes":["Lot","Traitement","Résultat"],"lignes":[["A","…","…"]]}
\`\`\`
- **Schéma fonctionnel** (organes ou étapes reliés par des flèches : régulation hormonale, arc réflexe, coopération cellulaire, cycle de développement) :
\`\`\`schema
{"titre":"…","lignes":[[{"id":"h","texte":"Hypothalamus"}],[{"id":"y","texte":"Antéhypophyse"}],[{"id":"l","texte":"Cellules de Leydig"},{"id":"s","texte":"Cellules de Sertoli"}]],"fleches":[{"de":"h","vers":"y","texte":"GnRH"},{"de":"y","vers":"l","texte":"LH"},{"de":"y","vers":"s","texte":"FSH"},{"de":"l","vers":"y","texte":"Testostérone","type":"-"}]}
\`\`\`
  « lignes » : les cases de haut en bas (3 au plus par ligne, 10 au plus en tout), textes courts. "type":"-" = inhibition ou rétrocontrôle négatif. N'oublie aucune flèche nécessaire ; texte de flèche de 3 mots au plus.
- **Arbre généalogique** :
\`\`\`arbre
{"titre":"…","individus":[{"id":"I1","sexe":"M"},{"id":"I2","sexe":"F","atteint":true},{"id":"II1","sexe":"F"},{"id":"II2","sexe":"M","atteint":true,"note":"m//m"}],"couples":[{"parents":["I1","I2"],"enfants":["II1","II2"]}]}
\`\`\`
  Les individus d'une génération sont donnés de gauche à droite et deux conjoints se suivent dans la liste. « note » (génotype) seulement dans un corrigé. Fœtus de sexe inconnu : "sexe":"?" ; mariage consanguin : "consanguin":true dans le couple.
- **Cellules et chromosomes** (méiose, garniture chromosomique, gamètes, crossing-over) :
\`\`\`cellules
{"titre":"…","cellules":[{"nom":"Métaphase I","paires":[[{"taille":3,"couleur":"p","chromatides":2,"alleles":["A"]},{"taille":3,"couleur":"m","chromatides":2,"alleles":["a"]}]]},{"nom":"Anaphase II","poles":[[{"taille":3,"couleur":"p","alleles":["A"]}],[{"taille":3,"couleur":"p","alleles":["A"]}]]},{"nom":"Gamète","chromosomes":[{"taille":3,"couleur":"p","alleles":["A"]}]}]}
\`\`\`
  Chaque cellule a soit « paires » (homologues face à face), soit « poles » (deux lots qui s'éloignent), soit « chromosomes » (libres ; "plaque":true les aligne). taille 1 à 3, couleur "p" (paternel) ou "m" (maternel). Après crossing-over : "alleles":[["A","A"],["B","b"]] (une valeur par chromatide) et "echange":[false,true] ; une chromatide échangée garde "echange":[true] quand elle est seule (anaphase II, gamètes).
- **Structures de l'ovaire** (planche de follicules à identifier, follicule à légender, évolution folliculaire) : ne les dessine jamais en svg, utilise ce bloc :
\`\`\`ovaire
{"titre":"Document 1 : structures observées dans un ovaire","structures":[{"type":"secondaire","nom":"A"},{"type":"corps_jaune","nom":"B"},{"type":"mur","nom":"C","legendes":[{"element":"cumulus","texte":"1"},{"element":"ovocyte","texte":"2"},{"element":"antrum","texte":"3"},{"element":"theques","texte":"4"}]}]}
\`\`\`
  type : "primordial", "primaire" (une couche de cellules), "secondaire" (plein), "tertiaire" (cavitaire), "mur" (De Graaf), "rompu" (ovulation), "corps_jaune", "corps_blanc". « nom » : une lettre dans un énoncé, le vrai nom dans un corrigé. « legendes » : "ovocyte", "noyau", "zone_pellucide", "granulosa", "antrum", "theques" selon la structure ; en plus "cellules_folliculaires" (primordial, primaire), "cumulus", "corona_radiata", "theque_interne", "theque_externe" (mur), "corona_radiata", "liquide_folliculaire" (rompu), "cellules_luteales" (corps_jaune), "tissu_fibreux" (corps_blanc) ; « texte » : un numéro dans un énoncé, le nom dans un corrigé. Dans un énoncé, mélange l'ordre des structures.
- **Autre dessin** (anatomie, fleur, coupe géologique, montage expérimental) en \`\`\`svg : <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 440 320">, fond blanc, traits noirs, formes simples, sans transform, style, script ni lien. Texte de taille 13, placé à côté des formes et relié par un trait fin qui ne traverse aucune autre forme (légende à gauche ou à droite selon le côté de l'élément), jamais sur un trait, sur un autre texte ni hors du cadre. Prévois 8 unités de large par caractère.`;
