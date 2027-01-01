// 일일 미션과 출석 보상 테스트: 진행, 보상, 날짜 변경, 두 기기 합치기, 화면 배치를 확인한다.
// 실행: npm i --no-save playwright && npx playwright install chromium && node tests/daily.test.js [스크린샷 폴더]
const fs = require("fs");
const http = require("http");
const path = require("path");
const { chromium } = require("playwright");

const WWW = path.join(__dirname, "..", "www");
const SHOTS = process.argv[2];
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css" };
const KEY = "ArcadeFight2D_Standalone_v1", META = "ArcadeFight2D_Account_v1";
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
  // day: 기기의 시작 날짜. window.__day 로 바꿀 수 있다
  async function device(server, { day = "2026-12-31", save = {}, size, scale } = {}) {
    const ctx = await browser.newContext({ viewport: size || { width: 1280, height: 760 }, deviceScaleFactor: scale || 1 });
    await ctx.route(/^https:/, fakeFirebase(server));
    await ctx.addInitScript(([k, mk, v, day]) => {
      if (!localStorage.getItem(k)) localStorage.setItem(k, v);
      if (!localStorage.getItem(mk)) localStorage.setItem(mk, JSON.stringify({ uid: "u1", email: "a@example.com", nick: "테스터", refreshToken: "r", synced: '{"coins":250}', updateTime: "" }));
      const Real = Date;
      window.__setDay = d => { window.__shift = new Real(`${d}T12:00:00`).getTime() - Real.now(); };
      window.__setDay(day);
      window.Date = class extends Real { constructor(...a) { if (a.length) super(...a); else super(Real.now() + window.__shift); } static now() { return Real.now() + window.__shift; } };
    }, [KEY, META, JSON.stringify(Object.assign({}, DONE, save)), day]);
    const page = await ctx.newPage();
    await page.addInitScript(() => sessionStorage.setItem("skipSplash", "1"));
    page.errors = [];
    page.on("pageerror", e => page.errors.push(String(e)));
    page.on("console", m => { if (m.type() === "error" && m.text().includes("[GameLoop]")) page.errors.push(m.text()); });
    await page.goto(url);
    await page.waitForSelector("#loading-screen.hide", { state: "attached" });
    await page.evaluate(() => window.ACCOUNT.sync());
    return { page, ctx };
  }
  const st = page => page.evaluate(() => { const s = window.SAVE_STORE.get(); return JSON.parse(JSON.stringify({ coins: s.coins, daily: s.daily })); });
  const sync = page => page.evaluate(() => window.ACCOUNT.sync());
  const board = page => page.evaluate(() => window.DAILY.open()); // 마을 게시판 (미션과 출석)
  // 오늘의 미션을 모두 채운다
  const finish = page => page.evaluate(() => {
    const D = window.DAILY;
    for (let i = 0; i < 60; i++) { D.hit(true, 10); D.parry(); D.wave(); D.ko(true, "ult", true); D.win(); }
    D.render();
  });

  jobs.push(async () => { // 보상과 날짜
    const { page, ctx } = await device({ rev: 0 });
    await board(page);
    check("오늘 미션은 세 개", await page.locator("#daily-overlay .dm-notes .dm-row").count() === 3);
    check("날짜가 같으면 미션도 같고, 12일 동안 모든 미션이 나온다", await page.evaluate(() => {
      const ids = new Set();
      for (let i = 1; i <= 24; i++) window.DAILY.missionsFor(`2027-01-${String(i).padStart(2, "0")}`).forEach(m => ids.add(m.id));
      return ids.size === Object.values(window.DAILY.POOL).flat().length;
    }));
    if (SHOTS) await page.screenshot({ path: path.join(SHOTS, "lobby.png") });
    await page.click("#daily-overlay .dm-attend");
    check("출석 1일째 +50 C", (await st(page)).coins === 300, (await st(page)).coins);
    check("같은 날 출석은 한 번뿐", await page.locator("#daily-overlay .dm-attend").count() === 0);
    await finish(page);
    for (let i = 0; i < 4; i++) await page.locator("#daily-overlay .dm-claim").first().click();
    check("미션 셋과 전체 보상 +300 C", (await st(page)).coins === 600, (await st(page)).coins);
    check("받을 것이 더 없다", await page.locator("#daily-overlay .dm-claim").count() === 0);
    await page.keyboard.press("b");
    check("창 뒤에서 상점이 열리지 않는다", !await page.evaluate(() => document.getElementById("shop-overlay").classList.contains("open")));
    await page.keyboard.press("Escape");
    check("Esc로 닫힌다", !await page.isVisible("#daily-overlay"));
    await board(page);
    await page.evaluate(() => { window.__setDay("2027-01-01"); window.DAILY.render(); });
    let s = await st(page);
    check("다음 날에는 진행이 비고 출석이 다시 열린다", !Object.keys(s.daily.prog).length && !Object.keys(s.daily.claimed).length && await page.locator("#daily-overlay .dm-attend").count() === 1);
    for (const d of ["01", "02", "04", "05", "06", "07"]) {
      await page.evaluate(x => { window.__setDay(`2027-01-${x}`); window.DAILY.render(); }, d);
      await page.click("#daily-overlay .dm-attend");
    }
    s = await st(page);
    check("하루를 빠져도 이어져 7일 합계 780 C", s.daily.att.n === 7 && s.coins === 600 + 730, `${s.daily.att.n}, ${s.coins}`);
    await page.evaluate(() => { window.__setDay("2027-01-06"); window.DAILY.render(); });
    check("시계를 되돌려도 다시 받을 수 없다", await page.locator("#daily-overlay .dm-attend").count() === 0);
    check("페이지 오류 없음", page.errors.length === 0, page.errors[0]);
    await ctx.close();
  });
  jobs.push(async () => { // 필살기 마무리 판정
    const { page, ctx } = await device({ rev: 0 }, { day: "2027-01-01" });
    const r = await page.evaluate(() => {
      const D = window.DAILY, day = [...Array(12)].map((_, i) => `2027-02-${String(i + 1).padStart(2, "0")}`).find(d => D.missionsFor(d).some(m => m.id === "ultwin"));
      window.__setDay(day); D.render();
      const n = () => window.SAVE_STORE.get().daily.prog.ultwin || 0, out = [];
      D.ko(true, "heavy", false); D.win(); out.push(n());
      D.ko(true, "ult", false); D.ko(false, "light", false); D.win(); out.push(n());
      D.ko(true, "ult", false); D.win(); out.push(n());
      D.win(); out.push(n());
      return out.join();
    });
    check("필살기로 끝낸 승리만 센다", r === "0,0,1,1", r);
    await ctx.close();
  });
  jobs.push(async () => { // 두 기기
    const server = { rev: 0 };
    const a = await device(server), b = await device(server);
    await sync(a.page); await sync(b.page);
    await board(a.page); await board(b.page);
    // 서로 모르는 채로 같은 보상을 받는다
    await a.page.click("#daily-overlay .dm-attend"); await b.page.click("#daily-overlay .dm-attend");
    const id = await a.page.evaluate(() => window.DAILY.missionsFor("2026-12-31")[0].id);
    await a.page.evaluate(i => { window.SAVE_STORE.get().daily.prog[i] = 1; }, id);
    await sync(a.page); await sync(b.page); await sync(a.page);
    let sa = await st(a.page), sb = await st(b.page);
    check("두 기기에서 받은 출석은 한 번만 쌓인다", sa.coins === 300 && sb.coins === 300 && sa.daily.att.n === 1, `${sa.coins}, ${sb.coins}`);
    check("미션 진행이 다른 기기로 이어진다", sb.daily.prog[id] === 1);
    await finish(a.page); await a.page.locator("#daily-overlay .dm-claim").first().click();
    await sync(a.page); await sync(b.page);
    sb = await st(b.page);
    check("받은 보상이 다른 기기에도 받음으로 나온다", sb.coins === (await st(a.page)).coins && await b.page.locator("#daily-overlay .dm-row.got").count() === 1);
    const m = await a.page.evaluate(() => {
      const d = (day, prog, n = 0, days = {}) => ({ day, prog, claimed: {}, att: { n, days } });
      const M = window.DAILY.merge;
      return [
        M(d("2027-01-02", { hit: 30 }), d("2027-01-02", { hit: 25 }), d("2027-01-02", { hit: 10 })).daily.prog.hit,
        M(d("2027-01-02", { hit: 30 }), d("2027-01-03", { hit: 5 }), {}).daily.prog.hit,
        M(d("x", {}, 5, { a: 50, b: 60 }), d("x", {}, 4, { a: 50, c: 60 }), d("x", {}, 3, { a: 50 })).daily.att.n,
        M(undefined, undefined, undefined).dup
      ].join();
    });
    check("각자 한 만큼 더하고, 날짜가 다르면 새 날짜를 따른다", m === "45,5,6,0", m);
    const keep = await a.page.evaluate(async () => { await window.ACCOUNT.signOut(true); return JSON.stringify(window.SAVE_STORE.get().daily.att); });
    check("로그아웃하면 이전 계정의 미션이 남지 않는다", keep === '{"n":0,"days":{}}', keep);
    check("페이지 오류 없음", !a.page.errors.length && !b.page.errors.length, a.page.errors[0] || b.page.errors[0]);
    await a.ctx.close(); await b.ctx.close();
  });
  const fight = async () => { // 실제 전투 (타이밍이 중요해 혼자 돌린다)
    const { page, ctx } = await device({ rev: 0 }, { save: { equippedSkin: "GoldenChamp", ownedSkins: { Default: true, GoldenChamp: true } } });
    const day = await page.evaluate(() => {
      const ds = [...Array(28)].map((_, i) => `2027-02-${String(i + 1).padStart(2, "0")}`);
      const d = ds.find(x => { const m = window.DAILY.missionsFor(x).map(y => y.id); return m.includes("hit") && (m.includes("ko") || m.includes("wave")); });
      window.__setDay(d); window.DAILY.render(); return d;
    });
    await page.evaluate(() => document.getElementById("m-dummy").click()); await page.waitForTimeout(200);
    for (let i = 0; i < 12; i++) { await page.keyboard.press("j"); await page.waitForTimeout(40); }
    check("로비 샌드백은 세지 않는다", !(await st(page)).daily.prog.hit, day);
    await page.click("#btn-lobby"); await page.click("#m-play"); await page.click('[data-mode="Wave"]');
    let shot = false;
    for (let i = 0; i < 400; i++) {
      await page.keyboard.press(i % 9 === 8 ? "e" : i % 3 ? "j" : "k"); await page.waitForTimeout(60);
      if (!shot && await page.evaluate(() => document.getElementById("daily-toast").classList.contains("open"))) { shot = true; if (SHOTS) { await page.waitForTimeout(250); await page.screenshot({ path: path.join(SHOTS, "toast.png") }); } }
      const p = (await st(page)).daily.prog;
      if (p.hit >= 5 && (p.ko >= 2 || p.wave >= 1)) break;
    }
    const p = (await st(page)).daily.prog;
    check("실제 전투의 타격과 처치가 쌓인다", p.hit >= 5 && (p.ko >= 1 || p.wave >= 1), JSON.stringify(p));
    check("전투 중에는 미션 버튼이 숨는다", !await page.isVisible("#daily-chip"));
    check("페이지 오류 없음", page.errors.length === 0, page.errors[0]);
    await ctx.close();
  };
  for (const [n, size, lang] of [["PC", { width: 1280, height: 760 }, "ko"], ["좁은 PC", { width: 1024, height: 640 }, "en"], ["세로 휴대폰", { width: 360, height: 640 }, "ja"], ["큰 세로 휴대폰", { width: 412, height: 915 }, "ko"], ["가로 휴대폰", { width: 740, height: 360 }, "zh"]]) jobs.push(async () => {
    const { page, ctx } = await device({ rev: 0 }, { size, save: { lang } });
    const hits = await page.evaluate(() => {
      const box = e => e.getBoundingClientRect(), me = box(document.getElementById("side-menu"));
      const bad = ["top-right", "top-left", "lobby-hint"].filter(i => { const r = box(document.getElementById(i)); return r.width && me.left < r.right && r.left < me.right && me.top < r.bottom && r.top < me.bottom; });
      if (me.left < 0 || me.right > innerWidth || me.top < 0 || me.bottom > innerHeight) bad.push("screen");
      return bad.join();
    });
    check(`${n}: 로비의 다른 요소와 겹치지 않는다`, hits === "", hits);
    if (SHOTS) await page.screenshot({ path: path.join(SHOTS, `${size.width}-lobby.png`) });
    await finish(page);
    await page.waitForTimeout(100);
    await page.click("#daily-chip");
    check(`${n}: 창이 화면 안에 들어오고 가로로 넘치지 않는다`, await page.evaluate(() => { const m = document.querySelector(".dd-modal"), r = m.getBoundingClientRect(); return r.left >= 0 && r.right <= innerWidth && r.top >= 0 && r.bottom <= innerHeight && m.scrollWidth <= m.clientWidth; }));
    if (SHOTS) await page.screenshot({ path: path.join(SHOTS, `${size.width}-modal.png`) });
    await ctx.close();
  });
  await Promise.all(jobs.map(j => j()));
  await fight();
  await browser.close(); srv.close();
  console.log(failed ? `\n${failed} FAILED` : "\nALL PASSED");
  process.exit(failed ? 1 : 0);
})();
