// Chords for a sing-along, worked out from the melody alone: key, metre, one chord per bar or half bar,
// and the notes a simple "oom-pah" piano plays under the singer. Pure (no audio), so test.mjs can check it.
// Notes are as parseSong gives them: { m: MIDI, b: start beat, d: beats }.

const NAMES = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'];
const pc = (m) => ((m % 12) + 12) % 12;
const EPS = 1e-6;

// Krumhansl-Kessler key profiles: how strongly each scale step belongs to a major or minor key.
const KK_MAJOR = [6.35, 2.23, 3.48, 2.33, 4.38, 4.09, 2.52, 5.19, 2.39, 3.66, 2.29, 2.88];
const KK_MINOR = [6.33, 2.68, 3.52, 5.38, 2.6, 3.53, 2.54, 4.75, 3.98, 2.69, 3.34, 3.17];

function corr(a, b) {
  const n = a.length, ma = a.reduce((s, x) => s + x) / n, mb = b.reduce((s, x) => s + x) / n;
  let ab = 0, aa = 0, bb = 0;
  for (let i = 0; i < n; i++) { ab += (a[i] - ma) * (b[i] - mb); aa += (a[i] - ma) ** 2; bb += (b[i] - mb) ** 2; }
  return aa && bb ? ab / Math.sqrt(aa * bb) : 0;
}

const SCALES = { major: [[0, 2, 4, 5, 7, 9, 11]], minor: [[0, 2, 3, 5, 7, 8, 10], [0, 2, 3, 5, 7, 8, 11]] }; // natural and harmonic minor

// { tonic: pitch class, minor }. The profile match decides, helped by how much of the melody lies in the
// key's scale (a tune full of D is not in C# minor). Folk tunes nearly always end on the tonic, which settles a major key
// against its relative minor (C major and A minor share every note), so the last note gets a bonus.
export function detectKey(notes) {
  const hist = new Array(12).fill(0);
  for (const n of notes) hist[pc(n.m)] += n.d;
  const last = pc(notes[notes.length - 1].m), total = hist.reduce((a, x) => a + x);
  let best = null;
  for (let tonic = 0; tonic < 12; tonic++)
    for (const minor of [false, true]) {
      const prof = minor ? KK_MINOR : KK_MAJOR;
      const inScale = Math.max(...SCALES[minor ? 'minor' : 'major'].map((sc) => sc.reduce((a, x) => a + hist[(x + tonic) % 12], 0))) / total;
      const r = corr(hist, prof.map((_, i) => prof[(i - tonic + 12) % 12])) + 2 * inScale + (last === tonic ? 0.25 : 0);
      if (!best || r > best.r) best = { tonic, minor, r };
    }
  return { tonic: best.tonic, minor: best.minor };
}

// The chords a folk song uses, as [name suffix, root and other pitch classes above the tonic, prior].
// The prior favours the common chords when the melody fits several equally well.
const MAJOR_CHORDS = [['I', [0, 4, 7], 0.12], ['IV', [5, 9, 0], 0.06], ['V', [7, 11, 2], 0.08], ['V7', [7, 11, 2, 5], -0.06], ['vi', [9, 0, 4], 0], ['ii', [2, 5, 9], -0.04]];
const MINOR_CHORDS = [['i', [0, 3, 7], 0.12], ['iv', [5, 8, 0], 0.06], ['V', [7, 11, 2], 0.08], ['V7', [7, 11, 2, 5], -0.06], ['VI', [8, 0, 3], 0.02], ['III', [3, 7, 10], -0.02], ['VII', [10, 2, 5], -0.04]];

// How well a chord fits the melody between beats b0 and b1: share of the melody (by length) that is a
// chord tone, minus the rest. A note starting on the window's first beat counts more; quick passing notes less.
function fit(notes, b0, b1, tones) {
  let good = 0, all = 0;
  for (const n of notes) {
    const over = Math.min(n.b + n.d, b1) - Math.max(n.b, b0);
    if (over <= EPS) continue;
    const w = over * (Math.abs(n.b - b0) < EPS ? 1.5 : 1) * (n.d < 0.5 ? 0.6 : 1);
    all += w;
    good += tones.includes(pc(n.m)) ? w : -0.6 * w;
  }
  return all ? good / all : null; // null: the window is a rest
}

function chordAt(notes, b0, b1, set, tonic, prev) {
  let best = null;
  for (const [deg, rel, prior] of set) {
    const tones = rel.map((x) => (x + tonic) % 12);
    const f = fit(notes, b0, b1, tones);
    if (f === null) return null;
    const score = f + prior + (prev === deg ? 0.08 : 0);
    if (!best || score > best.score) best = { deg, tones, score };
  }
  return best;
}

// { meter: beats per bar (3 or 4), offset: beat where the first full bar starts (a pickup's length) }.
// The metre is the period the rhythm repeats at: onset autocorrelation at 3 and 6 beats against 4 and 8.
// The bar line then goes where long notes start, with the last note on a strong beat and pickups short.
// Halves of a 4/4 bar stay ambiguous (a half note on beat 3), which the accompaniment barely shows.
export function detectMeter(notes) {
  const end = Math.max(...notes.map((n) => n.b + n.d)), N = Math.ceil(end * 4);
  const x = new Float64Array(N); // onset strength on a sixteenth-note grid, longer notes stronger
  for (const n of notes) x[Math.round(n.b * 4)] += Math.log2(1 + n.d * 4);
  const ac = (beats) => {
    const lag = beats * 4;
    let a = 0, e = 0;
    for (let i = 0; i + lag < N; i++) { a += x[i] * x[i + lag]; e += (x[i] ** 2 + x[i + lag] ** 2) / 2; }
    return e ? a / e : 0;
  };
  const meter = ac(3) + ac(6) > ac(4) + ac(8) + 0.02 ? 3 : 4;
  const mean = notes.reduce((s, n) => s + n.d, 0) / notes.length, lastB = notes[notes.length - 1].b;
  // The final note lands on a strong beat: the downbeat, or the middle of a 4/4 bar.
  const strong = (b) => { const q = ((b % meter) + meter) % meter; return q < EPS || meter - q < EPS || (meter === 4 && Math.abs(q - 2) < EPS); };
  let best = null;
  for (let offset = 0; offset < meter; offset += 0.25) {
    if (offset > 1 && offset % 1) continue; // a pickup off the beat is a short one, like an eighth-note "O"
    let s = 0, k = 0;
    for (let b = offset; b < end - EPS; b += meter, k++) s += x[Math.round(b * 4)];
    const score = s / k / Math.log2(1 + mean * 4) + (strong(lastB - offset) ? 0.5 : 0) - 0.1 * offset;
    if (!best || score > best.score + EPS) best = { offset, score };
  }
  return { meter, offset: best.offset };
}

const quality = (deg) => (deg === deg.toLowerCase() ? 'm' : '');

/**
 * Chords for a melody. opts may fix { key: {tonic, minor}, meter, offset } when the guess is wrong.
 * Returns { key, meter, offset, chords: [{ b, d, deg: 'IV', name: 'F', pcs: [root, third, fifth(, seventh)] }] }.
 * Bars split into halves (in 4/4) when two chords fit clearly better than one. The last chord is the tonic,
 * and a V that resolves to the tonic becomes V7 at the final cadence or where the melody sings the 7th.
 */
export function harmonize(notes, opts = {}) {
  const key = opts.key ?? detectKey(notes);
  const { meter, offset } = opts.meter ? { meter: opts.meter, offset: opts.offset ?? 0 } : detectMeter(notes);
  const set = key.minor ? MINOR_CHORDS : MAJOR_CHORDS, tonicDeg = set[0][0];
  const end = Math.max(...notes.map((n) => n.b + n.d));
  const chords = [];
  let prev = null;
  // Bars from the first downbeat; a pickup before it is left to the count-in's tonic.
  for (let b = offset; b < end - EPS; b += meter) {
    const e = Math.min(b + meter, end), whole = chordAt(notes, b, e, set, key.tonic, prev);
    // A bar of rest (a breath between verses) keeps the chord before it ringing, so the accompaniment has no hole.
    if (!whole) { if (chords.length) chords[chords.length - 1].d += e - b; continue; }
    let parts = [[b, e, whole]];
    if (meter === 4 && e - b > 2 + EPS) {
      const h1 = chordAt(notes, b, b + 2, set, key.tonic, prev), h2 = h1 && chordAt(notes, b + 2, e, set, key.tonic, h1.deg);
      if (h1 && h2 && h1.deg !== h2.deg && (h1.score + h2.score) / 2 > whole.score + 0.15) parts = [[b, b + 2, h1], [b + 2, e, h2]];
    }
    for (const [b0, b1, c] of parts) {
      chords.push({ b: b0, d: b1 - b0, deg: c.deg, tones: c.tones, score: c.score });
      prev = c.deg;
    }
  }
  // End on the tonic whenever the last sung note belongs to it.
  const last = chords[chords.length - 1], home = set[0][1].map((x) => (x + key.tonic) % 12);
  if (last && home.includes(pc(notes[notes.length - 1].m))) Object.assign(last, { deg: tonicDeg, tones: home });
  // Merge repeats into one longer chord.
  const merged = [];
  for (const c of chords) {
    const p = merged[merged.length - 1];
    // V7 then plain V is one V7: the seventh does not drop out midway.
    if (p && (p.deg === c.deg || (p.deg === 'V7' && c.deg === 'V')) && Math.abs(p.b + p.d - c.b) < EPS) p.d += c.d;
    else merged.push({ ...c });
  }
  const seventh = (key.tonic + 5) % 12; // the 4th degree: the 7th of V
  merged.forEach((c, i) => {
    const next = merged[i + 1];
    if (c.deg !== 'V' || !next || next.deg !== tonicDeg) return;
    const sings7 = notes.some((n) => n.b >= c.b - EPS && n.b < c.b + c.d - EPS && pc(n.m) === seventh);
    if (sings7 || i === merged.length - 2) { c.tones = [...c.tones, seventh]; c.deg = 'V7'; }
  });
  return {
    key, meter, offset,
    chords: merged.map(({ b, d, deg, tones }) => ({ b, d, deg, name: NAMES[tones[0]] + (deg === 'V7' ? '7' : quality(deg)), pcs: tones })),
  };
}

export const keyName = (key) => NAMES[key.tonic] + (key.minor ? ' minor' : ' major');

// The lowest MIDI note at or above lo with pitch class p.
const above = (p, lo) => lo + ((p - lo) % 12 + 12) % 12;

/**
 * The chord spans with their notes, shared by the piano accompaniment and the band (band.js).
 * The count-in gets the tonic chord up to the first chord. Each span carries: c (the chord), triad (its
 * notes from chordLo up, a V7 adding its seventh), root and fifth (from bassLo up), and first, its first
 * beat on the bar grid (a span starting mid-beat, an odd pickup, begins on its next beat).
 */
export function voiced(h, notes, countIn = 4) {
  const lo = Math.min(...notes.map((n) => n.m));
  const chordLo = Math.max(lo - 13, 48), bassLo = Math.max(lo - 25, 36);
  const tonic = h.key.tonic, t3 = (tonic + (h.key.minor ? 3 : 4)) % 12;
  const spans = [{ b: -countIn, d: (h.chords[0]?.b ?? h.offset) + countIn, pcs: [tonic, t3, (tonic + 7) % 12] }, ...h.chords];
  return spans.map((c) => {
    const triad = c.pcs.slice(0, 3).map((p) => above(p, chordLo));
    if (c.pcs[3] !== undefined) triad.push(above(c.pcs[3], chordLo));
    return { c, triad, root: above(c.pcs[0], bassLo), fifth: above(c.pcs[2], bassLo), first: h.offset + Math.ceil(c.b - h.offset - EPS) };
  });
}

/**
 * The notes of a gentle piano accompaniment, in beats from the song's first note:
 * [{ m, b, d, v }] with v a loudness from 0 to 1 (the engine scales it far below the melody).
 * 4/4: bass on 1, chord on 2, bass (fifth) on 3, chord on 4. 3/4: bass on 1, chord on 2 and 3.
 * countIn beats before the song get the tonic chord in the same pattern, so the key is set before singing.
 * The chord sits below the melody's lowest note (never below C3) and the bass an octave under it (never
 * below C2), so its pitches differ from the sung ones and the pitch detector is not fooled into scoring them.
 */
export function accompany(h, notes, countIn = 4) {
  const { meter, offset } = h;
  const out = [];
  for (const { c, triad, root, fifth, first } of voiced(h, notes, countIn)) {
    for (let b = first; b < c.b + c.d - EPS; b++) {
      const q = ((b - offset) % meter + meter) % meter, len = Math.min(meter === 4 ? 2 : 3, c.b + c.d - b);
      if (q === 0) out.push({ m: root, b, d: len, v: 1 });
      else if (meter === 4 && q === 2) out.push({ m: b === c.b ? root : fifth, b, d: len, v: 0.85 });
      else for (const m of triad) out.push({ m, b, d: Math.min(0.9, c.b + c.d - b), v: 0.5 });
      // A chord that starts off the downbeat (the second half of a bar) still gets its bass at once.
      if (b === first && q !== 0 && !(meter === 4 && q === 2)) out.push({ m: root, b, d: Math.min(1, c.b + c.d - b), v: 0.8 });
    }
  }
  return out;
}

// A hand-written chord chart, "C:16 G7:2 Am:3", for songs the harmonizer gets wrong or plays too plainly.
// Durations are beats from the first downbeat (offset); names are in the song's written key and move by shift.
// Returns the same shape as harmonize(), so accompany() takes either.
export function chart(text, { meter, offset = 0, shift = 0 }) {
  let b = offset;
  const chords = text.trim().split(/\s+/).map((tok) => {
    const [name, d] = tok.split(':'), [, root, acc, minor, seven] = name.match(/^([A-G])([#b]?)(m?)(7?)$/);
    const r = pc('C D EF G A B'.indexOf(root) + (acc === '#' ? 1 : acc === 'b' ? -1 : 0) + shift);
    const pcs = [r, pc(r + (minor ? 3 : 4)), pc(r + 7), ...(seven ? [pc(r + 10)] : [])];
    const c = { b, d: +d, deg: '', name: NAMES[r] + (minor ? 'm' : '') + (seven ? '7' : ''), pcs };
    b += +d;
    return c;
  });
  const last = chords[chords.length - 1];
  return { key: { tonic: last.pcs[0], minor: last.name.includes('m') }, meter, offset, chords };
}
