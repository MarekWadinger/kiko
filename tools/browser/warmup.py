"""Kiko Talk's warm-ups hear each sound step through a fake microphone.

Lesson 1.1 with every sound played (i-u, lip trill, bursts) earns its star; lesson 1.1 with every
sound step skipped earns none; lesson 1.3's hum ends its step by itself.
"""

# Fake mic: window.fakeMode(name) plays one sound into getUserMedia's stream:
# 'vowels' a buzz switching between a bright i and a dark u every 0.5 s, 'trill' a buzz whose
# loudness flutters at 25 Hz, 'bursts' 40 ms noise pops every 300 ms, 'hum' a 150 Hz tone, 'off' near silence.
FAKE = r"""
(() => {
  let ctx, out, nodes = [];
  const stop = () => { for (const n of nodes) { try { n.stop?.(); } catch {} n.disconnect(); } nodes = []; };
  const osc = (type, f) => { const o = ctx.createOscillator(); o.type = type; o.frequency.value = f; o.start(); nodes.push(o); return o; };
  const node = (n) => { nodes.push(n); return n; };
  const filt = (type, f, q = 0.7) => { const b = node(ctx.createBiquadFilter()); b.type = type; b.frequency.value = f; b.Q.value = q; return b; };
  const gain = (v) => { const g = node(ctx.createGain()); g.gain.value = v; return g; };
  window.fakeMode = (mode) => {
    stop();
    const t = ctx.currentTime;
    if (mode === 'hum') osc('sine', 150).connect(gain(0.2)).connect(out);
    if (mode === 'trill') {
      const mod = gain(0.5); osc('sawtooth', 120).connect(filt('lowpass', 900)).connect(mod).connect(gain(0.5)).connect(out);
      osc('sine', 25).connect(gain(0.5)).connect(mod.gain);
    }
    if (mode === 'bursts') {
      const buf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate), d = buf.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      const src = node(ctx.createBufferSource()); src.buffer = buf; src.loop = true; src.start();
      const g = gain(0); src.connect(g).connect(out);
      for (let k = 0; k < 60; k++) { g.gain.setValueAtTime(0.3, t + k * 0.3); g.gain.setValueAtTime(0, t + k * 0.3 + 0.04); }
    }
    if (mode === 'vowels') {
      const saw = osc('sawtooth', 130), gi = gain(0), gu = gain(0);
      saw.connect(filt('lowpass', 400)).connect(gi); saw.connect(filt('bandpass', 2700, 3)).connect(gain(3)).connect(gi); // a strong second formant: the bright i
      saw.connect(filt('lowpass', 600)).connect(filt('lowpass', 600)).connect(gu);
      gi.connect(out); gu.connect(out);
      for (let k = 0; k < 60; k++) { const on = k % 2 ? gu : gi, off = k % 2 ? gi : gu; on.gain.setValueAtTime(0.4, t + k * 0.5); off.gain.setValueAtTime(0, t + k * 0.5); }
    }
  };
  MediaDevices.prototype.getUserMedia = async () => {
    ctx = new AudioContext(); ctx.resume().catch(() => {});
    const d = ctx.createMediaStreamDestination(); out = ctx.createGain(); out.connect(d);
    const floor = ctx.createOscillator(); floor.frequency.value = 50; const fg = ctx.createGain(); fg.gain.value = 0.0003;
    floor.connect(fg).connect(d); floor.start();
    return d.stream;
  };
  window.SpeechSynthesisUtterance = class { constructor(t) { this.text = t; } };
  Object.defineProperty(window, 'speechSynthesis', { value: { getVoices: () => [], speak(u) { setTimeout(() => u.onend?.(), 100); }, cancel() {}, addEventListener() {} } });
  if (!localStorage['talk.stats']) {
    const L = {}; for (const l of ['sk', 'en']) for (const u of ['1.1', '1.2']) L[`${l}:${u}`] = { best: 0.55, stars: 1, plays: 1 };
    localStorage['talk.stats'] = JSON.stringify({ lessons: L });
  }
})();
"""
LABELS = {"sk": dict(start="Začať", done="Hotovo"), "en": dict(start="Start", done="Done")}


def open_lesson(browser, base, lang, lesson):
    pg = browser.new_context(viewport={"width": 390, "height": 844}).new_page()
    errs = []
    pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.add_init_script(FAKE)
    pg.goto(f"{base}talk/app.html?lang={lang}")
    pg.wait_for_timeout(800)
    pg.click("#startBtn")
    pg.wait_for_timeout(1000)
    if pg.locator("#asrNoticeOk").is_visible():
        pg.click("#asrNoticeOk")
    pg.click("nav.tabs [data-go=course]")
    pg.wait_for_timeout(400)
    pg.click(f".node[title^='{lesson}']")
    pg.locator("#actBtns button", has_text=LABELS[lang]["start"]).first.click()
    pg.wait_for_timeout(1200)
    return pg, errs


def step_text(pg):
    return pg.text_content("#actBig") or ""


def sound_step(pg, mode, out, shot=None):
    """Plays the sound until the step ends by itself; False if it never does."""
    before = step_text(pg)
    pg.evaluate(f"fakeMode('{mode}')")
    if shot:
        pg.wait_for_timeout(3500)
        pg.screenshot(path=f"{out}/{shot}.png")
    try:
        pg.wait_for_function("t => (document.querySelector('#actBig')?.textContent ?? '') !== t", arg=before, timeout=30000)
        return True
    except Exception:
        return False
    finally:
        pg.evaluate("fakeMode('off')")
        pg.wait_for_timeout(800)


def result(pg):
    pg.wait_for_selector("#actResult .stars", timeout=30000)
    pg.wait_for_timeout(800)
    return pg.locator("#actResult .stars span.on").count(), pg.text_content("#actResult") or ""


def run(browser, base, out):
    problems = []
    # Every sound step heard: the star.
    pg, errs = open_lesson(browser, base, "sk", "1.1")
    for mode in ["vowels", "trill"]:
        if not sound_step(pg, mode, out, shot=f"warm-sk-{mode}"):
            problems.append(f"warm-up 1.1: the {mode} step never heard its sound")
    pg.locator("#actBtns button", has_text=LABELS["sk"]["done"]).first.click()  # cheek puffs: silent
    pg.wait_for_timeout(1200)
    if not sound_step(pg, "bursts", out, shot="warm-sk-bursts"):
        problems.append("warm-up 1.1: the bursts step never heard its sound")
    stars, text = result(pg)
    pg.screenshot(path=f"{out}/warm-sk-result.png")
    if stars != 1:
        problems.append(f"warm-up 1.1 all heard: {stars} stars, want 1 ({text})")
    problems += [f"warm-up sk: {e}" for e in errs]
    pg.context.close()
    # Every step skipped: no star, and the count says so.
    pg, errs = open_lesson(browser, base, "en", "1.1")
    for _ in range(4):
        pg.locator("#actBtns button").first.click(timeout=20000)
        pg.wait_for_timeout(300)
    stars, text = result(pg)
    pg.screenshot(path=f"{out}/warm-en-skipped.png")
    if stars != 0 or "0 of 3" not in text:
        problems.append(f"warm-up 1.1 all skipped: {stars} stars, want 0 and 'Heard 0 of 3' ({text})")
    problems += [f"warm-up en: {e}" for e in errs]
    pg.context.close()
    # The hum step (the last of 1.3) ends by itself.
    pg, errs = open_lesson(browser, base, "sk", "1.3")
    for _ in range(3):  # massage, yawn, breath
        pg.locator("#actBtns button").first.click(timeout=20000)
        pg.wait_for_timeout(300)
    pg.evaluate("fakeMode('hum')")
    stars, _ = result(pg)
    if stars != 1:
        problems.append(f"warm-up 1.3 hum heard: {stars} stars, want 1")
    problems += [f"warm-up 1.3: {e}" for e in errs]
    pg.context.close()
    return problems
