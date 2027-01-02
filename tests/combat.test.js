// 프레임 데이터와 판정 테스트: 선딜/지속/후딜, 1P와 2P의 공정함, 상쇄, 연타 연결, 헛침, 판정 표시를 확인한다.
// 실행: npm i --no-save playwright && npx playwright install chromium && node tests/combat.test.js
const fs = require("fs");
const path = require("path");
const { pathToFileURL } = require("url");
const { chromium } = require("playwright");

const WWW = path.join(__dirname, "..", "www"), SHOTS = process.env.SHOTS;
let failed = 0;
const check = (name, ok, info = "") => { if (!ok) failed += 1; console.log(`${ok ? "PASS" : "FAIL"}  ${name}${info === "" ? "" : `  (${info})`}`); };
const HOOK = `window.__T = { get f(){return fighters}, set f(v){fighters=v}, shake: shakeOffset, get hitstop(){return hitstop}, save, get mode(){return mode}, set mode(v){mode=v}, get phase(){return phase}, set phase(v){phase=v}, set hs(v){hitstop=v;slowMo=0}, get hs(){return hitstop},
  make: makeActor, atk: performAttack, press: tryAttack, guard: startGuard, jump: doJump, dash: doDash, move: tryMove, clear: clearMatchTimers, start: startMode, render, get wins(){return [p1Wins,p2Wins]}, stops: 0, tick(){ step(1/60); }, step(){ step(1/60); this.stops = Math.ceil(hitstop * 60 - 1e-6); while (hitstop > 0) step(1/60); } };\n`;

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
    // 공격 중에 누른 가드는 후딜이 끝난 뒤 올라가고, 그 전에는 막지 못한다
    { const [a] = fresh(200); __T.atk(a, "heavy"); __T.step(); a.gpGuard = true; a.lightAt = -9; __T.guard(a); const during = a.guarding; for (let i = 0; i < 29; i++) { a.gpGuard = true; __T.step(); } res.guard = [during, a.guarding, !!a.swing]; }
    // 함께 쓰러지면 무승부로 라운드를 다시 한다
    { __T.start("1v1"); __T.clear(); const [a, b] = fresh(70, "1v1"); a.hp = b.hp = 5; __T.atk(a, "light"); __T.atk(b, "light"); for (let i = 0; i < 8; i++) __T.step(); res.draw = [a.hp, b.hp, __T.phase, __T.wins.join()]; __T.clear(); }
    // 캔슬: 맞혔을 때만 약 → 강 → 필살기로 바로 이어진다
    const wait = n => { for (let i = 0; i < n; i++) __T.step(); };
    { const [a, b] = fresh(45); a.ult = 100; __T.press(a, "light"); until(() => b.hp < 500); __T.press(a, "heavy"); const h1 = b.hp, t1 = until(() => b.hp < h1); __T.press(a, "ult"); const h2 = b.hp, t2 = until(() => b.hp < h2); res.cancel = [t1, t2, 500 - h2, h2 - b.hp]; }
    { const [a, b] = fresh(300); __T.press(a, "light"); wait(8); __T.press(a, "heavy"); wait(1); res.whiff = [a.lastAct]; wait(9); res.whiff.push(a.lastAct); }
    { const [a, b] = fresh(45); b.guarding = true; b.guardStart = -9; __T.press(a, "light"); until(() => b.hp < 500); wait(1); __T.press(a, "heavy"); wait(1); res.blocked = a.lastAct; }
    // 헛친 강공격 뒤에는 대시와 점프로 빠져나가지 못한다. 맞힌 뒤에는 된다
    { const [a] = fresh(400); __T.atk(a, "heavy"); wait(12); __T.dash(a); __T.jump(a); const stuck = a.dashTimer <= 0 && a.y === 0; wait(20); __T.dash(a); res.escape = [stuck, a.dashTimer > 0]; }
    { const [a, b] = fresh(); __T.atk(a, "heavy"); until(() => b.hp < 500); __T.dash(a); res.dashCancel = a.dashTimer > 0 && !a.swing && a.atkCd === 0; }
    // 버퍼: 풀리기 8프레임 전까지 누른 점프, 대시, 공격이 나간다
    res.buffer = {};
    for (const k of ["jump", "dash", "light"]) for (const early of [7, 11]) {
      const [a] = fresh(400); a.stun = COMBAT.sec(20); wait(20 - early);
      if (k === "light") __T.press(a, k); else __T.move(a, k);
      wait(early + 2); res.buffer[k + early] = k === "jump" ? a.y > 0 : (k === "dash" ? a.dashTimer > 0 : a.atkCd > 0);
    }
    // 이어 맞힐수록 데미지가 줄고, 상대가 풀리면 처음부터 다시 센다
    { const [a, b] = fresh(45), d = []; for (let i = 0; i < 9; i++) { b.x = a.x + 45; b.vx = 0; b.y = 0; a.comboStep = 0; a.atkCd = 0; a.swing = null; const h = b.hp; __T.atk(a, "light"); until(() => b.hp < h); d.push(h - b.hp, Math.round(b.stun * 60)); }
      wait(60); b.x = a.x + 45; a.comboStep = 0; const h = b.hp; __T.atk(a, "light"); until(() => b.hp < h); res.scale = [d.filter((_, i) => i % 2 === 0).join(), d[1] > d[15], h - b.hp]; }
    // 히트스탑: 종류별로 멈추는 프레임. 막으면 짧고, 카운터면 길다
    const freeze = () => __T.stops;
    res.stop = {};
    for (const k of ["light", "heavy", "ult"]) { const [a, b] = fresh(); a.ult = 100; __T.atk(a, k); until(() => b.hp < 500); res.stop[k] = freeze(); }
    { const [a, b] = fresh(); b.guarding = true; b.guardStart = -9; __T.atk(a, "light"); until(() => b.hp < 500); res.stop.guard = freeze(); res.guardCol = b.flashCol; }
    // 카운터: 헛친 강공격의 빈틈을 때리면 데미지와 경직이 늘고, 맞힌 공격의 후딜을 때린 것은 카운터가 아니다
    { const [a, b] = fresh(200); __T.atk(b, "heavy"); wait(14); b.x = a.x + 70; __T.atk(a, "light"); until(() => b.hp < 500); res.punish = [500 - b.hp, b.flashCol]; res.stop.counter = freeze(); }
    { const [a, b] = fresh(); __T.atk(b, "heavy"); until(() => a.hp < 500); a.stun = 0; a.y = a.vy = 0; a.x = b.x - 70; __T.atk(a, "light"); until(() => b.hp < 500); res.noCounter = 500 - b.hp; }
    // 흔들림은 맞은 방향으로 시작해 잦아들고, 설정을 끄면 없다
    { const [a] = fresh(); __T.atk(a, "heavy"); while (__T.f[1].hp === 500) __T.tick(); const s = []; for (let i = 0; i < 30; i++) { s.push(Math.hypot(...__T.shake())); if (!i) res.shakeDir = __T.shake()[0] > 0 && __T.shake()[1] < 0; __T.tick(); }
      res.shake = [Math.max(...s.slice(0, 5)) > Math.max(...s.slice(8, 30)) * 2, s[29] === 0]; }
    { __T.save.screenShake = false; const [a] = fresh(); __T.atk(a, "heavy"); until(() => __T.f[1].hp < 500); res.shakeOff = Math.hypot(...__T.shake()); __T.save.screenShake = true; }
    // 콤보 정보: 데미지 합계와 보정 비율
    { const [a, b] = fresh(45); a.ult = 100; for (let i = 0; i < 140; i++) __T.step(); __T.press(a, "light"); until(() => b.hp < 500); __T.press(a, "heavy"); const h = b.hp; until(() => b.hp < h); __T.press(a, "ult"); const h2 = b.hp; until(() => b.hp < h2); wait(40);
      const e = document.getElementById("combo-info"); res.info = [e.textContent, 500 - b.hp, e.classList.contains("scaled")]; }
    // 큰 상대는 피격 박스도 크다
    res.big = COMBAT.hurtbox({ x: 0, y: 0, scale: 1.5 })[1] > COMBAT.hurtbox({ x: 0, y: 0, scale: 1 })[1];
    res.want = { light: [M.light1.startup, COMBAT.advantage(M.light1)], heavy: [M.heavy.startup, COMBAT.advantage(M.heavy)], ult: [M.ult.startup] };
    return res;
  });
  for (const k of ["light", "heavy", "ult"]) check(`${k}: 표의 선딜대로 나오고 1P와 2P가 같다`, out.first[k + 0] === out.want[k][0] && out.first[k + 1] === out.want[k][0], `${out.first[k + 0]}, ${out.first[k + 1]}`);
  for (const k of ["light", "heavy"]) check(`${k}: 맞혔을 때 이득이 표의 계산과 같다`, out.gain[k + 0] === out.want[k][1] && out.gain[k + 1] === out.want[k][1], `${out.gain[k + 0]}, ${out.gain[k + 1]}`);
  check("동시에 때리면 둘 다 맞는다", out.trade.join() === "12,12", out.trade.join());
  check("강공격 선딜은 약공격에 끊기고 카운터가 된다", out.stuff.join() === "14,0,false", out.stuff.join());
  check("연타가 끝까지 이어지고 1P와 2P의 결과가 같다", out.chain[0].join() === "0,43" && out.chain[1].join() === "0,43", out.chain.join(" / "));
  check("지속 중에 들어온 상대는 한 번만 맞는다", out.meaty.join() === "true,20,20", out.meaty.join());
  check("지속이 끝나면 맞지 않는다", out.late === 0);
  check("약공격을 막으면 9프레임 굳는다", out.block.join() === "3,3,true,9" || out.block.join() === "3,3,true,8", out.block.join());
  check("공격 중에 누른 가드는 후딜이 끝나면 올라간다", out.guard.join() === "false,true,false", out.guard.join());
  check("함께 쓰러지면 무승부", out.draw.join("|") === "0|0|Over|0,0", out.draw.join("|"));
  check("약 → 강 → 필살기가 바로 이어지고 데미지가 보정된다", out.cancel[0] > 0 && out.cancel[0] <= 9 && out.cancel[1] > 0 && out.cancel[1] <= 7 && out.cancel[2] === 32 && out.cancel[3] === 34, out.cancel.join());
  check("헛치면 캔슬되지 않고 후딜이 끝난 뒤 나간다", out.whiff.join() === "light,heavy", out.whiff.join());
  check("막히면 캔슬되지 않는다", out.blocked === "light", out.blocked);
  check("헛친 강공격은 대시와 점프로 빠져나가지 못한다", out.escape.join() === "true,true", out.escape.join());
  check("맞힌 강공격은 대시로 이을 수 있다", out.dashCancel);
  check("버퍼: 7프레임 전은 나가고 11프레임 전은 안 나간다", ["jump", "dash", "light"].every(k => out.buffer[k + 7] && !out.buffer[k + 11]), JSON.stringify(out.buffer));
  check("콤보 보정과 초기화", out.scale[0] === "12,12,11,10,8,7,6,6,6" && out.scale[1] && out.scale[2] === 12, out.scale.join(" / "));
  check("히트스탑이 세기대로 다르다", JSON.stringify(out.stop) === JSON.stringify({ light: 5, heavy: 9, ult: out.stop.ult, guard: 4, counter: 8 }) && out.stop.ult >= 4, JSON.stringify(out.stop));
  check("막으면 파란색으로 번쩍인다", out.guardCol === 1);
  check("헛친 빈틈을 때리면 카운터", out.punish.join() === "14,2", out.punish.join());
  check("맞힌 공격의 후딜은 카운터가 아니다", out.noCounter === 12, out.noCounter);
  check("흔들림은 맞은 방향으로 시작해 잦아든다", out.shakeDir && out.shake.join() === "true,true", `${out.shakeDir},${out.shake.join()}`);
  check("흔들림 설정을 끄면 흔들리지 않는다", out.shakeOff === 0);
  check("콤보 데미지 합계와 보정 비율이 나온다", out.info[0].includes(`데미지 ${out.info[1]}`) && out.info[0].includes("보정 90%") && out.info[2], out.info.join(" | "));
  check("큰 상대는 피격 박스도 크다", out.big);
  check("오류가 없다", errors.length === 0, errors.slice(0, 3).join(" | "));
  await browser.close();
  console.log(failed ? `\n${failed}개 실패` : "\n모두 통과");
  process.exit(failed ? 1 : 0);
})();
