/** Keeps the whole study app on the device. Only answers for /saa/. */
const CACHE = "saa-study-a18c6a6d2b1c"; // scripts/stamp-saa.mjs puts the version here when the site is built
const AREAS = ["iam", "vpc", "compute", "storage", "db", "resil", "decouple", "security", "cost", "edge"];
const FILES = [
  "./", "style.css", "app.js", "logic.js", "visuals.js", "sims.js", "manifest.webmanifest", "icon-192.png", "icon-512.png",
  "content/notes.json",
  ...AREAS.flatMap((area) => [`content/${area}.json`, `visuals/${area}.json`]),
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

/**
 * Answers from the device, and only from there: one version is never mixed with another. A new version
 * arrives as a changed sw.js, which first downloads everything and then takes over.
 */
self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET" || new URL(request.url).origin !== location.origin) return;
  const key = request.mode === "navigate" ? new URL("./", location).href : request.url;
  event.respondWith(caches.open(CACHE).then((cache) => cache.match(key)).then((saved) => saved ?? fetch(request)));
});
