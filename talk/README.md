# Kiko Talk

A diction trainer in the browser, in English and Slovak (Slovak UI: Kiko Hovor). Kiko the lovebird says a sentence, you say it back, and the app scores how clearly, how fast and how lively you spoke. It runs offline in Safari on iPhone and Mac, or any modern browser, with no account and no App Store. It is the sibling of [Kiko Sing](https://marekwadinger.github.io/kiko/sing/).

## What's in it

| Tab | What you do |
| --- | --- |
| Today | A daily session of about 8 minutes: a warm-up, two drills, a tongue twister and a reading; three daily quests with a reward chest; difficulty from Easy to Hard |
| Course | 33 lessons in 8 units on a winding path, 1–3 stars each; one star opens the next |
| Exercises | Tongue twisters at 3 to 6 syllables a second, minimal pairs, reading passages and a microphone check |
| Progress | Tier, level, XP, streak, charts of score, word accuracy and tempo, badges, settings, sync and backup |

The language picked on the welcome screen or in Progress sets both the UI and the course. Each course keeps its own stars; XP, level and streak are shared.

## The courses

Both courses in [course.js](course.js) share one structure (unit sizes and lesson kinds), with lesson ids prefixed by the course (`sk:3.2`, `en:3.2`).

| Unit | Slovak | English |
| --- | --- | --- |
| 1 | Rozcvička: lips, tongue, jaw and breath | Warm-up |
| 2 | Samohlásky, short and long (vila – víla) | Vowels (ship – sheep, full – fool, cat – cut) |
| 3 | Výbušné p b t d k g, firm word endings | Plosives and final consonants |
| 4 | Sykavky s z c dz š ž č dž (koza – koža) | The th sounds |
| 5 | Mäkké ď ť ň ľ, soft de te ne le | V and W, R and L |
| 6 | Slabikotvorné r, ŕ, l, ĺ (vlk, vŕba) | S, sh, z and clusters (strengths, sixths) |
| 7 | Jazykolamy at 3, 4 and 5 syllables a second | Tongue twisters at 3, 4 and 5 syllables a second |
| 8 | Prednes: tempo, pauses, projection, intonation | Delivery: the same |

Tongue twisters marked `trad` are traditional; every other sentence was written for the app.

## Scoring

Each take is recorded on the device and measured by pure functions in [speech.js](speech.js) (`measure`, then `scoreTake`):

- **Words:** the browser's speech recognition (`sk-SK` or `en-US`) gives a transcript, aligned word by word with the target (`compare`). An exact word counts 1, the same word without its diacritics 0.5, and each target word keeps the word heard in its place. Safari's recognition may send audio to Apple and Chrome's to Google, so a one-time notice explains this and a switch turns it off.
- **Tempo:** the text's syllables (times the repetitions) over the talking time without pauses, counted once at least half the words were right. Twisters ask for at least the target and, from 1.4 times the target, take points off for rushing. Readings ask to stay near the target. Peaks of the level envelope are kept only as a hint, because plosives and syllabic r and l fool them ("Strč prst skrz krk" gave 8 peaks for 4 syllables). Without a transcript, a take must at least fit the text in length.
- **Endings:** the last 20% of the speech against the rest; more than 6 dB quieter has faded.
- **Loudness:** against the speaker's usual level when the app passes it (`ctx.refDb`), else in dBFS. An absolute level mostly reflects the mic and its automatic gain, so it counts only in lessons about loudness.
- **Intonation:** the pitch track's direction over the last voiced half second (`finalSlope`). A yes/no question should rise and a statement fall; exclamations and wh-questions are not checked. The pitch range in semitones (under 3 sounds flat) counts as well.
- **s and š:** each hissing stretch gets its spectral centroid (`fricatives`): about 6–9 kHz for s, z and c, 2.5–4.5 kHz for š, ž and č. In a pair ("sál – šál") the strongest stretches are matched to the two words and the score is the contrast, the s centroid over the š centroid (1.45 or more is clear). Sentences compare the s group with the š group. Slovak s – z pairs compare the voicing under the hiss instead. A text with only s-type sounds checks the centroid itself, at half weight.
- **Pauses:** one per comma or full stop, none over 1.6 s.

The lesson's focus parts weigh 0.4 each, words 0.35 and the rest 0.05–0.15, into a score from 0 to 100% and 1–3 stars (55%, 75%, 90%). Each part has a verdict in plain words ("Ending: faded (−8 dB)", "The question didn't rise at the end"). The tip names a missed or misheard word first, with the minimal pair's tip, then the weakest focus part, then the weakest other part. Tongue twisters count speed only once the words are right.

Checked against macOS's Slovak voice Laura: "sál – šál" and "koza – koža" score their contrast in full, while "sál – sál" and "šál – šál" score none. Limits: the centroids suffer when the phone's voice processing cuts high frequencies, English yes/no questions do not always rise, and word checks depend on the browser's recogniser. The score is a coach's estimate, not a speech assessment.

## Sync between devices

Progress lives only in the browser. **Progress → Send my progress** packs it into a link (`app.html#sync=…`) to open on the other device, where it merges; [game.js](game.js) (`mergeStats`) takes maxima and unions, so merging twice or both ways never double counts. A backup file can be merged or replace the progress. Storage keys start with `talk.` because Kiko Sing shares the origin.

## Adding a language

1. Add its code to `LANGS` in [i18n.js](i18n.js), a translation table like `SK` and its plural rule (Slovak uses `skForm`: 1, 2–4, 5+).
2. Add a course to `COURSES` in [course.js](course.js) with the same unit and lesson structure, plus its `TWISTERS`, `PAIRS` and `READINGS`, and the speech recognition locale.
3. Give `syllables` in [speech.js](speech.js) a rule for the language, and add a landing page folder like [sk/](sk/index.html).

`node test.mjs` checks that every course has the shared structure and that every UI string has a translation.

## Develop

```sh
python3 -m http.server 8841   # then open http://localhost:8841
node test.mjs                  # measures on synthetic signals, text, course, game, sync, translations
```

The microphone needs HTTPS or localhost.
