// 🎵 可愛音效合成器（免外部音檔，純 Web Audio API）
(function () {
  let audioCtx = null;
  let enabled = true;

  try {
    const saved = localStorage.getItem('kawaii_sound_enabled');
    if (saved !== null) enabled = saved === 'true';
  } catch (_) {}

  function getCtx() {
    if (!audioCtx) {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (Ctx) audioCtx = new Ctx();
    }
    if (audioCtx && audioCtx.state === 'suspended') {
      audioCtx.resume().catch(() => {});
    }
    return audioCtx;
  }

  function playTone(freq, duration, type = 'sine', startOffset = 0, gainVal = 0.08, endFreq = null) {
    if (!enabled) return;
    const ctx = getCtx();
    if (!ctx) return;
    const now = ctx.currentTime + startOffset;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq) {
      osc.frequency.exponentialRampToValueAtTime(endFreq, now + duration);
    }
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(gainVal, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  window.KawaiiSound = {
    isEnabled: () => enabled,
    toggle: () => {
      enabled = !enabled;
      try {
        localStorage.setItem('kawaii_sound_enabled', String(enabled));
      } catch (_) {}
      if (enabled) window.KawaiiSound.sparkle();
      return enabled;
    },
    pop: () => {
      playTone(520, 0.11, 'sine', 0, 0.09, 880);
    },
    softPop: () => {
      playTone(640, 0.09, 'triangle', 0, 0.07, 480);
    },
    sticker: () => {
      playTone(440, 0.08, 'sine', 0, 0.09, 980);
      playTone(1175, 0.12, 'triangle', 0.06, 0.06, 1480);
    },
    sparkle: () => {
      const notes = [880, 1108, 1318, 1760];
      notes.forEach((n, i) => playTone(n, 0.14, 'sine', i * 0.05, 0.06));
    },
    welcome: () => {
      const notes = [523.25, 659.25, 783.99, 1046.5, 1318.5];
      notes.forEach((n, i) => playTone(n, 0.18, 'triangle', i * 0.065, 0.07));
    },
    delete: () => {
      playTone(420, 0.12, 'sine', 0, 0.07, 220);
    },
  };
})();
