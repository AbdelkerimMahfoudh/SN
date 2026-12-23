import assert from 'node:assert/strict';
import { advance, keepShown, visible } from './live.ts';

assert.equal(keepShown('Bon', 'Bonjour', 3), 3);
assert.equal(keepShown('A\n_Dessin en cours…_', 'A\n```svg\n', 20), 2);

const drawn = 'A\n```svg\n<svg>1</svg>\n```\nfin';
assert.equal(drawn.slice(0, advance(drawn, 2, 16)), 'A\n```svg\n<svg>1</svg>\n```');
let n = 0, ticks = 0;
while (n < drawn.length) { n = advance(drawn, n, 16); assert.ok(++ticks < 100); }
assert.equal(visible(drawn, n), drawn);

assert.equal(visible('Le **corps jaune** agit', 12), 'Le **corps j**');
assert.equal(visible('Le **corps', 5), 'Le ');
assert.equal(visible('Le **corps', 4), 'Le ');
assert.equal(visible('A\n## Titre', 4), 'A\n');
assert.equal(visible('', 0), '');

console.log('live: ok');
