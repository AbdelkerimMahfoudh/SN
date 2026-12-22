import assert from 'node:assert/strict';
import { countUncertain, isUncertain } from './validation.ts';

assert.equal(isUncertain('- G : follicule tertiaire ; identification à vérifier sur l’original.'), true);
assert.equal(isUncertain('- 1 → granulosa ; trait peu net'), true);
assert.equal(isUncertain('- B : corps jaune.'), false);

const text = [
  '## Exercice 1',
  '- A : follicule primaire.',
  '- D : corps jaune, identification probable.',
  '> Remarque : certaines lettres sont peu lisibles.',
  '```svg',
  '<svg><text>à vérifier</text></svg>',
  '```',
  '- 9 et 10 : peu lisibles.',
].join('\n');
assert.equal(countUncertain(text), 2);

console.log('validation: ok');
