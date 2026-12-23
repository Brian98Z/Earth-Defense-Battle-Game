// Like drawWeaponFx: tile centers in canvas world coordinates, flight t in [0, 1],
// and fade < 0 during flight or [0, 1] after contact. Draw once per affected cell.
function drawTacticFx(ctx, size, from, to, id, t, fade) {
  if (fade >= 1) return;

  const tau = 2 * Math.PI;
  const flight = fade < 0;
  const f = flight ? 0 : fade;
  const life = 1 - f;
  const spread = f * (2 - f);
  const flash = Math.max(0, 1 - f * 4);
  const dx = (to.x - from.x) / size;
  const dy = (to.y - from.y) / size;
  const distance = Math.hypot(dx, dy);
  const ux = distance ? dx / distance : 1;
  const uy = distance ? dy / distance : 0;
  const ground = 0.23;
  const hit = -0.08;
  const travel = t * t * (3 - 2 * t);
  const alpha = ctx.globalAlpha * (flight ? 1 : life);
  const light = '#fff8e8';

  // Travel in the board plane, then subtract lift in screen Y. A self-cast
  // takes a short bowed route so the flight still reads without a direction.
  function routeX(p) {
    return distance ? (p - 1) * dx : -0.23 * Math.sin(Math.PI * p);
  }
  function routeY(p, floor, lift) {
    return (p - 1) * dy + floor - lift * Math.sin(Math.PI * p);
  }
  function stroke(color, width, opacity = 1) {
    ctx.globalAlpha = alpha * opacity;
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.stroke();
  }
  function fill(color, opacity = 1) {
    ctx.globalAlpha = alpha * opacity;
    ctx.fillStyle = color;
    ctx.fill();
  }
  function ring(x, y, rx, ry, color, width, opacity = 1, start = 0, end = tau) {
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, 0, start, end);
    stroke(color, width, opacity);
  }
  function groundShadow(x, y, rx, opacity) {
    dot(x + 0.045, y + 0.035, rx * 1.2, rx * 0.28, '#07101e', opacity * 0.48);
    dot(x, y, rx, rx * 0.22, '#15243a', opacity);
  }
  function dot(x, y, rx, ry, color, opacity = 1) {
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, 0, 0, tau);
    fill(color, opacity);
  }
  function gem(x, y, w, h, color, rim, opacity = 1) {
    ctx.beginPath();
    ctx.moveTo(x, y - h);
    ctx.lineTo(x + w, y);
    ctx.lineTo(x, y + h);
    ctx.lineTo(x - w, y);
    ctx.closePath();
    fill(color, opacity);
    stroke(rim, 0.017, opacity);
  }
  function track(p, span, floor, lift) {
    const start = Math.max(0, p - span);
    ctx.beginPath();
    ctx.moveTo(routeX(start), routeY(start, floor, lift));
    for (let i = 1; i <= 8; i++) {
      const q = start + ((p - start) * i) / 8;
      ctx.lineTo(routeX(q), routeY(q, floor, lift));
    }
  }
  function chevron(x, y, depth, width, color, opacity = 1) {
    ctx.beginPath();
    ctx.moveTo(x - ux * depth - uy * width, y - uy * depth + ux * width);
    ctx.lineTo(x, y);
    ctx.lineTo(x - ux * depth + uy * width, y - uy * depth - ux * width);
    stroke(color, 0.05, opacity);
  }

  ctx.save();
  try {
    ctx.translate(to.x, to.y);
    ctx.scale(size, size);
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    ctx.setLineDash([]);
    ctx.shadowColor = 'rgba(96, 210, 255, 0.5)';
    ctx.shadowBlur = 0.08 * size;
    if (!flight) groundShadow(0, ground, 0.22 + spread * 0.14, life * 0.72);

    switch (id) {
      case 'salvo': {
        // Synchronized coordinated volley: paired bright rails converge on the target.
        const amber = '#ffc270';
        const crimson = '#ff6a4d';
        if (flight) {
          track(travel, 0.52, hit, 0.12);
          stroke(crimson, 0.075, 0.42);
          stroke(amber, 0.035, 0.86);
          const x = routeX(travel);
          const y = routeY(travel, hit, 0.12);
          chevron(x, y, 0.13, 0.095, light);
        } else {
          ring(0, hit, 0.14 + spread * 0.2, 0.07 + spread * 0.08, amber, 0.026, flash);
          chevron(0, hit, 0.17 + spread * 0.1, 0.14 + spread * 0.1, crimson, life * 0.85);
          chevron(0, hit, 0.09, 0.07, light, flash);
        }
        break;
      }
      case 'rush': {
        // A wedge of overlapping afterimages breaks into a forward fan.
        const red = '#ff5849';
        if (flight) {
          track(travel, 0.34, hit, 0.17);
          stroke(red, 0.12, 0.32);
          for (let i = 3; i >= 0; i--) {
            const p = Math.max(0, travel - i * 0.057);
            chevron(routeX(p), routeY(p, hit, 0.17), 0.2 - i * 0.027, 0.16 - i * 0.027, red, 1 - i * 0.22);
          }
          chevron(routeX(travel), routeY(travel, hit, 0.17), 0.13, 0.09, light);
        } else {
          const x = ux * spread * 0.35;
          const y = hit + uy * spread * 0.35;
          chevron(x + ux * 0.13, y + uy * 0.13, 0.2, 0.17, light, flash);
          chevron(x, y, 0.23, 0.18 + spread * 0.19, red);
          for (let i = -2; i <= 2; i++) {
            const along = (0.22 + spread * 0.31) * (1 - Math.abs(i) * 0.09);
            const side = i * (0.045 + spread * 0.095);
            ctx.beginPath();
            ctx.moveTo(ux * along * 0.52 - uy * side * 0.72, hit + uy * along * 0.52 + ux * side * 0.72);
            ctx.lineTo(ux * along - uy * side, hit + uy * along + ux * side);
            stroke(i % 2 ? '#ffb45e' : red, 0.026, 0.8);
          }
        }
        break;
      }
      case 'breach': {
        // Two plates pinch shut, then split down a bright seam and tumble outward.
        const amber = '#ffc270';
        const opening = flight ? 0.14 * (1 - travel) : 0.24 * spread;
        const x = flight ? routeX(travel) : 0;
        const y = flight ? routeY(travel, hit, 0.22) : hit + f * f * 0.19;
        const twist = flight ? 0.3 * (1 - travel) : spread * 0.77;
        for (let side = -1; side <= 1; side += 2) {
          ctx.save();
          ctx.translate(x + side * opening, y - spread * 0.11);
          ctx.rotate(side * twist);
          ctx.beginPath();
          ctx.moveTo(0, -0.23);
          ctx.lineTo(side * 0.21, -0.13);
          ctx.lineTo(side * 0.2, 0.09);
          ctx.lineTo(side * 0.07, 0.21);
          ctx.lineTo(0, 0.12);
          ctx.lineTo(side * 0.044, 0.015);
          ctx.lineTo(-side * 0.023, -0.068);
          ctx.closePath();
          fill(side > 0 ? '#71424d' : '#b3654a', 0.9);
          stroke(amber, 0.02);
          ctx.restore();
        }
        if (!flight) {
          ctx.beginPath();
          ctx.moveTo(0.06, hit - 0.27 - spread * 0.12);
          ctx.lineTo(-0.052, hit - 0.032);
          ctx.lineTo(0.025, hit - 0.043);
          ctx.lineTo(-0.06, hit + 0.24 + spread * 0.1);
          stroke(amber, 0.082, flash * 0.6);
          stroke(light, 0.032, flash);
        }
        break;
      }
      case 'push': {
        // Low compression wave with upright pressure ribs sweeping downrange.
        const blue = '#89e5ff';
        if (flight) {
          const x = routeX(travel);
          const y = routeY(travel, ground, 0.035);
          ring(x, y, 0.14 + t * 0.09, 0.05 + t * 0.03, blue, 0.035, 0.78);
          chevron(x + ux * 0.1, y - 0.13 + uy * 0.1, 0.13, 0.14, blue, 0.85);
        } else {
          for (let i = 2; i >= 0; i--) {
            const p = spread * (1 - i * 0.23);
            const radius = 0.14 + p * 0.29;
            const x = ux * (0.04 + p * 0.41);
            const y = ground + uy * (0.04 + p * 0.41);
            ring(x, y, radius, radius * 0.36, blue, 0.025, 0.46 - i * 0.1);
            chevron(
              x + ux * radius * 0.65,
              y + uy * radius * 0.65 - 0.12,
              radius * 0.42,
              radius * 0.73,
              i === 0 ? '#daffff' : blue,
              0.9 - i * 0.19,
            );
          }
        }
        break;
      }
      case 'pierce': {
        // A narrow bright needle punches through paired apertures, not a radial blast.
        const pink = '#f389ff';
        const x = flight ? routeX(travel) : ux * (0.1 + spread * 0.49);
        const y = flight ? routeY(travel, hit, 0.04) : hit + uy * (0.1 + spread * 0.49);
        const tail = flight ? Math.min(0.88, 0.32 + travel * distance) : 0.81 - spread * 0.24;
        ctx.beginPath();
        ctx.moveTo(x - ux * tail, y - uy * tail);
        ctx.lineTo(x - ux * 0.27 - uy * 0.053, y - uy * 0.27 + ux * 0.053);
        ctx.lineTo(x, y);
        ctx.lineTo(x - ux * 0.27 + uy * 0.053, y - uy * 0.27 - ux * 0.053);
        ctx.closePath();
        fill(pink, 0.64);
        ctx.beginPath();
        ctx.moveTo(x - ux * tail * 0.7, y - uy * tail * 0.7);
        ctx.lineTo(x, y);
        stroke(light, 0.023, flight ? 1 : 0.55 + flash * 0.45);
        if (!flight) {
          for (let side = -1; side <= 1; side += 2) {
            ctx.beginPath();
            const offset = side * (0.07 + spread * 0.22);
            ctx.ellipse(
              ux * offset,
              hit + uy * offset,
              0.042,
              0.11 + spread * 0.08,
              Math.atan2(uy, ux),
              0,
              tau,
            );
            stroke(pink, 0.022, 0.77);
          }
        }
        break;
      }
      case 'fire': {
        // Rising, curling tongues grow out of an ember bed.
        const ember = '#ff6635';
        if (flight) {
          const x = routeX(travel);
          const y = routeY(travel, ground - 0.06, 0.64);
          track(travel, 0.27, ground - 0.06, 0.64);
          stroke(ember, 0.11, 0.38);
          stroke('#ffae48', 0.045, 0.78);
          dot(x, y, 0.088, 0.096, ember);
          dot(x, y + 0.017, 0.046, 0.052, '#ffdc75');
        } else {
          const heat = 0.72 + Math.sin(Math.PI * spread) * 0.42 - f * 0.34;
          dot(0, ground, 0.18 + spread * 0.23, 0.078 + spread * 0.05, '#a8322c', 0.58);
          ring(0, ground, 0.18 + spread * 0.27, 0.075 + spread * 0.084, '#ffac42', 0.023, 0.68);
          for (let i = -2; i <= 2; i++) {
            const x = i * (0.092 + spread * 0.034);
            const y = ground + 0.023 * (2 - Math.abs(i));
            const h = (0.64 - Math.abs(i) * 0.14) * heat;
            const bend = 0.105 * Math.sin(i * 1.9 + f * 5);
            ctx.beginPath();
            ctx.moveTo(x - 0.078, y);
            ctx.bezierCurveTo(x - 0.16, y - h * 0.51, x + bend, y - h * 0.51, x + bend, y - h);
            ctx.bezierCurveTo(x + bend + 0.12, y - h * 0.65, x + 0.035, y - h * 0.4, x + 0.076, y);
            ctx.closePath();
            fill(i % 2 ? ember : '#ffaa43', 0.88);
            dot(x + bend * 1.8, y - h - spread * 0.18, 0.018, 0.028, '#ffdd82', 0.82);
          }
          dot(0, ground - 0.04, 0.1, 0.072, '#fff0a3', 0.55 + flash * 0.45);
        }
        break;
      }
      case 'volt': {
        // A forked link walks toward the target; contact branches down into the board.
        const blue = '#6a99ff';
        const ice = '#d7ffff';
        if (flight) {
          const start = Math.max(0, travel - 0.45);
          ctx.beginPath();
          ctx.moveTo(routeX(start), routeY(start, hit, 0.24));
          for (let i = 1; i <= 8; i++) {
            const p = start + ((travel - start) * i) / 8;
            const kink = i === 8 ? 0 : (i % 2 ? 1 : -1) * (0.035 + Math.sin(i * 4 + t * 12) ** 2 * 0.075);
            ctx.lineTo(routeX(p) - uy * kink, routeY(p, hit, 0.24) + ux * kink);
          }
          stroke(blue, 0.081, 0.51);
          stroke(ice, 0.022);
          gem(routeX(travel), routeY(travel, hit, 0.24), 0.045, 0.069, blue, ice);
        } else {
          const scale = 0.47 + spread * 0.68;
          for (let i = 0; i < 5; i++) {
            const a = (i * tau) / 5 + 0.3 + f * 0.31;
            const x = Math.cos(a) * scale * 0.47;
            const y = Math.sin(a) * scale * 0.22 + ground;
            ctx.beginPath();
            ctx.moveTo(0, hit - 0.11);
            ctx.lineTo(x * 0.34 - 0.044, hit + 0.075);
            ctx.lineTo(x * 0.63 + 0.051, y - 0.07);
            ctx.lineTo(x, y);
            ctx.moveTo(x * 0.63 + 0.051, y - 0.07);
            ctx.lineTo(x * 0.91 + 0.06, y - 0.13);
            stroke(blue, 0.069, 0.56);
            stroke(ice, 0.016, 0.77 + flash * 0.23);
          }
        }
        break;
      }
      case 'frost': {
        const cyan = '#9deeff';
        const rim = '#e6fbff';
        if (flight) {
          const x = routeX(travel);
          const y = routeY(travel, ground, 0.37);
          track(travel, 0.22, ground, 0.37);
          stroke(cyan, 0.037, 0.61);
          gem(x, y, 0.093, 0.14, '#498cc2', rim);
          gem(x - 0.064, y + 0.019, 0.034, 0.064, cyan, rim, 0.88);
        } else {
          // Grow rear facets first and place front crystals over the frozen footprint.
          const rise = (0.43 + 0.57 * Math.min(1, f * 5)) * (1 - f * f * 0.45);
          dot(0, ground, 0.23 + spread * 0.16, 0.101 + spread * 0.05, '#80d4ff', 0.37);
          for (let i = 0; i < 5; i++) {
            const x = Math.sin(i * 2.4) * (0.14 + spread * 0.067);
            const y = ground - 0.071 + i * 0.034;
            const h = (i === 2 ? 0.69 : 0.36 + (i % 3) * 0.045) * rise;
            const w = 0.061 + h * 0.073;
            const lean = x * 0.39;
            ctx.beginPath();
            ctx.moveTo(x + lean, y - h);
            ctx.lineTo(x + w, y - 0.077);
            ctx.lineTo(x, y + 0.025);
            ctx.lineTo(x - w, y - 0.048);
            ctx.closePath();
            fill('#4a92c7', 0.94);
            stroke(rim, 0.016, 0.94);
            ctx.beginPath();
            ctx.moveTo(x + lean, y - h);
            ctx.lineTo(x, y + 0.025);
            ctx.lineTo(x - w, y - 0.048);
            ctx.closePath();
            fill(cyan, 0.77);
          }
        }
        break;
      }
      case 'quake': {
        // Flat seam races into contact; lifted plates expose a hot subsurface edge.
        const gold = '#eaaa67';
        if (flight) {
          track(travel, 0.34, ground, 0);
          stroke('#33202a', 0.095, 0.87);
          stroke(gold, 0.023, 0.82);
          ring(routeX(travel), routeY(travel, ground, 0), 0.14, 0.067, gold, 0.029, 0.72);
        } else {
          const width = 0.22 + spread * 0.2;
          const lift = 0.055 + Math.sin(Math.PI * f) * 0.18;
          ring(0, ground, width + 0.06, width * 0.42, gold, 0.024, 0.49);
          for (let side = -1; side <= 1; side += 2) {
            const x = side * (0.024 + spread * 0.074);
            ctx.beginPath();
            ctx.moveTo(x - side * 0.026, ground - 0.14);
            ctx.lineTo(x + side * width, ground - 0.02 - lift);
            ctx.lineTo(x + side * width * 0.74, ground + 0.13 - lift);
            ctx.lineTo(x + side * width * 0.74, ground + 0.15);
            ctx.lineTo(x - side * 0.016, ground + 0.1);
            ctx.lineTo(x + side * 0.049, ground + 0.018);
            ctx.closePath();
            fill('#543643', 0.95);
            stroke('#9a5b52', 0.016);
            ctx.beginPath();
            ctx.moveTo(x - side * 0.026, ground - 0.14);
            ctx.lineTo(x + side * width, ground - 0.02 - lift);
            ctx.lineTo(x + side * width * 0.74, ground + 0.13 - lift);
            ctx.lineTo(x - side * 0.016, ground + 0.1 - lift * 0.67);
            ctx.lineTo(x + side * 0.049, ground + 0.018 - lift * 0.41);
            ctx.closePath();
            fill(side > 0 ? '#946749' : '#ba8362', 0.92);
            stroke(gold, 0.019);
          }
          ctx.beginPath();
          ctx.moveTo(0, ground - 0.19);
          ctx.lineTo(-0.024, ground - 0.037);
          ctx.lineTo(0.041, ground + 0.009);
          ctx.lineTo(-0.022, ground + 0.16);
          stroke('#ffd099', 0.033, 0.44 + flash * 0.56);
        }
        break;
      }
      case 'rally': {
        // An ascending stack of gold banners echoes above a grounded seal.
        const gold = '#ffd46d';
        if (flight) {
          track(travel, 0.25, hit, 0.49);
          stroke(gold, 0.048, 0.55);
          chevron(routeX(travel), routeY(travel, hit, 0.49) - 0.09, 0.12, 0.1, gold);
          dot(routeX(travel), routeY(travel, hit, 0.49), 0.04, 0.04, light);
        } else {
          ring(0, ground, 0.19 + spread * 0.23, 0.081 + spread * 0.071, gold, 0.023, 0.69);
          for (let i = 0; i < 3; i++) {
            const w = 0.11 + i * 0.064 + spread * 0.07;
            const y = hit - 0.13 - spread * 0.31 + i * 0.117;
            ctx.beginPath();
            ctx.moveTo(-w, y + 0.09);
            ctx.lineTo(0, y - 0.06);
            ctx.lineTo(w, y + 0.09);
            ctx.lineTo(w * 0.78, y + 0.12);
            ctx.lineTo(0, y + 0.019);
            ctx.lineTo(-w * 0.78, y + 0.12);
            ctx.closePath();
            fill(i === 0 ? '#fff5b3' : gold, 0.97 - i * 0.16);
          }
        }
        break;
      }
      case 'shield': {
        // A translucent dome rises between a back rim and a brighter front rim.
        const mint = '#67f0cf';
        if (flight) {
          const x = routeX(travel);
          const y = routeY(travel, hit, 0.31);
          track(travel, 0.23, hit, 0.31);
          stroke(mint, 0.039, 0.61);
          gem(x, y, 0.1, 0.142, '#277d86', '#ddfff4');
          gem(x, y, 0.045, 0.068, mint, '#ddfff4');
        } else {
          const bloom = Math.min(1, f * 4);
          const w = 0.24 + 0.19 * bloom;
          const h = 0.35 + 0.24 * bloom;
          const rim = w * 0.34;
          ring(0, ground, w, rim, mint, 0.021, 0.45, Math.PI, tau);
          ctx.beginPath();
          ctx.moveTo(-w, ground);
          ctx.bezierCurveTo(-w, ground - h * 0.61, -w * 0.57, ground - h, 0, ground - h);
          ctx.bezierCurveTo(w * 0.57, ground - h, w, ground - h * 0.61, w, ground);
          ctx.ellipse(0, ground, w, rim, 0, 0, Math.PI);
          ctx.closePath();
          fill('#49cdb8', 0.23 + flash * 0.15);
          stroke(mint, 0.025, 0.91);
          ring(0, ground, w, rim, '#c5fff2', 0.035, 0.86, 0, Math.PI);
          ctx.beginPath();
          ctx.moveTo(0, ground - h);
          ctx.bezierCurveTo(
            -w * 0.41,
            ground - h * 0.86,
            -w * 0.58,
            ground - 0.03,
            -w * 0.42,
            ground + rim * 0.91,
          );
          stroke('#c5fff2', 0.015, 0.59);
          gem(0, ground - h * 0.61, 0.054, 0.084, mint, '#ddfff4', 0.79);
        }
        break;
      }
      case 'supply': {
        // Cargo pod lands; the lid snaps up and three colored cells lift out.
        const green = '#b8f77c';
        const x = flight ? routeX(travel) : 0;
        const y = flight ? routeY(travel, ground - 0.14, 0.66) : ground - 0.14;
        const lid = Math.min(1, f * 6) * 0.13;
        if (flight) {
          dot(x, routeY(travel, ground, 0), 0.14, 0.051, '#182b33', 0.44);
        } else {
          ring(0, ground, 0.15 + spread * 0.2, 0.061 + spread * 0.08, green, 0.023, 0.55);
        }
        ctx.beginPath();
        ctx.moveTo(x - 0.16, y);
        ctx.lineTo(x, y + 0.066);
        ctx.lineTo(x, y + 0.19);
        ctx.lineTo(x - 0.16, y + 0.124);
        ctx.closePath();
        fill('#405e51');
        stroke(green, 0.017, 0.87);
        ctx.beginPath();
        ctx.moveTo(x, y + 0.066);
        ctx.lineTo(x + 0.16, y);
        ctx.lineTo(x + 0.16, y + 0.124);
        ctx.lineTo(x, y + 0.19);
        ctx.closePath();
        fill('#62845a');
        stroke(green, 0.017, 0.87);
        if (!flight) gem(x, y, 0.15, 0.062, '#314b42', green);
        gem(x - lid * 0.43, y - lid, 0.16, 0.066, '#7ea965', green);
        if (!flight) {
          for (let i = -1; i <= 1; i++) {
            const px = i * (0.073 + spread * 0.071);
            const py = y - 0.085 - spread * (0.21 - Math.abs(i) * 0.065);
            gem(px, py, 0.035, 0.067, green, '#f2ffcf', 0.9);
          }
        }
        break;
      }
      case 'relay': {
        // Interwoven carrier strands hand a baton into twin receiving loops.
        const violet = '#c796ff';
        const teal = '#80f4e9';
        if (flight) {
          const start = Math.max(0, travel - 0.44);
          for (let side = -1; side <= 1; side += 2) {
            ctx.beginPath();
            for (let i = 0; i <= 12; i++) {
              const p = start + ((travel - start) * i) / 12;
              const twist = side * 0.087 * Math.sin((p * 3 - travel) * tau) * Math.sin(Math.PI * p);
              const x = routeX(p) - uy * twist;
              const y = routeY(p, hit, 0.27) + ux * twist;
              if (i) ctx.lineTo(x, y);
              else ctx.moveTo(x, y);
            }
            stroke(side < 0 ? violet : teal, 0.029, 0.89);
          }
          const x = routeX(travel);
          const y = routeY(travel, hit, 0.27);
          gem(x, y, 0.061, 0.112, violet, '#f6e8ff');
        } else {
          const offset = 0.076 + spread * 0.1;
          const radius = 0.13 + spread * 0.08;
          const y = hit - spread * 0.14;
          ring(0, ground, 0.23 + spread * 0.14, 0.075 + spread * 0.07, violet, 0.022, 0.57);
          ctx.beginPath();
          ctx.ellipse(-offset, y, radius, radius * 0.65, -0.68, 0, tau);
          stroke(violet, 0.044, 0.9);
          ctx.beginPath();
          ctx.ellipse(offset, y, radius, radius * 0.65, 0.68, 0, tau);
          stroke(teal, 0.044, 0.9);
          gem(0, y, 0.054 + flash * 0.025, 0.084 + flash * 0.034, violet, '#f6e8ff');
        }
        break;
      }
    }
  } finally {
    ctx.restore();
  }
}
