const CACHE = "bvn33-v2";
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

  // 页面导航：网络优先，失败才回落缓存的 index.html
  if (e.request.mode === "navigate") {
    e.respondWith(fetch(e.request).catch(() => caches.match("index.html")));
    return;
  }

  // 其他资源（含 66MB 的 SWF）：缓存优先；未命中走网络。
  // 关键：失败时绝不能拿 index.html 充数（Safari 上会把 HTML 当 SWF → "Not a valid swf"）
  e.respondWith(
    caches.match(e.request, { ignoreSearch: true }).then((hit) => {
      if (hit) return hit;
      return fetch(e.request).then((resp) => {
        if (resp && resp.ok && url.pathname.endsWith(".swf")) {
          const copy = resp.clone();
          caches.open(CACHE).then((c) => c.put(e.request, copy)).catch(() => {});
        }
        return resp;
      });
    })
  );
});
