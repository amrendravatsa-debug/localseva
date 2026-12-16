// सरल Service Worker
// - पन्ना (index.html, manifest): पहले नेटवर्क, न मिले तो सेव की हुई कॉपी। इससे नया अपडेट अपलोड करते ही दिख जाता है।
// - लोगो/आइकन/फ़ॉन्ट: पहले सेव की हुई (तुरंत खुलती है), पीछे से चुपचाप ताज़ा। कमज़ोर नेटवर्क पर ऐप जल्दी खुलता है।
// - सिर्फ़ ठीक (200) जवाब सेव होते हैं; ?ref=... जैसे अलग-अलग लिंक की अलग कॉपी नहीं बनती।
const CACHE = 'hazirbro-v28';
const SHELL = ['./', 'index.html', 'manifest.json', 'icon-192.png', 'icon-512.png', 'icon-512-maskable.png', 'logo-mark.webp'];
const STATIC = /\.(?:png|webp|jpg|jpeg|svg|ico|woff2?)$/i;

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).catch(() => {}));
  self.skipWaiting();
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

function keep(req, res) {
  if (res && res.ok && res.status === 200) {
    const copy = res.clone();
    caches.open(CACHE).then(c => c.put(req, copy)).catch(() => {});
  }
  return res;
}

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== location.origin) return; // Firebase, फ़ॉन्ट आदि को छुएँ नहीं

  // लोगो, आइकन, तस्वीरें: सेव की हुई तुरंत, पीछे से ताज़ा
  if (STATIC.test(url.pathname)) {
    e.respondWith(
      caches.match(req, {ignoreSearch: true}).then(hit => {
        const net = fetch(req).then(res => keep(req, res)).catch(() => hit);
        return hit || net;
      })
    );
    return;
  }

  // पन्ना और बाक़ी: पहले नेटवर्क
  e.respondWith(
    fetch(req)
      .then(res => keep(req, res))
      .catch(() => caches.match(req, {ignoreSearch: true}).then(r => r || caches.match('index.html')))
  );
});
