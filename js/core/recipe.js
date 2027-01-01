// 요리 데이터 읽기와 검사. validateRecipe 는 tools/check.mjs 도 쓴다.
import { stepTypes } from '../steps/registry.js';
import { LINES } from './lines.js';
import { SFX_NAMES } from './sfx.js';

const inRange = (v, a, b) => typeof v === 'number' && v >= a && v <= b;

export function validateRecipe(r, { types = stepTypes } = {}) {
  const bad = [];
  const need = (ok, msg) => { if (!ok) bad.push(msg); };
  if (!r || typeof r !== 'object') return ['요리 데이터가 비어 있음'];
  need(r.schema === 1, 'schema 는 1 이어야 함');
  need(typeof r.id === 'string' && r.id, 'id 없음');
  need(typeof r.shape === 'string', 'shape 없음');
  need(Array.isArray(r.steps) && r.steps.length > 0, 'steps 없음');
  const ids = new Set();
  for (const s of Array.isArray(r.steps) ? r.steps : []) {
    const at = `steps.${s.id ?? '?'}`;
    need(s.id && !ids.has(s.id), `${at}: id 가 없거나 겹침`);
    ids.add(s.id);
    need(types.includes(s.type), `${at}: 모르는 type ${s.type}`);
    for (const [k, v] of Object.entries(s.voice ?? {})) need(v in LINES, `${at}: 없는 음성 ${k}=${v}`);
    need(s.voice?.intro, `${at}: voice.intro 없음`);
    need(s.voice?.hint, `${at}: voice.hint 없음`);
    if (s.sfx) need(SFX_NAMES.includes(s.sfx), `${at}: 없는 효과음 ${s.sfx}`);
    if (s.type === 'tapPrep') {
      need(s.items?.length, `${at}: items 없음`);
      for (const i of s.items ?? []) {
        need(i.id && Number.isInteger(i.taps) && i.taps > 0, `${at}: 재료 ${i.id} 의 taps 오류`);
        need(SFX_NAMES.includes(i.sfx), `${at}: 없는 효과음 ${i.sfx}`);
      }
    }
    if (s.type === 'spread') {
      need(/^#[0-9a-f]{6}$/i.test(s.color), `${at}: color 오류`);
      need(inRange(s.completeAt, 0.1, 1) && inRange(s.tapBrush, 0.1, 1) && inRange(s.minGain, 0.01, 1), `${at}: 수치 오류`);
      need(s.minGain * 8 >= s.completeAt, `${at}: 8번 톡으로 끝나지 않음`);
    }
    if (s.type === 'place') {
      need(s.items?.length >= 1 && s.items.length <= 3, `${at}: items 는 1~3개`);
      need(s.next && s.next.enableAt <= s.next.glowAt && s.next.glowAt <= s.max, `${at}: next/max 오류`);
    }
    if (['pick', 'wash', 'mix', 'blend'].includes(s.type)) {
      const ids = (s.items ?? []).map((i) => i.id ?? i);
      need(ids.length === 3 && new Set(ids).size === 3, `${at}: items 는 서로 다른 3개`);
    }
    if (s.type === 'pick') need(s.taps >= 1 && s.taps <= 3 && ['garden', 'farm'].includes(s.place), `${at}: taps/place 오류`);
    if (['wash', 'knead', 'mix', 'blend'].includes(s.type)) need(Number.isInteger(s.taps) && s.taps >= 3 && s.taps <= 10, `${at}: taps 오류`);
    if (s.type === 'mix') need(/^#[0-9a-f]{6}$/i.test(s.color), `${at}: color 오류`);
    if (s.type === 'blend') for (const i of s.items ?? []) need(/^#[0-9a-f]{6}$/i.test(i.color), `${at}: ${i.id} 의 color 오류`);
    if (s.type === 'pour') need(s.garnish?.length >= 1 && s.cups === 4, `${at}: garnish/cups 오류`);
    if (s.type === 'candle') need(s.count >= 3 && s.count <= 6, `${at}: count 오류`);
    if (s.type === 'cook') need(s.seconds > 0 && s.outStage, `${at}: seconds/outStage 오류`);
    if (s.type === 'serve') need(s.portions >= 1 && s.portions <= 4 && s.guests?.length === s.portions, `${at}: portions/guests 오류`);
  }
  return bad;
}

/** 판마다 바뀌는 재료와 손님. n 번째 판(0부터)의 variants 를 단계에 덮어쓴 새 요리를 돌려준다. */
export function resolveRecipe(recipe, n = 0) {
  const list = recipe.variants;
  if (!list?.length) return recipe;
  const v = list[n % list.length];
  return { ...recipe, variant: n % list.length, steps: recipe.steps.map((s) => ({ ...s, ...v[s.id] })) };
}
/** 여러 색을 섞은 색. 평균만 내면 탁해지므로 채도와 밝기를 주스답게 올린다 */
export function mixColor(colors) {
  const c = colors.map((x) => [1, 3, 5].map((i) => parseInt(x.slice(i, i + 2), 16)));
  const m = [0, 1, 2].map((k) => c.reduce((s, v) => s + v[k], 0) / c.length);
  const hi = Math.max(...m), lo = Math.min(...m), sat = hi ? (hi - lo) / hi : 0, top = Math.max(hi, 225);
  const want = sat < 0.04 ? sat : Math.max(sat, 0.55);
  return '#' + m.map((v) => Math.round(top * (1 - want * (hi > lo ? (hi - v) / (hi - lo) : 0))).toString(16).padStart(2, '0')).join('').toUpperCase();
}

export async function loadRecipe(id, { fetcher = (...a) => fetch(...a) } = {}) {
  const res = await fetcher(`./data/${id}.json`);
  if (!res.ok) throw new Error(`요리 데이터 실패 ${id}: ${res.status}`);
  const r = await res.json();
  const bad = (r.variants ?? [null]).flatMap((_, n) => validateRecipe(resolveRecipe(r, n)));
  if (bad.length) throw new Error('요리 데이터 오류: ' + bad.join(', '));
  return r;
}

export function newDish(recipe) {
  const serve = recipe.steps.find((s) => s.type === 'serve');
  return { recipeId: recipe.id, base: recipe.base ?? recipe.id, shape: recipe.shape, stage: 'raw', layers: [], portionsLeft: serve?.portions ?? 0 };
}
