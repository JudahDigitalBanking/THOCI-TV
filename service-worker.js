const CACHE_NAME = "thoci-tv-shell-v82";
const APP_SHELL = [
  "./", "./index.html", "/tv.html", "./manifest.webmanifest", "./logo.svg",
  "./international-platform.js", "./media-library.js", "./newsletter-slides.js?v=3",
  "./linear-tv.js?v=10", "./radio-station.js?v=1.0.21", "./heirs-online-church.js?v=59",
  "./heirs-online-church.css?v=46", "./data-saver.js?v=4",
  "./global-data-saver.js?v=1", "./free-phone-studio.js", "./live-alerts.js?v=4"
];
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
    .replace("</head>", '<link rel="stylesheet" href="./heirs-online-church.css?v=46"></head>')
    .replace("</body>", '<script defer src="./heirs-online-church.js?v=59"></script></body>');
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
          const isTvPage = url.pathname.endsWith("/tv.html");
          cache.put(isTvPage ? "./tv.html" : "./index.html", fresh.clone());
        }
        if (url.pathname.endsWith("/tv.html")) return fresh;
        return await addChurchAssets(fresh);
      } catch (_) {
        const isTvPage = url.pathname.endsWith("/tv.html");
        const cached = isTvPage
          ? (await caches.match("./tv.html"))
          : ((await caches.match("./index.html")) || (await caches.match("./")));
        if (url.pathname.endsWith("/tv.html")) return cached || Response.error();
        return await addChurchAssets(cached);
      }
    })());
    return;
  }
  if (/\.(?:js|css)$/i.test(url.pathname)) {
    event.respondWith((async () => {
      const cache = await caches.open(CACHE_NAME);
      try {
        const fresh = await fetch(request, {cache:"no-store"});
        if (fresh && fresh.ok) await cache.put(request, fresh.clone());
        return fresh;
      } catch (_) {
        return (await cache.match(request)) || Response.error();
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
self.addEventListener("push", event => {
  event.waitUntil((async () => {
    let data = {};
    try { data = event.data ? event.data.json() : {}; } catch (_) {}
    const title = data.title || "THOCI Dream Centre";
    const options = {
      body: data.body || "A new private request has been submitted.",
      icon: "./logo.svg",
      badge: "./logo.svg",
      tag: data.tag || "thoci-dream-alert",
      renotify: true,
      data: { url: data.url || "/dream-centre.html#adminArea" }
    };
    await self.registration.showNotification(title, options);
  })());
});
self.addEventListener("notificationclick", event => {
  event.notification.close();
  const target = new URL(event.notification.data?.url || "/dream-centre.html#adminArea", self.location.origin).href;
  event.waitUntil((async () => {
    const windows = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
    for (const client of windows) {
      if (new URL(client.url).origin === self.location.origin) {
        await client.navigate(target);
        return client.focus();
      }
    }
    return self.clients.openWindow(target);
  })());
});
