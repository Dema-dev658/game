// 2D ARCADE FIGHT — Ranking badge, leaderboard and match notices
(() => {
  const R = window.RANKING, ACC = window.ACCOUNT, I18N = window.I18N, AUDIO = window.AUDIO;
  if (!R || !R.enabled) return;

  const TEXT = {
    ko: {
      tiers: ["브론즈", "실버", "골드", "플래티넘", "다이아몬드", "챔피언"],
      title: "온라인 랭킹", rank: "랭킹", none: "배치 전", loading: "순위를 불러오는 중...", empty: "아직 랭킹전을 한 사람이 없습니다. 첫 번째 주인공이 되어 보세요!",
      no: "{0}위", record: "{0}승 {1}패", next: "{0}까지 {1}점", top: "최고 티어입니다", play: "랭킹전 하기",
      rule: "플레이의 1:1 대전에서 로그인한 사람과 만나면 랭킹전입니다. 중간에 나가면 패배이고, 같은 상대와는 하루 5판까지 점수가 걸립니다.",
      login: "로그인하면 점수와 순위가 기록됩니다.", down: "지금은 순위를 불러올 수 없습니다. 잠시 후 다시 해 주세요.",
      on: "랭킹전! {0} {1} vs {2} {3}", guest: "로그인하지 않아 점수 없이 진행합니다", foe: "상대가 로그인하지 않아 점수 없이 진행합니다", off: "서버에 연결할 수 없어 점수 없이 진행합니다",
      pending: "앞 대전의 결과를 확인하는 중이라 점수 없이 진행합니다", limit: "이 상대와는 오늘 5판을 모두 해서 점수 없이 진행합니다",
      checking: "랭킹전 결과를 확인하는 중...", win: "랭킹 점수 +{0}  ({1} {2})", lose: "랭킹 점수 -{0}  ({1} {2})", void: "두 사람의 결과가 달라 점수가 바뀌지 않았습니다", up: "승급! {0}", downTier: "강등: {0}"
    },
    en: {
      tiers: ["Bronze", "Silver", "Gold", "Platinum", "Diamond", "Champion"],
      title: "Online Ranking", rank: "Ranking", none: "Unranked", loading: "Loading the ranking...", empty: "Nobody has played a ranked match yet. Be the first!",
      no: "#{0}", record: "{0}W {1}L", next: "{1} points to {0}", top: "You are in the top tier", play: "Play ranked",
      rule: "A 1:1 match from Play is ranked when both players are logged in. Leaving early counts as a loss, and only 5 matches a day against the same player count.",
      login: "Log in to record your points and rank.", down: "The ranking can't be loaded right now. Try again later.",
      on: "Ranked! {0} {1} vs {2} {3}", guest: "Not logged in, so no points this match", foe: "Your opponent isn't logged in, so no points this match", off: "Can't reach the server, so no points this match",
      pending: "Your last result is still being checked, so no points this match", limit: "You've played 5 matches with this player today, so no points this match",
      checking: "Checking the ranked result...", win: "Rank points +{0}  ({1} {2})", lose: "Rank points -{0}  ({1} {2})", void: "The two results didn't match, so points stay the same", up: "Promoted! {0}", downTier: "Demoted: {0}"
    },
    ja: {
      tiers: ["ブロンズ", "シルバー", "ゴールド", "プラチナ", "ダイヤモンド", "チャンピオン"],
      title: "オンラインランキング", rank: "ランキング", none: "未参加", loading: "ランキングを読み込み中...", empty: "まだランク戦をした人がいません。最初の一人になりましょう!",
      no: "{0}位", record: "{0}勝 {1}敗", next: "{0}まで {1}点", top: "最高ティアです", play: "ランク戦をする",
      rule: "プレイの1:1対戦で、ログインした人同士が出会うとランク戦です。途中で抜けると敗北、同じ相手とは1日5戦までポイントが動きます。",
      login: "ログインするとポイントと順位が記録されます。", down: "今はランキングを読み込めません。しばらくしてからお試しください。",
      on: "ランク戦! {0} {1} vs {2} {3}", guest: "ログインしていないため、ポイントなしで進めます", foe: "相手がログインしていないため、ポイントなしで進めます", off: "サーバーに接続できないため、ポイントなしで進めます",
      pending: "前の対戦結果を確認中のため、ポイントなしで進めます", limit: "この相手とは今日5戦したため、ポイントなしで進めます",
      checking: "ランク戦の結果を確認中...", win: "ランクポイント +{0}  ({1} {2})", lose: "ランクポイント -{0}  ({1} {2})", void: "二人の結果が違うため、ポイントは変わりません", up: "昇格! {0}", downTier: "降格: {0}"
    },
    zh: {
      tiers: ["青铜", "白银", "黄金", "铂金", "钻石", "冠军"],
      title: "在线排行榜", rank: "排行榜", none: "未定级", loading: "正在加载排行榜...", empty: "还没有人打过排位赛，来当第一人吧！",
      no: "第{0}名", record: "{0}胜 {1}负", next: "距{0}还差{1}分", top: "已是最高段位", play: "开始排位赛",
      rule: "在“开始游戏”的1:1对战中，双方都已登录即为排位赛。中途退出算输，与同一对手每天最多5局计分。",
      login: "登录后会记录积分和排名。", down: "目前无法加载排行榜，请稍后再试。",
      on: "排位赛！{0} {1} vs {2} {3}", guest: "未登录，本局不计分", foe: "对手未登录，本局不计分", off: "无法连接服务器，本局不计分",
      pending: "上一局结果仍在确认，本局不计分", limit: "今天与该对手已打满5局，本局不计分",
      checking: "正在确认排位赛结果...", win: "排位积分 +{0}  （{1} {2}）", lose: "排位积分 -{0}  （{1} {2}）", void: "双方结果不一致，积分不变", up: "晋级！{0}", downTier: "降级：{0}"
    }
  };
  const dict = () => TEXT[I18N ? I18N.getLang() : "ko"] || TEXT.ko;
  const L = (k, ...a) => dict()[k].replace(/\{(\d)\}/g, (_, i) => a[i]);
  R.tierName = i => dict().tiers[i];
  const tierName = r => dict().tiers[R.tierIndex(r)];

  function el(tag, props, ...kids) {
    const n = Object.assign(document.createElement(tag), props || {});
    n.append(...kids);
    return n;
  }
  // 티어 휘장: 티어가 오를수록 별이 하나씩 늘어난다
  function emblem(rating) {
    const i = R.tierIndex(rating);
    const n = el("span", { className: "rk-emblem" }, ...Array.from({ length: i }, () => el("i")));
    n.style.setProperty("--tier", R.TIERS[i].color);
    return n;
  }
  const wrap = document.getElementById("game-wrap");

  // ---- Lobby badge ----
  const badge = el("button", { id: "rank-badge", type: "button", onclick: () => { AUDIO.sfx("Click"); open(); } });
  (document.getElementById("me-row") || document.getElementById("lobby-ui")).append(badge);
  function drawBadge() {
    const r = R.getLocal(), played = r && r.wins + r.losses > 0;
    badge.replaceChildren(emblem(played ? r.rating : 0), el("span", { textContent: played ? `${tierName(r.rating)} ${r.rating}` : L("rank") }));
    badge.title = L("title");
  }

  // ---- Leaderboard ----
  const title = el("span"), body = el("div", { id: "rk-body" });
  const overlay = el("div", { id: "rank-overlay", onclick: e => { if (e.target === overlay) close(); } },
    el("div", { id: "rank-modal", className: "px-win" },
      el("div", { className: "px-titlebar" }, title, el("button", { type: "button", className: "px-close", id: "rank-close", textContent: "X", onclick: () => { AUDIO.sfx("Click"); close(); } })),
      body));
  wrap.append(overlay);
  const isOpen = () => overlay.classList.contains("open");
  function close() { overlay.classList.remove("open"); }
  window.addEventListener("keydown", e => {
    if (!isOpen()) return;
    e.stopImmediatePropagation();
    if (e.key === "Escape") close();
  }, true);

  function myCard(b) {
    const r = b.me;
    if (!r || r.wins + r.losses === 0) return el("div", { className: "rk-me" }, emblem(0), el("div", { className: "rk-mid" }, el("b", { textContent: L("none") })));
    const i = R.tierIndex(r.rating), next = R.TIERS[i + 1];
    const from = Math.max(800, R.TIERS[i].min);
    const fill = el("div");
    fill.style.width = `${next ? Math.round((r.rating - from) / (next.min - from) * 100) : 100}%`;
    return el("div", { className: "rk-me" }, emblem(r.rating),
      el("div", { className: "rk-mid" },
        el("b", { textContent: `${tierName(r.rating)} ${r.rating}` }),
        el("div", { className: "rk-bar" }, fill),
        el("small", { textContent: next ? L("next", dict().tiers[i + 1], next.min - r.rating) : L("top") })),
      el("div", { className: "rk-side" }, el("b", { textContent: L("no", b.no) }), el("small", { textContent: L("record", r.wins, r.losses) })));
  }
  function row(r, no, mine) {
    return el("div", { className: `rk-row${mine ? " mine" : ""}${no <= 3 ? " top" : ""}` },
      el("span", { className: "rk-no", textContent: no }), emblem(r.rating),
      el("span", { className: "rk-name", textContent: r.name }),
      el("span", { className: "rk-rec", textContent: L("record", r.wins, r.losses) }),
      el("span", { className: "rk-pt", textContent: r.rating }));
  }
  const note = text => el("div", { className: "rk-note", textContent: text });
  let seq = 0;
  async function draw() {
    const mySeq = ++seq;
    title.textContent = L("title");
    if (!ACC.getUser()) { body.replaceChildren(note(L("login")), note(L("rule"))); return; }
    if (!body.querySelector(".rk-list")) body.replaceChildren(note(L("loading")));
    let b;
    try { b = await R.loadBoard(); }
    catch (e) { if (mySeq === seq) body.replaceChildren(note(L("down")), note(L("rule"))); return; }
    if (mySeq !== seq) return;
    const uid = ACC.getUser() && ACC.getUser().uid;
    let no = 0, prev = null;
    const rows = b.top.map((r, i) => { if (r.rating !== prev) { no = i + 1; prev = r.rating; } return row(r, no, r.id === uid); });
    const go = el("button", { type: "button", className: "px-btn active", id: "rk-play", textContent: L("play"), onclick: () => { close(); document.querySelector('.mode-card[data-mode="1v1"]').click(); } });
    body.replaceChildren(myCard(b), el("div", { className: "rk-list" }, ...(rows.length ? rows : [note(L("empty"))])), note(L("rule")), go);
    drawBadge();
  }
  function open() {
    document.getElementById("play-panel").classList.remove("open");
    overlay.classList.add("open");
    draw();
  }

  // ---- Match notices ----
  const toast = el("div", { id: "rank-toast" });
  toast.setAttribute("role", "status");
  wrap.append(toast);
  let toastTimer = null;
  function say(text, cls, ms, rating) {
    toast.className = `open ${cls || ""}`;
    toast.replaceChildren(...(rating === undefined ? [] : [emblem(rating)]), el("span", { textContent: text }));
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { toast.className = ""; }, ms || 4000);
  }
  R.onEvent(ev => {
    if (ev.type === "match") {
      if (ev.key === "on") say(L("on", tierName(ev.mine), ev.mine, tierName(ev.foe), ev.foe), "", 5000, ev.mine);
      else say(L(ev.key), "dim");
    } else if (ev.type === "checking") say(L("checking"), "dim", 6000);
    else if (ev.type === "result") {
      const diff = Math.abs(ev.after - ev.before), a = R.tierIndex(ev.before), b = R.tierIndex(ev.after);
      if (ev.result === "void") say(L("void"), "dim", 5000);
      else say(L(ev.result, diff, tierName(ev.after), ev.after) + (a === b ? "" : `  ${L(b > a ? "up" : "downTier", tierName(ev.after))}`), ev.result, 7000, ev.after);
      if (b > a) AUDIO.sfx("Victory");
    }
    drawBadge();
  });
  if (I18N) {
    for (const k of ["setLang", "nextLang"]) {
      const fn = I18N[k];
      I18N[k] = (...a) => { const r = fn(...a); drawBadge(); if (isOpen()) draw(); return r; };
    }
  }
  drawBadge();
})();
