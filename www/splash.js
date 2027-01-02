// 2D ARCADE FIGHT — 시작 화면 (팀 로고 → 게임 로고)
// 켤 때마다 언어 선택이나 로비보다 먼저 나온다. 그동안 뒤에서는 그림을 계속 불러온다.
// 클릭, Enter, Space, Esc, 패드 버튼으로 한 장면씩 넘길 수 있다.
// 시간은 실제로 그려진 화면만 센다. 창이 뜨기 전이나 화면이 멈춘 동안 로고가 지나가 버리지 않게 하기 위해서다.
window.SPLASH = (() => {
  const AUDIO = window.AUDIO, save = window.SAVE_STORE.get();
  const root = document.getElementById("splash");
  const TEAM = 3000, GAME = 2600, SLAM = 240, GUARD = 600; // 밀리초. GUARD: 게임을 켤 때의 클릭이나 Enter로 넘어가지 않게 하는 시간
  let active = true, scene = "", timers = [], waiting = [], pad = [];

  let clock = 0, last = 0, since = 0;
  const later = (ms, fn) => timers.push({ at: clock + ms, fn });
  function frame(now) {
    if (!active) return;
    if (last) clock += Math.min(100, Math.max(0, now - last));
    last = now;
    for (const t of timers.filter(t => t.at <= clock)) { if (!timers.includes(t)) continue; timers.splice(timers.indexOf(t), 1); t.fn(); }
    pollPad();
    requestAnimationFrame(frame);
  }
  // 브라우저가 아직 소리를 막고 있으면 내지 않는다. 쌓였다가 첫 클릭 때 한꺼번에 나오기 때문이다
  const sfx = (...a) => { if (AUDIO.isRunning()) AUDIO.sfx(...a); };

  function team() {
    scene = "team"; since = clock;
    root.classList.add("team");
    later(850, () => sfx("Coin"));
    later(TEAM - 300, () => root.classList.remove("team"));
    later(TEAM, game);
  }
  function game() {
    timers = [];
    scene = "game"; since = clock;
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
    active = false; scene = ""; timers = [];
    window.removeEventListener("keydown", onKey, true);
    root.classList.add("out");
    setTimeout(() => root.classList.add("done"), 400);
    const list = waiting; waiting = [];
    for (const fn of list) fn();
  }
  function skip() {
    AUDIO.unlockAndPlayBGM();
    if (!scene || clock - since < GUARD) return;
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
    const now = (navigator.getGamepads ? [...navigator.getGamepads()].filter(Boolean) : []).map(p => !!(p.buttons[0]?.pressed || p.buttons[9]?.pressed));
    const tap = now.some((v, i) => v && pad[i] === false);
    pad = now;
    if (tap) skip();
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
    // PC판은 창이 다른 창 뒤에서 열렸으면 앞으로 나올 때까지 5초까지 기다린다
    let ready = false;
    const begin = () => { ready = true; };
    Promise.all([...root.querySelectorAll("img")].map(i => i.decode())).then(begin, begin);
    later(1500, begin);
    const wait = () => { if (ready && (!window.DESKTOP || document.hasFocus() || clock > 5000)) team(); else later(50, wait); };
    later(50, wait);
    requestAnimationFrame(frame);
  }

  return { skipAll, isActive: () => active, scene: () => scene, after: fn => { if (active) waiting.push(fn); else fn(); } };
})();
