import '../bird/mascot.js';
import { eng, startAudio, revive, micReady, warming, record, onSamples, listen, asrAvailable, speak, voiceFor, levelDb, cancel, token, guard, sleep, Cancelled, playSamples, hush, beep } from './engine.js';
import { measure, compare, scoreTake, syllables, stars as starsOf, voiceGate } from './speech.js';
import { courseOf, lessonsOf, unitOf, unlocked, nextLesson, dailyPlan, TWISTERS, PAIRS, pairTip, READINGS, TW_LEVELS, twKey, twLevel, twHeld, bookTwister } from './course.js';
import { day, addXP, recordTake, levelOf, streak, bestStreak, GOAL, BADGES, newBadges, badgeTier, iso, TIERS, tierOf, DIFFICULTY, levelXP, dailyQuests, questsDone, CHEST_XP, mergeStats, mergeSettings, cleanSettings, mergeSummary, encodeSync, decodeSync, CURRENT, versionOf, NewerData, migrate, openSave, restoreBackup } from './game.js';
import { lang, setLang, t, tn, num, pct, date, translatePage } from './i18n.js';
import { mouthSvg } from './mouth.js';
import { pacer, breathMeter, isBreathStep } from './pace.js';
import { warmDetector } from './warmcheck.js';
import { soundsCard } from './skills.js';
import { analyze, measureFree, fillers } from './analyzer.js';
import { PROMPTS } from './course.js';
import { recordTalk, lastTalk } from './game.js';
import { voicedRuns, wordTimes, wordConfs, UNSURE } from './follow.js';

translatePage();
document.title = t('Kiko Talk');

const $ = (s) => document.querySelector(s);
// Props become DOM properties, except dashed names like aria-hidden, which only exist as attributes.
const h = (tag, props = {}, ...kids) => {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) if (k.includes('-')) e.setAttribute(k, v); else e[k] = v;
  e.append(...kids.filter((k) => k !== null && k !== undefined));
  return e;
};
const load = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };
const quote = (s) => (lang === 'sk' ? `„${s}“` : `“${s}”`);
const mean = (a) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : null);

const COURSE = courseOf(lang);
// Keys start with "talk.": Kiko Sing shares this origin and keeps its own stats and settings.
const saved = { stats: load('talk.stats', null), settings: load('talk.settings', null) };
// The save as it was before its first migration (even unreadable), kept once so a bad migration
// can be undone by hand.
const copyKey = `talk.stats.backup.v${versionOf(saved.stats)}`;
try {
  if (localStorage.getItem('talk.stats') !== null && versionOf(saved.stats) < CURRENT && localStorage.getItem(copyKey) === null)
    localStorage.setItem(copyKey, JSON.stringify({ stats: localStorage.getItem('talk.stats'), settings: localStorage.getItem('talk.settings') }));
} catch { /* storage full: migrate without the copy */ }
const { stats, settings, newer: readOnly } = openSave(saved);
// A save from a newer app is never written over: the user updates the app and finds it intact.
const persist = () => { if (readOnly) return; localStorage.setItem('talk.stats', JSON.stringify(stats)); localStorage.setItem('talk.settings', JSON.stringify(settings)); };
const newerMsg = () => t('This progress was saved by a newer version of Kiko Talk. Reload the page to update the app, then try again. Nothing was changed.');
if (readOnly) {
  const warn = h('p', { className: 'lede' }, t('Your progress was saved by a newer version of Kiko Talk. Reload the page to update the app. Until then, nothing here is saved.'));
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
// Practice time: every second an exercise is open and the page visible.
setInterval(() => { if (!$('#act').hidden && !document.hidden) day(stats).sec += 1; }, 1000);

const asrOn = () => asrAvailable() && settings.asr !== false;
const diff = () => (DIFFICULTY[settings.diff] ? settings.diff : 'normal');
const lessonTitle = (l) => `${l.id.split(':')[1]} ${l.title}`;

// ---------- feedback ----------
const tally = (k, n = 1) => { const d = day(stats); d[k] = (d[k] ?? 0) + n; };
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
// Result screens list the new badges themselves; pass toastThem where nothing else shows them.
function checkBadges(toastThem = false) {
  const won = newBadges(stats, { streak: streak(stats), level: levelOf(stats.xp).level });
  if (toastThem) won.forEach((b) => toast(t('{icon} Badge: {name}', { icon: TIERS[b.tier - 1].icon, name: badgeName(b, b.tier) })));
  return won;
}
// Returns the XP actually given: harder difficulties pay more.
function gain(n) {
  n = Math.round(n * DIFFICULTY[diff()].xp);
  const before = levelOf(stats.xp).level;
  addXP(stats, n);
  const after = levelOf(stats.xp);
  if (after.level > before) {
    const tier = tierOf(after.level);
    toast(tier.from === after.level ? t('{icon} New tier: {name}!', { icon: tier.icon, name: t(tier.name) }) : t('🎉 Level {level}: {title}', { level: after.level, title: t(after.title) }));
    confetti();
  }
  return n;
}

// ---------- the activity screen ----------
// Kiko wears a Santa hat from December to Epiphany.
const FESTIVE = (() => { const d = new Date(); return d.getMonth() === 11 || (d.getMonth() === 0 && d.getDate() <= 6); })();
document.querySelectorAll('kiko-bird').forEach((b) => b.toggleAttribute('festive', FESTIVE));
const bird = () => $('#actBird');
const mood = (m, text, ms = 3200) => { bird().setAttribute('mood', m); if (text) bird().say(text, ms); };
let listening = false; // while a take records, the beak follows the voice
eng.onFrame.add(() => { if (listening) bird().level = Math.min(1, eng.rms * 14); });

function act({ title, step = '', text = '', progress = null }) {
  $('#actTitle').textContent = title;
  $('#actStep').textContent = step;
  $('#actText').textContent = text;
  $('#actBar').style.width = progress === null ? '0' : `${progress * 100}%`;
  for (const id of ['#actBig', '#actHow', '#actTimer', '#actStage', '#actResult', '#actBtns']) $(id).replaceChildren();
  $('#actHow').hidden = true;
  $('#act').classList.remove('done');
  if (bird().getAttribute('size') !== '150') bird().setAttribute('size', '150');
  bird().setAttribute('mood', 'idle');
  bird().say('', 0); // last screen's line must not hang over this one
}
// Shows buttons and resolves with the id of the one tapped. opts: [{ id, label, go, sm }].
// pickNow answers the open choose() from outside its row (the twister ladder); a settled one ignores it.
let pickNow = () => {};
const choose = (opts) => new Promise((r) => { pickNow = r; $('#actBtns').replaceChildren(
  ...opts.map((o) => h('button', { className: [o.go ? 'go' : '', o.sm ? 'sm' : ''].join(' ').trim(), onclick: () => r(o.id) }, o.label))); });
// Shows buttons and resolves with the index of the one tapped; the first is the main one.
const buttons = (...labels) => choose(labels.map((label, i) => ({ id: i, label, go: !i })));

async function run(flow) {
  cancel();
  clearToasts();
  const tok = token();
  $('#act').hidden = false;
  $('#act').scrollTop = 0;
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
  listening = false;
  $('#act').hidden = true;
  persist();
  render();
}
$('#actClose').onclick = closeAct;

// ---------- one take ----------
// The target with each word in a span, so the result can colour them.
function showTarget(text, reps = 1) {
  const box = h('div', { className: 'target', lang: COURSE.lang });
  text.split(/(\s+)/).forEach((part) => box.append(/\S/.test(part) && /[\p{L}\p{N}]/u.test(part) ? h('span', { className: 'w' }, part) : part));
  $('#actBig').replaceChildren(box, ...(reps > 1 ? [h('div', { className: 'reps' }, tn(reps, '{n} time in a row', '{n} times in a row'))] : []));
}
// Colours each word; tapping a word that wasn't right shows what the recogniser heard instead.
// A word the recogniser was unsure of (confs[i] under UNSURE) gets a dotted mark and a tap too.
function colourWords(box, cmp, out, confs = []) {
  box.querySelectorAll('.w').forEach((el, i) => {
    const v = cmp.per[i] ?? 0, conf = confs[i];
    el.classList.add(v >= 0.99 ? 'hit' : v >= 0.5 ? 'near' : 'miss');
    const unsure = v >= 0.5 && conf > 0 && conf < UNSURE;
    if (unsure) { el.classList.add('unsure'); el.title = t('Dotted: the recogniser was unsure of this word.'); }
    if (v >= 0.99 && !unsure) return;
    el.onclick = () => {
      if (v >= 0.99) { out.textContent = t('{word}: heard, but only {n} % sure', { word: el.textContent, n: Math.round(conf * 100) }); return; }
      const heard = cmp.heard?.[i];
      out.textContent = heard ? t('{word}: heard “{heard}”', { word: el.textContent, heard }) : t('{word}: not heard', { word: el.textContent });
    };
  });
}

// The model: Kiko says it with the device's voice for the course language, if it has one.
const SLOW = 0.6;
const modelRate = (rate) => (rate ? Math.min(1.3, Math.max(0.7, rate / 4.5)) : 0.95);
// Minimal pairs ("ship – sheep") are said word by word with a gap, so the contrast is audible.
const pieces = (text) => { const p = text.split(/\s+[–-]\s+/); return p.length > 1 && p.every((x) => x.split(/\s+/).length <= 2) ? p : [text]; };
// hooks(piece, offset): speak()'s { onStart, onWord } for a piece starting at offset in text.
async function sayModel(text, voiceRate, alive = () => true, hooks = null) {
  let ok = true, from = 0;
  for (const [i, p] of pieces(text).entries()) {
    if (i) await sleep(0.7);
    if (!alive()) return ok;
    const off = text.indexOf(p, from);
    from = off + p.length;
    ok = (await speak(p, COURSE.tts, voiceRate, hooks?.(p, off) ?? {})) && ok;
  }
  return ok;
}
async function model(g, text, rate, voiceRate = modelRate(rate)) {
  if (!voiceFor(COURSE.tts)) return false;
  mood('talk');
  const unpace = rate ? pacer($('#actBig'), text, rate, COURSE.lang) : null; // the target pace, whatever the voice's speed
  const tok = token();
  let ok;
  try { ok = await g(sayModel(text, voiceRate, () => tok === token())); } finally { unpace?.(); }
  mood('idle');
  return ok;
}
// Playback on the result screen runs outside the flow: a newer tap or leaving the screen stops it.
let playGen = 0;
const stopPlay = () => { playGen++; hush(); };
// Lights the target's words in time with a playback, each in the colour it was judged (hit, near,
// miss stay on the spans). ▶ Me: times estimated by follow.js::wordTimes from the take's voiced
// stretches. ▶ Kiko: the voice's word boundaries; voices without them get syllables at the voice's
// speed, about 4.5 a second at rate 1 as modelRate assumes. Reduced motion: only the static colours.
const reducedMotion = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
function follow(box, text, reps) {
  const ws = [...box.querySelectorAll('.w')];
  if (!ws.length || reducedMotion()) return null;
  // Where each word starts in text, split the way showTarget splits it.
  const starts = [];
  let o = 0;
  for (const part of text.split(/(\s+)/)) { if (/\S/.test(part) && /[\p{L}\p{N}]/u.test(part)) starts.push(o); o += part.length; }
  if (starts.length !== ws.length) return null;
  const syl = ws.map((w) => syllables(w.textContent, COURSE.lang));
  const wordAt = (c) => { let k = 0; while (k + 1 < starts.length && starts[k + 1] <= c) k++; return k; };
  let raf = 0;
  // now: the word being said, or -1 in a pause; words before upTo are already said.
  const light = (now, upTo = now) => { box.classList.add('follow'); ws.forEach((w, i) => { w.classList.toggle('now', i === now); w.classList.toggle('past', i < upTo); }); };
  const run = (times, alive) => {
    cancelAnimationFrame(raf);
    const t0 = performance.now(), end = times[times.length - 1].to;
    const frame = () => {
      if (!alive()) return;
      const sec = (performance.now() - t0) / 1000, cur = times.find((x) => sec >= x.from && sec < x.to);
      const said = times.filter((x) => x.to <= sec).pop();
      if (cur) light(cur.i);
      else light(-1, sec >= end ? ws.length : said ? said.i + 1 : 0);
      if (sec < end) raf = requestAnimationFrame(frame);
    };
    frame();
  };
  return {
    off() { cancelAnimationFrame(raf); box.classList.remove('follow'); ws.forEach((w) => w.classList.remove('now', 'past')); },
    take(tk, alive) {
      const times = wordTimes(Array(reps).fill(syl).flat(), voicedRuns(tk.samples, tk.sr)).map((x, k) => ({ ...x, i: k % ws.length }));
      if (times.length) run(times, alive);
    },
    // speak() hooks for each piece sayModel says: boundaries win over the estimate once one arrives.
    kiko(rate, alive) {
      return (piece, off) => {
        const a = wordAt(off), b = wordAt(off + piece.length - 1), idx = Array.from({ length: b - a + 1 }, (_, k) => a + k);
        let bounded = false;
        return {
          onStart() {
            if (bounded || !alive()) return;
            const dur = idx.reduce((s, i) => s + Math.max(0.5, syl[i]), 0) / (4.5 * rate);
            run(wordTimes(idx.map((i) => syl[i]), [[0, dur]]).map((x, k) => ({ ...x, i: idx[k] })), () => alive() && !bounded);
          },
          onWord(ci) {
            if (!alive()) return;
            bounded = true;
            cancelAnimationFrame(raf);
            light(wordAt(off + ci));
          },
        };
      };
    },
  };
}
// box: the coloured target, whose words light up in time with the playback (see follow()).
function playRow(text, goal, take, box = null) {
  const voice = !!voiceFor(COURSE.tts), row = h('div', { className: 'row playrow' });
  const fw = box && text ? follow(box, text, goal.reps ?? 1) : null;
  const add = (label, fn) => row.append(h('button', { onclick: async () => {
    stopPlay();
    const n = playGen, alive = () => n === playGen;
    await fn(alive);
    if (alive()) { bird().setAttribute('mood', 'idle'); fw?.off(); }
  } }, label));
  const me = (alive = () => true) => { fw?.take(take, alive); return playSamples(take.samples, take.sr); };
  const kiko = (rate) => (alive) => { bird().setAttribute('mood', 'talk'); return sayModel(text, rate, alive, fw?.kiko(rate, alive)); };
  if (take?.samples?.length) add(t('▶ Me'), me);
  if (voice && text) {
    add(t('▶ Kiko'), kiko(modelRate(goal.rate)));
    add(t('🐢 Slow'), kiko(SLOW));
    if (take?.samples?.length) add(t('▶ Kiko, then me'), async (alive) => { await kiko(modelRate(goal.rate))(alive); await sleep(0.4); if (alive()) await me(alive); });
  }
  return row;
}

// The loudness the meter marks as good, in dBFS. Below QUIET_DB the on-device measures get unreliable;
// above the band the phone's mic starts to clip.
const QUIET_DB = -45, GOOD_DB = [-35, -12];
const meterPos = (db) => Math.max(0, Math.min(100, ((db + 70) / 60) * 100));
const levelWord = (db) => (db < QUIET_DB ? ['bad', t('Too quiet: come closer')] : db < GOOD_DB[0] ? ['meh', t('A little louder')]
  : db > GOOD_DB[1] ? ['meh', t('Too loud: move back a little')] : ['ok', t('Good level')]);

// Records one take: stops on Stop, at the time limit, or after quietSec of quiet once speech was heard.
// quietSec: free speech needs longer, since a speaker stops to think between points.
async function capture(g, { text = '', reps = 1, maxSec = null, rate = null, quietSec = 1.8 }) {
  const bar = h('i'), band = h('span', { className: 'band', style: `left:${meterPos(GOOD_DB[0])}%;width:${meterPos(GOOD_DB[1]) - meterPos(GOOD_DB[0])}%` });
  const lvl = h('small', { className: 'lvl' }), left = h('small', { className: 'left' }), said = h('p', {}, t('Getting the microphone ready…'));
  const note = h('small', { className: 'small' }, t('It stops by itself when you go quiet.'));
  const live = h('div', { className: 'live' }, h('div', { className: 'meter' }, band, bar), h('div', { className: 'split meta' }, lvl, left), said, note);
  $('#actStage').replaceChildren(live);
  live.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); // the how-to card can push the meter under the buttons
  if (!eng.mic) said.textContent = t('Microphone off ({error}). On iPhone: Settings › Apps › Safari › Microphone › Allow, then reopen the app.', { error: eng.error || t('not allowed') });
  if (warming()) await g(micReady());
  said.textContent = t('Speak now…');
  const limit = maxSec ?? Math.min(30, Math.max(5, (syllables(text, COURSE.lang) * reps) / 2 + 4));
  const rec = record(), asr = asrOn() ? listen(COURSE.asr, (s) => { said.className = 'heard'; said.textContent = s; }) : null;
  listening = true;
  bird().setAttribute('mood', 'talk');
  let stop;
  const stopped = new Promise((r) => { stop = r; });
  $('#actBtns').replaceChildren(h('button', { className: 'go', onclick: () => stop() }, t('■ Stop')));
  const t0 = performance.now();
  const isVoice = voiceGate();
  let heard = 0, quiet = 0, last = t0, peak = -100, shown = -1, unpace = null;
  const watch = () => {
    const now = performance.now(), dt = (now - last) / 1000, db = levelDb();
    last = now;
    const loud = isVoice(db, dt);
    bar.style.width = `${meterPos(db)}%`;
    bar.classList.toggle('on', loud);
    if (loud) { heard += dt; quiet = 0; } else quiet += dt;
    // The pace guide starts with the voice, so a slow start doesn't leave the learner behind it.
    if (loud && rate && !unpace) unpace = pacer($('#actBig'), Array(reps).fill(text).join(' '), rate, COURSE.lang);
    // The level verdict follows a slowly falling peak, so it doesn't flicker in the gaps between words.
    peak = Math.max(db, peak - dt * 20);
    if (heard > 0.2) { const [cls, word] = levelWord(peak); lvl.className = `lvl ${cls}`; lvl.textContent = word; }
    const sec = Math.max(0, Math.ceil(limit - (now - t0) / 1000));
    if (sec !== shown) { shown = sec; left.textContent = t('{n} s left', { n: sec }); }
    if ((heard > 0.4 && quiet > quietSec) || now - t0 > limit * 1000) stop();
  };
  eng.onFrame.add(watch);
  try { await g(stopped); } finally { eng.onFrame.delete(watch); listening = false; unpace?.(); }
  bird().setAttribute('mood', 'think');
  said.className = '';
  said.textContent = t('Listening back…');
  const take = rec.stop();
  const transcript = asr ? await g(asr.stop()) : null;
  return { ...take, transcript, conf: asr ? eng.asrConf : null, parts: asr ? eng.asrParts ?? null : null };
}

const goalFor = (goal) => ({ ...goal, rate: goal.rate ? Math.round(goal.rate * DIFFICULTY[diff()].rate * 10) / 10 : undefined });

// How often each tip was shown this session, so a repeated problem gets the next wording.
const tipSeen = (() => { try { return JSON.parse(sessionStorage.getItem('talk.tipSeen')) ?? {}; } catch { return {}; } })();

// Scores a recorded take and books it.
function scoreIt(item, goal, { samples, sr, transcript, conf = null }) {
  const focus = new Set(goal.focus ?? []);
  const m = measure(samples, sr, { pitch: true, sib: focus.has('sib') });
  // An empty transcript with clear sound means the recogniser failed, not the speaker.
  // Nothing voiced: no words to check, so none turn red. An empty transcript with clear sound means
  // the recogniser failed, not the speaker.
  const cmp = !m.voiced || transcript === null || transcript === '' ? null : compare(item.text, transcript, { reps: goal.reps ?? 1, alts: item.alts ?? {} });
  const res = scoreTake({ text: item.text, lang: COURSE.lang, goal, m, cmp, ctx: { pairTip: item.tip, conf, seen: tipSeen } });
  if (res.tip.base) { tipSeen[res.tip.base] = (tipSeen[res.tip.base] ?? 0) + 1; sessionStorage.setItem('talk.tipSeen', JSON.stringify(tipSeen)); }
  recordTake(stats, {
    score: res.score, acc: cmp?.accuracy ?? null, rate: m.voiced ? res.rate : null, hits: cmp?.hits ?? 0, skill: goal.skill,
    drop: m.voiced ? Math.max(0, m.drop) : null, tempo: goal.rate && res.rate ? res.rate / goal.rate : null, sib: res.sib ? res.sib.part >= 0.8 : null,
  });
  // A tongue twister counts for the speed badge once its words were right.
  if (goal.need && res.rate && res.stars && (!cmp || cmp.accuracy >= 0.8)) stats.fast = Math.max(stats.fast, Math.floor(res.rate * 10) / 10);
  return { ...res, m, cmp, transcript };
}

const tipLine = (tip) => h('div', { className: 'tipline' }, tipText(tip), ...(tip.extra ? [h('small', { lang: COURSE.lang }, tip.extra)] : []));
const tipText = (tip) => (tip.n !== undefined ? tn(tip.n, tip.one, tip.key, { ...fmtVars(tip.vars), n: num(tip.n, Number.isInteger(tip.n) ? 0 : 1) }) : t(tip.key, fmtVars(tip.vars)));
const starRow = (n, cls = '') => h('div', { className: `stars ${cls}` }, ...[1, 2, 3].map((i) => h('span', { className: i <= n ? 'on' : '', style: `animation-delay:${i * 0.2}s` }, '★')));

const partName = (k) => ({ words: t('Words'), syl: t('Syllables'), tempo: t('Tempo'), end: t('Ending'), loud: t('Loudness'), pitch: t('Melody'), sib: t('Hiss'), pause: t('Pauses'), intonation: t('Intonation'), length: t('Length') })[k] ?? k;
const partVal = (v) => (typeof v === 'number' ? v : v?.score ?? v?.value ?? null);
// What a take is scored on most: the lesson's focus, the target tempo, and words for tongue twisters.
function focusOf(goal) {
  const f = new Set(goal.focus ?? []);
  if (goal.rate) f.add('tempo');
  if (goal.need) f.add('words');
  if (!f.size) { f.add(asrOn() ? 'words' : 'length'); f.add('end'); }
  return f;
}

// The lesson's how-to stays on screen for every take, so each try has something to aim at.
// coach: a lesson or a pair set ({ desc, how: { place, feel, listen, mistake }, mouth }).
function showHow(coach, goal, item) {
  const box = $('#actHow'), how = coach?.how ?? {}, tip = item?.tip;
  const p = (icon, text) => (text ? h('p', {}, h('span', { 'aria-hidden': 'true' }, `${icon} `), text) : null);
  const more = how.feel || how.mistake ? h('details', {}, h('summary', {}, t('More')), p('✋', how.feel), p('⚠️', how.mistake)) : null;
  box.lang = COURSE.lang;
  box.replaceChildren(...[
    coach?.desc ? h('b', {}, coach.desc) : null,
    p('👄', how.place), p('👂', how.listen), p('💡', tip), more,
    h('div', { className: 'scored' }, h('small', {}, t('Scored on')), ...[...focusOf(goal)].map((k) => h('span', { className: 'chip' }, partName(k)))),
  ].filter(Boolean));
  // mouth.js draws the mouth position for coach.mouth into this box.
  box.dataset.mouth = coach?.mouth ?? '';
  box.insertAdjacentHTML('afterbegin', mouthSvg(coach?.mouth, how.place ?? coach?.desc ?? ''));
  box.hidden = false;
}

// Numbers in the course's style: 4.1 -> "4,1" in Slovak, whole numbers as they are.
const fmtVars = (vars = {}) => Object.fromEntries(Object.entries(vars).map(([k, v]) => [k, typeof v === 'number' ? num(v, Number.isInteger(v) ? 0 : 1) : v]));
// A plain verdict per part: speech.js's own when it gives one, else good or not from the part score.
function verdictOf(res, k) {
  const v = res.verdicts?.[k] ?? res.parts[k]?.verdict;
  if (v) return { ok: v.ok, text: t(v.key, fmtVars(v.vars)) }; // its key names the part
  const x = partVal(res.parts[k]);
  return { ok: x === null ? null : x >= 0.85, text: x === null ? '–' : x >= 0.85 ? t('good') : t('needs work'), own: true };
}

// The result of one take, top to bottom: score, one fix, the words, playback, then plain verdicts.
function showTake(res, goal, item, take) {
  const m = res.m, focus = focusOf(goal), box = $('#actBig').querySelector('.target'), heardOut = h('p', { className: 'small heardword' });
  // A smaller Kiko on the result, so score, fix, words and verdicts fit above the buttons on a phone.
  $('#act').classList.add('done');
  bird().setAttribute('size', '100');
  box.classList.toggle('long', item.text.length > 60);
  $('#actText').textContent = '';
  $('#actHow').hidden = true;
  if (res.cmp) colourWords(box, res.cmp, heardOut, wordConfs(res.cmp.heard, take?.parts));
  const misses = box.querySelectorAll('.w.miss, .w.near').length;
  if (misses && res.cmp) heardOut.textContent = t('Tap a coloured word to see what was heard.');
  // Only what this take is about: the focus parts, and any part that failed. A focus part shows even
  // at zero (no pauses made is still a verdict on pauses).
  const failed = (k) => verdictOf(res, k).ok === false;
  const isFocus = (k) => (res.focus?.length ? res.focus.includes(k) : focus.has(k));
  const keys = Object.keys(res.parts).filter((k) => isFocus(k) || failed(k));
  const rows = keys.map((k) => {
    const v = verdictOf(res, k);
    return h('div', { className: `verdict ${v.ok === true ? 'ok' : v.ok === false ? 'bad' : ''}` },
      h('span', { 'aria-hidden': 'true' }, v.ok === true ? '✓' : v.ok === false ? '✗' : '•'), v.own ? h('b', {}, partName(k)) : null, h('span', {}, v.text));
  });
  const raw = [];
  const part = (label, value, ok) => raw.push(h('div', { className: ok ? '' : 'bad' }, label, h('b', {}, value)));
  const okPart = (k) => !(k in res.parts) || !failed(k);
  if (m.voiced) {
    if (res.cmp) part(t('Words'), pct(res.cmp.accuracy), okPart('words'));
    // m.syl and m.rate count level peaks, only a hint: the tempo shown is speech.js's, from the text.
    const rate = res.rate;
    if (rate) part(goal.rate ? t('Tempo (target {n})', { n: num(goal.rate, 1) }) : t('Tempo'), t('{n} syl/s', { n: num(rate, 1) }), okPart('tempo'));
    part(t('Ending'), m.drop > 1 ? `−${num(m.drop, 0)} dB` : t('steady'), okPart('end'));
    part(t('Loudness'), `${num(m.db, 0)} dBFS`, okPart('loud'));
    if (m.pitchSt !== null) part(t('Melody'), t('{n} semitones', { n: num(m.pitchSt, 1) }), okPart('pitch'));
    if (m.sib !== null) part(t('Hiss'), pct(m.sib), okPart('sib'));
    if (m.pauses.length || focus.has('pause')) part(t('Pauses'), String(m.pauses.length), okPart('pause'));
    // Delivery lessons (unit 8) count fillers too; the analyzer scores them in free speech.
    if (res.transcript && goal.skill?.startsWith(`${COURSE.lang}:8.`)) { const f = fillers(res.transcript, COURSE.lang, m.dur).total; part(t('Filler words'), String(f), f === 0); }
  }
  const notes = [];
  if (m.voiced && asrOn() && !res.cmp) notes.push(t("The word check didn't work this time: this score comes from the sound alone."));
  if (!asrOn()) notes.push(t('Speech recognition is off: the score comes from the measures on this device.'));
  $('#actStage').replaceChildren();
  $('#actResult').replaceChildren(
    h('div', { className: 'scoreline' }, starRow(res.stars, 'sm'), h('b', { className: 'score' }, pct(res.score))),
    tipLine(res.tip),
    box, heardOut,
    playRow(item.text, goal, take, box),
    ...(rows.length ? [h('div', { className: 'verdicts' }, ...rows)] : []),
    ...notes.map((n) => h('p', { className: 'small' }, n)),
    ...(raw.length || res.transcript ? [h('details', { className: 'nums' }, h('summary', {}, t('Details')),
      ...(res.transcript ? [h('p', { className: 'heard' }, t('Heard: {text}', { text: quote(res.transcript) }))] : []),
      h('div', { className: 'parts' }, ...raw))] : []),
  );
  $('#actBig').replaceChildren();
  // Kiko's line must agree with the tip: praise only when no part needs work.
  const clean = m.voiced && !Object.keys(res.parts).some(failed);
  mood(res.stars >= 2 ? 'happy' : res.stars ? 'idle' : 'sad',
    t(!m.voiced ? "I couldn't hear you." : clean && res.stars === 3 ? 'Crystal clear!' : res.stars >= 2 ? 'Good! One thing to polish.' : res.stars ? 'Good, once more?' : "Let's try again!"));
  if (res.stars === 3 && clean) bird().play('cheer');
}

// One item from start to a kept take: model, speak, result, then go on or try again.
// coach: the how-to to keep on screen. onScored(res) books each take before its result shows.
// after(res): the result's buttons as [{ id, label, go }]; 'again' records once more.
// Returns the result with the chosen button's id as choice, or null when skipped.
// deco(res) adds to the screen before a take (res null) and on its result; a choice it makes through
// pickNow ('lv:2') ends the item with that choice.
async function takeItem(g, item, { title, step, progress, goal = {}, text, coach = null, onScored = null, after = null, deco = null }) {
  goal = goalFor(goal);
  const intro = text ?? (goal.rate ? tn(goal.rate, 'Say it at {n} syllable a second.', 'Say it at {n} syllables a second.', { n: num(goal.rate, Number.isInteger(goal.rate) ? 0 : 1) }) : t('Listen, then say it clearly.'));
  let modelled = false;
  clearToasts();
  for (;;) {
    act({ title, step, text: intro, progress });
    showTarget(item.text, goal.reps ?? 1);
    showHow(coach, goal, item);
    deco?.(null);
    if (!modelled) { modelled = true; await model(g, item.text, goal.rate); }
    const voice = !!voiceFor(COURSE.tts);
    const b = await g(choose([{ id: 'speak', label: t('🎙️ Speak'), go: true },
      ...(voice ? [{ id: 'listen', label: t('▶ Listen') }, { id: 'slow', label: t('🐢 Slow'), sm: true }] : []), { id: 'skip', label: t('Skip'), sm: true }]));
    if (b === 'listen') { await model(g, item.text, goal.rate); continue; }
    if (b === 'slow') { await model(g, item.text, goal.rate, SLOW); continue; }
    if (b === 'skip') return null;
    if (String(b).startsWith('lv:')) return { choice: b };
    const take = await capture(g, { text: item.text, reps: goal.reps ?? 1, rate: goal.rate });
    const res = scoreIt(item, goal, take);
    persist();
    onScored?.(res);
    showTake(res, goal, item, take);
    deco?.(res);
    const c = await g(choose(after ? after(res) : [{ id: 'next', label: t('Next'), go: res.stars > 0 }, { id: 'again', label: t('Try again'), go: !res.stars }]));
    stopPlay();
    if (c !== 'again') return { ...res, choice: c };
  }
}

// ---------- lessons ----------
// Books a finished lesson or practice set: best score, stars, plays; XP with a bonus per new star.
function finish(id, score, { course = false } = {}) {
  const prev = stats.lessons[id] ?? { best: 0, stars: 0, plays: 0 }, st = starsOf(score);
  const xp = Math.round(score * 100) + 25 * Math.max(0, st - prev.stars);
  stats.lessons[id] = { ...prev, best: Math.max(prev.best, score), stars: Math.max(prev.stars, st), plays: prev.plays + 1 };
  const got = gain(xp);
  if (course) tally('lessons');
  persist();
  return { score, stars: st, xp: got, newBest: prev.plays > 0 && score > prev.best, badges: checkBadges() };
}

function showResult(title, res, extra = '') {
  act({ title, progress: 1 });
  $('#actResult').append(
    starRow(res.stars),
    // A warm-up isn't measured, so it shows as done, or as how many sound steps Kiko heard.
    res.warm ? h('p', {}, res.stars ? t('Warm-up done: your mouth is ready to speak.')
      : `${t('Heard {got} of {need} sound steps.', { got: res.warm.heard, need: res.warm.checked })} ${t('Kiko needs to hear each one for the star.')}`)
      : h('div', { className: 'huge' }, pct(res.score)),
    h('p', {}, [extra, res.stars || res.warm ? '' : t('55% earns a star. Try again!')].filter(Boolean).join(' ')),
    h('p', { className: 'xp' }, `+${res.xp} XP${res.newBest ? ` · ${t('new best!')}` : ''}`),
    ...res.badges.map((b) => h('p', {}, t('{icon} New badge: {name}', { icon: TIERS[b.tier - 1].icon, name: badgeName(b, b.tier) }))),
  );
  if (res.stars) confetti();
  mood(res.stars ? 'happy' : 'sad', t(res.warm && res.stars ? 'Warmed up!' : res.stars === 3 ? 'Wow, perfect!' : res.stars ? 'Nicely spoken!' : "Let's try again!"));
  if (res.stars) bird().play(res.stars === 3 ? 'cheer' : 'hop');
}

// A guided warm-up: each step for its time while Kiko shows the move. A sound step (s.check) listens
// through warmcheck.js and ends once heard; past its time it waits, and Next skips it unheard. A silent
// step ends on Done or at its time. Returns how many sound steps there were and how many were heard.
async function warmSteps(g, steps, title, progressOf = (i) => i / steps.length) {
  let checked = 0, heard = 0;
  for (const [i, s] of steps.entries()) {
    act({ title, step: `${i + 1}/${steps.length}`, text: '', progress: progressOf(i) });
    $('#actBig').replaceChildren(h('div', { className: 'target', lang: COURSE.lang }, s.text));
    mood('happy');
    // A step can change while the eyes are off the screen (mid-yawn, eyes closed): beep, buzz and say it.
    beep();
    navigator.vibrate?.(80);
    speak(s.text, COURSE.tts);
    let over = false, done = false, off = null, ok;
    const heardIt = new Promise((r) => { ok = r; });
    // A breath step times the hiss from the microphone, and its timer waits while the hiss lasts.
    const br = isBreathStep(s) ? breathMeter($('#actStage'), eng, levelDb, day(stats).mpt ?? 0) : null;
    const listens = !!s.check && eng.mic;
    if (s.check) {
      if (listens) checked++; // ponytail: without a mic a sound step can't be checked, so it can't block the star
      const note = h('p', { role: 'status', 'aria-live': 'polite' }), dot = h('span', { className: 'dot', 'aria-hidden': 'true' });
      $('#actStage').append(h('div', { className: 'live warm' }, dot, note));
      note.textContent = listens ? t('Getting the microphone ready…') : t("Microphone off: Kiko can't hear this one.");
      if (listens) (async () => {
        await micReady(); // a fresh mic's first seconds of digital silence must not count against the step
        if (over) return;
        const d = warmDetector(s.check, eng.ctx.sampleRate), secs = s.check === 'trill' || s.check === 'hum';
        off = onSamples((x) => {
          d.feed(x);
          const p = d.progress(), v = { got: Math.min(p.need, Math.floor(p.got)), need: p.need };
          const txt = secs ? t('Heard: {got} / {need} s', v) : t('Heard: {got} / {need}', v);
          if (note.textContent !== txt) note.textContent = txt;
          dot.classList.toggle('on', p.live);
          bird().level = p.live ? 0.7 : 0;
          if (p.done && !done) { done = true; ok(); }
        });
      })();
    } else if (!br) $('#actStage').append(h('div', { className: 'live' }, h('p', {}, t("Kiko can't hear this one — tap Done when you've done it."))));
    const skip = buttons(t(s.check || br ? 'Next' : 'Done'));
    const timer = (async () => {
      for (let left = s.sec; (left > 0 || br?.busy() || listens) && !over; left--) {
        $('#actTimer').textContent = left > 0 || !listens ? `${Math.max(0, left)} s` : t('Keep going…');
        if (left % 3 === 0 || left === s.sec) bird().play(s.move);
        await sleep(1);
      }
    })();
    try { await g(Promise.race([skip, timer, heardIt])); } finally {
      over = true;
      off?.();
      bird().level = 0;
      const sec = br?.stop();
      if (sec) day(stats).mpt = Math.max(day(stats).mpt ?? 0, sec); // best breath of the day, merged as a maximum
    }
    if (done) {
      heard++;
      beep(1320);
      bird().play('cheer');
      mood('happy', t('Heard it!'));
      await g(sleep(0.9));
    }
  }
  if (heard === checked) tally('warm');
  return { checked, heard };
}

const WARM_SCORE = 0.55; // exactly one star
async function lessonFlow(g, lesson) {
  if (lesson.kind === 'free') {
    const best = await analyzerLoop(g, { title: lessonTitle(lesson), lesson });
    return best === null ? null : finish(lesson.id, best, { course: true });
  }
  if (lesson.kind === 'warm') {
    const w = await warmSteps(g, lesson.items, lessonTitle(lesson));
    // A warm-up's quality isn't measured, so it can't earn 2 or 3 stars. Every sound step heard earns
    // the one star that opens the next lesson; a skipped one earns none.
    return { ...finish(lesson.id, w.heard === w.checked ? WARM_SCORE : 0, { course: true }), warm: w };
  }
  const scores = [];
  for (const [i, item] of lesson.items.entries()) {
    const r = await takeItem(g, item, { title: lessonTitle(lesson), step: `${i + 1}/${lesson.items.length}`, progress: i / lesson.items.length, goal: { ...lesson.goal, skill: lesson.id }, coach: lesson });
    if (r) scores.push(r.score);
  }
  if (lesson.kind === 'twister' && scores.length) tally('tw');
  return scores.length ? finish(lesson.id, mean(scores), { course: true }) : null;
}

function openLesson(lesson) {
  run(async (g) => {
    for (;;) {
      act({ title: lessonTitle(lesson), text: lesson.desc });
      if (lesson.kind === 'warm') mood('wave', t('Do what I do!'));
      await g(buttons(t('Start')));
      const res = await lessonFlow(g, lesson);
      if (!res) return;
      showResult(lessonTitle(lesson), res);
      const all = lessonsOf(lang), nxt = all[all.indexOf(lesson) + 1];
      const canNext = nxt && unitOf(nxt) === unitOf(lesson) && unlocked(nxt.id, stats.lessons);
      const b = await g(buttons(...(canNext ? [t('Next: {title}', { title: nxt.title })] : []), t('Retry'), t('Done')));
      const choice = canNext ? b : b + 1; // 0 next, 1 retry, 2 done
      if (choice === 2) return;
      if (choice === 0) lesson = nxt;
    }
  });
}

// ---------- today's session ----------
const planName = (s) => (s.kind === 'warm' ? t('Warm-up') : s.kind === 'drill' ? t('Drill: {title}', { title: s.title })
  : s.kind === 'twister' ? tn(s.rate, 'Tongue twister at {n} syllable a second', 'Tongue twister at {n} syllables a second') : t('Reading: {title}', { title: s.reading.title }));

function todaySession() {
  run(async (g) => {
    const plan = dailyPlan(lang, stats.lessons, iso()), scores = [], title = t('Today');
    const total = plan.reduce((s, p) => s + (p.kind === 'drill' ? p.items.length : 1), 0);
    let k = 0;
    const prog = () => k / total;
    act({ title, text: t('About 4 minutes: a warm-up, two drills, a tongue twister and a reading.') });
    mood('wave', t('Ready? Let\'s warm up first.'));
    await g(buttons(t('Start')));
    let xp = 0;
    for (const s of plan) {
      if (s.kind === 'warm') {
        const w = await warmSteps(g, s.steps, `${title} · ${t('Warm-up')}`, (i) => (k + i / s.steps.length) / total);
        if (w.heard < w.checked) toast(t('Heard {got} of {need} sound steps.', { got: w.heard, need: w.checked }));
        k++;
        continue;
      }
      const items = s.kind === 'drill' ? s.items : s.kind === 'twister' ? [{ text: s.tw.text, alts: s.tw.alts }] : [{ text: s.reading.text }];
      const goal = s.kind === 'drill' ? { ...s.lesson.goal, skill: s.lesson.id } : s.kind === 'twister' ? { rate: s.rate, mode: 'min', need: 0.7 } : { rate: s.reading.rate, mode: 'band', focus: ['pause', 'end'] };
      for (const item of items) {
        // XP is booked when a take is scored, so a level-up toast shows on its result; a retry only
        // tops it up to the best take's worth.
        let paid = 0;
        const onScored = (r) => { const due = Math.round(r.score * 15); if (due > paid) { xp += gain(due - paid); paid = due; } };
        const r = await takeItem(g, item, { title: `${title} · ${planName(s)}`, step: `${k + 1}/${total}`, progress: prog(), goal, coach: s.kind === 'drill' ? s.lesson : null, onScored });
        k++;
        if (!r) continue;
        scores.push(r.score);
        if (s.kind === 'twister') {
          tally('tw');
          const key = twKey(lang, s.tw.id), lv = TW_LEVELS.indexOf(s.rate);
          if (lv >= 0) stats.lessons[key] = bookTwister(stats.lessons[key], lv, { ...r, acc: r.cmp?.accuracy ?? null }).rec;
        }
      }
    }
    stats.sessions++;
    xp += gain(25);
    persist();
    const avg = mean(scores) ?? 0, badges = checkBadges();
    act({ title, progress: 1 });
    $('#actResult').append(
      starRow(starsOf(avg)),
      h('div', { className: 'huge' }, pct(avg)),
      h('p', {}, t('Session done. See you tomorrow!')),
      h('p', { className: 'xp' }, `+${xp} XP`),
      ...badges.map((b) => h('p', {}, t('{icon} New badge: {name}', { icon: TIERS[b.tier - 1].icon, name: badgeName(b, b.tier) }))),
    );
    confetti();
    mood('happy', t('Great work today!'));
    bird().play('dance');
    await g(buttons(t('Done')));
  });
}

// ---------- free practice ----------
const RUNGS = () => [t('Slow'), t('Steady'), t('Fast'), t('Rapid')];
// "PB 92% · 4.0/s": a rung's best score, and its best rate with the words right.
const pbText = (rec, i) => (rec?.[`p${i}`] ? [t('PB {score}', { score: pct(rec[`p${i}`]) }), ...(rec[`r${i}`] ? [t('{n}/s', { n: num(rec[`r${i}`], 1) })] : [])].join(' · ') : '');
// The speed ladder: held rungs ticked, open ones tappable, the rest locked until the one below holds.
function ladder(rec, level, top) {
  return h('div', { className: 'ladder', role: 'group', ariaLabel: t('Speed ladder') }, ...TW_LEVELS.map((rate, i) => {
    const open = i <= top, held = twHeld(rec, i);
    return h('button', { className: `rung${i === level ? ' on' : ''}${held ? ' held' : ''}`, disabled: !open, ariaPressed: String(i === level), onclick: () => pickNow(`lv:${i}`) },
      h('b', {}, `${held ? '✓ ' : open ? '' : '🔒 '}${RUNGS()[i]}`), h('small', {}, tn(rate, '{n} syllable/s', '{n} syllables/s')),
      // Two short lines: a rung is a quarter of a phone's width.
      h('small', { className: 'pb' }, rec?.[`p${i}`] ? t('PB {score}', { score: pct(rec[`p${i}`]) }) : ' '), h('small', { className: 'pb' }, rec?.[`r${i}`] ? t('{n}/s', { n: num(rec[`r${i}`], 1) }) : ' '));
  }));
}

// level: the rung to start on. The ladder on every screen switches rungs; Faster shows once the
// rung holds, and a new best or a newly held rung gets one line from Kiko instead of a toast.
function openTwister(tw, level) {
  const key = twKey(lang, tw.id);
  run(async (g) => {
    for (;;) {
      const rate = TW_LEVELS[level], goal = { rate, mode: 'min', need: 0.7 };
      let news = null;
      const onScored = (r) => {
        tally('tw');
        const b = bookTwister(stats.lessons[key], level, { ...r, acc: r.cmp?.accuracy ?? null });
        stats.lessons[key] = b.rec;
        news = b;
        gain(Math.round(r.score * 20));
        checkBadges(true);
        persist();
      };
      const deco = (r) => {
        const rec = stats.lessons[key], el = ladder(rec, level, twLevel(stats.lessons, lang, tw.id));
        if (!r) { $('#actBig').append(el); return; }
        const up = news?.up && level < TW_LEVELS.length - 1;
        const line = up ? t('Unlocked: {name}!', { name: RUNGS()[level + 1] }) : news?.pb ? t('New personal best: {score}!', { score: pct(rec[`p${level}`]) }) : '';
        if (line) { el.prepend(h('p', { className: 'pbnew' }, `🏅 ${line}`)); mood('happy', line); bird().play('cheer'); }
        const top = $('#actResult .scoreline');
        if (top) top.after(el); else $('#actResult').prepend(el);
      };
      const after = () => {
        const up = twHeld(stats.lessons[key], level) && level < TW_LEVELS.length - 1;
        return [...(up ? [{ id: 'up', label: tn(TW_LEVELS[level + 1], 'Faster: {n} syllable/s', 'Faster: {n} syllables/s'), go: true }] : []),
          { id: 'again', label: t('Again'), go: !up }, { id: 'done', label: t('Done') }];
      };
      const r = await takeItem(g, { text: tw.text, alts: tw.alts }, { title: t('Tongue twister'), step: `${RUNGS()[level]} · ${tn(rate, '{n} syllable/s', '{n} syllables/s')}`, goal, onScored, after, deco });
      if (!r || r.choice === 'done') return;
      if (r.choice === 'up') level++;
      else if (String(r.choice).startsWith('lv:')) level = Number(r.choice.slice(3));
    }
  });
}

// A practice set: a list of items scored one by one and booked under id.
function openSet(id, title, items, goal = {}, coach = null) {
  run(async (g) => {
    const scores = [];
    for (const [i, item] of items.entries()) {
      const r = await takeItem(g, item, { title, step: `${i + 1}/${items.length}`, progress: i / items.length, goal, coach });
      if (r) scores.push(r.score);
    }
    if (!scores.length) return;
    showResult(title, finish(id, mean(scores)));
    await g(buttons(t('Done')));
  });
}

// ---------- speech analyzer ----------
// A minute of free speech on a prompt, scored by analyzer.js on four areas with tips, then try
// again and compare with the last take. analyzerLoop returns the visit's best score (0..1) or null.
const AREA_NAME = { pace: 'Pace', confidence: 'Confidence', pauses: 'Pauses', structure: 'Structure' };
const randomPrompt = (not) => { const ps = PROMPTS[COURSE.lang].filter((p) => p !== not); return ps[Math.floor(Math.random() * ps.length)]; };
function analyzerHow(lesson) {
  const box = $('#actHow'), how = lesson?.how ?? {};
  const p = (icon, text) => (text ? h('p', {}, h('span', { 'aria-hidden': 'true' }, `${icon} `), text) : null);
  box.lang = COURSE.lang;
  box.dataset.mouth = '';
  box.replaceChildren(...[p('💡', how.place), p('👂', how.listen), p('⚠️', how.mistake),
    h('div', { className: 'scored' }, h('small', {}, t('Scored on')), ...Object.values(AREA_NAME).map((k) => h('span', { className: 'chip' }, t(k))))].filter(Boolean));
  box.hidden = false;
}
function showPrompt(title, prompt) {
  act({ title, text: t('Speak freely for up to a minute on this topic, or on your own.') });
  $('#actBig').replaceChildren(h('div', { className: 'target long', lang: COURSE.lang }, prompt));
}
function showAnalysis(res, prev, take) {
  $('#act').classList.add('done');
  bird().setAttribute('size', '100');
  $('#actText').textContent = '';
  $('#actHow').hidden = true;
  $('#actStage').replaceChildren();
  const delta = prev && res.voiced ? res.score - prev.score : null;
  const vs = delta === null ? null : h('small', { className: `vs ${delta > 0 ? 'up' : delta < 0 ? 'down' : ''}` },
    delta === 0 ? t('same as last time') : t('{d} vs last time', { d: `${delta > 0 ? '+' : '−'}${Math.abs(delta)}` }));
  const rows = res.areas ? Object.entries(res.areas).map(([k, a]) => h('div', { className: `verdict ${a.ok === true ? 'ok' : a.ok === false ? 'bad' : ''}` },
    h('span', { 'aria-hidden': 'true' }, a.ok === true ? '✓' : a.ok === false ? '✗' : '•'),
    h('b', {}, `${t(AREA_NAME[k])} · ${a.ok === true ? t('Good') : a.ok === false ? t('Improve') : t('Not measured')}`),
    // The verdict texts start with the area name, which the bold label already shows: "Pace: 4 syllables…" -> "4 syllables…".
    h('span', {}, t(a.key, fmtVars(a.vars)).replace(/^[^:]{1,20}:\s*/, '')))) : [];
  const f = res.fillers;
  const fillLine = !res.voiced ? null : !f ? t('Filler words: not checked without speech recognition')
    : f.total ? t('Filler words: {n} ({list})', { n: f.total, list: f.top.map(([w, n]) => `${w} ×${n}`).join(', ') }) : t('Filler words: none heard');
  const notes = [];
  if (res.voiced && !take.transcript) notes.push(asrOn() ? t("The word check didn't work this time: pace and structure come from the sound alone.") : t('Speech recognition is off: pace and structure come from the sound alone.'));
  $('#actResult').replaceChildren(
    h('div', { className: 'scoreline' }, h('b', { className: 'score' }, res.voiced ? String(res.score) : '–'), h('small', {}, '/ 100'), vs),
    ...res.tips.map(tipLine),
    ...(rows.length ? [h('div', { className: 'verdicts' }, ...rows)] : []),
    ...(fillLine ? [h('p', { className: 'small fillers' }, fillLine)] : []),
    playRow('', {}, take),
    ...notes.map((n) => h('p', { className: 'small' }, n)),
    ...(take.transcript ? [h('details', { className: 'nums' }, h('summary', {}, t('Details')), h('p', { className: 'heard', lang: COURSE.lang }, t('Heard: {text}', { text: quote(take.transcript) })))] : []),
  );
  $('#actBig').replaceChildren();
  mood(!res.voiced ? 'sad' : res.score >= 80 ? 'happy' : 'idle', t(!res.voiced ? "I couldn't hear you." : res.score >= 80 ? 'A confident talk!' : res.score >= 60 ? 'Good! Try one tip next time.' : "Let's try again!"));
  if (res.score >= 85) bird().play('cheer');
}
async function analyzerLoop(g, { title, lesson = null }) {
  let prompt = randomPrompt(), best = null;
  for (;;) {
    showPrompt(title, prompt);
    analyzerHow(lesson);
    const b = await g(choose([{ id: 'speak', label: t('🎙️ Speak'), go: true }, { id: 'other', label: t('🔀 Another topic') }, { id: 'done', label: t('Done'), sm: true }]));
    if (b === 'other') { prompt = randomPrompt(prompt); continue; }
    if (b === 'done') return best;
    for (;;) {
      $('#actHow').hidden = true;
      const take = await capture(g, { maxSec: 60, quietSec: 4 });
      const m = measureFree(take.samples, take.sr);
      const res = analyze(m, take.transcript, take.conf, COURSE.lang);
      const prev = lastTalk(stats, COURSE.lang);
      if (res.voiced) {
        const a = res.areas;
        recordTalk(stats, { at: new Date().toLocaleString('sv').replace(' ', 'T'), lang: COURSE.lang, score: res.score, pace: a.pace.score, conf: a.confidence.score, pause: a.pauses.score, struct: a.structure.score, fill: res.fillers?.total ?? null });
        recordTake(stats, { score: res.score / 100, rate: a.pace.value, skill: lesson?.id ?? null });
        best = Math.max(best ?? 0, res.score / 100);
      }
      persist();
      showAnalysis(res, prev, take);
      const c = await g(choose([{ id: 'again', label: t('Try again'), go: res.score < 80 }, { id: 'other', label: t('🔀 Another topic') }, { id: 'done', label: t('Done'), go: res.score >= 80 }]));
      stopPlay();
      if (c === 'done') return best;
      if (c === 'other') { prompt = randomPrompt(prompt); break; }
      showPrompt(title, prompt);
    }
  }
}
function openAnalyzer() {
  run(async (g) => {
    const title = t('Speech analyzer'), best = await analyzerLoop(g, { title });
    if (best === null) return;
    showResult(title, finish(`an:${COURSE.lang}`, best));
    await g(buttons(t('Done')));
  });
}

function micCheck() {
  run(async (g) => {
    act({ title: t('Microphone check'), text: t('Say any sentence, for example your name and where you live.') });
    await g(buttons(t('🎙️ Speak')));
    const take = await capture(g, { maxSec: 10 });
    const m = measure(take.samples, take.sr, { pitch: true, sib: true });
    const row = (label, v) => h('div', {}, label, h('b', {}, v));
    // The verdict comes first; the numbers are for the curious.
    const [cls, verdict] = !m.voiced || m.db < QUIET_DB ? ['bad', t('Too quiet: come closer and speak up.')]
      : m.db > GOOD_DB[1] ? ['meh', t('Very loud: move back a little.')] : ['ok', t('I can hear you clearly.')];
    $('#act').classList.add('done');
    $('#actText').textContent = '';
    $('#actStage').replaceChildren();
    $('#actResult').replaceChildren(
      h('p', { className: `verdictline ${cls}` }, verdict),
      ...(take.transcript ? [h('p', { className: 'heard' }, t('Heard: {text}', { text: quote(take.transcript) }))] : asrOn() && m.voiced ? [h('p', { className: 'small' }, t("The word check didn't work this time."))] : []),
      playRow('', {}, take),
      ...(m.voiced ? [h('details', { className: 'nums' }, h('summary', {}, t('Details')), h('div', { className: 'parts' }, row(t('Loudness'), `${num(m.db, 0)} dBFS`), row(t('Tempo'), m.rate ? t('{n} syl/s', { n: num(m.rate, 1) }) : '–'),
        row(t('Melody'), m.pitchSt === null ? '–' : t('{n} semitones', { n: num(m.pitchSt, 1) })), row(t('Hiss'), m.sib === null ? '–' : pct(m.sib)),
        row(t('Recording'), `${num(take.samples.length / take.sr, 1)} s · ${num(take.sr / 1000, 1)} kHz`)))] : []),
    );
    mood(cls === 'ok' ? 'happy' : 'sad', verdict);
    await g(buttons(t('Done')));
  });
}

// ---------- rendering ----------
function renderHud() {
  const lv = levelOf(stats.xp), tier = tierOf(lv.level);
  $('#hudTier').textContent = tier.icon;
  $('#hudLvl').textContent = t('Lv {n}', { n: lv.level });
  $('#hudBar').style.width = `${((stats.xp - lv.from) / (lv.to - lv.from)) * 100}%`;
  $('#hudXp').textContent = `${num(stats.xp)} XP`;
  $('#hudCourse').textContent = lang === 'sk' ? '🇸🇰 SK' : '🇬🇧 EN';
}
$('#hudCourse').onclick = () => { goTab('progress'); $('#langPick').scrollIntoView({ block: 'center', behavior: 'smooth' }); };

let greeted = false;
function greet(today, st) {
  if (greeted) return;
  greeted = true;
  const before = new Date(); before.setDate(before.getDate() - 2);
  const lost = st ? 0 : streak(stats, before);
  const msg = today >= GOAL ? t('Goal done! A tongue twister just for fun?') : st ? tn(st, "{n}-day streak! Let's keep it going.", "{n}-day streak! Let's keep it going.")
    : lost > 1 ? tn(lost, "Your {n}-day streak ended. Let's start a new one today!", "Your {n}-day streak ended. Let's start a new one today!")
    : t("Hi, I'm Kiko! Ready to talk?");
  setTimeout(() => {
    if (lost > 1) $('#homeBird').setAttribute('mood', 'sad');
    $('#homeBird').say(msg, 4000); setTimeout(() => $('#homeBird').setAttribute('mood', 'idle'), 4000);
  }, 700);
}

function renderHome() {
  const lv = levelOf(stats.xp), today = day(stats).xp ?? 0, st = streak(stats), tier = tierOf(lv.level);
  $('#lvl').textContent = t('Level {level} · {icon} {tier}', { level: lv.level, icon: tier.icon, tier: t(tier.name) });
  if ($('#start').hidden) greet(today, st);
  $('#chip').textContent = `${num(stats.xp)} XP`;
  $('#title').textContent = t(lv.title);
  $('#xpbar').style.width = `${((stats.xp - lv.from) / (lv.to - lv.from)) * 100}%`;
  $('#xptext').textContent = t('{n} XP to level {level}', { n: num(lv.to - stats.xp), level: lv.level + 1 });
  $('#flame').textContent = tn(st, '🔥 {n} day', '🔥 {n} days');
  $('#goalnum').textContent = `${Math.min(today, GOAL)} / ${GOAL}`;
  $('#goalbar').style.width = `${Math.min(1, today / GOAL) * 100}%`;
  const qs = dailyQuests(iso()), d = day(stats);
  $('#quests').replaceChildren(...qs.map((q) => {
    const v = Math.min(q.of(d), q.goal), ok = v >= q.goal;
    return h('div', { className: `quest${ok ? ' ok' : ''}` }, h('span', {}, ok ? '✅' : '🎯'),
      h('div', {}, h('b', {}, t(q.text)), h('div', { className: 'bar' }, h('div', { style: `width:${(v / q.goal) * 100}%` }))),
      h('small', {}, q.show ? q.show(v) : `${v} / ${q.goal}`));
  }));
  $('#chest').replaceChildren(d.chest ? h('p', { className: 'hint' }, t('🎉 Chest opened. New quests tomorrow!'))
    : questsDone(qs, d) ? h('button', { className: 'go', onclick: () => { d.chest = true; const n = gain(CHEST_XP); toast(t('🎁 +{n} XP from the chest!', { n })); confetti(); persist(); render(); } }, t('🎁 Open your chest'))
    : h('p', { className: 'hint' }, t('🎁 Finish all three for a chest worth +{n} XP', { n: CHEST_XP })));
  $('#goaltext').textContent = t(today >= GOAL ? 'Daily goal reached. See you tomorrow!' : 'One session reaches the daily goal and keeps your streak alive.');
  $('#planList').replaceChildren(...dailyPlan(lang, stats.lessons, iso()).map((s) => h('li', {}, planName(s))));
  const next = nextLesson(lang, stats.lessons);
  $('#continueBtn').textContent = t('Course: {title} →', { title: lessonTitle(next) });
  $('#continueBtn').onclick = () => openLesson(next);
  $('#asrNotice').hidden = !asrAvailable() || !!settings.asrSeen || !$('#start').hidden;
  $('#asrNoticeToggle').checked = settings.asr !== false;
  $('#diffPick').querySelectorAll('button').forEach((b) => b.classList.toggle('on', b.dataset.diff === diff()));
  $('#diffAbout').textContent = t(DIFFICULTY[diff()].about);
}
$('#diffPick').replaceChildren(...Object.entries(DIFFICULTY).map(([k, d]) => {
  const b = h('button', { onclick: () => { settings.diff = k; persist(); renderHome(); } }, t(d.name));
  b.dataset.diff = k;
  return b;
}));
$('#asrNoticeToggle').onchange = (e) => { settings.asr = e.target.checked; persist(); };
$('#asrNoticeOk').onclick = () => { settings.asrSeen = true; persist(); render(); };

const UNIT_COLORS = ['#7c7cff', '#2bb5a0', '#e0a52b', '#e0607e', '#e07b39', '#3d9be0', '#a06bff', '#3ddc84'];
const KIND_ICON = { warm: '🤸', say: '🗣️', pairs: '⚖️', twister: '🌀', read: '📖', free: '🎤' };
const SWING = [0, 52, 78, 52, 0, -52, -78, -52]; // the path's sideways offsets, in px
function renderCourse() {
  const all = lessonsOf(lang), next = nextLesson(lang, stats.lessons), got = all.reduce((s, l) => s + (stats.lessons[l.id]?.stars ?? 0), 0);
  $('#courseEyebrow').textContent = `${tn(all.length, '{n} lesson', '{n} lessons')} · ${tn(COURSE.units.length, '{n} unit', '{n} units')} · ★ ${got} / ${all.length * 3}`;
  $('#courseTitle').textContent = t(lang === 'sk' ? 'Slovak diction' : 'English pronunciation');
  let k = 0;
  inView.disconnect(); // the old scene birds are about to go
  acting.clear();
  $('#units').replaceChildren(...COURSE.units.map((u, ui) => {
    const ustars = u.lessons.reduce((s, l) => s + (stats.lessons[l.id]?.stars ?? 0), 0), color = UNIT_COLORS[ui % UNIT_COLORS.length];
    return h('div', { className: 'unit' },
      h('div', { className: 'unit-banner', style: `--uc:${color}` }, h('small', {}, t('Unit {n}', { n: ui + 1 })), h('b', {}, `${u.icon} ${u.title}`), h('span', {}, `★ ${ustars} / ${u.lessons.length * 3}`), h('em', {}, u.about)),
      h('div', { className: 'path' }, ...u.lessons.map((l) => {
        const open = unlocked(l.id, stats.lessons), s = stats.lessons[l.id]?.stars ?? 0, x = SWING[k++ % SWING.length];
        const n = h('button', { className: `node${l === next ? ' next' : ''}${s ? ' done' : ''}${x > 0 ? ' flip' : ''}`, onclick: () => openLesson(l), disabled: !open, title: lessonTitle(l), style: `--x:${x}px;--uc:${color}` },
          h('span', {}, open ? (s ? '★' : KIND_ICON[l.kind]) : '🔒'), h('em', {}, l.title));
        if (s) n.append(h('i', {}, '★'.repeat(s)));
        if (l === next) {
          const b = h('kiko-bird', {});
          b.setAttribute('size', '60');
          b.toggleAttribute('festive', FESTIVE);
          n.prepend(h('b', { className: 'start' }, t('START')), b);
        }
        return n;
      })), u.kiko ? scene(u.kiko) : null);
  }));
  sceneFit.observe($('#units'));
  fitScenes();
}

// ---------- the unit scenes: one decorative Kiko per unit, doing its unit's move now and then ----------
const REDUCED = matchMedia('(prefers-reduced-motion: reduce)');
const acting = new Set(); // scene birds waiting to be on screen
const inView = new IntersectionObserver((es) => es.forEach((e) => { e.target.inView = e.isIntersecting; e.target.wake?.(); }), { threshold: 0.5 });
document.addEventListener('visibilitychange', () => acting.forEach((b) => b.wake?.()));
const pause = (ms) => new Promise((r) => setTimeout(r, ms));
const onStage = (b) => new Promise((r) => {
  b.wake = () => { if (b.inView && !document.hidden) { b.wake = null; acting.delete(b); r(); } };
  acting.add(b);
  b.wake();
});

function scene([mood, ...steps]) {
  const b = h('kiko-bird', { className: 'scene' });
  b.setAttribute('calm', ''); // its unit's move replaces the random habits
  b.setAttribute('aria-hidden', 'true');
  b.toggleAttribute('festive', FESTIVE);
  (async () => {
    await customElements.whenDefined('kiko-bird');
    inView.observe(b);
    // A removed bird stays parked in onStage forever and is collected with its unit.
    while (!REDUCED.matches) {
      await onStage(b);
      await pause(2500 + Math.random() * 4000);
      if (!b.isConnected) return;
      if (!b.inView || document.hidden) continue;
      b.setAttribute('mood', mood);
      for (const s of steps) await (typeof s === 'number' ? pause(s) : b.play(s));
      b.setAttribute('mood', 'idle');
    }
  })();
  return b;
}

// Places each scene bird in the widest gap beside its path, clear of nodes, labels and the START bubble,
// re-run whenever the course resizes (also when its tab first shows); a bird with no gap hides.
function fitScenes() {
  for (const path of document.querySelectorAll('#units .path')) {
    const b = path.nextElementSibling;
    if (!b?.classList.contains('scene')) continue;
    const box = path.getBoundingClientRect();
    if (!box.width) continue;
    const pad = 10, mid = box.width / 2;
    const blocks = [...path.querySelectorAll('.node, .node em, .node i, .node .start, .node kiko-bird')].map((el) => {
      const r = el.getBoundingClientRect(), grow = pad + (el.matches('.next') ? 13 : 0);
      return [r.left - box.left - grow, r.top - box.top - grow, r.right - box.left + grow, r.bottom - box.top + grow];
    });
    const free = (x, y, s) => blocks.every(([l, t, r, btm]) => x + s <= l || x >= r || y + s <= t || y >= btm);
    let spot = null;
    for (const s of box.width >= 560 ? [112, 96] : [96, 84]) {
      // From the unit's middle outwards, the spot nearest the path that fits.
      const ys = [];
      for (let y = 0; y + s <= box.height; y += 6) ys.push(y);
      ys.sort((a, c) => Math.abs(a + s / 2 - box.height / 2) - Math.abs(c + s / 2 - box.height / 2));
      for (const y of ys) {
        for (let d = s / 2 + 40; d <= Math.min(mid - s / 2, 250) && !spot; d += 6) {
          for (const side of [-1, 1]) if (!spot && free(mid + side * d - s / 2, y, s)) spot = { x: mid + side * d - s / 2, y, s, side };
        }
        if (spot) break;
      }
      if (spot) break;
    }
    b.hidden = !spot;
    if (!spot) continue;
    b.setAttribute('size', spot.s);
    b.style.left = `${spot.x}px`;
    b.style.top = `${spot.y + path.offsetTop}px`;
    b.classList.toggle('left', spot.side < 0);
  }
}
const sceneFit = new ResizeObserver(fitScenes);

const starsText = (n) => (n ? '★'.repeat(n) : '');
function renderPractice() {
  $('#twList').replaceChildren(...TWISTERS[lang].map((tw) => {
    const lv = twLevel(stats.lessons, lang, tw.id), rec = stats.lessons[twKey(lang, tw.id)] ?? {};
    // The badge shows the fastest rung with a best; the dots, which rungs hold.
    const pbAt = TW_LEVELS.findLastIndex((_, i) => rec[`p${i}`]);
    return h('button', { className: 'pick', onclick: () => openTwister(tw, lv) },
      h('span', {}, h('b', { lang: COURSE.lang }, tw.text), h('small', {}, tn(TW_LEVELS[lv], 'Next: {n} syllable a second', 'Next: {n} syllables a second'),
        h('span', { className: `tag${tw.trad ? '' : ' own'}` }, t(tw.trad ? 'traditional' : 'practice sentence')))),
      h('em', { className: 'twbest' }, h('span', { className: 'dots', ariaLabel: t('Speed ladder') }, TW_LEVELS.map((_, i) => (twHeld(rec, i) ? '●' : '○')).join('')),
        ...(pbAt >= 0 ? [h('small', {}, `${RUNGS()[pbAt]} · ${pbText(rec, pbAt)}`)] : [])));
  }));
  $('#pairList').replaceChildren(...PAIRS[lang].map((p) => {
    const id = `pr:${lang}:${p.id}`;
    return h('button', { className: 'pick', onclick: () => openSet(id, p.title, p.pairs.map((text) => ({ text, tip: pairTip(lang, text) }))) },
      h('span', {}, h('b', { lang: COURSE.lang }, p.title), h('small', { lang: COURSE.lang }, p.pairs.join(' · '))), h('em', {}, starsText(stats.lessons[id]?.stars ?? 0)));
  }));
  $('#readList').replaceChildren(...READINGS[lang].map((r) => {
    const id = `rd:${lang}:${r.id}`;
    return h('button', { className: 'pick', onclick: () => openSet(id, r.title, [{ text: r.text }], { rate: r.rate, mode: 'band', focus: ['pause', 'end'] }) },
      h('span', {}, h('b', { lang: COURSE.lang }, r.title), h('small', {}, tn(r.rate, '{n} syllable a second', '{n} syllables a second'))), h('em', {}, starsText(stats.lessons[id]?.stars ?? 0)));
  }));
}

// One-series line chart with a hover readout, and its numbers in a table.
function lineChart(title, pts, fmt, sub) {
  const box = h('div', { className: 'card chart' });
  box.append(h('div', { className: 'chart-head' }, h('span', {}, title), h('b', {}, pts.length ? fmt(pts.at(-1).v) : '–')), h('div', { className: 'hint' }, sub));
  if (pts.length < 2) { box.append(h('p', { className: 'hint' }, t(pts.length ? 'One more day to draw a trend.' : 'No data yet.'))); return box; }
  const W = 320, H = 120, L = 40, R = 10, T = 8, B = 18, vs = pts.map((p) => p.v);
  let lo = Math.min(...vs), hi = Math.max(...vs);
  if (hi - lo < 1e-9) { lo -= 0.05; hi += 0.05; }
  const x = (i) => L + (i * (W - L - R)) / (pts.length - 1), y = (v) => T + (1 - (v - lo) / (hi - lo)) * (H - T - B);
  const d = pts.map((p, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(p.v).toFixed(1)}`).join('');
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);
  box.insertAdjacentHTML('beforeend', `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(title)}">
    <line x1="${L}" x2="${W - R}" y1="${y(hi)}" y2="${y(hi)}" stroke="#252b38"/><line x1="${L}" x2="${W - R}" y1="${y(lo)}" y2="${y(lo)}" stroke="#252b38"/>
    <text x="${L - 4}" y="${y(hi) + 3}" text-anchor="end">${esc(fmt(hi))}</text><text x="${L - 4}" y="${y(lo) + 3}" text-anchor="end">${esc(fmt(lo))}</text>
    <text x="${L}" y="${H - 4}">${esc(pts[0].label)}</text><text x="${W - R}" y="${H - 4}" text-anchor="end">${esc(pts.at(-1).label)}</text>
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

function renderProgress() {
  const lv = levelOf(stats.xp), all = lessonsOf(lang), totalStars = all.reduce((s, l) => s + (stats.lessons[l.id]?.stars ?? 0), 0);
  const minutes = Math.floor(Object.values(stats.days).reduce((s, d) => s + (d.sec ?? 0), 0) / 60);
  const tile = (v, label) => h('div', { className: 'tile' }, h('b', {}, v), h('span', {}, label));
  const tierNow = tierOf(lv.level);
  $('#tiers').replaceChildren(...TIERS.map((tier) => h('div', { className: `tier${tier === tierNow ? ' on' : ''}${lv.level < tier.from ? ' locked' : ''}`, style: `--tc:${tier.color}` },
    h('span', {}, tier.icon), h('b', {}, t(tier.name)), h('small', {}, t('Lv {n}+ · {xp} XP', { n: tier.from, xp: num(levelXP(tier.from)) })))));
  const st = streak(stats);
  $('#tiles').replaceChildren(
    tile(t('Lv {n}', { n: lv.level }), t(lv.title)), tile(num(stats.xp), t('XP in total')),
    tile(`🔥 ${st}`, tn(st, 'day streak · best {best}', 'day streak · best {best}', { best: bestStreak(stats) })),
    tile(`★ ${totalStars}`, t('of {n} stars in this course', { n: all.length * 3 })), tile(num(minutes), tn(minutes, 'minute of practice', 'minutes of practice')),
    tile(num(stats.words), tn(stats.words, 'word said clearly', 'words said clearly')),
  );
  const short = (k) => date(k, { day: 'numeric', month: 'short' });
  const days = Object.entries(stats.days).sort(([a], [b]) => a.localeCompare(b));
  const trend = (n, v, fmt, title, sub) => (days.some(([, d]) => d[n]) ? [lineChart(title, days.filter(([, d]) => d[n]).map(([k, d]) => ({ label: short(k), v: v(d) })), fmt, sub)] : []);
  $('#charts').replaceChildren(
    soundsCard(stats, lang, openLesson),
    lineChart(t('Score'), days.filter(([, d]) => d.n).map(([k, d]) => ({ label: short(k), v: d.sum / d.n })), pct, t("Average score of each day's takes. Higher is better.")),
    lineChart(t('Words right'), days.filter(([, d]) => d.an).map(([k, d]) => ({ label: short(k), v: d.acc / d.an })), pct, t('Share of words the speech recognition understood.')),
    lineChart(t('Tempo'), days.filter(([, d]) => d.rn).map(([k, d]) => ({ label: short(k), v: d.rate / d.rn })), (v) => t('{n} syl/s', { n: num(v, 1) }), t('Average syllables a second, without pauses.')),
    ...(days.some(([, d]) => d.mpt) ? [lineChart(t('Breath on sss'), days.filter(([, d]) => d.mpt).map(([k, d]) => ({ label: short(k), v: d.mpt })), (v) => `${num(v, 1)} s`, t('Longest breath out on sss each day, in seconds. Longer is better.'))] : []),
    // Trends from each take, drawn once there is something to draw.
    // Fade is drawn below zero, so a line climbing towards 0 dB reads as better, like the other charts.
    ...trend('dn', (d) => -d.drop / d.dn, (v) => (v > -0.05 ? '0 dB' : `−${num(-v, 1)} dB`), t('Ending fade'), t('How much quieter your sentence endings got. Closer to 0 dB is better.')),
    ...trend('tn', (d) => d.tempo / d.tn, pct, t('Tempo vs target'), t('Your tempo as a share of the target. 100% is right on it.')),
    ...trend('sn', (d) => d.sib / d.sn, pct, t('s and sh contrast'), t('Share of takes where s and sh sounded clearly different. Higher is better.')),
  );
  const facts = { streak: st, level: lv.level };
  $('#badges').replaceChildren(...BADGES.map((b) => {
    const k = badgeTier(b, stats, facts), v = b.value(stats, facts), next = b.steps[k], tier = TIERS[k - 1];
    const from = k ? b.steps[k - 1] : 0, prog = next === undefined ? 1 : Math.max(0, Math.min(1, (v - from) / (next - from)));
    return h('div', { className: `badge${k ? '' : ' locked'}`, style: tier ? `--tier:${tier.color}` : '' },
      h('i', {}, b.icon), h('b', {}, k ? badgeName(b, k) : t(b.name)),
      h('span', { className: 'pips' }, ...TIERS.map((x, j) => h('span', { className: j < k ? 'on' : '', style: `--c:${x.color}` }))),
      next === undefined ? t('Diamond: the top tier.') : t('{tier}: {goal}', { tier: t(TIERS[k].name), goal: tn(next, b.one, b.desc) }),
      h('span', { className: 'bar' }, h('span', { style: `width:${prog * 100}%` })));
  }));
  $('#asrToggle').checked = asrOn();
  $('#asrToggle').disabled = !asrAvailable();
  $('#asrInfo').textContent = asrAvailable()
    ? t("Your browser's speech recognition checks each word. In Safari it may send audio to Apple, in Chrome to Google. Off: only the measures on this device score you.")
    : t('This browser has no speech recognition, so the measures on this device score you: tempo, syllables, loudness, endings and melody.');
  document.querySelectorAll('#langPick button').forEach((b) => b.classList.toggle('on', b.dataset.lang === lang));
}
$('#asrToggle').onchange = (e) => { settings.asr = e.target.checked; settings.asrSeen = true; persist(); render(); };

// ---------- sync and backup ----------
function mergeIn(other) {
  if (readOnly) throw new NewerData('this save is from a newer app');
  const before = structuredClone(stats);
  const st = mergeStats(stats, other.stats), se = mergeSettings(settings, other.settings);
  for (const k of Object.keys(stats)) delete stats[k];
  for (const k of Object.keys(settings)) delete settings[k];
  Object.assign(stats, st); Object.assign(settings, se);
  persist(); render();
  const m = mergeSummary(before, stats);
  return m.xp || m.lessons || m.days ? t('Merged: +{xp} XP, lessons: {lessons}, days: {days}.', m) : t('Already in sync: nothing new to merge.');
}
async function syncFrom(code) {
  let msg;
  try { msg = `${mergeIn(await decodeSync(code))} ${t('Now send your progress back from this device so both match.')}`; }
  catch (e) { msg = e instanceof NewerData ? newerMsg() : t('That is not a valid Kiko Talk sync link. Nothing was changed.'); }
  $('#syncMsg').textContent = msg;
  toast(msg);
}
$('#syncSend').onclick = async () => {
  persist();
  const url = `${location.origin}${location.pathname}#sync=${await encodeSync(stats, settings)}`;
  if (matchMedia('(pointer: coarse)').matches && navigator.share) {
    try { await navigator.share({ title: t('Kiko Talk'), url }); $('#syncMsg').textContent = t('Open the link on your other device.'); return; }
    catch (e) { if (e.name === 'AbortError') return; }
  }
  let copied = true;
  try { await navigator.clipboard.writeText(url); } catch { copied = false; }
  const box = h('input', { className: 'paste', readOnly: true, value: url, onfocus: (e) => e.target.select() });
  $('#syncMsg').replaceChildren(copied ? t('Link copied. Send it to your other device with Messages or AirDrop and open it there.') : t('Copy this link to your other device:'), box);
};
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
setTimeout(syncFromHash);
addEventListener('hashchange', syncFromHash);

$('#backupSave').onclick = async () => {
  persist();
  const data = JSON.stringify({ app: 'hovor', v: 1, saved: new Date().toISOString(), stats, settings });
  const name = `kiko-talk-backup-${iso(new Date())}.json`;
  const file = new File([data], name, { type: 'application/json' });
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
  if (b?.app !== 'hovor' || !b.stats || typeof b.stats !== 'object' || Array.isArray(b.stats)) { $('#backupMsg').textContent = t('That file is not a Kiko Talk backup.'); return; }
  const refused = (err) => { $('#backupMsg').textContent = err instanceof NewerData ? newerMsg() : t('That file is not a Kiko Talk backup.'); };
  const merge = () => {
    try { const m = migrate(b); $('#backupMsg').textContent = mergeIn({ stats: m.stats, settings: cleanSettings(m.settings) }); }
    catch (err) { refused(err); }
  };
  const replace = () => {
    let next;
    try { if (readOnly) throw new NewerData('this save is from a newer app'); next = restoreBackup(settings, b); } catch (err) { refused(err); return; }
    for (const k of Object.keys(stats)) delete stats[k];
    for (const k of Object.keys(settings)) delete settings[k];
    Object.assign(stats, next.stats); Object.assign(settings, next.settings);
    persist(); location.reload();
  };
  $('#backupMsg').replaceChildren(t('Merge it with the progress here, or replace this progress with it?'),
    h('span', { className: 'row' }, h('button', { onclick: merge }, t('Merge')), h('button', { onclick: replace }, t('Replace'))));
};

function render() { renderHud(); renderHome(); renderCourse(); renderPractice(); renderProgress(); }

function goTab(tab) {
  document.querySelectorAll('nav.tabs button').forEach((x) => {
    x.classList.toggle('on', x.dataset.go === tab);
    if (x.dataset.go === tab) x.setAttribute('aria-current', 'page'); else x.removeAttribute('aria-current');
  });
  document.querySelectorAll('section[data-tab]').forEach((s) => (s.hidden = s.dataset.tab !== tab));
  render();
  scrollTo(0, 0);
}
document.querySelectorAll('nav.tabs button').forEach((b) => (b.onclick = () => goTab(b.dataset.go)));
$('#todayBtn').onclick = todaySession;
$('#micCheck').onclick = micCheck;
$('#analyzer').onclick = openAnalyzer;
document.querySelectorAll('[data-lang]').forEach((b) => (b.onclick = () => { persist(); setLang(b.dataset.lang); }));
// While the welcome screen shows, the app behind it is out of reach for keyboard and screen readers.
const behindStart = () => [...document.body.children].filter((el) => el.id !== 'start' && el.tagName !== 'SCRIPT');
behindStart().forEach((el) => (el.inert = true));
$('#startBtn').focus();
$('#startBtn').onclick = async () => {
  await startAudio();
  $('#start').hidden = true;
  behindStart().forEach((el) => (el.inert = false));
  wakeLock();
  renderHome(); // greets now that Today is visible
};

eng.micMode = settings.micMode ?? 'voice';
render();
if ('serviceWorker' in navigator) navigator.serviceWorker.register('./sw.js');
$('#startBird').play?.('fly-in');
