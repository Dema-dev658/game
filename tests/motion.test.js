// 동작과 이펙트 테스트: 상황별 그림 칸, 전투 규칙 불변, 온 캐릭터 실행 오류, 이펙트 개수 제한을 확인한다.
// 실행: npm i --no-save playwright && npx playwright install chromium && node tests/motion.test.js
const fs = require("fs");
const path = require("path");
const { pathToFileURL } = require("url");
const { chromium } = require("playwright");

const WWW = path.join(__dirname, "..", "www");
const COMBAT14 = 13.5 / 60, COMBAT30 = 29.5 / 60; // 약 14프레임, 강 30프레임
let failed = 0;
const check = (name, ok, info = "") => { if (!ok) failed += 1; console.log(`${ok ? "PASS" : "FAIL"}  ${name}${info === "" ? "" : `  (${info})`}`); };

(async () => {
  const browser = await chromium.launch();
  const page = await (await browser.newContext({ viewport: { width: 1000, height: 620 } })).newPage();
  await page.addInitScript(() => sessionStorage.setItem("skipSplash", "1"));
  const errors = [];
  page.on("pageerror", e => errors.push(String(e)));
  page.on("console", m => { if (m.text().includes("[GameLoop]")) errors.push(m.text()); });
  await page.addInitScript(() => localStorage.setItem("ArcadeFight2D_Standalone_v1", JSON.stringify({ lang: "ko", tutorialDone: true, introSeen: true, bgmMuted: true, sfxMuted: true })));
  await page.route("https://**", r => r.abort());
  await page.route("**/cloud-config.js", r => r.fulfill({ contentType: "text/javascript", body: "" }));
  await page.route("**/engine.js", route => {
    const src = fs.readFileSync(path.join(WWW, "engine.js"), "utf8"), end = src.lastIndexOf("})();");
    const hook = `window.__T = { noGimmick(){ GIMMICK.reset(); }, get f(){return fighters}, set f(v){fighters=v}, get mode(){return mode}, get phase(){return phase}, set phase(v){phase=v}, make: makeActor, rect: getSpriteRect,
      atk: performAttack, dash: doDash, jump: doJump, guard: startGuard, clear: clearMatchTimers, adv(n){ for (let i = 0; i < n; i++) step(1/60); render(); }, get hitstop(){return hitstop}, calm(){ hitstop = 0; slowMo = 0; } };\n`;
    route.fulfill({ contentType: "text/javascript", body: src.slice(0, end).replace(/requestAnimationFrame\(loop\);/g, "if (!window.__stop) requestAnimationFrame(loop);") + hook + src.slice(end) });
  });
  await page.goto(pathToFileURL(path.join(WWW, "index.html")).href);
  await page.waitForFunction(() => window.__T && __T.mode === "Lobby" && document.getElementById("loading-screen").classList.contains("hide"));
  await page.waitForTimeout(500);
  check("로비에서는 뛰어드는 자세로 멈춰 있지 않음", await page.evaluate(() => MOTION.frame(__T.f[0])?.base.join() !== "0,1"));
  await page.click("#m-play"); await page.click('[data-mode="AI"]');
  await page.waitForFunction(() => __T.mode === "AI" && __T.phase === "Active");
  await page.evaluate(() => { window.__stop = true; Math.random = () => 0.5; });
  await page.waitForTimeout(80);

  const out = await page.evaluate(() => {
    const T = __T, res = {};
    const fresh = (opt, foe = {}) => {
      T.phase = "Active"; T.calm(); T.noGimmick(); // 스테이지 기믹이 측정에 끼어들지 않게 한다
      T.f = [T.make({ isPlayer: true, x: -40, maxHp: 500, ...opt }), T.make({ team: "B", x: 60, facing: -1, maxHp: 500, ...foe })];
      T.f[1].isDummy = false; T.f[1].aiCd = 99;
      for (const a of T.f) a.entryT = 1;
      return T.f;
    };
    // 선딜이 끝나 판정이 나올 때까지 돌린다
    const hit = a => { for (let i = 0; i < 20 && a.swing && !a.swing.live; i++) T.adv(1); };
    const ext = a => { const r = T.rect(a); return r.sw === 320 ? r.sy / 320 * 4 + r.sx / 320 : -1; };
    const E = MOTION.EXT, want = {}, got = {};
    for (const f of GAME_DATA.FIGHTERS) {
      const fist = MOTION.STYLE[f.id].form === "fist", set = (k, w, a) => { want[`${f.id} ${k}`] = w; got[`${f.id} ${k}`] = ext(a); };
      let [a] = fresh({ skinId: f.id });
      T.guard(a); set("가드", E.guard, a);
      [a] = fresh({ skinId: f.id }); a.x = -300; T.dash(a); T.adv(3); set("대시", E.dash, a);
      [a] = fresh({ skinId: f.id }); a.comboStep = 2; a.comboReset = 1e9; T.atk(a, "light"); hit(a); if (fist) set("3타 발차기", E.kick, a);
      [a] = fresh({ skinId: f.id }); T.atk(a, "heavy"); hit(a); set("강공격", E.upper, a);
      [a] = fresh({ skinId: f.id }); a.y = 90; T.atk(a, "light"); hit(a); set("공중 공격", E.air, a);
      [a] = fresh({ skinId: f.id }); a.ult = 100; T.atk(a, "ult"); T.adv(70);
      [a] = fresh({ skinId: f.id }); a.idleT = 5.6; a.state = "Idle"; set("도발", E.taunt, a);
    }
    res.bad = Object.keys(want).filter(k => want[k] !== got[k]).map(k => `${k} ${got[k]}`);
    // 몬스터 4종도 모든 동작을 오류 없이 그린다
    for (const key of Object.keys(GAME_DATA.MONSTERS)) {
      const [, m] = fresh({}, { monsterKey: key, isBoss: key.includes("Boss"), hidden: key === "HiddenBoss" });
      for (const k of ["light", "heavy", "ult"]) { m.ult = 100; m.atkCd = 0; m.stun = 0; T.atk(m, k); T.adv(40); }
      T.atk(T.f[0], "heavy"); T.adv(30);
    }
    // 전투 규칙: 쿨다운, 데미지는 그대로
    let [a, b] = fresh({});
    T.atk(a, "light"); let cd = a.atkCd; hit(a); res.light = [cd, 500 - b.hp];
    [a, b] = fresh({}); T.atk(a, "heavy"); cd = a.atkCd; hit(a); res.heavy = [cd, 500 - b.hp];
    // 등장 연출은 실제 위치를 바꾸지 않는다
    [a, b] = fresh({}); MOTION.enter(a); T.adv(2); res.entry = [a.x, a.y, Math.round(MOTION.entryOffset(a).y)];
    // 벽에 부딪히면 표시만 하고 위치는 끝에 멈춘다
    [a, b] = fresh({}); b.x = 512; b.vx = 700; b.stun = 0.4; T.adv(5); res.wall = [b.x, b.wallT > 0];
    // 띄워진 뒤 착지하면 낙법 자세
    [a, b] = fresh({}); T.atk(a, "heavy"); let up = false, crouch = false;
    for (let i = 0; i < 80; i++) { T.adv(1); up = up || (b.airHurt && b.y > 40); if (up && b.y <= 0 && b.landT > 0) crouch = true; } res.launch = [up, crouch];
    // 이펙트가 끝없이 쌓이지 않는다
    for (let i = 0; i < 400; i++) FX.burst(0, 50, "fire", 10, 300);
    for (let i = 0; i < 60; i++) { FX.hit(0, 80, 1, "fire", { kind: "heavy", crit: true, counter: true }); FX.guard(0, 80, -1); }
    res.max = FX.count(); T.adv(120); res.left = FX.count(); res.dim = FX.dimLeft();
    // 타격 한 번에 나오는 조각 수: 약 8, 강 14 (나머지는 불꽃과 고리)
    FX.clear(); FX.hit(0, 80, 1, "fire", { kind: "light" }); res.light8 = FX.count(); FX.clear(); FX.hit(0, 80, 1, "fire", { kind: "heavy" }); res.heavy14 = FX.count(); FX.clear();
    // K.O. 순간
    [a, b] = fresh({}); b.hp = 3; T.atk(a, "heavy"); hit(a); res.ko = FX.koFlash() > 0; T.adv(20);
    const t0 = performance.now(); fresh({}); for (let i = 0; i < 120; i++) { if (i % 15 === 0) { T.f[0].atkCd = 0; T.atk(T.f[0], "light"); } T.adv(1); } res.ms = (performance.now() - t0) / 120;
    // 픽셀 레이어: 가장자리가 흐려지지 않고, 정수 배율로 커지고, 그린 뒤에는 비워진다
    const cv = document.createElement("canvas"); cv.width = 120; cv.height = 90;
    const g = cv.getContext("2d"), read = () => g.getImageData(0, 0, 120, 90).data;
    PIXEL.begin(120, 90, 60, 45, 1, 3);
    PIXEL.solid.fillStyle = "#FF0000"; PIXEL.solid.beginPath(); PIXEL.solid.arc(0, 0, 30, 0, 7); PIXEL.solid.fill(); PIXEL.flush(g);
    let d = read(), soft = 0, uneven = 0, filled = 0;
    for (let y = 0; y < 90; y++) for (let x = 0; x < 120; x++) { const v = d[(y * 120 + x) * 4 + 3]; if (v) filled += 1; if (v && v !== 255) soft += 1; if (v !== d[((y - y % 3) * 120 + x - x % 3) * 4 + 3]) uneven += 1; }
    g.clearRect(0, 0, 120, 90); PIXEL.flush(g); d = read();
    res.pixel = [soft, uneven, Math.abs(filled - Math.PI * 900) < 250, !d.some(Boolean), g.globalCompositeOperation];
    res.cells = [1, 1.5, 2, 3].map(PIXEL.cellSize).join();
    // 덤블링: 각도가 튀지 않고, 도는 중에는 웅크리며, 내려오기 전에 끝난다. 점프 높이와 시간은 그대로다
    const angle = a => { let r = 0; MOTION.apply({ translate() {}, transform() {}, scale() {}, rotate(v) { r += v; } }, a, 73, false); return r / Math.PI / 2; };
    const tumble = (again, vx = 0) => {
      [a, b] = fresh({}); a.x = -200; b.x = 500; b.isDummy = true; a.vx = vx; T.jump(a);
      let prev = angle(a), total = 0, jump = 0, n = 0, tuck = false, peak = 0;
      while (n < 120) { if (n === again) T.jump(a); T.adv(1); n += 1; if (a.y <= 0) break; peak = Math.max(peak, a.y); tuck = tuck || ext(a) === E.crouch; let d = angle(a) - prev; prev += d; d -= Math.round(d); jump = Math.max(jump, Math.abs(d)); total += d; }
      return { turns: Math.round(total * 10) / 10 + 0, left: Math.abs(total - Math.round(total)), jump, tuck, n, peak: Math.round(peak) };
    };
    res.flip = { one: tumble(-1), two: tumble(16), quick: tumble(4), back: tumble(-1, -300) };
    [a] = fresh({}); T.jump(a); T.adv(12); T.dash(a); T.adv(1); res.flipCut = [a.somersault];
    [a] = fresh({}); T.jump(a); T.adv(12); T.atk(a, "light"); T.adv(1); res.flipCut.push(a.somersault);
    T.clear();
    return res;
  });
  check("파이터 10명의 동작마다 맞는 새 그림이 나옴", out.bad.length === 0, out.bad.join(", "));
  check("약공격 쿨다운과 데미지 그대로", Math.abs(out.light[0] - COMBAT14) < 1e-6 && out.light[1] === 12, out.light.join());
  check("강공격 쿨다운과 데미지 그대로", Math.abs(out.heavy[0] - COMBAT30) < 1e-6 && out.heavy[1] === 20, out.heavy.join());
  check("등장 연출은 실제 위치를 바꾸지 않음", out.entry[0] === -40 && out.entry[1] === 0 && out.entry[2] > 100, out.entry.join());
  check("벽 충돌", out.wall[0] === 520 && out.wall[1], out.wall.join());
  check("공중에 뜬 뒤 낙법으로 착지", out.launch.every(Boolean), out.launch.join());
  const { one, two, quick, back } = out.flip, flips = [one, two, quick, back];
  check("덤블링은 한 바퀴, 이단 점프는 이어서 두 바퀴, 물러나면 뒤로", one.turns === 1 && two.turns === 2 && quick.turns === 1 && back.turns === -1, flips.map(f => f.turns).join());
  check("덤블링 각도가 튀지 않고 착지 전에 끝남", flips.every(f => f.jump < 0.08 && f.left < 0.03 && f.tuck), flips.map(f => f.jump.toFixed(3)).join());
  check("점프 시간과 높이 그대로", one.n === back.n && one.n >= 42 && one.n <= 45 && one.peak > 125 && one.peak < 140, `${one.n}프레임, ${one.peak}`);
  check("대시와 공격은 덤블링을 바로 끝냄", out.flipCut.every(v => v === 0), out.flipCut.join());
  check("이펙트 개수 제한", out.max <= 260 && out.left === 0, `${out.max} → ${out.left}`);
  check("타격 파편 수와 카운터 어둡게 처리의 정리", out.light8 === 10 && out.heavy14 === 16 && out.dim === 0, [out.light8, out.heavy14, out.dim].join());
  check("K.O. 연출", out.ko);
  check("픽셀 레이어의 선명한 가장자리와 정리", out.pixel.join() === "0,0,true,true,source-over", out.pixel.join());
  check("픽셀 배율은 항상 정수 (720p, 1080p, 1440p, 4K)", out.cells === "2,2,3,4", out.cells);
  check("한 프레임이 16ms 안에 끝남", out.ms < 16, `${out.ms.toFixed(1)}ms`);
  check("실행 오류 없음", errors.length === 0, errors.slice(0, 3).join(" | "));
  await browser.close();
  console.log(failed ? `\n${failed}개 실패` : "\n모두 통과");
  process.exit(failed ? 1 : 0);
})();
