/* eslint-disable no-restricted-globals */
/**
 * Asogli Hall service worker.
 *
 * Auth is cookie based, so authenticated HTML is never written to a cache.
 * Only static assets are cached, plus a precached offline fallback page.
 */

const VERSION = "asogli-v1";
const STATIC_CACHE = `${VERSION}-static`;
const PAGES_CACHE = `${VERSION}-pages`;

const OFFLINE_URL = "/offline";

const PRECACHE = [
  OFFLINE_URL,
  "/icons/icon-192.png",
  "/icons/icon-512.png",
  "/icons/apple-touch-icon.png",
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(STATIC_CACHE)
      .then((cache) => cache.addAll(PRECACHE))
      .then(() => self.skipWaiting())
      .catch(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => !key.startsWith(VERSION))
            .map((key) => caches.delete(key)),
        ),
      )
      .then(() => self.clients.claim()),
  );
});

/** Never intercept Supabase traffic. */
function isSupabase(url) {
  return (
    url.pathname.startsWith("/auth/v1") ||
    url.pathname.startsWith("/rest/v1") ||
    url.pathname.startsWith("/realtime/v1")
  );
}

/** Routes that must always hit the network. */
function isPrivate(url) {
  return (
    url.pathname.startsWith("/admin") ||
    url.pathname.startsWith("/student") ||
    url.pathname.startsWith("/api") ||
    url.pathname.startsWith("/activate") ||
    url.pathname.startsWith("/reset-password")
  );
}

function isStaticAsset(url) {
  return (
    url.pathname.startsWith("/_next/static/") ||
    url.pathname.startsWith("/icons/") ||
    /\.(?:png|jpg|jpeg|svg|webp|avif|ico|woff2?|css|js)$/.test(url.pathname)
  );
}

self.addEventListener("fetch", (event) => {
  const { request } = event;

  if (request.method !== "GET") return;

  const url = new URL(request.url);

  if (url.origin !== self.location.origin) return;
  if (isSupabase(url)) return;

  /*
   * Navigations: network only, fall back to the offline page.
   * Authenticated HTML is never cached.
   */
  if (request.mode === "navigate") {
    event.respondWith(
      fetch(request).catch(() =>
        caches
          .match(OFFLINE_URL, { cacheName: STATIC_CACHE })
          .then((cached) => cached ?? Response.error()),
      ),
    );
    return;
  }

  /* Private data routes: network only, no caching. */
  if (isPrivate(url)) return;

  /* Build output and other immutable assets: cache first. */
  if (isStaticAsset(url)) {
    event.respondWith(
      caches.match(request).then((cached) => {
        if (cached) return cached;

        return fetch(request)
          .then((response) => {
            if (response.ok && response.type === "basic") {
              const copy = response.clone();
              caches.open(STATIC_CACHE).then((cache) => cache.put(request, copy));
            }
            return response;
          })
          .catch(() => caches.match(request));
      }),
    );
    return;
  }

  /* Public pages: network first, cache as a fallback. */
  if (url.pathname === OFFLINE_URL || url.pathname === "/") {
    event.respondWith(
      fetch(request)
        .then((response) => {
          if (response.ok) {
            const copy = response.clone();
            caches.open(PAGES_CACHE).then((cache) => cache.put(request, copy));
          }
          return response;
        })
        .catch(() =>
          caches
            .match(request)
            .then((cached) => cached ?? caches.match(OFFLINE_URL)),
        ),
    );
  }
});

self.addEventListener("message", (event) => {
  if (event.data === "SKIP_WAITING") {
    self.skipWaiting();
  }
});
