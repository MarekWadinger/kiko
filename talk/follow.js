// Word timing for the result screen, so the target words can light up while a take or Kiko plays.
// Pure functions: test.mjs feeds them synthetic signals and transcripts.
//
// The Web Speech API gives no word timestamps, so a take's word times are an estimate: the words
// share the take's voiced time (speech minus pauses of 0.25 s or more) in proportion to their
// syllables. It drifts within a phrase when the speaker stretches one word, and resyncs at every
// pause, so a sentence with commas follows better than one long breath.

import { envelope, segment, pauses, words } from './speech.js';

const HOP = 0.01; // speech.js's envelope frame, in seconds

// The voiced stretches of a take in seconds from its first sample: [[from, to], …], the speech
// span with its pauses cut out. [] when nothing was voiced.
export function voicedRuns(samples, sr) {
  const env = envelope(samples, sr), seg = segment(env);
  if (!seg.voiced) return [];
  const runs = [];
  let at = seg.start * HOP;
  for (const p of pauses(env, seg)) { runs.push([at, p.at]); at = p.at + p.len; }
  runs.push([at, (seg.end + 1) * HOP]);
  return runs.filter(([a, b]) => b > a);
}

// Spreads words over runs in proportion to their weights (syllables). weights: [2, 1, 3];
// runs: [[0.5, 1.4], [1.9, 2.6]]. Returns [{ from, to }] per word in seconds. A word that ends
// exactly where a run ends keeps that end, and the next word starts after the pause.
// A word without syllables (Slovak "v", "k") still gets a sliver: half a syllable.
export function wordTimes(weights, runs) {
  const w = weights.map((x) => Math.max(0.5, x || 0)), total = w.reduce((a, b) => a + b, 0);
  const voiced = runs.reduce((s, [a, b]) => s + (b - a), 0);
  if (!w.length || !(voiced > 0)) return [];
  // c: seconds of voiced time already spoken -> time in the take. start picks the next run at a seam.
  const at = (c, start) => {
    let acc = 0;
    for (const [a, b] of runs) {
      const len = b - a;
      if (start ? c < acc + len - 1e-9 : c <= acc + len + 1e-9) return a + Math.max(0, c - acc);
      acc += len;
    }
    return runs[runs.length - 1][1];
  };
  const out = [];
  let c = 0;
  for (const x of w) {
    const d = (x / total) * voiced;
    out.push({ from: at(c, true), to: at(c + d, false) });
    c += d;
  }
  return out;
}

// How sure the recogniser was of each target word, or null where it can't say. parts: the final
// results as engine.listen kept them, [{ text, conf }]; heard: compare's word heard per target word.
// Chrome gives one confidence per final result, so every word of a phrase shares it. compare aligns
// in order, so each heard word is looked up from where the last one was found. Safari reports 0,
// which counts as unknown.
export function wordConfs(heard, parts) {
  const said = (parts ?? []).flatMap((p) => words(p.text ?? '').map((w) => ({ w, conf: p.conf > 0 ? p.conf : null })));
  let from = 0;
  return (heard ?? []).map((h) => {
    if (!h) return null;
    let j = said.findIndex((s, k) => k >= from && s.w === h);
    if (j < 0) j = said.findIndex((s) => s.w === h); // a repeat (reps > 1) may sit earlier
    if (j < 0) return null;
    from = j + 1;
    return said[j].conf;
  });
}

// Below this a word gets the unsure mark. speech.js counts 0.5 as not sure at all and 0.85 as sure.
export const UNSURE = 0.7;
