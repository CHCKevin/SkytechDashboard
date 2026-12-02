import { expect, test } from 'vitest';
import { portraitFor } from './portrait.js';
import { lookFor } from './sprite.js';
import { PALETTE, RAMPS } from '../art/style.js';

test('portraits are stable 48 by 72 pixel artwork preserving original identity colors', () => {
  for (const id of [1, 2, 3, 7, 16, 42, 100]) {
    const portrait = portraitFor(id);
    const look = lookFor(id);
    expect([portrait.width, portrait.height]).toEqual([48, 72]);
    expect(portraitFor(id)).toEqual(portrait);
    expect(portrait.rects.every(rect => PALETTE.includes(rect.color))).toBe(true);
    expect(portrait.rects.some(rect => rect.color === PALETTE[RAMPS[`cloth${look.cloth}`][1]])).toBe(true);
    expect(portrait.rects.some(rect => rect.color === PALETTE[RAMPS[`skin${look.skin}`][1]])).toBe(true);
  }
});

test('details contain color changes within original three-by-three pixel blocks', () => {
  const portrait = portraitFor(1);
  const pixels = Array(48 * 72).fill(null);
  for (const r of portrait.rects) for (let x = r.x; x < r.x + r.w; x++) pixels[r.y * 48 + x] = r.color;
  let detailedBlocks = 0;
  for (let y = 0; y < 72; y += 3) for (let x = 0; x < 48; x += 3) {
    const colors = new Set();
    for (let dy = 0; dy < 3; dy++) for (let dx = 0; dx < 3; dx++) colors.add(pixels[(y + dy) * 48 + x + dx]);
    if (colors.size > 1) detailedBlocks++;
  }
  expect(detailedBlocks).toBeGreaterThan(35);
});

test('all original hair and headgear variants produce bounded artwork', () => {
  const hairs = new Set();
  const hats = new Set();
  for (let id = 1; id <= 300; id++) {
    const look = lookFor(id);
    if (hairs.has(look.hair) && hats.has(look.hat)) continue;
    hairs.add(look.hair);
    hats.add(look.hat);
    const art = portraitFor(id);
    expect(art.rects.length).toBeGreaterThan(100);
    for (const rect of art.rects) {
      expect(rect.x).toBeGreaterThanOrEqual(0);
      expect(rect.x + rect.w).toBeLessThanOrEqual(48);
      expect(rect.y).toBeGreaterThanOrEqual(0);
      expect(rect.y).toBeLessThan(72);
      expect(PALETTE).toContain(rect.color);
    }
  }
  expect([...hairs].sort()).toEqual(['bald', 'bun', 'long', 'short', 'spiky']);
  expect([...hats].sort()).toEqual(['band', 'cap', 'helmet', 'hood', 'none', 'wizard']);
});
