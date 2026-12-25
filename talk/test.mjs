// node test.mjs — speech measures on synthetic signals, the text tools, the course, game rules,
// sync and the Slovak translations.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { envelope, segment, pauses, syllablePeaks, endingDrop, pitchTrack, pitchRange, finalSlope, fricatives, measure, words, plain, syllables, compare, scoreTake, tipFor, expectedEnd, stars } from './speech.js';
import { COURSES, lessonsOf, lessonById, unlocked, nextLesson, dailyPlan, TWISTERS, PAIRS, READINGS, twLevel, twKey, twHeld, bookTwister, TW_LEVELS, MOUTHS, pairTip } from './course.js';
import { levelXP as levelXPfor, fresh, addXP, recordTake, levelOf, streak, newBadges, dailyQuests, mergeStats, cleanStats, cleanSettings, encodeSync, decodeSync, mergeSummary, iso } from './game.js';
import { SK, skForm } from './i18n.js';
import { paceSyllables, breathStep } from './pace.js';
import { weakUnits } from './skills.js';
import { voicedRuns, wordTimes, wordConfs } from './follow.js';

let passed = 0;
const test = async (name, f) => {
  try { await f(); passed++; } catch (e) { console.error(`FAIL ${name}\n`, e); process.exitCode = 1; }
};

// ---------- synthetic signals ----------
const SR = 48000;
let seed = 1;
const rnd = () => ((seed = (seed * 1103515245 + 12345) >>> 0) / 2 ** 32) * 2 - 1; // deterministic noise
// A voiced "syllable train": a 200 Hz buzz with harmonics, amplitude-modulated at rate per second
// with deep dips, for sec seconds, padded with quiet noise. gainAt(t) shapes the level over time.
function speech({ sec = 3, rate = 4, f0 = (t) => 200, gainAt = () => 1, pad = 0.5, noise = 0.0005, gaps = [] } = {}) {
  const n = Math.round((sec + 2 * pad) * SR), x = new Float32Array(n);
  let ph = 0;
  for (let i = 0; i < n; i++) {
    const t = i / SR - pad;
    x[i] = noise * rnd();
    if (t < 0 || t >= sec || gaps.some(([a, b]) => t >= a && t < b)) continue;
    ph += (2 * Math.PI * f0(t)) / SR;
    const env = Math.sin(Math.PI * ((t * rate) % 1)) ** 2; // one bump per syllable, silent between
    x[i] += 0.3 * gainAt(t) * env * (Math.sin(ph) + 0.5 * Math.sin(2 * ph) + 0.25 * Math.sin(3 * ph));
  }
  return x;
}
const noiseBurst = (sec, amp = 0.2) => Float32Array.from({ length: Math.round(sec * SR) }, () => amp * rnd());
const concat = (...xs) => { const out = new Float32Array(xs.reduce((s, x) => s + x.length, 0)); let o = 0; for (const x of xs) { out.set(x, o); o += x.length; } return out; };
const near = (a, b, tol, msg) => assert.ok(Math.abs(a - b) <= tol, `${msg}: ${a} not within ${tol} of ${b}`);

// ---------- measures ----------
await test('envelope reads a full-scale sine near -3 dBFS', () => {
  const x = Float32Array.from({ length: SR }, (_, i) => Math.sin((2 * Math.PI * 440 * i) / SR));
  const env = envelope(x, SR);
  near(env[10], -3, 0.2, 'sine level');
  assert.equal(env.length, Math.floor((SR - 1440) / 480) + 1);
});

await test('segment finds speech between quiet padding', () => {
  const env = envelope(speech({ sec: 2, pad: 0.5 }), SR), seg = segment(env);
  assert.ok(seg.voiced);
  near(seg.start * 0.01, 0.5, 0.15, 'start');
  near(seg.end * 0.01, 2.5, 0.15, 'end');
});

await test('silence is not speech', () => {
  const m = measure(noiseBurst(2, 0.001), SR);
  assert.equal(m.voiced, false);
});

await test('syllable peaks follow the modulation rate', () => {
  for (const rate of [3, 4, 5, 6]) {
    const x = speech({ sec: 3, rate }), env = envelope(x, SR), seg = segment(env);
    const p = syllablePeaks(env, seg);
    near(p.length, rate * 3, 1, `peaks at ${rate}/s`);
    const m = measure(x, SR, { pitch: false });
    near(m.rate, rate, 0.6, `rate at ${rate}/s`);
  }
});

await test('pauses are found and excluded from the speaking time', () => {
  const x = speech({ sec: 4, rate: 4, gaps: [[1.5, 2.3]] }), env = envelope(x, SR), seg = segment(env);
  const ps = pauses(env, seg);
  assert.equal(ps.length, 1);
  near(ps[0].len, 0.8, 0.15, 'pause length');
  const m = measure(x, SR, { pitch: false });
  near(m.talk, 3.2, 0.3, 'talk time');
  near(m.rate, 4, 0.7, 'rate without the pause');
});

await test('short gaps between syllables are not pauses', () => {
  const env = envelope(speech({ sec: 3, rate: 3 }), SR);
  assert.equal(pauses(env, segment(env)).length, 0);
});

await test('a fading ending drops more than 6 dB; a steady one does not', () => {
  const steady = speech({ sec: 3, rate: 4 });
  const fading = speech({ sec: 3, rate: 4, gainAt: (t) => (t > 2.4 ? 0.3 : 1) }); // -10 dB in the last 20%
  const e1 = envelope(steady, SR), e2 = envelope(fading, SR);
  near(endingDrop(e1, segment(e1)), 0, 1.5, 'steady');
  assert.ok(endingDrop(e2, segment(e2)) > 6, `fading drop ${endingDrop(e2, segment(e2))}`);
});

await test('pitch range: a glide spans semitones, a flat voice is monotone', () => {
  const glide = speech({ sec: 2, rate: 3, f0: (t) => 150 * 2 ** ((t / 2) * (8 / 12)) }); // 8 semitones up
  const flat = speech({ sec: 2, rate: 3, f0: () => 180 });
  const g = pitchRange(pitchTrack(glide, SR)), f = pitchRange(pitchTrack(flat, SR));
  assert.ok(g > 5 && g < 9, `glide range ${g}`);
  assert.ok(f < 0.5, `flat range ${f}`);
});

await test('pitch range needs voiced frames', () => {
  assert.equal(pitchRange([null, null, 60]), null);
});

// Band-limited noise around fc: an s near 7 kHz, an š near 3.5 kHz (RBJ band-pass, twice).
function hiss(fc, sec, amp = 0.2) {
  let x = noiseBurst(sec, amp);
  for (let pass = 0; pass < 2; pass++) {
    const w = (2 * Math.PI * fc) / SR, a = Math.sin(w) / (2 * 1.5), c = Math.cos(w), y = new Float32Array(x.length);
    let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
    for (let i = 0; i < x.length; i++) {
      const v = ((a * x[i] - a * x2) - -2 * c * y1 - (1 - a) * y2) / (1 + a);
      x2 = x1; x1 = x[i]; y2 = y1; y1 = v; y[i] = v;
    }
    x = y;
  }
  const peak = x.reduce((mx, v) => Math.max(mx, Math.abs(v)), 0);
  return x.map((v) => (v / peak) * amp);
}
// "sál – šál" in sound: hiss, vowel, a short gap, hiss, vowel.
const pairTake = (fa, fb) => concat(noiseBurst(0.3, 0.0005), hiss(fa, 0.12), speech({ sec: 0.3, rate: 3.3, pad: 0.1 }), hiss(fb, 0.12), speech({ sec: 0.3, rate: 3.3, pad: 0.3 }));

await test('fricatives: an s hisses higher than an š, a buzz has none', () => {
  const [s] = fricatives(concat(noiseBurst(0.2, 0.0005), hiss(7000, 0.15), noiseBurst(0.2, 0.0005)), SR);
  const [sh] = fricatives(concat(noiseBurst(0.2, 0.0005), hiss(3500, 0.15), noiseBurst(0.2, 0.0005)), SR);
  assert.ok(s.hz > 5500 && sh.hz < 4500, `s ${s.hz} š ${sh.hz}`);
  near(s.len, 0.15, 0.03, 's length');
  assert.ok(s.lo < 0.1, `voiceless ${s.lo}`);
  assert.equal(fricatives(speech({ sec: 1, rate: 4 }), SR).length, 0);
  assert.equal(fricatives(speech({ sec: 1, rate: 4 }), 8000), null);
});

await test('fricatives: a long hiss outweighs a short plosive burst', () => {
  const runs = fricatives(concat(noiseBurst(0.2, 0.0005), hiss(3000, 0.015), noiseBurst(0.2, 0.0005), hiss(7000, 0.12), noiseBurst(0.2, 0.0005)), SR);
  assert.equal(runs.length, 2);
  assert.ok(runs[1].e > 3 * runs[0].e, `burst ${runs[0].e} hiss ${runs[1].e}`);
});

await test('final slope: a question rises, a statement falls, a level end is flat', () => {
  const glide = (st) => (t) => 180 * 2 ** ((Math.max(0, t - 1.4) / 0.6) * (st / 12)); // level, then st semitones in the last 0.6 s
  const dir = (st) => finalSlope(pitchTrack(speech({ sec: 2, rate: 3, f0: glide(st) }), SR));
  assert.equal(dir(4).dir, 'rise');
  assert.equal(dir(-4).dir, 'fall');
  assert.equal(dir(0).dir, 'flat');
  near(dir(4).change, 3.3, 1.2, 'rise in semitones over the last half second');
  assert.equal(finalSlope([null, 60, 61, null]), null);
  // A last stretch too short for a line: its end against the median.
  assert.equal(finalSlope([...Array(20).fill(55), null, null, null, 49, 48, 48]).dir, 'fall');
});

await test('expected sentence endings', () => {
  assert.equal(expectedEnd('Prídete zajtra na večeru?'), 'rise');
  assert.equal(expectedEnd('Kde bývate?'), null);
  assert.equal(expectedEnd('Nie, nie dnes. Zajtra.'), 'fall');
  assert.equal(expectedEnd('To je ale krásny deň!'), null);
  assert.equal(expectedEnd('Are you coming to dinner tomorrow?', 'en'), 'rise');
  assert.equal(expectedEnd('Where do you live?', 'en'), null);
});

// ---------- text ----------
await test('words normalise case, punctuation and apostrophes', () => {
  assert.deepEqual(words('Strč prst, skrz krk!'), ['strč', 'prst', 'skrz', 'krk']);
  assert.deepEqual(words("Don't drop it."), ['dont', 'drop', 'it']);
  assert.equal(plain('ďateľ'), 'datel');
});

await test('Slovak syllables count syllabic r and l and diphthongs', () => {
  assert.equal(syllables('Strč prst skrz krk.'), 4);
  assert.equal(syllables('vlk'), 1);
  assert.equal(syllables('vŕba'), 2);
  assert.equal(syllables('vĺča'), 2);
  assert.equal(syllables('ľalia'), 2);
  assert.equal(syllables('Kŕdeľ ďatľov učí koňa ďobať.'), 10);
  assert.equal(syllables('kôň'), 1);
  assert.equal(syllables('kráľ'), 1);
});

await test('English syllables are close for common words', () => {
  assert.equal(syllables('Red lorry, yellow lorry.', 'en'), 7);
  assert.equal(syllables('make', 'en'), 1);
  assert.equal(syllables('table', 'en'), 2);
  assert.equal(syllables('She sells seashells by the seashore.', 'en'), 8);
});

await test('compare: exact, diacritic-less and missing words', () => {
  const c = compare('Kŕdeľ ďatľov učí koňa ďobať.', 'kŕdeľ datlov učí ďobať');
  assert.deepEqual(c.per, [1, 0.5, 1, 0, 1]);
  near(c.accuracy, 3.5 / 5, 1e-9, 'accuracy');
  assert.equal(c.hits, 3);
  assert.equal(compare('Strč prst skrz krk.', 'Strč prst skrz krk').accuracy, 1);
  assert.equal(compare('a b', '').accuracy, 0);
});

await test('compare: repetitions and alternative spellings', () => {
  const c = compare('Red lorry, yellow lorry.', 'red lorry yellow lorry red lorry yellow', { reps: 2 });
  assert.deepEqual(c.per, [1, 1, 1, 0.5]);
  assert.equal(compare('Tristotridsaťtri striech.', '333 striech', { alts: { 333: 'tristotridsaťtri' } }).accuracy, 1);
});

// ---------- score ----------
const goodTake = { voiced: true, syl: 4, rate: 4, talk: 1, pauses: [], db: -25, drop: 1, pitchSt: 6, sib: 0.5 };
await test('a clean take scores 3 stars and praise', () => {
  const r = scoreTake({ text: 'Strč prst skrz krk.', m: goodTake, cmp: compare('Strč prst skrz krk.', 'strč prst skrz krk') });
  assert.equal(r.stars, 3);
  assert.match(r.tip.key, /Excellent/);
});

await test('fading endings give the fading tip', () => {
  const r = scoreTake({ text: 'Strč prst skrz krk.', goal: { focus: ['end'] }, m: { ...goodTake, drop: 9 } });
  assert.match(r.tip.key, /endings faded/);
  assert.ok(r.score < 0.9);
});

await test('a monotone question is told to use melody', () => {
  const r = scoreTake({ text: 'Prídete zajtra?', goal: { focus: ['pitch'] }, m: { ...goodTake, syl: 5, pitchSt: 1 } });
  assert.match(r.tip.key, /flat/);
});

await test('tongue twisters need accuracy before speed', () => {
  const text = 'Strč prst skrz krk.';
  const slow = scoreTake({ text, goal: { rate: 5, mode: 'min', need: 0.7 }, m: { ...goodTake, rate: 2.5 }, cmp: compare(text, text) });
  assert.match(slow.tip.key, /faster/);
  assert.equal(slow.tip.n, 5);
  const sloppy = scoreTake({ text, goal: { rate: 3, mode: 'min', need: 0.7 }, m: goodTake, cmp: compare(text, 'strč') });
  assert.ok(sloppy.score <= 0.6);
  assert.match(sloppy.tip.key, /Accuracy first/);
});

await test('nothing heard scores zero', () => {
  const r = scoreTake({ text: 'Ahoj.', m: { voiced: false } });
  assert.equal(r.score, 0);
  assert.equal(r.stars, 0);
});

await test('sibilants too weak to find are flagged when the lesson asks for them', () => {
  const r = scoreTake({ text: 'Sestra suší šaty.', goal: { focus: ['sib'] }, m: { ...goodTake, fric: [] } });
  assert.equal(r.parts.sib, 0);
  assert.equal(r.verdicts.sib.key, 'The hissing sounds were too weak to measure');
  assert.match(r.tip.key, /s and sh/);
});

// Hissing runs as fricatives() reports them: hz centroid, e energy, lo voicing share.
const run = (at, hz, e = 1, lo = 0.02) => ({ at, len: 0.1, hz, e, lo });
await test('s against š: the contrast between the two words of a pair is scored', () => {
  const sib = (fric, text = 'sál – šál', lang = 'sk') => scoreTake({ text, lang, goal: { focus: ['sib'] }, m: { ...goodTake, fric }, cmp: compare(text, text) });
  const good = sib([run(0, 8900), run(0.4, 3200)]);
  assert.equal(good.parts.sib, 1);
  assert.deepEqual(good.verdicts.sib, { ok: true, key: 'The {a} and {b} sounded clearly different', vars: { a: 's', b: 'š' } });
  const same = sib([run(0, 8900), run(0.4, 8600)]); // sál – sál: one good s no longer hides the other word
  assert.equal(same.parts.sib, 0);
  assert.equal(same.verdicts.sib.key, 'The {a} and {b} sounded alike');
  assert.ok(same.score < 0.6, `score ${same.score}`);
  assert.match(same.tip.key, /clearly different/);
  assert.equal(sib([run(0, 3300), run(0.4, 8600)]).verdicts.sib.key, 'The {a} and {b} came out swapped');
  // A short plosive burst (k of koža) loses to the two hisses by energy.
  assert.equal(sib([run(0, 3800, 0.05), run(0.15, 8800), run(0.36, 4200, 0.04), run(0.51, 3400)], 'koza – koža').parts.sib, 1);
  assert.equal(sib([run(0, 8300), run(0.5, 4700)], 'sip – ship', 'en').verdicts.sib.vars.b, 'sh');
  assert.equal(sib([run(0, 8900)]).sib.kind, 'weak');
});

await test('s against z: voicing is compared in Slovak, not at a word end', () => {
  const sib = (fric, text) => scoreTake({ text, goal: { focus: ['sib'] }, m: { ...goodTake, fric }, cmp: compare(text, text) });
  const good = sib([run(0.1, 8800, 1, 0.04), run(0.5, 8500, 1, 0.43)], 'kosa – koza');
  assert.equal(good.sib.kind, 'voice');
  assert.equal(good.parts.sib, 1);
  assert.equal(sib([run(0.1, 8800, 1, 0.04), run(0.5, 8500, 1, 0.03)], 'kosa – koza').verdicts.sib.key, 'The {a} and {b} sounded alike');
  assert.equal(sib([run(0.1, 8800), run(0.5, 8500)], 'les – lez').parts.sib, undefined); // final z devoices: same sound
});

await test('s against š in a sentence: runs line up with the sibilants in order', () => {
  const text = 'Sestra suší šaty na slnku.'; // s s s š š s
  const sib = (hzs) => scoreTake({ text, goal: { focus: ['sib'] }, m: { ...goodTake, fric: hzs.map((hz, i) => run(i * 0.2, hz)) }, cmp: compare(text, text) }).parts.sib;
  assert.equal(sib([8800, 8500, 8800, 3300, 3300, 8800]), 1);
  assert.equal(sib([8800, 8500, 8800, 8600, 8700, 8800]), 0); // every š said as s
  assert.equal(sib([3400, 3500, 3300, 3300, 3300, 3200]), 0); // every s said as š
  assert.equal(sib([8800, 3300, 8800]), 1); // fewer runs: the highest stand for the s share
  const only = scoreTake({ text: 'Zuzka sedí za stolom.', goal: { focus: ['sib'] }, m: { ...goodTake, fric: [run(0, 8700), run(0.3, 8800)] } });
  assert.equal(only.sib.kind, 'sharp');
  assert.equal(only.weights.sib, 0.2); // a mic-dependent check weighs less
});

await test('a synthetic s – š pair scores its contrast end to end', () => {
  const sib = (fa, fb) => scoreTake({ text: 'sál – šál', goal: { focus: ['sib'] }, m: measure(pairTake(fa, fb), SR, { sib: true }) });
  assert.ok(sib(7000, 3300).parts.sib >= 0.8, 'sál – šál');
  assert.ok(sib(7000, 7000).parts.sib < 0.3, 'sál – sál');
  assert.ok(sib(3300, 3300).parts.sib < 0.3, 'šál – šál');
});

await test('tempo comes from the text, not from level peaks', () => {
  const text = 'Strč prst skrz krk.', goal = { rate: 3, mode: 'min', need: 0.7 };
  const r = scoreTake({ text, goal, m: { ...goodTake, syl: 8, rate: 5.4, talk: 1.4 }, cmp: compare(text, text) });
  near(r.rate, 4 / 1.4, 1e-9, 'rate');
  assert.equal(r.parts.syl, undefined);
  assert.equal(r.parts.tempo, 1);
  assert.deepEqual(r.verdicts.tempo, { ok: true, key: 'Pace: {n} syllables a second, aim at least {aim}', vars: { n: 2.9, aim: 3 } });
  assert.equal(scoreTake({ text, goal, m: goodTake, cmp: compare(text, 'strč') }).rate, null); // words wrong: no pace
  assert.equal(scoreTake({ text, goal, m: goodTake, cmp: compare(text, 'strč') }).parts.tempo, undefined);
});

await test('a slow tongue twister level penalises rushing past 1.4 times the target', () => {
  const text = 'Strč prst skrz krk.';
  const r = scoreTake({ text, goal: { rate: 3, mode: 'min', need: 0.7 }, m: { ...goodTake, talk: 4 / 5.4 }, cmp: compare(text, text) });
  assert.ok(r.parts.tempo < 0.6, `tempo ${r.parts.tempo}`);
  assert.equal(r.verdicts.tempo.key, 'Pace: {n} syllables a second, too fast for {aim}');
  assert.match(r.tip.key, /Slow down/);
  assert.equal(scoreTake({ text, goal: { rate: 6, mode: 'min' }, m: { ...goodTake, talk: 4 / 7 } }).parts.tempo, 1);
});

await test('without speech recognition the take must fit the text in length', () => {
  const text = 'Prídete zajtra na večeru?'; // 9 syllables
  assert.equal(scoreTake({ text, m: { ...goodTake, talk: 2 } }).parts.length, 1);
  assert.equal(scoreTake({ text, m: { ...goodTake, talk: 0.4 } }).verdicts.length.key, 'Length: too short for the text');
  assert.equal(scoreTake({ text, m: { ...goodTake, talk: 9 } }).verdicts.length.key, 'Length: too long for the text');
});

await test('the lesson focus weighs 0.4, words 0.35, the rest little', () => {
  const text = 'Ďakujem, že ste ma vypočuli.';
  const r = scoreTake({ text, goal: { focus: ['end'] }, m: goodTake, cmp: compare(text, text) });
  assert.deepEqual(r.weights, { words: 0.35, end: 0.4, loud: 0 });
  assert.deepEqual(r.focus, ['end']);
  const faded = scoreTake({ text, goal: { focus: ['end'] }, m: { ...goodTake, drop: 10 }, cmp: compare(text, text) });
  assert.ok(faded.stars <= 1, `stars ${faded.stars}`);
  assert.deepEqual(faded.verdicts.end, { ok: false, key: 'Ending: faded (−{n} dB)', vars: { n: 10 } });
});

await test('loudness: against the speaker\'s usual level when known, unscored otherwise', () => {
  const text = 'Dobrý deň, vitajte!';
  const free = scoreTake({ text, m: goodTake, cmp: compare(text, text) });
  assert.equal(free.weights.loud, 0);
  assert.equal(free.verdicts.loud.ok, null);
  const loudGoal = { focus: ['loud'] };
  assert.equal(scoreTake({ text, goal: loudGoal, m: { ...goodTake, db: -20 }, ctx: { refDb: -25 } }).parts.loud, 1);
  const quiet = scoreTake({ text, goal: loudGoal, m: { ...goodTake, db: -30 }, ctx: { refDb: -25 } });
  assert.equal(quiet.parts.loud, 0);
  assert.deepEqual(quiet.verdicts.loud.vars, { n: 5 });
  assert.equal(scoreTake({ text, goal: loudGoal, m: { ...goodTake, db: -45 } }).parts.loud, 0); // 20 dB down is no longer 0.7
});

await test('intonation: a question must rise and a statement fall at the end', () => {
  const ask = (text, change) => scoreTake({ text, goal: { focus: ['pitch'] }, m: { ...goodTake, slope: { change, dir: change >= 1.5 ? 'rise' : change <= -1.5 ? 'fall' : 'flat' } } });
  const up = ask('Prídete zajtra na večeru?', 4.8);
  assert.equal(up.parts.intonation, 1);
  assert.equal(up.direction, 'rise');
  assert.equal(up.expect, 'rise');
  assert.equal(up.weights.intonation, 0.4);
  const down = ask('Prídete zajtra na večeru?', -4);
  assert.equal(down.parts.intonation, 0);
  assert.equal(down.verdicts.intonation.key, "The question didn't rise at the end");
  assert.match(down.tip.key, /question rise/);
  assert.equal(ask('Nie, nie dnes. Zajtra.', -5.8).verdicts.intonation.key, 'The statement fell at the end');
  assert.equal(ask('To je ale krásny deň!', 3).parts.intonation, undefined); // exclamations: range only
});

await test('compare tells which word was heard in place of each target word', () => {
  assert.deepEqual(compare('sila – šila', 'sila sila').heard, ['sila', 'sila']);
  assert.deepEqual(compare('Kŕdeľ ďatľov učí koňa ďobať.', 'kŕdeľ datlov učí ďobať').heard, ['kŕdeľ', 'datlov', 'učí', null, 'ďobať']);
  assert.deepEqual(compare('Strč prst skrz krk.', 'strč prsk a skrz krk').heard, ['strč', 'prsk', 'skrz', 'krk']); // closest spelling
  assert.deepEqual(compare('Red lorry.', 'red lorry red lolly', { reps: 2 }).heard, ['red', 'lolly']); // the worse rep
  assert.deepEqual(compare('a b', '').heard, [null, null]);
});

await test('the tip names a misheard word first, then the lesson focus, then the rest', () => {
  const text = 'sila – šila', goal = { focus: ['sib'] }, m = { ...goodTake, drop: 9, fric: [run(0, 8700), run(0.4, 8600)] };
  const mis = scoreTake({ text, goal, m, cmp: compare(text, 'sila sila'), ctx: { pairTip: 'Pri š vyšpúľte pery.' } });
  assert.deepEqual(mis.tip, { key: 'I heard “{heard}” for “{word}”.', vars: { heard: 'sila', word: 'šila' }, extra: 'Pri š vyšpúľte pery.' });
  const focus = scoreTake({ text, goal, m, cmp: compare(text, text) }); // ending (not focus) is worse, sib is the focus
  assert.match(focus.tip.key, /clearly different/);
  assert.equal(scoreTake({ text, goal, m: { ...m, fric: [run(0, 8700), run(0.4, 3300)] }, cmp: compare(text, text) }).tip.key, 'Your sentence endings faded: keep your breath up to the last syllable.');
  assert.deepEqual(tipFor({ parts: {}, cmp: compare('Ahoj svet.', 'ahoj') }), { key: 'I didn\'t hear “{word}”.', vars: { word: 'svet' } }); // ctx optional
});

await test('every verdict and tip text in speech.js has a Slovak translation', () => {
  const src = readFileSync(new URL('speech.js', import.meta.url), 'utf8');
  // Whole-line comments go first: an apostrophe in one would pair up with the next quote.
  const lits = [...src.slice(src.indexOf('// ---------- the score')).replace(/^\s*\/\/.*$/gm, '').matchAll(/'((?:[^'\\]|\\.)*)'|"((?:[^"\\]|\\.)*)"/g)].map((mt) => (mt[1] ?? mt[2]).replace(/\\(.)/g, '$1'));
  const texts = lits.filter((s) => /^[A-Z“{][^]*\s/.test(s));
  assert.ok(texts.length > 30, `found ${texts.length}`);
  assert.deepEqual(texts.filter((s) => !(s in SK)), []);
});

await test('a repeated tip comes in another wording each time, and praise rotates too', () => {
  const text = 'Ahoj svet.', m = { ...goodTake, drop: 12 }, cmp = compare(text, text), seen = {};
  const shown = [];
  for (let k = 0; k < 4; k++) {
    const { tip } = scoreTake({ text, m, cmp, ctx: { seen } });
    shown.push(tip.key);
    seen[tip.base] = (seen[tip.base] ?? 0) + 1;
  }
  assert.equal(shown[0], 'Your sentence endings faded: keep your breath up to the last syllable.');
  for (let k = 1; k < 4; k++) assert.notEqual(shown[k], shown[k - 1]);
  assert.equal(shown[3], shown[0]); // three wordings, then round again
  assert.ok(shown.every((s) => s in SK));
  const praise = new Set([0, 1, 2].map((n) => scoreTake({ text, m: goodTake, cmp, ctx: { seen: { 'Excellent: clear, steady and right on target.': n } } }).tip.key));
  assert.equal(praise.size, 3);
  // A plural tip swaps its singular form in step, so tn() still gets a matching pair.
  const fast = tipFor({ parts: { tempo: 0.2 }, weights: { tempo: 0.4 }, focus: ['tempo'], rate: 2 }, { rate: 4 }, { seen: { 'A little faster: the target is {n} syllables a second.': 1 } });
  assert.deepEqual([fast.key, fast.one], ['Pick up the pace: the aim is {n} syllables a second.', 'Pick up the pace: the aim is {n} syllable a second.']);
  assert.ok(Array.isArray(SK[fast.one]));
  assert.equal(tipFor({ parts: {}, cmp: compare(text, 'ahoj') }, {}, { seen: { x: 5 } }).base, undefined); // a misheard word has one wording
});

await test('stars thresholds', () => {
  assert.deepEqual([0.5, 0.55, 0.75, 0.9].map(stars), [0, 1, 2, 3]);
});

await test('a synthetic take runs end to end through measure and score', () => {
  const text = 'Kŕdeľ ďatľov učí koňa ďobať.'; // 10 syllables
  const m = measure(speech({ sec: 2.5, rate: 4 }), SR);
  near(m.syl, 10, 1, 'syllables');
  const r = scoreTake({ text, goal: { rate: 4, mode: 'min' }, m, cmp: compare(text, text) });
  assert.ok(r.score > 0.8, `score ${r.score}`);
  // Without the word check nothing hears the sounds, so a take earns one star at most.
  assert.ok(scoreTake({ text, goal: { rate: 4, mode: 'min' }, m }).stars <= 1);
});

await test('words the recogniser was unsure of cost points even when they came back right', () => {
  const text = 'Kŕdeľ ďatľov učí koňa ďobať.';
  const m = measure(speech({ sec: 2.5, rate: 4 }), SR);
  const sure = scoreTake({ text, goal: { rate: 4, mode: 'min' }, m, cmp: compare(text, text), ctx: { conf: 0.95 } });
  const unsure = scoreTake({ text, goal: { rate: 4, mode: 'min' }, m, cmp: compare(text, text), ctx: { conf: 0.55 } });
  assert.ok(unsure.score < sure.score - 0.15, `${unsure.score} vs ${sure.score}`);
  assert.equal(unsure.verdicts.words.ok, false);
  assert.ok(unsure.stars <= 1, 'an unsure take earns one star at most');
  assert.match(unsure.tip.key, /not clearly/);
});

// ---------- course ----------
await test('both courses share one structure', () => {
  const shape = (c) => c.units.map((u) => u.lessons.map((l) => (l.kind === 'pairs' ? 'say' : l.kind)).join(','));
  assert.deepEqual(shape(COURSES.sk), shape(COURSES.en));
  assert.ok(COURSES.sk.units.length >= 7 && COURSES.sk.units.length <= 8);
  for (const c of Object.values(COURSES)) for (const u of c.units) assert.ok(u.lessons.length >= 3 && u.lessons.length <= 6, u.title);
});

await test('lesson ids are unique, prefixed and resolvable', () => {
  for (const lang of ['sk', 'en']) {
    const ids = lessonsOf(lang).map((l) => l.id);
    assert.equal(new Set(ids).size, ids.length);
    for (const id of ids) { assert.ok(id.startsWith(`${lang}:`)); assert.equal(lessonById(id).id, id); }
  }
});

await test('every lesson has content, and a warm-up fits 90 seconds with no step over 12', () => {
  for (const l of [...lessonsOf('sk'), ...lessonsOf('en')]) {
    assert.ok(l.items.length >= 2, l.id);
    if (l.kind === 'warm') { const sec = l.items.reduce((s, x) => s + x.sec, 0); assert.ok(sec >= 30 && sec <= 90 && l.items.every((x) => x.sec <= 12), `${l.id} ${sec}s`); }
    else for (const it of l.items) assert.ok(syllables(it.text, l.id.slice(0, 2)) > 0, `${l.id}: ${it.text}`);
  }
});

await test('every lesson has a how card, a known mouth diagram and a tip for each pair', () => {
  for (const l of [...lessonsOf('sk'), ...lessonsOf('en')]) {
    for (const k of ['place', 'feel', 'listen', 'mistake']) assert.ok(typeof l.how?.[k] === 'string' && l.how[k].length > 5, `${l.id} how.${k}`);
    assert.ok(l.mouth === undefined || MOUTHS.includes(l.mouth), `${l.id} mouth ${l.mouth}`);
    if (l.kind === 'pairs') for (const it of l.items) if (/^[^.?!]* – [^.?!]*$/.test(it.text)) assert.ok(it.tip, `${l.id}: ${it.text}`);
  }
  for (const lang of ['sk', 'en']) for (const p of PAIRS[lang]) for (const pair of p.pairs) assert.ok(pairTip(lang, pair), `${lang}: ${pair}`);
});

await test('lessons unlock one by one and per course', () => {
  assert.ok(unlocked('sk:1.1', {}));
  assert.ok(!unlocked('sk:1.2', {}));
  assert.ok(unlocked('sk:1.2', { 'sk:1.1': { stars: 1 } }));
  assert.ok(!unlocked('en:1.2', { 'sk:1.1': { stars: 1 } }));
  assert.equal(nextLesson('en', { 'en:1.1': { stars: 2 } }).id, 'en:1.2');
});

await test('tongue twister levels climb with stars', () => {
  const done = {};
  assert.equal(twLevel(done, 'sk', 'strc'), 0);
  done[twKey('sk', 'strc')] = { l0: 2, l1: 1 };
  assert.equal(TW_LEVELS[twLevel(done, 'sk', 'strc')], 5);
});

await test('a twister rung holds after one 3-star take or two 2-star takes, and keeps personal bests', () => {
  const done = {}, key = twKey('en', 'lorry');
  const take = (i, score, stars, rate = 3.2, acc = 1) => { const b = bookTwister(done[key], i, { score, stars, rate, acc }); done[key] = b.rec; return b; };
  let b = take(0, 0.8, 2);
  assert.deepEqual(b.rec, { l0: 2, p0: 0.8, g0: 1, r0: 3.2 });
  assert.ok(!b.pb && !b.up, 'the first take is no new best, one 2-star take holds nothing');
  assert.equal(twLevel(done, 'en', 'lorry'), 0);
  b = take(0, 0.7, 1, 3.6, 0.5); // words wrong: no rate, and a lower score keeps the best
  assert.deepEqual(b.rec, { l0: 2, p0: 0.8, g0: 1, r0: 3.2 });
  b = take(0, 0.86, 2, 3.4);
  assert.ok(b.pb && b.up);
  assert.deepEqual(b.rec, { l0: 2, p0: 0.86, g0: 2, r0: 3.4 });
  assert.equal(twLevel(done, 'en', 'lorry'), 1);
  b = take(1, 0.93, 3, 4.3);
  assert.ok(b.up && twHeld(b.rec, 1));
  assert.equal(TW_LEVELS[twLevel(done, 'en', 'lorry')], 5);
  // The last rung is the cap even when every rung holds.
  for (const i of [2, 3]) take(i, 0.95, 3);
  assert.equal(twLevel(done, 'en', 'lorry'), TW_LEVELS.length - 1);
});

await test('a rung starred before personal bests existed stays open after a new take', () => {
  const old = { l0: 1 };
  assert.ok(twHeld(old, 0));
  const b = bookTwister(old, 0, { score: 0.6, stars: 1 });
  assert.ok(twHeld(b.rec, 0) && !b.up);
  assert.equal(twLevel({ [twKey('sk', 'strc')]: b.rec }, 'sk', 'strc'), 1);
});

await test('twister personal bests merge by maxima, idempotent and commutative, and survive cleanStats', () => {
  const key = twKey('sk', 'strc');
  const a = fresh({ lessons: { [key]: { l0: 3, p0: 0.92, r0: 3.4, g0: 1, l1: 1, p1: 0.6 } } });
  const b = fresh({ lessons: { [key]: { l0: 2, p0: 0.88, r0: 3.9, g0: 2, l2: 2, p2: 0.8, r2: 5.1, g2: 1 } } });
  const ab = mergeStats(a, b), ba = mergeStats(b, a);
  assert.deepEqual(ab.lessons, ba.lessons);
  assert.deepEqual(ab.lessons[key], { g0: 2, g2: 1, l0: 3, l1: 1, l2: 2, p0: 0.92, p1: 0.6, p2: 0.8, r0: 3.9, r2: 5.1 });
  assert.deepEqual(mergeStats(ab, b), ab);
  assert.deepEqual(mergeStats(ab, ab), ab);
  assert.deepEqual(mergeStats(fresh({ lessons: { [key]: { l0: 1 } } }), ab).lessons[key], ab.lessons[key]); // an older save
  // A full ladder is 16 fields: a backup or link with it must come through.
  const full = Object.fromEntries(TW_LEVELS.flatMap((_, i) => [[`l${i}`, 3], [`p${i}`, 0.9], [`r${i}`, 4], [`g${i}`, 2]]));
  assert.deepEqual(cleanStats({ lessons: { [key]: full } }).lessons[key], full);
});

await test('the daily plan has warm-up, two drills, a twister and a reading', () => {
  for (const lang of ['sk', 'en']) {
    const p = dailyPlan(lang, {}, '2026-12-22');
    assert.deepEqual(p.map((s) => s.kind), ['warm', 'drill', 'drill', 'twister', 'read']);
    assert.notEqual(p[1].lesson.id, p[2].lesson.id);
    assert.ok(p[3].tw.trad);
    assert.deepEqual(dailyPlan(lang, {}, '2026-12-22'), p);
  }
});

await test('practice lists exist in both languages', () => {
  for (const lang of ['sk', 'en']) {
    assert.ok(TWISTERS[lang].filter((x) => x.trad).length >= 4);
    assert.ok(PAIRS[lang].length >= 5);
    assert.ok(READINGS[lang].length >= 3);
  }
});

// ---------- game ----------
await test('XP, levels and the streak', () => {
  const s = fresh();
  addXP(s, 120, '2026-12-20'); addXP(s, 100, '2026-12-21'); addXP(s, 30, '2026-12-22');
  assert.equal(levelOf(s.xp).level, 2);
  assert.equal(streak(s, new Date('2026-12-22T12:00')), 2);
});

await test('recordTake keeps paired tallies and counters', () => {
  const s = fresh(), d = '2026-12-22';
  recordTake(s, { score: 0.8, acc: 1, rate: 4, hits: 4 }, d);
  recordTake(s, { score: 0.6, acc: null, rate: null, hits: 0 }, d);
  assert.deepEqual(s.days[d], { sec: 0, n: 2, sum: 1.4, an: 1, acc: 1, clean: 1, rn: 1, rate: 4, words: 4 });
  assert.equal(s.words, 4);
  assert.equal(s.clean, 1);
});

await test('badges fire once per tier', () => {
  const s = fresh({ lessons: { 'sk:1.1': { stars: 3, best: 1, plays: 1 } } });
  const won = newBadges(s, { streak: 0, level: 1 });
  assert.deepEqual(won.map((b) => b.id).sort(), ['lessons', 'stars']);
  assert.equal(newBadges(s, { streak: 0, level: 1 }).length, 0);
});

await test('three quests a day, stable for a date', () => {
  assert.equal(dailyQuests('2026-12-22').length, 3);
  assert.deepEqual(dailyQuests('2026-12-22').map((q) => q.id), dailyQuests('2026-12-22').map((q) => q.id));
});

await test('merge is idempotent, commutative and never double counts', () => {
  const a = fresh({ xp: 150, days: { '2026-12-21': { xp: 100, n: 4, sum: 3, an: 2, acc: 1.5 }, '2026-12-22': { xp: 50 } }, lessons: { 'sk:1.1': { stars: 2, best: 0.8, plays: 1 } }, words: 30 });
  const b = fresh({ xp: 120, days: { '2026-12-21': { xp: 80, n: 6, sum: 4 }, '2026-12-23': { xp: 40 } }, lessons: { 'sk:1.1': { stars: 3, best: 0.95, plays: 2 }, 'en:1.1': { stars: 1, best: 0.6, plays: 1 } }, words: 50 });
  const ab = mergeStats(a, b), ba = mergeStats(b, a);
  assert.equal(ab.xp, 190);
  assert.deepEqual(ab.days, ba.days);
  assert.deepEqual(ab.days['2026-12-21'], { xp: 100, n: 6, sum: 4, an: 2, acc: 1.5 });
  assert.deepEqual(mergeStats(ab, b), ab);
  assert.equal(ab.lessons['sk:1.1'].stars, 3);
  assert.equal(ab.words, 50);
  assert.deepEqual(mergeSummary(a, ab), { xp: 40, lessons: 2, days: 2 });
});

await test('per-lesson take results merge by the pair with more takes, idempotent and commutative', () => {
  const a = fresh(), b = fresh();
  recordTake(a, { score: 0.5, skill: 'sk:4.1' }, '2026-12-21');
  recordTake(a, { score: 0.7, skill: 'sk:4.1' }, '2026-12-21');
  recordTake(b, { score: 0.9, skill: 'sk:4.1' }, '2026-12-21');
  recordTake(b, { score: 0.4, skill: 'sk:5.2' }, '2026-12-22');
  assert.deepEqual(a.skills['sk:4.1']['2026-12-21'], { n: 2, sum: 1.2 });
  const ab = mergeStats(a, b), ba = mergeStats(b, a);
  assert.deepEqual(ab.skills, ba.skills);
  assert.deepEqual(ab.skills, { 'sk:4.1': { '2026-12-21': { n: 2, sum: 1.2 } }, 'sk:5.2': { '2026-12-22': { n: 1, sum: 0.4 } } });
  assert.deepEqual(mergeStats(ab, b).skills, ab.skills);
  assert.deepEqual(mergeStats(ab, ab).skills, ab.skills);
  assert.deepEqual(mergeStats({ xp: 0, days: {} }, ab).skills, ab.skills); // an older save without skills
  assert.deepEqual(cleanStats(JSON.parse(JSON.stringify(ab))).skills, ab.skills);
  assert.throws(() => cleanStats({ skills: { 'sk:4.1': { '2026-12-21': { n: 1, sum: 5 } } } }));
  // Old days drop out of a lesson when it gets a new take.
  recordTake(a, { score: 1, skill: 'sk:4.1' }, '2027-03-01');
  assert.deepEqual(Object.keys(a.skills['sk:4.1']), ['2027-03-01']);
});

await test('weakest units come first, from the last 30 days only', () => {
  const s = fresh();
  recordTake(s, { score: 0.9, skill: 'sk:2.1' }, '2026-12-20');
  recordTake(s, { score: 0.4, skill: 'sk:4.2' }, '2026-12-21');
  recordTake(s, { score: 0.8, skill: 'sk:4.1' }, '2026-12-21');
  recordTake(s, { score: 0.1, skill: 'sk:3.1' }, '2026-10-01');
  const w = weakUnits(s, 'sk', '2026-12-22');
  assert.deepEqual(w.map((x) => x.weakest.id), ['sk:4.2', 'sk:2.1']);
  near(w[0].avg, 0.6, 1e-9, 'unit 4 average');
});

await test('the pace guide splits text into the syllables speech.js counts', () => {
  assert.deepEqual(paceSyllables('Strč prst skrz krk.', 'sk').filter((p) => p.syl).map((p) => p.s), ['Strč', 'prst', 'skrz', 'krk']);
  assert.deepEqual(paceSyllables('Kŕdeľ ďatľov', 'sk').filter((p) => p.syl).map((p) => p.s), ['Kŕ', 'deľ', 'ďat', 'ľov']);
  for (const lang of ['sk', 'en']) {
    const texts = [...TWISTERS[lang].map((x) => x.text), ...READINGS[lang].map((x) => x.text), ...PAIRS[lang].flatMap((p) => p.pairs),
      ...lessonsOf(lang).filter((l) => l.kind !== 'warm').flatMap((l) => l.items.map((i) => i.text))];
    for (const text of texts) {
      const ps = paceSyllables(text, lang);
      assert.equal(ps.map((p) => p.s).join(''), text.normalize('NFC'), text);
      assert.equal(ps.filter((p) => p.syl).length, syllables(text, lang), text);
    }
  }
});

await test('the breath timer measures one long hiss and ignores the room', () => {
  let st = {};
  const feed = (db, sec) => { for (let i = 0; i < sec * 60; i++) st = breathStep(st, db, 1 / 60); };
  feed(-70, 1); // quiet room
  assert.equal(st.on, false);
  feed(-35, 12.5); // a hiss 35 dB over the room: the floor must not creep up to it
  feed(-70, 0.2); // a short dip doesn't end it
  feed(-35, 2);
  near(st.best, 14.7, 0.1, 'longest breath');
  feed(-70, 1);
  assert.equal(st.on, false);
  near(st.best, 14.7, 0.1, 'best is kept');
});

await test('sync links round-trip and reject junk', async () => {
  const s = fresh({ xp: 10, days: { [iso()]: { xp: 10 } } });
  const code = await encodeSync(s, { diff: 'hard', asr: false });
  const back = await decodeSync(code);
  assert.equal(back.stats.xp, 10);
  assert.deepEqual(back.settings, { diff: 'hard' });
  await assert.rejects(decodeSync('zzz'));
  assert.throws(() => cleanStats({ days: { nope: {} } }));
  assert.throws(() => cleanStats({ lessons: { 'a b': {} } }));
  assert.deepEqual(cleanSettings({ diff: 'nope', evil: 1 }), {});
});

await test('per-day trends book ending fade, tempo against target and s/sh contrast, and merge by the pair with more takes', () => {
  const a = fresh(), b = fresh(), d = '2026-12-21';
  recordTake(a, { score: 0.8, drop: 4, tempo: 0.9, sib: true }, d);
  recordTake(a, { score: 0.6, drop: 8, tempo: 1.1, sib: false }, d);
  recordTake(a, { score: 0.7 }, d); // nothing measured: counts stay put
  recordTake(b, { score: 0.9, drop: 2, sib: true }, d);
  recordTake(b, { score: 0.9, drop: 1, tempo: 1.2 }, '2026-12-22');
  assert.deepEqual([a.days[d].dn, a.days[d].drop, a.days[d].tn, a.days[d].sn, a.days[d].sib], [2, 12, 2, 2, 1]);
  assert.ok(Math.abs(a.days[d].tempo - 2) < 1e-9);
  const ab = mergeStats(a, b), ba = mergeStats(b, a);
  assert.deepEqual(ab.days, ba.days);
  assert.deepEqual([ab.days[d].dn, ab.days[d].drop, ab.days[d].sn, ab.days[d].sib], [2, 12, 2, 1]); // a has more takes that day
  assert.deepEqual([ab.days['2026-12-22'].tn, ab.days['2026-12-22'].tempo], [1, 1.2]);
  assert.deepEqual(mergeStats(ab, b).days, ab.days);
  assert.deepEqual(mergeStats(ab, ab).days, ab.days);
  assert.deepEqual(mergeStats({ xp: 0, days: { [d]: { xp: 5 } } }, ab).days[d].drop, 12); // an older save without trends
  assert.deepEqual(cleanStats(JSON.parse(JSON.stringify(ab))).days, ab.days);
  assert.throws(() => cleanStats({ days: { [d]: { sn: 1, sib: 2 } } }));
  assert.throws(() => cleanStats({ days: { [d]: { dn: 1.5, drop: 3 } } }));
});

// ---------- translations ----------
await test('every English key used in the app has a Slovak translation', () => {
  const read = (f) => readFileSync(new URL(f, import.meta.url), 'utf8');
  const keys = new Set(), LIT = /'((?:[^'\\]|\\.)*)'|"((?:[^"\\]|\\.)*)"/g;
  const unq = (m) => (m[1] ?? m[2]).replace(/\\(.)/g, '$1');
  // Every string literal inside t(…) and tn(…) in app.js, ternaries included.
  const app = ['app.js', 'pace.js', 'skills.js'].map(read).join('\n');
  for (const m of app.matchAll(/\btn?\(/g)) {
    let depth = 0, i = m.index + m[0].length - 1;
    for (; i < app.length; i++) { if (app[i] === '(') depth++; else if (app[i] === ')' && --depth === 0) break; }
    const lits = [...app.slice(m.index, i).matchAll(LIT)].map(unq);
    (m[0].startsWith('tn') ? lits.slice(0, 1) : lits).forEach((k) => keys.add(k)); // tn: Slovak keeps all forms under the singular
  }
  // The text fields of game.js and speech.js, and the level titles.
  for (const f of ['game.js', 'speech.js']) for (const m of read(f).matchAll(/\b(?:name|one|text|about|key): ('(?:[^'\\]|\\.)*'|"(?:[^"\\]|\\.)*")/g)) keys.add(unq([...m[1].matchAll(LIT)][0]));
  for (let lv = 1; lv <= 12; lv++) keys.add(levelOf(levelXPfor(lv)).title);
  keys.delete('');
  const missing = [...keys].filter((k) => !(k in SK) && /[a-z]/i.test(k) && !/^(sk|en|DOMContentLoaded)$/.test(k));
  assert.deepEqual(missing, []);
});

await test('static texts in app.html have Slovak translations', () => {
  const html = readFileSync(new URL('app.html', import.meta.url), 'utf8').replace(/<style[\s\S]*?<\/style>|<script[\s\S]*?<\/script>/g, '');
  const texts = [...html.matchAll(/>([^<>]*[A-Za-z][^<>]*)</g)].map((m) => m[1].trim()).filter((s) => s && !/^(XP|EN|SK|Slovenčina|English)$/.test(s));
  const attrs = [...html.matchAll(/(?:aria-label|title|placeholder)="([^"]+)"/g)].map((m) => m[1]);
  const missing = [...texts, ...attrs].filter((k) => !(k in SK));
  assert.deepEqual(missing, []);
});

await test('Slovak plurals have three forms', () => {
  assert.deepEqual([1, 2, 4, 5, 0, 1.5].map(skForm), [0, 1, 1, 2, 2, 1]);
  for (const [k, v] of Object.entries(SK)) if (Array.isArray(v)) assert.equal(v.length, 3, k);
});

await test('every mouth key draws a labelled diagram; an unknown key draws nothing', async () => {
  const { mouthSvg } = await import('./mouth.js');
  for (const k of MOUTHS) {
    const svg = mouthSvg(k, 'Lips "round"');
    assert.match(svg, /^<svg [^>]*role="img" aria-label="Lips &quot;round&quot;"/, k);
  }
  assert.equal(mouthSvg('nope', 'x'), '');
});


await test('the voice gate never cuts off a long take and stops in silence', async () => {
  const { voiceGate } = await import('./speech.js');
  const dt = 1 / 60;
  const run = (frames) => { const g = voiceGate(); return frames.map((db) => g(db, dt)); };
  // Room at -60, then 10 s of speech around -30 with dips to -38 between words, then silence.
  const speech = Array.from({ length: 600 }, (_, i) => (i % 20 < 4 ? -38 : -30));
  const a = run([...Array(30).fill(-60), ...speech, ...Array(120).fill(-60)]);
  assert.ok(a.slice(30 + 300, 630).every(Boolean), 'still hears the voice after 5 s and more');
  assert.ok(a.slice(-60).every((v) => !v), 'silence after the take is quiet');
  // Speaking from the first frame: the voice must not become the floor.
  const b = run([...speech, ...Array(120).fill(-60)]);
  assert.ok(b.slice(0, 600).filter(Boolean).length > 590 && b.slice(-60).every((v) => !v));
  // A noisy room at -45 is learnt and not taken for speech.
  const c = run([...Array(600).fill(-45)]);
  assert.ok(c.slice(-60).every((v) => !v), 'steady room noise is not speech');
});

// ---------- word timing for the playback highlight ----------
await test('wordTimes shares voiced time by syllables and skips pauses', () => {
  const t = wordTimes([1, 1, 2], [[0, 1], [2, 3]]); // 2 s voiced, 4 syllables: 0.5 s each
  near(t[0].from, 0, 1e-9, 'first word starts with the voice');
  near(t[0].to, 0.5, 1e-9, 'one syllable of four');
  near(t[1].from, 0.5, 1e-9, 'second word');
  near(t[1].to, 1, 1e-9, 'a word ending at a pause keeps the run end');
  near(t[2].from, 2, 1e-9, 'the next word starts after the pause');
  near(t[2].to, 3, 1e-9, 'two syllables, last word');
  // A word straddling a pause starts before it and ends after it.
  const s = wordTimes([3, 1], [[0, 1], [2, 3]]);
  near(s[0].to, 2.5, 1e-9, 'straddles the pause');
  // Slovak "v" has no syllable but still gets half of one.
  const v = wordTimes([0, 1], [[0, 1.5]]);
  near(v[0].to, 0.5, 1e-9, 'zero-syllable word gets a sliver');
  assert.deepEqual(wordTimes([1], []), [], 'nothing voiced, no times');
});

await test('voicedRuns follows a take with a pause, so words land on both sides of it', () => {
  // 0.5 s pad, voice 0–3 s with a 0.6 s gap at 1.2–1.8: runs near [0.5, 1.7] and [2.3, 3.5].
  const runs = voicedRuns(speech({ sec: 3, rate: 4, gaps: [[1.2, 1.8]] }), SR);
  assert.equal(runs.length, 2, JSON.stringify(runs));
  near(runs[0][0], 0.5, 0.1, 'speech starts');
  near(runs[0][1], 1.7, 0.1, 'pause starts');
  near(runs[1][0], 2.3, 0.15, 'pause ends');
  near(runs[1][1], 3.5, 0.1, 'speech ends');
  const t = wordTimes([2, 2, 2, 2], runs); // four equal words: two before the pause, two after
  assert.ok(t[1].to <= runs[0][1] + 0.05 && t[2].from >= runs[1][0] - 0.05, JSON.stringify(t));
  assert.deepEqual(voicedRuns(new Float32Array(SR), SR), [], 'silence has no runs');
});

await test('wordConfs maps each final result\'s confidence onto the target words it covers', () => {
  const cmp = compare('Strč prst skrz krk', 'strč prst skrz krk');
  const parts = [{ text: 'strč prst', conf: 0.92 }, { text: ' skrz krk', conf: 0.55 }];
  assert.deepEqual(wordConfs(cmp.heard, parts), [0.92, 0.92, 0.55, 0.55]);
  // A missed word has no confidence; Safari's 0 counts as unknown.
  const miss = compare('Strč prst skrz krk', 'strč skrz krk');
  assert.deepEqual(wordConfs(miss.heard, [{ text: 'strč skrz krk', conf: 0 }]), [null, null, null, null]);
  assert.deepEqual(wordConfs(miss.heard, [{ text: 'strč skrz krk', conf: 0.8 }]), [0.8, null, 0.8, 0.8]);
  // A repeated word takes the next occurrence, not the first again.
  assert.deepEqual(wordConfs(['the', 'cat', 'the'], [{ text: 'the cat', conf: 0.9 }, { text: 'the', conf: 0.4 }]), [0.9, 0.9, 0.4]);
});

// ---------- speech analyzer ----------
const AN = await import('./analyzer.js');
const GM = await import('./game.js');

await test('fillers counts English hesitations and phrases, and like only between commas', () => {
  const f = AN.fillers('Um, so I was, like, going there, you know, and uh I mean I like it', 'en', 30);
  assert.equal(f.total, 5); // um, like, you know, uh, i mean; "I like it" is a verb
  assert.equal(f.perMin, 10);
  assert.equal(AN.fillers('I like cats and I like dogs', 'en', 60).total, 0);
  assert.equal(AN.fillers('Umm, ummm, hmm', 'en', 60).top[0][0], 'um');
  assert.deepEqual(AN.fillers('', 'en', 60), { total: 0, perMin: 0, top: [] });
});

await test('fillers counts Slovak ehm, akože, proste, and teda only between commas', () => {
  const f = AN.fillers('Ehm, bol som akože v meste, teda, proste tam. Hm, eee, teda áno.', 'sk', 60);
  assert.equal(f.total, 6); // ehm, akože, teda (commas), proste, hm, eee; the second teda is a real word
  assert.equal(AN.fillers('No, prídem zajtra, teda ak bude pekne.', 'sk', 60).total, 0);
});

await test('structure cues find an opening at the start and a close at the end', () => {
  const body = ' my point is about lakes and how quiet the water is in the evening'.repeat(3);
  const good = AN.cues(`Hello everyone, today I talk about lakes.${body} So thank you.`, 'en');
  assert.ok(good.open && good.close && good.words > 50);
  const c = AN.cues(`Lakes are nice.${body} Water.`, 'en');
  assert.equal(c.open, false);
  assert.equal(c.close, false);
  const sk = AN.cues('Dobrý deň, dnes vám poviem o horách. Hory sú vysoké, studené a krásne, chodím tam každé leto. Na záver ďakujem.', 'sk');
  assert.ok(sk.open && sk.close);
  // "so" in the middle of a talk is not a close
  assert.equal(AN.cues(`So lakes are nice.${body} Water again.`, 'en').close, false);
});

const fakeM = (o = {}) => ({ voiced: true, dur: 45, talk: 36, rate: 4.4, db: -25, drop: 2, pitchSt: 6,
  pauses: Array.from({ length: 12 }, (_, i) => ({ at: i * 3, len: 0.6 })),
  win: [{ rate: 4, db: -25, st: 6 }, { rate: 4.6, db: -26, st: 5 }, { rate: 4.2, db: -24, st: 7 }, { rate: 4.9, db: -25, st: 6 }], ...o });
// 107 syllables: 4.5 a second over 24 s of talking.
const TALK = 'Hello, today I want to tell you about my favourite place. It is a small lake high in the mountains, where I go every summer with my family and my closest friends. '
  + 'In the morning the water is completely still, and in the evening we sit by the fire and talk until it gets dark. The air smells of pine trees and the nights are cold, '
  + 'so we always bring warm jackets and a big pot of tea. So thank you for listening.';

await test('analyze scores a good minute high, with every area good', () => {
  const r = AN.analyze(fakeM({ talk: 24 }), TALK, 0.9, 'en');
  assert.ok(r.score >= 85, `score ${r.score}`);
  for (const [k, a] of Object.entries(r.areas)) assert.equal(a.ok, true, k);
  near(r.areas.pace.value, 4.5, 0.1, 'pace from the transcript');
  assert.ok(r.tips.length >= 2 && r.tips.length <= 3);
});

await test('analyze flags a flat, rushed, run-on take with fillers and gives matching tips', () => {
  const words = Array(60).fill('um basically we like do things and stuff you know').join(' ');
  const r = AN.analyze(fakeM({ pitchSt: 1.5, talk: 20, pauses: [{ at: 5, len: 3.5 }], win: fakeM().win.map((w) => ({ ...w, st: 1.5 })) }), words, null, 'en');
  assert.ok(r.score < 50, `score ${r.score}`);
  assert.equal(r.areas.confidence.ok, false);
  assert.equal(r.areas.pace.ok, false);
  assert.equal(r.areas.pauses.ok, false);
  assert.equal(r.areas.structure.ok, false);
  assert.equal(r.tips.length, 3);
  assert.ok(r.fillers.total >= 180);
});

await test('analyze without a transcript falls back to the sound, and a short take is capped', () => {
  const r = AN.analyze(fakeM(), null, null, 'en');
  assert.equal(r.fillers, null);
  assert.equal(r.areas.structure.ok, null);
  near(r.areas.pace.value, 4.4, 0.01, 'pace from level peaks');
  const short = AN.analyze(fakeM({ dur: 12, talk: 10 }), TALK.slice(0, 80), null, 'en');
  assert.ok(short.score <= 76, `short ${short.score}`);
  assert.ok(short.tips.some((t) => /30 seconds/.test(t.key)));
  assert.equal(AN.analyze({ voiced: false, dur: 3 }, '', null, 'sk').score, 0);
});

await test('measureFree cuts a long synthetic take into 10 s windows', () => {
  const x = speech({ sec: 32, rate: 4, f0: (t) => 180 + 40 * Math.sin(t * 2), gaps: [[8, 9], [16, 17], [24, 25]] });
  const m = AN.measureFree(x, SR);
  assert.ok(m.voiced);
  assert.equal(m.win.length, 3);
  assert.ok(m.pauses.length >= 3);
  assert.ok(m.pitchSt > 5, `pitch range ${m.pitchSt}`);
  const r = AN.analyze(m, null, null, 'en');
  assert.ok(r.score > 0 && r.score <= 100);
});

await test('analyzer takes are kept, merged as a union and cleaned', () => {
  const a = GM.fresh(), b = GM.fresh();
  GM.recordTalk(a, { at: '2026-12-23T10:00:00', lang: 'en', score: 70, pace: 0.8, conf: 0.6, pause: 0.9, struct: null, fill: 2 });
  GM.recordTalk(b, { at: '2026-12-23T11:00:00', lang: 'en', score: 78, pace: 1, conf: 0.7, pause: 0.8, struct: 0.5, fill: 0 });
  assert.deepEqual(a.talks[0], { at: '2026-12-23T10:00:00', lang: 'en', score: 70, pace: 80, conf: 60, pause: 90, struct: null, fill: 2 });
  const m = GM.mergeStats(a, b);
  assert.deepEqual(m.talks.map((x) => x.score), [70, 78]);
  assert.deepEqual(GM.mergeStats(m, b).talks, m.talks, 'merging twice adds nothing');
  assert.equal(GM.lastTalk(m, 'en').score, 78);
  assert.equal(GM.lastTalk(m, 'sk'), null);
  assert.deepEqual(GM.cleanStats(JSON.parse(JSON.stringify(m))).talks, m.talks);
  assert.deepEqual(GM.cleanStats({}).talks, [], 'older saves get an empty list');
  assert.throws(() => GM.cleanStats({ talks: [{ at: 'x', lang: 'en', score: 1 }] }));
  assert.throws(() => GM.cleanStats({ talks: [{ at: '2026-12-23T10:00', lang: 'en', score: 101 }] }));
  for (let i = 0; i < GM.TALKS_MAX + 5; i++) GM.recordTalk(a, { at: `2026-12-24T10:${String(i).padStart(2, '0')}:00`, lang: 'sk', score: 50 });
  assert.equal(a.talks.length, GM.TALKS_MAX);
});

await test('the Delivery unit ends with the speech analyzer in both courses', () => {
  for (const lang of ['sk', 'en']) {
    const u = COURSES[lang].units.at(-1), l = u.lessons.at(-1);
    assert.equal(l.kind, 'free');
    assert.ok(l.items.length >= 10, 'ten or more prompts');
  }
});

await test('every analyzer text has a Slovak translation', () => {
  const src = readFileSync(new URL('analyzer.js', import.meta.url), 'utf8').replace(/^\s*\/\/.*$/gm, '');
  const keys = [...src.matchAll(/'([A-Z][^'\n]*\s[^'\n]*)'|"([A-Z][^"\n]*\s[^"\n]*)"/g)].map((m) => m[1] ?? m[2]);
  assert.ok(keys.length > 30);
  assert.deepEqual(keys.filter((k) => !(k in SK)), []);
});

// ---------- warm-up checks ----------
{
  const { CHECKS, warmDetector } = await import('./warmcheck.js');
  // Own noise: the shared rnd() above loses precision in doubles and repeats, which reads as pitch.
  let ws = 7;
  const wn = () => ((ws = (Math.imul(ws, 1664525) + 1013904223) >>> 0) / 2 ** 32) * 2 - 1;
  const gen = (sec, f, room = 0.0005) => Float32Array.from({ length: Math.round(sec * SR) }, (_, i) => f(i / SR) + room * wn());
  const tone = (f0, w) => (t) => { let s = 0; for (let k = 1; k * f0 < 8000; k++) s += w(k * f0, k) * Math.sin(2 * Math.PI * k * f0 * t); return s; };
  const bump = (f, c, bw) => Math.exp(-(((f - c) / bw) ** 2));
  const flutter = (t) => (0.5 - 0.5 * Math.cos(2 * Math.PI * 25 * t)) ** 1.5; // deep 25 Hz lip flap
  const SIG = {
    trill: (room) => gen(7, (t) => 0.1 * tone(120, (f, k) => 1 / k)(t) * flutter(t), room),
    hum: (room) => gen(7, tone(150, (f, k) => 0.1 / k ** 2), room),
    hiss: () => gen(7, () => 0.1 * wn()),
    aaa: () => gen(7, tone(130, (f) => 0.05 * (0.15 + bump(f, 800, 150) + 0.7 * bump(f, 1200, 150)))),
    iu: () => gen(7, (t) => (t % 1 < 0.5 ? tone(150, (f) => 0.1 * (bump(f, 300, 150) + 0.3 * bump(f, 2500, 300))) : tone(150, (f) => 0.1 * (bump(f, 300, 150) + 0.5 * bump(f, 700, 150))))(t)),
    bursts: () => gen(7, (t) => (t % 0.3 < 0.04 ? 0.2 * wn() : 0)),
    silence: () => gen(7, () => 0),
  };
  // Odd chunk sizes, so state must carry across feed() calls.
  const run = (kind, x) => {
    const d = warmDetector(kind, SR), sizes = [1000, 2048, 333, 4096];
    for (let o = 0, j = 0; o < x.length; o += sizes[j++ % 4]) d.feed(x.subarray(o, o + sizes[j % 4]));
    return d.progress();
  };

  await test('warm-up checks cover the four kinds and refuse others', () => {
    assert.deepEqual(CHECKS, ['trill', 'bursts', 'hum', 'vowels']);
    assert.throws(() => warmDetector('yodel', SR));
    assert.deepEqual(warmDetector('hum', SR).progress(), { got: 0, need: 6, done: false, live: false });
  });

  await test('trill: a voiced or breathy 25 Hz flutter counts, steady sounds and speech do not', () => {
    const p = run('trill', SIG.trill());
    assert.ok(p.done && p.live && p.got > 6, `voiced trill ${p.got}`);
    assert.ok(run('trill', gen(7, (t) => 0.2 * wn() * flutter(t))).done, 'unvoiced trill');
    assert.ok(run('trill', SIG.trill(0.01)).done, 'trill over room noise');
    for (const k of ['hum', 'hiss', 'aaa', 'silence']) assert.equal(run('trill', SIG[k]()).got, 0, k);
    assert.ok(run('trill', speech({ sec: 7 })).got < 0.5, 'syllables at 4 Hz are not a trill');
  });

  await test('bursts: separated pops count once each, steady sound once at most', () => {
    const p = run('bursts', SIG.bursts());
    assert.ok(p.got >= 23 && p.got <= 24, `one per burst, ${p.got} of 24`); // the first is already on when the mic opens
    assert.ok(p.done && p.live && p.need === 8);
    for (const k of ['hum', 'hiss', 'aaa']) assert.ok(run('bursts', SIG[k]()).got <= 1, k);
    assert.equal(run('bursts', SIG.silence()).got, 0);
  });

  await test('hum: a soft pitched "mmm" counts, hiss and open "aaa" do not', () => {
    const p = run('hum', SIG.hum());
    assert.ok(p.done && p.live && p.got > 6.5, `hum ${p.got}`);
    assert.ok(run('hum', SIG.hum(0.01)).done, 'hum over room noise');
    for (const k of ['hiss', 'aaa', 'bursts', 'silence']) assert.equal(run('hum', SIG[k]()).got, 0, k);
  });

  await test('vowels: i–u every half second counts switches, a steady hum does not', () => {
    const p = run('vowels', SIG.iu());
    assert.equal(p.got, 13); // 14 halves in 7 s, one switch between each pair
    assert.ok(p.done && p.live);
    for (const k of ['hum', 'hiss', 'trill', 'silence']) assert.ok(run('vowels', SIG[k]()).got <= 1, k);
    // A switch needs each vowel held 150 ms: a 50 ms flicker is not one.
    const flicker = gen(2, (t) => (t % 0.1 < 0.05 ? tone(150, (f) => 0.1 * (bump(f, 300, 150) + 0.3 * bump(f, 2500, 300))) : tone(150, (f) => 0.1 * bump(f, 300, 150)))(t));
    assert.equal(run('vowels', flicker).got, 0);
  });
}

// ---------- saved data versions ----------
{
  const { migrate, openSave, restoreBackup, upgrade, CURRENT, NewerData, day: dayOf } = await import('./game.js');
  // An early save, before skills, talks and the trend counters, with no version.
  const early = { xp: 320, days: { '2026-11-02': { sec: 300, xp: 120, n: 9, sum: 6.3, an: 8, acc: 7.1, words: 40 } }, lessons: { 'sk:1.1': { stars: 2, best: 0.8, plays: 3 } }, badges: { lessons: '2026-11-02' }, words: 40, clean: 2, fast: 0, sessions: 3 };
  // Today's shape, as app.js saves it (no `v`): every field it writes, device settings included.
  const todays = {
    stats: {
      xp: 1840, words: 912, clean: 41, fast: 6, sessions: 22,
      days: { '2026-12-22': { sec: 1200.4, xp: 210, n: 30, sum: 22.5, an: 28, acc: 25.2, rn: 26, rate: 120.4, dn: 5, drop: 21.5, tn: 4, tempo: 4.2, sn: 3, sib: 2, clean: 4, words: 140, lessons: 2, chest: true } },
      lessons: { 'sk:1.1': { stars: 3, best: 0.97, plays: 6 }, 'tw:en:3': { stars: 2, best: 0.8, rate: 4.1, good: 3 } },
      skills: { 'sk:4.1': { '2026-12-20': { n: 4, sum: 3.1 }, '2026-12-22': { n: 2, sum: 1.7 } } },
      badges: { 'streak:1': '2026-12-07', 'words:2': '2026-12-22' },
      talks: [{ at: '2026-12-22T10:15:02', lang: 'sk', score: 74, pace: 80, conf: 66, pause: null, struct: 70, fill: 3 }],
    },
    settings: { diff: 'hard', micMode: 'raw', asr: true, asrSeen: true },
  };

  await test('migrations: an early save gains every field and keeps its own', () => {
    const m = migrate({ stats: early, settings: { diff: 'easy' } });
    assert.equal(m.stats.v, CURRENT);
    assert.deepEqual(m.stats, { ...early, skills: {}, talks: [], v: CURRENT });
    assert.deepEqual(m.settings, { diff: 'easy' });
  });

  await test('migrations: today\'s save comes through whole, and migrating twice changes nothing', () => {
    const now = migrate(structuredClone(todays));
    assert.deepEqual(now.stats, { ...todays.stats, v: CURRENT });
    assert.deepEqual(now.settings, todays.settings);
    assert.deepEqual(migrate(structuredClone(now)), now);
    assert.deepEqual(upgrade(structuredClone(now)), now);
    const first = openSave({ stats: null, settings: null });
    assert.deepEqual([first.settings, first.stats.v, first.newer], [{}, CURRENT, false]);
  });

  await test('migrations: a corrupted save loads and keeps every good record', () => {
    const s = openSave({ stats: { xp: 500, days: 'x', talks: [todays.stats.talks[0], { at: 'later', lang: 'sk', score: 1 }], skills: { 'sk:4.1': { '2026-12-20': { n: 0, sum: 5 }, '2026-12-21': { n: 2, sum: 1 } } }, words: -3, future: [1] }, settings: { diff: 'nope', asr: 'yes', micMode: 'voice' } });
    assert.equal(s.stats.xp, 500);
    assert.deepEqual(s.stats.days, {});
    assert.deepEqual(s.stats.talks, todays.stats.talks);
    assert.deepEqual(s.stats.skills, { 'sk:4.1': { '2026-12-21': { n: 2, sum: 1 } } });
    assert.equal(s.stats.words, 0);
    assert.deepEqual(s.stats.future, [1], 'a newer feature\'s field is kept');
    assert.deepEqual(s.settings, { micMode: 'voice' });
    dayOf(s.stats).sec += 1; // what the app does while practising; a string here used to crash startup
    // A bad field costs that field, not the day around it.
    assert.deepEqual(migrate({ stats: { days: { '2026-12-01': { xp: 50, sec: 'x' } } } }).stats.days, { '2026-12-01': { xp: 50 } });
  });

  await test('migrations: restoring a corrupted backup keeps settings and good progress', () => {
    const local = structuredClone(todays.settings);
    const r = restoreBackup(local, { app: 'hovor', v: 1, stats: { xp: 300, days: 'x', lessons: { 'sk:1.1': { stars: 3, best: 1, plays: 2 } } }, settings: null });
    assert.equal(r.stats.xp, 300);
    assert.deepEqual(r.stats.days, {});
    assert.deepEqual(r.stats.lessons['sk:1.1'], { stars: 3, best: 1, plays: 2 });
    assert.deepEqual(r.settings, local);
    const r2 = restoreBackup(local, { app: 'hovor', v: 1, stats: early, settings: { diff: 'easy', micMode: 'voice', asr: false } });
    assert.deepEqual(r2.settings, { diff: 'easy', micMode: 'raw', asr: true, asrSeen: true });
    assert.throws(() => restoreBackup(local, { app: 'hovor', v: 1, stats: null, settings: {} }));
  });

  await test('migrations: data from a newer app is refused and never downgraded', async () => {
    const future = { stats: { ...todays.stats, v: CURRENT + 1, newThing: 1 }, settings: todays.settings };
    assert.throws(() => migrate(future), NewerData);
    assert.throws(() => restoreBackup({}, future), NewerData);
    await assert.rejects(decodeSync(await encodeSync(future.stats, future.settings)), NewerData);
    const opened = openSave(structuredClone(future));
    assert.equal(opened.newer, true);
    assert.equal(opened.stats.xp, todays.stats.xp);
    const now = migrate(structuredClone(todays));
    assert.equal((await decodeSync(await encodeSync(now.stats, now.settings))).stats.xp, now.stats.xp);
  });
}

console.log(`${passed} tests passed${process.exitCode ? ', some FAILED' : ''}`);
