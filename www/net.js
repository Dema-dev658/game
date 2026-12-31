// 2D ARCADE FIGHT — Online Transport (WebRTC P2P, PeerJS signaling)
// 매칭과 연결만 담당하고, 대전 동기화 규칙은 engine.js의 "Online Versus"에 있다.
//
// 자동 매칭에는 별도 대기열 서버가 없다. 모두가 같은 "대기석 ID"를 차지하려 시도하고,
// 이미 누가 앉아 있으면 그 사람에게 접속한다. 먼저 앉은 쪽이 호스트가 된다.
window.NET = (() => {
  // 메시지 형식이 바뀌면 PROTO를 올린다. 버전이 다른 클라이언트끼리는 서로 만나지 않는다.
  const PROTO = 2;
  const PREFIX = `arcadefight2d-p${PROTO}-`;
  const SLOTS = 4;
  const CODE_CHARS = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";

  let peer = null, conn = null, gen = 0, timers = [];
  let cb = {}, profile = null;
  let matched = false, isHost = false, rtt = 0, pingId = null;

  function randomText(len, chars) {
    const buf = crypto.getRandomValues(new Uint32Array(len));
    return Array.from(buf, n => chars[n % chars.length]).join("");
  }
  function later(fn, ms) {
    const g = gen;
    timers.push(setTimeout(() => { if (g === gen) fn(); }, ms));
  }
  function dropPeer() {
    for (const id of timers) clearTimeout(id);
    timers = [];
    const p = peer;
    peer = null; conn = null;
    if (p) { try { p.destroy(); } catch (_) {} }
  }
  // 새 시도를 시작한다. 이전 시도의 콜백은 gen이 달라져 전부 무시된다.
  function openPeer(id, handlers) {
    gen += 1;
    dropPeer();
    const g = gen;
    const guard = fn => (...a) => { if (g === gen && fn) fn(...a); };
    const p = new window.Peer(id, Object.assign({ debug: 0 }, window.NET_CONFIG || {}));
    peer = p;
    p.on("open", guard(handlers.open));
    p.on("connection", guard(handlers.connection));
    p.on("disconnected", guard(() => { if (!matched && handlers.lost) handlers.lost("network"); }));
    p.on("error", guard(err => {
      if (matched) return;
      const type = err && err.type;
      if (type === "unavailable-id" && handlers.taken) handlers.taken();
      else if (type === "peer-unavailable" && handlers.missing) handlers.missing();
      else if (handlers.lost) handlers.lost(type || "network");
    }));
  }

  function validHello(m) {
    return m && m.k === "hello" && m.p && typeof m.p === "object";
  }
  function cleanProfile(p) {
    return {
      name: String(p.name || "Player").slice(0, 16),
      skin: String(p.skin || "Default").slice(0, 32),
      title: String(p.title || "").slice(0, 32),
      stage: String(p.stage || "").slice(0, 32)
    };
  }

  function finishMatch(c, host, oppProfile) {
    matched = true; isHost = host; conn = c; rtt = 0;
    for (const id of timers) clearTimeout(id);
    timers = [];
    // 남은 ICE 후보를 주고받을 시간을 준 뒤 시그널링에서 나와 대기석을 비운다. P2P 연결은 유지된다.
    later(() => { if (peer && !peer.disconnected) peer.disconnect(); }, 1500);
    pingId = setInterval(() => send({ k: "ping", t: performance.now() }), 1000);
    cb.onMatch({ host, opp: cleanProfile(oppProfile) });
  }
  function wire(c, onHello, onGone) {
    const g = gen;
    c.on("data", m => {
      if (g !== gen || !m || typeof m !== "object") return;
      if (matched && c === conn) {
        if (m.k === "ping") send({ k: "pong", t: m.t });
        else if (m.k === "pong") rtt = Math.max(0, performance.now() - Number(m.t)) || 0;
        else if (cb.onMessage) cb.onMessage(m);
      } else if (!matched) {
        if (validHello(m)) onHello(m.p);
        else if (m.k === "busy" && onGone) onGone();
      }
    });
    const gone = () => {
      if (g !== gen) return;
      if (matched && c === conn) { const f = cb.onClose; close(); if (f) f(); }
      else if (!matched && onGone) onGone();
    };
    c.on("close", gone);
    c.on("error", gone);
  }
  function acceptGuest(c) {
    wire(c, hello => {
      c.send({ k: "hello", p: profile });
      finishMatch(c, true, hello);
    });
    c.on("open", () => {
      if (matched && c !== conn) { c.send({ k: "busy" }); setTimeout(() => c.close(), 300); }
    });
  }
  function dial(id, onFail) {
    let failed = false;
    const fail = () => { if (!failed && !matched) { failed = true; onFail(); } };
    openPeer(PREFIX + "u-" + randomText(12, CODE_CHARS), {
      open: () => {
        const c = peer.connect(id, { reliable: true, serialization: "json" });
        wire(c, hello => finishMatch(c, false, hello), fail);
        c.on("open", () => c.send({ k: "hello", p: profile }));
        later(fail, 9000);
      },
      missing: fail,
      lost: fail
    });
  }

  function queue(slot) {
    const id = `${PREFIX}q-${slot}`;
    openPeer(id, {
      open: () => {
        cb.onStatus("waiting");
        // 뒤쪽 대기석에 혼자 남지 않도록 주기적으로 앞자리부터 다시 확인한다.
        if (slot > 0) later(() => queue(0), 9000 + Math.random() * 6000);
      },
      connection: acceptGuest,
      taken: () => dial(id, () => later(() => queue((slot + 1) % SLOTS), 200 + Math.random() * 900)),
      lost: () => { cb.onStatus("offline"); later(() => queue(0), 4000); }
    });
  }

  function begin(me, callbacks) {
    cancel();
    profile = cleanProfile(me);
    cb = callbacks;
  }
  function findMatch(me, callbacks) {
    begin(me, callbacks);
    queue(0);
  }
  function hostRoom(me, callbacks) {
    begin(me, callbacks);
    const tryHost = code => openPeer(`${PREFIX}r-${code}`, {
      open: () => cb.onStatus("room", code),
      connection: acceptGuest,
      taken: () => tryHost(randomText(5, CODE_CHARS)),
      lost: () => { cb.onStatus("offline"); later(() => tryHost(code), 4000); }
    });
    tryHost(randomText(5, CODE_CHARS));
  }
  function joinRoom(code, me, callbacks) {
    begin(me, callbacks);
    cb.onStatus("joining");
    dial(`${PREFIX}r-${code}`, () => { cancel(); callbacks.onStatus("noroom"); });
  }

  function send(m) {
    if (matched && conn && conn.open) { try { conn.send(m); } catch (_) {} }
  }
  function cancel() {
    gen += 1;
    if (pingId) { clearInterval(pingId); pingId = null; }
    matched = false;
    dropPeer();
  }
  // bye가 전송될 시간을 준 뒤 연결을 닫는다.
  function close() {
    if (!matched) { cancel(); return; }
    send({ k: "bye" });
    const p = peer;
    peer = null;
    cancel();
    setTimeout(() => { try { p.destroy(); } catch (_) {} }, 400);
  }
  window.addEventListener("pagehide", () => send({ k: "bye" }));

  return {
    supported: () => !!(window.Peer && window.RTCPeerConnection),
    findMatch, hostRoom, joinRoom, cancel, close, send,
    normalizeCode: s => String(s || "").toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 5),
    isMatched: () => matched,
    getRtt: () => rtt
  };
})();
