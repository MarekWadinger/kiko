"""Saved progress migrates on startup: an old, partly corrupted save loads, and a newer app's save is left alone."""

import json

# Unversioned and broken: days is not a map. The app must start, keep the rest and save it as version 1.
OLD = {
    "sing": ("stats", "settings", {"xp": 40, "days": "x", "notes": {"60": [3, 4]}, "ear": [1, 2]}),
    "talk": ("talk.stats", "talk.settings", {"xp": 40, "days": "x", "lessons": {"sk:1.1": {"stars": 2, "best": 0.8, "plays": 1}}}),
}


def run(browser, base, out):
    problems = []
    for app, (skey, setkey, old) in OLD.items():
        ctx = browser.new_context()
        pg = ctx.new_page()
        errs = []
        pg.on("pageerror", lambda e, errs=errs: errs.append(str(e)))
        url = f"{base}{app}/app.html?lang=en"
        # Saves are written from the landing page: the app saves its own state whenever it is left.
        pg.goto(base)
        seed = json.dumps(old)
        pg.evaluate("([k, s, v]) => { localStorage.clear(); localStorage.setItem(k, v); localStorage.setItem(s, 'null'); }", [skey, setkey, seed])
        pg.goto(url)
        pg.wait_for_function(f"(JSON.parse(localStorage.getItem({json.dumps(skey)})) || {{}}).v === 1", timeout=8000)
        saved = pg.evaluate(f"JSON.parse(localStorage.getItem({json.dumps(skey)}))")
        copy = pg.evaluate(f"JSON.parse(localStorage.getItem({json.dumps(skey + '.backup.v0')}) || 'null')")
        if saved.get("xp") != 40 or not isinstance(saved.get("days"), dict):
            problems.append(f"{app}: old save migrated to {str(saved)[:120]}")
        if not copy or copy.get("stats") != seed:
            problems.append(f"{app}: no copy of the save from before the migration")
        # A save from a newer app: shown read-only with an update message, never written back.
        newer = json.dumps({**old, "days": {}, "v": 99, "newThing": [1]})
        pg.goto(base)
        pg.evaluate("([k, v]) => localStorage.setItem(k, v)", [skey, newer])
        pg.goto(url)
        pg.wait_for_timeout(6000)  # past the 5 s autosave
        if pg.evaluate(f"localStorage.getItem({json.dumps(skey)})") != newer:
            problems.append(f"{app}: a newer app's save was overwritten")
        if "newer version" not in pg.inner_text("#start"):
            problems.append(f"{app}: no update message for a newer app's save")
        pg.screenshot(path=f"{out}/saves-{app}.png")
        problems += [f"{app} saves: {e}" for e in errs]
        ctx.close()
    return problems
