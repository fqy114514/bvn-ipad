const CACHE = "bvn33-v1";
const CORE = [
  "./",
  "index.html",
  "gamepad.js",
  "manifest.webmanifest",
  "icon-180.png",
  "icon-192.png",
  "icon-512.png",
  "ruffle/ruffle.js",
  "ruffle/ruffle_web_bg.QDRSAAAZ.wasm",
  "ruffle/ruffle_web-wasm_mvp_bg.UMWKJ7EM.wasm",
];

self.addEventListener("install", (e) => {
  e.waitUntil(
    caches.open(CACHE)
      .then((c) => c.addAll(CORE))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches.keys()
      .then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (e) => {
  if (e.request.method !== "GET") return;
  const url = new URL(e.request.url);
  if (url.origin !== location.origin) return;

  // 缓存优先（含 66MB 的 bvn33_game.swf：首次在线加载时顺带缓存，之后离线可玩）
  e.respondWith(
    caches.match(e.request, { ignoreSearch: true }).then((hit) => {
      if (hit) return hit;
      return fetch(e.request)
        .then((resp) => {
          if (resp && resp.ok && url.pathname.endsWith(".swf")) {
            const copy = resp.clone();
            caches.open(CACHE).then((c) => c.put(e.request, copy));
          }
          return resp;
        })
        .catch(() => caches.match("index.html"));
    })
  );
});
