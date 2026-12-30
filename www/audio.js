// 16-Bit Retro SFX Synthesizer (Web Audio API) + Custom BGM Controller
window.AUDIO = (() => {
  let ctx = null;
  let bgm = null;
  let bgmMuted = false;
  let sfxMuted = false;
  const BGM_VOL = 0.14;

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
    bgm = new Audio("assets/audio/custom_bgm.mp3");
    bgm.loop = true;
    bgm.volume = bgmMuted ? 0 : BGM_VOL;
  }

  function unlockAndPlayBGM() {
    ensureCtx();
    if (bgm && !bgmMuted && bgm.paused) {
      bgm.volume = BGM_VOL;
      bgm.play().catch(() => {});
    }
  }

  function toggleBGM() {
    bgmMuted = !bgmMuted;
    if (bgm) {
      bgm.volume = bgmMuted ? 0 : BGM_VOL;
      if (bgmMuted) bgm.pause();
      else bgm.play().catch(() => {});
    }
    return bgmMuted;
  }

  function toggleSFX() {
    sfxMuted = !sfxMuted;
    return sfxMuted;
  }

  function playTone(freq, endFreq, dur, type = "square", vol = 0.18, noise = false) {
    if (sfxMuted) return;
    ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    const jitter = 0.92 + Math.random() * 0.16;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(vol, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + dur);
    gain.connect(ctx.destination);

    if (noise) {
      const len = Math.floor(ctx.sampleRate * dur);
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
    osc.stop(now + dur + 0.01);
  }

  function sfx(name) {
    if (sfxMuted) return;
    switch (name) {
      case "PunchLight": playTone(260, 90, 0.09, "square", 0.16); playTone(900, 300, 0.06, "sawtooth", 0.12, true); break;
      case "PunchHeavy": playTone(180, 48, 0.18, "sawtooth", 0.24); playTone(600, 140, 0.14, "square", 0.18, true); break;
      case "Guard":      playTone(420, 220, 0.09, "triangle", 0.18); break;
      case "Parry":      playTone(1180, 1760, 0.16, "triangle", 0.24); playTone(880, 1320, 0.22, "sine", 0.18); break;
      case "GuardBreak": playTone(320, 70, 0.22, "sawtooth", 0.24, true); break;
      case "Dash":       playTone(720, 240, 0.10, "sine", 0.12, true); break;
      case "Jump":       playTone(240, 560, 0.11, "square", 0.12); break;
      case "Ultimate":   playTone(140, 42, 0.36, "sawtooth", 0.26); playTone(880, 220, 0.28, "square", 0.16, true); break;
      case "KO":         playTone(120, 32, 0.45, "sawtooth", 0.30); playTone(400, 80, 0.35, "square", 0.22, true); break;
      case "Coin":       playTone(988, 1318, 0.12, "square", 0.14); break;
      case "Click":      playTone(620, 440, 0.045, "square", 0.09); break;
      case "BossWarn":   playTone(760, 520, 0.16, "sawtooth", 0.20); break;
      case "Fight":      playTone(523, 784, 0.20, "square", 0.18); break;
    }
  }

  return { init, unlockAndPlayBGM, toggleBGM, toggleSFX, sfx, isBGMMuted: () => bgmMuted, isSFXMuted: () => sfxMuted };
})();
