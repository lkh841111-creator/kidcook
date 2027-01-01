import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { loadRecipe, mixColor, newDish, resolveRecipe, validateRecipe } from '../../js/core/recipe.js';
import { sampleDish } from '../../js/core/flow.js';
import { layout } from '../../js/core/layout.js';
import { stepRects, stepTypes } from '../../js/steps/registry.js';
const ORDER = {
  pizza: ['pick', 'wash', 'tapPrep', 'knead', 'spread', 'place', 'cook', 'serve'],
  juice: ['pick', 'wash', 'tapPrep', 'blend', 'pour', 'serve'],
  cake: ['pick', 'mix', 'cook', 'spread', 'place', 'candle', 'serve'],
};
const load = (id) => JSON.parse(readFileSync(new URL(`../../data/${id}.json`, import.meta.url)));
const raw = readFileSync(new URL('../../data/pizza.json', import.meta.url), 'utf8');
const pizza = () => JSON.parse(raw);

test('모든 요리와 variant 가 규칙에 맞고 순서가 기획과 같다', () => {
  for (const [id, types] of Object.entries(ORDER)) {
    const r = load(id);
    assert.equal(r.id, id); assert.deepEqual(r.steps.map((s) => s.type), types); assert.equal(r.variants.length, 4);
    assert.deepEqual(validateRecipe(r), []);
    r.variants.forEach((v, n) => {
      assert.deepEqual(validateRecipe(resolveRecipe(r, n)), [], `${id} ${n}`);
      for (const k of Object.keys(v)) assert.ok(r.steps.some((s) => s.id === k), `${id} ${n}: 없는 단계 ${k}`);
    });
  }
});
test('한 판 안에서 재료가 이어진다', () => {
  const ids = (s) => s.items.map((i) => i.id ?? i);
  for (const id of Object.keys(ORDER)) for (let n = 0; n < 4; n++) {
    const steps = resolveRecipe(load(id), n).steps, of = (k) => steps.find((s) => s.id === k), got = ids(of('pick'));
    for (const k of ['wash', 'prep', 'blend', 'mix']) if (of(k)) assert.deepEqual(ids(of(k)), got, `${id} ${n} ${k}`);
    if (of('pour')) assert.ok(of('pour').garnish.every((g) => got.includes(g)));
    if (of('topping')) assert.ok(of('topping').items.every((t) => t === 'cheese' || got.includes(t)), `${id} ${n} topping`);
    assert.equal(new Set(of('share').guests).size, 4, `${id} ${n} 손님 겹침`);
  }
});
test('variants: 돌아가며 덮어쓰고 원본은 그대로', () => {
  const r = load('juice'), before = JSON.stringify(r);
  for (const n of [0, 1, 3, 4, 9]) {
    const x = resolveRecipe(r, n); assert.equal(x.variant, n % 4);
    assert.deepEqual(x.steps[0].items, r.variants[n % 4].pick.items); assert.equal(x.steps[0].taps, r.steps[0].taps); assert.equal(x.steps.length, r.steps.length);
  }
  assert.equal(JSON.stringify(r), before);
  const plain = { ...r, variants: undefined }; assert.equal(resolveRecipe(plain, 5), plain);
});
test('mixColor: 순서와 상관없고, 재료 색조를 따르며 탁하지 않다', () => {
  const rgb = (c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
  assert.equal(mixColor(['#808080', '#808080']).match(/^#(..)\1\1$/)?.length, 2, '회색은 회색으로');
  assert.doesNotThrow(() => mixColor(['#000000']));
  for (const v of load('juice').variants) {
    const c = v.blend.items.map((i) => i.color), m = mixColor(c);
    assert.match(m, /^#[0-9A-F]{6}$/); assert.equal(mixColor([...c].reverse()), m);
    const x = rgb(m), avg = [0, 1, 2].map((k) => c.reduce((s, y) => s + rgb(y)[k], 0) / c.length), rank = (a) => [0, 1, 2].sort((i, j) => a[j] - a[i]);
    assert.deepEqual(rank(x), rank(avg)); assert.ok(Math.max(...x) >= 225); assert.ok((Math.max(...x) - Math.min(...x)) / Math.max(...x) > 0.5, m);
  }
});
test('단계 종류마다 쓰는 배치가 있다', () => {
  const L = layout(402, 700); for (const t of stepTypes) assert.ok(L[stepRects(t)], t);
});
test('잘못된 데이터를 잡는다', () => {
  const bad = (id, k, f) => { const r = load(id); f(r.steps.find((s) => s.id === k), r); const m = validateRecipe(r); assert.ok(m.length > 0, `${id} ${k}: ${f}`); };
  bad('pizza', 'pick', (s) => { s.type = 'fly'; });
  bad('pizza', 'pick', (s) => { s.voice.intro = 'v99'; });
  bad('pizza', 'pick', (s) => { s.place = 'sea'; });
  bad('pizza', 'pick', (s) => { s.items[1] = s.items[0]; });
  bad('pizza', 'wash', (s) => { s.taps = 99; });
  bad('pizza', 'prep', (s) => { s.items[0].sfx = 'boom'; });
  bad('pizza', 'knead', (s) => { s.sfx = 'boom'; });
  bad('pizza', 'sauce', (s) => { s.minGain = 0.05; });
  bad('pizza', 'sauce', (s) => { s.id = 'prep'; });
  bad('pizza', 'topping', (s) => { s.next.glowAt = 99; });
  bad('pizza', 'share', (s) => { s.guests.pop(); });
  bad('juice', 'blend', (s) => { s.items[0].color = 'red'; });
  bad('juice', 'pour', (s) => { s.cups = 3; });
  bad('juice', 'pour', (s) => { s.garnish = []; });
  bad('cake', 'mix', (s) => { delete s.color; });
  bad('cake', 'candle', (s) => { s.count = 9; });
  assert.ok(validateRecipe(null).length);
});
test('읽기 실패는 예외', async () => {
  await assert.rejects(loadRecipe('pizza', { fetcher: async () => ({ ok: false, status: 404 }) }));
  const r = await loadRecipe('pizza', { fetcher: async (u) => { assert.equal(u, './data/pizza.json'); return { ok: true, json: async () => pizza() }; } });
  assert.deepEqual(newDish(r), { recipeId: 'pizza', base: 'pizza', shape: 'circle', stage: 'raw', layers: [], portionsLeft: 4 });
  const broken = pizza(); broken.variants[3].share.guests.pop();
  await assert.rejects(loadRecipe('pizza', { fetcher: async () => ({ ok: true, json: async () => broken }) }), /guests/, 'variant 도 검사한다');
});
test('시험용으로 채운 요리', () => {
  const d = sampleDish(pizza(), pizza().steps.findIndex((s) => s.type === 'serve'));
  assert.equal(d.stage, 'baked'); assert.equal(d.layers[0].coverage, 1); assert.ok(d.layers[1].items.length >= 8);
  for (const i of d.layers[1].items) assert.ok(Math.hypot(i.x, i.y) < 0.8);
});
