# Browser checks

Both apps in headless WebKit on a local server that [check.py](check.py) starts on a free port. Every page loads [mute.js](mute.js) first, through [mute.py](mute.py), because headless WebKit plays through the real speakers. Microphones and the speech recogniser are faked inside each check.

```sh
uv run --with playwright==1.66.1 python tools/browser/check.py                 # all of them
uv run --with playwright==1.66.1 python tools/browser/check.py warmup talk     # some
```

It exits 1 and lists the problems if a check finds one. Screenshots go to `tools/browser/out/` (git-ignored), or to `--out DIR`.

| Check | File | What it proves |
| --- | --- | --- |
| `pages` | [pages.py](pages.py) | The six landing pages load without errors and link to nothing missing, at 390 px and 1280 px |
| `offline` | [offline.py](offline.py) | Sing and Talk start offline from their service workers, with Kiko drawn |
| `talk` | [talk_e2e.py](talk_e2e.py) | Kiko Talk end to end: a warm-up, one lesson of each kind and today's session, in Slovak on a phone and English on a desktop |
| `warmup` | [warmup.py](warmup.py) | Each warm-up sound check (i–u, lip trill, bursts, hum) hears its fake sound and ends its step; skipping every sound step earns no star |
| `sing_cancel` | [sing_cancel.py](sing_cancel.py) | Kiko Sing closed mid-way stops cleanly: a song closed during the mic warm-up plays nothing afterwards, a double tap on Start opens one mic, and voice setup closed mid-way puts its settings back and leaves the next activity alone |
| `sing_scores` | [sing_scores.py](sing_scores.py) | Kiko Sing scores honestly: lesson 1.1 sung 45¢ sharp earns under 3 stars and no "perfect", 70¢ sharp no star; sirens and breath in silence pay no XP |
| `saves` | [saves.py](saves.py) | An old, partly corrupted save starts each app and is saved again as version 1, with a copy of the original kept; a newer app's save is shown with an update message and never written over |

The unit tests stay in each app: `cd talk && node test.mjs`, `cd sing && node test.mjs`.
