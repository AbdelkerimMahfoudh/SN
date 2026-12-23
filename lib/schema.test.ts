import assert from 'node:assert/strict';
import { svgAspect, svgWidth } from './schema.ts';

const svg = '<svg xmlns="x" viewBox="-10 0 640 200"><!--sn:tableau:e30=--></svg>';
assert.equal(svgWidth(svg), 640);
assert.equal(svgAspect(svg), 3.2);
assert.equal(svgWidth('<svg width="3"></svg>'), undefined);

console.log('schema: ok');
