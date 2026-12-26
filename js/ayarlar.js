// =====================================================
// AYARLAR
// İşlemler: Kayıt ara, Dönem ayrıntıları, Tekrarlayan işlemler, Eşitlemeler
// Kategori ve hesaplar: Gelir/Gider kategorisi (adını değiştir, birleştir, gizle, sil), Grup bütçeleri, Hesap ve borç ayarları
// Uygulama: Yedekle (yedek al, geri yükle, Excel), Görünüm (mod, renk teması, grafik türü)
// En altta "Bütün verileri sil" (onay penceresi: önce yedek al / hepsini sil / vazgeç).
// =====================================================

function ayarSatiri(simgeAd, ad, deger, veri, renk) {
  return '<button type="button" class="satir" ' + veri + ">" + simge(simgeAd, renk || "#7AA7FF", 20) + '<span class="ana"><b' + (renk ? ' style="color:' + (SIMGE_RENK[renk] || renk) + '"' : "") + ">" + esc(ad) + "</b></span>" +
    (deger !== "" && deger != null ? '<span class="soluk say" style="font-size:15px">' + esc(deger) + "</span>" : "") + (renk ? "" : simge("sag", "#9AA3B2", 18)) + "</button>";
}
EKRANLAR.ayarlar = function () {
  const butceSay = Object.keys(D.ayarlar.butceler || {}).filter(k => D.ayarlar.butceler[k] > 0).length;
  return '<div class="yigin">' +
    '<div class="bolum"><div class="bolum-baslik"><span>İşlemler</span></div><div class="kutu">' +
    ayarSatiri("ara", "Kayıt ara", "", 'data-is="ayar-ac" data-tip="ara"') +
    ayarSatiri("takvim", "Dönem ayrıntıları", ekliGun(donemGunu()), 'data-is="ayar-ac" data-tip="donem"') +
    ayarSatiri("havale", "Tekrarlayan işlemler", D.tekrarlar.length || "", 'data-is="ayar-ac" data-tip="tekrarlar"') +
    ayarSatiri("abonelik", "Abonelikler", abonelikAylik() ? tl(abonelikAylik()) + "/ay" : "", 'data-is="ayar-ac" data-tip="abonelikler"') +
    ayarSatiri("esitle", "Eşitlemeler", D.esitlemeler.length || "", 'data-is="ayar-ac" data-tip="esitlemeler"') +
    ayarSatiri("belge", "Ekstre içe aktar", "", 'data-is="ekstre-ac"') + "</div></div>" +
    '<div class="bolum"><div class="bolum-baslik"><span>Kategori ve hesaplar</span></div><div class="kutu">' +
    ayarSatiri("etiket", "Gelir kategorisi", "", 'data-is="ayar-ac" data-tip="kategori" data-k="gelir"') +
    ayarSatiri("etiket", "Gider kategorisi", "", 'data-is="ayar-ac" data-tip="kategori" data-k="gider"') +
    ayarSatiri("etiket", "Etiketler", acikEtiketler().length || "", 'data-is="ayar-ac" data-tip="etiketler"') +
    ayarSatiri("ozet", "Grup bütçeleri", butceSay || "", 'data-is="ayar-ac" data-tip="butceler"') +
    ayarSatiri("ayar2", "Hesap ve borç ayarları", "", 'data-is="ayar-ac" data-tip="hesapBorc"') + "</div></div>" +
    '<div class="bolum"><div class="bolum-baslik"><span>Uygulama</span></div><div class="kutu">' +
    ayarSatiri("yedek", "Yedekle", D.ayarlar.sonYedek ? kisaTarih(D.ayarlar.sonYedek) : "", 'data-is="ayar-ac" data-tip="yedek"') +
    ayarSatiri("gorunum", "Görünüm", "", 'data-is="ayar-ac" data-tip="gorunum"') + "</div></div>" +
    '<div class="kutu">' + ayarSatiri("sil", "Bütün verileri sil", "", 'data-is="hepsini-sil"', "#FF8A7A") + "</div>" +
    '<div class="bilgi-yazi" style="text-align:center">Sürüm ' + SURUM + " · Veriler sadece bu telefonda saklanır</div></div>";
};
Object.assign(SIMGE_YOLLARI, {
  ara: '<circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/>',
  etiket: '<path d="M3 12V4h8l10 10-8 8z"/><circle cx="7.5" cy="8.5" r="1.5"/>',
  ayar2: '<path d="M4 7h10M18 7h2M4 17h4M12 17h8"/><circle cx="16" cy="7" r="2"/><circle cx="10" cy="17" r="2"/>',
  yedek: '<path d="M12 3v12M7 10l5 5 5-5M4 17v3h16v-3"/>',
  abonelik: '<rect x="3" y="5" width="18" height="15" rx="2"/><path d="M3 10h18M12 13v4M10 15h4"/>',
  gorunum: '<circle cx="12" cy="12" r="9"/><circle cx="8" cy="10" r="1"/><circle cx="12" cy="7.5" r="1"/><circle cx="16" cy="10" r="1"/>'
});
TIK["ayar-ac"] = el => altSayfaAc({ tip: el.dataset.tip, k: el.dataset.k });
TIK["hepsini-sil"] = () => {
  const acildi = Date.now(), son = D.ayarlar.sonYedek;
  sor("Bütün veriler silinsin mi?", "Kayıtlar, hesaplar, borçlar, birikimler ve ayarlar bu telefondan silinir, geri alınamaz. " +
    (son ? "Son yedek: " + uzunTarih(son, true) + "." : "Henüz hiç yedek alınmadı."), [
    { yazi: "Vazgeç" },
    { yazi: "Önce yedek al", tur: "ikincil", is: () => altSayfaAc({ tip: "yedek" }) },
    // Hızlı çift dokunuş pencerenin düğmesine denk gelirse silmesin
    { yazi: "Hepsini sil", tur: "tehlike", is: () => { if (Date.now() - acildi < 700) return TIK["hepsini-sil"](); hepsiniSil(); } }
  ]);
};
function hepsiniSil() {
  // Eski uygulamadan aktarma bir kez yapılır: silince eski veriler geri gelmesin (1.5.3)
  Object.keys(localStorage).filter(k => k.startsWith("sifir_") && k !== "sifir_eskiAktarildi").forEach(k => localStorage.removeItem(k));
  location.reload();
}

// ---------- Dönem ayrıntıları ----------
ALT_SAYFALAR.donem = function () {
  const gun = donemGunu();
  const ar = donemAraligi(buDonemAyi());
  const kartlar = gorunurHesaplar().filter(kartMi);
  let html = '<div class="yigin"><div class="kutu">' + ayarSatiri("takvim", "Ayın başlangıç günü", String(gun), 'data-is="donem-gun"') + "</div>" +
    '<div class="bilgi-yazi" style="padding:0 4px;margin-top:-6px">' + (gun === 1 ? "Özet ve Takvim takvim ayına göre hesaplanır." : "Özet ve Takvim her ayın " + gunEki(gun, "dan") + " ertesi ayın " + gunEki(gun - 1, "a") + " kadar hesaplanır.") + "</div>";
  if (kartlar.length) html += '<div class="bolum"><div class="bolum-baslik"><span>Kesim günündeki harcamalar</span></div><div class="kutu">' + kartlar.map(h =>
    '<button type="button" class="satir" data-is="kesim-ayar" data-id="' + h.id + '">' + simge("kart", "#7AA7FF", 20) + '<span class="ana"><b>' + esc(h.ad) + "</b><small>" + (h.kesimGunu ? "Kesim " + ekliGun(h.kesimGunu) : "Kesim günü girilmemiş") + "</small></span>" +
    '<span class="soluk" style="font-size:15px">' + (h.kesimSonraki === false ? "Kesilen ekstre" : "Sonraki ekstre") + "</span>" + simge("sag", "#9AA3B2", 18) + "</button>").join("") + "</div></div>";
  return { baslik: "Dönem ayrıntıları", govde: html + "</div>" };
};
TIK["donem-gun"] = () => panelAc(() => ({
  baslik: "Ayın başlangıç günü",
  govde: '<div style="display:grid;grid-template-columns:repeat(7,1fr);gap:6px">' + Array.from({ length: DONEM_GUNU_EN_COK }, (_, i) =>
    '<button type="button" class="cip' + (donemGunu() === i + 1 ? " secili" : "") + '" style="height:40px;padding:0;justify-content:center" data-is="donem-gun-sec" data-g="' + (i + 1) + '">' + (i + 1) + "</button>").join("") + "</div>" +
    '<div class="bilgi-yazi">29, 30 ve 31 her ayda olmadığı için seçilemez.</div>'
}));
TIK["donem-gun-sec"] = el => { D.ayarlar.donemGunu = +el.dataset.g; kaydet("ayarlar"); UI.takvimAy = null; UI.ozet.ay = null; panelKapat(); ciz(); };
TIK["kesim-ayar"] = el => {
  const h = hesapBul(el.dataset.id);
  let secim = h.kesimSonraki !== false;
  const gun = h.kesimGunu ? gunEki(h.kesimGunu, "daki") : "Kesim günündeki";
  panelAc(() => ({
    baslik: h.ad + " · kesim günü",
    govde: '<div role="radiogroup" class="kutu">' + [[true, "Sonraki ekstreye", gun + " harcamalar yeni ekstreye yazılır"], [false, "Kesilen ekstreye", gun + " harcamalar kesilen ekstreye yazılır"]].map(([v, ad, alt]) =>
      '<button type="button" role="radio" aria-checked="' + (secim === v) + '" class="satir" data-is="kesim-sec" data-v="' + v + '">' + radyo(secim === v) + '<span class="ana"><b>' + ad + "</b><small>" + esc(alt) + "</small></span></button>").join("") + "</div>",
    ayak: '<button type="button" class="dugme" data-is="kesim-kaydet">Kaydet</button>'
  }));
  TIK["kesim-sec"] = b => { secim = b.dataset.v === "true"; panelTazele(); };
  TIK["kesim-kaydet"] = () => { h.kesimSonraki = secim; kaydet("hesaplar"); panelKapat(); ciz(); };
};
function radyo(acik) {
  return acik ? '<span style="width:22px;height:22px;box-sizing:border-box;border-radius:11px;border:2px solid var(--vurgu);display:flex;align-items:center;justify-content:center;flex:none"><span style="width:10px;height:10px;border-radius:5px;background:var(--vurgu)"></span></span>'
    : '<span style="width:22px;height:22px;box-sizing:border-box;border-radius:11px;border:2px solid var(--kenar2);flex:none"></span>';
}

// ---------- Eşitlemeler ----------
ALT_SAYFALAR.esitlemeler = function () {
  let html = '<div class="yigin">';
  if (!D.esitlemeler.length) html += '<div class="kutu bos-durum">Bankayla eşitleme yapılmadı. Kart ekranındaki “Bankayla eşitle” ile yapılan düzeltmeler burada listelenir.</div>';
  else html += '<div class="kutu">' + D.esitlemeler.slice().sort((a, b) => b.tarih.localeCompare(a.tarih)).map(e =>
    '<div class="satir"><span class="ana"><b>' + esc(hesapAdi(e.hesapId)) + "</b><small>" + uzunTarih(e.tarih) + '</small></span><span class="tutar">' + tlIsaretli(-e.miktar) + "</span>" +
    '<button type="button" class="kucuk-dugme mavi" data-is="esitleme-cevir" data-id="' + e.id + '">' + (e.miktar < 0 ? "Harcama olarak gir" : "Gelir olarak gir") + "</button></div>").join("") + "</div>";
  return { baslik: "Eşitlemeler", govde: html + "</div>" };
};
// Eşitleme gidere/gelire çevrilir: aynı tarih ve hesapla kayıt olur, eşitleme silinir (bakiye değişmez)
TIK["esitleme-cevir"] = el => {
  const e = D.esitlemeler.find(x => x.id === el.dataset.id);
  const gider = e.miktar < 0;
  const k = gider ? kalemEkle("gider", "diger", "Bankayla eşitleme") : kalemEkle("gelir", null, "Bankayla eşitleme");
  D.kayitlar.push({ id: uid(), tip: gider ? "gider" : "gelir", kalemId: k.id, kalemAd: k.ad, grupId: gider ? "diger" : "gelir", grupAd: gider ? "Diğer" : "Gelir", hesapId: e.hesapId, tutar: Math.abs(e.miktar), tarih: e.tarih, saat: "", not: "" });
  D.esitlemeler = D.esitlemeler.filter(x => x.id !== e.id);
  kaydet("kayitlar", "esitlemeler"); ciz(); bildir(gider ? "Harcama olarak girildi" : "Gelir olarak girildi");
};

// ---------- Kategoriler ----------
ALT_SAYFALAR.kategori = function (s) {
  const say = kalemKullanim();
  const kalemSatiri = k => '<button type="button" class="satir" data-is="kalem-ac" data-id="' + k.id + '"' + (k.gizli ? ' style="opacity:.5"' : "") + '><span class="ana"><b>' + esc(k.ad) + "</b>" +
    "<small>" + (say[k.id] || 0) + " kayıt" + (k.gizli ? " · gizli" : "") + (k.sabit ? " · sabit" : "") + "</small></span>" + simge("sag", "#9AA3B2", 16) + "</button>";
  let html = '<div class="yigin">';
  if (s.k === "gelir") {
    html += '<div class="kutu">' + D.kategoriler.gelir.map(kalemSatiri).join("") + "</div>" +
      '<button type="button" class="ekle-dugme" data-is="kalem-yeni" data-grup="">' + simge("arti", "#7AA7FF", 20, 2) + "Kalem ekle</button>";
  } else {
    html += D.kategoriler.gider.map(g =>
      '<div class="bolum"><div class="bolum-baslik"><button type="button" style="background:none;border:none;padding:0;color:inherit;font:inherit;display:flex;align-items:center;gap:8px" data-is="grup-ac" data-id="' + g.id + '">' +
      '<span class="renk-kare" style="background:' + grupRengi(g.id) + '"></span>' + esc(g.ad) + "</button>" +
      '<button type="button" style="background:none;border:none;color:var(--vurgu);font:inherit;font-weight:600;padding:0" data-is="grup-ac" data-id="' + g.id + '">Düzenle</button></div>' +
      '<div class="kutu">' + (g.kalemler.length ? g.kalemler.map(kalemSatiri).join("") : '<div class="bos-durum" style="padding:14px">Kalem yok</div>') + "</div></div>").join("") +
      '<button type="button" class="ekle-dugme" data-is="grup-yeni">' + simge("arti", "#7AA7FF", 20, 2) + "Grup ekle</button>";
  }
  return { baslik: s.k === "gelir" ? "Gelir kategorisi" : "Gider kategorisi", govde: html + "</div>" };
};
// Ad sorma paneli (yeni kalem, yeni grup, ad değiştirme)
function adSor(baslik, deger, kaydetFn) {
  let ad = deger || "", hata = "";
  panelAc(() => ({
    baslik, govde: '<div class="alan"><label for="ad-sor">Ad</label><div class="girdi"><input id="ad-sor" value="' + esc(ad) + '" autocomplete="off"></div></div>' + (hata ? '<div class="hata-yazi">' + esc(hata) + "</div>" : ""),
    ayak: '<button type="button" class="dugme" data-is="ad-sor-kaydet">Kaydet</button>',
    sonra: k => { const i = k.querySelector("#ad-sor"); i.addEventListener("input", () => { ad = i.value; }); setTimeout(() => i.focus(), 50); }
  }));
  TIK["ad-sor-kaydet"] = () => { const h = kaydetFn(ad.trim()); if (h) { hata = h; panelTazele(); } else { panelKapat(); ciz(); } };
}
TIK["kalem-yeni"] = el => {
  const grupId = el.dataset.grup;
  adSor("Yeni kalem", "", ad => {
    if (!ad) return "Adı yaz.";
    const liste = grupId ? grupBul(grupId).kalemler : D.kategoriler.gelir;
    if (liste.some(k => normal(k.ad) === normal(ad))) return "Bu adla bir kalem zaten var.";
    kalemEkle(grupId ? "gider" : "gelir", grupId, ad);
  });
};
// Renk seçimi: 15 renk; dolu olanların üstünde grubun adı yazar ama seçilebilir.
// Dolu renk seçilirse kaydedince o grup boştaki bir renge geçer (grupRengiAta).
function renkIzgarasi(grup, secili) {
  const sahipler = {};
  D.kategoriler.gider.forEach(g => { if (g !== grup && g.renk) sahipler[g.renk] = g; });
  const dolu = GRUP_RENKLERI.filter(r => sahipler[r]).length;
  let html = '<div class="alan"><div class="etiket">Renk · ' + dolu + " dolu, " + (GRUP_RENKLERI.length - dolu) + ' boş</div><div class="renk-izgara" role="radiogroup" aria-label="Grup rengi">' +
    GRUP_RENKLERI.map(r => {
      const s = sahipler[r];
      return '<button type="button" role="radio" aria-checked="' + (r === secili) + '" aria-label="' + esc(s ? "Dolu: " + s.ad : "Boş renk") + '" class="renk-sec' + (r === secili ? " secili" : "") + '" style="background:' + r + '" data-is="renk-sec" data-renk="' + r + '">' +
        (s ? "<span>" + esc(s.ad.length > 7 ? s.ad.slice(0, 6) + "…" : s.ad) + "</span>" : "") + "</button>";
    }).join("") + "</div></div>";
  const s = sahipler[secili];
  if (s) {
    // Öbür grubun geçeceği renk: bu grubun eski rengi (varsa), yoksa boştaki ilk renk
    const eski = grup && grup.renk && grup.renk !== secili && grup.renk !== RENK_GRI ? grup.renk : null;
    const dolular = new Set(D.kategoriler.gider.filter(g => g !== grup && g !== s).map(g => g.renk).concat(secili));
    const gidecek = eski || GRUP_RENKLERI.find(r => !dolular.has(r)) || RENK_GRI;
    html += '<div class="renk-not"><span>Bu renk ' + esc(s.ad) + " grubunda. Kaydedince " + esc(s.ad) + ' bu renge geçer:</span><i style="background:' + gidecek + '"></i></div>';
  }
  return html;
}
// Yeni grup (grup yok) ya da grubun rengi
function grupFormu(grup) {
  let ad = "", renk = grup ? grup.renk : bosRenk(), hata = "";
  panelAc(() => ({
    baslik: grup ? grup.ad + " · renk" : "Yeni grup",
    govde: (grup ? "" : '<div class="alan"><label for="grup-ad-gir">Ad</label><div class="girdi"><input id="grup-ad-gir" value="' + esc(ad) + '" autocomplete="off"></div></div>') +
      renkIzgarasi(grup, renk) + (hata ? '<div class="hata-yazi">' + esc(hata) + "</div>" : ""),
    ayak: '<button type="button" class="dugme" data-is="grup-formu-kaydet">Kaydet</button>',
    sonra: k => { const i = k.querySelector("#grup-ad-gir"); if (i) { i.addEventListener("input", () => { ad = i.value; }); if (!ad) setTimeout(() => i.focus(), 50); } }
  }));
  TIK["renk-sec"] = el => { renk = el.dataset.renk; panelTazele(); };
  TIK["grup-formu-kaydet"] = () => {
    let g = grup;
    if (!g) {
      const a = ad.trim();
      if (!a) { hata = "Adı yaz."; return panelTazele(); }
      if (D.kategoriler.gider.some(x => normal(x.ad) === normal(a))) { hata = "Bu adla bir grup zaten var."; return panelTazele(); }
      g = { id: "g" + uid(), ad: a, kalemler: [] };
      D.kategoriler.gider.splice(D.kategoriler.gider.length - 1, 0, g);
    }
    const oburu = grupRengiAta(g, renk);
    kaydet("kategoriler");
    panelKapat(); ciz();
    if (oburu) bildir(oburu.ad + " yeni renge geçti");
  };
}
TIK["grup-yeni"] = () => grupFormu(null);
TIK["grup-ac"] = el => {
  const g = grupBul(el.dataset.id);
  if (!g) return;
  let silOnay = false;
  const kayitSay = () => D.kayitlar.filter(k => k.grupId === g.id).length;
  panelAc(() => ({
    baslik: g.ad, altBaslik: g.kalemler.length + " kalem · " + kayitSay() + " kayıt",
    govde: '<div class="kutu">' + ayarSatiri("arti", "Yeni kalem ekle", "", 'data-is="grup-kalem-yeni"') + ayarSatiri("duzenle", "Adını değiştir", "", 'data-is="grup-ad"') +
      '<button type="button" class="satir" data-is="grup-renk">' + '<span class="renk-kare" style="width:20px;height:20px;border-radius:6px;background:' + grupRengi(g.id) + '"></span><span class="ana"><b>Rengi</b></span>' + simge("sag", "#9AA3B2", 18) + "</button>" +
      (g.id === "diger" ? "" : ayarSatiri("sil", silOnay ? "Silmek için tekrar dokun" : "Grubu sil", "", 'data-is="grup-sil"', "#FF8A7A")) + "</div>" +
      (g.id === "diger" ? '<div class="bilgi-yazi">Diğer grubu silinemez.</div>' : g.kalemler.length ? '<div class="bilgi-yazi">Grubu silerken kalemleri ve kayıtları seçtiğin başka bir gruba taşınır, hiçbir kayıt kaybolmaz.</div>' : "")
  }));
  TIK["grup-kalem-yeni"] = () => { panelKapat(); TIK["kalem-yeni"]({ dataset: { grup: g.id } }); };
  TIK["grup-renk"] = () => { panelKapat(); grupFormu(g); };
  TIK["grup-ad"] = () => { panelKapat(); adSor("Grubun adı", g.ad, ad => { if (!ad) return "Adı yaz."; g.ad = ad; D.kayitlar.forEach(k => { if (k.grupId === g.id) k.grupAd = ad; }); D.tekrarlar.forEach(k => { if (k.grupId === g.id) k.grupAd = ad; }); kaydet("kategoriler", "kayitlar", "tekrarlar"); }); };
  TIK["grup-sil"] = () => {
    if (g.id === "diger") return;
    // Boş grup: iki dokunuşla silinir
    if (!g.kalemler.length && !kayitSay() && !D.tekrarlar.some(t => t.grupId === g.id)) {
      if (!silOnay) { silOnay = true; return panelTazele(); }
      grupuKaldir(g); panelKapat(); ciz(); return bildir(g.ad + " silindi");
    }
    // Dolu grup: kalemler ve kayıtlar başka gruba taşınır
    panelKapat();
    grupTasiSor(g);
  };
};
function grupuKaldir(g) {
  D.kategoriler.gider = D.kategoriler.gider.filter(x => x.id !== g.id);
  if (D.ayarlar.butceler) delete D.ayarlar.butceler[g.id];
  kaydet("kategoriler", "ayarlar");
}
// Silinen grubun kalemleri hedef gruba geçer; hedefte aynı adlı kalem varsa onunla birleşir
function grupTasiSor(g) {
  const hedefler = D.kategoriler.gider.filter(x => x.id !== g.id);
  panelAc(() => ({
    baslik: g.ad + " silinsin", altBaslik: "Kalemler hangi gruba taşınsın?",
    govde: '<div class="kutu">' + hedefler.map(h => '<button type="button" class="satir" data-is="grup-tasi" data-id="' + h.id + '"><span class="renk-kare" style="width:20px;height:20px;border-radius:6px;background:' + grupRengi(h.id) + '"></span><span class="ana"><b>' + esc(h.ad) + "</b><small>" + h.kalemler.length + " kalem</small></span>" + simge("sag", "#9AA3B2", 18) + "</button>").join("") + "</div>" +
      '<div class="bilgi-yazi">' + g.kalemler.length + " kalem ve bütün kayıtları seçtiğin gruba geçer, sonra " + esc(g.ad) + " silinir. Aynı adlı kalem varsa birleşir.</div>"
  }));
  TIK["grup-tasi"] = el => {
    const h = grupBul(el.dataset.id);
    if (!h) return;
    const esle = {};
    g.kalemler.forEach(k => {
      const ayni = h.kalemler.find(x => normal(x.ad) === normal(k.ad));
      if (ayni) esle[k.id] = ayni; else { h.kalemler.push(k); esle[k.id] = k; }
    });
    const tasi = x => {
      if (x.grupId !== g.id && !esle[x.kalemId]) return;
      const k = esle[x.kalemId];
      Object.assign(x, { grupId: h.id, grupAd: h.ad }, k ? { kalemId: k.id, kalemAd: k.ad } : {});
    };
    D.kayitlar.forEach(tasi); D.tekrarlar.forEach(tasi);
    if (D.ayarlar.isyerleri) Object.keys(D.ayarlar.isyerleri).forEach(a => { const k = esle[D.ayarlar.isyerleri[a]]; if (k) D.ayarlar.isyerleri[a] = k.id; });
    grupuKaldir(g);
    kaydet("kayitlar", "tekrarlar", "kategoriler", "ayarlar");
    panelKapat(); ciz(); bildir(g.ad + " silindi, kalemleri " + h.ad + " grubuna geçti");
  };
}
TIK["kalem-ac"] = el => {
  const b = kalemBul(el.dataset.id);
  if (!b) return;
  const k = b.kalem, say = kalemKullanim()[k.id] || 0;
  let silOnay = false;
  panelAc(() => ({
    baslik: k.ad, altBaslik: (b.grup ? b.grup.ad + " · " : "") + say + " kayıt",
    govde: k.sabit ? '<div class="bilgi-yazi">Bu kalem uygulamanın kendi kalemidir; adı değiştirilemez ve silinemez.</div>' :
      '<div class="kutu">' + ayarSatiri("duzenle", "Adını değiştir", "", 'data-is="kalem-ad"') +
      ayarSatiri("havale", "Başka kalemle birleştir", "", 'data-is="kalem-birlestir"') +
      ayarSatiri("gorunum", k.gizli ? "Göster" : "Gizle", "", 'data-is="kalem-gizle"') +
      ayarSatiri("sil", silOnay ? "Silmek için tekrar dokun" : "Sil", "", 'data-is="kalem-sil"', "#FF8A7A") + "</div>" +
      '<div class="bilgi-yazi">Silinen kalemin eski kayıtları kaybolmaz.</div>'
  }));
  TIK["kalem-ad"] = () => { panelKapat(); adSor("Kalemin adı", k.ad, ad => { if (!ad) return "Adı yaz."; k.ad = ad; kaydet("kategoriler"); }); };
  TIK["kalem-gizle"] = () => { k.gizli = !k.gizli; kaydet("kategoriler"); panelKapat(); ciz(); };
  TIK["kalem-sil"] = () => {
    if (!silOnay) { silOnay = true; return panelTazele(); }
    if (b.grup) b.grup.kalemler = b.grup.kalemler.filter(x => x.id !== k.id); else D.kategoriler.gelir = D.kategoriler.gelir.filter(x => x.id !== k.id);
    kaydet("kategoriler"); panelKapat(); ciz();
  };
  TIK["kalem-birlestir"] = () => { panelKapat(); kalemBirlestir(b); };
};
// Birleştir: kaynak kalemin kayıtları ve tekrarları hedef kaleme taşınır, kaynak silinir
function kalemBirlestir(kaynak) {
  const gelir = !kaynak.grup;
  const say = kalemKullanim();
  let hedef = null;
  const adaylar = gelir ? D.kategoriler.gelir.filter(k => k.id !== kaynak.kalem.id).map(k => ({ grup: null, kalem: k }))
    : D.kategoriler.gider.flatMap(g => g.kalemler.filter(k => k.id !== kaynak.kalem.id && !k.sabit).map(k => ({ grup: g, kalem: k })))
      .sort((a, b) => (a.grup.id === kaynak.grup.id ? 0 : 1) - (b.grup.id === kaynak.grup.id ? 0 : 1));
  panelAc(() => ({
    baslik: kaynak.kalem.ad + " · birleştir", altBaslik: "Hangi kalemin içine katılsın?",
    govde: '<div class="kutu" role="radiogroup">' + adaylar.map(a => '<button type="button" role="radio" class="satir" aria-checked="' + (hedef === a) + '" data-is="birlestir-sec" data-id="' + a.kalem.id + '">' + radyo(hedef === a) +
      '<span class="ana"><b>' + esc(a.kalem.ad) + "</b><small>" + (a.grup ? esc(a.grup.ad) + " · " : "") + (say[a.kalem.id] || 0) + " kayıt</small></span></button>").join("") + "</div>" +
      (hedef ? '<div class="bilgi-yazi" style="text-align:center">' + (say[kaynak.kalem.id] || 0) + " kayıt " + esc(yonelme(hedef.kalem.ad)) + " taşınır, " + esc(kaynak.kalem.ad) + " kalemi silinir.</div>" : ""),
    ayak: '<button type="button" class="dugme" data-is="birlestir-kaydet"' + (hedef ? "" : " disabled") + ">Birleştir</button>"
  }));
  TIK["birlestir-sec"] = el => { hedef = adaylar.find(a => a.kalem.id === el.dataset.id); panelTazele(); };
  TIK["birlestir-kaydet"] = () => {
    if (!hedef) return;
    const tasi = x => { if (x.kalemId === kaynak.kalem.id) Object.assign(x, { kalemId: hedef.kalem.id, kalemAd: hedef.kalem.ad }, hedef.grup ? { grupId: hedef.grup.id, grupAd: hedef.grup.ad } : {}); };
    D.kayitlar.forEach(tasi); D.tekrarlar.forEach(tasi);
    if (kaynak.grup) kaynak.grup.kalemler = kaynak.grup.kalemler.filter(x => x.id !== kaynak.kalem.id); else D.kategoriler.gelir = D.kategoriler.gelir.filter(x => x.id !== kaynak.kalem.id);
    kaydet("kayitlar", "tekrarlar", "kategoriler"); panelKapat(); ciz(); bildir("Birleştirildi");
  };
}

// ---------- Grup bütçeleri ----------
ALT_SAYFALAR.butceler = function () {
  const b = D.ayarlar.butceler || {};
  const l = D.kategoriler.gider.filter(g => b[g.id] > 0);
  const top = l.reduce((t, g) => t + b[g.id], 0);
  let html = '<div class="yigin"><button type="button" class="ekle-dugme" data-is="butce-ekle-sayfa">' + simge("arti", "#7AA7FF", 20, 2) + "Bütçe ekle</button>";
  if (l.length) html += '<div class="bolum"><div class="bolum-baslik"><span>Aylık bütçeler</span></div><div class="kutu">' + l.map(g =>
    '<button type="button" class="satir" data-is="butce-miktar" data-id="' + g.id + '"><span class="renk-kare" style="background:' + grupRengi(g.id) + '"></span><span class="ana"><b>' + esc(g.ad) + '</b></span><span class="tutar">' + tl(b[g.id]) + "</span>" + simge("sag", "#9AA3B2", 16) + "</button>").join("") + "</div></div>" +
    '<div style="display:flex;padding:0 4px;font-size:15px"><div class="soluk" style="flex:1">Toplam</div><b class="say">' + tl(top) + "</b></div>";
  else html += '<div class="bilgi-yazi" style="text-align:center">Bütçe eklenen gruplar Özet’te “harcanan / bütçe” çubuğuyla görünür.</div>';
  return { baslik: "Grup bütçeleri", govde: html + "</div>" };
};
TIK["butce-ekle-sayfa"] = () => altSayfaAc({ tip: "butceEkle" });
ALT_SAYFALAR.butceEkle = function () {
  const b = D.ayarlar.butceler || {};
  const l = D.kategoriler.gider.filter(g => !(b[g.id] > 0));
  return {
    baslik: "Bütçe ekle", govde: '<div class="yigin">' + (l.length ? '<div class="bolum"><div class="bolum-baslik"><span>Gider grupları</span></div><div class="kutu">' + l.map(g =>
      '<div class="satir"><span class="renk-kare" style="background:' + grupRengi(g.id) + '"></span><span class="ana"><b>' + esc(g.ad) + '</b></span><button type="button" class="kucuk-dugme mavi" data-is="butce-miktar" data-id="' + g.id + '">Bütçe ekle</button></div>').join("") + "</div></div>"
      : '<div class="kutu bos-durum">Bütün grupların bütçesi var.</div>') + "</div>"
  };
};
TIK["butce-miktar"] = el => {
  const g = grupBul(el.dataset.id);
  const eski = (D.ayarlar.butceler || {})[g.id] || 0;
  let deger = eski ? kutuyaYaz(eski) : "";
  panelAc(() => ({
    baslik: g.ad, govde: '<div class="alan"><label for="butce-m">Aylık bütçe miktarı</label><div class="girdi buyuk"><input id="butce-m" inputmode="decimal" placeholder="0" value="' + esc(deger) + '" autocomplete="off"><span class="birim">₺</span></div></div>',
    ayak: (eski ? '<button type="button" class="dugme tehlike" style="flex:0 0 auto;width:auto;padding:0 18px" data-is="butce-kaldir">Kaldır</button>' : "") + '<button type="button" class="dugme" data-is="butce-kaydet">Kaydet</button>',
    sonra: k => { const i = k.querySelector("#butce-m"); i.addEventListener("input", () => { deger = i.value; }); setTimeout(() => i.focus(), 50); }
  }));
  const bitti = () => { kaydet("ayarlar"); panelKapat(); if (UI.yigin[UI.yigin.length - 1].tip === "butceEkle") UI.yigin.pop(); ciz(); };
  TIK["butce-kaydet"] = () => { const t = tutarOku(deger); if (!(t > 0)) return bildir("Tutarı yaz."); D.ayarlar.butceler[g.id] = t; bitti(); };
  TIK["butce-kaldir"] = () => { delete D.ayarlar.butceler[g.id]; bitti(); };
};

// ---------- Kayıt ara ----------
const ARA_ILK = { metin: "", tarih: "3ay", tur: "hepsi", hesap: "", grup: "", kalem: "" }; // grup: ekranda "Başlık" (gider grubu)
const ARA = Object.assign({}, ARA_ILK);
const ARA_TARIH = [["buay", "Bu dönem"], ["3ay", "Son 3 ay"], ["buyil", "Bu yıl"], ["hepsi", "Tümü"]];
const ARA_TUR = [["hepsi", "Hepsi"], ["gider", "Gider"], ["gelir", "Gelir"]];
// Seçimler birbirine uyar: kalem başlığını ve türünü getirir, başlık türü Gider yapar, uymayan seçim kalkar
function araSec(alan, deger) {
  ARA[alan] = deger;
  const b = ARA.kalem && kalemBul(ARA.kalem);
  if (alan === "kalem" && b) { ARA.grup = b.grup ? b.grup.id : ""; ARA.tur = b.grup ? "gider" : "gelir"; }
  if (alan === "grup" && deger) { ARA.tur = "gider"; if (b && (!b.grup || b.grup.id !== deger)) ARA.kalem = ""; }
  if (alan === "tur" && deger === "gelir") ARA.grup = "";
  if (alan === "tur" && b && deger !== "hepsi" && deger !== (b.grup ? "gider" : "gelir")) ARA.kalem = "";
}
// Silinmiş ya da birleştirilmiş hesap, başlık ve kalem seçili kalmasın
function araDogrula() {
  if (ARA.hesap && !hesapBul(ARA.hesap)) ARA.hesap = "";
  if (ARA.grup && !grupBul(ARA.grup)) ARA.grup = "";
  const b = ARA.kalem && kalemBul(ARA.kalem);
  if (ARA.kalem && (!b || (ARA.grup && (!b.grup || b.grup.id !== ARA.grup)))) ARA.kalem = "";
}
// Gizli ve sabit kalemler sadece kaydı varsa listelenir
function araKalemleri(l) {
  const say = kalemKullanim();
  return l.filter(k => (!k.gizli && !k.sabit) || say[k.id]).sort((a, b) => (say[b.id] || 0) - (say[a.id] || 0));
}
function araPaneli(alan) {
  panelAc(() => {
    const kutu = (l, baslik) => '<div class="bolum">' + (baslik ? '<div class="bolum-baslik"><span>' + esc(baslik) + "</span></div>" : "") + '<div class="kutu" role="radiogroup">' +
      l.map(([v, ad, renk]) => secimSatiri(ad, "", ARA[alan] === v, 'data-is="ara-secildi" data-alan="' + alan + '" data-id="' + esc(v) + '"', renk ? renkNokta(renk) : "")).join("") + "</div></div>";
    if (alan === "tarih") return { baslik: "Tarih", govde: kutu(ARA_TARIH) };
    if (alan === "hesap") return { baslik: "Hesap", govde: kutu([["", "Tümü"]].concat(tumHesaplar().map(h => [h.id, h.ad]))) };
    if (alan === "grup") return { baslik: "Başlık", govde: kutu([["", "Tümü"]].concat(giderGruplari().map(g => [g.id, g.ad, grupRengi(g.id)]))) };
    const tumu = [["", "Tümü"]], kalemler = l => araKalemleri(l).map(k => [k.id, k.ad]), g = ARA.grup && grupBul(ARA.grup);
    if (g) return { baslik: "Kalem", altBaslik: g.ad, govde: kutu(tumu.concat(kalemler(g.kalemler))) };
    const bolumler = (ARA.tur === "gelir" ? [] : giderGruplari().map(x => [x.ad, kalemler(x.kalemler)])).concat(ARA.tur === "gider" ? [] : [["Gelir", kalemler(D.kategoriler.gelir)]]);
    return { baslik: "Kalem", govde: kutu(tumu) + bolumler.filter(x => x[1].length).map(x => kutu(x[1], x[0])).join("") };
  });
}
TIK["ara-sec"] = el => araPaneli(el.dataset.alan);
TIK["ara-secildi"] = el => { araSec(el.dataset.alan, el.dataset.id); panelKapat(); ciz(); };
TIK["ara-tur"] = el => { araSec("tur", el.dataset.id); ciz(); };
TIK["ara-temizle"] = () => { Object.assign(ARA, ARA_ILK); ciz(); };
// Sadeleştirilmiş metinler hatırlanır: her harfte bütün kayıtlar yeniden çevrilmesin (1.9.7). Aynı metin hep aynı sonucu verir, eskimez.
const _araMetinleri = new Map();
function araNormal(s) {
  let n = _araMetinleri.get(s);
  if (n === undefined) { if (_araMetinleri.size > 20000) _araMetinleri.clear(); _araMetinleri.set(s, n = normal(s)); }
  return n;
}
ALT_SAYFALAR.ara = function () {
  araDogrula();
  const bg = bugun();
  const sinir = { "buay": donemBaslangici(buDonemAyi()), "3ay": gunEkle(bg, -92), "buyil": bg.slice(0, 4) + "-01-01", "hepsi": "0000" }[ARA.tarih];
  const n = normal(ARA.metin);
  const l = D.kayitlar.filter(k => k.tarih >= sinir && (ARA.tur === "hepsi" || k.tip === ARA.tur) && (!ARA.hesap || k.hesapId === ARA.hesap) &&
    (ARA.kalem ? k.kalemId === ARA.kalem : !ARA.grup || (k.tip === "gider" && k.grupId === ARA.grup)) &&
    (!n || araNormal(kalemAdi(k) + " " + grupAdi(k) + " " + (k.not || "") + " " + hesapAdi(k.hesapId)).includes(n) || araNormal(String(k.tutar)).includes(n)))
    .sort((a, b) => (b.tarih + (b.saat || "")).localeCompare(a.tarih + (a.saat || "")));
  const gider = l.filter(k => k.tip === "gider").reduce((t, k) => t + k.tutar, 0), gelir = l.filter(k => k.tip === "gelir").reduce((t, k) => t + k.tutar, 0);
  const aylar = new Set(l.map(k => k.tarih.slice(0, 7))).size || 1;
  const adi = (liste, v) => (liste.find(x => x[0] === v) || ["", "Tümü"])[1];
  const alan = (id, ad, deger, kapali) => '<button type="button" class="ara-alan' + (ARA[id] !== ARA_ILK[id] ? " secili" : "") + '" data-is="ara-sec" data-alan="' + id + '" aria-label="' + esc(ad + ": " + deger) + '"' + (kapali ? " disabled" : "") + ">" +
    "<span><small>" + ad + "</small><b>" + esc(deger) + "</b></span>" + simge("asagi", "#9AA3B2", 14) + "</button>";
  let html = '<div class="yigin"><div class="girdi" style="border-width:1.5px">' + simge("ara", "#9AA3B2", 20) + '<input id="ara-metin" type="search" aria-label="Kayıt ara" placeholder="Kalem, not, hesap ya da tutar" value="' + esc(ARA.metin) + '" autocomplete="off"></div>' +
    '<div class="ara-secimler"><div class="segment" role="group" aria-label="Tür">' + ARA_TUR.map(([v, ad]) => '<button type="button" class="' + (ARA.tur === v ? "secili" : "") + '" aria-pressed="' + (ARA.tur === v) + '" data-is="ara-tur" data-id="' + v + '">' + ad + "</button>").join("") + "</div>" +
    alan("tarih", "Tarih", adi(ARA_TARIH, ARA.tarih)) + alan("hesap", "Hesap", ARA.hesap ? hesapAdi(ARA.hesap) : "Tümü") +
    alan("grup", "Başlık", ARA.tur === "gelir" ? "Yok" : ARA.grup ? grupBul(ARA.grup).ad : "Tümü", ARA.tur === "gelir") + alan("kalem", "Kalem", ARA.kalem ? kalemBul(ARA.kalem).kalem.ad : "Tümü") + "</div>" +
    '<div class="kutu ozet-serit"><div><small>Kayıt</small><b>' + l.length + "</b></div>" +
    (ARA.tur !== "gelir" ? '<div><small>Gider</small><b class="gider-renk">' + tl(gider) + "</b></div>" : "") +
    (ARA.tur !== "gider" ? '<div><small>Gelir</small><b class="gelir-renk">' + tl(gelir) + "</b></div>" : "") +
    (ARA.tur !== "hepsi" ? '<div><small>Aylık ort.</small><b>' + tl((gider + gelir) / aylar) + "</b></div>" : "") + "</div>";
  const gruplar = {};
  l.slice(0, 300).forEach(k => { (gruplar[k.tarih.slice(0, 7)] = gruplar[k.tarih.slice(0, 7)] || []).push(k); });
  Object.keys(gruplar).sort().reverse().forEach(ay => {
    const kl = gruplar[ay];
    html += '<div class="bolum"><div class="bolum-baslik"><span>' + ayAdi(ay) + '</span></div><div class="kutu">' + kl.map(k => {
      if (k.tip === "iade") return iadeSatiri(k, true);
      const ad = k.baskasina && k.not && k.kalemId === KALEM_BASKASINA ? k.not : kalemAdi(k);
      return satirHtml(ad, kisaTarih(k.tarih) + " · " + hesapAdi(k.hesapId) + (k.not && !k.baskasina ? " · " + k.not : ""), k.tip === "gelir" ? k.tutar : -k.tutar, 'data-is="kayit-duzenle" data-id="' + k.id + '"', k.tarih > bg);
    }).join("") + "</div></div>";
  });
  if (!l.length) html += '<div class="kutu bos-durum">Kayıt bulunamadı.</div>';
  const temiz = Object.keys(ARA_ILK).every(a => ARA[a] === ARA_ILK[a]);
  return { baslik: "Kayıt ara", govde: html + "</div>", sag: temiz ? "" : '<button type="button" class="ara-temizle" data-is="ara-temizle">Temizle</button>' };
};
function araKur() {
  document.addEventListener("input", e => {
    if (e.target.id === "ara-metin") {
      ARA.metin = e.target.value;
      const pos = e.target.selectionStart;
      ciz();
      const i = $("ara-metin"); if (i) { i.focus(); try { i.setSelectionRange(pos, pos); } catch (x) {} }
    }
  });
}

// ---------- Hesap ve borç ayarları ----------
ALT_SAYFALAR.hesapBorc = function () {
  const a = D.ayarlar;
  const html = '<div class="yigin"><div class="bolum"><div class="bolum-baslik"><span>Birikimde yuvarlama</span></div><div class="segment">' +
    [["asagi", "Aşağı"], ["yukari", "Yukarı"]].map(([v, ad]) => '<button type="button" data-is="ayar-yuvarla" data-v="' + v + '" class="' + (a.yuvarla === v ? "secili" : "") + '">' + ad + "</button>").join("") + "</div></div>" +
    '<div class="bolum"><div class="bolum-baslik"><span>Kredi taksiti günü gelince</span></div><div class="kutu" role="radiogroup">' +
    [["hatirlat", "Hatırlat", "Takvimde ve gün panelinde “Öde” çıkar"], ["oto", "Otomatik öde", "Taksit ödeme hesabından kendiliğinden ödenir"]].map(([v, ad, alt]) =>
      '<button type="button" role="radio" aria-checked="' + (a.krediOdeme === v) + '" class="satir" data-is="ayar-kredi" data-v="' + v + '">' + radyo(a.krediOdeme === v) + '<span class="ana"><b>' + ad + "</b><small>" + alt + "</small></span></button>").join("") + "</div></div></div>";
  return { baslik: "Hesap ve borç ayarları", govde: html };
};
TIK["ayar-yuvarla"] = el => { D.ayarlar.yuvarla = el.dataset.v; kaydet("ayarlar"); ciz(); };
TIK["ayar-kredi"] = el => {
  const v = el.dataset.v;
  if (v === "oto" && D.ayarlar.krediOdeme !== "oto") {
    // Otomatiğe geçince bugün ve sonrası ödenir; geçmişte ödenmemişler hatırlatma olarak kalır
    const dun = gunEkle(bugun(), -1);
    D.borclar.forEach(b => { if (b.tur === "kredi") b.otoSon = dun; });
    kaydet("borclar");
  }
  D.ayarlar.krediOdeme = v; kaydet("ayarlar");
  otoTaksitleriOde(); ciz();
};

// ---------- Görünüm ----------
const RENKLER = [["basit", "Basit", "#7AA7FF"], ["mavi", "Mavi", "#5B8DEF"], ["pembe", "Pembe", "#F472B6"], ["turkuaz", "Turkuaz", "#2DD4BF"], ["lavanta", "Lavanta", "#A78BFA"], ["grafit", "Grafit", "#CBD5E1"]];
ALT_SAYFALAR.gorunum = function () {
  const a = D.ayarlar;
  const seg = (alan, l) => '<div class="segment">' + l.map(([v, ad]) => '<button type="button" data-is="ayar-gorunum" data-alan="' + alan + '" data-v="' + v + '" class="' + (a[alan] === v ? "secili" : "") + '">' + ad + "</button>").join("") + "</div>";
  const html = '<div class="yigin"><div class="bolum"><div class="bolum-baslik"><span>Mod</span></div>' + seg("mod", [["sistem", "Telefonla aynı"], ["acik", "Açık"], ["koyu", "Koyu"]]) + "</div>" +
    '<div class="bolum"><div class="bolum-baslik"><span>Renk teması</span></div><div class="kutu">' + RENKLER.map(([v, ad, r]) =>
      '<button type="button" class="satir" data-is="ayar-gorunum" data-alan="renk" data-v="' + v + '" aria-pressed="' + (a.renk === v) + '"><span class="renk-kare" style="background:' + r + ';width:20px;height:20px;border-radius:10px"></span><span class="ana"><b>' + ad + "</b></span>" + (a.renk === v ? simge("ok", "#7AA7FF", 20, 2.2) : "") + "</button>").join("") + "</div></div>" +
    '<div class="bolum"><div class="bolum-baslik"><span>Özet grafiği</span></div>' + seg("grafik", [["pasta", "Pasta"], ["serit", "Tek şerit"]]) + "</div></div>";
  return { baslik: "Görünüm", govde: html };
};
TIK["ayar-gorunum"] = el => { D.ayarlar[el.dataset.alan] = el.dataset.v; kaydet("ayarlar"); temaUygula(); ciz(); };
function temaUygula() {
  const a = D.ayarlar;
  const koyu = a.mod === "koyu" || (a.mod === "sistem" && window.matchMedia("(prefers-color-scheme: dark)").matches);
  document.documentElement.dataset.mod = koyu ? "koyu" : "acik";
  document.documentElement.dataset.renk = RENKLER.some(r => r[0] === a.renk) ? a.renk : "basit";
  const m = document.querySelector('meta[name="theme-color"]');
  if (m) m.content = getComputedStyle(document.documentElement).getPropertyValue("--bg").trim() || (koyu ? "#0D0F13" : "#F4F5F7");
}

// ---------- Hesap silme ----------
// Banka/nakit: hareketleri kart dışı başka bir hesaba taşınarak silinir.
// Kredi kartı (1.8): borcu sıfırlanmadan silinmez; istenirse gizlenir ya da kayıtları başka bir karta taşınır, banka hesabına taşınmaz.
// Silinen kartın kayıtları yerinde kalır (h.silindi), böylece Özet, Takvim ve net varlık geçmişi değişmez.
TIK["hf-sil"] = () => {
  const h = hesapBul(HF.id);
  if (gorunurHesaplar(h.id).length === 1) { HF.hata = "Son hesap silinemez."; return panelTazele(); }
  const varHareket = hareketler(h.id).length || D.tekrarlar.some(r => r.hesapId === h.id) || D.borclar.some(b => b.odemeHesapId === h.id) || D.birikimler.some(s => s.bagliHesapId === h.id);
  if (!varHareket && !(h.baslangic)) {
    if (!HF.silOnay) { HF.silOnay = true; return panelTazele(); }
    D.hesaplar.hesaplar = D.hesaplar.hesaplar.filter(x => x.id !== h.id);
    kaydet("hesaplar"); HF = null; tumPanelleriKapat(); UI.yigin = []; ciz(true); return;
  }
  if (kartMi(h)) return kartSilSor(h);
  if (!tumHesaplar().some(x => x.id !== h.id && !kartMi(x))) { HF.hata = "Kayıtlarını taşıyacak başka banka ya da nakit hesabı yok."; return panelTazele(); }
  hesapTasi(h);
};
function kartSilSor(h) {
  const borc = kartToplamBorcu(h), baskaKart = gorunurHesaplar().some(x => x.id !== h.id && kartMi(x));
  const tekrar = D.tekrarlar.filter(r => r.hesapId === h.id && !r.durdu);
  const kaldir = alan => () => {
    h[alan] = true;
    if (alan === "silindi") delete h.gizli;
    tekrar.forEach(r => { r.durdu = true; });
    kaydet("hesaplar", "tekrarlar");
    HF = null; tumPanelleriKapat(); UI.yigin = []; ciz(true); bildir(alan === "gizli" ? "Kart gizlendi" : "Kart silindi");
  };
  const tekrarYazi = tekrar.length ? " Bu kartla yazılan " + tekrar.length + " tekrarlayan işlem durdurulur." : "";
  const tasi = baskaKart ? [{ yazi: "Kayıtları başka karta taşı", tur: "ikincil", is: () => hesapTasi(h) }] : [];
  const vazgec = { yazi: "Vazgeç", tur: "ikincil" };
  if (Math.abs(borc) <= 0.004) return sor("Kart silinsin mi?", "Kartın borcu yok. Kart listelerden kalkar, eski harcamaları Takvim ve Özet’te kalır." + tekrarYazi,
    [{ yazi: "Kartı sil", tur: "tehlike", is: kaldir("silindi") }].concat(tasi, vazgec));
  sor("Önce kartı sıfırla", (borc > 0 ? "Bu kartta " + tlAcik(borc) + " borç var (gelecek taksitler dahil)." : "Bu kartta " + tlAcik(-borc) + " fazla ödeme var.") + " Sıfırlanmadan kart silinemez." +
    (h.gizli ? "" : " İstersen kartı gizleyebilirsin: kayıtları ve borcu kalır, kart listelerde görünmez." + tekrarYazi),
    (borc > 0 ? [{ yazi: "Borcu öde", is: () => { HF = null; tumPanelleriKapat(); kayitAc({ tip: "havale", hedef: h.id, tutar: borc }); } }] : [])
      .concat(h.gizli ? [] : { yazi: "Kartı gizle", tur: "ikincil", is: kaldir("gizli") }, tasi, vazgec));
}
function hesapTasi(h) {
  let hedef = null;
  panelAc(() => ({
    baslik: kartMi(h) ? "Hangi karta taşınsın?" : "Hangi hesaba taşınsın?", altBaslik: h.ad + " silinecek; " + (kartMi(h) ? "kayıtları ve borcu seçilen karta geçer" : "kayıtları ve başlangıç bakiyesi seçilen hesaba geçer"),
    govde: '<div class="kutu" role="radiogroup">' + gorunurHesaplar().filter(x => x.id !== h.id && kartMi(x) === kartMi(h)).map(x => '<button type="button" role="radio" aria-checked="' + (hedef === x.id) + '" class="satir" data-is="tasi-sec" data-id="' + x.id + '">' + radyo(hedef === x.id) + hesapSimgesi(x) + '<span class="ana"><b>' + esc(x.ad) + "</b></span></button>").join("") + "</div>",
    ayak: '<button type="button" class="dugme tehlike onay" data-is="tasi-kaydet"' + (hedef ? "" : " disabled") + ">Taşı ve sil</button>"
  }));
  TIK["tasi-sec"] = el => { hedef = el.dataset.id; panelTazele(); };
  TIK["tasi-kaydet"] = () => {
    const t = hesapBul(hedef);
    if (!t) return;
    const degis = (o, a) => { if (o[a] === h.id) o[a] = t.id; };
    D.kayitlar.forEach(k => degis(k, "hesapId"));
    D.havaleler.forEach(x => { degis(x, "kaynak"); degis(x, "hedef"); });
    // İki ucu aynı hesaba düşen havaleler silinir
    D.havaleler = D.havaleler.filter(x => x.kaynak !== x.hedef);
    D.esitlemeler.forEach(e => degis(e, "hesapId"));
    D.tekrarlar.forEach(r => degis(r, "hesapId"));
    D.borclar.forEach(b => { degis(b, "girisHesapId"); degis(b, "odemeHesapId"); b.odemeler.forEach(o => degis(o, "hesapId")); });
    D.birikimler.forEach(s => { degis(s, "bagliHesapId"); s.hareketler.forEach(x => degis(x, "hesapId")); });
    t.baslangic = y2((t.baslangic || 0) + (h.baslangic || 0));
    D.hesaplar.hesaplar = D.hesaplar.hesaplar.filter(x => x.id !== h.id);
    if (oku("sifir_sonHesap", null) === h.id) yaz("sifir_sonHesap", t.id);
    kaydet("kayitlar", "havaleler", "esitlemeler", "tekrarlar", "borclar", "birikimler", "hesaplar");
    HF = null; tumPanelleriKapat(); UI.yigin = []; ciz(true); bildir("Hesap silindi, kayıtları " + yonelme(t.ad) + " taşındı");
  };
};

// ---------- Başlıklar (Hesaplar) ----------
TIK["baslik-yeni"] = () => {
  let ad = "", kart = false, hata = "";
  panelAc(() => ({
    baslik: "Yeni başlık",
    govde: '<div class="alan"><label for="bs-ad">Ad</label><div class="girdi"><input id="bs-ad" value="' + esc(ad) + '" autocomplete="off" placeholder="Örn. Yatırım hesapları"></div></div>' +
      '<label class="onay-kutusu"><input type="checkbox" data-is="bs-kart"' + (kart ? " checked" : "") + '><span class="kare" aria-hidden="true"></span><span>Kredi kartı gibi borç tutan hesaplar</span></label>' + (hata ? '<div class="hata-yazi">' + esc(hata) + "</div>" : ""),
    ayak: '<button type="button" class="dugme" data-is="bs-kaydet">Kaydet</button>',
    sonra: k => k.querySelector("#bs-ad").addEventListener("input", e => { ad = e.target.value; })
  }));
  TIK["bs-kart"] = el => { kart = el.checked; };
  TIK["bs-kaydet"] = () => {
    if (!ad.trim()) { hata = "Adı yaz."; return panelTazele(); }
    D.hesaplar.basliklar.push({ id: "b" + uid(), ad: ad.trim(), tur: kart ? "kart" : "banka" });
    kaydet("hesaplar"); panelKapat(); ciz();
  };
};
TIK["baslik-duzenle"] = el => {
  const bs = baslikBul(el.dataset.id);
  const dolu = tumHesaplar().some(h => h.baslikId === bs.id);
  panelAc(() => ({
    baslik: bs.ad,
    govde: '<div class="kutu">' + ayarSatiri("duzenle", "Adını değiştir", "", 'data-is="bs-ad"') + ayarSatiri("sil", "Başlığı sil", "", 'data-is="bs-sil"', "#FF8A7A") + "</div>" +
      (dolu ? '<div class="bilgi-yazi">İçinde hesap (gizli ya da silinmiş kart dahil) olan başlık silinemez.</div>' : "")
  }));
  TIK["bs-ad"] = () => { panelKapat(); adSor("Başlığın adı", bs.ad, ad => { if (!ad) return "Adı yaz."; bs.ad = ad; kaydet("hesaplar"); }); };
  TIK["bs-sil"] = () => {
    if (dolu) return bildir("İçinde hesap var.");
    D.hesaplar.basliklar = D.hesaplar.basliklar.filter(x => x.id !== bs.id);
    kaydet("hesaplar"); panelKapat(); ciz();
  };
};

// ---------- İlk açılış ----------
function hosgeldinAc() {
  let nakit = "";
  panelAc(() => ({
    baslik: "Hoş geldin", altBaslik: "Başlamak için cüzdanındaki nakdi yazabilirsin",
    govde: '<div class="alan"><label for="hg-nakit">Cüzdan’daki nakit</label><div class="girdi buyuk"><input id="hg-nakit" inputmode="decimal" placeholder="0" autocomplete="off"><span class="birim">₺</span></div></div>' +
      '<div class="bilgi-yazi">Nakit kullanmıyorsan doğrudan banka hesabını ya da kredi kartını ekle. Diğerlerini sonra Hesaplar sekmesinden ekleyebilirsin. Veriler sadece bu telefonda saklanır.</div>' +
      '<button type="button" class="ekle-dugme" data-is="hg-hesap">' + simge("arti", "#7AA7FF", 20, 2) + "Hesap ekle</button>",
    ayak: '<button type="button" class="dugme ikincil" data-is="hg-gec">Şimdilik geç</button><button type="button" class="dugme" data-is="hg-kaydet">Kaydet</button>',
    sonra: k => k.querySelector("#hg-nakit").addEventListener("input", e => { nakit = e.target.value; })
  }));
  TIK["hg-kaydet"] = () => { hesapBul("cuzdan").baslangic = tutarOku(nakit); kaydet("hesaplar"); panelKapat(); ciz(); };
  // Yazılan nakit de kaydedilir; ilk harcama eklenen hesapla açılsın diye hesap formu "ilk" ile açılır (1.9.9)
  TIK["hg-hesap"] = () => { hesapBul("cuzdan").baslangic = tutarOku(nakit); kaydet("hesaplar"); UI.paneller.pop(); TIK["hesap-ekle"](); HF.ilk = true; };
  TIK["hg-gec"] = () => { kaydet("hesaplar"); panelKapat(); };
}
