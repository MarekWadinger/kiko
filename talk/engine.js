// Audio in, speech recognition and the model voice. Everything browser-specific lives here so
// speech.js stays pure. Patterns from Sing's engine.js: mic before AudioContext on iPhone,
// voice-processed capture, a warm-up wait, and waking audio after iOS interruptions.

export const eng = { ctx: null, mic: false, error: '', micMode: 'voice', rms: 0, onFrame: new Set() };

export class Cancelled extends Error {}
let session = 0;
export const token = () => session;
// Resolves like p, but throws Cancelled if cancel() ran meanwhile, which ends the flow awaiting it.
export const guard = (tok, p) => p.then((v) => { if (tok !== session) throw new Cancelled(); return v; });
const stoppers = new Set();
// Stops whatever is recording, listening or speaking, so a closed exercise never wakes up.
export function cancel() {
  session++;
  for (const f of [...stoppers]) f();
  stoppers.clear();
  try { speechSynthesis?.cancel(); } catch { /* no synthesis */ }
}
export const sleep = (sec) => new Promise((r) => setTimeout(r, sec * 1000));

// Two ways iOS can deliver the mic: raw, or voice-processed as in calls (echo cancellation on).
const MODES = {
  raw: { echoCancellation: false, noiseSuppression: false, autoGainControl: true },
  voice: { echoCancellation: true, noiseSuppression: false, autoGainControl: true },
};
const openMic = () => navigator.mediaDevices.getUserMedia({ audio: MODES[eng.micMode] ?? MODES.voice });

// iPhone order: the microphone first, then the AudioContext. Opening the mic switches the iOS audio
// session, which pauses a context that is already running.
// The context runs at the mic's own sample rate, so WebKit does not resample the capture.
function audioContext(stream) {
  const AC = window.AudioContext || window.webkitAudioContext;
  const rate = stream?.getAudioTracks()[0]?.getSettings?.().sampleRate;
  try { return rate ? new AC({ sampleRate: rate }) : new AC(); } catch { return new AC(); }
}
export async function startAudio() {
  if (navigator.audioSession) navigator.audioSession.type = 'play-and-record';
  let stream = null;
  try {
    stream = await openMic();
  } catch (e) {
    eng.error = `${e.name}: ${e.message}`;
    console.warn('microphone unavailable', e);
  }
  eng.ctx = audioContext(stream);
  eng.ctx.resume().catch(() => {});
  if (stream) connectMic(stream);
  requestAnimationFrame(loop);
}

let micStream = null, micSource = null, analyser = null, proc = null, buf = null, openedAt = -1e9, liveMs = 0, live = false;
// A newly opened mic can deliver digital silence for a while (about 4 s in Safari on a Mac), so a take
// waits until the input carries any real signal: 100 ms above -70 dBFS, which even a quiet room's
// noise reaches. The 4.5 s bound keeps a mic that never shows signal (muted, broken) from blocking.
const WARM_MS = 4500, LIVE_DB = -70, LIVE_MS = 100;
export const warming = () => !live && performance.now() - openedAt < WARM_MS;
export const micReady = async () => { while (warming()) await sleep(0.1); };

// The capture: every block of samples goes to the takes being recorded and to the taps.
const takes = new Set(), taps = new Set();
// Calls fn with each block of mic samples until the returned unsubscribe, or cancel(), runs.
export function onSamples(fn) {
  const off = () => { taps.delete(fn); stoppers.delete(off); };
  taps.add(fn);
  stoppers.add(off);
  return off;
}
function connectMic(stream) {
  micSource?.disconnect();
  proc?.disconnect();
  if (stream !== micStream) { openedAt = performance.now(); live = false; liveMs = 0; }
  micStream = stream;
  analyser = eng.ctx.createAnalyser();
  analyser.fftSize = 2048;
  buf = new Float32Array(analyser.fftSize);
  micSource = eng.ctx.createMediaStreamSource(stream);
  micSource.connect(analyser);
  // ScriptProcessor is deprecated but runs everywhere, Safari included, without a worklet file.
  proc = eng.ctx.createScriptProcessor(4096, 1, 1);
  proc.onaudioprocess = (e) => { if (takes.size || taps.size) { const d = new Float32Array(e.inputBuffer.getChannelData(0)); takes.forEach((t) => t.push(d)); taps.forEach((f) => f(d)); } };
  micSource.connect(proc);
  // Safari can skip nodes that lead nowhere: route both to the speakers at zero volume.
  const mute = eng.ctx.createGain();
  mute.gain.value = 0;
  analyser.connect(mute);
  proc.connect(mute);
  mute.connect(eng.ctx.destination);
  eng.mic = true;
  eng.error = '';
}

export async function setMicMode(mode) {
  if (mode === eng.micMode && micStream) return;
  eng.micMode = mode;
  // Open the new mic before stopping the old one: Safari hands back a silent track when a capture
  // is reopened right after it was stopped.
  const old = micStream;
  try {
    connectMic(await openMic());
    if (old !== micStream) old?.getTracks().forEach((t) => t.stop());
  } catch (e) {
    eng.mic = false;
    eng.error = `${e.name}: ${e.message}`;
  }
}

// iOS pauses the context on calls, Siri or the lock screen, and ends the mic track in the background.
export async function revive() {
  if (!eng.ctx) return;
  if (eng.ctx.state !== 'running') {
    try { await eng.ctx.resume(); } catch { return; }
    if (eng.ctx.state === 'running' && micStream) connectMic(micStream);
  }
  if (micStream && micStream.getAudioTracks().every((t) => t.readyState === 'ended')) {
    micStream = null;
    try { connectMic(await openMic()); } catch (e) { eng.error = `${e.name}: ${e.message}`; }
  }
}

let wakeAt = 0, lastFrame = 0;
function loop() {
  requestAnimationFrame(loop);
  const now = performance.now(), dt = Math.min(100, now - lastFrame);
  lastFrame = now;
  if (now > wakeAt) { wakeAt = now + 1000; revive(); }
  if (analyser) {
    analyser.getFloatTimeDomainData(buf);
    let ss = 0;
    for (let i = 0; i < buf.length; i++) ss += buf[i] * buf[i];
    eng.rms = Math.sqrt(ss / buf.length);
    if (!live) { liveMs = levelDb() > LIVE_DB ? liveMs + dt : 0; live = liveMs >= LIVE_MS; }
  }
  eng.onFrame.forEach((f) => f());
}
export const levelDb = () => (eng.rms > 1e-9 ? 20 * Math.log10(eng.rms) : -100);

// Records until stop(); stop() resolves with { samples, sr }.
export function record() {
  const chunks = [];
  takes.add(chunks);
  const end = () => takes.delete(chunks);
  stoppers.add(end);
  return {
    stop() {
      end();
      stoppers.delete(end);
      const n = chunks.reduce((s, c) => s + c.length, 0), samples = new Float32Array(n);
      let o = 0;
      for (const c of chunks) { samples.set(c, o); o += c.length; }
      return { samples, sr: eng.ctx?.sampleRate ?? 48000 };
    },
  };
}

// ---------- playback ----------
// Plays recorded samples through the mic's own AudioContext: it already runs in the iPhone's
// play-and-record session, where WebKit routes output to the loudspeaker, not the earpiece.
// Resolves when done or when cancel() runs.
export function playSamples(samples, sr) {
  return playBuffer((ctx) => {
    const b = ctx.createBuffer(1, samples.length, sr);
    b.copyToChannel(samples, 0);
    return b;
  });
}
// A short soft beep, for a warm-up step that changes while the eyes are off the screen.
export function beep(freq = 880, sec = 0.15) {
  return playBuffer((ctx) => {
    const sr = ctx.sampleRate, n = Math.round(sr * sec), b = ctx.createBuffer(1, n, sr), d = b.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = 0.25 * Math.sin((2 * Math.PI * freq * i) / sr) * Math.min(1, i / 400, (n - i) / 400);
    return b;
  });
}
const playing = new Set();
// Stops playback and the model voice without ending the flow, unlike cancel().
export function hush() {
  for (const f of [...playing]) f();
  try { speechSynthesis?.cancel(); } catch { /* no synthesis */ }
}
function playBuffer(make) {
  const ctx = eng.ctx;
  if (!ctx) return Promise.resolve(false);
  return new Promise((resolve) => {
    let src;
    try {
      if (ctx.state !== 'running') ctx.resume().catch(() => {});
      src = ctx.createBufferSource();
      src.buffer = make(ctx);
      src.connect(ctx.destination);
    } catch { resolve(false); return; }
    const stopIt = () => { try { src.stop(); } catch { /* not started */ } };
    stoppers.add(stopIt);
    playing.add(stopIt);
    src.onended = () => { stoppers.delete(stopIt); playing.delete(stopIt); resolve(true); };
    src.start();
  });
}

// ---------- speech recognition ----------
const Recognition = () => window.SpeechRecognition || window.webkitSpeechRecognition;
export const asrAvailable = () => typeof window !== 'undefined' && !!Recognition();
let asrBroken = false; // refused (permission, policy) once: don't ask again this visit

// Listens in lang ('sk-SK', 'en-US') until stop(). onText(text) gets the transcript so far.
// stop() resolves with the transcript, or null when recognition failed, so the take is scored
// on the on-device measures alone.
export function listen(lang, onText = () => {}) {
  const R = Recognition();
  if (!R || asrBroken) return { stop: async () => null };
  let finals = '', interim = '', failed = false, ended = false, done;
  const confs = [], parts = [];
  eng.asrConf = null;
  eng.asrParts = parts;
  const over = new Promise((r) => { done = r; });
  let rec;
  try {
    rec = new R();
    rec.lang = lang;
    rec.interimResults = true;
    rec.continuous = true;
    rec.maxAlternatives = 1;
    rec.onresult = (e) => {
      interim = '';
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const r = e.results[i], text = r[0]?.transcript ?? '';
        // Each final result keeps its confidence with the words it covers, for the per-word marks.
        if (r.isFinal) { finals += ` ${text}`; parts.push({ text, conf: r[0]?.confidence ?? 0 }); if (r[0]?.confidence > 0) confs.push(r[0].confidence); } else interim += ` ${text}`;
      }
      onText(`${finals} ${interim}`.trim());
    };
    rec.onerror = (e) => {
      if (e.error === 'not-allowed' || e.error === 'service-not-allowed' || e.error === 'language-not-supported') asrBroken = true;
      if (e.error !== 'no-speech' && e.error !== 'aborted') failed = true;
    };
    rec.onend = () => { ended = true; done(); };
    rec.start();
  } catch {
    return { stop: async () => null };
  }
  const abort = () => { try { rec.abort(); } catch { /* already over */ } };
  stoppers.add(abort);
  return {
    async stop() {
      stoppers.delete(abort);
      if (!ended) { try { rec.stop(); } catch { /* already over */ } }
      // The last words arrive after stop(); give the recogniser a moment, then go on without it.
      await Promise.race([over, sleep(2)]);
      if (!ended) abort();
      // How sure the recogniser was: it guesses the expected words, so a low value means unclear speech.
      eng.asrConf = confs.length ? confs.reduce((a, b) => a + b, 0) / confs.length : null;
      return failed ? null : `${finals} ${interim}`.trim();
    },
  };
}

// ---------- the model voice ----------
let voices = [];
const loadVoices = () => { try { voices = speechSynthesis.getVoices(); } catch { voices = []; } };
if (typeof window !== 'undefined' && window.speechSynthesis) {
  loadVoices();
  speechSynthesis.addEventListener?.('voiceschanged', loadVoices);
}
// A voice for 'sk' or 'en', preferring a local one; null when the device has none.
export function voiceFor(lang) {
  if (!voices.length) loadVoices();
  const ok = voices.filter((v) => (v.lang ?? '').toLowerCase().replace('_', '-').startsWith(lang));
  return ok.find((v) => v.localService) ?? ok[0] ?? null;
}
// Speaks text in the course's language; resolves true when done, false when no voice could.
// Never throws: without synthesis the app shows the text only.
// onStart() runs when the voice starts; onWord(charIndex) at each word boundary, where the voice
// sends them (not every voice does), so the result screen can light the word being said.
export function speak(text, lang, rate = 0.95, { onStart, onWord } = {}) {
  return new Promise((resolve) => {
    let v;
    try { v = voiceFor(lang); } catch { v = null; }
    if (!v || !window.speechSynthesis || !window.SpeechSynthesisUtterance) { resolve(false); return; }
    try {
      speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(text);
      u.voice = v;
      u.lang = v.lang;
      u.rate = rate;
      let settled = false;
      const end = (ok) => { if (!settled) { settled = true; stoppers.delete(stopIt); resolve(ok); } };
      const stopIt = () => end(true);
      stoppers.add(stopIt);
      u.onend = () => end(true);
      u.onerror = () => end(false);
      if (onStart) u.onstart = () => { if (!settled) onStart(); };
      if (onWord) u.onboundary = (e) => { if (!settled && (e.name ?? 'word') === 'word') onWord(e.charIndex); };
      // Safari sometimes never fires onend: give up after a generous estimate.
      setTimeout(() => end(true), 2500 + text.length * 120);
      speechSynthesis.speak(u);
    } catch { resolve(false); }
  });
}

window.hovorEngine = eng; // for debugging from the console
