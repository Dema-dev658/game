// 랭킹 E2E 테스트: 브라우저 두 개가 실제로 가입, 매칭, 대전하고 점수가 에뮬레이터 서버에 반영되는지 본다.
// 실행: npx firebase-tools emulators:start --only firestore,auth --project arcade-fight-2d 를 (firestore.rules 와 함께) 켜 두고
//       npm i --no-save peer@1 playwright && node tests/ranking.test.js [match|quit|unranked]
const fs = require("fs");
const path = require("path");
const http = require("http");
const { chromium } = require("playwright");
const { PeerServer } = require("peer");
const WWW = path.join(__dirname, "..", "www");
const FS = "http://127.0.0.1:8080", AUTH = "http://127.0.0.1:9099";
const DOCS = "/v1/projects/arcade-fight-2d/databases/(default)/documents";
const SHOTS = process.env.SHOTS;
const PORTS = { match: 9421, quit: 9431, unranked: 9441 };
const sleep = ms => new Promise(r => setTimeout(r, ms));
let failed = 0;
const check = (name, ok, info = "") => { if (!ok) failed += 1; console.log(`${ok ? "PASS" : "FAIL"}  ${name}${info === "" ? "" : `  (${info})`}`); };
const until = (page, fn, ms = 15000, arg = null) => page.waitForFunction(fn, arg, { timeout: ms }).then(() => true, () => false);

async function openClient(browser, port, { down = false, ctx = null } = {}) {
  if (!ctx) {
    ctx = await browser.newContext({ viewport: { width: 1100, height: 680 } });
    await ctx.addInitScript(port => {
      window.NET_CONFIG = { host: "127.0.0.1", port, path: "/", secure: false, config: { iceServers: [] } };
      if (!localStorage.getItem("ArcadeFight2D_Standalone_v1")) localStorage.setItem("ArcadeFight2D_Standalone_v1", JSON.stringify({ lang: "ko", tutorialDone: true, introSeen: true, bgmMuted: true, sfxMuted: true }));
    }, port);
    const proxy = base => async route => {
      const u = new URL(route.request().url());
      if (down && /ranks|rankMatches|batchGet|runQuery/.test(u.pathname + (route.request().postData() || ""))) return route.fulfill({ status: 403, json: { error: { status: "PERMISSION_DENIED" } } });
      try { await route.fulfill({ response: await route.fetch({ url: base(u) }) }); } catch (_) {}
    };
    await ctx.route("https://identitytoolkit.googleapis.com/**", proxy(u => `${AUTH}/identitytoolkit.googleapis.com${u.pathname}${u.search}`));
    await ctx.route("https://securetoken.googleapis.com/**", proxy(u => `${AUTH}/securetoken.googleapis.com${u.pathname}${u.search}`));
    await ctx.route("https://firestore.googleapis.com/**", proxy(u => FS + u.pathname + u.search));
    await ctx.route("https://api.github.com/**", r => r.abort());
    await ctx.route("**/engine.js", async route => {
      const src = fs.readFileSync(path.join(WWW, "engine.js"), "utf8"), end = src.lastIndexOf("})();");
      await route.fulfill({ contentType: "text/javascript", body: src.slice(0, end) + "window.__T = { get mode(){return mode}, get phase(){return phase}, get net(){return net}, get f(){return fighters}, setWins(a,b){p1Wins=a;p2Wins=b} };\n" + src.slice(end) });
    });
  }
  const page = ctx.pages()[0] || await ctx.newPage();
  await page.addInitScript(() => sessionStorage.setItem("skipSplash", "1"));
  page.errors = [];
  page.on("pageerror", e => { if (page.url() !== "about:blank") page.errors.push(String(e)); });
  page.on("console", m => { if (page.url() !== "about:blank" && /\[(GameLoop|Ranking|Account)\]/.test(m.text())) page.errors.push(m.text()); });
  await page.goto(`http://127.0.0.1:${port + 1}/index.html`);
  await until(page, () => window.__T && __T.mode === "Lobby" && document.getElementById("loading-screen").classList.contains("hide"));
  return page;
}
const signUp = (p, nick) => p.evaluate(async nick => {
  await ACCOUNT.signUp(`${nick}${Date.now()}@test.dev`, "password1", nick);
  document.getElementById("acc-overlay").classList.remove("open");
  return ACCOUNT.getUser().uid;
}, nick);
const find = async p => { await p.click("#m-play"); await p.click('[data-mode="1v1"]'); };
const active = p => until(p, () => __T.mode === "Online" && __T.phase === "Active");
const toastHas = (p, text, ms = 25000) => until(p, x => document.getElementById("rank-toast").textContent.includes(x), ms, text);
const lobby = p => until(p, () => __T.mode === "Lobby", 30000);
const server = async rel => { const r = await fetch(`${FS}${DOCS}/${rel}`, { headers: { Authorization: "Bearer owner" } }); return r.ok ? Object.fromEntries(Object.entries((await r.json()).fields).map(([k, v]) => [k, Object.values(v)[0]])) : null; };
async function meet(a, b) {
  await find(a); await sleep(500); await find(b);
  return (await active(a)) && (await active(b));
}
// 호스트 화면에서 마지막 라운드를 끝낸다
async function endMatch(a, b, aWins) {
  await sleep(500);
  for (const p of [a, b]) await p.evaluate(w => __T.setWins(w ? 1 : 0, w ? 0 : 1), p === a ? aWins : !aWins);
  const aHost = await a.evaluate(() => __T.net.host);
  await (aHost ? a : b).evaluate(win => { __T.f[win ? 1 : 0].hp = 0; }, aHost ? aWins : !aWins);
}
const noErrors = ps => { const e = ps.flatMap(p => p.errors); check("실행 오류 없음", !e.length, e.join(" | ")); };

async function match(browser, port) {
  const a = await openClient(browser, port), b = await openClient(browser, port);
  const ua = await signUp(a, "용사하나"), ub = await signUp(b, "용사둘");
  check("[대전] 배지는 배치 전", (await a.textContent("#rank-badge")) === "랭킹");
  check("[대전] 매칭", await meet(a, b));
  check("[대전] 양쪽에 랭킹전 안내", (await toastHas(a, "랭킹전!")) && (await toastHas(b, "랭킹전!")));
  if (SHOTS) await a.screenshot({ path: `${SHOTS}/start.png` });
  await endMatch(a, b, true);
  check("[대전] 이긴 쪽 +16", await toastHas(a, "+16"), await a.textContent("#rank-toast"));
  check("[대전] 진 쪽 -8", await toastHas(b, "-8"), await b.textContent("#rank-toast"));
  if (SHOTS) await a.screenshot({ path: `${SHOTS}/win.png` });
  const ra = await server(`ranks/${ua}`), rb = await server(`ranks/${ub}`);
  check("[대전] 서버 점수", ra.rating === "1016" && ra.wins === "1" && ra.cur === "" && rb.rating === "992" && rb.losses === "1" && rb.cur === "", JSON.stringify([ra, rb]));
  await lobby(a); await lobby(b);

  // 승급: 점수를 문턱 바로 아래로 옮겨 두고 한 판 더
  await fetch(`${FS}${DOCS}/ranks/${ub}?updateMask.fieldPaths=rating`, { method: "PATCH", headers: { Authorization: "Bearer owner", "Content-Type": "application/json" }, body: JSON.stringify({ fields: { rating: { integerValue: "1095" } } }) });
  check("[대전] 두 번째 판", await meet(b, a));
  check("[대전] 두 번째도 랭킹전", (await toastHas(a, "랭킹전!")) && (await toastHas(b, "랭킹전!")));
  await endMatch(a, b, false);
  check("[대전] 실버 승급 표시", await toastHas(b, "승급! 실버"), await b.textContent("#rank-toast"));
  await lobby(b); await sleep(300);
  await b.click("#rank-badge");
  check("[대전] 순위표", await until(b, () => document.querySelectorAll(".rk-row").length >= 2 && document.querySelector(".rk-row.mine .rk-name").textContent === "용사둘"));
  check("[대전] 내 순위와 전적", /1위/.test(await b.textContent(".rk-side")) && /1승 1패/.test(await b.textContent(".rk-side")), await b.textContent(".rk-side"));
  await b.evaluate(() => I18N.setLang("en"));
  check("[대전] 언어 전환", await until(b, () => /Silver/.test(document.querySelector(".rk-me").textContent)));
  await b.keyboard.press("Escape");
  check("[대전] Esc로 닫힘", !(await b.evaluate(() => document.getElementById("rank-overlay").classList.contains("open"))));
  await a.evaluate(() => ACCOUNT.deleteAccount("password1"));
  check("[대전] 계정을 지우면 순위표에서도 삭제", (await server(`ranks/${ua}`)) === null);
  noErrors([a, b]);
}

async function quit(browser, port) {
  const a = await openClient(browser, port), b = await openClient(browser, port);
  const ua = await signUp(a, "남은사람"), ub = await signUp(b, "나간사람");
  check("[이탈] 매칭", await meet(a, b));
  await toastHas(a, "랭킹전!"); await toastHas(b, "랭킹전!");
  await b.evaluate(() => document.getElementById("btn-lobby").click());
  check("[이탈] 중간에 나가면 패배", await toastHas(b, "-8"), await b.textContent("#rank-toast"));
  check("[이탈] 남은 쪽은 승리", await toastHas(a, "+16", 30000), await a.textContent("#rank-toast"));
  await lobby(a); await lobby(b);

  // 앱을 닫은 경우
  check("[이탈] 두 번째 매칭", await meet(a, b));
  await toastHas(a, "랭킹전!"); await toastHas(b, "랭킹전!");
  const ctx = b.context();
  // 닫히는 페이지의 요청은 테스트 중계가 받지 못하므로, 닫힘 신호를 먼저 보내고 요청이 나간 뒤 닫는다
  await b.evaluate(() => window.dispatchEvent(new Event("pagehide")));
  await sleep(800);
  await b.goto("about:blank");
  check("[이탈] 앱을 닫아도 남은 쪽 승점", await toastHas(a, "+15", 40000), await a.textContent("#rank-toast"));
  const b2 = await openClient(browser, port, { ctx });
  let r = null;
  for (let i = 0; i < 20 && (!r || r.losses !== "2"); i++) { await sleep(500); r = await server(`ranks/${ub}`); }
  check("[이탈] 다시 켜면 패배 반영", r.losses === "2" && r.cur === "", JSON.stringify(r));
  await lobby(a);

  // 상대가 보고 없이 사라진 경우: 앱이 강제로 꺼진 것처럼 저장과 통신을 모두 끊는다
  check("[이탈] 세 번째 매칭", await meet(a, b2));
  await toastHas(a, "랭킹전!"); await toastHas(b2, "랭킹전!");
  const cur = (await server(`ranks/${ua}`)).cur, before = Number((await server(`ranks/${ua}`)).rating);
  await ctx.route("https://firestore.googleapis.com/**", r => r.abort());
  await b2.goto("about:blank");
  check("[이탈] 결과 확인 중 안내", await toastHas(a, "확인하는 중", 15000));
  await sleep(12000);
  check("[이탈] 상대 보고 전에는 점수가 그대로", Number((await server(`ranks/${ua}`)).rating) === before);
  await fetch(`${FS}${DOCS}/rankMatches/${cur}?updateMask.fieldPaths=at`, { method: "PATCH", headers: { Authorization: "Bearer owner", "Content-Type": "application/json" }, body: JSON.stringify({ fields: { at: { timestampValue: new Date(Date.now() - 8 * 60000).toISOString() } } }) });
  await a.reload(); // 앱을 다시 켜도 이어서 정산한다
  for (let i = 0; i < 30 && Number((await server(`ranks/${ua}`)).rating) === before; i++) await sleep(500);
  const end = await server(`ranks/${ua}`);
  check("[이탈] 7분이 지나면 승점", Number(end.rating) > before && end.wins === "3" && end.cur === "", JSON.stringify(end));
  noErrors([a, b]);
}

async function unranked(browser, port) {
  const a = await openClient(browser, port), b = await openClient(browser, port, { down: true });
  const ua = await signUp(a, "정상서버");
  await signUp(b, "규칙없음");
  check("[점수 없음] 규칙이 없는 서버에서도 매칭과 대전", await meet(a, b));
  check("[점수 없음] 양쪽에 안내", (await toastHas(a, "점수 없이")) && (await toastHas(b, "점수 없이")));
  await endMatch(a, b, true);
  check("[점수 없음] 대전이 끝나고 로비로", (await lobby(a)) && (await lobby(b)));
  await b.click("#rank-badge");
  check("[점수 없음] 순위표 안내", await until(b, () => /불러올 수 없습니다/.test(document.getElementById("rk-body").textContent)));
  await b.keyboard.press("Escape");
  check("[점수 없음] 점수는 그대로", !((await server(`ranks/${ua}`)) || {}).cur);

  // 친구 방
  await b.context().close();
  const c = await openClient(browser, port);
  const uc = await signUp(c, "친구");
  await a.click("#m-play"); await a.click('[data-mode="Friend"]'); await a.click("#mm-room-1");
  await until(a, () => document.getElementById("mm-code").textContent.length === 5);
  const code = await a.textContent("#mm-code");
  await c.click("#m-play"); await c.click('[data-mode="Friend"]'); await c.fill("#mm-room-input", code); await c.click("#mm-room-join");
  check("[점수 없음] 친구 방 대전", (await active(a)) && (await active(c)));
  await sleep(2500);
  check("[점수 없음] 친구 방은 랭킹전이 아님", (await server(`ranks/${uc}`)) === null);
  await a.click("#btn-lobby"); await lobby(c); await lobby(a);

  // 로그인하지 않은 상대
  const d = await openClient(browser, port);
  await d.evaluate(() => document.getElementById("acc-overlay").classList.remove("open"));
  check("[점수 없음] 비로그인 상대와 매칭", await meet(a, d));
  check("[점수 없음] 상대가 비로그인이라는 안내", (await toastHas(a, "상대가 로그인하지")) && (await toastHas(d, "로그인하지 않아")));
  noErrors([a, c, d]);
}

(async () => {
  const picked = process.argv[2] ? [process.argv[2]] : Object.keys(PORTS);
  // 다시 켜기를 시험해야 하는데 file://은 새로 열 때 저장소가 비어 보일 때가 있어 http로 연다
  const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".png": "image/png" };
  const serve = (req, res) => fs.readFile(path.join(WWW, decodeURIComponent(new URL(req.url, "http://x").pathname)), (e, d) => { res.writeHead(e ? 404 : 200, { "Content-Type": TYPES[path.extname(req.url)] || "application/octet-stream" }); res.end(d); });
  for (const k of picked) { PeerServer({ port: PORTS[k], host: "127.0.0.1", path: "/" }); http.createServer(serve).listen(PORTS[k] + 1, "127.0.0.1"); }
  const browser = await chromium.launch({ args: ["--disable-features=WebRtcHideLocalIpsWithMdns", "--disable-background-timer-throttling", "--disable-renderer-backgrounding"] });
  const run = { match, quit, unranked };
  for (const r of await Promise.allSettled(picked.map(k => run[k](browser, PORTS[k])))) if (r.status === "rejected") { failed += 1; console.log("FAIL ", r.reason); }
  await browser.close();
  console.log(failed ? `\n${failed}개 실패` : "\n모두 통과");
  process.exit(failed ? 1 : 0);
})();
