import assert from 'node:assert/strict';
import { readPoints, scaleTo20, step, total } from './bareme.ts';
import type { Question } from './types.ts';

const grid = (...p: number[]): Question[] => p.map((points, i) => ({ id: `q${i}`, partie: '', numero: '', question: '', attendu: '', points }));

for (const g of [grid(10, 9), grid(1, 1, 1), grid(5, 5, 5, 5, 5), grid(0.25, 30), grid(...Array(80).fill(1)), grid(...Array(41).fill(0.5)), grid(3.3, 7.1, 0.2)]) {
  const s = scaleTo20(g);
  assert.equal(total(s), 20);
  assert.ok(s.every((q) => q.points >= 0.25 && Number.isInteger(q.points * 4)));
}
assert.equal(total(grid(...Array(100).fill(0.2))), 20);
assert.equal(step(0.5, 1, 0, 2), 0.75);
assert.equal(step(0, -1, 0, 2), 0);
assert.equal(step(2, 1, 0, 2), 2);
assert.equal(step(0, 1, 0, 0.2), 0.2);
assert.equal(step(0.2, -1, 0, 0.2), 0);
assert.equal(readPoints('1,5'), 1.5);
assert.equal(readPoints('0'), null);
assert.equal(readPoints('abc'), null);

console.log('bareme: ok');
