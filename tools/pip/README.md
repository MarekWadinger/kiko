# Pip render and record scripts

Stills and videos of Pip, the robin mascot, straight from [mascot.js](../../mascot.js) and its drawing in [pip-model.js](../../pip-model.js). After changing the model or an animation, rerun them and look.

## Requirements

- [uv](https://docs.astral.sh/uv/), which fetches Playwright for the run. The version is pinned to 1.66.1 so an already downloaded WebKit build is reused; on a fresh machine run `uv run --with playwright==1.66.1 playwright install webkit` once.
- `ffmpeg` on the `PATH` or at `/opt/homebrew/bin/ffmpeg`, for the videos.

Each script starts its own `python3 -m http.server` on a free port and stops it when done.

## Stills

```sh
uv run --with playwright==1.66.1 python tools/pip/render.py
```

Writes to `tools/pip/out/stills/`:

- `moods.png` and `moods-festive.png`: every mood at 52, 92, 150 and 300 px
- `compare.png`: Pip next to a reference photo, taken from `tools/pip/reference.png` or `--ref PHOTO`
- `single/pip-<mood>-<size>[-festive].png`: one file per bird

`--only grids|singles|compare` renders one kind, `--out DIR` writes elsewhere, and `--root DIR` renders another checkout of the app, such as an older commit unpacked with `git archive`. Stills use reduced motion, so each mood shows its static pose.

## Videos

```sh
uv run --with playwright==1.66.1 python tools/pip/record.py
```

Writes H.264 (yuv420p) MP4s at 2× scale on the app's dark background to `tools/pip/out/videos/`:

- `pip-showreel.mp4`: every mood and action with captions
- `pip-<action>.mp4` for hop, flap, wave, cheer, spin, nod, shake, dance and fly-in
- `pip-<mood>.mp4` for idle, sing, happy, sad and think, plus `pip-wave-mood.mp4`

Name clips to record only those, for example `record.py hop festive-sad`. `--jobs N` sets how many record at once (default 3).

The clips play [mascot-demo.html](../../mascot-demo.html) with `?reel`, `?reel=<name>` and `&festive`; open those URLs in a browser to watch live.

## Output

`tools/pip/out/` is git-ignored.
