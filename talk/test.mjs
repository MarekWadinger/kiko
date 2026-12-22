// node test.mjs — speech measures on synthetic signals, the text tools, the course, game rules,
// sync and the Slovak translations.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { envelope, segment, pauses, syllablePeaks, endingDrop, pitchTrack, pitchRange, sibilance, measure, words, plain, syllables, compare, scoreTake, stars } from './speech.js';
import { COURSES, lessonsOf, lessonById, unlocked, nextLesson, dailyPlan, TWISTERS, PAIRS, READINGS, twLevel, twKey, TW_LEVELS } from './course.js';
import { levelXP as levelXPfor, fresh, addXP, recordTake, levelOf, streak, newBadges, dailyQuests, mergeStats, cleanStats, cleanSettings, encodeSync, decodeSync, mergeSummary, iso } from './game.js';
import { SK, skForm } from './i18n.js';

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

await test('sibilance: noise bursts are hissy, a buzz is not', () => {
  const buzz = speech({ sec: 2, rate: 4 });
  const hiss = concat(speech({ sec: 1, rate: 4, pad: 0.3 }), noiseBurst(0.3), speech({ sec: 1, rate: 4, pad: 0.3 }));
  const b = sibilance(buzz, SR), s = sibilance(hiss, SR);
  assert.ok(b < 0.05, `buzz ${b}`);
  assert.ok(s > 0.5, `hiss ${s}`);
  assert.equal(sibilance(buzz, 8000), null);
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

await test('weak sibilants are flagged when the lesson asks for them', () => {
  const r = scoreTake({ text: 'Sestra suší šaty.', goal: { focus: ['sib'] }, m: { ...goodTake, syl: 6, sib: 0.05 } });
  assert.match(r.tip.key, /s and sh/);
});

await test('stars thresholds', () => {
  assert.deepEqual([0.5, 0.55, 0.75, 0.9].map(stars), [0, 1, 2, 3]);
});

await test('a synthetic take runs end to end through measure and score', () => {
  const text = 'Kŕdeľ ďatľov učí koňa ďobať.'; // 10 syllables
  const m = measure(speech({ sec: 2.5, rate: 4 }), SR);
  near(m.syl, 10, 1, 'syllables');
  const r = scoreTake({ text, goal: { rate: 4, mode: 'min' }, m });
  assert.ok(r.score > 0.8, `score ${r.score}`);
});

// ---------- course ----------
await test('both courses share one structure', () => {
  const shape = (c) => c.units.map((u) => u.lessons.map((l) => (l.kind === 'pairs' ? 'say' : l.kind)).join(','));
  assert.deepEqual(shape(COURSES.sk), shape(COURSES.en));
  assert.ok(COURSES.sk.units.length >= 7 && COURSES.sk.units.length <= 8);
  for (const c of Object.values(COURSES)) for (const u of c.units) assert.ok(u.lessons.length >= 3 && u.lessons.length <= 5, u.title);
});

await test('lesson ids are unique, prefixed and resolvable', () => {
  for (const lang of ['sk', 'en']) {
    const ids = lessonsOf(lang).map((l) => l.id);
    assert.equal(new Set(ids).size, ids.length);
    for (const id of ids) { assert.ok(id.startsWith(`${lang}:`)); assert.equal(lessonById(id).id, id); }
  }
});

await test('every lesson has content that fits 1 to 3 minutes', () => {
  for (const l of [...lessonsOf('sk'), ...lessonsOf('en')]) {
    assert.ok(l.items.length >= 2, l.id);
    if (l.kind === 'warm') { const sec = l.items.reduce((s, x) => s + x.sec, 0); assert.ok(sec >= 50 && sec <= 180, `${l.id} ${sec}s`); }
    else for (const it of l.items) assert.ok(syllables(it.text, l.id.slice(0, 2)) > 0, `${l.id}: ${it.text}`);
  }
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

// ---------- translations ----------
await test('every English key used in the app has a Slovak translation', () => {
  const read = (f) => readFileSync(new URL(f, import.meta.url), 'utf8');
  const keys = new Set(), LIT = /'((?:[^'\\]|\\.)*)'|"((?:[^"\\]|\\.)*)"/g;
  const unq = (m) => (m[1] ?? m[2]).replace(/\\(.)/g, '$1');
  // Every string literal inside t(…) and tn(…) in app.js, ternaries included.
  const app = read('app.js');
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

console.log(`${passed} tests passed${process.exitCode ? ', some FAILED' : ''}`);
