// 파이터별 스킬과 데미지 테스트: 로비의 샌드백에 실제 키 입력으로 기술을 쓰고 결과를 확인한다.
// 실행: npm i --no-save playwright && npx playwright install chromium && node tests/skills.test.js
const fs = require("fs");
const path = require("path");
const { pathToFileURL } = require("url");
const { chromium } = require("playwright");

const WWW = path.join(__dirname, "..", "www");
const SHOTS = process.env.SHOTS;
const sleep = ms => new Promise(r => setTimeout(r, ms));
let failed = 0;
const check = (name, ok, info = "") => {
  if (!ok) failed += 1;
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}${info === "" ? "" : `  (${info})`}`);
};

async function open(browser, skin, lang = "ko") {
  const page = await (await browser.newContext({ viewport: { width: 1100, height: 680 } })).newPage();
  await page.addInitScript(() => sessionStorage.setItem("skipSplash", "1"));
  page.errors = [];
  page.on("pageerror", e => page.errors.push(String(e)));
  page.on("console", m => { if (m.text().includes("[GameLoop]")) page.errors.push(m.text()); });
  await page.addInitScript(([skin, lang]) => {
    localStorage.setItem("ArcadeFight2D_Standalone_v1", JSON.stringify({ lang, tutorialDone: true, introSeen: true, equippedSkin: skin, ownedSkins: { [skin]: true }, coins: 9999, bgmMuted: true, sfxMuted: true }));
  }, [skin, lang]);
  await page.route("**/cloud-config.js", r => r.fulfill({ contentType: "text/javascript", body: "" })); // 로그인 화면 없이 시작
  await page.route("**/engine.js", route => {
    const src = fs.readFileSync(path.join(WWW, "engine.js"), "utf8"), end = src.lastIndexOf("})();");
    const hook = "window.__T = { get mode(){return mode}, get phase(){return phase}, get f(){return fighters}, set hold(v){dummyHideTimer=v}, power: damagePower };\n";
    route.fulfill({ contentType: "text/javascript", body: src.slice(0, end) + hook + src.slice(end) });
  });
  await page.route("https://api.github.com/**", r => r.abort());
  await page.goto(pathToFileURL(path.join(WWW, "index.html")).href);
  await page.waitForFunction(() => window.__T && __T.mode === "Lobby" && document.getElementById("loading-screen").classList.contains("hide"));
  return page;
}

// 샌드백 앞에 서서 기술 하나를 쓰고, 치명타 없이 들어간 총 데미지와 맞은 횟수를 돌려준다
async function use(page, key, dist = 90, shot = 0, name = "") {
  await page.evaluate(dist => {
    const [me, d] = __T.f;
    Math.random = () => 0.5; // 치명타 없음
    Object.assign(d, { x: 150, y: 0, vx: 0, vy: 0, hp: 500, stun: 0, slow: 0, burn: 0, burnAcc: 0, frozen: 0, invuln: 0 });
    Object.assign(me, { x: 150 - dist, y: 0, vx: 0, vy: 0, facing: 1, ult: 100, atkCd: 0, stun: 0, comboStep: 0, comboReset: 0 });
    __T.hold = 4;
    window.__log = { hits: [], frozen: 0, slow: 0, burn: 0 };
    let hp = 500;
    // 게임은 한 프레임에 최대 0.05초만 나아간다. 느린 컴퓨터에서 마지막 타격을 놓치지 않게 게임 시간으로 1.5초를 잰다
    let last = performance.now(), ran = 0;
    window.__watched = false;
    (function watch() {
      const L = window.__log;
      if (d.hp < hp) L.hits.push(Math.round(hp - d.hp));
      hp = d.hp;
      L.frozen = Math.max(L.frozen, d.frozen); L.slow = Math.max(L.slow, d.slow); L.burn = Math.max(L.burn, d.burn);
      const now = performance.now(); ran += Math.min(50, now - last); last = now;
      if (ran < 1500) requestAnimationFrame(watch); else window.__watched = true;
    })();
  }, dist);
  await page.keyboard.press(key);
  if (shot && SHOTS) { await sleep(shot); await page.screenshot({ path: `${SHOTS}/${name}.png` }); }
  await page.waitForFunction(() => window.__watched, null, { timeout: 30000 }); await sleep(150); // 위의 watch가 끝난 뒤에 돌아가야 다음 기술의 타격이 두 번 기록되지 않는다
  return page.evaluate(() => {
    const direct = __log.hits.filter(h => h !== 2); // 2는 화상
    return { ...__log, count: direct.length, total: direct.reduce((a, b) => a + b, 0), meX: __T.f[0].x, dX: __T.f[1].x };
  });
}

(async () => {
  const browser = await chromium.launch();
  const probe = await open(browser, "Default");
  const { defs, table } = await probe.evaluate(() => ({ defs: GAME_DATA.FIGHTERS.map(f => ({ id: f.id, price: f.price, rarity: f.rarity })), table: FIGHTER_SKILLS.TABLE }));
  const sorted = [...defs].sort((a, b) => a.price - b.price);
  check("비싼 파이터일수록 데미지 배율이 높음", sorted.every((f, i) => !i || table[f.id].power > table[sorted[i - 1].id].power));
  const want = { "일반": "ult", "희귀": "ult", "영웅": "heavy,ult", "전설": "heavy,ult,passive" };
  check("등급에 맞는 스킬 구성", defs.every(f => ["heavy", "ult", "passive"].filter(k => table[f.id][k]).join() === want[f.rarity]));
  const langs = ["ko", "en", "ja", "zh"];
  check("스킬 이름과 설명이 4개 국어로 있음", Object.values(table).every(s => ["heavy", "ult", "passive"].every(k => !s[k] || langs.every(l => s[k].name[l] && s[k].desc[l]))));

  const totals = await Promise.all(sorted.map(async f => {
    const page = await open(browser, f.id), sk = table[f.id];
    await page.evaluate(() => document.getElementById("m-dummy").click()); // 마을에서는 J가 말 걸기라서 샌드백 연습으로 들어간다
    const light = await use(page, "j"), heavy = await use(page, "k", 90, 90, `${f.id}-k`);
    const ult = await use(page, "e", 110, f.id === "Default" ? 120 : 330, `${f.id}-e`);
    const sum = hits => hits.reduce((a, h) => a + Math.round(h.dmg * sk.power), 0);
    check(`${f.id} 약공격`, light.total === Math.round(12 * sk.power), light.total);
    check(`${f.id} 강공격`, heavy.total === (sk.heavy ? sum(sk.heavy.hits) : Math.round(20 * sk.power)), heavy.total);
    check(`${f.id} 필살기`, ult.count === sk.ult.hits.length && ult.total === sum(sk.ult.hits), `${ult.count}타 ${ult.total}, 기대 ${sum(sk.ult.hits)}`);
    if (f.id === "FrostKnight") check("서리 기사 감속과 빙결", heavy.slow > 1 && ult.frozen > 0.9);
    if (f.id === "CrimsonStriker") check("크림슨 화상", heavy.burn > 1.5 && ult.burn > 2.5);
    if (f.id === "ShadowBrawler") check("그림자 격투가가 적 뒤로 이동", ult.meX > 150, Math.round(ult.meX));
    if (f.id === "ThunderMonk") check("번개 승려 강공격은 멀리서도 맞음", (await use(page, "k", 220)).count === 1);
    check(`${f.id} 실행 오류 없음`, page.errors.length === 0, page.errors.join(" | "));
    await page.context().close();
    return light.total + heavy.total + ult.total;
  }));
  check("약공격, 강공격, 필살기 합계가 가격 순서대로 증가", totals.every((v, i) => !i || v > totals[i - 1]), totals.join(" < "));

  // AI 대전: 상대 AI는 파이터별 배율 대신 난이도의 배율을 받고, 화상만으로는 쓰러지지 않는다
  await probe.click("#m-play"); await probe.click('[data-mode="AI"]');
  await probe.waitForFunction(() => __T.mode === "AI" && __T.phase === "Active");
  const ai = await probe.evaluate(() => { const o = __T.f[1]; o.skinId = "GoldenChamp"; o.hp = 3; o.burn = 3; o.stun = 5; const save = window.SAVE_STORE.get(), before = save.aiDifficulty; const by = ["easy", "normal", "hard"].map(d => { save.aiDifficulty = d; return __T.power(o); }); save.aiDifficulty = before; return by; });
  await sleep(2500);
  const after = await probe.evaluate(() => ({ hp: __T.f[1].hp, phase: __T.phase }));
  check("AI 상대는 파이터별 배율(1.30) 대신 난이도가 오를수록 큰 배율을 쓴다", ai[0] === 1 && ai[1] > 1 && ai[2] > ai[1] && ai[2] < 1.3, ai.join(" < "));
  check("화상만으로는 쓰러지지 않음", after.hp === 1 && after.phase === "Active", JSON.stringify(after));

  // 상점 표시
  for (const lang of langs) {
    const page = await open(browser, "GoldenChamp", lang);
    await page.click("#m-shop"); await sleep(300);
    const r = await page.evaluate(() => { const p = document.getElementById("shop-preview"); return { text: document.getElementById("p-skills").textContent, over: p.scrollHeight - p.clientHeight }; });
    check(`상점에 스킬 표시 [${lang}]`, r.text.includes("x1.30") && r.text.includes(table.GoldenChamp.ult.name[lang]) && r.over <= 0, `넘침 ${r.over}px`);
    if (SHOTS) await page.screenshot({ path: `${SHOTS}/shop-${lang}.png` });
    await page.context().close();
  }
  check("실행 오류 없음", probe.errors.length === 0, probe.errors.join(" | "));
  await browser.close();
  console.log(failed ? `\n${failed}개 실패` : "\n모두 통과");
  process.exit(failed ? 1 : 0);
})();
