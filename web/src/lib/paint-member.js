import { costume } from './costume.js';
import heroUrl from '../art/hero.png';
import hatsUrl from '../art/hats.png';

let sources;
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

export async function paint(canvas, look, direction, format, active) {
  if (!Image.prototype.decode) return;
  sources ??= Promise.all([load(heroUrl), load(hatsUrl)]);
  const [hero, hats] = await sources;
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
  const data = pixels.data;
  for (let i = 0; i < data.length; i += 4) {
    if (!data[i + 3]) continue;
    const r = data[i], g = data[i + 1], b = data[i + 2];
    if (Math.max(r, g, b) < 42 || (b > 200 && g > 180 && r < 90)) continue;
    const part = region(Math.floor(i / (layer.width * 4)) * 2, seated, r, g, b);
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
  const dress = costume(out, look, colors, view, seated);
  dress.locks();
  out.drawImage(layer, -132, 0, 264, height);
  if (!seated) dress.clothes();
  out.restore();
  if (look.hat) {
    const i = look.hat - 1;
    const width = i >= 6 && i < 12 ? 200 : 158;
    const cx = [0, -9, -5, 2, 0][view];
    out.drawImage(hats, [4, 110, 210, 314, 418, 522][i % 6], Math.floor(i / 6) * 103 + 10,
      101, 85, cx - width / 2, -height - 32, width, 124);
  }
  if (seated) thumbnail(canvas, target, format === 'bust');
}
