// 온라인 대전 E2E 테스트: 로컬 시그널링 서버와 브라우저 두 개로 실제 P2P 대전을 진행한다.
// 실행: npm i --no-save peer@1 playwright && npx playwright install chromium && node tests/online.test.js
const fs = require("fs");
const path = require("path");
const { pathToFileURL } = require("url");
const { chromium } = require("playwright");
const { PeerServer } = require("peer");

const WWW = path.join(__dirname, "..", "www");
const PORTS = { fast: 9321, lag: 9331, rooms: 9341, skills: 9351, team: 9361, party: 9371, throws: 9381, cancels: 9431 };
const SHOTS = process.env.SHOTS;
const sleep = ms => new Promise(r => setTimeout(r, ms));
let failed = 0;
const check = (name, ok, info = "") => {
  if (!ok) failed += 1;
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}${info === "" ? "" : `  (${info})`}`);
};
async function until(page, fn, ms = 15000) {
  try { await page.waitForFunction(fn, null, { timeout: ms }); return true; } catch (_) { return false; }
}

async function openClient(browser, { skin, delay = 0, port }) {
  const ctx = await browser.newContext({ viewport: { width: 1100, height: 680 } });
  const page = await ctx.newPage();
  await page.addInitScript(() => sessionStorage.setItem("skipSplash", "1"));
  page.errors = [];
  page.on("pageerror", e => page.errors.push(String(e)));
  page.on("console", m => { if (m.text().includes("[GameLoop]")) page.errors.push(m.text()); });
  await page.addInitScript(({ skin, delay, port }) => {
    window.NET_CONFIG = { host: "127.0.0.1", port, path: "/", secure: false, config: { iceServers: [] } };
    localStorage.setItem("ArcadeFight2D_Standalone_v1", JSON.stringify({ lang: "ko", tutorialDone: true, introSeen: true, equippedSkin: skin, ownedSkins: { [skin]: true }, bgmMuted: true, sfxMuted: true }));
    if (delay) {
      const send = RTCDataChannel.prototype.send;
      let last = 0;
      RTCDataChannel.prototype.send = function (d) {
        const at = Math.max(last, performance.now() + delay + Math.random() * delay * 0.4);
        last = at;
        setTimeout(() => { if (this.readyState === "open") send.call(this, d); }, at - performance.now());
      };
    }
  }, { skin, delay, port });
  await page.route("**/cloud-config.js", r => r.fulfill({ contentType: "text/javascript", body: "" })); // 로그인 화면 없이 시작
  await page.route("**/engine.js", async route => {
    const src = fs.readFileSync(path.join(WWW, "engine.js"), "utf8");
    const end = src.lastIndexOf("})();");
    // 기믹은 gimmicks.test.js에서 따로 확인하고, 여기서는 체력 비교를 흔들지 않게 끈다
    const hook = "GIMMICK.step = () => {}; window.__T = { get mode(){return mode}, get phase(){return phase}, get net(){return net}, get f(){return fighters}, get wins(){return [p1Wins,p2Wins]}, set time(v){roundTimer=v}, save };\n";
    await route.fulfill({ contentType: "text/javascript", body: src.slice(0, end) + hook + src.slice(end) });
  });
  await page.route("https://api.github.com/**", r => r.abort());
  await page.goto(pathToFileURL(path.join(WWW, "index.html")).href);
  await until(page, () => window.__T && __T.mode === "Lobby" && document.getElementById("loading-screen").classList.contains("hide"));
  return page;
}
const openMode = async (p, m) => { await p.click("#m-play"); await p.click(`[data-mode="${m}"]`); };
const openMM = p => openMode(p, "1v1");
const statusHas = (p, text, ms) => p.waitForFunction(x => document.getElementById("mm-status").textContent.includes(x), text, { timeout: ms || 15000 }).then(() => true, () => false);
const prompted = (p, ms) => until(p, () => document.getElementById("mm-actions").style.display === "flex", ms);
const active = p => until(p, () => __T.mode === "Online" && __T.phase === "Active");
const state = p => p.evaluate(() => ({ mode: __T.mode, phase: __T.phase, wins: __T.wins, f: __T.f.map(a => ({ x: a.x, y: a.y, hp: a.hp, ult: a.ult, skin: a.skinId, name: a.name })) }));
const setHp = (host, mine, opp) => host.evaluate(([m, o]) => { __T.f[0].hp = m; __T.f[1].hp = o; }, [mine, opp]);
// 부하가 크면 게임이 느리게 돌아 보정이 늦게 끝난다. 정해진 시각에 한 번 재지 않고, 두 번 연달아 맞을 때까지 기다린다.
// 정말 어긋났다면 저절로 맞지 않으므로 제한 시간 뒤에 실패한다.
async function settled(measure, ok, ms = 6000) {
  let streak = 0, v = await measure();
  for (const end = Date.now() + ms; Date.now() < end; v = await measure()) {
    streak = ok(v) ? streak + 1 : 0;
    if (streak === 2) break;
    await sleep(250);
  }
  return v;
}
const settledDrift = (a, b) => settled(() => drift(a, b), d => d < 15);
async function drift(a, b) {
  const [x, y] = await Promise.all([state(a), state(b)]);
  return Math.max(Math.abs(x.f[0].x + y.f[1].x), Math.abs(x.f[1].x + y.f[0].x));
}
async function approach(p) {
  const key = await p.evaluate(() => (__T.f[1].x > __T.f[0].x ? "d" : "a"));
  await p.keyboard.down(key);
  await until(p, () => Math.abs(__T.f[0].x - __T.f[1].x) < 80, 5000);
  await p.keyboard.up(key);
}

async function fight(browser, delay, port) {
  console.log(`\n== 자동 매칭 대전 (편도 지연 ${delay}ms) ==`);
  const a = await openClient(browser, { skin: "InkRonin", delay, port });
  const b = await openClient(browser, { skin: "CyberNinja", delay, port });
  await openMM(a); await sleep(700); await openMM(b);
  check("두 명이 자동으로 매칭되어 라운드 시작", (await active(a)) && (await active(b)));
  const [host, guest] = (await a.evaluate(() => __T.net.host)) ? [a, b] : [b, a];
  const sa = await state(a), sb = await state(b);
  check("서로의 캐릭터가 보임", sa.f[1].skin === "CyberNinja" && sb.f[1].skin === "InkRonin");
  check("상대 이름이 전달됨", sa.f[1].name === sb.f[0].name && sb.f[1].name === sa.f[0].name, sa.f[1].name);

  const x0 = (await state(guest)).f[0].x;
  await guest.keyboard.down("d");
  await guest.waitForFunction(x => __T.f[0].x - x > 60, x0, { timeout: 3000 }).catch(() => {});
  await guest.keyboard.up("d");
  const x1 = (await state(guest)).f[0].x;
  check("게스트 입력이 즉시 움직임에 반영", x1 - x0 > 60, `${Math.round(x1 - x0)}px`);
  await guest.keyboard.press("Space"); await sleep(1200 + delay * 4);
  const d1 = await settledDrift(host, guest);
  check("이동과 점프 뒤 위치 일치", d1 < 15, `차이 ${d1.toFixed(1)}px`);

  await approach(guest); await sleep(300);
  if (SHOTS) { await host.screenshot({ path: `${SHOTS}/host-${delay}.png` }); await guest.screenshot({ path: `${SHOTS}/guest-${delay}.png` }); }
  await guest.keyboard.press("j"); await sleep(300 + delay * 3);
  let h = await state(host), g = await state(guest);
  check("게스트 공격이 양쪽 체력에 반영", h.f[0].hp < 100 && h.f[0].hp === g.f[1].hp, `${h.f[0].hp}/${g.f[1].hp}`);
  await approach(host); await sleep(300);
  await host.keyboard.press("k"); await sleep(400 + delay * 3);
  h = await state(host); g = await state(guest);
  check("호스트 공격이 양쪽 체력에 반영", g.f[0].hp < 100 && h.f[1].hp === g.f[0].hp, `${h.f[1].hp}/${g.f[0].hp}`);

  for (let i = 0; i < 30; i++) {
    const p = Math.random() < 0.5 ? host : guest;
    await p.keyboard.press(["j", "k", "Space", "Shift", "j"][Math.floor(Math.random() * 5)]);
    const dir = Math.random() < 0.7 ? "d" : "a";
    await p.keyboard.down(dir); await sleep(90); await p.keyboard.up(dir);
    if (i % 6 === 0) await setHp(host, 100, 100);
  }
  await sleep(1500 + delay * 4);
  const d2 = await settledDrift(host, guest);
  h = await state(host); g = await state(guest);
  check("난타전 뒤 위치 일치", d2 < 15, `차이 ${d2.toFixed(1)}px`);
  check("난타전 뒤 체력과 게이지 일치", h.f[0].hp === g.f[1].hp && h.f[1].hp === g.f[0].hp && h.f[0].ult === g.f[1].ult && h.f[1].ult === g.f[0].ult);

  // 라운드 1: 게스트 승 / 라운드 2: 시간 초과 무승부 / 라운드 2 재경기와 3: 게스트 승으로 종료
  await approach(guest); await setHp(host, 1, 100); await sleep(600 + delay * 2);
  await guest.keyboard.press("j"); await sleep(500 + delay * 3);
  h = await state(host); g = await state(guest);
  check("게스트가 1라운드 승리", h.wins.join() === "0,1" && g.wins.join() === "1,0", `${h.wins} | ${g.wins}`);
  check("2라운드 시작", (await active(host)) && (await active(guest)));
  await host.evaluate(() => { __T.time = 1; });
  const drawn = () => document.getElementById("cb-title").textContent.startsWith("DRAW") && __T.phase === "Over";
  await Promise.all([until(host, drawn, 6000), until(guest, drawn, 6000)]);
  h = await state(host); g = await state(guest);
  check("동일 체력 시간 초과는 무승부", h.phase === "Over" && g.phase === "Over" && h.wins.join() === "0,1" && g.wins.join() === "1,0");
  check("무승부 뒤 재경기 시작", (await active(host)) && (await active(guest)));
  await sleep(300);
  await guest.evaluate(() => { const r = MATCH_STATS.of(__T.f[0]); r.ko = 9; r.combo = 99; }); // 게스트의 기록이 어긋나도 결과 화면은 호스트의 기록을 따른다
  await setHp(host, 1, 100); await sleep(200 + delay * 2);
  await approach(guest); await guest.keyboard.press("j"); await sleep(500 + delay * 3);
  const text = p => p.evaluate(() => document.getElementById("cb-title").textContent);
  check("최종 승패가 양쪽에 맞게 표시", (await text(guest)) === "VICTORY!" && (await text(host)) === "DEFEAT", `${await text(guest)} / ${await text(host)}`);
  check("승리 기록은 이긴 쪽에만", (await guest.evaluate(() => __T.save.stats.wins)) === 1 && (await host.evaluate(() => __T.save.stats.wins)) === 0);
  // 승리 아웃트로와 온라인 재대결
  check("양쪽에 아웃트로가 나온다", (await until(host, () => OUTRO.isOpen(), 5000)) && (await until(guest, () => OUTRO.isOpen(), 5000)));
  const sub = p => p.evaluate(() => document.querySelector('.ot-btn[data-id="again"] small').textContent);
  const mvp = p => p.evaluate(() => { const c = document.querySelector(".ot-card.mvp"); return [c.querySelector(".ot-name").textContent, c.querySelector(".ot-tags span").textContent, c.querySelectorAll(".ot-cells b")[0].textContent].join(); });
  const [mh, mg] = [await mvp(host), await mvp(guest)];
  check("양쪽이 같은 MVP를 본다", mh.split(",")[0] === mg.split(",")[0] && mh.includes("온라인") && mg.includes("나") && mh.split(",")[2] === mg.split(",")[2], `${mh} | ${mg}`);
  await Promise.all([host, guest].map(p => p.evaluate(() => OUTRO.skip()))); await sleep(500);
  await guest.click('.ot-btn[data-id="again"]');
  check("한쪽이 누르면 상대에게 알린다", await until(host, () => /1\/2/.test(document.querySelector('.ot-btn[data-id="again"] small').textContent), 3000), await sub(host));
  await sleep(3600);
  check("답을 기다리는 동안 나가지 않는다", (await host.evaluate(() => OUTRO.isOpen())) && (await guest.evaluate(() => OUTRO.isOpen())));
  await host.click('.ot-btn[data-id="again"]');
  check("둘 다 누르면 바로 재대결", (await until(host, () => !OUTRO.isOpen() && __T.phase === "Active" && __T.mode === "Online", 8000)) && (await until(guest, () => !OUTRO.isOpen() && __T.phase === "Active", 8000)));
  check("재대결은 0:0부터", (await state(host)).wins.join() === "0,0" && (await state(guest)).wins.join() === "0,0");
  for (let i = 0; i < 2; i++) { await active(host); await active(guest); await sleep(300); await host.evaluate(() => { __T.f[1].hp = 0; }); await until(host, () => __T.phase !== "Active", 4000); }
  await Promise.all([host, guest].map(p => until(p, () => OUTRO.isOpen(), 6000)));
  check("재대결은 다른 쪽이 이길 수 있다", /VICTORY/.test(await text(host)) && /DEFEAT/.test(await text(guest)));
  await guest.evaluate(() => OUTRO.skip()); await sleep(500); await guest.click('.ot-btn[data-id="exit"]');
  check("상대가 나가면 재대결을 누를 수 없다", await until(host, () => document.querySelector('.ot-btn[data-id="again"]').disabled, 4000), await sub(host));
  await host.evaluate(() => OUTRO.skip());
  check("둘 다 로비로 복귀", (await until(host, () => __T.mode === "Lobby" && !__T.net, 15000)) && (await until(guest, () => __T.mode === "Lobby" && !__T.net, 6000)));
  check("실행 오류 없음", a.errors.length + b.errors.length === 0, [...a.errors, ...b.errors].join(" | "));
  await a.context().close(); await b.context().close();
}

// 순간이동, 빙결, 여러 번 때리는 필살기가 지연 속에서도 양쪽에 똑같이 보이는지 확인한다.
async function skills(browser, port) {
  console.log("\n== 고유 스킬 동기화 (편도 지연 70ms) ==");
  const a = await openClient(browser, { skin: "ShadowBrawler", delay: 70, port });
  const b = await openClient(browser, { skin: "FrostKnight", delay: 70, port });
  await openMM(a); await sleep(700); await openMM(b);
  check("스킬 대전 시작", (await active(a)) && (await active(b)));
  const host = (await a.evaluate(() => __T.net.host)) ? a : b;
  const same = async name => {
    const [x, y] = await Promise.all([state(a), state(b)]);
    check(`${name}: 체력 일치`, x.f[0].hp === y.f[1].hp && x.f[1].hp === y.f[0].hp, `${x.f[0].hp}/${x.f[1].hp}`);
    const d = await settledDrift(a, b);
    check(`${name}: 위치 일치`, d < 15, `차이 ${d.toFixed(1)}px`);
    return x;
  };
  const charge = async p => {
    await host.evaluate(i => { for (const f of __T.f) { f.hp = f.maxHp; f.ult = 0; } __T.f[i].ult = 100; }, p === host ? 0 : 1);
    await until(p, () => __T.f[0].ult >= 100);
    await p.evaluate(() => { __T.f[0].atkCd = 0; });
  };
  for (const [p, name] of [[a, "그림자 습격"], [b, "절대영도"]]) {
    for (let i = 0; i < 2; i++) {
      await approach(p); await sleep(500);
      const mine = (await state(p)).f[0].x;
      await charge(p);
      const other = p === a ? b : a;
      let frozen = null;
      if (p === b) frozen = until(other, () => __T.f[0].frozen > 0, 2500);
      await p.keyboard.press("e");
      await sleep(1900);
      const x = await same(`${name} ${i + 1}회`);
      const vicHp = p === a ? x.f[1].hp : x.f[0].hp;
      check(`${name} ${i + 1}회: 데미지가 들어감`, vicHp < 100, `남은 체력 ${vicHp}`);
      if (p === a) check(`${name} ${i + 1}회: 위치가 바뀜`, Math.abs((await state(p)).f[0].x - mine) > 40);
      if (frozen) check(`${name} ${i + 1}회: 상대 화면에서도 얼어붙음`, await frozen);
    }
  }
  check("실행 오류 없음", a.errors.length + b.errors.length === 0, [...a.errors, ...b.errors].join(" | "));
  await a.context().close(); await b.context().close();
}

// 잡기와 풀기는 호스트가 정하고 양쪽 화면의 체력과 위치가 같아야 한다
async function throws(browser, port) {
  console.log("\n== 잡기 (편도 지연 60ms) ==");
  const a = await openClient(browser, { skin: "Default", delay: 60, port }), b = await openClient(browser, { skin: "FrostKnight", delay: 60, port });
  await openMM(a); await sleep(300); await openMM(b);
  await active(a); await active(b);
  const aHost = await a.evaluate(() => __T.net.host), host = aHost ? a : b, guest = aHost ? b : a;
  const press = async (p, keys) => { for (const k of keys) await p.keyboard.down(k); await sleep(40); for (const k of keys) await p.keyboard.up(k); };
  const hps = async () => { const [x, y] = [await state(host), await state(guest)]; return [x.f[0].hp, x.f[1].hp, y.f[1].hp, y.f[0].hp]; }; // 호스트, 게스트 순서로 두 화면
  const same = h => h[0] === h[2] && h[1] === h[3];
  const close = async () => { for (const p of [host, guest]) await p.evaluate(() => { __T.f.forEach(f => { f.ult = 0; }); }); await approach(host); await sleep(700); };

  for (const [name, by, to] of [["호스트", host, guest], ["게스트", guest, host]]) {
    await host.evaluate(() => __T.f.forEach(f => { f.hp = 100; })); await close();
    await press(by, ["f", "j"]);
    await settled(hps, h => same(h) && Math.min(...h) < 100);
    let h = await hps();
    check(`${name}가 던지면 두 화면의 체력이 같다`, same(h) && Math.min(...h) < 100, h.join("/"));
    const d = await settledDrift(host, guest); check(`${name}가 던진 뒤 위치가 같다`, d < 25, `차이 ${d.toFixed(1)}px`);

    await host.evaluate(() => __T.f.forEach(f => { f.hp = 100; })); await close();
    const seen = to.waitForFunction(() => !!__T.f[0].heldBy, null, { timeout: 2500, polling: "raf" }).then(() => press(to, ["f", "j"]), () => null);
    await press(by, ["f", "j"]); await seen; await sleep(900);
    h = await hps();
    check(`${name}에게 잡혀도 같은 키로 풀 수 있다`, h.every(v => v === 100), h.join("/"));
    const free = await Promise.all([host, guest].map(p => p.evaluate(() => __T.f.every(f => !f.heldBy && !f.holdVic))));
    check("풀린 뒤 묶인 캐릭터가 없다", free.every(Boolean));
  }
  const errs = [...a.errors, ...b.errors];
  check("실행 오류 없음", errs.length === 0, errs.join(" | "));
  await a.context().close(); await b.context().close();
}

async function rooms(browser, port) {
  console.log("\n== 친구 방, 중도 이탈, 동시 매칭 ==");
  const a = await openClient(browser, { skin: "Default", port });
  const b = await openClient(browser, { skin: "GoldenChamp", port });
  const c = await openClient(browser, { skin: "MechaBoxer", port });
  await openMode(a, "Friend"); await a.click("#mm-room-1");
  await until(a, () => document.getElementById("mm-code").textContent.length === 5);
  const code = await a.textContent("#mm-code");
  if (SHOTS) await a.screenshot({ path: `${SHOTS}/room.png` });
  await openMode(b, "Friend");
  await b.fill("#mm-room-input", "ZZZZZ"); await b.click("#mm-room-join");
  check("없는 방 코드는 안내 표시", await until(b, () => document.getElementById("mm-status").textContent.includes("방을 찾지")));
  await b.fill("#mm-room-input", ""); await b.type("#mm-room-input", code.toLowerCase());
  await b.press("#mm-room-input", "Enter");
  check("방 코드로 친구와 대전", (await active(a)) && (await active(b)), code);
  await b.click("#btn-lobby");
  check("상대가 나가면 남은 쪽 승리", await until(a, () => document.getElementById("cb-sub").textContent.includes("나갔습니다"), 4000));
  await until(a, () => __T.mode === "Lobby");

  await Promise.all([openMM(a), openMM(b), openMM(c)]);
  await sleep(8000);
  const on = await Promise.all([a, b, c].map(p => p.evaluate(() => __T.mode)));
  check("셋이 동시에 찾으면 둘만 매칭", on.filter(m => m === "Online").length === 2, on.join());
  const waiting = [a, b, c][on.indexOf("Lobby")];
  const playing = [a, b, c].filter(p => p !== waiting);
  check("남은 한 명에게 AI 대전 제안", await until(waiting, () => document.getElementById("mm-actions").style.display === "flex", 8000));
  const d = await openClient(browser, { skin: "FrostKnight", port });
  await openMM(d);
  check("제안이 떠 있어도 새 상대와 매칭", (await active(waiting)) && (await active(d)));

  await playing[0].evaluate(() => { window.requestAnimationFrame = () => 0; });
  check("응답이 끊긴 상대를 감지", await until(playing[1], () => document.getElementById("cb-title").textContent === "DISCONNECTED", 9000));
  check("연결 끊김 뒤 로비 복귀", await until(playing[1], () => __T.mode === "Lobby", 6000));
  const errs = [a, b, c, d].flatMap(p => p.errors);
  check("실행 오류 없음", errs.length === 0, errs.join(" | "));
  for (const p of [a, b, c, d]) await p.context().close();

  const e = await openClient(browser, { skin: "Default", port: port + 1 });
  await openMM(e);
  check("서버에 못 붙으면 안내와 함께 바로 AI 제안", (await statusHas(e, "연결할 수 없습니다")) && (await prompted(e, 1000)));
  await e.click("#mm-yes");
  check("1:1에서 예를 누르면 바로 AI 대전", await until(e, () => __T.mode === "AI" && __T.phase === "Active"));
  await e.click("#btn-lobby");
  await openMode(e, "2v2"); await prompted(e); await e.click("#mm-yes");
  check("2:2에서 혼자 예를 누르면 바로 AI 팀전", await until(e, () => __T.mode === "2v2" && __T.phase === "Active"));
  await e.click("#btn-lobby");
  await openMode(e, "Friend"); await e.click("#mm-local");
  check("한 컴퓨터 2인 대전", await until(e, () => __T.mode === "1v1" && __T.phase === "Active"));
  await e.context().close();
}

// 2:2: 화면마다 좌우가 달라도 같은 자리의 캐릭터가 같은 위치와 체력이어야 한다.
const seats = p => p.evaluate(() => ({ flip: __T.net.flip, bySeat: Object.fromEntries(__T.f.map(a => [a.seat, { x: a.x * __T.net.flip, hp: a.hp, ult: a.ult, me: a.isPlayer, remote: a.isRemote, team: a.team, skin: a.skinId }])) }));
async function sameWorld(name, pages, tol) {
  const compare = async () => {
    const all = await Promise.all(pages.map(seats));
    let dx = 0, hp = true;
    for (const v of all.slice(1)) for (const s of [0, 1, 2, 3]) {
      dx = Math.max(dx, Math.abs(v.bySeat[s].x - all[0].bySeat[s].x));
      hp = hp && Math.abs(v.bySeat[s].hp - all[0].bySeat[s].hp) < 0.01;
    }
    return { dx, hp, list: all.map(v => [0, 1, 2, 3].map(s => `${Math.round(v.bySeat[s].x)}:${v.bySeat[s].hp}`).join(" ")) };
  };
  const v = await settled(compare, v => v.dx < tol && v.hp);
  check(`${name}: 모든 화면의 위치 일치`, v.dx < tol, `차이 ${v.dx.toFixed(1)}px`);
  check(`${name}: 모든 화면의 체력 일치`, v.hp, v.hp ? "" : v.list.join(" | "));
}

async function team(browser, port) {
  console.log("\n== 2:2 네 명 대전 (편도 지연 40ms) ==");
  const ps = [];
  for (const skin of ["InkRonin", "CyberNinja", "GoldenChamp", "ThunderMonk"]) ps.push(await openClient(browser, { skin, delay: 40, port }));
  for (const p of ps) { await openMode(p, "2v2"); await sleep(500); }
  check("네 명이 모이면 시작", (await Promise.all(ps.map(active))).every(Boolean));
  const views = await Promise.all(ps.map(seats));
  check("각자 다른 자리를 조종", new Set(views.map(v => Object.keys(v.bySeat).find(s => v.bySeat[s].me))).size === 4);
  check("모두 자기 팀이 왼쪽", (await Promise.all(ps.map(p => p.evaluate(() => __T.f[0].team === "A" && __T.f[0].x < 0 && __T.f.filter(a => a.team === "A").length === 2)))).every(Boolean));
  const host = ps[(await Promise.all(ps.map(p => p.evaluate(() => __T.net.host)))).indexOf(true)];
  if (SHOTS) await ps[1].screenshot({ path: `${SHOTS}/team.png` });
  for (let i = 0; i < 40; i++) {
    const p = ps[i % 4];
    await p.keyboard.press(["j", "k", "Space", "Shift", "j"][Math.floor(Math.random() * 5)]);
    const dir = Math.random() < 0.7 ? "d" : "a";
    await p.keyboard.down(dir); await sleep(60); await p.keyboard.up(dir);
    if (i % 4 === 0) await host.evaluate(() => { for (const f of __T.f) f.hp = f.maxHp; });
  }
  await sameWorld("네 명 난타전", ps, 15);

  const quitter = ps.find(p => p !== host);
  const seat = await quitter.evaluate(() => __T.f[0].seat);
  await quitter.click("#btn-lobby");
  check("나간 자리는 AI가 이어받음", await host.waitForFunction(s => __T.f.find(a => a.seat === s).isRemote === false, seat, { timeout: 4000 }).then(() => true, () => false));
  const rest = ps.filter(p => p !== quitter);
  const other = rest.find(p => p !== host);
  check("다른 화면에도 안내 표시", await until(other, () => document.getElementById("cb-sub").textContent.includes("AI가 대신"), 3000));
  await sleep(700);
  check("남은 세 명은 계속 대전", (await Promise.all(rest.map(p => p.evaluate(() => __T.mode === "Online" && __T.phase === "Active")))).every(Boolean));
  await host.evaluate(() => { for (const f of __T.f) f.hp = f.team === "B" ? 0 : f.maxHp; });
  const titles = await Promise.all(rest.map(async p => { await until(p, () => /VICTORY|DEFEAT/.test(document.getElementById("cb-title").textContent), 5000); return p.evaluate(() => [document.getElementById("cb-title").textContent, __T.net.flip]); }));
  check("팀에 맞는 승패 표시", titles.every(([x, flip]) => (flip === 1) === /VICTORY/.test(x)), titles.join(" / "));
  check("모두 로비로 복귀", (await Promise.all(rest.map(p => until(p, () => __T.mode === "Lobby" && !__T.net, 30000)))).every(Boolean));
  const errs = ps.flatMap(p => p.errors);
  check("실행 오류 없음", errs.length === 0, errs.join(" | "));
  for (const p of ps) await p.context().close();
}

async function party(browser, port) {
  console.log("\n== 2:2 빈자리 AI, 친구 2:2 방 ==");
  const a = await openClient(browser, { skin: "InkRonin", port });
  const b = await openClient(browser, { skin: "CyberNinja", port });
  const c = await openClient(browser, { skin: "FrostKnight", port });
  await openMode(a, "2v2"); await sleep(600); await openMode(b, "2v2");
  check("모인 사람 수 표시", await until(a, () => document.getElementById("mm-roster").textContent.startsWith("2 / 4")));
  await prompted(a); await prompted(b);
  if (SHOTS) await b.screenshot({ path: `${SHOTS}/prompt.png` });
  await b.click("#mm-yes");
  check("예를 누르면 모인 사람끼리 빈자리를 AI로 채워 시작", (await active(a)) && (await active(b)));
  let v = await seats(a);
  check("자동 매칭의 두 사람은 서로 상대 팀", (await seats(b)).flip === -1 && Object.values(v.bySeat).filter(s => !s.me && !s.remote).length === 2);
  // 4초 뒤에 우연히 출발 자리를 지나고 있을 수 있어, 그동안 가장 멀리 간 거리를 본다
  const moved = await b.evaluate(async () => {
    const far = {}, end = Date.now() + 4000;
    while (Date.now() < end) {
      for (const f of __T.f) if (f.seat > 1) far[f.seat] = Math.max(far[f.seat] || 0, Math.round(Math.abs(f.x - f.homeX)));
      await new Promise(r => setTimeout(r, 50));
    }
    return Object.values(far);
  });
  check("게스트 화면에서도 AI가 움직임", moved.length === 2 && moved.every(d => d > 20), moved.join(" / "));
  await b.click("#btn-lobby"); await a.click("#btn-lobby");
  await sleep(500);

  // 한 명이 계속 기다리겠다고 하면, 예를 누른 사람만 AI와 시작한다
  await openMode(a, "2v2"); await sleep(600); await openMode(b, "2v2");
  await prompted(a); await prompted(b);
  await a.click("#mm-no"); await b.click("#mm-yes");
  check("다른 사람이 거절했으면 예를 누른 사람만 AI와 시작", await until(b, () => __T.mode === "2v2" && __T.phase === "Active"));
  check("거절한 사람은 계속 대기", await a.evaluate(() => __T.mode === "Lobby" && document.getElementById("mm-overlay").classList.contains("open") && document.getElementById("mm-actions").style.display === "none"));
  await openMode(c, "2v2");
  check("기다리던 사람에게 새 사람이 합류", await until(a, () => document.getElementById("mm-roster").textContent.startsWith("2 / 4")));
  await a.click("#mm-cancel"); await c.click("#mm-cancel"); await b.click("#btn-lobby");

  await openMode(a, "Friend"); await a.click("#mm-room-2");
  await until(a, () => document.getElementById("mm-code").textContent.length === 5);
  const code = await a.textContent("#mm-code");
  for (const p of [b, c]) { await openMode(p, "Friend"); await p.fill("#mm-room-input", code); await p.click("#mm-room-join"); await sleep(400); }
  check("친구 방에 세 명이 모임", await until(a, () => document.getElementById("mm-roster").textContent.startsWith("3 / 4")));
  if (SHOTS) await a.screenshot({ path: `${SHOTS}/party.png` });
  await a.click("#mm-start");
  check("방장이 시작하면 빈자리를 AI로 채움", (await Promise.all([a, b, c].map(active))).every(Boolean));
  check("먼저 들어온 친구는 방장과 같은 팀", (await seats(b)).flip === 1 && (await seats(c)).flip === -1);
  await a.click("#btn-lobby");
  check("방장이 나가면 안내 뒤 로비로", (await until(b, () => document.getElementById("cb-sub").textContent.includes("방장이 나가"), 4000)) && (await until(b, () => __T.mode === "Lobby", 6000)));
  const errs = [a, b, c].flatMap(p => p.errors);
  check("실행 오류 없음", errs.length === 0, errs.join(" | "));
  for (const p of [a, b, c]) await p.context().close();
}

// 지연이 있어도 게스트와 호스트 모두 약공격을 맞힌 뒤 강공격으로 캔슬해 콤보를 이을 수 있어야 한다
async function cancels(browser, port) {
  console.log("\n== 캔슬 (편도 지연 50ms) ==");
  const a = await openClient(browser, { skin: "Default", delay: 50, port }), b = await openClient(browser, { skin: "Default", delay: 50, port });
  await openMM(a); await sleep(300); await openMM(b);
  await active(a); await active(b);
  const aHost = await a.evaluate(() => __T.net.host), host = aHost ? a : b, guest = aHost ? b : a;
  for (const [name, by, vic] of [["호스트", host, 1], ["게스트", guest, 0]]) {
    await approach(by); await sleep(600);
    await host.evaluate(() => { Math.random = () => 0.5; __T.f.forEach(f => { f.hp = 100; f.ult = 0; }); });
    await by.keyboard.press("j"); await sleep(70); await by.keyboard.press("k"); await sleep(1100);
    const [x, y] = [await state(host), await state(guest)], chain = await host.evaluate(i => __T.f[i].chainN, vic);
    check(`${name}의 약 → 강 캔슬이 한 콤보로 들어간다`, chain === 1 && x.f[vic].hp === 68, `체력 ${x.f[vic].hp}, 연결 ${chain}`);
    check(`${name}의 캔슬 뒤 두 화면의 체력이 같다`, x.f[0].hp === y.f[1].hp && x.f[1].hp === y.f[0].hp);
  }
  const errs = [...a.errors, ...b.errors];
  check("실행 오류 없음", errs.length === 0, errs.join(" | "));
  await a.context().close(); await b.context().close();
}

// 인자로 fast, lag, rooms, skills, team, party, throws, cancels 중 하나를 주면 그 시나리오만 실행한다. 기본은 전체를 세 개씩 동시에 실행.
(async () => {
  const picked = process.argv[2] ? [process.argv[2]] : Object.keys(PORTS);
  for (const k of picked) PeerServer({ port: PORTS[k], host: "127.0.0.1", path: "/" });
  const browser = await chromium.launch({ args: ["--disable-features=WebRtcHideLocalIpsWithMdns", "--disable-background-timer-throttling", "--disable-renderer-backgrounding"] });
  const run = { fast: p => fight(browser, 0, p), lag: p => fight(browser, 70, p), rooms: p => rooms(browser, p), skills: p => skills(browser, p), team: p => team(browser, p), party: p => party(browser, p), throws: p => throws(browser, p), cancels: p => cancels(browser, p) };
  const waiting = [...picked];
  const worker = async () => {
    for (let k; (k = waiting.shift());) {
      try { await run[k](PORTS[k]); } catch (e) { failed += 1; console.log("FAIL ", k, e); }
    }
  };
  await Promise.all([worker(), worker(), worker()]);
  await browser.close();
  console.log(failed ? `\n${failed}개 실패` : "\n모두 통과");
  process.exit(failed ? 1 : 0);
})();
