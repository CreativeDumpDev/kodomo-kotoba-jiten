// 一度開いたら、ネットがなくても開けるようにする。ネットがあるときは、新しいファイルを使う。
const NAME = "kotoba-jiten", FILES = ["./", "index.html", "words.js", "lookup.js", "app.js"];
addEventListener("install", (e) => { skipWaiting(); e.waitUntil(caches.open(NAME).then((c) => c.addAll(FILES))) });
addEventListener("activate", (e) => e.waitUntil(clients.claim()));
addEventListener("fetch", (e) => {
  if (e.request.method !== "GET" || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith((async () => {
    const c = await caches.open(NAME);
    try { const r = await fetch(e.request, { signal: AbortSignal.timeout(4000) }); if (r.ok) c.put(e.request, r.clone()); return r }
    catch { return (await c.match(e.request, { ignoreSearch: true })) || Response.error() }
  })());
});
