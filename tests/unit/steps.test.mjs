import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createCuts, bowlSlot } from '../../js/steps/tapPrep.js';
import { createCoverage } from '../../js/steps/spread.js';
import { bellState, clampSpot, freeSpot } from '../../js/steps/place.js';
import { bubbleSpots } from '../../js/steps/cook.js';
import { pickFriend, pickSlice, toppingsIn } from '../../js/steps/serve.js';
import { dishItems, renderDish, setLayer, sortItems } from '../../js/steps/dishView.js';
import { bowl, prep } from '../../js/art/index.js';
import { layout } from '../../js/core/layout.js';
import { newDish } from '../../js/core/recipe.js';

const recipe = JSON.parse(fs.readFileSync(new URL('../../data/pizza.json', import.meta.url)));
const cfg = (type) => recipe.steps.find((s) => s.type === type);
const rng = (s) => () => (s = (s * 16807) % 2147483647) / 2147483647;

test('① 아홉 번 톡이면 끝나고, 톡마다 모습이 바뀐다', () => {
  const c = createCuts(cfg('tapPrep').items), log = [];
  assert.equal(c.max, 9);
  for (let i = 0; i < 9; i++) log.push(c.tap());
  assert.deepEqual(log.map((r) => r.cut), [1, 2, 3, 1, 2, 3, 1, 2, 3]);
  assert.deepEqual(log.filter((r) => r.last).map((r) => r.item.id), ['tomato', 'mushroom', 'paprika']);
  assert.deepEqual(log.map((r) => r.over), [...Array(8).fill(false), true]);
  assert.equal(c.tap(), null);
  assert.equal(c.total, 9);
});
test('① 톡 수가 다른 재료도 마지막에 다 갈라진다', () => {
  for (const taps of [1, 2, 4, 5]) {
    const c = createCuts([{ id: 'x', taps }]);
    let r; for (let i = 0; i < taps; i++) r = c.tap();
    assert.ok(r.over && r.cut === 3);
  }
});
test('① 그릇에 담긴 재료는 썬 조각 모음(prep 3)으로 보이고 자리표는 사라진다', () => {
  const empty = bowl(370, 128, []), one = bowl(370, 128, ['tomato']);
  assert.ok(!empty.includes('a-part'));
  assert.equal(one.split('a-part').length, prep('tomato', 3).split('a-part').length);
  assert.ok(!one.includes('a-fill'));
});
test('① 그릇 자리는 그릇 안', () => {
  for (const [w, h] of [[402, 700], [750, 340], [1024, 1290], [320, 451]]) {
    const b = layout(w, h).prep.bowl;
    for (let i = 0; i < 3; i++) { const p = bowlSlot(b, i); assert.ok(p.x > b.x + 20 && p.x < b.x + b.w - 20 && p.y > b.y + 20 && p.y < b.y + b.h - 20); }
  }
});

test('② 어디든 같은 곳만 눌러도 6~8번 톡에 85%를 넘고, 매번 정한 만큼 늘어난다', () => {
  const { tapBrush, minGain, completeAt } = cfg('spread');
  assert.ok(completeAt >= 0.85 && createCoverage().tap(0, 0, tapBrush * 200, minGain).gain < 0.2, '한 번에 너무 많이 덮임');
  for (const [x, y] of [[0, 0], [150, 0], [-190, 40], [0, -200], [110, 110], [400, -400]]) {
    const c = createCoverage();
    let n = 0;
    while (c.ratio < completeAt) {
      const before = c.ratio, r = c.tap(x, y, tapBrush * 200, minGain);
      n++;
      assert.ok(c.ratio - before >= minGain - 1e-9 || c.ratio === 1);
      assert.ok(r.flows.every((f) => Math.hypot(f.x, f.y) < 170));
    }
    assert.ok(n <= 8, `${x},${y}: ${n}`);
    assert.ok(n >= 6, `너무 빨리 끝남 ${n}`);
  }
});
test('② 이미 덮은 곳은 다시 세지 않고, 문지르면 줄로 덮인다', () => {
  const c = createCoverage();
  assert.ok(c.mark(0, 0, 60) > 0);
  assert.equal(c.mark(0, 0, 60), 0);
  assert.ok(c.line({ x: -150, y: 0 }, { x: 150, y: 0 }, 46) > 0.2);
  c.fill(); assert.equal(c.ratio, 1); assert.equal(c.nearestEmpty(0, 0), null);
  assert.deepEqual(c.flow(0, 0, 0.09), { gain: 0, stamps: [] });
});

test('③ 종의 세 상태', () => {
  const { next } = cfg('place');
  assert.deepEqual([0, 4, 5, 7, 8, 24].map((n) => bellState(n, next)), ['dim', 'dim', 'on', 'on', 'glow', 'glow']);
});
test('③ 피자 밖에 놓아도 안쪽 가까운 자리', () => {
  assert.deepEqual(clampSpot(0.2, -0.3), { x: 0.2, y: -0.3 });
  const p = clampSpot(3, 4, 0.67);
  assert.ok(Math.abs(Math.hypot(p.x, p.y) - 0.67) < 1e-9 && p.x > 0 && p.y > 0);
});
test('③ 빈자리: 24개까지 피자 안, 앞의 열두 개는 서로 충분히 떨어짐', () => {
  for (let seed = 1; seed < 40; seed++) {
    const r = rng(seed * 991), a = [];
    for (let i = 0; i < 24; i++) {
      const p = freeSpot(a, r);
      assert.ok(Math.hypot(p.x, p.y) <= 0.701);
      const near = Math.min(9, ...a.map((t) => Math.hypot(t.x - p.x, t.y - p.y)));
      assert.ok(near > (i < 12 ? 0.28 : 0.12), `${i}: ${near}`);
      a.push(p);
    }
  }
});

test('④ 거품은 치즈 자리에만, 치즈가 없으면 소스 거품', () => {
  const b = bubbleSpots([{ id: 'cheese', x: 0.3, y: 0 }, { id: 'mushroom', x: -0.5, y: 0 }]);
  assert.ok(b.length && b.every((s) => s.kind === 'cheese' && s.x > 0));
  assert.ok(bubbleSpots([]).every((s) => s.kind === 'sauce'));
});

test('⑤ 톡은 못 먹은 친구에게 먼저, 모두 먹었으면 가까운 친구에게', () => {
  for (const [w, h] of [[390, 664], [750, 340], [1024, 1290]]) {
    const { friends } = layout(w, h).share, p = { x: friends[0].x, y: friends[0].y };
    assert.equal(pickFriend([0, 0, 0, 0], p, friends), 0);
    const fed = [0, 0, 0, 0];
    for (let i = 0; i < 4; i++) { const f = pickFriend(fed, p, friends); assert.equal(fed[f], 0); fed[f]++; }
    assert.deepEqual(fed, [1, 1, 1, 1]);
    assert.equal(pickFriend(fed, p, friends), 0);
  }
});
test('⑤ 빈 접시는 남은 조각 가운데 가까운 것', () => {
  const { slices } = layout(390, 664).share;
  assert.equal(pickSlice([true, true, true, true], { x: 0, y: 0 }, slices), 0);
  assert.equal(pickSlice([false, false, true, true], { x: 0, y: 0 }, slices), 2);
  assert.equal(pickSlice([false, false, false, false], { x: 0, y: 0 }, slices), -1);
});
test('⑤ 조각마다 그 자리의 토핑, 다른 종류를 앞에', () => {
  const items = [{ id: 'cheese', x: -0.3, y: -0.3 }, { id: 'cheese', x: -0.4, y: -0.4 }, { id: 'paprika', x: -0.6, y: -0.1 }, { id: 'mushroom', x: 0.3, y: 0.3 }];
  assert.deepEqual(toppingsIn(items, 0), ['cheese', 'paprika', 'cheese']);
  assert.deepEqual([1, 2, 3].map((q) => toppingsIn(items, q)), [[], [], ['mushroom']]);
});

test('요리 그림: 구우면 치즈가 아래, 덜 바른 소스와 upTo', () => {
  const items = [{ id: 'mushroom', x: 0, y: 0, rot: 0 }, { id: 'cheese', x: 0.1, y: 0, rot: 5 }];
  assert.deepEqual(sortItems(items, true).map((i) => i.id), ['cheese', 'mushroom']);
  assert.deepEqual(sortItems(items, false), items);
  const dish = newDish(recipe);
  const bare = renderDish(dish);
  setLayer(dish, { step: 'sauce', kind: 'fill', coverage: 0.5, color: '#D9482B', bakedColor: '#C23F25' });
  assert.equal(renderDish(dish), bare);
  setLayer(dish, { step: 'sauce', kind: 'fill', coverage: 1, color: '#D9482B', bakedColor: '#C23F25' });
  setLayer(dish, { step: 'topping', kind: 'items', items });
  assert.equal(dish.layers.length, 2);
  assert.deepEqual(dishItems(dish), items);
  assert.ok(renderDish(dish).includes('#D9482B'));
  assert.ok(renderDish(dish, { baked: true }).includes('#C23F25'));
  const baked = renderDish(dish, { baked: true });
  assert.ok(baked.indexOf('t-cheese') < baked.indexOf('t-mushroom'));
  assert.ok(!renderDish(dish, { upTo: 'sauce' }).includes('t-cheese'));
});
