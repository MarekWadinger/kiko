"""Record MP4s of Pip from mascot-demo.html?reel: the captioned showreel plus one clip per action and per mood.

Run from the repo root:
    uv run --with playwright==1.66.1 python tools/pip/record.py [NAME ...] [--out DIR] [--jobs N]

NAME is reel, an action (hop, flap, wave, cheer, spin, nod, shake, dance, fly-in), a mood
(idle, sing, happy, sad, think, wave-mood) or festive-<any of those>; no NAME records them all.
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
SIDE = 1120  # px of the recorded square; the stage is zoomed 2x inside it


async def record(p: Playwright, base: str, name: str, out: Path, gate: asyncio.Semaphore) -> None:
    async with gate:
        festive = name.startswith("festive-")
        what = name.removeprefix("festive-")
        query = "reel" if what == "reel" else f"reel={what}"
        url = f"{base}/mascot-demo.html?{query}{'&festive' if festive else ''}"
        with tempfile.TemporaryDirectory() as raw:
            browser = await p.webkit.launch()
            # WebKit records CSS pixels, so the 2x render comes from zooming the stage in a big viewport.
            ctx = await browser.new_context(viewport={"width": SIDE, "height": SIDE}, record_video_dir=raw,
                                            record_video_size={"width": SIDE, "height": SIDE})
            await ctx.add_init_script("document.addEventListener('DOMContentLoaded', () => document.head.insertAdjacentHTML("
                                      "'beforeend', '<style>body.reel .stage{zoom:2}</style>'))")
            page = await ctx.new_page()
            page.on("pageerror", lambda e: print(name, "PAGE ERROR", e))
            await page.goto(url)
            await page.wait_for_function("document.title === 'done'", timeout=120_000)
            await page.wait_for_timeout(300)
            await ctx.close()
            await browser.close()
            src = next(Path(raw).glob("*.webm"))
            dst = out / ("pip-showreel.mp4" if what == "reel" and not festive else f"pip-{name}.mp4")
            # -ss drops the blank frames before the page paints.
            subprocess.run([FFMPEG, "-loglevel", "error", "-y", "-ss", "0.5", "-i", str(src), "-c:v", "libx264",
                            "-pix_fmt", "yuv420p", "-crf", "18", "-preset", "slow", "-movflags", "+faststart", str(dst)],
                           check=True)
        print(dst)


async def main() -> None:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("names", nargs="*", help="clips to record (default: all)")
    ap.add_argument("--out", type=Path, default=OUT / "videos", help="output directory (default tools/pip/out/videos)")
    ap.add_argument("--jobs", type=int, default=3, help="clips recorded at once; more can make the timing stutter")
    args = ap.parse_args()
    names = args.names or ["reel", *ACTIONS, *MOODS]
    args.out.mkdir(parents=True, exist_ok=True)
    gate = asyncio.Semaphore(args.jobs)
    with serve() as base:
        async with async_playwright() as p:
            await asyncio.gather(*(record(p, base, n, args.out, gate) for n in names))


if __name__ == "__main__":
    asyncio.run(main())
