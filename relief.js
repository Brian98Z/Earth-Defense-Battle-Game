// Canvas overlay in the SVGs' native coordinates (100 units per tile).
function buildRelief(map) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 1600;
  const ctx = canvas.getContext('2d');
  const { tiles, beacon } = map;
  const scene = map.art.split('/').pop().replace('.svg', '');
  const scale = canvas.width / (tiles.length * 100);
  ctx.scale(scale, scale);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.shadowColor = 'rgba(4, 12, 26, .34)';
  ctx.shadowBlur = 7;

  const shade = 'rgba(10,20,39,.44)';
  const glow = 'rgba(255,235,191,.64)';
  const tile = (x, y) => tiles[y]?.[x];
  const eachTile = (draw) => {
    tiles.forEach((row, y) => {
      for (let x = 0; x < row.length; x++) draw(row[x], x * 100, y * 100, x, y);
    });
  };
  // Spatial hash: local variation does not depend on drawing order.
  function noise(x, y, n) {
    let k = Math.imul(x + 61, 374761393) ^ Math.imul(y + 19, 668265263) ^ Math.imul(n, 1274126177);
    k = Math.imul(k ^ (k >>> 13), 1274126177);
    return ((k ^ (k >>> 16)) >>> 0) / 4294967296;
  }
  function trace(points, closed) {
    ctx.beginPath();
    ctx.moveTo(points[0], points[1]);
    for (let i = 2; i < points.length; i += 2) ctx.lineTo(points[i], points[i + 1]);
    if (closed) ctx.closePath();
  }
  function face(color, ...points) {
    trace(points, true);
    ctx.fillStyle = color;
    ctx.fill();
  }
  function line(color, width, ...points) {
    trace(points, false);
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.stroke();
  }
  function rect(color, x, y, w, h) {
    ctx.fillStyle = color;
    ctx.fillRect(x, y, w, h);
  }
  function oval(color, x, y, rx, ry, tilt = 0) {
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, tilt, 0, 2 * Math.PI);
    ctx.fillStyle = color;
    ctx.fill();
  }
  function gradient(x, y, x2, y2, light, dark) {
    const g = ctx.createLinearGradient(x, y, x2, y2);
    g.addColorStop(0, light);
    g.addColorStop(1, dark);
    return g;
  }
  function shadow(x, y, w, h, dx, dy) {
    // A short contact shadow beneath the longer silhouette, both cast southeast.
    face(
      'rgba(12,22,36,.20)',
      x,
      y + h,
      x + w,
      y,
      x + w + dx + 5,
      y + dy,
      x + w + dx + 5,
      y + h + dy + 4,
      x + dx,
      y + h + dy + 4,
    );
    face(shade, x, y + h, x + w, y, x + w + dx, y + dy, x + w + dx, y + h + dy, x + dx, y + h + dy);
  }
  function block(x, y, w, h, d, top, south, east, lip = glow) {
    const e = d * 0.34;
    face(
      'rgba(4,12,26,.22)',
      x + e + 4,
      y + h + d + 4,
      x + w + e + 5,
      y + h + d + 7,
      x + w + e + 5,
      y + h + d + 10,
      x + e + 4,
      y + h + d + 7,
    );
    face(south, x, y + h, x + w, y + h, x + w + e, y + h + d, x + e, y + h + d);
    face(east, x + w, y, x + w + e, y + d, x + w + e, y + h + d, x + w, y + h);
    rect(top, x, y, w, h);
    line(lip, 1.5, x, y + h, x, y, x + w, y);
    line('rgba(255,255,255,.18)', 0.8, x + 2, y + 2, x + w - 3, y + 2);
  }
  function vent(x, y, w, h) {
    block(x, y, w, h, 3, '#91a4a4', '#526a75', '#344b5a');
    for (let i = 3; i < h - 1; i += 2.5) line('#465f6c', 0.8, x + 2, y + i, x + w - 2, y + i);
  }
  function building(x, y, w, h, height, style) {
    const [light, roof, wall, side] = {
      glass: ['#a0bec2', '#537482', '#395567', '#263e54'],
      brick: ['#cfa98f', '#906d64', '#705759', '#493e4c'],
      stone: ['#bdc4b3', '#869995', '#617176', '#425460'],
      shop: ['#bfc7ce', '#80949e', '#526878', '#344b5b'],
    }[style];
    shadow(x + 3, y + height * 0.64, w, h, height * 0.58, height * 0.83);
    const d = gradient(x, y + h, x, y + h + height, wall, side);
    block(x, y, w, h, height, gradient(x, y, x + w, y + h, light, roof), d, side);
    for (let j = 4; j < height - 1; j += 5) {
      const r = j * 0.34;
      line('rgba(181,211,210,.35)', 0.85, x + r + 1, y + h + j, x + w + r - 1, y + h + j);
      for (let i = 4; i < w - 5; i += 7) {
        const lit = noise(x + i, y + j, 2) > 0.64;
        rect(lit ? '#f0c58a' : '#233e50', x + i + r, y + h + j - 2.9, 4.5, 2.5);
      }
      for (let i = 5; i < h - 3; i += 7) {
        line('#6b8792', 1.15, x + w + r, y + i + j, x + w + r, y + i + j + 3.5);
      }
    }
    rect(roof, x + 3, y + 3, w - 6, h - 6);
    line('rgba(240,239,217,.57)', 1, x + 3, y + h - 3, x + w - 3, y + h - 3, x + w - 3, y + 3);
    if (w > 42 && h > 31) {
      vent(x + 7, y + 7, 13, 8);
      vent(x + 23, y + 7, 9, 8);
      block(x + w - 18, y + h - 18, 11, 10, 4, light, wall, side);
    } else if (h > 15) vent(x + 6, y + 5, Math.min(w - 12, 12), 6);
  }

  function city() {
    // The source uses three repeated lots, with squeezed waterfront lots and paired approaches.
    const lots = [
      [200, 0, 'o'],
      [300, 0, 'a'],
      [400, 0, 's'],
      [100, 100, 'a'],
      [200, 100, 'o'],
      [500, 100, 's'],
      [600, 100, 'o'],
      [104, 201, 's', 0.92, 0.37],
      [603, 202, 'a', 0.91, 0.36],
      [100, 500, 'o'],
      [200, 500, 'a'],
      [500, 500, 'a'],
      [600, 500, 's'],
      [200, 600, 's'],
      [300, 600, 'o', 0.8],
      [420, 600, 'a', 0.8],
      [500, 600, 'o'],
    ];
    const plans = {
      o: [
        [26, 15, 62, 38, 19, 'glass'],
        [21, 62, 32, 17, 11, 'stone'],
      ],
      a: [
        [63, 17, 23, 24, 11, 'stone'],
        [20, 18, 40, 29, 16, 'brick'],
        [45, 55, 41, 24, 12, 'brick'],
      ],
      s: [
        [18, 15, 59, 16, 10, 'shop'],
        [17, 42, 26, 26, 10, 'shop'],
        [54, 43, 34, 34, 13, 'stone'],
      ],
    };
    for (const [x, y, plan, sx = 1, sy = 1] of lots) {
      ctx.save();
      ctx.translate(x, y);
      ctx.scale(sx, sy);
      for (const b of plans[plan]) building(...b);
      ctx.restore();
    }
    building(330, 112, 57, 43, 25, 'glass');
    building(429, 109, 56, 49, 28, 'glass');
    rect('#455e6d', 439, 116, 36, 34);
    ctx.beginPath();
    ctx.arc(457, 133, 11, 0, Math.PI * 2);
    ctx.strokeStyle = '#bacac9';
    ctx.lineWidth = 1.35;
    ctx.stroke();
    line('#e9e1c3', 1.8, 453, 127, 453, 139);
    line('#e9e1c3', 1.8, 461, 127, 461, 139);
    line('#e9e1c3', 1.8, 453, 133, 461, 133);
    building(316, 313, 29, 40, 20, 'glass');
    building(465, 309, 29, 45, 22, 'glass');
    for (const [a, b] of [
      [0, 343],
      [391, 409],
      [457, 800],
    ]) {
      rect(gradient(0, 399, 0, 429, '#243e54', 'rgba(17,50,69,0)'), a, 399, b - a, 30);
      rect(gradient(0, 398, 0, 416, '#697e88', '#2d4458'), a, 398, b - a, 18);
      line('#b6c3ba', 2.2, a, 398, b, 398);
      line('#91b1ba77', 1.5, a, 420, b, 420);
      line('#9baeb2', 2.3, a, 502, b, 502);
      for (let x = a + 6; x < b - 2; x += 14) line('#243b4c', 1, x, 401, x, 410);
    }
    for (const c of [367, 433]) {
      // Add girders and raised rails, not a new deck: the original buses and lane markings remain visible.
      face(shade, c + 20, 397, c + 34, 407, c + 43, 505, c + 23, 514);
      face('#273d51', c + 21, 395, c + 28, 404, c + 28, 506, c + 21, 513);
      line('#698b97', 2, c + 27, 406, c + 27, 500);
      line('#253c4c', 4, c - 21, 391, c - 21, 508);
      line('#354f61', 4, c + 21, 391, c + 21, 508);
      line('#c2cbbe', 1.6, c - 22, 391, c - 22, 508);
      line('#a9c0c5', 1.6, c + 20, 391, c + 20, 508);
      for (let y = 401; y < 505; y += 16) {
        rect('#a4b8bc', c - 24, y, 4, 4);
        rect('#7799a5', c + 19, y, 4, 4);
      }
    }
  }

  // Natural landforms: irregular plateaus, eroded faces and offset scree shadows.
  const stone = {
    'red-pass': ['#dca284', '#b66f50', '#8e4d3e', '#60323a', '#f3bc92'],
    delta: ['#a5ae86', '#758775', '#566b62', '#384c52', '#c1c6a0'],
    frost: ['#e7f5ed', '#a8d1df', '#5e91ad', '#37516e', '#f0fbf8'],
    twilight: ['#929984', '#6b7667', '#525d5d', '#383d50', '#b7b397'],
    geothermal: ['#8a777a', '#63555d', '#47404d', '#272630', '#c29381'],
    lunar: ['#aaa9b6', '#878998', '#626575', '#45495c', '#c7c4ca'],
  };
  function slab(cx, cy, w, h, rise, material, seed) {
    const [light, top, mid, dark, edge] = stone[material];
    const a = noise(cx, cy, seed),
      b = noise(cx, cy, seed + 1);
    const left = cx - w * 0.48,
      right = cx + w * 0.49;
    const north = cy - h * 0.53,
      south = cy + h * 0.43;
    const ridge = cx - w * (0.08 + a * 0.16);
    const heel = cx + w * (0.06 + b * 0.23);
    const e = rise * 0.18;
    oval(shade, cx + rise * 0.32, south + rise * 0.55, w * 0.52, h * 0.22 + rise * 0.22, 0.13);
    face(
      dark,
      left,
      cy,
      ridge,
      south,
      heel,
      south - 3,
      right,
      cy - h * 0.17,
      right + e,
      cy - h * 0.17 + rise * 0.76,
      heel + e,
      south + rise - 3,
      ridge + e,
      south + rise,
      left + e,
      cy + rise * 0.68,
    );
    face(mid, left, cy, ridge, south, ridge + e, south + rise, left + e, cy + rise * 0.68);
    face(
      mid,
      heel,
      south - 3,
      right,
      cy - h * 0.17,
      right + e,
      cy - h * 0.17 + rise * 0.76,
      heel + e,
      south + rise - 3,
    );
    face(
      top,
      left,
      cy,
      cx - w * 0.27,
      north + h * 0.17,
      cx + w * 0.13,
      north,
      right,
      cy - h * 0.17,
      heel,
      south - 3,
      ridge,
      south,
    );
    face(
      light,
      left,
      cy,
      cx - w * 0.27,
      north + h * 0.17,
      cx + w * 0.13,
      north,
      cx - w * 0.06,
      cy - h * 0.1,
      ridge,
      south,
    );
    face(mid, cx + w * 0.13, north, right, cy - h * 0.17, heel, south - 3, cx - w * 0.06, cy - h * 0.1);
    line(edge, 1.25, left, cy, cx - w * 0.27, north + h * 0.17, cx + w * 0.13, north);
    for (const t of [0.33, 0.68]) {
      line(
        'rgba(213,206,200,.31)',
        1,
        left + e * t,
        cy + rise * 0.68 * t,
        ridge + e * t,
        south + rise * t,
        heel + e * t,
        south - 3 + rise * t,
      );
    }
    if (material === 'frost') {
      line('#e0f3f7', 1.25, ridge, south - 1, cx - w * 0.06, cy - h * 0.1, heel - w * 0.08, cy - h * 0.37);
    }
  }
  function rocks(x, y) {
    const a = noise(x, y, 1),
      b = noise(x, y, 2);
    if (scene === 'geothermal') {
      for (let i = 0; i < 4; i++) {
        slab(
          x + 25 + (i % 2) * 39 + a * 7,
          y + 33 + 28 * (i >> 1),
          38 - i,
          29,
          9 + noise(x, y, i + 3) * 15,
          scene,
          i,
        );
      }
    } else if (scene === 'lunar') {
      slab(x + 32 + a * 30, y + 24 + b * 29, 27 + a * 16, 19, 9 + b * 8, scene, 3);
      slab(x + 64, y + 65, 24, 15, 7, scene, 4);
    } else {
      slab(x + 28 + a * 8, y + 38 + b * 6, 37 + a * 10, 30, 8 + b * 9, scene, 3);
      slab(x + 56 + a * 8, y + 46 - b * 9, 52 + b * 12, 38 + a * 8, 18 + b * 12, scene, 4);
      slab(x + 36 + b * 22, y + 70, 27 + b * 9, 16, 7 + a * 4, scene, 5);
    }
  }
  function pine(x, y, h, snow) {
    oval('rgba(15,24,35,.39)', x + h * 0.22, y + 2, h * 0.3, h * 0.11, 0.29);
    rect(snow ? '#526379' : '#544a41', x - 1.5, y - h * 0.32, 3, h * 0.33);
    for (let i = 0; i < 3; i++) {
      const tip = y - h * (0.62 + i * 0.18),
        spread = h * (0.29 - i * 0.052),
        bottom = y - h * (0.12 + i * 0.23);
      face(
        snow ? '#548497' : '#234743',
        x,
        tip,
        x + spread,
        bottom - 2,
        x + 2,
        bottom + 3,
        x - spread,
        bottom,
      );
      face(
        snow ? '#e3f2ea' : '#628369',
        x,
        tip,
        x - spread,
        bottom,
        x - 2,
        bottom - 4,
        x + spread * 0.22,
        bottom - 10,
      );
      if (snow) line('#b7d9e1', 1, x - spread + 2, bottom, x, bottom + 2, x + spread - 2, bottom - 1);
    }
  }
  function shrub(x, y, span, reeds) {
    oval('rgba(26,37,41,.39)', x + 4, y + 2, span * 0.64, span * 0.25, 0.15);
    for (let i = 0; i < 7; i++) {
      const a = noise(x, y, i + 2),
        dx = (i - 3) * span * 0.25;
      if (reeds) {
        line(i % 2 ? '#b9ab61' : '#667b45', 1.9, x + dx * 0.52, y, x + dx, y - span * (0.6 + a));
        if (i % 2 === 0) oval('#704737', x + dx, y - span * (0.6 + a), 1.7, 3.7, -0.24);
      } else {
        face(
          i % 2 ? '#928757' : '#6c714b',
          x + dx * 0.4,
          y,
          x + dx - 3,
          y - span * a,
          x + dx + 5,
          y - span * (0.5 + a),
          x + dx + 4,
          y - 1,
        );
      }
    }
  }
  function vegetation(x, y, ix, iy) {
    const trees = scene === 'frost' || scene === 'twilight';
    for (let i = 0; i < (trees ? 4 : 3); i++) {
      const n = noise(ix, iy, i + 1),
        m = noise(ix, iy, i + 7);
      const px = x + 25 + (i % 2) * 40 + 10 * n;
      const py = y + (i < 2 ? 47 : 79) + 8 * m;
      if (trees) pine(px, py, 23 + n * 20, scene === 'frost');
      else shrub(px, py, 10 + n * 6, scene === 'delta');
    }
  }

  const deltaChannel =
    'M350 -50 Q322 150 350 305 T350 658 Q323 932 350 1260 M850 -50 Q877 260 850 500 T850 870 L850 1260';
  const frostChannel =
    'M817 -60 Q850 211 502 466 Q405 610 -60 590 M409 528 Q691 654 775 911 T1069 1173 L1460 1445';
  const hotChannel =
    'M1050 -30 L1050 152 L950 252 L850 352 L750 452 L650 552 L550 652 L550 752 L650 852 L750 952 L850 1052 L850 1152 L750 1252 L650 1352 L550 1452 L450 1552 L450 1640';
  function banks(path, width, mode) {
    const p = new Path2D(path);
    const [base, cap] = {
      delta: ['#364e48', '#9b9f69'],
      frost: ['#426d86', '#d2ebe9'],
      geothermal: ['#352c3a', '#896157'],
    }[mode];
    function stroke(size, paint, dx, dy) {
      ctx.save();
      ctx.translate(dx, dy);
      ctx.strokeStyle = paint;
      ctx.lineWidth = size;
      ctx.stroke(p);
      ctx.restore();
    }
    stroke(width + 6, shade, 4, 6);
    stroke(width, base, 0, 1);
    stroke(width - 5, cap, -3, -4);
    stroke(width - 13, base, -1, 1);
    // Keep the original water, ice floes, and hot channel visible in the middle.
    ctx.globalCompositeOperation = 'destination-out';
    stroke(width - 27, '#000', 0, 0);
    ctx.globalCompositeOperation = 'source-over';
  }
  function span(x, y, w, h, mode) {
    const [edge, top, front] = {
      delta: ['#d6b993', '#71685c', '#493e3b'],
      frost: ['#d7eced', '#788d9e', '#405971'],
      geothermal: ['#dfbb9a', '#686978', '#383442'],
    }[mode];
    rect(shade, x + 5, y + h, w, 14);
    rect(front, x + 2, y + h - 1, w, 8);
    rect(top, x, y + h - 4, w, 5);
    line(edge, 1.5, x, y + 1, x + w, y + 1);
    line(edge, 1.7, x, y + h - 3, x + w, y + h - 3);
    for (let i = 4; i < w; i += 13) {
      rect(front, x + i, y + h + 2, 2, 4);
      rect(edge, x + i, y + h - 3, 2.4, 2.4);
    }
  }
  function basin(cx, cy, r) {
    // Inner wall slopes into existing crater; keep floor dust and the far rim visible.
    ctx.save();
    ctx.translate(cx, cy);
    const rim = ctx.createRadialGradient(-5, -7, r * 0.53, 0, 0, r * 0.91);
    rim.addColorStop(0, 'rgba(32,33,51,0)');
    rim.addColorStop(0.64, 'rgba(31,33,51,.38)');
    rim.addColorStop(0.86, 'rgba(51,53,72,.58)');
    rim.addColorStop(1, 'rgba(148,147,161,0)');
    oval(rim, 0, 0, r * 0.91, r * 0.91);
    for (let i = 0; i < 34; i++) {
      const a = (i * Math.PI) / 17;
      const n = noise(cx, cy, i),
        b = a + 0.19;
      const x = Math.cos(a),
        y = Math.sin(a),
        xx = Math.cos(b),
        yy = Math.sin(b);
      const outer = r * (0.95 + 0.045 * n),
        inner = r * (0.79 + 0.025 * n);
      const light = x + y < -0.24;
      face(
        light ? `rgba(205,201,211,${0.11 + n * 0.22})` : `rgba(57,60,78,${0.13 + n * 0.25})`,
        x * outer,
        y * outer,
        xx * r * 0.97,
        yy * r * 0.97,
        xx * inner,
        yy * inner,
        x * (inner - 9),
        y * (inner - 9),
      );
    }
    ctx.restore();
  }
  function steam(x, y, v) {
    oval(shade, x + 3, y + 8, 41, 24);
    oval('#77514b', x, y + 2, 31, 17);
    oval('#292a35', x, y - 2, 26, 13);
    oval('#c16e44', x - 4, y - 3, 16, 7);
    oval('#f2bd7f', x - 5, y - 5, 8, 3.8);
    for (let i = 0; i < 3; i++) {
      oval(
        `rgba(227,206,190,${0.24 - i * 0.052})`,
        x - 3 + i * (2 + 2 * v),
        y - 12 - 8 * i,
        8 + 3 * i,
        9 + i * 2,
        -0.42,
      );
    }
  }
  function tank(x, y) {
    oval(shade, x + 13, y + 12, 46, 25, 0.16);
    const shell = gradient(x - 37, y, x + 35, y, '#ad9b87', '#4a4652');
    rect(shell, x - 36, y - 21, 72, 24);
    oval(shell, x, y + 3, 36, 16);
    oval('#c2b09a', x, y - 20, 36, 17);
    oval('#7e7673', x, y - 20, 31, 13);
    vent(x - 9, y - 26, 16, 9);
    line('#d2b598', 2, x - 24, y - 4, x - 24, y + 11);
    line('#473f48', 2, x - 17, y - 3, x - 17, y + 12);
    for (let i = 0; i < 4; i++) line('#caad95', 1.3, x - 24, y + i * 4, x - 17, y + i * 4);
  }
  function dish(x, y, size, accent) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(size, size);
    oval(shade, 9, 12, 25, 12, 0.28);
    block(-13, 2, 27, 12, 5, '#949b9b', '#546471', '#354858');
    line('#314351', 5, 0, 8, 0, -25);
    line(accent, 1.6, -1, 7, -1, -25);
    oval('#516575', 0, -24, 20, 10, -0.41);
    oval(gradient(-10, -35, 10, -22, '#e2efe9', '#799caa'), -2, -28, 20, 8.4, -0.41);
    line('#526772', 1.8, -3, -26, 4, -41);
    oval(accent, 4, -41, 2.8, 2.8);
    ctx.restore();
  }
  function station(x, y, frost) {
    building(x - 36, y - 16, 42, 25, 12, frost ? 'brick' : 'stone');
    if (frost) rect('#d5e7e6', x - 33, y - 13, 34, 12);
    dish(x + 24, y + 4, 0.7, frost ? '#efc389' : '#9dd5c6');
  }

  function container(x, y, iy) {
    const a = noise(x, y, 1);
    const palettes = [
      ['#cf9c66', '#9a573f', '#57434a'],
      ['#779d9b', '#4a747c', '#354e62'],
      ['#a3a9a3', '#707d80', '#4d5c6a'],
    ];
    for (let i = 0; i < 2; i++) {
      const [light, front, side] = palettes[(Math.floor(a * 3) + i + iy) % 3];
      const tx = x + 11 + i * 3,
        ty = y + 13 + i * 40,
        w = 72 - i * 5;
      shadow(tx, ty, w, 22, 9, 18);
      block(tx, ty, w, 22, 12, gradient(tx, ty, tx + w, ty + 21, light, front), front, side);
      for (let j = 3; j < w - 1; j += 5) {
        line('rgba(22,33,46,.35)', 1.3, tx + j, ty + 3, tx + j, ty + 19);
        line('rgba(255,236,193,.29)', 0.9, tx + j + 1, ty + 3, tx + j + 1, ty + 19);
      }
      rect('#d6c3a3', tx + w - 7, ty + 6, 4, 10);
    }
  }
  function crane(x, y, flip) {
    oval(shade, x + 12, y + 17, 40, 25, 0.2);
    oval('#2b4557', x, y + 15, 31, 21);
    oval('#869195', x, y + 10, 29, 17);
    block(x - 19, y - 3, 36, 15, 13, '#667b84', '#405465', '#314456');
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(flip ? -1 : 1, 1);
    const truss = [-16, 16, -4, -33, 8, -32, 18, 13];
    line('#574950', 9, ...truss);
    line('#dfaa59', 5, ...truss);
    line('#e6ae59', 3, -12, 4, 13, 2, -7, -18, 11, -17, -12, 4);
    line('#604c45', 8, -4, -33, 33, -29);
    line('#f2bf6c', 4.5, -4, -34, 33, -30);
    line('#b8c4c2', 1.4, 31, -28, 31, -6, 27, -4);
    rect('#e4ccb0', 25, -6, 6, 4);
    ctx.restore();
  }
  function bulkhead(x, y, ix, iy) {
    const w = 80,
      h = 58;
    shadow(x, y, w, h, 11, 18);
    block(x, y, w, h, 17, gradient(x, y, x + w, y + h, '#b4bfc0', '#748998'), '#536677', '#34495d');
    block(x + 5, y + 6, w - 10, h - 16, 5, '#7b919a', '#495e6f', '#4d5f71');
    line('#425b6a', 1.7, x + 10, y + 25, x + w - 10, y + 25);
    line('#a6b6b7', 1.2, x + 10, y + 27, x + w - 10, y + 27);
    for (let i = 0; i < 3; i++) vent(x + 9 + 21 * i, y + 10, 15, 8);
    for (let i = 6; i < w - 2; i += 7) {
      rect((i + ix + iy) % 3 ? '#293c4b' : '#d2a46e', x + 4 + i, y + h + 5, 4, 3);
    }
    line('#a6b1b4', 2, x + 15, y + 40, x + w - 14, y + 40);
  }
  function turret(x, y, angle) {
    oval(shade, x + 10, y + 13, 39, 31, 0.19);
    oval('#354759', x + 2, y + 7, 36, 30);
    oval('#ad987a', x, y, 36, 30);
    oval('#536878', x, y, 32, 26);
    oval('#34485a', x + 3, y + 2, 24, 22);
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    for (const tx of [-10, 3]) block(tx, -39, 7, 38, 4, '#bbc1ba', '#6d7e8b', '#475b6d');
    block(-15, -14, 30, 28, 8, gradient(-15, -14, 15, 14, '#b7bdb4', '#788b98'), '#617386', '#405569');
    rect('#334d5e', -9, -8, 18, 5);
    line('#d8b37b', 2.3, -6, 7, 6, 7);
    ctx.restore();
    oval('#efd296', x + 24, y + 15, 2.3, 1.8);
  }
  function metalEdges() {
    eachTile((t, x, y, ix, iy) => {
      const water = scene === 'citadel' ? '#22384f' : '#203e53';
      const isGap = (c) => c === '~';
      if (isGap(t)) return;
      // Treat walkable deck as linked plates, not individual raised squares.
      if (isGap(tile(ix, iy + 1))) {
        rect('rgba(10,26,42,.4)', x, y + 100, 100, 13);
        rect(water, x, y + 97, 100, 8);
        line('#829da5', 1.7, x + 1, y + 97, x + 99, y + 97);
        for (let i = 9; i < 98; i += 18) rect('#5c7684', x + i, y + 99, 2, 4);
      }
      if (isGap(tile(ix + 1, iy))) {
        rect('rgba(11,26,43,.48)', x + 98, y, 9, 100);
        line('#698995', 1.7, x + 97, y + 1, x + 97, y + 99);
      }
      if (isGap(tile(ix - 1, iy))) line('#b0bab7', 1.8, x + 2, y + 1, x + 2, y + 99);
      if (isGap(tile(ix, iy - 1))) line('#809aa3', 1.8, x + 1, y + 2, x + 99, y + 2);
    });
  }

  if (scene === 'aurora') {
    city();
  } else {
    if (scene === 'delta' || scene === 'frost' || scene === 'geothermal') {
      const [p, width] = {
        delta: [deltaChannel, 84],
        frost: [frostChannel, 152],
        geothermal: [hotChannel, 103],
      }[scene];
      banks(p, width, scene);
      const bridgeWidth = scene === 'geothermal' ? 184 : 108;
      const bridgeDepth = scene === 'geothermal' ? 60 : 56;
      eachTile((t, x, y) => {
        if (t === '-')
          ctx.clearRect(x + 50 - bridgeWidth / 2, y + 50 - bridgeDepth / 2, bridgeWidth, bridgeDepth);
      });
      eachTile((t, x, y, ix, iy) => {
        if (t !== '-' || tile(ix - 1, iy) === '-') return;
        let run = 1;
        while (tile(ix + run, iy) === '-') run++;
        span(
          x + 50 - bridgeWidth / 2,
          y + 50 - bridgeDepth / 2,
          bridgeWidth + (run - 1) * 100,
          bridgeDepth,
          scene,
        );
      });
    }
    if (scene === 'lunar') {
      for (const args of [
        [350, 350, 260],
        [1250, 350, 340],
        [650, 1050, 340],
        [1550, 1350, 240],
        [150, 1650, 280],
      ])
        basin(...args);
    }
    const metal = scene === 'launch' || scene === 'citadel';
    if (metal) metalEdges();
    eachTile((t, x, y, ix, iy) => {
      if (t !== '^' && t !== 'T') return;
      if (metal) {
        if (scene === 'launch') {
          if (t === '^') crane(x + 50, y + 50, ix > 8);
          else container(x, y, iy);
        } else if (t === '^') turret(x + 50, y + 50, (ix - 8.5) * 0.091 + (iy > 9 ? Math.PI : 0));
        else bulkhead(x + 10, y + 10, ix, iy);
      } else if (t === '^') {
        rocks(x, y);
      } else if (scene === 'geothermal') {
        steam(x + 50, y + 65, noise(ix, iy, 2));
      } else if (scene === 'lunar') {
        slab(x + 36, y + 47, 37, 27, 11, scene, 3);
        slab(x + 65, y + 64, 22, 14, 5, scene, 5);
      } else vegetation(x, y, ix, iy);
    });
    // Cut through the overlay only, so the authored lanes stay continuous over terrain edges.
    const route = {
      'red-pass': [
        'M-40 575C59 575 148 516 199 469S333 442 429 446S492 367 565 348S705 363 850 350S957 320 1040 330',
        31,
      ],
      twilight: ['M1550 1150 L1150 950 L750 1150 L350 750 L150 750', 10],
    }[scene];
    if (route) {
      ctx.save();
      ctx.globalCompositeOperation = 'destination-out';
      ctx.strokeStyle = '#000';
      ctx.lineWidth = route[1];
      ctx.stroke(new Path2D(route[0]));
      ctx.restore();
    }
    if (scene === 'frost') station(1050, 53, true);
    if (scene === 'twilight') station(150, 746, false);
    if (scene === 'geothermal') {
      for (const [x, y] of [
        [1230, 160],
        [1350, 160],
        [1470, 160],
        [1460, 337],
        [1150, 358],
      ])
        tank(x, y);
    }
    if (scene === 'lunar') {
      for (const args of [
        [252, 608, 1.45],
        [964, 832, 1],
        [1214, 1420, 1.12],
      ])
        dish(...args, '#e2b775');
    }
  }

  // Lower local contrast under the objective's ring without removing its structure or backdrop.
  if (beacon) {
    const x = beacon.x * 100 + 50,
      y = beacon.y * 100 + 50;
    const mask = ctx.createRadialGradient(x, y, 6, x, y, 39);
    mask.addColorStop(0, 'rgba(0,0,0,.68)');
    mask.addColorStop(1, 'transparent');
    ctx.globalCompositeOperation = 'destination-out';
    rect(mask, x - 39, y - 39, 78, 78);
    ctx.globalCompositeOperation = 'source-over';
  }
  return canvas;
}
