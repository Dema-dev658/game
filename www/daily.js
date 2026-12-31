// 2D ARCADE FIGHT — 일일 미션과 출석 보상
// 진행은 save.daily 한 곳에 담기고 계정 저장(account.js)에 그대로 실려 다른 기기로 이어진다.
//   { day: "2026-12-31", prog: { 미션id: 횟수 }, claimed: { 미션id: 받은 코인 }, log: { 날짜: 그날의 claimed }, att: { n: 누적 출석, days: { 날짜: 받은 코인 } } }
// engine.js 는 hit / parry / ko / win / wave 와 render 만 부른다.
window.DAILY = (() => {
  const store = window.SAVE_STORE, save = store.get();
  const I18N = window.I18N, AUDIO = window.AUDIO;

  // 상점 가격(300~1500 C)과 승리 보상 50 C 에 맞춘 값: 미션을 다 하면 하루 300 C, 출석은 7일에 780 C
  const COIN = { easy: 40, mid: 60, hard: 100, all: 100 };
  const ATTEND = [50, 60, 70, 80, 100, 120, 300];
  const KEEP_DAYS = 40; // 받은 날짜 기록을 남겨 두는 개수. 오래 오프라인이던 기기와 합칠 때 쓴다
  // 매일 난이도별로 하나씩 나온다. 상대가 있어야만 할 수 있는 미션은 넣지 않는다
  const POOL = {
    easy: [
      { id: "hit", goal: 50, ko: "공격 50번 맞히기", en: "Land 50 hits", ja: "攻撃を50回当てる", zh: "命中50次攻击" },
      { id: "parry", goal: 2, ko: "패링 2번 성공하기", en: "Land 2 parries", ja: "パリィを2回成功させる", zh: "成功弹反2次" },
      { id: "crit", goal: 12, ko: "크리티컬 12번 터뜨리기", en: "Land 12 critical hits", ja: "クリティカルを12回出す", zh: "打出12次暴击" },
      { id: "combo", goal: 2, ko: "10 HIT 콤보 2번 만들기", en: "Reach a 10-hit combo 2 times", ja: "10 HITコンボを2回決める", zh: "完成2次10 HIT连击" }
    ],
    mid: [
      { id: "win", goal: 2, ko: "대전이나 스토리에서 2번 이기기", en: "Win 2 versus or story fights", ja: "対戦かストーリーで2回勝つ", zh: "在对战或剧情中获胜2次" },
      { id: "wave", goal: 4, ko: "웨이브 4번 넘기기", en: "Clear 4 waves", ja: "ウェーブを4回突破する", zh: "通过4波敌人" },
      { id: "ko", goal: 12, ko: "적 12명 쓰러뜨리기", en: "Knock out 12 foes", ja: "敵を12体倒す", zh: "击倒12名敌人" },
      { id: "ultko", goal: 4, ko: "필살기로 적 4명 쓰러뜨리기", en: "Knock out 4 foes with your super", ja: "必殺技で敵を4体倒す", zh: "用必杀技击倒4名敌人" }
    ],
    hard: [
      { id: "ultwin", goal: 3, ko: "필살기로 끝내서 3번 이기기", en: "Win 3 fights with a super finish", ja: "必殺技でとどめを刺して3回勝つ", zh: "用必杀技终结并获胜3次" },
      { id: "boss", goal: 2, ko: "보스 2번 쓰러뜨리기", en: "Defeat 2 bosses", ja: "ボスを2回倒す", zh: "击败2次首领" },
      { id: "winhard", goal: 4, ko: "대전이나 스토리에서 4번 이기기", en: "Win 4 versus or story fights", ja: "対戦かストーリーで4回勝つ", zh: "在对战或剧情中获胜4次" }
    ]
  };
  const TEXT = {
    ko: { title: "일일 미션", chip: "미션", attend: "출석 보상", today: "오늘 출석", day: "{0}일째", claim: "받기 +{0} C", done: "완료", got: "받음", all: "오늘 미션 모두 끝내기", reset: "새 미션까지 {0}시간 {1}분", clear: "미션 완료!", note: "하루를 빠져도 출석은 이어집니다.", open: "모두 보기", tomorrow: "내일 +{0} C" },
    en: { title: "Daily missions", chip: "Missions", attend: "Daily reward", today: "Check in", day: "Day {0}", claim: "Get +{0} C", done: "Done", got: "Claimed", all: "Finish all of today's missions", reset: "New missions in {0}h {1}m", clear: "Mission complete!", note: "Missing a day won't reset your progress.", open: "See all", tomorrow: "Tomorrow +{0} C" },
    ja: { title: "デイリーミッション", chip: "ミッション", attend: "出席報酬", today: "今日の出席", day: "{0}日目", claim: "受取 +{0} C", done: "達成", got: "受取済", all: "今日のミッションをすべて達成", reset: "次のミッションまで {0}時間{1}分", clear: "ミッション達成!", note: "1日休んでも出席は途切れません。", open: "すべて見る", tomorrow: "明日 +{0} C" },
    zh: { title: "每日任务", chip: "任务", attend: "签到奖励", today: "今日签到", day: "第{0}天", claim: "领取 +{0} C", done: "完成", got: "已领取", all: "完成今天的所有任务", reset: "{0}小时{1}分后刷新任务", clear: "任务完成！", note: "漏签一天也不会重置进度。", open: "查看全部", tomorrow: "明天 +{0} C" }
  };
  const lang = () => (I18N ? I18N.getLang() : "ko");
  const L = (k, ...a) => (TEXT[lang()] || TEXT.ko)[k].replace(/\{(\d)\}/g, (_, i) => a[i]);
  const nameOf = m => m[lang()] || m.ko;

  // ---- 날짜와 상태 ----------------------------------------------------------
  const pad = n => String(n).padStart(2, "0");
  function today() { const d = new Date(); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; }
  const dayNum = day => Math.round(Date.parse(`${day}T00:00:00Z`) / 864e5);
  function missionsFor(day) {
    const n = dayNum(day);
    const pick = (tier, i) => Object.assign({ coin: COIN[tier] }, POOL[tier][i % POOL[tier].length]);
    // 세 미션이 매일 같은 짝으로 묶이지 않도록 서로 다른 속도로 돈다
    return [pick("easy", n), pick("mid", n + Math.floor(n / 4)), pick("hard", n)];
  }
  function normal(d) {
    d = d || {};
    const att = d.att || {};
    return { day: d.day || "", prog: d.prog || {}, claimed: d.claimed || {}, log: d.log || {}, att: { n: att.n || 0, days: att.days || {} } };
  }
  // 날짜가 바뀌었으면 미션을 새로 연다. 시간대 이동으로 하루 앞선 기록은 그대로 두고, 그보다 먼 미래 날짜는 시계 오류로 본다
  function state() {
    const d = normal(save.daily), now = today();
    const ahead = d.day ? dayNum(d.day) - dayNum(now) : -1;
    if (ahead < 0 || ahead > 1) { d.day = now; d.prog = {}; d.claimed = {}; }
    save.daily = d;
    return d;
  }
  const missions = () => missionsFor(state().day);
  const count = (d, m) => Math.min(m.goal, d.prog[m.id] || 0);
  const attended = d => d.att.days[today()] !== undefined;

  // ---- 두 기기의 진행 합치기 (account.js 의 mergeProgress 가 부른다) --------
  // 횟수는 각자 한 만큼 더한다. 같은 보상을 두 기기에서 따로 받았으면 한 번만 인정하고, 뺄 코인을 dup 으로 돌려준다
  function merge(cloudRaw, localRaw, baseRaw) {
    const c = normal(cloudRaw), l = normal(localRaw), b = normal(baseRaw);
    let dup = 0;
    const union = (cm, lm, bm) => {
      for (const k of Object.keys(lm)) if (cm[k] !== undefined && bm[k] === undefined) dup += Math.min(cm[k], lm[k]);
      return Object.assign({}, lm, cm);
    };
    const out = { day: c.day > l.day ? c.day : l.day };
    if (c.day === l.day) {
      const bp = b.day === c.day ? b : normal();
      out.prog = {};
      for (const k of new Set([...Object.keys(c.prog), ...Object.keys(l.prog)])) {
        out.prog[k] = Math.max(c.prog[k] || 0, l.prog[k] || 0, (c.prog[k] || 0) + (l.prog[k] || 0) - (bp.prog[k] || 0));
      }
      out.claimed = union(c.claimed, l.claimed, bp.claimed);
    } else {
      const newer = c.day > l.day ? c : l;
      out.prog = newer.prog; out.claimed = newer.claimed;
    }
    const fresh = Object.keys(l.att.days).filter(k => c.att.days[k] === undefined && b.att.days[k] === undefined).length;
    out.att = { n: c.att.n + fresh, days: trim(union(c.att.days, l.att.days, b.att.days)) };
    const cl = missionLog(c), ll = missionLog(l);
    out.log = {};
    for (const day of new Set([...Object.keys(cl), ...Object.keys(ll)])) out.log[day] = Object.assign({}, ll[day], cl[day]);
    out.log = trim(out.log);
    return { daily: out, dup };
  }
  // 날짜별로 받은 미션 코인. log 가 없던 옛 저장은 그날의 claimed 로 채운다
  function missionLog(d) {
    const log = Object.assign({}, d.log);
    if (d.day && Object.keys(d.claimed).length) log[d.day] = Object.assign({}, log[d.day], d.claimed);
    return log;
  }
  // other 에는 받은 기록이 있지만 mine 에는 없는 보상의 코인 합계.
  // 백업을 되돌려도 받은 기록은 남으므로, 그 몫의 코인도 남겨야 손해도 중복도 없다
  function owed(mineRaw, otherRaw) {
    const m = normal(mineRaw), o = normal(otherRaw), ml = missionLog(m), ol = missionLog(o);
    let sum = 0;
    const add = (have, got) => { for (const k of Object.keys(got)) if (!have || have[k] === undefined) sum += got[k]; };
    add(m.att.days, o.att.days);
    for (const day of Object.keys(ol)) add(ml[day], ol[day]);
    return sum;
  }
  function trim(days) {
    const out = {};
    for (const k of Object.keys(days).sort().slice(-KEEP_DAYS)) out[k] = days[k];
    return out;
  }

  // ---- 진행 기록 -------------------------------------------------------------
  let saveTimer = null;
  function saveSoon() { if (!saveTimer) saveTimer = setTimeout(() => { saveTimer = null; store.save(); }, 1000); }
  function track(id, n = 1) {
    const d = state(), m = missionsFor(d.day).find(x => x.id === id);
    if (!m || count(d, m) >= m.goal) return;
    d.prog[id] = Math.min(m.goal, (d.prog[id] || 0) + n);
    saveSoon();
    if (d.prog[id] >= m.goal) toast(nameOf(m));
  }
  let ultKoAt = -1e9;
  function hit(isCrit, combo) {
    track("hit");
    if (isCrit) track("crit");
    if (combo === 10) track("combo");
  }
  function ko(mine, kind, isBoss) {
    ultKoAt = mine && kind === "ult" ? performance.now() : -1e9;
    if (!mine) return;
    track("ko");
    if (kind === "ult") track("ultko");
    if (isBoss) track("boss");
  }
  function win() {
    track("win"); track("winhard");
    if (performance.now() - ultKoAt < 2500) track("ultwin");
    ultKoAt = -1e9;
  }

  // ---- 보상 받기 -------------------------------------------------------------
  function pay(coins) { window.GAME_UI.earn(coins); render(); }
  function claimAttend() {
    const d = state();
    if (attended(d)) return;
    const coins = ATTEND[d.att.n % 7];
    d.att.days[today()] = coins; d.att.days = trim(d.att.days); d.att.n += 1;
    pay(coins);
  }
  const allClaimed = d => missionsFor(d.day).every(m => d.claimed[m.id] !== undefined);
  function claim(id) {
    const d = state();
    if (d.claimed[id] !== undefined) return;
    const m = missionsFor(d.day).find(x => x.id === id);
    if (id === "all" ? !allClaimed(d) : !m || count(d, m) < m.goal) return;
    d.claimed[id] = id === "all" ? COIN.all : m.coin;
    d.log = trim(missionLog(d));
    pay(d.claimed[id]);
  }
  function waiting(d) {
    return (attended(d) ? 0 : 1) + missionsFor(d.day).filter(m => count(d, m) >= m.goal && d.claimed[m.id] === undefined).length +
      (allClaimed(d) && d.claimed.all === undefined ? 1 : 0);
  }

  // ---- 화면 ------------------------------------------------------------------
  function el(tag, cls, text, ...kids) {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text) n.textContent = text;
    n.append(...kids);
    return n;
  }
  function button(cls, text, fn) {
    const b = el("button", cls, text);
    b.onclick = () => { if (AUDIO) AUDIO.sfx("Click"); fn(); };
    return b;
  }
  let card, chip, overlay, toastEl, toastTimer = null, toasts = [];

  function missionRow(d, m) {
    const n = count(d, m), got = d.claimed[m.id] !== undefined, full = n >= m.goal;
    const bar = el("i", "dm-bar"), fill = el("u");
    fill.style.width = `${(n / m.goal) * 100}%`;
    bar.append(fill);
    const end = got ? el("span", "dm-got", L("got")) : full ? button("px-btn active dm-claim", L("claim", m.coin), () => claim(m.id)) : el("span", "dm-coin", `+${m.coin} C`);
    return el("div", `dm-row${got ? " got" : ""}`, "", el("div", "dm-main", "", el("div", "dm-name", nameOf(m)), el("div", "dm-prog", "", bar, el("span", "", `${n}/${m.goal}`))), end);
  }
  function renderCard(d) {
    const left = waiting(d);
    card.replaceChildren(el("div", "px-titlebar", "", el("span", "", L("title")), button("dm-more", L("open"), open)));
    const list = el("div", "dm-body");
    if (!attended(d)) list.append(button("px-btn active dm-attend", `${L("today")} · ${L("claim", ATTEND[d.att.n % 7])}`, claimAttend));
    list.append(...missionsFor(d.day).map(m => missionRow(d, m)));
    if (allClaimed(d) && d.claimed.all === undefined) list.append(button("px-btn active dm-attend", `${L("all")} · +${COIN.all} C`, () => claim("all")));
    card.append(list);
    chip.replaceChildren(el("span", "dm-chip-lbl", L("chip")));
    if (left) chip.append(el("b", "dm-badge", String(left)));
    chip.classList.toggle("ready", left > 0);
  }
  function renderModal(d) {
    const done = attended(d), filled = done ? (d.att.n - 1) % 7 + 1 : d.att.n % 7;
    const cells = el("div", "da-grid");
    ATTEND.forEach((coins, i) => {
      const cls = i < filled ? " got" : (i === filled && !done ? " now" : "");
      cells.append(el("div", `da-cell${cls}${i === 6 ? " big" : ""}`, "", el("span", "", L("day", i + 1)), el("b", "", i < filled ? L("got") : `+${coins} C`)));
    });
    const mins = Math.max(0, Math.ceil((new Date().setHours(24, 0, 0, 0) - Date.now()) / 60000));
    const allGot = d.claimed.all !== undefined;
    const bonus = el("div", `dm-row dm-all${allGot ? " got" : ""}`, "", el("div", "dm-main", "", el("div", "dm-name", L("all"))),
      allGot ? el("span", "dm-got", L("got")) : allClaimed(d) ? button("px-btn active dm-claim", L("claim", COIN.all), () => claim("all")) : el("span", "dm-coin", `+${COIN.all} C`));
    overlay.querySelector(".dd-body").replaceChildren(
      el("div", "dd-head", "", el("b", "", L("attend")), el("span", "", L("note"))), cells,
      done ? el("div", "da-next", L("tomorrow", ATTEND[d.att.n % 7])) : button("px-btn active dm-attend", `${L("today")} · ${L("claim", ATTEND[d.att.n % 7])}`, claimAttend),
      el("div", "dd-head", "", el("b", "", L("title")), el("span", "", L("reset", Math.floor(mins / 60), mins % 60))),
      ...missionsFor(d.day).map(m => missionRow(d, m)), bonus);
    overlay.querySelector(".dd-title").textContent = `${L("attend")} · ${L("title")}`;
  }
  const isOpen = () => overlay.classList.contains("open");
  function render() {
    if (!card) return;
    const d = state();
    renderCard(d);
    if (isOpen()) renderModal(d);
  }
  function open() {
    document.getElementById("play-panel").classList.remove("open");
    overlay.classList.add("open");
    render();
  }
  function close() { overlay.classList.remove("open"); }
  // 싸우는 중에 끝낸 미션을 하나씩 짧게 알린다
  function toast(text) {
    toasts.push(text);
    if (!toastTimer) nextToast();
  }
  function nextToast() {
    const text = toasts.shift();
    toastTimer = null;
    toastEl.classList.toggle("open", !!text);
    if (!text) return;
    toastEl.replaceChildren(el("b", "", L("clear")), el("span", "", text));
    toastTimer = setTimeout(nextToast, 2600);
  }

  function build() {
    const lobby = document.getElementById("lobby-ui"), wrap = document.getElementById("game-wrap");
    card = el("div", "px-win"); card.id = "daily-card";
    chip = button("px-btn", "", open); chip.id = "daily-chip";
    lobby.append(card, chip);
    overlay = el("div"); overlay.id = "daily-overlay";
    overlay.append(el("div", "px-win dd-modal", "", el("div", "px-titlebar", "", el("span", "dd-title"), button("px-close", "X", close)), el("div", "dd-body")));
    overlay.onclick = e => { if (e.target === overlay) close(); };
    toastEl = el("div"); toastEl.id = "daily-toast";
    wrap.append(overlay, toastEl);
    // 창이 열려 있는 동안 키 입력이 뒤의 게임으로 넘어가지 않게 한다
    window.addEventListener("keydown", e => {
      if (!isOpen()) return;
      e.stopImmediatePropagation();
      if (e.code === "Escape") close();
    }, true);
    if (I18N) for (const k of ["setLang", "nextLang"]) {
      const orig = I18N[k];
      I18N[k] = (...a) => { const r = orig(...a); render(); return r; };
    }
    setInterval(() => { if (lobby.style.display !== "none") render(); }, 30000); // 자정에 새 미션으로 바뀐다
    document.addEventListener("visibilitychange", () => { if (document.hidden && saveTimer) { clearTimeout(saveTimer); saveTimer = null; store.save(); } });
    render();
  }
  if (typeof document !== "undefined" && document.getElementById("lobby-ui")) build();

  return { hit, ko, win, parry: () => track("parry"), wave: () => track("wave"), render, close, merge, owed, missionsFor, POOL, COIN, ATTEND };
})();
