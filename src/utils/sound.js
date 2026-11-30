// Small Web Audio alarm – no audio files needed.
// Browsers only allow sound after the user has clicked the page once.
let ctx;

function beep(freq, start, duration, type = 'square', gain = 0.06) {
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, ctx.currentTime + start);
  g.gain.setValueAtTime(gain, ctx.currentTime + start);
  g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + start + duration);
  osc.connect(g).connect(ctx.destination);
  osc.start(ctx.currentTime + start);
  osc.stop(ctx.currentTime + start + duration + 0.02);
}

export function playAlarm(level) {
  try {
    ctx = ctx || new (window.AudioContext || window.webkitAudioContext)();
    if (ctx.state === 'suspended') ctx.resume();
    if (level >= 4) {
      // siren
      for (let k = 0; k < 4; k++) {
        beep(880, k * 0.36, 0.17, 'sawtooth', 0.07);
        beep(620, k * 0.36 + 0.18, 0.17, 'sawtooth', 0.07);
      }
    } else if (level >= 3) {
      beep(760, 0, 0.15);
      beep(760, 0.22, 0.15);
      beep(760, 0.44, 0.15);
    } else if (level >= 2) {
      beep(600, 0, 0.18, 'triangle', 0.08);
      beep(600, 0.28, 0.18, 'triangle', 0.08);
    } else {
      beep(520, 0, 0.2, 'sine', 0.08);
    }
  } catch {
    /* audio not available */
  }
}
