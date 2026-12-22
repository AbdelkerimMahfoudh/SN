import assert from 'node:assert/strict';
import { dayLabel, groupByDay } from './dates.ts';

const now = new Date(2026, 11, 21, 10, 0).getTime();
assert.equal(dayLabel(new Date(2026, 11, 21, 8, 0).getTime(), now), 'Aujourd’hui');
assert.equal(dayLabel(new Date(2026, 11, 20, 23, 59).getTime(), now), 'Hier');
assert.equal(dayLabel(new Date(2026, 10, 15, 9, 0).getTime(), now), '15 novembre 2026');
const g = groupByDay([now, now - 3600_000, now - 86_400_000, new Date(2026, 10, 15).getTime()], (x) => x, now);
assert.deepEqual(g.map((s) => [s.title, s.data.length]), [['Aujourd’hui', 2], ['Hier', 1], ['15 novembre 2026', 1]]);
console.log('dates: ok');
