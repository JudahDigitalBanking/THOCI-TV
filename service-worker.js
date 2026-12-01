const CACHE_NAME = "thoci-tv-shell-v56";
const APP_SHELL = ["./", "./index.html", "./manifest.webmanifest", "./international-platform.js", "./media-library.js", "./tv-scheduler.js", "./newsletter-slides.js", "./heirs-online-church.js", "./heirs-online-church.css", "./global-data-saver.js"];
self.addEventListener("message", event => {
  if (event.data?.type === "SKIP_WAITING") self.skipWaiting();
});
self.addEventListener("install", event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE_NAME);
    await cache.addAll(APP_SHELL);
    await self.skipWaiting();
  })());
});
self.addEventListener("activate", event => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter(key => key.startsWith("thoci-tv-shell-") && key !== CACHE_NAME).map(key => caches.delete(key)));
    await self.clients.claim();
  })());
});
async function addChurchAssets(response) {
  if (!response || !response.ok) return response;
  const type = response.headers.get("content-type") || "";
  if (!type.includes("text/html")) return response;
  const html = await response.text();
  if (html.includes("heirs-online-church.js")) return new Response(html, {status:response.status,statusText:response.statusText,headers:response.headers});
  const enhanced = html
    .replace("</head>", '<link rel="stylesheet" href="./heirs-online-church.css?v=1"></head>')
    .replace("</body>", '<script defer src="./heirs-online-church.js?v=1"></script></body>');
  const headers = new Headers(response.headers);
  headers.delete("content-length");
  headers.delete("content-encoding");
  return new Response(enhanced, {status:response.status,statusText:response.statusText,headers});
}
self.addEventListener("fetch", event => {
  const request = event.request;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.includes("/rest/") || url.pathname.includes("/auth/") || url.pathname.includes("/storage/")) return;
  if (request.mode === "navigate") {
    event.respondWith((async () => {
      try {
        const fresh = await fetch(request, { cache: "no-store" });
        if (fresh && fresh.ok) {
          const cache = await caches.open(CACHE_NAME);
          cache.put("./index.html", fresh.clone());
        }
        return await addChurchAssets(fresh);
      } catch (_) {
        const cached=(await caches.match("./index.html")) || (await caches.match("./"));
        return await addChurchAssets(cached);
      }
    })());
    return;
  }
  event.respondWith((async () => {
    const cached = await caches.match(request);
    if (cached) return cached;
    try {
      const response = await fetch(request);
      if (response && response.ok) {
        const cache = await caches.open(CACHE_NAME);
        cache.put(request, response.clone());
      }
      return response;
    } catch (_) {
      return cached || Response.error();
    }
  })());
});