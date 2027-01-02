// 콤보 도전 테스트: 50개 과제를 모두 키 입력으로 깨고, 시범과 실패 판정, 저장, 화면을 확인한다.
// 실행: npm i --no-save playwright && npx playwright install chromium && node tests/combo.test.js
// 옵션: SHOTS=폴더 (화면 저장), ONLY=파이터id,파이터id (none이면 과제 풀이를 건너뜀. 나누어 동시에 돌릴 때 사용), REACT=사람의 반응 시간(ms, 기본 150)
const fs = require("fs");
const path = require("path");
const { pathToFileURL } = require("url");
const { chromium } = require("playwright");

const WWW = path.join(__dirname, "..", "www");
const { SHOTS, ONLY } = process.env, REACT = Number(process.env.REACT || 150);
const KEY = "ArcadeFight2D_Standalone_v1";
const sleep = ms => new Promise(r => setTimeout(r, ms));
let failed = 0;
const check = (name, ok, info = "") => {
  if (!ok) failed += 1;
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}${info === "" ? "" : `  (${info})`}`);
};

async function open(browser, { lang = "ko", size = { width: 1100, height: 680 }, touch = false } = {}) {
  const page = await (await browser.newContext({ viewport: size, hasTouch: touch, isMobile: touch })).newPage();
  await page.addInitScript(() => sessionStorage.setItem("skipSplash", "1"));
  page.errors = [];
  page.on("pageerror", e => page.errors.push(String(e)));
  page.on("console", m => { if (m.text().includes("[GameLoop]")) page.errors.push(m.text()); });
  await page.addInitScript(([k, lang]) => {
    if (!localStorage.getItem(k)) localStorage.setItem(k, JSON.stringify({ lang, tutorialDone: true, introSeen: true, coins: 0, bgmMuted: true, sfxMuted: true }));
  }, [KEY, lang]);
  await page.route("**/cloud-config.js", r => r.fulfill({ contentType: "text/javascript", body: "" }));
  await page.route("**/engine.js", route => {
    const src = fs.readFileSync(path.join(WWW, "engine.js"), "utf8"), end = src.lastIndexOf("})();");
    route.fulfill({ contentType: "text/javascript", body: src.slice(0, end) + "window.__T = { get mode(){return mode}, get f(){return fighters}, get drops(){return drops} };\n" + src.slice(end) });
  });
  await page.route("https://api.github.com/**", r => r.abort());
  await page.goto(pathToFileURL(path.join(WWW, "index.html")).href);
  await page.waitForFunction(() => window.__T && __T.mode === "Lobby" && document.getElementById("loading-screen").classList.contains("hide"));
  return page;
}
const stored = page => page.evaluate(k => JSON.parse(localStorage.getItem(k)), KEY);
const pickFighter = async (page, id) => {
  await page.click("#m-play"); await page.click('[data-mode="Combo"]');
  await page.click(`#combo-menu [data-id="${id}"]`);
  await page.waitForFunction(() => __T.mode === "Combo" && COMBO.debug.state.state === "play");
};

// 과제 하나를 키보드 이벤트로 푼다. 다음 동작을 알게 된 뒤 react(ms)만큼 늦게 누른다.
const solve = (page, idx, react) => page.evaluate(([idx, react]) => new Promise(res => {
  const CODE = { J: "KeyJ", K: "KeyK", E: "KeyE", S: "Space", D: "ShiftLeft" };
  const send = (type, code) => window.dispatchEvent(new KeyboardEvent(type, { code }));
  let mx = 0, seen = -1, since = 0, pressed = 0, tries = 0, lastPos = 0;
  const why = [];
  const move = v => {
    if (v === mx) return;
    if (mx) send("keyup", mx > 0 ? "KeyD" : "KeyA");
    if (v) send("keydown", v > 0 ? "KeyD" : "KeyA");
    mx = v;
  };
  COMBO.debug.go(idx);
  const t0 = performance.now();
  (function frame() {
    const now = performance.now(), s = COMBO.debug.state;
    if (s.state === "clear" || now - t0 > 25000) { move(0); return res({ ok: s.state === "clear", tries, why }); }
    if (s.pos < lastPos) { tries += 1; why.push(`${lastPos}: ${s.msg}`); }
    lastPos = s.pos;
    if (s.pos !== seen) { seen = s.pos; since = now; pressed = 0; }
    const [p, d] = __T.f, m = COMBO.debug.plan(p, d);
    if (now - since < react) move(0);
    else {
      move(m.mx);
      if (m.act && now - pressed > 450) { pressed = now; send("keydown", CODE[m.act]); send("keyup", CODE[m.act]); }
    }
    requestAnimationFrame(frame);
  })();
}), [idx, react]);

(async () => {
  const browser = await chromium.launch();
  const probe = await open(browser);
  const info = await probe.evaluate(() => ({
    ids: GAME_DATA.FIGHTERS.map(f => f.id), tasks: COMBO.TASKS, ui: COMBO.UI
  }));
  check("파이터 9명 모두 과제 5개", info.ids.every(id => (info.tasks[id] || []).length === 5));
  const langs = ["ko", "en", "ja", "zh"];
  check("문구가 4개 국어로 있음", [...Object.values(info.ui), ...Object.values(info.tasks).flat().map(t => t[2])].every(o => langs.every(l => o[l])));

  // 모든 과제를 실제로 깬다
  const ids = info.ids.filter(id => !ONLY || ONLY.split(",").includes(id));
  const queue = [...ids];
  await Promise.all([0, 1, 2].map(async () => {
    for (let id; (id = queue.shift());) {
      const page = await open(browser);
      await pickFighter(page, id);
      for (let i = 0; i < 5; i++) {
        const r = await solve(page, i, REACT);
        check(`${id} ${i + 1} [${info.tasks[id][i][0]}]`, r.ok && r.tries <= 1, `실패 ${r.tries}번 ${r.why.slice(0, 3).join(" / ")}`);
      }
      const s = await stored(page);
      check(`${id} 저장과 보상`, Object.keys(s.combo[id]).length === 5 && s.coins === 125, `${s.coins} C`);
      // 시범도 5개 모두 끝까지 간다
      for (let i = 0; i < 5; i++) {
        await page.evaluate(i => { COMBO.debug.go(i); COMBO.debug.startDemo(); }, i);
        const ok = await page.waitForFunction(() => COMBO.debug.state.state === "clear" && COMBO.debug.state.demo, null, { timeout: 20000 }).then(() => true, () => false);
        check(`${id} ${i + 1} 시범`, ok);
      }
      check(`${id} 시범은 보상 없음`, (await stored(page)).coins === 125);
      check(`${id} 실행 오류 없음`, page.errors.length === 0, page.errors.join(" | "));
      await page.context().close();
    }
  }));

  if (ONLY && ONLY !== "none") { await browser.close(); console.log(failed ? `\n${failed}개 실패` : "\n모두 통과"); process.exit(failed ? 1 : 0); }

  // 실패 판정
  await pickFighter(probe, "Default");
  const st = () => probe.evaluate(() => COMBO.debug.state);
  await sleep(300); // 모드가 시작 위치를 잡은 뒤에 옮긴다
  await probe.evaluate(() => { __T.f[0].x = 40; });
  await probe.keyboard.press("j"); await sleep(250);
  check("첫 타격 인정", (await st()).pos === 1);
  await sleep(1600);
  const late = await st();
  check("늦으면 처음부터", late.pos === 0 && late.msg === info.ui.late.ko, late.msg);
  await probe.evaluate(() => { __T.f[0].x = __T.f[1].x - 70; });
  await probe.keyboard.press("j"); await sleep(350); await probe.keyboard.press("k"); await sleep(250);
  const wrong = await st();
  check("다른 기술이면 처음부터", wrong.pos === 0 && wrong.msg.includes("평타"), wrong.msg);
  await sleep(500);
  await probe.evaluate(() => COMBO.debug.startDemo()); await sleep(1200);
  await probe.keyboard.press("a");
  check("조작하면 시범이 멈춤", !(await st()).demo);
  check("드롭 아이템 없음", await probe.evaluate(() => __T.drops.length === 0));
  await probe.click(".ct-nav button:last-child");
  // 시범이 멈추면 다음 프레임에 시작 위치로 되돌아가므로, 그 뒤의 위치와 비교한다
  await probe.waitForFunction(() => __T.f[0].x === -60, null, { timeout: 5000 }).catch(() => {});
  const x0 = await probe.evaluate(() => __T.f[0].x);
  await probe.keyboard.down("d"); await sleep(300); await probe.keyboard.up("d");
  check("선택 창이 열리면 뒤에서 움직이지 않음", Math.abs(await probe.evaluate(() => __T.f[0].x) - x0) < 1);
  await probe.keyboard.press("Escape");
  await probe.keyboard.press("p"); await sleep(100);
  check("일시정지", await probe.evaluate(() => document.getElementById("pause-overlay").classList.contains("open")));
  await probe.click("#pause-lobby"); await sleep(200);
  check("로비로 나가면 패널이 닫힘", await probe.evaluate(() => __T.mode === "Lobby" && !document.getElementById("combo-panel").classList.contains("open")));
  await probe.click("#m-play"); await probe.click('[data-mode="Wave"]'); await sleep(300);
  check("다른 모드 정상 시작", await probe.evaluate(() => __T.mode === "Wave" && COMBO.debug.state.state === "off"));
  check("실행 오류 없음", probe.errors.length === 0, probe.errors.join(" | "));

  // 화면 크기별 배치
  const sizes = { pc: [1100, 680], land: [844, 390], port: [390, 844], small: [360, 640] };
  for (const [name, [w, h]] of Object.entries(sizes)) for (const lang of name === "pc" ? langs : ["ko", "en"]) {
    const page = await open(browser, { lang, size: { width: w, height: h }, touch: name !== "pc" });
    await page.click("#m-play"); await sleep(150);
    if (SHOTS) await page.screenshot({ path: `${SHOTS}/${name}-${lang}-play.png` });
    await page.click('[data-mode="Combo"]'); await sleep(200);
    if (SHOTS) await page.screenshot({ path: `${SHOTS}/${name}-${lang}-menu.png` });
    await page.click('#combo-menu [data-id="GoldenChamp"]');
    await page.evaluate(() => { COMBO.debug.go(4); COMBO.debug.startDemo(); });
    await page.waitForFunction(() => COMBO.debug.state.pos >= 5, null, { timeout: 20000 }).catch(() => {});
    if (SHOTS) await page.screenshot({ path: `${SHOTS}/${name}-${lang}-play2.png` });
    const box = await page.evaluate(() => {
      const r = id => document.getElementById(id).getBoundingClientRect(), a = r("combo-panel"), b = r("control-deck");
      return { inside: a.left >= 0 && a.right <= innerWidth, clear: a.bottom < b.top, h: Math.round(a.height),
        nav: [...document.querySelectorAll(".ct-nav button")].every(e => { const q = e.getBoundingClientRect(); return document.elementFromPoint(q.x + q.width / 2, q.y + q.height / 2) === e || e.disabled; }) };
    });
    check(`배치 ${name} ${lang}`, box.inside && box.clear && box.nav && page.errors.length === 0, JSON.stringify(box) + page.errors.join());
    await page.context().close();
  }
  await browser.close();
  console.log(failed ? `\n${failed}개 실패` : "\n모두 통과");
  process.exit(failed ? 1 : 0);
})();
