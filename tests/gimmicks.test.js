// 스테이지 기믹 테스트: 여섯 기믹의 명중과 회피, 온라인 두 화면의 일치를 확인한다.
// 실행: npm i --no-save peer@1 playwright && npx playwright install chromium && node tests/gimmicks.test.js [offline|online|team] [스테이지,...]
// 온라인은 다른 무거운 테스트와 동시에 돌리면 거짓 실패가 난다. 나눠 돌릴 때는 PORT를 다르게 준다.
const fs = require("fs");
const path = require("path");
const { pathToFileURL } = require("url");
const { chromium } = require("playwright");

const WWW = path.join(__dirname, "..", "www");
const SHOTS = process.env.SHOTS, PORT = Number(process.env.PORT) || 9391,
  PICK = process.argv[3] ? process.argv[3].split(",") : null;
const sleep = ms => new Promise(r => setTimeout(r, ms));
let failed = 0;
const check = (name, ok, info = "") => {
  if (!ok) failed += 1;
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}${info === "" ? "" : `  (${info})`}`);
};
const until = (p, fn, arg, ms = 15000) => p.waitForFunction(fn, arg, { timeout: ms, polling: 10 }).then(() => true, () => false);

async function open(browser, stage, { delay = 0, size = [1100, 680], lang = "ko", port = PORT } = {}) {
  const page = await (await browser.newContext({ viewport: { width: size[0], height: size[1] } })).newPage();
  await page.addInitScript(() => sessionStorage.setItem("skipSplash", "1"));
  page.errors = [];
  page.on("pageerror", e => page.errors.push(String(e)));
  page.on("console", m => { if (m.text().includes("[GameLoop]")) page.errors.push(m.text()); });
  await page.addInitScript(({ stage, delay, port, lang }) => {
    window.NET_CONFIG = { host: "127.0.0.1", port, path: "/", secure: false, config: { iceServers: [] } };
    localStorage.setItem("ArcadeFight2D_Standalone_v1", JSON.stringify({ lang, tutorialDone: true, introSeen: true, selectedStage: stage, bgmMuted: true, sfxMuted: true }));
    if (delay) {
      const send = RTCDataChannel.prototype.send;
      let last = 0;
      RTCDataChannel.prototype.send = function (d) {
        const at = Math.max(last, performance.now() + delay + Math.random() * delay * 0.4);
        last = at;
        setTimeout(() => { if (this.readyState === "open") send.call(this, d); }, at - performance.now());
      };
    }
  }, { stage, delay, port, lang });
  await page.route("**/cloud-config.js", r => r.fulfill({ contentType: "text/javascript", body: "" }));
  await page.route("**/engine.js", route => {
    const src = fs.readFileSync(path.join(WWW, "engine.js"), "utf8"), end = src.lastIndexOf("})();");
    const hook = "window.__T = { get mode(){return mode}, get phase(){return phase}, get net(){return net}, get f(){return fighters}, set time(v){roundTimer=v}, G: GIMMICK, startMode, startLobby, doJump, startGuard };\n";
    route.fulfill({ contentType: "text/javascript", body: src.slice(0, end) + hook + src.slice(end) });
  });
  await page.route("https://api.github.com/**", r => r.abort());
  await page.goto(pathToFileURL(path.join(WWW, "index.html")).href);
  await until(page, () => window.__T && __T.mode === "Lobby" && document.getElementById("loading-screen").classList.contains("hide"));
  return page;
}

const IDS = { MidnightStreet: "lantern", RooftopRain: "thunder", VolcanoForge: "lava", NeonSubway: "train", EclipseDojo: "void", SkyTemple: "wind" };
const SHOT_AT = { lantern: 1.35, thunder: 1.47, lava: 1.65, train: 2.37, void: 2.9, wind: 2.4 };

// 두 번째 캐릭터는 조종하지 않는 2P라 움직이지 않는다
async function offline(browser) {
  for (const [stage, id] of Object.entries(IDS)) {
    if (PICK && !PICK.includes(stage)) continue;
    console.log(`\n== ${stage} (${id}) ==`);
    const p = await open(browser, stage);
    await p.evaluate(() => __T.startMode("1v1"));
    await until(p, () => __T.phase === "Active");
    const run = (dodge, hp = 100) => p.evaluate(({ dodge, hp }) => new Promise(done => {
      const [a, b] = __T.f;
      for (const f of __T.f) Object.assign(f, { hp, y: 0, vx: 0, vy: 0, stun: 0, burn: 0, invuln: 0, guarding: false, jumpsUsed: 0 });
      a.x = -120; b.x = 160; __T.time = 99;
      __T.G.start();
      const g = __T.G.state(), first = { t: null, x0: b.x };
      if (g.p.s.length && !dodge) b.x = g.p.s[0];
      const seen = { launched: 0 };
      (function tick() {
        const now = __T.G.state();
        if (dodge) {
          // 위험한 자리에서는 벗어나고, 열차는 뛰어넘는다
          const z = g.def.danger && g.def.danger(g.p, g.t, b.x);
          if (z) b.x += (b.x >= z.x ? 1 : -1) * 9;
          if (g.def.jump && g.def.jump(g.p, g.t, b.x)) __T.doJump(b);
        }
        if (b.hp < hp && first.t === null) first.t = g.t;
        seen.launched = Math.max(seen.launched, b.y);
        if (now !== g) done({ warn: g.def.warn, first: first.t, hp: b.hp, launched: seen.launched, x: b.x });
        else setTimeout(tick, 8);
      })();
    }), { dodge, hp });
    const hit = run(false);
    if (SHOTS) { await until(p, t => __T.G.state() && __T.G.state().t >= t, SHOT_AT[id]); await p.screenshot({ path: `${SHOTS}/${id}.png` }); }
    const r = await hit;
    if (id === "wind") {
      check("바람에 밀려남", r.hp === 100 && Math.abs(r.x - 160) > 150, `${Math.round(r.x - 160)}px`);
      const held = await p.evaluate(() => new Promise(done => {
        const b = __T.f[1]; b.x = 0; __T.G.start(); const g = __T.G.state();
        (function tick() { b.guarding = true; if (__T.G.state() !== g) done(Math.abs(b.x)); else setTimeout(tick, 5); })();
      }));
      check("가드하면 거의 버팀", held < Math.abs(r.x - 160) * 0.6, `${Math.round(held)}px`);
    } else {
      check("서 있으면 맞음", r.hp < 100 && r.launched > 3, `남은 체력 ${r.hp}`);
      check("경고가 끝나기 전에는 맞지 않음", r.first >= r.warn - 0.001, `${r.first.toFixed(2)}초`);
      const d = await run(true);
      check("경고를 보고 피하면 안 맞음", d.hp === 100, `남은 체력 ${d.hp}`);
      const low = await run(false, 3);
      check("기믹만으로는 쓰러지지 않음", low.hp >= 1 && (await p.evaluate(() => __T.phase)) === "Active", `남은 체력 ${low.hp}`);
    }
    check("실행 오류 없음", p.errors.length === 0, p.errors.join(" | "));
    await p.context().close();
  }

  if (PICK) return;
  console.log("\n== 나오지 않아야 할 때, AI ==");
  const p = await open(browser, "VolcanoForge");
  const off = await p.evaluate(async () => { __T.G.start(); await new Promise(r => setTimeout(r, 100)); return __T.G.state(); });
  check("로비에서는 나오지 않음", off === null);
  await p.evaluate(() => __T.startMode("AI"));
  await until(p, () => __T.phase === "Active");
  const seen = await until(p, () => { for (const f of __T.f) f.hp = 100; return !!__T.G.state(); }, null, 20000);
  check("대전 중에 저절로 시작", seen);
  await p.evaluate(() => __T.startLobby());
  await sleep(100);
  check("로비로 나가면 사라짐", await p.evaluate(() => __T.G.state() === null));
  check("실행 오류 없음", p.errors.length === 0, p.errors.join(" | "));
  await p.context().close();
}

async function online(browser) {
  require("peer").PeerServer({ port: PORT, host: "127.0.0.1", path: "/" });
  for (const stage of PICK || Object.keys(IDS)) {
    console.log(`\n== 온라인 ${stage} (편도 지연 70ms) ==`);
    const a = await open(browser, stage, { delay: 70 }), b = await open(browser, stage, { delay: 70 });
    for (const p of [a, b]) { await p.click("#m-play"); await p.click('[data-mode="1v1"]'); await sleep(700); }
    const on = p => until(p, () => __T.mode === "Online" && __T.phase === "Active");
    if (!(await on(a)) || !(await on(b))) { check("매칭", false); continue; }
    const [host, guest] = (await a.evaluate(() => __T.net.host)) ? [a, b] : [b, a];
    await sleep(2500); // 핑 측정
    const view = p => p.evaluate(() => { const g = __T.G.state(), k = __T.net.flip; return { id: g && g.def.id, d: g && g.p.d * k, s: g && g.p.s.map(x => Math.round(x * k)), t: g && g.t, x: __T.f.map(f => f.x * k), hp: __T.f.map(f => f.hp) }; });
    const place = () => host.evaluate(() => { for (const f of __T.f) { f.hp = 100; f.burn = 0; } });
    await place(); await sleep(300);
    // 게스트는 자기 화면에서만 보고 피한다. 호스트는 가만히 서 있는다.
    const dodge = guest.evaluate(() => new Promise(done => {
      const me = __T.f[0]; let key = null;
      const press = (k, down) => window.dispatchEvent(new KeyboardEvent(down ? "keydown" : "keyup", { code: k, key: k, bubbles: true }));
      const set = k => { if (k === key) return; if (key) press(key, false); if (k) press(k, true); key = k; };
      let g = null;
      (function tick() {
        const now = __T.G.state();
        if (now) {
          g = now;
          const z = g.def.danger && g.def.danger(g.p, g.t, me.x);
          set(z ? (me.x >= z.x ? "KeyD" : "KeyA") : null);
          if (g.def.jump && me.y < 1 && g.def.jump(g.p, g.t, me.x)) __T.doJump(me);
        } else if (g) { set(null); done(me.hp); return; }
        setTimeout(tick, 8);
      })();
    }));
    await host.evaluate(() => { __T.G.start(); });
    await sleep(600);
    const [x, y] = await Promise.all([view(host), view(guest)]);
    check("두 화면에 같은 기믹, 같은 위치와 방향", x.id && x.id === y.id && x.d === y.d && x.s.join() === y.s.join(), `${x.id} [${x.s}]`);
    check("기믹 시각 차이는 지연 정도", Math.abs(x.t - y.t) < 0.25, `${Math.round((x.t - y.t) * 1000)}ms`);
    if (SHOTS) { await until(guest, t => __T.G.state() && __T.G.state().t >= t, SHOT_AT[x.id]); await guest.screenshot({ path: `${SHOTS}/online-guest-${x.id}.png` }); }
    const hp = await dodge;
    check("게스트가 자기 화면을 보고 피하면 안 맞음", hp === 100, `남은 체력 ${hp}`);
    await sleep(700);

    // 이번에는 게스트가 맞는 자리에 서 있는다
    await place(); await sleep(300);
    await host.evaluate(() => {
      __T.G.start();
      
    });
    if (x.id !== "wind" && x.id !== "train") {
      await until(guest, () => !!__T.G.state());
      await guest.evaluate(() => { const x0 = __T.f[0].x, s = [...__T.G.state().p.s].sort((m, n) => Math.abs(m - x0) - Math.abs(n - x0))[0]; /* 먼 자리는 상대에게 막혀 제때 못 갈 수 있어 가장 가까운 자리로 간다 */ window.__hold = setInterval(() => { const me = __T.f[0], dx = s - me.x; const k = dx > 14 ? "KeyD" : dx < -14 ? "KeyA" : null; for (const c of ["KeyA", "KeyD"]) window.dispatchEvent(new KeyboardEvent(c === k ? "keydown" : "keyup", { code: c, key: c, bubbles: true })); }, 16); });
    }
    await until(host, () => __T.G.state() === null);
    await guest.evaluate(() => { clearInterval(window.__hold); for (const c of ["KeyA", "KeyD"]) window.dispatchEvent(new KeyboardEvent("keyup", { code: c, key: c, bubbles: true })); });
    await sleep(1800);
    const [h, g] = await Promise.all([view(host), view(guest)]);
    if (x.id !== "wind") check("서 있던 게스트는 맞음", h.hp[1] < 100, `남은 체력 ${h.hp[1]}`);
    check("체력 일치", Math.abs(h.hp[0] - g.hp[1]) < 0.01 && Math.abs(h.hp[1] - g.hp[0]) < 0.01, `${h.hp} | ${g.hp}`);
    const dx = Math.max(Math.abs(h.x[0] - g.x[1]), Math.abs(h.x[1] - g.x[0]));
    check("위치 일치", dx < 15, `차이 ${dx.toFixed(1)}px`);
    check("실행 오류 없음", a.errors.length + b.errors.length === 0, [...a.errors, ...b.errors].join(" | "));
    await a.context().close(); await b.context().close();
  }
}

// 2:2 온라인: 네 화면 모두에 같은 기믹이 같은 자리와 시각에 나오고, 맞은 뒤 체력도 같아야 한다
async function team(browser) {
  require("peer").PeerServer({ port: PORT + 1, host: "127.0.0.1", path: "/" });
  for (const stage of PICK || ["VolcanoForge", "NeonSubway"]) {
    console.log(`\n== 2:2 온라인 ${stage} (편도 지연 40ms) ==`);
    const ps = [];
    for (let i = 0; i < 4; i++) ps.push(await open(browser, stage, { delay: 40, port: PORT + 1 }));
    for (const p of ps) { await p.click("#m-play"); await p.click('[data-mode="2v2"]'); await sleep(500); }
    const on = await Promise.all(ps.map(p => until(p, () => __T.mode === "Online" && __T.phase === "Active")));
    check("네 명 매칭", on.every(Boolean));
    if (!on.every(Boolean)) continue;
    const host = ps[(await Promise.all(ps.map(p => p.evaluate(() => __T.net.host)))).indexOf(true)];
    await sleep(2500); // 핑 측정
    await host.evaluate(() => { for (const f of __T.f) { f.hp = 100; f.burn = 0; } __T.G.start(); });
    await sleep(600);
    const all = f => Promise.all(ps.map(p => p.evaluate(f)));
    const seen = await all(() => { const g = __T.G.state(), k = __T.net.flip; return g && { key: [g.def.id, g.p.d * k, g.p.s.map(x => Math.round(x * k))].join(), t: g.t }; });
    check("네 화면에 같은 기믹, 같은 위치와 방향", seen.every(s => s && s.key === seen[0].key), seen.map(s => s && s.key).join(" / "));
    if (seen.every(Boolean)) { const ts = seen.map(s => s.t); check("기믹 시각 차이는 지연 정도", Math.max(...ts) - Math.min(...ts) < 0.3, `${Math.round((Math.max(...ts) - Math.min(...ts)) * 1000)}ms`); }
    if (SHOTS) await ps[1].screenshot({ path: `${SHOTS}/team-${stage}.png` });
    await until(host, () => __T.G.state() === null);
    check("모든 화면에서 끝남", (await Promise.all(ps.map(p => until(p, () => __T.G.state() === null)))).every(Boolean));
    await sleep(1500);
    const hp = await all(() => __T.f.slice().sort((a, b) => a.seat - b.seat).map(f => Math.round(f.hp)).join());
    check("네 화면의 체력 일치", hp.every(h => h === hp[0]), hp.join(" | "));
    const errs = ps.flatMap(p => p.errors);
    check("실행 오류 없음", errs.length === 0, errs.join(" | "));
    for (const p of ps) await p.context().close();
  }
}

(async () => {
  const pick = process.argv[2];
  const browser = await chromium.launch({ args: ["--disable-features=WebRtcHideLocalIpsWithMdns", "--disable-background-timer-throttling", "--disable-renderer-backgrounding"] });
  if (!pick || pick === "offline") await offline(browser);
  if (!pick || pick === "online") await online(browser);
  if (!pick || pick === "team") await team(browser);
  await browser.close();
  console.log(failed ? `\n${failed}개 실패` : "\n모두 통과");
  process.exit(failed ? 1 : 0);
})();
