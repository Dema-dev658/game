// 스토리 모드 테스트: 마을에서 말을 걸어 임무 19개를 끝까지 깨고, 엔딩과 동료들의 결말, 저장, 로비 구성을 확인한다.
// 나눠 돌리기: node tests/story.test.js play (처음부터 끝까지) / rest (나머지)
// 실행: npm i --no-save playwright && npx playwright install chromium && node tests/story.test.js
const fs = require("fs");
const http = require("http");
const path = require("path");
const { chromium } = require("playwright");

const WWW = path.join(__dirname, "..", "www");
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css" };
const KEY = "ArcadeFight2D_Standalone_v1";
const PART = process.argv[2] || "all", want = p => PART === "all" || PART === p;
let failed = 0;
const check = (name, ok, info = "") => { if (!ok) failed += 1; console.log(`${ok ? "PASS" : "FAIL"}  ${name}${info === "" ? "" : `  (${info})`}`); };
const sleep = ms => new Promise(r => setTimeout(r, ms));
const isOpen = (page, id) => page.evaluate(i => document.getElementById(i).classList.contains("open"), id);
const stored = page => page.evaluate(k => JSON.parse(localStorage.getItem(k) || "{}"), KEY);

(async () => {
  const srv = http.createServer((q, r) => {
    const name = decodeURIComponent(q.url.split("?")[0]), file = path.join(WWW, name);
    fs.readFile(file, (e, d) => {
      r.writeHead(e ? 404 : 200, { "Content-Type": TYPES[path.extname(file)] || "application/octet-stream" });
      if (name === "/cloud-config.js") return r.end("");
      if (name === "/engine.js") return r.end(String(d).replace(/\}\)\(\);\s*$/, "window.__T = { get mode(){return mode}, get phase(){return phase}, get f(){return fighters}, get stage(){return getStage().id}, get track(){return AUDIO.getTrack()}, get cs(){return csActive}, save, finishCutscene, finishMatchEnd };\n})();"));
      r.end(d);
    });
  });
  await new Promise(r => srv.listen(0, r));
  const url = `http://localhost:${srv.address().port}/index.html`;
  const browser = await chromium.launch();
  async function open(extra = {}, size = { width: 1280, height: 760 }) {
    const ctx = await browser.newContext({ viewport: size });
    await ctx.route(/^https:/, r => r.abort());
    const save = { lang: "ko", introSeen: true, tutorialDone: true, bgmMuted: true, sfxMuted: true, ...extra };
    await ctx.addInitScript(([k, v]) => { if (!localStorage.getItem(k)) localStorage.setItem(k, v); }, [KEY, JSON.stringify(save)]);
    const page = await ctx.newPage();
    await page.addInitScript(() => sessionStorage.setItem("skipSplash", "1"));
    page.errors = [];
    page.on("pageerror", e => page.errors.push(String(e)));
    page.on("console", m => { if (m.type() === "error" && /^\[/.test(m.text())) page.errors.push(m.text()); });
    await page.goto(url); await page.waitForSelector("#loading-screen.hide", { state: "attached" });
    return { page, ctx };
  }
  const skipTalk = async page => { for (let i = 0; i < 6 && await page.evaluate(() => __T.cs); i++) { await page.evaluate(() => __T.finishCutscene()); await sleep(40); } };
  // 말을 걸 상대 앞에 세우고 평타 키를 누른다
  async function talkTo(page, id) {
    await page.evaluate(i => { const n = __T.f.find(a => a.npc === i), p = __T.f.find(a => a.isPlayer); p.x = n.x - 20; p.vx = 0; }, id);
    await sleep(120); await page.keyboard.press("KeyJ"); await sleep(80);
  }
  const waitActive = page => page.waitForFunction(() => __T.phase === "Active", null, { timeout: 15000 });
  const killAll = page => page.evaluate(() => { for (const f of __T.f) if (f.team === "B") f.hp = 0; });

  if (want("rest")) { // 대사와 구성
    const { page, ctx } = await open();
    const bad = await page.evaluate(() => {
      const S = window.STORY, out = [], full = (o, n) => { for (const l of ["ko", "en", "ja", "zh"]) if (!o || !o[l]) out.push(`${n}.${l}`); };
      for (const [n, o] of [["ui", S.UI], ["name", S.NAMES]]) for (const [k, v] of Object.entries(o)) full(v, `${n}.${k}`);
      S.CHAPTERS.forEach((c, i) => { full(c[1], `ch${i}`); if (!window.GAME_DATA.STAGES.some(s => s.id === c[0])) out.push(`stage ${c[0]}`); });
      S.QUESTS.forEach((q, i) => { full(q.title, `q${i}`); for (const k of ["intro", "field", "outro", "last"]) (q[k] || []).forEach((l, j) => full(l[1], `q${i}.${k}.${j}`)); });
      S.AFTER.forEach((l, i) => full(l[1], `after${i}`));
      for (const [k, v] of Object.entries(S.CHAT)) v.forEach((o, i) => full(o, `chat.${k}.${i}`));
      if (S.QUESTS.length !== S.CHAPTERS.length * 2 + 3) out.push("quest count");
      S.QUESTS.forEach((q, i) => {
        (q.barks || []).concat(...(q.paths ? q.paths.list.map(p => p.barks || []) : [])).forEach((b, j) => b[2].forEach(l => full(l[1], `q${i}.bark${j}`)));
        for (const [k, v] of Object.entries(q.between || {})) v.forEach(l => full(l[1], `q${i}.between${k}`));
        if (q.paths) { full(q.paths.ask, `q${i}.ask`); q.paths.list.forEach((p, j) => full(p.label, `q${i}.path${j}`)); }
      });
      S.MORNING.forEach((l, i) => full(l[1], `morning${i}`));
      for (const [k, v] of Object.entries(S.TALES)) v.forEach(x => full(x[1], `tale.${k}.${x[0]}`));
      window.ENDINGS.DAWN.beats.forEach((b, i) => full(b.text, `dawn${i}`));
      return out;
    });
    check("모든 대사와 문구가 4개 국어로 있다", bad.length === 0, bad.join());
    check("처음에는 스토리 버튼이 장로가 기다린다고 알린다", (await page.textContent("#lbl-story-sub")) === "장로가 기다리고 있어요" && await page.locator("#m-story.call").count() === 1);
    await page.click("#m-play"); await sleep(100);
    const cards = await page.evaluate(() => [...document.querySelectorAll("#play-panel .mode-grid")].map(g => [...g.children].map(c => c.dataset.mode || c.id).filter(x => x !== "m-replay").join()));
    check("일반 모드가 사람들과 하기, 혼자 연습으로 나뉜다", cards.join("|") === "1v1,2v2,Friend|AI,Wave,m-dummy,Combo", cards.join("|"));
    await page.click("#diff-hard");
    check("난이도를 바로 고르고 저장된다", (await stored(page)).aiDifficulty === "hard" && await page.locator("#diff-hard.active").count() === 1 && await page.locator(".ai-diff .active").count() === 1);
    await page.click('[data-mode="AI"]'); await sleep(100);
    check("AI 대전이 시작된다", await page.evaluate(() => __T.mode) === "AI");
    check("페이지 오류 없음", page.errors.length === 0, page.errors[0] || "");
    await ctx.close();
  }
  if (want("play")) { // 처음부터 끝까지
    const { page, ctx } = await open({ equippedSkin: "GoldenChamp", ownedSkins: { Default: true, GoldenChamp: true }, selectedStage: "SkyTemple" });
    await page.click("#m-story"); await sleep(150);
    const s0 = await page.evaluate(() => ({ skin: __T.f.find(a => a.isPlayer).skinId, npc: __T.f.filter(a => a.npc).map(a => a.npc).join(), stage: __T.stage, tag: document.getElementById("mode-tag").textContent }));
    check("장착한 파이터와 상관없이 기본 파이터로 마을에서 시작한다", s0.skin === "Default" && s0.npc === "elder,kid" && s0.stage === "MidnightStreet" && /기본 파이터/.test(s0.tag), JSON.stringify(s0));
    await talkTo(page, "kid");
    check("임무를 줄 사람이 아니면 잡담만 한다", await page.evaluate(() => __T.cs) && await page.textContent("#cs-speaker") === "마을 아이");
    await skipTalk(page);
    check("잡담 뒤에도 마을에 있다", await page.evaluate(() => STORY.inHub() && __T.phase === "Active"));

    await page.evaluate(() => { const p = __T.f.find(a => a.isPlayer); p.x = 40; p.facing = 1; });
    await page.keyboard.down("KeyD"); await sleep(260); await page.keyboard.up("KeyD"); await sleep(80);
    await page.keyboard.press("KeyJ"); await sleep(80);
    check("걸어가서 J를 누르면 장로와 대화한다", await page.textContent("#cs-speaker") === "마을 장로" && /하늘에서 떨어진 사람/.test(await page.textContent("#cs-chap")));
    await skipTalk(page); await waitActive(page);
    await page.evaluate(() => { __T.f.find(a => a.isPlayer).hp = 0; });
    await page.waitForSelector("#story-choice.open", { timeout: 8000 });
    check("지면 다시 도전, 난이도 낮추기, 마을 중에서 고른다", await page.locator("#story-choice button").count() === 3);
    await sleep(300); await page.keyboard.press("ArrowDown"); await page.keyboard.press("Enter"); await sleep(100);
    check("난이도를 낮춰 다시 시작한다", (await stored(page)).aiDifficulty === "easy" && await page.evaluate(() => !STORY.inHub()));
    await skipTalk(page); await waitActive(page);
    await page.click("#btn-lobby"); await sleep(100);
    check("로비로 나가면 스토리 화면이 사라진다", !await isOpen(page, "story-panel") && await page.evaluate(() => __T.f.find(a => a.isPlayer).skinId) === "GoldenChamp" && await page.evaluate(() => __T.stage) === "SkyTemple");
    await page.click("#m-story"); await sleep(100);

    const log = [], stages = new Set(), N = await page.evaluate(() => STORY.LAST);
    let coins = (await stored(page)).coins, paid = 0;
    for (let q = 0; q < N; q++) {
      const info = await page.evaluate(i => ({ giver: STORY.QUESTS[i].giver, goal: STORY.QUESTS[i].goal || "beat", waves: (STORY.QUESTS[i].paths && STORY.QUESTS[i].paths.list[0].waves || STORY.QUESTS[i].waves).length, coins: STORY.QUESTS[i].coins, paths: !!STORY.QUESTS[i].paths, last: !!STORY.QUESTS[i].last, between: STORY.QUESTS[i].between ? 1 : 0 }), q);
      if (!await page.evaluate(g => __T.f.some(a => a.npc === g), info.giver)) { log.push(`q${q} no giver`); break; }
      const art = await page.evaluate(() => STORY.artOf("MidnightStreet"));
      if (art !== (q >= 15 ? "MidnightStreetDark" : "MidnightStreet")) log.push(`q${q} village ${art}`);
      await talkTo(page, info.giver); await skipTalk(page);
      if (info.paths) { await page.waitForSelector("#story-choice.open"); await sleep(300); await page.keyboard.press("Enter"); await sleep(80); await skipTalk(page); }
      await waitActive(page);
      stages.add(await page.evaluate(() => __T.stage));
      await page.evaluate(() => { __T.f.find(a => a.isPlayer).invuln = 1e9; });
      if (info.goal === "collect") {
        await killAll(page); await sleep(200);
        if (await page.evaluate(() => __T.phase) !== "Active") log.push("collect ended early");
        for (const x of [-430, 440]) { await page.evaluate(v => { __T.f.find(a => a.isPlayer).x = v; }, x); await sleep(150); }
        await page.evaluate(() => { const p = __T.f.find(a => a.isPlayer); p.x = 60; }); await page.keyboard.press("Space");
      } else if (info.goal === "survive") {
        await killAll(page); await sleep(2600);
        if (!await page.evaluate(() => __T.f.some(f => f.team === "B" && f.hp > 0))) log.push("survive: no new enemies");
        await page.waitForFunction(() => __T.phase === "Over", null, { timeout: 60000 });
      } else if (info.goal === "light") {
        for (const [n, x] of [[1, -400], [2, 20], [3, 400]]) {
          await page.waitForFunction(([v, k]) => { const p = __T.f.find(a => a.isPlayer); if (Math.abs(p.x - v) > 40) p.x = v; const m = /([0-9]) \/ 3/.exec(document.querySelector(".st-goal").textContent); return __T.phase === "Over" || (m && +m[1] >= k); }, [x, n], { timeout: 15000 }).catch(() => log.push(`q${q} light ${n}`));
        }
      } else if (info.goal === "cheer") {
        for (let i = 0; i < 40 && await page.evaluate(() => __T.phase === "Active"); i++) { await page.evaluate(() => { __T.save.stats.parries += 1; }); await sleep(60); }
        if (!await page.evaluate(() => __T.f.some(f => f.team === "B" && f.hp > 0))) log.push("cheer: foe fell");
      } else if (info.goal === "parry") {
        await page.evaluate(() => { __T.save.stats.parries += 3; });
      } else for (let w = 0; w < info.waves; w++) {
        await killAll(page); await sleep(300);
        if (info.between && w === 1) { if (!await page.evaluate(() => __T.cs)) log.push(`q${q} no between talk`); await skipTalk(page); }
        if (w < info.waves - 1 && !await page.evaluate(() => __T.phase === "Active" && __T.f.some(f => f.team === "B" && f.hp > 0))) log.push(`q${q} wave ${w + 1} missing`);
      }
      await page.waitForFunction(() => __T.phase === "Over", null, { timeout: 8000 }).catch(() => { log.push(`q${q} not won`); console.log(log.join("; ")); });
      const s = await stored(page); paid += info.coins;
      if (s.story.q !== q + 1) log.push(`q${q} saved ${s.story.q}`);
      if (q === 11) { // 화염 오니: 엔딩을 보고 마을로 돌아온다
        await page.waitForFunction(() => __T.cs, null, { timeout: 8000 }); await skipTalk(page); await sleep(100);
        check("화염 오니를 이기면 기본 파이터의 엔딩이 나온다", await isOpen(page, "ending"));
        await page.keyboard.press("Escape"); await sleep(700); await page.keyboard.press("Escape"); await sleep(200);
        const s = await stored(page);
        check("엔딩과 칭호, 보상이 저장된다", s.endings.Default === true && s.stats.storyClears === 1 && s.ownedTitles.StoryHero === true && s.coins >= coins + paid, `${coins} -> ${s.coins}, 임무 보상 ${paid}`);
        check("장착한 파이터와 고른 스테이지는 그대로다", s.equippedSkin === "GoldenChamp" && s.selectedStage === "SkyTemple");
        check("엔딩 뒤에는 마을로 돌아와 인사를 나눈다", await page.evaluate(() => STORY.inHub() && __T.cs)); await skipTalk(page);
      } else if (info.goal === "eclipse") { // 진짜 결말: 아침이 온 마을로 돌아온다
        await page.waitForFunction(() => __T.cs, null, { timeout: 8000 }); await skipTalk(page); await sleep(100);
        check("일식 마왕을 이기면 진짜 결말이 나온다", await isOpen(page, "ending") && /dawn/.test(await page.evaluate(() => ENDINGS.scene())));
        await page.keyboard.press("Escape"); await sleep(700);
        check("진짜 결말의 마지막 화면이 나온다", await page.textContent("#ed-title") === "처음 맞는 아침");
        await page.keyboard.press("Escape"); await sleep(200);
        check("마을에 아침이 오고 인사를 나눈다", await page.evaluate(() => STORY.inHub() && __T.cs && STORY.artOf("MidnightStreet") === "MidnightStreetDawn")); await skipTalk(page);
      } else if (info.last) { // 싸움터에서 이야기를 나누고 마을로 돌아온다
        await page.waitForFunction(() => __T.cs && !STORY.inHub(), null, { timeout: 8000 }).catch(() => log.push(`q${q} no last`)); await skipTalk(page); await sleep(60);
        if (!await page.evaluate(() => STORY.inHub())) log.push(`q${q} not home`);
        await skipTalk(page);
      } else {
        await page.waitForSelector("#win-quote.open", { timeout: 6000 }); await sleep(500); await page.keyboard.press("Enter"); await sleep(120);
        if (!await page.evaluate(() => STORY.inHub() && __T.cs)) log.push(`q${q} no outro`);
        await skipTalk(page);
      }
    }
    check("임무 19개를 차례로 깰 수 있다", log.length === 0, log.join("; "));
    check("스테이지 7곳을 모두 지난다", stages.size === 7, [...stages].join());
    let s;
    check("동료가 모두 마을에 모여 있다", await page.evaluate(() => __T.f.filter(a => a.npc).length) === 10);

    // 다른 파이터의 결말
    const seen = [];
    for (const npc of ["elder", "CyberNinja", "ShadowBrawler", "MechaBoxer", "ThunderMonk", "FrostKnight", "CrimsonStriker", "GoldenChamp", "TideWrestler"]) {
      await talkTo(page, npc); await skipTalk(page); await page.waitForSelector("#story-choice.open"); await sleep(300);
      await page.keyboard.press("Enter"); await sleep(100); await skipTalk(page); await waitActive(page);
      const skin = await page.evaluate(() => __T.f.find(a => a.isPlayer).skinId);
      await killAll(page); await page.waitForSelector("#ending.open", { timeout: 9000 });
      await page.keyboard.press("Escape"); await sleep(700); await page.keyboard.press("Escape"); await sleep(150);
      if ((await stored(page)).endings[skin] && await page.evaluate(() => STORY.inHub() && __T.phase === "Active")) seen.push(skin);
    }
    check("마을 사람 9명으로 결말을 모두 볼 수 있다", new Set(seen).size === 9, seen.join());
    check("결말 10개가 다 모인다", /10 \/ 10/.test(await page.textContent("#story-panel .st-goal")), await page.textContent("#story-panel .st-goal"));

    // 모험 일지
    coins = (await stored(page)).coins;
    await page.click("#story-panel .px-btn"); await sleep(300);
    check("모험 일지에서 끝낸 임무 19개를 다시 할 수 있다", await page.locator("#story-choice .st-row.done").count() === 19);
    await page.locator("#story-choice .st-row.done").nth(2).click(); await sleep(100); await skipTalk(page); await waitActive(page);
    await killAll(page); await page.waitForSelector("#win-quote.open", { timeout: 6000 }); await sleep(500); await page.keyboard.press("Enter"); await sleep(150);
    s = await stored(page);
    check("다시 한 임무는 보상도 진행도 바꾸지 않는다", s.coins === coins && s.story.q === 19 && await page.evaluate(() => STORY.inHub() && !__T.cs), `${coins} -> ${s.coins}`);
    await page.click("#story-panel .px-btn"); await sleep(300); await page.locator("#story-choice .st-row").first().click(); await sleep(200);
    check("일지에서 오프닝을 다시 볼 수 있다", await isOpen(page, "opening"));
    await page.keyboard.press("Escape"); await sleep(100);
    check("오프닝이 끝나면 마을로 돌아온다", await page.evaluate(() => STORY.inHub() && __T.phase === "Active"));
    check("페이지 오류 없음", page.errors.length === 0, page.errors[0] || "");
    await ctx.close();
  }
  if (want("rest")) { // 등불을 지키지 못하면 지고, 싸움 중에는 목소리가 들린다
    const { page, ctx } = await open({ story: { q: 15, ends: {}, back: true } });
    await page.click("#m-story"); await sleep(150);
    await talkTo(page, "kid"); await skipTalk(page); await page.waitForSelector("#story-choice.open"); await sleep(300);
    check("8장을 시작하기 전에 함께 갈 동료를 고른다", await page.locator("#story-choice button").count() === 4);
    await page.keyboard.press("ArrowDown"); await page.keyboard.press("Enter"); await sleep(100); await skipTalk(page); await waitActive(page); await sleep(200);
    check("고른 동료와 아이가 함께 나온다", await page.evaluate(() => __T.f.filter(a => a.team === "A").map(a => a.npc || a.skinId).join()) === "Default,CrimsonStriker,kid", await page.evaluate(() => __T.f.filter(a => a.team === "A").map(a => a.npc || a.skinId).join()));
    check("싸움 중에 아이의 목소리가 들린다", await isOpen(page, "story-bark") && /등불/.test(await page.textContent("#story-bark")));
    await page.evaluate(() => { __T.f.find(a => a.npc === "kid").hp = 0; });
    await page.waitForSelector("#story-choice.open", { timeout: 8000 });
    check("아이가 쓰러지면 등불이 꺼졌다고 알린다", /등불이 꺼졌다/.test(await page.textContent("#story-choice")) && !await isOpen(page, "story-bark"));
    check("페이지 오류 없음", page.errors.length === 0, page.errors[0] || "");
    await ctx.close();
  }
  if (want("rest")) { // 작은 화면에서도 창이 넘치지 않는지
    for (const [n, size] of [["세로 휴대폰", { width: 360, height: 640 }], ["가로 휴대폰", { width: 740, height: 360 }], ["큰 화면", { width: 1920, height: 1080 }], ["낮은 창", { width: 1100, height: 620 }]]) for (const lang of ["ko", "en"]) {
      const { page, ctx } = await open({ lang, story: { q: 7, ends: {} } }, size);
      const over = await page.evaluate(async () => {
        const out = [], inside = (sel, n) => { const r = document.querySelector(sel).getBoundingClientRect(); if (r.width === 0 || r.left < -1 || r.right > innerWidth + 1 || r.top < -1 || r.bottom > innerHeight + 1) out.push(`${n} ${Math.round(r.left)},${Math.round(r.top)},${Math.round(r.right)},${Math.round(r.bottom)}`); };
        const wait = ms => new Promise(r => setTimeout(r, ms));
        document.getElementById("m-account").style.display = "";
        const menu = document.getElementById("side-menu").getBoundingClientRect(), lobby = document.getElementById("top-right").getBoundingClientRect(); inside("#side-menu", "menu");
        if (menu.top < lobby.bottom) out.push(`menu ${Math.round(menu.top)} < top ${Math.round(lobby.bottom)}`);
        document.getElementById("m-play").click(); await wait(60); inside("#play-panel", "play"); document.getElementById("close-play").click();
        document.getElementById("m-story").click(); await wait(120); inside("#story-panel", "panel");
        document.querySelector("#story-panel .px-btn").click(); await wait(60); inside("#story-choice > .px-win", "journal");
        return out;
      });
      check(`${n} ${lang}: 모든 창이 화면 안에 있다`, over.length === 0 && page.errors.length === 0, over.join(" / ") + (page.errors[0] || ""));
      await ctx.close();
    }
  }
  await browser.close(); srv.close();
  console.log(failed ? `\n${failed} FAILED` : "\nALL PASSED");
  process.exit(failed ? 1 : 0);
})();
