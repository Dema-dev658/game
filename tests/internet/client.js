// 서로 다른 인터넷에 있는 컴퓨터 여러 대에서 하나씩 실행해, 실제 공용 서버로 만나 한 판을 끝까지 겨룬다.
// 진짜 이용자와 만나지 않게 대기석 이름을 바꾸고, 계정 기능은 꺼서 랭킹에 영향이 없게 한다.
// 환경 변수: ROLE=host|guest, MODE=room|queue|team, POLICY=all|relay, SEED=실행마다 다른 값
const fs = require("fs");
const path = require("path");
const { pathToFileURL } = require("url");
const { chromium } = require("playwright");

const WWW = path.join(__dirname, "..", "..", "www");
const { ROLE, MODE = "room", POLICY = "all", SEED = "local", NAME = "local", TURN = "" } = process.env;
// TURN=openrelay: 가입 없이 쓰는 공용 중계 서버(metered.ca Open Relay). 공개된 비밀값으로 임시 암호를 만든다.
const CONFIG = TURN !== "openrelay" ? "" : (() => {
  const username = String(Math.floor(Date.now() / 1000) + 6 * 3600);
  const credential = require("crypto").createHmac("sha1", "openrelayprojectsecret").update(username).digest("base64");
  const h = "staticauth.openrelay.metered.ca";
  return JSON.stringify({ iceServers: [{ urls: "stun:stun.l.google.com:19302" }, { urls: [`turn:${h}:80`, `turn:${h}:80?transport=tcp`, `turn:${h}:443`, `turns:${h}:443?transport=tcp`], username, credential }] });
})();
const TAG = `${SEED}-${NAME}`.toLowerCase().replace(/[^a-z0-9-]/g, "");
const PER = MODE === "team" ? 2 : 1;
const WAIT = 5 * 60000;
const t0 = Date.now();
const sleep = ms => new Promise(r => setTimeout(r, ms));
const log = (...a) => console.log(`[${((Date.now() - t0) / 1000).toFixed(1)}s]`, ...a);
const CHARS = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
const digits = [...require("crypto").createHash("sha256").update(TAG).digest().subarray(0, 5)];
const CODE = digits.map(d => CHARS[d % CHARS.length]).join("");

async function open(browser, skin) {
  const page = await (await browser.newContext({ viewport: { width: 1100, height: 680 } })).newPage();
  page.errors = [];
  page.on("pageerror", e => page.errors.push(String(e)));
  await page.addInitScript(({ skin, digits, POLICY, CONFIG }) => {
    sessionStorage.setItem("skipSplash", "1");
    localStorage.setItem("ArcadeFight2D_Standalone_v1", JSON.stringify({ lang: "ko", tutorialDone: true, introSeen: true, equippedSkin: skin, ownedSkins: { [skin]: true }, bgmMuted: true, sfxMuted: true }));
    // 방 코드(5자리)만 양쪽이 미리 아는 값으로 정한다. 사람끼리는 말로 알려 주는 부분이다.
    const rnd = crypto.getRandomValues.bind(crypto);
    crypto.getRandomValues = a => { if (a instanceof Uint32Array && a.length === 5) { a.set(digits); return a; } return rnd(a); };
    window.__pcs = [];
    const PC = window.RTCPeerConnection;
    window.RTCPeerConnection = class extends PC {
      constructor(c, ...r) {
        super(Object.assign({}, c, CONFIG ? JSON.parse(CONFIG) : {}, { iceTransportPolicy: POLICY }), ...r);
        this.log = []; window.__pcs.push(this);
        this.addEventListener("iceconnectionstatechange", () => this.log.push(this.iceConnectionState));
        this.addEventListener("icecandidate", e => e.candidate && this.log.push(`cand:${e.candidate.type}/${e.candidate.protocol}`));
        this.addEventListener("icecandidateerror", e => this.log.push(`err:${e.errorCode} ${e.url} ${e.errorText}`));
      }
    };
  }, { skin, digits, POLICY, CONFIG });
  await page.route("**/cloud-config.js", r => r.fulfill({ contentType: "text/javascript", body: "" }));
  await page.route("https://api.github.com/**", r => r.abort());
  const swap = (file, edit) => page.route(`**/${file}`, r => r.fulfill({ contentType: "text/javascript", body: edit(fs.readFileSync(path.join(WWW, file), "utf8")) }));
  await swap("net.js", s => {
    const out = s.replace("`arcadefight2d-p${PROTO}-`", `"arcadefight2d-test-${TAG}-"`);
    if (out === s) throw new Error("대기석 이름을 바꾸지 못함: 진짜 이용자와 만날 수 있어 중단");
    return out;
  });
  await swap("engine.js", s => {
    const end = s.lastIndexOf("})();");
    return s.slice(0, end) + "window.__T = { get mode(){return mode}, get phase(){return phase}, get net(){return net}, get f(){return fighters}, get wins(){return [p1Wins,p2Wins]}, get time(){return roundTimer} };\n" + s.slice(end);
  });
  await page.goto(pathToFileURL(path.join(WWW, "index.html")).href);
  await page.waitForFunction(() => window.__T && __T.mode === "Lobby" && document.getElementById("loading-screen").classList.contains("hide"), null, { timeout: 60000 });
  return page;
}
const openMode = async (p, m) => { await p.click("#m-play"); await p.click(`[data-mode="${m}"]`); };
const online = (p, ms) => p.waitForFunction(() => __T.mode === "Online", null, { timeout: ms }).then(() => true, () => false);
const ice = p => p.evaluate(() => __pcs.map(c => [...new Set(c.log)].join(", ")));

async function join(p, end) {
  await openMode(p, "Friend");
  for (let n = 1; Date.now() < end; n++) {
    await p.fill("#mm-room-input", CODE); await p.click("#mm-room-join");
    // 방에 들어갔거나 실패 안내가 나올 때까지
    await p.waitForFunction(() => __T.mode === "Online" || document.getElementById("mm-roster").textContent.includes("/") || document.getElementById("mm-status").textContent.includes("방을 찾지"), null, { timeout: 20000 }).catch(() => {});
    if (!(await p.evaluate(() => document.getElementById("mm-status").textContent.includes("방을 찾지")))) return online(p, end - Date.now());
    log(`참가 시도 ${n} 실패`, JSON.stringify((await ice(p)).slice(-1)));
    await sleep(4000);
  }
  return false;
}
const path_ = p => p.evaluate(async () => {
  const out = [];
  for (const c of __pcs) {
    if (c.connectionState !== "connected") continue;
    const st = [...(await c.getStats()).values()], by = id => st.find(s => s.id === id) || {};
    const pair = by((st.find(s => s.type === "transport") || {}).selectedCandidatePairId);
    const l = by(pair.localCandidateId), r = by(pair.remoteCandidateId);
    out.push({ local: `${l.candidateType}/${l.protocol}${l.relayProtocol ? "/turn-" + l.relayProtocol : ""}`, localAddr: l.address, remote: `${r.candidateType}/${r.protocol}`, remoteAddr: r.address, rttMs: Math.round((pair.currentRoundTripTime || 0) * 1000) });
  }
  return out;
});

async function play(p, i, res) {
  res.path = await path_(p);
  log(`#${i} 연결 경로`, JSON.stringify(res.path));
  const end = Date.now() + 9 * 60000;
  let last = "", held = null, stall = 0, prev = 0;
  for (let n = 0; Date.now() < end; n++) {
    const s = await p.evaluate(() => ({
      mode: __T.mode, phase: __T.phase, wins: __T.wins, time: __T.time, title: document.getElementById("cb-title").textContent,
      rtt: Math.round(NET.getRtt()), silent: __T.net ? performance.now() - __T.net.lastRx : 0,
      hp: Object.fromEntries(__T.f.map(f => [f.seat, Math.round(f.hp * 10) / 10])), f: __T.f.map(f => ({ x: f.x, hp: f.hp, team: f.team }))
    }));
    if (s.mode !== "Online") break;
    res.maxRtt = Math.max(res.maxRtt, s.rtt); res.maxSilentMs = Math.max(res.maxSilentMs, Math.round(s.silent));
    if (/VICTORY|DEFEAT|DISCONNECTED/.test(s.title)) res.title = s.title;
    if (s.phase === "Over") res.rounds[`${s.wins[0] + s.wins[1]}`] = { wins: s.wins, hp: s.hp };
    const line = `${s.phase} ${s.wins.join(":")} ${s.title}`;
    if (line !== last) { last = line; log(`#${i}`, line, `남은 시간 ${s.time}`, JSON.stringify(s.hp), `지연 ${s.rtt}ms`); }
    if (s.phase === "Active") {
      const foe = s.f.filter(f => f.team === "B" && f.hp > 0).sort((a, b) => Math.abs(a.x - s.f[0].x) - Math.abs(b.x - s.f[0].x))[0];
      if (foe) {
        const d = foe.x - s.f[0].x, key = Math.abs(d) > 70 ? (d > 0 ? "d" : "a") : null;
        if (key !== held) { if (held) await p.keyboard.up(held); if (key) await p.keyboard.down(key); held = key; }
        // 게스트가 더 자주 때려서 승부가 나게 한다
        if (Math.abs(d) < 110 && Math.random() < (ROLE === "guest" ? 0.2 : 0.1)) await p.keyboard.press(Math.random() < 0.6 ? "j" : "k");
      }
    } else if (held) { await p.keyboard.up(held); held = null; }
    await sleep(70);
  }
  if (held) await p.keyboard.up(held);
  res.finished = /VICTORY|DEFEAT/.test(res.title);
  res.backToLobby = await p.evaluate(() => __T.mode === "Lobby");
}

(async () => {
  const out = { role: ROLE, mode: MODE, policy: POLICY, os: process.platform, code: CODE, clients: [] };
  out.ip = await fetch("https://api.ipify.org").then(r => r.text()).catch(e => String(e));
  log(ROLE, MODE, POLICY, "공인 IP", out.ip, "방 코드", CODE);
  const browser = await chromium.launch({ args: ["--disable-background-timer-throttling", "--disable-renderer-backgrounding", "--disable-backgrounding-occluded-windows"] });
  const skins = ROLE === "host" ? ["InkRonin", "GoldenChamp"] : ["CyberNinja", "ThunderMonk"];
  const end = Date.now() + WAIT;
  const pages = [];
  for (let i = 0; i < PER; i++) pages.push(await open(browser, skins[i]));
  await Promise.all(pages.map(async (p, i) => {
    const res = { title: "", rounds: {}, maxRtt: 0, maxSilentMs: 0, matched: false, finished: false };
    out.clients.push(res);
    try {
      if (MODE === "queue") {
        await openMode(p, "1v1");
        res.matched = await online(p, WAIT);
      } else if (ROLE === "host" && i === 0) {
        await openMode(p, "Friend"); await p.click(MODE === "team" ? "#mm-room-2" : "#mm-room-1");
        await p.waitForFunction(c => document.getElementById("mm-code").textContent === c, CODE, { timeout: 60000 });
        log("방 열림", CODE);
        res.matched = await online(p, WAIT);
      } else res.matched = await join(p, end);
      if (res.matched) {
        log(`#${i} 만남`);
        res.seat = await p.evaluate(() => __T.net.seat); res.isHost = await p.evaluate(() => __T.net.host);
        await sleep(2500);
        await play(p, i, res);
      }
      await p.screenshot({ path: `shot-${ROLE}-${i}.png` });
    } catch (e) { res.error = String(e); }
    res.ice = await ice(p).catch(() => []);
    res.errors = p.errors;
  }));
  await browser.close();
  fs.writeFileSync(`result-${ROLE}.json`, JSON.stringify(out, null, 1));
  console.log(JSON.stringify(out, null, 1));
  process.exit(out.clients.every(c => c.finished && !c.errors.length) ? 0 : 1);
})();
