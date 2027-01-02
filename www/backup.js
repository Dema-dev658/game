// 2D ARCADE FIGHT — 자동 저장 표시와 백업 슬롯
// 진행은 원래 바뀔 때마다 저장된다. 여기서는 예전 상태로 돌아갈 수 있도록 진행 전체의 사본을 이 기기에 남긴다.
//   { owners: { 계정 id 또는 "": { slots: [사본 | null, ...], autos: [사본, ...] } } },  사본 = { at, kind, data }
// kind: slot 직접 저장, auto 자동, undo 되돌리기 직전, sync 다른 기기에서 되돌려 밀려난 진행
// 되돌릴 때 출석과 미션을 받은 기록은 지금 것을 유지하고, 백업 뒤에 받은 보상만큼만 코인을 더한다.
// 랭킹 점수와 기기 설정은 진행 데이터에 없으므로 바뀌지 않는다.
window.BACKUP = (() => {
  const store = window.SAVE_STORE, save = store.get(), ACC = window.ACCOUNT, DAILY = window.DAILY;
  const I18N = window.I18N, AUDIO = window.AUDIO;
  const KEY = "ArcadeFight2D_Backups_v1";
  const SLOTS = 3, AUTO_GAP = 10 * 60000;
  const KEEP_RECENT = 3, KEEP_DAYS = 2, KEEP_OTHER = 2; // 자동: 최근 3개 + 그 전 이틀의 마지막 것. undo, sync 는 2개씩

  const TEXT = {
    ko: { title: "저장과 백업", open: "저장과 백업", saved: "자동 저장됨", note: "진행은 자동으로 저장됩니다. 아래 백업으로 예전 상태로 돌아갈 수 있습니다. 백업은 이 기기에만 보관됩니다.", mine: "내 백업 슬롯", autos: "자동 백업", slot: "슬롯 {0}", empty: "비어 있음", noAuto: "아직 자동 백업이 없습니다.", save: "저장", restore: "되돌리기", cancel: "취소",
      auto: "자동", undo: "되돌리기 직전", sync: "동기화 전", now: "지금", backup: "백업", coins: "코인", skins: "파이터", titles: "칭호", wins: "승리", wave: "최고 웨이브", story: "스토리",
      overT: "슬롯 {0}에 덮어쓸까요?", overN: "이 슬롯에 있던 백업은 사라지고 지금 진행으로 바뀝니다.", over: "덮어쓰기", resT: "이 백업으로 되돌릴까요?", resN: "지금 진행이 백업 내용으로 바뀝니다. 지금 상태는 '되돌리기 직전'으로 보관됩니다. 받은 출석과 미션 보상, 랭킹 점수는 그대로입니다.", resAcc: "로그인한 계정이라 다른 기기의 진행도 함께 바뀝니다.",
      savedTo: "슬롯 {0}에 저장했습니다.", done: "백업으로 되돌렸습니다.", fail: "저장 공간이 부족해 백업하지 못했습니다.", failUndo: "지금 상태를 보관할 공간이 없어 되돌리지 않았습니다.", wait: "되돌리는 중...", rescued: "저장 파일이 손상되어 마지막 백업에서 복구했습니다." },
    en: { title: "Save & backups", open: "Save & backups", saved: "Autosaved", note: "Your progress saves automatically. Use a backup below to go back to an earlier state. Backups stay on this device only.", mine: "My backup slots", autos: "Automatic backups", slot: "Slot {0}", empty: "Empty", noAuto: "No automatic backups yet.", save: "Save", restore: "Restore", cancel: "Cancel",
      auto: "Auto", undo: "Before restore", sync: "Before sync", now: "Now", backup: "Backup", coins: "Coins", skins: "Fighters", titles: "Titles", wins: "Wins", wave: "Best wave", story: "Story",
      overT: "Overwrite slot {0}?", overN: "The backup in this slot will be replaced with your current progress.", over: "Overwrite", resT: "Restore this backup?", resN: "Your current progress will be replaced. It is kept as a \"Before restore\" backup. Claimed daily rewards and your ranking score stay as they are.", resAcc: "You are logged in, so your other devices will change too.",
      savedTo: "Saved to slot {0}.", done: "Backup restored.", fail: "Not enough storage to make a backup.", failUndo: "There was no room to keep your current state, so nothing was restored.", wait: "Restoring...", rescued: "Your save file was damaged, so it was recovered from the last backup." },
    ja: { title: "セーブとバックアップ", open: "セーブとバックアップ", saved: "オートセーブ完了", note: "進行は自動で保存されます。下のバックアップで以前の状態に戻せます。バックアップはこの端末にのみ保存されます。", mine: "バックアップスロット", autos: "自動バックアップ", slot: "スロット {0}", empty: "空き", noAuto: "自動バックアップはまだありません。", save: "保存", restore: "戻す", cancel: "キャンセル",
      auto: "自動", undo: "戻す直前", sync: "同期前", now: "現在", backup: "バックアップ", coins: "コイン", skins: "ファイター", titles: "称号", wins: "勝利", wave: "最高ウェーブ", story: "ストーリー",
      overT: "スロット {0} に上書きしますか?", overN: "このスロットのバックアップは消え、現在の進行に置き換わります。", over: "上書き", resT: "このバックアップに戻しますか?", resN: "現在の進行がバックアップの内容に変わります。今の状態は「戻す直前」として保管されます。受け取った出席・ミッション報酬とランキングの点数は変わりません。", resAcc: "ログイン中のため、他の端末の進行も変わります。",
      savedTo: "スロット {0} に保存しました。", done: "バックアップに戻しました。", fail: "容量が足りず、バックアップできませんでした。", failUndo: "現在の状態を保管する容量がないため、戻しませんでした。", wait: "戻しています...", rescued: "セーブデータが破損していたため、最後のバックアップから復旧しました。" },
    zh: { title: "存档与备份", open: "存档与备份", saved: "已自动保存", note: "进度会自动保存。可用下方备份回到之前的状态。备份仅保存在本设备。", mine: "我的备份栏位", autos: "自动备份", slot: "栏位 {0}", empty: "空", noAuto: "还没有自动备份。", save: "保存", restore: "恢复", cancel: "取消",
      auto: "自动", undo: "恢复前", sync: "同步前", now: "当前", backup: "备份", coins: "金币", skins: "格斗家", titles: "称号", wins: "胜利", wave: "最高波次", story: "剧情",
      overT: "覆盖栏位 {0}？", overN: "该栏位的备份将被当前进度替换。", over: "覆盖", resT: "恢复到此备份？", resN: "当前进度将变为备份内容。当前状态会作为“恢复前”备份保留。已领取的签到和任务奖励以及排名分数不变。", resAcc: "您已登录，其他设备的进度也会随之改变。",
      savedTo: "已保存到栏位 {0}。", done: "已恢复备份。", fail: "存储空间不足，无法备份。", failUndo: "没有空间保留当前状态，因此未恢复。", wait: "正在恢复...", rescued: "存档已损坏，已从最近的备份恢复。" }
  };
  const lang = () => (I18N ? I18N.getLang() : "ko");
  const L = (k, ...a) => (TEXT[lang()] || TEXT.ko)[k].replace(/\{(\d)\}/g, (_, i) => a[i]);

  // ---- 보관함 ---------------------------------------------------------------
  let box = { owners: {} };
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) || "null");
    if (raw && raw.owners) box = raw;
  } catch (_) {}
  // 다른 계정의 백업은 보이지 않는다
  function shelf(id = ACC.ownerId()) {
    const s = box.owners[id] || (box.owners[id] = {});
    s.slots = Array.from({ length: SLOTS }, (_, i) => (s.slots && s.slots[i]) || null);
    s.autos = s.autos || [];
    return s;
  }
  // 저장하지 못하면 바꾸기 전으로 돌린다
  function change(fn) {
    const before = JSON.stringify(box);
    fn();
    try { localStorage.setItem(KEY, JSON.stringify(box)); return true; }
    catch (_) { box = JSON.parse(before); return false; }
  }
  const dayOf = at => new Date(at).toDateString();
  function prune(list) {
    const autos = list.filter(b => b.kind === "auto"), kept = autos.slice(0, KEEP_RECENT), days = new Set(kept.map(b => dayOf(b.at)));
    const limit = days.size + KEEP_DAYS;
    for (const b of autos) if (days.size < limit && !days.has(dayOf(b.at))) { days.add(dayOf(b.at)); kept.push(b); }
    for (const kind of ["undo", "sync"]) kept.push(...list.filter(b => b.kind === kind).slice(0, KEEP_OTHER));
    return list.filter(b => kept.includes(b));
  }
  function keep(kind, data) {
    return change(() => { const s = shelf(); s.autos = prune([{ at: Date.now(), kind, data }, ...s.autos]); });
  }
  // 미션 횟수나 고른 스테이지만 달라진 것은 새 백업으로 남길 만한 변화로 보지 않는다
  function essence(json) {
    const p = JSON.parse(json);
    for (const k of ["daily", "selectedStage", "restoredAt", "tutorialDone"]) delete p[k];
    return JSON.stringify(p);
  }
  // force 가 아니면 10분에 한 번만 남긴다. 스토리 챕터를 끝냈을 때처럼 중요한 순간에는 auto(true)
  function auto(force) {
    const last = shelf().autos[0];
    if (!force && last && Math.abs(Date.now() - last.at) < AUTO_GAP) return;
    const json = ACC.progress(), now = essence(json);
    if (now === essence(last ? last.data : ACC.defaultProgress())) return;
    keep("auto", json);
  }
  // 계정을 지우면 진행처럼 백업도 게스트로 남는다
  function toGuest(uid) {
    change(() => { if (box.owners[uid]) { box.owners[""] = box.owners[uid]; delete box.owners[uid]; } });
  }
  // 게스트로 하다가 가입하거나 로그인하면 백업도 따라간다
  function adoptGuest() {
    const id = ACC.ownerId();
    if (id && box.owners[""] && !box.owners[id]) change(() => { box.owners[id] = box.owners[""]; delete box.owners[""]; });
  }

  // ---- 되돌리기 -------------------------------------------------------------
  // 옛 버전의 사본에 없는 항목은 기본값으로 채운다
  function filled(json) {
    const base = JSON.parse(ACC.defaultProgress()), p = Object.assign({}, base, JSON.parse(json));
    p.stats = Object.assign({}, base.stats, p.stats);
    return p;
  }
  async function restore(b) {
    // 다른 기기의 최신 진행을 먼저 받아 '되돌리기 직전'에 담는다. 오프라인이거나 느리면 그냥 진행한다
    await Promise.race([ACC.sync().catch(() => {}), new Promise(r => setTimeout(r, 4000))]);
    const nowJson = ACC.progress(), now = JSON.parse(nowJson);
    if (!keep("undo", nowJson)) return false;
    const next = filled(b.data);
    next.coins += DAILY.owed(next.daily, now.daily);
    next.daily = now.daily || {};
    next.tutorialDone = next.tutorialDone || now.tutorialDone;
    next.restoredAt = Math.max(Date.now(), (now.restoredAt || 0) + 1);
    ACC.applyProgress(JSON.stringify(next));
    DAILY.render();
    ACC.sync().catch(() => {});
    return true;
  }
  // 저장 파일이 깨진 채로 켜졌으면 마지막 동기화 내용이나 가장 최근 백업에서 살린다
  function rescue() {
    const s = shelf(), newest = [...s.slots.filter(Boolean), ...s.autos].sort((a, b) => b.at - a.at)[0];
    const json = ACC.lastSynced() || (newest && newest.data);
    if (!json) return false;
    ACC.applyProgress(JSON.stringify(filled(json)));
    save.introSeen = !!save.tutorialDone;
    store.save();
    return true;
  }

  // ---- 화면 -----------------------------------------------------------------
  function el(tag, cls, text, ...kids) {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text) n.textContent = text;
    n.append(...kids);
    return n;
  }
  function button(cls, text, fn) {
    const b = el("button", cls, text);
    b.type = "button";
    b.onclick = () => { if (AUDIO) AUDIO.sfx("Click"); fn(); };
    return b;
  }
  const LOCALE = { ko: "ko-KR", en: "en-US", ja: "ja-JP", zh: "zh-CN" };
  const when = at => new Date(at).toLocaleString(LOCALE[lang()], { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" });
  function facts(json) {
    const p = JSON.parse(json), st = p.stats || {}, count = o => Object.values(o || {}).filter(Boolean).length;
    return [["coins", `${p.coins || 0} C`], ["skins", count(p.ownedSkins)], ["titles", count(p.ownedTitles)], ["wins", st.wins || 0], ["wave", st.bestWave || 0], ["story", save.story ? `${(p.story && p.story.q) || 0}/${window.STORY ? window.STORY.LAST : 19}` : st.storyClears || 0]]; // save.story.q: 끝낸 스토리 임무 수
  }
  const summary = json => facts(json).filter(([k]) => k !== "titles").map(([k, v]) => (k === "coins" ? v : `${L(k)} ${v}`)).join(" · ");

  let overlay, titleEl, bodyEl, tag, settingsBtn, busy = false, confirming = false;
  const isOpen = () => overlay.classList.contains("open");
  function row(name, b, ...btns) {
    const head = el("div", "bk-name", "", el("b", "", name));
    if (b) head.append(el("span", "", when(b.at)));
    return el("div", "bk-row", "", el("div", "bk-main", "", head, el("div", "bk-sum", b ? summary(b.data) : L("empty"))), ...btns);
  }
  const msg = (text, bad) => el("div", `bk-msg${bad ? " bad" : ""}`, text);
  function showList(note) {
    confirming = false;
    const s = shelf();
    titleEl.textContent = L("title");
    bodyEl.replaceChildren(el("div", "bk-note", L("note")), note || "", el("div", "bk-head", L("mine")),
      ...s.slots.map((b, i) => row(L("slot", i + 1), b,
        ...(b ? [button("px-btn", L("restore"), () => askRestore(b))] : []),
        button("px-btn active", L("save"), () => (b ? askOverwrite(i, b) : saveSlot(i))))),
      el("div", "bk-head", L("autos")),
      ...(s.autos.length ? s.autos.map(b => row(L(b.kind), b, button("px-btn", L("restore"), () => askRestore(b)))) : [el("div", "bk-note", L("noAuto"))]));
    bodyEl.parentNode.scrollTop = 0;
  }
  function saveSlot(i) {
    const ok = change(() => { shelf().slots[i] = { at: Date.now(), kind: "slot", data: ACC.progress() }; });
    showList(ok ? msg(L("savedTo", i + 1)) : msg(L("fail"), true));
  }
  // 바뀌기 전과 후를 나란히 보여 준다
  function ask(title, notes, b, left, right, okText, onOk) {
    confirming = true;
    titleEl.textContent = title;
    const now = facts(ACC.progress()), old = facts(b.data), table = el("div", "bk-table", "", el("span"), el("b", "", left), el("b", "", right));
    const [from, to] = left === L("now") ? [now, old] : [old, now];
    from.forEach(([k, v], i) => table.append(el("span", "", L(k)), el("span", "", String(v)), el("span", v === to[i][1] ? "" : "diff", String(to[i][1]))));
    const cancel = button("px-btn", L("cancel"), () => showList());
    bodyEl.replaceChildren(el("div", "bk-note", when(b.at)), table, ...notes.map(n => el("div", "bk-note", n)), el("div", "bk-acts", "", cancel, button("px-btn active", okText, onOk)));
    cancel.focus();
  }
  function askOverwrite(i, b) { ask(L("overT", i + 1), [L("overN")], b, L("backup"), L("now"), L("over"), () => saveSlot(i)); }
  function askRestore(b) {
    ask(L("resT"), [L("resN"), ...(ACC.ownerId() ? [L("resAcc")] : [])], b, L("now"), L("backup"), L("restore"), async () => {
      if (busy) return;
      busy = true;
      bodyEl.replaceChildren(msg(L("wait")));
      let ok = false;
      try { ok = await restore(b); } catch (e) { console.error("[Backup]", e); }
      busy = false;
      showList(ok ? msg(L("done")) : msg(L("failUndo"), true));
    });
  }
  function open() {
    document.getElementById("settings-overlay").classList.remove("open");
    overlay.classList.add("open");
    showList();
  }
  function close() { if (!busy) overlay.classList.remove("open"); }

  // 로비에 있을 때 저장되었음을 잠깐 알린다. 싸우는 중의 저장은 로비로 돌아왔을 때 알린다
  let tagTimer = null, shown = "", pending = false;
  function flashTag() {
    if (document.getElementById("lobby-ui").style.display === "none") { pending = true; return; }
    pending = false;
    const now = ACC.progress();
    if (now === shown) return;
    shown = now;
    tag.textContent = `✓ ${L("saved")}`;
    tag.classList.add("on");
    clearTimeout(tagTimer);
    tagTimer = setTimeout(() => tag.classList.remove("on"), 1800);
  }

  function build() {
    const wrap = document.getElementById("game-wrap");
    overlay = el("div"); overlay.id = "backup-overlay";
    titleEl = el("span"); bodyEl = el("div", "bk-body");
    overlay.append(el("div", "px-win bk-modal", "", el("div", "px-titlebar", "", titleEl, button("px-close", "X", close)), bodyEl));
    overlay.onclick = e => { if (e.target === overlay) close(); };
    tag = el("div"); tag.id = "autosave-tag";
    wrap.append(overlay, tag);
    settingsBtn = button("px-btn", L("open"), open);
    settingsBtn.id = "set-backup";
    document.querySelector("#settings-modal .set-body").lastElementChild.before(settingsBtn);
    // 창이 열려 있는 동안 키 입력이 뒤의 게임으로 넘어가지 않게 한다
    window.addEventListener("keydown", e => {
      if (!isOpen()) return;
      e.stopImmediatePropagation();
      if (e.code !== "Escape" || busy) return;
      if (confirming) showList(); else close();
    }, true);
  }
  // 싸우는 중에 되돌리면 그 판의 결과와 섞이므로 로비에서만 연다
  function syncButton(inLobby) {
    settingsBtn.style.display = inLobby ? "" : "none";
    settingsBtn.textContent = L("open");
  }

  build();
  const rescued = store.broken && rescue();
  adoptGuest();
  auto(true);
  shown = ACC.progress();
  store.onSave(() => { auto(false); flashTag(); });
  ACC.onChange(adoptGuest);
  setInterval(() => { if (pending) flashTag(); }, 1000);
  if (rescued) window.addEventListener("load", () => { overlay.classList.add("open"); showList(msg(L("rescued"))); });

  return { auto, keep, toGuest, syncButton, open, restore };
})();
