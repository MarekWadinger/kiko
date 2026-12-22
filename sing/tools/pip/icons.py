"""Render the app icons: Pip singing, head and shoulders, on the app's indigo.

Run from the repo root:
    uv run --with playwright==1.66.1 --with pillow python tools/pip/icons.py [--out DIR]

Writes icon-512.png, icon-192.png and icon-180.png with the Santa hat (the festive set) and
icon-512-plain.png, icon-192-plain.png and icon-180-plain.png without it, into the repo root
unless --out says otherwise. Each is drawn at 1024 px and scaled down, so small icons stay smooth.
"""

import argparse
import asyncio
import io
from pathlib import Path

from PIL import Image
from playwright.async_api import async_playwright
from serve import REPO, serve

BG = "#5b4dec"
SIZES = [512, 192, 180]
# The bird's box is BOX px wide; its head's centre sits 256 px from the left and head_y from the top.
BOX = 500
HEAD_BOX = (0.5, 0.30)  # where the head centre falls in the bird's box, from FRAME in pip3d-render.js


def page(base: str, festive: bool) -> str:
    head_y = 300 if festive else 270
    left = 256 - HEAD_BOX[0] * BOX
    top = head_y - HEAD_BOX[1] * BOX
    return (
        f"<!doctype html><meta charset=utf-8><script type=module src='{base}/mascot.js'></script>"
        f"<style>body{{margin:0}}#icon{{position:relative;width:512px;height:512px;overflow:hidden;background:{BG}}}"
        f"sing-bird{{position:absolute;left:{left}px;top:{top}px}}</style>"
        f"<div id=icon><sing-bird mood='sing' size='{BOX}' view='front'{' festive' if festive else ''}></sing-bird></div>"
    )


async def main() -> None:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--out", type=Path, default=REPO, help="directory for the PNGs (default: the repo root)")
    args = ap.parse_args()
    args.out.mkdir(parents=True, exist_ok=True)
    with serve() as base:
        async with async_playwright() as p:
            browser = await p.webkit.launch()
            # Reduced motion shows the sing mood's still pose, beak open, so every run draws the same bird.
            pg = await browser.new_page(device_scale_factor=2, viewport={"width": 600, "height": 600}, reduced_motion="reduce")
            for festive in (True, False):
                # ?pipHQ keeps a busy machine from stepping the bird down to low quality.
                await pg.goto(base + "/mascot-demo.html?pipHQ")
                await pg.set_content(page(base, festive))
                await pg.wait_for_function("customElements.get('sing-bird') !== undefined")
                await pg.wait_for_timeout(900)
                big = Image.open(io.BytesIO(await pg.locator("#icon").screenshot())).convert("RGB")
                for size in SIZES:
                    name = f"icon-{size}.png" if festive else f"icon-{size}-plain.png"
                    big.resize((size, size), Image.LANCZOS).save(args.out / name, optimize=True)
                    print(args.out / name)
            await browser.close()


if __name__ == "__main__":
    asyncio.run(main())
