"""Browser checks of both apps: muted, with fake microphones, on a local server it starts itself.

Run from the repo root:
    uv run --with playwright==1.66.1 python tools/browser/check.py [pages offline talk warmup sing_cancel sing_scores saves] [--out DIR]

With no names it runs them all. Screenshots go to --out (default tools/browser/out, git-ignored).
Exits 1 and lists the problems if any check finds one.
"""

import argparse
import functools
import http.server
import sys
import threading
from pathlib import Path

import mute  # noqa: F401  before any browser opens
import offline
import pages
import saves
import sing_cancel
import sing_scores
import talk_e2e
import warmup
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[2]
CHECKS = {"pages": pages, "offline": offline, "talk": talk_e2e, "warmup": warmup, "sing_cancel": sing_cancel, "sing_scores": sing_scores, "saves": saves}


class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("names", nargs="*", choices=[*CHECKS, []], default=[])
    ap.add_argument("--out", type=Path, default=Path(__file__).with_name("out"))
    args = ap.parse_args()
    args.out.mkdir(parents=True, exist_ok=True)
    # Port 0: the OS picks a free port, so nothing else on this machine is disturbed.
    server = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(Quiet, directory=ROOT))
    threading.Thread(target=server.serve_forever, daemon=True).start()
    base = f"http://127.0.0.1:{server.server_port}/"
    problems = []
    with sync_playwright() as p:
        browser = p.webkit.launch()
        for name in args.names or CHECKS:
            found = CHECKS[name].run(browser, base, args.out)
            print(f"{name}: {'ok' if not found else f'{len(found)} problem(s)'}")
            problems += found
        browser.close()
    server.shutdown()
    for problem in problems:
        print("  " + problem)
    print(f"screenshots: {args.out}")
    sys.exit(1 if problems else 0)


if __name__ == "__main__":
    main()
