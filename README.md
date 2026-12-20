# Sing

A voice trainer that runs in Safari on iPhone and Mac, offline, with no App Store and no developer account. Everything stays on the device.

## Install

- **iPhone:** open the app's GitHub Pages URL in Safari, tap Share, then **Add to Home Screen**.
- **Mac:** open it in Safari, then **File → Add to Dock**.

Allow the microphone when asked. Headphones help, and on iPhone turn off silent mode to hear the notes.

## What's in it

| Tab | What you do |
| --- | --- |
| Tuner | Sing anything and see your pitch on a piano roll; tap keys to hear notes |
| Range | Find your lowest and highest comfortable notes and your voice type |
| Match | Hear a note, sing it back; notes you miss come back more often |
| Warm-ups | Call-and-response scales and arpeggios that climb through your range |
| Ear | Name intervals by ear, with a song that starts with each one |

## Develop

```sh
python3 -m http.server 8765   # then open http://localhost:8765
node test.mjs                  # pitch detector tests
```

The microphone needs HTTPS or localhost.
