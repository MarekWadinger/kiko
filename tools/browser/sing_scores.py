"""Kiko Sing scores honestly: a fake singer that is off pitch, or silent, earns what it should.

Lesson 1.1 sung 45 cents sharp earns fewer than 3 stars, 70 cents sharp earns none; the sirens and
breath steps pay no XP when nothing is heard.
"""

# Fake mic: a filtered sawtooth that follows the engine's sung targets, detuned by window.DETUNE cents,
# or silent while DETUNE is null.
FAKE = r"""
(() => {
  let ctx, o, g;
  MediaDevices.prototype.getUserMedia = async () => {
    ctx = new AudioContext(); ctx.resume().catch(() => {});
    const d = ctx.createMediaStreamDestination();
    o = ctx.createOscillator(); o.type = 'sawtooth'; g = ctx.createGain(); g.gain.value = 0;
    const lp = ctx.createBiquadFilter(); lp.frequency.value = 1500;
    o.connect(lp).connect(g).connect(d); o.start();
    const tick = () => {
      requestAnimationFrame(tick);
      const e = window.singEngine; if (!e?.ctx || !e.targets) return;
      const now = e.ctx.currentTime - (e.lag ?? 0);
      const s = e.targets().find((x) => !x.listen && now >= x.t0 - 0.05 && now <= x.t1);
      if (s && window.DETUNE !== null) { o.frequency.value = 440 * 2 ** ((s.midi - 69 + window.DETUNE / 100) / 12); g.gain.value = 0.3; }
      else g.gain.value = 0;
    };
    tick();
    return d.stream;
  };
  window.DETUNE = 0;
  if (!localStorage.settings) localStorage.settings = JSON.stringify({ low: 48, high: 67, setupDone: '2026-12-01', hissThr: 0.01 });
})();
"""


def open_app(browser):
    pg = browser.new_context(viewport={"width": 390, "height": 844}).new_page()
    errs = []
    pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.add_init_script(FAKE)
    return pg, errs


def xp(pg):
    return pg.evaluate("JSON.parse(localStorage.stats || '{}').xp ?? 0")


def lesson(pg, detune, tag, out):
    """Sings lesson 1.1 detuned; returns (stars, result text)."""
    pg.evaluate(f"window.DETUNE = {detune}")
    pg.click("nav.tabs [data-go=course]")
    pg.wait_for_timeout(400)
    pg.click(".node[title^='1.1']")
    pg.wait_for_timeout(300)
    pg.locator("#actBtns button", has_text="Start").first.click()
    pg.wait_for_selector("#actResult .stars", timeout=90000)
    pg.wait_for_timeout(800)
    pg.screenshot(path=f"{out}/sing-scores-{tag}.png")
    stars = pg.locator("#actResult .stars span.on").count()
    text = pg.text_content("#act") or ""
    pg.click("#actClose")
    pg.wait_for_timeout(600)
    if pg.locator("#partyBtn").is_visible():
        pg.click("#partyBtn")
    return stars, text


def silent_step(pg, button, out):
    """Runs a Practice step in silence, ending it as soon as it allows; returns the XP it paid."""
    pg.evaluate("window.DETUNE = null")
    before = xp(pg)
    pg.click("nav.tabs [data-go=practice]")
    pg.wait_for_timeout(400)
    pg.click(button)
    # Sirens: tap Done on the countdown. Breath: the hiss timer gives up by itself after 8 s of quiet.
    # Either way the step ends on Next / Try again; Next closes it, which saves the stats.
    if button == "#ex-siren":
        pg.wait_for_timeout(1500)
        pg.locator("#actBtns button").first.click()
    pg.locator("#actBtns button", has_text="Next").first.wait_for(timeout=40000)
    pg.screenshot(path=f"{out}/sing-scores-silent-{button[4:]}.png")
    pg.locator("#actBtns button", has_text="Next").first.click()
    pg.wait_for_timeout(600)
    return xp(pg) - before


def run(browser, base, out):
    problems = []
    pg, errs = open_app(browser)
    pg.goto(f"{base}sing/app.html?lang=en")
    pg.wait_for_timeout(800)
    pg.click("#startBtn")
    pg.wait_for_timeout(1000)
    for detune, most in [(45, 2), (70, 0)]:
        stars, text = lesson(pg, detune, f"sharp{detune}", out)
        if stars > most:
            problems.append(f"lesson 1.1 sung {detune}¢ sharp: {stars} stars, want at most {most} ({text})")
        if "perfect" in text.lower():
            problems.append(f"lesson 1.1 sung {detune}¢ sharp is praised as perfect ({text})")
    for button in ["#ex-siren", "#ex-breath"]:
        paid = silent_step(pg, button, out)
        if paid:
            problems.append(f"{button[4:]} in silence paid {paid} XP, want 0")
    problems += [f"sing scores: {e}" for e in errs]
    pg.context.close()
    return problems
