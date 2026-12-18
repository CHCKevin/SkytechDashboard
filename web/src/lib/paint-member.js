import { officeHair } from './office-hair.js';
import { drawCap } from './office-cap.js';
import { costume } from './costume.js';
import heroUrl from '../art/hero.png';
import hatsUrl from '../art/hats.png';

import employeeUrl from '../art/employee.png';
const hairTones = [
  [.52,.50,.54], [.78,.59,.49], [1.07,.66,.47],
  [1.34,.98,.68], [.91,.81,.73], [1.49,1.48,1.49],
];
let sources;
let employee;
function load(url) {
  const image = new Image();
  image.src = url;
  return image.decode().then(() => image);
}

// Source coordinates in the original 1536 x 1024 character sheet.
const centers = [170, 474, 762, 1069, 1375];
function region(y, seated, r, g, b) {
  if (y < 111 && b > r && b > g && y > 87) return 'eyes';
  if (r > 160 && g > 85 && b > 65 && r > b && g > b && b > r * .39) return 'skin';
  if (y < 134) return 'hair';
  if (r > 130 && g > 90 && b < g * .72 && g > r * .55) return 'trim';
  if (y < 237 && r > g * 1.7 && b < r * .4) return 'scarf';
  if (g > r && b > r) return 'coat';
  if (y > (seated ? 335 : 400)) return 'boots';
  if (y > 250 && b > g) return 'pants';
  return 'belt';
}

// Bounds are relative to each sprite centre. The exposed forehead moves
// from the left of the part to the right temple as the head turns.
const forehead = [
  [-40, 39, 54], [0, 43, 52], [20, 55, 54], [26, 51, 76], [0, 0, 135]
];
function officeHead(x, y, view, r, g, b) {
  const [left, right, top] = forehead[view];
  if (y < top || (y < 85 && (x < left || x > right))) return 'hair';
  if (y > 82 && y < 109 && b > r && b > g) return 'eyes';
  // Keep the warmer, brighter skin and its shadows separate from brown hair.
  if (r > 165 && g > 92 && r > b && g > b && r - g < 108) return 'skin';
  if (r > 96 && r > g * 1.35 && g > b * 1.25 && y > 80) return 'skin';
  return 'hair';
}

// Retain painted shadows and highlights, with eight hue families and four tones.
function dye(part, index) {
  if (part === 'skin') return [1, .69 + index % 4 * .036, .51 + index % 4 * .048]
    .map(v => v * (1.19 - Math.floor(index / 4) * .096));
  const angle = index % 8 * Math.PI / 4;
  const tone = Math.floor(index / 8);
  return [0, 1, 2].map(channel =>
    (.84 + tone * .14) * (1 + (.68 - tone * .13) * Math.cos(angle - channel * Math.PI * 2 / 3)));
}

function surface(width, height) {
  return Object.assign(document.createElement('canvas'), { width, height });
}

// Compose at 3x so the face, hat brim and shoulders share one final downsample.
function thumbnail(canvas, source, bust) {
  const frame = surface(bust ? 96 : 144, bust ? 144 : 216);
  const ctx = frame.getContext('2d');
  if (bust) {
    ctx.drawImage(source, 20, 91, 104, 36, 0, 114, 96, 30);
    ctx.drawImage(source, 28, 0, 88, 52, 0, 0, 96, 60);
    ctx.drawImage(source, 33, 52, 78, 41, 0, 60, 96, 57);
  } else {
    ctx.drawImage(source, 0, 91, 144, 125, 5, 134, 134, 82);
    ctx.drawImage(source, 23, 0, 98, 93, 0, 0, 144, 139);
  }
  const output = canvas.getContext('2d');
  output.clearRect(0, 0, canvas.width, canvas.height);
  output.imageSmoothingQuality = 'high';
  output.drawImage(frame, 0, 0, canvas.width, canvas.height);
}

export async function paint(canvas, look, direction, format, active, office = false) {
  if (!Image.prototype.decode) return;
  if (office) employee ??= load(employeeUrl).catch(error => { employee = null; throw error; });
  else sources ??= Promise.all([load(heroUrl), load(hatsUrl)]);
  const [hero, hats] = office ? [await employee] : await sources;
  if (!active()) return;
  const seated = format !== 'portrait';
  const view = Math.min(direction, 8 - direction);
  const height = seated ? 424 : 510;
  const top = seated ? 574 : 12;
  const left = centers[view] - 132;
  const layer = surface(132, height / 2);
  const ctx = layer.getContext('2d');
  ctx.drawImage(hero, left / 2, top / 2, 132, height / 2, 0, 0, 132, height / 2);
  const pixels = ctx.getImageData(0, 0, 132, height / 2);
  const colors = Object.fromEntries(Object.entries(look).map(([key, value]) => [key, dye(key, value)]));
  if (office) colors.hair = hairTones[look.hair];
  const data = pixels.data;
  for (let i = 0; i < data.length; i += 4) {
    if (!data[i + 3]) continue;
    const r = data[i], g = data[i + 1], b = data[i + 2];
    if (Math.max(r, g, b) < 42 || (b > 200 && g > 180 && r < 90)) continue;
    const y = Math.floor(i / (layer.width * 4)) * 2;
    let part = region(y, seated, r, g, b);
    if (office && y < 132) {
      const x = ((i / 4) % layer.width) * 2 - 132;
      part = officeHead(x, y, view, r, g, b);
    }
    if (office && y > (seated ? 330 : 360)) part = y > (seated ? 380 : 466) ? 'boots' : 'pants';
    const light = (r + g + b + Math.max(r, g, b)) / 4;
    for (let c = 0; c < 3; c++) data[i + c] = light * colors[part][c];
  }
  ctx.putImageData(pixels, 0, 0);
  const target = seated ? surface(144, 216) : canvas;
  const out = target.getContext('2d');
  if (seated) out.imageSmoothingQuality = 'high';
  out.resetTransform();
  out.clearRect(0, 0, target.width, target.height);
  if (direction > 4) { out.translate(target.width, 0); out.scale(-1, 1); }
  const scale = target.height / (height + 78);
  out.translate(target.width / 2, target.height - 2);
  out.scale(scale, scale);
  out.save();
  out.translate(0, -height);
  const dress = office ? null : costume(out, look, colors, view, seated);
  if (office) officeHair(out, look.hairStyle, colors.hair, view, false);
  dress?.locks();
  out.drawImage(layer, -132, 0, 264, height);
  if (office) {
    officeHair(out, look.hairStyle, colors.hair, view, true);
    if (look.cap) drawCap(out, look.cap, view);
    drawAccessories(out, look.hat, view, look.cap);
  }
  else if (!seated) dress.clothes();
  out.restore();
  if (!office && look.hat) {
    const i = look.hat - 1;
    const width = i >= 6 && i < 12 ? 200 : 158;
    const cx = [0, -9, -5, 2, 0][view];
    out.drawImage(hats, [4, 110, 210, 314, 418, 522][i % 6], Math.floor(i / 6) * 103 + 10,
      101, 85, cx - width / 2, -height - 32, width, 124);
  }
  if (seated) thumbnail(canvas, target, format === 'bust');
}

function drawAccessories(ctx, accessory, view, cap) {
  if (!accessory) return;
  const x = [-3, -8, 0, 0, 0][view];
  ctx.translate(x, 0);
  ctx.strokeStyle = '#30313a';
  ctx.lineWidth = 3;
  if ((accessory & 1) && view < 3) {
    const eyes = [[-18, 20], [4, 34], [38]][view];
    ctx.beginPath();
    for (const eye of eyes) ctx.roundRect(eye - 14, 84, 28, 22, 7);
    ctx.stroke();
    ctx.fillStyle = '#b4e7ff33';
    ctx.fill();
    ctx.fillStyle = '#15233a';
    if (view < 2) ctx.fillRect(eyes[0] + 14, 90, eyes[1] - eyes[0] - 28, 4);
    if (view) ctx.fillRect(-22, 88, eyes[0] + 8, 4);
  }
  if (accessory & 2) {
    ctx.translate([0, -5, -6, 0, 0][view], 0);
    const radius = [50, 41, 5, 43, 49][view];
    ctx.beginPath();
    if (cap) {
      ctx.moveTo(-radius, 90);
      ctx.lineTo(-radius, 62);
      if (view !== 2) {
        ctx.moveTo(radius, 90);
        ctx.lineTo(radius, 62);
      }
    } else {
      ctx.ellipse(0, 90, radius, 72, 0, Math.PI, Math.PI * 2);
    }
    ctx.lineWidth = 6;
    ctx.stroke();
    for (const side of (view === 2 ? [-1] : [-1, 1])) {
      ctx.fillStyle = '#15233a';
      ctx.beginPath();
      ctx.roundRect(side * radius - 9, 79, 18, 31, 8);
      ctx.fill();
      ctx.fillStyle = '#687583';
      ctx.beginPath();
      ctx.roundRect(side * radius - 5, 84, 10, 20, 5);
      ctx.fill();
    }
  }
}
