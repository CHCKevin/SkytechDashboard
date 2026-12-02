import { lookIndices } from '../art/assets/character.js';
import { normalizeDirection, renderPaperDoll } from '../art/assets/paper-doll.js';
import { toArt } from '../art/svg.js';

export { normalizeDirection };
export const DIRECTION_LABELS = ['正面', '右前', '右側', '右後', '背面', '左後', '左側', '左前'];
const cache = new Map();

// Stable identity and direction cache; no DOM, animation, or persistence side effects.
export function portraitFor(userId, direction = 0) {
  const normalized = normalizeDirection(direction);
  const key = `${userId}|${normalized}`;
  if (!cache.has(key)) cache.set(key, toArt(renderPaperDoll(lookIndices(userId), normalized)));
  return cache.get(key);
}
