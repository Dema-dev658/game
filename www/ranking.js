// 2D ARCADE FIGHT — Online ranking (Firestore, REST only)
// 자동 매칭 1:1에서 두 사람 모두 로그인했을 때만 점수가 걸린다.
// 두 사람의 기기가 각자 결과를 적고, 보고가 맞을 때만 점수가 움직인다. 계산과 순서는 firestore.rules 가 다시 검사한다.
// 숫자(점수식, 15초, 7분, 하루 5판)를 바꾸면 firestore.rules 도 함께 바꾸고 게시해야 한다.
window.RANKING = (() => {
  const CFG = window.CLOUD_CONFIG || {};
  const ACC = window.ACCOUNT;
  const enabled = !!(ACC && ACC.enabled);
  const DOCS_PATH = `projects/${CFG.projectId}/databases/(default)/documents`;
  const DOCS_URL = `https://firestore.googleapis.com/v1/${DOCS_PATH}`;
  const PENDING_KEY = "ArcadeFight2D_Rank_v1";
  const START_RATING = 1000, PAIR_LIMIT = 5, WIN_AFTER_MS = 15000, SILENCE_MS = 7 * 60000;
  const TIERS = [
    { id: "bronze", min: 0, color: "#C98352" },
    { id: "silver", min: 1100, color: "#C4D0DC" },
    { id: "gold", min: 1250, color: "#F5C542" },
    { id: "platinum", min: 1400, color: "#5FD6C0" },
    { id: "diamond", min: 1550, color: "#6FB4FF" },
    { id: "champion", min: 1700, color: "#FF5C8A" }
  ];
  const tierIndex = r => TIERS.reduce((best, t, i) => (r >= t.min ? i : best), 0);

  // ---- 점수식 (firestore.rules 의 stake, afterWin, afterLoss 와 같다) ----
  const stake = (winner, loser) => Math.floor((Math.max(-375, Math.min(375, loser - winner)) + 400) / 25);
  const afterWin = (mine, theirs) => mine + stake(mine, theirs);
  function afterLoss(mine, theirs) {
    const s = stake(theirs, mine);
    return Math.max(800, mine - (mine < 1100 ? Math.floor(s / 2) : s));
  }

  // ---- Firestore ----
  function fail(code) { const e = new Error(code); e.code = code; return e; }
  async function call(path, opts) {
    const token = await ACC.getIdToken();
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 12000);
    try {
      const res = await fetch(DOCS_URL + path, Object.assign({ signal: ctrl.signal }, opts, {
        headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" }
      }));
      const body = await res.json().catch(() => null);
      if (!res.ok) {
        const err = body && (Array.isArray(body) ? body[0] : body).error;
        throw fail((err && err.status) || `HTTP_${res.status}`);
      }
      return body;
    } catch (e) {
      throw e.code && typeof e.code === "string" ? e : fail("NETWORK");
    } finally { clearTimeout(timer); }
  }
  const post = (path, body, keepalive) => call(path, { method: "POST", body: JSON.stringify(body), keepalive: !!keepalive });
  const nameOf = rel => `${DOCS_PATH}/${rel}`;
  function encode(data) {
    const f = {};
    for (const [k, v] of Object.entries(data)) f[k] = typeof v === "number" ? { integerValue: String(v) } : typeof v === "boolean" ? { booleanValue: v } : { stringValue: v };
    return f;
  }
  function decode(doc) {
    const out = { id: doc.name.split("/").pop(), stamp: doc.updateTime };
    for (const [k, v] of Object.entries(doc.fields || {})) {
      out[k] = "integerValue" in v ? Number(v.integerValue) : "timestampValue" in v ? Date.parse(v.timestampValue) : "booleanValue" in v ? v.booleanValue : v.stringValue;
    }
    return out;
  }
  // 서버 시각도 함께 돌려준다. 기기 시계가 틀려도 날짜와 제한 시간이 맞는다.
  async function read(rels) {
    const rows = await post(":batchGet", { documents: rels.map(nameOf) });
    const docs = {};
    let now = 0;
    for (const r of rows) {
      if (r.readTime) now = Date.parse(r.readTime);
      if (r.found) docs[r.found.name.slice(DOCS_PATH.length + 1)] = decode(r.found);
    }
    return { docs, now };
  }
  const update = (rel, data, stamp) => ({
    update: { name: nameOf(rel), fields: encode(data) },
    updateMask: { fieldPaths: Object.keys(data) },
    currentDocument: { updateTime: stamp }
  });
  const commit = (writes, keepalive) => post(":commit", { writes }, keepalive);

  // ---- 이 기기의 상태 ----
  // local: { uid, rank: { rating, wins, losses, rankNo }, want: { 대전 id: "win" | "lose" } }
  let local = null;
  try { local = JSON.parse(localStorage.getItem(PENDING_KEY) || "null"); } catch (_) {}
  const listeners = [];
  const emit = ev => { for (const cb of listeners) { try { cb(ev); } catch (e) { console.error("[Ranking]", e); } } };
  const user = () => (enabled ? ACC.getUser() : null);
  function mine() {
    const u = user();
    if (!u) return null;
    if (!local || local.uid !== u.uid) local = { uid: u.uid, rank: null, want: {} };
    return local;
  }
  function saveLocal() { try { localStorage.setItem(PENDING_KEY, JSON.stringify(local)); } catch (_) {} }
  function remember(rank) {
    const l = mine();
    if (!l) return;
    l.rank = { rating: rank.rating, wins: rank.wins, losses: rank.losses };
    saveLocal();
  }
  const shortName = u => [...(u.nick || "PLAYER")].slice(0, 12).join("") || "PLAYER";

  async function ensureRank(u) {
    const rel = `ranks/${u.uid}`;
    let got = await read([rel]);
    if (!got.docs[rel]) {
      const data = { name: shortName(u), rating: START_RATING, wins: 0, losses: 0, voids: 0, cur: "" };
      await commit([{ update: { name: nameOf(rel), fields: encode(data) }, currentDocument: { exists: false } }]);
      got = await read([rel]);
    }
    remember(got.docs[rel]);
    return { rank: got.docs[rel], now: got.now };
  }

  // ---- 대전 시작 ----
  // 상대에게 계정 번호를 알려 준 뒤, 호스트가 대전 문서를 만들고 게스트가 확인한다.
  let session = null; // { host, send, id, result, uid }
  const status = (s, key, extra) => { if (s === session) emit(Object.assign({ type: "match", key }, extra)); };

  function begin({ host, send }) {
    session = null;
    const u = user();
    if (!u) { send({ k: "rk", no: "foe" }); emit({ type: "match", key: "guest" }); return; }
    const s = session = { host, send, uid: u.uid, id: "", result: "", busy: false };
    // 처음 하는 사람은 점수 문서부터 만들어야 하므로, 게스트가 준비를 마친 뒤 알린다
    if (!host) guard(s, async () => { await freeRank(u); s.busy = false; send({ k: "rk", uid: u.uid }); });
  }
  const START_ERRORS = { PERMISSION_DENIED: "off", BUSY: "pending", LIMIT: "limit" };
  async function guard(s, fn) {
    if (s.busy) return;
    s.busy = true;
    try { await fn(); }
    catch (e) {
      const key = START_ERRORS[e.code] || "off";
      s.send({ k: "rk", no: key });
      status(s, key);
    }
  }
  // 앞 대전이 아직 정산되지 않았으면 먼저 정산해 본다
  async function freeRank(u) {
    let r = await ensureRank(u);
    if (r.rank.cur) {
      await settle();
      r = await ensureRank(u);
      if (r.rank.cur) throw fail("BUSY");
    }
    return r;
  }
  async function hostStart(s, u, foe) {
    const { rank, now } = await freeRank(u);
    const day = Math.floor(now / 86400000);
    const base = `${u.uid < foe ? `${u.uid}_${foe}` : `${foe}_${u.uid}`}_${day}_`;
    const ids = Array.from({ length: PAIR_LIMIT }, (_, n) => `rankMatches/${base}${n}`);
    const { docs } = await read([...ids, `ranks/${foe}`]);
    const foeRank = docs[`ranks/${foe}`];
    const n = ids.findIndex(id => !docs[id]);
    if (n < 0) throw fail("LIMIT");
    if (!foeRank || s.result) return;
    const id = `${base}${n}`;
    await commit([
      {
        update: { name: nameOf(`rankMatches/${id}`), fields: encode({ a: u.uid, b: foe, ra: rank.rating, rb: foeRank.rating, n, ok: false, sa: "", sb: "" }) },
        updateTransforms: [{ fieldPath: "at", setToServerValue: "REQUEST_TIME" }],
        currentDocument: { exists: false }
      },
      update(`ranks/${u.uid}`, { name: shortName(u), cur: id }, rank.stamp)
    ]);
    s.id = id; s.foeRating = foeRank.rating;
    s.send({ k: "rk", id });
    if (s.result) finishSession(s);
  }
  async function guestStart(s, u, id) {
    const rel = `rankMatches/${id}`;
    const { rank } = await freeRank(u);
    const m = (await read([rel])).docs[rel];
    if (!m || m.b !== u.uid || m.ok || s.result) return;
    await commit([update(rel, { ok: true }, m.stamp), update(`ranks/${u.uid}`, { name: shortName(u), cur: id }, rank.stamp)]);
    s.id = id;
    s.send({ k: "rk", ok: true });
    status(s, "on", { mine: m.rb, foe: m.ra });
    if (s.result) finishSession(s);
  }
  function onMessage(m) {
    const s = session, u = user();
    if (!s || !u || u.uid !== s.uid) return;
    if (typeof m.no === "string") status(s, ["pending", "limit", "foe"].includes(m.no) ? m.no : "off");
    else if (m.ok && s.host && s.id) status(s, "on", { mine: mine().rank.rating, foe: s.foeRating });
    else if (s.host && typeof m.uid === "string" && /^[\w-]{1,128}$/.test(m.uid) && m.uid !== u.uid) {
      guard(s, () => hostStart(s, u, m.uid));
    } else if (!s.host && typeof m.id === "string" && /^[\w-]{1,300}$/.test(m.id)) guard(s, () => guestStart(s, u, m.id));
  }

  // ---- 대전 끝 ----
  // result: "win" | "lose". 상대가 사라진 경우에도 "win"으로 적고, 상대도 "win"이라고 하면 무효가 된다.
  function finish(result) {
    const s = session;
    if (!s || s.result) return;
    s.result = result;
    if (s.id) finishSession(s);
  }
  function finishSession(s) {
    const l = mine();
    if (!l || l.uid !== s.uid) return;
    l.want[s.id] = s.result;
    saveLocal();
    emit({ type: "checking" });
    tries = 0;
    const go = () => settle(true).catch(() => {});
    if (settling) settling.then(go, go); else go();
  }
  // 앱이 닫힐 때는 읽고 쓸 시간이 없으므로 내 칸만 바로 적는다. 점수는 다음 실행에서 반영한다
  function abandon() {
    const s = session;
    if (!s || s.result) return;
    s.result = "lose";
    const l = mine();
    if (!s.id || !l || l.uid !== s.uid) return;
    l.want[s.id] = "lose";
    saveLocal();
    const data = { [s.host ? "sa" : "sb"]: "lose" };
    commit([{ update: { name: nameOf(`rankMatches/${s.id}`), fields: encode(data) }, updateMask: { fieldPaths: Object.keys(data) }, currentDocument: { exists: true } }], true).catch(() => {});
  }

  // 정산: 내 보고를 적고, 결과가 정해졌으면 점수를 반영한다. 정해지지 않았으면 나중에 다시 본다.
  let settling = null, retryTimer = null, tries = 0;
  const RETRY_S = [2, 3, 5, 8, 15, 30, 60, 120, 120, 120];
  function settle(keepalive) {
    if (!settling) {
      clearTimeout(retryTimer);
      settling = runSettle(keepalive)
        .then(done => { if (!done) later(); }, e => { later(); throw e; })
        .finally(() => { settling = null; });
    }
    return settling;
  }
  function later() {
    if (tries >= RETRY_S.length) return; // 다음 실행이나 다음 대전에서 이어서 정산한다
    clearTimeout(retryTimer);
    retryTimer = setTimeout(() => settle().catch(() => {}), RETRY_S[tries++] * 1000);
  }
  async function runSettle(keepalive) {
    const u = user(), l = mine();
    if (!u) return true;
    const rankRel = `ranks/${u.uid}`;
    const first = await read([rankRel]);
    const rank = first.docs[rankRel];
    if (!rank) return true;
    remember(rank);
    if (!rank.cur) {
      if (Object.keys(l.want).length) { l.want = {}; saveLocal(); }
      return true;
    }
    const id = rank.cur, rel = `rankMatches/${id}`;
    const { docs, now } = await read([rel]);
    const m = docs[rel];
    if (!m) return true;
    const isA = m.a === u.uid;
    const their = isA ? m.sb : m.sa, foe = isA ? m.rb : m.ra;
    const age = now - m.at, late = age > SILENCE_MS;
    let report = isA ? m.sa : m.sb;
    const writes = [];
    if (!report) {
      const playing = session && session.id === id && !session.result;
      if (playing) return true;
      let want = l.want[id];
      if (!m.ok) { if (!want && age < 60000) return false; want = "void"; }
      else if (their === "win" && (late || !want)) want = "lose"; // 앱이 꺼져 결과를 모르면 상대의 보고를 따른다
      else if (!want) { if (their === "lose") want = "win"; else if (late) want = "void"; else return false; }
      if (want === "win" && age < WIN_AFTER_MS + 1000) return false;
      report = want;
      writes.push(update(rel, { [isA ? "sa" : "sb"]: report }, m.stamp));
    }
    let res = "";
    if (report === "lose") res = "lose";
    else if (report === "void" || their === "win" || their === "void") res = "void";
    else if (their === "lose" || late) res = "win";
    if (!res) {
      if (writes.length) await commit(writes, keepalive);
      return false;
    }
    const next = { rating: rank.rating, wins: rank.wins, losses: rank.losses, voids: rank.voids };
    if (res === "win") { next.rating = afterWin(rank.rating, foe); next.wins += 1; }
    else if (res === "lose") { next.rating = afterLoss(rank.rating, foe); next.losses += 1; }
    else if (m.ok) next.voids += 1;
    writes.push(update(rankRel, Object.assign({ cur: "" }, next), rank.stamp));
    await commit(writes, keepalive);
    delete l.want[id];
    remember(next);
    board = null;
    if (m.ok) emit({ type: "result", result: res, before: rank.rating, after: next.rating });
    else emit({ type: "refresh" });
    return true;
  }

  // ---- 순위표 ----
  let board = null; // { at, top, me, no }
  async function loadBoard() {
    const u = user();
    if (!u) throw fail("NOT_SIGNED_IN");
    if (board && board.uid === u.uid && Date.now() - board.at < 60000) return board;
    const rel = `ranks/${u.uid}`;
    const [rows, own] = await Promise.all([
      post(":runQuery", { structuredQuery: { from: [{ collectionId: "ranks" }], orderBy: [{ field: { fieldPath: "rating" }, direction: "DESCENDING" }], limit: 50 } }),
      read([rel])
    ]);
    const top = rows.filter(r => r.document).map(r => decode(r.document)).filter(r => r.wins + r.losses > 0);
    const me = own.docs[rel] || null;
    let no = 0;
    if (me && me.wins + me.losses > 0) {
      const r = await post(":runAggregationQuery", { structuredAggregationQuery: {
        aggregations: [{ alias: "n", count: {} }],
        structuredQuery: { from: [{ collectionId: "ranks" }], where: { fieldFilter: { field: { fieldPath: "rating" }, op: "GREATER_THAN", value: { integerValue: String(me.rating) } } } }
      } });
      no = Number(r[0].result.aggregateFields.n.integerValue) + 1;
    }
    if (me) {
      remember(me);
      const name = shortName(u);
      if (me.name !== name) {
        await commit([update(rel, { name }, me.stamp)]).catch(() => {});
        for (const r of top) if (r.id === u.uid) r.name = name;
      }
    }
    board = { uid: u.uid, at: Date.now(), top, me, no };
    return board;
  }

  if (enabled) {
    const resume = () => { if (user()) { tries = 0; settle().then(() => emit({ type: "refresh" }), () => {}); } };
    ACC.onChange(() => { board = null; clearTimeout(retryTimer); emit({ type: "refresh" }); resume(); });
    window.addEventListener("online", resume);
    window.addEventListener("load", resume);
    window.addEventListener("pagehide", abandon);
  }

  return {
    enabled, TIERS, tierIndex, stake, afterWin, afterLoss,
    begin, onMessage, finish, loadBoard,
    getLocal: () => { const l = mine(); return l && l.rank; },
    onEvent: cb => { listeners.push(cb); }
  };
})();
