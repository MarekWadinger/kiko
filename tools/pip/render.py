"""Render stills of Pip: every mood at 52/92/150/300 px, festive on and off, and a sheet next to a reference photo.

Run from the repo root:
    uv run --with playwright==1.66.1 python tools/pip/render.py [--out DIR] [--root DIR] [--ref PHOTO]
"""

import argparse
import asyncio
import base64
import mimetypes
from pathlib import Path

from playwright.async_api import Page, async_playwright
from serve import OUT, REPO, serve

MOODS = ["idle", "sing", "happy", "sad", "think", "wave"]
SIZES = [52, 92, 150, 300]
BG = "#0b0d12"
CARD = "#141821"
# Blinks run on timers even with reduced motion; a still caught mid-blink would show a shut eye.
NO_BLINK = """for (const b of document.querySelectorAll('sing-bird')) {
  const s = document.createElement('style'); s.textContent = '.blink .eye { transform: none !important; }';
  b.shadowRoot.append(s);
}"""


def page_html(body: str) -> str:
    return (
        f"<!doctype html><html><head><meta charset=utf-8><script type=module src='/mascot.js'></script>"
        f"<style>body{{margin:0;background:{BG};color:#8b92a5;font:13px -apple-system,system-ui,sans-serif;padding:24px}}"
        f".row{{display:flex;gap:44px;align-items:flex-end;margin:0 0 34px}}.cell{{text-align:center;padding:44px 10px 0}}"
        f".cell div{{margin-top:8px}}h2{{color:#eef0f5;font-size:16px;margin:0 0 6px}}</style></head><body>{body}</body></html>"
    )


async def show(page: Page, base: str, body: str) -> None:
    # The page must come from the server so mascot.js can import the model by relative URL.
    await page.goto(base + "/mascot-demo.html")
    await page.set_content(page_html(body).replace("src='/mascot.js'", f"src='{base}/mascot.js'"))
    await page.wait_for_function("customElements.get('sing-bird') !== undefined")
    await page.evaluate(NO_BLINK)
    await page.wait_for_timeout(500)


async def grids(page: Page, base: str, out: Path) -> None:
    for festive in (False, True):
        attr = " festive" if festive else ""
        rows = "".join(
            "<div class=row>"
            + "".join(f"<div class=cell><sing-bird mood='{m}' size='{s}'{attr}></sing-bird><div>{m} {s}</div></div>" for s in SIZES)
            + "</div>"
            for m in MOODS
        )
        await show(page, base, rows)
        name = "moods-festive.png" if festive else "moods.png"
        await page.screenshot(path=out / name, full_page=True)
        print(out / name)


async def singles(page: Page, base: str, out: Path) -> None:
    cells = "".join(
        f"<div class=cell id='c-{m}-{s}{'-festive' if f else ''}' style='display:inline-block;background:{BG}'>"
        f"<sing-bird mood='{m}' size='{s}'{' festive' if f else ''}></sing-bird></div>"
        for m in MOODS for s in SIZES for f in (False, True)
    )
    await show(page, base, cells)
    single = out / "single"
    single.mkdir(exist_ok=True)
    for cell in await page.query_selector_all(".cell"):
        cid = await cell.get_attribute("id")
        await cell.screenshot(path=single / f"pip-{cid[2:]}.png")
    print(single, "(", len(MOODS) * len(SIZES) * 2, "files )")


async def compare(page: Page, base: str, out: Path, ref: Path) -> None:
    if not ref.is_file():
        print(f"no reference photo at {ref}: skipping compare.png (pass --ref PHOTO)")
        return
    mime = mimetypes.guess_type(ref.name)[0] or "image/png"
    src = f"data:{mime};base64," + base64.b64encode(ref.read_bytes()).decode()
    body = (
        f"<div class=row style='align-items:center;gap:28px'>"
        f"<div class=cell style='padding:0'><img src='{src}' style='height:420px;border-radius:16px;display:block'><div>reference</div></div>"
        f"<div class=cell style='background:{CARD};border-radius:16px;padding:20px'><sing-bird size='400'></sing-bird><div>idle 400</div></div>"
        f"<div class=cell style='background:{CARD};border-radius:16px;padding:20px'><sing-bird size='400' festive></sing-bird><div>festive 400</div></div>"
        f"</div><div class=row style='background:{CARD};border-radius:16px;padding:10px 20px;width:max-content'>"
        + "".join(f"<div class=cell><sing-bird mood='{m}' size='92'></sing-bird><div>{m}</div></div>" for m in MOODS)
        + "<div class=cell><sing-bird size='52'></sing-bird><div>52</div></div></div>"
    )
    await show(page, base, body)
    await page.screenshot(path=out / "compare.png", full_page=True)
    print(out / "compare.png")


async def main() -> None:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--out", type=Path, default=OUT / "stills", help="output directory (default tools/pip/out/stills)")
    ap.add_argument("--root", type=Path, default=REPO, help="app directory holding mascot.js (default: this repo)")
    ap.add_argument("--ref", type=Path, default=Path(__file__).parent / "reference.png", help="photo for compare.png")
    ap.add_argument("--only", choices=["grids", "singles", "compare"], help="render just one kind")
    args = ap.parse_args()
    args.out.mkdir(parents=True, exist_ok=True)
    with serve(args.root) as base:
        async with async_playwright() as p:
            browser = await p.webkit.launch()
            page = await browser.new_page(device_scale_factor=2, viewport={"width": 1200, "height": 600}, reduced_motion="reduce")
            page.on("pageerror", lambda e: print("PAGE ERROR", e))
            if args.only in (None, "grids"):
                await grids(page, base, args.out)
            if args.only in (None, "compare"):
                await compare(page, base, args.out, args.ref)
            if args.only in (None, "singles"):
                await singles(page, base, args.out)
            await browser.close()


if __name__ == "__main__":
    asyncio.run(main())
