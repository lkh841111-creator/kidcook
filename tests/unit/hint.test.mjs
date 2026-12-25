import test from 'node:test';
import assert from 'node:assert/strict';
import { createHint } from '../../js/core/hint.js';

function make(opt = {}) {
  let t = 0; const log = [];
  const h = createHint({
    now: () => t * 1000, intro: () => log.push([t, 'intro']), demo: () => log.push([t, 'demo']),
    hintVoice: () => log.push([t, 'voice']), assist: (n) => { log.push([t, 'assist' + n]); opt.inAssist?.(h); }, ...opt,
  });
  const run = (to) => { while (t < to) { t = +(t + 0.25).toFixed(2); h.tick(); } };
  return { h, log, run, at: (x) => { t = x; } };
}

test('첫 판: 시작 시범, 8초 반복, 20초부터 15초마다 대신', () => {
  const { h, log, run } = make({ firstRound: true });
  h.start(); run(51);
  assert.deepEqual(log, [[0, 'intro'], [0, 'demo'], [8, 'voice'], [8, 'demo'], [20, 'assist1'], [35, 'assist2'], [50, 'assist3']]);
  assert.equal(h.assists, 3);
});
test('둘째 판부터는 시작 때 음성만', () => {
  const { h, log } = make(); h.start();
  assert.deepEqual(log, [[0, 'intro']]);
});
test('진전이 있으면 0부터, 만지기만 해서는 그대로', () => {
  const { h, log, run } = make(); h.start(); run(19); h.touch(); run(19.75); h.progress(); run(27.5);
  assert.equal(h.assists, 0);
  run(27.75); assert.deepEqual(log.at(-1), [27.75, 'demo']);
  run(39.75); assert.deepEqual(log.at(-1), [39.75, 'assist1']);
});
test('곰이 대신 하는 중에 부른 progress 는 세지 않는다', () => {
  const { h, log, run } = make({ inAssist: (x) => x.progress() }); h.start(); run(36);
  assert.deepEqual(log.slice(-2), [[20, 'assist1'], [35, 'assist2']]);
});
test('pause 동안 멈추고, 겹쳐 불러도 된다', () => {
  const { h, log, run } = make(); h.start(); run(5); h.pause(true); h.pause(true); run(30); h.pause(false); run(40); h.pause(false);
  run(42.75); assert.equal(log.length, 1);
  run(43); assert.deepEqual(log.at(-1), [43, 'demo']);
});
test('start 전과 stop 뒤에는 아무것도 하지 않는다', () => {
  const { h, log, run } = make(); run(60); assert.equal(log.length, 0); h.start(); h.stop(); run(120); assert.equal(log.length, 1);
});

test('시작 전에 이미 만졌으면 첫 시범을, 진전이 있으면 안내 말도 생략한다', () => {
  { const { h, log } = make({ firstRound: true }); h.touch(); h.start(); assert.equal(log.length, 1); }
  { const { h, log } = make({ firstRound: true }); h.progress(); h.touch(); h.start(); assert.equal(log.length, 0); }
});
test('끌고 있는 동안에는 8초 시범을 미룬다', () => {
  let busy = true;
  const { h, log, run } = make({ busy: () => busy }); h.start(); run(10); assert.equal(log.length, 1);
  busy = false; run(10.5); assert.ok(log.length > 1);
});
