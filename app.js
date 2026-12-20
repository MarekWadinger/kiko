import { detectPitch, freqToMidi, midiToFreq, midiName } from './pitch.js';

const $ = (s) => document.querySelector(s);
const load = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };
const save = (k, v) => localStorage.setItem(k, JSON.stringify(v));
const iso = (d = new Date()) => d.toLocaleDateString('sv'); // local YYYY-MM-DD
const rand = (n) => Math.floor(Math.random() * n);
const noOctave = (m) => midiName(m).replace(/-?\d+$/, '');

const settings = load('settings', { low: 48, high: 67, tol: 25 });
const stats = load('stats', { days: {}, notes: {}, drills: [], ear: [0, 0] });
const today = () => (stats.days[iso()] ??= { sec: 0 });

// [name, lowest, highest] as MIDI notes: E2–E4, G2–G4, C3–C5, F3–F5, A3–A5, C4–C6.
const VOICES = [['Bass', 40, 64], ['Baritone', 43, 67], ['Tenor', 48, 72], ['Alto', 53, 77], ['Mezzo', 57, 81], ['Soprano', 60, 84]];
const voiceOf = (lo, hi) => VOICES.reduce((b, v) =>
  Math.abs(v[1] - lo) + Math.abs(v[2] - hi) < Math.abs(b[1] - lo) + Math.abs(b[2] - hi) ? v : b)[0];

// ---------- audio ----------
let ctx, analyser, buf, bus;
const PAST = 4, FUTURE = 2.5; // seconds of graph left and right of the playhead
const trail = [], recent = [], waiters = [], hooks = new Set();
let current = null, targets = [], session = 0, last = 0, saveAt = 0;
let view = { lo: settings.low - 3, hi: settings.high + 3 };

function newBus() {
  bus?.disconnect();
  bus = ctx.createGain();
  bus.connect(ctx.destination);
}

// A soft piano-ish tone: harmonics make low bass notes audible on phone speakers.
function tone(m, when, dur, vol = 0.35) {
  const f = midiToFreq(m), g = ctx.createGain();
  g.connect(bus);
  g.gain.setValueAtTime(0, when);
  g.gain.linearRampToValueAtTime(vol, when + 0.02);
  g.gain.setTargetAtTime(vol * 0.5, when + 0.05, 0.4);
  g.gain.setTargetAtTime(0, when + dur - 0.06, 0.02);
  [1, 0.5, 0.3, 0.15].forEach((a, i) => {
    const o = ctx.createOscillator(), og = ctx.createGain();
    o.frequency.value = f * (i + 1);
    og.gain.value = a / 2;
    o.connect(og).connect(g);
    o.start(when);
    o.stop(when + dur + 0.2);
  });
}

const sleepUntil = (t) => new Promise((r) => waiters.push({ t, r }));

// Stopping drops the pending waiters, so a running exercise never wakes up again.
function stop() {
  session++;
  targets = [];
  waiters.length = 0;
  rangeOn = false;
  if (ctx) newBus();
  $('#stop').hidden = true;
  $('#rangeGo').textContent = 'Start listening';
  for (const s of ['#drillStatus', '#warmStatus']) if ($(s).dataset.live) { $(s).textContent = ''; delete $(s).dataset.live; }
}

// Call and response: the notes play (grey bars), then the same bars come back for you to sing.
async function phrase(notes, beat, listen = true) {
  const t0 = ctx.currentTime + 0.4;
  const sing0 = listen ? t0 + notes.length * beat + 0.8 : t0 + beat * 1.5;
  targets = [];
  (listen ? notes : notes.slice(0, 1)).forEach((m, i) => {
    tone(m, t0 + i * beat, beat * 0.92);
    targets.push({ t0: t0 + i * beat, t1: t0 + (i + 0.92) * beat, midi: m, listen: true });
  });
  const sing = notes.map((m, i) => ({ t0: sing0 + i * beat, t1: sing0 + (i + 0.92) * beat, midi: m, hit: 0, n: 0 }));
  targets.push(...sing);
  await sleepUntil(sing0 + notes.length * beat);
  return sing.map((s) => (s.n ? s.hit / s.n : 0));
}

async function start() {
  if (navigator.audioSession) navigator.audioSession.type = 'play-and-record'; // iOS: play despite the silent switch
  ctx = new (window.AudioContext || window.webkitAudioContext)();
  await ctx.resume();
  newBus();
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } });
    analyser = ctx.createAnalyser();
    analyser.fftSize = 4096;
    ctx.createMediaStreamSource(stream).connect(analyser);
    buf = new Float32Array(analyser.fftSize);
  } catch (e) {
    console.warn('microphone unavailable', e);
  }
  $('#start').hidden = true;
  wakeLock();
  last = ctx.currentTime;
  requestAnimationFrame(loop);
}

const wakeLock = () => navigator.wakeLock?.request('screen').catch(() => {});
document.addEventListener('visibilitychange', () => { if (!document.hidden && ctx) { ctx.resume(); wakeLock(); } });
document.addEventListener('pointerdown', () => ctx?.resume());

function loop() {
  requestAnimationFrame(loop);
  const now = ctx.currentTime, dt = Math.min(now - last, 0.1);
  last = now;

  let m = null;
  if (analyser) {
    analyser.getFloatTimeDomainData(buf);
    const p = detectPitch(buf, ctx.sampleRate);
    if (p) m = freqToMidi(p.freq);
  }
  // Median of the last 5 frames drops single-frame octave jumps.
  recent.push(m);
  if (recent.length > 5) recent.shift();
  const voiced = recent.filter((x) => x !== null).sort((a, b) => a - b);
  current = m !== null && voiced.length >= 3 ? voiced[voiced.length >> 1] : null;

  // While a reference note plays, the mic hears the speaker: don't draw or count that.
  const listening = targets.some((t) => t.listen && now >= t.t0 && now <= t.t1 + 0.3);
  const mine = listening ? null : current;
  trail.push({ t: now, m: mine });
  while (trail.length && trail[0].t < now - PAST) trail.shift();
  if (mine !== null) {
    today().sec += dt;
    view.lo = Math.min(view.lo, Math.floor(mine) - 2);
    view.hi = Math.max(view.hi, Math.ceil(mine) + 2);
  }

  for (const s of targets) {
    if (s.listen) continue;
    const grace = Math.min(0.2, (s.t1 - s.t0) / 4);
    if (now > s.t0 + grace && now < s.t1) {
      s.n++;
      if (mine !== null && Math.abs(mine - s.midi) * 100 <= settings.tol) s.hit++;
    } else if (now >= s.t1 && s.score === undefined) s.score = s.n ? s.hit / s.n : 0;
  }
  for (let i = waiters.length - 1; i >= 0; i--) if (now >= waiters[i].t) waiters.splice(i, 1)[0].r();
  hooks.forEach((f) => f(now));
  if (now > saveAt) { save('stats', stats); saveAt = now + 5; renderStats(); }
  readout();
  draw(now);
}

// ---------- display ----------
let shownKey = null;
function readout() {
  const dot = $('#dot');
  if (current === null) {
    $('#note').textContent = analyser ? '–' : 'No mic'; $('#cents').textContent = ''; $('#hz').textContent = '';
    dot.hidden = true;
    return;
  }
  const r = Math.round(current), c = Math.round((current - r) * 100);
  $('#note').textContent = midiName(r);
  $('#cents').textContent = `${c > 0 ? '+' : ''}${c}¢`;
  $('#hz').textContent = `${midiToFreq(current).toFixed(1)} Hz`;
  dot.hidden = false;
  dot.style.left = `${50 + c}%`;
  dot.style.background = devColor(Math.abs(c));
  if (r !== shownKey) {
    document.querySelector('#keys .sung')?.classList.remove('sung');
    document.querySelector(`#keys [data-m="${r}"]`)?.classList.add('sung');
    shownKey = r;
  }
}

const devColor = (cents) => (cents <= settings.tol ? '#3ddc84' : cents <= settings.tol * 2 ? '#ffc53d' : '#ff5c5c');
const scoreColor = (s) => (s >= 0.7 ? '#3ddc84cc' : s >= 0.4 ? '#ffc53dcc' : '#ff5c5ccc');
const BLACK = new Set([1, 3, 6, 8, 10]);
const cv = $('#graph'), g = cv.getContext('2d');

function draw(now) {
  const dpr = devicePixelRatio || 1, W = cv.clientWidth, H = cv.clientHeight;
  if (cv.width !== Math.round(W * dpr) || cv.height !== Math.round(H * dpr)) { cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); }
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  g.clearRect(0, 0, W, H);
  const { lo, hi } = view, rowH = H / (hi - lo + 1);
  const y = (m) => H - ((m - lo + 0.5) / (hi - lo + 1)) * H;
  const x = (t) => ((t - now + PAST) / (PAST + FUTURE)) * W;

  g.font = `${Math.min(12, rowH * 0.85)}px system-ui`;
  g.textBaseline = 'middle';
  for (let m = lo; m <= hi; m++) {
    const black = BLACK.has(((m % 12) + 12) % 12);
    if (black) { g.fillStyle = '#ffffff07'; g.fillRect(0, y(m) - rowH / 2, W, rowH); }
    if (m % 12 === 0) { g.fillStyle = '#ffffff28'; g.fillRect(0, y(m) + rowH / 2, W, 1); }
    if (!black && rowH > 6) { g.fillStyle = '#ffffff55'; g.fillText(midiName(m), 4, y(m)); }
  }
  for (const t of targets) {
    const x0 = x(t.t0), x1 = x(t.t1);
    if (x1 < 0 || x0 > W) continue;
    g.fillStyle = t.listen ? '#ffffff30' : t.score === undefined ? '#4f8cff99' : scoreColor(t.score);
    g.fillRect(x0, y(t.midi) - rowH * 0.45, x1 - x0, rowH * 0.9);
    if (!t.listen && x1 - x0 > 28 && rowH > 9) { g.fillStyle = '#000a'; g.fillText(noOctave(t.midi), x0 + 4, y(t.midi)); }
  }
  g.fillStyle = '#ffffff50';
  g.fillRect(x(now), 0, 1.5, H);

  g.lineWidth = 3;
  g.lineCap = 'round';
  for (let i = 1; i < trail.length; i++) {
    const a = trail[i - 1], b = trail[i];
    if (a.m === null || b.m === null) continue;
    const tgt = targets.find((t) => !t.listen && b.t >= t.t0 && b.t <= t.t1);
    g.strokeStyle = devColor(Math.abs(b.m - (tgt ? tgt.midi : Math.round(b.m))) * 100);
    g.beginPath(); g.moveTo(x(a.t), y(a.m)); g.lineTo(x(b.t), y(b.m)); g.stroke();
  }
}

function streak() {
  const d = new Date();
  const done = () => (stats.days[iso(d)]?.sec ?? 0) >= 60;
  if (!done()) d.setDate(d.getDate() - 1); // today not done yet doesn't break the streak
  let n = 0;
  while (done()) { n++; d.setDate(d.getDate() - 1); }
  return n;
}

function renderStats() {
  const [ok, all] = stats.ear;
  $('#streak').textContent = `🔥 ${streak()} day streak · ${Math.floor(today().sec / 60)} min sung today` + (all ? ` · ear ${Math.round((100 * ok) / all)}%` : '');
  $('#voice').textContent = `${midiName(settings.low)}–${midiName(settings.high)} · ${voiceOf(settings.low, settings.high)}`;
}

function setRange(lo, hi) {
  Object.assign(settings, { low: lo, high: hi });
  save('settings', settings);
  view = { lo: lo - 3, hi: hi + 3 };
  kbStart = Math.floor(lo / 12) * 12;
  renderKeys();
  renderStats();
}

// ---------- tuner keyboard ----------
let kbStart = Math.floor(settings.low / 12) * 12;
function renderKeys() {
  const box = $('#keys');
  box.innerHTML = '';
  const notes = Array.from({ length: 25 }, (_, i) => kbStart + i);
  const whites = notes.filter((m) => !BLACK.has(m % 12)), w = 100 / whites.length;
  for (const m of notes) {
    const k = document.createElement('button');
    k.dataset.m = m;
    k.setAttribute('aria-label', midiName(m));
    if (BLACK.has(m % 12)) {
      k.className = 'b';
      k.style.left = `${whites.filter((x) => x < m).length * w - w * 0.3}%`;
      k.style.width = `${w * 0.6}%`;
    } else {
      k.className = 'w';
      if (m % 12 === 0) k.textContent = midiName(m);
    }
    k.onpointerdown = () => ctx && tone(m, ctx.currentTime, 1.2);
    box.append(k);
  }
  shownKey = null;
}
$('#kbDown').onclick = () => { kbStart = Math.max(24, kbStart - 12); renderKeys(); };
$('#kbUp').onclick = () => { kbStart = Math.min(84, kbStart + 12); renderKeys(); };

// ---------- range finder ----------
let rangeOn = false, found = { lo: null, hi: null }, hold = null;
hooks.add((now) => {
  if (!rangeOn) return;
  if (current === null) { hold = null; return; }
  if (!hold || Math.abs(current - hold.m) > 0.5) { hold = { m: current, since: now }; return; }
  if (now - hold.since > 0.5) { // held for half a second: count it
    const r = Math.round(hold.m);
    found.lo = Math.min(found.lo ?? r, r);
    found.hi = Math.max(found.hi ?? r, r);
    $('#rangeLive').textContent = `${midiName(found.lo)} – ${midiName(found.hi)} · ${voiceOf(found.lo, found.hi)}?`;
  }
});
$('#rangeGo').onclick = () => {
  if (rangeOn) return stop();
  stop();
  rangeOn = true;
  found = { lo: null, hi: null };
  $('#rangeLive').textContent = 'Listening…';
  $('#rangeGo').textContent = 'Done';
};
$('#rangeSave').onclick = () => {
  if (found.lo === null || found.hi - found.lo < 7) { $('#rangeLive').textContent = 'Hold your lowest and highest notes first (at least a 5th apart).'; return; }
  stop();
  setRange(found.lo, found.hi);
  $('#rangeLive').textContent = `Saved: ${midiName(found.lo)} – ${midiName(found.hi)}, ${voiceOf(found.lo, found.hi)}`;
};
for (const [name, lo, hi] of VOICES) {
  const b = document.createElement('button');
  b.textContent = `${name} ${midiName(lo)}–${midiName(hi)}`;
  b.onclick = () => { setRange(lo, hi); $('#rangeLive').textContent = `Saved: ${name}`; };
  $('#voices').append(b);
}

// ---------- pitch matching ----------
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

function renderDrillHist() {
  const recentDrills = stats.drills.slice(-8).map(([, s]) => `${Math.round(s * 100)}%`);
  const weak = Object.entries(stats.notes).filter(([m, [s, n]]) => n >= 2 && s / n < 0.5 && m >= settings.low && m <= settings.high)
    .sort((a, b) => a[1][0] / a[1][1] - b[1][0] / b[1][1]).slice(0, 4).map(([m]) => midiName(+m));
  $('#drillHist').textContent = (recentDrills.length ? `Last sessions: ${recentDrills.join(' · ')}.` : '') + (weak.length ? ` Work on: ${weak.join(', ')}.` : '');
}

$('#drillGo').onclick = async () => {
  stop();
  const my = session, st = $('#drillStatus'), scores = [];
  st.dataset.live = 1;
  $('#stop').hidden = false;
  for (let i = 0; i < 10; i++) {
    const m = pickNote();
    st.textContent = `Round ${i + 1}/10 · ${midiName(m)}`;
    const [s] = await phrase([m], 1.8);
    if (my !== session) return;
    const rec = (stats.notes[m] ??= [0, 0]);
    rec[0] += s; rec[1]++;
    scores.push(s);
    st.textContent = `Round ${i + 1}/10 · ${midiName(m)} ${Math.round(s * 100)}%`;
  }
  const avg = scores.reduce((a, b) => a + b) / scores.length;
  stats.drills.push([iso(), avg]);
  save('stats', stats);
  delete st.dataset.live;
  st.textContent = `Done: ${Math.round(avg * 100)}% in tune`;
  $('#stop').hidden = true;
  renderDrillHist();
};

// ---------- warm-ups ----------
const PATTERNS = [
  ['Three notes 1-2-3-2-1', [0, 2, 4, 2, 0]],
  ['Five-note scale 1-2-3-4-5-4-3-2-1', [0, 2, 4, 5, 7, 5, 4, 2, 0]],
  ['Arpeggio 1-3-5-8-5-3-1', [0, 4, 7, 12, 7, 4, 0]],
  ['Thirds 1-3-2-4-3-5-4-2-1', [0, 4, 2, 5, 4, 7, 5, 2, 0]],
  ['Minor five 1-2-♭3-4-5-4-♭3-2-1', [0, 2, 3, 5, 7, 5, 3, 2, 0]],
  ['Octave and down 1-8-7-6-5-4-3-2-1', [0, 12, 11, 9, 7, 5, 4, 2, 0]],
];
PATTERNS.forEach(([name], i) => $('#pattern').add(new Option(name, i)));

$('#warmGo').onclick = async () => {
  stop();
  const my = session, st = $('#warmStatus');
  const pat = PATTERNS[$('#pattern').value][1], beat = +$('#tempo').value, listen = $('#listenFirst').checked;
  const top = Math.max(...pat);
  if (settings.low + top > settings.high) { st.textContent = 'Your range is too small for this one: pick a shorter pattern.'; return; }
  st.dataset.live = 1;
  $('#stop').hidden = false;
  const all = [];
  for (let root = settings.low; root + top <= settings.high; root++) {
    st.textContent = `Key of ${noOctave(root)}${all.length ? ` · last ${Math.round(all.at(-1) * 100)}%` : ''}`;
    const s = await phrase(pat.map((p) => root + p), beat, listen);
    if (my !== session) return;
    all.push(s.reduce((a, b) => a + b) / s.length);
  }
  delete st.dataset.live;
  st.textContent = `Done: ${Math.round((all.reduce((a, b) => a + b) / all.length) * 100)}% in tune`;
  $('#stop').hidden = true;
};

// ---------- ear training ----------
// [semitones, name, a song whose first two notes make that interval, rising]
const INTERVALS = [
  [1, 'Minor 2nd', 'Jaws'], [2, 'Major 2nd', 'Happy Birthday'], [3, 'Minor 3rd', 'Greensleeves'],
  [4, 'Major 3rd', 'When the Saints'], [5, 'Perfect 4th', 'Here Comes the Bride'], [6, 'Tritone', 'The Simpsons'],
  [7, 'Perfect 5th', 'Twinkle Twinkle'], [8, 'Minor 6th', 'Love Story'], [9, 'Major 6th', 'My Bonnie'],
  [10, 'Minor 7th', 'Somewhere (West Side Story)'], [11, 'Major 7th', 'Take On Me (chorus)'], [12, 'Octave', 'Somewhere Over the Rainbow'],
];
const LEVELS = [[4, 5, 7, 12], [2, 3, 4, 5, 7, 9, 12], INTERVALS.map((x) => x[0])];
let q = null;

function earPlay() {
  if (!q || !ctx) return;
  const t = ctx.currentTime + 0.1, [a, b] = q.down ? [q.root + q.iv, q.root] : [q.root, q.root + q.iv];
  if (q.together) { tone(a, t, 1.6, 0.25); tone(b, t, 1.6, 0.25); }
  else { tone(a, t, 0.8); tone(b, t + 0.9, 0.9); }
}

function earNew() {
  const set = LEVELS[$('#earLevel').value], dir = $('#earDir').value;
  q = { iv: set[rand(set.length)], root: 48 + rand(12), down: dir === 'down' || (dir === 'mixed' && Math.random() < 0.5), together: dir === 'together', answered: false };
  $('#earBtns').innerHTML = '';
  for (const iv of set) {
    const [, name, song] = INTERVALS[iv - 1], b = document.createElement('button');
    b.textContent = name;
    b.onclick = () => {
      if (q.answered) return earPlay();
      q.answered = true;
      const right = iv === q.iv;
      stats.ear[0] += right; stats.ear[1]++;
      save('stats', stats);
      b.className = right ? 'right' : 'wrong';
      $('#earBtns').children[set.indexOf(q.iv)].className = 'right';
      const [, rn, rs] = INTERVALS[q.iv - 1];
      $('#earMsg').textContent = `${right ? '✓' : '✗'} ${rn}: think "${rs}"${q.down ? ' (rising version)' : ''}.` + (right ? '' : ` You picked ${name} ("${song}").`);
      renderStats();
      if (right) setTimeout(() => { if (q.answered) { earNew(); earPlay(); } }, 1500);
    };
    $('#earBtns').append(b);
  }
  $('#earMsg').textContent = 'Which interval?';
}
$('#earPlay').onclick = () => { earNew(); earPlay(); };
$('#earAgain').onclick = earPlay;

// ---------- wiring ----------
document.querySelectorAll('nav button').forEach((b) => (b.onclick = () => {
  stop();
  document.querySelectorAll('nav button').forEach((x) => x.classList.toggle('on', x === b));
  document.querySelectorAll('[data-panel]').forEach((p) => (p.hidden = p.dataset.panel !== b.dataset.tab));
  $('#live').hidden = b.dataset.tab === 'ear';
}));
$('#stop').onclick = stop;
$('#tol').value = settings.tol;
$('#tol').onchange = () => { settings.tol = +$('#tol').value; save('settings', settings); };
$('#startBtn').onclick = start;
renderKeys();
renderStats();
renderDrillHist();
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js');
