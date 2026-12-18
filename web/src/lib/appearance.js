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

export const officeOptions = {
  cap: ['不戴帽子', '海軍藍棒球帽', '卡其老帽', '橄欖綠漁夫帽', '炭灰針織帽', '酒紅貝雷帽', '咖啡色報童帽'],
  hairStyle: ['側分短髮', '及肩直髮', '低馬尾', '低髮髻', '短鮑伯', '層次微捲'],
  hair: ['自然黑', '深棕', '栗棕', '淺棕', '灰棕', '銀灰'],
  hat: ['無配件', '細框眼鏡', '耳機', '眼鏡與耳機']
};
export const officeParts = {
  hairStyle: '髮型', hat: '配件', cap: '帽子', hair: '髮色', skin: '膚色', eyes: '瞳色',
  scarf: '領帶', coat: '襯衫', pants: '長褲', boots: '皮鞋'
};
const clothing = ['cap', 'hairStyle', 'hair', 'hat', 'scarf', 'coat', 'pants', 'boots'];
export function workDefaults(id, guild = defaults(id)) {
  return { ...guild, cap: 0, hairStyle: guild.hairStyle % officeOptions.hairStyle.length,
    hair: guild.hair % officeOptions.hair.length, hat: id % 5 === 0 ? 1 : 0, coat: (id % 4) + 11, pants: 5, boots: 0 };
}

export function workLook(id, overrides) {
  const base = workDefaults(id, appearance(id, overrides));
  let saved = overrides['office-' + id];
  if (!saved) {
    try { saved = JSON.parse(localStorage.getItem(storageKey('office-' + id))); }
    catch { /* session defaults */ }
  }
  for (const key of clothing) {
    const value = saved?.[key];
    if (Number.isInteger(value) && value >= 0 && value < (officeOptions[key]?.length ?? count(key))) base[key] = value;
  }
  return base;
}

export function saveWorkLook(id, look, overrides) {
  const guild = { ...appearance(id, overrides) };
  for (const key of ['skin', 'eyes']) guild[key] = look[key];
  const identitySaved = saveAppearance(id, guild);
  return saveAppearance('office-' + id, Object.fromEntries(clothing.map(k => [k, look[k]]))) && identitySaved;
}
