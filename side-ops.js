(() => {
  // Chapter 1 keeps the original three-wreck extraction (an exploration point).
  // Chapters 2-9 each have a distinct side operation with an explicit, visible
  // trigger and a two-step objective. Exploration points never count as ops.
  const CHAPTER_OPS = [
    {
      id: 'bridge-blackbox',
      title: '桥下黑匣子',
      kind: 'explore',
      points: [
        { id: 'wreck-a', x: 5, y: 0, label: '北侧残骸' },
        { id: 'wreck-b', x: 6, y: 2, label: '桥墩残骸' },
        { id: 'wreck-c', x: 0, y: 4, label: '南岸残骸' },
      ],
      extraction: { x: 7, y: 7, label: '撤离点' },
      deadline: 8,
      ambush: true,
      rewardId: 'bridge-blackbox-signal',
      legacy: true,
      reward: { modifiers: { bridgeBlackbox: true, attack: 4, defense: 3, maxHp: 10 } },
    },
    {
      id: 'road-sign-cache',
      title: '护送油料车',
      kind: 'op',
      trigger: { type: 'turn', turn: 3, kills: 1 },
      triggerText: '第 3 回合起且击退至少 1 队敌军',
      steps: [
        { id: 'load', x: 0, y: 6, label: '装载油料', verb: '装载', hint: '抵达反光桩并装载油料' },
        { id: 'deliver', x: 7, y: 9, label: '交付车队', verb: '交付', hint: '将油料送至东侧车队' },
      ],
      rewardId: 'road-sign-cache',
      reward: {
        tactics: ['mark'],
        support: {
          id: 'scout-reserve', template: 0, name: '侦察尖兵',
          x: 0, y: 6, fallbackRows: [5, 6],
          overrides: { damage: 36, move: 4, maxHp: 120 },
          tactics: ['rush', 'push', 'mark'],
        },
        modifiers: { attack: 6, defense: 3, enemyDamage: 3, maxHp: 20, maxEnergy: 1, maxAmmo: 1, orders: 1 },
      },
    },
    {
      id: 'west-ferry-cache',
      title: '西岸航标校准',
      kind: 'op',
      trigger: { type: 'kills', kills: 2 },
      triggerText: '击退至少 2 队敌军后',
      steps: [
        { id: 'decode', x: 6, y: 6, label: '校准航标', verb: '校准', hint: '抵达西岸航标并校准' },
        { id: 'hold', kind: 'kills', value: 1, label: '清除干扰', hint: '再击退 1 队敌军完成校时' },
      ],
      rewardId: 'west-ferry-cache',
      reward: {
        tactics: ['mend'],
        support: {
          id: 'field-medic', template: 2, name: '随军医疗组',
          x: 6, y: 6, fallbackRows: [5, 6],
          overrides: { healing: 68, maxHp: 120 },
          tactics: ['mend', 'shield', 'supply'],
        },
        modifiers: { defense: 2 },
      },
    },
    {
      id: 'backup-antenna-cache',
      title: '极地备用天线',
      kind: 'op',
      trigger: { type: 'kills', kills: 2 },
      triggerText: '击退至少 2 队敌军后',
      steps: [
        { id: 'connect', x: 4, y: 6, label: '接通天线', verb: '接通', hint: '抵达备用天线并接通线路' },
        { id: 'beacon', kind: 'beacon', label: '并网电台', hint: '控制信标完成天线并网' },
      ],
      rewardId: 'backup-antenna-cache',
      reward: {
        tactics: ['overwatch'],
        support: {
          id: 'rail-reserve', template: 5, name: '轨道炮预备队',
          x: 4, y: 6, fallbackRows: [5, 6],
          overrides: { damage: 45, maxAmmo: 8, maxHp: 120 },
          tactics: ['pierce', 'overwatch', 'relay'],
        },
        modifiers: { attack: 2 },
      },
    },
    {
      id: 'nav-power-cache',
      title: '导航站备用电源',
      kind: 'op',
      trigger: { type: 'turn', turn: 3, alive: 3 },
      triggerText: '第 3 回合起且我方存活至少 3 队',
      steps: [
        { id: 'repair', x: 6, y: 5, label: '修复电源', verb: '修复', hint: '抵达备用电源并启动修复' },
        { id: 'hold', kind: 'turns', value: 1, label: '稳定供电', hint: '坚守 1 回合完成供电' },
      ],
      rewardId: 'nav-power-cache',
      reward: {
        tactics: ['battery'],
        support: {
          id: 'armor-reserve', template: 3, name: '盾卫增援',
          x: 6, y: 5, fallbackRows: [4, 5],
          overrides: { maxHp: 140, defense: 6, damage: 34 },
          tactics: ['breach', 'push', 'battery'],
        },
        modifiers: { enemyDamage: 2 },
      },
    },
    {
      id: 'geothermal-cache',
      title: '地热主开关',
      kind: 'op',
      trigger: { type: 'kills', kills: 2 },
      triggerText: '击退至少 2 队敌军后',
      steps: [
        { id: 'switch', x: 2, y: 6, label: '合上主开关', verb: '合闸', hint: '抵达主开关并合闸送电' },
        { id: 'hold', kind: 'kills', value: 1, label: '守住线路', hint: '再击退 1 队敌军保住送电' },
      ],
      rewardId: 'geothermal-cache',
      reward: {
        tactics: ['overwatch'],
        support: {
          id: 'wing-guerrilla', template: 4, name: '飞翼游击组',
          x: 2, y: 6, fallbackRows: [5, 6],
          overrides: { move: 4, damage: 38, maxHp: 120 },
          tactics: ['rush', 'volt', 'lock'],
        },
      },
    },
    {
      id: 'launch-clock-cache',
      title: '浮台调度钟',
      kind: 'op',
      trigger: { type: 'turn', turn: 4, alive: 3 },
      triggerText: '第 4 回合起且我方存活至少 3 队',
      steps: [
        { id: 'sync', x: 7, y: 6, label: '校对调度钟', verb: '校时', hint: '抵达调度钟并校对发射窗口' },
        { id: 'beacon', kind: 'beacon', label: '确认浮台', hint: '控制信标确认发射窗口' },
      ],
      rewardId: 'launch-clock-cache',
      reward: {
        tactics: ['relay'],
        support: {
          id: 'fire-support', template: 1, name: '远程火力支援',
          x: 7, y: 6, fallbackRows: [5, 6],
          overrides: { damage: 47, range: 3, maxAmmo: 8 },
          tactics: ['fire', 'quake', 'overwatch'],
        },
        modifiers: { maxEnergy: 1 },
      },
    },
    {
      id: 'lunar-clock-cache',
      title: '机械钟校时',
      kind: 'op',
      trigger: { type: 'kills', kills: 3 },
      triggerText: '击退至少 3 队敌军后',
      steps: [
        { id: 'wind', x: 5, y: 6, label: '启动机械钟', verb: '校时', hint: '抵达机械钟并启动校时' },
        { id: 'hold', kind: 'kills', value: 1, label: '校准航道', hint: '再击退 1 队敌军完成校时' },
      ],
      rewardId: 'lunar-clock-cache',
      reward: {
        tactics: ['lock'],
        support: {
          id: 'lunar-rail', template: 5, name: '校时轨道炮',
          x: 5, y: 6, fallbackRows: [5, 6],
          overrides: { damage: 47, range: 3, maxEnergy: 7 },
          tactics: ['pierce', 'lock', 'relay'],
        },
        modifiers: { attack: 1 },
      },
    },
    {
      id: 'citadel-port-cache',
      title: '要塞检修口',
      kind: 'op',
      trigger: { type: 'kills', kills: 3 },
      triggerText: '击退至少 3 队敌军后',
      steps: [
        { id: 'breach', x: 6, y: 7, label: '切入检修口', verb: '突入', hint: '抵达检修口并切开舱门' },
        { id: 'hold', kind: 'kills', value: 1, label: '肃清外环', hint: '再击退 1 队敌军稳住入口' },
      ],
      rewardId: 'citadel-port-cache',
      reward: {
        tactics: ['mark', 'mend', 'overwatch'],
        support: {
          id: 'citadel-guard', template: 3, name: '要塞近卫',
          x: 6, y: 7, fallbackRows: [6, 7],
          overrides: { maxHp: 160, damage: 40, defense: 8 },
          tactics: ['breach', 'push', 'mark', 'shield'],
        },
      },
    },
  ];
  // Max campaign support units present per chapter (index = level).
  const SUPPORT_CAPS = [0, 1, 2, 3, 3, 2, 1, 0, 0];
  const bridgeBlackbox = CHAPTER_OPS[0];
  const copyCell = (cell) => ({ x: cell.x, y: cell.y });
  const sameCell = (a, b) => Boolean(a && b && a.x === b.x && a.y === b.y);

  function create(level, options = {}) {
    const op = CHAPTER_OPS[level];
    if (!op || (level !== 0 && options.campaign !== true)) return null;
    return {
      id: op.id,
      title: op.title,
      kind: op.kind,
      status: 'hidden',
      triggeredTurn: null,
      triggerReason: null,
      searched: [],
      extraction: false,
      ambushSpawned: false,
      step: 0,
      holdTurn: null,
      trigger: op.trigger ? { ...op.trigger } : null,
      triggerText: op.triggerText ?? null,
      steps: op.steps ? op.steps.map((step) => ({ ...step })) : [],
      rewardId: op.rewardId,
      points: op.points ? op.points.map((point) => ({ ...point })) : [],
      extractionPoint: op.extraction ? { ...op.extraction } : null,
      deadline: op.deadline ?? null,
      deadlineTurn: null,
      ambush: Boolean(op.ambush),
      extract: op.extract !== false,
      legacy: Boolean(op.legacy),
      reward: op.reward ?? null,
    };
  }

  function conditionMet(state, condition) {
    if (!condition) return true;
    if (condition.turn != null && state.turn < condition.turn) return false;
    if (condition.kills != null && state.kills < condition.kills) return false;
    if (condition.alive != null) {
      const alive = state.units.filter((u) => u.team === 'red').length;
      if (alive < condition.alive) return false;
    }
    return true;
  }
  function checkTrigger(state, reason = 'status') {
    const mission = state.sideMission;
    if (!mission || mission.status !== 'hidden' || mission.kind !== 'op') return false;
    if (!conditionMet(state, mission.trigger)) return false;
    return trigger(state, reason);
  }
  function trigger(state, reason = 'turn') {
    const mission = state.sideMission;
    if (!mission || mission.status !== 'hidden') return false;
    if (mission.kind === 'op' && !conditionMet(state, mission.trigger)) return false;
    mission.status = 'active';
    mission.triggeredTurn = state.turn;
    mission.deadlineTurn = mission.deadline == null ? null : state.turn + mission.deadline;
    mission.triggerReason = reason;
    if (mission.kind === 'op' && typeof window.log === 'function') {
      window.log(`副本开启：${mission.title} · ${mission.steps[0].hint}`);
    }
    return true;
  }
  function enterCell(state, cell) {
    const mission = state.sideMission;
    if (!mission || mission.status !== 'hidden') return false;
    if (!mission.points.some((entry) => sameCell(entry, cell))) return false;
    return trigger(state, 'wreck');
  }
  function currentPoint(state, unit) {
    const mission = state.sideMission;
    if (!mission || !unit) return null;
    if (mission.kind === 'op') {
      if (mission.status !== 'active' || mission.step >= mission.steps.length) return null;
      const step = mission.steps[mission.step];
      if (step.kind) return null;
      return sameCell(step, unit) ? step : null;
    }
    if (mission.status !== 'active') return null;
    const point = mission.points.find((p) => sameCell(p, unit) && !mission.searched.includes(p.id));
    if (point) return point;
    if (
      mission.extract &&
      !mission.extraction &&
      mission.searched.length === mission.points.length &&
      sameCell(mission.extractionPoint, unit)
    )
      return mission.extractionPoint;
    return null;
  }
  function complete(state, spawnSupport) {
    const mission = state.sideMission;
    mission.status = 'complete';
    if (mission.kind === 'op') mission.step = mission.steps.length;
    return reward(state, spawnSupport);
  }
  // Progress two-step ops on battlefield events (kill / turn / beacon).
  function onEvent(state, event) {
    const mission = state.sideMission;
    if (!mission || mission.kind !== 'op' || mission.status === 'complete' || mission.status === 'failed')
      return false;
    const wasHidden = mission.status === 'hidden';
    checkTrigger(state, event);
    if (mission.status !== 'active' || wasHidden) return false;
    const step = mission.steps[mission.step];
    if (!step?.kind) return false;
    if (step.kind === 'kills') {
      if (event !== 'kill') return false;
      mission.holdTurn = (mission.holdTurn ?? 0) + (step.value ?? 1);
    } else if (step.kind === 'turns') {
      if (event !== 'turn') return false;
      mission.holdTurn = (mission.holdTurn ?? 0) + (step.value ?? 1);
    } else if (step.kind === 'beacon') {
      // A beacon captured before the step becomes active already satisfies it.
      if (event !== 'beacon' && !(event === 'explore' && state.controlled)) return false;
      if (!state.controlled) return false;
      mission.holdTurn = step.value ?? 1;
    } else return false;
    if (mission.holdTurn < (step.value ?? 1)) return false;
    mission.step++;
    mission.holdTurn = null;
    if (mission.step >= mission.steps.length) complete(state, window.spawnSupport);
    return true;
  }
  function explore(state, unit) {
    const mission = state.sideMission;
    const point = currentPoint(state, unit);
    if (!mission || !point || unit.acted || state.gameOver) return null;
    if (mission.kind === 'op') {
      mission.step++;
      if (mission.step >= mission.steps.length) {
        const granted = complete(state, window.spawnSupport);
        return { kind: 'complete', complete: true, point, granted, reward: mission.reward };
      }
      const next = mission.steps[mission.step];
      if (next?.kind === 'beacon' && state.controlled && onEvent(state, 'beacon')) {
        if (mission.status === 'complete')
          return { kind: 'complete', complete: true, point, granted: mission.rewarded, reward: mission.reward };
        return { kind: 'search', point, step: mission.step, ambush: false };
      }
      return { kind: 'search', point, step: mission.step, ambush: false };
    }
    if (point.id === 'wreck-a' || point.id === 'wreck-b' || point.id === 'wreck-c') {
      mission.searched.push(point.id);
      unit.sideCarrier = true;
      const ambush = !mission.ambushSpawned;
      mission.ambushSpawned ||= ambush;
      return { kind: 'search', point, ambush, ambushCell: copyCell(unit) };
    }
    if (mission.extract && point === mission.extractionPoint) {
      if (!unit.sideCarrier) return null;
      mission.extraction = true;
      unit.sideCarrier = false;
      mission.status = 'complete';
      return { kind: 'extract', point, complete: true };
    }
    mission.searched.push(point.id);
    const ambush = mission.ambush && !mission.ambushSpawned;
    mission.ambushSpawned ||= ambush;
    if (mission.searched.length < mission.points.length || mission.extract) {
      return { kind: 'search', point, ambush, ambushCell: copyCell(unit) };
    }
    mission.status = 'complete';
    return { kind: 'complete', complete: true, point, reward: mission.reward };
  }
  function reward(state, spawnSupport) {
    const mission = state.sideMission;
    if (!mission || mission.status !== 'complete' || !state.campaign) return false;
    if (state.campaign.rewards.includes(mission.rewardId)) return false;
    state.campaign.rewards.push(mission.rewardId);
    const spec = mission.reward ?? {};
    for (const [key, value] of Object.entries(spec.modifiers ?? {})) {
      state.campaign.modifiers[key] =
        typeof value === 'boolean' ? value : (state.campaign.modifiers[key] || 0) + value;
    }
    for (const unit of state.units) {
      if (unit.team !== 'red') continue;
      unit.tactics ??= [];
      for (const id of spec.tactics ?? []) if (!unit.tactics.includes(id)) unit.tactics.push(id);
    }
    if (spec.support) {
      const list = (state.campaign.activeSupport ??= []);
      list.push({ ...spec.support });
      if (typeof spawnSupport === 'function' && list.length <= (SUPPORT_CAPS[state.level] ?? 0))
        spawnSupport(spec.support, state);
    }
    mission.rewarded = true;
    return true;
  }
  function takeSupport(state) {
    const pending = state.campaign?.pendingSupport ?? [];
    state.campaign.pendingSupport = [];
    return pending;
  }
  function fail(state) {
    const mission = state.sideMission;
    if (!mission || mission.status !== 'active' || mission.deadlineTurn == null) return false;
    if (state.turn <= mission.deadlineTurn) return false;
    mission.status = 'failed';
    return true;
  }
  function onLoss(state, unit) {
    if (!unit?.sideCarrier || state.sideMission?.status !== 'active') return false;
    state.sideMission.searched = [];
    state.sideMission.extraction = false;
    for (const u of state.units) u.sideCarrier = false;
    return true;
  }
  function canExplore(state, unit) {
    return Boolean(unit && !unit.acted && !state.gameOver && currentPoint(state, unit));
  }
  function progress(state) {
    const mission = state.sideMission;
    if (!mission) return { done: 0, total: 0, text: '' };
    if (mission.kind === 'op') {
      const step = mission.steps[mission.step];
      if (mission.status === 'complete')
        return { done: mission.steps.length, total: mission.steps.length, text: '副本完成 · 奖励已发放' };
      if (mission.status === 'hidden')
        return { done: 0, total: mission.steps.length, text: `待触发 · ${mission.triggerText}` };
      const text = step
        ? `${mission.step + 1} / ${mission.steps.length} · ${step.label}：${step.hint}` +
          (step.kind && step.value > 1 ? `（${mission.holdTurn ?? 0} / ${step.value}）` : '')
        : '';
      return { done: mission.step, total: mission.steps.length, text };
    }
    if (mission.legacy || mission.extract) {
      return {
        done: mission.searched.length + Number(mission.extraction),
        total: mission.points.length + 1,
        text: `${mission.searched.length} / ${mission.points.length} 残骸 · ${mission.extraction ? '已撤离' : '待撤离'}`,
      };
    }
    return {
      done: mission.searched.length,
      total: mission.points.length,
      text: `${mission.searched.length} / ${mission.points.length} 情报点 · ${mission.status === 'complete' ? '已解码' : '待解码'}`,
    };
  }
  window.SideOps = {
    CHAPTER_OPS,
    SUPPORT_CAPS,
    bridgeBlackbox,
    canExplore,
    checkTrigger,
    create,
    currentPoint,
    enterCell,
    explore,
    fail,
    onEvent,
    onLoss,
    progress,
    reward,
    takeSupport,
    trigger,
  };
})();
