import { createRequire } from 'node:module';
import assert from 'node:assert/strict';
import { writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
const { chromium } = createRequire(import.meta.url)('playwright');
const file = (name) => fileURLToPath(new URL(name, import.meta.url));
const browser = await chromium.launch({ headless: true });
const errors = [];
const evidence = {
  schemaVersion: 1,
  runId: 'main-path',
  environment: 'Chromium 900x900 + touch 390x844, seed 317',
  levels: [],
  errors,
};
try {
  const page = await browser.newPage({
    viewport: { width: 900, height: 900 },
    hasTouch: true,
    isMobile: true,
  });
  page.on('pageerror', (e) => {
    errors.push(e.message);
    console.error(e.message);
  });
  await page.goto(new URL('index.html?seed=317', import.meta.url).href);
  const touchSession = await page.context().newCDPSession(page);
  async function tapButton(selector) {
    const button = page.locator(selector);
    await button.scrollIntoViewIfNeeded();
    const point = await button.evaluate(async (button) => {
      await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
      const rect = button.getBoundingClientRect();
      const x = rect.left + rect.width / 2,
        y = rect.top + rect.height / 2;
      if (!button.contains(document.elementFromPoint(x, y))) throw new Error('Obscured button: ' + button.id);
      return { x, y };
    });
    await touchSession.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [point] });
    await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(resolve)));
    await touchSession.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  }
  const text = (id) => page.locator('#' + id).innerText();
  const shot = (name) => page.screenshot({ path: file(`qa/evidence/${name}.png`) });
  const grid = page.locator('#battleCanvas');
  async function skipReplay() {
    if (await page.locator('#skipReplay').isVisible())
      await page.locator('#skipReplay').click({ timeout: 2000 });
  }
  const cell = async (x, y, action = 'click', watch = false) => {
    const rect = await grid.boundingBox();
    assert.equal(rect.width, rect.height);
    let view = await page.evaluate(() => ({ ...camera }));
    if (x < view.x || y < view.y || x >= view.x + view.span || y >= view.y + view.span) {
      await page.locator('#overview').click();
      const span = await page.evaluate(() => camera.span);
      await grid.click({
        position: { x: ((x + 0.5) * rect.width) / span, y: ((y + 0.5) * rect.height) / span },
      });
      view = await page.evaluate(() => ({ ...camera }));
    }
    if (await page.locator('#unitCommands').isVisible()) await page.locator('#hideCommands').click();
    const topRow = y === view.y;
    await grid[action]({
      position: {
        x: ((x - view.x + 0.5) * rect.width) / view.span,
        y: ((y - view.y + (topRow ? 0.8 : 0.5)) * rect.height) / view.span,
      },
      timeout: 2500,
    });
    if (!watch && (await page.evaluate(() => Boolean(strike)))) {
      await page.locator('#skipReplay').click();
    }
  };
  const commands = page.locator('#unitCommands');
  const click = async (id) => {
    if (['move', 'attack', 'recover', 'endTurn'].includes(id) && !(await commands.isVisible())) {
      if (
        id === 'endTurn' &&
        !(await page.evaluate(() => Boolean(document.activeElement.closest('#soundMenu'))))
      )
        return page.keyboard.press('Space');
      await page.locator('.roster-item[aria-pressed="true"]').click();
    }
    await page.locator('#' + id + 'Button').click({ timeout: 2500 });
  };
  const snap = () => page.evaluate(() => ({ ...state, unit: selectedUnit(), enemies: enemyUnits() }));
  assert.deepEqual(errors, []);
  assert.equal(await page.title(), '地球守卫战 · 方屏战术原型');
  assert.equal(await text('turnLabel'), '回合 01');
  assert.equal(await page.locator('#eventBanner').isVisible(), false);
  await skipReplay();
  assert.ok(!(await commands.isVisible()));
  await cell(1, 6);
  const bar = await commands.boundingBox();
  const board = await grid.boundingBox();
  assert.ok(
    bar.x > board.x &&
      bar.y > board.y &&
      Math.abs(bar.x + bar.width - board.x - board.width) < 10 &&
      Math.abs(bar.y + bar.height - board.y - board.height) < 10,
  );
  await shot('floating-actions');
  await click('move');
  assert.ok(!(await commands.isVisible()));
  await click('reset');
  await skipReplay();
  await cell(2, 6, 'hover');
  assert.match(await text('mapCoords'), /楼群 · 攻\+2 防\+4/);
  assert.equal(await text('detailAttack'), '28');
  assert.equal(await text('detailDefense'), '−2');
  const terrainCombat = await page.evaluate(() => {
    const high = { x: 3, y: 3 },
      cover = { x: 2, y: 6 },
      river = { x: 2, y: 4 };
    const scout = enemyUnits()[0];
    const gun = redUnits().find((u) => u.className === 'support');
    const saucer = aliens['飞碟'];
    return {
      highToCover: damageFrom(gun, scout, high, cover),
      lowToCover: damageFrom(gun, scout, river, cover),
      coverToRiver: damageFrom(scout, gun, cover, river),
      coverToHigh: damageFrom(scout, gun, cover, high),
      saucer: [high, cover, river].map((p) => [
        damageFrom(saucer, gun, p, high),
        damageFrom(gun, saucer, high, p),
      ]),
    };
  });
  assert.deepEqual(terrainCombat, {
    highToCover: 28,
    lowToCover: 14,
    coverToRiver: 47,
    coverToHigh: 42,
    saucer: [
      [43, 35],
      [43, 35],
      [43, 35],
    ],
  });
  evidence.terrainCombat = terrainCombat;
  const solo = await page.evaluate(() => {
    const open = { x: 0, y: 0 };
    const pairs = [0, 0, 3, 2, 1, 5, 4];
    return Object.entries(aliens).map(([name, alien], i) => {
      const unit = initialUnits[pairs[i]];
      const blue = damageFrom(alien, unit, open, open);
      const red = damageFrom(unit, alien, open, open);
      return {
        name,
        opponent: unit.name,
        blue,
        red,
        blueShots: Math.ceil(unit.maxHp / blue),
        redShots: Math.ceil(alien.maxHp / red),
      };
    });
  });
  for (const pair of solo) assert.ok(pair.blueShots < pair.redShots, JSON.stringify(pair));
  evidence.solo = solo;
  assert.deepEqual(
    await page.evaluate(() =>
      [2, 3].map((d) => huntBonus(enemyUnits()[0], selectedUnit(), { x: 2, y: 7 - d })),
    ),
    [0, 23],
  );
  await shot('main-path');
  const opening = await snap();
  assert.equal(await text('recoverButton').then((t) => t.includes('待命')), true);
  const tactics = await page.evaluate(() => {
    const enemy = { ...enemyUnits()[0], className: 'sniper', range: 4, move: 2, damage: 10, x: 4, y: 4 };
    const first = { ...redUnits()[0], x: 4, y: 5, hp: 70 };
    const second = { ...first, x: 5, y: 5 };
    const injured = { ...first, hp: 1 };
    const focused = planPursuit(enemy, [first, second], new Set([second]));
    const finish = planPursuit(enemy, [injured, second], new Set([second]));
    return {
      finish: finish.target === injured,
      focus: focused.target === second,
      spacing: distance(focused.path.at(-1), second),
    };
  });
  assert.ok(tactics.finish && tactics.focus && tactics.spacing > 2);
  evidence.tactics = tactics;
  const travelCosts = await page.evaluate(() => {
    const types = ['河道', '山地', '草地', '沙丘', '公路', '街道', '桥面'];
    return ['armor', 'rail', 'heavy', 'siege', 'saucer'].map((className) =>
      types.map((t) => terrainCost({ className }, t)),
    );
  });
  for (const costs of travelCosts.slice(0, 4)) assert.deepEqual(costs, [4, 4, 2, 2, 0.5, 0.5, 0.5]);
  assert.deepEqual(travelCosts[4], [1, 1, 1, 1, 1, 1, 1]);
  evidence.terrainCosts = travelCosts;
  assert.match(await text('readoutTitle'), /外星入侵军先攻/);
  assert.deepEqual([opening.enemies[0].x, opening.enemies[0].y], [4, 4]);
  assert.equal(opening.enemies[0].ammo, 3);
  await click('endTurn');
  const playback = (id) =>
    page.waitForFunction(
      (name) => {
        const track = document.getElementById('radioVoice');
        return track.currentSrc.endsWith('/' + name + '.mp3') && track.currentTime > 0 && !track.paused;
      },
      id,
      { timeout: 3500 },
    );
  await playback('brief1');
  await page.waitForFunction(
    () =>
      invasionMusic.currentTime > 0 &&
      invasionMusic.volume > 0.09 &&
      defenseMusic.volume === 0 &&
      radio.effectGain < 0.15,
    null,
    { timeout: 3000 },
  );
  await page.locator('#soundButton').click();
  await shot('enemy-music');
  const ducked = await page.evaluate(() => ({
    voice: radioVoice.volume,
    effects: radio.effectGain,
    music: invasionMusic.volume,
  }));
  assert.ok(ducked.voice > 0.8 && ducked.effects > 0.12);
  await page.locator('#stopVoice').click();
  await page.locator('#soundButton').click();
  const replayStart = Date.now();
  await page.waitForFunction(() => replay?.phase === '推进', null, { timeout: 3000 });
  const moving = await page.evaluate(() => ({ ...replay.actor }));
  await page.waitForFunction(
    ({ x, y }) => replay && Math.hypot(replay.actor.x - x, replay.actor.y - y) > 0.3,
    moving,
    { timeout: 2000 },
  );
  await shot('enemy-moving');
  await page.waitForFunction(() => replay?.phase === '开火', null, { timeout: 3500 });
  await shot('enemy-shot');
  await page.waitForFunction(() => replay?.hit, null, { timeout: 2000 });
  assert.match(await text('replayStatus'), /−/);
  await shot('enemy-impact');
  await page.waitForFunction(
    () =>
      defenseMusic.currentTime > 0 &&
      defenseMusic.volume > 0.25 &&
      invasionMusic.volume === 0 &&
      radio.effectGain > 0.34,
    null,
    { timeout: 6500 },
  );
  const replayMs = Date.now() - replayStart;
  assert.ok(replayMs > 3000);
  await page.locator('#soundButton').click();
  await page.locator('#musicVolume').press('ArrowLeft');
  await page.waitForFunction(() => Math.abs(defenseMusic.volume - 0.25) < 0.0001);
  await page.locator('#musicVolume').press('ArrowRight');
  const gain = await page.evaluate(() => radio.effectGain);
  const duckDb = 20 * Math.log10(ducked.effects / gain);
  assert.ok(Math.abs(duckDb + 8) < 0.5);
  await page.locator('#muteAudio').click();
  await page.waitForFunction(
    () => radioVoice.muted && defenseMusic.paused && invasionMusic.paused && radio.effectGain < 0.001,
  );
  await page.locator('#repeatVoice').click();
  await playback('brief1');
  await page.locator('#soundButton').click();
  evidence.audio = { ducked, duckDb, briefings: [], outcomes: [], finale: [] };
  evidence.replayMs = replayMs;
  const contact = await snap();
  const victim = contact.units.find(
    (u) => u.team === 'red' && u.hp < opening.units.find((initial) => initial.id === u.id).hp,
  );
  assert.ok(victim, 'An idle squad should take damage after the scout closes in');
  assert.ok(Math.abs(contact.enemies[0].x - victim.x) + Math.abs(contact.enemies[0].y - victim.y) <= 2);
  assert.equal(contact.enemies[0].ammo, 2);
  await shot('enemy-turn');
  await click('endTurn');
  const drop = await snap();
  assert.equal(drop.activeEvent.id, 'scout');
  await click('endTurn');
  const reinforcement = (await snap()).enemies[1];
  assert.notDeepEqual([reinforcement.x, reinforcement.y], [drop.enemies[1].x, drop.enemies[1].y]);
  await click('endTurn');
  assert.equal((await snap()).enemies[0].ammo, 3);
  await click('endTurn');
  assert.equal((await snap()).enemies[0].ammo, 2);
  await click('reset');
  // Hit the scout before it takes cover. Leave a squad free while the field is clear.
  await skipReplay();
  await cell(4, 6);
  assert.equal(await text('detailAttack'), '30');
  assert.equal(await text('detailDefense'), '+2');
  assert.match(await text('unitRole'), /落单/);
  await click('attack');
  await cell(4, 4, 'hover');
  assert.match(await text('mapCoords'), /预计扣血 22/);
  await cell(4, 4, 'click', true);
  await page.waitForFunction(() => strike && !strike.hit && strike.elapsed > 70, null, { timeout: 1500 });
  await shot('player-burst');
  await page.keyboard.press('Space');
  await page.waitForFunction(() => strike?.hit, null, { timeout: 1500 });
  assert.equal(await text('replayStatus'), '先锋小队 命中 侦察体 −22');
  await shot('player-impact');
  await page.waitForFunction(() => !strike);
  const fired = await snap();
  assert.equal(fired.turn, 1);
  assert.equal(fired.enemies[0].hp, 63);
  assert.equal(fired.unit.ammo, opening.unit.ammo - 1);
  await cell(2, 7);
  await cell(3, 7);
  await cell(4, 6);
  await click('endTurn');
  await skipReplay();
  const intruder = (await snap()).enemies[0];
  assert.ok(
    await page.evaluate(() => !isolated(selectedUnit()) && distance(selectedUnit(), enemyUnits()[0]) <= 2),
  );
  await page.keyboard.press('t');
  await page.locator('[data-tactic=rush]').click({ timeout: 1800 });
  await cell(intruder.x, intruder.y);
  await page.locator('.roster-item').nth(1).click();
  await click('recover');
  const lull = await snap();
  assert.equal(lull.enemies.length, 1);
  assert.equal(lull.gameOver, false);
  assert.equal(await text('enemyProgress'), '0 / 3');
  assert.equal(await page.locator('#ending').isVisible(), false);
  // The last squad rests. No enemy can act until the next wave lands.
  await cell(3, 7);
  await click('recover');
  const wave = await snap();
  assert.equal(wave.turn, lull.turn + 1);
  assert.equal(wave.enemyActions.length, 1);
  assert.deepEqual(
    wave.enemies.map((u) => u.name),
    ['侦察体', '侦察体', '突击体'],
  );
  assert.ok(wave.enemies.every((u) => u.ammo >= 0 && u.ammo <= u.maxAmmo));
  assert.match(await text('readoutTitle'), /自动换边/);
  await click('reset');
  // Moving the last squad must not skip a legal shot.
  for (const x of [0, 2]) {
    await cell(x, 7);
    await click('recover');
  }
  await cell(1, 6);
  await cell(4, 6);
  assert.equal((await snap()).turn, 1);
  await click('attack');
  await cell(4, 4);
  const counter = await snap();
  assert.equal(counter.turn, 2);
  assert.ok(counter.enemyActions.some((action) => action.target));
  assert.ok(
    counter.units
      .filter((u) => u.team === 'red')
      .every((u) => !u.acted && !u.movedThisTurn && u.energy === u.maxEnergy),
  );
  await shot('auto-turn');
  await click('reset');
  // With no enemy in range, a moved fire team still has a legal group shield.
  await click('recover');
  await cell(2, 7);
  await click('recover');
  await cell(0, 7);
  await cell(0, 6);
  assert.equal((await snap()).turn, 2);
  // Unit-specific tactics leave support squad with fire, pierce, and quake.
  assert.deepEqual(await page.evaluate(() => selectedUnit().tactics), ['pierce', 'fire', 'quake']);
  // Unit-specific tactics expose support and medic commands only on their owners.
  await click('reset');
  await page.locator('.roster-item').nth(2).click();
  await page.keyboard.press('t');
  assert.ok(await page.locator('[data-tactic=shield]').isVisible());
  assert.ok(await page.locator('[data-tactic=rally]').isVisible());
  await page.keyboard.press('Escape');
  await click('reset');
  await cell(2, 7);
  const wounded = (await snap()).unit;
  await click('attack');
  await cell(2, 7, 'tap', true);
  await page.waitForFunction(() => strike?.hit, null, { timeout: 1500 });
  await shot('player-heal');
  await skipReplay();
  const healed = (await snap()).unit;
  assert.equal(healed.hp, wounded.maxHp);
  assert.equal(healed.ammo, wounded.ammo - 1);
  assert.equal(healed.energy, wounded.energy - wounded.attackCost);
  assert.ok(healed.acted);
  assert.match(await text('readoutTitle'), /自疗/);
  await shot('self-healed');
  evidence.autoTurn = { lastMove: true, lastShot: true, lastRecovery: true, idleEnemy: true };
  await click('reset');
  await cell(2, 7);
  await click('attack');
  const medic = await snap();
  await cell(1, 6);
  assert.match(await text('readoutTitle'), /超出治疗范围/);
  assert.deepEqual((await snap()).units, medic.units);
  await click('move');
  await cell(1, 7);
  await cell(1, 7);
  const aimed = await snap();
  await cell(0, 7);
  assert.match(await text('readoutTitle'), /无需治疗/);
  assert.deepEqual((await snap()).units, aimed.units);
  await click('attack');
  await shot('medic');
  await cell(1, 6);
  const treated = await snap();
  const patient = treated.units.find((u) => u.id === 'vanguard');
  assert.equal(patient.hp, patient.maxHp);
  assert.equal(treated.unit.ammo, aimed.unit.ammo - 1);
  assert.equal(treated.unit.energy, aimed.unit.energy - aimed.unit.attackCost);
  assert.ok(treated.unit.acted);
  assert.deepEqual(treated.enemies, aimed.enemies);
  assert.equal(treated.kills, 0);
  assert.match(await text('readoutTitle'), /治疗 \+16/);
  await shot('healed');
  // The only remaining action after moving is a heal, not an enemy shot.
  await click('reset');
  await click('recover');
  await cell(0, 7);
  await click('recover');
  await cell(2, 7);
  await cell(1, 7);
  assert.equal((await snap()).turn, 1);
  await click('attack');
  await cell(1, 6);
  assert.equal((await snap()).turn, 2);
  evidence.medic = {
    before: medic.units.find((u) => u.id === patient.id).hp,
    after: patient.hp,
    self: [wounded.hp, healed.hp],
    lastAction: true,
  };
  await click('reset');
  await cell(2, 7);
  await cell(4, 7);
  assert.equal((await snap()).unit.x, 2);
  await cell(3, 7);
  assert.equal(await text('energyValue'), '2 / 3');
  await cell(0, 7);
  await cell(0, 5);
  assert.equal(await text('energyValue'), '3 / 4');
  await click('endTurn');
  await cell(1, 5);
  assert.match(await text('unitSubline'), /射程 2 格/);
  await click('endTurn');
  await cell(2, 4);
  assert.match(await text('unitSubline'), /射程 3 格/);
  await click('endTurn');
  await cell(3, 3);
  assert.match(await text('unitSubline'), /射程 4 格/);
  await cell(3, 3);
  const scout = (await snap()).enemies[0];
  await cell(scout.x, scout.y);
  assert.equal(
    (await snap()).enemies[0].hp,
    await page.evaluate(() => {
      const enemy = enemyUnits()[0];
      return enemy.maxHp - damageFrom(selectedUnit(), enemy);
    }),
  );
  await shot('terrain');
  await click('reset');
  evidence.tactics = {};
  for (const id of [
    'rush',
    'breach',
    'push',
    'pierce',
    'fire',
    'volt',
    'frost',
    'quake',
    'rally',
    'shield',
    'relay',
    'supply',
  ]) {
    await skipReplay();
    let target = [4, 4];
    if (['relay', 'supply'].includes(id)) {
      await cell(2, 7);
      await click('attack');
      await cell(2, 7);
      target = [2, 7];
      await cell(1, 6);
    } else if (['rally', 'shield'].includes(id)) target = [1, 6];
    else if (id === 'push') {
      await click('endTurn');
      await skipReplay();
      const enemy = (await snap()).enemies[0];
      const pos = await page.evaluate(() =>
        [...moveOptions(selectedUnit()).values()].find((p) => distance(p, enemyUnits()[0]) === 1),
      );
      if (pos) await cell(pos.x, pos.y);
      target = [enemy.x, enemy.y];
    } else await cell(4, 6);
    await page.keyboard.press('t');
    if (id === 'fire') await shot('tactic-menu');
    if (id === 'rally') {
      await page.setViewportSize({ width: 390, height: 844 });
      await shot('mobile-tactics');
      assert.ok(
        await page.evaluate(
          () =>
            document.documentElement.scrollHeight <= innerHeight &&
            document.documentElement.scrollWidth <= innerWidth,
        ),
      );
      await page.setViewportSize({ width: 900, height: 900 });
    }
    const button = page.locator('[data-tactic=' + id + ']');
    if (!(await button.count())) {
      await click('reset');
      continue;
    }
    assert.equal(await button.getAttribute('aria-disabled'), 'false', id);
    await button.click();
    const before = await snap();
    await cell(7, 7);
    assert.deepEqual((await snap()).units, before.units);
    await cell(...target, 'click', true);
    assert.equal(await page.evaluate(() => strike?.kind), id);
    if (id === 'fire') {
      await page.waitForFunction(() => strike?.hit);
      await shot('tactic-fire');
    }
    await skipReplay();
    const after = await snap();
    assert.equal(after.orders, before.orders - 1);
    assert.ok(after.unit.acted && after.readyTurn[id] > after.turn);
    assert.equal(after.unit.energy, before.unit.energy - (await page.evaluate((id) => tactics[id].cost, id)));
    const medic = after.units.find((u) => u.id === 'medic');
    const victim = after.enemies[0];
    if (id === 'relay') assert.ok(!medic.acted && medic.energy === medic.maxEnergy);
    else if (id === 'supply') assert.equal(medic.ammo, medic.maxAmmo);
    else if (id === 'rally') assert.equal(await page.evaluate(() => attackPower(selectedUnit())), 42);
    else if (id === 'shield') assert.equal(await page.evaluate(() => defenseOf(selectedUnit())), 10);
    else if (id === 'push') assert.equal(victim.rootTurn, after.turn);
    else {
      const loss = { rush: 38, breach: 37, pierce: 42, fire: 46, volt: 42, frost: 24, quake: 36 }[id];
      assert.equal(victim.hp, 90 - loss, id);
      if (id === 'breach') assert.equal(await page.evaluate(() => defenseOf(enemyUnits()[0])), -8);
      if (id === 'frost') {
        await click('endTurn');
        assert.ok((await snap()).enemyActions[0].frozen);
        await skipReplay();
        assert.equal((await snap()).enemies[0].hp, 61);
      }
    }
    evidence.tactics[id] = after.readyTurn[id] - after.turn;
    await click('reset');
  }
  async function verifyDefeat(initial) {
    let previous = initial;
    let sawHandoff = false;
    for (let i = 0; i < 100 && !previous.gameOver; i++) {
      await page.keyboard.press('Space');
      const current = await snap();
      const survivors = current.units.filter((u) => u.team === 'red');
      assert.ok(current.units.every((u) => u.hp > 0));
      assert.equal(await page.locator('.roster-item').count(), survivors.length);
      assert.equal(survivors.length + current.fallen.length, 3);
      if (current.fallen.length > previous.fallen.length) {
        const lost = current.fallen.at(-1);
        assert.equal(lost.hp, 0);
        assert.ok((await text('losses')).includes(lost.name));
        assert.ok(!survivors.some((u) => u.id === lost.id));
        if (survivors.length && current.fallen.some((u) => u.id === previous.selected)) {
          assert.ok(survivors.some((u) => u.id === current.selected));
          assert.equal(await text('unitName'), current.unit.name);
          sawHandoff = true;
          await shot('casualty');
        }
      }
      if (current.gameOver) assert.equal(current.turn, previous.turn);
      previous = current;
    }
    await skipReplay();
    assert.ok(sawHandoff);
    assert.equal(previous.outcome, 'defeat');
    assert.equal(previous.fallen.length, 3);
    assert.equal(previous.selected, null);
    assert.equal(previous.activeEvent, null);
    assert.match(await text('chapter'), /战败/);
    assert.match(await text('story'), /全部阵亡/);
    assert.equal(await text('replay'), '重试本章');
    await playback('defeat');
    assert.ok(await page.evaluate(() => finaleMusic.paused && !invasionMusic.paused));
    await shot('defeat');
    await page.locator('#ending form button').last().click();
    assert.equal(await page.locator('#ending').isVisible(), false);
    for (const key of ['m', 'a', 'r', 'Space', 'Enter']) await page.keyboard.press(key);
    assert.deepEqual(await snap(), previous);
    await page.locator('#overview').click();
    await page.locator('#overview').click();
    await click('reset');
    const retry = await snap();
    assert.equal(retry.level, initial.level);
    assert.equal(retry.turn, 1);
    assert.deepEqual(retry.units, initial.units);
    assert.deepEqual(retry.fallen, []);
    assert.equal(retry.gameOver, false);
    evidence.defeat = {
      level: initial.level + 1,
      turn: previous.turn,
      fallen: previous.fallen.map((u) => u.name),
      retry: retry.level + 1,
    };
  }
  const distance = (a, b) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
  let shotAttack = false;
  const attacks = new Set();
  const alienShots = new Set();
  let flightFired = false;
  const layouts = new Set();
  const sizes = [8, 10, 12, 14, 16, 16, 18, 18, 18];
  for (let level = 0; level < sizes.length; level++) {
    const last = level === sizes.length - 1;
    const defending = level < 3 || level === 6;
    const events = [];
    console.error('Chapter', level + 1);
    const initial = await snap();
    assert.equal(initial.level, level);
    await playback('brief' + (level + 1));
    evidence.audio.briefings.push(level + 1);
    assert.equal(initial.mode, 'move');
    if (level === 2) {
      await page.waitForFunction(() => replay?.index === 1, null, { timeout: 6500 });
      await page.waitForFunction(() => replay?.phase === '推进');
      assert.ok(
        await page.evaluate(() => {
          const { x, y } = replay.actor;
          return x >= camera.x && x < camera.x + camera.span && y >= camera.y && y < camera.y + camera.span;
        }),
      );
      await shot('enemy-follow');
    }
    await skipReplay();
    if (level === 1) await verifyDefeat(initial);
    const field = await text('mapTitle');
    const layout = JSON.stringify(initial.terrain);
    assert.ok(!layouts.has(layout), field + ' duplicated a previous terrain layout');
    layouts.add(layout);
    const side = initial.terrain.length;
    assert.equal(side, sizes[level]);
    await page.evaluate(() => backdrop.decode());
    assert.ok(initial.units.every((u) => u.x >= 0 && u.x < side && u.y >= 0 && u.y < side));
    for (const row of initial.terrain) {
      assert.equal(row.length, side);
      assert.ok(row.every((type) => [0, 1, 2, 3].includes(type)));
    }
    const capture = !defending && !last;
    const beacon = capture ? String.fromCharCode(65 + initial.beacon.x) + (initial.beacon.y + 1) : null;
    const chapter = await text('chapter');
    const brief = await text('story');
    assert.ok(chapter.includes(await text('levelName')) && brief.length > 0);
    assert.equal(
      initial.enemyActions.some((action) => action.path.length > 1),
      defending,
    );
    assert.equal(await page.locator('#beaconGoal').isVisible(), capture);
    assert.equal(await page.locator('#locateBeacon').isVisible(), capture);
    if (capture) assert.ok((await text('mapTarget')).includes(beacon));
    else assert.match(await text('mapTarget'), defending ? /防守/ : /决战/);
    if (level) await page.locator('#overview').click();
    await page
      .locator('.battlefield-card')
      .screenshot({ path: file('qa/evidence/map-' + (level + 1) + '.png') });
    if (level) await page.locator('#locateUnit').click();
    if (level === 2) {
      const disk = initial.enemies.find((u) => u.className === 'saucer');
      await page.setViewportSize({ width: 1280, height: 1230 });
      await page.waitForFunction(() => camera.span === 12);
      await page.evaluate(() => window.scrollTo(0, 0));
      const map = await grid.boundingBox();
      const panel = await page.locator('.intel-panel').boundingBox();
      const dock = await page.locator('.roster-section .context-readout').boundingBox();
      const turn = await page.locator('#turnLabel').boundingBox();
      assert.ok(turn.x >= map.x && turn.x + turn.width <= map.x + map.width);
      assert.ok(map.width > 968 && dock.height < 220);
      assert.ok(!(await page.isVisible('#battleLog')));
      await page.click('#logButton');
      assert.ok(await page.isVisible('#battleLog:modal .log-entry'));
      await page.click('#battleLog button');
      assert.ok(panel.x >= map.x && panel.x + panel.width < dock.x && dock.x + dock.width <= map.x + map.width);
      assert.ok(
        await page.evaluate(
          () =>
            document.documentElement.scrollHeight <= innerHeight &&
            document.documentElement.scrollWidth <= innerWidth &&
            document.querySelector('.battlefield-head').getBoundingClientRect().right <
              battleCanvas.getBoundingClientRect().left + battleCanvas.getBoundingClientRect().width / 2,
        ),
      );
      evidence.layout = { map: map.width, panel: panel.width, dock: dock.width, span: 12, rightRail: false };
      await shot('wide-map');
      await page.locator('#overview').click();
      assert.equal(await page.evaluate(() => camera.span), 8);
      await page.locator('#overview').click();
      assert.equal(await page.evaluate(() => camera.span), 12);
      await page.setViewportSize({ width: 900, height: 900 });
      await page.waitForFunction(() => camera.span === 8);
      const flight = initial.enemyActions.find((a) => !distance(a.path.at(-1), disk));
      assert.equal(distance(flight.path[0], disk), 7);
      assert.ok(
        await page.evaluate(() =>
          [...initialUnits, ...Object.values(aliens)].every((u) => u.className === 'saucer' || u.move < 7),
        ),
      );
      await cell(disk.x, disk.y);
      assert.match(await text('readoutText'), /移动 7 格/);
      await page.locator('#overview').click();
      await shot('saucer');
      await page.locator('#locateUnit').click();
      await cell(disk.x, disk.y);
      assert.equal((await snap()).flightPreview, null);
      await page.locator('#locateUnit').click();
    }
    if (level === 4 || last) {
      const rect = await grid.boundingBox();
      const before = await page.evaluate(() => ({ ...camera }));
      const atRightEdge = before.x === side - before.span;
      const startX = atRightEdge ? 0.2 : 0.6;
      const endX = atRightEdge ? 0.6 : 0.2;
      await page.mouse.move(rect.x + rect.width * startX, rect.y + rect.height * 0.3);
      await page.mouse.down();
      await page.mouse.move(rect.x + rect.width * endX, rect.y + rect.height * 0.8, { steps: 5 });
      await page.mouse.up();
      const after = await page.evaluate(() => ({ ...camera }));
      assert.ok(atRightEdge ? after.x < before.x : after.x > before.x);
      assert.ok(after.y < before.y);
      assert.deepEqual((await snap()).units, initial.units);
      await page.setViewportSize({ width: 390, height: 844 });
      if (capture) {
        const locate = page.locator('#locateBeacon');
        await locate.evaluate((button) => button.scrollIntoView({ block: 'center' }));
        await tapButton('#locateBeacon');
        await page.waitForFunction(
          () => {
            const { x, y } = state.beacon;
            return x >= camera.x && x < camera.x + 8 && y >= camera.y && y < camera.y + 8;
          },
          null,
          { timeout: 2500 },
        );
      }
      const startY = await page.evaluate(() => camera.y);
      await grid.evaluate((canvas) => canvas.scrollIntoView({ block: 'center' }));
      const mobile = await grid.boundingBox();
      for (const [type, y] of [
        ['touchStart', 0.25],
        ['touchMove', 0.5],
        ['touchMove', 0.8],
        ['touchEnd', 0],
      ]) {
        await touchSession.send('Input.dispatchTouchEvent', {
          type,
          touchPoints: y ? [{ x: mobile.x + mobile.width / 2, y: mobile.y + mobile.height * y }] : [],
        });
      }
      await page.waitForFunction(() => !gesture);
      assert.ok(await page.evaluate((y) => camera.y < y, startY));
      assert.deepEqual((await snap()).units, initial.units);
      if (last) await shot('mobile-pan');
      await page.setViewportSize({ width: 900, height: 900 });
      await page.locator('#locateUnit').click();
    }
    for (let i = 0; i < 90; i++) {
      await skipReplay();
      const s = await snap();
      if (s.gameOver) break;
      assert.equal(s.requiredKills, s.kills + s.enemies.length);
      for (const action of s.enemyActions) {
        const end = action.path.at(-1);
        const shooter = action.collapsed
          ? await page.evaluate((name) => ({ ...aliens[name], name }), action.collapsed)
          : s.enemies.find((e) => !distance(e, end));
        const travel = action.path.slice(1).reduce((sum, p, i) => sum + distance(p, action.path[i]), 0);
        if (!action.reload) assert.ok(action.mobility <= shooter.move);
        if (shooter.className === 'saucer') assert.ok(travel <= 7);
        if (shooter.className === 'saucer' && travel && action.target) flightFired = true;
        if (action.target) {
          assert.ok(distance(end, action.target) <= shooter.range);
          alienShots.add(shooter.name);
        }
      }
      assert.equal(new Set(s.units.map((u) => u.x + side * u.y)).size, s.units.length);
      if (s.activeEvent?.cell && level) {
        await page.locator('#locateEvent').click();
        assert.ok(
          await page.evaluate(() => {
            const { x, y } = state.activeEvent.cell;
            return x >= camera.x && x < camera.x + 8 && y >= camera.y && y < camera.y + 8;
          }),
        );
        await page.locator('#locateUnit').click();
      }
      if (s.activeEvent) {
        events.push(s.activeEvent.id);
        assert.ok(await text('eventBanner'));
        if (s.activeEvent.id === 'relief') {
          const count = initial.units.filter((u) => u.team === 'red').length + 1 - s.fallen.length;
          assert.ok((await text('rosterCount')).endsWith(count + ' / ' + count));
          await page.locator('.roster-item').last().click();
          assert.equal((await snap()).unit.id, 'reserve');
          await page.locator('.roster-item').first().click();
        }
        if (s.activeEvent.id === 'terrain') {
          assert.match(await text('eventBanner'), /额外消耗.*30%/);
          await page.locator('#locateEvent').click();
          await shot('collapse');
          await page.locator('#locateUnit').click();
        }
      }
      // Concentrate fire with all surviving squads. Advance on the beacon once the field is clear.
      const squads = s.units.filter((u) => u.team === 'red');
      for (const [index, unit] of squads.entries()) {
        const before = await snap();
        if (before.gameOver || before.turn !== s.turn) break;
        const nearest = before.enemies.sort(
          (a, b) => distance(a, unit) - distance(b, unit) || a.hp - b.hp,
        )[0];
        if (!nearest && (!capture || before.controlled)) break;
        await page.locator('.roster-item').nth(index).click();
        const selected = await snap();
        assert.equal(selected.selected, unit.id);
        assert.equal(selected.unit.energy, unit.maxEnergy);
        const firstWeapon = !attacks.has(unit.className);
        const choice =
          nearest &&
          (await page.evaluate((firstWeapon) => {
            const u = selectedUnit();
            let best = null,
              score = -Infinity;
            for (const p of [u, ...moveOptions(u).values()]) {
              if (onCollapse(p)) continue;
              const actor = { ...u, x: p.x, y: p.y, energy: u.energy - (p.steps ? moveCost(u, p) : 0) };
              const safety = (isolated(actor) ? -23 : 0) + defenseOf(actor) * 1.8 - (p.steps || 0);
              const consider = (id, target, value) => {
                if (value + safety <= score) return;
                score = value + safety;
                best = { id, x: p.x, y: p.y, target: { x: target.x, y: target.y } };
              };
              for (const target of enemyUnits()) {
                if (canAttack(actor) && distance(actor, target) <= rangeOf(actor)) {
                  const d = damageFrom(actor, target);
                  consider(
                    'attack',
                    target,
                    Math.min(d, target.hp) + (d >= target.hp ? 60 : 0) + (firstWeapon ? 110 : 0),
                  );
                }
                for (const id of ['rush', 'fire', 'volt', 'quake', 'pierce', 'breach', 'frost']) {
                  if (tacticLock(actor, id) || !tacticTarget(actor, id, target)) continue;
                  const hits = tacticPlan(actor, id, target);
                  const value = hits.reduce((n, h) => n + h.amount + Number(h.amount === h.unit.hp) * 60, 0);
                  consider(id, target, value - 6 + (id === 'frost' ? 13 : id === 'breach' ? 10 : 0));
                }
              }
              if (u.healing && canAttack(actor))
                for (const ally of redUnits()) {
                  if (ally !== u && distance(ally, actor) > 1) continue;
                  const amount = Math.min(u.healing, ally.maxHp - ally.hp);
                  if (amount >= 20) consider('heal', ally === u ? actor : ally, amount * 1.5);
                }
            }
            return best;
          }, firstWeapon));
        if (nearest && !unit.ammo && !choice) {
          await click('recover');
          const rested = await snap();
          if (rested.turn !== s.turn) break;
          assert.equal(rested.unit.ammo, unit.maxAmmo);
          continue;
        }
        if (nearest && !choice && !unit.acted && (await page.locator('#attackButton').isEnabled())) {
          await click('attack');
          await cell(nearest.x, nearest.y);
          const fired = await snap();
          if (fired.turn !== s.turn || fired.gameOver) break;
          continue;
        }
        const range = await page.evaluate(() => rangeOf(selectedUnit()));
        if (choice ? distance(unit, choice) > 0 : !nearest || distance(unit, nearest) > range) {
          const dest =
            choice ||
            (await page.evaluate((enemy) => {
              const squad = selectedUnit();
              const options = moveOptions(squad);
              if (enemy) {
                let best;
                for (const cell of options.values()) {
                  if (onCollapse(cell)) continue;
                  const score = (p) =>
                    distance(p, enemy) + (isolated(squad, p) ? 4 : 0) - defenseOf(squad, p) * 0.2;
                  if (!best || score(cell) < score(best)) best = cell;
                }
                if (best) return { x: best.x, y: best.y };
                return;
              }
              // A direct approach can dead-end behind a friendly unit or an expensive crater.
              // Follow a complete route, then click its furthest legal stop this turn.
              for (const cell of routes(squad)) {
                if (distance(cell, state.beacon)) continue;
                for (let stop = cell; stop.parent; stop = stop.parent) {
                  if (options.has(stop.y * state.terrain.length + stop.x)) return { x: stop.x, y: stop.y };
                }
                break;
              }
            }, nearest));
          if (!dest && (await page.locator('#recoverButton').isEnabled())) {
            await click('recover');
            continue;
          }
          if (dest) {
            await cell(dest.x, dest.y);
            const moved = await snap();
            if (moved.turn !== s.turn) break;
            const hazard = s.hazard && !distance(s.hazard, dest) ? 1 : 0;
            assert.equal(moved.unit.energy, unit.maxEnergy - unit.moveCost - hazard);
            if (moved.gameOver) break;
          }
        }
        const ready = await snap();
        if (choice && choice.id !== 'attack') {
          if (choice.id === 'heal') await click('attack');
          else {
            await page.keyboard.press('t');
            await page.locator('[data-tactic=' + choice.id + ']').click({ timeout: 2000 });
          }
          await cell(choice.target.x, choice.target.y);
          const after = await snap();
          if (after.turn === ready.turn && !after.gameOver)
            assert.ok(after.unit.acted, JSON.stringify(choice));
          continue;
        }
        if (!choice || ready.unit.energy < unit.attackCost) continue;
        const target = ready.enemies.find((u) => !distance(u, choice.target));
        if (!target) continue;
        if (ready.unit.movedThisTurn) await cell(ready.unit.x, ready.unit.y);
        else await click('attack');
        assert.equal((await snap()).mode, 'attack');
        if (!shotAttack) {
          await shot('attack');
          shotAttack = true;
        }
        const base = { vanguard: 28, support: 35, medic: 22, armor: 40, wing: 23, rail: 44 }[unit.className];
        if (unit.className === 'rail' && !attacks.has('rail')) await shot('rail');
        const firstShot = !attacks.has(unit.className);
        attacks.add(unit.className);
        const damage = await page.evaluate(
          ([t, base]) =>
            Math.max(
              1,
              base + effect(selectedUnit()).power - effect(t).armor + (t.brokenUntil >= state.turn ? 16 : 0),
            ),
          [target, base],
        );
        await cell(target.x, target.y, 'click', firstShot);
        if (firstShot) {
          await page.waitForFunction(
            () => strike && strike.elapsed >= strike.weapon.flight * 0.45 && !strike.hit,
            null,
            { timeout: 1800 },
          );
          await shot('fire-' + unit.className);
          await page.waitForFunction(() => strike?.hit, null, { timeout: 1500 });
          assert.ok((await text('replayStatus')).includes('−'));
          await page.waitForFunction(() => !strike);
        }
        const after = await snap();
        if (after.turn !== s.turn) {
          assert.equal(after.turn, s.turn + 1);
          assert.ok(after.kills >= ready.kills);
          break;
        }
        assert.equal(after.unit.energy, ready.unit.energy - unit.attackCost);
        assert.equal(after.unit.ammo, unit.ammo - 1);
        assert.ok((after.enemies.find((u) => !distance(u, target))?.hp || 0) <= target.hp);
      }
      const remaining = await snap();
      if (!remaining.gameOver && remaining.turn === s.turn) await click('endTurn');
    }
    const final = await snap();
    assert.ok(
      final.outcome === 'victory' || final.outcome === 'defeat',
      `${chapter}: ${final.kills}/${final.requiredKills}, 信标 ${final.controlled}`,
    );
    await playback('win' + (level + 1));
    if (last) {
      await page.waitForFunction(
        () =>
          !finaleMusic.paused &&
          finaleMusic.currentTime > 0 &&
          finaleMusic.volume > 0.09 &&
          invasionMusic.paused &&
          defenseMusic.paused,
        null,
        { timeout: 3500 },
      );
      evidence.audio.finale.push(level + 1);
    } else assert.ok(await page.evaluate(() => finaleMusic.paused && !defenseMusic.paused));
    evidence.audio.outcomes.push(level + 1);
    assert.ok(final.gameOver && final.kills === final.requiredKills);
    assert.equal(final.kills, [3, 4, 6, 7, 9, 10, 11, 12, 14][level]);
    assert.equal(final.controlled, capture);
    assert.notEqual(await text('story'), brief);
    assert.ok(await page.locator('#ending').isVisible());
    assert.equal(await text('replay'), last ? '重新开始战役' : '下一关');
    assert.equal(await page.locator('#epilogue').isVisible(), last);
    assert.deepEqual(events.sort(), initial.events.sort());
    evidence.levels.push({
      level: level + 1,
      field,
      chapter,
      firstMove: defending ? '外星入侵军' : '地球守卫军',
      side,
      beacon,
      turn: final.turn,
      kills: final.kills,
      losses: final.fallen.length,
      events,
    });
    if (level === 0) {
      await page.setViewportSize({ width: 1568, height: 1000 });
      await page.evaluate(() => window.scrollTo(0, 0));
      await shot('outcome');
      const next = await page.locator('#replay').boundingBox();
      const fieldRect = await grid.boundingBox();
      assert.ok(next.x >= fieldRect.x && next.x + next.width <= fieldRect.x + fieldRect.width);
      assert.ok(next.y + next.height <= fieldRect.y + fieldRect.height);
      await page.setViewportSize({ width: 900, height: 900 });
    }
    if (!last) await page.click('#replay');
  }
  for (const type of ['vanguard', 'support', 'medic', 'armor', 'wing', 'rail'])
    assert.ok(attacks.has(type), type + ' did not fire');
  assert.ok(flightFired, 'Flying saucer should be able to fly and fire in one turn');
  evidence.combat = {
    playerAttacks: [...attacks],
    enemyAttacks: [...alienShots],
    saucer: '7 cells, move and shoot',
  };
  assert.match(await text('story'), /外星舰队撤离地球轨道/);
  assert.equal(await page.locator('#epilogue').isVisible(), true);
  assert.equal(await text('replay'), '重新开始战役');
  await shot('ending');
  await page.setViewportSize({ width: 390, height: 844 });
  await shot('mobile-ending');
  await tapButton('#replay');
  await page.locator('#ending').waitFor({ state: 'hidden', timeout: 2500 });
  assert.ok(await page.evaluate(() => finaleMusic.paused && finaleMusic.volume === 0));
  assert.deepEqual((await snap()).units, opening.units);
  assert.equal(await text('turnLabel'), '回合 01');
  assert.equal((await snap()).level, 0);
  assert.match(await text('chapter'), /南桥的回声/);
  await page.evaluate(() => window.scrollTo(0, 0));
  assert.ok(
    await page.evaluate(
      () =>
        document.documentElement.scrollWidth <= innerWidth &&
        document.documentElement.scrollHeight <= innerHeight,
    ),
  );
  await cell(2, 6, 'tap');
  assert.match(await text('ground'), /楼群 · 攻\+2 防\+4/);
  await cell(2, 6, 'tap');
  assert.equal((await snap()).mode, 'attack');
  await shot('mobile');
  await page.locator('#soundButton').tap();
  await page.locator('#soundPanel').waitFor({ state: 'visible', timeout: 2500 });
  await shot('mobile-audio');
  assert.equal(await text('audioNotice'), '');
  assert.deepEqual(errors, []);
  evidence.observations = {
    launch: await page.title(),
    render: 'main-path.png, mobile.png',
    input: 'move → self → attack.png',
    enemyTurn: 'enemy-turn.png: idle player, pursuit, move and fire, reload and resume',
    terrain: '楼群 2 → 河道 3 → 高楼 4, terrain.png',
    outcome: 'outcome.png, ending.png, mobile-ending.png: defense, counterattack and Earth victory',
    restart: 'LEVEL 01, 回合 01',
  };
  await writeFile(file('qa/evidence/run.json'), JSON.stringify(evidence, null, 2) + '\n');
  console.log(JSON.stringify(evidence));
} finally {
  await browser.close();
}
