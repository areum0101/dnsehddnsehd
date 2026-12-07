/* 나만의 운동 사이트 — 모든 기록은 브라우저 localStorage 에 저장됩니다. */
(() => {
  'use strict';

  const KEY = 'workout-log-v1';
  const DEFAULT_ROUTINE = [
    '걷기 10~15분 (속도 5.0~6.0)',
    '인터벌: 1분 달리기 + 1분 걷기 × 5세트',
    '천국의 계단: 150계단부터 10계단씩 올려 300계단 유지',
    '일립티컬 1분 + 근력 12개 + 30초 휴식 × 5세트',
    '하복근 12개 × 5세트',
    '상복근 12개 × 5세트',
    '철봉 매달리기 10초 × 3세트',
    '마무리 걷기 5분',
  ];
  const DIFF_LABELS = ['', '1도안힘듬', '이정도쯤이야', '낫배드', '아직까진 갠춘', '흠..', '조금 힘든데?', '오씹', '오씨ㅏㄹ', '개씹쳐힘들다', '내일사망'];

  // ---------- 저장소 ----------
  const load = () => {
    try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; }
  };
  const defaults = () => ({
    profile: { nick: '아름', motto: '', mottoCustom: false },
    banned: ['야채'],
    routines: {},
    days: {},
    weights: [],
  });
  let db = Object.assign(defaults(), load());
  // 저장할 때마다 시간을 적어두고, 로그인 상태면 서버에도 올림 (sync.js)
  const save = () => {
    db.updatedAt = Date.now();
    localStorage.setItem(KEY, JSON.stringify(db));
    if (window.WorkoutSync) window.WorkoutSync.onSave();
  };

  // ---------- 날짜 도우미 (항상 내 폰의 현지 시간 기준) ----------
  const pad = n => String(n).padStart(2, '0');
  const keyOf = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const monthOf = k => k.slice(0, 7);
  const parse = k => { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d); };
  const addDays = (k, n) => { const d = parse(k); d.setDate(d.getDate() + n); return keyOf(d); };
  const todayKey = () => keyOf(new Date());
  const short = k => `${Number(k.slice(5, 7))}/${Number(k.slice(8))}`;
  const $ = id => document.getElementById(id);
  const DEFAULT_MOTTO = document.getElementById('motto').textContent.trim();
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  // ---------- 데이터 도우미 ----------
  function routineFor(month) {
    if (!db.routines[month]) {
      // 이번 달 루틴이 없으면 가장 최근 달 루틴을 그대로 가져옴
      const prev = Object.keys(db.routines).filter(m => m < month).sort().pop();
      return prev ? db.routines[prev] : DEFAULT_ROUTINE;
    }
    return db.routines[month];
  }
  const day = k => db.days[k] || (db.days[k] = { checks: {}, difficulty: null, memo: '', meals: [] });
  const peekDay = k => db.days[k];

  function ratio(k) {
    const d = peekDay(k);
    if (!d) return 0;
    const r = routineFor(monthOf(k));
    if (!r.length) return 0;
    return r.filter(name => d.checks[name]).length / r.length;
  }
  const worked = k => ratio(k) > 0;


  const bannedHit = text => db.banned.find(w => w && text.includes(w));

  // ---------- 작은 SVG 차트 ----------
  function lineChart(el, pts, { min, max, unit = '', color = 'currentColor', fill = true } = {}) {
    const W = 320, H = 150, L = 34, R = 10, T = 14, B = 24;
    const vals = pts.map(p => p.v).filter(v => v != null);
    if (!vals.length) { el.innerHTML = '<p class="muted center small">아직 기록이 없어요</p>'; return; }
    let lo = min ?? Math.min(...vals), hi = max ?? Math.max(...vals);
    if (lo === hi) { lo -= 1; hi += 1; }
    const x = i => L + (pts.length === 1 ? (W - L - R) / 2 : i * (W - L - R) / (pts.length - 1));
    const y = v => T + (hi - v) * (H - T - B) / (hi - lo);
    const known = pts.map((p, i) => ({ ...p, i })).filter(p => p.v != null);
    const path = known.map((p, j) => `${j ? 'L' : 'M'}${x(p.i).toFixed(1)},${y(p.v).toFixed(1)}`).join('');
    const area = known.length > 1
      ? `<path d="${path}L${x(known.at(-1).i)},${H - B}L${x(known[0].i)},${H - B}Z" fill="${color}" opacity=".12"/>` : '';
    const step = Math.max(1, Math.ceil(pts.length / 7));
    const xl = pts.map((p, i) => (i % step === 0 || i === pts.length - 1)
      ? `<text x="${x(i)}" y="${H - 6}" text-anchor="middle">${esc(p.label)}</text>` : '').join('');
    const fmt = v => Number.isInteger(v) ? v : v.toFixed(1);
    el.innerHTML = `<svg viewBox="0 0 ${W} ${H}" font-size="10" fill="#888">
      <line x1="${L}" y1="${y(hi)}" x2="${W - R}" y2="${y(hi)}" stroke="#eee"/>
      <line x1="${L}" y1="${y(lo)}" x2="${W - R}" y2="${y(lo)}" stroke="#ddd"/>
      <text x="${L - 4}" y="${y(hi) + 3}" text-anchor="end">${fmt(hi)}${unit}</text>
      <text x="${L - 4}" y="${y(lo) + 3}" text-anchor="end">${fmt(lo)}${unit}</text>
      ${fill ? area : ''}
      <path d="${path}" fill="none" stroke="${color}" stroke-width="2.2" stroke-linejoin="round"/>
      ${known.map(p => `<circle cx="${x(p.i)}" cy="${y(p.v)}" r="3.2" fill="#fff" stroke="${color}" stroke-width="2"><title>${esc(p.label)}: ${fmt(p.v)}${unit}</title></circle>`).join('')}
      ${xl}
    </svg>`;
  }

  function donut(el, pct, color) {
    const r = 30, c = 2 * Math.PI * r;
    el.innerHTML = `<svg viewBox="0 0 80 80" width="80" height="80">
      <circle cx="40" cy="40" r="${r}" fill="none" stroke="#3a3a3a" stroke-width="12"/>
      <circle cx="40" cy="40" r="${r}" fill="none" stroke="${color}" stroke-width="12"
        stroke-dasharray="${(c * pct).toFixed(1)} ${c.toFixed(1)}" transform="rotate(-90 40 40)" stroke-linecap="round"/>
      <text x="40" y="45" text-anchor="middle" font-size="15" font-weight="bold" fill="#fff">${Math.round(pct * 100)}%</text>
    </svg>`;
  }

  // ================= HOME =================
  function renderHome() {
    $('nick').textContent = db.profile.nick;
    $('avatar-img').src = db.profile.photo || 'profile.jpg?v=1';
    // 사이트에서 직접 고친 문구가 있으면 그걸, 없으면 index.html 에 적힌 기본 문구를 보여줌
    if (document.activeElement !== $('motto')) {
      $('motto').textContent = db.profile.mottoCustom && db.profile.motto ? db.profile.motto : DEFAULT_MOTTO;
    }
    const th = todayKey();
    $('month-days').textContent = Object.keys(db.days).filter(k => monthOf(k) === monthOf(th) && k <= th && worked(k)).length;

    // My Log: 가장 최근 컨디션 메모
    const lastMemo = Object.keys(db.days).filter(k => db.days[k].memo).sort().pop();
    $('mylog-text').textContent = lastMemo ? db.days[lastMemo].memo : '투데이에 최근 기록된 내용이 여기에 표시돼요';
    $('mylog-sub').textContent = lastMemo ? `${short(lastMemo)} 컨디션 한 줄` : '오늘의 컨디션을 남겨보세요';

    // 운동한 날 수 (이번 주 월요일부터 / 전체)
    const weekStart = addDays(th, -((parse(th).getDay() + 6) % 7));
    $('week-days').textContent = Object.keys(db.days).filter(k => k >= weekStart && k <= th && worked(k)).length;
    $('total-days').textContent = Object.keys(db.days).filter(worked).length;

    // 잔디: 화면 가로에 꽉 차게 주(월~일) 개수를 정함, 이번 주가 맨 오른쪽
    const t = todayKey();
    const box = $('grass');
    const cell = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--grass-cell')) || 16;
    const avail = (box.clientWidth || box.parentElement.clientWidth - 40) - 18;   // 요일 글자 자리 빼기
    const weeks = Math.max(5, Math.min(53, Math.floor((avail + 3) / (cell + 3))));
    box.style.setProperty('--weeks', weeks);
    $('grass-weeks').textContent = weeks;
    const dow = (parse(t).getDay() + 6) % 7; // 월=0
    const start = addDays(t, -dow - 7 * (weeks - 1));
    const names = ['월', '화', '수', '목', '금', '토', '일'];
    let html = '';
    for (let r = 0; r < 7; r++) {
      html += `<span class="wd">${r % 2 === 0 ? names[r] : ''}</span>`;
      for (let w = 0; w < weeks; w++) {
        const k = addDays(start, w * 7 + r);
        if (k > t) { html += '<span class="g future"></span>'; continue; }
        const q = ratio(k);
        const lvl = q === 0 ? 0 : q <= .25 ? 1 : q <= .5 ? 2 : q < 1 ? 3 : 4;
        html += `<span class="g l${lvl} ${k === t ? 'today' : ''}" title="${short(k)} · ${Math.round(q * 100)}%"></span>`;
      }
    }
    $('grass').innerHTML = html;

    // 몸무게
    const ws = [...db.weights].sort((a, b) => a.date.localeCompare(b.date));
    const last = ws.at(-1);
    $('last-weight').textContent = last ? `${last.kg}kg` : '기록 필요';
    $('last-weight-date').textContent = last ? short(last.date) : '-';
    const pts = [];
    for (let i = 6; i >= 0; i--) {
      const k = addDays(t, -i);
      const w = ws.find(x => x.date === k);
      pts.push({ label: short(k), v: w ? w.kg : null });
    }
    lineChart($('weight-chart'), pts, { unit: '', color: '#111', fill: false });
  }

  $('weight-date').value = todayKey();
  $('weight-form').addEventListener('submit', e => {
    e.preventDefault();
    // "69.8kg", "69,8" 처럼 써도 숫자만 골라서 저장
    const date = $('weight-date').value || todayKey();
    const kg = Math.round(parseFloat($('weight-kg').value.replace(',', '.').replace(/[^0-9.]/g, '')) * 10) / 10;
    const msg = t => { $('weight-msg').textContent = t; $('weight-msg').hidden = false; };
    if (!kg || kg < 20 || kg > 300) { msg('숫자로 몸무게를 적어주세요 (예: 69.8)'); return; }
    db.weights = db.weights.filter(w => w.date !== date);
    db.weights.push({ date, kg });
    save(); $('weight-kg').value = ''; $('weight-kg').blur(); renderHome();
    msg(`${short(date)} ${kg}kg 저장했어요 ✓`);
  });

  $('edit-profile').addEventListener('click', () => {
    const nick = prompt('닉네임', db.profile.nick);
    if (nick === null) return;
    db.profile.nick = nick.trim() || db.profile.nick;
    save(); renderHome();
  });
  // 검정 띠 문구: 눌러서 바로 수정, 다른 곳 누르면 저장 (다 지우면 기본 문구로 돌아감)
  $('motto').addEventListener('blur', e => {
    const v = e.target.innerText.trim();
    db.profile.motto = v;
    db.profile.mottoCustom = !!v && v !== DEFAULT_MOTTO;
    save(); renderHome();
  });
  // 설정 창 열기 / 닫기
  const sheet = $('settings-sheet');
  const openSheet = () => { sheet.hidden = false; requestAnimationFrame(() => sheet.classList.add('open')); document.body.style.overflow = 'hidden'; };
  const closeSheet = () => { sheet.classList.remove('open'); document.body.style.overflow = ''; setTimeout(() => { sheet.hidden = true; }, 200); };
  $('go-settings').addEventListener('click', openSheet);

  // 몸무게 까꿍: 평소엔 흐리게 가려두고, 누르면 15초 동안 보여줌 (다시 누르면 바로 가림)
  let peekTimer;
  document.addEventListener('click', e => {
    if (!e.target.closest('.peek, .peek-card')) return;
    const show = !document.body.classList.contains('weight-shown');
    document.body.classList.toggle('weight-shown', show);
    clearTimeout(peekTimer);
    if (show) peekTimer = setTimeout(() => document.body.classList.remove('weight-shown'), 15000);
  });

  // 프로필 사진: 사진 누르면 앨범에서 골라서 바꾸기 (작게 줄여서 이 기기에 저장)
  $('photo-input').addEventListener('change', async e => {
    const f = e.target.files[0];
    e.target.value = '';
    if (!f) return;
    try {
      const img = await new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = URL.createObjectURL(f); });
      const W = 600, H = 800, s = Math.max(W / img.width, H / img.height);
      const c = document.createElement('canvas'); c.width = W; c.height = H;
      c.getContext('2d').drawImage(img, (W - img.width * s) / 2, (H - img.height * s) / 2, img.width * s, img.height * s);
      URL.revokeObjectURL(img.src);
      db.profile.photo = c.toDataURL('image/jpeg', 0.82);
      save(); renderHome();
    } catch { alert('이 사진은 열 수 없어요. 다른 사진으로 해볼래요?'); }
  });
  $('photo-reset').addEventListener('click', () => { delete db.profile.photo; save(); renderHome(); closeSheet(); });
  sheet.addEventListener('click', e => { if (e.target.closest('[data-close]')) closeSheet(); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && !sheet.hidden) closeSheet(); });
  $('my-log').addEventListener('click', () => go('today'));

  $('export-btn').addEventListener('click', () => {
    const blob = new Blob([JSON.stringify(db, null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `운동기록-백업-${todayKey()}.json`;
    a.click();
    URL.revokeObjectURL(a.href);
  });
  $('import-file').addEventListener('change', async e => {
    const f = e.target.files[0];
    if (!f) return;
    try {
      const data = JSON.parse(await f.text());
      if (!data.days) throw new Error();
      if (!confirm('지금 기록을 백업 파일 내용으로 바꿀까요?')) return;
      db = Object.assign(db, data); save(); renderAll();
      alert('불러왔어요!');
    } catch { alert('백업 파일이 아닌 것 같아요.'); }
    e.target.value = '';
  });

  // ================= TODAY =================
  let cur = todayKey();

  function renderToday() {
    $('today-date').value = cur;
    const cd = parse(cur);
    $('today-label').innerHTML = `${cd.getFullYear()}년 ${cd.getMonth() + 1}월 ${cd.getDate()}일 <small class="wday">${'일월화수목금토'[cd.getDay()]}요일</small>`;
    const m = monthOf(cur);
    $('routine-month').textContent = `${Number(m.slice(5))}월`;
    const r = routineFor(m);
    const d = peekDay(cur) || { checks: {}, difficulty: null, memo: '', meals: [] };

    $('routine-list').innerHTML = r.map((name, i) => `
      <label class="check ${d.checks[name] ? 'done' : ''}">
        <input type="checkbox" data-name="${esc(name)}" ${d.checks[name] ? 'checked' : ''}>
        <span>${esc(name)}</span>
      </label>`).join('') || '<p class="empty">기록 없음 · 아래 버튼으로 루틴을 담아주세요</p>';

    $('difficulty').value = d.difficulty ?? 5;
    $('diff-val').textContent = d.difficulty ?? '-';
    $('diff-label').textContent = d.difficulty ? DIFF_LABELS[d.difficulty] : '슬라이더를 움직여 주세요';
    $('memo').value = d.memo || '';

    $('ban-tag').textContent = `${db.banned.join(', ')} 언급 금지`;
    $('ban-tag').hidden = !db.banned.length;
    $('meal-list').innerHTML = d.meals.map((meal, i) => `
      <li class="${bannedHit(meal.food) ? 'bad' : ''}">
        <span><b>${esc(meal.time)}</b> - ${esc(meal.food)}</span>
        <button type="button" data-del="${i}" aria-label="삭제">✕</button>
      </li>`).join('') || '<li class="empty">기록 없음</li>';
    const hits = d.meals.map(x => bannedHit(x.food)).filter(Boolean);
    $('meal-warn').hidden = !hits.length;
    $('meal-warn').textContent = hits.length ? `"${hits[0]}" 언급 금지! 다시 생각해 봐요.` : '';
  }

  $('routine-list').addEventListener('change', e => {
    const name = e.target.dataset.name;
    if (!name) return;
    day(cur).checks[name] = e.target.checked;
    save(); renderToday();
  });
  $('difficulty').addEventListener('input', e => {
    day(cur).difficulty = Number(e.target.value);
    save();
    $('diff-val').textContent = e.target.value;
    $('diff-label').textContent = DIFF_LABELS[e.target.value];
  });
  $('memo').addEventListener('input', e => { day(cur).memo = e.target.value; save(); });

  $('meal-form').addEventListener('submit', e => {
    e.preventDefault();
    const food = $('meal-food').value.trim();
    if (!food) return;
    day(cur).meals.push({ time: $('meal-time').value, food });
    save(); $('meal-food').value = ''; renderToday();
  });
  $('meal-list').addEventListener('click', e => {
    const i = e.target.dataset.del;
    if (i === undefined) return;
    day(cur).meals.splice(Number(i), 1);
    save(); renderToday();
  });

  $('edit-routine').addEventListener('click', () => {
    const m = monthOf(cur);
    const txt = prompt(`${Number(m.slice(5))}월 고정 루틴을 쉼표(,)로 구분해서 적어 주세요`, routineFor(m).join(', '));
    if (txt === null) return;
    db.routines[m] = txt.split(',').map(s => s.trim()).filter(Boolean);
    save(); renderToday();
  });

  $('today-date').addEventListener('click', e => { try { e.target.showPicker(); } catch {} });
  $('today-date').addEventListener('change', e => { if (e.target.value) { cur = e.target.value; renderToday(); } });
  $('prev-day').addEventListener('click', () => { cur = addDays(cur, -1); renderToday(); });
  $('next-day').addEventListener('click', () => { cur = addDays(cur, 1); renderToday(); });

  // ================= MONTHLY =================
  let curMonth = monthOf(todayKey());

  function renderMonthly() {
    const [y, mo] = curMonth.split('-').map(Number);
    $('month-label').textContent = `${y}년 ${mo}월`;
    const last = new Date(y, mo, 0).getDate();
    const t = todayKey();
    const keys = [];
    for (let i = 1; i <= last; i++) keys.push(`${curMonth}-${pad(i)}`);
    const past = keys.filter(k => k <= t);

    // 캘린더
    const first = new Date(y, mo - 1, 1).getDay(); // 일=0
    let cal = ['일', '월', '화', '수', '목', '금', '토'].map(w => `<span class="wk">${w}</span>`).join('');
    cal += '<span></span>'.repeat(first);
    cal += keys.map(k => {
      const q = ratio(k);
      const cls = [k === t ? 'today' : '', k > t ? 'future' : '', q === 1 ? 'full' : q > 0 ? 'part' : ''].join(' ');
      return `<button type="button" class="cal-day ${cls}" data-day="${k}"><span class="n">${Number(k.slice(8))}</span></button>`;
    }).join('');
    $('cal-grid').innerHTML = cal;

    const workedDays = past.filter(worked);
    const fullDays = past.filter(k => ratio(k) === 1);
    const pct = workedDays.length ? fullDays.length / workedDays.length : 0;
    donut($('donut'), pct, '#fff');
    $('month-title').textContent = `${mo}월 운동 결산`;
    const isThis = curMonth === monthOf(t);
    $('cal-msg').textContent = !past.length ? '아직 오지 않은 달이에요.\n미리 각오를 다져봐요.'
      : !workedDays.length ? (isThis ? '새 출발이에요.\n오늘 한 번으로 첫 칸을 채워봐요.' : '이 달은 기록이 없어요.')
      : isThis && !worked(t) ? `이번 달 ${workedDays.length}일 운동했어요.\n오늘 칸도 채워볼까요?`
      : `${workedDays.length}일 운동했어요.\n잘하고 있어요, 계속 가봐요!`;
    $('month-summary').innerHTML = `운동 <b>${workedDays.length}</b>일 중 <b>${fullDays.length}</b>일 루틴 완료 (${Math.round(pct * 100)}%)`;

    const diffs = keys.map(k => peekDay(k)?.difficulty).filter(Boolean);
    $('month-diff').textContent = diffs.length ? (diffs.reduce((a, b) => a + b, 0) / diffs.length).toFixed(1) : '-';

    lineChart($('rate-chart'), past.map(k => ({ label: String(Number(k.slice(8))), v: Math.round(ratio(k) * 100) })),
      { min: 0, max: 100, color: '#111' });

    // 주차: 1~7일 = 1주차, 8~14일 = 2주차 ...
    const weeks = [];
    keys.forEach(k => {
      const w = Math.floor((Number(k.slice(8)) - 1) / 7);
      (weeks[w] ||= { diffs: [], kgs: [] });
      const d = peekDay(k);
      if (d && d.difficulty) weeks[w].diffs.push(d.difficulty);
      const kg = db.weights.find(x => x.date === k);
      if (kg) weeks[w].kgs.push(kg.kg);
    });
    const avg = a => a.length ? a.reduce((s, v) => s + v, 0) / a.length : null;
    lineChart($('diff-chart'), weeks.map((w, i) => ({ label: `${i + 1}주`, v: avg(w.diffs) })),
      { min: 1, max: 10, color: '#111', fill: false });

    const wl = weeks.map((w, i) => w.kgs.length ? `<li>${i + 1}주차: <b>${avg(w.kgs).toFixed(1)}kg</b></li>` : '').join('');
    $('weight-weeks').innerHTML = wl || '<li class="muted">기록 없음</li>';

    const meals = keys.flatMap(k => (peekDay(k)?.meals || []).map(m => `<li class="${bannedHit(m.food) ? 'warn' : ''}">${short(k)} ${esc(m.time)} - ${esc(m.food)}</li>`));
    $('meal-log').innerHTML = meals.join('') || '<li class="muted">기록 없음</li>';

    const memos = keys.filter(k => peekDay(k)?.memo).map(k => `<li>${short(k)} ${esc(db.days[k].memo)}</li>`);
    $('memo-log').innerHTML = memos.join('') || '<li class="muted">기록 없음</li>';
  }

  const shiftMonth = n => {
    const [y, m] = curMonth.split('-').map(Number);
    const d = new Date(y, m - 1 + n, 1);
    curMonth = `${d.getFullYear()}-${pad(d.getMonth() + 1)}`;
    renderMonthly();
  };
  $('cal-grid').addEventListener('click', e => {
    const b = e.target.closest('[data-day]');
    if (!b) return;
    cur = b.dataset.day; go('today');
  });
  $('prev-month').addEventListener('click', () => shiftMonth(-1));
  $('next-month').addEventListener('click', () => shiftMonth(1));

  // ================= 탭 이동 =================
  const TITLES = { home: 1, today: 1, monthly: 1 };

  function go(tab) {
    if (!TITLES[tab]) tab = 'home';
    document.body.dataset.tab = tab;
    document.querySelectorAll('.tab').forEach(s => s.classList.toggle('active', s.id === tab));
    document.querySelectorAll('.bottom-nav button').forEach(b => b.classList.toggle('active', b.dataset.go === tab));
    if (tab === 'home') renderHome();
    if (tab === 'today') renderToday();
    if (tab === 'monthly') renderMonthly();
    if (location.hash !== '#' + tab) history.replaceState(null, '', '#' + tab);
    window.scrollTo(0, 0);
  }
  document.querySelectorAll('.bottom-nav button').forEach(b => b.addEventListener('click', () => go(b.dataset.go)));

  // ================= 배경 테마 =================
  function applyTheme() {
    const dark = db.theme === 'dark';
    document.body.classList.toggle('dark', dark);
    document.querySelector('meta[name=theme-color]').content = dark ? '#000000' : '#ffffff';
    document.querySelectorAll('[data-theme]').forEach(b => b.classList.toggle('on', b.dataset.theme === (dark ? 'dark' : 'light')));
  }
  document.querySelectorAll('[data-theme]').forEach(b => b.addEventListener('click', () => {
    db.theme = b.dataset.theme; save(); applyTheme();
  }));
  applyTheme();

  function renderAll() { renderHome(); renderToday(); renderMonthly(); }
  // 화면 크기가 바뀌면 (폰 가로/세로) 잔디 다시 그리기
  let rz; window.addEventListener('resize', () => { clearTimeout(rz); rz = setTimeout(renderHome, 150); });
  renderAll();

  // sync.js 가 쓰는 통로: 지금 데이터 꺼내기 / 서버 데이터로 바꾸기
  window.WorkoutApp = {
    get: () => db,
    set: data => {
      db = Object.assign(defaults(), data);
      localStorage.setItem(KEY, JSON.stringify(db));
      applyTheme(); renderAll();
    },
  };
  go(location.hash.slice(1) || 'home');
})();
