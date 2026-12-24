"""Both apps start offline from their service worker, with Kiko drawn."""


def run(browser, base, out):
    problems = []
    for app in ["sing", "talk"]:
        ctx = browser.new_context()
        pg = ctx.new_page()
        errs = []
        pg.on("pageerror", lambda e, errs=errs: errs.append(str(e)))
        pg.goto(f"{base}{app}/app.html")
        pg.wait_for_function("navigator.serviceWorker.controller !== null", timeout=20000)
        pg.wait_for_timeout(4000)  # the worker finishes precaching after it takes control
        ctx.set_offline(True)
        pg.reload()
        pg.wait_for_timeout(2500)
        if not pg.evaluate("!!document.querySelector('kiko-bird')?.shadowRoot"):
            problems.append(f"{app}: no Kiko offline")
        pg.screenshot(path=f"{out}/offline-{app}.png")
        problems += [f"{app} offline: {e}" for e in errs]
        ctx.close()
    return problems
