import { mkdir, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { portraitFor } from '../../web/src/lib/portrait.js';
import { lookFor } from '../../web/src/lib/sprite.js';
import { PALETTE } from '../../web/src/art/style.js';
import { encodeIndexedPng } from './png.mjs';

// Optional first argument: an earlier portrait module for a same-ID before/after sheet.
const previous = process.argv[2] ? (await import(pathToFileURL(resolve(process.argv[2])).href)).portraitFor : null;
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
const scale = 3;
const cellWidth = 160;
const cellHeight = 240;
const width = cellWidth * ids.length;
const height = cellHeight * (previous ? 2 : 1);
const pixels = new Uint8Array(width * height);
const palette = [...PALETTE];
// Warm opaque background so the silhouette and outline can be judged clearly.
palette.push('#f1e2b8');
pixels.fill(palette.length - 1);
const rows = previous ? [previous, portraitFor] : [portraitFor];
rows.forEach((render, row) => ids.forEach((id, col) => {
  for (const rect of render(id).rects) {
    const color = palette.indexOf(rect.color);
    for (let dy = 0; dy < scale; dy++) for (let dx = 0; dx < rect.w * scale; dx++) {
      const x = col * cellWidth + 8 + rect.x * scale + dx;
      const y = row * cellHeight + 12 + rect.y * scale + dy;
      pixels[y * width + x] = color;
    }
  }
}));
await mkdir('art-out', { recursive: true });
const output = 'art-out/portrait-comparison.png';
await writeFile(output, encodeIndexedPng({ width, height, pixels }, palette));
console.log(JSON.stringify({ output, rows: previous ? ['before', 'after'] : ['current'], samples: ids.map(id => ({ id, ...lookFor(id) })) }));
