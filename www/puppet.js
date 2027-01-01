// 2D ARCADE FIGHT — 컷신용 작은 도트 인물 (키 약 50px)
// 관절 자세를 도트로 바로 찍는다. 걷기, 달리기, 넘어지기를 그림 수에 묶이지 않고 이어서 움직이기 위한 것이다.
// PUPPET.draw(ctx, 모습, 동작, t, x, 발끝y, { flip, rot, face }) — t 는 초, walk 와 run 은 나아간 거리(px)
window.PUPPET = (() => {
  // 색은 어두운 쪽부터 [윤곽, 그늘, 중간, 밝음, 빛]
  const C = {
    skin: ["#6B2F2A", "#B8653F", "#E39A66", "#F7C18C", "#FFDDB0"], skin2: ["#4A2420", "#8A4A30", "#B87347", "#DB9A66", "#F0BC88"],
    brown: ["#260F16", "#4A1C1E", "#74301F", "#A34C26", "#D07A3A"], black: ["#0F0D1A", "#1E1C30", "#33324C", "#50547A", "#7C86AE"], blond: ["#5A3318", "#96602A", "#CE9440", "#F0C464", "#FFE9A0"], white: ["#5C5A72", "#9694AC", "#C6C6D4", "#E8E8EE", "#FFFFFF"],
    teal: ["#0E2A40", "#185070", "#2480A0", "#44ACC0", "#84D8DA"], green: ["#0C2826", "#145040", "#1E7A5A", "#36A272", "#78CC92"], red: ["#3C0E1E", "#7A1A2C", "#BC2E3A", "#E65C50", "#FF9A7C"], violet: ["#221640", "#3E2A70", "#6446A4", "#8F6ECC", "#C0A2EC"], sand: ["#4A3026", "#86603E", "#BC9058", "#E0BC7E", "#F8E2AE"], gray: ["#20222E", "#3A3E50", "#5C627A", "#8890A8", "#BCC2D0"],
    jean: ["#121630", "#22305C", "#34498A", "#5070B4", "#82A0D8"], slate: ["#181A28", "#30344A", "#4C526E", "#707896", "#9CA4C0"], orange: ["#5C280E", "#A04A12", "#DE761C", "#FAA838", "#FFD27C"], ink: ["#100E1C", "#232238", "#383A56", "#565C7E", "#868EB0"], wood: ["#2A1610", "#54301C", "#84502C", "#B47C48", "#D8AC74"]
  };
  const HEX = {};
  const rgb = c => HEX[c] || (HEX[c] = [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16)));

  // 머리는 손으로 찍는다. 오른쪽을 보는 반측면. 0~4 머리카락, a~e 피부, o 눈, w 흰자, m 입안
  const HEADS = {
    short: [
      ".....0010.0....",
      "...0122321210..",
      "..012334332210.",
      ".01234333223210",
      ".01233222222210",
      "012322122212210",
      "012221c122c1210",
      "01221ccc1ccc10.",
      ".0110cdddcddd..",
      ".0bb1cdoddodd..",
      "..bcccdoddodd..",
      "...bccddddddd..",
      "....bccddddc...",
      ".....bbcccc...."],
    bob: [
      ".....00000.....",
      "...001222210...",
      "..01233332210..",
      ".0123433222210.",
      ".0123322222210.",
      "01223221222210.",
      "01222221c12c10.",
      "0122221ccccc10.",
      "0122210dddcdd..",
      "0122210doddod..",
      "0122210doddod..",
      "012221cddddd1..",
      "01121.bcdddc0..",
      ".001...bccc...."],
    cap: [
      "...............",
      ".....00000.....",
      "...00122210....",
      "..0123332210...",
      ".012343322210..",
      ".012332222210..",
      ".0122222222211.",
      ".00000011111110",
      ".011ccdddcddd..",
      ".0bb1cdoddodd..",
      "..bcccdoddodd..",
      "...bccddddddd..",
      "....bccddddc...",
      ".....bbcccc...."],
    elder: [
      "....0110.......",
      "...012210......",
      "....0110.......",
      "...bbccccc.....",
      "..bccdddddc....",
      ".bccddeedddc...",
      ".0ccddddddddc..",
      "0120cd233d332..",
      "0120cdd0dd0dd..",
      ".010ccdddedcd..",
      "..0122233c332..",
      "..01233333333..",
      "...0123443432..",
      "...012334332...",
      "....01233432...",
      ".....0123320...",
      "......012320...",
      ".......0120....",
      "........00....."]
  };
  // 표정은 얼굴 줄(9~12)만 바꾼다
  const FACES = { shut: { 9: "ddddddd", 10: "dbbdbbd" }, shout: { 8: "b0dcd0b", 11: "ddmmmdd", 12: "cdmmmc" }, talk: { 11: "dddmmdd" } };

  const LOOKS = {
    me: { head: "short", hair: "brown", top: "teal", legs: "jean", shoe: "white", sleeve: 2, hood: "teal", pack: "red" },
    hero: { head: "short", hair: "brown", top: "green", legs: "slate", shoe: "white", sleeve: 0.9, tee: "white", belt: "orange", wrap: "orange" },
    elder: { head: "elder", hair: "white", top: "ink", legs: "ink", shoe: "wood", sleeve: 2, wide: 1, robe: 1, belt: "white", cane: "wood", tee: "white" },
    a: { head: "bob", hair: "black", top: "red", legs: "gray", shoe: "sand", sleeve: 2, tee: "white" },
    b: { head: "short", hair: "black", skin: "skin2", top: "gray", legs: "slate", shoe: "wood", sleeve: 2, tee: "white" },
    c: { head: "cap", hair: "violet", top: "sand", legs: "jean", shoe: "red", sleeve: 0.9 },
    d: { head: "bob", hair: "blond", top: "violet", legs: "sand", shoe: "white", sleeve: 2, pack: "green" }
  };

  // ---- 자세 ----------------------------------------------------------------
  // 각도는 도(°), 0 이 아래, + 가 앞쪽. legs, arms 는 [먼 쪽, 가까운 쪽] x [윗마디, 아랫마디가 더 꺾인 정도]
  const P = (o) => Object.assign({ lean: 0, head: 0, legs: [[6, 0], [-5, 0]], arms: [[6, 14], [-4, 12]], air: 0, sit: 0, rot: 0 }, o);
  const STRIDE = { walk: 34, run: 62 };
  function gait(ph, A, lift, off) { // 디딘 발은 일정하게 뒤로, 뜬 발은 무릎을 접어 앞으로
    const u = ((ph % 1) + 1) % 1;
    const s = u < 0.5 ? 1 - u * 4 : -1 + (1 - Math.cos((u - 0.5) * 2 * Math.PI)); // 1 → -1 → 1
    const k = u < 0.5 ? 5 + Math.sin(u * 2 * Math.PI) * 7 : 5 + Math.pow(Math.sin(Math.pow((u - 0.5) * 2, 0.8) * Math.PI), 1) * lift;
    return [off + A * s + (u >= 0.5 ? lift * 0.18 * Math.sin((u - 0.5) * 2 * Math.PI) : 0), -k];
  }
  const KEY = {
    lie: P({ rot: -88, legs: [[4, -8], [-2, -4]], arms: [[-14, 6], [18, 10]], head: 4 }),
    sit: P({ rot: 0, lean: -12, legs: [[88, -62], [80, -40]], arms: [[-30, 0], [-34, -4]], head: 10, hips: 1 }),
    kneel: P({ lean: 22, legs: [[84, -84], [-8, -84]], arms: [[46, -10], [30, 26]], head: 8 }),
    crouch: P({ lean: 30, legs: [[78, -112], [58, -116]], arms: [[40, 6], [24, 20]], head: -6 }),
    rise: P({ lean: 26, legs: [[44, -52], [14, -58]], arms: [[30, 10], [18, 30]], head: 6 }),
    stand: P({}),
    phone: P({ lean: 3, head: 12, arms: [[4, 12], [26, 96]] }),
    up: P({ lean: -5, head: -16, legs: [[10, -3], [-10, 0]], arms: [[18, 24], [-10, 20]] }),
    shock: P({ lean: -14, head: -6, legs: [[22, -10], [-16, -6]], arms: [[62, 70], [34, 84]] }),
    hands: P({ lean: 4, head: 14, arms: [[40, 72], [28, 82]] }),
    ready: P({ lean: 6, legs: [[28, -24], [-20, -20]], arms: [[56, 78], [28, 100]] }),
    point: P({ arms: [[10, 20], [78, 8]], head: -2 }),
    cane: P({ lean: 9, head: -4, legs: [[6, -6], [-4, -6]], arms: [[-8, 24], [34, 30]] }),
    caneTalk: P({ lean: 6, head: -7, legs: [[6, -6], [-4, -6]], arms: [[62, 44], [34, 30]] })
  };
  const mix = (a, b, k) => {
    const o = {};
    for (const n of ["lean", "head", "rot", "air"]) o[n] = a[n] + (b[n] - a[n]) * k;
    for (const n of ["legs", "arms"]) o[n] = a[n].map((v, i) => v.map((w, j) => w + (b[n][i][j] - w) * k));
    return o;
  };
  const smooth = k => { k = Math.max(0, Math.min(1, k)); return k * k * (3 - 2 * k); };
  // [시각, 자세] 를 차례로 부드럽게 잇는다
  function keys(list, t) {
    let i = 0;
    while (i < list.length - 1 && t >= list[i + 1][0]) i++;
    if (i === list.length - 1) return KEY[list[i][1]];
    return mix(KEY[list[i][1]], KEY[list[i + 1][1]], smooth((t - list[i][0]) / (list[i + 1][0] - list[i][0])));
  }
  const breathe = (p, t, a = 1) => { const b = Math.sin(t * 2.6) * a; return Object.assign({}, p, { lean: p.lean + b * 0.8, head: p.head - b, arms: p.arms.map((v, i) => [v[0] + b * (i ? 2 : -2), v[1] + b * 2]) }); };
  const ANIM = {
    walk(d) { const p = d / STRIDE.walk; return P({ lean: 4, legs: [gait(p + 0.5, 23, 46, 3), gait(p, 23, 46, 3)], arms: [[2 + 22 * Math.cos(p * 6.283), 22], [-22 * Math.cos(p * 6.283), 20]] }); },
    run(d) { const p = d / STRIDE.run; return P({ lean: 17, head: -7, legs: [gait(p + 0.5, 38, 88, 10), gait(p, 38, 88, 10)], arms: [[4 + 46 * Math.cos(p * 6.283), 84], [-46 * Math.cos(p * 6.283), 84]], air: 2.6 * Math.abs(Math.sin(p * 6.283)) }); },
    idle: t => breathe(KEY.stand, t),
    stop: t => breathe(keys([[0, "stand"], [0.35, "phone"]], t), t, 0.6),
    up: t => breathe(KEY.up, t * 1.6),
    alarm: t => breathe(keys([[0, "phone"], [0.9, "phone"], [1.25, "up"]], t), t, 0.6),
    shock: t => breathe(keys([[0, "up"], [0.22, "shock"]], t), t * 2.4, 1.2),
    hands: t => breathe(keys([[0, "stand"], [0.35, "hands"]], t), t, 0.7),
    ready: t => breathe(keys([[0, "stand"], [0.3, "ready"]], t), t * 1.5),
    talk: t => breathe(keys([[0, "stand"], [0.3, "point"], [1.3, "point"], [1.7, "stand"]], t), t),
    getup: t => keys([[0, "lie"], [0.5, "lie"], [1.0, "sit"], [1.35, "sit"], [1.7, "crouch"], [2.0, "kneel"], [2.3, "rise"], [2.65, "stand"]], t),
    lie: () => KEY.lie,
    sway(t) { const s = Math.sin(t * 7), c = Math.cos(t * 5.3); return P({ lean: s * 9, head: -s * 7, legs: [[24 + s * 4, -18 - s * 10], [-22 + s * 4, -16 + s * 10]], arms: [[74 + c * 20, 22], [-66 + s * 20, -14]] }); },
    flail(t) { const s = Math.sin(t * 9), c = Math.cos(t * 9); return P({ lean: 6 * s, head: -10, legs: [[34 + 26 * s, -46 + 24 * c], [-16 - 26 * s, -40 - 24 * c]], arms: [[128 + 30 * c, 24 + 16 * s], [-112 + 30 * s, -24 + 16 * c]], air: 1 }); },
    cane: t => breathe(KEY.cane, t * 0.8),
    caneTalk(t) { const p = breathe(keys([[0, "cane"], [0.4, "caneTalk"]], t), t * 0.8); p.arms[0][1] += Math.sin(t * 5) * 9; return p; }
  };

  // ---- 도트 찍기 -----------------------------------------------------------
  const N = 96, OX = 48, OY = 78; // 작업 칸 크기와 발끝 위치
  const mat = new Array(N * N), grp = new Int16Array(N * N), D = Math.PI / 180;
  const LX = 0.45, LY = -0.89; // 빛은 앞쪽 위에서
  let shiftX = 0, shiftY = 0;
  function cap(g, ramp, x0, y0, r0, x1, y1, r1, bias = 0) {
    x0 += shiftX; x1 += shiftX; y0 += shiftY; y1 += shiftY;
    const dx = x1 - x0, dy = y1 - y0, L = dx * dx + dy * dy || 1e-6, m = Math.max(r0, r1) + 2;
    for (let y = Math.max(0, Math.floor(Math.min(y0, y1) - m)); y <= Math.min(N - 1, Math.max(y0, y1) + m); y++) for (let x = Math.max(0, Math.floor(Math.min(x0, x1) - m)); x <= Math.min(N - 1, Math.max(x0, x1) + m); x++) {
      const px = x + 0.5, py = y + 0.5, t = Math.max(0, Math.min(1, ((px - x0) * dx + (py - y0) * dy) / L)), r = r0 + (r1 - r0) * t, ex = px - x0 - dx * t, ey = py - y0 - dy * t, d = Math.hypot(ex, ey), i = y * N + x;
      if (d <= r) {
        const v = (ex * LX + ey * LY) / r + bias;
        mat[i] = ramp[v > 0.62 ? 4 : v > 0.05 ? 3 : v > -0.5 ? 2 : 1]; grp[i] = g;
      } else if (d <= r + 0.85 && grp[i] && grp[i] !== g) mat[i] = ramp[0]; // 겹친 몸 사이의 선
    }
  }
  function bitmap(rows, look, face, cx, cy, ang) { // (cx, cy) 는 목, 머리를 돌려 찍는다
    const hair = C[look.hair], skin = C[look.skin || "skin"], h = rows.length, w = 15, bald = look.head === "elder", nx = 7, ny = 13.5;
    const f = FACES[face], c = Math.cos(-ang), s = Math.sin(-ang); cx += shiftX; cy += shiftY;
    for (let y = Math.max(0, Math.floor(cy - 22)); y < Math.min(N, cy + 14); y++) for (let x = Math.max(0, Math.floor(cx - 20)); x < Math.min(N, cx + 20); x++) {
      const ux = x + 0.5 - cx, uy = y + 0.5 - cy, bx = Math.floor(ux * c - uy * s + nx + 0.5), by = Math.floor(ux * s + uy * c + ny);
      if (bx < 0 || by < 0 || bx >= w || by >= h) continue;
      let ch = rows[by][bx];
      if (f && !bald && f[by] && ch !== ".") { const k = f[by][bx - 6]; if (k) ch = k; }
      if (!ch || ch === ".") continue;
      const i = y * N + x;
      mat[i] = ch >= "0" && ch <= "4" ? hair[+ch] : ch === "o" ? "#1A1020" : ch === "w" ? "#FFFFFF" : ch === "m" ? "#7A1E28" : skin["abcde".indexOf(ch)]; grp[i] = 90;
    }
  }
  function build(look, p, face) {
    mat.fill(null); grp.fill(0);
    const sk = C[look.skin || "skin"], top = C[look.top], leg = C[look.legs], shoe = C[look.shoe], R0 = p.rot * D;
    const go = (x, y, a, l) => [x + Math.sin(a) * l, y + Math.cos(a) * l];
    const A = a => a * D - R0; // 몸 전체가 돌면 모든 마디가 함께 돈다
    const up = Math.PI - p.lean * D - R0, hip = [0, 0], neck = go(0, 0, up, 14), chest = go(0, 0, up, 9.5), side = (pt, k) => [pt[0] + Math.cos(up) * k, pt[1] - Math.sin(up) * k];
    const legs = p.legs.map(([a, b], i) => { const h0 = side(hip, i ? -1 : 1.4), k = go(h0[0], h0[1], A(a), 10), f = go(k[0], k[1], A(a + b), 9.6); return { h: h0, k, f, t: A(a + b) + Math.PI / 2 }; });
    // 가장 낮은 곳이 땅에 닿게 맞춘다
    let low = Math.max(...legs.map(l => Math.max(l.f[1] + 2.4, go(l.f[0], l.f[1], l.t, 4)[1] + 1.6, l.k[1] + 2.6)), hip[1] + 4.2, chest[1] + 5);
    shiftX = OX; shiftY = OY - low - p.air;
    const arm = i => {
      const [a, b] = p.arms[i], g = i ? 30 : 10, s0 = side(go(0, 0, up, 12), i ? -2.2 : 2.6), e = go(s0[0], s0[1], A(a), 7.6), h = go(e[0], e[1], A(a + b), 6.8), w = look.wide ? 1.1 : 0, bias = i ? 0 : -0.35;
      const cuff = look.sleeve, mid = [s0[0] + (e[0] - s0[0]) * 0.75, s0[1] + (e[1] - s0[1]) * 0.75];
      cap(g, sk, h[0], h[1], 2.1, ...go(h[0], h[1], A(a + b), 1), 1.9, bias);
      if (cuff < 1) { cap(g, sk, ...s0, 2.3, ...e, 2, bias); cap(g, sk, ...e, 2, ...h, 1.8, bias); cap(g, top, ...s0, 3, ...mid, 2.9, bias); }
      else { cap(g, top, ...e, 2.2 + w, ...go(h[0], h[1], A(a + b), -1), 2.1 + w * 1.6, bias); cap(g, top, ...s0, 2.9, ...e, 2.3 + w, bias); }
      if (look.wrap) cap(g, C[look.wrap], ...go(h[0], h[1], A(a + b), -1.8), 2.1, ...h, 2.3, bias);
      return h;
    };
    const lg = i => {
      const l = legs[i], g = i ? 15 : 12, bias = i ? 0 : -0.45, toe = go(l.f[0], l.f[1], l.t, 3.6);
      cap(g, shoe, l.f[0], l.f[1] + 0.3, 2, ...toe, 1.6, bias + 0.15);
      cap(g, leg, ...l.h, 3.7, ...l.k, 2.9, bias); cap(g, leg, ...l.k, 2.9, l.f[0], l.f[1] - 1.2, 2.5, bias);
    };
    const far = arm(0);
    if (look.pack) cap(8, C[look.pack], ...side(go(0, 0, up, 4), 5.4), 3.4, ...side(go(0, 0, up, 10.5), 5.2), 3.2);
    lg(0); lg(1);
    if (look.robe) { const m = [(legs[0].f[0] + legs[1].f[0]) / 2, (legs[0].f[1] + legs[1].f[1]) / 2 - 2.2]; cap(20, leg, hip[0], hip[1], 4.8, ...m, 6.2); cap(20, [leg[0], leg[0], leg[1], leg[1], leg[2]], hip[0] + 2.4, hip[1] + 3, 0.6, m[0] + 3, m[1] + 4, 0.6); }
    cap(20, top, ...go(0, 0, up, 0.5), 4.1, ...chest, 5.1); cap(20, top, ...chest, 5.1, ...go(0, 0, up, 12.5), 3.4);
    cap(20, sk, ...go(0, 0, up, 12), 2.2, ...neck, 2.2, -0.6);
    if (look.tee) { const t = C[look.tee]; cap(20, t, ...side(go(0, 0, up, 12.2), -1.8), 1.9, ...side(go(0, 0, up, 7.5), -3.2), 0.8); }
    if (look.hood) { const t = C[look.hood]; cap(21, t, ...side(go(0, 0, up, 12), 3.6), 2.3, ...side(go(0, 0, up, 11.6), -1.5), 1.7, 0.25); cap(20, [t[0], t[0], t[1], t[1], t[1]], ...side(go(0, 0, up, 9.5), -2.6), 0.5, ...side(go(0, 0, up, 1), -2.6), 0.5); }
    if (look.belt) { const t = C[look.belt]; cap(22, t, ...side(go(0, 0, up, 1.8), 3.8), 1.3, ...side(go(0, 0, up, 1.4), -3.6), 1.3, 0.2); if (!look.robe) { cap(22, t, ...side(go(0, 0, up, 1), -2.6), 1, ...side(go(0, 0, up, -4.4), -3.4), 0.9); cap(22, t, ...side(go(0, 0, up, 1), -2.2), 1, ...side(go(0, 0, up, -3.6), -0.6), 0.9); } }
    bitmap(HEADS[look.head], look, face, ...go(neck[0], neck[1], up, 0.6), (p.lean + p.head) * D + R0);
    if (look.cane) { const t = C[look.cane], [a, b] = p.arms[1], s0 = side(go(0, 0, up, 12), -2.2), e = go(s0[0], s0[1], A(a), 7.6), h = go(e[0], e[1], A(a + b), 7); cap(29, t, h[0] + 0.6, h[1] - 7, 0.95, h[0] + 1.6, low - 1, 0.95); cap(29, t, h[0] + 0.6, h[1] - 8, 1.5, h[0] + 2.2, h[1] - 9, 1.6); }
    arm(1);
    if (p.phone) { const [a, b] = p.arms[1], s0 = side(go(0, 0, up, 12), -2.2), e = go(s0[0], s0[1], A(a), 7.6), h = go(e[0], e[1], A(a + b), 8.4); cap(40, ["#0D0B16", "#1C1A2C", "#9BE8FF", "#DFFBFF", "#FFFFFF"], h[0], h[1] + 1, 1.5, h[0] + 0.8, h[1] - 3, 1.5); }
  }
  const cache = new Map();
  function stamp(look, p, face) {
    build(LOOKS[look], p, face);
    const cv = document.createElement("canvas"); cv.width = cv.height = N;
    const g = cv.getContext("2d"), im = g.createImageData(N, N), put = (i, c) => { const v = rgb(c); im.data[i * 4] = v[0]; im.data[i * 4 + 1] = v[1]; im.data[i * 4 + 2] = v[2]; im.data[i * 4 + 3] = 255; };
    for (let i = 0; i < N * N; i++) {
      if (mat[i]) put(i, mat[i]);
      else { const x = i % N, y = (i / N) | 0; if ((x && mat[i - 1]) || (x < N - 1 && mat[i + 1]) || (y && mat[i - N]) || (y < N - 1 && mat[i + N])) put(i, "#150E1C"); }
    }
    g.putImageData(im, 0, 0);
    return cv;
  }
  // 1초 12장. 같은 장면은 다시 찍지 않고 꺼내 쓴다
  const CYCLE = { walk: STRIDE.walk / 12, run: STRIDE.run / 12 };
  function draw(g, look, anim, t, x, y, o = {}) {
    const q = CYCLE[anim] ? ((Math.floor(t / CYCLE[anim]) % 12) + 12) % 12 : Math.floor(t * 12), rot = Math.round((o.rot || 0) * 180 / Math.PI / 6) * 6, id = [look, anim, q, rot, o.face || "", o.phone ? 1 : 0].join();
    let im = cache.get(id);
    if (!im) {
      const p = Object.assign({}, ANIM[anim](CYCLE[anim] ? q * CYCLE[anim] + 0.01 : q / 12)); p.rot += rot; p.phone = o.phone;
      im = stamp(look, p, o.face);
      if (cache.size > 400) cache.delete(cache.keys().next().value);
      cache.set(id, im);
    }
    g.save(); g.translate(Math.round(x), Math.round(y)); if (o.flip) g.scale(-1, 1);
    g.drawImage(im, -OX, -OY); g.restore();
  }
  // 장로의 얼굴을 가까이서 본 모습. 먹물 로닌이 나이 든 모습이라 같은 먹색 옷을 입는다. 작은 인물과 같은 색과 빛을 쓴다
  let bust = null;
  function elderFace(g, x, y, t) {
    const open = Math.floor(t * 0.45 * 12) % 24 !== 0 ? 1 : 0;
    if (!bust) bust = [0, 1].map(o => bustFrame(o));
    g.drawImage(bust[open], Math.round(x - 80), Math.round(y - 104));
  }
  function bustFrame(open) {
    const W = 160, H = 170, m = new Array(W * H).fill(null), id = new Int16Array(W * H);
    // 타원 하나. 겹치는 곳에는 윤곽선을 넣는다
    const el = (k, r, cx, cy, rx, ry, bias = 0, line = 1) => {
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
        const ex = (x + 0.5 - cx) / rx, ey = (y + 0.5 - cy) / ry, d = Math.hypot(ex, ey), i = y * W + x;
        if (d <= 1) { const v = ex * LX + ey * LY + bias + ((x + y) % 2 ? 0.05 : -0.05); m[i] = r[v > 0.62 ? 4 : v > 0.12 ? 3 : v > -0.45 ? 2 : 1]; id[i] = k; }
        else if (line && (d - 1) * Math.min(rx, ry) <= 1.1 && id[i] && id[i] !== k) m[i] = r[0];
      }
    };
    const robe = C.ink, sk = C.skin, w = C.white, sand = C.white, dark = ["#150E1C", "#150E1C", "#1E1426", "#2A1C30", "#2A1C30"];
    el(1, robe, 80, 168, 74, 58); el(2, robe, 34, 158, 34, 40); el(3, robe, 126, 158, 34, 40);
    el(4, sand, 64, 132, 13, 26, -0.1); el(4, sand, 96, 132, 13, 26, 0.1);
    el(5, w, 80, 14, 9, 8); el(6, w, 80, 24, 6, 4, -0.5);                       // 상투
    el(7, w, 46, 62, 9, 17); el(7, w, 114, 62, 9, 17);                          // 옆머리
    el(8, sk, 45, 66, 6, 9, -0.2); el(8, sk, 115, 66, 6, 9);                    // 귀
    el(9, sk, 80, 56, 33, 35); el(9, sk, 80, 74, 29, 24, 0, 0);
    for (const y of [36, 41]) for (let x = 64; x < 97; x++) if (m[y * W + x]) m[(y + (Math.abs(x - 80) > 11 ? 1 : 0)) * W + x] = sk[2]; // 이마 주름
    el(10, w, 80, 104, 25, 30); el(10, w, 80, 126, 15, 26, 0, 0); el(10, w, 57, 88, 9, 18, 0, 0); el(10, w, 103, 88, 9, 18, 0, 0); // 수염
    for (let k = -3; k <= 3; k++) for (let y = 100; y < 148; y++) { const x = Math.round(80 + k * 6 * (1 - (y - 100) / 90)); if (id[y * W + x] === 10 && (y + k * 5) % 13 < 9) m[y * W + x] = w[k % 2 ? 2 : 4]; }
    el(11, dark, 80, 92, 7, 3.2); el(12, w, 69, 88, 13, 5.5, 0.15); el(12, w, 91, 88, 13, 5.5, 0.15);
    el(9, sk, 81, 72, 4, 10, 0.35, 0); el(9, sk, 80, 79, 7.5, 4, 0.1, 0); for (const x of [75, 76, 84, 85]) m[82 * W + x] = sk[1]; // 코
    for (const ex of [66, 94]) {
      if (open) { el(14, w, ex, 65, 7, 2.6, -0.2); el(15, dark, ex, 65, 2.6, 2.6); m[64 * W + ex + 1] = "#FFFFFF"; for (let x = ex - 8; x <= ex + 8; x++) m[(62 + (Math.abs(x - ex) > 5 ? 1 : 0)) * W + x] = sk[0]; }
      else for (let x = ex - 7; x <= ex + 7; x++) m[65 * W + x] = m[66 * W + x] = sk[0];
      for (let x = ex - 6; x <= ex + 6; x++) m[70 * W + x] = sk[2];
      el(16, w, ex, 56, 11, 3.6, 0.1); el(16, w, ex + (ex < 80 ? -10 : 10), 61, 3.5, 6, 0, 0); for (const k of [0, 2, 4]) m[(66 + k) * W + ex + (ex < 80 ? -11 : 11)] = sk[2];
    }
    const cv = document.createElement("canvas"); cv.width = W; cv.height = H;
    const g = cv.getContext("2d");
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const i = y * W + x, c = m[i] || ((x && m[i - 1]) || m[i + 1] || m[i - W] || m[i + W] ? "#150E1C" : null);
      if (c) { g.fillStyle = c; g.fillRect(x, y, 1, 1); }
    }
    return cv;
  }

  return { draw, elderFace, LOOKS, ANIM, STRIDE, C, N, stamp, KEY };
})();
