// Hat coordinates use the same head origin as employee.png. The back
// of the crown sits lower than the brow, particularly in profile.
const fabrics = [
  null,
  ['#14253e', '#2d4e76', '#587da3'],
  ['#76513a', '#b28c5e', '#e6cda0'],
  ['#35412d', '#637052', '#a3ab7e'],
  ['#222837', '#485064', '#828a99'],
  ['#531f34', '#903550', '#c85c75'],
  ['#482d24', '#86563e', '#bb8762'],
];

export function drawCap(ctx, cap, view) {
  const [dark, mid, light] = fabrics[cap];
  ctx.save();
  ctx.translate([-5, -10, 2, -3, -4][view], [0, 1, 2, 2, 1][view]);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  function path(d, fill, stroke = '#201c28', width = 3) {
    const shape = new Path2D(d);
    if (fill) {
      ctx.fillStyle = fill;
      ctx.fill(shape);
    }
    ctx.strokeStyle = stroke;
    ctx.lineWidth = width;
    ctx.stroke(shape);
  }
  const fabric = ctx.createLinearGradient(-48, 0, 48, 42);
  fabric.addColorStop(0, mid);
  fabric.addColorStop(.29, light);
  fabric.addColorStop(.7, mid);
  fabric.addColorStop(1, dark);
  const tilt = [0, -.055, -.105, -.065, 0][view];
  ctx.rotate(tilt);
  // A few pixels of contact shadow tie the fabric edge to the hair.
  path('M-54 67 Q0 58 54 67', null, '#21182180', 9);
  if (cap === 3) {
    path('M-55 54 L-44 9 Q-7 -5 43 8 L55 54Z', fabric);
    path('M-51 38 Q0 29 51 38 L55 53 H-55Z', dark, dark);
    path('M-54 48 Q0 40 54 48 L74 76 Q12 59 -74 76Z', fabric);
    path('M-67 70 Q0 55 67 70 M-62 63 Q0 51 62 63', null, dark, 1.5);
  } else if (cap === 4) {
    path('M-57 64 Q-61 -9 -8 -11 Q49 -15 56 58Z', fabric);
    path('M-58 47 Q-6 36 57 46 L59 73 Q-3 60 -59 73Z', mid);
    for (let i = -6; i <= 6; i++) {
      const y = 43 + i * i / 8;
      path('M' + i*9 + ' ' + y + 'l1 20', null, dark, 2);
    }
    path('M-54 50 Q-1 40 54 49', null, light, 2);
  } else if (cap === 5) {
    path('M-54 58 C-109 11 -30 4 7 1 Q74 1 57 55 Q10 40 -54 58Z', fabric);
    path('M-55 54 Q0 38 57 52 L54 68 Q0 55 -55 69Z', dark);
    path('M-65 36 Q-51 18 2 10', null, light, 3);
    path('M2 2l-3 -7', null, dark, 6);
  } else {
    if (cap === 2) {
      ctx.translate(0, 10);
      ctx.scale(1, .88);
    }
    path(cap === 6
      ? 'M-56 66 C-91 16 -18 -5 9 2 Q69 9 62 53 L55 66Z'
      : 'M-57 69 Q-62 6 -3 5 Q55 4 58 68 Q3 50 -57 69Z', fabric);
    const seam = [0, 28, 0, -29, 0][view];
    path('M0 8 Q' + seam + ' 17 ' + seam + ' 57', null, dark, 2);
    path('M-5 6h9', null, dark, 7);
    path('M-53 60 Q0 45 55 59', null, dark, 2);
    if (view < 3) {
      const brim = cap === 2 ? [
        'M-51 61 Q0 37 51 61 L54 77 Q1 51 -54 77Z',
        'M-24 55 Q53 41 82 81 Q45 60 7 70Z',
        'M12 56 Q67 47 86 82 Q65 67 31 70Z'
      ][view] : [
        'M-53 60 Q0 39 53 60 Q49 78 24 71 Q0 65 -24 71 Q-49 78 -53 60Z',
        'M-23 54 Q19 46 54 56 L83 69 Q28 63 8 69Z',
        'M14 55 Q53 51 89 71 L57 68 L39 70Z'
      ][view];
      path(brim, mid);
      path(['M-43 62 Q0 46 43 62','M-11 56 Q35 47 70 64','M31 57 Q59 58 77 67'][view], null, light, 2);
    } else if (cap !== 6) {
      ctx.translate(view === 3 ? -25 : 0, 0);
      path('M-15 60 Q0 35 15 60Z', '#362834', dark, 2);
      path('M-16 61H16', null, mid, 5);
    }
  }
  ctx.restore();
}
