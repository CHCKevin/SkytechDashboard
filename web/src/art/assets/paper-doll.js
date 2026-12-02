import { EYE, OUTLINE, RAMPS } from '../style.js';

export const PAPER_DOLL_SIZE = [64, 96];
export function normalizeDirection(value = 0) {
  return Number.isFinite(value) ? ((Math.round(value) % 8) + 8) % 8 : 0;
}

// Original eight-view paper doll. Each view has its own anatomy and layer order.
// Coordinates use a 64×96 art grid; all colors are existing shared palette indices.
export function renderPaperDoll(look, requestedDirection = 0) {
  const [W, H] = PAPER_DOLL_SIZE;
  const direction = normalizeDirection(requestedDirection);
  const mirror = direction > 4;
  const view = mirror ? 8 - direction : direction;
  const diagonal = view === 1 || view === 3;
  const rear = view >= 3, side = view === 2;
  const long = look.hair === 'long';
  const hat = look.hat;
  const skin = RAMPS[`skin${look.skin}`];
  const hair = RAMPS[`hair${look.hairColor}`];
  const cloth = RAMPS[`cloth${look.cloth}`];
  const accent = RAMPS[`accent${look.accent}`];
  const C = {
    ink: OUTLINE, skin0: skin[0], skin: skin[1], skin1: skin[2],
    hair0: hair[0], hair: hair[1], hair1: hair[2],
    cloth0: cloth[0], cloth: cloth[1], cloth1: cloth[2],
    pants0: RAMPS.pants[0], pants: RAMPS.pants[1], pants1: RAMPS.pants[1],
    boot0: RAMPS.boots[0], boot: RAMPS.boots[1], boot1: RAMPS.wood_walnut[2],
    paper: RAMPS.paper[1], paper0: RAMPS.paper[0], accent0: accent[0], accent: accent[1],
    white: RAMPS.paper[2], eye: EYE, iris: RAMPS.wood_walnut[0], metal: RAMPS.metal[2]
  };
  const pixels = new Uint8Array(W * H);
  const dot = (x, y, color) => { x = Math.round(x); y = Math.round(y); if (mirror) x = W - 1 - x; if (x >= 0 && x < W && y >= 0 && y < H) pixels[y * W + x] = color; };
  const line = (x0, y0, x1, y1, color) => {
    const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0));
    for (let i = 0; i <= n; i++) { const t = n ? i / n : 0; dot(x0 + (x1 - x0) * t, y0 + (y1 - y0) * t, color); }
  };
  const rect = (x, y, w, h, color) => { for (let yy = y; yy < y + h; yy++) for (let xx = x; xx < x + w; xx++) dot(xx, yy, color); };
  const poly = (points, color) => {
    const y0 = Math.ceil(Math.min(...points.map(p => p[1]))), y1 = Math.floor(Math.max(...points.map(p => p[1])));
    for (let y = y0; y <= y1; y++) {
      const crossings = [];
      for (let i = 0; i < points.length; i++) {
        const [ax, ay] = points[i], [bx, by] = points[(i + 1) % points.length];
        if ((ay <= y && by > y) || (by <= y && ay > y)) crossings.push(ax + (y - ay) * (bx - ax) / (by - ay));
      }
      crossings.sort((a, b) => a - b);
      for (let i = 0; i + 1 < crossings.length; i += 2) line(Math.ceil(crossings[i]), y, Math.floor(crossings[i + 1]), y, color);
    }
    points.forEach((p, i) => line(...p, ...points[(i + 1) % points.length], color));
  };
  const hairFall = () => {
    if (!long) return;
    poly([[20, 21], [42, 21], [45, 35], [44, 48], [40, 53], [37, 44], [26, 44], [22, 53], [18, 48], [18, 34]], C.hair0);
    line(21, 31, 20, 47, C.hair);
    line(23, 32, 23, 48, C.hair1);
    line(41, 32, 42, 47, C.hair);
  };
  const arm = (x, far = false) => {
    const shift = far ? 1 : 0;
    const left = side ? far : x < 32;
    const shoulder = left ? x + 8 : x - 4;
    // Extend the sleeve cap into the yoke. Its sloping top overlaps the torso,
    // so the shoulder is one fabric silhouette instead of a separate round arm.
    poly(left
      ? [[shoulder, 39], [x + 3, 40], [x, 43], [x - 1, 48], [x, 52], [x + 4, 53], [x + 5, 49], [x + 5, 44], [shoulder, 42]]
      : [[shoulder, 39], [x + 1, 40], [x + 4, 43], [x + 5, 48], [x + 4, 52], [x, 53], [x - 1, 49], [x - 1, 44], [shoulder, 42]], far ? C.cloth0 : C.cloth);
    const sleeveLight = far ? C.cloth : C.cloth1;
    line(shoulder + (left ? -1 : 1), 40, x + 2, 42, sleeveLight);
    line(left ? x : x + 4, 45, left ? x : x + 4, 49, sleeveLight);
    // A short crease under the arm provides depth without an outlined socket.
    line(left ? x + 4 : x, 47, left ? x + 4 : x, 50, C.cloth0);
    line(x, left ? 52 : 53, x + 4, left ? 53 : 52, C.cloth0);
    poly([[x, 54], [x + 4, 54], [x + 4 + shift, 61], [x + 2, 65], [x - 1, 63], [x - 1, 59]], C.skin0);
    line(x + 1, 55, x + 1, 61, C.skin);
    rect(x, 60, 3, 4, far ? C.skin : C.skin1);
    dot(x + 2, 63, C.skin0);
  };
  const leg = (x, narrow = false, far = false) => {
    const width = narrow ? 5 : 7;
    poly([[x, 61], [x + width, 61], [x + width - 1, 77], [x + width - 2, 84], [x - 1, 84], [x - 1, 75]], C.pants0);
    rect(x + 1, 65, Math.max(2, width - 3), 11, far ? C.pants : C.pants1);
    line(x + 1, 73, x + width - 2, 74, C.pants);
    poly([[x - 1, 80], [x + width - 2, 80], [x + width - 1, 86], [x + width + (side ? 3 : 0), 88], [x + width + (side ? 3 : 0), 90], [x - 3, 90], [x - 3, 87]], C.boot0);
    rect(x, 81, width - 2, 3, C.boot);
    line(x - 1, 87, x + width - 1, 87, C.boot);
    rect(x + 1, 82, 2, 1, C.boot1);
  };

  // Direction-specific body widths, stance, shoulders, and depth ordering.
  if (!rear) hairFall();
  if (side) {
    leg(26, true, true);
    arm(24, true);
    // A small leather pack makes the profile's back side unambiguous.
    poly([[21, 42], [26, 41], [28, 47], [26, 59], [20, 58], [19, 47]], C.boot0);
    rect(21, 46, 4, 9, C.boot);
    line(21, 47, 24, 47, C.boot1);
    leg(33, true);
    poly([[29, 38], [36, 39], [40, 44], [38, 54], [40, 62], [27, 64], [26, 58], [28, 47]], C.cloth0);
    poly([[31, 41], [36, 42], [37, 47], [35, 56], [38, 60], [29, 61], [29, 48]], C.cloth);
    line(35, 45, 36, 52, C.cloth1);
    line(27, 60, 39, 60, C.boot0);
    rect(36, 59, 3, 3, C.boot1);
    arm(34);
  } else {
    const dx = diagonal ? 2 : 0;
    leg(24 + dx, diagonal, diagonal && rear);
    leg(36, diagonal);
    if (diagonal) arm(rear ? 20 : 23, true);
    if (!diagonal) { arm(18); arm(42); }
    poly([[26 + dx, 38], [37, 38], [42, 43], [40, 53], [42, 62], [37, 65], [24 + dx, 64], [22 + dx, 59], [24 + dx, 49], [22 + dx, 43]], C.cloth0);
    poly([[27 + dx, 41], [36, 41], [39, 44], [37, 54], [40, 61], [34, 63], [25 + dx, 61], [27 + dx, 53], [25 + dx, 44]], C.cloth);
    line(27 + dx, 44, 26 + dx, 53, C.cloth1);
    line(26 + dx, 58, 29 + dx, 57, C.cloth1);
    line(36, 54, 38, 58, C.cloth0);
    if (rear) {
      line(31 + dx, 43, 32 + dx, 59, C.cloth0);
      line(26 + dx, 43, 27 + dx, 54, C.boot0);
      line(37, 43, 37, 55, C.boot0);
      // Backpack overlaps the jacket when the character faces away.
      poly([[27 + dx, 44], [36, 43], [39, 48], [38, 58], [28 + dx, 59], [26 + dx, 54]], C.boot0);
      poly([[29 + dx, 46], [35, 45], [37, 49], [36, 56], [29 + dx, 57]], C.boot);
      line(29 + dx, 50, 36, 49, C.boot1);
      rect(32 + dx, 50, 2, 3, C.metal);
    } else {
      rect(29 + dx, 35, 7, 7, C.skin0);
      rect(30 + dx, 36, 4, 5, C.skin);
      poly([[28 + dx, 39], [32 + dx, 42], [30 + dx, 46], [26 + dx, 42]], C.paper);
      poly([[36, 39], [32 + dx, 42], [34 + dx, 46], [39, 42]], C.paper0);
      line(32 + dx, 46, 32 + dx, 58, C.cloth0);
      dot(33 + dx, 49, C.metal);
      dot(33 + dx, 54, C.metal);
    }
    line(23 + dx, 60, 41, 60, C.boot0);
    if (!rear) { rect(31 + dx, 59, 5, 3, C.accent0); rect(32 + dx, 60, 3, 1, C.accent); }
    if (diagonal) arm(rear ? 39 : 41);
  }
  if (rear) hairFall();

  // The head is drawn separately for front, 3/4, profile and back, never flattened/rotated.
  const headShape = side
    ? [[27, 10], [35, 10], [40, 13], [43, 19], [43, 25], [45, 28], [43, 30], [43, 33], [40, 36], [36, 38], [30, 36], [25, 32], [22, 24], [22, 18], [24, 13]]
    : view === 1
      ? [[25, 10], [34, 9], [40, 12], [44, 17], [45, 24], [43, 30], [40, 34], [36, 38], [30, 38], [24, 35], [20, 30], [18, 23], [19, 17], [22, 13]]
    : [[25, 10], [36, 9], [42, 12], [46, 19], [45, 29], [41, 35], [36, 38], [28, 38], [22, 35], [18, 28], [18, 19], [21, 13]];
  poly(headShape, look.hair === 'bald' ? C.skin0 : C.hair0);
  if (!rear) {
    if (side) {
      poly([[32, 17], [39, 17], [42, 21], [42, 26], [44, 28], [42, 30], [42, 33], [39, 35], [36, 37], [31, 34], [28, 29], [28, 23]], C.skin0);
      poly([[33, 18], [38, 18], [41, 22], [41, 26], [43, 28], [41, 30], [40, 33], [36, 35], [32, 32], [30, 27], [31, 22]], C.skin);
      line(36, 20, 39, 20, C.skin1);
      rect(37, 24, 4, 5, C.white);
      rect(38, 24, 3, 5, C.iris);
      rect(39, 25, 2, 3, C.eye);
      dot(38, 24, C.white);
      line(36, 23, 40, 23, C.eye);
      line(37, 21, 40, 21, C.hair0);
      dot(43, 28, C.skin1);
      line(41, 32, 42, 32, C.skin0);
      dot(40, 34, C.skin1);
    } else if (view === 1) {
      // The near cheek and eye stay broader; the far side turns away behind the nose.
      poly([[26, 16], [37, 15], [42, 20], [43, 26], [44, 30], [41, 32], [39, 35], [35, 37], [30, 36], [25, 33], [22, 28], [22, 22]], C.skin0);
      poly([[28, 17], [36, 17], [40, 21], [41, 26], [42, 29], [39, 31], [38, 34], [34, 35], [29, 34], [25, 30], [24, 24]], C.skin);
      line(26, 22, 28, 19, C.skin1);
      rect(28, 25, 5, 6, C.white);
      rect(30, 25, 3, 6, C.iris);
      rect(31, 26, 2, 4, C.eye);
      dot(30, 25, C.white);
      dot(31, 30, C.hair1);
      line(27, 24, 32, 24, C.eye);
      line(28, 22, 32, 21, C.hair0);
      rect(39, 25, 2, 5, C.white);
      rect(40, 25, 1, 5, C.iris);
      line(40, 26, 40, 28, C.eye);
      dot(39, 25, C.white);
      line(38, 24, 40, 24, C.eye);
      line(38, 22, 40, 22, C.hair0);
      line(38, 28, 39, 30, C.skin1);
      dot(40, 31, C.skin0);
      line(34, 34, 37, 34, C.skin0);
      dot(35, 35, C.skin1);
    } else {
      const fx = diagonal ? 3 : 0;
      poly([[25 + fx, 16], [37 + fx, 16], [43, 22], [43, 29], [39, 35], [35, 37], [29 + fx, 37], [23 + fx, 34], [20 + fx, 28], [21 + fx, 21]], C.skin0);
      poly([[26 + fx, 17], [36 + fx, 17], [41, 22], [41, 29], [37, 34], [30 + fx, 35], [24 + fx, 31], [23 + fx, 23]], C.skin);
      line(24 + fx, 22, 26 + fx, 19, C.skin1);
      const eyes = diagonal ? [[29, 3], [39, 4]] : [[25, 4], [37, 4]];
      for (const [x, width] of eyes) {
        rect(x, 25, width, 6, C.white);
        rect(x + 1, 25, width - 1, 6, C.iris);
        rect(x + width - 2, 26, 2, 4, C.eye);
        line(x - 1, 24, x + width - 1, 24, C.eye);
        dot(x + 1, 25, C.white);
        dot(x + width - 2, 30, C.hair1);
        line(x, 22, x + width - 1, 22, C.hair0);
      }
      dot(diagonal ? 38 : 33, 31, C.skin1);
      dot(diagonal ? 39 : 34, 32, C.skin0);
      line(diagonal ? 34 : 30, 34, diagonal ? 37 : 33, 34, C.skin0);
      dot(diagonal ? 35 : 31, 35, C.skin1);
    }
  }

  if (look.hair === 'bald') {
    if (rear) {
      poly(headShape, C.skin0);
      poly([[25, 12], [36, 12], [42, 18], [43, 28], [38, 34], [29, 35], [22, 29], [21, 20]], C.skin);
      line(25, 16, 30, 14, C.skin1);
    } else {
      poly(side ? [[27, 12], [36, 12], [41, 16], [43, 21], [30, 21], [24, 24], [24, 17]] : [[25, 12], [36, 11], [41, 15], [43, 21], [22, 21], [20, 23], [21, 17]], C.skin);
      line(side ? 29 : 25, 15, side ? 34 : 31, 14, C.skin1);
      line(side ? 25 : 19, 25, side ? 26 : 20, 30, C.hair0);
    }
  } else {
    if (rear) {
      poly([[23, 12], [35, 10], [42, 13], [45, 20], [44, 29], [40, 35], [29, 37], [22, 34], [19, 27], [19, 20]], C.hair);
      poly([[24, 15], [30, 12], [37, 13], [41, 17], [32, 16], [25, 20], [22, 25]], C.hair1);
      line(23, 23, 25, 31, C.hair0);
      line(30, 21, 31, 33, C.hair0);
      line(39, 21, 38, 31, C.hair0);
      if (long) {
        poly([[22, 27], [42, 27], [43, 40], [40, 48], [36, 51], [33, 47], [28, 51], [23, 47], [21, 37]], C.hair);
        line(25, 30, 26, 45, C.hair1);
        line(29, 32, 30, 46, C.hair0);
        line(36, 30, 37, 45, C.hair0);
        line(40, 31, 39, 43, C.hair1);
      } else {
        poly([[22, 30], [42, 29], [40, 35], [36, 38], [33, 35], [28, 38], [24, 35]], C.hair);
        line(28, 32, 28, 35, C.hair0);
        line(36, 32, 35, 35, C.hair0);
      }
    } else if (side) {
      poly([[23, 27], [22, 19], [24, 14], [28, 11], [35, 11], [40, 14], [43, 19], [42, 22], [39, 19], [37, 21], [35, 18], [33, 23], [31, 25], [29, 28], [27, 30]], C.hair);
      poly([[25, 18], [29, 13], [34, 13], [38, 15], [32, 16], [28, 21]], C.hair1);
      line(25, 22, 26, 27, C.hair0);
      line(34, 16, 32, 20, C.hair0);
      if (long) {
        poly([[23, 24], [28, 26], [29, 37], [27, 49], [23, 51], [21, 46], [21, 32]], C.hair);
        line(23, 30, 24, 45, C.hair1);
        line(26, 32, 26, 46, C.hair0);
      }
    } else if (view === 1) {
      poly([[19, 25], [18, 20], [21, 14], [26, 10], [34, 10], [40, 13], [44, 19], [44, 24], [41, 21], [38, 18], [36, 22], [33, 17], [30, 22], [27, 19], [24, 24], [23, 29], [21, 31]], C.hair);
      poly([[21, 19], [26, 13], [33, 12], [38, 15], [31, 15], [26, 18], [23, 23]], C.hair1);
      line(25, 17, 23, 22, C.hair0);
      line(32, 15, 30, 19, C.hair0);
      line(38, 16, 40, 20, C.hair0);
      if (long) { line(19, 25, 19, 35, C.hair); line(44, 25, 43, 36, C.hair); }
    } else {
      poly([[19, 24], [18, 19], [21, 14], [26, 10], [35, 10], [41, 13], [45, 20], [44, 26], [41, 22], [38, 18], [36, 23], [33, 17], [30, 23], [28, 18], [24, 23], [23, 20]], C.hair);
      poly([[21, 18], [26, 13], [34, 12], [39, 15], [31, 15], [26, 18], [23, 22]], C.hair1);
      line(25, 16, 23, 20, C.hair0);
      line(32, 15, 30, 19, C.hair0);
      line(38, 16, 40, 20, C.hair0);
      if (long) {
        line(19, 24, 19, 34, C.hair);
        line(44, 25, 43, 36, C.hair);
      }
    }

    if (hat === 'none' || hat === 'band') {
      if (look.hair === 'spiky') {
        poly([[19, 16], [20, 7], [26, 10], [30, 4], [34, 10], [40, 6], [41, 13], [47, 13], [43, 20], [37, 15], [32, 13], [26, 16]], C.hair);
        line(29, 10, 30, 7, C.hair1);
        line(37, 12, 39, 9, C.hair1);
        line(22, 12, 25, 12, C.hair1);
      } else if (look.hair === 'bun') {
        poly([[34, 9], [35, 5], [40, 4], [44, 7], [44, 11], [40, 14], [35, 12]], C.hair0);
        poly([[36, 7], [40, 6], [42, 8], [40, 10], [36, 10]], C.hair1);
        line(35, 12, 40, 13, C.accent);
      }
    }
  }

  // Ears sit in front of the temple hair, below the visible eye line.
  if (side) {
    poly([[28, 25], [30, 24], [32, 26], [32, 29], [30, 31], [28, 29]], C.skin0);
    line(29, 26, 30, 25, C.skin1);
    line(30, 26, 30, 29, C.skin);
    dot(31, 28, C.skin0);
  } else if (view === 1) {
    poly([[21, 25], [23, 24], [25, 26], [25, 29], [23, 31], [21, 29]], C.skin0);
    line(22, 26, 23, 25, C.skin1);
    line(23, 26, 23, 29, C.skin);
  }

  // A covered crown replaces the underlying silhouette, rather than merely
  // painting over it: large hair/scalp roots cannot leak around the hat edges.
  // One extra row keeps the final outline below the covered crown boundary.
  const coveredCrown = { cap: 22, helmet: 24, wizard: 25, hood: 16 }[hat];
  if (coveredCrown !== undefined) pixels.fill(0, 0, (coveredCrown + 1) * W);
  if (hat === 'helmet' && !rear) {
    // The visor opening exposes a hair-independent forehead, not a transparent
    // hole left by the crown mask. The helmet drawn next trims its outer edge.
    poly(side ? [[29, 20], [37, 20], [40, 23], [40, 25], [29, 25]]
      : view === 1 ? [[27, 22], [40, 22], [41, 25], [26, 25]]
        : [[24, 22], [39, 22], [40, 25], [23, 25]], C.skin0);
    line(side ? 31 : 27, 23, 37, 23, C.skin);
  }

  if (hat === 'cap') {
    poly(side ? [[23, 19], [25, 12], [31, 9], [39, 11], [42, 16], [42, 20]] : [[19, 19], [22, 12], [28, 9], [38, 10], [43, 15], [44, 20]], C.accent0);
    poly(side ? [[25, 17], [28, 12], [35, 12], [38, 15], [37, 18]] : [[22, 17], [26, 12], [35, 12], [39, 16]], C.accent);
    if (rear) {
      line(21, 20, 42, 20, C.boot0);
      rect(29, 19, 7, 2, C.boot1);
      rect(31, 19, 2, 2, C.metal);
    } else if (side) {
      poly([[26, 20], [43, 18], [50, 21], [47, 24], [41, 22], [27, 22]], C.accent0);
      line(33, 20, 46, 21, C.accent);
    } else {
      poly([[19, 20], [42, 19], [48, 22], [43, 24], [34, 22], [19, 22]], C.accent0);
      line(23, 20, 42, 20, C.accent);
    }
  } else if (hat === 'helmet') {
    poly(side ? [[23, 20], [23, 14], [27, 10], [37, 10], [42, 15], [43, 23], [39, 25], [38, 19], [28, 20], [27, 28], [23, 26]] : [[18, 23], [19, 15], [24, 10], [37, 10], [43, 14], [46, 22], [43, 29], [40, 23], [24, 23], [22, 29]], C.accent0);
    poly(side ? [[25, 17], [28, 12], [36, 12], [39, 16]] : [[21, 18], [25, 12], [36, 12], [41, 17]], C.accent);
    line(side ? 34 : 31, 12, side ? 35 : 31, 22, C.metal);
    line(side ? 25 : 21, 21, side ? 40 : 43, 21, C.boot0);
  } else if (hat === 'hood') {
    poly(side ? [[21, 29], [21, 18], [25, 12], [31, 8], [39, 11], [44, 17], [44, 22], [40, 19], [34, 16], [29, 21], [29, 31], [32, 39], [26, 37]] : [[18, 29], [17, 19], [21, 12], [29, 8], [37, 10], [44, 15], [47, 24], [45, 35], [40, 39], [41, 29], [41, 21], [36, 16], [27, 16], [22, 23], [22, 31], [25, 39], [20, 36]], C.cloth0);
    if (rear) poly([[22, 14], [31, 10], [39, 13], [44, 21], [43, 32], [37, 38], [28, 38], [21, 30], [20, 22]], C.cloth);
    line(side ? 24 : 20, 18, side ? 30 : 28, 12, C.cloth1);
    line(side ? 23 : 19, 24, side ? 25 : 21, 33, C.cloth);
  } else if (hat === 'band') {
    poly(side ? [[24, 21], [34, 19], [42, 21], [43, 24], [33, 22], [24, 24]] : [[19, 22], [26, 20], [38, 20], [44, 23], [44, 25], [37, 23], [25, 23], [19, 25]], C.accent0);
    line(side ? 26 : 23, 22, 39, 22, C.accent);
    rect(39, 22, 2, 2, C.metal);
  } else if (hat === 'wizard') {
    poly([[21, 18], [27, 9], [31, 3], [35, 5], [39, 16], [45, 19], [48, 22], [43, 25], [20, 24], [15, 22]], C.accent0);
    poly([[24, 17], [30, 6], [32, 6], [33, 11], [35, 17]], C.accent);
    line(22, 18, 40, 18, C.boot0);
    line(20, 21, 43, 21, C.accent);
    if (!rear) { dot(32, 12, C.white); dot(31, 13, C.white); dot(33, 13, C.white); dot(32, 14, C.white); }
  }

  const body = pixels.slice();
  for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) {
    const p = y * W + x;
    if (!body[p] && (body[p - 1] || body[p + 1] || body[p - W] || body[p + W])) pixels[p] = C.ink;
  }
  return { width: W, height: H, pixels };
}
