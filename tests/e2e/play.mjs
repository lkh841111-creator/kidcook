// 브라우저 자동 시험. 게임 실행에는 필요 없다.
// 준비: 저장소 밖 아무 곳에나 playwright-core 와 크로미엄을 두고
//   PLAYWRIGHT=/경로/playwright-core/index.js CHROMIUM=/경로/chrome node tests/e2e/play.mjs [사진 폴더]
import assert from 'node:assert/strict';
import { mkdirSync } from 'node:fs';
import { serve } from '../../tools/serve.mjs';

const { default: pw } = await import(process.env.PLAYWRIGHT || 'playwright-core');
const out = process.argv[2];
if (out) mkdirSync(out, { recursive: true });

// 시험 기종의 화면. app: 홈 화면에서 연 전체 화면, web: Safari 막대를 뺀 창(근삿값)
const SIZES = {
  'iphone16pro-app': [402, 874], 'iphone16pro-web': [402, 700], 'iphone16pro-land': [750, 340],
  'iphone18promax-app': [440, 956], 'iphone18promax-web': [440, 780], 'iphone18promax-land': [830, 380],
  'ipadpro129-app': [1024, 1366], 'ipadpro129-web': [1024, 1290], 'ipadpro129-land': [1366, 950],
};
const server = await serve({ port: 0 });
const browser = await pw.chromium.launch({ executablePath: process.env.CHROMIUM, args: ['--autoplay-policy=user-gesture-required'] });
const errors = [], outside = [];

async function open(size, query = '') {
  const c = await browser.newContext({ viewport: { width: size[0], height: size[1] }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 });
  const p = await c.newPage();
  p.on('pageerror', (e) => errors.push(String(e.stack)));
  p.on('console', (m) => { if (['error', 'warning'].includes(m.type())) errors.push(m.text()); });
  p.on('request', (r) => { if (!r.url().startsWith(server.url) && !/^(data|blob):/.test(r.url())) outside.push(r.url()); });
  await p.goto(server.url + '?test=1' + query);
  await until(p, (v) => v.name === 'GUIDE' || v.name === 'TITLE');
  return [c, p];
}
const state = (p) => p.evaluate(() => window.__kidcook?.state ?? { changing: true });
async function until(p, ok, ms = 20000) {
  const t = Date.now();
  for (;;) {
    const v = await state(p);
    if (!v.changing && ok(v)) return v;
    if (Date.now() - t > ms) throw new Error('시간 초과 ' + JSON.stringify(v));
    await p.waitForTimeout(40);
  }
}
async function tap(p, hit) {
  const b = await p.locator(`[data-hit="${hit}"]`).last().boundingBox();
  assert.ok(b, hit + ' 가 화면에 없음');
  await p.touchscreen.tap(b.x + b.width / 2, b.y + b.height / 2);
}
// 톡만으로 한 판
async function playRound(p, shot = async () => {}) {
  await until(p, (v) => v.name === 'TITLE'); await p.waitForTimeout(1300); await shot('1-title');
  await tap(p, 'title-start');
  await until(p, (v) => v.stepId === 'prep');
  for (let i = 0; i < 9; i++) { if (i === 4) await shot('2-prep'); await tap(p, 'board'); await p.waitForTimeout(i % 3 === 2 ? 700 : 200); }
  await until(p, (v) => v.stepId === 'sauce');
  for (let i = 0; i < 12 && (await state(p)).stepId === 'sauce' && (await state(p)).progress < 1; i++) { if (i === 3) await shot('3-sauce'); await tap(p, 'dough'); await p.waitForTimeout(170); }
  await until(p, (v) => v.stepId === 'topping');
  for (let i = 0; i < 7; i++) { await tap(p, ['tray-cheese', 'tray-mushroom', 'tray-paprika'][i % 3]); await p.waitForTimeout(150); }
  await p.waitForTimeout(1700); await shot('4-topping');
  await tap(p, 'bell');
  await until(p, (v) => v.stepId === 'bake'); await p.waitForTimeout(500); await shot('5-bake');
  await tap(p, 'bear');
  await p.waitForFunction(() => document.querySelector('.st-bake')?.dataset.state === 'ready', null, { timeout: 15000 });
  await p.waitForTimeout(900); await tap(p, 'bear');
  await until(p, (v) => v.stepId === 'share'); await p.waitForTimeout(400); await shot('6-share');
  for (let i = 0; i < 4; i++) { await tap(p, 'slice-' + i); await p.waitForTimeout(350); if (i === 1) await shot('7-eating'); }
  await until(p, (v) => v.name === 'FINISH'); await p.waitForTimeout(700); await shot('8-finish');
}

let failed = 0;
async function test(name, fn) {
  try { await fn(); console.log('ok   ' + name); } catch (e) { failed++; console.log('FAIL ' + name + '\n     ' + e.message.split('\n')[0]); }
}
for (const [name, size] of Object.entries(SIZES)) {
  await test(name + ' 톡만으로 한 판', async () => {
    const [c, p] = await open(size);
    if (out) await p.screenshot({ path: `${out}/${name}-0-guide.png` });
    await tap(p, 'guide-ok');
    await playRound(p, async (n) => { if (out) await p.screenshot({ path: `${out}/${name}-${n}.png` }); });
    await until(p, (v) => v.name === 'TITLE');
    await c.close();
  });
}
await test('놀이 중 회전해도 진행 유지', async () => {
  const [c, p] = await open(SIZES['iphone16pro-web']);
  await tap(p, 'guide-ok'); await until(p, (v) => v.name === 'TITLE');
  await p.evaluate(() => window.__kidcook.goto('topping')); await until(p, (v) => v.stepId === 'topping');
  await tap(p, 'tray-cheese'); await tap(p, 'tray-mushroom'); await p.waitForTimeout(600);
  const n = (await state(p)).progress;
  await p.setViewportSize({ width: 750, height: 340 }); await p.waitForTimeout(900);
  const v = await state(p);
  assert.equal(v.stepId, 'topping'); assert.equal(v.progress, n); assert.deepEqual(v.pauses, []);
  if (out) await p.screenshot({ path: `${out}/rotated.png` });
  await c.close();
});
await test('마무리에서 계속 두드려도 새 판이 저절로 시작되지 않음', async () => {
  const [c, p] = await open(SIZES['iphone16pro-web']);
  await tap(p, 'guide-ok'); await playRound(p);
  for (let v; (v = await state(p)).name !== 'TITLE' || v.changing;) { await p.touchscreen.tap(200, 520); await p.waitForTimeout(120); }
  for (let i = 0; i < 8; i++) { await tap(p, 'title-start'); await p.waitForTimeout(120); }
  assert.equal((await state(p)).name, 'TITLE');
  await p.waitForTimeout(1500); await tap(p, 'title-start'); await until(p, (v) => v.stepId === 'prep');
  await c.close();
});
await test('세 판 뒤 쉬는 시간', async () => {
  const [c, p] = await open(SIZES['iphone16pro-web']);
  await tap(p, 'guide-ok');
  for (let i = 0; i < 3; i++) await playRound(p);
  await until(p, (v) => v.name === 'REST');
  await c.close();
});
await test('한 번 연 뒤 인터넷 없이 완주', async () => {
  const [c, p] = await open(SIZES['iphone16pro-app']);
  await tap(p, 'guide-ok');
  let ready = false;
  for (let i = 0; i < 60 && !ready; i++) { ready = await p.evaluate(async () => (await window.__kidcook.update.refresh()).offlineReady); await p.waitForTimeout(300); }
  assert.ok(ready, '오프라인 준비가 끝나지 않음');
  await p.close();
  await c.setOffline(true);
  const q = await c.newPage();
  await q.goto(server.url + '?test=1');
  await playRound(q);
  await c.close();
});
await test('콘솔 오류 없음', () => assert.deepEqual(errors, []));
await test('외부 요청 없음', () => assert.deepEqual(outside, []));
await browser.close(); await server.close();
process.exit(failed ? 1 : 0);
