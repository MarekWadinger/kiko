"""Put two renders of Pip side by side: front, three-quarter and side, one row per version.

Run from the repo root after render.py has written both sets of singles:
    uv run --with playwright==1.66.1 python tools/pip/before_after.py [--before DIR] [--after DIR] [--mood MOOD] [--out PNG]

DIR is a stills directory holding single/pip-<mood>-300-<view>.png, such as one written by
`render.py --out tools/pip/out/stills/before --root <older checkout>`.
"""

import argparse
import asyncio
import base64
from pathlib import Path

from playwright.async_api import async_playwright
from serve import OUT

VIEWS = ["front", "three-quarter", "side"]


def row(label: str, stills: Path, mood: str) -> str:
    cells = ""
    for v in VIEWS:
        src = "data:image/png;base64," + base64.b64encode((stills / "single" / f"pip-{mood}-300-{v}.png").read_bytes()).decode()
        cells += f"<figure><img src='{src}'><figcaption>{v}</figcaption></figure>"
    return f"<section><h2>{label}</h2><div class=row>{cells}</div></section>"


async def main() -> None:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--before", type=Path, default=OUT / "stills" / "before")
    ap.add_argument("--after", type=Path, default=OUT / "stills")
    ap.add_argument("--mood", default="idle")
    ap.add_argument("--out", type=Path, default=OUT / "stills" / "compare-before-after.png")
    args = ap.parse_args()
    html = (
        "<!doctype html><meta charset=utf-8><style>body{margin:0;padding:24px;background:#0b0d12;color:#8b92a5;"
        "font:15px -apple-system,system-ui,sans-serif;width:max-content}h2{color:#eef0f5;font-size:18px;margin:0 0 8px}"
        ".row{display:flex;gap:16px;margin-bottom:24px}figure{margin:0;background:#141821;border-radius:16px;padding:8px;text-align:center}"
        "img{width:320px;display:block}</style>"
        + row("Before", args.before, args.mood)
        + row("After", args.after, args.mood)
    )
    async with async_playwright() as p:
        browser = await p.webkit.launch()
        page = await browser.new_page(device_scale_factor=2)
        await page.set_content(html)
        await page.screenshot(path=args.out, full_page=True)
        await browser.close()
    print(args.out)


if __name__ == "__main__":
    asyncio.run(main())
