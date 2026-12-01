const SHELL_CACHE = "knownexus-shell-v2";
const SHELL_ENTRY = "/static/app/index.html";

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(SHELL_CACHE)
      .then((cache) => cache.addAll([SHELL_ENTRY, "/static/app/favicon.svg"]))
      .catch(() => undefined)
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(keys.filter((k) => k !== SHELL_CACHE).map((k) => caches.delete(k))),
      )
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  // Never intercept backend API requests or dynamic data endpoints.
  if (url.pathname.startsWith("/api/")) return;

  if (url.pathname.startsWith("/static/app/assets/")) {
    event.respondWith(
      caches.match(req).then((cached) => {
        const fetched = fetch(req)
          .then((res) => {
            if (res.ok) {
              const copy = res.clone();
              void caches.open(SHELL_CACHE).then((c) => c.put(req, copy));
            }
            return res;
          })
          .catch(() => cached ?? new Response("", { status: 504, statusText: "Offline" }));
        return cached || fetched;
      }),
    );
    return;
  }

  if (req.mode === "navigate" && url.pathname.startsWith("/static/app")) {
    event.respondWith(
      fetch(req)
        .then((res) => {
          if (res.ok) {
            const copy = res.clone();
            void caches.open(SHELL_CACHE).then((c) => c.put(SHELL_ENTRY, copy));
          }
          return res;
        })
        .catch(async () => {
          const cached = await caches.match(SHELL_ENTRY);
          return (
            cached ??
            new Response("离线模式：请启动本地 KnowNexus 服务后重试。", {
              status: 503,
              headers: { "Content-Type": "text/plain;charset=utf-8" },
            })
          );
        }),
    );
  }
});
