// =====================================================
// KAYIT PANELİ (Yeni kayıt / Kaydı düzenle)
// Gider · Gelir · Havale. Havalede "Nereye"nin ilk seçeneği sabit "Başkasına".
// Havale/EFT ücreti: işaretlenirse ücret kutusu açılır; ücret gönderen hesaptan düşer ve
// Diğer › "Havale ücreti" gideri olarak kaydedilir. Karşı hesaba sadece gönderilen tutar girer.
// Başkasına havale bir giderdir: not var olan bir kalemle eşleşirse o kaleme eklensin mi diye sorulur,
// değilse "Başkasına havale" kalemine yazılır; not kaydın notu olarak kalır.
// "Nereden"in ilk seçeneği sabit "Başkasından": para kart dışı bir hesaba girer, gelir sayılmaz.
// "Bir harcamanın geri ödemesi" işaretlenip harcama seçilirse o harcamadan düşer (Özet'te net görünür).
// Mağaza iadesi: harcamayı düzenlerken "İade aldım" → para harcamanın yapıldığı hesaba (kart dahil) ya da
// kart dışı bir hesaba girer, harcamadan düşer. Taksitli harcamada bütün taksitlerin toplamına kadar iade girilebilir.
// Taksitli harcamanın iadesi kartın kendisine girerse (1.5.4) toplam iade taksit sayısına bölünür: her taksidin yanına
// kendi payı yazılır (iadeGrup ile bağlı ayrı iade kayıtları). Geçmiş taksitlerin payı iade gününde, gelecek taksitlerinki
// o taksidin gününde karta girer. Düzenleme ve silme bütün grubu birlikte değiştirir.
// =====================================================

let F = null; // açık formun durumu

const TAKSITLER = [1, 2, 3, 4, 5, 6, 9, 12];

// Yeni kayıt: secenek = { tarih?, hesapId?, tip?, hedef?, tutar? }
function kayitAc(secenek) {
  secenek = secenek || {};
  const sonHesap = oku("sifir_sonHesap", null);
  const varsayilanHesap = secenek.hesapId || (gorunurHesaplar().some(h => h.id === sonHesap) ? sonHesap : (gorunurHesaplar()[0] || {}).id);
  const sonGrup = oku("sifir_sonGrup", "mutfak");
  F = {
    tip: secenek.tip || "gider", yeni: true,
    tutar: secenek.tutar ? kutuyaYaz(secenek.tutar) : "",
    grupId: grupBul(sonGrup) ? sonGrup : giderGruplari()[0].id, kalemId: null,
    hesapId: varsayilanHesap, taksit: 1,
    tarih: secenek.tarih || bugun(), saat: saatSimdi(), not: "",
    kaynak: null, hedef: secenek.hedef || null, ucretVar: false, ucret: "",
    yeniKalem: null, etiketId: null, hata: "", uyari: "", onaylandi: false, silOnay: false
  };
  if (F.tip === "havale") havaleVarsayilan();
  tekKalemSec();
  panelAc(kayitPaneli);
}
function havaleVarsayilan() {
  if (!F.kaynak || F.kaynak === F.hedef) {
    const adaylar = gorunurHesaplar().filter(h => h.id !== F.hedef && !kartMi(h));
    F.kaynak = (adaylar.find(h => h.id === F.hesapId) || adaylar[0] || gorunurHesaplar().find(h => h.id !== F.hedef) || {}).id || null;
  }
  if (!F.hedef) F.hedef = "baskasina";
}
// Tek kalemli grupta kalem kendiliğinden seçilir
function tekKalemSec() {
  if (F.tip !== "gider" || F.kalemId) return;
  const l = gorunenKalemler(F.grupId);
  if (l.length === 1) F.kalemId = l[0].id;
}
function gorunenKalemler(grupId) {
  const g = grupBul(grupId);
  if (!g) return [];
  const say = kalemKullanim();
  return g.kalemler.filter(k => (!k.gizli && !k.sabit) || k.id === (F && F.kalemId))
    .slice().sort((a, b) => (say[b.id] || 0) - (say[a.id] || 0));
}

// Var olan kaydı düzenle
function kayitDuzenle(kayitId) {
  let k = D.kayitlar.find(x => x.id === kayitId);
  if (!k) return;
  // Ücret kaydına dokunulursa asıl havaleyi aç
  if (k.bagliHavale) return havaleDuzenle(k.bagliHavale);
  if (k.bagliKayit) { const ana = D.kayitlar.find(x => x.id === k.bagliKayit); if (ana) k = ana; }
  if (k.tip === "iade") {
    const grup = iadeGrubu(k);
    if (grup.length > 1) k = grup.find(x => x.tarih === grup.reduce((m, x) => x.tarih < m ? x.tarih : m, grup[0].tarih)) || k;
    F = { tip: "havale", yeni: false, kayitId: k.id, iade: true, tutar: kutuyaYaz(y2(grup.reduce((t, x) => t + x.tutar, 0))), grupId: giderGruplari()[0].id, kalemId: null, hesapId: k.hesapId, taksit: 1,
      tarih: k.tarih, saat: k.saat || "", not: k.not || "", kaynak: "baskasindan", hedef: k.hesapId, ucretVar: false, ucret: "",
      geriOdeme: !!k.iadeKayitId, iadeKayitId: k.iadeKayitId || null, magaza: !!k.magaza, yeniKalem: null, hata: "", uyari: "", onaylandi: false, silOnay: false };
    return panelAc(kayitPaneli);
  }
  const ucretKaydi = k.ucretKayitId ? D.kayitlar.find(x => x.id === k.ucretKayitId) : null;
  F = {
    tip: k.baskasina ? "havale" : k.tip, yeni: false, kayitId: k.id,
    tutar: kutuyaYaz(k.tutar), grupId: k.grupId || giderGruplari()[0].id, kalemId: k.kalemId,
    hesapId: k.hesapId, taksit: 1, tarih: k.tarih, saat: k.saat || "", not: k.not || "",
    kaynak: k.hesapId, hedef: k.baskasina ? "baskasina" : null,
    ucretVar: !!ucretKaydi, ucret: ucretKaydi ? kutuyaYaz(ucretKaydi.tutar) : "",
    yeniKalem: null, etiketId: k.etiketId || null, hata: "", uyari: "", onaylandi: false, silOnay: false
  };
  panelAc(kayitPaneli);
}
// Mağaza iadesi: harcamadan "İade aldım" ile açılır
function iadeAc(kayitId) {
  const h = D.kayitlar.find(x => x.id === kayitId && x.tip === "gider");
  if (!h) return;
  const kalan = y2(harcamaToplami(h) - iadeToplami(h.id));
  const hesap = hesapBul(h.hesapId);
  F = { tip: "havale", yeni: true, iade: true, magaza: true, tutar: kalan > 0 ? kutuyaYaz(kalan) : "", grupId: giderGruplari()[0].id, kalemId: null,
    hesapId: h.hesapId, taksit: 1, tarih: bugun(), saat: saatSimdi(), not: "", kaynak: "baskasindan",
    hedef: hesap ? hesap.id : ((tumHesaplar().find(x => !kartMi(x)) || {}).id || null), ucretVar: false, ucret: "",
    geriOdeme: true, iadeKayitId: h.id, yeniKalem: null, hata: "", uyari: "", onaylandi: false, silOnay: false };
  panelAc(kayitPaneli);
}
// Harcama paneli iade paneline dönüşür (kaydedince alttaki panele, örn. gün paneline dönülür)
TIK["kayit-iade-al"] = () => { const id = F && F.kayitId; if (!id) return; UI.paneller.pop(); iadeAc(id); };

function havaleDuzenle(havaleId) {
  const t = D.havaleler.find(x => x.id === havaleId);
  if (!t) return;
  const ucretKaydi = t.ucretKayitId ? D.kayitlar.find(x => x.id === t.ucretKayitId) : null;
  F = {
    tip: "havale", yeni: false, havaleId: t.id, tutar: kutuyaYaz(t.tutar),
    grupId: giderGruplari()[0].id, kalemId: null, hesapId: t.kaynak, taksit: 1,
    tarih: t.tarih, saat: t.saat || "", not: t.not || "", kaynak: t.kaynak, hedef: t.hedef,
    ucretVar: !!ucretKaydi, ucret: ucretKaydi ? kutuyaYaz(ucretKaydi.tutar) : "",
    yeniKalem: null, hata: "", uyari: "", onaylandi: false, silOnay: false
  };
  panelAc(kayitPaneli);
}

// ---------- Panel çizimi ----------
function cip(yazi, secili, veri, ek) {
  return '<button type="button" class="cip' + (secili ? " secili" : "") + (ek || "") + '" aria-pressed="' + !!secili + '" ' + veri + ">" + yazi + "</button>";
}
function cipSatiri(baslik, icerik) {
  return '<div class="alan"><div class="etiket">' + baslik + '</div><div class="cipler">' + icerik + "</div></div>";
}
function alanKutu(etiket, id, deger, ek) {
  return '<div class="alan"><label for="' + id + '">' + etiket + '</label><div class="girdi"><input id="' + id + '" data-alan="' + id.replace("f-", "") + '" value="' + esc(deger) + '" ' + (ek || "") + "></div></div>";
}

function kayitPaneli() {
  const duzenleme = !F.yeni;
  const havaleKaydi = F.havaleId || (F.kayitId && F.hedef === "baskasina");
  let g = "";
  // Tür seçimi (düzenlemede havale ↔ gelir/gider çevrilemez)
  // Taksitli ya da iadesi olan harcama gelire çevrilemez (taksitler ve iade bağlantısı bozulurdu)
  const duzKayit = duzenleme && F.kayitId ? D.kayitlar.find(x => x.id === F.kayitId) : null;
  const cevrilmez = duzKayit && duzKayit.tip === "gider" && (duzKayit.taksitGrup || iadeToplami(duzKayit.id) > 0);
  if (!F.iade && !cevrilmez && (!duzenleme || !havaleKaydi && F.tip !== "havale")) {
    const turler = duzenleme ? [["gider", "Gider"], ["gelir", "Gelir"]] : [["gider", "Gider"], ["gelir", "Gelir"], ["havale", "Havale"]];
    g += '<div class="segment" role="tablist">' + turler.map(([id, ad]) =>
      '<button type="button" role="tab" data-is="kayit-tip" data-tip="' + id + '" class="' + (F.tip === id ? "secili" : "") + '" aria-selected="' + (F.tip === id) + '">' + ad + "</button>").join("") + "</div>";
  }
  // Tutar
  g += '<div class="alan"><label for="f-tutar">Tutar</label><div class="girdi buyuk"><input id="f-tutar" data-alan="tutar" inputmode="decimal" autocomplete="off" placeholder="0" value="' + esc(F.tutar) + '"><span class="birim">₺</span>' + hesapMakDugmesi("f-tutar") + "</div></div>";

  if (F.tip === "gider") g += giderAlanlari() + iadeDugmesi();
  else if (F.tip === "gelir") g += gelirAlanlari();
  else g += havaleAlanlari();

  g += '<div class="yan-yana">' +
    '<div class="alan"><label for="f-tarih">Tarih</label><div class="girdi"><input id="f-tarih" type="date" data-alan="tarih" value="' + esc(F.tarih) + '"></div></div>' +
    '<div class="alan"><label for="f-saat">Saat</label><div class="girdi"><input id="f-saat" type="time" data-alan="saat" value="' + esc(F.saat) + '"></div></div></div>';
  g += alanKutu("Not", "f-not", F.not, 'placeholder="İsteğe bağlı" autocomplete="off"');
  if (F.tip === "gider" || F.tip === "gelir") g += etiketAlani();
  if (F.hata) g += '<div class="hata-yazi" role="alert">' + esc(F.hata) + "</div>";
  if (F.uyari) g += '<div class="hata-yazi uyari-renk" role="alert" data-uyari>' + esc(F.uyari) + "</div>";

  // Ayak: Sil + Kaydet
  let ayak = "";
  if (duzenleme && F.silOnay) { const n = silinceIadeNotu(); if (n) g += '<div class="hata-yazi uyari-renk" role="alert">' + esc(n) + "</div>"; }
  if (duzenleme) ayak += '<button type="button" class="dugme tehlike' + (F.silOnay ? " onay" : "") + '" style="flex:0 0 auto;width:auto;padding:0 18px" data-is="kayit-sil">' + (F.silOnay ? "Silmek için tekrar dokun" : "Sil") + "</button>";
  const alt = kaydetAltYazi();
  ayak += '<button type="button" class="dugme" data-is="kayit-kaydet"><span>' + (F.uyari && !F.onaylandi ? "Yine de kaydet" : "Kaydet") + "</span>" + (alt ? "<small>" + esc(alt) + "</small>" : "") + "</button>";

  let altBaslik = "";
  if (duzenleme && F.kayitId) {
    const k = D.kayitlar.find(x => x.id === F.kayitId);
    if (k && k.taksitGrup) altBaslik = "Taksit " + k.taksitNo + "/" + k.taksitSayisi + " · tutar ve tarih sadece bu taksiti değiştirir";
  }
  const baslik = F.magaza ? "İade" : duzenleme ? "Kaydı düzenle" : "Yeni kayıt";
  return { baslik, altBaslik, govde: g, ayak, uzun: true };
}

function hesapCipleri(seciliId, eylem, haric, sadeceKartDisi) {
  return gorunurHesaplar(seciliId).filter(h => h.id !== haric && !(sadeceKartDisi && kartMi(h)))
    .map(h => cip(esc(h.ad), h.id === seciliId, 'data-is="' + eylem + '" data-id="' + h.id + '"')).join("");
}

// Kayıtlı harcamada "İade aldım" (tamamı iade edilmemişse)
function iadeDugmesi() {
  if (F.yeni || !F.kayitId) return "";
  const k = D.kayitlar.find(x => x.id === F.kayitId);
  if (!k || k.tip !== "gider" || k.baskasina || k.bagliHavale || k.bagliKayit) return "";
  const geri = iadeToplami(k.id), kalan = y2(harcamaToplami(k) - geri);
  if (kalan <= 0.004) return '<div class="bilgi-yazi">Bu harcamanın tamamı iade edildi.</div>';
  return '<button type="button" class="dugme ikincil" data-is="kayit-iade-al"><span>İade aldım</span>' + (geri ? "<small>" + esc(tl(geri) + " iade edildi") + "</small>" : "") + "</button>";
}

// Alan görünümü (1.3): her alan bir kutu; dokununca seçim paneli açılır
function secimAlani(etiket, deger, secim, bos, on) {
  return '<div class="alan"><div class="etiket">' + etiket + '</div><button type="button" class="secim-alan" data-is="kayit-sec" data-secim="' + secim + '" aria-label="' + esc(etiket + ": " + deger) + '">' +
    (on || "") + '<span class="deger' + (bos ? " bos" : "") + '">' + esc(deger) + "</span>" + simge("sag", "#9AA3B2", 16) + "</button></div>";
}
const renkNokta = renk => '<span class="renk-kare" style="width:12px;height:12px;border-radius:4px;background:' + renk + '"></span>';
// Kalem seçilmemişken gruptan bir örnek gösterilir: grup ile kalemin farkı ilk kayıtta anlaşılsın (1.9.9)
function kalemAlani() {
  const b = F.kalemId && kalemBul(F.kalemId);
  const ornek = b ? null : F.tip === "gider" ? gorunenKalemler(F.grupId)[0] : D.kategoriler.gelir.find(k => !k.gizli);
  return secimAlani("Kalem", b ? b.kalem.ad : ornek ? "Örn. " + ornek.ad : "Seç", "kalem", !b);
}
function hesapAlani() {
  const h = hesapBul(F.hesapId);
  return secimAlani("Hesap", h ? h.ad : "Seç", "hesap", !h);
}
function giderAlanlari() {
  const gr = grupBul(F.grupId);
  let g = '<div class="yan-yana">' + secimAlani("Grup", gr ? gr.ad : "Seç", "grup", !gr, gr ? renkNokta(grupRengi(gr.id)) : "") + kalemAlani() + "</div>";
  const h = hesapBul(F.hesapId);
  if (F.yeni && kartMi(h)) g += '<div class="yan-yana">' + hesapAlani() + secimAlani("Taksit", F.taksit > 1 ? F.taksit + " taksit" : "Tek çekim", "taksit") + "</div>";
  else g += hesapAlani();
  return g;
}
function gelirAlanlari() {
  return '<div class="yan-yana">' + kalemAlani() + hesapAlani() + "</div>";
}
function etiketAlani() {
  const e = F.etiketId && etiketBul(F.etiketId);
  return secimAlani("Etiket", e ? e.ad : "Yok", "etiket", !e, simge("etiket", "#9AA3B2", 18));
}
function yeniKalemAlani() {
  return '<div class="yan-yana" style="align-items:flex-end"><div class="alan"><label for="f-yeniKalem">Yeni kalem adı</label><div class="girdi"><input id="f-yeniKalem" data-alan="yeniKalem" value="' +
    esc(F.yeniKalem) + '" autocomplete="off"></div></div><button type="button" class="kucuk-dugme mavi" style="height:50px" data-is="kayit-kalem-ekle">Ekle</button></div>';
}
function havaleAlanlari() {
  const disaridan = F.kaynak === "baskasindan";
  const kisiCip = (yazi, secili, veri) => cip(simge("kisi", secili ? "#0A1530" : "#F2F4F7", 16, 2) + yazi, secili, veri);
  let g = F.magaza ? "" : cipSatiri("Nereden", ((F.kayitId || F.havaleId) && !F.iade ? "" : kisiCip("Başkasından", disaridan, 'data-is="kayit-kaynak" data-id="baskasindan"')) + (F.iade ? "" : hesapCipleri(F.kaynak, "kayit-kaynak")));
  if (disaridan) {
    // Kart dışı hesaplar; harcama kartla yapıldıysa o kart da
    g += cipSatiri(F.magaza ? "Paranın girdiği hesap" : "Nereye", iadeHedefleri().map(h => cip(esc(h.ad), h.id === F.hedef, 'data-is="kayit-hedef" data-id="' + h.id + '"')).join(""));
    if (!F.magaza) g += '<label class="onay-kutusu"><input type="checkbox" data-is="kayit-geri-odeme"' + (F.geriOdeme ? " checked" : "") + '><span class="kare" aria-hidden="true"></span><span>Bir harcamanın geri ödemesi</span></label>';
    if (F.geriOdeme) g += geriOdemeListesi();
    const bol = iadeBolunur();
    if (bol) g += '<div class="bilgi-yazi">İade ' + bol.length + " taksite eşit bölünür. Geçmiş taksitlerin payı bugün, sonrakilerin payı kendi gününde karta girer.</div>";
    return g;
  }
  const hedefler = kisiCip("Başkasına", F.hedef === "baskasina", 'data-is="kayit-hedef" data-id="baskasina"') +
    (F.kayitId ? "" : hesapCipleri(F.hedef, "kayit-hedef", F.kaynak));
  g += cipSatiri("Nereye", hedefler);
  const hedef = hesapBul(F.hedef);
  if (kartMi(hedef)) {
    const borc = kartDurumu(hedef).kullanilan;
    if (borc > 0) g += '<div style="display:flex;align-items:center;gap:10px"><div class="bilgi-yazi" style="flex:1">' + esc(hedef.ad) + ' borcu <b class="say" style="color:var(--yazi)">' + tl(borc) + '</b></div><button type="button" class="kucuk-dugme" data-is="kayit-borc-tamami">Borcun tamamı</button></div>';
  }
  g += '<label class="onay-kutusu"><input type="checkbox" data-is="kayit-ucret-var"' + (F.ucretVar ? " checked" : "") + '><span class="kare" aria-hidden="true"></span><span>Havale / EFT ücreti kesildi</span></label>';
  if (F.ucretVar) g += '<div class="girdi" style="margin-top:-8px"><input id="f-ucret" data-alan="ucret" inputmode="decimal" aria-label="Havale ücreti" placeholder="Ücret" value="' + esc(F.ucret) + '" autocomplete="off"><span class="birim" style="font-size:17px">₺</span></div>';
  return g;
}
function kaydetAltYazi() {
  if (F.tip !== "havale") {
    if (F.tip === "gider" && F.taksit > 1) { const t = tutarOku(F.tutar); if (t > 0) return F.taksit + " × " + tlAcik(y2(t / F.taksit)); }
    return "";
  }
  if (F.kaynak === "baskasindan") { const bol = iadeBolunur(), t = tutarOku(F.tutar); return bol && t > 0 ? bol.length + " × " + tlAcik(y2(t / bol.length)) : ""; }
  const t = tutarOku(F.tutar), u = F.ucretVar ? tutarOku(F.ucret) : 0;
  if (!(t > 0) || !u) return "";
  return ayrilma(hesapAdi(F.kaynak)) + " " + tlAcik(t + u) + " düşecek";
}

// ---------- Etkileşimler ----------
// Onay sadece sorulduğu haliyle geçerli (1.8): tutar, hesap ya da tarih değişirse uyarı yeniden sorulur
const onayAnahtari = () => [F.tip, F.hesapId, F.kaynak, F.hedef, F.tarih, tutarOku(F.tutar), F.ucretVar ? tutarOku(F.ucret) : 0].join("|");
const onayli = () => F.onaylandi === onayAnahtari();
function uyar(metin) { F.uyari = metin; F.onaylandi = onayAnahtari(); panelTazele(); }
function onayTazele() { if (F.onaylandi && !onayli()) { F.onaylandi = false; F.uyari = ""; } }
function formDegisti() { F.hata = ""; onayTazele(); if (!F.onaylandi) F.uyari = ""; F.silOnay = false; panelTazele(); }
TIK["kayit-tip"] = el => {
  F.tip = el.dataset.tip; F.kalemId = null; F.yeniKalem = null;
  if (F.tip === "havale") havaleVarsayilan();
  tekKalemSec(); formDegisti();
};
TIK["kayit-grup"] = el => { F.grupId = el.dataset.id; F.kalemId = null; tekKalemSec(); formDegisti(); };
TIK["kayit-kalem"] = el => { F.kalemId = el.dataset.id; F.yeniKalem = null; formDegisti(); };
TIK["kayit-yeni-kalem"] = () => { F.yeniKalem = F.yeniKalem === null ? "" : null; formDegisti(); setTimeout(() => { const i = $("f-yeniKalem"); if (i) i.focus(); }, 30); };
TIK["kayit-kalem-ekle"] = () => {
  const k = kalemEkle(F.tip, F.grupId, F.yeniKalem || "");
  if (!k) return;
  F.kalemId = k.id; F.yeniKalem = null; formDegisti();
};
TIK["kayit-hesap"] = el => { F.hesapId = el.dataset.id; if (!kartMi(hesapBul(F.hesapId))) F.taksit = 1; formDegisti(); };
TIK["kayit-taksit"] = el => { F.taksit = +el.dataset.n; formDegisti(); };
TIK["kayit-kaynak"] = el => {
  F.kaynak = el.dataset.id;
  if (F.kaynak === "baskasindan") {
    // Para kart dışı bir hesaba girer
    if (!F.hedef || F.hedef === "baskasina" || kartMi(hesapBul(F.hedef))) F.hedef = (tumHesaplar().find(h => h.id === F.hesapId && !kartMi(h)) || tumHesaplar().find(h => !kartMi(h)) || {}).id || null;
    F.ucretVar = false;
  } else if (F.hedef === F.kaynak) F.hedef = "baskasina";
  formDegisti();
};
TIK["kayit-geri-odeme"] = el => { F.geriOdeme = el.checked; if (!F.geriOdeme) F.iadeKayitId = null; formDegisti(); };
// Seçili harcamaya tekrar dokununca seçim kalkar ve liste geri gelir
TIK["kayit-iade-sec"] = el => {
  if (F.magaza) return; // iadede harcama sabit
  F.iadeKayitId = F.iadeKayitId === el.dataset.id ? null : el.dataset.id;
  // Seçilen harcama kartla değilse kart hedefi bırakılır
  if (kartMi(hesapBul(F.hedef)) && !iadeHedefleri().some(h => h.id === F.hedef)) F.hedef = (iadeHedefleri()[0] || {}).id || null;
  formDegisti();
};
TIK["kayit-iade-daha"] = () => { F.iadeSinir = (F.iadeSinir || GERI_ODEME_ADIM) + GERI_ODEME_ADIM; panelTazele(); };
TIK["kayit-hedef"] = el => { F.hedef = el.dataset.id; formDegisti(); };
TIK["kayit-borc-tamami"] = () => { F.tutar = kutuyaYaz(kartDurumu(hesapBul(F.hedef)).kullanilan); formDegisti(); };
TIK["kayit-ucret-var"] = el => { F.ucretVar = el.checked; formDegisti(); if (F.ucretVar) setTimeout(() => { const i = $("f-ucret"); if (i) i.focus(); }, 30); };

// ---------- Seçim panelleri (Grup, Kalem, Hesap, Taksit, Etiket) ----------
function secimSatiri(ad, alt, secili, veri, on) {
  return '<button type="button" role="radio" aria-checked="' + !!secili + '" class="satir" ' + veri + ">" + radyo(secili) + (on || "") +
    '<span class="ana"><b>' + esc(ad) + "</b>" + (alt ? "<small>" + esc(alt) + "</small>" : "") + "</span></button>";
}
function secimPaneli(secim) {
  panelAc(() => {
    const say = kalemKullanim();
    if (secim === "grup") return { baslik: "Grup", govde: '<div class="kutu" role="radiogroup">' + giderGruplari().map(g =>
      secimSatiri(g.ad, g.kalemler.filter(k => !k.gizli && !k.sabit).length + " kalem", g.id === F.grupId, 'data-is="sec-grup" data-id="' + g.id + '"', renkNokta(grupRengi(g.id)))).join("") + "</div>" };
    if (secim === "kalem") {
      const l = F.tip === "gider" ? gorunenKalemler(F.grupId) : D.kategoriler.gelir.filter(k => !k.gizli || k.id === F.kalemId).slice().sort((a, b) => (say[b.id] || 0) - (say[a.id] || 0));
      const gr = F.tip === "gider" ? grupBul(F.grupId) : null;
      return {
        baslik: "Kalem", altBaslik: gr ? gr.ad : "Gelir",
        govde: (l.length ? '<div class="kutu" role="radiogroup">' + l.map(k => secimSatiri(k.ad, say[k.id] ? say[k.id] + " kayıt" : "", k.id === F.kalemId, 'data-is="sec-kalem" data-id="' + k.id + '"')).join("") + "</div>" : '<div class="bilgi-yazi">Bu grupta kalem yok, aşağıdan ekle.</div>') +
          '<div class="yan-yana" style="align-items:flex-end"><div class="alan"><label for="f-yeniKalem">Yeni kalem</label><div class="girdi"><input id="f-yeniKalem" data-alan="yeniKalem" value="' + esc(F.yeniKalem || "") + '" placeholder="Adını yaz" autocomplete="off"></div></div>' +
          '<button type="button" class="kucuk-dugme mavi" style="height:50px" data-is="sec-kalem-ekle">Ekle</button></div>'
      };
    }
    // Taksitli harcamanın hesabı sadece başka bir kredi kartı olabilir
    const taksitli = !F.yeni && F.kayitId && (D.kayitlar.find(x => x.id === F.kayitId) || {}).taksitGrup;
    if (secim === "hesap") return { baslik: "Hesap", altBaslik: taksitli ? "Taksitli harcama · bütün taksitler taşınır" : "", govde: '<div class="kutu" role="radiogroup">' + gorunurHesaplar(F.hesapId).filter(h => !taksitli || kartMi(h)).map(h => {
      let alt;
      if (kartMi(h)) { const d = kartDurumu(h); alt = "Kredi kartı" + (d.kullanilabilir !== null ? " · kullanılabilir " + tl(d.kullanilabilir) : ""); }
      else alt = "Bakiye " + tlIsaretli(bakiye(h)).replace("+", "");
      return secimSatiri(h.ad, alt, h.id === F.hesapId, 'data-is="sec-hesap" data-id="' + h.id + '"');
    }).join("") + "</div>" };
    if (secim === "taksit") {
      const t = tutarOku(F.tutar);
      return { baslik: "Taksit", altBaslik: "Sadece kredi kartında", govde: '<div class="kutu" role="radiogroup">' + TAKSITLER.map(n =>
        secimSatiri(n === 1 ? "Tek çekim" : n + " taksit", n > 1 && t > 0 ? n + " × " + tlAcik(Math.floor(t / n * 100) / 100) : "", F.taksit === n, 'data-is="sec-taksit" data-n="' + n + '"')).join("") + "</div>" };
    }
    // Etiket
    const l = acikEtiketler(F.etiketId);
    return {
      baslik: "Etiket", govde: '<div class="kutu" role="radiogroup">' + secimSatiri("Yok", "", !F.etiketId, 'data-is="sec-etiket" data-id=""') +
        l.map(e => secimSatiri(e.ad, etiketAraligi(e) + (etiketAcik(e) ? "" : " · " + etiketDurumu(e).toLocaleLowerCase("tr-TR")), e.id === F.etiketId, 'data-is="sec-etiket" data-id="' + e.id + '"')).join("") + "</div>" +
        '<button type="button" class="ekle-dugme" data-is="sec-etiket-yeni">' + simge("arti", "#7AA7FF", 20, 2) + "Yeni etiket</button>" +
        '<div class="bilgi-yazi">Süresi biten ya da kapatılan etiketler burada görünmez. Etiketler Ayarlar › Etiketler’den düzenlenir.</div>'
    };
  });
}
// Seçim paneli kapanır, kayıt paneli tazelenir
function secildi() { panelKapat(); formDegisti(); }
TIK["kayit-sec"] = el => { F.yeniKalem = null; secimPaneli(el.dataset.secim); };
TIK["sec-grup"] = el => {
  const degisti = F.grupId !== el.dataset.id;
  F.grupId = el.dataset.id;
  if (degisti) { F.kalemId = null; tekKalemSec(); }
  secildi();
  // Kalem seçilmediyse kalem paneli kendiliğinden açılır
  if (!F.kalemId) secimPaneli("kalem");
};
TIK["sec-kalem"] = el => { F.kalemId = el.dataset.id; F.yeniKalem = null; secildi(); };
TIK["sec-kalem-ekle"] = () => {
  const k = kalemEkle(F.tip, F.grupId, F.yeniKalem || "");
  if (!k) return bildir("Kalemin adını yaz.");
  F.kalemId = k.id; F.yeniKalem = null; secildi();
};
TIK["sec-hesap"] = el => { F.hesapId = el.dataset.id; if (!kartMi(hesapBul(F.hesapId))) F.taksit = 1; secildi(); };
TIK["sec-taksit"] = el => { F.taksit = +el.dataset.n; secildi(); };
TIK["sec-etiket"] = el => { F.etiketId = el.dataset.id || null; secildi(); };
TIK["sec-etiket-yeni"] = () => etiketFormu(null, e => { F.etiketId = e.id; secildi(); });

// Yazılan değerleri forma al (panel yeniden çizilince kaybolmasın)
function girdiKur() {
  $("panel").addEventListener("input", e => {
    const a = e.target.dataset.alan;
    if (!a || !F) return;
    F[a] = e.target.value;
    // Geri ödeme araması: odak kaybolmasın diye sadece liste tazelenir
    if (a === "iadeAra") { F.iadeSinir = GERI_ODEME_ADIM; $("iade-liste").innerHTML = cizerken(geriOdemeSatirlari); return; }
    if (F.uyari) { onayTazele(); if (!F.uyari) { const u = document.querySelector(".panel [data-uyari]"); if (u) u.remove(); } }
    // Tutar ve ücret değişince Kaydet altındaki yazıyı tazele (odak kaybolmasın diye sadece o yazı)
    if (a === "tutar" || a === "ucret") {
      const b = document.querySelector('[data-is="kayit-kaydet"]');
      if (b) { const alt = kaydetAltYazi(); b.innerHTML = "<span>" + (F.uyari && !F.onaylandi ? "Yine de kaydet" : "Kaydet") + "</span>" + (alt ? "<small>" + esc(alt) + "</small>" : ""); }
    }
  });
}

// ---------- Kaydet ----------
TIK["kayit-kaydet"] = () => {
  const tutar = tutarOku(F.tutar), iadeTasi = F.iadeTasi;
  F.hata = ""; F.iadeTasi = null; // cevap sadece sorulduğu kaydetme için geçerli
  if (!(tutar > 0)) return hataGoster("Tutarı yaz.");
  if (!F.tarih) return hataGoster("Tarihi seç.");
  if (F.tip === "havale") return havaleKaydet(tutar, iadeTasi);
  if (!F.kalemId) return hataGoster("Kalem seç.");
  if (!hesapBul(F.hesapId)) return hataGoster("Hesap seç.");
  const h = hesapBul(F.hesapId);
  const eski = F.kayitId ? D.kayitlar.find(x => x.id === F.kayitId) : null;
  // Hesap değişiyorsa eski hesapta duran iadeler; karttan taşınırken onlar da yeni hesaba geçer
  const iadeler = eskiHesaptakiIadeler(eski, h.id);
  const gecen = eski && kartMi(hesapBul(eski.hesapId)) ? iadeler : [];
  // Kart limiti
  if (F.tip === "gider" && kartMi(h) && h.limit > 0) {
    const eskiPay = eski && eski.hesapId === h.id && eski.tip === "gider" ? eski.tutar : 0;
    // Taksitli harcama başka karta taşınıyorsa bütün taksitler yeni karta biner
    const ek = eski && eski.taksitGrup && eski.hesapId !== h.id ? y2(harcamaToplami(eski) - eski.tutar + tutar) : tutar;
    const iadePayi = gecen.reduce((t, x) => t + x.tutar, 0);
    if (kartDurumu(h).kullanilan - eskiPay + ek - iadePayi > h.limit + 0.001) return hataGoster("Limitiniz bu tutarı karşılamıyor, lütfen kontrol edin.");
  }
  // Normal hesap eksiye düşüyor mu? (uyarır, ikinci dokunuşta kaydeder)
  if (F.tip === "gider" && !kartMi(h) && !onayli()) {
    const eskiPay = eski && eski.hesapId === h.id ? (eski.tip === "gider" ? eski.tutar : -eski.tutar) : 0;
    const iadePayi = gecen.reduce((t, x) => t + (x.tarih <= bugun() ? x.tutar : 0), 0);
    if (F.tarih <= bugun() && bakiye(h) + eskiPay + iadePayi - tutar < 0) return uyar(h.ad + " eksiye düşecek.");
  }
  if (iadeler.length && !iadeTasi) return iadeTasimaSor(iadeler, eski, h);
  // Tutar düşünce iade harcamayı geçmesin (1.7)
  const iadeFazla = eski && F.tip === "gider" ? iadeFazlasi(eski, tutar) : null;
  if (iadeFazla && !F.iadeOnay) {
    if (!iadeFazla.tek) return hataGoster("Bu harcamaya " + tlAcik(iadeFazla.iade) + " iade ve geri ödeme girilmiş, yeni tutar ise " + tlAcik(iadeFazla.toplam) + ". Önce onları azalt.");
    return sor("İade harcamadan fazla kalıyor", "Bu harcamaya " + tlAcik(iadeFazla.iade) + " iade girilmiş, yeni toplam ise " + tlAcik(iadeFazla.toplam) + ".", [
      { yazi: "İadeyi " + tlAcik(iadeFazla.toplam) + " yap", is: () => { F.iadeOnay = true; F.iadeTasi = iadeTasi; TIK["kayit-kaydet"](); } },
      { yazi: "Vazgeç", tur: "ikincil" }
    ]);
  }
  F.iadeOnay = false;
  const b = kalemBul(F.kalemId);
  const ortak = { tip: F.tip, kalemId: F.kalemId, kalemAd: b ? b.kalem.ad : "", grupId: F.tip === "gider" ? F.grupId : "gelir", grupAd: F.tip === "gider" ? grupAdi({ grupId: F.grupId }) : "Gelir", hesapId: F.hesapId, saat: F.saat, not: F.not.trim() };
  const etiketId = F.etiketId && etiketBul(F.etiketId) ? F.etiketId : null;
  if (etiketId) ortak.etiketId = etiketId;
  const etiketYaz = k => { if (etiketId) k.etiketId = etiketId; else delete k.etiketId; };
  if (eski) {
    if (eski.taksitGrup) {
      // Kalem, hesap (sadece kredi kartı), not ve etiket bütün taksitlere, tutar ve tarih sadece bu taksite
      D.kayitlar.forEach(k => { if (k.taksitGrup === eski.taksitGrup) { Object.assign(k, { kalemId: ortak.kalemId, kalemAd: ortak.kalemAd, grupId: ortak.grupId, grupAd: ortak.grupAd, not: ortak.not, hesapId: ortak.hesapId }); etiketYaz(k); } });
      Object.assign(eski, { tutar, tarih: F.tarih, saat: F.saat });
    } else { Object.assign(eski, ortak, { tutar, tarih: F.tarih }); etiketYaz(eski); }
    if (iadeFazla) iadeyiEsitle(iadeFazla);
    if (iadeTasi === "tasi") iadeler.forEach(x => { x.hesapId = h.id; });
  } else if (F.tip === "gider" && F.taksit > 1) {
    const grup = uid(), n = F.taksit, parca = Math.floor(tutar / n * 100) / 100;
    for (let i = 0; i < n; i++) {
      const ay = ayKaydir(F.tarih.slice(0, 7), i);
      D.kayitlar.push(Object.assign({ id: uid() }, ortak, {
        tutar: i === n - 1 ? y2(tutar - parca * (n - 1)) : parca, tarih: ayaGunKoy(ay, +F.tarih.slice(8, 10)),
        taksitGrup: grup, taksitNo: i + 1, taksitSayisi: n, taksitToplam: tutar
      }));
    }
  } else D.kayitlar.push(Object.assign({ id: uid() }, ortak, { tutar, tarih: F.tarih }));
  yaz("sifir_sonHesap", F.hesapId);
  if (F.tip === "gider") yaz("sifir_sonGrup", F.grupId);
  kaydet("kayitlar");
  kaydedildi();
};

// Harcamanın (taksitliyse o taksidin) tutarı değişince iade toplamı harcamayı geçiyor mu? tek: hepsi tek bir mağaza iadesi
function iadeFazlasi(k, yeniTutar) {
  const iade = iadeToplami(k.id), toplam = y2(harcamaToplami(k) - k.tutar + yeniTutar);
  if (iade <= toplam + 0.004) return null;
  const idler = new Set(harcamaParcalari(k).map(x => x.id));
  const l = D.kayitlar.filter(x => x.tip === "iade" && idler.has(x.iadeKayitId));
  return { iade, toplam, l, tek: l.every(x => x.magaza) && new Set(l.map(x => x.iadeGrup || x.id)).size === 1 };
}
// İade harcamanın yeni tutarına iner: bölünmüşse her pay kendi taksidi kadar, değilse toplam kadar olur
function iadeyiEsitle(f) {
  if (f.l.length === 1) { f.l[0].tutar = f.toplam; return; }
  f.l.forEach(x => { const h = iadeHarcamasi(x); if (h) x.tutar = h.tutar; });
}

// Harcama başka hesaba taşınınca eski hesapta kalacak iadeler (1.9.9). Kartta duran her iade ve geri ödeme harcamaya
// bağlıdır: harcama gidince o kartta kalamaz. Kart dışı hesaba arkadaştan gelen para ise harcamanın hesabından bağımsızdır.
function eskiHesaptakiIadeler(k, yeniHesapId) {
  if (!k || k.tip !== "gider" || k.hesapId === yeniHesapId) return [];
  const idler = new Set(harcamaParcalari(k).map(x => x.id)), kart = kartMi(hesapBul(k.hesapId));
  return D.kayitlar.filter(x => x.tip === "iade" && idler.has(x.iadeKayitId) && x.hesapId === k.hesapId && (kart || x.magaza));
}
// Cevap F.iadeTasi'ye yazılıp kaydetme yeniden çalışır; vazgeçilirse hiçbir şey değişmez
function iadeTasimaSor(l, k, yeni) {
  const ad = l.every(x => x.magaza) ? "iade" : l.some(x => x.magaza) ? "iade ve geri ödeme" : "geri ödeme";
  const cevap = v => () => { F.iadeTasi = v; TIK["kayit-kaydet"](); };
  const kart = kartMi(hesapBul(k.hesapId));
  sor("Bu harcamanın " + (ad === "iade" ? "iadesi" : "geri ödemesi") + " var",
    hesapAdi(k.hesapId) + " hesabında bu harcamaya bağlı " + tlAcik(l.reduce((t, x) => t + x.tutar, 0)) + " " + ad + " duruyor. Harcama " + yeni.ad + " hesabına geçerken " + (kart ? "o da birlikte taşınmalı." : "o da birlikte taşınsın mı?"),
    [{ yazi: "İkisini birlikte taşı", is: cevap("tasi") }]
      .concat(kart ? [] : { yazi: "Para yerinde kalsın", tur: "ikincil", is: cevap("kalsin") }, { yazi: "Vazgeç", tur: "ikincil" }));
}

function hataGoster(m) { F.hata = m; panelTazele(); const h = document.querySelector(".panel .hata-yazi"); if (h) h.scrollIntoView({ block: "nearest" }); }
function kaydedildi() {
  F = null;
  panelKapat();
  ciz();
}

function havaleKaydet(tutar, iadeTasi) {
  if (F.kaynak === "baskasindan") return iadeKaydet(tutar);
  const kaynak = hesapBul(F.kaynak);
  if (!kaynak) return hataGoster("Paranın çıktığı hesabı seç.");
  if (!F.hedef) return hataGoster("Nereye gittiğini seç.");
  const ucret = F.ucretVar ? tutarOku(F.ucret) : 0;
  if (F.ucretVar && !(ucret > 0)) return hataGoster("Ücreti yaz ya da kutunun işaretini kaldır.");
  const baskasina = F.hedef === "baskasina";
  const hedef = baskasina ? null : hesapBul(F.hedef);
  if (!baskasina && !hedef) return hataGoster("Nereye gittiğini seç.");
  // Eski hali (düzenleme) bakiye hesaplarından çıkar
  const eskiHavale = F.havaleId ? D.havaleler.find(x => x.id === F.havaleId) : null;
  const eskiKayit = F.kayitId ? D.kayitlar.find(x => x.id === F.kayitId) : null;
  const eskiUcretId = (eskiHavale && eskiHavale.ucretKayitId) || (eskiKayit && eskiKayit.ucretKayitId);
  const eskiUcret = eskiUcretId ? (D.kayitlar.find(x => x.id === eskiUcretId) || {}).tutar || 0 : 0;
  const eskiCikis = (eskiHavale && eskiHavale.kaynak === kaynak.id ? eskiHavale.tutar : 0) + (eskiKayit && eskiKayit.hesapId === kaynak.id ? eskiKayit.tutar : 0) + (eskiUcretId ? eskiUcret : 0);
  const cikis = tutar + ucret;
  // Karttan para çıkışı (nakit avans) limiti aşamaz
  if (kartMi(kaynak) && kaynak.limit > 0 && kartDurumu(kaynak).kullanilan - eskiCikis + cikis > kaynak.limit + 0.001) return hataGoster("Limitiniz bu tutarı karşılamıyor, lütfen kontrol edin.");
  if (!onayli()) {
    if (!kartMi(kaynak) && F.tarih <= bugun() && bakiye(kaynak) + eskiCikis - cikis < 0) return uyar(kaynak.ad + " eksiye düşecek.");
    if (kartMi(hedef)) {
      const eskiGiris = eskiHavale && eskiHavale.hedef === hedef.id ? eskiHavale.tutar : 0;
      if (tutar > kartDurumu(hedef).kullanilan + eskiGiris + 0.001) return uyar("Kredi kartına fazladan para atıyorsunuz.");
    }
  }
  const not = F.not.trim();
  if (baskasina) {
    const iadeler = eskiHesaptakiIadeler(eskiKayit, kaynak.id);
    if (iadeler.length && !iadeTasi) return iadeTasimaSor(iadeler, eskiKayit, kaynak);
    const devam = kalem => {
      if (iadeTasi === "tasi") iadeler.forEach(x => { x.hesapId = kaynak.id; });
      const ana = eskiKayit || { id: uid() };
      Object.assign(ana, {
        tip: "gider", baskasina: true, kalemId: kalem.kalem.id, kalemAd: kalem.kalem.ad, grupId: kalem.grup.id, grupAd: kalem.grup.ad,
        hesapId: kaynak.id, tutar, tarih: F.tarih, saat: F.saat, not
      });
      if (!eskiKayit) D.kayitlar.push(ana);
      ucretYaz(ana, "bagliKayit", ucret, kaynak.id);
      yaz("sifir_sonHesap", kaynak.id);
      kaydet("kayitlar");
      kaydedildi();
    };
    const varsayilan = kalemBul(KALEM_BASKASINA);
    const es = kalemEsle(not);
    // Düzenlemede kalem zaten eşleşen kalemse tekrar sorma
    if (es && !(eskiKayit && eskiKayit.kalemId === es.kalem.id)) {
      return sor("“" + es.kalem.ad + "” kalemi var", "Bu havale o kaleme eklensin mi?", [
        { yazi: yonelme(es.kalem.ad) + " ekle", is: () => devam(es) },
        { yazi: "Başkasına havale olarak kalsın", tur: "ikincil", is: () => devam(varsayilan) }
      ]);
    }
    if (eskiKayit && eskiKayit.kalemId && kalemBul(eskiKayit.kalemId) && eskiKayit.kalemId !== KALEM_BASKASINA && es) return devam(kalemBul(eskiKayit.kalemId));
    return devam(varsayilan);
  }
  if (kaynak.id === hedef.id) return hataGoster("Aynı hesaba havale yapılamaz.");
  const t = eskiHavale || { id: uid() };
  Object.assign(t, { kaynak: kaynak.id, hedef: hedef.id, tutar, tarih: F.tarih, saat: F.saat, not });
  if (!eskiHavale) D.havaleler.push(t);
  ucretYaz(t, "bagliHavale", ucret, kaynak.id);
  yaz("sifir_sonHesap", kaynak.id);
  kaydet("havaleler", "kayitlar");
  kaydedildi();
}
// Havale ücreti: ayrı gider kaydı (Diğer › Havale ücreti), asıl kayda bağlı
function ucretYaz(ana, bagAlan, ucret, hesapId) {
  let uk = ana.ucretKayitId ? D.kayitlar.find(x => x.id === ana.ucretKayitId) : null;
  if (!(ucret > 0)) {
    if (uk) D.kayitlar = D.kayitlar.filter(x => x.id !== uk.id);
    delete ana.ucretKayitId;
    return;
  }
  const b = kalemBul(KALEM_HAVALE_UCRETI);
  if (!uk) { uk = { id: uid() }; D.kayitlar.push(uk); }
  Object.assign(uk, { tip: "gider", kalemId: b.kalem.id, kalemAd: b.kalem.ad, grupId: b.grup.id, grupAd: b.grup.ad, hesapId, tutar: ucret, tarih: ana.tarih, saat: ana.saat, not: "", [bagAlan]: ana.id });
  ana.ucretKayitId = uk.id;
}

// ---------- Sil (iki dokunuş) ----------
// Silinecek harcamaya bağlı iade / geri ödeme varsa ikinci dokunuştan önce ne olacağı yazar
function silinceIadeNotu() {
  const k = F.kayitId ? D.kayitlar.find(x => x.id === F.kayitId) : null;
  if (!k || k.tip !== "gider") return "";
  const idler = new Set(harcamaParcalari(k).map(x => x.id)), t = { iade: 0, geri: 0 };
  D.kayitlar.forEach(x => { if (x.tip === "iade" && idler.has(x.iadeKayitId)) t[x.magaza ? "iade" : "geri"] += x.tutar; });
  return [t.iade ? tlAcik(t.iade) + " iadesi de silinecek." : "", t.geri ? tlAcik(t.geri) + " geri ödeme hesapta kalacak." : ""].filter(Boolean).join(" ");
}
TIK["kayit-sil"] = () => {
  if (!F.silOnay) { F.silOnay = true; F.hata = ""; return panelTazele(); }
  if (F.havaleId) {
    const t = D.havaleler.find(x => x.id === F.havaleId);
    // Karta yapılan ödeme silinirse limit aşılmamalı
    const hedef = t && hesapBul(t.hedef);
    if (kartMi(hedef) && hedef.limit > 0 && kartDurumu(hedef).kullanilan + t.tutar > hedef.limit + 0.001) { F.silOnay = false; return hataGoster("Bu ödeme silinirse kart limiti aşılır."); }
    D.havaleler = D.havaleler.filter(x => x.id !== F.havaleId);
    if (t && t.ucretKayitId) D.kayitlar = D.kayitlar.filter(x => x.id !== t.ucretKayitId);
  } else {
    const k = D.kayitlar.find(x => x.id === F.kayitId);
    if (k) {
      const h = hesapBul(k.hesapId);
      if (k.tip === "gelir" && kartMi(h) && h.limit > 0 && kartDurumu(h).kullanilan + k.tutar > h.limit + 0.001) { F.silOnay = false; return hataGoster("Bu kayıt silinirse kart limiti aşılır."); }
      const silinecek = new Set([k.id]);
      if (k.taksitGrup) D.kayitlar.forEach(x => { if (x.taksitGrup === k.taksitGrup) silinecek.add(x.id); });
      if (k.ucretKayitId) silinecek.add(k.ucretKayitId);
      iadeGrubu(k).forEach(x => silinecek.add(x.id));
      // Harcama silinince mağaza iadesi de silinir (1.7: önceden kartta kalıp borcu düşük gösteriyordu). Arkadaştan gelen
      // geri ödeme gerçekten hesaba girdiği için kalır, sadece harcamayla bağı kalkar.
      D.kayitlar.forEach(x => {
        if (x.tip !== "iade" || !x.iadeKayitId || !silinecek.has(x.iadeKayitId)) return;
        if (x.magaza) silinecek.add(x.id); else x.iadeKayitId = null;
      });
      D.kayitlar = D.kayitlar.filter(x => !silinecek.has(x.id));
    }
  }
  kaydet("kayitlar", "havaleler");
  bildir("Silindi");
  kaydedildi();
};

// ---------- Başkasından gelen para ve iade ----------
// Paranın girebileceği hesaplar: kart dışı hesaplar + seçili harcamanın yapıldığı kart
function iadeHedefleri() {
  const bagli = F.geriOdeme ? D.kayitlar.find(k => k.id === F.iadeKayitId) : null;
  const kart = bagli && kartMi(hesapBul(bagli.hesapId)) ? bagli.hesapId : null;
  return tumHesaplar().filter(h => !kartMi(h) || h.id === kart);
}
// Geri ödemesi seçilebilecek harcamalar: son 90 gün, en yeni üstte, tamamı geri ödenmemiş olanlar
const GERI_ODEME_ADIM = 15;
function geriOdemeAdaylari() {
  const sinir = gunEkle(bugun(), -90);
  const goruldu = new Set();
  return D.kayitlar.filter(k => k.tip === "gider" && k.tarih >= sinir && k.tarih <= bugun() && !k.bagliHavale && !k.bagliKayit &&
    (k.id === F.iadeKayitId || iadeToplami(k.id, duzenlenenIadeler()) < harcamaToplami(k) - 0.004))
    .sort((a, b) => (b.tarih + (b.saat || "")).localeCompare(a.tarih + (a.saat || ""))).filter(k => k.id !== F.iadeKayitId)
    // Taksitli harcama listede bir kez görünür
    .filter(k => !k.taksitGrup || (!goruldu.has(k.taksitGrup) && goruldu.add(k.taksitGrup)));
}
// Arama: kalem, not ve hesap adı; tutar (1.250 / 1250,50); tarih (3 Aralık / 3.12.2026)
function geriOdemeUyar(k, n) {
  const [y, a, g] = k.tarih.split("-"), t = harcamaToplami(k);
  return [kalemAdi(k) + " " + (k.not || "") + " " + hesapAdi(k.hesapId), t.toFixed(2), uzunTarih(k.tarih, true), g + a + y, +g + a + y].some(m => araNormal(m).includes(n));
}
function geriOdemeListesi() {
  // Harcama seçilince sadece o kalır; seçim kalkınca liste geri gelir
  const secili = D.kayitlar.find(k => k.id === F.iadeKayitId);
  const sayi = secili ? 1 : geriOdemeAdaylari().length;
  if (!sayi) return '<div class="bilgi-yazi">Son 90 günde harcama yok.</div>';
  const ara = sayi > GERI_ODEME_ADIM ? '<div class="girdi">' + simge("ara", "#9AA3B2", 20) + '<input id="f-iadeAra" type="search" data-alan="iadeAra" aria-label="Harcama ara" placeholder="Not, tutar ya da tarih ara" value="' + esc(F.iadeAra || "") + '" autocomplete="off"></div>' : "";
  return '<div class="alan"><div class="etiket">' + (F.magaza ? "İade edilen harcama" : secili ? "Seçilen harcama · değiştirmek için dokun" : "Hangi harcama") + "</div>" + ara +
    '<div id="iade-liste" class="yigin" style="gap:10px">' + geriOdemeSatirlari() + "</div></div>";
}
// İlk 15 harcama, gerisi "daha göster" ile (1.9.9: önceden 15'ten eskisi seçilemiyordu)
function geriOdemeSatirlari() {
  const secilen = D.kayitlar.find(k => k.id === F.iadeKayitId), n = normal(F.iadeAra), sinir = F.iadeSinir || GERI_ODEME_ADIM;
  const hepsi = secilen ? [secilen] : geriOdemeAdaylari().filter(k => !n || geriOdemeUyar(k, n));
  if (!hepsi.length) return '<div class="bilgi-yazi">Son 90 günde aramana uyan harcama bulunamadı.</div>';
  const kalan = hepsi.length - sinir;
  return '<div class="kutu" role="radiogroup">' + hepsi.slice(0, sinir).map(k => {
    const ad = k.baskasina && k.not && k.kalemId === KALEM_BASKASINA ? k.not : kalemAdi(k);
    const geri = iadeToplami(k.id, duzenlenenIadeler());
    const secili = F.iadeKayitId === k.id;
    return '<button type="button" role="radio" aria-checked="' + secili + '" class="satir" data-is="kayit-iade-sec" data-id="' + k.id + '">' + radyo(secili) +
      '<span class="ana"><b>' + esc(ad) + "</b><small>" + esc(kisaTarih(k.tarih) + " · " + hesapAdi(k.hesapId) + (k.taksitGrup ? " · " + k.taksitSayisi + " taksit" : "") + (geri ? " · " + tl(geri) + " geri ödendi" : "") + (k.not && !k.baskasina ? " · " + k.not : "")) +
      '</small></span><span class="tutar">' + tl(harcamaToplami(k)) + "</span></button>";
  }).join("") + "</div>" + (kalan > 0 ? '<button type="button" class="ekle-dugme" data-is="kayit-iade-daha">' + Math.min(kalan, GERI_ODEME_ADIM) + " harcama daha göster</button>" : "");
}
// Taksitli iadenin bütün parçaları (bölünmemişse sadece kendisi)
function iadeGrubu(k) {
  if (!k || k.tip !== "iade") return [];
  return k.iadeGrup ? D.kayitlar.filter(x => x.tip === "iade" && x.iadeGrup === k.iadeGrup) : [k];
}
// Düzenlenen iadenin (grubuyla) kayıt kimlikleri
function duzenlenenIadeler() {
  const k = F.kayitId ? kayitBul(F.kayitId) : null;
  return new Set(iadeGrubu(k).map(x => x.id));
}
// Mağaza iadesi taksitli harcamanın kendi kartına giriyorsa taksitler (sırayla), değilse null
function iadeBolunur() {
  if (!F || !F.magaza || !F.geriOdeme) return null;
  const h = D.kayitlar.find(k => k.id === F.iadeKayitId);
  if (!h || !h.taksitGrup || F.hedef !== h.hesapId || !kartMi(hesapBul(h.hesapId))) return null;
  const l = harcamaParcalari(h).sort((a, b) => (a.taksitNo || 0) - (b.taksitNo || 0) || a.tarih.localeCompare(b.tarih));
  return l.length > 1 ? l : null;
}
function iadeKaydet(tutar) {
  const hedef = hesapBul(F.hedef);
  if (!hedef || !iadeHedefleri().some(h => h.id === hedef.id)) return hataGoster("Paranın girdiği hesabı seç.");
  let bagli = null;
  if (F.geriOdeme) {
    bagli = D.kayitlar.find(k => k.id === F.iadeKayitId);
    if (!bagli) return hataGoster(F.magaza ? "İade edilen harcama bulunamadı." : "Geri ödenen harcamayı seç.");
    const kalan = y2(harcamaToplami(bagli) - iadeToplami(bagli.id, duzenlenenIadeler()));
    if (tutar > kalan + 0.004) return hataGoster((F.magaza ? "İade" : "Geri ödeme") + ", harcamanın kalan tutarından (" + tlAcik(kalan) + ") fazla olamaz.");
  }
  // Düzenlenen grup önce kaldırılır, sonra yeniden yazılır
  const eskiler = duzenlenenIadeler();
  const parcalar = iadeBolunur();
  if (parcalar) {
    D.kayitlar = D.kayitlar.filter(x => !eskiler.has(x.id));
    const grupId = uid(), n = parcalar.length, pay = Math.floor(tutar / n * 100) / 100;
    parcalar.forEach((p, i) => D.kayitlar.push({
      id: i === 0 && F.kayitId ? F.kayitId : uid(), tip: "iade", magaza: true, kalemId: null, kalemAd: "İade", grupId: "", grupAd: "",
      hesapId: hedef.id, tutar: i === n - 1 ? y2(tutar - pay * (n - 1)) : pay, tarih: p.tarih > F.tarih ? p.tarih : F.tarih, saat: p.tarih > F.tarih ? "" : F.saat,
      not: F.not.trim(), iadeKayitId: p.id, iadeGrup: grupId, iadeTaksit: p.taksitNo || i + 1
    }));
    kaydet("kayitlar");
    return kaydedildi();
  }
  if (eskiler.size > 1) D.kayitlar = D.kayitlar.filter(x => x.id === F.kayitId || !eskiler.has(x.id));
  const k = F.kayitId ? D.kayitlar.find(x => x.id === F.kayitId) : { id: uid() };
  delete k.iadeGrup; delete k.iadeTaksit;
  if (F.magaza) k.magaza = true; else delete k.magaza;
  Object.assign(k, { tip: "iade", kalemId: null, kalemAd: iadeAdi(k), grupId: "", grupAd: "", hesapId: hedef.id, tutar, tarih: F.tarih, saat: F.saat, not: F.not.trim(), iadeKayitId: bagli ? bagli.id : null });
  if (!F.kayitId) D.kayitlar.push(k);
  kaydet("kayitlar");
  kaydedildi();
}
