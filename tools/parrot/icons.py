"""Render the app icons: Kiko talking (Talk) or singing (Sing), head and shoulders, on dark indigo.

Run from the repo root:
    uv run --with playwright==1.66.1 --with pillow python tools/parrot/icons.py --app talk|sing

Talk gets icon-512.png, icon-192.png and icon-180.png in talk/. Sing gets those with the Santa hat
(its festive icons) plus icon-*-plain.png without it, in sing/. Each is drawn at 1024 px and scaled down, so small icons stay smooth.
"""

import argparse
import asyncio
import io
from pathlib import Path

from PIL import Image
from playwright.async_api import async_playwright
from serve import REPO, serve

BG = "#141821"
SIZES = [512, 192, 180]
# The bird's box is BOX px wide; its head's centre sits 236 px from the left (the wing fills the right) and head_y from the top.
BOX = 580
HEAD_BOX = (0.5, 0.30)  # where the head centre falls in the bird's box, from FRAME in pip3d-render.js


def page(base: str, mood: str, hat: bool) -> str:
    head_y = 246
    # Singing turns the head to the left and floats notes there, so Sing's bird sits further right.
    left = 236 - HEAD_BOX[0] * BOX + (65 if mood == "sing" else 0)
    top = head_y - HEAD_BOX[1] * BOX
    return (
        f"<!doctype html><meta charset=utf-8><script type=module src='{base}/bird/mascot.js'></script>"
        f"<style>body{{margin:0}}#icon{{position:relative;width:512px;height:512px;overflow:hidden;background:{BG}}}"
        f"kiko-bird{{position:absolute;left:{left}px;top:{top}px}}</style>"
        f"<div id=icon><kiko-bird mood='{mood}' size='{BOX}' view='40'{" festive" if hat else ""}></kiko-bird></div>"
    )


async def main() -> None:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--app", choices=["talk", "sing"], required=True)
    args = ap.parse_args()
    out = REPO / args.app
    # (file suffix, Santa hat): Sing swaps to the hat icons in the festive season.
    kinds = [("", False)] if args.app == "talk" else [("", True), ("-plain", False)]
    mood = "talk" if args.app == "talk" else "sing"
    with serve() as base:
        async with async_playwright() as p:
            browser = await p.webkit.launch()
            # Reduced motion shows the talk mood's still pose, beak open, so every run draws the same bird.
            pg = await browser.new_page(device_scale_factor=2, viewport={"width": 600, "height": 600}, reduced_motion="reduce")
            # ?pipHQ keeps a busy machine from stepping the bird down to low quality.
            await pg.goto(base + "/?pipHQ")
            for suffix, hat in kinds:
                await pg.set_content(page(base, mood, hat))
                await pg.wait_for_function("customElements.get('kiko-bird') !== undefined")
                await pg.wait_for_timeout(900)
                # A loud voice level opens the beak wide; touching an attribute redraws the still frame.
                await pg.evaluate("b => { b.level = 1; b.setAttribute('size', b.getAttribute('size')); }", await pg.query_selector("kiko-bird"))
                await pg.wait_for_timeout(150)
                big = Image.open(io.BytesIO(await pg.locator("#icon").screenshot())).convert("RGB")
                for size in SIZES:
                    name = out / f"icon-{size}{suffix}.png"
                    big.resize((size, size), Image.LANCZOS).save(name, optimize=True)
                    print(name)
            await browser.close()


if __name__ == "__main__":
    asyncio.run(main())
