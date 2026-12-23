import assert from 'node:assert/strict';
import { describeSpec, splitExercise } from './exercise.ts';

const parts = splitExercise('## Énoncé\n1- Q (1 pt)\n```svg\n<svg></svg>\n```\n## Corrigé\n1- R\nNB : x');
assert.equal(parts?.enonce, '1- Q (1 pt)\n```svg\n<svg></svg>\n```');
assert.equal(parts?.corrige, '1- R\nNB : x');
assert.equal(splitExercise('## Exercice 1\n1- R'), null);
assert.equal(splitExercise('## Énoncé\n1- Q'), null);
const cat = { chapitres: [{ id: 'r', nom: 'Reproduction', parties: [{ id: 'a', nom: 'Cycle', series: ['SN' as const] }, { id: 'b', nom: 'PMA', series: ['SN' as const] }] }] };
assert.match(describeSpec({ chapitre: 'r', serie: 'SN', parties: ['a'], type: 'qcm', difficulte: 'moyen', points: 4 }, cat), /Parties : Cycle$/);

const both = [{ id: 'r', parties: ['a', 'b'] }];
const base = { serie: 'SN' as const, chapitres: both, type: 'document' as const, difficulte: 'moyen' as const, points: 4 };
assert.equal(describeSpec({ ...base, mode: 'serie', nombre: 8 }, cat), 'Créer une série de 8 exercices (série SN)\nAvec document, moyen, 4 points chacun\n- Reproduction');
assert.match(describeSpec({ ...base, mode: 'examen', chapitres: [{ id: 'r', parties: ['b'] }] }, cat), /sur 20[^\n]*\n- Reproduction : PMA$/);

console.log('exercise: ok');
