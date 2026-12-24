// Pitch detection and note maths, shared by the app and test.mjs.

import { lang } from './i18n.js';

export const NAMES = ['C', 'C♯', 'D', 'D♯', 'E', 'F', 'F♯', 'G', 'G♯', 'A', 'A♯', 'B'];
const FLATS = ['C', 'D♭', 'D', 'E♭', 'E', 'F', 'G♭', 'G', 'A♭', 'A', 'B♭', 'B'];
// Slovak (like German and Czech) writes B as H, and B♭ as B.
const local = (names) => (lang === 'sk' ? names.map((n) => (n === 'B' ? 'H' : n === 'B♭' ? 'B' : n)) : names);
const SHOWN = local(NAMES), SHOWN_FLAT = local(FLATS);
export const freqToMidi = (f) => 69 + 12 * Math.log2(f / 440);
export const midiToFreq = (m) => 440 * 2 ** ((m - 69) / 12);
// flats: spell black keys as flats, for songs in a flat key (B♭3 rather than A♯3).
export const midiName = (m, flats = false) => {
  const r = Math.round(m);
  return (flats ? SHOWN_FLAT : SHOWN)[((r % 12) + 12) % 12] + (Math.floor(r / 12) - 1);
};

// McLeod pitch method: normalised autocorrelation (NSDF), then the first peak within 90% of the
// highest one. Taking the first, not the highest, is what avoids octave errors on low voices.
// http://www.cs.otago.ac.nz/tartini/papers/A_Smarter_Way_to_Find_Pitch.pdf
// minRms 0.001 is -60 dBFS: soft singing on an iPhone mic. Noise is rejected by clarity, not loudness.
export function detectPitch(buf, sr, { minHz = 60, maxHz = 1100, minRms = 0.001, minClarity = 0.7 } = {}) {
  const n = buf.length;
  let ss = 0;
  for (let i = 0; i < n; i++) ss += buf[i] * buf[i];
  if (Math.sqrt(ss / n) < minRms) return null;

  const maxLag = Math.min(Math.floor(sr / minHz), n >> 1);
  const w = n - maxLag;
  const nsdf = new Float32Array(maxLag + 1);
  for (let tau = 0; tau <= maxLag; tau++) {
    let ac = 0, m = 0;
    for (let i = 0; i < w; i++) {
      const a = buf[i], b = buf[i + tau];
      ac += a * b;
      m += a * a + b * b;
    }
    nsdf[tau] = m ? (2 * ac) / m : 0;
  }

  // Skip the lobe around lag 0, then keep the highest point of every positive lobe.
  let tau = 1;
  while (tau < maxLag && nsdf[tau] > 0) tau++;
  const peaks = [];
  let bt = -1, bv = 0;
  for (; tau < maxLag; tau++) {
    if (nsdf[tau] > 0) {
      if (nsdf[tau] > bv) { bv = nsdf[tau]; bt = tau; }
    } else if (bt > 0) {
      peaks.push([bt, bv]);
      bt = -1; bv = 0;
    }
  }
  if (bt > 0) peaks.push([bt, bv]);
  if (!peaks.length) return null;

  const top = Math.max(...peaks.map((p) => p[1]));
  const [t, clarity] = peaks.find((p) => p[1] >= 0.9 * top);
  if (clarity < minClarity || t < Math.floor(sr / maxHz)) return null;

  // Parabola through the peak and its neighbours gives sub-sample precision.
  const a = nsdf[t - 1], b = nsdf[t], c = nsdf[t + 1];
  const d = a - 2 * b + c;
  return { freq: sr / (t + (d ? (0.5 * (a - c)) / d : 0)), clarity };
}

// Scores one sung note from the pitch frames read during its bar. frames: [{t: seconds, m: MIDI or null}],
// in time order; tol: cents that earn full credit.
// - The singer gets time to arrive: scoring starts when the pitch first comes near the note, but no later
//   than the settle window: 35% of the note (at most 0.5 s), and at least 0.15 s when the note is 0.3 s or
//   longer. Arriving after that loses the time in between, which isn't scored as a wrong pitch.
// - Pitch is averaged over a 200 ms window first (the whole scored part on a shorter note), so a vibrato
//   centred on the note counts as in tune.
// - Credit is full within tol and falls linearly to 0 at twice tol, but never past 50 cents: a pitch nearer the
//   neighbouring half step is that note, not this one. Unvoiced frames earn nothing.
// Returns { score: 0..1, cents: average miss, bias: signed average miss in cents (+ is sharp), late: seconds
// until the pitch came near, or null if it never did }.
export const SMOOTH = 0.2; // seconds: longer than one cycle of the slowest healthy vibrato (4.5 Hz)
export const ZERO_AT = 50; // cents: halfway to the next half step, where no credit is left
// Credit for one smoothed reading c cents off: tol 25 -> 1 at 20¢, 0.6 at 35¢, 0 from 50¢.
export const credit = (c, tol) => {
  const zero = Math.min(2 * tol, ZERO_AT);
  return c <= Math.min(tol, zero) ? 1 : c >= zero ? 0 : (zero - c) / (zero - tol);
};
export function scoreNote(frames, midi, t0, t1, tol) {
  const len = t1 - t0, lo = Math.min(0.15, len * 0.3), settle = Math.max(Math.min(0.15, len * 0.5), Math.min(len * 0.35, 0.5));
  const arrive = arrival(frames, midi, t0, t1, tol);
  const late = arrive ? arrive.t - t0 : null;
  const start = t0 + Math.min(settle, Math.max(lo, late ?? settle));
  const fr = frames.filter((f) => f.t >= start && f.t < t1);
  // Before a later arrival the singer is still on the last note or silent: missed time, not a wrong pitch,
  // so it earns nothing but stays out of the averages. Deviation in semitones, capped so one octave slip
  // doesn't swamp the average: 61.4 for midi 61 -> 0.4
  const v = fr.filter((f) => f.m !== null && (!arrive || f.t >= arrive.t)).map((f) => ({ t: f.t, d: Math.max(-2, Math.min(2, f.m - midi)) }));
  let got = 0, abs = 0, sum = 0, a = 0, b = 0, run = 0;
  for (const f of v) {
    // Window [w0, w0 + SMOOTH] centred on this frame but kept inside the voiced span, so the first and last
    // frames still average a whole vibrato cycle; voiced frames in it are v[a..b).
    const w0 = Math.max(v[0].t, Math.min(f.t - SMOOTH / 2, v[v.length - 1].t - SMOOTH));
    while (b < v.length && v[b].t <= w0 + SMOOTH) run += v[b++].d;
    while (v[a].t < w0) run -= v[a++].d;
    const d = run / (b - a), c = Math.abs(d) * 100;
    got += credit(c, tol);
    abs += c;
    sum += d * 100;
  }
  return { score: fr.length ? got / fr.length : 0, cents: v.length ? abs / v.length : null, bias: v.length ? sum / v.length : null, late };
}

// First frame from t0 on (before tEnd) whose pitch is near the note: within twice tol, at least 50 cents.
export function arrival(frames, midi, t0, tEnd, tol) {
  const near = Math.max(2 * tol, 50) / 100;
  return frames.find((f) => f.m !== null && f.t >= t0 && f.t < tEnd && Math.abs(f.m - midi) <= near);
}

// Patterns across a lesson's notes for the result screen. notes: [{ m: target MIDI, bias, late }] as scoreNote gives.
// Returns { bias: cents (+ sharp) when most notes lean the same way by 10 cents or more, else null;
// where: 'high' or 'low' when the lean is clearly worse on those notes; late: average seconds to arrive }.
export function pitchAdvice(notes) {
  const mean = (a) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : null);
  const b = notes.filter((n) => n.bias !== null && n.bias !== undefined);
  const late = mean(notes.map((n) => n.late).filter((x) => x !== null && x !== undefined));
  const avg = mean(b.map((n) => n.bias));
  if (avg === null || Math.abs(avg) < 10 || b.filter((n) => Math.sign(n.bias) === Math.sign(avg)).length < 0.6 * b.length)
    return { bias: null, where: null, late };
  const ms = b.map((n) => n.m).sort((x, y) => x - y), mid = (ms[0] + ms[ms.length - 1]) / 2;
  const hiB = mean(b.filter((n) => n.m > mid).map((n) => n.bias)), loB = mean(b.filter((n) => n.m < mid).map((n) => n.bias));
  const worse = (x, y) => x !== null && y !== null && Math.sign(x) === Math.sign(avg) && Math.abs(x) >= 10 && Math.abs(x) >= 2 * Math.abs(y);
  return { bias: avg, where: worse(hiB, loB) ? 'high' : worse(loB, hiB) ? 'low' : null, late };
}
