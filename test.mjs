// Run: node test.mjs
import assert from 'node:assert/strict';
import { detectPitch, midiName } from './pitch.js';

// A voice-like tone: the fundamental plus harmonics, or with the fundamental almost missing.
const tone = (f, sr, harmonics) =>
  Float32Array.from({ length: 4096 }, (_, i) =>
    0.3 * harmonics.reduce((s, a, k) => s + a * Math.sin((2 * Math.PI * f * (k + 1) * i) / sr), 0));

for (const sr of [44100, 48000])
  for (const f of [65.41, 82.41, 110, 196, 261.6, 440, 880, 1046.5])
    for (const h of [[1], [1, 0.6, 0.4, 0.3, 0.2], [0.2, 1, 0.7, 0.5]]) {
      const p = detectPitch(tone(f, sr, h), sr);
      assert.ok(p, `no pitch for ${f} Hz at ${sr} with ${h}`);
      const cents = 1200 * Math.log2(p.freq / f);
      assert.ok(Math.abs(cents) < 5, `${f} Hz read as ${p.freq.toFixed(2)} (${cents.toFixed(1)}¢)`);
    }

// Soft singing on a phone mic is about -50 dBFS: it must still be heard.
for (const amp of [0.01, 0.005]) {
  const quiet = Float32Array.from({ length: 4096 }, (_, i) => amp * (Math.sin((2 * Math.PI * 147 * i) / 48000) + 0.5 * Math.sin((4 * Math.PI * 147 * i) / 48000)));
  assert.ok(detectPitch(quiet, 48000), `quiet voice at amplitude ${amp} not heard`);
}
const hiss = (amp) => Float32Array.from({ length: 4096 }, () => amp * (Math.random() - 0.5));
const noisy = hiss(0.006).map((n, i) => n + 0.006 * Math.sin((2 * Math.PI * 147 * i) / 48000));
assert.ok(Math.abs(1200 * Math.log2(detectPitch(noisy, 48000)?.freq / 147)) < 50, 'quiet voice over room noise not heard');
assert.equal(detectPitch(hiss(0.02), 48000), null, 'room noise alone heard as a note');
assert.equal(detectPitch(new Float32Array(4096), 48000), null, 'silence');
assert.equal(detectPitch(Float32Array.from({ length: 4096 }, () => Math.random() - 0.5), 48000), null, 'noise');
assert.equal(midiName(40), 'E2');
assert.equal(midiName(69), 'A4');
console.log('ok');

// ---------- course ----------
const { LESSONS, rounds, quizQuestion, stars, unlocked, nextLesson, dailyPlan } = await import('./course.js');
for (const [lo, hi] of [[40, 64], [43, 67], [60, 84], [48, 60]])
  for (const l of LESSONS) {
    if (l.kind === 'quiz') continue;
    for (let k = 0; k < 20; k++)
      for (const r of rounds(l, lo, hi))
        assert.ok(r.notes.every((m) => m >= lo && m <= hi), `${l.id} leaves ${lo}–${hi}: ${r.notes}`);
    if (hi - lo >= 24) assert.ok(rounds(l, lo, hi).length > 0, `${l.id} empty for a two-octave range`);
  }
for (const l of LESSONS.filter((x) => x.kind === 'quiz'))
  for (let k = 0; k < 50; k++) {
    const q = quizQuestion(l);
    assert.ok(q.answer >= 0 && q.answer < q.options.length, `${l.id} answer outside options`);
  }
assert.deepEqual([0.59, 0.6, 0.75, 0.9].map(stars), [0, 1, 2, 3]);
assert.ok(unlocked('1.1', {}) && unlocked('6.1', {}) && !unlocked('1.2', {}) && !unlocked('2.1', {}));
assert.ok(unlocked('1.2', { 1.1: { stars: 1 } }));
const u1 = { 1.1: { stars: 1 }, 1.2: { stars: 2 }, 1.3: { stars: 1 }, 1.4: { stars: 3 } };
assert.ok(unlocked('2.1', u1) && !unlocked('3.1', u1));
assert.equal(nextLesson({}).id, '1.1');
assert.equal(nextLesson(u1, (l) => l.kind !== 'quiz').id, '2.1');
assert.deepEqual(dailyPlan({}).filter((s) => s.kind === 'lesson').map((s) => s.id), ['1.1', '6.1']);

// ---------- game ----------
const { fresh, addXP, levelOf, streak, bestStreak, newBadges, GOAL } = await import('./game.js');
assert.deepEqual([0, 99, 100, 299, 300].map((x) => levelOf(x).level), [1, 1, 2, 2, 3]);
const s = fresh({ days: { '2026-12-18': { sec: 400 } }, ear: [3, 4] }); // a first-version save
assert.equal(s.ear[0], 3);
addXP(s, GOAL, '2026-12-19');
addXP(s, 20, '2026-12-20');
assert.equal(streak(s, new Date(2026, 11, 20)), 2, 'today short of the goal still extends to yesterday');
addXP(s, GOAL, '2026-12-20');
assert.equal(streak(s, new Date(2026, 11, 20)), 3);
assert.equal(streak(s, new Date(2026, 11, 22)), 0);
assert.equal(bestStreak(s), 3);
s.lessons['1.1'] = { best: 1, stars: 3, plays: 1 };
const ctx = { streak: 3, allDone: false, span: 20, level: 2 };
assert.deepEqual(newBadges(s, ctx).map((b) => b.id), ['first-lesson', 'streak-3', 'stars-3', 'perfect', 'range-18']);
assert.deepEqual(newBadges(s, ctx), [], 'badges are awarded once');
console.log('course and game ok');

// ---------- ranges ----------
const { SINGERS, SONGS, VOICE_TYPES, voiceOf, closestSingers, containingSingers, songFit } = await import('./course.js');
assert.ok([...SINGERS, ...SONGS.map(([t, , a, b]) => [t, a, b]), ...VOICE_TYPES.map((v) => [v.name, v.lo, v.hi])].every(([, lo, hi]) => lo < hi), 'every range runs low to high');
assert.equal(voiceOf(43, 67), 'Baritone');
assert.equal(voiceOf(40, 63), 'Bass');
assert.equal(closestSingers(43, 69)[0][0], 'Frank Sinatra');
assert.deepEqual(containingSingers(44, 66).map((s) => s[0]), ['Frank Sinatra', 'Ed Sheeran', 'Johnny Cash']);
assert.deepEqual(songFit(43, 67, 43, 66), { key: 0, octave: 0 }, 'My Way fits a baritone as written');
assert.deepEqual(songFit(45, 69, 43, 66), { key: 2, octave: 0 }, 'moved up 2 half steps when the bottom is missing');
assert.deepEqual(songFit(55, 79, 43, 66), { key: 0, octave: 1 }, 'a woman sings it an octave up');
assert.equal(songFit(43, 60, 43, 66), null, 'too wide for the range');
console.log('ranges ok');

// ---------- karaoke ----------
const { KARAOKE, noteMidi, songKey } = await import('./course.js');
assert.equal(noteMidi('C4'), 60); assert.equal(noteMidi('F#4'), 66); assert.equal(noteMidi('Bb3'), 58);
for (const s of KARAOKE) {
  const syllables = s.lines.flat().length;
  assert.equal(s.notes.length, syllables, `${s.id}: ${s.notes.length} notes for ${syllables} syllables`);
  assert.ok(s.notes.every((n) => n.w), `${s.id}: every note has a syllable`);
}
const tw = KARAOKE.find((s) => s.id === 'twinkle');
assert.equal(songKey(tw, 44, 66), -9, 'twinkle C4-A4 moves down to fit a baritone');
assert.equal(tw.notes[0].w, 'Twin-');
console.log('karaoke ok');

// ---------- tiers and difficulty ----------
const { tierOf, levelXP, scaleTol, levelOf: lvOf } = await import('./game.js');
assert.equal(tierOf(1).name, 'Bronze'); assert.equal(tierOf(9).name, 'Silver'); assert.equal(tierOf(10).name, 'Gold'); assert.equal(tierOf(40).name, 'Diamond');
assert.equal(lvOf(levelXP(10)).level, 10);
assert.equal(scaleTol(50, 'easy'), 60, 'easy is capped below a half step');
assert.equal(scaleTol(15, 'pro'), 10, 'pro has a floor');
assert.equal(scaleTol(25, 'hard'), 18);
console.log('tiers ok');

// ---------- song suggestions ----------
const { songLevel, suggestSongs, XMAS } = await import('./course.js');
const byId = (id) => KARAOKE.find((s) => s.id === id);
assert.equal(songLevel(byId('twinkle')), 1, 'twinkle is easy');
assert.equal(songLevel(byId('dingdong')), 3, 'the Gloria runs make Ding Dong hard');
for (const id of XMAS) assert.ok(byId(id), `${id} exists`);
const pick = suggestSongs(48, 57); // a narrow nine half steps
assert.ok(pick.every((p) => p.fits), 'a narrow range only gets songs that fit');
assert.ok(!suggestSongs(40, 70, { 'song:twinkle': { stars: 3 } }, 20).slice(0, 5).some((p) => p.sg.id === 'twinkle'), 'sung songs drop back');
console.log('suggestions ok');

// ---------- hold analysis ----------
const { analyzeHold } = await import('./course.js');
const hold = (f) => Array.from({ length: 360 }, (_, i) => ({ t: i / 60, m: 57 + f(i / 60) / 100 }));
let a = analyzeHold(hold(() => 0));
assert.equal(a.kind, 'straight'); assert.ok(Math.abs(a.drift) < 1);
a = analyzeHold(hold((t) => 50 * Math.sin(2 * Math.PI * 5.5 * t)));
assert.equal(a.kind, 'vibrato'); assert.ok(Math.abs(a.rate - 5.5) < 0.4, `rate ${a.rate}`); assert.ok(Math.abs(a.extent - 50) < 8, `extent ${a.extent}`);
a = analyzeHold(hold((t) => 30 * Math.sin(2 * Math.PI * 9 * t)));
assert.equal(a.kind, 'tremble', `fast shake read as ${a.kind} at ${a.rate} Hz`);
a = analyzeHold(hold((t) => -20 * t));
assert.ok(Math.abs(a.drift + 20) < 1, 'sagging 20 cents a second'); assert.equal(a.kind, 'straight');
let seed = 1; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647 - 0.5);
a = analyzeHold(hold(() => 60 * rnd()));
assert.equal(a.kind, 'wobbly', 'random wobble is not vibrato');
console.log('hold analysis ok');

// ---------- daily quests ----------
const { dailyQuests, questsDone } = await import('./game.js');
const qa = dailyQuests('2026-12-24');
assert.equal(qa.length, 3); assert.equal(new Set(qa.map((q) => q.id)).size, 3, 'three different quests');
assert.deepEqual(dailyQuests('2026-12-24').map((q) => q.id), qa.map((q) => q.id), 'same quests all day');
const week = new Set(['2026-12-21', '2026-12-22', '2026-12-23', '2026-12-24', '2026-12-25'].map((d) => dailyQuests(d).map((q) => q.id).join()));
assert.ok(week.size >= 3, 'quests vary from day to day');
assert.ok(questsDone(qa, { xp: 999, songs: 9, perfect: 99, lessons: 9, steady: 9, combo: 99, sec: 999 }));
assert.ok(!questsDone(qa, {}));
console.log('quests ok');
