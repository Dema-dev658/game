// 잡기 테스트: 가드를 뚫고, 공격과 점프에 지고, 풀 수 있고, 보스에게는 통하지 않는지 실제 키 입력과 60Hz 단계로 확인한다.
// 실행: npm i --no-save playwright && npx playwright install chromium && node tests/throw.test.js
const fs = require("fs");
const path = require("path");
const { pathToFileURL } = require("url");
const { chromium } = require("playwright");

const WWW = path.join(__dirname, "..", "www"), SHOTS = process.env.SHOTS;
let failed = 0;
const check = (name, ok, info = "") => {
  if (!ok) failed += 1;
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}${info === "" ? "" : `  (${info})`}`);
};
const HOOK = `
  window.__T = {
    get mode() { return mode; }, get phase() { return phase; }, get f() { return fighters; }, get step() { return tutStep; }, save, startMode, startLobby, tutorial: startOpeningStoryTutorial, skip: advanceCutscene, get cs() { return csActive; },
    AI: AI_LEVELS, performThrow, run(n) { for (let i = 0; i < n; i++) { step(1 / 60); REPLAY.tick(); } render(); }
  };
  requestAnimationFrame = () => 0;
`;
async function open(browser, save = {}) {
  const page = await (await browser.newContext({ viewport: { width: 1280, height: 760 } })).newPage();
  page.errors = [];
  page.on("pageerror", e => page.errors.push(String(e)));
  page.on("console", m => { if (m.text().includes("[GameLoop]")) page.errors.push(m.text()); });
  await page.addInitScript(save => {
    sessionStorage.setItem("skipSplash", "1");
    localStorage.setItem("ArcadeFight2D_Standalone_v1", JSON.stringify(Object.assign({ lang: "ko", introSeen: true, tutorialDone: true, sfxMuted: true, bgmMuted: true }, save)));
  }, save);
  await page.route("**/cloud-config.js", r => r.fulfill({ contentType: "text/javascript", body: "" }));
  await page.route("https://**", r => r.abort());
  await page.route("**/engine.js", r => {
    const src = fs.readFileSync(path.join(WWW, "engine.js"), "utf8"), end = src.lastIndexOf("})();");
    r.fulfill({ contentType: "text/javascript", body: src.slice(0, end) + HOOK + src.slice(end) });
  });
  await page.goto(pathToFileURL(path.join(WWW, "index.html")).href);
  await page.waitForSelector("#loading-screen.hide", { state: "attached" });
  return page;
}
const begin = (page, mode) => page.evaluate(async mode => {
  __T.startMode(mode);
  for (let i = 0; i < 400 && __T.phase !== "Active"; i++) { await new Promise(r => setTimeout(r, 20)); __T.run(1); }
}, mode);
// 둘을 마주 세운다. 상대 AI는 aiCd를 크게 두어 가만히 있게 한다
const stand = (page, dist = 70, foe = {}) => page.evaluate(([dist, foe]) => {
  const [a, b] = __T.f, base = { comboStep: 0, swing: null, windCue: false, blockLock: 0, y: 0, vx: 0, vy: 0, stun: 0, atkCd: 0, invuln: 0, hp: 100, ult: 0, grabT: 0, holdVic: null, heldBy: null, guarding: false, aiGuard: 0, aiTele: 0, aiReact: false, aiCd: 99, guardStart: 0, lightAt: 0 };
  Math.random = () => 0.5;
  Object.assign(a, base, { x: -40, facing: 1 }); Object.assign(b, base, { x: -40 + dist, facing: -1, skinId: "Default" }, foe);
}, [dist, foe]);
const look = page => page.evaluate(() => __T.f.slice(0, 2).map(f => ({ x: Math.round(f.x), y: Math.round(f.y), hp: f.hp, stun: f.stun, held: !!f.heldBy, hold: !!f.holdVic, facing: f.facing, cd: f.atkCd })));
const run = (page, n) => page.evaluate(n => __T.run(n), n);
const grab = async (page, keys = ["KeyF", "KeyJ"]) => { for (const k of keys) await page.keyboard.down(k); for (const k of keys) await page.keyboard.up(k); };

(async () => {
  const browser = await chromium.launch(), errors = [];
  let page = await open(browser), s;
  await begin(page, "AI");

  await stand(page, 70, { guarding: true, aiGuard: 9 });
  await grab(page); await run(page, 12); s = await look(page);
  check("막고 있는 상대를 잡는다", s[0].hold && s[1].held, JSON.stringify(s));
  if (SHOTS) await page.screenshot({ path: path.join(SHOTS, "hold.png") });
  await run(page, 20); s = await look(page);
  if (SHOTS) await page.screenshot({ path: path.join(SHOTS, "throw.png") });
  check("던지면 데미지가 들어가고 둘 다 풀린다", s[1].hp === 82 && !s[0].hold && !s[1].held, `hp ${s[1].hp}`);
  await run(page, 25); s = await look(page);
  check("앞으로 날아간다", s[1].x > s[0].x + 90, `${s[1].x - s[0].x}`);

  // 패링도 뚫는다
  await stand(page); await page.evaluate(() => Object.assign(__T.f[1], { guarding: true, aiGuard: 9, guardStart: performance.now() / 1000 + 5 }));
  await grab(page); await run(page, 34); s = await look(page);
  check("패링 자세도 잡는다", s[1].hp === 82 && s[0].stun === 0, `hp ${s[1].hp}`);

  await stand(page); await grab(page, ["KeyJ", "KeyF"]); await run(page, 12); s = await look(page);
  check("두 키를 함께 누르면 평타가 한발 먼저 눌려도 잡기가 된다", s[1].hp === 100 && s[1].held, `hp ${s[1].hp}`);
  await run(page, 60); await stand(page); await grab(page, ["KeyJ"]); await run(page, 6); await grab(page, ["KeyF"]); await run(page, 12); s = await look(page);
  check("평타가 맞은 뒤에 누른 가드는 잡기가 되지 않는다", s[1].hp === 88 && !s[1].held, `hp ${s[1].hp}`);
  await stand(page, 70, { guarding: true, aiGuard: 9 }); await grab(page, ["KeyJ", "KeyF"]); await run(page, 14); s = await look(page);
  check("막는 상대에게는 눌린 순서와 상관없이 잡힌다", s[1].held, JSON.stringify(s[1]));
  await run(page, 60);

  // 뒤로 던지기
  await stand(page); await grab(page); await run(page, 12); await page.keyboard.down("KeyA"); await run(page, 30); await page.keyboard.up("KeyA"); s = await look(page);
  check("반대쪽을 누르고 있으면 뒤로 던진다", s[1].hp === 82 && s[1].x < s[0].x, `${s[1].x - s[0].x}`);

  await stand(page, 160); await grab(page); await run(page, 12); s = await look(page);
  check("멀면 빗나가고 빈틈이 생긴다", s[1].hp === 100 && !s[1].held && s[0].cd > 0.3, `cd ${s[0].cd.toFixed(2)}`);
  await stand(page, 70, { y: 90, vy: 300 }); await grab(page); await run(page, 12); s = await look(page);
  check("뛴 상대는 못 잡는다", s[1].hp === 100 && !s[1].held);
  await stand(page, 70, { invuln: 0.3 }); await grab(page); await run(page, 12); s = await look(page);
  check("대시 중인 상대는 못 잡는다", s[1].hp === 100 && !s[1].held);
  await stand(page, 70, { isBoss: true }); await grab(page); await run(page, 12); s = await look(page);
  check("보스는 못 잡는다", s[1].hp === 100 && !s[1].held);
  await page.evaluate(() => { __T.f[1].isBoss = false; });
  await stand(page); await page.keyboard.down("KeyF"); await page.keyboard.down("KeyJ");
  await page.evaluate(() => { Object.assign(__T.f[1], { aiCd: 0, aiTele: 0.01, aiPat: "Light" }); }); await run(page, 12);
  await page.keyboard.up("KeyF"); await page.keyboard.up("KeyJ"); s = await look(page);
  check("잡으려는 순간 맞으면 끊긴다", s[0].hp < 100 && !s[1].held, JSON.stringify(s));

  // AI의 잡기와 풀기
  await stand(page, 54); await page.evaluate(() => { __T.performThrow(__T.f[1]); }); await run(page, 10); s = await look(page);
  const heldMe = s[0].held;
  await grab(page); await run(page, 2); s = await look(page);
  check("잡혔을 때 같은 키로 푼다", heldMe && !s[0].held && s[0].hp === 100, JSON.stringify(s));
  await run(page, 40); s = await look(page);
  check("풀고 나면 다시 움직일 수 있다", s[0].hp === 100 && s[0].stun === 0);
  await stand(page, 54); await page.evaluate(() => { __T.performThrow(__T.f[1]); }); await run(page, 10); await page.keyboard.press("KeyJ"); await run(page, 30); s = await look(page);
  check("평타만 눌러서는 풀리지 않는다", s[0].hp < 100, `hp ${s[0].hp}`);
  await stand(page); await page.evaluate(() => { __T.AI.normal.tech = 1; }); await grab(page); await run(page, 34); s = await look(page);
  check("AI도 잡기를 푼다", s[1].hp === 100 && !s[1].held);
  await stand(page, 54); await page.evaluate(() => { for (const f of __T.f) __T.performThrow(f); }); await run(page, 14); s = await look(page);
  check("동시에 잡으면 둘 다 풀린다", s[0].hp === 100 && s[1].hp === 100 && !s[0].hold && !s[1].hold);

  // 잡힌 채 라운드가 끝나도 묶여 있지 않는다
  await stand(page); await page.evaluate(() => { __T.AI.normal.tech = 0; }); await grab(page); await run(page, 12);
  await page.evaluate(() => { __T.f[0].hp = 0; }); await run(page, 3); s = await look(page);
  check("잡은 쪽이 쓰러지면 바로 놓는다", !s[1].held && !s[0].hold);
  errors.push(...page.errors); await page.close();

  // 한 컴퓨터 2인
  page = await open(browser); await begin(page, "1v1"); await stand(page);
  await grab(page, ["ArrowDown", "Comma"]); await run(page, 12); s = await look(page);
  const two = s[0].held; await grab(page); await run(page, 2); s = await look(page);
  check("2P도 잡고 1P가 푼다", two && !s[0].held && s[0].hp === 100);
  errors.push(...page.errors); await page.close();

  // 튜토리얼 5단계
  for (const lang of ["ko", "en", "ja", "zh"]) {
    page = await open(browser, { lang, tutorialDone: false });
    await page.evaluate(() => { __T.tutorial(true); for (let i = 0; i < 20 && __T.cs; i++) __T.skip(); });
    await run(page, 2);
    await page.keyboard.down("KeyD"); await run(page, 3); await page.keyboard.up("KeyD"); await page.keyboard.press("Space"); await run(page, 60);
    for (let i = 0; i < 3; i++) { await page.evaluate(() => { const [a, b] = __T.f; a.x = b.x - 80; a.facing = 1; }); await page.keyboard.press("KeyJ"); await run(page, 20); }
    await page.keyboard.press("KeyK"); await run(page, 40); await page.waitForTimeout(120); await page.keyboard.press("KeyF"); await run(page, 60);
    const at = await page.evaluate(() => [__T.step, document.getElementById("tut-msg").textContent]);
    if (SHOTS) await page.screenshot({ path: path.join(SHOTS, `tut-${lang}.png`) });
    await page.evaluate(() => { const [a, b] = __T.f; a.x = b.x - 70; a.facing = 1; b.stun = 0; b.y = 0; b.invuln = 0; });
    await grab(page); await run(page, 40);
    check(`튜토리얼 마지막은 잡기다 [${lang}]`, at[0] === 4 && at[1].includes("F") && await page.evaluate(() => __T.step) === 5, JSON.stringify(at));
    errors.push(...page.errors); await page.close();
  }
  check("오류가 없다", errors.length === 0, errors.slice(0, 3).join(" | "));
  await browser.close();
  console.log(failed ? `\n${failed} FAILED` : "\nALL PASSED");
  process.exit(failed ? 1 : 0);
})();
