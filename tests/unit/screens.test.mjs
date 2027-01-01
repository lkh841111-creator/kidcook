import test from 'node:test';
import assert from 'node:assert/strict';
import { makeQuestion, questionText, observe, offlineText, versionText } from '../../js/screens/parent.js';
import { limitText } from '../../js/screens/guide.js';
import { snoreGain } from '../../js/screens/rest.js';
import { finishPlan } from '../../js/screens/finish.js';
import { layout } from '../../js/core/layout.js';
import { readFileSync } from 'node:fs';

test('보호자 확인: 서로 다른 숫자 셋, 앞 문제와 자리마다 다름', () => {
  let prev = [];
  for (let i = 0; i < 3000; i++) {
    const q = makeQuestion(Math.random, prev);
    assert.equal(new Set(q).size, 3);
    assert.ok(q.every((n, k) => Number.isInteger(n) && n >= 1 && n <= 9 && n !== prev[k]));
    prev = q;
  }
  for (const r of [0, 0.999999, 1]) assert.equal(new Set(makeQuestion(() => r)).size, 3);
});
test('보호자 확인: 조사', () => {
  assert.equal(questionText([7, 2, 5]), '칠, 이, 오를 차례로 누르세요');
  const last = (n) => questionText([n === 1 ? 2 : 1, 3, n]).match(/([을를]) /)[1];
  assert.equal([1, 2, 3, 4, 5, 6, 7, 8, 9].map(last).join(''), '을를을를를을을을를');
});
test('관찰 요약: 최근 기록, 없는 단계는 줄표', () => {
  const steps = [{ id: 'prep' }, { id: 'sauce' }];
  assert.deepEqual(observe(steps, [{ id: 'prep', lastMs: 37600, lastAssists: 2, assists: 5 }]), [
    { label: '썰기', sec: '38', help: '2' }, { label: '소스', sec: '–', help: '–' }]);
});
test('관찰 요약: 모든 요리의 모든 단계에 우리말 이름이 있다', () => {
  for (const id of ['pizza', 'juice', 'cake']) {
    const { steps } = JSON.parse(readFileSync(new URL(`../../data/${id}.json`, import.meta.url)));
    for (const r of observe(steps, [])) assert.match(r.label, /^[가-힣 ]+$/, `${id} ${r.label}`);
  }
});
test('상태 문구', () => {
  assert.match(offlineText({ supported: false }), /쓸 수 없/);
  assert.match(offlineText({ supported: true, offlineReady: true }), /준비됨/);
  assert.match(offlineText({ supported: true, offlineReady: false }), /아직/);
  assert.match(versionText({ waiting: true }, 'v1'), /새 버전/);
  assert.match(versionText({ waiting: false }, 'v1'), /v1/);
  assert.match(limitText(1), /1판/); assert.doesNotMatch(limitText(0), /0/);
});
test('코골이는 점점 작아지다 멎음', () => {
  const g = Array.from({ length: 10 }, (_, i) => snoreGain(i + 1));
  assert.equal(g[0], 1);
  assert.ok(g.every((v, i) => !i || v < g[i - 1] || v === 0));
  assert.equal(g.at(-1), 0);
});
test('마무리 그림은 모든 창에서 화면 안', () => {
  for (const [W, H] of [[320, 451], [568, 265], [375, 550], [402, 700], [402, 874], [440, 780], [750, 340], [830, 380], [1024, 1290], [1366, 950]]) {
    const p = finishPlan(layout(W, H).finish.art, W, H);
    assert.ok(p.x >= -1 && p.x + p.U * p.k <= W + 1 && p.y >= 15 && p.y + p.V * p.k <= H - 15, `${W}x${H}`);
    if (p.tall) assert.ok(p.y >= 60);
  }
});
