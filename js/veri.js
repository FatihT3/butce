// =====================================================
// VERİ KATMANI
// Bütün veriler telefonda (localStorage). Uygulama açılınca belleğe alınır,
// her değişiklikte ilgili anahtar yeniden yazılır.
//
// sifir_kayitlar   : [{ id, tip: gider|gelir|iade (Başkasından gelen / magaza: İade; iadeKayitId varsa o harcamanın geri ödemesi), grupId, kalemId, kalemAd, grupAd, tutar, tarih, saat, not, hesapId,
//                       taksitGrup?, taksitNo?, taksitSayisi?, taksitToplam?, baskasina?, bagliHavale?, etiketId? }]
// sifir_havaleler  : [{ id, kaynak, hedef, tutar, ucret, ucretKayitId?, tarih, saat, not }]
// sifir_kategoriler: { gider: [{ id, ad, renk, kalemler: [{ id, ad, gizli?, sabit? }] }], gelir: [{ id, ad, gizli? }] }
// sifir_hesaplar   : { basliklar: [{ id, ad, tur: nakit|banka|kart }], hesaplar: [{ id, ad, baslikId, baslangic,
//                       limit?, kesimGunu?, sonOdemeGunu?, asgariOran?, kesimSonraki?, gizli?, silindi? }] }
//                       gizli / silindi (1.8, sadece kart): kayıtları kalır, listelerde ve seçimlerde görünmez
// sifir_esitlemeler: [{ id, hesapId, tarih, miktar, not }]   (bankayla eşitleme düzeltmeleri)
// sifir_ayarlar    : { donemGunu, butceler: { grupId: tutar } }
// =====================================================

const ANAHTAR = {
  kayitlar: "sifir_kayitlar", havaleler: "sifir_havaleler", kategoriler: "sifir_kategoriler",
  hesaplar: "sifir_hesaplar", esitlemeler: "sifir_esitlemeler", ayarlar: "sifir_ayarlar",
  borclar: "sifir_borclar", birikimler: "sifir_birikimler", tekrarlar: "sifir_tekrarlar", kurlar: "sifir_kurlar",
  etiketler: "sifir_etiketler"
};
// sifir_etiketler  : [{ id, ad, bas?, bit?, kapali? }]  (kayıtta etiketId; bit geçince ya da kapatılınca kayıt ekranında görünmez)
// sifir_borclar    : [{ id, ad, tur: borc|kredi, birim, toplam, not, odemeler: [{ id, tarih, miktar, hesapId?, tlTutar?, kur?, kapama?, onceden?, taksitTarihi?, oto? }],
//                       girisHesapId?, girisMiktar?, girisTarih?, odemeHesapId?, (kredi) cekilen, taksit, taksitSayisi, plan: { siklik: ay|gun, aralik, baslangic }, otoSon? }]
// sifir_birikimler : [{ id, ad, birim, not, hedef?, hedefTarih?, bagliHesapId?, hareketler: [{ id, tarih, miktar (+ yatırma / − çekme), hesapId?, tlTutar?, kur?, not }] }]
// sifir_tekrarlar  : [{ id, tip, grupId, kalemId, kalemAd, hesapId, tutar, not, siklik: hafta|ay|yil|gun, aralik, gun, haftaGunu, ay, baslangic, bitis?, son?, atlanan: [], kesin?, durdu? }]
// sifir_kurlar     : { EUR, USD, ALTIN24, ALTIN22 (1 birimin TL karşılığı), tarih, alindi }

// Borç ve birikim birimleri
const BIRIMLER = [["TL", "TL"], ["EUR", "Euro"], ["USD", "Dolar"], ["ALTIN22", "Gram altın (22 ayar)"], ["ALTIN24", "Gram altın (24 ayar)"]];
const birimAdi = b => (BIRIMLER.find(x => x[0] === b) || [b, b])[1];
// Tutarı biriminde yazar: 100 € · 3 gr · 1.000 ₺
function birimli(birim, n, acik) {
  const sayi_ = acik ? x => _tlBicim.format(y2(x)) : sayi;
  if (birim === "TL") return acik ? tlAcik(n) : tl(n);
  if (birim === "EUR") return sayi_(n) + " €";
  if (birim === "USD") return sayi_(n) + " $";
  return sayi_(n) + " gr";
}
// Güncel kurla TL karşılığı (kur yoksa null)
function tlKarsilik(birim, n) {
  if (birim === "TL") return n;
  const k = D.kurlar && D.kurlar[birim];
  return k ? Math.round(n * k) : null;
}

// Diğer grubundaki iki sabit kalem (silinemez, adı değişmez)
const KALEM_HAVALE_UCRETI = "diger.havaleucreti";
const KALEM_BASKASINA = "diger.baskasina";

const HAZIR_GIDER = [
  { id: "ev", ad: "Ev", kalemler: [["kira", "Kira"]] },
  { id: "faturalar", ad: "Faturalar", kalemler: [["elektrik", "Elektrik"], ["su", "Su"], ["dogalgaz", "Doğal gaz"], ["internet", "Ev interneti"], ["telefon", "Telefon"]] },
  { id: "mutfak", ad: "Mutfak", kalemler: [["market", "Market"], ["pazar", "Pazar"]] },
  { id: "araba", ad: "Araba", kalemler: [["benzin", "Benzin"], ["kasko", "Kasko"], ["trafik", "Trafik sigortası"], ["bakim", "Bakım"]] },
  { id: "alisveris", ad: "Alışveriş", kalemler: [["alisveris", "Alışveriş"]] },
  { id: "kisisel", ad: "Kişisel", kalemler: [] },
  { id: "diger", ad: "Diğer", kalemler: [["havaleucreti", "Havale ücreti", true], ["baskasina", "Başkasına havale", true]] }
];
const HAZIR_GELIR = [["maas", "Maaş"], ["kiragelir", "Kira geliri"]];

// Grup renkleri: her grubun kendi sabit rengi var (g.renk). Yeni gruba boştaki ilk renk verilir;
// kullanıcı isterse değiştirir. Dolu bir renk seçilirse o rengin eski sahibi boştaki bir renge geçer.
// İlk 8 renk eski sıraya göre dağıtılır (1.2'deki görünüm değişmesin). 15 renk de doluysa gri.
const GRUP_RENKLERI = ["#7AA7FF", "#F2A65A", "#5FD3C0", "#E3B341", "#E88BB4", "#6CC46C", "#A99BF0", "#FF8A7A",
  "#4FC3F7", "#C9A27E", "#D58CF0", "#9BD35A", "#F27A9B", "#7FD1E8", "#B0B8C4"];
const RENK_GRI = "#6B7280";

const D = {}; // bellekteki veri

// ---------- Okuma ----------
// Okunamayan veri (1.8): telefondaki metin bozuksa boş sayılmaz; ham hali BOZUK'ta durur, açılışta ayrı ekran çıkar
// (yedek.js bozukEkrani) ve kullanıcı seçene kadar hiçbir şey yazılmaz.
const BOZUK = {};
const nesneMi = x => !!x && typeof x === "object" && !Array.isArray(x);
const listeMi = (x, alt) => Array.isArray(x) && x.every(e => nesneMi(e) && (!alt || Array.isArray(e[alt])));
const VERI_UYGUN = {
  borclar: v => listeMi(v, "odemeler"), birikimler: v => listeMi(v, "hareketler"), kurlar: nesneMi, ayarlar: nesneMi,
  kategoriler: v => nesneMi(v) && listeMi(v.gider, "kalemler") && listeMi(v.gelir),
  hesaplar: v => nesneMi(v) && listeMi(v.basliklar) && listeMi(v.hesaplar)
};
function varsayilanVeri(ad) {
  if (ad === "kurlar") return null;
  if (ad === "ayarlar") return { donemGunu: 1, butceler: {}, yuvarla: "asagi", krediOdeme: "hatirlat", mod: "koyu", renk: "basit", grafik: "pasta" };
  if (ad === "kategoriler") return hazirKategoriler();
  if (ad === "hesaplar") return {
    basliklar: [{ id: "nakit", ad: "Nakit", tur: "nakit" }, { id: "banka", ad: "Banka hesapları", tur: "banka" }, { id: "kart", ad: "Kredi kartları", tur: "kart" }],
    hesaplar: [{ id: "cuzdan", ad: "Cüzdan", baslikId: "nakit", baslangic: 0 }]
  };
  return [];
}
function veriOku(ad) {
  const ham = localStorage.getItem(ANAHTAR[ad]);
  if (ham == null) return varsayilanVeri(ad);
  let v;
  try { v = JSON.parse(ham); } catch (e) { v = undefined; }
  if (v === null) return varsayilanVeri(ad);
  if (!(VERI_UYGUN[ad] || listeMi)(v)) {
    if (ad !== "kurlar") BOZUK[ad] = ham; // kur internetten yeniden gelir
    return varsayilanVeri(ad);
  }
  return ad === "ayarlar" ? Object.assign(varsayilanVeri(ad), v) : v;
}
const veriBozuk = () => Object.keys(BOZUK).length > 0;

function veriYukle() {
  Object.keys(BOZUK).forEach(a => delete BOZUK[a]);
  Object.keys(ANAHTAR).forEach(a => { D[a] = veriOku(a); });
  if (hazirlariTamamla() && !veriBozuk()) yaz(ANAHTAR.kategoriler, D.kategoriler);
}

// ---------- Kaydetme ----------
// Ya hepsi yazılır ya hiçbiri (1.8). Yazılamazsa telefondaki ve bellekteki veri son kaydedilmiş haline döner, haber verilir
// ve KayitHatasi fırlatılır: çağıran işlem yarıda kalır, açık panel yazılanlarla birlikte açık kalır.
class KayitHatasi extends Error {}
function kaydet(...adlar) {
  if (veriBozuk()) throw new KayitHatasi("Okunamayan veri var");
  const eski = [];
  try {
    adlar.forEach(a => { const k = ANAHTAR[a], v = JSON.stringify(D[a]), e = localStorage.getItem(k); if (e === v) return; eski.push([k, e]); localStorage.setItem(k, v); }); // değişmeyen yeniden yazılmaz (1.9.7)
  } catch (e) {
    eski.reverse().forEach(([k, v]) => { if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, v); });
    Object.keys(ANAHTAR).forEach(a => { D[a] = sonHaline(D[a], veriOku(a)); });
    hazirlariTamamla();
    sor("Kaydedilemedi", "Bu uygulamaya ayrılan yer dolmuş olabilir. Son yaptığın kaydedilmedi, önceki kayıtların duruyor. Yedek aldıktan sonra eski kayıtlardan silip yer açabilirsin.", [
      { yazi: "Tamam" }, { yazi: "Yedek al", tur: "ikincil", is: () => TIK["yedek-al"]() }
    ]);
    throw new KayitHatasi("Yazılamadı");
  }
}
// Bellekteki nesneyi kaydedilmiş haline çevirir. Aynı kimlikli nesneler yerinde değişir: açık paneller onları tutuyor.
function sonHaline(canli, kayitli) {
  if (Array.isArray(canli) && Array.isArray(kayitli)) {
    const eski = new Map(canli.filter(x => x && x.id).map(x => [x.id, x]));
    const yeni = kayitli.map(x => x && x.id && eski.has(x.id) ? sonHaline(eski.get(x.id), x) : x);
    canli.length = 0; yeni.forEach(x => canli.push(x));
    return canli;
  }
  if (nesneMi(canli) && nesneMi(kayitli)) {
    Object.keys(canli).forEach(a => { if (!(a in kayitli)) delete canli[a]; });
    Object.keys(kayitli).forEach(a => { canli[a] = sonHaline(canli[a], kayitli[a]); });
    return canli;
  }
  return kayitli;
}
// Kendiliğinden çalışan işler (açılış, arka plandan dönüş) yazılamazsa uygulama yine çizilir
function yazilamazsaGec(is) { try { is(); } catch (e) { if (!(e instanceof KayitHatasi)) throw e; } }
window.addEventListener("error", e => { if (e.error instanceof KayitHatasi) e.preventDefault(); });
window.addEventListener("unhandledrejection", e => { if (e.reason instanceof KayitHatasi) e.preventDefault(); });

function hazirKategoriler() {
  return {
    gider: HAZIR_GIDER.map(g => ({ id: g.id, ad: g.ad, kalemler: g.kalemler.map(([k, ad, sabit]) => Object.assign({ id: g.id + "." + k, ad }, sabit ? { sabit: true } : {})) })),
    gelir: HAZIR_GELIR.map(([k, ad]) => ({ id: "gelir." + k, ad }))
  };
}
// Sabit kalemler her zaman vardır
function hazirlariTamamla() {
  let diger = D.kategoriler.gider.find(g => g.id === "diger");
  if (!diger) { diger = { id: "diger", ad: "Diğer", kalemler: [] }; D.kategoriler.gider.push(diger); }
  [[KALEM_HAVALE_UCRETI, "Havale ücreti"], [KALEM_BASKASINA, "Başkasına havale"]].forEach(([id, ad]) => {
    if (!diger.kalemler.some(k => k.id === id)) diger.kalemler.push({ id, ad, sabit: true });
  });
  return renkleriTamamla();
}
// Rengi olmayan (ya da rengi başka grupla çakışan) gruplara boştaki renk verilir. 1.2'den gelen veride
// ilk 8 grup eski sıradaki rengini alır, böylece Özet'teki renkler değişmez. Değişiklik olduysa true döner.
function renkleriTamamla() {
  const l = D.kategoriler.gider;
  let degisti = false;
  const ilkKez = l.every(g => !g.renk);
  if (ilkKez) l.forEach((g, i) => { if (i < 8) { g.renk = GRUP_RENKLERI[i]; degisti = true; } });
  // Önce rengi geçerli olanlar yerini alır (listede sonra gelen grubun rengi önceki renksiz gruba verilmesin),
  // sonra rengi olmayan ya da çakışan gruplara boştaki renk
  const kullanilan = new Set(), tamam = new Set();
  l.forEach(g => {
    if (g.renk && g.renk !== RENK_GRI && !kullanilan.has(g.renk)) { kullanilan.add(g.renk); tamam.add(g); }
  });
  l.forEach(g => {
    if (tamam.has(g)) return;
    const bos = GRUP_RENKLERI.find(r => !kullanilan.has(r));
    const yeni = bos || RENK_GRI;
    if (g.renk !== yeni) { g.renk = yeni; degisti = true; }
    if (bos) kullanilan.add(bos);
  });
  return degisti;
}
// Boştaki ilk renk (haric: bu grubun rengi boş sayılır)
function bosRenk(haricGrupId) {
  const dolu = new Set(D.kategoriler.gider.filter(g => g.id !== haricGrupId).map(g => g.renk));
  return GRUP_RENKLERI.find(r => !dolu.has(r)) || RENK_GRI;
}
// Grubun rengini değiştirir; renk başka grubun ise o grup bu grubun eski rengine (yoksa boştaki ilk renge) geçer.
// Dönen değer: rengi değişen öbür grup (ya da null)
function grupRengiAta(grup, renk) {
  const sahip = D.kategoriler.gider.find(g => g !== grup && g.renk === renk);
  const eski = grup.renk;
  grup.renk = renk;
  if (sahip) sahip.renk = eski && eski !== renk && eski !== RENK_GRI ? eski : bosRenk(sahip.id);
  return sahip || null;
}

// ---------- Kategori yardımcıları ----------
const giderGruplari = () => D.kategoriler.gider;
const grupBul = id => D.kategoriler.gider.find(g => g.id === id);
function kalemBul(kalemId) {
  if (ARA_BELLEK) return birKez("kalemler", kalemDizini).get(kalemId) || null;
  for (const g of D.kategoriler.gider) { const k = g.kalemler.find(x => x.id === kalemId); if (k) return { grup: g, kalem: k }; }
  const k = D.kategoriler.gelir.find(x => x.id === kalemId);
  return k ? { grup: null, kalem: k } : null;
}
// Çizim için kalem kimliği → { grup, kalem } (kalemBul gibi ilk bulunan)
function kalemDizini() {
  const m = new Map(), ekle = (grup, kalem) => { if (!m.has(kalem.id)) m.set(kalem.id, { grup, kalem }); };
  D.kategoriler.gider.forEach(g => g.kalemler.forEach(k => ekle(g, k)));
  D.kategoriler.gelir.forEach(k => ekle(null, k));
  return m;
}
// Kaydın güncel kalem adı (kalem silinmişse kayıttaki ad)
function kalemAdi(k) { const b = kalemBul(k.kalemId); return b ? b.kalem.ad : (k.kalemAd || "—"); }
function grupAdi(k) { const g = grupBul(k.grupId); return g ? g.ad : (k.grupAd || "Diğer"); }
function grupRengi(grupId) {
  const g = grupBul(grupId);
  return (g && g.renk) || RENK_GRI;
}
// Notla eşleşen gider kalemi (büyük/küçük harf, boşluk, Türkçe harf farkı yok sayılır)
function kalemEsle(metin) {
  const n = normal(metin);
  if (!n) return null;
  for (const g of D.kategoriler.gider) for (const k of g.kalemler) if (!k.sabit && normal(k.ad) === n) return { grup: g, kalem: k };
  return null;
}
// Yeni kalem ekle (aynı ad varsa onu döndürür)
function kalemEkle(tip, grupId, ad) {
  ad = ad.trim();
  if (!ad) return null;
  if (tip === "gelir") {
    const var_ = D.kategoriler.gelir.find(k => normal(k.ad) === normal(ad));
    if (var_) return var_;
    const k = { id: "gelir.o" + uid(), ad };
    D.kategoriler.gelir.push(k); kaydet("kategoriler"); return k;
  }
  const g = grupBul(grupId);
  const var_ = g.kalemler.find(k => normal(k.ad) === normal(ad));
  if (var_) return var_;
  const k = { id: grupId + ".o" + uid(), ad };
  g.kalemler.push(k); kaydet("kategoriler"); return k;
}
// Kalemlerin kullanım sayısı (en çok kullanılan önde)
function kalemKullanim() {
  const s = {};
  D.kayitlar.forEach(k => { s[k.kalemId] = (s[k.kalemId] || 0) + 1; });
  return s;
}

// ---------- Hesaplar ----------
const tumHesaplar = () => D.hesaplar.hesaplar;
// Listelerde ve seçimlerde görünen hesaplar (gizlenen ve silinen kartlar hariç; seçili olan yine görünür)
const gorunurHesaplar = seciliId => tumHesaplar().filter(h => !(h.gizli || h.silindi) || h.id === seciliId);
const kartToplamBorcu = h => y2(-((h.baslangic || 0) + hareketler(h.id).reduce((t, m) => t + m.miktar, 0)));
// "Gizli kartlar" listesi: gizlenenler + sonradan borcu sıfırdan farklı olan silinmiş kartlar
const gizliKartlar = () => tumHesaplar().filter(h => h.gizli || (h.silindi && Math.abs(kartToplamBorcu(h)) > 0.004));
const hesapBul = id => D.hesaplar.hesaplar.find(h => h.id === id);
const baslikBul = id => D.hesaplar.basliklar.find(b => b.id === id);
const hesapTuru = h => (baslikBul(h.baslikId) || {}).tur || "diger";
const kartMi = h => !!h && hesapTuru(h) === "kart";
const hesapAdi = id => (hesapBul(id) || {}).ad || "—";

// Bir hesabın bütün hareketleri (+ giriş, − çıkış). Çizimde bütün hesaplarınki tek geçişte ayrılır; dönen liste yerinde sıralanmaz.
function hareketler(hesapId) {
  if (ARA_BELLEK) return birKez("hareketler", hareketDizini).get(hesapId) || [];
  const l = [];
  hareketleriGez((id, m) => { if (id === hesapId) l.push(m()); });
  return l;
}
function hareketDizini() {
  const d = new Map();
  hareketleriGez((id, m) => { if (d.has(id)) d.get(id).push(m()); else d.set(id, [m()]); });
  return d;
}
function hareketleriGez(ekle) {
  D.kayitlar.forEach(k => {
    ekle(k.hesapId, () => ({ tur: "kayit", id: k.id, miktar: k.tip === "gider" ? -k.tutar : k.tutar, tarih: k.tarih, saat: k.saat || "", k }));
  });
  D.havaleler.forEach(t => {
    ekle(t.kaynak, () => ({ tur: "havale", id: t.id, miktar: -t.tutar, tarih: t.tarih, saat: t.saat || "", t, giden: true }));
    ekle(t.hedef, () => ({ tur: "havale", id: t.id, miktar: t.tutar, tarih: t.tarih, saat: t.saat || "", t, giden: false }));
  });
  D.esitlemeler.forEach(e => {
    ekle(e.hesapId, () => ({ tur: "esitleme", id: e.id, miktar: e.miktar, tarih: e.tarih, saat: "", e }));
  });
  // Borç: para hesaba girdiyse giriş; ödemeler hesaptan çıkar (döviz/altında TL tutarı kadar)
  D.borclar.forEach(b => {
    if (b.girisMiktar > 0) ekle(b.girisHesapId, () => ({ tur: "borcgiris", id: b.id, miktar: b.girisMiktar, tarih: b.girisTarih || bugun(), saat: "", b }));
    b.odemeler.forEach(o => {
      const m = b.birim === "TL" ? o.miktar : (o.tlTutar || 0);
      if (m) ekle(o.hesapId, () => ({ tur: "borcodeme", id: o.id, miktar: -m, tarih: o.tarih, saat: "", b, o }));
    });
  });
  // Birikim: yatırma hesaptan çıkar, çekme hesaba girer (döviz/altında TL tutarı kadar)
  D.birikimler.forEach(s => s.hareketler.forEach(h => {
    const tlm = s.birim === "TL" ? Math.abs(h.miktar) : (h.tlTutar || 0);
    if (tlm) ekle(h.hesapId, () => ({ tur: "birikim", id: h.id, miktar: h.miktar > 0 ? -tlm : tlm, tarih: h.tarih, saat: "", s, h }));
  }));
}
// Bugüne kadarki bakiye (ileri tarihliler hariç). Kartta eksi = borç.
function bakiye(h, tarihe) {
  tarihe = tarihe || bugun();
  return y2((h.baslangic || 0) + hareketler(h.id).reduce((t, m) => t + (m.tarih <= tarihe ? m.miktar : 0), 0));
}
function ileriEtki(h) {
  const b = bugun();
  return y2(hareketler(h.id).reduce((t, m) => t + (m.tarih > b ? m.miktar : 0), 0));
}

// =====================================================
// KREDİ KARTI
// Kesim günü kuralı (karta göre ayarlanır, varsayılan "sonraki ekstre"):
//   kesimSonraki = true  → kesim günü 00.00'dan sonraki harcamalar yeni ekstreye girer; ekstre bir gün öncesine kadardır.
//   kesimSonraki = false → kesim günü sonuna kadarki harcamalar kesilen ekstreye girer.
// Kesimden sonra karta giren para önce kesilen ekstreyi kapatır, fazlası yeni dönemin borcundan düşer.
// Kesim gününde kartta zaten duran fazla ödeme de yeni dönemin borcundan düşer (1.9.3).
// Kullanılan limit = ileri tarihli taksitler dahil bütün borç.
// =====================================================
function kesimTarihi(h, ay) { return ayaGunKoy(ay, h.kesimGunu); }
// Hareket kesilen ekstreye mi giriyor? (k = kesim tarihi)
function ekstreyeGirer(h, m, k) {
  if (m.tarih < k) return true;
  if (m.tarih > k) return false;
  // Kesim günü: para girişleri her zaman "ödenen" sayılır; harcamalar ayara göre
  return h.kesimSonraki === false && m.miktar < 0;
}
// Bir tarihin girdiği ekstrenin kesim tarihi
function kapanisKesimi(h, tarih, negatif) {
  let ay = tarih.slice(0, 7);
  let k = kesimTarihi(h, ay);
  const girer = tarih < k || (tarih === k && h.kesimSonraki === false && negatif);
  if (!girer) k = kesimTarihi(h, ayKaydir(ay, 1));
  return k;
}

function kartDurumu(h) {
  const m = birKez("kartlar", () => new Map());
  if (!m.has(h)) m.set(h, kartDurumuHesapla(h));
  return m.get(h);
}
function kartDurumuHesapla(h) {
  const bg = bugun();
  const hl = hareketler(h.id);
  const tumBorc = y2(-((h.baslangic || 0) + hl.reduce((t, m) => t + m.miktar, 0)));
  const kullanilan = Math.max(0, tumBorc);
  const limit = h.limit || 0;
  const s = { kullanilan, limit, kullanilabilir: limit ? y2(limit - kullanilan) : null, ekstre: null };
  if (!(h.kesimGunu >= 1)) return s;

  let ay = bg.slice(0, 7);
  let kesim = kesimTarihi(h, ay);
  if (kesim > bg) { ay = ayKaydir(ay, -1); kesim = kesimTarihi(h, ay); }
  const sonrakiKesim = kesimTarihi(h, ayKaydir(ay, 1));
  const sog = h.sonOdemeGunu || h.kesimGunu;
  const sonOdeme = ayaGunKoy(sog > h.kesimGunu ? ay : ayKaydir(ay, 1), sog);

  let bakEkstre = h.baslangic || 0, odenen = 0, donemHarcama = 0, sonrakiTaksit = 0, donemGiris = 0, donemBugune = 0;
  const donemKayitlari = [];
  // Eşitleme hep "bugüne kadar" sayılır: "Kesilen ekstreye" ayarında kesim günü yapılan, ertesi günün tarihini alır (1.9.4)
  hl.forEach(m => {
    if (ekstreyeGirer(h, m, kesim)) { bakEkstre += m.miktar; return; }
    // Kesimden sonraki hareket
    if (m.miktar > 0 && m.tarih <= bg) { odenen += m.miktar; return; }
    if (m.miktar < 0) {
      const kk = kapanisKesimi(h, m.tarih, true);
      if (kk <= sonrakiKesim) { donemHarcama -= m.miktar; donemKayitlari.push(m); if (m.tarih <= bg || m.tur === "esitleme") donemBugune -= m.miktar; }
      else sonrakiTaksit -= m.miktar;
    } else if (m.miktar > 0) {
      // İleri tarihli giriş (taksitlere bölünmüş iade, ileri tarihli ödeme): kendi döneminden düşer (1.9.2)
      if (kapanisKesimi(h, m.tarih, false) <= sonrakiKesim) { donemGiris += m.miktar; if (m.tur === "esitleme") donemBugune -= m.miktar; }
      else sonrakiTaksit -= m.miktar;
    }
  });
  const borc = Math.max(0, y2(-bakEkstre));
  const kalan = Math.max(0, y2(borc - odenen));
  const alacak = Math.max(0, y2(bakEkstre)); // kesimde kartta duran fazla ödeme
  const fazla = Math.max(0, y2(alacak + odenen - borc));
  const asgari = h.asgariOran > 0 ? y2(borc * h.asgariOran / 100) : 0;
  s.ekstre = {
    kesim, sonrakiKesim, sonOdeme, borc, odenen: y2(odenen), kalan, fazla, asgari,
    asgariKalan: Math.max(0, y2(asgari - odenen)),
    gecti: bg > sonOdeme && kalan > 0,
    // Açık dönem: kesimden (ya da ertesi günden) sonraki kesime kadar
    donemBas: h.kesimSonraki === false ? gunEkle(kesim, 1) : kesim,
    donemSon: h.kesimSonraki === false ? sonrakiKesim : gunEkle(sonrakiKesim, -1)
  };
  // Limit dağılımı: bu ekstreye kalan + bu dönem + sonraki aylara ait taksitler + kullanılabilir
  s.donemHarcama = y2(donemHarcama);
  s.sonrakiTaksit = Math.max(0, y2(sonrakiTaksit));
  s.buDonem = Math.max(0, y2(kullanilan - kalan - s.sonrakiTaksit));
  s.donemKayitlari = donemKayitlari;
  // Ekranda gösterilen ekstre (1.9.2): kesilen ekstrenin borcu bitince sıradaki ekstreye geçilir.
  // Ödenmemiş ekstre, son ödeme günü geçse de ödenene kadar görünür.
  if (kalan > 0) s.gosterilen = { siradaki: false, tutar: kalan, kesim, sonOdeme, gecti: s.ekstre.gecti };
  else {
    const sonrakiAy = sonrakiKesim.slice(0, 7);
    s.gosterilen = {
      siradaki: true, tutar: Math.max(0, y2(donemHarcama - fazla - donemGiris)), kesim: sonrakiKesim,
      sonOdeme: ayaGunKoy(sog > h.kesimGunu ? sonrakiAy : ayKaydir(sonrakiAy, 1), sog), gecti: false,
      fazla: Math.max(0, y2(-tumBorc)),
      biriken: y2(donemBugune - fazla) // bugüne kadar biriken; fazla ödemede eksi olabilir (Bankayla eşitle)
    };
  }
  return s;
}

// Kartın taksit planı: önümüzdeki 6 ekstreye düşen taksitler ve devam eden taksitli alışverişler
function kartTaksitleri(h) {
  const st = kartDurumu(h);
  const sonuc = { aylar: [], devam: [], buAy: 0 };
  if (!st.ekstre) return sonuc;
  const kesimler = [];
  let ay = st.ekstre.sonrakiKesim.slice(0, 7);
  for (let i = 0; i < 6; i++) { kesimler.push(kesimTarihi(h, ay)); ay = ayKaydir(ay, 1); }
  const toplam = {};
  const gruplar = {};
  D.kayitlar.forEach(k => {
    if (k.hesapId !== h.id || !k.taksitGrup) return;
    (gruplar[k.taksitGrup] = gruplar[k.taksitGrup] || []).push(k);
    const kk = kapanisKesimi(h, k.tarih, true);
    if (kk >= kesimler[0] && kk <= kesimler[5]) toplam[kk] = (toplam[kk] || 0) + k.tutar;
  });
  sonuc.aylar = kesimler.map(k => ({ kesim: k, etiket: AYLAR_KISA[+k.slice(5, 7) - 1], tutar: y2(toplam[k] || 0) }));
  sonuc.buAy = sonuc.aylar[0].tutar;
  const bg = bugun();
  Object.values(gruplar).forEach(l => {
    l.sort((a, b) => a.taksitNo - b.taksitNo);
    const odenen = l.filter(k => k.tarih <= bg).length;
    if (odenen >= l[0].taksitSayisi) return;
    sonuc.devam.push({ ad: l[0].not || kalemAdi(l[0]), aylik: l[0].tutar, odenen, sayi: l[0].taksitSayisi, grup: l[0].taksitGrup });
  });
  return sonuc;
}

// Hesaplar'daki kart satırlarında görünen büyük rakamların toplamı
function kartlardaOdenecek() {
  return y2(tumHesaplar().filter(kartMi).reduce((t, h) => { const s = kartDurumu(h); return t + (s.gosterilen ? s.gosterilen.tutar : s.kullanilan); }, 0));
}

// =====================================================
// DÖNEM (Özet ve Takvim)
// donemGunu = ayın başlangıç günü, 1–28 (1 = takvim ayı). 29–31 her ayda olmadığı için seçilemez (1.7);
// eskiden seçilmişse ya da yedekten gelirse 28 olur.
// Dönem adı başlangıç ayıdır: "Ekim 2026" = 22 Eki – 21 Kas.
// =====================================================
const DONEM_GUNU_EN_COK = 28;
const donemGunu = () => Math.min(D.ayarlar.donemGunu || 1, DONEM_GUNU_EN_COK);
const donemBaslangici = ay => ayaGunKoy(ay, donemGunu());
const donemBitisi = ay => gunEkle(donemBaslangici(ayKaydir(ay, 1)), -1);
function donemAyi(tarih) {
  const ay = tarih.slice(0, 7);
  return tarih >= donemBaslangici(ay) ? ay : ayKaydir(ay, -1);
}
const buDonemAyi = () => donemAyi(bugun());
function donemAraligi(ay) {
  const bas = donemBaslangici(ay), son = donemBitisi(ay);
  return { bas, son, metin: donemGunu() === 1 ? ayAdi(ay) : kisaTarih(bas) + " – " + kisaTarih(son) };
}

// Bir tarih aralığındaki kayıtların toplamları (gerçekleşen = bugüne kadar, planlanan = sonrası)
function aralikToplami(bas, son) {
  const bg = bugun();
  const t = { gelir: 0, gider: 0, gelirPlan: 0, giderPlan: 0, iade: 0 };
  D.kayitlar.forEach(k => {
    if (k.tarih < bas || k.tarih > son) return;
    const plan = k.tarih > bg;
    if (k.tip === "gelir") plan ? t.gelirPlan += k.tutar : t.gelir += k.tutar;
    else if (k.tip === "gider") plan ? t.giderPlan += k.tutar : t.gider += k.tutar;
  });
  // Arkadaştan gelen geri ödemeler harcamanın grubundan, iadeler ("İadeler" satırı) toplam giderden düşer; gelir sayılmaz
  const topla = o => Object.values(o).reduce((a, b) => a + b, 0);
  t.gider -= topla(aralikDusumleri(bas, son, false));
  t.giderPlan -= topla(aralikDusumleri(bas, son, true));
  t.iade = aralikIadeleri(bas, son, false).reduce((a, x) => a + x.d, 0);
  t.gider -= t.iade;
  t.giderPlan -= aralikIadeleri(bas, son, true).reduce((a, x) => a + x.d, 0);
  // "Bütçeye dahil" tekrarların gelecek tarihleri planlanana katılır
  if (typeof planliTekrarlar === "function") planliTekrarlar(bas, son).forEach(p => {
    if (!p.kural.kesin) return;
    if (p.kural.tip === "gelir") t.gelirPlan += p.kural.tutar; else t.giderPlan += p.kural.tutar;
  });
  Object.keys(t).forEach(a => { t[a] = y2(t[a]); });
  return t;
}

// =====================================================
// BAŞKASINDAN GELEN PARA VE İADE (tip "iade")
// Hesaba girer, gelir sayılmaz. Bir harcamaya bağlanırsa o harcamanın geri ödemesi olur:
// Özet'te o harcamanın grubundan (harcamanın tarihinde) düşer. Bağlanmazsa sadece bakiyeyi artırır.
// magaza: true → mağaza iadesi ("İade"); harcama kartla yapıldıysa para o karta girebilir.
// Özet'te: mağaza iadesi ve taksitli harcamanın geri ödemesi İADENİN GELDİĞİ ayda ayrı "İadeler" satırında görünür
// ve o ayın toplam giderinden düşer (grup tutarları değişmez, hiçbir kuruş kaybolmaz).
// Arkadaştan gelen geri ödeme (tek çekim harcama) harcamanın ayında o harcamanın grubundan düşer.
// Taksitler değişmez, para iade günü tek seferde hesaba/karta girer.
// =====================================================
const KALEM_BASKASINDAN = "Başkasından gelen";
// Çizim için kayıt dizinleri (hepsi D.kayitlar sırasında): kimlik → kayıt, kimlik → gider, taksit grubu → giderler, harcama → iadeleri
function kayitDizini() {
  const d = { hepsi: new Map(), gider: new Map(), taksit: new Map(), iade: new Map() };
  const ekle = (m, a, x) => { if (m.has(a)) m.get(a).push(x); else m.set(a, [x]); };
  D.kayitlar.forEach((k, sira) => {
    if (!d.hepsi.has(k.id)) d.hepsi.set(k.id, k);
    if (k.tip === "gider") { if (!d.gider.has(k.id)) d.gider.set(k.id, k); if (k.taksitGrup) ekle(d.taksit, k.taksitGrup, k); }
    else if (k.tip === "iade") ekle(d.iade, k.iadeKayitId, { sira, i: k });
  });
  return d;
}
const kayitlarDizini = () => birKez("kayitlar", kayitDizini);
const kayitBul = id => ARA_BELLEK ? kayitlarDizini().hepsi.get(id) : D.kayitlar.find(k => k.id === id);
const iadeAdi = k => k.magaza ? "İade" : KALEM_BASKASINDAN;
function iadeHarcamasi(i) {
  if (!i || i.tip !== "iade" || !i.iadeKayitId) return null;
  if (ARA_BELLEK) return kayitlarDizini().gider.get(i.iadeKayitId) || null;
  return D.kayitlar.find(k => k.id === i.iadeKayitId && k.tip === "gider") || null;
}
// Harcamanın bütün parçaları (taksitliyse bütün taksitler)
function harcamaParcalari(k) {
  if (ARA_BELLEK && k && k.taksitGrup) return (kayitlarDizini().taksit.get(k.taksitGrup) || []).slice();
  return k && k.taksitGrup ? D.kayitlar.filter(x => x.tip === "gider" && x.taksitGrup === k.taksitGrup) : (k ? [k] : []);
}
// Harcamanın toplam tutarı (taksitliyse bütün taksitler)
const harcamaToplami = k => y2(harcamaParcalari(k).reduce((t, x) => t + x.tutar, 0));
// Bir harcamaya yapılan geri ödemelerin toplamı (haric: düzenlenen geri ödeme). Taksitlide bütün taksitlere yapılanlar.
function iadeToplami(kayitId, haric) {
  const k = kayitBul(kayitId);
  const idler = new Set(k ? harcamaParcalari(k).map(x => x.id) : [kayitId]);
  const disari = i => haric instanceof Set ? haric.has(i.id) : i.id === haric; // haric: kimlik ya da kimlik kümesi (taksitli iade grubu)
  if (ARA_BELLEK) {
    const l = [], d = kayitlarDizini().iade;
    idler.forEach(id => l.push(...(d.get(id) || [])));
    if (idler.size > 1) l.sort((a, b) => a.sira - b.sira); // toplama sırası da aynı kalsın
    return y2(l.reduce((t, x) => t + (disari(x.i) ? 0 : x.i.tutar), 0));
  }
  return y2(D.kayitlar.reduce((t, i) => t + (i.tip === "iade" && idler.has(i.iadeKayitId) && !disari(i) ? i.tutar : 0), 0));
}
// Satırda gösterilecek iade: taksite bölünmüş iade varsa sadece o taksidin payı, yoksa harcamanın bütün iadesi
function satirIadesi(k) {
  const l = ARA_BELLEK ? (kayitlarDizini().iade.get(k.id) || []).map(x => x.i) : D.kayitlar;
  const pay = l.reduce((t, i) => t + (i.tip === "iade" && i.iadeTaksit && i.iadeKayitId === k.id ? i.tutar : 0), 0);
  return pay > 0 ? y2(pay) : iadeToplami(k.id);
}
// Bütün düşümler: [{ i (iade kaydı), h (harcama), iadeSatiri (true: "İadeler" satırında, iadenin günü), tarih, grupId, kalem, d }]
function iadeDusumleri() { return birKez("iadeDusumleri", iadeDusumleriniBul); }
function iadeDusumleriniBul() {
  const l = [];
  D.kayitlar.forEach(i => {
    const h = iadeHarcamasi(i);
    if (!h) return;
    const ayri = !!(i.magaza || h.taksitGrup);
    l.push({ i, h, ayri, tarih: ayri ? i.tarih : h.tarih, grupId: h.grupId, kalem: kalemAdi(h), d: i.tutar });
  });
  return l;
}
const planMi = (tarih, plan) => (tarih > bugun()) === plan;
// Arkadaştan gelen geri ödemelerin gruplara düşümü (plan: false → bugüne kadar, true → sonrası).
// Geri ödeme harcamanın kalanını geçemediği için grup eksiye düşmez.
function aralikDusumleri(bas, son, plan) {
  const dus = {};
  iadeDusumleri().forEach(x => { if (!x.ayri && x.tarih >= bas && x.tarih <= son && planMi(x.tarih, plan)) dus[x.grupId] = y2((dus[x.grupId] || 0) + x.d); });
  return dus;
}
// Aralıkta gelen iadeler ("İadeler" satırı)
function aralikIadeleri(bas, son, plan) {
  return iadeDusumleri().filter(x => x.ayri && x.tarih >= bas && x.tarih <= son && planMi(x.tarih, plan));
}
