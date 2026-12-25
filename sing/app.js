import { midiName, pitchAdvice } from './pitch.js';
import '../bird/mascot.js';
import { eng, clock, startAudio, revive, setMicMode, setAutoGain, micReady, micSettings, tone, phrase, song, preloadBand, sleep, cancel, token, guard, watch, Cancelled, now, isBlack, verdict, BIAS_OK, record as recordTake, playTakes, glide } from './engine.js';
import { worstSpots, spotWord, tunerGap, sirenPath, sighPath } from './review.js';
import { echo } from './songlearn.js';
import { UNITS, LESSONS, VOICES, scaleRounds, VOICE_TYPES, SONGS, TYPICAL, voiceType, closestSingers, containingSingers, songFit, voiceOf, KARAOKE, songKey, analyzeHold, XMAS, songLevel, suggestSongs, MOODS, songMoods, fitsVoice, tierId, tierOpen, nextTier, songPlan, lessonById, unitOf, rounds, stars, unlocked, nextLesson, dailyPlan, quizQuestion, center } from './course.js';
import { day, addXP, recordNote, levelOf, streak, bestStreak, GOAL, BADGES, newBadges, badgeTier, iso, TIERS, tierOf, DIFFICULTY, scaleTol, levelXP, dailyQuests, questsDone, CHEST_XP, freezes, useFreezes, earnFreeze, lessonXP, beatTiming, mergeStats, mergeSettings, cleanSettings, mergeSummary, encodeSync, decodeSync, CURRENT, versionOf, NewerData, migrate, openSave, restoreBackup } from './game.js';
import { harmonize, chart } from './harmony.js';
import { styleFor } from './band.js';
import { lang, setLang, t, tn, num, pct, date, translatePage } from './i18n.js';

translatePage();
document.title = t('Kiko Sing');

const $ = (s) => document.querySelector(s);
const h = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };
const load = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };
const mean = (a) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : null);
const lessonTitle = (l) => `${l.id} ${t(l.title)}`;

const saved = { stats: load('stats', null), settings: load('settings', null) };
// The save as it was before its first migration (even unreadable), kept once so a bad migration
// can be undone by hand.
const copyKey = `stats.backup.v${versionOf(saved.stats)}`;
try {
  if (localStorage.getItem('stats') !== null && versionOf(saved.stats) < CURRENT && localStorage.getItem(copyKey) === null)
    localStorage.setItem(copyKey, JSON.stringify({ stats: localStorage.getItem('stats'), settings: localStorage.getItem('settings') }));
} catch { /* storage full: migrate without the copy */ }
const { stats, settings, newer: readOnly } = openSave(saved);
const frozeNow = useFreezes(stats); // days missed since the last visit that a streak freeze covered
// A save from a newer app is never written over: the user updates the app and finds it intact.
const persist = () => { if (readOnly) return; localStorage.setItem('stats', JSON.stringify(stats)); localStorage.setItem('settings', JSON.stringify(settings)); };
const newerMsg = () => t('This progress was saved by a newer version of Sing. Reload the page to update the app, then try again. Nothing was changed.');
if (readOnly) {
  const warn = h('p', { className: 'lede' }, t('Your progress was saved by a newer version of Sing. Reload the page to update the app. Until then, nothing here is saved.'));
  warn.setAttribute('role', 'alert');
  document.querySelector('#startBtn').before(warn);
}
setInterval(persist, 5000);
document.addEventListener('visibilitychange', () => {
  if (document.hidden) persist();
  else if (eng.ctx) { revive(); wakeLock(); }
});
document.addEventListener('pointerdown', revive);
const wakeLock = () => navigator.wakeLock?.request('screen').catch(() => {});

eng.onFrame.add((t, dt) => { if (eng.current !== null && !eng.listening) day(stats).sec += dt; });

// ---------- feedback ----------
let combo = 0;
// Per-day counters behind the daily quests.
const tally = (k, n = 1) => { const d = day(stats); d[k] = (d[k] ?? 0) + n; };
function bump(good) {
  combo = good ? combo + 1 : 0;
  stats.bestCombo = Math.max(stats.bestCombo, combo);
  const d = day(stats);
  d.combo = Math.max(d.combo ?? 0, combo);
  $('#combo').textContent = combo >= 3 ? t('Combo ×{n}', { n: combo }) : '';
}
eng.onNote = (s) => { bump(s.score >= 0.7); if (verdict(s.score, s.res?.bias) === 'Perfect') tally('perfect'); };

// A short rising arpeggio for wins; played only on result screens so the mic never scores it.
const fanfare = (notes = [72, 76, 79, 84]) => notes.forEach((m, i) => tone(m, now() + 0.05 + i * 0.11, 0.22, 0.22));

// One toast at a time, announced to screen readers; later ones wait their turn.
let toastQ = Promise.resolve(), toastGen = 0;
function toast(text) {
  const gen = toastGen;
  toastQ = toastQ.then(() => new Promise((done) => {
    if (gen !== toastGen) { done(); return; }
    const el = h('div', { className: 'toast' }, text);
    $('#toasts').append(el);
    setTimeout(() => { el.remove(); done(); }, 2200);
  }));
}
// A toast belongs to the screen that raised it: drop shown and queued ones when the screen changes.
const clearToasts = () => { toastGen++; $('#toasts').replaceChildren(); };
function confetti() {
  for (let i = 0; i < 40; i++) {
    const c = h('i', { className: 'cf' });
    c.style.cssText = `left:${Math.random() * 100}vw;background:hsl(${Math.floor(Math.random() * 360)} 90% 60%);animation-delay:${Math.random() * 0.4}s`;
    document.body.append(c);
    setTimeout(() => c.remove(), 3000);
  }
}
const badgeName = (b, tier) => `${t(b.name)} · ${t(TIERS[tier - 1].name)}`;
// Result screens list the new badges themselves (badgeList); pass toastThem where nothing else shows them.
function checkBadges(toastThem = false) {
  const won = newBadges(stats, {
    streak: streak(stats), span: settings.high - settings.low, level: levelOf(stats.xp).level,
  });
  if (toastThem) won.forEach((b) => toast(t('{icon} Badge: {name}', { icon: TIERS[b.tier - 1].icon, name: badgeName(b, b.tier) })));
  return won;
}
// New badges on a result screen: one row of chips under a small heading, not a line each.
const badgeList = (won) => (won.length ? [h('div', { className: 'newbadges' }, h('small', {}, tn(won.length, 'New badge', 'New badges')),
  ...won.map((b) => h('span', {}, `${TIERS[b.tier - 1].icon} ${badgeName(b, b.tier)}`)))] : []);
const diff = () => DIFFICULTY[settings.diff] ? settings.diff : 'normal';
const tolFor = (cents) => scaleTol(cents, diff());
// Returns the XP actually given: stricter difficulties pay more.
function gain(n) {
  n = Math.round(n * DIFFICULTY[diff()].xp);
  const before = levelOf(stats.xp).level, was = day(stats).xp ?? 0;
  addXP(stats, n);
  // The goal reached just now: celebrate once the activity ends, so nothing covers a running exercise.
  if (was < GOAL && was + n >= GOAL) { party = { freeze: earnFreeze(stats) }; if ($('#act').hidden) setTimeout(celebrate); }
  const after = levelOf(stats.xp);
  if (after.level > before) {
    const tier = tierOf(after.level);
    toast(tier.from === after.level ? t('{icon} New tier: {name}!', { icon: tier.icon, name: t(tier.name) }) : t('🎉 Level {level}: {title}', { level: after.level, title: t(after.title) }));
    confetti();
  }
  return n;
}

let party = null;
function celebrate() {
  if (!party) return;
  const next = nextLesson(stats.lessons, (l) => l.kind !== 'quiz'), st = streak(stats);
  $('#partyTitle').textContent = t('Day {n}!', { n: st });
  $('#partyText').textContent = [t('Daily goal reached. Your streak is safe!'), party.freeze ? t('🧊 You earned a streak freeze.') : ''].filter(Boolean).join('\n');
  $('#partyNext').textContent = t('Tomorrow: {title}', { title: lessonTitle(next) });
  party = null;
  $('#party').hidden = false;
  $('#partyBtn').focus();
  $('#partyKiko').play('cheer');
  confetti();
  fanfare([72, 76, 79, 84, 88]);
}
$('#partyBtn').onclick = () => { $('#party').hidden = true; render(); };

// ---------- activity screen ----------
// Kiko wears a Santa hat from December to Epiphany.
const FESTIVE = (() => { const d = new Date(); return d.getMonth() === 11 || (d.getMonth() === 0 && d.getDate() <= 6); })();
document.querySelectorAll('kiko-bird').forEach((b) => b.toggleAttribute('festive', FESTIVE));
const pip = (size, mood = 'idle') => {
  const b = h('kiko-bird', {});
  b.setAttribute('size', size);
  b.setAttribute('mood', mood);
  b.toggleAttribute('festive', FESTIVE);
  return b;
};
// The beak follows your voice while Kiko sings along with you.
eng.onFrame.add(() => {
  const b = $('#actKiko');
  if (b.getAttribute('mood') === 'sing') b.level = eng.current === null ? 0 : Math.min(1, eng.rms * 12);
});
// A step waiting for the mic to warm up says so on the activity screen; with the stage shown, its mic line already does.
let warmShown = false;
eng.onFrame.add(() => {
  const on = eng.micWait > 0 && !$('#act').hidden && $('#stage').parentNode !== $('#actStage');
  if (on !== warmShown) $('#actTimer').textContent = (warmShown = on) ? t('Microphone warming up…') : '';
});
function pipSays(b, mood, text) {
  b.setAttribute('mood', mood);
  if (text) b.say(text, 3200);
}
function act({ title, step = '', text = '', stage = false, lyrics = false, words = false, progress = null }) {
  stopPlay();
  $('#act').classList.toggle('lyrics', lyrics); // a smaller graph leaves room for large lyrics
  $('#act').classList.toggle('words', words); // words ride large on their bars, so the graph gets the room
  eng.words = words;
  $('#actKiko').setAttribute('mood', stage ? 'sing' : 'idle');
  $('#actTitle').textContent = title;
  $('#actStep').textContent = step;
  $('#actText').textContent = text;
  $('#actBar').style.width = progress === null ? '0' : `${progress * 100}%`;
  for (const id of ['#actBig', '#actHow', '#actTimer', '#actQuiz', '#actResult', '#actBtns']) $(id).replaceChildren();
  $('#actHow').hidden = true;
  if (stage) { if ($('#stage').parentNode !== $('#actStage')) $('#actStage').append($('#stage')); }
  else $('#practiceStage').append($('#stage'));
}
// Shows buttons and resolves with the index of the one tapped.
// A label too long for its share of the row puts the main button on a row of its own (the .stack rule).
const buttons = (...labels) => new Promise((r) => {
  const box = $('#actBtns');
  box.classList.remove('stack');
  box.replaceChildren(...labels.map((l, i) => h('button', { className: i ? '' : 'go', onclick: () => r(i) }, l)));
  if ([...box.children].some((b) => b.scrollWidth > b.clientWidth)) box.classList.add('stack');
});
// How a lesson runs and is scored, in a card under its one-line goal.
function showHow(...lines) {
  lines = lines.filter(Boolean);
  if (!lines.length) return;
  $('#actHow').replaceChildren(h('b', {}, t('How it works')), ...lines.map((l) => h('p', {}, l)));
  $('#actHow').hidden = false;
}
const lessonHow = (lesson) => showHow(lesson.kind === 'quiz' ? '' : t('Grey bars play first; blue bars are your turn.'),
  lesson.tol ? t('In tune means within {n} cents ({diff}).', { n: tolFor(lesson.tol), diff: t(DIFFICULTY[diff()].name) }) : '');

function countdown(sec, label) {
  let over = false;
  const tick = (async () => {
    for (let s = sec; s > 0 && !over; s--) { $('#actTimer').textContent = `${s}s`; await sleep(1); }
  })();
  return Promise.race([buttons(label), tick]).then(() => { over = true; $('#actTimer').textContent = ''; });
}

// The activity screen is a modal dialog: the app behind it is out of reach, and focus returns where it was.
const behindAct = () => [...document.body.children].filter((el) => !['act', 'toasts', 'party'].includes(el.id) && el.tagName !== 'SCRIPT');
let focusBack = null;
function openAct() {
  clearToasts();
  if (!$('#act').hidden) return;
  focusBack = document.activeElement;
  $('#act').hidden = false;
  behindAct().forEach((el) => (el.inert = true));
  $('#actClose').focus();
}
async function run(flow) {
  cancel();
  const tok = token();
  tape = [];
  combo = 0;
  $('#combo').textContent = '';
  openAct();
  wakeLock();
  try {
    await flow((p) => guard(tok, p));
  } catch (e) {
    if (!(e instanceof Cancelled)) throw e;
  }
  if (tok === token()) closeAct();
}
function closeAct() {
  cancel();
  clearToasts();
  const was = !$('#act').hidden;
  $('#act').hidden = true;
  behindAct().forEach((el) => (el.inert = false));
  if (was && focusBack?.isConnected) focusBack.focus();
  $('#practiceStage').append($('#stage'));
  eng.tol = tolFor(25);
  eng.view = { lo: settings.low - 3, hi: settings.high + 3 };
  persist();
  render();
  celebrate();
}
$('#actClose').onclick = closeAct;
document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !$('#act').hidden && $('#party').hidden) closeAct(); });

// ---------- lessons ----------
function finish(lesson, score, cents) {
  const prev = stats.lessons[lesson.id] ?? { best: 0, stars: 0, plays: 0 }, st = stars(score);
  const xp = lessonXP(prev, score, st), replay = prev.plays > 0 && score <= prev.best && st <= prev.stars;
  stats.lessons[lesson.id] = { best: Math.max(prev.best, score), stars: Math.max(prev.stars, st), plays: prev.plays + 1 };
  const got = gain(xp);
  if (!/^(song|ex):/.test(lesson.id)) tally('lessons');
  persist();
  return { lesson, score, cents, stars: st, xp: got, replay, newBest: prev.plays > 0 && score > prev.best, badges: checkBadges() };
}

// Seconds of average lateness worth mentioning: an on-time singer reads about 0.1 s, from the pitch reading's own lag.
const LATE_SAY = 0.2;

// Sentences on how the notes went wrong: flat or sharp, on which notes, and coming in late.
// Falls back to the average miss when the notes lean neither way.
function advice(notes, cents) {
  const a = notes?.length ? pitchAdvice(notes) : { bias: null }, n = Math.round(Math.abs(a.bias ?? 0));
  return [
    a.bias === null ? (cents !== null ? t('On average {n}¢ off pitch.', { n: Math.round(cents) }) : '') : t(a.bias < 0 ? 'Mostly {n}¢ flat: lift the pitch a little.' : 'Mostly {n}¢ sharp: let the pitch relax down a little.', { n }),
    a.where ? t(a.where === 'high' ? 'It shows most on the high notes.' : 'It shows most on the low notes.') : '',
    a.late > LATE_SAY ? t('You came in about {s} s late: start right on the bar.', { s: num(a.late, 1) }) : '',
  ];
}

// ---------- hear yourself, and the worst spots ----------
// This flow's recorded passages, [{ take, notes }], for ▶ Reference / ▶ You / ▶ Both on the next result.
let tape = [], playing = null;
const stopPlay = () => { playing?.stop(); playing = null; };
// Records the voice while p (a phrase(), song() or echo() promise) runs, then keeps the sung span.
async function taped(p) {
  const rec = eng.mic ? recordTake() : null, res = await p;
  const notes = eng.targets().filter((s) => !s.listen).map(({ midi, t0, t1 }) => ({ midi, t0, t1 }));
  const take = notes.length ? rec?.stop(notes[0].t0 - 0.3, notes.at(-1).t1 + 0.5) : rec?.stop(0, 0);
  if (take) tape = [...tape, { take, notes }].slice(-12); // a long weak-note drill keeps its last 12 rounds
  return res;
}
// The playback buttons for the passages recorded since the last result, or nothing.
function playRow() {
  const segs = tape;
  tape = [];
  if (!segs.length) return '';
  const play = (what) => () => { stopPlay(); playing = playTakes(segs, what); };
  return h('div', { className: 'playrow' }, h('small', {}, t('Listen back')),
    h('div', { className: 'row' }, h('button', { onclick: play('ref') }, t('▶ Reference')), h('button', { onclick: play('you') }, t('▶ You')),
      h('button', { onclick: play('both') }, t('▶ Both'))));
}

// groups: one per lyric line or drill round, { kind: 'line' | 'round', n: its number, notes: [{ m, b, d, w }]
// with b in beats from the group's start, beat, res: each note's result }. Returns the worst 1-3 as spots
// a result screen lists, each with a sentence and what "Practise this line" needs to replay it.
function spots(groups) {
  return worstSpots(groups).map((s) => {
    const gr = groups[s.i], { m, w, line } = gr.notes[s.k], word = spotWord(w), n = line === undefined ? gr.n : line + 1;
    const what = s.dir === 'quiet' ? t('not heard: sing out')
      : s.dir === 'flat' ? t('{n}¢ flat: aim higher', { n: s.n }) : s.dir === 'sharp' ? t('{n}¢ sharp: aim lower', { n: s.n })
      : s.dir === 'late' ? t('{s} s late: come in right on the bar', { s: num(s.sec, 1) }) : t('{n}¢ off on average: hold it steadier', { n: s.n });
    const text = gr.kind === 'round' ? t('Round {n}, {note}: {what}', { n, note: midiName(m), what })
      : word ? t('Line {n}, "{word}": {what}', { n, word, what }) : t('Line {n}, {note}: {what}', { n, note: midiName(m), what });
    return { text, kind: gr.kind, n, notes: gr.notes, beat: gr.beat, words: gr.notes.some((x) => x.w), tol: eng.tol, view: { ...eng.view } };
  });
}
function spotList(list) {
  if (!list?.length) return '';
  return h('div', { className: 'spots' }, h('small', {}, t('Work on these')), ...list.map((sp) => h('div', { className: 'spot' },
    h('span', {}, sp.text), h('button', { onclick: () => run((g) => practiseSpot(g, sp)) }, t(sp.kind === 'round' ? 'Practise this round' : 'Practise this line')))));
}
// A weak line as its own exercise: it plays, you sing it back, until Done.
async function practiseSpot(g, sp) {
  const title = t(sp.kind === 'round' ? 'Practise round {n}' : 'Practise line {n}', { n: sp.n });
  for (;;) {
    eng.tol = sp.tol;
    eng.view = { ...sp.view };
    act({ title, stage: true, words: sp.words, text: t('Listen…') });
    let shown = '';
    const stop = watch(() => {
      const cur = eng.targets().find((s) => s.k !== undefined && clock() < s.t1);
      if (!cur || String(cur.listen) === shown) return;
      shown = String(cur.listen);
      $('#actText').textContent = cur.listen ? t('Listen…') : t(sp.words ? 'Your turn: sing the words.' : 'Your turn: sing it back.');
    });
    let r;
    try { r = await g(taped(echo(sp.notes, sp.beat))); } finally { stop(); }
    r.forEach((x, k) => recordNote(stats, sp.notes[k].m, x.score, x.cents));
    const d = sp.notes.map((n) => n.d ?? 1), score = r.reduce((a, x, k) => a + x.score * d[k], 0) / d.reduce((a, x) => a + x, 0);
    const left = spots([{ kind: sp.kind, n: sp.n, notes: sp.notes, beat: sp.beat, res: r }]);
    act({ title, progress: 1 });
    $('#actResult').append(h('div', { className: 'huge' }, pct(score)),
      h('p', {}, left.length ? left[0].text : t('Clean: nothing left to fix here.')), playRow());
    pipSays($('#actKiko'), score >= 0.7 ? 'happy' : 'idle', score >= 0.7 ? t('Nice singing!') : '');
    if (await g(buttons(t('Again'), t('Done')))) return;
  }
}

function showResult(res) {
  act({ title: lessonTitle(res.lesson), progress: 1 });
  $('#actResult').append(
    h('div', { className: 'stars' }, ...[1, 2, 3].map((i) => h('span', { className: i <= res.stars ? 'on' : '', style: `animation-delay:${i * 0.25}s` }, '★'))),
    h('div', { className: 'huge' }, pct(res.score)),
    h('p', {}, [...advice(res.notes, res.cents), res.stars ? '' : t('60% earns a star. Try again!')].filter(Boolean).join(' ')),
    h('p', { className: 'xp' }, `+${res.xp} XP${res.newBest ? ` · ${t('new best!')}` : res.replay ? ` · ${t('Beat your best for full XP.')}` : ''}`),
    ...badgeList(res.badges),
    spotList(res.spots), playRow(),
  );
  // A take that leans steadily sharp or flat isn't perfect, however many notes landed in the full-credit band.
  const bias = mean((res.notes ?? []).map((n) => n.bias).filter((b) => b !== null && b !== undefined)) ?? 0;
  const top = res.stars === 3 && Math.abs(bias) <= BIAS_OK;
  if (res.stars) { confetti(); fanfare(top ? [72, 76, 79, 84, 88] : [72, 76, 79]); }
  pipSays($('#actKiko'), res.stars ? 'happy' : 'sad', t(top ? 'Wow, perfect!' : res.stars && Math.abs(bias) > BIAS_OK ? (bias > 0 ? 'Nice, just a bit sharp.' : 'Nice, just a bit flat.') : res.stars ? 'Nice singing!' : "Let's try again!"));
  if (res.stars) $('#actKiko').play(top ? 'cheer' : 'hop');
}

// A call-and-response round as a group for spots(): its notes one beat apart.
const roundGroup = (i, r, res) => ({ kind: 'round', n: i + 1, notes: r.notes.map((m, k) => ({ m, b: k, d: 1 })), beat: r.beat, res });
async function singLesson(g, lesson) {
  const rs = rounds(lesson, settings.low, settings.high);
  if (!rs.length) {
    act({ title: t(lesson.title), text: t('Your saved range is too narrow for this lesson. Redo the range check in Practice, then come back.') });
    await g(buttons(t('OK')));
    return null;
  }
  eng.tol = tolFor(lesson.tol);
  const out = [], groups = [];
  for (const [i, r] of rs.entries()) {
    const text = lesson.kind === 'sustain' ? t('Hold {note} steady until its bar ends.', { note: midiName(r.notes[0]) })
      : r.listen ? t('Listen, then sing it back: {notes}', { notes: r.notes.map(midiName).join(' ') }) : t('You hear the first note. Sing the rest from the bars.');
    act({ title: lessonTitle(lesson), step: `${i + 1}/${rs.length}`, text, stage: true, progress: i / rs.length });
    const res = await g(taped(phrase(r.notes, r.beat, { listen: r.listen })));
    res.forEach((x, k) => { out.push(x); recordNote(stats, r.notes[k], x.score, x.cents); });
    groups.push(roundGroup(i, r, res));
  }
  return { ...finish(lesson, mean(out.map((x) => x.score)), mean(out.map((x) => x.cents).filter((c) => c !== null))), notes: out, spots: spots(groups) };
}

function playQ(q) {
  const t = now() + 0.1;
  if (q.together) q.notes.forEach((m) => tone(m, t, 1.6, 0.25));
  else q.notes.forEach((m, i) => tone(m, t + i * 0.9, 0.85));
}

async function quizLesson(g, lesson, count) {
  let ok = 0;
  for (let i = 0; i < count; i++) {
    const q = quizQuestion(lesson);
    act({ title: lessonTitle(lesson), step: `${i + 1}/${count}`, text: t(lesson.quiz === 'hl' ? 'Is the second note higher or lower?' : 'Which interval is it?'), progress: i / count });
    $('#actKiko').setAttribute('mood', 'think');
    playQ(q);
    const box = $('#actQuiz');
    const pick = await g(new Promise((r) => {
      box.append(...q.options.map((o, k) => h('button', { onclick: () => r(k) }, o)));
      $('#actBtns').append(h('button', { onclick: () => playQ(q) }, t('↻ Play again')));
    }));
    const right = pick === q.answer;
    $('#actKiko').setAttribute('mood', right ? 'happy' : 'sad');
    $('#actKiko').play(right ? 'nod' : 'shake');
    ok += right;
    stats.ear[0] += right;
    stats.ear[1]++;
    bump(right);
    box.children[q.answer].classList.add('right');
    if (!right) box.children[pick].classList.add('wrong');
    $('#actText').textContent = `${t(right ? '✓ Right.' : '✗ Not quite.')} ${q.explain}`;
    if (right) await g(sleep(1.3));
    else if (await g(buttons(t(i + 1 < count ? 'Next' : 'Finish'), t('↻ Hear it again')))) { playQ(q); await g(buttons(t('Next'))); }
  }
  return finish(lesson, ok / count, null);
}

const playLesson = (g, lesson, count) => (lesson.kind === 'quiz' ? quizLesson(g, lesson, count ?? lesson.count) : singLesson(g, lesson));

// Standalone lesson from the course map: intro, lesson, result, then go on, retry or stop.
function openLesson(lesson) {
  run(async (g) => {
    for (;;) {
      act({ title: lessonTitle(lesson), text: t(lesson.desc) });
      lessonHow(lesson);
      await g(buttons(t('Start')));
      const res = await playLesson(g, lesson);
      if (!res) return;
      showResult(res);
      const nxt = LESSONS[LESSONS.indexOf(lesson) + 1];
      const canNext = nxt && unitOf(nxt) === unitOf(lesson) && unlocked(nxt.id, stats.lessons);
      const b = await g(buttons(...(canNext ? [t('Next: {title}', { title: t(nxt.title) })] : []), t('Retry'), t('Done')));
      const choice = canNext ? b : b + 1; // 0 next, 1 retry, 2 done
      if (choice === 2) return;
      if (choice === 0) lesson = nxt;
    }
  });
}

// ---------- today's session ----------
// Median input level over a few seconds.
const level = (sec) => new Promise((r) => {
  const vals = [], end = now() + sec;
  const stop = watch((t) => { vals.push(eng.rms); if (t >= end) { stop(); r(vals.sort((a, b) => a - b)[vals.length >> 1]); } });
});
// A live input meter with the cutoff marked, from -70 to -10 dBFS, so the singer sees what the mic hears.
const dbPos = (x) => Math.max(0, Math.min(100, ((20 * Math.log10(x + 1e-9)) + 70) / 60 * 100));
function meter() {
  const fill = h('i'), mark = h('b');
  $('#actResult').replaceChildren(h('div', { className: 'hissmeter' }, fill, mark));
  return (rms, thr) => { fill.style.width = `${dbPos(rms)}%`; mark.style.left = `${dbPos(thr)}%`; fill.classList.toggle('on', rms > thr); };
}
// Seconds of continuous hiss: starts when the level rises above thr, ends after 0.8 s below it.
// A voiced "zzz" counts too: phones turn a steady hiss down as background noise, but not a buzz with a pitch.
// Ends by itself after 90 s, or with the "I stopped" button when room noise keeps it running.
const hiss = (thr) => new Promise((r) => {
  let start = null, quietSince = null, last = now();
  const giveUp = now() + 8, show = meter();
  $('#actBtns').replaceChildren(h('button', { onclick: () => { stop(); $('#actBtns').replaceChildren(); r(start === null ? 0 : last - start); } }, t('I stopped')));
  const stop = watch((t) => {
    last = t;
    if (start !== null && t - start > 90) { stop(); $('#actBtns').replaceChildren(); r(90); return; }
    const on = eng.rms > thr || eng.clarity >= 0.6;
    show(eng.rms, thr);
    if (start === null) {
      if (on) start = t;
      else if (t > giveUp) { stop(); $('#actBtns').replaceChildren(); r(0); }
      return;
    }
    $('#actBig').textContent = `${num(t - start, 1)} s`;
    if (on) quietSince = null;
    else if (quietSince === null) quietSince = t;
    else if (t - quietSince > 0.8) { stop(); $('#actBtns').replaceChildren(); r(quietSince - start); }
  });
});

// Learns where this singer's hiss stops on this device: room level first, then a hiss that fades
// to nothing, with a tap when it ends. The cutoff sits halfway (in dB) between the faintest hiss and the room.
async function hissCalibrate(g, label = '') {
  const title = t('Calibrate hiss');
  act({ title, step: label, text: t('Getting the microphone ready…') });
  await g(micReady());
  act({ title, step: label, text: t('Stay quiet for a moment…') });
  const room = await g(level(1.5));
  act({ title, step: label, text: t('Hiss "sssss" strongly, then get quieter and quieter. Tap "I stopped" the moment you go silent.') });
  const trace = [], show = meter();
  const stop = watch((t) => { trace.push([t, eng.rms]); show(eng.rms, room * 1.5); });
  await g(buttons(t('I stopped')));
  stop();
  const end = now(), tail = trace.filter(([t]) => t > end - 1 && t < end - 0.3).map(([, v]) => v).sort((a, b) => a - b);
  const faint = tail[tail.length >> 1] ?? 0;
  // A failed try still saves the default the breath timer would use, so the next breath step doesn't ask again.
  const ok = faint >= room * 1.4;
  settings.hissThr = ok ? Math.sqrt(faint * room) : Math.max(room * 2.5, 0.002);
  persist();
  act({ title, step: label, text: ok ? t('Saved: your hiss timer is tuned to you.')
    : t('I couldn\'t hear where your hiss ends, so I\'ll use a standard setting. That works fine, and I won\'t ask again. To try once more, use "Calibrate hiss" in Practice.') });
  await g(buttons(t('Continue')));
  return ok;
}
$('#ex-hisscal').onclick = () => run((g) => withoutAutoGain(g, () => hissCalibrate(g)));
// The hiss steps capture without automatic gain (see engine.js::setAutoGain) and put it back afterwards,
// also when the step is closed.
async function withoutAutoGain(g, f) {
  await g(setAutoGain(false));
  try { return await f(); } finally { setAutoGain(true); }
}

// Whether a voice was heard since day(stats).sec read sec0 (it counts seconds with a pitch): a step
// that only waited out its timer pays no XP, like Kiko Talk's warm-ups.
const HEARD_SEC = 1;
const heard = (sec0) => day(stats).sec - sec0 >= HEARD_SEC;

const STEPS = {
  async posture(g, label, first) {
    act({ title: t('Posture'), step: label, text: t('Stand tall, feet hip-width apart, knees soft. Shoulders down, chin level, jaw loose. Roll your shoulders and shake out your arms.') });
    await g(countdown(10, t('Ready')));
    if (first) gain(10);
  },
  async breath(g, label, first) {
    const title = t('Breath');
    if (!eng.mic) { act({ title, step: label, text: t('The breath timer needs the microphone. Run the mic check in Practice.') }); return; }
    await g(micReady());
    if (!settings.hissThr) await hissCalibrate(g, label);
    act({ title, step: label, text: t('Stay quiet for a moment…') });
    const quiet = await g(level(1.5));
    // The calibrated cutoff, raised if the room got noisier since.
    const thr = Math.max(settings.hissThr ?? quiet * 2.5, quiet * 1.5, 0.002);
    act({ title, step: label, text: t('Breathe in low, into your belly and lower back. Keep your shoulders still.') });
    for (let k = 4; k > 0; k--) { $('#actBig').textContent = k; await g(sleep(1)); }
    act({ title, step: label, text: t('Now hiss "sssss": slow, even, and as long as you can.') });
    const secs = await g(hiss(thr));
    const best = Math.max(0, ...stats.breath.map((b) => b[1]));
    if (secs >= 1) stats.breath.push([iso(), Math.round(secs * 10) / 10]);
    if (secs >= 1 && (first || secs > best)) gain(secs > best ? 20 : 10); // no hiss heard, no XP
    act({ title, step: label, text: secs < 1 ? t("I couldn't hear the hiss. Next time, hiss a little closer to the microphone.")
      : [secs > best && best ? t('New personal best!') : '', t('Trained singers manage 30 seconds or more, and it grows with daily practice.'),
        secs < 8 ? t('Stopped before you did? Recalibrate with "Calibrate hiss" in Practice, or buzz "zzz" instead.') : ''].filter(Boolean).join(' ') });
    $('#actBig').textContent = `${num(secs, 1)} s`;
  },
  async siren(g, label, first) {
    const title = t('Sirens');
    act({ title, step: label, text: t('Listen first: a siren slides from low to high and back.') });
    await g(sleep(glide(sirenPath(settings.low, settings.high)) + 0.4));
    act({ title, step: label, stage: true, text: t('Lip trill ("brrr") or hum on "ng", sliding from your lowest note to your highest and back, like a siren. Keep it light, no pushing.') });
    let lo = null, hi = null;
    const last6 = [];
    const stop = watch(() => {
      if (eng.current === null) { last6.length = 0; return; }
      last6.push(eng.current);
      if (last6.length > 6) last6.shift();
      if (last6.length === 6 && Math.max(...last6) - Math.min(...last6) < 1.5) { // the turning points are where the slide slows
        const r = Math.round(eng.current);
        lo = Math.min(lo ?? r, r);
        hi = Math.max(hi ?? r, r);
        $('#actBig').textContent = `${midiName(lo)} – ${midiName(hi)}`;
      }
    });
    const sec0 = day(stats).sec;
    await g(countdown(15, t('Done')));
    stop();
    if (first && heard(sec0)) gain(10);
    if (lo === null || hi - lo < 5) act({ title, step: label, text: t("I didn't catch a clear slide. Go slower at the top and bottom, where you turn around.") });
    else {
      const wider = stats.ranges.length && hi - lo > Math.max(...stats.ranges.map((r) => r[2] - r[1]));
      stats.ranges.push([iso(), lo, hi]);
      act({ title, step: label, text: tn(hi - lo, 'You covered {n} half step.', 'You covered {n} half steps.') + (wider ? ` ${t('Your widest yet!')}` : '') });
      $('#actBig').textContent = `${midiName(lo)} – ${midiName(hi)}`;
    }
  },
  async hum(g, label, first) {
    const m = center(settings.low, settings.high);
    act({ title: t('Hum'), step: label, stage: true, text: t('Hum "mmm" on {note}: lips closed, teeth apart. Feel the buzz on your lips and hold it steady.', { note: midiName(m) }) });
    eng.tol = tolFor(40);
    const [r] = await g(phrase([m], 5, { listen: false }));
    recordNote(stats, m, r.score, r.cents);
    if (r.score >= 0.7) tally('steady'); // a held, in-tune hum is a steady tone
    if (first && r.cents !== null) gain(10);
    act({ title: t('Hum'), step: label, text: `${t('{pct} of the time on {note}.', { pct: pct(r.score), note: midiName(m) })} ${r.cents !== null ? t('On average {n}¢ off.', { n: Math.round(r.cents) }) : t("I didn't hear the hum: check the level bar in Practice.")}` });
  },
  async cooldown(g, label, first) {
    act({ title: t('Cool-down'), step: label, text: t('Listen first: one gentle sigh, from high to low.') });
    await g(sleep(glide(sighPath(settings.low, settings.high), 0.25) + 0.4));
    act({ title: t('Cool-down'), step: label, text: t('Gentle sighs on "ah", sliding from high to low, five times. Then a few soft hums and a sip of water.') });
    const sec0 = day(stats).sec;
    await g(countdown(20, t('Finish')));
    if (first && heard(sec0)) gain(10);
  },
};

const REPEATABLE = new Set(['breath', 'siren', 'hum']);
async function doStep(g, kind, label) {
  const tries = async () => {
    for (let attempt = 0; ; attempt++) {
      await STEPS[kind](g, label, attempt === 0);
      if (!REPEATABLE.has(kind) || !(await g(buttons(t('Next'), t('↻ Try again'))))) return;
    }
  };
  return kind === 'breath' ? withoutAutoGain(g, tries) : tries();
}
const NAMES = { breath: 'Breath', siren: 'Sirens', hum: 'Hum' };
for (const kind of REPEATABLE) $(`#ex-${kind}`).onclick = () => run((g) => doStep(g, kind, t(NAMES[kind])));
$('#ex-steady').onclick = () => run(steadyTone);
$('#ex-beat').onclick = () => run(keepBeat);
$('#ex-relative').onclick = () => run(relativeSteps);

// ---------- steady tone ----------
const median = (a) => [...a].sort((x, y) => x - y)[a.length >> 1];
const HOLD_SAYS = {
  straight: (a) => [t('Straight tone, steady within ±{n}¢.', { n: Math.round(a.extent) }), t("A solid base. Vibrato comes by itself once breath and throat are relaxed; don't force it.")],
  vibrato: (a) => [t('Natural vibrato: {rate} waves a second, ±{n}¢.', { rate: num(a.rate, 1), n: Math.round(a.extent) }), t('A healthy vibrato. For control, try holding the first two seconds straight, then let it in.')],
  tremble: (a) => [t('Fast tremble: {rate} waves a second.', { rate: num(a.rate, 1) }), t('Usually tension in the throat or jaw. Drop the jaw, breathe low into the belly and sing a little softer.')],
  wobbly: (a) => [t('Uneven wobble, about ±{n}¢.', { n: Math.round(a.extent) }), t('The breath is not steady yet. Do the breath hiss, then hold a lower, softer note.')],
};
async function steadyTone(g) {
  const title = t('Steady tone');
  act({ title, stage: true, text: t('Pick any comfortable note and sing "ah". Hold it as level as a ruler for 6 seconds. Breathe low first.') });
  await g(buttons(t('Start')));
  act({ title, stage: true, text: t('Sing now and hold it…') });
  const samples = [];
  let t0 = null;
  const stop = watch(() => {
    if (eng.raw === null || eng.raw === undefined) return;
    t0 ??= now();
    samples.push({ t: now() - t0, m: eng.raw });
    $('#actBig').textContent = `${num(Math.max(0, 6 - (now() - t0)), 1)} s`;
  });
  const start = Date.now();
  while ((t0 === null || now() - t0 < 6) && Date.now() - start < 15000) await g(sleep(0.1));
  stop();
  const mid = samples.length ? median(samples.map((s) => s.m)) : 0;
  const a = analyzeHold(samples.filter((s) => Math.abs(s.m - mid) < 1.5)); // drops octave slips
  act({ title, progress: 1, text: '' });
  if (!a) {
    $('#actText').textContent = t("I couldn't hear a held note. Sing a little louder, closer to the microphone.");
  } else {
    const [head, tip] = HOLD_SAYS[a.kind](a);
    const sag = Math.abs(a.drift) > 8 ? ` ${t(a.drift < 0 ? 'The pitch sagged {n}¢ over the hold: keep the breath support to the very end.' : 'The pitch rose {n}¢ over the hold: keep the breath support to the very end.', { n: Math.round(Math.abs(a.drift) * a.seconds) })}` : '';
    $('#actBig').textContent = midiName(Math.round(a.center));
    $('#actText').textContent = `${head}${sag} ${tip}`;
    const good = a.kind === 'straight' || a.kind === 'vibrato';
    stats.steady.push([iso(), Math.round(a.extent), a.kind]);
    tally('steady');
    $('#actResult').append(h('p', { className: 'xp' }, `+${gain(good ? 20 : 10)} XP`));
    persist();
  }
  if ((await g(buttons(t('Try again'), t('Done')))) === 0) return steadyTone(g);
  closeAct();
}

// ---------- keep the beat ----------
// Four clicks set the tempo, four more you sing along with, then the clicks stop and you keep going alone:
// holding a tempo without help is what lets you stay in time in a song.
const BEATS_WITH = 4, BEATS_ALONE = 8;
async function keepBeat(g) {
  const title = t('Keep the beat');
  act({ title, text: t('Sing a short "ta" on every click. After 8 clicks they stop: keep singing "ta" at the same speed for 8 more beats.') });
  const pick = h('select', { id: 'beatPick' }, ...[60, 72, 84, 96, 108, 120].map((b) => h('option', { value: b, selected: (settings.beatBpm ?? 72) === b }, `${b} BPM`)));
  $('#actQuiz').append(h('div', { className: 'karaoke-opts' }, h('label', {}, `${t('Tempo')} `, pick)));
  await g(buttons(t('Start')));
  settings.beatBpm = +pick.value;
  const beat = 60 / settings.beatBpm, n = BEATS_WITH + BEATS_ALONE;
  act({ title, stage: true, text: t('Listen: one, two, three, four…') });
  await g(micReady());
  const t0 = now() + 0.3 + 4 * beat; // the first sung beat, after a bar of count-in
  for (let k = -4; k < BEATS_WITH; k++) tone(k % 4 === 0 ? 96 : 91, t0 + k * beat, 0.04, 0.5);
  const onsets = [];
  let voiced = false;
  const stop = watch(() => {
    const on = eng.raw !== null && eng.raw !== undefined;
    if (on && !voiced) onsets.push(clock() - 0.05); // ponytail: fixed 50 ms pitch-detection delay, measure per device if timing reads late
    voiced = on;
    const k = Math.floor((clock() - t0) / beat);
    $('#actBig').textContent = k < 0 ? String(4 + k + 1) : k < n ? `${k + 1} / ${n}` : '';
    $('#actText').textContent = k < 0 ? t('Get ready…') : k < BEATS_WITH ? t('Sing "ta" with the clicks') : t('Keep going on your own!');
  });
  while (now() < t0 + n * beat + 0.8) await g(sleep(0.1)); // 0.8 s covers the sound delay (at most 0.5 s)
  stop();
  // Onsets near a click while it plays may be the click itself: only the solo part needs to be clean,
  // so the score comes from the beats sung alone.
  const r = beatTiming(onsets.filter((o) => o > t0 + BEATS_WITH * beat - beat / 2), t0 + BEATS_WITH * beat, beat, BEATS_ALONE);
  act({ title, progress: 1, text: '' });
  if (r.hits < 3) {
    $('#actText').textContent = t('I heard too few beats. Sing a clear, short "ta" on each beat, a little louder.');
  } else {
    const drift = r.bpm - settings.beatBpm;
    $('#actBig').textContent = `${r.miss} ms`;
    // No tempo without two beat-sized gaps between onsets: say nothing about it then.
    const pace = r.bpm === null ? '' : Math.abs(drift) <= 3 ? t('You held the tempo steady.') : t(drift > 0 ? 'You sped up to {n} BPM: relax and wait for each beat.' : 'You slowed down to {n} BPM: keep the beat moving forward.', { n: r.bpm });
    const lean = Math.abs(r.push) < 30 ? '' : ` ${t(r.push < 0 ? 'You sang ahead of the beat by {n} ms on average.' : 'You sang behind the beat by {n} ms on average.', { n: Math.abs(r.push) })}`;
    $('#actText').textContent = `${t('Beats sung alone: {hits} of {n}, typically {ms} ms off.', { hits: r.hits, n: BEATS_ALONE, ms: r.miss })} ${pace}${lean}`;
    $('#actResult').append(h('div', { className: 'beatdots' }, ...r.errs.map((e) => h('span', {
      className: e === null ? 'miss' : Math.abs(e) < 60 ? 'good' : 'off', title: e === null ? '' : `${e > 0 ? '+' : ''}${e} ms` }))));
    tally('beat');
    $('#actResult').append(h('p', { className: 'xp' }, `+${gain(r.miss < 60 && r.hits === BEATS_ALONE ? 20 : 10)} XP`));
    persist();
  }
  if ((await g(buttons(t('Try again'), t('Done')))) === 0) return keepBeat(g);
  closeAct();
}

// ---------- relative steps ----------
// Offsets in half steps from your own note: you sing every round without a reference tone.
const REL = [['Do re mi re do', [0, 2, 4, 2, 0]], ['Up to sol and back', [0, 2, 4, 5, 7, 5, 4, 2, 0]], ['Arpeggio', [0, 4, 7, 4, 0]], ['Down and back', [0, -1, -3, -1, 0]]];
async function relativeSteps(g) {
  const title = t('Relative steps');
  act({ title, text: t('No reference notes. You pick a starting note, sing a pattern from it, then move the whole pattern up a whole step by ear, like singing a song in a new key.') });
  const pick = h('select', { id: 'relPick' }, ...REL.map(([name], i) => h('option', { value: i, selected: (settings.rel ?? 0) === i }, t(name))));
  $('#actQuiz').append(h('div', { className: 'karaoke-opts' }, h('label', {}, `${t('Pattern')} `, pick)));
  await g(buttons(t('Start')));
  settings.rel = +pick.value;
  const [name, pat] = REL[settings.rel];
  act({ title, stage: true, text: t('Sing any comfortable note on "la" and hold it…') });
  const held = [];
  const stop = watch(() => {
    if (eng.current === null) { held.length = 0; return; }
    held.push(eng.current);
    if (held.length > 50) held.shift();
  });
  const start = Date.now();
  // 50 frames (under a second) within a third of a half step: that's your note
  while (!(held.length === 50 && Math.max(...held) - Math.min(...held) < 0.35) && Date.now() - start < 20000) await g(sleep(0.1));
  stop();
  if (held.length < 50) { act({ title, text: t("I couldn't hear a steady note. Try again a little louder.") }); await g(buttons(t('OK'))); return; }
  const home = median(held);
  eng.tol = tolFor(35);
  eng.view = { lo: Math.floor(home) - 4, hi: Math.ceil(home) + 13 };
  const out = [];
  for (let r = 0; r < 3; r++) {
    const base = home + 2 * r;
    act({ title, step: `${r + 1}/3`, stage: true, progress: r / 3,
      text: r ? t('Now the same, starting a whole step higher than last time. Find it by ear.') : t('Your note is {note}. Sing {name} from it, following the bars.', { note: midiName(Math.round(home)), name: t(name) }) });
    const res = await g(taped(phrase(pat.map((o) => base + o), 0.9, { listen: false, cue: false })));
    res.forEach((x) => out.push(x));
  }
  const r = finish({ id: 'ex:relative', title: 'Relative steps' }, mean(out.map((x) => x.score)), mean(out.map((x) => x.cents).filter((c) => c !== null)));
  showResult({ ...r, lesson: { id: '🪜', title: 'Relative steps' } });
  if ((await g(buttons(t('Again'), t('Done')))) === 0) return relativeSteps(g);
  closeAct();
}

function todaySession() {
  run(async (g) => {
    const plan = dailyPlan(stats.lessons), xp0 = stats.xp, sec0 = day(stats).sec;
    for (const [i, step] of plan.entries()) {
      const label = t('Step {i}/{n}', { i: i + 1, n: plan.length });
      if (step.kind !== 'lesson') { await doStep(g, step.kind, label); continue; }
      const lesson = lessonById(step.id);
      act({ title: lessonTitle(lesson), step: label, text: t(lesson.desc) });
      lessonHow(lesson);
      await g(buttons(t('Start')));
      const res = await playLesson(g, lesson, step.count);
      if (res) { showResult(res); $('#actStep').textContent = label; await g(buttons(t('Continue'))); }
    }
    // At least 50 XP, more if needed to reach the goal: a finished session always keeps the streak.
    // A session sat through in silence earns neither the bonus nor the streak.
    const sang = day(stats).sec - sec0 >= 3 * HEARD_SEC;
    if (sang) {
      stats.sessions++;
      gain(Math.max(50, (GOAL - (day(stats).xp ?? 0)) / DIFFICULTY[diff()].xp));
    }
    persist();
    const won = checkBadges();
    const st = streak(stats);
    act({ title: t('Session complete 🎉'), progress: 1, text: sang ? tn(st, 'Great work. 🔥 {n}-day streak.', 'Great work. 🔥 {n}-day streak.')
      : t("I didn't hear you sing this session, so it earned no bonus XP. Check the microphone in Practice.") });
    $('#actBig').textContent = `+${stats.xp - xp0} XP`;
    $('#actResult').append(...badgeList(won));
    if (sang) confetti();
    await g(buttons(t('Done')));
  });
}

// ---------- mic check ----------
const wait = (ms) => new Promise((r) => setTimeout(r, ms)); // wall clock: works even while the audio clock is paused
// Level, note-likeness and pitch over a few seconds of singing.
const record = (sec) => new Promise((r) => {
  const rms = [], cl = [], notes = [], end = performance.now() + sec * 1000;
  const stop = watch(() => {
    rms.push(eng.rms); cl.push(eng.clarity);
    if (eng.current !== null) notes.push(eng.current);
    if (performance.now() < end) return;
    stop();
    const med = (a) => [...a].sort((x, y) => x - y)[a.length >> 1] ?? 0, peak = Math.max(0, ...rms);
    r({ peakDb: peak > 0 ? Math.round(20 * Math.log10(peak)) : -100, heard: notes.length / Math.max(1, rms.length), clarity: +med(cl).toFixed(2), note: notes.length ? midiName(med(notes)) : '–', pitch: notes.length ? med(notes) : null });
  });
});

// Plays A3, A2 and A4 through the speaker and checks the mic hears them at the right pitch. The notes are exact, so a
// steady miss is the device's own error (a resampling slip came out 89 cents sharp): save it as a correction.
async function speakerTest(g) {
  act({ title: t('Set up my voice'), step: '1/5', stage: true, text: t('Getting the microphone ready (it needs a few seconds to warm up)…') });
  await g(setMicMode('raw')); // call-style processing cancels the phone's own speaker on purpose
  await g(micReady());
  const saved = eng.offset;
  eng.offset = 0;
  try {
    return await measureSpeaker(g, saved);
  } catch (e) {
    eng.offset = saved; // closed mid-test: keep the correction this device had
    throw e;
  }
}
async function measureSpeaker(g, saved) {
  const misses = [], delays = [];
  let peak = -Infinity;
  for (const [i, m] of [57, 45, 69].entries()) {
    act({ title: t('Set up my voice'), step: '1/5', stage: true, text: t('Speaker test: stay quiet while the phone plays {note}…', { note: midiName(m) }) });
    // The previous test note must have died away, or its tail would count as this one arriving at once.
    for (let k = 0; k < 40 && eng.clarity >= 0.7; k++) await g(wait(50));
    const at = now() + 0.05;
    let heardAt = null;
    const stopLag = watch(() => { if (heardAt === null && eng.clarity >= 0.7) heardAt = now(); });
    tone(m, at, 1.8, 0.7);
    await g(wait(500));
    const r = await g(record(1.1));
    stopLag();
    if (heardAt !== null && heardAt - at < 0.8) delays.push(heardAt - at);
    peak = Math.max(peak, r.peakDb);
    if (r.pitch !== null && r.heard > 0.3) misses.push((r.pitch - m) * 100);
  }
  // The round trip also holds the mic's own delay and the detector's window; READ_LAG-sized, so take that off.
  if (delays.length >= 2) {
    eng.lag = settings.audioLag = Math.max(0, Math.min(0.5, [...delays].sort((a, b) => a - b)[delays.length >> 1] - 0.08));
    persist();
  }
  const med = misses.length ? [...misses].sort((a, b) => a - b)[misses.length >> 1] : null;
  if (misses.length >= 2 && Math.abs(med) < 300) { // octave slips are a different problem, not a calibration
    eng.offset = Math.abs(med) >= 15 ? -Math.round(med) : 0;
    settings.centsOffset = eng.offset;
    persist();
    return { text: t(eng.offset ? 'This device heard the test notes a little off, so I corrected for it.' : 'This device hears notes in tune.'),
      report: `heard ${misses.length}/3, misses ${misses.map((c) => Math.round(c)).join(', ')}¢, delays ${delays.map((d) => Math.round(d * 1000)).join(', ')} ms` };
  }
  eng.offset = saved;
  if (peak < -60) return { text: t("This browser can't do the speaker check. That's fine: nothing needs fixing."), report: `unprocessed mic silent (loudest ${Math.round(peak)} dB)` };
  return { text: t("I couldn't hear the test notes (headphones in, or volume down?). That's fine: nothing was changed."), report: `heard ${misses.length}/3${med !== null ? `, median ${Math.round(med)}¢` : ''}` };
}

// Which mic mode hears this singer, and whether the speaker test finds a pitch error to correct.
async function micTest(g) {
  try {
    return await tryModes(g);
  } catch (e) {
    setMicMode(settings.micMode ?? 'voice'); // closed mid-check: back to the mode the app had
    throw e;
  }
}
async function tryModes(g) {
  const cal = await speakerTest(g);
  const res = {};
  for (const [i, mode] of ['raw', 'voice'].entries()) {
    act({ title: t('Set up my voice'), step: `${i + 2}/5`, stage: true, text: t('Getting the microphone ready (it needs a few seconds to warm up)…') });
    await g(setMicMode(mode));
    await g(micReady());
    act({ title: t('Set up my voice'), step: `${i + 2}/5`, stage: true, text: t('Sing now: a steady "aaah" at normal volume…') });
    res[mode] = await g(record(3));
  }
  const best = res.voice.heard > res.raw.heard + 0.1 ? 'voice' : 'raw';
  settings.micMode = best;
  persist();
  await g(setMicMode(best));
  await g(micReady());
  const b = res[best], ok = b.heard >= 0.4;
  const verdict = ok ? t('I can hear your singing clearly.')
    : b.peakDb < -60 ? t('The microphone hears almost nothing. Check that nothing covers it, close other apps that use the mic, or try wired headphones with a mic.')
    : t('I hear sound but no clear note. Try again a little closer to the microphone. If it keeps happening, send me the "Details for support" from the last screen.');
  const report = [`sing mic report ${new Date().toISOString()}`, navigator.userAgent,
    `audio ${eng.ctx.state} ${eng.ctx.sampleRate} Hz, mic ${eng.mic ? 'on' : 'off'} ${eng.error}`,
    `track ${JSON.stringify(micSettings())}`,
    ...['raw', 'voice'].map((m) => `${m}: loudest ${res[m].peakDb} dB, note heard ${pct(res[m].heard)}, clarity ${res[m].clarity}, note ${res[m].note}`),
    `speaker test: ${cal.report}`, `kept: ${best}, pitch correction ${eng.offset}¢`];
  return { ok, text: `${cal.text} ${verdict}`, verdict, report };
}

// The quietest singing this device still hears: sing, fade to silence, tap. Notes softer than
// the cutoff are ignored, so room noise with a faint pitch can't score.
async function singCutoff(g, label) {
  const title = t('Soft singing');
  act({ title, step: label, stage: true, text: t('Stay quiet for a moment…') });
  await g(micReady());
  const room = await g(level(1.2));
  const saved = eng.minRms;
  eng.minRms = Math.max(room * 1.2, 1e-5); // listen below the old cutoff, to find where the pitch is really lost
  act({ title, step: label, stage: true, text: t('Sing "aaah" on a comfortable note, then get softer and softer until you stop. Tap "I stopped" when you go silent.') });
  const heard = [];
  const stop = watch(() => { if (eng.current !== null) heard.push(eng.rms); });
  try {
    await g(buttons(t('I stopped')));
  } finally {
    stop();
    eng.minRms = saved; // also when closed here, or every later activity would hear below the cutoff
  }
  const db = (x) => (x > 0 ? Math.round(20 * Math.log10(x)) : "–");
  if (heard.length < 20) {
    act({ title, step: label, text: t("I didn't hear a note, so I'll use a standard setting. You can run the setup again and sing a little closer to the microphone.") });
    await g(buttons(t('Continue')));
    return false;
  }
  heard.sort((x, y) => x - y);
  const faint = heard[Math.floor(heard.length * 0.05)]; // the softest 5%: what the mic still turns into a pitch
  // Only ever more sensitive than the -60 dB default: a fade that stopped early must not make the app deaf.
  eng.minRms = settings.singThr = Math.max(room * 1.5, Math.min(faint * 0.5, 0.001));
  persist();
  act({ title, step: label, text: t('Saved: soft singing counts too.') });
  await g(buttons(t('Continue')));
  return `${db(eng.minRms)} dB (softest note ${db(faint)} dB, room ${db(room)} dB)`;
}

// One guided calibration per device: pitch accuracy, mic mode, soft singing and the hiss.
async function setupVoice(g) {
  const title = t('Set up my voice');
  act({ title, stage: true, text: t('About a minute, once per device. Quiet room, headphones off, phone or laptop at arm\'s length. First the speaker plays three test notes: stay quiet. Then sing "aaah" twice when asked.') });
  await g(buttons(t('Start')));
  const mic = await micTest(g);
  act({ title, step: '3/5', text: mic.text });
  await g(buttons(t('Continue')));
  const soft = await singCutoff(g, '4/5');
  const hiss = await withoutAutoGain(g, () => hissCalibrate(g, '5/5'));
  await headphonesTip(g);
  settings.setupDone = iso();
  persist();
  const db = (x) => (x ? `${Math.round(20 * Math.log10(x))} dB` : 'default');
  const report = [...mic.report, `singing cutoff ${soft || 'default'}, hiss cutoff ${db(settings.hissThr)}${hiss ? '' : ' (default)'}`].join('\n');
  act({ title: mic.ok ? t('All set ✓') : title, progress: 1, text: [mic.ok ? t('I can hear you clearly.') : mic.verdict,
    soft ? t('Soft singing counts.') : t('Soft singing uses a standard setting.'),
    hiss ? t('Your hiss timer is tuned.') : t('Your hiss timer uses a standard setting.'),
    t('You can run this again any time from Practice.')].join(' ') });
  $('#actKiko').play('cheer');
  const copy = () => navigator.clipboard?.writeText(report).then(() => toast(t('Report copied: paste it to me')), () => toast(t('Copy failed: select the text instead')));
  $('#actResult').append(h('details', { className: 'support' }, h('summary', {}, t('Details for support')),
    h('pre', { style: 'text-align:left;white-space:pre-wrap;font-size:12px;user-select:text;-webkit-user-select:text' }, report),
    h('button', { onclick: copy }, t('Copy report'))));
  await g(buttons(t('Done')));
  render();
}
$('#micGo').onclick = () => run(setupVoice);
$('#setupNudgeBtn').onclick = () => run(setupVoice);

// ---------- headphones ----------
// Through a speaker the mic hears the guide melody too, and scores it as your singing. Without headphones the
// melody stays out of scored singing; the piano cue before a phrase still plays, since nobody sings over it.
const guideOn = () => !!settings.headphones && (settings.kGuide ?? true);
const showHeadphones = () => { $('#hpSet').checked = !!settings.headphones; };
showHeadphones();
$('#hpSet').onchange = () => { settings.headphones = $('#hpSet').checked; settings.hpTip ??= iso(); persist(); };
// Asked once per device, at voice setup or before the first song, whichever comes first.
async function headphonesTip(g) {
  if (settings.hpTip) return;
  act({ title: t('Use headphones for honest scores'), text: t('Through a speaker the microphone also hears the melody I play and can count it as your singing, so the score comes out too good. With headphones it hears only you. Without them, I leave the melody out while you sing, so only your voice counts.') });
  const kiko = h('kiko-bird');
  for (const [k, v] of [['mood', 'groove'], ['size', '160'], ['headphones', ''], ['calm', '']]) kiko.setAttribute(k, v);
  $('#actResult').append(h('div', { className: 'hp-pic', ariaHidden: 'true' }, kiko));
  const i = await g(buttons(t('I use headphones'), t('No headphones')));
  settings.headphones = i === 0;
  settings.hpTip = iso();
  persist();
  showHeadphones();
}

// ---------- sing along ----------
// One lyric line: syllables before `from` are sung, from..to are the current note or notes.
const lyricLine = (sg, line, from, to = from) => h('span', {}, ...sg.lines[line].map((w, i) => {
  const k = sg.notes.findIndex((n) => n.line === line) + i;
  return h('span', { className: k < from ? 'sung' : k <= to ? 'now' : '' }, w === '_' ? '' : w.endsWith('-') ? w.slice(0, -1) : `${w} `);
}));
// The current line large, the next one smaller under it. Returns show(line, from, to) or show(node).
function lyricBox(sg) {
  const lyric = h('div', { className: 'lyric' }), nextL = h('div', { className: 'lyric next' });
  $('#actQuiz').append(lyric, nextL);
  return (line, from, to = from) => {
    if (line instanceof Node) { lyric.replaceChildren(line); return; }
    lyric.replaceChildren(lyricLine(sg, line, from, to));
    nextL.replaceChildren(sg.lines[line + 1] ? lyricLine(sg, line + 1, -1) : '');
  };
}

// The learning ladder, tier 1 to 4 (course.js tierId, tierOpen, nextTier).
const TIER_NAME = ['', 'Note by note', 'Hum each line', 'Sing each line', 'Sing along'];
const TIER_HOW = ['', 'I play a note, you hum it back. Missed it? I play it again.', 'I play a line, then wait while you hum it back.',
  'I play a line, then wait while you sing it back with the words.', 'The whole song in time, with the words.'];
const TIER_ICON = ['', '🎵', '🐝', '🗣️', '🎤'];

// Flat keys (F, B♭, E♭, A♭, D♭ major and their relative minors) spell black keys as flats. The last note is
// taken as the tonic; a minor third above it and no major third means minor. Pitch classes: C = 0, F = 5.
function flatKey(sg, key) {
  const pc = (m) => (((m + key) % 12) + 12) % 12, pcs = new Set(sg.notes.map((n) => pc(n.m))), tonic = pc(sg.notes.at(-1).m);
  const minor = pcs.has((tonic + 3) % 12) && !pcs.has((tonic + 4) % 12);
  return [5, 10, 3, 8, 1].includes(minor ? (tonic + 3) % 12 : tonic);
}

// The song's start screen: the ladder, the key and the options. Resolves with the tier to play and the key.
async function songIntro(g, sg) {
  const auto = songKey(sg, settings.low, settings.high);
  settings.kShift ??= {};
  let key = auto + (settings.kShift[sg.id] ?? 0);
  const moved = (k, fits) => t(k === 0 ? '{by}. In its original key.' : k > 0 ? (fits ? '{by}. Raised to fit your voice.' : '{by}. Raised.')
    : fits ? '{by}. Lowered to fit your voice.' : '{by}. Lowered.', { by: t(sg.by) });
  act({ title: sg.title, text: '' });
  preloadBand(styleFor(sg, XMAS.has(sg.id))); // the band's samples load while the options are read
  const keyInfo = h('span', { className: 'keyinfo' });
  const showKey = () => {
    const lo = sg.lo + key, hi = sg.hi + key, fits = lo >= settings.low && hi <= settings.high, flats = flatKey(sg, key);
    $('#actText').textContent = moved(key, fits);
    keyInfo.textContent = `${midiName(lo, flats)}–${midiName(hi, flats)} · ${t(fits ? 'fits your voice' : hi > settings.high ? 'high for your voice' : 'low for your voice')}`;
    keyInfo.classList.toggle('off', !fits);
    settings.kShift[sg.id] = key - auto;
    if (!settings.kShift[sg.id]) delete settings.kShift[sg.id];
  };
  const shift = (d) => () => { key += d; showKey(); tone(sg.notes[0].m + key, now(), 0.5); };
  const next = nextTier(stats.lessons, sg.id);
  let pickTier;
  const picked = new Promise((r) => { pickTier = r; });
  const ladder = h('div', { className: 'ladder' }, ...[1, 2, 3, 4].map((n) => {
    const st = stats.lessons[tierId(sg.id, n)], open = tierOpen(stats.lessons, sg.id, n);
    return h('button', { className: `rung${n === next ? ' next' : ''}${st?.stars ? ' done' : ''}`, disabled: !open, onclick: () => pickTier(n) },
      h('i', {}, open ? String(n) : '🔒'),
      h('span', {}, h('b', {}, t(TIER_NAME[n])), h('small', {}, t(TIER_HOW[n]))),
      h('em', {}, st ? '★'.repeat(st.stars) + '☆'.repeat(3 - st.stars) : ''));
  }));
  $('#actQuiz').append(ladder, h('div', { className: 'karaoke-opts' },
    h('label', {}, `${t('Speed')} `, h('select', { id: 'kSpeed' }, ...[['0.5', 'Very slow'], ['0.75', 'Slow'], ['1', 'speed|Normal'], ['1.25', 'Fast']].map(([v, name]) =>
      h('option', { value: v, selected: String(settings.kSpeed ?? 1) === v }, t(name)))))),
  h('details', { className: 'opts' }, h('summary', {}, t('Options')),
    h('div', { className: 'row keyrow' },
      h('button', { onclick: shift(-1), ariaLabel: t('Half step down') }, '−'),
      h('b', {}, t('Key')), h('button', { onclick: shift(1), ariaLabel: t('Half step up') }, '+'),
      h('button', { onclick: () => { key = auto; showKey(); } }, t('Fit my voice')), keyInfo),
    h('div', { className: 'karaoke-opts' },
      h('label', {}, h('input', { type: 'checkbox', id: 'kGuide', checked: guideOn(), disabled: !settings.headphones }),
        ` ${t(settings.headphones ? 'Guide melody (use headphones for an honest score)' : 'Guide melody (needs headphones: turn on "I use headphones" in Practice)')}`),
      h('label', {}, h('input', { type: 'checkbox', id: 'kBacking', checked: settings.kBacking ?? true }), ` ${t('Band accompaniment')}`))));
  showKey();
  const labels = [t('Start: {tier}', { tier: t(TIER_NAME[next]) }), ...(next < 4 ? [t('Skip to sing')] : [])];
  const tier = await g(Promise.race([picked, buttons(...labels).then((i) => (i ? 4 : next))]));
  if (settings.headphones) settings.kGuide = $('#kGuide').checked;
  settings.kSpeed = +$('#kSpeed').value;
  settings.kBacking = $('#kBacking').checked;
  persist();
  return { tier, key };
}

async function singAlong(g, sg) {
  await headphonesTip(g);
  let { tier, key } = await songIntro(g, sg);
  for (;;) {
    const notes = sg.notes.map((n) => ({ ...n, m: n.m + key, w: n.w === '_' ? '~' : n.w })), beat = 60 / sg.bpm / settings.kSpeed;
    eng.view = { lo: Math.min(...notes.map((n) => n.m)) - 3, hi: Math.max(...notes.map((n) => n.m)) + 3 };
    eng.tol = tolFor(50);
    combo = 0; $('#combo').textContent = ''; // each step counts its own combo
    const r = await [null, humNotes, echoLines, echoLines, singSong][tier](g, sg, notes, beat, tier);
    showResult({ ...r, lesson: { id: TIER_ICON[tier], title: `${sg.title} · ${t(TIER_NAME[tier])}` } });
    // 0 next tier, 1 again, 2 done
    const up = tier < 4 && tierOpen(stats.lessons, sg.id, tier + 1);
    const c = tier === 4 ? 1 + (await g(buttons(t('Sing it again'), t('Done'))))
      : (up ? 0 : 1) + (await g(buttons(...(up ? [t('Next: {title}', { title: t(TIER_NAME[tier + 1]) })] : []), t('Again'), t('Done'))));
    if (c === 2) break;
    if (c === 0) tier++;
  }
  closeAct();
}

// Tier 1: one note (or a run of one pitch) plays, you hum it back, and it repeats until you match it.
const MATCHED = 0.5; // share of the note's time in tune that counts as hummed back
async function humNotes(g, sg, notes) {
  const steps = songPlan(notes, sg.bpm).t1, got = [], cents = [];
  for (const [i, idx] of steps.entries()) {
    const n = notes[idx[0]];
    for (let tries = 1; ; tries++) {
      act({ title: sg.title, step: `${i + 1}/${steps.length}`, stage: true, lyrics: true, progress: i / steps.length,
        text: t(tries > 1 ? 'Not quite. Listen again and hum {note}.' : 'Listen, then hum {note} back.', { note: midiName(n.m) }) });
      lyricBox(sg)(n.line, idx[0], idx.at(-1));
      const [r] = await g(phrase([n.m], 1.2));
      recordNote(stats, n.m, r.score, r.cents);
      if (r.cents !== null) cents.push(r.cents);
      eng.learnLog?.push({ tier: 1, step: i, tries, score: r.score });
      if (r.score >= MATCHED) { got.push(1 / tries); break; }
      $('#actKiko').play('shake');
      // Stuck on a note: offer a way past it every third miss.
      if (tries % 3 === 0 && (await g(buttons(t('↻ Try again'), t('Skip this note'))))) { got.push(0); break; }
    }
  }
  return finish({ id: tierId(sg.id, 1), title: sg.title }, mean(got), mean(cents));
}

// Tiers 2 and 3: a line plays in rhythm, then the app waits while you hum (2) or sing (3) it back.
async function echoLines(g, sg, notes, beat, tier) {
  const phrases = songPlan(notes, sg.bpm)[`t${tier}`], res = [], groups = [];
  for (const [i, p] of phrases.entries()) {
    act({ title: sg.title, step: `${i + 1}/${phrases.length}`, stage: true, words: true, progress: i / phrases.length, text: t('Listen…') });
    let shown = '';
    const stop = watch(() => {
      const cur = eng.targets().find((s) => s.k !== undefined && clock() < s.t1);
      if (!cur || `${cur.listen}:${cur.k}` === shown) return;
      shown = `${cur.listen}:${cur.k}`;
      $('#actText').textContent = cur.listen ? t('Listen…') : t(tier === 2 ? 'Your turn: hum it back.' : 'Your turn: sing the words.');
    });
    try {
      const r = await g(taped(echo(p.notes, beat)));
      r.forEach((x, j) => { res.push({ ...x, d: p.notes[j].d, m: p.notes[j].m }); recordNote(stats, p.notes[j].m, x.score, x.cents); });
      groups.push({ kind: 'line', n: p.notes[0].line + 1, notes: p.notes, beat, res: r });
      eng.learnLog?.push({ tier, step: i, scores: r.map((x) => x.score) });
    } finally { stop(); }
  }
  // Weighted by length, as in the sing-along.
  const sum = (f) => res.reduce((a, x) => a + f(x), 0);
  return { ...finish({ id: tierId(sg.id, tier), title: sg.title }, sum((x) => x.d * x.score) / sum((x) => x.d), mean(res.map((x) => x.cents).filter((c) => c !== null))), notes: res, spots: spots(groups) };
}

// The song's lyric lines as groups for spots(), each note's beat counted from its line's start.
function lineGroups(notes, res, beat) {
  const by = new Map();
  notes.forEach((n, k) => {
    if (!by.has(n.line)) by.set(n.line, { kind: 'line', n: n.line + 1, notes: [], beat, res: [], b0: n.b });
    const gr = by.get(n.line);
    gr.notes.push({ ...n, b: n.b - gr.b0 });
    gr.res.push(res[k]);
  });
  return [...by.values()];
}

// Tier 4: the whole song in time.
async function singSong(g, sg, notes, beat) {
  act({ title: sg.title, text: '', stage: true, words: true });
  let shown = -2;
  const stop = watch(() => {
    const b = (clock() - eng.songStart) / beat;
    let at = notes.findIndex((n) => b < n.b + n.d);
    if (at < 0) at = notes.length;
    const line = notes[Math.min(at, notes.length - 1)].line, key2 = `${line}:${at}`;
    if (key2 === shown) return;
    shown = key2;
    $('#actText').textContent = b < 0 ? `${Math.ceil(-b)}…` : '';
    $('#actBar').style.width = `${Math.max(0, Math.min(1, b / sg.beats)) * 100}%`;
  });
  try {
    const shift = notes[0].m - sg.notes[0].m;
    const backing = !(settings.kBacking ?? true) ? false : sg.chords ? chart(sg.chords, { meter: sg.meter, offset: sg.offset, shift })
      : harmonize(notes, sg.meter ? { meter: sg.meter, offset: sg.offset } : {});
    const res = await g(taped(song(notes, beat, { guide: guideOn(), backing, band: styleFor(sg, XMAS.has(sg.id)) })));
    res.forEach((x, k) => recordNote(stats, notes[k].m, x.score, x.cents));
    tally('songs');
    // Weighted by length: passing notes shorter than the detector's window would otherwise drag the score down.
    const sum = (f) => notes.reduce((a, n, k) => a + f(n, k), 0);
    return { ...finish({ id: tierId(sg.id, 4), title: sg.title }, sum((n, k) => n.d * res[k].score) / sum((n) => n.d), mean(res.map((x) => x.cents).filter((c) => c !== null))),
      notes: res, spots: spots(lineGroups(notes, res, beat)) };
  } finally { stop(); }
}

const LEVEL_NAME = ['', 'Easy', 'level|Medium', 'Hard'];
function songCard(sg, note = '') {
  const st = stats.lessons[tierId(sg.id, 4)], lv = songLevel(sg), next = nextTier(stats.lessons, sg.id);
  const rungs = h('span', { className: 'rungs' }, ...[1, 2, 3, 4].map((n) =>
    h('i', { className: stats.lessons[tierId(sg.id, n)]?.stars ? 'on' : n === next ? 'next' : '' })));
  return h('button', { className: 'match song split pick', onclick: () => run((g) => singAlong(g, sg)) },
    h('div', {}, h('b', {}, sg.title, h('span', { className: `lvl l${lv}` }, t(LEVEL_NAME[lv]))), h('small', {}, note || t(sg.note || sg.by)),
      h('small', { className: 'tiernext' }, rungs, [1, 2, 3, 4].every((n) => stats.lessons[tierId(sg.id, n)]?.stars) ? t('Sing it again') : t('Next: {title}', { title: t(TIER_NAME[next]) }))),
    h('div', { className: 'key' }, st ? '★'.repeat(st.stars) + '☆'.repeat(3 - st.stars) : '▶', h('small', {}, st ? t('best {pct}', { pct: pct(st.best) }) : '')));
}
const MOOD_NAME = { christmas: '🎄 Christmas', calm: '🌙 Calm', upbeat: '🎉 Upbeat', kids: '🧸 Kids', slovak: '🇸🇰 Slovak' };
const LEVELS = [[0, 'Any level'], [1, 'Easy'], [2, 'level|Medium'], [3, 'Hard']];
// Filters live in settings so the Songs tab opens the way you left it.
function songFilter() { return settings.songFilter ??= { mood: '', voice: '', level: 0, closed: [] }; }
function chip(label, on, onclick) { return h('button', { className: on ? 'on' : '', onclick }, label); }
// In Slovak, Slovak songs come first: their own section right after the picks, and first among the carols.
const skFirst = (list, of = (x) => x) => (lang === 'sk' ? [...list].sort((a, b) => of(b).id.startsWith('sk-') - of(a).id.startsWith('sk-')) : list);
if (lang === 'sk') document.querySelector('.songsec[data-sec="picks"]').after(document.querySelector('.songsec[data-sec="sk"]'));
function renderSongs() {
  const f = songFilter(), mine = voiceOf(settings.low, settings.high);
  $('#moodChips').replaceChildren(chip(t('All'), !f.mood, () => { f.mood = ''; renderSongs(); }),
    ...MOODS.map((m) => chip(t(MOOD_NAME[m]), f.mood === m, () => { f.mood = f.mood === m ? '' : m; renderSongs(); })));
  $('#levelChips').replaceChildren(...LEVELS.map(([lv, name]) => chip(t(name), f.level === lv, () => { f.level = lv; renderSongs(); })));
  const vp = $('#voicePick');
  vp.replaceChildren(h('option', { value: '' }, t('Any voice')),
    ...VOICE_TYPES.map((v) => h('option', { value: v.name, selected: f.voice === v.name }, `${t(v.name)}${v.name === mine ? ` · ${t('you')}` : ''}`)));
  vp.onchange = () => { f.voice = vp.value; renderSongs(); };
  const voice = VOICE_TYPES.find((v) => v.name === f.voice);
  const ok = (sg) => (!f.mood || songMoods(sg).includes(f.mood)) && (!f.level || songLevel(sg) === f.level) && (!voice || fitsVoice(sg, voice));
  const lists = {
    picks: ['#songPicks', skFirst(suggestSongs(settings.low, settings.high, stats.lessons), (x) => x.sg).filter(({ sg }) => ok(sg)).map(({ sg, fits }) =>
      songCard(sg, fits ? t('Fits your voice') : t('A little too wide for your voice: a stretch goal')))],
    xmas: ['#songXmas', skFirst(KARAOKE).filter((sg) => XMAS.has(sg.id) && ok(sg)).map((sg) => songCard(sg))],
    folk: ['#songFolk', KARAOKE.filter((sg) => !XMAS.has(sg.id) && !sg.cat && ok(sg)).map((sg) => songCard(sg))],
    classic: ['#songClassic', KARAOKE.filter((sg) => sg.cat === 'classic' && ok(sg)).map((sg) => songCard(sg))],
    sk: ['#songSk', KARAOKE.filter((sg) => (sg.cat === 'sk-kids' || sg.cat === 'sk-folk') && ok(sg)).map((sg) => songCard(sg))],
  };
  let total = 0;
  for (const [sec, [sel, cards]] of Object.entries(lists)) {
    const d = document.querySelector(`.songsec[data-sec="${sec}"]`);
    $(sel).replaceChildren(...cards);
    d.hidden = !cards.length;
    d.querySelector('.n').textContent = cards.length;
    d.open = !f.closed.includes(sec);
    d.ontoggle = () => { f.closed = f.closed.filter((x) => x !== sec).concat(d.open ? [] : [sec]); persist(); };
    if (sec !== 'picks') total += cards.length;
  }
  $('#songNone').hidden = total > 0;
  persist();
}

// ---------- range check ----------
function setRange(lo, hi) {
  Object.assign(settings, { low: lo, high: hi });
  delete settings.fresh;
  eng.view = { lo: lo - 3, hi: hi + 3 };
  kbStart = Math.floor(lo / 12) * 12;
  renderKeys();
  persist();
}

function rangeCheck() {
  run(async (g) => {
    act({ title: t('Range check'), text: t('Getting the microphone ready…') });
    await g(micReady());
    const found = {};
    for (const [key, text] of [['lo', 'Sing down to your lowest comfortable note and hold it for a second. Try a few times, going a little lower each time.'],
      ['hi', 'Now your highest comfortable note: no straining, no shouting. Hold it for a second.']]) {
      act({ title: t('Range check'), step: key === 'lo' ? '1/2' : '2/2', stage: true, text: t(text) });
      let hold = null;
      const stop = watch((at) => {
        const c = eng.current;
        if (c === null) { hold = null; return; }
        if (!hold || Math.abs(c - hold.m) > 0.5) { hold = { m: c, since: at }; return; }
        if (at - hold.since > 0.5) { // held half a second: count it
          const r = Math.round(hold.m);
          found[key] = key === 'lo' ? Math.min(found.lo ?? r, r) : Math.max(found.hi ?? r, r);
          $('#actTimer').textContent = t(key === 'lo' ? 'Lowest so far: {note}' : 'Highest so far: {note}', { note: midiName(found[key]) });
        }
      });
      await g(buttons(t('Got it')));
      stop();
    }
    const ok = found.lo != null && found.hi != null && found.hi - found.lo >= 7;
    if (ok) setRange(found.lo, found.hi);
    act({ title: t('Range check'), progress: 1, text: ok ? t('Your range: {lo} to {hi}. That sounds like a {voice}. Exercises now fit it.', { lo: midiName(found.lo), hi: midiName(found.hi), voice: t(voiceOf(found.lo, found.hi)).toLowerCase() })
      : t("I couldn't hear both ends clearly (they need to be at least a fifth apart). Try again, or pick your voice type:") });
    $('#actQuiz').append(...VOICES.map(([name, lo, hi]) => h('button', { onclick: () => { setRange(lo, hi); $('#actText').textContent = t('Saved: {name}, {lo} to {hi}.', { name: t(name), lo: midiName(lo), hi: midiName(hi) }); } }, `${t(name)} ${midiName(lo)}–${midiName(hi)}`)));
    if (ok) gain(10);
    const c = await g(buttons(...(ok ? [] : [t('Try again')]), t('See my voice type'), t('Done'))) + (ok ? 1 : 0);
    if (c === 0) { closeAct(); rangeCheck(); } else if (c === 1) { closeAct(); goTab('voice'); }
  });
}

// ---------- free practice ----------
// Notes you miss get picked more: weight 1.2 minus your average score on that note.
function pickNote() {
  const ms = [];
  for (let m = settings.low; m <= settings.high; m++) {
    const [sum, n] = stats.notes[m] ?? [0.5, 1];
    ms.push([m, Math.max(0.2, 1.2 - sum / n)]);
  }
  let r = Math.random() * ms.reduce((s, x) => s + x[1], 0);
  return ms.find((x) => (r -= x[1]) < 0)?.[0] ?? settings.low;
}

function freePractice(title, makeRounds) {
  run(async (g) => {
    eng.tol = tolFor(25);
    const rs = makeRounds(), scores = [], groups = [];
    if (!rs.length) { act({ title, text: t('Your range is too small for this one: pick a shorter pattern.') }); await g(buttons(t('OK'))); return; }
    for (const [i, r] of rs.entries()) {
      act({ title, step: `${i + 1}/${rs.length}`, stage: true, progress: i / rs.length, text: t('Listen, then sing: {notes}', { notes: r.notes.map(midiName).join(' ') }) });
      const res = await g(taped(phrase(r.notes, r.beat, { listen: r.listen })));
      res.forEach((x, k) => { scores.push(x.score); recordNote(stats, r.notes[k], x.score, x.cents); });
      groups.push(roundGroup(i, r, res));
    }
    const avg = mean(scores), xp = gain(Math.round(avg * 50));
    act({ title, progress: 1, text: t('{pct} in tune.', { pct: pct(avg) }) });
    $('#actBig').textContent = `+${xp} XP`;
    $('#actResult').append(spotList(spots(groups)), playRow(), ...badgeList(checkBadges()));
    await g(buttons(t('Done')));
  });
}

const PATTERNS = [
  ['Three notes 1-2-3-2-1', [0, 2, 4, 2, 0]],
  ['Five-note scale', [0, 2, 4, 5, 7, 5, 4, 2, 0]],
  ['Arpeggio 1-3-5-8-5-3-1', [0, 4, 7, 12, 7, 4, 0]],
  ['Thirds 1-3-2-4-3-5-4-2-1', [0, 4, 2, 5, 4, 7, 5, 2, 0]],
  ['Minor five', [0, 2, 3, 5, 7, 5, 3, 2, 0]],
  ['Octave and down', [0, 12, 11, 9, 7, 5, 4, 2, 0]],
];
PATTERNS.forEach(([name], i) => $('#pattern').add(new Option(t(name), i)));
$('#weakGo').onclick = () => freePractice(t('Weak-note drill'), () => Array.from({ length: 10 }, () => ({ notes: [pickNote()], beat: 1.8, listen: true })));
$('#warmGo').onclick = () => {
  const pat = PATTERNS[$('#pattern').value][1], beat = +$('#tempo').value, listen = $('#listenFirst').checked;
  freePractice(t('Warm-up'), () => scaleRounds(pat, settings.low, settings.high, beat, listen));
};
$('#rangeGo').onclick = rangeCheck;
$('#rangeNudgeBtn').onclick = rangeCheck;

// ---------- keyboard ----------
let kbStart = Math.floor(settings.low / 12) * 12;
function renderKeys() {
  const notes = Array.from({ length: 25 }, (_, i) => kbStart + i), whites = notes.filter((m) => !isBlack(m)), w = 100 / whites.length;
  $('#keys').replaceChildren(...notes.map((m) => {
    const k = h('button', { className: `${isBlack(m) ? 'b' : 'w'}${m === tunerTarget ? ' target' : ''}`, onpointerdown: () => { if (eng.ctx) tone(m, now(), 1.2); setTarget(m); } }, m % 12 === 0 ? midiName(m) : '');
    k.dataset.m = m;
    k.setAttribute('aria-label', midiName(m));
    if (isBlack(m)) { k.style.left = `${whites.filter((x) => x < m).length * w - w * 0.3}%`; k.style.width = `${w * 0.6}%`; }
    return k;
  }));
}
// The tuner's target: a tapped key, until it is tapped again. The line under the tuner says how far off you are.
let tunerTarget = null;
function setTarget(m) {
  tunerTarget = m === tunerTarget ? null : m;
  document.querySelectorAll('#keys .target').forEach((k) => k.classList.remove('target'));
  if (tunerTarget !== null) document.querySelector(`#keys [data-m="${m}"]`)?.classList.add('target');
}
eng.onFrame.add(() => {
  const el = $('#tgt'), on = tunerTarget !== null && $('#act').hidden;
  el.hidden = !on;
  if (!on) return;
  const note = midiName(tunerTarget), c = eng.listening ? null : eng.current;
  if (c === null) { el.className = ''; el.textContent = t('🎯 {note}: sing it', { note }); return; }
  const gap = tunerGap(c, tunerTarget, eng.tol);
  el.className = gap.dir === 'ok' ? 'ok' : gap.cents <= 2 * eng.tol ? 'near' : 'far';
  el.textContent = gap.dir === 'ok' ? t('🎯 {note} · ✓ in tune', { note })
    : gap.steps ? tn(gap.steps, gap.dir === 'up' ? '🎯 {note} · {n} half step low: go up' : '🎯 {note} · {n} half step high: go down',
      gap.dir === 'up' ? '🎯 {note} · {n} half steps low: go up' : '🎯 {note} · {n} half steps high: go down', { note })
      : t(gap.dir === 'up' ? '🎯 {note} · {c}¢ flat: go up' : '🎯 {note} · {c}¢ sharp: go down', { note, c: gap.cents });
});
$('#kbDown').onclick = () => { kbStart = Math.max(24, kbStart - 12); renderKeys(); };
$('#kbUp').onclick = () => { kbStart = Math.min(84, kbStart + 12); renderKeys(); };

// ---------- screens ----------
const stepName = (s) => {
  if (s.name) return t(s.name);
  const l = lessonById(s.id);
  return t(l.kind === 'quiz' ? 'Ear {id}: {title}' : 'Lesson {id}: {title}', { id: l.id, title: t(l.title) });
};

function renderHud() {
  const lv = levelOf(stats.xp), tier = tierOf(lv.level);
  $('#hudTier').textContent = tier.icon;
  $('#hudLvl').textContent = t('Lv {n}', { n: lv.level });
  $('#hudBar').style.width = `${((stats.xp - lv.from) / (lv.to - lv.from)) * 100}%`;
  $('#hudBar').style.background = tier.color;
  $('#hudXp').textContent = `${num(stats.xp)} XP`;
  $('#hudDiff').textContent = t(DIFFICULTY[diff()].name);
  document.querySelectorAll('#diffPick button').forEach((b) => { b.classList.toggle('on', b.dataset.diff === diff()); b.setAttribute('aria-pressed', b.dataset.diff === diff()); });
  $('#diffAbout').textContent = t(DIFFICULTY[diff()].about);
}
function setDiff(d) {
  settings.diff = d;
  persist();
  renderHud();
}
$('#hudDiff').onclick = () => { goTab('home'); $('#diffPick').scrollIntoView({ block: 'center', behavior: 'smooth' }); };
$('#diffPick').replaceChildren(...Object.entries(DIFFICULTY).map(([k, d]) => {
  const b = h('button', { onclick: () => setDiff(k) }, t(d.name));
  b.dataset.diff = k;
  return b;
}));

let greeted = false;
function greet(today, st) {
  if (greeted) return;
  greeted = true;
  // A streak that ended yesterday: the one that ran up to the day before.
  const before = new Date(); before.setDate(before.getDate() - 2);
  const lost = st ? 0 : streak(stats, before);
  const msg = frozeNow && st ? tn(st, 'A streak freeze saved your {n}-day streak!', 'A streak freeze saved your {n}-day streak!')
    : today >= GOAL ? t('Goal done! Sing a carol just for fun?') : st ? tn(st, "{n}-day streak! Let's keep it going.", "{n}-day streak! Let's keep it going.")
    : lost > 1 ? tn(lost, "Your {n}-day streak ended. Let's start a new one today!", "Your {n}-day streak ended. Let's start a new one today!")
    : t(FESTIVE ? "Hi, I'm Kiko! Let's sing some carols." : "Hi, I'm Kiko! Ready to sing?");
  setTimeout(() => {
    if (lost > 1) $('#homeKiko').setAttribute('mood', 'sad');
    else if (frozeNow) $('#homeKiko').setAttribute('mood', 'happy');
    $('#homeKiko').say(msg, 4000); setTimeout(() => $('#homeKiko').setAttribute('mood', 'idle'), 4000);
  }, 700);
}
function renderHome() {
  const lv = levelOf(stats.xp), today = day(stats).xp ?? 0, st = streak(stats), tier = tierOf(lv.level);
  if (!$('#start') || $('#start').hidden) greet(today, st);
  $('#title').textContent = t(lv.title);
  $('#xpbar').style.width = `${((stats.xp - lv.from) / (lv.to - lv.from)) * 100}%`;
  $('#xptext').textContent = `${t('Level {level} · {icon} {tier}', { level: lv.level, icon: tier.icon, tier: t(tier.name) })} · ${t('{n} XP to level {level}', { n: num(lv.to - stats.xp), level: lv.level + 1 })}`;
  $('#flame').textContent = tn(st, '🔥 {n} day', '🔥 {n} days');
  const fz = freezes(stats);
  $('#freezes').textContent = fz ? tn(fz, '🧊 ×{n} streak freeze', '🧊 ×{n} streak freezes') : t('🧊 Earn a streak freeze every 7 days in a row');
  $('#goalnum').textContent = `${Math.min(today, GOAL)} / ${GOAL}`;
  $('#goalbar').style.width = `${Math.min(1, today / GOAL) * 100}%`;
  const qs = dailyQuests(iso()), d = day(stats);
  $('#quests').replaceChildren(...qs.map((q) => {
    const v = Math.min(q.of(d), q.goal), ok = v >= q.goal;
    return h('div', { className: `quest${ok ? ' ok' : ''}` }, h('span', {}, ok ? '✅' : '🎯'),
      h('div', {}, h('b', {}, t(q.text)), h('div', { className: 'bar' }, h('div', { style: `width:${(v / q.goal) * 100}%` }))),
      h('small', {}, q.show ? q.show(v) : `${v} / ${q.goal}`));
  }));
  const allDone = questsDone(qs, d);
  $('#chest').replaceChildren(d.chest ? h('p', { className: 'hint' }, t('🎉 Chest opened. New quests tomorrow!'))
    : allDone ? h('button', { className: 'go', onclick: () => { d.chest = true; const n = gain(CHEST_XP); toast(t('🎁 +{n} XP from the chest!', { n })); confetti(); fanfare(); persist(); render(); } }, t('🎁 Open your chest'))
    : h('p', { className: 'hint' }, t('🎁 Finish all three for a chest worth +{n} XP', { n: CHEST_XP })));
  $('#goaltext').textContent = t(today >= GOAL ? 'Daily goal reached. See you tomorrow!' : 'One session reaches the daily goal and keeps your streak alive.');
  $('#rangeNudge').hidden = !settings.fresh;
  $('#setupNudge').hidden = !!settings.setupDone;
  $('#planList').replaceChildren(...dailyPlan(stats.lessons).map((s) => h('li', {}, stepName(s))));
  const next = nextLesson(stats.lessons, (l) => l.kind !== 'quiz');
  $('#continueBtn').textContent = t('Course: {id} {title} →', { id: next.id, title: t(next.title) });
  $('#continueBtn').onclick = () => openLesson(next);
}

const UNIT_COLORS = ['#7c7cff', '#2bb5a0', '#e0a52b', '#e0607e', '#e07b39', '#3d9be0', '#a06bff'];
const KIND_ICON = { match: '🎵', sustain: '🎯', pattern: '🪜', melody: '🧠', quiz: '👂' };
const SWING = [0, 52, 78, 52, 0, -52, -78, -52]; // the path's sideways offsets, in px
// Each unit's Kiko does one thing that fits it, as on Duolingo's path: show is a mood held a while, act a one-shot move.
const UNIT_KIKO = {
  u1: { act: 'wave' }, // hello at the start
  u2: { act: 'dance' }, // side steps
  u3: { act: 'hop', reps: 2 }, // leaps
  u4: { show: 'sing' }, // long held notes
  u5: { show: 'think', act: 'nod' }, // recalls the tune, then got it
  u6: { act: 'tilt' }, // an ear turned to listen
  u7: { act: 'cheer' }, // mastery
};
const stillMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
// mascot.js already skips drawing off-screen birds; this only keeps their moves for when they can be seen.
const kikoSeen = new IntersectionObserver((es) => es.forEach((e) => { e.target.onScreen = e.isIntersecting; }));
async function unitKiko(b, beat) {
  b.setAttribute('calm', ''); // its own move only, no random habits
  if (stillMotion()) { b.setAttribute('mood', beat.show ?? 'idle'); return; }
  kikoSeen.observe(b);
  for (;;) {
    await wait(2500 + Math.random() * 4000);
    if (!b.isConnected) break; // the path was redrawn
    if (!b.onScreen || document.hidden || stillMotion()) continue;
    if (beat.show) { b.setAttribute('mood', beat.show); await wait(3400); }
    for (let i = 0; i < (beat.reps ?? 1) && beat.act; i++) await b.play(beat.act);
    if (beat.show) b.setAttribute('mood', 'idle');
  }
  kikoSeen.unobserve(b);
}
// One carol per unit as its checkpoint, easier carols first.
const checkpoints = () => {
  // Slovak checkpoints in Slovak, as long as there are enough Slovak carols for every unit.
  const all = KARAOKE.filter((s) => XMAS.has(s.id)), sk = all.filter((s) => s.id.startsWith('sk-'));
  const carols = (lang === 'sk' && sk.length >= UNITS.length ? sk : all).sort((a, b) => songLevel(a) - songLevel(b));
  return UNITS.map((_, i) => carols[Math.round((i * (carols.length - 1)) / (UNITS.length - 1))]);
};
function renderCourse() {
  const next = nextLesson(stats.lessons, (l) => l.kind !== 'quiz'), cps = checkpoints();
  let k = 0;
  $('#units').replaceChildren(...UNITS.map((u, ui) => {
    const got = u.lessons.reduce((s, l) => s + (stats.lessons[l.id]?.stars ?? 0), 0), color = UNIT_COLORS[ui % UNIT_COLORS.length];
    const node = (cls, icon, label, onclick, disabled = false) => {
      const x = SWING[k++ % SWING.length]; // labels go on the side with more room
      const b = h('button', { className: `node ${cls}${x > 0 ? ' flip' : ''}`, onclick, disabled, title: label, style: `--x:${x}px;--uc:${color}` }, h('span', {}, icon));
      b.dataset.x = x;
      return b;
    };
    const cp = cps[ui], cpDone = stats.lessons[`song:${cp.id}`]?.stars;
    const nodes = u.lessons.map((l) => {
      const open = unlocked(l.id, stats.lessons), s = stats.lessons[l.id]?.stars ?? 0;
      const n = node(`${l === next ? 'next' : ''}${s ? ' done' : ''}`, open ? (s ? '★' : KIND_ICON[l.kind] ?? '🎵') : '🔒', lessonTitle(l), () => openLesson(l), !open);
      n.append(h('em', {}, t(l.title)));
      if (s) n.append(h('i', {}, '★'.repeat(s)));
      if (l === next) n.prepend(h('b', { className: 'start' }, t('START')), pip(60, 'idle'));
      return n;
    });
    nodes.push((() => {
      const open = u.lessons.every((l) => stats.lessons[l.id]?.stars);
      const n = node(`checkpoint${cpDone ? ' done' : ''}`, cpDone ? '🏆' : open ? '🎄' : '🔒', open ? t('Sing along: {title}', { title: cp.title }) : t('Finish all lessons of this unit first.'), () => run((g) => singAlong(g, cp)), !open);
      n.append(h('em', {}, t('Checkpoint: {title}', { title: cp.title })));
      return n;
    })());
    // The unit's Kiko stands left of the last centred node, where its label leaves the most room and the
    // banner above is far. In the current unit the Kiko by the next lesson takes the move, so two never crowd.
    const here = nodes.find((n) => n.querySelector('kiko-bird'))?.querySelector('kiko-bird');
    const spot = nodes.findLast((n) => n.dataset.x === '0'), beat = UNIT_KIKO[u.id];
    if (beat && here) unitKiko(here, beat);
    else if (beat && spot) {
      const b = pip(innerWidth < 360 ? 76 : 100, 'idle');
      b.classList.add('deco');
      b.setAttribute('aria-hidden', 'true');
      spot.append(b);
      unitKiko(b, beat);
    }
    return h('div', { className: 'unit' },
      h('div', { className: 'unit-banner', style: `--uc:${color}` }, h('small', {}, t('Unit {n}', { n: ui + 1 })), h('b', {}, `${u.icon} ${t(u.title)}`), h('span', {}, `★ ${got} / ${u.lessons.length * 3}`)),
      h('div', { className: 'path' }, ...nodes));
  }));
}

// One-series line chart with a hover readout, and its numbers in a table.
function lineChart(title, pts, fmt, sub) {
  const box = h('div', { className: 'card chart' });
  box.append(h('div', { className: 'chart-head' }, h('span', {}, title), h('b', {}, pts.length ? fmt(pts.at(-1).v) : '–')), h('div', { className: 'hint' }, sub));
  if (pts.length < 2) { box.append(h('p', { className: 'hint' }, t(pts.length ? 'One more session to draw a trend.' : 'No data yet.'))); return box; }
  const W = 320, H = 120, L = 34, R = 10, T = 8, B = 18, vs = pts.map((p) => p.v);
  let lo = Math.min(...vs), hi = Math.max(...vs);
  if (hi - lo < 1e-9) { lo -= 1; hi += 1; }
  const x = (i) => L + (i * (W - L - R)) / (pts.length - 1), y = (v) => T + (1 - (v - lo) / (hi - lo)) * (H - T - B);
  const d = pts.map((p, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(p.v).toFixed(1)}`).join('');
  box.insertAdjacentHTML('beforeend', `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${title}">
    <line x1="${L}" x2="${W - R}" y1="${y(hi)}" y2="${y(hi)}" stroke="#252b38"/><line x1="${L}" x2="${W - R}" y1="${y(lo)}" y2="${y(lo)}" stroke="#252b38"/>
    <text x="${L - 4}" y="${y(hi) + 3}" text-anchor="end">${fmt(hi)}</text><text x="${L - 4}" y="${y(lo) + 3}" text-anchor="end">${fmt(lo)}</text>
    <text x="${L}" y="${H - 4}">${pts[0].label}</text><text x="${W - R}" y="${H - 4}" text-anchor="end">${pts.at(-1).label}</text>
    <path d="${d}" fill="none" stroke="#7c7cff" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>
    <circle cx="${x(pts.length - 1)}" cy="${y(pts.at(-1).v)}" r="4" fill="#7c7cff" stroke="#141821" stroke-width="2"/>
    <line class="cross" y1="${T}" y2="${H - B}" stroke="#5d6477" visibility="hidden"/>
    <circle class="hov" r="4" fill="#7c7cff" stroke="#141821" stroke-width="2" visibility="hidden"/>
    <rect x="0" y="0" width="${W}" height="${H}" fill="transparent"/></svg>`);
  const svg = box.querySelector('svg'), cross = svg.querySelector('.cross'), hov = svg.querySelector('.hov'), tip = h('div', { className: 'tip', hidden: true });
  box.append(tip);
  svg.onpointermove = (e) => {
    const r = svg.getBoundingClientRect(), sx = ((e.clientX - r.left) / r.width) * W;
    const i = Math.max(0, Math.min(pts.length - 1, Math.round(((sx - L) / (W - L - R)) * (pts.length - 1))));
    for (const el of [cross, hov]) el.setAttribute('visibility', 'visible');
    cross.setAttribute('x1', x(i)); cross.setAttribute('x2', x(i));
    hov.setAttribute('cx', x(i)); hov.setAttribute('cy', y(pts[i].v));
    tip.hidden = false;
    tip.textContent = `${pts[i].label}: ${fmt(pts[i].v)}`;
    tip.style.left = `${(x(i) / W) * r.width + svg.offsetLeft}px`;
    tip.style.top = `${(y(pts[i].v) / H) * r.height + svg.offsetTop}px`;
  };
  svg.onpointerleave = () => { for (const el of [cross, hov]) el.setAttribute('visibility', 'hidden'); tip.hidden = true; };
  box.append(h('details', {}, h('summary', {}, t('Numbers')), h('table', {}, ...pts.map((p) => h('tr', {}, h('td', {}, p.label), h('td', {}, fmt(p.v)))))));
  return box;
}

// ---------- voice page ----------
const eyebrow = (t) => h('div', { className: 'eyebrow' }, t);
const range = (a, b) => `${midiName(a)}–${midiName(b)}`;

// A keyboard with your range lit and the usual range of your voice type shaded behind it.
function piano(lo, hi, vt) {
  const from = Math.min(36, Math.floor(Math.min(lo, vt.lo) / 12) * 12), to = Math.max(84, Math.ceil((Math.max(hi, vt.hi) + 1) / 12) * 12);
  const notes = Array.from({ length: to - from + 1 }, (_, i) => from + i), whites = notes.filter((m) => !isBlack(m)), w = 100 / whites.length;
  const keys = notes.map((m) => {
    const cls = `${isBlack(m) ? 'b' : 'w'}${m >= lo && m <= hi ? ' you' : m >= vt.lo && m <= vt.hi ? ' typ' : ''}`;
    const k = h('i', { className: cls, title: midiName(m) });
    if (isBlack(m)) k.style.cssText = `left:${whites.filter((x) => x < m).length * w - w * 0.32}%;width:${w * 0.64}%`;
    return k;
  });
  const axis = whites.map((m, i) => (m % 12 === 0 ? h('span', { style: `left:${(i + 0.5) * w}%` }, midiName(m)) : null)).filter(Boolean);
  return [h('div', { className: 'piano' }, ...keys), h('div', { className: 'piano-axis' }, ...axis),
    h('div', { className: 'legend' }, h('span', {}, h('i', { style: 'background:var(--accent)' }), t('Your range')), h('span', {}, h('i', { style: 'background:#8f95a8' }), t('Typical {low} range', { low: t(vt.name).toLowerCase() })))];
}

// One singer: their range in grey and yours in the accent colour, on a scale shared by the whole list.
function matches(list, lo, hi) {
  const min = Math.min(lo, ...list.map((r) => r[1])) - 1, max = Math.max(hi, ...list.map((r) => r[2])) + 1, x = (m) => ((m - min) / (max - min)) * 100;
  const bar = (cls, a, b) => h('i', { className: cls, style: `left:${x(a)}%;width:${x(b) - x(a)}%` });
  return list.map(([name, a, b]) => h('div', { className: 'match' },
    h('div', { className: 'split' }, h('b', {}, name), h('span', {}, range(a, b))),
    h('div', { className: 'track' }, bar('them', a, b)), h('div', { className: 'track' }, bar('me', lo, hi))));
}

function songList(lo, hi) {
  const fits = SONGS.map((sg) => ({ sg, fit: songFit(lo, hi, sg[2], sg[3]) })).filter((x) => x.fit)
    .sort((p, q) => Math.abs(p.fit.key) - Math.abs(q.fit.key) || Math.abs(p.fit.octave) - Math.abs(q.fit.octave));
  const stretch = SONGS.filter((sg) => !songFit(lo, hi, sg[2], sg[3])).map((sg) => ({ sg, need: sg[3] - sg[2] - (hi - lo) })).sort((p, q) => p.need - q.need).slice(0, 3);
  // "Original key" or "Up 2"; the details go on the small line under it.
  const keyText = ({ key }) => (key === 0 ? t('Original key') : key > 0 ? tn(key, 'Up {n} half step', 'Up {n} half steps') : tn(-key, 'Down {n} half step', 'Down {n} half steps'));
  const keyNote = ({ octave }, a, b) => [octave > 0 ? t('octave up') : octave < 0 ? t('octave down') : '', range(a, b)].filter(Boolean).join(' · ');
  return [
    ...(fits.length ? fits.map(({ sg: [title, artist, a, b], fit }) => h('div', { className: 'match song split' },
      h('div', {}, h('b', {}, title), h('div', { className: 'hint' }, artist)), h('div', { className: 'key' }, keyText(fit), h('small', {}, keyNote(fit, a, b)))))
      : [h('p', { className: 'hint' }, t('None of the songs I have data for fits yet. Widen your range with the Sirens and the course.'))]),
    ...(stretch.length ? [eyebrow(t('Stretch goals')), ...stretch.map(({ sg: [title, artist, a, b], need }) => h('div', { className: 'match song split' },
      h('div', {}, h('b', {}, title), h('div', { className: 'hint' }, artist)), h('div', { className: 'key' }, `+${need}`, h('small', {}, `${tn(need, 'half step more', 'half steps more')} · ${range(a, b)}`))))] : []),
  ];
}

// All seven voice types, the typical untrained ranges, and you, on one note axis.
function typeChart(lo, hi, mine) {
  const rows = [...[...VOICE_TYPES].reverse().map((v) => [t(v.name), v.lo, v.hi, v.name === mine ? 'mine' : '']),
    ...TYPICAL.map(([n, a, b]) => [t(n), a, b, 'typical']), ...(mine ? [[t('You'), lo, hi, 'you']] : [])];
  const min = Math.min(40, lo) - 1, max = Math.max(84, hi) + 1, x = (m) => ((m - min) / (max - min)) * 100;
  const grid = [];
  for (let c = Math.ceil(min / 12) * 12; c <= max; c += 12) grid.push(h('span', { style: `left:${x(c)}%` }, h('b', {}, c === 60 ? t('C4 · middle C') : midiName(c))));
  return h('div', { className: 'types' }, h('div', { className: 'type-grid' }, ...grid),
    ...rows.map(([name, a, b, cls]) => h('div', { className: `type-row ${cls}` },
      h('label', { style: `left:min(${x(a)}%, 52%)` }, name, h('small', {}, range(a, b))),
      h('i', { style: `left:${x(a)}%;width:${x(b) - x(a)}%` }))),
    h('div', { className: 'types-pad' }));
}

function renderVoice() {
  const lo = settings.low, hi = settings.high, vt = voiceType(lo, hi), span = hi - lo, known = !settings.fresh;
  const singerSrc = h('p', { className: 'small' }, t('Singer ranges are full reported ranges, falsetto and whistle notes included, from '),
    h('a', { href: 'https://vocalcheck.io/celebrity-vocal-ranges/', target: '_blank', rel: 'noopener' }, 'vocalcheck.io'), t('. Their songs use far less.'));
  const inside = containingSingers(lo, hi);
  $('#voice').replaceChildren(
    eyebrow(t('Your voice type')),
    ...(known ? [
      h('div', { className: 'hero' }, t('You are a {name}', { name: t(vt.name), low: t(vt.name).toLowerCase() })),
      h('p', { className: 'lede' }, t(vt.about)),
      h('div', { className: 'card lohi' },
        h('div', {}, h('small', {}, t('Lowest')), h('b', {}, midiName(lo))),
        h('div', { className: 'mid' }, t('{n} octaves', { n: num(span / 12, 1) })),
        h('div', {}, h('small', {}, t('Highest')), h('b', {}, midiName(hi)))),
      eyebrow(t('Your range on the piano')),
      h('div', { className: 'card' }, ...piano(lo, hi, vt)),
      h('div', { className: 'card' },
        eyebrow(t('Closest to your range')), h('p', { className: 'hint' }, t('Singers whose range is most like yours.')), ...matches(closestSingers(lo, hi), lo, hi),
        ...(inside.length ? [eyebrow(t('Your range fits inside')), h('p', { className: 'hint' }, t('Every note you can sing is within their range.')), ...matches(inside, lo, hi)] : []),
        singerSrc),
      h('div', { className: 'card' },
        eyebrow(t('Songs that fit your range')), h('p', { className: 'hint' }, t('Each fits between your lowest and highest note, in the key shown.')), ...songList(lo, hi),
        h('p', { className: 'small' }, t('Song ranges are the lowest and highest sung notes of the recording, from sheet music via '),
          h('a', { href: 'https://findkaraoke.net/karaoke-song-list', target: '_blank', rel: 'noopener' }, 'findkaraoke.net'), '.')),
      h('button', { className: 'big ghost', onclick: rangeCheck }, t('Redo the range check')),
    ] : [
      h('div', { className: 'hero' }, t('Find your voice')),
      h('p', { className: 'lede' }, t('Sing your lowest and highest comfortable notes. In a minute you will know your voice type, which singers share your range, and which songs fit you.')),
      h('button', { className: 'go big', onclick: rangeCheck }, t('Check my range')),
    ]),
    eyebrow(t('The seven voice types')),
    h('div', { className: 'card' }, typeChart(lo, hi, known ? vt.name : null),
      h('p', { className: 'small' }, t('Standard comfortable ranges. Trained singers often reach a few half steps beyond them.'))),
    h('div', { className: 'card' }, ...VOICE_TYPES.map((v) => h('div', { className: `vt${known && v.name === vt.name ? ' mine' : ''}` },
      h('div', { className: 'split' }, h('b', {}, t(v.name) + (known && v.name === vt.name ? t(' · you') : '')), h('span', {}, `${range(v.lo, v.hi)} · ${t(v.who)}`)),
      h('p', { className: 'hint' }, t(v.about)), h('p', { className: 'small' }, t('Famous: {famous}', { famous: t(v.famous) }))))),
  );
}

function renderProgress() {
  const lv = levelOf(stats.xp), totalStars = LESSONS.reduce((s, l) => s + (stats.lessons[l.id]?.stars ?? 0), 0);
  const minutes = Math.ceil(Object.values(stats.days).reduce((s, d) => s + (d.sec ?? 0), 0) / 60);
  const breathBest = Math.max(0, ...stats.breath.map((b) => b[1]));
  const tile = (v, label) => h('div', { className: 'tile' }, h('b', {}, v), h('span', {}, label));
  const tierNow = tierOf(lv.level);
  $('#tiers').replaceChildren(...TIERS.map((tier) => h('div', { className: `tier${tier === tierNow ? ' on' : ''}${lv.level < tier.from ? ' locked' : ''}`, style: `--tc:${tier.color}` },
    h('span', {}, tier.icon), h('b', {}, t(tier.name)), h('small', {}, `${t('Lv {n}', { n: tier.from })}+`), h('small', {}, `${num(levelXP(tier.from))} XP`))));
  const st = streak(stats);
  $('#tiles').replaceChildren(
    tile(t('Lv {n}', { n: lv.level }), t(lv.title)), tile(num(stats.xp), t('XP in total')), tile(`🔥 ${st}`, tn(st, 'day streak · best {best}', 'day streak · best {best}', { best: bestStreak(stats) })),
    tile(`★ ${totalStars}`, t('of {n} stars', { n: LESSONS.length * 3 })), tile(num(minutes), tn(minutes, 'minute sung', 'minutes sung')), tile(breathBest ? `${num(breathBest, 1)} s` : '–', t('longest hiss')),
  );
  const short = (k) => date(k, { day: 'numeric', month: 'short' });
  const days = Object.entries(stats.days).sort(([a], [b]) => a.localeCompare(b));
  $('#charts').replaceChildren(
    lineChart(t('In tune'), days.filter(([, d]) => d.n).map(([k, d]) => ({ label: short(k), v: d.sum / d.n })), pct, t("Share of each day's notes sung in tune. Higher is better.")),
    lineChart(t('Pitch error'), days.filter(([, d]) => d.cn).map(([k, d]) => ({ label: short(k), v: d.cents / d.cn })), (v) => `${Math.round(v)}¢`, t('Average distance from the target note. Lower is better.')),
    lineChart(t('Breath'), stats.breath.map(([k, v]) => ({ label: short(k), v })), (v) => `${num(v, 1)} s`, t('Length of the "sss" hiss in each session.')),
    lineChart(t('Siren range'), stats.ranges.map(([k, lo, hi]) => ({ label: short(k), v: hi - lo })), (v) => tn(Math.round(v), '{n} half step', '{n} half steps'), t('Half steps covered by your sirens.')),
  );
  $('#notemap').replaceChildren(...Array.from({ length: settings.high - settings.low + 1 }, (_, i) => {
    const m = settings.low + i, r = stats.notes[m], cell = h('div', {}, midiName(m), h('br'), r ? pct(r[0] / r[1]) : '–');
    if (r) { const a = r[0] / r[1]; cell.style.background = `color-mix(in oklab, #1f2240, #c4c3ff ${Math.round(a * 100)}%)`; cell.style.color = a > 0.55 ? '#0b1220' : '#e8eaf0'; }
    return cell;
  }));
  const facts = { streak: streak(stats), span: settings.high - settings.low, level: levelOf(stats.xp).level };
  $('#badges').replaceChildren(...BADGES.map((b) => {
    const k = badgeTier(b, stats, facts), v = b.value(stats, facts), next = b.steps[k], tier = TIERS[k - 1];
    const from = k ? b.steps[k - 1] : 0, prog = next === undefined ? 1 : Math.max(0, Math.min(1, (v - from) / (next - from)));
    return h('div', { className: `badge${k ? '' : ' locked'}`, style: tier ? `--tier:${tier.color}` : '' },
      h('i', {}, b.icon), h('b', {}, k ? badgeName(b, k) : t(b.name)),
      h('span', { className: 'pips' }, ...TIERS.map((x, j) => h('span', { className: j < k ? 'on' : '', style: `--c:${x.color}` }))),
      next === undefined ? t('Diamond: the top tier.') : t('{tier}: {goal}', { tier: t(TIERS[k].name), goal: b.one ? tn(next, b.one, b.desc) : t(b.desc, { n: num(next) }) }),
      h('span', { className: 'bar' }, h('span', { style: `width:${prog * 100}%` })));
  }));
  $('#rangeNow').textContent = t('Now: {lo} to {hi} ({voice}).', { lo: midiName(settings.low), hi: midiName(settings.high), voice: t(voiceOf(settings.low, settings.high)) });
  document.querySelectorAll('#langPick button').forEach((b) => b.classList.toggle('on', b.dataset.lang === lang));
}

// ---------- sync and backup ----------
// Merges another device's progress into this one in place and returns what it brought.
// DEVICE_KEYS (microphone calibration, sound delay) always stay this device's own.
function mergeIn(other) {
  if (readOnly) throw new NewerData('this save is from a newer app');
  const before = structuredClone(stats), range = [settings.low, settings.high];
  const st = mergeStats(stats, other.stats), se = mergeSettings(settings, other.settings);
  for (const k of Object.keys(stats)) delete stats[k];
  for (const k of Object.keys(settings)) delete settings[k];
  Object.assign(stats, st); Object.assign(settings, se);
  if (settings.low !== range[0] || settings.high !== range[1]) setRange(settings.low, settings.high);
  persist(); render();
  const m = mergeSummary(before, stats);
  return m.xp || m.lessons || m.days ? t('Merged: +{xp} XP, lessons: {lessons}, days: {days}.', m) : t('Already in sync: nothing new to merge.');
}
async function syncFrom(code) {
  let msg;
  try { msg = `${mergeIn(await decodeSync(code))} ${t('Now send your progress back from this device so both match.')}`; }
  catch (e) { msg = e instanceof NewerData ? newerMsg() : t('That is not a valid Sing sync link. Nothing was changed.'); }
  $('#syncMsg').textContent = msg;
  toast(msg);
}
$('#syncSend').onclick = async () => {
  persist();
  const url = `${location.origin}${location.pathname}#sync=${await encodeSync(stats, settings)}`;
  // Phones get the share sheet (AirDrop, Messages); a Mac copies the link and shows it.
  if (matchMedia('(pointer: coarse)').matches && navigator.share) {
    try { await navigator.share({ title: t('Sing'), url }); $('#syncMsg').textContent = t('Open the link on your other device.'); return; }
    catch (e) { if (e.name === 'AbortError') return; }
  }
  let copied = true;
  try { await navigator.clipboard.writeText(url); } catch { copied = false; }
  const box = h('input', { className: 'paste', readOnly: true, value: url, onfocus: (e) => e.target.select() });
  $('#syncMsg').replaceChildren(copied ? t('Link copied. Send it to your other device with Messages or AirDrop and open it there.') : t('Copy this link to your other device:'), box);
};
$('#syncLink').placeholder = t('Paste a sync link');
$('#syncMerge').onclick = () => {
  const v = $('#syncLink').value.trim();
  $('#syncLink').value = '';
  syncFrom(v.match(/#sync=([\w-]+)/)?.[1] ?? v);
};
function syncFromHash() {
  const linked = location.hash.match(/^#sync=(.*)$/)?.[1];
  if (linked === undefined) return;
  history.replaceState(null, '', location.pathname + location.search); // a reload must not merge again
  goTab('progress');
  syncFrom(linked);
}
setTimeout(syncFromHash); // after the rest of the app has started
// A link opened in a tab that already shows the app changes only the hash, without a reload.
addEventListener('hashchange', syncFromHash);

$('#backupSave').onclick = async () => {
  persist();
  const data = JSON.stringify({ app: 'sing', v: 1, saved: new Date().toISOString(), stats, settings });
  const name = `sing-backup-${iso(new Date())}.json`;
  const file = new File([data], name, { type: 'application/json' });
  // Phones get the share sheet (AirDrop, Save to Files); a Mac's share sheet can't save a file, so it downloads.
  if (matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files: [file] })) {
    try { await navigator.share({ files: [file] }); return; } catch (e) { if (e.name === 'AbortError') return; }
  }
  const a = h('a', { href: URL.createObjectURL(file), download: name });
  a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
};
$('#backupFile').onchange = async (e) => {
  const f = e.target.files[0]; e.target.value = '';
  if (!f) return;
  let b;
  try { b = JSON.parse(await f.text()); } catch { b = null; }
  if (b?.app !== 'sing' || !b.stats || typeof b.stats !== 'object' || Array.isArray(b.stats)) { $('#backupMsg').textContent = t('That file is not a Sing backup.'); return; }
  const merge = () => {
    try { const m = migrate(b); $('#backupMsg').textContent = mergeIn({ stats: m.stats, settings: cleanSettings(m.settings) }); }
    catch (err) { $('#backupMsg').textContent = err instanceof NewerData ? newerMsg() : t('That file is not a Sing backup.'); }
  };
  $('#backupMsg').replaceChildren(t('Merge it with the progress here, or replace this progress with it?'),
    h('span', { className: 'row' }, h('button', { onclick: merge }, t('Merge')), h('button', { onclick: () => replaceFromBackup(b) }, t('Replace'))));
};
function replaceFromBackup(b) {
  let next;
  try { if (readOnly) throw new NewerData('this save is from a newer app'); next = restoreBackup(settings, b); }
  catch (err) { $('#backupMsg').textContent = err instanceof NewerData ? newerMsg() : t('That file is not a Sing backup.'); return; }
  for (const k of Object.keys(stats)) delete stats[k];
  for (const k of Object.keys(settings)) delete settings[k];
  Object.assign(stats, next.stats); Object.assign(settings, next.settings);
  persist(); location.reload();
}

// One broken record must not blank every tab: a section that throws is logged and left empty.
const SECTIONS = [[() => renderHud(), []], [() => renderHome(), ['#quests', '#chest', '#planList']], [() => renderVoice(), ['#voice']],
  [() => renderCourse(), ['#units']], [() => renderProgress(), ['#tiers', '#tiles', '#charts', '#notemap', '#badges']],
  [() => renderSongs(), ['#songPicks', '#songXmas', '#songFolk', '#songClassic', '#songSk']]];
function render() {
  for (const [draw, boxes] of SECTIONS) {
    try { draw(); } catch (e) { console.error(e); boxes.forEach((s) => $(s).replaceChildren()); }
  }
}

function goTab(name) {
  document.querySelectorAll('nav.tabs button').forEach((x) => {
    x.classList.toggle('on', x.dataset.go === name);
    if (x.dataset.go === name) x.setAttribute('aria-current', 'page'); else x.removeAttribute('aria-current');
  });
  document.querySelectorAll('section[data-tab]').forEach((s) => (s.hidden = s.dataset.tab !== name));
  render();
  scrollTo(0, 0);
}
document.querySelectorAll('nav.tabs button').forEach((b) => (b.onclick = () => goTab(b.dataset.go)));
$('#todayBtn').onclick = todaySession;
document.querySelectorAll('[data-lang]').forEach((b) => (b.onclick = () => setLang(b.dataset.lang)));
// While the welcome screen shows, the app behind it is out of reach for keyboard and screen readers.
const behindStart = () => [...document.body.children].filter((el) => el.id !== 'start' && el.tagName !== 'SCRIPT');
if (!$('#start').hidden) { behindStart().forEach((el) => (el.inert = true)); $('#startBtn').focus(); }
$('#startBtn').onclick = async () => {
  $('#startBtn').disabled = true; // one tap opens one mic
  await startAudio();
  $('#start').hidden = true;
  behindStart().forEach((el) => (el.inert = false));
  wakeLock();
  renderHome(); // greets now that Today is visible
};

// Safari can hand over a near-silent stream without call processing (-72 dB on a Mac), so start with it on.
eng.micMode = settings.micMode ?? 'voice';
eng.offset = settings.centsOffset ?? 0;
eng.lag = settings.audioLag; eng.minRms = settings.singThr ?? 0.001;
eng.view = { lo: settings.low - 3, hi: settings.high + 3 };
eng.tol = tolFor(25);
renderKeys();
render();
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js');

$('#startKiko').play('fly-in');
