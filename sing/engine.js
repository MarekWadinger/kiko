// Audio in and out, the live pitch graph, and sung phrases with scoring.
import { detectPitch, freqToMidi, midiToFreq, midiName, scoreNote, arrival, ZERO_AT } from './pitch.js';
import { t, num } from './i18n.js';
import { harmonize, accompany } from './harmony.js';
import { arrange, bandReady, loadBand, playBand } from './band.js';

const PAST = 4, FUTURE = 2.5; // seconds of graph left and right of the playhead
// Songs zoom in so each syllable on its bar has room to be large: fewer seconds across the screen.
const WORDS_PAST = 0.9, WORDS_FUTURE = 2.1;
const BLACK = new Set([1, 3, 6, 8, 10]);
const READ_LAG = 0.08; // seconds
const LATE_MAX = 0.5; // seconds past a note's bar still counted as arriving late, not as missing it
export const isBlack = (m) => BLACK.has(((m % 12) + 12) % 12);
export const noOctave = (m) => midiName(m).replace(/-?\d+$/, '');

// current: smoothed MIDI pitch or null. tol: cents that count as in tune. onFrame: hooks that live
// as long as the app; watch() adds hooks that the next cancel() drops.
export const eng = { ctx: null, mic: false, error: '', micMode: 'voice', clarity: 0, offset: 0, current: null, rms: 0, minRms: 0.001, tol: 25, listening: false, view: { lo: 45, hi: 70 }, onFrame: new Set(), onNote: null };

let analyser, buf, bus, session = 0, last = 0, targets = [], shownKey = null;
const trail = [], recent = [], waiters = [], temp = new Set(), aborts = new Set();

export class Cancelled extends Error {}
export const token = () => session;
// Resolves like p, but throws Cancelled as soon as cancel() runs, even if p never settles (a button nobody
// taps any more), so the flow awaiting it ends and its finally blocks put back what it changed.
export const guard = (tok, p) => new Promise((resolve, reject) => {
  if (tok !== session) { reject(new Cancelled()); return; }
  const abort = () => reject(new Cancelled());
  aborts.add(abort);
  p.then((v) => { aborts.delete(abort); if (tok === session) resolve(v); else reject(new Cancelled()); },
    (e) => { aborts.delete(abort); reject(e); });
});
export const now = () => eng.ctx.currentTime;
// Sound reaches the ear this long after it is scheduled (iPhone speaker ~0.05 s, Bluetooth up to ~0.3 s).
// The speaker test measures it per device into eng.lag; until then the browser's own estimate.
const lag = () => eng.lag ?? Math.min(0.4, (eng.ctx.outputLatency || 0) + (eng.ctx.baseLatency || 0));
// The audible time: bars, the playhead and scoring run on it, so a note's bar arrives with its sound.
export const clock = () => now() - lag();
const sleepUntil = (t) => new Promise((r) => waiters.push({ t, r }));
export const sleep = (sec) => sleepUntil(now() + sec);
export const watch = (f) => { temp.add(f); return () => temp.delete(f); };

function newBus() {
  bus?.disconnect();
  bus = eng.ctx.createGain();
  bus.connect(eng.ctx.destination);
}

// Silences scheduled notes and drops pending sleeps, so whatever was running never wakes up.
export function cancel() {
  session++;
  targets = [];
  waiters.length = 0;
  temp.clear();
  if (eng.ctx) newBus();
  const pending = [...aborts];
  aborts.clear();
  pending.forEach((f) => f());
}

// An electric-piano voice: a fast strike, an exponential fall to a soft sustain, and a tone that mellows as it
// rings (a closing low-pass). Its harmonics keep low notes audible on phone speakers. The partials are exact
// multiples (a PeriodicWave), and the two chorus copies sit ±3 cents around it, so the pitch the app scores
// against stays exact. The wave is built once per context.
const PARTIALS = [0, 1, 0.5, 0.28, 0.14, 0.09, 0.05, 0.03];
let wave = null, waveCtx = null;
const pianoWave = (ctx) => {
  if (waveCtx !== ctx) { wave = ctx.createPeriodicWave(new Float32Array(PARTIALS.length), Float32Array.from(PARTIALS)); waveCtx = ctx; }
  return wave;
};
function voice(m, when, dur, vol, dest) {
  const ctx = eng.ctx, f = midiToFreq(m);
  pianoWave(ctx);
  const g = ctx.createGain(), lp = ctx.createBiquadFilter();
  lp.type = 'lowpass';
  lp.Q.value = 0.4;
  lp.frequency.setValueAtTime(Math.min(9000, Math.max(1800, f * 10)), when);
  lp.frequency.setTargetAtTime(Math.min(6000, Math.max(900, f * 3)), when + 0.005, 0.3);
  lp.connect(g).connect(dest);
  const peak = vol / 1.3; // the chorus copies add up to 0.3 on top
  g.gain.setValueAtTime(0, when);
  g.gain.linearRampToValueAtTime(peak, when + 0.005);
  g.gain.setTargetAtTime(peak * 0.35, when + 0.005, 0.5);
  g.gain.setTargetAtTime(0, Math.max(when + 0.01, when + dur - 0.05), 0.04);
  for (const [cents, a] of [[0, 1], [3, 0.15], [-3, 0.15]]) {
    const o = ctx.createOscillator(), og = ctx.createGain();
    o.setPeriodicWave(wave);
    o.frequency.value = f;
    o.detune.value = cents;
    og.gain.value = a;
    o.connect(og).connect(lp);
    o.start(when);
    o.stop(when + dur + 0.3);
  }
}

// A reference note on the app's piano. Kept as (m, when, dur, vol) for every caller.
export function tone(m, when, dur, vol = 0.35) {
  voice(m, when, dur, vol, bus);
}

// iPhone order: the microphone first, then the AudioContext. Opening the mic switches the iOS audio
// session, which pauses a context that is already running, and a paused context feeds the analyser
// silence. While the mic is open, WebKit also lets the context start without a fresh tap.
// A second tap while the first start is still opening the mic gets the same start, not a second mic and loop.
// The context runs at the mic's own sample rate: resampling the mic in WebKit read every note
// 89 cents sharp for its first seconds.
function audioContext(stream) {
  const AC = window.AudioContext || window.webkitAudioContext;
  const rate = stream?.getAudioTracks()[0]?.getSettings?.().sampleRate;
  try { return rate ? new AC({ sampleRate: rate }) : new AC(); } catch { return new AC(); }
}
let starting = null;
export const startAudio = () => (starting ??= begin());
async function begin() {
  if (navigator.audioSession) navigator.audioSession.type = 'play-and-record'; // iOS: play despite the silent switch
  let stream = null;
  try {
    stream = await openMic();
  } catch (e) {
    eng.error = `${e.name}: ${e.message}`;
    console.warn('microphone unavailable', e);
  }
  eng.ctx = audioContext(stream);
  eng.ctx.resume().catch(() => {});
  newBus();
  if (stream) connectMic(stream);
  last = clock();
  requestAnimationFrame(loop);
}

// Two ways iOS can deliver the mic: raw, or voice-processed as in calls (echo cancellation on). Which one hears a
// singer depends on the phone, so the mic check tries both and keeps the better one in eng.micMode.
const MODES = {
  raw: { echoCancellation: false, noiseSuppression: false },
  voice: { echoCancellation: true, noiseSuppression: false },
};
let autoGain = true;
const openMic = () => navigator.mediaDevices.getUserMedia({ audio: { ...MODES[eng.micMode], autoGainControl: autoGain } });

// Mic changes run one at a time, so a cancelled step's restore can't cross a newer change.
let micOp = Promise.resolve();
const queue = (f) => (micOp = micOp.then(f, f));
// Changes the open mic's settings in place, so no new capture starts with seconds of silence.
// False when the browser refuses or ignores the change; then the caller reopens the mic.
async function retune() {
  const track = micStream?.getAudioTracks().find((x) => x.readyState === 'live');
  if (!track?.applyConstraints) return false;
  const want = { ...MODES[eng.micMode], autoGainControl: autoGain };
  try { await track.applyConstraints(want); } catch { return false; }
  const got = track.getSettings?.() ?? {};
  return Object.entries(want).every(([k, v]) => got[k] === undefined || got[k] === v);
}
// Opens the mic again with the current settings; false if that failed and the old capture still runs.
async function reopen() {
  if (await retune()) return true;
  // Open the new mic before stopping the old one: Safari hands back a silent track when a capture
  // is reopened right after it was stopped (the mic check's raw take read -82 dB that way).
  const old = micStream;
  opening++;
  try {
    connectMic(await openMic());
    if (old !== micStream) old?.getTracks().forEach((t) => t.stop());
    return true;
  } catch (e) {
    eng.error = `${e.name}: ${e.message}`;
    return false;
  } finally {
    opening--;
  }
}
export const setMicMode = (mode) => queue(async () => {
  const live = micStream?.getAudioTracks().some((t) => t.readyState === 'live');
  if (mode === eng.micMode && live) return;
  const was = eng.micMode;
  eng.micMode = mode;
  if (!(await reopen()) && micStream) eng.micMode = was; // the old capture still runs, in its old mode
});
// Automatic gain turns a steady hiss down as background noise and cut the breath timer short, so the
// hiss steps capture without it.
export const setAutoGain = (on) => queue(async () => {
  if (on === autoGain) return;
  autoGain = on;
  if (micStream && !(await reopen())) autoGain = !on;
});
export const micSettings = () => micStream?.getAudioTracks()[0]?.getSettings?.() ?? null;

let micStream = null, micSource = null, micMute = null, openedAt = -1e9, liveAt = null, liveMs = 0, opening = 0;
// Measured in Safari on a Mac: a newly opened mic gives about 4 s of digital silence, then about 3 s
// in which every note read 89 cents sharp while the context resampled the mic. The mic opens once, on
// the start screen, and settings change in place (retune), so the silence passes before any exercise.
// A step that starts sooner waits, quietly, until the input carries real signal (LIVE_MS above LIVE_DB,
// which even a quiet room's noise reaches), then SETTLE_MS more only if the context still resamples.
// A mic with no signal by SILENT_MS (muted, broken) stops blocking then, as in talk/engine.js.
const SETTLE_MS = 3000, SILENT_MS = 4500, LIVE_DB = -70, LIVE_MS = 100;
const resampled = () => { const r = micSettings()?.sampleRate; return !!r && r !== eng.ctx?.sampleRate; };
// Pure, for test.mjs: is a mic opened at openedAt, first live at liveAt (or null), still warming at t?
export const warmingAt = (t, openedAt, liveAt, settle = SETTLE_MS) => (liveAt === null ? t - openedAt < SILENT_MS : t - liveAt < settle);
export const warming = () => opening > 0 || warmingAt(performance.now(), openedAt, liveAt, resampled() ? SETTLE_MS : 0);
export const micReady = async () => { while (warming()) await new Promise((r) => setTimeout(r, 100)); };
function connectMic(stream) {
  micSource?.disconnect();
  analyser?.disconnect();
  micMute?.disconnect();
  if (stream !== micStream) { openedAt = performance.now(); liveAt = null; liveMs = 0; }
  micStream = stream;
  analyser = eng.ctx.createAnalyser();
  analyser.fftSize = 4096;
  micSource = eng.ctx.createMediaStreamSource(stream);
  micSource.connect(analyser);
  // Safari can skip nodes that lead nowhere: route the analyser to the speakers at zero volume.
  micMute = eng.ctx.createGain();
  micMute.gain.value = 0;
  analyser.connect(micMute).connect(eng.ctx.destination);
  buf = new Float32Array(analyser.fftSize);
  eng.mic = true;
  eng.error = '';
}

// iOS pauses ("interrupted") the context on calls, Siri or the lock screen, and ends the mic track when
// the app goes to the background: wake both up again.
let wakeAt = 0;
export async function revive() {
  if (!eng.ctx) return;
  if (eng.ctx.state !== 'running') {
    // A mic input that lived through a pause can come back at the wrong speed (89¢ sharp in WebKit): rebuild it.
    try { await eng.ctx.resume(); } catch { return; }
    if (eng.ctx.state === 'running' && micStream) connectMic(micStream);
  }
  if (micStream && micStream.getAudioTracks().every((t) => t.readyState === 'ended')) {
    micStream = null;
    opening++;
    try { connectMic(await openMic()); } catch (e) { eng.error = `${e.name}: ${e.message}`; } finally { opening--; }
  }
}

// Call and response: the notes play (grey bars), then the same bars come back for you to sing.
// listen = false plays only the first note as a cue. Returns per note { score: 0..1 credit for pitch, cents: average miss,
// m: target MIDI, bias: signed miss, late: seconds to arrive } (see pitch.js::scoreNote).
// cue: false skips even the first note, for singing from your own pitch memory.
export async function phrase(notes, beat, { listen = true, cue: playCue = true } = {}) {
  const tok = session;
  await micReady();
  if (tok !== session) throw new Cancelled(); // closed while the mic warmed up: play nothing
  const t0 = now() + 0.4, cue = listen ? notes : playCue ? notes.slice(0, 1) : [], cueBeat = listen ? beat : Math.min(beat, 1.2);
  targets = [];
  cue.forEach((m, i) => {
    const a = t0 + i * cueBeat;
    tone(m, a, cueBeat * 0.92);
    targets.push({ t0: a, t1: a + cueBeat * 0.92, midi: m, listen: true });
  });
  const sing0 = t0 + cue.length * cueBeat + 0.7;
  const sing = notes.map((m, i) => ({ t0: sing0 + i * beat, t1: sing0 + (i + 0.92) * beat, midi: m, hit: 0, n: 0, dev: 0, dn: 0 }));
  targets.push(...sing);
  await sleepUntil(sing0 + notes.length * beat + READ_LAG);
  // A singer who reaches a quick note only after its bar shows up in the next notes' frames: look there, up to
  // LATE_MAX past the bar, so the lateness is still reported. The score stays as eng.onNote saw it.
  const all = sing.flatMap((s) => s.frames ?? []);
  return sing.map((s) => {
    const r = result(s), a = r.late === null ? arrival(all, s.midi, s.t0, s.t1 + LATE_MAX, eng.tol) : null;
    if (a) r.late = a.t - s.t0;
    return r;
  });
}

// Loudness of the accompaniment's bass (its chord notes play at half): under the guide melody's 0.12.
const BACKING_VOL = 0.05;
// The sampled band's master level, set by ear and by the mic-bleed check: clearly under the guide melody.
const BAND_VOL = 1.6;

// Starts fetching a band style's samples (the song's start screen calls it), so they are ready when singing starts.
export const preloadBand = (style) => { if (eng.ctx && style) loadBand(eng.ctx, style); };

// A sing-along: a one-bar count-in, then the notes with their syllables on the bars.
// guide plays the melody softly; through a speaker the mic hears it too, so headphones keep the score honest.
// backing adds an accompaniment: true works the chords out from the notes, or pass harmonize(notes) or chart()
// from harmony.js. With band (a style from band.js) and its samples loaded, a sampled band plays it, counting
// in on the rim over the tonic chord; otherwise the synth piano plays it after four clicks. Either stays below
// the melody's register.
export async function song(notes, beat, { guide = true, backing = false, band = null } = {}) {
  const tok = session;
  await micReady();
  // Samples still loading: wait a moment for them, then go on without.
  if (backing && band && !bandReady(band)) await Promise.race([loadBand(eng.ctx, band), new Promise((r) => setTimeout(r, 1500))]);
  if (tok !== session) throw new Cancelled(); // closed while waiting: no band, no targets
  const t0 = now() + 0.4, start = t0 + 4 * beat;
  const h = backing && (backing === true ? harmonize(notes) : backing);
  if (h && band && bandReady(band)) {
    playBand(eng.ctx, bus, arrange(h, notes, band, 4), start, beat, BAND_VOL, () => tok === session);
  } else {
    for (let i = 0; i < 4; i++) tone(84, t0 + i * beat, 0.08, 0.25);
    if (h) for (const e of accompany(h, notes, 4)) voice(e.m, start + e.b * beat, e.d * beat * 0.95, BACKING_VOL * e.v, bus);
  }
  targets = notes.map((n) => {
    const a = start + n.b * beat, len = n.d * beat * 0.92;
    if (guide) tone(n.m, a, len, 0.12);
    return { t0: a, t1: a + len, midi: n.m, w: n.w, hit: 0, n: 0, dev: 0, dn: 0 };
  });
  eng.songStart = start;
  const end = start + Math.max(...notes.map((n) => n.b + n.d)) * beat;
  await sleepUntil(end + 0.3);
  return targets.map(result);
}

// Scores a sung target once, when its bar ends: sets s.score and returns { score, cents, m, bias, late }.
// hit/n and dev/dn are filled in so that hit/n is the score and dev/dn*100 the miss, for songlearn.js::echo.
function result(s) {
  if (!s.res) {
    s.res = { ...scoreNote(s.frames ?? [], s.midi, s.t0, s.t1, eng.tol), m: s.midi };
    s.score = s.res.score;
    Object.assign(s, { hit: s.res.score, n: 1, dev: (s.res.cents ?? 0) / 100, dn: s.res.cents === null ? 0 : 1 });
  }
  return s.res;
}

// ---------- takes: the singer's voice kept for playback on the result screen ----------
const TAKE_MAX = 240; // seconds: a long song at half speed still fits, a forgotten take stops

// Records the mic until stop(from, to), which trims to the sung span [from, to] in now() time and returns
// { samples, sr, t0: from }. The voice for a note scheduled at T reaches the mic about lag() later, so the
// take is shifted by it: sample i then lines up with the score at from + i / sr. A cancel() ends it.
export function record() {
  if (!micSource) return null;
  const tok = session, src = micSource, sr = eng.ctx.sampleRate, chunks = [];
  let start = null;
  // ScriptProcessor is deprecated but runs everywhere, Safari included, without a worklet file (as in Talk).
  const proc = eng.ctx.createScriptProcessor(4096, 1, 1), mute = eng.ctx.createGain();
  mute.gain.value = 0;
  const end = () => { proc.onaudioprocess = null; try { src.disconnect(proc); } catch { /* already rebuilt */ } proc.disconnect(); };
  proc.onaudioprocess = (e) => {
    if (tok !== session) { end(); return; }
    const d = e.inputBuffer.getChannelData(0);
    start ??= now() - d.length / sr;
    chunks.push(new Float32Array(d));
    if (chunks.length * d.length > TAKE_MAX * sr) end();
  };
  src.connect(proc);
  proc.connect(mute).connect(eng.ctx.destination);
  return {
    stop(from, to) {
      end();
      if (start === null) return null;
      const all = new Float32Array(chunks.reduce((n, c) => n + c.length, 0));
      let o = 0;
      for (const c of chunks) { all.set(c, o); o += c.length; }
      const a = Math.max(0, Math.round((from + lag() - start) * sr)), b = Math.min(all.length, Math.round((to + lag() - start) * sr));
      return b > a ? { samples: all.slice(a, b), sr, t0: from + Math.max(0, start - from - lag()) } : null;
    },
  };
}

// Plays takes back: what = 'ref' (the target notes on the piano), 'you' (the recording) or 'both' together.
// segs: [{ take: { samples, sr, t0 }, notes: [{ midi, t0, t1 }] }], one after another with a short gap.
// Returns { stop, done }, done resolving when the playback ends or stops.
export function playTakes(segs, what) {
  const out = eng.ctx.createGain();
  out.connect(bus);
  let at = now() + 0.15, stopped = null;
  for (const { take, notes } of segs) {
    if (what !== 'ref') {
      const b = eng.ctx.createBuffer(1, take.samples.length, take.sr), src = eng.ctx.createBufferSource();
      b.copyToChannel(take.samples, 0);
      src.buffer = b;
      src.connect(out);
      src.start(at);
    }
    if (what !== 'you') for (const n of notes) voice(n.midi, at + n.t0 - take.t0, n.t1 - n.t0, what === 'both' ? 0.2 : 0.35, out);
    at += take.samples.length / take.sr + 0.6;
  }
  const done = new Promise((r) => { stopped = r; setTimeout(r, (at - now()) * 1000); });
  return { stop() { out.disconnect(); stopped(); }, done };
}

// A demo slide on the piano voice through path: [[seconds from the start, MIDI]], even in pitch between the
// points (review.js sirenPath, sighPath). Returns the seconds until it ends.
export function glide(path, vol = 0.3) {
  const ctx = eng.ctx, t0 = now() + 0.1, end = t0 + path.at(-1)[0];
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.setPeriodicWave(pianoWave(ctx));
  o.frequency.setValueAtTime(midiToFreq(path[0][1]), t0);
  for (const [s, m] of path.slice(1)) o.frequency.exponentialRampToValueAtTime(midiToFreq(m), t0 + s);
  g.gain.setValueAtTime(0, t0);
  g.gain.linearRampToValueAtTime(vol, t0 + 0.08);
  g.gain.setValueAtTime(vol, end - 0.2);
  g.gain.linearRampToValueAtTime(0, end);
  o.connect(g).connect(bus);
  o.start(t0);
  o.stop(end + 0.05);
  return end - now();
}

function loop() {
  requestAnimationFrame(loop);
  if (performance.now() > wakeAt) { wakeAt = performance.now() + 1000; revive(); }
  const t = clock(), dt = Math.min(t - last, 0.1);
  last = t;

  let m = null;
  if (analyser) {
    analyser.getFloatTimeDomainData(buf);
    let ss = 0;
    for (let i = 0; i < buf.length; i++) ss += buf[i] * buf[i];
    eng.rms = Math.sqrt(ss / buf.length);
    const p = detectPitch(buf, eng.ctx.sampleRate, { minClarity: 0, minRms: eng.minRms });
    eng.clarity = p?.clarity ?? 0; // how note-like the sound is, kept for the mic check
    // offset: per-device correction in cents, measured by the speaker test in the mic check
    if (p && p.clarity >= 0.7) m = freqToMidi(p.freq) + eng.offset / 100;
    // A shorter window and no median, for the steadiness exercise: the main reading smooths vibrato away.
    const q = m === null ? null : detectPitch(buf.subarray(buf.length - 2048), eng.ctx.sampleRate, { minHz: 70 });
    eng.raw = q ? freqToMidi(q.freq) + eng.offset / 100 : null;
    if (liveAt === null) {
      liveMs = eng.rms > 10 ** (LIVE_DB / 20) ? liveMs + dt * 1000 : 0;
      if (liveMs >= LIVE_MS) liveAt = performance.now();
    }
    eng.warming = warming();
    if (eng.warming) { m = null; eng.raw = null; }
  }
  // Median of the last 5 frames drops single-frame octave jumps.
  recent.push(m);
  if (recent.length > 5) recent.shift();
  const voiced = recent.filter((x) => x !== null).sort((a, b) => a - b);
  eng.current = m !== null && voiced.length >= 3 ? voiced[voiced.length >> 1] : null;

  // While a reference note plays, the mic hears the speaker: don't draw or score that.
  eng.listening = targets.some((x) => x.listen && t >= x.t0 && t <= x.t1 + 0.3);
  const mine = eng.listening ? null : eng.current;
  trail.push({ t, m: mine });
  while (trail.length && trail[0].t < t - PAST) trail.shift();
  if (mine !== null && !eng.words) { // songs keep their own range: a stray pitch would squeeze every row thinner
    eng.view.lo = Math.min(eng.view.lo, Math.floor(mine) - 2);
    eng.view.hi = Math.max(eng.view.hi, Math.ceil(mine) + 2);
  }

  for (const s of targets) {
    if (s.listen) continue;
    // The reading trails the voice by about half the 4096-sample window plus the 5-frame median,
    // so a note is scored over its own time shifted by that lag, not into the next note.
    const tt = t - READ_LAG;
    if (tt >= s.t0 && tt < s.t1) (s.frames ??= []).push({ t: tt, m: mine });
    else if (tt >= s.t1 && s.score === undefined) {
      result(s);
      eng.onNote?.(s);
    }
  }
  for (let i = waiters.length - 1; i >= 0; i--) if (t >= waiters[i].t) waiters.splice(i, 1)[0].r();
  eng.onFrame.forEach((f) => f(t, dt));
  temp.forEach((f) => f(t, dt));
  readout();
  if (cv.offsetParent) draw(t);
}

// A note sung steadily more than BIAS_OK cents sharp or flat is at best Great, never Perfect.
export const BIAS_OK = 20;
export const verdict = (score, bias = 0) => (score >= 0.9 && Math.abs(bias ?? 0) <= BIAS_OK ? 'Perfect' : score >= 0.7 ? 'Great' : score >= 0.4 ? 'Good' : 'Miss');
const verdictText = (s) => t(verdict(s.score, s.res?.bias));
const devColor = (cents) => (cents <= eng.tol ? '#3ddc84' : cents < Math.min(eng.tol * 2, ZERO_AT) ? '#ffc53d' : '#ff5c5c');
const scoreColor = (s) => (s >= 0.7 ? '#3ddc84cc' : s >= 0.4 ? '#ffc53dcc' : '#ff5c5ccc');

// The level bar shows sound arriving even when no note is recognised; the line under it says why not.
let silentSince = null;
function micStatus() {
  const db = eng.rms > 0 ? 20 * Math.log10(eng.rms) : -100; // -70 dB (silence) .. -10 dB (loud) fills the bar
  document.getElementById('micbar').style.width = `${Math.max(0, Math.min(100, ((db + 70) / 60) * 100))}%`;
  silentSince = eng.rms === 0 ? silentSince ?? performance.now() : null;
  document.getElementById('micinfo').textContent =
    !eng.mic ? t('Microphone off ({error}). On iPhone: Settings › Apps › Safari › Microphone › Allow, then reopen the app.', { error: eng.error || t('not allowed') })
    : eng.ctx.state !== 'running' ? t('Audio is paused by the system ({state}). Tap anywhere to wake it.', { state: eng.ctx.state })
    : silentSince && performance.now() - silentSince > 2000 ? t('The microphone sends pure silence. Close the app fully (swipe it away) and open it again.')
    : '';
}

function readout() {
  micStatus();
  const dot = document.getElementById('dot'), c0 = eng.current;
  if (c0 === null) {
    document.getElementById('note').textContent = eng.mic ? '–' : t('No mic');
    document.getElementById('cents').textContent = '';
    document.getElementById('hz').textContent = '';
    dot.hidden = true;
    return;
  }
  const r = Math.round(c0), c = Math.round((c0 - r) * 100);
  document.getElementById('note').textContent = midiName(r);
  document.getElementById('cents').textContent = `${c > 0 ? '+' : ''}${c}¢`;
  document.getElementById('hz').textContent = `${num(midiToFreq(c0), 1)} Hz`;
  dot.hidden = false;
  dot.style.left = `${50 + c}%`;
  dot.style.background = devColor(Math.abs(c));
  if (r !== shownKey) {
    document.querySelector('#keys .sung')?.classList.remove('sung');
    document.querySelector(`#keys [data-m="${r}"]`)?.classList.add('sung');
    shownKey = r;
  }
}

const cv = document.getElementById('graph'), g = cv.getContext('2d');
function draw(t) {
  const dpr = devicePixelRatio || 1, W = cv.clientWidth, H = cv.clientHeight;
  if (cv.width !== Math.round(W * dpr) || cv.height !== Math.round(H * dpr)) { cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); }
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  g.clearRect(0, 0, W, H);
  const { lo, hi } = eng.view, rowH = H / (hi - lo + 1);
  const y = (m) => H - ((m - lo + 0.5) / (hi - lo + 1)) * H;
  const past = eng.words ? WORDS_PAST : PAST, span = past + (eng.words ? WORDS_FUTURE : FUTURE);
  const x = (s) => ((s - t + past) / span) * W;

  g.font = `${Math.min(12, rowH * 0.85)}px system-ui`;
  g.textBaseline = 'middle';
  for (let m = lo; m <= hi; m++) {
    const black = isBlack(m);
    // Every other octave (C to B) gets a light band, so octaves read as blocks; a line marks each C.
    if (Math.floor(m / 12) % 2) { g.fillStyle = '#ffffff0a'; g.fillRect(0, y(m) - rowH / 2, W, rowH); }
    if (m % 12 === 0) { g.fillStyle = '#ffffff30'; g.fillRect(0, y(m) + rowH / 2, W, 1); }
    if (!black && rowH > 6) { g.fillStyle = '#ffffff55'; g.fillText(midiName(m), 4, y(m)); }
  }
  const words = []; // drawn last, over the pitch line, so a syllable never hides under it
  for (const s of targets) {
    const x0 = x(s.t0), x1 = x(s.t1);
    if (x1 < 0 || x0 > W) continue;
    g.fillStyle = s.listen ? '#ffffff30' : s.score === undefined ? '#7c7cffb3' : scoreColor(s.score);
    g.fillRect(x0, y(s.midi) - rowH * 0.45, x1 - x0, rowH * 0.9);
    if (s.w) {
      // The syllable sings under its bar: gold while it is due, dim once past. It may squeeze up to the next word, never into it.
      const next = targets.find((o) => o.w && o.t0 > s.t0 && o.listen === s.listen);
      const room = next ? x(next.t0) - x0 - 6 : W;
      const below = y(s.midi) + rowH * 0.45 + 20, ty = below > H - 14 ? y(s.midi) - rowH * 0.45 - 20 : below;
      words.push([s.w, x0, ty, Math.max(24, room), t >= s.t0 && t <= s.t1 ? '#ffd166' : t > s.t1 ? '#ffffff70' : '#fff']);
    }
    else if (!s.listen && x1 - x0 > 28 && rowH > 9) { g.fillStyle = '#000a'; g.fillText(noOctave(s.midi), x0 + 4, y(s.midi)); }
    if (s.score !== undefined && !s.w) { // songs show the verdict by colour only: their notes are too short for labels
      g.fillStyle = '#fff';
      g.font = 'bold 13px system-ui';
      g.fillText(verdictText(s), x0, y(s.midi) - rowH * 0.45 - 9);
      g.font = `${Math.min(12, rowH * 0.85)}px system-ui`;
    }
  }
  g.fillStyle = '#ffffff50';
  g.fillRect(x(t), 0, 1.5, H);

  g.lineWidth = 3;
  g.lineCap = 'round';
  for (let i = 1; i < trail.length; i++) {
    const a = trail[i - 1], b = trail[i];
    if (a.m === null || b.m === null) continue;
    const tgt = targets.find((s) => !s.listen && b.t >= s.t0 && b.t <= s.t1);
    g.strokeStyle = devColor(Math.abs(b.m - (tgt ? tgt.midi : Math.round(b.m))) * 100);
    g.beginPath(); g.moveTo(x(a.t), y(a.m)); g.lineTo(x(b.t), y(b.m)); g.stroke();
  }
  // A dark outline keeps each syllable readable where the pitch line crosses it.
  g.font = `800 ${eng.words ? 30 : 17}px system-ui`;
  g.lineJoin = 'round';
  g.lineWidth = 6;
  g.strokeStyle = '#0b0d12';
  for (const [w, wx, wy, max, color] of words) {
    g.strokeText(w, wx, wy, max);
    g.fillStyle = color;
    g.fillText(w, wx, wy, max);
  }
}

eng.targets = () => targets; // read by the browser tests' fake singer
window.singEngine = eng; // for debugging from the console
