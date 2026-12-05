/* 여러 기기 동기화: Firebase 로그인(PIN) + Firestore 에 기록 저장/불러오기 */
const V = 'https://www.gstatic.com/firebasejs/12.6.0/';

const $ = id => document.getElementById(id);
const META = 'workout-sync-meta';
const meta = () => { try { return JSON.parse(localStorage.getItem(META)) || {}; } catch { return {}; } };
const setMeta = m => localStorage.setItem(META, JSON.stringify(m));

const cfg = window.FIREBASE_CONFIG || {};
const status = (text, on = false) => {
  $('sync-status').textContent = text;
  $('sync-dot').classList.toggle('on', on);
};

if (!cfg.apiKey || !window.LOGIN_EMAIL) {
  status('아직 설정 전이에요 (firebase-config.js)');
  $('pin-form').hidden = true;
} else {
  start().catch(e => status('Firebase 를 불러오지 못했어요 (인터넷 확인)'));
}

async function start() {
  // Firebase 도구를 인터넷에서 불러오기 (설정이 있을 때만)
  const [{ initializeApp }, { getAuth, signInWithEmailAndPassword, signOut, onAuthStateChanged }, { getFirestore, doc, getDoc, setDoc }] =
    await Promise.all([import(V + 'firebase-app.js'), import(V + 'firebase-auth.js'), import(V + 'firebase-firestore.js')]);
  const app = initializeApp(cfg);
  const auth = getAuth(app);
  const fs = getFirestore(app);
  let user = null, timer = null;

  const ref = () => doc(fs, 'users', user.uid);

  async function push() {
    if (!user) return;
    const data = window.WorkoutApp.get();
    const updatedAt = data.updatedAt || Date.now();
    await setDoc(ref(), { data: JSON.stringify(data), updatedAt });
    setMeta({ uid: user.uid, syncedAt: updatedAt });
    status('동기화됨 · ' + new Date().toLocaleTimeString('ko-KR', { hour: '2-digit', minute: '2-digit' }), true);
  }

  async function pull() {
    if (!user) return;
    status('불러오는 중…', true);
    const snap = await getDoc(ref());
    const local = window.WorkoutApp.get();
    const localAt = local.updatedAt || 0;
    if (!snap.exists()) { await push(); return; }          // 서버에 아직 없음 → 이 기기 기록 올림
    const remoteAt = snap.data().updatedAt || 0;
    const m = meta();
    const firstTime = m.uid !== user.uid;                 // 이 기기에서 처음 로그인
    const hasLocal = Object.keys(local.days || {}).length > 0;
    if (firstTime && hasLocal && localAt > remoteAt &&
        !confirm('이 기기에 있는 기록 대신, 서버에 저장된 기록을 불러올까요?\n(취소를 누르면 이 기기 기록을 서버에 올려요)')) {
      await push(); return;
    }
    if (firstTime || remoteAt > localAt) {
      window.WorkoutApp.set(JSON.parse(snap.data().data));
      setMeta({ uid: user.uid, syncedAt: remoteAt });
      status('서버 기록을 불러왔어요', true);
    } else if (localAt > remoteAt) {
      await push();
    } else {
      status('동기화됨', true);
    }
  }

  window.WorkoutSync = {
    onSave() {
      if (!user) return;
      clearTimeout(timer);
      status('저장 중…', true);
      timer = setTimeout(() => push().catch(err), 1200);
    },
  };

  function err(e) {
    console.error(e);
    const c = e && e.code || '';
    status(
      c.includes('invalid-credential') || c.includes('wrong-password') ? 'PIN 이 틀렸어요' :
      c.includes('too-many-requests') ? '너무 많이 틀렸어요. 잠시 후 다시 해주세요' :
      c.includes('permission-denied') ? 'Firestore 규칙을 확인해 주세요' :
      c.includes('network') ? '인터넷 연결을 확인해 주세요' : '오류: ' + (c || e.message)
    );
  }

  onAuthStateChanged(auth, u => {
    user = u;
    $('pin-form').hidden = !!u;
    $('logout-btn').hidden = !u;
    $('sync-now').hidden = !u;
    if (u) pull().catch(err);
    else status('로그인하면 다른 기기와 기록이 이어져요');
  });

  $('pin-form').addEventListener('submit', async e => {
    e.preventDefault();
    const pin = $('pin-input').value.trim();
    if (!pin) return;
    status('로그인 중…');
    try {
      await signInWithEmailAndPassword(auth, window.LOGIN_EMAIL, pin);
      $('pin-input').value = '';
    } catch (e2) { err(e2); }
  });
  $('logout-btn').addEventListener('click', () => signOut(auth));
  $('sync-now').addEventListener('click', () => pull().catch(err));

  // 다른 기기에서 기록하고 돌아왔을 때 자동으로 새로 불러오기
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible' && user) pull().catch(err);
  });
}
