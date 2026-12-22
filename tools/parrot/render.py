"""Render stills of the 3D Kiko: moods at every size and view, festive, a sheet next to a reference photo, and the real app.

Run from the repo root:
    uv run --with playwright==1.66.1 python tools/parrot/render.py [--only KIND] [--out DIR] [--root DIR] [--ref PHOTO]
"""

import argparse
import asyncio
import base64
import mimetypes
from pathlib import Path

from playwright.async_api import Browser, Page, async_playwright
from serve import OUT, REPO, serve

MOODS = ["idle", "talk", "sing", "happy", "sad", "think", "wave", "cozy", "sleep", "angry"]
SIZES = [52, 120, 300]
VIEWS = ["front", "three-quarter", "side"]
BG = "#0b0d12"
CARD = "#141821"


def page_html(base: str, body: str) -> str:
    return (
        f"<!doctype html><html><head><meta charset=utf-8><script type=module src='{base}/bird/mascot.js'></script>"
        f"<style>body{{margin:0;background:{BG};color:#8b92a5;font:13px -apple-system,system-ui,sans-serif;padding:24px}}"
        f".row{{display:flex;gap:44px;align-items:flex-end;margin:0 0 34px}}.cell{{text-align:center;padding:44px 10px 0}}"
        f".cell div{{margin-top:8px}}h2{{color:#eef0f5;font-size:16px;margin:0 0 6px}}</style></head><body>{body}</body></html>"
    )


async def show(page: Page, base: str, body: str) -> None:
    # The page must come from the server so mascot.js can import its modules by relative URL;
    # ?pipHQ keeps a busy machine from stepping the bird down to its low-quality mode.
    await page.goto(base + "/?pipHQ")
    await page.set_content(page_html(base, body))
    await page.wait_for_function("customElements.get('kiko-bird') !== undefined")
    # Birds off screen are never drawn, so the viewport grows to hold the whole page.
    height = await page.evaluate("document.documentElement.scrollHeight")
    await page.set_viewport_size({"width": 1200, "height": max(600, height)})
    await page.wait_for_timeout(900)


def bird(mood: str = "idle", size: int = 150, view: str = "three-quarter", festive: bool = False) -> str:
    return f"<kiko-bird mood='{mood}' size='{size}' view='{view}'{' festive' if festive else ''}></kiko-bird>"


async def grids(page: Page, base: str, out: Path) -> None:
    for festive in (False, True):
        rows = "".join(
            "<div class=row>"
            + "".join(f"<div class=cell>{bird(m, s, festive=festive)}<div>{m} {s}</div></div>" for s in SIZES)
            + "</div>"
            for m in MOODS
        )
        await show(page, base, rows)
        name = "moods-festive.png" if festive else "moods.png"
        await page.screenshot(path=out / name, full_page=True)
        print(out / name)
    rows = "".join(
        "<div class=row>" + "".join(f"<div class=cell>{bird(m, 150, v)}<div>{m} · {v}</div></div>" for v in VIEWS) + "</div>"
        for m in MOODS
    )
    await show(page, base, rows)
    await page.screenshot(path=out / "views.png", full_page=True)
    print(out / "views.png")


async def singles(page: Page, base: str, out: Path) -> None:
    # Every mood at every size from the front and three-quarter, and the festive hat at 120 px.
    combos = [(m, s, v, f) for m in MOODS for s in SIZES for v in VIEWS[:2] for f in (False, True) if not f or s == 120]
    cells = "".join(
        f"<div class=cell id='c-{m}-{s}-{v}{'-festive' if f else ''}' style='display:inline-block;background:{BG}'>{bird(m, s, v, f)}</div>"
        for m, s, v, f in combos
    )
    await show(page, base, cells)
    single = out / "single"
    single.mkdir(exist_ok=True)
    for cell in await page.query_selector_all(".cell"):
        cid = await cell.get_attribute("id")
        await cell.screenshot(path=single / f"kiko-{cid[2:]}.png")
    print(single, "(", len(combos), "files )")


async def compare(page: Page, base: str, out: Path, ref: Path) -> None:
    if not ref.is_file():
        print(f"no reference photo at {ref}: skipping compare.png (pass --ref PHOTO)")
        return
    mime = mimetypes.guess_type(ref.name)[0] or "image/png"
    src = f"data:{mime};base64," + base64.b64encode(ref.read_bytes()).decode()
    card = f"class=cell style='background:{CARD};border-radius:16px;padding:150px 30px 20px'"
    row_views = ["front", "three-quarter", "front", "three-quarter", "front", "three-quarter"]
    body = (
        "<div class=row style='align-items:stretch;gap:24px'>"
        f"<div class=cell style='padding:0;align-self:center'><img src='{src}' style='height:440px;border-radius:16px;display:block'><div>reference</div></div>"
        + "".join(f"<div {card}>{bird(size=330, view=v)}<div>{v}</div></div>" for v in VIEWS)
        + f"</div><div class=row style='background:{CARD};border-radius:16px;padding:10px 20px;width:max-content'>"
        + "".join(f"<div class=cell>{bird(m, 110, v)}<div>{m} · {v}</div></div>" for m, v in zip(MOODS, row_views, strict=True))
        + f"<div class=cell>{bird(size=110, view='side', festive=True)}<div>festive · side</div></div>"
        + f"<div class=cell>{bird(size=52)}<div>52</div></div></div>"
    )
    await show(page, base, body)
    await page.screenshot(path=out / "compare.png", full_page=True)
    print(out / "compare.png")


async def app(browser: Browser, base: str, out: Path) -> None:
    """Screenshot Kiko where the app shows it: start screen, Today, Path and an activity header."""
    appdir = out.parent / "app"
    appdir.mkdir(exist_ok=True)
    ctx = await browser.new_context(viewport={"width": 430, "height": 900}, device_scale_factor=2)
    page = await ctx.new_page()
    problems: list[str] = []
    page.on("pageerror", lambda e: problems.append(f"pageerror: {e}"))
    page.on("console", lambda m: problems.append(f"console: {m.text}") if m.type == "error" else None)
    await page.goto(base + "/talk/app.html")
    await page.wait_for_timeout(2600)  # the start screen's fly-in
    await page.screenshot(path=appdir / "start.png")
    await page.click("#startBtn")
    await page.wait_for_timeout(1500)
    await page.screenshot(path=appdir / "today.png")
    await page.locator("#homePip").screenshot(path=appdir / "homepip.png")
    await page.click("nav.tabs [data-go=course]")
    await page.wait_for_timeout(1000)
    pip = page.locator(".node kiko-bird").first
    await pip.scroll_into_view_if_needed()
    await page.wait_for_timeout(800)
    await page.screenshot(path=appdir / "path.png")
    await pip.locator("xpath=..").click()
    await page.wait_for_timeout(1500)
    await page.screenshot(path=appdir / "activity.png")
    await page.locator("#actPip").screenshot(path=appdir / "actpip.png")
    drawn = await page.evaluate("document.querySelector('#actPip').shadowRoot.querySelector('canvas') ? '3D' : 'flat SVG'")
    await ctx.close()
    print(appdir, f"(Pip drawn in {drawn})")
    for p in problems:
        print("APP ERROR", p)


async def main() -> None:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--out", type=Path, default=OUT / "stills", help="output directory (default tools/parrot/out/stills)")
    ap.add_argument("--root", type=Path, default=REPO, help="app directory holding bird/mascot.js (default: this repo)")
    ap.add_argument("--ref", type=Path, default=Path(__file__).parent / "reference.png", help="photo for compare.png")
    ap.add_argument("--only", choices=["grids", "singles", "compare", "app"], help="render just one kind")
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
            if args.only == "app":  # needs the app's own page, which changes on its own schedule
                await app(browser, base, args.out)
            await browser.close()


if __name__ == "__main__":
    asyncio.run(main())
