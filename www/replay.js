// 2D ARCADE FIGHT — 최근 3경기 리플레이 (KO / EN / JA / ZH)
// 경기 화면을 60Hz 틱 단위로 기록하고, 다시 볼 때는 engine.js의 그리기를 그대로 써서 보여 준다.
// 입력이 아니라 화면 상태를 기록하므로 난수, AI, 온라인 보정과 상관없이 그 기기에서 본 그대로 나온다.
//
// 기록하는 것
//   프레임: 파이터의 위치와 자세. 3틱마다, 또는 상태가 바뀐 틱에 남긴다. 예측과 다른 값만 정수 차이로 적는다.
//   이벤트: 소리, 이펙트, 배너, 시간, 라운드처럼 한순간에 일어난 일. FX / MOTION / AUDIO 함수는 감싸서 자동으로 기록한다.
//   5초마다 새 묶음(chunk)을 시작한다. 묶음은 혼자서도 풀 수 있어 원하는 시점으로 바로 건너뛸 수 있다.
//
// 저장: IndexedDB "ArcadeFight2D_Replays". 이 기기에만 있고 계정 동기화와 백업에는 들어가지 않는다.
// 기록 형식을 바꾸면 VERSION을 올린다. 다른 버전의 기록은 지운다.
window.REPLAY = (() => {
  const VERSION = 1, KEEP = 3;
  const MODES = ["AI", "1v1", "2v2", "Online", "Wave"];
  const EVERY = 3, CHUNK = 300, MAX_TICKS = 60 * 60 * 10; // 10분이 넘으면 앞부분부터 버린다
  const DT = 1 / 60, SKIP = 60 * 5, SPEEDS = [1, 2, 0.5];
  const AUDIO = window.AUDIO, FX = window.FX, MOTION = window.MOTION;
  const L = (ko, en, ja, zh) => ({ ko, en, ja, zh });
  const UI = {
    title:  L("리플레이", "Replays", "リプレイ", "回放"),
    sub:    L("최근 3경기가 이 기기에 자동으로 저장됩니다.", "Your last 3 matches are saved on this device automatically.", "直近3試合がこの端末に自動保存されます。", "最近3场对战会自动保存在本设备。"),
    card:   L("최근 3경기 다시 보기 · 자동 저장", "Rewatch your last 3 matches · auto-saved", "直近3試合を見返す · 自動保存", "重看最近3场 · 自动保存"),
    empty:  L("아직 저장된 경기가 없습니다. 한 경기를 끝내면 여기에 나타납니다.", "No matches yet. Finish one and it will appear here.", "まだ試合がありません。1試合終えるとここに表示されます。", "还没有对战记录。完成一场后会显示在这里。"),
    loading: L("불러오는 중...", "Loading...", "読み込み中...", "加载中..."),
    watch:  L("보기", "Watch", "見る", "观看"),
    exit:   L("나가기", "Exit", "終了", "退出"),
    AI:     L("AI 대전", "VS AI", "AI対戦", "AI对战"),
    "1v1":  L("한 컴퓨터 대전", "Local 2P", "ローカル2P", "本地双人"),
    "2v2":  L("2:2 팀전", "2v2 Team", "2対2チーム戦", "2对2团队战"),
    online: L("온라인 1:1", "Online 1v1", "オンライン1対1", "在线1对1"),
    onlineTeam: L("온라인 2:2", "Online 2v2", "オンライン2対2", "在线2对2"),
    Wave:   L("웨이브 돌파", "Wave Rush", "ウェーブ突破", "波次突破"),
    win:    L("승리", "WIN", "勝利", "胜利"),
    lose:   L("패배", "LOSE", "敗北", "失败"),
    p1:     L("1P 승리", "1P WINS", "1P勝利", "1P胜利"),
    p2:     L("2P 승리", "2P WINS", "2P勝利", "2P胜利"),
    left:   L("연결 끊김", "DISCONNECTED", "切断", "连接断开"),
    play:   L("재생", "Play", "再生", "播放"),
    pause:  L("일시정지", "Pause", "一時停止", "暂停"),
    back:   L("5초 뒤로", "Back 5s", "5秒戻る", "后退5秒"),
    fwd:    L("5초 앞으로", "Forward 5s", "5秒進む", "前进5秒"),
    speed:  L("재생 속도", "Speed", "再生速度", "播放速度"),
    seek:   L("재생 위치", "Position", "再生位置", "播放位置")
  };
  const lang = () => (window.I18N ? window.I18N.getLang() : "ko");
  const txt = k => UI[k][lang()] || UI[k].en;
  const tx = s => (window.I18N && window.I18N.tx ? window.I18N.tx(s) : s);
  let api = null; // engine.js가 넘겨주는 상태와 함수

  // ---- 압축: 가변 길이 정수 --------------------------------------------------
  class Writer {
    constructor() { this.b = new Uint8Array(1024); this.n = 0; }
    byte(v) {
      if (this.n === this.b.length) { const b = new Uint8Array(this.n * 2); b.set(this.b); this.b = b; }
      this.b[this.n++] = v;
    }
    uint(v) { while (v > 127) { this.byte((v & 127) | 128); v = Math.floor(v / 128); } this.byte(v); }
    int(v) { this.uint(v < 0 ? -v * 2 - 1 : v * 2); }
    done() { return this.b.slice(0, this.n); }
  }
  class Reader {
    constructor(b) { this.b = b; this.i = 0; }
    get more() { return this.i < this.b.length; }
    uint() { let v = 0, m = 1, c; do { c = this.b[this.i++]; v += (c & 127) * m; m *= 128; } while (c > 127); return v; }
    int() { const v = this.uint(); return v % 2 ? -(v + 1) / 2 : v / 2; }
  }

  // ---- 파이터 한 명의 상태 ----------------------------------------------------
  // q: 정수로 바꿀 때 곱하는 값, tol: 예측과 이만큼까지 달라도 적지 않는다, pred: 적지 않았을 때 다음 값(s초 뒤)
  const up = (v, s) => (v > 0 ? v + s : 0), down = (v, s) => Math.max(0, v - s);
  const settle = (v, s) => 1 + (v - 1) * Math.pow(0.78, s * 60);
  // 0~1 구간의 식은 전에 저장한 리플레이가 쓰므로 바꾸지 않는다. 실제 덤블링 속도와의 차이는 기록에 남는다
  const spin = (v, s) => { if (!v) return 0; if (Math.abs(v) > 1) return MOTION.flip(v, s); const n = v + Math.sign(v) * s / 0.4; return Math.abs(n) >= 1 ? 0 : n; };
  const FIELDS = [
    { k: "x", q: 2, tol: 0.4 }, { k: "y", q: 2, tol: 0.4 }, { k: "flags", q: 1 }, { k: "state", q: 1 }, { k: "hp", q: 1 }, { k: "ult", q: 1, tol: 0.6 },
    { k: "stateTime", q: 100, tol: 0.03, pred: (v, s) => v + s }, { k: "squashX", q: 50, tol: 0.03, pred: settle, init: 1 }, { k: "squashY", q: 50, tol: 0.03, pred: settle, init: 1 },
    { k: "dashCd", q: 20, tol: 0.08, pred: down }, { k: "flash", q: 100, tol: 0.03, pred: down }, { k: "spin", q: 100, tol: 0.03, pred: spin },
    { k: "downRot", q: 50, tol: 0.03 }, { k: "downT", q: 20, tol: 0.08, pred: up }, { k: "winT", q: 20, tol: 0.08, pred: up }
  ];
  const [X, Y, FLAGS, STATE, HP, ULT, STATE_T, SQ_X, SQ_Y, DASH_CD, FLASH, SPIN, DOWN_ROT, DOWN_T, WIN_T] = FIELDS.map((_, i) => i);
  const START = FIELDS.map(f => f.init || 0);
  const SMOOTH = [X, Y, STATE_T, SQ_X, SQ_Y, DOWN_ROT, DOWN_T, WIN_T, SPIN];
  const F = { right: 1, guard: 2, parry: 4, down: 8, win: 16, stun: 32, frozen: 64, slow: 128, burn: 256, tele: 512, teleUlt: 1024, enraged: 2048, dash: 4096, lunge: 8192, tone1: 16384, tone2: 32768 };
  const META = ["name", "skinId", "monsterKey", "team", "isPlayer", "isP2Local", "isBoss", "isDummy", "hidden", "scale", "title", "maxHp"];

  function flagsOf(a, now) {
    return (a.facing > 0 ? F.right : 0) | (a.guarding ? F.guard : 0) | (a.guarding && now - a.guardStart <= 0.18 ? F.parry : 0) | (a.down ? F.down : 0) |
      (a.winPose ? F.win : 0) | (a.stun > 0 ? F.stun : 0) | (a.frozen > 0 ? F.frozen : 0) | (a.slow > 0 ? F.slow : 0) | (a.burn > 0 ? F.burn : 0) |
      (a.aiTele > 0 || a.windCue ? F.tele : 0) | (a.aiTele > 0 && a.aiPat === "Ult" ? F.teleUlt : 0) | (a.enraged ? F.enraged : 0) | (a.dashTimer > 0 ? F.dash : 0) | (a.lunge > 0 ? F.lunge : 0) |
      (a.flash > 0 ? (a.flashCol || 0) * F.tone1 : 0);
  }

  // ---- 기록 ------------------------------------------------------------------
  // 화면에 새로 생긴 것을 찾아 통째로 적을 이펙트 목록 (engine.js의 배열 이름)
  const LISTS = ["popups", "slashFX", "ringFX", "starbursts", "beams", "afterimages"];
  const FLASHES = ["superFlash", "chromaFlash", "slowMo", "hitstop", "lightning", "shakeTime"];
  const QUIET = /^(Gk|(Click|Open|Close|Type|Coin|Achievement|Search|MatchFound|Buy|Equip|Denied)$)/; // 메뉴 소리와 기믹 소리(기믹이 직접 낸다)
  let rec = null;

  function begin() {
    end();
    const mode = api.mode;
    if (!MODES.includes(mode)) return;
    const net = api.net;
    rec = {
      out: {
        v: VERSION, id: Date.now(), mode, online: !!net, team: mode === "2v2" || !!(net && net.team),
        result: null, wins: [0, 0], wave: 0, stage: "", actors: [], strings: [], chunks: [], from: 0, ticks: 0, size: 0
      },
      t: 0, live: false, ids: new Map(), strings: new Map(), seen: new WeakSet(), flash: {}, set: {}, gimmick: 0
    };
  }
  function str(s) {
    let i = rec.strings.get(s);
    if (i === undefined) { i = rec.out.strings.length; rec.strings.set(s, i); rec.out.strings.push(s); }
    return i;
  }
  function idOf(a) {
    let i = rec.ids.get(a);
    if (i === undefined) {
      i = rec.out.actors.length; rec.ids.set(a, i);
      rec.out.actors.push(Object.fromEntries(META.map(k => [k, a[k]])));
    }
    return i;
  }

  // 이벤트 값: 앞의 한 바이트가 종류를 나타낸다
  const T = { int: 0, cent: 1, str: 2, actor: 3, yes: 4, no: 5, none: 6, json: 7, image: 8 };
  function putValue(w, v) {
    if (typeof v === "number") {
      const whole = Number.isInteger(v) || Math.abs(v) >= 50;
      w.byte(whole ? T.int : T.cent); w.int(Math.round(whole ? v : v * 100));
    } else if (typeof v === "string") { w.byte(T.str); w.uint(str(v)); }
    else if (typeof v === "boolean") w.byte(v ? T.yes : T.no);
    else if (v === null || v === undefined) w.byte(T.none);
    else if (v instanceof HTMLImageElement) { w.byte(T.image); w.uint(str(api.imageKey(v))); }
    else if (v.maxHp !== undefined && rec.ids.has(v)) { w.byte(T.actor); w.uint(rec.ids.get(v)); }
    else { w.byte(T.json); w.uint(str(JSON.stringify(v))); }
  }
  function getValue(r, strings) {
    const k = r.b[r.i++];
    if (k === T.int) return r.int();
    if (k === T.cent) return r.int() / 100;
    if (k === T.str) return strings[r.uint()];
    if (k === T.actor) return actorAt(r.uint());
    if (k === T.yes) return true;
    if (k === T.no) return false;
    if (k === T.json) return JSON.parse(strings[r.uint()]);
    if (k === T.image) return api.image(strings[r.uint()]);
    return undefined;
  }
  function note(name, ...args) {
    if (!rec || !rec.live) return;
    const w = rec.ev;
    w.uint(rec.t - rec.evT); rec.evT = rec.t;
    w.uint(str(name)); w.byte(args.length);
    for (const v of args) putValue(w, v);
  }

  // 값이 바뀐 때만 적는 경기 정보. 묶음의 첫머리에도 전체를 적어 건너뛰기에 쓴다.
  function readSets() {
    const g = api.gimmick.state();
    return {
      phase: api.phase, time: api.time, wins: api.wins.join(), combo: api.combo, comboInfo: api.comboInfo, stage: api.stageId(),
      drops: api.drops.length ? JSON.stringify(api.drops.map(d => [Math.round(d.x), d.kind, d.label, d.color])) : "",
      tele: api.telegraphs.length ? JSON.stringify(api.telegraphs.map(o => [Math.round(o.x), Math.round(o.w), o.dur, o.label, !!o.overhead])) : "",
      gimmick: g ? JSON.stringify([g.n, g.def.id, g.p.d, g.p.s.map(Math.round)]) : ""
    };
  }
  function openChunk() {
    closeChunk();
    const g = api.gimmick.state();
    rec.set = readSets();
    rec.chunk = { t: rec.t, set: rec.set, gimmickT: g ? g.t : 0 };
    rec.fr = new Writer(); rec.ev = new Writer();
    rec.evT = rec.frT = rec.t; rec.roster = ""; rec.prev = new Map();
    const o = rec.out;
    while (o.chunks.length && rec.t - o.chunks[0].t > MAX_TICKS) o.chunks.shift();
  }
  function closeChunk() {
    if (!rec.chunk) return;
    rec.out.chunks.push(Object.assign(rec.chunk, { f: rec.fr.done(), e: rec.ev.done() }));
    rec.chunk = null;
  }

  function writeFrame(now) {
    const w = rec.fr, dt = rec.t - rec.frT, s = dt * DT, list = api.fighters, ids = list.map(idOf), key = ids.join();
    const moved = key !== rec.roster;
    w.uint(dt * 2 + (moved ? 1 : 0)); rec.frT = rec.t;
    if (moved) { rec.roster = key; w.uint(ids.length); ids.forEach(i => w.uint(i)); }
    list.forEach((a, n) => {
      const prev = rec.prev.get(ids[n]) || START, next = [], real = [
        a.x, a.y, flagsOf(a, now), str(a.state), Math.ceil(a.hp), a.ult, a.stateTime, a.squashX, a.squashY, a.dashCd, a.flash,
        a.somersault * a.somersaultDir, a.downRot, a.downT, a.winPose ? a.winT : 0
      ];
      let mask = 0;
      const diffs = [];
      FIELDS.forEach((f, i) => {
        const p = f.pred ? f.pred(prev[i], s) : prev[i];
        if (Math.abs(real[i] - p) <= (f.tol || 0)) { next.push(p); return; }
        const from = Math.round(p * f.q), to = Math.round(real[i] * f.q);
        if (from === to) { next.push(p); return; }
        mask |= 1 << i; diffs.push(to - from); next.push(to / f.q);
      });
      w.uint(mask); diffs.forEach(d => w.int(d));
      rec.prev.set(ids[n], next);
    });
  }

  function record() {
    if (api.cutscene) return;
    if (!rec.live) { if (api.phase !== "Active") return; rec.live = true; }
    const fresh = !rec.chunk || rec.t - rec.chunk.t >= CHUNK;
    if (fresh) openChunk();
    const now = performance.now() / 1000;
    let sig = "";
    for (const a of api.fighters) sig += `${a.state}${flagsOf(a, now)},${Math.ceil(a.hp)},${Math.round(a.ult)};`;

    if (!fresh) {
      const set = readSets();
      for (const k in set) if (set[k] !== rec.set[k]) note("set", k, set[k]);
      rec.set = set;
    }
    for (const k of FLASHES) {
      const v = api.flash[k];
      if (v > (rec.flash[k] || 0) + 0.001) note("flash", k, v, ...(k === "shakeTime" ? [api.flash.shakeMag, ...api.flash.shakeDir] : [0]));
      rec.flash[k] = v;
    }
    const posing = api.fighters.some(a => a.state === "Victory"); // 승리 연출은 재생할 때 다시 만든다
    for (const name of LISTS) for (const o of api.lists[name]) {
      if (rec.seen.has(o)) continue;
      rec.seen.add(o);
      if (posing && name === "afterimages") continue;
      const keys = Object.keys(o);
      note("add", name, keys.join(), ...keys.map(k => o[k]));
    }
    if (fresh || rec.t - rec.frT >= EVERY || sig !== rec.sig) writeFrame(now);
    rec.sig = sig;
    rec.t += 1;
  }

  // 결과가 정해진 순간 바로 저장하고, 경기장을 떠날 때 승리 장면까지 담아 한 번 더 저장한다
  function finish(result) {
    if (!rec || !rec.live || rec.out.result) return;
    rec.out.result = result;
    rec.out.wins = api.wins; rec.out.wave = api.wave; rec.out.stage = api.stageId();
    store();
  }
  function store() {
    const o = rec.out;
    const chunks = [...o.chunks, Object.assign({}, rec.chunk, { f: rec.fr.done(), e: rec.ev.done() })];
    const copy = Object.assign({}, o, { chunks, actors: [...o.actors], strings: [...o.strings], from: chunks[0].t, ticks: rec.t });
    copy.size = chunks.reduce((n, c) => n + c.f.length + c.e.length, 0) + JSON.stringify([o.actors, o.strings]).length;
    lastSave = DB.put(copy).catch(e => console.warn("[Replay]", e));
  }
  function end() {
    if (rec && rec.out.result) store();
    rec = null;
    if (view) stopView();
  }

  // ---- 저장소 ----------------------------------------------------------------
  let lastSave = Promise.resolve();
  const DB = (() => {
    let db = null, memory = null; // IndexedDB를 못 쓰면 앱을 켜 둔 동안만 기억한다
    const ask = r => new Promise((ok, no) => { r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
    async function open() {
      if (db || memory) return;
      try {
        const r = indexedDB.open("ArcadeFight2D_Replays", 1);
        r.onupgradeneeded = () => r.result.createObjectStore("matches", { keyPath: "id" });
        db = await ask(r);
        db.onclose = () => { db = null; };
      } catch (_) { memory = new Map(); }
    }
    const box = mode => db.transaction("matches", mode).objectStore("matches");
    const old = list => list.filter(m => m.v !== VERSION).concat(list.filter(m => m.v === VERSION).sort((a, b) => b.id - a.id).slice(KEEP)).map(m => m.id);
    async function all() {
      await open();
      const list = memory ? [...memory.values()] : await ask(box("readonly").getAll());
      const drop = old(list);
      return list.filter(m => !drop.includes(m.id)).sort((a, b) => b.id - a.id);
    }
    // 새 경기를 넣기 전에 넘치는 기록부터 지워, 저장 공간을 KEEP개 넘게 쓰지 않는다
    async function put(m) {
      await open();
      const list = (memory ? [...memory.values()] : await ask(box("readonly").getAll())).filter(o => o.id !== m.id);
      const drop = old([m, ...list]);
      if (memory) { drop.forEach(id => memory.delete(id)); memory.set(m.id, m); return; }
      const s = box("readwrite");
      drop.forEach(id => s.delete(id));
      await ask(s.put(m));
    }
    let queue = Promise.resolve();
    return { all, put: m => (queue = queue.catch(() => {}).then(() => put(m))) };
  })();

  // ---- 재생 ------------------------------------------------------------------
  let view = null; // { m, t, i, chunks: 풀어 놓은 묶음, actors, speed, playing }
  let mute = false;

  function actorAt(i) {
    if (!view.actors[i]) view.actors[i] = api.makeActor(view.m.actors[i]);
    return view.actors[i];
  }
  function decode(i) {
    const c = view.m.chunks[i];
    if (!c) return null;
    if (view.chunks.has(i)) return view.chunks.get(i);
    const frames = [], r = new Reader(c.f), last = new Map();
    let t = c.t, roster = [];
    while (r.more) {
      const h = r.uint(), dt = Math.floor(h / 2);
      t += dt;
      if (h % 2) { roster = []; for (let n = r.uint(); n > 0; n--) roster.push(r.uint()); }
      const v = new Map();
      for (const id of roster) {
        const prev = last.get(id) || START, mask = r.uint();
        const next = FIELDS.map((f, k) => {
          const p = f.pred ? f.pred(prev[k], dt * DT) : prev[k];
          return mask & (1 << k) ? (Math.round(p * f.q) + r.int()) / f.q : p;
        });
        last.set(id, next); v.set(id, next);
      }
      frames.push({ t, roster, v });
    }
    const events = [], e = new Reader(c.e);
    for (t = c.t; e.more;) {
      t += e.uint();
      const name = view.m.strings[e.uint()], n = e.b[e.i++], args = [];
      for (let k = 0; k < n; k++) args.push(getValue(e, view.m.strings));
      events.push({ t, name, args });
    }
    const d = { c, frames, events };
    view.chunks.set(i, d);
    for (const k of view.chunks.keys()) if (k < i - 2 || k > i + 2) view.chunks.delete(k);
    return d;
  }

  const SETS = {
    phase(v) { api.phase = v; if (v === "Active") view.snap = true; },
    time(v) { api.time = v; document.getElementById("timer-val").textContent = view.m.mode === "Wave" ? "∞" : String(v).padStart(2, "0"); },
    wins(v) { api.wins = v.split(",").map(Number); api.orbs(); },
    combo(v) {
      document.getElementById("combo-box").style.display = v > 0 ? "block" : "none";
      document.getElementById("combo-num").textContent = String(v);
      api.showComboInfo(0, 100);
    },
    comboInfo(v) { if (v) api.showComboInfo(...v.split(",").map(Number)); },
    stage(v) { REPLAY.stage = v; },
    drops(v) { api.drops = v ? JSON.parse(v).map(([x, kind, label, color]) => ({ x, y: 24, bob: 0, kind, label, color })) : []; },
    tele(v) {
      const now = api.telegraphs;
      api.telegraphs = v ? JSON.parse(v).map(([x, w, dur, label, overhead]) => now.find(o => o.x === x && o.w === w && o.label === label) || { x, w, dur, label, overhead, t: 0 }) : [];
    },
    gimmick(v, late = 0) {
      if (!v) { api.gimmick.reset(); return; }
      const [n, id, d, s] = JSON.parse(v);
      api.gimmick.onNet({ e: "on", id, n, d, s });
      if (late > 0) api.gimmick.clockIn([n, late]);
    }
  };
  function run(e) {
    const a = e.args;
    if (e.name === "set") { view.set[a[0]] = a[1]; SETS[a[0]](a[1]); }
    else if (e.name === "flash") { api.flash[a[0]] = a[1]; if (a[0] === "shakeTime") { api.flash.shakeMag = a[2]; api.flash.shakeDir = [a[3] || 0, a[4] || 0]; } }
    else if (e.name === "add") {
      const o = {};
      a[1].split(",").forEach((k, i) => { o[k] = a[i + 2]; });
      api.lists[a[0]].push(o);
    } else if (e.name === "particles") api.particles(...a);
    else if (e.name === "banner") api.banner(...a);
    else if (e.name === "sfx" || e.name === "say") AUDIO[e.name](...a);
    else if (e.name.startsWith("fx.")) FX[e.name.slice(3)](...a);
    else if (e.name.startsWith("mo.")) { const [who, extra, move] = a; MOTION[e.name.slice(3)](who, extra); if (move) who.move = move; }
  }

  // 두 프레임 사이를 이어 자연스럽게 움직인다. 순간이동과 상태 변화는 잇지 않는다.
  function pose(a, v, n, k, gap, dt) {
    const g = v.slice(), f = v[FLAGS], late = k * gap * DT;
    FIELDS.forEach((d, i) => { if (d.pred) g[i] = d.pred(v[i], late); });
    if (n && Math.abs(n[X] - v[X]) < 40 * gap && v[STATE] === n[STATE]) for (const i of SMOOTH) {
      if (i > Y && i !== DOWN_ROT && Math.sign(n[i] - v[i]) !== Math.sign(FIELDS[i].pred(v[i], DT) - v[i])) continue;
      g[i] = v[i] + (n[i] - v[i]) * k;
    }
    if (dt > 0) { a.vx = (g[X] - a.x) / dt; a.vy = (g[Y] - a.y) / dt; }
    Object.assign(a, {
      x: g[X], y: g[Y], facing: f & F.right ? 1 : -1, state: view.m.strings[v[STATE]], hp: v[HP], ult: v[ULT], stateTime: g[STATE_T],
      squashX: g[SQ_X], squashY: g[SQ_Y], dashCd: g[DASH_CD], flash: g[FLASH], somersault: Math.abs(g[SPIN]), somersaultDir: g[SPIN] < 0 ? -1 : 1,
      downRot: g[DOWN_ROT], downT: g[DOWN_T], winT: g[WIN_T], guarding: !!(f & F.guard), guardStart: f & F.parry ? performance.now() / 1000 : 0,
      down: !!(f & F.down), winPose: !!(f & F.win), stun: f & F.stun ? 0.1 : 0, frozen: f & F.frozen ? 0.1 : 0, slow: f & F.slow ? 0.1 : 0, burn: f & F.burn ? 0.1 : 0,
      aiTele: f & F.tele ? 0.1 : 0, aiPat: f & F.teleUlt ? "Ult" : null, enraged: !!(f & F.enraged), dashTimer: f & F.dash ? 0.1 : 0, lunge: f & F.lunge ? 0.1 : 0, flashCol: f / F.tone1 & 3
    });
  }
  function applyFrame(dt) {
    const d = decode(view.i), frames = d.frames;
    while (view.fi + 1 < frames.length && frames[view.fi + 1].t <= view.t) view.fi += 1;
    const cur = frames[view.fi], nextChunk = view.fi + 1 < frames.length ? null : decode(view.i + 1);
    const next = frames[view.fi + 1] || (nextChunk && nextChunk.frames[0]) || null;
    const gap = next ? next.t - cur.t : 1, k = next ? Math.min(1, Math.max(0, (view.t - cur.t) / gap)) : 0;
    if (view.roster !== cur.roster) {
      view.roster = cur.roster;
      api.fighters = cur.roster.map(actorAt);
      const wave = view.m.mode === "Wave" && !api.fighters.some(a => a.hidden);
      document.getElementById("p2-wrap").style.display = wave ? "none" : "block";
    }
    for (const id of cur.roster) pose(actorAt(id), cur.v.get(id), next && next.v.get(id), k, gap, dt);
    const winners = api.phase === "Over" ? api.fighters.filter(a => a.winPose && a.hp > 0) : [];
    api.focus = winners.find(a => a.isPlayer) || winners.find(a => a.isBoss) || winners[0] || null;
    if (view.snap) { view.snap = false; api.snapCamera(); }
  }
  // 자주 생기는 잔 입자는 기록하지 않고 상태를 보고 다시 만든다
  function ambient(a) {
    const rnd = n => (Math.random() - 0.5) * n, bit = (y, vy, life, color, sz) => api.lists.particles.push({ x: a.x + rnd(64), y: a.y + y, vx: 0, vy, life, max: life, color, sz });
    if (a.hp <= 0) return;
    if (a.ult >= 100 && Math.random() < 0.35) bit(8, 110 + Math.random() * 60, 0.35, api.colorOf(a), 4);
    if (a.burn > 0 && Math.random() < 0.5) bit(20 + Math.random() * 80, 130, 0.35, Math.random() < 0.5 ? "#FF8A38" : "#FFD978", 6);
    if (a.slow > 0 && Math.random() < 0.2) bit(10 + Math.random() * 90, 10, 0.4, "#BFF3FF", 5);
    if (a.state === "Victory" && a.winPose) api.victoryFX(a);
  }

  function play() {
    if (view.t >= view.m.ticks - 1) { setPlaying(false); return; }
    view.t += 1;
    const next = view.m.chunks[view.i + 1];
    runEvents(run);
    if (next && next.t <= view.t) {
      view.i += 1; view.fi = 0; view.ei = 0;
      // 묶음이 바뀌는 바로 그 틱에 변한 값은 이벤트가 아니라 새 묶음의 첫머리에만 적혀 있다
      for (const k in next.set) if (next.set[k] !== view.set[k]) { view.set[k] = next.set[k]; SETS[k](next.set[k], next.gimmickT); }
      runEvents(run);
    }
    const still = api.flash.hitstop > 0, dt = still ? 0 : (api.flash.slowMo > 0 ? DT * 0.25 : DT);
    applyFrame(DT);
    for (const d of api.drops) d.bob += dt * 4;
    if (!still) for (const a of api.fighters) {
      a.breath += dt * 3.4;
      if (a.hp > 0) { MOTION.step(a, dt, api.phase === "Active", name => { if (name === "enter") a.showEntry = true; }); ambient(a); }
    }
    mute = false;
    if (view.t % 6 === 0) syncBar();
  }
  function runEvents(fn) {
    const ev = decode(view.i).events;
    while (view.ei < ev.length && ev[view.ei].t <= view.t) fn(ev[view.ei++]);
  }

  function seek(to) {
    const m = view.m, t = Math.round(Math.max(m.from, Math.min(m.ticks - 1, to)));
    let i = 0;
    while (m.chunks[i + 1] && m.chunks[i + 1].t <= t) i += 1;
    mute = true; // 건너뛴 동안의 소리는 내지 않는다
    AUDIO.stopSFX(); AUDIO.hushVoice();
    api.clearFX();
    Object.assign(view, { i, t, fi: 0, ei: 0, roster: null, snap: true });
    const c = decode(i).c;
    view.set = Object.assign({}, c.set);
    let gk = [c.set.gimmick, c.t - c.gimmickT * 60];
    for (const k in c.set) if (k !== "gimmick") SETS[k](c.set[k]);
    runEvents(e => {
      if (e.name !== "set") return;
      view.set[e.args[0]] = e.args[1];
      if (e.args[0] === "gimmick") gk = [e.args[1], e.t]; else SETS[e.args[0]](e.args[1]);
    });
    SETS.gimmick(gk[0], (t - gk[1]) * DT);
    applyFrame(0);
    for (const a of view.actors) if (a) { MOTION.enter(a); a.entryT = t === m.from ? 0 : 9; a.vx = a.vy = 0; }
    syncBar();
  }

  function start(m) {
    closeMenu();
    api.enter(); // 경기장을 비우고 mode를 "Replay"로 바꾼다
    view = { m, chunks: new Map(), actors: [], t: m.from, speed: 1, playing: true };
    REPLAY.view = m.team ? "2v2" : (m.mode === "Online" ? "AI" : m.mode);
    REPLAY.on = true;
    document.getElementById("game-wrap").classList.add("replay-on");
    const me = m.actors.find(a => a.isPlayer);
    document.getElementById("p1-name").textContent = me ? tx(me.name) : "1P";
    seek(m.from);
    relabel(); setPlaying(true); api.hud();
  }
  function stopView() {
    view = null;
    REPLAY.on = false; REPLAY.view = null; REPLAY.stage = null; REPLAY.speed = 1; mute = false;
    AUDIO.stopSFX(); AUDIO.hushVoice();
    document.getElementById("game-wrap").classList.remove("replay-on");
  }
  function exit() { api.lobby(); openMenu(); }
  function setPlaying(on) {
    if (on && view.t >= view.m.ticks - 1) seek(view.m.from);
    view.playing = on;
    REPLAY.speed = on ? view.speed : 0;
    if (!on) { api.flash.shakeTime = 0; api.flash.chromaFlash = 0; }
    syncBar();
  }
  function setSpeed() {
    view.speed = SPEEDS[(SPEEDS.indexOf(view.speed) + 1) % SPEEDS.length];
    setPlaying(view.playing);
  }

  // engine.js의 고정 60Hz 한 단계마다 불린다
  function tick() {
    if (view) { if (view.playing) play(); } else if (rec) record();
  }

  // ---- 화면 ------------------------------------------------------------------
  const el = {};
  function make(tag, cls, parent, text) {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text !== undefined) e.textContent = text;
    if (parent) parent.appendChild(e);
    return e;
  }
  function button(cls, parent, fn, text) {
    const b = make("button", cls, parent, text);
    b.onclick = () => { b.blur(); AUDIO.unlockAndPlayBGM(); AUDIO.sfx("Click"); fn(); };
    return b;
  }
  const clock = t => { const s = Math.max(0, Math.floor(t / 60)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`; };
  const modeName = m => txt(m.online ? (m.team ? "onlineTeam" : "online") : m.mode);

  function build() {
    const wrap = document.getElementById("game-wrap");
    // 일반 모드 창의 "혼자 연습" 칸에 들어간다. 그 칸이 없으면 모드 목록 끝에 붙인다
    el.open = make("button", "px-btn mode-card story-wide", document.querySelector("#solo-grid") || document.querySelector(".mode-grid"));
    el.open.id = "m-replay";
    make("span", "rp-icon", el.open);
    const lbl = make("div", "", el.open);
    el.cardTitle = make("div", "mc-title", lbl); el.cardSub = make("div", "mc-sub", lbl);
    el.open.onclick = () => { AUDIO.unlockAndPlayBGM(); AUDIO.sfx("Click"); openMenu(); };

    el.menu = make("div", "", wrap); el.menu.id = "replay-menu";
    const box = make("div", "px-win", el.menu), head = make("div", "px-titlebar", box);
    el.title = make("span", "", head);
    button("px-close", head, closeMenu, "X");
    el.sub = make("div", "rp-sub", box);
    el.list = make("div", "rp-list", box);

    el.bar = make("div", "px-win", wrap); el.bar.id = "replay-bar";
    el.back = button("px-btn", el.bar, () => seek(view.t - SKIP), "◀◀");
    el.play = button("px-btn active", el.bar, () => setPlaying(!view.playing));
    el.fwd = button("px-btn", el.bar, () => seek(view.t + SKIP), "▶▶");
    el.range = make("input", "", el.bar); el.range.type = "range"; el.range.step = "1";
    el.range.oninput = () => seek(Number(el.range.value));
    el.time = make("span", "rp-time", el.bar);
    el.speed = button("px-btn", el.bar, setSpeed);
    el.exit = button("px-btn", el.bar, exit);

    // 재생하거나 목록이 열려 있는 동안 키 입력이 뒤의 게임으로 넘어가지 않게 한다
    window.addEventListener("keydown", e => {
      const listed = el.menu.classList.contains("open");
      if (!view && !listed) return;
      e.stopImmediatePropagation();
      if (e.code === "Escape") { if (view) exit(); else closeMenu(); }
      if (!view) return;
      if (e.code === "Space") { e.preventDefault(); if (!e.repeat) setPlaying(!view.playing); }
      else if (e.code === "ArrowLeft" || e.code === "ArrowRight") { e.preventDefault(); seek(view.t + (e.code === "ArrowLeft" ? -SKIP : SKIP)); }
    }, true);
    if (window.I18N) for (const k of ["setLang", "nextLang"]) {
      const orig = window.I18N[k];
      window.I18N[k] = (...a) => { const r = orig(...a); relabel(); return r; };
    }
    relabel();
  }
  function relabel() {
    if (!el.menu) return;
    el.cardTitle.textContent = txt("title"); el.cardSub.textContent = txt("card");
    el.title.textContent = txt("title"); el.sub.textContent = txt("sub"); el.exit.textContent = txt("exit");
    for (const [e, k] of [[el.back, "back"], [el.fwd, "fwd"], [el.speed, "speed"], [el.range, "seek"]]) { e.title = txt(k); e.setAttribute("aria-label", txt(k)); }
    if (el.menu.classList.contains("open")) openMenu();
    if (view) syncBar();
  }
  function syncBar() {
    const m = view.m;
    el.range.min = m.from; el.range.max = m.ticks - 1; el.range.value = view.t;
    el.time.textContent = `${clock(view.t - m.from)} / ${clock(m.ticks - m.from)}`;
    el.play.textContent = view.playing ? "II" : "▶";
    el.play.setAttribute("aria-label", txt(view.playing ? "pause" : "play"));
    el.speed.textContent = `${view.speed}x`;
  }

  function card(m) {
    const row = make("div", "rp-card", el.list);
    row.dataset.id = m.id;
    const faces = make("div", "rp-faces", row);
    const mine = m.actors.filter(a => a.team === "A").slice(0, 2), foes = m.actors.filter(a => a.team === "B").slice(m.mode === "Wave" ? -2 : 0).slice(0, 2);
    const face = (a, flip) => { const cv = make("canvas", "", faces); cv.width = cv.height = 96; api.portrait(cv, a.skinId, a.monsterKey, flip); };
    mine.forEach(a => face(a, false)); make("b", "", faces, "VS"); foes.forEach(a => face(a, true));
    const info = make("div", "rp-info", row), top = make("div", "rp-top", info);
    const won = m.result === "win";
    const word = m.mode === "Wave" ? `WAVE ${m.wave}` : txt(m.result === "left" ? "left" : (m.mode === "1v1" ? (won ? "p1" : "p2") : m.result));
    make("b", m.mode === "Wave" || m.result === "left" ? "" : (won ? "win" : "lose"), top, word + (m.wins[0] + m.wins[1] > 0 ? ` ${m.wins.join(" : ")}` : ""));
    make("span", "", top, modeName(m));
    if (m.mode !== "Wave") make("div", "rp-names", info, `${mine.map(a => tx(a.name)).join(" & ")} vs ${foes.map(a => tx(a.name)).join(" & ")}`);
    const when = new Date(m.id).toLocaleString(lang(), { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" });
    make("div", "rp-when", info, `${when} · ${clock(m.ticks - m.from)}`);
    button("px-btn active rp-watch", row, () => start(m), txt("watch"));
  }
  async function openMenu() {
    document.getElementById("play-panel").classList.remove("open");
    el.menu.classList.add("open");
    if (!el.list.children.length) make("div", "rp-empty", el.list, txt("loading"));
    await lastSave;
    const list = await DB.all().catch(() => []);
    el.list.innerHTML = "";
    if (list.length) list.forEach(card); else make("div", "rp-empty", el.list, txt("empty"));
  }
  function closeMenu() { el.menu.classList.remove("open"); }

  // ---- 연결 ------------------------------------------------------------------
  // 이펙트, 동작, 소리 함수를 감싸 호출을 기록한다. 이 모듈들에 함수가 늘어도 따로 고칠 것이 없다.
  function wrap(obj, name, fn) { const orig = obj[name]; obj[name] = (...a) => fn(orig, a); }
  function hook() {
    const passive = ["step", "clear", "slash", "draw", "drawCut", "tint", "koFlash", "count", "beam", "dimLeft"];
    for (const k of Object.keys(FX)) if (typeof FX[k] === "function" && !passive.includes(k)) wrap(FX, k, (f, a) => { note(`fx.${k}`, ...a); return f(...a); });
    for (const k of ["attack", "release", "swing", "hurt", "block", "enter"]) wrap(MOTION, k, (f, a) => { const r = f(...a); note(`mo.${k}`, a[0], a[1], a[0].move); return r; });
    for (const k of ["sfx", "say"]) wrap(AUDIO, k, (f, a) => { if (mute && !/^(Click|Open|Close)$/.test(a[0])) return undefined; if (!QUIET.test(a[0])) note(k, ...a); return f(...a); });
  }
  function init(engineApi) { api = engineApi; hook(); build(); }

  const REPLAY = {
    // engine.js가 읽는 값. on: 재생 중, view: 카메라와 HUD가 따를 모드, stage: 배경, speed: 진행 속도(0이면 멈춤)
    on: false, view: null, stage: null, speed: 1,
    guest: { host: false, flip: 1, hist: new Map() }, // 재생 중 기믹이 스스로 시작하거나 판정하지 않게 한다
    init, begin, tick, finish, end, note, openMenu,
    tag: () => (view ? `${txt("title")} · ${modeName(view.m)}` : ""),
    debug: { all: () => lastSave.then(DB.all), start, seek, get view() { return view; }, get rec() { return rec; } }
  };
  return REPLAY;
})();
