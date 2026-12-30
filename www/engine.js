// 2D ARCADE FIGHT — Fixed-60Hz Standalone 16-Bit Fighting Engine
(() => {
  const { FIGHTERS, MONSTERS, STAGES, TITLES } = window.GAME_DATA;
  const store = window.SAVE_STORE;
  const save = store.get();
  const AUDIO = window.AUDIO;
  AUDIO.init(save);

  const canvas = document.getElementById("gameCanvas");
  const ctx = canvas.getContext("2d");
  const images = {};

  const SHEET_URLS = [
    "assets/fighters/sheet_default.png",
    "assets/fighters/sheet_inkronin.png",
    "assets/fighters/sheet_cyberninja.png",
    "assets/fighters/sheet_crimsonstriker.png",
    "assets/fighters/sheet_goldenchamp.png",
    "assets/fighters/sheet_new_fighters.png",
    "assets/fighters/sheet_monsters_boss.png",
    "assets/ui/menu_icon_sheet_alpha.png",
    "assets/ui/arcade_icon_sheet_alpha.png"
  ];

  // World Constants
  const STAGE_MIN_X = -520, STAGE_MAX_X = 520, GROUND_Y = 0;
  const GRAVITY = 2100, JUMP_VEL = 760, MOVE_SPD = 340, DASH_SPD = 820;

  let mode = "Lobby"; // Lobby | AI | 1v1 | 2v2 | Wave
  let phase = "Active"; // Active | Countdown | KO | Over
  let waveNum = 1, roundTimer = 99, timerAcc = 0;
  let p1Wins = 0, p2Wins = 0;
  let camX = 0, camZoom = 1, shakeTime = 0, shakeMag = 0, hitstop = 0, slowMo = 0, chromaFlash = 0;
  let bannerTimer = 0, comboCount = 0, comboTimer = 0;
  let dummyComboHits = 0, dummyComboDmg = 0, dummyBestHits = 0, dummyBestDmg = 0, dummyHideTimer = 0;
  let dropTimer = 10;

  let fighters = [];
  let particles = [];
  let popups = [];
  let telegraphs = [];
  let drops = [];
  let afterimages = [];
  let slashFX = [];
  let ringFX = [];
  let weather = [];
  let storyIdx = 0;
  let csActive = false, csLines = [], csPos = 0, csChar = 0, csCb = null;
  let tutActive = false, tutStep = 0, tutHits = 0, tutMoved = false, tutJumped = false;

  for (let i = 0; i < 42; i++) {
    weather.push({ x: Math.random() * 1400 - 700, y: Math.random() * 600, s: 1.5 + Math.random() * 2.5, vy: 40 + Math.random() * 240 });
  }

  function getFighterDef(id) {
    return FIGHTERS.find(f => f.id === id) || FIGHTERS[0];
  }
  function getStage() {
    return STAGES.find(s => s.id === save.selectedStage) || STAGES[0];
  }

  function showBanner(title, sub = "", dur = 1.6) {
    document.getElementById("cb-title").textContent = title;
    document.getElementById("cb-sub").textContent = sub;
    document.getElementById("center-banner").style.display = "block";
    bannerTimer = dur;
  }

  function makeActor(opts) {
    return {
      id: opts.id || ("act_" + Math.random()),
      name: opts.name || "1P",
      isPlayer: !!opts.isPlayer,
      isP2Local: !!opts.isP2Local,
      isDummy: !!opts.isDummy,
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
      stun: 0, flash: 0,
      state: "Idle", stateTime: 0, comboStep: 0, comboReset: 0, atkCd: 0,
      squashX: 1, squashY: 1, breath: Math.random() * 6,
      aiCd: 0.7, aiTele: 0, aiPat: null, bossCount: 0,
      scale: opts.isBoss ? 1.38 : 1.0,
      title: opts.title || ""
    };
  }

  function getSpriteRect(actor) {
    if (actor.monsterKey) {
      const m = MONSTERS[actor.monsterKey];
      const useRow2 = m.row2Hurt ? (actor.state === "Hurt") : (actor.state === "Attack" || actor.state === "Ultimate");
      return { img: images[m.sheet], sx: m.col * 256, sy: useRow2 ? 256 : 0, sw: 256, sh: 256 };
    }
    const def = getFighterDef(actor.skinId);
    const img = images[def.sheet];
    if (def.type === "duo") {
      const useRow2 = (actor.state === "Attack" || actor.state === "Ultimate");
      return { img, sx: def.col * 256, sy: useRow2 ? 256 : 0, sw: 256, sh: 256 };
    }
    // 8-frame 4x2 animated sheet
    let col = 0, row = 0;
    if (actor.state === "Idle") { col = Math.floor(actor.stateTime * 3.5) % 2; row = 0; }
    else if (actor.state === "Walk") { const seq = [2, 0, 3]; col = seq[Math.floor(actor.stateTime * 9) % 3]; row = 0; }
    else if (actor.state === "Jump") { col = 0; row = 1; }
    else if (actor.state === "Attack" || actor.state === "Ultimate") { col = actor.stateTime < 0.08 ? 1 : 2; row = 1; }
    else if (actor.state === "Hurt") { col = 3; row = 1; }
    return { img, sx: col * 256, sy: row * 256, sw: 256, sh: 256 };
  }

  function spawnParticles(x, y, color, count = 8, speed = 260) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = speed * (0.4 + Math.random() * 0.8);
      particles.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 60, life: 0.28 + Math.random() * 0.2, max: 0.48, color, sz: 4 + Math.random() * 5 });
    }
  }

  function addPopup(x, y, text, color = "#ECF4E4", big = false) {
    popups.push({ x: x + (Math.random() - 0.5) * 28, y: y + 120, vy: 85, text, color, life: 0.72, max: 0.72, big });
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
    store.save();
    AUDIO.sfx("Coin");
    updateHUDText();
  }

  function recordWin() {
    save.stats.wins += 1;
    save.stats.streak += 1;
    store.checkAchievements(t => showBanner("업적 달성!", `[${t.name}] 칭호 해금!`, 2.4));
    store.save();
  }

  // Combat Execution
  function performAttack(atk, kind) {
    if (phase !== "Active" || atk.stun > 0 || atk.atkCd > 0) return;
    if (kind === "ult" && atk.ult < 100) return;

    const now = performance.now() / 1000;
    atk.guarding = false;
    atk.state = kind === "ult" ? "Ultimate" : "Attack";
    atk.stateTime = 0;

    let dmg = 11, range = 105, kbX = 240, kbY = 90, breaksGuard = false, hitSt = 0.045, sh = 5;
    if (kind === "light") {
      if (now > atk.comboReset) atk.comboStep = 0;
      atk.comboStep = (atk.comboStep % 3) + 1;
      atk.comboReset = now + 0.9;
      atk.atkCd = 0.24;
      dmg = 9 + atk.comboStep * 3;
      if (atk.comboStep === 3) { kbX = 460; kbY = 180; sh = 9; hitSt = 0.06; }
      AUDIO.sfx("PunchLight");
    } else if (kind === "heavy") {
      atk.atkCd = 0.52;
      dmg = 20; range = 115; kbX = 320; kbY = 440; breaksGuard = true; hitSt = 0.065; sh = 11;
      AUDIO.sfx("PunchHeavy");
    } else if (kind === "ult") {
      atk.ult = 0; atk.atkCd = 0.65;
      dmg = 36; range = 210; kbX = 560; kbY = 300; breaksGuard = true; hitSt = 0.08; sh = 16; chromaFlash = 0.16;
      atk.vx = atk.facing * 420;
      AUDIO.sfx("Ultimate");
      showBanner("ULTIMATE!", atk.name, 0.7);
    }

    const def = atk.monsterKey ? MONSTERS[atk.monsterKey] : getFighterDef(atk.skinId);
    const vfxCol = def ? def.vfx : "#EEB25C";
    spawnParticles(atk.x + atk.facing * 58, atk.y + 72, vfxCol, kind === "ult" ? 22 : 9, 290);
    // 팡팡! 방향성 초승달 슬래시 아크 + 충격파 링 추가
    slashFX.push({ x: atk.x + atk.facing * 64, y: atk.y + 74, dir: atk.facing, r: kind === "ult" ? 92 : (kind === "heavy" ? 64 : 44), color: vfxCol, life: 0.16, max: 0.16 });
    if (kind === "ult" || kind === "heavy") {
      ringFX.push({ x: atk.x + atk.facing * 60, y: atk.y + 72, r: 16, maxR: kind === "ult" ? 165 : 95, color: vfxCol, life: 0.24, max: 0.24 });
    }

    for (const vic of fighters) {
      if (vic === atk || vic.hp <= 0) continue;
      if (vic.team === atk.team && !vic.isDummy) continue; // Friendly fire blocked!
      const dx = vic.x - atk.x;
      const inFront = (dx * atk.facing >= -24) && (Math.abs(dx) <= range);
      const inY = Math.abs(vic.y - atk.y) <= 115;
      if (!inFront || !inY) continue;
      if (vic.invuln > 0) continue;

      resolveHit(atk, vic, { dmg, kbX, kbY, breaksGuard, hitSt, sh, kind, vfxCol });
    }
  }

  function resolveHit(atk, vic, o) {
    const now = performance.now() / 1000;
    const hitX = (atk.x + vic.x) * 0.5;
    const hitY = Math.max(atk.y, vic.y) + 65;

    if (vic.guarding && o.kind !== "ult") {
      if (now - vic.guardStart <= 0.18 && now >= vic.parryCd) {
        // PERFECT PARRY!
        vic.parryCd = now + 0.55;
        vic.ult = Math.min(100, vic.ult + 25);
        atk.stun = 0.75; atk.state = "Hurt"; atk.stateTime = 0;
        atk.vx = -atk.facing * 320;
        hitstop = 0.08; shakeTime = 0.22; shakeMag = 12; chromaFlash = 0.12;
        AUDIO.sfx("Parry");
        spawnParticles(hitX, hitY, "#A8F4FF", 14, 340);
        addPopup(hitX, hitY, "PARRY!", "#A8F4FF", true);
        if (vic.isPlayer) {
          save.stats.parries += 1;
          store.checkAchievements(t => showBanner("업적 달성!", `[${t.name}] 칭호 해금!`, 2.4));
          store.save();
        }
        return;
      }
      if (o.breaksGuard) {
        vic.guarding = false; vic.stun = 0.85;
        AUDIO.sfx("GuardBreak");
        addPopup(hitX, hitY, "BREAK!", "#EEB25C", true);
      } else {
        const reduced = Math.max(1, Math.round(o.dmg * 0.25));
        vic.hp = Math.max(0, vic.hp - reduced);
        vic.vx = atk.facing * o.kbX * 0.35;
        vic.flash = 0.09;
        AUDIO.sfx("Guard");
        addPopup(hitX, hitY, `-${reduced}`, "#A8ACA6", false);
        return;
      }
    }

    const isCrit = (!vic.guarding && Math.random() < 0.16);
    const finalDmg = isCrit ? Math.round(o.dmg * 1.45) : o.dmg;
    vic.hp = Math.max(0, vic.hp - finalDmg);
    vic.vx = atk.facing * o.kbX * (isCrit ? 1.18 : 1);
    if (o.kbY > 0) vic.vy = Math.max(vic.vy, o.kbY);
    vic.stun = o.kind === "heavy" || o.kind === "ult" ? 0.36 : 0.20;
    vic.state = "Hurt"; vic.stateTime = 0; vic.flash = 0.12;
    vic.squashX = 1.24; vic.squashY = 0.78;
    camZoom = Math.max(camZoom, isCrit || o.kind === "ult" ? 1.07 : 1.03);

    if (o.kind !== "ult") {
      atk.ult = Math.min(100, atk.ult + (o.kind === "heavy" ? 16 : 10));
      vic.ult = Math.min(100, vic.ult + 8);
    }

    hitstop = isCrit ? Math.max(o.hitSt, 0.075) : o.hitSt;
    shakeTime = isCrit ? 0.22 : 0.16;
    shakeMag = isCrit ? o.sh + 5 : o.sh;
    if (isCrit || o.kind === "heavy" || o.kind === "ult") chromaFlash = 0.10;
    ringFX.push({ x: hitX, y: hitY, r: 10, maxR: isCrit || o.kind === "ult" ? 130 : 72, color: isCrit ? "#EEB25C" : o.vfxCol, life: 0.20, max: 0.20 });
    spawnParticles(hitX, hitY, isCrit ? "#EEB25C" : o.vfxCol, isCrit || o.kind === "ult" ? 22 : 12, 360);
    addPopup(hitX, hitY, isCrit ? `CRIT -${finalDmg}!` : `-${finalDmg}`, isCrit ? "#EEB25C" : (o.kind === "heavy" ? "#EEB25C" : (o.kind === "ult" ? o.vfxCol : "#ECF4E4")), isCrit || o.kind !== "light");

    if (atk.isPlayer) {
      if (tutActive && tutStep === 1 && vic.isDummy) {
        tutHits += 1;
        updateTutorialUI();
        if (tutHits >= 3) nextTutorialStep();
      }
      comboCount += 1; comboTimer = 2.0;
      if (comboCount > save.stats.maxCombo) {
        save.stats.maxCombo = comboCount;
        store.checkAchievements(t => showBanner("업적 달성!", `[${t.name}] 칭호 해금!`, 2.4));
        store.save();
      }
      const cb = document.getElementById("combo-box");
      cb.style.display = "block";
      document.getElementById("combo-num").textContent = String(comboCount);

      if (vic.isDummy) {
        dummyComboHits += 1; dummyComboDmg += o.dmg; dummyHideTimer = 4.5;
        if (dummyComboHits > dummyBestHits) dummyBestHits = dummyComboHits;
        if (dummyComboDmg > dummyBestDmg) dummyBestDmg = dummyComboDmg;
        document.getElementById("train-stats").style.display = "block";
        document.getElementById("ts-dmg").textContent = `콤보 데미지: ${dummyComboDmg} (최고 ${dummyBestDmg})`;
        document.getElementById("ts-combo").textContent = `현재 ${dummyComboHits} HIT · 최대 ${dummyBestHits} HIT`;
      }
    }

    if (vic.hp <= 0 && !vic.isDummy) {
      slowMo = 0.60; shakeTime = 0.30; shakeMag = 16; chromaFlash = 0.18;
      AUDIO.sfx("KO");
      spawnParticles(vic.x, vic.y + 70, "#EEB25C", 22, 420);
    }
  }

  function doJump(a) {
    if (phase !== "Active" || a.stun > 0 || a.jumpsUsed >= 2) return;
    if (tutActive && tutStep === 0 && a.isPlayer) {
      tutJumped = true;
      updateTutorialUI();
      if (tutMoved && tutJumped) nextTutorialStep();
    }
    a.jumpsUsed += 1;
    a.vy = a.jumpsUsed === 1 ? JUMP_VEL : JUMP_VEL * 0.94;
    a.somersault = 0.001; // trigger 360° forward somersault!
    a.somersaultDir = a.facing;
    a.squashX = 0.84; a.squashY = 1.20;
    a.state = "Jump"; a.stateTime = 0;
    AUDIO.sfx("Jump");
    spawnParticles(a.x, a.y + 6, "#E4F0DC", 6, 160);
  }

  function doDash(a) {
    if (phase !== "Active" || a.stun > 0 || a.dashCd > 0) return;
    if (tutActive && tutStep === 2 && a.isPlayer) nextTutorialStep();
    a.dashTimer = 0.16; a.invuln = 0.15; a.dashCd = 0.85;
    a.vx = a.facing * DASH_SPD;
    AUDIO.sfx("Dash");
  }

  // Mode Setup
  function clearArena() {
    fighters = []; particles = []; popups = []; telegraphs = []; drops = []; afterimages = []; slashFX = []; ringFX = [];
    comboCount = 0; document.getElementById("combo-box").style.display = "none";
  }

  // Retro Story Cutscene Engine
  function drawActorPortrait(cv, skinId, monsterKey, flip) {
    const c = cv.getContext("2d"); c.imageSmoothingEnabled = false; c.clearRect(0, 0, cv.width, cv.height);
    let img = null, sx = 0, sy = 0;
    if (monsterKey && MONSTERS[monsterKey]) {
      const m = MONSTERS[monsterKey]; img = images[m.sheet]; sx = m.col * 256; sy = 0;
    } else {
      const def = getFighterDef(skinId === "PLAYER" ? save.equippedSkin : skinId);
      img = images[def.sheet]; sx = def.type === "duo" ? def.col * 256 : 0; sy = 0;
    }
    if (!img || !img.complete) return;
    c.save();
    if (flip) { c.translate(cv.width, 0); c.scale(-1, 1); }
    c.drawImage(img, sx, sy, 256, 256, 0, 0, cv.width, cv.height);
    c.restore();
  }

  function playCutscene(chapterTitle, lines, onDone) {
    csActive = true; csLines = lines; csPos = 0; csChar = 0; csCb = onDone;
    phase = "Countdown";
    document.getElementById("cs-chap").textContent = chapterTitle;
    document.getElementById("cutscene-overlay").classList.add("open");
    renderCutsceneLine();
  }

  function renderCutsceneLine() {
    const line = csLines[csPos]; if (!line) return finishCutscene();
    document.getElementById("cs-speaker").textContent = line.speaker;
    document.getElementById("cs-text").textContent = "";
    csChar = 0;
    const lCv = document.getElementById("cs-left-cv"), rCv = document.getElementById("cs-right-cv");
    if (line.side === "left") {
      drawActorPortrait(lCv, line.skin || "PLAYER", line.monster, false);
      lCv.className = "cs-active"; rCv.className = "cs-dim";
    } else {
      drawActorPortrait(rCv, line.skin, line.monster, true);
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

  function startStoryChapter(idx) {
    const ch = window.GAME_DATA.STORY_CHAPTERS[idx];
    if (!ch) { startLobby(); return; }
    storyIdx = idx; save.selectedStage = ch.stage;
    clearArena();
    const tDef = TITLES.find(t => t.id === save.equippedTitle);
    fighters.push(makeActor({ name: "1P", isPlayer: true, team: "A", skinId: save.equippedSkin, x: -220, facing: 1, title: tDef ? tDef.name : "" }));
    for (const en of ch.enemies) {
      fighters.push(makeActor({ name: en.name, team: "B", skinId: en.skinId, monsterKey: en.monsterKey, isBoss: !!en.isBoss, x: en.x, facing: -1, maxHp: en.maxHp }));
    }
    document.getElementById("p2-wrap").style.display = "block";
    updateHUDText();
    playCutscene(ch.title, ch.intro, () => {
      phase = "Active";
      AUDIO.sfx("Fight");
      showBanner(ch.title, "FIGHT!", 1.4);
    });
  }

  function playVSIntro(p1Name, p1Skin, p2Name, p2Skin, cb) {
    const ov = document.getElementById("vs-overlay");
    document.getElementById("vs-p1-name").textContent = p1Name;
    document.getElementById("vs-p2-name").textContent = p2Name;
    drawPortrait(document.getElementById("vs-p1-cv"), p1Skin, false);
    drawPortrait(document.getElementById("vs-p2-cv"), p2Skin, true);
    ov.classList.add("open");
    AUDIO.sfx("Fight");
    setTimeout(() => { ov.classList.remove("open"); if (cb) cb(); }, 1350);
  }

  function startLobby() {
    tutActive = false;
    document.getElementById("tutorial-box").classList.remove("open");
    mode = "Lobby"; phase = "Active"; clearArena();
    const tDef = TITLES.find(t => t.id === save.equippedTitle);
    fighters.push(makeActor({ name: "1P", isPlayer: true, team: "A", skinId: save.equippedSkin, x: -120, facing: 1, title: tDef ? tDef.name : "" }));
    fighters.push(makeActor({ name: "목인 샌드백", isDummy: true, team: "B", monsterKey: "TrainingDummy", x: 180, facing: -1, maxHp: 500 }));
    document.getElementById("lobby-ui").style.display = "flex";
    document.getElementById("top-center").style.display = "none";
    document.getElementById("btn-lobby").style.display = "none";
    updateHUDText();
  }

  // First-Launch Story Intro + 4-Step Interactive Tutorial
  function updateTutorialUI() {
    const titleEl = document.getElementById("tut-step-title");
    const msgEl = document.getElementById("tut-msg");
    const progEl = document.getElementById("tut-prog");
    if (tutStep === 0) {
      titleEl.textContent = "TUTORIAL 1 / 4 · 이동 & 덤블링 점프";
      msgEl.textContent = "[A / D]로 이동하고 [Space]로 360° 덤블링 점프!";
      progEl.textContent = `${(tutMoved ? 1 : 0) + (tutJumped ? 1 : 0)} / 2`;
    } else if (tutStep === 1) {
      titleEl.textContent = "TUTORIAL 2 / 4 · 평타 3연타 콤보";
      msgEl.textContent = "목인 샌드백 앞에서 [J] 키로 3회 공격!";
      progEl.textContent = `${Math.min(3, tutHits)} / 3`;
    } else if (tutStep === 2) {
      titleEl.textContent = "TUTORIAL 3 / 4 · 강공격 & 무적 대시";
      msgEl.textContent = "[K] 강공격 어퍼컷 또는 [Shift] 무적 대시 사용!";
      progEl.textContent = "0 / 1";
    } else if (tutStep === 3) {
      titleEl.textContent = "TUTORIAL 4 / 4 · 가드 & 패링 자세";
      msgEl.textContent = "[F] 키를 눌러 가드(적중 직전 패링) 해보기!";
      progEl.textContent = "0 / 1";
    }
  }

  function nextTutorialStep() {
    if (!tutActive) return;
    AUDIO.sfx("Coin");
    tutStep += 1;
    if (tutStep >= 4) {
      tutActive = false;
      document.getElementById("tutorial-box").classList.remove("open");
      if (!save.tutorialDone) {
        save.tutorialDone = true;
        awardCoins(100);
      }
      store.save();
      playCutscene("TUTORIAL CLEAR!", window.GAME_DATA.TUTORIAL_OUTRO, () => {
        startLobby();
        showBanner("WELCOME!", "좌측 메뉴에서 모드를 선택하세요!", 2.0);
      });
    } else {
      updateTutorialUI();
      showBanner("NICE!", `다음 단계 (${tutStep + 1}/4)`, 0.9);
    }
  }

  function startOpeningStoryTutorial() {
    mode = "Tutorial"; phase = "Countdown"; clearArena();
    save.selectedStage = "MidnightStreet";
    document.getElementById("lobby-ui").style.display = "none";
    document.getElementById("top-center").style.display = "none";
    document.getElementById("btn-lobby").style.display = "none";
    fighters.push(makeActor({ name: "1P", isPlayer: true, team: "A", skinId: save.equippedSkin, x: -160, facing: 1 }));
    fighters.push(makeActor({ name: "목인 샌드백", isDummy: true, team: "B", monsterKey: "TrainingDummy", x: 140, facing: -1, maxHp: 500 }));
    updateHUDText();

    playCutscene("PROLOGUE · 황혼 마을의 위기", window.GAME_DATA.TUTORIAL_INTRO, () => {
      tutActive = true; tutStep = 0; tutHits = 0; tutMoved = false; tutJumped = false;
      phase = "Active";
      document.getElementById("tutorial-box").classList.add("open");
      updateTutorialUI();
      AUDIO.sfx("Fight");
      showBanner("TUTORIAL START!", "기본 기술을 익혀 보세요!", 1.3);
    });
  }

  document.getElementById("tut-skip").onclick = () => {
    AUDIO.sfx("Click");
    tutActive = false;
    save.tutorialDone = true;
    store.save();
    document.getElementById("tutorial-box").classList.remove("open");
    startLobby();
  };

  function startMode(m) {
    AUDIO.unlockAndPlayBGM();
    AUDIO.sfx("Click");
    document.getElementById("play-panel").classList.remove("open");
    document.getElementById("lobby-ui").style.display = "none";
    document.getElementById("train-stats").style.display = "none";
    document.getElementById("top-center").style.display = "flex";
    document.getElementById("btn-lobby").style.display = "flex";

    mode = m; p1Wins = 0; p2Wins = 0; waveNum = 1; roundTimer = 99; dropTimer = 12;
    const tDef = TITLES.find(t => t.id === save.equippedTitle);
    const myTitle = tDef ? tDef.name : "";

    if (m === "Story") {
      startStoryChapter(0);
    } else if (m === "Wave") {
      clearArena();
      fighters.push(makeActor({ name: "1P", isPlayer: true, team: "A", skinId: save.equippedSkin, x: 0, facing: 1, title: myTitle }));
      document.getElementById("p2-wrap").style.display = "none";
      spawnWave(1);
      phase = "Active";
      showBanner("WAVE 1", "몬스터 처치!", 1.5);
    } else if (m === "2v2") {
      clearArena(); phase = "Countdown";
      document.getElementById("p2-wrap").style.display = "block";
      fighters.push(makeActor({ name: "1P", isPlayer: true, team: "A", skinId: save.equippedSkin, x: -240, facing: 1, title: myTitle }));
      fighters.push(makeActor({ name: "아군 로닌", team: "A", skinId: "InkRonin", x: -150, facing: 1 }));
      fighters.push(makeActor({ name: "적 스트라이커", team: "B", skinId: "CrimsonStriker", x: 150, facing: -1 }));
      fighters.push(makeActor({ name: "적 챔피언", team: "B", skinId: "GoldenChamp", x: 240, facing: -1 }));
      playVSIntro("TEAM ROSE (2P)", save.equippedSkin, "TEAM SAGE (2 AI)", "CrimsonStriker", () => {
        phase = "Active"; showBanner("FIGHT!", "2:2 팀전 시작!", 1.1);
      });
    } else {
      // AI or Local 1v1
      clearArena(); phase = "Countdown";
      document.getElementById("p2-wrap").style.display = "block";
      const oppSkin = FIGHTERS[(Math.floor(Math.random() * FIGHTERS.length))].id;
      fighters.push(makeActor({ name: "1P", isPlayer: true, team: "A", skinId: save.equippedSkin, x: -220, facing: 1, title: myTitle }));
      fighters.push(makeActor({ name: m === "1v1" ? "2P (화살표+,./)" : "AI 도전자", isP2Local: m === "1v1", team: "B", skinId: oppSkin, x: 220, facing: -1 }));
      playVSIntro("1P", save.equippedSkin, m === "1v1" ? "2P" : "AI 도전자", oppSkin, () => {
        phase = "Active"; showBanner("FIGHT!", m === "1v1" ? "2P 조작: 화살표 + , . /" : "ROUND 1", 1.2);
      });
    }
    updateHUDText();
  }

  function spawnWave(w) {
    fighters = fighters.filter(f => f.isPlayer);
    const melee = 1 + Math.floor((w + 1) / 2);
    const rusher = Math.min(3, Math.floor(w / 2) + 1);
    for (let i = 0; i < melee; i++) {
      fighters.push(makeActor({ name: "강철 골렘", team: "B", monsterKey: "EnemyMelee", x: (i % 2 === 0 ? 1 : -1) * (280 + i * 55), facing: -1, maxHp: 55 + w * 14 }));
    }
    for (let i = 0; i < rusher; i++) {
      fighters.push(makeActor({ name: "고블린 돌진병", team: "B", monsterKey: "EnemyRusher", x: (i % 2 === 0 ? -1 : 1) * (320 + i * 45), facing: 1, maxHp: 40 + w * 10 }));
    }
    if (w % 3 === 0) {
      fighters.push(makeActor({ name: "화염 오니 보스", isBoss: true, team: "B", monsterKey: "EnemyBoss", x: 340, facing: -1, maxHp: 210 + w * 40 }));
    }
  }

  function updateHUDText() {
    const def = getFighterDef(save.equippedSkin);
    const mKo = mode === "Lobby" ? "로비" : (mode === "Tutorial" ? "튜토리얼" : (mode === "Story" ? `스토리 CH.${storyIdx + 1}` : (mode === "Wave" ? `웨이브 ${waveNum}` : (mode === "2v2" ? "2:2 팀전" : "1:1 대전"))));
    document.getElementById("mode-tag").textContent = `${mKo} · ${def.name}`;
    document.getElementById("coin-tag").textContent = `${save.coins} C`;
    document.getElementById("shop-coins").textContent = `${save.coins} C`;
  }

  // Input Handling (Keyboard + Gamepad + Touch Arcade Deck)
  const keys = {};
  const touchActs = { left: false, right: false, guard: false };
  window.addEventListener("keydown", e => {
    AUDIO.unlockAndPlayBGM();
    if (e.repeat) return;
    keys[e.code] = true;
    if (csActive) {
      if (e.code === "Space" || e.code === "Enter" || e.code === "KeyJ") advanceCutscene();
      if (e.code === "Escape") finishCutscene();
      return;
    }
    if (document.getElementById("shop-overlay").classList.contains("open")) {
      if (e.code === "Escape") closeShop();
      return;
    }
    const p1 = fighters.find(f => f.isPlayer);
    const p2 = fighters.find(f => f.isP2Local);
    if (e.code === "KeyB" && mode === "Lobby") { openShop("Shop"); return; }
    if (e.code === "Escape") { closeShop(); document.getElementById("play-panel").classList.remove("open"); return; }
    if (p1) {
      if (e.code === "KeyJ") { performAttack(p1, "light"); pulseBtn("btn-j"); }
      if (e.code === "KeyK") { performAttack(p1, "heavy"); pulseBtn("btn-k"); if (tutActive && tutStep === 2) nextTutorialStep(); }
      if (e.code === "KeyE") { performAttack(p1, "ult"); pulseBtn("btn-e"); }
      if (e.code === "Space") { doJump(p1); pulseBtn("btn-sp"); }
      if (e.code === "ShiftLeft" || e.code === "ShiftRight") { doDash(p1); pulseBtn("btn-sh"); }
      if (e.code === "KeyF") { p1.guarding = true; p1.guardStart = performance.now() / 1000; document.getElementById("btn-f").classList.add("pressed"); if (tutActive && tutStep === 3) nextTutorialStep(); }
    }
    if (p2) {
      if (e.code === "Comma") performAttack(p2, "light");
      if (e.code === "Period") performAttack(p2, "heavy");
      if (e.code === "Slash") performAttack(p2, "ult");
      if (e.code === "ArrowUp") doJump(p2);
    }
  });
  window.addEventListener("keyup", e => {
    keys[e.code] = false;
    const p1 = fighters.find(f => f.isPlayer);
    if (e.code === "KeyF" && p1) { p1.guarding = false; document.getElementById("btn-f").classList.remove("pressed"); }
  });
  window.addEventListener("blur", () => {
    for (const k in keys) keys[k] = false;
    touchActs.left = touchActs.right = touchActs.guard = false;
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
      else if (act === "guard") { touchActs.guard = true; p1.guarding = true; p1.guardStart = performance.now() / 1000; if (tutActive && tutStep === 3) nextTutorialStep(); }
      else if (act === "light") performAttack(p1, "light");
      else if (act === "heavy") { performAttack(p1, "heavy"); if (tutActive && tutStep === 2) nextTutorialStep(); }
      else if (act === "ult") performAttack(p1, "ult");
      else if (act === "dash") doDash(p1);
      else if (act === "jump") doJump(p1);
    };
    const up = () => {
      const p1 = fighters.find(f => f.isPlayer);
      if (act === "left" || act === "right") touchActs[act] = false;
      if (act === "guard") { touchActs.guard = false; if (p1) p1.guarding = false; }
    };
    btn.addEventListener("pointerdown", down);
    btn.addEventListener("pointerup", up);
    btn.addEventListener("pointerleave", up);
  });

  // Gamepad Polling (Xbox / PlayStation controllers!)
  let prevGpBtns = {};
  function pollGamepad(p1) {
    const gps = navigator.getGamepads ? navigator.getGamepads() : [];
    const gp = gps[0]; if (!gp || !p1) return 0;
    const ax = Math.abs(gp.axes[0]) > 0.25 ? Math.sign(gp.axes[0]) : 0;
    const tap = idx => gp.buttons[idx]?.pressed && !prevGpBtns[idx];
    if (tap(2)) performAttack(p1, "light"); // X / Square
    if (tap(3)) performAttack(p1, "heavy"); // Y / Triangle
    if (tap(1)) performAttack(p1, "ult");   // B / Circle
    if (tap(0)) doJump(p1);                 // A / Cross
    if (tap(5)) doDash(p1);                 // RB / R1
    p1.guarding = !!gp.buttons[4]?.pressed || keys["KeyF"] || touchActs.guard;
    gp.buttons.forEach((b, i) => prevGpBtns[i] = !!b.pressed);
    return ax;
  }

  // Fixed-Timestep 60Hz Update
  function step(dt) {
    if (hitstop > 0) { hitstop -= dt; return; }
    const simDt = slowMo > 0 ? dt * 0.25 : dt;
    if (slowMo > 0) slowMo = Math.max(0, slowMo - dt);
    if (shakeTime > 0) shakeTime = Math.max(0, shakeTime - dt);
    if (chromaFlash > 0) chromaFlash = Math.max(0, chromaFlash - dt);

    if (bannerTimer > 0) {
      bannerTimer -= dt;
      if (bannerTimer <= 0) document.getElementById("center-banner").style.display = "none";
    }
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

    // Round Timer & Random Arena Power-Up Drops
    if (mode !== "Lobby" && mode !== "Tutorial" && phase === "Active") {
      timerAcc += simDt;
      if (timerAcc >= 1) { timerAcc -= 1; roundTimer = Math.max(0, roundTimer - 1); document.getElementById("timer-val").textContent = String(roundTimer).padStart(2, "0"); }
      dropTimer -= simDt;
      if (dropTimer <= 0) { dropTimer = 14; spawnDrop(); }
    }

    // Update Actors (Pass-Through Physics — Fighters NEVER block each other!)
    const p1 = fighters.find(f => f.isPlayer);
    for (const a of fighters) {
      a.stateTime += simDt; a.breath += simDt * 3.2;
      a.atkCd = Math.max(0, a.atkCd - simDt);
      a.dashCd = Math.max(0, a.dashCd - simDt);
      a.invuln = Math.max(0, a.invuln - simDt);
      a.stun = Math.max(0, a.stun - simDt);
      a.flash = Math.max(0, a.flash - simDt);
      a.squashX += (1 - a.squashX) * 0.22;
      a.squashY += (1 - a.squashY) * 0.22;

      if (a.isDummy && a.hp < a.maxHp && dummyHideTimer < 2.2) { a.hp = a.maxHp; a.x = 180; }

      if (a.hp <= 0) { a.vx *= 0.85; continue; }

      if (a.dashTimer > 0) {
        a.dashTimer -= simDt;
        if (Math.random() < 0.6) afterimages.push({ x: a.x, y: a.y, facing: a.facing, skinId: a.skinId, life: 0.16 });
      } else if (a.stun <= 0 && phase === "Active") {
        if (a.isPlayer) {
          let mx = (keys["KeyD"] || touchActs.right ? 1 : 0) - (keys["KeyA"] || touchActs.left ? 1 : 0);
          const gpX = pollGamepad(a); if (gpX !== 0) mx = gpX;
          document.getElementById("btn-left").classList.toggle("pressed", mx < 0);
          document.getElementById("btn-right").classList.toggle("pressed", mx > 0);
          if (a.guarding) a.vx *= 0.7;
          else {
            a.vx = mx * MOVE_SPD;
            if (mx !== 0) {
              a.facing = mx > 0 ? 1 : -1;
              if (tutActive && tutStep === 0 && !tutMoved) {
                tutMoved = true;
                updateTutorialUI();
                if (tutMoved && tutJumped) nextTutorialStep();
              }
            }
          }
        } else if (a.isP2Local) {
          const mx = (keys["ArrowRight"] ? 1 : 0) - (keys["ArrowLeft"] ? 1 : 0);
          a.vx = mx * MOVE_SPD;
          if (mx !== 0) a.facing = mx > 0 ? 1 : -1;
        } else if (!a.isDummy) {
          updateAI(a, simDt);
        }
      } else {
        a.vx *= 0.84;
      }

      // Gravity & 360° Somersault
      a.vy -= GRAVITY * simDt;
      a.x = Math.max(STAGE_MIN_X, Math.min(STAGE_MAX_X, a.x + a.vx * simDt));
      a.y += a.vy * simDt;

      if (a.somersault > 0) {
        a.somersault += simDt / 0.40;
        if (a.somersault >= 1) a.somersault = 0;
      }

      if (a.y <= GROUND_Y) {
        if (a.jumpsUsed > 0) {
          a.squashX = 1.24; a.squashY = 0.76;
          spawnParticles(a.x, 4, "#E4F0DC", 7, 130);
        }
        a.y = GROUND_Y; a.vy = 0; a.jumpsUsed = 0; a.somersault = 0;
        if (Math.abs(a.vx) > 220 && Math.random() < 0.25) {
          particles.push({ x: a.x - a.facing * 18, y: 6, vx: -a.facing * 45, vy: 28, life: 0.22, max: 0.22, color: "rgba(236,244,228,0.55)", sz: 6 });
        }
      }

      // State Machine
      if (a.stun > 0) a.state = "Hurt";
      else if ((a.state === "Attack" || a.state === "Ultimate") && a.stateTime < 0.28) { /* keep */ }
      else if (a.y > 4) a.state = "Jump";
      else if (Math.abs(a.vx) > 25) a.state = "Walk";
      else a.state = "Idle";
    }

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
          spawnParticles(d.x, d.y + 30, d.color, 12, 220);
          AUDIO.sfx("Coin");
          drops.splice(i, 1);
          break;
        }
      }
    }

    // Boss Telegraphs
    for (let i = telegraphs.length - 1; i >= 0; i--) {
      telegraphs[i].t += simDt;
      if (telegraphs[i].t >= telegraphs[i].dur) telegraphs.splice(i, 1);
    }

    // Particles / Popups / Afterimages
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i]; p.x += p.vx * simDt; p.y += p.vy * simDt; p.vy -= 520 * simDt; p.life -= simDt;
      if (p.life <= 0) particles.splice(i, 1);
    }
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

    // Typewriter Cutscene Tick
    if (csActive && csLines[csPos]) {
      const full = csLines[csPos].text;
      if (csChar < full.length) {
        csChar = Math.min(full.length, csChar + dt * 42);
        document.getElementById("cs-text").textContent = full.slice(0, Math.floor(csChar));
      }
    }

    // Win/Loss & Story / Wave / Bo3 Progression
    if (mode !== "Lobby" && mode !== "Tutorial" && phase === "Active") {
      const aliveA = fighters.filter(f => f.team === "A" && f.hp > 0);
      const aliveB = fighters.filter(f => f.team === "B" && f.hp > 0);
      if (mode === "Story") {
        const ch = window.GAME_DATA.STORY_CHAPTERS[storyIdx];
        if (aliveA.length === 0) {
          phase = "Over";
          showBanner("DEFEAT", "다시 도전해 보세요!", 2.2);
          setTimeout(startLobby, 2200);
        } else if (aliveB.length === 0) {
          phase = "Over";
          awardCoins(ch.reward);
          if (ch.outro) {
            save.stats.storyClears = (save.stats.storyClears || 0) + 1;
            store.checkAchievements(t => showBanner("업적 달성!", `[${t.name}] 칭호 해금!`, 2.4));
            store.save();
            setTimeout(() => playCutscene("ENDING · 평화를 되찾은 마을", ch.outro, startLobby), 900);
          } else {
            showBanner(`CHAPTER ${ch.chapter} CLEAR!`, `+${ch.reward} C · 다음 챕터로 이동`, 1.8);
            setTimeout(() => startStoryChapter(storyIdx + 1), 1850);
          }
        }
      } else if (mode === "Wave") {
        if (aliveA.length === 0) {
          phase = "Over";
          showBanner("GAME OVER", `도달 WAVE ${waveNum}`, 2.4);
          setTimeout(startLobby, 2400);
        } else if (aliveB.length === 0) {
          const reward = waveNum * 25;
          awardCoins(reward);
          if (waveNum > save.stats.bestWave) {
            save.stats.bestWave = waveNum;
            store.checkAchievements(t => showBanner("업적 달성!", `[${t.name}] 칭호 해금!`, 2.4));
            store.save();
          }
          waveNum += 1;
          if (p1) p1.hp = Math.min(p1.maxHp, p1.hp + 35);
          showBanner(`WAVE ${waveNum - 1} CLEAR!`, `+${reward} C · 다음 WAVE ${waveNum}`, 1.8);
          spawnWave(waveNum);
          updateHUDText();
        }
      } else if (aliveA.length === 0 || aliveB.length === 0) {
        phase = "Over";
        const aWon = aliveA.length > 0;
        if ((mode === "AI" || mode === "1v1") && p1Wins < 2 && p2Wins < 2) {
          if (aWon) p1Wins += 1; else p2Wins += 1;
          if (p1Wins < 2 && p2Wins < 2) {
            showBanner(`ROUND K.O.! (${p1Wins} : ${p2Wins})`, "다음 라운드 준비!", 1.8);
            setTimeout(() => {
              for (const f of fighters) { f.hp = f.maxHp; f.stun = 0; f.y = 0; f.vx = 0; f.vy = 0; f.x = f.team === "A" ? -220 : 220; }
              phase = "Active"; AUDIO.sfx("Fight"); showBanner(`ROUND ${p1Wins + p2Wins + 1}`, "FIGHT!", 1.1);
            }, 1850);
            return;
          }
        }
        if (aWon) { recordWin(); awardCoins(50); showBanner("VICTORY!", "보상 +50 C", 2.4); }
        else { awardCoins(15); showBanner("DEFEAT", "참가 보상 +15 C", 2.4); }
        setTimeout(startLobby, 2500);
      }
    }

    // Camera Follow & HUD Bars
    if (p1) {
      camX += (p1.x * 0.65 - camX) * 0.10;
      const targetZoom = slowMo > 0 ? 1.18 : 1.0;
      camZoom += (targetZoom - camZoom) * 0.12;
      document.getElementById("ult-fill").style.width = `${Math.round(p1.ult)}%`;
      document.getElementById("ult-pct").textContent = `${Math.round(p1.ult)}%`;
      const dashPct = Math.max(0, Math.min(100, (1 - p1.dashCd / 0.85) * 100));
      document.getElementById("dash-fill").style.width = `${dashPct}%`;
      document.getElementById("dash-txt").textContent = p1.dashCd > 0 ? `${p1.dashCd.toFixed(1)}s` : "준비";

      document.getElementById("p1-hp").style.width = `${Math.max(0, (p1.hp / p1.maxHp) * 100)}%`;
      const opp = fighters.find(f => f.team === "B" && !f.isDummy);
      if (opp) {
        document.getElementById("p2-name").textContent = opp.name;
        document.getElementById("p2-hp").style.width = `${Math.max(0, (opp.hp / opp.maxHp) * 100)}%`;
      }
    }
  }

  function updateAI(a, dt) {
    // Target nearest alive opposing-team fighter
    let best = null, bestD = 1e9;
    for (const f of fighters) {
      if (f === a || f.hp <= 0 || f.team === a.team || f.isDummy) continue;
      const d = Math.abs(f.x - a.x);
      if (d < bestD) { bestD = d; best = f; }
    }
    if (!best) { a.vx = 0; return; }
    a.facing = best.x >= a.x ? 1 : -1;

    if (a.aiTele > 0) {
      a.vx = 0; a.aiTele -= dt;
      if (a.aiTele <= 0) {
        if (a.aiPat === "Charge") a.vx = a.facing * 520;
        performAttack(a, a.aiPat === "Slam" || a.aiPat === "Charge" ? "heavy" : "light");
        a.aiPat = null;
      }
      return;
    }

    const spd = a.monsterKey === "EnemyRusher" ? 270 : (a.isBoss ? 175 : 220);
    if (bestD > 92) {
      a.vx = a.facing * spd;
    } else {
      a.vx = 0; a.aiCd -= dt;
      if (a.aiCd <= 0) {
        if (a.isBoss) {
          a.bossCount += 1;
          const pat = a.bossCount % 2 === 1 ? "Slam" : "Charge";
          a.aiPat = pat; a.aiTele = 0.60; a.aiCd = 1.65;
          telegraphs.push({ x: pat === "Charge" ? a.x + a.facing * 85 : a.x, w: pat === "Charge" ? 180 : 220, label: pat === "Charge" ? "! 돌진" : "! 강타", t: 0, dur: 0.60 });
          AUDIO.sfx("BossWarn");
        } else {
          a.aiTele = 0.25; a.aiCd = 1.1 + Math.random() * 0.5;
        }
      }
    }
  }

  // Rendering (Multi-Layer Parallax + Dynamic Shadows + 16-Bit Sprites + VFX)
  function render() {
    const W = canvas.width, H = canvas.height;
    const st = getStage();
    ctx.imageSmoothingEnabled = false;

    // 1) Sky Gradient
    const g = ctx.createLinearGradient(0, 0, 0, H);
    st.sky.forEach((c, idx) => g.addColorStop(idx / (st.sky.length - 1), c));
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);

    const floorY = Math.round(H * 0.78);
    const sx = shakeTime > 0 ? (Math.random() * 2 - 1) * shakeMag : 0;
    const sy = shakeTime > 0 ? (Math.random() * 2 - 1) * shakeMag : 0;

    ctx.save();
    ctx.translate(W * 0.5 + sx, floorY + sy);
    ctx.scale(camZoom, camZoom);

    // 2) Twinkling Pixel Stars, Drifting Clouds & Glowing Sun / Moon
    const nowSec = performance.now() / 1000;
    for (let i = 0; i < 24; i++) {
      const stX = ((i * 197) % 1400) - 700 - camX * 0.04;
      const stY = -H * 0.72 + ((i * 73) % Math.max(120, Math.floor(H * 0.36)));
      const tw = 0.35 + 0.55 * Math.abs(Math.sin(nowSec * 1.8 + i));
      ctx.fillStyle = `rgba(244,239,230,${tw.toFixed(2)})`;
      ctx.fillRect(stX, stY, i % 3 === 0 ? 4 : 2, i % 3 === 0 ? 4 : 2);
    }
    // Sun / Moon with soft pixel aura
    const sunX = -camX * 0.08, sunY = -H * 0.44;
    ctx.fillStyle = "rgba(255, 217, 120, 0.14)";
    ctx.beginPath(); ctx.arc(sunX, sunY, 108, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = st.sun;
    ctx.beginPath(); ctx.arc(sunX, sunY, 72, 0, Math.PI * 2); ctx.fill();
    if (st.sunRim) { ctx.strokeStyle = st.sunRim; ctx.lineWidth = 5; ctx.stroke(); }

    // 3) Parallax Far Mountains & Temple Pagoda Silhouettes
    ctx.fillStyle = st.far;
    for (let i = -5; i <= 5; i++) {
      const bx = i * 240 - camX * 0.20;
      const bh = 190 + (Math.abs(i * 37) % 90);
      ctx.fillRect(bx, -bh, 210, bh + 10);
      // Pagoda roof eaves
      ctx.fillRect(bx - 16, -bh - 14, 242, 16);
      ctx.fillRect(bx + 24, -bh - 34, 162, 20);
    }

    // 4) Parallax Mid Buildings + Swaying Glowing Paper Lanterns + Cheering Pixel Crowd
    for (let i = -6; i <= 6; i++) {
      const bx = i * 190 - camX * 0.45;
      const bh = 126 + (Math.abs(i * 53) % 80);
      ctx.fillStyle = st.mid;
      ctx.fillRect(bx, -bh, 136, bh);
      // Roof trim
      ctx.fillStyle = st.plank;
      ctx.fillRect(bx - 10, -bh - 10, 156, 12);
      // Warm lit window
      ctx.fillStyle = st.accent;
      ctx.fillRect(bx + 22, -bh + 24, 28, 18);
      // Swaying glowing paper lantern hanging under eaves
      const sway = Math.sin(nowSec * 2.4 + i) * 4;
      const lx = bx + 114 + sway, ly = -bh + 32;
      ctx.fillStyle = "rgba(255, 190, 92, 0.22)";
      ctx.beginPath(); ctx.arc(lx, ly, 24, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#FF8C42";
      ctx.fillRect(lx - 8, ly - 10, 16, 20);
      ctx.fillStyle = "#FFE694";
      ctx.fillRect(lx - 4, ly - 6, 8, 12);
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

    // 5) Detailed Wooden / Stone Fighting Stage Deck
    ctx.fillStyle = st.floor;
    ctx.fillRect(-1200 - camX, 0, 2400, 320);
    ctx.fillStyle = st.accent;
    ctx.fillRect(-1200 - camX, 0, 2400, 3);
    ctx.fillStyle = st.plank;
    ctx.fillRect(-1200 - camX, 3, 2400, 8);
    for (let i = -14; i <= 14; i++) {
      ctx.fillRect(i * 96 - camX, 11, 4, 220);
    }

    // 6) Boss Ground Telegraph Warning Strips (0.6s!)
    for (const tg of telegraphs) {
      const ratio = Math.min(1, tg.t / tg.dur);
      const tx = tg.x - camX;
      ctx.fillStyle = "rgba(218, 62, 88, 0.45)";
      ctx.fillRect(tx - tg.w * 0.5, -10, tg.w, 22);
      ctx.fillStyle = "rgba(238, 178, 92, 0.78)";
      ctx.fillRect(tx - (tg.w * ratio) * 0.5, -6, tg.w * ratio, 14);
      ctx.strokeStyle = "#EEB25C"; ctx.lineWidth = 2;
      ctx.strokeRect(tx - tg.w * 0.5, -10, tg.w, 22);
      ctx.fillStyle = "#EEB25C"; ctx.font = "900 18px monospace"; ctx.textAlign = "center";
      ctx.fillText(tg.label, tx, -26);
    }

    // 7) Arena Power-Up Drops
    for (const d of drops) {
      const dx = d.x - camX, dy = -d.y - 26 - Math.sin(d.bob) * 8;
      ctx.fillStyle = d.color;
      ctx.fillRect(dx - 14, dy - 14, 28, 28);
      ctx.strokeStyle = "#E4F0DC"; ctx.lineWidth = 2;
      ctx.strokeRect(dx - 14, dy - 14, 28, 28);
      ctx.fillStyle = "#ECF4E4"; ctx.font = "900 12px monospace"; ctx.textAlign = "center";
      ctx.fillText(d.label, dx, dy - 22);
    }

    // 8) Dash Afterimages
    for (const af of afterimages) {
      const def = getFighterDef(af.skinId);
      const img = images[def.sheet]; if (!img) continue;
      ctx.save();
      ctx.globalAlpha = af.life * 2.4;
      ctx.translate(af.x - camX, -af.y - 76);
      ctx.scale(af.facing, 1);
      ctx.drawImage(img, 0, 0, 256, 256, -78, -78, 156, 156);
      ctx.restore();
    }

    // 9) Fighters, Monsters & Bosses (with Dynamic Shadows + 360° Somersault + Title Badge!)
    for (const a of fighters) {
      const ax = a.x - camX;
      const ay = -a.y;
      const sz = 160 * a.scale;

      // Grounded Dynamic Shadow
      const shScale = Math.max(0.45, 1 - a.y / 380);
      ctx.fillStyle = "rgba(10, 6, 14, 0.55)";
      ctx.beginPath();
      ctx.ellipse(ax, 4, 42 * a.scale * shScale, 10 * shScale, 0, 0, Math.PI * 2);
      ctx.fill();

      const spr = getSpriteRect(a);
      if (spr.img && spr.img.complete && spr.img.naturalWidth > 0) {
        const breathY = a.state === "Idle" ? Math.sin(a.breath) * 3.5 : (a.state === "Walk" ? Math.abs(Math.sin(a.stateTime * 14)) * -6 : 0);
        ctx.save();
        ctx.translate(ax, ay - sz * 0.46 + breathY);
        if (a.somersault > 0) {
          ctx.rotate(a.somersault * Math.PI * 2 * a.somersaultDir);
        } else if (a.state === "Walk") {
          ctx.rotate(a.facing * 0.06);
        }
        ctx.scale(a.facing * a.squashX, a.squashY);
        if (a.flash > 0) ctx.filter = "brightness(2.8)";
        ctx.drawImage(spr.img, spr.sx, spr.sy, spr.sw, spr.sh, -sz * 0.5, -sz * 0.5, sz, sz);
        ctx.restore();
      }

      // 1P / BOSS Overhead Marker
      if (a.isPlayer) {
        ctx.fillStyle = "#EEB25C"; ctx.font = "900 12px monospace"; ctx.textAlign = "center";
        ctx.fillText("▼ 1P", ax, ay - sz - 8);
      } else if (a.isBoss) {
        ctx.fillStyle = "#FF5844"; ctx.font = "900 13px monospace"; ctx.textAlign = "center";
        ctx.fillText("★ BOSS", ax, ay - sz - 22);
      }

      // Guard Shield
      if (a.guarding) {
        ctx.strokeStyle = "#A8F4FF"; ctx.lineWidth = 3;
        ctx.strokeRect(ax - 44, ay - sz * 0.85, 88, sz * 0.82);
      }

      // Inline HP bar for Monsters/Bosses/Dummy
      if (!a.isPlayer && !a.isP2Local) {
        const bw = 82 * a.scale;
        ctx.fillStyle = "#120D18"; ctx.fillRect(ax - bw * 0.5, ay - sz - 12, bw, 8);
        ctx.fillStyle = a.team === "A" ? "#70A87A" : "#C44E6C";
        ctx.fillRect(ax - bw * 0.5, ay - sz - 12, bw * Math.max(0, a.hp / a.maxHp), 8);
        ctx.strokeStyle = "#E4F0DC"; ctx.lineWidth = 1.5; ctx.strokeRect(ax - bw * 0.5, ay - sz - 12, bw, 8);
      }

      // Equipped Title Badge below fighter feet!
      if (a.title) {
        ctx.fillStyle = "rgba(18, 13, 24, 0.88)";
        ctx.fillRect(ax - 46, 12, 92, 18);
        ctx.strokeStyle = "#EEB25C"; ctx.lineWidth = 1.5;
        ctx.strokeRect(ax - 46, 12, 92, 18);
        ctx.fillStyle = "#EEB25C"; ctx.font = "900 11px monospace"; ctx.textAlign = "center";
        ctx.fillText(a.title, ax, 25);
      }
    }

    // 10) Slash Arcs, Expanding Shockwave Rings, Particles & Damage Popups
    for (const sl of slashFX) {
      const alpha = Math.max(0, sl.life / sl.max);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.translate(sl.x - camX, -sl.y);
      ctx.scale(sl.dir, 1);
      ctx.strokeStyle = sl.color;
      ctx.lineWidth = 8 * alpha + 2;
      ctx.beginPath();
      ctx.arc(-14, 0, sl.r, -Math.PI * 0.42, Math.PI * 0.42);
      ctx.stroke();
      ctx.strokeStyle = "#FFFFFF";
      ctx.lineWidth = 3 * alpha;
      ctx.beginPath();
      ctx.arc(-10, 0, sl.r * 0.88, -Math.PI * 0.36, Math.PI * 0.36);
      ctx.stroke();
      ctx.restore();
    }
    for (const rg of ringFX) {
      const alpha = Math.max(0, rg.life / rg.max);
      ctx.save();
      ctx.globalAlpha = alpha * 0.85;
      ctx.strokeStyle = rg.color;
      ctx.lineWidth = 5 * alpha + 1;
      ctx.beginPath();
      ctx.arc(rg.x - camX, -rg.y, rg.r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
    for (const p of particles) {
      ctx.globalAlpha = Math.max(0, p.life / p.max);
      ctx.fillStyle = p.color;
      ctx.fillRect(p.x - camX - p.sz * 0.5, -p.y - p.sz * 0.5, p.sz, p.sz);
    }
    ctx.globalAlpha = 1;
    for (const pp of popups) {
      ctx.globalAlpha = Math.max(0, pp.life / pp.max);
      ctx.font = pp.big ? "900 24px monospace" : "900 17px monospace";
      ctx.textAlign = "center";
      ctx.fillStyle = "#000"; ctx.fillText(pp.text, pp.x - camX + 2, -pp.y + 2);
      ctx.fillStyle = pp.color; ctx.fillText(pp.text, pp.x - camX, -pp.y);
    }
    ctx.globalAlpha = 1;

    // 11) Weather Particles (Rain / Embers / Dust)
    ctx.fillStyle = st.weather === "rain" ? "rgba(160,220,255,0.45)" : (st.weather === "ember" ? "rgba(255,140,60,0.65)" : "rgba(244,239,230,0.22)");
    for (const w of weather) {
      w.y += (st.weather === "ember" ? -w.vy * 0.25 : w.vy * 0.4) * 0.016;
      if (w.y > 100) w.y = -480;
      if (w.y < -500) w.y = 60;
      ctx.fillRect(w.x - camX * 0.6, w.y, st.weather === "rain" ? 2 : w.s, st.weather === "rain" ? 14 : w.s);
    }

    ctx.restore();

    // Dramatic Radial Speed-Lines during K.O. Slow-Mo / Ultimate Impact!
    if (slowMo > 0 || chromaFlash > 0.08) {
      ctx.save();
      ctx.translate(W * 0.5, H * 0.5);
      ctx.strokeStyle = slowMo > 0 ? "rgba(238, 178, 92, 0.35)" : "rgba(255, 255, 255, 0.28)";
      ctx.lineWidth = 3;
      for (let i = 0; i < 20; i++) {
        const ang = (i / 20) * Math.PI * 2 + performance.now() * 0.002;
        ctx.beginPath();
        ctx.moveTo(Math.cos(ang) * 180, Math.sin(ang) * 140);
        ctx.lineTo(Math.cos(ang) * Math.max(W, H), Math.sin(ang) * Math.max(W, H));
        ctx.stroke();
      }
      ctx.restore();
    }

    // Chromatic Impact Flash Overlay
    if (chromaFlash > 0) {
      ctx.fillStyle = `rgba(238, 178, 92, ${chromaFlash * 1.4})`;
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
    if (!img || !img.complete) return;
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
    document.getElementById("play-panel").classList.remove("open");
    document.getElementById("shop-title").textContent = m === "Shop" ? "스킨 상점" : "캐릭터 인벤토리";
    document.getElementById("shop-overlay").classList.add("open");
    renderShopTabs(); renderShopList(); selectShopSkin(save.equippedSkin);
  }
  function closeShop() { document.getElementById("shop-overlay").classList.remove("open"); }

  function renderShopTabs() {
    const row = document.getElementById("shop-tabs"); row.innerHTML = "";
    const tabs = shopMode === "Shop" ? [{ id: "Skins", lbl: "스킨" }] : [{ id: "Skins", lbl: "보유 스킨" }, { id: "Titles", lbl: "칭호" }];
    for (const t of tabs) {
      const b = document.createElement("button");
      b.className = "tab-btn" + (shopTab === t.id ? " active" : "");
      b.textContent = t.lbl;
      b.onclick = () => { AUDIO.sfx("Click"); shopTab = t.id; renderShopTabs(); renderShopList(); };
      row.appendChild(b);
    }
  }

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
        row.innerHTML = `<div><div class="sk-name" style="color:${owned ? t.color : "#888"}">${t.name}</div><div style="font-size:11px;color:var(--muted)">${t.cond} (${cur}/${t.target})</div></div>`;
        const b = document.createElement("button");
        b.className = "px-btn" + (eq ? " active" : "");
        b.textContent = eq ? "해제" : (owned ? "장착" : "잠김");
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
      card.className = "skin-card" + (selectedSkin === f.id ? " selected" : "");
      card.innerHTML = `<div class="sk-top"><span>${f.rarity}</span><span style="color:${eq ? "var(--amber)" : "var(--muted)"}">${eq ? "장착중" : (owned ? "보유함" : f.price + " C")}</span></div><canvas width="72" height="72"></canvas><div class="sk-name">${f.name}</div>`;
      drawPortrait(card.querySelector("canvas"), f.id, false, false);
      card.onclick = () => { AUDIO.sfx("Click"); selectShopSkin(f.id); renderShopList(); };
      list.appendChild(card);
    }
  }

  function selectShopSkin(id) {
    selectedSkin = id;
    const f = getFighterDef(id);
    document.getElementById("prev-rarity").textContent = `${f.rarity} · ${f.ultStyle}`;
    document.getElementById("prev-name").textContent = f.name;
    document.getElementById("prev-desc").textContent = f.desc;
    drawPortrait(document.getElementById("previewCanvas"), id, false, false);

    const btn = document.getElementById("prev-action");
    const owned = !!save.ownedSkins[id], eq = save.equippedSkin === id;
    btn.textContent = eq ? "장착중" : (owned ? "장착하기" : `구매 (${f.price} C)`);
    btn.onclick = () => {
      AUDIO.sfx("Click");
      if (eq) return;
      if (owned) {
        save.equippedSkin = id; store.save();
        const p1 = fighters.find(a => a.isPlayer); if (p1) p1.skinId = id;
        updateHUDText(); renderShopList(); selectShopSkin(id);
      } else if (save.coins >= f.price) {
        save.coins -= f.price; save.ownedSkins[id] = true; save.equippedSkin = id; store.save();
        const p1 = fighters.find(a => a.isPlayer); if (p1) p1.skinId = id;
        AUDIO.sfx("Coin"); updateHUDText(); renderShopList(); selectShopSkin(id);
      } else {
        showBanner("코인 부족", `필요: ${f.price} C`, 1.2);
      }
    };
  }

  // Stage Selector Buttons
  function renderStages() {
    const sg = document.getElementById("stage-grid"); sg.innerHTML = "";
    for (const s of STAGES) {
      const b = document.createElement("button");
      b.className = "px-btn stage-btn" + (save.selectedStage === s.id ? " active" : "");
      b.textContent = s.name;
      b.onclick = () => { AUDIO.sfx("Click"); save.selectedStage = s.id; store.save(); renderStages(); };
      sg.appendChild(b);
    }
  }

  // Wire Buttons
  document.getElementById("m-play").onclick = () => { AUDIO.unlockAndPlayBGM(); AUDIO.sfx("Click"); document.getElementById("play-panel").classList.toggle("open"); };
  document.getElementById("close-play").onclick = () => { AUDIO.sfx("Click"); document.getElementById("play-panel").classList.remove("open"); };
  document.getElementById("m-shop").onclick = () => { AUDIO.unlockAndPlayBGM(); AUDIO.sfx("Click"); openShop("Shop"); };
  document.getElementById("m-inv").onclick = () => { AUDIO.unlockAndPlayBGM(); AUDIO.sfx("Click"); openShop("Inventory"); };
  document.getElementById("m-dummy").onclick = () => { AUDIO.unlockAndPlayBGM(); AUDIO.sfx("Click"); document.getElementById("play-panel").classList.remove("open"); showBanner("TRAINING", "J/K/E/F 로 목인 샌드백을 타격하세요!", 1.5); };
  document.getElementById("close-shop").onclick = () => { AUDIO.sfx("Click"); closeShop(); };
  document.getElementById("btn-lobby").onclick = () => { AUDIO.sfx("Click"); startLobby(); };

  document.querySelectorAll(".mode-card").forEach(btn => {
    btn.onclick = () => startMode(btn.dataset.mode);
  });

  // CRT / BGM / SFX Toggles
  const crtEl = document.getElementById("crt-overlay");
  const crtBtn = document.getElementById("btn-crt");
  function syncToggles() {
    crtEl.classList.toggle("off", !save.crtEnabled);
    crtBtn.classList.toggle("on", !!save.crtEnabled);
    document.getElementById("btn-bgm").classList.toggle("on", !AUDIO.isBGMMuted());
    document.getElementById("btn-sfx").classList.toggle("on", !AUDIO.isSFXMuted());
  }
  crtBtn.onclick = () => { AUDIO.sfx("Click"); save.crtEnabled = !save.crtEnabled; store.save(); syncToggles(); };
  document.getElementById("btn-bgm").onclick = () => { save.bgmMuted = AUDIO.toggleBGM(); store.save(); syncToggles(); };
  document.getElementById("btn-sfx").onclick = () => { save.sfxMuted = AUDIO.toggleSFX(); store.save(); syncToggles(); };
  syncToggles();

  // Resize & Preload Boot
  function resize() { canvas.width = window.innerWidth; canvas.height = window.innerHeight; }
  window.addEventListener("resize", resize); resize();

  let loaded = 0;
  function onAssetLoad() {
    loaded += 1;
    const pct = Math.round((loaded / SHEET_URLS.length) * 100);
    document.getElementById("load-fill").style.width = `${pct}%`;
    if (loaded >= SHEET_URLS.length) {
      document.getElementById("load-status").textContent = "준비 완료!";
      renderStages();
      if (!save.tutorialDone) startOpeningStoryTutorial();
      else startLobby();
      setTimeout(() => document.getElementById("loading-screen").classList.add("hide"), 350);
    }
  }
  for (const url of SHEET_URLS) {
    const img = new Image();
    images[url] = img;
    img.onload = onAssetLoad; img.onerror = onAssetLoad;
    img.src = url;
  }

  // Fixed-60Hz Main Loop + Shop Live Preview Animation (crash-safe)
  let lastT = performance.now(), acc = 0;
  const FIXED_DT = 1 / 60;
  function loop(now) {
    try {
      const dt = Math.min(0.05, (now - lastT) / 1000);
      lastT = now; acc += dt;
      while (acc >= FIXED_DT) { step(FIXED_DT); acc -= FIXED_DT; }
      render();

      if (document.getElementById("shop-overlay").classList.contains("open") && shopTab === "Skins") {
        prevTick += dt;
        drawPortrait(document.getElementById("previewCanvas"), selectedSkin, false, Math.floor(prevTick * 1.4) % 2 === 1);
      }
    } catch (err) {
      console.error("[GameLoop]", err);
    }
    requestAnimationFrame(loop);
  }
  requestAnimationFrame(loop);
})();
