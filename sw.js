// Çevrimdışı çalışma: bir sürümün bütün dosyaları birlikte önbelleğe alınır ve hep oradan açılır.
// Dosyalar tek tek tazelenmez (1.7): ağ zayıfken eski ve yeni dosyalar karışabiliyordu. Yeni sürüm ancak bütün dosyaları
// eksiksiz indiyse kurulur, yoksa eski sürüm çalışmaya devam eder ve sonra yeniden denenir.
// Her güncellemede buradaki ve js/ana.js'deki SURUM birlikte değişmeli; değişmezse telefona yeni dosya gitmez.
const SURUM = "sifir-1.9.1";
const DOSYALAR = ["./", "index.html", "app.css", "manifest.webmanifest", "icon.png",
  "js/temel.js", "js/veri.js", "js/ui.js", "js/tutar.js", "js/hesapmakinesi.js", "js/kayit.js", "js/takvim.js", "js/hesaplar.js", "js/ozet.js",
  "js/borc.js", "js/birikim.js", "js/tekrar.js", "js/abonelik.js", "js/etiket.js", "js/ekstre.js", "lib/pdf.min.js", "lib/pdf.worker.min.js", "js/ayarlar.js", "js/yedek.js", "js/ana.js"];

self.addEventListener("install", e => {
  e.waitUntil((async () => {
    // ?s= : sunucunun ara belleğindeki eski kopya gelmesin
    const cevaplar = await Promise.all(DOSYALAR.map(async d => {
      const c = await fetch(d + "?s=" + SURUM, { cache: "no-store" });
      if (!c.ok) throw new Error(d + " indirilemedi");
      if (d === "js/ana.js" && !(await c.clone().text()).includes('SURUM = "' + SURUM.replace("sifir-", "") + '"')) throw new Error("Sürüm tutmuyor");
      return [d, c];
    }));
    const o = await caches.open(SURUM);
    await Promise.all(cevaplar.map(([d, c]) => o.put(d, c)));
    // 1.6.1 ve öncesi yeni sürümü devreye almayı bilmiyor; oradan geçerken beklenmez
    if ((await caches.keys()).some(a => /^sifir-(0|1\.[0-6])(\.|$)/.test(a))) await self.skipWaiting();
  })());
});
self.addEventListener("message", e => { if (e.data === "gec") self.skipWaiting(); });
self.addEventListener("activate", e => {
  e.waitUntil(caches.keys().then(k => Promise.all(k.filter(a => a !== SURUM).map(a => caches.delete(a)))).then(() => self.clients.claim()));
});
self.addEventListener("fetch", e => {
  if (e.request.method !== "GET" || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(caches.open(SURUM).then(o => o.match(e.request, { ignoreSearch: true })).then(c => c || fetch(e.request)));
});
