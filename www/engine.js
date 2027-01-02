// 2D ARCADE FIGHT — Fixed-60Hz Standalone 16-Bit Fighting Engine (v2.0 High-Quality)
(() => {
  const { FIGHTERS, MONSTERS, STAGES, TITLES, SHADOW_SELF } = window.GAME_DATA;
  const store = window.SAVE_STORE;
  const save = store.get();
  const AUDIO = window.AUDIO;
  const I18N = window.I18N;
  const NET = window.NET;
  const t = k => (I18N ? I18N.t(k) : k);
  // Translates Korean content text (story, names, banners); unknown text is returned as is
  const tx = (ko, ...args) => (I18N && I18N.tx ? I18N.tx(ko, ...args) : ko);
  const LINES = window.BATTLE_LINES;
  const SKILLS = window.FIGHTER_SKILLS;
  const MOTION = window.MOTION, FX = window.FX; // 연출 전용 (motion.js, fx.js)
  const COMBO = window.COMBO; // 콤보 도전 모드 (combo.js)
  const DAILY = window.DAILY;
  const STORY = window.STORY; // 스토리 모드 (story.js)
  const CONTROLS = window.CONTROLS; // 바꿀 수 있는 조작 키 (controls.js)
  const REPLAY = window.REPLAY; // 최근 3경기 리플레이 (replay.js)
  const STATS = window.MATCH_STATS, OUTRO = window.OUTRO; // 경기 기록(match-stats.js)과 경기 끝 연출(outro.js)
  AUDIO.init(save);
  if (I18N) I18N.setLang(save.lang || I18N.detectLang());

  const canvas = document.getElementById("gameCanvas");
  const ctx = canvas.getContext("2d");
  const images = {};

  const SHEET_URLS = [
    "assets/fighters/sheet_default.png",
    "assets/fighters/sheet_inkronin.png",
    "assets/fighters/sheet_cyberninja.png",
    "assets/fighters/sheet_crimsonstriker.png",
    "assets/fighters/sheet_goldenchamp.png",
    "assets/fighters/sheet_shadowbrawler.png",
    "assets/fighters/sheet_frostknight.png",
    "assets/fighters/sheet_thundermonk.png",
    "assets/fighters/sheet_tidewrestler.png",
    "assets/fighters/sheet_mechaboxer.png",
    "assets/fighters/sheet_golem.png",
    "assets/fighters/sheet_goblin.png",
    "assets/fighters/sheet_oni.png",
    "assets/fighters/sheet_abyss_captain.png",
    "assets/fighters/sheet_monsters_boss.png",
    "assets/fighters/sheet_hidden_boss.png",
    "assets/story/sheet_kid.png",
    "assets/story/sheet_elder.png",
    "assets/ui/menu_icon_sheet_alpha.png",
    "assets/ui/arcade_icon_sheet_alpha.png",
    SHADOW_SELF.sheet, SHADOW_SELF.ext,
    ...FIGHTERS.filter(f => f.ext).map(f => f.ext)
  ];

  // World Constants
  const STAGE_MIN_X = -520, STAGE_MAX_X = 520, GROUND_Y = 0;
  const LOBBY = window.LOBBY;
  const edgeX = () => (mode === "Lobby" ? LOBBY.EDGE : STAGE_MAX_X); // 마을은 경기장보다 넓다
  const GRAVITY = 2100, JUMP_VEL = 760, MOVE_SPD = 350, DASH_SPD = 840;

  let mode = "Lobby"; // Lobby | Tutorial | Story | AI | 1v1 | 2v2 | Wave
  let phase = "Active"; // Active | Countdown | KO | Over
  let waveNum = 1, roundTimer = 99, timerAcc = 0;
  let p1Wins = 0, p2Wins = 0;
  let camX = 0, camDist = 300, camZoom = 1, shakeTime = 0, shakeDur = 0, shakeMag = 0, shakeX = 0, shakeY = 0, hitstop = 0, slowMo = 0, chromaFlash = 0, superFlash = 0;
  let lightningFlash = 0, lightningCd = 5.5;
  let bannerTimer = 0, comboCount = 0, comboTimer = 0;
  let dummyComboHits = 0, dummyComboDmg = 0, dummyBestHits = 0, dummyBestDmg = 0, dummyHideTimer = 0;
  let dropTimer = 10;

  let fighters = [];
  let particles = [];
  let popups = [], popupSide = 1;
  let telegraphs = [];
  let drops = [];
  let afterimages = [];
  let slashFX = [];
  let ringFX = [];
  let starbursts = [];
  let beams = [];
  let weather = [];
  let clouds = [];
  let csActive = false, csLines = [], csPos = 0, csChar = 0, csCb = null;
  let tutActive = false, tutStep = 0, tutHits = 0, tutMoved = false, tutJumped = false, tutFar = false;
  let pendingTimers = [];
  let paused = false, deckH = 80, updateChecked = false;
  const PAUSABLE_MODES = ["Tutorial", "Story", "AI", "1v1", "2v2", "Wave", "Combo"];
  let winFocus = null, matchEndFn = null, quoteShownAt = 0; // Victory pose + quote
  let stageOverride = null; // Hidden boss arena and story stages (does not touch the saved stage)
  const HIDDEN_WAVE = 15;
  let newBest = false; // 이번 웨이브 도전에서 최고 기록을 넘었는지 (아웃트로의 칭호)
  let net = null; // 온라인 대전 중에만 존재 (아래 "Online Versus" 참고)

  const GIMMICK = window.STAGE_GIMMICKS.create({
    mode: () => (mode === "Story" && STORY.inHub() ? "Lobby" : REPLAY.view || mode), phase: () => phase, fighters: () => fighters, net: () => (REPLAY.on ? REPLAY.guest : net), stage: () => getStage().id,
    difficulty: () => save.aiDifficulty, send: m => NET.send(m), rtt: seat => NET.getRtt(seat),
    hurt: (a, dmg) => STATS.hurt(a, dmg), sfx: n => AUDIO.sfx(n), popup: (x, y, text, col) => addPopup(x, y, text, col, true), jump: a => doJump(a),
    shake: (time, mag) => { if (shakeTime < time) shake(mag, 0, 0, time); },
    lightning: v => { if (save.hitFlash !== false) lightningFlash = Math.max(lightningFlash, v); },
    labelScale: w => { const k = Math.min(1, (canvas.width - 24) / (w * viewZoom)); return [k, k]; }
  });
  let viewZoom = 1;

  for (let i = 0; i < 48; i++) {
    weather.push({ x: Math.random() * 1400 - 700, y: Math.random() * 600 - 480, s: 1.5 + Math.random() * 2.5, vy: 40 + Math.random() * 240, vx: (Math.random() - 0.5) * 35 });
  }
  for (let i = 0; i < 7; i++) {
    clouds.push({ x: -750 + i * 240, y: -320 - (i % 3) * 52, w: 120 + (i % 3) * 45, h: 22 + (i % 2) * 10, spd: 8 + (i % 3) * 5 });
  }

  function scheduleMatch(fn, ms) {
    const id = setTimeout(() => {
      pendingTimers = pendingTimers.filter(t => t !== id);
      fn();
    }, ms);
    pendingTimers.push(id);
    return id;
  }

  function clearMatchTimers() {
    for (const id of pendingTimers) clearTimeout(id);
    pendingTimers = [];
  }

  function getFighterDef(id) {
    return FIGHTERS.find(f => f.id === id) || (id === SHADOW_SELF.id ? SHADOW_SELF : FIGHTERS[0]);
  }
  function getStage() {
    return STAGES.find(s => s.id === (REPLAY.stage || stageOverride || (net ? net.stage : save.selectedStage))) || STAGES[0];
  }

  function showBanner(title, sub = "", dur = 1.6) {
    REPLAY.note("banner", title, sub, dur);
    document.getElementById("cb-title").textContent = tx(title);
    document.getElementById("cb-sub").textContent = tx(sub);
    const box = document.getElementById("center-banner"), isSuper = title === "SUPER ART!";
    measureHud(); superOn = isSuper;
    box.classList.toggle("super", isSuper);
    box.style.top = box.style.height = "";
    if (isSuper) { const b = superBand(); box.style.top = `${b.y / canvas.height * 100}%`; box.style.height = `${b.h / canvas.height * 100}%`; }
    box.style.display = "block";
    bannerTimer = dur;
  }
  // 체력 바 아래 끝. 화면 크기나 모드에 따라 달라서 잰 값을 쓴다
  let hudEnd = 0, superOn = false;
  function measureHud() { hudEnd = document.getElementById("top-center").getBoundingClientRect().bottom || 0; }
  // 데미지 숫자가 올라갈 수 있는 끝: 체력 바, SUPER ART 띠가 떠 있으면 그 아래
  function popupLimit() {
    if (!superOn || bannerTimer <= 0) return hudEnd;
    const b = superBand(); return b.y + b.h;
  }
  // SUPER ART 띠: 체력 바 바로 아래에서 화면 위쪽 1/4까지
  function superBand() {
    const B = VISUAL.banner, y = Math.max(hudEnd + B.gap, canvas.height * 0.06);
    return { y, h: Math.max(B.min, canvas.height * B.bottom - y) };
  }

  function renderRoundOrbs() {
    const p1El = document.getElementById("p1-orbs");
    const p2El = document.getElementById("p2-orbs");
    if (!p1El || !p2El) return;
    if (!["AI", "1v1", "Online"].includes(REPLAY.view || mode) || (net && net.team)) {
      p1El.innerHTML = "";
      p2El.innerHTML = "";
      return;
    }
    p1El.innerHTML = `<span class="r-orb${p1Wins >= 1 ? " win" : ""}"></span><span class="r-orb${p1Wins >= 2 ? " win" : ""}"></span>`;
    p2El.innerHTML = `<span class="r-orb${p2Wins >= 2 ? " win" : ""}"></span><span class="r-orb${p2Wins >= 1 ? " win" : ""}"></span>`;
  }

  function makeActor(opts) {
    const a = {
      id: opts.id || ("act_" + Math.random()),
      name: opts.name || "1P",
      isPlayer: !!opts.isPlayer,
      isP2Local: !!opts.isP2Local,
      isRemote: !!opts.isRemote,
      seat: opts.seat || 0, rem: null,          // 온라인 자리 번호와, 다른 기기가 보내온 입력
      homeX: opts.x || 0,
      isDummy: !!opts.isDummy,
      npc: opts.npc || null, // 스토리 마을 사람
      isBoss: !!opts.isBoss,
      team: opts.team || "A",
      skinId: opts.skinId || "Default",
      monsterKey: opts.monsterKey || null,
      x: opts.x || 0, y: 0, vx: 0, vy: 0,
      facing: opts.facing || 1,
      hp: opts.maxHp || 100, maxHp: opts.maxHp || 100,
      ult: 0,
      jumpsUsed: 0, somersault: 0, somersaultDir: 1,
      dashTimer: 0, dashCd: 0, invuln: 0,
      guarding: false, guardStart: 0, parryCd: 0,
      stun: 0, flash: 0, frozen: 0, slow: 0, burn: 0, burnAcc: 0,
      state: "Idle", stateTime: 0, comboStep: 0, comboReset: 0, atkCd: 0,
      squashX: 1, squashY: 1, breath: Math.random() * 6,
      aiCd: 0.7, aiTele: 0, aiPat: null, 
      aiGuard: 0, aiBack: 0, aiChain: 0, aiReact: false, aiSaw: false, aiPunish: false,
      grabT: 0, holdT: 0, holdVic: null, heldBy: null, aiTech: 0, lightAt: 0,
      mx: 0, bufKind: null, bufT: 0, lunge: 0, lungeAtk: null, gpGuard: false,
      hidden: !!opts.hidden, enraged: false, chargeT: 0, blinkX: 0, patIdx: 0,
      pow: opts.pow || 1, poise: 0, leapT: 0, leapV: 0, zones: null, again: false, aiHits: 0, aiRead: false,
      flashCol: 0, kbT: 0, lastAct: null, contact: false, chainN: 0, // 마지막 공격의 종류, 그 공격이 맞았는지, 지금 맞고 있는 콤보의 공격 수
      swing: null, windCue: false, blockLock: 0, guardWait: 0, // 진행 중인 공격, AI의 공격 예고, 막은 뒤 굳은 시간
      winPose: false, winT: 0, down: false, downT: 0, downRot: 0, downHits: 0,
      scale: opts.scale || (opts.isBoss ? 1.38 : 1.0),
      title: opts.title || ""
    };
    MOTION.init(a);
    return a;
  }

  // Defeat fall, measured from each "Hurt" frame: [lying angle, reach below the centre at 0, 1/3, 2/3 and all of it]
  // (reach is a share of the sprite size; 3% of the pixels may sink into the floor)
  const DOWN_FIT = {
    Default: [1.82, 0.46, 0.44, 0.35, 0.2], InkRonin: [1.29, 0.46, 0.34, 0.27, 0.17], CyberNinja: [1.08, 0.46, 0.36, 0.32, 0.26],
    ShadowBrawler: [1.33, 0.46, 0.38, 0.31, 0.22], FrostKnight: [1.82, 0.46, 0.44, 0.4, 0.23], CrimsonStriker: [1.15, 0.46, 0.39, 0.33, 0.28],
    ThunderMonk: [1.26, 0.46, 0.38, 0.33, 0.23], TideWrestler: [1.26, 0.46, 0.38, 0.33, 0.23], MechaBoxer: [1.29, 0.46, 0.39, 0.32, 0.25], GoldenChamp: [1.12, 0.46, 0.38, 0.34, 0.26],
    EnemyMelee: [1.26, 0.46, 0.39, 0.33, 0.3], EnemyRusher: [1.26, 0.46, 0.38, 0.31, 0.2], EnemyBoss: [1.29, 0.46, 0.37, 0.31, 0.25],
    AbyssCaptain: [1.29, 0.46, 0.37, 0.31, 0.25], HiddenBoss: [1.82, 0.46, 0.38, 0.34, 0.25]
  };
  const downFit = a => DOWN_FIT[a.monsterKey || a.skinId] || DOWN_FIT.Default;
  // Lying bodies are drawn a little flatter so they rest on the floor
  const downFlat = a => 1 - 0.2 * Math.min(1, a.downRot / downFit(a)[0]);
  function downLift(a) {
    const t = downFit(a), p = Math.min(2.999, Math.max(0, a.downRot / t[0] * 3)), i = Math.floor(p);
    return (t[i + 1] + (t[i + 2] - t[i + 1]) * (p - i)) * downFlat(a);
  }
  // Tip over in the air, hit the floor back first, bounce once and stay down
  function stepDown(a, dt) {
    if (!a.down) { a.down = true; a.downT = 0; a.downRot = 0.16; a.downHits = 0; a.somersault = 0; a.guarding = false; a.aiTele = 0; }
    a.state = "Hurt"; a.downT += dt;
    a.vy -= GRAVITY * dt;
    a.x = Math.max(STAGE_MIN_X, Math.min(STAGE_MAX_X, a.x + a.vx * dt));
    a.y += a.vy * dt;
    const grounded = a.y <= GROUND_Y;
    a.downRot = Math.min(downFit(a)[0], a.downRot + dt * (grounded ? 14 : 3.6));
    a.vx *= Math.pow(grounded ? 0.0004 : 0.45, dt);
    if (!grounded) return;
    a.y = GROUND_Y;
    if (a.downHits < 2 && a.vy < -60) {
      a.downHits += 1;
      a.vy = a.downHits === 1 ? Math.min(230, -a.vy * 0.34) : 0;
      a.squashX = a.downHits === 1 ? 0.80 : 0.92; a.squashY = a.downHits === 1 ? 1.10 : 1.03;
      AUDIO.sfx(a.downHits === 1 ? "BodyFall" : "Land");
      for (const side of [-1, 1]) for (let i = 0; i < (a.downHits === 1 ? 6 : 3); i++) {
        particles.push({ x: a.x + side * (20 + Math.random() * 40), y: 5, vx: side * (60 + Math.random() * 140), vy: 50 + Math.random() * 90, life: 0.34, max: 0.34, color: "rgba(236,244,228,0.6)", sz: 6 });
      }
    } else a.vy = 0;
  }

  // Victory pose: sprite frame + body offset for the winner at time winT
  function victoryPose(a) {
    const p = (LINES && (LINES.POSES[a.monsterKey || a.skinId] || (a.monsterKey && LINES.POSES.MONSTER))) || null;
    if (!p) return { col: 0, row: 0, y: 0, rot: 0, fx: "spark" };
    let time = a.winT, i = 0;
    const total = p.seq.reduce((s, f) => s + f[2], 0);
    if (time >= total) {
      const loopLen = p.seq.slice(p.loop).reduce((s, f) => s + f[2], 0);
      time = (time - total) % loopLen;
      i = p.loop;
    }
    while (time >= p.seq[i][2]) { time -= p.seq[i][2]; i = i + 1 >= p.seq.length ? p.loop : i + 1; }
    const [col, row] = p.seq[i];
    const T = a.winT;
    let y = 0, rot = 0;
    if (p.motion === "hop") y = Math.abs(Math.sin(T * 6.5)) * 16;
    else if (p.motion === "flip" && T < 0.55) { y = Math.sin((T / 0.55) * Math.PI) * 120; rot = (T / 0.55) * Math.PI * 2 * a.facing; }
    else if (p.motion === "rise" && i === 1) y = Math.sin((time / p.seq[1][2]) * Math.PI) * 92;
    else if (p.motion === "flex") y = Math.abs(Math.sin(T * 9)) * 6;
    else if (p.motion === "sway") rot = Math.sin(T * 2.6) * 0.06;
    else if (p.motion === "float") y = Math.min(1, T * 1.6) * (34 + Math.sin(T * 3) * 7);
    else if (p.motion === "hover") y = Math.min(1, T * 2) * (18 + Math.sin(T * 14) * 3);
    return { col, row, y, rot, fx: p.fx };
  }

  function spawnVictoryFX(a, fx) {
    const def = a.monsterKey ? MONSTERS[a.monsterKey] : getFighterDef(a.skinId);
    const col = def ? def.vfx : "#EEB25C";
    const rx = (Math.random() - 0.5) * 150;
    if (fx === "ghost") {
      if (Math.random() < 0.12) pushAfterimage({ ...a, x: a.x + (Math.random() - 0.5) * 70 });
      if (Math.random() < 0.3) particles.push({ x: a.x + rx, y: 6, vx: 0, vy: 330, life: 0.5, max: 0.5, color: col, sz: 5 });
    } else if (fx === "ember") {
      if (Math.random() < 0.5) particles.push({ x: a.x + rx * 0.7, y: 4, vx: rx * 0.4, vy: 380, life: 0.6, max: 0.6, color: Math.random() < 0.5 ? col : "#FFD978", sz: 5 });
    } else if (fx === "confetti") {
      if (Math.random() < 0.5) particles.push({ x: a.x + rx * 1.6, y: 260, vx: rx * 0.3, vy: 60, life: 0.95, max: 0.95, color: ["#F5C463", "#ECF4E4", "#C44E6C", "#78E4FF"][Math.floor(Math.random() * 4)], sz: 6 });
    } else if (fx === "petal" || fx === "snow") {
      if (Math.random() < 0.35) particles.push({ x: a.x + rx * 1.5, y: 230, vx: -60 - Math.random() * 60, vy: 90, life: 0.95, max: 0.95, color: fx === "snow" ? "#DFF8FF" : "#2A2430", sz: fx === "snow" ? 5 : 7 });
    } else if (Math.random() < 0.1) {
      spawnParticles(a.x + rx * 0.6, a.y + 90, col, 5, 240);
    }
  }

  function getSpriteRect(actor) {
    if (actor.npc && !actor.monsterKey) { // 마을 사람은 싸움 자세 대신 편히 선다
      const r = LOBBY.standing(actor.npc === "elder" ? "elder" : actor.skinId);
      if (r) return { img: r.img, sx: r.sx, sy: r.sy, sw: r.cell, sh: r.cell };
    }
    const vp = actor.state === "Victory" ? victoryPose(actor) : null;
    if (vp) {
      const vd = actor.monsterKey ? MONSTERS[actor.monsterKey] : getFighterDef(actor.skinId);
      return { img: images[vd.sheet], sx: (vd.type === "8frame" ? vp.col : vd.col) * 256, sy: vp.row * 256, sw: 256, sh: 256 };
    }
    const mon = actor.monsterKey ? MONSTERS[actor.monsterKey] : null;
    if (mon && mon.type !== "8frame") {
      const m = mon;
      const useRow2 = m.row2Hurt ? (actor.state === "Hurt") : (actor.state === "Attack" || actor.state === "Ultimate");
      return { img: images[m.sheet], sx: m.col * 256, sy: useRow2 ? 256 : 0, sw: 256, sh: 256 };
    }
    const def = mon || getFighterDef(actor.skinId);
    const img = images[def.sheet];
    if (def.type === "duo") {
      const useRow2 = (actor.state === "Attack" || actor.state === "Ultimate");
      return { img, sx: def.col * 256, sy: useRow2 ? 256 : 0, sw: 256, sh: 256 };
    }
    // 8-frame 4x2 animated sheet
    const mf = actor.m && actor.hp > 0 ? MOTION.frame(actor) : null;
    if (mf) {
      const extImg = mf.ext !== null && def.ext ? images[def.ext] : null;
      if (extImg && extImg.complete && extImg.naturalWidth > 0) return { img: extImg, sx: (mf.ext % 4) * 320, sy: (mf.ext >> 2) * 320, sw: 320, sh: 320 }; // 팔다리를 뻗은 자세가 들어가도록 칸이 더 크다
      return { img, sx: mf.base[0] * 256, sy: mf.base[1] * 256, sw: 256, sh: 256 };
    }
    let col = 0, row = 0;
    if (actor.state === "Windup") { col = 1; row = 1; }
    else if (actor.state === "Idle") { col = Math.floor(actor.stateTime * 3.5) % 2; row = 0; }
    else if (actor.state === "Walk") { const seq = [2, 0, 3]; col = seq[Math.floor(actor.stateTime * 9) % 3]; row = 0; }
    else if (actor.state === "Jump") { col = 0; row = 1; }
    else if (actor.state === "Attack" || actor.state === "Ultimate") { col = actor.stateTime < 0.08 ? 1 : 2; row = 1; }
    else if (actor.state === "Hurt") { col = 3; row = 1; }
    return { img, sx: col * 256, sy: row * 256, sw: 256, sh: 256 };
  }

  function spawnParticles(x, y, color, count = 8, speed = 260) {
    REPLAY.note("particles", x, y, color, count, speed);
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = speed * (0.4 + Math.random() * 0.85);
      particles.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp + 70, life: 0.26 + Math.random() * 0.22, max: 0.48, color, sz: 4 + Math.random() * 5 });
    }
  }

  function spawnStarburst(x, y, color, size = 46, rays = 8) {
    starbursts.push({ x, y, color, size, rays, rot: Math.random() * Math.PI, life: 0.16, max: 0.16 });
  }

  function addPopup(x, y, text, color = "#ECF4E4", big = false) {
    if (save.showDamage === false) return;
    const P = VISUAL.popup, body = tx(text), size = P.size[big ? 1 : 0] * 12, w = body.length * size * 0.56 + 8, h = size + 2;
    const side = popupSide = -popupSide; // 연속으로 맞으면 좌우로 번갈아 흩어진다
    let px = x + side * P.jitterX * (0.35 + Math.random() * 0.65);
    // 체력 바에 가리지 않는 높이까지만 올린다
    const top = Math.max(60, (view.oy - popupLimit() - 8) / view.zoom - P.rise - h);
    let py = Math.min(y + 120 + (Math.random() * 2 - 1) * P.jitterY, top);
    const hits = (qx, qy) => popups.some(p => p.w && p.life > p.max * P.fade && Math.abs(p.x - qx) < (p.w + w) / 2 && Math.abs(p.y - qy) < (p.h + h) / 2);
    // 아직 떠 있는 숫자와 겹치면 위아래로 반 줄씩, 좌우로 글자 폭만큼 옮기며 가까운 빈자리를 찾는다
    const baseX = px, baseY = py;
    for (let i = 1; i <= 36 && hits(px, py); i++) {
      const row = Math.floor(i / 3), q = baseY + h * 0.5 * Math.ceil(row / 2) * (row % 2 ? 1 : -1);
      if (q > top) continue;
      py = q; px = baseX + [0, -side, side][i % 3] * w * 0.9;
    }
    popups.push({ x: px, y: py, vy: P.rise / P.life, text: body, color, life: P.life, max: P.life, big, w, h });
  }

  function spawnDrop() {
    if (drops.length >= 2) return;
    const types = [
      { kind: "heal", label: "+35 HP", color: "#70A87A" },
      { kind: "ult",  label: "+40% 필살", color: "#C44E6C" },
      { kind: "coin", label: "+20 C", color: "#EEB25C" }
    ];
    const t = types[Math.floor(Math.random() * types.length)];
    drops.push({ x: (Math.random() * 2 - 1) * 340, y: 24, bob: 0, ...t });
  }

  function awardCoins(amount) {
    save.coins += amount;
    STATS.earn(amount);
    store.save();
    AUDIO.sfx("Coin");
    updateHUDText();
  }

  function recordWin() {
    save.stats.wins += 1;
    DAILY.win();
    save.stats.streak += 1;
    store.checkAchievements(t => { AUDIO.sfx("Achievement"); showBanner("업적 달성!", tx("[{0}] 칭호 해금!", tx(t.name)), 2.4); });
    store.save();
  }

  function pushAfterimage(a, colorOverride = null) {
    const spr = getSpriteRect(a);
    const def = a.monsterKey ? MONSTERS[a.monsterKey] : getFighterDef(a.skinId);
    afterimages.push({
      x: a.x, y: a.y, facing: a.facing, scale: a.scale,
      img: spr.img, sx: spr.sx, sy: spr.sy, sw: spr.sw, sh: spr.sh,
      color: colorOverride || (def ? def.vfx : "#EEB25C"),
      rot: a.m ? a.m.rot + a.m.lean * 0.5 : 0,
      life: 0.20, max: 0.20
    });
  }

  const elOf = a => MOTION.styleOf(a).el;
  // motion.js가 알려 주는 순간마다 이펙트와 소리를 붙인다
  function motionEvent(name, a) {
    const big = MOTION.styleOf(a).form === "heavy";
    if (name === "step") {
      FX.dust(a.x - a.facing * 14, 0, -a.facing, big ? 3 : 1, big ? 13 : 8);
      if (MOTION.tired(a)) FX.sweat(a);
    } else if (name === "land") { FX.wave(a.x, a.landHard ? 78 : 46); FX.dust(a.x, 0, 0, a.landHard ? 8 : 4); }
    else if (name === "getup") { FX.wave(a.x, 70); FX.dust(a.x, 0, 0, 7); AUDIO.sfx("GetUp"); }
    else if (name === "skid") FX.dust(a.x + a.facing * 22, 0, a.facing, 4);
    else if (name === "enter") { a.showEntry = true; if (!a.isDummy) FX.burst(a.x, 40, elOf(a), 5, 200); }
    else if (name === "arrive" && !a.isDummy) {
      if (big) { FX.smash(a.x, elOf(a)); AUDIO.sfx("Land"); } else { FX.wave(a.x, 90); FX.dust(a.x, 0, 0, 7); }
    } else if (name === "taunt") { FX.taunt(a); FX.burst(a.x + a.facing * 20, 110, elOf(a), 5, 150); AUDIO.sfx("Taunt"); }
  }

  // 세게 밀려 벽에 부딪힌 순간의 연출 (위치나 데미지는 그대로)
  function wallHit(a) {
    if (a.wallT > 0 || Math.abs(a.vx) < 200 || a.vx * a.x <= 0 || (a.x > STAGE_MIN_X && a.x < STAGE_MAX_X)) return;
    a.wallT = 0.6; FX.wall(a); AUDIO.sfx("WallHit");
    a.squashX = 0.72; a.squashY = 1.16;
    shake(9, Math.sign(a.vx), 0);
  }

  // 카메라 흔들림. (dx, dy)는 맞은 쪽이 날아가는 방향이고, 없으면 사방으로 떨린다. 더 센 흔들림이 남아 있으면 그대로 둔다
  const shakeLeft = () => (shakeTime > 0 && shakeDur > 0 ? shakeMag * Math.pow(shakeTime / shakeDur, COMBAT.SHAKE.curve) : 0);
  function shake(mag, dx = 0, dy = 0, time = COMBAT.sec(COMBAT.shakeFrames(mag))) {
    if (save.screenShake === false || mag < shakeLeft()) return;
    const len = Math.hypot(dx, dy) || 1;
    shakeTime = shakeDur = time; shakeMag = mag; shakeX = dx / len; shakeY = dy / len;
  }
  function shakeOffset() {
    const amp = save.screenShake === false ? 0 : shakeLeft();
    if (!amp) return [0, 0];
    const t = (shakeDur - shakeTime) * COMBAT.SHAKE.hz * Math.PI * 2, main = Math.cos(t), side = Math.sin(t * 1.7 + 1);
    if (!shakeX && !shakeY) return [main * amp * 0.7, side * amp * 0.7];
    const n = COMBAT.SHAKE.noise;
    return [(shakeX * main - shakeY * side * n) * amp, -(shakeY * main + shakeX * side * n) * amp];
  }

  // 맞거나 막아서 굳은 동안에는 공격, 점프, 대시를 할 수 없다
  // 맞은 결과에 따라 몸이 번쩍이는 색의 번호. 0은 흰색(정타, 기믹)
  const FLASH = { hit: 0, guard: 1, counter: 2, crit: 3 };
  const FLASH_COLORS = ["#FFFFFF", COMBAT.COLORS.guard, COMBAT.COLORS.counter, COMBAT.COLORS.crit];
  const isLocked = a => a.stun > 0 || a.blockLock > 0;
  // 공격의 후딜이 남았으면 맞힌 공격에서 이어지는 행동(COMBAT.CANCEL)만 할 수 있다
  const canCancel = (a, act) => a.contact && !!a.lastAct && COMBAT.CANCEL[a.lastAct].includes(act);
  const isReady = (a, act) => !isLocked(a) && (a.atkCd <= 0 || canCancel(a, act));

  // 아직 할 수 없는 행동은 잠깐 기억해 두었다가(COMBAT.BUFFER) 할 수 있게 되는 순간 한다. 마지막에 누른 것 하나만 기억한다
  function remember(a, kind) {
    a.bufKind = kind;
    a.bufT = COMBAT.sec(COMBAT.BUFFER) + (net && !net.host ? Math.min(0.2, NET.getRtt() / 1000) : 0); // 게스트는 맞았다는 소식이 늦게 온다
  }
  function tryMove(a, kind) {
    if (!a || paused || phase !== "Active" || a.hp <= 0 || a.heldBy) return;
    const ready = isReady(a, kind) && !a.holdVic && a.grabT <= 0 && (kind === "jump" ? a.jumpsUsed < 2 : a.dashCd <= 0);
    if (!ready) { remember(a, kind); return; }
    a.bufKind = null; a.bufT = 0;
    if (kind === "jump") doJump(a); else doDash(a);
  }
  function stepBuffer(a, dt) {
    if (a.guardWait) { // 굳었거나 공격하는 동안 누른 가드는 키를 누르고 있으면 풀리는 순간 올라간다
      if (!guardKey(a)) a.guardWait = 0;
      else if (!isLocked(a) && a.atkCd <= 0) { const at = a.guardWait; startGuard(a); if (a.guarding) { a.guardStart = at; a.guardWait = 0; } }
    }
    if (a.bufT <= 0) return;
    a.bufT -= dt;
    const k = a.bufKind;
    if (k === "jump" || k === "dash") { const left = a.bufT; tryMove(a, k); if (a.bufKind) a.bufT = left; }
    else if (k === "throw") { if (!isLocked(a) && a.atkCd <= 0 && a.y <= 4) { a.bufT = 0; performThrow(a); } }
    else if (isReady(a, k)) tryAttack(a, k);
  }

  // Human attack input: turns toward an enemy behind you and buffers early presses
  function tryAttack(a, kind) {
    if (!a || paused || phase !== "Active" || a.hp <= 0) return;
    if (mode === "Story" && a.isPlayer && STORY.press(kind)) return;
    if (a.isPlayer && LOBBY.press(kind)) return;
    if (a.heldBy) { if (kind === "light" && guardKey(a)) breakThrow(a.heldBy, a, true); return; }
    if (kind === "light" && guardKey(a) && a.y <= 4) { if (isLocked(a) || a.atkCd > 0) remember(a, "throw"); else performThrow(a); return; }
    if (kind === "ult" && a.ult < 100) return;
    if (!isReady(a, kind)) { remember(a, kind); return; }
    a.bufKind = null; a.bufT = 0;
    if (a.mx === 0) {
      const near = fighters.filter(f => f !== a && f.hp > 0 && f.team !== a.team && Math.abs(f.x - a.x) <= 130);
      if (near.length && !near.some(f => (f.x - a.x) * a.facing >= -26)) a.facing *= -1;
    }
    performAttack(a, kind);
  }

  // 콤보 숫자 아래에 이번 콤보의 데미지 합계와, 방금 맞힌 공격에 적용된 보정 비율을 보여 준다
  let comboDmg = 0, comboScaleNow = 100;
  function showComboInfo(dmg, scale) {
    const el = document.getElementById("combo-info");
    el.textContent = dmg ? `${t("comboDmg")} ${dmg}${scale < 100 ? ` · ${t("comboScale")} ${scale}%` : ""}` : "";
    el.classList.toggle("scaled", scale < 100);
  }

  // Combat Execution
  // quick: 돌진이나 순간이동 끝에 이어지는 공격. 선딜이 짧다
  function performAttack(atk, kind, quick = false) {
    if (phase !== "Active" || atk.hp <= 0 || !isReady(atk, kind) || atk.holdVic || atk.grabT > 0) return;
    if (kind === "ult" && atk.ult < 100) return;
    netSendAct(atk, kind);
    COMBO.press(kind, atk);

    const now = performance.now() / 1000;
    atk.guarding = false; atk.lastAct = kind; atk.contact = false; atk.aiLinked = false;
    atk.state = kind === "ult" ? "Ultimate" : "Windup"; // 필살기는 기를 모으는 자세가 따로 있다
    atk.stateTime = 0;
    atk.squashX = 0.94; atk.squashY = 1.05;
    const vfxCol = vfxOf(atk);
    const skills = atk.monsterKey ? null : SKILLS.get(atk.skinId);
    const skill = kind === "ult" ? (skills || SKILLS.get("Default")).ult : (kind === "heavy" && skills ? skills.heavy : null);

    if (kind === "light") {
      atk.lightAt = now;
      if (now > atk.comboReset) atk.comboStep = 0;
      atk.comboStep = (atk.comboStep % 3) + 1;
      atk.comboReset = now + 0.9;
      AUDIO.sfx("Whoosh");
    } else if (kind === "heavy") {
      AUDIO.sfx("WhooshHeavy");
      if (atk.isPlayer && tutActive && tutStep === 2) nextTutorialStep();
    } else if (kind === "ult") {
      atk.ult = 0;
      chromaFlash = 0.20; superFlash = 0.26;
      AUDIO.sfx("SuperFlash");
      AUDIO.sfx("Ultimate");
      showBanner("SUPER ART!", `${tx(atk.name)} · ${SKILLS.text(skill.name)}`, VISUAL.banner.seconds);
    }

    const mv = COMBAT.move(kind, atk.comboStep);
    const startup = quick ? Math.min(COMBAT.QUICK_STARTUP, mv.startup) : (skill && skill.startup) || mv.startup;
    const hits = skill ? skill.hits : [{ at: 0, dmg: mv.dmg, kbX: mv.knockback[0], kbY: mv.knockback[1] }];
    atk.atkCd = COMBAT.sec(COMBAT.total(mv, skill ? hits[hits.length - 1].at : 0) + startup - mv.startup);
    // startup + 1번째 틱에 판정이 시작된다. 그 전까지는 맞으면 끊긴다
    atk.swing = {
      kind, mv, skill, vfxCol, startup, chain: new Map(), t: 0, live: false, from: COMBAT.sec(startup + 1), inDash: atk.dashTimer > 0 || quick,
      hits: hits.map(h => ({ h, begun: false, until: h.at + COMBAT.sec(mv.active), hit: new Set() }))
    };
    atk.windCue = !atk.isPlayer && !atk.isP2Local && !atk.isRemote;
    if (kind === "ult") atk.invuln = Math.max(atk.invuln, COMBAT.sec(startup + 1)); // 필살기는 선딜 동안 맞지 않는다
    MOTION.attack(atk, kind);

    if (kind === "ult") {
      const ms = MOTION.styleOf(atk), def = atk.monsterKey ? MONSTERS[atk.monsterKey] : getFighterDef(atk.skinId);
      const def8 = def && def.type === "8frame";
      FX.ult(atk, ms.el, def ? images[def.sheet] : null, def8 ? [0, 0] : [def ? def.col || 0 : 0, 0], atk.name, vfxCol);
      AUDIO.sfx("Charge");
    } else if (kind === "heavy" && atk.move === "heavy") AUDIO.sfx("Uppercut");
    else if (atk.move === "finish" && MOTION.styleOf(atk).form === "fist") AUDIO.sfx("Kick");
    else if (atk.move === "dash") AUDIO.sfx("Slide");
  }

  const vfxOf = a => { const def = a.monsterKey ? MONSTERS[a.monsterKey] : getFighterDef(a.skinId); return def ? def.vfx : "#EEB25C"; };
  const inWindup = a => !!a.swing && !a.swing.live;
  function cancelSwing(a) { a.swing = null; a.windCue = false; }

  // 선딜이 끝나고 판정이 나오는 순간: 팔을 뻗는 그림, 궤적, 기술의 이동
  function releaseSwing(atk, sw) {
    const { kind, vfxCol } = sw, step = atk.comboStep, ms = MOTION.styleOf(atk);
    sw.live = true; atk.windCue = false;
    atk.state = kind === "ult" ? "Ultimate" : "Attack"; atk.stateTime = 0;
    atk.squashX = 1.18; atk.squashY = 0.88;
    if (kind !== "ult") MOTION.release(atk);
    spawnParticles(atk.x + atk.facing * 58, atk.y + 72, vfxCol, kind === "ult" ? 14 : 4, kind === "ult" ? 380 : 290);
    slashFX.push({
      x: atk.x + atk.facing * 86, y: atk.y + 74, dir: atk.facing,
      r: kind === "ult" ? 96 : (kind === "heavy" ? 68 : 44 + step * 5),
      color: vfxCol, life: 0.17, max: 0.17, form: ms.form, el: ms.el, up: kind === "heavy" || step === 2
    });
    if (kind === "ult" && sw.hits[0].h.fx !== "beam") { // 빔은 총구에 충격파 고리가 따로 있다
      ringFX.push({ x: atk.x + atk.facing * 62, y: atk.y + 72, r: 16, maxR: 185, color: vfxCol, life: 0.24, max: 0.24 });
    }
    if (sw.inDash && kind !== "ult") FX.dash(atk);
    if (ms.form === "heavy" && kind !== "light") FX.smash(atk.x + atk.facing * 78, ms.el);
    if (sw.skill) startSkillMove(atk, kind, sw.skill, vfxCol);
  }

  // 모두의 판정을 먼저 모은 뒤 한꺼번에 적용한다. 같은 틱에 서로 때리면 둘 다 맞고, 1P라서 먼저 맞히는 일이 없다
  function stepSwings(dt) {
    const landed = [];
    for (const a of fighters) {
      const sw = a.swing;
      if (!sw) continue;
      if (phase !== "Active" || a.hp <= 0 || a.stun > 0 || a.heldBy) { cancelSwing(a); continue; } // 맞거나 쓰러지면 끊긴다
      sw.t += dt;
      if (!sw.live) { if (sw.t < sw.from) continue; releaseSwing(a, sw); }
      const t = sw.t - sw.from;
      let left = false;
      for (const s of sw.hits) {
        if (t < s.h.at) { left = true; continue; }
        if (!s.begun) { s.begun = true; beginHit(a, sw, s); }
        else if (t > s.until) continue;
        left = true;
        if (net && !net.host) continue; // 온라인 판정은 호스트만 하고, 게스트는 결과를 받아 재생한다
        for (const vic of findVictims(a, sw, s)) {
          s.hit.add(vic);
          if (!sw.chain.has(vic)) { vic.chainN = vic.stun > 0 ? vic.chainN + 1 : 0; sw.chain.set(vic, vic.chainN); }
          landed.push([a, vic, hitOptions(a, vic, sw, s.h)]);
        }
      }
      if (!left) cancelSwing(a);
    }
    // 서로 동시에 때린 것은 카운터가 아니다. 보스는 카운터를 내지도 당하지도 않는다
    const open = landed.filter(([a, vic]) => !a.isBoss && isOpen(vic) && !landed.some(l => l[0] === vic && l[1] === a));
    for (const l of open) makeCounter(l[2]);
    for (const [a, vic, o] of landed) if (vic.hp > 0) resolveHit(a, vic, o);
  }

  // 파이터별 데미지 배율은 사람이 조작할 때만 적용한다. AI는 적과 아군 모두 난이도의 배율을 쓰고,
  // 온라인의 AI와 패턴이 정해진 히든 보스는 배율이 없다.
  function damagePower(a) {
    if (!a.monsterKey && (a.isPlayer || a.isP2Local || a.isRemote)) return SKILLS.get(a.skinId).power;
    return net || a.hidden ? 1 : (a.monsterKey && !a.isBoss ? aiLevel().mob : aiLevel().dmg) * a.pow;
  }
  function passiveOf(a) {
    return (!a.monsterKey && SKILLS.get(a.skinId).passive) || {};
  }

  function nearestFoe(a, reach) {
    let best = null, bestD = reach;
    for (const f of fighters) {
      if (f === a || f.hp <= 0 || (f.team === a.team && !f.isDummy)) continue;
      const d = Math.abs(f.x - a.x);
      if (d <= bestD) { bestD = d; best = f; }
    }
    return best;
  }

  function startSkillMove(atk, kind, skill, vfxCol) {
    const mv = skill.move;
    if (mv && mv.type === "lunge") {
      atk.dashTimer = mv.time; atk.vx = atk.facing * mv.spd;
      if (kind === "ult") atk.invuln = Math.max(atk.invuln, mv.time);
    } else if (mv && mv.type === "recoil") {
      atk.vx = -atk.facing * 120;
    } else if (mv && mv.type === "rise") {
      atk.vy = mv.vy; atk.y = Math.max(atk.y, 5); atk.jumpsUsed = Math.max(atk.jumpsUsed, 1);
      atk.invuln = Math.max(atk.invuln, 0.25);
    } else if (mv && mv.type === "blink") {
      const foe = nearestFoe(atk, mv.reach);
      if (foe) {
        const dir = foe.x >= atk.x ? 1 : -1;
        AUDIO.sfx("Blink");
        pushAfterimage(atk);
        spawnParticles(atk.x, atk.y + 80, vfxCol, 20, 320);
        atk.x = Math.max(STAGE_MIN_X, Math.min(STAGE_MAX_X, foe.x + dir * 72));
        atk.y = foe.y; atk.vy = 0;
        atk.facing = foe.x >= atk.x ? 1 : -1;
        atk.invuln = Math.max(atk.invuln, 0.2);
        spawnParticles(atk.x, atk.y + 80, vfxCol, 20, 320);
        if (net && atk.isPlayer) { net.warpSeq = net.actSeq; net.hist.clear(); }
      }
    }
  }

  const FX_SOUND = { beam: "Beam", pillar: "Flame", bolt: "Bolt", ice: "Ice", slash: "Slash", cross: "Slash" };
  function strikeFx(atk, h, seekFoe, color) {
    const f = atk.facing, x = atk.x, y = atk.y + 74;
    if (FX_SOUND[h.fx]) AUDIO.sfx(FX_SOUND[h.fx]);
    if (h.fx === "beam") beams.push({ x: x + f * 52, y, dir: f, len: h.range, color, life: 0.30, max: 0.30 });
    else if (h.fx === "pillar") beams.push({ x: x + f * 60, y: 0, dir: f, color, life: 0.36, max: 0.36, kind: "pillar" });
    else if (h.fx === "bolt") {
      beams.push({ x: seekFoe ? seekFoe.x : x + f * 160, y: 0, dir: f, color, life: 0.24, max: 0.24, kind: "bolt", seed: Math.random() * 100 });
      lightningFlash = Math.max(lightningFlash, 0.12);
    } else if (h.fx === "wave") beams.push({ x: x + f * (h.range + 30), y: 0, dir: -f, len: h.range, color, life: 0.42, max: 0.42, kind: "wave" });
    else if (h.fx === "splash") {
      beams.push({ x: x + f * 70, y: 0, dir: f, color, life: 0.5, max: 0.5, kind: "splash" });
      spawnParticles(x + f * 70, 20, color, 26, 480); spawnParticles(x + f * 70, 20, "#FFFFFF", 12, 380);
    } else if (h.fx === "ice") beams.push({ x: x + f * 40, y: 0, dir: f, len: h.range, color, life: 0.70, max: 0.70, kind: "ice" });
    else if (h.fx === "slash" || h.fx === "cross") {
      slashFX.push({ x: x + f * 95, y: y + (Math.random() - 0.5) * 40, dir: f, r: h.fx === "cross" ? 108 : 78, color, life: 0.22, max: 0.22, cross: h.fx === "cross", ...MOTION.styleOf(atk) });
    }
  }

  // 타격 하나가 시작되는 순간의 연출
  function beginHit(atk, sw, s) {
    const h = s.h;
    if (h.at > 0) { atk.state = sw.kind === "ult" ? "Ultimate" : "Attack"; atk.stateTime = 0.08; AUDIO.sfx("WhooshHeavy"); }
    s.foe = h.seek ? nearestFoe(atk, h.range) : null;
    if (sw.kind === "ult") MOTION.swing(atk);
    if (h.fx) strikeFx(atk, h, s.foe, sw.vfxCol);
  }

  function findVictims(atk, sw, s) {
    const box = s.h.seek ? null : COMBAT.hitbox(atk, sw.mv, s.h);
    return fighters.filter(vic => vic !== atk && vic.hp > 0 && vic.invuln <= 0 && !s.hit.has(vic) && (vic.team !== atk.team || vic.isDummy) &&
      (box ? COMBAT.overlap(box, COMBAT.hurtbox(vic)) : vic === s.foe));
  }

  function hitOptions(atk, vic, sw, h) {
    const { kind, mv } = sw, n = sw.chain.get(vic);
    const o = {
      dmg: Math.max(1, Math.round(h.dmg * damagePower(atk) * COMBAT.comboScale(n))), kbX: h.kbX, kbY: h.kbY, breaksGuard: kind !== "light",
      hitSt: COMBAT.sec(mv.hitstopMulti && h.dmg < 20 ? mv.hitstopMulti : mv.hitstop), sh: mv.shake, kind, vfxCol: sw.vfxCol,
      stun: COMBAT.sec(COMBAT.comboStun(mv.hitstun, n)), lock: COMBAT.sec(mv.blockstun), n
    };
    if (h.pull) o.kbX = Math.round((72 - (vic.x - atk.x) * atk.facing) * 9.6); // 바로 앞까지 끌어온다
    for (const k of ["freeze", "slow", "burn", "drain", "unblock"]) if (h[k]) o[k] = h[k];
    return o;
  }

  // 카운터: 상대가 공격을 꺼내는 중이거나, 아무도 맞히지 못한 공격의 빈틈에 있을 때
  const isOpen = v => !v.isBoss && !v.hidden && !v.isDummy && v.stun <= 0 && v.atkCd > 0 && !!v.lastAct && !v.contact && !v.guarding;
  function makeCounter(o) {
    const c = COMBAT.COUNTER;
    o.counter = true; o.dmg = Math.round(o.dmg * c.dmg); o.stun += c.hitstun / COMBAT.FPS;
  }

  function clearStatus(f) { f.frozen = 0; f.slow = 0; f.burn = 0; f.burnAcc = 0; }

  function stepStatus(a, dt) {
    a.frozen = a.stun > 0 ? Math.max(0, a.frozen - dt) : 0;
    a.slow = Math.max(0, a.slow - dt);
    if (a.slow > 0 && Math.random() < 0.2) particles.push({ x: a.x + (Math.random() - 0.5) * 60, y: a.y + 10 + Math.random() * 90, vx: 0, vy: 10, life: 0.4, max: 0.4, color: "#BFF3FF", sz: 5 });
    if (a.burn <= 0 || a.hp <= 0) return;
    a.burn = Math.max(0, a.burn - dt); a.burnAcc += dt;
    if (Math.random() < 0.5) particles.push({ x: a.x + (Math.random() - 0.5) * 60, y: a.y + 20 + Math.random() * 80, vx: 0, vy: 130, life: 0.35, max: 0.35, color: Math.random() < 0.5 ? "#FF8A38" : "#FFD978", sz: 6 });
    if (a.burnAcc >= 0.5 && phase === "Active") {
      a.burnAcc -= 0.5;
      // 화상만으로는 쓰러지지 않는다. 온라인에서는 호스트의 체력이 기준이다.
      if (!net || net.host) a.hp = Math.max(1, a.hp - 2);
      STATS.hurt(a, 2);
      addPopup(a.x, a.y + 60, "-2", "#FF8A38", false);
    }
  }

  const BOSS_POISE = 1.9; // 보스가 휘청인 뒤 강공격을 버티는 시간(초)

  function resolveHit(atk, vic, o) {
    const now = performance.now() / 1000;
    const hitX = vic.x - atk.facing * Math.min(24, Math.abs(vic.x - atk.x) * 0.5); // 맞은 쪽에서 터져야 공격 동작이 가려지지 않는다
    const hitY = Math.max(atk.y, vic.y) + 68;
    if (!o.roll) {
      o.roll = {
        guard: vic.guarding,
        parry: now - vic.guardStart <= 0.18 && now >= vic.parryCd,
        crit: o.kind !== "throw" && !(vic.guarding && o.kind === "ult") && Math.random() < (passiveOf(atk).crit || 0.18)
      };
      if (net) o.hp = vic.hp; // 게스트가 맞기 직전의 체력을 똑같이 두고 계산해 KO와 기록이 어긋나지 않게 한다
      if (net) NET.send({ k: "hit", a: atk.seat, v: vic.seat, f: atk.facing, o });
    }

    if (vic.guarding && o.kind !== "ult" && !o.unblock) {
      if (o.roll.parry) {
        // PERFECT PARRY!
        vic.parryCd = now + 0.55;
        vic.ult = Math.min(100, vic.ult + 28);
        atk.stun = COMBAT.sec(COMBAT.PARRY.stun); atk.state = "Hurt"; atk.stateTime = 0;
        cancelSwing(atk); atk.aiTele = 0; atk.aiPat = null; atk.aiChain = 0; atk.again = false;
        atk.vx = -atk.facing * 340;
        hitstop = COMBAT.sec(COMBAT.PARRY.hitstop); shake(COMBAT.PARRY.shake, -atk.facing); chromaFlash = 0.14;
        AUDIO.sfx("Parry");
        spawnStarburst(hitX, hitY, "#A8F4FF", 78, 8);
        FX.parry(hitX, hitY); MOTION.hurt(atk, true);
        ringFX.push({ x: hitX, y: hitY, r: 14, maxR: 135, color: "#A8F4FF", life: 0.25, max: 0.25 });
        spawnParticles(hitX, hitY, "#A8F4FF", 18, 360);
        addPopup(hitX, hitY, "PARRY!", "#A8F4FF", true);
        STATS.parry(vic);
        if (vic.isPlayer) {
          save.stats.parries += 1;
          DAILY.parry();
          store.checkAchievements(t => { AUDIO.sfx("Achievement"); showBanner("업적 달성!", tx("[{0}] 칭호 해금!", tx(t.name)), 2.4); });
          store.save();
        }
        return;
      }
      if (o.breaksGuard) {
        vic.guarding = false; vic.stun = COMBAT.sec(COMBAT.GUARD_BREAK_STUN);
        AUDIO.sfx("GuardBreak");
        FX.shatter(hitX, hitY);
        spawnStarburst(hitX, hitY, "#EEB25C", 64, 6);
        addPopup(hitX, hitY, "GUARD BREAK!", "#EEB25C", true);
      } else {
        const reduced = Math.max(1, Math.round(o.dmg * COMBAT.CHIP));
        vic.blockLock = o.lock || 0;
        vic.hp = Math.max(0, vic.hp - reduced);
        STATS.guard(atk, vic, reduced);
        vic.vx = atk.facing * o.kbX * 0.35;
        vic.flash = 0.12; vic.flashCol = FLASH.guard;
        hitstop = Math.max(hitstop, COMBAT.sec(COMBAT.GUARD.hitstop)); shake(COMBAT.GUARD.shake, atk.facing);
        AUDIO.sfx("Guard");
        FX.guard(vic.x + vic.facing * 34, hitY, vic.facing); MOTION.block(vic);
        addPopup(hitX, hitY, `-${reduced}`, COMBAT.COLORS.guard, false);
        return;
      }
    }

    // Hidden boss has super armor: only a parry can stagger it
    const armor = vic.hidden ? { stun: vic.stun, state: vic.state, stateTime: vic.stateTime, vx: vic.vx, vy: vic.vy } : null;
    const isCrit = o.roll.crit, tone = o.counter ? "counter" : (isCrit ? "crit" : "hit"), toneCol = COMBAT.COLORS[tone];
    if (o.n !== undefined) vic.chainN = o.n; // 온라인 게스트도 공중 콤보를 똑같이 계산한다
    const finalDmg = Math.max(1, Math.round((isCrit ? Math.round(o.dmg * COMBAT.CRIT.mult) : o.dmg) * (passiveOf(vic).guard || 1)));
    COMBO.hit(o.kind, atk, vic);
    vic.hp = Math.max(0, vic.hp - finalDmg);
    STATS.hit(atk, vic, finalDmg, o.kind, isCrit);
    if (atk.lastAct === o.kind) atk.contact = true; // 맞았으니 후딜을 캔슬할 수 있다
    AUDIO.sfx(o.kind === "light" ? "PunchLight" : "PunchHeavy");
    vic.flash = 0.13; vic.flashCol = FLASH[tone];
    // Bosses always shrug off light hits, golems do while winding up; heavies still interrupt golems
    const armored = o.kind === "light" && vic.hp > 0 && (vic.isBoss || (vic.monsterKey === "EnemyMelee" && (vic.aiTele > 0 || inWindup(vic))));
    // 보스는 기술을 준비하는 동안과 한 번 휘청인 직후에는 강공격으로 끊기지 않는다 (패링과 필살기에는 휘청인다)
    const held = o.kind === "heavy" && !o.freeze && vic.isBoss && !vic.hidden && vic.hp > 0 && (vic.aiTele > 0 || inWindup(vic) || vic.leapT > 0 || vic.poise > 0);
    if (!armored && !held) {
      if (vic.isBoss) { vic.poise = BOSS_POISE; vic.leapT = 0; }
      vic.vx = atk.facing * o.kbX * (isCrit ? 1.18 : 1); vic.kbT = COMBAT.KNOCKBACK.burst;
      // Air-juggle boost if opponent is already airborne!
      if (vic.y > 16) vic.vy = Math.max(vic.vy, COMBAT.juggleLift(vic.chainN));
      if (o.kbY > 0) vic.vy = Math.max(vic.vy, vic.isBoss ? o.kbY * 0.4 : o.kbY);
      vic.stun = o.freeze || o.stun || COMBAT.sec(COMBAT.MOVES[o.kind === "heavy" ? "heavy" : "light1"].hitstun);
      cancelSwing(vic); vic.blockLock = 0;
      vic.atkCd = Math.min(vic.atkCd, vic.stun); // 끊긴 공격의 후딜은 남지 않는다
      if (o.kind === "throw") vic.invuln = 0.55; // 던져진 뒤에는 잠깐 추가 공격을 받지 않는다
      vic.frozen = o.freeze || 0;
      vic.state = "Hurt"; vic.stateTime = 0;
      vic.lunge = 0; vic.lungeAtk = null;
      if (!vic.isBoss) { vic.aiTele = 0; vic.aiPat = null; vic.aiChain = 0; vic.aiReact = true; vic.aiHits += 1; }
    }
    if (!vic.hidden) vic.slow = Math.max(vic.slow, o.slow || 0);
    if (o.burn) vic.burn = Math.max(vic.burn, o.burn);
    if (o.drain) {
      const heal = Math.min(atk.maxHp - atk.hp, Math.round(finalDmg * o.drain));
      if (heal > 0) { atk.hp += heal; addPopup(atk.x, atk.y + 70, `+${heal}`, "#70A87A", false); }
    }
    vic.squashX = 1.28; vic.squashY = 0.74;
    if (armor && vic.hp > 0) { Object.assign(vic, armor); vic.frozen = 0; vic.squashX = 1.08; vic.squashY = 0.94; }
    if (!armor && !armored && !held) MOTION.hurt(vic, isCrit || o.kind !== "light");
    FX.hit(hitX, hitY, atk.facing, elOf(atk), { kind: o.kind, crit: isCrit, counter: !!o.counter });
    if (o.counter) pushAfterimage(vic, VISUAL.counter.colors[2]);
    camZoom = Math.max(camZoom, isCrit || o.kind === "ult" ? 1.09 : 1.04);

    if (o.kind !== "ult") {
      atk.ult = Math.min(100, atk.ult + Math.round((o.kind === "heavy" ? 18 : 11) * (passiveOf(atk).gauge || 1)));
      vic.ult = Math.min(100, vic.ult + Math.round(8 * (passiveOf(vic).gauge || 1)));
    }

    if (isCrit) AUDIO.sfx("Crit");
    const extra = k => (isCrit ? COMBAT.CRIT[k] : 0) + (o.counter ? COMBAT.COUNTER[k] : 0);
    hitstop = Math.max(hitstop, Math.min(COMBAT.sec(COMBAT.HITSTOP_MAX), o.hitSt + extra("hitstop") / COMBAT.FPS));
    shake(o.sh + extra("shake"), atk.facing * Math.max(60, Math.abs(o.kbX)), o.kbY);
    if (save.hitFlash !== false && !o.counter && (isCrit || o.kind === "heavy" || o.kind === "ult")) chromaFlash = 0.12;
    addPopup(hitX, hitY, isCrit ? `CRIT -${finalDmg}!` : `-${finalDmg}`, toneCol, isCrit || o.counter || o.kind !== "light");
    if (o.counter) addPopup(hitX, hitY + 34, "COUNTER!", toneCol, true);

    if (atk.isPlayer) {
      if (tutActive && tutStep === 4 && o.kind === "throw") nextTutorialStep();
      if (tutActive && tutStep === 1 && vic.isDummy) {
        tutHits += 1;
        updateTutorialUI();
        if (tutHits >= 3) nextTutorialStep();
      }
      comboDmg = (comboCount ? comboDmg : 0) + finalDmg; comboScaleNow = Math.round(COMBAT.comboScale(o.n || 0) * 100);
      comboCount += 1; comboTimer = 2.1;
      const rank = { 5: "GOOD!", 10: "GREAT!!", 15: "AMAZING!!", 20: "UNSTOPPABLE!!!" }[comboCount];
      if (rank) { addPopup(atk.x, atk.y + 78, rank, "#FFD978", true); FX.burst(atk.x, atk.y + 90, "gold", 14, 360); }
      if (!vic.isDummy) DAILY.hit(isCrit, comboCount);
      if (comboCount > save.stats.maxCombo) {
        save.stats.maxCombo = comboCount;
        store.checkAchievements(t => { AUDIO.sfx("Achievement"); showBanner("업적 달성!", tx("[{0}] 칭호 해금!", tx(t.name)), 2.4); });
        store.save();
      }
      const cb = document.getElementById("combo-box");
      cb.style.display = "block";
      const comboEl = document.getElementById("combo-num");
      comboEl.textContent = String(comboCount); showComboInfo(comboDmg, comboScaleNow);
      if (comboEl.animate) comboEl.animate([{ transform: "scale(1.7)" }, { transform: "scale(1)" }], 140);

      if (vic.isDummy) {
        dummyComboHits += 1; dummyComboDmg += finalDmg; dummyHideTimer = 4.5;
        if (dummyComboHits > dummyBestHits) dummyBestHits = dummyComboHits;
        if (dummyComboDmg > dummyBestDmg) dummyBestDmg = dummyComboDmg;
        document.getElementById("train-stats").style.display = "block";
        document.getElementById("ts-dmg").textContent = tx("콤보 데미지: {0} (최고 {1})", dummyComboDmg, dummyBestDmg);
        document.getElementById("ts-combo").textContent = tx("현재 {0} HIT · 최대 {1} HIT", dummyComboHits, dummyBestHits);
      }
    }

    if (vic.hp <= 0 && !vic.isDummy) {
      DAILY.ko(!!atk.isPlayer, o.kind, vic.isBoss);
      slowMo = 0.65; shake(20, atk.facing * 520, 380); chromaFlash = 0.22;
      vic.vy = Math.max(vic.vy, 380);
      vic.vx = atk.facing * 520;
      AUDIO.sfx("KO");
      FX.finish(vic.x, vic.y + 70, elOf(atk));
    }
  }

  // ---- 잡기 ----------------------------------------------------------------
  // 가드를 누른 채 평타. 가드와 패링을 뚫지만 닿기까지 시간이 걸려 공격, 점프, 대시에는 진다.
  // 잡힌 쪽은 던져지기 전에 같은 키를 누르면 풀 수 있다. 온라인에서는 호스트가 잡기와 풀기를 정한다.
  const GRAB = { start: COMBAT.sec(COMBAT.THROW.startup), range: COMBAT.THROW.range, hold: COMBAT.sec(COMBAT.THROW.hold), dmg: COMBAT.THROW.dmg, whiff: COMBAT.sec(COMBAT.THROW.whiff), rest: COMBAT.sec(COMBAT.THROW.recovery) };
  const guardKey = a => (a.isPlayer ? held("p1", "guard") || touchActs.guard : !!a.isP2Local && held("p2", "guard")) || a.gpGuard;

  function performThrow(a) {
    if (paused || phase !== "Active" || a.hp <= 0 || isLocked(a) || a.atkCd > 0 || a.y > 4 || a.holdVic || a.grabT > 0) return;
    netSendAct(a, "throw");
    cancelSwing(a);
    a.lastAct = "throw"; a.contact = false;
    a.guarding = false; a.bufT = 0; a.lunge = 0; a.dashTimer = 0;
    a.state = "Attack"; a.stateTime = 0; a.atkCd = GRAB.whiff; a.grabT = GRAB.start;
    a.squashX = 1.12; a.squashY = 0.92;
    AUDIO.sfx("Whoosh");
    MOTION.attack(a, "throw");
  }
  function throwTarget(a) {
    let best = null, bestD = GRAB.range;
    for (const f of fighters) {
      if (f === a || f.hp <= 0 || (f.team === a.team && !f.isDummy) || f.isBoss || f.hidden) continue;
      if (f.stun > 0 || f.invuln > 0 || f.y > 16 || f.heldBy || f.holdVic) continue;
      const dx = (f.x - a.x) * a.facing;
      if (dx > -20 && dx <= bestD) { bestD = dx; best = f; }
    }
    return best;
  }
  function startHold(a, v) {
    const human = v.isPlayer || v.isP2Local || v.isRemote;
    a.grabT = 0; a.holdVic = v; v.heldBy = a; v.grabT = 0; cancelSwing(v); v.blockLock = 0;
    a.holdT = GRAB.hold + (net && (v.isRemote || (v.isPlayer && !net.host)) ? Math.min(0.2, NET.getRtt() / 1000) : 0);
    a.vx = v.vx = 0;
    v.guarding = false; v.aiGuard = 0; v.aiTele = 0; v.aiPat = null; v.lunge = 0; v.lungeAtk = null; v.dashTimer = 0; v.bufT = 0;
    v.aiTech = !human && !v.monsterKey && Math.random() < aiLevel().tech ? 0.05 + Math.random() * 0.15 : 0;
    MOTION.hurt(v, true);
    AUDIO.sfx("Guard");
    spawnParticles((a.x + v.x) / 2, 80, "#ECF4E4", 8, 200);
    if (v.isPlayer || v.isP2Local) addPopup(v.x, 70, CONTROLS.fill(tx(v.isPlayer ? "{guard}+{light} 풀기!" : "{2guard}+{2light} 풀기!")), "#FFD978", true);
    if (net && net.host) NET.send({ k: "grab", a: a.seat, v: v.seat, f: a.facing * net.flip });
  }
  function releaseHold(a) {
    if (a.holdVic) a.holdVic.heldBy = null;
    a.holdVic = null; a.holdT = 0;
  }
  function breakThrow(a, v, asked) {
    if (a.holdVic !== v) return;
    if (asked && net && !net.host) { netSendAct(v, "tech"); return; }
    if (net && net.host) NET.send({ k: "tech", a: a.seat, v: v.seat });
    releaseHold(a);
    const dir = v.x >= a.x ? 1 : -1;
    for (const [f, s] of [[a, -dir], [v, dir]]) { f.vx = s * 520; f.stun = 0.2; f.state = "Hurt"; f.stateTime = 0; f.atkCd = 0; MOTION.hurt(f, false); }
    AUDIO.sfx("Parry");
    const x = (a.x + v.x) / 2;
    spawnStarburst(x, 78, "#A8F4FF", 50, 7);
    ringFX.push({ x, y: 78, r: 12, maxR: 96, color: "#A8F4FF", life: 0.22, max: 0.22 });
    addPopup(x, 90, tx("잡기 풀기!"), "#A8F4FF", true);
  }
  function finishThrow(a, v) {
    const mx = a.isRemote ? a.rem.mx : (a.isPlayer || a.isP2Local ? a.mx : 0);
    releaseHold(a);
    if (mx * a.facing < 0) { a.facing *= -1; if (a.rem) a.rem.facing = a.facing; } // 반대쪽을 누르고 있으면 뒤로 던진다
    v.stun = 0; v.x = Math.max(STAGE_MIN_X, Math.min(STAGE_MAX_X, a.x + a.facing * 44));
    a.state = "Attack"; a.stateTime = 0; a.atkCd = GRAB.rest;
    MOTION.attack(a, "toss");
    const def = a.monsterKey ? MONSTERS[a.monsterKey] : getFighterDef(a.skinId);
    resolveHit(a, v, { dmg: Math.round(GRAB.dmg * damagePower(a)), kbX: COMBAT.THROW.knockback[0], kbY: COMBAT.THROW.knockback[1], hitSt: COMBAT.sec(COMBAT.THROW.hitstop), sh: COMBAT.THROW.shake, stun: COMBAT.sec(COMBAT.THROW.hitstun), kind: "throw", vfxCol: def ? def.vfx : "#EEB25C" });
  }
  function stepThrows(dt) {
    for (const a of fighters) {
      if (a.grabT > 0) {
        if (a.stun > 0 || a.hp <= 0 || phase !== "Active") { a.grabT = 0; continue; }
        a.grabT -= dt;
        if (a.grabT > 0 || (net && !net.host)) continue;
        a.grabT = 0;
        const v = throwTarget(a);
        if (!v) continue;
        const both = v.grabT > 0; // 서로 잡으면 둘 다 풀린다
        startHold(a, v);
        if (both) breakThrow(a, v);
      }
      const v = a.holdVic;
      if (!v) continue;
      if (phase !== "Active" || a.hp <= 0 || v.hp <= 0 || a.stun > 0 || !fighters.includes(v)) { releaseHold(a); continue; }
      a.holdT -= dt;
      if (v.aiTech > 0 && (v.aiTech -= dt) <= 0) { breakThrow(a, v); continue; }
      if (a.holdT <= 0) {
        if (!net || net.host) { finishThrow(a, v); continue; }
        if (a.holdT < -0.8) { releaseHold(a); continue; } // 호스트의 결과를 기다린다
      }
      a.state = "Attack"; a.stateTime = 0.05; a.atkCd = Math.max(a.atkCd, 0.1); a.vx = 0;
      v.state = "Hurt"; v.stun = Math.max(v.stun, 0.1); v.vx = 0; v.vy = 0; v.y = 0;
      v.facing = -a.facing;
      v.x = Math.max(STAGE_MIN_X, Math.min(STAGE_MAX_X, a.x + a.facing * 54));
    }
  }

  // 점프나 대시로 캔슬하면 남은 판정과 후딜을 버린다
  function dropSwing(a) { cancelSwing(a); a.atkCd = 0; a.contact = false; }

  function doJump(a) {
    if (paused || phase !== "Active" || a.hp <= 0 || !isReady(a, "jump") || a.holdVic || a.grabT > 0 || a.jumpsUsed >= 2) return;
    netSendAct(a, "jump");
    COMBO.jump(a);
    dropSwing(a);
    if (tutActive && tutStep === 0 && a.isPlayer) {
      tutJumped = true;
      updateTutorialUI();
      if (tutMoved && tutJumped) nextTutorialStep();
    }
    a.jumpsUsed += 1;
    a.vy = a.jumpsUsed === 1 ? JUMP_VEL : JUMP_VEL * 0.94;
    MOTION.jump(a);
    a.squashX = 0.82; a.squashY = 1.24;
    a.state = "Jump"; a.stateTime = 0;
    AUDIO.sfx("Jump");
    ringFX.push({ x: a.x, y: a.y + 8, r: 8, maxR: 46, color: "#E4F0DC", life: 0.16, max: 0.16 });
    spawnParticles(a.x, a.y + 6, "#E4F0DC", 7, 170);
  }

  function doDash(a) {
    if (paused || phase !== "Active" || a.hp <= 0 || !isReady(a, "dash") || a.dashCd > 0 || a.holdVic || a.grabT > 0) return;
    netSendAct(a, "dash");
    COMBO.dash(a);
    dropSwing(a);
    if (tutActive && tutStep === 2 && a.isPlayer) nextTutorialStep();
    a.dashTimer = 0.16; a.invuln = 0.16; a.dashCd = 0.85; a.somersault = 0;
    a.vx = a.facing * DASH_SPD;
    a.squashX = 1.25; a.squashY = 0.82;
    AUDIO.sfx("Dash");
    FX.dash(a);
    spawnParticles(a.x - a.facing * 24, a.y + 40, "#E4F0DC", 8, 200);
  }

  function startGuard(a) {
    if (!a || paused || phase !== "Active" || a.hp <= 0 || a.holdVic || a.grabT > 0) return;
    if (!a.guarding) {
      const now = performance.now() / 1000;
      // 두 키를 함께 눌렀는데 평타가 한발 먼저 들어온 경우도 잡기로 본다
      if ((a.isPlayer || a.isP2Local) && now - a.lightAt < 0.07 && a.y <= 4 && a.stun <= 0 && !a.contact) { a.lightAt = 0; a.atkCd = 0; performThrow(a); return; }
      if (isLocked(a) || a.atkCd > 0) { a.guardWait = a.guardWait || now; return; } // 후딜이 끝나면 올라간다 (stepBuffer)
      a.guarding = true;
      a.guardStart = a.rem && a.rem.held ? now - 1 : now; // 미리 누르고 있던 가드로는 패링이 되지 않는다
      if (a.isPlayer && tutActive && tutStep === 3) nextTutorialStep();
    }
  }

  // Victory Pose + Quote
  function startVictory(team, withQuote = true) {
    const winners = fighters.filter(f => f.team === team && f.hp > 0 && !f.isDummy);
    if (winners.length === 0) return;
    for (const w of winners) { w.winPose = true; w.winT = 0; w.guarding = false; }
    telegraphs = [];
    winFocus = winners.find(f => f.isPlayer) || winners.find(f => f.isBoss) || winners[0];
    if (withQuote) scheduleMatch(() => showWinQuote(winFocus), 750);
  }

  function showWinQuote(a) {
    if (!a || !LINES) return;
    const id = a.monsterKey || a.skinId;
    drawActorPortrait(document.getElementById("wq-cv"), a.skinId, a.monsterKey, false);
    document.getElementById("wq-tag").textContent = LINES.ui("winner");
    document.getElementById("wq-name").textContent = LINES.name(id) || a.name;
    document.getElementById("wq-text").textContent = `“${LINES.quote(id)}”`;
    document.getElementById("wq-hint").textContent = LINES.ui("skip");
    document.getElementById("win-quote").classList.add("open");
    quoteShownAt = performance.now();
  }

  function hideWinQuote() {
    document.getElementById("win-quote").classList.remove("open");
    quoteShownAt = 0;
  }

  // Leave the result screen after ms, or earlier when the quote is skipped
  function endMatch(fn, ms) {
    matchEndFn = fn;
    scheduleMatch(finishMatchEnd, ms);
  }
  function finishMatchEnd() {
    const fn = matchEndFn;
    matchEndFn = null;
    clearMatchTimers();
    hideWinQuote();
    if (fn) fn();
  }
  function skipWinQuote() {
    if (!quoteShownAt || !matchEndFn || performance.now() - quoteShownAt < 450) return;
    AUDIO.sfx("Click");
    finishMatchEnd();
  }
  document.getElementById("win-quote").onclick = skipWinQuote;

  // Mode Setup
  function clearArena() {
    OUTRO.stop();
    REPLAY.end();
    clearMatchTimers();
    setPaused(false);
    AUDIO.hushVoice();
    winFocus = null; matchEndFn = null; stageOverride = null;
    GIMMICK.reset();
    hideWinQuote();
    fighters = []; particles = []; popups = []; telegraphs = []; drops = [];
    afterimages = []; slashFX = []; ringFX = []; starbursts = []; beams = []; FX.clear();
    comboCount = 0; comboTimer = 0; slowMo = 0; hitstop = 0; shakeTime = 0; chromaFlash = 0; superFlash = 0; camZoom = 1;
    document.getElementById("combo-box").style.display = "none";
    document.getElementById("vs-overlay").classList.remove("open");
    document.getElementById("cutscene-overlay").classList.remove("open");
    csActive = false; csCb = null;
  }

  function snapCamera() {
    const p1 = fighters.find(f => f.isPlayer);
    if (p1 && mode === "Lobby") { LOBBY.view(canvas.width, canvas.height, deckH); camX = LOBBY.focus(p1); return; }
    const other = fighters.find(f => !f.isPlayer && f.hp > 0);
    if (p1 && other) camX = (p1.x + other.x) * 0.5;
    else if (p1) camX = p1.x * 0.65;
    else camX = 0;
  }

  function clearTutorialHighlights() {
    document.querySelectorAll(".cab-btn.tut-hl").forEach(b => b.classList.remove("tut-hl"));
  }

  function syncTutorialHighlights() {
    clearTutorialHighlights();
    if (!tutActive) return;
    if (tutStep === 0) {
      ["btn-left", "btn-right", "btn-sp"].forEach(id => document.getElementById(id)?.classList.add("tut-hl"));
    } else if (tutStep === 1) {
      document.getElementById("btn-j")?.classList.add("tut-hl");
    } else if (tutStep === 2) {
      ["btn-k", "btn-sh"].forEach(id => document.getElementById(id)?.classList.add("tut-hl"));
    } else if (tutStep === 3) {
      document.getElementById("btn-f")?.classList.add("tut-hl");
    } else if (tutStep === 4) {
      ["btn-f", "btn-j"].forEach(id => document.getElementById(id)?.classList.add("tut-hl"));
    }
  }

  // Retro Story Cutscene Engine
  function drawActorPortrait(cv, skinId, monsterKey, flip) {
    LOBBY.bust(cv, actorImage(skinId, monsterKey), monsterKey || skinId, flip);
  }
  // 대화하는 사람의 그림 칸. 파이터는 편히 선 자세, 몬스터는 기본 자세
  function actorImage(skinId, monsterKey) {
    if (skinId === "elder") return LOBBY.standing("elder");
    if (!monsterKey || !MONSTERS[monsterKey]) return LOBBY.standing(skinId === "PLAYER" || !skinId ? save.equippedSkin : skinId);
    const m = MONSTERS[monsterKey];
    return { img: images[m.sheet], sx: m.col * 256, sy: 0, cell: 256 };
  }

  // Face close-up next to a health bar; redrawn only when the fighter changes
  const faceKeys = {};
  function drawFace(id, a) {
    const key = a.monsterKey || a.skinId;
    if (faceKeys[id] === key) return;
    const def = a.monsterKey ? MONSTERS[a.monsterKey] : getFighterDef(a.skinId);
    const img = images[def.sheet];
    if (!img || !img.complete || img.naturalWidth === 0) return;
    faceKeys[id] = key;
    const c = document.getElementById(id).getContext("2d");
    c.imageSmoothingEnabled = false;
    const cs = c.canvas.width;
    c.clearRect(0, 0, cs, cs);
    c.drawImage(img, (def.type === "8frame" ? 0 : def.col || 0) * 256 + 76, key === "EnemyRusher" ? 92 : 14, 104, 104, 0, 0, cs, cs);
  }

  function playCutscene(chapterTitle, lines, onDone) {
    csActive = true;
    csLines = lines.map(l => ({ ...l, elder: l.elder || l.speaker === "마을 장로", speaker: tx(l.speaker), text: tx(l.text) }));
    csPos = 0; csChar = 0; csCb = onDone;
    phase = "Countdown";
    document.getElementById("cs-chap").textContent = tx(chapterTitle);

    // Pre-populate BOTH left and right portraits so neither side starts blank!
    const lCv = document.getElementById("cs-left-cv");
    const rCv = document.getElementById("cs-right-cv");
    lCv.getContext("2d").clearRect(0, 0, lCv.width, lCv.height);
    rCv.getContext("2d").clearRect(0, 0, rCv.width, rCv.height);
    const firstLeft = lines.find(l => l.side === "left");
    const firstRight = lines.find(l => l.side === "right");
    if (firstLeft) drawActorPortrait(lCv, firstLeft.skin || "PLAYER", firstLeft.monster, false);
    if (firstRight) drawActorPortrait(rCv, firstRight.elder || firstRight.speaker === "마을 장로" ? "elder" : firstRight.skin, firstRight.monster, true);

    document.getElementById("cutscene-overlay").classList.add("open");
    renderCutsceneLine();
  }

  function renderCutsceneLine() {
    const line = csLines[csPos]; if (!line) return finishCutscene();
    document.getElementById("cs-speaker").textContent = line.speaker;
    document.getElementById("cs-text").textContent = "";
    document.getElementById("cs-next-hint").textContent = t(STORY.inHub() ? "hubNext" : "tutNext");
    csChar = 0;
    const lCv = document.getElementById("cs-left-cv"), rCv = document.getElementById("cs-right-cv");
    if (line.side === "left") {
      drawActorPortrait(lCv, line.skin || "PLAYER", line.monster, false);
      lCv.className = "cs-active"; rCv.className = "cs-dim";
    } else {
      drawActorPortrait(rCv, line.elder ? "elder" : line.skin, line.monster, true);
      rCv.className = "cs-active"; lCv.className = "cs-dim";
    }
  }

  function advanceCutscene() {
    if (!csActive) return;
    const line = csLines[csPos]; if (!line) return finishCutscene();
    if (csChar < line.text.length) {
      csChar = line.text.length;
      document.getElementById("cs-text").textContent = line.text;
      AUDIO.sfx("Click");
      return;
    }
    AUDIO.sfx("Click");
    csPos += 1;
    if (csPos >= csLines.length) finishCutscene();
    else renderCutsceneLine();
  }

  function finishCutscene() {
    csActive = false;
    document.getElementById("cutscene-overlay").classList.remove("open");
    const cb = csCb; csCb = null;
    if (cb) cb();
  }

  document.getElementById("cutscene-overlay").onclick = e => { if (e.target.id !== "cs-skip") advanceCutscene(); };
  document.getElementById("cs-skip").onclick = e => { e.stopPropagation(); AUDIO.sfx("Click"); finishCutscene(); };

  function playVSIntro(p1Name, p1Skin, p2Name, p2Skin, cb) {
    const ov = document.getElementById("vs-overlay");
    document.getElementById("vs-p1-name").textContent = tx(p1Name);
    document.getElementById("vs-p2-name").textContent = tx(p2Name);
    drawPortrait(document.getElementById("vs-p1-cv"), p1Skin, false);
    drawPortrait(document.getElementById("vs-p2-cv"), p2Skin, true);
    ov.classList.add("open");
    AUDIO.sfx("VS");
    if (mode === "AI" || mode === "1v1" || (net && !net.team)) AUDIO.say("Round1");
    scheduleMatch(() => { ov.classList.remove("open"); if (cb) cb(); }, 1350);
  }

  // keep === true 면 서 있던 자리와 연습 상태를 그대로 둔다 (저장 데이터를 새로 불러왔을 때)
  function startLobby(keep) {
    const was = keep === true && mode === "Lobby" && fighters.find(f => f.isPlayer);
    leaveOnline();
    COMBO.leave();
    STORY.leave();
    tutActive = false;
    clearTutorialHighlights();
    document.getElementById("tutorial-box").classList.remove("open");
    mode = "Lobby"; phase = "Active"; clearArena();
    const tDef = TITLES.find(t => t.id === save.equippedTitle);
    fighters.push(makeActor({ name: "1P", isPlayer: true, team: "A", skinId: save.equippedSkin, x: was ? was.x : -120, facing: was ? was.facing : 1, scale: LOBBY.scale, title: tDef ? tDef.name : "" }));
    fighters.push(makeActor({ name: "목인 샌드백", isDummy: true, team: "B", monsterKey: "TrainingDummy", x: 180, facing: -1, scale: LOBBY.scale, maxHp: 500 }));
    LOBBY.enter(!!was);
    snapCamera();
    document.getElementById("lobby-ui").style.display = "flex";
    document.getElementById("top-center").style.display = "none";
    document.getElementById("btn-lobby").style.display = "none";
    renderRoundOrbs();
    updateHUDText();
    DAILY.render();
    if (window.LOGIN_GATE) window.LOGIN_GATE.check();
    if (!updateChecked) { updateChecked = true; setTimeout(checkForUpdates, 1200); }
  }

  // First-Launch Story Intro + 5-Step Interactive Tutorial
  function updateTutorialUI() {
    const titleEl = document.getElementById("tut-step-title");
    const msgEl = document.getElementById("tut-msg");
    const progEl = document.getElementById("tut-prog");
    if (tutStep === 0) {
      titleEl.textContent = t("tut1Title");
      msgEl.textContent = t("tut1Msg");
      progEl.textContent = `${(tutMoved ? 1 : 0) + (tutJumped ? 1 : 0)} / 2`;
    } else if (tutStep === 1) {
      titleEl.textContent = t("tut2Title");
      msgEl.textContent = t(tutFar ? "tut2Far" : "tut2Msg");
      progEl.textContent = `${Math.min(3, tutHits)} / 3`;
    } else if (tutStep === 2) {
      titleEl.textContent = t("tut3Title");
      msgEl.textContent = t("tut3Msg");
      progEl.textContent = "0 / 1";
    } else if (tutStep === 3) {
      titleEl.textContent = t("tut4Title");
      msgEl.textContent = t("tut4Msg");
      progEl.textContent = "0 / 1";
    } else if (tutStep === 4) {
      titleEl.textContent = t("tut5Title");
      msgEl.textContent = t("tut5Msg");
      progEl.textContent = "0 / 1";
    }
    syncTutorialHighlights();
  }

  // 평타가 닿지 않는 거리에서는 먼저 다가가라고 알려 준다 (맞힐 때마다 샌드백이 조금씩 밀려난다)
  function stepTutorialHint() {
    if (!tutActive || tutStep !== 1) return;
    const p = fighters.find(f => f.isPlayer), d = fighters.find(f => f.isDummy);
    const gap = p && d ? Math.abs(d.x - p.x) - COMBAT.HURTBOX.half : 0;
    const far = gap > COMBAT.MOVES.light1.hitbox.front - (tutFar ? 12 : 0);
    if (far !== tutFar) { tutFar = far; updateTutorialUI(); }
  }

  function nextTutorialStep() {
    if (!tutActive) return;
    AUDIO.sfx("Coin");
    tutStep += 1;
    if (tutStep >= 5) {
      tutActive = false;
      clearTutorialHighlights();
      document.getElementById("tutorial-box").classList.remove("open");
      if (!save.tutorialDone) {
        save.tutorialDone = true;
        awardCoins(100);
      }
      store.save();
      AUDIO.sfx("Victory");
      playCutscene("TUTORIAL CLEAR!", window.GAME_DATA.TUTORIAL_OUTRO, () => {
        startLobby();
        showBanner("WELCOME!", "마을 장로에게 말을 걸어 이야기를 시작하세요!", 2.0);
      });
    } else {
      updateTutorialUI();
      showBanner("NICE!", tx("다음 단계 ({0}/5)", tutStep + 1), 0.9);
    }
  }

  // skipIntro: 오프닝 컷신이 같은 이야기를 막 들려준 뒤라면 장로의 인사말을 건너뛴다
  function startOpeningStoryTutorial(skipIntro) {
    mode = "Tutorial"; phase = "Countdown"; clearArena();
    save.selectedStage = "MidnightStreet";
    document.getElementById("lobby-ui").style.display = "none";
    document.getElementById("top-center").style.display = "none";
    document.getElementById("btn-lobby").style.display = "none";
    fighters.push(makeActor({ name: "1P", isPlayer: true, team: "A", skinId: save.equippedSkin, x: -160, facing: 1 }));
    fighters.push(makeActor({ name: "목인 샌드백", isDummy: true, team: "B", monsterKey: "TrainingDummy", x: 140, facing: -1, maxHp: 500 }));
    snapCamera();
    updateHUDText();

    const begin = () => {
      // Guarantee both 1P and Training Dummy exist and are positioned cleanly on stage
      if (!fighters.find(f => f.isPlayer)) {
        fighters.push(makeActor({ name: "1P", isPlayer: true, team: "A", skinId: save.equippedSkin, x: -160, facing: 1 }));
      }
      if (!fighters.find(f => f.isDummy)) {
        fighters.push(makeActor({ name: "목인 샌드백", isDummy: true, team: "B", monsterKey: "TrainingDummy", x: 140, facing: -1, maxHp: 500 }));
      }
      snapCamera();
      tutActive = true; tutStep = 0; tutHits = 0; tutMoved = false; tutJumped = false; tutFar = false;
      phase = "Active";
      document.getElementById("tutorial-box").classList.add("open");
      updateTutorialUI();
      AUDIO.sfx("Fight"); AUDIO.say("Fight");
      showBanner("TUTORIAL START!", "기본 기술을 익혀 보세요!", 1.3);
    };
    if (skipIntro) begin();
    else playCutscene("PROLOGUE · 황혼 마을의 위기", window.GAME_DATA.TUTORIAL_INTRO, begin);
  }

  document.getElementById("tut-skip").onclick = () => {
    AUDIO.sfx("Click");
    tutActive = false;
    clearTutorialHighlights();
    save.tutorialDone = true;
    store.save();
    document.getElementById("tutorial-box").classList.remove("open");
    startLobby();
  };

  // 콤보 도전: 파이터와 샌드백만 세우고, 과제 진행은 combo.js가 맡는다
  let comboSkin = "Default";
  function setupCombo(skinId) {
    clearArena(); phase = "Active";
    document.getElementById("top-center").style.display = "none";
    fighters.push(makeActor({ name: "1P", isPlayer: true, team: "A", skinId, x: -60, facing: 1 }));
    fighters.push(makeActor({ name: "목인 샌드백", isDummy: true, team: "B", monsterKey: "TrainingDummy", x: 120, facing: -1, maxHp: 99999 }));
    snapCamera();
    renderRoundOrbs();
  }

  function startMode(m) {
    if (m !== "Online") leaveOnline();
    AUDIO.unlockAndPlayBGM();
    AUDIO.sfx("Click");
    tutActive = false;
    clearTutorialHighlights();
    document.getElementById("tutorial-box").classList.remove("open");
    document.getElementById("play-panel").classList.remove("open");
    document.getElementById("lobby-ui").style.display = "none";
    document.getElementById("train-stats").style.display = "none";
    document.getElementById("top-center").style.display = "flex";
    document.getElementById("btn-lobby").style.display = "flex";
    document.getElementById("btn-pause").classList.toggle("off", !PAUSABLE_MODES.includes(m)); // 온라인 대전은 멈출 수 없다

    mode = m; newBest = false; p1Wins = 0; p2Wins = 0; waveNum = 1; roundTimer = 99; timerAcc = 0; dropTimer = 12;
    document.getElementById("timer-val").textContent = m === "Story" || m === "Wave" ? "∞" : "99";
    document.getElementById("p1-name").textContent = net ? net.roster[net.seat].name : "1P";
    const tDef = TITLES.find(t => t.id === save.equippedTitle);
    const myTitle = tDef ? tDef.name : "";

    if (m !== "Combo") COMBO.leave();
    if (m === "Combo") {
      setupCombo(comboSkin);
    } else if (m === "Story") {
      STORY.enter();
    } else if (m === "Wave") {
      clearArena();
      fighters.push(makeActor({ name: "1P", isPlayer: true, team: "A", skinId: save.equippedSkin, x: 0, facing: 1, title: myTitle }));
      document.getElementById("p2-wrap").style.display = "none";
      spawnWave(1);
      snapCamera();
      phase = "Active";
      renderRoundOrbs();
      AUDIO.say("Fight");
      showBanner("WAVE 1", "몬스터 처치!", 1.5);
    } else if (m === "2v2") {
      clearArena(); phase = "Countdown";
      document.getElementById("p2-wrap").style.display = "block";
      fighters.push(makeActor({ name: "1P", isPlayer: true, team: "A", skinId: save.equippedSkin, x: -240, facing: 1, title: myTitle }));
      fighters.push(makeActor({ name: "아군 로닌", team: "A", skinId: "InkRonin", x: -150, facing: 1 }));
      fighters.push(makeActor({ name: "적 스트라이커", team: "B", skinId: "CrimsonStriker", x: 150, facing: -1 }));
      fighters.push(makeActor({ name: "적 챔피언", team: "B", skinId: "GoldenChamp", x: 240, facing: -1 }));
      snapCamera();
      renderRoundOrbs();
      playVSIntro("TEAM ROSE (2P)", save.equippedSkin, "TEAM SAGE (2 AI)", "CrimsonStriker", () => {
        phase = "Active"; AUDIO.say("Fight"); showBanner("FIGHT!", "2:2 팀전 시작!", 1.1);
      });
    } else if (net) {
      clearArena(); phase = "Countdown";
      document.getElementById("p2-wrap").style.display = "block";
      setupOnlineFighters();
    } else {
      // AI or Local 1v1
      clearArena(); phase = "Countdown";
      document.getElementById("p2-wrap").style.display = "block";
      const pool = FIGHTERS.filter(f => f.id !== lastFoe);
      const oppSkin = rematchSkin || pool[Math.floor(Math.random() * pool.length)].id;
      lastFoe = oppSkin; // "새 상대와"를 골랐을 때 같은 파이터가 또 나오지 않게 한다
      const oppName = m === "1v1" ? "2P" : "AI 도전자";
      fighters.push(makeActor({ name: "1P", isPlayer: true, team: "A", skinId: save.equippedSkin, x: -220, facing: 1, title: myTitle }));
      fighters.push(makeActor({ name: oppName, isP2Local: m === "1v1", team: "B", skinId: oppSkin, x: 220, facing: -1 }));
      snapCamera();
      renderRoundOrbs();
      playVSIntro("1P", save.equippedSkin, oppName, oppSkin, () => {
        phase = "Active"; AUDIO.say("Fight"); showBanner("FIGHT!", m === "1v1" ? "2P: {2left} {2right} {2jump} · {2guard} 가드 · {2dash} 대시 · {2light} {2heavy} {2ult} 공격" : "ROUND 1", 1.2);
      });
    }
    updateHUDText();
    REPLAY.begin();
    STATS.begin();
  }

  function spawnWave(w) {
    fighters = fighters.filter(f => f.isPlayer);
    if (w % HIDDEN_WAVE === 0) { startHiddenBoss(w); return; }
    const pow = Math.min(1.25, 0.72 + w * 0.06); // 처음은 가볍게, 뒤로 갈수록 아프게
    const melee = Math.min(4, 1 + Math.floor((w + 1) / 3));
    const rusher = Math.min(3, Math.floor(w / 2) + 1);
    for (let i = 0; i < melee; i++) {
      fighters.push(makeActor({ name: "강철 골렘", team: "B", monsterKey: "EnemyMelee", x: (i % 2 === 0 ? 1 : -1) * (280 + i * 55), facing: -1, maxHp: 48 + w * 10, pow }));
    }
    for (let i = 0; i < rusher; i++) {
      fighters.push(makeActor({ name: "고블린 돌진병", team: "B", monsterKey: "EnemyRusher", x: (i % 2 === 0 ? -1 : 1) * (320 + i * 45), facing: 1, maxHp: 34 + w * 8, pow }));
    }
    if (w % 3 === 0) {
      AUDIO.say("Boss");
      fighters.push(makeActor({ name: "화염 오니 보스", isBoss: true, team: "B", monsterKey: "EnemyBoss", x: 340, facing: -1, maxHp: 220 + w * 42, pow }));
    }
  }

  // Hidden Boss (every 15th wave): intro cutscene, eclipse arena, HUD boss bar
  function startHiddenBoss(w) {
    phase = "Countdown";
    stageOverride = "EclipseDojo";
    telegraphs = [];
    AUDIO.sfx("BossWarn"); AUDIO.say("Boss");
    showBanner("W A R N I N G", LINES.ui("hbWarn"), 1.7);
    scheduleMatch(() => {
      const p1 = fighters.find(f => f.isPlayer);
      if (p1) { p1.x = -200; p1.y = 0; p1.vx = 0; p1.vy = 0; p1.facing = 1; p1.guarding = false; }
      fighters.push(makeActor({ name: LINES.name("HiddenBoss"), isBoss: true, hidden: true, scale: 1.55, team: "B", monsterKey: "HiddenBoss", x: 260, facing: -1, maxHp: 1200 + (w - HIDDEN_WAVE) * 50 }));
      document.getElementById("p2-wrap").style.display = "block";
      snapCamera();
      playCutscene(LINES.ui("hbChapter"), LINES.hiddenIntro(), () => {
        phase = "Active";
        AUDIO.sfx("Fight"); AUDIO.say("Fight");
        showBanner(LINES.name("HiddenBoss"), "FIGHT!", 1.4);
      });
    }, 1700);
  }

  function clearHiddenBoss(reward) {
    phase = "Over";
    const first = !save.stats.hiddenBossClears;
    const total = reward + (first ? 1000 : 300);
    save.stats.hiddenBossClears = (save.stats.hiddenBossClears || 0) + 1;
    awardCoins(total);
    AUDIO.sfx("Victory"); AUDIO.say("KO"); AUDIO.say("YouWin");
    showBanner("ECLIPSE BROKEN!", `${LINES.ui("hbReward")} +${total} C`, 2.4);
    store.checkAchievements(t => { AUDIO.sfx("Achievement"); showBanner("업적 달성!", `${tx("[{0}] 칭호 해금!", tx(t.name))} +${total} C`, 2.4); });
    store.save();
    startVictory("A", false);
    scheduleMatch(() => playCutscene(LINES.ui("hbEnding"), LINES.hiddenOutro(save.equippedSkin), () => {
      for (const f of fighters) { f.winPose = false; f.state = "Idle"; }
      winFocus = null; stageOverride = null;
      document.getElementById("p2-wrap").style.display = "none";
      phase = "Active";
      nextWave(`+${total} C`);
    }), 2500);
  }

  function nextWave(rewardText) {
    const p1 = fighters.find(f => f.isPlayer);
    waveNum += 1;
    DAILY.wave();
    if (p1) p1.hp = Math.min(p1.maxHp, p1.hp + 50);
    showBanner(`WAVE ${waveNum - 1} CLEAR!`, tx("{0} · 다음 WAVE {1}", rewardText, waveNum), 1.8);
    AUDIO.sfx("WaveClear"); AUDIO.say("WaveClear");
    spawnWave(waveNum);
    updateHUDText();
  }

  function updateHUDText() {
    const def = getFighterDef(mode === "Story" ? STORY.heroSkin() : save.equippedSkin);
    const mKo = mode === "Lobby" ? t("modeLobby") : (mode === "Tutorial" ? t("modeTutorial") : (mode === "Story" ? STORY.tag() : (mode === "Wave" ? `${t("modeWaveTag")}${waveNum}` : (mode === "2v2" ? t("mode2v2Tag") : (mode === "Online" ? t(net && net.team ? "mode2v2Tag" : "modeOnlineTag") : t("mode1v1Tag"))))));
    const nameTag = document.createElement("span");
    nameTag.className = "mt-name"; nameTag.textContent = ` · ${tx(def.name)}`; // 작은 화면에서는 숨긴다
    document.getElementById("mode-tag").replaceChildren(mKo, nameTag);
    if (mode === "Lobby") document.getElementById("mode-tag").textContent = tx(def.name);
    if (mode === "Combo") document.getElementById("mode-tag").textContent = COMBO.tag();
    if (REPLAY.on) document.getElementById("mode-tag").textContent = REPLAY.tag();
    document.getElementById("coin-tag").textContent = `${save.coins} C`;
    document.getElementById("shop-coins").textContent = `${save.coins} C`;
  }

  // 계정 저장 데이터를 불러온 뒤 화면을 맞춘다
  window.GAME_UI = {
    refresh() {
      const me = fighters.find(f => f.isPlayer);
      if (mode === "Lobby" && me) startLobby(true);
      else updateHUDText();
    },
    earn: awardCoins,
    welcome() { showBanner("WELCOME!", "마을 장로에게 말을 걸어 이야기를 시작하세요!", 2.0); }
  };

  // Input Handling (Keyboard + Gamepad + Touch Arcade Deck)
  const keys = {};
  const held = (slot, act) => !!keys[CONTROLS.code(slot, act)];
  const touchActs = { left: false, right: false, guard: false };
  const isTyping = e => !!e.target && (e.target.tagName === "TEXTAREA" || (e.target.tagName === "INPUT" && !/^(range|checkbox)$/.test(e.target.type)));
  window.addEventListener("keydown", e => {
    if (isTyping(e) && e.code !== "Escape") return;
    AUDIO.unlockAndPlayBGM();
    if (e.repeat) return;
    keys[e.code] = true;
    if (csActive) {
      if ((e.code === "Space" && !STORY.inHub()) || e.code === "Enter" || CONTROLS.is(e.code, "light")) advanceCutscene(); // 마을에서는 점프 키로 대화하지 않는다
      if (e.code === "Escape") finishCutscene();
      return;
    }
    if (quoteShownAt && (e.code === "Space" || e.code === "Enter")) { skipWinQuote(); return; }
    if (document.getElementById("shop-overlay").classList.contains("open")) {
      if (e.code === "Escape") closeShop();
      return;
    }
    const p1 = fighters.find(f => f.isPlayer);
    const p2 = fighters.find(f => f.isP2Local);
    const pauseKey = e.code === "KeyP" && !CONTROLS.used("KeyP");
    if (e.code === "Escape" || pauseKey) {
      if (paused && !document.getElementById("settings-overlay").classList.contains("open")) { setPaused(false); return; }
      const uiOpen = ["settings-overlay", "mm-overlay", "play-panel"].some(id => document.getElementById(id).classList.contains("open"));
      if (!uiOpen && canPause()) { setPaused(true); return; }
      if (pauseKey) return;
    }
    if (isFrozen()) { if (e.code === "Escape") closeSettings(); return; }
    const act1 = CONTROLS.action("p1", e.code, !p2), act2 = p2 && CONTROLS.action("p2", e.code);
    // 포커스가 남은 버튼이 조작 키(Space, Enter)로 눌리지 않게 한다
    if ((act1 || act2) && (mode !== "Lobby" || !LOBBY.busy() || e.target.closest?.(".npc")) && !/^(INPUT|SELECT)$/.test(e.target.tagName)) e.preventDefault();
    if (e.code === "KeyB" && !act1 && mode === "Lobby" && !LOBBY.busy()) { openShop("Shop"); return; }
    if (e.code === "Escape") {
      const uiOpened = LOBBY.busy();
      closeShop(); closeSettings(); stopMatchmaking();
      document.getElementById("play-panel").classList.remove("open");
      if (mode === "Lobby" && LOBBY.training() && !uiOpened) startLobby(); // 혼자 연습에서 마을로 돌아간다
      return;
    }
    if (LOBBY.keydown(e, act1)) return;
    if (p1) {
      if (act1 === "light") { tryAttack(p1, "light"); pulseBtn("btn-j"); }
      if (act1 === "heavy") { tryAttack(p1, "heavy"); pulseBtn("btn-k"); }
      if (act1 === "ult") { tryAttack(p1, "ult"); pulseBtn("btn-e"); }
      if (act1 === "jump") { tryMove(p1, "jump"); pulseBtn("btn-sp"); }
      if (act1 === "dash") { tryMove(p1, "dash"); pulseBtn("btn-sh"); }
      if (act1 === "guard") { startGuard(p1); document.getElementById("btn-f").classList.add("pressed"); }
    }
    if (p2) {
      if (act2 === "light") tryAttack(p2, "light");
      if (act2 === "heavy") tryAttack(p2, "heavy");
      if (act2 === "ult") tryAttack(p2, "ult");
      if (act2 === "jump") tryMove(p2, "jump");
      if (act2 === "guard") startGuard(p2);
      if (act2 === "dash") tryMove(p2, "dash");
    }
  });
  window.addEventListener("keyup", e => {
    keys[e.code] = false;
    const p1 = fighters.find(f => f.isPlayer);
    if (e.code === CONTROLS.code("p1", "guard") && p1) { p1.guarding = false; document.getElementById("btn-f").classList.remove("pressed"); }
    const p2 = fighters.find(f => f.isP2Local);
    if (e.code === CONTROLS.code("p2", "guard") && p2) p2.guarding = false;
  });
  window.addEventListener("blur", releaseInputs);
  function releaseInputs() {
    for (const k in keys) keys[k] = false;
    touchActs.left = touchActs.right = touchActs.guard = false;
    for (const f of fighters) if (f.isPlayer || f.isP2Local) { f.guarding = false; f.bufT = 0; }
    document.getElementById("btn-f")?.classList.remove("pressed");
    document.getElementById("btn-left")?.classList.remove("pressed");
    document.getElementById("btn-right")?.classList.remove("pressed");
  }

  // Pause (offline modes only)
  function canPause() { return PAUSABLE_MODES.includes(mode) && phase === "Active" && !csActive; }
  function isFrozen() { return paused || (canPause() && document.getElementById("settings-overlay").classList.contains("open")); }
  function setPaused(v) {
    if (v === paused) return;
    paused = v;
    document.getElementById("pause-overlay").classList.toggle("open", v);
    if (v) { releaseInputs(); AUDIO.sfx("Click"); }
  }
  document.getElementById("btn-pause").onclick = () => { if (canPause()) setPaused(true); };
  document.getElementById("pause-resume").onclick = () => { AUDIO.sfx("Click"); setPaused(false); };
  document.getElementById("pause-settings").onclick = () => openSettings();
  document.getElementById("pause-lobby").onclick = () => { AUDIO.sfx("Click"); startLobby(); };
  QUIT.init({
    hold() { releaseInputs(); if (paused || !canPause()) return false; setPaused(true); return true; },
    resume() { setPaused(false); }
  });
  document.addEventListener("visibilitychange", () => {
    AUDIO.setHidden(document.hidden);
    if (document.hidden && canPause()) setPaused(true);
  });

  function pulseBtn(id) {
    const el = document.getElementById(id);
    if (!el) return;
    el.classList.add("pressed");
    setTimeout(() => el.classList.remove("pressed"), 110);
  }

  // Touch / Mouse Arcade Deck Buttons
  document.querySelectorAll(".cab-btn").forEach(btn => {
    const act = btn.dataset.act;
    const down = ev => {
      ev.preventDefault(); AUDIO.unlockAndPlayBGM();
      if (csActive) { advanceCutscene(); return; }
      const p1 = fighters.find(f => f.isPlayer); if (!p1) return;
      if (act === "left" || act === "right") touchActs[act] = true;
      else if (act === "guard") { touchActs.guard = true; startGuard(p1); }
      else if (act === "light") tryAttack(p1, "light");
      else if (act === "heavy") tryAttack(p1, "heavy");
      else if (act === "ult") tryAttack(p1, "ult");
      else if (act === "dash") tryMove(p1, "dash");
      else if (act === "jump") tryMove(p1, "jump");
    };
    const up = () => {
      const p1 = fighters.find(f => f.isPlayer);
      if (act === "left" || act === "right") touchActs[act] = false;
      if (act === "guard") { touchActs.guard = false; if (p1) p1.guarding = false; }
    };
    btn.addEventListener("pointerdown", down);
    btn.addEventListener("pointerup", up);
    btn.addEventListener("pointerleave", up);
    btn.addEventListener("pointercancel", up);
  });

  // Gamepad Polling (Xbox / PlayStation controllers!)
  const prevGpBtns = [{}, {}];
  let prevGpStart = [], prevGpTalk = [];
  const getPads = () => (navigator.getGamepads ? [...navigator.getGamepads()].filter(Boolean) : []);
  function pollGamepad(a, slot) {
    const gp = getPads()[slot];
    if (!gp) return 0;
    const prev = prevGpBtns[slot], pad = CONTROLS.pad();
    if (CONTROLS.isOpen()) { gp.buttons.forEach((b, i) => { prev[i] = b.pressed; }); return 0; }
    const down = idx => !!gp.buttons[idx]?.pressed;
    const tap = idx => down(idx) && !prev[idx];
    if (tap(pad.light)) tryAttack(a, "light");
    if (tap(pad.heavy)) tryAttack(a, "heavy");
    if (tap(pad.ult)) tryAttack(a, "ult");
    if (tap(pad.jump)) tryMove(a, "jump");
    if (tap(pad.dash)) tryMove(a, "dash");
    if (down(pad.guard)) { startGuard(a); a.gpGuard = true; }
    else if (a.gpGuard) {
      a.gpGuard = false;
      if (!(a.isPlayer ? held("p1", "guard") || touchActs.guard : held("p2", "guard"))) a.guarding = false;
    }
    gp.buttons.forEach((b, i) => { prev[i] = b.pressed; });
    if (down(14)) return -1;
    if (down(15)) return 1;
    return Math.abs(gp.axes[0]) > 0.25 ? Math.sign(gp.axes[0]) : 0;
  }
  // Start button toggles pause, so it has to work while the simulation is frozen
  function pollGamepadPause() {
    const talk = getPads().map(gp => !!gp.buttons[0]?.pressed);
    if (csActive && talk.some((v, i) => v && !prevGpTalk[i])) advanceCutscene();
    prevGpTalk = talk;
    const now = getPads().map(gp => !!gp.buttons[9]?.pressed);
    if (!CONTROLS.isOpen() && now.some((v, i) => v && !prevGpStart[i])) {
      if (paused) setPaused(false);
      else if (canPause()) setPaused(true);
    }
    prevGpStart = now;
  }

  function startNextRound() {
    document.getElementById("vs-overlay").classList.remove("open");
    roundTimer = 99; timerAcc = 0;
    document.getElementById("timer-val").textContent = "99";
    winFocus = null;
    GIMMICK.reset();
    for (const f of fighters) { clearStatus(f); cancelSwing(f); f.blockLock = 0; f.contact = false; f.lastAct = null; f.guardWait = 0; MOTION.enter(f); f.winPose = false; f.state = "Idle"; f.hp = f.maxHp; f.stun = 0; f.guarding = false; f.lunge = 0; f.lungeAtk = null; f.bufT = 0; f.grabT = 0; f.holdVic = f.heldBy = null; f.aiTele = 0; f.aiGuard = 0; f.aiChain = 0; f.aiPunish = false; f.y = 0; f.vx = 0; f.vy = 0; f.x = f.homeX; f.facing = f.team === "A" ? 1 : -1; }
    if (net) net.hist.clear();
    snapCamera();
    phase = "Active"; AUDIO.sfx("Fight"); AUDIO.say("Fight"); showBanner(`ROUND ${p1Wins + p2Wins + 1}`, "FIGHT!", 1.1);
  }

  // aWon: true = 내 승리, false = 패배, null = 무승부 (온라인 시간 초과에서만 발생, 라운드 재경기)
  function resolveRoundEnd(aWon, timeOver = false) {
    phase = "Over";
    AUDIO.say(timeOver ? "TimeOver" : "KO");
    if (net && net.host) NET.send({ k: "end", win: aWon === null ? null : (aWon ? "A" : "B"), timeOver, st: fighters.map(f => [f.seat, STATS.of(f)]) });
    const bestOf3 = mode === "AI" || mode === "1v1" || (mode === "Online" && !net.team);
    if ((bestOf3 || aWon === null) && p1Wins < 2 && p2Wins < 2) {
      if (aWon === true) p1Wins += 1; else if (aWon === false) p2Wins += 1;
      renderRoundOrbs();
      if (p1Wins < 2 && p2Wins < 2) {
        const head = aWon === null ? "DRAW" : (timeOver ? "TIME OVER" : "ROUND K.O.!");
        AUDIO.say(["Round1", "Round2", "RoundFinal"][p1Wins + p2Wins]);
        showBanner(`${head} (${p1Wins} : ${p2Wins})`, "다음 라운드 준비!", 1.8);
        AUDIO.sfx("WaveClear");
        if (aWon !== null) startVictory(aWon ? "A" : "B", false);
        if (net && !net.host) return; // 게스트는 호스트의 go 신호를 기다린다
        scheduleMatch(() => { if (net) NET.send({ k: "go" }); startNextRound(); }, 1850);
        return;
      }
    }
    if (net) net.finished = true;
    if (net && window.RANKING) window.RANKING.finish(aWon ? "win" : "lose");
    // The winning team never lost any health this round
    if (!timeOver && fighters.every(f => f.team !== (aWon ? "A" : "B") || f.hp >= f.maxHp)) AUDIO.say("Perfect");
    if (aWon) AUDIO.say("YouWin"); else if (mode !== "1v1") AUDIO.say("YouLose");
    if (aWon) {
      recordWin(); awardCoins(50); AUDIO.sfx("Victory");
      showBanner(timeOver ? "TIME OVER · VICTORY!" : "VICTORY!", "보상 +50 C", 2.4);
    } else {
      awardCoins(15); AUDIO.sfx(mode === "1v1" ? "Victory" : "Defeat");
      showBanner(timeOver ? "TIME OVER · DEFEAT" : "DEFEAT", "참가 보상 +15 C", 2.4);
    }
    startVictory(aWon ? "A" : "B", false);
    REPLAY.finish(aWon ? "win" : "lose");
    endMatch(() => playOutro({ outcome: aWon ? "win" : "lose", score: bestOf3 ? [p1Wins, p2Wins] : null, timeOver }), 2000);
  }

  // ---- 경기 끝 승리 아웃트로 ------------------------------------------------
  // 데이터는 STATS.result가 만들고 연출은 OUTRO가 한다. 여기서는 둘을 잇고 단추가 할 일을 정한다.
  let rematchSkin = null, lastFoe = "";
  function playOutro(x) {
    const rank = window.RANKING && net && window.RANKING.getLocal(), me = fighters.find(f => f.isPlayer);
    const result = STATS.result({ mode, stage: getStage().id, wave: waveNum, fighters, tier: rank && rank.wins + rank.losses > 0 ? { i: window.RANKING.tierIndex(rank.rating), rating: rank.rating } : null, ...x });
    if (net) for (const p of [result.mvp, ...result.others]) if (!p.me && !p.ai) p.tag = "online";
    REPLAY.end(); // 연출은 리플레이에 담지 않는다
    releaseInputs();
    const match = net && net.match, foe = fighters.find(f => f !== me && f.team !== me.team), m = mode;
    const again = net ? match.room || !net.team || net.roster.every(p => !p.ai) : m === "AI" || m === "1v1";
    const buttons = [{ id: "next", sub: net ? t("otNextOnline") : m === "Wave" ? t("otNextWave") : m === "2v2" ? "" : t("otNextFoe") }, { id: "exit" }];
    if (match && match.room) buttons.shift(); // 친구 방에서는 새 상대를 찾지 않는다
    if (again) buttons.unshift({ id: "again", sub: net ? "" : t("otAgainSame") });
    const go = {
      again: () => { rematchSkin = foe.skinId; startMode(m); rematchSkin = null; },
      next: () => { if (!net) { startMode(m); return; } const size = net.team ? 4 : 2; startLobby(); openMatchmaking(size); },
      exit: startLobby
    };
    OUTRO.play(result, { buttons, done: startLobby, pick(id) { if (id === "again" && net) voteRematch(); else OUTRO.leave(go[id]); } });
    if (net && again) showVotes();
  }

  // 온라인 재대결: 사람이 모두 누르면 호스트가 같은 자리로 다시 시작시킨다
  const humans = () => net.roster.filter(p => !p.ai).length;
  function showVotes() {
    if (!net || !net.finished) return;
    const n = net.votes, all = humans();
    if (net.gone) { OUTRO.button("again", { sub: t("otGone"), disabled: true, hold: 0 }); return; }
    if (net.voted) OUTRO.button("again", { sub: `${t("otWaiting")} ${n}/${all}`, disabled: true, hold: 20 });
    else OUTRO.button("again", { sub: n ? `${t("otAsked")} ${n}/${all}` : `0/${all}`, hold: n ? 12 : undefined, call: n > 0 });
  }
  function voteRematch() {
    if (net.voted || net.gone) return;
    net.voted = true;
    if (net.host) countVote(net.seat); else { NET.send({ k: "again" }); net.votes += 1; showVotes(); }
  }
  function countVote(seat) {
    net.voters.add(seat);
    net.votes = net.voters.size;
    if (net.votes < humans()) { NET.send({ k: "votes", n: net.votes }); showVotes(); return; }
    NET.send({ k: "regame" });
    startOnline(net.match);
  }
  function rematchOff() { // 한 명이라도 나가면 재대결은 할 수 없다
    if (net.gone) return;
    net.gone = true;
    if (net.host) NET.send({ k: "votesoff" });
    showVotes();
  }

  const outroDef = p => (p.monster ? MONSTERS[p.monster] : getFighterDef(p.skin));
  OUTRO.init({
    stage: id => STAGES.find(s => s.id === id) || STAGES[0], stageArt: id => stageArt[id], color: p => outroDef(p).vfx,
    fx: p => { const pose = LINES.POSES[p.monster || p.skin] || LINES.POSES.MONSTER; return pose.fx; },
    shake: () => save.screenShake !== false, flash: () => save.hitFlash !== false,
    tierName: i => (window.RANKING && window.RANKING.tierName ? window.RANKING.tierName(i) : ""), tierColor: i => window.RANKING.TIERS[i].color,
    // pose: ready 겨누기, strike 내지르기, pose 승리 자세, down 진 자세, rest 숨 고르기. life는 계속 흐르는 시간, since는 승리 자세를 잡은 뒤의 시간
    art(p, pose, life, since) {
      const def = outroDef(p), ext = def.ext && images[def.ext];
      const cell = (c, r) => ({ img: images[def.sheet], sx: (def.type === "8frame" ? c : def.col) * 256, sy: r * 256, sw: 256, sh: 256 });
      const extra = i => (ext && ext.complete && ext.naturalWidth ? { img: ext, sx: (i % 4) * 320, sy: (i >> 2) * 320, sw: 320, sh: 320 } : null);
      if (pose === "down") return extra(MOTION.EXT.crouch) || cell(3, 1);
      if (pose === "rest") return cell(Math.floor(life * 2.2) % 2, 0);
      if (pose === "ready") return cell(1, 1);
      if (pose === "strike") return cell(2, 1);
      const proud = extra(MOTION.EXT.taunt);
      if (proud) return proud;
      const a = { skinId: p.skin, monsterKey: p.monster, state: "Victory", winT: since, facing: 1 }, v = victoryPose(a);
      return Object.assign(getSpriteRect(a), { y: v.y, rot: v.rot });
    }
  });
  // 시험용: 마을에서 F8을 누르면 가짜 결과로 연출을 본다. 누를 때마다 1:1 승리, 2:2 승리, 2:2 패배, 웨이브 순서로 바뀐다
  let demoNo = 0;
  function demoOutro(name) {
    if (mode !== "Lobby" || OUTRO.isOpen()) return;
    releaseInputs();
    const key = name || STATS.DEMOS[demoNo++ % STATS.DEMOS.length], r = STATS.demo(key);
    OUTRO.play(r, {
      buttons: [...(key === "wave" ? [] : [{ id: "again", sub: r.mode === "2v2" ? "0/4" : t("otAgainSame") }]), { id: "next", sub: t("otDemo") }, { id: "exit" }], done: OUTRO.stop,
      pick: id => OUTRO.leave(() => { OUTRO.stop(); if (id === "again") demoOutro(key); else if (id === "next") demoOutro(); })
    });
  }
  window.demoOutro = demoOutro;
  window.addEventListener("keydown", e => { if (e.code === "F8" && !e.repeat && !CONTROLS.used("F8") && !LOBBY.busy()) { e.preventDefault(); demoOutro(); } });

  // ---- 판정 표시 (혼자 연습과 콤보 도전에서만) ---------------------------------
  // 파랑 피격 박스, 노랑 선딜(곧 나올 공격 박스), 빨강 지금 맞는 공격 박스. 1P 머리 위에는 마지막 공격의 프레임을 적는다
  const canShowBoxes = () => !!save.showBoxes && !net && !REPLAY.on && (mode === "Combo" || (mode === "Lobby" && LOBBY.training()));
  let lastSwing = null;
  function drawBoxes() {
    const rect = ([x0, x1, y0, y1], color, fill) => {
      ctx.strokeStyle = color; ctx.fillStyle = fill; ctx.lineWidth = 2;
      ctx.fillRect(x0 - camX, -y1, x1 - x0, y1 - y0); ctx.strokeRect(x0 - camX, -y1, x1 - x0, y1 - y0);
    };
    for (const a of fighters) {
      if (a.hp <= 0) continue;
      rect(COMBAT.hurtbox(a), "#5FC8FF", a.invuln > 0 ? "rgba(255,255,255,0.25)" : "rgba(95,200,255,0.16)");
      const sw = a.swing;
      if (!sw) continue;
      if (a.isPlayer) lastSwing = sw;
      const t = sw.t - sw.from, s = sw.live ? sw.hits.find(q => q.begun && t <= q.until) : sw.hits[0];
      if (s && !s.h.seek) rect(COMBAT.hitbox(a, sw.mv, s.h), sw.live ? "#FF4A4A" : "#FFD34A", sw.live ? "rgba(255,74,74,0.34)" : "rgba(255,211,74,0.14)");
    }
    const me = fighters.find(f => f.isPlayer);
    if (!me || !lastSwing) return;
    const { mv, startup, hits, kind } = lastSwing, last = Math.round(hits[hits.length - 1].h.at * COMBAT.FPS);
    const rest = COMBAT.total(mv, last / COMBAT.FPS) - mv.startup - last - mv.active, sign = n => (n > 0 ? `+${n}` : String(n));
    const gain = stun => stun - mv.active - rest;
    if (me.atkCd > 0 && me.contact && COMBAT.CANCEL[me.lastAct].length) {
      ctx.font = I18N.cf(17); ctx.textAlign = "center"; ctx.fillStyle = "#7CF29A"; ctx.fillText(t("boxCancel"), me.x - camX, -me.y - 278);
    }
    const text = t("boxInfo").replace("{0}", startup).replace("{1}", mv.active).replace("{2}", rest).replace("{3}", sign(gain(mv.hitstun)))
      .replace("{4}", kind === "light" ? sign(gain(mv.blockstun)) : "GUARD BREAK");
    ctx.font = I18N.cf(15); ctx.textAlign = "center";
    const x = me.x - camX, y = -me.y - 250, w = ctx.measureText(text).width + 20;
    ctx.fillStyle = "rgba(18,13,24,0.82)"; ctx.fillRect(x - w / 2, y - 18, w, 26);
    ctx.fillStyle = "#ECF4E4"; ctx.fillText(text, x, y);
  }
  window.addEventListener("keydown", e => {
    if (e.code !== "F7" || e.repeat || CONTROLS.used("F7") || !(mode === "Combo" || (mode === "Lobby" && LOBBY.training()))) return;
    e.preventDefault(); save.showBoxes = !save.showBoxes; store.save(); AUDIO.sfx("Click");
  });

  // Fixed-Timestep 60Hz Update
  function step(dt) {
    if (superFlash > 0) superFlash = Math.max(0, superFlash - dt);
    if (shakeTime > 0) shakeTime = Math.max(0, shakeTime - dt);
    if (hitstop > 0) { // 멈춘 순간에도 파편은 천천히 퍼지고, 섬광과 흔들림은 잦아든다
      hitstop -= dt; FX.step(dt, dt * 0.35);
      if (!REPLAY.on) for (const a of fighters) {
        a.flash = Math.max(0, a.flash - dt);
        a.guardStart += dt; a.parryCd += dt; a.comboReset += dt; // 시계로 재는 시간도 함께 멈춘다
      }
      return;
    }
    const simDt = slowMo > 0 ? dt * 0.25 : dt;
    FX.step(dt, simDt);
    if (slowMo > 0) slowMo = Math.max(0, slowMo - dt);
    if (chromaFlash > 0) chromaFlash = Math.max(0, chromaFlash - dt);

    // Distant rooftop lightning flash
    if (getStage().weather === "rain" && mode !== "Lobby") {
      lightningCd -= dt;
      if (lightningCd <= 0 && !REPLAY.on) { lightningFlash = 0.22; lightningCd = 5 + Math.random() * 7; }
      if (lightningFlash > 0) lightningFlash = Math.max(0, lightningFlash - dt);
    } else {
      lightningFlash = 0;
    }

    // Drift clouds
    for (const cl of clouds) {
      cl.x += cl.spd * simDt;
      if (cl.x > 850) cl.x = -850;
    }

    if (bannerTimer > 0) {
      bannerTimer -= dt;
      if (bannerTimer <= 0) document.getElementById("center-banner").style.display = "none";
    }
    STATS.tick(dt);
    if (comboTimer > 0) {
      comboTimer -= dt;
      if (comboTimer <= 0) { comboCount = 0; document.getElementById("combo-box").style.display = "none"; }
    }
    if (dummyHideTimer > 0) {
      dummyHideTimer -= dt;
      if (dummyHideTimer <= 0) {
        dummyComboHits = 0; dummyComboDmg = 0;
        document.getElementById("train-stats").style.display = "none";
      }
    }

    // 리플레이는 규칙과 입력을 건너뛰고 이펙트와 카메라만 움직인다. 파이터는 REPLAY.tick()이 옮긴다
    if (REPLAY.on) { GIMMICK.step(simDt); stepVfx(simDt); stepView(fighters.find(f => f.isPlayer)); return; }

    // Round Timer & Random Arena Power-Up Drops
    if (mode !== "Lobby" && mode !== "Tutorial" && mode !== "Combo" && !STORY.inHub() && phase === "Active") {
      if (mode !== "Story" && mode !== "Wave") timerAcc += simDt;
      if (timerAcc >= 1) {
        timerAcc -= 1;
        roundTimer = Math.max(0, roundTimer - 1);
        document.getElementById("timer-val").textContent = String(roundTimer).padStart(2, "0");
        if (roundTimer === 0 && (mode === "AI" || mode === "1v1" || mode === "2v2")) {
          const hpA = fighters.filter(f => f.team === "A").reduce((s, f) => s + f.hp / f.maxHp, 0);
          const hpB = fighters.filter(f => f.team === "B").reduce((s, f) => s + f.hp / f.maxHp, 0);
          resolveRoundEnd(hpA >= hpB, true);
        } else if (roundTimer === 0 && net && net.host) {
          const sum = team => fighters.reduce((s, f) => s + (f.team === team ? f.hp / f.maxHp : 0), 0);
          const diff = sum("A") - sum("B");
          resolveRoundEnd(Math.abs(diff) < 1e-6 ? null : diff > 0, true);
        }
      }
      dropTimer -= simDt;
      if (dropTimer <= 0) { dropTimer = 14; if (!net) spawnDrop(); }
    }

    if (net) netTick();

    stepSwings(simDt);
    stepThrows(simDt);
    GIMMICK.step(simDt);
    COMBO.tick(simDt);
    STORY.tick(simDt);
    LOBBY.tick(simDt);

    // Update Actors
    const p1 = fighters.find(f => f.isPlayer);
    for (const a of fighters) {
      a.stateTime += simDt; a.breath += simDt * 3.4;
      a.atkCd = Math.max(0, a.atkCd - simDt);
      a.dashCd = Math.max(0, a.dashCd - simDt);
      a.invuln = Math.max(0, a.invuln - simDt);
      a.stun = Math.max(0, a.stun - simDt);
      a.blockLock = Math.max(0, a.blockLock - simDt);
      a.poise = Math.max(0, a.poise - simDt);
      a.flash = Math.max(0, a.flash - simDt);
      stepStatus(a, simDt);
      a.squashX += (1 - a.squashX) * 0.22;
      a.squashY += (1 - a.squashY) * 0.22;

      if (a.isDummy && mode !== "Combo" && a.hp < a.maxHp && dummyHideTimer < 2.2) { a.hp = a.maxHp; a.x = mode === "Tutorial" ? 140 : 180; }

      if (a.hp <= 0) {
        stepDown(a, simDt); wallHit(a);
        continue;
      }
      a.down = false;

      // Human input: movement axis, gamepad, buffered attacks
      if (a.isPlayer || a.isP2Local) {
        let mx = a.isPlayer
          ? (held("p1", "right") || touchActs.right ? 1 : 0) - (held("p1", "left") || touchActs.left ? 1 : 0)
          : (held("p2", "right") ? 1 : 0) - (held("p2", "left") ? 1 : 0);
        const gpX = pollGamepad(a, a.isPlayer ? 0 : 1); if (gpX !== 0) mx = gpX;
        if (a.isPlayer) mx = LOBBY.steer(COMBO.steer(mx));
        a.mx = mx;
        stepBuffer(a, simDt);
      }

      if (a.lunge > 0 && a.stun <= 0) {
        a.lunge -= simDt;
        if (Math.random() < 0.6) pushAfterimage(a);
        if (a.lungeAtk) {
          const touching = fighters.some(f => f.team !== a.team && f.hp > 0 && (f.x - a.x) * a.facing > 0 && Math.abs(f.x - a.x) < 80);
          if (touching || a.lunge <= 0) { const k = a.lungeAtk; a.lungeAtk = null; a.lunge = 0; a.vx *= 0.3; performAttack(a, k, true); }
        }
      } else if (a.dashTimer > 0) {
        a.dashTimer -= simDt;
        if (Math.random() < 0.72) pushAfterimage(a);
      } else if (a.grabT > 0 || a.holdVic) {
        a.vx = a.grabT > 0 ? a.facing * 170 : 0;
        if (a.isPlayer && net) net.mx = a.mx;
      } else if (a.stun <= 0 && phase === "Active") {
        if (a.isPlayer) {
          const mx = a.mx;
          document.getElementById("btn-left").classList.toggle("pressed", mx < 0);
          document.getElementById("btn-right").classList.toggle("pressed", mx > 0);
          if (net) net.mx = mx;
          if (a.guarding) a.vx *= 0.7;
          else {
            a.vx = mx * MOVE_SPD * swingSlow(a);
            if (mx !== 0) {
              if (!a.swing) a.facing = mx > 0 ? 1 : -1; // 공격이 나가는 동안에는 돌아서지 않는다
              if (tutActive && tutStep === 0 && !tutMoved) {
                tutMoved = true;
                updateTutorialUI();
                if (tutMoved && tutJumped) nextTutorialStep();
              }
            }
          }
        } else if (a.isP2Local) {
          if (a.guarding) a.vx *= 0.7;
          else {
            a.vx = a.mx * MOVE_SPD * swingSlow(a);
            if (a.mx !== 0 && !a.swing) a.facing = a.mx > 0 ? 1 : -1;
          }
        } else if (a.isRemote) {
          stepRemote(a);
        } else if (!a.isDummy && !a.npc && (a.leapT > 0 || !GIMMICK.steerAI(a))) {
          const facing = a.facing, swing = a.swing;
          updateAI(a, simDt);
          if (swing && a.swing === swing) a.facing = facing;
        }
        if (a.slow > 0) a.vx *= 0.55;
      } else {
        a.aiCd -= simDt;
        const K = COMBAT.KNOCKBACK, ticks = simDt * COMBAT.FPS;
        a.vx *= Math.pow(a.kbT > 0 ? K.burstDrag : (a.y > 4 ? K.air : K.ground), ticks);
        a.kbT = Math.max(0, a.kbT - ticks);
      }

      // Gravity & 360° Somersault
      a.vy -= GRAVITY * (a.stun > 0 && a.y > 0 && a.state === "Hurt" ? COMBAT.juggleGravity(a.chainN) : 1) * simDt;
      a.x = Math.max(-edgeX(), Math.min(edgeX(), a.x + (a.vx + GIMMICK.drift(a)) * simDt));
      a.y += a.vy * simDt;

      a.somersault = MOTION.flip(a.somersault, simDt);

      if (a.y <= GROUND_Y) {
        if (a.jumpsUsed > 0) {
          a.squashX = 1.24; a.squashY = 0.76;
          AUDIO.sfx("Land");
          spawnParticles(a.x, 4, "#E4F0DC", 7, 130);
        }
        a.y = GROUND_Y; a.vy = 0; a.jumpsUsed = 0; a.somersault = 0;
        if (Math.abs(a.vx) > 220 && Math.random() < 0.28) {
          particles.push({ x: a.x - a.facing * 18, y: 6, vx: -a.facing * 45, vy: 28, life: 0.22, max: 0.22, color: "rgba(236,244,228,0.55)", sz: 6 });
        }
      }

      // Rising Ultimate-Ready Aura Particles
      if (a.ult >= 100 && Math.random() < 0.35) {
        const def = a.monsterKey ? MONSTERS[a.monsterKey] : getFighterDef(a.skinId);
        particles.push({ x: a.x + (Math.random() - 0.5) * 68, y: a.y + 8, vx: 0, vy: 110 + Math.random() * 60, life: 0.35, max: 0.35, color: def ? def.vfx : "#EEB25C", sz: 4 });
      }

      // State Machine
      if (a.state === "Victory" && a.winPose) {
        a.winT += simDt; a.vx = 0;
        spawnVictoryFX(a, victoryPose(a).fx);
      } else if (a.winPose && a.y <= 4 && slowMo <= 0) { a.state = "Victory"; a.stateTime = 0; a.winT = 0; a.stun = 0; a.somersault = 0; }
      else if (a.stun > 0) a.state = "Hurt";
      else if (inWindup(a)) { /* keep */ }
      else if ((a.state === "Attack" || a.state === "Ultimate") && a.stateTime < 0.28) { /* keep */ }
      else if (a.y > 4) a.state = "Jump";
      else if (Math.abs(a.vx) > 25) { if (a.state !== "Walk") { a.state = "Walk"; a.stateTime = 0; } }
      else a.state = "Idle";

      if (a.stun > 0) wallHit(a);
      const calm = mode === "Lobby" || mode === "Tutorial";
      if (calm) a.entryT = 9; // 등장 동작이 없는 곳에서 뛰어드는 자세로 멈춰 있지 않게 한다
      MOTION.step(a, simDt, phase === "Active" && !calm, motionEvent);
    }

    if (mode !== "Lobby" || LOBBY.training()) separateBodies(); // 마을에서는 샌드백 앞을 지나다닐 수 있다
    faceDuelOpponent();
    stepTutorialHint();

    // Power-Up Drop Collection
    for (let i = drops.length - 1; i >= 0; i--) {
      const d = drops[i]; d.bob += simDt * 4;
      for (const a of fighters) {
        if (!a.isPlayer || a.hp <= 0) continue;
        if (Math.abs(a.x - d.x) < 55 && Math.abs(a.y - d.y) < 70) {
          if (d.kind === "heal") a.hp = Math.min(a.maxHp, a.hp + 35);
          else if (d.kind === "ult") a.ult = Math.min(100, a.ult + 40);
          else awardCoins(20);
          addPopup(d.x, d.y + 40, d.label, d.color, true);
          spawnParticles(d.x, d.y + 30, d.color, 14, 240);
          if (d.kind !== "coin") AUDIO.sfx(d.kind === "heal" ? "Heal" : "PowerUp");
          drops.splice(i, 1);
          break;
        }
      }
    }

    stepVfx(simDt);
    stepRules(dt);
    stepView(p1);
  }

  function stepVfx(simDt) {
    // Boss Telegraphs
    for (let i = telegraphs.length - 1; i >= 0; i--) {
      telegraphs[i].t += simDt;
      if (telegraphs[i].t >= telegraphs[i].dur) telegraphs.splice(i, 1);
    }

    // VFX Updates
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i]; p.x += p.vx * simDt; p.y += p.vy * simDt; p.vy -= 520 * simDt; p.life -= simDt;
      if (p.life <= 0) particles.splice(i, 1);
    }
    if (particles.length > VISUAL.maxParticles) particles.splice(0, particles.length - VISUAL.maxParticles);
    for (let i = popups.length - 1; i >= 0; i--) {
      const p = popups[i]; p.y += p.vy * simDt; p.life -= simDt;
      if (p.life <= 0) popups.splice(i, 1);
    }
    for (let i = afterimages.length - 1; i >= 0; i--) {
      afterimages[i].life -= simDt;
      if (afterimages[i].life <= 0) afterimages.splice(i, 1);
    }
    for (let i = slashFX.length - 1; i >= 0; i--) {
      slashFX[i].life -= simDt;
      if (slashFX[i].life <= 0) slashFX.splice(i, 1);
    }
    for (let i = ringFX.length - 1; i >= 0; i--) {
      ringFX[i].life -= simDt;
      ringFX[i].r += (ringFX[i].maxR - ringFX[i].r) * 0.28;
      if (ringFX[i].life <= 0) ringFX.splice(i, 1);
    }
    for (let i = starbursts.length - 1; i >= 0; i--) {
      starbursts[i].life -= simDt;
      if (starbursts[i].life <= 0) starbursts.splice(i, 1);
    }
    for (let i = beams.length - 1; i >= 0; i--) {
      beams[i].life -= simDt;
      if (beams[i].life <= 0) beams.splice(i, 1);
    }

  }

  function stepRules(dt) {
    // Typewriter Cutscene Tick
    if (csActive && csLines[csPos]) {
      const full = csLines[csPos].text;
      if (csChar < full.length) {
        const before = csChar;
        csChar = Math.min(full.length, csChar + dt * 42);
        if (Math.floor(before / 3) !== Math.floor(csChar / 3)) AUDIO.sfx("Type");
        document.getElementById("cs-text").textContent = full.slice(0, Math.floor(csChar));
      }
    }

    // Win/Loss & Story / Wave / Bo3 Progression
    if (mode !== "Lobby" && mode !== "Tutorial" && mode !== "Combo" && phase === "Active") {
      const aliveA = fighters.filter(f => f.team === "A" && f.hp > 0);
      const aliveB = fighters.filter(f => f.team === "B" && f.hp > 0);
      if (mode === "Story") {
        STORY.judge();
      } else if (mode === "Wave") {
        if (aliveA.length === 0) {
          phase = "Over";
          AUDIO.sfx("Defeat"); AUDIO.say("KO"); AUDIO.say("YouLose");
          showBanner("GAME OVER", tx("도달 WAVE {0}", waveNum), 2.4);
          startVictory("B", false);
          REPLAY.finish("lose");
          endMatch(() => playOutro({ outcome: "end", record: newBest }), 2300);
        } else if (aliveB.length === 0) {
          const reward = waveNum * 25;
          const beatHidden = waveNum % HIDDEN_WAVE === 0;
          if (!beatHidden) awardCoins(reward);
          if (waveNum > save.stats.bestWave) {
            save.stats.bestWave = waveNum;
            newBest = true;
            store.checkAchievements(t => { AUDIO.sfx("Achievement"); showBanner("업적 달성!", tx("[{0}] 칭호 해금!", tx(t.name)), 2.4); });
            store.save();
          }
          if (beatHidden) clearHiddenBoss(reward);
          else nextWave(`+${reward} C`);
        }
      } else if ((aliveA.length === 0 || aliveB.length === 0) && (!net || net.host)) {
        resolveRoundEnd(aliveA.length || aliveB.length ? aliveA.length > 0 : null, false); // 함께 쓰러지면 무승부로 다시 한다
      }
    }

  }

  function stepView(p1) {
    // Dynamic 2-Fighter Auto-Camera & HUD Bars
    if (p1) {
      const C = VISUAL.camera, maxZoom = canvas.height < 480 ? C.shortMax : C.max;
      let focusX = p1.x * 0.65, smooth = C.smooth;
      let targetZoom = 1.0;
      const viewMode = REPLAY.view || mode, teamFight = viewMode === "2v2" || mode === "Story" || (net && net.team);
      const foe = (teamFight && nearestFoe(p1, 1e9)) || fighters.find(f => f !== p1 && f.hp > 0);
      if (foe && !foe.npc && (viewMode !== "Wave" || foe.hidden)) {
        focusX = (p1.x + foe.x) * 0.5;
        const dist = Math.abs(p1.x - foe.x);
        // 거리가 조금 흔들리는 동안에는 줌을 바꾸지 않는다
        if (Math.abs(dist - camDist) > C.deadzone) camDist = dist + Math.sign(camDist - dist) * C.deadzone;
        const u = Math.max(0, Math.min(1, (camDist - C.near) / (C.far - C.near)));
        targetZoom = maxZoom + (C.min - maxZoom) * u * u * (3 - 2 * u);
        // 좁은 휴대폰에서는 두 파이터가 함께 보일 때까지 더 줄인다
        const fit = Math.max(C.floor, canvas.width / ((dist + C.margin * 2) * screenScale(canvas.width, canvas.height)));
        if (fit < targetZoom) { targetZoom = fit; if (camZoom > fit) smooth = 0.15; }
      }
      if (winFocus) { focusX = winFocus.x; targetZoom = canvas.height < 480 ? 1.0 : 1.22; }
      if (slowMo > 0) targetZoom = 1.18;
      if (superFlash > 0) targetZoom = 1.12;
      if (mode === "Lobby") camX += (LOBBY.focus(p1) - camX) * 0.06;
      else camX += (focusX - camX) * 0.12;
      camZoom += (targetZoom - camZoom) * smooth;

      const ultPct = Math.round(p1.ult);
      document.getElementById("ult-fill").style.width = `${ultPct}%`;
      document.getElementById("ult-pct").textContent = `${ultPct}%`;
      document.getElementById("btn-e").classList.toggle("ult-ready", ultPct >= 100);

      const dashPct = Math.max(0, Math.min(100, (1 - p1.dashCd / 0.85) * 100));
      document.getElementById("dash-fill").style.width = `${dashPct}%`;
      document.getElementById("dash-txt").textContent = p1.dashCd > 0 ? `${p1.dashCd.toFixed(1)}s` : t("dashReady");

      const p1Pct = `${Math.max(0, (p1.hp / p1.maxHp) * 100)}%`;
      document.getElementById("p1-hp").style.width = p1Pct;
      const p1Trail = document.getElementById("p1-hp-trail");
      if (p1Trail) p1Trail.style.width = p1Pct;
      document.getElementById("p1-hp").classList.toggle("low", p1.hp > 0 && p1.hp / p1.maxHp <= 0.25);

      drawFace("p1-face", p1);
      if (mode === "Lobby") drawFace("me-face", p1);

      const opp = fighters.find(f => f.team === "B" && !f.isDummy && f.hp > 0) || fighters.find(f => f.team === "B" && !f.isDummy);
      if (opp) {
        drawFace("p2-face", opp);
        document.getElementById("p2-name").textContent = tx(opp.name);
        const p2Pct = `${Math.max(0, (opp.hp / opp.maxHp) * 100)}%`;
        document.getElementById("p2-hp").style.width = p2Pct;
        const p2Trail = document.getElementById("p2-hp-trail");
        if (p2Trail) p2Trail.style.width = p2Pct;
        document.getElementById("p2-hp").classList.toggle("low", opp.hp > 0 && opp.hp / opp.maxHp <= 0.25);
        const p2Ult = document.getElementById("p2-ult");
        p2Ult.style.width = `${Math.round(opp.ult)}%`;
        p2Ult.classList.toggle("full", opp.ult >= 100);
      }
    }
  }

  // 공격이 끝날 때까지는 천천히 걷는다. 헛친 공격의 빈틈을 걸어서 빠져나가지 못하게 한다
  function swingSlow(a) {
    return a.y <= 4 && a.atkCd > 0 ? 0.45 : 1;
  }

  // 걷거나 밀려나는 동안에는 서로 지나갈 수 있고, 둘 다 멈춰 겹쳐 있을 때만 살며시 벌어진다
  const passing = a => Math.abs(a.vx) > 40 || a.y > 4;
  function separateBodies() {
    for (let i = 0; i < fighters.length; i++) {
      for (let j = i + 1; j < fighters.length; j++) {
        const a = fighters[i], b = fighters[j];
        if (a.hp <= 0 || b.hp <= 0 || a.isDummy || b.isDummy || a.npc || b.npc) continue;
        if (a.dashTimer > 0 || b.dashTimer > 0 || a.holdVic || b.holdVic || passing(a) || passing(b)) continue;
        const minD = (a.team === b.team ? 56 : 48) * Math.max(a.scale, b.scale);
        const dx = b.x - a.x, overlap = minD - Math.abs(dx);
        if (overlap <= 0) continue;
        const dir = dx >= 0 ? 1 : -1, push = Math.min(overlap * 0.5, 2);
        const wa = a.isBoss ? 0 : (b.isBoss ? 2 : 1), wb = b.isBoss ? 0 : (a.isBoss ? 2 : 1);
        a.x = Math.max(STAGE_MIN_X, Math.min(STAGE_MAX_X, a.x - dir * push * wa));
        b.x = Math.max(STAGE_MIN_X, Math.min(STAGE_MAX_X, b.x + dir * push * wb));
      }
    }
  }

  // In a duel an idle fighter keeps facing the opponent
  function faceDuelOpponent() {
    if (phase !== "Active" || (mode !== "AI" && mode !== "1v1" && mode !== "Online") || fighters.length !== 2) return;
    fighters.forEach((a, i) => {
      const foe = fighters[1 - i];
      if (!(a.isPlayer || a.isP2Local) || a.hp <= 0 || foe.hp <= 0) return;
      if (a.mx !== 0 || a.y > 4 || a.stun > 0 || a.dashTimer > 0 || a.lunge > 0 || a.swing || a.state === "Attack" || a.state === "Ultimate") return;
      if (Math.abs(foe.x - a.x) > 8) a.facing = foe.x > a.x ? 1 : -1;
    });
  }

  // mult 이동 속도와 보스 주기, cd 공격 간격(작을수록 자주), dmg AI의 데미지 배율, react/counter 맞은 직후 막거나 되받아칠 확률,
  // punish 상대가 굳었거나 계속 막고 있을 때 바로 알맞게 공격할 확률, grab 막고 있는 상대를 강공격 대신 잡을 확률, tech 잡기를 풀 확률
  // rush 대시로 파고들어 치는 빈도(초당), anti 뛰어드는 상대를 올려칠 확률, finish 연타를 강공격으로 끝낼 확률, link 연타 간격(초, 앞 공격의 후딜보다 짧으면 후딜이 끝나자마자 이어진다),
  // whiff 빗나간 강공격을 벌할 확률, cancel 맞힌 공격을 더 센 공격으로 캔슬할 확률, boss 보스의 공격 주기, warn 보스 경고 시간(초), mob 골렘과 고블린의 데미지 배율
  const AI_LEVELS = {
    easy:   { mult: 0.90, cd: 1.00, dmg: 1.0,  tele: 0.28, guard: 0.12, heavy: 0.16, chain: 0.3,  dash: 0.5, react: 0.28, counter: 0.16, punish: 0.25, jump: 0.15, ultTele: 0.44, parry: 0,    grab: 0.08, tech: 0.10, crowd: 1, rush: 0.15, anti: 0.1,  finish: 0.1,  link: 0.27, whiff: 0.1,  boss: 0.85, warn: 0.68, mob: 0.95, cancel: 0 },
    normal: { mult: 1.12, cd: 0.52, dmg: 1.18, tele: 0.17, guard: 0.20, heavy: 0.24, chain: 0.75, dash: 1.4, react: 0.46, counter: 0.46, punish: 0.6,  jump: 0.30, ultTele: 0.32, parry: 0.22, grab: 0.35, tech: 0.30, crowd: 2, rush: 0.8,  anti: 0.4,  finish: 0.35, link: 0.23, whiff: 0.2, boss: 0.90, warn: 0.64, mob: 0.92, cancel: 0.06 },
    hard:   { mult: 1.30, cd: 0.38, dmg: 1.28, tele: 0.12, guard: 0.26, heavy: 0.28, chain: 0.9,  dash: 2.2, react: 0.50, counter: 0.48, punish: 0.95,  jump: 0.45, ultTele: 0.25, parry: 0.45, grab: 0.45, tech: 0.55, crowd: 3, rush: 1.6,  anti: 0.75, finish: 0.6,  link: 0.23, whiff: 0.8,  boss: 1.25, warn: 0.51, mob: 1.1, cancel: 0.5 }
  };
  // AI는 선딜만큼 먼저 움직인다. 예고부터 맞기까지의 시간(tele, warn)이 난이도 표의 값과 같게 유지된다
  const AI_LEAD = { Light: COMBAT.sec(COMBAT.MOVES.light1.startup), Heavy: COMBAT.sec(COMBAT.MOVES.heavy.startup), Slam: COMBAT.sec(COMBAT.MOVES.heavy.startup), Ult: COMBAT.sec(COMBAT.MOVES.ult.startup) };
  const aiLead = pat => AI_LEAD[pat] || 0;
  const aiLevel = () => AI_LEVELS[save.aiDifficulty] || AI_LEVELS.normal;

  // 스토리는 뒤로 갈수록 상대의 체력과 데미지가 오른다 (주인공도 동료가 늘면 체력이 오른다).
  // [임무마다 오르는 체력, 데미지, 보스 체력 배율, 일식 마왕 체력 배율]
  const STORY_RAMP = { easy: [0.015, 0, 1.05, 1], normal: [0.02, 0.008, 1.2, 1.12], hard: [0.022, 0.01, 1.3, 1.2] };
  function storyFoe(o) {
    if (o.team !== "B") return o;
    const [hp, pow, boss, last] = STORY_RAMP[save.aiDifficulty] || STORY_RAMP.normal, max = o.maxHp || 100;
    if (o.hidden) return { ...o, maxHp: Math.round(max * last) };
    const n = Math.min(14, (save.story && save.story.q) || 0);
    return { ...o, maxHp: Math.round(max * (1 + hp * n) * (o.isBoss ? boss : 1)), pow: 1 + pow * n };
  }

  // Hidden Boss AI: every attack is telegraphed and locks its direction when the warning appears.
  // Phase 1: Slam / Charge / Blink. Phase 2 (50% HP): adds an arena-wide Nova to jump over and a Super.
  function updateHiddenBoss(a, foe, dist, dt) {
    const diff = save.aiDifficulty || "normal";
    const pace = (diff === "easy" ? 0.78 : (diff === "hard" ? 1.22 : 1.0)) * (a.enraged ? 1.2 : 1.0);
    const dir = foe.x >= a.x ? 1 : -1;

    if (!a.enraged && a.hp <= a.maxHp * 0.5) {
      a.enraged = true;
      a.aiTele = 0; a.aiPat = null; a.chargeT = 0; a.aiCd = 1.1; a.patIdx = 0; a.invuln = 1.0; a.vx = 0;
      telegraphs = [];
      superFlash = 0.30; shake(16, 0, 0, 0.4);
      AUDIO.sfx("BossRoar");
      ringFX.push({ x: a.x, y: 90, r: 20, maxR: 320, color: "#B67CFF", life: 0.5, max: 0.5 });
      spawnParticles(a.x, 100, "#B67CFF", 34, 460);
      showBanner("PHASE 2", LINES.ui("hbRage"), 1.9);
      return;
    }

    if (a.chargeT > 0) {
      a.chargeT -= dt;
      a.vx = a.facing * 900;
      pushAfterimage(a);
      if (Math.abs(foe.x - a.x) < 84 && foe.y <= 60) { a.chargeT = 0; a.vx = 0; performAttack(a, "heavy", true); }
      return;
    }

    if (a.aiTele > 0) {
      a.vx = 0; a.aiTele -= dt;
      if (a.aiTele > aiLead(a.aiPat)) return;
      a.aiTele = 0;
      const pat = a.aiPat; a.aiPat = null;
      if (pat === "Slam") performAttack(a, "heavy");
      else if (pat === "Ult") performAttack(a, "ult");
      else if (pat === "Charge") { a.chargeT = 0.34; AUDIO.sfx("Dash"); }
      else if (pat === "Blink") {
        AUDIO.sfx("Blink");
        spawnParticles(a.x, 90, "#B67CFF", 20, 320);
        pushAfterimage(a);
        a.x = a.blinkX; a.facing = foe.x >= a.x ? 1 : -1; a.invuln = 0.12;
        performAttack(a, "heavy", true);
      } else if (pat === "Nova") {
        AUDIO.sfx("Explosion");
        a.state = "Ultimate"; a.stateTime = 0;
        shake(17, 0, 0, 0.35);
        for (let i = -5; i <= 5; i++) ringFX.push({ x: i * 100, y: 12, r: 8, maxR: 88, color: "#B67CFF", life: 0.32, max: 0.32 });
        for (const vic of fighters) {
          if (vic.team === a.team || vic.hp <= 0 || vic.invuln > 0 || vic.y > 46) continue;
          resolveHit(a, vic, { dmg: 24, kbX: 260, kbY: 420, breaksGuard: false, hitSt: 0.07, sh: 14, kind: "nova", vfxCol: "#B67CFF" });
        }
      }
      return;
    }

    a.facing = dir;
    a.aiCd -= dt;
    const cycle = a.enraged ? ["Nova", "Blink", "Charge", "Slam"] : ["Slam", "Charge", "Blink"];
    const next = a.enraged && a.ult >= 100 ? "Ult" : cycle[a.patIdx % cycle.length];
    const reach = next === "Slam" ? 112 : (next === "Ult" ? 220 : 9999);
    a.vx = dist > 96 ? dir * 190 * pace : 0;
    if (a.aiCd > 0 || dist > reach) return;

    if (next !== "Ult") a.patIdx += 1;
    const dur = (next === "Nova" ? 0.85 : (next === "Ult" ? 0.75 : 0.60)) / (diff === "hard" ? 1.12 : 1);
    a.vx = 0; a.aiPat = next; a.aiTele = dur; a.aiCd = 1.35 / pace;
    let tx = a.x + dir * 50, w = 150;
    if (next === "Charge") { tx = a.x + dir * 190; w = 380; }
    else if (next === "Ult") { tx = a.x + dir * 125; w = 300; }
    else if (next === "Nova") { tx = 0; w = STAGE_MAX_X - STAGE_MIN_X; }
    else if (next === "Blink") {
      a.blinkX = Math.max(STAGE_MIN_X, Math.min(STAGE_MAX_X, foe.x - foe.facing * 88));
      tx = a.blinkX; w = 236;
    }
    telegraphs.push({ x: tx, w, label: LINES.ui("tg" + next), overhead: true, t: 0, dur });
    AUDIO.sfx("BossWarn");
  }

  const CHAIN_REACH = 420;
  // 화염 오니: 내려치기, 돌진, 뛰어올라 덮치기. 체력이 절반 아래면 불기둥과 필살기가 더해지고 내려치기를 두 번 한다.
  // 심연의 선장: 닻 내려치기, 멀리서 끌어당기는 닻 사슬(점프로 피함), 돌진. 체력이 절반 아래면 파도와 포격을 부른다.
  const BOSSES = {
    EnemyBoss: {
      color: "#FF6A2A", rage: "onRage", speed: 185, dash: 640, zoneFx: "pillar", burn: 1.5,
      cycle: ["Slam", "Charge", "Leap"], rageCycle: ["Flame", "Slam", "Leap", "Charge"]
    },
    AbyssCaptain: {
      color: "#4FE0D0", rage: "acRage", speed: 175, dash: 640, zoneFx: "splash", burn: 0,
      cycle: ["Slam", "Chain", "Charge"], rageCycle: ["Wave", "Chain", "Cannon", "Slam", "Charge"]
    }
  };
  const BOSS_REACH = { Slam: 112, Chain: CHAIN_REACH - 30, Charge: 270, Leap: 430, Ult: 230, Flame: 9999, Cannon: 9999, Wave: 9999 };
  const LEAP_TIME = 0.5, ZONE_W = 104;
  const clampX = x => Math.max(STAGE_MIN_X + 20, Math.min(STAGE_MAX_X - 20, x));

  // 바닥의 표시된 자리를 한꺼번에 때린다. 벗어나거나 막거나 뛰어넘어 피한다.
  function bossBlast(a, def, xs, w, dmg, maxY) {
    for (const vic of fighters) {
      if (vic.team === a.team || vic.hp <= 0 || vic.invuln > 0 || vic.y > maxY) continue;
      const hit = xs.find(x => Math.abs(vic.x - x) <= w / 2);
      if (hit === undefined) continue;
      resolveHit(a, vic, { dmg: Math.round(dmg * damagePower(a)), kbX: 260, kbY: 360, breaksGuard: false, hitSt: 0.06, sh: 12, kind: "heavy", vfxCol: def.color, burn: def.burn });
    }
  }
  function bossRelease(a, def, pat, foe) {
    if (pat === "Slam") performAttack(a, "heavy");
    else if (pat === "Ult") performAttack(a, "ult");
    else if (pat === "Charge") { a.vx = a.facing * def.dash; a.lunge = 0.22; a.lungeAtk = "heavy"; AUDIO.sfx("Dash"); }
    else if (pat === "Leap") { a.leapT = LEAP_TIME; a.vy = GRAVITY * LEAP_TIME / 2; a.leapV = (a.blinkX - a.x) / LEAP_TIME; AUDIO.sfx("Jump"); }
    else if (pat === "Wave") { a.state = "Ultimate"; a.stateTime = 0; if (!GIMMICK.state()) GIMMICK.start(); }
    else if (pat === "Chain") {
      a.state = "Attack"; a.stateTime = 0; a.move = "heavy"; MOTION.swing(a);
      AUDIO.sfx("Clash");
      beams.push({ x: a.x + a.facing * 50, y: 40, dir: a.facing, len: CHAIN_REACH - 50, color: "#4FE0D0", life: 0.34, max: 0.34, kind: "chain" });
      for (const vic of fighters) {
        const dx = (vic.x - a.x) * a.facing;
        if (vic.team === a.team || vic.hp <= 0 || vic.invuln > 0 || vic.y > 46 || dx < -26 || dx > CHAIN_REACH) continue;
        resolveHit(a, vic, { dmg: Math.round(15 * damagePower(a)), kbX: Math.round((78 - dx) * 9.6), kbY: 120, breaksGuard: false, hitSt: 0.06, sh: 10, kind: "heavy", vfxCol: "#4FE0D0" });
      }
      a.aiCd = Math.min(a.aiCd, 0.3);
    } else if (a.zones) { // Flame, Cannon
      a.state = "Ultimate"; a.stateTime = 0;
      AUDIO.sfx("Explosion");
      shake(13, 0, 1, 0.25);
      for (const x of a.zones) {
        beams.push({ x, y: 0, dir: 1, color: def.color, life: 0.42, max: 0.42, kind: def.zoneFx, n: 2 });
        spawnParticles(x, 20, def.color, 8, 320);
      }
      bossBlast(a, def, a.zones, ZONE_W, 18, 90);
      a.zones = null;
    }
  }
  function bossWarn(a, foe, pat, dur) {
    const dir = a.facing, mark = (x, w, label) => telegraphs.push({ x, w, label: label ? LINES.ui("tg" + pat) : "", overhead: true, t: 0, dur });
    a.vx = 0; a.aiPat = pat; a.aiTele = dur;
    if (pat === "Leap") { // 경고는 내려앉는 순간까지 이어진다
      a.blinkX = clampX(foe.x); a.aiTele = dur * 0.7; dur = a.aiTele + LEAP_TIME;
      mark(a.blinkX, 200, true);
    } else if (pat === "Flame" || pat === "Cannon") {
      // 상대가 선 자리와 그 양옆. 사이의 틈이나 바깥으로 피할 수 있다
      const gap = ZONE_W + 74;
      a.zones = [0, -1, 1].map(i => foe.x + i * gap).filter(x => Math.abs(x) <= STAGE_MAX_X + ZONE_W / 2);
      a.zones.forEach((x, i) => mark(x, ZONE_W, i === 0));
    } else {
      const [off, w] = { Slam: [50, 150], Chain: [CHAIN_REACH / 2, CHAIN_REACH], Charge: [130, 270], Ult: [125, 300], Wave: [0, 130] }[pat];
      mark(a.x + dir * off, w, true);
    }
    AUDIO.sfx("BossWarn");
  }
  function updateBoss(a, def, foe, dist, dt) {
    const lv = aiLevel(), pace = lv.boss * (a.enraged ? 1.15 : 1);
    const dir = foe.x >= a.x ? 1 : -1;
    if (a.leapT > 0) {
      a.leapT -= dt; a.vx = a.leapV; a.facing = a.leapV >= 0 ? 1 : -1;
      pushAfterimage(a);
      if (a.leapT > 0) return;
      a.y = 0; a.vy = 0; a.vx = 0; a.state = "Attack"; a.stateTime = 0; a.squashX = 1.25; a.squashY = 0.78;
      AUDIO.sfx("BodyFall"); AUDIO.sfx("Explosion");
      shake(15, 0, 1, 0.28);
      ringFX.push({ x: a.x, y: 12, r: 14, maxR: 150, color: def.color, life: 0.3, max: 0.3 });
      spawnParticles(a.x, 8, def.color, 22, 380);
      bossBlast(a, def, [a.x], 200, 20, 46);
      return;
    }
    if (!a.enraged && a.hp <= a.maxHp * 0.5) {
      a.enraged = true; a.aiTele = 0; a.aiPat = null; a.again = false; a.zones = null; a.aiCd = 0.7; a.patIdx = 0; a.invuln = 0.8; a.vx = 0;
      telegraphs = [];
      shake(14, 0, 0, 0.35);
      AUDIO.sfx("BossRoar");
      ringFX.push({ x: a.x, y: 90, r: 20, maxR: 300, color: def.color, life: 0.5, max: 0.5 });
      spawnParticles(a.x, 100, def.color, 30, 440);
      showBanner("PHASE 2", LINES.ui(def.rage), 1.9);
      return;
    }
    if (a.aiTele > 0) {
      a.vx = 0; a.aiTele -= dt;
      if (a.aiTele > aiLead(a.aiPat)) return;
      a.aiTele = 0;
      const pat = a.aiPat; a.aiPat = null;
      bossRelease(a, def, pat, foe);
      // 화가 나면 내려치기를 이어서 한 번 더 한다. 패링당하면 이어지지 않는다
      if (pat === "Slam" && a.enraged && !a.again && a.stun <= 0) a.again = true;
      else a.again = false;
      return;
    }
    a.facing = dir;
    if (a.again) {
      if (a.atkCd > 0) { a.vx = dist > 96 ? dir * def.speed : 0; return; }
      bossWarn(a, foe, "Slam", lv.warn * 0.8);
      return;
    }
    a.aiCd -= dt;
    const cycle = a.enraged ? def.rageCycle : def.cycle;
    const next = a.enraged && a.monsterKey === "EnemyBoss" && a.ult >= 100 ? "Ult" : cycle[a.patIdx % cycle.length];
    a.vx = dist > 96 ? dir * def.speed * pace : 0;
    if (a.aiCd > 0 || a.atkCd > 0 || dist > BOSS_REACH[next]) return;
    if (next !== "Ult") a.patIdx += 1;
    a.aiCd = 0.8 / pace;
    bossWarn(a, foe, next, lv.warn * ({ Chain: 1.2, Flame: 1.35, Cannon: 1.35, Ult: 1.3 }[next] || 1));
  }

  function updateAI(a, dt) {
    let best = null, bestD = 1e9;
    for (const f of fighters) {
      if (f === a || f.hp <= 0 || f.team === a.team || f.isDummy) continue;
      const d = Math.abs(f.x - a.x);
      if (d < bestD) { bestD = d; best = f; }
    }
    if (!best) { a.vx = 0; a.guarding = false; return; }
    if (inWindup(a)) { a.vx = 0; a.aiCd -= dt; if (a.aiTele > 0) a.aiTele -= dt; return; } // 선딜 동안에는 따라가거나 돌아서지 않는다
    if (a.hidden) { updateHiddenBoss(a, best, bestD, dt); return; }
    if (a.isBoss && BOSSES[a.monsterKey]) { updateBoss(a, BOSSES[a.monsterKey], best, bestD, dt); return; }
    const lv = aiLevel();
    const isFighter = !a.monsterKey;
    // 맞힌 공격을 한 번만 보고 더 센 공격으로 이을지 정한다
    if (isFighter && a.contact && a.atkCd > 0 && !a.aiLinked) {
      a.aiLinked = true;
      const next = a.ult >= 100 && canCancel(a, "ult") ? "ult" : (canCancel(a, "heavy") ? "heavy" : null);
      if (next && Math.random() < lv.cancel) { a.aiTele = 0; a.aiPat = null; a.aiChain = 0; performAttack(a, next); return; }
    }

    if (a.aiGuard > 0) {
      a.aiGuard = a.guarding ? a.aiGuard - dt : 0;
      a.guarding = a.aiGuard > 0;
      a.vx *= 0.7;
      return;
    }
    // Right after hitstun a fighter may block the rest of the string (a heavy breaks it) or hit back
    if (a.aiReact) {
      a.aiReact = false;
      const roll = isFighter ? Math.random() : 1;
      // 연달아 맞을수록 더 잘 막는다
      const block = Math.min(0.75, lv.react * (1 + (a.aiHits - 1) * 0.2));
      if (roll < block) {
        a.aiHits = 0;
        a.guarding = true; a.aiGuard = 0.35 + Math.random() * 0.3; a.aiCd = 0;
        a.guardStart = performance.now() / 1000 - (Math.random() < lv.parry ? 0 : 1);
        return;
      }
      if (roll < block + lv.counter && bestD < 110) { a.facing = best.x >= a.x ? 1 : -1; performAttack(a, "light"); a.aiCd = 0.3; return; }
    }
    a.facing = best.x >= a.x ? 1 : -1;

    if (a.aiTele > 0) {
      a.vx = 0; a.aiTele -= dt;
      if (a.aiTele <= aiLead(a.aiPat || "Light")) {
        a.aiTele = 0;
        const pat = a.aiPat;
        a.aiPat = null;
        if (pat === "Pounce") { a.vx = a.facing * 680; a.lunge = 0.24; a.lungeAtk = "light"; AUDIO.sfx("Dash"); }
        else if (pat === "Ult") performAttack(a, "ult");
        else if (pat === "Throw") performThrow(a);
        else {
          performAttack(a, pat === "Heavy" ? "heavy" : "light");
          if (a.aiChain > 0 && bestD < 130 && a.stun <= 0) {
            a.aiChain -= 1;
            if (isFighter && a.aiChain === 0 && Math.random() < lv.finish) a.aiPat = "Heavy";
            a.aiTele = Math.max(isFighter ? lv.link : 0.25, a.atkCd + 0.01) + aiLead(a.aiPat || "Light"); // 앞 공격의 후딜이 끝나자마자 이어진다
          } else if (a.monsterKey === "EnemyRusher") a.aiBack = 0.22; // 치고 빠진다
        }
      }
      return;
    }

    const spdBase = a.monsterKey === "EnemyRusher" ? 275 : 225;
    const spd = spdBase * lv.mult;
    if (a.aiBack > 0) { a.aiBack -= dt; a.vx = -a.facing * spd * 0.9; return; }

    if (isFighter && a.ult >= 100 && bestD < 190 && Math.abs(best.y - a.y) < 100) {
      a.vx = 0; a.aiPat = "Ult"; a.aiTele = lv.ultTele; a.aiChain = 0;
      return;
    }

    const crowded = (max = lv.crowd) => fighters.filter(f => f !== a && f.team === a.team && !f.isPlayer && f.hp > 0 && (f.aiTele > 0 || f.lunge > 0 || f.swing || f.state === "Attack")).length >= max;
    if (isFighter && best.y > 40 && bestD < 120 && a.y <= 4 && a.atkCd <= 0) { // 뛰어드는 상대는 한 번만 보고 올려칠지 정한다
      if (!a.aiRead) { a.aiRead = true; if (best.vy < 0 && Math.random() < lv.anti) { a.vx = 0; performAttack(a, "heavy"); a.aiCd = 0.4; return; } }
    } else if (best.y <= 4) a.aiRead = false;
    if (a.monsterKey === "EnemyRusher" && bestD > 94) { // 고블린은 멀리서 덮친다
      a.aiCd -= dt;
      if (a.aiCd <= 0 && bestD > 130 && bestD < 230 && !crowded(1)) {
        a.vx = 0; a.aiPat = "Pounce"; a.aiTele = lv.tele + 0.18; a.aiCd = (1.5 + Math.random() * 0.8) * lv.cd + 2.0;
        return;
      }
    }
    if (bestD > 94) {
      // Wait behind an ally instead of walking into its back
      const queued = fighters.some(f => f !== a && f.hp > 0 && f.team === a.team && !f.isPlayer &&
        (f.x - a.x) * a.facing > 0 && Math.abs(f.x - a.x) < 62 && Math.abs(f.x - best.x) < bestD);
      a.vx = queued ? 0 : a.facing * spd;
      if (isFighter && !queued) {
        if (bestD > 190 && bestD < 280 && a.dashCd <= 0 && Math.random() < lv.rush * dt) { doDash(a); a.aiCd = Math.min(a.aiCd, 0.04); }
        else if (bestD > 280 && Math.random() < lv.dash * dt) doDash(a);
        else if (bestD < 260 && a.y <= 4 && Math.random() < lv.jump * dt) doJump(a);
      }
      return;
    }

    a.vx = 0;
    if (bestD <= 94) a.aiCd -= dt;
    // An opening (a stunned foe, or one that keeps blocking) is noticed once, then punished without waiting
    const missed = best.atkCd > 0.2 && best.state === "Attack" && a.stun <= 0 && Math.random() < lv.whiff;
    const opening = isFighter && (best.stun > 0.12 || missed || (best.guarding && performance.now() / 1000 - best.guardStart > 0.35));
    if (!opening) a.aiSaw = false;
    else if (!a.aiSaw) { a.aiSaw = true; if (Math.random() < lv.punish) { a.aiPunish = true; a.aiCd = Math.min(a.aiCd, 0.08); } }
    if (a.aiCd > 0 || a.atkCd > 0) return;
    // Only a few enemies may swing at once, so groups stay readable
    if (crowded()) { a.aiCd = 0.12; return; }

    if (isFighter && a.aiPunish) {
      a.aiPunish = false;
      a.aiPat = best.guarding ? (Math.random() < lv.grab ? "Throw" : "Heavy") : "Light"; // a heavy or a throw beats the guard
      a.aiChain = a.aiPat === "Light" ? 1 : 0;
    } else if (isFighter) {
      const roll = Math.random();
      if (roll < lv.guard) {
        a.guarding = true; a.aiGuard = 0.4 + Math.random() * 0.4; a.aiCd = 0.25;
        a.guardStart = performance.now() / 1000 - (Math.random() < lv.parry ? 0 : 1);
        return;
      }
      if (roll < lv.guard + 0.12) { a.aiBack = 0.26; a.aiCd = 0.3; return; }
      a.aiPat = Math.random() < lv.heavy ? "Heavy" : "Light";
      a.aiChain = a.aiPat === "Light" && Math.random() < lv.chain ? 1 + Math.floor(Math.random() * 2) : 0;
    }
    a.aiTele = lv.tele;
    // 골렘은 가끔 가드를 부수는 강공격을 한다. 대신 준비가 길어 피하거나 끊을 수 있다
    if (a.monsterKey === "EnemyMelee" && Math.random() < 0.22) { a.aiPat = "Heavy"; a.aiTele = lv.tele + 0.24; }
    a.aiCd = (1.05 + Math.random() * 0.5) * (isFighter ? lv.cd : lv.cd * 0.6 + 0.4);
  }

  // Painted stage backdrops. The bottom edge of the picture sits on the back edge of the floor.
  const stageArt = {};
  const stageArtUrl = id => `assets/stages/${id}.png`;
  for (const s of STAGES) { stageArt[s.id] = new Image(); stageArt[s.id].src = stageArtUrl(s.id); }
  // 스토리에서만 쓰는 그림: 등대가 꺼진 항구(7장), 검은 해가 뜬 마을(8장), 아침이 온 마을
  for (const id of ["MoonlitHarborDark", "MidnightStreetDark", "MidnightStreetDawn"]) { stageArt[id] = new Image(); stageArt[id].src = stageArtUrl(id); }

  // 화면의 픽셀 칸에 맞춘 위치. 카메라가 조금씩 움직일 때 그림이 떨리지 않는다
  const view = { ox: 0, oy: 0, zoom: 1 };
  const screenScale = (W, H) => W < 760 ? Math.max(0.68, W / 820) : Math.max(1, Math.min(W / 1280, H / 720));
  const snapX = x => (Math.round(x * view.zoom + view.ox) - view.ox) / view.zoom;
  const snapY = y => (Math.round(y * view.zoom + view.oy) - view.oy) / view.zoom;

// 데미지 숫자: 화면 좌표에서 정수 배율로 찍는다. 화면 밖이나 체력 바 뒤로 나가지 않게 한다
  function drawPopups(W, respScale) {
    if (!popups.length) return;
    const P = VISUAL.popup, limit = popupLimit();
    ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.imageSmoothingEnabled = false; ctx.textAlign = "center"; ctx.lineJoin = "round";
    for (const pp of popups) {
      const left = Math.max(0, pp.life / pp.max), shrink = 1 - (1 - P.shrink) * (1 - left), cell = Math.max(2, Math.round(P.size[pp.big ? 1 : 0] * respScale));
      const spr = PIXEL.textSprite(pp.text, pp.color), size = cell * 12 * (spr ? 1 : 0.85);
      if (!spr) ctx.font = I18N.hud(size);
      const w = (spr ? spr.width * cell : ctx.measureText(pp.text).width + 8) * shrink, h = (spr ? spr.height * cell : size) * shrink;
      const x = Math.max(w / 2 + 6, Math.min(W - w / 2 - 6, view.ox + (pp.x - camX) * view.zoom)), y = Math.max(limit + 4 + h, view.oy - pp.y * view.zoom);
      ctx.globalAlpha = Math.min(1, left / P.fade);
      if (spr) { ctx.drawImage(spr, Math.round(x - w / 2), Math.round(y - h), Math.round(w), Math.round(h)); continue; }
      ctx.save(); ctx.translate(Math.round(x), Math.round(y)); ctx.scale(shrink, shrink);
      ctx.lineWidth = Math.max(4, cell * 2); ctx.strokeStyle = P.outline; ctx.strokeText(pp.text, 0, cell); ctx.strokeText(pp.text, 0, 0);
      ctx.fillStyle = pp.color; ctx.fillText(pp.text, 0, 0);
      ctx.restore();
    }
    ctx.restore();
  }

    function drawStageArt(st, viewW, viewH) {
    const img = stageArt[mode === "Story" ? STORY.artOf(st.id) : st.id];
    if (!img || !img.complete || img.naturalWidth === 0) return false;
    const PARALLAX = 0.25;
    const k = Math.max((viewW + STAGE_MAX_X * 2 * PARALLAX + 40) / img.naturalWidth, (viewH + 40) / img.naturalHeight);
    const w = img.naturalWidth * k, h = img.naturalHeight * k;
    ctx.drawImage(PIXEL.toneImage(img, st.id), snapX(-w / 2 - camX * PARALLAX), snapY(-h), Math.ceil(w), Math.ceil(h));
    return true;
  }

  // Floor boards that widen towards the viewer
  function drawFloor(st, half) {
    ctx.fillStyle = st.floor;
    ctx.fillRect(-half, 0, half * 2, 420);
    let y = 0;
    for (let row = 0; y < 420; row++) {
      const h = 16 + row * 9;
      ctx.fillStyle = row % 2 ? "rgba(0,0,0,0.10)" : "rgba(255,255,255,0.05)";
      ctx.fillRect(-half, y, half * 2, h);
      ctx.fillStyle = st.plank;
      ctx.fillRect(-half, y + h - 3, half * 2, 3);
      const gap = 190 + row * 34, off = row % 2 ? gap / 2 : 0;
      const n = Math.ceil((half + STAGE_MAX_X) / gap) + 1;
      for (let i = -n; i <= n; i++) {
        const x = Math.round(i * gap + off - camX);
        ctx.fillStyle = st.plank;
        ctx.fillRect(x, y, 3, h);
        ctx.fillStyle = "rgba(0,0,0,0.22)";
        ctx.fillRect(x + 9, y + 5, 3, 3);
        ctx.fillRect(x - 9, y + 5, 3, 3);
        ctx.fillStyle = "rgba(255,255,255,0.05)";
        ctx.fillRect(x + 34, y + Math.round(h * 0.45), Math.round(gap * 0.4), 2);
      }
      y += h;
    }
    ctx.fillStyle = "rgba(0,0,0,0.28)";
    ctx.fillRect(-half, 4, half * 2, 5);
    ctx.fillStyle = st.accent;
    ctx.fillRect(-half, 0, half * 2, 4);
  }

  // 번개, 불기둥, 얼음 송곳 (원점은 바닥)
  const SOLID_BEAMS = new Set(["chain", "wave", "splash", "ice"]); // 빛이 아니라 물체라서 가산 합성을 쓰지 않는다
  function drawSkillColumn(ctx, bm, alpha) {
    if (bm.kind === "bolt") {
      for (const [w, col] of [[16, bm.color], [6, "#FFFFFF"]]) {
        ctx.strokeStyle = col; ctx.lineWidth = w * alpha + 1; ctx.lineJoin = "miter";
        ctx.beginPath(); ctx.moveTo(Math.sin(bm.seed) * 40, -620);
        for (let i = 1; i < 9; i++) ctx.lineTo(Math.sin(bm.seed + i * 2.7) * 34, -620 + i * 69);
        ctx.lineTo(0, 0); ctx.stroke();
      }
      ctx.fillStyle = bm.color; ctx.fillRect(-60 * alpha, -8, 120 * alpha, 10);
    } else if (bm.kind === "pillar") {
      const h = 300 * Math.min(1, (1 - alpha) * 3 + 0.3);
      for (const [w, col, k] of [[84, bm.color, 1], [54, "#FF9A3C", 0.85], [24, "#FFE9A0", 0.65]]) {
        ctx.fillStyle = col;
        for (let y = 0; y < h * k; y += 14) {
          const ww = w * alpha * (1 - y / (h * k) * 0.6);
          ctx.fillRect(-ww * 0.5 + Math.sin(y * 0.09 + bm.life * 40) * 9, -y - 14, ww, 15);
        }
      }
    } else if (bm.kind === "chain") { // 선장의 닻과 사슬
      const k = Math.sin(Math.min(1, (1 - alpha) * 1.1) * Math.PI), end = bm.len * Math.max(0.15, k);
      for (let x = 0; x < end; x += 18) { ctx.fillStyle = (x / 18) % 2 ? "#5E6B78" : "#A9B8C4"; ctx.fillRect(x, -5, 14, 9); }
      ctx.fillStyle = "#3C4752"; ctx.fillRect(end - 6, -9, 46, 17); ctx.fillRect(end + 26, -38, 14, 74);
      ctx.fillStyle = bm.color; ctx.fillRect(end + 10, -46, 24, 12); ctx.fillRect(end + 10, 32, 24, 12);
    } else if (bm.kind === "wave") { // 바닥을 따라 밀려오는 물마루
      const k = 1 - alpha, head = bm.len * Math.min(1, k * 1.25);
      for (let i = 0; i < 9; i++) {
        const bx = head - i * 26, h = (92 - i * 8) * Math.min(1, alpha * 3);
        if (bx < -20) continue;
        ctx.fillStyle = bm.color; ctx.globalAlpha *= 0.85; ctx.fillRect(Math.round(bx), -h, 28, h); ctx.globalAlpha /= 0.85;
        ctx.fillStyle = "#BFF6EE"; ctx.fillRect(Math.round(bx), -h, 28, 8);
      }
      ctx.fillStyle = "#FFFFFF"; ctx.fillRect(Math.round(head) + 4, -104, 26, 12); ctx.fillRect(Math.round(head) + 24, -92, 12, 16);
    } else if (bm.kind === "splash") { // 메친 자리에서 솟는 물기둥
      const up = Math.sin(Math.min(1, (1 - alpha) * 1.15) * Math.PI);
      const n = bm.n || 4;
      for (let i = -n; i <= n; i++) {
        const h = up * (210 - Math.abs(i) * 38 + (i * 29 % 17));
        ctx.fillStyle = i % 2 ? bm.color : "#1FA39A"; ctx.fillRect(i * 20 - 10, -h, 20, h);
        ctx.fillStyle = "#FFFFFF"; ctx.fillRect(i * 20 - 10, -h - 6, 20, 8);
      }
    } else if (bm.kind === "ice") {
      const n = 7, grow = Math.min(1, (1 - alpha) * 8);
      for (let i = 0; i < n; i++) {
        const x = (i + 0.5) * bm.len / n, h = (60 + ((i * 47) % 70) + i * 6) * Math.min(1, Math.max(0, grow * 1.6 - i * 0.08));
        ctx.fillStyle = bm.color;
        ctx.beginPath(); ctx.moveTo(x - 22, 2); ctx.lineTo(x + 8, -h); ctx.lineTo(x + 24, 2); ctx.fill();
        ctx.fillStyle = "#F2FDFF";
        ctx.beginPath(); ctx.moveTo(x - 8, 2); ctx.lineTo(x + 8, -h); ctx.lineTo(x + 6, 2); ctx.fill();
      }
    }
  }

  // Rendering (Multi-Layer Parallax + Stage Landmarks + Dynamic Shadows + 16-Bit Sprites + VFX)
  function render() {
    const W = canvas.width, H = canvas.height;
    if (W <= 0 || H <= 0) return;
    const st = getStage();
    ctx.imageSmoothingEnabled = false;

    // 1) Sky Gradient
    const g = ctx.createLinearGradient(0, 0, 0, H);
    st.sky.forEach((c, idx) => g.addColorStop(idx / (st.sky.length - 1), c));
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);

    // Guarantee floor sits cleanly ABOVE the bottom control deck on every screen size!
    LOBBY.sync();
    const village = LOBBY.active() ? LOBBY.view(W, H, deckH) : null;
    const floorY = village ? village.floorY : Math.min(Math.round(H * 0.78), H - deckH - 36);
    const respScale = screenScale(W, H), font = village ? I18N.cf : I18N.hud;
    const totalZoom = village ? village.zoom : camZoom * respScale;
    const [sx, sy] = shakeOffset().map(Math.round);
    const { solid, glow } = PIXEL;
    view.ox = Math.round(W * 0.5) + sx; view.oy = floorY + sy; view.zoom = totalZoom;
    PIXEL.begin(W, H, view.ox, view.oy, totalZoom, PIXEL.cellSize(respScale));

    ctx.save();
    ctx.translate(view.ox, view.oy);
    ctx.scale(totalZoom, totalZoom);

    const half = W * 0.5 / totalZoom + 40;
    if (!(village ? LOBBY.draw(ctx, camX) : drawStageArt(st, W / totalZoom, floorY / totalZoom))) {
    // 2) Twinkling Pixel Stars, Drifting Clouds & Glowing Sun / Moon
    const nowSec = performance.now() / 1000;
    for (let i = 0; i < 28; i++) {
      const stX = ((i * 197) % 1400) - 700 - camX * 0.04;
      const stY = -H * 0.72 + ((i * 73) % Math.max(120, Math.floor(H * 0.36)));
      const tw = 0.35 + 0.55 * Math.abs(Math.sin(nowSec * 1.8 + i));
      ctx.fillStyle = `rgba(244,239,230,${tw.toFixed(2)})`;
      ctx.fillRect(stX, stY, i % 3 === 0 ? 4 : 2, i % 3 === 0 ? 4 : 2);
    }

    // Sun / Moon with multi-ring pixel aura
    const sunX = -camX * 0.08, sunY = -Math.min(H * 0.44, 290);
    const pulse = Math.sin(nowSec * 2.2) * 8;
    ctx.fillStyle = st.id === "EclipseDojo" ? "rgba(255, 86, 52, 0.22)" : "rgba(255, 217, 120, 0.14)";
    ctx.beginPath(); ctx.arc(sunX, sunY, 112 + pulse, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = st.sun;
    ctx.beginPath(); ctx.arc(sunX, sunY, 72, 0, Math.PI * 2); ctx.fill();
    if (st.sunRim) { ctx.strokeStyle = st.sunRim; ctx.lineWidth = 6; ctx.stroke(); }

    // Drifting pixel clouds
    for (const cl of clouds) {
      const cx = cl.x - camX * 0.12;
      ctx.fillStyle = "rgba(255,245,235,0.12)";
      ctx.fillRect(cx, cl.y, cl.w, cl.h);
      ctx.fillRect(cx + 18, cl.y - 10, cl.w - 36, 12);
    }

    // 3) Parallax Far Mountains & Stage-Specific Silhouettes
    ctx.fillStyle = st.far;
    for (let i = -5; i <= 5; i++) {
      const bx = i * 240 - camX * 0.20;
      const bh = 190 + (Math.abs(i * 37) % 90);
      ctx.fillRect(bx, -bh, 210, bh + 10);
      if (st.id === "NeonSubway" || st.id === "RooftopRain") {
        // City skyline antennas & neon tops
        ctx.fillStyle = st.accent;
        ctx.fillRect(bx + 18, -bh + 14, 174, 4);
        ctx.fillStyle = st.far;
        ctx.fillRect(bx + 98, -bh - 28, 6, 28);
      } else {
        // Pagoda / Temple roof eaves
        ctx.fillRect(bx - 16, -bh - 14, 242, 16);
        ctx.fillRect(bx + 24, -bh - 34, 162, 20);
      }
    }

    // Center Stage Landmark (Torii Gate / Eclipse Banner / Neon Arch / Forge Glow)
    if (st.id === "MidnightStreet") {
      const tx = -camX * 0.35;
      ctx.fillStyle = "#8C2C30";
      ctx.fillRect(tx - 90, -175, 16, 175);
      ctx.fillRect(tx + 74, -175, 16, 175);
      ctx.fillRect(tx - 118, -188, 236, 18);
      ctx.fillRect(tx - 98, -152, 196, 12);
      ctx.fillStyle = "#EEB25C";
      ctx.fillRect(tx - 10, -170, 20, 20);
    } else if (st.id === "VolcanoForge") {
      const mg = ctx.createLinearGradient(0, -120, 0, 0);
      mg.addColorStop(0, "rgba(255, 100, 30, 0)");
      mg.addColorStop(1, "rgba(255, 100, 30, 0.38)");
      ctx.fillStyle = mg;
      ctx.fillRect(-1000, -120, 2000, 120);
    } else if (st.id === "SkyTemple") {
      ctx.fillStyle = "rgba(255, 240, 200, 0.08)";
      for (let i = -2; i <= 2; i++) {
        ctx.beginPath();
        ctx.moveTo(i * 220 - 40 - camX * 0.25, -420);
        ctx.lineTo(i * 220 + 60 - camX * 0.25, -420);
        ctx.lineTo(i * 220 + 140 - camX * 0.25, 0);
        ctx.lineTo(i * 220 - 10 - camX * 0.25, 0);
        ctx.fill();
      }
    }

    // 4) Parallax Mid Buildings + Swaying Glowing Paper Lanterns
    for (let i = -6; i <= 6; i++) {
      const bx = i * 190 - camX * 0.45;
      const bh = 126 + (Math.abs(i * 53) % 80);
      ctx.fillStyle = st.mid;
      ctx.fillRect(bx, -bh, 136, bh);
      ctx.fillStyle = st.plank;
      ctx.fillRect(bx - 10, -bh - 10, 156, 12);
      ctx.fillStyle = st.accent;
      ctx.fillRect(bx + 22, -bh + 24, 28, 18);
      if (st.id === "NeonSubway" || st.id === "RooftopRain") {
        ctx.fillStyle = i % 2 === 0 ? "rgba(120, 228, 255, 0.35)" : "rgba(255, 86, 180, 0.35)";
        ctx.fillRect(bx + 70, -bh + 20, 44, 26);
      } else {
        const sway = Math.sin(nowSec * 2.4 + i) * 4;
        const lx = bx + 114 + sway, ly = -bh + 32;
        ctx.fillStyle = "rgba(255, 190, 92, 0.22)";
        ctx.beginPath(); ctx.arc(lx, ly, 24, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = "#FF8C42";
        ctx.fillRect(lx - 8, ly - 10, 16, 20);
        ctx.fillStyle = "#FFE694";
        ctx.fillRect(lx - 4, ly - 6, 8, 12);
      }
    }

    // Cheering 16-bit Pixel Crowd Silhouettes & Wooden Arena Railing
    const crowdBob = Math.abs(Math.sin(nowSec * 5.2)) * 5;
    for (let i = -12; i <= 12; i++) {
      const cx = i * 64 - camX * 0.72;
      const bob = (i % 2 === 0 ? crowdBob : (5 - crowdBob));
      ctx.fillStyle = "#160E1E";
      ctx.fillRect(cx - 12, -46 - bob, 24, 34);
      ctx.fillRect(cx - 8, -62 - bob, 16, 16);
    }
    ctx.fillStyle = st.plank;
    ctx.fillRect(-1200 - camX * 0.85, -34, 2400, 10);
    ctx.fillRect(-1200 - camX * 0.85, -14, 2400, 6);
    for (let i = -14; i <= 14; i++) {
      ctx.fillRect(i * 110 - camX * 0.85, -38, 10, 40);
    }
    }

    // 5) Floor
    if (!village) { drawFloor(PIXEL.toneStage(st), half); GIMMICK.drawBack(ctx, camX, half); STORY.drawBack(ctx, camX); }

    // Super Flash Dramatic Arena Dimming!
    if (superFlash > 0) {
      ctx.fillStyle = `rgba(10, 5, 18, ${(superFlash * 2.2).toFixed(2)})`;
      ctx.fillRect(-half - 60, -floorY / totalZoom - 60, (half + 60) * 2, H / totalZoom + 120);
    }

    // 카운터: 뒤쪽 배경만 잠깐 어두워진다
    if (FX.dimLeft() > 0 && save.hitFlash !== false) {
      ctx.fillStyle = `rgba(9, 9, 20, ${(VISUAL.counter.dimAlpha * Math.min(1, FX.dimLeft() / 0.08)).toFixed(2)})`;
      ctx.fillRect(-half - 60, -floorY / totalZoom - 60, (half + 60) * 2, H / totalZoom + 120);
    }

    // 필살기 컷인, K.O. 순간의 붉은 배경, 바닥에 깔리는 이펙트 (fx.js)
    ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); FX.drawCut(ctx, W, superBand(), PIXEL.cellSize(respScale)); ctx.restore();
    const koShot = FX.koFlash() > 0 && save.hitFlash !== false;
    if (koShot) {
      ctx.fillStyle = "#C8324A"; ctx.fillRect(-half - 60, -floorY / totalZoom - 60, (half + 60) * 2, H / totalZoom + 120);
      ctx.fillStyle = "#3A0E1C"; ctx.fillRect(-half - 60, 0, (half + 60) * 2, H / totalZoom);
    }
    FX.draw(solid, glow, camX, true);
    PIXEL.flush(ctx);

    // 6) Boss Ground Telegraph Warning Strips (0.6s!)
    for (const tg of telegraphs) {
      const ratio = Math.min(1, tg.t / tg.dur);
      const tgX = tg.x - camX;
      ctx.fillStyle = "rgba(218, 62, 88, 0.45)";
      ctx.fillRect(tgX - tg.w * 0.5, -10, tg.w, 22);
      ctx.fillStyle = "rgba(238, 178, 92, 0.78)";
      ctx.fillRect(tgX - (tg.w * ratio) * 0.5, -6, tg.w * ratio, 14);
      ctx.strokeStyle = "#EEB25C"; ctx.lineWidth = 2;
      ctx.strokeRect(tgX - tg.w * 0.5, -10, tg.w, 22);
      if (tg.overhead) continue; // label is drawn above the fighters instead
      ctx.fillStyle = "#EEB25C"; ctx.font = font(18); ctx.textAlign = "center";
      ctx.fillText(tx(tg.label), tgX, -26);
    }

    // 7) Arena Power-Up Drops
    for (const d of drops) {
      const dx = d.x - camX, dy = -d.y - 26 - Math.sin(d.bob) * 8;
      ctx.fillStyle = "rgba(255,255,255,0.18)";
      ctx.beginPath(); ctx.arc(dx, dy, 22, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = d.color;
      ctx.fillRect(dx - 14, dy - 14, 28, 28);
      ctx.strokeStyle = "#E4F0DC"; ctx.lineWidth = 2;
      ctx.strokeRect(dx - 14, dy - 14, 28, 28);
      ctx.fillStyle = "#ECF4E4"; ctx.font = font(12); ctx.textAlign = "center";
      ctx.fillText(tx(d.label), dx, dy - 24);
    }

    // 8) Colored Character-Accurate Dash Afterimages
    for (const af of afterimages) {
      if (!af.img || !af.img.complete || af.img.naturalWidth === 0) continue;
      const sz = 160 * (af.scale || 1);
      ctx.save();
      ctx.globalAlpha = Math.max(0, (af.life / af.max) * 0.52);
      ctx.translate(af.x - camX, -af.y - sz * 0.46);
      ctx.rotate((af.rot || 0) * af.facing);
      ctx.scale(af.facing, 1);
      const ghost = FX.tint(af, af.color);
      const gs = sz * af.sw / 256;
      if (ghost) ctx.drawImage(ghost, -gs * 0.5, -gs * 0.5, gs, gs);
      ctx.restore();
    }

    // 9) Fighters, Monsters & Bosses (with Dynamic Shadows + Aura + 360° Somersault + Fallback!)
    const nowSecFull = performance.now() / 1000;
    for (const a of village ? [...fighters].reverse() : fighters) { // 마을에서는 주인공이 샌드백 앞에 선다
      const enter = phase === "Active" && a.showEntry && a.hp > 0 ? MOTION.entryOffset(a) : { x: 0, y: 0 };
      // 멈춘 동안 맞은 쪽만 떨린다
      const jolt = hitstop > 0 && a.state === "Hurt" && a.stateTime < 0.03 ? (Math.round(hitstop * 60) % 2 ? 1 : -1) * COMBAT.JITTER : 0;
      const ax = snapX(a.x - camX + enter.x + jolt);
      const ay = snapY(-a.y - enter.y);
      const sz = 160 * a.scale;
      const fallen = a.hp <= 0 && a.down;
      // Beaten monsters fade away once they have settled
      const downAlpha = fallen && a.monsterKey ? Math.max(0, Math.min(1, 1 - (a.downT - 1.5) / 0.6)) : 1;
      if (downAlpha <= 0) continue;

      // Grounded Dynamic Shadow
      const SH = VISUAL.shadow, air = Math.min(1, Math.max(0, a.y) / SH.fade);
      const shW = SH.body * SH.width * 0.5 * a.scale, shH = SH.height * 0.5 * Math.min(1.6, a.scale), shK = 1 - (1 - SH.airScale) * air;
      solid.globalAlpha = (SH.alpha + (SH.airAlpha - SH.alpha) * air) * downAlpha;
      solid.fillStyle = SH.color;
      solid.beginPath();
      solid.ellipse(ax + (fallen ? 0 : a.facing * a.m.ox * 0.6), SH.y, shW * shK * (fallen ? 1 + 0.5 * Math.sin(a.downRot) : 1), shH * shK, 0, 0, Math.PI * 2);
      solid.fill();

      // Hidden Boss eclipse aura (grows in phase 2)
      if (a.hidden && a.hp > 0) {
        const er = (a.enraged ? 104 : 78) + Math.sin(nowSecFull * 6) * 7;
        glow.fillStyle = a.enraged ? "#FF56B4" : "#B67CFF";
        for (const k of [1, 0.78, 0.56]) { glow.globalAlpha = a.enraged ? 0.16 : 0.13; glow.beginPath(); glow.arc(ax, ay - sz * 0.46, er * k, 0, Math.PI * 2); glow.fill(); }
      }

      // 100% Ultimate Ready Aura
      if (a.ult >= 100 && a.hp > 0) {
        const def = a.monsterKey ? MONSTERS[a.monsterKey] : getFighterDef(a.skinId);
        const auraR = 54 + Math.sin(nowSecFull * 10) * 8;
        glow.globalAlpha = 0.25;
        glow.fillStyle = def ? def.vfx : "#EEB25C";
        glow.beginPath();
        glow.ellipse(ax, ay - sz * 0.44, auraR, auraR * 1.15, 0, 0, Math.PI * 2);
        glow.fill();
      }
      PIXEL.flush(ctx); // 그림자와 오라는 몸 뒤에 깔린다

      const spr = getSpriteRect(a);
      ctx.save();
      const vp = a.state === "Victory" && a.hp > 0 ? victoryPose(a) : null;
      ctx.translate(ax, ay - sz * (fallen ? downLift(a) : 0.46) - (vp ? vp.y : 0));
      if (a.hp <= 0) {
        if (fallen) ctx.scale(1, downFlat(a));
        ctx.rotate(-a.facing * (fallen ? a.downRot : 0.16));
        ctx.globalAlpha = downAlpha;
      } else if (vp) {
        ctx.rotate(vp.rot);
      }
      if (a.hp <= 0 || vp) ctx.scale(a.facing * a.squashX, a.squashY);
      else MOTION.apply(ctx, a, sz * 0.46, spr.sw === 320);

      if (spr.img && spr.img.complete && spr.img.naturalWidth > 0) {
        const ds = sz * spr.sw / 256;
        const shade = koShot ? FX.tint(spr, "#14060C") : null;
        if (shade) ctx.drawImage(shade, -ds * 0.5, -ds * 0.5, ds, ds);
        else ctx.drawImage(spr.img, spr.sx, spr.sy, spr.sw, spr.sh, -ds * 0.5, -ds * 0.5, ds, ds);
        if (a.flash > 0 && !shade && save.hitFlash !== false) {
          const white = FX.tint(spr, FLASH_COLORS[a.flashCol] || "#FFFFFF");
          ctx.globalAlpha = Math.min(0.85, Math.max(0, a.flash - 0.02) * 9);
          if (white) ctx.drawImage(white, -ds * 0.5, -ds * 0.5, ds, ds);
        }
      } else {
        // Failsafe 16-bit silhouette if an image ever fails to decode
        ctx.fillStyle = a.team === "A" ? "#EEB25C" : "#C44E6C";
        ctx.fillRect(-26, -54, 52, 96);
        ctx.fillStyle = "#ECF4E4";
        ctx.fillRect(-16, -74, 32, 24);
      }
      ctx.restore();

      // Frozen: ice block around the fighter
      if (a.frozen > 0 && a.hp > 0) {
        const w = 104 * a.scale, h = 140 * a.scale, top = ay - h;
        solid.save(); solid.globalAlpha = 1;
        solid.fillStyle = "rgba(120, 228, 255, 0.38)"; solid.strokeStyle = "#E8FBFF"; solid.lineWidth = 3;
        solid.beginPath();
        solid.moveTo(ax - w * 0.5, ay + 4); solid.lineTo(ax - w * 0.42, top + 26); solid.lineTo(ax - w * 0.12, top);
        solid.lineTo(ax + w * 0.30, top + 12); solid.lineTo(ax + w * 0.5, top + 48); solid.lineTo(ax + w * 0.46, ay + 4);
        solid.closePath(); solid.fill(); solid.stroke();
        solid.fillStyle = "rgba(255,255,255,0.55)";
        solid.fillRect(ax - w * 0.32, top + 34, 6, 44); solid.fillRect(ax - w * 0.22, top + 28, 4, 22);
        solid.restore();
      }

      if (fallen) continue; // no markers, bars or badges over a body on the floor

      // 1P / BOSS Overhead Marker
      if (a.isPlayer && !village) {
        const bob = Math.sin(nowSecFull * 6) * 3;
        ctx.fillStyle = "#000"; ctx.font = font(13); ctx.textAlign = "center";
        ctx.fillText("▼ 1P", ax + 1, ay - sz - 7 + bob);
        ctx.fillStyle = "#EEB25C";
        ctx.fillText("▼ 1P", ax, ay - sz - 8 + bob);
      } else if (a.isBoss) {
        ctx.fillStyle = "#FF5844"; ctx.font = font(14); ctx.textAlign = "center";
        ctx.fillText("★ BOSS", ax, ay - sz - 22);
      }

      if (a.isP2Local) {
        ctx.fillStyle = "#8CC696"; ctx.font = font(13); ctx.textAlign = "center";
        ctx.fillText("▼ 2P", ax, ay - sz - 8);
      } else if ((a.aiTele > 0 || a.windCue) && !a.isBoss && a.team === "B" && a.hp > 0) {
        // Wind-up cue: this is the moment to guard or parry
        ctx.fillStyle = a.aiPat === "Ult" ? "#FF5844" : "#EEB25C"; ctx.font = font(26); ctx.textAlign = "center";
        ctx.fillText("!", ax, ay - sz - 18);
      }

      // Guard / Perfect-Parry Energy Shield
      if (a.guarding) {
        const inParryWin = (nowSecFull - a.guardStart) <= 0.18;
        glow.save(); glow.globalAlpha = 1;
        glow.strokeStyle = inParryWin ? "#FFFFFF" : "#A8F4FF";
        glow.fillStyle = inParryWin ? "rgba(168, 244, 255, 0.34)" : "rgba(168, 244, 255, 0.14)";
        glow.lineWidth = inParryWin ? 4 : 2.5;
        glow.beginPath();
        glow.ellipse(ax + a.facing * 24, ay - sz * 0.45, 22, sz * 0.42, 0, -Math.PI * 0.5, Math.PI * 0.5, a.facing < 0);
        glow.fill();
        glow.stroke();
        glow.restore();
      }

      // Inline HP bar for Monsters/Bosses/Dummy
      if (!a.isPlayer && !a.isP2Local && !a.npc && (!village || LOBBY.training() || a.hp < a.maxHp)) {
        const bw = 84 * a.scale;
        ctx.fillStyle = "#1a0d12"; ctx.fillRect(ax - bw * 0.5, ay - sz - 12, bw, 9);
        ctx.fillStyle = a.team === "A" ? "#6fb28a" : "#d8433f";
        ctx.fillRect(ax - bw * 0.5, ay - sz - 12, bw * Math.max(0, a.hp / a.maxHp), 9);
        ctx.strokeStyle = "#d9a54c"; ctx.lineWidth = 1.5; ctx.strokeRect(ax - bw * 0.5, ay - sz - 12, bw, 9);
        if ((net && net.team) || REPLAY.view === "2v2") {
          ctx.font = font(12); ctx.textAlign = "center";
          ctx.fillStyle = "#000"; ctx.fillText(tx(a.name), ax + 1, ay - sz - 18);
          ctx.fillStyle = a.team === "A" ? "#8CC696" : "#FF8A98"; ctx.fillText(tx(a.name), ax, ay - sz - 19);
        }
      }

      // Equipped Title Badge below fighter feet!
      if (a.title) {
        ctx.font = font(11);
        const label = tx(a.title), tw = Math.max(92, Math.ceil(ctx.measureText(label).width) + 16); // 긴 번역도 칸 안에 들어간다
        const ty = village ? 12 : Math.min(12, (LOBBY.deckTop() - floorY - 3) / totalZoom - 19); // 작은 화면에서 줌이 들어가도 조작판에 가려지지 않는다
        ctx.fillStyle = "rgba(18, 13, 24, 0.88)";
        ctx.fillRect(ax - tw / 2, ty, tw, 18);
        ctx.strokeStyle = "#EEB25C"; ctx.lineWidth = 1.5;
        ctx.strokeRect(ax - tw / 2, ty, tw, 18);
        ctx.fillStyle = "#EEB25C"; ctx.textAlign = "center";
        ctx.fillText(label, ax, ty + 13);
      }
    }

    viewZoom = totalZoom;
    if (village) LOBBY.drawFront(ctx, camX); else GIMMICK.drawFront(ctx, camX, half, -(floorY * 0.62) / totalZoom);

    STORY.draw(ctx, camX);

    // Hidden Boss warnings stay readable above the fighters
    for (const tg of telegraphs) {
      if (!tg.overhead) continue;
      const lx = tg.w > 600 ? 0 : tg.x - camX;
      ctx.font = font(24); ctx.textAlign = "center";
      ctx.lineWidth = 6; ctx.strokeStyle = "#120D18"; ctx.strokeText(tx(tg.label), lx, -186);
      ctx.fillStyle = "#FFD978"; ctx.fillText(tx(tg.label), lx, -186);
    }

    // 10) Energy Beams, Slash Arcs, Starbursts, Shockwave Rings, Particles & Popups
    for (const bm of beams) {
      if (!bm.kind) {
        for (const c of [solid, glow]) { c.save(); c.translate(bm.x - camX, -bm.y); c.scale(bm.dir, 1); }
        FX.beam(solid, glow, bm);
        solid.restore(); glow.restore();
        continue;
      }
      const alpha = Math.max(0, bm.life / bm.max), pen = SOLID_BEAMS.has(bm.kind) ? solid : glow;
      pen.save();
      pen.globalAlpha = alpha;
      pen.translate(bm.x - camX, -bm.y);
      pen.scale(bm.dir, 1);
      drawSkillColumn(pen, bm, alpha);
      pen.restore();
    }
    PIXEL.flush(ctx); // 빔의 빛이 그 위의 타격 불꽃 색을 바꾸지 않게 먼저 칠한다
    for (const sl of slashFX) {
      const alpha = Math.max(0, sl.life / sl.max);
      glow.save();
      glow.globalAlpha = alpha;
      glow.translate(sl.x - camX, -sl.y);
      glow.scale(sl.dir, 1);
      FX.slash(glow, sl, alpha);
      if (sl.cross) {
        glow.strokeStyle = sl.color; glow.lineWidth = 10 * alpha;
        glow.beginPath(); glow.moveTo(-75, -75); glow.lineTo(75, 75); glow.moveTo(75, -75); glow.lineTo(-75, 75); glow.stroke();
        glow.strokeStyle = "#FFFFFF"; glow.lineWidth = 4 * alpha;
        glow.beginPath(); glow.moveTo(-65, -65); glow.lineTo(65, 65); glow.moveTo(65, -65); glow.lineTo(-65, 65); glow.stroke();
      }
      glow.restore();
    }
    FX.draw(solid, glow, camX, false);
    for (const sb of starbursts) {
      const alpha = Math.max(0, sb.life / sb.max);
      const rad = sb.size * (1.25 - alpha * 0.4);
      glow.save();
      glow.globalAlpha = alpha;
      glow.translate(sb.x - camX, -sb.y);
      glow.rotate(sb.rot);
      glow.fillStyle = sb.color;
      glow.beginPath();
      for (let i = 0; i < sb.rays * 2; i++) {
        const r = i % 2 === 0 ? rad : rad * 0.28;
        const ang = (i / (sb.rays * 2)) * Math.PI * 2;
        if (i === 0) glow.moveTo(Math.cos(ang) * r, Math.sin(ang) * r);
        else glow.lineTo(Math.cos(ang) * r, Math.sin(ang) * r);
      }
      glow.closePath(); glow.fill();
      glow.fillStyle = "#FFFFFF";
      glow.beginPath(); glow.arc(0, 0, rad * 0.24, 0, Math.PI * 2); glow.fill();
      glow.restore();
    }
    for (const rg of ringFX) {
      const alpha = Math.max(0, rg.life / rg.max);
      glow.save();
      glow.globalAlpha = alpha * 0.85;
      glow.strokeStyle = rg.color;
      glow.lineWidth = 5 * alpha + 1;
      glow.beginPath();
      glow.arc(rg.x - camX, -rg.y, rg.r, 0, Math.PI * 2);
      glow.stroke();
      glow.restore();
    }
    for (const p of particles) {
      glow.globalAlpha = Math.max(0, p.life / p.max);
      glow.fillStyle = p.color;
      glow.fillRect(p.x - camX - p.sz * 0.5, -p.y - p.sz * 0.5, p.sz, p.sz);
    }
    PIXEL.flush(ctx);
    if (canShowBoxes()) drawBoxes();
    ctx.globalAlpha = 1;
    drawPopups(W, respScale);

    // 11) Weather Particles (Rain / Embers / Cherry Petals / Dust)
    ctx.fillStyle = st.weather === "rain" ? "rgba(160,220,255,0.48)" : (st.weather === "ember" ? "rgba(255,140,60,0.72)" : (st.id === "MidnightStreet" ? "rgba(255,192,208,0.48)" : "rgba(244,239,230,0.24)"));
    if (!village) for (const w of weather) {
      w.y += (st.weather === "ember" ? -w.vy * 0.25 : w.vy * 0.45) * 0.016;
      w.x += (st.weather === "rain" ? -30 : w.vx) * 0.016;
      if (w.y > 100) { w.y = -480; w.x = Math.random() * 1400 - 700; }
      if (w.y < -500) { w.y = 60; w.x = Math.random() * 1400 - 700; }
      ctx.fillRect(w.x - camX * 0.6, w.y, st.weather === "rain" ? 2 : w.s, st.weather === "rain" ? 14 : w.s);
    }

    ctx.restore();

    // 집중선: K.O.의 느린 화면과 필살기 시작에만 나온다
    if (slowMo > 0 || superFlash > 0) {
      PIXEL.begin(W, H, Math.round(W * 0.5), Math.round(H * 0.5), 1, PIXEL.cellSize(respScale));
      glow.globalAlpha = 0.30; glow.strokeStyle = "#EEB25C"; glow.lineWidth = 3; glow.beginPath();
      for (let i = 0; i < 24; i++) {
        const ang = (i / 24) * Math.PI * 2 + performance.now() * 0.0025;
        glow.moveTo(Math.cos(ang) * 180, Math.sin(ang) * 140);
        glow.lineTo(Math.cos(ang) * Math.max(W, H), Math.sin(ang) * Math.max(W, H));
      }
      glow.stroke(); PIXEL.flush(ctx);
    }

    // Lightning Flash (Rooftop Rain)
    if (lightningFlash > 0) {
      ctx.fillStyle = `rgba(210, 235, 255, ${(lightningFlash * 1.1).toFixed(2)})`;
      ctx.fillRect(0, 0, W, H);
    }

    // Chromatic Impact Flash Overlay
    if (chromaFlash > 0 && save.hitFlash !== false) {
      ctx.fillStyle = `rgba(238, 178, 92, ${(chromaFlash * 1.3).toFixed(2)})`;
      ctx.fillRect(0, 0, W, H);
    }
  }

  // Portrait & Preview Drawing Helper
  function drawPortrait(cv, skinId, flip = false, attackPose = false) {
    const c = cv.getContext("2d");
    c.imageSmoothingEnabled = false;
    c.clearRect(0, 0, cv.width, cv.height);
    const def = getFighterDef(skinId);
    const img = images[def.sheet];
    if (!img || !img.complete || img.naturalWidth === 0) return;
    const sx = def.type === "duo" ? def.col * 256 : (attackPose ? 512 : 0);
    const sy = attackPose ? 256 : 0;
    c.save();
    if (flip) { c.translate(cv.width, 0); c.scale(-1, 1); }
    c.drawImage(img, sx, sy, 256, 256, 0, 0, cv.width, cv.height);
    c.restore();
  }

  // Shop / Inventory UI Controller
  let shopMode = "Shop", shopTab = "Skins", selectedSkin = save.equippedSkin, prevTick = 0;
  function openShop(m) {
    shopMode = m; shopTab = "Skins";
    store.checkAchievements(); // 조건을 이미 채운 칭호가 잠긴 채로 보이지 않게 한다
    document.getElementById("play-panel").classList.remove("open");
    document.getElementById("shop-title").textContent = m === "Shop" ? t("shopTitle") : t("invTitle");
    document.getElementById("shop-overlay").classList.add("open");
    renderShopTabs(); renderShopList(); selectShopSkin(save.equippedSkin);
  }
  // 받침대 위의 파이터: 편히 서서 숨쉬다가 가끔 기술 자세를 보인다
  function drawPreview() {
    const cv = document.getElementById("previewCanvas"), beat = prevTick % 3.6;
    if (beat < 3) LOBBY.paint(cv, selectedSkin, { scale: 1.06, foot: 0.97, breath: beat % 1.5 > 0.8 });
    else {
      drawPortrait(cv, selectedSkin, false, true);
    }
  }
  function closeShop() { document.getElementById("shop-overlay").classList.remove("open"); }

  function renderShopTabs() {
    const row = document.getElementById("shop-tabs"); row.innerHTML = "";
    const tabs = shopMode === "Shop" ? [{ id: "Skins", lbl: t("tabSkins") }] : [{ id: "Skins", lbl: t("tabOwnedSkins") }, { id: "Titles", lbl: t("tabTitles") }];
    for (const t of tabs) {
      const b = document.createElement("button");
      b.className = "tab-btn" + (shopTab === t.id ? " active" : "");
      b.textContent = t.lbl;
      b.onclick = () => { AUDIO.sfx("Click"); shopTab = t.id; renderShopTabs(); renderShopList(); };
      row.appendChild(b);
    }
  }

  const RARITY = ["일반", "희귀", "영웅", "전설"];
  function renderShopList() {
    const list = document.getElementById("shop-list"); list.innerHTML = "";
    list.className = shopTab === "Titles" ? "single-col" : "";
    if (shopTab === "Titles") {
      for (const t of TITLES) {
        const owned = !!save.ownedTitles[t.id];
        const eq = save.equippedTitle === t.id;
        const cur = Math.min(save.stats[t.stat] || 0, t.target);
        const row = document.createElement("div");
        row.className = "skin-card" + (eq ? " selected" : "");
        row.style.flexDirection = "row"; row.style.justifyContent = "space-between";
        row.innerHTML = `<div><div class="sk-name">${tx(t.name)}</div><div class="sk-cond">${tx(t.cond)} (${cur}/${t.target})</div></div>`;
        const b = document.createElement("button");
        b.className = "px-btn" + (eq ? " active" : "");
        b.textContent = eq ? I18N.t("unlock") : (owned ? I18N.t("equip") : I18N.t("locked"));
        b.onclick = () => {
          if (!owned) return;
          AUDIO.sfx("Click");
          save.equippedTitle = eq ? "" : t.id;
          store.save();
          const p1 = fighters.find(f => f.isPlayer);
          if (p1) p1.title = eq ? "" : t.name;
          renderShopList();
        };
        row.appendChild(b); list.appendChild(row);
      }
      return;
    }

    const pool = shopMode === "Inventory" ? FIGHTERS.filter(f => save.ownedSkins[f.id]) : FIGHTERS;
    for (const f of pool) {
      const owned = !!save.ownedSkins[f.id], eq = save.equippedSkin === f.id;
      const card = document.createElement("div");
      card.className = `skin-card rar-${RARITY.indexOf(f.rarity)}` + (owned ? "" : " locked") + (selectedSkin === f.id ? " selected" : "");
      card.innerHTML = `<div class="sk-top"><span>${tx(f.rarity)}</span><span class="sk-state${eq ? " eq" : ""}">${eq ? t("equipped") : (owned ? t("owned") : f.price + " C")}</span></div><canvas width="160" height="160"></canvas><div class="sk-name">${tx(f.name)}</div>`;
      LOBBY.paint(card.querySelector("canvas"), f.id, { foot: 1.1, scale: 1.5 });
      card.onclick = () => { AUDIO.sfx("Click"); selectShopSkin(f.id); renderShopList(); };
      list.appendChild(card);
    }
  }

  function renderSkillInfo(id) {
    const sk = SKILLS.get(id), tx = SKILLS.text;
    const powers = Object.values(SKILLS.TABLE).map(s => s.power);
    const pct = Math.round(35 + 65 * (sk.power - Math.min(...powers)) / (Math.max(...powers) - Math.min(...powers)));
    const row = (key, label, s) => (s ? `<div class="ps-row"><span class="ps-key">${key}</span><div><b>${label} · ${tx(s.name)}</b><p>${tx(s.desc)}</p></div></div>` : "");
    document.getElementById("p-skills").innerHTML =
      `<div class="ps-dmg"><span>${tx(SKILLS.UI.dmg)}</span><i><u style="width:${pct}%"></u></i><b>x${sk.power.toFixed(2)}</b></div>` +
      row(CONTROLS.label("heavy"), tx(SKILLS.UI.heavy), sk.heavy) + row(CONTROLS.label("ult"), tx(SKILLS.UI.ult), sk.ult) + row("★", tx(SKILLS.UI.passive), sk.passive);
  }

  function selectShopSkin(id) {
    selectedSkin = id;
    const f = getFighterDef(id);
    document.getElementById("prev-rarity").textContent = tx(f.rarity);
    document.getElementById("prev-rarity").className = `rar-${RARITY.indexOf(f.rarity)}`;
    document.getElementById("prev-name").textContent = tx(f.name);
    document.getElementById("prev-desc").textContent = tx(f.desc);
    renderSkillInfo(id);
    drawPreview();

    const btn = document.getElementById("prev-action");
    const owned = !!save.ownedSkins[id], eq = save.equippedSkin === id;
    const lack = owned ? 0 : f.price - save.coins;
    btn.disabled = eq || lack > 0;
    btn.textContent = eq ? t("equipped") : owned ? t("equip") : lack > 0 ? t("needMore").replace("{0}", lack) : `${t("buy")} (${f.price} C)`;
    btn.onclick = () => {
      AUDIO.sfx("Click");
      if (eq) return;
      if (owned) {
        AUDIO.sfx("Equip");
        save.equippedSkin = id; store.save();
        const p1 = fighters.find(a => a.isPlayer); if (p1) p1.skinId = id;
        updateHUDText(); renderShopList(); selectShopSkin(id);
      } else if (save.coins >= f.price) {
        save.coins -= f.price; save.ownedSkins[id] = true; save.equippedSkin = id; store.save();
        const p1 = fighters.find(a => a.isPlayer); if (p1) p1.skinId = id;
        AUDIO.sfx("Buy"); updateHUDText(); renderShopList(); selectShopSkin(id);
      } else {
        AUDIO.sfx("Denied");
        showBanner(t("noCoins"), `${t("needCoins")}: ${f.price} C`, 1.2);
      }
    };
  }

  // Stage Selector Buttons
  function renderStages() {
    const sg = document.getElementById("stage-grid"); sg.innerHTML = "";
    for (const s of STAGES) {
      const b = document.createElement("button");
      b.className = "px-btn stage-btn" + (save.selectedStage === s.id ? " active" : "");
      b.innerHTML = `<span class="stage-thumb" style="background:url(${stageArtUrl(s.id)}) center 62%/cover, linear-gradient(${s.sky.join(",")})"></span><span>${tx(s.name)}</span>`;
      b.onclick = () => { AUDIO.sfx("Click"); save.selectedStage = s.id; store.save(); renderStages(); };
      sg.appendChild(b);
    }
  }

  // Wire Buttons
  function openPlay() { syncDifficulty(); LOBBY.paintCards(); document.getElementById("play-panel").classList.add("open"); }
  document.getElementById("m-play").onclick = () => { AUDIO.unlockAndPlayBGM(); AUDIO.sfx("Click"); openPlay(); };
  document.getElementById("m-story").onclick = () => startMode("Story");
  document.getElementById("close-play").onclick = () => { AUDIO.sfx("Click"); document.getElementById("play-panel").classList.remove("open"); };
  document.getElementById("m-shop").onclick = () => { AUDIO.unlockAndPlayBGM(); AUDIO.sfx("Click"); openShop("Shop"); };
  document.getElementById("m-inv").onclick = () => { AUDIO.unlockAndPlayBGM(); AUDIO.sfx("Click"); openShop("Inventory"); };
  document.getElementById("m-dummy").onclick = () => { AUDIO.unlockAndPlayBGM(); AUDIO.sfx("Click"); startTraining(); };
  function startTraining() { document.getElementById("play-panel").classList.remove("open"); startLobby(); LOBBY.train(); fighters.find(f => f.isPlayer).x = 40; snapCamera(); showBanner("TRAINING", "{light}/{heavy}/{ult}/{guard} 로 목인 샌드백을 타격하세요!", 1.5); }
  document.getElementById("close-shop").onclick = () => { AUDIO.sfx("Click"); closeShop(); };
  document.getElementById("btn-lobby").onclick = () => { AUDIO.sfx("Click"); startLobby(); };

  document.querySelectorAll(".mode-card[data-mode]").forEach(btn => {
    btn.onclick = () => {
      const m = btn.dataset.mode;
      if (m === "1v1") openMatchmaking(2);
      else if (m === "2v2") openMatchmaking(4);
      else if (m === "Friend") openFriendMenu();
      else startMode(btn.dataset.mode);
    };
  });

  // AI 난이도: 혼자 연습 칸에서 바로 고른다 (설정 창과 같은 값)
  const diffBtns = [...document.querySelectorAll(".ai-diff .px-btn")];
  function syncDifficulty() { for (const b of diffBtns) b.classList.toggle("active", b.dataset.diff === (save.aiDifficulty || "normal")); }
  for (const b of diffBtns) b.onclick = () => { AUDIO.sfx("Click"); save.aiDifficulty = b.dataset.diff; store.save(); syncDifficulty(); };

  // Settings Modal Wiring
  function syncSettingsUI() {
    const bv = typeof save.bgmVol === "number" ? save.bgmVol : 14;
    const sv = typeof save.sfxVol === "number" ? save.sfxVol : 100;
    document.getElementById("set-bgm-vol").value = String(bv);
    document.getElementById("set-bgm-val").textContent = `${bv}%`;
    document.getElementById("set-sfx-vol").value = String(sv);
    document.getElementById("set-sfx-val").textContent = `${sv}%`;
    document.getElementById("set-crt").checked = save.crtEnabled !== false;
    document.getElementById("set-shake").checked = save.screenShake !== false;
    document.getElementById("set-boxes").checked = !!save.showBoxes;
    document.getElementById("set-dmg").checked = save.showDamage !== false;
    document.getElementById("set-voice").checked = save.announcer !== false;
    document.getElementById("set-flash").checked = save.hitFlash !== false;
    document.getElementById("set-ai-diff").value = save.aiDifficulty || "normal";
    if (I18N) document.getElementById("set-lang-sel").value = I18N.getLang();
    const op = document.getElementById("set-opening");
    op.style.display = OPENING && mode === "Lobby" ? "" : "none";
    if (OPENING) op.textContent = OPENING.replayLabel();
    if (ENDINGS) ENDINGS.syncButton(mode === "Lobby");
    if (window.BACKUP) window.BACKUP.syncButton(mode === "Lobby");
  }
  function openSettings() {
    AUDIO.sfx("Open");
    document.getElementById("play-panel").classList.remove("open");
    syncSettingsUI();
    document.getElementById("settings-overlay").classList.add("open");
  }
  function closeSettings() {
    AUDIO.sfx("Close");
    document.getElementById("settings-overlay").classList.remove("open");
  }
  document.getElementById("btn-settings").onclick = openSettings;
  document.getElementById("close-settings").onclick = closeSettings;
  document.getElementById("set-save-close").onclick = closeSettings;
  document.getElementById("set-bgm-vol").oninput = e => {
    save.bgmVol = Number(e.target.value);
    document.getElementById("set-bgm-val").textContent = `${save.bgmVol}%`;
    AUDIO.setBGMVolume(save.bgmVol);
    store.save();
  };
  document.getElementById("set-sfx-vol").oninput = e => {
    save.sfxVol = Number(e.target.value);
    document.getElementById("set-sfx-val").textContent = `${save.sfxVol}%`;
    AUDIO.setSFXVolume(save.sfxVol);
    store.save();
  };
  document.getElementById("set-crt").onchange = e => { save.crtEnabled = e.target.checked; store.save(); syncToggles(); };
  document.getElementById("set-boxes").onchange = e => { save.showBoxes = e.target.checked; store.save(); };
  document.getElementById("set-shake").onchange = e => { save.screenShake = e.target.checked; store.save(); };
  document.getElementById("set-dmg").onchange = e => { save.showDamage = e.target.checked; store.save(); };
  document.getElementById("set-voice").onchange = e => { save.announcer = e.target.checked; AUDIO.setVoice(save.announcer); store.save(); };
  document.getElementById("set-flash").onchange = e => { save.hitFlash = e.target.checked; store.save(); };
  document.getElementById("set-ai-diff").onchange = e => { save.aiDifficulty = e.target.value; store.save(); };
  document.getElementById("set-lang-sel").onchange = e => {
    if (I18N) {
      save.lang = I18N.setLang(e.target.value);
      store.save();
      updateHUDText(); renderStages();
      if (tutActive) updateTutorialUI();
      syncSettingsUI();
    }
  };
  document.getElementById("set-opening").onclick = () => { closeSettings(); OPENING.play(startLobby); };
  document.getElementById("set-reset").onclick = () => {
    AUDIO.sfx("Click");
    save.bgmVol = 14; save.sfxVol = 100;
    save.crtEnabled = true; save.showBoxes = false; save.screenShake = true; save.showDamage = true; save.hitFlash = true;
    save.aiDifficulty = "normal";
    save.announcer = true;
    if (AUDIO.isBGMMuted()) save.bgmMuted = AUDIO.toggleBGM();
    if (AUDIO.isSFXMuted()) save.sfxMuted = AUDIO.toggleSFX();
    AUDIO.setBGMVolume(14); AUDIO.setSFXVolume(100); AUDIO.setVoice(true);
    store.save(); syncToggles(); syncSettingsUI();
  };

  // Online Versus (1:1, 2:2)
  // 호스트가 전투 판정의 기준이다. 각자 입력과 동작을 보내 다른 화면의 자기 캐릭터를 움직이고,
  // 호스트는 타격 결과와 주기적인 상태를 보내 게스트 화면을 맞춘다. AI 자리도 호스트가 조종한다.
  // 모두가 자기 팀을 왼쪽(A)으로 본다. 주고받는 x/속도/방향은 호스트 화면 기준이고,
  // 호스트의 상대 팀이 된 사람만 net.flip(-1)으로 좌우를 뒤집는다.
  const NET_SEND_EVERY = 3;        // 60Hz 기준 3틱마다 (20Hz)
  const NET_TIMEOUT_MS = 6000;
  const NET_CD_SLACK = 0.08;       // 전송 지연 흔들림 때문에 쿨다운이 덜 끝난 것처럼 보이는 입력 허용치
  const NET_SNAP_DIST = 160;       // 이보다 크게 어긋나면 부드러운 보정 대신 즉시 맞춘다
  const guestName = `Player-${1000 + Math.floor(Math.random() * 9000)}`;

  function onlineProfile() {
    const user = window.ACCOUNT && window.ACCOUNT.getUser ? window.ACCOUNT.getUser() : null;
    return { name: (user && user.nick) || guestName, skin: save.equippedSkin, title: save.equippedTitle, stage: save.selectedStage };
  }
  function aiProfile() {
    const def = FIGHTERS[Math.floor(Math.random() * FIGHTERS.length)];
    return { name: def.name, skin: def.id, title: "", stage: "" };
  }

  function startOnline(match) {
    net = {
      host: match.host, seat: match.seat, roster: match.roster, stage: match.stage,
      team: match.roster.length > 2,
      flip: match.roster[match.seat].team === "A" ? 1 : -1,
      match, finished: false, lastRx: performance.now(),
      votes: 0, voters: new Set(), voted: false, gone: false, // 재대결
      tick: 0, mx: 0, sentMx: 0, sentGuard: false, actSeq: 0, hist: new Map(), warpSeq: 0
    };
    startMode("Online");
    // 자동 매칭 1:1만 랭킹전이다 (친구 방과 2:2는 점수가 걸리지 않는다)
    if (window.RANKING && window.RANKING.enabled && !match.room && !net.team) window.RANKING.begin({ host: net.host, send: NET.send });
  }

  function setupOnlineFighters() {
    const myTeam = net.roster[net.seat].team;
    const seen = { A: 0, B: 0 };
    const made = net.roster.map((p, seat) => {
      const mine = seat === net.seat, team = p.team === myTeam ? "A" : "B", side = team === "A" ? -1 : 1;
      const dist = net.team ? [240, 150][seen[p.team]++] : 220;
      const title = TITLES.find(t => t.id === p.title);
      const a = makeActor({
        name: p.name, seat, team, skinId: getFighterDef(p.skin).id, title: title ? title.name : "",
        isPlayer: mine, isRemote: !mine && !(p.ai && net.host), x: side * dist, facing: -side
      });
      a.human = !p.ai;
      if (a.isRemote) a.rem = { mx: 0, guard: false, facing: -side, tick: 0, act: 0, rx: performance.now() };
      return a;
    });
    // 나, 우리 팀, 상대 팀 순서로 둔다
    fighters = made.sort((a, b) => (b.isPlayer - a.isPlayer) || (a.team < b.team ? -1 : a.team > b.team ? 1 : a.seat - b.seat));
    snapCamera();
    renderRoundOrbs();
    const foe = fighters.find(f => f.team === "B");
    const names = team => fighters.filter(f => f.team === team).map(f => tx(f.name)).join(" & ");
    playVSIntro(names("A"), fighters[0].skinId, names("B"), foe.skinId, () => {
      if (net && net.host) { NET.send({ k: "go" }); startNextRound(); }
    });
  }

  function leaveOnline() {
    if (!net) return;
    if (window.RANKING) window.RANKING.finish("lose"); // 끝나기 전에 나가면 패배. 이미 끝난 대전에는 영향이 없다
    net = null;
    NET.close();
  }

  // 자리 하나와 연결이 끊겼을 때. 2:2에서는 호스트가 그 자리를 AI로 바꾸고 계속한다.
  function onSeatGone(seat, quit) {
    if (!net) return;
    if (net.finished) { rematchOff(); return; }
    if (net.host && net.team) {
      const a = fighters.find(f => f.seat === seat);
      if (!a || !a.isRemote) return;
      a.isRemote = false; a.rem = null; a.guarding = false;
      NET.drop(seat);
      net.gone = true;
      NET.send({ k: "left", s: seat });
      showBanner(a.name, t("netSeatAI"), 1.6);
      return;
    }
    net.finished = true;
    if (window.RANKING) window.RANKING.finish("win");
    clearMatchTimers();
    document.getElementById("vs-overlay").classList.remove("open");
    phase = "Over";
    if (quit && !net.team) {
      recordWin(); awardCoins(50); AUDIO.sfx("Victory");
      AUDIO.say("YouWin");
      showBanner("VICTORY!", t("netOppLeft"), 2.4);
    } else {
      showBanner("DISCONNECTED", t(quit ? "netHostLeft" : "netLost"), 2.4);
    }
    REPLAY.finish(quit && !net.team ? "win" : "left");
    scheduleMatch(startLobby, 2500);
  }

  function netSendAct(a, act) {
    if (!net || (!net.host && !a.isPlayer)) return;
    if (a.isPlayer) net.actSeq += 1;
    NET.send({ k: "act", s: a.seat, act, f: a.facing * net.flip, n: net.actSeq }, a.seat);
  }

  // 순간이동 기술은 선딜이 끝나야 움직인다. 그 전의 위치를 게스트가 이미 반영된 것으로 보지 않게 한다
  const warping = a => inWindup(a) && !!a.swing.skill && !!a.swing.skill.move && a.swing.skill.move.type === "blink";

  function netTick() {
    const me = fighters[0], now = performance.now();
    net.tick += 1;
    if (net.host) {
      for (const a of fighters) {
        if (!a.isRemote) continue;
        a.rem.tick += 1;
        if (now - a.rem.rx > NET_TIMEOUT_MS) { onSeatGone(a.seat, false); if (net.finished) return; }
      }
    } else {
      if (now - net.lastRx > NET_TIMEOUT_MS) { onSeatGone(0, false); return; }
      net.hist.set(net.tick, { x: me.x, y: me.y });
      net.hist.delete(net.tick - 180);
    }
    const due = net.tick % NET_SEND_EVERY === 0;
    if (due || net.mx !== net.sentMx || me.guarding !== net.sentGuard) {
      net.sentMx = net.mx; net.sentGuard = me.guarding;
      NET.send({ k: "in", s: me.seat, n: net.tick, mx: net.mx * net.flip, g: me.guarding, h: me.guarding && performance.now() / 1000 - me.guardStart > 0.1, f: me.facing * net.flip });
    }
    if (due && net.host) {
      const round = v => Math.round(v * 100) / 100;
      const seats = {};
      for (const a of fighters) {
        if (!a.isPlayer && !a.isRemote) NET.send({ k: "in", s: a.seat, n: 0, mx: round(a.vx / MOVE_SPD), g: a.guarding, f: a.facing });
        const cue = a.aiTele > 0 || a.windCue ? (a.aiPat === "Ult" ? 2 : 1) : 0;
        seats[a.seat] = [round(a.x), round(a.y), round(a.vy), round(a.hp), round(a.ult), a.rem ? a.rem.tick : 0, a.rem ? a.rem.act - (warping(a) ? 1 : 0) : 0, cue, a.holdVic ? a.holdVic.seat : -1];
      }
      NET.send({ k: "state", time: roundTimer, seats, gk: GIMMICK.clockOut() });
    }
    if (net.tick % 60 === 0) {
      document.getElementById("mode-tag").textContent = `${t(net.team ? "mode2v2Tag" : "modeOnlineTag")} · ${Math.round(NET.getRtt())}ms`;
    }
  }

  function stepRemote(a) {
    if (a.rem.guard) startGuard(a); else a.guarding = false;
    if (a.guarding) { a.vx *= 0.7; return; }
    a.vx = a.rem.mx * MOVE_SPD * swingSlow(a);
    if (!a.swing) a.facing = a.rem.facing;
  }

  function applyRemoteAct(a, m) {
    const act = m.act;
    if (!["light", "heavy", "ult", "jump", "dash", "throw", "tech"].includes(act)) return;
    a.rem.act = Number(m.n) || 0;
    if (act === "tech") { if (net.host && a.heldBy) breakThrow(a.heldBy, a); return; }
    a.facing = a.rem.facing = m.f * net.flip > 0 ? 1 : -1;
    const linked = net.host && a.atkCd > 0 && canCancel(a, act);
    if (net.host) {
      if (a.atkCd < NET_CD_SLACK || (act === "throw" && performance.now() / 1000 - a.lightAt < 0.15)) a.atkCd = 0;
      if (a.blockLock < NET_CD_SLACK) a.blockLock = 0;
      if (a.dashCd < NET_CD_SLACK) a.dashCd = 0;
      if (a.jumpsUsed >= 2 && a.vy < 0 && a.y < 50) { a.jumpsUsed = 0; a.y = 0; }
    } else {
      // 호스트가 이미 인정한 동작이므로 게스트 쪽 조건과 상관없이 그대로 재생한다
      a.stun = 0; a.blockLock = 0; a.atkCd = 0; a.dashCd = 0; a.jumpsUsed = Math.min(a.jumpsUsed, 1);
      if (act === "ult") a.ult = 100;
    }
    if (act === "jump") doJump(a);
    else if (act === "dash") doDash(a);
    else if (act === "throw") { a.rem.guard = false; a.y = 0; performThrow(a); }
    else {
      const before = a.swing;
      a.rem.guard = false; performAttack(a, act);
      // 게스트는 맞았다는 소식을 늦게 받아 캔슬도 늦게 도착한다. 그만큼 선딜을 앞당겨 호스트와 같은 콤보가 이어지게 한다
      if (linked && a.swing && a.swing !== before) a.swing.t = Math.min(NET.getRtt(a.seat) / 1000, COMBAT.sec(a.swing.startup - 1));
    }
  }

  function replayHit(m) {
    const atk = fighters.find(f => f.seat === m.a), vic = fighters.find(f => f.seat === m.v);
    if (!atk || !vic) return;
    const held = vic.guarding, facing = atk.facing;
    atk.facing = m.f * net.flip > 0 ? 1 : -1;
    if (m.o.kind !== "ult") vic.guarding = !!m.o.roll.guard;
    const thrown = m.o.kind === "throw";
    if (m.o.hp !== undefined) vic.hp = Number(m.o.hp) || 0;
    if (thrown) { releaseHold(atk); vic.stun = 0; atk.state = "Attack"; atk.stateTime = 0; atk.atkCd = GRAB.rest; MOTION.attack(atk, "toss"); }
    resolveHit(atk, vic, m.o);
    if (!thrown) atk.facing = facing;
    else if (atk.rem) atk.rem.facing = atk.facing;
    if (!(m.o.roll.guard && m.o.breaksGuard)) vic.guarding = held;
    if (vic.isPlayer || atk.isPlayer) net.hist.clear(); // 넉백 이전 위치와 비교하면 엉뚱하게 보정되므로 기록을 새로 쌓는다
  }

  function applyHostState(m) {
    const fix = err => (Math.abs(err) > NET_SNAP_DIST ? err : err * 0.3);
    for (const a of fighters) {
      const s = m.seats[a.seat];
      if (!s) continue;
      const [wx, y, vy, hp, ult, tick, act, cue, held] = s;
      const x = wx * net.flip;
      a.hp = hp;
      if (a.holdVic && a.holdVic.seat !== held) releaseHold(a); // 호스트에서 이미 풀린 잡기가 화면에 남지 않게 한다
      if (!a.isPlayer) {
        a.x += fix(x - a.x);
        if (Math.abs(y - a.y) > 40) { a.y += fix(y - a.y); a.vy = vy; }
        a.ult = ult;
        a.aiTele = cue ? 0.1 : 0; a.aiPat = cue === 2 ? "Ult" : null;
        continue;
      }
      if (act >= net.actSeq) a.ult = ult;
      // 내 캐릭터는 바로 움직여 두었으므로, 호스트가 본 시점의 내 위치와 비교해 차이만 보정한다
      // 순간이동 직후에는 호스트가 그 동작을 처리하기 전까지의 옛 위치로 되돌리지 않는다
      const past = act >= net.warpSeq ? net.hist.get(tick) : null;
      if (past) {
        const dx = fix(x - past.x);
        const dy = Math.abs(y - past.y) > 60 ? fix(y - past.y) : 0;
        a.x += dx; a.y = Math.max(GROUND_Y, a.y + dy);
        for (const h of net.hist.values()) { h.x += dx; h.y += dy; }
      }
    }
    if (m.time !== roundTimer) {
      roundTimer = m.time; timerAcc = 0;
      document.getElementById("timer-val").textContent = String(roundTimer).padStart(2, "0");
    }
  }

  // from: 보낸 사람의 자리. 호스트는 게스트가 자기 자리의 입력만 보낼 수 있게 한다.
  function onNetMessage(m, from) {
    if (!net) return;
    net.lastRx = performance.now();
    if (m.k === "bye") { onSeatGone(from, true); return; }
    if (m.k === "rk") { if (window.RANKING) window.RANKING.onMessage(m); return; }
    if (net.finished) {
      const sender = net.host && fighters.find(f => f.seat === from); // 결과 화면에서도 연결이 살아 있는지 계속 본다
      if (sender && sender.rem) sender.rem.rx = performance.now();
      if (net.host) { if (m.k === "again" && !net.gone) countVote(from); }
      else if (m.k === "votes") { net.votes = Number(m.n) || 0; showVotes(); }
      else if (m.k === "votesoff") rematchOff();
      else if (m.k === "regame") startOnline(net.match);
      return;
    }
    if (m.k === "in" || m.k === "act") {
      const seat = net.host ? from : m.s;
      const a = fighters.find(f => f.seat === seat);
      if (!a || !a.rem) return;
      a.rem.rx = performance.now();
      if (m.k === "act") { applyRemoteAct(a, m); return; } // 호스트가 받아들이면 netSendAct가 나머지에게 전달한다
      const limit = net.host ? 1 : 3; // AI는 돌진할 때 사람보다 빠르다
      a.rem.tick = Number(m.n) || 0;
      a.rem.mx = Math.max(-limit, Math.min(limit, Number(m.mx) || 0)) * net.flip;
      a.rem.guard = !!m.g; a.rem.held = !!m.h; a.rem.facing = m.f * net.flip > 0 ? 1 : -1;
      if (net.host) NET.send({ k: "in", s: seat, n: 0, mx: a.rem.mx, g: a.rem.guard, f: a.rem.facing }, seat);
      return;
    }
    if (net.host) return;
    if (m.k === "state") { if (phase === "Active") applyHostState(m); GIMMICK.clockIn(m.gk); }
    else if (m.k === "hit") replayHit(m);
    else if (m.k === "gk") GIMMICK.onNet(m);
    else if (m.k === "grab" || m.k === "tech") {
      const a = fighters.find(f => f.seat === m.a), v = fighters.find(f => f.seat === m.v);
      if (!a || !v) return;
      if (m.k === "grab") { a.stun = 0; a.facing = m.f * net.flip > 0 ? 1 : -1; startHold(a, v); }
      else { if (a.holdVic !== v) { a.holdVic = v; v.heldBy = a; } breakThrow(a, v); }
      if (a.isPlayer || v.isPlayer) net.hist.clear();
    }
    else if (m.k === "go") { clearMatchTimers(); startNextRound(); }
    else if (m.k === "end") {
      // 결과 화면의 기록은 판정한 호스트의 것을 그대로 쓴다
      for (const [seat, row] of Array.isArray(m.st) ? m.st : []) { const f = fighters.find(f => f.seat === seat); if (f) STATS.sync(f, row); }
      resolveRoundEnd(m.win === null ? null : m.win === net.roster[net.seat].team, !!m.timeOver);
    }
    else if (m.k === "left") {
      const a = fighters.find(f => f.seat === m.s);
      net.gone = true;
      if (a) showBanner(a.name, t("netSeatAI"), 1.6);
    }
  }

  // Online Matchmaking: 플레이의 1:1, 2:2는 자동 매칭, 친구랑 하기는 방 코드
  const MM_PROMPT_MS = 10000;
  const mmEl = id => document.getElementById(id);
  let mmTimerId = null, mmSec = 0, mmPromptTimer = null, mmSize = 2, mmAsked = false;
  function setMMStatus(key) { mmEl("mm-status").textContent = t(key); }
  function setMMPrompt(open) { mmEl("mm-actions").style.display = open ? "flex" : "none"; }
  function setMMCode(code) {
    mmEl("mm-code").textContent = code;
    mmEl("mm-code").style.display = code ? "block" : "none";
  }
  function setMMLobby(l) {
    mmEl("mm-roster").textContent = l && l.names.length > 1 ? `${l.names.length} / ${l.size} · ${l.names.join(", ")}` : "";
    mmEl("mm-start").style.display = l && l.host && l.size > 2 && l.names.length > 1 && mmEl("mm-code").textContent ? "" : "none";
  }
  // view: "wait" = 찾는 중 화면, "friend" = 방 만들기와 입장 화면
  function showMM(view, titleKey) {
    mmEl("play-panel").classList.remove("open");
    mmEl("mm-overlay").classList.add("open");
    mmEl("lbl-mm-title").textContent = t(titleKey);
    mmEl("mm-radar").style.display = view === "wait" ? "" : "none";
    mmEl("mm-friend").style.display = view === "friend" ? "" : "none";
    mmEl("mm-meta").textContent = "";
    if (mmTimerId) { clearInterval(mmTimerId); mmTimerId = null; }
    if (mmPromptTimer) { clearTimeout(mmPromptTimer); mmPromptTimer = null; }
    setMMPrompt(false); setMMCode(""); setMMLobby(null);
  }
  function closeMatchmakingUI() {
    showMM("wait", "mmTitle1");
    mmEl("mm-room-input").blur();
    mmEl("mm-overlay").classList.remove("open");
  }
  function stopMatchmaking() {
    if (!mmEl("mm-overlay").classList.contains("open")) return;
    NET.cancel();
    closeMatchmakingUI();
  }
  function playAIInstead() {
    stopMatchmaking();
    startMode(mmSize > 2 ? "2v2" : "AI");
  }
  function askAI() {
    if (mmAsked) return;
    mmAsked = true;
    mmEl("mm-ask").textContent = t("mmNoPlayer");
    setMMPrompt(true);
  }
  function matchCallbacks() {
    return {
      onStatus: (st, code) => {
        if (st === "room") { setMMCode(code); setMMStatus("mmRoomReady"); }
        else if (st === "joining") setMMStatus("mmJoining");
        else if (st === "noroom" || st === "roomclosed") { showMM("friend", "mmFriendTitle"); setMMStatus(st === "noroom" ? "mmNoRoom" : "mmRoomClosed"); }
        else if (st === "offline") { setMMStatus("mmOffline"); if (mmTimerId) askAI(); }
        else { setMMLobby(null); setMMStatus(mmAsked ? "mmWaitingReal" : "mmSearching"); }
      },
      onLobby: l => {
        setMMLobby(l);
        if (!mmEl("mm-code").textContent) setMMStatus(l.names.length > 1 ? "mmGathering" : "mmWaitingReal");
      },
      onMatch: match => { AUDIO.sfx("MatchFound"); closeMatchmakingUI(); startOnline(match); },
      onMessage: onNetMessage,
      onClose: seat => onSeatGone(seat, false),
      onSolo: playAIInstead,
      makeAI: aiProfile
    };
  }
  function openMatchmaking(size) {
    AUDIO.unlockAndPlayBGM();
    AUDIO.sfx("Click");
    mmSize = size; mmAsked = false; mmSec = 0;
    showMM("wait", size > 2 ? "mmTitle2" : "mmTitle1");
    setMMStatus("mmSearching");
    mmEl("mm-meta").textContent = "00:00";
    mmTimerId = setInterval(() => {
      mmSec += 1;
      if (mmSec % 2 === 0) AUDIO.sfx("Search");
      mmEl("mm-meta").textContent = `${String(Math.floor(mmSec / 60)).padStart(2, "0")}:${String(mmSec % 60).padStart(2, "0")}`;
    }, 1000);
    if (!NET.supported()) { setMMStatus("mmOffline"); askAI(); return; }
    // AI 제안이 떠 있는 동안에도 탐색은 계속된다
    mmPromptTimer = setTimeout(askAI, MM_PROMPT_MS);
    NET.findMatch(onlineProfile(), size, matchCallbacks());
  }
  function openFriendMenu() {
    AUDIO.unlockAndPlayBGM();
    AUDIO.sfx("Click");
    showMM("friend", "mmFriendTitle");
    setMMStatus(NET.supported() ? "mmFriendHint" : "mmOffline");
  }
  function createRoom(size) {
    AUDIO.sfx("Click");
    if (!NET.supported()) return;
    showMM("wait", size > 2 ? "mmRoom2" : "mmRoom1");
    setMMStatus("mmRoomOpening");
    NET.hostRoom(onlineProfile(), size, matchCallbacks());
  }
  mmEl("mm-room-1").onclick = () => createRoom(2);
  mmEl("mm-room-2").onclick = () => createRoom(4);
  mmEl("mm-local").onclick = () => { closeMatchmakingUI(); startMode("1v1"); };
  mmEl("mm-start").onclick = () => { AUDIO.sfx("Click"); NET.startWithAI(); };
  function joinRoomFromInput() {
    AUDIO.sfx("Click");
    const code = NET.normalizeCode(mmEl("mm-room-input").value);
    if (!NET.supported()) return;
    if (code.length !== 5) { setMMStatus("mmBadCode"); return; }
    mmEl("mm-room-input").blur();
    showMM("wait", "mmFriendTitle");
    NET.joinRoom(code, onlineProfile(), matchCallbacks());
  }
  mmEl("mm-room-join").onclick = joinRoomFromInput;
  mmEl("mm-room-input").onkeydown = e => { if (e.key === "Enter") joinRoomFromInput(); };
  mmEl("mm-yes").onclick = () => {
    AUDIO.sfx("Click");
    setMMPrompt(false);
    NET.startWithAI();
  };
  mmEl("mm-no").onclick = () => {
    AUDIO.sfx("Click");
    setMMPrompt(false);
    setMMStatus("mmWaitingReal");
    NET.keepWaiting();
  };
  document.getElementById("mm-cancel").onclick = () => { AUDIO.sfx("Click"); stopMatchmaking(); };
  document.getElementById("mm-close").onclick = () => { AUDIO.sfx("Click"); stopMatchmaking(); };

  // CRT / BGM / SFX Toggles
  const crtEl = document.getElementById("crt-overlay");
  const crtBtn = document.getElementById("btn-crt");
  function syncToggles() {
    crtEl.classList.toggle("off", !save.crtEnabled);
    crtBtn.classList.toggle("on", !!save.crtEnabled);
    document.getElementById("btn-bgm").classList.toggle("on", !AUDIO.isBGMMuted());
    document.getElementById("btn-sfx").classList.toggle("on", !AUDIO.isSFXMuted());
  }
  document.getElementById("btn-crt").onclick = () => { AUDIO.sfx("Click"); save.crtEnabled = !save.crtEnabled; store.save(); syncToggles(); };
  document.getElementById("btn-lang").onclick = () => {
    AUDIO.sfx("Click");
    if (I18N) {
      save.lang = I18N.nextLang();
      store.save();
      updateHUDText(); renderStages();
      if (tutActive) updateTutorialUI();
      if (document.getElementById("shop-overlay").classList.contains("open")) {
        document.getElementById("shop-title").textContent = shopMode === "Shop" ? t("shopTitle") : t("invTitle");
        renderShopTabs(); renderShopList(); selectShopSkin(selectedSkin);
      }
    }
  };
  document.getElementById("btn-bgm").onclick = () => { save.bgmMuted = AUDIO.toggleBGM(); store.save(); syncToggles(); };
  document.getElementById("btn-sfx").onclick = () => { save.sfxMuted = AUDIO.toggleSFX(); store.save(); syncToggles(); };
  syncToggles();

  CONTROLS.init({ release: releaseInputs });
  CONTROLS.onChange(() => { if (tutActive) updateTutorialUI(); });
  COMBO.init({
    start: skinId => { comboSkin = skinId; startMode("Combo"); },
    player: () => fighters.find(f => f.isPlayer),
    dummy: () => fighters.find(f => f.isDummy),
    place() {
      const p = fighters.find(f => f.isPlayer), d = fighters.find(f => f.isDummy);
      Object.assign(p, { x: -60, vx: 0, facing: 1 }); Object.assign(d, { x: 120, y: 0, vx: 0, vy: 0 });
      snapCamera();
    },
    act(kind) {
      const p = fighters.find(f => f.isPlayer);
      if (kind === "jump") doJump(p); else if (kind === "dash") doDash(p); else tryAttack(p, kind);
      pulseBtn({ jump: "btn-sp", dash: "btn-sh", light: "btn-j", heavy: "btn-k", ult: "btn-e" }[kind]);
    },
    coins: awardCoins, banner: showBanner, portrait: drawPortrait, hud: updateHUDText
  });

  STORY.init({
    fighters: () => fighters, make: o => makeActor(storyFoe(o)), clear: clearArena, snap: snapCamera, hud: updateHUDText,
    stage: id => { stageOverride = id; }, phase: v => { phase = v; }, getPhase: () => phase,
    title: () => { const d = TITLES.find(t => t.id === save.equippedTitle); return d ? d.name : ""; },
    versus(on) {
      document.getElementById("top-center").style.display = on ? "flex" : "none";
      document.getElementById("btn-pause").classList.remove("off");
      document.getElementById("p2-wrap").style.display = "block";
      renderRoundOrbs();
    },
    cutscene: playCutscene, banner: showBanner, coins: awardCoins, won: () => DAILY.win(),
    pose: startVictory, finish: endMatch, later: scheduleMatch, combo: () => comboCount, popup: (x, y, text, color) => addPopup(x, y, text, color, true),
    portrait: drawActorPortrait, hold() { slowMo = 0; hitstop = 0; },
    spark(x, y, color) { spawnStarburst(x, y, color, 60, 8); spawnParticles(x, y, color, 16, 260); },
    achieve: () => store.checkAchievements(t => { AUDIO.sfx("Achievement"); showBanner("업적 달성!", tx("[{0}] 칭호 해금!", tx(t.name)), 2.4); })
  });

  LOBBY.init({
    canvas, mode: () => mode, image: url => images[url], fighter: getFighterDef, mySkin: () => save.equippedSkin,
    player: () => fighters.find(f => f.isPlayer), dummy: () => fighters.find(f => f.isDummy),
    go(id) {
      const run = {
        shop: () => openShop("Shop"), inv: () => openShop("Inventory"), board: () => DAILY.open(), versus: openPlay, friend: openFriendMenu,
        story: () => startMode("Story"), sandbag: startTraining, combo: () => COMBO.openMenu(), replay: () => REPLAY.openMenu(), rank: () => document.querySelector("#rank-badge").click()
      }[id];
      if (run) run(); else startMode(id);
    }
  });

  const lists = { get popups() { return popups; }, get slashFX() { return slashFX; }, get ringFX() { return ringFX; }, get starbursts() { return starbursts; }, get beams() { return beams; }, get afterimages() { return afterimages; }, get particles() { return particles; } };
  const flash = {
    get superFlash() { return superFlash; }, set superFlash(v) { superFlash = v; }, get chromaFlash() { return chromaFlash; }, set chromaFlash(v) { chromaFlash = v; },
    get slowMo() { return slowMo; }, set slowMo(v) { slowMo = v; }, get hitstop() { return hitstop; }, set hitstop(v) { hitstop = v; },
    get lightning() { return lightningFlash; }, set lightning(v) { lightningFlash = v; },
    get shakeTime() { return shakeTime; }, set shakeTime(v) { shakeTime = shakeDur = v; }, get shakeMag() { return shakeMag; }, set shakeMag(v) { shakeMag = v; },
    get shakeDir() { return [shakeX, shakeY]; }, set shakeDir(v) { [shakeX, shakeY] = v; }
  };
  REPLAY.init({
    get mode() { return mode; }, get net() { return net; }, get wave() { return waveNum; }, get combo() { return comboCount; }, get comboInfo() { return comboCount ? `${comboDmg},${comboScaleNow}` : ""; }, showComboInfo, get cutscene() { return csActive; },
    get phase() { return phase; }, set phase(v) { phase = v; }, get fighters() { return fighters; }, set fighters(v) { fighters = v; },
    get time() { return roundTimer; }, set time(v) { roundTimer = v; }, get wins() { return [p1Wins, p2Wins]; }, set wins(v) { [p1Wins, p2Wins] = v; },
    get drops() { return drops; }, set drops(v) { drops = v; }, get telegraphs() { return telegraphs; }, set telegraphs(v) { telegraphs = v; },
    set focus(a) { winFocus = a; },
    lists, flash, gimmick: GIMMICK, stageId: () => getStage().id,
    image: url => images[url], imageKey: img => Object.keys(images).find(k => images[k] === img) || "",
    colorOf: a => (a.monsterKey ? MONSTERS[a.monsterKey] : getFighterDef(a.skinId)).vfx,
    makeActor, particles: spawnParticles, victoryFX: a => spawnVictoryFX(a, victoryPose(a).fx), banner: showBanner, portrait: drawActorPortrait, orbs: renderRoundOrbs,
    snapCamera, hud: updateHUDText, lobby: startLobby,
    enter() { clearArena(); mode = "Replay"; phase = "Countdown"; },
    clearFX() {
      particles = []; popups = []; afterimages = []; slashFX = []; ringFX = []; starbursts = []; beams = []; FX.clear(); GIMMICK.reset();
      superFlash = chromaFlash = slowMo = hitstop = shakeTime = 0; bannerTimer = 0;
      document.getElementById("center-banner").style.display = "none";
    }
  });

  // Resize & Preload Boot
  function resize() {
    canvas.width = Math.max(320, window.innerWidth || document.documentElement.clientWidth || 1280);
    canvas.height = Math.max(240, window.innerHeight || document.documentElement.clientHeight || 760);
    // 1280x720보다 큰 화면에서는 단추와 글자를 같은 비율로 키운다 (theme.css의 --ui)
    const ui = Math.max(1, Math.min(canvas.width / 1280, canvas.height / 720, 2.5));
    document.documentElement.style.setProperty("--ui", ui.toFixed(3));
    LOBBY.ui = ui;
    deckH = document.getElementById("control-deck").getBoundingClientRect().height || 80; measureHud(); LOBBY.measure();
  }
  window.addEventListener("resize", resize); resize();

  // Auto Update Check (GitHub Releases latest)
  function compareSemver(a, b) {
    const pa = String(a || "0").replace(/^v/i, "").split(".").map(n => parseInt(n, 10) || 0);
    const pb = String(b || "0").replace(/^v/i, "").split(".").map(n => parseInt(n, 10) || 0);
    for (let i = 0; i < 3; i++) {
      if ((pa[i] || 0) !== (pb[i] || 0)) return (pa[i] || 0) - (pb[i] || 0);
    }
    return 0;
  }
  function checkForUpdates() {
    const curVer = window.GAME_DATA.APP_VERSION || "1.0.0";
    const repo = window.GAME_DATA.GITHUB_REPO;
    const fallbackUrl = window.GAME_DATA.RELEASES_URL;
    if (!window.GAME_DATA.UPDATE_NOTICE || !repo || !window.fetch) return;
    const ctrl = typeof AbortController !== "undefined" ? new AbortController() : null;
    const timer = ctrl ? setTimeout(() => ctrl.abort(), 5000) : null;
    fetch(`https://api.github.com/repos/${repo}/releases/latest`, {
      headers: { Accept: "application/vnd.github+json" },
      signal: ctrl ? ctrl.signal : undefined
    })
      .then(r => (r.ok ? r.json() : null))
      .then(rel => {
        if (timer) clearTimeout(timer);
        if (!rel || !rel.tag_name) return;
        const latestVer = String(rel.tag_name).replace(/^v/i, "");
        if (compareSemver(latestVer, curVer) <= 0) return;
        const ov = document.getElementById("update-overlay");
        const verEl = document.getElementById("upd-ver");
        const notesEl = document.getElementById("upd-notes");
        const dlBtn = document.getElementById("upd-download");
        const closeFn = () => ov.classList.remove("open");
        verEl.textContent = tx("업데이트 필요! v{0} → v{1}", curVer, latestVer);
        notesEl.textContent = (rel.body || t("updDefaultNotes")).slice(0, 320);
        dlBtn.onclick = () => {
          AUDIO.sfx("Click");
          window.open(rel.html_url || fallbackUrl, "_blank", "noopener,noreferrer");
        };
        document.getElementById("upd-close").onclick = closeFn;
        document.getElementById("upd-later").onclick = closeFn;
        ov.classList.add("open");
      })
      .catch(() => { if (timer) clearTimeout(timer); });
  }

  let loaded = 0, booted = false;
  const SPLASH = window.SPLASH, OPENING = window.OPENING, ENDINGS = window.ENDINGS;
  function finishBoot() {
    if (booted) return;
    // 그림이 캐시에서 먼저 끝나도, 뒤에 오는 계정 스크립트까지 읽힌 다음 시작한다
    if (document.readyState === "loading") { document.addEventListener("DOMContentLoaded", finishBoot); return; }
    booted = true;
    if (SPLASH && SPLASH.isActive()) SPLASH.after(() => startGame(true)); else startGame(false);
  }
  // 이번 실행에서 오프닝을 아직 안 보여 줬는지. 부를 때 보여 준 것으로 적는다
  function openingDue() {
    if (SPLASH && SPLASH.skipAll) return false;
    try { if (sessionStorage.getItem("openingSeen")) return false; sessionStorage.setItem("openingSeen", "1"); } catch (_) {}
    return true;
  }
  function startGame(behindSplash) {
    resize();
    document.getElementById("load-status").textContent = t("loadDone");
    renderStages();
    // 첫 실행 순서: 언어 선택 → 오프닝 컷신 → 튜토리얼 → 로그인(startLobby 안의 LOGIN_GATE)
    const enter = fromOpening => { if (!save.tutorialDone) startOpeningStoryTutorial(fromOpening); else startLobby(); };
    const due = openingDue();
    if (OPENING && !save.introSeen) {
      OPENING.askLanguage(code => {
        if (I18N) save.lang = I18N.setLang(code);
        store.save(); updateHUDText(); renderStages();
        OPENING.play(() => { save.introSeen = true; store.save(); enter(true); });
      });
    }
    // 켤 때마다 오프닝을 보여 준다. 게임을 켜 둔 채 새로 고친 화면과 자동 시험에서는 생략한다
    else if (OPENING && due) OPENING.play(() => enter(false));
    else enter(false);
    const loading = document.getElementById("loading-screen");
    // 시작 로고가 걷힐 때 이미 끝난 로딩 창이 비치지 않게 바로 없앤다
    if (behindSplash) { loading.style.transition = "none"; loading.classList.add("hide"); }
    else setTimeout(() => loading.classList.add("hide"), 350);
  }
  function onAssetLoad() {
    loaded += 1;
    const pct = Math.min(100, Math.round((loaded / SHEET_URLS.length) * 100));
    document.getElementById("load-fill").style.width = `${pct}%`;
    if (loaded >= SHEET_URLS.length) finishBoot();
  }
  if (OPENING) OPENING.load();
  for (const url of SHEET_URLS) {
    const img = new Image();
    images[url] = img;
    img.onload = onAssetLoad; img.onerror = onAssetLoad;
    img.src = url;
  }
  // Safety timeout in case any asset event is delayed on mobile WebViews
  setTimeout(finishBoot, 4000);

  // Fixed-60Hz Main Loop + Shop Live Preview Animation (crash-safe)
  let lastT = performance.now(), acc = 0;
  const FIXED_DT = 1 / 60;
  // Picks the music from the game state, so every way in or out of a match is covered
  function syncMusic() {
    if (SPLASH && SPLASH.isActive()) { AUDIO.setTrack("none"); return; }
    if (OPENING && OPENING.isActive()) { AUDIO.setTrack(OPENING.track()); return; }
    if (ENDINGS && ENDINGS.isActive()) { AUDIO.setTrack(ENDINGS.track()); return; }
    if (mode === "Story") { AUDIO.setTrack(STORY.track()); return; }
    if (mode === "Lobby" || mode === "Tutorial") { AUDIO.setTrack("lobby"); return; }
    const boss = stageOverride === "EclipseDojo" || fighters.some(f => f.isBoss && f.hp > 0);
    // The boss theme plays on through the K.O. and victory pose
    if (!boss && AUDIO.getTrack() === "boss" && (phase === "KO" || phase === "Over")) return;
    AUDIO.setTrack(boss ? "boss" : "fight");
  }

  // Sounds that follow the game state instead of a single event (also covers online play)
  const heard = { ult: 0, combo: 0, time: 99, beat: 0, step: 0 };
  function syncSounds(dt) {
    const opening = (SPLASH && SPLASH.isActive()) || (OPENING && OPENING.isActive());
    AUDIO.setAmbience(opening ? null : mode === "Lobby" ? "MidnightStreet" : getStage().id);
    const p1 = fighters.find(f => f.isPlayer);
    if (opening || !p1 || isFrozen() || REPLAY.on) return; // 리플레이는 기록된 소리를 낸다

    if (p1.ult >= 100 && heard.ult < 100 && p1.hp > 0) AUDIO.sfx("UltReady");
    heard.ult = p1.ult;

    // Every 5 hits, a little higher each time
    if (comboCount > heard.combo && comboCount % 5 === 0) AUDIO.sfx("Combo", { rate: Math.min(1.6, 1 + comboCount / 60) });
    if (comboCount > heard.combo && comboCount % 10 === 0) AUDIO.say("Combo", true);
    heard.combo = comboCount;

    if (phase !== "Active") return;
    const timed = mode === "AI" || mode === "1v1" || mode === "2v2" || mode === "Online";
    if (timed && roundTimer < heard.time && roundTimer > 0 && roundTimer <= 10) AUDIO.sfx("Tick", { rate: roundTimer <= 3 ? 1.3 : 1 });
    heard.time = roundTimer;

    heard.beat -= dt;
    if (p1.hp > 0 && p1.hp / p1.maxHp <= 0.25 && heard.beat <= 0) { AUDIO.sfx("LowHP"); heard.beat = 0.95; }

    heard.step -= dt;
    if (p1.state === "Walk" && p1.y <= 4 && p1.dashTimer <= 0 && heard.step <= 0) { AUDIO.sfx("Step"); heard.step = 0.27; }
  }

  let lastSoundT = lastT;
  function loop(now) {
    try {
      const dt = Math.min(0.05, (now - lastT) / 1000);
      lastT = now; acc += dt * REPLAY.speed;
      pollGamepadPause();
      if (isFrozen()) acc = 0;
      while (acc >= FIXED_DT) { step(FIXED_DT); REPLAY.tick(); acc -= FIXED_DT; }
      if (OUTRO.isOpen()) OUTRO.frame(dt); else render();

      if (document.getElementById("shop-overlay").classList.contains("open") && shopTab === "Skins") {
        prevTick += dt;
        drawPreview();
      }
    } catch (err) {
      console.error("[GameLoop]", err);
    }
    syncMusic();
    syncSounds(Math.min(0.05, (now - lastSoundT) / 1000)); lastSoundT = now;
    requestAnimationFrame(loop);
  }
  requestAnimationFrame(loop);
})();
