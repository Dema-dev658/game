// 첫 실행 테스트: 오프닝 컷신 → 튜토리얼 → 로그인 순서와, 서버가 안 될 때도 게임에 들어가지는지 확인한다.
// 실행: npm i --no-save playwright && npx playwright install chromium && node tests/first-run.test.js
const fs = require("fs");
const http = require("http");
const path = require("path");
const { chromium } = require("playwright");

const WWW = path.join(__dirname, "..", "www");
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css" };
const KEY = "ArcadeFight2D_Standalone_v1";
let failed = 0;
const check = (name, ok, info = "") => {
  if (!ok) failed += 1;
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}${info === "" ? "" : `  (${info})`}`);
};

// server.mode: ok | down(연결 안 됨) | auth500 | store403
function fakeFirebase(server) {
  const b64 = o => Buffer.from(JSON.stringify(o)).toString("base64url");
  return async route => {
    const url = route.request().url(), json = (status, body) => route.fulfill({ status, contentType: "application/json", headers: { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "*" }, body: JSON.stringify(body) });
    if (route.request().method() === "OPTIONS") return route.fulfill({ status: 204, headers: { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "*", "Access-Control-Allow-Methods": "*" } });
    if (url.includes("api.github.com") || server.mode === "down") return route.abort();
    if (url.includes("firestore")) {
      if (server.mode === "store403") return json(403, { error: { status: "PERMISSION_DENIED" } });
      if (url.endsWith(":commit")) { server.doc = JSON.parse(route.request().postData()).writes[0].update.fields; return json(200, { writeResults: [{ updateTime: "2026-01-01T00:00:00Z" }] }); }
      return server.doc ? json(200, { fields: server.doc, updateTime: "2026-01-01T00:00:00Z" }) : json(404, {});
    }
    if (server.mode === "auth500") return json(503, { error: { message: "UNAVAILABLE" } });
    if (url.includes("securetoken")) return json(200, { id_token: "x.e30.x", refresh_token: "r", expires_in: "3600" });
    const body = JSON.parse(route.request().postData() || "{}");
    server.email = body.email;
    if (url.includes("signInWithPassword") && body.password !== "password1") return json(400, { error: { message: "INVALID_LOGIN_CREDENTIALS" } });
    return json(200, { localId: "u1", email: body.email, idToken: `x.${b64({ name: "Tester" })}.x`, refreshToken: "r", expiresIn: "3600" });
  };
}
async function open(browser, url, { save, mode = "ok", size } = {}) {
  const server = { mode };
  const ctx = await browser.newContext({ viewport: size || { width: 1100, height: 680 } });
  await ctx.route(/^https:/, fakeFirebase(server));
  if (save) await ctx.addInitScript(([k, v]) => { if (!localStorage.getItem(k)) localStorage.setItem(k, v); }, [KEY, JSON.stringify(save)]);
  const page = await ctx.newPage();
  await page.addInitScript(() => sessionStorage.setItem("skipSplash", "1"));
  page.errors = [];
  page.on("pageerror", e => page.errors.push(String(e)));
  await page.goto(url);
  await page.waitForSelector("#loading-screen.hide", { state: "attached" });
  return { page, server, ctx };
}
const isOpen = (page, id) => page.evaluate(i => document.getElementById(i).classList.contains("open"), id);
const stored = page => page.evaluate(k => JSON.parse(localStorage.getItem(k) || "{}"), KEY);
async function signUp(page) {
  const f = page.locator("#acc-body input");
  await f.nth(0).fill("테스터"); await f.nth(1).fill("a@example.com"); await f.nth(2).fill("password1"); await f.nth(3).fill("password1");
  await page.click("#acc-body button[type=submit]");
}
const DONE = { lang: "ko", introSeen: true, tutorialDone: true, bgmMuted: true, sfxMuted: true };

(async () => {
  const http1 = http.createServer((q, r) => {
    const file = path.join(WWW, decodeURIComponent(q.url.split("?")[0]));
    fs.readFile(file, (e, d) => { r.writeHead(e ? 404 : 200, { "Content-Type": TYPES[path.extname(file)] || "application/octet-stream" }); r.end(d); });
  });
  await new Promise(r => http1.listen(0, r));
  const url = `http://localhost:${http1.address().port}/index.html`;
  const browser = await chromium.launch();

  { // 새 사용자의 전체 흐름
    const { page, ctx, server } = await open(browser, url, { save: { lang: "ko", bgmMuted: true, sfxMuted: true } });
    check("첫 실행: 언어 선택이 가장 먼저 나온다", await page.isVisible("#op-lang") && !await page.isVisible("#op-box") && !await page.isVisible("#op-skip"));
    check("저장된 언어가 미리 골라져 있다", (await page.textContent("#op-lang .active")) === "한국어");
    await page.keyboard.press("ArrowDown");
    check("방향키로 옮기면 안내도 그 언어로 바뀐다", (await page.textContent("#op-lang-title")) === "Choose your language");
    await page.keyboard.press("Enter"); await page.waitForTimeout(400);
    check("고른 언어로 컷신이 시작된다", /^[ -~]+$/.test(await page.textContent("#op-text")) && (await stored(page)).lang === "en", await page.textContent("#op-text"));
    await page.reload(); await page.waitForSelector("#loading-screen.hide", { state: "attached" });
    check("컷신을 다 보기 전에 껐다 켜면 고른 언어로 다시 묻는다", (await page.textContent("#op-lang .active")) === "English");
    await page.click('#op-lang [data-lang="ko"]');
    check("언어를 고르면 오프닝이 나온다", await isOpen(page, "opening") && !await isOpen(page, "acc-overlay") && !await isOpen(page, "tutorial-box"));
    const scenes = [];
    for (let i = 0; i < 400 && await isOpen(page, "opening"); i++) {
      const s = await page.evaluate(() => window.OPENING.scene());
      if (scenes.at(-1) !== s) scenes.push(s);
      await page.keyboard.press("Space"); await page.waitForTimeout(40);
    }
    check("장면이 순서대로 이어진다", scenes.join() === "street,alarm,war,crack,fall,black,wake,village", scenes.join());
    check("컷신이 끝나면 튜토리얼이 바로 시작된다", await isOpen(page, "tutorial-box") && !await isOpen(page, "cutscene-overlay"));
    check("튜토리얼 중에는 로그인 창이 없다", !await isOpen(page, "acc-overlay"));
    await page.click("#tut-skip");
    check("튜토리얼 뒤에 로그인이 나온다", await isOpen(page, "acc-overlay"));
    check("닫기 버튼과 우회 버튼이 없다", !await page.isVisible("#acc-close") && !await page.isVisible("#acc-bypass button"));
    await page.keyboard.press("Escape");
    await page.locator("#acc-body input").first().focus(); await page.keyboard.press("Escape");
    check("Esc로 닫히지 않는다", await isOpen(page, "acc-overlay"));
    await page.evaluate(() => document.activeElement.blur()); await page.keyboard.press("b");
    check("로그인 창 뒤에서 상점이 열리지 않는다", !await isOpen(page, "shop-overlay"));
    await page.click(".acc-tabs button:first-child");
    await page.locator("#acc-body input").nth(0).fill("a@example.com"); await page.locator("#acc-body input").nth(1).fill("wrong-pass");
    await page.click("#acc-body button[type=submit]");
    await page.waitForFunction(() => document.querySelector(".acc-msg").textContent);
    check("비밀번호가 틀려도 우회 버튼은 안 나온다", !await page.isVisible("#acc-bypass button"));
    await page.click(".acc-tabs button:last-child"); await signUp(page);
    await page.waitForFunction(() => !document.getElementById("acc-overlay").classList.contains("open"));
    check("가입하면 바로 로비로 들어간다", await page.isVisible("#m-play") && (await page.textContent("#lbl-account")) === "테스터");
    server.mode = "down"; await page.reload(); await page.waitForSelector("#loading-screen.hide", { state: "attached" });
    check("다시 켜면 오프라인이어도 바로 로비", !await isOpen(page, "acc-overlay") && !await isOpen(page, "opening") && await page.isVisible("#m-play"));
    server.mode = "ok";
    await page.click("#m-account"); await page.waitForTimeout(100);
    await page.locator("#acc-body > button").nth(1).click();
    await page.waitForSelector("#acc-overlay.gate");
    check("로그아웃하면 다시 로그인을 요구한다", await isOpen(page, "acc-overlay") && (await stored(page)).introSeen === true);
    check("페이지 오류 없음", page.errors.length === 0, page.errors[0] || "");
    await ctx.close();
  }
  for (const mode of ["down", "auth500"]) { // 서버 장애
    const { page, ctx } = await open(browser, url, { save: DONE, mode });
    check(`[${mode}] 기존 사용자도 로그인이 먼저 나온다`, await isOpen(page, "acc-overlay"));
    await signUp(page); await page.waitForSelector("#acc-bypass button");
    await page.click("#acc-bypass button");
    check(`[${mode}] 로그인 없이 로비로 들어간다`, !await isOpen(page, "acc-overlay") && await page.isVisible("#m-play"));
    await page.reload(); await page.waitForSelector("#loading-screen.hide", { state: "attached" });
    check(`[${mode}] 다음 실행 때 다시 묻는다`, await isOpen(page, "acc-overlay"));
    await ctx.close();
  }
  { // 스토어 심사용 아이디는 실제 계정의 이메일로 바꿔 보내고, 비밀번호는 똑같이 확인한다
    const { page, ctx, server } = await open(browser, url, { save: DONE });
    await page.click(".acc-tabs button:first-child");
    const f = page.locator("#acc-body input");
    await f.nth(0).fill("test.@2dgames"); await f.nth(1).fill("wrong-pass");
    await page.click("#acc-body button[type=submit]");
    await page.waitForFunction(() => document.querySelector(".acc-msg").textContent);
    check("[심사용] 비밀번호가 틀리면 못 들어간다", await isOpen(page, "acc-overlay") && /^[^@]+@[^@]+\.com$/.test(server.email), server.email);
    await f.nth(1).fill("password1");
    await page.click("#acc-body button[type=submit]");
    await page.waitForFunction(() => !document.getElementById("acc-overlay").classList.contains("open"), null, { timeout: 5000 }).catch(() => {});
    check("[심사용] 비밀번호가 맞으면 로비로 들어간다", !await isOpen(page, "acc-overlay"));
    await ctx.close();
  }
  { // 저장 서버만 안 될 때도 가입은 끝난다
    const { page, ctx } = await open(browser, url, { save: DONE, mode: "store403" });
    await signUp(page);
    await page.waitForFunction(() => !document.getElementById("acc-overlay").classList.contains("open"), null, { timeout: 5000 }).catch(() => {});
    check("[store403] 가입하고 로비로 들어간다", !await isOpen(page, "acc-overlay"));
    await ctx.close();
  }
  { // 인터넷이 꺼진 첫 실행
    const { page, ctx } = await open(browser, url, { save: DONE });
    await ctx.setOffline(true);
    await page.waitForSelector("#acc-bypass button", { timeout: 3000 }).catch(() => {});
    check("[offline] 우회 버튼이 바로 나온다", await page.isVisible("#acc-bypass button"));
    await ctx.close();
  }
  for (const [n, size] of [["세로 휴대폰", { width: 360, height: 640 }], ["가로 휴대폰", { width: 740, height: 360 }]]) {
    const { page, ctx } = await open(browser, url, { save: DONE, size });
    const ok = await page.evaluate(() => { const m = document.getElementById("acc-modal"), r = m.getBoundingClientRect(); return r.left >= 0 && r.right <= innerWidth && r.top >= 0 && r.bottom <= innerHeight; });
    check(`${n}: 로그인 창이 화면 안에 들어온다`, ok);
    await page.evaluate(() => { document.getElementById("game-wrap").scrollTop = 80; });
    await page.waitForTimeout(100);
    check(`${n}: 화면이 밀리지 않는다`, await page.evaluate(() => document.getElementById("game-wrap").scrollTop === 0));
    await ctx.close();
  }
  { // 계정 기능을 끈 빌드와 다시 보기
    const { page, ctx } = await open(browser, url, { save: DONE });
    await page.route("**/cloud-config.js", r => r.fulfill({ contentType: "text/javascript", body: "" }));
    await page.reload(); await page.waitForSelector("#loading-screen.hide", { state: "attached" });
    check("계정 기능이 꺼진 빌드는 바로 로비", !await page.$("#acc-overlay") && await page.isVisible("#m-play"));
    await page.click("#btn-settings"); await page.click("#set-opening");
    check("설정에서 오프닝을 다시 볼 수 있다", await isOpen(page, "opening"));
    await page.click("#op-skip");
    check("건너뛰면 로비로 돌아온다", !await isOpen(page, "opening") && await page.isVisible("#m-play"));
    check("페이지 오류 없음", page.errors.length === 0, page.errors[0] || "");
    await ctx.close();
  }
  await browser.close(); http1.close();
  console.log(failed ? `\n${failed} FAILED` : "\nALL PASSED");
  process.exit(failed ? 1 : 0);
})();
