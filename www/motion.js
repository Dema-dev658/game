// 2D ARCADE FIGHT — 캐릭터 동작 (연출 전용)
// 전투 판정, 위치, 온라인 메시지는 건드리지 않는다. 각 기기가 a.state 같은 전투 상태를 보고 스스로 계산하므로
// 온라인에서도 양쪽에 같은 동작이 나온다. 결과는 a.m(몸의 기울기와 위치)과 frame(a)(그림 칸)이다.
//
// 추가 그림: data.js의 파이터에 ext: "assets/fighters/ext_이름.png"를 넣으면 아래 EXT 순서의 4x2 시트(320px 칸)를 쓴다.
// 없으면 기본 8프레임으로 대신한다.
window.MOTION = (() => {
  const EXT = { guard: 0, kick: 1, upper: 2, dash: 3, crouch: 4, air: 5, bent: 6, taunt: 7 };

  // form: fist 주먹, blade 칼, claw 손톱, heavy 거구 / el: 이펙트 속성 (fx.js)
  const STYLE = {
    Default: { form: "fist", el: "spark" }, InkRonin: { form: "blade", el: "ink" }, CyberNinja: { form: "claw", el: "neon" },
    ShadowBrawler: { form: "claw", el: "shadow" }, FrostKnight: { form: "blade", el: "ice" }, CrimsonStriker: { form: "fist", el: "fire" },
    ThunderMonk: { form: "fist", el: "bolt" }, TideWrestler: { form: "fist", el: "water" }, MechaBoxer: { form: "fist", el: "steam" }, GoldenChamp: { form: "fist", el: "gold" },
    ShadowSelf: { form: "fist", el: "shadow" }, VillageElder: { form: "blade", el: "ink" },
    EnemyMelee: { form: "heavy", el: "rock" }, EnemyRusher: { form: "claw", el: "spark" }, EnemyBoss: { form: "heavy", el: "fire" },
    AbyssCaptain: { form: "heavy", el: "water" }, HiddenBoss: { form: "blade", el: "shadow" }, TrainingDummy: { form: "heavy", el: "rock" }
  };
  const styleOf = a => STYLE[a.monsterKey || a.skinId] || STYLE.Default;

  const ENTRY = 0.36, TAUNT_EVERY = 5.5, TAUNT = 0.95;
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  // 판정은 선딜(Windup)이 끝나는 순간 나오므로, 첫 장면부터 뻗은 자세로 시작해 서서히 돌아온다
  const punch = (t, back) => (t < 0.05 ? 0.75 + t * 5 : clamp(1 - (t - 0.05) / back, 0, 1));
  const isSwing = a => a.state === "Attack" || a.state === "Ultimate";
  const busy = a => isSwing(a) || a.state === "Windup";

  function init(a) {
    a.m = { ox: 0, oy: 0, rot: 0, lean: 0, sx: 1, sy: 1, spin: 0, flip: 1 };
    a.move = "jab"; a.swings = 0;
    a.entryT = 0; a.landT = 0; a.landHard = false; a.skidT = 0; a.recT = 0; a.blockT = 0; a.wallT = 0; a.idleT = 0;
    a.airHurt = false; a.hurtHard = false; a.stepT = 0;
    a.was = { peak: 0, vx: 0, swing: false };
  }

  // performAttack이 부른다. 같은 버튼도 상황(콤보 단계, 공중, 대시)에 따라 다른 동작이 된다
  function attack(a, kind) {
    a.swings = 0; a.idleT = 0; a.recT = 0; a.skidT = 0; a.landT = 0; a.entryT = ENTRY;
    if (kind === "ult") a.move = "ult";
    else if (kind === "throw" || kind === "toss") a.move = kind;
    else if (a.y > 14) { a.move = "air"; a.somersault = 0; }
    else if (a.dashTimer > 0 || a.lunge > 0) a.move = "dash";
    else a.move = kind === "heavy" ? "heavy" : ["jab", "cross", "finish"][clamp(a.comboStep, 1, 3) - 1];
    snap(a);
  }
  // 선딜이 끝나 팔을 뻗는 순간
  function release(a) { snap(a); }
  // 여러 번 때리는 스킬은 타격마다 자세를 번갈아 바꾼다
  function swing(a) { a.swings += 1; snap(a); }
  function hurt(a, hard) { a.hurtHard = hard; a.idleT = 0; a.entryT = ENTRY; a.landT = 0; if (a.y > 16 || a.vy > 200) a.airHurt = true; snap(a); }
  function block(a) { a.blockT = 0.16; snap(a); }
  function enter(a) { a.entryT = 0; a.idleT = 0; a.airHurt = false; a.landT = a.recT = a.skidT = a.wallT = a.blockT = 0; }

  const tired = a => a.hp > 0 && a.hp / a.maxHp <= 0.25 && !a.isDummy;
  const taunting = a => a.idleT > TAUNT_EVERY;

  function frame(a) {
    const s = styleOf(a);
    if (a.state === "Windup") return { base: a.move === "air" ? [0, 1] : [1, 1], ext: null };
    if (isSwing(a)) {
      const t = a.stateTime, strike = [2, 1], ready = [1, 1];
      if (a.state === "Ultimate" && a.swings === 0) return { base: ready, ext: EXT.taunt };
      if (a.move === "throw") return { base: t < 0.24 ? strike : ready, ext: null };
      if (a.move === "toss") return { base: t < 0.24 ? strike : ready, ext: t < 0.26 ? EXT.upper : null };
      if (a.move === "finish" && s.form === "fist") return { base: t < 0.18 ? strike : ready, ext: t < 0.20 ? EXT.kick : null };
      if (a.move === "heavy" && s.form !== "heavy") return { base: t < 0.22 ? strike : ready, ext: t < 0.24 ? EXT.upper : null };
      if (a.move === "air") return { base: t < 0.20 ? strike : [0, 1], ext: t < 0.24 ? EXT.air : null };
      if (a.move === "ult") return { base: t < 0.24 ? strike : ready, ext: a.swings % 2 === 0 ? (s.form === "fist" ? EXT.upper : EXT.air) : null };
      return { base: t < (a.move === "jab" ? 0.13 : 0.17) ? strike : ready, ext: null };
    }
    if (a.state === "Hurt") return { base: [3, 1], ext: a.hurtHard && !a.airHurt ? EXT.bent : null };
    if (a.guarding) return { base: [1, 1], ext: EXT.guard };
    if (a.dashTimer > 0 || a.lunge > 0) return { base: a.y > 4 ? [0, 1] : [2, 0], ext: EXT.dash };
    if (a.aiTele > 0) return { base: [1, 1], ext: null };
    if (a.state === "Jump") return { base: [0, 1], ext: null };
    if (a.entryT < ENTRY && s.form !== "heavy") return { base: [0, 1], ext: null };
    if (a.landT > 0) return { base: [1, 1], ext: EXT.crouch };
    if (a.state === "Idle") {
      if (a.recT > 0) return { base: [1, 1], ext: null };
      if (taunting(a)) return { base: [1, 1], ext: EXT.taunt };
      if (tired(a)) return { base: [Math.floor(a.stateTime * 2.2) % 2, 0], ext: null };
    }
    return null; // 기본 대기, 걷기
  }

  function target(a) {
    const p = { ox: 0, oy: 0, rot: 0, lean: 0, sx: 1, sy: 1, spin: 0, flip: 1 };
    const s = styleOf(a), t = a.stateTime, big = s.form === "heavy";
    if (a.state === "Windup") { // 공격 반대쪽으로 몸을 당긴다. 강공격은 더 크게
      const w = clamp(t / 0.05, 0.4, 1) * (a.move === "heavy" || a.move === "finish" ? 1.5 : 1);
      p.ox = -7 * w; p.lean = -0.10 * w; p.sy = 1 - 0.05 * w; p.sx = 1 + 0.03 * w;
    } else if (isSwing(a)) {
      const k = punch(t, 0.19), odd = a.swings % 2 === 1;
      if (a.state === "Ultimate" && a.swings === 0) { p.lean = -0.12; p.sy = 0.90; p.sx = 1.05; p.ox = -10; }
      else if (big) { p.ox = 20 * k; p.lean = 0.16 * k; p.sy = 1 - 0.10 * k; p.sx = 1 + 0.08 * k; }
      else if (a.move === "throw") { p.ox = 20 * k; p.lean = 0.20 * k; p.sy = 1 - 0.06 * k; }
      else if (a.move === "toss") { p.ox = 16 * k; p.rot = 0.34 * k; p.oy = 6 * k; p.sx = 1 + 0.06 * k; }
      else if (a.move === "jab") { p.ox = 9 * k; p.lean = 0.07 * k; }
      else if (a.move === "cross") { p.ox = 19 * k; p.lean = 0.17 * k; p.sy = 1 - 0.05 * k; }
      else if (a.move === "finish") {
        if (s.form === "fist") { p.ox = 24 * k; p.rot = -0.20 * k; p.oy = 8 * k; }
        else { p.ox = 24 * k; p.lean = 0.10 * k; p.flip = t < 0.2 ? Math.cos(t / 0.2 * Math.PI * 2) : 1; } // 한 바퀴 돌며 베기
      } else if (a.move === "heavy") {
        if (s.form === "fist") { p.ox = 14 * k; p.oy = 24 * k; p.rot = -0.15 * k; p.sy = 1 + 0.12 * k; p.sx = 1 - 0.06 * k; }
        else { p.ox = 22 * k; p.rot = 0.22 * k; p.oy = 6 * k; p.sx = 1 + 0.08 * k; }
      } else if (a.move === "air") {
        if (s.form === "fist") { p.rot = 0.42 * k; p.ox = 12 * k; }
        else { p.spin = clamp(t / 0.24, 0, 1) * Math.PI * 2; p.ox = 8 * k; } // 공중 회전 베기
      } else if (a.move === "dash") { p.ox = 24 * k; p.lean = 0.26 * k; p.sy = 1 - 0.13 * k; p.sx = 1 + 0.08 * k; }
      else { p.ox = (odd ? 26 : 15) * k; p.lean = (odd ? 0.20 : -0.04) * k; p.oy = odd ? 0 : 12 * k; p.sx = 1 + 0.08 * k; }
    } else if (a.state === "Hurt") {
      const k = clamp(1 - t / 0.34, 0.25, 1);
      if (a.frozen > 0) p.rot = -0.06;
      else if (a.airHurt && a.y > 4) { p.rot = -clamp(0.35 + t * 2.4, 0, 1.15); p.oy = 8; }
      else if (a.hurtHard) { p.rot = -0.26 * k; p.ox = -13 * k; p.sy = 0.94; }
      else { p.rot = -0.10 * k; p.lean = -0.12 * k; p.ox = -6 * k; }
      if (!(a.frozen > 0) && t < 0.12) p.ox += Math.sin(t * 150) * 4; // 맞은 직후의 떨림
    } else if (a.guarding) {
      const b = a.blockT / 0.16;
      p.lean = -0.07 - 0.10 * b; p.ox = -4 - 11 * b; p.sy = 0.96; p.sx = 1 + 0.03 * b;
    } else if (a.dashTimer > 0 || a.lunge > 0) { p.lean = 0.30; p.sy = 0.90; p.sx = 1.10; p.ox = 6; }
    else if (a.aiTele > 0) { const w = Math.sin(t * 60) * 1.5; p.lean = -0.15; p.ox = -9 + w; p.sy = 0.95; }
    else if (a.state === "Jump") {
      const v = clamp(a.vy / 760, -1, 1);
      p.sy = 1 + Math.abs(v) * 0.07; p.sx = 1 - Math.abs(v) * 0.05;
      p.rot = clamp(a.vx * a.facing / 350, -1, 1) * (v > 0 ? 0.10 : 0.03) + (v < 0 ? 0.05 : 0);
    } else if (a.state === "Walk") {
      const dir = a.vx * a.facing >= 0 ? 1 : -1;
      p.lean = dir > 0 ? 0.10 : -0.08;
      p.oy = Math.abs(Math.sin(t * 14)) * (big ? 3 : 6);
      if (big) p.rot = Math.sin(t * 9) * 0.05;
    } else {
      const br = Math.sin(a.breath);
      p.sy = 1 + br * 0.014; p.sx = 1 - br * 0.008;
      if (tired(a)) { const h = Math.sin(a.breath * 1.7); p.lean = 0.10; p.sy = 0.955 + h * 0.024; } // 숨을 몰아쉰다
      if (taunting(a)) {
        const u = (a.idleT - TAUNT_EVERY) / TAUNT;
        if (s.form === "fist") { p.oy = Math.abs(Math.sin(u * Math.PI * 3)) * 13; p.lean = 0.05; }
        else if (big) { p.sy = 1 + Math.sin(u * Math.PI) * 0.09; p.sx = 1 + Math.sin(u * Math.PI) * 0.07; p.ox = Math.sin(u * 60) * 1.5; }
        else { p.lean = Math.sin(u * Math.PI) * 0.18; p.ox = Math.sin(u * Math.PI) * 9; }
      }
      if (a.recT > 0) p.ox = 5;
    }
    if (a.landT > 0 && !busy(a) && a.state !== "Hurt") { p.sy *= a.landHard ? 0.84 : 0.92; p.sx *= a.landHard ? 1.10 : 1.05; }
    if (a.skidT > 0 && a.state === "Idle") p.lean -= 0.18 * a.skidT / 0.15;
    return p;
  }

  function ease(a, k) {
    const p = target(a), m = a.m;
    for (const key of ["ox", "oy", "rot", "lean", "sx", "sy"]) m[key] += (p[key] - m[key]) * k;
    m.spin = p.spin; m.flip = p.flip; // 회전은 끊김 없이 그대로 쓴다
  }
  const snap = a => ease(a, 1);

  // 매 60Hz 단계마다 한 명씩. fire(이름, a)로 이펙트와 소리가 필요한 순간을 알린다
  function step(a, dt, active, fire) {
    const swinging = busy(a), ground = a.y <= 4, w = a.was;
    const dec = k => { a[k] = Math.max(0, a[k] - dt); };
    dec("landT"); dec("skidT"); dec("recT"); dec("blockT"); dec("wallT");

    if (active && a.entryT < ENTRY) {
      if (a.entryT === 0) fire("enter", a);
      a.entryT += dt;
      if (a.entryT >= ENTRY) { a.landT = 0.14; a.landHard = styleOf(a).form === "heavy"; fire("arrive", a); }
    }
    w.peak = Math.max(w.peak, a.y);
    if (a.y <= 0 && w.peak > 24) {
      const fell = a.airHurt;
      a.landHard = fell || w.peak > 170; a.landT = fell ? 0.24 : 0.11; a.airHurt = false;
      fire(fell ? "getup" : "land", a);
    }
    if (a.y <= 0) w.peak = 0;
    if (a.stun <= 0 && ground) a.airHurt = false;
    if (w.swing && !swinging && a.stun <= 0) a.recT = 0.10;
    if (ground && a.state === "Idle" && Math.abs(w.vx) > 300 && Math.abs(a.vx) < 60 && a.stun <= 0) { a.skidT = 0.15; fire("skid", a); }
    if (a.state === "Walk" && ground) {
      a.stepT += dt * Math.abs(a.vx);
      if (a.stepT > 78) { a.stepT = 0; fire("step", a); }
    }
    const calm = active && a.state === "Idle" && !a.guarding && a.aiTele <= 0 && !a.isDummy && !a.hidden;
    const before = a.idleT;
    a.idleT = calm ? a.idleT + dt : 0;
    if (before <= TAUNT_EVERY && a.idleT > TAUNT_EVERY) fire("taunt", a);
    if (a.idleT > TAUNT_EVERY + TAUNT) a.idleT = 0;

    w.vx = a.vx; w.swing = swinging;
    ease(a, swinging || a.state === "Hurt" ? 0.55 : 0.30);
  }

  // 등장: 주먹과 거구는 위에서 뛰어내리고, 칼과 손톱은 뒤에서 미끄러져 들어온다
  function entryOffset(a) {
    if (a.entryT >= ENTRY || a.isDummy) return { x: 0, y: 0 };
    const u = a.entryT / ENTRY, form = styleOf(a).form;
    return form === "fist" || form === "heavy" ? { x: 0, y: 330 * (1 - u * u) } : { x: -a.facing * 260 * (1 - u) * (1 - u), y: 0 };
  }

  // 몸의 변형을 캔버스에 적용한다. 원점은 그림 가운데, foot은 가운데에서 발까지의 거리
  function apply(ctx, a, foot) {
    const m = a.m, f = a.facing;
    ctx.translate(f * m.ox, -m.oy + foot);
    ctx.rotate(f * m.rot);
    ctx.transform(1, 0, -m.lean * f, 1, 0, 0);
    ctx.scale(m.sx * a.squashX, m.sy * a.squashY);
    ctx.translate(0, -foot);
    if (m.spin) ctx.rotate(m.spin * f);
    else if (a.somersault > 0) ctx.rotate(a.somersault * Math.PI * 2 * a.somersaultDir);
    const w = Math.abs(m.flip) < 0.18 ? 0.18 * (m.flip < 0 ? -1 : 1) : m.flip;
    ctx.scale(f * w, 1);
  }

  return { EXT, STYLE, styleOf, init, attack, release, swing, hurt, block, enter, frame, step, entryOffset, apply, tired };
})();
