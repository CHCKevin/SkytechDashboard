import { mkdir, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { portraitFor, DIRECTION_LABELS } from '../../web/src/lib/portrait.js';
import { lookFor } from '../../web/src/lib/sprite.js';
import { PALETTE } from '../../web/src/art/style.js';
import { encodeIndexedPng } from './png.mjs';

// --directions makes one row per identity and eight columns. An optional earlier
// portrait module instead makes a before/after front-view comparison.
const directions = process.argv.includes('--directions');
const oldModule = process.argv.slice(2).find(value => !value.startsWith('--'));
if (directions && oldModule) throw new Error('Choose --directions or a previous module, not both');
const previous = oldModule ? (await import(pathToFileURL(resolve(oldModule)).href)).portraitFor : null;
const ids = [];
const hairs = new Set();
const hats = new Set();
for (let id = 1; id <= 300; id++) {
  const look = lookFor(id);
  if (hairs.has(look.hair) && hats.has(look.hat)) continue;
  ids.push(id);
  hairs.add(look.hair);
  hats.add(look.hat);
}
const renders = previous ? [previous, portraitFor] : [portraitFor];
const arts = ids.flatMap(id => renders.map(render => render(id)));
const scale = 3;
const cellWidth = Math.max(...arts.map(art => art.width)) * scale + 16;
const cellHeight = Math.max(...arts.map(art => art.height)) * scale + 24;
const width = cellWidth * (directions ? 8 : ids.length);
const height = cellHeight * (directions ? ids.length : renders.length);
const pixels = new Uint8Array(width * height);
const palette = [...PALETTE, '#f1e2b8'];
pixels.fill(palette.length - 1);
const draw = (art, col, row) => {
  const left = col * cellWidth + Math.floor((cellWidth - art.width * scale) / 2);
  const top = (row + 1) * cellHeight - 12 - art.height * scale;
  for (const rect of art.rects) {
    const color = palette.indexOf(rect.color);
    if (color < 0) throw new Error(`Unknown color ${rect.color}`);
    for (let dy = 0; dy < scale; dy++) for (let dx = 0; dx < rect.w * scale; dx++) {
      const x = left + rect.x * scale + dx;
      const y = top + rect.y * scale + dy;
      pixels[y * width + x] = color;
    }
  }
};
if (directions) ids.forEach((id, row) => DIRECTION_LABELS.forEach((_, direction) => draw(portraitFor(id, direction), direction, row)));
else renders.forEach((render, row) => ids.forEach((id, col) => draw(render(id), col, row)));
await mkdir('art-out', { recursive: true });
const output = directions ? 'art-out/portrait-directions.png' : 'art-out/portrait-comparison.png';
await writeFile(output, encodeIndexedPng({ width, height, pixels }, palette));
console.log(JSON.stringify({ output, rows: directions ? ids : previous ? ['before', 'after'] : ['current'], directions: directions ? DIRECTION_LABELS : undefined, samples: ids.map(id => ({ id, ...lookFor(id) })) }));
