# Instrument samples

The sing-along band ([band.js](../band.js)) plays these recordings, repitched to the song's key.

## Piano, strings, bass and celesta

- **Source:** FluidR3_GM soundfont by Frank Wen, as rendered to per-note MP3s by Benjamin Gleitzman in [midi-js-soundfonts](https://github.com/gleitz/midi-js-soundfonts) (`FluidR3_GM/<instrument>-mp3/<note>.mp3`).
- **Licence:** [Creative Commons Attribution 3.0](https://creativecommons.org/licenses/by/3.0/), as stated in that repository's README.
- **Instruments:** `acoustic_grand_piano` → [piano/](piano), `string_ensemble_1` → [strings/](strings), `acoustic_bass` → [bass/](bass), `celesta` → [celesta/](celesta).
- **Changes:** only every third half step is kept, renamed from note names to MIDI numbers (`C4.mp3` → `60.mp3`). The audio is unchanged.

## Drums and sleigh bells

- **Source:** [Versilian Community Sample Library (VCSL)](https://github.com/sgossner/VCSL) by Versilian Studios.
- **Licence:** [CC0 1.0 Universal](https://creativecommons.org/publicdomain/zero/1.0/) (public domain dedication).
- **Files in [drums/](drums):**

| File | VCSL original |
| --- | --- |
| `kick.mp3` | `Membranophones/Struck Membranophones/Bass Drum 1/BDrumNew_hit_v2_rr1_Sum.wav` |
| `snare.mp3` | `Membranophones/Struck Membranophones/Legacy Snares/OldSnare/snare_p1.wav` |
| `rim.mp3` | `Membranophones/Struck Membranophones/Legacy Snares/OldSnare/snare_rim.wav` |
| `shaker.mp3` | `Idiophones/Struck Idiophones/Shaker, Small/Mid_ShakerDouble_Down_rr1.wav` |
| `bells.mp3` | `Idiophones/Struck Idiophones/Sleigh Bells/Sleighbells_Hit_rr1_Mid.wav` |

- **Changes:** mixed to mono, peak-normalised to −1 dB, shortened with a fade-out and encoded to MP3.
