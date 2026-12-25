"""Retake Kiko Sing's landing screenshots (sing/landing/img/home, voice, course, sing .jpg).

Run from the repo root:
    uv run --with playwright==1.66.1 --with pillow python tools/parrot/landing.py

A phone-sized WebKit opens sing/app.html with a seeded level 5 singer and a fake microphone that
sings Silent Night in tune, so the sing-along screen shows real scoring. Every sound is muted:
headless WebKit on a Mac otherwise plays through the real speakers.
"""

import io
import sys

from PIL import Image
from playwright.sync_api import sync_playwright
from serve import REPO, serve

OUT = REPO / "sing" / "landing" / "img"
SING_MS = 16000  # how long the fake singer sings before the sing-along screenshot

# Routes everything bound for the speakers through a zero gain, and silences speech and media,
# while the audio graph (clock, analysers) keeps running.
MUTE = """
(() => {
  const connect = AudioNode.prototype.connect;
  AudioNode.prototype.connect = function (dest, ...rest) {
    if (dest instanceof AudioDestinationNode) {
      const c = dest.context;
      if (!c.__mute) { c.__mute = c.createGain(); c.__mute.gain.value = 0; connect.call(c.__mute, dest); }
      return connect.call(this, c.__mute, ...rest);
    }
    return connect.call(this, dest, ...rest);
  };
  if (window.speechSynthesis) { const speak = speechSynthesis.speak.bind(speechSynthesis); speechSynthesis.speak = (u) => { u.volume = 0; speak(u); }; }
  const play = HTMLMediaElement.prototype.play;
  HTMLMediaElement.prototype.play = function () { this.muted = true; return play.call(this); };
})();
"""
# A microphone made of three harmonics whose pitch the page sets with fakeSing(Hz), and a singer
# with a known range who has finished the voice setup, so no first-run card covers the home screen.
SEED = """
MediaDevices.prototype.getUserMedia = async () => {
  const c = new AudioContext(); c.resume().catch(() => {});
  const d = c.createMediaStreamDestination(), g = c.createGain(); g.gain.value = 0.3; g.connect(d);
  const os = [1, 2, 3].map((h, i) => { const o = c.createOscillator(), og = c.createGain(); og.gain.value = [1, .5, .3][i]; o.frequency.value = 220 * h; o.connect(og).connect(g); o.start(); return [o, h]; });
  window.fakeSing = (f) => os.forEach(([o, h]) => o.frequency.setValueAtTime(f * h, c.currentTime));
  return d.stream;
};
localStorage.settings = JSON.stringify({ low: 45, high: 69, tol: 25, setupDone: '2026-12-01', hpTip: '2026-12-01' });
if (!localStorage.stats) localStorage.stats = JSON.stringify({ xp: 1350 });
"""
# The fake singer follows the song's own clock: every 15 ms it sings the note due now, in the singer's key.
FOLLOW = """async () => {
  const { KARAOKE, songKey } = await import('./course.js');
  const sg = KARAOKE.find((s) => s.id === 'silent'), key = songKey(sg, 45, 69), beat = 60 / sg.bpm;
  setInterval(() => {
    const e = window.singEngine; if (!e || !e.songStart) return;
    const b = (e.ctx.currentTime - e.songStart) / beat, n = sg.notes.find((n) => b < n.b + n.d) ?? sg.notes.at(-1);
    window.fakeSing(440 * 2 ** ((n.m + key - 69) / 12));
  }, 15);
}"""


def save(png: bytes, name: str) -> None:
    path = OUT / f"{name}.jpg"
    Image.open(io.BytesIO(png)).convert("RGB").save(path, quality=82, optimize=True)
    print(path)


def main() -> None:
    errors: list[str] = []
    with serve() as base, sync_playwright() as p:
        browser = p.webkit.launch()
        page = browser.new_page(viewport={"width": 390, "height": 844}, device_scale_factor=2)
        page.on("pageerror", lambda e: errors.append(str(e)))
        page.add_init_script(MUTE)
        page.add_init_script(SEED)
        page.goto(f"{base}/sing/app.html?lang=en")
        page.click("#startBtn")
        page.wait_for_timeout(600)
        save(page.screenshot(), "home")
        for tab, name in [("voice", "voice"), ("course", "course")]:
            page.click(f"nav.tabs [data-go={tab}]")
            page.wait_for_timeout(700)
            save(page.screenshot(), name)
        page.click("nav.tabs [data-go=songs]")
        page.wait_for_timeout(500)
        page.evaluate(FOLLOW)
        page.click("#songXmas button:has-text('Silent Night')")
        page.wait_for_timeout(500)
        page.evaluate("document.querySelectorAll('details').forEach((d) => d.open = true)")
        if page.locator("#kGuide").count():
            page.uncheck("#kGuide")
        page.click("#actBtns button:has-text('Skip to sing')")
        page.wait_for_timeout(SING_MS)
        save(page.screenshot(), "sing")
        browser.close()
    if errors:
        sys.exit("page errors: " + "; ".join(errors))


if __name__ == "__main__":
    main()
