// 2D ARCADE FIGHT — Opening cinematic (첫 실행 컷신)
// 평범한 하루 → 전쟁 → 추락 → 게임 세상에서 눈을 뜬다. 낮은 해상도 캔버스에 그려 도트로 확대한다.
window.OPENING = (() => {
  const AUDIO = window.AUDIO, I18N = window.I18N;
  const save = window.SAVE_STORE.get();
  const lang = () => (I18N ? I18N.getLang() : "ko");
  const pick = o => o[lang()] || o.ko;

  const NAMES = {
    me: { ko: "나", en: "Me", ja: "ぼく", zh: "我" },
    elder: { ko: "마을 장로", en: "Village Elder", ja: "村の長老", zh: "村中长老" },
    voice: { ko: "???", en: "???", ja: "???", zh: "???" },
    alert: { ko: "긴급 재난 문자", en: "EMERGENCY ALERT", ja: "緊急速報", zh: "紧急警报" }
  };
  const UI = {
    skip: { ko: "건너뛰기", en: "SKIP", ja: "スキップ", zh: "跳过" },
    next: { ko: "다음 ▶", en: "Next ▶", ja: "次へ ▶", zh: "下一步 ▶" },
    replay: { ko: "오프닝 다시 보기", en: "Replay opening", ja: "オープニングを見る", zh: "重看开场动画" }
  };
  // 간판 글자
  const SIGNS = {
    ko: ["편의점", "분식", "PC방", "약국", "서점", "카페"], en: ["MART", "DINER", "GAMES", "DRUGS", "BOOKS", "CAFE"],
    ja: ["コンビニ", "食堂", "ゲーム", "薬局", "書店", "カフェ"], zh: ["便利店", "小吃", "网吧", "药店", "书店", "咖啡"]
  };
  // who 가 없으면 내레이션, text 가 없으면 dur 초 동안 그림만 보여 준다
  const BEATS = [
    { scene: "street", text: { ko: "그날도 평범한 하루였다.", en: "It was just another ordinary day.", ja: "その日も、いつもと同じ一日だった。", zh: "那天，也只是平凡的一天。" } },
    { scene: "street", who: "me", text: { ko: "얼른 집에 가서 게임이나 한 판 해야지!", en: "Can't wait to get home and play a round!", ja: "早く帰ってゲームでも一戦やろう!", zh: "赶快回家打一局游戏吧！" } },
    { scene: "alarm", who: "alert", text: { ko: "전쟁이 시작되었습니다. 즉시 가까운 대피소로 이동하십시오.", en: "War has broken out. Move to the nearest shelter immediately.", ja: "戦争が始まりました。ただちに近くの避難所へ移動してください。", zh: "战争已经爆发。请立即前往最近的避难所。" } },
    { scene: "alarm", who: "me", text: { ko: "전쟁이라고…? 말도 안 돼!", en: "War...? That can't be!", ja: "戦争だって…? うそだろ!", zh: "战争……？怎么可能！" } },
    { scene: "war", dur: 2.4 },
    { scene: "war", who: "me", text: { ko: "땅이… 갈라진다!", en: "The ground... it's splitting!", ja: "地面が… 割れる!", zh: "地面……裂开了！" } },
    { scene: "crack", dur: 1.9 },
    { scene: "fall", who: "me", text: { ko: "으아아아아악!", en: "AAAAAAAAGH!", ja: "うわあああああっ!", zh: "啊啊啊啊啊！" } },
    { scene: "fall", text: { ko: "끝이 보이지 않는 바닥으로, 아래로, 더 아래로.", en: "Down, and down, into a pit with no bottom.", ja: "底の見えない闇へ、下へ、もっと下へ。", zh: "向着看不见底的深渊，一直坠落，坠落。" } },
    { scene: "black", dur: 1.3 },
    { scene: "black", who: "voice", text: { ko: "…이보시오. 이보시오!", en: "...Hey. Hey, you!", ja: "…これ。これ、お主!", zh: "……喂。喂！" } },
    { scene: "wake", who: "voice", text: { ko: "젊은이, 이제 일어났소?", en: "Are you awake now, young one?", ja: "若いの、目が覚めたか?", zh: "年轻人，你醒了吗？" } },
    { scene: "village", who: "me", text: { ko: "여긴 어디지…? 잠깐, 내 손이 도트로 변했잖아?!", en: "Where am I...? Wait, my hands are made of pixels?!", ja: "ここはどこだ…? 待って、手がドット絵になってる?!", zh: "这是哪里……？等等，我的手变成像素了？！" } },
    { scene: "village", who: "elder", text: { ko: "황혼 마을이오. 그대가 살던 곳에서는 '게임 세상'이라 부른다더군.", en: "This is Twilight Village. Where you come from, they call it a 'game world'.", ja: "ここは黄昏の村。お主のいた所では「ゲームの世界」と呼ぶそうじゃな。", zh: "这里是黄昏村。在你原来的地方，人们叫它“游戏世界”。" } },
    { scene: "village", who: "me", text: { ko: "게임 세상이라고요? 그럼 저는 어떻게 돌아가죠?", en: "A game world? Then how do I get back?", ja: "ゲームの世界? じゃあ、どうやって帰れば?", zh: "游戏世界？那我要怎么回去？" } },
    { scene: "village", who: "elder", text: { ko: "일식 도장의 화염 오니를 쓰러뜨리면 돌아갈 길이 열릴지도 모르오.", en: "Defeat the Flame Oni of the Eclipse Dojo, and a way home may open.", ja: "日食道場の炎鬼を倒せば、帰り道が開けるかもしれぬ。", zh: "打倒日食道场的烈焰鬼王，回去的路或许就会打开。" } },
    { scene: "village", who: "me", text: { ko: "좋아요. 싸우는 법부터 알려 주세요!", en: "All right. Teach me how to fight!", ja: "わかりました。まず戦い方を教えてください!", zh: "好。请先教我怎么战斗！" } }
  ];

  // ---- DOM -----------------------------------------------------------------
  const el = (tag, props, ...kids) => { const n = Object.assign(document.createElement(tag), props || {}); n.append(...kids); return n; };
  const cv = el("canvas"), who = el("div", { id: "op-who" }), txt = el("div", { id: "op-text" }), next = el("div", { id: "op-next" });
  const box = el("div", { id: "op-box", className: "px-win" }, who, txt, next);
  const skipBtn = el("button", { id: "op-skip", type: "button", className: "px-btn" });
  const root = el("div", { id: "opening" }, cv, box, skipBtn);
  document.getElementById("game-wrap").append(root);
  let g = cv.getContext("2d");

  const H = 216, GY = 158; // 화면 높이, 땅 높이
  let W = 384;
  function resize() {
    const w = root.clientWidth || window.innerWidth, h = root.clientHeight || window.innerHeight;
    W = Math.max(160, Math.min(520, Math.round(H * w / h)));
    cv.width = W; cv.height = H;
    const s = Math.min(w / W, h / H);
    cv.style.width = `${Math.ceil(W * s)}px`; cv.style.height = `${Math.ceil(H * s)}px`;
  }
  window.addEventListener("resize", () => { if (active || picking) resize(); });

  // ---- Images --------------------------------------------------------------
  const IMG = {};
  function load() {
    for (const [k, src] of Object.entries({
      daily: "assets/story/hero_daily.png", hero: "assets/fighters/sheet_default.png",
      elder: "assets/fighters/sheet_inkronin.png", village: "assets/stages/MidnightStreet.png"
    })) if (!IMG[k]) { IMG[k] = new Image(); IMG[k].src = src; }
  }
  const ready = i => i && i.complete && i.naturalWidth > 0;

  // ---- Drawing helpers -----------------------------------------------------
  const R = (x, y, w, h, c) => { g.fillStyle = c; g.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); };
  const rnd = n => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  // 띠 모양 그러데이션. 경계는 체크무늬로 섞는다
  function bands(cols, y0, y1) {
    const h = (y1 - y0) / cols.length;
    cols.forEach((c, i) => {
      R(0, y0 + i * h, W, h + 1, c);
      if (i) for (let x = 0; x < W; x += 2) { R(x + (i % 2), y0 + i * h - 1, 1, 1, c); R(x, y0 + i * h - 3, x % 4 ? 0 : 1, 1, c); }
    });
  }
  // 발끝이 (x, y)에 오도록 128px 칸 하나를 그린다
  function sprite(img, cell, col, row, x, y, flip, rot, scale = 1) {
    if (!ready(img)) return;
    g.save();
    g.translate(Math.round(x), Math.round(y - 58 * scale));
    if (rot) g.rotate(rot);
    if (flip) g.scale(-1, 1);
    const s = 128 * scale;
    g.drawImage(img, col * cell, row * cell, cell, cell, -s / 2, -s / 2, s, s);
    g.restore();
  }
  const daily = (f, x, y, rot, flip) => sprite(IMG.daily, 128, f, 0, x, y, flip, rot);
  const fighter = (col, row, x, y, rot) => sprite(IMG.hero, 256, col, row, x, y, false, rot);
  const shadow = (x, y, w) => { g.fillStyle = "rgba(10,6,20,0.35)"; g.beginPath(); g.ellipse(Math.round(x), y, w, 4, 0, 0, 7); g.fill(); };

  // ---- City ----------------------------------------------------------------
  const DAY = { sky: ["#3F4C8C", "#6A64A6", "#A97BAE", "#E79A9A", "#F9BE8C", "#FFE0A3"], far: "#8A6A9E", mid: "#5D4C82", lit: "#FFE29A", road: "#3D3B55", side: "#8D86A0", edge: "#C9C1D2" };
  const WAR = { sky: ["#160A18", "#34101E", "#5E1622", "#94251F", "#C9441F", "#F0812E"], far: "#3A1420", mid: "#220D1A", lit: "#FF8A38", road: "#1E1722", side: "#40303E", edge: "#6B4C52" };
  const WALLS = ["#C7836B", "#7D8FB5", "#D8B98A", "#8FA98C", "#B58CA8", "#9A9FB0"], WALLS_WAR = ["#4F2A2C", "#33303F", "#54402F", "#37372F", "#43303C", "#3A3640"];
  const SIGN_C = ["#2F9E6B", "#E8364F", "#5B4FD6", "#1E8FC0", "#B8691A", "#8A4B2F"];

  function skyline(color, par, base, minH, varH, seed, cam, war) {
    const off = cam * par, bw = 26, first = Math.floor(off / bw) - 1;
    for (let i = first; i < first + Math.ceil(W / bw) + 3; i++) {
      const h = minH + rnd(i * 3 + seed) * varH, x = i * bw - off, w = bw + 1;
      R(x, base - h, w, h, color);
      if (rnd(i + seed * 9) > 0.6) R(x + 10, base - h - 8, 2, 8, color);
      if (war && rnd(i * 7 + seed) > 0.55) { // 부서진 옥상
        g.fillStyle = WAR.sky[4]; g.beginPath(); g.moveTo(x + 8, base - h - 1); g.lineTo(x + 26, base - h - 1); g.lineTo(x + 20, base - h + 13); g.lineTo(x + 14, base - h + 6); g.fill();
      }
      for (let wy = 0; wy < h - 14; wy += 7) for (let wx = 0; wx < 4; wx++) {
        if (rnd(i * 31 + wy * 5 + wx + seed) > (war ? 0.93 : 0.8)) R(x + 4 + wx * 5, base - h + 6 + wy, 2, 3, war ? WAR.lit : DAY.lit);
      }
    }
  }
  function shops(cam, war) {
    const bw = 92, first = Math.floor(cam / bw) - 1, names = SIGNS[lang()] || SIGNS.ko;
    for (let i = first; i < first + Math.ceil(W / bw) + 3; i++) {
      const k = ((i % 6) + 6) % 6, x = i * bw - cam, h = 74 + rnd(i + 5) * 36, y = GY - 14 - h;
      R(x, y, bw - 6, h, (war ? WALLS_WAR : WALLS)[k]);
      R(x, y, 4, h, "rgba(255,255,255,0.14)"); R(x + bw - 14, y, 8, h, "rgba(20,10,40,0.20)");
      R(x - 2, y - 4, bw - 2, 5, war ? "#1C1218" : "#4B3F60"); R(x - 2, y - 4, bw - 2, 1, war ? "#4A2B2C" : "#8878A0");
      R(x + 12, y - 13, 14, 9, war ? "#1C1218" : "#5A4E74"); R(x + 14, y - 11, 10, 1, "rgba(0,0,0,0.3)");
      for (let r = 0; r * 19 < h - 58; r++) for (let c = 0; c < 4; c++) {
        const wx = x + 9 + c * 19, wy = y + 9 + r * 19, on = rnd(i * 17 + r * 5 + c) > (war ? 0.86 : 0.45);
        R(wx - 1, wy - 1, 13, 13, "rgba(20,12,36,0.55)");
        R(wx, wy, 11, 11, on ? (war ? WAR.lit : DAY.lit) : (war ? "#120A14" : "#46558A"));
        if (!on && !war) R(wx + 1, wy + 1, 3, 9, "#6E82B8");
        R(wx + 5, wy, 1, 11, "rgba(20,12,36,0.55)"); R(wx - 1, wy + 12, 13, 2, "rgba(255,255,255,0.20)");
      }
      // 간판과 가게 앞
      const sy = GY - 58;
      R(x + 3, sy, bw - 12, 14, war ? "#2A1A20" : SIGN_C[k]); R(x + 3, sy, bw - 12, 1, "rgba(255,255,255,0.35)");
      g.font = "11px Galmuri11, sans-serif"; g.textAlign = "center"; g.textBaseline = "middle";
      g.fillStyle = war ? "#6E4A46" : "#FFF4DC"; g.fillText(names[k], Math.round(x + bw / 2 - 3), sy + 8);
      R(x + 3, sy + 14, bw - 12, 30, war ? "#140C14" : "#2B2744");
      R(x + 6, sy + 17, 46, 24, war ? "#1D1420" : "#FFD98A");
      if (!war) { R(x + 6, sy + 33, 46, 8, "#C98C5A"); for (let s = 0; s < 6; s++) R(x + 9 + s * 7, sy + 28, 4, 5, SIGN_C[(s + k) % 6]); R(x + 10, sy + 18, 3, 14, "rgba(255,255,255,0.35)"); }
      R(x + 57, sy + 17, 18, 27, war ? "#0E080E" : "#6F86B8"); R(x + 72, sy + 29, 2, 5, "#FFF4DC");
      for (let a = 0; a < 8; a++) R(x + 3 + a * 10, sy + 14, 10, 5, a % 2 ? (war ? "#3A2628" : "#FFF4DC") : (war ? "#2A1A20" : SIGN_C[k]));
    }
  }
  function street(cam, war) {
    const P = war ? WAR : DAY;
    bands(P.sky, 0, 130);
    if (!war) {
      g.fillStyle = "#FFF0C8"; g.beginPath(); g.arc(W * 0.68, 78, 20, 0, 7); g.fill();
      for (let i = 0; i < 6; i++) { const cx = ((i * 97 - cam * 0.08) % (W + 120) + W + 120) % (W + 120) - 60, cy = 18 + rnd(i) * 40; R(cx, cy, 40, 4, "#F5B9A6"); R(cx + 7, cy - 4, 22, 4, "#FFD4B8"); R(cx - 8, cy + 4, 34, 3, "#C98BA8"); }
    }
    skyline(P.far, 0.12, 144, 34, 52, 3, cam, war);
    skyline(P.mid, 0.3, 148, 20, 50, 8, cam, war);
    shops(cam, war);
    R(0, GY - 14, W, 24, P.side); R(0, GY - 14, W, 2, P.edge); R(0, GY + 10, W, 3, war ? "#120A10" : "#5E5878");
    for (let i = Math.floor(cam / 24) - 1; i < (cam + W) / 24 + 1; i++) { R(i * 24 - cam, GY - 12, 1, 22, "rgba(20,12,36,0.25)"); }
    R(0, GY + 13, W, H, P.road);
    for (let i = Math.floor(cam / 52) - 1; i < (cam + W) / 52 + 1; i++) R(i * 52 - cam, GY + 31, 28, 3, war ? "#4A3A3A" : "#E8DDBE");
    // 전봇대와 전선
    for (let i = Math.floor(cam / 210) - 1; i < (cam + W) / 210 + 1; i++) {
      const x = i * 210 - cam + 30, c = war ? "#150C12" : "#3A3050";
      R(x, 34, 4, GY - 38, c); R(x - 11, 42, 26, 3, c); R(x - 8, 50, 20, 2, c);
      g.strokeStyle = c; g.lineWidth = 1;
      for (const y of [42, 50]) { g.beginPath(); g.moveTo(x, y + 0.5); if (war && i % 2) g.quadraticCurveTo(x + 40, 130, x + 46, GY - 8); else g.quadraticCurveTo(x + 105, y + 22, x + 210, y + 0.5); g.stroke(); }
    }
  }

  // ---- Particles, fire, planes --------------------------------------------
  function fire(x, y, s, t) {
    for (const [m, c] of [[1, "#C2331F"], [0.72, "#F07A1E"], [0.42, "#FFD257"]]) {
      for (let i = -4; i <= 4; i++) {
        const u = i / 4.5, h = s * 2 * m * (1 - u * u) * (0.7 + 0.3 * Math.sin(t * 9 + i * 2.1 + x)), w = Math.max(2, s / 5);
        R(x + u * s * 0.8 * m - w / 2, y - h, w + 1, h, c);
      }
    }
    for (let i = 0; i < 4; i++) { const k = (t * 1.3 + rnd(i + x)) % 1; R(x + (rnd(i * 3) - 0.5) * s * 1.4, y - s * 1.6 - k * s, 2, 2, k < 0.5 ? "#FFD257" : "#E8482B"); }
    for (let i = 0; i < 5; i++) { const k = (t * 0.4 + i / 5) % 1, w = s * (0.5 + k); R(x + k * 16 - w / 2, y - s * 1.8 - k * 60, w, w * 0.7, `rgba(24,14,24,${0.55 * (1 - k)})`); }
  }
  function blast(x, y, age, size) {
    if (age < 0 || age > 0.75) return;
    const k = age / 0.75, r = size * (0.35 + k);
    for (const [m, c] of [[1, "#8E1F1A"], [0.78, "#F0572B"], [0.52, "#FFC23D"], [0.28, "#FFF7D8"]]) {
      if (k > 0.75 && m < 0.6) continue;
      g.fillStyle = c; g.globalAlpha = 1 - k * 0.7;
      for (let i = 0; i < 7; i++) { const a = i * 0.9, d = r * 0.5 * m; const s = r * m; g.fillRect(Math.round(x + Math.cos(a) * d - s / 2), Math.round(y + Math.sin(a) * d - s / 2), Math.round(s), Math.round(s)); }
    }
    g.globalAlpha = 1;
    for (let i = 0; i < 10; i++) { const a = rnd(i + x) * 6.28; R(x + Math.cos(a) * size * 2.2 * k, y + Math.sin(a) * size * 2 * k + 30 * k * k, 2, 2, "#FFC23D"); }
  }
  function plane(x, y) {
    const c = "#0D060E";
    R(x, y, 26, 4, c); R(x + 24, y + 1, 5, 2, c); R(x - 2, y - 5, 4, 7, c); R(x + 9, y + 3, 9, 3, c); R(x + 6, y + 5, 8, 2, c); R(x - 5, y + 1, 4, 2, "#FF8A38");
  }

  // ---- Scenes (t = 장면이 시작된 뒤 흐른 시간) ------------------------------
  const CAM0 = 40, SPEED = 58;
  let streetCam = CAM0;
  const heroX = () => Math.round(W * 0.42);
  const SCENES = {
    street(t) {
      streetCam = CAM0 + t * SPEED;
      street(streetCam, false);
      const f = Math.floor(t * 5) % 2;
      shadow(heroX(), GY + 5, 24);
      daily(f, heroX(), GY + 4 - f * 2, 0);
    },
    alarm(t) {
      street(streetCam, false);
      const pulse = Math.sin(t * 5) > 0;
      R(0, 0, W, H, `rgba(200,20,40,${pulse ? 0.34 : 0.18})`);
      shadow(heroX(), GY + 5, 24);
      daily(2, heroX() + (t < 0.25 ? -3 : 0), GY + 4 - (t < 0.3 ? Math.sin(t / 0.3 * 3.14) * 10 : 0), 0);
      if (t < 1.2) { const y = GY - 108; R(heroX() + 26, y, 6, 16, "#FFF4DC"); R(heroX() + 26, y + 19, 6, 6, "#FFF4DC"); }
      for (let i = 0; i < 3; i++) plane(-60 - i * 46 + Math.max(0, t - 1.6) * 90, 26 + i * 13);
    },
    war(t) {
      street(streetCam, true);
      for (let i = 0; i < 4; i++) plane(((t * 120 + i * 110) % (W + 260)) - 120, 16 + (i % 3) * 14);
      fire(W * 0.12, 98, 15, t); fire(W * 0.74, 86, 19, t + 3); fire(W * 0.94, 134, 13, t + 5);
      for (let i = 0; i < 12; i++) { const s = t - i * 0.62; blast(rnd(i * 5 + 1) * W, 60 + rnd(i * 3) * 66, s, 14 + rnd(i) * 12); }
      shadow(heroX(), GY + 5, 24);
      daily(2, heroX(), GY + 4, 0);
      embers(t, 26, "#FFB03A");
      crackLine(clamp((t - 2.2) / 1.6, 0, 1), 0);
    },
    crack(t) {
      const open = clamp(t / 0.9, 0, 1), gap = open * open * (W * 0.30), hx = heroX();
      street(streetCam, true);
      fire(W * 0.08, 98, 17, t); fire(W * 0.80, 86, 22, t + 3);
      crackLine(1, gap);
      const drop = Math.max(0, t - 0.55);
      daily(2, hx + Math.sin(t * 40) * 1, GY + 4 + drop * drop * 230, drop * 1.1);
      // 구멍 앞쪽 가장자리가 떨어지는 몸을 가린다
      for (let i = 0; i < 16; i++) { const k = (t * 1.3 + rnd(i)) % 1; R(hx + (rnd(i * 3) - 0.5) * gap * 1.6, GY + 6 + k * k * 80, 3 + rnd(i) * 6, 3 + rnd(i + 4) * 5, i % 2 ? "#40303E" : "#1E1722"); }
      embers(t, 26, "#FFB03A");
      if (t > 1.45) R(0, 0, W, H, `rgba(4,2,10,${clamp((t - 1.45) / 0.4, 0, 1)})`);
    },
    fall(t) {
      const p = clamp((t - 1.6) / 3.6, 0, 1); // 0 현실 → 1 게임 세상
      const mix = (a, b) => `rgb(${a.map((v, i) => Math.round(v + (b[i] - v) * p)).join(",")})`;
      R(0, 0, W, H, mix([22, 8, 16], [14, 11, 38]));
      const cx = W / 2, cy = H * 0.44;
      // 아래에서 다가오는 통로
      for (let i = 0; i < 9; i++) {
        const k = ((i / 9 + t * 0.55) % 1), z = k * k, w = 14 + z * W * 1.3, h = 10 + z * H * 1.4;
        g.strokeStyle = mix([150, 40, 30], i % 2 ? [70, 205, 235] : [232, 54, 160]); g.globalAlpha = 0.15 + k * 0.6; g.lineWidth = 1 + Math.round(z * 4);
        g.strokeRect(Math.round(cx - w / 2) + 0.5, Math.round(cy - h / 2) + 0.5, Math.round(w), Math.round(h));
      }
      g.globalAlpha = 1;
      for (let i = 0; i < 34; i++) { const k = (t * (0.9 + rnd(i)) + rnd(i * 7)) % 1; R(rnd(i * 11) * W, H - k * (H + 60), 1, 18 + rnd(i) * 30, i % 3 ? "rgba(255,244,220,0.22)" : mix([240, 87, 43], [70, 205, 235])); }
      // 건물 조각이 점점 네온 픽셀로 바뀐다
      const NEON = ["#46CDEB", "#FF56B4", "#FFC23D", "#3DBE7A", "#B67CFF"];
      for (let i = 0; i < 26; i++) {
        const k = (t * (0.35 + rnd(i) * 0.4) + rnd(i * 5)) % 1, side = i % 2 ? 1 : -1, x = cx + side * (34 + rnd(i * 13) * W * 0.44), y = H + 20 - k * (H + 50), s = 4 + rnd(i * 3) * 9;
        if (rnd(i * 17) < p) { const u = 5; R(x, y, u, u, NEON[i % 5]); if (i % 3 === 0) { R(x + u, y, u, u, NEON[i % 5]); R(x, y + u, u, u, NEON[(i + 1) % 5]); } }
        else { g.save(); g.translate(Math.round(x), Math.round(y)); g.rotate(t * 2 * side + i); R(-s / 2, -s / 2, s, s * 0.7, i % 3 ? "#5A3A3C" : "#7D5A50"); R(-s / 2, -s / 2, s, 2, "#A57A66"); g.restore(); }
      }
      const y = cy + 60 + Math.sin(t * 3) * 5, rot = -0.5 + Math.sin(t * 1.3) * 0.9, game = p > 0.25 && rnd(Math.floor(t * 12)) < p * 1.1;
      const draw = (dx) => (game ? fighter(3, 1, cx + dx, y, rot) : daily(2, cx + dx, y, rot));
      if (p > 0.2 && p < 0.98) { g.globalAlpha = 0.45; draw(-4 - rnd(Math.floor(t * 9)) * 5); draw(4 + rnd(Math.floor(t * 7)) * 5); g.globalAlpha = 1; }
      draw(0);
      if (p > 0.3) for (let i = 0; i < 4; i++) { const n = Math.floor(t * 10) + i * 9; if (rnd(n) > 0.6) R(0, rnd(n + 2) * H, W, 2 + rnd(n) * 4, `rgba(70,205,235,${0.12 + p * 0.16})`); }
      if (t < 0.4) R(0, 0, W, H, `rgba(4,2,10,${1 - t / 0.4})`);
    },
    black(t) {
      R(0, 0, W, H, "#05030A");
      if (t < 0.5) R(0, 0, W, H, `rgba(255,255,255,${(1 - t / 0.5) * (save.hitFlash === false ? 0.3 : 0.9)})`);
    },
    wake(t) {
      // 누워서 올려다본 시점
      if (ready(IMG.village)) g.drawImage(IMG.village, 420, 0, 700, 260, -20 + Math.sin(t) * 3, 0, W + 40, H);
      else R(0, 0, W, H, "#E07A4A");
      R(0, 0, W, H, "rgba(255,170,110,0.18)");
      sprite(IMG.elder, 256, Math.floor(t * 1.4) % 2, 0, W / 2 + Math.sin(t * 0.9) * 2, H + 66 + Math.sin(t * 1.6) * 2, true, 0.05, 2);
      // 눈꺼풀: 두 번 깜빡이고 뜬다
      const o = t < 0.7 ? t / 0.7 * 0.35 : t < 1.0 ? 0.35 * (1 - (t - 0.7) / 0.3) : t < 1.7 ? (t - 1) / 0.7 * 0.7 : t < 1.9 ? 0.7 - (t - 1.7) * 2.5 : 0.2 + (t - 1.9) * 1.5;
      if (o < 1.3) {
        const lid = o * H * 0.62;
        g.fillStyle = "#05030A"; g.beginPath(); g.rect(0, 0, W, H); g.moveTo(W / 2 + W * 0.75, H * 0.42); g.ellipse(W / 2, H * 0.42, W * 0.75, Math.max(0.5, lid), 0, 0, 7, true); g.fill("evenodd");
      }
    },
    village(t) {
      if (ready(IMG.village)) {
        const sh = 560, sw = Math.min(1536, sh * W / H), dw = W, dh = sh * W / sw;
        g.drawImage(IMG.village, (1536 - sw) / 2, 640 - sh, sw, sh, 0, H - dh, dw, dh);
      } else R(0, 0, W, H, "#5A2A3A");
      const spread = Math.min(84, W * 0.26), y = GY + 2;
      for (let i = 0; i < 14; i++) { const k = (t * 0.09 + rnd(i)) % 1; R(((rnd(i * 5) * W + t * 14 + Math.sin(t + i) * 12) % (W + 10)), k * H, 2, 2, i % 2 ? "#FFB7D0" : "#FF8FB4"); }
      shadow(W / 2 - spread, y + 1, 26); shadow(W / 2 + spread, y + 1, 24);
      const up = clamp((t - 0.35) / 0.4, 0, 1), beat = BEATS[pos], idle = Math.floor(t * 1.6) % 2;
      if (up < 1) fighter(3, 1, W / 2 - spread, y + (1 - up) * 24, -1.35 * (1 - up));
      else fighter(beat.who === "me" && t < 5 ? 3 : idle, beat.who === "me" && t < 5 ? 1 : 0, W / 2 - spread, y, 0);
      sprite(IMG.elder, 256, idle, 0, W / 2 + spread, y, true, 0);
    }
  };
  function embers(t, n, c) { for (let i = 0; i < n; i++) { const k = (t * (0.2 + rnd(i) * 0.3) + rnd(i * 3)) % 1; R((rnd(i * 9) * W + k * 40) % W, H - k * H, 1 + (i % 2), 1 + (i % 2), c); } }
  function crackLine(k, gap) {
    if (k <= 0) return;
    const x = heroX(), n = 9, top = [], bot = [];
    for (let i = 0; i <= n; i++) {
      const u = i / n, py = GY - 4 + u * (H - GY + 8), j = (rnd(i * 4) - 0.5) * 18, w = (1 + gap) * (0.55 + u * 0.7);
      if (u > k) break;
      top.push([x + j - w, py]); bot.unshift([x + j + w + 2, py]);
    }
    const path = (pts, c) => { g.fillStyle = c; g.beginPath(); pts.forEach(([a, b], i) => (i ? g.lineTo(Math.round(a), Math.round(b)) : g.moveTo(Math.round(a), Math.round(b)))); g.fill(); };
    path([...top.map(([a, b]) => [a - 2, b]), ...bot.map(([a, b]) => [a + 2, b])], "#FF7A2E");
    path([...top, ...bot], "#07030A");
  }

  // ---- Playback ------------------------------------------------------------
  // 장면마다 나는 소리 [초, 소리, 흔들림]
  const CUES = {
    alarm: [[0, "PhoneAlert", 0], [1.2, "Siren", 0], [1.7, "Jet", 0], [5.2, "Siren", 0]],
    war: [[0, "Explosion", 7], [0.3, "Jet", 0], [0.62, "Explosion", 4], [1.24, "Explosion", 6], [2.2, "Quake", 7], [3.1, "Explosion", 4], [4.3, "Explosion", 5], [4.8, "Jet", 0]],
    crack: [[0, "Quake", 9], [0.6, "WhooshHeavy", 4]],
    fall: [[0, "Fall", 0], [1.9, "Glitch", 0], [3.0, "Glitch", 0], [3.4, "Fall", 0], [4.6, "Glitch", 0]],
    black: [[0, "BodyFall", 8]],
    wake: [[0.2, "Wake", 0]],
    village: [[0.35, "GetUp", 0]]
  };
  const MUSIC = { street: "story", alarm: "none", war: "boss", crack: "boss", fall: "boss", black: "none", wake: "none" };
  let active = false, pos = 0, sceneT = 0, beatT = 0, chars = 0, typedT = 0, shake = 0, lastT = 0, done = null, cueAt = 0, padPrev = [];

  function startBeat(i) {
    const prev = BEATS[pos], b = BEATS[i];
    if (i === 0 || !prev || prev.scene !== b.scene) { sceneT = 0; cueAt = 0; }
    pos = i; beatT = 0; chars = 0; typedT = 0;
    box.style.display = b.text ? "" : "none";
    if (!b.text) return;
    who.textContent = b.who ? pick(NAMES[b.who]) : "";
    who.className = b.who || "";
    txt.textContent = "";
  }
  function advance() {
    const b = BEATS[pos];
    if (b.text && chars < pick(b.text).length) { chars = pick(b.text).length; txt.textContent = pick(b.text); return; }
    if (!b.text && beatT < 0.4) return; // 연타로 그림 장면이 통째로 넘어가지 않게 한다
    if (pos + 1 >= BEATS.length) finish(); else startBeat(pos + 1);
  }
  function finish() {
    if (!active) return;
    active = false;
    AUDIO.stopSFX();
    root.classList.remove("open");
    window.removeEventListener("keydown", onKey, true);
    const cb = done; done = null;
    if (cb) cb();
  }
  function onKey(e) {
    e.stopImmediatePropagation();
    AUDIO.unlockAndPlayBGM();
    if (e.repeat) return;
    if (e.code === "Escape") { finish(); return; }
    if (["Space", "Enter"].includes(e.code) || CONTROLS.is(e.code, "light")) { e.preventDefault(); AUDIO.sfx("Click"); advance(); }
  }
  function pollPad() {
    const pads = navigator.getGamepads ? [...navigator.getGamepads()].filter(Boolean) : [];
    const now = pads.map(p => [!!p.buttons[0]?.pressed, !!p.buttons[9]?.pressed]);
    const tap = b => now.some((v, i) => v[b] && padPrev[i] && !padPrev[i][b]);
    const a = tap(0), start = tap(1);
    padPrev = now;
    if (start) finish(); else if (a) advance();
  }
  function frame(now) {
    if (!active) return;
    try {
      const dt = Math.min(0.05, Math.max(0, (now - lastT) / 1000)); lastT = now;
      sceneT += dt; beatT += dt; shake = Math.max(0, shake - dt * 14);
      const b = BEATS[pos], cues = CUES[b.scene] || [];
      while (cueAt < cues.length && sceneT >= cues[cueAt][0]) { AUDIO.sfx(cues[cueAt][1]); if (save.screenShake !== false) shake = Math.max(shake, cues[cueAt][2]); cueAt += 1; }
      g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.imageSmoothingEnabled = false;
      R(0, 0, W, H, "#05030A");
      g.translate(Math.round((Math.random() - 0.5) * shake), Math.round((Math.random() - 0.5) * shake));
      SCENES[b.scene](sceneT);
      if (b.text) {
        const full = pick(b.text);
        if (chars < full.length) { const before = chars; chars = Math.min(full.length, chars + dt * 30); if (Math.floor(before / 3) !== Math.floor(chars / 3)) AUDIO.sfx("Type"); txt.textContent = full.slice(0, Math.floor(chars)); }
        else { typedT += dt; if (typedT > 2.2 + full.length * 0.045) advance(); }
      } else if (beatT >= b.dur) advance();
      pollPad();
    } catch (err) {
      console.error("[Opening]", err); // 컷신 오류로 게임이 막히지 않게 한다
      finish();
      return;
    }
    requestAnimationFrame(frame);
  }
  function play(onDone) {
    if (active) return;
    load();
    active = true; done = onDone; shake = 0; padPrev = [];
    skipBtn.textContent = pick(UI.skip); next.textContent = pick(UI.next);
    root.classList.add("open");
    resize(); startBeat(0);
    window.addEventListener("keydown", onKey, true);
    lastT = performance.now();
    requestAnimationFrame(frame);
  }
  // ---- Language select -----------------------------------------------------
  // 컷신보다 먼저 한 번 묻는다. 기기 언어를 미리 골라 두고, 클릭·방향키·숫자키·패드로 고른다
  const LANGS = [["ko", "한국어"], ["en", "English"], ["ja", "日本語"], ["zh", "中文"]];
  const CHOOSE = { ko: "언어를 선택하세요", en: "Choose your language", ja: "言語を選んでください", zh: "请选择语言" };
  const langTitle = el("div", { id: "op-lang-title" });
  const langBtns = LANGS.map(([code, label], i) => {
    const b = el("button", { type: "button", className: "px-btn", textContent: label });
    b.dataset.lang = code;
    b.addEventListener("pointerenter", () => { if (picking) focusLang(i); });
    b.addEventListener("click", e => { e.stopPropagation(); chooseLang(i); }); // 이어서 시작되는 컷신이 같은 클릭으로 넘어가지 않게 한다
    return b;
  });
  const langBox = el("div", { id: "op-lang", className: "px-win" }, langTitle, el("div", { id: "op-lang-list" }, ...langBtns));
  root.append(langBox);
  let picking = false, langIdx = 0, onLang = null, langPad = [];

  function focusLang(i) {
    langIdx = (i + LANGS.length) % LANGS.length;
    langBtns.forEach((b, k) => b.classList.toggle("active", k === langIdx));
    langTitle.textContent = CHOOSE[LANGS[langIdx][0]];
  }
  function chooseLang(i) {
    if (!picking) return;
    picking = false;
    AUDIO.unlockAndPlayBGM(); AUDIO.sfx("Coin");
    window.removeEventListener("keydown", onLangKey, true);
    root.classList.remove("open", "lang");
    const cb = onLang; onLang = null;
    cb(LANGS[i][0]);
  }
  function onLangKey(e) {
    e.stopImmediatePropagation();
    AUDIO.unlockAndPlayBGM();
    const move = { ArrowUp: -1, ArrowLeft: -1, KeyW: -1, KeyA: -1, ArrowDown: 1, ArrowRight: 1, KeyS: 1, KeyD: 1 }[e.code];
    if (move) { e.preventDefault(); AUDIO.sfx("Click"); focusLang(langIdx + move); return; }
    if (e.repeat) return;
    if (["Enter", "Space", "KeyJ"].includes(e.code)) { e.preventDefault(); chooseLang(langIdx); return; }
    const n = ["1", "2", "3", "4"].indexOf(e.key);
    if (n >= 0) chooseLang(n);
  }
  function langFrame(now) {
    if (!picking) return;
    try {
      g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.imageSmoothingEnabled = false;
      street(CAM0 + (now - lastT) / 1000 * 12, false);
      R(0, 0, W, H, "rgba(14,11,26,0.55)");
      const pads = navigator.getGamepads ? [...navigator.getGamepads()].filter(Boolean) : [];
      const cur = pads.map(p => [0, 12, 13, 14, 15].map(b => !!p.buttons[b]?.pressed));
      const tap = b => cur.some((v, i) => v[b] && langPad[i] && !langPad[i][b]);
      const ok = tap(0), step = tap(1) || tap(3) ? -1 : tap(2) || tap(4) ? 1 : 0;
      langPad = cur;
      if (step) focusLang(langIdx + step);
      if (ok) { chooseLang(langIdx); return; }
    } catch (err) { console.error("[Opening]", err); } // 배경을 못 그려도 고를 수는 있어야 한다
    requestAnimationFrame(langFrame);
  }
  function askLanguage(cb) {
    if (picking || active) return;
    load();
    picking = true; onLang = cb; langPad = [];
    root.classList.add("open", "lang");
    resize(); focusLang(Math.max(0, LANGS.findIndex(l => l[0] === lang())));
    window.addEventListener("keydown", onLangKey, true);
    lastT = performance.now();
    requestAnimationFrame(langFrame);
  }

  root.addEventListener("click", () => {
    if (!active) return;
    AUDIO.unlockAndPlayBGM(); AUDIO.sfx("Click"); advance();
  });
  skipBtn.addEventListener("click", e => { e.stopPropagation(); AUDIO.unlockAndPlayBGM(); finish(); AUDIO.sfx("Click"); });

  // 엔딩(endings.js)이 같은 거리 그림을 자기 캔버스에 그릴 때 쓴다
  function paint(ctx, width, fn) {
    const g0 = g, w0 = W;
    g = ctx; W = width;
    try { fn({ street, fire }); } finally { g = g0; W = w0; }
  }

  return { play, paint, askLanguage, isPicking: () => picking, load, isActive: () => active, track: () => MUSIC[BEATS[pos].scene] || "lobby", replayLabel: () => pick(UI.replay), scene: () => BEATS[pos].scene, count: BEATS.length };
})();
