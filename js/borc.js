// =====================================================
// GÜNCEL KUR + BORÇ / KREDİ
// Kur: Euro, Dolar, gram altın internetten (fawazahmed0 currency-api), 6 saatten eskiyse yenilenir,
// internet yoksa son alınan kur kullanılır. 24 ayar gram = ons / 31,1034768; 22 ayar = 24 ayar × 22/24 (yaklaşık).
// Borç: birimi olur (TL, Euro, Dolar, gram altın); para bir hesaba girdiyse giriş, ödemeler hesaptan çıkar.
// Kredi (sadece TL): taksit × sayı = toplam geri ödeme; taksit planı her ay / N günde bir.
// Faiz ve masraf gider sayılmaz, sadece kredi ayrıntısında bilgi.
// =====================================================

// ---------- Kur ----------
let _kurAliniyor = false;
async function kurYenile(zorla) {
  const k = D.kurlar;
  if (_kurAliniyor) return;
  if (!zorla && k && Date.now() - (k.alindi || 0) < 6 * 3600 * 1000) return;
  _kurAliniyor = true;
  const adresler = ["https://latest.currency-api.pages.dev/v1/currencies/try.json",
    "https://cdn.jsdelivr.net/npm/@fawazahmed0/currency-api@latest/v1/currencies/try.json"];
  const sonuclar = await Promise.all(adresler.map(a => fetch(a, { cache: "no-store" }).then(r => r.ok ? r.json() : null).catch(() => null)));
  _kurAliniyor = false;
  const iyi = sonuclar.filter(s => s && s.try && s.try.eur).sort((a, b) => (b.date || "").localeCompare(a.date || ""))[0];
  if (!iyi) { if (zorla) bildir("Kur alınamadı. İnternet bağlantısını kontrol et."); return; }
  const r = iyi.try, ons = r.xau ? 1 / r.xau : 0;
  const g24 = ons / 31.1034768;
  D.kurlar = { EUR: y2(1 / r.eur), USD: y2(1 / r.usd), ALTIN24: y2(g24), ALTIN22: y2(g24 * 22 / 24), tarih: iyi.date, alindi: Date.now() };
  kaydet("kurlar");
  ciz();
}
// Kur satırı (borç ve birikim sayfasında): kullanılan birimlerin kuru + Yenile
function kurSatiri(birimler) {
  const k = D.kurlar;
  const l = [...new Set(birimler)].filter(b => b !== "TL");
  if (!l.length) return "";
  const metin = k ? l.map(b => (b === "EUR" ? "Euro" : b === "USD" ? "Dolar" : b === "ALTIN22" ? "22 ayar" : "Gram altın") + " " + tlAcik(k[b])).join(" · ") +
    " · " + new Date(k.alindi).toLocaleTimeString("tr-TR", { hour: "2-digit", minute: "2-digit" }) : "Güncel kur henüz alınamadı";
  return '<div style="display:flex;align-items:center;gap:8px;padding:0 4px"><div class="bilgi-yazi say" style="flex:1">' + esc(metin) + '</div><button type="button" class="kucuk-dugme mavi" data-is="kur-yenile">Yenile</button></div>';
}
TIK["kur-yenile"] = () => { bildir("Kur alınıyor…"); kurYenile(true); };

// ---------- Borç hesapları ----------
const borcOdenen = b => y2(b.odemeler.reduce((t, o) => t + o.miktar, 0));
const borcKalan = b => Math.max(0, y2(b.toplam - borcOdenen(b)));
const borcKapali = b => borcKalan(b) <= 0.004;
// Kredinin taksit tarihleri
function krediTarihleri(b) {
  const l = [], p = b.plan || { siklik: "ay", aralik: 1, baslangic: bugun() };
  for (let i = 0; i < b.taksitSayisi; i++) {
    if (p.siklik === "gun") l.push(gunEkle(p.baslangic, i * (p.aralik || 30)));
    else l.push(ayaGunKoy(ayKaydir(p.baslangic.slice(0, 7), i * (p.aralik || 1)), +p.baslangic.slice(8, 10)));
  }
  return l;
}
// Kredi durumu: hangi taksitler ödendi, ödenmemiş (günü geçmiş) taksitler, sonraki taksit
function krediDurumu(b) {
  const tarihler = krediTarihleri(b);
  // Taksit, ona yapılan ödemeler taksit tutarını bulunca ödenmiş sayılır (1.8: önceden 1 ₺ ödense de ödenmiş görünüyordu)
  const odenen = {};
  b.odemeler.forEach(o => { if (o.taksitTarihi) odenen[o.taksitTarihi] = y2((odenen[o.taksitTarihi] || 0) + o.miktar); });
  const eksik = t => Math.min(Math.max(0, y2(b.taksit - (odenen[t] || 0))), borcKalan(b));
  const kapali = borcKapali(b);
  const bg = bugun();
  const acik = tarihler.filter(t => y2(b.taksit - (odenen[t] || 0)) > 0.004);
  return {
    tarihler, eksik, kismi: t => odenen[t] > 0 && odenen[t] < b.taksit - 0.004, // eksik(t): o taksitten kalan
    odenenSayi: tarihler.length - acik.length,
    odenmemis: kapali ? [] : acik.filter(t => t <= bg),
    sonraki: kapali ? null : acik[0] || null,
    acik: kapali ? [] : acik
  };
}
// Otomatik taksit ödemesi (Ayarlar › Hesap ve borç ayarları › Otomatik öde)
function otoTaksitleriOde() {
  if (D.ayarlar.krediOdeme !== "oto") return;
  const bg = bugun();
  let degisti = false;
  D.borclar.forEach(b => {
    if (b.tur !== "kredi" || !b.odemeHesapId || !hesapBul(b.odemeHesapId)) return;
    const d = krediDurumu(b);
    d.acik.forEach(t => {
      if (t > bg || (b.otoSon && t <= b.otoSon) || borcKapali(b)) return;
      b.odemeler.push({ id: uid(), tarih: t, miktar: d.eksik(t), hesapId: b.odemeHesapId, taksitTarihi: t, oto: true });
      degisti = true;
    });
    if (b.otoSon !== bg) { b.otoSon = bg; degisti = true; }
  });
  if (degisti) kaydet("borclar");
}

// ---------- Borç sekmesi ----------
EKRANLAR.borc = function () {
  if (D.borclar.some(b => b.birim !== "TL")) kurYenile();
  const acik = D.borclar.filter(b => !borcKapali(b)), kapali = D.borclar.filter(borcKapali);
  let toplam = 0, eksikKur = false;
  acik.forEach(b => { const t = tlKarsilik(b.birim, borcKalan(b)); if (t === null) eksikKur = true; else toplam += t; });
  let html = '<div class="yigin">' +
    '<div class="kutu kutu-ic"><div class="soluk" style="font-size:13px">Kalan borç</div><div class="buyuk-tutar">' + (eksikKur ? "≈ " : "") + tl(toplam) + "</div></div>";
  html += kurSatiri(acik.map(b => b.birim));
  if (!D.borclar.length) html += '<div class="kutu bos-durum">Henüz borç yok. + ile borç ya da kredi ekleyebilirsin.</div>';
  const kartHtml = b => {
    const kalan = borcKalan(b);
    let alt, sag = "";
    if (b.tur === "kredi") {
      const d = krediDurumu(b);
      alt = borcKapali(b) ? "✓ Kapatıldı" : d.odenenSayi + "/" + b.taksitSayisi + " taksit ödendi" + (d.sonraki ? " · Sonraki " + kisaTarih(d.sonraki) + " · " + tl(d.eksik(d.sonraki)) : "");
      if (d.odenmemis.length) sag = '<div class="uyari-renk" style="font-size:13px;font-weight:600;display:flex;align-items:center;gap:6px;margin-top:6px">' + simge("uyari", "#F2A65A", 16) + "Ödenmemiş taksit</div>";
    } else {
      alt = borcKapali(b) ? "✓ Kapatıldı" : birimli(b.birim, b.toplam) + "’nin " + birimli(b.birim, borcOdenen(b)) + "’si ödendi";
      if (b.birim !== "TL" && !borcKapali(b)) { const t = tlKarsilik(b.birim, kalan); if (t !== null) alt += " · ≈ " + tl(t); }
    }
    const oran = b.toplam > 0 ? Math.min(1, borcOdenen(b) / b.toplam) : 0;
    return '<button type="button" class="kutu kutu-ic" style="text-align:left;width:100%;display:block" data-is="borc-ac" data-id="' + b.id + '">' +
      '<div style="display:flex;align-items:baseline;gap:8px"><div style="flex:1;min-width:0"><div class="soluk" style="font-size:12px;font-weight:600">' + (b.tur === "kredi" ? "Kredi" : esc(birimAdi(b.birim))) + "</div>" +
      '<div style="font-size:17px;font-weight:600;margin-top:2px">' + esc(b.ad) + '</div></div><div class="say" style="font-size:17px;font-weight:700">' + (borcKapali(b) ? "" : birimli(b.birim, kalan)) + "</div></div>" +
      (borcKapali(b) ? "" : '<div class="ilerleme" style="margin:12px 0 8px"><div style="width:' + oran * 100 + '%"></div></div>') +
      '<div class="soluk" style="font-size:13px;margin-top:' + (borcKapali(b) ? 6 : 0) + 'px">' + esc(alt) + "</div>" + sag + "</button>";
  };
  html += acik.map(kartHtml).join("");
  if (kapali.length) html += '<div class="bolum"><div class="bolum-baslik"><span>Kapatılanlar</span></div><div class="yigin" style="gap:10px;opacity:.7">' + kapali.map(kartHtml).join("") + "</div></div>";
  return html + "</div>";
};
TIK["borc-ac"] = el => altSayfaAc({ tip: "borc", id: el.dataset.id });

// ---------- Borç ayrıntısı ----------
ALT_SAYFALAR.borc = function (s) {
  const b = D.borclar.find(x => x.id === s.id);
  if (!b) return { baslik: "Borç", govde: "" };
  const kalan = borcKalan(b), kapali = borcKapali(b);
  let html = '<div class="yigin"><div class="kutu kutu-ic"><div class="soluk" style="font-size:13px">Kalan</div><div class="buyuk-tutar' + (kapali ? " gelir-renk" : "") + '">' + (kapali ? "Kapatıldı" : birimli(b.birim, kalan)) + "</div>";
  if (b.birim !== "TL" && !kapali) { const t = tlKarsilik(b.birim, kalan); if (t !== null) html += '<div class="soluk say" style="font-size:13px">≈ ' + tl(t) + "</div>"; }
  if (!kapali) html += '<div class="ilerleme" style="margin-top:12px"><div style="width:' + Math.min(100, borcOdenen(b) / b.toplam * 100) + '%"></div></div>';
  let d = null;
  if (b.tur === "kredi") {
    d = krediDurumu(b);
    html += '<div class="bilgi-izgara" style="margin-top:14px"><div><small>Ödenen</small><b>' + d.odenenSayi + "/" + b.taksitSayisi + " taksit</b></div><div><small>Taksit</small><b>" + tl(b.taksit) + "</b></div>" +
      (d.sonraki ? "<div><small>Sonraki</small><b>" + kisaTarih(d.sonraki) + "</b></div>" : "") + "<div><small>Sıklık</small><b>" + siklikYazi(b.plan) + "</b></div></div>";
  }
  html += "</div>";
  if (d && d.odenmemis.length) html += '<div class="kutu kutu-ic uyari-renk" style="display:flex;gap:10px;align-items:center">' + simge("uyari", "#F2A65A", 20) + "<span>" + d.odenmemis.length + " taksit ödenmedi: " + d.odenmemis.map(t => kisaTarih(t) + (d.kismi(t) ? " (" + tl(d.eksik(t)) + " eksik)" : "")).join(", ") + "</span></div>";
  // Bilgiler
  const bilgi = [];
  if (b.tur === "kredi") {
    bilgi.push(["Çekilen tutar", tl(b.cekilen || 0)]);
    if (b.girisHesapId) bilgi.push(["Paranın girdiği hesap", hesapAdi(b.girisHesapId)]);
    bilgi.push(["Toplam geri ödeme", tl(b.toplam)]);
    if (b.cekilen > 0) bilgi.push(["Faiz ve masraf", tl(Math.max(0, b.toplam - b.cekilen))]);
  } else {
    bilgi.push(["Toplam", birimli(b.birim, b.toplam)]);
    if (b.girisHesapId) bilgi.push(["Paranın girdiği hesap", hesapAdi(b.girisHesapId) + " · " + tl(b.girisMiktar)]);
  }
  if (b.odemeHesapId) bilgi.push(["Ödeme hesabı", hesapAdi(b.odemeHesapId)]);
  if (b.not) bilgi.push(["Not", b.not]);
  html += '<div class="bolum"><div class="bolum-baslik"><span>Bilgiler</span></div><div class="kutu">' + bilgi.map(([a, v]) => '<div class="satir"><span class="ana" style="flex:1 0 auto"><small style="font-size:14px">' + esc(a) + '</small></span><span class="tutar" style="font-weight:500;white-space:normal;text-align:right">' + esc(v) + "</span></div>").join("") + "</div></div>";
  // Ödemeler
  const od = b.odemeler.slice().sort((x, y) => (y.taksitTarihi || y.tarih).localeCompare(x.taksitTarihi || x.tarih));
  if (od.length) html += '<div class="bolum"><div class="bolum-baslik"><span>Ödemeler</span></div><div class="kutu">' + od.map(o => {
    let ad = o.kapama ? "Borç kapatıldı" : o.onceden ? "Önceden ödendi" : b.tur === "kredi" && o.taksitTarihi ? (d.tarihler.indexOf(o.taksitTarihi) + 1) + "/" + b.taksitSayisi + " taksit" : "Ödeme";
    let alt = uzunTarih(o.tarih) + (o.hesapId ? " · " + hesapAdi(o.hesapId) : o.kapama || o.onceden ? "" : " · Hesaptan değil") + (o.oto ? " · otomatik" : "") + (o.tlTutar && b.birim !== "TL" ? " · " + tl(o.tlTutar) : "");
    return satirHtml(ad, alt, null, 'data-is="borc-odeme-sil" data-borc="' + b.id + '" data-id="' + o.id + '"', false, 0).replace(tl(0), esc(birimli(b.birim, o.miktar)));
  }).join("") + "</div></div>";
  html += "</div>";
  let alt = "";
  if (!kapali) {
    alt = b.tur === "kredi"
      ? '<button type="button" class="dugme" data-is="borc-ode" data-id="' + b.id + '"><span>Taksit öde</span><small>' + tl(d.eksik(d.sonraki)) + "</small></button>"
      : '<button type="button" class="dugme" data-is="borc-ode" data-id="' + b.id + '">Ödeme yap</button>';
    alt += '<button type="button" class="dugme ikincil" data-is="borc-kapat" data-id="' + b.id + '"><span>Borcu kapat</span><small style="color:var(--soluk)">' + esc(birimli(b.birim, kalan)) + "</small></button>";
  }
  return {
    baslik: b.ad, govde: html, sabitAlt: alt,
    sag: '<button type="button" class="ikon-dugme" data-is="borc-duzenle" data-id="' + b.id + '" aria-label="Düzenle">' + simge("duzenle", "#F2F4F7") + "</button>"
  };
};
function siklikYazi(p) {
  if (!p) return "Her ay";
  if (p.siklik === "gun") return p.aralik + " günde bir";
  return p.aralik > 1 ? p.aralik + " ayda bir" : "Her ay";
}

// Ödeme silme
TIK["borc-odeme-sil"] = el => {
  const b = D.borclar.find(x => x.id === el.dataset.borc);
  const o = b && b.odemeler.find(x => x.id === el.dataset.id);
  if (!o) return;
  sor("Ödeme silinsin mi?", o.hesapId ? hesapAdi(o.hesapId) + " hesabına geri döner." : "", [
    { yazi: "Sil", tur: "tehlike", is: () => { b.odemeler = b.odemeler.filter(x => x.id !== o.id); kaydet("borclar"); ciz(); } },
    { yazi: "Vazgeç", tur: "ikincil" }
  ]);
};

// Borcu kapat / tamamen sil
TIK["borc-kapat"] = el => {
  const b = D.borclar.find(x => x.id === el.dataset.id);
  const kalan = borcKalan(b);
  sor("Borç ne olsun?", "", [
    { yazi: "Borcu kapat (kalan " + birimli(b.birim, kalan, true) + ")", is: () => { b.odemeler.push({ id: uid(), tarih: bugun(), miktar: kalan, kapama: true }); kaydet("borclar"); ciz(); bildir("Borç kapatıldı"); } },
    { yazi: "Tamamen sil", tur: "tehlike", is: () => borcTamamenSil(b) },
    { yazi: "Vazgeç", tur: "ikincil" }
  ]);
};
function borcTamamenSil(b) {
  const n = b.odemeler.filter(o => o.hesapId).length + (b.girisHesapId ? 1 : 0);
  sor("Borç tamamen silinsin mi?", n ? n + " hesap hareketi geri alınacak." : "", [
    { yazi: "Sil", tur: "tehlike", is: () => { D.borclar = D.borclar.filter(x => x.id !== b.id); kaydet("borclar"); UI.yigin = []; ciz(true); bildir("Silindi"); } },
    { yazi: "Vazgeç", tur: "ikincil" }
  ]);
}

// ---------- Ödeme paneli ----------
let BO = null;
TIK["borc-ode"] = el => {
  const b = D.borclar.find(x => x.id === el.dataset.id);
  const d = b.tur === "kredi" ? krediDurumu(b) : null;
  const t = d ? (el.dataset.t && d.acik.includes(el.dataset.t) ? el.dataset.t : d.acik[0]) : null;
  BO = {
    b, taksitTarihi: t, tutar: d ? kutuyaYaz(d.eksik(t)) : "",
    hesapId: b.odemeHesapId || (tumHesaplar().find(h => !kartMi(h)) || {}).id || "yok",
    tarih: bugun(), tl: "", kur: D.kurlar && b.birim !== "TL" ? kutuyaYaz(D.kurlar[b.birim]) : "", hata: ""
  };
  panelAc(borcOdemePaneli);
};
function borcOdemePaneli() {
  const b = BO.b;
  let g = "";
  if (b.tur === "kredi") {
    const d = krediDurumu(b);
    g += cipSatiri("Hangi taksit", d.acik.slice(0, 12).map(t => cip((d.tarihler.indexOf(t) + 1) + "/" + b.taksitSayisi + " · " + kisaTarih(t), BO.taksitTarihi === t, 'data-is="bo-taksit" data-t="' + t + '"')).join(""));
    if (d.kismi(BO.taksitTarihi)) g += '<div class="bilgi-yazi">Bu taksidin bir kısmı ödendi, kalan ' + tl(d.eksik(BO.taksitTarihi)) + "</div>";
  }
  g += '<div class="alan"><label for="bo-tutar">Tutar</label><div class="girdi buyuk"><input id="bo-tutar" data-bo="tutar" inputmode="decimal" placeholder="0" value="' + esc(BO.tutar) + '" autocomplete="off"><span class="birim">' + (b.birim === "TL" ? "₺" : b.birim === "EUR" ? "€" : b.birim === "USD" ? "$" : "gr") + "</span></div></div>";
  g += cipSatiri("Hesap", hesapCipleri(BO.hesapId, "bo-hesap") + (b.tur === "kredi" ? "" : cip("Hesaptan değil", BO.hesapId === "yok", 'data-is="bo-hesap" data-id="yok"')));
  if (b.birim !== "TL" && BO.hesapId !== "yok") {
    g += '<div class="yan-yana"><div class="alan"><label for="bo-tl">TL tutarı</label><div class="girdi"><input id="bo-tl" data-bo="tl" inputmode="decimal" value="' + esc(BO.tl) + '" placeholder="0"></div></div>' +
      '<div class="alan"><label for="bo-kur">Kur</label><div class="girdi"><input id="bo-kur" data-bo="kur" inputmode="decimal" value="' + esc(BO.kur) + '" placeholder="0"></div></div></div>';
  }
  g += '<div class="alan"><label for="bo-tarih">Tarih</label><div class="girdi"><input id="bo-tarih" type="date" data-bo="tarih" value="' + esc(BO.tarih) + '"></div></div>';
  if (BO.hata) g += '<div class="hata-yazi" role="alert">' + esc(BO.hata) + "</div>";
  return {
    baslik: b.tur === "kredi" ? "Taksit öde" : "Ödeme yap", altBaslik: b.ad, govde: g,
    ayak: '<button type="button" class="dugme" data-is="bo-kaydet">Kaydet</button>',
    sonra: k => k.querySelectorAll("[data-bo]").forEach(i => i.addEventListener("input", () => {
      BO[i.dataset.bo] = i.value;
      // Döviz/altın: TL yazılınca miktar = TL / kur; miktar yazılınca TL = miktar × kur
      if (b.birim !== "TL" && BO.hesapId !== "yok") {
        const kur = tutarOku(BO.kur);
        if ((i.dataset.bo === "tl" || i.dataset.bo === "kur") && kur > 0 && tutarOku(BO.tl) > 0) { BO.tutar = kutuyaYaz(tutarOku(BO.tl) / kur); $("bo-tutar").value = BO.tutar; }
        if (i.dataset.bo === "tutar" && kur > 0) { BO.tl = kutuyaYaz(tutarOku(BO.tutar) * kur); const e = $("bo-tl"); if (e) e.value = BO.tl; }
      }
    }))
  };
}
TIK["bo-taksit"] = el => {
  const d = krediDurumu(BO.b);
  // Tutar elle değiştirilmediyse yeni taksidin kalanı yazılır
  if (tutarOku(BO.tutar) === d.eksik(BO.taksitTarihi)) BO.tutar = kutuyaYaz(d.eksik(el.dataset.t));
  BO.taksitTarihi = el.dataset.t; panelTazele();
};
TIK["bo-hesap"] = el => { BO.hesapId = el.dataset.id; panelTazele(); };
TIK["bo-kaydet"] = () => {
  const b = BO.b, miktar = tutarOku(BO.tutar);
  const hata = m => { BO.hata = m; panelTazele(); };
  if (!(miktar > 0)) return hata("Tutarı yaz.");
  if (miktar > borcKalan(b) + 0.004) return hata("Ödeme kalan borçtan fazla olamaz.");
  const o = { id: uid(), tarih: BO.tarih || bugun(), miktar };
  if (BO.hesapId !== "yok") {
    const h = hesapBul(BO.hesapId);
    const tlm = b.birim === "TL" ? miktar : tutarOku(BO.tl);
    if (b.birim !== "TL" && !(tlm > 0)) return hata("TL tutarını yaz.");
    if (kartMi(h) && h.limit > 0 && kartDurumu(h).kullanilan + tlm > h.limit + 0.001) return hata("Limitiniz bu tutarı karşılamıyor, lütfen kontrol edin.");
    o.hesapId = h.id;
    if (b.birim !== "TL") { o.tlTutar = tlm; o.kur = tutarOku(BO.kur); }
  }
  if (b.tur === "kredi") { if (!BO.taksitTarihi) return hata("Taksiti seç."); o.taksitTarihi = BO.taksitTarihi; }
  b.odemeler.push(o);
  kaydet("borclar");
  BO = null; panelKapat(); ciz();
};

// ---------- Yeni borç / kredi, düzenle ----------
let BF = null;
function borcYeni() {
  BF = { yeni: true, tur: "borc", ad: "", birim: "TL", toplam: "", girdi: false, girisHesapId: (tumHesaplar().find(h => !kartMi(h)) || {}).id, girisMiktar: "", girisTarih: bugun(),
    odemeHesapId: (tumHesaplar().find(h => !kartMi(h)) || {}).id, not: "", cekilen: "", taksit: "", taksitSayisi: "", ilk: ayaGunKoy(ayKaydir(bugun().slice(0, 7), 1), +bugun().slice(8, 10)),
    siklik: "ay1", gunSayisi: "", onceden: "", hata: "" };
  panelAc(borcFormu);
}
TIK["borc-duzenle"] = el => {
  const b = D.borclar.find(x => x.id === el.dataset.id);
  BF = { yeni: false, id: b.id, tur: b.tur, ad: b.ad, birim: b.birim, toplam: kutuyaYaz(b.toplam), girdi: !!b.girisHesapId, girisHesapId: b.girisHesapId || (tumHesaplar()[0] || {}).id,
    girisMiktar: kutuyaYaz(b.girisMiktar || 0), girisTarih: b.girisTarih || bugun(), odemeHesapId: b.odemeHesapId || "", not: b.not || "",
    cekilen: kutuyaYaz(b.cekilen || 0), taksit: kutuyaYaz(b.taksit || 0), taksitSayisi: b.taksitSayisi ? String(b.taksitSayisi) : "",
    ilk: b.plan ? b.plan.baslangic : bugun(), siklik: b.plan ? (b.plan.siklik === "gun" ? ([28, 30].includes(b.plan.aralik) ? "gun" + b.plan.aralik : "gunN") : b.plan.aralik > 1 ? "ayN" : "ay1") : "ay1", aySayisi: b.plan && b.plan.siklik !== "gun" ? b.plan.aralik : 1,
    gunSayisi: b.plan && b.plan.siklik === "gun" ? String(b.plan.aralik) : "", onceden: "", hata: "" };
  panelAc(borcFormu);
};
function borcFormu() {
  const kredi = BF.tur === "kredi";
  const alan = (et, a, ek, birim) => '<div class="alan"><label for="bf-' + a + '">' + et + '</label><div class="girdi"><input id="bf-' + a + '" data-bf="' + a + '" value="' + esc(BF[a]) + '" ' + (ek || "") + ">" + (birim ? '<span class="birim" style="font-size:17px">' + birim + "</span>" : "") + "</div></div>";
  let g = "";
  if (BF.yeni) g += '<div class="segment">' + [["borc", "Borç"], ["kredi", "Kredi"]].map(([id, ad]) => '<button type="button" data-is="bf-tur" data-tur="' + id + '" class="' + (BF.tur === id ? "secili" : "") + '">' + ad + "</button>").join("") + "</div>";
  g += alan("Ad", "ad", 'autocomplete="off" placeholder="' + (kredi ? "Örn. İhtiyaç kredisi" : "Örn. Arkadaş borcu") + '"');
  const hesapSecici = (baslik, alanAd, eylem, bos) => cipSatiri(baslik, (bos ? cip(bos, !BF[alanAd], 'data-is="' + eylem + '" data-id=""') : "") +
    tumHesaplar().filter(h => !kartMi(h)).map(h => cip(esc(h.ad), BF[alanAd] === h.id, 'data-is="' + eylem + '" data-id="' + h.id + '"')).join(""));
  if (!kredi) {
    if (BF.yeni) g += cipSatiri("Birim", BIRIMLER.map(([id, ad]) => cip(ad, BF.birim === id, 'data-is="bf-birim" data-id="' + id + '"')).join(""));
    const bs = BF.birim === "TL" ? "₺" : BF.birim === "EUR" ? "€" : BF.birim === "USD" ? "$" : "gr";
    g += alan("Toplam borç", "toplam", 'inputmode="decimal" placeholder="0"', bs);
    g += '<label class="onay-kutusu"><input type="checkbox" data-is="bf-girdi"' + (BF.girdi ? " checked" : "") + '><span class="kare" aria-hidden="true"></span><span>Para bir hesaba girdi mi?</span></label>';
    if (BF.girdi) {
      g += hesapSecici("Paranın girdiği hesap", "girisHesapId", "bf-giris");
      g += '<div class="yan-yana">' + alan(BF.birim === "TL" ? "Giren tutar" : "Giren TL tutarı", "girisMiktar", 'inputmode="decimal" placeholder="' + (BF.birim === "TL" ? "Toplamla aynı" : "0") + '"', "₺") +
        '<div class="alan"><label for="bf-girisTarih">Tarih</label><div class="girdi"><input id="bf-girisTarih" type="date" data-bf="girisTarih" value="' + esc(BF.girisTarih) + '"></div></div></div>';
    }
    g += hesapSecici("Ödemeler hangi hesaptan", "odemeHesapId", "bf-odeme", "Her seferinde seç");
  } else {
    g += '<div class="yan-yana">' + alan("Çekilen tutar", "cekilen", 'inputmode="decimal" placeholder="0"', "₺") +
      '<div class="alan"><label for="bf-girisTarih">Giriş tarihi</label><div class="girdi"><input id="bf-girisTarih" type="date" data-bf="girisTarih" value="' + esc(BF.girisTarih) + '"></div></div></div>';
    g += hesapSecici("Paranın girdiği hesap", "girisHesapId", "bf-giris", "Hiçbiri");
    g += '<div class="yan-yana">' + alan("Taksit tutarı", "taksit", 'inputmode="decimal" placeholder="0"', "₺") + alan("Taksit sayısı", "taksitSayisi", 'inputmode="numeric" placeholder="0"') + "</div>";
    const top = tutarOku(BF.taksit) * (parseInt(BF.taksitSayisi, 10) || 0);
    g += '<div class="bilgi-yazi" id="bf-toplam">Toplam geri ödeme <b class="say" style="color:var(--yazi)">' + tlAcik(top) + "</b></div>";
    g += '<div class="alan"><label for="bf-ilk">İlk taksit tarihi</label><div class="girdi"><input id="bf-ilk" type="date" data-bf="ilk" value="' + esc(BF.ilk) + '"></div></div>';
    g += cipSatiri("Sıklık", [["ay1", "Her ay"], ...(BF.aySayisi > 1 ? [["ayN", BF.aySayisi + " ayda bir"]] : []), ["gun28", "28 günde bir"], ["gun30", "30 günde bir"], ["gunN", "Gün sayısı…"]].map(([id, ad]) => cip(ad, BF.siklik === id, 'data-is="bf-siklik" data-id="' + id + '"')).join(""));
    if (BF.siklik === "gunN") g += alan("Kaç günde bir", "gunSayisi", 'inputmode="numeric" placeholder="Örn. 45"');
    if (BF.yeni) g += alan("Daha önce ödenen taksit sayısı", "onceden", 'inputmode="numeric" placeholder="0"');
    g += hesapSecici("Taksit ödeme hesabı", "odemeHesapId", "bf-odeme");
  }
  g += alan("Not", "not", 'autocomplete="off" placeholder="İsteğe bağlı"');
  if (BF.hata) g += '<div class="hata-yazi" role="alert">' + esc(BF.hata) + "</div>";
  return {
    baslik: BF.yeni ? "Yeni borç" : "Borcu düzenle", govde: g, uzun: true,
    ayak: '<button type="button" class="dugme" data-is="bf-kaydet">Kaydet</button>',
    sonra: k => k.querySelectorAll("[data-bf]").forEach(i => i.addEventListener("input", () => {
      BF[i.dataset.bf] = i.value;
      const t = $("bf-toplam");
      if (t) t.innerHTML = 'Toplam geri ödeme <b class="say" style="color:var(--yazi)">' + tlAcik(tutarOku(BF.taksit) * (parseInt(BF.taksitSayisi, 10) || 0)) + "</b>";
    }))
  };
}
TIK["bf-tur"] = el => { BF.tur = el.dataset.tur; if (BF.tur === "kredi") { BF.birim = "TL"; BF.girdi = true; } BF.hata = ""; panelTazele(); };
TIK["bf-birim"] = el => { BF.birim = el.dataset.id; panelTazele(); };
TIK["bf-girdi"] = el => { BF.girdi = el.checked; panelTazele(); };
TIK["bf-giris"] = el => { BF.girisHesapId = el.dataset.id; panelTazele(); };
TIK["bf-odeme"] = el => { BF.odemeHesapId = el.dataset.id; panelTazele(); };
TIK["bf-siklik"] = el => { BF.siklik = el.dataset.id; panelTazele(); };
TIK["bf-kaydet"] = () => {
  const hata = m => { BF.hata = m; panelTazele(); };
  const ad = BF.ad.trim();
  if (!ad) return hata("Borcun adını yaz.");
  const eski = BF.yeni ? null : D.borclar.find(x => x.id === BF.id);
  const b = eski || { id: uid(), odemeler: [] };
  if (BF.tur === "kredi") {
    const taksit = tutarOku(BF.taksit), sayi_ = parseInt(BF.taksitSayisi, 10), cekilen = tutarOku(BF.cekilen);
    if (!(taksit > 0) || !(sayi_ > 0)) return hata("Taksit tutarını ve sayısını yaz.");
    if (!BF.ilk) return hata("İlk taksit tarihini seç.");
    if (!BF.odemeHesapId) return hata("Taksit ödeme hesabını seç.");
    let plan = { siklik: "ay", aralik: 1, baslangic: BF.ilk };
    if (BF.siklik === "ayN") plan.aralik = BF.aySayisi; // eski yedekten gelen N ayda bir taksit (1.9.6: düzenlenince aylığa dönüyordu)
    if (BF.siklik === "gun28" || BF.siklik === "gun30") plan = { siklik: "gun", aralik: +BF.siklik.slice(3), baslangic: BF.ilk };
    if (BF.siklik === "gunN") { const n = parseInt(BF.gunSayisi, 10); if (!(n > 0)) return hata("Gün sayısını yaz."); plan = { siklik: "gun", aralik: n, baslangic: BF.ilk }; }
    const toplam = y2(taksit * sayi_);
    if (eski && borcOdenen(eski) > toplam + 0.004) return hata("Toplam, ödenenden az olamaz.");
    const eskiTarihler = eski ? krediTarihleri(eski) : [];
    Object.assign(b, { ad, tur: "kredi", birim: "TL", toplam, cekilen, taksit, taksitSayisi: sayi_, plan, odemeHesapId: BF.odemeHesapId, not: BF.not.trim(),
      girisHesapId: BF.girisHesapId || null, girisMiktar: BF.girisHesapId ? cekilen : 0, girisTarih: BF.girisTarih });
    // Taksit günleri değişirse ödemeler aynı sıradaki taksitte kalır (1.9.6: ödenmiş taksitler ödenmemiş görünüyordu)
    const yeniTarihler = krediTarihleri(b);
    b.odemeler.forEach(o => {
      const t = yeniTarihler[eskiTarihler.indexOf(o.taksitTarihi)];
      if (!t) return;
      if (o.onceden) o.tarih = t;
      o.taksitTarihi = t;
    });
    if (!eski) {
      const once = Math.min(parseInt(BF.onceden, 10) || 0, sayi_);
      krediTarihleri(b).slice(0, once).forEach(t => b.odemeler.push({ id: uid(), tarih: t, miktar: taksit, taksitTarihi: t, onceden: true }));
      if (D.ayarlar.krediOdeme === "oto") b.otoSon = gunEkle(bugun(), -1);
    }
  } else {
    const toplam = tutarOku(BF.toplam);
    if (!(toplam > 0)) return hata("Toplam borcu yaz.");
    if (eski && borcOdenen(eski) > toplam + 0.004) return hata("Toplam, ödenenden az olamaz.");
    let giris = 0;
    if (BF.girdi) {
      giris = BF.birim === "TL" ? (tutarOku(BF.girisMiktar) || toplam) : tutarOku(BF.girisMiktar);
      if (!BF.girisHesapId) return hata("Paranın girdiği hesabı seç.");
      if (!(giris > 0)) return hata("Hesaba giren TL tutarını yaz.");
    }
    if (BF.birim === "TL" && !BF.girdi && BF.yeni && false) return;
    Object.assign(b, { ad, tur: "borc", birim: BF.birim, toplam, not: BF.not.trim(), odemeHesapId: BF.odemeHesapId || null,
      girisHesapId: BF.girdi ? BF.girisHesapId : null, girisMiktar: BF.girdi ? giris : 0, girisTarih: BF.girisTarih });
  }
  if (!eski) D.borclar.push(b);
  kaydet("borclar");
  BF = null; panelKapat(); ciz();
};
