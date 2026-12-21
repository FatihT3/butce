// =====================================================
// ETİKETLER
// Kayda isteğe bağlı bir etiket (etiketId) verilir; kayıt ekranında "Yok" seçili gelir.
// Etiket oluştururken tarih aralığı isteğe bağlıdır: bitiş gününden sonra kayıt ekranında görünmez.
// Ayarlar › Etiketler › etiket: ayrıntı (gruplara göre dağılım, kayıtlar) ve "Etiketi kapat" / "Etiketi aç".
// Kapanan ya da süresi biten etiketin kayıtları etiketli kalır; sadece yeni kayıtta seçilemez.
// Taksitli harcamada bütün taksitler etiketlenir; etiket toplamı bütün taksitleri ve harcamaya gelen iadeleri sayar.
// =====================================================

const etiketBul = id => (D.etiketler || []).find(e => e.id === id);
// Süresi bitti mi? (bitiş günü dahil açık)
const etiketBitti = e => !!(e.bit && e.bit < bugun());
const etiketAcik = e => !e.kapali && !etiketBitti(e);
// Kayıt ekranında seçilebilen etiketler (düzenlenen kaydın kendi etiketi kapalı olsa da görünür)
function acikEtiketler(haricId) {
  return (D.etiketler || []).filter(e => etiketAcik(e) || e.id === haricId);
}
function etiketAraligi(e) {
  if (!e.bas && !e.bit) return "Süresiz";
  if (e.bas && e.bit) {
    const ayni = e.bas.slice(0, 7) === e.bit.slice(0, 7);
    return (ayni ? +e.bas.slice(8, 10) : kisaTarih(e.bas)) + "–" + kisaTarih(e.bit) + (e.bit.slice(0, 4) !== bugun().slice(0, 4) ? " " + e.bit.slice(0, 4) : "");
  }
  return e.bas ? kisaTarih(e.bas) + " ve sonrası" : kisaTarih(e.bit) + " tarihine kadar";
}
function etiketDurumu(e) {
  if (e.kapali) return "Kapatıldı";
  if (etiketBitti(e)) return "Süresi bitti";
  if (e.bit === bugun()) return "Bugün son gün";
  return "";
}
// Etiketin kayıtları ve toplamı: giderler (bütün taksitler) − bu harcamalara gelen iadeler / geri ödemeler
function etiketOzeti(e) {
  const giderler = D.kayitlar.filter(k => k.etiketId === e.id && k.tip === "gider");
  const gelirler = D.kayitlar.filter(k => k.etiketId === e.id && k.tip === "gelir");
  const idler = new Set(giderler.map(k => k.id));
  const gruplar = {};
  giderler.forEach(k => { gruplar[k.grupId] = (gruplar[k.grupId] || 0) + k.tutar; });
  let iade = 0;
  D.kayitlar.forEach(i => {
    if (i.tip !== "iade" || !idler.has(i.iadeKayitId)) return;
    const h = D.kayitlar.find(k => k.id === i.iadeKayitId);
    iade += i.tutar;
    if (h && gruplar[h.grupId] !== undefined) gruplar[h.grupId] = Math.max(0, gruplar[h.grupId] - i.tutar);
  });
  const dilimler = Object.keys(gruplar).filter(g => gruplar[g] > 0.004).map(g => ({ id: g, ad: grupAdi({ grupId: g }), tutar: y2(gruplar[g]), renk: grupRengi(g) }))
    .sort((a, b) => b.tutar - a.tutar);
  const gider = y2(giderler.reduce((t, k) => t + k.tutar, 0) - iade);
  const gelir = y2(gelirler.reduce((t, k) => t + k.tutar, 0));
  // Taksitli harcama listede bir kez (toplamıyla) görünür
  const goruldu = new Set();
  const kayitlar = giderler.concat(gelirler).filter(k => !k.taksitGrup || (!goruldu.has(k.taksitGrup) && goruldu.add(k.taksitGrup)))
    .sort((a, b) => (b.tarih + (b.saat || "")).localeCompare(a.tarih + (a.saat || "")));
  return { gider, gelir, iade: y2(iade), dilimler, kayitlar, sayi: kayitlar.length };
}

// ---------- Ayarlar › Etiketler ----------
ALT_SAYFALAR.etiketler = function () {
  const l = D.etiketler || [];
  const acik = l.filter(etiketAcik), kapali = l.filter(e => !etiketAcik(e));
  const satir = e => {
    const o = etiketOzeti(e), durum = etiketDurumu(e);
    return '<button type="button" class="satir" data-is="etiket-ac" data-id="' + e.id + '"' + (etiketAcik(e) ? "" : ' style="opacity:.6"') + ">" + simge("etiket", "#7AA7FF", 20) +
      '<span class="ana"><b>' + esc(e.ad) + "</b><small>" + esc(etiketAraligi(e) + (durum && durum !== "Kapatıldı" ? " · " + durum.toLocaleLowerCase("tr-TR") : "") + " · " + o.sayi + " kayıt") + "</small></span>" +
      '<span class="tutar">' + tl(o.gider) + "</span>" + simge("sag", "#9AA3B2", 16) + "</button>";
  };
  let html = '<div class="yigin">';
  if (!l.length) html += '<div class="kutu bos-durum">Henüz etiket yok. Tatil, tadilat gibi bir dönemin harcamalarını bir arada görmek için etiket aç.</div>';
  if (acik.length) html += '<div class="bolum"><div class="bolum-baslik"><span>Açık</span></div><div class="kutu">' + acik.map(satir).join("") + "</div></div>";
  html += '<button type="button" class="ekle-dugme" data-is="etiket-yeni">' + simge("arti", "#7AA7FF", 20, 2) + "Yeni etiket</button>";
  if (kapali.length) html += '<div class="bolum"><div class="bolum-baslik"><span>Kapalı · kayıt ekranında görünmez</span></div><div class="kutu">' + kapali.map(satir).join("") + "</div></div>";
  return { baslik: "Etiketler", govde: html + "</div>" };
};
TIK["etiket-ac"] = el => altSayfaAc({ tip: "etiket", id: el.dataset.id });
TIK["etiket-yeni"] = () => etiketFormu(null);

// Etiket ayrıntısı
ALT_SAYFALAR.etiket = function (s) {
  const e = etiketBul(s.id);
  if (!e) return { baslik: "Etiket", govde: '<div class="kutu bos-durum">Etiket bulunamadı.</div>' };
  const o = etiketOzeti(e);
  const durum = etiketDurumu(e);
  let gunSayisi = 0;
  if (e.bas && e.bit) gunSayisi = gunFarki(e.bas, e.bit) + 1;
  let html = '<div class="yigin"><div class="kutu kutu-ic"><div class="bilgi-izgara">' +
    "<div><small>Toplam gider</small><b style=\"font-size:20px\">" + tl(o.gider) + "</b></div>" +
    (gunSayisi > 0 ? "<div><small>Günlük ortalama</small><b style=\"font-size:20px\">" + tl(y2(o.gider / gunSayisi)) + "</b></div>" : "<div><small>Kayıt</small><b style=\"font-size:20px\">" + o.sayi + "</b></div>") +
    (o.gelir ? "<div><small>Gelir</small><b class=\"gelir-renk\">" + tl(o.gelir) + "</b></div>" : "") +
    (o.iade ? "<div><small>İade ve geri ödeme</small><b>" + tl(o.iade) + "</b></div>" : "") + "</div></div>";
  html += '<div class="kutu"><button type="button" class="satir" data-is="etiket-duzenle" data-id="' + e.id + '"><span class="ana"><b>Tarih aralığı</b>' + (durum ? "<small>" + esc(durum) + "</small>" : "") +
    '</span><span class="soluk" style="font-size:15px">' + esc(etiketAraligi(e)) + "</span>" + simge("sag", "#9AA3B2", 16) + "</button></div>";
  if (o.dilimler.length) {
    const top = o.dilimler.reduce((t, d) => t + d.tutar, 0);
    html += '<div class="kutu">' + grafikCiz(o.dilimler, top).replace(/data-is="ozet-dilim"/g, "") + o.dilimler.map(d =>
      '<div class="satir"><span class="yuzde-rozet" style="background:' + d.renk + '">%' + Math.round(d.tutar / top * 100) + '</span><span class="ana"><b>' + esc(d.ad) + '</b></span><span class="tutar">' + tl(d.tutar) + "</span></div>").join("") + "</div>";
  }
  if (o.kayitlar.length) html += '<div class="bolum"><div class="bolum-baslik"><span>Kayıtlar</span></div><div class="kutu">' + o.kayitlar.map(k => {
    const ad = k.baskasina && k.not && k.kalemId === KALEM_BASKASINA ? k.not : kalemAdi(k);
    const tutar = k.taksitGrup ? harcamaToplami(k) : k.tutar;
    return satirHtml(ad, kisaTarih(k.tarih) + " · " + (k.tip === "gider" ? grupAdi(k) + " · " : "") + hesapAdi(k.hesapId) + (k.taksitGrup ? " · " + k.taksitSayisi + " taksit" : "") + (k.not && !k.baskasina ? " · " + k.not : ""),
      k.tip === "gelir" ? tutar : -tutar, 'data-is="kayit-duzenle" data-id="' + k.id + '"', k.tarih > bugun());
  }).join("") + "</div></div>";
  else html += '<div class="kutu bos-durum">Bu etiketle kayıt yok. Kayıt eklerken Etiket alanından seçebilirsin.</div>';
  let alt;
  if (e.kapali) alt = '<button type="button" class="dugme ikincil" data-is="etiket-kapat" data-id="' + e.id + '"><span>Etiketi aç</span><small>Yeniden kayıt ekranında görünür</small></button>';
  else if (etiketBitti(e)) alt = '<button type="button" class="dugme ikincil" data-is="etiket-duzenle" data-id="' + e.id + '"><span>Aralığı değiştir</span><small>Bitiş tarihi geçti, kayıt ekranında görünmüyor</small></button>';
  else alt = '<button type="button" class="dugme ikincil" data-is="etiket-kapat" data-id="' + e.id + '"><span>Etiketi kapat</span><small>Kayıtlar etiketli kalır, sadece yeni kayıtta seçilemez</small></button>';
  return {
    baslik: e.ad, altBaslik: etiketAraligi(e) + " · " + o.sayi + " kayıt", govde: html + "</div>", sabitAlt: alt,
    sag: '<button type="button" class="ikon-dugme" data-is="etiket-duzenle" data-id="' + e.id + '" aria-label="Etiketi düzenle">' + simge("duzenle", "#9AA3B2", 22) + "</button>"
  };
};
TIK["etiket-kapat"] = el => {
  const e = etiketBul(el.dataset.id);
  if (!e) return;
  e.kapali = !e.kapali;
  if (!e.kapali && etiketBitti(e)) delete e.bit;
  kaydet("etiketler"); ciz();
  bildir(e.kapali ? "Etiket kapatıldı" : "Etiket açıldı");
};
TIK["etiket-duzenle"] = el => etiketFormu(etiketBul(el.dataset.id));

// Yeni etiket / düzenle. sonra(etiket): kayıt panelinden açılınca yeni etiketi seçmek için
function etiketFormu(e, sonra) {
  const f = { ad: e ? e.ad : "", aralik: !!(e && (e.bas || e.bit)), bas: (e && e.bas) || bugun(), bit: (e && e.bit) || "", hata: "", silOnay: false };
  panelAc(() => ({
    baslik: e ? "Etiketi düzenle" : "Yeni etiket",
    govde: '<div class="alan"><label for="et-ad">Ad</label><div class="girdi"><input id="et-ad" data-et="ad" value="' + esc(f.ad) + '" placeholder="Örn. Tatil 2026" autocomplete="off"></div></div>' +
      '<label class="onay-kutusu"><input type="checkbox" data-is="et-aralik"' + (f.aralik ? " checked" : "") + '><span class="kare" aria-hidden="true"></span><span>Tarih aralığı ver <span class="soluk" style="font-weight:500;font-size:13px">· isteğe bağlı</span></span></label>' +
      (f.aralik ? '<div class="yan-yana"><div class="alan"><label for="et-bas">Başlangıç</label><div class="girdi"><input id="et-bas" type="date" data-et="bas" value="' + esc(f.bas) + '"></div></div>' +
        '<div class="alan"><label for="et-bit">Bitiş</label><div class="girdi"><input id="et-bit" type="date" data-et="bit" value="' + esc(f.bit) + '"></div></div></div>' : "") +
      '<div class="bilgi-yazi">' + (f.aralik ? "Bitiş gününden sonra kayıt ekranında görünmez. Bitişi boş bırakabilirsin." : "Aralık vermezsen sen kapatana kadar kayıt ekranında görünür.") + "</div>" +
      (f.hata ? '<div class="hata-yazi" role="alert">' + esc(f.hata) + "</div>" : ""),
    ayak: (e ? '<button type="button" class="dugme tehlike' + (f.silOnay ? " onay" : "") + '" style="flex:0 0 auto;width:auto;padding:0 18px" data-is="et-sil">' + (f.silOnay ? "Silmek için tekrar dokun" : "Sil") + "</button>" : "") +
      '<button type="button" class="dugme" data-is="et-kaydet">Kaydet</button>',
    sonra: k => {
      k.querySelectorAll("[data-et]").forEach(i => i.addEventListener("input", () => { f[i.dataset.et] = i.value; }));
      const a = k.querySelector("#et-ad"); if (a && !f.ad) setTimeout(() => a.focus(), 50);
    }
  }));
  TIK["et-aralik"] = el => { f.aralik = el.checked; f.hata = ""; panelTazele(); };
  TIK["et-sil"] = () => {
    if (!f.silOnay) { f.silOnay = true; return panelTazele(); }
    D.kayitlar.forEach(k => { if (k.etiketId === e.id) delete k.etiketId; });
    D.etiketler = D.etiketler.filter(x => x.id !== e.id);
    kaydet("etiketler", "kayitlar");
    panelKapat();
    if (UI.yigin.length && UI.yigin[UI.yigin.length - 1].tip === "etiket") UI.yigin.pop();
    ciz(); bildir("Etiket silindi, kayıtlar kaldı");
  };
  TIK["et-kaydet"] = () => {
    const ad = f.ad.trim();
    f.hata = ""; f.silOnay = false;
    if (!ad) { f.hata = "Adı yaz."; return panelTazele(); }
    if (D.etiketler.some(x => x !== e && normal(x.ad) === normal(ad))) { f.hata = "Bu adla bir etiket zaten var."; return panelTazele(); }
    const bas = f.aralik ? f.bas : "", bit = f.aralik ? f.bit : "";
    if (bas && bit && bit < bas) { f.hata = "Bitiş, başlangıçtan önce olamaz."; return panelTazele(); }
    const yeni = e || { id: "e" + uid() };
    yeni.ad = ad;
    if (bas) yeni.bas = bas; else delete yeni.bas;
    if (bit) yeni.bit = bit; else delete yeni.bit;
    if (!e) D.etiketler.push(yeni);
    kaydet("etiketler");
    panelKapat();
    if (sonra) sonra(yeni);
    ciz();
    if (!e && etiketBitti(yeni)) bildir("Bitiş tarihi geçmiş, etiket kapalı listesinde");
  };
}
