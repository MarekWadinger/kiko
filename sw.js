// Network first so updates arrive at once; the cache keeps the app working offline.
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || !e.request.url.startsWith(self.location.origin)) return;
  // no-cache revalidates with the server, so an update shows up at once instead of after
  // GitHub Pages' 10-minute browser cache; unchanged files come back as a cheap 304.
  // The URL, not the request: a navigation request can't be re-sent with new options.
  e.respondWith(
    fetch(e.request.url, { cache: 'no-cache' })
      .then((r) => {
        const copy = r.clone();
        caches.open('sing').then((c) => c.put(e.request, copy));
        return r;
      })
      .catch(() => caches.match(e.request, { ignoreSearch: true })),
  );
});
