// 2D ARCADE FIGHT — 시작 화면 (팀 로고 → 게임 로고)
// 켤 때마다 언어 선택이나 로비보다 먼저 나온다. 그동안 뒤에서는 그림을 계속 불러온다.
// 클릭, Enter, Space, Esc, 패드 버튼으로 한 장면씩 넘길 수 있다.
window.SPLASH = (() => {
  const AUDIO = window.AUDIO, save = window.SAVE_STORE.get();
  const root = document.getElementById("splash");
  const TEAM = 3000, GAME = 2600, SLAM = 240; // 밀리초
  let active = true, scene = "", timers = [], waiting = [], pad = [];

  const later = (ms, fn) => timers.push(setTimeout(fn, ms));
  // 브라우저가 아직 소리를 막고 있으면 내지 않는다. 쌓였다가 첫 클릭 때 한꺼번에 나오기 때문이다
  const sfx = (...a) => { if (AUDIO.isRunning()) AUDIO.sfx(...a); };

  function team() {
    scene = "team";
    root.classList.add("team");
    later(850, () => sfx("Coin"));
    later(TEAM - 300, () => root.classList.remove("team"));
    later(TEAM, game);
  }
  function game() {
    timers.forEach(clearTimeout); timers = [];
    scene = "game";
    root.classList.remove("team");
    root.classList.add("game");
    later(SLAM, () => {
      if (save.hitFlash !== false) root.classList.add("hit");
      if (save.screenShake !== false) root.classList.add("hit", "shake");
      if (save.hitFlash === false) document.getElementById("sp-flash").style.display = "none";
      sfx("VS");
    });
    later(GAME, finish);
  }
  function finish() {
    if (!active) return;
    active = false; scene = "";
    timers.forEach(clearTimeout); timers = [];
    window.removeEventListener("keydown", onKey, true);
    root.classList.add("out");
    setTimeout(() => root.classList.add("done"), 400);
    const list = waiting; waiting = [];
    for (const fn of list) fn();
  }
  function skip() {
    AUDIO.unlockAndPlayBGM();
    if (scene === "team") game(); else finish();
  }
  // 뒤에서 준비 중인 게임이 키 입력을 받지 않게 한다
  function onKey(e) {
    e.stopImmediatePropagation();
    if (e.repeat || !["Enter", "Space", "Escape", "KeyJ"].includes(e.code)) return;
    e.preventDefault();
    skip();
  }
  function pollPad() {
    if (!active) return;
    const now = (navigator.getGamepads ? [...navigator.getGamepads()].filter(Boolean) : []).map(p => !!(p.buttons[0]?.pressed || p.buttons[9]?.pressed));
    const tap = now.some((v, i) => v && pad[i] === false);
    pad = now;
    if (tap) skip();
    requestAnimationFrame(pollPad);
  }

  // 웹 페이지 안(iframe)에서 저장소가 막혀 있으면 sessionStorage 를 읽기만 해도 오류가 난다
  let skipAll = false;
  try { skipAll = !!sessionStorage.getItem("skipSplash"); } catch (_) {}
  if (skipAll) { finish(); root.classList.add("done"); } // 자동 테스트용
  else {
    AUDIO.init(save); // 음소거와 음량 설정이 소리보다 먼저 적용되어야 한다
    AUDIO.setTrack("none");
    AUDIO.unlockAndPlayBGM(); // 효과음을 미리 불러온다
    window.addEventListener("keydown", onKey, true);
    root.addEventListener("click", () => { if (active) skip(); });
    // 로고 그림이 준비된 뒤에 시작한다. 늦거나 실패해도 1.5초 뒤에는 진행한다
    const begin = () => { if (active && !scene) team(); };
    Promise.all([...root.querySelectorAll("img")].map(i => i.decode())).then(begin, begin);
    setTimeout(begin, 1500);
    requestAnimationFrame(pollPad);
  }

  return { isActive: () => active, scene: () => scene, after: fn => { if (active) waiting.push(fn); else fn(); } };
})();
