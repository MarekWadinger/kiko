import { midiName } from './pitch.js';
import { eng, startAudio, revive, setMicMode, micSettings, tone, phrase, song, sleep, cancel, token, guard, watch, Cancelled, now, isBlack } from './engine.js';
import { UNITS, LESSONS, VOICES, VOICE_TYPES, SONGS, TYPICAL, voiceType, closestSingers, containingSingers, songFit, voiceOf, KARAOKE, songKey, lessonById, unitOf, rounds, stars, unlocked, nextLesson, dailyPlan, quizQuestion, center } from './course.js';
import { fresh, day, addXP, recordNote, levelOf, streak, bestStreak, GOAL, BADGES, newBadges, iso } from './game.js';

const $ = (s) => document.querySelector(s);
const h = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };
const load = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };
const mean = (a) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : null);
const pct = (x) => `${Math.round(x * 100)}%`;

const settings = load('settings', null) ?? { low: 48, high: 67, tol: 25, fresh: true };
const stats = fresh(load('stats', {}));
const persist = () => { localStorage.setItem('stats', JSON.stringify(stats)); localStorage.setItem('settings', JSON.stringify(settings)); };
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
function bump(good) {
  combo = good ? combo + 1 : 0;
  stats.bestCombo = Math.max(stats.bestCombo, combo);
  $('#combo').textContent = combo >= 3 ? `Combo ×${combo}` : '';
}
eng.onNote = (s) => bump(s.score >= 0.7);

function toast(text) {
  const t = h('div', { className: 'toast' }, text);
  document.body.append(t);
  setTimeout(() => t.remove(), 2600);
}
function confetti() {
  for (let i = 0; i < 40; i++) {
    const c = h('i', { className: 'cf' });
    c.style.cssText = `left:${Math.random() * 100}vw;background:hsl(${Math.floor(Math.random() * 360)} 90% 60%);animation-delay:${Math.random() * 0.4}s`;
    document.body.append(c);
    setTimeout(() => c.remove(), 3000);
  }
}
function checkBadges() {
  const won = newBadges(stats, {
    streak: streak(stats), span: settings.high - settings.low, level: levelOf(stats.xp).level,
    allDone: LESSONS.every((l) => stats.lessons[l.id]?.stars),
  });
  won.forEach((b, i) => setTimeout(() => toast(`${b.icon} Badge: ${b.name}`), i * 900));
  return won;
}
function gain(n) {
  const before = levelOf(stats.xp).level;
  addXP(stats, n);
  const after = levelOf(stats.xp);
  if (after.level > before) { toast(`🎉 Level ${after.level}: ${after.title}`); confetti(); }
}

// ---------- activity screen ----------
function act({ title, step = '', text = '', stage = false, progress = null }) {
  $('#actTitle').textContent = title;
  $('#actStep').textContent = step;
  $('#actText').textContent = text;
  $('#actBar').style.width = progress === null ? '0' : `${progress * 100}%`;
  for (const id of ['#actBig', '#actTimer', '#actQuiz', '#actResult', '#actBtns']) $(id).replaceChildren();
  if (stage) { if ($('#stage').parentNode !== $('#actStage')) $('#actStage').append($('#stage')); }
  else $('#practiceStage').append($('#stage'));
}
// Shows buttons and resolves with the index of the one tapped.
const buttons = (...labels) => new Promise((r) => $('#actBtns').replaceChildren(
  ...labels.map((l, i) => h('button', { className: i ? '' : 'go', onclick: () => r(i) }, l))));

function countdown(sec, label) {
  let over = false;
  const tick = (async () => {
    for (let s = sec; s > 0 && !over; s--) { $('#actTimer').textContent = `${s}s`; await sleep(1); }
  })();
  return Promise.race([buttons(label), tick]).then(() => { over = true; $('#actTimer').textContent = ''; });
}

async function run(flow) {
  cancel();
  const tok = token();
  combo = 0;
  $('#combo').textContent = '';
  $('#act').hidden = false;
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
  $('#act').hidden = true;
  $('#practiceStage').append($('#stage'));
  eng.tol = settings.tol;
  eng.view = { lo: settings.low - 3, hi: settings.high + 3 };
  persist();
  render();
}
$('#actClose').onclick = closeAct;

// ---------- lessons ----------
function finish(lesson, score, cents) {
  const prev = stats.lessons[lesson.id] ?? { best: 0, stars: 0, plays: 0 }, st = stars(score);
  const xp = Math.round(score * 100) + 25 * Math.max(0, st - prev.stars); // bonus for each new star
  stats.lessons[lesson.id] = { best: Math.max(prev.best, score), stars: Math.max(prev.stars, st), plays: prev.plays + 1 };
  gain(xp);
  persist();
  return { lesson, score, cents, stars: st, xp, newBest: prev.plays > 0 && score > prev.best, badges: checkBadges() };
}

function showResult(res) {
  act({ title: `${res.lesson.id} ${res.lesson.title}`, progress: 1 });
  const next = res.stars ? '' : ' 60% earns a star. Try again!';
  $('#actResult').append(
    h('div', { className: 'stars' }, ...[1, 2, 3].map((i) => h('span', { className: i <= res.stars ? 'on' : '', style: `animation-delay:${i * 0.25}s` }, '★'))),
    h('div', { className: 'huge' }, pct(res.score)),
    h('p', {}, (res.cents !== null ? `On average ${Math.round(res.cents)}¢ off pitch.` : '') + next),
    h('p', { className: 'xp' }, `+${res.xp} XP${res.newBest ? ' · new best!' : ''}`),
    ...res.badges.map((b) => h('p', {}, `${b.icon} New badge: ${b.name}`)),
  );
  if (res.stars) confetti();
}

async function singLesson(g, lesson) {
  const rs = rounds(lesson, settings.low, settings.high);
  if (!rs.length) {
    act({ title: lesson.title, text: 'Your saved range is too narrow for this lesson. Redo the range check in Practice, then come back.' });
    await g(buttons('OK'));
    return null;
  }
  eng.tol = lesson.tol;
  const out = [];
  for (const [i, r] of rs.entries()) {
    const text = lesson.kind === 'sustain' ? `Hold ${midiName(r.notes[0])} steady until its bar ends.`
      : r.listen ? `Listen, then sing it back: ${r.notes.map(midiName).join(' ')}` : 'You hear the first note. Sing the rest from the bars.';
    act({ title: `${lesson.id} ${lesson.title}`, step: `${i + 1}/${rs.length}`, text, stage: true, progress: i / rs.length });
    const res = await g(phrase(r.notes, r.beat, { listen: r.listen }));
    res.forEach((x, k) => { out.push(x); recordNote(stats, r.notes[k], x.score, x.cents); });
  }
  return finish(lesson, mean(out.map((x) => x.score)), mean(out.map((x) => x.cents).filter((c) => c !== null)));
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
    act({ title: `${lesson.id} ${lesson.title}`, step: `${i + 1}/${count}`, text: lesson.quiz === 'hl' ? 'Is the second note higher or lower?' : 'Which interval is it?', progress: i / count });
    playQ(q);
    const box = $('#actQuiz');
    const pick = await g(new Promise((r) => {
      box.append(...q.options.map((o, k) => h('button', { onclick: () => r(k) }, o)));
      $('#actBtns').append(h('button', { onclick: () => playQ(q) }, '↻ Play again'));
    }));
    const right = pick === q.answer;
    ok += right;
    stats.ear[0] += right;
    stats.ear[1]++;
    bump(right);
    box.children[q.answer].classList.add('right');
    if (!right) box.children[pick].classList.add('wrong');
    $('#actText').textContent = `${right ? '✓ Right.' : '✗ Not quite.'} ${q.explain}`;
    if (right) await g(sleep(1.3));
    else if (await g(buttons(i + 1 < count ? 'Next' : 'Finish', '↻ Hear it again'))) { playQ(q); await g(buttons('Next')); }
  }
  return finish(lesson, ok / count, null);
}

const playLesson = (g, lesson, count) => (lesson.kind === 'quiz' ? quizLesson(g, lesson, count ?? lesson.count) : singLesson(g, lesson));

// Standalone lesson from the course map: intro, lesson, result, then go on, retry or stop.
function openLesson(lesson) {
  run(async (g) => {
    for (;;) {
      const tolNote = lesson.tol ? ` In tune means within ${lesson.tol} cents.` : '';
      act({ title: `${lesson.id} ${lesson.title}`, text: lesson.desc + tolNote + (lesson.kind === 'quiz' ? '' : ' Grey bars play first; blue bars are your turn.') });
      await g(buttons('Start'));
      const res = await playLesson(g, lesson);
      if (!res) return;
      showResult(res);
      const nxt = LESSONS[LESSONS.indexOf(lesson) + 1];
      const canNext = nxt && unitOf(nxt) === unitOf(lesson) && unlocked(nxt.id, stats.lessons);
      const b = await g(buttons(...(canNext ? [`Next: ${nxt.title}`] : []), 'Retry', 'Done'));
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
// Seconds of continuous hiss: starts when the level rises above thr, ends after half a second below it.
const hiss = (thr) => new Promise((r) => {
  let start = null, quietSince = null;
  const giveUp = now() + 8;
  const stop = watch((t) => {
    const on = eng.rms > thr;
    if (start === null) {
      if (on) start = t;
      else if (t > giveUp) { stop(); r(0); }
      return;
    }
    $('#actBig').textContent = `${(t - start).toFixed(1)} s`;
    if (on) quietSince = null;
    else if (quietSince === null) quietSince = t;
    else if (t - quietSince > 0.5) { stop(); r(quietSince - start); }
  });
});

const STEPS = {
  async posture(g, label, first) {
    act({ title: 'Posture', step: label, text: 'Stand tall, feet hip-width apart, knees soft. Shoulders down, chin level, jaw loose. Roll your shoulders and shake out your arms.' });
    await g(countdown(20, 'Ready'));
    if (first) gain(10);
  },
  async breath(g, label, first) {
    if (!eng.mic) { act({ title: 'Breath', step: label, text: 'The breath timer needs the microphone. Run the mic check in Practice.' }); return; }
    act({ title: 'Breath', step: label, text: 'Stay quiet for a moment…' });
    const quiet = await g(level(1.5));
    const thr = Math.max(0.004, quiet * 4);
    act({ title: 'Breath', step: label, text: 'Breathe in low, into your belly and lower back. Keep your shoulders still.' });
    for (let k = 4; k > 0; k--) { $('#actBig').textContent = k; await g(sleep(1)); }
    act({ title: 'Breath', step: label, text: 'Now hiss "sssss": slow, even, and as long as you can.' });
    const secs = await g(hiss(thr));
    const best = Math.max(0, ...stats.breath.map((b) => b[1]));
    if (secs >= 1) stats.breath.push([iso(), Math.round(secs * 10) / 10]);
    if (first || secs > best) gain(secs > best ? 20 : 10);
    act({ title: 'Breath', step: label, text: secs < 1 ? "I couldn't hear the hiss. Next time, hiss a little closer to the microphone."
      : `${secs > best && best ? 'New personal best! ' : ''}Trained singers manage 30 seconds or more, and it grows with daily practice.` });
    $('#actBig').textContent = `${secs.toFixed(1)} s`;
  },
  async siren(g, label, first) {
    act({ title: 'Sirens', step: label, stage: true, text: 'Lip trill ("brrr") or hum on "ng", sliding from your lowest note to your highest and back, like a siren. Keep it light, no pushing.' });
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
    await g(countdown(20, 'Done'));
    stop();
    if (first) gain(10);
    if (lo === null || hi - lo < 5) act({ title: 'Sirens', step: label, text: "I didn't catch a clear slide. Go slower at the top and bottom, where you turn around." });
    else {
      const wider = stats.ranges.length && hi - lo > Math.max(...stats.ranges.map((r) => r[2] - r[1]));
      stats.ranges.push([iso(), lo, hi]);
      act({ title: 'Sirens', step: label, text: `You covered ${hi - lo} half steps.${wider ? ' Your widest yet!' : ''}` });
      $('#actBig').textContent = `${midiName(lo)} – ${midiName(hi)}`;
    }
  },
  async hum(g, label, first) {
    const m = center(settings.low, settings.high);
    act({ title: 'Hum', step: label, stage: true, text: `Hum "mmm" on ${midiName(m)}: lips closed, teeth apart. Feel the buzz on your lips and hold it steady.` });
    eng.tol = 40;
    const [r] = await g(phrase([m], 5, { listen: false }));
    recordNote(stats, m, r.score, r.cents);
    if (first) gain(10);
    act({ title: 'Hum', step: label, text: `${pct(r.score)} of the time on ${midiName(m)}.${r.cents !== null ? ` On average ${Math.round(r.cents)}¢ off.` : " I didn't hear the hum: check the level bar in Practice."}` });
  },
  async cooldown(g, label, first) {
    act({ title: 'Cool-down', step: label, text: 'Gentle sighs on "ah", sliding from high to low, five times. Then a few soft hums and a sip of water.' });
    await g(countdown(30, 'Finish'));
    if (first) gain(10);
  },
};

const REPEATABLE = new Set(['breath', 'siren', 'hum']);
async function doStep(g, kind, label) {
  for (let attempt = 0; ; attempt++) {
    await STEPS[kind](g, label, attempt === 0);
    if (!REPEATABLE.has(kind) || !(await g(buttons('Next', '↻ Try again')))) return;
  }
}
const NAMES = { breath: 'Breath', siren: 'Sirens', hum: 'Hum' };
for (const kind of REPEATABLE) $(`#ex-${kind}`).onclick = () => run((g) => doStep(g, kind, NAMES[kind]));

function todaySession() {
  run(async (g) => {
    const plan = dailyPlan(stats.lessons), xp0 = stats.xp;
    for (const [i, step] of plan.entries()) {
      const label = `Step ${i + 1}/${plan.length}`;
      if (step.kind !== 'lesson') { await doStep(g, step.kind, label); continue; }
      const lesson = lessonById(step.id);
      act({ title: `${lesson.id} ${lesson.title}`, step: label, text: lesson.desc });
      await g(buttons('Start'));
      const res = await playLesson(g, lesson, step.count);
      if (res) { showResult(res); $('#actStep').textContent = label; await g(buttons('Continue')); }
    }
    stats.sessions++;
    gain(50);
    persist();
    const won = checkBadges();
    act({ title: 'Session complete 🎉', progress: 1, text: `Great work. 🔥 ${streak(stats)}-day streak.` });
    $('#actBig').textContent = `+${stats.xp - xp0} XP`;
    $('#actResult').append(...won.map((b) => h('p', {}, `${b.icon} New badge: ${b.name}`)));
    confetti();
    await g(buttons('Done'));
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
async function speakerTest() {
  await setMicMode('raw'); // call-style processing cancels the phone's own speaker on purpose
  const saved = eng.offset, misses = [];
  let peak = -Infinity;
  eng.offset = 0;
  for (const [i, m] of [57, 45, 69].entries()) {
    act({ title: 'Mic check', step: '1/3', stage: true, text: `Speaker test ${i + 1}/3: stay quiet while the phone plays ${midiName(m)}…` });
    tone(m, now() + 0.05, 1.8, 0.7);
    await wait(500);
    const r = await record(1.1);
    peak = Math.max(peak, r.peakDb);
    if (r.pitch !== null && r.heard > 0.3) misses.push((r.pitch - m) * 100);
  }
  const med = misses.length ? [...misses].sort((a, b) => a - b)[misses.length >> 1] : null;
  if (misses.length >= 2 && Math.abs(med) < 300) { // octave slips are a different problem, not a calibration
    eng.offset = Math.abs(med) >= 15 ? -Math.round(med) : 0;
    settings.centsOffset = eng.offset;
    persist();
    return { text: eng.offset ? `Speaker test: this phone hears ${Math.round(med) > 0 ? 'sharp' : 'flat'} by ${Math.abs(Math.round(med))} cents, now corrected.` : `Speaker test: pitch accurate to ${Math.abs(Math.round(med))} cents.`,
      report: `heard ${misses.length}/3, misses ${misses.map((c) => Math.round(c)).join(', ')}¢` };
  }
  eng.offset = saved;
  if (peak < -60) return { text: 'Speaker test skipped: this browser only gives a working mic with call processing on, and that filters out the phone\'s own speaker. No correction needed.', report: `unprocessed mic silent (loudest ${Math.round(peak)} dB)` };
  return { text: "Speaker test: the mic didn't hear the test notes (headphones in, or volume down?), so no correction was made.", report: `heard ${misses.length}/3${med !== null ? `, median ${Math.round(med)}¢` : ''}` };
}

function micCheck() {
  run(async (g) => {
    act({ title: 'Mic check', stage: true, text: 'First the phone plays three test notes through its speaker (take headphones off, volume up). Then two 3-second takes: when it says "Sing now", sing a steady "aaah" at normal volume, phone at arm\'s length.' });
    await g(buttons('Start'));
    const cal = await g(speakerTest());
    const res = {};
    for (const [i, mode] of ['raw', 'voice'].entries()) {
      act({ title: 'Mic check', step: `${i + 2}/3`, stage: true, text: 'Getting the microphone ready…' });
      await g(setMicMode(mode));
      await g(wait(1000));
      act({ title: 'Mic check', step: `${i + 2}/3`, stage: true, text: 'Sing now: "aaah"…' });
      res[mode] = await g(record(3));
    }
    const best = res.voice.heard > res.raw.heard + 0.1 ? 'voice' : 'raw';
    settings.micMode = best;
    persist();
    await g(setMicMode(best));
    const b = res[best], pctHeard = pct(b.heard);
    const verdict = b.heard >= 0.4 ? `Fixed: I heard your note (${b.note}) ${pctHeard} of the time with the ${best === 'raw' ? 'raw' : 'call-style'} microphone, and I'll keep using it.`
      : b.peakDb < -60 ? `The microphone delivers almost no sound (loudest ${b.peakDb} dB). Check that nothing covers it, close other apps that use the mic, or try wired headphones with a mic.`
      : `I hear sound (loudest ${b.peakDb} dB) but no clear note. Please copy the report and send it to me.`;
    const report = [`sing mic report ${new Date().toISOString()}`, navigator.userAgent,
      `audio ${eng.ctx.state} ${eng.ctx.sampleRate} Hz, mic ${eng.mic ? 'on' : 'off'} ${eng.error}`,
      `track ${JSON.stringify(micSettings())}`,
      ...['raw', 'voice'].map((m) => `${m}: loudest ${res[m].peakDb} dB, note heard ${pct(res[m].heard)}, clarity ${res[m].clarity}, note ${res[m].note}`),
      `speaker test: ${cal.report}`, `kept: ${best}, pitch correction ${eng.offset}¢`].join('\n');
    act({ title: 'Mic check', progress: 1, text: `${cal.text} ${verdict}` });
    $('#actResult').append(h('pre', { style: 'text-align:left;white-space:pre-wrap;font-size:12px;user-select:text;-webkit-user-select:text' }, report));
    while (await g(buttons('Done', 'Copy report'))) {
      await navigator.clipboard?.writeText(report).then(() => toast('Report copied: paste it to me'), () => toast('Copy failed: select the text instead'));
    }
  });
}
$('#micGo').onclick = micCheck;

// ---------- sing along ----------
const lyricLine = (sg, line, at) => h('span', {}, ...sg.lines[line].map((w, i) => {
  const k = sg.notes.findIndex((n) => n.line === line) + i;
  return h('span', { className: k < at ? 'sung' : k === at ? 'now' : '' }, w === '_' ? '' : w.endsWith('-') ? w.slice(0, -1) : `${w} `);
}));

async function singAlong(g, sg) {
  const key = songKey(sg, settings.low, settings.high), id = `song:${sg.id}`;
  act({ title: sg.title, text: `${sg.by}. Moved ${key === 0 ? 'nowhere: it already fits' : `${Math.abs(key)} half steps ${key > 0 ? 'up' : 'down'}`} to sit in your range. Four clicks count you in.` });
  const opts = h('div', { className: 'karaoke-opts' },
    h('label', {}, h('input', { type: 'checkbox', id: 'kGuide', checked: settings.kGuide ?? true }), ' Guide melody (use headphones for an honest score)'),
    h('label', {}, 'Speed ', h('select', { id: 'kSpeed' }, ...[['0.75', 'Slow'], ['1', 'Normal'], ['1.25', 'Fast']].map(([v, t]) =>
      h('option', { value: v, selected: String(settings.kSpeed ?? 1) === v }, t)))));
  $('#actQuiz').append(opts);
  await g(buttons('Start'));
  settings.kGuide = $('#kGuide').checked;
  settings.kSpeed = +$('#kSpeed').value;
  persist();
  const notes = sg.notes.map((n) => ({ ...n, m: n.m + key, w: n.w === '_' ? '~' : n.w })), beat = 60 / sg.bpm / settings.kSpeed;
  eng.view = { lo: Math.min(...notes.map((n) => n.m)) - 3, hi: Math.max(...notes.map((n) => n.m)) + 3 };
  eng.tol = 50;
  act({ title: sg.title, text: '', stage: true });
  const lyric = h('div', { className: 'lyric' }), nextL = h('div', { className: 'lyric next' });
  $('#actQuiz').append(lyric, nextL);
  let shown = -2;
  const stop = watch(() => {
    const b = (now() - eng.songStart) / beat;
    let at = notes.findIndex((n) => b < n.b + n.d);
    if (at < 0) at = notes.length;
    const line = notes[Math.min(at, notes.length - 1)].line, key2 = `${line}:${at}`;
    if (key2 === shown) return;
    shown = key2;
    lyric.replaceChildren(b < 0 ? h('span', {}, `${Math.ceil(-b)}…`) : lyricLine(sg, line, at));
    nextL.replaceChildren(sg.lines[line + 1] ? lyricLine(sg, line + 1, -1) : '');
    $('#actBar').style.width = `${Math.max(0, Math.min(1, b / sg.beats)) * 100}%`;
  });
  try {
    const res = await g(song(notes, beat, { guide: settings.kGuide }));
    res.forEach((x, k) => recordNote(stats, notes[k].m, x.score, x.cents));
    // Weighted by length: passing notes shorter than the detector's window would otherwise drag the score down.
    const sum = (f) => notes.reduce((a, n, k) => a + f(n, k), 0);
    const r = finish({ id, title: sg.title }, sum((n, k) => n.d * res[k].score) / sum((n) => n.d), mean(res.map((x) => x.cents).filter((c) => c !== null)));
    showResult({ ...r, lesson: { id: '🎤', title: sg.title } });
  } finally { stop(); }
  if ((await g(buttons('Sing it again', 'Done'))) === 0) return singAlong(g, sg);
  closeAct();
}

function renderSongs() {
  $('#songList').replaceChildren(...KARAOKE.map((sg) => {
    const st = stats.lessons[`song:${sg.id}`];
    return h('button', { className: 'match song split pick', onclick: () => run((g) => singAlong(g, sg)) },
      h('div', {}, h('b', {}, sg.title), h('small', {}, sg.by)),
      h('div', { className: 'key' }, st ? '★'.repeat(st.stars) + '☆'.repeat(3 - st.stars) : '▶', h('small', {}, st ? `best ${pct(st.best)}` : '')));
  }));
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
    const found = {};
    for (const [key, text] of [['lo', 'Sing down to your lowest comfortable note and hold it for a second. Try a few times, going a little lower each time.'],
      ['hi', 'Now your highest comfortable note: no straining, no shouting. Hold it for a second.']]) {
      act({ title: 'Range check', step: key === 'lo' ? '1/2' : '2/2', stage: true, text });
      let hold = null;
      const stop = watch((t) => {
        const c = eng.current;
        if (c === null) { hold = null; return; }
        if (!hold || Math.abs(c - hold.m) > 0.5) { hold = { m: c, since: t }; return; }
        if (t - hold.since > 0.5) { // held half a second: count it
          const r = Math.round(hold.m);
          found[key] = key === 'lo' ? Math.min(found.lo ?? r, r) : Math.max(found.hi ?? r, r);
          $('#actBig').textContent = midiName(found[key]);
        }
      });
      await g(buttons('Got it'));
      stop();
    }
    const ok = found.lo != null && found.hi != null && found.hi - found.lo >= 7;
    if (ok) setRange(found.lo, found.hi);
    act({ title: 'Range check', progress: 1, text: ok ? `Your range: ${midiName(found.lo)} to ${midiName(found.hi)}. That sounds like a ${voiceOf(found.lo, found.hi).toLowerCase()}. Exercises now fit it.`
      : "I couldn't hear both ends clearly (they need to be at least a fifth apart). Try again, or pick your voice type:" });
    $('#actQuiz').append(...VOICES.map(([name, lo, hi]) => h('button', { onclick: () => { setRange(lo, hi); $('#actText').textContent = `Saved: ${name}, ${midiName(lo)} to ${midiName(hi)}.`; } }, `${name} ${midiName(lo)}–${midiName(hi)}`)));
    gain(10);
    if (await g(buttons('See my voice type', 'Done')) === 0) { closeAct(); goTab('voice'); }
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
    eng.tol = settings.tol;
    const rs = makeRounds(), scores = [];
    if (!rs.length) { act({ title, text: 'Your range is too small for this one: pick a shorter pattern.' }); await g(buttons('OK')); return; }
    for (const [i, r] of rs.entries()) {
      act({ title, step: `${i + 1}/${rs.length}`, stage: true, progress: i / rs.length, text: `Listen, then sing: ${r.notes.map(midiName).join(' ')}` });
      const res = await g(phrase(r.notes, r.beat, { listen: r.listen }));
      res.forEach((x, k) => { scores.push(x.score); recordNote(stats, r.notes[k], x.score, x.cents); });
    }
    const avg = mean(scores), xp = Math.round(avg * 50);
    gain(xp);
    act({ title, progress: 1, text: `${pct(avg)} in tune.` });
    $('#actBig').textContent = `+${xp} XP`;
    checkBadges();
    await g(buttons('Done'));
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
PATTERNS.forEach(([name], i) => $('#pattern').add(new Option(name, i)));
$('#weakGo').onclick = () => freePractice('Weak-note drill', () => Array.from({ length: 10 }, () => ({ notes: [pickNote()], beat: 1.8, listen: true })));
$('#warmGo').onclick = () => {
  const pat = PATTERNS[$('#pattern').value][1], top = Math.max(...pat), beat = +$('#tempo').value, listen = $('#listenFirst').checked;
  freePractice('Warm-up', () => {
    const rs = [];
    for (let root = settings.low; root + top <= settings.high; root++) rs.push({ notes: pat.map((p) => root + p), beat, listen });
    return rs;
  });
};
$('#rangeGo').onclick = rangeCheck;
$('#rangeNudgeBtn').onclick = rangeCheck;
$('#tol').value = settings.tol;
$('#tol').onchange = () => { settings.tol = +$('#tol').value; eng.tol = settings.tol; persist(); };

// ---------- keyboard ----------
let kbStart = Math.floor(settings.low / 12) * 12;
function renderKeys() {
  const notes = Array.from({ length: 25 }, (_, i) => kbStart + i), whites = notes.filter((m) => !isBlack(m)), w = 100 / whites.length;
  $('#keys').replaceChildren(...notes.map((m) => {
    const k = h('button', { className: isBlack(m) ? 'b' : 'w', onpointerdown: () => eng.ctx && tone(m, now(), 1.2) }, m % 12 === 0 ? midiName(m) : '');
    k.dataset.m = m;
    k.setAttribute('aria-label', midiName(m));
    if (isBlack(m)) { k.style.left = `${whites.filter((x) => x < m).length * w - w * 0.3}%`; k.style.width = `${w * 0.6}%`; }
    return k;
  }));
}
$('#kbDown').onclick = () => { kbStart = Math.max(24, kbStart - 12); renderKeys(); };
$('#kbUp').onclick = () => { kbStart = Math.min(84, kbStart + 12); renderKeys(); };

// ---------- screens ----------
const stepName = (s) => {
  if (s.name) return s.name;
  const l = lessonById(s.id);
  return `${l.kind === 'quiz' ? 'Ear' : 'Lesson'} ${l.id}: ${l.title}`;
};

function renderHome() {
  const lv = levelOf(stats.xp), today = day(stats).xp ?? 0, st = streak(stats);
  $('#lvl').textContent = `Level ${lv.level}`;
  $('#chip').textContent = `${stats.xp} XP`;
  $('#title').textContent = lv.title;
  $('#xpbar').style.width = `${((stats.xp - lv.from) / (lv.to - lv.from)) * 100}%`;
  $('#xptext').textContent = `${lv.to - stats.xp} XP to level ${lv.level + 1}`;
  $('#flame').textContent = `🔥 ${st} day${st === 1 ? '' : 's'}`;
  $('#goalnum').textContent = `${Math.min(today, GOAL)} / ${GOAL}`;
  $('#goalbar').style.width = `${Math.min(1, today / GOAL) * 100}%`;
  $('#goaltext').textContent = today >= GOAL ? 'Daily goal reached. See you tomorrow!' : 'One session reaches the daily goal and keeps your streak alive.';
  $('#rangeNudge').hidden = !settings.fresh;
  $('#planList').replaceChildren(...dailyPlan(stats.lessons).map((s) => h('li', {}, stepName(s))));
  const next = nextLesson(stats.lessons, (l) => l.kind !== 'quiz');
  $('#continueBtn').textContent = `Course: ${next.id} ${next.title} →`;
  $('#continueBtn').onclick = () => openLesson(next);
}

function renderCourse() {
  const next = nextLesson(stats.lessons, (l) => l.kind !== 'quiz');
  $('#units').replaceChildren(...UNITS.map((u) => {
    const got = u.lessons.reduce((s, l) => s + (stats.lessons[l.id]?.stars ?? 0), 0);
    return h('div', {},
      h('div', { className: 'unit-head' }, h('div', { className: 'ic' }, u.icon), h('div', {}, h('b', {}, u.title), h('small', {}, `★ ${got} of ${u.lessons.length * 3}`))),
      h('div', { className: 'lessons' }, ...u.lessons.map((l) => {
        const open = unlocked(l.id, stats.lessons), s = stats.lessons[l.id]?.stars ?? 0;
        return h('button', { className: `lesson${l === next ? ' next' : ''}${s ? ' done' : ''}`, disabled: !open, onclick: () => openLesson(l) },
          h('span', { className: 'id' }, open ? `Lesson ${l.id}` : `🔒 ${l.id}`), h('b', {}, l.title),
          h('span', { className: 'st' }, '★'.repeat(s) + '☆'.repeat(3 - s)));
      })));
  }));
}

// One-series line chart with a hover readout, and its numbers in a table.
function lineChart(title, pts, fmt, sub) {
  const box = h('div', { className: 'card chart' });
  box.append(h('div', { className: 'chart-head' }, h('span', {}, title), h('b', {}, pts.length ? fmt(pts.at(-1).v) : '–')), h('div', { className: 'hint' }, sub));
  if (pts.length < 2) { box.append(h('p', { className: 'hint' }, pts.length ? 'One more session to draw a trend.' : 'No data yet.')); return box; }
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
  box.append(h('details', {}, h('summary', {}, 'Numbers'), h('table', {}, ...pts.map((p) => h('tr', {}, h('td', {}, p.label), h('td', {}, fmt(p.v)))))));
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
    h('div', { className: 'legend' }, h('span', {}, h('i', { style: 'background:var(--accent)' }), 'Your range'), h('span', {}, h('i', { style: 'background:#8f95a8' }), `Typical ${vt.name.toLowerCase()} range`))];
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
  const keyText = ({ key }) => (key === 0 ? 'Original key' : `${key > 0 ? 'Up' : 'Down'} ${Math.abs(key)}`);
  const keyNote = ({ key, octave }, a, b) => [key ? `half step${Math.abs(key) > 1 ? 's' : ''}` : '', octave > 0 ? 'octave up' : octave < 0 ? 'octave down' : '', range(a, b)].filter(Boolean).join(' · ');
  return [
    ...(fits.length ? fits.map(({ sg: [t, artist, a, b], fit }) => h('div', { className: 'match song split' },
      h('div', {}, h('b', {}, t), h('div', { className: 'hint' }, artist)), h('div', { className: 'key' }, keyText(fit), h('small', {}, keyNote(fit, a, b)))))
      : [h('p', { className: 'hint' }, 'None of the songs I have data for fits yet. Widen your range with the Sirens and the course.')]),
    ...(stretch.length ? [eyebrow('Stretch goals'), ...stretch.map(({ sg: [t, artist, a, b], need }) => h('div', { className: 'match song split' },
      h('div', {}, h('b', {}, t), h('div', { className: 'hint' }, artist)), h('div', { className: 'key' }, `+${need}`, h('small', {}, `half step${need > 1 ? 's' : ''} more · ${range(a, b)}`))))] : []),
  ];
}

// All seven voice types, the typical untrained ranges, and you, on one note axis.
function typeChart(lo, hi, mine) {
  const rows = [...[...VOICE_TYPES].reverse().map((v) => [v.name, v.lo, v.hi, v.name === mine ? 'mine' : '']),
    ...TYPICAL.map(([n, a, b]) => [n, a, b, 'typical']), ...(mine ? [['You', lo, hi, 'you']] : [])];
  const min = Math.min(40, lo) - 1, max = Math.max(84, hi) + 1, x = (m) => ((m - min) / (max - min)) * 100;
  const grid = [];
  for (let c = Math.ceil(min / 12) * 12; c <= max; c += 12) grid.push(h('span', { style: `left:${x(c)}%` }, h('b', {}, c === 60 ? 'C4 · middle C' : midiName(c))));
  return h('div', { className: 'types' }, h('div', { className: 'type-grid' }, ...grid),
    ...rows.map(([name, a, b, cls]) => h('div', { className: `type-row ${cls}` },
      h('label', { style: `left:min(${x(a)}%, 52%)` }, name, h('small', {}, range(a, b))),
      h('i', { style: `left:${x(a)}%;width:${x(b) - x(a)}%` }))),
    h('div', { className: 'types-pad' }));
}

function renderVoice() {
  const lo = settings.low, hi = settings.high, vt = voiceType(lo, hi), span = hi - lo, known = !settings.fresh;
  const singerSrc = h('p', { className: 'small' }, 'Singer ranges are full reported ranges, falsetto and whistle notes included, from ',
    h('a', { href: 'https://vocalcheck.io/celebrity-vocal-ranges/', target: '_blank', rel: 'noopener' }, 'vocalcheck.io'), '. Their songs use far less.');
  const inside = containingSingers(lo, hi);
  $('#voice').replaceChildren(
    eyebrow('Your voice type'),
    ...(known ? [
      h('div', { className: 'hero' }, `You are a ${vt.name}`),
      h('p', { className: 'lede' }, vt.about),
      h('div', { className: 'card lohi' },
        h('div', {}, h('small', {}, 'Lowest'), h('b', {}, midiName(lo))),
        h('div', { className: 'mid' }, `${(span / 12).toFixed(1)} octaves`),
        h('div', {}, h('small', {}, 'Highest'), h('b', {}, midiName(hi)))),
      eyebrow('Your range on the piano'),
      h('div', { className: 'card' }, ...piano(lo, hi, vt)),
      h('div', { className: 'card' },
        eyebrow('Closest to your range'), h('p', { className: 'hint' }, 'Singers whose range is most like yours.'), ...matches(closestSingers(lo, hi), lo, hi),
        ...(inside.length ? [eyebrow('Your range fits inside'), h('p', { className: 'hint' }, 'Every note you can sing is within their range.'), ...matches(inside, lo, hi)] : []),
        singerSrc),
      h('div', { className: 'card' },
        eyebrow('Songs that fit your range'), h('p', { className: 'hint' }, 'Each fits between your lowest and highest note, in the key shown.'), ...songList(lo, hi),
        h('p', { className: 'small' }, 'Song ranges are the lowest and highest sung notes of the recording, from sheet music via ',
          h('a', { href: 'https://findkaraoke.net/karaoke-song-list', target: '_blank', rel: 'noopener' }, 'findkaraoke.net'), '.')),
      h('button', { className: 'big ghost', onclick: rangeCheck }, 'Redo the range check'),
    ] : [
      h('div', { className: 'hero' }, 'Find your voice'),
      h('p', { className: 'lede' }, 'Sing your lowest and highest comfortable notes. In a minute you will know your voice type, which singers share your range, and which songs fit you.'),
      h('button', { className: 'go big', onclick: rangeCheck }, 'Check my range'),
    ]),
    eyebrow('The seven voice types'),
    h('div', { className: 'card' }, typeChart(lo, hi, known ? vt.name : null),
      h('p', { className: 'small' }, 'Standard comfortable ranges. Trained singers often reach a few half steps beyond them.')),
    h('div', { className: 'card' }, ...VOICE_TYPES.map((v) => h('div', { className: `vt${known && v.name === vt.name ? ' mine' : ''}` },
      h('div', { className: 'split' }, h('b', {}, v.name + (known && v.name === vt.name ? ' · you' : '')), h('span', {}, `${range(v.lo, v.hi)} · ${v.who}`)),
      h('p', { className: 'hint' }, v.about), h('p', { className: 'small' }, `Famous: ${v.famous}`)))),
  );
}

function renderProgress() {
  const lv = levelOf(stats.xp), totalStars = LESSONS.reduce((s, l) => s + (stats.lessons[l.id]?.stars ?? 0), 0);
  const minutes = Math.round(Object.values(stats.days).reduce((s, d) => s + (d.sec ?? 0), 0) / 60);
  const breathBest = Math.max(0, ...stats.breath.map((b) => b[1]));
  const tile = (v, label) => h('div', { className: 'tile' }, h('b', {}, v), h('span', {}, label));
  $('#tiles').replaceChildren(
    tile(`Lv ${lv.level}`, lv.title), tile(stats.xp, 'XP in total'), tile(`🔥 ${streak(stats)}`, `day streak · best ${bestStreak(stats)}`),
    tile(`★ ${totalStars}`, `of ${LESSONS.length * 3} stars`), tile(minutes, 'minutes sung'), tile(breathBest ? `${breathBest} s` : '–', 'longest hiss'),
  );
  const short = (k) => new Date(`${k}T12:00`).toLocaleDateString(undefined, { day: 'numeric', month: 'short' });
  const days = Object.entries(stats.days).sort(([a], [b]) => a.localeCompare(b));
  $('#charts').replaceChildren(
    lineChart('In tune', days.filter(([, d]) => d.n).map(([k, d]) => ({ label: short(k), v: d.sum / d.n })), pct, "Share of each day's notes sung in tune. Higher is better."),
    lineChart('Pitch error', days.filter(([, d]) => d.cn).map(([k, d]) => ({ label: short(k), v: d.cents / d.cn })), (v) => `${Math.round(v)}¢`, 'Average distance from the target note. Lower is better.'),
    lineChart('Breath', stats.breath.map(([k, v]) => ({ label: short(k), v })), (v) => `${v.toFixed(1)} s`, 'Length of the "sss" hiss in each session.'),
    lineChart('Siren range', stats.ranges.map(([k, lo, hi]) => ({ label: short(k), v: hi - lo })), (v) => `${Math.round(v)} st`, 'Half steps covered by your sirens.'),
  );
  $('#notemap').replaceChildren(...Array.from({ length: settings.high - settings.low + 1 }, (_, i) => {
    const m = settings.low + i, r = stats.notes[m], cell = h('div', {}, midiName(m), h('br'), r ? pct(r[0] / r[1]) : '–');
    if (r) { const a = r[0] / r[1]; cell.style.background = `color-mix(in oklab, #1f2240, #c4c3ff ${Math.round(a * 100)}%)`; cell.style.color = a > 0.55 ? '#0b1220' : '#e8eaf0'; }
    return cell;
  }));
  $('#badges').replaceChildren(...BADGES.map((b) => h('div', { className: `badge${stats.badges[b.id] ? '' : ' locked'}` },
    h('i', {}, b.icon), h('b', {}, b.name), stats.badges[b.id] ? `Earned ${stats.badges[b.id]}` : b.desc)));
  $('#rangeNow').textContent = `Now: ${midiName(settings.low)} to ${midiName(settings.high)} (${voiceOf(settings.low, settings.high)}).`;
}

function render() { renderHome(); renderVoice(); renderCourse(); renderProgress(); renderSongs(); }

function goTab(name) {
  document.querySelectorAll('nav.tabs button').forEach((x) => x.classList.toggle('on', x.dataset.go === name));
  document.querySelectorAll('section[data-tab]').forEach((s) => (s.hidden = s.dataset.tab !== name));
  render();
  scrollTo(0, 0);
}
document.querySelectorAll('nav.tabs button').forEach((b) => (b.onclick = () => goTab(b.dataset.go)));
$('#todayBtn').onclick = todaySession;
$('#startBtn').onclick = async () => {
  await startAudio();
  $('#start').hidden = true;
  wakeLock();
};

// Safari can hand over a near-silent stream without call processing (-72 dB on a Mac), so start with it on.
eng.micMode = settings.micMode ?? 'voice';
eng.offset = settings.centsOffset ?? 0;
eng.view = { lo: settings.low - 3, hi: settings.high + 3 };
eng.tol = settings.tol;
renderKeys();
render();
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js');
