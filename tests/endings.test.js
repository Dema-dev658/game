// 파이터별 엔딩 테스트: 스토리를 깨면 파이터에 맞는 엔딩이 나오고, 저장되고, 엔딩 모음에서 다시 볼 수 있는지 확인한다.
// 실행: npm i --no-save playwright && npx playwright install chromium && node tests/endings.test.js
const fs = require("fs");
const http = require("http");
const path = require("path");
const { chromium } = require("playwright");

const WWW = path.join(__dirname, "..", "www");
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css" };
const KEY = "ArcadeFight2D_Standalone_v1";
let failed = 0;
const check = (name, ok, info = "") => { if (!ok) failed += 1; console.log(`${ok ? "PASS" : "FAIL"}  ${name}${info === "" ? "" : `  (${info})`}`); };
const isOpen = (page, id) => page.evaluate(i => document.getElementById(i).classList.contains("open"), id);
const stored = page => page.evaluate(k => JSON.parse(localStorage.getItem(k) || "{}"), KEY);

(async () => {
  const srv = http.createServer((q, r) => {
    const name = decodeURIComponent(q.url.split("?")[0]), file = path.join(WWW, name);
    fs.readFile(file, (e, d) => {
      r.writeHead(e ? 404 : 200, { "Content-Type": TYPES[path.extname(file)] || "application/octet-stream" });
      if (name === "/cloud-config.js") return r.end("");
      if (name === "/engine.js") return r.end(String(d).replace(/\}\)\(\);\s*$/, "window.__T = { get mode(){return mode}, get f(){return fighters}, startMode, get phase(){return phase} };\n})();"));
      r.end(d);
    });
  });
  await new Promise(r => srv.listen(0, r));
  const url = `http://localhost:${srv.address().port}/index.html`;
  const browser = await chromium.launch();
  async function open(skin, lang = "ko", size = { width: 1100, height: 680 }, extra = {}) {
    const ctx = await browser.newContext({ viewport: size });
    await ctx.route(/^https:/, r => r.abort());
    const save = { lang, introSeen: true, tutorialDone: true, bgmMuted: true, sfxMuted: true, equippedSkin: skin, ownedSkins: { Default: true, [skin]: true }, ...extra };
    await ctx.addInitScript(([k, v]) => { if (!localStorage.getItem(k)) localStorage.setItem(k, v); }, [KEY, JSON.stringify(save)]);
    const page = await ctx.newPage();
    await page.addInitScript(() => sessionStorage.setItem("skipSplash", "1"));
    page.errors = [];
    page.on("pageerror", e => page.errors.push(String(e)));
    page.on("console", m => { if (m.type() === "error" && /\[(Ending|GameLoop|Opening)\]/.test(m.text())) page.errors.push(m.text()); });
    await page.goto(url); await page.waitForSelector("#loading-screen.hide", { state: "attached" });
    return { page, ctx };
  }

  { // 대사가 빠짐없이 4개 국어인지
    const { page, ctx } = await open("Default");
    const bad = await page.evaluate(() => {
      const E = window.ENDINGS, out = [], full = (o, n) => { for (const l of ["ko", "en", "ja", "zh"]) if (!o || !o[l]) out.push(`${n}.${l}`); };
      for (const f of window.GAME_DATA.FIGHTERS) if (!E.LIST[f.id]) out.push(`no ending: ${f.id}`);
      for (const [id, e] of Object.entries(E.LIST)) { full(e.title, `${id}.title`); e.beats.forEach((b, i) => { if (!b.dur) full(b.text, `${id}.${i}`); }); }
      E.PROLOGUE.forEach((b, i) => full(b.text, `prologue.${i}`));
      for (const o of [E.UI, E.NAMES]) for (const [k, v] of Object.entries(o)) full(v, k);
      return out;
    });
    check("파이터 10명의 엔딩과 4개 국어 대사가 모두 있다", bad.length === 0, bad.join());
    await ctx.close();
  }
  { // 실제 스토리 마지막 장을 깨서 엔딩까지
    const { page, ctx } = await open("Default", "ko", undefined, { story: { q: 15, ends: {}, back: true } });
    await page.evaluate(() => { __T.startMode("Story"); const n = __T.f.find(a => a.npc === "FrostKnight"); __T.f.find(a => a.isPlayer).x = n.x + 20; });
    await page.waitForTimeout(150); await page.keyboard.press("KeyJ"); await page.click("#cs-skip");
    await page.waitForTimeout(350); await page.keyboard.press("Enter"); await page.click("#cs-skip"); await page.waitForTimeout(200);
    await page.evaluate(() => { for (const f of __T.f) if (f.team === "B") f.hp = 0; });
    await page.waitForSelector("#ending.open", { timeout: 15000 });
    check("최종 보스를 깨면 엔딩이 나온다", await isOpen(page, "ending"));
    const scenes = [];
    for (let i = 0; i < 400 && await isOpen(page, "ending"); i++) {
      const s = await page.evaluate(() => window.ENDINGS.scene());
      if (scenes.at(-1) !== s) scenes.push(s);
      if (s === "card") break;
      await page.keyboard.press("Space"); await page.waitForTimeout(40);
    }
    check("서리 기사의 장면이 순서대로 나온다", scenes.join() === "clear,gate,choose,freeze,frozen,card", scenes.join());
    check("마지막 화면에 제목이 나온다", (await page.textContent("#ed-title")) === "녹지 않는 문");
    await page.waitForTimeout(700); await page.keyboard.press("Space"); await page.waitForTimeout(100);
    check("닫으면 마을로 돌아온다", !await isOpen(page, "ending") && await page.evaluate(() => STORY.inHub()));
    await page.click("#btn-lobby");
    check("마을에서 로비로 나올 수 있다", !await isOpen(page, "ending") && await page.isVisible("#m-play") && await page.evaluate(() => __T.mode) === "Lobby");
    const s = await stored(page);
    check("본 엔딩이 저장된다", JSON.stringify(s.endings) === '{"FrostKnight":true}' && s.stats.storyClears === 1, JSON.stringify(s.endings));
    await page.click("#btn-settings"); await page.click("#set-endings");
    check("엔딩 모음에는 본 엔딩만 열려 있다", await page.locator(".eg-item").count() === 10 && await page.locator(".eg-item:not([disabled])").count() === 1);
    await page.click(".eg-item:not([disabled])");
    check("모음에서 다시 볼 수 있다", await isOpen(page, "ending") && !await isOpen(page, "ending-gallery"));
    await page.keyboard.press("Escape"); await page.waitForTimeout(700); await page.keyboard.press("Escape"); await page.waitForTimeout(100);
    check("다시 보기가 끝나면 모음으로 돌아온다", await isOpen(page, "ending-gallery"));
    await page.keyboard.press("Escape");
    check("Esc로 모음이 닫힌다", !await isOpen(page, "ending-gallery"));
    check("페이지 오류 없음", page.errors.length === 0, page.errors[0] || "");
    await ctx.close();
  }
  { // 모든 엔딩을 화면 크기별로 끝까지
    for (const [n, size] of [["가로 화면", { width: 1100, height: 680 }], ["세로 휴대폰", { width: 360, height: 640 }], ["가로 휴대폰", { width: 740, height: 360 }]]) {
      const { page, ctx } = await open("Default", "en", size);
      const over = [];
      for (const id of await page.evaluate(() => window.ENDINGS.ORDER)) {
        await page.evaluate(i => window.ENDINGS.play(i, () => {}), id);
        for (let i = 0; i < 400; i++) {
          const r = await page.evaluate(() => { const c = window.ENDINGS.scene() === "card", b = document.getElementById(c ? "ed-card" : "ed-box").getBoundingClientRect(); return { c, ok: b.width === 0 || (b.left >= 0 && b.right <= innerWidth && b.top >= 0 && b.bottom <= innerHeight) }; });
          if (!r.ok) over.push(id);
          if (r.c) break;
          await page.keyboard.press("Space"); await page.waitForTimeout(30);
        }
        await page.waitForTimeout(650); await page.keyboard.press("Space"); await page.waitForTimeout(30);
        if (await isOpen(page, "ending")) over.push(`${id} not closed`);
      }
      check(`${n}: 엔딩 10개가 화면 안에서 끝까지 나온다`, over.length === 0, [...new Set(over)].join());
      check(`${n}: 오류 없음`, page.errors.length === 0, page.errors[0] || "");
      await ctx.close();
    }
  }
  await browser.close(); srv.close();
  console.log(failed ? `\n${failed} FAILED` : "\nALL PASSED");
  process.exit(failed ? 1 : 0);
})();
