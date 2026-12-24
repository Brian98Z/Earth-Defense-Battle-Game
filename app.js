const byId = (id) => document.getElementById(id);
const canvas = byId('battleCanvas');
const ctx = canvas.getContext('2d');
const canvasMirror = byId('canvasMirror');
const canvasMirrorBg = byId('canvasMirrorBg');
const mirrorCanvas = document.createElement('canvas');
const mirrorCtx = mirrorCanvas.getContext('2d');
// Mirror the drawn frame into a DOM image: this WebView does not composite
// canvas layers, but it renders <img> correctly. JPEG encoding is ~3x faster
// than PNG here, so export as JPEG and throttle to ~30fps during replay/pan.
// Export at the canvas's native pixel width (DPR-scaled), otherwise the <img>
// stretches a 360px-wide JPEG to 1080 physical pixels and every unit icon blurs.
const MIRROR_DRAG_W = 540;
const MIRROR_JPEG_QUALITY = 0.88;
let lastMirrorAt = 0, mirrorTail = 0;
let mirrorLowRes = false;
function mirrorFrame(force = false) {
  if (!portraitLayout.matches) return;
  const now = performance.now();
  // During animation (drag/replay/strike) encode a smaller frame so each frame
  // stays cheap; static frames use the full-resolution canvas.
  const interval = mirrorLowRes ? 32 : 48;
  if (!force && now - lastMirrorAt < interval) {
    clearTimeout(mirrorTail);
    mirrorTail = setTimeout(() => mirrorFrame(true), interval);
    return;
  }
  lastMirrorAt = now;
  const rect = canvas.getBoundingClientRect();
  if (!rect.width || !rect.height) return;
  const w = Math.round(mirrorLowRes ? Math.min(canvas.width, MIRROR_DRAG_W) : canvas.width);
  const h = Math.round((canvas.height * w) / canvas.width);
  if (mirrorCanvas.width !== w || mirrorCanvas.height !== h) {
    mirrorCanvas.width = w;
    mirrorCanvas.height = h;
  }
  mirrorCtx.drawImage(canvas, 0, 0, w, h);
  const data = mirrorCanvas.toDataURL('image/jpeg', MIRROR_JPEG_QUALITY);
  // The background layer is fully covered by the mirror and needs no per-frame
  // re-decode; reusing its previous frame avoids a second image decode each tick.
  canvasMirror.src = data;
  if (!canvasMirrorBg.src || canvasMirrorBg.src === location.href) canvasMirrorBg.src = data;
}

// Each battlefield names its own open ground, cover, high ground and low ground.
const tileTypes = { '.': 0, T: 1, '^': 2, '~': 3, '|': 0, '-': 0 };
const LEVELS = [
  {
    name: "南桥的回声",
    mission: "defend",
    field: "南桥防线",
    region: "滨河城区",
    ground: ["街道","楼群","高楼","河道"],
    brief: "外星入侵军突袭地球。广播命令车队掉头。司机林岚喊道：“那是我昨天的录音！”守住南桥，掩护疏散。",
    aftermath: "孩子们都过了桥。林岚关掉导航，按纸地图驶向赤岩山口。身后的空降舱却一个接一个，落在屏幕标出的疏散点。",
    art: "maps/aurora.svg",
    tiles: ["..TTT...",".TT^^TT.",".T....T.","...^^...","~~~||~~~",".TT..TT.","..TTTT..","........"],
    beacon: { x: 3, y: 1 },
    allies: [
      [1, 6],
      [0, 7],
      [2, 7],
    ],
    enemies: [
      [4, 1],
      [5, 1],
      [5, 0],
    ],
    enemyTypes: [
      '侦察体',
      '侦察体',
      '侦察体',
    ],
    reinforcements: ['侦察体'],
    events: ["supply","scout"],
  },
  {
    name: "沙海路标",
    mission: "defend",
    field: "赤岩山口",
    region: "西部沙漠",
    ground: ["沙地","灌丛","岩台","流沙"],
    brief: "风沙埋了旧路，山口只剩一排反光桩。林岚把车灯照向岩壁，替后车指路。击退包抄公路的入侵军。",
    aftermath: "守军从降落舱里取出一张航图。下一处落点是双汊渡口，那里正有三百人等着上船。",
    art: "maps/red-pass.svg",
    tiles: ["^^^^...TTT",".^^^..T...","....^.....","....^.....","TT...^^...","..^^..^^^.",".^^^^....T","T....^.TTT","T....^.TTT","TT........"],
    beacon: { x: 8, y: 3 },
    allies: [
      [0, 6],
      [1, 8],
      [0, 8],
    ],
    enemies: [
      [8, 1],
      [6, 4],
      [2, 0],
      [4, 4],
    ],
    enemyTypes: [
      '侦察体',
      '侦察体',
      '侦察体',
      '侦察体',
    ],
    reinforcements: ['突击体'],
    events: ["supply","surge","storm"],
  },
  {
    name: "最后一班渡船",
    mission: "defend",
    field: "双汊渡口",
    region: "南部湿地",
    ground: ["草滩","芦苇荡","岩丘","浅滩"],
    brief: "船长收到了两道靠岸令，一东一西。林岚用车灯打出约定的短闪。击退芦苇荡里的追兵，让渡船靠上西岸。",
    aftermath: "船上的通信员许澄比对了两段录音。假命令多了一声整点报时，来自早已停播的北极电台。",
    art: "maps/delta.svg",
    tiles: ["T..~....~TTT","...~^^^.~.TT","...~^^^.~.TT","...-..T.~...","T..~....~.TT","T..~....~.TT","TTT~TT..-...","...~....~TTT","...~....~TTT",".^^~^^T.~...","T..~....~...","T..~....~..."],
    beacon: { x: 2, y: 3 },
    allies: [
      [9, 9],
      [11, 11],
      [9, 11],
    ],
    enemies: [
      [0, 3],
      [5, 2],
      [6, 6],
      [10, 0],
      [1, 7],
    ],
    enemyTypes: [
      '侦察体',
      '侦察体',
      '侦察体',
      '侦察体',
      '侦察体',
    ],
    reinforcements: ['突击体'],
    events: ["relief","surge","terrain"],
  },
  {
    name: "停播的电台",
    mission: "capture",
    field: "裂冰峡湾",
    region: "极地冰架",
    ground: ["冰原","雪松林","冰峰","冰隙"],
    brief: "许澄带队飞抵极地。冰峡对岸，旧天线还在转。夺回北端电台，查清谁在发号施令。",
    aftermath: "电台每隔九秒就转发一次暮影林海的信号。许澄刚想切断线路，耳机里传来求救：“这里是避难船队，我们看不见航标了。”",
    art: "maps/frost.svg",
    tiles: ["^^^....~~.^^^^","^^^....~~.^^^^","^^....~~....^^","TT...~~..^....","TT..~~...^....","~~~~~~....^^TT","~~~~~--...^^TT","..T...~~....^^","..T...~~~...^^","...^^..--.....","^^......~~....","^^.......~~~..","^^^..TT...~~~~","^^^..TT.....~~"],
    beacon: { x: 10, y: 0 },
    allies: [
      [4, 13],
      [2, 11],
      [6, 11],
      [5, 13],
    ],
    enemies: [
      [7, 4],
      [11, 0],
      [11, 6],
      [11, 7],
      [2, 2],
      [3, 5],
    ],
    enemyTypes: [
      '侦察体',
      '侦察体',
      '突击体',
      '突击体',
      '重装体',
      '狙击体',
    ],
    reinforcements: ['重装体'],
    events: ["terrain","surge","storm"],
  },
  {
    name: "不能拔掉的线",
    mission: "capture",
    field: "暮影林海",
    region: "北方森林",
    ground: ["林间空地","密林","山地","溪流"],
    brief: "三十七艘避难船正在雾里绕圈。夺回森林西侧的导航站，先保住船队的信号。",
    aftermath: "敌军把空降指令藏在民用导航里。断电，船队就会撞礁。林岚想起山口的反光桩：“能不能给他们另铺一条路？”",
    art: "maps/twilight.svg",
    tiles: ["TTTTTT....TTTTTT","TTTTTT....TTTTTT","..TT..^^....TTTT","..TT..^^....TTTT","TT....TTTT....TT","TT....TTTT....TT","....TTTTTT^^....","....TTTTTT^^....","TTTT..TT....TTTT","TTTT..TT....TTTT","^^TT....TTTT..TT","^^TT....TTTT..TT","TTTT^^....TT....","TTTT^^....TT....","..TTTTTT......TT","..TTTTTT......TT"],
    beacon: { x: 1, y: 7 },
    allies: [
      [15, 11],
      [15, 13],
      [13, 13],
      [14, 11],
      [14, 13],
    ],
    enemies: [
      [1, 3],
      [7, 3],
      [5, 9],
      [1, 11],
      [13, 4],
      [10, 4],
      [4, 14],
    ],
    enemyTypes: [
      '侦察体',
      '侦察体',
      '突击体',
      '突击体',
      '重装体',
      '狙击体',
      '攻城体',
    ],
    reinforcements: ['重装体'],
    events: ["interference","relief","surge"],
  },
  {
    name: "给灯塔送电",
    mission: "capture",
    field: "熔脊地热站",
    region: "火山群岛",
    ground: ["熔岩原","蒸汽井","玄武岩台","热裂隙"],
    brief: "海岸还留着一排旧灯塔，电缆通往火山脚下的地热站。穿过玄武岩台地，夺回主开关。",
    aftermath: "第一盏灯亮了，接着是第二盏。三十七艘船逐一报到。许澄切断旧网，敌军的降落舱第一次偏离了目标。",
    art: "maps/geothermal.svg",
    tiles: ["^^^^^^..T.~.T...","^^^^^^..T.~.T...",".^^^...T.~.T....","^^^^^...~.......","^^^^^..-.....TTT","^^^^^.~.T....TTT",".^^^.~.T.....TTT","...T.~.T........","......~.........",".......~...^^^..","^^....T.-.^^^^^.","^^....T.~.^^^^^.","^^...T.~.T^^^^^.","^^....~.TTT^^^..","^^...-..........","^^T.~.T........."],
    beacon: { x: 13, y: 2 },
    allies: [
      [3, 14],
      [1, 14],
      [4, 15],
      [2, 13],
      [5, 14],
    ],
    enemies: [
      [1, 5],
      [6, 6],
      [7, 1],
      [10, 4],
      [14, 3],
      [12, 9],
      [14, 12],
      [8, 12],
    ],
    enemyTypes: [
      '侦察体',
      '侦察体',
      '侦察体',
      '突击体',
      '突击体',
      '重装体',
      '狙击体',
      '飞碟',
    ],
    reinforcements: ['重装体'],
    events: ["surge","terrain","supply"],
  },
  {
    name: "潮汐窗口",
    mission: "defend",
    field: "潮汐发射港",
    region: "远海浮台",
    ground: ["浮台","集装箱","吊机塔","浮桥"],
    brief: "入侵军转攻海上发射港。涨潮前只够发射一班穿梭机。守住浮台，给登月队争取时间。",
    aftermath: "穿梭机升空。许澄带上旧电台的机械钟，准备在月背重启一座不依赖地球网络的导航台。",
    art: "maps/launch.svg",
    tiles: ["..TT~~.TT...~~TT..","..TT~~.TT...~~TT..","^..^~~......~~^..^","..................","..................","^..^~~......~~^..^","~.~~~~~.~..~~~~..~","..TT~~.TT...~~TT..","..................","..................","^.T^~~.TT...~~^T.^","~.~~~~~.~..~~~~..~","....~~......~~....","^..^~~......~~^..^","..................","..TT~~.TT...~~TT..","^.T^~~.TT...~~^T.^","....~~......~~...."],
    beacon: { x: 9, y: 9 },
    allies: [
      [7, 15],
      [9, 15],
      [8, 16],
      [11, 15],
      [6, 16],
      [10, 16],
    ],
    enemies: [
      [0, 4],
      [4, 1],
      [7, 3],
      [12, 2],
      [16, 3],
      [15, 10],
      [3, 6],
      [16, 6],
      [8, 14],
    ],
    enemyTypes: [
      '突击体',
      '突击体',
      '突击体',
      '重装体',
      '裂爪体',
      '裂爪体',
      '裂爪体',
      '狙击体',
      '攻城体',
    ],
    reinforcements: ['重装体'],
    events: ["surge","storm","relief"],
  },
  {
    name: "月背校时",
    mission: "capture",
    field: "静海导航台",
    region: "月背环形山",
    ground: ["月壤","碎石带","环形山","坑底"],
    brief: "月背收不到地球的直通信号。夺回陨坑边的导航台，用机械钟校时，为守卫军开辟反攻航道。",
    aftermath: "新航标第一次闪亮。所有假信号都比它慢九秒，源头是地球轨道上的星环要塞。守卫军沿新航道抵达要塞外环。",
    art: "maps/lunar.svg",
    tiles: ["T..T.......^^^..T.",".T^^^.....^~~~^...",".^~~~^...^~~~~~^.T",".^~~~^...^~~~~~^..",".^~~~^...^~~~~~^..","..^^^.TT..^~~~^...",".T......T..^^^T...","....T^^^T........T","..T.^~~~^......T..","...^~~~~~^.T......","T.T^~~~~~^...T.T..","...^~~~~~^....^^^.","....^~~~^...T^^~^^","T..T.^^^.....^~~~^","^^^.......T..^^~^^","~~~^T.....T...^^^T","~~~^.......TT.....","~~~^.............."],
    beacon: { x: 2, y: 5 },
    allies: [
      [13, 15],
      [16, 14],
      [15, 15],
      [11, 16],
      [14, 13],
      [16, 16],
    ],
    enemies: [
      [0, 6],
      [4, 3],
      [8, 4],
      [14, 2],
      [2, 10],
      [9, 10],
      [16, 8],
      [6, 13],
      [3, 15],
      [10, 2],
      [12, 6],
    ],
    enemyTypes: [
      '侦察体',
      '侦察体',
      '侦察体',
      '侦察体',
      '裂爪体',
      '裂爪体',
      '裂爪体',
      '攻城体',
      '攻城体',
      '攻城体',
      '攻城体',
    ],
    reinforcements: [],
    events: ["supply","terrain","interference"],
  },
  {
    name: "地球反击",
    mission: "final",
    field: "星环要塞",
    region: "近地太空",
    ground: ["甲板","舱壁","炮台","透明栈道"],
    brief: "星环要塞正引导外星舰队发动最后一轮空袭。地球守卫军，攻上环形甲板，击败全部入侵部队！",
    aftermath: "地球守卫军击败了最后的入侵部队。要塞的发射阵列熄灭，外星舰队撤离地球轨道。南桥重新通车。",
    art: "maps/citadel.svg",
    tiles: ["....^^^TTTT^^.....","....^^^TTTT^^.....","..~~~~~||||~~~~~..","..~~~~~||||~~~~~..","^^~~^^^....^^~~~^^","^^~~^^^....^^~~~^^","^^~~^^^....^^~~~^^","TT--.........---TT","TT--.........---TT","TT~~...TTTT..~~~TT","TT~~...TTTT..~~~TT","^^~~^^^....^^~~~^^","^^~~^^^....^^~~~^^","..~~~~~||||~~~~~..","..~~~~~||||~~~~~..","..~~~~~||||~~~~~..","....TTT....TT.....","....TTT....TT....."],
    beacon: { x: 10, y: 7 },
    allies: [
      [7, 16],
      [12, 16],
      [10, 16],
      [8, 16],
      [11, 16],
      [5, 16],
    ],
    enemies: [
      [7, 5],
      [5, 5],
      [3, 7],
      [12, 5],
      [14, 7],
      [15, 9],
      [9, 1],
      [4, 11],
      [12, 12],
      [1, 9],
      [16, 6],
      [9, 4],
      [2, 2],
    ],
    enemyTypes: [
      '突击体',
      '突击体',
      '突击体',
      '突击体',
      '突击体',
      '突击体',
      '突击体',
      '突击体',
      '突击体',
      '裂爪体',
      '裂爪体',
      '攻城体',
      '攻城体',
    ],
    reinforcements: [],
    events: ["relief","storm","terrain"],
  },
];
const initialUnits = [
  {
    id: 'vanguard',
    name: '先锋小队',
    role: '地球守卫军 · 前线单位',
    team: 'red',
    className: 'vanguard',
    tactics: ['rush', 'push', 'breach'],
    damage: 28,
    ability: '突破推进',
    trait: '移动后仍可压制近距目标',
    hp: 84,
    maxHp: 100,
    morale: 78,
    ammo: 5,
    maxAmmo: 6,
    fatigue: 18,
    move: 3,
    range: 2,
    energy: 5,
    maxEnergy: 5,
    moveCost: 2,
    attackCost: 2,
    acted: false,
    movedThisTurn: false,
  },
  {
    id: 'support',
    name: '远程火力组',
    role: '地球守卫军 · 支援单位',
    team: 'red',
    className: 'support',
    tactics: ['pierce', 'fire', 'quake'],
    damage: 35,
    ability: '远距锁定',
    trait: '射程更远，弹药更珍贵',
    hp: 100,
    maxHp: 100,
    morale: 86,
    ammo: 4,
    maxAmmo: 4,
    fatigue: 8,
    move: 2,
    range: 3,
    energy: 4,
    maxEnergy: 4,
    moveCost: 1,
    attackCost: 2,
    acted: false,
    movedThisTurn: false,
  },
  {
    id: 'medic',
    name: '医疗兵',
    role: '地球守卫军 · 战地救护',
    team: 'red',
    className: 'medic',
    tactics: ['rally', 'shield', 'supply'],
    damage: 22,
    healing: 30,
    ability: '战地救护',
    trait: '攻击时点自己或相邻队友，恢复最多 30 点完整度',
    hp: 92,
    maxHp: 100,
    morale: 72,
    ammo: 3,
    maxAmmo: 3,
    fatigue: 25,
    move: 1,
    range: 1,
    energy: 3,
    maxEnergy: 3,
    moveCost: 1,
    attackCost: 2,
    acted: false,
    movedThisTurn: false,
  },
  {
    id: 'armor',
    name: '盾卫战车',
    role: '地球守卫军 · 装甲突击',
    team: 'red',
    className: 'armor',
    tactics: ['breach', 'push', 'quake'],
    ability: '前线重甲',
    trait: '近战火力强，制高点额外减伤 7 点',
    hp: 150,
    maxHp: 150,
    morale: 85,
    ammo: 4,
    maxAmmo: 4,
    fatigue: 0,
    move: 2,
    range: 1,
    energy: 5,
    maxEnergy: 5,
    moveCost: 2,
    attackCost: 3,
    damage: 40,
    acted: false,
    movedThisTurn: false,
  },
  {
    id: 'wing',
    name: '飞翼中队',
    role: '地球守卫军 · 快速机动',
    team: 'red',
    className: 'wing',
    tactics: ['rush', 'volt', 'frost'],
    ability: '低空突袭',
    trait: '机动 5 格，低地攻击伤害增加 6 点',
    hp: 75,
    maxHp: 75,
    morale: 85,
    ammo: 5,
    maxAmmo: 5,
    fatigue: 0,
    move: 5,
    range: 2,
    energy: 6,
    maxEnergy: 6,
    moveCost: 2,
    attackCost: 2,
    damage: 23,
    acted: false,
    movedThisTurn: false,
  },
  {
    id: 'rail',
    name: '轨道炮组',
    role: '地球守卫军 · 远程炮击',
    team: 'red',
    className: 'rail',
    tactics: ['pierce', 'fire', 'relay'],
    ability: '超距轰击',
    trait: '制高点射程 5 格，每两炮需待命',
    hp: 80,
    maxHp: 80,
    morale: 85,
    ammo: 2,
    maxAmmo: 2,
    fatigue: 0,
    move: 1,
    range: 4,
    energy: 4,
    maxEnergy: 4,
    moveCost: 1,
    attackCost: 3,
    damage: 44,
    acted: false,
    movedThisTurn: false,
  },
];

// Terrain is looked up at the point of use, never added to base stats.
function groundAt(cell) {
  const level = LEVELS[state.level];
  const tile = level.tiles[cell.y][cell.x];
  if (tile === '|' || tile === '-') return '桥面';
  return level.ground[state.terrain[cell.y][cell.x]];
}
// Columns follow tileTypes: open, cover, high ground, low ground. Positive armor absorbs damage.
const bonus = (power, armor, range = 0) => ({ power, armor, range });
const neutral = bonus(0, 0);
const modifiers = {
  vanguard: [neutral, bonus(2, 4), bonus(5, 2), bonus(-3, -3)],
  support: [neutral, bonus(-4, 3, -1), bonus(6, 2, 1), bonus(-8, -3)],
  medic: [neutral, bonus(6, 2), bonus(2, -2), bonus(4, 5)],
  armor: [neutral, bonus(-4, 3), bonus(3, 7), bonus(-6, -5)],
  wing: [neutral, bonus(-3, -3), bonus(2, 1), bonus(6, 2)],
  rail: [neutral, bonus(-6, 2, -1), bonus(8, 3, 1), bonus(-9, -5)],
  scout: [neutral, bonus(1, 5), bonus(-2, -1), bonus(2, -2)],
  assault: [neutral, bonus(3, 2), bonus(2, 4), bonus(-2, -5)],
  heavy: [neutral, bonus(-4, 4), bonus(2, 8), bonus(-5, -6)],
  claw: [neutral, bonus(5, 2), bonus(-2, -3), bonus(-3, -2)],
  sniper: [neutral, bonus(-2, 3), bonus(4, 2), bonus(-4, -3)],
  siege: [neutral, bonus(-4, 3), bonus(4, 5), bonus(-5, -7)],
  saucer: [neutral, neutral, neutral, neutral],
};
function effect(unit, cell = unit) {
  return modifiers[unit.className][state.terrain[cell.y][cell.x]];
}
function rangeOf(unit, cell = unit) {
  const jammed = unit.team === 'blue' && state.activeEvent?.id === 'interference';
  return Math.max(1, unit.range + effect(unit, cell).range - Number(jammed));
}
function campaignBuff(key) {
  return state.campaign.modifiers[key] || 0;
}
function attackPower(unit, cell = unit) {
  return (
    unit.damage +
    effect(unit, cell).power +
    (unit.rallyUntil >= state.turn ? 14 : 0) +
    (unit.team === 'red' ? campaignBuff('attack') + (state.airdropBuffs.attack || 0) : state.airdropBuffs.enemyDamage || 0)
  );
}
function defenseOf(unit, cell = unit) {
  const status = (unit.shieldTurn === state.turn ? 12 : 0) - (unit.brokenUntil > state.turn ? 16 : 0);
  // 黑匣子情报让守卫军提前布防，抵消我方固有的 2 点防御惩罚。
  const blackbox = unit.team === 'red' && state.campaign.modifiers.bridgeBlackbox ? 2 : 0;
  return (
    (unit.defense || 0) +
    effect(unit, cell).armor +
    status +
    blackbox +
    (unit.team === 'red'
      ? campaignBuff('defense') + (state.airdropBuffs.defense || 0)
      : state.airdropBuffs.enemyArmor || 0) -
    (unit.team === 'red' ? 2 : 0)
  );
}
function isolated(unit, cell = unit) {
  return !state.units.some(
    (other) => other.team === 'red' && other.id !== unit.id && distance(other, cell) <= 2,
  );
}
function huntBonus(attacker, target, to = target) {
  return attacker.hunt && isolated(target, to) ? attacker.hunt : 0;
}
function damageFrom(attacker, target, from = attacker, to = target) {
  return Math.max(
    1,
    attackPower(attacker, from) +
      huntBonus(attacker, target, to) -
      defenseOf(target, to) -
      (attacker.team === 'blue' ? campaignBuff('enemyDamage') : 0),
  );
}
function signed(n) {
  return n > 0 ? '+' + n : n < 0 ? '−' + Math.abs(n) : '0';
}
function describeGround(unit, cell) {
  const { armor, power, range } = effect(unit, cell);
  const effects = [];
  if (power) effects.push('攻' + signed(power));
  if (armor) effects.push('防' + signed(armor));
  if (range) effects.push('射程' + signed(range));
  return groundAt(cell) + ' · ' + (effects.join(' ') || '攻防无修正');
}
let inspectedCell = null;
function clearInspection() {
  if (!inspectedCell) return;
  inspectedCell = null;
  if (tactics[state.mode]) byId('aimText').textContent = tacticPrompt(state.mode);
  byId('mapCoords').textContent = '查看地形：悬停或长按地格';
  drawMap();
}
function preview(cell) {
  const occupant = unitAt(cell),
    unit = occupant || selectedUnit();
  if (!unit) {
    byId('mapCoords').textContent = sector(cell) + ' ' + groundAt(cell);
    return;
  }
  const active = selectedUnit();
  if (state.gameOver || replay || strike) return;
  if (inspectedCell && !distance(cell, inspectedCell)) return;
  inspectedCell = cell;
  if (tactics[state.mode]) {
    drawMap();
    if (tacticTarget(active, state.mode, occupant)) {
      const hits = tacticPlan(active, state.mode, occupant);
      const total = hits.reduce((sum, hit) => sum + hit.amount, 0);
      const damageByUnit = new Map();
      for (const hit of hits)
        damageByUnit.set(hit.unit, (damageByUnit.get(hit.unit) ?? 0) + hit.amount);
      const kills = [...damageByUnit].filter(([unit, dmg]) => dmg >= unit.hp).length;
      byId('aimText').textContent =
        `${tactics[state.mode].name} · 影响 ${damageByUnit.size} 队` +
        (total ? ` · 共 −${total}` : ` · ${hits[0].label}`) +
        (kills ? ` · 击退 ${kills} 队` : '');
      byId('mapCoords').textContent = tacticSummary(hits);
      return;
    }
    byId('aimText').textContent = tacticPrompt(state.mode);
  }
  if (state.mode === 'move' && !state.flightPreview) drawMap();
  let info = occupant
    ? occupant.name + ' · 攻击 ' + attackPower(unit)
    : '机动 ×' + Number((1 / stepCost(unit, cell)).toFixed(2)) + ' · 精力 −' + moveCost(unit, cell);
  if (occupant?.team === 'blue' && state.mode === 'attack' && active && canAttack(active)) {
    const loss = strikeAmount(active, occupant);
    info =
      distance(active, occupant) <= rangeOf(active)
        ? `预计扣血 ${loss} · ${occupant.hp === loss ? '可击退' : '剩余 ' + (occupant.hp - loss)}`
        : '超出射程';
  } else if (occupant?.team === 'red' && active.healing && state.mode === 'attack' && canAttack(active)) {
    info =
      distance(active, occupant) > rangeOf(active)
        ? '超出治疗范围'
        : occupant.hp === occupant.maxHp
          ? '完整度已满'
          : `预计治疗 +${strikeAmount(active, occupant)}`;
  } else if (occupant) {
    info += ' · 射程 ' + rangeOf(unit);
    if (occupant.team === 'blue') info += ` · 猎杀 +${occupant.hunt}`;
  } else if (unit.team === 'red' && isolated(unit, cell)) info += ' · 落单';
  if (onCollapse(cell)) info = `塌陷 · 回合末 −${collapseCost(unit)} 血 · ${info}`;
  byId('mapCoords').textContent = sector(cell) + ' ' + describeGround(unit, cell) + ' · ' + info;
}

let legacySideOps = new URLSearchParams(location.search).has('legacySideOps');
let levelStartCampaign = null;
const state = {
  campaign: { rewards: [], modifiers: {} },
  sideMission: null,
  get gameOver() {
    return this.outcome !== null;
  },
};
function sideOpsRewardTactics() {
  const ids = new Set();
  for (const rewardId of state.campaign.rewards) {
    const op = SideOps.CHAPTER_OPS.find((o) => o.rewardId === rewardId);
    for (const id of op?.reward?.tactics ?? []) ids.add(id);
  }
  return [...ids];
}

const unitAt = (cell) => state.units.find((u) => u.x === cell.x && u.y === cell.y);
const sector = ({ x, y }) => String.fromCharCode(65 + x) + (y + 1);
const seed = new URLSearchParams(location.search).get('seed');
const aliens = {
  侦察体: { className: 'scout', maxHp: 85, range: 2, move: 3, damage: 18, defense: 8, hunt: 23, moveCost: 1, attackCost: 2 },
  突击体: { className: 'assault', maxHp: 90, range: 2, move: 2, damage: 24, defense: 8, hunt: 24, moveCost: 2, attackCost: 2 },
  重装体: { className: 'heavy', maxHp: 165, range: 1, move: 1, damage: 32, defense: 16, hunt: 34, moveCost: 2, attackCost: 2 },
  裂爪体: { className: 'claw', maxHp: 85, range: 1, move: 4, damage: 36, defense: 8, hunt: 24, moveCost: 2, attackCost: 2 },
  狙击体: { className: 'sniper', maxHp: 106, range: 4, move: 2, damage: 26, defense: 8, hunt: 21, moveCost: 2, attackCost: 3 },
  攻城体: { className: 'siege', maxHp: 145, range: 3, move: 1, damage: 40, defense: 12, hunt: 24, moveCost: 2, attackCost: 2 },
  飞碟: { className: 'saucer', maxHp: 75, range: 2, move: 7, damage: 26, defense: 6, hunt: 17, moveCost: 1, attackCost: 3 },
};
function addAlien(name, [x, y]) {
  const spec = aliens[name];
  state.units.push({
    ...spec,
    name,
    team: 'blue',
    x,
    y,
    hp: spec.maxHp,
    ammo: 3,
    maxAmmo: 3,
    energy: 6,
    maxEnergy: 6,
  });
  state.requiredKills++;
}
// Side-mission rewards can call back into the game to place a reinforcement.
// The template keeps the same unit model; only the explicit overrides change.
function spawnSupport(spec, currentState, reserved = null) {
  const spot =
    openCell([spec.y, ...(spec.fallbackRows ?? [])], reserved) ?? openCell([], reserved);
  if (!spot) return null;
  const template = initialUnits[spec.template];
  const unit = {
    ...template,
    ...spec.overrides,
    id: spec.id,
    name: spec.name,
    team: 'red',
    x: spot.x,
    y: spot.y,
    tactics: [...new Set([...(spec.tactics ?? template.tactics ?? []), 'salvo'])],
    hp: (spec.overrides?.maxHp ?? template.maxHp),
    acted: false,
    movedThisTurn: false,
  };
  unit.maxHp = unit.hp;
  unit.ammo = unit.maxAmmo;
  unit.energy = unit.maxEnergy;
  unit.fatigue = 0;
  for (const [key, target] of [
    ['maxHp', 'hp'],
    ['maxEnergy', 'energy'],
    ['maxAmmo', 'ammo'],
  ]) {
    const bonus = campaignBuff(key);
    if (bonus) {
      unit[key] += bonus;
      unit[target] = unit[key];
    }
  }
  currentState.units.push(unit);
  return unit;
}
window.spawnSupport = spawnSupport;
const commands = byId('unitCommands');
let commandsTimer = 0;
let commandsShown = true;
function showCommands() {
  commandsShown = true;
  clearTimeout(commandsTimer);
  commands.classList.remove('commands-out');
  if (commands.hidden) {
    commands.hidden = false;
    commands.classList.remove('commands-in');
    void commands.offsetWidth;
    commands.classList.add('commands-in');
    commandsTimer = setTimeout(() => commands.classList.remove('commands-in'), 240);
  }
}
function hideCommands() {
  inspectedCell = null;
  commandsShown = false;
  clearTimeout(commandsTimer);
  const menu = byId('tacticMenu');
  if (!menu.hidden) {
    menu.hidden = true;
    drawMap();
  }
  byId('tacticButton').setAttribute('aria-expanded', 'false');
  byId('aimBar').hidden = true;
  if (tactics[state.mode]) state.mode = 'select';
  if (commands.hidden) return;
  commands.classList.remove('commands-in');
  commands.classList.add('commands-out');
  commandsTimer = setTimeout(() => {
    if (commandsShown) return;
    commands.hidden = true;
    commands.classList.remove('commands-out');
  }, 190);
}
byId('hideCommands').onclick = hideCommands;
function startLevel(level) {
  if (byId('ending').open) byId('ending').close();
  state.outcome = null;
  endReplay();
  levelStartCampaign = JSON.parse(JSON.stringify(state.campaign));
  mapWrap.append(chapterBrief);
  hideCommands();
  if (strike) clearStrike();
  window.battleFx?.clear();
  radio.score('defense');
  radio.announce('brief' + (level + 1), level);
  const base = seed === null ? crypto.getRandomValues(new Uint32Array(1))[0] : Number(seed);
  const map = LEVELS[level];
  state.airdrop = null;
  state.airdropCooldown = 0;
  state.airdropBuffs = {};
  cancelAnimationFrame(airdropFrame);
  Object.assign(state, {
    level,
    beacon: map.beacon,
    terrain: map.tiles.map((row) => Array.from(row, (tile) => tileTypes[tile])),
    turn: 1,
    readyTurn: {},
    selected: 'vanguard',
    mode: 'move',
    controlled: false,
    beaconReached: false,
    kills: 0,
    requiredKills: 0,
    outcome: null,
    fallen: [],
    activeEvent: null,
    hazard: null,
    collapseHit: null,
    enemyActions: [],
    flightPreview: null,
    eventSeed: (base + level * 997) >>> 0,
    events: [...map.events],
    logs: [],
    units: map.allies.map(([x, y], i) => ({
      ...initialUnits[i],
      tactics: [...(initialUnits[i].tactics ?? [])],
      hp: initialUnits[i].maxHp,
      x,
      y,
    })),
    sideMission: SideOps.create(level, { campaign: !legacySideOps }),
  });
  state.units.forEach((unit) => {
    unit.tactics ??= [];
    if (unit.team !== 'red') return;
    if (!unit.tactics.includes('salvo')) unit.tactics.push('salvo');
    for (const [key, target] of [
      ['maxHp', 'hp'],
      ['maxEnergy', 'energy'],
      ['maxAmmo', 'ammo'],
    ]) {
      const bonus = campaignBuff(key);
      if (bonus) {
        unit[key] += bonus;
        unit[target] = unit[key];
      }
    }
    for (const id of ['mark', 'mend', 'overwatch', 'battery', 'lock']) {
      if (sideOpsRewardTactics().includes(id) && !unit.tactics.includes(id)) unit.tactics.push(id);
    }
  });
  const enemySpawns = new Set(map.enemies.map(([x, y]) => `${x},${y}`));
  // One baseline reinforcement each chapter keeps a no-side-op run playable.
  spawnSupport({
    id: 'militia-scout', template: 0, name: '民兵侦察组',
    x: 2, y: 7, fallbackRows: [6, 7],
    overrides: { damage: 28, maxHp: 90, move: 4 },
    tactics: ['rush', 'mark'],
  }, state, enemySpawns);
  for (const spec of (state.campaign?.activeSupport ?? []).slice(0, SideOps.SUPPORT_CAPS[level] ?? 0))
    spawnSupport(spec, state, enemySpawns);
  state.orders = ordersPerTurn();
  map.enemyTypes.forEach((type, i) => addAlien(type, map.enemies[i]));
  cancelGesture();
  if (reliefLevel !== level) {
    relief = buildRelief(map);
    reliefLevel = level;
  }
  // Inlined data URL keeps the canvas untainted so its frame can be mirrored
  // into a DOM image on WebViews that do not composite canvas content.
  const artName = map.art.split('/').pop().replace(/\.svg$/, '.png');
  backdrop.src = window.MAP_ART?.[artName] ?? map.art;
  byId('mapScale').textContent = `${map.tiles.length} × ${map.tiles.length}`;
  byId('navigation').hidden = map.tiles.length <= 8;
  canvas.classList.toggle('scrollable', map.tiles.length > 8);
  camera.spanY = Math.min(MIN_PORTRAIT_ROWS, map.tiles.length);
  canvasMirror.style.transform = '';
  focusCell(selectedUnit());
  byId('mapTitle').textContent = map.field;
  byId('mapRegion').textContent = map.region;
  const capture = map.mission === 'capture';
  const defending = map.mission === 'defend';
  byId('mapTarget').textContent = capture
    ? '夺回 ' + sector(map.beacon) + ' 信标'
    : defending
      ? '防守'
      : '决战';
  byId('locateBeacon').hidden = !capture;
  byId('beaconGoal').hidden = !capture;
  byId('chapter').textContent = '第 ' + (level + 1) + ' 章 · ' + map.name;
  byId('story').textContent = map.brief;
  byId('briefSaveButton').textContent = '保存关卡';
  chapterBrief.hidden = false;
  clearTimeout(commandsTimer);
  commandsShown = false;
  commands.hidden = true;
  commands.classList.remove('commands-in', 'commands-out');
  byId('briefDismiss').focus({ preventScroll: true });
  canvas.setAttribute('aria-label', map.field + '战术地图，' + byId('mapTarget').textContent);
  log(map.name + '：' + byId('mapTarget').textContent);
  SideOps.checkTrigger(state, 'start');
  const opening = defending ? enemyTurn() : null;
  if (state.gameOver) return;
  selectUnit(selectedUnit());
  if (opening) {
    playEnemyActions(opening);
    radio.say('attackFirst', 2);
    setReadout(
      '外星入侵军先攻 · ' + opening.moved + ' 队推进',
      level === 2
        ? '飞碟能越过部队，一回合飞 7 格。点飞碟查看飞行范围。'
        : '蓝色虚线标出敌军来路。',
    );
    drawMap();
  }
}
function nextLevel() {
  if (state.outcome === 'victory' && state.level + 1 < LEVELS.length) {
    saveProgress();
    startLevel(state.level + 1);
    saveProgress();
  }
}
function selectedUnit() {
  return state.units.find((unit) => unit.id === state.selected);
}
function redUnits() {
  return state.units.filter((unit) => unit.team === 'red');
}
function enemyUnits() {
  return state.units.filter((unit) => unit.team === 'blue');
}
function distance(a, b) {
  return Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
}
// Highlighted tactic tiles use the same distance and axis rules as tacticTarget,
// so touch input can arm a target from the orange range overlay without mismatch.
function tacticInRange(unit, id, cell) {
  const spec = tactics[id];
  if (!unit || !cell || !spec || distance(unit, cell) > spec.range) return false;
  if (spec.group === '增益') return Boolean(unitAt(cell));
  if (id === 'pierce') return (unit.x === cell.x || unit.y === cell.y) && Boolean(unitAt(cell));
  return Boolean(unitAt(cell));
}
function log(message) {
  state.logs.unshift({ message });
  if (state.logs.length > 30) state.logs.length = 30;
}
function setReadout(title, text) {
  byId('readoutTitle').textContent = title;
  byId('readoutText').textContent = text;
}
function resizeCanvas() {
  const rect = canvas.getBoundingClientRect();
  const dpr = window.devicePixelRatio || 1;
  const w = Math.max(1, Math.round(rect.width * dpr));
  const h = Math.max(1, Math.round(rect.height * dpr));
  if (canvas.width !== w || canvas.height !== h) {
    canvas.width = w;
    canvas.height = h;
  }
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  camera.spanY = viewSpans().sy;
  drawMap();
}

const camera = { x: 0, y: 0, span: 8, spanY: 8 };
window.battleCamera = camera;

const wideScreen = matchMedia('(min-width: 1080px)');
const portraitLayout = matchMedia('(max-width: 600px) and (orientation: portrait)');
// Cells stay square. Portrait fills the tall viewport with the whole map.
function portraitRows() {
  return state.terrain.length;
}
// Square cells are sized to fill the viewport height; portrait width sets the
// minimum rows needed to fit all columns on screen.
function maxPortraitSpan() {
  const rect = canvas.getBoundingClientRect();
  return rect.height
    ? Math.max(3, Math.min(state.terrain.length, Math.ceil((rect.height * state.terrain[0].length) / rect.width)))
    : state.terrain.length;
}
const MIN_PORTRAIT_ROWS = 8;
function minPortraitSpan() {
  return Math.min(maxPortraitSpan(), MIN_PORTRAIT_ROWS);
}
function viewSpans() {
  const edge = state.terrain.length;
  if (!portraitLayout.matches) return { sx: camera.span, sy: camera.span };
  const rect = canvas.getBoundingClientRect();
  const rows = Math.max(2, Math.min(edge, camera.spanY));
  const size = rect.height / rows;
  const sx = rect.width ? Math.max(2, Math.min(edge, Math.round(rect.width / size))) : edge;
  return { sx, sy: rows };
}
function normalSpan() {
  if (portraitLayout.matches) {
    const rect = canvas.getBoundingClientRect();
    const edge = state.terrain.length;
    // Cell size is height/spanY, so the visible columns are width/cell.
    return Math.max(3, Math.min(edge, Math.round((rect.width * camera.spanY) / rect.height)));
  }
  return Math.min(state.terrain.length, wideScreen.matches ? 12 : 8);
}
function onViewChange() {
  document.body.classList.toggle('portrait-layout', portraitLayout.matches);
  endReplay();
  resizeCanvas();
}
wideScreen.onchange = onViewChange;
portraitLayout.onchange = onViewChange;
let relief, reliefLevel;
const backdrop = new Image();
backdrop.onload = drawMap;
function panTo(x, y) {
  const { sx, sy } = viewSpans();
  camera.spanY = sy;
  camera.x = Math.max(0, Math.min(state.terrain.length - sx, x));
  // Zoomed out the map is shorter than the viewport; pin it to the top so the
  // extra space stays below the board instead of blanking the top HUD area.
  camera.y = Math.max(0, Math.min(state.terrain.length - sy, y));
}
function focusCell(cell, span = normalSpan()) {
  camera.span = span;
  const { sx, sy } = viewSpans();
  const offsetX = Math.floor((sx - 1) / 2);
  const offsetY = Math.floor((sy - 1) / 2);
  const targetY = portraitLayout.matches
    ? Math.max(0, Math.min(state.terrain.length - sy, cell.y - offsetY))
    : cell.y - offsetY;
  panTo(cell.x - offsetX, targetY);
  syncSideMissionMarkers();
  drawMap();
}
function syncZoomButtons() {
  const zoomedOut = portraitLayout.matches
    ? camera.spanY >= maxPortraitSpan()
    : camera.span === state.terrain.length;
  byId('zoomIn').disabled = portraitLayout.matches || camera.span === 4;
  byId('zoomOut').disabled = zoomedOut;
  byId('overview').textContent = zoomedOut ? '局部' : '全图';
}
function cellSize() {
  const rect = canvas.getBoundingClientRect();
  if (portraitLayout.matches && camera.spanY) return rect.height / camera.spanY;
  return rect.width / camera.span;
}
function cellAt(event) {
  const rect = canvas.getBoundingClientRect();
  const size = cellSize();
  const x = Math.floor(camera.x + (event.clientX - rect.left) / size);
  const y = Math.floor(camera.y + (event.clientY - rect.top) / size);
  if (x >= 0 && x < state.terrain.length && y >= 0 && y < state.terrain.length) return { x, y };
}
function tileCenter(x, y, size) {
  return { x: (x + 0.5) * size, y: (y + 0.5) * size };
}
function drawTopdownDepth(size) {
  const edge = state.terrain.length;
  ctx.save();
  ctx.lineJoin = 'round';
  for (let y = 0; y < edge; y++) {
    for (let x = 0; x < edge; x++) {
      const kind = state.terrain[y][x];
      if (!kind) continue;
      const left = x * size + 1,
        top = y * size + 1,
        right = (x + 1) * size - 1,
        bottom = (y + 1) * size - 1;
      const rise = kind === 2 ? Math.max(2, size * 0.045) : kind === 1 ? Math.max(1, size * 0.025) : 0;
      if (rise) {
        ctx.fillStyle = kind === 2 ? 'rgba(18, 25, 43, .16)' : 'rgba(12, 30, 42, .10)';
        ctx.beginPath();
        ctx.moveTo(left + rise, top + rise);
        ctx.lineTo(right + rise, top + rise);
        ctx.lineTo(right + rise, bottom + rise);
        ctx.lineTo(left + rise, bottom + rise);
        ctx.closePath();
        ctx.fill();
      }
      ctx.strokeStyle = kind === 2 ? 'rgba(230, 244, 232, .34)' : 'rgba(184, 228, 225, .18)';
      ctx.lineWidth = Math.max(1, size * 0.012);
      ctx.beginPath();
      ctx.moveTo(left, bottom);
      ctx.lineTo(right, bottom);
      ctx.lineTo(right, top);
      ctx.stroke();
      ctx.strokeStyle = kind === 2 ? 'rgba(9, 18, 34, .48)' : 'rgba(9, 18, 34, .24)';
      ctx.beginPath();
      ctx.moveTo(left, bottom);
      ctx.lineTo(right, bottom);
      ctx.lineTo(right, top);
      ctx.stroke();
    }
  }
  ctx.restore();
}
function drawMiniMap() {
  if (!missionHud.open || !state.terrain.length) return;
  const size = mini.canvas.width;
  const step = size / state.terrain.length;
  mini.fillStyle = '#132b3c';
  mini.fillRect(0, 0, size, size);
  if (backdrop.naturalWidth) mini.drawImage(backdrop, 0, 0, size, size);
  mini.drawImage(relief, 0, 0, size, size);
  mini.fillStyle = 'rgba(3, 15, 28, 0.32)';
  mini.fillRect(0, 0, size, size);
  if (LEVELS[state.level].mission === 'capture') {
    mini.strokeStyle = '#ffda74';
    mini.lineWidth = 4;
    mini.strokeRect(state.beacon.x * step + 2, state.beacon.y * step + 2, step - 4, step - 4);
  }
  for (const u of replay ? replay.actors : state.units) {
    if (!u.hp) continue;
    mini.beginPath();
    mini.arc((u.x + 0.5) * step, (u.y + 0.5) * step, step * 0.31, 0, Math.PI * 2);
    mini.fillStyle = u.team === 'red' ? '#ff5269' : '#53baff';
    mini.fill();
    mini.lineWidth = 3;
    mini.strokeStyle = u.id === state.selected ? '#fff' : '#071522';
    mini.stroke();
  }
  mini.strokeStyle = '#4fae9f';
  mini.lineWidth = 2;
  const { sx, sy } = viewSpans();
  mini.strokeRect(camera.x * step + 2, camera.y * step + 2, sx * step - 4, sy * step - 4);
}
function drawMap(forceMirror = false) {
  const size = cellSize(),
    edge = state.terrain.length;
  const { sx, sy } = viewSpans();
  syncZoomButtons();
  syncSideMissionMarkers();
  drawMiniMap();
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.save();
  ctx.translate(-camera.x * size, -camera.y * size);
  if (backdrop.naturalWidth) ctx.drawImage(backdrop, 0, 0, size * edge, size * edge);
  ctx.drawImage(relief, 0, 0, size * edge, size * edge);
  drawTopdownDepth(size);

  if (LEVELS[state.level].mission === 'capture') drawBeacon(size);
  const unit = selectedUnit();
  const menu = byId('tacticMenu');
  if (!menu.hidden) {
    const id = menu.dataset.preview;
    if (tactics[id]) drawRange(unit, tactics[id].range, id);
  } else if (state.flightPreview) {
    drawRange(state.flightPreview, state.flightPreview.move, 'flight');
  } else if (!replay && !strike && !state.gameOver && !unit.acted) {
    if (state.mode === 'move' && !unit.movedThisTurn && unit.energy >= unit.moveCost)
      drawRange(unit, mobility(unit), 'move');
    if ((state.mode === 'attack' || (state.mode === 'select' && unit.movedThisTurn)) && canAttack(unit)) {
      drawRange(unit, rangeOf(unit), 'attack');
    }
    if (tactics[state.mode] && unit.energy >= tactics[state.mode].cost)
      drawRange(unit, tactics[state.mode].range, state.mode);
  }
  if (state.hazard) drawHazard(size);
  if (state.airdrop) drawAirdrops(size);
  if (replay) drawReplay(size);
  else {
    drawEnemyActions(size);
    for (const unit of state.units) drawUnit(unit, size);
    if (tactics[state.mode]) drawTacticTargets(unit, state.mode, size, inspectedCell);
    else {
      if (state.activeEvent && !strike) drawEventMarkers(state.activeEvent, size);
      if (menu.hidden && state.mode === 'attack' && !state.flightPreview && canAttack(unit)) {
        for (const target of state.units) {
          if (distance(unit, target) > rangeOf(unit)) continue;
          const healing = target.team === unit.team;
          if (healing && (!unit.healing || target.hp === target.maxHp)) continue;
          const amount = strikeAmount(unit, target);
          const lethal = !healing && amount === target.hp;
          drawForecast(
            target,
            size,
            (healing ? '+' : '−') + amount + (lethal ? ' 击退' : ''),
            healing ? '#89ffc3' : lethal ? '#ff9ba4' : '#ffdd88',
          );
        }
      }
    }
    if (strike) drawStrike(size);
  }
  ctx.restore();
  drawCoordinateLabels(size);
  window.battleFx?.refresh();
  mirrorFrame(forceMirror);
}

// Replay a private snapshot. Skipping or pausing must never apply damage twice.
let replay = null;
function endReplay() {
  if (!replay) return;
  cancelAnimationFrame(replay.frame);
  if (portraitLayout.matches) {
    mirrorLowRes = false;
    drawMap(true);
  }
  radio.endEnemyVoice();
  Object.assign(camera, replay.view);
  replay = null;
  byId('replayBar').hidden = true;
  byId('replayBar').classList.remove('replay-collapsed');
  byId('squadHud').hidden = state.gameOver;
  byId('squadHud').prepend(turnChip);
  turnChip.classList.remove('replaying');
  turnChip.setAttribute('aria-expanded', String(!squadCollapsed));
  if (state.outcome === 'defeat') {
    finishBattle('defeat');
    renderAll();
    return;
  }
  radio.score('defense');
  byId('phaseLabel').textContent = '我方回合';
  if (!strike && selectedUnit()) showCommands();
  drawMap();
  showCollapseHit();
}
byId('skipReplay').onclick = () => (strike ? finishStrike() : endReplay());
let replaySpeed = 1;
byId('replaySpeed').onclick = (event) => {
  replaySpeed = replaySpeed === 4 ? 1 : replaySpeed * 2;
  event.currentTarget.textContent = replaySpeed + '×';
  event.currentTarget.setAttribute('aria-label', `敌军回放速度，当前 ${replaySpeed} 倍`);
};
function playEnemyActions({ actions, actors }) {
  state.enemyActions = actions;
  if (!actions.length) return;
  replay = { actors, view: { ...camera }, index: 0 };
  if (portraitLayout.matches) mirrorLowRes = true;
  byId('squadHud').hidden = true;
  byId('replayBar').hidden = false;
  byId('replayBar').classList.add('replay-collapsed');
  mapWrap.append(turnChip);
  turnChip.classList.add('replaying');
  turnChip.setAttribute('aria-expanded', 'false');
  byId('phaseLabel').textContent = '敌军回合';
  radio.score('invasion');
  startEnemyAction();
}
function startEnemyAction() {
  const r = replay;
  const action = state.enemyActions[r.index];
  const { path, target, reload } = action;
  const actor = r.actors[action.actor];
  const end = path.at(-1);
  const steps = action.flying ? distance(path[0], end) : path.length - 1;
  const travel = steps ? Math.max(850, steps * (action.flying ? 265 : 390)) : 0;
  const arrival = 560 + travel;
  const shot = arrival + 600;
  const impact = shot + 450;
  const duration = Math.max(
    state.enemyActions.length === 1 ? 4100 : 0,
    target ? impact + 1150 : arrival + 1050,
  );
  const origin = { ...camera };
  const label = r.index + 1 + '/' + state.enemyActions.length + ' · ' + actor.name + ' · ';
  const status = byId('replayStatus');
  const victim = target && r.actors.find((u) => u.id === action.victim);
  let lastTime = performance.now(),
    elapsed = 0;
  Object.assign(r, { actor, action, victim, phase: '', hit: false, projectile: 0, fade: -1 });
  function frame(now) {
    elapsed += Math.min(80, Math.max(0, now - lastTime)) * replaySpeed;
    lastTime = now;
    const progress = travel ? Math.min(1, Math.max(0, (elapsed - 560) / travel)) : 1;
    if (travel) {
      const step = progress * (path.length - 1);
      const i = Math.min(path.length - 2, Math.floor(step));
      actor.x = path[i].x + (path[i + 1].x - path[i].x) * (step - i);
      actor.y = path[i].y + (path[i + 1].y - path[i].y) * (step - i);
    }
    const pan = Math.min(1, elapsed / 480);
    const ease = pan * pan * (3 - 2 * pan);
    const aim = target ? Math.min(1, Math.max(0, (elapsed - arrival + 150) / 500)) : 0;
    const x = actor.x + (target ? ((target.x - actor.x) * aim) / 2 : 0);
    const y = actor.y + (target ? ((target.y - actor.y) * aim) / 2 : 0);
    const centerX = portraitLayout.matches ? (viewSpans().sx - 1) / 2 : (camera.span - 1) / 2;
    const targetY = portraitLayout.matches
      ? -Math.floor((viewSpans().sy - state.terrain.length) / 2)
      : y - (camera.span - 1) / 2;
    panTo(
      origin.x + (x - centerX - origin.x) * ease,
      origin.y + (targetY - origin.y) * ease,
    );
    let phase = action.frozen ? '冰封' : reload ? '待命' : '就位';
    if (progress < 1) phase = elapsed < 560 ? '准备移动' : '推进';
    else if (target) {
      r.projectile = Math.max(0, Math.min(1, (elapsed - shot) / 450));
      if (elapsed >= impact) r.fade = Math.min(1, (elapsed - impact) / 800);
      phase = elapsed < shot ? '瞄准' : elapsed < impact ? '开火' : '命中';
    }
    if (phase !== r.phase) {
      r.phase = phase;
      status.textContent = label + phase;
      if (phase === '推进') {
        radio.unitCue(actor, 'move', action.flying ? 'saucer' : 'foot');
        window.battleFx?.move(path);
      }
      if (phase === '待命') radio.unitCue(actor, 'recover', 'reload');
      if (phase === '开火') {
        radio.unitCue(actor, 'attack', 'enemy');
        if (target) window.battleFx?.shot(actor, target, 'damage');
      }
      if (phase === '命中') {
        r.hit = true;
        victim.hp -= action.damage;
        status.textContent = label + victim.name + ' −' + action.damage + (victim.hp ? '' : ' 阵亡');
        window.battleFx?.impact(victim, 'damage', action.damage, !victim.hp);
        if (!victim.hp) radio.cue('loss', 'lost', 3);
        else radio.sound('blast');
      }
    }
    drawMap();
    if (elapsed < duration) r.frame = requestAnimationFrame(frame);
    else if (++r.index < state.enemyActions.length) startEnemyAction();
    else endReplay();
  }
  frame(lastTime);
}
function drawReplay(size) {
  const { actor, actors, action, projectile, phase, hit } = replay;
  const { path, target } = action;
  const from = tileCenter(actor.x, actor.y, size);
  ctx.save();
  ctx.strokeStyle = '#9cdfff';
  ctx.lineWidth = Math.max(2, size * 0.045);
  ctx.setLineDash([size * 0.12, size * 0.07]);
  ctx.beginPath();
  for (const point of path) ctx.lineTo((point.x + 0.5) * size, (point.y + 0.5) * size);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.beginPath();
  ctx.arc(from.x, from.y, size * 0.47, 0, 2 * Math.PI);
  ctx.stroke();
  for (const unit of actors) if (unit !== actor && unit.hp) drawUnit(unit, size);
  drawUnit(actor, size);
  if (target && ['瞄准', '开火', '命中'].includes(phase)) {
    const to = tileCenter(target.x, target.y, size);
    if (phase === '瞄准') {
      ctx.strokeStyle = '#ffad71';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(from.x, from.y);
      ctx.lineTo(to.x, to.y);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(to.x, to.y, size * 0.39, 0, Math.PI * 2);
      ctx.stroke();
    } else {
      drawWeaponFx(ctx, size, from, to, actor.className, projectile, replay.fade, !replay.victim.hp);
    }
  }
  ctx.restore();
}
function drawEnemyActions(size) {
  ctx.save();
  ctx.lineWidth = Math.max(2, size * 0.05);
  ctx.lineJoin = 'round';
  for (const { path, target } of state.enemyActions) {
    const start = tileCenter(path[0].x, path[0].y, size);
    ctx.strokeStyle = '#96dcff';
    ctx.setLineDash([size * 0.11, size * 0.07]);
    ctx.beginPath();
    ctx.moveTo(start.x, start.y);
    for (let i = 1; i < path.length; i++) {
      const next = tileCenter(path[i].x, path[i].y, size);
      ctx.lineTo(next.x, next.y);
    }
    ctx.stroke();
    if (!target) continue;
    const end = path[path.length - 1];
    ctx.strokeStyle = '#ffac78';
    ctx.setLineDash([]);
    ctx.beginPath();
    ctx.moveTo((end.x + 0.5) * size, (end.y + 0.5) * size);
    ctx.lineTo((target.x + 0.5) * size, (target.y + 0.5) * size);
    ctx.stroke();
  }
  ctx.restore();
}

// A shared vector stamp identifies each event on the field and in the briefing.
const signals = {
  supply: ['#76ffc1', 'M3 6H21V20H3Z M12 9V17 M8 13H16 M7 3H17'],
  scout: ['#77cfff', 'M2 6L12 12L22 6 M2 13L12 19L22 13'],
  surge: ['#d59aff', 'M3 3L12 9L21 3L18 15L12 21L6 15Z M9 13H15'],
  relief: ['#ff9083', 'M2 6L12 3L22 6L19 16L12 22L5 16Z M12 8V16 M8 12H16'],
  terrain: ['#ff9857', 'M2 4H10L7 11L14 9L10 21 M16 4H22L19 12L22 20H16 M2 10L5 17L3 20'],
  storm: ['#ffda68', 'M12 2L4 14H11L9 22L21 9H14L17 2Z'],
  interference: [
    '#83edff',
    'M6 3Q-2 11 6 20 M18 3Q26 11 18 20 M10 7Q6 11 10 16 M14 7Q18 11 14 16 M3 21L21 3',
  ],
  airdrop: ['#ffd166', 'M12 2L4 8V16L12 22L20 16V8Z M4 8L12 14L20 8 M12 14V22'],
};
function drawEventMarkers(event, size) {
  const [color, symbol] = signals[event.id ?? 'airdrop'];
  const mark = new Path2D(symbol);
  ctx.save();
  ctx.lineCap = ctx.lineJoin = 'round';
  for (const cell of event.sites) {
    const { x, y } = tileCenter(cell.x, cell.y, size);
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(size, size);
    ctx.strokeStyle = color;
    ctx.lineWidth = 0.024;
    ctx.beginPath();
    ctx.ellipse(0.035, 0.2, 0.48, 0.23, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = 'rgba(8, 16, 29, .42)';
    ctx.beginPath();
    ctx.ellipse(0.04, 0.175, 0.38, 0.15, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.translate(0.14, -0.48);
    ctx.scale(0.014, 0.014);
    ctx.save();
    ctx.translate(1.2, 2.2);
    ctx.fillStyle = '#020b18d9';
    ctx.beginPath();
    ctx.roundRect(-2, -2, 28, 28, 5);
    ctx.fill();
    ctx.restore();
    ctx.fillStyle = '#0a192ced';
    ctx.beginPath();
    ctx.roundRect(-2, -2, 28, 28, 5);
    ctx.fill();
    ctx.stroke();
    ctx.lineWidth = 2.3;
    ctx.stroke(mark);
    ctx.strokeStyle = '#ffffffaa';
    ctx.lineWidth = 0.9;
    ctx.translate(-0.7, -0.7);
    ctx.stroke(mark);
    ctx.restore();
  }
  ctx.restore();
}
// Airdrop pods descend on a beacon beam, then pulse until either side claims them.
function drawAirdrops(size) {
  const now = performance.now();
  for (const drop of state.airdrop ? [state.airdrop] : []) {
    const { x, y } = tileCenter(drop.x, drop.y, size);
    const elapsed = now - drop.started;
    const fall = Math.min(1, Math.max(0, elapsed / 1100));
    const ease = 1 - Math.pow(1 - fall, 3);
    const beam = 0.25 + 0.25 * Math.sin(now / 260);
    const pulse = (now / 900) % 1;
    ctx.save();
    ctx.translate(x, y);
    const beamGrad = ctx.createLinearGradient(0, -size * 3.4, 0, size * 0.42);
    beamGrad.addColorStop(0, 'rgba(255, 209, 102, 0)');
    beamGrad.addColorStop(0.55, `rgba(255, 209, 102, ${beam * 0.42})`);
    beamGrad.addColorStop(1, 'rgba(255, 231, 168, 0.72)');
    ctx.fillStyle = beamGrad;
    ctx.beginPath();
    ctx.moveTo(-size * 0.24, -size * 3.4);
    ctx.lineTo(size * 0.24, -size * 3.4);
    ctx.lineTo(size * 0.44, size * 0.36);
    ctx.lineTo(-size * 0.44, size * 0.36);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = `rgba(255, 226, 150, ${0.7 - pulse * 0.6})`;
    ctx.lineWidth = Math.max(1.5, size * 0.045);
    ctx.beginPath();
    ctx.ellipse(0, size * 0.22, size * (0.3 + pulse * 0.42), size * (0.14 + pulse * 0.2), 0, 0, Math.PI * 2);
    ctx.stroke();
    const dropY = -size * 2.7 * (1 - ease);
    ctx.save();
    ctx.translate(0, dropY);
    const s = size * 0.3;
    ctx.fillStyle = '#ffd166';
    ctx.strokeStyle = '#4a2b08';
    ctx.lineWidth = Math.max(1.5, size * 0.035);
    ctx.beginPath();
    ctx.roundRect(-s, -s * 0.85, s * 2, s * 1.7, s * 0.28);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#5c3609';
    ctx.fillRect(-s * 0.14, -s * 0.85, s * 0.28, s * 1.7);
    ctx.fillRect(-s, -s * 0.14, s * 2, s * 0.28);
    ctx.strokeStyle = 'rgba(255, 246, 214, 0.9)';
    ctx.lineWidth = Math.max(1, size * 0.02);
    ctx.beginPath();
    ctx.moveTo(-s * 0.7, -s * 0.85 - size * 0.45);
    ctx.lineTo(-s * 0.7, -s * 0.85);
    ctx.moveTo(s * 0.7, -s * 0.85 - size * 0.45);
    ctx.lineTo(s * 0.7, -s * 0.85);
    ctx.stroke();
    ctx.restore();
    if (fall >= 1) {
      ctx.font = `bold ${Math.max(10, size * 0.18)}px sans-serif`;
      ctx.textAlign = 'center';
      ctx.lineWidth = Math.max(2, size * 0.05);
      ctx.strokeStyle = '#0a192c';
      ctx.fillStyle = '#ffe8a3';
      ctx.strokeText('空投', 0, size * 0.55);
      ctx.fillText('空投', 0, size * 0.55);
    }
    ctx.restore();
  }
}
const fault = new Path2D('M-42 -19L-22 -34L-1 -25L18 -39L43 -12L31 3L42 24L14 32L-5 19L-28 34L-41 11L-32 1Z');
function drawHazard(size) {
  const { x, y } = tileCenter(state.hazard.x, state.hazard.y, size);
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(size / 100, size / 100);
  ctx.fillStyle = '#0a0d1e';
  ctx.fill(fault);
  ctx.strokeStyle = '#ff772f';
  ctx.lineWidth = 3;
  ctx.stroke(fault);
  ctx.strokeStyle = '#ffd294';
  ctx.stroke(new Path2D('M-48 -47L-16 -21L-25 -6L0 7L-12 20L-4 46 M0 7L20 0L34 -31L48 -39'));
  ctx.strokeStyle = '#ff8548';
  ctx.setLineDash([10, 5]);
  ctx.strokeRect(-47, -47, 94, 94);
  ctx.restore();
  ctx.save();
  ctx.fillStyle = '#441a0d';
  ctx.fillRect(x - size * 0.46, y - size * 0.46, size * 0.6, size * 0.24);
  ctx.fillStyle = '#ffe0a2';
  ctx.font = `bold ${Math.max(8, size * 0.19)}px sans-serif`;
  ctx.textAlign = 'center';
  ctx.fillText('−30%', x - size * 0.16, y - size * 0.27, size * 0.58);
  ctx.restore();
}
function drawCoordinateLabels(size) {
  ctx.save();
  ctx.fillStyle = '#efffff';
  ctx.shadowColor = '#061527';
  ctx.shadowBlur = 3;
  ctx.font = 'bold ' + Math.max(9, Math.min(13, size * 0.18)) + 'px sans-serif';
  ctx.textAlign = 'center';
  // Drawn after restore(), so these are viewport coordinates: subtract the
  // camera offset once. Drawing inside the translated space double-shifted the
  // labels and pushed G/H off screen when the map was panned right.
  const edge = state.terrain.length;
  for (let i = 0; i < edge; i++) {
    ctx.fillText(String.fromCharCode(65 + i), (i - camera.x + 0.5) * size, 12);
    ctx.fillText(String(i + 1), 9, (i - camera.y + 0.56) * size);
  }
  ctx.restore();
}
function drawBeacon(size) {
  const center = tileCenter(state.beacon.x, state.beacon.y, size);
  ctx.strokeStyle = state.controlled ? '#79dc9b' : '#f5be69';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(center.x, center.y, size * 0.28, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = state.controlled ? 'rgba(121,220,155,.16)' : 'rgba(245,190,105,.13)';
  ctx.beginPath();
  ctx.arc(center.x, center.y, size * 0.43, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = state.controlled ? '#79dc9b' : '#f5be69';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(center.x, center.y + size * 0.24);
  ctx.lineTo(center.x, center.y - size * 0.25);
  ctx.lineTo(center.x + size * 0.19, center.y - size * 0.15);
  ctx.lineTo(center.x, center.y - size * 0.05);
  ctx.stroke();
  ctx.fillStyle = state.controlled ? '#79dc9b' : '#f5be69';
  ctx.font = `${Math.max(8, size * 0.105)}px sans-serif`;
  ctx.textAlign = 'center';
}

function onCollapse(cell) {
  return state.hazard && distance(cell, state.hazard) === 0;
}
function collapseCost(unit) {
  return Math.round(unit.maxHp * 0.3);
}
function moveCost(unit, cell) {
  return unit.moveCost + Number(Boolean(onCollapse(cell)));
}
const mechanized = new Set(['armor', 'rail', 'heavy', 'siege']);
const roads = new Set(['街道', '桥面', '浮桥', '公路', '甲板', '透明栈道']);
const rough = new Set([
  '沙地',
  '沙丘',
  '草地',
  '草滩',
  '灌丛',
  '密林',
  '芦苇荡',
  '碎石带',
  '雪松林',
  '林间空地',
  '月壤',
  '冰原',
]);
const difficult = new Set([
  '河道',
  '山地',
  '溪流',
  '岩丘',
  '浅滩',
  '岩台',
  '流沙',
  '冰峰',
  '冰隙',
  '热裂隙',
  '玄武岩台',
  '环形山',
  '坑底',
]);
function airborne(unit) {
  return unit.className === 'saucer' || unit.className === 'wing';
}
function terrainCost(unit, ground) {
  if (airborne(unit)) return 1;
  if (mechanized.has(unit.className)) {
    if (roads.has(ground)) return 0.5;
    if (rough.has(ground)) return 2;
    if (difficult.has(ground)) return 4;
  }
  if (['vanguard', 'claw', 'assault'].includes(unit.className) && difficult.has(ground)) return 1.5;
  return 1;
}
function stepCost(unit, cell) {
  return terrainCost(unit, groundAt(cell));
}
// Dijkstra in half-point buckets. An expensive first crossing can be funded by prior turns at rest.
function* routes(unit, limit = Infinity) {
  const side = state.terrain.length;
  const flying = airborne(unit);
  const occupied = new Set(state.units.map((u) => u.y * side + u.x));
  const start = unit.y * side + unit.x;
  const buckets = [[{ x: unit.x, y: unit.y, steps: 0, parent: null }]];
  const seen = new Set([start]);
  for (let i = 0; i < buckets.length && i <= limit * 2; i++) {
    if (!buckets[i]) continue;
    for (const cell of buckets[i]) {
      if (!i || !occupied.has(cell.y * side + cell.x)) yield cell;
      for (const [dx, dy] of directions) {
        const x = cell.x + dx,
          y = cell.y + dy,
          key = y * side + x;
        if (x < 0 || y < 0 || x >= side || y >= side || seen.has(key) || (!flying && occupied.has(key)))
          continue;
      const next = { x, y };
      const cost = stepCost(unit, next) + Number(Boolean(onCollapse(next)));
      const steps =
        cell.steps +
        (i === 0 && cost > unit.move ? Math.max(unit.move, cost - (unit.savedMove || 0)) : cost);
        // Every incoming edge to a tile has identical cost, except the discounted first step.
        seen.add(key);
        if (steps <= limit) (buckets[steps * 2] ??= []).push({ ...next, steps, parent: cell });
      }
    }
  }
}
function regrouping() {
  return (
    LEVELS[state.level].mission === 'capture' &&
    !state.controlled &&
    !state.gameOver &&
    state.kills === state.requiredKills &&
    !pendingWave()
  );
}
function mobility(unit) {
  return unit.team === 'red' && regrouping() ? Math.min(6, unit.move + 3) : unit.move;
}
function moveOptions(unit) {
  const options = new Map();
  for (const cell of routes(unit, mobility(unit))) {
    if (cell.steps && moveCost(unit, cell) <= unit.energy)
      options.set(cell.y * state.terrain.length + cell.x, cell);
  }
  return options;
}
function bankMovement(unit) {
  if (mechanized.has(unit.className))
    unit.savedMove = Math.min(4 - unit.move, (unit.savedMove || 0) + unit.move);
}
function drawRange(unit, range, mode) {
  const size = cellSize(),
    attack = mode === 'attack';
  const tactic = mode !== 'move' && mode !== 'attack' && mode !== 'flight';
  const flight = mode === 'flight';
  const options = mode === 'move' ? moveOptions(unit) : null;
  ctx.fillStyle = flight ? 'rgba(58,145,255,.3)' : attack ? 'rgba(255,59,80,.34)' : 'rgba(67,233,204,.18)';
  ctx.strokeStyle = flight ? '#85beff' : attack ? '#ff6675' : '#61decd';
  ctx.lineWidth = attack ? 2 : 1;
  for (let y = 0; y < state.terrain.length; y++)
    for (let x = 0; x < state.terrain.length; x++) {
      const cell = { x, y };
      if (flight) {
        if (distance(unit, cell) > range || unitAt(cell)) continue;
      } else if (attack) {
        const gap = distance(unit, cell);
        if (gap > range || (gap === 0 && !unit.healing)) continue;
      } else if (tactic) {
        if (!tacticInRange(unit, mode, cell)) continue;
        ctx.fillStyle = 'rgba(255, 139, 24, .35)';
        ctx.strokeStyle = '#ffab42';
        ctx.lineWidth = 2;
        ctx.fillRect(x * size + 2, y * size + 2, size - 4, size - 4);
        ctx.strokeRect(x * size + 3, y * size + 3, size - 6, size - 6);
        continue;
      }
      if (options && !options.has(y * state.terrain.length + x)) continue;
      if (attack && unit.healing) {
        const ally = unitAt(cell);
        if (ally?.team === unit.team) {
          if (ally.hp < ally.maxHp) {
            ctx.save();
            ctx.translate(x * size, y * size);
            ctx.fillStyle = 'rgba(44,222,126,.42)';
            ctx.fillRect(2, 2, size - 4, size - 4);
            ctx.strokeStyle = '#70ffac';
            ctx.strokeRect(3, 3, size - 6, size - 6);
            ctx.fillStyle = '#baffce';
            ctx.fillRect(size * 0.7, size * 0.16, size * 0.24, size * 0.08);
            ctx.fillRect(size * 0.78, size * 0.08, size * 0.08, size * 0.24);
            ctx.restore();
          }
          continue;
        }
      }
      ctx.fillRect(x * size + 2, y * size + 2, size - 4, size - 4);
      ctx.strokeRect(x * size + 3, y * size + 3, size - 6, size - 6);
      if (mode === 'move' && state.terrain[y][x]) {
        const { armor, power, range } = effect(unit, cell);
        const good = (armor || power || range) > 0;
        if (!armor && !power && !range) continue;
        ctx.save();
        ctx.fillStyle = good ? '#afffbd' : '#ffd197';
        ctx.font = 'bold ' + Math.max(14, size * 0.24) + 'px sans-serif';
        ctx.textAlign = 'right';
        ctx.fillText(good ? '+' : '−', (x + 1) * size - 6, y * size + Math.max(17, size * 0.25));
        ctx.restore();
      }
    }
  if (options && inspectedCell) {
    const route = options.get(inspectedCell.y * state.terrain.length + inspectedCell.x);
    if (!route) return;
    ctx.save();
    ctx.beginPath();
    for (let step = route; step; step = step.parent) {
      ctx.lineTo((step.x + 0.5) * size, (step.y + 0.5) * size);
    }
    ctx.lineJoin = ctx.lineCap = 'round';
    ctx.lineWidth = Math.max(4, size * 0.09);
    ctx.strokeStyle = '#092b39';
    ctx.stroke();
    ctx.lineWidth *= 0.5;
    ctx.strokeStyle = '#a0fff1';
    ctx.stroke();
    ctx.lineWidth = 2;
    ctx.strokeRect(route.x * size + 3, route.y * size + 3, size - 6, size - 6);
    ctx.restore();
  }
}
function drawForecast(target, size, label, color) {
  const { x, y } = tileCenter(target.x, target.y, size);
  const height = Math.max(14, size * 0.25);
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `bold ${Math.max(11, size * 0.18)}px sans-serif`;
  const width = Math.min(size * 0.96, ctx.measureText(label).width + 10);
  const top = y - size * 0.48;
  ctx.fillStyle = '#071421';
  ctx.beginPath();
  ctx.roundRect(x - width / 2, top, width, height, 4);
  ctx.fill();
  ctx.fillStyle = color;
  ctx.fillText(label, x, top + height / 2, width - 4);
  ctx.restore();
}
const portraits = {};
for (const unit of [...initialUnits, ...Object.values(aliens)]) {
  portraits[unit.className] = makeMiniature(unit.className);
}
// Contact shadows anchor the figures. A hovering piece has a smaller, detached shadow.
function drawBase(unit) {
  const flying = airborne(unit);
  ctx.save();
  ctx.translate(flying ? 0.11 : 0.065, 0.19);
  ctx.scale(flying ? 0.39 : 0.49, flying ? 0.15 : 0.205);
  const shade = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
  shade.addColorStop(0, '#020a19e6');
  shade.addColorStop(0.64, '#020a1980');
  shade.addColorStop(1, '#020a1900');
  ctx.fillStyle = shade;
  ctx.fillRect(-1, -1, 2, 2);
  ctx.restore();
  ctx.beginPath();
  ctx.ellipse(0.035, 0.215, 0.4, 0.145, 0, 0, 2 * Math.PI);
  ctx.fillStyle = '#030b18b8';
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(0, 0.18, 0.38, 0.136, 0, 0, 2 * Math.PI);
  ctx.fillStyle = '#0a1625d9';
  ctx.fill();
  ctx.lineWidth = 0.026;
  ctx.strokeStyle = unit.team === 'red' ? '#ff7664' : '#68dfff';
  ctx.stroke();
  ctx.lineWidth = 0.012;
  ctx.strokeStyle = unit.team === 'red' ? '#ffd0a4' : '#c5fbff';
  ctx.beginPath();
  ctx.ellipse(-0.06, 0.145, 0.25, 0.07, 0, Math.PI * 1.05, Math.PI * 1.85);
  ctx.stroke();
}
function drawUnit(unit, size) {
  const p = tileCenter(unit.x, unit.y, size);
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.scale(size, size);
  if (unit.id === state.selected) {
    ctx.strokeStyle = '#fff';
    ctx.lineWidth = 0.033;
    ctx.stroke(
      new Path2D('M-.43 -.23 V-.43 H-.23 M.23 -.43 H.43 V-.23 M.43 .23 V.43 H.23 M-.23 .43 H-.43 V.23'),
    );
  }
  drawBase(unit);
  ctx.save();
  if (onCollapse(unit)) {
    ctx.strokeStyle = '#ff954d';
    ctx.lineWidth = 0.035;
    ctx.strokeRect(-0.44, -0.44, 0.88, 0.88);
  }
  if (unit.acted && strike?.attacker !== unit) ctx.globalAlpha = 0.69;
  if (replay && unit.team === 'red') {
    ctx.globalAlpha = 0.56;
    ctx.filter = 'saturate(0.58) brightness(0.76)';
  }
  if (replay?.actor === unit && replay.phase === '推进') {
    const lift = Math.sin((unit.x + unit.y) * Math.PI);
    ctx.translate(0, -0.043 * Math.abs(lift));
    ctx.rotate(lift * 0.055);
  }
  const shooter = strike?.attacker ?? replay?.actor;
  if (shooter === unit && (strike || replay.phase === '开火')) {
    const dest = strike ? strike.target : replay.action.target;
    const t = strike ? strike.elapsed / strike.weapon.flight : replay.projectile;
    const kick = 0.074 * Math.sin(Math.min(1, t * 3) * Math.PI);
    const angle = Math.atan2(unit.y - dest.y, unit.x - dest.x);
    if (strike?.kind !== 'heal' && !strike?.tactic)
      ctx.translate(kick * Math.cos(angle), kick * Math.sin(angle));
  }
  const victim = strike?.hit ? strike.target : replay?.hit ? replay.victim : null;
  if (unit === victim && strike?.kind !== 'heal' && !strike?.tactic) {
    const age = strike ? (strike.elapsed - strike.weapon.flight) / 560 : replay.fade;
    ctx.rotate(0.14 * Math.sin(age * 28) * (1 - age) ** 4);
  }
  ctx.drawImage(portraits[unit.className], -0.418, airborne(unit) ? -0.533 : -0.475, 0.836, 0.836);
  ctx.filter = 'none';
  ctx.restore();
  ctx.globalAlpha = 1;
  ctx.fillStyle = '#061622';
  ctx.fillRect(-0.31, 0.303, 0.62, unit.team === 'red' ? 0.126 : 0.07);
  ctx.fillStyle = unit.hp > unit.maxHp / 2 ? '#82e6aa' : '#ffc45b';
  ctx.fillRect(-0.29, 0.315, (0.58 * unit.hp) / unit.maxHp, 0.044);
  const status = tacticStatus(unit);
  if (status) {
    ctx.fillStyle = '#0c1d34';
    ctx.fillRect(-0.41, -0.44, 0.82, 0.21);
    ctx.fillStyle = unit.team === 'red' ? '#89ffe0' : '#ffd59b';
    ctx.font = 'bold .16px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(status, 0, -0.28, 0.8);
  }
  ctx.fillStyle = '#c19aff';
  if (unit.team === 'red')
    for (let i = 0; i < unit.energy; i++)
      ctx.fillRect(-0.29 + (i * 0.58) / unit.maxEnergy, 0.375, 0.52 / unit.maxEnergy, 0.04);
  ctx.restore();
}

function canAttack(unit) {
  return !state.gameOver && !unit.acted && unit.energy >= unit.attackCost && unit.ammo > 0;
}
function canMove(unit) {
  return (
    !state.gameOver &&
    !unit.acted &&
    !unit.movedThisTurn &&
    unit.energy >= unit.moveCost &&
    moveOptions(unit).size > 0
  );
}
function canRecover(unit) {
  return (
    !state.gameOver &&
    !unit.acted &&
    (unit.ammo < unit.maxAmmo ||
      unit.fatigue > 0 ||
      unit.morale < 100 ||
      (mechanized.has(unit.className) && !unit.movedThisTurn && (unit.savedMove || 0) < 4 - unit.move))
  );
}
function hasAction(unit) {
  if (unit.team !== 'red' || unit.acted || state.gameOver) return false;
  if (SideOps.canExplore(state, unit)) return true;
  // Resting after movement is optional; it must not keep a finished turn open.
  if (!unit.movedThisTurn && (canRecover(unit) || canMove(unit))) return true;
  if (hasTactic(unit)) return true;
  if (!canAttack(unit)) return false;
  const range = rangeOf(unit);
  return state.units.some(
    (target) =>
      distance(unit, target) <= range &&
      (target.team !== unit.team || (unit.healing && target.hp < target.maxHp)),
  );
}
function finishAction() {
  checkOutcome();
  if (!state.gameOver && !state.units.some(hasAction)) return endTurn(true);
  renderAll();
}
function renderUnit() {
  inspectedCell = null;
  const u = selectedUnit();
  byId('selectedPanel').hidden = !u;
  byId('locateUnit').disabled = !u;
  byId('moveButton').disabled = !canMove(u);
  byId('attackButton').disabled = !canAttack(u);
  byId('recoverButton').disabled = !canRecover(u);
  const exploreButton = byId('exploreButton');
  if (exploreButton) exploreButton.disabled = !SideOps.canExplore(state, u);
  byId('endTurnButton').disabled = state.gameOver;
  byId('tacticButton').disabled = state.gameOver || u.acted;
  byId('tacticButton').querySelector('b').textContent = '策略';
  for (const mode of ['move', 'attack'])
    byId(mode + 'Button').setAttribute('aria-pressed', state.mode === mode);
  if (!u) {
    byId('ground').textContent = '我方全军覆没';
    byId('mapCoords').textContent = '查看最后战况';
    return;
  }
  const avatar = byId('unitAvatar').getContext('2d');
  avatar.clearRect(0, 0, 180, 180);
  avatar.drawImage(portraits[u.className], 0, 0, 180, 180);
  byId('unitName').textContent = u.name;
  byId('detailMove').textContent = mobility(u);
  byId('detailRange').textContent = `${rangeOf(u)} 格`;
  byId('detailAttack').textContent = attackPower(u);
  byId('detailDefense').textContent = signed(defenseOf(u));
  byId('unitRole').textContent = u.role + (isolated(u) ? ' · 落单，易遭猎杀' : ' · 两格内协防');
  if (onCollapse(u)) byId('unitRole').textContent += ` · 塌陷 −${collapseCost(u)}/回合`;
  if (tacticStatus(u)) byId('unitRole').textContent += ' · ' + tacticStatus(u);
  byId('attackButton').querySelector('b').textContent = u.healing ? '攻 / 疗' : '攻击';
  byId('unitAbility').textContent = u.ability;
  byId('unitTrait').textContent = u.trait;
  byId('ground').textContent = sector(u) + ' ' + describeGround(u, u);
  byId('mapCoords').textContent = '查看地形：悬停或长按地格';
  byId('unitStatus').textContent = u.acted ? '已行动' : u.movedThisTurn ? '已移动' : '可行动';
  for (const [stat, max] of Object.entries({
    hp: u.maxHp,
    ammo: u.maxAmmo,
    morale: 100,
    fatigue: 100,
    energy: u.maxEnergy,
  })) {
    byId(stat + 'Value').textContent =
      u[stat] + (stat === 'fatigue' ? '%' : stat === 'morale' ? '' : ' / ' + max);
    byId(stat + 'Meter').style.width = (u[stat] / max) * 100 + '%';
  }
  byId('cost').textContent = u.moveCost + ' / ' + u.attackCost;
}
function renderRoster() {
  const list = byId('rosterList'),
    units = redUnits();
  const ready = units.filter(hasAction);
  byId('rosterCount').textContent = units.length ? `可行动 ${ready.length} / ${units.length}` : '无幸存部队';
  byId('nextUnit').disabled = !ready.some((unit) => unit.id !== state.selected);
  const losses = byId('losses');
  losses.hidden = !state.fallen.length;
  losses.textContent = state.fallen.length ? '本章阵亡：' + state.fallen.map((u) => u.name).join('、') : '';
  list.replaceChildren();
  for (const u of units) {
    const item = document.createElement('button');
    item.className = 'roster-item' + (u.id === state.selected ? ' active' : '');
    const spent = !ready.includes(u);
    const danger = onCollapse(u) ? '塌陷' : isolated(u) ? '落单' : '';
    item.classList.toggle('spent', spent);
    item.classList.toggle('exposed', Boolean(danger));
    item.classList.toggle('wounded', u.hp <= u.maxHp * 0.35);
    item.innerHTML = `
      <canvas width="180" height="180" class="roster-portrait"></canvas>
      <span class="roster-copy"><b>${u.name}</b><span class="meter"><i style="width:${(100 * u.hp) / u.maxHp}%"></i></span></span>
      <span class="roster-state">${spent ? '已行动' : danger || (u.movedThisTurn ? '已移动' : '可行动')}</span>`.trim();
    item.title = u.name + ' · 完整度 ' + u.hp + '/' + u.maxHp + ' · 精力 ' + u.energy + '/' + u.maxEnergy;
    item.setAttribute('aria-pressed', u.id === state.selected);
    item.firstElementChild.getContext('2d').drawImage(portraits[u.className], 0, 0, 180, 180);
    item.disabled = state.gameOver;
    item.onclick = () => commandUnit(u);
    list.appendChild(item);
  }
}
function commandUnit(unit) {
  selectUnit(unit);
  showCommands();
  radio.unitCue(unit, 'select', 'select');
  const firstAction = [byId('moveButton'), byId('attackButton'), byId('tacticButton'), byId('recoverButton')].find(
    (button) => !button.disabled,
  );
  firstAction?.focus({ preventScroll: true });
}
byId('nextUnit').onclick = () => {
  if (strike) return;
  const units = redUnits();
  const current = units.indexOf(selectedUnit());
  for (let offset = 1; offset < units.length; offset++) {
    const unit = units[(current + offset) % units.length];
    if (hasAction(unit)) return commandUnit(unit);
  }
};
function renderLog() {
  byId('logList').innerHTML = state.logs
    .map((entry) => `<span class="log-entry">● <b>${entry.message}</b></span>`)
    .join('');
}
let displayedEvent = null;
let eventTimer;
function renderEvent() {
  byId('locateEvent').hidden = !state.activeEvent?.cell;
  if (displayedEvent === state.activeEvent) return;
  displayedEvent = state.activeEvent;
  clearTimeout(eventTimer);
  const banner = byId('eventBanner');
  if (!state.activeEvent) {
    banner.hidden = true;
    return;
  }
  banner.hidden = false;
  const { id, title, body } = state.activeEvent;
  const [color] = signals[id];
  banner.style.setProperty('--signal', color);
  const iconName = id === 'supply' ? 'reward' : id === 'terrain' ? 'wreck' : 'search';
  banner.innerHTML = `${iconSvg(iconName, { animated: true, label: title })}<div><b>${title}</b><small>${body}</small></div>`;
  banner.setAttribute('data-event', id);
  eventTimer = setTimeout(() => {
    banner.hidden = true;
  }, 3000);
}
function renderSideMission() {
  const panel = byId('sideMissionPanel');
  const markers = byId('sideMissionMarkers');
  const mission = state.sideMission;
  if (!panel || !markers) return;
  markers.replaceChildren();
  if (!mission) {
    panel.hidden = true;
    return;
  }
  const isOp = mission.kind === 'op';
  panel.hidden = false;
  const progress = SideOps.progress(state);
  const suffix =
    mission.status === 'complete' ? ' · 已完成' : mission.status === 'failed' ? ' · 已失联' : '';
  byId('sideMissionTitle').textContent = mission.title + suffix;
  byId('sideMissionProgress').textContent = progress.text;
  byId('sideMissionStatus').textContent =
    mission.status === 'hidden'
      ? isOp
        ? `副本待触发：${mission.triggerText}`
        : '探索待触发：抵达地图上的残骸并探索'
      : mission.status === 'active'
        ? isOp
          ? '副本进行中 · 完成全部阶段获战役支援'
          : mission.deadlineTurn == null
            ? '无时限 · 探索即得支援'
            : `限时至第 ${mission.deadlineTurn} 回合`
        : mission.status === 'complete'
          ? '战役奖励已获得'
          : '不影响主线';
  if (isOp) {
    if (mission.status !== 'complete') {
      const step = mission.steps[mission.step];
      if (step && !step.kind) {
        const marker = document.createElement('span');
        marker.className =
          'side-mission-marker side-mission-marker--wreck' +
          (mission.status === 'hidden' ? ' side-mission-marker--undiscovered' : '');
        marker.dataset.x = step.x;
        marker.dataset.y = step.y;
        marker.title = mission.status === 'hidden' ? `副本目标 · ${mission.triggerText}` : step.label;
        marker.innerHTML = iconSvg(mission.status === 'hidden' ? 'search' : 'flag', {
          animated: mission.status === 'active',
        });
        markers.append(marker);
      }
    }
  } else {
    const visible = mission.points.filter((point) => !mission.searched.includes(point.id));
    for (const point of visible) {
      const marker = document.createElement('span');
      marker.className =
        'side-mission-marker side-mission-marker--wreck' +
        (mission.status === 'hidden' ? ' side-mission-marker--undiscovered' : '');
      marker.dataset.x = point.x;
      marker.dataset.y = point.y;
      marker.title = mission.status === 'hidden' ? '可探索地点' : point.label;
      marker.innerHTML = iconSvg('search', { animated: mission.status === 'active' });
      markers.append(marker);
    }
  }
  if (
    mission.status === 'active' &&
    mission.extract &&
    mission.extractionPoint &&
    mission.searched.length === mission.points.length &&
    !mission.extraction
  ) {
    const marker = document.createElement('span');
    marker.className = 'side-mission-marker side-mission-marker--extraction';
    marker.dataset.x = mission.extractionPoint.x;
    marker.dataset.y = mission.extractionPoint.y;
    marker.innerHTML = iconSvg('flag', { animated: true });
    markers.append(marker);
  }
  syncSideMissionMarkers();
}
function syncSideMissionMarkers() {
  const markers = byId('sideMissionMarkers');
  if (!markers || !state.sideMission) return;
  const { sx, sy } = viewSpans();
  for (const marker of markers.children) {
    const x = Number(marker.dataset.x);
    const y = Number(marker.dataset.y);
    marker.style.left = `${((x - camera.x + 0.5) / sx) * 100}%`;
    marker.style.top = `${((y - camera.y + 0.5) / sy) * 100}%`;
    marker.hidden = x < camera.x || y < camera.y || x >= camera.x + sx || y >= camera.y + sy;
  }
}
function renderAll() {
  const level = LEVELS[state.level];
  const defeated = state.outcome === 'defeat';
  const victoryLabel = level.mission === 'final' ? '地球获胜' : '任务完成';
  byId('phaseLabel').textContent = defeated ? '战败' : state.gameOver ? victoryLabel : '我方回合';
  byId('squadHud').hidden = Boolean(replay || state.gameOver);
  byId('turnLabel').textContent = `回合 ${String(state.turn).padStart(2, '0')}`;
  byId('levelName').textContent = level.name;
  const incoming = pendingWave();
  const enemyGoal = state.requiredKills + (incoming ? reinforcementTypes().length : 0);
  const cleared = state.kills === enemyGoal;
  byId('missionText').textContent = defeated
    ? '我方部队全部阵亡，未能完成任务。'
    : incoming
      ? '敌军即将空降，已计入目标。'
      : cleared
        ? regrouping()
          ? `急行军 · 赶往 ${sector(state.beacon)} 信标，机动 +3（上限 6）。`
          : '战区内的入侵军已全部击退。'
        : '击败战区内所有外星入侵军。';
  byId('enemyProgress').textContent = `${state.kills} / ${enemyGoal}`;
  syncBeaconControl();
  byId('objectiveProgress').textContent = state.controlled ? '1 / 1' : '0 / 1';
  byId('objectiveCheck').textContent = state.controlled ? '✓' : '○';
  byId('objectiveCheck').className = `objective-check ${state.controlled ? 'done' : ''}`;
  byId('enemyCheck').textContent = cleared ? '✓' : '○';
  byId('enemyCheck').className = `objective-check ${cleared ? 'done' : ''}`;
  renderSideMission();
  renderLog();
  renderUnit();
  renderRoster();
  renderEvent();
  resizeCanvas();
}

function selectUnit(unit) {
  endReplay();
  byId('aimBar').hidden = true;
  byId('tacticMenu').hidden = true;
  byId('tacticButton').setAttribute('aria-expanded', 'false');
  state.flightPreview = null;
  state.enemyActions = [];
  state.selected = unit.id;
  if (!unit.acted && !unit.movedThisTurn) return chooseMode('move');
  if (canAttack(unit)) return chooseMode('attack');
  state.mode = 'select';
  setReadout(
    unit.acted ? '已行动' : unit.ammo ? '精力不足' : '弹药不足',
    unit.acted ? '选择其他部队或结束回合。' : '可待命或换一支部队。',
  );
  renderAll();
}
function chooseMode(mode) {
  endReplay();
  state.flightPreview = null;
  state.enemyActions = [];
  const u = selectedUnit();
  state.mode = mode;
  if (mode === 'move')
    setReadout(
      u.name +
        (regrouping() ? ' · 急行军 ' : ' · 机动 ') +
        mobility(u) +
        (u.savedMove ? ' · 越障储备 ' + u.savedMove : ''),
      mechanized.has(u.className)
        ? '公路 ×2 · 草沙 ×½ · 河山 ×¼，待命蓄力越障。'
        : '点击青色地格移动，消耗 ' + u.moveCost + ' 点精力。',
    );
  else
    setReadout(
      u.healing ? '医疗兵 · 攻击或治疗' : '显示攻击范围',
      u.healing
        ? `点自己或相邻队友治疗，最多恢复 ${u.healing} 点。点敌军开火。`
        : '点击红色范围内的敌军，射程 ' + rangeOf(u) + ' 格，消耗 ' + u.attackCost + ' 点精力。',
    );
  renderAll();
}
function handleMap(cell) {
  if (state.gameOver) return;
  if (replay) return endReplay();
  state.enemyActions = [];
  const target = unitAt(cell),
    active = selectedUnit();
  if (tactics[state.mode]) return useTactic(active, state.mode, target);
  if (target?.team === 'red') {
    if (active.healing && state.mode === 'attack' && canAttack(active)) {
      return attack(active, target);
    }
    radio.unitCue(target, 'select', 'select');
    showCommands();
    return selectUnit(target);
  }
  hideCommands();
  if (state.flightPreview && (target === state.flightPreview || !target)) return selectUnit(active);
  if (state.flightPreview) {
    state.flightPreview = null;
    drawMap();
  }
  if (target) {
    if ((state.mode === 'attack' || (state.mode === 'select' && active.movedThisTurn)) && canAttack(active)) {
      return attack(active, target);
    }
    if (target.team === 'red' && hasAction(target)) return commandUnit(target);
    if (target.className === 'saucer') {
      state.flightPreview = target;
      radio.cue('saucer', 'saucer', 2);
      setReadout(
        `飞碟 · 完整度 ${target.hp}/${target.maxHp}`,
        `蓝格可停靠 · 移动 ${target.move} 格 · 射程 ${rangeOf(target)} 格 · 攻击 ${target.damage} · 猎杀 +${target.hunt}。`,
      );
      drawMap();
      return;
    }
    radio.cue('map', 'inspect');
    setReadout(
      target.name + ' · 完整度 ' + target.hp + '/' + target.maxHp,
      describeGround(target, target) +
        ' · 移动 ' +
        target.move +
        ' · 射程 ' +
        rangeOf(target) +
        ' · 攻击 ' +
        attackPower(target) +
        ` · 猎杀 +${target.hunt}（目标两格内无友军）。`,
    );
    return;
  }
  if (state.mode !== 'move') return;
  const route = moveOptions(active).get(cell.y * state.terrain.length + cell.x);
  if (!route) {
    setReadout(
      '无法移入 · ' + groundAt(cell),
      '该格机动 ×' +
        Number((1 / stepCost(active, cell)).toFixed(2)) +
        '。请选择青色地格。' +
        (mechanized.has(active.className) ? '原地待命可积累越障储备。' : ''),
    );
    return;
  }
  state.collapseHit = null;
  active.savedMove = 0;
  const cost = moveCost(active, cell);
  const movePath = [];
  for (let step = route; step; step = step.parent) movePath.push({ x: step.x, y: step.y });
  window.battleFx?.move(movePath.reverse());
  active.x = cell.x;
  active.y = cell.y;
  active.energy -= cost;
  active.movedThisTurn = true;
  collectAirdrop(active);
  if (state.sideMission) {
    const discovered = SideOps.enterCell(state, cell);
    if (discovered) log('发现可疑残骸：可执行探索。');
  }
  const movement =
    active.className === 'wing'
      ? 'fly'
      : ['armor', 'rail', 'support'].includes(active.className)
        ? 'track'
        : 'foot';
  radio.unitCue(active, 'move', movement);
  active.fatigue = Math.min(100, active.fatigue + 8);
  state.mode = 'select';
  showCommands();
  log(active.name + ' 抵达 ' + sector(cell) + '，精力 −' + cost + '。');
  if (!distance(cell, state.beacon)) {
    state.beaconReached = true;
    if (LEVELS[state.level].mission === 'capture' && !state.controlled) {
      state.controlled = true;
      radio.cue('beacon', 'beacon', 3);
      log('已控制 ' + sector(state.beacon) + ' 信标。');
      SideOps.checkTrigger(state, 'beacon');
      SideOps.onEvent(state, 'beacon');
    } else if (LEVELS[state.level].mission === 'defend') {
      SideOps.checkTrigger(state, 'beacon');
      SideOps.onEvent(state, 'beacon');
    }
  }
  setReadout(
    onCollapse(active)
      ? `塌陷！回合末损失 ${collapseCost(active)} 血`
      : '移动完成 · 剩余精力 ' + active.energy,
    canAttack(active)
      ? active.healing
        ? '红格可攻击。点「攻 / 疗」后，点绿色受伤单位治疗。'
        : '点击红色范围内的敌军开火。'
      : (active.ammo ? '精力不足' : '弹药不足') + '，可待命。',
  );
  finishAction();
}
function exploreSideMission() {
  const unit = selectedUnit();
  const result = SideOps.explore(state, unit);
  if (!result) return;
  unit.acted = true;
  state.mode = 'select';
  radio.unitCue(unit, 'explore', 'inspect');
  if (result.ambush) {
    const cell = result.ambushCell;
    const spot = openCell([Math.max(0, cell.y - 1), cell.y, Math.min(state.terrain.length - 1, cell.y + 1)]);
    if (spot) addAlien('突击体', [spot.x, spot.y]);
    log('残骸搜索触发伏击。');
  } else if (result.complete) {
    const granted = result.granted ?? SideOps.reward(state, spawnSupport);
    log(
      granted
        ? `${state.sideMission.title} 已完成，获得战役支援与强化。`
        : `${state.sideMission.title} 已完成。`,
    );
  } else if (result.kind === 'search' && result.step != null) {
    log(
      `${result.point.label}：${state.sideMission.title} 进入第 ${result.step + 1} 阶段 · ` +
        state.sideMission.steps[result.step].hint,
    );
  } else log('已搜索 ' + result.point.label + '。');
  finishAction();
}
// Hold the turn until impact and its number have been shown. Skipping uses the same single hit.
const weapons = {
  vanguard: { sound: 'burst', color: '#ffd269', flight: 360 },
  support: { sound: 'mortar', color: '#ffab54', flight: 520 },
  medic: { sound: 'shot', color: '#fff2b0', flight: 280 },
  armor: { sound: 'cannon', color: '#ff8846', flight: 350 },
  wing: { sound: 'rockets', color: '#95eaff', flight: 430 },
  rail: { sound: 'rail', color: '#a1aaff', flight: 340 },
  heal: { sound: 'heal', color: '#65ffbf', flight: 280 },
};
let strike = null;
function strikeAmount(attacker, target) {
  return attacker.team === target.team
    ? Math.min(attacker.healing, target.maxHp - target.hp)
    : Math.min(target.hp, damageFrom(attacker, target));
}
function playStrike(attacker, target, healing, tactic = null) {
  const kind = tactic ? tactic.id : healing ? 'heal' : attacker.className;
  const weapon = tactic ? { sound: tactics[kind].sound, flight: 460 } : weapons[kind];
  const amount = tactic ? 0 : strikeAmount(attacker, target);
  const shot = { attacker, target, kind, weapon, amount, tactic, elapsed: 0, hit: false };
  strike = shot;
  if (portraitLayout.matches) mirrorLowRes = true;
  state.mode = 'select';
  renderUnit();
  renderRoster();
  byId('rosterList').inert = true;
  byId('navigation').inert = true;
  byId('mapZoom').inert = true;
  byId('nextUnit').disabled = true;
  hideCommands();
  byId('squadHud').prepend(byId('skipReplay'));
  const action = tactic ? tactics[kind].name : healing ? '救治' : '开火';
  radio.unitCue(
    attacker,
    tactic ? 'tactic' : healing ? 'heal' : 'attack',
    kind === 'heal' ? 'heal' : 'shot',
  );
  byId('replayStatus').textContent = `${attacker.name} · ${action} → ${target.name}`;
  const origins = tactic?.volleys ?? [attacker];
  if (
    origins.some(
      (u) => u.x < camera.x || u.y < camera.y || u.x >= camera.x + camera.span || u.y >= camera.y + camera.span,
    )
  ) {
    const mid = origins.reduce((acc, u) => ({ x: acc.x + u.x, y: acc.y + u.y }), { x: 0, y: 0 });
    panTo(
      Math.round((mid.x / origins.length + target.x + 1 - camera.span) / 2),
      Math.round((mid.y / origins.length + target.y + 1 - camera.span) / 2),
    );
  }
  radio.sound(weapon.sound);
  if (tactic?.volleys) {
    window.battleFx?.salvo(tactic.volleys, target, 'tactic');
    for (const shooter of tactic.volleys) radio.unitCue(shooter, 'attack', 'shot');
  } else {
    window.battleFx?.shot(attacker, target, tactic ? 'tactic' : healing ? 'heal' : 'damage');
  }
  let last = performance.now();
  function frame(now) {
    shot.elapsed += Math.min(80, Math.max(0, now - last));
    last = now;
    if (!shot.hit && shot.elapsed >= weapon.flight) applyStrike();
    if (shot.elapsed >= weapon.flight + 560) return finishStrike();
    drawMap();
    shot.frame = requestAnimationFrame(frame);
  }
  frame(last);
}
let airdropFrame = 0;
function animateAirdrop() {
  cancelAnimationFrame(airdropFrame);
  function tick() {
    if (!state.airdrop) return;
    drawMap();
    airdropFrame = requestAnimationFrame(tick);
  }
  airdropFrame = requestAnimationFrame(tick);
}
function clearStrike() {
  cancelAnimationFrame(strike.frame);
  strike = null;
  if (portraitLayout.matches) {
    mirrorLowRes = false;
    drawMap(true);
  }
  byId('rosterList').inert = false;
  byId('navigation').inert = false;
  byId('mapZoom').inert = false;
  byId('replayBar').append(byId('skipReplay'));
}
function finishStrike() {
  if (!strike.hit) applyStrike();
  clearStrike();
  finishAction();
}
function drawStrike(size) {
  const { attacker, target, kind, weapon, elapsed, amount, hit } = strike;
  const from = tileCenter(attacker.x, attacker.y, size);
  const to = tileCenter(target.x, target.y, size);
  const t = Math.min(1, elapsed / weapon.flight);
  const fade = hit ? Math.min(1, (elapsed - weapon.flight) / 560) : -1;
  if (strike.tactic) return drawTacticStrike(size, from, t, fade, strike.tactic);
  drawWeaponFx(ctx, size, from, to, kind, t, fade, !target.hp);
}
function attack(attacker, target) {
  const healing = target.team === attacker.team;
  if (distance(attacker, target) > rangeOf(attacker)) {
    radio.sound('error');
    if (healing) setReadout('超出治疗范围', '请靠近受伤队友，再点攻击。');
    else setReadout('目标超出射程', '选择红色攻击范围内的蓝方单位。');
    return;
  }
  if (healing && target.hp === target.maxHp) {
    radio.sound('error');
    setReadout(attacker === target ? '自身无需治疗' : '队友无需治疗', '完整度已满，未消耗精力或弹药。');
    return;
  }
  attacker.ammo -= 1;
  attacker.energy -= attacker.attackCost;
  attacker.acted = true;
  attacker.fatigue = Math.min(100, attacker.fatigue + 10);
  playStrike(attacker, target, healing);
}
function harmEnemy(target, amount, attacker = null) {
  target.hp = Math.max(0, target.hp - amount);
  if (target.hp > 0) return;
  state.units.splice(state.units.indexOf(target), 1);
  state.kills++;
  log(target.name + ' 已退出战场。');
  radio.killCue(attacker);
  SideOps.onEvent(state, 'kill');
}
function applyStrike() {
  const { attacker, target, amount, kind } = strike;
  strike.hit = true;
  if (strike.tactic) return applyTactic(strike);
  if (kind === 'heal') {
    target.hp += amount;
    window.battleFx?.impact(target, 'heal', amount);
    renderUnit();
    renderRoster();
    const action = attacker === target ? '自疗' : '治疗';
    const report = `${target.name} · ${action} +${amount}`;
    log(report);
    setReadout(report, `完整度 ${target.hp} / ${target.maxHp}。`);
    byId('replayStatus').textContent = report;
    return;
  }
  harmEnemy(target, amount, attacker);
  const destroyed = target.hp === 0;
  window.battleFx?.impact(target, 'damage', amount, destroyed);
  radio.sound(target.hp ? 'impact' : 'blast');
  byId('replayStatus').textContent = `${attacker.name} 命中 ${target.name} −${amount}`;
  log(`${attacker.name} 命中 ${target.name}，造成 ${amount} 点损伤。`);
  setReadout(
    target.name + (target.hp ? ' · 剩余完整度 ' + target.hp : ' 已被击退'),
    `实际扣血 ${amount} · 攻击 ${attackPower(attacker)} · 目标防御 ${signed(defenseOf(target))}`,
  );
}
const directions = [
  [0, 1],
  [-1, 0],
  [1, 0],
  [0, -1],
];

// Compare actual damage, follow-up fire and exposure from each legal firing tile.
function firingScore(enemy, cell, target, targets, focus) {
  const terrain = effect(enemy, cell);
  const damage = damageFrom(enemy, target, cell);
  const lethal = damage >= target.hp;
  const fragile = 1 - target.hp / target.maxHp;
  const ranged = enemy.range >= 3 || enemy.className === 'saucer';
  let danger = 0;
  for (const squad of targets) {
    if (!squad.ammo || (lethal && squad === target)) continue;
    const gap = distance(cell, squad) - rangeOf(squad);
    if (gap <= 0) danger += damageFrom(squad, enemy, squad, cell);
    else if (gap <= squad.move && squad.maxEnergy >= squad.attackCost + squad.moveCost)
      danger += damageFrom(squad, enemy, squad, cell) * 0.2;
  }
  const priority = target.healing ? 16 : target.className === 'rail' ? 11 : 0;
  const focusBonus = focus.has(target) ? 16 : 0;
  const exposed = danger >= enemy.hp ? 32 : 0;
  const hazardRisk = onCollapse(cell) ? (enemy.hp <= collapseCost(enemy) ? 500 : 80) : 0;
  const safety = terrain.armor * 2 - danger * (ranged ? 0.55 : 0.22) - exposed - hazardRisk;
  const spacing = ranged ? distance(cell, target) * 3 : 0;
  const beaconGuard =
    LEVELS[state.level].mission === 'capture' && distance(cell, state.beacon) === 0 ? 26 : 0;
  // Coordinate fire: stack damage on the squad most likely to fall this turn.
  const finishing = damage >= target.hp ? 60 : fragile * 45;
  return (
    (lethal ? 1000 : 0) +
    fragile * 40 +
    finishing +
    focusBonus +
    priority +
    damage * 2 +
    safety +
    spacing +
    beaconGuard -
    cell.steps * 0.6
  );
}

// Keep searching through the movement budget for a better shot. If none exists,
// follow the shortest open route to firing range, including detours around units.
function planPursuit(enemy, targets, focus, followUp) {
  const flying = airborne(enemy);
  let best,
    bestScore = -Infinity;
  const landings = [];
  for (const cell of routes(enemy)) {
    if (best && cell.steps > enemy.move) break;
    if (flying && cell.steps <= enemy.move) landings.push(cell);
    const range = rangeOf(enemy, cell);
    for (const target of targets) {
      if (distance(cell, target) > range) continue;
      let score = firingScore(enemy, cell, target, targets, focus);
      if (followUp && cell.steps <= enemy.move) {
        const left = target.hp - damageFrom(enemy, target, cell);
        if (left > 0 && left <= followUp.get(target)) score += 80;
      }
      if (score > bestScore) {
        bestScore = score;
        best = { cell, target };
      }
    }
  }
  if (!best) return;
  const { target, cell } = best;
  let end = cell;
  while (end.steps > enemy.move) end = end.parent;
  if (end.parent && onCollapse(end) && distance(end, target) > rangeOf(enemy, end) && enemy.hp <= collapseCost(enemy))
    end = end.parent;
  if (flying && end.steps && unitAt(end)) {
    end = landings.reduce((a, b) => (distance(a, target) <= distance(b, target) ? a : b));
  }
  if (!end.steps && distance(enemy, target) > rangeOf(enemy, end)) return;
  const path = [];
  for (let p = end; p; p = p.parent) if (!flying || p === end || !p.parent) path.push({ x: p.x, y: p.y });
  return { path: path.reverse(), target, mobility: end.steps };
}

// Estimate the best legal shot each not-yet-activated ship can contribute.
// Replan actual attacks after every move: paths and isolation can change after a kill.
function potentialFire(enemy, targets) {
  const shots = new Map();
  if (!enemy.ammo) return shots;
  for (const cell of routes(enemy, enemy.move)) {
    const range = rangeOf(enemy, cell);
    for (const target of targets) {
      if (distance(cell, target) > range) continue;
      const damage = damageFrom(enemy, target, cell);
      if (damage > (shots.get(target) || 0)) shots.set(target, damage);
    }
  }
  return shots;
}
function enemyTurn() {
  const targets = redUnits();
  const previousLosses = state.fallen.length;
  const actions = [];
  const actors = state.units.map((unit) => ({ ...unit }));
  const focus = new Set();
  let moved = 0,
    shots = 0,
    reloaded = 0;
  const enemies = enemyUnits().map((enemy) =>
    enemy.rootTurn === state.turn ? { ...enemy, move: 0, savedMove: 0 } : enemy,
  );
  const followUp = new Map(targets.map((unit) => [unit, 0]));
  const projections = enemies.map((enemy) =>
    enemy.frozenTurn === state.turn ? [] : potentialFire(enemy, targets),
  );
  for (const shotsByTarget of projections)
    for (const [target, damage] of shotsByTarget) followUp.set(target, followUp.get(target) + damage);
  // Pre-commit the squad that this turn's combined fire can actually eliminate.
  for (const target of targets)
    if (followUp.get(target) >= target.hp) focus.add(target);
  const living = enemyUnits();
  for (const [index, enemy] of living.entries()) {
    if (!targets.length) break;
    for (const [target, damage] of projections[index]) followUp.set(target, followUp.get(target) - damage);
    const actorIndex = actors.findIndex((u) => u.team === 'blue' && u.x === enemy.x && u.y === enemy.y);
    if (enemy.frozenTurn === state.turn) {
      actions.push({ actor: actorIndex, path: [{ x: enemy.x, y: enemy.y }], mobility: 0, frozen: true });
      log(enemy.name + ' 被定身，无法行动。');
      continue;
    }
    if (!enemy.ammo) {
      actions.push({ actor: actorIndex, path: [{ x: enemy.x, y: enemy.y }], reload: true });
      enemy.ammo = 3;
      bankMovement(enemy);
      reloaded++;
      log(`${sector(enemy)} ${enemy.name} 待命补给。`);
      continue;
    }
    const plan = planPursuit(enemies[index], targets, focus, followUp);
    if (!plan) {
      bankMovement(enemy);
      continue;
    }
    enemy.savedMove = 0;
    const { path, target } = plan;
    const end = path[path.length - 1];
    enemy.x = end.x;
    enemy.y = end.y;
    collectAirdrop(enemy);
    if (path.length > 1) moved++;
    const action = { actor: actorIndex, path, mobility: plan.mobility, flying: enemy.className === 'saucer' };
    let report = `${enemy.name} ${sector(path[0])}`;
    if (path.length > 1) report += ` → ${sector(enemy)}`;
    if (distance(enemy, target) <= rangeOf(enemy)) {
      const damage = Math.min(target.hp, damageFrom(enemy, target));
      target.hp -= damage;
      enemy.ammo--;
      shots++;
      action.target = { x: target.x, y: target.y };
      action.damage = damage;
      action.hunt = huntBonus(enemy, target);
      if (action.hunt) report += ` 猎杀 +${action.hunt}`;
      action.victim = target.id;
      action.focusFire = focus.has(target);
      focus.add(target);
      if (action.focusFire) report += ' 集火';
      report += ` 命中${target.name}，完整度 −${damage}`;
      if (target.hp === 0) {
        targets.splice(targets.indexOf(target), 1);
        state.units.splice(state.units.indexOf(target), 1);
        state.fallen.push(target);
        if (SideOps.onLoss(state, target)) log('情报载体失联，残骸需重新搜索。');
        report += '，在 ' + sector(target) + ' 阵亡';
      }
    }
    actions.push(action);
    log(report);
  }
  if (state.fallen.length > previousLosses) {
    if (!targets.length) {
      state.selected = null;
      state.outcome = 'defeat';
      state.mode = 'select';
      state.activeEvent = null;
      log(LEVELS[state.level].name + ' · 战败');
      renderAll();
      playEnemyActions({ actions, actors });
      return;
    }
    if (!selectedUnit()) {
      state.selected = targets[0].id;
    }
  }
  return { actions, actors, moved, shots, reloaded, losses: state.fallen.length - previousLosses };
}
function recover() {
  if (replay) return endReplay();
  hideCommands();
  const unit = selectedUnit();
  if (!canRecover(unit)) return;
  endReplay();
  radio.unitCue(unit, 'recover', 'reload');
  state.enemyActions = [];
  state.flightPreview = null;
  if (!unit.movedThisTurn) bankMovement(unit);
  unit.ammo = unit.maxAmmo;
  unit.energy = unit.maxEnergy;
  unit.fatigue = Math.max(0, unit.fatigue - 22);
  unit.morale = Math.min(100, unit.morale + 8);
  unit.acted = true;
  state.mode = 'select';
  setReadout(
    '原地待命',
    unit.savedMove ? '已积累 ' + unit.savedMove + ' 点越障储备。' : '选择其他部队或结束回合。',
  );
  log(`${unit.name} 原地待命，补满弹药与精力。`);
  finishAction();
}

function randomIndex(length) {
  state.eventSeed = (Math.imul(1664525, state.eventSeed) + 1013904223) >>> 0;
  return Math.floor((state.eventSeed / 4294967296) * length);
}
function openCell(rows, reserved = null) {
  const options = [];
  for (const y of rows) {
    if (y < 0 || y >= state.terrain[0].length) continue;
    for (let x = 0; x < state.terrain.length; x++) {
      if (
        !unitAt({ x, y }) &&
        !(reserved && reserved.has(`${x},${y}`)) &&
        distance({ x, y }, state.beacon) &&
        (!state.hazard || distance({ x, y }, state.hazard))
      )
        options.push({ x, y });
    }
  }
  return options.length ? options[randomIndex(options.length)] : null;
}
function applyEvent(id) {
  if (id === 'supply') {
    const unit = redUnits().sort((a, b) => a.ammo / a.maxAmmo - b.ammo / b.maxAmmo)[0];
    if (unit.ammo < unit.maxAmmo) {
      unit.ammo++;
      return ['补给舱坠落', unit.name + ' 弹药 +1。', { x: unit.x, y: unit.y }];
    }
    unit.fatigue = Math.max(0, unit.fatigue - 10);
    return ['补给舱坠落', unit.name + ' 获得休整补给，疲劳下降。', { x: unit.x, y: unit.y }];
  }
  if (id === 'scout' || id === 'surge') {
    const sites = [];
    const drops = [];
    for (const name of reinforcementTypes()) {
      const cell = openCell([0, 1]);
      if (!cell) continue;
      sites.push(cell);
      addAlien(name, [cell.x, cell.y]);
      drops.push(name + ' ' + sector(cell));
    }
    if (!drops.length) return ['轨道增援', '空降区域已满，增援取消。', null, []];
    return ['轨道增援', drops.join('、') + ' 空降，准备迎击。', sites[0], sites];
  }
  if (id === 'relief') {
    const cell = openCell([state.terrain.length - 2, state.terrain.length - 1]);
    if (!cell) {
      state.events.push('relief');
      return ['我方增援', '增援区域已满，预备队暂缓抵达。', null, []];
    }
    const unit = {
      ...initialUnits[1],
      ...cell,
      id: 'reserve',
      name: '机动预备队',
      role: '地球守卫军 · 远程增援',
    };
    for (const [key, target] of [
      ['maxHp', 'hp'],
      ['maxEnergy', 'energy'],
      ['maxAmmo', 'ammo'],
    ]) {
      const bonus = campaignBuff(key);
      if (bonus) {
        unit[key] += bonus;
        unit[target] = unit[key];
      }
    }
    for (const id of ['mark', 'mend', 'overwatch', 'battery', 'lock']) {
      if (sideOpsRewardTactics().includes(id) && !unit.tactics.includes(id)) unit.tactics.push(id);
    }
    state.units.push(unit);
    return ['我方增援', '预备队抵达 ' + sector(cell) + '，本回合即可行动。', cell];
  }
  if (id === 'terrain') {
    const middle = Math.floor(state.terrain.length / 2);
    const hazard = openCell([middle - 1, middle, middle + 1]);
    if (!hazard) return ['局部坍塌', '坍塌区域无可用地格，地貌保持稳定。', null, []];
    state.hazard = hazard;
    return [
      '局部坍塌',
      sector(state.hazard) + ' 进入额外消耗 1 精力。敌我驻留至本方回合末，损失最大血量的 30%。',
      state.hazard,
    ];
  }
  if (id === 'storm') {
    const center = redUnits()[randomIndex(redUnits().length)];
    const sites = [];
    for (const unit of redUnits())
      if (distance(center, unit) <= 1) {
        sites.push({ x: unit.x, y: unit.y });
        unit.morale = Math.max(0, unit.morale - 6);
        unit.fatigue = Math.min(100, unit.fatigue + 5);
      }
    return [
      '离子风暴',
      sector(center) + ' 周围 1 格内我军士气 −6，疲劳 +5%。',
      { x: center.x, y: center.y },
      sites,
    ];
  }
  return [
    '轨道干扰',
    '本回合敌方射程 −1，最低为 1 格。',
    null,
    enemyUnits()
      .filter((u) => u.range > 1)
      .map(({ x, y }) => ({ x, y })),
  ];
}

const AIRDROP_REWARDS = [
  { id: 'reinforce', label: '援军', blue: '敌军空降' },
  { id: 'attack', label: '攻击增益', blue: '敌军火力增幅' },
  { id: 'defense', label: '防御增益', blue: '敌军装甲增幅' },
  { id: 'supply', label: '补给', blue: '敌军补给' },
];
function spawnAirdrop() {
  if (state.gameOver || state.airdrop || state.airdropCooldown > 0) return null;
  const side = state.terrain.length;
  const rows = Array.from({ length: side }, (_, i) => i);
  const blocked = new Set(state.units.map((u) => `${u.x},${u.y}`));
  if (state.hazard) blocked.add(`${state.hazard.x},${state.hazard.y}`);
  blocked.add(`${state.beacon.x},${state.beacon.y}`);
  const cells = [];
  for (const y of rows) {
    for (let x = 0; x < side; x++) {
      if (!blocked.has(`${x},${y}`)) cells.push({ x, y });
    }
  }
  if (!cells.length) return null;
  const cell = cells[randomIndex(cells.length)];
  const reward = AIRDROP_REWARDS[randomIndex(AIRDROP_REWARDS.length)];
  const drop = { ...cell, reward: reward.id, started: performance.now() };
  state.airdrop = drop;
  state.airdropCooldown = 2;
  state.activeEvent = {
    id: 'airdrop',
    title: '空投信号',
    body: `${sector(cell)} 出现空投，先抵达的部队拾取奖励。`,
    cell,
    sites: [cell],
  };
  radio.cue('airdrop', 'aid', 2);
  log('空投：' + sector(cell) + ' 出现补给舱，谁先抵达谁获得奖励。');
  renderEvent();
  window.battleFx?.impact(cell, 'tactic', 0, false);
  animateAirdrop();
  return drop;
}
function collectAirdrop(unit) {
  const drop = state.airdrop;
  if (!drop || !unit || unit.x !== drop.x || unit.y !== drop.y) return null;
  state.airdrop = null;
  state.airdropCooldown = 2;
  cancelAnimationFrame(airdropFrame);
  if (state.activeEvent?.id === 'airdrop') {
    state.activeEvent = null;
    renderEvent();
  }
  const reward = AIRDROP_REWARDS.find((r) => r.id === drop.reward);
  const red = unit.team === 'red';
  let body = '';
  if (red) {
    if (drop.reward === 'reinforce') {
      const cell = openCell([state.terrain.length - 2, state.terrain.length - 1]);
      if (cell) {
        const reserve = {
          ...initialUnits[1],
          ...cell,
          id: 'airdrop-reserve',
          name: '空降援军',
          team: 'red',
          hp: initialUnits[1].maxHp,
          acted: false,
          movedThisTurn: false,
          tactics: [...(initialUnits[1].tactics ?? [])],
        };
        state.units.push(reserve);
        state.requiredKills += 1;
        body = `${unit.name} 拾取空投，空降援军抵达 ${sector(cell)}。`;
      } else {
        state.orders += 2;
        body = `${unit.name} 拾取空投，指令 +2。`;
      }
    } else if (drop.reward === 'attack') {
      state.airdropBuffs.attack = (state.airdropBuffs.attack || 0) + 6;
      body = `${unit.name} 拾取空投，本场我方攻击 +6。`;
    } else if (drop.reward === 'defense') {
      state.airdropBuffs.defense = (state.airdropBuffs.defense || 0) + 6;
      body = `${unit.name} 拾取空投，本场我方防御 +6。`;
    } else {
      unit.ammo = unit.maxAmmo;
      unit.energy = Math.min(unit.maxEnergy + 2, unit.energy + 3);
      unit.hp = Math.min(unit.maxHp, unit.hp + 20);
      body = `${unit.name} 拾取空投，弹药补满、精力 +3、完整度 +20。`;
    }
  } else {
    if (drop.reward === 'reinforce') {
      const cell = openCell([0, 1]);
      if (cell) {
        addAlien('突击体', [cell.x, cell.y]);
        body = `${unit.name} 抢先拾取空投，敌军增援抵达 ${sector(cell)}。`;
      } else {
        state.airdropBuffs.enemyDamage = (state.airdropBuffs.enemyDamage || 0) + 4;
        body = `${unit.name} 抢先拾取空投，敌军攻击 +4。`;
      }
    } else if (drop.reward === 'attack') {
      state.airdropBuffs.enemyDamage = (state.airdropBuffs.enemyDamage || 0) + 5;
      body = `${unit.name} 抢先拾取空投，本场敌军攻击 +5。`;
    } else if (drop.reward === 'defense') {
      state.airdropBuffs.enemyArmor = (state.airdropBuffs.enemyArmor || 0) + 5;
      body = `${unit.name} 抢先拾取空投，本场敌军防御 +5。`;
    } else {
      unit.ammo = unit.maxAmmo;
      unit.hp = Math.min(unit.maxHp, unit.hp + 20);
      body = `${unit.name} 抢先拾取空投，敌军补给并恢复完整度。`;
    }
  }
  radio.cue('airdrop', 'aid', 2);
  log('空投拾取：' + body);
  setReadout('空投拾取', body);
  window.battleFx?.impact(drop, red ? 'heal' : 'damage');
  renderAll();
  return { unit: unit.id, team: unit.team, reward: drop.reward, body };
}
window.spawnAirdrop = spawnAirdrop;
window.collectAirdrop = collectAirdrop;

function triggerRandomEvent() {
  // Draw without replacement so reinforcements cannot keep extending a mission.
  state.activeEvent = null;
  if (!state.events.length) return;
  const [id] = state.events.splice(randomIndex(state.events.length), 1);
  const [title, body, cell, sites = [cell]] = applyEvent(id);
  state.activeEvent = { id, title, body, cell, sites };
  radio.cue('alert', id, 2);
  log(title + '：' + body);
  if (state.kills >= state.requiredKills) checkOutcome();
}
function showCollapseHit() {
  if (!state.collapseHit || state.collapseHit.start) return;
  const hit = state.collapseHit;
  hit.start = performance.now();
  if (state.hazard) window.battleFx?.impact(state.hazard, 'damage', hit.loss, false);
  window.setTimeout(() => {
    if (hit === state.collapseHit) state.collapseHit = null;
  }, 900);
}
// One persistent fault. Charge only the faction ending its turn, never a replay frame.
function resolveCollapse(team) {
  if (!state.hazard) return;
  const unit = unitAt(state.hazard);
  if (unit?.team !== team) return;
  const loss = Math.min(unit.hp, collapseCost(unit));
  unit.hp -= loss;
  state.collapseHit = { loss, start: null };
  radio.sound(unit.hp ? 'impact' : 'blast');
  log(`${sector(unit)} 塌陷 · ${unit.name} −${loss}${unit.hp ? '' : ' 阵亡'}`);
  if (unit.hp) return;
  state.units.splice(state.units.indexOf(unit), 1);
  if (team === 'blue') {
    state.kills++;
    radio.killCue(selectedUnit());
    SideOps.onEvent(state, 'kill');
    checkOutcome();
  } else {
    state.fallen.push(unit);
    if (SideOps.onLoss(state, unit)) log('情报载体失联，残骸需重新搜索。');
    if (unit.id === state.selected) {
      const next = redUnits()[0];
      state.selected = next?.id ?? null;
      if (!next) finishBattle('defeat');
    }
  }
}
function endTurn(automatic = false) {
  if (replay) return endReplay();
  hideCommands();
  const active = selectedUnit();
  if (active && !automatic) radio.sound('turn');
  if (state.gameOver) return;
  endReplay();
  state.flightPreview = null;
  state.enemyActions = [];
  state.collapseHit = null;
  resolveCollapse('red');
  if (state.gameOver) {
    renderAll();
    showCollapseHit();
    return;
  }
  redUnits().forEach((unit) => {
    unit.acted = false;
    unit.movedThisTurn = false;
    unit.energy = unit.maxEnergy;
    unit.fatigue = Math.min(100, unit.fatigue + 3);
  });
  const result = enemyTurn();
  if (state.gameOver) return;
  const stranded = state.hazard && unitAt(state.hazard);
  if (stranded?.team === 'blue' && stranded.hp <= collapseCost(stranded)) {
    const action = result.actions.find((a) => !distance(a.path.at(-1), stranded));
    if (action) action.collapsed = stranded.name;
  }
  resolveCollapse('blue');
  syncBeaconControl();
  if (state.gameOver) {
    renderAll();
    showCollapseHit();
    return;
  }
  const { actions, moved, shots, reloaded, losses } = result;
  state.turn += 1;
  state.orders = ordersPerTurn();
  SideOps.checkTrigger(state, 'turn');
  SideOps.onEvent(state, 'turn');
  radio.cue('turn', automatic ? 'automatic' : shots ? 'contact' : actions.length ? null : 'turn');
  triggerRandomEvent();
  if (!state.airdrop && state.airdropCooldown > 0) state.airdropCooldown--;
  if (!state.airdrop && state.turn >= 3 && (state.kills >= 1 || state.turn >= 5)) spawnAirdrop();
  SideOps.fail(state);
  const summary = losses
    ? `我方阵亡 ${losses} 队 · 敌军开火 ${shots} 次`
    : `敌军推进 ${moved} 队 · 开火 ${shots} 次 · 待命 ${reloaded} 队`;
  const handoff = automatic ? '自动换边 · ' : '';
  log(`第 ${state.turn} 回合：${handoff}${summary}`);
  selectUnit(selectedUnit());
  playEnemyActions(result);
  if (!actions.length) showCollapseHit();
  if (actions.length || reloaded) {
    const message = losses
      ? state.fallen
          .slice(-losses)
          .map((u) => u.name)
          .join('、') +
        '阵亡。当前指挥：' +
        selectedUnit().name +
        '。'
      : '蓝色虚线为敌军行进路线，橙线为射击方向。点击青色地格移动。';
    setReadout(handoff + summary, message);
    drawMap();
  } else {
    setReadout(handoff + '敌军无可用行动', '已轮到地球守卫军。');
  }
}
function reinforcementTypes() {
  return LEVELS[state.level].reinforcements ?? [state.level >= 3 ? '重装体' : '突击体'];
}
function pendingWave() {
  return state.events.includes('scout') || state.events.includes('surge');
}
// Capture requires holding the beacon at the moment of victory: if an alien
// re-takes the tile, control is lost until a red squad steps back onto it.
function syncBeaconControl() {
  if (LEVELS[state.level].mission !== 'capture' || !state.controlled) return;
  const onBeacon = state.units.filter((u) => !distance(u, state.beacon));
  if (onBeacon.some((u) => u.team === 'blue') || !onBeacon.some((u) => u.team === 'red')) {
    state.controlled = false;
    log(sector(state.beacon) + ' 信标被敌军夺回。');
  }
}
function objectivesComplete() {
  if (state.kills < state.requiredKills || pendingWave()) return false;
  if (LEVELS[state.level].mission === 'capture' && !state.controlled) return false;
  return true;
}
function checkOutcome() {
  syncBeaconControl();
  if (state.kills < state.requiredKills) return;
  if (pendingWave()) {
    radio.say('incoming', 2);
    setReadout('敌军增援正在接近', '结束回合，准备迎击增援。');
    return;
  }
  if (!objectivesComplete()) {
    state.outcome = null;
    radio.say('clear', 2);
    setReadout('战区已清空', '移动至 ' + sector(state.beacon) + ' 夺回信标。');
    return;
  }
  finishBattle('victory');
}
function finishBattle(outcome) {
  state.outcome = outcome;
  window.battleFx?.clear();
  endReplay();
  cancelAnimationFrame(airdropFrame);
  state.airdrop = null;
  state.mode = 'select';
  state.activeEvent = null;
  const level = LEVELS[state.level];
  const defeated = outcome === 'defeat';
  const final = level.mission === 'final';
  radio.score(defeated ? 'invasion' : final ? 'finale' : 'defense');
  radio.announce(defeated ? 'defeat' : 'win' + (state.level + 1), state.level);
  const title = defeated ? level.name + ' · 战败' : final ? '地球守卫战 · 主线完结' : level.name + ' · 胜利';
  const message = defeated
    ? `第 ${state.turn} 回合，我方 ${state.fallen.length} 支部队全部阵亡，击退敌军 ${state.kills} 队。`
    : level.aftermath;
  byId('chapter').textContent = defeated ? title : final ? '地球守卫军胜利' : '战斗胜利';
  byId('story').textContent = message;
  setReadout(title, message);
  if (!defeated) log(title);
  const dialog = byId('ending');
  dialog.classList.toggle('defeat', defeated);
  dialog.querySelector('.ending-mark').setAttribute('d', defeated ? 'M19 19 45 45M45 19 19 45' : 'M19 32 28 41 46 23');
  dialog.querySelector('.ending-signal').after(chapterBrief);
  chapterBrief.hidden = true;
  byId('epilogue').hidden = defeated || !final;
  byId('replay').textContent = defeated ? '重试本章' : final ? '重新开始战役' : '下一关';
  dialog.showModal();
}
byId('replay').onclick = () => {
  byId('ending').close();
  const defeated = state.outcome === 'defeat';
  if (!defeated && state.level + 1 < LEVELS.length) return nextLevel();
  if (defeated) state.campaign = levelStartCampaign;
  else {
    state.campaign = { rewards: [], modifiers: {}, activeSupport: [], pendingSupport: [] };
    saveProgress();
  }
  startLevel(defeated ? state.level : 0);
};
// Chromium can suppress the compatibility click after a touch drag. Only accept a tap that ends on the button.
byId('replay').addEventListener(
  'touchend',
  (event) => {
    if (!event.cancelable || event.touches.length) return;
    const point = event.changedTouches[0];
    if (document.elementFromPoint(point.clientX, point.clientY) !== event.currentTarget) return;
    event.preventDefault();
    event.currentTarget.click();
  },
  { passive: false },
);
byId('moveButton').onclick = () => {
  hideCommands();
  radio.sound('select');
  chooseMode('move');
};
byId('attackButton').onclick = () => {
  hideCommands();
  radio.unitCue(selectedUnit(), 'select', 'aim');
  chooseMode('attack');
};
byId('tacticButton').onclick = () => {
  if (replay) return endReplay();
  openTactics();
};
byId('cancelAim').onclick = () => {
  hideCommands();
  selectUnit(selectedUnit());
  showCommands();
};
byId('recoverButton').onclick = recover;
byId('exploreButton').onclick = () => {
  if (replay) return endReplay();
  exploreSideMission();
};
byId('endTurnButton').onclick = () => (replay ? endReplay() : endTurn());
byId('resetButton').onclick = () => startLevel(state.level);
// Persist the current chapter and campaign rewards so a restart resumes here.
const SAVE_KEY = 'earthGuardian.save.v1';
const saveButton = byId('saveButton');
function saveProgress() {
  const payload = {
    level: state.level,
    campaign: state.campaign,
    savedAt: Date.now(),
  };
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify(payload));
    saveButton.title = `已保存第 ${state.level + 1} 章`;
    saveButton.setAttribute('aria-label', saveButton.title);
    radio.sound('beacon');
    setReadout(`已保存进度 · 第 ${state.level + 1} 章`, '重启后可从本章继续。');
  } catch {
    setReadout('存档失败', '浏览器未允许本地存储。');
  }
}
saveButton.onclick = saveProgress;
function loadProgress() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return null;
    const data = JSON.parse(raw);
    if (!Number.isInteger(data.level) || data.level < 0 || data.level >= LEVELS.length) return null;
    const campaign = data.campaign;
    if (!campaign || typeof campaign !== 'object') return { level: data.level, campaign: {} };
    return {
      level: data.level,
      campaign: {
        ...campaign,
        rewards: Array.isArray(campaign.rewards) ? campaign.rewards : [],
        modifiers: campaign.modifiers && typeof campaign.modifiers === 'object' ? campaign.modifiers : {},
      },
    };
  } catch {
    // Ignore corrupt or unavailable storage.
  }
  return null;
}
const briefSaveButton = byId('briefSaveButton');
briefSaveButton.onclick = () => {
  const before = (() => {
    try {
      return localStorage.getItem(SAVE_KEY);
    } catch {
      return null;
    }
  })();
  saveProgress();
  try {
    if (localStorage.getItem(SAVE_KEY) !== before) briefSaveButton.textContent = `已保存第 ${state.level + 1} 章`;
  } catch {
    // Storage blocked; saveProgress already reported the failure.
  }
};
byId('briefDismiss').onclick = () => {
  chapterBrief.hidden = true;
  if (selectedUnit() && !replay && !strike) {
    showCommands();
    const firstAction = [byId('moveButton'), byId('attackButton'), byId('tacticButton'), byId('recoverButton')].find(
      (button) => !button.disabled,
    );
    firstAction?.focus({ preventScroll: true });
  }
};
byId('battleCanvas').addEventListener('click', () => {
  if (state.gameOver && !replay && !strike) byId('ending').showModal();
});
let gesture;
const activePointers = new Map();
let pinchStart = null;
function cancelGesture() {
  if (!gesture) return;
  clearTimeout(gesture.timer);
  if (gesture.raf) cancelAnimationFrame(gesture.raf);
  gesture = null;
  canvas.classList.remove('dragging');
}
canvas.addEventListener('pointerleave', (event) => {
  if (event.pointerType === 'mouse' && !gesture) clearInspection();
});
canvas.addEventListener('pointerdown', (event) => {
  if (strike || event.button !== 0) return;
  canvas.setPointerCapture(event.pointerId);
  activePointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
  if (activePointers.size === 2) {
    cancelGesture();
    if (portraitLayout.matches) mirrorLowRes = true;
    const [a, b] = [...activePointers.values()];
    pinchStart = {
      dist: Math.max(1, Math.hypot(a.x - b.x, a.y - b.y)),
      spanY: camera.spanY,
    };
    return;
  }
  if (!event.isPrimary) return;
  if (replay && state.gameOver) return endReplay();
  const cell = cellAt(event);
  if (replay) {
    const { x, y } = camera;
    endReplay();
    panTo(Math.round(x), Math.round(y));
    drawMap();
  }
  if (!cell) return;
  canvas.setPointerCapture(event.pointerId);
  gesture = {
    id: event.pointerId,
    x: event.clientX,
    y: event.clientY,
    startX: camera.x,
    startY: camera.y,
    drawX: event.clientX,
    drawY: event.clientY,
    lastDraw: 0,
    cell,
  };
  if (event.pointerType !== 'mouse') {
    const active = selectedUnit();
    // 触摸策略：只要落在高亮施法范围内即武装目标，抬起手指释放；
    // 用 drawRange 的同一判定，避免范围内点敌方因精确条件不符而失效。
    const inRange = tactics[state.mode] && active && tacticInRange(active, state.mode, cell);
    if (inRange) {
      gesture.inspected = true;
      gesture.tacticArmed = true;
      preview(cell);
    } else {
      gesture.timer = setTimeout(() => {
        gesture.inspected = true;
        preview(cell);
      }, 400);
    }
  }
});
canvas.addEventListener('pointermove', (event) => {
  if (activePointers.has(event.pointerId))
    activePointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
  if (pinchStart && activePointers.size === 2) {
    const [a, b] = [...activePointers.values()];
    const dist = Math.max(1, Math.hypot(a.x - b.x, a.y - b.y));
    const next = Math.max(minPortraitSpan(), Math.min(maxPortraitSpan(),
      Math.round((pinchStart.spanY * pinchStart.dist) / dist)));
    const fullSpan = Math.max(state.terrain.length, maxPortraitSpan());
    if (next !== camera.spanY) {
      camera.spanY = next;
      panTo(camera.x, camera.y);
      drawMap();
    }
    return;
  }
  if (!gesture) {
    const cell = cellAt(event);
    if (!strike && cell && event.pointerType === 'mouse') preview(cell);
    return;
  }
  if (gesture.id !== event.pointerId) return;
  const dx = event.clientX - gesture.x,
    dy = event.clientY - gesture.y;
  if (!gesture.dragging && Math.hypot(dx, dy) < 7) return;
  clearTimeout(gesture.timer);
  if (!gesture.dragging) clearInspection();
  gesture.dragging = true;
  canvas.classList.add('dragging');
  if (portraitLayout.matches) mirrorLowRes = true;
  const size = cellSize();
  panTo(gesture.startX - dx / size, gesture.startY - dy / size);
  // Coalesce moves into one redraw per frame. Low-res mirror keeps the encode
  // cheap; the whole map is redrawn, so no blank edge is ever exposed.
  if (portraitLayout.matches) {
    if (gesture.raf) return;
    gesture.raf = requestAnimationFrame(() => {
      gesture.raf = 0;
      drawMap();
    });
  } else {
    drawMap();
  }
});
canvas.addEventListener('pointerup', (event) => {
  activePointers.delete(event.pointerId);
  if (pinchStart) {
    if (activePointers.size < 2) {
      pinchStart = null;
      if (portraitLayout.matches) {
        mirrorLowRes = false;
        drawMap(true);
      }
    }
    return;
  }
  if (gesture?.id !== event.pointerId) return;
  const { dragging, inspected, cell, tacticArmed } = gesture;
  cancelGesture();
  if (dragging) {
    if (portraitLayout.matches) mirrorLowRes = false;
    panTo(Math.round(camera.x), Math.round(camera.y));
    drawMap(true);
    return;
  }
  if (tacticArmed) return handleMap(cell);
  if (inspected) return;
  handleMap(cell);
});
function releasePointer(event) {
  activePointers.delete(event.pointerId);
  if (pinchStart) {
    pinchStart = null;
    if (portraitLayout.matches) {
      mirrorLowRes = false;
      drawMap(true);
    }
    return;
  }
  if (gesture?.dragging && portraitLayout.matches) {
    mirrorLowRes = false;
    panTo(Math.round(camera.x), Math.round(camera.y));
    drawMap(true);
  }
  cancelGesture();
}
canvas.addEventListener('lostpointercapture', releasePointer);
canvas.addEventListener('pointercancel', releasePointer);
byId('locateUnit').onclick = () => focusCell(selectedUnit());
byId('locateBeacon').onclick = () => focusCell(state.beacon);
byId('locateEvent').onclick = () => focusCell(state.activeEvent.cell);
byId('navigation').addEventListener(
  'click',
  () => {
    endReplay();
    radio.sound('map');
  },
  true,
);
byId('mapZoom').onclick = (event) => {
  if (!event.target.matches('button')) return;
  endReplay();
  radio.sound('map');
  const full = state.terrain.length;
  const unit = selectedUnit() ?? state.fallen.at(-1);
  if (portraitLayout.matches) {
    // Portrait zoom changes the virtual row count: fewer pixels per cell shows
    // more of the map. Zooming in is intentionally unavailable.
    const fullSpan = Math.max(state.terrain.length, maxPortraitSpan());
    if (event.target.id === 'zoomOut')
      camera.spanY = Math.min(fullSpan, camera.spanY + 2);
    else if (event.target.id === 'overview') {
      const local = minPortraitSpan();
      camera.spanY = camera.spanY >= fullSpan - 0.5 ? local : fullSpan;
    }
    panTo(camera.x, camera.y);
    syncSideMissionMarkers();
    drawMap();
    return;
  }
  if (event.target.id === 'overview') {
    const local = normalSpan() === full ? Math.min(8, full - 2) : normalSpan();
    focusCell(unit, camera.span === full ? local : full);
    return;
  }
  const offset = Math.floor((camera.span - 1) / 2);
  const center = { x: camera.x + offset, y: camera.y + offset };
  focusCell(camera.span === full ? unit : center, camera.span + (event.target.id === 'zoomIn' ? -2 : 2));
};
canvas.addEventListener('contextmenu', (event) => event.preventDefault());
window.addEventListener('resize', resizeCanvas);
const shortcuts = {
  m: 'moveButton',
  a: 'attackButton',
  t: 'tacticButton',
  n: 'nextUnit',
  r: 'recoverButton',
  ' ': 'endTurnButton',
};
window.addEventListener('keydown', (event) => {
  if (battleLog.open || missionInfo.open || (!chapterBrief.closest('#ending') && !chapterBrief.hidden)) return;
  if (event.key === 'Escape') {
    hideCommands();
    drawMap();
    return;
  }
  const target = event.target instanceof Element ? event.target : null;
  if (event.key === ' ' && target?.closest('#tacticMenu,#cancelAim,#replaySpeed')) return;
  if (
    strike ||
    byId('ending').open ||
    target?.closest('#soundMenu') ||
    event.altKey ||
    event.ctrlKey ||
    event.metaKey
  )
    return;
  if (event.key === 'Enter' && state.outcome === 'victory') {
    event.preventDefault();
    if (!event.repeat) nextLevel();
    return;
  }
  const id = shortcuts[event.key.toLowerCase()];
  if (!id) return;
  event.preventDefault();
  if (!event.repeat) byId(id).click();
});
const mapWrap = byId('mapWrap');
const selectedPanel = byId('selectedPanel');
const chapterBrief = document.querySelector('.chapter-brief');
const mapCommands = byId('unitCommands');
const turnChip = byId('turnChip');
const squadHud = byId('squadHud');
let squadCollapsed = false;
function setSquadCollapsed(collapsed) {
  squadCollapsed = collapsed;
  squadHud.classList.toggle('is-collapsed', collapsed);
  squadHud.classList.toggle('drawer-open', !collapsed);
  turnChip.setAttribute('aria-expanded', String(!collapsed));
  turnChip.setAttribute('aria-label', `${collapsed ? '展开' : '折叠'}我方回合编队卡`);
}
function toggleSquadCollapsed() {
  if (replay && portraitLayout.matches) {
    const bar = byId('replayBar');
    const collapsed = bar.classList.toggle('replay-collapsed');
    turnChip.setAttribute('aria-expanded', String(!collapsed));
    return;
  }
  setSquadCollapsed(!squadCollapsed);
}
turnChip.addEventListener('click', toggleSquadCollapsed);
turnChip.addEventListener('keydown', (event) => {
  if (event.key !== 'Enter' && event.key !== ' ') return;
  event.preventDefault();
  toggleSquadCollapsed();
});
mapWrap.append(byId('replayBar'));
squadHud.append(turnChip, byId('rosterPanel'), selectedPanel);
const missionHud = byId('missionHud');
const miniMapToggle = byId('miniMapToggle');
miniMapToggle.onclick = () => {
  missionHud.open = !missionHud.open;
  miniMapToggle.setAttribute('aria-expanded', String(missionHud.open));
};
// Portrait: keep the mini-map HUD visible on the battlefield, squad bar collapsed.
if (portraitLayout.matches) {
  setSquadCollapsed(true);
  missionHud.open = true;
}
byId('missionTools').append(byId('soundMenu'), byId('resetButton'));
const battleLog = byId('battleLog');
byId('logButton').onclick = () => {
  if (battleLog.open) battleLog.close();
  else {
    battleLog.showModal();
    byId('logList').scrollTop = 0;
  }
};
const mini = byId('miniMap').getContext('2d');
const missionInfo = byId('missionInfo');
byId('missionInfoButton').onclick = () => {
  if (missionInfo.open) missionInfo.close();
  else missionInfo.showModal();
};
byId('endingClose').onclick = () => byId('ending').close();
// Modal dialogs cover the HUD with their backdrop, so pointerdown never reaches
// the entry button. Close the open dialog when a press lands on its entry button.
for (const [button, dialog] of [
  [byId('logButton'), battleLog],
  [byId('missionInfoButton'), missionInfo],
]) {
  document.addEventListener(
    'pointerdown',
    (event) => {
      if (!dialog.open) return;
      const rect = button.getBoundingClientRect();
      if (event.clientX < rect.left || event.clientX > rect.right) return;
      if (event.clientY < rect.top || event.clientY > rect.bottom) return;
      event.preventDefault();
      event.stopPropagation();
      dialog.close();
      const swallowClick = (clickEvent) => {
        const area = button.getBoundingClientRect();
        if (
          clickEvent.clientX >= area.left &&
          clickEvent.clientX <= area.right &&
          clickEvent.clientY >= area.top &&
          clickEvent.clientY <= area.bottom
        ) {
          clickEvent.preventDefault();
          clickEvent.stopPropagation();
        }
        document.removeEventListener('click', swallowClick, true);
      };
      document.addEventListener('click', swallowClick, true);
    },
    true,
  );
}
const missionInfoBody = byId('missionInfoBody');
missionInfoBody.append(document.querySelector('.intel-panel .mission-section'));
const missionCardBody = byId('missionCardBody');
missionCardBody.append(document.querySelector('.battlefield-head'));
missionHud.ontoggle = () => {
  miniMapToggle.setAttribute('aria-expanded', String(missionHud.open));
  drawMiniMap();
};
missionCardBody.append(byId('navigation'));
if (mapWrap && mapCommands) mapWrap.append(mapCommands);
mapCommands?.addEventListener('keydown', (event) => {
  if (!['ArrowLeft', 'ArrowRight'].includes(event.key)) return;
  const buttons = [...mapCommands.querySelectorAll(':scope > button:not([hidden])')].filter((button) => !button.disabled);
  const index = buttons.indexOf(document.activeElement);
  if (index < 0) return;
  event.preventDefault();
  buttons[(index + (event.key === 'ArrowRight' ? 1 : buttons.length - 1)) % buttons.length].focus();
});
const savedProgress = loadProgress();
if (savedProgress) {
  Object.assign(state.campaign, savedProgress.campaign ?? {});
  startLevel(savedProgress.level);
  saveButton.title = `已保存第 ${savedProgress.level + 1} 章`;
  saveButton.setAttribute('aria-label', saveButton.title);
} else {
  startLevel(0);
}
document.body.classList.toggle('portrait-layout', portraitLayout.matches);
if (portraitLayout.matches) {
  setSquadCollapsed(true);
  missionHud.open = true;
}
resizeCanvas();
// The first frame is drawn synchronously by resizeCanvas(); let the browser
// paint it once behind the splash, then fade the splash out.
requestAnimationFrame(() => {
  requestAnimationFrame(() => byId('loadingScreen')?.classList.add('done'));
});
