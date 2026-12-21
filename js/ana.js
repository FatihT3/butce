// =====================================================
// AÇILIŞ
// Veriyi yükler, ekranı çizer, + düğmesini ve çevrimdışı çalışmayı (service worker) kurar.
// =====================================================

const SURUM = "1.5.3";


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
  // Eski uygulamanın verileri aynı sitede duruyorsa ilk açılışta kendiliğinden gelir (1.5)
  const eskidenGeldi = ilkAcilis && eskiVeriyiAktar();
  temaUygula();
  window.matchMedia("(prefers-color-scheme: dark)").addEventListener("change", temaUygula);
  tekrarlariUygula();
  otoTaksitleriOde();
  $("arti").innerHTML = simge("arti", "#0A1530", 26);
  $("arti").addEventListener("click", artiTiklandi);
  tiklamaKur();
  girdiKur();
  takvimKaydirmaKur();
  araKur();
  yedekKur();
  // Her çizimden sonra + düğmesinin görünürlüğü
  const asilCiz = ciz;
  window.ciz = function (k) { asilCiz(k); artiGorunurluk(); };
  ciz(true);
  if (eskidenGeldi) sor("Eski verilerin aktarıldı", "Eski uygulamadaki kayıtların, hesapların, borç ve birikimlerin, ayın başlangıç günü ve tema bu uygulamaya geçti. Eski veriler telefonda silinmeden duruyor.", [{ yazi: "Tamam" }]);
  else if (ilkAcilis) hosgeldinAc();
  if (D.borclar.some(b => b.birim !== "TL") || D.birikimler.some(s => s.birim !== "TL")) kurYenile();
  // Kalıcı saklama iste (Safari verileri silmesin)
  if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
  // Çevrimdışı
  if ("serviceWorker" in navigator && location.protocol.startsWith("http")) navigator.serviceWorker.register("sw.js").catch(() => {});
  // Gün değişince (uygulama arka plandan dönünce) ekranı tazele
  document.addEventListener("visibilitychange", () => { if (!document.hidden) { tekrarlariUygula(); otoTaksitleriOde(); ciz(); } });
}
document.addEventListener("DOMContentLoaded", baslat);
