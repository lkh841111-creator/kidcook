import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createClock } from '../../js/core/clock.js';
import { createFlow, createPauses, nextState } from '../../js/core/flow.js';
import { REST_MS, createRounds } from '../../js/core/rounds.js';
import { createSession } from '../../js/core/session.js';
import { createSettings } from '../../js/core/settings.js';

const pizza = () => JSON.parse(readFileSync(new URL('../../data/pizza.json', import.meta.url)));

// 손으로 돌리는 시간. run(ms) 이 타이머를 차례로 부른다.
function fakeTime() {
  let t = 0, n = 0; const q = new Map();
  const T = {
    now: () => t, setT: (f, ms) => { q.set(++n, { at: t + ms, f }); return n; }, clearT: (id) => q.delete(id),
    async run(ms) {
      const end = t + ms;
      for (;;) {
        await new Promise((r) => setImmediate(r));
        let id = null, at = Infinity;
        for (const [k, v] of q) if (v.at < at) { at = v.at; id = k; }
        if (id === null || at > end) break;
        t = Math.max(t, at); const { f } = q.get(id); q.delete(id); f();
      }
      t = end; await new Promise((r) => setImmediate(r));
    },
  };
  return T;
}

function world({ guideSeen = true, limit = 3, size = { W: 390, H: 664 }, broken = {}, realClocks = false } = {}) {
  const T = fakeTime(), log = [], made = [];
  const mkClock = () => createClock({ real: T.now, setT: T.setT, clearT: T.clearT });
  const clock = mkClock(), uiClock = mkClock();
  const settings = createSettings({ storage: null });
  settings.patch({ guideSeen, limit });
  let wall = new Date(2026, 11, 25, 15).getTime();
  const rounds = createRounds(settings, () => wall + T.now());
  const session = createSession();
  const S = { fullW: size.W, fullH: size.H, safe: { t: 0, r: 0, b: 0, l: 0 }, ...size };
  let onResize, onTouch, lock;
  const view = {
    size: S, lockButton: {}, lockShown: false, fatals: 0, layers: 0,
    onResize: (f) => { onResize = f; }, setLockArt() {}, lock(on) { view.lockShown = on; }, lockHint: () => log.push('lockHint'),
    paused() {}, cover() {}, ready() {}, fatal() { view.fatals++; }, reducedMotion: () => false,
    addLayer: () => { view.layers++; return { stage: {}, night: false, background() {}, remove() { view.layers--; }, fadeIn: () => new Promise((r) => T.setT(r, 320)) }; },
  };
  const audio = {
    voice: (id) => { log.push('voice:' + id); return Promise.resolve(true); }, voiceIdle: () => Promise.resolve(true), stopVoice() {},
    setHeld: (b) => log.push('held:' + b), setHidden() {}, setEnabled: (b) => log.push('sound:' + b), setIgnoreMute() {}, sfx() {},
  };
  const input = {
    held: 0, resets: 0, scope: () => ({ clear() {} }), releaseDrag() {}, reset() { input.resets++; }, block() {},
    hold(b) { input.held += b ? 1 : -1; assert.ok(input.held >= 0); }, onTouch: (f) => { onTouch = f; }, holdTarget: (_, o) => { lock = o; },
  };
  const fake = (name) => ({
    create(ctx, config) {
      if (broken[name]) throw new Error('고장 ' + name);
      const m = { name, ctx, config, mounts: 0, unmounts: 0, demos: 0, assists: [], pauses: [], sizes: [], prog: 0 };
      made.push(m); log.push('open:' + name);
      return {
        mount() { m.mounts++; }, unmount() { m.unmounts++; }, demo() { m.demos++; }, assist(n) { m.assists.push(n); },
        progress: () => m.prog, pause: (b) => m.pauses.push(b), resize: (r) => m.sizes.push(r),
      };
    },
  });
  const loads = { recipe: 0 };
  let reloads = 0, titles = 0;
  const flow = createFlow({
    view, audio, input, settings, session, rounds, clock, uiClock, setT: T.setT,
    loadScreen: async (n) => { if (broken.load?.(n)) throw new Error('파일 없음'); return fake(n); },
    loadStep: async (n) => fake(n), screenNames: ['guide', 'title', 'finish', 'rest', 'parent', 'error', 'small'],
    loadRecipe: async () => { loads.recipe++; if (broken.recipe?.()) throw new Error('실패'); return pizza(); },
    loadArt: async () => ({ wrap() {} }), reload: () => { reloads++; }, onTitle: () => { titles++; },
  });
  const w = {
    T, log, made, settings, session, clock, flow, view, input, rounds, loads,
    get reloads() { return reloads; }, get titles() { return titles; }, last: () => made.at(-1),
    touch: () => onTouch(), hold: () => lock.onHold(), short: () => lock.onShort(),
    size(W, H, rotated) { Object.assign(S, { W, H, fullW: W, fullH: H }); onResize(S, rotated); },
    shiftWall: (ms) => { wall += ms; },
    async start() { const p = flow.start(); await T.run(400); await p; await T.run(50); },
    async done(r) { made.at(-1).ctx.done(r); await T.run(400); },
    async round() { await w.done(); for (let i = 0; i < 5; i++) { assert.equal(flow.state.step, i); await w.done(); } assert.equal(flow.state.name, 'FINISH'); await T.run(5400); },
  };
  return w;
}

test('상태 전이표 전체', () => {
  const t = (s, e, i) => nextState(s, e, i);
  assert.equal(t('BOOT', 'ready', { guideSeen: false, resting: true }), 'GUIDE');
  assert.equal(t('BOOT', 'ready', { guideSeen: true, resting: true }), 'REST');
  assert.equal(t('BOOT', 'ready', { guideSeen: true }), 'TITLE');
  assert.equal(t('BOOT', 'fail'), 'ERROR'); assert.equal(t('ERROR', 'retry'), 'BOOT');
  assert.equal(t('GUIDE', 'done'), 'TITLE');
  assert.equal(t('TITLE', 'done', { recipes: 1 }), 'STEP'); assert.equal(t('TITLE', 'done', { recipes: 2 }), 'SELECT'); assert.equal(t('SELECT', 'done'), 'STEP');
  assert.equal(t('STEP', 'done', { step: 3, steps: 5 }), 'STEP'); assert.equal(t('STEP', 'done', { step: 4, steps: 5 }), 'FINISH');
  assert.equal(t('FINISH', 'done', { resting: false }), 'TITLE'); assert.equal(t('FINISH', 'done', { resting: true }), 'REST');
  assert.equal(t('REST', 'expired'), 'TITLE'); assert.equal(t('REST', 'more'), 'TITLE'); assert.equal(t('REST', 'end'), 'REST');
  for (const s of ['STEP', 'TITLE', 'FINISH', 'GUIDE']) assert.equal(t(s, 'home'), 'TITLE');
  assert.equal(t('TITLE', 'expired'), null); assert.equal(t('BOOT', 'home'), null);
});
test('멈춤 이유가 모두 사라져야 재개', () => {
  const log = []; const p = createPauses((b) => log.push(b));
  for (const r of ['menu', 'hidden', 'rotate', 'small', 'menu']) p.add(r);
  for (const r of ['menu', 'hidden', 'rotate']) p.remove(r);
  assert.deepEqual(log, [true]); p.remove('small'); p.remove('small'); assert.deepEqual(log, [true, false]);
});
test('활동 시계: 멈춤 동안 정지, 묶음 정리, 오래 잠든 시간은 세지 않음', async () => {
  const T = fakeTime(); const c = createClock({ real: T.now, setT: T.setT, clearT: T.clearT }); const s = c.scope(); const log = [];
  s.after(1000, () => log.push('a')); const off = s.every(300, () => log.push('e')); s.after(500, () => log.push('x'))();
  await T.run(700); c.pause(true); await T.run(9000); assert.deepEqual(log, ['e', 'e']); c.pause(false);
  await T.run(320); off(); assert.deepEqual(log, ['e', 'e', 'e', 'a']);
  s.after(100, () => log.push('never')); s.clear(); s.after(1, () => log.push('never')); await T.run(500); assert.equal(log.length, 4);
  c.speed = 10; const b = c.now(); await T.run(1000); assert.equal(Math.round(c.now() - b), 10000);
});
test('처음부터 한 판, 3판 뒤 쉬기, 30분 뒤 시작 화면', async () => {
  const w = world({ guideSeen: false }); await w.start();
  assert.equal(w.flow.state.name, 'GUIDE'); assert.equal(w.view.lockShown, false);
  await w.done(); assert.equal(w.flow.state.name, 'TITLE'); assert.equal(w.settings.get('guideSeen'), true); assert.equal(w.view.lockShown, true); assert.equal(w.titles, 1);
  await w.round(); assert.equal(w.flow.state.name, 'TITLE');
  await w.T.run(9000); assert.equal(w.flow.state.name, 'TITLE', '저절로 시작되지 않음');
  await w.round(); await w.round();
  assert.equal(w.flow.state.name, 'REST'); assert.equal(w.settings.get('rounds'), 3);
  await w.T.run(REST_MS + 3000); assert.equal(w.flow.state.name, 'TITLE'); assert.equal(w.settings.get('rounds'), 0);
  for (const m of w.made.slice(0, -1)) assert.deepEqual([m.mounts, m.unmounts], [1, 1], m.name);
  assert.equal(w.view.layers, 1); assert.equal(w.input.held, 0);
  assert.equal(w.session.summary().length, 5);
});
test('done 은 한 번만, 지난 화면의 done 은 무시', async () => {
  const w = world(); await w.start(); await w.done();
  const prep = w.last(); prep.ctx.done(); prep.ctx.done(); await w.T.run(400);
  assert.equal(w.flow.state.stepId, 'sauce'); prep.ctx.done(); prep.ctx.go('title'); await w.T.run(400); assert.equal(w.flow.state.stepId, 'sauce');
});
test('도움: 첫 판만 시작 시범, 진전 없으면 20초에 대신, ④는 단계가 시작할 때부터', async () => {
  const w = world(); await w.start(); await w.done(); const m = w.last();
  assert.equal(m.demos, 1); assert.ok(w.log.includes('voice:v02'));
  const keep = async (sec) => { for (let i = 0; i < sec; i++) { w.touch(); await w.T.run(1000); } }; // 엉뚱한 곳만 계속 누름
  await keep(21); assert.equal(m.demos, 2); assert.deepEqual(m.assists, [1]); await keep(15); assert.deepEqual(m.assists, [1, 2]);
  await w.done(); await w.done(); const top = w.last(); assert.equal(top.name, 'place');
  top.prog = 5; w.log.length = 0; await keep(9); assert.ok(w.log.includes('voice:v06'));
  await w.done(); const bake = w.last(); await keep(25); assert.equal(bake.demos, 0); assert.equal(bake.assists.length, 0);
  bake.ctx.hint.start(); await keep(21); assert.deepEqual(bake.assists, [1]);
  await w.done(); assert.equal(w.flow.dish.stage, 'baked'); await w.done(); await w.T.run(5400);
  assert.equal(w.flow.state.name, 'TITLE'); await w.done(); assert.equal(w.last().demos, 0, '둘째 판은 음성만'); assert.equal(w.last().ctx.firstRound, false);
  assert.equal(w.session.summary().find((r) => r.id === 'prep').assists, 2);
});
test('60초 무접촉이면 멈추고 만지면 이어진다', async () => {
  const w = world(); await w.start(); await w.done(); const m = w.last();
  await w.T.run(62000); assert.deepEqual(w.flow.state.pauses, ['idle']); const n = m.assists.length; assert.equal(n, 3);
  await w.T.run(60000); assert.equal(m.assists.length, n); w.touch(); assert.deepEqual(w.flow.state.pauses, []); assert.deepEqual(m.pauses, [true, false]);
});
test('부모 메뉴: 멈춤, 닫기, 처음으로. 멈춘 동안 온 done 은 재개 뒤에', async () => {
  const w = world(); await w.start(); await w.done(); const prep = w.last();
  w.short(); assert.ok(w.log.includes('lockHint'));
  w.hold(); await w.T.run(400); const p = w.last(); assert.equal(p.name, 'parent'); assert.equal(p.config.mode, 'menu'); assert.equal(p.ctx.rects.keys.length, 9);
  prep.ctx.done(); await w.T.run(1000); assert.equal(w.flow.state.stepId, 'prep');
  p.ctx.done('close'); await w.T.run(400); assert.equal(w.flow.state.stepId, 'sauce');
  w.hold(); await w.T.run(400); w.last().ctx.go('title'); await w.T.run(400); assert.equal(w.flow.state.name, 'TITLE'); assert.deepEqual(w.flow.state.pauses, []); assert.equal(w.view.layers, 1);
});
test('쉬는 시간 해제: 보호자 확인 뒤 두 버튼, 한 판 더, 오늘은 끝', async () => {
  const w = world({ limit: 1 }); await w.start(); await w.round(); assert.equal(w.flow.state.name, 'REST'); assert.equal(w.last().config.unlocked, false);
  w.hold(); await w.T.run(400); assert.equal(w.last().config.mode, 'rest'); await w.done('unlocked'); assert.equal(w.last().name, 'rest'); assert.equal(w.last().config.unlocked, true);
  await w.done('more'); assert.equal(w.flow.state.name, 'TITLE'); await w.round(); assert.equal(w.flow.state.name, 'REST');
  w.hold(); await w.T.run(400); await w.done('unlocked'); await w.done('end'); assert.equal(w.flow.state.name, 'REST'); assert.equal(w.last().config.unlocked, false);
  await w.T.run(REST_MS + 5000); assert.equal(w.flow.state.name, 'REST'); w.shiftWall(9 * 3600e3); await w.T.run(2000); assert.equal(w.flow.state.name, 'TITLE');
});
test('회전과 화면 부족: 멈춤, 위치 다시 계산, 되돌아옴', async () => {
  const w = world(); await w.start(); await w.done(); const m = w.last(); const resets = w.input.resets;
  w.size(667, 320, true); assert.deepEqual(w.flow.state.pauses, ['rotate']); assert.ok(w.input.resets > resets); assert.equal(m.ctx.W, 667); assert.equal(m.sizes.at(-1).board.x, 68);
  await w.T.run(310); assert.deepEqual(w.flow.state.pauses, []);
  w.size(300, 300, false); await w.T.run(50); assert.equal(w.last().name, 'small'); assert.deepEqual(w.flow.state.pauses, ['small']); assert.equal(m.ctx.W, 667);
  w.hold(); await w.T.run(400);
  w.size(390, 664, false); await w.T.run(50); assert.equal(w.flow.state.small, false); assert.equal(m.ctx.W, 390); assert.equal(w.flow.state.stepId, 'prep');
});
test('필수 파일 실패 → 오류 → 다시 하기', async () => {
  let fail = 1; const w = world({ broken: { recipe: () => fail-- > 0 } }); await w.start(); assert.equal(w.flow.state.name, 'ERROR'); assert.equal(w.view.lockShown, false);
  await w.done(); await w.T.run(400); assert.equal(w.flow.state.name, 'TITLE'); assert.equal(w.reloads, 0);
  const x = world({ broken: { recipe: () => true } }); await x.start(); await x.done(); await x.T.run(400); await x.done(); assert.equal(x.reloads, 1);
  const y = world({ broken: { load: () => true } }); await y.start(); assert.ok(y.view.fatals >= 1);
  const z = world({ broken: { spread: true } }); await z.start(); await z.done(); await z.done(); await z.T.run(400); assert.equal(z.flow.state.name, 'ERROR'); assert.equal(z.input.held, 0); assert.equal(z.view.layers, 1);
});
test('업데이트는 시작 화면에서 만지기 전에만', async () => {
  const w = world(); await w.start(); assert.equal(w.flow.canUpdate, true); w.touch(); assert.equal(w.flow.canUpdate, false);
  await w.done(); assert.equal(w.flow.canUpdate, false); w.hold(); await w.T.run(400); w.last().ctx.go('title'); await w.T.run(400); assert.equal(w.flow.canUpdate, true);
});
test('쉬는 중에 다시 열면 쉬는 화면, 가려진 동안 쉬는 시간이 끝나면 시작 화면', async () => {
  const w = world({ limit: 1 }); w.rounds.complete(); await w.start(); assert.equal(w.flow.state.name, 'REST');
  w.flow.setHidden(true); w.shiftWall(REST_MS); await w.T.run(500); w.flow.setHidden(false); await w.T.run(400); assert.equal(w.flow.state.name, 'TITLE');
});
test('케이크 순서(굽기 뒤 크림)도 flow 수정 없이 돈다', async () => {
  const w = world(); await w.start();
  await w.done(); w.last().ctx.recipe.steps.splice(1, 4, ...['cook', 'spread', 'place', 'serve'].map((t) => pizza().steps.find((s) => s.type === t)));
  const seen = []; for (let i = 0; i < 5; i++) { seen.push(w.last().name); await w.done(); }
  assert.deepEqual(seen, ['tapPrep', 'cook', 'spread', 'place', 'serve']); assert.equal(w.flow.state.name, 'FINISH');
});
