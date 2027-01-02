// 2D ARCADE FIGHT — 콤보 도전 모드 (KO / EN / JA / ZH)
// 파이터마다 과제 5개. 샌드백에게 정해진 순서대로 제한 시간 안에 맞히면 성공한다.
// 공격 판정은 engine.js가 그대로 맡고, 이 파일은 press / hit / jump / dash / tick 알림만 받아 순서를 확인한다.
//
// 과제 표기: J 평타, K 강공격, E 필살기(모든 타격이 맞아야 함), S 점프, D 대시
//   앞에 ^ 공중에서, 뒤에 > 멀리서, * 얼어 있을 때, ~ 느려져 있을 때, ! 불타고 있을 때
// 과제: [표기, 다음 동작까지의 기본 제한 시간(초), 이름, 시작 필살기 게이지(생략하면 100)]
window.COMBO = (() => {
  const SKILLS = window.FIGHTER_SKILLS, store = window.SAVE_STORE, save = store.get();
  const L = (ko, en, ja, zh) => ({ ko, en, ja, zh });

  const TASKS = {
    Default: [
      ["J J J", 1.1, L("기본 3연타", "Basic Three", "基本3連打", "基础三连")],
      ["J J K", 1.0, L("강공격으로 마무리", "Heavy Finish", "強攻撃で締め", "重击收尾")],
      ["J J J K", 0.9, L("4단 연결", "Four-Hit Link", "4段つなぎ", "四段连接")],
      ["S ^J J K", 0.9, L("뛰어들기", "Jump In", "飛び込み", "跳入连击")],
      ["J J J D K E", 0.85, L("충격파 콤보", "Shockwave Combo", "衝撃波コンボ", "冲击波连段")]
    ],
    InkRonin: [
      ["J J K", 1.0, L("먹선 긋기", "Ink Stroke", "墨の一筆", "墨线一笔")],
      ["J D J K", 0.95, L("스쳐 베기", "Passing Cut", "すれ違い斬り", "擦身斩")],
      ["S ^K J J", 0.9, L("내려 베기", "Falling Cut", "落とし斬り", "落斩")],
      ["E J K", 0.9, L("발도 추격", "Draw and Chase", "抜刀追撃", "拔刀追击")],
      ["J J J E J K", 0.8, L("일섬 연무", "Flash Draw Dance", "一閃演舞", "一闪演武")]
    ],
    CyberNinja: [
      ["J J J", 0.75, L("고속 3연타", "Quick Three", "高速3連打", "高速三连")],
      ["J J D J J", 0.8, L("앞뒤로 베기", "Both Sides", "前後斬り", "前后斩")],
      ["J J J J J J", 0.65, L("6연속 베기", "Six Cuts", "6連斬り", "六连斩")],
      ["S ^J S ^J K", 1.0, L("공중 2연타", "Air Double", "空中2連打", "空中二连")],
      ["J J J D J J J E", 0.7, L("네온 폭주", "Neon Overdrive", "ネオン暴走", "霓虹暴走")]
    ],
    ShadowBrawler: [
      ["D J K", 1.0, L("그림자 접근", "Shadow Step", "影の接近", "暗影接近")],
      ["J J D K", 0.9, L("등 뒤의 발톱", "Claw from Behind", "背後の爪", "背后之爪")],
      ["E J J J", 0.9, L("습격 뒤 난타", "Raid and Rend", "襲撃乱打", "突袭乱打")],
      ["S ^J D J K", 0.9, L("밤의 도약", "Night Leap", "夜の跳躍", "暗夜跳跃")],
      ["J J K E J J K", 0.75, L("끝없는 그림자", "Endless Shadow", "終わらぬ影", "无尽暗影")]
    ],
    FrostKnight: [
      ["K J~ J~", 1.0, L("느려진 적 베기", "Slow and Slash", "鈍足斬り", "减速斩击")],
      ["J J K J~ K~", 0.9, L("서리 이어 베기", "Frost Chain", "霜のつなぎ", "寒霜连斩")],
      ["E K*", 0.9, L("얼음 깨기", "Ice Breaker", "氷砕き", "碎冰")],
      ["S ^K J~ J~ J~", 0.85, L("눈보라 강하", "Blizzard Drop", "吹雪の降下", "暴雪降临")],
      ["J J J E K* J~ J~", 0.8, L("절대영도 연계", "Absolute Zero Chain", "絶対零度連係", "绝对零度连段")]
    ],
    CrimsonStriker: [
      ["K J! J!", 1.0, L("불붙은 주먹", "Burning Fists", "燃える拳", "燃烧之拳")],
      ["J J J K J!", 0.9, L("불씨 심기", "Plant the Ember", "火種を植える", "埋下火种")],
      ["S ^K J! K!", 0.9, L("화염 낙하", "Flame Dive", "火炎落下", "火焰坠击")],
      ["E J! J! K!", 0.85, L("승천 뒤 추격", "Dragon Chase", "昇天追撃", "升天追击")],
      ["J J K J! E J! K!", 0.8, L("꺼지지 않는 불", "Undying Fire", "消えぬ炎", "不灭之火")]
    ],
    ThunderMonk: [
      ["K> K>", 1.0, L("먼 장풍 2번", "Far Palm Twice", "遠い掌底2回", "远程掌风两次")],
      ["K> D J J", 0.95, L("번개 뒤 돌진", "Bolt and Rush", "雷の後に突進", "雷后突进")],
      ["S ^K> J J K", 1.0, L("하늘의 장풍", "Sky Palm", "空の掌底", "空中掌风")],
      ["K> E K", 0.95, L("천뢰 부르기", "Call the Thunder", "天雷を呼ぶ", "召唤天雷")],
      ["K> D J J J E K", 0.8, L("뇌신의 수련", "Thunder God Drill", "雷神の修行", "雷神修行")]
    ],
    TideWrestler: [
      ["J J K", 1.0, L("샅바 잡기", "Take the Grip", "帯取り", "抓住腰带")],
      ["K D J J", 1.0, L("넘기고 쫓기", "Throw and Chase", "投げて追う", "摔后追击")],
      ["S ^J J K", 0.95, L("파도 타기", "Ride the Wave", "波乗り", "乘浪")],
      ["J J J E", 0.95, L("밀물 메치기", "High Tide Slam", "満ち潮投げ", "涨潮摔")],
      ["J J J D K E", 0.9, L("천하장사", "Champion of the Sand", "天下壮士", "天下壮士")]
    ],
    MechaBoxer: [
      ["K> J J", 1.0, L("부스터 진입", "Booster Entry", "ブースター突入", "推进突入")],
      ["J J J K J", 0.9, L("강철 원투", "Steel One-Two", "鋼鉄ワンツー", "钢铁连拳")],
      ["K> D K", 0.95, L("왕복 로켓", "Round-Trip Rocket", "往復ロケット", "往返火箭")],
      ["S ^J K J J", 0.9, L("공중 점화", "Air Ignition", "空中点火", "空中点火")],
      ["J J J K E K", 0.95, L("메가 펀치 추격", "Mega Punch Pursuit", "メガパンチ追撃", "超级拳追击")]
    ],
    GoldenChamp: [
      ["J J K", 1.0, L("챔피언 원투훅", "Champ One-Two Hook", "王者のワンツーフック", "冠军组合拳")],
      ["K K K", 0.9, L("황금 훅 3번", "Triple Golden Hook", "黄金フック3回", "黄金勾拳三连")],
      ["S ^K J J J", 0.85, L("왕좌에서 뛰어내리기", "Leap from the Throne", "玉座からの跳躍", "王座飞跃")],
      ["J J J K E", 0.85, L("기백으로 게이지 채우기", "Spirit Charge", "気迫でゲージ溜め", "气魄充能"), 40],
      ["J J J D K E J J J K", 0.75, L("무패의 챔피언", "Undefeated", "無敗の王者", "不败冠军")]
    ]
  };
  const REWARDS = [10, 15, 20, 30, 50];
  const FAR = 150;          // 이 거리보다 멀리서 눌러야 "멀리서"로 인정
  const AFTER = { K: 0.3, E: 0.35 }; // 강공격과 필살기 뒤에는 동작이 길어 시간을 더 준다
  const KIND = { J: "light", K: "heavy", E: "ult" };
  const MARK = { "^": "air", ">": "far", "*": "frozen", "~": "slow", "!": "burn" };

  const UI = {
    mode:   L("콤보 도전", "Combo Trials", "コンボチャレンジ", "连段挑战"),
    sub:    L("파이터 10명 · 과제 50개 · 없는 파이터도 연습 가능", "10 fighters · 50 trials · try any fighter", "10人 · 50課題 · 未所持の格闘家も練習可", "10名斗士 · 50个课题 · 未拥有也可练习"),
    pick:   L("연습할 파이터를 고르세요", "Choose a fighter to train", "練習する格闘家を選択", "选择要练习的斗士"),
    J:      L("평타", "Light", "弱攻撃", "轻击"),
    K:      L("강공격", "Heavy", "強攻撃", "重击"),
    E:      L("필살기", "Super", "必殺技", "必杀技"),
    S:      L("점프", "Jump", "ジャンプ", "跳跃"),
    D:      L("대시", "Dash", "ダッシュ", "冲刺"),
    air:    L("공중에서", "in the air", "空中で", "空中"),
    far:    L("멀리서", "from afar", "遠くから", "远距离"),
    frozen: L("얼었을 때", "while frozen", "凍結中に", "冰冻时"),
    slow:   L("느려졌을 때", "while slowed", "鈍足中に", "减速时"),
    burn:   L("불탈 때", "while burning", "炎上中に", "灼烧时"),
    demo:   L("시범 보기", "Watch Demo", "お手本を見る", "观看示范"),
    stop:   L("시범 멈추기", "Stop Demo", "お手本を止める", "停止示范"),
    list:   L("파이터 선택", "Fighters", "格闘家選択", "选择斗士"),
    start:  L("순서대로 맞히세요. 막히면 시범을 보세요.", "Land the moves in order. Stuck? Watch the demo.", "順番に当てよう。困ったらお手本を。", "按顺序命中。遇到困难可看示范。"),
    demoing: L("시범 중입니다. 아무 조작이나 하면 멈춥니다.", "Demo playing. Press any move to stop.", "お手本再生中。操作すると止まります。", "示范中，任意操作即可停止。"),
    demoEnd: L("이제 직접 해 보세요!", "Now you try!", "今度は自分で!", "现在轮到你了！"),
    late:   L("늦었어요. 조금 더 빨리 이어 주세요.", "Too slow. Link the next move sooner.", "遅い! もう少し早くつなごう。", "太慢了，请更快衔接。"),
    miss:   L("빗나갔어요. 거리를 맞춰 보세요.", "Whiffed. Adjust your distance.", "空振り! 距離を調整しよう。", "打空了，请调整距离。"),
    wrong:  L("순서가 달라요. {0} 차례였어요.", "Wrong move. {0} was next.", "順番が違う。次は{0}。", "顺序不对，应为{0}。"),
    need:   L("{0} {1} 맞혀야 해요.", "Land {0} {1}.", "{0}は{1}当てよう。", "{0}需在{1}命中。"),
    clear:  L("과제 성공!", "Trial clear!", "課題クリア!", "课题完成！"),
    again:  L("다시 성공! 보상은 처음 한 번만 받아요.", "Cleared again! Coins are first-time only.", "再クリア! 報酬は初回のみ。", "再次完成！奖励仅限首次。"),
    all:    L("이 파이터의 과제를 모두 깼어요!", "All trials cleared for this fighter!", "この格闘家の課題を全制覇!", "已完成该斗士的全部课题！")
  };
  const lang = () => (window.I18N ? window.I18N.getLang() : "ko");
  const txt = (o, ...a) => (o[lang()] || o.ko).replace(/\{(\d)\}/g, (_, i) => a[i]);

  function parse(str) {
    return str.split(" ").map(tok => {
      const key = tok.match(/[JKESD]/)[0];
      return { key, conds: [...tok].filter(c => MARK[c]).map(c => MARK[c]) };
    });
  }

  let api = null, el = {};
  let skin = null, idx = 0, steps = [], task = null;
  let state = "off";          // off | play | clear
  let pos = 0, count = 0, left = 0, clearT = 0, placed = true;
  let serial = 0, dead = -1, done = -1, landed = 0, press = { air: false, dist: 0 };
  let demo = null, shownLang = "", steerX = 0;

  const cleared = (id, i) => !!(save.combo && save.combo[id] && save.combo[id][i]);
  const clearedCount = id => TASKS[id].filter((_, i) => cleared(id, i)).length;
  const hitsNeeded = key => {
    const s = SKILLS.get(skin), sk = key === "E" ? s.ult : (key === "K" ? s.heavy : null);
    return sk ? sk.hits.length : 1;
  };
  const lunges = key => {
    const s = SKILLS.get(skin), sk = key === "E" ? s.ult : (key === "K" ? s.heavy : null);
    return !!(sk && sk.move && sk.move.type === "lunge");
  };
  const limitFor = i => task[1] + (i > 0 ? AFTER[steps[i - 1].key] || 0 : 0);

  // ---- 화면 ----------------------------------------------------------------
  function make(tag, cls, parent, text) {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text !== undefined) e.textContent = text;
    if (parent) parent.appendChild(e);
    return e;
  }
  function button(cls, parent, fn) {
    const b = make("button", cls, parent);
    // 포커스가 남으면 점프(Space)가 버튼을 다시 누르게 된다
    b.onclick = () => { b.blur(); window.AUDIO.sfx("Click"); fn(); };
    return b;
  }

  function build() {
    const wrap = document.getElementById("game-wrap");
    const card = button("px-btn mode-card", document.getElementById("solo-grid"), openMenu);
    card.dataset.mode = "Combo";
    make("span", "px-icon lg", card).style.backgroundPosition = "-126px -42px";
    const info = make("div", "", card);
    el.cardTitle = make("div", "mc-title", info); el.cardSub = make("div", "mc-sub", info);

    el.panel = make("div", "px-win", wrap); el.panel.id = "combo-panel";
    const head = make("div", "px-titlebar", el.panel);
    el.title = make("span", "", head);
    const nav = make("div", "ct-nav", head);
    el.prev = button("px-btn", nav, () => go(idx - 1)); el.prev.textContent = "◀";
    el.next = button("px-btn", nav, () => go(idx + 1)); el.next.textContent = "▶";
    el.demo = button("px-btn", nav, () => (demo ? stopDemo() : startDemo()));
    el.list = button("px-btn", nav, openMenu);
    el.steps = make("div", "ct-steps", el.panel);
    el.bar = make("div", "", make("div", "ct-bar", el.panel));
    el.msg = make("div", "ct-msg", el.panel);

    el.menu = make("div", "", wrap); el.menu.id = "combo-menu";
    const modal = make("div", "px-win", el.menu);
    const mh = make("div", "px-titlebar", modal);
    el.menuTitle = make("span", "", mh);
    button("px-close", mh, closeMenu).textContent = "X";
    el.menuSub = make("div", "ct-sub", modal);
    el.grid = make("div", "ct-grid", modal);
  }

  function relabel() {
    shownLang = lang();
    el.cardTitle.textContent = txt(UI.mode); el.cardSub.textContent = txt(UI.sub);
    if (el.menu.classList.contains("open")) renderMenu();
    if (state !== "off") { renderPanel(); say(UI.start); api.hud(); }
  }

  function renderMenu() {
    el.menuTitle.textContent = txt(UI.mode); el.menuSub.textContent = txt(UI.pick);
    el.grid.innerHTML = "";
    for (const f of window.GAME_DATA.FIGHTERS) {
      const c = button("px-btn ct-card" + (f.id === skin ? " active" : ""), el.grid, () => start(f.id));
      c.dataset.id = f.id;
      const cv = make("canvas", "", c); cv.width = cv.height = 96;
      api.portrait(cv, f.id);
      make("div", "ct-name", c, window.I18N ? window.I18N.tx(f.name) : f.name);
      const pips = make("div", "ct-pips", c);
      TASKS[f.id].forEach((_, i) => make("i", cleared(f.id, i) ? "on" : "", pips));
    }
  }
  function openMenu() {
    stopDemo();
    document.getElementById("play-panel").classList.remove("open");
    el.menu.classList.add("open");
    renderMenu();
  }
  function closeMenu() { el.menu.classList.remove("open"); }

  function showPanel(on) {
    el.panel.classList.toggle("open", on);
    document.getElementById("game-wrap").classList.toggle("combo-on", on);
  }

  // 터치 기기에는 키보드가 없으므로 버튼 이름을 크게 보여 준다
  const touch = window.matchMedia("(pointer: coarse)").matches;
  const ACT = { J: "light", K: "heavy", E: "ult", S: "jump", D: "dash" };
  function renderPanel() {
    el.title.textContent = `${idx + 1}/${TASKS[skin].length} ${txt(task[2])}${cleared(skin, idx) ? " ★" : ""}`;
    el.demo.textContent = txt(demo ? UI.stop : UI.demo);
    el.demo.classList.toggle("active", !!demo);
    el.list.textContent = txt(UI.list);
    el.prev.disabled = idx === 0; el.next.disabled = idx === TASKS[skin].length - 1;
    el.steps.innerHTML = "";
    const own = SKILLS.get(skin);
    steps.forEach((s, i) => {
      const c = make("div", `ct-step k-${s.key}` + (i < pos ? " done" : (i === pos && state === "play" ? " now" : "")), el.steps);
      make("b", "", c, touch ? txt(UI[s.key]) : window.CONTROLS.label(ACT[s.key]));
      const sk = s.key === "E" ? own.ult : (s.key === "K" ? own.heavy : null);
      if (sk || !touch) make("span", "", c, sk ? SKILLS.text(sk.name) : txt(UI[s.key]));
      if (s.conds.length) make("em", "", c, s.conds.map(k => txt(UI[k])).join(" "));
      const n = hitsNeeded(s.key);
      if (n > 1) make("small", "", c, `${i < pos ? n : (i === pos ? count : 0)}/${n}`);
    });
    const now = el.steps.children[Math.min(pos, steps.length - 1)];
    el.steps.scrollLeft = now.offsetLeft - el.steps.clientWidth / 2 + now.offsetWidth / 2;
  }
  function say(o, tone = "", ...args) {
    el.msg.textContent = txt(o, ...args);
    el.msg.className = `ct-msg ${tone}`;
  }

  // ---- 진행 ----------------------------------------------------------------
  function start(id) {
    skin = id;
    closeMenu();
    const first = TASKS[id].findIndex((_, i) => !cleared(id, i));
    idx = first < 0 ? 0 : first;
    demo = null;
    api.start(id);           // engine.js가 경기장을 비우고 파이터와 샌드백을 세운다
    showPanel(true);
    load();
  }
  function go(i) {
    if (state === "off" || i < 0 || i >= TASKS[skin].length) return;
    idx = i; demo = null;
    load();
  }
  function load() {
    task = TASKS[skin][idx]; steps = parse(task[0]);
    state = "play"; dead = landed = serial; done = -1;
    rewind(); placed = false;
    renderPanel(); say(UI.start);
  }
  function leave() {
    state = "off"; demo = null; skin = null;
    showPanel(false); closeMenu();
  }

  function refill(p) { if (steps.some(s => s.key === "E")) p.ult = task[3] || 100; }
  function rewind() {
    pos = 0; count = 0; left = 0;
    const p = api.player(), d = api.dummy();
    if (p) refill(p);
    if (d) { d.hp = d.maxHp; d.slow = d.burn = d.burnAcc = 0; }
  }
  function fail(msg, ...args) {
    dead = serial;
    rewind();
    if (demo) demo.wait = 0.7;
    renderPanel(); say(msg, "bad", ...args);
  }
  function advance() {
    pos += 1; count = 0; done = serial;
    if (demo) demo.wait = 0.06;
    if (pos < steps.length) { left = limitFor(pos); renderPanel(); return; }
    state = "clear"; left = 0;
    renderPanel();
    if (demo) { clearT = 1.4; say(UI.demoEnd, "good"); return; }
    clearT = 2.0;
    const first = !cleared(skin, idx);
    if (first) {
      save.combo = save.combo || {};
      save.combo[skin] = Object.assign({}, save.combo[skin], { [idx]: true });
      api.coins(REWARDS[idx]);
      store.save();
    }
    window.AUDIO.sfx(first ? "Victory" : "Coin");
    say(first ? UI.clear : UI.again, "good");
    api.banner(txt(UI.clear), first ? `+${REWARDS[idx]} C` : "", 1.4);
    renderPanel();
  }
  function afterClear() {
    if (demo) { stopDemo(); load(); say(UI.demoEnd, "good"); return; }
    if (idx + 1 < TASKS[skin].length) { idx += 1; load(); return; }
    load();
    if (clearedCount(skin) === TASKS[skin].length) say(UI.all, "good");
    openMenu();
  }

  // ---- engine.js가 부르는 알림 ----------------------------------------------
  function onPress(kind, a) {
    if (state !== "play" || !a.isPlayer) return;
    serial += 1;
    const d = api.dummy();
    press = { air: a.y > 4, dist: d ? Math.abs(d.x - a.x) : 0 };
  }
  // 상태 이상이 이번 타격으로 바뀌기 전에 불린다
  function onHit(kind, a, vic) {
    if (state !== "play" || !a.isPlayer || !vic.isDummy || serial === dead || serial === done) return;
    landed = serial;
    const has = { air: press.air, far: press.dist >= FAR, frozen: vic.frozen > 0, slow: vic.slow > 0, burn: vic.burn > 0 };
    const judge = s => KIND[s.key] === kind && !s.conds.some(c => !has[c]);
    const s = steps[pos];
    if (!judge(s)) {
      const miss = KIND[s.key] === kind && s.conds.find(c => !has[c]);
      if (pos === 0 && !miss) return;
      if (miss) fail(UI.need, txt(UI[s.key]), txt(UI[miss]));
      else fail(UI.wrong, txt(UI[s.key]));
      // 틀린 타격이 첫 동작이라면 거기서 바로 다시 시작한다
      if (miss || !judge(steps[0])) return;
      dead = -1;
    }
    count += 1;
    if (count >= hitsNeeded(steps[pos].key)) advance();
    else { left = limitFor(pos) + 0.3; renderPanel(); }
  }
  function onMove(key, a) {
    if (state === "play" && a.isPlayer && count === 0 && steps[pos].key === key) advance();
  }

  function tick(dt) {
    if (lang() !== shownLang) relabel();
    if (state === "off") return;
    const p = api.player(), d = api.dummy();
    if (!p || !d) return;
    if (state === "clear") {
      steerX = 0;
      clearT -= dt;
      if (clearT <= 0) afterClear();
      return;
    }
    const idle = pos === 0 && count === 0;
    if (idle) {
      refill(p);
      if (Math.abs(d.x) > 330 && d.stun <= 0 && p.atkCd <= 0) placed = false;
      if (!placed && p.y <= 0) { placed = true; api.place(); }
    } else {
      left -= dt;
      if (left <= 0) { fail(serial > landed ? UI.miss : UI.late); return; }
    }
    el.bar.style.width = idle ? "0%" : `${Math.min(100, (left / limitFor(pos)) * 100)}%`;
    if (demo) runDemo(dt, p, d);
  }

  // ---- 시범 -----------------------------------------------------------------
  // 지금 할 차례의 동작을 하려면 무엇을 해야 하는지 알려 준다. 시범과 자동 테스트가 함께 쓴다.
  let backing = false;
  function plan(p, d) {
    const s = steps[pos], next = steps[pos + 1] || s;
    if (state !== "play" || count > 0 || p.stun > 0 || p.dashTimer > 0) return { mx: 0 };
    const toward = d.x >= p.x ? 1 : -1, dist = Math.abs(d.x - p.x);
    const far = (s.key === "S" ? next : s).conds.includes("far");
    if (far) {
      if (dist < FAR + 8) backing = true;
      if (dist > FAR + 24) backing = false;
      if (backing) return { mx: -toward };
      if (dist > FAR + 34) return { mx: toward };
      if (p.facing !== toward) return { mx: toward };
    } else if (lunges(s.key) && (dist < 40 || (backing && dist < 58))) {
      backing = true;        // 돌진 기술은 너무 붙어서 쓰면 적을 지나쳐 빗나간다
      return { mx: -toward };
    } else {
      backing = false;
      if (dist > (s.key === "D" ? 120 : 92)) return { mx: toward };
      if (p.facing !== toward && dist > 20) return { mx: toward };
    }
    if (s.key === "S") return p.y <= 0 && p.atkCd <= 0 ? { mx: 0, act: "S" } : { mx: 0 };
    if (s.key === "D") return p.dashCd <= 0 ? { mx: 0, act: "D" } : { mx: 0 };
    if (p.atkCd > 0) return { mx: 0 };
    const high = Math.abs(p.y - d.y);
    if (s.conds.includes("air") ? p.y < 24 || high > 115 : high > 115) return { mx: 0 };
    return { mx: 0, act: s.key };
  }
  function runDemo(dt, p, d) {
    demo.wait -= dt;
    if (demo.wait > 0) { steerX = 0; return; }
    const m = plan(p, d);
    steerX = m.mx;
    if (!m.act) return;
    demo.wait = 0.5;       // 맞으면 advance()가 바로 줄여 준다
    api.act(m.act === "S" ? "jump" : (m.act === "D" ? "dash" : KIND[m.act]));
  }
  function startDemo() {
    if (state === "off") return;
    demo = { wait: 0.8 }; steerX = 0;
    load();
    say(UI.demoing);
  }
  function stopDemo() {
    if (!demo) return;
    demo = null; steerX = 0;
    load();
  }

  function onKey(e) {
    if (el.menu.classList.contains("open")) {
      if (e.code === "Escape") closeMenu();
      e.stopPropagation(); // 창 뒤의 파이터가 움직이지 않게 한다
      return;
    }
    if (demo && window.CONTROLS.action("p1", e.code, true)) stopDemo();
  }

  function init(engineApi) {
    api = engineApi;
    build(); relabel();
    window.addEventListener("keydown", onKey, true);
    window.CONTROLS.onChange(() => { if (state !== "off") renderPanel(); });
    document.getElementById("control-deck").addEventListener("pointerdown", stopDemo, true);
  }

  return {
    TASKS, UI, parse, init, leave, tick, openMenu,
    press: onPress, hit: onHit, jump: a => onMove("S", a), dash: a => onMove("D", a),
    steer: mx => (demo ? steerX : mx),
    tag: () => {
      const f = window.GAME_DATA.FIGHTERS.find(x => x.id === skin);
      return `${txt(UI.mode)} · ${f ? (window.I18N ? window.I18N.tx(f.name) : f.name) : ""}`;
    },
    debug: { plan, start, go, startDemo, get state() { return { state, skin, idx, pos, count, demo: !!demo, msg: el.msg.textContent }; } }
  };
})();
