# Sing

A voice trainer that runs in Safari on iPhone and Mac, offline, with no App Store and no developer account. Everything stays on the device.

## Install

- **iPhone:** open the app's GitHub Pages URL in Safari, tap Share, then **Add to Home Screen**.
- **Mac:** open it in Safari, then **File → Add to Dock**.

Allow the microphone when asked. Headphones help, and on iPhone turn off silent mode to hear the notes.

## What's in it

| Tab | What you do |
| --- | --- |
| Today | A guided 10–15 minute session: posture, a measured breath hiss, sirens, humming, your next lesson, an ear quiz and a cool-down |
| Voice | Your voice type, your range on a piano next to the typical man and woman, the famous singers closest to your range, songs that fit it (with the key to sing them in) and the seven voice types |
| Course | 28 lessons in 7 units (first notes, steps, leaps, control, memory, ear, mastery); 1–3 stars each, and stars unlock the next |
| Practice | Sing-alongs of twelve public-domain songs, eight of them Christmas carols, moved into your range, with the words on the scrolling bars and every note scored; a live tuner with a piano keyboard, a mic check that calibrates the phone's microphone against its own speaker, a drill of the notes you miss most, free warm-ups and the range check |
| Progress | Level, XP, streaks, trends in accuracy, pitch error, breath and range, a map of your notes, and badges |

XP fills a daily goal and levels you up; a streak counts the days you reach the goal.

## Develop

```sh
python3 -m http.server 8765   # then open http://localhost:8765
node test.mjs                  # pitch detector, course and game tests
```

The microphone needs HTTPS or localhost.
