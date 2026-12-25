/** Keeps the whole study app on the device. Only answers for /saa/. */
const CACHE = "saa-study-v1";
const AREAS = ["iam", "vpc", "compute", "storage", "db", "resil", "decouple", "security", "cost", "edge"];
const FILES = [
  "./", "style.css", "app.js", "logic.js", "manifest.webmanifest", "icon-192.png", "icon-512.png",
  ...AREAS.map((area) => `content/${area}.json`),
];

self.addEventListener("install", (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    await cache.addAll(FILES.map((file) => new Request(file, { cache: "reload" })));
    await self.skipWaiting();
  })());
});

self.addEventListener("activate", (event) => {
  event.waitUntil((async () => {
    const names = await caches.keys();
    await Promise.all(names.filter((name) => name.startsWith("saa-study-") && name !== CACHE).map((name) => caches.delete(name)));
    await self.clients.claim();
  })());
});

/** Answers from the device at once, and fetches a newer copy for the next visit when there is a connection. */
self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET" || new URL(request.url).origin !== location.origin) return;
  const key = request.mode === "navigate" ? new URL("./", location).href : request.url;
  const fresh = fetch(request.mode === "navigate" ? key : request, { cache: "no-cache" }).then(async (response) => {
    if (response.ok) await (await caches.open(CACHE)).put(key, response.clone());
    return response;
  });
  event.waitUntil(fresh.catch(() => {}));
  event.respondWith(caches.open(CACHE).then((cache) => cache.match(key)).then((saved) => saved ?? fresh));
});
