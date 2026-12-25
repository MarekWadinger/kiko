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
assert.equal(midiName(58), 'A♯3', 'sharps by default');
assert.equal(midiName(58, true), 'B♭3', 'flats on request');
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

// Short exercises: a sung lesson and the free scale warm-up take at most a minute, a quiz at most 10 questions.
{
  const { roundSeconds, scaleRounds } = await import('./course.js');
  for (const l of LESSONS) {
    if (l.kind === 'quiz') { assert.ok(l.count <= 10, `${l.id}: ${l.count} questions`); continue; }
    const sec = rounds(l, 40, 76).reduce((a, r) => a + roundSeconds(r), 0);
    assert.ok(sec <= 60, `${l.id} takes ${Math.round(sec)} s`);
  }
  for (const pat of [[0, 2, 4, 2, 0], [0, 2, 4, 5, 7, 5, 4, 2, 0], [0, 4, 7, 12, 7, 4, 0]])
    for (const beat of [0.9, 0.65, 0.45])
      for (const listen of [true, false]) {
        const rs = scaleRounds(pat, 48, 67, beat, listen), roots = rs.map((r) => r.notes[0]);
        assert.ok(rs.reduce((a, r) => a + roundSeconds(r), 0) <= 60, `scale ${pat} at ${beat}: over a minute`);
        assert.ok(rs.length >= 3 && roots[0] === 48 && roots.at(-1) + Math.max(...pat) === 67, `scale ${pat} at ${beat}: spans the range`);
        assert.ok(roots.every((x, i) => !i || x > roots[i - 1]), `scale ${pat}: rising keys`);
      }
  assert.deepEqual(scaleRounds([0, 12], 60, 65, 0.65, true), [], 'a range narrower than the pattern has no keys');
}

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

// Streak freezes: earned every 7th streak day, up to two, spent on missed days, counted across.
{
  const { freezes, useFreezes, earnFreeze, MAX_FREEZES, lessonXP, mergeStats, cleanStats } = await import('./game.js');
  const at = (d) => new Date(2026, 11, d), key = (d) => `2026-12-${String(d).padStart(2, '0')}`;
  const f = fresh();
  for (let d = 1; d <= 6; d++) { addXP(f, GOAL, key(d)); assert.equal(earnFreeze(f, at(d)), false, `day ${d} earns nothing`); }
  addXP(f, GOAL, key(7));
  assert.equal(earnFreeze(f, at(7)), true, 'the 7th streak day earns a freeze');
  assert.equal(earnFreeze(f, at(7)), false, 'once a day');
  assert.equal(freezes(f), 1);
  assert.equal(useFreezes(f, at(8)), 0, 'nothing missed yet');
  // Day 8 missed; opening the app on day 9 spends the freeze on it.
  assert.equal(useFreezes(f, at(9)), 1);
  assert.equal(f.days[key(8)].frozen, 1);
  assert.equal(freezes(f), 0);
  assert.equal(useFreezes(f, at(9)), 0, 'a covered day is not covered twice');
  assert.equal(streak(f, at(9)), 7, 'the streak survives the frozen day without growing');
  addXP(f, GOAL, key(9));
  assert.equal(streak(f, at(9)), 8, 'and counts across it');
  assert.equal(bestStreak(f), 8);
  // Two missed days with one freeze: the freeze stays, the streak ends.
  const g = fresh();
  for (let d = 1; d <= 7; d++) addXP(g, GOAL, key(d));
  earnFreeze(g, at(7));
  assert.equal(useFreezes(g, at(10)), 0);
  assert.equal(freezes(g), 1);
  assert.equal(streak(g, at(10)), 0);
  // Never more than two held: a third milestone earns nothing.
  const h3 = fresh();
  for (let d = 1; d <= 21; d++) { addXP(h3, GOAL, key(d)); earnFreeze(h3, at(d)); }
  assert.equal(freezes(h3), MAX_FREEZES);
  assert.equal(h3.days[key(21)].fe, undefined);
  assert.equal(useFreezes(h3, at(24)), 2, 'two freezes cover two missed days');
  assert.equal(streak(h3, at(24)), 21);
  // Sync: a frozen day survives validation and a merge; a device that practised that day gets the freeze back.
  const other = fresh();
  for (let d = 1; d <= 7; d++) addXP(other, GOAL, key(d));
  const m = mergeStats(other, cleanStats(JSON.parse(JSON.stringify(f))));
  assert.equal(m.days[key(8)].frozen, 1);
  assert.equal(streak(m, at(9)), 8);
  assert.deepEqual(mergeStats(m, f).days, m.days, 'merging again changes nothing');
  addXP(other, GOAL, key(8));
  assert.equal(freezes(mergeStats(f, other)), 1, 'a frozen day practised elsewhere refunds the freeze');
  // XP: full for a first play, a new best or a new star; a replay pays a fifth, at least 5.
  assert.equal(lessonXP({ best: 0, stars: 0, plays: 0 }, 1, 3), 175);
  assert.equal(lessonXP({ best: 1, stars: 3, plays: 1 }, 1, 3), 20, 'replaying a perfect lesson');
  assert.equal(lessonXP({ best: 0.7, stars: 2, plays: 1 }, 0.8, 2), 80, 'a new best pays in full');
  assert.equal(lessonXP({ best: 0.9, stars: 2, plays: 3 }, 0.2, 0), 5, 'at least 5');
  assert.equal(lessonXP({ best: 0, stars: 0, plays: 0 }, 0, 0), 0, 'silence on a first play earns no XP');
  assert.equal(lessonXP({ best: 0.9, stars: 2, plays: 3 }, 0, 0), 0, 'silence on a replay earns no XP either');
}
console.log('freezes ok');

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
assert.equal(scaleTol(50), 25, 'Normal gives full credit within 25 cents at most');
assert.equal(scaleTol(15), 15, 'a tighter lesson keeps its own tolerance');
assert.equal(scaleTol(50, 'easy'), 38, 'easy widens the full-credit band');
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

// ---------- note scoring ----------
{
  const { scoreNote, pitchAdvice } = await import('./pitch.js');
  // A 1 s note at MIDI 60 read at 60 frames a second; f(t) gives cents off the note, or null for silence.
  const sung = (f, len = 1) => Array.from({ length: Math.round(len * 60) }, (_, i) => { const c = f(i / 60); return { t: i / 60, m: c === null ? null : 60 + c / 100 }; });
  const sc = (f, tol, len = 1) => scoreNote(sung(f, len), 60, 0, len, tol);
  assert.equal(sc(() => 0, 25).score, 1, 'in tune');
  assert.equal(sc(() => -35, 40).score, 1, '35¢ flat inside ±40');
  assert.ok(Math.abs(sc(() => -35, 20).score - 0.25) < 1e-9, 'partial credit: 35¢ flat at ±20 earns a quarter (zero at 40¢)');
  assert.ok(Math.abs(sc(() => -35, 30).score - 0.75) < 1e-9, 'partial credit falls to zero at 50¢, not at twice ±30');
  assert.equal(sc(() => -41, 20).score, 0, 'twice the tolerance earns nothing');
  // Honest scores at Normal on lesson 1.1 (tol 50 -> 25 full-credit cents).
  const t11 = scaleTol(50);
  assert.equal(sc(() => 10, t11).score, 1, '10¢ sharp earns full credit');
  assert.ok(Math.abs(sc(() => 45, t11).score - 0.2) < 1e-9, '45¢ sharp earns a fifth');
  assert.equal(sc(() => 70, t11).score, 0, '70¢ sharp earns nothing');
  for (const d of ['easy', 'normal', 'hard', 'pro'])
    for (const c of [51, 55, 70]) assert.equal(sc(() => c, scaleTol(50, d)).score, 0, `${d}: ${c}¢ is nearer the next half step, no credit`);
  assert.ok(stars(sc(() => 45, t11).score) < 3, '45¢ sharp never earns three stars');
  assert.ok(stars(sc(() => 45, scaleTol(50, 'easy')).score) < 3, 'not even on Easy');
  assert.equal(stars(sc(() => 70, t11).score), 0, '70¢ sharp earns no star');
  assert.equal(sc(() => null, 30).score, 0, 'silence');
  // Vibrato centred on the note counts as in tune once smoothed over 200 ms.
  assert.ok(sc((t) => 80 * Math.sin(2 * Math.PI * 5.5 * t), 30, 2).score > 0.9, 'healthy ±80¢ vibrato at ±30');
  assert.ok(sc((t) => 40 * Math.sin(2 * Math.PI * 6 * t), 15, 2).score > 0.85, '±40¢ vibrato at ±15');
  // On a quick note the window stays inside the scored part, so any vibrato phase still averages out.
  for (const ph of [0, 1, 2, 3]) assert.ok(sc((t) => 80 * Math.sin(2 * Math.PI * 5.5 * t + ph), 30, 0.38).score > 0.9, `quick note vibrato, phase ${ph}`);
  assert.equal(sc((t) => (t < 0.15 ? -200 : 0), 30, 0.38).score, 1, 'a quick note waits 0.15 s for the singer');
  // A wide, slow wander is still off.
  assert.ok(sc((t) => 100 * Math.sin(2 * Math.PI * 1 * t), 25, 2).score < 0.5, 'slow ±100¢ wander');
  // Coming in 0.3 s late on a 0.41 s note (the previous note held until then) still scores the part sung.
  const late = sc((t) => (t < 0.3 ? -200 : 0), 30, 0.41);
  assert.ok(late.score > 0.3 && Math.abs(late.late - 0.3) < 0.02, `late start ${JSON.stringify(late)}`);
  assert.ok(sc((t) => (t < 0.3 ? -200 : 0), 30, 2).score > 0.95, 'late start on a long note is forgiven');
  const r = sc(() => -30, 25);
  assert.ok(Math.abs(r.bias + 30) < 1e-9 && Math.abs(r.cents - 30) < 1e-9, 'signed and absolute miss');
  // Advice: flat mostly on the high notes; on-time singing is not late.
  let adv = pitchAdvice([{ m: 60, bias: -5, late: 0.05 }, { m: 62, bias: -10, late: 0.05 }, { m: 67, bias: -40, late: 0.05 }, { m: 65, bias: -35, late: 0.05 }]);
  assert.ok(adv.bias < -20 && adv.where === 'high' && adv.late < 0.15, JSON.stringify(adv));
  adv = pitchAdvice([{ m: 60, bias: 20, late: 0.3 }, { m: 60, bias: 25, late: 0.3 }]);
  assert.ok(adv.bias > 20 && adv.where === null && Math.abs(adv.late - 0.3) < 1e-9, 'sharp on one pitch');
  assert.equal(pitchAdvice([{ m: 60, bias: 20 }, { m: 62, bias: -20 }, { m: 64, bias: 3 }]).bias, null, 'no lean');
  console.log('note scoring ok');
}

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

// Tiers 1-3 practise excerpts: each at most 2 minutes at the song's tempo, nested, in song order, the same in every key.
{
  const { songPlan, humSeconds, echoSeconds } = await import('./course.js');
  const shape = (p) => JSON.stringify([p.t1, p.t2.map((u) => u.idx), p.t3.map((u) => u.idx)]);
  for (const sg of KARAOKE) {
    const base = shape(songPlan(sg.notes, sg.bpm));
    for (let k = -12; k <= 12; k++) {
      const notes = sg.notes.map((n) => ({ ...n, m: n.m + k })), p = songPlan(notes, sg.bpm), id = `${sg.id} ${k}`;
      assert.ok(humSeconds(p.t1) <= 120 && echoSeconds(p.t2, sg.bpm) <= 120 && echoSeconds(p.t3, sg.bpm) <= 120, `${id}: every tier at most 2 minutes`);
      assert.ok(p.t1.length && p.t2.length && p.t3.length, `${id}: no empty tier`);
      assert.equal(shape(p), base, `${id}: the key does not change the excerpts`);
      const t1 = p.t1.flat(), t2 = p.t2.flatMap((u) => u.idx), t3 = p.t3.flatMap((u) => u.idx);
      for (const xs of [t1, t2, t3]) assert.ok(xs.every((x, i) => !i || x > xs[i - 1]), `${id}: song order, no note twice`);
      assert.ok(t1.every((x) => t2.includes(x)) && t2.every((x) => t3.includes(x)), `${id}: each tier builds on the one before`);
      assert.ok(p.t1.every((s) => s.length <= 3 && s.every((x) => notes[x].m === notes[s[0]].m && notes[x].line === notes[s[0]].line)), `${id}: a step is one pitch on one line`);
      assert.ok([...p.t2, ...p.t3].every((u) => u.notes[0].b === 0 && u.notes.every((n, j) => n.m === notes[u.idx[j]].m)), `${id}: phrases in the shifted key, timed from their start`);
    }
  }
  const plan = (id) => songPlan(byId(id).notes, byId(id).bpm);
  assert.deepEqual(plan('twinkle').t2.map((u) => u.line), [0, 1, 2], 'twinkle: lines sung to an earlier melody drop out');
  assert.deepEqual(plan('twinkle').t3.map((u) => u.idx.length), [14, 14, 14], 'twinkle: the whole song fits, sung two lines at a time');
  assert.ok(plan('sk-levoca').t2.length < 10, 'a long strophic song hums its verse melody once');
  console.log('song plan ok');
}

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

// ---------- sync ----------
{
  const { mergeStats, mergeSettings, cleanStats, cleanSettings, encodeSync, decodeSync, mergeSummary, DEVICE_KEYS, fresh: fr, addXP: add } = await import('./game.js');
  // A seeded random profile: `n` days of practice ending on `end`, like a heavy user's localStorage.
  function profile(seed, n, end = '2026-12-20') {
    let r = seed;
    const rnd = () => ((r = (r * 1103515245 + 12345) % 2147483648) / 2147483648);
    const s = fr();
    for (let i = 0; i < n; i++) {
      const d = new Date(`${end}T12:00`); d.setDate(d.getDate() - i * 1);
      const k = d.toLocaleDateString('sv');
      add(s, Math.round(60 + rnd() * 120), k);
      Object.assign(s.days[k], { sec: 300 + rnd() * 900, n: 80 + Math.floor(rnd() * 120), sum: 50 + rnd() * 60, cents: 900 + rnd() * 800, cn: 70 + Math.floor(rnd() * 90),
        perfect: Math.floor(rnd() * 40), songs: Math.floor(rnd() * 4), lessons: Math.floor(rnd() * 4), steady: Math.floor(rnd() * 2), combo: Math.floor(rnd() * 30), chest: rnd() > 0.4 });
      s.breath.push([k, Math.round((8 + rnd() * 30) * 10) / 10]);
      if (rnd() > 0.5) s.ranges.push([k, 40 + Math.floor(rnd() * 5), 62 + Math.floor(rnd() * 6)]);
      if (rnd() > 0.6) s.steady.push([k, Math.round(rnd() * 40), rnd() > 0.5 ? 'steady' : 'wobble']);
    }
    s.xp += 500; // XP from an old save with no days
    for (let m = 40; m < 70; m++) s.notes[m] = [rnd() * 200, 100 + Math.floor(rnd() * 200)];
    for (let i = 1; i <= 28; i++) s.lessons[`${Math.ceil(i / 4)}.${((i - 1) % 4) + 1}`] = { best: Math.round(rnd() * 1000) / 1000, stars: 1 + Math.floor(rnd() * 3), plays: 1 + Math.floor(rnd() * 9) };
    for (let i = 0; i < 46; i++) for (let t = 1; t <= 4; t++) if (rnd() > 0.3) s.lessons[`song:s${i}:${t}`] = { best: rnd(), stars: Math.floor(rnd() * 4), plays: 1 + Math.floor(rnd() * 5) };
    s.ear = [200 + Math.floor(rnd() * 100), 350]; s.bestCombo = 64; s.sessions = 40;
    for (const b of ['lessons', 'songs', 'streak', 'stars', 'combo']) for (let t = 1; t <= 3; t++) s.badges[`${b}:${t}`] = '2026-11-0' + t;
    s.badgeTiers = 1;
    return s;
  }
  const A = profile(1, 60), B = profile(2, 20, '2026-12-22');
  B.lessons['9.9'] = { best: 1, stars: 3, plays: 1 }; B.badges['ear:4'] = '2026-12-21';
  const ab = mergeStats(A, B), ba = mergeStats(B, A);
  const known = (s) => JSON.stringify(cleanStats(s));
  assert.equal(known(ab), known(ba), 'merge is commutative');
  assert.equal(known(mergeStats(ab, ab)), known(ab), 'merge is idempotent');
  assert.equal(known(mergeStats(ab, A)), known(ab), 'merging an older copy again adds nothing');
  // A→B, then B→A: both match and XP is not doubled.
  const b1 = mergeStats(B, A), a1 = mergeStats(A, b1);
  assert.equal(known(a1), known(b1));
  assert.equal(a1.xp, mergeStats(a1, b1).xp);
  assert.ok(a1.xp < A.xp + B.xp, 'overlapping days are not counted twice');
  assert.ok(a1.xp >= Math.max(A.xp, B.xp));
  // Same day on both devices: the larger tally wins, never the sum.
  const d1 = fr(), d2 = fr();
  add(d1, 60, '2026-12-01'); add(d2, 40, '2026-12-01'); add(d2, 30, '2026-12-02');
  const m = mergeStats(d1, d2);
  assert.equal(m.xp, 90); assert.equal(m.days['2026-12-01'].xp, 60);
  assert.equal(mergeStats(m, d1).xp, 90);
  // Records union by content, sorted; badges keep the earliest date; best scores win.
  assert.deepEqual(mergeStats({ breath: [['2026-12-02', 9], ['2026-12-01', 5]] }, { breath: [['2026-12-01', 5], ['2026-11-30', 7]] }).breath,
    [['2026-11-30', 7], ['2026-12-01', 5], ['2026-12-02', 9]]);
  assert.equal(mergeStats({ badges: { 'ear:1': '2026-12-05' } }, { badges: { 'ear:1': '2026-12-01', 'ear:2': '2026-12-09' } }).badges['ear:1'], '2026-12-01');
  assert.deepEqual(mergeStats({ lessons: { x: { best: 0.9, stars: 2, plays: 5 } } }, { lessons: { x: { best: 1, stars: 3, plays: 1 } } }).lessons.x, { best: 1, stars: 3, plays: 5 });
  assert.deepEqual(mergeStats({ notes: { 60: [5, 10] } }, { notes: { 60: [9, 12], 61: [1, 1] } }).notes, { 60: [9, 12], 61: [1, 1] });
  assert.ok(ab.badges['ear:4'] && ab.lessons['9.9'], 'nothing from either side is lost');
  // Settings: device calibration is never taken from the other device.
  const local = { low: 43, high: 66, micMode: 'raw', singThr: 0.0004, audioLag: 0.12, setupDone: true, kShift: { a: 1 } };
  const remote = { low: 48, high: 70, micMode: 'voice', singThr: 0.0009, audioLag: 0.3, centsOffset: 12, diff: 'hard', kShift: { a: 2, b: -3 } };
  const ms = mergeSettings(local, remote);
  for (const k of DEVICE_KEYS) assert.equal(ms[k], local[k], `${k} stays this device's`);
  assert.deepEqual([ms.low, ms.high, ms.diff, ms.kShift], [43, 66, 'hard', { a: 1, b: -3 }]);
  assert.deepEqual([mergeSettings({ low: 48, high: 67, fresh: true }, remote)].map((s) => [s.low, s.high, s.fresh]), [[48, 70, undefined]]);
  // Round trip, and the size of a heavy profile's link.
  const code = await encodeSync(ab, { ...local, diff: 'pro' });
  const got = await decodeSync(code);
  assert.equal(known(got.stats), known(ab));
  assert.equal(got.settings.micMode, undefined, 'device settings never travel');
  assert.equal(got.settings.diff, 'pro');
  const plain = `j${Buffer.from(JSON.stringify({ app: 'sing', v: 1, stats: ab, settings: {} })).toString('base64url')}`;
  assert.equal(known((await decodeSync(plain)).stats), known(ab), 'the uncompressed fallback decodes too');
  console.log(`sync link for 60+ days: ${code.length + 'https://marekwadinger.github.io/sing/app.html#sync='.length} chars (uncompressed ${plain.length})`);
  assert.ok(code.length < 40000, 'link stays shareable');
  // Untrusted links: anything malformed throws, and nothing unknown survives.
  const enc = (o) => `j${Buffer.from(JSON.stringify(o)).toString('base64url')}`;
  for (const bad of ['', 'x', 'zzz', 'j!!', enc({ x: 1 }), enc({ app: 'sing', v: 1, stats: [] }), enc({ app: 'sing', v: 1, stats: { xp: 'lots' } }),
    enc({ app: 'sing', v: 1, stats: { xp: 1e12 } }), enc({ app: 'sing', v: 1, stats: { days: { tomorrow: {} } } }), enc({ app: 'sing', v: 1, stats: { breath: [['2026-01-01', 'x']] } }),
    enc({ app: 'sing', v: 1, stats: { lessons: { '<img>': {} } } }), enc({ app: 'sing', v: 1, stats: { notes: { 999: [1, 1] } } }),
    enc({ app: 'sing', v: 1, stats: { breath: Array(6000).fill(['2026-01-01', 1]) } }), 'z' + 'A'.repeat(500000)])
    await assert.rejects(decodeSync(bad), `rejected: ${bad.slice(0, 40)}`);
  const odd = await decodeSync(enc({ app: 'sing', v: 1, stats: { xp: 5, evil: 'x', ['__proto__']: { polluted: 1 } }, settings: { micMode: 'raw', low: 'x', high: 60, hack: 1 } }));
  assert.equal(odd.stats.evil, undefined); assert.equal({}.polluted, undefined);
  assert.deepEqual(odd.settings, { high: 60 });
  // A zip bomb: a tiny link that would inflate past the cap.
  const { deflateRawSync } = await import('node:zlib');
  const bomb = deflateRawSync(Buffer.from(`{"app":"sing","v":1,"stats":{"x":"${'a'.repeat(3_000_000)}"}}`));
  await assert.rejects(decodeSync(`z${bomb.toString('base64url')}`), /too large/);
  const sum = mergeSummary(A, ab);
  assert.equal(sum.xp, Math.round(ab.xp - A.xp)); assert.ok(sum.lessons > 0 && sum.days >= 2, 'B brought new lessons and two new days');
  assert.deepEqual(mergeSummary(ab, mergeStats(ab, B)), { xp: 0, lessons: 0, days: 0 }, 'a second sync reports nothing new');
  assert.equal(mergeSummary({ xp: 0, lessons: { a: { stars: 1, best: 2 } }, days: {} }, { xp: 0, lessons: { a: { best: 2, stars: 1 } }, days: {} }).lessons, 0, 'key order alone is no change');
  console.log('sync ok');
}

// ---------- engine: mic lifecycle ----------
// A fake browser: a canvas, a mic and an AudioContext whose nodes count oscillator starts.
{
  const el = () => ({ getContext: () => ({}), style: {}, classList: { add() {}, remove() {} } });
  globalThis.document = { getElementById: el, querySelector: () => null, documentElement: {} };
  globalThis.window = globalThis;
  globalThis.requestAnimationFrame = () => 0;
  const calls = { gum: [], ctx: 0, osc: 0 };
  let failMic = false;
  const param = () => ({ value: 0, setValueAtTime() {}, linearRampToValueAtTime() {}, setTargetAtTime() {} });
  class Node { gain = param(); frequency = param(); Q = param(); detune = param(); connect(d) { return d; } disconnect() {} setPeriodicWave() {} stop() {} start() { calls.osc++; } }
  globalThis.AudioContext = class {
    currentTime = 0; state = 'running'; sampleRate = 48000; destination = new Node();
    constructor() { calls.ctx++; }
    resume() { return Promise.resolve(); }
    createGain() { return new Node(); } createOscillator() { return new Node(); } createBiquadFilter() { return new Node(); }
    createAnalyser() { return new Node(); } createMediaStreamSource() { return new Node(); } createPeriodicWave() { return {}; }
  };
  // tunable: the track takes new settings in place (applyConstraints); ignores: it accepts them but keeps its own.
  let tunable = false, ignores = false;
  const track = () => {
    if (!tunable) return { readyState: 'live' };
    const set = {};
    return { readyState: 'live', getSettings: () => ({ ...set }), applyConstraints: async (c) => { if (!ignores) Object.assign(set, c); else set.autoGainControl = 'kept'; } };
  };
  const stream = () => { const tr = track(); return { getAudioTracks: () => [tr], getTracks: () => [{ stop() {} }] }; };
  Object.defineProperty(globalThis, 'navigator', { configurable: true, value: { mediaDevices: { getUserMedia: async (c) => {
    calls.gum.push(c.audio);
    await new Promise((r) => setTimeout(r, 20));
    if (failMic) throw Object.assign(new Error('busy'), { name: 'NotReadableError' });
    return stream();
  } } } });
  const E = await import('./engine.js');
  const { eng } = E;

  // The warm-up ends SETTLE after the first real signal, or at SILENT without any.
  assert.equal(E.warmingAt(4000, 0, null), true, 'no signal yet');
  assert.equal(E.warmingAt(4600, 0, null), false, 'a silent mic stops blocking');
  assert.equal(E.warmingAt(2000, 0, 300), true, 'pitch reads sharp right after the signal starts');
  assert.equal(E.warmingAt(3400, 0, 300), false, 'settled 3 s after the signal');
  assert.equal(E.warmingAt(400, 0, 300, 0), false, 'no settling when the context runs at the mic rate');

  // Two quick taps on Start open one mic and one AudioContext.
  await Promise.all([E.startAudio(), E.startAudio()]);
  assert.equal(calls.gum.length, 1, 'one getUserMedia');
  assert.equal(calls.ctx, 1, 'one AudioContext');
  assert.ok(eng.mic && E.warming(), 'a new mic warms up');

  // A guarded wait ends at cancel(), even when its promise never settles.
  const never = E.guard(E.token(), new Promise(() => {}));
  // A phrase and a song closed while the mic warms up play nothing and leave no bars.
  const p = E.phrase([60, 62], 0.5), s = E.song([{ m: 60, b: 0, d: 1 }], 0.5, { backing: true });
  await new Promise((r) => setTimeout(r, 0));
  assert.ok(E.warming(), 'both wait for the mic');
  E.cancel();
  await assert.rejects(never, E.Cancelled);
  await assert.rejects(p, E.Cancelled);
  await assert.rejects(s, E.Cancelled);
  assert.equal(calls.osc, 0, 'no note played after the close');
  assert.equal(eng.targets().length, 0, 'no bars after the close');

  // A mode switch that fails leaves the working mic on, in its old mode.
  failMic = true;
  await E.setMicMode('raw');
  assert.equal(eng.mic, true, 'mic still on');
  assert.equal(eng.micMode, 'voice', 'still the mode that runs');
  failMic = false;
  // The hiss steps capture without automatic gain, then put it back.
  await E.setAutoGain(false);
  assert.equal(calls.gum.at(-1).autoGainControl, false);
  assert.equal(calls.gum.at(-1).echoCancellation, true, 'same mode');
  await E.setAutoGain(true);
  assert.equal(calls.gum.at(-1).autoGainControl, true);
  // A track that takes settings in place changes without a new capture (and its seconds of silence).
  tunable = true;
  await E.setMicMode('raw');
  const opened = calls.gum.length;
  await E.setAutoGain(false);
  await E.setMicMode('voice');
  assert.equal(calls.gum.length, opened, 'no new getUserMedia');
  assert.equal(E.micSettings().echoCancellation, true, 'voice mode applied in place');
  // A track that accepts settings but ignores them is reopened.
  ignores = true;
  await E.setAutoGain(true);
  assert.equal(calls.gum.length, opened + 1, 'reopened');
  console.log('engine ok');
}

// ---------- saved data versions ----------
{
  const { migrate, openSave, restoreBackup, upgrade, CURRENT, NewerData, DEFAULT_SETTINGS, encodeSync, decodeSync, day: dayOf } = await import('./game.js');
  // The first saves held only days, notes and ear, with no version.
  const firstSave = { days: { '2025-03-01': { sec: 412.5 } }, notes: { 57: [120.5, 80], 60: [30, 40] }, ear: [7, 10] };
  // Today's shape, as app.js saves it (no `v`): every field it writes, device settings included.
  const todays = {
    stats: {
      xp: 1250, sessions: 12, bestCombo: 31, badgeTiers: 1,
      days: { '2026-12-20': { sec: 900.2, xp: 180, n: 120, sum: 88.4, cents: 1500.5, cn: 100, perfect: 14, combo: 31, lessons: 2, songs: 1, steady: 1, beat: 1, chest: true },
        '2026-12-21': { sec: 0, frozen: 1 }, '2026-12-22': { sec: 60, xp: 20, fe: 1 } },
      notes: { 48: [10.5, 20], 60: [140.25, 210] },
      lessons: { '1.1': { best: 0.93, stars: 3, plays: 4 }, 'song:twinkle:2': { best: 0.71, stars: 2, plays: 1 } },
      breath: [['2026-12-20', 14.2]], steady: [['2026-12-20', -12, 'steady']], ranges: [['2026-12-20', 43, 66]],
      ear: [40, 52], badges: { 'streak:1': '2026-12-07', 'lessons:2': '2026-12-20' },
    },
    settings: { low: 43, high: 66, tol: 25, diff: 'hard', kGuide: true, kBacking: false, kSpeed: 0.9, kShift: { twinkle: -2 }, micMode: 'raw', centsOffset: -8,
      singThr: 0.0006, hissThr: 0.02, setupDone: true, audioLag: 0.14, rel: 2, beatBpm: 84 },
  };

  // 0 → 1: the first save gains every field, and nothing it had is lost.
  const old = migrate({ stats: firstSave, settings: { low: 45, high: 64, tol: 25 } });
  assert.equal(old.stats.v, CURRENT);
  assert.deepEqual(old.stats.days, firstSave.days);
  assert.deepEqual(old.stats.notes, firstSave.notes);
  assert.deepEqual(old.stats.ear, firstSave.ear);
  assert.deepEqual([old.stats.xp, old.stats.lessons, old.stats.breath, old.stats.badges, old.stats.sessions], [0, {}, [], {}, 0]);
  assert.deepEqual(old.settings, { low: 45, high: 64, tol: 25 });
  // Today's save comes through whole, with only the version added.
  const now = migrate(structuredClone(todays));
  assert.deepEqual(now.stats, { ...todays.stats, v: CURRENT });
  assert.deepEqual(now.settings, todays.settings);
  // Idempotent: migrating migrated data changes nothing.
  for (const m of [old, now]) assert.deepEqual(migrate(structuredClone(m)), m, 'migrating twice changes nothing');
  assert.deepEqual(upgrade(structuredClone(now)), now, 'no step runs on current data');
  // A first visit: no save at all gets the starting settings.
  const first = openSave({ stats: null, settings: null });
  assert.deepEqual(first.settings, DEFAULT_SETTINGS);
  assert.equal(first.newer, false);
  assert.equal(first.stats.v, CURRENT);

  // A corrupted save loads without a crash and keeps every good record.
  const broken = openSave({ stats: { xp: 500, days: 'x', notes: { 60: [1, 2], 999: [1, 1] }, breath: [['2026-01-01', 5], ['nope', 1]], ear: 'x', future: { a: 1 } }, settings: { low: 'x', high: 60, diff: 'pro', micMode: 7 } });
  assert.equal(broken.stats.xp, 500);
  assert.deepEqual(broken.stats.days, {});
  assert.deepEqual(broken.stats.notes, { 60: [1, 2] });
  assert.deepEqual(broken.stats.breath, [['2026-01-01', 5]]);
  assert.deepEqual(broken.stats.ear, [0, 0]);
  assert.deepEqual(broken.stats.future, { a: 1 }, 'a newer feature\'s field is kept');
  dayOf(broken.stats).sec += 1; // what the app does every frame; a string here used to crash startup
  assert.deepEqual([broken.settings.low, broken.settings.high, broken.settings.fresh, broken.settings.diff, broken.settings.micMode], [48, 67, true, 'pro', undefined]);
  // A bad field costs that field, not the day around it.
  const halfDay = migrate({ stats: { days: { '2026-12-01': { xp: 50, sec: 'x' }, tomorrow: { xp: 9 } } } });
  assert.deepEqual(halfDay.stats.days, { '2026-12-01': { xp: 50 } });
  assert.equal(migrate({ stats: JSON.parse('{"xp":3,"__proto__":{"polluted":1}}') }).stats.xp, 3);
  assert.equal({}.polluted, undefined);

  // Restoring a corrupted backup: settings:null keeps this device's settings, days:"x" costs only the days.
  const local = structuredClone(todays.settings);
  const r = restoreBackup(local, { app: 'sing', v: 1, stats: { xp: 300, days: 'x', notes: { 60: [5, 9] }, lessons: { '1.1': { best: 1, stars: 3, plays: 2 } } }, settings: null });
  assert.equal(r.stats.xp, 300);
  assert.deepEqual(r.stats.days, {});
  assert.deepEqual(r.stats.lessons['1.1'], { best: 1, stars: 3, plays: 2 });
  assert.deepEqual(r.settings, local);
  // A good backup replaces shared settings; this device's calibration stays.
  const r2 = restoreBackup(local, { app: 'sing', v: 1, stats: firstSave, settings: { low: 50, high: 70, micMode: 'voice', audioLag: 0.5 } });
  assert.deepEqual([r2.settings.low, r2.settings.high, r2.settings.micMode, r2.settings.audioLag], [50, 70, 'raw', 0.14]);
  assert.equal(r2.stats.v, CURRENT);
  assert.throws(() => restoreBackup(local, { app: 'sing', v: 1, stats: null, settings: {} }), 'a file without stats is refused');

  // Data from a newer app: refused everywhere, and startup marks it read-only instead of downgrading it.
  const future = { stats: { ...todays.stats, v: CURRENT + 1, newThing: [1] }, settings: todays.settings };
  assert.throws(() => migrate(future), NewerData);
  assert.throws(() => restoreBackup(local, future), NewerData);
  await assert.rejects(decodeSync(await encodeSync(future.stats, future.settings)), NewerData);
  const opened = openSave(structuredClone(future));
  assert.equal(opened.newer, true);
  assert.equal(opened.stats.xp, todays.stats.xp, 'still shows the progress it understands');
  // A sync link from this version carries the version and merges as before.
  const back = await decodeSync(await encodeSync(now.stats, now.settings));
  assert.equal(back.stats.xp, now.stats.xp);
  console.log('migrations ok');
}

// ---------- result review: the worst lines, the tuner target, the demo glides ----------
{
  const { worstSpots, direction, spotWord, tunerGap, sirenPath, sighPath } = await import('./review.js');
  const note = (score, bias, extra = {}) => ({ score, cents: bias === null ? null : Math.abs(bias), bias, late: 0.1, ...extra });
  const line = (...res) => ({ notes: res.map((r) => ({ m: 60, d: r.d ?? 1 })), res });
  // Lines scoring 0.95, 0.2, 0.5 and 0.6: the three below 0.7, worst first.
  const spots = worstSpots([line(note(0.95, 3)), line(note(0.2, -40)), line(note(0.5, 30)), line(note(0.6, 5, { late: 0.5 }))]);
  assert.deepEqual(spots.map((s) => s.i), [1, 2, 3]);
  assert.deepEqual([spots[0].dir, spots[0].n], ['flat', 40]);
  assert.deepEqual([spots[1].dir, spots[1].n], ['sharp', 30]);
  assert.equal(spots[2].dir, 'late');
  assert.equal(worstSpots([line(note(0.2, -40)), line(note(0.3, -40)), line(note(0.4, -40)), line(note(0.5, -40))]).length, 3, 'at most three');
  assert.deepEqual(worstSpots([line(note(0.9, 3)), line(note(0.8, 3))]), [], 'a clean take names nothing');
  // A long missed note stands for its line, not a short passing note that also missed.
  const mixed = worstSpots([line({ ...note(0, -60), d: 0.25 }, { ...note(0.3, -30), d: 2 }, { ...note(1, 0), d: 1 })]);
  assert.equal(mixed[0].k, 1);
  assert.ok(Math.abs(mixed[0].score - (0.25 * 0 + 2 * 0.3 + 1) / 3.25) < 1e-9, 'weighted by length');
  assert.deepEqual(direction(note(0, null)), { dir: 'quiet' });
  assert.deepEqual(direction({ score: 0.4, cents: 35, bias: 4, late: 0.05 }), { dir: 'unsteady', n: 35 });
  assert.equal(spotWord('twin-'), 'twin'); assert.equal(spotWord('~'), ''); assert.equal(spotWord('star,'), 'star');
  assert.deepEqual(tunerGap(68.7, 69, 25), { dir: 'up', cents: 30, steps: 0 });
  assert.deepEqual(tunerGap(69.1, 69, 25), { dir: 'ok', cents: 10, steps: 0 });
  assert.deepEqual(tunerGap(71.2, 69, 25), { dir: 'down', cents: 220, steps: 2 });
  const sp = sirenPath(48, 67);
  assert.deepEqual([sp[0][1], Math.max(...sp.map((p) => p[1])), sp.at(-1)[1]], [50, 65, 50], 'a siren goes up inside the range and back');
  assert.deepEqual(sirenPath(60, 65).map((p) => p[1]), [60, 60, 65, 65, 60], 'a narrow range uses all of it');
  assert.ok(sp.every((p, i) => !i || p[0] > sp[i - 1][0]), 'times rise');
  const sg = sighPath(48, 68);
  assert.ok(sg[0][1] > sg.at(-1)[1] && sg.at(-1)[1] === 48, 'a sigh falls to the bottom');
  console.log('review ok');
}
