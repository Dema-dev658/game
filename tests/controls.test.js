// 조작 키 바꾸기 테스트: 키 변경과 교환, 저장, 되돌리기, 1P/2P/패드 동작, 안내 문구, 4개 국어 화면을 확인한다.
// 실행: npm i --no-save playwright && npx playwright install chromium && node tests/controls.test.js
// 옵션: SHOTS=폴더 (화면 저장)
const fs = require("fs");
const path = require("path");
const { chromium } = require("playwright");

const WWW = path.join(__dirname, "..", "www");
const { SHOTS } = process.env;
const KEY = "ArcadeFight2D_Standalone_v1";
const sleep = ms => new Promise(r => setTimeout(r, ms));
let failed = 0;
const check = (name, ok, info = "") => { if (!ok) failed += 1; console.log(`${ok ? "PASS" : "FAIL"}  ${name}${info === "" ? "" : `  (${info})`}`); };

// 테스트용 크로미움은 file:// 페이지를 새로고침하면 localStorage가 가끔 비어 보인다 (빈 페이지로도 재현됨. 앱의 Electron에서는 80번 모두 정상).
// 저장 검사가 흔들리지 않게 http로 연다
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".png": "image/png" };
const server = require("http").createServer((q, r) => fs.readFile(path.join(WWW, decodeURIComponent(q.url.split("?")[0])), (e, d) => { r.writeHead(e ? 404 : 200, { "content-type": TYPES[path.extname(q.url)] || "application/octet-stream" }); r.end(d); }));
const site = new Promise(r => server.listen(0, "127.0.0.1", () => r(`http://127.0.0.1:${server.address().port}/index.html`)));

async function open(browser, { save = {}, size = { width: 1100, height: 680 }, touch = false } = {}) {
  const page = await (await browser.newContext({ viewport: size, hasTouch: touch, isMobile: touch, deviceScaleFactor: SHOTS ? 2 : 1 })).newPage();
  await page.addInitScript(() => sessionStorage.setItem("skipSplash", "1"));
  page.errors = [];
  page.on("pageerror", e => page.errors.push(String(e)));
  page.on("console", m => { if (m.text().includes("[GameLoop]")) page.errors.push(m.text()); });
  await page.addInitScript(([k, save]) => {
    if (!localStorage.getItem(k)) localStorage.setItem(k, JSON.stringify({ lang: "ko", tutorialDone: true, introSeen: true, bgmMuted: true, sfxMuted: true, ...save }));
    window.__pads = [];
    navigator.getGamepads = () => window.__pads;
  }, [KEY, save]);
  await page.route("**/cloud-config.js", r => r.fulfill({ contentType: "text/javascript", body: "" }));
  await page.route("**/engine.js", route => {
    const src = fs.readFileSync(path.join(WWW, "engine.js"), "utf8"), end = src.lastIndexOf("})();");
    route.fulfill({ contentType: "text/javascript", body: src.slice(0, end) + "window.__T = { get mode(){return mode}, get phase(){return phase}, get f(){return fighters}, get paused(){return paused}, startMode, tutorial: startOpeningStoryTutorial, get p2(){return fighters.find(f => f.isP2Local)} };\n" + src.slice(end) });
  });
  await page.route("https://api.github.com/**", r => r.abort());
  await page.goto(await site);
  await page.waitForFunction(() => window.__T && ["Lobby", "Tutorial"].includes(__T.mode) && document.getElementById("loading-screen").classList.contains("hide"));
  return page;
}
const stored = page => page.evaluate(k => JSON.parse(localStorage.getItem(k)), KEY);
const openWin = async page => { await page.click("#btn-settings"); await page.click("#set-controls"); };
const closeAll = async page => { await page.keyboard.press("Escape"); await page.keyboard.press("Escape"); };
const rebind = async (page, slot, act, key) => { await page.click(`[data-slot="${slot}"]`); await page.click(`.kc-item[data-act="${act}"]`); await page.keyboard.press(key); };
const msg = page => page.textContent(".kc-msg");
const cap = (page, act) => page.textContent(`.kc-item[data-act="${act}"] kbd`);
// 누르고 있는 동안의 이동 거리
const moved = async (page, key, who = "f[0]") => {
  const x = () => page.evaluate(w => (w === "p2" ? __T.p2 : __T.f[0]).x, who);
  const a = await x(); await page.keyboard.down(key); await sleep(250); await page.keyboard.up(key);
  return Math.round(await x() - a);
};
const attacks = async (page, key) => {
  await page.waitForFunction(() => __T.f[0].atkCd <= 0 && __T.f[0].stun <= 0);
  await page.keyboard.press(key); await sleep(60);
  return page.evaluate(() => __T.f[0].atkCd > 0);
};
const pad = (page, n, ...down) => page.evaluate(([n, down]) => {
  window.__pads[n] = { id: "Xbox Controller (STANDARD GAMEPAD)", mapping: "standard", axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, (_, i) => ({ pressed: down.includes(i), value: 0 })) };
}, [n, down]);

(async () => {
  const browser = await chromium.launch();
  const page = await open(browser);

  // 마을에서는 J가 말 걸기라서, 공격은 혼자 연습(샌드백)에서 확인한다
  const train = p => p.evaluate(() => document.getElementById("m-dummy").click());
  await train(page);

  // 기본 배치
  check("기본: D로 이동, J로 평타", await moved(page, "d") > 20 && await attacks(page, "j"));
  check("기본: 1P만 있으면 오른쪽 Shift도 대시", await page.evaluate(() => CONTROLS.action("p1", "ShiftRight", true) === "dash" && !CONTROLS.action("p1", "ShiftRight", false)));

  // 바꾸기
  await openWin(page);
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/controls.png` });
  await rebind(page, "p1", "light", "u");
  check("평타를 U로 바꿈", await cap(page, "light") === "U" && (await msg(page)).includes("U"), await msg(page));
  await rebind(page, "p1", "heavy", "u");
  check("쓰던 키를 고르면 맞바꿈", await cap(page, "heavy") === "U" && await cap(page, "light") === "K", await msg(page));
  await rebind(page, "p1", "right", "ArrowRight");
  check("2P 키와도 맞바꿈", (await msg(page)).includes("2P") && (await stored(page)).controls.p2.right === "KeyD", await msg(page));
  await page.click('.kc-item[data-act="jump"]'); await page.keyboard.press("F5");
  check("쓸 수 없는 키는 거절하고 계속 기다림", (await msg(page)).includes("F5") && await page.locator(".kc-item.wait").count() === 1, await msg(page));
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/controls-wait.png` });
  await page.keyboard.press("Escape");
  check("Esc는 입력만 취소", await page.evaluate(() => CONTROLS.isOpen()) && await cap(page, "jump") === "Space");
  const x0 = await page.evaluate(() => __T.f[0].x);
  await page.keyboard.down("ArrowRight"); await sleep(200); await page.keyboard.up("ArrowRight");
  check("창 뒤의 파이터는 움직이지 않음", await page.evaluate(() => __T.f[0].x) === x0);
  await closeAll(page);
  check("Esc 두 번으로 두 창이 닫힘", await page.evaluate(() => !CONTROLS.isOpen() && !document.getElementById("settings-overlay").classList.contains("open")));
  check("새 키로 이동, 옛 키는 멈춤", await moved(page, "ArrowRight") > 20 && await moved(page, "d") === 0);
  check("새 키로 공격, 옛 키는 멈춤", await attacks(page, "u") && await attacks(page, "k") && !await attacks(page, "j"));
  const deck = await page.evaluate(() => ["btn-right", "btn-j", "btn-k"].map(i => document.querySelector(`#${i} kbd`).textContent).join());
  check("아래 조작판의 키 표시", deck === "→,K,U", deck);
  await page.click("#btn-lobby"); await page.click("#m-shop");
  check("상점 기술 설명의 키 표시", (await page.textContent("#p-skills .ps-key")) === "U" || (await page.evaluate(() => { document.querySelectorAll(".skin-card")[8].click(); return document.querySelector("#p-skills .ps-key").textContent; })) === "U");
  await page.keyboard.press("Escape");

  // 저장
  await page.reload();
  await page.waitForFunction(() => window.__T && __T.mode === "Lobby" && document.getElementById("loading-screen").classList.contains("hide"));
  check("다시 켜도 유지", await page.evaluate(() => CONTROLS.code("p1", "light") === "KeyK" && CONTROLS.code("p1", "right") === "ArrowRight"));
  check("계정에 올리는 데이터에서 제외", /DEVICE_KEYS = \[[^\]]*"controls"/.test(fs.readFileSync(path.join(WWW, "account.js"), "utf8")));

  // B, P를 조작 키로 쓰면 단축키보다 먼저
  await openWin(page); await rebind(page, "p1", "ult", "b"); await rebind(page, "p1", "guard", "p"); await closeAll(page);
  await page.keyboard.press("b");
  check("B를 필살기로 쓰면 상점이 열리지 않음", await page.evaluate(() => !document.getElementById("shop-overlay").classList.contains("open")));
  await page.evaluate(() => __T.startMode("AI"));
  await page.waitForFunction(() => __T.phase === "Active");
  await page.keyboard.down("p"); await sleep(80);
  check("P를 가드로 쓰면 일시정지하지 않음", await page.evaluate(() => __T.f[0].guarding && !__T.paused));
  await page.keyboard.up("p"); await sleep(50);
  check("키를 떼면 가드가 풀림", await page.evaluate(() => !__T.f[0].guarding));
  await page.keyboard.press("Escape");
  const help = await page.textContent("#pause-keys");
  check("일시정지 안내가 바뀐 키를 보여 줌", help.includes("K 평타") && help.includes("U 강공") && help.endsWith("\nEsc 일시정지"), help.split("\n")[0]);
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/pause.png` });
  await page.click("#pause-settings"); await page.click("#set-controls"); await page.click("#controls-reset");
  check("모두 기본값으로", Object.keys((await stored(page)).controls).length === 0 && await cap(page, "light") === "J");
  await closeAll(page); await page.click("#pause-lobby");

  // 로컬 2P
  await openWin(page); await rebind(page, "p2", "light", "Numpad1"); await rebind(page, "p2", "right", "Numpad6");
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/controls-2p.png` });
  await closeAll(page);
  await page.evaluate(() => __T.startMode("1v1"));
  await page.waitForFunction(() => __T.phase === "Active");
  const sub = await page.textContent("#cb-sub");
  check("2P 안내 문구", sub.includes("Num 6") && sub.includes("Num 1") && !sub.includes("{"), sub);
  check("2P 새 키로 이동, 1P는 그대로", await moved(page, "Numpad6", "p2") > 20 && await moved(page, "d") > 20);
  await page.keyboard.press("Numpad1"); await sleep(60);
  check("2P 새 키로 공격", await page.evaluate(() => __T.p2.atkCd > 0));

  // 게임패드
  await page.evaluate(() => __T.startMode("AI"));
  await page.waitForFunction(() => __T.phase === "Active" && __T.mode === "AI" && __T.f.length === 2);
  await page.keyboard.press("Escape"); await page.click("#pause-settings"); await page.click("#set-controls"); await page.click('[data-slot="pad"]');
  check("패드 없음 안내", (await msg(page)).includes("연결"));
  await pad(page, 0); await sleep(120);
  check("패드 연결 감지", (await msg(page)).includes("1개"), await msg(page));
  await page.click('.kc-item[data-act="light"]'); await sleep(60); await pad(page, 0, 7); await sleep(80); await pad(page, 0); await sleep(60);
  check("평타를 RT로 바꿈", await cap(page, "light") === "RT", await msg(page));
  await page.click('.kc-item[data-act="heavy"]'); await sleep(60); await pad(page, 0, 9); await sleep(80);
  check("Start는 거절", await page.locator(".kc-msg.bad").count() === 1 && await page.evaluate(() => __T.paused), await msg(page));
  await pad(page, 0); await sleep(60);
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/controls-pad.png` });
  await page.keyboard.press("Escape"); await closeAll(page); await page.click("#pause-resume");
  const padHit = async b => {
    await page.waitForFunction(() => __T.f[0].atkCd <= 0 && __T.f[0].stun <= 0);
    await page.evaluate(() => { __T.f[1].x = 400; __T.f[0].hp = __T.f[0].maxHp; });
    await pad(page, 0, b); await sleep(60); const r = await page.evaluate(() => __T.f[0].atkCd > 0); await pad(page, 0); await sleep(40); return r;
  };
  check("패드: 새 버튼으로 공격, 옛 버튼은 멈춤", await padHit(7) && !await padHit(2));
  await page.evaluate(() => { window.__pads = []; });

  // 튜토리얼과 콤보 도전
  await page.evaluate(() => { CONTROLS.bind("p1", "light", "KeyU"); CONTROLS.bind("p1", "jump", "KeyW"); CONTROLS.bind("p1", "dash", "KeyL"); __T.tutorial(true); });
  check("튜토리얼 문구", (await page.textContent("#tut-msg")).includes("[W]"), await page.textContent("#tut-msg"));
  await page.evaluate(() => CONTROLS.bind("p1", "jump", "KeyI"));
  check("튜토리얼 도중에 바꿔도 따라옴", (await page.textContent("#tut-msg")).includes("[I]"));
  await page.evaluate(() => { __T.startMode("Lobby"); });
  await page.evaluate(() => COMBO.debug.start("Default"));
  const chips = () => page.evaluate(() => [...document.querySelectorAll(".ct-step b")].map(b => b.textContent).join(" "));
  const c1 = await chips();
  await page.evaluate(() => CONTROLS.bind("p1", "light", "KeyY"));
  const c2 = await chips();
  check("콤보 도전의 키 표시", /U/.test(c1) && /Y/.test(c2) && !/J/.test(c1), `${c1} -> ${c2}`);
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/combo.png` });
  await page.evaluate(() => COMBO.debug.startDemo()); await sleep(200); await page.keyboard.press("y"); await sleep(50);
  check("바꾼 키를 누르면 시범이 멈춤", await page.evaluate(() => !COMBO.debug.state.demo));
  check("실행 오류 없음", page.errors.length === 0, page.errors.join(" | "));

  // 망가진 저장값
  const broken = await open(browser, { save: { controls: { p1: { light: "KeyK", heavy: "KeyK", jump: 5, dash: "F5" }, pad: { light: 9, heavy: 0 } } } });
  check("망가진 저장값은 기본값으로", await broken.evaluate(() => JSON.stringify([CONTROLS.code("p1", "light"), CONTROLS.code("p1", "jump"), CONTROLS.pad().heavy]) === '["KeyJ","Space",3]'));

  // 4개 국어와 작은 화면
  for (const lang of ["ko", "en", "ja", "zh"]) for (const size of [{ width: 1100, height: 680 }, { width: 360, height: 640 }, { width: 740, height: 360 }]) {
    const p = await open(browser, { save: { lang }, size, touch: size.width < 1000 });
    await p.evaluate(() => { document.getElementById("btn-settings").click(); CONTROLS.open(); });
    const bad = await p.evaluate(() => {
      const out = [];
      for (const s of ["p1", "p2", "pad"]) {
        document.querySelector(`[data-slot="${s}"]`).click();
        for (const e of document.querySelectorAll("#controls-overlay button, .kc-msg, #controls-overlay > .px-win, #set-controls-row")) {
          const r = e.getBoundingClientRect();
          if (e.scrollWidth > e.clientWidth + 1 || r.left < 0 || r.right > innerWidth + 1) out.push(`${s}:${e.className || e.id}:${e.textContent.slice(0, 20)}`);
        }
      }
      if (/\{\w+\}|undefined/.test(document.getElementById("controls-overlay").textContent + document.getElementById("pause-keys").textContent)) out.push("빈 문구");
      return out;
    });
    check(`${lang} ${size.width}x${size.height} 글자가 넘치지 않음`, !bad.length && !p.errors.length, [...bad, ...p.errors].join(" | "));
    if (SHOTS && size.width < 1000) await p.screenshot({ path: `${SHOTS}/${lang}-${size.width}.png` });
    await p.context().close();
  }

  await browser.close();
  console.log(failed ? `\n${failed}개 실패` : "\n모두 통과");
  process.exit(failed ? 1 : 0);
})();
