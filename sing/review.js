// Pure helpers for the result screens: which lines went worst and which way to fix them, the tuner's
// distance to a tapped target, and the demo glides for sirens and the cool-down.

// A line scoring this well needs no work.
export const SPOT_OK = 0.7;
// Seconds of lateness worth naming, as app.js::LATE_SAY: an on-time singer reads about 0.1 s.
const LATE = 0.2;
// A lean this many cents one way is named as flat or sharp rather than as unsteady.
const LEAN = 15;

// What went wrong with one sung note. r: { score, cents, bias, late } as engine.js scores a note.
// -> { dir: 'quiet' } (never heard), 'flat' / 'sharp' with n cents, 'late' with sec, or 'unsteady' with n cents.
export function direction(r) {
  if (r.cents === null || r.cents === undefined) return { dir: 'quiet' };
  const b = Math.round(r.bias ?? 0);
  if (Math.abs(b) >= LEAN) return { dir: b < 0 ? 'flat' : 'sharp', n: Math.abs(b) };
  if (r.late !== null && r.late !== undefined && r.late > LATE) return { dir: 'late', sec: r.late };
  return { dir: 'unsteady', n: Math.round(r.cents) };
}

// The worst lines of a take. groups: [{ notes: [{ m, d }], res: [{ score, cents, bias, late }] }], one per
// lyric line or drill round. A line's score is its notes' scores weighted by length, as songs are scored.
// Returns up to max lines below ok, worst first: { i: group index, k: its worst note, score, dir, n, sec }.
// The worst note weighs a miss by length, so a passing note too short to read doesn't stand for the line.
// Example: lines scoring [0.9, 0.3, 0.5] -> spots for line 1 then line 2.
export function worstSpots(groups, { max = 3, ok = SPOT_OK } = {}) {
  return groups.map((g, i) => {
    const d = g.notes.map((n) => n.d ?? 1), total = d.reduce((a, x) => a + x, 0);
    const score = g.res.reduce((a, r, j) => a + r.score * d[j], 0) / (total || 1);
    let k = 0;
    g.res.forEach((r, j) => { if ((1 - r.score) * d[j] > (1 - g.res[k].score) * d[k]) k = j; });
    return { i, k, score, ...direction(g.res[k]) };
  }).filter((s) => s.score < ok).sort((a, b) => a.score - b.score).slice(0, max);
}

// A syllable as a spot names it: "twin-" -> "twin", "star," -> "star"; a held note ("~" or "_") has no word of its own.
export const spotWord = (w) => (!w || w === '~' || w === '_' ? '' : w.replace(/[-,.!?;:]+$/, ''));

// How far the voice is from the tuner's target. current, target: MIDI (current may be fractional).
// -> { dir: 'ok' | 'up' | 'down', cents: rounded distance, steps: whole half steps when 1.5 or more away }.
export function tunerGap(current, target, tol) {
  const c = Math.round((current - target) * 100), steps = Math.abs(c) >= 150 ? Math.round(Math.abs(c) / 100) : 0;
  return { dir: Math.abs(c) <= tol ? 'ok' : c < 0 ? 'up' : 'down', cents: Math.abs(c), steps };
}

// Demo glides: [[seconds from the start, MIDI]], played as one smooth slide through the points.
// A siren rises from the bottom of the range to the top and falls back; it stays 2 half steps inside the
// range when the range allows, since the demo should sound easy.
export function sirenPath(low, high) {
  const lo = high - low >= 8 ? low + 2 : low, hi = high - low >= 8 ? high - 2 : high;
  return [[0, lo], [0.3, lo], [1.9, hi], [2.2, hi], [3.8, lo]];
}
// A cool-down sigh falls from the upper middle of the range to the bottom.
export function sighPath(low, high) {
  const top = Math.round(low + (high - low) * 0.75);
  return [[0, top], [0.2, top], [1.8, low]];
}
