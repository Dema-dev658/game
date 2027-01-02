// 2D ARCADE FIGHT — 전투 이펙트 (연출 전용)
// 좌표는 engine.js와 같다: x는 스테이지 위치, y는 바닥에서 위로 잰 높이. 판정에는 관여하지 않는다.
window.FX = (() => {
  const MAX = 260;
  let list = [], cut = null, ko = 0;
  const rnd = (a, b) => a + Math.random() * (b - a);
  const pick = arr => arr[Math.floor(Math.random() * arr.length)];

  // 속성별 색과 조각 모양. kind: dot 네모, streak 날아가는 선, shard 얼음/바위 조각, zap 번개, puff 연기, flame 불꽃
  // solid: 어둡거나 단단한 조각이라 빛처럼 더하지 않고(가산 합성) 그대로 덮어 그린다
  const EL = {
    spark:  { cols: ["#FFFFFF", "#FFE9A0", "#F4EFE6"], kind: "streak", g: 300 },
    ink:    { cols: ["#15121C", "#2E2A3A", "#D4DCF0"], kind: "blot", g: 700, solid: true },
    neon:   { cols: ["#FF56B4", "#5CF2FF", "#FFFFFF"], kind: "streak", g: 0 },
    shadow: { cols: ["#B67CFF", "#5A2C94", "#E6CCFF"], kind: "flame", g: -160 },
    ice:    { cols: ["#DFF8FF", "#78E4FF", "#FFFFFF"], kind: "shard", g: 800, solid: true },
    fire:   { cols: ["#FF5844", "#FF9A3C", "#FFE08A"], kind: "flame", g: -260 },
    bolt:   { cols: ["#FFE05C", "#FFFFFF", "#FFF3B0"], kind: "zap", g: 0 },
    water:  { cols: ["#35D6C4", "#BFF6EE", "#FFFFFF"], kind: "blot", g: 760, solid: true },
    steam:  { cols: ["#FF9240", "#FFD9A0", "#C9CDD6"], kind: "streak", g: 420 },
    gold:   { cols: ["#F5C463", "#FFF0B8", "#FFFFFF"], kind: "star", g: 380 },
    rock:   { cols: ["#8A8478", "#5E594F", "#C9C2B2"], kind: "shard", g: 950, solid: true }
  };

  function add(o) { o.max = o.life; list.push(o); if (list.length > MAX) list.splice(0, list.length - MAX); }

  function burst(x, y, el, n, spd, dir = 0) {
    const e = EL[el] || EL.spark;
    for (let i = 0; i < n; i++) {
      const ang = dir ? rnd(-0.75, 0.75) : rnd(0, Math.PI * 2), v = spd * rnd(0.35, 1);
      add({ t: e.kind, solid: e.solid, x, y, vx: Math.cos(ang) * v * (dir || 1), vy: Math.sin(ang) * v + 60, g: e.g, c: pick(e.cols), s: rnd(5, 12), r: rnd(0, 6.28), vr: rnd(-12, 12), life: rnd(0.22, 0.48) });
    }
  }
  function dust(x, y, dir, n, size = 10) {
    for (let i = 0; i < n; i++) {
      const d = dir || (i % 2 ? 1 : -1);
      add({ t: "puff", x: x + d * rnd(0, 18), y: y + rnd(2, 10), vx: d * rnd(50, 190), vy: rnd(10, 60), g: 0, c: "#E4DCCB", s: size * rnd(0.7, 1.3), r: 0, vr: 0, life: rnd(0.22, 0.42) });
    }
  }
  const wave = (x, w, c = "#F4EFE6", life = 0.26) => add({ t: "wave", x, y: 3, w, c, life, back: true });
  const crack = (x, w, c = "#120D18") => add({ t: "crack", x, y: 0, w, c, seed: rnd(0, 99), life: 0.9, back: true });

  function hit(x, y, dir, el, o) {
    const e = EL[el] || EL.spark, big = o.crit || o.kind !== "light";
    burst(x, y, el, big ? 14 : 7, big ? 520 : 330, dir);
    add({ t: "flash", x, y, c: COMBAT.COLORS[o.counter ? "counter" : (o.crit ? "crit" : "hit")], s: big || o.counter ? 62 : 36, life: 0.11 });
    if (o.kind === "heavy") add({ t: "cone", x, y, dir, c: e.cols[1], s: 120, life: 0.15 });
    if (o.crit) add({ t: "cut", x, y, r: rnd(-0.5, 0.5), c: COMBAT.COLORS.crit, s: 330, life: 0.20 });
    if (o.counter) {
      add({ t: "cut", x, y, r: 0.5, c: COMBAT.COLORS.counter, s: 300, life: 0.24 }); add({ t: "cut", x, y, r: -0.5, c: COMBAT.COLORS.counter, s: 300, life: 0.24 });
    }
  }
  function guard(x, y, dir) { add({ t: "hex", x, y, dir, c: COMBAT.COLORS.guard, s: 34, life: 0.24 }); burst(x, y, "ice", 4, 240, -dir); }
  function shatter(x, y) {
    for (let i = 0; i < 16; i++) add({ t: "shard", x: x + rnd(-12, 12), y: y + rnd(-50, 50), vx: rnd(-340, 340), vy: rnd(40, 420), g: 900, c: pick(["#A8F4FF", "#FFFFFF", "#EEB25C"]), s: rnd(8, 17), r: rnd(0, 6), vr: rnd(-14, 14), life: rnd(0.35, 0.6) });
  }
  function parry(x, y) {
    add({ t: "cut", x, y, r: 0.78, c: "#A8F4FF", s: 230, life: 0.22 }); add({ t: "cut", x, y, r: -0.78, c: "#A8F4FF", s: 230, life: 0.22 });
  }
  function dash(a) {
    for (let i = 0; i < 6; i++) add({ t: "line", x: a.x - a.facing * rnd(10, 60), y: a.y + rnd(18, 128), vx: -a.facing * 60, vy: 0, g: 0, dir: a.facing, c: i % 2 ? "#FFFFFF" : "#E4F0DC", s: rnd(44, 105), life: rnd(0.14, 0.24) });
    if (a.y <= 4) dust(a.x, 0, -a.facing, 6);
  }
  function wall(a, el) {
    const side = a.x > 0 ? 1 : -1, x = a.x + side * 34;
    add({ t: "impact", x, y: a.y + 74, dir: side, c: "#FFFFFF", s: 92, seed: rnd(0, 99), life: 0.34 });
    burst(x, a.y + 74, "rock", 14, 420, -side);
  }
  function smash(x, el) { crack(x, 120); wave(x, 150); dust(x, 0, 0, 10, 14); burst(x, 8, el, 8, 360); }
  // 필살기: 기가 몸으로 모이고, 화면 뒤로 얼굴 컷인이 지나간다
  function ult(a, el, img, frame, name, color) {
    const e = EL[el] || EL.spark;
    for (let i = 0; i < 22; i++) {
      const ang = rnd(0, 6.28), d = rnd(90, 190);
      add({ t: "gather", a, dx: Math.cos(ang) * d, dy: Math.sin(ang) * d, x: 0, y: 0, c: pick(e.cols), s: rnd(5, 10), life: rnd(0.18, 0.36) });
    }
    add({ t: "aura", a, x: a.x, y: 0, c: e.cols[1], s: 84, life: 0.55, back: true });
    wave(a.x, 230, color, 0.40); crack(a.x, 100);
    cut = { img, frame, color, dir: a.facing, side: a.team === "A" ? -1 : 1, name, life: 0.80, max: 0.80 };
  }
  function finish(x, y, el) {
    ko = 0.13;
    burst(x, y, el, 30, 760);
    for (let i = 0; i < 3; i++) add({ t: "cut", x, y, r: rnd(-1.4, 1.4), c: "#FFFFFF", s: rnd(420, 620), life: 0.26 + i * 0.05 });
    wave(x, 300, "#FFD978", 0.5);
  }
  const sweat = a => add({ t: "drop", x: a.x + a.facing * rnd(4, 20), y: a.y + rnd(112, 128), vx: -a.facing * rnd(20, 60), vy: rnd(60, 120), g: 700, c: "#BFEFFF", s: 5, r: 0, vr: 0, life: 0.4 });
  const taunt = a => add({ t: "shout", x: a.x + a.facing * 30, y: a.y + 146, dir: a.facing, c: "#FFD978", s: 24, life: 0.6 });

  function step(dt, slowDt) {
    if (ko > 0) ko = Math.max(0, ko - dt);
    if (cut) { cut.life -= dt; if (cut.life <= 0) cut = null; }
    for (const p of list) {
      p.life -= slowDt;
      if (p.vx !== undefined) { p.x += p.vx * slowDt; p.y += p.vy * slowDt; p.vy -= p.g * slowDt; p.r += (p.vr || 0) * slowDt; if (p.y < 2 && p.g > 0) { p.y = 2; p.vy *= -0.3; p.vx *= 0.6; } }
    }
    list = list.filter(p => p.life > 0);
  }
  function clear() { list = []; cut = null; ko = 0; }

  function crescent(ctx, r, from, to, thick) {
    ctx.beginPath();
    ctx.arc(0, 0, r, from, to);
    ctx.arc(-thick, 0, r * 0.93, to, from, true);
    ctx.closePath(); ctx.fill();
  }
  // 칼: 휩쓸고 지나가는 초승달 / 손톱: 세 줄 / 주먹: 앞으로 뻗는 충격 고리
  function slash(ctx, sl, k) {
    const u = 1 - k, e = EL[sl.el] || EL.spark;
    if (sl.form === "claw") {
      for (let i = -1; i <= 1; i++) {
        ctx.save(); ctx.translate(i * 13, i * 15);
        ctx.fillStyle = sl.color; crescent(ctx, sl.r, -1.35, -1.35 + 2.7 * Math.min(1, u * 3 + 0.4), 13 * k + 3);
        ctx.fillStyle = "#FFFFFF"; crescent(ctx, sl.r * 0.97, -1.1, -1.1 + 2.1 * Math.min(1, u * 3 + 0.4), 5 * k + 1);
        ctx.restore();
      }
    } else if (sl.form === "fist" && !sl.cross) {
      ctx.lineCap = "butt";
      for (let i = 0; i < 2; i++) {
        ctx.strokeStyle = i ? "#FFFFFF" : sl.color; ctx.lineWidth = (i ? 2 : 5) * k + 1;
        ctx.beginPath(); ctx.ellipse(u * 46 - i * 14, 0, sl.r * (0.22 + u * 0.12), sl.r * (0.40 + u * 0.35), 0, 0, 6.29); ctx.stroke();
      }
      ctx.fillStyle = e.cols[1];
      for (let i = -2; i <= 2; i++) ctx.fillRect(-sl.r * 0.9 + u * 40, i * 13 - 2, sl.r * (0.9 - Math.abs(i) * 0.2) * k, 4);
    } else {
      const sweep = Math.min(1, u * 2.6 + 0.45);
      ctx.save(); if (sl.up) ctx.scale(1, -1);
      ctx.fillStyle = sl.color; crescent(ctx, sl.r * 1.12, -1.5, -1.5 + 3 * sweep, 30 * k + 4);
      ctx.fillStyle = e.cols[2]; crescent(ctx, sl.r * 1.06, -1.3, -1.3 + 2.5 * sweep, 15 * k + 2);
      ctx.fillStyle = "#FFFFFF"; crescent(ctx, sl.r * 1.02, -1.0, -1.0 + 2 * sweep, 7 * k + 1);
      ctx.restore();
    }
  }

  const poly = (ctx, pts) => { ctx.beginPath(); pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.closePath(); ctx.fill(); };
  const DRAW = {
    streak(c, p) { const l = Math.hypot(p.vx, p.vy) || 1; c.rotate(Math.atan2(-p.vy, p.vx)); c.fillRect(-p.s * 2.2, -2, p.s * 2.2 * Math.min(1, l / 200), 4); },
    blot(c, p, k) { const s = p.s * (0.6 + k * 0.7); c.fillRect(-s / 2, -s / 2, s, s); c.fillRect(-s * 0.9, -s * 0.2, s * 0.4, s * 0.4); },
    flame(c, p, k) { const s = p.s * 1.5 * k; c.fillRect(-s / 2, -s, s, s * 1.5); c.fillRect(-s / 4, -s * 1.6, s / 2, s * 0.7); },
    shard(c, p) { c.rotate(p.r); poly(c, [[-p.s * 0.35, p.s * 0.5], [p.s * 0.1, -p.s], [p.s * 0.45, p.s * 0.4]]); },
    zap(c, p) { c.rotate(p.r); c.strokeStyle = p.c; c.lineWidth = 3; c.beginPath(); c.moveTo(-p.s * 1.6, 0); c.lineTo(-p.s * 0.4, -p.s * 0.7); c.lineTo(p.s * 0.3, p.s * 0.6); c.lineTo(p.s * 1.6, 0); c.stroke(); },
    star(c, p, k) { const s = p.s * 1.3 * k; c.fillRect(-s, -1.5, s * 2, 3); c.fillRect(-1.5, -s, 3, s * 2); c.fillRect(-s * 0.3, -s * 0.3, s * 0.6, s * 0.6); },
    puff(c, p, k) { const s = p.s * (1.7 - k * 0.8); c.globalAlpha = k * 0.55; c.fillRect(-s / 2, -s / 2, s, s); c.fillRect(-s * 0.8, -s * 0.2, s * 1.6, s * 0.5); },
    drop(c, p) { c.fillRect(-2, -4, 4, 8); },
    line(c, p, k) { c.globalAlpha = k * 0.8; c.fillRect(p.dir > 0 ? -p.s : 0, -1.5, p.s, 3); },
    flash(c, p, k) { const s = p.s * (1.3 - k * 0.3); c.fillStyle = "#FFFFFF"; poly(c, [[0, -s], [s * 0.24, -s * 0.24], [s, 0], [s * 0.24, s * 0.24], [0, s], [-s * 0.24, s * 0.24], [-s, 0], [-s * 0.24, -s * 0.24]]); },
    cone(c, p, k) { c.scale(p.dir, 1); const u = 1 - k; for (let i = -3; i <= 3; i++) { c.save(); c.rotate(i * 0.17); c.fillRect(24 + u * p.s, -2.5 * k - 0.5, p.s * k * (1 - Math.abs(i) * 0.12), 5 * k + 1); c.restore(); } },
    cut(c, p, k) { c.rotate(p.r); const h = 9 * k; c.fillStyle = p.c; poly(c, [[-p.s, 0], [0, -h], [p.s, 0], [0, h]]); c.fillStyle = "#FFFFFF"; poly(c, [[-p.s * 0.8, 0], [0, -h * 0.45], [p.s * 0.8, 0], [0, h * 0.45]]); },
    hex(c, p, k) {
      c.strokeStyle = p.c; c.lineWidth = 3;
      for (const [x, y] of [[0, 0], [0, -46], [0, 46], [-36 * p.dir, -23], [-36 * p.dir, 23]]) {
        c.beginPath(); for (let i = 0; i <= 6; i++) c.lineTo(x + Math.cos(i * 1.0472) * p.s * 0.8, y + Math.sin(i * 1.0472) * p.s * 0.8);
        c.globalAlpha = k * 0.28; c.fill(); c.globalAlpha = k; c.stroke();
      }
    },
    wave(c, p, k) { const u = 1 - k; c.strokeStyle = p.c; c.globalAlpha = k * 0.9; c.lineWidth = 6 * k + 1; c.beginPath(); c.ellipse(0, 0, 14 + p.w * u, 4 + p.w * u * 0.13, 0, 0, 6.29); c.stroke(); },
    crack(c, p, k) {
      c.strokeStyle = p.c; c.globalAlpha = Math.min(1, k * 1.6) * 0.75; c.lineWidth = 3;
      for (let i = 0; i < 6; i++) { const d = i % 2 ? 1 : -1, l = p.w * (0.45 + ((p.seed * (i + 3)) % 1) * 0.55), y = (i - 2.5) * 5; c.beginPath(); c.moveTo(0, 2); c.lineTo(d * l * 0.4, y * 0.8 + 6); c.lineTo(d * l * 0.62, y * 0.3 + 4); c.lineTo(d * l, y + 8); c.stroke(); }
    },
    impact(c, p, k) { c.strokeStyle = p.c; c.lineWidth = 4 * k + 1; for (let i = 0; i < 9; i++) { const g = Math.PI / 2 + (i / 8) * Math.PI, r = p.s * (0.6 + ((p.seed * (i + 2)) % 1) * 0.5) * (1.2 - k * 0.5); c.beginPath(); c.moveTo(Math.cos(g) * 12 * p.dir, Math.sin(g) * 14); c.lineTo(Math.cos(g + 0.12) * r * 0.5 * p.dir, Math.sin(g + 0.12) * r * 0.7); c.lineTo(Math.cos(g) * r * 0.7 * p.dir, Math.sin(g) * r); c.stroke(); } },
    gather(c, p, k) { c.translate(p.dx * k, p.dy * k); const s = p.s * (0.5 + k * 0.5); c.globalAlpha = 1 - k * 0.5; c.fillRect(-s / 2, -s / 2, s, s); },
    aura(c, p, k) { for (let i = 0; i < 9; i++) { const x = (i - 4) * p.s * 0.22, h = (150 + Math.sin(i * 2.1 + p.life * 38) * 70) * Math.min(1, k * 1.8) * (1 - Math.abs(i - 4) * 0.12); c.globalAlpha = 0.42 * k; c.fillRect(x - 8, -h, 16, h); c.globalAlpha = 0.6 * k; c.fillRect(x - 3, -h * 0.7, 6, h * 0.7); } },
    shout(c, p, k) { c.strokeStyle = p.c; c.lineWidth = 3; for (let i = -1; i <= 1; i++) { const g = -0.8 + i * 0.5; c.beginPath(); c.moveTo(Math.cos(g) * 8 * p.dir, Math.sin(g) * 8); c.lineTo(Math.cos(g) * p.s * p.dir, Math.sin(g) * p.s); c.stroke(); } }
  };

  // 먼지, 금, 땀처럼 빛나지 않는 것
  const DULL = new Set(["puff", "crack", "drop", "shard", "wave", "line"]);
  // solid, glow는 pixel-layer.js의 두 레이어
  function draw(solid, glow, camX, back) {
    for (const p of list) {
      if (!!p.back !== back) continue;
      const k = Math.max(0, p.life / p.max), ctx = p.solid || DULL.has(p.t) ? solid : glow;
      ctx.save();
      if (p.a) ctx.translate(p.a.x - camX, -p.a.y - (p.t === "gather" ? 74 : 0)); else ctx.translate(p.x - camX, -p.y);
      ctx.globalAlpha = Math.min(1, k * 1.6); ctx.fillStyle = p.c;
      DRAW[p.t](ctx, p, k);
      ctx.restore();
    }
  }

  // 필살기 컷인: 파이터 뒤쪽에 비스듬한 띠와 큰 얼굴 (화면 좌표)
  function drawCut(ctx, W, H) {
    if (!cut || !cut.img || !cut.img.complete || !cut.img.naturalWidth) return;
    const u = 1 - cut.life / cut.max, open = Math.min(1, u * 7) * Math.min(1, (1 - u) * 5);
    const h = H * 0.30 * open, y = H * 0.40, s = -cut.side;
    ctx.save();
    ctx.translate(W / 2, y); ctx.rotate(-0.07 * s);
    ctx.globalAlpha = 0.92;
    ctx.fillStyle = "#120D18"; ctx.fillRect(-W, -h / 2 - 7, W * 2, h + 14);
    ctx.fillStyle = cut.color; ctx.fillRect(-W, -h / 2 - 3, W * 2, 5); ctx.fillRect(-W, h / 2 - 2, W * 2, 5);
    ctx.beginPath(); ctx.rect(-W, -h / 2, W * 2, h); ctx.clip();
    ctx.globalAlpha = 0.30;
    for (let i = 0; i < 16; i++) { const w = 120 + (i * 53) % 190, x = ((i * 271 + u * 2600) % (W * 1.4 + 300)) - W * 0.7 - 150; ctx.fillRect(x * s - w / 2, -H * 0.15 + (i * 37) % Math.max(1, H * 0.3), w, 4); }
    ctx.globalAlpha = 1;
    const size = H * 0.86, x = cut.side * (W * 0.24 - u * 46) - cut.side * Math.max(0, 1 - u * 7) * -W * 0.5;
    ctx.translate(x, 0); ctx.scale(cut.dir, 1);
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(cut.img, cut.frame[0] * 256, cut.frame[1] * 256, 256, 256, -size / 2, -size * 0.20, size, size);
    ctx.restore();
  }

  // 한 가지 색으로 칠한 그림 (피격 섬광, 잔상, K.O. 실루엣). 만든 그림은 다시 쓴다
  const tints = new Map();
  function tint(spr, color) {
    if (!spr.img || !spr.img.complete || !spr.img.naturalWidth) return null;
    const key = `${spr.img.src}|${spr.sx}|${spr.sy}|${color}`;
    let cv = tints.get(key);
    if (cv) return cv;
    cv = document.createElement("canvas"); cv.width = cv.height = spr.sw;
    const c = cv.getContext("2d");
    c.drawImage(spr.img, spr.sx, spr.sy, spr.sw, spr.sh, 0, 0, spr.sw, spr.sw);
    c.globalCompositeOperation = "source-atop"; c.fillStyle = color; c.fillRect(0, 0, spr.sw, spr.sw);
    if (tints.size >= 120) tints.delete(tints.keys().next().value);
    tints.set(key, cv);
    return cv;
  }

  return { EL, burst, dust, wave, crack, hit, guard, shatter, parry, dash, wall, smash, ult, finish, sweat, taunt, step, clear, slash, draw, drawCut, tint, koFlash: () => ko, count: () => list.length };
})();
