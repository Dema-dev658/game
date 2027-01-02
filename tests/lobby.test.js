// 마을 로비 테스트: 걷기, 말 걸기, 빠른 메뉴, 창이 열렸을 때 입력 막기, 혼자 연습, 4개 언어와 화면 크기를 확인한다.
// 실행: npm i --no-save playwright && npx playwright install chromium && node tests/lobby.test.js
const fs = require("fs"), http = require("http"), path = require("path");
const { chromium } = require("playwright");

const WWW = path.join(__dirname, "..", "www"), KEY = "ArcadeFight2D_Standalone_v1", SHOTS = process.env.SHOTS;
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css" };
let failed = 0;
const check = (name, ok, info = "") => { if (!ok) failed += 1; console.log(`${ok ? "PASS" : "FAIL"}  ${name}${info === "" ? "" : `  (${info})`}`); };
const sleep = ms => new Promise(r => setTimeout(r, ms));

(async () => {
  const srv = http.createServer((q, r) => {
    const name = decodeURIComponent(q.url.split("?")[0]), file = path.join(WWW, name);
    fs.readFile(file, (e, d) => {
      r.writeHead(e ? 404 : 200, { "Content-Type": TYPES[path.extname(file)] || "application/octet-stream" });
      if (name === "/cloud-config.js") return r.end("");
      if (name === "/engine.js") return r.end(String(d).replace(/\}\)\(\);\s*$/, "window.__T = { get mode(){return mode}, get f(){return fighters}, startMode, startLobby };\n})();"));
      r.end(d);
    });
  });
  await new Promise(r => srv.listen(0, r));
  const browser = await chromium.launch();
  async function open(size = { width: 1280, height: 720 }, extra = {}, touch = false) {
    const ctx = await browser.newContext({ viewport: size, hasTouch: touch, isMobile: touch });
    await ctx.route(/^https:/, r => r.abort());
    await ctx.addInitScript(([k, v]) => { localStorage.setItem(k, v); sessionStorage.setItem("skipSplash", "1"); }, [KEY, JSON.stringify({ lang: "ko", introSeen: true, tutorialDone: true, bgmMuted: true, sfxMuted: true, ...extra })]);
    const page = await ctx.newPage(); page.errors = [];
    page.on("pageerror", e => page.errors.push(String(e)));
    page.on("console", m => { if (m.type() === "error" && /^\[/.test(m.text())) page.errors.push(m.text()); });
    await page.goto(`http://localhost:${srv.address().port}/index.html`);
    await page.waitForSelector("#loading-screen.hide", { state: "attached" });
    await page.evaluate(() => document.fonts.ready);
    return page;
  }
  const me = (page, x) => page.evaluate(v => { const p = __T.f.find(f => f.isPlayer); if (v !== null) { p.x = v; p.vx = 0; } return p.x; }, x === undefined ? null : x);
  const isOpen = (page, id) => page.evaluate(i => document.getElementById(i).classList.contains("open"), id);

  const play = async () => {
    const page = await open();
    const x0 = await me(page, 100);
    await page.keyboard.down("d"); await sleep(300); await page.keyboard.up("d");
    check("D로 걷는다", await me(page) > x0 + 30, `${x0} -> ${await me(page)}`);
    const opens = { ShadowBrawler: "shop-overlay", ThunderMonk: "daily-overlay", CyberNinja: "play-panel", FrostKnight: "shop-overlay" };
    for (const [id, win] of Object.entries(opens)) {
      await me(page, await page.evaluate(i => LOBBY.NPCS.find(n => n.id === i).x + 20, id)); await sleep(120);
      await page.keyboard.press("j"); await sleep(100);
      const talking = await isOpen(page, "talk");
      const x = await me(page); await page.keyboard.down("d"); await sleep(150); await page.keyboard.up("d");
      const still = await me(page) === x;
      await page.evaluate(() => document.querySelector("#talk-picks button").click()); await sleep(100);
      check(`${id}에게 J로 말을 걸고 첫 대답을 고르면 창이 열린다`, talking && still && await isOpen(page, win) && !await isOpen(page, "talk"), `talk ${talking}, 멈춤 ${still}`);
      await page.keyboard.press("Escape"); await sleep(60);
      check(`${id} 창이 Esc로 닫힌다`, !await isOpen(page, win));
    }
    await me(page, 0); await page.evaluate(() => LOBBY.talk("elder")); await sleep(60); await page.keyboard.press("Escape"); await sleep(60);
    check("대화는 Esc로 그만둔다", !await isOpen(page, "talk") && await page.evaluate(() => __T.mode) === "Lobby");
    // 사람을 눌러 걸어가서 말 걸기
    await me(page, 60); await sleep(900);
    const sign = page.locator("#npc-layer .np", { hasText: "혼자 연습" }).first();
    if (await sign.count()) await sign.locator("button, .np-sign").first().click({ force: true }).catch(() => sign.click({ force: true }));
    else await page.evaluate(() => [...document.querySelectorAll("#npc-layer button")][4].click());
    await page.waitForFunction(() => document.getElementById("talk").classList.contains("open"), null, { timeout: 5000 }).catch(() => {});
    check("간판을 누르면 걸어가서 말을 건다", await isOpen(page, "talk"));
    await page.keyboard.press("Escape"); await sleep(60);
    for (const [k, win] of [["2", "play-panel"], ["3", "shop-overlay"], ["4", "daily-overlay"], ["5", "shop-overlay"]]) {
      await page.keyboard.press(k); await sleep(80);
      check(`숫자 ${k}로 빠른 메뉴가 열린다`, await isOpen(page, win));
      await page.keyboard.press("Escape"); await sleep(60);
    }
    await me(page, 5000); await page.keyboard.down("d"); await sleep(150); await page.keyboard.up("d");
    check("마을 끝을 벗어나지 않는다", await me(page) <= await page.evaluate(() => LOBBY.EDGE));
    await page.evaluate(() => document.getElementById("m-dummy").click()); await sleep(300);
    check("혼자 연습에서는 마을 사람과 메뉴가 숨는다", await page.evaluate(() => LOBBY.training()) && !await page.isVisible("#side-menu") && !await page.isVisible("#npc-layer") && await page.isVisible("#btn-j"));
    await page.keyboard.press("j"); await sleep(60);
    check("혼자 연습에서는 J가 평타", await page.evaluate(() => __T.f.find(f => f.isPlayer).atkCd > 0));
    await page.click("#btn-lobby"); await sleep(150);
    check("마을로 돌아온다", !await page.evaluate(() => LOBBY.training()) && await page.isVisible("#side-menu"));
    await page.evaluate(() => __T.startMode("AI")); await sleep(200);
    check("전투에서는 마을 화면이 사라진다", !await page.isVisible("#npc-layer") && !await page.isVisible("#side-menu"));
    await page.evaluate(() => __T.startLobby()); await sleep(150);
    check("전투 뒤 마을 화면이 다시 나온다", await page.isVisible("#side-menu"));
    check("페이지 오류 없음", page.errors.length === 0, page.errors[0] || "");
    await page.context().close();
  };
  const rooms = (w, h) => async () => {
    for (const lang of ["ko", "en", "ja", "zh"]) {
      const page = await open({ width: w, height: h }, { lang }, w < 900);
      const bad = [];
      const scan = async name => {
        bad.push(...await page.evaluate(n => {
          const out = [], seen = e => e.offsetParent && getComputedStyle(e).visibility !== "hidden";
          // 버튼과 이름표의 글자가 칸이나 화면 밖으로 나가지 않는지
          for (const e of document.querySelectorAll("#side-menu .px-btn, .px-titlebar, .mode-card, .sk-name, #btn-buy, #talk-picks button, #top-left, #top-right, .da-cell, .dm-row, .kc-item, .set-row")) {
            if (!seen(e)) continue;
            const r = e.getBoundingClientRect();
            if (!r.width) continue;
            if (e.scrollWidth > e.clientWidth + 2 && e.clientWidth) out.push(`${n}: ${e.id || e.className} 글자 ${e.scrollWidth}>${e.clientWidth}`);
            if ((r.left < -1 || r.right > innerWidth + 1) && !e.closest("#shop-list")) out.push(`${n}: ${e.id || e.className} 화면 밖`);
          }
          for (const e of document.querySelectorAll("#game-wrap .open .screen, #talk.open .paper")) { const r = e.getBoundingClientRect(); if (seen(e) && r.width && !e.querySelector("canvas") && (r.left < -1 || r.right > innerWidth + 1 || r.bottom > innerHeight + 1)) out.push(`${n}: 창 화면 밖`); }
          return out;
        }, name));
        if (SHOTS) await page.screenshot({ path: path.join(SHOTS, `${w}-${lang}-${name}.png`) });
      };
      await scan("lobby");
      if (lang === "ko") { // 발밑 칭호가 메뉴나 조작판에 가려지지 않는지
        const gap = (bar, label) => page.evaluate(async ([id, label]) => {
          const P = CanvasRenderingContext2D.prototype, text = P.fillText; let low = 0;
          __T.f.find(f => f.isPlayer).title = label;
          P.fillText = function (t, x, y) { if (t === label) { const m = this.getTransform(); low = Math.max(low, m.d * (y + 5) + m.f); } return text.apply(this, arguments); };
          await new Promise(r => setTimeout(r, 250)); P.fillText = text;
          return low ? Math.round(document.getElementById(id).getBoundingClientRect().top - low) : -999;
        }, [bar, label]);
        const gaps = [await gap("side-menu", "칭호A")];
        await page.evaluate(() => LOBBY.train()); await sleep(80); gaps.push(await gap("control-deck", "칭호B"));
        await page.evaluate(() => __T.startMode("AI")); await sleep(300); gaps.push(await gap("control-deck", "칭호C"));
        await page.evaluate(() => __T.startLobby()); await sleep(200);
        check(`${w}x${h}: 칭호가 메뉴와 조작판 위에 보인다`, gaps.every(g => g >= 1), `로비, 연습, 대전 간격 ${gaps.join(", ")}px`);
      }
      for (const [name, sel, close] of [["play", "#m-play", "#close-play"], ["shop", "#m-shop", "#close-shop"], ["inv", "#m-inv", "#close-shop"], ["board", "#daily-chip", "#daily-overlay .px-close"], ["settings", "#btn-settings", null]]) {
        await page.click(sel); await sleep(120); await scan(name);
        if (close) await page.click(close); else await page.keyboard.press("Escape");
        await sleep(60);
      }
      await page.evaluate(() => LOBBY.talk("elder")); await sleep(200); await scan("talk");
      check(`${w}x${h} ${lang}: 글자와 창이 넘치지 않는다`, bad.length === 0 && page.errors.length === 0, [...new Set(bad)].join(" / ") + (page.errors[0] || ""));
      await page.context().close();
    }
  };
  await play();
  const sizes = [[1280, 720], [1920, 1080], [844, 390], [390, 844], [360, 640]].map(s => rooms(...s));
  while (sizes.length) await Promise.all(sizes.splice(0, 2).map(f => f()));
  await browser.close(); srv.close();
  console.log(failed ? `\n${failed} FAILED` : "\nALL PASSED");
  process.exit(failed ? 1 : 0);
})();
