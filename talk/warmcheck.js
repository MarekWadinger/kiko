// Warm-up checks from the microphone: is the learner actually trilling, humming, popping or
// gliding i–u? Pure math on mono Float32Array chunks, so it runs the same in tests and in the app.
export const CHECKS = ['trill', 'bursts', 'hum', 'vowels'];
const NEED = { trill: 6, bursts: 8, hum: 6, vowels: 6 };
const HOP = 0.005; // envelope hop; 200 Hz resolves a 40 Hz lip flutter
const FRAME = 4; // hops per spectral/pitch frame (20 ms)
const LIVE = 0.3; // "hearing it" lasts this long after the last good moment

// Trill: envelope over 300 ms must be deep and oscillate at 15–40 Hz (lags of 5–13 hops).
const TRILL_HOPS = 60, TRILL_DEPTH = 0.3, TRILL_PEAK = 0.3, TRILL_SWING = 0.6;
// Bursts: an onset rises 12 dB from the last trough; re-arming needs a 10 dB dip from the peak.
const BURST_RISE = 12, BURST_DIP = 10, BURST_GAP = 0.08;
// Hum: clear pitch and under 5 % of the energy above 1 kHz (an open "aaa" has far more).
const PITCH_CLEAR = 0.6, HUM_HIGH = 0.05;
// Vowels: "i" puts over 2 % of the energy in 2–3.5 kHz, "u" under 0.3 % and 70 % below 1 kHz.
const BRIGHT = 0.02, DARK = 0.003, DARK_LOW = 0.7, HOLD = 0.15;

// RBJ cookbook 2nd-order low/high pass: https://www.w3.org/TR/audio-eq-cookbook/
function biquad(high, f, sr) {
  const w = (2 * Math.PI * f) / sr, cs = Math.cos(w), al = Math.sin(w) / (2 * Math.SQRT1_2), a0 = 1 + al;
  const b0 = (high ? (1 + cs) / 2 : (1 - cs) / 2) / a0, b1 = (high ? -(1 + cs) : 1 - cs) / a0;
  const a1 = (-2 * cs) / a0, a2 = (1 - al) / a0;
  let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
  return (x) => {
    const y = b0 * x + b1 * x1 + b0 * x2 - a1 * y1 - a2 * y2;
    x2 = x1; x1 = x; y2 = y1; y1 = y;
    return y;
  };
}

// Best normalized autocorrelation over lags lo..hi: 1 for a perfectly periodic window.
function clarity(x, lo, hi) {
  let best = 0;
  for (let l = lo; l <= hi; l++) {
    let xy = 0, xx = 0, yy = 0;
    for (let i = 0; i + l < x.length; i++) { xy += x[i] * x[i + l]; xx += x[i] * x[i]; yy += x[i + l] * x[i + l]; }
    if (xx > 0 && yy > 0) best = Math.max(best, xy / Math.sqrt(xx * yy));
  }
  return best;
}

// Envelope flutter: the autocorrelation must swing from a dip up to a peak at 15–40 Hz.
// Slow speech syllables only decay over these lags, so they show no peak.
function flutters(env) {
  const n = env.length, m = env.reduce((s, v) => s + v, 0) / n;
  const d = env.map((v) => v - m), r0 = d.reduce((s, v) => s + v * v, 0);
  if (m <= 0 || Math.sqrt(r0 / n) / m < TRILL_DEPTH) return false;
  const r = [1];
  for (let l = 1; l <= 14; l++) { let s = 0; for (let i = 0; i + l < n; i++) s += d[i] * d[i + l]; r.push(s / r0); }
  for (let l = 5; l <= 13; l++) {
    if (r[l] < r[l - 1] || r[l] < r[l + 1] || r[l] < TRILL_PEAK) continue;
    if (r[l] - Math.min(...r.slice(2, l)) >= TRILL_SWING) return true;
  }
  return false;
}

export function warmDetector(kind, sampleRate) {
  if (!CHECKS.includes(kind)) throw new Error(`unknown warm-up check: ${kind}`);
  const hopN = Math.round(sampleRate * HOP), dt = hopN / sampleRate;
  const lp = biquad(false, 1000, sampleRate), hp = biquad(true, 1000, sampleRate);
  // 4th-order 2 kHz high-pass keeps a "u" second formant near 700 Hz out of the bright band.
  const b1 = biquad(true, 2000, sampleRate), b2 = biquad(true, 2000, sampleRate), b3 = biquad(false, 3500, sampleRate);
  // Envelope = energy through three one-pole 60 Hz low-passes: keeps a 40 Hz flutter, smooths
  // pitch ripple that a short RMS window aliases into fake flutter, and never rings below zero.
  const ea = 1 - Math.exp((-2 * Math.PI * 60) / sampleRate);
  let e1 = 0, e2 = 0;
  // Pitch runs on the 1 kHz low-pass decimated to ~12 kHz: 16x cheaper, same 70–400 Hz answer.
  const dec = Math.max(1, Math.round(sampleRate / 12000)), dsr = sampleRate / dec;
  const ring = new Float32Array(Math.round(dsr * 0.045)), lagLo = Math.floor(dsr / 400), lagHi = Math.ceil(dsr / 70);
  let ri = 0, di = 0, n = 0, e = 0, fe = 0, fl = 0, fh = 0, fb = 0, hops = 0;
  let floor = null, t = 0, got = 0, heard = -1;
  const env = [];
  let armed = true, peak = -200, trough = Infinity, lastOn = -1; // bursts
  let cand = null, candAt = 0, state = null; // vowels

  function hop() {
    const db = 10 * Math.log10(Math.max(e, 1e-12));
    // Noise floor as in speech.js::voiceGate: drops at once, creeps up 1 dB/s while near it.
    if (floor === null) floor = Math.min(db, -50);
    else if (db < floor) floor = db;
    else if (db < floor + 6) floor += dt;
    const gate = Math.max(-58, Math.min(floor + 10, -40));
    t += dt;
    if (kind === 'trill') {
      env.push(Math.sqrt(Math.max(e, 0)));
      if (env.length > TRILL_HOPS) env.shift();
      const m = env.reduce((s, v) => s + v, 0) / env.length;
      if (env.length === TRILL_HOPS && 20 * Math.log10(m + 1e-12) > gate && flutters(env)) { got += dt; heard = t; }
    } else if (kind === 'bursts') {
      // Rise from the trough since the last dip, so a decaying tail never fires a second onset.
      if (armed) {
        trough = Math.min(trough, db);
        if (db > gate && db > trough + BURST_RISE && t - lastOn >= BURST_GAP) { got++; heard = lastOn = t; armed = false; peak = db; }
      } else {
        peak = Math.max(peak, db);
        if (db < peak - BURST_DIP || db < gate) { armed = true; trough = db; }
      }
    } else if (++hops === FRAME) {
      const fdb = 10 * Math.log10(fe / (n * FRAME) + 1e-12);
      const pitched = fdb > gate && clarity(Float32Array.from(ring, (_, i) => ring[(ri + i) % ring.length]), lagLo, lagHi);
      if (kind === 'hum') {
        if (pitched > PITCH_CLEAR && fh / fe < HUM_HIGH) { got += dt * FRAME; heard = t; }
      } else {
        const s = pitched > PITCH_CLEAR ? (fb / fe > BRIGHT ? 'i' : fb / fe < DARK && fl / fe > DARK_LOW ? 'u' : null) : null;
        if (s !== cand) { cand = s; candAt = t; }
        if (s) heard = t;
        if (s && s !== state && t - candAt >= HOLD - 1e-9) { if (state) got++; state = s; }
      }
      hops = fe = fl = fh = fb = 0;
    }
    n = 0;
  }

  return {
    feed(samples) {
      for (const x of samples) {
        const l = lp(x), h = hp(x), b = b3(b2(b1(x)));
        e1 += ea * (x * x - e1); e2 += ea * (e1 - e2); e += ea * (e2 - e); fe += x * x; fl += l * l; fh += h * h; fb += b * b;
        if (++di === dec) { di = 0; ring[ri] = l; ri = (ri + 1) % ring.length; }
        if (++n === hopN) hop();
      }
    },
    progress() {
      const need = NEED[kind];
      return { got: Math.round(got * 10) / 10, need, done: got >= need, live: heard >= 0 && t - heard <= LIVE };
    },
  };
}
