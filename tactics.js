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
    hint: '普攻 +14，推后一格并定身一轮；撞墙或撞人再加 26。',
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
};
const tacticIds = Object.keys(tactics);
const wetGround = new Set(['河道', '浅滩', '溪流']);
const tacticColors = { 物理: '#ffb478', 魔法: '#beb0ff', 增益: '#7cebc5' };
const ordersPerTurn = () => (LEVELS[state.level].allies.length >= 5 ? 3 : 2);
const tacticAmmo = (spec) => Number(spec.group === '物理');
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
  if (!target || distance(unit, target) > spec.range) return false;
  if (spec.group === '增益') {
    if (target.team !== 'red') return false;
    if (id === 'relay') return target.acted && target !== unit;
    if (id === 'supply')
      return state.units.some((u) => u.team === 'red' && distance(u, target) <= 1 && u.ammo < u.maxAmmo);
    return true;
  }
  if (target.team !== 'blue') return false;
  if (id === 'pierce') return unit.x === target.x || unit.y === target.y;
  return id !== 'quake' || !airborne(target);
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
  function add(u, damage, label = '', move = null) {
    hits.push({ unit: u, x: u.x, y: u.y, amount: Math.min(u.hp, damage), label, move });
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
      direct() + (blocked ? 40 : 14),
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
function useTactic(unit, id, target) {
  const spec = tactics[id];
  if (tacticLock(unit, id) || !tacticTarget(unit, id, target)) {
    radio.sound('error');
    byId('aimText').textContent = spec.name + ' · 请选择标亮的' + (spec.group === '增益' ? '友军' : '敌军');
    return;
  }
  const hits = tacticPlan(unit, id, target);
  unit.acted = true;
  unit.energy -= spec.cost;
  unit.ammo -= tacticAmmo(spec);
  state.orders--;
  state.readyTurn[id] = state.turn + spec.interval;
  playStrike(unit, target, false, { id, hits });
}
function applyTactic({ attacker, tactic }) {
  const { id, hits } = tactic;
  for (const { unit, amount, move } of hits) {
    if (amount) {
      harmEnemy(unit, amount);
      if (!unit.hp) continue;
    }
    switch (id) {
      case 'breach':
        unit.brokenUntil = state.turn + 1;
        break;
      case 'push':
        if (move) Object.assign(unit, move);
        unit.rootTurn = state.turn;
        break;
      case 'frost':
        unit.frozenTurn = state.turn;
        break;
      case 'rally':
        unit.rallyUntil = state.turn + 1;
        break;
      case 'shield':
        unit.shieldTurn = state.turn;
        break;
      case 'supply':
        unit.ammo = unit.maxAmmo;
        break;
      case 'relay':
        unit.acted = false;
        unit.movedThisTurn = false;
        unit.energy = unit.maxEnergy;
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
  if (u.brokenUntil >= state.turn) labels.push('破甲');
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
  commands.hidden = false;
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
  ctx.save();
  for (const target of state.units) {
    const hit = plan?.find((h) => h.unit === target);
    if (!hit && !tacticTarget(unit, id, target)) continue;
    const x = target.x * size,
      y = target.y * size;
    ctx.strokeStyle = plan && !hit ? '#afc7d8' : color;
    ctx.lineWidth = hit ? 3 : 2;
    if (hit) {
      ctx.fillStyle = color + '28';
      ctx.fillRect(x, y, size, size);
    }
    ctx.strokeRect(x + 2, y + 2, size - 4, size - 4);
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
  for (const h of tactic.hits) {
    const to = tileCenter(h.x, h.y, size);
    drawTacticFx(ctx, size, from, to, tactic.id, t, fade);
    if (fade < 0) continue;
    if (h.amount) drawAmount(to, size, h.amount, fade, false);
    else {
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
