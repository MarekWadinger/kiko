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

// Where the pitch goes at the end of the take: a least-squares line through the last voiced stretch
// (gaps up to 40 ms, at most sec long), robust to the odd octave jump. A stretch under 6 frames is
// too short for a line: then the last frames against the take's median pitch. change: semitones;
// dir 'rise' | 'fall' | 'flat' (within 1.5); null with under 10 voiced frames.
// [.., 51, 51, 52, 53, 54, 55, 56] -> { change: ~5, dir: 'rise' }
export function finalSlope(track, sec = 0.5, hop = 0.02) {
  const voiced = track.filter((x) => x !== null);
  if (voiced.length < 10) return null;
  let i = track.length - 1, gap = 0;
  while (i >= 0 && track[i] === null) i--;
  const run = [];
  for (; i >= 0 && run.length < Math.round(sec / hop); i--) {
    if (track[i] !== null) { gap = 0; run.unshift([i * hop, track[i]]); } else if (++gap > 2) break;
  }
  const mid = quantile(run.map((p) => p[1]), 0.5), ok = run.filter((p) => Math.abs(p[1] - mid) < 7);
  let change;
  if (ok.length >= 6) {
    const mx = mean(ok.map((p) => p[0])), my = mean(ok.map((p) => p[1]));
    let sxy = 0, sxx = 0;
    for (const [x, y] of ok) { sxy += (x - mx) * (y - my); sxx += (x - mx) ** 2; }
    change = sxx ? (sxy / sxx) * (ok.at(-1)[0] - ok[0][0]) : 0;
  } else change = quantile(run.slice(-3).map((p) => p[1]), 0.5) - quantile(voiced, 0.5);
  return { change, dir: change >= 1.5 ? 'rise' : change <= -1.5 ? 'fall' : 'flat' };
}

// ---------- sibilants ----------

// In-place radix-2 FFT; re and im have a power-of-two length.
function fft(re, im) {
  const n = re.length;
  for (let i = 1, j = 0; i < n; i++) {
    let b = n >> 1;
    for (; j & b; b >>= 1) j ^= b;
    j ^= b;
    if (i < j) { [re[i], re[j]] = [re[j], re[i]]; [im[i], im[j]] = [im[j], im[i]]; }
  }
  for (let len = 2; len <= n; len <<= 1) {
    const a = (-2 * Math.PI) / len, wr = Math.cos(a), wi = Math.sin(a), h = len >> 1;
    for (let i = 0; i < n; i += len) {
      let cr = 1, ci = 0;
      for (let j = 0; j < h; j++) {
        const p = i + j, q = p + h, vr = re[q] * cr - im[q] * ci, vi = re[q] * ci + im[q] * cr;
        re[q] = re[p] - vr; im[q] = im[p] - vi; re[p] += vr; im[p] += vi;
        const t = cr * wr - ci * wi; ci = cr * wi + ci * wr; cr = t;
      }
    }
  }
}

// Hissing stretches of a take: runs of 5 ms frames that put at least half their energy above
// 1.5 kHz and stand 10 dB over the quiet. Each run: { at, len } in seconds, e (its energy above
// 1.5 kHz, so long strong hisses outrank short plosive bursts), hz (spectral centroid between 1 and
// 11 kHz: about 6-9 kHz for s, z, c and 2.5-4.5 kHz for š, ž, č) and lo (share under 1 kHz: the
// voice under z and ž). null when the sample rate can't hold the band.
export function fricatives(samples, sr) {
  if (sr < 12000) return null;
  let N = 256;
  while (N < 0.01 * sr) N <<= 1;
  const hop = Math.round(sr * 0.005), re = new Float64Array(N), im = new Float64Array(N), fr = [];
  for (let i = 0; i + N <= samples.length; i += hop) {
    for (let j = 0; j < N; j++) { re[j] = samples[i + j] * (0.5 - 0.5 * Math.cos((2 * Math.PI * j) / N)); im[j] = 0; }
    fft(re, im);
    let all = 0, hi = 0, lo = 0, c = 0, cw = 0;
    for (let k = 1; k < N / 2; k++) {
      const f = (k * sr) / N, p = re[k] * re[k] + im[k] * im[k];
      all += p;
      if (f > 1500) hi += p;
      if (f < 1000) lo += p;
      if (f > 1000 && f < 11000) { c += f * p; cw += p; }
    }
    fr.push({ t: i / sr, e: all, hi: all ? hi / all : 0, lo: all ? lo / all : 0, hz: cw ? c / cw : 0 });
  }
  const floor = quantile(fr.map((f) => f.e), 0.1), loud = quantile(fr.map((f) => f.e), 0.98), out = [];
  let run = null;
  for (const f of fr) {
    if (!(f.hi >= 0.5 && f.e > Math.max(floor * 10, loud / 1e4))) { run = null; continue; }
    if (!run) out.push((run = []));
    run.push(f);
  }
  return out.map((r) => {
    const e = r.reduce((s, f) => s + f.e * f.hi, 0);
    return { at: r[0].t, len: r.length * 0.005, e, hz: r.reduce((s, f) => s + f.hz * f.e * f.hi, 0) / e, lo: mean(r.map((f) => f.lo)) };
  });
}

// Everything at once, for one take. syl and rate count level peaks: only a hint, since plosives and
// syllabic r and l fool them; scoreTake takes the tempo from the text instead.
// Live voice detector for a take: true while the frame is speech. The room's floor is learnt only from
// frames near it, so talking for a long time never raises it into the voice and cuts the speaker off.
// Assumes a quiet room (-50 dBFS) until it hears one, so a speaker who starts at once isn't the floor.
export function voiceGate() {
  let floor = null;
  return (db, dt) => {
    if (floor === null) floor = Math.min(db, -50);
    else if (db < floor) floor = db;
    else if (db < floor + 6) floor += dt;
    return db > Math.max(-58, Math.min(floor + 10, -40));
  };
}

export function measure(samples, sr, { pitch = true, sib = false } = {}) {
  const env = envelope(samples, sr), seg = segment(env);
  if (!seg.voiced) return { voiced: false, dur: samples.length / sr };
  const ps = pauses(env, seg), peaks = syllablePeaks(env, seg);
  const span = (seg.end - seg.start + 1) * HOP, paused = ps.reduce((s, p) => s + p.len, 0), talk = Math.max(0.1, span - paused);
  const loud = env.slice(seg.start, seg.end + 1).filter((v) => v > seg.thr);
  const track = pitch ? pitchTrack(samples, sr) : null;
  return {
    voiced: true,
    dur: span,
    talk,
    syl: peaks.length,
    rate: peaks.length >= 3 ? peaks.length / talk : null,
    pauses: ps,
    db: mean(Array.from(loud)),
    drop: endingDrop(env, seg),
    pitchSt: track ? pitchRange(track) : null,
    slope: track ? finalSlope(track) : null,
    fric: sib ? fricatives(samples, sr) : null,
    sib: null, // superseded by fric; null hides the hiss row of older callers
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

// Edit distance between two words without diacritics, over the longer length: 0 same, 1 unrelated.
function unlike(a, b) {
  a = plain(a); b = plain(b);
  let prev = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i];
    for (let j = 1; j <= b.length; j++) cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    prev = cur;
  }
  return prev[b.length] / Math.max(1, a.length, b.length);
}

// Lines up what was heard with the target, word by word (weighted longest common subsequence).
// An exact word scores 1; the same word without its diacritics ("datel" for "ďateľ") 0.5.
// reps: the target said that many times in a row. alts: other spellings the recogniser may write,
// { "333": "tristotridsaťtri" }. Returns per target word 1, 0.5 or 0 (the mean over reps), heard:
// per target word the recognised word it lines up with in its worst rep, or null when nothing
// stands in its place ("šila" heard as "sila" -> "sila"), and the accuracy.
export function compare(target, heard, { reps = 1, alts = {} } = {}) {
  const tw = words(target), want = Array.from({ length: reps }, () => tw).flat();
  const got = words(heard).flatMap((w) => (alts[w] ? words(alts[w]) : [w]));
  const sc = (a, b) => (a === b ? 1 : plain(a) === plain(b) ? 0.5 : 0);
  const n = want.length, m = got.length, dp = Array.from({ length: n + 1 }, () => new Float64Array(m + 1));
  for (let i = 1; i <= n; i++) for (let j = 1; j <= m; j++) {
    const s = sc(want[i - 1], got[j - 1]);
    dp[i][j] = Math.max(dp[i - 1][j], dp[i][j - 1], s ? dp[i - 1][j - 1] + s : 0);
  }
  const hit = new Float64Array(n), at = new Array(n).fill(-1);
  for (let i = n, j = m; i > 0 && j > 0;) {
    const s = sc(want[i - 1], got[j - 1]);
    if (s && dp[i][j] === dp[i - 1][j - 1] + s) { hit[i - 1] = s; at[i - 1] = j - 1; i--; j--; }
    else if (dp[i - 1][j] >= dp[i][j - 1]) i--;
    else j--;
  }
  // Unmatched target words take the unmatched heard words between the same anchors: one for one in
  // order when the counts agree, else each the closest spelling if it is at least half alike.
  for (let i = 0; i < n;) {
    if (at[i] >= 0) { i++; continue; }
    let k = i;
    while (k < n && at[k] < 0) k++;
    const lo = i > 0 ? at[i - 1] + 1 : 0, hi = k < n ? at[k] : m, free = [];
    for (let j = lo; j < hi; j++) free.push(j);
    if (free.length === k - i) for (let q = i; q < k; q++) at[q] = free[q - i];
    else for (let q = i; q < k; q++) {
      let best = -1;
      for (const j of free) if (unlike(want[q], got[j]) <= 0.5 && (best < 0 || unlike(want[q], got[j]) < unlike(want[q], got[best]))) best = j;
      if (best >= 0) { at[q] = best; free.splice(free.indexOf(best), 1); }
    }
    i = k;
  }
  const per = tw.map((_, k) => mean(Array.from({ length: reps }, (_, r) => hit[r * tw.length + k])));
  const heardOf = tw.map((_, k) => {
    let worst = k;
    for (let r = 1; r < reps; r++) if (hit[r * tw.length + k] < hit[worst]) worst = r * tw.length + k;
    return at[worst] >= 0 ? got[at[worst]] : null;
  });
  return { per, words: tw, heard: heardOf, accuracy: n ? mean(Array.from(hit)) : 0, hits: Array.from(hit).filter((x) => x === 1).length };
}

// ---------- the score ----------

// The sibilants of a word in order, each { ch, hi: true for s z c dz (hissing, high pitched) and
// false for š ž č dž (hushing, low), voiced, last: ends the word }. "koža" -> [{ ch: 'ž', hi: false, voiced: true }].
// Slovak ch is no sibilant; English spelling only roughly (rise has a z sound but counts as s).
function sibilantsOf(word, lang) {
  const re = lang === 'en' ? /tch|sh|ch|zz|ss|s|z|c(?=[eiy])|x/g : /dž|dz|ch|[šžčszc]/g, out = [];
  for (const mt of word.matchAll(re)) {
    const ch = mt[0];
    if (ch === 'ch' && lang !== 'en') continue;
    const hi = !/^(š|ž|č|dž|sh|ch|tch)$/.test(ch);
    out.push({ ch: ch === 'zz' ? 'z' : ch === 'ss' || ch === 'x' ? 's' : ch, hi, voiced: /^(ž|dž|z|zz|dz)$/.test(ch), last: mt.index + ch.length === word.length });
  }
  return out;
}

// How clearly the take keeps s apart from š (or s from z), from m.fric. The strongest hissing runs,
// as many as the text has sibilants, are matched to them in order of time.
// "a – b" pairs: the run of the sound that differs, in each word. hi against low: s-centroid over
// š-centroid, 1.45 and more is clear, 1.1 or less alike (Laura, macOS's Slovak voice: 2.8 for sál –
// šál, 1.0 for sál – sál). Voiced against voiceless (Slovak only, not at a word's end where z
// devoices): the low-frequency share. Sentences with both kinds: mean centroids of the two groups.
// Sentences with only s-type sounds: the centroid itself, a weaker check since it depends on the mic.
// Returns { part, kind: 'place' | 'voice' | 'sharp' | 'weak', ratio?, a, b } or null with nothing to check.
function sibilantCheck(text, lang, reps, fric) {
  const pair = text.match(/^\s*(\S+)\s+[–-]\s+(\S+)\s*$/), tws = words(text);
  const seqs = (pair ? [words(pair[1]), words(pair[2])] : [tws]).map((ws) => ws.flatMap((w) => sibilantsOf(w, lang)));
  const all = seqs.flat(), H = all.find((s) => s.hi), Lo = all.find((s) => !s.hi);
  if (!all.length || fric === null || fric === undefined) return null;
  const top = (n) => [...fric].sort((x, y) => y.e - x.e).slice(0, n).sort((x, y) => x.at - y.at);
  if (pair) {
    const [A, B] = seqs;
    if (!A.length || !B.length) return null;
    let i = A.findIndex((s, k) => B[k] && s.hi !== B[k].hi), kind = 'place';
    if (i < 0 && lang !== 'en') { i = A.findIndex((s, k) => B[k] && s.voiced !== B[k].voiced && !s.last && !B[k].last); kind = 'voice'; }
    if (i < 0) return null;
    const a = A[i], b = B[i], runs = top(A.length + B.length);
    const hiOne = kind === 'place' ? (a.hi ? a : b) : (a.voiced ? b : a), loOne = hiOne === a ? b : a;
    if (runs.length < A.length + B.length) return { part: 0, kind: 'weak', a: hiOne.ch, b: loOne.ch };
    const ra = runs[i], rb = runs[A.length + i], rHi = hiOne === a ? ra : rb, rLo = hiOne === a ? rb : ra;
    if (kind === 'place') { const ratio = rHi.hz / rLo.hz; return { part: clamp01((ratio - 1.1) / 0.35), kind, ratio, a: hiOne.ch, b: loOne.ch }; }
    const d = rLo.lo - rHi.lo; // here hiOne is the voiceless one, loOne the voiced
    return { part: clamp01((d - 0.05) / 0.2), kind, ratio: d, a: hiOne.ch, b: loOne.ch };
  }
  const seq = Array.from({ length: reps }, () => all).flat(), runs = top(seq.length);
  if (!runs.length) return { part: 0, kind: 'weak', a: (H ?? Lo).ch, b: (Lo ?? H).ch };
  const wmean = (rs) => rs.reduce((s, r) => s + r.hz * r.e, 0) / rs.reduce((s, r) => s + r.e, 0);
  if (H && Lo) {
    let hiRuns, loRuns;
    if (runs.length === seq.length) { hiRuns = runs.filter((_, k) => seq[k].hi); loRuns = runs.filter((_, k) => !seq[k].hi); }
    else { // fewer runs than sounds: the highest centroids stand for the s-type share
      const byHz = [...runs].sort((x, y) => y.hz - x.hz), nh = Math.round((runs.length * seq.filter((s) => s.hi).length) / seq.length);
      hiRuns = byHz.slice(0, Math.max(1, Math.min(runs.length - 1, nh))); loRuns = byHz.slice(hiRuns.length);
    }
    if (!loRuns.length) return { part: 0, kind: 'weak', a: H.ch, b: Lo.ch };
    const ratio = wmean(hiRuns) / wmean(loRuns);
    return { part: clamp01((ratio - 1.1) / 0.35), kind: 'place', ratio, a: H.ch, b: Lo.ch };
  }
  if (!H) return null; // only š-type sounds: no mic-independent reference
  const hz = wmean(runs);
  return { part: clamp01((hz - 4000) / 1500), kind: 'sharp', ratio: hz, a: H.ch, b: lang === 'en' ? 'sh' : 'š' };
}

// The melody a sentence should end with: 'rise' for a yes/no question, 'fall' for a statement, null
// for exclamations and wh-questions (they fall or rise by speaker). Looks at the last sentence.
const WH = {
  sk: /^(kto|koho|komu|kým|čo|čoho|čomu|čím|kde|kedy|prečo|ako|aký|aká|aké|akí|akého|koľko|ktorý|ktorá|ktoré|ktorí|kam|odkiaľ|čí|čia|čie|načo|odkedy|dokedy)$/,
  en: /^(what|where|when|why|who|whom|whose|which|how)$/,
};
export function expectedEnd(text, lang = 'sk') {
  const s = text.trim(), end = s.at(-1);
  if (end === '.') return 'fall';
  if (end !== '?') return null;
  const last = s.slice(0, -1).split(/[.!?]/).at(-1);
  return WH[lang]?.test(words(last)[0] ?? '') ? null : 'rise';
}

const r1 = (x) => Math.round(x * 10) / 10;

// Part scores 0..1 for one take, the overall score, 1-3 stars, a verdict per part and one tip.
// goal: { rate, mode: 'min' (tongue twisters: at least, but not past 1.4x) | 'band' (reading: near),
// focus: ['pitch', 'sib', 'pause', 'end', 'loud'], reps, need: word accuracy a tongue twister must
// reach }. m: from measure(). cmp: from compare(), or null without speech recognition.
// ctx (optional): { pairTip: the course's tip for this minimal pair, refDb: the speaker's usual
// m.db in the same mic mode, so loudness is judged against their own voice }.
// The lesson's focus parts weigh 0.4 each, words 0.35, the rest 0.05-0.15. Tempo is the text's
// syllables over the talking time, counted once the words were mostly right.
// A verdict is { ok: true | false | null (shown, not scored), key, vars } with vars rounded numbers or words.
export function scoreTake({ text, lang = 'sk', goal = {}, m, cmp = null, ctx = {} }) {
  const parts = {}, w = {}, verdicts = {}, focus = new Set(goal.focus ?? []);
  const res = { score: 0, stars: 0, parts, weights: w, verdicts, focus: [], rate: null, want: 0, expect: null, direction: null, sib: null };
  if (!m?.voiced) return { ...res, tip: { key: 'Nothing was heard. Speak up, closer to the microphone.' } };
  const add = (k, v, weight, verdict, isFocus = false) => {
    parts[k] = v; w[k] = weight;
    verdicts[k] = { ok: verdict.ok === undefined ? v >= 0.8 : verdict.ok, key: verdict.key, vars: verdict.vars ?? {} };
    if (isFocus) res.focus.push(k);
  };
  const reps = goal.reps ?? 1, want = (res.want = syllables(text, lang) * reps);
  if (cmp) {
    const of = cmp.per.length, n = cmp.per.filter((x) => x === 1).length;
    // The recogniser guesses the expected words, so badly said words still come back right; its
    // confidence is the only sign of that. Unknown (0 or missing) counts as sure.
    const sure = ctx.conf > 0 ? clamp01((ctx.conf - 0.5) / 0.35) : 1;
    res.unclear = cmp.accuracy >= 0.85 && sure < 0.8;
    add('words', cmp.accuracy * (0.4 + 0.6 * sure), 0.35, res.unclear
      ? { ok: false, key: 'Words: recognised, but not clearly ({n} % sure)', vars: { n: Math.round(ctx.conf * 100) } }
      : { ok: cmp.accuracy >= 0.85, key: 'Words: {n} of {of} right', vars: { n, of } });
  } else {
    // Without a transcript nothing here hears the sounds themselves, so the take earns one star at most.
    add('words', 0, 0, { ok: false, key: 'Pronunciation not checked: the word check gave nothing' });
  }
  if (!cmp || cmp.accuracy >= 0.5) res.rate = want / m.talk;
  if (goal.rate && res.rate !== null) {
    const r = res.rate / goal.rate, min = goal.mode === 'min', tempoFocus = !goal.focus?.length;
    const v = min ? (r > 1.4 ? clamp01(1 - (r - 1.4) / 0.4) : clamp01((r - 0.5) / 0.4)) : r < 1 ? clamp01((r - 0.6) / 0.3) : clamp01(1 - (r - 1.25) / 0.4);
    const vars = { n: r1(res.rate), aim: goal.rate };
    add('tempo', v, tempoFocus ? 0.4 : 0.15, { key: min && r > 1.4 ? 'Pace: {n} syllables a second, too fast for {aim}' : min ? 'Pace: {n} syllables a second, aim at least {aim}' : 'Pace: {n} syllables a second, aim {aim}', vars }, tempoFocus);
  } else if (!goal.rate && !cmp) {
    // Without a transcript, at least check the take is about as long as the text.
    const r = want / m.talk, v = r < 2.5 ? clamp01((r - 1.2) / 1.3) : r > 7 ? clamp01(1 - (r - 7) / 2) : 1;
    add('length', v, 0.15, { key: v >= 0.8 ? 'Length: about right for the text' : r < 2.5 ? 'Length: too long for the text' : 'Length: too short for the text' });
  }
  const drop = Math.round(Math.max(0, m.drop));
  const end = clamp01(1 - (m.drop - 3) / 6);
  add('end', end, focus.has('end') ? 0.4 : 0.1, { key: m.drop <= 1 ? 'Ending: steady' : end >= 0.8 ? 'Ending: held (−{n} dB)' : 'Ending: faded (−{n} dB)', vars: { n: drop } }, focus.has('end'));
  if (ctx.refDb !== undefined && ctx.refDb !== null) {
    const diff = m.db - ctx.refDb, v = focus.has('loud') ? clamp01((diff + 2) / 6) : clamp01((diff + 12) / 9);
    add('loud', v, focus.has('loud') ? 0.4 : 0.05, { key: diff >= 0 ? 'Loudness: {n} dB above your usual' : 'Loudness: {n} dB below your usual', vars: { n: Math.round(Math.abs(diff)) } }, focus.has('loud'));
  } else {
    // An absolute level mostly reflects the mic and its automatic gain: scored only when it is the point.
    const v = clamp01((m.db + 38) / 14);
    add('loud', v, focus.has('loud') ? 0.4 : 0, { ok: focus.has('loud') ? v >= 0.8 : null, key: 'Loudness: {n} dBFS', vars: { n: Math.round(m.db) } }, focus.has('loud'));
  }
  if (focus.has('pitch')) {
    res.expect = expectedEnd(text, lang);
    res.direction = m.slope?.dir ?? null;
    const judged = res.expect && m.slope;
    if (judged) {
      const v = clamp01((res.expect === 'rise' ? m.slope.change : -m.slope.change) / 2.5);
      const key = res.expect === 'rise' ? (v >= 0.8 ? 'The question rose at the end' : "The question didn't rise at the end") : v >= 0.8 ? 'The statement fell at the end' : "The statement didn't fall at the end";
      add('intonation', v, 0.4, { key, vars: { n: r1(m.slope.change) } }, true);
    }
    if (m.pitchSt !== null) {
      const v = clamp01((m.pitchSt - 1.5) / 3.5);
      add('pitch', v, judged ? 0.15 : 0.4, { key: v >= 0.8 ? 'Melody: lively ({n} semitones)' : 'Melody: flat ({n} semitones)', vars: { n: r1(m.pitchSt) } }, !judged);
    }
  }
  if (focus.has('sib')) {
    const s = (res.sib = sibilantCheck(text, lang, reps, m.fric));
    if (s) {
      const key = s.kind === 'weak' ? 'The hissing sounds were too weak to measure'
        : s.kind === 'sharp' ? (s.part >= 0.8 ? 'The {a} sounded sharp' : 'The {a} sounded dull, closer to {b}')
        : s.part >= 0.8 ? 'The {a} and {b} sounded clearly different' : s.kind === 'place' && s.ratio < 0.9 ? 'The {a} and {b} came out swapped' : 'The {a} and {b} sounded alike';
      add('sib', s.part, s.kind === 'place' ? 0.4 : s.kind === 'voice' ? 0.25 : 0.2, { key, vars: { a: s.a, b: s.b } }, true);
    }
  }
  if (focus.has('pause')) {
    const expect = (text.match(/[,.;:!?–](?=\s+\S)/g) ?? []).length * reps, got = m.pauses.length;
    const long = Math.max(0, ...m.pauses.map((p) => p.len));
    const v = clamp01(1 - Math.abs(got - expect) / Math.max(1, expect + 1)) * (long > 1.6 ? 0.5 : 1);
    add('pause', v, 0.4, long > 1.6 ? { key: 'Pauses: one ran too long ({n} s)', vars: { n: r1(long) } } : { key: 'Pauses: {n} of {of} expected', vars: { n: got, of: expect } }, true);
  }
  let total = 0, ws = 0;
  for (const k of Object.keys(parts)) { total += parts[k] * w[k]; ws += w[k]; }
  let score = ws ? total / ws : 0;
  // Tongue twisters: speed counts only once the words are right.
  if (goal.need && cmp && cmp.accuracy < goal.need) score = Math.min(score, 0.6);
  if (!cmp || res.unclear) score = Math.min(score, 0.6);
  Object.assign(res, { score, stars: stars(score) });
  return { ...res, tip: tipFor({ ...res, m, cmp }, goal, ctx) };
}

export const stars = (score) => (score >= 0.9 ? 3 : score >= 0.75 ? 2 : score >= 0.55 ? 1 : 0);

// The single most useful thing to fix, as { key, vars?, n?, one?, extra? } for t(): first a word
// the recogniser missed or misheard (with the tip of the pair as extra), then the weakest focus part
// of the lesson, then the weakest other part under 80%, else praise.
// res: the result of scoreTake with m and cmp. ctx: { pairTip, seen }.
// No apostrophes in comments from here on: test.mjs scans this part for quoted tip texts.
// A tip with other wordings in TIP_ALTS also carries base, its first wording: the app counts how
// often each base was shown in ctx.seen ({ [base]: n }) and the next take gets the next wording,
// so the same problem never gets the same sentence twice in a row.
export function tipFor(res, goal = {}, ctx = {}) {
  const tip = firstTip(res, goal, ctx), alts = TIP_ALTS[tip.key];
  if (!alts) return tip;
  const i = (ctx.seen?.[tip.key] ?? 0) % (alts.length + 1), out = { ...tip, base: tip.key };
  if (i) { out.key = alts[i - 1]; if (tip.one) out.one = TIP_ALTS[tip.one][i - 1]; }
  return out;
}

// Each list holds the other wordings of one tip, a different concrete cue each time. A plural tip
// lists its singular form under its own key, in the same order.
const TIP_ALTS = {
  'Accuracy first, then speed: say every word clearly, then speed up.': ['Slow it right down until every word lands, then build the speed back up.', 'Clean beats quick: say it right three times slowly before you race.'],
  "Some words got lost. Say every sound and don't swallow the endings.": ['Some words went missing. Give each word its own small push, endings included.', 'A few words blurred together. Leave a hair of space between them and finish each one.'],
  'The words came through, but not clearly. Slow down and open your mouth on every vowel.': ['The words were there, but blurred. Drop your jaw a finger wide on each vowel.', 'Close, but mumbled. Move your lips more than feels natural, as if for a lip reader.'],
  'A little faster: the target is {n} syllables a second.': ['Pick up the pace: the aim is {n} syllables a second.', 'Keep the words, just put them closer together: aim for {n} syllables a second.'],
  'A little faster: the target is {n} syllable a second.': ['Pick up the pace: the aim is {n} syllable a second.', 'Keep the words, just put them closer together: aim for {n} syllable a second.'],
  'Slow down: speed must never cost clarity.': ['Ease off the speed: a clear sentence sounds faster than a rushed one.', 'Too fast: let each syllable finish before the next one starts.'],
  'Say the whole text once, at an easy pace.': ['Read the text through once, start to finish, without rushing.', 'One calm run through the whole text is all it takes.'],
  'Your sentence endings faded: keep your breath up to the last syllable.': ['Aim the last word at the back wall, as firmly as the first.', 'Say the last word as loud as the first: the point of a sentence sits at its end.'],
  'Speak louder, from the belly, as if to the back of the room.': ['Fill the room: breathe low into your belly and let the voice ride on that air.', 'Imagine someone across the street has to hear you, without shouting.'],
  'Your voice sounded flat: let the melody of the sentence rise and fall.': ['Paint the sentence: go up on the important word, down at the end.', 'Tell it like a story to a child, with bigger ups and downs than feel natural.'],
  'Let the question rise on the last word.': ['Lift your voice on the last word, as if you really want the answer.', 'End the question on a higher note than you started on.'],
  'Let the statement settle down on the last word.': ['Land the last word low and firm, like putting down a full stop.', 'Let your voice drop at the end: you know what you are saying.'],
  'Let {b} buzz: a hand on your throat feels the voice, {a} is only air.': ['Add voice to {b}: it buzzes like a bee, while {a} hisses like a tyre.', 'Hum into {b} and only whisper {a}: the same mouth, voice on and off.'],
  'Sharpen the {a}: teeth together, tongue forward, a thin stream of air.': ['Make {a} thinner and higher: smile a little and push the air through a narrow gap.', 'For a crisp {a}, bring the tongue tip close behind the upper teeth.'],
  'Make {a} and {b} clearly different: tongue forward and a smile for {a}, tongue back and lips pushed out for {b}.': ['Smile for {a}, pout for {b}: the lips alone make much of the difference.', 'Glide slowly from {a} to {b} and feel the tongue slide back, then jump between them.'],
  'Your s and sh sounds were weak: teeth together, tongue forward, a sharp stream of air.': ['Give the hissing sounds more air, as if blowing out a candle with them.', 'Hold each s and sh a moment longer and hiss it clearly.'],
  'The pauses were too long: keep the thread of the sentence.': ['Keep pauses short, a breath and not a stop, so the listener stays with you.', 'Breathe at the comma, then carry straight on.'],
  'Pause briefly at commas and full stops, and take a breath.': ['Give the full stops room: a short silence helps the listener follow.', 'Treat each comma as a small breath and each full stop as a longer one.'],
  'Excellent: clear, steady and right on target.': ['Superb: every word clear and the pace just right.', 'Spot on: crisp words, steady breath and a firm finish.'],
};

function firstTip(res, goal, ctx) {
  const { parts = {}, cmp = null, m = {} } = res, focus = new Set(res.focus ?? []);
  if (cmp) {
    const wrong = cmp.per.map((v, k) => ({ v, k })).filter((x) => x.v < 1);
    const twisterMess = goal.need && cmp.accuracy < goal.need && wrong.length > 2;
    if (twisterMess) return { key: 'Accuracy first, then speed: say every word clearly, then speed up.' };
    if (wrong.length) {
      const { k } = wrong.sort((a, b) => a.v - b.v)[0], word = cmp.words?.[k], heard = cmp.heard?.[k];
      const extra = ctx.pairTip ? { extra: ctx.pairTip } : {};
      if (word !== undefined) return heard ? { key: 'I heard “{heard}” for “{word}”.', vars: { heard, word }, ...extra } : { key: 'I didn\'t hear “{word}”.', vars: { word }, ...extra };
      return { key: 'Some words got lost. Say every sound and don\'t swallow the endings.', ...extra };
    }
  }
  if (res.unclear) return { key: 'The words came through, but not clearly. Slow down and open your mouth on every vowel.', ...(ctx.pairTip ? { extra: ctx.pairTip } : {}) };
  const weakest = (keys) => keys.filter((k) => parts[k] < 0.8 && res.weights?.[k] !== 0).sort((a, b) => parts[a] - parts[b])[0];
  const worst = weakest([...focus]) ?? weakest(Object.keys(parts).filter((k) => !focus.has(k) && k !== 'words'));
  const sib = res.sib ?? {};
  switch (worst) {
    case 'tempo': return res.rate < goal.rate ? { one: 'A little faster: the target is {n} syllable a second.', key: 'A little faster: the target is {n} syllables a second.', n: goal.rate } : { key: 'Slow down: speed must never cost clarity.' };
    case 'length': return { key: 'Say the whole text once, at an easy pace.' };
    case 'end': return { key: 'Your sentence endings faded: keep your breath up to the last syllable.' };
    case 'loud': return { key: 'Speak louder, from the belly, as if to the back of the room.' };
    case 'pitch': return { key: 'Your voice sounded flat: let the melody of the sentence rise and fall.' };
    case 'intonation': return res.expect === 'rise' ? { key: 'Let the question rise on the last word.' } : { key: 'Let the statement settle down on the last word.' };
    case 'sib':
      if (sib.kind === 'voice') return { key: 'Let {b} buzz: a hand on your throat feels the voice, {a} is only air.', vars: { a: sib.a, b: sib.b } };
      if (sib.kind === 'sharp') return { key: 'Sharpen the {a}: teeth together, tongue forward, a thin stream of air.', vars: { a: sib.a } };
      if (sib.kind === 'place') return { key: 'Make {a} and {b} clearly different: tongue forward and a smile for {a}, tongue back and lips pushed out for {b}.', vars: { a: sib.a, b: sib.b }, ...(ctx.pairTip ? { extra: ctx.pairTip } : {}) };
      return { key: 'Your s and sh sounds were weak: teeth together, tongue forward, a sharp stream of air.' };
    case 'pause': return Math.max(0, ...m.pauses.map((p) => p.len)) > 1.6 ? { key: 'The pauses were too long: keep the thread of the sentence.' } : { key: 'Pause briefly at commas and full stops, and take a breath.' };
    default: return cmp ? { key: 'Excellent: clear, steady and right on target.' } : { key: "Listen back with ▶ Kiko, then me: without the word check I can't judge your pronunciation." };
  }
}
