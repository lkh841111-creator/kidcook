// 배포 전 검사: npm run check. 문제가 있으면 1 로 끝난다.
import { existsSync, statSync } from 'node:fs';
import { join, posix } from 'node:path';
import { pathToFileURL } from 'node:url';
import { ROOT, contentHash, currentManifest, gameFiles, hash, read } from './files.mjs';

const LIMIT = 5 * 1024 * 1024;
const bad = [], note = [];
const files = gameFiles();
const text = (f) => read(f).toString();
const load = (f) => import(pathToFileURL(join(ROOT, f)).href);
const has = (f) => existsSync(join(ROOT, f)) && statSync(join(ROOT, f)).isFile();

// 1. 요리 데이터와 그림·음성
const { mixColor, resolveRecipe, validateRecipe } = await load('js/core/recipe.js');
const { LINES } = await load('js/core/lines.js');
let art = null;
try { art = await load('js/art/index.js'); } catch (e) { bad.push('그림 모듈을 읽지 못함: ' + e.message); }
const drawn = new Set(), first = new Map();
// 그림 하나를 그려 본다. like 를 주면 같은 종류의 다른 재료와 똑같은 그림(없는 재료라 다른 것으로 대신한 경우)도 잡는다.
const draws = (what, fn, like) => {
  if (drawn.has(what)) return;
  drawn.add(what);
  try {
    const x = fn();
    if (typeof x !== 'string' || !x.includes('<') || /undefined|NaN/.test(x)) { bad.push(`그림 이상: ${what}`); return; }
    if (!like) return;
    const plain = like + x.replace(/ id="[^"]*"|url\(#[^)]*\)|class="[^"]*"/g, ''), other = first.get(plain);
    if (other) bad.push(`그림이 같음: ${what} 와 ${other}`); else first.set(plain, what);
  } catch (e) { bad.push(`그림 없음: ${what} (${e.message})`); }
};
const idOf = (i) => i.id ?? i;
// 단계 종류마다 쓰는 그림. 새 단계를 만들면 여기에도 더한다.
const PICTURES = {
  pick(s) {
    for (const i of s.items) { for (const left of [0, 1, 2]) draws(`plant ${i} ${left}`, () => art.plant(i, left), 'plant'); draws(`whole ${i}`, () => art.whole(i), 'whole'); }
    draws(`basket ${s.items}`, () => art.basket(s.items)); draws(`garden ${s.place}`, () => art.garden(400, 700, { place: s.place }));
  },
  wash(s) { for (const i of s.items) draws(`whole ${i}`, () => art.whole(i), 'whole'); for (const n of [1, 2, 3]) draws(`dirt ${n}`, () => art.dirt(n)); for (const t of [0, 1]) draws(`sink ${t}`, () => art.sink(t)); draws('duck', () => art.duck()); draws('bubble', () => art.bubble(20)); },
  tapPrep(s) {
    for (const { id } of s.items) { for (let k = 0; k <= 3; k++) draws(`prep ${id} ${k}`, () => art.prep(id, k), 'prep'); draws(`silhouette ${id}`, () => art.silhouette(id, true), 'silhouette'); }
    draws(`bowl ${s.items.map(idOf)}`, () => art.bowl(200, 200, [1, 1, 1], { items: s.items.map(idOf) }));
  },
  knead() { for (let n = 0; n <= 5; n++) draws(`doughBall ${n}`, () => art.doughBall(n), 'doughBall'); },
  mix(s) { for (const i of s.items) draws(`whole ${i}`, () => art.whole(i), 'whole'); for (const t of [0, 0.5, 1]) draws(`mixBowl ${s.color} ${t}`, () => art.mixBowl({ t, color: s.color, items: s.items })); draws('whisk', () => art.whisk()); },
  blend(s) {
    for (const { id } of s.items) draws(`whole ${id}`, () => art.whole(id), 'whole');
    for (const level of [0, 1]) draws(`blender ${s.items.map(idOf)} ${level}`, () => art.blender({ level, color: mixColor(s.items.map((i) => i.color)), items: s.items.map(idOf), on: !!level }));
  },
  pour(s) { draws('jug', () => art.jug({ level: 1, color: '#F0566B' })); for (const g of s.garnish) draws(`cup ${g}`, () => art.cup({ level: 1, color: '#F0566B', garnish: g, straw: true }), 'cup'); },
  spread(s) { if (s.edge) draws(`creamFull ${s.color}`, () => art.creamFull({ color: s.color, shine: s.shine })); else draws(`sauceFull ${s.color}`, () => art.sauceFull({ color: s.color })); draws('spoon', () => art.spoon()); },
  place(s) { for (const i of s.items) for (const baked of [false, true]) draws(`topping ${i}${baked ? ' 구움' : ''}`, () => art.topping(i, { baked }), `topping ${baked}`); },
  cook() { for (const lit of [false, true]) draws(`oven ${lit}`, () => art.oven({ lit })); },
  candle(s, r) {
    const cream = r.steps.find((x) => x.type === 'spread')?.color, items = r.steps.find((x) => x.type === 'place')?.items ?? [];
    for (const on of [false, true]) draws(`cakeSide ${cream} ${items} ${s.count} ${on}`, () => art.cakeSide({ color: cream, items, candles: s.count, lit: Array(s.count).fill(on) }));
    draws('smoke', () => art.smoke());
  },
  serve(s) { for (const g of s.guests) for (const ex of ['base', 'happy', 'eat', 'sleep', 'yawn']) draws(`손님 ${g} ${ex}`, () => art.bust(g, ex, {}), `bust ${ex}`); },
};
let combos = 0;
const recipes = files.filter((f) => /^data\/.*\.json$/.test(f));
if (!recipes.length) bad.push('data/ 에 요리가 없음');
for (const f of recipes) {
  let r; try { r = JSON.parse(text(f)); } catch (e) { bad.push(`${f}: ${e.message}`); continue; }
  for (const m of validateRecipe(r)) bad.push(`${f}: ${m}`);
  if (f !== `data/${r.id}.json`) bad.push(`${f}: id 와 파일 이름이 다름`);
  for (const [n, v] of (r.variants ?? [{}]).entries()) {
    combos++;
    for (const k of Object.keys(v)) if (!r.steps?.some((s) => s.id === k)) bad.push(`${f}: variants ${n} 에 없는 단계 ${k}`);
    let x; try { x = resolveRecipe(r, n); } catch (e) { bad.push(`${f}: variants ${n} ${e.message}`); continue; }
    for (const m of validateRecipe(x)) bad.push(`${f}: variants ${n}: ${m}`);
    if (!art) continue;
    for (const s of x.steps) {
      if (!PICTURES[s.type]) { bad.push(`tools/check.mjs: 단계 ${s.type} 의 그림 검사가 없음`); continue; }
      try { PICTURES[s.type](s, x); } catch (e) { bad.push(`${f}: variants ${n} ${s.id} ${e.message}`); }
    }
  }
  if (art) draws(`dishThumb ${r.id}`, () => art.dishThumb(r.id), 'dishThumb');
}
note.push(`요리 ${recipes.length}종, 재료 조합 ${combos}개, 그림 ${drawn.size}개 검사`);
const voice = JSON.parse(text('assets/audio/voice.json')).files ?? {};
for (const [id, f] of Object.entries(voice)) {
  if (!(id in LINES)) bad.push(`voice.json: 없는 문장 ${id}`);
  if (!has('assets/audio/' + f)) bad.push(`voice.json: 파일 없음 ${f}`);
}
const noVoice = Object.keys(LINES).filter((id) => !(id in voice));
if (noVoice.length) note.push(`녹음 없는 문장 ${noVoice.length}/${Object.keys(LINES).length}개는 옹알이와 자막으로 나옴`);

// 2. 참조하는 파일
const ref = (from, to, base = posix.dirname(from)) => {
  const p = posix.normalize(posix.join(base, to.split(/[?#]/)[0]));
  if (p === '.' || p === './' || p.endsWith('/')) return;
  if (!has(p)) bad.push(`${from}: 없는 파일 ${to}`); else if (!files.includes(p) && p !== 'sw.js') bad.push(`${from}: 배포 목록에 없는 파일 ${to}`);
};
for (const m of text('index.html').matchAll(/(?:href|src)="([^"#]+)"/g)) ref('index.html', m[1]);
for (const i of JSON.parse(text('manifest.webmanifest')).icons) ref('manifest.webmanifest', i.src);
for (const f of files.filter((x) => x.endsWith('.css'))) for (const m of text(f).matchAll(/url\(\s*["']?([^"')]+)/g)) if (!m[1].startsWith('data:') && !m[1].startsWith('#')) ref(f, m[1]);
for (const f of files.filter((x) => x.endsWith('.js'))) {
  const s = text(f);
  for (const m of s.matchAll(/(?:from\s*|import\s*\(?\s*)["'](\.[^"']+)["']/g)) ref(f, m[1]);
  if (/["'(]\/(?:kidcook|js|css|assets|data)\//.test(s)) bad.push(`${f}: / 로 시작하는 절대 경로`);
}

// 3. 외부 주소 금지 (SVG 이름공간은 주소가 아님)
for (const f of [...files, 'sw.js', 'sw-emergency.js'].filter((x) => /\.(js|css|html|json|svg|webmanifest)$/.test(x))) {
  for (const m of text(f).matchAll(/(?:https?|wss?):\/\/[^\s"'<>)`]+|["'(]\/\/[a-z0-9-]+\.[a-z]/gi)) if (!/^http:\/\/www\.w3\.org\//.test(m[0])) bad.push(`${f}: 외부 주소 ${m[0]}`);
  if (/sendBeacon|XMLHttpRequest|WebSocket|getUserMedia|document\.cookie/.test(text(f))) bad.push(`${f}: 쓰지 않기로 한 기능`);
}

// 4. 제목 글꼴(Jua)에서 빠진 글자.
//  화면 코드에서 클래스 jua(또는 title 이 든 클래스)가 붙은 요소의 글자를 찾는다.
const chars = new Set([...text2('assets/fonts/chars.txt')]);
function text2(f) { return has(f) ? read(f).toString().replace(/\r?\n$/, '') : ''; }
if (!chars.size) bad.push('assets/fonts/chars.txt 없음');
const juaClasses = new Set(['jua']);
for (const f of files.filter((x) => x.endsWith('.css'))) for (const m of text(f).matchAll(/([^{}]+)\{[^{}]*font(?:-family)?:[^;}]*Jua[^{}]*\}/g)) for (const c of m[1].matchAll(/\.([\w-]+)/g)) juaClasses.add(c[1]);
const titles = [['index.html', '꼬마 요리사 곰']];
for (const f of files.filter((x) => /^js\/.*\.js$/.test(x) || x === 'index.html')) {
  for (const m of text(f).matchAll(/class=\\?["']([^"'>]*)["'][^>]*>([^<]*)</g)) if (m[1].split(/\s+/).some((c) => juaClasses.has(c))) titles.push([f, m[2].replace(/\$\{[^}]*\}/g, '')]);
}
for (const [f, t] of titles) { const miss = [...new Set(t)].filter((c) => !/\s/.test(c) && !chars.has(c)); if (miss.length) bad.push(`${f}: Jua 에 없는 글자 "${miss.join('')}" (${t.trim()})`); }
note.push(`Jua 로 보이는 글 ${titles.length}개 검사`);

// 5. 용량과 파일 목록
const size = files.reduce((n, f) => n + statSync(join(ROOT, f)).size, 0);
note.push(`전체 ${(size / 1024).toFixed(0)}KB, 파일 ${files.length}개`);
if (size > LIMIT) bad.push(`전체 용량 ${(size / 1048576).toFixed(2)}MB > 5MB`);
for (const f of ['.nojekyll', 'sw.js', 'sw-emergency.js']) if (!has(f)) bad.push(`없는 파일 ${f}`);
const m = currentManifest();
if (!m) bad.push('sw-manifest.js 없음: npm run build');
else {
  const stale = files.filter((f) => m.files[f] !== hash(read(f))), gone = Object.keys(m.files).filter((f) => !files.includes(f));
  if (m.content !== contentHash() || stale.length || gone.length) bad.push(`파일 목록이 오래됨: npm run build (${[...stale, ...gone].slice(0, 5).join(', ')})`);
  if (!text('sw.js').includes(`'${m.version}'`)) bad.push('sw.js 의 버전이 목록과 다름: npm run build');
  note.push(`버전 ${m.version}`);
}


for (const n of note) console.log('· ' + n);
for (const b of bad) console.log('✗ ' + b);
console.log(bad.length ? `문제 ${bad.length}건` : '검사 통과');
process.exitCode = bad.length ? 1 : 0;
