// 승리 아웃트로 테스트: 결과 데이터, 시간표, 건너뛰기, 단추, 여러 모드와 화면 크기를 확인한다.
// 실행: npm i --no-save playwright && npx playwright install chromium && node tests/outro.test.js
const fs = require("fs");
const path = require("path");
const { pathToFileURL } = require("url");
const { chromium } = require("playwright");

const WWW = path.join(__dirname, "..", "www");
const SHOTS = process.env.SHOTS;
let failed = 0;
const check = (name, ok, info = "") => { if (!ok) failed += 1; console.log(`${ok ? "PASS" : "FAIL"}  ${name}${info === "" ? "" : `  (${info})`}`); };

async function open(browser, viewport, save = {}) {
  const page = await (await browser.newContext({ viewport })).newPage();
  page.errors = [];
  page.on("pageerror", e => page.errors.push(String(e)));
  page.on("console", m => { if (m.text().includes("[GameLoop]")) page.errors.push(m.text()); });
  await page.addInitScript(s => { sessionStorage.setItem("skipSplash", "1"); localStorage.setItem("ArcadeFight2D_Standalone_v1", JSON.stringify({ lang: "ko", tutorialDone: true, introSeen: true, bgmMuted: true, sfxMuted: true, ...s })); }, save);
  await page.route("https://**", r => r.abort());
  await page.route("**/cloud-config.js", r => r.fulfill({ contentType: "text/javascript", body: "" }));
  await page.route("**/engine.js", r => {
    const src = fs.readFileSync(path.join(WWW, "engine.js"), "utf8"), end = src.lastIndexOf("})();");
    const hook = `GIMMICK.step = () => {}; window.__T = { get mode(){return mode}, get phase(){return phase}, set phase(v){phase=v}, get f(){return fighters}, get wins(){return [p1Wins,p2Wins]}, set wins(v){[p1Wins,p2Wins]=v}, set wave(v){waveNum=v}, save, startMode, startLobby,
      hit: (a, v, dmg, kind = "light", crit = false, guard = false, parry = false) => { v.guarding = guard; resolveHit(a, v, { kind, dmg, kbX: 0, kbY: 0, hitSt: 0, sh: 0, vfxCol: "#fff", roll: { guard, parry, crit } }); v.guarding = false; } };\n`;
    r.fulfill({ contentType: "text/javascript", body: src.slice(0, end) + hook + src.slice(end) });
  });
  await page.goto(pathToFileURL(path.join(WWW, "index.html")).href);
  await page.waitForFunction(() => window.__T && __T.mode === "Lobby" && document.getElementById("loading-screen").classList.contains("hide"));
  return page;
}
const ready = p => p.waitForFunction(() => __T.phase === "Active" && !OUTRO.isOpen());
const shown = p => p.waitForFunction(() => OUTRO.isOpen(), null, { timeout: 20000 });
const card = (p, i) => p.evaluate(n => { const c = document.querySelectorAll(".ot-card")[n]; return c && { mvp: c.classList.contains("mvp"), name: c.querySelector(".ot-name").textContent, n: [...c.querySelectorAll(".ot-cells b, .ot-bar b")].map(b => +b.textContent) }; }, i);
const jump = async (p, t) => { await p.evaluate(v => { OUTRO.time = v; }, t); await p.waitForTimeout(120); };

// 1:1: 기록이 맞는지, 시간표대로 나오는지, 저절로 로비로 가는지
async function versus(browser) {
  const p = await open(browser, { width: 1280, height: 720 });
  await p.evaluate(() => __T.startMode("AI")); await ready(p);
  const coins = await p.evaluate(() => __T.save.coins);
  await p.evaluate(() => {
    const [a, b] = __T.f; b.aiCd = 99; b.maxHp = b.hp = 100;
    __T.hit(b, a, 12); __T.hit(a, b, 20); __T.hit(a, b, 20, "heavy"); __T.hit(b, a, 16, "light", false, true); __T.hit(b, a, 9, "light", false, true, true);
    __T.wins = [1, 1]; __T.hit(a, b, 60, "ult");
  });
  await shown(p);
  const t0 = await p.evaluate(() => OUTRO.time);
  check("K.O. 뒤에 아웃트로가 시작된다", t0 < 1, t0.toFixed(2));
  check("건너뛰기가 보이고 단추와 카드는 아직 없다", await p.isVisible(".ot-skip") && !await p.isVisible(".ot-btns") && !await p.isVisible(".ot-card.mvp"));
  await p.waitForFunction(() => OUTRO.time > 0.7);
  check("보상 알림에 승리 보상이 나온다", /\+50 C/.test(await p.textContent(".ot-rw.coin")));
  check("다른 창이 가리지 않는다", await p.evaluate(() => !document.getElementById("win-quote").classList.contains("open")));
  const me = await card(p, 0), foe = await card(p, 1);
  // 쓰러뜨림, 최고 콤보, 패링, 입힌 피해, 받은 피해
  check("내 기록이 실제 타격과 같다", me.mvp && me.n.join() === "1,3,1,100,16", me.n.join());
  check("상대 기록이 나란히 나온다", foe && !foe.mvp && foe.n.join() === "0,1,0,16,100", foe && foe.n.join());
  await jump(p, 4); check("가까이서 볼 때 한마디가 나오고 보상 알림은 사라진다", await p.evaluate(() => document.getElementById("outro").className) === "open cine quote");
  await jump(p, 10.05); await p.waitForTimeout(900);
  check("10초에 카드와 단추 3개가 나오고 건너뛰기는 사라진다", await p.isVisible(".ot-card.mvp") && (await p.$$(".ot-btn")).length === 3 && !await p.isVisible(".ot-skip"));
  check("이긴 방법에 맞는 칭호", await p.textContent(".ot-badge b") === "필살의 일격", await p.textContent(".ot-badge b"));
  check("점수가 나온다", /승리 2 : 1/.test(await p.textContent(".ot-badge span")));
  if (SHOTS) await p.screenshot({ path: `${SHOTS}/versus.png` });
  await p.waitForFunction(() => __T.mode === "Lobby" && !OUTRO.isOpen(), null, { timeout: 20000 });
  check("저절로 어두워진 뒤 로비로 간다", true);
  check("보상은 한 번만 들어온다", await p.evaluate(() => __T.save.coins) === coins + 50);

  // 단추
  const finish = async () => { await p.evaluate(() => { __T.f[1].aiCd = 99; __T.wins = [1, 0]; __T.hit(__T.f[0], __T.f[1], 500); }); await shown(p); };
  await p.evaluate(() => __T.startMode("AI")); await ready(p);
  const skin = await p.evaluate(() => __T.f[1].skinId);
  await finish(); await p.waitForTimeout(700);
  await p.keyboard.press("Space"); await p.waitForTimeout(60);
  check("건너뛰면 바로 결과 화면", await p.evaluate(() => OUTRO.time >= 10 && OUTRO.time < 10.6) && await p.isVisible(".ot-btns"));
  await p.keyboard.press("Space"); await p.waitForTimeout(60);
  check("연타해도 단추가 눌리지 않는다", await p.evaluate(() => OUTRO.isOpen() && document.getElementById("outro-veil").style.opacity === ""));
  await p.waitForTimeout(600); await p.keyboard.press("ArrowDown"); await p.keyboard.press("ArrowUp"); await p.waitForTimeout(3600);
  check("고르는 동안에는 나가지 않는다", await p.evaluate(() => OUTRO.isOpen()) && await p.textContent(".ot-clock") === "보는 동안 멈춤");
  await p.keyboard.press("Enter");
  await p.waitForFunction(() => !OUTRO.isOpen()); await ready(p);
  check("재대결은 같은 상대와 새 경기", await p.evaluate(s => __T.mode === "AI" && __T.f[1].skinId === s && __T.wins.join() === "0,0", skin));
  await finish(); await p.click(".ot-skip"); await p.waitForTimeout(500); await p.click('[data-id="next"]');
  await p.waitForFunction(() => !OUTRO.isOpen()); await ready(p);
  check("다시 플레이는 새 경기", await p.evaluate(() => __T.mode === "AI"));
  check("새 경기의 기록은 비어 있다", await p.evaluate(() => MATCH_STATS.of(__T.f[0]).dealt === 0));
  await finish(); await p.click(".ot-skip"); await p.waitForTimeout(500); await p.click('[data-id="exit"]');
  await p.waitForFunction(() => __T.mode === "Lobby" && !OUTRO.isOpen(), null, { timeout: 2000 });
  check("나가기는 로비로", true);

  // 졌을 때는 이긴 상대가 MVP다
  await p.evaluate(() => __T.startMode("AI")); await ready(p);
  await p.evaluate(() => { __T.wins = [0, 1]; __T.hit(__T.f[1], __T.f[0], 500); }); await shown(p); await p.evaluate(() => OUTRO.skip());
  check("지면 상대가 MVP이고 참가 보상", (await card(p, 0)).name === "AI 도전자" && /패배 0 : 2.*\+15 C/.test(await p.textContent(".ot-badge span")), await p.textContent(".ot-badge span"));

  // 2:2와 웨이브
  await p.evaluate(() => __T.startMode("2v2")); await ready(p);
  await p.evaluate(() => { const [a, c, x, y] = __T.f; for (const f of [c, x, y]) { f.aiCd = 99; f.hp = f.maxHp = 100; } __T.hit(c, x, 40); __T.hit(c, y, 200); __T.hit(a, x, 200); });
  await shown(p); await p.evaluate(() => OUTRO.skip());
  const team = [await card(p, 0), await card(p, 1), await card(p, 2)];
  check("2:2는 가장 활약한 팀원이 MVP이고 팀원 카드가 나온다", team[0].name === "아군 로닌" && team[1].name === "1P" && !team[2], JSON.stringify(team.map(x => x && x.name)));
  await p.evaluate(() => { __T.save.stats.bestWave = 3; __T.startMode("Wave"); __T.wave = 5; }); await ready(p);
  await p.evaluate(() => { for (const f of __T.f.slice(1)) __T.hit(__T.f[0], f, 999); }); await p.waitForTimeout(400);
  await p.evaluate(() => { __T.f[0].hp = 1; __T.hit(__T.f[1], __T.f[0], 99); }); await shown(p); await p.evaluate(() => OUTRO.skip());
  const w = await card(p, 0);
  check("웨이브는 내 기록과 최고 기록 칭호", w.name === "1P" && w.n[0] > 1 && await p.textContent(".ot-badge b") === "새로운 최고 기록" && /WAVE 6/.test(await p.textContent(".ot-badge span")), `${w.n} ${await p.textContent(".ot-badge span")}`);
  check("웨이브에는 재대결이 없다", (await p.$$(".ot-btn")).length === 2);
  await p.evaluate(() => __T.startLobby());
  check("로비로 나가면 바로 사라진다", !await p.isVisible("#outro"));
  check("오류가 없다 (경기)", p.errors.length === 0, p.errors.slice(0, 3).join(" | "));
  await p.context().close();
}

// 시험용 키와 화면 크기, 언어
async function demo(browser, viewport, lang) {
  const p = await open(browser, viewport, { lang }), tag = `${viewport.width}x${viewport.height} ${lang}`, bad = [];
  const coins = await p.evaluate(() => __T.save.coins);
  for (const name of await p.evaluate(() => MATCH_STATS.DEMOS)) {
    await p.keyboard.press("F8"); await shown(p);
    for (const t of [0.5, 3, 5.6, 8, 10.01]) await jump(p, t);
    await p.waitForTimeout(1000);
    bad.push(...await p.evaluate(n => {
      const r = s => [...document.querySelectorAll(s)].filter(e => e.offsetParent || e.getClientRects().length).map(e => [s, e.getBoundingClientRect()]);
      const all = [...r(".ot-card"), ...r(".ot-btn"), ...r(".ot-badge b")], out = [];
      all.forEach(([s, a], i) => {
        if (a.left < -1 || a.top < -1 || a.right > innerWidth + 1 || a.bottom > innerHeight + 1) out.push(`${n} ${s} 화면 밖`);
        for (const [q, b] of all.slice(i + 1)) if (a.left < b.right - 2 && b.left < a.right - 2 && a.top < b.bottom - 2 && b.top < a.bottom - 2) out.push(`${n} ${s}-${q} 겹침`);
      });
      for (const e of document.querySelectorAll(".ot-btn b, .ot-btn small, .ot-cells span, .ot-bar span")) if (e.scrollWidth > e.clientWidth + 1 && e.clientWidth) out.push(`${n} ${e.textContent} 잘림`);
      return out;
    }, name));
    if (SHOTS) await p.screenshot({ path: `${SHOTS}/${name}-${viewport.width}-${lang}.png` });
    await p.keyboard.press("Escape"); await p.waitForFunction(() => !OUTRO.isOpen());
  }
  check(`${tag}: 겹치거나 잘리는 것이 없다`, bad.length === 0, [...new Set(bad)].join(", "));
  check(`${tag}: 시험 장면은 저장을 바꾸지 않고 오류도 없다`, await p.evaluate(() => __T.save.coins) === coins && p.errors.length === 0, p.errors.slice(0, 2).join(" | "));
  await p.context().close();
}

(async () => {
  const browser = await chromium.launch();
  await Promise.all([versus(browser), demo(browser, { width: 1920, height: 1080 }, "en")]);
  await Promise.all([demo(browser, { width: 1280, height: 720 }, "ko"), demo(browser, { width: 844, height: 390 }, "ja"), demo(browser, { width: 390, height: 844 }, "zh"), demo(browser, { width: 1024, height: 768 }, "en")]);
  await browser.close();
  console.log(failed ? `\n${failed}개 실패` : "\n모두 통과");
  process.exit(failed ? 1 : 0);
})();
