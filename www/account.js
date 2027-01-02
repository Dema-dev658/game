// 2D ARCADE FIGHT — Account (Firebase Auth) & Cloud Save (Firestore), REST only
window.ACCOUNT = (() => {
  const CFG = window.CLOUD_CONFIG || {};
  const store = window.SAVE_STORE;
  const save = store.get();
  const enabled = !!(CFG.apiKey && CFG.projectId && window.fetch);
  const META_KEY = "ArcadeFight2D_Account_v1";
  const AUTH_URL = "https://identitytoolkit.googleapis.com/v1/accounts:";
  const TOKEN_URL = "https://securetoken.googleapis.com/v1/token";
  const DOCS_PATH = `projects/${CFG.projectId}/databases/(default)/documents`;
  const DOCS_URL = `https://firestore.googleapis.com/v1/${DOCS_PATH}`;
  const DOC_URL = `${DOCS_URL}/users/`;
  const PUSH_DELAY = 15000;
  // 기기마다 다른 설정은 계정에 올리지 않는다
  const DEVICE_KEYS = ["crtEnabled", "bgmMuted", "sfxMuted", "bgmVol", "sfxVol", "announcer", "screenShake", "showBoxes", "showDamage", "hitFlash", "aiDifficulty", "lang", "introSeen", "controls"];

  // meta: { uid, email, nick, refreshToken, expired, synced, updateTime }
  // synced = 마지막으로 서버와 일치했던 진행 데이터(JSON 문자열)
  let meta = null;
  try { meta = JSON.parse(localStorage.getItem(META_KEY) || "null"); } catch (_) {}
  let idToken = "", idTokenExp = 0, tokenPromise = null;
  const listeners = [];

  function saveMeta() {
    try {
      if (meta) localStorage.setItem(META_KEY, JSON.stringify(meta));
      else localStorage.removeItem(META_KEY);
    } catch (_) {}
  }
  function getUser() { return meta && !meta.expired ? { uid: meta.uid, nick: meta.nick } : null; }
  function emit() {
    for (const cb of listeners) { try { cb(getUser()); } catch (e) { console.error("[Account]", e); } }
  }

  // ---- Progress data -------------------------------------------------------
  const isObj = v => !!v && typeof v === "object" && !Array.isArray(v);
  function canonical(v) {
    if (!isObj(v)) return v;
    const out = {};
    for (const k of Object.keys(v).sort()) out[k] = canonical(v[k]);
    return out;
  }
  function progressOf(src) {
    const out = {};
    for (const k of Object.keys(src)) if (!DEVICE_KEYS.includes(k)) out[k] = src[k];
    return JSON.stringify(canonical(out));
  }
  const localProgress = () => progressOf(save);
  const defaultProgress = () => progressOf(store.defaults());
  const restoredAt = p => p.restoredAt || 0;
  function applyProgress(json) {
    const p = JSON.parse(json);
    // 백업을 되돌린 진행으로 바뀔 때는 그 안에 없는 항목도 지운다
    if (restoredAt(p) !== restoredAt(save)) for (const k of Object.keys(save)) if (!(k in p) && !DEVICE_KEYS.includes(k)) delete save[k];
    for (const k of Object.keys(p)) if (!DEVICE_KEYS.includes(k)) save[k] = p[k];
    store.save();
    if (window.GAME_UI) window.GAME_UI.refresh();
  }
  // 보유 스킨·칭호는 합집합, 기록은 최댓값, 코인은 각자 번 만큼 더하고 쓴 만큼 뺀다
  function mergeValue(cloud, local, preferLocal) {
    if (local === undefined) return cloud;
    if (cloud === undefined) return local;
    if (isObj(cloud) && isObj(local)) {
      const out = {};
      for (const k of new Set([...Object.keys(cloud), ...Object.keys(local)])) out[k] = mergeValue(cloud[k], local[k], preferLocal);
      return out;
    }
    if (typeof cloud === "number" && typeof local === "number") return Math.max(cloud, local);
    if (typeof cloud === "boolean" && typeof local === "boolean") return cloud || local;
    return preferLocal ? local : cloud;
  }
  function mergeProgress(cloudJson, localJson, baseJson, preferLocal) {
    const cloud = JSON.parse(cloudJson), local = JSON.parse(localJson), base = JSON.parse(baseJson);
    // 같은 계정에서 한쪽이 백업을 되돌렸으면 합치지 않고 되돌린 쪽을 따른다. 합치면 되돌리기 전 값이 되살아난다.
    // 밀려난 쪽의 진행은 이 기기의 자동 백업에 남긴다
    if (preferLocal && restoredAt(cloud) !== restoredAt(local)) {
      const mine = restoredAt(local) > restoredAt(cloud), win = mine ? local : cloud, lose = mine ? cloud : local;
      if (window.BACKUP) window.BACKUP.keep("sync", mine ? cloudJson : localJson);
      win.coins = (win.coins || 0) + window.DAILY.owed(win.daily, lose.daily);
      win.daily = window.DAILY.merge(cloud.daily, local.daily, base.daily).daily;
      return JSON.stringify(canonical(win));
    }
    const out = mergeValue(cloud, local, preferLocal);
    // 미션과 출석은 따로 합친다. 두 기기에서 같은 보상을 받았으면 한 번 몫을 뺀다
    const { daily, dup } = window.DAILY.merge(cloud.daily, local.daily, base.daily);
    out.daily = daily;
    out.restoredAt = restoredAt(cloud);
    out.coins = Math.max(0, (cloud.coins || 0) + (local.coins || 0) - (base.coins || 0) - dup);
    return JSON.stringify(canonical(out));
  }

  // ---- Network -------------------------------------------------------------
  function fail(code) { const e = new Error(code); e.code = code; return e; }
  async function request(url, opts) {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 12000);
    let res, body = null;
    try {
      res = await fetch(url, Object.assign({ signal: ctrl.signal }, opts));
      const text = await res.text();
      try { body = text ? JSON.parse(text) : null; } catch (_) {}
    } catch (_) {
      throw fail("NETWORK");
    } finally { clearTimeout(timer); }
    return { ok: res.ok, status: res.status, body };
  }
  // Auth 오류는 "WEAK_PASSWORD : ..." 형태로도 온다
  const errCode = r => String((r.body && r.body.error && r.body.error.message) || `HTTP_${r.status}`).split(/[ :]/)[0];
  async function authCall(method, payload, headers) {
    const r = await request(`${AUTH_URL}${method}?key=${encodeURIComponent(CFG.apiKey)}`, {
      method: "POST", headers: Object.assign({ "Content-Type": "application/json" }, headers), body: JSON.stringify(payload)
    });
    if (!r.ok) throw fail(errCode(r));
    return r.body;
  }
  function setIdToken(token, expiresIn) {
    idToken = token; idTokenExp = Date.now() + (Number(expiresIn) - 120) * 1000;
  }
  async function getIdToken() {
    if (!meta || meta.expired) throw fail("NOT_SIGNED_IN");
    if (idToken && Date.now() < idTokenExp) return idToken;
    if (!tokenPromise) {
      const m = meta;
      tokenPromise = (async () => {
        const r = await request(`${TOKEN_URL}?key=${encodeURIComponent(CFG.apiKey)}`, {
          method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" },
          body: `grant_type=refresh_token&refresh_token=${encodeURIComponent(m.refreshToken)}`
        });
        if (meta !== m) throw fail("NOT_SIGNED_IN");
        if (!r.ok) {
          const code = errCode(r);
          if (/^(TOKEN_EXPIRED|USER_DISABLED|USER_NOT_FOUND|INVALID_REFRESH_TOKEN)$/.test(code)) {
            meta.expired = true; saveMeta(); emit();
          }
          throw fail(code);
        }
        m.refreshToken = r.body.refresh_token; saveMeta();
        setIdToken(r.body.id_token, r.body.expires_in);
        return idToken;
      })().finally(() => { tokenPromise = null; });
    }
    return tokenPromise;
  }
  async function readDoc(uid, token) {
    const r = await request(DOC_URL + uid, { headers: { Authorization: `Bearer ${token}` } });
    if (r.status === 404) return null;
    if (!r.ok) throw fail(`SAVE_${r.status}`);
    const json = r.body.fields.save.stringValue;
    return { json: JSON.stringify(canonical(JSON.parse(json))), updateTime: r.body.updateTime };
  }
  // 다른 기기가 먼저 저장했으면 null 을 돌려준다
  async function writeDoc(uid, token, json, updateTime, keepalive) {
    const r = await request(`${DOCS_URL}:commit`, {
      method: "POST", keepalive: !!keepalive,
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: JSON.stringify({ writes: [{
        update: { name: `${DOCS_PATH}/users/${uid}`, fields: { save: { stringValue: json } } },
        currentDocument: updateTime ? { updateTime } : { exists: false }
      }] })
    });
    if (r.ok) return r.body.writeResults[0].updateTime;
    const st = r.body && r.body.error && r.body.error.status;
    if (r.status === 404 || r.status === 409 || st === "FAILED_PRECONDITION") return null;
    throw fail(`SAVE_${r.status}`);
  }

  // ---- Sync ----------------------------------------------------------------
  let syncing = null, pushTimer = null;
  const isDirty = () => !!meta && localProgress() !== meta.synced;

  async function runSync(pull, keepalive) {
    const m = meta;
    const token = await getIdToken();
    for (let i = 0; i < 4; i++) {
      if (pull) {
        const doc = await readDoc(m.uid, token);
        if (meta !== m) return;
        if (doc && doc.updateTime !== m.updateTime) {
          const next = isDirty() ? mergeProgress(doc.json, localProgress(), m.synced, true) : doc.json;
          m.synced = doc.json; m.updateTime = doc.updateTime;
          saveMeta();
          applyProgress(next);
        } else if (!doc) { m.updateTime = ""; }
      }
      if (!isDirty() && m.updateTime) return;
      const json = localProgress();
      const stamp = await writeDoc(m.uid, token, json, m.updateTime, keepalive);
      if (meta !== m) return;
      if (stamp) { m.synced = json; m.updateTime = stamp; saveMeta(); return; }
      pull = true;
    }
    throw fail("SAVE_CONFLICT");
  }
  function sync(pull, keepalive) {
    if (!getUser()) return Promise.resolve();
    clearTimeout(pushTimer); pushTimer = null;
    const prev = syncing || Promise.resolve();
    const p = prev.catch(() => {}).then(() => (getUser() ? runSync(pull, keepalive) : undefined));
    syncing = p;
    p.catch(() => {}).then(() => {
      if (syncing === p) syncing = null;
      if (isDirty()) schedulePush();
    });
    return p;
  }
  function schedulePush() {
    if (pushTimer || !getUser() || !isDirty()) return;
    pushTimer = setTimeout(() => { pushTimer = null; sync(false).catch(() => {}); }, PUSH_DELAY);
  }

  // ---- Public actions ------------------------------------------------------
  async function openSession(auth, email, nick, isNew) {
    const token = auth.idToken;
    const relogin = !!meta && meta.uid === auth.localId;
    if (meta && !relogin) throw fail("OTHER_ACCOUNT");
    // 방금 만든 계정에는 저장 문서가 없다. 저장 서버가 잠시 안 되더라도 가입은 끝나게 읽지 않는다
    const doc = isNew ? null : await readDoc(auth.localId, token);
    const next = { uid: auth.localId, email, nick, refreshToken: auth.refreshToken, synced: "", updateTime: "" };
    const local = localProgress();
    let merged = local;
    if (doc) {
      merged = mergeProgress(doc.json, local, relogin ? meta.synced || defaultProgress() : defaultProgress(), relogin);
      next.synced = doc.json; next.updateTime = doc.updateTime;
    } else {
      // 첫 저장이 실패한 채 앱이 꺼져도, 게스트 진행을 기준점으로 삼아 코인이 두 번 더해지지 않게 한다
      next.synced = local;
    }
    meta = next;
    setIdToken(token, auth.expiresIn);
    saveMeta();
    applyProgress(merged);
    emit();
    await sync(false).catch(() => {});
  }
  async function signUp(email, password, nick) {
    const auth = await authCall("signUp", { email, password, displayName: nick, returnSecureToken: true });
    await openSession(auth, email, nick, true);
  }
  function nickFromToken(token) {
    try {
      const raw = atob(token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/"));
      return JSON.parse(new TextDecoder().decode(Uint8Array.from(raw, c => c.charCodeAt(0)))).name || "";
    } catch (_) { return ""; }
  }
  async function signIn(id, password) {
    const email = (CFG.loginAliases || {})[id.toLowerCase()] || id;
    const auth = await authCall("signInWithPassword", { email, password, returnSecureToken: true });
    await openSession(auth, auth.email || email, nickFromToken(auth.idToken) || auth.displayName || "PLAYER");
  }
  function resetPassword(email) {
    // 메일도 게임에서 고른 언어로 보낸다
    const lang = window.I18N ? window.I18N.getLang() : "ko";
    return authCall("sendOobCode", { requestType: "PASSWORD_RESET", email }, { "X-Firebase-Locale": lang === "zh" ? "zh-CN" : lang });
  }
  async function setNick(nick) {
    const m = meta;
    await authCall("update", { idToken: await getIdToken(), displayName: nick, returnSecureToken: false });
    if (meta !== m) return;
    m.nick = nick; idToken = ""; // 다음 토큰에 새 이름이 담기도록 다시 발급받는다
    saveMeta(); emit();
  }
  function clearSession() {
    meta = null; idToken = ""; idTokenExp = 0;
    clearTimeout(pushTimer); pushTimer = null;
    saveMeta();
  }
  // 저장하지 못한 진행이 있으면 UNSYNCED 로 실패한다. force 면 버리고 로그아웃한다
  async function signOut(force) {
    if (!force) {
      if (meta && meta.expired) { if (isDirty()) throw fail("UNSYNCED"); }
      else {
        try { await sync(false); } catch (_) {}
        if (isDirty() || (meta && !meta.updateTime)) throw fail("UNSYNCED");
      }
    }
    clearSession();
    const tutorialDone = save.tutorialDone;
    const fresh = JSON.parse(defaultProgress());
    fresh.tutorialDone = tutorialDone;
    applyProgress(JSON.stringify(fresh));
    emit();
  }
  // 계정과 서버 저장 데이터를 지운다. 이 기기의 진행은 게스트로 남는다
  async function deleteAccount(password) {
    const auth = await authCall("signInWithPassword", { email: meta.email, password, returnSecureToken: true });
    const uid = meta.uid;
    if (auth.localId !== uid) throw fail("OTHER_ACCOUNT");
    clearTimeout(pushTimer); pushTimer = null;
    if (syncing) await syncing.catch(() => {});
    const r = await request(DOC_URL + uid, { method: "DELETE", headers: { Authorization: `Bearer ${auth.idToken}` } });
    if (!r.ok && r.status !== 404) throw fail(`SAVE_${r.status}`);
    // 순위표에서도 지운다. 403은 서버에 랭킹 규칙이 아직 게시되지 않은 경우라 지울 것이 없다
    const rank = await request(`${DOCS_URL}/ranks/${uid}`, { method: "DELETE", headers: { Authorization: `Bearer ${auth.idToken}` } });
    if (!rank.ok && rank.status !== 404 && rank.status !== 403) throw fail(`SAVE_${rank.status}`);
    await authCall("delete", { idToken: auth.idToken });
    if (window.BACKUP) window.BACKUP.toGuest(uid);
    clearSession();
    emit();
  }

  if (enabled) {
    store.onSave(schedulePush);
    window.addEventListener("online", () => { sync(true).catch(() => {}); });
    document.addEventListener("visibilitychange", () => {
      if (document.visibilityState === "hidden" && isDirty()) sync(false, true).catch(() => {});
    });
    window.addEventListener("load", () => { sync(true).catch(() => {}); });
  }

  return {
    enabled, getUser, getIdToken, signUp, signIn, signOut, resetPassword, setNick, deleteAccount,
    sync: () => sync(true),
    isDirty,
    // backup.js 가 쓴다. 만료된 로그인도 같은 계정으로 본다
    ownerId: () => (meta ? meta.uid : ""),
    progress: localProgress, defaultProgress, applyProgress,
    lastSynced: () => (meta ? meta.synced : ""),
    getEmail: () => (meta ? meta.email : ""),
    isExpired: () => !!(meta && meta.expired),
    onChange: cb => { listeners.push(cb); }
  };
})();
