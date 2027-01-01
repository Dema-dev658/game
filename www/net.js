// 2D ARCADE FIGHT — Online Transport (WebRTC P2P, PeerJS signaling)
// 매칭과 연결만 담당하고, 대전 동기화 규칙은 engine.js의 "Online Versus"에 있다.
//
// 자동 매칭에는 별도 대기열 서버가 없다. 모두가 같은 "대기석 ID"를 차지하려 시도하고,
// 이미 누가 앉아 있으면 그 사람에게 접속한다. 먼저 앉은 쪽이 호스트가 되어 사람을 모은다.
// 2:2에서는 모든 게스트가 호스트에게만 연결되고, 호스트가 서로의 메시지를 전달한다.
window.NET = (() => {
  // 메시지 형식이나 대전 규칙이 바뀌면 PROTO를 올린다. 버전이 다른 클라이언트끼리는 서로 만나지 않는다.
  const PROTO = 5;
  const PREFIX = `arcadefight2d-p${PROTO}-`;
  const SLOTS = 4;
  const LOBBY_TIMEOUT_MS = 9000;
  const CODE_CHARS = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
  // 자리 번호(시작 순서)별 팀. 자동 매칭은 번갈아 나누고, 친구 방은 먼저 온 친구와 같은 팀이 된다.
  const TEAMS = { queue: ["A", "B", "A", "B"], room: ["A", "A", "B", "B"], duel: ["A", "B"] };

  // 직접 연결이 막히는 인터넷(휴대폰 통신망 등)에서는 중계(TURN) 서버를 거친다. PeerJS 기본 중계 서버는 없어졌다.
  // 아래 값은 앱에 공개되는 중계 전용 값이다. Metered의 Secret key는 여기에 적지 말 것 (공개 저장소).
  const RELAY = [{
    urls: ["turn:global.relay.metered.ca:80", "turn:global.relay.metered.ca:80?transport=tcp", "turn:global.relay.metered.ca:443", "turns:global.relay.metered.ca:443?transport=tcp"],
    username: "da0521c63476e3c380a8ba54", credential: "0JQzRHxzvu1oMBar"
  }];
  const ICE = { iceServers: [{ urls: "stun:stun.l.google.com:19302" }, ...RELAY], sdpSemantics: "unified-plan" };

  let peer = null, gen = 0, timers = [], pingId = null;
  let cb = {}, profile = null, size = 2, isRoom = false, declined = false;
  let restart = null;    // 시그널링이 끊긴 채 혼자 남았을 때 다시 기다리는 방법
  let role = null;       // "host" | "guest" | null (아직 연결 전)
  let matched = false;
  let links = [];        // 호스트: 게스트 전부, 게스트: 호스트 하나. { c, p, seat, no, rx, rtt }

  function randomText(len, chars) {
    const buf = crypto.getRandomValues(new Uint32Array(len));
    return Array.from(buf, n => chars[n % chars.length]).join("");
  }
  function later(fn, ms) {
    const g = gen;
    timers.push(setTimeout(() => { if (g === gen) fn(); }, ms));
  }
  // 새 시도를 시작하거나 끝낼 때 부른다. 이전 시도의 콜백은 gen이 달라져 전부 무시된다.
  function reset(linger = 0) {
    gen += 1;
    for (const id of timers) clearTimeout(id);
    timers = [];
    if (pingId) { clearInterval(pingId); pingId = null; }
    const p = peer;
    peer = null; links = []; role = null; matched = false;
    if (p) setTimeout(() => { try { p.destroy(); } catch (_) {} }, linger);
  }
  // PeerJS 는 읽히는 순간 WebRTC 를 통째로 켜느라 0.4초쯤 화면을 멈춘다. 그래서 온라인 대전을 처음 찾을 때 읽는다.
  let library = null;
  function loadPeer() {
    if (window.Peer) return Promise.resolve();
    if (!library) library = new Promise((ok, no) => {
      const s = document.createElement("script");
      s.src = "vendor/peerjs.min.js";
      s.onload = ok;
      s.onerror = () => { library = null; s.remove(); no(); };
      document.head.appendChild(s);
    });
    return library;
  }
  function openPeer(id, handlers) {
    reset();
    const g = gen;
    loadPeer().then(() => { if (g === gen) connect(id, handlers); }, () => { if (g === gen && handlers.lost) handlers.lost("network"); });
  }
  function connect(id, handlers) {
    const g = gen;
    const guard = fn => (...a) => { if (g === gen && fn) fn(...a); };
    const p = new window.Peer(id, Object.assign({ debug: 0, config: ICE }, window.NET_CONFIG || {}));
    peer = p;
    p.on("open", guard(handlers.open));
    p.on("connection", guard(handlers.connection));
    // 이미 모인 사람과는 P2P로 이어져 있으므로 시그널링이 끊겨도 유지한다
    p.on("disconnected", guard(() => { if (!links.length && handlers.lost) handlers.lost("network"); }));
    p.on("error", guard(err => {
      const type = err && err.type;
      if (links.length) return;
      if (type === "unavailable-id" && handlers.taken) handlers.taken();
      else if (type === "peer-unavailable" && handlers.missing) handlers.missing();
      else if (handlers.lost) handlers.lost(type || "network");
    }));
    pingId = setInterval(() => {
      for (const l of [...links]) {
        post(l, { k: "ping", t: performance.now() });
        if (!matched && performance.now() - l.rx > LOBBY_TIMEOUT_MS) l.gone();
      }
    }, 1000);
  }

  function cleanProfile(p) {
    const s = (v, d, n) => String(v || d).slice(0, n);
    return { name: s(p.name, "Player", 16), skin: s(p.skin, "Default", 32), title: s(p.title, "", 32), stage: s(p.stage, "", 32) };
  }
  function post(l, m) {
    if (l.c.open) { try { l.c.send(m); } catch (_) {} }
  }
  // 연결 하나의 공통 처리. onMsg는 핑을 뺀 메시지를, onGone은 끊김을 한 번만 받는다.
  function link(c, onMsg, onGone) {
    const g = gen;
    const l = { c, p: null, seat: -1, no: false, rx: performance.now(), rtt: 0, dead: false };
    l.gone = () => {
      if (g !== gen || l.dead) return;
      l.dead = true;
      onGone(l);
      try { c.close(); } catch (_) {}
    };
    c.on("data", m => {
      if (g !== gen || l.dead || !m || typeof m !== "object") return;
      l.rx = performance.now();
      if (m.k === "ping") post(l, { k: "pong", t: m.t });
      else if (m.k === "pong") l.rtt = Math.max(0, performance.now() - Number(m.t)) || 0;
      else onMsg(l, m);
    });
    c.on("close", l.gone);
    c.on("error", l.gone);
    return l;
  }
  function closeSoon(l, m) {
    post(l, m);
    setTimeout(() => { try { l.c.close(); } catch (_) {} }, 300);
  }

  // ---- 호스트 ----
  function shareLobby() {
    const names = [profile.name, ...links.map(l => l.p.name)];
    for (const l of links) post(l, { k: "lobby", size, names });
    cb.onLobby({ size, names, host: true });
  }
  function acceptGuest(c) {
    const l = link(c, (l, m) => {
      if (l.p) {
        if (matched) { if (cb.onMessage) cb.onMessage(m, l.seat); }
        else if (m.k === "no") l.no = true;
        else if (m.k === "ai") {
          if (declined || links.some(o => o !== l && o.no)) post(l, { k: "solo" });
          else start();
        } else if (m.k === "bye") l.gone();
        return;
      }
      if (m.k !== "hello" || !m.p || typeof m.p !== "object") return;
      if (matched || links.length + 1 >= size) { closeSoon(l, { k: "busy" }); return; }
      l.p = cleanProfile(m.p); l.no = !!m.no;
      links.push(l); role = "host";
      if (links.length + 1 === size) start(); else shareLobby();
    }, l => {
      if (!links.includes(l)) return;
      links = links.filter(o => o !== l);
      if (matched) cb.onClose(l.seat);
      else if (!links.length && peer.disconnected) restart();
      else shareLobby();
    });
  }
  // 지금 모인 사람으로 시작하고, 빈자리는 AI로 채운다.
  function start() {
    const teams = size === 2 ? TEAMS.duel : TEAMS[isRoom ? "room" : "queue"];
    const people = [profile, ...links.map(l => l.p)];
    const roster = teams.map((team, i) => Object.assign({ team, ai: !people[i] }, people[i] || cb.makeAI(people)));
    links.forEach((l, i) => { l.seat = i + 1; post(l, { k: "start", seat: i + 1, roster, stage: profile.stage }); });
    begin("host", 0, roster, profile.stage);
  }
  function begin(as, seat, roster, stage) {
    role = as; matched = true;
    for (const id of timers) clearTimeout(id);
    timers = [];
    // 남은 ICE 후보를 주고받을 시간을 준 뒤 시그널링에서 나와 대기석을 비운다. P2P 연결은 유지된다.
    later(() => { if (peer && !peer.disconnected) peer.disconnect(); }, 1500);
    cb.onMatch({ host: as === "host", seat, roster, stage, room: isRoom });
  }

  // ---- 게스트 ----
  function dial(id, onFail) {
    let failed = false;
    const fail = () => { if (!failed && !matched) { failed = true; onFail(); } };
    openPeer(PREFIX + "u-" + randomText(12, CODE_CHARS), {
      open: () => {
        const l = link(peer.connect(id, { reliable: true, serialization: "json" }), (l, m) => {
          if (matched) { if (cb.onMessage) cb.onMessage(m, 0); return; }
          if (m.k === "lobby" && Array.isArray(m.names)) {
            if (!links.length) { links = [l]; role = "guest"; }
            cb.onLobby({ size: Number(m.size) || 2, names: m.names.map(n => String(n).slice(0, 16)), host: false });
          } else if (m.k === "start" && Array.isArray(m.roster) && m.roster[m.seat]) {
            links = [l]; l.seat = 0;
            const roster = m.roster.slice(0, 4).map(r => Object.assign(cleanProfile(r), { team: r.team === "B" ? "B" : "A", ai: !!r.ai }));
            begin("guest", m.seat, roster, String(m.stage || ""));
          } else if (m.k === "solo") cb.onSolo();
          else if (m.k === "busy" || m.k === "bye") l.gone();
        }, () => {
          if (matched) { links = []; cb.onClose(0); }
          else fail();
        });
        l.c.on("open", () => post(l, { k: "hello", p: profile, no: declined }));
        later(() => { if (!links.length) fail(); }, 9000);
      },
      missing: fail,
      lost: fail
    });
  }

  function queue(slot) {
    const id = `${PREFIX}q${size}-${slot}`;
    restart = () => queue(0);
    openPeer(id, {
      open: () => {
        cb.onStatus("waiting");
        // 뒤쪽 대기석에 따로 남지 않도록 주기적으로 앞자리부터 다시 확인한다.
        if (slot > 0) later(() => queue(0), 9000 + Math.random() * 6000);
      },
      connection: acceptGuest,
      taken: () => dial(id, () => {
        // 모였던 방이 흩어졌으면 앞자리부터, 접속이 안 됐으면 다음 자리를 확인한다
        const next = role === "guest" ? 0 : (slot + 1) % SLOTS;
        cb.onStatus("waiting");
        later(() => queue(next), 200 + Math.random() * 900);
      }),
      lost: () => { cb.onStatus("offline"); later(() => queue(0), 4000); }
    });
  }

  function prepare(me, n, room, callbacks) {
    reset();
    profile = cleanProfile(me); size = n; isRoom = room; declined = false;
    cb = callbacks;
  }
  function findMatch(me, n, callbacks) {
    prepare(me, n, false, callbacks);
    queue(0);
  }
  function hostRoom(me, n, callbacks) {
    prepare(me, n, true, callbacks);
    const tryHost = code => openPeer(`${PREFIX}r-${code}`, {
      open: () => { restart = () => tryHost(code); cb.onStatus("room", code); },
      connection: acceptGuest,
      taken: () => tryHost(randomText(5, CODE_CHARS)),
      lost: () => { cb.onStatus("offline"); later(() => tryHost(code), 4000); }
    });
    tryHost(randomText(5, CODE_CHARS));
  }
  function joinRoom(code, me, callbacks) {
    prepare(me, 2, true, callbacks);
    cb.onStatus("joining");
    dial(`${PREFIX}r-${code}`, () => {
      const wasIn = role === "guest";
      reset();
      callbacks.onStatus(wasIn ? "roomclosed" : "noroom");
    });
  }

  // "AI와 하기". 모인 사람이 있으면 함께 시작하고, 혼자이거나 누가 사람을 더 기다리겠다고 했으면 onSolo를 부른다.
  function startWithAI() {
    if (role === "host" && links.length && !links.some(l => l.no)) start();
    else if (role === "guest" && links.length) {
      post(links[0], { k: "ai" });
      later(() => { if (!matched) cb.onSolo(); }, 2500);
    } else cb.onSolo();
  }
  function keepWaiting() {
    declined = true;
    if (role === "guest" && links.length) post(links[0], { k: "no" });
  }

  // 호스트는 모두에게(except 자리는 빼고), 게스트는 호스트에게 보낸다.
  function send(m, except = -1) {
    if (matched) for (const l of links) if (l.seat !== except) post(l, m);
  }
  function drop(seat) {
    const l = links.find(o => o.seat === seat);
    if (!l) return;
    l.dead = true;
    links = links.filter(o => o !== l);
    closeSoon(l, { k: "bye" });
  }
  // bye가 전송될 시간을 준 뒤 연결을 닫는다.
  function close() {
    for (const l of links) post(l, { k: "bye" });
    reset(links.length ? 400 : 0);
  }
  window.addEventListener("pagehide", () => { for (const l of links) post(l, { k: "bye" }); });

  return {
    supported: () => !!window.RTCPeerConnection,
    findMatch, hostRoom, joinRoom, startWithAI, keepWaiting, close, cancel: close, send, drop,
    normalizeCode: s => String(s || "").toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 5),
    getRtt: seat => links.reduce((m, l) => (seat === undefined || l.seat === seat ? Math.max(m, l.rtt) : m), 0)
  };
})();
