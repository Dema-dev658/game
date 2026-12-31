// 사운드 테스트: 음악과 스테이지 배경음 전환, 효과음 파일, 상황별 효과음 연결을 확인한다.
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

async function open(browser, url, extra = {}) {
  const page = await (await browser.newContext({ viewport: { width: 1100, height: 680 } })).newPage();
  await page.addInitScript(() => sessionStorage.setItem("skipSplash", "1"));
  page.errors = [];
  page.on("pageerror", e => page.errors.push(String(e)));
  await page.addInitScript(extra => {
    localStorage.setItem("ArcadeFight2D_Standalone_v1", JSON.stringify({ lang: "ko", tutorialDone: true, introSeen: true, ...extra }));
    // Records every sound that starts, with its length and loudness
    window.__S = []; window.__W = [];
    const start = AudioBufferSourceNode.prototype.start;
    AudioBufferSourceNode.prototype.start = function (...a) {
      const d = this.buffer.getChannelData(0);
      let pk = 0;
      for (let i = 0; i < d.length; i += 7) pk = Math.max(pk, Math.abs(d[i]));
      window.__S.push({ loop: this.loop && this.buffer.duration > 13, amb: this.loop && this.buffer.duration <= 13, sec: this.buffer.duration, pk });
      window.__W.push({ at: a[0] || 0, sec: this.buffer.duration });
      return start.apply(this, a);
    };
  }, extra);
  await page.route("**/cloud-config.js", r => r.fulfill({ contentType: "text/javascript", body: "" })); // 로그인 화면 없이 시작
  await page.route("**/engine.js", route => {
    const src = fs.readFileSync(path.join(WWW, "engine.js"), "utf8"), end = src.lastIndexOf("})();");
    const hook = "window.__T = { get mode(){return mode}, get phase(){return phase}, set phase(v){phase=v}, get f(){return fighters}, set f(v){fighters=v}, set time(v){roundTimer=v}, set stage(v){stageOverride=v}, startMode, startLobby, spawnWave };\n";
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

    const names = fs.readdirSync(path.join(WWW, "assets/audio/sfx")).map(f => f.replace(".wav", ""));
    const listed = [...fs.readFileSync(path.join(WWW, "audio.js"), "utf8").match(/SFX_NAMES = \[([\s\S]*?)\];/)[1].matchAll(/"(\w+)"/g)].map(m => m[1]);
    check("효과음 목록과 파일이 일치", names.slice().sort().join() === listed.slice().sort().join(), `${names.length}개`);
    const used = [...["engine.js", "opening.js", "account-ui.js"].map(f => fs.readFileSync(path.join(WWW, f), "utf8")).join("\n").matchAll(/AUDIO\.sfx\("(\w+)"/g)].map(m => m[1]);
    const cues = [...fs.readFileSync(path.join(WWW, "opening.js"), "utf8").match(/const CUES = \{([\s\S]*?)\};/)[1].matchAll(/"(\w+)"/g)].map(m => m[1]);
    const unknown = [...new Set([...used, ...cues])].filter(n => !listed.includes(n));
    check("코드가 부르는 효과음이 모두 있음", unknown.length === 0, unknown.join(", "));
    const bad = await page.evaluate(names => names.filter(n => { __S.length = 0; AUDIO.sfx(n); return __S.length !== 1 || __S[0].pk < 0.02; }), names);
    check("효과음이 모두 파일로 재생됨", bad.length === 0, bad.join(", "));

    // 상황별 효과음: AUDIO.sfx 호출 이름을 기록한다
    await page.evaluate(() => { window.__N = []; const s = AUDIO.sfx; AUDIO.sfx = (n, o) => { __N.push(n); s(n, o); }; });
    const heard = (name, act, want) => page.evaluate(act).then(() => page.waitForFunction(w => __N.includes(w), want, { timeout: 6000 })).then(() => check(name, true), () => check(name, false, want));
    const clear = () => page.evaluate(() => { __N.length = 0; });
    await page.evaluate(() => __T.startMode("AI"));
    await heard("대전 소개 소리", () => {}, "VS");
    await page.waitForFunction(() => __T.phase === "Active", null, { timeout: 8000 });
    await heard("필살기 준비 소리", () => { __T.f[0].ult = 100; }, "UltReady");
    await heard("체력 부족 심장 소리", () => { __T.f[0].hp = 10; __T.f[0].invuln = 5; }, "LowHP");
    await clear(); await page.keyboard.down("KeyA");
    await heard("발소리", () => { __T.f[0].invuln = 5; __T.f[0].stun = 0; }, "Step");
    await page.keyboard.up("KeyA");
    await heard("마지막 10초 소리", () => { __T.f[0].invuln = 9; __T.time = 10; }, "Tick");
    await clear();
    await heard("쓰러지는 소리", () => { __T.f[1].hp = 0; __T.f[1].vy = 300; }, "BodyFall");
    const amb = await page.evaluate(() => new Promise(r => { __S.length = 0; __T.stage = "RooftopRain"; setTimeout(() => r(__S.filter(s => s.amb).length), 800); }));
    check("스테이지가 바뀌면 배경음도 바뀜", amb === 1, amb);

    // 아나운서: 부른 순서와 겹침 없이 이어 말하는지 확인한다
    const voiceFiles = fs.readdirSync(path.join(WWW, "assets/audio/voice")).map(f => f.replace(".wav", "")).sort();
    const said = [...new Set([...fs.readFileSync(path.join(WWW, "engine.js"), "utf8").matchAll(/AUDIO\.say\(([^;]*)\);/g)].flatMap(m => [...m[1].matchAll(/"(\w+)"/g)].map(x => x[1])))];
    check("아나운서 12마디가 모두 쓰임", voiceFiles.length === 12 && voiceFiles.every(v => said.includes(v)), voiceFiles.filter(v => !said.includes(v)).join(", "));
    await page.evaluate(() => { __T.startLobby(); window.__V = []; const s = AUDIO.say; AUDIO.say = (n, i) => { __V.push(n); s(n, i); }; __T.startMode("AI"); });
    await page.waitForFunction(() => __T.phase === "Active", null, { timeout: 8000 });
    await page.evaluate(() => { for (const f of __T.f) f.invuln = 99; __T.f[1].hp = 0; });
    await page.waitForFunction(() => __V.filter(v => v === "Fight").length === 2, null, { timeout: 12000 }).catch(() => {});
    await page.evaluate(() => { for (const f of __T.f) f.invuln = 99; __T.f[1].hp = 0; });
    await page.waitForFunction(() => __V.includes("YouWin"), null, { timeout: 8000 }).catch(() => {});
    const order = await page.evaluate(() => __V.join(" "));
    check("대전 한 판의 순서", order === "Round1 Fight KO Round2 Fight KO Perfect YouWin", order);
    const gaps = await page.evaluate(() => { AUDIO.hushVoice(); __W.length = 0; AUDIO.say("KO"); AUDIO.say("Perfect"); AUDIO.say("YouWin"); AUDIO.say("Combo", true); return __W.map((w, i) => i ? w.at - __W[i - 1].at - __W[i - 1].sec : 0); });
    check("겹치지 않고 이어 말함", gaps.length === 3 && gaps.every(g => g > -0.31), gaps.map(g => g.toFixed(2)).join(", "));
    const mute = await page.evaluate(() => { AUDIO.setVoice(false); __W.length = 0; AUDIO.say("KO"); const n = __W.length; AUDIO.setVoice(true); return n; });
    check("아나운서 끄기", mute === 0);
    await page.evaluate(() => __T.startLobby());

    const op = await open(browser, `http://localhost:${server.address().port}/`, { introSeen: false });
    await op.waitForFunction(() => OPENING.isPicking());
    await op.keyboard.press("Digit1"); // 언어를 고르면 컷신이 시작된다
    await op.waitForFunction(() => OPENING.isActive() && AUDIO.getTrack() === "story", null, { timeout: 8000 }).catch(() => {});
    check("오프닝 음악", await op.evaluate(() => AUDIO.getTrack()) === "story", await op.evaluate(() => AUDIO.getTrack()));
    for (let i = 0; i < 40 && await op.evaluate(() => OPENING.isActive() && OPENING.scene() !== "war"); i++) { await op.keyboard.press("Space"); await op.waitForTimeout(60); }
    check("전쟁 장면에서 음악이 바뀜", await track(op, "boss"));
    await op.keyboard.press("Escape");
    check("오프닝을 건너뛰면 로비 음악", await track(op, "lobby"));
    check("오프닝 오류 없음", op.errors.length === 0, op.errors.join(" | "));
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
