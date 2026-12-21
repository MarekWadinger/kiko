# Sing

A voice trainer that runs in Safari on iPhone and Mac, offline, with no App Store and no developer account. Everything stays on the device.

## Install

- **iPhone:** open the app's GitHub Pages URL in Safari, tap Share, then **Add to Home Screen**.
- **Mac:** open it in Safari, then **File → Add to Dock**.

Allow the microphone when asked. Headphones help, and on iPhone turn off silent mode to hear the notes.

## What's in it

| Tab | What you do |
| --- | --- |
| Today | Pip the robin greets you; three daily quests with a reward chest; a guided 10–15 minute session (posture, breath hiss, sirens, humming, your next lesson, an ear quiz, cool-down); difficulty from Easy to Pro |
| Path | 28 lessons in 7 units on a winding path, 1–3 stars each, every unit ending in a carol checkpoint |
| Songs | Sing-alongs of 46 public-domain songs (20 Christmas and holiday carols, 14 Slovak folk, children's and Christmas songs, 12 classics including the old tunes behind Elvis hits), moved into your range with the words on the scrolling bars; picks for your voice and an Easy/Medium/Hard label on each |
| Voice | Your voice type, your range on a piano next to the typical man and woman, the famous singers closest to your range, songs that fit it and the seven voice types |
| Practice | A live tuner with a piano keyboard; a steady-tone exercise that measures wobble, drift and vibrato; relative steps sung from your own note with no reference; breath, sirens and hum; a mic check with speaker calibration; a weak-note drill, warm-ups and the range check |
| Progress | Tier (Bronze to Diamond), level, XP, streaks, trends in accuracy, pitch error, breath and range, a map of your notes, and badges |

XP fills a daily goal and levels you up; harder difficulties pay more XP. A streak counts the days you reach the goal.

The carols marked as converted in [course.js](course.js) come from the LilyPond melody scores in their Wikipedia articles.

## Develop

```sh
python3 -m http.server 8765   # then open http://localhost:8765
node test.mjs                  # pitch detector, course and game tests
```

The microphone needs HTTPS or localhost.
