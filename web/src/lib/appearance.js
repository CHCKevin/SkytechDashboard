import { styles } from './costume.js';
import { writable } from 'svelte/store';

export const parts = {
  hat: '頭飾', hair: '髮色', skin: '膚色', eyes: '瞳色', scarf: '圍巾',
  coat: '上衣', trim: '滾邊', belt: '腰帶', pants: '長褲', boots: '靴子',
  ...Object.fromEntries(Object.entries(styles).map(([key, [label]]) => [key + 'Style', label]))
};
export const count = part => part === 'hat' ? 37 : 32;
export const wardrobe = writable({});
const storageKey = id => 'guild-c3-v1-' + id;

export function defaults(id) {
  // A different permutation per slot keeps sequential member IDs distinct.
  return Object.fromEntries(Object.keys(parts).map((part, index) => {
    const n = count(part);
    const block = Math.floor(id / n);
    const shuffle = Math.imul(block + 1, 0x45d9f3b + index * 7919) >>> 0;
    const offset = (shuffle ^ (shuffle >>> 16)) >>> 0;
    const value = (id * (index * 4 + 3) + offset) % n;
    return [part, value];
  }));
}

export function appearance(id, overrides) {
  if (overrides[id]) return overrides[id];
  const look = defaults(id);
  try {
    const saved = JSON.parse(localStorage.getItem(storageKey(id)));
    for (const key of Object.keys(parts)) {
      const value = saved?.[key];
      if (Number.isInteger(value) && value >= 0 && value < count(key)) look[key] = value;
    }
  } catch { /* Storage is optional. */ }
  return look;
}

export function saveAppearance(id, look) {
  wardrobe.update(items => ({ ...items, [id]: look }));
  try {
    localStorage.setItem(storageKey(id), JSON.stringify(look));
    return true;
  } catch { return false; }
}
