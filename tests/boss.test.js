// 보스 테스트: 화염 오니와 심연의 선장의 기술, 2페이즈, 강공격 연타로 묶이지 않는지, 피하는 법이 통하는지 확인한다.
// 실행: npm i --no-save playwright && npx playwright install chromium && node tests/boss.test.js
const fs = require("fs");
const http = require("http");
const path = require("path");
const { chromium } = require("playwright");

const WWW = path.join(__dirname, "..", "www");
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css" };
const SHOTS = process.env.SHOTS;
let failed = 0;
const check = (name, ok, info = "") => { if (!ok) failed += 1; console.log(`${ok ? "PASS" : "FAIL"}  ${name}${info === "" ? "" : `  (${info})`}`); };

(async () => {
  const srv = http.createServer((q, r) => {
    const name = decodeURIComponent(q.url.split("?")[0]), file = path.join(WWW, name);
    fs.readFile(file, (e, d) => {
      r.writeHead(e ? 404 : 200, { "Content-Type": TYPES[path.extname(file)] || "application/octet-stream" });
      if (name === "/cloud-config.js") return r.end("");
      // 시계를 직접 돌려 실제 속도와 상관없이 같은 결과가 나오게 한다
      if (name === "/engine.js") return r.end(String(d).replace(/performance\.now\(\)/g, "(window.__vt)").replace(/\}\)\(\);\s*$/, `window.__T = { step, render, startMode, makeActor, performAttack, startGuard, doJump, save, storyFoe, clearMatchTimers,
        get f(){return fighters}, set f(v){fighters=v}, get tele(){return telegraphs}, set tele(v){telegraphs=v}, set phase(v){phase=v} };\n})();`));
      r.end(d);
    });
  });
  await new Promise(r => srv.listen(0, r));
  const browser = await chromium.launch();
  const page = await (await browser.newContext({ viewport: { width: 1280, height: 720 } })).newPage();
  const errors = [];
  page.on("pageerror", e => errors.push(String(e)));
  await page.route(/^https:/, r => r.abort());
  await page.addInitScript(() => {
    window.__vt = 1000; sessionStorage.setItem("skipSplash", "1");
    localStorage.setItem("ArcadeFight2D_Standalone_v1", JSON.stringify({ lang: "ko", introSeen: true, tutorialDone: true, bgmMuted: true, sfxMuted: true, aiDifficulty: "normal" }));
  });
  await page.goto(`http://localhost:${srv.address().port}/index.html`);
  await page.waitForSelector("#loading-screen.hide", { state: "attached" });
  await page.evaluate(() => {
    window.requestAnimationFrame = () => 0;
    window.arena = (key, opts = {}) => {
      __T.startMode("AI"); __T.clearMatchTimers(); __T.phase = "Active"; __T.tele = [];
      __T.f = [__T.makeActor({ name: "1P", isPlayer: true, team: "A", x: opts.px ?? -60, facing: 1, maxHp: 5000 }),
        __T.makeActor({ name: "B", isBoss: true, team: "B", monsterKey: key, x: 60, facing: -1, maxHp: 2000 })];
      if (opts.rage) { __T.f[1].enraged = true; __T.f[1].patIdx = key === "AbyssCaptain" ? 2 : 0; } // 파도(스테이지 기믹)를 건너뛴다
      return __T.f;
    };
    window.tick = () => { window.__vt += 1000 / 60; __T.step(1 / 60); };
    // 원하는 기술의 경고가 뜰 때까지 돌린다
    window.until = (pat, max = 1800) => { const b = __T.f[1]; for (let i = 0; i < max; i++) { tick(); if (b.aiTele > 0 && b.aiPat === pat) return true; } return false; };
    window.during = fn => { const b = __T.f[1]; for (let i = 0; i < 160; i++) { fn && fn(i, b); tick(); if (b.aiTele <= 0 && b.leapT <= 0 && b.lunge <= 0 && !b.swing) break; } };
  });

  for (const [key, first, rage] of [["EnemyBoss", ["Slam", "Charge", "Leap"], ["Slam", "Charge", "Leap", "Flame", "Ult"]], ["AbyssCaptain", ["Slam", "Chain", "Charge"], ["Slam", "Chain", "Charge", "Wave", "Cannon"]]]) {
    const seen = await page.evaluate(([key]) => {
      const out = [new Set(), new Set()], [p, b] = arena(key);
      for (let i = 0; i < 60 * 40; i++) { tick(); if (i === 1200) b.hp = b.maxHp * 0.49; if (b.aiTele > 0) out[i < 1200 ? 0 : 1].add(b.aiPat); if (i > 1300 && i % 300 === 0) b.ult = 100; }
      return { a: [...out[0]].sort(), b: [...out[1]].sort(), rage: b.enraged, hp: p.maxHp - p.hp };
    }, [key]);
    check(`${key}: 1페이즈 기술`, seen.a.join() === [...first].sort().join(), seen.a.join(" "));
    check(`${key}: 체력이 절반 아래면 2페이즈 기술이 더해진다`, seen.rage && seen.b.join() === [...rage].sort().join(), seen.b.join(" "));
    const locked = await page.evaluate(([key]) => {
      const [p, b] = arena(key); let n = 0, was = null;
      for (let i = 0; i < 60 * 12; i++) { p.x = Math.max(-500, b.x - 70); p.facing = 1; p.y = 0; p.stun = 0; if (p.atkCd <= 0) __T.performAttack(p, "heavy"); tick(); if (was && !b.aiPat) n++; was = b.aiPat; }
      return { n, dmg: b.maxHp - b.hp };
    }, [key]);
    check(`${key}: 강공격을 계속 맞아도 기술을 쓴다`, locked.n >= 5 && locked.dmg > 200, `12초에 ${locked.n}번, 받은 데미지 ${locked.dmg}`);
    const parry = await page.evaluate(([key]) => {
      const [p, b] = arena(key); const ok = until("Slam");
      during((i, b) => { if (b.aiTele < 0.05 && !p.guarding) __T.startGuard(p); });
      return { ok, stun: b.stun, lost: p.maxHp - p.hp };
    }, [key]);
    check(`${key}: 내려치기를 패링하면 휘청인다`, parry.ok && parry.stun > 0.5 && parry.lost === 0, JSON.stringify(parry));
  }

  const zone = (key, pat, rage, move) => page.evaluate(([key, pat, rage, move]) => {
    const [p, b] = arena(key, { rage }), ok = until(pat); p.stun = 0; p.vx = 0; p.y = 0; p.vy = 0;
    if (pat === "Chain") p.x = b.x + b.facing * 200;
    const hp = p.hp, z = __T.tele[0], n = __T.tele.length;
    if (move === "out") { const side = z.x > 200 ? -1 : z.x < -200 ? 1 : (p.x >= b.x ? 1 : -1); p.x = z.x + side * (z.w / 2 + 30); } else if (move !== "jump") p.x = z.x;
    during((i, b) => { if (move === "jump" && b.aiTele < 0.15 && p.y === 0) __T.doJump(p); if (move === "guard" && !p.guarding) __T.startGuard(p); });
    return { ok, n, lost: hp - p.hp };
  }, [key, pat, rage, move]);
  for (const [key, pat, rage, n] of [["EnemyBoss", "Leap", false, 1], ["EnemyBoss", "Flame", true, 3], ["AbyssCaptain", "Cannon", true, 3]]) {
    const stay = await zone(key, pat, rage, "stay"), out = await zone(key, pat, rage, "out"), guard = await zone(key, pat, rage, "guard");
    check(`${pat}: 표시 안에 있으면 맞고, 벗어나면 안 맞고, 막으면 덜 아프다`, stay.ok && stay.lost > 10 && out.ok && out.lost === 0 && guard.lost < stay.lost * 0.5, `${stay.lost} / ${out.lost} / ${guard.lost}`);
    check(`${pat}: 경고 표시 수`, stay.n <= n && stay.n >= 1, stay.n);
  }
  const chain = await zone("AbyssCaptain", "Chain", false, "jump");
  check("닻 사슬은 점프로 피한다", chain.ok && chain.lost === 0, chain.lost);

  const ramp = await page.evaluate(() => ["easy", "normal", "hard"].map(d => {
    __T.save.aiDifficulty = d;
    return [0, 11].map(q => { __T.save.story = { q }; return __T.storyFoe({ team: "B", skinId: "Default", maxHp: 100 }).maxHp; });
  }));
  check("스토리 상대는 뒤로 갈수록, 난이도가 높을수록 튼튼하다", ramp.every(r => r[1] > r[0]) && ramp[0][1] < ramp[1][1] && ramp[1][1] < ramp[2][1], JSON.stringify(ramp));
  const other = await page.evaluate(() => { __T.save.aiDifficulty = "easy"; return [{ team: "A", maxHp: 100 }, { team: "B", hidden: true, maxHp: 740 }].map(o => __T.storyFoe(o).maxHp); });
  check("동료의 체력은 그대로이고 쉬움의 일식 마왕도 그대로다", other.join() === "100,740", other.join());

  if (SHOTS) await page.addStyleTag({ content: "#vs-screen, [id^=vs-] { display: none !important }" });
  if (SHOTS) for (const [key, pat, rage] of [["EnemyBoss", "Flame", true], ["EnemyBoss", "Leap", false], ["AbyssCaptain", "Cannon", true]]) {
    await page.evaluate(([key, pat, rage]) => { __T.save.aiDifficulty = "normal"; arena(key, { rage }); until(pat); for (let i = 0; i < 14; i++) tick(); __T.render(); }, [key, pat, rage]);
    await page.screenshot({ path: path.join(SHOTS, `${pat}-1.png`) });
    await page.evaluate(() => { const b = __T.f[1]; for (let i = 0; i < 120 && b.aiTele > 0; i++) tick(); for (let i = 0; i < 8; i++) tick(); __T.render(); });
    await page.screenshot({ path: path.join(SHOTS, `${pat}-2.png`) });
  }
  check("콘솔 오류 없음", errors.length === 0, errors.join(" | "));
  await browser.close(); srv.close();
  console.log(failed ? `\n${failed} FAILED` : "\nALL PASSED");
  process.exit(failed ? 1 : 0);
})();
