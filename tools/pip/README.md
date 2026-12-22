# Pip render and record scripts

Stills and videos of Pip, the robin mascot, straight from the live 3D bird in [mascot.js](../../mascot.js). Change the model or an animation, rerun the scripts and look.

- [How the 3D bird is built](#how-the-3d-bird-is-built): the files and what each owns
- [Changing the model](#changing-the-model): the joint contract every animation relies on
- [Changing an animation](#changing-an-animation): clips as keyframe data
- [Requirements](#requirements): uv and ffmpeg
- [Stills](#stills): [`render.py`](render.py), including screenshots of the real app
- [Videos](#videos): [`record.py`](record.py)
- [Speed and before/after](#speed-and-beforeafter): [`bench.py`](bench.py) and [`before_after.py`](before_after.py)
- [App icons](#app-icons): [`icons.py`](icons.py), with and without the Santa hat
- [Output](#output): git-ignored

## How the 3D bird is built

`<sing-bird>` raymarches a signed distance field in a fragment shader (plain WebGL 1, no libraries). The files split model from animation:

| File | Owns |
| --- | --- |
| [pip3d-model.js](../../pip3d-model.js) | shapes, colours and the skeleton: joints with pivots, the GLSL distance functions, anchors for effects |
| [pip3d-anim.js](../../pip3d-anim.js) | every mood and action as keyframe tracks on joint channels |
| [pip3d-rig.js](../../pip3d-rig.js) | samples clips into a pose and turns it into joint matrices |
| [pip3d-render.js](../../pip3d-render.js) | one shared WebGL context and shader for all birds on a page, camera and projection |
| [mascot.js](../../mascot.js) | the element: mood blending, actions, blinking, the voice-driven beak, effects and the speech bubble |
| [mascot2d.js](../../mascot2d.js) and [pip-model.js](../../pip-model.js) | the flat SVG bird, used when WebGL is missing or the URL has `?pip2d` |

Each bird draws into its own small canvas; birds off screen or on a hidden page are not drawn, and with reduced motion each mood is one still frame. A slow GPU steps down by itself, first dropping ambient occlusion, then rendering at 1.5× instead of 2×; `?pipHQ` in the page URL pins full quality, which the scripts use.

## Changing the model

The contract is at the top of [pip3d-model.js](../../pip3d-model.js). A model keeps every animation if it has the same joints (`root`, `body`, `head`, `beakLo`, `hat`, `wingL`, `wingR`, `tail`, `legL`, `legR`), reads the eye scalars (`uLid`, `uTilt`, `uJoy`) and the wing lift (`uWing`), defines `map` and `mapMat` in GLSL, and names the anchors `beakTip`, `beakBase`, `headTop`, `hatTop`, `eyeL`, `eyeR`. Each part is modelled in rest space and read through its joint with `JP(J_<JOINT>)`, so moving a pivot or a shape needs no change to the clips.

## Changing an animation

Moods loop and actions play once; both live in [pip3d-anim.js](../../pip3d-anim.js) as data:

```js
nod: {
  dur: 0.9, mood: 0.5,               // seconds; how much of the mood keeps playing underneath
  tracks: {
    'head.rx': [[0, 0], [0.2, 26], [0.42, -6], [0.64, 24], [0.9, 0]],  // [time, degrees, ease?]
  },
},
```

Channels are deltas from the rest pose: `rx ry rz` in degrees, `tx ty tz` in model units, `sx sy sz` as scale - 1, plus `beak`, `eyes.lid|tilt|joy` and `screen.x|y|fade`. `wings.*` and `legs.*` move both sides, mirrored. An action must end at 0 on every track.

## Requirements

- [uv](https://docs.astral.sh/uv/), which fetches Playwright for the run. The version is pinned to 1.66.1 so an already downloaded WebKit build is reused; on a fresh machine run `uv run --with playwright==1.66.1 playwright install webkit` once. Headless WebKit renders the WebGL bird on the Mac's GPU.
- `ffmpeg` on the `PATH` or at `/opt/homebrew/bin/ffmpeg`, for the videos.

Each script starts its own `python3 -m http.server` on a free port and stops it when done.

## Stills

```sh
uv run --with playwright==1.66.1 python tools/pip/render.py
```

Writes to **tools/pip/out/stills/** unless `--out DIR` says otherwise:

- **moods.png** and **moods-festive.png**: every mood at 52, 92, 150 and 300 px
- **views.png**: every mood from the front, three-quarter and side
- **compare.png**: Pip from the three views next to a reference photo, taken from **tools/pip/reference.png** or `--ref PHOTO`
- `single/pip-<mood>-<size>-<view>[-festive].png`: one file per bird
- `../app/*.png`: the real app (`/app.html`): the start screen, Today with `#homePip`, the Path with Pip by the current lesson, and the 52 px bird in an activity header. Page errors and console errors are printed as `APP ERROR`.

`--only grids|singles|compare|app` renders one kind, and `--root DIR` renders another checkout of the app, such as an older commit unpacked with `git archive`. Stills use reduced motion, so each mood shows its still pose.

## Videos

```sh
uv run --with playwright==1.66.1 python tools/pip/record.py
```

Writes H.264 (yuv420p) MP4s at 2× scale on the app's dark background to **tools/pip/out/videos/**:

- `pip3d-showreel.mp4`: fly-in, a 360° turntable, every mood and action with captions, from the three-quarter, front and side views, and the festive hat
- `pip3d-turntable.mp4`: a slow 360° turn
- `pip3d-<name>.mp4`: every action (hop, flap, wave, cheer, spin, nod, shake, dance, fly-in) and mood (idle, sing, happy, sad, think, wave-mood) in three-quarter view
- `pip3d-front-<name>.mp4`: the same from the front
- `pip3d-side-<name>.mp4`: hop, nod, spin, sing and fly-in from the side

Name clips to record only those, for example `record.py front-nod festive-side-hop turntable`. `--jobs N` sets how many record at once (default 3).

The clips play [mascot-demo.html](../../mascot-demo.html) with `?reel`, `?reel=<name>`, `&view=<view>`, `&size=600` and `&festive`; open those URLs in a browser to watch live. The demo page itself has view buttons, a yaw slider and drag-to-rotate.

## Speed and before/after

```sh
uv run --with playwright==1.66.1 python tools/pip/bench.py
```

Prints the milliseconds per frame of one 150 px bird (`--size PX`) in several moods, at full quality and at the stepped-down quality a slow GPU gets. `--root DIR` times another checkout, such as an older commit unpacked with `git archive`; keep a frame under about 5 ms at 150 px.

```sh
uv run --with playwright==1.66.1 python tools/pip/render.py --out tools/pip/out/stills/before --root OLD_CHECKOUT
uv run --with playwright==1.66.1 python tools/pip/render.py
uv run --with playwright==1.66.1 python tools/pip/before_after.py
```

Writes **compare-before-after.png** to **tools/pip/out/stills/**: the 300 px idle bird from the front, three-quarter and side, before above after. `--mood` picks another mood.

## App icons

```sh
uv run --with playwright==1.66.1 --with pillow python tools/pip/icons.py
```

Renders Pip singing, head and shoulders, into the repo root: `icon-512.png`, `icon-192.png` and `icon-180.png` in the Santa hat, and `icon-<size>-plain.png` without it. `--out DIR` writes elsewhere.

The [manifest](../../manifest.webmanifest) names the plain icons all year, because Android keeps the icon it was installed with. The `<link rel="icon">` and `<link rel="apple-touch-icon">` tags in [app.html](../../app.html), [index.html](../../index.html) and [sk/index.html](../../sk/index.html) also point at the plain icons, and a small inline script swaps in their `data-festive` hat icons from 1 December to 6 January, the season [app.js](../../app.js) gives the mascot its hat. iOS copies the touch icon when the app is added to the home screen, so an install made in the season keeps the hat.

## Output

**tools/pip/out/** is git-ignored.
