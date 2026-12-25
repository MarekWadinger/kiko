// Network first so updates arrive at once; the cache keeps the app working offline.
// Every URL is relative, so the worker serves its own folder (talk/ inside the Kiko site), and it
// deletes only its own old caches: Kiko Sing's caches on the same origin start with 'sing'.
const CACHE = 'kiko-talk-v7';

// Everything app.html loads (app.js and its imports), plus both landing pages, so one visit is enough to go offline.
const CORE = [
  'app.html', './', 'index.html', 'sk/', 'sk/index.html', 'manifest.webmanifest',
  'app.js', 'analyzer.js', 'course.js', 'engine.js', 'game.js', 'i18n.js', 'mouth.js', 'pace.js', 'pitch.js', 'skills.js', 'speech.js', 'follow.js', 'warmcheck.js',
  '../bird/mascot.js', '../bird/mascot2d.js', '../bird/pip-model.js', '../bird/pip3d-anim.js', '../bird/pip3d-model.js',
  '../bird/pip3d-render.js', '../bird/pip3d-rig.js',
  'icon-180.png', 'icon-192.png', 'icon-512.png',
];

self.addEventListener('install', (e) => {
  // allSettled: one missing file must not stop the rest from being cached. 'reload' skips a stale HTTP cache.
  e.waitUntil(
    caches.open(CACHE)
      .then((c) => Promise.allSettled(CORE.map((u) => c.add(new Request(u, { cache: 'reload' })))))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith('kiko-talk') && k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

async function fromCache(req) {
  const hit = await caches.match(req, { ignoreSearch: true });
  if (hit) return hit;
  if (req.mode === 'navigate') {
    const app = await caches.match('app.html', { ignoreSearch: true });
    if (app) return app;
  }
  // respondWith needs a Response: undefined fails with "Returned response is null".
  return Response.error();
}

self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || !e.request.url.startsWith(self.location.origin)) return;
  // no-cache revalidates with the server, so an update shows up at once instead of after
  // GitHub Pages' 10-minute browser cache; unchanged files come back as a cheap 304.
  // The URL, not the request: a navigation request can't be re-sent with new options.
  e.respondWith(
    fetch(e.request.url, { cache: 'no-cache' })
      .then((r) => {
        if (!r.ok) return r;
        const copy = r.clone();
        e.waitUntil(caches.open(CACHE).then((c) => c.put(e.request, copy)));
        return r;
      })
      .catch(() => fromCache(e.request)),
  );
});
