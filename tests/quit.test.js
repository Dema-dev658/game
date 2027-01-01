// 종료 확인 창, 점프 키로 대화하지 않기, 싸울 때 서로 지나가기 테스트
// 실행: npm i --no-save playwright && npx playwright install chromium && node tests/quit.test.js
const fs = require("fs"), http = require("http"), path = require("path");
const { chromium } = require("playwright");
const WWW = path.join(__dirname, "..", "www"), SHOTS = process.env.SHOTS;
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css" };
let failed = 0;
const check = (name, ok, info = "") => { if (!ok) failed += 1; console.log(`${ok ? "PASS" : "FAIL"}  ${name}${info === "" ? "" : `  (${info})`}`); };
const sleep = ms => new Promise(r => setTimeout(r, ms));

(async () => {
  const srv = http.createServer((q, r) => {
    const name = decodeURIComponent(q.url.split("?")[0]);
    fs.readFile(path.join(WWW, name), (e, d) => {
      r.writeHead(e ? 404 : 200, { "Content-Type": TYPES[path.extname(name)] || "application/octet-stream" });
      if (name === "/cloud-config.js") return r.end("");
      if (name === "/engine.js") return r.end(String(d).replace(/\}\)\(\);\s*$/, "window.__T = { get mode(){return mode}, get paused(){return paused}, get phase(){return phase}, get cs(){return csActive}, get f(){return fighters}, startMode, startLobby };\n})();"));
      r.end(d);
    });
  });
  await new Promise(r => srv.listen(0, r));
  const browser = await chromium.launch(), errors = [];
  const open = async (lang = "ko", size = { width: 1280, height: 720 }, desktop = true) => {
    const ctx = await browser.newContext({ viewport: size });
    await ctx.route(/^https:/, r => r.abort());
    await ctx.addInitScript(([lang, desktop]) => {
      localStorage.setItem("ArcadeFight2D_Standalone_v1", JSON.stringify({ lang, introSeen: true, tutorialDone: true, bgmMuted: true, sfxMuted: true }));
      sessionStorage.setItem("skipSplash", "1"); window.__quit = 0;
      if (desktop) window.DESKTOP = { quit() { window.__quit += 1; }, onAskQuit(fn) { window.__ask = fn; } };
    }, [lang, desktop]);
    const page = await ctx.newPage();
    page.on("pageerror", e => errors.push(String(e)));
    await page.goto(`http://localhost:${srv.address().port}/index.html`);
    await page.waitForSelector("#loading-screen.hide", { state: "attached" });
    return page;
  };
  const asking = p => p.evaluate(() => QUIT.isOpen());

  const p = await open();
  await p.evaluate(() => __ask());
  check("창을 닫으려 하면 묻는다", await asking(p) && await p.textContent("#quit-ask") === "종료하시겠습니까?" && await p.textContent("#quit-yes") === "예" && await p.textContent("#quit-no") === "아니요");
  if (SHOTS) await p.screenshot({ path: `${SHOTS}/quit-ko.png` });
  await p.keyboard.press("Enter");
  check("처음에는 아니요가 골라져 있어 꺼지지 않는다", !await asking(p) && await p.evaluate(() => __quit) === 0);
  await p.evaluate(() => __ask()); await p.keyboard.press("Escape");
  check("Esc는 아니요", !await asking(p) && await p.evaluate(() => __quit) === 0);
  await p.evaluate(() => __ask()); await p.click("#quit-yes");
  check("예를 누르면 끈다", await p.evaluate(() => __quit) === 1);
  await p.click("#quit-no");
  await p.click("#btn-settings"); await p.waitForTimeout(100);
  if (SHOTS) await p.screenshot({ path: `${SHOTS}/settings-ko.png` });
  await p.click("#set-desktop");
  check("설정의 바탕화면으로 가기도 묻는다", await asking(p));
  await p.keyboard.press("ArrowLeft"); await p.keyboard.press("Enter");
  check("방향키로 예를 골라 끌 수 있다", await p.evaluate(() => __quit) === 2);
  await p.click("#quit-no"); await p.click("#close-settings");

  // 점프 키로는 말을 걸지도, 대답하지도 않는다
  await p.evaluate(() => { __T.f.find(f => f.isPlayer).x = LOBBY.NPCS[1].x + 20; }); await sleep(150);
  const talkOpen = () => p.evaluate(() => document.getElementById("talk").classList.contains("open"));
  await p.keyboard.press("Space"); await sleep(150);
  check("마을 사람 앞에서 점프 키는 점프만 한다", !await talkOpen() && await p.evaluate(() => __T.f.find(f => f.isPlayer).y) > 0);
  await p.evaluate(() => document.querySelector('.npc[data-npc="ThunderMonk"]').focus()); await sleep(900);
  await p.keyboard.press("Space"); await sleep(150);
  check("이름표를 누른 적이 있어도 점프 키로 말을 걸지 않는다", !await talkOpen());
  await sleep(900); await p.keyboard.press("j"); await sleep(300);
  const opened = await talkOpen(); await p.keyboard.press("Space"); await sleep(150);
  check("J로 말을 걸고, 대화창은 점프 키에 반응하지 않는다", opened && await talkOpen());
  await p.keyboard.press("Escape");

  // 싸우는 동안: 멈추고, 아니요면 이어서
  await p.evaluate(() => __T.startMode("AI")); await p.waitForFunction(() => __T.phase === "Active");
  await p.evaluate(() => __ask());
  check("혼자 하는 경기는 묻는 동안 멈춘다", await p.evaluate(() => __T.paused));
  await p.click("#quit-no");
  check("아니요를 누르면 이어서 한다", !await p.evaluate(() => __T.paused || document.getElementById("pause-overlay").classList.contains("open")));
  await p.keyboard.press("Escape"); await p.evaluate(() => __ask()); await p.click("#quit-no");
  check("이미 멈춰 둔 경기는 그대로 멈춰 있다", await p.evaluate(() => __T.paused));
  await p.keyboard.press("Escape");

  // 상대를 걸어서 지나간다
  await p.evaluate(() => { const [a, b] = __T.f; a.x = -120; b.x = 0; a.hp = a.maxHp = b.hp = b.maxHp = 9999; window.__hold = setInterval(() => { b.stun = 0.3; b.vx = 0; }, 4); });
  await p.keyboard.down("d"); let max = 0, back = 0, prev = -120;
  for (let i = 0; i < 40; i++) { await sleep(25); const x = await p.evaluate(() => __T.f[0].x); back = Math.max(back, prev - x); prev = x; max = Math.max(max, x); }
  await p.keyboard.up("d");
  const foe = await p.evaluate(() => { clearInterval(window.__hold); return __T.f[1].x; });
  check("걸어서 상대를 지나갈 수 있고 상대는 밀리지 않는다", max > 120 && back < 1 && Math.abs(foe) < 12, `내 위치 ${Math.round(max)}, 상대 ${Math.round(foe)}`);
  await p.evaluate(() => { const [a, b] = __T.f; a.x = 0; b.x = 4; window.__hold = setInterval(() => { for (const f of __T.f) { f.stun = 0.3; f.vx = 0; } }, 4); }); await sleep(900);
  const gap = await p.evaluate(() => { clearInterval(window.__hold); return Math.abs(__T.f[0].x - __T.f[1].x); });
  check("둘 다 멈추면 겹치지 않게 벌어진다", gap > 40, Math.round(gap));

  const web = await open("ko", undefined, false);
  await web.click("#btn-settings");
  check("웹과 휴대폰에는 바탕화면 버튼이 없다", !await web.isVisible("#set-desktop"));
  for (const [lang, w, h] of [["en", 960, 580], ["ja", 1280, 720], ["zh", 960, 580]]) {
    const q = await open(lang, { width: w, height: h });
    await q.click("#btn-settings"); await q.locator("#set-desktop").scrollIntoViewIfNeeded(); await q.click("#set-desktop");
    const fit = await q.evaluate(() => { const r = document.getElementById("quit-modal").getBoundingClientRect(); return r.left >= 0 && r.top >= 0 && r.right <= innerWidth && r.bottom <= innerHeight && [...document.querySelectorAll("#quit-modal button")].every(b => b.scrollWidth <= b.clientWidth + 1); });
    if (SHOTS) await q.screenshot({ path: `${SHOTS}/quit-${lang}.png` });
    check(`${lang} ${w}x${h}: 창이 화면 안에 있다`, fit, await q.textContent("#quit-ask"));
  }
  check("실행 오류 없음", errors.length === 0, errors.join(" | "));
  await browser.close(); srv.close();
  console.log(failed ? `\n${failed} FAILED` : "\n모두 통과");
  process.exit(failed ? 1 : 0);
})();
