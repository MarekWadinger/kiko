// Network first so updates arrive at once; the cache keeps the app working offline.
const CACHE = 'sing-v2';

// Band samples, one file every 3 half steps per instrument, mirroring KIT in band.js.
const pitched = (dir, lo, hi) => Array.from({ length: (hi - lo) / 3 + 1 }, (_, i) => `samples/${dir}/${lo + 3 * i}.mp3`);
const SAMPLES = [
  ...pitched('piano', 36, 84), ...pitched('strings', 48, 84), ...pitched('bass', 36, 60), ...pitched('celesta', 72, 87),
  ...['bells', 'kick', 'rim', 'shaker', 'snare'].map((d) => `samples/drums/${d}.mp3`),
];
// Everything app.html loads (app.js and its imports), plus both landing pages, so one visit is enough to go offline.
const CORE = [
  'app.html', './', 'index.html', 'sk/', 'sk/index.html', 'manifest.webmanifest',
  'app.js', 'band.js', 'course.js', 'engine.js', 'game.js', 'harmony.js', 'i18n.js', 'pitch.js', 'songlearn.js',
  'songs-classic.js', 'songs-sk.js', 'mascot.js', 'mascot2d.js', 'pip-model.js', 'pip3d-anim.js', 'pip3d-model.js',
  'pip3d-render.js', 'pip3d-rig.js',
  'icon-180.png', 'icon-180-plain.png', 'icon-192.png', 'icon-192-plain.png', 'icon-512-plain.png',
  'landing/img/course.jpg', 'landing/img/home.jpg', 'landing/img/sing.jpg', 'landing/img/voice.jpg',
];

self.addEventListener('install', (e) => {
  // allSettled: one missing file must not stop the rest from being cached. 'reload' skips a stale HTTP cache.
  e.waitUntil(
    caches.open(CACHE)
      .then((c) => Promise.allSettled([...CORE, ...SAMPLES].map((u) => c.add(new Request(u, { cache: 'reload' })))))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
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
