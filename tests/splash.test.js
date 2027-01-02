// 시작 화면 테스트: 팀 로고 → 게임 로고 → 언어 선택(첫 실행) 또는 로비, 넘기기, 음소거를 확인한다.
// 실행: npm i --no-save playwright && npx playwright install chromium && node tests/splash.test.js [스크린샷 폴더]
const fs = require("fs");
const http = require("http");
const path = require("path");
const { chromium } = require("playwright");

const WWW = path.join(__dirname, "..", "www"), SHOTS = process.argv[2];
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".png": "image/png" };
let failed = 0;
const check = (name, ok, info = "") => { if (!ok) failed += 1; console.log(`${ok ? "PASS" : "FAIL"}  ${name}${info === "" ? "" : `  (${info})`}`); };

(async () => {
  const slow = { on: false };
  const server = http.createServer((q, r) => {
    const f = path.join(WWW, decodeURIComponent(q.url.split("?")[0]).replace(/\/$/, "/index.html"));
    if (!fs.existsSync(f)) { r.writeHead(404); r.end(); return; }
    const send = () => { r.writeHead(200, { "Content-Type": TYPES[path.extname(f)] || "application/octet-stream" }); r.end(fs.readFileSync(f)); };
    if (slow.on && f.includes("fighters")) setTimeout(send, 3000); else send();
  });
  await new Promise(r => server.listen(0, "127.0.0.1", r));
  const url = `http://127.0.0.1:${server.address().port}/index.html`;
  const browser = await chromium.launch({ args: ["--autoplay-policy=no-user-gesture-required"] });

  async function open(save, size = { width: 1280, height: 760 }) {
    const page = await (await browser.newContext({ viewport: size, deviceScaleFactor: SHOTS ? 2 : 1 })).newPage();
    page.errors = []; page.on("pageerror", e => page.errors.push(String(e)));
    await page.addInitScript(save => {
      if (save) localStorage.setItem("ArcadeFight2D_Standalone_v1", JSON.stringify(save));
      window.__log = [];
      const t0 = performance.now(); let prev = "";
      const tick = () => {
        const on = id => document.getElementById(id)?.classList.contains("open");
        const now = window.SPLASH?.isActive() ? `splash:${SPLASH.scene()}` : on("opening") ? (getComputedStyle(document.getElementById("op-lang")).display !== "none" ? "language" : "opening") : window.SPLASH ? "game" : "";
        if (now && now !== prev) { prev = now; __log.push([now, Math.round(performance.now() - t0)]); }
        if (window.SPLASH?.isActive() && on("opening")) __log.push(["overlap", 0]);
        requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
      window.__sounds = 0; window.__loops = 0;
      const start = AudioBufferSourceNode.prototype.start;
      AudioBufferSourceNode.prototype.start = function (...a) { if (window.SPLASH?.isActive()) { if (this.loop) __loops += 1; else __sounds += 1; } return start.apply(this, a); };
    }, save);
    await page.route("**/cloud-config.js", r => r.fulfill({ contentType: "text/javascript", body: "" }));
    await page.route(/^https:/, r => r.abort());
    await page.goto(url, { waitUntil: "commit" });
    await page.waitForFunction(() => window.SPLASH);
    return page;
  }
  const OLD = { lang: "ko", tutorialDone: true, introSeen: true };
  const scene = (page, s) => page.waitForFunction(s => SPLASH.scene() === s, s, { timeout: 8000 });
  const over = page => page.waitForFunction(() => !SPLASH.isActive(), null, { timeout: 12000 });
  const names = page => page.evaluate(() => __log.map(l => l[0]).filter(n => n !== "splash:").join(" > "));
  const shot = (page, name) => SHOTS && page.screenshot({ path: path.join(SHOTS, `${name}.png`) });

  // 첫 실행: 로고 두 개가 언어 선택보다 먼저
  let p = await open(null);
  await scene(p, "team"); await p.waitForTimeout(1700); await shot(p, "1-team");
  check("팀 로고 그림이 보임", await p.evaluate(() => ["sp-mark", "sp-name"].every(id => { const i = document.getElementById(id); return i.naturalWidth > 0 && getComputedStyle(i).opacity === "1"; })));
  await scene(p, "game"); await p.waitForTimeout(1200); await shot(p, "2-game");
  await over(p); await p.waitForTimeout(200); await shot(p, "3-fade");
  await p.waitForTimeout(500); await shot(p, "4-language");
  check("첫 실행 순서", await names(p) === "splash:team > splash:game > language", await names(p));
  const log = await p.evaluate(() => __log), at = n => log.find(l => l[0] === n)[1];
  check("팀 로고 약 3초, 게임 로고 약 2.6초", Math.abs(at("splash:game") - at("splash:team") - 3000) < 400 && Math.abs(at("language") - at("splash:game") - 2600) < 400, `${at("splash:game") - at("splash:team")} / ${at("language") - at("splash:game")}`);
  check("로고 효과음은 나고 음악과 배경음은 안 남", await p.evaluate(() => __sounds >= 2 && __loops === 0), await p.evaluate(() => `${__sounds}, ${__loops}`));
  check("시작할 때 온라인 대전용 코드를 읽지 않음 (화면이 멈춘다)", await p.evaluate(() => !window.Peer));
  check("오류 없음", !p.errors.length, p.errors.join()); await p.context().close();

  // 다시 켤 때: 로고 뒤에 오프닝, 끝나면 로비
  const opening = (page, on) => page.waitForFunction(on => document.getElementById("opening").classList.contains("open") === on, on, { timeout: 9000 }).then(() => true, () => false);
  p = await open(OLD); await over(p); await opening(p, true); await p.waitForTimeout(600); await shot(p, "5-opening");
  check("다시 켜도 오프닝이 저장된 언어로 나옴", await p.evaluate(() => OPENING.scene() === "street" && /[가-힣]/.test(document.getElementById("op-text").textContent)));
  check("건너뛰기 단추에 키 안내", await p.evaluate(() => /건너뛰기 \(Esc\)/.test(document.getElementById("op-skip").textContent)));
  await p.keyboard.press("Escape"); check("Esc 한 번으로 오프닝을 건너뜀", await opening(p, false));
  await p.waitForTimeout(600); await shot(p, "6-lobby");
  check("두 번째 실행 순서", await names(p) === "splash:team > splash:game > opening > game", await names(p));
  check("로비가 보이고 로고 화면이 사라짐", await p.evaluate(() => document.getElementById("lobby-ui").style.display === "flex" && getComputedStyle(document.getElementById("splash")).display === "none"));
  check("로고가 끝나면 로비 음악", await p.waitForFunction(() => AUDIO.getTrack() === "lobby" && AUDIO.isPlaying(), null, { timeout: 5000 }).then(() => true, () => false));
  await p.reload(); await over(p); await p.waitForTimeout(600);
  check("켜 둔 채 새로 고치면 오프닝은 다시 나오지 않음", !await p.evaluate(() => document.getElementById("opening").classList.contains("open")));
  await p.context().close();

  // 게임을 켤 때의 클릭이 로고를 넘기지 않음, 화면이 멈춘 시간은 세지 않음
  p = await open(OLD); await scene(p, "team"); await p.mouse.click(400, 300); await p.keyboard.press("Enter");
  check("나오자마자 누른 것은 무시", await p.evaluate(() => SPLASH.scene()) === "team");
  await p.evaluate(() => { const t = performance.now(); while (performance.now() - t < 3500); });
  check("화면이 3.5초 멈춰도 팀 로고가 지나가지 않음", await p.evaluate(() => new Promise(r => setTimeout(() => r(SPLASH.scene()), 300))) === "team");
  await p.context().close();

  // 넘기기: 클릭과 키는 한 장면씩, 뒤의 게임에는 전달되지 않음
  p = await open(OLD); await scene(p, "team"); await p.waitForTimeout(800); await p.mouse.click(400, 300);
  check("클릭하면 게임 로고로", await p.evaluate(() => SPLASH.scene()) === "game");
  await p.keyboard.press("KeyP"); check("다른 키는 무시", await p.evaluate(() => SPLASH.isActive()));
  await p.waitForTimeout(800); await p.keyboard.press("Enter"); await p.waitForTimeout(100);
  check("Enter로 로고 끝내기", await p.evaluate(() => !SPLASH.isActive()));
  await p.waitForTimeout(1500); await p.click("#op-skip"); await p.waitForTimeout(2000); check("넘긴 뒤 다시 나오지 않음", /^splash:team > splash:game > (game > )?opening > game$/.test(await names(p)), await names(p));
  await p.context().close();

  // 음소거와 흔들림 설정
  p = await open({ ...OLD, bgmMuted: true, sfxMuted: true, screenShake: false, hitFlash: false }); await scene(p, "game"); await p.waitForTimeout(500);
  check("음소거면 소리 없음", await p.evaluate(() => __sounds === 0 && AUDIO.isBGMMuted()));
  check("흔들림과 번쩍임을 끄면 나오지 않음", await p.evaluate(() => !document.getElementById("splash").matches(".hit, .shake")));
  await p.context().close();

  // 그림 로딩이 늦으면 로고 뒤에 로딩 창이 이어짐
  slow.on = true; p = await open(OLD); await scene(p, "team"); for (let i = 0; i < 2; i++) { await p.waitForTimeout(800); await p.mouse.click(400, 300); }
  check("로딩이 늦으면 로딩 창을 보여 줌", await p.evaluate(() => !SPLASH.isActive() && !document.getElementById("loading-screen").classList.contains("hide")));
  check("이어서 오프닝으로", await p.waitForSelector("#loading-screen.hide", { state: "attached", timeout: 9000 }).then(() => opening(p, true), () => false));
  slow.on = false; await p.context().close();

  // 화면 크기: 로고가 화면 밖으로 나가지 않음
  await Promise.all([[390, 844], [844, 390], [667, 375], [1920, 1080]].map(async ([w, h]) => {
    const p = await open(OLD, { width: w, height: h });
    const inside = sel => p.evaluate(sel => [...document.querySelectorAll(sel)].every(n => { const r = n.getBoundingClientRect(); return r.left >= 0 && r.top >= 0 && r.right <= innerWidth && r.bottom <= innerHeight; }), sel);
    await scene(p, "team"); await p.waitForTimeout(1700); const a = await inside("#sp-team img"); await shot(p, `team-${w}`);
    await scene(p, "game"); await p.waitForTimeout(900); const b = await inside("#sp-logo"); await shot(p, `game-${w}`);
    check(`${w}x${h}에 맞음`, a && b, `${a}, ${b}`); await p.context().close();
  }));
  await browser.close(); server.close();
  console.log(failed ? `${failed} FAILED` : "ALL PASSED"); process.exit(failed ? 1 : 0);
})();
