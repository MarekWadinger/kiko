# Kiko

Two free voice apps that run in Safari on iPhone and Mac, offline, with no account. Kiko the lovebird is the mascot of both.

- [Kiko Sing](sing/README.md): a singing trainer with a course, ear training and sing-along songs. Live at <https://marekwadinger.github.io/kiko/sing/>.
- [Kiko Talk](talk/README.md) (Slovak: Kiko Hovor): a diction trainer in Slovak and English. Live at <https://marekwadinger.github.io/kiko/talk/>.

| Path | What |
| --- | --- |
| [index.html](index.html), [sk/index.html](sk/index.html) | The shared landing page, in English and Slovak |
| [sing/](sing/), [talk/](talk/) | The two apps, each with its own landing page, `app.html`, service worker and tests |
| [bird/](bird/) | Kiko, the `<kiko-bird>` element both apps load; [bird/demo.html](bird/demo.html) shows every mood and action |
| [tools/parrot/](tools/parrot/README.md) | Scripts that render, record and benchmark Kiko and draw both apps' icons |
| [tools/browser/](tools/browser/README.md) | Muted browser checks of both apps with fake microphones: landing pages, offline start, Talk end to end, warm-up sound checks |

GitHub Pages serves this repo's `main` branch at <https://marekwadinger.github.io/kiko/>. Both apps share that origin, so Talk's storage keys start with `talk.` and each service worker deletes only its own caches.
