// 2D ARCADE FIGHT — 픽셀 이펙트 레이어
// 이펙트를 작은 캔버스에 계단 모양으로 그린 뒤 정수 배율로 확대한다. 곡선과 빗금의 가장자리가 흐려지지 않는다.
// pen은 이펙트에 필요한 만큼만 캔버스 2D와 같은 이름의 함수를 갖춘 그리기 도구다 (글자, 그림, 그라데이션은 없다).
window.PIXEL = (() => {
  const TAU = Math.PI * 2, MAX_SEG = 48;

  function makePen() {
    const cv = document.createElement("canvas"), g = cv.getContext("2d");
    let m = [1, 0, 0, 1, 0, 0], stack = [], path = [], box = null;
    const pen = { globalAlpha: 1, fillStyle: "#FFFFFF", strokeStyle: "#FFFFFF", lineWidth: 1 };
    const at = (x, y) => [m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]];

    function put(x0, y0, x1, y1) {
      x0 = Math.max(0, x0); y0 = Math.max(0, y0); x1 = Math.min(cv.width, x1); y1 = Math.min(cv.height, y1);
      if (x1 <= x0 || y1 <= y0) return;
      g.fillRect(x0, y0, x1 - x0, y1 - y0);
      if (!box) box = [x0, y0, x1, y1];
      else { if (x0 < box[0]) box[0] = x0; if (y0 < box[1]) box[1] = y0; if (x1 > box[2]) box[2] = x1; if (y1 > box[3]) box[3] = y1; }
    }
    const ink = color => { g.globalAlpha = Math.max(0, Math.min(1, pen.globalAlpha)); g.fillStyle = color; };

    // 도형들을 가로줄로 나누어 칠한다. 겹친 부분은 한 번만 칠해 반투명한 선의 이음매가 진해지지 않는다
    function raster(polys, color) {
      const rows = new Map();
      for (const p of polys) {
        let lo = Infinity, hi = -Infinity;
        for (const q of p) { if (q[1] < lo) lo = q[1]; if (q[1] > hi) hi = q[1]; }
        if (!(hi - lo < 1e5)) continue;
        const y0 = Math.max(0, Math.ceil(lo - 0.5)), y1 = Math.min(cv.height, Math.ceil(hi - 0.5));
        for (let y = y0; y < y1; y++) {
          const c = y + 0.5, xs = [];
          for (let i = 0, j = p.length - 1; i < p.length; j = i++) {
            const a = p[j], b = p[i];
            if ((a[1] <= c) !== (b[1] <= c)) xs.push(a[0] + (c - a[1]) * (b[0] - a[0]) / (b[1] - a[1]));
          }
          xs.sort((u, v) => u - v);
          let row = rows.get(y);
          if (!row) rows.set(y, row = []);
          for (let i = 0; i + 1 < xs.length; i += 2) { const l = Math.round(xs[i]), r = Math.round(xs[i + 1]); if (r > l) row.push([l, r]); }
        }
      }
      ink(color);
      for (const [y, row] of rows) {
        row.sort((u, v) => u[0] - v[0]);
        let l = null, r = 0;
        for (const s of row) {
          if (l === null) { l = s[0]; r = s[1]; }
          else if (s[0] <= r) r = Math.max(r, s[1]);
          else { put(l, y, r, y + 1); l = s[0]; r = s[1]; }
        }
        if (l !== null) put(l, y, r, y + 1);
      }
    }

    Object.assign(pen, {
      save() { stack.push([m, pen.globalAlpha, pen.fillStyle, pen.strokeStyle, pen.lineWidth]); },
      restore() { const s = stack.pop(); if (s) [m, pen.globalAlpha, pen.fillStyle, pen.strokeStyle, pen.lineWidth] = s; },
      setTransform(a, b, c, d, e, f) { m = [a, b, c, d, e, f]; },
      translate(x, y) { const p = at(x, y); m = [m[0], m[1], m[2], m[3], p[0], p[1]]; },
      scale(x, y) { m = [m[0] * x, m[1] * x, m[2] * y, m[3] * y, m[4], m[5]]; },
      rotate(r) { const c = Math.cos(r), s = Math.sin(r); m = [m[0] * c + m[2] * s, m[1] * c + m[3] * s, m[2] * c - m[0] * s, m[3] * c - m[1] * s, m[4], m[5]]; },
      beginPath() { path = []; },
      moveTo(x, y) { path.push([at(x, y)]); },
      lineTo(x, y) { if (path.length) path[path.length - 1].push(at(x, y)); else pen.moveTo(x, y); },
      closePath() { const p = path[path.length - 1]; if (p && p.length) p.push(p[0]); },
      ellipse(cx, cy, rx, ry, rot, a0, a1, ccw = false) {
        let d = ccw ? a0 - a1 : a1 - a0;
        d = d >= TAU ? TAU : ((d % TAU) + TAU) % TAU;
        const big = Math.max(rx, ry) * Math.hypot(m[0], m[1]), n = Math.max(6, Math.min(MAX_SEG, Math.ceil(big * d / 3)));
        const c = Math.cos(rot), s = Math.sin(rot);
        for (let i = 0; i <= n; i++) {
          const t = a0 + (ccw ? -d : d) * i / n, x = Math.cos(t) * rx, y = Math.sin(t) * ry;
          pen.lineTo(cx + x * c - y * s, cy + x * s + y * c);
        }
      },
      arc(cx, cy, r, a0, a1, ccw) { pen.ellipse(cx, cy, r, r, 0, a0, a1, ccw); },
      fill() { raster(path, pen.fillStyle); },
      stroke() {
        const half = Math.max(1.1, pen.lineWidth * Math.sqrt(Math.abs(m[0] * m[3] - m[1] * m[2]))) / 2, quads = [];
        for (const p of path) for (let i = 1; i < p.length; i++) {
          const [ax, ay] = p[i - 1], [bx, by] = p[i], len = Math.hypot(bx - ax, by - ay);
          if (len < 1e-3) continue;
          const ux = (bx - ax) / len * half, uy = (by - ay) / len * half, e = 0.35; // 꺾이는 곳이 벌어지지 않게 조금 늘인다
          quads.push([[ax - ux * e - uy, ay - uy * e + ux], [bx + ux * e - uy, by + uy * e + ux], [bx + ux * e + uy, by + uy * e - ux], [ax - ux * e + uy, ay - uy * e - ux]]);
        }
        raster(quads, pen.strokeStyle);
      },
      fillRect(x, y, w, h) {
        if (!w || !h) return;
        const a = at(x, y), c = at(x + w, y + h);
        if (Math.abs(m[1]) + Math.abs(m[2]) < 1e-6) { // 기울지 않은 네모: 적어도 한 칸은 칠한다
          const x0 = Math.round(Math.min(a[0], c[0])), y0 = Math.round(Math.min(a[1], c[1]));
          ink(pen.fillStyle);
          put(x0, y0, Math.max(x0 + 1, Math.round(Math.max(a[0], c[0]))), Math.max(y0 + 1, Math.round(Math.max(a[1], c[1]))));
        } else raster([[a, at(x + w, y), c, at(x, y + h)]], pen.fillStyle);
      },
      // 레이어 관리 (캔버스에는 없는 함수)
      begin(w, h, t) {
        if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; box = null; }
        m = t.slice(); stack = []; path = []; pen.globalAlpha = 1;
      },
      flush(ctx, cell, mode) {
        if (!box) return;
        const [x0, y0, x1, y1] = box, w = x1 - x0, h = y1 - y0;
        ctx.save();
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.globalAlpha = 1; ctx.imageSmoothingEnabled = false; ctx.globalCompositeOperation = mode;
        ctx.drawImage(cv, x0, y0, w, h, x0 * cell, y0 * cell, w * cell, h * cell);
        ctx.restore();
        g.clearRect(x0, y0, w, h);
        box = null;
      }
    });
    return pen;
  }

  // solid: 연기, 먹물, 얼음처럼 가리는 것 / glow: 불꽃, 번개, 섬광처럼 빛나는 것 (가산 합성)
  const solid = makePen(), glow = makePen();
  let cell = 2;
  // 화면의 (ox, oy)가 원점이고 zoom배로 그리는 좌표계를 두 레이어에 맞춘다
  function begin(W, H, ox, oy, zoom, size) {
    cell = size;
    const k = zoom / cell;
    for (const p of [solid, glow]) p.begin(Math.ceil(W / cell), Math.ceil(H / cell), [k, 0, 0, k, ox / cell, oy / cell]);
  }
  function flush(ctx) { solid.flush(ctx, cell, "source-over"); glow.flush(ctx, cell, "lighter"); }
  const cellSize = scale => Math.max(VISUAL.pixel.min, Math.round(VISUAL.pixel.art * scale));

  // ---- 배경 톤 ----------------------------------------------------------------
  const toneOf = id => Object.assign({}, VISUAL.background, VISUAL.background.stages[id]);
  function paintTone(g, w, h, t) {
    const grey = Math.round(t.brightness * 255);
    for (const [mode, alpha, color] of [["saturation", 1 - t.saturation, "#808080"], ["color", t.tint, t.tintColor], ["multiply", 1, `rgb(${grey},${grey},${grey})`]]) {
      g.globalCompositeOperation = mode; g.globalAlpha = alpha; g.fillStyle = color; g.fillRect(0, 0, w, h);
    }
    g.globalCompositeOperation = "source-over"; g.globalAlpha = 1;
  }
  // 그림마다 한 번만 만들어 다시 쓴다. 큰 그림이라 최근 두 장만 남긴다
  const arts = new Map(), stages = new Map();
  function toneImage(img, id) {
    const key = `${img.src}|${id}`;
    let cv = arts.get(key);
    if (cv) return cv;
    cv = document.createElement("canvas"); cv.width = img.naturalWidth; cv.height = img.naturalHeight;
    const g = cv.getContext("2d");
    g.drawImage(img, 0, 0); paintTone(g, cv.width, cv.height, toneOf(id));
    if (arts.size >= 2) arts.delete(arts.keys().next().value);
    arts.set(key, cv);
    return cv;
  }
  // 바닥처럼 코드로 칠하는 색도 같은 톤으로 바꾼다
  function toneColor(hex, t) {
    const mix = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k), rgb = s => [1, 3, 5].map(i => parseInt(s.slice(i, i + 2), 16));
    const lum = c => 0.3 * c[0] + 0.59 * c[1] + 0.11 * c[2];
    let c = rgb(hex); const l = lum(c), tc = rgb(t.tintColor), d = l - lum(tc);
    c = mix(mix(c, [l, l, l], 1 - t.saturation), tc.map(v => v + d), t.tint).map(v => Math.max(0, Math.min(255, Math.round(v * t.brightness))));
    return `#${c.map(v => v.toString(16).padStart(2, "0")).join("")}`;
  }
  function toneStage(st) {
    if (!stages.has(st.id)) { const t = toneOf(st.id); stages.set(st.id, Object.assign({}, st, { floor: toneColor(st.floor, t), plank: toneColor(st.plank, t), accent: toneColor(st.accent, t) })); }
    return stages.get(st.id);
  }

  // ---- 픽셀 글자 ----------------------------------------------------------------
  // 숫자와 영문을 도트 글꼴의 원래 크기(12px)로 찍고 외곽선과 그림자를 두른 그림. 그릴 때 정수 배율로 키운다
  const texts = new Map(), FONT = '700 12px "HudPixel"';
  let fontReady = false;
  if (document.fonts && document.fonts.load) document.fonts.load(FONT, "A1").then(f => { fontReady = f.length > 0; }, () => {});
  function textSprite(text, color) {
    if (!fontReady || /[^\x20-\x7e]/.test(text)) return null;
    const key = `${color}|${text}`;
    let cv = texts.get(key);
    if (cv) return cv;
    cv = document.createElement("canvas");
    const g = cv.getContext("2d", { willReadFrequently: true });
    g.font = FONT;
    const w = Math.ceil(g.measureText(text).width) + 4, h = 17;
    cv.width = w; cv.height = h;
    g.font = FONT; g.textBaseline = "alphabetic"; g.fillStyle = "#FFFFFF"; g.fillText(text, 2, 12);
    const src = g.getImageData(0, 0, w, h).data, on = (x, y) => x >= 0 && y >= 0 && x < w && y < h && src[(y * w + x) * 4 + 3] > 110;
    g.clearRect(0, 0, w, h);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      if (on(x, y)) g.fillStyle = color;
      else {
        let near = on(x - 1, y - 2) || on(x, y - 2); // 아래쪽 그림자
        for (let j = -1; j <= 1 && !near; j++) for (let i = -1; i <= 1; i++) if (on(x + i, y + j)) { near = true; break; }
        if (!near) continue;
        g.fillStyle = VISUAL.popup.outline;
      }
      g.fillRect(x, y, 1, 1);
    }
    if (texts.size >= 160) texts.delete(texts.keys().next().value);
    texts.set(key, cv);
    return cv;
  }

  return { solid, glow, begin, flush, cellSize, textSprite, toneImage, toneStage, toneColor };
})();
