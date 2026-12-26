// =====================================================
// EKSTRE İÇE AKTARMA (Ayarlar › İşlemler › Ekstre içe aktar)
// Kredi kartı ekstresi (PDF) telefonda okunur (pdf.js, lib/ klasöründe; internet gerekmez, dosya hiçbir yere gitmez).
// İlk desteklenen düzen: QNB (tarih · açıklama · tutar · taksit "2/3"). Asıl kart ve sanal kart aynı karta yazılır;
// sanal kart satırlarının notuna "Sanal kart" eklenir.
// - Okunan satırların toplamı + önceki dönem bakiyesi = dönem borcu mu? Tutmazsa uyarı.
// - Ekstredeki indirim satırı (eksi tutar) aynı gün aynı işyerindeki harcamadan düşülür.
// - Zaten girilmiş olanlar eşleşir ("Kayıtlı"): aynı kart, aynı tutar (indirimli ya da indirimsiz), tarih ±3 gün.
//   Taksit satırı: aynı kartta aynı taksit sayısı ve taksit tutarı olan taksitli harcama. Ödeme: karta yapılan havale.
//   Kesin eşleşmeyip benzeri olan taksit (tarihi farklı girilmiş, tek çekim girilmiş) "Benzeri kayıtlı" diye seçilmeden gelir (1.7).
// - Taksit satırındaki tarih alışverişin ilk günüdür. Tarih bu ekstrenin dönemine düşüyor ve taksit no 1'den büyükse banka
//   taksidin kendi gününü yazmış demektir; ilk gün geriye doğru hesaplanır (ilkTarih).
// - Taksitli harcamanın indirimi sadece o ekstredeki taksitten düşer, öbür taksitler tam tutarla yazılır (1.7).
// - Yeni satırın kalemi: işyeri hafızası (D.ayarlar.isyerleri: anahtar → kalemId) > bilinen adlardan tahmin > sorulur.
//   Bir işyerine kalem seçilince o işyerinin bütün satırlarına uygulanır; eklerken hafızaya yazılır.
// - Yeni taksitli harcama bütün taksitleriyle eklenir (ilk taksit alışveriş tarihinde).
// - Eşleşmeyen ödemeler seçili gelmez (seçilirse "Nereden" hesabından karta havale olarak eklenir).
// =====================================================

SIMGE_YOLLARI.belge = '<path d="M7 3h7l5 5v13H7z"/><path d="M14 3v5h5M10 13h6M10 17h6"/>';

// ---------- PDF okuma ----------
function betikYukle(src) {
  return new Promise((ok, hata) => {
    const s = document.createElement("script");
    s.src = src; s.onload = ok; s.onerror = () => hata(new Error(src + " yüklenemedi"));
    document.head.appendChild(s);
  });
}
async function pdfHazirla() {
  if (window.pdfjsLib) return window.pdfjsLib;
  // Önce worker: pdfjsWorker tanımlıysa pdf.js ayrı iş parçacığı açmadan çalışır (file:// ve iPhone'da sorunsuz)
  await betikYukle("lib/pdf.worker.min.js");
  await betikYukle("lib/pdf.min.js");
  return window.pdfjsLib;
}
// Bazı banka PDF'lerinde Türkçe harflerin karşılığı yok: kontrol karakteri (\x00–\x1f) olarak çıkıyor ve kodu
// her PDF'te, her yazı tipinde farklı. Çözüm: her (yazı tipi, kod) önce özel bir işarete çevrilir, sonra ekstrede hep
// geçen kelimelerden (Ödeme, İşlem, Dönem, Müşteri…) hangi harf olduğu öğrenilir. Öğrenilemeyen harf atlanır.
const PDF_SOZLUK = ("ödeme ödemeler ödemesi işlem açıklaması müşteri dönem karşılığı özel ücret ücretler ücreti çekim alışveriş alışverişinizin " +
  "sipariş siparişin teşekkür bankacılığı perşembe çarşamba cumartesi şubat ağustos eylül kasım aralık şti istanbul izmir " +
  "üniversite üniversitesi migros güven bim şişli ilçe türkiye önceki sonraki yenilenecektir yenilenen için indirim ind " +
  "gıda sanayi ticaret limited şirketi ürünleri petrol büyük mükellefler esentepe büyükdere kristal binası adres unvanı sicil gecikme faizi " +
  "nakit avans limiti kullanılabilir kazanılan kullanılan devreden oranı tutarı tarihi numarası kartı kredi asıl sanal toplamı hesap " +
  "özetiniz alacaklar harcamalar vergi diğer eğitim sağlık market şarküteri kardeşler pastanesi müdürlüğü genel " +
  "ulaşım bedeli çiğköfte döner köfte börek fırın fırını çay kahve dünyası üsküdar beşiktaş kadıköy bağcılar çankaya yenişehir " +
  "eskişehir bursa tuzla pendik kartal maltepe ataşehir " +
  "ümraniye çekmeköy sancaktepe beykoz sarıyer eyüp bayrampaşa güngören esenler bahçelievler bakırköy küçükçekmece büyükçekmece " +
  "beylikdüzü esenyurt avcılar başakşehir arnavutköy teknik işletmesi işletmeleri işl hizmetleri şubesi şube mağazası " +
  "mağazacılık giyim tekstil çiçek eczanesi eczane otoparkı köprü geçiş otoyol türk telekom yemeksepeti dükkan bakkal büfe kasap " +
  "manav lokantası restoranı pastane tatlıcı dondurma ödenecek ödemeniz bölüm kuruluş işyeri öğrenci öğretmen güzellik kuaför baş beş taş").split(" ");
const TR_HARF = "çğıöşüiÇĞIÖŞÜİ";
function pdfHarfleriniCoz(satirlar) {
  const oy = {};
  satirlar.forEach(l => l.split(/[\s.,:;\/\-*()]+/).forEach(k => {
    if (!/[\uE000-\uF8FF]/.test(k) || k.length < 2) return;
    const harfler = [...k];
    const buyuk = harfler.every(c => /[\uE000-\uF8FF]/.test(c) || c === c.toLocaleUpperCase("tr-TR"));
    PDF_SOZLUK.forEach(s => {
      const sh = [...s];
      if (sh.length !== harfler.length) return;
      const aday = {};
      for (let i = 0; i < sh.length; i++) {
        const c = harfler[i];
        if (/[\uE000-\uF8FF]/.test(c)) { if (!TR_HARF.includes(sh[i])) return; aday[c] = buyuk || i === 0 ? sh[i].toLocaleUpperCase("tr-TR") : sh[i]; }
        else if (c.toLocaleLowerCase("tr-TR") !== sh[i] && c.toLowerCase() !== sh[i]) return;
      }
      Object.keys(aday).forEach(c => { const o = oy[c] = oy[c] || {}; o[aday[c]] = (o[aday[c]] || 0) + 1; });
    });
  }));
  const harita = {};
  Object.keys(oy).forEach(c => { harita[c] = Object.keys(oy[c]).sort((a, b) => oy[c][b] - oy[c][a])[0]; });
  return satirlar.map(l => l.replace(/[\uE000-\uF8FF]/g, c => harita[c] || "").replace(/\s+/g, " ").trim());
}
// PDF'in satırları (aynı yükseklikteki parçalar soldan sağa birleştirilir)
async function pdfSatirlari(veri) {
  const pdfjs = await pdfHazirla();
  const belge = await pdfjs.getDocument({ data: veri, verbosity: 0, isEvalSupported: false }).promise;
  const satirlar = [], yaziTipleri = [];
  for (let s = 1; s <= belge.numPages; s++) {
    const sayfa = await belge.getPage(s);
    const icerik = await sayfa.getTextContent();
    const gruplar = [];
    icerik.items.forEach(it => {
      if (!it.str || !it.str.trim()) return;
      // Kenardaki dikey yazılar (banka unvanı vb.) satırlara karışmasın
      if (Math.abs(it.transform[1]) > 0.01 || Math.abs(it.transform[2]) > 0.01) return;
      // Karşılığı olmayan harf: yazı tipine ve koduna özel işaret
      let yt = yaziTipleri.indexOf(it.fontName);
      if (yt < 0) { yaziTipleri.push(it.fontName); yt = yaziTipleri.length - 1; }
      const str = it.str.replace(/[\x00-\x1f]/g, c => String.fromCharCode(0xE000 + yt * 32 + c.charCodeAt(0)));
      const x = it.transform[4], y = it.transform[5];
      let g = gruplar.find(a => Math.abs(a.y - y) < 2.5);
      if (!g) { g = { y, p: [] }; gruplar.push(g); }
      g.p.push([x, str, it.width || 0]);
    });
    gruplar.sort((a, b) => b.y - a.y).forEach(g => {
      // Bitişik parçalar boşluksuz birleşir (PDF'te Türkçe harf ayrı parça olabiliyor: "G" "Ü" "VEN")
      let metin = "", son = null;
      g.p.sort((a, b) => a[0] - b[0]).forEach(([x, str, w]) => { metin += (son !== null && x - son > 1.5 ? " " : "") + str; son = x + w; });
      satirlar.push(metin.replace(/\s+/g, " ").trim());
    });
  }
  return pdfHarfleriniCoz(satirlar);
}

// ---------- Ayrıştırma ----------
// "1,234.56" ya da "1.234,56" → 1234.56
function ekstreTutar(s) {
  s = String(s).trim();
  const eksi = s.startsWith("-");
  s = s.replace(/^-/, "");
  const son = Math.max(s.lastIndexOf("."), s.lastIndexOf(","));
  let n;
  if (son >= 0 && s.length - son - 1 === 2) n = parseFloat(s.slice(0, son).replace(/[.,]/g, "") + "." + s.slice(son + 1));
  else n = parseFloat(s.replace(/[.,]/g, ""));
  return eksi ? -n : n;
}
const ekstreTarih = (g, a, y) => y + "-" + a + "-" + g;
// İşyeri anahtarı: PDF'te Türkçe harfler düşebildiği için (PİDECİ → "P DEC ") harfler sadeleştirilir
function isyeriAnahtari(aciklama) {
  return normal(aciklama.replace(/\bTRTR\b/g, "")).replace(/[0-9]/g, "").replace(/[iuoscg]/g, "").slice(0, 12);
}
// Not için okunur ad: "ORNEK MARKET ANKARA TRTR" → "Ornek Market Ankara"
function isyeriAdi(aciklama) {
  return aciklama.replace(/\bTRTR\b/g, "").replace(/\s+/g, " ").trim().replace(/I/g, "i").toLocaleLowerCase("tr-TR")
    .replace(/(^|[\s\-/*.])(\S)/g, (m, a, b) => a + b.toLocaleUpperCase("tr-TR"));
}
// Taksitli alışverişin ilk günü (başlıktaki açıklamaya bak). Kesim hafta sonu yüzünden kayabildiği için 3 gün pay bırakılır.
function taksitIlkTarihi(r, kesim) {
  if (!kesim || r.taksitNo < 2) return r.tarih;
  const donemBasi = ayaGunKoy(ayKaydir(kesim.slice(0, 7), -1), +kesim.slice(8, 10));
  if (gunFarki(donemBasi, r.tarih) <= 3) return r.tarih;
  return ayaGunKoy(ayKaydir(r.tarih.slice(0, 7), -(r.taksitNo - 1)), +r.tarih.slice(8, 10));
}
function ekstreCoz(satirlar) {
  const s = { kesim: null, donemBorcu: null, onceki: 0, satirlar: [], okunamayan: [] };
  let sanal = false, no = 0;
  // Tutar her zaman kuruşlu (1,234.56); sondaki ParaPuan tam sayı. Açıklamadaki "MAGAZA 12", "OTOMAT 100" tutar sanılmasın.
  const desen = /^(\d{2})[/.](\d{2})[/.](\d{4})\s+(.+?)\s+(-?\d[\d.,]*[.,]\d{2})(?:\s+(\d{1,2})\s*\/\s*(\d{1,2}))?(?:\s+\d+)?$/;
  satirlar.forEach(l => {
    let m;
    if (!s.kesim && (m = l.match(/Kesim Tarihi\s*:?\s*(\d{2})[/.](\d{2})[/.](\d{4})/i))) s.kesim = ekstreTarih(m[1], m[2], m[3]);
    if (s.donemBorcu === null && (m = l.match(/nem Borcu\s*:\s*(-?\d[\d.,]*\d)/i))) s.donemBorcu = ekstreTutar(m[1]);
    if ((m = l.match(/nceki.{0,6}nem Bakiye\S*\s+(-?\d[\d.,]*\d)/i))) s.onceki = ekstreTutar(m[1]);
    if (/SANAL KART/i.test(l) && !/Toplam/i.test(l)) sanal = true;
    else if (/ASIL KART\s*:/i.test(l)) sanal = false;
    // Satırın başına kenar yazısı karışmış olabilir: tarih satırın içinde de aranır
    const bas = l.search(/\d{2}[/.]\d{2}[/.]\d{4}\s/);
    if (bas < 0 || /Kesim Tarihi|deme Tarihi|sonraki/i.test(l)) return;
    l = l.slice(bas);
    m = l.match(desen);
    if (!m) { if (/-?\d[\d.,]*[.,]\d{2}$/.test(l)) s.okunamayan.push(l); return; }
    const aciklama = m[4].trim(), tutar = ekstreTutar(m[5]);
    let tur = "harcama";
    if (tutar < 0) tur = /deme\b|odeme|ödeme|tesekk/i.test(aciklama) ? "odeme" : "indirim";
    else if (m[6]) tur = "taksit";
    else if (/kampanya.*[uü]?cret|\bbsmv\b|\bkkdf\b|y[ıi]ll[ıi]k.*[uü]?cret|kart [uü]?creti/i.test(aciklama)) tur = "ucret";
    s.satirlar.push({
      id: "s" + (++no), tarih: ekstreTarih(m[1], m[2], m[3]), aciklama, ad: tur === "odeme" ? "Karta ödeme" : isyeriAdi(aciklama), anahtar: isyeriAnahtari(aciklama),
      tutar, indirim: 0, tur, sanal, taksitNo: m[6] ? +m[6] : 0, taksitSayisi: m[7] ? +m[7] : 0
    });
  });
  s.satirlar.forEach(r => { if (r.tur === "taksit") r.ilkTarih = taksitIlkTarihi(r, s.kesim); });
  // Toplam kontrolü
  s.okunanToplam = y2(s.satirlar.reduce((t, r) => t + r.tutar, 0));
  s.tuttu = s.donemBorcu !== null && Math.abs(y2(s.onceki + s.okunanToplam) - s.donemBorcu) < 0.02;
  // İndirimler harcamaya bağlanır
  s.satirlar.filter(r => r.tur === "indirim").forEach(r => {
    const ind = -r.tutar;
    const adaylar = s.satirlar.filter(h => (h.tur === "harcama" || h.tur === "taksit") && h.sanal === r.sanal && Math.abs(gunFarki(h.tarih, r.tarih)) <= 1 &&
      h.anahtar.slice(0, 5) === r.anahtar.slice(0, 5) && h.tutar - h.indirim > ind)
      .sort((a, b) => Math.abs(gunFarki(a.tarih, r.tarih)) - Math.abs(gunFarki(b.tarih, r.tarih))); // önce aynı gün (1.9.6)
    const net = h => (h.tutar - h.indirim - ind).toFixed(2);
    const h = adaylar.find(a => r.aciklama.includes(net(a))) || adaylar[0];
    if (h) { h.indirim = y2(h.indirim + ind); r.bagli = h.id; }
  });
  s.satirlar = s.satirlar.filter(r => !r.bagli);
  return s;
}

// ---------- Kalem tahmini ----------
const EKSTRE_TAHMIN = [
  [/petrol|akaryak|opet|shell|\bbp\b|total ?energ|lukoil|\bpo\b|benz[i ]?n/i, ["benzin", "akaryakıt", "yakıt"]],
  [/kahve|cafe|kafe|coffee|coffe|starbucks|espresso/i, ["kahve"]],
  [/m.?gros|\bb.?m\b|a101|\bsok\b|carrefour|market|f.?le\b|happy center|macrocenter|tarım kredi/i, ["market", "mutfak"]],
  [/yemek|uber ?eats|getir|doyuyo|burger|pizza|d.?ner|lokanta|restoran|kebap|kfc|mcdonald/i, ["yemek", "dışarıda yemek"]],
  [/game ?pass|xbox/i, ["xbox"]],
  [/apple\.com|icloud/i, ["icloud", "apple"]],
  [/claude|anthropic/i, ["claude"]],
  [/netflix/i, ["netflix"]], [/spotify/i, ["spotify"]], [/youtube/i, ["youtube"]],
  [/jeans|\blcw?\b|waikiki|defacto|koton|zara|\bh&m\b|mav.? |colin|boyner|flo\b/i, ["kıyafet", "giyim"]],
  [/eczane|pharma/i, ["eczane", "sağlık"]]
];
function kalemAdla(adlar) {
  const n = adlar.map(normal);
  for (const g of giderGruplari()) for (const k of g.kalemler) if (!k.gizli && n.includes(normal(k.ad))) return k.id;
  return null;
}
function kalemTahmin(r) {
  const h = (D.ayarlar.isyerleri || {})[r.anahtar];
  if (h && kalemBul(h)) return { kalemId: h, kaynak: "hatırlandı" };
  if (r.tur === "ucret") return { kalemId: kalemAdla(["banka ücreti"]) || "yeni:banka", kaynak: "tahmin" };
  for (const [re, adlar] of EKSTRE_TAHMIN) if (re.test(r.aciklama)) { const k = kalemAdla(adlar); if (k) return { kalemId: k, kaynak: "tahmin" }; }
  return { kalemId: null, kaynak: "" };
}

// ---------- Uygulamadaki kayıtlarla eşleştirme ----------
function ekstreEsle(cozum, hesapId) {
  const kullanilan = new Set();
  const yakin = (a, b) => Math.abs(gunFarki(a, b)) <= 3;
  const ayni = (a, b) => Math.abs(a - b) < 0.011;
  // İlk taksitlerin tarihleri
  const ilk = {};
  D.kayitlar.forEach(k => { if (k.hesapId === hesapId && k.taksitGrup && k.taksitNo === 1) ilk[k.taksitGrup] = k.tarih; });
  const l = cozum.satirlar.map(r0 => Object.assign({}, r0, { durum: "yeni", secili: false, kalemId: null, kaynak: "" }));
  // Ekstreden eklenen kaydın notu işyeri adıyla başlar
  const ayniIsyeri = (k, r) => isyeriAnahtari(k.not || "").startsWith(r.anahtar.slice(0, 6));
  const harcamaAdayi = (r, sadeceAyni) => {
    const net = y2(r.tutar - r.indirim);
    return D.kayitlar.filter(k => k.tip === "gider" && k.hesapId === hesapId && !k.taksitGrup && !kullanilan.has(k.id) && yakin(k.tarih, r.tarih) &&
      (ayni(k.tutar, net) || ayni(k.tutar, r.tutar)) && (!sadeceAyni || ayniIsyeri(k, r)))
      .sort((a, b) => Math.abs(gunFarki(a.tarih, r.tarih)) - Math.abs(gunFarki(b.tarih, r.tarih)))[0];
  };
  const bagla = (r, es) => { if (es) { kullanilan.add(es.id); r.durum = "kayitli"; } };
  // 1. tur: aynı işyerinden kayıtlar (başka işyerinin aynı tutarlı kaydını kapmasın), 2. tur: elle girilmiş kayıtlar
  [true, false].forEach(sadeceAyni => l.forEach(r => {
    if (r.durum === "yeni" && (r.tur === "harcama" || r.tur === "ucret")) bagla(r, harcamaAdayi(r, sadeceAyni));
  }));
  // Taksitler: 1. tur aynı işyeri, 2. tur elle girilmiş, 3. tur 1.6.1'e kadar indirimi bütün taksitlerden düşülerek eklenmiş olanlar.
  // Kuruş farkı: uygulama bölümün artığını son taksite yazar (12 taksitte 11 kuruşa kadar), banka başka taksite yazabilir.
  const taksitAdaylari = r => D.kayitlar.filter(k => k.tip === "gider" && k.hesapId === hesapId && k.taksitGrup && !kullanilan.has(k.id) &&
    k.taksitSayisi === r.taksitSayisi && k.taksitNo === r.taksitNo && ilk[k.taksitGrup]);
  const taksitTutari = (k, r) => [r.tutar, r.tutar - r.indirim].some(t => Math.abs(k.tutar - t) <= 0.01 * r.taksitSayisi + 0.04);
  [(k, r) => taksitTutari(k, r) && ayniIsyeri(k, r), taksitTutari, (k, r) => ayniIsyeri(k, r) && /indirim/.test(k.not || "") && k.tutar < r.tutar].forEach(uyar => l.forEach(r => {
    if (r.tur === "taksit" && r.durum === "yeni") bagla(r, taksitAdaylari(r).find(k => yakin(ilk[k.taksitGrup], r.ilkTarih) && uyar(k, r)));
  }));
  // Benzeri: aynı taksit sayısı ve tutarı, ilk günü 45 güne kadar farklı; ya da toplamı tek çekim, ya da bu taksit tek harcama olarak girilmiş
  const benzeri = r => {
    const t = taksitAdaylari(r).find(k => taksitTutari(k, r) && Math.abs(gunFarki(ilk[k.taksitGrup], r.ilkTarih)) <= 45);
    if (t) { kullanilan.add(t.id); return kisaTarih(ilk[t.taksitGrup]) + ", " + t.taksitSayisi + " taksit"; }
    const gun = ayaGunKoy(ayKaydir(r.ilkTarih.slice(0, 7), r.taksitNo - 1), +r.ilkTarih.slice(8, 10)), top = r.tutar * r.taksitSayisi;
    const e = D.kayitlar.find(k => k.tip === "gider" && k.hesapId === hesapId && !k.taksitGrup && !kullanilan.has(k.id) &&
      (Math.abs(k.tutar - top) <= 0.01 * r.taksitSayisi + r.indirim + 0.04 && Math.abs(gunFarki(k.tarih, r.ilkTarih)) <= 10 || taksitTutari(k, r) && (yakin(k.tarih, gun) || yakin(k.tarih, r.tarih))));
    if (e) kullanilan.add(e.id);
    return e ? kisaTarih(e.tarih) + ", tek çekim" : "";
  };
  l.forEach(r => {
    if (r.tur === "taksit") { if (r.durum === "yeni") r.benzer = benzeri(r); }
    else if (r.tur === "odeme") bagla(r, D.havaleler.find(h => h.hedef === hesapId && !kullanilan.has(h.id) && ayni(h.tutar, -r.tutar) && yakin(h.tarih, r.tarih)));
    else if (r.tur === "indirim") bagla(r, D.kayitlar.find(k => k.tip === "iade" && k.hesapId === hesapId && !kullanilan.has(k.id) && ayni(k.tutar, -r.tutar) && yakin(k.tarih, r.tarih)));
    if (r.durum === "kayitli") return;
    // Harcaması bu ekstrede olmayan indirim/iade: karta geri giren para olarak eklenir
    if (r.tur === "indirim") { r.secili = true; return; }
    if (r.tur === "odeme") return;
    Object.assign(r, kalemTahmin(r));
    r.secili = !!r.kalemId && !r.benzer;
  });
  return l;
}

// Kalem sorulmayan satırlar
const kalemsiz = r => r.tur === "odeme" || r.tur === "indirim";
// ---------- Ekran ----------
function ekstreKalemAdi(id) {
  if (id === "yeni:banka") return "Diğer › Banka ücreti";
  const b = id && kalemBul(id);
  return b ? (b.grup ? b.grup.ad + " › " : "") + b.kalem.ad : "";
}
function kutucuk(acik, veri) {
  return '<button type="button" role="checkbox" aria-checked="' + !!acik + '" aria-label="Ekle" ' + veri + ' style="width:44px;height:44px;margin:-10px 0 -10px -12px;display:flex;align-items:center;justify-content:center;background:none;border:0;flex:none">' +
    '<span style="width:22px;height:22px;box-sizing:border-box;border-radius:7px;display:flex;align-items:center;justify-content:center;' +
    (acik ? 'background:var(--vurgu);border:0">' + simge("ok", "#0A1530", 16, 2.4) : 'border:1.5px solid var(--kenar2)">') + "</span></button>";
}
function ekstreSatiri(r) {
  const tutar = y2(r.tutar - r.indirim);
  let alt;
  if (r.durum === "kayitli") alt = '<span class="gelir-renk">Kayıtlı</span>';
  else if (r.tur === "indirim") alt = "İndirim / iade · karta geri girer";
  else if (r.tur === "odeme") alt = "Karta ödeme · uygulamada yok";
  else {
    const k = ekstreKalemAdi(r.kalemId);
    alt = k ? esc(k) + (r.kaynak ? ' <span class="soluk">· ' + r.kaynak + "</span>" : "") : '<span style="color:var(--uyari)">Kalem seç</span>';
  }
  const ek = [];
  if (r.taksitSayisi) ek.push("Taksit " + r.taksitNo + "/" + r.taksitSayisi + (r.durum === "yeni" ? (r.benzer && !r.secili ? "" : " · " + r.taksitSayisi + " taksit eklenir") : ""));
  if (r.durum === "yeni" && r.benzer) ek.push("Benzeri kayıtlı: " + r.benzer);
  if (r.indirim) ek.push(tl(r.indirim) + " indirim düşüldü");
  const pasif = r.durum !== "yeni";
  const secilebilir = !pasif && !kalemsiz(r);
  return '<div class="satir"' + (pasif ? ' style="opacity:.55"' : "") + ">" +
    (pasif ? '<span style="width:22px;flex:none">' + (r.durum === "kayitli" ? simge("ok", "#6CC46C", 18, 2.2) : "") + "</span>" : kutucuk(r.secili, 'data-is="ekstre-isaret" data-id="' + r.id + '"')) +
    '<button type="button" class="ana" style="background:none;border:0;padding:0;text-align:left;color:inherit"' + (secilebilir ? ' data-is="ekstre-kalem" data-id="' + r.id + '"' : " disabled") + ">" +
    "<b>" + esc(r.ad) + "</b><small>" + kisaTarih(r.tarih) + " · " + alt + "</small>" + (ek.length ? "<small>" + esc(ek.join(" · ")) + "</small>" : "") + "</button>" +
    '<span class="tutar' + (tutar < 0 ? " gelir-renk" : "") + '">' + (tutar < 0 ? tl(-tutar) : tl(tutar)) + "</span></div>";
}
ALT_SAYFALAR.ekstre = function () {
  const E = UI.ekstre = UI.ekstre || {};
  const kartlar = gorunurHesaplar().filter(kartMi);
  if (!kartlar.length) return { baslik: "Ekstre içe aktar", govde: '<div class="yigin"><div class="kutu bos-durum">Önce Hesaplar’dan bir kredi kartı ekle.</div></div>' };
  if (!kartlar.some(h => h.id === E.hesapId)) E.hesapId = kartlar[0].id;
  let html = '<div class="yigin">';
  const kartSecimi = '<div class="bolum"><div class="bolum-baslik"><span>Hangi kartın ekstresi?</span></div><div class="kutu" role="radiogroup">' + kartlar.map(h =>
    '<button type="button" class="satir" role="radio" aria-checked="' + (h.id === E.hesapId) + '" data-is="ekstre-kart" data-id="' + h.id + '">' + radyo(h.id === E.hesapId) +
    '<span class="ana"><b>' + esc(h.ad) + "</b>" + (h.kesimGunu ? "<small>Kesim " + h.kesimGunu + "’i</small>" : "") + "</span></button>").join("") + "</div></div>";
  const dosyaDugmesi = yazi => '<label class="ekle-dugme" style="position:relative;cursor:pointer">' + simge("belge", "#7AA7FF", 20) + yazi +
    '<input type="file" accept="application/pdf,.pdf" data-ekstre-dosya style="position:absolute;inset:0;opacity:0;width:100%"></label>';
  if (E.yukleniyor) return { baslik: "Ekstre içe aktar", govde: html + '<div class="kutu bos-durum">Ekstre okunuyor…</div></div>' };
  if (!E.cozum) {
    html += kartSecimi + dosyaDugmesi("Ekstre PDF’ini seç");
    if (E.hata) html += '<div class="hata-yazi" role="alert">' + esc(E.hata) + "</div>";
    html += '<div class="bilgi-yazi" style="padding:0 4px">Bankanın kredi kartı ekstresi (PDF) bu telefonda okunur, hiçbir yere gönderilmez. Uygulamada zaten olan harcamalar eşleşir, sadece eksikler eklenir. Şimdilik QNB ekstresi biçimi destekleniyor.</div>';
    return { baslik: "Ekstre içe aktar", govde: html + "</div>" };
  }
  const c = E.cozum, l = E.satirlar, kart = hesapBul(E.hesapId);
  const yeni = l.filter(r => r.durum === "yeni" && r.tur !== "odeme"), kayitli = l.filter(r => r.durum === "kayitli");
  // Özet kutusu
  html += '<div class="kutu kutu-ic"><div class="soluk" style="font-size:13px">' + esc(kart.ad) + (c.kesim ? " · kesim " + kisaTarih(c.kesim) + " " + c.kesim.slice(0, 4) : "") + "</div>" +
    '<div class="bilgi-izgara" style="margin-top:8px"><div><small>Yeni</small><b>' + yeni.length + "</b></div><div><small>Kayıtlı</small><b>" + kayitli.length + "</b></div>" +
    (c.donemBorcu !== null ? "<div><small>Dönem borcu</small><b>" + tl(c.donemBorcu) + "</b></div>" : "") + "</div>" +
    '<div class="bilgi-yazi" style="margin-top:10px;display:flex;gap:8px;align-items:center">' +
    (c.tuttu ? simge("ok", "#6CC46C", 18, 2.2) + "Okunan satırlar ekstre toplamını tutuyor." : simge("uyari", "#F2A65A", 18) + "<span>Okunan satırlar ekstre toplamını tutmuyor" +
      (c.donemBorcu !== null ? " (okunan " + tl(y2(c.onceki + c.okunanToplam)) + ", ekstre " + tl(c.donemBorcu) + ", fark " + tl(Math.abs(y2(c.donemBorcu - c.onceki - c.okunanToplam))) + ")" : " (dönem borcu okunamadı)") + ".</span>") + "</div>" +
    (c.okunamayan.length ? '<div class="bilgi-yazi" style="margin-top:8px"><b>Okunamayan satırlar:</b><br>' + c.okunamayan.map(esc).join("<br>") + "</div>" : "") + "</div>";
  // Sorulacak işyerleri (kalemi olmayan yeni satırlar, işyerine göre)
  const sorulacak = {};
  yeni.filter(r => !r.kalemId && !kalemsiz(r) && !r.benzer).forEach(r => { const s = sorulacak[r.anahtar] = sorulacak[r.anahtar] || { r, n: 0, t: 0 }; s.n++; s.t += r.tutar - r.indirim; });
  const sk = Object.values(sorulacak);
  if (sk.length) html += '<div class="bolum"><div class="bolum-baslik"><span>Kalemi sorulanlar · bir kez seçince hatırlanır</span></div><div class="kutu">' + sk.map(s =>
    '<button type="button" class="satir" data-is="ekstre-kalem" data-id="' + s.r.id + '"><span class="ana"><b>' + esc(s.r.ad) + "</b><small>" + s.n + " işlem</small></span>" +
    '<span class="tutar">' + tl(s.t) + '</span><span class="kucuk-dugme mavi" style="pointer-events:none">Seç</span></button>').join("") + "</div></div>";
  // Harcamalar (asıl kart, sanal kart)
  [[false, "Asıl kart"], [true, "Sanal kart"]].forEach(([sanal, ad]) => {
    const b = l.filter(r => r.sanal === sanal && r.tur !== "odeme");
    if (!b.length) return;
    const bs = b.filter(r => r.durum === "yeni" && !r.benzer), hepsi = bs.length && bs.every(r => r.secili || !(r.kalemId || kalemsiz(r)));
    html += '<div class="bolum"><div class="bolum-baslik"><span>' + ad + " · " + b.length + " satır</span>" +
      (bs.length ? '<button type="button" style="background:none;border:0;padding:0;color:var(--vurgu);font-size:13px;font-weight:600" data-is="ekstre-hepsi" data-sanal="' + sanal + '">' + (hepsi ? "Hiçbirini seçme" : "Hepsini seç") + "</button>" : "") + '</div><div class="kutu">' + b.map(ekstreSatiri).join("") + "</div></div>";
  });
  // Ödemeler
  const od = l.filter(r => r.tur === "odeme");
  if (od.length) {
    const kaynaklar = tumHesaplar().filter(h => !kartMi(h));
    if (!hesapBul(E.odemeKaynak)) E.odemeKaynak = (kaynaklar[0] || {}).id;
    const eksik = od.filter(r => r.durum === "yeni");
    html += '<div class="bolum"><div class="bolum-baslik"><span>Karta ödemeler · ' + od.length + "</span></div>" + '<div class="kutu">' + od.map(ekstreSatiri).join("") + "</div>" +
      (eksik.length && kaynaklar.length ? '<div class="alan" style="margin-top:10px"><div class="etiket">Eklenecek ödemeler nereden çıktı?</div><div class="cipler">' +
        kaynaklar.map(h => cip(esc(h.ad), h.id === E.odemeKaynak, 'data-is="ekstre-odeme-kaynak" data-id="' + h.id + '"')).join("") + "</div></div>" : "") +
      (eksik.length ? '<div class="bilgi-yazi" style="padding:0 4px">Uygulamada olmayan ödemeler seçili gelmez. Ödemeyi uygulamaya girmediysen seçince hesaptan karta havale olarak eklenir.</div>' : "") + "</div>";
  }
  if (yeni.some(r => r.benzer)) html += '<div class="bilgi-yazi" style="padding:0 4px">“Benzeri kayıtlı” satırlar seçili gelmez: büyük ihtimalle bu alışverişi başka tarihle ya da tek çekim girdin. Ayrı bir alışverişse işaretle, eklenir.</div>';
  html += dosyaDugmesi("Başka ekstre seç");
  const sec = l.filter(r => r.secili && r.durum === "yeni" && (r.kalemId || kalemsiz(r)));
  const toplam = sec.filter(r => !kalemsiz(r)).reduce((t, r) => t + (r.tur === "taksit" ? r.tutar * r.taksitSayisi : r.tutar) - r.indirim, 0);
  return {
    baslik: "Ekstre içe aktar", govde: html + "</div>",
    sabitAlt: '<button type="button" class="dugme" data-is="ekstre-ekle"' + (sec.length ? "" : " disabled") + "><span>" + (sec.length ? sec.length + " satırı ekle" : "Eklenecek satır seçilmedi") + "</span>" +
      (toplam ? "<small>" + esc(tl(toplam) + " harcama") + "</small>" : "") + "</button>"
  };
};

// Dosya seçilince
document.addEventListener("change", async e => {
  if (!e.target.matches || !e.target.matches("[data-ekstre-dosya]")) return;
  const f = e.target.files && e.target.files[0];
  e.target.value = "";
  if (!f) return;
  const E = UI.ekstre = UI.ekstre || {};
  E.yukleniyor = true; E.hata = ""; ciz();
  try {
    const satirlar = await pdfSatirlari(new Uint8Array(await f.arrayBuffer()));
    const c = ekstreCoz(satirlar);
    if (!c.satirlar.length) throw new Error("bos");
    E.cozum = c;
    // Kesim günü tutan kart seçilir
    if (c.kesim) { const k = gorunurHesaplar().find(h => kartMi(h) && +h.kesimGunu === +c.kesim.slice(8, 10)); if (k) E.hesapId = k.id; }
    E.satirlar = ekstreEsle(c, E.hesapId);
  } catch (h) {
    E.cozum = null;
    E.hata = h && h.message === "bos" ? "Bu PDF’te ekstre satırı bulunamadı. Taranmış (resim) bir PDF olabilir ya da bu bankanın biçimi henüz desteklenmiyor." : "PDF okunamadı. Dosya bozuk ya da şifreli olabilir.";
  }
  E.yukleniyor = false; ciz();
});

TIK["ekstre-ac"] = () => { UI.ekstre = null; altSayfaAc({ tip: "ekstre" }); };
TIK["ekstre-kart"] = el => {
  const E = UI.ekstre;
  E.hesapId = el.dataset.id;
  if (E.cozum) E.satirlar = ekstreEsle(E.cozum, E.hesapId);
  ciz();
};
const ekstreSatir = id => UI.ekstre.satirlar.find(r => r.id === id);
TIK["ekstre-isaret"] = el => {
  const r = ekstreSatir(el.dataset.id);
  if (!r) return;
  if (!r.secili && !r.kalemId && !kalemsiz(r)) return TIK["ekstre-kalem"](el);
  r.secili = !r.secili; ciz();
};
TIK["ekstre-hepsi"] = el => {
  const sanal = el.dataset.sanal === "true";
  const b = UI.ekstre.satirlar.filter(r => r.sanal === sanal && r.tur !== "odeme" && r.durum === "yeni" && !r.benzer);
  const hepsi = b.every(r => r.secili || !(r.kalemId || kalemsiz(r)));
  b.forEach(r => { r.secili = !hepsi && !!(r.kalemId || kalemsiz(r)); });
  ciz();
};
TIK["ekstre-odeme-kaynak"] = el => { UI.ekstre.odemeKaynak = el.dataset.id; ciz(); };
// Kalem seçimi: o işyerinin bütün yeni satırlarına uygulanır
TIK["ekstre-kalem"] = el => {
  const r = ekstreSatir(el.dataset.id);
  if (!r) return;
  panelAc(() => ({
    baslik: r.ad, altBaslik: "Kalem · bu işyerinin bütün satırlarına",
    govde: giderGruplari().map(g => {
      const kl = g.kalemler.filter(k => !k.gizli && !(k.sabit && k.id !== r.kalemId));
      if (!kl.length && g.id !== "diger") return "";
      return '<div class="bolum"><div class="bolum-baslik"><span style="display:flex;align-items:center;gap:8px">' + renkNokta(grupRengi(g.id)) + esc(g.ad) + '</span></div><div class="kutu" role="radiogroup">' +
        kl.map(k => secimSatiri(k.ad, "", k.id === r.kalemId, 'data-is="ekstre-kalem-sec" data-id="' + k.id + '"')).join("") +
        (g.id === "diger" && !kalemAdla(["banka ücreti"]) ? secimSatiri("Banka ücreti", "Yeni kalem", r.kalemId === "yeni:banka", 'data-is="ekstre-kalem-sec" data-id="yeni:banka"') : "") + "</div></div>";
    }).join("") + '<div class="bilgi-yazi">Listede olmayan kalemi Ayarlar › Gider kategorisi’nden ekleyebilirsin.</div>'
  }));
  TIK["ekstre-kalem-sec"] = b => {
    const id = b.dataset.id;
    UI.ekstre.satirlar.forEach(x => {
      if (x.durum === "yeni" && !kalemsiz(x) && (x === r || x.anahtar === r.anahtar && !x.benzer)) { x.kalemId = id; x.kaynak = "seçtin"; x.secili = true; }
    });
    panelKapat(); ciz();
  };
};

// Ekle
TIK["ekstre-ekle"] = () => {
  const E = UI.ekstre, kart = hesapBul(E.hesapId);
  const sec = E.satirlar.filter(r => r.secili && r.durum === "yeni" && (r.kalemId || kalemsiz(r)));
  if (!sec.length || !kart) return;
  const hafiza = D.ayarlar.isyerleri = D.ayarlar.isyerleri || {};
  let bankaKalemi = null, n = 0;
  sec.forEach(r => {
    if (r.tur === "odeme") {
      if (!hesapBul(E.odemeKaynak)) return;
      D.havaleler.push({ id: uid(), kaynak: E.odemeKaynak, hedef: kart.id, tutar: y2(-r.tutar), tarih: r.tarih, saat: "", not: "Ekstreden" });
      n++; return;
    }
    if (r.tur === "indirim") {
      D.kayitlar.push({ id: uid(), tip: "iade", magaza: true, hesapId: kart.id, tutar: y2(-r.tutar), tarih: r.tarih, saat: "", not: r.ad + (r.sanal ? " · Sanal kart" : "") });
      n++; return;
    }
    let kalemId = r.kalemId;
    if (kalemId === "yeni:banka") { bankaKalemi = bankaKalemi || kalemEkle("gider", "diger", "Banka ücreti"); kalemId = bankaKalemi.id; }
    const b = kalemBul(kalemId);
    if (!b || !b.grup) return;
    const notlar = [r.ad];
    if (r.sanal) notlar.push("Sanal kart");
    if (r.indirim) notlar.push(tlAcik(r.indirim) + " indirim");
    const ortak = { tip: "gider", kalemId, kalemAd: b.kalem.ad, grupId: b.grup.id, grupAd: b.grup.ad, hesapId: kart.id, saat: "", not: notlar.join(" · ") };
    const tutar = y2(r.tutar - r.indirim);
    if (r.tur === "taksit" && r.taksitSayisi > 1) {
      const grup = uid(), gun = +r.ilkTarih.slice(8, 10);
      for (let i = 0; i < r.taksitSayisi; i++) {
        D.kayitlar.push(Object.assign({ id: uid() }, ortak, { tutar: i + 1 === r.taksitNo ? tutar : r.tutar, tarih: ayaGunKoy(ayKaydir(r.ilkTarih.slice(0, 7), i), gun), taksitGrup: grup, taksitNo: i + 1, taksitSayisi: r.taksitSayisi, taksitToplam: y2(r.tutar * r.taksitSayisi - r.indirim) }));
      }
    } else D.kayitlar.push(Object.assign({ id: uid() }, ortak, { tutar, tarih: r.tarih }));
    if (r.tur !== "ucret") hafiza[r.anahtar] = kalemId;
    n++;
  });
  kaydet("kayitlar", "havaleler", "ayarlar", "kategoriler");
  // Yeniden eşleştir: eklenenler "Kayıtlı" görünür
  E.satirlar = ekstreEsle(E.cozum, E.hesapId);
  ciz();
  bildir(n + " satır eklendi");
};
