"""Record MP4s of the 3D Pip from mascot-demo.html?reel: a captioned showreel, a turntable, and a clip per mood and action from each view.

Run from the repo root:
    uv run --with playwright==1.66.1 python tools/pip/record.py [NAME ...] [--out DIR] [--jobs N]

NAME is reel, turntable, an action (hop, flap, wave, cheer, spin, nod, shake, dance, fly-in) or a mood
(idle, sing, happy, sad, think, wave-mood), optionally prefixed by a view (front-, side-) and/or
festive-, as in front-nod or festive-side-hop. Without a view prefix a clip is three-quarter.
No NAME records the default set: reel, turntable, every mood and action in three-quarter and
from the front, and a few from the side.
"""

import argparse
import asyncio
import shutil
import subprocess
import tempfile
from pathlib import Path

from playwright.async_api import Playwright, async_playwright
from serve import OUT, serve

FFMPEG = shutil.which("ffmpeg") or "/opt/homebrew/bin/ffmpeg"
ACTIONS = ["hop", "flap", "wave", "cheer", "spin", "nod", "shake", "dance", "fly-in"]
# "wave" is both an action and a mood, so the mood clip is called wave-mood.
MOODS = ["idle", "sing", "happy", "sad", "think", "wave-mood"]
SIDE_CLIPS = ["hop", "nod", "spin", "sing", "fly-in"]
VIEWS = ["front", "side"]
SIDE = 1120  # px of the recorded square; the bird is drawn at 600 px and the caption zoomed 2x, so it reads as a 2x render


def parse(name: str) -> tuple[str, str, bool]:
    """'festive-front-nod' -> ('nod', 'front', True)."""
    festive = name.startswith("festive-")
    what = name.removeprefix("festive-")
    view = "three-quarter"
    for v in VIEWS:
        if what.startswith(f"{v}-"):
            view, what = v, what.removeprefix(f"{v}-")
    return what, view, festive


async def record(p: Playwright, base: str, name: str, out: Path, gate: asyncio.Semaphore) -> None:
    async with gate:
        what, view, festive = parse(name)
        query = "reel" if what == "reel" else f"reel={what}&view={view}"
        url = f"{base}/mascot-demo.html?{query}&size=600&pipHQ{'&festive' if festive else ''}"
        with tempfile.TemporaryDirectory() as raw:
            browser = await p.webkit.launch()
            # WebKit records CSS pixels, so a big viewport with a big bird stands in for a 2x screen.
            ctx = await browser.new_context(viewport={"width": SIDE, "height": SIDE}, record_video_dir=raw,
                                            record_video_size={"width": SIDE, "height": SIDE})
            await ctx.add_init_script("document.addEventListener('DOMContentLoaded', () => document.head.insertAdjacentHTML("
                                      "'beforeend', '<style>body.reel .stage{padding-top:240px;gap:20px}.stage .caption{zoom:2}</style>'))")
            page = await ctx.new_page()
            page.on("pageerror", lambda e: print(name, "PAGE ERROR", e))
            await page.goto(url)
            await page.wait_for_function("document.title === 'done'", timeout=180_000)
            await page.wait_for_timeout(300)
            video = page.video
            await ctx.close()
            # save_as waits until WebKit has finished writing the file.
            src = Path(raw) / "clip.webm"
            await video.save_as(src)
            await browser.close()
            dst = out / f"pip3d-{'showreel' if name == 'reel' else name}.mp4"
            # -ss drops the blank frames before the page paints.
            subprocess.run([FFMPEG, "-loglevel", "error", "-y", "-ss", "0.5", "-i", str(src), "-c:v", "libx264",
                            "-pix_fmt", "yuv420p", "-crf", "18", "-preset", "slow", "-movflags", "+faststart", str(dst)],
                           check=True)
        print(dst)


async def main() -> None:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("names", nargs="*", help="clips to record (default: the set described above)")
    ap.add_argument("--out", type=Path, default=OUT / "videos", help="output directory (default tools/pip/out/videos)")
    ap.add_argument("--jobs", type=int, default=3, help="clips recorded at once; more can make the timing stutter")
    args = ap.parse_args()
    names = args.names or [
        "reel", "turntable", *ACTIONS, *MOODS,
        *(f"front-{n}" for n in [*MOODS, *ACTIONS]),
        *(f"side-{n}" for n in SIDE_CLIPS),
    ]
    args.out.mkdir(parents=True, exist_ok=True)
    gate = asyncio.Semaphore(args.jobs)
    with serve() as base:
        async with async_playwright() as p:
            results = await asyncio.gather(*(record(p, base, n, args.out, gate) for n in names), return_exceptions=True)
    failed = [(n, r) for n, r in zip(names, results, strict=True) if isinstance(r, BaseException)]
    for n, r in failed:
        print(f"FAILED {n}: {r!r}")
    if failed:
        raise SystemExit(1)


if __name__ == "__main__":
    asyncio.run(main())
