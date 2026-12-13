// 운동 기록 위젯 (아이폰 Scriptable 앱용)
// - 비공개 저장소 workout-data 의 data.json 을 읽어서 홈 화면에 보여줘요
// - 토큰은 아이폰 키체인(Keychain)에 저장돼요. 스크립트 파일 안에는 안 들어가요.
// - 위젯을 누르면 운동 사이트가 열려요.

// ✏️ 설정
const OWNER = "areum0101";
const REPO = "workout-data";
const FILE = "data.json";
const SITE = "https://areum0101.github.io/dnsehddnsehd/#today";
const KEY = "workout-gh-token";              // 키체인에 저장되는 이름

// 🎨 색 (사이트랑 똑같이: 검정 / 흰색 / 회색 + 분홍 포인트)
const BG = new Color("#000000");
const CARD = new Color("#1a1a1a");
const TEXT = new Color("#f2f2f2");
const MUTED = new Color("#8a8a8a");
const PINK = new Color("#ffe5ec");
const GRASS = ["#1f1f1f", "#3a3a3a", "#6a6a6a", "#a8a8a8", "#f2f2f2"];

// 사이트(app.js)의 기본 루틴과 같아야 잔디 진하기가 맞아요
const DEFAULT_ROUTINE = [
  "걷기 10~15분 (속도 5.0~6.0)",
  "인터벌: 1분 달리기 + 1분 걷기 × 5세트",
  "천국의 계단: 150계단부터 10계단씩 올려 300계단 유지",
  "일립티컬 1분 + 근력 12개 + 30초 휴식 × 5세트",
  "하복근 12개 × 5세트",
  "상복근 12개 × 5세트",
  "철봉 매달리기 10초 × 3세트",
  "마무리 걷기 5분",
];

// ---------- 토큰 ----------
async function getToken(forceAsk) {
  if (!forceAsk && Keychain.contains(KEY)) return Keychain.get(KEY);
  if (config.runsInWidget) return null;           // 위젯에선 물어볼 수 없음 → 앱에서 한 번 실행 필요
  const a = new Alert();
  a.title = "깃허브 토큰";
  a.message = "workout-data 저장소를 읽을 수 있는 토큰을 붙여넣어 주세요.\n(아이폰 키체인에 저장돼요)";
  a.addSecureTextField("github_pat_...");
  a.addAction("저장");
  a.addCancelAction("취소");
  if ((await a.present()) === -1) return null;
  const t = a.textFieldValue(0).trim();
  if (t) Keychain.set(KEY, t);
  return t || null;
}

// ---------- 데이터 불러오기 ----------
async function loadData(token) {
  const r = new Request(`https://api.github.com/repos/${OWNER}/${REPO}/contents/${FILE}`);
  r.headers = { Authorization: `Bearer ${token}`, Accept: "application/vnd.github.raw+json" };
  const text = await r.loadString();
  const code = r.response.statusCode;
  if (code !== 200) throw new Error(code === 401 ? "토큰이 틀렸거나 만료됐어요" : code === 404 ? "저장소/파일을 못 찾았어요" : "오류 " + code);
  return JSON.parse(text);
}

// ---------- 날짜 / 계산 (사이트와 같은 방식) ----------
const pad = n => String(n).padStart(2, "0");
const keyOf = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const addDays = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };

function makeCalc(db) {
  const routines = db.routines || {}, days = db.days || {};
  const routineFor = m => routines[m] || (Object.keys(routines).filter(x => x < m).sort().map(x => routines[x]).pop()) || DEFAULT_ROUTINE;
  const ratio = k => {
    const d = days[k];
    if (!d || !d.checks) return 0;
    const r = routineFor(k.slice(0, 7));
    const done = r.filter(n => d.checks[n]).length;
    if (done) return done / r.length;
    return Object.values(d.checks).some(Boolean) ? 0.25 : 0;  // 루틴 이름이 바뀌었어도 체크한 날은 표시
  };
  return { ratio, worked: k => ratio(k) > 0, days };
}

// ---------- 잔디 그림 ----------
function grassImage(calc, today, weeks, cell, gap) {
  const dc = new DrawContext();
  dc.size = new Size(weeks * (cell + gap) - gap, 7 * (cell + gap) - gap);
  dc.opaque = false;
  dc.respectScreenScale = true;
  const dow = (today.getDay() + 6) % 7;                 // 월=0
  const start = addDays(today, -dow - 7 * (weeks - 1));
  const tk = keyOf(today);
  for (let w = 0; w < weeks; w++) for (let r = 0; r < 7; r++) {
    const d = addDays(start, w * 7 + r), k = keyOf(d);
    const rect = new Rect(w * (cell + gap), r * (cell + gap), cell, cell);
    const p = new Path(); p.addRoundedRect(rect, cell * 0.22, cell * 0.22);
    if (k > tk) { dc.setStrokeColor(new Color("#2a2a2a")); dc.setLineWidth(1); dc.addPath(p); dc.strokePath(); continue; }
    const q = calc.ratio(k);
    const lvl = q === 0 ? 0 : q <= .25 ? 1 : q <= .5 ? 2 : q < 1 ? 3 : 4;
    dc.setFillColor(new Color(GRASS[lvl])); dc.addPath(p); dc.fillPath();
    if (k === tk) { dc.setStrokeColor(PINK); dc.setLineWidth(2); dc.addPath(p); dc.strokePath(); }
  }
  return dc.getImage();
}

// ---------- 위젯 ----------
function text(stack, s, size, color = TEXT, weight = "regular") {
  const t = stack.addText(s);
  t.font = weight === "heavy" ? Font.heavySystemFont(size) : weight === "bold" ? Font.boldSystemFont(size) : Font.systemFont(size);
  t.textColor = color;
  t.lineLimit = 1;
  t.minimumScaleFactor = 0.6;
  return t;
}

function errorWidget(msg) {
  const w = new ListWidget();
  w.backgroundColor = BG;
  w.url = SITE;
  text(w, "운동 기록", 13, PINK, "bold");
  w.addSpacer(6);
  const t = w.addText(msg); t.font = Font.systemFont(12); t.textColor = TEXT;
  return w;
}

function buildWidget(db, family) {
  const calc = makeCalc(db);
  const now = new Date(), tk = keyOf(now);
  const weekStart = addDays(now, -((now.getDay() + 6) % 7));
  const keys = Object.keys(calc.days);
  const weekN = keys.filter(k => k >= keyOf(weekStart) && k <= tk && calc.worked(k)).length;
  const monthN = keys.filter(k => k.slice(0, 7) === tk.slice(0, 7) && k <= tk && calc.worked(k)).length;
  const todayDone = calc.worked(tk);
  const w8 = (db.weights || []).slice().sort((a, b) => a.date.localeCompare(b.date)).pop();

  const w = new ListWidget();
  w.backgroundColor = BG;
  w.url = SITE;
  w.setPadding(14, 14, 14, 14);
  w.refreshAfterDate = new Date(Date.now() + 30 * 60 * 1000);   // 30분마다 새로고침

  if (family === "small") {
    // 정사각형: 이번 주 / 이번 달 / 오늘 완료 여부만
    text(w, "★ THIS WEEK", 11, PINK, "bold");
    const row = w.addStack(); row.bottomAlignContent();
    text(row, String(weekN), 44, TEXT, "heavy"); row.addSpacer(3); text(row, "일 운동", 14, MUTED, "bold");
    w.addSpacer(4);
    text(w, `이번 달 ${monthN}일`, 13, TEXT, "bold");
    w.addSpacer();
    const badge = w.addStack();
    badge.backgroundColor = todayDone ? PINK : CARD;
    badge.cornerRadius = 9;
    badge.setPadding(4, 9, 4, 9);
    text(badge, todayDone ? "오늘 완료 ✓" : "오늘 아직!", 12, todayDone ? new Color("#111111") : TEXT, "bold");
    return w;
  }

  // 중간 / 큰 위젯
  const main = w.addStack(); main.centerAlignContent();
  const left = main.addStack(); left.layoutVertically();
  text(left, "★ THIS WEEK", 11, PINK, "bold");
  const row = left.addStack(); row.bottomAlignContent();
  text(row, String(weekN), 40, TEXT, "heavy"); row.addSpacer(3); text(row, "일 운동", 14, MUTED, "bold");
  left.addSpacer(6);
  text(left, `이번 달 ${monthN}일`, 12, TEXT, "bold");
  // 체중은 홈 화면에 그대로 보이니까 위젯엔 안 보여줘요
  left.addSpacer(4);
  const badge = left.addStack();
  badge.backgroundColor = todayDone ? PINK : CARD;
  badge.cornerRadius = 9;
  badge.setPadding(3, 8, 3, 8);
  text(badge, todayDone ? "오늘 완료 ✓" : "오늘 아직!", 11, todayDone ? new Color("#111111") : TEXT, "bold");

  main.addSpacer();
  const right = main.addStack(); right.layoutVertically();
  right.addImage(grassImage(calc, now, 5, 13, 4));
  return w;
}

// ---------- 실행 ----------
let widget;
try {
  const forceAsk = !config.runsInWidget && Keychain.contains(KEY) &&
    (await (() => { const a = new Alert(); a.title = "운동 기록 위젯"; a.addAction("미리보기"); a.addAction("토큰 다시 넣기"); return a.present(); })()) === 1;
  const token = await getToken(forceAsk);
  if (!token) widget = errorWidget("Scriptable 앱에서 이 스크립트를 한 번 실행해서 토큰을 넣어주세요");
  else widget = buildWidget(await loadData(token), config.widgetFamily || (config.runsInWidget ? "medium" : "small"));
} catch (e) {
  widget = errorWidget(String(e.message || e));
}

if (config.runsInWidget) Script.setWidget(widget);
else await widget.presentSmall();
Script.complete();
