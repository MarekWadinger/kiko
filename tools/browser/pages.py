"""Every landing page loads without errors and links to nothing missing, on a phone and a desktop."""

PAGES = ["", "sk/", "sing/", "sing/sk/", "talk/", "talk/sk/"]


def run(browser, base, out):
    problems = []
    for width, tag in [(390, "m"), (1280, "d")]:
        ctx = browser.new_context(viewport={"width": width, "height": 844})
        for path in PAGES:
            pg = ctx.new_page()
            bad = []
            pg.on("response", lambda r, bad=bad: r.status >= 400 and bad.append(f"{r.status} {r.url}"))
            pg.on("pageerror", lambda e, bad=bad: bad.append(f"error {e}"))
            pg.goto(base + path)
            pg.wait_for_timeout(1500)
            links = pg.eval_on_selector_all("a[href]", "as => as.map(a => a.href).filter(h => h.startsWith(location.origin))")
            for link in set(links):
                r = ctx.request.get(link.split("#")[0])
                if r.status >= 400:
                    bad.append(f"link {r.status} {link}")
            pg.screenshot(path=f"{out}/page-{tag}-{path.replace('/', '_') or 'root'}.png")
            problems += [f"{tag} /{path}: {b}" for b in bad]
            pg.close()
        ctx.close()
    return problems
