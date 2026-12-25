// Audio for the song ladder's tiers 2 and 3: a line plays in the song's rhythm, then waits for you.
import { eng, tone, micReady, sleep, now, token } from './engine.js';

const READ_LAG = 0.08; // seconds, as in engine.js: the pitch reading trails the voice by this much

// Like engine.js phrase(), but each note keeps its own start and length. notes: [{m, b, d, w}] with b
// in beats from the phrase start. The bars go into the engine's target list, so the graph draws them,
// the mic ignores the speaker while it plays, and combos count. Every target carries k, its index in
// notes, so the caller can follow along. Returns per note { score: share in tune, cents: average miss, bias: signed
// miss (+ sharp), late: seconds to arrive }, as engine.js scores a note.
export async function echo(notes, beat, { gap = 0.8 } = {}) {
  const tok = token();
  await micReady();
  if (tok !== token()) return []; // closed while the mic warmed up: play nothing
  const tg = eng.targets(), len = Math.max(...notes.map((n) => n.b + n.d)) * beat;
  tg.length = 0;
  const t0 = now() + 0.4, sing0 = t0 + len + gap;
  notes.forEach((n, k) => {
    const a = t0 + n.b * beat, d = n.d * beat * 0.92;
    tone(n.m, a, d);
    tg.push({ t0: a, t1: a + d, midi: n.m, w: n.w, listen: true, k });
  });
  const sing = notes.map((n, k) => ({ t0: sing0 + n.b * beat, t1: sing0 + (n.b + n.d * 0.92) * beat, midi: n.m, w: n.w, k, hit: 0, n: 0, dev: 0, dn: 0 }));
  tg.push(...sing);
  await sleep(sing0 + len + READ_LAG - now());
  return sing.map((s) => ({ score: s.n ? s.hit / s.n : 0, cents: s.dn ? (s.dev / s.dn) * 100 : null, bias: s.res?.bias ?? null, late: s.res?.late ?? null }));
}
