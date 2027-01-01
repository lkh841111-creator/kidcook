import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { arcPoints, byDistance, lerpColor, slots, spareRect } from '../../js/steps/kit2.js';
import { basketAt, bearSpot, createPicks, marchPoints, plantAt } from '../../js/steps/pick.js';
import { createWash } from '../../js/steps/wash.js';
import { kneadLook, tossAt } from '../../js/steps/knead.js';
import { createMix, turnBy } from '../../js/steps/mix.js';
import { blendLook, ribbons } from '../../js/steps/blend.js';
import { aimAt, createCups, jugPose, pourPose } from '../../js/steps/pour.js';
import { cakeOf, cakeRect, sideItems, nearestLit } from '../../js/steps/candle.js';
import { layout } from '../../js/core/layout.js';
import { mixColor } from '../../js/core/recipe.js';

const SIZES = [[402, 700], [750, 340], [1366, 950], [1024, 1290], [375, 550]];
const data = (id) => JSON.parse(readFileSync(new URL(`../../data/${id}.json`, import.meta.url)));

test('포물선은 출발점에서 시작해 도착점에서 끝나고 가운데가 솟는다', () => {
  const a = arcPoints(-100, 60, 80, { n: 10 });
  assert.deepEqual([a[0].x, a[0].y, a[10].x], [-100, 60, -0]);
  assert.ok(Math.abs(a[10].y) < 1e-9 && a[5].y === 30 - 80);
});
test('옆자리 칸은 가운데 물건과 겹치지 않고 화면 안에 있다', () => {
  for (const [W, H] of SIZES) {
    const d = layout(W, H).sauce.dough, s = spareRect(W, H, d);
    assert.ok(s, `${W}x${H}`);
    for (const c of slots(s, 3)) {
      assert.ok(c.x >= 0 && c.y >= 0 && c.x + c.w <= W && c.y + c.h <= H && c.w >= 48);
      assert.ok(W > H ? c.x >= d.x + d.w : c.y >= d.y + d.h);
    }
  }
});
test('색과 가까운 순서', () => {
  assert.equal(lerpColor('#000000', '#FFFFFF', 0.5), '#808080');
  assert.deepEqual(byDistance([{ x: 9, y: 0 }, { x: 1, y: 0 }, { x: 4, y: 0 }], { x: 0, y: 0 }), [1, 2, 0]);
});
test('수확: 자리마다 taps 번, 다 딴 자리는 세지 않는다', () => {
  const p = createPicks(['a', 'b', 'c'], 2);
  assert.deepEqual([p.tap(0), p.left(0), p.tap(0), p.left(0), p.tap(0)], [true, 1, true, 0, false]);
  assert.equal(p.next(), 1);
  for (const i of [1, 1, 2, 2]) p.tap(i);
  assert.ok(p.over && p.total === 6 && p.next() === -1);
  for (const [W, H] of SIZES) { const r = layout(W, H).pick, b = bearSpot(W, H, r.spots, r.basket); assert.ok(b.w >= 80 && b.y >= 0 && b.x + b.w * 0.87 <= W, `${W}x${H}`); }
});
test('씻기: 어디를 눌러도 taps 번이면 모두 깨끗하고 매번 흙이 준다', () => {
  for (const taps of [3, 7, 9, 10]) {
    const w = createWash(3, taps); let same = 0;
    for (let i = 0; i < taps; i++) if (!w.tap([1, 0, 2]).length) same++;
    assert.ok(w.over && w.dirt.every((d) => d === 0) && same <= Math.max(0, taps - 9));
    assert.deepEqual(w.tap([0, 1, 2]), []);
  }
});
test('반죽: 톡마다 모습이 다르고, 던진 반죽은 손으로 돌아온다', () => {
  const seen = new Set(Array.from({ length: 7 }, (_, n) => JSON.stringify(kneadLook(n, 6))));
  assert.equal(seen.size, 7);
  assert.equal(kneadLook(6, 6).level, 5);
  for (const t of [0, 1]) assert.ok(Math.abs(tossAt(t).up) < 1e-9);
  assert.equal(tossAt(1).turn % 360, 0);
});
test('섞기: 셋을 넣은 뒤 taps 번', () => {
  const m = createMix(3, 6), log = Array.from({ length: 10 }, () => m.tap());
  assert.deepEqual(log, ['add', 'add', 'add', ...Array(6).fill('stir'), null]);
  assert.ok(m.over && m.t === 1);
  assert.ok(Math.abs(turnBy(3, -3) - (Math.PI * 2 - 6)) < 1e-9);
});
test('갈기: 마지막 색은 mixColor, 덩어리는 사라지고 차오른다', () => {
  const r = data('juice'), { items } = r.steps.find((s) => s.type === 'blend');
  const look = [1, 2, 3, 4, 5].map((n) => blendLook(items, n / 5));
  assert.equal(look[4].color, mixColor(items.map((i) => i.color)));
  assert.deepEqual(look[4].chunks, []);
  assert.equal(new Set(look.map((l) => l.color)).size, 5);
  for (let i = 1; i < 5; i++) assert.ok(look[i].level > look[i - 1].level && look[i].chunks.length <= look[i - 1].chunks.length);
});
test('따르기: 컵마다 두 번, 차오르는 중의 톡은 세지 않는다', () => {
  const c = createCups(4);
  assert.deepEqual([c.tap(0), c.tap(0)], ['fill', null]);
  c.filled(0);
  assert.deepEqual([c.tap(0), c.tap(0), c.steps, c.next()], ['top', null, 2, 1]);
  for (const i of [1, 2, 3]) { c.tap(i); c.filled(i); c.tap(i); }
  assert.ok(c.over && c.steps === 8);
  const p = pourPose({ x: 0, y: 0, w: 200, h: 240 }, { x: 50, y: 60 }, 1, 0, { x: -80, y: -70 });
  assert.deepEqual(p, { x: 30, y: 10 });
});
test('촛불: 켜진 것 중 가장 가까운 초, 케이크는 바른 크림과 올린 토핑', () => {
  const s = [{ x: 0, y: 0 }, { x: 10, y: 0 }, { x: 20, y: 0 }];
  assert.equal(nearestLit(s, [true, false, true], { x: 11, y: 0 }), 2);
  assert.equal(nearestLit(s, [false, false, false], { x: 0, y: 0 }), -1);
  assert.deepEqual(cakeOf({ layers: [{ kind: 'fill', color: '#FFB9C8' }, { kind: 'items', items: [{ id: 'kiwi' }, { id: 'star' }, { id: 'kiwi' }] }] }), { color: '#FFB9C8', items: ['kiwi', 'star', 'kiwi', 'kiwi'] });
  assert.ok(cakeOf({ layers: [] }).color);
});
test('배치: 한 줄 밭에서 곰은 바구니 위쪽에 서고, 행진은 화면 밖에서 끝난다', () => {
  const r = layout(750, 340).pick, b = basketAt(750, 340, r.spots, r.basket), p = bearSpot(750, 340, r.spots, r.basket);
  assert.ok(p.y + p.h <= b.y && b.y + b.h <= 340 && p.y >= 0);
  const m = marchPoints(-700, 40, 6, 20).at(-1);
  assert.deepEqual([m.t, m.x, m.y], [1, -700, 40]);
});
test('갈기: 덜 섞인 띠는 점점 가늘어지다 사라진다', () => {
  const it = [{ color: '#AA0000' }, { color: '#00AA00' }, { color: '#0000AA' }], w = [0, 0.2, 0.4, 0.6, 0.8].map((t) => ribbons(it, t, 0)[0].w);
  for (let i = 1; i < 5; i++) assert.ok(w[i] < w[i - 1]);
  assert.deepEqual(ribbons(it, 1, 0), []);
});
test('따르기와 촛불: 위쪽이 좁은 창에서도 주전자와 불꽃이 잘리거나 자막에 닿지 않는다', () => {
  const t = layout(750, 340).topping.tray;
  assert.ok(aimAt(t[0], 200, 0.5).deg > aimAt(t[2], 200, 0.5).deg);
  const d = layout(750, 340).sauce.dough, c = cakeRect(d, -182);
  assert.ok(c.y + ((-182 + 206) / 412) * c.h >= 61.9 && Math.abs(c.y + c.h - d.y - d.h) < 1e-6);
});
test('케이크 옆모습: 많이 올린 것이 많이 보이고 하나뿐인 것도 보인다', () => {
  assert.deepEqual(sideItems([]), []);
  const a = sideItems(['star', ...Array(9).fill('kiwi'), 'banana']);
  assert.ok(a.length === 4 && a.filter((x) => x === 'kiwi').length === 2 && a.includes('star') && a.includes('banana'));
});
test('따르기: 기울인 주전자 네 귀가 화면 안에 있다 / 수확 그림은 자막 아래', () => {
  for (const [W, H] of [...SIZES, [667, 320]]) {
    const L = layout(W, H), r = L.topping.pizza, w = (r.h * 0.68 * 200) / 240, box = { x: r.x + r.w * 0.98 - w, y: r.y + r.h * 0.3, w, h: r.h * 0.68 };
    L.topping.tray.forEach((c, i) => {
      const k = Math.min(1, (c.w * 0.62) / w), p = jugPose(c, box, k, i % 2 === 1), a = (p.deg * Math.PI) / 180, s = (w / 200) * k;
      for (const [x, y] of [[-94, -106], [60, -102], [102, -20], [66, 104], [-60, 104]]) {
        const X = (i % 2 ? -x : x) * s, Y = y * s, gx = box.x + w / 2 + p.x + X * Math.cos(a) - Y * Math.sin(a), gy = box.y + box.h / 2 + p.y + X * Math.sin(a) + Y * Math.cos(a);
        assert.ok(gx >= 0 && gx <= W && gy >= 0 && gy <= H, `${W}x${H} 컵${i} ${gx.toFixed(0)},${gy.toFixed(0)}`);
      }
    });
    for (const c of L.pick.spots) { const q = plantAt(W, H, c); assert.ok(q.y >= 61 && q.y + q.h === c.y + c.h && q.w >= 80); }
  }
});
