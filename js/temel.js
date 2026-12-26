// =====================================================
// TEMEL YARDIMCILAR
// Tarih, para biçimi, metin güvenliği, saklama (localStorage) ve küçük araçlar.
// Bütün anahtarlar "sifir_" ile başlar (eski uygulamanın "butce" anahtarlarıyla karışmasın).
// =====================================================

const $ = id => document.getElementById(id);

// ---------- Çizim süresince ara bellek (1.9.7) ----------
// Bir ekran çizilirken aynı hesap (hesap hareketleri, kart durumu, iadeler…) defalarca isteniyor. cizerken() içinde her biri bir kez
// yapılır, çizim bitince hepsi atılır: ekran metni üretilirken veri değişmediği için eski sonuç kalamaz. Veriyi değiştiren
// işlemler (Kaydet, Sil…) cizerken() içinde çalışmaz; onlarda ARA_BELLEK null'dur ve her şey veriden hesaplanır.
let ARA_BELLEK = null;
function cizerken(is) {
  if (ARA_BELLEK) return is();
  ARA_BELLEK = {};
  try { return is(); } finally { ARA_BELLEK = null; }
}
// Çizim sırasında bir kez hesaplanır, dışında her seferinde
function birKez(ad, hesapla) {
  if (!ARA_BELLEK) return hesapla();
  return ad in ARA_BELLEK ? ARA_BELLEK[ad] : (ARA_BELLEK[ad] = hesapla());
}

// HTML içine yazılacak metni güvenli hale getirir
function esc(s) {
  return String(s == null ? "" : s)
    .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;").replace(/'/g, "&#39;");
}

// Kuruş yuvarlama
const y2 = n => Math.round((+n || 0) * 100) / 100;

// Benzersiz kimlik
function uid() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
}

// ---------- Para biçimi ----------
const _kisaBicim = new Intl.NumberFormat("tr-TR", { maximumFractionDigits: 1 });
const _tlBicim = new Intl.NumberFormat("tr-TR", { minimumFractionDigits: 0, maximumFractionDigits: 2 });
// 1234.5 → "1.234,5 ₺"
// Tutarları gizleme (1.9, üst bardaki göz): açıkken ekrana yazılan tutarlar •••• olur. Giriş kutuları gizlenmez.
// Saklanan metin, Excel ve kullanıcının karar verdiği soru/hata yazıları için gizlenmeyen tlAcik / birimli(…, true) kullanılır.
const GIZLI_ANAHTAR = "sifir_tutarGizli";
let tutarGizli = localStorage.getItem(GIZLI_ANAHTAR) === "1";
const tlAcik = n => _tlBicim.format(y2(n)) + " ₺";
function tl(n) { return tutarGizli ? "•••• ₺" : tlAcik(n); }
// İşaretli: +1.000 ₺ / −1.000 ₺
function tlIsaretli(n) { return (n > 0 ? "+" : n < 0 ? "−" : "") + tl(Math.abs(n)); }
// Sadece sayı: "1.234"
function sayi(n) { return tutarGizli ? "••••" : _tlBicim.format(y2(n)); }
// Takvim kutusu için kısa yazım: 12.500 · 125B · 1,3M
function kisa(n) {
  if (tutarGizli) return "•••";
  n = Math.abs(Math.round(n));
  if (n >= 1e6) return _kisaBicim.format(n / 1e6) + "M";
  if (n >= 1e5) return Math.round(n / 1e3) + "B";
  return _tlBicim.format(n);
}

// Kullanıcının yazdığı tutarı sayıya çevirir: "1.500" = 1500, "1.500,50" = 1500,5, "12,5" = 12,5
function tutarOku(s) {
  s = String(s || "").trim().replace(/\s|₺/g, "");
  if (!s) return 0;
  if (s.includes(",") && s.includes(".")) s = s.replace(/\./g, "").replace(",", ".");
  else if (s.includes(",")) s = s.replace(",", ".");
  else if (/^-?\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, "");
  const n = parseFloat(s);
  return isFinite(n) ? y2(n) : 0;
}
// Kutuya yazmak için: 1500 → "1.500", 12.5 → "12,5"
function kutuyaYaz(n) { return n ? _tlBicim.format(y2(n)) : ""; }

// ---------- Tarih ----------
const AYLAR = ["Ocak", "Şubat", "Mart", "Nisan", "Mayıs", "Haziran", "Temmuz", "Ağustos", "Eylül", "Ekim", "Kasım", "Aralık"];
const AYLAR_KISA = ["Oca", "Şub", "Mar", "Nis", "May", "Haz", "Tem", "Ağu", "Eyl", "Eki", "Kas", "Ara"];
const GUNLER = ["Pazartesi", "Salı", "Çarşamba", "Perşembe", "Cuma", "Cumartesi", "Pazar"];
const GUNLER_KISA = ["Pzt", "Sal", "Çar", "Per", "Cum", "Cmt", "Paz"];

const ikiHane = n => String(n).padStart(2, "0");
function tarihYaz(d) { return d.getFullYear() + "-" + ikiHane(d.getMonth() + 1) + "-" + ikiHane(d.getDate()); }
function tarihOku(s) { const [y, m, g] = s.split("-").map(Number); return new Date(y, m - 1, g); }
const _bugun = () => tarihYaz(new Date());
function bugun() { return birKez("bugun", _bugun); }
function saatSimdi() { const d = new Date(); return ikiHane(d.getHours()) + ":" + ikiHane(d.getMinutes()); }
function gunEkle(s, n) { const d = tarihOku(s); d.setDate(d.getDate() + n); return tarihYaz(d); }
function aydakiGun(y, m) { return new Date(y, m, 0).getDate(); } // m: 1–12
// "2026-11" + n ay
function ayKaydir(ay, n) {
  let y = +ay.slice(0, 4), m = +ay.slice(5, 7) - 1 + n;
  y += Math.floor(m / 12); m = ((m % 12) + 12) % 12;
  return y + "-" + ikiHane(m + 1);
}
// Ayın o günü; gün o ayda yoksa ayın son günü
function ayaGunKoy(ay, gun) {
  const y = +ay.slice(0, 4), m = +ay.slice(5, 7);
  return ay + "-" + ikiHane(Math.min(gun, aydakiGun(y, m)));
}
// Pazartesi = 0
function haftaGunu(s) { return (tarihOku(s).getDay() + 6) % 7; }
function gunFarki(a, b) { return Math.round((tarihOku(b) - tarihOku(a)) / 86400000); }
// "15 Kasım" / yıl farklıysa "15 Kasım 2025"
function uzunTarih(s, yilHep) {
  const d = tarihOku(s);
  return d.getDate() + " " + AYLAR[d.getMonth()] + (yilHep || d.getFullYear() !== new Date().getFullYear() ? " " + d.getFullYear() : "");
}
function kisaTarih(s) { const d = tarihOku(s); return d.getDate() + " " + AYLAR_KISA[d.getMonth()]; }
function ayAdi(ay) { return AYLAR[+ay.slice(5, 7) - 1] + " " + ay.slice(0, 4); }
function ekliGun(n) {
  // Türkçe sıra eki: 3’ü, 1’i, 21’i, 13’ü …
  const son = n % 10, onlar = n % 100;
  const ek = { 1: "i", 2: "si", 3: "ü", 4: "ü", 5: "i", 6: "sı", 7: "si", 8: "i", 9: "u", 0: onlar === 0 ? "ü" : (onlar === 10 || onlar === 30 ? "u" : "si") }[son];
  return n + "’" + ek;
}

// 9 → "9’undan", 22 → "22’sine", 23 → "23’ündeki" (son: "dan" | "a" | "daki")
function gunEki(n, son) {
  const g = ekliGun(n), kalin = /[ıu]$/.test(g);
  return g + "n" + (kalin ? son : { dan: "den", a: "e", daki: "deki" }[son]);
}

// ---------- Metin karşılaştırma ----------
// "Halı Saha", "halısaha", "hali saha" → "halisaha"
function normal(s) {
  return String(s || "").toLocaleLowerCase("tr-TR")
    .replace(/ı/g, "i").replace(/ğ/g, "g").replace(/ü/g, "u").replace(/ş/g, "s").replace(/ö/g, "o").replace(/ç/g, "c").replace(/â/g, "a")
    .replace(/[^a-z0-9]/g, "");
}

// ---------- Saklama ----------
function oku(anahtar, varsayilan) {
  try {
    const v = localStorage.getItem(anahtar);
    return v == null ? varsayilan : JSON.parse(v);
  } catch (e) { return varsayilan; }
}
function yaz(anahtar, deger) {
  try { localStorage.setItem(anahtar, JSON.stringify(deger)); return true; }
  catch (e) { bildir("Kaydedilemedi: telefonda yer kalmamış olabilir."); return false; }
}

// Kısa bildirim (ekranın altında birkaç saniye)
function bildir(metin) {
  let k = $("bildirim");
  if (!k) return;
  k.textContent = metin;
  k.classList.add("acik");
  clearTimeout(bildir._t);
  bildir._t = setTimeout(() => k.classList.remove("acik"), 2600);
}

// ---------- Türkçe ekler ----------
// Son ünlüye göre ek: yönelme (’a/’e/’ya/’ye), ayrılma (’dan/’den/’tan/’ten)
function _sonUnlu(s) { const m = String(s).toLocaleLowerCase("tr-TR").match(/[aeıioöuü](?=[^aeıioöuü]*$)/); return m ? m[0] : "a"; }
function _kalin(s) { return "aıou".includes(_sonUnlu(s)); }
function yonelme(ad) {
  const son = String(ad).trim().slice(-1).toLocaleLowerCase("tr-TR");
  const unluyle = "aeıioöuü".includes(son);
  return ad + "’" + (unluyle ? "y" : "") + (_kalin(ad) ? "a" : "e");
}
function ayrilma(ad) {
  const son = String(ad).trim().slice(-1).toLocaleLowerCase("tr-TR");
  const sert = "çfhkpsşt".includes(son);
  return ad + "’" + (sert ? "t" : "d") + (_kalin(ad) ? "an" : "en");
}
