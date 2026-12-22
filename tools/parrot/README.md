# Kiko render and record scripts

Stills and videos of Kiko, the lovebird mascot, straight from the live 3D bird in [mascot.js](../../bird/mascot.js). Change the model or an animation, rerun the scripts and look.

- [How the 3D bird is built](#how-the-3d-bird-is-built): the files and what each owns
- [Moods and actions](#moods-and-actions): what the app can ask for
- [Changing the model](#changing-the-model): the joint contract every animation relies on
- [Changing an animation](#changing-an-animation): clips as keyframe data
- [Requirements](#requirements): uv and ffmpeg
- [Stills](#stills): [`render.py`](render.py)
- [Videos](#videos): [`record.py`](record.py)
- [Speed and before/after](#speed-and-beforeafter): [`bench.py`](bench.py) and [`before_after.py`](before_after.py)
- [App icons](#app-icons): [`icons.py`](icons.py)
- [Committed pictures](#committed-pictures): [`visuals.py`](visuals.py), [`landing.py`](landing.py) and the pre-commit hook
- [Output](#output): git-ignored

## How the 3D bird is built

Kiko is a Fischer's lovebird (*Agapornis fischeri*) modelled on a real pet: green wings and back, lime belly, flanks and rump, yellow breast, an orange throat, one yellow over the crown, nape and neck to the shoulders, one round olive-brown mask over the face taking in both eyes and the beak base, a short red hooked beak with a thin line of bare white skin at its base, white eye-rings, the last flight feather grey-green with a pale edge, a short flat seafoam-teal tail and zygodactyl grey feet. Its flat toy style matches Pip, the robin in the sibling singing app, and it keeps the same joints, so either model plays the other's animations.

`<kiko-bird>` raymarches a signed distance field in a fragment shader (plain WebGL 1, no libraries). The files split model from animation:

| File | Owns |
| --- | --- |
| [pip3d-model.js](../../bird/pip3d-model.js) | shapes, colours and the skeleton: joints with pivots, the GLSL distance functions, anchors for effects |
| [pip3d-anim.js](../../bird/pip3d-anim.js) | every mood and action as keyframe tracks on joint channels |
| [pip3d-rig.js](../../bird/pip3d-rig.js) | samples clips into a pose and turns it into joint matrices |
| [pip3d-render.js](../../bird/pip3d-render.js) | one shared WebGL context and shader for all birds on a page, camera and projection |
| [mascot.js](../../bird/mascot.js) | the element: mood blending, actions, blinking, the voice-driven beak, effects and the speech bubble |
| [mascot2d.js](../../bird/mascot2d.js) and [pip-model.js](../../bird/pip-model.js) | the flat SVG bird, used when WebGL is missing or the URL has `?pip2d` |

Every colour region has a hard edge, and head and body share one colour design so no seam shows at the neck. The file names stay as in Sing so the two apps can share the model. Each bird draws into its own small canvas; birds off screen or on a hidden page are not drawn, and with reduced motion each mood is one still frame. A slow GPU steps down by itself, first dropping ambient occlusion, then rendering at 1.5× instead of 2×; `?pipHQ` in the page URL pins full quality, which the scripts use.

## Moods and actions

Moods loop (`mood` attribute):

| Mood | What Kiko does |
| --- | --- |
| `idle` | breathes and blinks; now and then a habit (below) |
| `talk` | quick small beak syllables with pauses between words, or the voice level in `bird.level` |
| `sing` | slow wide beak notes, or the voice level |
| `happy` | bounces and bobs his head up and down, eyes shut in simple "^" arcs |
| `sad` | slumps, head and tail down |
| `think` | the curious head tilt with a "?" |
| `wave` | waves the near wing |
| `cozy` | fluffed up and sleepy |
| `sleep` | fluffed, leaning back on one foot with the head turned back and tucked, eyes shut; a dream chirp every 8-20 s |
| `angry` | ruffled, wings flared in short flapping bursts, lunges with the beak gaping wide and snapping shut, narrowed eyes |

Actions play once (`await bird.play(name)`): `hop`, `flap`, `wave`, `cheer`, `spin`, `nod`, `shake`, `dance`, `fly-in` (also `flyin`), and Kiko's own habits:

| Action | What Kiko does |
| --- | --- |
| `tilt` | snaps into the curious head tilt, sometimes switching sides; for a question or while waiting for input |
| `look` | "let me look": leans forward and down, head stretched out and tilted |
| `stretch` | neck up tall, the near wing stretched out |
| `preen` | head over the shoulder, nibbling the back |
| `headrub` | bows down and rubs the side of his head on the ground line, then a feather shake |
| `bob` | the happy head-bob |
| `poof` | cold: puffs up into a round ball with a ragged outline and wide-open eyes, shivers, shakes it off |
| `eat` | bows over a little pile of seeds (sunflower, linseed and pumpkin) and pecks into it in two quick runs; each peck throws husks and bits out to all sides, which fall and settle |
| `bath` | hops into a water dish, dips, splashes, comes out wet and dark, shakes off fluffy |

Flying (`flap`, `fly-in`) beats the wings about 10 times a second with whoosh marks by the near wing. `tilt` and `look` sometimes switch sides (the clip's `alt`, picked at random). Idle habits: `tilt`, `look`, `preen`, `stretch`, `headrub`, `poof`, `eat` and `bath` every 9-22 s; the `calm` attribute or reduced motion turns them off. Asleep, the bird fires a bubbling `chirp` event with each dream chirp, for the app to play a sound; it plays none itself.

## Changing the model

The contract is at the top of [pip3d-model.js](../../bird/pip3d-model.js). A model keeps every animation if it has the same joints (`root`, `body`, `head`, `beakLo`, `hat`, `wingL`, `wingR`, `tail`, `legL`, `legR`), reads the eye scalars (`uLid`, `uTilt`, `uJoy`), the wing lift (`uWing`) and the feather state (`uFluff`: above 0 puffed, below 0 wet), defines `map` and `mapMat` in GLSL, and names the anchors `beakTip`, `beakBase`, `headTop`, `hatTop`, `eyeL`, `eyeR`, `centre`, `wingL`, `wingR`. Each part is modelled in rest space and read through its joint with `JP(J_<JOINT>)`, so moving a pivot or a shape needs no change to the clips.

## Changing an animation

Moods loop and actions play once; both live in [pip3d-anim.js](../../bird/pip3d-anim.js) as data:

```js
nod: {
  dur: 0.9, mood: 0.5,               // seconds; how much of the mood keeps playing underneath
  tracks: {
    'head.rx': [[0, 0], [0.2, 26], [0.42, -6], [0.64, 24], [0.9, 0]],  // [time, degrees, ease?]
  },
},
```

Channels are deltas from the rest pose: `rx ry rz` in degrees, `tx ty tz` in model units, `sx sy sz` as scale - 1, plus `beak`, `eyes.lid|tilt|joy`, `fluff` and `screen.x|y|fade`. `wings.*` and `legs.*` move both sides, mirrored. An action must end at 0 on every track. An action can also bring props that [mascot.js](../../bird/mascot.js) draws from its clock: `seed` (pick-up and eaten times), `bowl` (fade times) and `bits` (thrown husks or drops: launch time and velocity).

## Requirements

- [uv](https://docs.astral.sh/uv/), which fetches Playwright for the run. The version is pinned to 1.66.1 so an already downloaded WebKit build is reused; on a fresh machine run `uv run --with playwright==1.66.1 playwright install webkit` once. Headless WebKit renders the WebGL bird on the Mac's GPU.
- `ffmpeg` on the `PATH` or at `/opt/homebrew/bin/ffmpeg`, for the videos.

Each script starts its own `python3 -m http.server` on a free port and stops it when done. Set `KIKO_BASE=http://127.0.0.1:PORT` to reuse a server already serving this repo instead.

## Stills

```sh
uv run --with playwright==1.66.1 python tools/parrot/render.py
```

Writes to **tools/parrot/out/stills/** unless `--out DIR` says otherwise:

- **moods.png** and **moods-festive.png**: every mood at 52, 120 and 300 px
- **views.png**: every mood from the front, three-quarter and side
- **compare.png**: Kiko from the three views next to a reference photo given with `--ref PHOTO`
- `single/kiko-<mood>-<size>-<view>[-festive].png`: every mood and size from the front and three-quarter, and the Santa hat at 120 px

`--only grids|singles|compare` renders one kind, and `--root DIR` renders another checkout. `--only app` screenshots the real app, and only works while its page has the element ids the script expects. Stills use reduced motion, so each mood shows its still pose.

## Videos

```sh
uv run --with playwright==1.66.1 python tools/parrot/record.py
```

Writes H.264 (yuv420p) MP4s at 2× on the app's dark background to **tools/parrot/out/videos/**: `kiko-turntable.mp4`, one `kiko-<name>.mp4` per mood and action, and `kiko-reel.mp4` with all of them. Name clips to record only those, for example `record.py talk hop`; `--view front` changes the camera.

The script fakes the page clock and screenshots one frame at a time, because Playwright's video recorder can write empty files. Every run gives the same frames however busy the machine is.

## Speed and before/after

```sh
uv run --with playwright==1.66.1 python tools/parrot/bench.py
```

Prints the milliseconds per frame of one 150 px bird (`--size PX`) in several moods, at full quality and at the stepped-down quality a slow GPU gets. `--root DIR` times another checkout; keep a frame under about 5 ms at 150 px.

```sh
uv run --with playwright==1.66.1 python tools/parrot/render.py --out tools/parrot/out/stills/before --root OLD_CHECKOUT
uv run --with playwright==1.66.1 python tools/parrot/render.py
uv run --with playwright==1.66.1 python tools/parrot/before_after.py
```

Writes **compare-before-after.png** to **tools/parrot/out/stills/**: the 300 px idle bird from the front and three-quarter, before above after. `--mood` picks another mood.

## App icons

```sh
uv run --with playwright==1.66.1 --with pillow python tools/parrot/icons.py --app sing
uv run --with playwright==1.66.1 --with pillow python tools/parrot/icons.py --app talk
```

Draws Kiko head and shoulders on dark indigo, at 512, 192 and 180 px. Sing gets Kiko singing in [sing/](../../sing/), as `icon-*.png` with the Santa hat for the festive season and `icon-*-plain.png` without it. Talk gets Kiko talking in [talk/](../../talk/), as `icon-*.png`.

## Committed pictures

Both apps' icons and Sing's landing screenshots in [sing/landing/img/](../../sing/landing/img/) show Kiko, so they go stale whenever the bird changes. One command redraws them all:

```sh
uv run --with playwright==1.66.1 --with pillow python tools/parrot/visuals.py
```

It runs [`icons.py`](icons.py) for both apps and [`landing.py`](landing.py), which plays Sing in a phone-sized WebKit with a fake microphone and every sound muted. Then it writes the fingerprint of `bird/*.js` to [visuals.lock](visuals.lock). Stage the pictures and the lock with the change to `bird/`.

The pre-commit hook in [.githooks/pre-commit](../../.githooks/pre-commit) runs `python3 tools/parrot/visuals.py --check` on any commit that touches `bird/*.js`. It fails when the staged lock does not match the staged bird files. Turn it on once per clone:

```sh
git config core.hooksPath .githooks
```

## Output

**tools/parrot/out/** is git-ignored. Reference photos of the real Kiko live in **tools/reference/**, which is git-ignored too: they are private.
