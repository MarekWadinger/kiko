// A small band behind the sing-along: recorded piano, strings, bass and soft percussion, arranged from the
// song's chords and metre, repitched to any key. arrange() is pure (test.mjs checks it); the rest plays it.
// Samples and their licences: samples/CREDITS.md.
import { voiced } from './harmony.js';

const EPS = 1e-6;
const DIR = new URL('./samples/', import.meta.url).href;

// Pitched sets hold one file every 3 half steps from lo to hi, named by MIDI number, so no note moves more
// than 1.5 half steps from its recording. gain evens out the recordings' loudness.
const KIT = {
  piano: { lo: 36, hi: 84, gain: 1, release: 0.3 },
  strings: { lo: 48, hi: 84, gain: 0.55, release: 0.5, attack: 0.15, long: true },
  bass: { lo: 36, hi: 60, gain: 0.6, release: 0.08 }, // louder lows blur the pitch reading of a voice over a speaker
  celesta: { lo: 72, hi: 87, gain: 0.5, release: 0.8 },
  kick: { gain: 0.3 }, snare: { gain: 0.25 }, rim: { gain: 0.3 }, shaker: { gain: 0.3 }, bells: { gain: 0.35 },
};
const PITCHED = new Set(['piano', 'strings', 'bass', 'celesta']);

// Which instruments each style uses. Every style counts in on the rim, so the tempo is set by sound, not clicks.
export const STYLES = {
  xmas: ['piano', 'strings', 'bass', 'bells', 'celesta', 'rim'],
  folk: ['piano', 'strings', 'bass', 'kick', 'snare', 'shaker', 'rim'],
  lullaby: ['piano', 'strings', 'rim'],
  classic: ['piano', 'strings', 'bass', 'rim'],
};
const LULLABIES = new Set(['twinkle', 'manger', 'sk-buvaj', 'cl-wiegenlied']);

export function styleFor(sg, xmas = false) {
  if (LULLABIES.has(sg.id)) return 'lullaby';
  if (xmas || sg.cat === 'sk-xmas') return 'xmas';
  return sg.cat === 'classic' ? 'classic' : 'folk';
}

/**
 * The band's notes in beats from the song's first note: [{ i: instrument, m: MIDI (pitched only), b, d, v }].
 * Chords and bass come from harmony.js voiced(), so they keep its register: below the melody's lowest note
 * (never below C3, the bass never below C2) and away from the pitches the singer is scored on.
 * countIn beats before the song carry the tonic chord, rim clicks on each beat and, at Christmas, a celesta arpeggio.
 */
export function arrange(h, notes, style, countIn = 4) {
  const { meter, offset } = h, parts = new Set(STYLES[style]), out = [];
  // A low voice can sing under voiced()'s floor of C3: chord notes at or over its top note drop an octave.
  const top = Math.max(...notes.map((n) => n.m)), under = (m) => (m >= top && m - 12 >= 24 ? m - 12 : m);
  const add = (i, b, d, v, m) => {
    if (parts.has(i) && d > EPS) out.push(!PITCHED.has(i) ? { i, b, d, v } : { i, m: i === 'celesta' ? m : under(m), b, d, v });
  };
  const spans = voiced(h, notes, countIn);
  const gaps = notes.slice(1).map((n, k) => ({ b0: notes[k].b + notes[k].d, b1: n.b })).filter((g) => g.b1 - g.b0 >= meter - EPS);
  const spanAt = (b) => spans.findLast((s) => s.c.b <= b + EPS) ?? spans[0];

  spans.forEach((s, k) => {
    const { c, triad, root, fifth, first } = s, end = c.b + c.d, next = spans[k + 1];
    // Folk keeps the strings for long sung notes (below); the other styles hold every chord.
    if (style !== 'folk') for (const m of triad.slice(0, 3)) add('strings', c.b, c.d, 0.35, m);
    for (let b = first; b < end - EPS; b++) {
      const q = ((b - offset) % meter + meter) % meter, left = end - b, offBar = b === first && q !== 0;
      const bar = Math.min(meter - q, left), intro = b < 0;
      // A bar's rest or longer (a breath between verses): the chord just rings, softly, with no drums.
      const gap = !intro && gaps.find((g) => b > g.b0 - EPS && b < g.b1 - EPS);
      if (gap) {
        if (b < gap.b0 + 1 - EPS || b === first) {
          const ring = Math.min(gap.b1, end) - b;
          for (const m of triad.slice(0, 3)) add('piano', b, ring, 0.26, m);
          if (style === 'folk') for (const m of triad.slice(0, 3)) add('strings', b, ring, 0.28, m);
          add('bass', b, ring, 0.5, root);
        }
        continue;
      }
      // Piano
      if (style === 'folk') {
        const v = meter === 4 ? (q % 2 ? 0.2 : 0.28) : q ? 0.26 : 0.18;
        for (const m of triad) add('piano', b, Math.min(0.9, left), v, m);
      } else if (style === 'classic' && meter === 4) {
        const alberti = [0, 2, 1, 2]; // root, fifth, third, fifth in eighths
        for (const half of [0, 0.5]) if (left > half + EPS) add('piano', b + half, Math.min(0.5, left - half), 0.32, triad[alberti[(q * 2 + half * 2) % 4]]);
      } else if (style === 'classic') {
        if (q) for (const m of triad) add('piano', b, Math.min(0.9, left), 0.38, m);
      } else { // xmas and lullaby: a broken chord, one note a beat, ringing to the bar's end
        const seq = meter === 3 ? [0, 1, 2] : [0, 1, 2, triad[3] !== undefined ? 3 : 1];
        add('piano', b, bar, 0.48, triad[seq[q] ?? 1]);
        if (style === 'lullaby' && (q === 0 || offBar)) add('piano', b, bar, 0.4, root);
      }
      // Bass
      if (style === 'folk' && meter === 4) {
        if (q === 0 || offBar) add('bass', b, Math.min(2, left), 0.9, root);
        else if (q === 2) add('bass', b, Math.min(2, left), 0.75, fifth);
        else if (q === 3 && left <= 1 + EPS && next && next.root !== root) add('bass', b, 1, 0.6, next.root - 1 >= 36 ? next.root - 1 : next.root + 1); // a step into the next chord
      } else if (style === 'folk' || (style === 'classic' && meter === 3)) {
        // Oom-pah-pah: the root, and the fifth on every other bar of a held chord.
        const alt = Math.round((b - c.b) / meter) % 2 === 1;
        if (q === 0 || offBar) add('bass', b, Math.min(1, left), 0.9, alt && !offBar ? fifth : root);
      } else if (style === 'classic') {
        if (q === 0 || offBar) add('bass', b, Math.min(2, left), 0.85, root);
        else if (q === 2) add('bass', b, Math.min(2, left), 0.7, fifth);
      } else if (q === 0 || offBar) add('bass', b, bar, 0.6, root);
      // Percussion: soft, and never pitched
      if (style === 'folk') {
        // Kick on 1 (and 3 in 4/4), snare on the other beats; in the count-in the rim takes the snare's place.
        if (q === 0 || (meter === 4 && q === 2)) add('kick', b, 0.5, q === 0 ? 0.8 : 0.5);
        else if (!intro) add('snare', b, 0.3, meter === 4 ? 0.55 : 0.4);
        for (const half of [0, 0.5]) if (left > half + EPS) add('shaker', b + half, 0.25, half ? 0.18 : 0.32);
      } else if (style === 'xmas') {
        if (meter === 4 ? q % 2 === 1 : q === 0) add('bells', b, 1, meter === 4 ? 0.5 : 0.35);
      }
    }
  });
  if (style === 'folk') {
    for (const n of notes) if (n.d >= 2 - EPS) for (const m of spanAt(n.b).triad.slice(0, 3)) add('strings', n.b, n.d, 0.22, m);
  }
  if (style === 'xmas') {
    const [t] = spans[0].triad, up = (p) => 72 + ((p - 72) % 12 + 12) % 12;
    [t, spans[0].triad[1], spans[0].triad[2], t + 12].forEach((m, k) => add('celesta', k - countIn, 2, 0.4, up(m) + (k === 3 ? 12 : 0)));
  }
  for (let i = -countIn; i < 0; i++) add('rim', i, 0.2, i === -countIn ? 0.9 : 0.6);
  return out.sort((a, b) => a.b - b.b);
}

// ---------- audio ----------

const buffers = new Map(); // file name -> AudioBuffer, shared by every context (live and offline renders)
const loading = new Map(); // style -> Promise<boolean>
const files = (inst) => {
  const k = KIT[inst];
  if (!PITCHED.has(inst)) return [`drums/${inst}.mp3`];
  const out = [];
  for (let m = k.lo; m <= k.hi; m += 3) out.push(`${inst}/${m}.mp3`);
  return out;
};
const need = (style) => STYLES[style].flatMap(files);
export const bandReady = (style) => need(style).every((f) => buffers.has(f));

// Fetches and decodes a style's samples, resolving true when all arrived. Plain GETs, so the service worker
// caches them for offline use. A failure resolves false and the next call tries again.
export function loadBand(ctx, style) {
  if (bandReady(style)) return Promise.resolve(true);
  if (loading.has(style)) return loading.get(style);
  const decode = (ab) => new Promise((ok, no) => ctx.decodeAudioData(ab, ok, no)); // Safari's old callback form too
  const p = Promise.all(need(style).filter((f) => !buffers.has(f)).map(async (f) => {
    const r = await fetch(DIR + f);
    if (!r.ok) throw new Error(`${f}: ${r.status}`);
    buffers.set(f, await decode(await r.arrayBuffer()));
  })).then(() => true, (e) => { console.warn('band samples unavailable', e); return false; })
    .finally(() => loading.delete(style));
  loading.set(style, p);
  return p;
}

// A short synthetic room, so the dry samples sit together instead of in a void.
function room(ctx) {
  const len = Math.round(ctx.sampleRate * 1.6), ir = ctx.createBuffer(2, len, ctx.sampleRate);
  for (let ch = 0; ch < 2; ch++) {
    const x = ir.getChannelData(ch);
    for (let i = 0; i < len; i++) x[i] = (Math.random() * 2 - 1) * Math.exp((-4 * i) / len);
  }
  const conv = ctx.createConvolver();
  conv.buffer = ir;
  return conv;
}

const MAX_VOICES = 48; // sources alive at once: iPhone Safari stutters well before a few hundred
let alive = 0;

function play(ctx, out, e, when, dur) {
  const k = KIT[e.i], vol = e.v * k.gain;
  let buf, rate = 1;
  if (PITCHED.has(e.i)) {
    const s = Math.min(k.hi, Math.max(k.lo, k.lo + 3 * Math.round((e.m - k.lo) / 3)));
    buf = buffers.get(`${e.i}/${s}.mp3`);
    rate = 2 ** ((e.m - s) / 12);
  } else buf = buffers.get(`drums/${e.i}.mp3`);
  // A held string chord outlasts its 3 s recording: overlapping takes from past the attack, crossfaded.
  const SEG = 1.8, XF = 0.35;
  const segs = k.long ? Math.max(1, Math.ceil((dur - XF) / (SEG - XF))) : 1;
  for (let j = 0; j < segs && alive < MAX_VOICES; j++) {
    const src = ctx.createBufferSource(), g = ctx.createGain();
    src.buffer = buf;
    src.playbackRate.value = rate;
    const t0 = when + j * (SEG - XF), last = j === segs - 1, t1 = k.long && !last ? t0 + SEG : when + dur;
    const fadeIn = j ? XF : k.attack ?? 0.004;
    g.gain.setValueAtTime(0, t0);
    g.gain.linearRampToValueAtTime(vol, t0 + fadeIn);
    if (!PITCHED.has(e.i)) { src.start(t0); src.connect(g).connect(out); }
    else {
      if (k.long && !last) { g.gain.setValueAtTime(vol, t1 - XF); g.gain.linearRampToValueAtTime(0, t1); }
      else g.gain.setTargetAtTime(0, Math.max(t0 + fadeIn, t1), k.release / 3);
      src.connect(g).connect(out);
      src.start(t0, j ? 0.6 : 0);
      src.stop((last ? t1 + k.release * 2 : t1) + 0.05);
    }
    alive++;
    src.onended = () => { alive--; src.disconnect(); g.disconnect(); };
  }
}

/**
 * Plays arranged events from start (context seconds of beat 0) at beat seconds per beat, into dest at vol.
 * Live, it schedules 2 s ahead on a timer, so a long song never holds thousands of nodes; an offline
 * context gets everything at once. on() returning false (the session was cancelled) stops it.
 */
export function playBand(ctx, dest, events, start, beat, vol, on = () => true) {
  const out = ctx.createGain(), wet = ctx.createGain(), rev = room(ctx);
  out.gain.value = vol;
  wet.gain.value = 0.22;
  out.connect(dest);
  out.connect(rev).connect(wet).connect(dest);
  const Offline = window.OfflineAudioContext || window.webkitOfflineAudioContext;
  let k = 0;
  const pump = (horizon) => {
    for (; k < events.length && start + events[k].b * beat < horizon; k++) {
      const e = events[k], when = start + e.b * beat;
      if (when >= ctx.currentTime - 0.02) play(ctx, out, e, Math.max(when, ctx.currentTime), e.d * beat * 0.97);
    }
  };
  if (Offline && ctx instanceof Offline) { pump(Infinity); return; }
  pump(ctx.currentTime + 2);
  const timer = setInterval(() => {
    if (!on() || k >= events.length) { clearInterval(timer); return; }
    pump(ctx.currentTime + 2);
  }, 250);
}
