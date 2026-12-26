// =====================================================
// AÇILIŞ
// Veriyi yükler, ekranı çizer, + düğmesini ve çevrimdışı çalışmayı (service worker) kurar.
// =====================================================

const SURUM = "1.9.9";


// + düğmesi: açık ekrana göre
function artiTiklandi() {
  const ust = UI.yigin[UI.yigin.length - 1];
  if (ust && (ust.tip === "hesap" || ust.tip === "kart")) return kayitAc({ hesapId: ust.id });
  if (ust && ust.tip === "tekrarlar") return tekrarYeni();
  if (!ust && UI.sekme === "borc") return borcYeni();
  if (!ust && UI.sekme === "birikim") return birikimYeni();
  kayitAc();
}
function artiGorunurluk() {
  const gizli = !UI.yigin.length && UI.sekme === "ayarlar";
  $("arti").setAttribute("aria-label", UI.sekme === "borc" ? "Yeni borç" : UI.sekme === "birikim" ? "Yeni birikim kutusu" : "Yeni kayıt");
  $("arti").hidden = gizli;
}

function baslat() {
  const ilkAcilis = localStorage.getItem("sifir_hesaplar") === null;
  veriYukle();
  if (veriBozuk()) return bozukEkrani();
  // Eski uygulamanın verileri aynı sitede duruyorsa ilk açılışta kendiliğinden gelir (1.5)
  const eskidenGeldi = ilkAcilis && eskiVeriyiAktar();
  temaUygula();
  window.matchMedia("(prefers-color-scheme: dark)").addEventListener("change", temaUygula);
  yazilamazsaGec(tekrarlariUygula);
  yazilamazsaGec(otoTaksitleriOde);
  $("arti").innerHTML = simge("arti", "#0A1530", 26);
  $("arti").addEventListener("click", artiTiklandi);
  tiklamaKur();
  klavyeKur();
  girdiKur();
  takvimKaydirmaKur();
  araKur();
  yedekKur();
  // Her çizimden sonra + düğmesinin görünürlüğü
  const asilCiz = ciz;
  window.ciz = function (k) { asilCiz(k); artiGorunurluk(); };
  ciz(true);
  // 1.7: ayın başlangıç günü en çok 28 (önceden 31'e kadar seçilebiliyordu)
  const gunDegisti = D.ayarlar.donemGunu > DONEM_GUNU_EN_COK;
  if (gunDegisti) { yazilamazsaGec(() => { D.ayarlar.donemGunu = DONEM_GUNU_EN_COK; kaydet("ayarlar"); }); }
  if (eskidenGeldi) sor("Eski verilerin aktarıldı", "Eski uygulamadaki kayıtların, hesapların, borç ve birikimlerin, ayın başlangıç günü ve tema bu uygulamaya geçti. Eski veriler telefonda silinmeden duruyor.", [{ yazi: "Tamam" }]);
  else if (ilkAcilis) hosgeldinAc();
  else if (gunDegisti) sor("Ayın başlangıç günü 28 oldu", "29, 30 ve 31 her ayda olmadığı için artık seçilemiyor. Ayarlar › Dönem ayrıntıları’ndan değiştirebilirsin.", [{ yazi: "Tamam" }]);
  if (D.borclar.some(b => b.birim !== "TL") || D.birikimler.some(s => s.birim !== "TL")) kurYenile();
  // Kalıcı saklama iste (Safari verileri silmesin)
  if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
  // Çevrimdışı
  if ("serviceWorker" in navigator && location.protocol.startsWith("http")) guncellemeKur();
  // Gün değişince (uygulama arka plandan dönünce) ekranı tazele
  document.addEventListener("visibilitychange", () => { if (!document.hidden) { yazilamazsaGec(tekrarlariUygula); yazilamazsaGec(otoTaksitleriOde); ciz(); } });
}
// Güncelleme (1.7): yeni sürümün bütün dosyaları inince sw.js "bekliyor" durumuna geçer. Yarım kalan iş bozulmasın diye
// ya açılışın hemen başında ya da uygulama arka plana geçince devreye alınır ve sayfa bir kez yenilenir.
function guncellemeKur() {
  const sw = navigator.serviceWorker, acilis = Date.now();
  let yenilensin = false;
  const bosta = () => !UI.paneller.length && !document.getElementById("soru");
  sw.addEventListener("controllerchange", () => { if (yenilensin) { yenilensin = false; location.reload(); } });
  sw.register("sw.js").then(k => {
    const gec = () => { if (k.waiting && sw.controller && bosta()) { yenilensin = true; k.waiting.postMessage("gec"); } };
    const erken = () => { if (Date.now() - acilis < 5000 && !UI.yigin.length) gec(); };
    erken();
    k.addEventListener("updatefound", () => { const y = k.installing; if (y) y.addEventListener("statechange", () => { if (y.state === "installed") erken(); }); });
    document.addEventListener("visibilitychange", () => { if (document.hidden) gec(); else k.update().catch(() => {}); });
  }).catch(() => {});
}
document.addEventListener("DOMContentLoaded", baslat);
