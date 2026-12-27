const SoundManager = (() => {
  const TARGET_VOL = 0.35;
  let ctx = null;
  let musicEnabled = true;
  let sfxEnabled = true;
  let musicStarted = false;
  let usingMp3 = false;
  let synthTimer = null;
  let fadeTimer = null;
  let synthGainScale = 1;
  let step = 0;

  const MELODY = [
    293.66, 349.23, 440.00, 392.00, 349.23, 329.63, 293.66, 261.63,
    293.66, 349.23, 440.00, 523.25, 440.00, 392.00, 349.23, 329.63
  ];

  function getCtx() {
    if (!ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) ctx = new AudioCtx();
    }
    if (ctx && ctx.state === "suspended") {
      ctx.resume().catch(() => {});
    }
    return ctx;
  }

  function playNote(freq, duration = 0.45, volume = 0.035, type = "triangle") {
    const c = getCtx();
    if (!c || volume <= 0.0005) return;
    const osc = c.createOscillator();
    const gain = c.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, c.currentTime);

    gain.gain.setValueAtTime(0.0001, c.currentTime);
    gain.gain.exponentialRampToValueAtTime(volume, c.currentTime + 0.03);
    gain.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + duration);

    osc.connect(gain);
    gain.connect(c.destination);
    osc.start();
    osc.stop(c.currentTime + duration + 0.02);
  }

  function startSynthLoop() {
    if (synthTimer || !musicEnabled || usingMp3) return;
    synthTimer = setInterval(() => {
      if (!musicEnabled || usingMp3) return;
      const note = MELODY[step % MELODY.length];
      playNote(note, 0.55, 0.03 * synthGainScale, "triangle");
      if (step % 4 === 0) playNote(note / 2, 0.9, 0.025 * synthGainScale, "sine");
      step += 1;
    }, 520);
  }

  function stopSynthLoop() {
    if (synthTimer) {
      clearInterval(synthTimer);
      synthTimer = null;
    }
  }

  function clearFade() {
    if (fadeTimer) {
      clearInterval(fadeTimer);
      fadeTimer = null;
    }
  }

  function fadeInAudio(bgAudio, durationMs = 1000) {
    clearFade();
    const steps = 20;
    let count = 0;
    if (bgAudio) bgAudio.volume = 0;
    synthGainScale = 0;

    fadeTimer = setInterval(() => {
      count += 1;
      const progress = Math.min(1, count / steps);
      if (bgAudio && usingMp3) bgAudio.volume = TARGET_VOL * progress;
      synthGainScale = progress;
      if (progress >= 1) clearFade();
    }, durationMs / steps);
  }

  function fadeOutMusic(durationMs = 1500) {
    clearFade();
    const bgAudio = document.getElementById("bg-music");
    const startVol = bgAudio ? bgAudio.volume : TARGET_VOL;
    const startSynth = synthGainScale;
    const steps = 20;
    let count = 0;

    fadeTimer = setInterval(() => {
      count += 1;
      const left = Math.max(0, 1 - count / steps);
      if (bgAudio && usingMp3) bgAudio.volume = startVol * left;
      synthGainScale = startSynth * left;

      if (left <= 0) {
        clearFade();
        if (bgAudio) {
          bgAudio.pause();
          bgAudio.currentTime = 0;
        }
        stopSynthLoop();
        musicStarted = false;
      }
    }, durationMs / steps);
  }

  function restartMusic() {
    clearFade();
    if (!musicEnabled) return;
    musicStarted = true;
    step = 0;

    const bgAudio = document.getElementById("bg-music");
    if (bgAudio) {
      bgAudio.pause();
      bgAudio.currentTime = 0;
      bgAudio.volume = 0;
      bgAudio.play()
        .then(() => {
          usingMp3 = true;
          stopSynthLoop();
          fadeInAudio(bgAudio, 1000);
        })
        .catch(() => {
          usingMp3 = false;
          startSynthLoop();
          fadeInAudio(null, 800);
        });
    } else {
      startSynthLoop();
      fadeInAudio(null, 800);
    }
  }

  function tryStartMusic() {
    if (!musicEnabled || musicStarted) return;
    restartMusic();
  }

  function toggleMusic() {
    musicEnabled = !musicEnabled;
    clearFade();
    const bgAudio = document.getElementById("bg-music");
    if (musicEnabled) {
      restartMusic();
    } else {
      if (bgAudio) bgAudio.pause();
      stopSynthLoop();
      musicStarted = false;
    }
    return musicEnabled;
  }

  function toggleSfx() {
    sfxEnabled = !sfxEnabled;
    return sfxEnabled;
  }

  function playSfx(kind) {
    if (!sfxEnabled) return;
    const c = getCtx();
    if (!c) return;

    if (kind === "card") {
      playNote(220, 0.08, 0.06, "triangle");
      setTimeout(() => playNote(330, 0.09, 0.04, "sine"), 30);
    } else if (kind === "pass") {
      playNote(180, 0.14, 0.05, "sine");
    } else if (kind === "weather") {
      playNote(520, 0.28, 0.04, "sine");
      setTimeout(() => playNote(390, 0.35, 0.035, "sine"), 80);
    } else if (kind === "horn") {
      playNote(392, 0.25, 0.05, "triangle");
      setTimeout(() => playNote(493.88, 0.28, 0.05, "triangle"), 70);
      setTimeout(() => playNote(587.33, 0.35, 0.05, "triangle"), 140);
    } else if (kind === "scorch") {
      playNote(140, 0.35, 0.08, "sawtooth");
      setTimeout(() => playNote(95, 0.4, 0.07, "sawtooth"), 70);
    } else if (kind === "win") {
      [440, 554.37, 659.25].forEach((f, i) =>
        setTimeout(() => playNote(f, 0.35, 0.05, "triangle"), i * 100)
      );
    } else if (kind === "lose") {
      [330, 293.66, 246.94].forEach((f, i) =>
        setTimeout(() => playNote(f, 0.35, 0.05, "sine"), i * 120)
      );
    }
  }

  return {
    tryStartMusic,
    restartMusic,
    fadeOutMusic,
    toggleMusic,
    toggleSfx,
    playSfx
  };
})();