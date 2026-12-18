(() => {
  const bridgeBlackbox = {
    id: 'bridge-blackbox',
    title: '桥下黑匣子',
    points: [
      { id: 'wreck-a', x: 5, y: 0, label: '北侧残骸' },
      { id: 'wreck-b', x: 6, y: 2, label: '桥墩残骸' },
      { id: 'wreck-c', x: 0, y: 4, label: '南岸残骸' },
    ],
    extraction: { x: 7, y: 7, label: '撤离点' },
    deadline: 8,
    rewardId: 'bridge-blackbox-signal',
  };
  const copyCell = (cell) => ({ x: cell.x, y: cell.y });
  const sameCell = (a, b) => Boolean(a && b && a.x === b.x && a.y === b.y);
  function create(level) {
    if (level !== 0) return null;
    return {
      id: bridgeBlackbox.id,
      status: 'hidden',
      triggeredTurn: null,
      deadlineTurn: null,
      searched: [],
      extraction: false,
      ambushSpawned: false,
      rewardId: bridgeBlackbox.rewardId,
      points: bridgeBlackbox.points.map((point) => ({ ...point })),
      extractionPoint: { ...bridgeBlackbox.extraction },
    };
  }
  function trigger(state, reason = 'turn') {
    const mission = state.sideMission;
    if (!mission || mission.status !== 'hidden') return false;
    mission.status = 'active';
    mission.triggeredTurn = state.turn;
    mission.deadlineTurn = state.turn + bridgeBlackbox.deadline;
    mission.triggerReason = reason;
    return true;
  }
  function enterCell(state, cell) {
    const mission = state.sideMission;
    if (!mission) return false;
    const point = mission.points.find((entry) => sameCell(entry, cell));
    if (!point || mission.status !== 'hidden') return false;
    return trigger(state, 'wreck');
  }
  function currentPoint(state, unit) {
    const mission = state.sideMission;
    if (!mission || mission.status !== 'active' || !unit) return null;
    return (
      mission.points.find((point) => sameCell(point, unit) && !mission.searched.includes(point.id)) ||
      (mission.searched.length === mission.points.length &&
      !mission.extraction &&
      sameCell(mission.extractionPoint, unit)
        ? mission.extractionPoint
        : null)
    );
  }
  function explore(state, unit) {
    const mission = state.sideMission;
    const point = currentPoint(state, unit);
    if (!mission || !point || unit.acted || state.gameOver) return null;
    if (point.id === 'wreck-a' || point.id === 'wreck-b' || point.id === 'wreck-c') {
      mission.searched.push(point.id);
      unit.sideCarrier = true;
      const ambush = !mission.ambushSpawned;
      mission.ambushSpawned ||= ambush;
      return { kind: 'search', point, ambush, ambushCell: copyCell(unit) };
    }
    if (!unit.sideCarrier) return null;
    mission.extraction = true;
    unit.sideCarrier = false;
    mission.status = 'complete';
    return { kind: 'extract', point, complete: true };
  }
  function reward(state) {
    const mission = state.sideMission;
    if (!mission || mission.status !== 'complete' || !state.campaign) return false;
    if (state.campaign.rewards.includes(mission.rewardId)) return false;
    state.campaign.rewards.push(mission.rewardId);
    state.campaign.modifiers.bridgeBlackbox = true;
    mission.rewarded = true;
    return true;
  }
  function fail(state) {
    const mission = state.sideMission;
    if (!mission || mission.status !== 'active' || state.turn <= mission.deadlineTurn) return false;
    mission.status = 'failed';
    return true;
  }
  function canExplore(state, unit) {
    return Boolean(unit && !unit.acted && !state.gameOver && currentPoint(state, unit));
  }
  function progress(state) {
    const mission = state.sideMission;
    if (!mission) return { done: 0, total: 0, text: '' };
    return {
      done: mission.searched.length + Number(mission.extraction),
      total: mission.points.length + 1,
      text: `${mission.searched.length} / ${mission.points.length} 残骸 · ${mission.extraction ? '已撤离' : '待撤离'}`,
    };
  }
  window.SideOps = {
    bridgeBlackbox,
    canExplore,
    create,
    currentPoint,
    enterCell,
    explore,
    fail,
    progress,
    reward,
    trigger,
  };
})();
