// 画面（index.html）は通信できれば最新を取り、できなければ保存した版を出す。画像とフォントは保存した版を先に出す。
const CACHE = 'kizuki-note-v4';
const CORE = ['./', './index.html', './manifest.json', './icons/icon-32.png', './icons/icon-180.png', './icons/icon-192.png', './icons/icon-512.png', './icons/icon-maskable-512.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(CORE.map(u => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  // 同じ hollowmark-dev.github.io にある他のアプリの保存分は消さない
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('kizuki-note-') && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});

const keep = (req, res) => { if (res.ok || res.type === 'opaque') { const copy = res.clone(); caches.open(CACHE).then(c => c.put(req, copy)); } return res; };

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  if (new URL(req.url).origin !== location.origin && !/^https:\/\/fonts\./.test(req.url)) return; // YouTube への問い合わせはためない
  if (req.mode === 'navigate') { // 共有で届いた題名やURLはサーバーに送らない
    const net = fetch('./', { cache: 'no-cache' }).then(r => keep('./index.html', r));
    e.waitUntil(net.catch(() => {}));
    e.respondWith((async () => {
      const saved = await caches.match('./index.html');
      if (!saved) return net;
      return Promise.race([net.catch(() => saved), new Promise(ok => setTimeout(() => ok(saved), 2500))]); // 電波が弱いときは待たせない
    })());
    return;
  }
  e.respondWith(caches.match(req).then(hit => hit || fetch(req).then(r => keep(req, r))));
});
