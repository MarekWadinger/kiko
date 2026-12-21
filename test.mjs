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
const ctx = { streak: 3, span: 20, level: 2 };
s.badges = { 'first-lesson': '2026-12-19' }; // a save from before badge tiers
assert.deepEqual(newBadges(s, ctx), [], 'the first check stamps old progress quietly');
assert.deepEqual(newBadges(fresh({ sessions: 1 }), { streak: 0, span: 0, level: 1 }).map((b) => b.id), ['sessions'], 'a new user hears about the first badge');
assert.equal(s.badges['range:2'], s.badges['range:1'], 'a range of 20 reaches Silver');
assert.equal(s.badges['range:3'], undefined);
s.bestCombo = 60;
assert.deepEqual(newBadges(s, ctx).map((b) => `${b.id}:${b.tier}`), ['combo:3'], 'a jump announces only the highest tier');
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

// ---------- song ladder ----------
const { tierId, tierOpen, nextTier, noteSteps, songPhrases } = await import('./course.js');
assert.equal(tierId('twinkle', 4), 'song:twinkle', 'tier 4 keeps the old id');
assert.equal(tierId('twinkle', 2), 'song:twinkle:t2');
assert.deepEqual([1, 2, 3, 4].map((n) => tierOpen({}, 'twinkle', n)), [true, false, false, true], 'a new song opens tiers 1 and 4');
assert.deepEqual([1, 2, 3, 4].map((n) => tierOpen({ 'song:twinkle:t1': { stars: 1 } }, 'twinkle', n)), [true, true, false, true]);
assert.ok(!tierOpen({ 'song:twinkle:t1': { stars: 0 } }, 'twinkle', 2), 'no star, no next tier');
assert.ok(tierOpen({ 'song:twinkle': { stars: 2 } }, 'twinkle', 3), 'a sung song opens every tier');
assert.equal(nextTier({}, 'twinkle'), 1);
assert.equal(nextTier({ 'song:twinkle:t1': { stars: 1 }, 'song:twinkle:t2': { stars: 3 } }, 'twinkle'), 3);
assert.equal(nextTier({ 'song:twinkle': { stars: 1 } }, 'twinkle'), 4, 'progress from before the ladder');
assert.deepEqual(noteSteps(tw.notes).slice(0, 4), [[0, 1], [2, 3], [4, 5], [6]], 'repeated pitches are one step');
for (const sg of KARAOKE) {
  const steps = noteSteps(sg.notes);
  assert.deepEqual(steps.flat(), sg.notes.map((_, k) => k), `${sg.id}: tier 1 covers every note once`);
  assert.ok(steps.every((s) => s.length <= 3 && s.every((k) => sg.notes[k].m === sg.notes[s[0]].m && sg.notes[k].line === sg.notes[s[0]].line)), `${sg.id}: a step is one pitch on one line`);
  const ph = songPhrases(sg.notes);
  assert.deepEqual(ph.flatMap((p) => p.idx), sg.notes.map((_, k) => k), `${sg.id}: phrases cover every note once`);
  assert.ok(ph.every((p) => p.notes.length <= 12 && p.notes[0].b === 0 && p.notes.every((n) => n.line === p.line)), `${sg.id}: short phrases from one line, timed from their start`);
}
assert.deepEqual(songPhrases(tw.notes).map((p) => p.notes.length), [7, 7, 7, 7, 7, 7], 'twinkle: one phrase per line');
console.log('song ladder ok');

// ---------- harmony ----------
const { harmonize, accompany, detectKey, detectMeter } = await import('./harmony.js');
const chordsOf = (id, shift = 0) => harmonize(byId(id).notes.map((n) => ({ ...n, m: n.m + shift })));
const twH = chordsOf('twinkle');
assert.deepEqual(twH.key, { tonic: 0, minor: false }, 'twinkle is in C major');
assert.deepEqual([twH.meter, twH.offset], [4, 0]);
// Twin-kle twin-kle | lit-tle star, | how I won-der | what you are: C | F C | F C | G C
assert.deepEqual(twH.chords.slice(0, 7).map((c) => c.name), ['C', 'F', 'C', 'F', 'C', 'G', 'C']);
assert.deepEqual(twH.chords.slice(-2).map((c) => c.name), ['G7', 'C'], 'twinkle ends on a V7-I cadence');
assert.deepEqual(chordsOf('twinkle', 3).chords.map((c) => c.deg), twH.chords.map((c) => c.deg), 'moving the key moves the chords with it');
assert.equal(chordsOf('twinkle', 3).chords[0].name, 'Eb');
assert.equal(chordsOf('silent').meter, 3, 'Silent Night is in 3');
assert.equal(chordsOf('tannenbaum').offset, 0.5, 'O Tannenbaum starts with an eighth-note pickup');
assert.deepEqual(detectKey(byId('sk-isla-sova').notes), { tonic: 10, minor: true }, 'Išla sova is in B♭ minor');
assert.deepEqual(detectKey(byId('cl-muss-i-denn').notes), { tonic: 9, minor: false }, 'Muss i denn ends on the third but is in A major');
assert.equal(detectMeter(byId('jingle').notes).meter, 4);
for (const sg of KARAOKE) {
  const hh = harmonize(sg.notes), acc = accompany(hh, sg.notes);
  assert.ok(hh.chords.length > 0 && hh.chords.every((c, i, a) => c.d > 0 && (!i || Math.abs(a[i - 1].b + a[i - 1].d - c.b) < 1e-6)), `${sg.id}: chords follow each other without gaps`);
  assert.ok(acc.every((e) => e.b >= -4 && e.m >= 36 && e.m < Math.max(sg.lo, 60) && e.v > 0), `${sg.id}: backing stays below the melody, or below middle C for a low one`);
  assert.ok(acc.some((e) => e.b < 0), `${sg.id}: the count-in has the tonic chord`);
}
console.log('harmony ok');

// Hand-written chord charts must last exactly as long as their song, from its first downbeat.
{
  const { chart } = await import('./harmony.js');
  const { KARAOKE } = await import('./course.js');
  for (const sg of KARAOKE.filter((s) => s.chords)) {
    const h = chart(sg.chords, { meter: sg.meter, offset: sg.offset });
    const last = h.chords.at(-1);
    assert.equal(last.b + last.d, sg.beats, `${sg.id}: chart length`);
  }
  assert.deepEqual(chart('C:2 G7:2', { meter: 4, shift: 2 }).chords.map((c) => c.name), ['D', 'A7']);
  console.log('chord charts ok');
}

// The band: every bar of every song has something sounding, in every style, and its pitched notes stay under
// the melody, so the pitch detector never takes them for the singer.
{
  const { arrange, styleFor, STYLES } = await import('./band.js');
  const { chart } = await import('./harmony.js');
  const { KARAOKE, XMAS } = await import('./course.js');
  for (const sg of KARAOKE) {
    for (const shift of [0, -12]) {
      const notes = sg.notes.map((n) => ({ ...n, m: n.m + shift }));
      const h = sg.chords ? chart(sg.chords, { meter: sg.meter, offset: sg.offset, shift }) : harmonize(notes, sg.meter ? { meter: sg.meter, offset: sg.offset } : {});
      const lo = Math.min(...notes.map((n) => n.m)), top = Math.max(...notes.map((n) => n.m)), end = Math.max(...notes.map((n) => n.b + n.d));
      for (const style of Object.keys(STYLES)) {
        const ev = arrange(h, notes, style, 4);
        for (let b = h.offset; b < end - 1e-6; b += h.meter)
          assert.ok(ev.some((e) => e.b < b + h.meter - 1e-6 && e.b + e.d > b + 1e-6), `${sg.id} ${style}: bar at beat ${b} is silent`);
        const sung = ev.filter((e) => e.m !== undefined && e.b >= 0);
        assert.ok(sung.every((e) => e.m < top && e.m >= 24 && (shift || e.m < Math.max(lo, 60))), `${sg.id} ${style} ${shift}: pitched notes under the melody`);
        assert.ok(ev.every((e) => STYLES[style].includes(e.i) && e.d > 0 && e.v > 0), `${sg.id} ${style}: only the style's instruments`);
        assert.equal(ev.filter((e) => e.i === 'rim' && e.b < 0).length, 4, `${sg.id} ${style}: four count-in beats`);
      }
    }
    if (XMAS.has(sg.id) && styleFor(sg, true) !== 'lullaby') assert.equal(styleFor(sg, true), 'xmas');
  }
  {
    const sg = byId('sk-pec-nam-spadla'), ev = arrange(harmonize(sg.notes), sg.notes, 'folk');
    assert.ok(!ev.some((e) => e.b >= 16 && e.b < 20 && ['kick', 'snare', 'shaker'].includes(e.i)), 'no drums in the rest between verses');
  }
  assert.equal(styleFor({ id: 'cl-saints', cat: 'classic' }), 'classic');
  assert.equal(styleFor({ id: 'sk-kohutik', cat: 'sk-kids' }), 'folk');
  assert.ok(!arrange(harmonize(byId('twinkle').notes), byId('twinkle').notes, 'lullaby').some((e) => ['kick', 'snare', 'shaker'].includes(e.i)), 'lullaby has no drums');
  console.log('band ok');
}

// Every song has a mood besides being Slovak, so no song vanishes from every mood filter.
{
  const { KARAOKE, songMoods, fitsVoice, VOICE_TYPES } = await import('./course.js');
  for (const sg of KARAOKE) assert.ok(songMoods(sg).some((m) => m === 'calm' || m === 'upbeat'), `${sg.id}: calm or upbeat`);
  const bass = VOICE_TYPES.find((v) => v.name === 'Bass');
  assert.ok(fitsVoice(KARAOKE.find((s) => s.id === 'twinkle'), bass));
  console.log('song moods ok');
}

{
  const { beatTiming } = await import('./game.js');
  const r = beatTiming([1.0, 1.52, 2.0, 2.5], 1, 0.5, 5);
  assert.deepEqual(r.errs, [0, 20, 0, 0, null]);
  assert.equal(r.hits, 4); assert.equal(r.push, 5); assert.equal(r.bpm, 120);
  const fast = beatTiming([0, 0.45, 0.9, 1.35, 1.8], 0, 0.5, 5);
  assert.ok(fast.bpm > 130 && fast.push < 0, 'rushing shows as a faster tempo and an early push');
  console.log('beat timing ok');
}
