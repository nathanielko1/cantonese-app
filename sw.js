// Lets the app open without internet. It always tries the network first, so
// updates show up as usual, and uses its saved copy if that fails or is slow.
const CACHE = "cantonese-lessons";
const WAIT = 5000; // milliseconds before using the saved copy
const FILES = [
  "./", "style.css", "audio.js", "words.js", "exercises.js", "app.js", "phrases.json",
  "manifest.json", "icon-180.png", "icon-192.png", "icon-512.png",
];

self.addEventListener("install", (event) => {
  const fresh = FILES.map((file) => new Request(file, { cache: "reload" }));
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(fresh)));
  self.skipWaiting();
});

self.addEventListener("activate", (event) => event.waitUntil(self.clients.claim()));

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET" || !request.url.startsWith(self.registration.scope)) return;
  event.respondWith(answer(event));
});

async function answer(event) {
  const { url } = event.request;
  const cache = await caches.open(CACHE);
  const saved = await cache.match(url, { ignoreSearch: true });
  const giveUp = new AbortController();
  const timer = saved && setTimeout(() => giveUp.abort(), WAIT);
  try {
    const response = await fetch(url, { cache: "no-cache", signal: giveUp.signal });
    if (response.ok) event.waitUntil(cache.put(url, response.clone()).catch(() => {}));
    return response;
  } catch (error) {
    if (saved) return saved;
    throw error;
  } finally {
    clearTimeout(timer);
  }
}
