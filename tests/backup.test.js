// 자동 저장과 백업 슬롯 테스트: 저장, 되돌리기, 보상 중복 방지, 두 기기 동기화, 손상 복구, 화면을 확인한다.
// 실행: npm i --no-save playwright && npx playwright install chromium && node tests/backup.test.js [스크린샷 폴더]
const fs = require("fs");
const http = require("http");
const path = require("path");
const { chromium } = require("playwright");

const WWW = path.join(__dirname, "..", "www");
const SHOTS = process.argv[2];
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css" };
const KEY = "ArcadeFight2D_Standalone_v1", META = "ArcadeFight2D_Account_v1", BOX = "ArcadeFight2D_Backups_v1";
let failed = 0;
const check = (name, ok, info = "") => {
  if (!ok) failed += 1;
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}${info === "" ? "" : `  (${info})`}`);
};

// 저장 시각을 비교해 다른 기기의 저장을 막는 것까지 흉내 내는 서버. 여러 기기가 함께 쓴다
function fakeFirebase(server) {
  const H = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "*", "Access-Control-Allow-Methods": "*" };
  return async route => {
    const url = route.request().url(), json = (status, body) => route.fulfill({ status, contentType: "application/json", headers: H, body: JSON.stringify(body) });
    if (route.request().method() === "OPTIONS") return route.fulfill({ status: 204, headers: H });
    if (url.includes("firestore")) {
      const time = () => new Date(1e12 + server.rev * 1000).toISOString();
      if (url.endsWith(":commit")) {
        const w = JSON.parse(route.request().postData()).writes[0], pre = w.currentDocument;
        if (server.doc ? pre.updateTime !== time() : pre.exists !== false) return json(400, { error: { status: "FAILED_PRECONDITION" } });
        server.doc = w.update.fields; server.rev += 1;
        return json(200, { writeResults: [{ updateTime: time() }] });
      }
      return server.doc ? json(200, { fields: server.doc, updateTime: time() }) : json(404, {});
    }
    if (url.includes("securetoken")) return json(200, { id_token: "x.e30.x", refresh_token: "r", expires_in: "3600" });
    return route.abort();
  };
}

(async () => {
  const srv = http.createServer((q, r) => {
    fs.readFile(path.join(WWW, decodeURIComponent(q.url.split("?")[0])), (e, d) => { r.writeHead(e ? 404 : 200, { "Content-Type": TYPES[path.extname(q.url.split("?")[0])] || "application/octet-stream" }); r.end(d); });
  });
  await new Promise(r => srv.listen(0, r));
  const url = `http://localhost:${srv.address().port}/index.html`;
  const browser = await chromium.launch();
  const DONE = { lang: "ko", introSeen: true, tutorialDone: true, bgmMuted: true, sfxMuted: true };

  const jobs = []; // 서로 독립이라 동시에 돌린다
  async function device(server, { save = {}, raw, box, size, lang, scale, synced = '{"coins":250}' } = {}) {
    const ctx = await browser.newContext({ viewport: size || { width: 1280, height: 760 }, deviceScaleFactor: scale || 1, locale: "ko-KR" });
    await ctx.route(/^https:/, fakeFirebase(server));
    await ctx.addInitScript(([k, mk, v, bk, bv, synced]) => {
      if (!localStorage.getItem(k)) localStorage.setItem(k, v);
      if (bv && !localStorage.getItem(bk)) localStorage.setItem(bk, bv);
      if (!localStorage.getItem(mk)) localStorage.setItem(mk, JSON.stringify({ uid: "u1", email: "a@example.com", nick: "테스터", refreshToken: "r", synced, updateTime: "" }));
      const Real = Date;
      window.__shift = Number(sessionStorage.getItem("shift") || 0);
      window.__skip = ms => { window.__shift += ms; sessionStorage.setItem("shift", window.__shift); };
      window.Date = class extends Real { constructor(...a) { if (a.length) super(...a); else super(Real.now() + window.__shift); } static now() { return Real.now() + window.__shift; } };
    }, [KEY, META, raw || JSON.stringify(Object.assign({}, DONE, lang ? { lang } : {}, save)), BOX, box, synced]);
    const page = await ctx.newPage();
    await page.addInitScript(() => sessionStorage.setItem("skipSplash", "1"));
    page.errors = [];
    page.on("pageerror", e => page.errors.push(String(e)));
    page.on("console", m => { if (m.type() === "error" && /GameLoop|Backup/.test(m.text())) page.errors.push(m.text()); });
    await page.goto(url);
    await page.waitForSelector("#loading-screen.hide", { state: "attached" });
    await page.evaluate(() => window.ACCOUNT.sync());
    return { page, ctx };
  }
  const st = page => page.evaluate(() => JSON.parse(JSON.stringify(window.SAVE_STORE.get())));
  const shelf = page => page.evaluate(k => JSON.parse(localStorage.getItem(k)).owners.u1, BOX);
  const sync = page => page.evaluate(() => window.ACCOUNT.sync());
  const set = (page, coins, skins = [], wins = 0) => page.evaluate(([c, s, w]) => {
    const v = window.SAVE_STORE.get();
    v.coins = c; for (const k of s) v.ownedSkins[k] = true; v.stats.wins = w;
    window.SAVE_STORE.save();
  }, [coins, skins, wins]);
  const openBackups = async page => { await page.click("#btn-settings"); await page.click("#set-backup"); };
  const slot = (page, i) => page.locator("#backup-overlay .bk-row").nth(i);
  const accept = async (page, wait = "백업으로 되돌렸습니다.") => { await page.click(".bk-acts .active"); await page.waitForFunction(t => document.querySelector(".bk-msg") && document.querySelector(".bk-msg").textContent === t, wait); };

  jobs.push(async () => { // 저장, 덮어쓰기, 되돌리기, 보상
    const server = { rev: 0 };
    const { page, ctx } = await device(server);
    await set(page, 1000, [], 3);
    await openBackups(page);
    await slot(page, 0).locator(".active").click();
    let s = await shelf(page);
    check("빈 슬롯에는 바로 저장된다", JSON.parse(s.slots[0].data).coins === 1000);
    await page.keyboard.press("Escape");
    check("Esc로 닫힌다", !await page.isVisible("#backup-overlay"));

    await page.evaluate(() => window.DAILY.open()); await page.click("#daily-overlay .dm-attend"); // 출석 +50
    const mission = await page.evaluate(() => {
      const D = window.DAILY, before = window.SAVE_STORE.get().coins;
      for (let i = 0; i < 60; i++) { D.hit(true, 10); D.parry(); }
      D.render();
      document.querySelector("#daily-overlay .dm-claim").click(); D.close();
      return window.SAVE_STORE.get().coins - before;
    });
    await page.evaluate(() => window.__skip(24 * 3600e3)); // 미션 받은 날이 지나도 몫을 기억한다
    await page.evaluate(() => window.DAILY.render());
    await set(page, 200, ["ThunderMonk"], 9);
    await openBackups(page);
    await slot(page, 0).locator(".active").click();
    check("찬 슬롯은 덮어쓰기 전에 묻는다", (await page.textContent(".bk-modal .px-titlebar span")).includes("덮어쓸까요"));
    await page.keyboard.press("Escape");
    s = await shelf(page);
    check("취소하면 슬롯이 그대로다", JSON.parse(s.slots[0].data).coins === 1000);
    await slot(page, 0).locator(".px-btn").first().click();
    check("되돌리기 전에 묻는다", (await page.textContent(".bk-modal .px-titlebar span")).includes("되돌릴까요") && (await st(page)).coins === 200);
    if (SHOTS) await page.screenshot({ path: path.join(SHOTS, "confirm.png") });
    await accept(page);
    let v = await st(page);
    check("백업 값으로 돌아가고, 그 뒤 받은 보상만큼만 코인이 더해진다", v.coins === 1000 + 50 + mission && !v.ownedSkins.ThunderMonk && v.stats.wins === 3, `${v.coins}, 미션 ${mission}`);
    check("받은 출석 기록은 남는다", Object.keys(v.daily.att.days).length === 1 && v.daily.att.n === 1);
    s = await shelf(page);
    const undo = s.autos.findIndex(b => b.kind === "undo");
    check("되돌리기 직전 상태가 보관된다", undo === 0 && JSON.parse(s.autos[0].data).coins === 200);
    await slot(page, 0).locator(".px-btn").first().click(); await accept(page);
    v = await st(page);
    check("같은 백업을 다시 되돌려도 보상이 늘지 않는다", v.coins === 1050 + mission, v.coins);
    await sync(page);
    check("서버에도 되돌린 값이 저장된다", JSON.parse(server.doc.save.stringValue).coins === 1050 + mission);
    await page.reload(); await page.waitForSelector("#loading-screen.hide", { state: "attached" }); await sync(page);
    v = await st(page);
    check("다시 켜고 동기화해도 예전 값으로 덮이지 않는다", v.coins === 1050 + mission && !v.ownedSkins.ThunderMonk, v.coins);
    check("페이지 오류 없음", page.errors.length === 0, page.errors[0]);
    await ctx.close();
  });
  jobs.push(async () => { // 두 기기
    const server = { rev: 0 };
    const a = await device(server), b = await device(server);
    await set(a.page, 1000, [], 3); await sync(a.page); await sync(b.page);
    const old = await a.page.evaluate(() => ({ at: Date.now(), kind: "slot", data: window.ACCOUNT.progress() }));
    await set(a.page, 100, ["ThunderMonk"], 9); await sync(a.page); await sync(b.page);
    check("다른 기기로 이어진다", (await st(b.page)).ownedSkins.ThunderMonk === true);
    // a 가 되돌리는 동안 b 는 동기화하지 못한 채 더 진행한다
    await b.ctx.setOffline(true);
    await set(b.page, 130, ["FrostKnight"], 10);
    await a.page.evaluate(o => window.BACKUP.restore(o), old); await sync(a.page);
    await b.ctx.setOffline(false); await sync(b.page); await sync(a.page);
    let va = await st(a.page), vb = await st(b.page);
    check("되돌린 값이 두 기기에 같게 적용된다", va.coins === 1000 && vb.coins === 1000 && !va.ownedSkins.ThunderMonk && !vb.ownedSkins.ThunderMonk && vb.stats.wins === 3, `${va.coins}, ${vb.coins}`);
    const kept = (await shelf(b.page)).autos.find(x => x.kind === "sync");
    check("밀려난 진행은 그 기기의 백업에 남는다", kept && JSON.parse(kept.data).coins === 130);
    // 오프라인에서 되돌린 뒤, 그사이 바뀐 서버와 합친다
    await sync(b.page);
    await set(b.page, 700, ["FrostKnight"], 12);
    await b.page.evaluate(() => { window.DAILY.open(); document.querySelector("#daily-overlay .dm-attend").click(); window.DAILY.close(); }); // 750
    const day = Object.keys((await st(b.page)).daily.att.days).length;
    await a.ctx.route(/^https:/, r => r.abort());
    await sync(b.page);
    await a.page.evaluate(o => window.BACKUP.restore(o), Object.assign({}, old, { data: JSON.stringify(Object.assign(JSON.parse(old.data), { coins: 500 })) }));
    check("오프라인에서도 되돌릴 수 있다", (await st(a.page)).coins === 500);
    await a.ctx.unroute(/^https:/); await a.ctx.route(/^https:/, fakeFirebase(server));
    await sync(a.page); await sync(b.page);
    va = await st(a.page); vb = await st(b.page);
    check("오프라인에서 되돌린 값이 서버의 새 값에 되살아나지 않고, 다른 기기의 보상은 남는다", day === 1 && va.coins === 550 && vb.coins === 550 && !vb.ownedSkins.FrostKnight && Object.keys(va.daily.att.days).length === 1, `${va.coins}, ${vb.coins}`);
    await set(b.page, 600, ["FrostKnight"], 4); await set(a.page, 570, [], 4);
    await sync(b.page); await sync(a.page); await sync(b.page);
    va = await st(a.page); vb = await st(b.page);
    check("되돌린 뒤에는 평소처럼 합쳐진다", va.coins === 620 && vb.coins === 620 && va.ownedSkins.FrostKnight, `${va.coins}, ${vb.coins}`);
    await a.ctx.close(); await b.ctx.close();
  });
  jobs.push(async () => { // 자동 백업의 간격과 개수
    const { page, ctx } = await device({ rev: 0 });
    const r = await page.evaluate(k => {
      const s = window.SAVE_STORE, v = s.get(), n = () => JSON.parse(localStorage.getItem(k)).owners.u1.autos;
      v.coins = 300; s.save(); const first = n().length;
      v.coins = 310; s.save(); const soon = n().length;
      window.BACKUP.auto(true); const forced = n().length;
      for (let i = 0; i < 40; i++) { window.__skip(4 * 3600e3); v.coins += 1; s.save(); }
      const a = n();
      return { first, soon, forced, len: a.length, days: new Set(a.map(b => new Date(b.at).toDateString())).size, newest: JSON.parse(a[0].data).coins };
    }, BOX);
    check("자동 백업은 10분에 한 번, 중요한 순간에는 바로", r.first === 1 && r.soon === 1 && r.forced === 2, JSON.stringify(r));
    check("최근 3개와 그 전 이틀 치만 남는다", r.len === 5 && r.days >= 3 && r.newest === 350, JSON.stringify(r));
    await page.evaluate(() => { const o = Storage.prototype.setItem; Storage.prototype.setItem = function (k, v) { if (k.includes("Backups")) throw new Error("quota"); return o.call(this, k, v); }; });
    await openBackups(page); await slot(page, 0).locator(".active").click();
    check("공간이 없으면 실패를 알리고 슬롯은 비어 있다", (await page.textContent(".bk-msg.bad")).includes("공간") && (await slot(page, 0).textContent()).includes("비어 있음"));
    const before = (await st(page)).coins;
    await slot(page, 5).locator(".px-btn").first().click(); await accept(page, "지금 상태를 보관할 공간이 없어 되돌리지 않았습니다.");
    check("지금 상태를 보관하지 못하면 되돌리지 않는다", (await st(page)).coins === before);
    await ctx.close();
  });
  jobs.push(async () => { // 손상된 저장 파일, 계정별 보관
    const good = JSON.stringify(Object.assign({}, { coins: 777, tutorialDone: true, ownedSkins: { Default: true }, equippedSkin: "Default", stats: { wins: 5 } }));
    const box = JSON.stringify({ owners: { u1: { slots: [], autos: [{ at: 1e12, kind: "auto", data: good }] }, u2: { slots: [{ at: 1e12, kind: "slot", data: good }], autos: [] } } });
    const { page, ctx } = await device({ rev: 0 }, { raw: '{"coins":77', box, synced: "" });
    const v = await st(page);
    check("깨진 저장 파일을 백업에서 살린다", v.coins === 777 && v.stats.wins === 5 && v.stats.streak === 0, v.coins);
    check("복구했다고 알린다", (await page.textContent(".bk-msg")).includes("복구"));
    check("다른 계정의 백업은 보이지 않는다", (await slot(page, 0).textContent()).includes("비어 있음"));
    check("페이지 오류 없음 (복구)", page.errors.length === 0, page.errors[0]);
    await ctx.close();
    const c = await device({ rev: 0 }, { raw: '{"coins":77', box, synced: JSON.stringify(Object.assign(JSON.parse(good), { coins: 888 })) });
    check("마지막 동기화 내용이 있으면 그것으로 살린다", (await st(c.page)).coins === 888);
    await c.ctx.close();
  });
  jobs.push(async () => { // 싸우는 중에는 열 수 없다
    const { page, ctx } = await device({ rev: 0 });
    await page.click("#m-play"); await page.click('.mode-card[data-mode="Wave"]');
    await page.waitForTimeout(800);
    await page.click("#btn-settings");
    check("싸우는 중에는 백업 버튼이 없다", !await page.isVisible("#set-backup"));
    await ctx.close();
  });
  // 화면 크기와 언어
  for (const [name, size, lang] of [["pc", { width: 1280, height: 760 }, "ko"], ["port", { width: 375, height: 740 }, "en"], ["land", { width: 740, height: 360 }, "ja"], ["zh", { width: 1280, height: 760 }, "zh"]]) jobs.push(async () => {
    const { page, ctx } = await device({ rev: 0 }, { size, lang, scale: 2 });
    await page.evaluate(() => window.__skip(-3 * 3600e3));
    await set(page, 1250, ["ThunderMonk", "FrostKnight"], 23);
    if (SHOTS && name === "pc") { await page.waitForTimeout(400); await page.screenshot({ path: path.join(SHOTS, "tag.png") }); }
    await page.click("#btn-settings");
    if (SHOTS) { await page.locator("#set-backup").scrollIntoViewIfNeeded(); await page.screenshot({ path: path.join(SHOTS, `settings-${name}.png`) }); }
    await page.click("#set-backup");
    await slot(page, 0).locator(".active").click();
    const fits = () => page.evaluate(() => {
      const m = document.querySelector(".bk-modal"), r = m.getBoundingClientRect();
      return m.scrollWidth <= m.clientWidth && r.left >= 0 && r.right <= innerWidth && r.top >= 0 && r.bottom <= innerHeight && [...m.querySelectorAll(".px-btn")].every(b => b.scrollWidth <= b.clientWidth + 1);
    });
    const list = await fits();
    if (SHOTS) await page.screenshot({ path: path.join(SHOTS, `list-${name}.png`) });
    await slot(page, 0).locator(".px-btn").first().click();
    check(`창이 화면에 맞는다 (${name})`, list && await fits());
    if (SHOTS) await page.screenshot({ path: path.join(SHOTS, `confirm-${name}.png`) });
    await ctx.close();
  });
  await Promise.all(jobs.map(j => j()));
  await browser.close(); srv.close();
  console.log(failed ? `\n${failed} FAILED` : "\nALL PASSED");
  process.exit(failed ? 1 : 0);
})();
