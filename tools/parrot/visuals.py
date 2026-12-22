"""Regenerate every committed picture of Kiko, or check that they match the bird's code.

Run from the repo root after changing anything in bird/:
    uv run --with playwright==1.66.1 --with pillow python tools/parrot/visuals.py

That redraws both apps' icons (icons.py), retakes Sing's landing screenshots (landing.py) and writes
the fingerprint of bird/*.js they were drawn from to visuals.lock. Stage the pictures and the lock.

    python3 tools/parrot/visuals.py --check

compares the staged bird/*.js with the staged visuals.lock and fails if they differ; the pre-commit
hook in .githooks runs it (git config core.hooksPath .githooks).
"""

import argparse
import hashlib
import subprocess
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
REPO = HERE.parents[1]
LOCK = HERE / "visuals.lock"
STEPS = [["icons.py", "--app", "sing"], ["icons.py", "--app", "talk"], ["landing.py"]]


def fingerprint(read: dict[str, bytes]) -> str:
    """sha256 over each bird/*.js path and its bytes, in path order."""
    h = hashlib.sha256()
    for path in sorted(read):
        h.update(path.encode() + b"\n" + read[path])
    return h.hexdigest()


def git(*args: str) -> bytes:
    return subprocess.run(["git", *args], cwd=REPO, check=True, capture_output=True).stdout


def staged_bird() -> dict[str, bytes]:
    paths = git("ls-files", "--cached", "--", "bird/*.js").decode().split()
    return {p: git("show", f":{p}") for p in paths}


def check() -> int:
    try:
        locked = git("show", f":{LOCK.relative_to(REPO)}").decode().strip()
    except subprocess.CalledProcessError:
        locked = ""
    if locked == fingerprint(staged_bird()):
        return 0
    print(
        "Kiko's code in bird/ changed, but the icons and landing screenshots were not regenerated.\n"
        "Run:  uv run --with playwright==1.66.1 --with pillow python tools/parrot/visuals.py\n"
        "then stage sing/icon-*.png, talk/icon-*.png, sing/landing/img/*.jpg and tools/parrot/visuals.lock.",
        file=sys.stderr,
    )
    return 1


def regenerate() -> None:
    for step in STEPS:
        subprocess.run([sys.executable, str(HERE / step[0]), *step[1:]], cwd=REPO, check=True)
    files = {str(p.relative_to(REPO)): p.read_bytes() for p in sorted((REPO / "bird").glob("*.js"))}
    LOCK.write_text(fingerprint(files) + "\n")
    print(LOCK)


if __name__ == "__main__":
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--check", action="store_true", help="compare the staged bird/*.js with the staged lock")
    if ap.parse_args().check:
        sys.exit(check())
    regenerate()
