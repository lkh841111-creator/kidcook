// 10a 보호자 확인과 10b 부모 메뉴. 아이의 우연한 진입을 막는 장치이지 보안 장치는 아니다.
import { limitPicker } from './guide.js';
const put = (el, r) => Object.assign(el.style, { left: r.x + 'px', top: r.y + 'px', width: r.w + 'px', height: r.h + 'px' });
const GATE_IDLE = 45000; // 아이가 우연히 연 채 멈춰 있지 않게 확인 화면은 스스로 닫힌다

const KO = ['', '일', '이', '삼', '사', '오', '육', '칠', '팔', '구'];
/** 서로 다른 숫자 셋. 바로 앞 문제와 같은 자리의 숫자는 모두 다르다. */
export function makeQuestion(rand = Math.random, prev = []) {
  const out = [];
  for (let i = 0; i < 3; i++) {
    const pool = [1, 2, 3, 4, 5, 6, 7, 8, 9].filter((n) => !out.includes(n) && n !== prev[i]);
    out.push(pool[Math.min(pool.length - 1, Math.floor(rand() * pool.length))]);
  }
  return out;
}
/** 읽을 줄 아는 사람만 풀 수 있게 숫자를 한글로 쓴다: "칠, 이, 오를 차례로 누르세요" */
export function questionText(q) {
  return `${q.map((n) => KO[n]).join(', ')}${[2, 4, 5, 9].includes(q[2]) ? '를' : '을'} 차례로 누르세요`;
}

const LABEL = { pick: '재료 따기', wash: '씻기', knead: '반죽', mix: '섞기', cream: '크림', deco: '꾸미기', candle: '촛불', blend: '갈기', pour: '따르기', prep: '썰기', sauce: '소스', topping: '토핑', bake: '굽기', share: '먹이기' };
/** 관찰 요약 표에 넣을 값. 가장 최근에 마친 기록을 쓴다. */
export function observe(steps, summary) {
  return steps.map((s) => {
    const r = summary.find((x) => x.id === s.id);
    return { label: LABEL[s.id] ?? s.id, sec: r ? String(Math.round(r.lastMs / 1000)) : '–', help: r ? String(r.lastAssists) : '–' };
  });
}
/** 오프라인·업데이트 상태를 사람 말로 */
export function offlineText(s) {
  if (!s.supported) return '이 브라우저에서는 쓸 수 없어요';
  return s.offlineReady ? '준비됨. 인터넷 없이도 할 수 있어요' : '아직 준비되지 않았어요';
}
export const versionText = (s, version) => (s.waiting ? '새 버전을 받았어요. 시작 화면으로 돌아가면 바뀌어요' : `지금 버전 ${version || s.version}`);

export function create(ctx, { mode = 'menu' } = {}) {
  const { art, audio, clock, settings } = ctx;
  let root, page = null, offs = [];

  const closeBtn = () => `<button type="button" class="hit" data-hit="close" aria-label="닫기">${art.wrap(art.closeIcon(), art.VB.closeIcon)}</button>`;
  const $ = (s) => root.querySelector(s);
  const tap = (s, onTap, when = 'up') => ctx.input.tapTarget(typeof s === 'string' ? $(s) : s, { when, onTap });
  const onClose = () => { audio.stopVoice(); audio.sfx('tap'); ctx.done('close'); };

  // ---------- 10a 보호자 확인 ----------
  function gate() {
    let q = makeQuestion(), typed = [], busy = false, idle = null;
    const wake = () => { idle?.(); idle = clock.after(GATE_IDLE, () => ctx.done('close')); };
    root.innerHTML = `<h1 class="jua sc-title">보호자 확인</h1>${closeBtn()}
      <div class="gt-q sc-card" tabindex="-1"><p class="jua" id="gt-text"></p>
      <span class="gt-dots" role="img"><i></i><i></i><i></i></span><small role="status"></small></div>
      ${[1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => `<button type="button" class="hit jua gt-key" data-hit="key-${n}">${n}</button>`).join('')}
      <span class="gt-bear" aria-hidden="true"></span>`;
    const box = $('.gt-q'), text = $('#gt-text'), dots = $('.gt-dots'), note = $('.gt-q small'), keys = [...root.querySelectorAll('.gt-key')];
    const show = () => {
      text.textContent = questionText(q);
      [...dots.children].forEach((d, i) => d.classList.toggle('is-on', i < typed.length));
      dots.setAttribute('aria-label', `세 개 중 ${typed.length}개 눌렀음`);
      keys.forEach((k, i) => k.classList.toggle('is-on', typed.includes(i + 1)));
    };
    function press(n) {
      if (busy) return;
      wake();
      note.textContent = '';
      if (typed.at(-1) === n) return; // 문제에는 같은 숫자가 없다. 두 번 눌린 것으로 본다
      typed.push(n);
      audio.sfx('tap');
      show();
      if (typed.length < 3) return;
      busy = true;
      const right = typed.every((v, i) => v === q[i]);
      clock.after(right ? 220 : 380, () => {
        if (right) {
          if (mode === 'rest') ctx.done('unlocked'); else { idle?.(); open(menu); }
          return;
        }
        // 틀리면 벌 없이 새 문제
        typed = []; q = makeQuestion(Math.random, q); busy = false;
        show();
        note.textContent = '새 숫자로 다시 눌러 주세요';
        box.classList.remove('is-wrong'); void box.offsetWidth; box.classList.add('is-wrong');
      });
    }
    keys.forEach((k, i) => tap(k, () => press(i + 1), 'down'));
    tap('[data-hit="close"]', onClose);
    show();
    wake();

    return {
      name: 'gate', focus: box,
      lay() {
        const g = ctx.rects.gate, tall = ctx.H > ctx.W;
        put($('.sc-title'), { ...g.title, w: ctx.W - 92 });
        put($('[data-hit="close"]'), g.close);
        put(box, g.q);
        keys.forEach((k, i) => put(k, g.keys[i]));
        // 남는 자리에 조리대 너머로 내다보는 곰
        const end = g.keys[8].y + 64, area = tall ? { x: 16, w: ctx.W - 32, y: end + 12 } : { x: g.q.x, w: g.q.w, y: g.q.y + g.q.h + 4 };
        const band = Math.min(52, ctx.H - end - 8), top = ctx.H - Math.max(0, band);
        const s = band < 16 ? 0 : Math.min((top + 6 - area.y) / 250, area.w / 270, 1.15), bear = $('.gt-bear');
        ctx.setBackground((w, h, safe) => `<path d="M0,0H${w}V${h}H0Z" fill="#E3EEF2"/>${band < 16 ? '' : `<path d="M0,${safe.t + top}H${w}V${h}H0Z" fill="${art.C.counter}"/><path d="M0,${safe.t + top}H${w}v9H0Z" fill="#C6DEE6"/>`}`);
        bear.hidden = s < 0.3;
        if (bear.hidden) return;
        const cx = area.x + area.w / 2, cy = top - 70 * s;
        put(bear, { x: 0, y: 0, w: ctx.W, h: ctx.H });
        // 턱은 조리대에 가리고 두 손만 앞으로
        bear.innerHTML = `<svg width="${ctx.W}" height="${ctx.H}" stroke-linejoin="round" stroke-linecap="round" style="overflow:visible"><clipPath id="gt-cut"><path d="M-500,-500H4000V${top}H-500Z"/></clipPath>
          <g clip-path="url(#gt-cut)">${art.G(art.head('bear', 'base'), cx, cy, s)}</g>${[-1, 1].map((d) => art.G(art.paw('bear', 1.1), cx + d * 66 * s, top + 4, s)).join('')}</svg>`;
      },
    };
  }

  // ---------- 10b 부모 메뉴 ----------
  const chevron = '<svg class="pm-chev" aria-hidden="true" width="14" height="22" viewBox="0 0 14 22"><path d="M3,4 L10,11 L3,18" fill="none" stroke="#5C6C85" stroke-width="3"/></svg>';
  const row = (l, sub, right) => `<div class="pm-row"><span class="pm-label">${l}${sub}</span>${right}</div>`;
  const sub = (t, id = '') => `<small${id ? ` id="${id}" role="status"` : ''}>${t}</small>`;
  const toggle = (key, l, note = '') => `<button type="button" class="pm-row pm-switch" role="switch" aria-label="${l}" data-hit="set-${key}"><span class="pm-label">${l}${note}</span><i class="pm-tog" aria-hidden="true"></i></button>`;
  const more = (id, l, s, body) => `<button type="button" class="pm-row pm-more" aria-expanded="false" aria-controls="pm-body-${id}" data-hit="more-${id}"><span class="pm-label">${l}${s}</span>${chevron}</button><div class="pm-body" id="pm-body-${id}" hidden>${body}</div>`;
  const act = (hit, l) => `<button type="button" class="pm-act" data-hit="${hit}">${l}</button>`;
  const line = (d) => `<svg class="pm-ico" viewBox="0 0 28 28" aria-hidden="true"><path d="${d}" fill="none" stroke="#176669" stroke-width="2.6"/></svg>`;
  const ICO = {
    dots: line('M6,14h.1M14,14h.1M22,14h.1'),
    share: line('M14,17V4M9.5,8 L14,3.6 L18.5,8M9,12H6V24H22V12H19'),
    add: line('M8,4H20Q24,4 24,8V20Q24,24 20,24H8Q4,24 4,20V8Q4,4 8,4ZM14,9V19M9,14H19'),
  };

  function menu() {
    const st = audio.state(), session = ctx.session.summary(), rows = observe(ctx.recipe?.steps ?? [], session);
    const standalone = matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
    const col1 = `<section class="sc-card">
        ${toggle('sound', '소리')}
        ${toggle('music', '배경음악', sub('이 메뉴를 닫으면 들려요'))}
        ${toggle('ignoreMute', '무음 모드여도 소리 내기', navigator.audioSession ? '' : sub('이 기기에서는 바꿀 수 없어요'))}
        ${row('소리 다시 켜기', sub('소리가 사라졌을 때', 'pm-sound'), act('restart', '다시 켜기'))}
        ${st.voice === 'files' ? '' : '<p class="pm-note" data-note="voice">친구들은 자기들만의 말로 옹알옹알 이야기해요. 뜻은 화면 자막에 나오니 읽어 주세요.</p>'}
      </section>
      <section class="sc-card pm-limit"><h2>쉬는 시간까지 판 수</h2><p class="pm-note">쉬는 시간은 30분이에요. 하루에 얼마나 할지는 보호자가 정해 주세요.</p></section>
      <section class="sc-card">${row('처음으로 가기', '', act('home', '처음으로'))}</section>
      <section class="sc-card pm-obs"><table><caption>관찰 요약 <span>저장 안 함</span></caption>
        <tr><th scope="col">단계</th><th scope="col">시간(초)</th><th scope="col">곰 도움</th></tr>
        ${rows.map((r) => `<tr><th scope="row">${r.label}</th><td>${r.sec}</td><td>${r.help}</td></tr>`).join('')}</table>
        <p class="pm-note">${session.length ? `가장 최근에 마친 기록이에요. 앱을 켠 뒤 ${ctx.session.rounds}판 했어요.` : '한 단계를 마치면 여기에 보여요.'} 앱을 닫으면 지워져요.</p></section>`;
    const col2 = `<section class="sc-card">
        ${more('home', '홈 화면 추가', standalone ? sub('지금 홈 화면 앱으로 열려 있어요') : '', `<ol>
          <li>${ICO.share}<span>Safari에서 공유 버튼을 누르세요. 안 보이면 ${ICO.dots} 버튼을 먼저 누르세요.</span></li>
          <li>${ICO.add}<span>‘홈 화면에 추가’를 누르고 ‘추가’를 누르세요.</span></li>
          <li><i class="pm-app">${art.wrap(art.head('bear', 'base'), art.VB.head)}</i><span>인터넷이 될 때 새 아이콘으로 한 번 열어 주세요. 그다음부터 인터넷 없이도 할 수 있어요.</span></li></ol>
          <p>Safari와 홈 화면 앱은 설정과 판 수를 따로 기억해요.</p>`)}
        ${more('offline', '오프라인 준비 상태', sub('', 'pm-offline'), `<p>놀이에 필요한 파일을 기기에 모두 받으면 ‘준비됨’으로 바뀌어요. 인터넷이 될 때 잠시 열어 두세요. Safari와 홈 화면 앱은 따로 준비해야 해요.</p>${act('recheck', '다시 확인')}`)}
        ${more('guided', '사용법 유도', sub('아이가 다른 앱으로 나가지 않게'), `<ol class="pm-num">
          <li><span>아이폰·아이패드의 설정 → 손쉬운 사용 → 사용법 유도를 켜고 암호를 정하세요.</span></li>
          <li><span>이 놀이를 연 뒤 옆쪽 버튼을 세 번 누르고 ‘시작’ 버튼을 누르세요. 홈 버튼이 있는 기기는 홈 버튼을 세 번 누르세요.</span></li>
          <li><span>끝낼 때는 같은 버튼을 세 번 누르고 암호를 넣으세요.</span></li></ol><p>‘옵션’에서 사용 시간도 정할 수 있어요.</p>`)}
        ${more('safety', '실제 주방과 반려동물 음식 주의', '', `<p>진짜 오븐과 칼, 뜨거운 음식은 어른이 다뤄 주세요. 이 놀이가 주방 안전 교육을 대신하지는 않아요.</p>
          <p>놀이에서는 동물 친구들이 피자, 주스, 케이크를 먹지만, 진짜 음식에는 양파, 마늘, 초콜릿처럼 반려동물에게 해로운 재료가 들어갈 수 있어요. 반려동물에게 사람 음식을 주지 않도록 알려 주세요.</p>`)}
      </section>
      <section class="sc-card">
        ${more('version', '버전', sub('', 'pm-version'), `<p>놀이하는 동안에는 바뀌지 않아요. 새 버전은 받은 뒤 시작 화면에서 바뀌어요.</p>${act('update', '새 버전 확인')}`)}
        ${more('privacy', '개인정보', sub('GitHub는 방문자의 IP 주소를 보안 목적으로 기록합니다.'), `<p>이 놀이는 이름, 나이, 사진, 위치, 사용 기록을 모으거나 보내지 않아요. 광고, 분석 도구, 쿠키, 마이크, 카메라도 쓰지 않아요.</p>
          <p>기기에는 부모 설정, 안내를 본 표시, 판 수와 쉬는 시각, 놀이 파일만 저장해요.</p><p>놀이가 올라가 있는 GitHub는 방문자의 IP 주소를 보안 목적으로 기록해요.</p>`)}
        ${more('credit', '자료 출처', '', `<p><b>글꼴</b> Jua. Copyright 2018 The Jua Project Authors. SIL Open Font License 1.1에 따라 쓰는 글자만 줄여 넣었어요.</p>
          <p><b>그림, 음악, 말소리, 효과음</b> 이 놀이를 위해 새로 만들었어요.</p>${act('license', '글꼴 라이선스 전문')}<pre class="pm-lic" tabindex="0" hidden></pre>`)}
      </section>`;
    root.innerHTML = `<h1 class="jua sc-title" tabindex="-1">부모 메뉴</h1>${closeBtn()}
      <div class="pm scroll" tabindex="0" role="region" aria-label="부모 메뉴 목록"><div class="pm-col">${col1}</div><div class="pm-col">${col2}</div></div>`;

    const setText = (id, t) => { const el = $('#' + id); if (el && el.textContent !== t) el.textContent = t; };
    tap('[data-hit="close"]', onClose);
    for (const key of ['sound', 'music', 'ignoreMute']) {
      const b = $(`[data-hit="set-${key}"]`);
      b.setAttribute('aria-checked', String(settings.get(key)));
      tap(b, () => {
        const on = !settings.get(key);
        settings.set(key, on);
        b.setAttribute('aria-checked', String(on));
        if (key === 'sound') setText('pm-sound', '소리가 사라졌을 때');
        if (on && key !== 'music') clock.after(80, () => audio.sfx('greet')); // 바로 들어 보게
      });
    }
    tap('[data-hit="restart"]', () => {
      if (!settings.get('sound')) { setText('pm-sound', '소리가 꺼져 있어요. 위에서 먼저 켜 주세요'); return; }
      setText('pm-sound', '켜는 중이에요');
      audio.restart().then((ok) => setText('pm-sound', ok ? '소리를 다시 켰어요' : '아직 안 나와요. 한 번 더 눌러 주세요'), () => setText('pm-sound', '아직 안 나와요. 한 번 더 눌러 주세요'));
    });
    $('.pm-limit h2').after(limitPicker(ctx));
    tap('[data-hit="home"]', () => { audio.sfx('tap'); ctx.go('title'); });
    for (const b of root.querySelectorAll('.pm-more')) {
      tap(b, () => {
        const on = b.getAttribute('aria-expanded') !== 'true', body = b.nextElementSibling;
        b.setAttribute('aria-expanded', String(on));
        body.hidden = !on;
        if (on) body.scrollIntoView({ block: 'nearest', behavior: ctx.reducedMotion ? 'auto' : 'smooth' });
      });
    }
    // 오프라인과 버전
    const status = () => { const s = ctx.update.status(); setText('pm-offline', offlineText(s)); setText('pm-version', versionText(s, ctx.version)); };
    const recheck = () => Promise.resolve(ctx.update.refresh()).then(status, status);
    status();
    recheck();
    offs.push(ctx.update.subscribe(status));
    tap('[data-hit="recheck"]', () => { setText('pm-offline', '확인하는 중이에요'); clock.after(400, recheck); });
    tap('[data-hit="update"]', () => {
      if (navigator.onLine === false) { setText('pm-version', '인터넷에 연결한 뒤 다시 눌러 주세요'); return; }
      setText('pm-version', '확인하는 중이에요');
      ctx.update.check({ force: true });
      clock.after(4000, () => { const s = ctx.update.status(); setText('pm-version', s.waiting ? versionText(s) : `새로 받은 버전이 없어요. ${versionText(s, ctx.version)}`); });
    });
    tap('[data-hit="license"]', async () => {
      const pre = $('.pm-lic');
      if (!pre.hidden) { pre.hidden = true; return; }
      pre.hidden = false;
      if (pre.dataset.ok) return;
      pre.textContent = '불러오는 중이에요';
      try {
        const res = await fetch('./assets/fonts/OFL.txt');
        if (!res.ok) throw new Error(res.status);
        pre.textContent = await res.text();
        pre.dataset.ok = '1';
      } catch { pre.textContent = '지금은 불러오지 못했어요. 인터넷에 연결한 뒤 다시 눌러 주세요.'; }
    });

    return {
      name: 'menu', focus: $('.sc-title'),
      lay() {
        const m = ctx.rects.menu, list = $('.pm');
        ctx.setBackground('#E3EEF2');
        put($('.sc-title'), { ...m.title, w: ctx.W - 92 });
        put($('[data-hit="close"]'), m.close);
        // 목록은 화면 맨 아래까지 이어지고 끝에만 여백을 둔다
        put(list, { ...m.list, h: ctx.H - m.list.y + ctx.safe.b });
        list.style.paddingBottom = 16 + ctx.safe.b + 'px';
        list.classList.toggle('is-wide', ctx.W >= 700);
      },
    };
  }

  function open(make) {
    for (const f of offs) f();
    offs = [];
    page = make();
    root.dataset.page = page.name;
    root.setAttribute('aria-label', page.name === 'gate' ? '보호자 확인' : '부모 메뉴');
    page.lay();
    page.focus?.focus({ preventScroll: true });
  }

  return {
    mount(el) {
      root = el;
      root.dataset.screen = 'parent';
      root.classList.add('sc-adult');
      root.setAttribute('role', 'dialog');
      root.setAttribute('aria-modal', 'true');
      open(gate);
    },
    resize() { page?.lay(); },
    pause() {},
    unmount() { for (const f of offs) f(); offs = []; },
  };
}
