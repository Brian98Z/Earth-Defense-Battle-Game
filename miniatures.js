// The map, roster and unit card share the same orthographic miniatures.
// Positive Y runs towards the viewer. Each shell has a recessed underside and a sunlit bevel.
function makeMiniature(kind) {
  const sprite = document.createElement('canvas');
  sprite.width = sprite.height = 360;
  const g = sprite.getContext('2d');
  g.translate(180, 180);
  g.scale(3.6, 3.6);
  g.lineJoin = g.lineCap = 'round';
  const ink = '#081324';
  const red = ['#ffb385', '#fa493c', '#ac1629', '#54152b'];
  const blue = ['#9dffff', '#288dfb', '#2749bf', '#121956'];
  const white = ['#fffff4', '#e1edf3', '#879cbb', '#344966'];
  const iron = ['#a1b7cf', '#4b6077', '#1c2b43', '#0b1126'];
  const gold = ['#fffac6', '#ffb13b', '#c35d1d', '#60253a'];
  const glass = ['#efffff', '#50f5ff', '#0973b9', '#0a254b'];
  const plasma = ['#fffaff', '#ff93f1', '#b44bff', '#411f99'];
  const sides = [-1, 1];
  function paint(shape, fill, edge, width = 1.6) {
    const path = typeof shape === 'string' ? new Path2D(shape) : shape;
    g.fillStyle = fill;
    g.fill(path);
    if (edge) {
      g.strokeStyle = edge;
      g.lineWidth = width;
      g.stroke(path);
    }
  }
  function oval(x, y, rx, ry) {
    const p = new Path2D();
    p.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
    return p;
  }
  function panel(x, y, w, h, corner = 2) {
    const p = new Path2D();
    p.roundRect(x, y, w, h, corner);
    return p;
  }
  function ramp(colors, x, y, dx, dy) {
    const gradient = g.createLinearGradient(x, y, x + dx, y + dy);
    colors.forEach((color, i) => gradient.addColorStop(i / (colors.length - 1), color));
    return gradient;
  }
  function shell(shape, material, y, height, depth = 4) {
    const path = typeof shape === 'string' ? new Path2D(shape) : shape;
    const [light, base, shade, under] = material;
    const side = ramp([shade, under, ink, under], -33, y, 66, 0);
    g.save();
    g.translate(2, depth + 2);
    paint(path, 'rgba(2, 8, 18, .55)', null, 0);
    g.restore();
    for (let z = depth; z > 0; z -= 2) {
      g.save();
      g.translate(0, z);
      paint(path, side, z === depth ? ink : null, 2.7);
      g.restore();
    }
    paint(path, ramp([light, base, base, shade, under], -8, y, 16, height), ink, 2.3);
    paint(path, 'transparent', ramp(['#fffde8', light, shade], -12, y, 24, height), 1.1);
  }
  function dome(x, y, rx, ry, material) {
    const shine = g.createRadialGradient(x - rx * 0.35, y - ry * 0.5, 0, x, y, rx);
    [0, 0.35, 0.82, 1].forEach((v, i) => shine.addColorStop(v, material[i]));
    g.save();
    g.translate(x, y);
    g.scale(1, ry / rx);
    g.translate(-x, -y);
    paint(oval(x, y, rx, rx), shine, ink, 2.4);
    paint(oval(x - rx * 0.34, y - rx * 0.5, rx * 0.23, rx * 0.09), '#ffffffad');
    g.restore();
  }
  function pair(draw) {
    for (const sign of sides) {
      g.save();
      g.scale(sign, 1);
      draw();
      g.restore();
    }
  }
  function cross(x, y) {
    g.save();
    g.translate(x, y);
    paint('M-4 -11H4V-4H11V4H4V11H-4V4H-11V-4H-4Z', '#fffef0', '#a32a29', 1);
    g.restore();
  }
  function trooper(medic) {
    pair(() => {
      shell(panel(6, 16, 15, 19, 4), iron, 16, 19);
      shell('M5 26L18 23L26 29V35L7 37Z', red, 23, 14);
      shell(panel(17, -6, 15, 27, 5), medic ? white : red, -6, 26);
      dome(27, 16, 7, 8, iron);
    });
    shell('M-23 -4L20 -2L15 21L-2 27L-18 21Z', red, -4, 31);
    paint('M-16 11L0 17L15 11L12 17L0 22L-13 17Z', '#fff3d0');
    dome(-2, -13, 30, 28, medic ? white : red);
    shell('M-27 -15Q-5 -22 27 -13L26 -1Q21 13 0 12Q-21 11 -27 -15Z', iron, -19, 32, 3);
    shell('M-19 -10Q5 -15 27 -9L23 1L8 5L-10 1Z', glass, -13, 19, 1);
    paint('M-11 -9L2 -10L-4 0L-13 -2Z', '#ffffff9b');
    shell('M-34 -14L-30 -29Q-19 -48 6 -42Q25 -39 29 -23L34 -15L21 -13L1 -17L-23 -11Z', red, -44, 33, 3);
    if (medic) cross(0, -29);
    else {
      paint('M-19 -23L1 -34L21 -24L20 -20L1 -27L-18 -19Z', '#fff4d4');
      shell(panel(-34, -17, 9, 18), white, -17, 18);
    }
    if (medic) {
      shell(panel(6, 7, 31, 27, 5), white, 7, 26, 5);
      paint(panel(9, 9, 25, 23, 4), '#ea3739');
      cross(21, 20);
      shell(panel(-39, 2, 13, 23, 4), red, 2, 22);
      paint(panel(-36, 5, 7, 10), '#93ffcd');
    } else {
      g.save();
      g.translate(14, 16);
      g.rotate(-0.37);
      shell(panel(-27, -6, 46, 11), iron, -6, 11, 4);
      shell(panel(-4, -8, 22, 12), red, -8, 12, 3);
      shell(panel(19, -5, 14, 8), white, -5, 8, 2);
      paint(panel(30, -6, 5, 12), ink);
      paint(panel(0, -5, 10, 3), '#fff5c7');
      dome(-13, 4, 7, 6, iron);
      g.restore();
    }
  }
  function tracked(kind) {
    const tank = kind === 'armor';
    pair(() => {
      shell('M19 -20L32 -24L41 -17V23L35 31H21Z', iron, -23, 54, 7);
      for (let i = -16; i < 27; i += 7) paint(panel(26, i, 15, 3, 1), '#8da3b4', ink, 1);
      shell('M18 -23L28 -26L34 -20V19L29 25H18Z', red, -25, 48, 4);
      paint(panel(20, 9, 13, 6, 1), '#fff0ca');
    });
    shell('M-26 -21H26L23 24L14 32H-14L-23 24Z', red, -21, 52, 6);
    paint('M-18 19H18L12 26H-12Z', ink);
    for (const x of [-11, 5]) paint(panel(x, 21, 7, 3, 1), '#ffed99');
    if (tank) {
      shell('M-24 -8L-14 -24H13L23 -9L18 10L0 16L-21 9Z', red, -24, 38, 6);
      dome(-9, -8, 9, 8, iron);
      g.save();
      g.rotate(0.78);
      shell(panel(-6, -45, 12, 33), iron, -43, 32, 4);
      shell(panel(-8, -49, 16, 12), white, -48, 12, 3);
      paint(panel(-7, -48, 14, 5), ink);
      shell(panel(-10, -24, 20, 18, 4), red, -24, 18, 5);
      g.restore();
    } else if (kind === 'support') {
      pair(() => {
        shell('M3 -32L9 -36H30L35 -29V3H3Z', red, -36, 39, 6);
        shell(panel(3, -18, 32, 25, 4), iron, -18, 25, 3);
        for (const x of [12, 26]) for (const y of [-12, 0]) dome(x, y, 5.4, 5.4, gold);
        paint(panel(6, -29, 26, 4, 1), '#ffedca');
      });
    } else {
      shell(panel(-17, -17, 34, 32, 5), iron, -17, 32, 4);
      g.save();
      g.rotate(0.45);
      shell(panel(-7, -45, 14, 54), glass, -45, 54, 3);
      pair(() => {
        shell('M5 -47H13L17 -33V6L11 11L5 6Z', white, -47, 57, 5);
        paint(panel(6, -27, 10, 25, 1), '#e23336');
        for (const y of [-22, -14, -6]) paint(panel(6, y, 9, 3, 1), ink);
      });
      g.restore();
    }
  }
  function fighter() {
    pair(() => {
      shell('M4 10L23 21L28 38L7 31Z', red, 10, 27, 3);
      shell('M4 -21L45 9L46 19L6 11Z', red, -19, 38, 5);
      paint('M13 -8L39 9L14 2Z', '#fff6d8');
      shell(panel(19, -10, 7, 26), iron, -10, 24, 3);
      shell(panel(7, 4, 10, 24), white, 4, 24, 3);
      dome(12, 31, 5, 6, gold);
    });
    shell('M0 -44L8 -22L11 14L6 26H-6L-11 14L-8 -22Z', red, -43, 70, 4);
    dome(0, -10, 7, 16, glass);
    paint('M-4 9L0 15L4 9V20H-4Z', '#fff4cb');
  }
  function saucer() {
    dome(0, 12, 24, 21, glass);
    shell(oval(0, 1, 45, 18), blue, -17, 36, 8);
    for (let i = -2; i <= 2; i++) {
      dome(i * 16, 18 - i * i * 1.25, 4, 2.5, glass);
    }
    shell(oval(0, -4, 34, 13), white, -17, 26, 2);
    dome(0, -12, 25, 21, blue);
    dome(0, -13, 17, 16, glass);
    paint('M-15 -15Q-9 -28 8 -24Q-9 -21 -12 -12Z', '#fff');
  }
  function stalker() {
    const claw = kind === 'claw';
    const scout = kind === 'scout';
    pair(() => {
      if (scout) {
        shell('M13 -12Q37 -13 39 -34Q49 0 28 12L19 11Z', blue, -30, 42, 5);
        shell('M9 7L21 2Q27 26 9 34L14 19Z', blue, 4, 28, 3);
      } else if (claw) {
        shell('M10 -7L33 -37L32 -15L26 4L37 24L17 15Z', blue, -29, 50, 4);
        shell('M18 -10L38 -15L46 9L35 31L13 38L27 13Z', blue, -16, 52, 5);
        paint('M40 3L33 24L17 33L27 13L25 3L30 14Z', '#9dffff');
      } else {
        shell('M8 7H24L30 31L14 35L6 29Z', iron, 8, 25, 5);
        shell('M11 14L23 9L28 24L14 29Z', blue, 10, 20);
        shell(panel(25, -5, 12, 27, 5), iron, -4, 26);
        dome(31, 22, 9, 8, glass);
        shell('M11 -12L33 -25L43 -1L25 8L11 3Z', blue, -20, 26, 6);
      }
    });
    if (scout) {
      dome(0, -3, 27, 28, blue);
      shell('M-24 -15Q-5 -42 21 -21L24 -11L0 -5Z', blue, -31, 26, 2);
      dome(0, 2, 17, 17, iron);
      dome(0, 2, 12, 12, glass);
      dome(2, 4, 5, 6, iron);
    } else {
      shell('M-23 -13L0 -35L23 -13L16 10L0 24L-17 9Z', blue, -34, 56, 6);
      shell('M-20 -8L0 0L20 -8L11 9L0 15L-13 8Z', iron, -7, 20, 2);
      paint('M-16 -4L-2 2L-4 8L-12 4Z M16 -4L2 2L4 8L12 4Z', claw ? '#ffe872' : '#74ffff');
      shell('M0 -40L11 -18L0 -5L-11 -18Z', claw ? glass : blue, -39, 34, 3);
    }
  }
  function battery() {
    const siege = kind === 'siege';
    pair(() => {
      shell('M13 -18L36 -24L40 -7L32 3L41 23L26 33L14 17Z', iron, -21, 53, 6);
      shell('M16 7L34 5L43 25L24 32Z', blue, 5, 28, 5);
      paint('M24 17L36 13L38 18L26 22Z', '#92ffff');
    });
    shell('M-28 -16L0 -28L28 -16V18L0 33L-28 18Z', blue, -25, 58, 6);
    if (siege) {
      pair(() => {
        shell(panel(9, -36, 26, 40, 5), blue, -36, 40, 7);
        shell(panel(12, -31, 20, 36, 6), iron, -31, 36, 6);
        dome(22, 6, 11, 10, white);
        dome(22, 7, 8, 7, plasma);
        for (const y of [-24, -17, -10]) paint(panel(14, y, 16, 3), '#96dfff');
      });
      dome(0, 17, 10, 9, glass);
    } else {
      pair(() => {
        shell('M8 -19L36 -32L45 -18L42 5L31 19L16 8Z', blue, -31, 50, 6);
        paint('M28 -16L41 -21L38 -12L28 -7Z', '#b7fbff');
      });
      dome(0, -4, 23, 24, iron);
      shell('M-23 -4L-17 -24L0 -34L17 -24L23 -4L0 2Z', blue, -32, 34, 5);
      paint('M-16 0L0 6L16 0L12 8L0 13L-12 8Z', '#9effff');
      shell('M-14 13L0 20L14 13L11 24L0 29L-11 24Z', blue, 13, 16, 3);
    }
  }
  function sniper() {
    pair(() => shell('M7 -22L36 -34L28 -5L42 15L24 24L9 4Z', blue, -23, 47, 4));
    dome(0, -9, 23, 26, blue);
    dome(0, -9, 14, 14, plasma);
    g.save();
    g.rotate(0.45);
    shell(panel(-8, 5, 16, 40), iron, 4, 41, 3);
    pair(() => shell('M6 0L14 5L12 30L6 41Z', blue, 0, 41, 3));
    paint(panel(-3, 9, 6, 34), '#abffff');
    g.restore();
  }
  switch (kind) {
    case 'vanguard':
    case 'medic':
      trooper(kind === 'medic');
      break;
    case 'armor':
    case 'support':
    case 'rail':
      tracked(kind);
      break;
    case 'wing':
      fighter();
      break;
    case 'scout':
    case 'claw':
    case 'assault':
      stalker();
      break;
    case 'heavy':
    case 'siege':
      battery();
      break;
    case 'sniper':
      sniper();
      break;
    case 'saucer':
      saucer();
      break;
  }
  return sprite;
}
