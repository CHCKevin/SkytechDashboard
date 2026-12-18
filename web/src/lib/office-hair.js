// Keep stored IDs stable: 0 short, 1 straight, 2 ponytail, 3 bun, 4 bob, 5 waves.
const outlines = {
  1: {
    side: 'M-10 109 Q-23 89 -6 86 L12 88 Q40 66 49 54 C37 16 0 10 -28 28 C-64 48 -50 95 -54 139 Q-55 166 -42 165 Q-22 172 -11 155 Q-19 141 -10 109Z',
    back: 'M0 17 C-34 16 -56 43 -55 77 L-58 144 Q-60 167 -43 164 Q-29 172 -16 167 Q9 173 24 168 Q56 170 56 149 L54 77 C54 39 30 17 0 17Z',
  },
  4: {
    side: 'M-22 123 C-73 100 -63 25 -14 20 C16 14 47 30 50 59 Q30 67 16 89 L14 119 L7 112 Q14 82 -9 86 Q-24 103 -6 112 L-13 127Z',
    back: 'M0 18 C-66 18 -84 107 -20 127 Q0 134 21 125 C82 103 62 18 0 18Z',
  },
  5: {
    side: 'M-11 106 Q-25 91 -6 86 L13 88 Q36 74 49 54 C40 22 3 9 -26 25 C-69 45 -43 83 -65 113 Q-80 130 -71 153 Q-63 171 -81 180 Q-62 187 -51 177 Q-42 202 -19 190 Q-30 183 -18 161 Q-4 140 -11 106Z',
    back: 'M0 17 C-33 16 -56 40 -56 77 C-56 116 -78 112 -68 150 Q-61 169 -77 177 Q-65 185 -53 177 Q-45 196 -23 187 Q-15 200 2 193 Q12 202 28 187 Q47 192 55 175 Q70 182 76 167 Q60 166 67 141 C79 117 54 114 54 76 C54 39 34 17 0 17Z',
  },
};

function loose(ctx, style, view, color) {
  const side = view === 2;
  const bob = style === 4;
  const wave = style === 5;
  ctx.translate(side ? 2 : -4, 0);
  if (view === 0) ctx.scale(.96, 1);
  if (view === 1) {
    ctx.translate(-11, 0);
    ctx.scale(.85, 1);
  }
  // Keep the near ear and temple visible in the three-quarter rear view.
  if (view === 3) ctx.clip(new Path2D('M-120 0 H77 Q55 42 37 68 Q29 82 33 115 L58 207 H-120Z'));
  const shape = new Path2D(outlines[style][side ? 'side' : 'back']);
  const shade = ctx.createLinearGradient(0, 16, 0, 190);
  for (const [stop, value] of [[0, 36], [.16, 94], [.28, 55], [.56, 34], [.8, 71], [1, 36]]) {
    shade.addColorStop(stop, color(value));
  }
  ctx.fillStyle = shade;
  ctx.fill(shape);
  ctx.lineWidth = 4;
  ctx.strokeStyle = color(18);
  ctx.stroke(shape);
  ctx.clip(shape);
  const root = side ? 25 : view === 3 ? 17 : 1;
  for (let i = -13; i <= 13; i++) {
    const t = i / 13;
    const x = side ? -33 + t * 41 : t * 63;
    ctx.beginPath();
    ctx.moveTo(root + t * 15, 16);
    ctx.bezierCurveTo(root + t * 49, 22, x, 43, x, 82);
    if (bob) ctx.quadraticCurveTo(x * .95, 110, x * .36, 132);
    else if (wave) {
      ctx.bezierCurveTo(x, 109, x - 18, 112, x - 8, 140);
      ctx.bezierCurveTo(x + 8, 164, x - 18, 178, x - 9, 202);
    } else ctx.quadraticCurveTo(x + (i % 3) * 3, 146, x * .85, 174);
    ctx.globalAlpha = i % 2 ? .38 : .26;
    ctx.strokeStyle = color(i % 2 ? 16 : 153);
    ctx.lineWidth = i % 3 ? 1.6 : 3;
    ctx.stroke();
  }
}

function tied(ctx, bun, view, color) {
  ctx.translate([-30, -41, -40, -30, -3][view], [99, 96, 92, 100, 104][view]);
  // Taper from the dark nape into the bundle, rather than outlining its root.
  const shade = ctx.createLinearGradient(0, -16, 0, bun ? 30 : 90);
  for (const [stop, value] of [[0, 22], [.22, 36], [.48, 82], [.78, 50], [1, 27]]) {
    shade.addColorStop(stop, color(value));
  }
  const shape = new Path2D(bun
    ? 'M5 -15 C-24 -22 -36 8 -19 23 Q-3 38 13 17 Q21 1 5 -15Z'
    : 'M-7 -15 C-34 1 -14 63 -36 91 Q8 69 11 8 Q12 -9 6 -15Z');
  ctx.fillStyle = shade;
  ctx.fill(shape);
  ctx.strokeStyle = color(20);
  ctx.lineWidth = 2;
  ctx.stroke(shape);
  ctx.clip(shape);
  for (let i = -3; i <= 3; i++) {
    ctx.beginPath();
    if (bun) {
      ctx.moveTo(-26, 10 + i * 4);
      ctx.quadraticCurveTo(-4, i * 8 - 13, 17, 7 + i * 3);
    } else {
      ctx.moveTo(0, -8);
      ctx.bezierCurveTo(i * 7, 15, i * 4, 58, -32, 88);
    }
    ctx.strokeStyle = color(i % 2 ? 103 : 25);
    ctx.globalAlpha = .46;
    ctx.stroke();
  }
  if (!bun) {
    ctx.fillStyle = '#282432';
    ctx.fillRect(-20, 1, 38, 6);
  }
}

// Draw behind the face in front views; loose hair replaces the side silhouette.
export function officeHair(ctx, style, tone, view, foreground) {
  if (!style) return;
  const isLoose = !!outlines[style];
  if (foreground !== (view >= (isLoose ? 2 : 3))) return;
  const color = light => 'rgb(' + tone.map(c => Math.round(c * light)).join(',') + ')';
  ctx.save();
  if (isLoose) loose(ctx, style, view, color);
  else tied(ctx, style === 3, view, color);
  ctx.restore();
}
