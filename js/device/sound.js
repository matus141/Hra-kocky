// Zvuky (Web Audio, bez súborov) a vibrácie.

let ac = null;
let noise = null;
let on = true;

export const setSound = (v) => { on = !!v; };
export const soundOn = () => on;

/** Audio sa dá spustiť len po dotyku používateľa – volá sa pri prvom ťuknutí. */
export function unlock() {
  if (ac) {
    if (ac.state === 'suspended') ac.resume();
    return;
  }
  try {
    ac = new (window.AudioContext || window.webkitAudioContext)();
    const len = Math.floor(ac.sampleRate * 0.06);
    noise = ac.createBuffer(1, len, ac.sampleRate);
    const ch = noise.getChannelData(0);
    for (let i = 0; i < len; i++) ch[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 4);
  } catch {
    ac = null;
  }
}

/** Krátke cvaknutie – náraz kocky. freq určuje „materiál“ (vysoko = kocky, nízko = stôl). */
export function click(vol, freq) {
  if (!on || !ac || !noise) return;
  try {
    const s = ac.createBufferSource();
    s.buffer = noise;
    s.playbackRate.value = 0.8 + Math.random() * 0.45;
    const f = ac.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.value = freq;
    f.Q.value = 2.2;
    const g = ac.createGain();
    g.gain.value = Math.min(1.5, vol * 1.7);
    s.connect(f);
    f.connect(g);
    g.connect(ac.destination);
    s.start();
  } catch { /* zvuk nie je podstatný */ }
}

function tone(freq, at, dur, vol = 0.14) {
  const t0 = ac.currentTime + at;
  const o = ac.createOscillator();
  const g = ac.createGain();
  o.type = 'triangle';
  o.frequency.value = freq;
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.linearRampToValueAtTime(vol, t0 + 0.015);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  o.connect(g);
  g.connect(ac.destination);
  o.start(t0);
  o.stop(t0 + dur + 0.05);
}

const play = (notes, gap, dur, vol) => {
  if (!on || !ac) return;
  try { notes.forEach((f, i) => tone(f, i * gap, dur, vol)); } catch { /* ignoruj */ }
};

export const jingle = {
  bank: () => play([523, 659, 784], 0.09, 0.28),
  bonus: () => play([659, 784, 988, 1319], 0.07, 0.22),
  bust: () => play([392, 311, 233], 0.13, 0.35, 0.16),
  win: () => play([523, 659, 784, 1047, 784, 1047, 1319], 0.12, 0.4, 0.16),
};

export function haptic(pattern) {
  if (!on) return;
  try { navigator.vibrate && navigator.vibrate(pattern); } catch { /* ignoruj */ }
}
