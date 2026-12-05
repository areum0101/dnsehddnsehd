/* 여러 기기 동기화: 깃허브 비공개 저장소(data.json)에 기록 저장/불러오기
   - 깃허브 토큰을 PIN 으로 잠가서(AES-GCM) 보관하고, PIN 을 치면 풀어서 씀 */
(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const CFG = window.SYNC_CONFIG || {};
  const TOKEN = 'workout-gh-token';   // 이 기기에서 로그인 유지용
  const LOCK = 'workout-gh-lock';     // 이 기기에 저장된 잠긴 열쇠
  const META = 'workout-sync-meta';
  const API = `https://api.github.com/repos/${CFG.owner}/${CFG.repo}/contents/${CFG.path}`;

  const status = (t, on = false) => { $('sync-status').textContent = t; $('sync-dot').classList.toggle('on', on); };
  const meta = () => { try { return JSON.parse(localStorage.getItem(META)) || {}; } catch { return {}; } };
  const setMeta = m => localStorage.setItem(META, JSON.stringify(m));
  const lockedKey = () => (window.LOCKED_KEY || '').trim() || localStorage.getItem(LOCK) || '';

  // ---------- PIN 으로 잠그기 / 풀기 ----------
  const enc = new TextEncoder(), dec = new TextDecoder();
  const b64 = buf => btoa(String.fromCharCode(...new Uint8Array(buf)));
  const unb64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
  async function keyFrom(pin, salt, iter) {
    const base = await crypto.subtle.importKey('raw', enc.encode(pin), 'PBKDF2', false, ['deriveKey']);
    return crypto.subtle.deriveKey({ name: 'PBKDF2', salt, iterations: iter, hash: 'SHA-256' }, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
  }
  async function lock(token, pin) {
    const salt = crypto.getRandomValues(new Uint8Array(16)), iv = crypto.getRandomValues(new Uint8Array(12)), n = 600000;
    const c = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await keyFrom(pin, salt, n), enc.encode(token));
    return btoa(JSON.stringify({ v: 1, n, s: b64(salt), i: b64(iv), c: b64(c) }));
  }
  async function unlock(locked, pin) {
    const o = JSON.parse(atob(locked));
    const p = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: unb64(o.i) }, await keyFrom(pin, unb64(o.s), o.n), unb64(o.c));
    return dec.decode(p);
  }

  // ---------- 깃허브 읽기 / 쓰기 ----------
  const utf8b64 = s => { const b = enc.encode(s); let r = ''; for (let i = 0; i < b.length; i += 0x8000) r += String.fromCharCode(...b.subarray(i, i + 0x8000)); return btoa(r); };
  const fromB64 = s => dec.decode(unb64(s.replace(/\n/g, '')));
  let token = localStorage.getItem(TOKEN), sha = null, timer = null;

  async function gh(method, body) {
    const r = await fetch(API + (method === 'GET' ? `?t=${Date.now()}` : ''), {
      method, cache: 'no-store',
      headers: { Authorization: `Bearer ${token}`, Accept: 'application/vnd.github+json', ...(body ? { 'Content-Type': 'application/json' } : {}) },
      body: body ? JSON.stringify(body) : undefined,
    });
    if (r.status === 404 && method === 'GET') return null;
    if (!r.ok) { const e = new Error('HTTP ' + r.status); e.status = r.status; throw e; }
    return r.json();
  }
  async function readRemote() {
    const j = await gh('GET');
    if (!j) { sha = null; return null; }
    sha = j.sha;
    return JSON.parse(fromB64(j.content));
  }
  async function push() {
    const data = window.WorkoutApp.get();
    const body = { message: `운동 기록 ${new Date().toLocaleString('ko-KR')}`, content: utf8b64(JSON.stringify(data)) };
    if (sha) body.sha = sha;
    try {
      const j = await gh('PUT', body);
      sha = j.content.sha;
    } catch (e) {
      if (e.status === 409 || e.status === 422) { await readRemote(); return push(); } // 다른 기기가 먼저 저장함 → 최신 sha 로 다시
      throw e;
    }
    setMeta({ synced: data.updatedAt || 0 });
    status('저장됨 · ' + new Date().toLocaleTimeString('ko-KR', { hour: '2-digit', minute: '2-digit' }), true);
  }
  async function pull() {
    status('불러오는 중…', true);
    const remote = await readRemote();
    const local = window.WorkoutApp.get();
    const lAt = local.updatedAt || 0;
    if (!remote) { await push(); return; }
    const rAt = remote.updatedAt || 0;
    const first = meta().synced === undefined;
    if (first && Object.keys(local.days || {}).length && lAt > rAt &&
        !confirm('이 기기에 있는 기록 대신, 저장소의 기록을 불러올까요?\n(취소를 누르면 이 기기 기록을 저장소에 올려요)')) {
      await push(); return;
    }
    if (first || rAt > lAt) {
      window.WorkoutApp.set(remote);
      setMeta({ synced: rAt });
      status('저장소 기록을 불러왔어요', true);
    } else if (lAt > rAt) await push();
    else status('최신 상태예요', true);
  }

  function err(e) {
    console.error(e);
    const s = e && e.status;
    status(
      s === 401 ? '토큰이 만료됐거나 틀렸어요. 처음 연결을 다시 해주세요' :
      s === 403 ? '토큰에 저장소 권한이 없어요 (Contents 읽기/쓰기)' :
      s === 404 ? `${CFG.repo} 저장소를 못 찾았어요. 토큰에 이 저장소가 들어있나요?` :
      !navigator.onLine ? '인터넷 연결을 확인해 주세요' : '오류: ' + (e.message || e)
    );
  }

  // ---------- 화면 ----------
  function ui() {
    const hasKey = !!lockedKey();
    $('pin-form').hidden = !!token || !hasKey;
    $('setup-form').hidden = !!token || hasKey;
    $('sync-now').hidden = $('logout-btn').hidden = !token;
    $('setup-again').hidden = !!token || !hasKey;
    if (!token) status(hasKey ? 'PIN 을 넣으면 저장소 기록을 불러와요' : '처음 연결이 필요해요 (토큰 + PIN)');
  }
  async function loggedIn() {
    ui();
    try { await pull(); } catch (e) { err(e); }
  }

  $('pin-form').addEventListener('submit', async e => {
    e.preventDefault();
    const pin = $('pin-input').value;
    if (!pin) return;
    status('PIN 확인 중…');
    try { token = await unlock(lockedKey(), pin); }
    catch { status('PIN 이 틀렸어요'); return; }
    localStorage.setItem(TOKEN, token);
    $('pin-input').value = '';
    loggedIn();
  });

  $('setup-form').addEventListener('submit', async e => {
    e.preventDefault();
    const t = $('setup-token').value.trim(), p = $('setup-pin').value, p2 = $('setup-pin2').value;
    if (!t) return status('토큰을 넣어주세요');
    if (p.length < 8) return status('PIN 은 8자리 이상으로 해주세요');
    if (p !== p2) return status('PIN 두 개가 달라요');
    status('저장소 확인 중…');
    token = t;
    try { await gh('GET'); } catch (e2) { token = null; err(e2); return; }  // 토큰/저장소 확인
    const locked = await lock(t, p);
    localStorage.setItem(LOCK, locked);
    localStorage.setItem(TOKEN, t);
    $('setup-token').value = $('setup-pin').value = $('setup-pin2').value = '';
    $('key-text').value = locked;
    $('key-box').hidden = false;
    loggedIn();
  });

  $('key-copy').addEventListener('click', async () => {
    try { await navigator.clipboard.writeText($('key-text').value); $('key-copy').textContent = '복사됐어요 ✓'; }
    catch { $('key-text').select(); }
  });
  $('setup-again').addEventListener('click', () => {
    localStorage.removeItem(LOCK); window.LOCKED_KEY = ''; ui();
  });
  $('logout-btn').addEventListener('click', () => {
    localStorage.removeItem(TOKEN); token = null; sha = null; $('key-box').hidden = true; ui();
  });
  $('sync-now').addEventListener('click', () => pull().catch(err));

  // 기록할 때마다 2초 뒤 저장소에 저장
  window.WorkoutSync = {
    onSave() {
      if (!token) return;
      clearTimeout(timer);
      status('저장 중…', true);
      timer = setTimeout(() => push().catch(err), 2000);
    },
  };
  // 다른 기기에서 기록하고 돌아오면 새로 불러오기
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible' && token) pull().catch(err);
  });

  if (token) loggedIn(); else ui();
})();
