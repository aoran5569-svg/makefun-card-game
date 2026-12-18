// Ember & Tide — synthesized sound. No audio files: every effect is a few
// oscillators and filtered noise shaped by envelopes, so the game stays a
// handful of static text files and plays fully offline.

let ctx = null;
let muted = false;

export function setMuted(value) { muted = value; }
export function isMuted() { return muted; }

function audio() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
  }
  if (ctx.state === "suspended") ctx.resume();
  return ctx;
}

// One enveloped tone. type: sine | triangle | square | sawtooth.
function tone(freq, { dur = 0.18, type = "sine", gain = 0.16, slide = 0, delay = 0 } = {}) {
  const ac = audio(); if (!ac || muted) return;
  const t0 = ac.currentTime + delay;
  const osc = ac.createOscillator();
  const amp = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slide) osc.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t0 + dur);
  amp.gain.setValueAtTime(0, t0);
  amp.gain.linearRampToValueAtTime(gain, t0 + 0.012);
  amp.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(amp).connect(ac.destination);
  osc.start(t0); osc.stop(t0 + dur + 0.05);
}

// Short filtered-noise burst for hits and card slaps.
function noise({ dur = 0.12, gain = 0.2, freq = 900, delay = 0 } = {}) {
  const ac = audio(); if (!ac || muted) return;
  const t0 = ac.currentTime + delay;
  const len = Math.max(1, Math.floor(ac.sampleRate * dur));
  const buffer = ac.createBuffer(1, len, ac.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ac.createBufferSource(); src.buffer = buffer;
  const filter = ac.createBiquadFilter(); filter.type = "bandpass"; filter.frequency.value = freq;
  const amp = ac.createGain(); amp.gain.value = gain;
  src.connect(filter).connect(amp).connect(ac.destination);
  src.start(t0);
}

// Each suit has a root note, so chains literally climb a scale.
const SUIT_NOTE = { ember: 392, tide: 330, thorn: 262, star: 523 };

export const sfx = {
  draw()    { noise({ dur: 0.08, gain: 0.08, freq: 2400 }); tone(880, { dur: 0.07, gain: 0.05, slide: 220 }); },
  select()  { tone(660, { dur: 0.06, type: "triangle", gain: 0.07 }); },
  play(suit = "ember") {
    noise({ dur: 0.1, gain: 0.16, freq: 700 });
    tone(SUIT_NOTE[suit] || 392, { dur: 0.22, type: "triangle", gain: 0.18 });
    tone((SUIT_NOTE[suit] || 392) * 1.5, { dur: 0.2, type: "sine", gain: 0.1, delay: 0.05 });
  },
  cast(suit = "star") {
    tone(SUIT_NOTE[suit] || 523, { dur: 0.3, type: "sawtooth", gain: 0.05, slide: 300 });
    tone((SUIT_NOTE[suit] || 523) * 2, { dur: 0.25, gain: 0.08, delay: 0.06 });
  },
  chain(count = 2) {
    const base = 523 * Math.pow(1.122, Math.min(count, 6));
    tone(base, { dur: 0.16, type: "triangle", gain: 0.14 });
    tone(base * 1.335, { dur: 0.2, type: "triangle", gain: 0.14, delay: 0.07 });
  },
  hit()     { noise({ dur: 0.14, gain: 0.26, freq: 420 }); tone(120, { dur: 0.16, type: "square", gain: 0.12, slide: -50 }); },
  faceHit() { noise({ dur: 0.22, gain: 0.3, freq: 300 }); tone(82, { dur: 0.35, type: "sine", gain: 0.3, slide: -30 }); },
  death()   { tone(300, { dur: 0.35, type: "sawtooth", gain: 0.07, slide: -220 }); noise({ dur: 0.2, gain: 0.1, freq: 500 }); },
  heal()    { [523, 659, 784].forEach((f, i) => tone(f, { dur: 0.22, type: "sine", gain: 0.1, delay: i * 0.08 })); },
  freeze()  { tone(1568, { dur: 0.3, gain: 0.08, slide: -700 }); noise({ dur: 0.25, gain: 0.06, freq: 5200 }); },
  turn()    { tone(440, { dur: 0.12, type: "triangle", gain: 0.1 }); tone(587, { dur: 0.16, type: "triangle", gain: 0.1, delay: 0.09 }); },
  error()   { tone(180, { dur: 0.14, type: "square", gain: 0.07 }); },
  win()     { [523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, { dur: 0.4, type: "triangle", gain: 0.16, delay: i * 0.13 })); },
  lose()    { [392, 330, 262, 196].forEach((f, i) => tone(f, { dur: 0.45, type: "sine", gain: 0.15, delay: i * 0.18 })); },
};
