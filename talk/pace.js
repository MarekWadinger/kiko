// The pace guide: the target's syllables light up one by one at the target rate, karaoke style,
// with a sweeping bar, while Kiko models it and while the learner speaks. Also the breath timer
// for the "sss as long as your breath lasts" warm-up. No sound: a tick would reach the microphone.

import { t, num } from './i18n.js';

// ---------- syllables as pieces of text ----------
// The same rule as speech.js::syllables, but keeping where each syllable sits in the text:
// Slovak counts vowels, diphthongs (ia, ie, iu) and r, ŕ, l, ĺ between consonants ("prst" is one);
// English counts vowel groups minus a silent final e or -es/-ed.
const SK_V = 'aáäeéiíoóôuúyý';
const LETTER = /[\p{L}\p{N}]/u;

// Nucleus ranges [from, to) in one lowercase word of letters only.
function nuclei(w, lang) {
  const out = [];
  if (lang === 'en') {
    for (const m of w.matchAll(/[aeiouy]+/g)) out.push([m.index, m.index + m[0].length]);
    if (/[^aeiouy]e$/.test(w) && !/[^aeiouy]le$/.test(w) && out.length > 1) out.pop();
    if (/[^aeiouy]es$|[^aeiouy]ed$/.test(w) && !/(s|z|x|ch|sh|ge|ce)es$|[td]ed$/.test(w) && out.length > 1) out.pop();
    return out.length ? out : [[0, w.length]]; // "hmm", "333": one syllable, as speech.js counts
  }
  const isV = (i) => i >= 0 && i < w.length && SK_V.includes(w[i]);
  for (let i = 0; i < w.length; i++) {
    const ch = w[i];
    if (ch === 'i' && 'aeu'.includes(w[i + 1] ?? '-')) { out.push([i, i + 2]); i++; }
    else if (SK_V.includes(ch) || 'ŕĺ'.includes(ch)) out.push([i, i + 1]);
    else if ('rl'.includes(ch) && w.length > 1 && !isV(i - 1) && !isV(i + 1)) out.push([i, i + 1]);
  }
  return out; // a Slovak "v" or "k" has none and leans on the next word
}

// Splits text into pieces that together are the text: { s, syl } where syl marks a syllable.
// A word splits before the last consonant between two nuclei: "prí-kla-dy". "Strč prst" -> Strč, " ", prst.
export function paceSyllables(text, lang = 'sk') {
  const out = [];
  for (const part of text.normalize('NFC').split(/([^\p{L}\p{N}'’`]+)/u)) {
    if (!part) continue;
    if (!LETTER.test(part)) { out.push({ s: part, syl: false }); continue; }
    // Apostrophes drop out as in speech.js::words; keep a map back to the original letters.
    const idx = [], letters = [];
    [...part].forEach((ch, i) => { if (!/['’`]/.test(ch)) { idx.push(i); letters.push(ch.toLowerCase()); } });
    const chars = [...part], ns = nuclei(letters.join(''), lang);
    if (!ns.length) { out.push({ s: part, syl: false }); continue; }
    const cuts = [0];
    for (let k = 1; k < ns.length; k++) cuts.push(idx[Math.max(ns[k - 1][1], ns[k][0] - 1)]);
    cuts.push(chars.length);
    for (let k = 0; k < ns.length; k++) out.push({ s: chars.slice(cuts[k], cuts[k + 1]).join(''), syl: true, cont: k > 0 });
  }
  return out;
}

// ---------- styles, injected once so the pace guide stays one file ----------
let styled = false;
function style() {
  if (styled || typeof document === 'undefined') return;
  styled = true;
  document.head.append(Object.assign(document.createElement('style'), { textContent: `
  .pace { margin: 6px 0 10px; text-align: center; }
  .pace .syl { font-size: clamp(17px, 4.6vw, 22px); font-weight: 700; line-height: 1.5; color: var(--faint); overflow-wrap: anywhere; }
  .pace .syl span { border-radius: 6px; transition: color .08s; }
  .pace .syl span.c::before { content: '·'; color: var(--line); padding: 0 1px; }
  .pace .syl span.on { color: var(--fg); }
  .pace .syl span.now { color: var(--bg); background: var(--accent); }
  .pace .track { position: relative; height: 6px; border-radius: 3px; background: var(--line); overflow: hidden; margin: 6px auto 4px; max-width: 520px; }
  .pace .track i { position: absolute; inset: 0 auto 0 0; width: 0; background: var(--accent); }
  .pace small { color: var(--dim); font-variant-numeric: tabular-nums; }
  .breath { text-align: center; }
  .breath b { display: block; font-size: 44px; font-weight: 800; font-variant-numeric: tabular-nums; }
  .breath b.on { color: var(--green); }
  .breath small { color: var(--dim); }
  ` }));
}
const el = (tag, cls, text = '') => Object.assign(document.createElement(tag), { className: cls, textContent: text });
const reduced = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
const LONG = 32; // above this many syllables only the bar runs: a second copy of a paragraph is clutter

// Shows the pace guide in box and starts it; returns stop(), which removes it.
// rate: syllables a second. With reduced motion it stays still and only names the rate.
export function pacer(box, text, rate, lang = 'sk') {
  style();
  const pieces = paceSyllables(text, lang), total = pieces.filter((p) => p.syl).length;
  const root = el('div', 'pace'), spans = [];
  if (total <= LONG) {
    const line = el('div', 'syl');
    line.lang = lang;
    line.setAttribute('aria-hidden', 'true'); // the target above already reads the text
    for (const p of pieces) {
      if (!p.syl) { line.append(p.s); continue; }
      const s = el('span', p.cont ? 'c' : '', p.s);
      spans.push(s);
      line.append(s);
    }
    root.append(line);
  }
  const fill = el('i', ''), track = el('div', 'track'), label = el('small', '', t('Pace: {n} syl/s', { n: num(rate, 1) }));
  track.append(fill);
  root.append(track, label);
  box.append(root);
  if (reduced() || !total || !(rate > 0)) return () => root.remove();
  const t0 = performance.now();
  let raf = 0, lit = -1;
  const frame = () => {
    const done = ((performance.now() - t0) / 1000) * rate; // syllables due by now
    const k = Math.min(total, Math.floor(done));
    fill.style.width = `${Math.min(1, done / total) * 100}%`;
    if (k !== lit) {
      spans.forEach((s, i) => { s.classList.toggle('on', i < k); s.classList.toggle('now', i === k); });
      if (!spans.length) label.textContent = `${Math.min(k + 1, total)} / ${total} · ${t('Pace: {n} syl/s', { n: num(rate, 1) })}`;
      lit = k;
    }
    if (done < total) raf = requestAnimationFrame(frame);
  };
  frame();
  return () => { cancelAnimationFrame(raf); root.remove(); };
}

// ---------- maximum phonation time ----------
// One step of the breath detector on a level in dBFS, dt seconds after the last. Pure so test.mjs
// can feed it levels. The floor is the room's noise, learnt only while quiet, so a long hiss can't
// lift it; a hiss starts 12 dB over it, lasts while 6 dB over, and survives dips up to 0.3 s.
export function breathStep(st, db, dt) {
  st = { floor: null, run: 0, gap: 0, best: 0, on: false, ...st };
  if (st.floor === null) st.floor = Math.min(db, -50); // a hiss from the first frame must not become the floor
  if (!st.on) {
    st.floor = Math.min(st.floor + dt * 2, db); // slowly rising minimum
    if (db > Math.max(-60, st.floor + 12)) { st.on = true; st.run = 0; st.gap = 0; }
  } else if (db > st.floor + 6) { st.run += dt + st.gap; st.gap = 0; }
  else if ((st.gap += dt) > 0.3) { st.on = false; st.run = 0; st.gap = 0; }
  if (st.on) st.best = Math.max(st.best, st.run);
  return st;
}

// Live breath timer in box, fed by the engine's frames. Returns { stop() -> best seconds, busy() }.
// Without a microphone it says so and returns 0: the warm-up step still runs on its timer.
export function breathMeter(box, eng, levelDb, bestToday = 0) {
  style();
  const root = el('div', 'live breath'), big = el('b', '', '0.0 s'), note = el('small', '');
  root.append(big, note);
  box.append(root);
  const best = () => (bestToday ? t('Best today: {n} s', { n: num(bestToday, 1) }) : '');
  if (!eng.mic) { big.textContent = '–'; note.textContent = t('Microphone off: the timer runs without measuring your breath.'); return { stop: () => 0, busy: () => false }; }
  note.textContent = best();
  let st = {}, last = performance.now();
  const onFrame = () => {
    const now = performance.now();
    st = breathStep(st, levelDb(), Math.min(0.1, (now - last) / 1000));
    last = now;
    big.textContent = `${num(st.on ? st.run : st.best, 1)} s`;
    big.classList.toggle('on', st.on);
    if (st.best > bestToday && st.best >= 1) note.textContent = t('Best today: {n} s', { n: num(st.best, 1) });
  };
  eng.onFrame.add(onFrame);
  return {
    stop: () => { eng.onFrame.delete(onFrame); return st.best >= 1 ? Math.round(st.best * 10) / 10 : 0; },
    busy: () => st.on,
  };
}
// The warm-up steps that time the breath: "sss" or "zzz" as long as it lasts.
export const isBreathStep = (step) => /\b(sss|zzz)\b/i.test(step.text);
