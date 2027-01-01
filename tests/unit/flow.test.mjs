import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createClock } from '../../js/core/clock.js';
import { createFlow, createPauses, nextState, sampleDish } from '../../js/core/flow.js';
import { mixColor, resolveRecipe } from '../../js/core/recipe.js';
import { REST_MS, createRounds } from '../../js/core/rounds.js';
import { createSession } from '../../js/core/session.js';
import { createSettings } from '../../js/core/settings.js';

const IDS = ['pizza', 'juice', 'cake'];
const data = (id) => JSON.parse(readFileSync(new URL(`../../data/${id}.json`, import.meta.url)));
const types = (id) => data(id).steps.map((s) => s.type);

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

function world({ guideSeen = true, limit = 3, size = { W: 390, H: 664 }, broken = {}, recipeIds = IDS, storage = null } = {}) {
  const T = fakeTime(), log = [], made = [];
  const mkClock = () => createClock({ real: T.now, setT: T.setT, clearT: T.clearT });
  const clock = mkClock(), uiClock = mkClock();
  const settings = createSettings({ storage });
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
    music: (n) => log.push('music:' + n), setMusicEnabled: (b) => log.push('musicOn:' + b),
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
    loadStep: async (n) => fake(n), recipeIds, screenNames: ['guide', 'title', 'select', 'finish', 'rest', 'parent', 'error', 'small'],
    loadRecipe: async (id) => { loads.recipe++; if (broken.recipe?.()) throw new Error('실패'); return data(id); },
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
    // 시작 화면에서 요리를 골라 첫 단계까지
    async cook(id = 'pizza') { assert.equal(flow.state.name, 'TITLE'); await w.done(); assert.equal(flow.state.name, 'SELECT'); await w.done(id); assert.deepEqual([flow.state.name, flow.state.step, flow.state.recipe], ['STEP', 0, id]); return made.at(-1); },
    async to(stepId) { for (let i = 0; i < 9 && flow.state.stepId !== stepId; i++) await w.done(); assert.equal(flow.state.stepId, stepId); return made.at(-1); },
    async finish() { const n = data(flow.state.recipe).steps.length; for (let i = flow.state.step; i < n; i++) { assert.equal(flow.state.step, i); await w.done(); } assert.equal(flow.state.name, 'FINISH'); },
    async round(id) { await w.cook(id); await w.finish(); await T.run(5400); },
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
  assert.equal(t('FINISH', 'home', { resting: true }), 'REST'); assert.equal(t('TITLE', 'done', { resting: true, recipes: 3 }), 'REST'); // 메뉴로 쉬는 시간을 건너뛰지 못한다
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
  assert.deepEqual(w.session.summary().map((r) => r.id), data('pizza').steps.map((s) => s.id));
});
test('done 은 한 번만, 지난 화면의 done 은 무시', async () => {
  const w = world(); await w.start(); const pick = await w.cook();
  pick.ctx.done(); pick.ctx.done(); await w.T.run(400);
  assert.equal(w.flow.state.stepId, 'wash'); pick.ctx.done(); pick.ctx.go('title'); await w.T.run(400); assert.equal(w.flow.state.stepId, 'wash');
});
test('도움: 첫 판만 시작 시범, 진전 없으면 20초에 대신, ④는 단계가 시작할 때부터', async () => {
  const w = world(); await w.start(); const m = await w.cook();
  assert.equal(m.demos, 1); assert.ok(w.log.includes('voice:v15'));
  const keep = async (sec) => { for (let i = 0; i < sec; i++) { w.touch(); await w.T.run(1000); } }; // 엉뚱한 곳만 계속 누름
  await keep(21); assert.equal(m.demos, 2); assert.deepEqual(m.assists, [1]); await keep(15); assert.deepEqual(m.assists, [1, 2]);
  const top = await w.to('topping'); assert.equal(top.name, 'place');
  top.prog = 5; w.log.length = 0; await keep(9); assert.ok(w.log.includes('voice:v06'));
  await w.done(); const bake = w.last(); await keep(25); assert.equal(bake.demos, 0); assert.equal(bake.assists.length, 0);
  bake.ctx.hint.start(); await keep(21); assert.deepEqual(bake.assists, [1]);
  await w.done(); assert.equal(w.flow.dish.stage, 'baked'); await w.done(); await w.T.run(5400);
  w.log.length = 0; const again = await w.cook(); assert.equal(again.demos, 0, '둘째 판은 음성만'); assert.ok(w.log.includes('voice:v15')); assert.equal(again.ctx.firstRound, false);
  assert.equal(w.session.summary().find((r) => r.id === 'pick').assists, 2);
});
test('60초 무접촉이면 멈추고 만지면 이어진다', async () => {
  const w = world(); await w.start(); const m = await w.cook();
  await w.T.run(62000); assert.deepEqual(w.flow.state.pauses, ['idle']); const n = m.assists.length; assert.equal(n, 3);
  await w.T.run(60000); assert.equal(m.assists.length, n); w.touch(); assert.deepEqual(w.flow.state.pauses, []); assert.deepEqual(m.pauses, [true, false]);
});
test('부모 메뉴: 멈춤, 닫기, 처음으로. 멈춘 동안 온 done 은 재개 뒤에', async () => {
  const w = world(); await w.start(); const pick = await w.cook();
  w.short(); assert.ok(w.log.includes('lockHint'));
  w.hold(); await w.T.run(400); const p = w.last(); assert.equal(p.name, 'parent'); assert.equal(p.config.mode, 'menu'); assert.equal(p.ctx.rects.keys.length, 9);
  pick.ctx.done(); await w.T.run(1000); assert.equal(w.flow.state.stepId, 'pick');
  p.ctx.done('close'); await w.T.run(400); assert.equal(w.flow.state.stepId, 'wash');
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
  const w = world(); await w.start(); await w.cook(); const m = await w.to('prep'); const resets = w.input.resets;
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
  const z = world({ broken: { spread: true } }); await z.start(); await z.cook(); await z.to('knead'); await z.done(); await z.T.run(400); assert.equal(z.flow.state.name, 'ERROR'); assert.equal(z.input.held, 0); assert.equal(z.view.layers, 1);
});
test('업데이트는 시작 화면에서 만지기 전에만', async () => {
  const w = world(); await w.start(); assert.equal(w.flow.canUpdate, true); w.touch(); assert.equal(w.flow.canUpdate, false);
  await w.done(); assert.equal(w.flow.state.name, 'SELECT'); assert.equal(w.flow.canUpdate, false); w.hold(); await w.T.run(400); w.last().ctx.go('title'); await w.T.run(400); assert.equal(w.flow.canUpdate, true);
});
test('쉬는 중에 다시 열면 쉬는 화면, 가려진 동안 쉬는 시간이 끝나면 시작 화면', async () => {
  const w = world({ limit: 1 }); w.rounds.complete(); await w.start(); assert.equal(w.flow.state.name, 'REST');
  w.flow.setHidden(true); w.shiftWall(REST_MS); await w.T.run(500); w.flow.setHidden(false); await w.T.run(400); assert.equal(w.flow.state.name, 'TITLE');
});
test('요리마다 데이터에 적힌 순서대로 끝까지 간다', async () => {
  const w = world({ limit: 0 }); await w.start();
  for (const id of IDS) {
    await w.cook(id);
    const seen = [], n = types(id).length;
    for (let i = 0; i < n; i++) { seen.push(w.last().name); assert.equal(w.last().ctx.recipe.id, id); assert.equal(w.flow.dish.recipeId, id); await w.done(); }
    assert.deepEqual(seen, types(id)); assert.equal(w.flow.state.name, 'FINISH');
    assert.equal(w.flow.dish.stage, types(id).includes('cook') ? 'baked' : 'raw');
    await w.T.run(5400);
  }
});
test('요리 선택: 카드 자료와 자리, 모르는 요리는 첫 요리, 부모 메뉴에서 처음으로', async () => {
  const w = world(); await w.start(); await w.done();
  const sel = w.last(); assert.equal(sel.name, 'select'); assert.deepEqual(sel.config.recipes.map((r) => r.id), IDS);
  assert.equal(sel.ctx.rects.cards.length, 3); assert.equal(w.view.lockShown, true); assert.equal(sel.ctx.hint, null);
  await w.T.run(30000); assert.equal(w.flow.state.name, 'SELECT', '저절로 고르지 않음');
  w.hold(); await w.T.run(400); w.last().ctx.go('title'); await w.T.run(400); assert.equal(w.flow.state.name, 'TITLE');
  assert.deepEqual(w.settings.get('plays'), {}, '고르지 않았으면 세지 않음');
  await w.done(); await w.done('없는요리'); assert.equal(w.flow.state.recipe, 'pizza'); assert.equal(w.flow.state.name, 'STEP');
});
test('요리가 하나뿐이면 선택 화면을 건너뛴다', async () => {
  const w = world({ recipeIds: ['juice'] }); await w.start(); await w.done();
  assert.deepEqual([w.flow.state.name, w.flow.state.recipe, w.flow.state.stepId], ['STEP', 'juice', 'pick']); assert.ok(!w.log.includes('open:select'));
});
test('variants: 판마다 차례로 돌고 요리별로 따로 세며 기기에 남는다', async () => {
  const m = new Map(), storage = { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, v) };
  const w = world({ limit: 0, storage }); await w.start();
  const V = data('pizza').variants, n = V.length;
  for (let i = 0; i <= n; i++) {
    const first = await w.cook('pizza'); assert.equal(w.flow.state.variant, i % n);
    assert.deepEqual(first.config.items, V[i % n].pick.items);
    const share = await w.to('share'); assert.deepEqual(share.config.guests, V[i % n].share.guests);
    await w.finish(); await w.T.run(5400);
  }
  await w.cook('cake'); assert.equal(w.flow.state.variant, 0, '다른 요리는 처음부터');
  assert.deepEqual(w.settings.get('plays'), { pizza: n + 1, cake: 1 });
  const x = world({ storage }); await x.start(); await x.cook('pizza'); assert.equal(x.flow.state.variant, (n + 1) % n, '다시 열어도 이어서');
});
test('손 시범은 요리마다 첫 판에만. 그만둔 판은 세지 않는다', async () => {
  const w = world({ limit: 0 }); await w.start(); const home = async () => { w.hold(); await w.T.run(400); w.last().ctx.go('title'); await w.T.run(400); };
  const demos = async (id) => { const m = await w.cook(id); assert.equal(m.demos, m.ctx.firstRound ? 1 : 0); return m.demos; };
  assert.equal(await demos('pizza'), 1); await home();
  assert.equal(await demos('pizza'), 1, '끝내지 않았으면 다시 보여 준다');
  assert.equal((await w.to('wash')).demos, 1, '같은 판의 다음 단계도 시범'); await w.finish(); await w.T.run(5400);
  assert.equal(await demos('juice'), 1); await w.finish(); await w.T.run(5400);
  assert.equal(await demos('pizza'), 0); await home(); assert.equal(await demos('juice'), 0); await home(); assert.equal(await demos('cake'), 1);
});
test('배경음악: 화면과 단계에 맞는 곡을 부르고 설정을 따른다', async () => {
  const w = world({ limit: 1, guideSeen: false }); const songs = () => w.log.filter((l) => l.startsWith('music:')).map((l) => l.slice(6));
  await w.start(); assert.deepEqual(songs(), ['null']); await w.done(); assert.equal(songs().at(-1), 'title');
  for (const id of IDS) {
    w.log.length = 0; await w.cook(id); await w.finish();
    assert.deepEqual(songs(), ['title', ...data(id).steps.map((s) => s.music ?? 'cook'), 'party'], id);
    await w.T.run(5400); assert.equal(songs().at(-1), 'night');
    w.hold(); await w.T.run(400); await w.done('unlocked'); await w.done('more'); assert.equal(songs().at(-1), 'title');
  }
  w.settings.set('music', false); w.settings.set('music', true); assert.deepEqual(w.log.filter((l) => l.startsWith('musicOn')), ['musicOn:false', 'musicOn:true']);
});
test('시험용 바로 가기: 요리와 variant 를 고르고 앞 단계 결과를 채운다', async () => {
  const w = world(); await w.start();
  for (const id of IDS) for (let v = 0; v < 4; v++) {
    w.flow.goto('share', { recipe: id, variant: v }); await w.T.run(400);
    assert.deepEqual([w.flow.state.recipe, w.flow.state.variant, w.flow.state.stepId], [id, v, 'share']);
    assert.deepEqual(w.last().config, resolveRecipe(data(id), v).steps.at(-1)); assert.equal(w.flow.dish.portionsLeft, 4);
  }
  assert.deepEqual(w.settings.get('plays'), {});
});
test('시험용 바로 가기: 첫 단계도 고른 variant 로 열린다', async () => {
  const w = world(); await w.start(); w.flow.goto('pick', { recipe: 'juice', variant: 2 }); await w.T.run(400);
  assert.deepEqual([w.flow.state.recipe, w.flow.state.variant, w.flow.state.stepId], ['juice', 2, 'pick']); assert.deepEqual(w.settings.get('plays'), {});
});
test('시험용으로 채운 주스와 케이크', () => {
  const j = resolveRecipe(data('juice'), 1), cup = sampleDish(j, j.steps.length), blend = j.steps.find((s) => s.id === 'blend');
  assert.equal(cup.base, 'cup'); assert.equal(cup.juice, mixColor(blend.items.map((i) => i.color))); assert.equal(cup.cups.length, 4);
  for (const c of cup.cups) { assert.equal(c.level, 1); assert.equal(c.color, cup.juice); assert.ok(blend.items.some((i) => i.id === c.garnish)); }
  const k = resolveRecipe(data('cake'), 2), cake = sampleDish(k, k.steps.length);
  assert.deepEqual([cake.base, cake.stage, cake.layers.map((l) => l.kind), cake.layers[0].color], ['cake', 'baked', ['fill', 'items'], '#8A5638']);
});
