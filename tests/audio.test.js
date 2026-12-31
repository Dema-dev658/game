// 사운드 테스트: 로비, 전투, 보스에서 음악이 바뀌는지, 효과음 파일이 모두 재생되는지 확인한다.
// 실행: npm i --no-save playwright && npx playwright install chromium && node tests/audio.test.js
const fs = require("fs");
const http = require("http");
const path = require("path");
const { pathToFileURL } = require("url");
const { chromium } = require("playwright");

const WWW = path.join(__dirname, "..", "www");
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css" };
let failed = 0;
const check = (name, ok, info = "") => {
  if (!ok) failed += 1;
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}${info === "" ? "" : `  (${info})`}`);
};

async function open(browser, url) {
  const page = await (await browser.newContext({ viewport: { width: 1100, height: 680 } })).newPage();
  page.errors = [];
  page.on("pageerror", e => page.errors.push(String(e)));
  await page.addInitScript(() => {
    localStorage.setItem("ArcadeFight2D_Standalone_v1", JSON.stringify({ lang: "ko", tutorialDone: true, introSeen: true }));
    // Records every sound that starts, with its length and loudness
    window.__S = [];
    const start = AudioBufferSourceNode.prototype.start;
    AudioBufferSourceNode.prototype.start = function (...a) {
      const d = this.buffer.getChannelData(0);
      let pk = 0;
      for (let i = 0; i < d.length; i += 7) pk = Math.max(pk, Math.abs(d[i]));
      window.__S.push({ loop: this.loop, sec: this.buffer.duration, pk });
      return start.apply(this, a);
    };
  });
  await page.route("**/cloud-config.js", r => r.fulfill({ contentType: "text/javascript", body: "" })); // 로그인 화면 없이 시작
  await page.route("**/engine.js", route => {
    const src = fs.readFileSync(path.join(WWW, "engine.js"), "utf8"), end = src.lastIndexOf("})();");
    const hook = "window.__T = { get mode(){return mode}, get phase(){return phase}, set phase(v){phase=v}, get f(){return fighters}, set f(v){fighters=v}, startMode, startLobby, spawnWave, startStoryChapter };\n";
    route.fulfill({ contentType: "text/javascript", body: src.slice(0, end) + hook + src.slice(end) });
  });
  await page.route(/^https:/, r => r.abort());
  await page.goto(url);
  await page.waitForFunction(() => window.__T);
  return page;
}
const track = async (page, want) => page.waitForFunction(w => AUDIO.getTrack() === w && AUDIO.isPlaying(), want, { timeout: 8000 }).then(() => true, () => false);

(async () => {
  const server = http.createServer((q, r) => {
    const f = path.join(WWW, decodeURIComponent(q.url.split("?")[0]).replace(/\/$/, "/index.html"));
    if (!f.startsWith(WWW) || !fs.existsSync(f)) { r.statusCode = 404; r.end(); return; }
    r.setHeader("content-type", TYPES[path.extname(f)] || "application/octet-stream");
    r.end(fs.readFileSync(f));
  }).listen(0);
  const browser = await chromium.launch();
  try {
    const page = await open(browser, `http://localhost:${server.address().port}/`);
    check("첫 입력 전에는 음악이 없음", !(await page.evaluate(() => AUDIO.isPlaying())));
    await page.keyboard.press("KeyA");
    check("로비 음악", await track(page, "lobby"));
    await page.evaluate(() => __T.startMode("AI"));
    check("전투 음악", await track(page, "fight"));
    await page.evaluate(() => __T.startMode("Wave"));
    await page.evaluate(() => __T.spawnWave(3));
    check("웨이브 3 보스 음악", await track(page, "boss"));
    await page.evaluate(() => { __T.phase = "Over"; __T.f = __T.f.filter(f => !f.isBoss); });
    await page.waitForTimeout(200);
    check("승리 연출 동안 보스 음악 유지", await page.evaluate(() => AUDIO.getTrack() === "boss"));
    await page.evaluate(() => { __T.phase = "Active"; });
    check("보스가 사라지면 전투 음악", await track(page, "fight"));
    await page.evaluate(() => __T.spawnWave(15));
    check("히든 보스 음악", await track(page, "boss"));
    await page.evaluate(() => __T.startLobby());
    check("로비로 돌아오면 로비 음악", await track(page, "lobby"));
    const loops = await page.evaluate(() => __S.filter(s => s.loop).map(s => s.sec.toFixed(2)));
    check("음악은 바뀔 때만 새로 시작", loops.length === 6, loops.join(", "));

    const bad = await page.evaluate(async () => {
      const out = [];
      for (const n of ["Whoosh", "WhooshHeavy", "PunchLight", "PunchHeavy", "Crit", "Guard", "Parry", "GuardBreak", "Dash", "Jump", "Land", "SuperFlash", "Ultimate", "KO", "Coin", "Victory", "Click", "BossWarn", "Fight"]) {
        __S.length = 0; AUDIO.sfx(n);
        if (__S.length !== 1 || __S[0].pk < 0.02) out.push(n);
      }
      return out;
    });
    check("효과음 19가지가 파일로 재생됨", bad.length === 0, bad.join(", "));
    const off = await page.evaluate(() => { AUDIO.toggleSFX(); __S.length = 0; AUDIO.sfx("KO"); AUDIO.toggleSFX(); return __S.length; });
    check("효과음 끄기", off === 0);
    check("스크립트 오류 없음", page.errors.length === 0, page.errors.join(" | "));

    const local = await open(browser, pathToFileURL(path.join(WWW, "index.html")).href);
    await local.keyboard.press("KeyA");
    check("index.html을 직접 열어도 음악이 나옴", await track(local, "lobby"));
    await local.evaluate(() => { AUDIO.sfx("KO"); __T.startMode("AI"); });
    check("직접 열었을 때도 음악이 바뀜", await track(local, "fight"));
    check("직접 열었을 때 오류 없음", local.errors.length === 0, local.errors.join(" | "));
  } finally { await browser.close(); server.close(); }
  console.log(failed ? `\n${failed}개 실패` : "\n모두 통과");
  process.exit(failed ? 1 : 0);
})();
