// Cooldowns are shared by the entire formation. Never change a unit's base stats.
const tactics = {
  rush: {
    name: '强攻',
    group: '物理',
    cost: 3,
    interval: 2,
    range: 2,
    sound: 'burst',
    hint: '普攻 ×1.5；两格内有队友再加 22，居高再加 14。',
  },
  breach: {
    name: '破甲',
    group: '物理',
    cost: 2,
    interval: 2,
    range: 3,
    sound: 'cannon',
    hint: '普攻 +10；本轮及下一轮目标防御 −16，先破甲再集火。',
  },
  push: {
    name: '震退',
    group: '物理',
    cost: 2,
    interval: 2,
    range: 1,
    sound: 'cannon',
    hint: '普攻 +14，推后一格并定身一轮；撞墙或撞人再加 40。',
  },
  pierce: {
    name: '贯穿',
    group: '物理',
    cost: 3,
    interval: 3,
    range: 4,
    sound: 'rail',
    hint: '横竖直线，命中沿途和后方射程内所有敌人，普攻 +12。',
  },
  fire: {
    name: '火攻',
    group: '魔法',
    cost: 3,
    interval: 3,
    range: 3,
    sound: 'mortar',
    hint: '目标 46，邻敌 24；掩体多烧 32，水域少烧 18。',
  },
  volt: {
    name: '雷链',
    group: '魔法',
    cost: 3,
    interval: 3,
    range: 3,
    sound: 'rail',
    hint: '主击 42，弹至两格内最近两敌各 25；水域或飞碟另加 26。',
  },
  frost: {
    name: '冰封',
    group: '魔法',
    cost: 2,
    interval: 3,
    range: 3,
    sound: 'saucer',
    hint: '造成 24 伤害，水域翻倍；冻结一轮，不能移动、开火或装填。',
  },
  quake: {
    name: '地裂',
    group: '魔法',
    cost: 3,
    interval: 3,
    range: 3,
    sound: 'blast',
    hint: '主目标 36，邻敌 24；高低地另加 26。飞碟免疫。',
  },
  rally: {
    name: '鼓舞',
    group: '增益',
    cost: 2,
    interval: 3,
    range: 2,
    sound: 'beacon',
    hint: '目标和相邻友军本轮及下一轮攻击 +14，影响普攻与物理策略。',
  },
  shield: {
    name: '护盾',
    group: '增益',
    cost: 2,
    interval: 2,
    range: 3,
    sound: 'heal',
    hint: '目标和相邻友军本轮防御 +12。不能抵消塌陷伤害。',
  },
  supply: {
    name: '补弹',
    group: '增益',
    cost: 2,
    interval: 3,
    range: 3,
    sound: 'reload',
    hint: '给目标及相邻友军补满弹药。不消耗受补给部队的行动。',
  },
  relay: {
    name: '接力',
    group: '增益',
    cost: 3,
    interval: 4,
    range: 2,
    sound: 'turn',
    hint: '让已行动的队友恢复全部精力，再行动一次。不补弹。',
  },
  mark: {
    name: '标记',
    group: '物理',
    cost: 2,
    interval: 2,
    range: 4,
    sound: 'cannon',
    hint: '目标受普攻 +8，相邻敌人各 −8；目标与相邻敌人下一轮防御 −16。',
  },
  mend: {
    name: '修复',
    group: '增益',
    cost: 2,
    interval: 2,
    range: 2,
    sound: 'heal',
    hint: '目标及相邻友军各回复 30 HP。不消耗弹药。',
  },
  overwatch: {
    name: '齐射',
    group: '物理',
    cost: 3,
    interval: 3,
    range: 3,
    sound: 'cannon',
    hint: '主目标普攻 +18，相邻敌人各 18。',
  },
  battery: {
    name: '灌注',
    group: '增益',
    cost: 2,
    interval: 3,
    range: 2,
    sound: 'beacon',
    hint: '目标及相邻友军精力 +2，可超过上限 2 点。',
  },
  lock: {
    name: '锁定',
    group: '物理',
    cost: 3,
    interval: 3,
    range: 3,
    sound: 'rail',
    hint: '目标及相邻敌人各 12；本轮不能移动或开火。',
  },
  salvo: {
    name: '联动齐射',
    group: '物理',
    cost: 3,
    interval: 3,
    range: 3,
    sound: 'cannon',
    hint: '射程内至多 4 支未行动友军同步开火；指挥队额外 +12，共享 1 道指令。',
  },
};
const tacticIds = Object.keys(tactics);
// 影响多个单位的策略：选中目标后用虚线标出全部命中格（生效范围）。
const areaTactics = new Set(['fire', 'quake', 'volt', 'pierce', 'rally', 'shield', 'supply', 'mark', 'mend', 'overwatch', 'battery', 'lock', 'salvo']);
const wetGround = new Set(['河道', '浅滩', '溪流']);
const tacticColors = { 物理: '#ffb478', 魔法: '#beb0ff', 增益: '#7cebc5' };
const ordersPerTurn = () =>
  (LEVELS[state.level].allies.length >= 5 ? 3 : 2) + (state.campaign?.modifiers.orders || 0);
const tacticAmmo = (spec) => Number(spec.group === '物理');
// Ready red squads that can fire on the same target, including the commander when eligible.
function salvoVolleys(unit, id, target) {
  if (id !== 'salvo') return [unit];
  if (!target || target.team !== 'blue') return [];
  const ready = state.units
    .filter(
      (u) =>
        u.team === 'red' &&
        !u.acted &&
        u.ammo > 0 &&
        u.energy >= (u === unit ? tactics[id].cost : u.attackCost) &&
        distance(u, target) <= (u === unit ? tactics[id].range : rangeOf(u)),
    )
    .sort((a, b) => distance(a, target) - distance(b, target) || String(a.id).localeCompare(String(b.id)));
  return ready.includes(unit) ? [unit, ...ready.filter((u) => u !== unit).slice(0, 3)] : ready.slice(0, 4);
}
function tacticLock(unit, id) {
  const spec = tactics[id];
  if (!unit.tactics.includes(id)) return '该兵种不可用';
  if (unit.acted) return '已行动';
  const wait = state.readyTurn[id] - state.turn;
  if (wait > 0) return `等 ${wait} 轮`;
  if (!state.orders) return '指令用尽';
  if (unit.energy < spec.cost) return '缺精力';
  if (unit.ammo < tacticAmmo(spec)) return '缺弹药';
  return '';
}
function tacticTarget(unit, id, target) {
  const spec = tactics[id];
  if (!target || distance(unit, target) > Math.max(spec.range, rangeOf(unit))) return false;
  if (spec.group === '增益') {
    if (target.team !== 'red') return false;
    if (id === 'relay') return target.acted && target !== unit;
    if (id === 'supply')
      return state.units.some((u) => u.team === 'red' && distance(u, target) <= 1 && u.ammo < u.maxAmmo);
    if (id === 'mend')
      return state.units.some((u) => u.team === 'red' && distance(u, target) <= 1 && u.hp < u.maxHp);
    if (id === 'battery')
      return state.units.some(
        (u) => u.team === 'red' && distance(u, target) <= 1 && u.energy < u.maxEnergy + 2,
      );
    return true;
  }
  if (target.team !== 'blue') return false;
  if (id === 'pierce') return unit.x === target.x || unit.y === target.y;
  if (id === 'quake' && airborne(target)) return false;
  if (id === 'salvo' && salvoVolleys(unit, id, target).length < 2) return false;
  return true;
}
function hasTactic(unit) {
  return (
    state.orders > 0 &&
    unit.tactics.some((id) => !tacticLock(unit, id) && state.units.some((t) => tacticTarget(unit, id, t)))
  );
}
// Plan without mutation. Preview and impact consume the same per-target amounts.
function tacticPlan(unit, id, target) {
  const spec = tactics[id];
  const hits = [];
  function add(u, damage, label = '', move = null, attacker = unit) {
    hits.push({ unit: u, x: u.x, y: u.y, amount: Math.min(u.hp, damage), label, move, attacker });
  }
  const direct = () => damageFrom(unit, target);
  const nearby = (u) => u.team === target.team && distance(u, target) <= 1;
  const terrain = (u) => state.terrain[u.y][u.x];
  const wet = (u) => wetGround.has(groundAt(u));
  if (id === 'rush') {
    const flank = !isolated(unit),
      high = terrain(unit) === 2;
    add(
      target,
      Math.round(direct() * 1.5) + (flank ? 22 : 0) + (high ? 14 : 0),
      [flank ? '协同' : '', high ? '居高' : ''].filter(Boolean).join('·'),
    );
  } else if (id === 'breach') add(target, direct() + 10, '防−16');
  else if (id === 'push') {
    const dest = { x: target.x * 2 - unit.x, y: target.y * 2 - unit.y };
    const blocked = state.terrain[dest.y]?.[dest.x] === undefined || unitAt(dest);
    add(
      target,
      direct() + 14 + (blocked ? 40 : 0),
      blocked ? '撞击定身' : `推至${sector(dest)}${onCollapse(dest) ? '塌陷' : ''}·定身`,
      blocked ? null : dest,
    );
  } else if (id === 'pierce') {
    const dx = Math.sign(target.x - unit.x),
      dy = Math.sign(target.y - unit.y);
    for (let i = 1; i <= spec.range; i++) {
      const victim = unitAt({ x: unit.x + i * dx, y: unit.y + i * dy });
      if (victim?.team === 'blue') add(victim, damageFrom(unit, victim) + 12);
    }
  } else if (id === 'fire') {
    for (const u of state.units.filter(nearby)) {
      const extra = terrain(u) === 1 ? 32 : wet(u) ? -18 : 0;
      add(u, (u === target ? 46 : 24) + extra, extra > 0 ? '引燃' : extra < 0 ? '水阻' : '');
    }
  } else if (id === 'volt') {
    const chain = enemyUnits()
      .filter((u) => u !== target && distance(u, target) <= 2)
      .sort((a, b) => distance(a, target) - distance(b, target) || a.hp - b.hp)
      .slice(0, 2);
    for (const u of [target, ...chain]) {
      const conducts = wet(u) || airborne(u);
      add(u, (u === target ? 42 : 25) + (conducts ? 26 : 0), conducts ? '导电' : '');
    }
  } else if (id === 'frost') add(target, wet(target) ? 48 : 24, '冰封');
  else if (id === 'quake') {
    for (const u of state.units.filter(nearby))
      if (!airborne(u))
        add(u, (u === target ? 36 : 24) + (terrain(u) >= 2 ? 26 : 0), terrain(u) >= 2 ? '震裂' : '');
  } else if (id === 'mark') {
    for (const u of state.units.filter(nearby)) add(u, (u === target ? direct() : 0) + 8, '标记·防−16');
  } else if (id === 'overwatch') {
    for (const u of state.units.filter(nearby)) add(u, (u === target ? direct() : 0) + 18, '齐射');
  } else if (id === 'lock') {
    for (const u of state.units.filter(nearby)) add(u, 12, '锁定');
  } else if (id === 'salvo') {
    let remaining = target.hp;
    for (const shooter of salvoVolleys(unit, id, target)) {
      const damage = Math.min(remaining, damageFrom(shooter, target) + (shooter === unit ? 12 : 0));
      if (damage <= 0) break;
      remaining -= damage;
      add(target, damage, shooter === unit ? '指挥齐射' : '协同齐射', null, shooter);
    }
  } else if (id === 'mend') {
    for (const u of state.units.filter(nearby)) if (u.hp < u.maxHp) add(u, 0, '复+30');
  } else if (id === 'battery') {
    for (const u of state.units.filter(nearby)) {
      if (u.energy < u.maxEnergy + 2) add(u, 0, '能+2');
    }
  } else if (id === 'relay') add(target, 0, '再行动');
  else {
    for (const u of state.units.filter(nearby)) {
      if (id === 'supply' && u.ammo === u.maxAmmo) continue;
      add(u, 0, id === 'rally' ? '攻+14' : id === 'shield' ? '防+12' : `弹+${u.maxAmmo - u.ammo}`);
    }
  }
  return hits;
}
function tacticSummary(hits) {
  return hits.map((h) => `${sector(h)}${h.amount ? ' −' + h.amount : ''} ${h.label}`.trim()).join(' / ');
}
function tacticRejectReason(unit, id, target) {
  const lock = tacticLock(unit, id);
  if (lock) return lock;
  const spec = tactics[id];
  if (!target) return '请选择' + (spec.group === '增益' ? '友军' : '敌军');
  if (distance(unit, target) > spec.range) return `超出射程 ${spec.range} 格`;
  if (spec.group === '增益') {
    if (target.team !== 'red') return '请选择友军';
    if (id === 'relay' && (!target.acted || target === unit)) return '需选择已行动的队友';
    if (id === 'supply' && !state.units.some((u) => u.team === 'red' && distance(u, target) <= 1 && u.ammo < u.maxAmmo))
      return '周边无缺弹友军';
    if (id === 'mend' && !state.units.some((u) => u.team === 'red' && distance(u, target) <= 1 && u.hp < u.maxHp))
      return '周边无受伤友军';
    if (id === 'battery' && !state.units.some((u) => u.team === 'red' && distance(u, target) <= 1 && u.energy < u.maxEnergy + 2))
      return '周边无缺精力友军';
    return '';
  }
  if (target.team !== 'blue') return '请选择敌军';
  if (id === 'pierce' && unit.x !== target.x && unit.y !== target.y) return '需与目标和施法者同轴';
  if (id === 'quake' && airborne(target)) return '无法震击飞行单位';
  if (id === 'salvo' && salvoVolleys(unit, id, target).length < 2) return '射程内需至少 2 支可开火队伍';
  return '';
}
function useTactic(unit, id, target) {
  const spec = tactics[id];
  const reject = tacticRejectReason(unit, id, target);
  if (reject) {
    radio.sound('error');
    byId('aimText').textContent = spec.name + ' · ' + reject;
    return;
  }
  const hits = tacticPlan(unit, id, target);
  const volleys =
    id === 'salvo'
      ? salvoVolleys(unit, id, target).filter((shooter) => hits.some((h) => h.attacker === shooter))
      : null;
  if (volleys) {
    for (const shooter of volleys) {
      shooter.acted = true;
      shooter.energy -= shooter === unit ? spec.cost : shooter.attackCost;
      shooter.ammo -= 1;
      shooter.fatigue = Math.min(100, shooter.fatigue + 10);
    }
  } else {
    unit.acted = true;
    unit.energy -= spec.cost;
    unit.ammo -= tacticAmmo(spec);
  }
  state.orders--;
  state.readyTurn[id] = state.turn + spec.interval;
  playStrike(unit, target, false, { id, hits, volleys, target });
}
function applyTactic({ attacker, tactic }) {
  const { id, hits } = tactic;
  for (const { unit: victim, amount, move, attacker: shooter } of hits) {
    if (amount) {
      window.battleFx?.impact(victim, 'tactic', amount, victim.hp <= amount);
      harmEnemy(victim, amount, shooter || attacker);
      if (!victim.hp) continue;
    } else {
      window.battleFx?.impact(victim, 'tactic');
    }
    switch (id) {
      case 'breach':
        victim.brokenUntil = state.turn + 2;
        break;
      case 'push':
        if (move) Object.assign(victim, move);
        victim.rootTurn = state.turn;
        break;
      case 'frost':
        victim.frozenTurn = Math.max(victim.frozenTurn, state.turn + 1);
        break;
      case 'rally':
        victim.rallyUntil = state.turn + 1;
        break;
      case 'shield':
        victim.shieldTurn = state.turn;
        break;
      case 'supply':
        victim.ammo = victim.maxAmmo;
        break;
      case 'relay':
        victim.acted = false;
        victim.movedThisTurn = false;
        victim.energy = victim.maxEnergy;
        break;
      case 'mark':
        victim.brokenUntil = state.turn + 1;
        break;
      case 'mend':
        victim.hp = Math.min(victim.maxHp, victim.hp + 30);
        break;
      case 'battery':
        victim.energy = Math.min(victim.maxEnergy + 2, victim.energy + 2);
        break;
      case 'lock':
        victim.rootTurn = state.turn;
        victim.frozenTurn = Math.max(victim.frozenTurn, state.turn);
        break;
    }
  }
  const title = attacker.name + ' · ' + tactics[id].name;
  const result = tacticSummary(hits);
  byId('replayStatus').textContent = title + ' · ' + result;
  log(title + '：' + result);
  setReadout(title, result);
  radio.sound(tactics[id].group === '增益' ? 'select' : 'impact');
  renderUnit();
  renderRoster();
}
function tacticStatus(u) {
  const labels = [];
  if (u.rallyUntil >= state.turn) labels.push('鼓舞');
  if (u.shieldTurn === state.turn) labels.push('护盾');
  if (u.brokenUntil > state.turn) labels.push('破甲');
  if (u.rootTurn === state.turn) labels.push('定身');
  if (u.frozenTurn === state.turn) labels.push('冰封');
  return labels.join('·');
}
function tacticHelp(id) {
  const spec = tactics[id];
  return `${spec.range} 格 · ${spec.cost} 精力${tacticAmmo(spec) ? ' · 1 弹' : ''} · 每 ${spec.interval} 轮一次。${spec.hint}`;
}
function tacticPrompt(id) {
  const spec = tactics[id];
  return `${spec.name} · ${spec.range} 格 · ${spec.hint}`;
}
function openTactics() {
  endReplay();
  const u = selectedUnit();
  const menu = byId('tacticMenu');
  const wasOpen = !menu.hidden;
  hideCommands();
  showCommands();
  if (wasOpen) return;
  menu.hidden = false;
  menu.dataset.preview = u.tactics[0];
  drawMap();
  byId('tacticButton').setAttribute('aria-expanded', 'true');
  byId('orderCount').textContent =
    `${u.name}　精力 ${u.energy}　弹药 ${u.ammo}　指令 ${state.orders}/${ordersPerTurn()}`;
  const list = byId('tacticList');
  list.replaceChildren();
  const help = byId('tacticHelp');
  help.textContent = '选招后，悬停或长按目标查看效果。每次消耗本队行动和 1 道指令，冷却全军共享。';
  for (const [group, color] of Object.entries(tacticColors)) {
    const row = document.createElement('div');
    const ids = u.tactics.filter((id) => tactics[id].group === group);
    if (!ids.length) continue;
    row.style.setProperty('--ink', color);
    row.innerHTML = `<b>${group}</b>`;
    for (const id of ids) {
      const spec = tactics[id];
      const button = document.createElement('button');
      const lock = tacticLock(u, id);
      const available = !lock && state.units.some((t) => tacticTarget(u, id, t));
      button.dataset.tactic = id;
      button.setAttribute('aria-disabled', !available);
      button.innerHTML = `${spec.name}<small>${lock || (available ? `${spec.cost} 精力` : '无目标')}</small>`;
      const preview = () => {
        help.textContent = tacticHelp(id);
        if (menu.dataset.preview === id) return;
        menu.dataset.preview = id;
        drawMap();
      };
      button.onfocus = button.onpointerenter = preview;
      button.onclick = () => {
        preview();
        if (!available) return;
        hideCommands();
        state.flightPreview = null;
        state.enemyActions = [];
        state.mode = id;
        byId('aimText').textContent = tacticPrompt(id);
        byId('aimBar').hidden = false;
        byId('aimBar').classList.toggle('above', u.y >= camera.y + camera.span / 2);
        setReadout(spec.name, tacticHelp(id));
        radio.sound('aim');
        renderAll();
      };
      row.append(button);
    }
    list.append(row);
  }
}
function drawTacticTargets(unit, id, size, cell) {
  const focus = cell && unitAt(cell);
  const color = '#ffab42';
  const plan = tacticTarget(unit, id, focus) ? tacticPlan(unit, id, focus) : null;
  const area = areaTactics.has(id);
  ctx.save();
  // 群体策略：选中目标后，用虚线先画出全部命中格（生效范围）。
  if (area && plan) {
    const seen = new Set();
    const areaColor = '#7ef9ff';
    ctx.setLineDash([12, 7]);
    ctx.lineWidth = 4;
    ctx.strokeStyle = areaColor;
    for (const h of plan) {
      const key = h.y * state.terrain.length + h.x;
      if (seen.has(key)) continue;
      seen.add(key);
      const x = h.x * size,
        y = h.y * size;
      ctx.fillStyle = 'rgba(120, 236, 255, .16)';
      ctx.fillRect(x + 6, y + 6, size - 12, size - 12);
      ctx.strokeRect(x + 8, y + 8, size - 16, size - 16);
    }
    ctx.setLineDash([]);
  }
  if (id === 'salvo' && plan?.length) {
    ctx.save();
    ctx.setLineDash([10, 8]);
    ctx.strokeStyle = '#ffd280';
    ctx.lineWidth = 3;
    const goal = tileCenter(cell.x, cell.y, size);
    const shooters = [...new Set(plan.filter((h) => h.amount > 0).map((h) => h.attacker))];
    for (const shooter of shooters) {
      const origin = tileCenter(shooter.x, shooter.y, size);
      ctx.beginPath();
      ctx.moveTo(origin.x, origin.y);
      ctx.lineTo(goal.x, goal.y);
      ctx.stroke();
    }
    ctx.restore();
  }
  for (const target of state.units) {
    const matched = plan?.filter((h) => h.unit === target) ?? [];
    const hit = matched.length
      ? {
          ...matched[0],
          amount: matched.reduce((sum, h) => sum + h.amount, 0),
          label: matched.length > 1 ? `联动齐射 ×${matched.length}` : matched[0].label,
        }
      : null;
    if (!hit && !tacticTarget(unit, id, target)) continue;
    const x = target.x * size,
      y = target.y * size;
    const primary = focus === target;
    // 群体策略：主目标实线强调，其余命中格沿用上面的虚线范围。
    if (!area || !plan || !hit || primary) {
      ctx.strokeStyle = plan && !hit ? '#afc7d8' : color;
      ctx.lineWidth = hit ? 3 : 2;
      if (hit) {
        ctx.fillStyle = (primary || !area ? color + '28' : color + '10');
        ctx.fillRect(x, y, size, size);
      }
      ctx.strokeRect(x + 2, y + 2, size - 4, size - 4);
    }
    if (plan && !hit) continue;
    const result = hit || tacticPlan(unit, id, target).find((h) => h.unit === target);
    if (result?.move) {
      ctx.save();
      ctx.setLineDash([5, 4]);
      ctx.strokeStyle = '#ffd280';
      ctx.strokeRect(result.move.x * size + 3, result.move.y * size + 3, size - 6, size - 6);
      ctx.restore();
    }
    let label = '补给中心';
    if (result)
      label = result.amount
        ? '−' + result.amount + (result.amount === target.hp ? ' 击退' : '')
        : result.label;
    drawForecast(target, size, label, color);
  }
  ctx.restore();
}
function drawTacticStrike(size, from, t, fade, tactic) {
  if (tactic.volleys) {
    // Every participating squad fires on the same frame at the same target.
    const to = tileCenter(tactic.target.x, tactic.target.y, size);
    for (const shooter of tactic.volleys) {
      const origin = tileCenter(shooter.x, shooter.y, size);
      drawTacticFx(ctx, size, origin, to, 'salvo', t, fade);
    }
    return;
  }
  for (const h of tactic.hits) {
    const to = tileCenter(h.x, h.y, size);
    drawTacticFx(ctx, size, from, to, tactic.id, t, fade);
    if (fade < 0) continue;
    if (!h.amount) {
      ctx.save();
      ctx.font = `bold ${Math.max(13, size * 0.25)}px sans-serif`;
      ctx.textAlign = 'center';
      ctx.strokeStyle = '#062532';
      ctx.lineWidth = 4;
      ctx.fillStyle = '#96ffdc';
      const y = to.y - size * (0.26 + fade * 0.3);
      ctx.strokeText(h.label, to.x, y);
      ctx.fillText(h.label, to.x, y);
      ctx.restore();
    }
  }
}
