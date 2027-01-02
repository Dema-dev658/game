// 전체 기능 점검(2027-01-02)에서 고친 것들이 다시 고장 나지 않는지 확인한다.
// 실행: npm i --no-save playwright && npx playwright install chromium && node tests/checkup.test.js
const fs = require("fs"), path = require("path");
const { pathToFileURL } = require("url");
const { chromium } = require("playwright");

const WWW = path.join(__dirname, "..", "www");
let failed = 0;
const check = (name, ok, info = "") => { if (!ok) failed += 1; console.log(`${ok ? "PASS" : "FAIL"}  ${name}${info === "" ? "" : `  (${info})`}`); };

async function open(browser, save = {}) {
  const page = await (await browser.newContext({ viewport: { width: 1280, height: 720 } })).newPage();
  page.errors = [];
  page.on("pageerror", e => page.errors.push(String(e)));
  await page.addInitScript(s => { sessionStorage.setItem("skipSplash", "1"); sessionStorage.setItem("openingSeen", "1"); localStorage.setItem("ArcadeFight2D_Standalone_v1", JSON.stringify({ lang: "ko", tutorialDone: true, introSeen: true, ...s })); }, save);
  await page.route("https://**", r => r.abort());
  await page.route("**/cloud-config.js", r => r.fulfill({ contentType: "text/javascript", body: "" }));
  await page.route("**/engine.js", r => {
    const src = fs.readFileSync(path.join(WWW, "engine.js"), "utf8"), end = src.lastIndexOf("})();");
    const hook = "GIMMICK.step = () => {}; window.__T = { get mode(){return mode}, get phase(){return phase}, set phase(v){phase=v}, get f(){return fighters}, get step(){return tutStep}, set step(v){tutStep=v}, save, startMode, startLobby, startTraining, startOpeningStoryTutorial, openShop, finishCutscene };\n";
    r.fulfill({ contentType: "text/javascript", body: src.slice(0, end) + hook + src.slice(end) });
  });
  await page.goto(pathToFileURL(path.join(WWW, "index.html")).href);
  await page.waitForFunction(() => window.__T && document.getElementById("loading-screen").classList.contains("hide"));
  return page;
}

(async () => {
  const browser = await chromium.launch();
  const p = await open(browser, { bgmMuted: true, sfxMuted: true, bgmVol: 3, stats: { wins: 1, maxCombo: 30 }, ownedTitles: {} });

  // 튜토리얼 2단계: 닿지 않는 거리에서는 다가가라는 안내
  await p.evaluate(() => { __T.startOpeningStoryTutorial(true); });
  await p.waitForTimeout(300);
  await p.evaluate(() => { if (document.getElementById("cutscene-overlay").classList.contains("open")) __T.finishCutscene(); });
  await p.waitForFunction(() => __T.phase === "Active");
  await p.evaluate(() => { __T.step = 1; });
  await p.waitForTimeout(150);
  check("멀면 다가가라고 알려 준다", /바짝 다가간/.test(await p.textContent("#tut-msg")), await p.textContent("#tut-msg"));
  await p.evaluate(() => { const a = __T.f.find(f => f.isPlayer), d = __T.f.find(f => f.isDummy); a.x = d.x - 90; a.facing = 1; });
  await p.waitForTimeout(150);
  check("가까우면 공격하라고 한다", /3회 공격/.test(await p.textContent("#tut-msg")));
  const hp = await p.evaluate(() => __T.f.find(f => f.isDummy).hp);
  await p.keyboard.press("KeyJ"); await p.waitForTimeout(250);
  check("그 거리에서 평타가 맞는다", /1 \/ 3/.test(await p.textContent("#tut-prog")), `${hp}`);

  // 혼자 연습에서 Esc
  await p.evaluate(() => __T.startTraining());
  check("혼자 연습 시작", await p.evaluate(() => LOBBY.training()));
  await p.click("#btn-settings").catch(() => {});
  await p.keyboard.press("Escape"); await p.waitForTimeout(80);
  check("설정을 닫는 Esc는 연습을 끝내지 않는다", await p.evaluate(() => LOBBY.training() && !document.getElementById("settings-overlay").classList.contains("open")));
  await p.keyboard.press("Escape"); await p.waitForTimeout(80);
  check("Esc로 마을에 돌아간다", await p.evaluate(() => __T.mode === "Lobby" && !LOBBY.training()));

  // 설정 초기화는 음소거도 푼다
  await p.evaluate(() => document.getElementById("set-reset").click());
  check("초기화하면 소리가 다시 난다", await p.evaluate(() => !__T.save.bgmMuted && !__T.save.sfxMuted && !AUDIO.isBGMMuted() && !AUDIO.isSFXMuted() && __T.save.bgmVol === 14));

  // 이미 조건을 채운 칭호
  await p.evaluate(() => __T.openShop("Inventory"));
  check("조건을 채운 칭호는 보관함을 열면 풀려 있다", await p.evaluate(() => window.GAME_DATA.TITLES.filter(t => (__T.save.stats[t.stat] || 0) >= t.target).every(t => __T.save.ownedTitles[t.id])));
  await p.keyboard.press("Escape");

  // 새 상대는 방금 상대와 다르다
  const foes = await p.evaluate(() => { const a = []; for (let i = 0; i < 40; i++) { __T.startMode("AI"); a.push(__T.f.find(f => !f.isPlayer).skinId); } return a; });
  check("새 상대는 늘 다른 파이터", foes.every((f, i) => !i || f !== foes[i - 1]) && new Set(foes).size > 5, `${new Set(foes).size}명`);
  check("AI 대전에는 일시정지 단추가 있다", await p.isVisible("#btn-pause"));

  // 대전 카드에 내 파이터가 두 번 나오지 않는다
  const drawn = await p.evaluate(() => {
    __T.startLobby(); __T.save.equippedSkin = "CrimsonStriker";
    LOBBY.paintCards();
    const P = CanvasRenderingContext2D.prototype, orig = P.drawImage, card = document.querySelector('.mode-card[data-mode="1v1"] canvas'), seen = new Set();
    P.drawImage = function (img, ...a) { if (this.canvas === card) seen.add(img.src || img); return orig.call(this, img, ...a); };
    LOBBY.paintCards();
    P.drawImage = orig;
    return card ? seen.size : 0;
  });
  check("대전 카드의 두 파이터가 다르다", drawn === 2, `${drawn}명`);

  // 스토리 마을: 두 사람 사이에서 아이가 조금 더 가까워도 임무를 줄 사람과 먼저 이야기하고, 누를 키를 바르게 알려 준다
  const s = await open(browser, { story: { q: 0, ends: {}, back: 0 } });
  await s.evaluate(() => { const o = STORY.QUESTS[0].giver; window.__giver = o; document.querySelector('#side-menu [data-act="story"], #m-story')?.click(); });
  await s.waitForFunction(() => STORY.inHub(), null, { timeout: 8000 }).catch(() => {});
  for (let i = 0; i < 30 && await s.evaluate(() => document.getElementById("cutscene-overlay").classList.contains("open")); i++) { await s.evaluate(() => __T.finishCutscene()); await s.waitForTimeout(150); }
  const other = await s.evaluate(() => {
    const g = __T.f.find(f => f.npc === __giver), o = __T.f.find(f => f.npc && f !== g), me = __T.f.find(f => f.isPlayer);
    if (!g || !o) return ""; o.x = g.x + 95; me.x = g.x + 50; me.vx = 0; return o.npc;
  });
  await s.waitForTimeout(80); await s.keyboard.press("KeyJ"); await s.waitForTimeout(200);
  const hub = await s.evaluate(() => [document.getElementById("cs-chap").textContent, document.getElementById("cs-speaker").textContent, document.getElementById("cs-next-hint").textContent, document.getElementById("cutscene-overlay").classList.contains("open")]);
  check("임무를 줄 사람이 먼저다", !!other && hub[3], `${other} / ${hub[0]} / ${hub[1]}`);
  check("마을 대화 안내에는 평타 키가 나온다", hub[2].startsWith("[J /"), hub[2]);

  check("오류가 없다", !p.errors.length && !s.errors.length, [...p.errors, ...s.errors].join(" | "));
  await browser.close();
  console.log(failed ? `\n${failed}개 실패` : "\n모두 통과");
  process.exit(failed ? 1 : 0);
})();
