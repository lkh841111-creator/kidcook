import test from 'node:test';
import assert from 'node:assert/strict';
import { LOOPABLE, SFX_NAMES, SR, renderSfx } from '../../js/core/sfx.js';
const OLD = 'squish soft crunch swish pop bell sizzle ding munch snore greet tap tada whoosh boing';
const NEW = 'pluck thud splash bubble squeak cluck moo knead whirl pour clink stir blow sparkle cheer giggle slurp poof crack page';
test('효과음 35종: 길이, 최대값, 깨짐 없음, 이음매', () => {
  assert.deepEqual([...SFX_NAMES].sort(), `${OLD} ${NEW}`.split(' ').sort());
  for (const n of SFX_NAMES) {
    const x = renderSfx(n), sec = x.length / SR;
    let peak = 0, jump = 0, sum = 0;
    for (let i = 0; i < x.length; i++) { assert.ok(Number.isFinite(x[i]), n); sum += x[i]; peak = Math.max(peak, Math.abs(x[i])); if (i) jump = Math.max(jump, Math.abs(x[i] - x[i - 1])); }
    assert.ok(peak > 0.15 && peak <= 0.501, `${n} 최대 ${peak}`);
    assert.ok(sec > 0.1 && sec < 2.6, `${n} 길이 ${sec}`);
    assert.ok(jump < 0.3, `${n} 튐 ${jump}`);
    assert.ok(Math.abs(sum / x.length) < 1e-3, `${n} 치우침`);
    if (!LOOPABLE.has(n)) assert.ok(Math.abs(x[0]) < 0.01 && Math.abs(x.at(-1)) < 0.01, `${n} 끝이 0 이 아님`);
    else assert.ok(Math.abs(x[0] - x.at(-1)) <= jump, `${n} 이음매 ${x[0] - x.at(-1)}`);
  }
});
test('누르면 바로 들린다: 0.1초 안에 소리가 커진다', () => {
  for (const n of SFX_NAMES) {
    if (['snore', 'swish', 'whoosh', 'stir', 'slurp', 'knead'].includes(n)) continue; // 스르르 시작하는 소리
    const x = renderSfx(n).subarray(0, SR / 10);
    assert.ok(x.some((v) => Math.abs(v) > 0.1), n);
  }
});
