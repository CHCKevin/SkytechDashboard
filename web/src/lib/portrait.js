import { lookIndices } from '../art/assets/character.js';
import { EYE, OUTLINE, RAMPS } from '../art/style.js';
import { toArt } from '../art/svg.js';

const WIDTH = 48;
const HEIGHT = 72;
const cache = new Map();

// 狀態頁專用約三頭身站姿，沿用大廳造型與色盤，獨立重畫身體輪廓。
export function portraitFor(userId) {
  if (cache.has(userId)) return cache.get(userId);
  const look = lookIndices(userId);
  const hair = RAMPS[`hair${look.hairColor}`];
  const skin = RAMPS[`skin${look.skin}`];
  const cloth = RAMPS[`cloth${look.cloth}`];
  const accent = RAMPS[`accent${look.accent}`];
  const { pants, boots, paper, metal } = RAMPS;
  const pixels = new Uint8Array(WIDTH * HEIGHT);
  const dot = (x, y, color) => {
    if (x >= 0 && x < WIDTH && y >= 0 && y < HEIGHT) pixels[y * WIDTH + x] = color;
  };
  const rect = (x, y, width, height, color) => {
    for (let dy = 0; dy < height; dy++) for (let dx = 0; dx < width; dx++) dot(x + dx, y + dy, color);
  };
  const line = (x0, y0, x1, y1, color) => {
    const steps = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0));
    for (let i = 0; i <= steps; i++) {
      const t = steps ? i / steps : 0;
      dot(Math.round(x0 + (x1 - x0) * t), Math.round(y0 + (y1 - y0) * t), color);
    }
  };
  const polygon = (points, color) => {
    const minY = Math.min(...points.map(p => p[1]));
    const maxY = Math.max(...points.map(p => p[1]));
    for (let y = minY; y <= maxY; y++) {
      const edges = [];
      for (let i = 0; i < points.length; i++) {
        const [ax, ay] = points[i];
        const [bx, by] = points[(i + 1) % points.length];
        if ((ay <= y && by > y) || (by <= y && ay > y)) edges.push(ax + (y - ay) * (bx - ax) / (by - ay));
      }
      edges.sort((a, b) => a - b);
      for (let i = 0; i + 1 < edges.length; i += 2) line(Math.ceil(edges[i]), y, Math.floor(edges[i + 1]), y, color);
    }
    for (let i = 0; i < points.length; i++) line(...points[i], ...points[(i + 1) % points.length], color);
  };

  // 長髮在背後垂落，由臉、衣領及手臂遮擋。
  if (look.hair === 'long') {
    polygon([[14, 10], [33, 10], [35, 21], [35, 34], [31, 38], [28, 27], [18, 27], [15, 37], [12, 34], [12, 21]], hair[0]);
    line(13, 20, 13, 32, hair[1]);
    line(33, 19, 33, 33, hair[1]);
    line(14, 24, 14, 35, hair[2]);
  }

  // 腰部到腳踝約 19 格，雙腿中央透空，不沿用坐姿膝蓋。
  polygon([[17, 47], [22, 47], [21, 58], [21, 64], [16, 64], [16, 56]], pants[0]);
  polygon([[26, 47], [31, 47], [32, 56], [31, 64], [26, 64], [27, 58]], pants[0]);
  polygon([[18, 49], [22, 49], [21, 57], [20, 61], [17, 61]], pants[1]);
  polygon([[27, 49], [30, 49], [31, 57], [30, 61], [27, 61]], pants[1]);
  line(18, 55, 20, 55, pants[0]);
  line(28, 56, 30, 56, pants[0]);
  for (const x of [16, 26]) {
    polygon([[x, 61], [x + 5, 61], [x + 6, 65], [x + 6, 68], [x - 2, 68], [x - 2, 66], [x, 64]], boots[0]);
    rect(x, 62, 5, 2, boots[1]);
    line(x - 1, 66, x + 4, 66, boots[1]);
    rect(x + 1, 62, 2, 1, accent[0]);
  }

  // 收窄肩膀，袖子與前臂自然下垂，手掌落在大腿上緣。
  polygon([[16, 30], [13, 31], [12, 35], [12, 41], [15, 42], [17, 35]], cloth[0]);
  polygon([[31, 30], [34, 31], [35, 35], [35, 41], [32, 42], [30, 35]], cloth[0]);
  line(14, 32, 13, 38, cloth[2]);
  line(33, 32, 34, 38, cloth[1]);
  polygon([[12, 40], [15, 41], [14, 47], [11, 47]], skin[0]);
  polygon([[32, 41], [35, 40], [36, 47], [33, 47]], skin[0]);
  line(13, 41, 12, 46, skin[1]);
  line(33, 41, 34, 46, skin[1]);
  polygon([[11, 46], [14, 46], [15, 49], [13, 51], [11, 50], [10, 48]], skin[1]);
  polygon([[33, 46], [36, 46], [37, 48], [36, 50], [34, 51], [32, 49]], skin[1]);
  dot(11, 47, skin[2]);
  dot(33, 48, skin[0]);
  dot(14, 49, skin[0]);
  dot(36, 49, skin[0]);
  line(12, 40, 15, 41, paper[0]);
  line(32, 41, 35, 40, paper[0]);

  // 冒險者上衣：交疊衣領、前襟、腰帶與布料折線。
  polygon([[20, 28], [27, 28], [31, 31], [30, 39], [31, 47], [27, 49], [17, 48], [16, 45], [17, 37], [16, 31]], cloth[0]);
  polygon([[20, 30], [27, 30], [29, 33], [28, 40], [30, 46], [25, 47], [18, 46], [19, 39], [18, 32]], cloth[1]);
  polygon([[19, 32], [22, 33], [21, 40], [18, 43], [19, 37]], cloth[2]);
  line(26, 34, 27, 41, cloth[0]);
  line(19, 44, 22, 43, cloth[2]);
  line(27, 44, 29, 46, cloth[0]);
  rect(21, 26, 6, 5, skin[0]);
  rect(22, 26, 4, 4, skin[1]);
  polygon([[20, 29], [23, 31], [22, 34], [18, 31]], paper[1]);
  polygon([[27, 29], [24, 31], [25, 34], [29, 31]], paper[0]);
  line(23, 34, 23, 44, cloth[0]);
  dot(24, 36, accent[1]);
  dot(24, 40, accent[1]);
  line(17, 45, 30, 45, boots[0]);
  rect(22, 44, 4, 3, accent[0]);
  rect(23, 45, 2, 1, accent[1]);
  polygon([[28, 46], [30, 46], [31, 51], [28, 50]], accent[0]);
  line(29, 47, 30, 49, accent[1]);

  // 約 23 格高的柔和臉型，大眼保留眼白、虹膜與眼神光。
  polygon([[17, 5], [27, 4], [32, 7], [34, 12], [33, 21], [30, 25], [26, 27], [21, 27], [17, 25], [13, 21], [12, 13], [14, 8]], look.hair === 'bald' ? skin[0] : hair[0]);
  polygon([[18, 9], [29, 9], [32, 14], [32, 21], [29, 25], [26, 27], [21, 27], [17, 24], [14, 20], [14, 14]], skin[0]);
  polygon([[18, 10], [28, 10], [31, 14], [30, 22], [27, 25], [21, 25], [17, 22], [15, 18], [16, 13]], skin[1]);
  line(17, 15, 18, 13, skin[2]);
  line(16, 22, 18, 23, skin[2]);
  for (const x of [17, 27]) {
    line(x - 1, 16, x + 3, 16, EYE);
    rect(x, 17, 4, 4, paper[2]);
    rect(x + 1, 17, 3, 4, hair[0]);
    rect(x + 2, 18, 2, 3, EYE);
    dot(x + 1, 17, paper[2]);
    dot(x + 2, 20, hair[2]);
    line(x, 14, x + 3, 14, hair[0]);
  }
  dot(24, 21, skin[2]);
  dot(25, 22, skin[0]);
  line(22, 24, 24, 24, skin[0]);
  dot(23, 25, skin[2]);

  if (look.hair === 'bald') {
    polygon([[17, 6], [27, 5], [31, 8], [32, 12], [14, 12], [15, 9]], skin[1]);
    line(18, 7, 23, 6, skin[2]);
    line(17, 8, 20, 7, skin[2]);
    line(13, 15, 14, 20, hair[0]);
    line(32, 15, 33, 20, hair[0]);
  } else {
    // 髮束採成組亮面與斜向瀏海，避免規律直條紋。
    polygon([[13, 15], [12, 11], [14, 7], [19, 4], [27, 4], [32, 7], [34, 12], [33, 17], [30, 13], [28, 11], [26, 15], [24, 10], [21, 14], [20, 10], [17, 14], [16, 12]], hair[1]);
    polygon([[15, 9], [19, 6], [25, 5], [29, 7], [23, 7], [19, 10], [17, 12]], hair[2]);
    line(15, 10, 14, 15, hair[0]);
    line(29, 8, 32, 12, hair[0]);
    line(22, 7, 20, 10, hair[0]);
    line(27, 9, 26, 12, hair[0]);
    const crownVisible = look.hat === 'none' || look.hat === 'band';
    if (look.hair === 'spiky' && crownVisible) {
      polygon([[12, 10], [13, 4], [18, 6], [21, 1], [24, 5], [29, 2], [30, 7], [35, 7], [33, 12], [29, 9], [25, 7], [19, 8]], hair[1]);
      line(20, 5, 21, 3, hair[2]);
      line(27, 6, 28, 4, hair[2]);
      line(14, 7, 16, 7, hair[2]);
    } else if (look.hair === 'bun' && crownVisible) {
      polygon([[25, 3], [26, 1], [30, 1], [32, 3], [31, 6], [27, 6]], hair[0]);
      rect(27, 2, 3, 2, hair[2]);
      line(26, 6, 30, 6, accent[1]);
    } else if (look.hair === 'long') {
      line(12, 15, 12, 25, hair[1]);
      line(34, 15, 34, 27, hair[1]);
    }
  }

  // 各頭飾沿用原抽選與配件色，重畫以符合新的頭部比例。
  switch (look.hat) {
    case 'wizard':
      polygon([[17, 8], [22, 1], [26, 2], [29, 8], [34, 10], [32, 12], [14, 12], [11, 10]], accent[0]);
      polygon([[18, 8], [22, 2], [24, 3], [25, 8]], accent[1]);
      line(16, 9, 30, 9, boots[0]);
      dot(24, 6, paper[2]);
      break;
    case 'helmet':
      polygon([[13, 11], [14, 7], [18, 4], [29, 4], [33, 8], [34, 11], [32, 15], [30, 12], [16, 12], [14, 15]], accent[0]);
      polygon([[15, 9], [18, 6], [28, 6], [31, 9]], accent[1]);
      line(23, 5, 23, 11, metal[2]);
      line(15, 11, 31, 11, metal[0]);
      break;
    case 'hood':
      polygon([[12, 17], [12, 10], [15, 6], [21, 3], [28, 4], [33, 8], [35, 14], [34, 24], [30, 27], [31, 19], [31, 13], [27, 9], [19, 9], [15, 14], [15, 22], [17, 26], [13, 24]], cloth[0]);
      line(14, 10, 20, 6, cloth[2]);
      line(20, 6, 27, 6, cloth[1]);
      line(13, 15, 14, 22, cloth[1]);
      line(33, 13, 33, 22, cloth[1]);
      break;
    case 'band':
      polygon([[13, 11], [18, 10], [29, 10], [33, 12], [33, 14], [28, 12], [17, 12], [13, 13]], accent[0]);
      line(16, 11, 29, 11, accent[1]);
      rect(29, 11, 2, 2, metal[2]);
      break;
    case 'cap':
      polygon([[13, 10], [15, 6], [20, 4], [29, 5], [32, 8], [32, 11]], accent[0]);
      polygon([[15, 9], [18, 6], [26, 6], [28, 9]], accent[1]);
      polygon([[13, 11], [33, 10], [36, 12], [32, 14], [25, 13], [13, 13]], accent[0]);
      line(15, 11, 30, 11, accent[1]);
      break;
  }

  // 細外輪廓，內部用各材質暗色收邊。
  const body = pixels.slice();
  for (let y = 1; y < HEIGHT - 1; y++) for (let x = 1; x < WIDTH - 1; x++) {
    const i = y * WIDTH + x;
    if (!body[i] && (body[i - 1] || body[i + 1] || body[i - WIDTH] || body[i + WIDTH])) pixels[i] = OUTLINE;
  }
  const art = toArt({ width: WIDTH, height: HEIGHT, pixels });
  cache.set(userId, art);
  return art;
}
