import { SK_SONGS } from './songs-sk.js';
import { CLASSIC_SONGS } from './songs-classic.js';
import { t, tn } from './i18n.js';
// The course: units, lessons and the exercises they generate. Pure (no DOM, no audio) so test.mjs can check it.

const MAJOR = [0, 2, 4, 5, 7, 9, 11];
const deg = (d) => MAJOR[((d % 7) + 7) % 7] + 12 * Math.floor(d / 7); // major-scale degree -> semitones: 2 -> 4, 7 -> 12
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

// Standard comfortable ranges of the seven voice types, as MIDI notes (C4 = 60).
export const VOICE_TYPES = [
  { name: 'Bass', lo: 40, hi: 64, who: 'male', famous: 'Johnny Cash (bass-baritone), Barry White, Leonard Cohen',
    about: 'The lowest voice and the floor of every choir. A true bass is rare: most low male voices are bass-baritones.' },
  { name: 'Baritone', lo: 43, hi: 67, who: 'male', famous: 'Frank Sinatra, Elvis Presley, Justin Bieber, Joe Cocker',
    about: 'The most common male voice: warm in the middle with a solid low end. Most songs written for men sit right in it.' },
  { name: 'Tenor', lo: 48, hi: 72, who: 'male', famous: 'Bruno Mars, Ed Sheeran, Sam Smith, The Weeknd',
    about: 'The high male voice, bright and ringing at the top. Opera gives it most of the leading roles.' },
  { name: 'Countertenor', lo: 55, hi: 76, who: 'male', famous: 'Andreas Scholl, Philippe Jaroussky',
    about: 'A man singing in the alto range, mostly with a trained falsetto. Heard above all in Baroque music.' },
  { name: 'Contralto', lo: 53, hi: 77, who: 'female', famous: 'Alison Moyet, Sade, Suzanne Vega',
    about: 'The lowest female voice: dark, rich and rare. It overlaps a lot with a tenor.' },
  { name: 'Mezzo-soprano', lo: 57, hi: 81, who: 'female', famous: 'Adele, Beyoncé, Taylor Swift, Lady Gaga',
    about: 'The middle female voice and the most common one: full in the middle, flexible up high.' },
  { name: 'Soprano', lo: 60, hi: 84, who: 'female', famous: 'Céline Dion, Kylie Minogue, Ariana Grande',
    about: 'The highest voice: light and bright, with the top notes that carry over an orchestra.' },
];
// Kept for the range check's presets; a countertenor is a technique more than a natural range, so it is never guessed.
export const VOICES = VOICE_TYPES.filter((v) => v.name !== 'Countertenor').map((v) => [v.name, v.lo, v.hi]);
export const voiceType = (lo, hi) => VOICE_TYPES.filter((v) => v.name !== 'Countertenor')
  .reduce((b, v) => (Math.abs(v.lo - lo) + Math.abs(v.hi - hi) < Math.abs(b.lo - lo) + Math.abs(b.hi - hi) ? v : b));
export const voiceOf = (lo, hi) => voiceType(lo, hi).name;

// [semitones, name, a song whose first two notes rise by that interval]
export const INTERVALS = [
  [1, 'Minor 2nd', 'Jaws'], [2, 'Major 2nd', 'Happy Birthday'], [3, 'Minor 3rd', 'Greensleeves'],
  [4, 'Major 3rd', 'When the Saints'], [5, 'Perfect 4th', 'Here Comes the Bride'], [6, 'Tritone', 'The Simpsons'],
  [7, 'Perfect 5th', 'Twinkle Twinkle'], [8, 'Minor 6th', 'Love Story'], [9, 'Major 6th', 'My Bonnie'],
  [10, 'Minor 7th', 'Somewhere (West Side Story)'], [11, 'Major 7th', 'Take On Me (chorus)'], [12, 'Octave', 'Somewhere Over the Rainbow'],
];

const FIVE = [0, 2, 4, 5, 7, 5, 4, 2, 0];
const ARP = [0, 4, 7, 12, 7, 4, 0];

// tol: cents off the target that still count as in tune. Each unit tightens it.
export const UNITS = [
  { id: 'u1', title: 'First notes', icon: '🌱', open: true, lessons: [
    { id: '1.1', title: 'One note', desc: 'Hear a note, then sing it back. The notes stay close together.', tol: 50, kind: 'match', count: 6, span: 2, beat: 2 },
    { id: '1.2', title: 'Nearby notes', desc: 'A little more distance between the notes.', tol: 50, kind: 'match', count: 8, span: 4, beat: 2 },
    { id: '1.3', title: 'Hold it', desc: 'Hear the note, then hold it steady for three seconds.', tol: 50, kind: 'sustain', count: 4, secs: 3 },
    { id: '1.4', title: 'Across your range', desc: 'Notes from your whole comfortable range.', tol: 50, kind: 'match', count: 10, span: 9, beat: 1.8 },
  ] },
  { id: 'u2', title: 'Steps', icon: '🪜', after: 'u1', lessons: [
    { id: '2.1', title: 'Neighbours', desc: 'Two notes a step apart: 1-2-1.', tol: 40, kind: 'pattern', patterns: [[0, 2, 0]], keys: 4, beat: 0.9 },
    { id: '2.2', title: 'Three notes', desc: '1-2-3-2-1, moving up each round.', tol: 40, kind: 'pattern', patterns: [[0, 2, 4, 2, 0]], keys: 4, beat: 0.8 },
    { id: '2.3', title: 'Five-note scale', desc: 'The classic warm-up: up five notes and back.', tol: 40, kind: 'pattern', patterns: [FIVE], keys: 4, beat: 0.7 },
    { id: '2.4', title: 'Minor mood', desc: 'The same shapes in minor: the third is a half step lower.', tol: 40, kind: 'pattern', patterns: [[0, 2, 3, 2, 0], [0, 2, 3, 5, 7, 5, 3, 2, 0]], keys: 4, beat: 0.75 },
  ] },
  { id: 'u3', title: 'Leaps', icon: '🦘', after: 'u2', lessons: [
    { id: '3.1', title: 'Thirds', desc: 'Jump a third and back, major then minor.', tol: 35, kind: 'pattern', patterns: [[0, 4, 0], [0, 3, 0]], keys: 4, beat: 0.9 },
    { id: '3.2', title: 'Major chord', desc: 'Sing the notes of a chord: 1-3-5-3-1.', tol: 35, kind: 'pattern', patterns: [[0, 4, 7, 4, 0]], keys: 4, beat: 0.8 },
    { id: '3.3', title: 'Fifths and octaves', desc: 'Bigger jumps. Aim for the top note before you sing it.', tol: 35, kind: 'pattern', patterns: [[0, 7, 0], [0, 7, 12, 7, 0]], keys: 3, beat: 0.9 },
    { id: '3.4', title: 'Thirds pattern', desc: '1-3-2-4-3-5-4-2-1: a workout for your ear.', tol: 35, kind: 'pattern', patterns: [[0, 4, 2, 5, 4, 7, 5, 2, 0]], keys: 3, beat: 0.65 },
  ] },
  { id: 'u4', title: 'Control', icon: '🎯', after: 'u3', lessons: [
    { id: '4.1', title: 'Long notes', desc: 'Five seconds per note. Keep the line flat.', tol: 30, kind: 'sustain', count: 4, secs: 5 },
    { id: '4.2', title: 'Quick scale', desc: 'The five-note scale, faster.', tol: 30, kind: 'pattern', patterns: [FIVE], keys: 4, beat: 0.45 },
    { id: '4.3', title: 'Quick arpeggio', desc: '1-3-5-8-5-3-1, light and quick.', tol: 30, kind: 'pattern', patterns: [ARP], keys: 3, beat: 0.45 },
    { id: '4.4', title: 'Edges of your range', desc: 'Hold notes near your lowest and highest. Stay relaxed.', tol: 30, kind: 'sustain', count: 4, secs: 3, where: 'edges' },
  ] },
  { id: 'u5', title: 'Memory', icon: '🧠', after: 'u4', lessons: [
    { id: '5.1', title: 'Echo 3', desc: 'Hear a short tune, sing it back.', tol: 35, kind: 'melody', count: 5, len: 3, maxStep: 1, beat: 0.75 },
    { id: '5.2', title: 'Echo 4', desc: 'Four-note tunes with small jumps.', tol: 35, kind: 'melody', count: 5, len: 4, maxStep: 2, beat: 0.7 },
    { id: '5.3', title: 'Echo 5', desc: 'Five-note tunes with bigger jumps.', tol: 35, kind: 'melody', count: 5, len: 5, maxStep: 3, beat: 0.65 },
    { id: '5.4', title: 'Sing from the bars', desc: 'You hear only the first note. Read the rest from the bars.', tol: 35, kind: 'pattern', patterns: [[0, 2, 4, 2, 0], [0, 4, 7, 4, 0], FIVE], keys: 3, beat: 0.8, listen: false },
  ] },
  { id: 'u6', title: 'Ear', icon: '👂', open: true, lessons: [
    { id: '6.1', title: 'Higher or lower?', desc: 'Is the second note higher or lower than the first?', kind: 'quiz', quiz: 'hl', count: 10 },
    { id: '6.2', title: 'Big intervals', desc: 'Major 3rd, 5th and octave.', kind: 'quiz', quiz: 'interval', set: [4, 7, 12], dir: 'up', count: 10 },
    { id: '6.3', title: 'More intervals', desc: 'Six intervals, all rising.', kind: 'quiz', quiz: 'interval', set: [3, 4, 5, 7, 9, 12], dir: 'up', count: 10 },
    { id: '6.4', title: 'All intervals', desc: 'All twelve, rising or falling.', kind: 'quiz', quiz: 'interval', set: INTERVALS.map((x) => x[0]), dir: 'mixed', count: 12 },
  ] },
  { id: 'u7', title: 'Mastery', icon: '👑', after: 'u5', lessons: [
    { id: '7.1', title: 'Pro scale', desc: 'Five-note scales at ±15 cents.', tol: 15, kind: 'pattern', patterns: [FIVE], keys: 5, beat: 0.6 },
    { id: '7.2', title: 'Pro arpeggio', desc: 'Arpeggios at ±15 cents.', tol: 15, kind: 'pattern', patterns: [ARP], keys: 4, beat: 0.55 },
    { id: '7.3', title: 'Pro long notes', desc: 'Five steady seconds at ±15 cents.', tol: 15, kind: 'sustain', count: 4, secs: 5 },
    { id: '7.4', title: 'Pro echo', desc: 'Five-note tunes with big jumps at ±15 cents.', tol: 15, kind: 'melody', count: 6, len: 5, maxStep: 4, beat: 0.6 },
  ] },
];
for (const u of UNITS) for (const l of u.lessons) l.unit = u.id;
export const LESSONS = UNITS.flatMap((u) => u.lessons);
export const lessonById = (id) => LESSONS.find((l) => l.id === id);
export const unitOf = (l) => UNITS.find((u) => u.id === l.unit);

export const stars = (score) => (score >= 0.9 ? 3 : score >= 0.75 ? 2 : score >= 0.6 ? 1 : 0);
export const center = (lo, hi) => lo + Math.round((hi - lo) * 0.4); // a little below the middle: easiest to sing
const starred = (progress, id) => (progress[id]?.stars ?? 0) > 0;

// A lesson opens when the one before it has a star; a unit opens when the unit it follows is all starred.
export function unlocked(id, progress) {
  const l = lessonById(id), u = unitOf(l), i = u.lessons.indexOf(l);
  if (i > 0) return starred(progress, u.lessons[i - 1].id);
  return u.open || UNITS.find((x) => x.id === u.after).lessons.every((x) => starred(progress, x.id));
}

// First open lesson without a star, else the open one with the fewest stars.
export function nextLesson(progress, filter = () => true) {
  const open = LESSONS.filter((l) => filter(l) && unlocked(l.id, progress));
  const s = (l) => progress[l.id]?.stars ?? 0;
  return open.find((l) => !s(l)) ?? open.reduce((a, b) => (s(b) < s(a) ? b : a));
}

export const dailyPlan = (progress) => [
  { kind: 'posture', name: 'Posture' },
  { kind: 'breath', name: 'Breath' },
  { kind: 'siren', name: 'Sirens' },
  { kind: 'hum', name: 'Hum' },
  { kind: 'lesson', id: nextLesson(progress, (l) => l.kind !== 'quiz').id },
  { kind: 'lesson', id: nextLesson(progress, (l) => l.kind === 'quiz').id, count: 5 },
  { kind: 'cooldown', name: 'Cool-down' },
];

// Rounds to sing: { notes, beat (seconds per note), listen (play all notes first, or only the first) }.
// Returns [] when the range is too narrow for the lesson.
export function rounds(lesson, lo, hi, rnd = Math.random) {
  const pick = (a, b) => a + Math.floor(rnd() * (b - a + 1));
  const c = center(lo, hi), out = [];
  if (lesson.kind === 'match') {
    const a = clamp(c - (lesson.span >> 1), lo, hi), b = Math.min(hi, a + lesson.span);
    let prev;
    for (let i = 0; i < lesson.count; i++) {
      let m;
      do m = pick(a, b); while (m === prev && b > a);
      prev = m;
      out.push({ notes: [m], beat: lesson.beat, listen: true });
    }
  } else if (lesson.kind === 'sustain') {
    if (hi - lo < 4) return [];
    for (let i = 0; i < lesson.count; i++) {
      const m = lesson.where === 'edges' ? (i % 2 ? hi - 1 : lo + 1) : clamp(c + pick(-2, 2), lo, hi);
      out.push({ notes: [m], beat: lesson.secs, listen: false });
    }
  } else if (lesson.kind === 'pattern') {
    const top = Math.max(...lesson.patterns.flat());
    if (hi - lo < top) return [];
    const start = clamp(c - 4, lo, hi - top), roots = hi - top - lo + 1;
    for (let k = 0; k < lesson.keys; k++) {
      const root = lo + ((start - lo + k) % roots); // climb a half step per round, wrapping at the top
      out.push({ notes: lesson.patterns[k % lesson.patterns.length].map((p) => root + p), beat: lesson.beat, listen: lesson.listen ?? true });
    }
  } else if (lesson.kind === 'melody') {
    for (let i = 0; i < lesson.count; i++) {
      let d = pick(0, 4);
      const ds = [d];
      while (ds.length < lesson.len) {
        d = clamp(d + pick(1, lesson.maxStep) * (rnd() < 0.5 ? -1 : 1), 0, 7);
        if (d !== ds.at(-1)) ds.push(d);
      }
      const semis = ds.map(deg), top = Math.max(...semis), root = clamp(c - 4, lo, hi - top);
      if (root < lo || root + top > hi) return [];
      out.push({ notes: semis.map((s) => root + s), beat: lesson.beat, listen: true });
    }
  }
  return out;
}

export function quizQuestion(lesson, rnd = Math.random) {
  const pick = (a, b) => a + Math.floor(rnd() * (b - a + 1));
  if (lesson.quiz === 'hl') {
    const d = pick(1, 5) * (rnd() < 0.5 ? -1 : 1), a = pick(52, 62);
    return { notes: [a, a + d], together: false, options: [t('Lower'), t('Higher')], answer: d > 0 ? 1 : 0,
      explain: d > 0 ? tn(d, 'It went up {n} half step.', 'It went up {n} half steps.') : tn(-d, 'It went down {n} half step.', 'It went down {n} half steps.') };
  }
  const iv = lesson.set[pick(0, lesson.set.length - 1)], a = pick(48, 59);
  const down = lesson.dir === 'down' || (lesson.dir === 'mixed' && rnd() < 0.5);
  const [, name, song] = INTERVALS[iv - 1];
  return { notes: down ? [a + iv, a] : [a, a + iv], together: false, options: lesson.set.map((s) => t(INTERVALS[s - 1][1])),
    answer: lesson.set.indexOf(iv), explain: t(down ? 'Falling {name}: think "{song}", sung upward.' : '{name}: think "{song}".', { name: t(name), song }) };
}

// Full reported ranges, falsetto and whistle notes included: https://vocalcheck.io/celebrity-vocal-ranges/
export const SINGERS = [
  ['Mariah Carey', 41, 104], ['Ariana Grande', 50, 100], ['Christina Aguilera', 48, 96], ['Céline Dion', 47, 88],
  ['Beyoncé', 45, 88], ['Lady Gaga', 42, 84], ['Alison Moyet', 44, 86], ['Kylie Minogue', 49, 90], ['Nicki Minaj', 46, 88],
  ['Sade Adu', 47, 87], ['Whitney Houston', 45, 84], ['Adele', 48, 83], ['Rihanna', 47, 80], ['Taylor Swift', 46, 79],
  ['Suzanne Vega', 45, 75], ['Axl Rose', 29, 94], ['Prince', 40, 95], ['Jack White', 36, 93], ['Freddie Mercury', 41, 89],
  ['Tom Petty', 36, 82], ['Michael Jackson', 39, 78], ['Chris Brown', 42, 85], ['Jason Wade', 34, 76], ['Joe Cocker', 40, 80],
  ['Shawn Mendes', 41, 81], ['Elvis Presley', 34, 68], ['Sam Smith', 48, 82], ['The Weeknd', 41, 80], ['Johnny Cash', 34, 67],
  ['Ed Sheeran', 43, 74], ['Justin Bieber', 45, 77], ['Zac Brown', 39, 72], ['Bruno Mars', 48, 76], ['Frank Sinatra', 43, 69],
];
// Lowest and highest sung note of the recording, from sheet music: https://findkaraoke.net/karaoke-song-list
export const SONGS = [
  ["Can't Help Falling in Love", 'Elvis Presley', 45, 61], ["Ain't No Sunshine", 'Bill Withers', 52, 67], ['Africa', 'Toto', 47, 69],
  ['Creep', 'TLC', 60, 77], ["Don't Stop Believin'", 'Journey', 49, 73], ['Fly Me to the Moon', 'Frank Sinatra', 43, 67],
  ['Hurt', 'Johnny Cash', 41, 55], ['Ring of Fire', 'Johnny Cash', 42, 57], ['Hotel California', 'Eagles', 52, 70],
  ['Jolene', 'Dolly Parton', 59, 76], ['My Way', 'Frank Sinatra', 43, 66], ['Rolling in the Deep', 'Adele', 58, 74],
];
// Rough comfortable ranges of untrained adults, about 1.5 octaves.
export const TYPICAL = [['Typical man', 45, 64], ['Typical woman', 57, 76]];

const overlap = (lo, hi, a, b) => Math.max(0, Math.min(hi, b) - Math.max(lo, a)) / (Math.max(hi, b) - Math.min(lo, a));
// Singers whose range is most like yours: shared notes over all notes of both (intersection over union).
export const closestSingers = (lo, hi, n = 3) => [...SINGERS].sort((x, y) => overlap(lo, hi, y[1], y[2]) - overlap(lo, hi, x[1], x[2])).slice(0, n);
// Singers whose range holds all of yours, tightest first.
export const containingSingers = (lo, hi, n = 3) => SINGERS.filter(([, a, b]) => a <= lo && b >= hi).sort((x, y) => x[2] - x[1] - (y[2] - y[1])).slice(0, n);

// Smallest key change that fits a song into your range, in any octave: { key: -6..6 half steps, octave: -1, 0 or 1 },
// or null when the song spans more than your range.
export function songFit(lo, hi, a, b) {
  let best = null;
  for (let key = -6; key <= 6; key++)
    for (const octave of [0, -1, 1, -2, 2]) {
      const t = key + 12 * octave;
      if (a + t >= lo && b + t <= hi && (!best || Math.abs(key) < Math.abs(best.key))) best = { key, octave };
    }
  return best;
}

// Public-domain sing-alongs: traditional tunes, or composers and lyricists dead for over 70 years.
// notes: "C4:1" is a note and its length in beats, "r:0.5" a rest. words: one syllable per note,
// hyphens join syllables of a word, "/" starts a new lyric line, "_" holds the last syllable onto the next note.
const KARAOKE_SRC = [
  { id: 'twinkle', title: 'Twinkle, Twinkle, Little Star', by: 'Traditional, words Jane Taylor (1806)', bpm: 100,
    notes: 'C4:1 C4:1 G4:1 G4:1 A4:1 A4:1 G4:2 F4:1 F4:1 E4:1 E4:1 D4:1 D4:1 C4:2 G4:1 G4:1 F4:1 F4:1 E4:1 E4:1 D4:2 G4:1 G4:1 F4:1 F4:1 E4:1 E4:1 D4:2 C4:1 C4:1 G4:1 G4:1 A4:1 A4:1 G4:2 F4:1 F4:1 E4:1 E4:1 D4:1 D4:1 C4:2',
    words: 'Twin-kle, twin-kle, lit-tle star, / How I won-der what you are! / Up a-bove the world so high, / Like a dia-mond in the sky. / Twin-kle, twin-kle, lit-tle star, / How I won-der what you are!' },
  { id: 'mary', title: 'Mary Had a Little Lamb', by: 'Traditional, words Sarah Josepha Hale (1830)', bpm: 110,
    notes: 'E4:1 D4:1 C4:1 D4:1 E4:1 E4:1 E4:2 D4:1 D4:1 D4:2 E4:1 G4:1 G4:2 E4:1 D4:1 C4:1 D4:1 E4:1 E4:1 E4:1 E4:1 D4:1 D4:1 E4:1 D4:1 C4:4',
    words: 'Ma-ry had a lit-tle lamb, / lit-tle lamb, lit-tle lamb, / Ma-ry had a lit-tle lamb, its / fleece was white as snow.' },
  { id: 'jacques', title: 'Are You Sleeping (Frère Jacques)', by: 'Traditional French round', bpm: 110,
    meter: 4, offset: 0, chords: 'C:16 G7:2 C:2 G7:2 C:2 C:1 G:1 C:2 C:1 G:1 C:2',
    notes: 'C4:1 D4:1 E4:1 C4:1 C4:1 D4:1 E4:1 C4:1 E4:1 F4:1 G4:2 E4:1 F4:1 G4:2 G4:0.5 A4:0.5 G4:0.5 F4:0.5 E4:1 C4:1 G4:0.5 A4:0.5 G4:0.5 F4:0.5 E4:1 C4:1 C4:1 G3:1 C4:2 C4:1 G3:1 C4:2',
    words: 'Are you sleep-ing, are you sleep-ing, / Bro-ther John, Bro-ther John? / Mor-ning bells are ring-ing, mor-ning bells are ring-ing, / Ding, dang, dong. Ding, dang, dong.' },
  { id: 'row', title: 'Row, Row, Row Your Boat', by: 'Traditional (1852)', bpm: 100,
    meter: 3, offset: 0, chords: 'C:9 G7:3 C:6 G7:3 C:3',
    notes: 'C4:1.5 C4:1.5 C4:1 D4:0.5 E4:1.5 E4:1 D4:0.5 E4:1 F4:0.5 G4:3 C5:0.5 C5:0.5 C5:0.5 G4:0.5 G4:0.5 G4:0.5 E4:0.5 E4:0.5 E4:0.5 C4:0.5 C4:0.5 C4:0.5 G4:1 F4:0.5 E4:1 D4:0.5 C4:3',
    words: 'Row, row, row your boat, / gent-ly down the stream. / Mer-ri-ly, mer-ri-ly, mer-ri-ly, mer-ri-ly, / life is but a dream.' },
  { id: 'joy', title: 'Ode to Joy', by: 'Beethoven, words Friedrich Schiller', bpm: 100,
    notes: 'E4:1 E4:1 F4:1 G4:1 G4:1 F4:1 E4:1 D4:1 C4:1 C4:1 D4:1 E4:1 E4:1.5 D4:0.5 D4:2 E4:1 E4:1 F4:1 G4:1 G4:1 F4:1 E4:1 D4:1 C4:1 C4:1 D4:1 E4:1 D4:1.5 C4:0.5 C4:2',
    words: 'Freu-de, schö-ner Göt-ter-fun-ken, / Toch-ter aus E-ly-si-um, / Wir be-tre-ten feu-er-trun-ken, / Himm-li-sche, dein Hei-lig-tum!' },
  { id: 'jingle', title: 'Jingle Bells', by: 'James Lord Pierpont (1857)', bpm: 120,
    notes: 'E4:1 E4:1 E4:2 E4:1 E4:1 E4:2 E4:1 G4:1 C4:1.5 D4:0.5 E4:4 F4:1 F4:1 F4:1.5 F4:0.5 F4:1 E4:1 E4:1 E4:0.5 E4:0.5 E4:1 D4:1 D4:1 E4:1 D4:2 G4:2 E4:1 E4:1 E4:2 E4:1 E4:1 E4:2 E4:1 G4:1 C4:1.5 D4:0.5 E4:4 F4:1 F4:1 F4:1.5 F4:0.5 F4:1 E4:1 E4:1 E4:0.5 E4:0.5 G4:1 G4:1 F4:1 D4:1 C4:4',
    words: 'Jin-gle bells, jin-gle bells, jin-gle all the way! / Oh, what fun it is to ride in a one-horse o-pen sleigh, hey! / Jin-gle bells, jin-gle bells, jin-gle all the way! / Oh, what fun it is to ride in a one-horse o-pen sleigh!' },
  { id: 'merry', title: 'We Wish You a Merry Christmas', by: 'Traditional English carol', bpm: 110,
    notes: 'D4:1 G4:1 G4:0.5 A4:0.5 G4:0.5 F#4:0.5 E4:1 E4:1 E4:1 A4:1 A4:0.5 B4:0.5 A4:0.5 G4:0.5 F#4:1 D4:1 D4:1 B4:1 B4:0.5 C5:0.5 B4:0.5 A4:0.5 G4:1 E4:1 D4:0.5 D4:0.5 E4:1 A4:1 F#4:1 G4:2',
    words: 'We wish you a mer-ry Christ-mas, / we wish you a mer-ry Christ-mas, / we wish you a mer-ry Christ-mas, / and a hap-py new year!' },
  { id: 'silent', title: 'Silent Night', by: 'Franz Xaver Gruber (1818), words Joseph Mohr, English John Freeman Young', bpm: 140,
    notes: 'G4:1.5 A4:0.5 G4:1 E4:3 G4:1.5 A4:0.5 G4:1 E4:3 D5:2 D5:1 B4:3 C5:2 C5:1 G4:3 A4:2 A4:1 C5:1.5 B4:0.5 A4:1 G4:1.5 A4:0.5 G4:1 E4:3 A4:2 A4:1 C5:1.5 B4:0.5 A4:1 G4:1.5 A4:0.5 G4:1 E4:3 D5:2 D5:1 F5:1.5 D5:0.5 B4:1 C5:3 E5:3 C5:1.5 G4:0.5 E4:1 G4:1.5 F4:0.5 D4:1 C4:6',
    words: 'Si-lent _ night, ho-ly _ night, / All is calm, all is bright, / \'Round yon Vir-gin _ Mo-ther and Child, / Ho-ly In-fant so ten-der and mild, / Sleep in hea-ven-ly peace, _ / Sleep in hea-ven-ly _ peace.' },
  { id: 'deck', title: 'Deck the Halls', by: 'Traditional Welsh, words Thomas Oliphant (1862)', bpm: 120,
    notes: 'G4:1.5 F4:0.5 E4:1 D4:1 C4:1 D4:1 E4:1 C4:1 D4:0.5 E4:0.5 F4:0.5 D4:0.5 E4:1.5 D4:0.5 C4:1 B3:1 C4:2 G4:1.5 F4:0.5 E4:1 D4:1 C4:1 D4:1 E4:1 C4:1 D4:0.5 E4:0.5 F4:0.5 D4:0.5 E4:1.5 D4:0.5 C4:1 B3:1 C4:2 D4:1.5 E4:0.5 F4:1 D4:1 E4:1.5 F4:0.5 G4:1 D4:1 E4:0.5 F#4:0.5 G4:1 A4:0.5 B4:0.5 C5:1 B4:1 A4:1 G4:2 G4:1.5 F4:0.5 E4:1 D4:1 C4:1 D4:1 E4:1 C4:1 A4:0.5 A4:0.5 A4:0.5 A4:0.5 G4:1.5 F4:0.5 E4:1 D4:1 C4:2',
    words: 'Deck the halls with boughs of hol-ly, Fa la la la la, la la la la. / \'Tis the sea-son to be jol-ly, Fa la la la la, la la la la. / Don we now our gay ap-pa-rel, Fa la la, la la la, la la la. / Troll the an-cient Yule-tide ca-rol, Fa la la la la, la la la la.' },
  { id: 'wenceslas', title: 'Good King Wenceslas', by: 'Piae Cantiones (1582), words John Mason Neale (1853)', bpm: 110,
    notes: 'G4:1 G4:1 G4:1 A4:1 G4:1 G4:1 D4:2 E4:1 D4:1 E4:1 F#4:1 G4:2 G4:2 G4:1 G4:1 G4:1 A4:1 G4:1 G4:1 D4:2 E4:1 D4:1 E4:1 F#4:1 G4:2 G4:2 D5:1 C5:1 B4:1 A4:1 B4:1 A4:1 G4:2 E4:1 D4:1 E4:1 F#4:1 G4:2 G4:2 D4:1 D4:1 E4:1 F#4:1 G4:1 G4:1 A4:2 D5:1 C5:1 B4:1 A4:1 G4:2 C5:2 G4:4',
    words: 'Good King Wen-ces-las looked out / On the feast of Ste-phen, / When the snow lay round a-bout, / Deep and crisp and e-ven. / Bright-ly shone the moon that night, / Though the frost was cru-el, / When a poor man came in sight, / Gath-\'ring win-ter fu-_ el.' },
  { id: 'tannenbaum', title: 'O Christmas Tree (O Tannenbaum)', by: 'Silesian folk tune, words Ernst Anschütz (1824)', bpm: 90,
    notes: 'D4:0.5 G4:0.75 G4:0.25 G4:1 A4:1 B4:0.75 B4:0.25 B4:1.5 B4:0.5 A4:0.5 B4:0.5 C5:1 F#4:1 A4:1 G4:1 r:0.5 D5:0.5 D5:0.5 B4:0.5 E5:1.5 D5:0.5 D5:0.5 C5:0.5 C5:1.5 C5:0.5 C5:0.5 A4:0.5 D5:1.5 C5:0.5 C5:0.5 B4:0.5 B4:1 r:0.5 D4:0.5 G4:0.75 G4:0.25 G4:1 A4:1 B4:0.75 B4:0.25 B4:1.5 B4:0.5 A4:0.5 B4:0.5 C5:1 F#4:1 A4:1 G4:2',
    words: 'O Tan-nen-baum, o Tan-nen-baum, / wie treu sind dei-ne Blät-ter! / Du grünst nicht nur zur Som-mer-zeit, / nein, auch im Win-ter, wenn es schneit. / O Tan-nen-baum, o Tan-nen-baum, / wie treu sind dei-ne Blät-ter!' },
  { id: 'joy-world', title: 'Joy to the World', by: 'Lowell Mason (1839) after Handel, words Isaac Watts (1719)', bpm: 102,
    notes: 'D5:1 C#5:0.75 B4:0.25 A4:1.5 G4:0.5 F#4:1 E4:1 D4:1.5 A4:0.5 B4:1.5 B4:0.5 C#5:1.5 C#5:0.5 D5:3.5 D5:0.5 D5:0.5 C#5:0.5 B4:0.5 A4:0.5 A4:0.75 G4:0.25 F#4:0.5 D5:0.5 D5:0.5 C#5:0.5 B4:0.5 A4:0.5 A4:0.75 G4:0.25 F#4:0.5 F#4:0.5 F#4:0.5 F#4:0.5 F#4:0.5 F#4:0.25 G4:0.25 A4:1.5 G4:0.25 F#4:0.25 E4:0.5 E4:0.5 E4:0.5 E4:0.25 F#4:0.25 G4:1.5 F#4:0.25 E4:0.25 F#4:0.5 D5:1 B4:0.5 A4:0.75 G4:0.25 F#4:0.5 G4:0.5 F#4:1 E4:1 D4:2',
    words: 'Joy to the world, the Lord is come! / Let earth re-ceive her King; / Let ev-ery heart pre-pare Him room, / And heav\'n _ and _ na-ture sing, / And heav\'n and na-ture _ sing, / And _ heav\'n and na-ture _ sing, / And _ heav\'n, _ and heav\'n _ and _ na-ture sing!' },
  // Converted from the LilyPond melody scores in each carol's Wikipedia article.
  { id: "manger", title: "Away in a Manger", by: "James R. Murray (1887), words anonymous", bpm: 100,
    notes: "C5:1 C5:1.5 A#4:0.5 A4:1 A4:1.5 G4:0.5 F4:1 F4:1 E4:1 D4:1 C4:2 C4:1 C4:1.5 D4:0.5 C4:1 C4:1 G4:1 E4:1 D4:1 C4:1 F4:1 A4:2 C5:1 C5:1.5 A#4:0.5 A4:1 A4:1.5 G4:0.5 F4:1 F4:1 E4:1 D4:1 C4:2 C4:1 A#4:1.5 A4:0.5 G4:1 A4:1 G4:1 F4:1 G4:1 D4:1 E4:1 F4:2",
    words: "A-way in a man-ger, / No crib for a bed, / The lit-tle Lord Je-sus / Laid down His sweet head. / The stars in the sky _ / Looked down where He lay, / The lit-tle Lord Je-sus / A-sleep on the hay." },
  { id: "hark", title: "Hark! The Herald Angels Sing", by: "Felix Mendelssohn (1840), words Charles Wesley", bpm: 100,
    notes: "C4:1 F4:1 F4:1.5 E4:0.5 F4:1 A4:1 A4:1 G4:1 C5:1 C5:1 C5:1.5 A#4:0.5 A4:1 G4:1 A4:2 C4:1 F4:1 F4:1.5 E4:0.5 F4:1 A4:1 A4:1 G4:1 C5:1 G4:1 G4:1.5 E4:0.5 E4:1 D4:1 C4:2 C5:1 C5:1 C5:1 F4:1 A#4:1 A4:1 A4:1 G4:1 C5:1 C5:1 C5:1 F4:1 A#4:1 A4:1 A4:1 G4:1 D5:1 D5:1 D5:1 C5:1 A#4:1 A4:1 A#4:2 G4:1 A4:0.5 A#4:0.5 C5:1.5 F4:0.5 F4:1 G4:1 A4:2 D5:1.5 D5:0.5 D5:1 C5:1 A#4:1 A4:1 A#4:2 G4:1 A4:0.5 A#4:0.5 C5:1.5 F4:0.5 F4:1 G4:1 F4:2",
    words: "Hark! the her-ald an-gels sing, _ / Glo-ry to the new-born King; / peace on earth, and mer-cy mild, _ / God and sin-ners rec-on-ciled! / Joy-ful, all ye na-tions rise, _ / join the tri-umph of the skies; _ / With th'an-gel-ic host pro-claim / Christ is _ born in Beth-le-hem! / Hark! the her-ald an-gels sing, / Glo-ry _ to the new-born king." },
  { id: "kings", title: "We Three Kings", by: "John Henry Hopkins Jr. (1857)", bpm: 110,
    notes: "B4:1 A4:0.5 G4:1 E4:0.5 F#4:0.5 G4:0.5 F#4:0.5 E4:1 r:0.5 G4:1 G4:0.5 A4:1 A4:0.5 B4:1 B4:0.5 D5:0.5 C5:0.5 B4:0.5 A4:0.5 B4:0.5 A4:0.5 G4:1 F#4:0.5 E4:1 r:0.5 F#4:1 A4:0.5 G4:1 G4:0.5 G4:1 D4:0.5 G4:1 E4:0.5 G4:1 r:0.5 G4:1 G4:0.5 A4:1 B4:0.5 C5:1 B4:0.5 A4:1 B4:0.5 G4:1 G4:0.5 G4:1 D4:0.5 G4:1 E4:0.5 G4:1.5",
    words: "We three kings of O-ri-ent are, / Field and foun-tain, Moor and moun-_ tain, / Fol-low-ing yon-der star. / O _ star of won-der, star of night, / West-ward lead-ing, / Still pro-ceed-ing, / Guide us to Thy per-fect light." },
  { id: "angels", title: "Angels We Have Heard on High", by: "Traditional French carol", bpm: 100,
    notes: "A4:1 A4:1 A4:1 C5:1 C5:1.5 A#4:0.5 A4:2 A4:1 G4:1 A4:1 C5:1 A4:1.5 G4:0.5 F4:2 A4:1 A4:1 A4:1 C5:1 C5:1.5 A#4:0.5 A4:2 A4:1 G4:1 A4:1 C5:1 A4:1.5 G4:0.5 F4:2 C5:2 D5:0.5 C5:0.5 A#4:0.5 A4:0.5 A#4:2 C5:0.5 A#4:0.5 A4:0.5 G4:0.5 A4:2 A#4:0.5 A4:0.5 G4:0.5 F4:0.5 G4:1.5 C4:0.5 C4:2 F4:1 G4:1 A4:1 A#4:1 A4:2 G4:2 C5:2 D5:0.5 C5:0.5 A#4:0.5 A4:0.5 A#4:2 C5:0.5 A#4:0.5 A4:0.5 G4:0.5 A4:2 A#4:0.5 A4:0.5 G4:0.5 F4:0.5 G4:1.5 C4:0.5 C4:2 F4:1 G4:1 A4:1 A#4:1 A4:2 G4:2 F4:4",
    words: "An-gels we have heard on high / Sweet-ly sing-ing o'er the plains, / And the moun-tains in re-ply / E-cho-ing their joy-ous strains. / Glo-_ _ _ _ _ _ _ _ _ _ _ _ _ _ _ ri-a in ex-cel-sis De-o! / Glo-_ _ _ _ _ _ _ _ _ _ _ _ _ _ _ ri-a in ex-cel-sis De-_ o!" },
  { id: "dingdong", title: "Ding Dong Merrily on High", by: "Thoinot Arbeau (1588), words George Woodward", bpm: 110,
    notes: "A#4:1 A#4:1 C5:0.5 A#4:0.5 A4:0.5 G4:0.5 F4:3 F4:1 G4:1 A#4:1 A#4:1 A4:1 A#4:2 A#4:2 A#4:1 A#4:1 C5:0.5 A#4:0.5 A4:0.5 G4:0.5 F4:3 F4:1 G4:1 A#4:1 A#4:1 A4:1 A#4:2 A#4:2 F5:1.5 D#5:0.5 D5:0.5 D#5:0.5 F5:0.5 D5:0.5 D#5:1.5 D5:0.5 C5:0.5 D5:0.5 D#5:0.5 C5:0.5 D5:1.5 C5:0.5 A#4:0.5 C5:0.5 D5:0.5 A#4:0.5 C5:1.5 A#4:0.5 A4:0.5 A#4:0.5 C5:0.5 A4:0.5 A#4:1.5 A4:0.5 G4:0.5 A4:0.5 A#4:0.5 G4:0.5 A4:1.5 G4:0.5 F4:1 F4:1 G4:1 A#4:1 A#4:1 A4:1 A#4:2 A#4:2",
    words: "Ding dong! Mer-ri-ly on high, / In heav'n the bells are ring-ing: / Ding dong! Ve-ri-ly the sky / Is riv'n with an-gel sing-ing, / Glo-_ _ _ _ _ _ _ _ _ _ _ _ _ _ _ _ _ _ _ _ _ _ _ _ _ _ _ _ _ _ ri-a, Ho-san-na in ex-cel-sis!" },
  { id: "holly", title: "The Holly and the Ivy", by: "Traditional English carol", bpm: 100,
    notes: "G4:1 G4:0.5 G4:0.5 G4:1 E5:1 D5:1 B4:1.5 G4:0.5 G4:0.5 G4:0.5 G4:1 E5:1 D5:2 D5:0.5 C5:0.5 B4:0.5 A4:0.5 G4:1 B4:0.5 B4:0.5 E4:0.5 E4:0.5 D4:1 G4:0.5 A4:0.5 B4:0.5 C5:0.5 B4:1 A4:1 G4:2 r:0.5 G4:0.5 G4:0.5 G4:0.5 G4:1 E5:1 D5:1 B4:1 G4:0.5 G4:0.5 G4:0.5 G4:0.5 G4:1 E5:1 D5:2 D5:0.5 C5:0.5 B4:0.5 A4:0.5 G4:1 B4:1 E4:0.5 E4:0.5 D4:1 G4:0.5 A4:0.5 B4:0.5 C5:0.5 B4:1 A4:1 G4:2",
    words: "The hol-ly and the i-vy, / When they are both full grown, / Of _ all the trees that are in the wood, / The _ hol-ly bears the crown. / The ri-sing of the sun _ / And the run-ning of the deer, / The _ play-ing of the mer-ry or-gan, / Sweet sing-ing in the choir." },
  { id: "royal", title: "Once in Royal David's City", by: "Henry John Gauntlett (1849), words Cecil Frances Alexander", bpm: 90,
    notes: "C4:1 E4:1 F4:1.5 F4:0.5 F4:0.5 E4:0.5 F4:0.5 G4:0.5 G4:1 F4:1 F4:1 A4:1 C5:1.5 A4:0.5 A4:0.5 G4:0.5 F4:0.5 E4:0.5 F4:2 C4:1 E4:1 F4:1.5 F4:0.5 F4:0.5 E4:0.5 F4:0.5 G4:0.5 G4:1 F4:1 F4:1 A4:1 C5:1.5 A4:0.5 A4:0.5 G4:0.5 F4:0.5 E4:0.5 F4:2 D5:1 D5:1 C5:1.5 F4:0.5 A#4:1 A#4:1 A4:2 D5:1 D5:1 C5:1.5 A4:0.5 A4:0.5 G4:0.5 F4:0.5 E4:0.5 F4:2",
    words: "Once in roy-al Da-_ vid's _ ci-ty / stood a low-ly cat-_ tle _ shed, / Where a moth-er laid _ her _ ba-by / in a man-ger for _ his _ bed: / Ma-ry was that moth-er mild, / Je-sus Christ her lit-_ tle _ child." },
  { id: "auld", title: "Auld Lang Syne", by: "Traditional Scottish, words Robert Burns (1788)", bpm: 90,
    notes: "C4:1 F4:1.5 F4:0.5 F4:1 A4:1 G4:1.5 F4:0.5 G4:1 A4:1 F4:1.5 F4:0.5 A4:1 C5:1 D5:3 D5:1 C5:1.5 A4:0.5 A4:1 F4:1 G4:1.5 F4:0.5 G4:1 A4:1 F4:1.5 D4:0.5 D4:1 C4:1 F4:3 D5:1 C5:1.5 A4:0.5 A4:1 F4:1 G4:1.5 F4:0.5 G4:1 D5:1 C5:1.5 A4:0.5 A4:1 C5:1 D5:3 D5:1 C5:1.5 A4:0.5 A4:1 F4:1 G4:1.5 F4:0.5 G4:1 A4:1 F4:1.5 D4:0.5 D4:1 C4:1 F4:3",
    words: "Should auld ac-quain-tance be for-got, / and ne-ver brought to mind? / Should auld ac-quain-tance be for-got, / and auld _ lang _ syne? / For auld _ lang _ syne, / my jo, for auld _ lang _ syne, / we'll tak' a cup o' kind-ness yet, / for auld _ lang _ syne." },
];

const PC = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
// "F#4" -> 66, "Bb3" -> 58
export const noteMidi = (n) => {
  const [, l, acc, oct] = n.match(/^([A-G])([#b]?)(-?\d)$/);
  return 12 * (+oct + 1) + PC[l] + (acc === '#' ? 1 : acc === 'b' ? -1 : 0);
};

// One entry per note: {m, b: start beat, d: beats, w: syllable, line}; lines: the lyric lines as syllable lists.
export function parseSong(s) {
  const lines = s.words.split('/').map((l) => l.trim().split(/\s+/).flatMap((word) =>
    word.split('-').map((syl, i, all) => syl + (i < all.length - 1 ? '-' : ''))));
  const syl = lines.flatMap((l, line) => l.map((w) => ({ w, line })));
  let b = 0;
  const notes = [];
  for (const tok of s.notes.split(/\s+/)) {
    const [n, d] = tok.split(':');
    if (n !== 'r') notes.push({ m: noteMidi(n), b, d: +d, ...syl[notes.length] });
    b += +d;
  }
  return { ...s, notes, lines, beats: b, lo: Math.min(...notes.map((n) => n.m)), hi: Math.max(...notes.map((n) => n.m)) };
}
export const KARAOKE = [...KARAOKE_SRC, ...SK_SONGS, ...CLASSIC_SONGS].map(parseSong);

// Half steps to move a song so its middle sits in the middle of the singer's range.
export const songKey = (song, lo, hi) => Math.round((lo + hi) / 2 - (song.lo + song.hi) / 2);

// The learning ladder: 1 hum note by note, 2 hum line by line, 3 sing line by line, 4 sing along.
// Tier 4 keeps the id it always had, so stars earned before the ladder still count.
export const tierId = (id, n) => (n === 4 ? `song:${id}` : `song:${id}:t${n}`);
const tierStarred = (lessons, id, n) => starred(lessons, tierId(id, n));
// Tier 1 and the sing-along are always open. Tiers 2 and 3 open with a star on the tier before, or on
// any later one: someone who already sang the song needn't climb back up.
export const tierOpen = (lessons, id, n) => n === 1 || n === 4 || [1, 2, 3, 4].some((k) => k >= n - 1 && tierStarred(lessons, id, k));
// The tier after the highest one with a star: 1 for a new song, 4 once the song is sung.
export function nextTier(lessons, id) {
  let n = 4;
  while (n > 0 && !tierStarred(lessons, id, n)) n--;
  return Math.min(4, n + 1);
}

// Tier 1 steps as lists of note indices: repeats of one pitch within a lyric line are hummed as one
// held note, at most three of them. Twinkle "C C G G A A G" -> [[0, 1], [2, 3], [4, 5], [6]].
export function noteSteps(notes) {
  const steps = [];
  notes.forEach((n, k) => {
    const s = steps.at(-1), p = notes[k - 1];
    if (s && s.length < 3 && p.m === n.m && p.line === n.line) s.push(k);
    else steps.push([k]);
  });
  return steps;
}

// Tiers 2 and 3: one phrase per lyric line, split evenly when longer than max notes.
// Each phrase: { line, idx: note indices, notes: [{m, b, d, w}] with b counted from the phrase start }.
export function songPhrases(notes, max = 12) {
  const lines = [];
  notes.forEach((n, k) => { if (lines.at(-1)?.line !== n.line) lines.push({ line: n.line, idx: [] }); lines.at(-1).idx.push(k); });
  return lines.flatMap(({ line, idx }) => {
    const parts = Math.ceil(idx.length / max), size = Math.ceil(idx.length / parts);
    return Array.from({ length: parts }, (_, i) => {
      const part = idx.slice(i * size, (i + 1) * size), b0 = notes[part[0]].b;
      return { line, idx: part, notes: part.map((k) => ({ ...notes[k], b: notes[k].b - b0 })) };
    });
  });
}

export const XMAS = new Set([...SK_SONGS.filter((s) => s.cat === 'sk-xmas').map((s) => s.id), 'silent', 'deck', 'wenceslas', 'tannenbaum', 'joy-world', 'jingle', 'merry', 'manger', 'hark', 'kings', 'angels', 'dingdong', 'holly', 'royal', 'auld']);

// 1 easy, 2 medium, 3 hard: from the span, the shortest notes and the widest leap.
export function songLevel(sg) {
  const span = sg.hi - sg.lo, quick = sg.notes.filter((n) => n.d < 0.5).length / sg.notes.length;
  const leap = Math.max(...sg.notes.slice(1).map((n, i) => Math.abs(n.m - sg.notes[i].m)));
  const runs = sg.notes.filter((n) => n.w === '_').length / sg.notes.length; // long melismas like a Gloria
  const pts = (span > 9) + (span > 12) + (quick > 0.1) + (leap > 7) + (runs > 0.2) + (sg.notes.length > 60);
  return pts <= 1 ? 1 : pts <= 2 ? 2 : 3;
}

// Songs for this voice: those that fit the range first, unsung before sung, then easier first.
export function suggestSongs(lo, hi, sung = {}, n = 4) {
  return KARAOKE.map((sg) => ({ sg, fits: sg.hi - sg.lo <= hi - lo, done: !!sung[`song:${sg.id}`], level: songLevel(sg) }))
    .sort((a, b) => (b.fits - a.fits) || (a.done - b.done) || (a.level - b.level) || (XMAS.has(b.sg.id) - XMAS.has(a.sg.id)))
    .slice(0, n);
}

// Steadiness of a held note. samples: [{t: seconds, m: fractional midi}], voiced frames only.
// Healthy vibrato is a regular wave of about 4.5-7.5 Hz and ±20-100 cents; faster, narrower or
// irregular wobble usually means tension or unsteady breath.
export function analyzeHold(samples) {
  if (samples.length < 20) return null;
  const n = samples.length, t = samples.map((s) => s.t), c = samples.map((s) => s.m * 100);
  const tm = t.reduce((a, b) => a + b) / n, cm = c.reduce((a, b) => a + b) / n;
  let sxy = 0, sxx = 0;
  for (let i = 0; i < n; i++) { sxy += (t[i] - tm) * (c[i] - cm); sxx += (t[i] - tm) ** 2; }
  const drift = sxx ? sxy / sxx : 0; // cents per second
  const r = c.map((x, i) => x - (cm + drift * (t[i] - tm))); // the wobble left after the drift
  const wobble = Math.sqrt(r.reduce((a, x) => a + x * x, 0) / n);
  // Vibrato from zero crossings of the lightly smoothed wobble: two crossings per cycle.
  const sm = r.map((_, i) => (r[Math.max(0, i - 1)] + r[i] + r[Math.min(n - 1, i + 1)]) / 3);
  const cross = [];
  for (let i = 1; i < n; i++) if ((sm[i - 1] < 0) !== (sm[i] < 0)) cross.push(t[i]);
  const halves = cross.slice(1).map((x, i) => x - cross[i]);
  const half = halves.length ? halves.reduce((a, b) => a + b) / halves.length : 0;
  const rate = half ? 1 / (2 * half) : 0;
  const regular = halves.length >= 4 && Math.sqrt(halves.reduce((a, h) => a + (h - half) ** 2, 0) / halves.length) / half < 0.35;
  const extent = wobble * Math.SQRT2; // a sine's amplitude from its RMS
  const kind = extent < 15 ? 'straight' : regular && rate >= 4.5 && rate <= 7.5 && extent <= 100 ? 'vibrato' : rate > 7.5 && regular ? 'tremble' : 'wobbly';
  return { center: (cm + drift * (t[n - 1] - tm) / 2) / 100, drift, wobble, rate, extent, kind, seconds: t[n - 1] - t[0] };
}

// Moods for the Songs filters, by hand: tempo marks can't tell them apart (Silent Night is written at 140 eighths).
const CALM = new Set(['twinkle', 'silent', 'manger', 'royal', 'auld', 'holly', 'tannenbaum', 'sk-buvaj', 'sk-rosicka', 'sk-spievanky',
  'sk-isla-sova', 'cl-aura-lea', 'cl-danny-boy', 'cl-amazing-grace', 'cl-wiegenlied', 'cl-scarborough-fair', 'cl-santa-lucia']);
const UPBEAT = new Set(['jingle', 'merry', 'deck', 'hark', 'joy-world', 'dingdong', 'angels', 'kings', 'wenceslas', 'mary', 'row', 'jacques', 'joy',
  'sk-pec-nam-spadla', 'sk-kohutik', 'sk-bude-zima', 'sk-kukulienka', 'sk-levoca', 'sk-trenciansky-most', 'sk-nesiem', 'sk-dobra-novina',
  'sk-do-hory', 'sk-narodil-sa', 'cl-funiculi', 'cl-oh-susanna', 'cl-saints', 'cl-my-bonnie', 'cl-muss-i-denn', 'cl-torna-a-surriento']);
const KIDS = new Set(['twinkle', 'mary', 'jacques', 'row']);
export const MOODS = ['christmas', 'calm', 'upbeat', 'kids', 'slovak'];
export const songMoods = (sg) => [
  XMAS.has(sg.id) && 'christmas', CALM.has(sg.id) && 'calm', UPBEAT.has(sg.id) && 'upbeat',
  (KIDS.has(sg.id) || sg.cat === 'sk-kids') && 'kids', sg.id.startsWith('sk-') && 'slovak',
].filter(Boolean);
// A song suits a voice type when it sits in that voice's comfortable middle (3 half steps in from each end) in or
// near its written key: at most 2 half steps away, and men may take it an octave down. Any key would fit almost anything.
export const fitsVoice = (sg, v) => (v.who === 'male' ? [-12, 0] : [0]).some((o) => [0, 1, -1, 2, -2].some((k) =>
  sg.lo + o + k >= v.lo + 3 && sg.hi + o + k <= v.hi - 3));
