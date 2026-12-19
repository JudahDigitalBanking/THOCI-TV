const CACHE_NAME = "thoci-tv-shell-v114";
const APP_SHELL = [
  "./", "./index.html", "./connect.html", "./news.html", "./multitv.html", "./thoci-connect.js?v=facebook-groups-post-edit-20261214-v5", "./thoci-connect.css?v=facebook-groups-performance-20261214-v1", "./thoci-portals.js?v=20261210-5", "/tv.html", "./manifest.webmanifest", "./logo.svg",
  "./international-platform.js?v=gallery-images-fix-20261215", "./media-library.js", "./newsletter-slides.js?v=2",
  "./linear-tv.js?v=14", "./radio-station.js?v=1.0.21", "./heirs-online-church.js?v=59",
  "./heirs-online-church.css?v=46", "./data-saver.js?v=4",
  "./global-data-saver.js?v=3", "./free-phone-studio.js", "./live-alerts.js?v=5", "./broadcast-push.js"
];
self.addEventListener("message", event => {
  if (event.data?.type === "SKIP_WAITING") self.skipWaiting();
});
self.addEventListener("install", event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE_NAME);
    // Warm each shell asset independently. A single optional/missing asset
    // must never abort the whole service-worker install and leave the app
    // stuck on an older worker or a broken offline cache.
    await Promise.all(APP_SHELL.map(async path => {
      try { await cache.add(path); }
      catch (error) { console.warn("THOCI optional shell asset skipped:", path, error); }
    }));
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
  let enhanced = html;
  if (!enhanced.includes("heirs-online-church.js")) {
    enhanced = enhanced.replace("</head>", '<link rel="stylesheet" href="./heirs-online-church.css?v=46"></head>')
      .replace("</body>", '<script defer src="./heirs-online-church.js?v=59"></script></body>');
  }
  if (!enhanced.includes("broadcast-push.js")) enhanced = enhanced.replace("</body>", '<script defer src="./broadcast-push.js?v=1"></script></body>');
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
  if (request.mode === "navigate" && url.pathname.endsWith("/connect.html")) {
    event.respondWith((async () => {
      const cache = await caches.open(CACHE_NAME);
      const cached = await cache.match("./connect.html");
      const refresh = fetch(request, {cache:"no-store"}).then(async fresh => {
        if (fresh && fresh.ok) await cache.put("./connect.html", fresh.clone());
        return fresh;
      });
      if (cached) { event.waitUntil(refresh.catch(() => {})); return cached; }
      try { return await refresh; } catch (_) { return Response.error(); }
    })());
    return;
  }
  if (request.mode === "navigate") {
    event.respondWith((async () => {
      try {
        const fresh = await fetch(request, { cache: "no-store" });
        if (fresh && fresh.ok) {
          const cache = await caches.open(CACHE_NAME);
          const isTvPage = url.pathname.endsWith("/tv.html");
          const isNewsPage = url.pathname.endsWith("/news.html");
          const isMultiTvPage = url.pathname.endsWith("/multitv.html");
          const isPresenterPage = ["/tv-presenter.html", "/radio-presenter.html", "/presenter-live.html"].includes(url.pathname);
          if (!isPresenterPage) cache.put(isTvPage ? "./tv.html" : (isNewsPage ? "./news.html" : (isMultiTvPage ? "./multitv.html" : "./index.html")), fresh.clone());
        }
        if (url.pathname.endsWith("/tv.html") || url.pathname.endsWith("/connect.html") || url.pathname.endsWith("/news.html") || url.pathname.endsWith("/multitv.html") || ["/tv-presenter.html", "/radio-presenter.html", "/presenter-live.html"].includes(url.pathname)) return fresh;
        return await addChurchAssets(fresh);
      } catch (_) {
        const isTvPage = url.pathname.endsWith("/tv.html");
        const isNewsPage = url.pathname.endsWith("/news.html");
        const isMultiTvPage = url.pathname.endsWith("/multitv.html");
        const isPresenterPage = ["/tv-presenter.html", "/radio-presenter.html", "/presenter-live.html"].includes(url.pathname);
        if (isPresenterPage) return Response.error();
        const cached = isTvPage
          ? (await caches.match("./tv.html"))
          : (isNewsPage ? (await caches.match("./news.html")) : (isMultiTvPage ? (await caches.match("./multitv.html")) : ((await caches.match("./index.html")) || (await caches.match("./")))));
        if (url.pathname.endsWith("/tv.html") || url.pathname.endsWith("/connect.html") || url.pathname.endsWith("/news.html") || url.pathname.endsWith("/multitv.html")) return cached || Response.error();
        return await addChurchAssets(cached);
      }
    })());
    return;
  }
  if (/\.(?:js|css)$/i.test(url.pathname)) {
    event.respondWith((async () => {
      const cache = await caches.open(CACHE_NAME);
      const cached = await cache.match(request);
      const refresh = fetch(request, {cache:"no-store"}).then(async fresh => {
        if (fresh && fresh.ok) await cache.put(request, fresh.clone());
        return fresh;
      });
      if (cached) { event.waitUntil(refresh.catch(() => {})); return cached; }
      try { return await refresh; } catch (_) { return Response.error(); }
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
    const title = data.title || "THOCI TV";
    const options = {
      body: data.body || "A THOCI notification is waiting for you.",
      icon: "./logo.svg",
      badge: "./logo.svg",
      tag: data.tag || "thoci-alert",
      renotify: true,
      data: { url: data.url || "/#live" }
    };
    await self.registration.showNotification(title, options);
  })());
});
self.addEventListener("notificationclick", event => {
  event.notification.close();
  const target = new URL(event.notification.data?.url || "/#live", self.location.origin).href;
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
