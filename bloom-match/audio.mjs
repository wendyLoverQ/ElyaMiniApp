// Small WebAudio chime engine for Bloom Match.
// Authored with TRAE / DeepSeek / DeepSeek-V4.1-Flash.

export function createAudio() {
  let context = null;
  let enabled = true;
  let reportedFailure = false;
  let onError = null;

  function ensureContext() {
    if (!context) {
      const Ctor = window.AudioContext || window.webkitAudioContext;
      if (!Ctor) throw new Error('AUDIO_UNSUPPORTED');
      context = new Ctor();
    }
    if (context.state === 'suspended') void context.resume();
    return context;
  }

  function report(error) {
    if (reportedFailure) return;
    reportedFailure = true;
    if (typeof onError === 'function') onError(error);
  }

  function note(frequency, options = {}) {
    if (!enabled) return;
    const { duration = 0.18, gain = 0.05, type = 'sine', slideTo = null, delay = 0 } = options;
    try {
      const audio = ensureContext();
      const start = audio.currentTime + delay;
      const oscillator = audio.createOscillator();
      const amp = audio.createGain();
      oscillator.type = type;
      oscillator.frequency.setValueAtTime(frequency, start);
      if (slideTo) oscillator.frequency.exponentialRampToValueAtTime(slideTo, start + duration);
      amp.gain.setValueAtTime(0.0001, start);
      amp.gain.exponentialRampToValueAtTime(gain, start + 0.02);
      amp.gain.exponentialRampToValueAtTime(0.0001, start + duration);
      oscillator.connect(amp);
      amp.connect(audio.destination);
      oscillator.start(start);
      oscillator.stop(start + duration + 0.03);
    } catch (error) {
      report(error);
    }
  }

  const scale = [523.25, 587.33, 659.25, 783.99, 880];

  return {
    setEnabled(value) { enabled = Boolean(value); },
    setErrorHandler(handler) { onError = handler; },
    unlock() {
      if (!enabled) return;
      try { ensureContext(); } catch (error) { report(error); }
    },
    tap() { note(720, { duration: 0.07, gain: 0.028, type: 'triangle' }); },
    match(cascade) {
      const base = scale[Math.min(cascade, scale.length - 1)];
      note(base, { duration: 0.16, gain: 0.045, type: 'triangle' });
      note(base * 1.5, { duration: 0.13, gain: 0.026, delay: 0.05 });
    },
    special() {
      note(392, { duration: 0.22, gain: 0.05, type: 'sine', slideTo: 880 });
      note(1174.66, { duration: 0.18, gain: 0.022, delay: 0.05 });
    },
    combo() {
      [0, 0.07, 0.14].forEach((delay, index) => {
        note(scale[index + 1], { duration: 0.22, gain: 0.05, delay });
      });
      note(1046.5, { duration: 0.3, gain: 0.03, delay: 0.22 });
    },
    invalid() {
      note(196, { duration: 0.14, gain: 0.035, type: 'triangle', slideTo: 155 });
    },
    win() {
      [523.25, 659.25, 783.99, 1046.5].forEach((frequency, index) => {
        note(frequency, { duration: 0.34, gain: 0.05, delay: index * 0.11 });
      });
      note(1318.5, { duration: 0.5, gain: 0.03, delay: 0.46 });
    },
    lose() {
      [392, 349.23, 293.66].forEach((frequency, index) => {
        note(frequency, { duration: 0.34, gain: 0.04, type: 'triangle', delay: index * 0.13 });
      });
    },
  };
}
