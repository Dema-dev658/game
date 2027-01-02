// 프레임 데이터와 판정 테스트: 선딜/지속/후딜, 1P와 2P의 공정함, 상쇄, 연타 연결, 헛침, 판정 표시를 확인한다.
// 실행: npm i --no-save playwright && npx playwright install chromium && node tests/combat.test.js
const fs = require("fs");
const path = require("path");
const { pathToFileURL } = require("url");
const { chromium } = require("playwright");

const WWW = path.join(__dirname, "..", "www"), SHOTS = process.env.SHOTS;
let failed = 0;
const check = (name, ok, info = "") => { if (!ok) failed += 1; console.log(`${ok ? "PASS" : "FAIL"}  ${name}${info === "" ? "" : `  (${info})`}`); };
const HOOK = `window.__T = { get f(){return fighters}, set f(v){fighters=v}, get mode(){return mode}, set mode(v){mode=v}, get phase(){return phase}, set phase(v){phase=v}, set hs(v){hitstop=v}, get hs(){return hitstop},
  make: makeActor, atk: performAttack, press: tryAttack, guard: startGuard, jump: doJump, dash: doDash, clear: clearMatchTimers, start: startMode, render, get wins(){return [p1Wins,p2Wins]}, step(){ do { step(1/60); } while (hitstop > 0); } };\n`;

(async () => {
  const browser = await chromium.launch(), errors = [];
  const page = await (await browser.newContext({ viewport: { width: 1280, height: 760 } })).newPage();
  page.on("pageerror", e => errors.push(String(e)));
  await page.addInitScript(() => { sessionStorage.setItem("skipSplash", "1"); localStorage.setItem("ArcadeFight2D_Standalone_v1", JSON.stringify({ lang: "ko", tutorialDone: true, introSeen: true, bgmMuted: true, sfxMuted: true })); });
  await page.route("https://**", r => r.abort());
  await page.route("**/cloud-config.js", r => r.fulfill({ contentType: "text/javascript", body: "" }));
  await page.route("**/engine.js", r => {
    const src = fs.readFileSync(path.join(WWW, "engine.js"), "utf8"), end = src.lastIndexOf("})();");
    r.fulfill({ contentType: "text/javascript", body: src.slice(0, end).replace(/requestAnimationFrame\(loop\);/g, "if (!window.__stop) requestAnimationFrame(loop);") + HOOK + src.slice(end) });
  });
  await page.goto(pathToFileURL(path.join(WWW, "index.html")).href);
  await page.waitForSelector("#loading-screen.hide", { state: "attached" });

  // 판정 표시: 혼자 연습에서 F7로 켠다
  await page.evaluate(() => document.getElementById("m-dummy").click());
  await page.keyboard.press("F7"); await page.waitForTimeout(150);
  check("연습장에서 F7로 판정 표시를 켠다", await page.evaluate(() => JSON.parse(localStorage.getItem("ArcadeFight2D_Standalone_v1")).showBoxes === true));
  await page.evaluate(() => { window.__stop = true; }); await page.waitForTimeout(80);
  const shot = async name => { if (SHOTS) await page.screenshot({ path: path.join(SHOTS, `${name}.png`) }); };
  const pose = n => page.evaluate(n => { const [a, b] = __T.f; a.x = b.x - 80; a.facing = 1; a.atkCd = 0; a.swing = null; __T.hs = 0; __T.atk(a, "heavy"); for (let i = 0; i < n; i++) __T.step(); __T.render(); }, n);
  await pose(4); await shot("boxes-startup"); await pose(8); await shot("boxes-active");

  const out = await page.evaluate(() => {
    Math.random = () => 0.5;
    const M = COMBAT.MOVES, res = {};
    // 스테이지 기믹이 끼어들지 않게 콤보 도전 모드로 둔다
    const fresh = (d = 70, mode = "Combo") => {
      __T.mode = mode; __T.phase = "Active"; __T.hs = 0;
      __T.f = [__T.make({ isPlayer: true, team: "A", x: 0, facing: 1, maxHp: 500 }), __T.make({ isP2Local: true, team: "B", x: d, facing: -1, maxHp: 500 })];
      return __T.f;
    };
    const until = (fn, max = 120) => { for (let i = 1; i <= max; i++) { __T.step(); if (fn()) return i; } return -1; };
    // 선딜: startup + 1번째 틱에 맞는다
    res.first = {}; res.gain = {};
    for (const k of ["light", "heavy", "ult"]) for (const who of [0, 1]) {
      const f = fresh(), a = f[who], v = f[1 - who]; a.ult = 100; __T.atk(a, k);
      res.first[k + who] = until(() => v.hp < 500) - 1;
      const act = [-1, -1];
      for (let i = 1; i < 90; i++) { __T.step(); if (act[0] < 0 && a.atkCd <= 0) act[0] = i; if (act[1] < 0 && v.stun <= 0) act[1] = i; }
      res.gain[k + who] = act[1] - act[0];
    }
    // 동시에 누르면 둘 다 맞는다
    { const [a, b] = fresh(); __T.atk(a, "light"); __T.atk(b, "light"); for (let i = 0; i < 6; i++) __T.step(); res.trade = [500 - a.hp, 500 - b.hp]; }
    // 강공격 선딜 중에 약공격을 맞으면 끊긴다
    { const [a, b] = fresh(); __T.atk(a, "heavy"); __T.step(); __T.step(); __T.atk(b, "light"); for (let i = 0; i < 20; i++) __T.step(); res.stuff = [500 - a.hp, 500 - b.hp, !!a.swing]; }
    // 먼저 맞힌 쪽이 연타하면 상대가 연타해도 이어진다. 1P와 2P의 결과가 같다
    res.chain = [0, 1].map(who => {
      const f = fresh(45), a = f[who], v = f[1 - who]; __T.press(a, "light"); until(() => v.hp < 500);
      for (let i = 0; i < 34; i++) { __T.press(a, "light"); __T.press(v, "light"); __T.step(); }
      return [500 - a.hp, 500 - v.hp];
    });
    // 지속 프레임 동안 걸어 들어온 상대도 맞고, 한 번만 맞는다
    { const [a, b] = fresh(150); __T.atk(a, "heavy"); for (let i = 0; i < 9; i++) __T.step(); const miss = b.hp === 500; b.x = a.x + 90; __T.step(); const hp = b.hp; for (let i = 0; i < 8; i++) __T.step(); res.meaty = [miss, 500 - hp, 500 - b.hp]; }
    // 지속이 끝난 뒤에는 맞지 않는다
    { const [a, b] = fresh(200); __T.atk(a, "light"); for (let i = 0; i < 7; i++) __T.step(); b.x = a.x + 60; for (let i = 0; i < 5; i++) __T.step(); res.late = 500 - b.hp; }
    // 막으면 잠깐 굳어서 바로 때리지 못한다
    { const [a, b] = fresh(); b.guarding = true; b.guardStart = -9; __T.atk(a, "light"); const at = until(() => b.hp < 500); b.guarding = false; __T.atk(b, "light"); const locked = !b.swing; const free = until(() => b.blockLock <= 0); res.block = [at - 1, 500 - b.hp, locked, free]; }
    // 공격 중에 누른 가드는 판정이 끝난 뒤 올라가고, 판정이 살아 있는 동안에는 막지 못한다
    { const [a] = fresh(200); __T.atk(a, "heavy"); __T.step(); a.gpGuard = true; a.lightAt = -9; __T.guard(a); const during = a.guarding; for (let i = 0; i < 14; i++) { a.gpGuard = true; __T.step(); } res.guard = [during, a.guarding, !!a.swing]; }
    // 함께 쓰러지면 무승부로 라운드를 다시 한다
    { __T.start("1v1"); __T.clear(); const [a, b] = fresh(70, "1v1"); a.hp = b.hp = 5; __T.atk(a, "light"); __T.atk(b, "light"); for (let i = 0; i < 8; i++) __T.step(); res.draw = [a.hp, b.hp, __T.phase, __T.wins.join()]; __T.clear(); }
    // 큰 상대는 피격 박스도 크다
    res.big = COMBAT.hurtbox({ x: 0, y: 0, scale: 1.5 })[1] > COMBAT.hurtbox({ x: 0, y: 0, scale: 1 })[1];
    res.want = { light: [M.light1.startup, COMBAT.advantage(M.light1)], heavy: [M.heavy.startup, COMBAT.advantage(M.heavy)], ult: [M.ult.startup] };
    return res;
  });
  for (const k of ["light", "heavy", "ult"]) check(`${k}: 표의 선딜대로 나오고 1P와 2P가 같다`, out.first[k + 0] === out.want[k][0] && out.first[k + 1] === out.want[k][0], `${out.first[k + 0]}, ${out.first[k + 1]}`);
  for (const k of ["light", "heavy"]) check(`${k}: 맞혔을 때 이득이 표의 계산과 같다`, out.gain[k + 0] === out.want[k][1] && out.gain[k + 1] === out.want[k][1], `${out.gain[k + 0]}, ${out.gain[k + 1]}`);
  check("동시에 때리면 둘 다 맞는다", out.trade.join() === "12,12", out.trade.join());
  check("강공격 선딜은 약공격에 끊긴다", out.stuff.join() === "12,0,false", out.stuff.join());
  check("연타가 끝까지 이어지고 1P와 2P의 결과가 같다", out.chain[0].join() === "0,45" && out.chain[1].join() === "0,45", out.chain.join(" / "));
  check("지속 중에 들어온 상대는 한 번만 맞는다", out.meaty.join() === "true,20,20", out.meaty.join());
  check("지속이 끝나면 맞지 않는다", out.late === 0);
  check("약공격을 막으면 9프레임 굳는다", out.block.join() === "3,3,true,9" || out.block.join() === "3,3,true,8", out.block.join());
  check("공격 중에 누른 가드는 판정이 끝난 뒤 올라간다", out.guard.join() === "false,true,false", out.guard.join());
  check("함께 쓰러지면 무승부", out.draw.join("|") === "0|0|Over|0,0", out.draw.join("|"));
  check("큰 상대는 피격 박스도 크다", out.big);
  check("오류가 없다", errors.length === 0, errors.slice(0, 3).join(" | "));
  await browser.close();
  console.log(failed ? `\n${failed}개 실패` : "\n모두 통과");
  process.exit(failed ? 1 : 0);
})();
