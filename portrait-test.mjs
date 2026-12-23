import { chromium } from 'playwright';

const browser = await chromium.launch({
  headless: true,
  executablePath: 'C:/Users/Administrator/AppData/Local/ms-playwright/chromium-1255/chrome-win64/chrome.exe',
});
const page = await browser.newPage({
  viewport: { width: 390, height: 844 },
  deviceScaleFactor: 2,
  isMobile: true,
  hasTouch: true,
});
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));
page.on('console', (m) => { if (m.type() === 'error') errors.push('console: ' + m.text()); });

await page.goto('file:///' + process.cwd().replace(/\\/g, '/') + '/index.html');
await page.waitForTimeout(1200);

const layout = await page.evaluate(() => {
  const r = (s) => {
    const e = document.querySelector(s);
    if (!e) return null;
    const b = e.getBoundingClientRect();
    return { x: Math.round(b.x), y: Math.round(b.y), w: Math.round(b.width), h: Math.round(b.height), hidden: e.hidden };
  };
  return {
    portrait: document.body.classList.contains('portrait-layout'),
    scrollH: document.documentElement.scrollHeight,
    innerH: window.innerHeight,
    scrollW: document.documentElement.scrollWidth,
    innerW: window.innerWidth,
    canvas: r('#battleCanvas'),
    shell: r('.app-shell'),
    squadOpen: document.querySelector('#squadHud').classList.contains('drawer-open'),
    missionOpen: document.querySelector('#missionHud').open,
    span: window.battleCamera.span,
    spanY: window.battleCamera.spanY,
  };
});

// Skip any opening enemy replay so the turn chip toggles the squad sheet.
await page.evaluate(() => byId('skipReplay')?.click());
await page.waitForTimeout(300);
// Toggle the squad bottom sheet.
await page.click('#turnChip');
await page.waitForTimeout(300);
const squadOpen = await page.evaluate(() => document.querySelector('#squadHud').classList.contains('drawer-open'));

// The mini-map HUD starts open on the battlefield; verify the icon button toggles it.
await page.click('#miniMapToggle');
await page.waitForTimeout(150);
const missionClosed = await page.evaluate(() => !document.querySelector('#missionHud').open);
await page.click('#miniMapToggle');
await page.waitForTimeout(150);
const missionOpen = await page.evaluate(() => document.querySelector('#missionHud').open) && missionClosed;

console.log(JSON.stringify({ layout, squadOpen, missionOpen, errors }, null, 2));

const ok =
  layout.portrait &&
  layout.scrollH <= layout.innerH + 1 &&
  layout.scrollW <= layout.innerW + 1 &&
  layout.canvas.w >= layout.innerW - 1 &&
  layout.canvas.h >= layout.innerH - 1 &&
  layout.spanY === layout.span &&
  squadOpen &&
  missionOpen &&
  errors.length === 0;
console.log(ok ? 'PORTRAIT FULLSCREEN OK' : 'PORTRAIT FULLSCREEN FAIL');
await browser.close();
process.exit(ok ? 0 : 1);
