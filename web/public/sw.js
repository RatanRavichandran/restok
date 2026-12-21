// Service worker: offline app shell (network-first) + push notifications (no Firebase SDK needed here).
const CACHE = "restok-v1";

self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));

self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET") return;
  const u = new URL(req.url);
  // Only cache our own files and the Firebase JS modules; never touch Firestore/Auth API traffic.
  if (u.origin !== self.location.origin && u.hostname !== "www.gstatic.com") return;
  e.respondWith(
    (async () => {
      try {
        const res = await fetch(req);
        if (res.ok) (await caches.open(CACHE)).put(req, res.clone());
        return res;
      } catch (err) {
        const hit = await caches.match(req, { ignoreSearch: true });
        if (hit) return hit;
        throw err;
      }
    })()
  );
});

self.addEventListener("push", (event) => {
  let payload = {};
  try { payload = event.data.json(); } catch (_) {}
  const d = payload.data || payload.notification || payload;
  event.waitUntil(
    self.registration.showNotification(d.title || "Shopping list", {
      body: d.body || "",
      icon: "/icon-192.png",
      badge: "/icon-192.png",
      tag: d.tag || "restok",
      renotify: true,
      data: { url: d.url || "/" },
    })
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  event.waitUntil(
    (async () => {
      const all = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
      for (const c of all) if ("focus" in c) return c.focus();
      return self.clients.openWindow((event.notification.data && event.notification.data.url) || "/");
    })()
  );
});
