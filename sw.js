// 版を上げるときは5か所の数字をそろえる：ここの CACHE_NAME・下の style.css と app.js の「?v=」・index.html の style.css と app.js の「?v=」
// （?v= があると、古い画面は古い app.js、新しい画面は新しい app.js を取りに行くので、新旧が混ざらない・12/13）
const CACHE_NAME = "recipe-app-v15";
const CACHE_FILES = [
  "./",
  "./index.html",
  "./style.css?v=15",
  "./app.js?v=15",
  "./manifest.json",
  "./icons/icon-192.png",
  "./icons/icon-512.png",
];

self.addEventListener("install", (event) => {
  self.skipWaiting();
  event.waitUntil(caches.open(CACHE_NAME).then((cache) => cache.addAll(CACHE_FILES)));
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) =>
        Promise.all(keys.filter((key) => key.startsWith("recipe-app-") && key !== CACHE_NAME) /* 同じ住所のほかのアプリのキャッシュは消さない */.map((key) => caches.delete(key)))
      )
      .then(() => self.clients.claim())
  );
});

// ネット優先: まず最新を取りに行き、失敗した時だけキャッシュ(オフライン用)を使う
// 電波が弱くて3秒たっても返事がないときは、自分のサイトのGETに限り控え(キャッシュ)を先に出す
self.addEventListener("fetch", (event) => {
  const own = new URL(event.request.url).origin === self.location.origin;
  const isOwnGet = own && event.request.method === "GET";
  const network = fetch(event.request).then((response) => {
    // 保存するのは「自分のサイトのGETで、成功した返事」だけ(取り込みで使う他サイトの返事やエラーは残さない)
    if (isOwnGet && response.ok) {
      const clone = response.clone();
      caches.open(CACHE_NAME).then((cache) => cache.put(event.request, clone));
    }
    return response;
  });
  network.catch(() => {}); // 控えを先に出したあとで通信が失敗しても、エラーを残さない
  if (!isOwnGet) {
    event.respondWith(network.catch(() => caches.match(event.request)));
    return;
  }
  // 3秒で控えを探す。控えが無ければ(初回・新しいファイル)そのまま通信を待つ
  const slow = new Promise((resolve) => setTimeout(resolve, 3000))
    .then(() => caches.match(event.request))
    .then((cached) => cached || network);
  event.respondWith(
    Promise.race([network, slow]).catch(() =>
      caches.match(event.request).then((cached) => cached || Promise.reject(new Error("offline")))
    )
  );
});
