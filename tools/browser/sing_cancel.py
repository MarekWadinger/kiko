"""Kiko Sing stops cleanly when an activity is closed while it starts or a test runs.

A song closed during the mic wait plays nothing afterwards and leaves no bars on the home screen;
a double tap on Start opens one mic; voice setup closed mid-way puts back its pitch correction,
singing cutoff and mic mode, and the next activity runs undisturbed.
"""

# Fake mic: a faint 220 Hz tone, counting getUserMedia calls and the notes and samples the page starts.
FAKE = r"""
(() => {
  window.__gum = []; window.__ctx = 0; window.__osc = 0; window.__src = 0;
  const AC = window.AudioContext;
  window.AudioContext = class extends AC { constructor(...a) { super(...a); window.__ctx++; } };
  const os = OscillatorNode.prototype.start, bs = AudioBufferSourceNode.prototype.start;
  OscillatorNode.prototype.start = function (...a) { window.__osc++; return os.apply(this, a); };
  AudioBufferSourceNode.prototype.start = function (...a) { window.__src++; return bs.apply(this, a); };
  MediaDevices.prototype.getUserMedia = async (c) => {
    window.__gum.push(c.audio);
    await new Promise((r) => setTimeout(r, 300));
    const ctx = new AC(); ctx.resume().catch(() => {});
    const d = ctx.createMediaStreamDestination();
    const o = ctx.createOscillator(); o.frequency.value = 220; const g = ctx.createGain(); g.gain.value = 0.002;
    o.connect(g).connect(d); os.call(o);
    return d.stream;
  };
  if (!localStorage.settings)
    localStorage.settings = JSON.stringify({ low: 48, high: 67, tol: 25, centsOffset: 12, singThr: 0.0005, micMode: 'voice', setupDone: '2026-01-01', hpTip: '2026-01-01' });
})();
"""


def open_app(browser, base):
    pg = browser.new_context(viewport={"width": 390, "height": 844}).new_page()
    errs = []
    pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.add_init_script(FAKE)
    pg.goto(f"{base}sing/app.html?lang=en")
    pg.wait_for_timeout(800)
    return pg, errs


def started(pg):
    return pg.evaluate("[__osc, __src]")


def run(browser, base, out):
    problems = []

    # A double tap on Start: one mic, one AudioContext.
    pg, errs = open_app(browser, base)
    pg.evaluate("const b = document.querySelector('#startBtn'); b.click(); b.click();")
    pg.wait_for_timeout(1500)
    gum, ctxs = pg.evaluate("[__gum.length, __ctx]")
    if gum != 1 or ctxs != 1:
        problems.append(f"sing_cancel: double Start opened {gum} mics and {ctxs} AudioContexts")
    problems += [f"sing_cancel start: {e}" for e in errs]
    pg.context.close()

    # A song closed while it starts (mic warm-up or count-in): nothing plays afterwards, nothing runs on the home screen.
    pg, errs = open_app(browser, base)
    pg.click("#startBtn")
    pg.wait_for_timeout(600)
    pg.evaluate("document.querySelector('button.song.pick').click()")
    pg.wait_for_timeout(500)
    pg.evaluate("[...document.querySelectorAll('#actBtns button')].at(-1).click()")
    pg.wait_for_timeout(800)
    if pg.evaluate("document.querySelector('#act').hidden"):
        problems.append("sing_cancel: the song never opened, so this check proves nothing")
    pg.evaluate("document.querySelector('#actClose').click()")
    before = started(pg)
    pg.wait_for_timeout(9000)
    after = started(pg)
    if after != before:
        problems.append(f"sing_cancel: closed song still started {after[0] - before[0]} notes and {after[1] - before[1]} samples")
    if pg.evaluate("singEngine.targets().length"):
        problems.append("sing_cancel: closed song left its bars in the engine")
    pg.screenshot(path=str(out / "sing_cancel_song.png"))
    problems += [f"sing_cancel song: {e}" for e in errs]
    pg.context.close()

    # Voice setup closed during the mic wait and again during the speaker test: settings come back, the next activity is left alone.
    for wait_ms in (1000, 6500):
        pg, errs = open_app(browser, base)
        pg.click("#startBtn")
        pg.wait_for_timeout(600)
        pg.evaluate("document.querySelector('#micGo').click()")
        pg.wait_for_timeout(300)
        pg.evaluate("document.querySelector('#actBtns button').click()")
        pg.wait_for_timeout(wait_ms)
        pg.evaluate("document.querySelector('#actClose').click()")
        pg.wait_for_timeout(1500)
        state = pg.evaluate("[singEngine.offset, singEngine.minRms, singEngine.micMode]")
        if state != [12, 0.0005, "voice"]:
            problems.append(f"sing_cancel: voice setup closed after {wait_ms} ms left offset, cutoff, mode = {state}")
        pg.evaluate("document.querySelector('#ex-hum').click()")
        titles = set()
        for _ in range(16):
            pg.wait_for_timeout(500)
            titles.add(pg.text_content("#actTitle"))
        if titles != {"Hum"}:
            problems.append(f"sing_cancel: after voice setup closed at {wait_ms} ms the hum showed {sorted(titles)}")
        if pg.evaluate("singEngine.targets().filter((x) => !x.listen).length") != 1:
            problems.append(f"sing_cancel: after voice setup closed at {wait_ms} ms the hum has no note to sing")
        pg.screenshot(path=str(out / f"sing_cancel_setup_{wait_ms}.png"))
        problems += [f"sing_cancel setup: {e}" for e in errs]
        pg.context.close()
    return problems
