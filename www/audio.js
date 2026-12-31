// 16-Bit Retro SFX Synthesizer (Web Audio API) + Custom BGM Controller (Volume Sliders Supported)
window.AUDIO = (() => {
  let ctx = null;
  let bgm = null;
  let bgmMuted = false;
  let sfxMuted = false;
  let bgmVol = 0.14; // 0.0 ~ 1.0
  let sfxVol = 1.0;  // 0.0 ~ 1.0

  function ensureCtx() {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) ctx = new AC();
    }
    if (ctx && ctx.state === "suspended") ctx.resume().catch(() => {});
  }

  function init(saved) {
    bgmMuted = !!saved.bgmMuted;
    sfxMuted = !!saved.sfxMuted;
    bgmVol = typeof saved.bgmVol === "number" ? Math.max(0, Math.min(1, saved.bgmVol / 100)) : 0.14;
    sfxVol = typeof saved.sfxVol === "number" ? Math.max(0, Math.min(1, saved.sfxVol / 100)) : 1.0;
    bgm = new Audio("assets/audio/custom_bgm.mp3");
    bgm.loop = true;
    bgm.volume = bgmMuted ? 0 : bgmVol;
  }

  function setBGMVolume(pct) {
    bgmVol = Math.max(0, Math.min(1, pct / 100));
    if (bgm && !bgmMuted) bgm.volume = bgmVol;
  }

  function setSFXVolume(pct) {
    sfxVol = Math.max(0, Math.min(1, pct / 100));
  }

  function unlockAndPlayBGM() {
    ensureCtx();
    if (bgm && !bgmMuted && bgm.paused) {
      bgm.volume = bgmVol;
      bgm.play().catch(() => {});
    }
  }

  function toggleBGM() {
    bgmMuted = !bgmMuted;
    if (bgm) {
      bgm.volume = bgmMuted ? 0 : bgmVol;
      if (bgmMuted) bgm.pause();
      else bgm.play().catch(() => {});
    }
    return bgmMuted;
  }

  // Stops the music while the app is in the background
  let resumeBGM = false;
  function setHidden(hidden) {
    if (!bgm) return;
    if (hidden) { resumeBGM = !bgm.paused; bgm.pause(); }
    else if (resumeBGM && !bgmMuted) { resumeBGM = false; bgm.play().catch(() => {}); }
  }

  function toggleSFX() {
    sfxMuted = !sfxMuted;
    return sfxMuted;
  }

  function playTone(freq, endFreq, dur, type = "square", vol = 0.18, noise = false, delay = 0) {
    if (sfxMuted || sfxVol <= 0.001) return;
    ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime + delay;
    const jitter = 0.94 + Math.random() * 0.12;
    const effVol = Math.max(0.001, vol * sfxVol);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(effVol, now + 0.006);
    gain.gain.exponentialRampToValueAtTime(0.001, now + dur);
    gain.connect(ctx.destination);

    if (noise) {
      const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const ch = buf.getChannelData(0);
      for (let i = 0; i < len; i++) ch[i] = (Math.random() * 2 - 1) * (1 - i / len);
      const src = ctx.createBufferSource();
      src.buffer = buf;
      const filter = ctx.createBiquadFilter();
      filter.type = "bandpass";
      filter.frequency.setValueAtTime(freq * jitter, now);
      src.connect(filter);
      filter.connect(gain);
      src.start(now);
      return;
    }

    const osc = ctx.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(freq * jitter, now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(30, endFreq * jitter), now + dur);
    osc.connect(gain);
    osc.start(now);
    osc.stop(now + dur + 0.02);
  }

  function sfx(name) {
    if (sfxMuted || sfxVol <= 0.001) return;
    switch (name) {
      case "Whoosh":
        playTone(1500, 700, 0.07, "sine", 0.10, true);
        break;
      case "WhooshHeavy":
        playTone(900, 380, 0.13, "sine", 0.15, true);
        break;
      case "PunchLight":
        playTone(280, 95, 0.09, "square", 0.16);
        playTone(920, 320, 0.06, "sawtooth", 0.12, true);
        break;
      case "PunchHeavy":
        playTone(190, 46, 0.19, "sawtooth", 0.24);
        playTone(640, 140, 0.14, "square", 0.18, true);
        break;
      case "Crit":
        playTone(220, 50, 0.22, "sawtooth", 0.26);
        playTone(1040, 1560, 0.12, "triangle", 0.20, false, 0.02);
        playTone(760, 180, 0.16, "square", 0.18, true);
        break;
      case "Guard":
        playTone(440, 220, 0.09, "triangle", 0.18);
        break;
      case "Parry":
        playTone(1180, 1760, 0.16, "triangle", 0.25);
        playTone(880, 1320, 0.22, "sine", 0.20, false, 0.03);
        break;
      case "GuardBreak":
        playTone(320, 65, 0.24, "sawtooth", 0.25, true);
        playTone(180, 55, 0.20, "square", 0.18);
        break;
      case "Dash":
        playTone(760, 240, 0.10, "sine", 0.13, true);
        break;
      case "Jump":
        playTone(240, 580, 0.11, "square", 0.12);
        break;
      case "Land":
        playTone(110, 48, 0.07, "triangle", 0.10, true);
        break;
      case "SuperFlash":
        playTone(523, 1046, 0.18, "triangle", 0.22);
        playTone(784, 1568, 0.24, "sine", 0.20, false, 0.05);
        break;
      case "Ultimate":
        playTone(150, 40, 0.38, "sawtooth", 0.27);
        playTone(900, 200, 0.30, "square", 0.18, true);
        break;
      case "KO":
        playTone(125, 30, 0.48, "sawtooth", 0.30);
        playTone(420, 75, 0.36, "square", 0.22, true);
        break;
      case "Coin":
        playTone(988, 1318, 0.10, "square", 0.14);
        playTone(1318, 1568, 0.12, "square", 0.12, false, 0.07);
        break;
      case "Victory":
        playTone(523, 523, 0.11, "square", 0.15, false, 0.00);
        playTone(659, 659, 0.11, "square", 0.15, false, 0.10);
        playTone(784, 784, 0.12, "square", 0.16, false, 0.20);
        playTone(1046, 1046, 0.28, "square", 0.18, false, 0.31);
        break;
      case "Click":
        playTone(620, 440, 0.045, "square", 0.09);
        break;
      case "BossWarn":
        playTone(760, 520, 0.16, "sawtooth", 0.20);
        playTone(760, 520, 0.16, "sawtooth", 0.18, false, 0.18);
        break;
      case "Fight":
        playTone(523, 784, 0.18, "square", 0.18);
        playTone(784, 1046, 0.22, "square", 0.16, false, 0.12);
        break;
    }
  }

  return {
    init, unlockAndPlayBGM, toggleBGM, toggleSFX, setBGMVolume, setSFXVolume, setHidden, sfx,
    isBGMMuted: () => bgmMuted, isSFXMuted: () => sfxMuted
  };
})();
