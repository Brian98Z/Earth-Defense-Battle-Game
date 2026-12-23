// Independent check of per-chapter side-mission creation and state machine.
// Drives the live WebView over CDP; no Playwright browser download required.
import assert from 'node:assert/strict';

const targets = await (await fetch('http://127.0.0.1:9222/json')).json();
const page = targets.find((t) => t.type === 'page');
if (!page) throw new Error('No CDP page target; connect the WebView on port 9222 first.');
const ws = new WebSocket(page.webSocketDebuggerUrl);
await new Promise((r) => (ws.onopen = r));
let seq = 0;
const pending = new Map();
ws.onmessage = (e) => {
  const m = JSON.parse(e.data);
  if (m.id && pending.has(m.id)) {
    pending.get(m.id)(m);
    pending.delete(m.id);
  }
};
const send = (method, params = {}) =>
  new Promise((r) => {
    const id = ++seq;
    pending.set(id, r);
    ws.send(JSON.stringify({ id, method, params }));
  });
const evaluate = async (expression) => {
  const r = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
  if (r.result?.exceptionDetails) throw new Error(r.result.exceptionDetails.text);
  return r.result?.result?.value;
};

const result = await evaluate(`(() => {
  window.__sideErrs = [];
  window.addEventListener('error', e => window.__sideErrs.push(e.message));
  legacySideOps = true;
  const out = { chapters: [], flow: [], fail: {}, campaign: [], errors: [] };
  for (let lv = 0; lv < LEVELS.length; lv++) {
    startLevel(lv);
    out.chapters.push({
      level: lv,
      name: LEVELS[lv].name,
      hasMission: Boolean(state.sideMission),
      status: state.sideMission?.status ?? null,
      points: state.sideMission?.points.length ?? 0,
    });
  }

  startLevel(0);
  const u = state.units.find(x => x.team === 'red');
  const mission = state.sideMission;
  const push = (tag, value) => out.flow.push({ tag, ...value });

  push('initial', {
    status: mission.status,
    progress: SideOps.progress(state).text,
    explored: SideOps.canExplore(state, u),
  });
  push('trigger', {
    first: SideOps.trigger(state, 'turn'),
    again: SideOps.trigger(state, 'turn'),
    status: mission.status,
    deadlineTurn: mission.deadlineTurn,
  });
  push('enterCellHidden', {
    result: SideOps.enterCell(state, mission.points[0]),
    status: mission.status,
  });
  for (const point of mission.points) {
    u.x = point.x; u.y = point.y; u.acted = false;
    const r = SideOps.explore(state, u);
    push('search:' + point.id, {
      kind: r?.kind, ambush: r?.ambush,
      searched: mission.searched.length, carrier: u.sideCarrier,
    });
  }
  push('prematureExtract', { result: SideOps.explore(state, u), status: mission.status });
  u.x = mission.extractionPoint.x; u.y = mission.extractionPoint.y; u.acted = false;
  const extract = SideOps.explore(state, u);
  push('extract', {
    kind: extract?.kind, complete: extract?.complete,
    status: mission.status, carrier: u.sideCarrier,
  });
  state.campaign.rewards = [];
  state.campaign.modifiers = {};
  push('reward', {
    first: SideOps.reward(state), again: SideOps.reward(state),
    rewards: state.campaign.rewards,
    modifier: state.campaign.modifiers.bridgeBlackbox,
  });

  startLevel(0);
  SideOps.trigger(state, 'turn');
  const deadline = state.sideMission.deadlineTurn;
  state.turn = deadline;
  const onDeadline = SideOps.fail(state);
  state.turn = deadline + 1;
  out.fail = {
    onDeadline,
    afterDeadline: SideOps.fail(state),
    again: SideOps.fail(state),
    status: state.sideMission.status,
  };
  // Full campaign mode: chapters 2..9 each have an independent two-step side
  // operation with an explicit trigger condition, distinct from exploration.
  legacySideOps = false;
  state.campaign.rewards = [];
  state.campaign.modifiers = {};
  for (let lv = 1; lv < LEVELS.length; lv++) {
    startLevel(lv);
    const m = state.sideMission;
    const hiddenText = SideOps.progress(state).text;
    state.turn = Math.max(state.turn, m.trigger.turn ?? 1);
    state.kills = Math.max(state.kills, m.trigger.kills ?? 0);
    const triggered = SideOps.checkTrigger(state, 'test');
    const u = state.units.find(x => x.team === 'red');
    const before = state.units.length;
    let kind = null;
    for (const step of m.steps) {
      u.acted = false;
      if (step.kind === 'kills') {
        SideOps.onEvent(state, 'kill');
      } else if (step.kind === 'turns') {
        SideOps.onEvent(state, 'turn');
      } else if (step.kind === 'beacon') {
        state.controlled = true;
        SideOps.onEvent(state, 'beacon');
      } else {
        u.x = step.x; u.y = step.y;
        const r = SideOps.explore(state, u);
        kind = r?.kind ?? kind;
      }
    }
    out.campaign.push({
      level: lv,
      id: m.id,
      title: m.title,
      kind: m.kind,
      triggerText: m.triggerText,
      hiddenText,
      triggered,
      steps: m.steps.length,
      status: m.status,
      supportAdded: state.units.length - before,
      activeSupport: state.campaign.activeSupport.length,
      cap: SideOps.SUPPORT_CAPS[lv],
      tactics: u.tactics.slice(),
      modifiers: { ...state.campaign.modifiers },
    });
  }
  out.errors = window.__sideErrs;
  return out;
})()`);

try {
  assert.equal(result.chapters.length, 9);
  assert.equal(result.chapters[0].hasMission, true);
  assert.equal(result.chapters[0].status, 'hidden');
  assert.equal(result.chapters[0].points, 3);
  for (const c of result.chapters.slice(1)) {
    assert.equal(c.hasMission, false, `legacy exploration should not spawn mission in chapter ${c.level + 1}`);
  }

  const byTag = Object.fromEntries(result.flow.map((x) => [x.tag, x]));
  assert.equal(byTag.initial.status, 'hidden');
  assert.equal(byTag.initial.explored, false);
  assert.deepEqual([byTag.trigger.first, byTag.trigger.again], [true, false]);
  assert.equal(byTag.trigger.status, 'active');
  assert.equal(byTag.trigger.deadlineTurn, 9);
  assert.equal(byTag.enterCellHidden.result, false);

  const searches = result.flow.filter((x) => x.tag.startsWith('search:'));
  assert.equal(searches.length, 3);
  assert.deepEqual(searches.map((x) => x.ambush), [true, false, false]);
  assert.ok(searches.every((x) => x.kind === 'search' && x.carrier === true));
  assert.equal(byTag.prematureExtract.result, null);
  assert.deepEqual(
    [byTag.extract.kind, byTag.extract.complete, byTag.extract.status],
    ['extract', true, 'complete'],
  );
  assert.equal(byTag.extract.carrier, false);
  assert.deepEqual([byTag.reward.first, byTag.reward.again], [true, false]);
  assert.deepEqual(byTag.reward.rewards, ['bridge-blackbox-signal']);
  assert.equal(byTag.reward.modifier, true);

  assert.deepEqual(result.fail, {
    onDeadline: false,
    afterDeadline: true,
    again: false,
    status: 'failed',
  });

  assert.equal(result.campaign.length, 8);
  for (const c of result.campaign) {
    assert.equal(c.kind, 'op', `chapter ${c.level + 1} should be an independent op`);
    assert.equal(c.steps, 2, `chapter ${c.level + 1} should have two steps`);
    assert.ok(c.triggerText?.length > 0, `chapter ${c.level + 1} should show trigger condition`);
    assert.ok(c.hiddenText.includes('待触发'), `chapter ${c.level + 1} panel should show pending trigger`);
    assert.equal(c.triggered, true, `chapter ${c.level + 1} op should trigger`);
    assert.equal(c.status, 'complete', `chapter ${c.level + 1} op should complete`);
    assert.equal(c.activeSupport, c.level, `chapter ${c.level + 1} should unlock one support`);
    assert.ok(c.tactics.length >= 4, `chapter ${c.level + 1} should unlock tactics`);
  }
  const finalMods = result.campaign.at(-1).modifiers;
  assert.equal(finalMods.attack, 9);
  assert.equal(finalMods.defense, 5);
  assert.equal(finalMods.enemyDamage, 5);
  assert.equal(finalMods.maxHp, 20);
  assert.equal(finalMods.maxEnergy, 2);
  assert.equal(finalMods.maxAmmo, 1);
  assert.equal(finalMods.orders, 1);
  assert.deepEqual(result.errors, []);
  console.log('SIDE OPS OK: 9 chapters, legacy + campaign ops, support, tactics, buffs, ambush, extraction, reward');
} finally {
  ws.close();
}
