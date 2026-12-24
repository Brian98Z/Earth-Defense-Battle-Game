// World-space Canvas effects. Positions sent by the caller are tile centers;
// all geometry below is in cell units, independent of zoom and device pixel ratio.
function drawWeaponFx(ctx, size, from, to, kind, t, fade, destroyed) {
  if (fade >= 1) return;

  const tau = Math.PI * 2;
  const healing = kind === 'heal';
  const flying = kind === 'wing' || kind === 'saucer';
  const beam = kind === 'rail' || kind === 'sniper';
  const plasma =
    kind === 'scout' || kind === 'assault' || kind === 'heavy' || kind === 'siege' || kind === 'saucer';
  let color, radius, weight;
  switch (kind) {
    case 'vanguard':
      color = '#ffc451';
      radius = 0.034;
      weight = 0.72;
      break;
    case 'support':
      color = '#ffac56';
      radius = 0.065;
      weight = 1.16;
      break;
    case 'medic':
      color = '#fff0a1';
      radius = 0.029;
      weight = 0.54;
      break;
    case 'armor':
      color = '#ff883f';
      radius = 0.093;
      weight = 1.36;
      break;
    case 'wing':
      color = '#8deaff';
      radius = 0.042;
      weight = 1;
      break;
    case 'rail':
      color = '#a6a9ff';
      radius = 0.071;
      weight = 1.26;
      break;
    case 'heal':
      color = '#65ffbf';
      radius = 0.047;
      weight = 1;
      break;
    case 'scout':
      color = '#55e9ff';
      radius = 0.039;
      weight = 0.61;
      break;
    case 'assault':
      color = '#ff5ac8';
      radius = 0.05;
      weight = 0.85;
      break;
    case 'heavy':
      color = '#9b6dff';
      radius = 0.105;
      weight = 1.33;
      break;
    case 'claw':
      color = '#c7ff55';
      radius = 0.055;
      weight = 0.81;
      break;
    case 'sniper':
      color = '#ff567e';
      radius = 0.036;
      weight = 0.8;
      break;
    case 'siege':
      color = '#55ffd9';
      radius = 0.104;
      weight = 1.52;
      break;
    case 'saucer':
      color = '#6f9bff';
      radius = 0.063;
      weight = 1.11;
      break;
    default:
      return;
  }

  const dx = (to.x - from.x) / size;
  const dy = (to.y - from.y) / size;
  const distance = Math.hypot(dx, dy);
  const ux = distance ? dx / distance : 1;
  const uy = distance ? dy / distance : 0;
  const angle = Math.atan2(uy, ux);
  const launch = flying ? -0.29 : -0.11;
  const hitY = -0.08;
  const groundY = 0.21;
  const clamp = (n) => Math.max(0, Math.min(1, n));
  const easeOut = (n) => n * (2 - n);
  const core = plasma || healing ? '#edfffb' : '#fff7dd';

  ctx.save();
  try {
    ctx.translate(from.x, from.y);
    ctx.scale(size, size);
    const alpha = ctx.globalAlpha;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.setLineDash([]);
    ctx.shadowColor = color;
    ctx.shadowBlur = 0.08 * size;

    if (fade < 0) {
      if (healing) aidFlight();
      else if (beam) lance();
      else if (kind === 'claw') claw();
      else volley();
    } else if (healing) {
      mend();
    } else {
      burst();
    }

    function oval(x, y, rx, ry, paint, opacity, width = 0, start = 0, end = tau) {
      ctx.globalAlpha = alpha * opacity;
      ctx.beginPath();
      ctx.ellipse(x, y, rx, ry, 0, start, end);
      if (width) {
        ctx.strokeStyle = paint;
        ctx.lineWidth = width;
        ctx.stroke();
      } else {
        ctx.fillStyle = paint;
        ctx.fill();
      }
    }

    function halo(x, y, r, opacity, paint = color) {
      const light = ctx.createRadialGradient(x, y, 0, x, y, r);
      light.addColorStop(0, paint);
      light.addColorStop(1, 'transparent');
      oval(x, y, r, r, light, opacity);
    }

    function streak(x, y, ex, ey, width, paint, opacity) {
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(ex, ey);
      stroke(width, paint, opacity);
    }

    function stroke(width, paint, opacity) {
      ctx.globalAlpha = alpha * opacity;
      ctx.lineWidth = width;
      ctx.strokeStyle = paint;
      ctx.stroke();
    }

    function groundShadow(x, y, r, opacity) {
      oval(x + 0.055, y + 0.04, r * 1.38, r * 0.48, '#060d1c', opacity * 0.42);
      oval(x + 0.025, y + 0.012, r, r * 0.32, '#101831', opacity);
    }

    function plus(x, y, r, opacity) {
      ctx.beginPath();
      ctx.moveTo(x - r, y);
      ctx.lineTo(x + r, y);
      ctx.moveTo(x, y - r);
      ctx.lineTo(x, y + r);
      stroke(r * 0.75, color, opacity * 0.35);
      stroke(r * 0.29, core, opacity);
    }

    function muzzle(x, y, power) {
      if (power <= 0) return;
      const r = (0.11 + radius) * weight;
      halo(x, y, r * 1.7, 0.66 * power);
      streak(x - ux * r * 0.4, y - uy * r * 0.4, x + ux * r * 0.72, y + uy * r * 0.72, r * 0.25, core, power);
      oval(x, y, r * (1.18 - 0.35 * power), r * 0.39, color, 0.52 * power, 0.02);
    }

    function volley() {
      const triple = kind === 'vanguard';
      const paired = kind === 'wing' || kind === 'saucer' || kind === 'assault';
      const count = triple ? 3 : paired ? 2 : 1;
      const mortar = kind === 'support' || kind === 'siege';
      const rocket = kind === 'wing';
      const smokeTrail = rocket || mortar || kind === 'armor';
      let lift = flying ? 0.15 : 0;
      if (mortar) {
        lift = kind === 'siege' ? 0.92 : 0.68;
        const top = typeof camera === 'undefined' ? 0 : camera.y * size;
        if (Math.min(from.y, to.y) - top < size * (lift + 0.24)) lift *= -0.8;
      }

      for (let i = 0; i < count; i++) {
        const delay = triple ? i * 0.19 : kind === 'assault' ? i * 0.12 : 0;
        const duration = triple ? 0.62 : kind === 'assault' ? 1 - delay : 1;
        const age = (t - delay) / duration;
        if (age < 0) continue;
        const lane = paired ? (i ? 1 : -1) * (flying ? 0.16 : 0.083) : triple ? (i - 1) * 0.053 : 0;
        const mx = -uy * lane;
        const my = launch + ux * lane;
        if (age > 1) {
          // Early rounds scatter a small glint; the caller still times the real hit.
          if (triple && age < 1.15) {
            const glint = 1 - (age - 1) / 0.15;
            streak(
              dx,
              dy + hitY,
              dx + ux * 0.09 - uy * lane,
              dy + hitY + uy * 0.09 + ux * lane,
              0.018,
              core,
              glint,
            );
          }
          continue;
        }
        const p = rocket ? age * (0.67 + 0.33 * age) : kind === 'scout' ? easeOut(age) : age;
        const approach = 1 - clamp((age - 0.87) / 0.13);
        const start = Math.max(
          0,
          p - Math.min(0.38, (rocket ? 0.96 : mortar ? 0.8 : triple ? 0.57 : 0.72) / Math.max(1, distance)),
        );
        const x = pathX(p);
        const y = pathY(p);
        if (mortar || flying) {
          const height = Math.abs(lift * 4 * p * (1 - p)) + (flying ? 0.16 * (1 - p) : 0);
          groundShadow(dx * p, dy * p + groundY, 0.1 + height * 0.1, (0.28 * approach) / (1 + height * 2));
        }
        if (smokeTrail) {
          for (let j = 4; j >= 1; j--) {
            const u = p - j * (rocket ? 0.049 : 0.061);
            if (u < 0) continue;
            const r = radius * (0.58 + 0.27 * j);
            const air = clamp(u * 18) * approach;
            oval(
              pathX(u) + j * 0.009,
              pathY(u) - j * 0.016,
              r * 1.15,
              r * 0.74,
              '#263447',
              air * (0.4 - 0.069 * j),
            );
          }
        }
        if (p > start) {
          const gradient = ctx.createLinearGradient(pathX(start), pathY(start), x, y);
          gradient.addColorStop(0, 'transparent');
          gradient.addColorStop(1, color);
          ctx.beginPath();
          ctx.moveTo(pathX(start), pathY(start));
          for (let j = 1; j <= 6; j++) {
            const u = start + ((p - start) * j) / 6;
            ctx.lineTo(pathX(u), pathY(u));
          }
          stroke(radius * 3.4, gradient, 0.23 * approach);
          stroke(radius * (plasma ? 1.45 : 0.89), gradient, 0.94 * approach);
        }
        if (approach > 0) {
          halo(x, y, radius * (plasma ? 3.8 : 3.1), 0.74 * approach);
          const q = Math.max(0, p - 0.023);
          if (plasma || mortar || kind === 'armor') {
            oval(x, y, radius, radius * 0.84, color, approach * 0.89);
            oval(x - radius * 0.23, y - radius * 0.25, radius * 0.55, radius * 0.44, core, approach);
            if (kind === 'heavy' || kind === 'siege') {
              oval(x, y, radius * 1.6, radius * 1.13, color, approach * 0.76, 0.017, t * 5, t * 5 + 3.8);
            }
          } else {
            streak(pathX(q), pathY(q), x, y, radius * 1.2, core, approach);
          }
          if (flying || kind === 'scout') {
            const u = Math.max(0, p - 0.08);
            oval(pathX(u), pathY(u), radius * 0.36, radius * 0.36, color, approach * 0.73);
          }
        }
        muzzle(mx, my, clamp(1 - age * 6) ** 2);

        function pathX(u) {
          return dx * u - uy * lateral(u);
        }
        function pathY(u) {
          return dy * u + launch * (1 - u) + hitY * u + ux * lateral(u) - lift * 4 * u * (1 - u);
        }
        function lateral(u) {
          const drift = kind === 'saucer' ? 0.08 * Math.sin(u * Math.PI * 3) : 0;
          return lane * (1 - u * u) + (i ? drift : -drift) * (1 - u);
        }
      }
    }

    function lance() {
      const rail = kind === 'rail';
      const release = rail ? 0.43 : 0.61;
      const mx = ux * 0.17;
      const my = launch + uy * 0.17;
      if (t < release) {
        const charge = easeOut(t / release);
        halo(mx, my, 0.09 + charge * 0.15, 0.35 + charge * 0.42);
        oval(mx, my, 0.035 + charge * 0.095, 0.027 + charge * 0.058, color, 0.8, 0.018, t * 8, t * 8 + 4.6);
        oval(mx, my, 0.018 + charge * 0.024, 0.018 + charge * 0.024, core, 0.82);
        return;
      }
      const p = (t - release) / (1 - release);
      const head = easeOut(clamp(p * (rail ? 2.6 : 3.6)));
      const tail = clamp((p - 0.52) * 1.65) ** 2;
      const ex = mx + (dx - mx) * head;
      const ey = my + (dy + hitY - my) * head;
      const sx = mx + (dx - mx) * tail;
      const sy = my + (dy + hitY - my) * tail;
      const brightness = 1 - p * 0.83;
      streak(sx, sy, ex, ey, radius * (rail ? 4.3 : 3.5), color, 0.24 * brightness);
      streak(sx, sy, ex, ey, radius * (1.55 - p * 0.65), color, 0.94 * brightness);
      streak(sx, sy, ex, ey, radius * (0.62 - p * 0.29), core, brightness);
      if (rail) {
        for (let i = 0; i < 3; i++) {
          const u = head - i * 0.13 - p * 0.26;
          if (u <= tail) continue;
          const r = 0.07 + p * 0.14;
          ctx.beginPath();
          ctx.ellipse(mx + (dx - mx) * u, my + (dy + hitY - my) * u, r * 0.36, r, angle, 0, tau);
          stroke(0.016, color, 0.68 * brightness);
        }
      }
      muzzle(mx, my, clamp(1 - p * 2.8));
    }

    function claw() {
      // Two moving crescents, not a line between tiles.
      for (let i = 0; i < 2; i++) {
        const p = (t - i * 0.13) / (1 - i * 0.13);
        if (p < 0) continue;
        const u = p * p;
        const r = 0.14 + 0.15 * p;
        const side = i ? -1 : 1;
        const a = angle - side * (1.17 - 0.82 * p);
        const x = dx * u - uy * 0.12 * side * (1 - p);
        const y = dy * u + hitY - 0.1 * Math.sin(p * Math.PI);
        const opacity = clamp(p * 11) * (1 - p * 0.48);
        ctx.beginPath();
        ctx.ellipse(x, y, r, r * 0.53, a, -1.18, 1.18);
        stroke(0.104, color, 0.24 * opacity);
        stroke(0.04, color, 0.94 * opacity);
        ctx.beginPath();
        ctx.ellipse(x, y, r, r * 0.53, a, -0.68, 0.68);
        stroke(0.015, core, opacity);
      }
      muzzle(ux * 0.11, launch + uy * 0.11, clamp(1 - t * 4));
    }

    function aidFlight() {
      if (!distance) {
        const r = 0.36 + 0.15 * t;
        oval(0, groundY, r, r * 0.32, color, 0.36 + t * 0.3, 0.025);
        for (let i = 0; i < 3; i++) {
          const a = (i * tau) / 3 + t * 2.6;
          plus(Math.cos(a) * r, Math.sin(a) * r * 0.28 - t * 0.24, 0.046, 0.35 + t * 0.53);
        }
        return;
      }
      muzzle(0, launch, clamp(1 - t * 5));
      for (let i = 3; i >= 0; i--) {
        const p = t - i * 0.063;
        if (p < 0) continue;
        const x = dx * p;
        const y = dy * p + hitY - 0.22 * 4 * p * (1 - p);
        if (i === 0) {
          halo(x, y, 0.16, 0.78);
          plus(x, y, radius, 0.95);
        } else {
          oval(x, y, radius * (0.69 - i * 0.14), radius * (0.69 - i * 0.14), color, 0.74 - i * 0.16);
        }
      }
    }

    function mend() {
      const f = easeOut(fade);
      const r = 0.31 + 0.47 * f;
      oval(dx, dy + groundY, r, r * 0.32, color, 0.72 * (1 - fade), 0.035 - 0.018 * f);
      if (fade < 0.35) halo(dx, dy + hitY, 0.24 + 0.18 * f, 0.37 * (1 - fade / 0.35));
      for (let i = 0; i < 5; i++) {
        const a = (i * tau) / 5 + fade * 1.6;
        const x = dx + Math.cos(a) * (0.35 + 0.22 * f);
        const y = dy + Math.sin(a) * 0.15 - fade * (0.37 + (i % 3) * 0.13);
        plus(x, y, (i % 2 ? 0.048 : 0.071) * (1 - fade * 0.44), (1 - fade) ** 1.25);
      }
    }

    function burst() {
      const f = fade;
      const left = 1 - f;
      const spread = easeOut(f);
      const force = weight * (destroyed ? 1.24 : 1);
      const y = dy + hitY;
      const intensity = clamp(1 - f * 4.8);
      const wave = 0.23 + 0.62 * spread * force;
      const floor = dy + groundY;
      groundShadow(dx, floor, 0.17 + 0.28 * spread * force, left * 0.26);
      if (intensity > 0) {
        ctx.beginPath();
        ctx.ellipse(dx + 0.06, floor + 0.035, wave, wave * 0.25, 0, 0, tau);
        ctx.strokeStyle = color;
        ctx.lineWidth = 0.022;
        ctx.globalAlpha = alpha * intensity * 0.56;
        ctx.stroke();
      }
      oval(dx, floor, wave, wave * 0.32, color, left * 0.32, 0.061 * left + 0.012);
      oval(dx, floor, wave, wave * 0.32, core, 0.81 * left * left, 0.016, 0.06, Math.PI - 0.06);
      if (destroyed || weight > 1.25) {
        const second = Math.max(0, f - 0.14);
        if (second > 0) {
          const r = 0.19 + second * force * 0.82;
          oval(dx, floor, r, r * 0.32, color, 0.46 * left * left * clamp(second * 18), 0.024);
        }
      }

      const smoke = destroyed ? 7 : weight >= 1 ? 4 : 2;
      for (let i = 0; i < smoke; i++) {
        const p = clamp((f - i * 0.028) * 1.24);
        if (p === 0 || p === 1) continue;
        const a = i * 2.4 + angle;
        const r = (0.08 + p * 0.14) * force;
        const x = dx + Math.cos(a) * (0.18 + 0.52 * p) + p * 0.18;
        const sy = y + Math.sin(a) * 0.16 - p * (0.28 + (i % 3) * 0.085);
        const opacity = (destroyed ? 0.34 : 0.22) * (1 - p) * clamp(p * 8);
        oval(x + r * 0.15, sy + r * 0.16, r, r * 0.74, '#202b43', opacity);
        oval(x - r * 0.18, sy - r * 0.16, r * 0.76, r * 0.6, plasma ? color : '#baa99b', opacity * 0.49);
      }

      if (intensity > 0) {
        halo(dx, y, 0.21 + force * (0.15 + f * 0.34), intensity * 0.88);
        oval(dx - 0.024, y - 0.03, 0.1 * force, 0.077 * force, core, intensity * 0.95);
        streak(
          dx - ux * 0.13,
          y - uy * 0.13,
          dx + ux * (0.2 + force * 0.13),
          y + uy * (0.2 + force * 0.13),
          0.036 * force,
          color,
          intensity * 0.92,
        );
      }

      // Fixed angular offsets and a gravity term keep shards stable on replay.
      const count = destroyed ? 15 : weight > 1 ? 10 : 6;
      for (let i = 0; i < count; i++) {
        const life = 0.42 + (i % 5) * 0.135;
        if (f >= life) continue;
        const a = angle + i * 2.39996;
        const vx = Math.cos(a);
        const vy = Math.sin(a);
        const reach = (0.32 + (i % 4) * 0.14) * force;
        const rise = (0.65 + (i % 3) * 0.24) * force;
        const hop = Math.max(0, f * (rise - f * rise * 1.48));
        const x = dx + vx * (0.1 + spread * reach) + ux * spread * 0.13;
        const sy = y + vy * (0.065 + spread * reach * 0.44) - hop;
        const hot = (1 - f / life) ** 1.35;
        const tail = (0.055 + (i % 3) * 0.038) * force * hot;
        if (destroyed && i % 3 === 0) {
          const spin = a + f * 9;
          const rx = Math.cos(spin) * 0.045 * force;
          const ry = Math.sin(spin) * 0.045 * force;
          ctx.beginPath();
          ctx.moveTo(x + rx, sy + ry);
          ctx.lineTo(x - ry * 0.56, sy + rx * 0.56);
          ctx.lineTo(x - rx, sy - ry);
          ctx.lineTo(x + ry * 0.45, sy - rx * 0.45);
          ctx.closePath();
          ctx.fillStyle = plasma ? '#29385d' : '#493237';
          ctx.globalAlpha = alpha * hot;
          ctx.fill();
          streak(x + rx, sy + ry, x - ry * 0.56, sy + rx * 0.56, 0.014, color, hot * 0.92);
        } else {
          const tx = x - vx * tail;
          const ty = sy - vy * tail * 0.48 + tail * (0.6 - f * 1.4);
          streak(tx, ty, x, sy, 0.034 * force, color, hot * 0.82);
          streak((tx + x) * 0.5, (ty + sy) * 0.5, x, sy, 0.012 * force, core, hot);
        }
      }
    }
  } finally {
    ctx.restore();
  }
}

// Lightweight SVG overlay for event feedback. Canvas remains source of truth.
(() => {
  const svg = document.getElementById('battleFx');
  const labelLayer = document.getElementById('battleFxLabels');
  if (!svg || !labelLayer) return;
  const active = new Map();
  let serial = 0;
  const reduced = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const point = (cell) => {
    // Match the canvas transform exactly: drawMap() translates by
    // -camera*size and draws a cell at (x+0.5)*size. cellSize() already
    // resolves the portrait/landscape span, so the overlay lands on the same
    // cell the canvas painted instead of drifting to a viewport corner.
    const camera = window.battleCamera;
    const size = cellSize();
    const rect = document.getElementById('battleCanvas').getBoundingClientRect();
    const px = (cell.x - camera.x + 0.5) * size;
    const py = (cell.y - camera.y + 0.5) * size;
    return { x: (px / rect.width) * 100, y: (py / rect.height) * 100 };
  };
  const setPoint = (node, xAttr, yAttr, cell) => {
    const p = point(cell);
    node.setAttribute(xAttr, p.x.toFixed(3));
    node.setAttribute(yAttr, p.y.toFixed(3));
  };
  const create = (kind, data, life = 700) => {
    const group = document.createElementNS('http://www.w3.org/2000/svg', 'g');
    group.classList.add('battle-fx__event', `battle-fx__${kind}`);
    group.dataset.fxId = String(++serial);
    svg.append(group);
    const record = { group, kind, data };
    active.set(group.dataset.fxId, record);
    window.setTimeout(() => {
      group.remove();
      record.labels?.forEach((n) => n.remove());
      active.delete(group.dataset.fxId);
    }, reduced() ? Math.min(life, 300) : life);
    return record;
  };
  const line = (record, from, to, className) => {
    const node = document.createElementNS('http://www.w3.org/2000/svg', 'line');
    for (const token of className.split(' ')) node.classList.add(token);
    node.dataset.from = JSON.stringify(from);
    node.dataset.to = JSON.stringify(to);
    record.group.append(node);
    setPoint(node, 'x1', 'y1', from);
    setPoint(node, 'x2', 'y2', to);
    return node;
  };
  const circle = (record, cell, className) => {
    const node = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
    for (const token of className.split(' ')) node.classList.add(token);
    node.dataset.cell = JSON.stringify(cell);
    record.group.append(node);
    setPoint(node, 'cx', 'cy', cell);
    return node;
  };
  const labelPoint = (cell) => {
    const camera = window.battleCamera;
    const size = cellSize();
    const rect = document.getElementById('battleCanvas').getBoundingClientRect();
    return {
      x: rect.left + (cell.x - camera.x + 0.5) * size,
      y: rect.top + (cell.y - camera.y + 0.5) * size,
    };
  };
  const placeLabel = (node, cell) => {
    const p = labelPoint(cell);
    node.style.left = `${p.x.toFixed(1)}px`;
    node.style.top = `${p.y.toFixed(1)}px`;
  };
  const text = (record, cell, value, tone = 'damage') => {
    const node = document.createElement('div');
    node.className = `battle-fx__label battle-fx__label--${tone}`;
    node.dataset.cell = JSON.stringify(cell);
    node.textContent = value;
    labelLayer.append(node);
    placeLabel(node, cell);
    record.labels ??= [];
    record.labels.push(node);
    return node;
  };
  const move = (path) => {
    if (!path?.length) return;
    const record = create('move', { path }, 620);
    const points = path.map((cell) => {
      const p = point(cell);
      return `${p.x.toFixed(3)},${p.y.toFixed(3)}`;
    }).join(' ');
    record.group.dataset.path = JSON.stringify(path);
    const trail = document.createElementNS('http://www.w3.org/2000/svg', 'polyline');
    trail.classList.add('battle-fx__move-trail');
    trail.setAttribute('points', points);
    record.group.append(trail);
    path.forEach((cell) => circle(record, cell, 'battle-fx__move-node'));
  };
  const shot = (from, to, tone = 'damage') => {
    if (!from || !to) return;
    const record = create('shot', { from, to }, reduced() ? 300 : 620);
    line(record, from, to, `battle-fx__shot-line battle-fx__shot-line--${tone}`);
    circle(record, to, 'battle-fx__shot-target');
  };
  // Coordinated fire: every participating squad launches in one synchronized group.
  const salvo = (volleys, to, tone = 'tactic') => {
    if (!volleys?.length || !to) return;
    const record = create('salvo', { volleys, to }, reduced() ? 300 : 620);
    for (const from of volleys) {
      line(record, from, to, `battle-fx__shot-line battle-fx__shot-line--${tone}`);
      circle(record, from, 'battle-fx__shot-target');
    }
    circle(record, to, 'battle-fx__shot-target');
  };
  const impact = (cell, tone = 'damage', amount = 0, destroyed = false) => {
    if (!cell) return;
    const record = create('impact', { cell }, destroyed ? 900 : 620);
    record.group.classList.toggle('is-destroyed', destroyed);
    circle(record, cell, `battle-fx__impact-ring battle-fx__impact-ring--${tone}`);
    circle(record, cell, 'battle-fx__impact-core');
    if (amount) text(record, { x: cell.x, y: cell.y - 0.28 }, `${tone === 'heal' ? '+' : '−'}${amount}`, tone);
  };
  const clear = () => {
    active.clear();
    svg.replaceChildren();
    labelLayer.replaceChildren();
  };
  const refresh = () => {
    for (const { group, labels } of active.values()) {
      labels?.forEach((node) => placeLabel(node, JSON.parse(node.dataset.cell)));
      for (const node of group.querySelectorAll('[data-cell]')) {
        setPoint(node, 'cx', 'cy', JSON.parse(node.dataset.cell));
      }
      for (const node of group.querySelectorAll('[data-from]')) {
        setPoint(node, 'x1', 'y1', JSON.parse(node.dataset.from));
        setPoint(node, 'x2', 'y2', JSON.parse(node.dataset.to));
      }
      const trail = group.querySelector('.battle-fx__move-trail');
      if (trail) trail.setAttribute('points', JSON.parse(group.dataset.path || '[]').map((cell) => { const p = point(cell); return `${p.x.toFixed(3)},${p.y.toFixed(3)}`; }).join(' '));
    }
  };
  window.battleFx = { move, shot, salvo, impact, clear, refresh };
})();

