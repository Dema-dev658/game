// 2D ARCADE FIGHT — 경기 끝 승리 아웃트로 (화면 연출만)
// 결과 데이터는 match-stats.js가 만들고, 단추를 눌렀을 때 할 일은 engine.js가 정한다.
// 시간표(초): 0 바닥과 보상 알림 → 1 MVP 가까이 → 5.4 낮은 구도로 빠르게 빠지며 포즈 → 10 칭호, 기록 카드, 단추 → 13 어두워짐 → 14 끝
// 카메라는 깊이(z)가 있는 2.5D다. 인물과 배경은 도트 그림 한 장씩이고, 거리와 화각(f)을 바꿔 원근을 낸다.
window.OUTRO = (() => {
  const T = { pan: 0.7, close: 1.9, rewardsOut: 3.4, pull: 5.3, wide: 6.15, result: 10, fade: 20, end: 21 };
  const TEXT = {
    ko: {
      skip: "건너뛰기", again: "재대결", next: "다시 플레이", exit: "나가기", leave: "{0}초 뒤 로비로", held: "보는 동안 멈춤",
      coinWin: "승리 보상", coinLose: "참가 보상", coinWave: "이번 도전에서 얻은 코인", mission: "오늘의 미션 완료", title: "새 칭호 획득", missionDemo: "공격 50번 맞히기",
      win: "승리", lose: "패배", wave: "WAVE {0} 도달", me: "나", ai: "AI", online: "온라인", p2: "2P",
      dealt: "입힌 피해", taken: "받은 피해", ko: "쓰러뜨림", combo: "최고 콤보", parry: "패링",
      badge: { perfect: "무결점의 승자", clutch: "벼랑 끝 역전", parry: "철벽의 달인", combo: "콤보의 달인", ult: "필살의 일격", throw: "메치기 명수", time: "끝까지 버틴 자", win: "오늘의 승자", record: "새로운 최고 기록", wave: "끝없는 도전자" }
    },
    en: {
      skip: "Skip", again: "Rematch", next: "Play again", exit: "Leave", leave: "Village in {0}s", held: "Paused while you look",
      coinWin: "Victory reward", coinLose: "Participation reward", coinWave: "Coins from this run", mission: "Daily mission complete", title: "New title unlocked", missionDemo: "Land 50 hits",
      win: "Victory", lose: "Defeat", wave: "Reached WAVE {0}", me: "You", ai: "AI", online: "Online", p2: "2P",
      dealt: "Damage dealt", taken: "Damage taken", ko: "K.O.s", combo: "Best combo", parry: "Parries",
      badge: { perfect: "Flawless Victor", clutch: "Back from the Brink", parry: "Iron Wall", combo: "Combo Master", ult: "Super Finisher", throw: "Throw Expert", time: "Last One Standing", win: "Winner of the Day", record: "New Best Record", wave: "Endless Challenger" }
    },
    ja: {
      skip: "スキップ", again: "再戦", next: "もう一度プレイ", exit: "出る", leave: "{0}秒後にロビーへ", held: "見ている間は停止",
      coinWin: "勝利報酬", coinLose: "参加報酬", coinWave: "今回の挑戦で得たコイン", mission: "今日のミッション達成", title: "新しい称号を獲得", missionDemo: "攻撃を50回当てる",
      win: "勝利", lose: "敗北", wave: "WAVE {0} 到達", me: "自分", ai: "AI", online: "オンライン", p2: "2P",
      dealt: "与えたダメージ", taken: "受けたダメージ", ko: "撃破", combo: "最大コンボ", parry: "パリィ",
      badge: { perfect: "無傷の勝者", clutch: "崖っぷちの逆転", parry: "鉄壁の達人", combo: "コンボの達人", ult: "必殺の一撃", throw: "投げの名手", time: "最後まで耐えた者", win: "本日の勝者", record: "自己ベスト更新", wave: "果てなき挑戦者" }
    },
    zh: {
      skip: "跳过", again: "再战", next: "再玩一次", exit: "离开", leave: "{0}秒后返回大厅", held: "查看时暂停",
      coinWin: "胜利奖励", coinLose: "参与奖励", coinWave: "本次挑战获得的金币", mission: "今日任务完成", title: "获得新称号", missionDemo: "命中50次攻击",
      win: "胜利", lose: "失败", wave: "到达 WAVE {0}", me: "我", ai: "AI", online: "在线", p2: "2P",
      dealt: "造成伤害", taken: "承受伤害", ko: "击倒", combo: "最高连击", parry: "弹反",
      badge: { perfect: "无伤胜者", clutch: "绝境逆转", parry: "铁壁达人", combo: "连击达人", ult: "必杀一击", throw: "投技高手", time: "坚持到最后的人", win: "今日胜者", record: "刷新最高纪录", wave: "无尽挑战者" }
    }
  };
  const I18N = window.I18N, AUDIO = window.AUDIO, LINES = window.BATTLE_LINES;
  const dict = () => TEXT[I18N.getLang()] || TEXT.ko;
  const L = (k, ...a) => dict()[k].replace(/\{(\d)\}/g, (_, i) => a[i]);
  const tx = s => (I18N.tx ? I18N.tx(s) : s);

  // ---- 화면 요소 ---------------------------------------------------------------
  const el = (tag, cls, text, ...kids) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text !== undefined && text !== null) n.textContent = text; n.append(...kids); return n; };
  const cv = el("canvas"), g = cv.getContext("2d");
  const rewardsEl = el("div", "ot-rewards"), quoteEl = el("div", "ot-quote"), badgeEl = el("div", "ot-badge"), cardsEl = el("div", "ot-cards"), btnsEl = el("div", "ot-btns");
  const skipEl = el("button", "ot-skip"); skipEl.type = "button";
  const ui = el("div", "", null, rewardsEl, quoteEl, badgeEl, cardsEl, skipEl, btnsEl); ui.id = "ot-ui";
  const box = el("div", "", null, cv, ui); box.id = "outro";
  const veil = el("div"); veil.id = "outro-veil";
  document.getElementById("game-wrap").append(box, veil);

  let io = null, on = false, t = 0, life = 0, res = null, cast = [], opts = null, fired = null, stage = "", leaving = 0, skippedAt = -9, hover = false, picked = false, wait = 0, buttons = [], cur = 0, clockEl = null, padPrev = null, shown = "";

  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const ease = k => { k = clamp(k, 0, 1); return k * k * (3 - 2 * k); };
  const out = k => 1 - Math.pow(1 - clamp(k, 0, 1), 4);
  const mix = (a, b, k) => a + (b - a) * k;

  // ---- 시작과 끝 ----------------------------------------------------------------
  // o: { buttons: [{ id, label, sub }], pick(id), done() }. done은 시간이 다 되었을 때 한 번 부른다
  function play(result, o) {
    res = result; opts = o; t = 0; life = 0; on = true; fired = new Set(); leaving = 0; skippedAt = -9; hover = picked = false; wait = 0; padPrev = null; shown = "";
    const n = res.others.length;
    // 인물과 카드가 놓일 가로 위치(화면 비율)
    const at = [[0.44], [0.55, 0.25], [0.61, 0.375, 0.15]][Math.min(2, n)];
    cast = [res.mvp, ...res.others.slice(0, 2)].map((p, i) => ({ p, at: at[i], z: [0, 62, 96][i], delay: i * 0.18 }));
    setStage(res.stage);
    fill();
    box.className = "open"; veil.className = "";
    resize();
    AUDIO.sfx("Whoosh");
  }
  function stop() {
    if (!on) return;
    on = false; res = null; cast = [];
    box.className = "";
    veil.className = "lift"; // 검은 화면이 걷히며 다음 화면이 나온다
  }
  function skip() {
    if (!on || t >= T.result) return;
    AUDIO.sfx("Click");
    t = T.result; skippedAt = life;
    for (const k of ["pull", "land", "coin0", "coin1", "coin2", "coin3"]) fired.add(k);
  }
  function leave(fn) { if (!leaving) { leaving = 1e-6; opts.after = fn; } }

  // ---- 내용 채우기 --------------------------------------------------------------
  const ICON = { coin: '<circle cx="12" cy="12" r="8"/><path d="M12 8v8"/>', mission: '<path d="M5 12.5l4.5 4.5L19 7.5"/>', title: '<path d="M12 4l2.4 5 5.6.7-4.1 3.8 1.1 5.5L12 16.3 7 19l1.1-5.5L4 9.7 9.6 9z"/>' };
  const svg = (path, cls) => { const s = el("i", cls); s.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round">${path}</svg>`; return s; };
  function crown() { const s = el("i", "ot-crown"); s.innerHTML = '<svg viewBox="0 0 40 28"><path d="M3 25L1 7l10 8L20 2l9 13 10-8-2 18z"/></svg>'; return s; }

  function fill() {
    const wave = res.mode === "Wave", m = res.mvp;
    rewardsEl.replaceChildren(...res.rewards.slice(0, 4).map(r => el("div", `ot-rw ${r.kind}`, null, svg(ICON[r.kind], "ot-ic"),
      el("span", "", null, el("b", "", r.kind === "coin" ? L(wave ? "coinWave" : res.outcome === "lose" ? "coinLose" : "coinWin") : L(r.kind)),
        el("small", "", r.kind === "coin" ? `+${r.n} C` : r.kind === "mission" ? r.name || L("missionDemo") : tx(r.name))))));
    const id = m.monster || m.skin;
    quoteEl.replaceChildren(el("small", "", wave ? L("wave", res.wave) : "MVP"), el("b", "", m.tag === "online" ? nameOf(m) : LINES.name(id)), el("p", "", `“${LINES.quote(id)}”`));
    const sum = [wave ? L("wave", res.wave) : L(res.outcome === "win" ? "win" : "lose") + (res.score ? ` ${res.score.join(" : ")}` : "")];
    const coin = res.rewards.find(r => r.kind === "coin");
    if (coin) sum.push(`+${coin.n} C`);
    sum.push(`${Math.floor(res.sec / 60)}:${String(res.sec % 60).padStart(2, "0")}`);
    badgeEl.replaceChildren(el("b", "", dict().badge[res.badge]), el("span", res.outcome, sum.join("  ·  ")));
    const top = { dealt: 1, taken: 1 };
    for (const c of cast) for (const k in top) top[k] = Math.max(top[k], c.p.stats[k]);
    const most = Math.max(top.dealt, top.taken);
    cardsEl.replaceChildren(...cast.map((c, i) => card(c, i, most)));
    skipEl.textContent = L("skip") + " ▶";
    clockEl = el("div", "ot-clock");
    buttons = (opts.buttons || []).map(b => { const n = el("button", "ot-btn", null, el("b", "", b.label || L(b.id)), el("small", "", b.sub || "")); n.type = "button"; n.dataset.id = b.id; n.disabled = !!b.disabled; n.onclick = () => pick(b.id); n.onpointerenter = () => { mark(buttons.indexOf(n)); }; return n; });
    btnsEl.replaceChildren(...buttons, clockEl);
    mark(0);
  }
  const nameOf = p => tx(p.name);
  function card(c, i, most) {
    const p = c.p, s = p.stats, id = p.monster || p.skin;
    const bar = (k) => { const fillEl = el("u"); fillEl.style.setProperty("--w", `${Math.round(s[k] / most * 100)}%`); return el("div", `ot-bar ${k}`, null, el("span", "", L(k)), el("b", "", String(s[k])), el("i", "", null, fillEl)); };
    const cell = k => el("div", "", null, el("b", "", String(s[k])), el("span", "", L(k)));
    const tags = el("div", "ot-tags", null, el("span", p.me ? "me" : "", p.me ? L("me") : p.tag ? L(p.tag) : L(p.ai ? "ai" : "p2")));
    if (p.tier && io.tierName) { const e = el("span", "tier", `${io.tierName(p.tier.i)} ${p.tier.rating}`); e.style.setProperty("--tier", io.tierColor(p.tier.i)); tags.append(e); }
    if (p.title) tags.append(el("span", "title", tx(p.title)));
    const n = el("div", `ot-card${i === 0 ? " mvp" : ""}${p.won || res.mode === "Wave" ? "" : " lost"}`, null, tags,
      el("div", "ot-name", nameOf(p)), el("div", "ot-who", LINES.name(id)), el("div", "ot-cells", null, cell("ko"), cell("combo"), cell("parry")), bar("dealt"), bar("taken"));
    if (i === 0) n.prepend(crown());
    n.style.setProperty("--at", `${c.at * 100}%`);
    n.style.setProperty("--in", `${i * 0.14}s`);
    return n;
  }

  // ---- 단추 --------------------------------------------------------------------
  function mark(i) { cur = i; buttons.forEach((b, k) => b.classList.toggle("on", k === i)); }
  function move(d) {
    picked = true; // 고르는 동안에는 저절로 나가지 않는다
    for (let k = 0, i = cur; k < buttons.length; k++) { i = (i + d + buttons.length) % buttons.length; if (!buttons[i].disabled) { mark(i); AUDIO.sfx("Click"); return; } }
  }
  function pick(id) {
    const b = buttons.find(x => x.dataset.id === id);
    if (!on || leaving || t < T.result || life - skippedAt < 0.4 || !b || b.disabled) return;
    AUDIO.sfx("Click");
    opts.pick(id);
  }
  // 온라인 재대결처럼 기다리는 동안 단추의 글을 바꾼다. hold: 저절로 나가지 않고 기다릴 시간(초)
  function button(id, { sub, disabled, hold, call } = {}) {
    const b = buttons.find(x => x.dataset.id === id);
    if (!on || !b) return;
    if (sub !== undefined) b.lastChild.textContent = sub;
    if (disabled !== undefined) { b.disabled = disabled; if (disabled && buttons[cur] === b) { const i = buttons.findIndex(x => !x.disabled); if (i >= 0) mark(i); } }
    b.classList.toggle("call", !!call);
    if (hold !== undefined) wait = hold;
  }
  skipEl.onclick = skip;
  // 건너뛰기를 누른 자리에 단추가 나타나므로, 마우스를 실제로 움직였을 때만 멈춘다
  cardsEl.onpointermove = btnsEl.onpointermove = e => { if (e.pointerType === "mouse" && life - skippedAt > 0.5 && (e.movementX || e.movementY)) hover = true; };
  cardsEl.onpointerout = btnsEl.onpointerout = e => { if (e.pointerType === "mouse") hover = false; };
  cardsEl.onpointerdown = () => { picked = true; }; // 손가락으로 카드를 누르면 계속 볼 수 있다

  const busy = () => (window.QUIT && window.QUIT.isOpen()) || document.getElementById("settings-overlay").classList.contains("open");
  window.addEventListener("keydown", e => {
    if (!on || busy()) return;
    e.stopImmediatePropagation();
    if (e.code !== "F11" && e.code !== "F12" && !e.altKey && !e.ctrlKey && !e.metaKey) e.preventDefault();
    if (e.repeat || life < 0.6) return; // 경기 중에 연타하던 키로 바로 넘어가지 않게 한다
    const go = ["Space", "Enter", "NumpadEnter"].includes(e.code);
    if (t < T.result) { if (go || e.code === "Escape") skip(); return; }
    if (life - skippedAt < 0.5) return;
    if (["ArrowDown", "KeyS", "ArrowRight", "KeyD", "Tab"].includes(e.code)) move(1);
    else if (["ArrowUp", "KeyW", "ArrowLeft", "KeyA"].includes(e.code)) move(-1);
    else if (go) pick(buttons[cur].dataset.id);
    else if (e.code === "Escape") pick("exit");
  }, true);
  function pollPad() {
    const pads = navigator.getGamepads ? [...navigator.getGamepads()].filter(Boolean) : [];
    const now = { go: false, up: false, down: false };
    for (const p of pads) {
      const d = i => !!(p.buttons[i] && p.buttons[i].pressed);
      now.go = now.go || d(0) || d(9); now.up = now.up || d(12) || p.axes[1] < -0.6; now.down = now.down || d(13) || p.axes[1] > 0.6;
    }
    const was = padPrev || now; padPrev = now;
    if (life < 0.6 || busy()) return;
    if (now.go && !was.go) { if (t < T.result) skip(); else if (life - skippedAt > 0.5) pick(buttons[cur].dataset.id); }
    if (t >= T.result && now.down && !was.down) move(1);
    if (t >= T.result && now.up && !was.up) move(-1);
  }

  // ---- 시간 ---------------------------------------------------------------------
  const once = (k, at, fn) => { if (t >= at && !fired.has(k)) { fired.add(k); fn(); } };
  function step(dt) {
    life += dt;
    pollPad();
    if (!on) return;
    if (leaving) {
      leaving += dt;
      veil.style.opacity = clamp(leaving / 0.28, 0, 1);
      if (leaving > 0.3) { const fn = opts.after; veil.style.opacity = ""; fn(); }
      return;
    }
    wait = Math.max(0, wait - dt);
    const held = hover || picked || wait > 0 || busy();
    t += dt;
    if (held && t > T.fade) t = T.fade;
    res.rewards.slice(0, 4).forEach((r, i) => once(`coin${i}`, 0.3 + i * 0.55, () => AUDIO.sfx(r.kind === "coin" ? "Coin" : "Achievement")));
    once("pull", T.pull, () => AUDIO.sfx("WhooshHeavy"));
    once("land", T.wide, () => AUDIO.sfx("Clash"));
    once("badge", T.result, () => AUDIO.sfx("Achievement"));
    once("cards", T.result + 0.18, () => AUDIO.sfx("Equip"));
    // 화면 요소는 단계 이름만 바꾸고 움직임은 outro.css가 맡는다
    const cls = ["open", H > W ? "tall" : "", t < T.result ? "cine" : "result", t > 0.15 && t < T.rewardsOut ? "rewards" : "", t > T.close - 0.2 && t < T.pull ? "quote" : ""].filter(Boolean).join(" ");
    if (cls !== shown) { shown = cls; box.className = cls; }
    [...rewardsEl.children].forEach((n, i) => n.classList.toggle("in", t > 0.3 + i * 0.55));
    if (t >= T.result) clockEl.textContent = held ? L("held") : L("leave", Math.max(0, Math.ceil(T.fade - t)));
    veil.style.opacity = t > T.fade ? ease((t - T.fade) / (T.end - T.fade - 0.1)) : "";
    if (t >= T.end) { const fn = opts.done; veil.style.opacity = ""; fn(); }
  }

  // ---- 무대 ---------------------------------------------------------------------
  // 흐린 배경은 작은 그림을 부드럽게 늘려서 만든다 (캔버스 filter를 못 쓰는 기기가 있다)
  let soft = null, W = 0, H = 0, U = 0;
  function setStage(id) {
    stage = id; soft = null;
    const im = io.stageArt(id);
    if (!im || !im.complete || !im.naturalWidth) return;
    soft = document.createElement("canvas"); soft.width = 96; soft.height = Math.round(96 * im.naturalHeight / im.naturalWidth);
    soft.getContext("2d").drawImage(im, 0, 0, soft.width, soft.height);
  }
  function resize() {
    W = cv.width = Math.max(320, window.innerWidth); H = cv.height = Math.max(240, window.innerHeight);
    U = Math.min(H, W / 1.15); // 세로 화면에서는 너비에 맞춰 줄인다
    const tall = H > W;
    ui.style.setProperty("--oz", clamp(tall ? W / 420 : Math.min(W / 1280, H / 720), 0.6, 3).toFixed(3));
  }
  window.addEventListener("resize", () => { if (on) { resize(); shown = ""; } });

  // 카메라: d 인물까지의 거리, f 화각(작을수록 넓다), cy 높이, hz 지평선의 화면 높이, tilt 올려다보는 정도, blur 배경 흐림
  function shots() {
    const tall = H > W, x0 = cast[0];
    const R = { d: 209, f: 0.62, cy: 14, hz: tall ? 0.36 : 0.585, cx: 0, tilt: 0.13, blur: 0.15 };
    const s0 = R.f * U / R.d;
    for (const c of cast) c.x = (c.at - 0.5) * W * (R.d + c.z) / (R.f * U);
    const look = (frac, f, d) => x0.x - (frac - 0.5) * W * d / (f * U);
    const A = { d: 150, f: 1, cy: 46, hz: -0.2, cx: look(0.56, 1, 150) - 14, tilt: 0, blur: 0 };
    const A2 = Object.assign({}, A, { d: 142, hz: -0.14 });
    const C = { d: 112, f: 1, cy: 70, hz: tall ? 0.68 : 0.735, cx: look(tall ? 0.5 : 0.66, 1, 112), tilt: 0.04, blur: 1 };
    const C2 = Object.assign({}, C, { d: 101, cx: look(tall ? 0.5 : 0.645, 1, 101) });
    const V = { d: 92, f: 0.46, cy: 9, hz: 0.84, cx: x0.x * 0.5, tilt: 0.22, blur: 0.2 };   // 빠지는 순간 화각이 확 넓어진다
    const B = { d: 120, f: 0.6, cy: 12, hz: tall ? 0.62 : 0.835, cx: s0 ? x0.x * 0.22 : 0, tilt: 0.17, blur: 0.1 };
    const B2 = Object.assign({}, B, { d: 130, cx: x0.x * 0.1 });
    return [[0, A], [T.pan, A2, ease], [T.close, C, ease], [T.pull, C2, k => k], [T.pull + 0.38, V, ease], [T.wide + 0.35, B, out], [T.result - 0.1, B2, k => k], [T.result + 0.55, R, ease], [99, R, k => k]];
  }
  function camera() {
    // 건너뛴 뒤에는 결과 구도로 바로 간다
    const list = shots(), now = skippedAt >= 0 ? Math.max(t, T.result + 0.56) : t;
    let i = 0;
    while (i < list.length - 2 && now >= list[i + 1][0]) i++;
    const [t0, a] = list[i], [t1, b, e] = list[i + 1], k = e((now - t0) / (t1 - t0)), o = {};
    for (const n in a) o[n] = mix(a[n], b[n], k);
    o.h = o.hz * H;
    return o;
  }
  const scaleAt = (c, z) => c.f * U / (c.d + z);
  const px = (c, x, z) => W / 2 + (x - c.cx) * scaleAt(c, z);
  const py = (c, y, z) => c.h - (y - c.cy) * scaleAt(c, z);

  const BACK = 620;
  function drawScene(c) {
    const st = io.stage(stage), im = io.stageArt(stage), yb = py(c, 0, BACK), s = scaleAt(c, BACK);
    const sky = g.createLinearGradient(0, yb - H, 0, yb);
    st.sky.forEach((v, i) => sky.addColorStop(i / (st.sky.length - 1), v));
    g.fillStyle = sky; g.fillRect(0, 0, W, H);
    if (im && im.complete && im.naturalWidth && yb > 0) {
      // 가장 넓은 구도에서도 화면을 덮는 크기
      const world = Math.max(W / (0.46 * U / (92 + BACK)) * 1.12 + 120, H * 1.0 / (0.46 * U / (92 + BACK)) * im.naturalWidth / im.naturalHeight);
      const w = world * s, h = w * im.naturalHeight / im.naturalWidth, x = px(c, 0, BACK) - w / 2;
      g.imageSmoothingEnabled = false;
      g.drawImage(im, x, yb - h, w, h + 1);
      if (soft && c.blur > 0.02) { g.globalAlpha = c.blur; g.imageSmoothingEnabled = true; g.drawImage(soft, x, yb - h, w, h + 1); g.globalAlpha = 1; }
    }
    // 마루: 널 사이의 줄이 지평선으로 모인다
    const near = -c.d + Math.min(16, 0.9 * c.cy * c.f * U / Math.max(1, H - yb)), y0 = Math.max(0, yb);
    g.fillStyle = st.floor; g.fillRect(0, y0, W, H - y0);
    const shade = g.createLinearGradient(0, y0, 0, H);
    shade.addColorStop(0, "rgba(8,4,8,0.5)"); shade.addColorStop(0.25, "rgba(8,4,8,0.12)"); shade.addColorStop(1, "rgba(8,4,8,0.34)");
    const P = 46, span = W / 2 / scaleAt(c, BACK) + 60, from = Math.floor((c.cx - span) / P), to = Math.ceil((c.cx + span) / P);
    for (let i = from; i <= to; i++) {
      const a = i * P, b = a + P, seed = Math.abs(i * 7919) % 97;
      if (seed % 3 === 0) {
        g.fillStyle = seed % 2 ? "rgba(255,255,255,0.045)" : "rgba(0,0,0,0.10)";
        g.beginPath(); g.moveTo(px(c, a, BACK), yb); g.lineTo(px(c, b, BACK), yb); g.lineTo(px(c, b, near), py(c, 0, near)); g.lineTo(px(c, a, near), py(c, 0, near)); g.fill();
      }
      g.fillStyle = st.plank;
      const wid = 1.8, far = Math.max(0.5, wid * s), nr = wid * scaleAt(c, near);
      g.beginPath(); g.moveTo(px(c, a, BACK) - far / 2, yb); g.lineTo(px(c, a, BACK) + far / 2, yb); g.lineTo(px(c, a, near) + nr / 2, py(c, 0, near)); g.lineTo(px(c, a, near) - nr / 2, py(c, 0, near)); g.fill();
      for (let z = -150 + seed * 2.1; z < BACK; z += 190) { // 널의 이음매와 못
        if (z <= near) continue;
        const k = scaleAt(c, z), y = py(c, 0, z), x = px(c, a, z);
        g.fillStyle = st.plank; g.fillRect(x, y, P * k, Math.max(1, 1.4 * k));
        if (k > 1.2) { g.fillStyle = "rgba(0,0,0,0.35)"; for (const q of [7, P - 9]) g.fillRect(px(c, a + q, z + 7), py(c, 0, z + 7), 1.9 * k, 1.1 * k); }
      }
    }
    g.fillStyle = shade; g.fillRect(0, y0, W, H - y0);
    g.fillStyle = st.accent; g.globalAlpha = 0.7; g.fillRect(0, y0, W, Math.max(1, 2.4 * s)); g.globalAlpha = 1;
  }

  // MVP 뒤의 빛: 파이터의 기술 색을 쓴다
  function drawLight(c, m) {
    const col = io.color(m.p), k = scaleAt(c, m.z), x = px(c, m.x, m.z), y = py(c, 78, m.z), r = 150 * k;
    const power = ease((t - T.pan) / 1.2);
    g.save(); g.globalCompositeOperation = "lighter"; g.globalAlpha = 0.34 * power;
    const q = g.createRadialGradient(x, y, r * 0.1, x, y, r);
    q.addColorStop(0, col); q.addColorStop(1, "rgba(0,0,0,0)");
    g.fillStyle = q; g.fillRect(x - r, y - r, r * 2, r * 2);
    const ray = ease((t - T.wide + 0.2) / 0.5);
    if (ray > 0) { // 낮은 구도에서 위로 퍼지는 빛줄기
      const by = py(c, 0, m.z + 40), len = H * 1.3;
      for (let i = 0; i < 7; i++) {
        const a = -Math.PI / 2 + (i - 3) * 0.27 + Math.sin(life * 0.35 + i * 1.7) * 0.05, w = 0.035 + (i % 3) * 0.014;
        const lg = g.createLinearGradient(x, by, x + Math.cos(a) * len * 0.7, by + Math.sin(a) * len * 0.7);
        lg.addColorStop(0, col); lg.addColorStop(1, "rgba(0,0,0,0)");
        g.globalAlpha = 0.17 * ray; g.fillStyle = lg;
        g.beginPath(); g.moveTo(x, by); g.lineTo(x + Math.cos(a - w) * len, by + Math.sin(a - w) * len); g.lineTo(x + Math.cos(a + w) * len, by + Math.sin(a + w) * len); g.fill();
      }
    }
    g.restore();
  }

  function drawPerson(c, m, i) {
    const p = m.p, k = scaleAt(c, m.z), x = px(c, m.x, m.z), y = py(c, 0, m.z), sz = 160 * k;
    if (x < -sz || x > W + sz) return;
    const since = t - (T.pull + 0.45) - m.delay, happy = p.won || (res.mode === "Wave" && res.record);
    const art = io.art(p, !happy ? (res.mode === "Wave" ? "rest" : "down") : since < 0 ? "ready" : since < 0.5 ? "strike" : "pose", life + i * 0.9, Math.max(0, since - 0.5));
    // 그림자
    g.fillStyle = "rgba(8,4,8,0.55)";
    g.beginPath(); g.ellipse(x, y + 2 * k, 46 * k, Math.max(2, 46 * k * c.cy / (c.d + m.z)), 0, 0, Math.PI * 2); g.fill();
    if (!art.img || !art.img.complete || !art.img.naturalWidth) return;
    const near = t < T.pull, hop = since >= 0 && since < 0.45 ? Math.sin(since / 0.45 * Math.PI) * 20 : 0;
    const breath = 1 + Math.sin(life * 2.6 + i) * 0.008, ds = sz * art.sw / 256;
    const flip = i === 0 && cast.length > 1 ? -1 : 1; // MVP는 팀 쪽을 본다
    g.save();
    g.translate(x, y - (hop + (near ? 0 : art.y || 0)) * k);
    if (art.rot && !near) { g.translate(0, -sz * 0.46); g.rotate(art.rot * flip); g.translate(0, sz * 0.46); }
    g.scale(flip, breath);
    g.imageSmoothingEnabled = false;
    const im = i ? shaded(art, p.won ? 0.16 : 0.5) : null;
    if (im) slices(im, 0, 0, art.sw, art.sh, ds, sz * 0.46, c.tilt); else slices(art.img, art.sx, art.sy, art.sw, art.sh, ds, sz * 0.46, c.tilt);
    g.restore();
  }
  // 뒤에 선 사람은 조금, 진 사람은 많이 어둡게 한다
  const darks = new Map();
  function shaded(art, dim) {
    const key = [art.img.src, art.sx, art.sy, dim].join();
    let d = darks.get(key);
    if (!d) {
      d = document.createElement("canvas"); d.width = art.sw; d.height = art.sh;
      const q = d.getContext("2d");
      q.drawImage(art.img, art.sx, art.sy, art.sw, art.sh, 0, 0, art.sw, art.sh);
      q.globalCompositeOperation = "source-atop"; q.globalAlpha = dim; q.fillStyle = "#0c0609"; q.fillRect(0, 0, art.sw, art.sh);
      if (darks.size > 24) darks.clear();
      darks.set(key, d);
    }
    return d;
  }
  // 낮은 구도: 그림을 가로줄로 나눠 위로 갈수록 좁게 그린다
  function slices(im, sx, sy, sw, sh, ds, foot, tilt) {
    const top = -foot - ds / 2;
    if (tilt < 0.02) { g.drawImage(im, sx, sy, sw, sh, -ds / 2, top, ds, ds); return; }
    const n = 64, hh = sh / n, dh = ds / n;
    for (let i = 0; i < n; i++) {
      const w = ds * (1 - tilt * (1 - (i + 0.5) / n)) * (1 + tilt * 0.35);
      g.drawImage(im, sx, sy + i * hh, sw, hh, -w / 2, top + i * dh, w, dh + 0.6);
    }
  }

  // 떠다니는 조각: 꽃잎, 눈, 불티, 색종이. 시간만으로 위치가 정해진다
  const FLAKES = { petal: [["#F5A8BC", "#FFD4DC"], -1, 7], snow: [["#DFF8FF", "#FFFFFF"], -1, 5], ember: [["#FFD978", "#FF8A38"], 1, 5], confetti: [["#F5C463", "#ECF4E4", "#C44E6C", "#78E4FF"], -1, 7], ghost: [["#B67CFF", "#FF56B4"], 1, 5], spark: [["#FFE9A0", "#F5C463"], 1, 4] };
  function drawFlakes(c, kind, front) {
    const [cols, dir, size] = FLAKES[kind] || FLAKES.spark, k0 = ease((t - 0.8) / 1.5);
    if (k0 <= 0) return;
    for (let i = 0; i < 46; i++) {
      if ((i % 3 === 0) !== front) continue;
      const h1 = (i * 0.618) % 1, h2 = (i * 0.755 + 0.13) % 1, h3 = (i * 0.317 + 0.5) % 1, u = (h1 + life * (0.09 + h2 * 0.10)) % 1;
      const z = front ? -40 + h3 * 20 : 20 + h3 * 260;
      if (z < -c.d + 24) continue;
      const x = c.cx + (h2 - 0.5) * W / scaleAt(c, z) * 1.2 + Math.sin(life * 1.3 + i) * 12, y = dir > 0 ? u * 260 : (1 - u) * 260, k = scaleAt(c, z), q = size * 0.3 * k;
      g.globalAlpha = k0 * Math.sin(u * Math.PI) * (front ? 0.75 : 0.9);
      g.fillStyle = cols[i % cols.length];
      const turn = kind === "petal" || kind === "confetti" ? 0.35 + 0.65 * Math.abs(Math.sin(life * 3 + i)) : 1;
      g.fillRect(Math.round(px(c, x, z)), Math.round(py(c, y, z)), Math.max(2, q), Math.max(2, q * turn));
    }
    g.globalAlpha = 1;
  }

  function draw() {
    const c = camera(), m = cast[0], kind = io.fx(m.p);
    g.setTransform(1, 0, 0, 1, 0, 0);
    const since = t - T.wide, quake = io.shake() && since > 0 && since < 0.3 && skippedAt < 0 ? (0.3 - since) * 40 : 0;
    if (quake) g.translate((Math.random() - 0.5) * quake, (Math.random() - 0.5) * quake);
    drawScene(c);
    drawFlakes(c, kind, false);
    drawLight(c, m);
    for (let i = cast.length - 1; i >= 0; i--) drawPerson(c, cast[i], i);
    drawFlakes(c, kind, true);
    g.setTransform(1, 0, 0, 1, 0, 0);
    // 빠르게 빠지는 순간의 집중선
    const rush = clamp((t - T.pull) / 0.15, 0, 1) * clamp((T.wide + 0.1 - t) / 0.3, 0, 1);
    if (rush > 0) {
      g.fillStyle = `rgba(255,244,220,${(0.3 * rush).toFixed(2)})`;
      const cx = px(c, m.x, 0), cy = H * 0.55, far = Math.hypot(W, H);
      for (let i = 0; i < 30; i++) {
        const a = i * 2.399 + Math.floor(life * 24) * 0.7, r = Math.min(W, H) * (0.5 + (i % 5) * 0.09), w = 0.008 + (i % 3) * 0.005;
        g.beginPath(); g.moveTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r); g.lineTo(cx + Math.cos(a - w) * far, cy + Math.sin(a - w) * far); g.lineTo(cx + Math.cos(a + w) * far, cy + Math.sin(a + w) * far); g.fill();
      }
    }
    const v = g.createRadialGradient(W / 2, H * 0.45, Math.min(W, H) * 0.35, W / 2, H * 0.5, Math.max(W, H) * 0.72);
    v.addColorStop(0, "rgba(10,5,8,0)"); v.addColorStop(1, "rgba(10,5,8,0.62)");
    g.fillStyle = v; g.fillRect(0, 0, W, H);
    // 결과 화면에서는 아래쪽을 눌러 카드가 잘 읽히게 한다
    const k = ease((t - T.result) / 0.5);
    if (k > 0) { const b = g.createLinearGradient(0, H * 0.5, 0, H); b.addColorStop(0, "rgba(14,7,10,0)"); b.addColorStop(1, "rgba(14,7,10,0.8)"); g.globalAlpha = k; g.fillStyle = b; g.fillRect(0, H * 0.5, W, H * 0.5); g.globalAlpha = 1; }
    // 처음에는 검은 화면에서, 포즈를 잡는 순간에는 짧은 번쩍임
    if (life < 0.35) { g.fillStyle = `rgba(0,0,0,${(1 - life / 0.35).toFixed(2)})`; g.fillRect(0, 0, W, H); }
    if (since > 0 && since < 0.16 && io.flash() && skippedAt < 0) { g.fillStyle = `rgba(255,248,232,${(0.5 * (1 - since / 0.16)).toFixed(2)})`; g.fillRect(0, 0, W, H); }
  }

  function frame(dt) { step(dt); if (on) draw(); }

  return {
    init(x) { io = x; }, play, stop, skip, leave, button, frame, TIME: T,
    isOpen: () => on, get time() { return t; }, set time(v) { t = v; }, label: k => L(k)
  };
})();
