// =====================================================
// BİRİKİM
// Kutu: ad, birim (TL, Euro, Dolar, gram altın), isteğe bağlı başlangıç, hedef (+ tarih), bağlı banka hesabı.
// Bağlı kutuya sadece o bankadan ya da nakit hesaplardan yatırılır/çekilir; "Hesaptan değil" (hediye) bakiyeyi değiştirmez.
// Döviz/altında TL tutarı · Kur · Miktar kutuları: TL ya da kur yazılınca miktar = TL / kur; miktar elle yazılırsa diğerleri değişmez.
// "Yuvarla" her basışta miktarı bir tam sayıya (ayara göre aşağı/yukarı) götürür, TL = miktar × kur.
// =====================================================

const birikimBakiye = s => y2(s.hareketler.reduce((t, h) => t + h.miktar, 0));

// Hedefe göre: tarih varsa "her ay ≈ Z", yoksa son 90 günün hızına göre "Bu hızla ≈ Ay Yıl"
function hedefBilgisi(s) {
  if (!(s.hedef > 0)) return null;
  const bak = birikimBakiye(s), kalan = y2(s.hedef - bak), oran = Math.min(1, Math.max(0, bak / s.hedef));
  if (kalan <= 0) return { oran, yazi: "Hedefe ulaşıldı" };
  if (s.hedefTarih) {
    const bg = bugun();
    const ay = Math.max(1, (+s.hedefTarih.slice(0, 4) - +bg.slice(0, 4)) * 12 + (+s.hedefTarih.slice(5, 7) - +bg.slice(5, 7)));
    return { oran, yazi: "Hedef " + birimli(s.birim, s.hedef) + " · her ay ≈ " + birimli(s.birim, Math.ceil(kalan / ay)) };
  }
  const sinir = gunEkle(bugun(), -90);
  const net = s.hareketler.filter(h => h.tarih >= sinir).reduce((t, h) => t + h.miktar, 0);
  if (net <= 0) return { oran, yazi: "Hedef " + birimli(s.birim, s.hedef) };
  const gun = Math.ceil(kalan / (net / 90));
  const t = tarihOku(gunEkle(bugun(), gun));
  return { oran, yazi: "Hedef " + birimli(s.birim, s.hedef) + " · Bu hızla ≈ " + AYLAR[t.getMonth()] + " " + t.getFullYear() };
}

EKRANLAR.birikim = function () {
  if (D.birikimler.some(s => s.birim !== "TL")) kurYenile();
  let toplam = 0, eksik = false;
  D.birikimler.forEach(s => { const t = tlKarsilik(s.birim, birikimBakiye(s)); if (t === null) eksik = true; else toplam += t; });
  let html = '<div class="baslik-buyuk">Birikim</div><div class="yigin"><div class="kutu kutu-ic"><div class="soluk" style="font-size:13px">Toplam birikim</div><div class="buyuk-tutar">' +
    (D.birikimler.some(s => s.birim !== "TL") || eksik ? "≈ " : "") + tl(toplam) + "</div></div>";
  html += kurSatiri(D.birikimler.map(s => s.birim));
  if (!D.birikimler.length) html += '<div class="kutu bos-durum">Henüz birikim kutusu yok. + ile ekleyebilirsin.</div>';
  html += D.birikimler.map(s => {
    const bak = birikimBakiye(s), hb = hedefBilgisi(s), tlk = s.birim !== "TL" ? tlKarsilik(s.birim, bak) : null;
    return '<button type="button" class="kutu kutu-ic" style="text-align:left;width:100%;display:block" data-is="birikim-ac" data-id="' + s.id + '">' +
      '<div style="display:flex;align-items:baseline;gap:8px"><div style="flex:1;min-width:0"><div class="soluk" style="font-size:12px;font-weight:600">' + esc(birimAdi(s.birim)) + '</div><div style="font-size:17px;font-weight:600;margin-top:2px">' + esc(s.ad) + "</div></div>" +
      '<div style="text-align:right"><div class="say" style="font-size:17px;font-weight:700">' + birimli(s.birim, bak) + "</div>" + (tlk !== null ? '<div class="soluk say" style="font-size:13px">≈ ' + tl(tlk) + "</div>" : "") + "</div></div>" +
      (hb ? '<div class="ilerleme" style="margin:12px 0 8px"><div style="width:' + hb.oran * 100 + '%"></div></div><div class="soluk" style="font-size:13px">' + esc(hb.yazi) + "</div>" : "") +
      (s.bagliHesapId && hesapBul(s.bagliHesapId) ? '<div class="soluk" style="font-size:13px;margin-top:' + (hb ? 4 : 8) + 'px">' + esc(yonelme(hesapAdi(s.bagliHesapId))) + " bağlı</div>" : "") + "</button>";
  }).join("");
  return html + "</div>";
};
TIK["birikim-ac"] = el => altSayfaAc({ tip: "birikim", id: el.dataset.id });

ALT_SAYFALAR.birikim = function (p) {
  const s = D.birikimler.find(x => x.id === p.id);
  if (!s) return { baslik: "Birikim", govde: "" };
  const bak = birikimBakiye(s), hb = hedefBilgisi(s), tlk = s.birim !== "TL" ? tlKarsilik(s.birim, bak) : null;
  let html = '<div class="yigin"><div class="kutu kutu-ic"><div class="soluk" style="font-size:13px">' + esc(birimAdi(s.birim)) + '</div><div class="buyuk-tutar">' + birimli(s.birim, bak) + "</div>" +
    (tlk !== null ? '<div class="soluk say" style="font-size:13px">≈ ' + tl(tlk) + "</div>" : "") +
    (hb ? '<div class="ilerleme" style="margin:12px 0 8px"><div style="width:' + hb.oran * 100 + '%"></div></div><div class="soluk" style="font-size:13px">' + esc(hb.yazi) + "</div>" : "") +
    (s.bagliHesapId && hesapBul(s.bagliHesapId) ? '<div class="soluk" style="font-size:13px;margin-top:6px">Bağlı hesap: ' + esc(hesapAdi(s.bagliHesapId)) + "</div>" : "") + "</div>";
  const l = s.hareketler.slice().sort((a, b) => b.tarih.localeCompare(a.tarih));
  if (l.length) html += '<div class="bolum"><div class="bolum-baslik"><span>Hareketler</span></div><div class="kutu">' + l.map(h => {
    const ad = birimli(s.birim, Math.abs(h.miktar)) + (h.miktar >= 0 ? " yatırıldı" : " çekildi");
    const alt = uzunTarih(h.tarih) + " · " + (h.hesapId ? hesapAdi(h.hesapId) : h.baslangic ? "Başlangıç" : "Hesaptan değil") + (h.kur ? " · kur " + sayi(h.kur) : "") + (h.not ? " · " + h.not : "");
    const tutar = s.birim === "TL" ? null : h.tlTutar || 0;
    return satirHtml(ad, alt, s.birim === "TL" ? h.miktar : null, 'data-is="birikim-hareket-sil" data-kutu="' + s.id + '" data-id="' + h.id + '"', h.tarih > bugun(), tutar);
  }).join("") + "</div></div>";
  html += "</div>";
  return {
    baslik: s.ad, govde: html,
    sabitAlt: '<button type="button" class="dugme" data-is="birikim-yatir" data-id="' + s.id + '" data-yon="yatir">Yatır</button><button type="button" class="dugme ikincil" data-is="birikim-yatir" data-id="' + s.id + '" data-yon="cek">Çek</button>',
    sag: '<button type="button" class="ikon-dugme" data-is="birikim-duzenle" data-id="' + s.id + '" aria-label="Düzenle">' + simge("duzenle", "#F2F4F7") + "</button>"
  };
};
TIK["birikim-hareket-sil"] = el => {
  const s = D.birikimler.find(x => x.id === el.dataset.kutu), h = s && s.hareketler.find(x => x.id === el.dataset.id);
  if (!h) return;
  if (h.miktar > 0 && birikimBakiye(s) - h.miktar < -0.004) return bildir("Bu hareket silinirse kutu eksiye düşer.");
  sor("Hareket silinsin mi?", h.hesapId ? hesapAdi(h.hesapId) + " hesabındaki etkisi geri alınır." : "", [
    { yazi: "Sil", tur: "tehlike", is: () => { s.hareketler = s.hareketler.filter(x => x.id !== h.id); kaydet("birikimler"); ciz(); } },
    { yazi: "Vazgeç", tur: "ikincil" }
  ]);
};

// ---------- Yatır / Çek ----------
let BY = null;
// Kutunun izin verdiği hesaplar: bağlıysa o banka + nakit hesaplar, değilse kart dışı bütün hesaplar
function birikimHesaplari(s) {
  const sira = h => h.id === s.bagliHesapId ? 0 : hesapTuru(h) === "banka" ? 1 : 2;
  return tumHesaplar().filter(h => !kartMi(h) && (!s.bagliHesapId || h.id === s.bagliHesapId || hesapTuru(h) === "nakit")).sort((a, b) => sira(a) - sira(b));
}
TIK["birikim-yatir"] = el => {
  const s = D.birikimler.find(x => x.id === el.dataset.id);
  const l = birikimHesaplari(s);
  BY = { s, yon: el.dataset.yon, miktar: "", tl: "", kur: D.kurlar && s.birim !== "TL" ? kutuyaYaz(D.kurlar[s.birim]) : "", hesapId: (l.find(h => h.id === s.bagliHesapId) || l[0] || {}).id || "yok", tarih: bugun(), not: "", hata: "" };
  panelAc(birikimPaneli);
};
function birikimPaneli() {
  const s = BY.s, tlBirim = s.birim === "TL";
  let g = '<div class="segment">' + [["yatir", "Yatır"], ["cek", "Çek"]].map(([id, ad]) => '<button type="button" data-is="by-yon" data-yon="' + id + '" class="' + (BY.yon === id ? "secili" : "") + '">' + ad + "</button>").join("") + "</div>";
  const kutu = (et, a, birim, buyuk) => '<div class="alan"><label for="by-' + a + '">' + et + '</label><div class="girdi' + (buyuk ? " buyuk" : "") + '"><input id="by-' + a + '" data-by="' + a + '" inputmode="decimal" placeholder="0" value="' + esc(BY[a]) + '" autocomplete="off"><span class="birim"' + (buyuk ? "" : ' style="font-size:17px"') + ">" + birim + "</span></div></div>";
  if (tlBirim) g += kutu("Tutar", "miktar", "₺", true);
  else {
    if (BY.hesapId !== "yok") g += kutu("TL tutarı", "tl", "₺", true) + kutu("Kur", "kur", "₺");
    g += '<div class="yan-yana" style="align-items:flex-end">' + kutu("Miktar", "miktar", s.birim === "EUR" ? "€" : s.birim === "USD" ? "$" : "gr") +
      (BY.hesapId !== "yok" ? '<button type="button" class="kucuk-dugme mavi" style="height:50px" data-is="by-yuvarla">Yuvarla</button>' : "") + "</div>";
  }
  g += cipSatiri("Hesap", birikimHesaplari(s).map(h => cip(esc(h.ad), BY.hesapId === h.id, 'data-is="by-hesap" data-id="' + h.id + '"')).join("") + cip("Hesaptan değil", BY.hesapId === "yok", 'data-is="by-hesap" data-id="yok"'));
  g += '<div class="yan-yana"><div class="alan"><label for="by-tarih">Tarih</label><div class="girdi"><input id="by-tarih" type="date" data-by="tarih" value="' + esc(BY.tarih) + '"></div></div>' +
    '<div class="alan"><label for="by-not">Not</label><div class="girdi"><input id="by-not" data-by="not" value="' + esc(BY.not) + '" placeholder="İsteğe bağlı" autocomplete="off"></div></div></div>';
  if (BY.hata) g += '<div class="hata-yazi" role="alert">' + esc(BY.hata) + "</div>";
  return {
    baslik: BY.yon === "yatir" ? "Birikime yatır" : "Birikimden çek", altBaslik: s.ad + " · " + birimAdi(s.birim), govde: g,
    ayak: '<button type="button" class="dugme" data-is="by-kaydet">Kaydet</button>',
    sonra: k => k.querySelectorAll("[data-by]").forEach(i => i.addEventListener("input", () => {
      BY[i.dataset.by] = i.value;
      if (!tlBirim && (i.dataset.by === "tl" || i.dataset.by === "kur")) {
        const kur = tutarOku(BY.kur), t = tutarOku(BY.tl);
        if (kur > 0 && t > 0) { BY.miktar = kutuyaYaz(Math.round(t / kur * 1000) / 1000); $("by-miktar").value = BY.miktar; }
      }
    }))
  };
}
TIK["by-yon"] = el => { BY.yon = el.dataset.yon; BY.hata = ""; panelTazele(); };
TIK["by-hesap"] = el => { BY.hesapId = el.dataset.id; panelTazele(); };
TIK["by-yuvarla"] = () => {
  const m = tutarOku(BY.miktar), kur = tutarOku(BY.kur);
  const asagi = D.ayarlar.yuvarla !== "yukari";
  let yeni = Number.isInteger(m) ? (asagi ? m - 1 : m + 1) : (asagi ? Math.floor(m) : Math.ceil(m));
  if (yeni < 0) yeni = 0;
  BY.miktar = kutuyaYaz(yeni);
  if (kur > 0) BY.tl = kutuyaYaz(yeni * kur);
  panelTazele();
};
TIK["by-kaydet"] = () => {
  const s = BY.s, hata = m => { BY.hata = m; panelTazele(); };
  const miktar = tutarOku(BY.miktar);
  if (!(miktar > 0)) return hata(s.birim === "TL" ? "Tutarı yaz." : "Miktarı yaz.");
  if (BY.yon === "cek" && miktar > birikimBakiye(s) + 0.004) return hata("Çekilen miktar kutudaki birikimden fazla olamaz.");
  const h = { id: uid(), tarih: BY.tarih || bugun(), miktar: BY.yon === "yatir" ? miktar : -miktar, not: BY.not.trim() };
  if (BY.hesapId !== "yok") {
    const hs = hesapBul(BY.hesapId);
    const tlm = s.birim === "TL" ? miktar : tutarOku(BY.tl);
    if (s.birim !== "TL" && !(tlm > 0)) return hata("TL tutarını yaz.");
    h.hesapId = hs.id;
    if (s.birim !== "TL") { h.tlTutar = tlm; h.kur = tutarOku(BY.kur); }
    if (BY.yon === "yatir" && !BY.onay && bakiye(hs) - tlm < 0) { BY.onay = true; return hata(hs.ad + " eksiye düşecek. Yine de kaydetmek için tekrar dokun."); }
  }
  s.hareketler.push(h);
  kaydet("birikimler");
  BY = null; panelKapat(); ciz();
};

// ---------- Yeni kutu / düzenle ----------
let BK = null;
function birikimYeni() {
  BK = { yeni: true, ad: "", birim: "TL", baslangic: "", bagli: "", hedef: "", hedefTarih: "", hata: "", silOnay: false };
  panelAc(birikimFormu);
}
TIK["birikim-duzenle"] = el => {
  const s = D.birikimler.find(x => x.id === el.dataset.id);
  BK = { yeni: false, id: s.id, ad: s.ad, birim: s.birim, baslangic: "", bagli: s.bagliHesapId || "", hedef: s.hedef ? kutuyaYaz(s.hedef) : "", hedefTarih: s.hedefTarih || "", hata: "", silOnay: false };
  panelAc(birikimFormu);
};
function birikimFormu() {
  const alan = (et, a, ek, birim) => '<div class="alan"><label for="bk-' + a + '">' + et + '</label><div class="girdi"><input id="bk-' + a + '" data-bk="' + a + '" value="' + esc(BK[a]) + '" ' + (ek || "") + ">" + (birim ? '<span class="birim" style="font-size:17px">' + birim + "</span>" : "") + "</div></div>";
  const bs = BK.birim === "TL" ? "₺" : BK.birim === "EUR" ? "€" : BK.birim === "USD" ? "$" : "gr";
  let g = alan("Ad", "ad", 'autocomplete="off" placeholder="Örn. Acil durum"');
  if (BK.yeni) {
    g += cipSatiri("Birim", BIRIMLER.map(([id, ad]) => cip(ad, BK.birim === id, 'data-is="bk-birim" data-id="' + id + '"')).join(""));
    g += alan("Başlangıç miktarı", "baslangic", 'inputmode="decimal" placeholder="İsteğe bağlı"', bs);
  }
  g += cipSatiri("Bağlı banka hesabı", cip("Ayrı hesap", !BK.bagli, 'data-is="bk-bagli" data-id=""') +
    tumHesaplar().filter(h => hesapTuru(h) === "banka").map(h => cip(esc(h.ad), BK.bagli === h.id, 'data-is="bk-bagli" data-id="' + h.id + '"')).join(""));
  g += '<div class="yan-yana">' + alan("Hedef", "hedef", 'inputmode="decimal" placeholder="İsteğe bağlı"', bs) +
    '<div class="alan"><label for="bk-hedefTarih">Hedef tarihi</label><div class="girdi"><input id="bk-hedefTarih" type="date" data-bk="hedefTarih" value="' + esc(BK.hedefTarih) + '"></div></div></div>';
  if (BK.hata) g += '<div class="hata-yazi" role="alert">' + esc(BK.hata) + "</div>";
  let ayak = "";
  if (!BK.yeni) ayak += '<button type="button" class="dugme tehlike' + (BK.silOnay ? " onay" : "") + '" style="flex:0 0 auto;width:auto;padding:0 18px" data-is="bk-sil">' + (BK.silOnay ? "Tekrar dokun" : "Sil") + "</button>";
  ayak += '<button type="button" class="dugme" data-is="bk-kaydet">Kaydet</button>';
  return {
    baslik: BK.yeni ? "Yeni birikim kutusu" : "Kutuyu düzenle", govde: g, ayak,
    sonra: k => k.querySelectorAll("[data-bk]").forEach(i => i.addEventListener("input", () => { BK[i.dataset.bk] = i.value; }))
  };
}
TIK["bk-birim"] = el => { BK.birim = el.dataset.id; panelTazele(); };
TIK["bk-bagli"] = el => { BK.bagli = el.dataset.id; panelTazele(); };
TIK["bk-kaydet"] = () => {
  const ad = BK.ad.trim();
  if (!ad) { BK.hata = "Kutunun adını yaz."; return panelTazele(); }
  const veri = { ad, bagliHesapId: BK.bagli || null, hedef: tutarOku(BK.hedef) || 0, hedefTarih: BK.hedefTarih || "" };
  if (BK.yeni) {
    const s = Object.assign({ id: uid(), birim: BK.birim, not: "", hareketler: [] }, veri);
    const bas = tutarOku(BK.baslangic);
    if (bas > 0) s.hareketler.push({ id: uid(), tarih: bugun(), miktar: bas, baslangic: true, not: "" });
    D.birikimler.push(s);
  } else Object.assign(D.birikimler.find(x => x.id === BK.id), veri);
  kaydet("birikimler");
  BK = null; panelKapat(); ciz();
};
TIK["bk-sil"] = () => {
  if (!BK.silOnay) { BK.silOnay = true; return panelTazele(); }
  D.birikimler = D.birikimler.filter(x => x.id !== BK.id);
  kaydet("birikimler");
  BK = null; tumPanelleriKapat(); UI.yigin = []; ciz(true); bildir("Silindi");
};
