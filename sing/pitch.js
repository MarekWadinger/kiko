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
