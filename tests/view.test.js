// 카메라와 화면 글자 테스트: SUPER ART 배너 위치, 데미지 숫자 분산, 거리에 따른 줌, 도트 글꼴을 화면 크기별로 확인한다.
// 실행: npm i --no-save playwright && npx playwright install chromium && node tests/view.test.js
const fs = require("fs");
const path = require("path");
const { pathToFileURL } = require("url");
const { chromium } = require("playwright");

const WWW = path.join(__dirname, "..", "www");
let failed = 0;
const check = (name, ok, info = "") => { if (!ok) failed += 1; console.log(`${ok ? "PASS" : "FAIL"}  ${name}${info === "" ? "" : `  (${info})`}`); };

(async () => {
  const browser = await chromium.launch();
  for (const [W, H] of [[1280, 720], [1920, 1080], [844, 390], [390, 844]]) {
    const page = await (await browser.newContext({ viewport: { width: W, height: H } })).newPage(), errors = [], at = `${W}x${H}`;
    page.on("pageerror", e => errors.push(String(e)));
    page.on("console", m => { if (m.text().includes("[GameLoop]")) errors.push(m.text()); });
    await page.addInitScript(() => { sessionStorage.setItem("skipSplash", "1"); localStorage.setItem("ArcadeFight2D_Standalone_v1", JSON.stringify({ lang: "ko", tutorialDone: true, introSeen: true, bgmMuted: true, sfxMuted: true })); });
    await page.route("https://**", r => r.abort());
    await page.route("**/cloud-config.js", r => r.fulfill({ contentType: "text/javascript", body: "" }));
    await page.route("**/engine.js", route => {
      const src = fs.readFileSync(path.join(WWW, "engine.js"), "utf8"), end = src.lastIndexOf("})();");
      const hook = `window.__T = { get f(){return fighters}, set f(v){fighters=v}, get mode(){return mode}, get phase(){return phase}, set phase(v){phase=v}, make: makeActor, atk: performAttack, step, render, snap: snapCamera,
        pop: addPopup, get pops(){return popups}, set pops(v){popups=v}, get zoom(){return camZoom}, get camX(){return camX}, view, limit: popupLimit, banner: showBanner, calm(){ hitstop = slowMo = superFlash = 0; bannerTimer = 0; } };\n`;
      route.fulfill({ contentType: "text/javascript", body: src.slice(0, end).replace(/requestAnimationFrame\(loop\);/g, "if (!window.__stop) requestAnimationFrame(loop);") + hook + src.slice(end) });
    });
    await page.goto(pathToFileURL(path.join(WWW, "index.html")).href);
    await page.waitForFunction(() => window.__T && __T.mode === "Lobby" && document.getElementById("loading-screen").classList.contains("hide"));
    await page.evaluate(() => { document.querySelector("#m-play").click(); document.querySelector('[data-mode="AI"]').click(); });
    await page.waitForFunction(() => __T.mode === "AI" && __T.phase === "Active", null, { timeout: 30000 });
    await page.evaluate(() => { window.__stop = true; });
    await page.waitForTimeout(80);

    const out = await page.evaluate(async ([W, H]) => {
      const T = __T, res = {}, P = VISUAL.popup, C = VISUAL.camera;
      const fresh = (x1, x2) => { T.phase = "Active"; T.calm(); T.pops = []; T.f = [T.make({ isPlayer: true, x: x1, maxHp: 500 }), T.make({ team: "B", x: x2, facing: -1, maxHp: 500 })]; for (const a of T.f) { a.entryT = 1; a.aiCd = 99; } T.snap(); return T.f; };
      const run = n => { for (let i = 0; i < n; i++) { T.f[1].aiCd = 99; T.step(1 / 60); } };
      // 배너: 체력 바 아래, 화면 위쪽. 다른 배너는 원래 자리
      let [a] = fresh(-60, 60);
      a.ult = 100; T.atk(a, "ult"); run(8); T.render();
      await new Promise(r => setTimeout(r, 250));
      const box = document.getElementById("center-banner"), rect = e => e.getBoundingClientRect(), hud = rect(document.getElementById("top-center")).bottom;
      const text = [rect(document.getElementById("cb-title")), rect(document.getElementById("cb-sub"))];
      res.band = { hud, top: rect(box).top, bottom: rect(box).bottom, inside: text.every(t => t.top >= hud - 1 && t.bottom <= rect(box).bottom + 2 && t.left >= 0 && t.right <= W) };
      T.banner("ROUND 2", "", 1); res.normal = (rect(box).top + rect(box).bottom) / 2 / H; T.calm();
      // 데미지 숫자: 빠르게 여러 번 맞아도 겹치지 않는다
      fresh(-40, 40); run(30);
      for (let i = 0; i < 6; i++) { T.pop(20, 72, `-${10 + i}`, "#FFF1B8", i % 2 === 0); run(3); }
      const ps = T.pops, over = []; for (let i = 0; i < ps.length; i++) for (let j = i + 1; j < ps.length; j++) if (Math.abs(ps[i].x - ps[j].x) < (ps[i].w + ps[j].w) / 2 && Math.abs(ps[i].y - ps[j].y) < (ps[i].h + ps[j].h) / 2 - 1) over.push(`${i}-${j}`);
      res.pops = { n: ps.length, over, xs: new Set(ps.map(p => Math.round(p.x))).size };
      const p0 = ps[0], y0 = p0.y; T.pops = [p0]; const l0 = p0.life; run(6); res.rise = (p0.y - y0) / (l0 - p0.life) * P.life; run(60); res.popsLeft = T.pops.length;
      // 줌: 가까우면 커지고 멀면 작아진다. 한 프레임에 크게 튀지 않는다
      const pin = (x1, x2, n) => { for (let i = 0; i < n; i++) { T.f[0].x = x1; T.f[1].x = x2; run(1); } T.f[0].x = x1; T.f[1].x = x2; };
      const zoomAt = d => { fresh(-d / 2, d / 2); pin(-d / 2, d / 2, 150); return T.zoom; };
      res.near = zoomAt(100); res.mid = zoomAt(370); res.far = zoomAt(700); res.max = zoomAt(1000);
      const scr = x => T.view.ox + (x - T.camX) * T.view.zoom;
      T.render(); res.edges = T.f.map(f => Math.round(scr(f.x)));
      fresh(-80, 80); pin(-80, 80, 150); let jump = 0, out = 0, prev = T.zoom;
      for (let i = 0; i < 90; i++) { T.f[0].x = Math.max(-500, -80 - i * 6); T.f[1].x = Math.min(500, 80 + i * 6); run(1); T.render(); jump = Math.max(jump, Math.abs(T.zoom - prev)); prev = T.zoom; if (T.f.some(f => scr(f.x) < 0 || scr(f.x) > W)) out += 1; }
      res.move = [jump, out];
      fresh(-185, 185); pin(-185, 185, 200); const z = T.zoom; pin(-185, 197, 60); res.dead = Math.abs(T.zoom - z);
      // 도트 글꼴: 숫자와 영문만
      res.sprite = [!!PIXEL.textSprite("CRIT -35!", "#FFFFFF"), PIXEL.textSprite("잡기 풀기!", "#FFFFFF") === null];
      res.font = getComputedStyle(document.getElementById("timer-val")).fontFamily.startsWith("HudPixel");
      return res;
    }, [W, H]);
    const b = out.band, f = n => n.toFixed(3);
    check(`${at}: SUPER ART 배너가 체력 바 아래, 화면 위쪽 1/4에 있음`, b.top >= b.hud && b.bottom <= Math.max(H * 0.25, b.hud + 46) + 1 && b.inside, `체력 바 ${Math.round(b.hud)}, 배너 ${Math.round(b.top)}~${Math.round(b.bottom)} / ${H}`);
    check(`${at}: 다른 배너는 원래 자리`, Math.abs(out.normal - 0.36) < 0.02, f(out.normal));
    check(`${at}: 연속 데미지 숫자가 겹치지 않음`, out.pops.n === 6 && !out.pops.over.length && out.pops.xs > 3, out.pops.over.join(" "));
    check(`${at}: 숫자가 40픽셀 떠오르고 사라짐`, Math.abs(out.rise - 40) < 1 && out.popsLeft === 0, `${out.rise.toFixed(1)}, ${out.popsLeft}`);
    const top = H < 480 ? 1.06 : 1.12;
    check(`${at}: 가까우면 줌인, 멀면 줌아웃`, Math.abs(out.near - top) < 0.005 && out.near > out.mid && out.mid > out.far && out.far <= 0.901 && (W < 1000 || out.max > 0.895), [out.near, out.mid, out.far, out.max].map(f).join(" > "));
    check(`${at}: 양 끝에서도 두 파이터가 화면 안`, out.edges.every(x => x > 20 && x < W - 20), out.edges.join());
    check(`${at}: 멀어지는 동안 줌이 튀지 않고 화면 밖으로 나가지 않음`, out.move[0] < 0.04 && out.move[1] === 0, `${f(out.move[0])}, ${out.move[1]}`);
    check(`${at}: 거리가 조금 흔들릴 때는 줌 고정`, out.dead < 0.002, f(out.dead));
    check(`${at}: 숫자와 영문만 도트 글꼴`, out.sprite.every(Boolean) && out.font, out.sprite.join());
    check(`${at}: 실행 오류 없음`, !errors.length, errors.slice(0, 2).join(" | "));
    await page.close();
  }
  await browser.close();
  console.log(failed ? `\n${failed}개 실패` : "\n모두 통과");
  process.exit(failed ? 1 : 0);
})();
