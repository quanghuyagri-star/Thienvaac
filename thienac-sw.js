/* Công Quá Cách: cho app mở được khi không có mạng.
   Chỉ xử lý các file của app này, không đụng tới các trang khác trong cùng repo.
   Không bao giờ đụng tới dữ liệu người dùng (IndexedDB, localStorage): cập nhật app không làm mất dữ liệu. */
const CACHE = 'thienac-v7';
const PAGE = new URL('thienac.html', self.registration.scope).href;
const ASSETS = ['thienac-icon.png', 'thienac-icon-192.png', 'thienac-icon-512.png', 'thienac-icon-maskable.png', 'thienac.webmanifest']
  .map(f => new URL(f, self.registration.scope).href);

self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE)
      .then(cache => cache.add(PAGE).then(() => Promise.all(ASSETS.map(a => cache.add(a).catch(() => {})))))
      .catch(() => {})
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k.startsWith('thienac-') && k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  const path = url.origin + url.pathname;

  // Trang chính: lấy bản mới trên mạng trước, mất mạng thì dùng bản đã lưu.
  // Trang đang mở không bị tải lại; bản mới chỉ dùng khi người dùng mở lại hoặc bấm Cập nhật.
  if (req.mode === 'navigate' || path === PAGE) {
    event.respondWith(
      fetch(req)
        .then(res => {
          if (res && res.ok) {
            const copy = res.clone();
            caches.open(CACHE).then(cache => cache.put(PAGE, copy));
          }
          return res;
        })
        .catch(() => caches.match(PAGE))
    );
    return;
  }

  // Biểu tượng và manifest: dùng bản đã lưu, đồng thời lấy bản mới để lần sau dùng.
  if (ASSETS.includes(path)) {
    event.respondWith(
      caches.match(path).then(hit => {
        const net = fetch(req).then(res => {
          if (res && res.ok) { const copy = res.clone(); caches.open(CACHE).then(cache => cache.put(path, copy)); }
          return res;
        }).catch(() => hit);
        return hit || net;
      })
    );
  }
});
