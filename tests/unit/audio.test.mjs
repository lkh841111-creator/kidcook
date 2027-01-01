import test from 'node:test';
import assert from 'node:assert/strict';
import { createAudio } from '../../js/core/audio.js';
import { LINES } from '../../js/core/lines.js';

const node = () => ({ connect() {}, disconnect() {}, gain: { value: 1, setTargetAtTime() {}, setValueAtTime() {}, linearRampToValueAtTime() {}, cancelScheduledValues() {} }, threshold: {}, knee: {}, ratio: {}, attack: {}, release: {}, playbackRate: {} });
class AC {
  constructor() { this.state = 'running'; this.t0 = performance.now(); this.destination = {}; }
  get currentTime() { return (performance.now() - this.t0) / 1000; }
  createGain() { return node(); }
  createDynamicsCompressor() { return node(); }
  createBuffer(c, n, sr) { const d = new Float32Array(n); return { duration: n / sr, getChannelData: () => d }; }
  createBufferSource() { const s = { ...node(), start() { if (s.buffer && !s.loop) s.t = setTimeout(() => s.onended?.(), s.buffer.duration * 1000); }, stop() { clearTimeout(s.t); } }; return s; }
  resume() { return Promise.resolve(); } suspend() { return Promise.resolve(); } close() { return Promise.resolve(); }
}
const wait = (ms) => new Promise((ok) => setTimeout(ok, ms));

test('소리를 낼 수 없어도 자막은 나오고 promise 는 바로 끝난다', async () => {
  const log = [], a = createAudio({ win: {}, onLine: (l) => log.push(l) });
  assert.equal(await a.voice('v01'), false);
  assert.deepEqual(log, [{ id: 'v01', text: LINES.v01, who: 'bear' }]);
  a.stopVoice();
  assert.equal(log.at(-1), null);
  a.setHeld(true);
  assert.equal(await a.voice('v02'), false);
  assert.equal(log.length, 2, '멈춘 동안은 자막도 없다');
});
test('옹알이: 말이 끝나면 resolve, 자막은 더 남고 다음 문장은 이어진다', async () => {
  const log = [], a = createAudio({ win: { AudioContext: AC }, onLine: (l) => log.push(l && l.id) });
  a.unlock();
  const t = performance.now();
  assert.equal(await a.voice('v02'), true);
  assert.ok(performance.now() - t < 1400);
  assert.deepEqual(log, ['v02'], '아직 자막이 남아 있다');
  const p = a.voice('v01');
  assert.equal(a.voice('v01'), p, '같은 문장은 하나로');
  assert.equal(a.state().speaking, 'v01');
  assert.equal(a.state().voice, 'babble');
  await p;
  await wait(1500);
  assert.deepEqual(log, ['v02', 'v01']);
  await wait(450);
  assert.deepEqual(log, ['v02', 'v01', null]);
  const q = a.voice('v03');
  await wait(50);
  a.setHeld(true);
  assert.equal(await q, false);
  assert.equal(log.at(-1), null, '멈추면 자막도 내린다');
});
test('음악은 소리 끔, 배경음악 끔, 멈춤, 가려짐을 따른다', () => {
  const a = createAudio({ win: { AudioContext: AC } }), on = () => a.state().music.playing;
  a.music('cook');
  assert.equal(on(), null);
  a.unlock();
  assert.equal(on(), 'cook');
  a.setMusicEnabled(false); assert.equal(on(), null);
  a.setMusicEnabled(true); assert.equal(on(), 'cook');
  a.setHeld(true); assert.equal(on(), null);
  a.setHeld(false); assert.equal(on(), 'cook');
  a.setEnabled(false); assert.equal(on(), null);
  a.setEnabled(true); assert.equal(on(), 'cook');
  a.setHidden(true); assert.equal(on(), null);
  a.setHidden(false); assert.equal(on(), 'cook');
  a.music(null); assert.equal(on(), null);
});
