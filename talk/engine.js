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
export async function startAudio() {
  if (navigator.audioSession) navigator.audioSession.type = 'play-and-record';
  let stream = null;
  try {
    stream = await openMic();
  } catch (e) {
    eng.error = `${e.name}: ${e.message}`;
    console.warn('microphone unavailable', e);
  }
  eng.ctx = new (window.AudioContext || window.webkitAudioContext)();
  eng.ctx.resume().catch(() => {});
  if (stream) connectMic(stream);
  requestAnimationFrame(loop);
}

let micStream = null, micSource = null, analyser = null, proc = null, buf = null, openedAt = -1e9;
// Measured in Safari on a Mac: a newly opened mic gives about 4 s of near-silence. Takes wait it out.
const WARM_MS = 4500;
export const warming = () => performance.now() - openedAt < WARM_MS;
export const micReady = async () => { while (warming()) await sleep(0.1); };

// The capture: every block of samples goes to the takes being recorded.
const takes = new Set();
function connectMic(stream) {
  micSource?.disconnect();
  proc?.disconnect();
  if (stream !== micStream) openedAt = performance.now();
  micStream = stream;
  analyser = eng.ctx.createAnalyser();
  analyser.fftSize = 2048;
  buf = new Float32Array(analyser.fftSize);
  micSource = eng.ctx.createMediaStreamSource(stream);
  micSource.connect(analyser);
  // ScriptProcessor is deprecated but runs everywhere, Safari included, without a worklet file.
  proc = eng.ctx.createScriptProcessor(4096, 1, 1);
  proc.onaudioprocess = (e) => { if (takes.size) { const d = new Float32Array(e.inputBuffer.getChannelData(0)); takes.forEach((t) => t.push(d)); } };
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

let wakeAt = 0;
function loop() {
  requestAnimationFrame(loop);
  if (performance.now() > wakeAt) { wakeAt = performance.now() + 1000; revive(); }
  if (analyser) {
    analyser.getFloatTimeDomainData(buf);
    let ss = 0;
    for (let i = 0; i < buf.length; i++) ss += buf[i] * buf[i];
    eng.rms = Math.sqrt(ss / buf.length);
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
        if (r.isFinal) finals += ` ${text}`; else interim += ` ${text}`;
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
export function speak(text, lang, rate = 0.95) {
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
      // Safari sometimes never fires onend: give up after a generous estimate.
      setTimeout(() => end(true), 2500 + text.length * 120);
      speechSynthesis.speak(u);
    } catch { resolve(false); }
  });
}

window.hovorEngine = eng; // for debugging from the console
