"""Record MP4s of the 3D Kiko: a turntable, and a clip per mood and action, with captions.

Run from the repo root:
    uv run --with playwright==1.66.1 python tools/parrot/record.py [NAME ...] [--out DIR] [--view VIEW] [--fps N]

NAME is turntable, a mood (idle, talk, sing, happy, sad, think, wave-mood, cozy, sleep, angry) or an
action (hop, flap, wave, cheer, spin, nod, shake, dance, flyin, stretch, preen, tilt, look, headrub, bob). No NAME records all of them, and
kiko-reel.mp4 joins them.

Playwright's own video recorder can write empty files, so this script fakes the page clock instead:
it steps time one frame at a time, screenshots each frame and joins them with ffmpeg. Every run
draws the same frames, however busy the machine is.
"""

import argparse
import asyncio
import shutil
import subprocess
import tempfile
from pathlib import Path

from playwright.async_api import Page, async_playwright
from serve import OUT, serve

FFMPEG = shutil.which("ffmpeg") or "/opt/homebrew/bin/ffmpeg"
# Seconds recorded for each mood: one or two of its loops.
MOODS = {"idle": 8, "talk": 6.4, "sing": 3.2, "happy": 2, "sad": 4, "think": 4.8, "wave-mood": 2.5, "cozy": 5, "sleep": 20, "angry": 3.2}
ACTIONS = ["hop", "flap", "wave", "cheer", "spin", "nod", "shake", "dance", "flyin", "stretch", "preen", "tilt", "look", "headrub", "bob", "poof", "eat", "bath"]
SIDE = 640  # CSS px of the recorded square, screenshot at 2x
BG = "#141821"


def page_html(base: str) -> str:
    return (
        f"<!doctype html><meta charset=utf-8><script type=module src='{base}/bird/mascot.js'></script>"
        f"<style>body{{margin:0;background:{BG};color:#cfd3de;font:600 22px -apple-system,system-ui,sans-serif}}"
        f"#stage{{position:relative;width:{SIDE}px;height:{SIDE}px;overflow:hidden}}"
        f"kiko-bird{{position:absolute;left:{SIDE // 2 - 180}px;top:{SIDE // 2 - 150}px}}"
        f"#cap{{position:absolute;left:0;right:0;bottom:22px;text-align:center}}</style>"
        f"<div id=stage><kiko-bird calm size=360></kiko-bird><div id=cap></div></div>"
    )


async def clip(page: Page, frames: Path, n0: int, name: str, view: str, fps: int) -> int:
    """Play one clip and screenshot it frame by frame, numbering from n0; returns the next number."""
    mood, action = "idle", None
    if name == "turntable":
        secs = 8.0
    elif name in MOODS:
        mood, secs = name.removesuffix("-mood"), MOODS[name]
    else:
        action = name
        secs = await page.evaluate(f"(async () => (await import('./bird/pip3d-anim.js')).ACTIONS['{name}'].dur)()") + 0.6
    await page.evaluate(
        """([mood, view, turn, cap]) => {
          const b = document.querySelector('kiko-bird');
          b.setAttribute('mood', mood);
          b.setAttribute('view', view);
          if (turn) b.setAttribute('turn', '45'); else b.removeAttribute('turn');
          document.querySelector('#cap').textContent = cap;
        }""",
        [mood, "front" if name == "turntable" else view, name == "turntable", name],
    )
    await page.clock.run_for(500)  # let the new mood blend in
    if action:
        # Not awaited: the action's promise only resolves as the paused clock is stepped.
        await page.evaluate(f"void document.querySelector('kiko-bird').play('{action}')")
    n = n0
    for _ in range(round(secs * fps)):
        await page.clock.run_for(round(1000 / fps))
        await page.locator("#stage").screenshot(path=frames / f"f{n:05d}.png")
        n += 1
    return n


def encode(frames: Path, start: int, count: int, fps: int, out: Path) -> None:
    subprocess.run(
        [FFMPEG, "-loglevel", "error", "-y", "-framerate", str(fps), "-start_number", str(start), "-i", str(frames / "f%05d.png"),
         "-frames:v", str(count), "-c:v", "libx264", "-pix_fmt", "yuv420p", "-crf", "18", "-movflags", "+faststart", str(out)],
        check=True,
    )


async def main() -> None:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("names", nargs="*", help="clips to record (default: all)")
    ap.add_argument("--out", type=Path, default=OUT / "videos", help="output directory (default tools/parrot/out/videos)")
    ap.add_argument("--view", default="three-quarter", help="camera view for moods and actions (default three-quarter)")
    ap.add_argument("--fps", type=int, default=30)
    ap.add_argument("--reel", default="kiko-reel.mp4", help="file name of the joined reel")
    args = ap.parse_args()
    names = args.names or ["turntable", *MOODS, *ACTIONS]
    args.out.mkdir(parents=True, exist_ok=True)
    with serve() as base, tempfile.TemporaryDirectory() as tmp:
        frames = Path(tmp)
        async with async_playwright() as p:
            browser = await p.webkit.launch()
            page = await browser.new_page(device_scale_factor=2, viewport={"width": SIDE, "height": SIDE})
            page.on("pageerror", lambda e: print("PAGE ERROR", e))
            await page.clock.install(time=0)
            # ?pipHQ keeps a busy machine from stepping the bird down to its low-quality mode.
            await page.goto(base + "/?pipHQ")
            await page.set_content(page_html(base))
            await page.wait_for_function("customElements.get('kiko-bird') !== undefined")
            # From here time only moves when clip() steps it.
            await page.clock.pause_at(60_000)
            n = 0
            for name in names:
                start = n
                n = await clip(page, frames, n, name, args.view, args.fps)
                encode(frames, start, n - start, args.fps, args.out / f"kiko-{name}.mp4")
                print(args.out / f"kiko-{name}.mp4")
            await browser.close()
        if len(names) > 1:
            encode(frames, 0, n, args.fps, args.out / args.reel)
            print(args.out / args.reel)


if __name__ == "__main__":
    asyncio.run(main())
