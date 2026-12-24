"""Kiko Talk end to end with a fake microphone and a fake speech recogniser.

A warm-up, one lesson of each kind (say, pairs, twister, read) and today's session, in Slovak on a
phone and in English on a desktop. Fails on any page error or a lesson that never reaches its result.
"""

import json

# Fake mic: a buzz with harmonics whose level follows a syllable train when "speaking", else near silence.
# The speech recognition stub starts the fake speech for the target on screen, then reports it as heard.
FAKE = r"""
(() => {
  let ctx, gain, osc = [];
  window.fakeSpeak = (sec, rate = 4.5) => {
    if (!ctx) return;
    const t0 = ctx.currentTime + 0.05, n = Math.max(2, Math.round(sec * 100)), curve = new Float32Array(n);
    for (let i = 0; i < n; i++) { const t = i / 100; curve[i] = 0.25 * Math.sin(Math.PI * ((t * rate) % 1)) ** 2; }
    curve[n - 1] = 0.0002;
    gain.gain.cancelScheduledValues(0);
    gain.gain.setValueCurveAtTime(curve, t0, sec);
    for (const [o, h] of osc) { o.frequency.cancelScheduledValues(0); o.frequency.setValueAtTime(170 * h, t0); o.frequency.linearRampToValueAtTime(240 * h, t0 + sec * 0.6); o.frequency.linearRampToValueAtTime(160 * h, t0 + sec); }
    return sec;
  };
  MediaDevices.prototype.getUserMedia = async () => {
    ctx = new AudioContext(); ctx.resume().catch(() => {});
    const d = ctx.createMediaStreamDestination(); gain = ctx.createGain(); gain.gain.value = 0.0002; gain.connect(d);
    for (const [h, a] of [[1, 1], [2, .5], [3, .3]]) { const o = ctx.createOscillator(), og = ctx.createGain(); o.frequency.value = 200 * h; og.gain.value = a; o.connect(og).connect(gain); o.start(); osc.push([o, h]); }
    return d.stream;
  };
  const syl = (s) => (s.toLowerCase().match(/[aáäeéiíoóôuúyý]+|(?<![aeiouy])[rlŕĺ](?![aeiouy])/g) || []).length;
  window.webkitSpeechRecognition = class {
    start() {
      const target = document.querySelector('#actBig .target')?.textContent ?? '';
      const reps = /(\d+)/.exec(document.querySelector('#actBig .reps')?.textContent ?? '')?.[1] ?? 1;
      const sec = Math.max(1.2, syl(target) * reps / 4.5);
      window.fakeSpeak(sec);
      this.timer = setTimeout(() => {
        const text = Array(+reps).fill(target).join(' ');
        const r = [{ transcript: text }]; r.isFinal = true;
        this.onresult?.({ resultIndex: 0, results: [r] });
      }, sec * 1000);
    }
    stop() { setTimeout(() => this.onend?.(), 50); }
    abort() { clearTimeout(this.timer); this.onend?.(); }
  };
  const voices = [{ lang: 'sk-SK', name: 'Laura', localService: true }, { lang: 'en-US', name: 'Samantha', localService: true }];
  window.SpeechSynthesisUtterance = class { constructor(t) { this.text = t; } };
  Object.defineProperty(window, 'speechSynthesis', { value: { getVoices: () => voices, speak(u) { window.spoken = (window.spoken || 0) + 1; setTimeout(() => u.onend?.(), 300); }, cancel() {}, addEventListener() {} } });
})();
"""
UNLOCK = """(() => { const lang = localStorage.unlockLang; if (!lang) return; delete localStorage.unlockLang; const s = JSON.parse(localStorage['talk.stats'] || '{}'); s.lessons = s.lessons || {};
  for (const u of ['1.1','1.2','1.3','1.4','2.1','2.2','2.3','2.4','3.1','3.2','3.3','3.4','4.1','4.2','4.3','4.4','4.5','5.1','5.2','5.3','5.4','6.1','6.2','6.3','7.1','7.2','7.3','7.4','8.1','8.2','8.3','8.4'])
    s.lessons[lang + ':' + u] = s.lessons[lang + ':' + u] || { best: 0.7, stars: 1, plays: 1 };
  localStorage['talk.stats'] = JSON.stringify(s); })();"""

LABELS = {
    "sk": dict(start="Začať", speak="Hovoriť", done="Hotovo", again="Skúsiť znova"),
    "en": dict(start="Start", speak="Speak", done="Done", again="Try again"),
}


def click_btn(pg, text, timeout=60000):
    pg.locator("#actBtns button", has_text=text).first.click(timeout=timeout)


def takes(pg, L, maxn=12):
    """Runs takes until the lesson's end buttons show; returns each take's score."""
    out = []
    for _ in range(maxn):
        pg.wait_for_selector(f"#actBtns button:has-text('{L['speak']}'), #actBtns button:has-text('{L['done']}')", timeout=90000)
        if not pg.locator("#actBtns button", has_text=L["speak"]).count():
            return out
        click_btn(pg, L["speak"])
        pg.wait_for_selector(f"#actBtns button:has-text('{L['again']}')", timeout=90000)
        out.append(pg.text_content("#actResult .score, #actResult .huge"))
        pg.locator("#actBtns button").first.click()
    return out


def warm(pg, steps):
    # A silent step shows Done and a sound step Next; the first button ends either.
    for _ in range(steps):
        pg.locator("#actBtns button").first.click(timeout=20000)
        pg.wait_for_timeout(150)


def one(browser, base, out, lang, width, height):
    L, tag = LABELS[lang], f"{lang}-{width}"
    pg = browser.new_context(viewport={"width": width, "height": height}).new_page()
    errs = []
    pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.on("console", lambda m: m.type == "error" and errs.append("console: " + m.text))
    pg.add_init_script(FAKE)
    pg.add_init_script(UNLOCK)
    pg.goto(f"{base}talk/app.html?lang={lang}")
    pg.wait_for_timeout(800)
    pg.click("#startBtn")
    pg.wait_for_timeout(1200)
    pg.click("#asrNoticeOk")
    pg.click("nav.tabs [data-go=course]")
    pg.wait_for_timeout(400)
    pg.click(".node[title^='1.1']")
    click_btn(pg, L["start"])
    pg.wait_for_timeout(1500)
    warm(pg, 4)
    pg.wait_for_selector(f"#actBtns button:has-text('{L['done']}')")
    pg.screenshot(path=f"{out}/talk-{tag}-warm-result.png")
    click_btn(pg, L["done"])
    pg.evaluate(f"localStorage.unlockLang = '{lang}'")
    pg.reload()
    pg.click("#startBtn")
    pg.wait_for_timeout(500)
    res = {}
    for lid, name in [("2.1", "say"), ("4.1" if lang == "sk" else "6.1", "pairs"), ("7.1", "twister"), ("8.5", "read")]:
        pg.click("nav.tabs [data-go=course]")
        pg.wait_for_timeout(300)
        pg.click(f".node[title^='{lid}']")
        click_btn(pg, L["start"])
        res[lid] = takes(pg, L)
        pg.wait_for_timeout(600)
        pg.screenshot(path=f"{out}/talk-{tag}-{name}-result.png")
        click_btn(pg, L["done"])
    pg.click("nav.tabs [data-go=home]")
    pg.click("#todayBtn")
    click_btn(pg, L["start"])
    warm(pg, 3)
    res["today"] = takes(pg, L)
    pg.wait_for_timeout(600)
    pg.screenshot(path=f"{out}/talk-{tag}-today-done.png")
    click_btn(pg, L["done"])
    for name in ["practice", "progress"]:
        pg.click(f"nav.tabs [data-go={name}]")
        pg.wait_for_timeout(400)
        pg.screenshot(path=f"{out}/talk-{tag}-{name}.png", full_page=True)
    print(f"  talk {tag}:", json.dumps(res, ensure_ascii=False))
    pg.context.close()
    return [f"talk {tag}: {e}" for e in errs] + [f"talk {tag}: lesson {k} had no take" for k, v in res.items() if not v]


def run(browser, base, out):
    return one(browser, base, out, "sk", 390, 844) + one(browser, base, out, "en", 1440, 900)
