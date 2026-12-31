// Game audio: recorded SFX + three looping BGM tracks (Web Audio API).
// The built-in synthesizer below stays as a fallback when a sound file cannot be loaded.
window.AUDIO = (() => {
  // sec: exact loop length. Some decoders keep the MP3 padding, which would leave a gap in the loop.
  const TRACKS = {
    lobby: { src: "assets/audio/bgm/lobby.mp3", sec: 46.4516, gain: 1.10 },
    fight: { src: "assets/audio/bgm/fight.mp3", sec: 46.8293, gain: 1.00 },
    boss: { src: "assets/audio/bgm/boss.mp3", sec: 53.3333, gain: 1.01 },
    story: { src: "assets/audio/bgm/story.mp3", sec: 41.7391, gain: 1.25 } // the ordinary day in the opening
  };
  const SFX_NAMES = ["Whoosh", "WhooshHeavy", "PunchLight", "PunchHeavy", "Crit", "Guard", "Parry", "GuardBreak", "Dash", "Jump", "Land", "SuperFlash", "Ultimate", "KO", "Coin", "Victory", "Click", "BossWarn", "Fight",
    // Skills
    "Beam", "Flame", "Bolt", "Ice", "Slash", "Blink", "Explosion",
    // Moves
    "Grab", "Throw", "Uppercut", "Kick", "Slide", "WallHit", "GetUp", "Taunt", "Charge", "Clash",
    // Match state
    "Step", "BodyFall", "UltReady", "LowHP", "Combo", "Heal", "PowerUp", "BossRoar", "WaveClear", "Defeat", "Achievement", "Tick", "VS",
    // Menus and dialogue
    "Open", "Close", "Buy", "Equip", "Denied", "Type", "Search", "MatchFound",
    // Opening cinematic
    "PhoneAlert", "Siren", "Jet", "Quake", "Fall", "Glitch", "Wake",
    // Stage gimmicks
    "GkWarn", "GkLantern", "GkThunder", "GkLava", "GkTrain", "GkVoid", "GkBoom", "GkWind"];
  const VOICE_NAMES = ["Round1", "Round2", "RoundFinal", "Fight", "KO", "Perfect", "YouWin", "YouLose", "TimeOver", "Boss", "WaveClear", "Combo"];
  const VOICE_GAIN = 0.8;
  const VOICE_OVERLAP = 0.3;  // the next line may start over the echo of the last one (seconds)
  const VOICE_MAX_WAIT = 4;   // drop lines that would come too late to make sense (seconds)
  // Repeated combat sounds vary slightly in pitch so they do not feel mechanical
  const VARIED = new Set(["Whoosh", "WhooshHeavy", "PunchLight", "PunchHeavy", "Guard", "Dash", "Jump", "Land", "Step", "Slash", "Kick", "BodyFall", "Type"]);
  const SFX_GAIN = 0.6;
  const FADE = 0.35;
  const AMB_SEC = 12;     // loop length of every ambience file
  const AMB_GAIN = 0.32;  // stays under the music
  const DUCKS = { Victory: 2.2, Defeat: 2.4, KO: 1.1, WaveClear: 1.2, BossRoar: 1.6 }; // music dips for these (seconds)

  let ctx = null;
  let bgmGain = null;
  let duckGain = null;
  let bgmMuted = false;
  let sfxMuted = false;
  let bgmVol = 0.14; // 0.0 ~ 1.0
  let sfxVol = 1.0;  // 0.0 ~ 1.0
  let track = "lobby"; // the track the game wants
  let playing = null;  // { name, stop(), setVol() }
  let hidden = false;
  let ambience = null; // stage id the game wants, or null
  let ambNode = null;  // { name, g, src }
  const live = new Set();
  const voiceBuf = {};
  let voiceOn = true;
  let voiceEnd = 0;       // when the announcer is free again (context time)
  let voices = [];
  const ambBuf = {};
  const bgmBuf = {};
  const sfxBuf = {};

  async function loadBuffer(url) {
    const res = await fetch(url);
    const data = await res.arrayBuffer();
    // The callback form also works on older iOS WebViews
    return new Promise((ok, no) => ctx.decodeAudioData(data, ok, no));
  }

  function ensureCtx() {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      ctx = new AC();
      bgmGain = ctx.createGain();
      bgmGain.gain.value = bgmMuted ? 0 : bgmVol;
      duckGain = ctx.createGain();
      bgmGain.connect(duckGain);
      duckGain.connect(ctx.destination);
      for (const n of SFX_NAMES) loadBuffer(`assets/audio/sfx/${n}.wav`).then(b => { sfxBuf[n] = b; }).catch(() => {});
      for (const n of VOICE_NAMES) loadBuffer(`assets/audio/voice/${n}.wav`).then(b => { voiceBuf[n] = b; }).catch(() => {});
    }
    if (!hidden && ctx.state !== "running") ctx.resume().catch(() => {});
  }

  function init(saved) {
    bgmMuted = !!saved.bgmMuted;
    sfxMuted = !!saved.sfxMuted;
    voiceOn = saved.announcer !== false;
    bgmVol = typeof saved.bgmVol === "number" ? Math.max(0, Math.min(1, saved.bgmVol / 100)) : 0.14;
    sfxVol = typeof saved.sfxVol === "number" ? Math.max(0, Math.min(1, saved.sfxVol / 100)) : 1.0;
  }

  function applyBGMVolume() {
    const v = bgmMuted ? 0 : bgmVol;
    if (bgmGain) bgmGain.gain.value = v;
    if (playing && playing.setVol) playing.setVol(v);
  }

  function setBGMVolume(pct) {
    bgmVol = Math.max(0, Math.min(1, pct / 100));
    applyBGMVolume();
  }

  function setSFXVolume(pct) {
    sfxVol = Math.max(0, Math.min(1, pct / 100));
    applyAmbienceVolume();
  }

  // Quiet stage background sound; follows the SFX volume. Safe to call every frame.
  function setAmbience(name) {
    if (name === ambience) return;
    ambience = name;
    syncAmbience();
  }

  function applyAmbienceVolume() {
    if (ambNode) ambNode.g.gain.setTargetAtTime(sfxMuted ? 0 : AMB_GAIN * sfxVol, ctx.currentTime, 0.25);
  }

  function syncAmbience() {
    if (!ctx || (ambNode ? ambNode.name : null) === ambience) return;
    if (ambNode) {
      ambNode.g.gain.setTargetAtTime(0, ctx.currentTime, 0.15);
      ambNode.src.stop(ctx.currentTime + 0.9);
      ambNode = null;
    }
    const name = ambience;
    if (!name) return;
    if (!ambBuf[name]) ambBuf[name] = loadBuffer(`assets/audio/ambience/${name}.mp3`);
    ambBuf[name].then(buf => {
      if (ambience !== name || ambNode) return;
      const src = ctx.createBufferSource(), g = ctx.createGain();
      src.buffer = buf; src.loop = true;
      trimLoop(src, AMB_SEC);
      g.gain.value = 0;
      src.connect(g); g.connect(ctx.destination);
      src.start(0, src.loopStart);
      ambNode = { name, src, g };
      applyAmbienceVolume();
    }).catch(() => {});
  }

  // Lowers the music for a moment so a big sound comes through
  function duck(sec) {
    if (!duckGain) return;
    const now = ctx.currentTime;
    duckGain.gain.cancelScheduledValues(now);
    duckGain.gain.setTargetAtTime(0.35, now, 0.03);
    duckGain.gain.setTargetAtTime(1, now + sec, 0.35);
  }

  function trimLoop(src, sec) {
    if (src.buffer.duration - sec <= 0.01) return;
    src.loopStart = Math.min(1105 / 44100, src.buffer.duration - sec);
    src.loopEnd = src.loopStart + sec;
  }

  function startBuffer(name, buf) {
    const def = TRACKS[name];
    const src = ctx.createBufferSource();
    const g = ctx.createGain();
    src.buffer = buf;
    src.loop = true;
    trimLoop(src, def.sec);
    g.gain.value = def.gain;
    src.connect(g);
    g.connect(bgmGain);
    src.start(0, src.loopStart);
    playing = {
      name,
      stop() {
        const now = ctx.currentTime;
        g.gain.setValueAtTime(def.gain, now);
        g.gain.linearRampToValueAtTime(0, now + FADE);
        src.stop(now + FADE + 0.02);
      }
    };
  }

  // Used when fetch is not available (for example index.html opened directly from disk)
  function startElement(name) {
    const el = new Audio(TRACKS[name].src);
    el.loop = true;
    const setVol = v => { el.volume = Math.min(1, v * TRACKS[name].gain); };
    setVol(bgmMuted ? 0 : bgmVol);
    if (!hidden) el.play().catch(() => {});
    playing = { name, el, setVol, stop() { el.pause(); } };
  }

  function syncTrack() {
    if (!ctx || (playing && playing.name === track)) return;
    if (playing) { playing.stop(); playing = null; }
    const name = track;
    if (name === "none") return;
    const begin = fn => { if (track === name && !playing) fn(); };
    if (!bgmBuf[name]) bgmBuf[name] = loadBuffer(TRACKS[name].src);
    bgmBuf[name].then(b => begin(() => startBuffer(name, b)), () => begin(() => startElement(name)));
  }

  // Safe to call every frame
  function setTrack(name) {
    // "none" is silence, used for dramatic pauses
    if (name === track || (name !== "none" && !TRACKS[name])) return;
    track = name;
    syncTrack();
  }

  // Browsers only allow sound after a key press or touch
  function unlockAndPlayBGM() {
    ensureCtx();
    if (!ambNode) syncAmbience();
    if (!playing) syncTrack();
    else if (playing.el && playing.el.paused && !hidden) playing.el.play().catch(() => {});
  }

  function toggleBGM() {
    bgmMuted = !bgmMuted;
    applyBGMVolume();
    if (!bgmMuted) unlockAndPlayBGM();
    return bgmMuted;
  }

  // Stops all sound while the app is in the background
  function setHidden(h) {
    hidden = h;
    if (!ctx) return;
    if (h) {
      ctx.suspend().catch(() => {});
      if (playing && playing.el) playing.el.pause();
    } else {
      ctx.resume().catch(() => {});
      if (playing && playing.el) playing.el.play().catch(() => {});
    }
  }

  function toggleSFX() {
    sfxMuted = !sfxMuted;
    applyAmbienceVolume();
    return sfxMuted;
  }

  // Cuts long sounds short, for example when the opening is skipped
  function stopSFX() {
    for (const s of live) s.stop();
    live.clear();
  }

  function playSample(name, rate, vol) {
    const src = ctx.createBufferSource();
    const g = ctx.createGain();
    src.buffer = sfxBuf[name];
    src.playbackRate.value = rate * (VARIED.has(name) ? 0.97 + Math.random() * 0.06 : 1);
    g.gain.value = SFX_GAIN * sfxVol * vol;
    src.connect(g);
    g.connect(ctx.destination);
    live.add(src);
    src.onended = () => live.delete(src);
    src.start();
    if (DUCKS[name]) duck(DUCKS[name]);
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

  // Announcer: lines are spoken one after another, never on top of each other.
  // idleOnly lines are skipped while another line is being spoken.
  function say(name, idleOnly = false) {
    if (!voiceOn || sfxMuted || sfxVol <= 0.001 || hidden) return;
    ensureCtx();
    const buf = voiceBuf[name];
    if (!ctx || !buf) return;
    const now = ctx.currentTime, at = Math.max(now, voiceEnd);
    if ((idleOnly && at > now) || at - now > VOICE_MAX_WAIT) return;
    const src = ctx.createBufferSource(), g = ctx.createGain();
    src.buffer = buf;
    g.gain.value = VOICE_GAIN * sfxVol;
    src.connect(g);
    g.connect(ctx.destination);
    voices.push(src);
    src.onended = () => { voices = voices.filter(v => v !== src); };
    src.start(at);
    voiceEnd = at + Math.max(0.3, buf.duration - VOICE_OVERLAP);
  }

  function hushVoice() {
    for (const v of voices) v.stop();
    voices = [];
    voiceEnd = 0;
  }

  function setVoice(on) {
    voiceOn = on;
    if (!on) hushVoice();
  }

  function sfx(name, { rate = 1, vol = 1 } = {}) {
    if (sfxMuted || sfxVol <= 0.001 || hidden) return;
    ensureCtx();
    if (ctx && sfxBuf[name]) { playSample(name, rate, vol); return; }
    switch (name) {
      case "Whoosh":
        playTone(1500, 700, 0.07, "sine", 0.10, true);
        break;
      case "Throw": case "Blink": case "Slide": case "Fall": case "Jet":
      case "WhooshHeavy":
        playTone(900, 380, 0.13, "sine", 0.15, true);
        break;
      case "PunchLight":
        playTone(280, 95, 0.09, "square", 0.16);
        playTone(920, 320, 0.06, "sawtooth", 0.12, true);
        break;
      case "Uppercut": case "Kick": case "Taunt": case "Grab": case "Beam": case "Clash":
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
      case "Ice": case "Bolt": case "Glitch":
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
      case "Step": case "BodyFall": case "GetUp": case "LowHP":
      case "Land":
        playTone(110, 48, 0.07, "triangle", 0.10, true);
        break;
      case "UltReady": case "PowerUp": case "Wake": case "Charge":
      case "SuperFlash":
        playTone(523, 1046, 0.18, "triangle", 0.22);
        playTone(784, 1568, 0.24, "sine", 0.20, false, 0.05);
        break;
      case "Ultimate":
        playTone(150, 40, 0.38, "sawtooth", 0.27);
        playTone(900, 200, 0.30, "square", 0.18, true);
        break;
      case "Explosion": case "Flame": case "WallHit": case "BossRoar": case "VS": case "Quake": case "Defeat":
      case "KO":
        playTone(125, 30, 0.48, "sawtooth", 0.30);
        playTone(420, 75, 0.36, "square", 0.22, true);
        break;
      case "Buy": case "Heal": case "Combo":
      case "Coin":
        playTone(988, 1318, 0.10, "square", 0.14);
        playTone(1318, 1568, 0.12, "square", 0.12, false, 0.07);
        break;
      case "WaveClear": case "Achievement": case "MatchFound":
      case "Victory":
        playTone(523, 523, 0.11, "square", 0.15, false, 0.00);
        playTone(659, 659, 0.11, "square", 0.15, false, 0.10);
        playTone(784, 784, 0.12, "square", 0.16, false, 0.20);
        playTone(1046, 1046, 0.28, "square", 0.18, false, 0.31);
        break;
      case "Type": case "Open": case "Close": case "Equip": case "Denied": case "Tick": case "Search":
      case "Click":
        playTone(620, 440, 0.045, "square", 0.09);
        break;
      case "PhoneAlert": case "Siren":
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
    init, unlockAndPlayBGM, toggleBGM, toggleSFX, setBGMVolume, setSFXVolume, setHidden, setTrack, setAmbience, stopSFX, say, hushVoice, setVoice, sfx,
    getTrack: () => track, isPlaying: () => !!playing, isRunning: () => !!ctx && ctx.state === "running",
    isBGMMuted: () => bgmMuted, isSFXMuted: () => sfxMuted
  };
})();
