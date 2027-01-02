// 2D ARCADE FIGHT — 황혼 마을 로비: 걷기, 마을 사람과의 대화, 빠른 메뉴, 대화창 그림
// 마을의 x는 전투와 같은 좌표(가운데가 0)이고, 마을 사람의 y는 주인공이 서는 바닥(0)에서 위로 올라간 만큼이다.
window.LOBBY = (() => {
  const I18N = window.I18N, AUDIO = window.AUDIO, CONTROLS = window.CONTROLS, STORY = window.STORY;
  const $ = id => document.getElementById(id);
  const col = () => ({ ko: 0, en: 1, ja: 2, zh: 3 })[I18N ? I18N.getLang() : "ko"] || 0;
  const pick = (t, ...a) => t[col()].replace(/\{(\d)\}/g, (_, i) => a[i]);
  const key = act => (CONTROLS ? CONTROLS.label(act) : { light: "J", left: "A", right: "D" }[act]);
  const coarse = typeof matchMedia !== "undefined" && matchMedia("(pointer: coarse)").matches;
  const calm = typeof matchMedia !== "undefined" && matchMedia("(prefers-reduced-motion: reduce)").matches;

  const UI = {
    talk: ["말 걸기", "Talk", "話す", "对话"],
    bye: ["다음에", "Later", "またあとで", "下次吧"],
    hint: ["{0} {1}로 걷고 {2}로 말을 겁니다. 마우스로 눌러도 됩니다", "Walk with {0} {1} and talk with {2}, or just click", "{0} {1}で歩き、{2}で話します。クリックでもOK", "按 {0} {1} 行走，按 {2} 对话，也可以点击"],
    touch: ["바닥을 누르면 걷고, 사람을 누르면 말을 겁니다", "Tap the ground to walk, tap a person to talk", "地面をタップで移動、人をタップで会話", "点击地面行走，点击人物对话"]
  };
  const ROLE = {
    shop: ["상점", "Shop", "ショップ", "商店"], board: ["미션과 출석", "Missions", "ミッション", "任务签到"], versus: ["대전", "Versus", "対戦", "对战"],
    story: ["스토리", "Story", "ストーリー", "剧情"], solo: ["혼자 연습", "Practice", "練習", "练习"], rank: ["랭킹", "Ranking", "ランキング", "排行榜"],
    replay: ["지난 경기", "Replays", "リプレイ", "回放"], inv: ["보관함", "Inventory", "持ち物", "仓库"]
  };
  const GO = {
    shop: ["상점 보기", "Open the shop", "ショップを見る", "看看商店"], board: ["오늘의 미션", "Today's missions", "今日のミッション", "今日任务"],
    versus: ["대전 고르기", "Choose a match", "対戦を選ぶ", "选择对战"], friend: ["친구와 방 만들기", "Play with a friend", "友達と部屋を作る", "和好友开房"],
    story: ["이야기 시작하기", "Begin the story", "物語を始める", "开始剧情"], resume: ["이야기 이어 가기", "Continue the story", "物語を続ける", "继续剧情"], visit: ["마을 사람들 만나기", "Visit the villagers", "村人に会う", "拜访村民"],
    AI: ["AI와 겨루기", "Fight the AI", "AIと対戦", "与AI对战"], Wave: ["웨이브 돌파", "Wave rush", "ウェーブ突破", "波次突破"], sandbag: ["샌드백 치기", "Hit the dummy", "木人を叩く", "击打木人桩"], combo: ["콤보 도전", "Combo trials", "コンボ挑戦", "连击挑战"],
    rank: ["순위 보기", "See the ranking", "順位を見る", "查看排名"], replay: ["지난 경기 보기", "Watch replays", "リプレイを見る", "观看回放"], inv: ["파이터 바꾸기", "Change fighter", "ファイターを変える", "更换斗士"]
  };
  const ELDER = [
    ["왔구려. 오니의 고블린들이 마을 어귀까지 내려왔소. 도와주겠소?", "You came. The Oni's goblins have reached the edge of the village. Will you help us?", "来てくれたか。鬼のゴブリンどもが村の入口まで来ておる。力を貸してくれぬか?", "你来了。炎鬼的哥布林已经到了村口。愿意帮帮我们吗？"],
    ["기다리고 있었소. 다음은 「{0}」이오. 떠날 준비가 되었소?", "I have been waiting. Next is “{0}”. Are you ready to go?", "待っておったぞ。次は「{0}」じゃ。支度はよいか?", "我一直在等你。接下来是“{0}”。准备好出发了吗？"],
    ["그대 덕에 마을이 평안하오. 다들 그대를 보고 싶어 하더이다.", "Thanks to you the village is at peace. Everyone has been asking to see you.", "そなたのおかげで村は平和じゃ。皆、そなたに会いたがっておったぞ。", "多亏了你，村子才得以安宁。大家都想见见你呢。"]
  ];

  // 마을 사람: x, y(바닥에서 위로), 소품과 그 x, 혼잣말, 인사, 고를 일
  const NPCS = [
    { id: "ShadowBrawler", x: -710, y: 54, prop: "shop", px: -770, role: "shop", go: ["shop"],
      say: ["말 걸지 마라. …농담이다. 새 파이터를 찾나.", "Don't talk to me. …Kidding. Looking for a new fighter?", "話しかけるな。…冗談だ。新しいファイターを探しているのか。", "别跟我说话。…开玩笑的。在找新斗士吗？"],
      mut: ["…물건은 확실하다.", "…The goods are solid.", "…品は確かだ。", "…货色保证。"] },
    { id: "ThunderMonk", x: -490, y: 58, prop: "board", px: -405, role: "board", go: ["board"],
      say: ["차 한잔하시겠소? 오늘 할 일을 벽보에 적어 두었소.", "Care for some tea? I have posted today's tasks on the board.", "茶でもいかがかな? 今日の務めは掲示板に書いておいた。", "喝杯茶吗？今天要做的事我写在告示板上了。"],
      mut: ["차가 식기 전에 오시오.", "Come before the tea gets cold.", "茶が冷める前に参られよ。", "趁茶还没凉，快来吧。"] },
    { id: "CyberNinja", x: -215, y: 62, prop: "flags", px: -295, role: "versus", go: ["versus", "friend"],
      say: ["도전장이 왔어. 상대를 고르면 0.3초 안에 전해 줄게.", "A challenge came in. Pick a rival and I'll deliver it in 0.3 seconds.", "挑戦状が届いたよ。相手を選べば0.3秒で届けてあげる。", "挑战书来了。选好对手，我0.3秒内送到。"],
      mut: ["배달 완료. 다음 도전장.", "Delivered. Next challenge.", "配達完了。次の挑戦状。", "送达完毕。下一封挑战书。"] },
    { id: "elder", x: 0, y: 68, prop: "lantern", px: 92, role: "story", go: ["story"],
      mut: ["여기는 해가 지지 않는 마을이라오.", "The sun never sets on this village.", "ここは日の沈まぬ村じゃよ。", "这里是太阳不落的村子。"] },
    { id: "MechaBoxer", x: 290, y: 58, role: "solo", go: ["AI", "Wave", "sandbag", "combo"],
      say: ["훈련 상대를 준비했습니다. 무엇부터 시작하시겠습니까?", "Training partners ready. What shall we start with?", "訓練相手を用意しました。何から始めますか?", "训练对手已就绪。从哪一项开始？"],
      mut: ["목인 내구도 100%.", "Dummy durability: 100%.", "木人の耐久度100%。", "木人桩耐久度100%。"] },
    { id: "GoldenChamp", x: 495, y: 54, prop: "podium", px: 590, role: "rank", go: ["rank", "replay"],
      say: ["관중이 늘었군! 순위표 꼭대기가 누구 자리인지 볼 텐가?", "The crowd is growing! Want to see who sits on top?", "観客が増えたな! 順位表のてっぺんが誰の席か見るか?", "观众变多了！想看看榜首是谁的位置吗？"],
      mut: ["사인은 한 사람에 하나씩이야!", "One autograph each!", "サインは一人一枚だ!", "签名一人一张！"] },
    { id: "FrostKnight", x: 740, y: 56, prop: "chest", px: 840, role: "inv", go: ["inv"],
      say: ["그대의 장비는 내가 지킨다. 누구를 내보내겠나.", "Your gear is safe with me. Who shall take the field?", "そなたの装備は私が守る。誰を出す?", "你的装备由我守护。要派谁上场？"],
      mut: ["이 마을의 노을은 따뜻하군.", "The sunset here is warm.", "この村の夕焼けは暖かいな。", "这村子的晚霞真温暖。"] }
  ];
  const LAMPS = [[-717, -616], [-484, -531], [-682, -344], [-446, -317], [473, -492], [728, -594], [442, -288], [643, -304], [92, -166], [-770, -164]];
  const EDGE = 900, HALF = 960, TOP = 634, LOW = 86, BADGE = 38; // 배경 그림은 1920x720, 바닥 선은 위에서 634. BADGE: 발밑 칭호가 차지하는 높이
  const REACH = 70, STAND = 227, FOOT = 0.8625;      // 말 거는 거리, 서 있는 그림의 크기와 발 위치

  const IMG = {};
  if (typeof Image !== "undefined") {
    for (const n of ["backdrop", "shop", "board", "flags", "podium", "chest", "lantern"]) { IMG[n] = new Image(); IMG[n].src = `assets/lobby/${n}.png`; }
    IMG.kids = new Image(); IMG.kids.src = "assets/story/kids.png";
  }
  const ready = i => i && i.complete && i.naturalWidth > 0;

  let api = null, on = false, training = false, clock = 0, near = null, walkTo = null, walkTalk = null, walked = 0, zoom = 1, floorY = 0, viewW = 1280, camX = 0;
  const kid = { x: -560, d: 1, rest: 0 };
  const petals = Array.from({ length: 34 }, () => ({ x: Math.random() * 1500, y: Math.random() * 740, s: 0.5 + Math.random(), p: Math.random() * 6 }));
  const active = () => !!api && api.mode() === "Lobby";
  const overlayOpen = () => !!document.querySelector("#play-panel.open, #game-wrap > .open:not(#daily-toast):not(#rank-toast)");
  const busy = () => active() && overlayOpen();
  const ranked = () => !!$("rank-badge");
  const roleOf = n => pick(ROLE[n.role === "rank" && !ranked() ? "replay" : n.role]);
  const nameOf = n => I18N.tx(n.id === "elder" ? "마을 장로" : api.fighter(n.id).name);

  // ---- 그림 ------------------------------------------------------------------
  // 편히 선 자세: 추가 그림 시트(ext)의 마지막 칸. 숨쉬기는 허리 위를 한 도트 올려 표현한다
  function standing(skin) {
    if (skin === "elder") return { img: api.image(window.GAME_DATA.MONSTERS.VillageElder.sheet), sx: 0, sy: 0, cell: 256 }; // 컷신과 같은 장로
    const def = api.fighter(skin), img = def.ext && api.image(def.ext);
    if (ready(img)) return { img, sx: 960, sy: 320, cell: 320 };
    const base = api.image(def.sheet);
    return ready(base) ? { img: base, sx: 0, sy: 0, cell: 256 } : null;
  }
  function person(c, skin, x, y, size, flip, breath) {
    const s = standing(skin);
    if (!s || !ready(s.img)) return;
    const d = s.cell === 320 ? size : size * 0.8, foot = s.cell === 320 ? FOOT : 0.95;
    const cut = Math.round(s.cell * 0.52), k = d / s.cell, up = breath ? 2 * k : 0;
    c.save(); c.translate(x, y); if (flip) c.scale(-1, 1);
    c.drawImage(s.img, s.sx, s.sy + cut, s.cell, s.cell - cut, -d / 2, cut * k - foot * d, d, (s.cell - cut) * k);
    c.drawImage(s.img, s.sx, s.sy, s.cell, cut, -d / 2, up - foot * d, d, cut * k);
    c.restore();
  }
  // 서 있는 그림 하나를 캔버스에 맞춰 그린다 (상점, 대전 카드). scale: 캔버스 높이에 대한 칸 크기, foot: 발이 놓일 높이
  function paint(cv, skin, o = {}) {
    const c = cv.getContext("2d");
    c.imageSmoothingEnabled = false;
    if (!o.keep) c.clearRect(0, 0, cv.width, cv.height);
    person(c, skin, cv.width * (o.x === undefined ? 0.5 : o.x), cv.height * (o.foot === undefined ? 0.96 : o.foot), cv.height * (o.scale || 1.1), o.flip, o.breath);
  }
  // 대화창의 상반신: 머리 자리는 그림의 불투명한 픽셀에서 찾고, 머리 위로 무기를 든 그림만 따로 적어 둔다
  const HEADS = { InkRonin: [164, 26], FrostKnight: [204, 66], ShadowBrawler: [168, 54] };
  const headCache = {};
  function headOf(s, id) {
    if (HEADS[id] && s.cell === 320) return HEADS[id];
    if (headCache[id]) return headCache[id];
    const n = s.cell, cv = document.createElement("canvas"); cv.width = cv.height = n;
    const c = cv.getContext("2d", { willReadFrequently: true });
    let out = [n / 2, n * 0.1];
    try {
      c.drawImage(s.img, s.sx, s.sy, n, n, 0, 0, n, n);
      const d = c.getImageData(0, 0, n, n).data, lo = Math.round(n * 0.32), hi = Math.round(n * 0.72);
      const row = y => { let cnt = 0, sum = 0; for (let x = lo; x < hi; x++) if (d[(y * n + x) * 4 + 3] > 90) { cnt++; sum += x; } return [cnt, sum]; };
      let top = 0;
      while (top < n * 0.7 && row(top)[0] < n * 0.05) top++;
      let cnt = 0, sum = 0;
      for (let y = top; y < top + n * 0.16; y++) { const r = row(Math.min(n - 1, y)); cnt += r[0]; sum += r[1]; }
      if (cnt) out = [sum / cnt, top];
    } catch (_) {} // file:// 로 연 브라우저는 픽셀을 읽지 못하므로 가운데를 쓴다
    return (headCache[id] = out);
  }
  function bust(cv, s, id, flip) {
    const c = cv.getContext("2d");
    c.imageSmoothingEnabled = false; c.clearRect(0, 0, cv.width, cv.height);
    if (!s || !ready(s.img)) return;
    const [hx, hy] = headOf(s, id), w = s.cell * 0.625, x0 = Math.round(hx - w / 2), y0 = Math.round(hy - w * 0.08), k = cv.width / w;
    // 옆 칸의 그림이 비치지 않게 칸 안에서만 잘라 온다
    const l = Math.max(0, x0), t = Math.max(0, y0), r = Math.min(s.cell, x0 + w), b = Math.min(s.cell, y0 + w);
    c.save(); if (flip) { c.translate(cv.width, 0); c.scale(-1, 1); }
    c.drawImage(s.img, s.sx + l, s.sy + t, r - l, b - t, (l - x0) * k, (t - y0) * k, (r - l) * k, (b - t) * k);
    c.restore();
  }

  let glowCv = null;
  function glow(c, x, y, r, a) {
    if (!glowCv) {
      glowCv = document.createElement("canvas"); glowCv.width = glowCv.height = 128;
      const g = glowCv.getContext("2d"), f = g.createRadialGradient(64, 64, 0, 64, 64, 64);
      f.addColorStop(0, "rgba(255,170,80,1)"); f.addColorStop(1, "rgba(255,120,50,0)"); g.fillStyle = f; g.fillRect(0, 0, 128, 128);
    }
    c.globalAlpha = a; c.drawImage(glowCv, x - r, y - r, r * 2, r * 2); c.globalAlpha = 1;
  }
  const shadow = (c, x, y, w) => { c.fillStyle = "rgba(20,8,14,0.5)"; c.beginPath(); c.ellipse(x, y, w, w * 0.2, 0, 0, 7); c.fill(); };

  // 발밑 칭호가 아래 메뉴(연습 중에는 조작판)에 가려지지 않게, 그 위쪽 끝을 재서 바닥을 정한다
  const bars = { menu: Infinity, deck: Infinity };
  const barTop = () => bars[training ? "deck" : "menu"];
  function measure() {
    const wrap = $("game-wrap").getBoundingClientRect();
    for (const [k, id] of [["menu", "side-menu"], ["deck", "control-deck"]]) {
      const r = $(id).getBoundingClientRect();
      if (r.height) bars[k] = r.top - wrap.top;
    }
  }
  // 화면에 마을을 얼마나 크게, 어느 높이에 둘지. 조작판이 보이는 연습 중에는 그 위로 바닥을 올린다
  function view(W, H, deckH) {
    viewW = W;
    zoom = Math.max(H / 720, W / 1900, 0.66) * (training && H > 480 ? 1.08 : 1);
    floorY = Math.min(H - LOW * zoom, training ? H - deckH - 36 : H, barTop() - BADGE * zoom);
    return { zoom, floorY };
  }
  const limit = () => Math.max(0, HALF - viewW / 2 / zoom);
  function focus(a) {
    const want = training ? (a.x + api.dummy().x) / 2 : a.x + a.facing * 50;
    return Math.max(-limit(), Math.min(limit(), want));
  }

  // 배경, 소품, 마을 사람. 원점은 바닥이고 x에서 camX를 뺀 자리에 그린다
  function draw(c, cam) {
    camX = cam;
    if (ready(IMG.backdrop)) {
      c.drawImage(IMG.backdrop, -HALF - cam, -TOP, HALF * 2, 720);
      c.drawImage(IMG.backdrop, 0, 286, 768, 2, -HALF - cam, LOW - 1, HALF * 2, 400); // 바닥을 아래로 늘여 빈틈을 막는다
    } else { c.fillStyle = "#2a1219"; c.fillRect(-HALF - cam, -TOP, HALF * 2, 1200); }
    c.globalCompositeOperation = "lighter";
    LAMPS.forEach(([x, y], i) => glow(c, x - cam, y, i < 8 ? 92 : 130, (i < 8 ? 0.3 : 0.24) + 0.06 * Math.sin(clock * 2.1 + i * 2)));
    c.globalCompositeOperation = "source-over";
    for (const n of NPCS) {
      const img = IMG[n.prop];
      if (!ready(img)) continue;
      const w = img.naturalWidth * 2.5, h = img.naturalHeight * 2.5, x = n.px - cam - w / 2, y = n.prop === "flags" ? -68 : -74;
      c.fillStyle = "rgba(20,8,14,0.44)"; c.fillRect(x + 6, y - 5, w - 4, 10);
      c.drawImage(img, x, y - h, w, h);
    }
    if (ready(IMG.kids)) {
      const run = kid.rest > 0 ? 0 : Math.floor(clock * 7) % 2;
      shadow(c, kid.x - cam, -34, 24);
      c.save(); c.translate(kid.x - cam, -34 - (run ? 3 : 0)); c.scale(kid.d * 0.95, 0.95); c.drawImage(IMG.kids, run * 128, 0, 128, 128, -64, -122, 128, 128); c.restore();
    }
    const me = api.player();
    for (const n of NPCS) {
      const x = n.x - cam;
      if (Math.abs(x) > viewW / 2 / zoom + 160) continue;
      shadow(c, x, -n.y - 2, 46);
      const look = me && Math.abs(me.x - n.x) < 260 && Math.abs(me.x - n.x) > 12 ? me.x < n.x : n.id === "FrostKnight";
      person(c, n.id, x, -n.y, STAND, look, Math.sin(clock * 2 + n.x) > 0.2);
    }
    return true;
  }
  function drawFront(c, cam) {
    const w = viewW / zoom + 80;
    for (const p of petals) {
      const x = (((p.x - clock * 26 * p.s - cam * (0.6 + p.s * 0.5)) % w) + w) % w - w / 2, y = ((p.y + clock * 30 * p.s) % 740) - TOP, r = Math.sin(clock * 2 + p.p);
      c.fillStyle = p.s > 1 ? "#ffc2da" : "#e891b8"; c.fillRect(Math.round(x + r * 9), Math.round(y), r > 0 ? 6 : 4, r > 0 ? 4 : 6);
    }
    placeSigns(cam);
  }

  // ---- 이름표와 혼잣말 (글자가 또렷하도록 캔버스 대신 버튼으로 띄운다) --------
  const layer = $("npc-layer"), hint = $("lobby-hint");
  function buildSigns() {
    for (const n of NPCS) {
      const b = document.createElement("button");
      b.type = "button"; b.className = "npc"; b.tabIndex = -1; b.dataset.npc = n.id;
      b.innerHTML = '<span class="np-say"></span><span class="np-sign"><span></span><i class="np-dot"></i></span>';
      b.onclick = () => approach(n);
      layer.append(b);
      n.el = b; [n.sayEl, n.signEl] = b.children; n.dot = b.querySelector(".np-dot");
    }
    relabel();
  }
  function relabel() {
    if (!layer || !api) return;
    for (const n of NPCS) { n.signEl.firstChild.textContent = roleOf(n); n.shown = null; }
    hint.textContent = coarse ? pick(UI.touch) : pick(UI.hint, key("left"), key("right"), key("light"));
    if (talking) fillTalk(talking, true);
  }
  function placeSigns(cam) {
    const todo = { board: window.DAILY && window.DAILY.waiting() > 0, story: STORY.untouched() };
    $("m-story").classList.toggle("call", todo.story);
    for (const n of NPCS) {
      const x = viewW / 2 + (n.x - cam) * zoom, seen = Math.abs(x - viewW / 2) < viewW / 2 + 90;
      n.el.style.display = seen ? "" : "none";
      if (!seen) continue;
      n.el.style.transform = `translate(${Math.round(x / API.ui)}px, ${Math.round((floorY - (n.y + 184) * zoom) / API.ui)}px) translate(-50%, -100%)`;
      const phase = (clock + (n.x + HALF) * 0.021) % 21, me = api.player();
      const say = near === n ? "talk" : (phase < 3.6 && me && Math.abs(n.x - me.x) > 150 ? "mut" : "");
      if (n.shown !== say) {
        n.shown = say;
        n.sayEl.className = `np-say ${say}`;
        n.sayEl.innerHTML = "";
        if (say === "talk") { if (!coarse) { const k = document.createElement("kbd"); k.textContent = key("light"); n.sayEl.append(k); } n.sayEl.append(pick(UI.talk)); }
        else if (say) n.sayEl.textContent = pick(n.mut);
        n.el.classList.toggle("near", near === n);
      }
      n.dot.style.display = todo[n.role] ? "" : "none";
    }
  }

  // ---- 걷기와 말 걸기 ----------------------------------------------------------
  function approach(n) {
    const me = api.player();
    if (!on || training || busy() || !me) return;
    const d = n.x - me.x;
    if (Math.abs(d) < REACH) { talk(n); return; }
    walkTalk = n; walkTo = n.x - Math.sign(d) * (REACH - 14);
  }
  function onPointer(e) {
    if (!on || training || busy()) return;
    const r = e.currentTarget.getBoundingClientRect(), x = ((e.clientX - r.left) / r.width * viewW - viewW / 2) / zoom + camX;
    const y = ((e.clientY - r.top) * (e.currentTarget.height / r.height) - floorY) / zoom;
    const hit = y > -270 && y < 40 && NPCS.find(n => Math.abs(n.x - x) < 62);
    if (hit) approach(hit);
    else { walkTalk = null; walkTo = Math.max(-EDGE, Math.min(EDGE, x)); }
  }
  // 입력 대신 누른 자리로 걸어간다
  function steer(mx) {
    if (!active()) return mx;
    if (busy()) { walkTo = walkTalk = null; return 0; }
    if (mx) { walkTo = walkTalk = null; return mx; }
    if (walkTo === null) return 0;
    const me = api.player(), d = walkTo - me.x;
    if (Math.abs(d) > 7) return Math.sign(d);
    const n = walkTalk; walkTo = walkTalk = null;
    if (n) talk(n);
    return 0;
  }
  // 약공격을 누르면 가까운 사람에게 말을 건다. 대신 처리했으면 true
  function press(kind) {
    if (!active()) return false;
    if (busy()) return true;
    if (training || kind !== "light" || !near) return false;
    talk(near);
    return true;
  }
  // 창이 열려 있으면 조작 키를 막고, 숫자 키로 빠른 메뉴를 연다
  function keydown(e, act) {
    if (!active()) return false;
    if (busy()) return true;
    const d = !act && !training && /^Digit([1-9])$/.exec(e.code);
    if (!d) return false;
    const list = [...document.querySelectorAll("#side-menu .px-btn")].sort((a, b) => getComputedStyle(a).order - getComputedStyle(b).order);
    if (!list[d[1] - 1]) return false;
    list[d[1] - 1].click();
    return true;
  }
  function tick(dt) {
    if (!active()) return;
    clock += dt;
    const me = api.player();
    near = null;
    if (me && !training && !busy()) {
      let best = REACH;
      for (const n of NPCS) { const d = Math.abs(n.x - me.x); if (d < best) { best = d; near = n; } }
      if (Math.abs(me.vx) > 60) walked += dt;
      if (walked > 1.2) hint.classList.add("off");
    }
    if (kid.rest > 0) kid.rest -= dt;
    else { kid.x += kid.d * 150 * dt; if (kid.x > 660 || kid.x < -630) { kid.d *= -1; kid.rest = 1.6; kid.x = Math.max(-630, Math.min(660, kid.x)); } }
  }

  // ---- 대화창 ----------------------------------------------------------------
  const box = $("talk"), textEl = $("talk-text"), picks = $("talk-picks");
  let talking = null, typing = null, cur = 0, openedAt = 0, padPrev = [];
  function talk(n) {
    const me = api.player();
    if (me) { me.vx = 0; me.facing = n.x >= me.x ? 1 : -1; }
    AUDIO.sfx("Open");
    talking = n; openedAt = performance.now();
    box.classList.add("open");
    bust($("talk-bust"), standing(n.id), n.id, false);
    $("talk-bust").getAnimations?.().forEach(a => { a.cancel(); a.play(); });
    fillTalk(n, calm);
    window.addEventListener("keydown", onKey, true);
    padPrev = pads(); requestAnimationFrame(pollPad);
  }
  function choices(n) {
    let go = n.go.filter(g => g !== "rank" || ranked());
    if (n.role === "story") go = [STORY.untouched() ? "story" : STORY.done() ? "visit" : "resume"];
    return [...go.map(g => [pick(GO[g]), () => api.go(g === "visit" || g === "resume" ? "story" : g)]), [pick(UI.bye), () => {}]];
  }
  function fillTalk(n, instant) {
    $("talk-name").textContent = nameOf(n); $("talk-role").textContent = roleOf(n);
    const line = n.say ? pick(n.say) : pick(ELDER[STORY.untouched() ? 0 : STORY.done() ? 2 : 1], STORY.questName());
    clearInterval(typing);
    let k = instant ? line.length : 0;
    textEl.textContent = line.slice(0, k);
    if (!instant) typing = setInterval(() => { textEl.textContent = line.slice(0, ++k); if (k >= line.length) clearInterval(typing); }, 24);
    picks.replaceChildren();
    choices(n).forEach(([label, fn], i) => {
      const b = document.createElement("button");
      b.type = "button"; b.textContent = label;
      b.onclick = () => { if (performance.now() - openedAt < 180) return; AUDIO.sfx("Click"); closeTalk(); fn(); };
      picks.append(b);
    });
    mark(Math.min(cur, picks.children.length - 1));
    if (!instant) mark(0);
  }
  function mark(i) { const l = [...picks.children]; cur = (i + l.length) % l.length; l.forEach((b, k) => b.classList.toggle("on", k === cur)); }
  function closeTalk() {
    clearInterval(typing); talking = null;
    box.classList.remove("open");
    window.removeEventListener("keydown", onKey, true);
  }
  function onKey(e) {
    e.stopImmediatePropagation();
    if (e.repeat) return;
    const d = { ArrowLeft: -1, KeyA: -1, ArrowUp: -1, KeyW: -1, ArrowRight: 1, KeyD: 1, ArrowDown: 1, KeyS: 1 }[e.code];
    if (d) { e.preventDefault(); AUDIO.sfx("Click"); mark(cur + d); }
    else if (e.code === "Space") e.preventDefault(); // 점프 키로는 대화하지 않는다
    else if (e.code === "Enter" || (CONTROLS && CONTROLS.is(e.code, "light"))) { e.preventDefault(); picks.children[cur].click(); }
    else if (e.code === "Escape") closeTalk();
  }
  const pads = () => (navigator.getGamepads ? [...navigator.getGamepads()].filter(Boolean) : []).map(p => [0, 14, 15, 1].map(b => !!(p.buttons[b] && p.buttons[b].pressed)));
  function pollPad() {
    if (!talking) return;
    const now = pads(), tap = b => now.some((v, i) => v[b] && !(padPrev[i] && padPrev[i][b]));
    const [a, left, right, back] = [0, 1, 2, 3].map(tap);
    padPrev = now;
    if (left) mark(cur - 1); else if (right) mark(cur + 1); else if (a) picks.children[cur].click(); else if (back) closeTalk();
    requestAnimationFrame(pollPad);
  }

  // ---- 들어오고 나가기 ----------------------------------------------------------
  function sync() {
    const now = active(), wrap = $("game-wrap");
    if (now === on && wrap.classList.contains("train") === (now && training)) return;
    on = now;
    if (!on) { training = false; if (talking) closeTalk(); walkTo = walkTalk = near = null; }
    wrap.classList.toggle("lobby", on);
    wrap.classList.toggle("train", on && training);
    measure();
    $("btn-lobby").style.display = on ? (training ? "flex" : "none") : $("btn-lobby").style.display;
  }
  function enter(keep) {
    if (!keep) { training = false; if (talking) closeTalk(); walkTo = walkTalk = null; }
    sync(); relabel();
  }
  function train() { training = true; walkTo = walkTalk = near = null; sync(); }

  // 대전 화면의 큰 카드에 파이터를 세운다. 앞 두 명은 서로 마주 본다
  const CARD = { "1v1": [["", 0.27, 0], ["CrimsonStriker", 0.74, 1]], "2v2": [["", 0.17, 0], ["ThunderMonk", 0.38, 0], ["GoldenChamp", 0.84, 1], ["MechaBoxer", 0.62, 1]], Friend: [["InkRonin", 0.27, 0], ["CyberNinja", 0.74, 1]] };
  function paintCards() {
    for (const [m, list] of Object.entries(CARD)) {
      const slot = document.querySelector(`.mode-card[data-mode="${m}"] .mc-art`);
      if (!slot) continue;
      let cv = slot.querySelector("canvas");
      if (!cv) { cv = document.createElement("canvas"); cv.width = 800; cv.height = 460; slot.append(cv); }
      cv.getContext("2d").clearRect(0, 0, cv.width, cv.height);
      const mine = api.mySkin(), spare = ["Default", "TideWrestler"].find(s => s !== mine && !list.some(c => c[0] === s)); // 내 파이터가 카드에 두 번 서지 않게 한다
      list.forEach(([id, x, flip]) => paint(cv, !id ? mine : id === mine && list.some(c => !c[0]) ? spare : id, { x, flip, keep: true, scale: list.length > 2 ? 1.42 : 1.72, foot: list.length > 2 ? 1.34 : 1.5 }));
    }
  }

  function init(a) {
    api = a;
    buildSigns();
    api.canvas.addEventListener("pointerdown", onPointer);
    document.addEventListener("click", e => { if (e.detail > 0 && active()) { const b = document.activeElement; if (b && b.tagName === "BUTTON") b.blur(); } }); // 누른 버튼이 점프 키로 또 눌리지 않게 한다
    for (const k of ["setLang", "nextLang"]) { const orig = I18N[k]; I18N[k] = (...x) => { const r = orig(...x); relabel(); return r; }; }
    if (CONTROLS) CONTROLS.onChange(relabel);
  }

  const API = {
    ui: 1, init, active, busy, press, steer, keydown, tick, view, measure, deckTop: () => bars.deck, focus, draw, drawFront, sync, enter, train, paint, paintCards, standing, bust, talk: id => talk(NPCS.find(n => n.id === id)),
    training: () => training, EDGE, NPCS, scale: 1.14
  };
  return API;
})();
