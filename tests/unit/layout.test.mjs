import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { LOCK, layout, smallMode, supported } from '../../js/core/layout.js';

// layout.fixture.json 은 기획 검산에 쓴 파이썬 코드(plan/check/layout.py)가 낸 80개 창의 값
const cases = JSON.parse(readFileSync(new URL('./layout.fixture.json', import.meta.url)));
const v = (r) => r && [r.x, r.y, r.w, r.h];

// 양쪽이 700 이상인 창(아이패드)은 검토 뒤 그림 상한을 키웠으므로 아래 격자 시험이 규칙을 지키는지 본다
test('파이썬 검산 코드와 같은 값', () => {
  for (const [W, H, mode, py] of cases) {
    if (Math.min(W, H) >= 700) continue;
    const L = layout(W, H);
    const js = {
      1: { content: L.guide.content, ok: L.guide.ok }, 2: L.title, 3: L.prep, 4: L.sauce, 6: L.bake,
      5: { pizza: L.topping.pizza, ...name('tray', L.topping.tray) },
      7: { ...name('friend', L.share.friends), ...name('slice', L.share.slices) },
      8: L.finish, 9: { art: L.rest.art, ...name('b', L.rest.buttons) },
      '10a': { close: L.gate.close, title: L.gate.title, q: L.gate.q, ...Object.fromEntries(L.gate.keys.map((k, n) => [`d${n % 3}${Math.floor(n / 3)}`, k])) },
      11: name('c', L.select.cards), '12a': L.error,
    };
    assert.equal(L.mode, mode, `${W}x${H}`);
    for (const [scr, list] of Object.entries(py)) {
      assert.equal(Object.keys(js[scr]).length, list.length, `${W}x${H} ${scr}`);
      for (const [n, ...r] of list) assert.deepEqual(v(js[scr][n]), r, `${W}x${H} ${scr}.${n}`);
    }
  }
});
const name = (p, list) => Object.fromEntries(list.map((r, i) => [p + i, r]));

function gridCheck(screens) {
  const flat = (o) => Object.values(o).flat();
  for (let W = 320; W <= 1376; W += 11) for (let H = 265; H <= 1376; H += 11) {
    if (!supported(W, H)) continue;
    const L = layout(W, H), min = W >= H && H < 296 ? 112 : 128;
    for (const s of screens) {
      const E = flat(L[s]).concat(['guide', 'gate', 'error'].includes(s) ? [] : [LOCK]);
      E.forEach((a, i) => {
        assert.ok(a.x >= 16 && a.y >= 16 && a.x + a.w <= W - 16 && a.y + a.h <= H - 16, `${W}x${H} ${s} 이탈`);
        if (a.kind === 'child') assert.ok(Math.min(a.w, a.h) >= min, `${W}x${H} ${s} 작음 ${a.w}`);
        for (const b of E.slice(0, i)) {
          const gap = Math.max(a.x - b.x - b.w, b.x - a.x - a.w, a.y - b.y - b.h, b.y - a.y - a.h);
          assert.ok(gap >= 8, `${W}x${H} ${s} 간격 ${gap}`);
        }
      });
    }
  }
}
test('지원하는 모든 창에서 화면 이탈, 간격, 최소 크기를 지킨다', () => {
  gridCheck(['guide', 'title', 'prep', 'sauce', 'topping', 'bake', 'share', 'finish', 'gate', 'select', 'error']);
});
test('수확 배치도 모든 창에서 규칙을 지킨다', () => gridCheck(['pick']));

test('수확: 심은 것 셋과 바구니가 같은 크기로 들어가고, 세로와 넉넉한 가로에서는 128px 이상', () => {
  for (let W = 320; W <= 1376; W += 7) for (let H = 265; H <= 1376; H += 7) {
    if (!supported(W, H)) continue;
    const { spots, basket } = layout(W, H).pick, all = [...spots, basket], at = `${W}x${H}`;
    assert.equal(spots.length, 3); assert.equal(new Set(all.flatMap((r) => [r.w, r.h])).size, 1, at);
    if (H > W || W >= 620 || H >= 296) assert.ok(basket.w >= 128, `${at} ${basket.w}`); // 더 작은 가로 창은 자리가 모자라 112px 이상
  }
  // 시험 기종(홈 화면 앱, Safari 세로·가로)의 한 칸 크기
  for (const [W, H, c] of [[402, 700, 181], [440, 780, 200], [750, 340, 160], [830, 380, 180], [1024, 1290, 440], [1366, 950, 440]]) assert.equal(layout(W, H).pick.basket.w, c, `${W}x${H}`);
});

test('지원 최소 창과 화면 부족 배치', () => {
  assert.ok(supported(320, 451) && supported(568, 265));
  assert.ok(!supported(319, 451) && !supported(320, 450) && !supported(567, 265) && !supported(568, 264));
  assert.deepEqual([smallMode(560, 240), smallMode(300, 400), smallMode(299, 400), smallMode(559, 239)], [1, 2, 3, 3]);
});
