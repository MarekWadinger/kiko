"""Time the 3D Kiko: milliseconds per frame for one bird, drawn back to back on the GPU.

Run from the repo root:
    uv run --with playwright==1.66.1 python tools/parrot/bench.py [--size PX] [--frames N] [--root DIR]

Each frame is followed by a one-pixel readPixels, so the time covers the whole raymarch and not
just queueing the draw call. Prints the mean ms per frame (median of five batches) for each mood at full and low quality.
"""

import argparse
import asyncio
from pathlib import Path

from playwright.async_api import async_playwright
from serve import REPO, serve

MOODS = ["idle", "talk", "sing", "happy", "wave", "sleep", "angry"]

SCRIPT = """async ([size, frames, mood, level]) => {
  document.body.innerHTML = `<kiko-bird calm mood="${mood}" size="${size}" view="three-quarter"></kiko-bird>`;
  const b = document.querySelector('kiko-bird');
  const { getRenderer } = await import('./bird/pip3d-render.js');
  const gl = getRenderer().gl;
  const px = new Uint8Array(4);
  const run = (n) => {
    const t0 = performance.now();
    for (let i = 0; i < n; i++) {
      b.frame(t0 + i * 16.7, level);
      gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
    }
    return (performance.now() - t0) / n;
  };
  run(10);
  // WebKit rounds performance.now() to whole ms, so time batches and take the median batch.
  const t = [0, 1, 2, 3, 4].map(() => run(frames)).sort((a, c) => a - c);
  return t[2];
}"""


async def main() -> None:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--size", type=int, default=150, help="bird box in CSS px (default 150, drawn at 2x)")
    ap.add_argument("--frames", type=int, default=120)
    ap.add_argument("--root", type=Path, default=REPO, help="app directory holding bird/mascot.js (default: this repo)")
    args = ap.parse_args()
    with serve(args.root) as base:
        async with async_playwright() as p:
            browser = await p.webkit.launch()
            page = await browser.new_page(device_scale_factor=2)
            await page.goto(base + "/?pipHQ")
            await page.add_script_tag(url=base + "/bird/mascot.js", type="module")
            await page.wait_for_function("customElements.get('kiko-bird') !== undefined")
            for level, label in ((0, "full"), (2, "low")):
                for mood in MOODS:
                    ms = await page.evaluate(SCRIPT, [args.size, args.frames, mood, level])
                    print(f"{label:4} {mood:6} {args.size}px  {ms:.2f} ms/frame")
            await browser.close()


if __name__ == "__main__":
    asyncio.run(main())
