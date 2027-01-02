// 2D ARCADE FIGHT — 스테이지 기믹 (KO / EN / JA / ZH)
// 스테이지마다 다른 장애물이 경고 뒤에 나온다. 모두 움직임, 점프, 가드, 대시로 피하거나 줄일 수 있고,
// 기믹만으로는 쓰러지지 않는다(체력 1은 남는다).
//
// 온라인: 호스트가 시작(on)과 명중(hit)을 정해 { k: "gk" } 메시지로 보내고, 게스트는 그대로 재생한다.
// 게스트의 화면은 왕복 지연만큼 늦으므로, 호스트는 게스트 캐릭터를 그만큼 늦은 기믹 시각으로 판정한다.
// 그래서 게스트도 자기 화면에서 보이는 대로 피하면 피해진다.
window.STAGE_GIMMICKS = (() => {
  const L = (ko, en, ja, zh) => ({ ko, en, ja, zh });
  const lang = () => (window.I18N ? window.I18N.getLang() : "ko");
  const FIRST_WAIT = [9, 13], NEXT_WAIT = [13, 19]; // 초
  const LATE = 0.7; // 지연된 게스트 판정까지 끝낼 여유(초)
  const EDGE = 500;
  const rand = (a, b) => a + Math.random() * (b - a);
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  // warn: 경고 시간, dur: 전체 시간(초). p: 호스트가 뽑아 보내는 값 { d: 방향(1/-1), s: 위치 목록 }
  // hits(p, t, a): 시각 t에 a가 맞으면 { key, ... }를 돌려준다. 같은 key로는 한 번만 맞는다.
  const DEFS = {
    MidnightStreet: {
      id: "lantern", warn: 1.5, dur: 5.0, color: "#FF9A3C", sound: "GkLantern",
      text: L("등불이 떨어진다! 표시를 피하세요", "Falling lanterns! Leave the marks", "提灯が落ちる！印から離れろ", "灯笼坠落！离开标记"),
      plan: xs => ({ d: 1, s: spots(xs, 3, 1, 150) }),
      at: i => 1.5 + i * 0.4, R: 54, POOL: 2.0,
      hits(p, t, a) {
        for (let i = 0; i < p.s.length; i++) {
          const k = t - this.at(i), d = Math.abs(a.x - p.s[i]);
          if (k >= 0 && k < 0.12 && d < this.R) return { key: "f" + i, dmg: 9, vx: side(a.x, p.s[i]) * 220, vy: 300, stun: 0.32 };
          if (k >= 0.45 && k < this.POOL && d < 46 && a.y < 26) return { key: "p" + i + Math.floor(k / 0.8), dmg: 2, burn: 1.0 };
        }
        return null;
      },
      danger(p, t, x) { return near(p, x, i => t > this.at(i) - 1.0 && t < this.at(i) + this.POOL, this.R + 16); }
    },
    RooftopRain: {
      id: "thunder", warn: 1.4, dur: 3.2, color: "#A8E4FF", sound: "GkThunder",
      text: L("벼락 주의! 표시를 피하세요", "Lightning! Leave the marks", "落雷注意！印から離れろ", "小心落雷！离开标记"),
      plan: xs => ({ d: 1, s: spots(xs, Math.min(4, xs.length + 1), xs.length, 110) }),
      at: i => 1.4 + i * 0.35, R: 48,
      hits(p, t, a) {
        for (let i = 0; i < p.s.length; i++) {
          const k = t - this.at(i);
          if (k >= 0 && k < 0.12 && Math.abs(a.x - p.s[i]) < this.R) return { key: "f" + i, dmg: 13, vx: side(a.x, p.s[i]) * 120, vy: 160, stun: 0.55 };
        }
        return null;
      },
      danger(p, t, x) { return near(p, x, i => t > this.at(i) - 1.0 && t < this.at(i) + 0.12, this.R + 16); }
    },
    VolcanoForge: {
      id: "lava", warn: 1.5, dur: 4.4, color: "#FF6A2A", sound: "GkLava",
      text: L("용암 분출! 틈으로 피하세요", "Eruption! Move to the gaps", "溶岩噴出！隙間へ逃げろ", "熔岩喷发！躲到空隙"),
      plan: () => { const o = rand(-35, 35), d = Math.random() < 0.5 ? 1 : -1; return { d, s: [-2, -1, 0, 1, 2].map(i => o + i * d * 205) }; },
      at: i => 1.5 + i * 0.4, R: 58, UP: 0.55,
      hits(p, t, a) {
        for (let i = 0; i < p.s.length; i++) {
          const k = t - this.at(i);
          if (k >= 0 && k < this.UP * 0.7 && Math.abs(a.x - p.s[i]) < this.R && a.y < 280) return { key: "f" + i, dmg: 11, vx: side(a.x, p.s[i]) * 200, vy: 460, stun: 0.42, burn: 1.5 };
        }
        return null;
      },
      danger(p, t, x) { return near(p, x, i => t > this.at(i) - 1.0 && t < this.at(i) + this.UP * 0.7, this.R + 14); }
    },
    NeonSubway: {
      id: "train", warn: 1.8, dur: 3.7, color: "#78E4FF", sound: "GkTrain",
      text: L("열차가 지나갑니다! 점프하세요", "Train coming! Jump over it", "列車が通過！ジャンプでかわせ", "列车通过！跳起躲避"),
      plan: () => ({ d: Math.random() < 0.5 ? 1 : -1, s: [] }),
      SPD: 1700, LEN: 500, FROM: -1000, TOP: 66,
      nose(t) { return this.FROM + (t - this.warn) * this.SPD; }, // 진행 방향 기준 위치
      hits(p, t, a) {
        const back = this.nose(t) - a.x * p.d;
        return back > -20 && back < this.LEN && a.y < this.TOP ? { key: "f", dmg: 15, vx: p.d * 560, vy: 420, stun: 0.45 } : null;
      },
      // 열차가 닿기 직전에 뛰어야 넘을 수 있다
      jump(p, t, x) { const eta = (x * p.d - this.nose(t)) / this.SPD; return eta > 0 && eta < 0.2; }
    },
    EclipseDojo: {
      id: "void", warn: 1.5, dur: 4.6, color: "#B67CFF", sound: "GkVoid",
      text: L("일식의 구멍! 끌려가지 마세요", "Eclipse rift! Don't get pulled in", "日食の穴！吸い込まれるな", "日食裂隙！别被吸进去"),
      plan: () => ({ d: 1, s: [rand(-230, 230)] }),
      BOOM: 4.0, R: 125, REACH: 460,
      hits(p, t, a) {
        const k = t - this.BOOM;
        return k >= 0 && k < 0.14 && Math.abs(a.x - p.s[0]) < this.R ? { key: "f", dmg: 16, vx: side(a.x, p.s[0]) * 520, vy: 380, stun: 0.45 } : null;
      },
      drift(p, t, a) {
        const dx = p.s[0] - a.x, d = Math.abs(dx);
        if (t < this.warn || t >= this.BOOM || d > this.REACH || d < 8) return 0;
        return Math.sign(dx) * 215 * (1 - 0.45 * d / this.REACH) * Math.min(1, (t - this.warn) * 2.5);
      },
      danger(p, t, x) { return near(p, x, () => t > this.warn + 0.7 && t < this.BOOM + 0.14, this.R + 25); }
    },
    MoonlitHarbor: {
      id: "wave", warn: 1.6, dur: 3.5, color: "#35D6C4", sound: "GkWind",
      text: L("큰 파도! 점프로 넘으세요", "Big wave! Jump over it", "大波！ジャンプで越えろ", "大浪来袭！跳起躲避"),
      plan: () => ({ d: Math.random() < 0.5 ? 1 : -1, s: [] }),
      SPD: 900, LEN: 90, FROM: -760, TOP: 58,
      nose(t) { return this.FROM + (t - this.warn) * this.SPD; },
      hits(p, t, a) {
        if (a.isBoss || t < this.warn) return null;
        const back = this.nose(t) - a.x * p.d;
        return back > -10 && back < this.LEN && a.y < this.TOP ? { key: "f", dmg: 10, vx: p.d * 420, vy: 340, stun: 0.4 } : null;
      },
      jump(p, t, x) { const eta = (x * p.d - this.nose(t)) / this.SPD; return t > this.warn && eta > 0 && eta < 0.2; }
    },
    SkyTemple: {
      id: "wind", warn: 1.4, dur: 4.6, color: "#E8F6FF", sound: "GkWind",
      text: L("돌풍! 가드로 버티세요", "Gale! Guard to hold your ground", "突風！ガードで踏ん張れ", "狂风！防御可以站稳"),
      plan: () => ({ d: Math.random() < 0.5 ? 1 : -1, s: [] }),
      hits: () => null,
      drift(p, t, a) {
        const f = clamp((t - this.warn) * 2.5, 0, 1) * clamp((this.dur - 0.3 - t) * 2.5, 0, 1);
        return p.d * 215 * f * (a.guarding ? 0.15 : (a.y > 16 ? 1.3 : 1));
      }
    }
  };
  const side = (x, from) => (x >= from ? 1 : -1);
  // 앞의 aimed개는 파이터의 위치를 노리고, 나머지는 빈 곳을 고른다. 서로 gap 이상 떨어뜨린다.
  function spots(xs, count, aimed, gap) {
    const out = [], ok = x => out.every(o => Math.abs(o - x) >= gap);
    for (const x of [...xs].sort(() => Math.random() - 0.5).slice(0, aimed)) if (ok(x)) out.push(clamp(x, -EDGE, EDGE));
    for (let tries = 0; out.length < count && tries < 60; tries++) { const x = rand(-450, 450); if (ok(x)) out.push(x); }
    return out;
  }
  // x를 위협하는 지점과 반지름. 없으면 null
  function near(p, x, on, r) {
    for (let i = 0; i < p.s.length; i++) if (on(i) && Math.abs(x - p.s[i]) < r) return { x: p.s[i], r };
    return null;
  }
  const DODGE = { easy: 0.35, normal: 0.65, hard: 0.92 }; // AI가 기믹을 알아채고 피할 확률

  // api: engine.js가 넘겨주는 상태와 함수
  function create(api) {
    let g = null;          // 진행 중인 기믹 { def, p, t, done, hit, ai }
    let wait = rand(...FIRST_WAIT), seq = 0, clock = 0;
    let bits = [];         // 기믹 전용 입자

    const allowed = () => ["Story", "Wave", "AI", "1v1", "2v2", "Online"].includes(api.mode()) && !api.fighters().some(f => f.hidden);
    const isHost = () => !api.net() || api.net().host;
    const flip = () => (api.net() ? api.net().flip : 1);

    function reset() { g = null; bits = []; wait = rand(...FIRST_WAIT); }
    function begin(def, p, n) {
      g = { def, p, n, t: 0, done: new Set(), hit: new Set(), ai: new Map() };
      api.sfx("GkWarn");
    }
    function start() {
      const def = DEFS[api.stage()];
      if (!def) return;
      const xs = api.fighters().filter(f => f.hp > 0 && !f.isDummy).map(f => f.x);
      seq += 1;
      const p = def.plan(xs);
      begin(def, p, seq);
      // 호스트는 항상 flip이 1이므로 자기 좌표를 그대로 보낸다
      if (api.net()) api.send({ k: "gk", e: "on", id: def.id, n: seq, d: p.d, s: p.s.map(Math.round) });
    }
    // 그 캐릭터를 조종하는 사람의 화면에 보이는 기믹 시각
    const timeFor = a => g.t - (a.isRemote && isHost() ? api.rtt(a.seat) / 1000 : 0);

    // 처음 지나갈 때 한 번만 실행한다 (온라인 시각 보정으로 t가 되돌아가도 반복하지 않는다)
    function once(key, at, fn) { if (g.t >= at && !g.done.has(key)) { g.done.add(key); fn(); } }
    function bit(x, y, vx, vy, life, color, sz, grav = 520) { if (bits.length < 260) bits.push({ x, y, vx, vy, life, max: life, color, sz, grav }); }
    function burst(x, y, color, n, spd) {
      for (let i = 0; i < n; i++) { const a = Math.random() * 6.283, s = spd * rand(0.3, 1); bit(x, y, Math.cos(a) * s, Math.abs(Math.sin(a)) * s + 60, rand(0.3, 0.6), color, rand(4, 8)); }
    }

    function effects() {
      const { def, p } = g;
      if (def.id === "lantern") p.s.forEach((x, i) => {
        once("b" + i, def.at(i), () => { api.sfx(def.sound); api.shake(0.12, 7); burst(x, 10, "#FFD978", 12, 320); burst(x, 10, "#FF6A2A", 12, 260); });
        const k = g.t - def.at(i);
        if (k > 0 && k < def.POOL && Math.random() < 0.35) bit(x + rand(-38, 38), 4, 0, rand(90, 190), 0.4, Math.random() < 0.5 ? "#FF8A38" : "#FFD978", 6, 0);
      });
      else if (def.id === "thunder") p.s.forEach((x, i) => once("b" + i, def.at(i), () => {
        api.sfx(def.sound); api.shake(0.16, 10); api.lightning(0.12); burst(x, 6, "#DFF6FF", 16, 380);
      }));
      else if (def.id === "lava") p.s.forEach((x, i) => {
        once("b" + i, def.at(i), () => { api.sfx(def.sound); api.shake(0.14, 8); burst(x, 20, "#FFB347", 14, 460); });
        if (g.t > def.at(i) - 1 && g.t < def.at(i) && Math.random() < 0.2) bit(x + rand(-40, 40), 2, 0, rand(120, 240), 0.4, "#FF8A38", 5);
      });
      else if (def.id === "train") {
        once("s", def.warn - 0.15, () => api.sfx(def.sound));
        const n = def.nose(g.t);
        if (n > -700 && n < 700) { api.shake(0.08, 5); if (Math.random() < 0.7) bit((n - rand(0, 80)) * p.d, 6, -p.d * rand(100, 320), rand(80, 260), 0.35, "#FFE9A0", 5); }
      } else if (def.id === "wave") {
        once("s", def.warn - 0.1, () => api.sfx(def.sound));
        const n = def.nose(g.t);
        if (g.t > def.warn && n < 760) { api.shake(0.06, 3); bit(n * p.d, rand(50, 96), p.d * rand(60, 260), rand(60, 220), 0.45, Math.random() < 0.5 ? "#FFFFFF" : "#BFF6EE", rand(4, 8)); }
      } else if (def.id === "void") {
        once("s", def.warn, () => api.sfx(def.sound));
        once("b", def.BOOM, () => { api.sfx("GkBoom"); api.shake(0.24, 14); burst(p.s[0], 80, "#B67CFF", 24, 520); burst(p.s[0], 80, "#FF6644", 14, 420); });
        if (g.t > def.warn && g.t < def.BOOM && Math.random() < 0.8) { const s = Math.random() < 0.5 ? 1 : -1, d = rand(180, 420); bit(p.s[0] + s * d, rand(4, 150), -s * d / 0.5, 0, 0.5, Math.random() < 0.5 ? "#B67CFF" : "#FF6644", 5, 0); }
      } else if (def.id === "wind") {
        once("s", def.warn, () => api.sfx(def.sound));
        if (g.t > def.warn && g.t < def.dur - 0.4) for (let i = 0; i < 2; i++) bit(-p.d * 640 + rand(-60, 400) * p.d, rand(0, 330), p.d * rand(900, 1400), rand(-20, 20), 0.8, Math.random() < 0.2 ? "#FFD9E4" : "#FFFFFF", rand(4, 9), 0);
      }
    }

    // 명중 결과를 캐릭터에 적용한다. 호스트와 게스트가 같은 함수를 쓴다.
    function apply(a, h, guard) {
      const dmg = guard ? Math.max(1, Math.round(h.dmg * 0.25)) : h.dmg;
      a.hp = Math.min(a.hp, Math.max(1, a.hp - dmg));
      if (api.hurt) api.hurt(a, dmg);
      a.flash = 0.12; a.flashCol = 0;
      api.popup(a.x, a.y + 60, `-${dmg}`, guard ? "#A8ACA6" : "#FF9A3C");
      if (guard) { api.sfx("Guard"); if (h.vx) a.vx = h.vx * 0.35; return; }
      if (h.burn) a.burn = Math.max(a.burn, h.burn);
      if (!h.stun) return;
      api.sfx("PunchHeavy");
      a.squashX = 1.2; a.squashY = 0.8;
      if (a.isBoss) return; // 보스는 데미지만 받고 버틴다
      a.vx = h.vx; a.vy = Math.max(a.vy, h.vy);
      a.stun = Math.max(a.stun, h.stun); a.state = "Hurt"; a.stateTime = 0;
      a.guarding = false; a.dashTimer = 0; a.lunge = 0; a.lungeAtk = null;
      a.aiTele = 0; a.aiPat = null; a.aiChain = 0; a.aiGuard = 0;
    }

    function judge() {
      for (const a of api.fighters()) {
        if (a.hp <= 0 || a.isDummy || a.invuln > 0) continue;
        const h = g.def.hits(g.p, timeFor(a), a);
        if (!h) continue;
        const key = a.id + h.key;
        if (g.hit.has(key)) continue;
        g.hit.add(key);
        const guard = a.guarding;
        apply(a, h, guard);
        if (api.net()) api.send({ k: "gk", e: "hit", s: a.seat, dmg: h.dmg, vx: h.vx || 0, vy: h.vy || 0, stun: h.stun || 0, burn: h.burn || 0, g: guard });
      }
    }

    function step(dt) {
      clock += dt;
      for (let i = bits.length - 1; i >= 0; i--) {
        const b = bits[i]; b.x += b.vx * dt; b.y += b.vy * dt; b.vy -= b.grav * dt; b.life -= dt;
        if (b.life <= 0) bits.splice(i, 1);
      }
      if (!allowed()) { g = null; return; }
      if (!g) {
        if (api.phase() !== "Active" || !isHost()) return;
        wait -= dt;
        if (wait <= 0) start();
        return;
      }
      g.t += dt;
      effects();
      if (api.phase() === "Active" && isHost()) judge();
      if (g.t > g.def.dur + LATE) { g = null; wait = rand(...NEXT_WAIT); }
    }

    // 바람과 끌어당김: 캐릭터에 더할 속도(px/s)
    function drift(a) {
      if (!g || !g.def.drift || a.hp <= 0 || a.isDummy || api.phase() !== "Active") return 0;
      return g.def.drift(g.p, timeFor(a), a) * (a.isBoss ? 0.4 : 1);
    }

    // AI가 기믹을 피한다. true면 이번 틱의 이동을 기믹이 정했다는 뜻이다.
    function steerAI(a) {
      if (!g || a.aiTele > 0 || a.stun > 0) return false;
      if (!g.ai.has(a.id)) g.ai.set(a.id, Math.random() < (a.monsterKey ? 0.3 : DODGE[api.difficulty()] || DODGE.normal));
      if (!g.ai.get(a.id)) return false;
      if (g.def.jump && a.y <= 4 && g.def.jump(g.p, g.t, a.x)) { a.guarding = false; api.jump(a); return true; }
      const z = g.def.danger && g.def.danger(g.p, g.t, a.x);
      if (!z) return false;
      let dir = side(a.x, z.x);
      if (Math.abs(z.x + dir * z.r) > EDGE) dir = -dir;
      a.guarding = false; a.facing = dir; a.vx = dir * 300;
      return true;
    }

    // ---- 온라인 ----
    function onNet(m) {
      if (m.e === "on") {
        const def = Object.values(DEFS).find(d => d.id === m.id);
        if (!def || !Array.isArray(m.s)) return;
        const s = m.s.slice(0, 8).map(x => clamp(Number(x) || 0, -600, 600) * flip());
        begin(def, { d: (m.d > 0 ? 1 : -1) * flip(), s }, Number(m.n) || 0);
      } else if (m.e === "hit") {
        const a = api.fighters().find(f => f.seat === m.s);
        if (!a || a.hp <= 0) return;
        const num = (v, max) => clamp(Number(v) || 0, -max, max);
        apply(a, { dmg: num(m.dmg, 50), vx: num(m.vx, 900) * flip(), vy: num(m.vy, 900), stun: num(m.stun, 2), burn: num(m.burn, 3) }, !!m.g);
        if (a.isPlayer) api.net().hist.clear(); // 넉백 이전 위치와 비교해 보정하지 않도록 한다
      }
    }
    // 호스트의 상태 메시지에 실어 보내는 기믹 시각. 히트스톱 등으로 벌어진 차이를 게스트가 따라잡는다.
    const clockOut = () => (g ? [g.n, Math.round(g.t * 1000) / 1000] : 0);
    function clockIn(v) {
      if (!Array.isArray(v) || !g || v[0] !== g.n) return;
      const err = Number(v[1]) - g.t;
      if (Number.isFinite(err)) g.t += Math.abs(err) > 0.4 ? err : err * 0.2;
    }

    // ---- 그리기 (원점은 화면 가운데 바닥, 위쪽이 음수) ----
    const blink = () => 0.55 + 0.45 * Math.sin(clock * 16);
    function mark(c, x, r, ratio, color) {
      c.save();
      c.globalAlpha = 0.30 + 0.25 * blink(); c.fillStyle = color;
      c.beginPath(); c.ellipse(x, 6, r, 13, 0, 0, 6.284); c.fill();
      c.globalAlpha = 0.85;
      c.beginPath(); c.ellipse(x, 6, r * clamp(ratio, 0, 1), 13 * clamp(ratio, 0, 1), 0, 0, 6.284); c.fill();
      c.strokeStyle = "#FFF3C8"; c.lineWidth = 3;
      c.beginPath(); c.ellipse(x, 6, r, 13, 0, 0, 6.284); c.stroke();
      c.restore();
    }
    function bang(c, x, y) {
      c.font = window.I18N.cf(30); c.textAlign = "center"; c.lineWidth = 6; c.strokeStyle = "#120D18";
      c.strokeText("!", x, y); c.fillStyle = blink() > 0.5 ? "#FFD978" : "#FF5844"; c.fillText("!", x, y);
    }

    // 캐릭터 뒤
    function drawBack(c, camX, half) {
      if (!g) return;
      const { def, p, t } = g;
      if (def.id === "lantern") p.s.forEach((sx, i) => {
        const x = sx - camX, k = t - def.at(i);
        if (k < 0) mark(c, x, def.R, 1 + k / 1.5, def.color);
        else if (k < def.POOL) {
          const f = Math.min(1, (def.POOL - k) * 3);
          c.fillStyle = "rgba(255,106,42,0.45)"; c.beginPath(); c.ellipse(x, 5, 50 * f, 11, 0, 0, 6.284); c.fill();
          for (let j = -3; j <= 3; j++) {
            const h = (20 + 14 * Math.sin(clock * 14 + j * 2.1)) * f;
            c.fillStyle = "#FF6A2A"; c.fillRect(x + j * 13 - 6, 4 - h, 12, h);
            c.fillStyle = "#FFD978"; c.fillRect(x + j * 13 - 3, 4 - h * 0.55, 6, h * 0.55);
          }
        }
      });
      else if (def.id === "thunder") p.s.forEach((sx, i) => { if (t < def.at(i)) mark(c, sx - camX, def.R, 1 - (def.at(i) - t) / 1.4, def.color); });
      else if (def.id === "lava") p.s.forEach((sx, i) => {
        const x = sx - camX, k = t - def.at(i);
        if (k < 0) mark(c, x, def.R, 1 + k / 1.5, def.color);
        else if (k < def.UP) {
          const f = Math.min(1, k * 9) * Math.min(1, (def.UP - k) * 5);
          for (const [w, h, col] of [[108, 270, "#C8321A"], [78, 235, "#FF6A2A"], [42, 180, "#FFD978"]]) {
            c.fillStyle = col;
            for (let y = 0; y < h * f; y += 14) {
              const ww = w * (1 - y / h * 0.45);
              c.fillRect(Math.round(x - ww / 2 + Math.sin(y * 0.07 + clock * 34) * 7), 8 - y - 14, Math.round(ww), 15);
            }
          }
        }
      });
      else if (def.id === "train") {
        // 선로 표시와 진행 방향 화살표
        c.save();
        c.globalAlpha = t < def.warn ? 0.35 + 0.35 * blink() : Math.max(0, 0.7 - (t - def.warn) * 0.5);
        c.fillStyle = "#C44E6C"; c.fillRect(-half, -2, half * 2, 20);
        c.fillStyle = "#FFD978"; c.fillRect(-half, -2, half * 2, 3); c.fillRect(-half, 15, half * 2, 3);
        const off = (clock * 260) % 90;
        for (let x = -half - 90; x < half + 90; x += 90) {
          const ax = x + off * p.d;
          c.beginPath(); c.moveTo(ax - 10 * p.d, 2); c.lineTo(ax + 10 * p.d, 8); c.lineTo(ax - 10 * p.d, 14); c.fill();
        }
        c.restore();
        const nose = def.nose(t);
        if (t > def.warn - 0.2 && nose < 1000 + def.LEN) drawTrain(c, nose * p.d - camX, p.d, def.LEN);
      } else if (def.id === "wave") {
        c.save(); // 물이 밀려올 방향을 바닥에 표시한다
        c.globalAlpha = t < def.warn ? 0.35 + 0.3 * blink() : Math.max(0, 0.6 - (t - def.warn) * 0.4);
        c.fillStyle = "#1C6E7E"; c.fillRect(-half, 0, half * 2, 16);
        c.fillStyle = "#BFF6EE";
        const off = (clock * 200) % 90;
        for (let x = -half - 90; x < half + 90; x += 90) { const ax = x + off * p.d; c.beginPath(); c.moveTo(ax - 10 * p.d, 2); c.lineTo(ax + 10 * p.d, 8); c.lineTo(ax - 10 * p.d, 14); c.fill(); }
        c.restore();
      } else if (def.id === "void") {
        const x = p.s[0] - camX, on = t - def.warn;
        if (t < def.BOOM) {
          const r = on < 0 ? 26 * (1 + on / def.warn) : 26 + 34 * Math.min(1, on);
          c.save(); c.translate(x, -92);
          const gr = c.createRadialGradient(0, 0, r * 0.6, 0, 0, r * 2.6);
          gr.addColorStop(0, "rgba(255,102,68,0.75)"); gr.addColorStop(0.4, "rgba(182,124,255,0.45)"); gr.addColorStop(1, "rgba(60,10,90,0)");
          c.fillStyle = gr; c.beginPath(); c.arc(0, 0, r * 2.6, 0, 6.284); c.fill();
          c.fillStyle = "#0A0510"; c.beginPath(); c.arc(0, 0, r, 0, 6.284); c.fill();
          c.strokeStyle = "#FF6644"; c.lineWidth = 4; c.stroke();
          c.strokeStyle = "#D9B8FF"; c.lineWidth = 3;
          for (let i = 0; i < 3; i++) { const a = clock * 5 + i * 2.09; c.beginPath(); c.arc(0, 0, r * 1.45, a, a + 1.1); c.stroke(); }
          c.restore();
          mark(c, x, def.R, Math.max(0, on) / (def.BOOM - def.warn), def.color);
        }
      }
    }

    // 앞이 말려 올라간 파도. x는 앞머리, d는 진행 방향
    function drawWave(c, x, d, t) {
      c.save(); c.translate(Math.round(x), 10); c.scale(d, 1);
      for (let i = 0; i < 12; i++) {
        const h = Math.round((i < 2 ? 62 + i * 14 : 92 - (i - 2) * 9) + Math.sin(t * 18 + i) * 3);
        c.globalAlpha = 0.9; c.fillStyle = i % 2 ? "#1FA39A" : "#26B5AA"; c.fillRect(-12 - i * 13, -h, 13, h);
        c.fillStyle = "#157A80"; c.fillRect(-12 - i * 13, -h * 0.45, 13, h * 0.45);
        c.globalAlpha = 1; c.fillStyle = "#EFFFFC"; c.fillRect(-12 - i * 13, -h - 4, 13, 8);
      }
      c.fillStyle = "#EFFFFC"; c.fillRect(-4, -84, 20, 9); c.fillRect(10, -76, 9, 14); c.fillRect(-2, -10, 14, 8);
      c.restore();
    }

    // 낮고 긴 무인 열차. x는 앞머리, d는 진행 방향
    function drawTrain(c, x, d, len) {
      c.save(); c.translate(x, 8); c.scale(d, 1);
      const gl = c.createLinearGradient(0, 0, 330, 0);
      gl.addColorStop(0, "rgba(255,240,170,0.55)"); gl.addColorStop(1, "rgba(255,240,170,0)");
      c.fillStyle = gl; c.beginPath(); c.moveTo(-6, -46); c.lineTo(330, -96); c.lineTo(330, 6); c.lineTo(-6, -22); c.fill();
      c.fillStyle = "#1A1628"; c.fillRect(-len, -12, len - 14, 12);
      c.fillStyle = "#3A3456"; c.fillRect(-len, -92, len - 46, 82);
      c.beginPath(); c.moveTo(-48, -92); c.lineTo(-30, -86); c.lineTo(-4, -44); c.lineTo(0, -10); c.lineTo(-48, -10); c.fill();
      c.fillStyle = "#5A5284"; c.fillRect(-len, -92, len - 46, 9);
      c.fillStyle = "#FF56B4"; c.fillRect(-len, -36, len - 8, 6);
      c.fillStyle = "#78E4FF"; c.fillRect(-len, -28, len - 4, 4);
      for (let i = 0; i < 6; i++) {
        c.fillStyle = "#120D18"; c.fillRect(-len + 16 + i * 72, -76, 54, 32);
        c.fillStyle = "#FFE9A0"; c.fillRect(-len + 19 + i * 72, -73, 48, 26);
        c.fillStyle = "rgba(255,255,255,0.55)"; c.fillRect(-len + 23 + i * 72, -73, 8, 26);
      }
      c.fillStyle = "#A8F4FF"; c.beginPath(); c.moveTo(-44, -78); c.lineTo(-32, -76); c.lineTo(-15, -48); c.lineTo(-44, -48); c.fill();
      c.fillStyle = "#FFFFFF"; c.fillRect(-12, -26, 12, 9);
      c.restore();
    }

    // 캐릭터 앞
    function drawFront(c, camX, half, top) {
      for (const b of bits) {
        c.globalAlpha = clamp(b.life / b.max, 0, 1); c.fillStyle = b.color;
        const w = b.grav === 0 && Math.abs(b.vx) > 800 ? 84 : b.sz;
        c.fillRect(b.x - camX - w / 2, -b.y - b.sz / 2, w, b.sz * (w > b.sz ? 0.5 : 1));
      }
      c.globalAlpha = 1;
      if (!g) return;
      const { def, p, t } = g;
      if (def.id === "lantern") p.s.forEach((sx, i) => {
        const x = sx - camX, k = def.at(i) - t;
        if (k <= 0) return;
        const f = clamp(k / 0.45, 0, 1), y = -14 - (1 - (1 - f) * (1 - f)) * 420;
        if (k > 0.45) { bang(c, x, -26); }
        c.save(); c.translate(x + (k > 0.45 ? Math.sin(clock * 30) * 3 : 0), y); if (k < 0.45) c.rotate((1 - f) * 0.7);
        c.fillStyle = "rgba(255,190,92,0.28)"; c.beginPath(); c.arc(0, -4, 44, 0, 6.284); c.fill();
        c.fillStyle = "#54321E"; c.fillRect(-14, -36, 28, 7); c.fillRect(-14, 22, 28, 7);
        c.fillStyle = "#E8502E"; c.fillRect(-24, -29, 48, 51); c.fillRect(-29, -20, 58, 33);
        c.fillStyle = "#FFB347"; c.fillRect(-16, -20, 32, 33);
        c.fillStyle = "#FFE9A0"; c.fillRect(-8, -12, 16, 18);
        c.restore();
      });
      else if (def.id === "thunder") p.s.forEach((sx, i) => {
        const x = sx - camX, k = t - def.at(i);
        if (k < 0) { bang(c, x, -26); return; }
        if (k > 0.28) return;
        const al = 1 - k / 0.28;
        for (const [w, col] of [[20, "#78D8FF"], [8, "#FFFFFF"]]) {
          c.strokeStyle = col; c.lineWidth = w * al + 1; c.globalAlpha = al;
          c.beginPath(); c.moveTo(x + 30, -640);
          for (let j = 1; j < 9; j++) c.lineTo(x + Math.sin(i * 5 + j * 2.7 + Math.floor(k * 25)) * 30, -640 + j * 71);
          c.lineTo(x, 4); c.stroke();
        }
        c.globalAlpha = 1;
      });
      else if (def.id === "wave") {
        if (t < def.warn) bang(c, -p.d * (half - 80), -60);
        else if (def.nose(t) < 800) drawWave(c, def.nose(t) * p.d - camX, p.d, t);
      }
      else if (def.id === "lava") p.s.forEach((sx, i) => { if (t < def.at(i)) bang(c, sx - camX, -26); });
      else if (def.id === "train" && t < def.warn) { bang(c, -p.d * (half - 80), -60); }

      if (t < def.warn + 0.4) drawLabel(c, def, p, top);
    }
    function drawLabel(c, def, p, top) {
      const text = def.text[lang()] || def.text.en, arrow = def.id === "wind" ? (p.d > 0 ? "  ▶▶" : "  ◀◀") : "";
      c.font = window.I18N.cf(22); c.textAlign = "center";
      const w = c.measureText(text + arrow).width + 44;
      c.save(); c.translate(0, top); c.scale(...api.labelScale(w));
      c.fillStyle = "rgba(18,13,24,0.88)"; c.fillRect(-w / 2, -24, w, 38);
      c.strokeStyle = blink() > 0.5 ? "#FF5844" : "#FFD978"; c.lineWidth = 3; c.strokeRect(-w / 2, -24, w, 38);
      c.fillStyle = "#FFD978"; c.fillText(text + arrow, 0, 3);
      c.restore();
    }

    return {
      reset, step, drift, steerAI, onNet, clockOut, clockIn, drawBack, drawFront,
      // 테스트용
      start: () => { g = null; start(); }, state: () => g
    };
  }

  return { DEFS, create };
})();
