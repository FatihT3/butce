// Çevrimdışı çalışma: dosyalar önbelleğe alınır, önce önbellekten açılır, arkada tazelenir.
// Her güncellemede SURUM değişir; eski önbellek silinir.
const SURUM = "sifir-1.6.1";
const DOSYALAR = ["./", "index.html", "app.css", "manifest.webmanifest", "icon.png",
  "js/temel.js", "js/veri.js", "js/ui.js", "js/tutar.js", "js/hesapmakinesi.js", "js/kayit.js", "js/takvim.js", "js/hesaplar.js", "js/ozet.js",
  "js/borc.js", "js/birikim.js", "js/tekrar.js", "js/abonelik.js", "js/etiket.js", "js/ekstre.js", "lib/pdf.min.js", "lib/pdf.worker.min.js", "js/ayarlar.js", "js/yedek.js", "js/ana.js"];

self.addEventListener("install", e => {
  e.waitUntil(caches.open(SURUM).then(c => c.addAll(DOSYALAR)).then(() => self.skipWaiting()));
});
self.addEventListener("activate", e => {
  e.waitUntil(caches.keys().then(k => Promise.all(k.filter(a => a !== SURUM).map(a => caches.delete(a)))).then(() => self.clients.claim()));
});
self.addEventListener("fetch", e => {
  if (e.request.method !== "GET" || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(caches.match(e.request).then(var_ => {
    const ag = fetch(e.request).then(c => {
      if (c && c.ok) { const kopya = c.clone(); caches.open(SURUM).then(o => o.put(e.request, kopya)); }
      return c;
    }).catch(() => var_);
    return var_ || ag;
  }));
});
