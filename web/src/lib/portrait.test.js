import { expect, test } from 'vitest';
import { portraitFor, DIRECTION_LABELS, normalizeDirection } from './portrait.js';
import { lookFor } from './sprite.js';
import { PALETTE, RAMPS, EYE, OUTLINE } from '../art/style.js';
import { renderPaperDoll } from '../art/assets/paper-doll.js';

const pixelsOf = art => {
  const pixels = Array(art.width * art.height).fill(null);
  for (const r of art.rects) for (let x = r.x; x < r.x + r.w; x++) pixels[r.y * art.width + x] = r.color;
  return pixels;
};

test('eight named directions wrap and reuse the same identity cache', () => {
  expect(DIRECTION_LABELS).toEqual(['正面', '右前', '右側', '右後', '背面', '左後', '左側', '左前']);
  expect(normalizeDirection(-1)).toBe(7);
  expect(normalizeDirection(9)).toBe(1);
  expect(normalizeDirection(Infinity)).toBe(0);
  expect(portraitFor(7)).toBe(portraitFor(7, 8));
  expect(portraitFor(7, -1)).toBe(portraitFor(7, 7));
});

test('all directions are real distinct 64 by 96 drawings; back views have no eyes', () => {
  const frames = Array.from({ length: 8 }, (_, direction) => portraitFor(7, direction));
  expect(new Set(frames.map(frame => JSON.stringify(frame.rects))).size).toBe(8);
  for (const art of frames) expect([art.width, art.height]).toEqual([64, 96]);
  expect(frames[0].rects.some(r => r.color === PALETTE[EYE])).toBe(true);
  for (const direction of [3, 4, 5]) expect(frames[direction].rects.some(r => r.color === PALETTE[EYE])).toBe(false);
});

test('member skin, hair, clothes and accent ramps retain original identity in every direction', () => {
  for (const id of [1, 4, 5, 6, 7, 8, 10, 11, 12, 14, 42]) {
    const look = lookFor(id);
    const allowed = new Set(PALETTE);
    for (let direction = 0; direction < 8; direction++) {
      const art = portraitFor(id, direction);
      expect(art.rects.every(r => allowed.has(r.color))).toBe(true);
      for (const slot of ['skin', 'cloth']) expect(art.rects.some(r => r.color === PALETTE[RAMPS[`${slot}${look[slot]}`][1]])).toBe(true);
      expect(art.rects.every(r => r.x >= 0 && r.y >= 0 && r.x + r.w <= 64 && r.y < 96)).toBe(true);
    }
    if (look.hair !== 'bald' && look.hat === 'none') {
      expect(portraitFor(id).rects.some(r => r.color === PALETTE[RAMPS[`hair${look.hairColor}`][1]])).toBe(true);
    }
    expect(portraitFor(id).rects.some(r => r.color === PALETTE[RAMPS[`accent${look.accent}`][1]])).toBe(true);
  }
});

test('five hairstyles and six headgear variants render bounded palettes without changing the identity choices', () => {
  const base = lookFor(7);
  const hairstyles = ['bald', 'short', 'long', 'spiky', 'bun'];
  const hats = ['none', 'wizard', 'helmet', 'hood', 'band', 'cap'];
  const hairFrames = hairstyles.map(hair => renderPaperDoll({ ...base, hair, hat: 'none' }, 0));
  expect(new Set(hairFrames.map(frame => [...frame.pixels].join(','))).size).toBe(5);
  const hatFrames = hats.map(hat => renderPaperDoll({ ...base, hat }, 0));
  expect(new Set(hatFrames.map(frame => [...frame.pixels].join(','))).size).toBe(6);
  for (const hair of hairstyles) for (const hat of hats) for (let direction = 0; direction < 8; direction++) {
    const { pixels } = renderPaperDoll({ ...base, hair, hat }, direction);
    expect(pixels).toHaveLength(64 * 96);
    expect([...pixels].every(index => index >= 0 && index < PALETTE.length)).toBe(true);
    expect(pixels.some(Boolean)).toBe(true);
    expect(pixels.slice(0, 64).every(value => value === 0)).toBe(true);
    expect(pixels.slice(64 * 95).every(value => value === 0)).toBe(true);
  }
});

test('front standing figure has hands beside hips and separated legs reaching boots', () => {
  const art = portraitFor(7);
  const pixels = pixelsOf(art);
  for (const y of [70, 74, 78]) {
    const row = pixels.slice(y * 64, (y + 1) * 64);
    expect(row.slice(23, 31).some(Boolean)).toBe(true);
    expect(row.slice(35, 44).some(Boolean)).toBe(true);
    expect(row[33]).toBeNull();
  }
});

test('three-quarter faces use a narrower far eye and mirrored perspective', () => {
  const look = { ...lookFor(7), hair: 'bald', hat: 'none' };
  const eyeRuns = direction => {
    const { pixels, width } = renderPaperDoll(look, direction);
    const runs = [];
    let length = 0;
    for (const value of pixels.slice(24 * width, 25 * width)) {
      if (value === EYE) length++;
      else if (length) { runs.push(length); length = 0; }
    }
    if (length) runs.push(length);
    return runs;
  };
  const right = eyeRuns(1);
  const left = eyeRuns(7);
  expect(right).toHaveLength(2);
  expect(right[0]).toBeGreaterThan(right[1]);
  expect(left).toEqual([...right].reverse());
});

test('profile forehead, nose and chin have a gentle contour instead of a projecting beak', () => {
  const look = { ...lookFor(7), hair: 'bald', hat: 'none' };
  const { pixels, width } = renderPaperDoll(look, 2);
  const rightEdge = y => {
    const row = [...pixels.slice(y * width, (y + 1) * width)];
    return row.findLastIndex(Boolean);
  };
  expect(rightEdge(28) - rightEdge(20)).toBeLessThanOrEqual(2);
  expect(rightEdge(35)).toBeLessThan(rightEdge(28));
});

test('covered hat crowns hide all hairstyles, including scalp and long-hair roots, in every direction', () => {
  const base = lookFor(7);
  const hairs = ['bald', 'short', 'long', 'spiky', 'bun'];
  // Above these brim/opening lines, the visible silhouette belongs to the hat.
  const crownHeights = { cap: 22, helmet: 24, wizard: 25, hood: 16 };
  for (const [hat, height] of Object.entries(crownHeights)) {
    for (let direction = 0; direction < 8; direction++) {
      const crown = hair => [...renderPaperDoll({ ...base, hair, hat }, direction).pixels.slice(0, height * 64)];
      const covered = crown('bald');
      for (const hair of hairs) expect(crown(hair), `${hat}/${hair}/${direction} crown leaks hair`).toEqual(covered);
    }
  }
});

test('shoulder fabric joins the torso without empty notches or internal outline seams', () => {
  const look = { ...lookFor(7), hair: 'bald', hat: 'none' };
  for (const direction of [0, 1, 2, 4, 6, 7]) {
    const { pixels, width } = renderPaperDoll(look, direction);
    const row = [...pixels.slice(41 * width, 42 * width)];
    // Ignore the exterior staircase outline, which may be wider beside a pack.
    const filled = value => value !== 0 && value !== OUTLINE;
    const left = row.findIndex(filled);
    const right = row.findLastIndex(filled);
    expect(left).toBeGreaterThanOrEqual(0);
    expect(right).toBeGreaterThan(left);
    expect(row.slice(left, right + 1).every(filled), `direction ${direction} has a detached shoulder`).toBe(true);
  }
});
