// 2D ARCADE FIGHT — 전투 이펙트 (연출 전용)
// 좌표는 engine.js와 같다: x는 스테이지 위치, y는 바닥에서 위로 잰 높이. 판정에는 관여하지 않는다.
window.FX = (() => {
  const MAX = VISUAL.maxParticles;
  let list = [], cut = null, ko = 0, dim = 0;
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

  // 파편: dir 쪽으로 튀어 나가 느려지면서 떨어진다. 식을수록 colors의 뒤쪽 색이 된다
  function chips(x, y, dir, n, colors, el, spread = 0.95) {
    const c = VISUAL.hit.chip, e = EL[el];
    for (let i = 0; i < n; i++) {
      const back = dir && i % 4 === 3, ang = dir ? rnd(-spread, spread) : rnd(0, Math.PI * 2), v = rnd(...c.speed) * (back ? 0.5 : 1);
      add({ t: "chip", x, y, vx: Math.cos(ang) * v * (dir || 1) * (back ? -1 : 1), vy: Math.sin(ang) * v + 90, g: c.gravity, drag: c.drag, c: e && Math.random() < c.element ? pick(e.cols) : "", cols: colors, s: rnd(...c.size), life: rnd(...c.life) });
    }
  }
  function spark(x, y, dir, o) { add({ t: "spark", x, y, dir, s: o.size, r: rnd(-0.3, 0.3), life: o.life }); }
  const HIT = VISUAL.hit, GUARD = VISUAL.guard, COUNTER = VISUAL.counter;
  function hit(x, y, dir, el, o) {
    const v = o.crit ? HIT.crit : (o.kind === "light" ? HIT.light : HIT.heavy);
    spark(x, y, dir, v);
    add({ t: "ring", x, y, c: HIT.colors[2], s: v.size, life: v.life });
    if (o.counter) {
      dim = COUNTER.dim;
      add({ t: "blast", x, y, c: COUNTER.colors[0], s: 74, life: COUNTER.flash / 60, real: true });
      for (const wait of [0, COUNTER.echo]) add({ t: "shock", x, y, wait, life: COUNTER.life });
      chips(x, y, dir, 14, COUNTER.colors, el, 1.3);
    } else chips(x, y, dir, v.chips, HIT.colors, el);
    if (o.crit) add({ t: "cut", x, y, r: rnd(-0.5, 0.5), c: COMBAT.COLORS.crit, s: 250, life: 0.16 });
  }
  // dir: 막은 쪽이 보는 방향
  function guard(x, y, dir) {
    for (const wait of [0, GUARD.echo]) add({ t: "arc", x: x - dir * 26, y, dir, wait, life: GUARD.life });
    chips(x, y, -dir, GUARD.chips, GUARD.colors, "", 1.3);
  }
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
    spark(x, y, 1, HIT.ko); chips(x, y, 0, HIT.ko.chips, HIT.colors, el);
    for (let i = 0; i < 3; i++) add({ t: "cut", x, y, r: rnd(-1.4, 1.4), c: "#FFFFFF", s: rnd(420, 620), life: 0.26 + i * 0.05 });
    wave(x, 300, "#FFD978", 0.5);
  }
  const sweat = a => add({ t: "drop", x: a.x + a.facing * rnd(4, 20), y: a.y + rnd(112, 128), vx: -a.facing * rnd(20, 60), vy: rnd(60, 120), g: 700, c: "#BFEFFF", s: 5, r: 0, vr: 0, life: 0.4 });
  const taunt = a => add({ t: "shout", x: a.x + a.facing * 30, y: a.y + 146, dir: a.facing, c: "#FFD978", s: 24, life: 0.6 });

  function step(dt, slowDt) {
    if (ko > 0) ko = Math.max(0, ko - dt);
    if (dim > 0) dim = Math.max(0, dim - dt);
    if (cut) { cut.life -= dt; if (cut.life <= 0) cut = null; }
    for (const p of list) {
      if (p.wait > 0) { p.wait -= slowDt; continue; } // 조금 늦게 시작하는 두 번째 물결
      p.life -= p.real ? dt : slowDt;
      if (p.drag) { const d = Math.exp(-p.drag * slowDt); p.vx *= d; p.vy *= d; }
      if (p.vx !== undefined) { p.x += p.vx * slowDt; p.y += p.vy * slowDt; p.vy -= p.g * slowDt; p.r += (p.vr || 0) * slowDt; if (p.y < 2 && p.g > 0) { p.y = 2; p.vy *= -0.3; p.vx *= 0.6; } }
    }
    list = list.filter(p => p.life > 0);
  }
  function clear() { list = []; cut = null; ko = 0; dim = 0; }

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
        ctx.globalAlpha = 0.45 * k; ctx.strokeStyle = i ? "#FFFFFF" : sl.color; ctx.lineWidth = (i ? 2 : 4) * k + 1;
        ctx.beginPath(); ctx.ellipse(u * 46 - i * 14, 0, sl.r * (0.22 + u * 0.12), sl.r * (0.40 + u * 0.35), 0, 0, 6.29); ctx.stroke();
      }
      ctx.globalAlpha = 0.7 * k; ctx.fillStyle = e.cols[1];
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
    cut(c, p, k) { c.rotate(p.r); const h = 9 * k; c.fillStyle = p.c; poly(c, [[-p.s, 0], [0, -h], [p.s, 0], [0, h]]); c.fillStyle = "#FFFFFF"; poly(c, [[-p.s * 0.8, 0], [0, -h * 0.45], [p.s * 0.8, 0], [0, h * 0.45]]); },
    ring(c, p, k) { c.globalAlpha = 0.75 * k; c.strokeStyle = p.c; c.lineWidth = 4 * k + 1; c.beginPath(); c.arc(0, 0, p.s * (0.7 + 0.8 * (1 - k)), 0, 6.29); c.stroke(); },
    blast(c, p) { c.globalAlpha = 0.8; star(c, 8, p.s * 1.25, 0.3, 0.2); c.globalAlpha = 0.6; c.beginPath(); c.arc(0, 0, p.s * 0.5, 0, 6.29); c.fill(); },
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

  const star = (c, n, r, inner, rot) => { const pts = []; for (let i = 0; i < n * 2; i++) { const g = rot + i * Math.PI / n, l = i % 2 ? r * inner : r * (i % 4 ? 0.72 : 1); pts.push([Math.cos(g) * l, Math.sin(g) * l]); } poly(c, pts); };
  const disc = (c, r, color, alpha) => { c.globalAlpha = alpha; c.fillStyle = color; c.beginPath(); c.arc(0, 0, r, 0, 6.29); c.fill(); };
  const mix = (a, b, k) => a + (b - a) * k, out = u => 1 - (1 - u) * (1 - u);

  // 색 층이 있는 이펙트. 색은 solid(s)에 또렷하게 그리고, 빛만 glow(g)로 더해 밝은 배경에서도 하얗게 뭉치지 않는다
  const LAYERED = {
    spark(s, g, p, k) {
      const u = 1 - k, grow = u < 0.25 ? 0.6 + u * 1.6 : 1, [white, yellow, orange, red] = HIT.colors;
      for (const c of [s, g]) { c.scale(p.dir, 1); c.globalAlpha = 1; }
      disc(g, p.s * 1.05 * grow, orange, 0.28 * k);
      s.scale(1.18, 1); // 때린 방향으로 조금 길다
      // 바깥 층은 커지고 안쪽 층은 먼저 사라진다
      for (const [color, size, n, end] of [[red, 1, 8, 1], [orange, 0.8, 8, 0.85], [yellow, 0.6, 8, 0.7], [white, 0.38, 6, 0.55]]) {
        const left = Math.min(1, Math.max(0, (end - u) / 0.3));
        if (left > 0) { s.fillStyle = color; star(s, n, p.s * size * grow * (0.35 + 0.65 * left), 0.42, p.r); }
      }
      disc(g, p.s * 0.3, white, 0.7 * k);
    },
    chip(s, g, p, k) {
      const cols = p.cols, hot = p.c && k > 0.35 ? p.c : cols[Math.min(cols.length - 1, Math.floor((1 - k) * cols.length))], z = p.s * (0.4 + 0.6 * k);
      s.globalAlpha = 1; s.fillStyle = cols[cols.length - 1];
      s.fillRect(-p.vx * 0.022 - z * 0.3, p.vy * 0.022 - z * 0.3, z * 0.6, z * 0.6); // 뒤에 남는 꼬리
      s.fillStyle = hot; s.fillRect(-z / 2, -z / 2, z, z);
    },
    shock(s, g, p, k) {
      const r = mix(...COUNTER.radius, out(1 - k)), w = COUNTER.width * k + 2;
      s.globalAlpha = Math.min(1, k * 2); g.globalAlpha = 0.5 * k;
      for (const [c, color, width] of [[g, COUNTER.colors[2], w * 1.9], [s, COUNTER.colors[2], w], [s, COUNTER.colors[1], w * 0.42]]) {
        c.strokeStyle = color; c.lineWidth = width; c.beginPath(); c.arc(0, 0, r, 0, 6.29); c.stroke();
      }
    },
    arc(s, g, p, k) {
      const r = mix(...GUARD.radius, out(1 - k)), w = 13 * k + 2, a = 1.25;
      for (const c of [s, g]) c.scale(p.dir, 1);
      s.globalAlpha = Math.min(1, k * 2); g.globalAlpha = 0.45 * k;
      for (const [c, color, width, shift] of [[g, GUARD.colors[2], w * 2, 0], [s, GUARD.colors[2], w, 0], [s, GUARD.colors[1], w * 0.55, -1], [s, GUARD.colors[0], w * 0.2, -2]]) {
        c.strokeStyle = color; c.lineWidth = width; c.beginPath(); c.ellipse(0, 0, r * 0.8 + shift, r * 1.15 + shift, 0, -a, a); c.stroke();
      }
    }
  };
  // 빔 하나. 시간(초)만으로 모양이 정해져 따로 남는 조각이 없다. 원점은 발사 지점이고 +x가 진행 방향
  const frac = v => v - Math.floor(v), seed = (i, k) => frac(Math.sin(i * 12.9898 + k * 78.233) * 43758.5453);
  function beam(s, g, bm) {
    const B = VISUAL.beam, t = bm.max - bm.life, u = t / bm.max, L = bm.len, STEP = 6;
    const lum = [1, 3, 5].map(i => parseInt(bm.color.slice(i, i + 2), 16)), pale = Math.min(...lum) > 200;
    const aura = pale ? B.blue.aura : B.orange, band = pale ? B.blue.band : bm.color;
    const env = Math.min(1, 0.45 + u * 5) * Math.min(1, (1 - u) * 3.2), pulse = env * (1 + B.pulse * Math.sin(t * B.hz * Math.PI * 2));
    s.globalAlpha = g.globalAlpha = 1;
    for (let x = 0, i = 0; x < L; x += STEP, i++) {
      const w = Math.min(STEP, L - x), tip = Math.max(0, (x - (L - 34)) / 34), round = Math.sqrt(Math.max(0.04, 1 - tip * tip));
      const n = seed(Math.floor(i - t * 90), 1), flow = frac((x - t * 1100) / 62), h = pulse * round;
      const ha = B.aura * h * (0.82 + 0.3 * n), hb = B.band * h * (0.94 + 0.12 * n), hc = B.core * h;
      g.globalAlpha = 0.55; g.fillStyle = aura; g.fillRect(x, -ha / 2, w, ha);
      s.globalAlpha = 0.55; s.fillStyle = aura; s.fillRect(x, -(ha + hb) / 4, w, (ha + hb) / 2);
      s.globalAlpha = 1; s.fillStyle = band; s.fillRect(x, -hb / 2, w, hb);
      if (flow < 0.34) { s.globalAlpha = 0.6; s.fillStyle = aura; s.fillRect(x, -hb * 0.42, w, hb * 0.16); s.fillRect(x, hb * 0.26, w, hb * 0.16); s.globalAlpha = 1; }
      s.fillStyle = "#FFFFFF"; s.fillRect(x, -hc / 2, w, hc);
    }
    // 진행 방향으로 달리는 에너지 선: 길이, 밝기, 속도가 모두 다르다
    for (let i = 0; i < B.streams; i++) {
      const len = 16 + seed(i, 2) * 48, x = frac(seed(i, 3) + t * (2.6 + seed(i, 4) * 3.4)) * L, y = (seed(i, 5) - 0.5) * B.aura * 0.95 * pulse;
      s.globalAlpha = 0.45 + 0.55 * seed(i, 6); s.fillStyle = i % 3 ? "#FFFFFF" : band; s.fillRect(x, y - 1.5, Math.min(len, L - x), 3);
    }
    // 바깥으로 튀는 불꽃
    for (let i = 0; i < B.sparks; i++) {
      const age = frac(t * 3.6 + seed(i, 7)), side = i % 2 ? 1 : -1, z = 6 * (1 - age) * env, x = seed(i, 8) * L + out(age) * 44;
      if (z > 1 && x < L + 20) { g.globalAlpha = 1 - age * 0.6; g.fillStyle = i % 3 ? aura : band; g.fillRect(x, side * (B.band * 0.5 * pulse + out(age) * 30) - z / 2, z, z); }
    }
    // 총구: 반원 섬광, 세로로 긴 충격파 고리, 뒤로 튀는 조각
    const k = 1 - t / B.muzzle;
    if (k <= 0) return;
    const o = out(1 - k);
    disc(g, 46 * (0.6 + 0.4 * k), aura, 0.35 * k);
    for (const [color, r] of [[aura, 42], [band, 32], ["#FFFFFF", 20]]) { s.globalAlpha = 1; s.fillStyle = color; s.beginPath(); s.arc(4, 0, r * (0.35 + 0.65 * k), Math.PI / 2, Math.PI * 1.5); s.closePath(); s.fill(); }
    for (const [color, w] of [[aura, 9], [band, 4]]) { s.globalAlpha = Math.min(1, k * 2); s.strokeStyle = color; s.lineWidth = w * k + 1; s.beginPath(); s.ellipse(8 + o * 20, 0, 7 + o * 13, 22 + o * 50, 0, 0, 6.29); s.stroke(); }
    s.fillStyle = band;
    for (let i = 0; i < 8; i++) { const a = (seed(i, 9) - 0.5) * 2.6, d = 20 + o * (40 + seed(i, 10) * 46), z = 7 * k; s.fillRect(-Math.cos(a) * d - z / 2, Math.sin(a) * d - z / 2, z, z); }
  }

  // 먼지, 금, 땀처럼 빛나지 않는 것
  const DULL = new Set(["puff", "crack", "drop", "shard", "wave", "line"]);
  // solid, glow는 pixel-layer.js의 두 레이어
  function draw(solid, glow, camX, back) {
    for (const p of list) {
      if (!!p.back !== back || p.wait > 0) continue;
      if (LAYERED[p.t]) {
        for (const c of [solid, glow]) { c.save(); c.translate(p.x - camX, -p.y); }
        LAYERED[p.t](solid, glow, p, Math.max(0, p.life / p.max));
        solid.restore(); glow.restore();
        continue;
      }
      const k = Math.max(0, p.life / p.max), ctx = p.solid || DULL.has(p.t) ? solid : glow;
      ctx.save();
      if (p.a) ctx.translate(p.a.x - camX, -p.a.y - (p.t === "gather" ? 74 : 0)); else ctx.translate(p.x - camX, -p.y);
      ctx.globalAlpha = Math.min(1, k * 1.6); ctx.fillStyle = p.c;
      DRAW[p.t](ctx, p, k);
      ctx.restore();
    }
  }

  // 필살기 컷인: 화면 위쪽 띠에 지나가는 얼굴 (화면 좌표). band는 띠의 위치와 높이, px는 도트 하나의 크기
  function drawCut(ctx, W, band, px) {
    if (!cut || !cut.img || !cut.img.complete || !cut.img.naturalWidth) return;
    const u = 1 - cut.life / cut.max, open = Math.min(1, u * 7) * Math.min(1, (1 - u) * 5);
    const snap = v => Math.round(v / px) * px, s = -cut.side, h = snap(band.h * open), y = snap(band.y + band.h / 2), COL = px * 8;
    if (h < px * 4) return;
    // 계단처럼 꺾이는 띠: 세로 조각마다 도트 단위로 높이를 옮긴다
    const cols = [];
    for (let x = 0; x < W; x += COL) cols.push([x, snap(y - h / 2 + (x + COL / 2 - W / 2) * -VISUAL.banner.tilt * s)]);
    const strip = (top, height) => { for (const [x, t] of cols) ctx.fillRect(x, t + top, COL, height); };
    ctx.save();
    ctx.globalAlpha = 0.45; ctx.fillStyle = "#090914"; strip(h, px * 4);
    ctx.globalAlpha = 0.94; ctx.fillStyle = "#120D18"; strip(0, h);
    ctx.globalAlpha = 1; ctx.fillStyle = cut.color; strip(px, px); strip(h - px * 2, px);
    ctx.beginPath(); for (const [x, t] of cols) ctx.rect(x, t + px * 2, COL, h - px * 4); ctx.clip();
    ctx.globalAlpha = 0.30;
    for (let i = 0; i < 16; i++) { const w = 120 + (i * 53) % 190, x = ((i * 271 + u * 2600) % (W * 1.4 + 300)) - W * 0.7 - 150; ctx.fillRect(snap(W / 2 + x * s - w / 2), snap(y - h * 0.5 + (i * 37) % Math.max(1, h)), w, px); }
    ctx.globalAlpha = 1;
    const size = band.h * 2.9, x = cut.side * (W * 0.30 - u * 46) - cut.side * Math.max(0, 1 - u * 7) * -W * 0.5;
    ctx.translate(Math.round(W / 2 + x), y); ctx.scale(cut.dir, 1);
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

  return { EL, burst, dust, wave, crack, hit, guard, shatter, parry, dash, wall, smash, ult, finish, sweat, taunt, step, clear, slash, beam, draw, drawCut, tint, koFlash: () => ko, dimLeft: () => dim, count: () => list.length };
})();
