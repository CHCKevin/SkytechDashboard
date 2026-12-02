import { character, lookIndices } from '../art/assets/character.js';
import { EYE, OUTLINE, RAMPS } from '../art/style.js';
import { toArt } from '../art/svg.js';

const WIDTH = 48;
const HEIGHT = 72;
const cache = new Map();

// 保留大廳角色的樣板與抽選結果，在三倍細格上重畫材質、五官和衣服細節。
// 外框重新以一格描邊，不把原本的一格粗框放大成三格。
export function portraitFor(userId) {
  if (cache.has(userId)) return cache.get(userId);
  const look = lookIndices(userId);
  const variant = { ...look, status: 'working', facing: 'front', frame: 0 };
  const rows = character.rows(variant);
  const slots = character.slots(variant);
  const pixels = new Uint8Array(WIDTH * HEIGHT);
  const material = Array(WIDTH * HEIGHT).fill('.');
  const ramp = slot => RAMPS[slots[slot] ?? slot];
  const ink = char => {
    const entry = character.legend[char];
    return entry === 'eye' ? EYE : ramp(entry[0])[entry[1]];
  };
  const at = (x, y) => y * WIDTH + x;
  const inside = (x, y) => x >= 0 && x < WIDTH && y >= 0 && y < HEIGHT;
  const is = (x, y, chars) => inside(x, y) && chars.includes(material[at(x, y)]);
  const put = (x, y, color, chars) => {
    if (inside(x, y) && (!chars || is(x, y, chars))) pixels[at(x, y)] = color;
  };
  const line = (x, y, length, color, chars) => {
    for (let dx = 0; dx < length; dx++) put(x + dx, y, color, chars);
  };

  for (let y = 0; y < HEIGHT; y++) for (let x = 0; x < WIDTH; x++) {
    const char = rows[Math.floor(y / 3)][Math.floor(x / 3)];
    material[at(x, y)] = char;
    if (char !== '.') pixels[at(x, y)] = ink(char);
  }

  // 頂左受光：髮束以成組的細線呈現，臉頰和衣料的邊緣則用一格明暗收邊。
  for (let y = 3; y < 66; y++) for (let x = 3; x < 45; x++) {
    const char = material[at(x, y)];
    if ('HhI'.includes(char)) {
      const strand = (x + Math.floor(y / 8)) % 6;
      if (strand === 1 && y % 9 < 6) put(x, y, ramp('hair')[2]);
      if (strand === 4 && y % 9 < 7) put(x, y, ramp('hair')[0]);
    }
    if ('SsK'.includes(char)) {
      if (!is(x - 1, y, 'SsKE') || !is(x, y + 1, 'SsKE')) put(x, y, ramp('skin')[0]);
      else if (x < 23 && !is(x, y - 1, 'SsKE')) put(x, y, ramp('skin')[2]);
    }
    if ('CcD'.includes(char)) {
      if (!is(x + 1, y, 'CcD') || !is(x, y + 1, 'CcD')) put(x, y, ramp('cloth')[0]);
      else if (!is(x, y - 1, 'CcD')) put(x, y, ramp('cloth')[2]);
    }
    if ('Aa'.includes(char)) {
      if (!is(x, y - 1, 'Aa')) put(x, y, ramp('accent')[1]);
      else if (!is(x + 1, y, 'Aa')) put(x, y, ramp('accent')[0]);
    }
  }

  // 眼睛保留原位置；縮窄下緣、增加眼神光，避免放大後像兩塊實心方格。
  for (const eyeX of [15, 30]) {
    put(eyeX, 21, ramp('skin')[1], 'E');
    put(eyeX + 2, 26, ramp('skin')[1], 'E');
    put(eyeX + 1, 22, RAMPS.paper[2], 'E');
    line(eyeX - 1, 19, 4, ramp('hair')[0], 'SsK');
  }
  // 鼻樑、鼻翼、嘴角與下唇都限定在膚色區，不覆蓋長髮或頭飾。
  line(23, 26, 2, ramp('skin')[2], 'SsK');
  put(25, 27, ramp('skin')[0], 'SsK');
  line(23, 28, 3, ramp('skin')[0], 'SsK');
  line(21, 31, 6, ramp('skin')[0], 'SsK');
  line(23, 32, 3, ramp('skin')[2], 'SsK');
  line(11, 28, 3, ramp('skin')[2], 'SsK');
  line(34, 28, 3, ramp('skin')[0], 'SsK');

  // 對稱衣領、前襟、肩線與袖口；配件色沿用角色既有色盤。
  for (let offset = 0; offset < 5; offset++) {
    line(16 + offset, 36 + Math.floor(offset / 2), 2, ramp('cloth')[2], 'CcD');
    line(30 - offset, 36 + Math.floor(offset / 2), 2, ramp('cloth')[0], 'CcD');
  }
  for (let y = 40; y < 48; y++) put(24, y, ramp('cloth')[0], 'CcD');
  put(25, 41, ramp('accent')[1], 'CcD');
  put(25, 45, ramp('accent')[1], 'CcD');
  line(9, 40, 8, ramp('cloth')[2], 'CcD');
  line(32, 41, 7, ramp('cloth')[0], 'CcD');
  for (const x of [5, 38]) {
    line(x, 46, 5, ramp('accent')[0], 'CcD');
    line(x, 47, 5, ramp('accent')[1], 'CcD');
  }
  line(13, 45, 5, ramp('cloth')[0], 'CcD');
  line(29, 46, 5, ramp('cloth')[2], 'CcD');
  line(17, 47, 4, ramp('cloth')[2], 'CcD');

  // 腰帶、扣環、褲縫與靴口，保留原本坐姿的膝蓋與靴子輪廓。
  line(6, 49, 36, RAMPS.boots[0], 'Pp');
  line(22, 49, 4, ramp('accent')[1], 'Pp');
  line(22, 50, 4, ramp('accent')[0], 'Pp');
  for (const x of [10, 35]) for (let y = 53; y < 60; y++) put(x, y, RAMPS.pants[0], 'Pp');
  for (const x of [4, 31]) {
    line(x, 60, 10, ramp('accent')[0], 'Bb');
    line(x + 1, 61, 8, RAMPS.boots[0], 'Bb');
    line(x + 1, 63, 7, RAMPS.boots[1], 'Bb');
    line(x, 65, 11, RAMPS.boots[0], 'Bb');
  }

  // 尖帽縫線、盔甲中線與帽帶皆受材質遮罩限制，不會畫到臉上。
  if (look.hat === 'wizard' || look.hat === 'helmet') {
    for (let y = 4; y < 12; y++) put(23, y, ramp('accent')[0], 'Aa');
    line(16, 10, 8, ramp('accent')[1], 'Aa');
  }
  if (look.hat === 'band' || look.hat === 'cap') {
    line(9, look.hat === 'band' ? 13 : 10, 28, ramp('accent')[1], 'Aa');
  }

  // 用高解析度輪廓的對角轉角各退一格，再描一格外框。
  const body = pixels.slice();
  for (let y = 1; y < HEIGHT - 1; y++) for (let x = 1; x < WIDTH - 1; x++) {
    if (!body[at(x, y)]) continue;
    if ((!body[at(x - 1, y)] && !body[at(x, y - 1)])
      || (!body[at(x + 1, y)] && !body[at(x, y - 1)])
      || (!body[at(x - 1, y)] && !body[at(x, y + 1)])
      || (!body[at(x + 1, y)] && !body[at(x, y + 1)])) pixels[at(x, y)] = 0;
  }
  const silhouette = pixels.slice();
  for (let y = 1; y < HEIGHT - 1; y++) for (let x = 1; x < WIDTH - 1; x++) {
    if (silhouette[at(x, y)]) continue;
    if (silhouette[at(x - 1, y)] || silhouette[at(x + 1, y)]
      || silhouette[at(x, y - 1)] || silhouette[at(x, y + 1)]) pixels[at(x, y)] = OUTLINE;
  }
  const art = toArt({ width: WIDTH, height: HEIGHT, pixels });
  cache.set(userId, art);
  return art;
}
