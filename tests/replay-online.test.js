// 온라인 리플레이 테스트: 실제 P2P 대전을 하고, 호스트와 게스트가 각자 저장한 리플레이가 자기가 본 화면과 같은지 확인한다.
// 실행: npm i --no-save peer@1 playwright && npx playwright install chromium && node tests/replay-online.test.js
const fs = require("fs");
const path = require("path");
const { pathToFileURL } = require("url");
const { chromium } = require("playwright");
const { PeerServer } = require("peer");
const WWW = path.join(__dirname, "..", "www"), PORT = 9401;
const sleep = ms => new Promise(r => setTimeout(r, ms));
let failed = 0;
const check = (name, ok, info = "") => { if (!ok) failed += 1; console.log(`${ok ? "PASS" : "FAIL"}  ${name}${info === "" ? "" : `  (${info})`}`); };
const until = (page, fn, ms = 20000) => page.waitForFunction(fn, null, { timeout: ms }).then(() => true, () => false);
const HOOK = `
  window.__T = { get mode() { return mode; }, get phase() { return phase; }, get f() { return fighters; }, get net() { return net; }, get wins() { return [p1Wins, p2Wins]; } };
  const tick0 = REPLAY.tick; window.__log = [];
  REPLAY.tick = () => {
    const live = !REPLAY.on; tick0();
    const r = REPLAY.debug.rec;
    if (live && r && r.live) __log[r.t - 1] = fighters.map(a => [a.x, a.y, Math.ceil(a.hp), a.state, a.facing]);
  };
`;
async function client(browser, skin) {
  const page = await (await browser.newContext({ viewport: { width: 900, height: 560 } })).newPage();
  await page.addInitScript(() => sessionStorage.setItem("skipSplash", "1"));
  page.errors = [];
  page.on("pageerror", e => page.errors.push(String(e)));
  page.on("console", m => { if (/\[GameLoop\]|\[Replay\]/.test(m.text())) page.errors.push(m.text()); });
  await page.addInitScript(({ skin, port }) => {
    window.NET_CONFIG = { host: "127.0.0.1", port, path: "/", secure: false, config: { iceServers: [] } };
    localStorage.setItem("ArcadeFight2D_Standalone_v1", JSON.stringify({ lang: "ko", tutorialDone: true, introSeen: true, equippedSkin: skin, ownedSkins: { [skin]: true }, bgmMuted: true, sfxMuted: true }));
  }, { skin, port: PORT });
  await page.route("**/cloud-config.js", r => r.fulfill({ contentType: "text/javascript", body: "" }));
  await page.route("https://**", r => r.abort());
  await page.route("**/engine.js", r => {
    const src = fs.readFileSync(path.join(WWW, "engine.js"), "utf8"), end = src.lastIndexOf("})();");
    r.fulfill({ contentType: "text/javascript", body: src.slice(0, end) + HOOK + src.slice(end) });
  });
  await page.goto(pathToFileURL(path.join(WWW, "index.html")).href);
  await until(page, () => window.__T && document.getElementById("loading-screen").classList.contains("hide"));
  return page;
}
// 저장된 경기를 곳곳으로 건너뛰며 그 기기에서 본 상태와 비교한다
const compare = page => page.evaluate(async () => {
  const R = window.REPLAY, m = (await R.debug.all())[0];
  if (!m) return null;
  R.debug.start(m); R.speed = 0; R.debug.view.playing = false;
  let far = 0, wrong = 0, n = 0;
  for (let t = m.from; t < m.ticks; t += 7) {
    const want = window.__log[t];
    if (!want) continue;
    R.debug.seek(t); n += 1;
    want.forEach((w, i) => { const a = window.__T.f[i]; far = Math.max(far, Math.abs(a.x - w[0]), Math.abs(a.y - w[1])); if (a.hp !== w[2] || a.state !== w[3] || a.facing !== w[4]) wrong += 1; });
  }
  const out = { far: Math.round(far), wrong, n, online: m.online, team: m.team, result: m.result, wins: m.wins.join(), names: m.actors.map(a => a.name), sec: Math.round((m.ticks - m.from) / 60), size: m.size, tag: document.getElementById("mode-tag").textContent };
  document.querySelector("#replay-bar button:last-child").click();
  document.querySelector("#replay-menu .px-close").click();
  return out;
});
(async () => {
  const server = PeerServer({ port: PORT, host: "127.0.0.1", path: "/" });
  const browser = await chromium.launch({ args: ["--disable-features=WebRtcHideLocalIpsWithMdns", "--disable-background-timer-throttling", "--disable-renderer-backgrounding", "--disable-backgrounding-occluded-windows"] });
  const [a, b] = await Promise.all([client(browser, "InkRonin"), client(browser, "FrostKnight")]);
  const find = async p => { await p.click("#m-play"); await p.click('[data-mode="1v1"]'); };
  await find(a); await sleep(700); await find(b);
  const active = p => until(p, () => __T.mode === "Online" && __T.phase === "Active");
  check("온라인 대전 시작", (await active(a)) && (await active(b)));
  const host = (await a.evaluate(() => __T.net.host)) ? a : b;
  for (let round = 0; round < 2; round++) {
    await active(a); await active(b);
    for (let i = 0; i < 22; i++) {
      const p = i % 2 ? a : b, k = await p.evaluate(() => (__T.f[1].x > __T.f[0].x ? "d" : "a"));
      await p.keyboard.down(k); await sleep(110); await p.keyboard.up(k);
      await p.keyboard.press(["j", "k", "j", "Space", "j", "Shift", "k"][i % 7]);
    }
    await host.evaluate(() => { __T.f[1].hp = 0; });
    await until(host, () => __T.phase !== "Active", 4000);
  }
  await Promise.all([a, b].map(p => until(p, () => __T.mode === "Lobby", 22000)));
  for (const [name, p, result] of [["호스트", host, "win"], ["게스트", host === a ? b : a, "lose"]]) {
    const r = await compare(p);
    check(`${name}: 저장된 리플레이가 자기가 본 경기와 같다`, !!r && r.online && r.result === result && r.n > 50 && r.wrong === 0 && r.far < 30, JSON.stringify(r));
  }
  // 상대가 나가서 끝난 대전도 남는다
  await find(a); await sleep(700); await find(b);
  await active(a); await active(b); await sleep(1500);
  await b.click("#btn-lobby");
  await until(a, () => __T.mode === "Lobby", 9000);
  const [la, lb] = await Promise.all([a, b].map(p => p.evaluate(async () => (await window.REPLAY.debug.all()).map(m => m.result))));
  check("상대가 나간 대전은 남은 쪽에만 저장된다", la.length === 2 && la[0] === "win" && lb.length === 1, `${la} / ${lb}`);
  check("오류가 없다", a.errors.length + b.errors.length === 0, [...a.errors, ...b.errors].slice(0, 3).join(" | "));
  await browser.close(); 
  console.log(failed ? `\n${failed} FAILED` : "\nALL PASSED");
  process.exit(failed ? 1 : 0);
})();
