// The speech analyzer: free speech up to a minute on a prompt, scored on pace, confidence, pauses
// and structure, with 2-3 tips for the next take. Pure (no DOM) so test.mjs can check it.
// There is no reference text, so word accuracy is not scored; every rule here is a coach's
// heuristic, not a speech assessment. Texts are English keys for t() in app.js.

import { envelope, segment, pauses, syllablePeaks, pitchTrack, pitchRange, endingDrop, words, syllables } from './speech.js';

const HOP = 0.01; // seconds between envelope frames, as in speech.js
const PITCH_HOP = 0.02; // seconds between pitch frames, as in speech.js
const WIN = 10; // seconds per window for rhythm, melody and volume over the take
const clamp01 = (x) => Math.max(0, Math.min(1, x));
const mean = (a) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0);
const sd = (a) => { const m = mean(a); return Math.sqrt(mean(a.map((x) => (x - m) ** 2))); };
const round1 = (x) => Math.round(x * 10) / 10;
// 1 inside [lo, hi], falling linearly to 0 at `soft` beyond either edge.
const band = (x, lo, hi, soft) => (x < lo ? clamp01(1 - (lo - x) / soft) : x > hi ? clamp01(1 - (x - hi) / soft) : 1);

// ---------- fillers ----------

// Single-word fillers. Recognisers often drop um and uh from the transcript, so these counts are a
// lower bound; the phrase fillers (you know, akože) survive and matter more.
// "teda" and "like" are real words too, so they count only between commas (", like," / ", teda,"),
// which is how Safari punctuates a filler; Chrome gives no commas, so there they never count.
// "no" (Slovak "well") is skipped: it is a filler and a plain answer alike.
const FILLERS = {
  en: { one: /^(u+m+|u+h+m*|e+r+m*|hm+|mhm|ah+m)$/, phrases: ['you know', 'i mean', 'kind of', 'sort of', 'basically'], comma: ['like'] },
  sk: { one: /^(e+h*m*|hm+|mhm|ehm+|e{2,}|akože|proste|vlastne)$/, phrases: ['ako keby že'], comma: ['teda'] },
};

// fillers("Um, so, like, I mean it", 'en', 30) -> { total: 3, perMin: 6, top: [['um', 1], ['like', 1], ['i mean', 1]] }
export function fillers(transcript, lang = 'en', sec = 60) {
  const f = FILLERS[lang] ?? FILLERS.en, counts = new Map();
  const add = (w) => counts.set(w, (counts.get(w) ?? 0) + 1);
  const text = (transcript ?? '').toLowerCase().normalize('NFC');
  const ws = words(text);
  for (const w of ws) if (f.one.test(w)) add(/^(u+m+)$/.test(w) ? 'um' : /^u+h+$/.test(w) ? 'uh' : /^e{2,}$/.test(w) ? 'eee' : /^hm+$/.test(w) ? 'hm' : w);
  const joined = ` ${ws.join(' ')} `;
  for (const p of f.phrases) {
    const n = joined.split(` ${p} `).length - 1;
    for (let i = 0; i < n; i++) add(p);
  }
  for (const w of f.comma) {
    const n = (text.match(new RegExp(`,\\s*${w}\\s*,`, 'gu')) ?? []).length;
    for (let i = 0; i < n; i++) add(w);
  }
  const total = [...counts.values()].reduce((a, b) => a + b, 0);
  const top = [...counts.entries()].sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1)).slice(0, 3);
  return { total, perMin: sec > 0 ? round1(total / (sec / 60)) : 0, top };
}

// ---------- structure cues ----------

// An opening in the first fifth of the words and a close in the last quarter. Plain phrases a
// speaker uses to frame a talk; missing them is a hint, not an error.
const OPEN = {
  en: ['hello', 'hi', 'good morning', 'good afternoon', 'good evening', 'today', 'my name', 'i want to', 'i would like to', 'id like to', 'let me', 'i am going to', 'im going to', 'first', 'imagine'],
  sk: ['dobrý deň', 'ahoj', 'dobré ráno', 'dobrý večer', 'dnes', 'volám sa', 'chcem', 'chcel by som', 'chcela by som', 'rád by som', 'rada by som', 'poviem vám', 'najprv', 'predstavte si'],
};
const CLOSE = {
  en: ['so', 'in conclusion', 'to sum up', 'to conclude', 'thank you', 'thanks', 'finally', 'in the end', 'thats why', 'overall', 'in short'],
  sk: ['na záver', 'takže', 'ďakujem', 'skrátka', 'celkovo', 'preto', 'nakoniec', 'zhrniem', 'zhrnuté', 'to je všetko'],
};
const has = (ws, cues) => { const j = ` ${ws.join(' ')} `; return cues.some((c) => j.includes(` ${c} `)); };

// cues("Hello, today I talk about cats … so thank you", 'en') -> { open: true, close: true, words: 9 }
export function cues(transcript, lang = 'en') {
  const ws = words(transcript ?? ''), n = ws.length;
  if (!n) return { open: false, close: false, words: 0 };
  const head = ws.slice(0, Math.max(4, Math.ceil(n * 0.2))), tail = ws.slice(Math.floor(n * 0.75));
  return { open: has(head, OPEN[lang] ?? OPEN.en), close: has(tail, CLOSE[lang] ?? CLOSE.en), words: n };
}

// ---------- measures over the take ----------

// measure() from speech.js plus what a minute of free speech needs: the pitch track kept, and the
// take cut into 10 s windows. Each window: talk (share of frames above the voice threshold), rate
// (level peaks per talking second: a rhythm hint only, peaks miss plosives), db (mean voiced level)
// and st (pitch range in semitones, null when too little voice).
export function measureFree(samples, sr) {
  const env = envelope(samples, sr), seg = segment(env);
  if (!seg.voiced) return { voiced: false, dur: samples.length / sr };
  const ps = pauses(env, seg), peaks = syllablePeaks(env, seg), track = pitchTrack(samples, sr);
  const span = (seg.end - seg.start + 1) * HOP, talk = Math.max(0.1, span - ps.reduce((s, p) => s + p.len, 0));
  const loud = Array.from(env.slice(seg.start, seg.end + 1)).filter((v) => v > seg.thr);
  const n = Math.max(1, Math.round(span / WIN)), step = span / n, win = [];
  for (let i = 0; i < n; i++) {
    const a = seg.start * HOP + i * step, b = a + step;
    const fr = Array.from(env.slice(Math.round(a / HOP), Math.round(b / HOP)));
    const on = fr.filter((v) => v > seg.thr), on_s = on.length * HOP;
    const pk = peaks.filter((p) => p >= a && p < b).length;
    win.push({ talk: fr.length ? on.length / fr.length : 0, rate: on_s > 1 ? pk / on_s : null, db: on.length ? mean(on) : null, st: pitchRange(track.slice(Math.round(a / PITCH_HOP), Math.round(b / PITCH_HOP))) });
  }
  return {
    voiced: true, dur: span, talk, pauses: ps, syl: peaks.length, rate: peaks.length >= 3 ? peaks.length / talk : null,
    db: mean(loud), drop: endingDrop(env, seg), pitchSt: pitchRange(track), win,
  };
}

// ---------- the four areas ----------

// Comfortable presenting pace: 3.5-5.5 syllables a second of talking time (pauses excluded), best
// at 4-5. Slovak and English sit in the same band, since both count syllables, not words.
export const PACE = [3.5, 5.5];
const PACE_BEST = [4, 5];
// 1 at 4-5, 0.8 at the band's edges, 0 two syllables a second outside it.
const paceScore = (r) => (r >= PACE[0] && r <= PACE[1] ? 1 - 0.4 * Math.max(0, PACE_BEST[0] - r, r - PACE_BEST[1]) : 0.8 * band(r, PACE[0], PACE[1], 2));
const OK = 0.7; // an area at or above this reads "Good"

function pace(m, transcript, lang) {
  const fromText = transcript ? syllables(transcript, lang) : 0;
  // The transcript's syllables are the honest count; level peaks only when there is no transcript.
  const rate = fromText >= 10 ? fromText / m.talk : m.rate;
  if (!rate) return { ok: null, score: null, value: null, key: 'Pace: not enough speech to tell' };
  const rates = (m.win ?? []).map((w) => w.rate).filter((r) => r !== null);
  // Variation of the peak rhythm across windows (coefficient of variation); a dead-even pace over a
  // whole minute sounds read out. Under 3 windows says nothing.
  const cv = rates.length >= 3 ? sd(rates) / mean(rates) : null;
  const even = cv !== null && cv < 0.05;
  const score = paceScore(rate) * (even ? 0.85 : 1);
  const vars = { n: round1(rate) };
  const key = rate < PACE[0] ? 'Pace: {n} syllables a second, on the slow side' : rate > PACE[1] ? 'Pace: {n} syllables a second, rushed'
    : even ? 'Pace: {n} syllables a second, but very even' : 'Pace: {n} syllables a second, easy to follow';
  return { ok: score >= OK, score, value: round1(rate), key, vars, cv: cv === null ? null : round1(cv * 100) / 100, fromText: fromText >= 10 };
}

// Melody over the take (under 3 semitones from the 10th to the 90th percentile sounds flat, 6 or
// more lively), windows that went flat, volume swings between windows and faded endings.
function confidence(m) {
  if (m.pitchSt === null) return { ok: null, score: null, value: null, key: 'Confidence: too little voice to measure' };
  const st = m.pitchSt, flat = (m.win ?? []).filter((w) => w.st !== null), flatShare = flat.length ? flat.filter((w) => w.st < 3).length / flat.length : 0;
  const dbs = (m.win ?? []).map((w) => w.db).filter((d) => d !== null), swing = dbs.length >= 2 ? sd(dbs) : 0;
  const melody = clamp01((st - 2) / 4) * (1 - 0.4 * flatShare); // full marks from 6 semitones
  const steady = clamp01(1 - (swing - 3) / 5); // up to 3 dB of spread is natural, 8 dB is uneven
  const ending = clamp01(1 - (m.drop - 6) / 6);
  const score = 0.6 * melody + 0.25 * steady + 0.15 * ending;
  const key = st < 3 ? 'Confidence: flat melody ({n} semitones)' : swing > 5 ? 'Confidence: lively melody, uneven volume'
    : flatShare > 0.4 ? 'Confidence: the melody went flat in places' : 'Confidence: lively melody ({n} semitones), steady voice';
  return { ok: score >= OK, score, value: round1(st), key, vars: { n: round1(st) }, swing: round1(swing), flatShare: round1(flatShare) };
}

// Pauses of 0.25 s or more per minute of speech: 8-30 lets listeners keep up; fewer runs on.
// Over 2 s reads as lost, over 3 s as stuck. Fillers past 2 a minute are noticed, past 6 distract.
export const PAUSE_PM = [8, 30];
function pausing(m, fill) {
  const min = m.dur / 60, n = m.pauses.length, perMin = n / Math.max(min, 1 / 6);
  const long = m.pauses.filter((p) => p.len > 2).length, longest = n ? Math.max(...m.pauses.map((p) => p.len)) : 0;
  const rhythm = band(perMin, PAUSE_PM[0], PAUSE_PM[1], 8);
  const lost = clamp01(1 - long / Math.max(1, n) * 3) * (longest > 3 ? 0.7 : 1);
  const fillScore = fill ? clamp01(1 - (fill.perMin - 2) / 6) : 1;
  const score = fill ? 0.4 * rhythm + 0.3 * lost + 0.3 * fillScore : 0.55 * rhythm + 0.45 * lost;
  const vars = { n: Math.round(perMin), s: round1(longest), f: fill?.total ?? 0 };
  const key = fill && fill.perMin > 4 ? 'Pauses: {f} filler words' : longest > 3 ? 'Pauses: one stop of {s} s'
    : perMin < PAUSE_PM[0] ? 'Pauses: few, {n} a minute' : perMin > PAUSE_PM[1] ? 'Pauses: choppy, {n} a minute' : 'Pauses: well placed, {n} a minute';
  return { ok: score >= OK, score, value: Math.round(perMin), key, vars, longest: round1(longest), long };
}

// Length of at least 30 s, enough words for an opening, a body and a close, and the cue phrases.
// Transcript-based, so it is only a hint; without a transcript only the length counts.
function structure(m, transcript, lang) {
  const len = clamp01(m.dur / 30);
  if (!transcript) return { ok: null, score: len, value: null, key: 'Structure: no transcript, only the length counted', len: round1(m.dur) };
  const c = cues(transcript, lang), body = clamp01(c.words / 50);
  const score = 0.25 * len + 0.25 * body + 0.25 * c.open + 0.25 * c.close;
  const key = m.dur < 30 ? 'Structure: under 30 seconds' : !c.open && !c.close ? 'Structure: no clear opening or close'
    : !c.open ? 'Structure: no clear opening' : !c.close ? 'Structure: no clear close' : 'Structure: opening, body and close';
  return { ok: score >= OK, score, value: c.words, key, open: c.open, close: c.close, words: c.words, len: round1(m.dur) };
}

// ---------- the result ----------

// Weights follow what listeners notice first: melody and volume, then pace and pauses.
const WEIGHT = { pace: 0.25, confidence: 0.3, pauses: 0.25, structure: 0.2 };

// A concrete thing to do next time, per area and problem, worst area first.
function tipsFor(areas, fill) {
  const out = [];
  const { pace: p, confidence: c, pauses: q, structure: s } = areas;
  const cand = [];
  if (p.score !== null && p.value < PACE[0]) cand.push([p.score, { key: 'Pick up the pace a little: aim for {lo}–{hi} syllables a second.', vars: { lo: PACE[0], hi: PACE[1] } }]);
  else if (p.score !== null && p.value > PACE[1]) cand.push([p.score, { key: 'Slow down: finish each sentence, then breathe before the next.' }]);
  else if (p.score !== null && p.ok === false) cand.push([p.score, { key: 'Vary your pace: slow down for the point that matters, speed up through examples.' }]);
  if (c.score !== null && c.vars && c.value < 3) cand.push([c.score, { key: 'Let your voice move: go up on the word that matters, and down at the end of a sentence.' }]);
  else if (c.score !== null && c.swing > 5) cand.push([c.score, { key: 'Keep the volume up to the end of each sentence, as if talking to the back row.' }]);
  else if (c.score !== null && c.ok === false) cand.push([c.score, { key: 'Stress one word in every sentence, so the melody doesn’t go flat.' }]);
  if (fill && fill.total && fill.perMin > 2) cand.push([q.score - 0.05, { key: 'Swap “{w}” for a short silence: a pause sounds surer than a filler.', vars: { w: fill.top[0][0] } }]);
  if (q.longest > 3) cand.push([q.score, { key: 'Plan your next point before you stop, so no pause runs past two seconds.' }]);
  else if (q.value < PAUSE_PM[0]) cand.push([q.score, { key: 'Pause after each idea: a one-second stop lets the listener catch up.' }]);
  else if (q.value > PAUSE_PM[1]) cand.push([q.score, { key: 'Join short phrases into whole sentences before you pause.' }]);
  if (s.len < 30) cand.push([s.score, { key: 'Speak for at least 30 seconds: an opening, two or three points, a close.' }]);
  else if (s.open === false) cand.push([s.score, { key: 'Open by telling us what you’ll talk about, in one sentence.' }]);
  else if (s.close === false) cand.push([s.score, { key: 'Close with a summary sentence, for example “So, …” or “To sum up, …”.' }]);
  cand.sort((a, b) => a[0] - b[0]);
  for (const [, tip] of cand) if (out.length < 3 && !out.some((o) => o.key === tip.key)) out.push(tip);
  if (out.length < 2) out.push({ key: 'Try another prompt, or the same one with one new example.' });
  if (out.length < 2) out.push({ key: 'Record again and compare: listen back for where you sound surest.' });
  return out.slice(0, 3);
}

// m from measureFree; transcript: the recogniser's text or null; conf: its mean confidence or null
// (kept for the record only, since a confidence alone says nothing about delivery).
// Returns { score 0..100, areas: { pace, confidence, pauses, structure }, tips, fillers }.
export function analyze(m, transcript, conf = null, lang = 'en') {
  if (!m?.voiced) return { score: 0, voiced: false, areas: null, tips: [{ key: "I couldn't hear you. Come closer and speak for half a minute." }], fillers: null, conf };
  const text = transcript || null;
  const fill = text ? fillers(text, lang, m.dur) : null;
  const areas = { pace: pace(m, text, lang), confidence: confidence(m), pauses: pausing(m, fill), structure: structure(m, text, lang) };
  let sum = 0, w = 0;
  for (const [k, a] of Object.entries(areas)) if (a.score !== null) { sum += WEIGHT[k] * a.score; w += WEIGHT[k]; }
  // A take under 30 s can't show structure or a minute's rhythm, so its score is capped.
  const cap = m.dur < 30 ? 0.6 + 0.4 * (m.dur / 30) : 1;
  const score = w ? Math.round((sum / w) * 100 * cap) : 0;
  return { score, voiced: true, areas, tips: tipsFor(areas, fill), fillers: fill, conf };
}
