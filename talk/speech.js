// What a spoken take is measured by: pure functions on raw samples and text, so test.mjs can feed
// them synthetic signals. engine.js records the samples; app.js shows the results.
// Tips and labels are English keys for t() in app.js.

import { detectPitch, freqToMidi } from './pitch.js';

const HOP = 0.01; // seconds between envelope frames
const clamp01 = (x) => Math.max(0, Math.min(1, x));
const mean = (a) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0);
const quantile = (a, q) => {
  if (!a.length) return 0;
  const s = Float64Array.from(a).sort();
  return s[Math.min(s.length - 1, Math.max(0, Math.round(q * (s.length - 1))))];
};
export const toDb = (x) => (x > 1e-9 ? 20 * Math.log10(x) : -180);

// ---------- loudness and timing ----------

// RMS level in dBFS every 10 ms over a 30 ms window.
export function envelope(samples, sr, win = 0.03) {
  const hop = Math.round(sr * HOP), w = Math.round(sr * win), n = Math.max(0, Math.floor((samples.length - w) / hop) + 1);
  const out = new Float32Array(n);
  for (let f = 0; f < n; f++) {
    let ss = 0;
    for (let i = f * hop, e = i + w; i < e; i++) ss += samples[i] * samples[i];
    out[f] = toDb(Math.sqrt(ss / w));
  }
  return out;
}

// Where speech starts and ends. floor: the quiet between words; thr: the level that counts as voice,
// 10 dB over the floor but no lower than 30 dB under the loudest vowels.
export function segment(env) {
  const floor = quantile(env, 0.1), peak = quantile(env, 0.98);
  const thr = Math.max(floor + 10, peak - 30);
  let start = -1, end = -1;
  for (let i = 0; i < env.length; i++) if (env[i] > thr) { if (start < 0) start = i; end = i; }
  return { start, end, floor, peak, thr, voiced: start >= 0 && peak - floor >= 10 };
}

// Silences of at least minSec inside the speech: [{ at, len }] in seconds.
export function pauses(env, seg, minSec = 0.25) {
  const out = [];
  if (!seg.voiced) return out;
  let run = 0;
  for (let i = seg.start; i <= seg.end + 1; i++) {
    if (i <= seg.end && env[i] <= seg.thr) { run++; continue; }
    if (run * HOP >= minSec) out.push({ at: (i - run) * HOP, len: run * HOP });
    run = 0;
  }
  return out;
}

// Syllables as peaks of the smoothed level: each vowel is a loudness peak. Two peaks closer than
// 90 ms, or without a 3 dB dip between them, are one syllable.
export function syllablePeaks(env, seg) {
  if (!seg.voiced) return [];
  const k = 2, sm = new Float32Array(env.length);
  for (let i = 0; i < env.length; i++) {
    let s = 0, c = 0;
    for (let j = Math.max(0, i - k); j <= Math.min(env.length - 1, i + k); j++) { s += env[j]; c++; }
    sm[i] = s / c;
  }
  const minGap = Math.round(0.09 / HOP), peaks = [];
  for (let i = Math.max(1, seg.start); i <= Math.min(seg.end, sm.length - 2); i++) {
    if (!(sm[i] > seg.thr && sm[i] >= sm[i - 1] && sm[i] > sm[i + 1])) continue;
    const p = peaks.at(-1);
    if (p === undefined) { peaks.push(i); continue; }
    let dip = Infinity;
    for (let j = p; j <= i; j++) dip = Math.min(dip, sm[j]);
    if (i - p < minGap || Math.min(sm[p], sm[i]) - dip < 3) { if (sm[i] > sm[p]) peaks[peaks.length - 1] = i; }
    else peaks.push(i);
  }
  return peaks.map((i) => i * HOP);
}

// How much quieter the last 20% of the speech is than the rest, in dB, from the louder half of
// the frames in each part so consonants and short gaps don't count.
export function endingDrop(env, seg) {
  if (!seg.voiced || seg.end - seg.start < 20) return 0;
  const cut = Math.round(seg.end - (seg.end - seg.start) * 0.2);
  const top = (a) => { const s = [...a].sort((x, y) => y - x); return mean(s.slice(0, Math.max(1, s.length >> 1))); };
  return top(env.slice(seg.start, cut)) - top(env.slice(cut, seg.end + 1));
}

// ---------- pitch ----------

// The voice's pitch every 20 ms as MIDI numbers (null when unvoiced), on a copy decimated to about
// 16 kHz so the autocorrelation stays cheap.
export function pitchTrack(samples, sr) {
  const f = Math.max(1, Math.round(sr / 16000)), rate = sr / f, n = Math.floor(samples.length / f);
  const d = new Float32Array(n);
  for (let i = 0; i < n; i++) { let s = 0; for (let j = 0; j < f; j++) s += samples[i * f + j]; d[i] = s / f; }
  const win = 1024, hop = Math.round(rate * 0.02), out = [];
  for (let i = 0; i + win <= n; i += hop) {
    const p = detectPitch(d.subarray(i, i + win), rate, { minHz: 70, maxHz: 450, minClarity: 0.8, minRms: 0.003 });
    out.push(p ? freqToMidi(p.freq) : null);
  }
  return out;
}

// Spread of the speaking pitch in semitones, 10th to 90th percentile; null with under 10 voiced frames.
export function pitchRange(track) {
  const v = track.filter((m) => m !== null);
  return v.length < 10 ? null : quantile(v, 0.9) - quantile(v, 0.1);
}

// ---------- sibilants ----------

// RBJ biquad high-pass, cascaded twice for a steeper edge. https://www.w3.org/TR/audio-eq-cookbook/
function highpass(x, sr, fc) {
  const w = (2 * Math.PI * fc) / sr, a = Math.sin(w) / (2 * Math.SQRT1_2), c = Math.cos(w);
  const b0 = (1 + c) / 2, b1 = -(1 + c), b2 = b0, a0 = 1 + a, a1 = -2 * c, a2 = 1 - a;
  const y = new Float32Array(x.length);
  let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
  for (let i = 0; i < x.length; i++) {
    const v = (b0 * x[i] + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2) / a0;
    x2 = x1; x1 = x[i]; y2 = y1; y1 = v; y[i] = v;
  }
  return y;
}

// Share of the energy above 4 kHz in each 20 ms window that carries sound; returns the 90th
// percentile, the hissiest moments. A clear "s" or "š" puts most of its energy up there, a vowel
// almost none. null when the sample rate can't hold 4 kHz.
export function sibilance(samples, sr) {
  if (sr < 10000) return null;
  const hp = highpass(highpass(samples, sr, 4000), sr, 4000), w = Math.round(sr * 0.02), shares = [], lv = [];
  for (let i = 0; i + w <= samples.length; i += w) {
    let all = 0, hi = 0;
    for (let j = i; j < i + w; j++) { all += samples[j] * samples[j]; hi += hp[j] * hp[j]; }
    lv.push(all); shares.push(all > 0 ? hi / all : 0);
  }
  const floor = quantile(lv, 0.1), loud = quantile(lv, 0.98);
  const keep = shares.filter((_, i) => lv[i] > Math.max(floor * 10, loud / 1000)); // 10 dB over the quiet, within 30 dB of the loudest
  return keep.length ? quantile(keep, 0.9) : 0;
}

// Everything at once, for one take.
export function measure(samples, sr, { pitch = true, sib = false } = {}) {
  const env = envelope(samples, sr), seg = segment(env);
  if (!seg.voiced) return { voiced: false, dur: samples.length / sr };
  const ps = pauses(env, seg), peaks = syllablePeaks(env, seg);
  const span = (seg.end - seg.start + 1) * HOP, paused = ps.reduce((s, p) => s + p.len, 0), talk = Math.max(0.1, span - paused);
  const loud = env.slice(seg.start, seg.end + 1).filter((v) => v > seg.thr);
  return {
    voiced: true,
    dur: span,
    talk,
    syl: peaks.length,
    rate: peaks.length >= 3 ? peaks.length / talk : null,
    pauses: ps,
    db: mean(Array.from(loud)),
    drop: endingDrop(env, seg),
    pitchSt: pitch ? pitchRange(pitchTrack(samples, sr)) : null,
    sib: sib ? sibilance(samples, sr) : null,
  };
}

// ---------- the text ----------

// Lower case, no punctuation, apostrophes dropped (don't -> dont): ["strč", "prst", …]
export const words = (s) => s.toLowerCase().normalize('NFC').replace(/['’`]/g, '').replace(/[^\p{L}\p{N}]+/gu, ' ').trim().split(' ').filter(Boolean);
// "ďateľ" -> "datel"
export const plain = (w) => w.normalize('NFD').replace(/\p{M}/gu, '');

// Syllables a text should have. Slovak: one per vowel or diphthong (ia, ie, iu, ô), plus r, ŕ, l, ĺ
// standing between consonants ("strč prst skrz krk" has 4). English: vowel groups, minus a silent
// final e ("make" 1, "table" 2).
const SK_V = 'aáäeéiíoóôuúyý';
export function syllables(text, lang = 'sk') {
  let n = 0;
  for (const w of words(text)) {
    if (lang === 'en') {
      let c = (w.match(/[aeiouy]+/g) ?? []).length;
      if (/[^aeiouy]e$/.test(w) && !/[^aeiouy]le$/.test(w) && c > 1) c--;
      if (/[^aeiouy]es$|[^aeiouy]ed$/.test(w) && !/(s|z|x|ch|sh|ge|ce)es$|[td]ed$/.test(w) && c > 1) c--;
      n += Math.max(1, c);
      continue;
    }
    const s = w.replace(/i[aeu]/g, 'I').replace(/ô/g, 'O'); // a diphthong is one nucleus
    let c = 0;
    for (let i = 0; i < s.length; i++) {
      const ch = s[i];
      if (SK_V.includes(ch) || ch === 'I' || ch === 'O') c++;
      else if ('ŕĺ'.includes(ch)) c++;
      else if ('rl'.includes(ch)) {
        const isV = (x) => x !== undefined && (SK_V.includes(x) || x === 'I' || x === 'O');
        if (!isV(s[i - 1]) && !isV(s[i + 1]) && (s[i - 1] !== undefined || s[i + 1] !== undefined) && s.length > 1) c++;
      }
    }
    n += c;
  }
  return n;
}

// Lines up what was heard with the target, word by word (weighted longest common subsequence).
// An exact word scores 1; the same word without its diacritics ("datel" for "ďateľ") 0.5.
// reps: the target said that many times in a row. alts: other spellings the recogniser may write,
// { "333": "tristotridsaťtri" }. Returns per target word 1, 0.5 or 0 (the mean over reps) and the accuracy.
export function compare(target, heard, { reps = 1, alts = {} } = {}) {
  const tw = words(target), want = Array.from({ length: reps }, () => tw).flat();
  const got = words(heard).flatMap((w) => (alts[w] ? words(alts[w]) : [w]));
  const sc = (a, b) => (a === b ? 1 : plain(a) === plain(b) ? 0.5 : 0);
  const n = want.length, m = got.length, dp = Array.from({ length: n + 1 }, () => new Float64Array(m + 1));
  for (let i = 1; i <= n; i++) for (let j = 1; j <= m; j++) {
    const s = sc(want[i - 1], got[j - 1]);
    dp[i][j] = Math.max(dp[i - 1][j], dp[i][j - 1], s ? dp[i - 1][j - 1] + s : 0);
  }
  const hit = new Float64Array(n);
  for (let i = n, j = m; i > 0 && j > 0;) {
    const s = sc(want[i - 1], got[j - 1]);
    if (s && dp[i][j] === dp[i - 1][j - 1] + s) { hit[i - 1] = s; i--; j--; }
    else if (dp[i - 1][j] >= dp[i][j - 1]) i--;
    else j--;
  }
  const per = tw.map((_, k) => mean(Array.from({ length: reps }, (_, r) => hit[r * tw.length + k])));
  return { per, accuracy: n ? mean(Array.from(hit)) : 0, hits: Array.from(hit).filter((x) => x === 1).length };
}

// ---------- the score ----------

// Part scores 0..1 for one take, the overall score, 1-3 stars and one tip.
// goal: { rate, mode: 'min' (tongue twisters: at least) | 'band' (reading: near), focus: ['pitch', 'sib',
// 'pause', 'end', 'loud'], reps, need: word accuracy a tongue twister must reach }.
// m: from measure(). cmp: from compare(), or null without speech recognition.
export function scoreTake({ text, lang = 'sk', goal = {}, m, cmp = null }) {
  const parts = {}, w = {}, focus = new Set(goal.focus ?? []);
  if (!m?.voiced) return { score: 0, stars: 0, parts, tip: { key: 'Nothing was heard. Speak up, closer to the microphone.' } };
  const want = syllables(text, lang) * (goal.reps ?? 1);
  if (cmp) { parts.words = cmp.accuracy; w.words = 0.45; }
  const ratio = Math.min(m.syl, want) / Math.max(m.syl, want, 1);
  parts.syl = clamp01((ratio - 0.5) / 0.4); w.syl = cmp ? 0.2 : 0.35;
  if (goal.rate && m.rate !== null) {
    const r = m.rate / goal.rate;
    parts.tempo = goal.mode === 'min' ? clamp01((r - 0.5) / 0.4) : r < 1 ? clamp01((r - 0.6) / 0.3) : clamp01(1 - (r - 1.25) / 0.4);
    w.tempo = 0.2;
  }
  parts.end = clamp01(1 - (m.drop - 3) / 6); w.end = focus.has('end') ? 0.25 : 0.1;
  parts.loud = clamp01((m.db + 50) / 15); w.loud = focus.has('loud') ? 0.2 : 0.05;
  if (focus.has('pitch') && m.pitchSt !== null) { parts.pitch = clamp01((m.pitchSt - 1.5) / 3.5); w.pitch = 0.25; }
  if (focus.has('sib') && m.sib !== null) { parts.sib = clamp01((m.sib - 0.1) / 0.25); w.sib = 0.15; }
  if (focus.has('pause')) {
    const expect = (text.match(/[,.;:!?–](?=\s+\S)/g) ?? []).length * (goal.reps ?? 1), got = m.pauses.length;
    const long = Math.max(0, ...m.pauses.map((p) => p.len));
    parts.pause = clamp01(1 - Math.abs(got - expect) / Math.max(1, expect + 1)) * (long > 1.6 ? 0.5 : 1);
    w.pause = 0.2;
  }
  let total = 0, ws = 0;
  for (const k of Object.keys(parts)) { total += parts[k] * w[k]; ws += w[k]; }
  let score = total / ws;
  // Tongue twisters: speed counts only once the words are right.
  if (goal.need && cmp && cmp.accuracy < goal.need) score = Math.min(score, 0.6);
  return { score, stars: stars(score), parts, tip: tipFor(parts, m, goal, want, cmp) };
}

export const stars = (score) => (score >= 0.9 ? 3 : score >= 0.75 ? 2 : score >= 0.55 ? 1 : 0);

// The single most useful thing to fix: the weakest part under 85%, or praise.
function tipFor(parts, m, goal, want, cmp) {
  if (goal.need && cmp && cmp.accuracy < goal.need) return { key: 'Accuracy first, then speed: say every word clearly, then speed up.' };
  const worst = Object.entries(parts).filter(([, v]) => v < 0.85).sort((a, b) => a[1] - b[1])[0]?.[0];
  switch (worst) {
    case 'words': return { key: 'Some words got lost. Say every sound and don\'t swallow the endings.' };
    case 'syl': return m.syl < want ? { key: 'Some syllables disappeared: open your mouth on every vowel.' } : { key: 'I heard more syllables than the text has: speak smoothly, without stumbling.' };
    case 'tempo': return m.rate < goal.rate ? { one: 'A little faster: the target is {n} syllable a second.', key: 'A little faster: the target is {n} syllables a second.', n: goal.rate } : { key: 'Slow down: speed must never cost clarity.' };
    case 'end': return { key: 'Your sentence endings faded: keep your breath up to the last syllable.' };
    case 'loud': return { key: 'Speak louder, from the belly, as if to the back of the room.' };
    case 'pitch': return { key: 'Your voice sounded flat: let the melody of the sentence rise and fall.' };
    case 'sib': return { key: 'Your s and sh sounds were weak: teeth together, tongue forward, a sharp stream of air.' };
    case 'pause': return Math.max(0, ...m.pauses.map((p) => p.len)) > 1.6 ? { key: 'The pauses were too long: keep the thread of the sentence.' } : { key: 'Pause briefly at commas and full stops, and take a breath.' };
    default: return { key: 'Excellent: clear, steady and right on target.' };
  }
}
