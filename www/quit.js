// 2D ARCADE FIGHT — 종료 확인 창 (PC판): Alt+F4나 창 닫기, 설정의 "바탕화면으로 가기"에서 묻는다
window.QUIT = (() => {
  const T = {
    title: ["게임 종료", "Quit Game", "ゲーム終了", "退出游戏"],
    ask: ["종료하시겠습니까?", "Do you want to quit?", "終了しますか?", "确定要退出吗？"],
    yes: ["예", "Yes", "はい", "是"], no: ["아니요", "No", "いいえ", "否"],
    desk: ["바탕화면으로 가기", "Quit to Desktop", "デスクトップに戻る", "返回桌面"]
  };
  const $ = id => document.getElementById(id);
  const pick = t => t[{ ko: 0, en: 1, ja: 2, zh: 3 }[window.I18N.getLang()] || 0];
  const box = $("quit-overlay"), btns = [$("quit-yes"), $("quit-no")];
  let game = null, held = false, cur = 1;
  const isOpen = () => box.classList.contains("open");

  function label() {
    $("quit-title").textContent = pick(T.title); $("quit-ask").textContent = pick(T.ask);
    btns[0].textContent = pick(T.yes); btns[1].textContent = pick(T.no);
    $("set-desktop").textContent = pick(T.desk);
  }
  function mark(i) { cur = i; btns.forEach((b, k) => b.classList.toggle("active", k === i)); }
  function open() {
    if (isOpen()) return;
    label(); mark(1); // Alt+F4를 잘못 눌렀을 때를 위해 "아니요"가 먼저 골라져 있다
    held = !!game && game.hold(); // 혼자 하는 경기는 묻는 동안 멈춘다
    box.classList.add("open");
    window.AUDIO.sfx("Open");
  }
  function close() {
    if (!isOpen()) return;
    box.classList.remove("open");
    window.AUDIO.sfx("Close");
    if (held) game.resume();
    held = false;
  }
  function quit() { if (window.DESKTOP) window.DESKTOP.quit(); }

  // 창이 떠 있는 동안에는 뒤의 게임과 다른 창이 키를 받지 않는다
  window.addEventListener("keydown", e => {
    if (!isOpen()) return;
    e.stopImmediatePropagation(); e.preventDefault();
    if (e.repeat) return;
    if (["ArrowLeft", "ArrowRight", "KeyA", "KeyD", "Tab"].includes(e.code)) { window.AUDIO.sfx("Click"); mark(1 - cur); }
    else if (e.code === "Enter" || e.code === "NumpadEnter") btns[cur].click();
    else if (e.code === "Escape") close();
  }, true);
  btns[0].onclick = quit;
  btns[1].onclick = close;
  $("set-desktop").onclick = open;
  for (const k of ["setLang", "nextLang"]) { const orig = window.I18N[k]; window.I18N[k] = (...x) => { const r = orig(...x); label(); return r; }; }
  label();
  if (window.DESKTOP) { $("set-desktop").hidden = false; window.DESKTOP.onAskQuit(open); } // 웹과 휴대폰에는 이 버튼이 없다

  return { init(g) { game = g; }, open, isOpen };
})();
