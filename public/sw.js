const CACHE_PREFIX = "gfw-pwa-";
const CACHE_NAME = `${CACHE_PREFIX}v1`;
const OFFLINE_URL = "/offline";
const PRECACHE_URLS = [
  OFFLINE_URL,
  "/icons/icon-192x192.png",
  "/icons/icon-512x512.png",
  "/icons/icon-maskable-512x512.png",
];
const SENSITIVE_PREFIXES = [
  "/panel",
  "/mapa",
  "/activar-cuenta",
  "/recuperar-contrasena",
  "/iniciar-sesion",
  "/registro",
];

function isSensitivePath(pathname) {
  return SENSITIVE_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`),
  );
}

function isApiPath(pathname) {
  return pathname === "/api" || pathname.startsWith("/api/");
}

self.addEventListener("install", (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(CACHE_NAME);
      await cache.addAll(PRECACHE_URLS);
      await self.skipWaiting();
    })(),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      const cacheNames = await caches.keys();
      await Promise.all(
        cacheNames
          .filter(
            (name) => name.startsWith(CACHE_PREFIX) && name !== CACHE_NAME,
          )
          .map((name) => caches.delete(name)),
      );
      await self.clients.claim();
    })(),
  );
});

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin || isApiPath(url.pathname)) return;

  if (request.mode === "navigate") {
    event.respondWith(
      (async () => {
        try {
          return await fetch(request);
        } catch {
          const cache = await caches.open(CACHE_NAME);
          return (
            (await cache.match(OFFLINE_URL)) ??
            new Response("Sin conexión", {
              status: 503,
              headers: { "Content-Type": "text/plain; charset=utf-8" },
            })
          );
        }
      })(),
    );
    return;
  }

  if (isSensitivePath(url.pathname)) return;

  const isPublicStatic =
    url.pathname.startsWith("/_next/static/") ||
    url.pathname.startsWith("/icons/");
  if (!isPublicStatic) return;

  const cachePromise = caches.open(CACHE_NAME);
  const cachedResponse = cachePromise.then((cache) => cache.match(request));
  const refresh = cachePromise.then((cache) =>
    fetch(request)
      .then(async (response) => {
        if (response.status === 200 && response.type === "basic") {
          await cache.put(request, response.clone());
        }
        return response;
      })
      .catch(() => null),
  );
  event.waitUntil(refresh.then(() => undefined));
  event.respondWith(
    (async () =>
      (await cachedResponse) ?? (await refresh) ?? Response.error())(),
  );
});
