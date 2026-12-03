// Every sound is one small WebAudio oscillator helper: no audio files, no
// network, one flag to mute. The context is made on the first sound, which
// is always after a player gesture, so a browser never has to autoplay it.
export function createSound() {
  let ctx = null;

  function ensure() {
    if (ctx) {
      if (ctx.state === 'suspended') ctx.resume().catch(() => {});
      return ctx;
    }
    try {
      const Ctor = window.AudioContext || window.webkitAudioContext;
      if (!Ctor) return null;
      ctx = new Ctor();
      return ctx;
    } catch {
      return null;
    }
  }

  function tone(freq, at, dur, type, vol) {
    const ac = ensure();
    if (!ac) return;
    const osc = ac.createOscillator();
    const gain = ac.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(vol, ac.currentTime + at);
    gain.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + at + dur);
    osc.connect(gain).connect(ac.destination);
    osc.start(ac.currentTime + at);
    osc.stop(ac.currentTime + at + dur);
  }

  const MELODIES = {
    pick: [[660, 0, 0.06, 'sine', 0.08]],
    good: [[523, 0, 0.09, 'sine', 0.12], [784, 0.09, 0.14, 'sine', 0.12]],
    bad: [[150, 0, 0.2, 'sawtooth', 0.07]],
    shuffle: [[440, 0, 0.05, 'triangle', 0.08], [554, 0.05, 0.05, 'triangle', 0.08]],
    tick: [[880, 0, 0.05, 'sine', 0.07]],
    start: [[392, 0, 0.08, 'sine', 0.1], [523, 0.08, 0.08, 'sine', 0.1], [659, 0.16, 0.12, 'sine', 0.1]],
    win: [[523, 0, 0.12, 'sine', 0.12], [659, 0.12, 0.12, 'sine', 0.12], [784, 0.24, 0.12, 'sine', 0.12], [1047, 0.36, 0.24, 'sine', 0.12]],
    lose: [[392, 0, 0.16, 'sine', 0.1], [330, 0.16, 0.16, 'sine', 0.1], [262, 0.32, 0.3, 'sine', 0.1]],
  };

  return function play(name) {
    const notes = MELODIES[name];
    if (!notes) return;
    for (const [freq, at, dur, type, vol] of notes) tone(freq, at, dur, type, vol);
  };
}
