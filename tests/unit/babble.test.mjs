import test from 'node:test';
import assert from 'node:assert/strict';
import { BABBLE_SR, VOICES, babble, parse, plan } from '../../js/core/babble.js';
import { LINES, WHO } from '../../js/core/lines.js';

test('한글을 음절과 억양 단위로 푼다', () => {
  const [a, b] = parse('안녕! 코 잔다?');
  assert.equal(a.end, '!'); assert.equal(b.end, '?');
  assert.deepEqual(b.words.map((w) => w.length), [1, 2]);
  const { onset, vowel, coda } = a.words[0][0]; // 안
  assert.deepEqual([onset, vowel, coda], [11, 0, 4]);
  assert.equal(parse('후~')[0].words[0][0].long, 1);
  assert.deepEqual(parse('abc 123'), []);
  assert.ok(babble('').length > 0); // 글이 없어도 깨지지 않는다
});
test('말의 빠르기와 끝 억양', () => {
  for (const who of Object.keys(VOICES)) {
    const body = plan('우리 같이 놀러 가자.', who).syllables.slice(0, -1);
    for (const s of body) assert.ok(s.d > 0.065 && s.d < 0.12, `${who} ${s.ch} ${s.d}`);
  }
  const end = (t) => plan(t).syllables.at(-1);
  assert.ok(end('같이 가자?').glide > 3, '물음표는 올라간다');
  assert.ok(end('같이 가자!').pitch > end('같이 가자.').pitch + 4, '느낌표는 높게 끝난다');
  assert.ok(VOICES.bear.f0 < VOICES.rabbit.f0);
});
test('모든 문장: 크기가 고르고 깨지거나 따갑지 않다', () => {
  const level = [];
  for (const [id, text] of Object.entries(LINES)) {
    const x = babble(text, WHO[id]);
    let peak = 0, e = 0, sum = 0, hi = 0, lo = 0;
    const k = 1 - Math.exp((-2 * Math.PI * 2000) / BABBLE_SR);
    for (const v of x) { assert.ok(Number.isFinite(v), id); peak = Math.max(peak, Math.abs(v)); e += v * v; sum += v; lo += k * (v - lo); hi += (v - lo) ** 2; }
    assert.ok(peak > 0.3 && peak < 0.65, `${id} 최대 ${peak}`);
    assert.ok(Math.abs(sum / x.length) < 1e-3, id);
    assert.ok(Math.abs(x[0]) < 0.01 && Math.abs(x.at(-1)) < 0.01, id);
    assert.ok(hi / e < 0.25, `${id} 높은 소리 ${hi / e}`);
    assert.ok(x.length / BABBLE_SR > 0.4 && x.length / BABBLE_SR < 2.6, id);
    level.push(10 * Math.log10(e / x.length));
  }
  assert.ok(Math.max(...level) - Math.min(...level) < 4, '문장 사이 크기 차이');
  assert.deepEqual(babble(LINES.v01), babble(LINES.v01)); // 늘 같은 소리
});
