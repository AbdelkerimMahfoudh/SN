import { mkdirSync, writeFileSync } from 'node:fs';
import sharp from 'sharp';
import { renderBlocks } from '../draw/blocks.js';
import { SAMPLES } from '../draw/samples.js';

/** Draws the samples to PNG, to look at them: npx tsx src/tools/drawSamples.ts <folder> */
const dir = process.argv[2] ?? 'comparaisons/dessins';
mkdirSync(dir, { recursive: true });
for (const [name, block] of Object.entries(SAMPLES)) {
  const { text, errors } = renderBlocks(block);
  if (errors.length) { console.error(name, errors); continue; }
  const svg = text.replace(/^```svg\n|\n```$/g, '').replace('<svg ', '<svg font-family="Arial" ');
  writeFileSync(`${dir}/${name}.png`, await sharp(Buffer.from(svg), { density: 130 }).png().toBuffer());
}
