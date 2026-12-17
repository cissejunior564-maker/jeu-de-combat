let ac = null, master = null;
function ctx() {
  try {
    if (!ac) { ac = new (window.AudioContext || window.webkitAudioContext)(); master = ac.createGain(); master.gain.value = .55; master.connect(ac.destination); }
    if (ac.state === 'suspended') ac.resume();
  } catch (e) { ac = null; }
  return ac;
}
function noise(dur, f0, f1, vol, type = 'lowpass') {
  const a = ctx(); if (!a) return;
  const n = a.sampleRate * dur | 0, buf = a.createBuffer(1, n, a.sampleRate), d = buf.getChannelData(0);
  for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n);
  const s = a.createBufferSource(); s.buffer = buf;
  const f = a.createBiquadFilter(); f.type = type; f.frequency.setValueAtTime(f0, a.currentTime); f.frequency.exponentialRampToValueAtTime(f1, a.currentTime + dur);
  const g = a.createGain(); g.gain.value = vol; s.connect(f); f.connect(g); g.connect(master); s.start();
}
function tone(freq, dur, vol, type = 'sine', f2) {
  const a = ctx(); if (!a) return;
  const o = a.createOscillator(), g = a.createGain(); o.type = type; o.frequency.setValueAtTime(freq, a.currentTime);
  if (f2) o.frequency.exponentialRampToValueAtTime(f2, a.currentTime + dur);
  g.gain.setValueAtTime(vol, a.currentTime); g.gain.exponentialRampToValueAtTime(.001, a.currentTime + dur);
  o.connect(g); g.connect(master); o.start(); o.stop(a.currentTime + dur);
}
export function thud(p = 1) { noise(.18, 900, 120, .9 * p + .2); tone(110, .16, .7 * p + .1, 'sine', 45); }
export function whoosh() { noise(.14, 500, 2500, .18, 'bandpass'); }
export function bell(n = 1) { for (let i = 0; i < n; i++) setTimeout(() => { tone(1200, 1.1, .35, 'triangle'); tone(2400, .8, .12, 'sine'); }, i * 330); }
export function click() { tone(660, .06, .15, 'square'); }
export function unlock() { ctx(); }
