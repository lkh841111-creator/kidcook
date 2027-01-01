// 브라우저 자동 시험. 게임 실행에는 필요 없다.
//   node tests/e2e/play.mjs [사진 폴더]
// playwright 는 NODE_PATH 나 전역에 설치된 것을 찾아 쓴다. 다른 곳에 있으면 PLAYWRIGHT=/경로/index.js, 크로미엄은 CHROMIUM=/경로/chrome.
// 일부만 돌리기(쉼표로 여러 개, 이름의 일부만 적어도 된다):
//   ONLY_RECIPE=juice,cake  ONLY_SIZE=iphone16pro-web  ONLY_TEST=한판   (시험 이름: 한판 재료 자막 회전 마무리 쉬기 오프라인)
//   VARIANT=0~3  한판에서 쓸 재료 조합.  JOBS=3  한판 시험을 동시에 몇 개씩.
// 포트는 매번 빈 것을 쓰고 사진은 [사진 폴더]/요리/기종/ 에 나눠 담는다. 여럿이 함께 돌릴 때는 사진 폴더만 다르게 준다.
import assert from 'node:assert/strict';
import { execSync } from 'node:child_process';
import { mkdirSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { resolveRecipe } from '../../js/core/recipe.js';
import { serve } from '../../tools/serve.mjs';

async function findPlaywright() {
  const given = process.env.PLAYWRIGHT;
  if (given) { const m = await import(given.startsWith('/') ? pathToFileURL(given).href : given); return m.default ?? m; }
  const tries = [import.meta.url, () => join(execSync('npm root -g', { encoding: 'utf8' }).trim(), 'x.js')];
  for (const from of tries) for (const name of ['playwright', 'playwright-core']) {
    try { return createRequire(typeof from === 'function' ? from() : from)(name); } catch { /* 다음 */ }
  }
  console.error('playwright 를 찾지 못했습니다. npm i -g playwright 또는 PLAYWRIGHT=/경로/index.js'); process.exit(2);
}
const pw = await findPlaywright();
const out = process.argv[2] || process.env.SHOTS;

const list = (v) => (v ?? '').split(',').map((x) => x.trim()).filter(Boolean);
const pick = (all, only, what) => {
  const want = list(only), got = want.length ? all.filter((n) => want.some((w) => n.includes(w))) : all;
  if (!got.length) { console.error(`${what} 에 맞는 것이 없음: ${only} (${all.join(' ')})`); process.exit(2); }
  return got;
};

const SIZES = {
  'iphone16pro-app': [402, 874], 'iphone16pro-web': [402, 700], 'iphone16pro-land': [750, 340],
  'iphone18promax-app': [440, 956], 'iphone18promax-web': [440, 780], 'iphone18promax-land': [830, 380],
  'ipadpro129-app': [1024, 1366], 'ipadpro129-web': [1024, 1290], 'ipadpro129-land': [1366, 950],
};
const RECIPES = pick(['pizza', 'juice', 'cake'], process.env.ONLY_RECIPE, 'ONLY_RECIPE');
const SIZE_NAMES = pick(Object.keys(SIZES), process.env.ONLY_SIZE, 'ONLY_SIZE');
const TESTS = pick(['한판', '재료', '자막', '회전', '마무리', '쉬기', '오프라인'], process.env.ONLY_TEST, 'ONLY_TEST');
const PHONE = SIZES[SIZE_NAMES.includes('iphone16pro-web') ? 'iphone16pro-web' : SIZE_NAMES[0]]; // 크기가 상관없는 시험용
const data = Object.fromEntries(['pizza', 'juice', 'cake'].map((id) => [id, JSON.parse(readFileSync(new URL(`../../data/${id}.json`, import.meta.url)))]));
const JOBS = Math.max(1, +(process.env.JOBS || 1));
const server = await serve({ port: 0 });
const browser = await pw.chromium.launch({ executablePath: process.env.CHROMIUM || undefined, args: ['--autoplay-policy=user-gesture-required'] });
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
const inStep = (id) => (v) => v.name === 'STEP' && v.stepId === id;
// 단계가 끝나 다음 화면으로 넘어가는 중이면 더 누르지 않는다
const working = (p, id) => p.evaluate((id) => {
  const v = window.__kidcook.state, el = [...document.querySelectorAll(`[data-screen="${id}"]`)].at(-1);
  return v.stepId === id && !v.changing && !['done', 'full'].includes(el?.dataset.state); // full: 소스를 다 바르고 저으며 노는 중
}, id);
// 여기저기 차례로 누르는 단계: [누를 곳들, 톡 사이 ms, 사진 찍을 톡]
const TAPS = {
  pick: [['spot-0', 'spot-1', 'spot-2'], 260, 4],
  wash: [['sink'], 220, 3],
  tapPrep: [['board'], 320, 4],
  knead: [['dough'], 260, 3],
  mix: [['bowl'], 350, 5],
  blend: [['blender'], 350, 5],
  pour: [['cup-0', 'cup-1', 'cup-2', 'cup-3'], 300, 5],
  spread: [['dough'], 200, 3],
  candle: [['cake'], 400, 2],
  serve: [['slice-0', 'slice-1', 'slice-2', 'slice-3'], 420, 2],
};
async function playStep(p, s, snap) {
  await until(p, inStep(s.id));
  if (s.type === 'place') {
    for (let i = 0; i < 7; i++) { await tap(p, 'tray-' + s.items[i % s.items.length]); await p.waitForTimeout(150); }
    await p.waitForTimeout(1700); await snap();
    assert.ok((await state(p)).progress >= s.next.enableAt, `${s.id}: 톡으로 놓이지 않음`);
    await tap(p, 'bell');
  } else if (s.type === 'cook') {
    await p.waitForTimeout(500); await snap();
    await tap(p, 'bear');
    await p.waitForFunction((id) => document.querySelector(`[data-screen="${id}"]`)?.dataset.state === 'ready', s.id, { timeout: 15000 });
    await p.waitForTimeout(900); await tap(p, 'bear');
  } else {
    const [hits, ms, at] = TAPS[s.type] ?? assert.fail('모르는 단계 종류 ' + s.type);
    let n = 0;
    for (; n < 60 && await working(p, s.id); n++) { if (n === at) await snap(); await tap(p, hits[n % hits.length]); await p.waitForTimeout(ms); }
    assert.ok(n < 60, `${s.id}: 60번 눌러도 끝나지 않음`);
    if (n <= at) await snap();
  }
  await until(p, (v) => v.stepId !== s.id);
}
// 시작 화면에서 요리를 골라 톡만으로 한 판. 마무리 화면까지 간다.
async function playRound(p, { recipe = RECIPES[0], shot = async () => {} } = {}) {
  let k = 1;
  const snap = (name) => shot(String(k++).padStart(2, '0') + '-' + name);
  await until(p, (v) => v.name === 'TITLE'); await p.waitForTimeout(1300); await snap('title');
  await tap(p, 'title-start');
  await until(p, (v) => v.name === 'SELECT'); await p.waitForTimeout(700); await snap('select');
  await tap(p, 'card-' + recipe);
  const first = await until(p, (v) => v.name === 'STEP');
  assert.equal(first.recipe, recipe);
  let helped = 0;
  for (const s of resolveRecipe(data[recipe], first.variant).steps) {
    await playStep(p, s, () => snap(s.id));
    helped += (await state(p)).assists;
  }
  assert.equal(helped, 0, '곰이 대신 해 준 단계가 있음');
  await until(p, (v) => v.name === 'FINISH'); await p.waitForTimeout(700); await snap('finish');
}

let failed = 0;
async function test(name, fn) {
  const t = Date.now();
  try { await fn(); console.log(`ok   ${name} (${((Date.now() - t) / 1000).toFixed(0)}초)`); } catch (e) { failed++; console.log('FAIL ' + name + '\n     ' + e.message.split('\n').slice(0, 3).join('\n     ')); }
}
// 시험 하나 = 새 브라우저 문맥 하나. 실패해도 닫는다.
const withPage = (size, fn) => async () => { const [c, p] = await open(size); try { await tap(p, 'guide-ok'); await fn(p, c); } finally { await c.close(); } };

if (TESTS.includes('한판')) {
  const jobs = SIZE_NAMES.flatMap((name) => RECIPES.map((recipe) => [name, recipe]));
  await Promise.all(Array.from({ length: JOBS }, async () => {
    for (let job; (job = jobs.shift());) {
      const [name, recipe] = job, dir = out && join(out, recipe, name);
      if (dir) mkdirSync(dir, { recursive: true });
      await test(`한판 ${recipe} ${name}`, withPage(SIZES[name], async (p) => {
        if (process.env.VARIANT) await p.evaluate((plays) => window.__kidcook.settings.patch({ plays }), { [recipe]: +process.env.VARIANT });
        await playRound(p, { recipe, shot: async (n) => { if (dir) await p.screenshot({ path: join(dir, n + '.png') }); } });
        await until(p, (v) => v.name === 'TITLE');
      }));
    }
  }));
}
if (TESTS.includes('재료')) for (const recipe of RECIPES) await test(`재료 ${recipe}: 모든 조합의 모든 단계가 열리고 누르는 곳이 화면 안`, withPage(PHONE, async (p) => {
  await until(p, (v) => v.name === 'TITLE');
  for (let variant = 0; variant < data[recipe].variants.length; variant++) for (const s of data[recipe].steps) {
    await p.evaluate(([id, o]) => { window.__kidcook.goto(id, o); }, [s.id, { recipe, variant }]);
    await until(p, inStep(s.id));
    const boxes = await p.evaluate((id) => [...[...document.querySelectorAll(`[data-screen="${id}"]`)].at(-1).querySelectorAll('[data-hit]')].map((b) => { const r = b.getBoundingClientRect(); return [b.dataset.hit, r.left, r.top, innerWidth - r.right, innerHeight - r.bottom]; }), s.id);
    assert.ok(boxes.length, `${s.id}: 누르는 곳이 없음`);
    for (const [hit, ...gap] of boxes) assert.ok(Math.min(...gap) >= 0, `${s.id} ${variant}: ${hit} 가 화면 밖`);
  }
}));
if (TESTS.includes('자막')) await test('자막: 단계가 시작되면 말과 함께 나온다', withPage(PHONE, async (p) => {
  await until(p, (v) => v.name === 'TITLE');
  const s = data[RECIPES[0]].steps[1];
  await p.evaluate(([id, recipe]) => { window.__kidcook.goto(id, { recipe }); }, [s.id, RECIPES[0]]);
  await until(p, inStep(s.id));
  await p.waitForFunction(() => { const c = document.querySelector('.caption'); return c && c.textContent.trim() && !c.hidden; }, null, { timeout: 4000 });
  const r = await p.locator('.caption').boundingBox();
  assert.ok(r && r.x >= 0 && r.y >= 0 && r.x + r.width <= PHONE[0] && r.y + r.height <= PHONE[1], '자막이 화면 밖');
}));
const TURN = { pizza: 'topping', juice: 'pour', cake: 'mix' }; // 회전 시험을 할 단계
if (TESTS.includes('회전')) for (const recipe of RECIPES) await test(`회전 ${recipe}: 놀이 중 돌려도 진행 유지`, withPage([402, 700], async (p) => {
  await until(p, (v) => v.name === 'TITLE');
  const s = data[recipe].steps.find((x) => x.id === TURN[recipe]);
  await p.evaluate(([id, recipe]) => { window.__kidcook.goto(id, { recipe }); }, [s.id, recipe]); await until(p, inStep(s.id));
  const hits = s.type === 'place' ? s.items.map((id) => 'tray-' + id) : TAPS[s.type][0];
  await tap(p, hits[0]); await p.waitForTimeout(400); await tap(p, hits[1 % hits.length]); await p.waitForTimeout(900);
  const n = (await state(p)).progress;
  assert.ok(n >= 1, '톡이 먹지 않음');
  await p.setViewportSize({ width: 750, height: 340 }); await p.waitForTimeout(900);
  const v = await state(p);
  assert.equal(v.stepId, s.id); assert.equal(v.progress, n); assert.deepEqual(v.pauses, []);
  if (out) { mkdirSync(join(out, recipe), { recursive: true }); await p.screenshot({ path: join(out, recipe, 'rotated.png') }); }
}));
if (TESTS.includes('마무리')) await test('마무리에서 계속 두드려도 새 판이 저절로 시작되지 않음', withPage(PHONE, async (p) => {
  await playRound(p);
  for (let v; (v = await state(p)).name !== 'TITLE' || v.changing;) { await p.touchscreen.tap(PHONE[0] / 2, PHONE[1] * 0.74); await p.waitForTimeout(120); }
  for (let i = 0; i < 8; i++) { await tap(p, 'title-start'); await p.waitForTimeout(120); }
  assert.equal((await state(p)).name, 'TITLE');
  await p.waitForTimeout(1500); await tap(p, 'title-start'); await until(p, (v) => v.name === 'SELECT');
}));
if (TESTS.includes('쉬기')) await test('쉬기: 세 판 뒤 쉬는 시간', withPage(PHONE, async (p) => {
  for (let i = 0; i < 3; i++) await playRound(p, { recipe: RECIPES[i % RECIPES.length] });
  await until(p, (v) => v.name === 'REST');
}));
if (TESTS.includes('오프라인')) await test('오프라인: 한 번 연 뒤 인터넷 없이 완주', withPage(PHONE, async (p, c) => {
  let ready = false;
  for (let i = 0; i < 60 && !ready; i++) { ready = await p.evaluate(async () => (await window.__kidcook.update.refresh()).offlineReady); await p.waitForTimeout(300); }
  assert.ok(ready, '오프라인 준비가 끝나지 않음(파일 목록이 오래됐으면 npm run build)');
  await p.close();
  await c.setOffline(true);
  const q = await c.newPage();
  q.on('pageerror', (e) => errors.push('오프라인: ' + e.stack));
  await q.goto(server.url + '?test=1');
  await playRound(q, { recipe: RECIPES.at(-1) });
}));
await test('콘솔 오류 없음', () => assert.deepEqual([...new Set(errors)], []));
await test('외부 요청 없음', () => assert.deepEqual([...new Set(outside)], []));
await browser.close(); await server.close();
process.exit(failed ? 1 : 0);
