// 리플레이 테스트: 실제 경기를 기록해 재생하고, 녹화한 화면 상태와 재생 상태를 틱마다 비교한다.
// 실행: npm i --no-save playwright && npx playwright install chromium && node tests/replay.test.js [스크린샷 폴더]
const fs = require("fs");
const path = require("path");
const http = require("http");
const { chromium } = require("playwright");

const WWW = path.join(__dirname, "..", "www"), SHOTS = process.argv[2];
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css" };
let failed = 0;
const check = (name, ok, info = "") => {
  if (!ok) failed += 1;
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}${info === "" ? "" : `  (${info})`}`);
};

// 게임 루프를 멈추고 테스트가 60Hz 단계를 직접 돌린다. 1P도 AI가 조종한다.
const HOOK = `
  window.__T = {
    get mode() { return mode; }, get phase() { return phase; }, get f() { return fighters; }, get fx() { return { slashFX, ringFX, starbursts, beams, popups }; },
    get wins() { return [p1Wins, p2Wins]; }, get wave() { return waveNum; }, get time() { return roundTimer; }, set time(v) { roundTimer = v; }, set wave(v) { waveNum = v; }, get combo() { return comboCount; },
    save, startMode, startLobby, clearMatchTimers, spawnWave, gimmick: GIMMICK, onSeatGone,
    ai() { const p = fighters.find(f => f.isPlayer); if (p && phase === "Active" && p.hp > 0 && p.stun <= 0) { updateAI(p, 1 / 60); p.mx = Math.sign(p.vx); keys.KeyD = p.mx > 0; keys.KeyA = p.mx < 0; } },
    run(n, each) { for (let i = 0; i < n; i++) { step(1 / 60); REPLAY.tick(); if (each) each(i); } render(); }
  };
  requestAnimationFrame = () => 0;
`;
async function open(browser, url, opt = {}) {
  const ctx = opt.ctx || await browser.newContext({ viewport: opt.size || { width: 1280, height: 760 }, deviceScaleFactor: opt.scale || 1 });
  const page = await ctx.newPage();
  await page.addInitScript(() => sessionStorage.setItem("skipSplash", "1"));
  page.errors = [];
  page.on("pageerror", e => page.errors.push(String(e)));
  page.on("console", m => { if (m.text().includes("[GameLoop]") || m.text().includes("[Replay]")) page.errors.push(m.text()); });
  await page.addInitScript(o => {
    if (!localStorage.getItem("ArcadeFight2D_Standalone_v1")) localStorage.setItem("ArcadeFight2D_Standalone_v1", JSON.stringify({ lang: o.lang || "ko", introSeen: true, tutorialDone: true, sfxMuted: true, bgmMuted: true }));
    if (o.noDB) Object.defineProperty(window, "indexedDB", { get() { throw new Error("blocked"); } });
  }, { lang: opt.lang, noDB: opt.noDB });
  await page.route("**/cloud-config.js", r => r.fulfill({ contentType: "text/javascript", body: "" }));
  await page.route("https://**", r => r.abort());
  await page.route("**/engine.js", r => {
    const src = fs.readFileSync(path.join(WWW, "engine.js"), "utf8"), end = src.lastIndexOf("})();");
    r.fulfill({ contentType: "text/javascript", body: opt.live ? src : src.slice(0, end) + HOOK + src.slice(end) });
  });
  await page.goto(url);
  await page.waitForSelector("#loading-screen.hide", { state: "attached" });
  return { page, ctx };
}
// 경기를 끝까지 돌리며 틱마다 상태를 남긴다
const fight = (page, mode, opt = {}) => page.evaluate(async ([mode, opt]) => {
  const log = window.__log = [], T = window.__T, R = window.REPLAY;
  T.startMode(mode);
  const until = async fn => { for (let i = 0; i < 400 && !fn(); i++) { await new Promise(r => setTimeout(r, 20)); T.run(1); } };
  await until(() => T.phase === "Active");
  let ms = 0, n = 0, worst = 0;
  const sounds = window.__sounds = [];
  while (!(R.debug.rec && R.debug.rec.out.result) && n < 60 * 400) {
    if (T.phase !== "Active") { await until(() => T.phase === "Active" || (R.debug.rec && R.debug.rec.out.result)); continue; }
    if (opt.gimmickAt === n) T.gimmick.start();
    if (opt.hurtAt && n >= opt.hurtAt) T.f.forEach(f => { if (f.isPlayer) f.hp = Math.min(f.hp, 1); });
    T.ai();
    T.run(1);
    const rec = R.debug.rec;
    if (rec) log[rec.t - 1] = { r: T.f.map(a => [a.x, a.y, a.hp, a.state, a.facing, a.guarding, a.ult]), time: T.time, wins: T.wins.join(), combo: T.combo, fx: T.fx.slashFX.length + T.fx.starbursts.length, phase: T.phase };
    n += 1;
  }
  await until(() => T.f.some(f => f.state === "Victory"));
  T.run(120);
  T.startLobby();
  return (await R.debug.all()).map(m => ({ id: m.id, mode: m.mode, result: m.result, wins: m.wins, ticks: m.ticks - m.from, size: m.size, chunks: m.chunks.length, wave: m.wave, fighters: m.actors.length }));
}, [mode, opt]);
// 저장된 첫 경기를 재생해 기록과 비교한다
const compare = page => page.evaluate(async () => {
  const T = window.__T, R = window.REPLAY, m = (await R.debug.all())[0], log = window.__log;
  R.debug.start(m);
  let far = 0, wrong = 0, n = 0, late = 0, combo = 0, fx = 0, fxSeen = 0;
  const look = () => {
    const v = R.debug.view, want = log[v.t];
    if (!want) return;
    n += 1;
    if (want.fx) { fx += 1; if (T.fx.slashFX.length + T.fx.starbursts.length) fxSeen += 1; }
    if (want.time !== T.time || want.wins !== T.wins.join()) late += 1;
    if (Number(document.getElementById("combo-num").textContent) !== want.combo && want.combo > 0) combo += 1;
    if (want.r.length !== T.f.length) { wrong += 1; return; }
    want.r.forEach((w, i) => {
      const a = T.f[i];
      far = Math.max(far, Math.abs(a.x - w[0]), Math.abs(a.y - w[1]));
      if (a.hp !== Math.ceil(w[2]) || a.state !== w[3] || a.facing !== w[4] || a.guarding !== w[5] || Math.abs(a.ult - w[6]) > 1) wrong += 1;
    });
  };
  look();
  while (R.debug.view.t < m.ticks - 1) T.run(1, look);
  const played = { far: Math.round(far * 10) / 10, wrong, n, late, combo, fx, fxSeen };
  // 아무 곳으로나 건너뛰어도 같은 상태가 나와야 한다
  far = wrong = late = n = 0;
  const spots = Object.keys(log).map(Number).filter(t => t >= m.from && t < m.ticks); // 경기 중 기록이 있는 곳만 고른다
  for (let i = 0; i < 40; i++) { R.debug.seek(spots[Math.floor(Math.random() * spots.length)]); look(); }
  return { played, jumped: { far: Math.round(far * 10) / 10, wrong, late, n } };
});

(async () => {
  const srv = http.createServer((q, r) => {
    const f = decodeURIComponent(q.url.split("?")[0]);
    fs.readFile(path.join(WWW, f), (e, d) => { r.writeHead(e ? 404 : 200, { "Content-Type": TYPES[path.extname(f)] || "application/octet-stream" }); r.end(d); });
  });
  await new Promise(r => srv.listen(0, "127.0.0.1", r));
  const url = `http://127.0.0.1:${srv.address().port}/index.html`;
  const browser = await chromium.launch();
  const errors = [];

  const judge = (name, c) => {
    check(`${name}: 처음부터 끝까지 재생한 화면이 경기와 같다`, c.played.n > 200 && c.played.wrong === 0 && c.played.far < 30, JSON.stringify(c.played));
    check(`${name}: 시간, 라운드, 콤보 표시가 같다`, c.played.late === 0 && c.played.combo === 0);
    check(`${name}: 이펙트가 나온다`, c.played.fx > 0 && c.played.fxSeen / c.played.fx > 0.9, `${c.played.fxSeen}/${c.played.fx}`);
    check(`${name}: 40곳으로 건너뛰어도 상태가 같다`, c.jumped.n > 20 && c.jumped.wrong === 0 && c.jumped.late === 0 && c.jumped.far < 30, JSON.stringify(c.jumped));
  };

  const { page, ctx } = await open(browser, url, { scale: 2 });
  const coins = () => page.evaluate(() => JSON.stringify([window.__T.save.coins, window.__T.save.stats, window.__T.save.daily]));

  let list = await fight(page, "AI", { gimmickAt: 200 });
  const ai = list[0];
  check("AI 대전이 끝나면 자동으로 저장된다", list.length === 1 && ["win", "lose"].includes(ai.result) && Math.max(...ai.wins) === 2, JSON.stringify(ai));
  const before = await coins();
  judge("AI 대전", await compare(page));
  if (SHOTS) {
    await page.evaluate(async () => { const m = (await window.REPLAY.debug.all())[0], hit = window.__log.findIndex((l, i) => l && l.fx > 1 && i > 300); window.REPLAY.debug.seek(hit - 20); window.__T.run(24); });
    await page.screenshot({ path: path.join(SHOTS, "playback.png") });
  }
  await page.keyboard.press("j"); await page.keyboard.press("Escape");
  check("Esc로 나가면 로비와 목록으로 돌아온다", await page.evaluate(() => window.__T.mode === "Lobby" && !window.REPLAY.on && document.getElementById("replay-menu").classList.contains("open")));
  check("재생해도 코인, 전적, 미션이 바뀌지 않는다", before === await coins());

  list = await fight(page, "2v2");
  check("2:2가 저장된다", list.length === 2 && list[0].mode === "2v2" && list[0].fighters === 4, JSON.stringify(list[0]));
  judge("2:2", await compare(page));
  await page.keyboard.press("Escape");

  list = await fight(page, "Wave", { hurtAt: 1500 });
  check("웨이브가 저장된다", list.length === 3 && list[0].mode === "Wave" && list[0].fighters > 2, JSON.stringify(list[0]));
  judge("웨이브", await compare(page));
  await page.keyboard.press("Escape");

  list = await fight(page, "AI", { hurtAt: 60 });
  check("네 번째 경기를 하면 가장 오래된 경기가 지워진다", list.length === 3 && !list.some(m => m.id === ai.id));
  const left = await page.evaluate(async () => { const T = window.__T; T.startMode("AI"); for (let i = 0; i < 100 && T.phase !== "Active"; i++) { await new Promise(r => setTimeout(r, 20)); T.run(1); } T.run(200); T.startLobby(); return (await window.REPLAY.debug.all()).length; });
  check("중간에 나간 경기는 저장하지 않는다", left === 3 && (await page.evaluate(async () => (await window.REPLAY.debug.all())[0].id)) === list[0].id);
  check("스토리와 로비는 기록하지 않는다", await page.evaluate(() => { window.__T.startMode("Story"); const none = !window.REPLAY.debug.rec; window.__T.startLobby(); return none && !window.REPLAY.debug.rec; }));

  await page.evaluate(() => window.REPLAY.openMenu()); await page.waitForSelector(".rp-card");
  if (SHOTS) await page.screenshot({ path: path.join(SHOTS, "menu.png") });
  errors.push(...page.errors); await page.close();

  { // 앱을 다시 켠 뒤, 실제 게임 루프와 버튼으로 조작한다
    const { page } = await open(browser, url, { ctx, live: true });
    await page.click("#m-play"); await page.click("#m-replay");
    await page.waitForSelector(".rp-card");
    check("앱을 다시 켜도 3경기가 남아 있다", await page.locator(".rp-card").count() === 3);
    await page.locator(".rp-watch").last().click();
    const at = () => page.evaluate(() => window.REPLAY.debug.view.t);
    const speed = async () => { const a = await at(), s = Date.now(); await page.waitForTimeout(1200); return (await at() - a) / ((Date.now() - s) * 0.06); };
    const x1 = await speed();
    await page.click("#replay-bar button:nth-of-type(4)"); const x2 = await speed();
    await page.click("#replay-bar button:nth-of-type(4)"); const x05 = await speed();
    check("1배, 2배, 0.5배로 재생된다", x2 / x1 > 1.5 && x05 / x1 < 0.7, [x1, x2, x05].map(v => v.toFixed(2)).join(" / "));
    await page.keyboard.press("Space"); const p = await at(); await page.waitForTimeout(200);
    check("멈추면 그대로 있다", p === await at());
    await page.keyboard.press("ArrowRight"); check("5초 앞으로 간다", await at() === p + 300, `${await at() - p}`);
    await page.click("#replay-bar button:nth-of-type(5)");
    check("나가기 버튼이 동작한다", await page.evaluate(() => !window.REPLAY.on && document.getElementById("lobby-ui").style.display === "flex"));
    await page.keyboard.press("Escape");
    errors.push(...page.errors); await page.close();
  }

  { // 저장소를 못 쓰는 환경
    const { page } = await open(browser, url, { noDB: true });
    const l = await fight(page, "AI", { hurtAt: 60 });
    check("저장소가 막혀도 켜 둔 동안은 다시 볼 수 있다", l.length === 1);
    errors.push(...page.errors); await page.close();
  }

  // 화면 크기와 언어별 배치
  for (const [name, w, h, lg] of [["phone", 390, 844, "en"], ["small", 360, 640, "ja"], ["land", 844, 390, "zh"]]) {
    const { page } = await open(browser, url, { size: { width: w, height: h }, lang: lg, scale: 2 });
    await fight(page, "AI", { hurtAt: 90 });
    await page.evaluate(() => window.REPLAY.openMenu()); await page.waitForSelector(".rp-card");
    const fits = sel => page.evaluate(s => [...document.querySelectorAll(s)].every(e => { const r = e.getBoundingClientRect(); return r.width > 0 && r.left >= 0 && r.right <= innerWidth + 1 && r.bottom <= innerHeight + 1 && r.top >= 0; }), sel);
    const menu = await fits("#replay-menu > .px-win, .rp-card *");
    if (SHOTS) await page.screenshot({ path: path.join(SHOTS, `${name}-menu.png`) });
    await page.locator(".rp-watch").first().click();
    await page.evaluate(() => { window.REPLAY.debug.seek(window.REPLAY.debug.view.m.from + 70); window.__T.run(5); });
    check(`${w}x${h} ${lg}: 목록과 재생 막대가 화면 안에 있다`, menu && await fits("#replay-bar, #replay-bar > *"));
    if (SHOTS) await page.screenshot({ path: path.join(SHOTS, `${name}-play.png`) });
    errors.push(...page.errors); await page.close();
  }

  check("오류가 없다", errors.length === 0, errors.slice(0, 3).join(" | "));
  await browser.close(); srv.close();
  console.log(failed ? `\n${failed} FAILED` : "\nALL PASSED");
  process.exit(failed ? 1 : 0);
})();
