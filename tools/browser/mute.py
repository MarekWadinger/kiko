"""Importing this mutes every Playwright page: each new context or page loads mute.js first.

Test browsers otherwise play through the real speakers (headless WebKit included).
"""

from pathlib import Path

from playwright.sync_api import Browser

MUTE = str(Path(__file__).with_name("mute.js"))
_ctx, _page = Browser.new_context, Browser.new_page


def _new_context(self, *a, **k):
    c = _ctx(self, *a, **k)
    c.add_init_script(path=MUTE)
    return c


def _new_page(self, *a, **k):
    p = _page(self, *a, **k)
    p.context.add_init_script(path=MUTE)
    return p


Browser.new_context, Browser.new_page = _new_context, _new_page
