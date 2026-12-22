"""Serve a directory over HTTP on a free local port for as long as the with-block runs."""

import contextlib
import os
import socket
import subprocess
import sys
import time
import urllib.request
from collections.abc import Iterator
from pathlib import Path

REPO = Path(__file__).resolve().parents[2]
OUT = Path(__file__).resolve().parent / "out"


def free_port() -> int:
    with socket.socket() as s:
        s.bind(("127.0.0.1", 0))
        return s.getsockname()[1]


@contextlib.contextmanager
def serve(root: Path = REPO) -> Iterator[str]:
    """Yield the base URL of a python http.server rooted at `root`, and stop it afterwards.

    KIKO_BASE (such as http://127.0.0.1:8842) reuses a server already running on this repo instead.
    """
    if os.environ.get("KIKO_BASE") and root == REPO:
        yield os.environ["KIKO_BASE"].rstrip("/")
        return
    port = free_port()
    proc = subprocess.Popen(
        [sys.executable, "-m", "http.server", str(port), "--bind", "127.0.0.1", "--directory", str(root)],
        stdout=subprocess.DEVNULL,
        stderr=subprocess.DEVNULL,
    )
    base = f"http://127.0.0.1:{port}"
    try:
        for _ in range(100):
            try:
                urllib.request.urlopen(base + "/", timeout=1).close()
                break
            except OSError:
                time.sleep(0.05)
        else:
            raise RuntimeError(f"http.server on port {port} did not start")
        yield base
    finally:
        proc.terminate()
        proc.wait(timeout=5)
