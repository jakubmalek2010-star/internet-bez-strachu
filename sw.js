// Pamięć strony na telefonie – dzięki temu otwiera się bez internetu.
const V = "ibs-v3";
const SHELL = ["./", "./index.html", "./manifest.webmanifest", "./icon-192.png", "./icon-512.png", "./apple-touch-icon.png"];
const CDN = /^(fonts\.googleapis\.com|fonts\.gstatic\.com)$/;

self.addEventListener("install", e => {
  e.waitUntil(caches.open(V).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", e => {
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== V).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", e => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);

  // Strona: najpierw internet (żeby łapać aktualizacje), bez internetu – zapisana wersja.
  if (url.origin === location.origin) {
    if (req.mode === "navigate") {
      e.respondWith(
        fetch(req)
          .then(res => { const copy = res.clone(); caches.open(V).then(c => c.put("./index.html", copy)); return res; })
          .catch(() => caches.match("./index.html"))
      );
      return;
    }
    e.respondWith(caches.match(req).then(hit => hit || fetch(req)));
    return;
  }

  // Czcionki: z pamięci, w tle odświeżane.
  if (CDN.test(url.hostname)) {
    e.respondWith(caches.open(V).then(async c => {
      const hit = await c.match(req);
      const net = fetch(req)
        .then(res => { if (res.ok || res.type === "opaque") c.put(req, res.clone()); return res; })
        .catch(() => hit);
      return hit || net;
    }));
  }
});
