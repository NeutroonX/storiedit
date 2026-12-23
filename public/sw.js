// Keeps opened pages, code and film art usable offline. Diary and film data always come from the network.
const PAGES = "pages-v1";
const FILES = "files-v1";
const ART = "art-v1";
const MAX_ART = 300;

self.addEventListener("install", (event) => {
  self.skipWaiting();
  // Where browsers allow it, reports never pass through here at all.
  if (event.addRoutes) event.waitUntil(event.addRoutes({ condition: { urlPattern: "/api/telemetry" }, source: "network" }).catch(() => {}));
});

self.addEventListener("activate", (event) => {
  const keep = [PAGES, FILES, ART];
  event.waitUntil(
    caches
      .keys()
      .then((names) => Promise.all(names.filter((name) => !keep.includes(name)).map((name) => caches.delete(name))))
      .then(() => self.clients.claim()),
  );
});

async function store(name, request, response, limit) {
  const cache = await caches.open(name);
  await cache.put(request, response);
  if (!limit) return;
  const keys = await cache.keys();
  await Promise.all(keys.slice(0, Math.max(0, keys.length - limit)).map((key) => cache.delete(key)));
}

async function cacheFirst(event, name, limit) {
  const hit = await caches.match(event.request);
  if (hit) return hit;
  const response = await fetch(event.request);
  if (response.ok) event.waitUntil(store(name, event.request, response.clone(), limit));
  return response;
}

async function networkFirst(event) {
  try {
    const response = await fetch(event.request);
    if (response.ok) event.waitUntil(store(PAGES, event.request, response.clone()));
    return response;
  } catch (error) {
    const hit = (await caches.match(event.request, { ignoreSearch: true })) ?? (await caches.match("/"));
    if (hit) return hit;
    throw error;
  }
}

self.addEventListener("fetch", (event) => {
  const { request } = event;
  const url = new URL(request.url);
  // A page that is closing cannot finish sending its last report, but this worker can.
  if (url.origin === location.origin && url.pathname === "/api/telemetry") return event.respondWith(fetch(request));
  if (request.method !== "GET" || url.origin !== location.origin) return;
  if (request.mode === "navigate") event.respondWith(networkFirst(event));
  else if (url.pathname.startsWith("/_next/static/")) event.respondWith(cacheFirst(event, FILES));
  else if (url.pathname === "/api/img") event.respondWith(cacheFirst(event, ART, MAX_ART));
});
