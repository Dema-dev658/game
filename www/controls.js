// 2D ARCADE FIGHT — 조작 키 바꾸기 (키보드 1P/2P, 게임패드)
// 저장: save.controls = { p1: {동작: e.code}, p2: {...}, pad: {동작: 버튼 번호} }. 기본값과 다른 것만 담는다.
// 기기마다 키보드와 패드가 다르므로 계정에는 올리지 않는다 (account.js의 DEVICE_KEYS).
window.CONTROLS = (() => {
  const store = window.SAVE_STORE, save = store.get();
  const KEY_ACTS = ["left", "right", "jump", "light", "heavy", "ult", "guard", "dash"];
  const PAD_ACTS = KEY_ACTS.slice(2); // 이동은 스틱과 방향 패드로 고정
  const DEF = {
    p1: { left: "KeyA", right: "KeyD", jump: "Space", light: "KeyJ", heavy: "KeyK", ult: "KeyE", guard: "KeyF", dash: "ShiftLeft" },
    p2: { left: "ArrowLeft", right: "ArrowRight", jump: "ArrowUp", light: "Comma", heavy: "Period", ult: "Slash", guard: "ArrowDown", dash: "ShiftRight" },
    pad: { jump: 0, ult: 1, light: 2, heavy: 3, guard: 4, dash: 5 }
  };
  // 글자, 숫자, 기호, 방향키, 숫자 패드만 쓴다. Ctrl/Alt/Tab/F1~F12 등은 창이나 브라우저가 먼저 가져간다
  const KEY_OK = /^(Key[A-Z]|Digit\d|Numpad\w+|Arrow(Up|Down|Left|Right)|Shift(Left|Right)|Space|Enter|Backspace|Comma|Period|Slash|Semicolon|Quote|Bracket(Left|Right)|Backslash|IntlBackslash|Minus|Equal|Backquote|Insert|Delete|Home|End|PageUp|PageDown)$/;
  const PAD_BAD = [9, 14, 15, 16]; // Start = 일시정지, 좌우 = 이동, 홈 버튼
  const okFor = (slot, v) => (slot === "pad" ? Number.isInteger(v) && v >= 0 && v < 32 && !PAD_BAD.includes(v) : typeof v === "string" && KEY_OK.test(v));

  const T = (ko, en, ja, zh) => ({ ko, en, ja, zh });
  const UI = {
    row: T("조작 키", "Controls", "操作キー", "操作按键"), open: T("바꾸기", "Change", "変更", "更改"),
    title: T("조작 키 바꾸기", "Change Controls", "操作キーの変更", "更改操作按键"),
    p1: T("1P 키보드", "1P Keys", "1P キーボード", "1P 键盘"), p2: T("2P 키보드", "2P Keys", "2P キーボード", "2P 键盘"), pad: T("게임패드", "Gamepad", "ゲームパッド", "手柄"),
    left: T("왼쪽 이동", "Move left", "左へ移動", "向左移动"), right: T("오른쪽 이동", "Move right", "右へ移動", "向右移动"),
    jump: T("점프", "Jump", "ジャンプ", "跳跃"), light: T("평타", "Light", "弱攻撃", "轻击"), heavy: T("강공", "Heavy", "強攻撃", "重击"),
    ult: T("필살기", "Super", "必殺技", "必杀"), guard: T("가드", "Guard", "ガード", "防御"), dash: T("대시", "Dash", "ダッシュ", "冲刺"),
    move: T("이동", "move", "移動", "移动"), pause: T("일시정지", "pause", "ポーズ", "暂停"),
    hint: T("바꿀 동작을 고른 뒤 새 키를 누르세요. 잡기는 가드를 누른 채 평타입니다.", "Pick an action, then press a new key. To throw, hold Guard and press Light.", "変えたい動作を選び、新しいキーを押してください。投げはガードを押しながら弱攻撃です。", "选择动作后按下新的按键。投掷：按住防御再按轻击。"),
    hintP2: T("2P 키는 한 컴퓨터에서 둘이 할 때 씁니다.", "2P keys are for two players on one computer.", "2Pキーは1台のPCで2人で遊ぶ時に使います。", "2P 按键用于同一台电脑双人对战。"),
    padOn: T("패드 {0}개 연결됨. 이동은 스틱과 방향 패드, 일시정지는 Start입니다.", "{0} gamepad(s) connected. Move with the stick or D-pad; Start pauses.", "パッド{0}台接続中。移動はスティックか十字キー、Startでポーズ。", "已连接 {0} 个手柄。用摇杆或方向键移动，Start 暂停。"),
    padOff: T("패드를 연결하고 아무 버튼이나 누르면 인식됩니다.", "Connect a gamepad and press any button to detect it.", "パッドを接続し、どれかボタンを押すと認識されます。", "连接手柄并按任意键即可识别。"),
    wait: T("키 입력...", "Press key...", "キー入力...", "请按键..."), waitPad: T("버튼 입력...", "Press button...", "ボタン入力...", "请按键..."),
    waiting: T("새 키를 누르세요. Esc를 누르면 취소합니다.", "Press the new key. Esc cancels.", "新しいキーを押してください。Escで取り消し。", "请按下新按键，Esc 取消。"),
    set: T("바꿨습니다. {0}: {1}", "{0} is now {1}.", "{0}を{1}に変更しました。", "{0}已改为 {1}。"),
    swap: T("이미 쓰던 키라서 다음 동작과 맞바꿨습니다: {0}", "That key was in use, so it swapped with {0}.", "使用中のキーなので{0}と入れ替えました。", "该按键已被使用，已与{0}互换。"),
    bad: T("{0}: 쓸 수 없는 입력입니다. 다른 것을 눌러 주세요.", "{0} can't be used. Try another key.", "{0}は使えません。別のキーを押してください。", "{0} 无法使用，请换一个按键。"),
    reset: T("모두 기본값으로", "Reset All", "すべて初期設定に", "全部恢复默认"), done: T("모두 기본값으로 되돌렸습니다.", "All controls reset.", "すべて初期設定に戻しました。", "已全部恢复默认。"),
    lshift: T("왼쪽 Shift", "Left Shift", "左Shift", "左Shift"), rshift: T("오른쪽 Shift", "Right Shift", "右Shift", "右Shift"),
    button: T("버튼 {0}", "Button {0}", "ボタン {0}", "按键 {0}")
  };
  const lang = () => (window.I18N ? window.I18N.getLang() : "ko");
  const L = (k, ...a) => (UI[k][lang()] || UI[k].ko).replace(/\{(\d)\}/g, (_, i) => a[i]);

  // ---- 배치 -----------------------------------------------------------------
  let map = null;
  function load() {
    const own = save.controls || {}, dup = vals => new Set(vals).size !== vals.length;
    map = {};
    for (const slot of Object.keys(DEF)) {
      map[slot] = Object.assign({}, DEF[slot]);
      for (const act of Object.keys(DEF[slot])) if (own[slot] && okFor(slot, own[slot][act])) map[slot][act] = own[slot][act];
    }
    // 저장값이 망가져 한 키가 두 동작에 걸리면 기본값으로 되돌린다
    if (dup([...Object.values(map.p1), ...Object.values(map.p2)])) { map.p1 = Object.assign({}, DEF.p1); map.p2 = Object.assign({}, DEF.p2); }
    if (dup(Object.values(map.pad))) map.pad = Object.assign({}, DEF.pad);
  }
  load();
  function persist() {
    const out = {};
    for (const slot of Object.keys(DEF)) for (const act of Object.keys(DEF[slot])) {
      if (map[slot][act] !== DEF[slot][act]) (out[slot] = out[slot] || {})[act] = map[slot][act];
    }
    save.controls = out;
    store.save();
    refresh();
  }
  const find = (slot, v) => Object.keys(map[slot]).find(act => map[slot][act] === v) || null;
  // 혼자 할 때는 오른쪽 Shift도 1P 대시로 쓸 수 있다 (둘 다 기본 배치일 때)
  const bothShift = () => map.p1.dash === "ShiftLeft" && map.p2.dash === "ShiftRight";
  function action(slot, code, solo) {
    return find(slot, code) || (slot === "p1" && solo && code === "ShiftRight" && bothShift() ? "dash" : null);
  }
  // 다른 동작이 쓰던 키를 고르면 두 동작의 키를 맞바꾼다. 1P와 2P는 키보드를 함께 쓰므로 서로도 확인한다
  function bind(slot, act, v) {
    if (!okFor(slot, v)) return { ok: false };
    const old = map[slot][act];
    let swap = null;
    for (const s of slot === "pad" ? ["pad"] : ["p1", "p2"]) {
      const a = find(s, v);
      if (a && !(s === slot && a === act)) { swap = { slot: s, act: a }; map[s][a] = old; }
    }
    map[slot][act] = v;
    persist();
    return { ok: true, swap };
  }
  function reset() { save.controls = {}; load(); persist(); }

  // ---- 키 이름 --------------------------------------------------------------
  const SIGN = { ArrowLeft: "←", ArrowRight: "→", ArrowUp: "↑", ArrowDown: "↓", Comma: ",", Period: ".", Slash: "/", Semicolon: ";", Quote: "'", BracketLeft: "[", BracketRight: "]", Backslash: "\\", IntlBackslash: "\\", Minus: "-", Equal: "=", Backquote: "`", PageUp: "PgUp", PageDown: "PgDn", Insert: "Ins", Delete: "Del", Backspace: "Back" };
  const PADSIGN = { Add: "+", Subtract: "-", Multiply: "*", Divide: "/", Decimal: ".", Enter: "Ent" };
  function keyName(code) {
    if (code === "ShiftLeft") return L("lshift");
    if (code === "ShiftRight") return L("rshift");
    const num = /^Numpad(\w+)$/.exec(code);
    if (num) return `Num ${PADSIGN[num[1]] || num[1]}`;
    return SIGN[code] || code.replace(/^(Key|Digit)/, "");
  }
  // 안내 문구에 넣는 이름. 1P 대시는 양쪽 Shift가 모두 되면 그냥 Shift라고 쓴다
  const label = (act, slot = "p1") => (slot === "p1" && act === "dash" && bothShift() ? "Shift" : keyName(map[slot][act]));
  const short = act => ({ ShiftLeft: "Sh", ShiftRight: "Sh", Space: "Sp" }[map.p1[act]] || keyName(map.p1[act]).replace("Num ", "N"));
  // 문구 안의 {light}, {2dash} 자리에 지금 키를 넣는다
  const fill = str => str.replace(/\{(2?)(left|right|jump|light|heavy|ult|guard|dash)\}/g, (_, two, act) => label(act, two ? "p2" : "p1"));
  const PAD_XBOX = ["A", "B", "X", "Y", "LB", "RB", "LT", "RT", "View", "Menu", "L3", "R3", "↑", "↓"];
  const PAD_PS = ["✕", "○", "□", "△", "L1", "R1", "L2", "R2", "Create", "Options", "L3", "R3", "↑", "↓"];
  const pads = () => (navigator.getGamepads ? [...navigator.getGamepads()].filter(Boolean) : []);
  function padName(i) {
    const gp = pads()[0], names = gp && /054c|dualsense|dualshock|playstation/i.test(gp.id) ? PAD_PS : PAD_XBOX;
    return (!gp || gp.mapping === "standard") && names[i] ? names[i] : L("button", i);
  }
  function help() {
    const line = (tag, s) => `${tag}  ${keyName(map[s].left)} ${keyName(map[s].right)} ${L("move")} · ` + PAD_ACTS.map(a => `${keyName(map[s][a])} ${L(a)}`).join(" · ");
    return `${line("1P", "p1")}\n${line("2P", "p2")}\n${used("KeyP") ? "" : "P / "}Esc ${L("pause")}`;
  }
  const used = code => !!(find("p1", code) || find("p2", code));

  // ---- 화면 -----------------------------------------------------------------
  const hooks = [];
  let release = () => {}, tab = "p1", waiting = null, padPrev = [], padShown = "", el = null;
  function make(tag, cls, parent, text) {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text !== undefined) e.textContent = text;
    if (parent) parent.appendChild(e);
    return e;
  }
  function button(cls, parent, fn) {
    const b = make("button", cls, parent);
    b.type = "button";
    b.onclick = () => { b.blur(); window.AUDIO.sfx("Click"); fn(); };
    return b;
  }
  function build() {
    el = {};
    const row = make("div", "set-row"); row.id = "set-controls-row";
    document.getElementById("set-ai-diff").closest(".set-row").before(row);
    el.row = make("span", "", row);
    el.open = button("px-btn", row, open); el.open.id = "set-controls";
    el.overlay = make("div", "", document.getElementById("game-wrap")); el.overlay.id = "controls-overlay";
    const modal = make("div", "px-win", el.overlay);
    const head = make("div", "px-titlebar", modal);
    el.title = make("span", "", head);
    button("px-close", head, close).textContent = "X";
    const body = make("div", "kc-body", modal);
    const tabs = make("div", "kc-tabs", body);
    el.tabs = {};
    for (const s of Object.keys(DEF)) { el.tabs[s] = button("px-btn", tabs, () => { tab = s; waiting = null; render(); }); el.tabs[s].dataset.slot = s; }
    el.list = make("div", "kc-list", body);
    el.msg = make("div", "kc-msg", body); el.msg.setAttribute("role", "status");
    const foot = make("div", "kc-foot", body);
    el.reset = button("px-btn", foot, () => { waiting = null; reset(); render(L("done")); }); el.reset.id = "controls-reset";
    button("px-btn active", foot, close).textContent = "OK";
  }
  const isOpen = () => !!el && el.overlay.classList.contains("open");
  function idleText() {
    if (tab !== "pad") return `${L("hint")}${tab === "p2" ? ` ${L("hintP2")}` : ""}`;
    return pads().length ? L("padOn", pads().length) : L("padOff");
  }
  function render(text, bad) {
    el.title.textContent = L("title"); el.reset.textContent = L("reset");
    for (const s of Object.keys(DEF)) { el.tabs[s].textContent = L(s); el.tabs[s].classList.toggle("active", s === tab); }
    el.list.replaceChildren();
    for (const act of tab === "pad" ? PAD_ACTS : KEY_ACTS) {
      const b = button(`kc-item${waiting === act ? " wait" : ""}`, el.list, () => { waiting = waiting === act ? null : act; render(); });
      b.dataset.act = act;
      make("span", "", b, L(act));
      make("kbd", map[tab][act] !== DEF[tab][act] ? "mine" : "", b, waiting === act ? L(tab === "pad" ? "waitPad" : "wait") : (tab === "pad" ? padName(map.pad[act]) : keyName(map[tab][act])));
    }
    el.msg.textContent = text || (waiting && tab !== "pad" ? L("waiting") : idleText());
    el.msg.classList.toggle("bad", !!bad);
  }
  function take(v) {
    const act = waiting, name = tab === "pad" ? padName(v) : (okFor(tab, v) ? keyName(v) : v || "?");
    const r = bind(tab, act, v);
    if (!r.ok) { window.AUDIO.sfx("Denied"); render(L("bad", name), true); return; }
    waiting = null;
    window.AUDIO.sfx("Coin");
    const other = r.swap && `${r.swap.slot === tab ? "" : `${r.swap.slot === "p1" ? "1P" : "2P"} `}${L(r.swap.act)}`;
    render(L("set", L(act), name) + (other ? ` ${L("swap", other)}` : ""));
  }
  function pollPads() {
    if (!isOpen()) return;
    const now = pads().map(p => p.buttons.map(b => b.pressed)), seen = pads().map(p => p.id).join("|");
    if (tab === "pad" && !waiting && seen !== padShown) render();
    padShown = seen;
    // 패드가 막 잡힌 순간의 버튼은 이전 상태를 모르므로 다음에 누를 때부터 받는다
    if (tab === "pad" && waiting) now.some((btns, p) => padPrev[p] && btns.some((v, i) => { if (v && !padPrev[p][i]) { take(i); return true; } return false; }));
    padPrev = now;
    requestAnimationFrame(pollPads);
  }
  function open() {
    if (isOpen()) return;
    release();
    waiting = null; padPrev = [];
    padShown = pads().map(p => p.id).join("|");
    el.overlay.classList.add("open");
    render();
    requestAnimationFrame(pollPads);
  }
  function close() { waiting = null; el.overlay.classList.remove("open"); }

  // 언어나 키가 바뀌면 조작 안내를 다시 쓴다 (i18n.js의 applyDOM도 부른다)
  function relabel() {
    if (!el) return;
    el.row.textContent = L("row"); el.open.textContent = L("open");
    for (const [id, act] of [["btn-left", "left"], ["btn-right", "right"], ["btn-j", "light"], ["btn-k", "heavy"], ["btn-e", "ult"], ["btn-f", "guard"], ["btn-sh", "dash"], ["btn-sp", "jump"]]) {
      const k = document.querySelector(`#${id} kbd`);
      if (k) k.textContent = short(act);
    }
    document.getElementById("pause-keys").textContent = help();
    if (isOpen()) render();
  }
  function refresh() { relabel(); for (const cb of hooks) cb(); }

  if (typeof document !== "undefined" && document.getElementById("set-ai-diff")) {
    build();
    // 창이 열려 있는 동안 키 입력이 뒤의 게임으로 넘어가지 않게 한다. 키를 떼는 신호는 그대로 보낸다
    window.addEventListener("keydown", e => {
      if (!isOpen()) return;
      e.stopImmediatePropagation();
      if (waiting && tab !== "pad") {
        e.preventDefault();
        if (e.repeat) return;
        if (e.code === "Escape") { waiting = null; render(); } else take(e.code);
      } else if (e.code === "Escape") { if (waiting) { waiting = null; render(); } else close(); }
    }, true);
  }

  return {
    DEF, UI, action, bind, reset, used, label, fill, help, relabel, open, close, isOpen,
    init: o => { release = o.release; }, onChange: cb => hooks.push(cb),
    code: (slot, act) => map[slot][act], pad: () => map.pad,
    is: (code, act) => map.p1[act] === code
  };
})();
