// Run: node test.mjs
import assert from 'node:assert/strict';
import { detectPitch, midiName } from './pitch.js';

// A voice-like tone: the fundamental plus harmonics, or with the fundamental almost missing.
const tone = (f, sr, harmonics) =>
  Float32Array.from({ length: 4096 }, (_, i) =>
    0.3 * harmonics.reduce((s, a, k) => s + a * Math.sin((2 * Math.PI * f * (k + 1) * i) / sr), 0));

for (const sr of [44100, 48000])
  for (const f of [65.41, 82.41, 110, 196, 261.6, 440, 880, 1046.5])
    for (const h of [[1], [1, 0.6, 0.4, 0.3, 0.2], [0.2, 1, 0.7, 0.5]]) {
      const p = detectPitch(tone(f, sr, h), sr);
      assert.ok(p, `no pitch for ${f} Hz at ${sr} with ${h}`);
      const cents = 1200 * Math.log2(p.freq / f);
      assert.ok(Math.abs(cents) < 5, `${f} Hz read as ${p.freq.toFixed(2)} (${cents.toFixed(1)}¢)`);
    }

assert.equal(detectPitch(new Float32Array(4096), 48000), null, 'silence');
assert.equal(detectPitch(Float32Array.from({ length: 4096 }, () => Math.random() - 0.5), 48000), null, 'noise');
assert.equal(midiName(40), 'E2');
assert.equal(midiName(69), 'A4');
console.log('ok');
