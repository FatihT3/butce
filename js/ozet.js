// =====================================================
// ÖZET
// Ay / Yıl; dönem okları; Gelir / Gider sekmeleri. Pasta grafiği ve altında gruplar
// (gelirde her kalem ayrı dilim). Gerçekleşen = bugüne kadarki kayıtlar, Planlanan = ileri tarihliler.
// Grup bütçesi olan gruplarda "harcanan / bütçe" ve ince doluluk çubuğu (aşınca turuncu).
// =====================================================

function ozetAraligi() {
  const o = UI.ozet;
  if (!o.ay) o.ay = buDonemAyi();
  if (!o.yil) o.yil = +buDonemAyi().slice(0, 4);
  if (o.mod === "ay") {
    const ar = donemAraligi(o.ay);
    const onceki = donemAraligi(ayKaydir(o.ay, -1));
    return { bas: ar.bas, son: ar.son, baslik: ayAdi(o.ay), alt: donemGunu() !== 1 ? ar.metin : "", onceki, karsilastir: "Geçen ay" };
  }
  const y = o.yil;
  return {
    bas: donemBaslangici(y + "-01"), son: donemBitisi(y + "-12"), baslik: String(y), alt: "",
    onceki: { bas: donemBaslangici((y - 1) + "-01"), son: donemBitisi((y - 1) + "-12") }, karsilastir: "Geçen yıl"
  };
}

// Dilimler: gider → gruplar, gelir → kalemler (sadece gerçekleşen)
function ozetDilimleri(tip, bas, son) {
  const bg = bugun(), t = {};
  D.kayitlar.forEach(k => {
    if (k.tip !== tip || k.tarih < bas || k.tarih > son || k.tarih > bg) return;
    const anahtar = tip === "gider" ? k.grupId : k.kalemId;
    t[anahtar] = (t[anahtar] || 0) + k.tutar;
  });
  if (tip === "gider") { const dus = aralikDusumleri(bas, son, false); Object.keys(dus).forEach(g => { if (t[g] !== undefined) t[g] -= dus[g]; }); }
  Object.keys(t).forEach(a => { if (t[a] <= 0.004) delete t[a]; });
  const l = Object.keys(t).map(a => {
    if (tip === "gider") return { id: a, ad: grupAdi({ grupId: a }), tutar: y2(t[a]), renk: grupRengi(a) };
    const kb = kalemBul(a);
    return { id: a, ad: kb ? kb.kalem.ad : (D.kayitlar.find(k => k.kalemId === a) || {}).kalemAd || "Gelir", tutar: y2(t[a]) };
  }).sort((a, b) => b.tutar - a.tutar);
  if (tip === "gelir") l.forEach((d, i) => { d.renk = i < GRUP_RENKLERI.length ? GRUP_RENKLERI[i] : RENK_GRI; });
  return l;
}

// Pasta grafiği (SVG); %7'den büyük dilimlerde yüzde yazılı
function pastaCiz(dilimler, toplam) {
  const R = 100, C = 110;
  if (!toplam) return "";
  if (dilimler.length === 1) {
    return '<svg width="220" height="220" viewBox="0 0 220 220" role="img" aria-label="' + esc(dilimler[0].ad) + ' yüzde 100"><circle cx="110" cy="110" r="100" fill="' + dilimler[0].renk + '" style="cursor:pointer" data-is="ozet-dilim" data-id="' + esc(dilimler[0].id) + '"/>' +
      '<text x="110" y="116" text-anchor="middle" font-size="15" font-weight="700" fill="#0A1530" pointer-events="none">%100</text></svg>';
  }
  let a0 = -Math.PI / 2, yollar = "", yazilar = "";
  dilimler.forEach(d => {
    const oran = d.tutar / toplam, a1 = a0 + oran * Math.PI * 2;
    const x0 = C + R * Math.cos(a0), y0 = C + R * Math.sin(a0), x1 = C + R * Math.cos(a1), y1 = C + R * Math.sin(a1);
    yollar += '<path d="M' + C + " " + C + " L" + x0.toFixed(2) + " " + y0.toFixed(2) + " A" + R + " " + R + " 0 " + (oran > 0.5 ? 1 : 0) + " 1 " + x1.toFixed(2) + " " + y1.toFixed(2) +
      ' Z" fill="' + d.renk + '" style="stroke:var(--kart);cursor:pointer" stroke-width="2" data-is="ozet-dilim" data-id="' + esc(d.id) + '"/>';
    if (oran >= 0.07) {
      const am = (a0 + a1) / 2, r = R * 0.64;
      yazilar += '<text x="' + (C + r * Math.cos(am)).toFixed(1) + '" y="' + (C + r * Math.sin(am) + 5).toFixed(1) + '" text-anchor="middle" font-size="13" font-weight="700" fill="#0A1530" pointer-events="none">%' + Math.round(oran * 100) + "</text>";
    }
    a0 = a1;
  });
  const etiket = dilimler.map(d => d.ad + " yüzde " + Math.round(d.tutar / toplam * 100)).join(", ");
  return '<svg width="220" height="220" viewBox="0 0 220 220" role="img" aria-label="' + esc(etiket) + '">' + yollar + yazilar + "</svg>";
}

EKRANLAR.ozet = function () {
  const o = UI.ozet;
  const ar = ozetAraligi();
  const top = aralikToplami(ar.bas, ar.son);
  const onc = aralikToplami(ar.onceki.bas, ar.onceki.son);
  const tip = o.tip;
  const dilimler = ozetDilimleri(tip, ar.bas, ar.son);
  const toplam = tip === "gider" ? top.gider : top.gelir;
  const dilimToplami = dilimler.reduce((a, d) => a + d.tutar, 0); // grafik yüzdeleri (iadeler hariç)
  const iadeSatir = tip === "gider" && top.iade > 0 ? '<button type="button" class="satir" data-is="ozet-iadeler">' + simge("esitle", "#5FD3C0", 18) +
    '<span class="ana"><b>İadeler</b></span><span class="tutar gelir-renk">−' + tl(top.iade) + "</span>" + simge("sag", "#9AA3B2", 16) + "</button>" : "";
  const onceki = tip === "gider" ? onc.gider : onc.gelir;
  const plan = tip === "gider" ? top.giderPlan : top.gelirPlan;

  let html = '<div class="yigin" style="margin-top:4px">';
  html += '<div class="segment" role="tablist">' + [["ay", "Ay"], ["yil", "Yıl"]].map(([id, ad]) =>
    '<button type="button" role="tab" data-is="ozet-mod" data-mod="' + id + '" class="' + (o.mod === id ? "secili" : "") + '" aria-selected="' + (o.mod === id) + '">' + ad + "</button>").join("") + "</div>";
  const ileriYok = o.mod === "ay" ? ayKaydir(o.ay, 0) >= ayKaydir(buDonemAyi(), 12) : o.yil >= +bugun().slice(0, 4) + 1;
  html += '<div class="takvim-bas"><button type="button" class="ikon-dugme" data-is="ozet-kaydir" data-n="-1" aria-label="Önceki">' + simge("geri", "#F2F4F7") + "</button>" +
    '<div class="orta"><b>' + esc(ar.baslik) + "</b>" + (ar.alt ? "<small>" + esc(ar.alt) + "</small>" : "") + "</div>" +
    '<button type="button" class="ikon-dugme" data-is="ozet-kaydir" data-n="1" aria-label="Sonraki"' + (ileriYok ? " disabled style=\"opacity:.3\"" : "") + ">" + simge("ileri", "#F2F4F7") + "</button></div>";
  // Gelir / Gider sekmeleri (tutarlarıyla)
  html += '<div class="segment" role="tablist" style="padding:4px">' + [["gelir", "Gelir", top.gelir, "gelir-renk"], ["gider", "Gider", top.gider, "gider-renk"]].map(([id, ad, t, r]) =>
    '<button type="button" role="tab" data-is="ozet-tip" data-tip="' + id + '" class="' + (tip === id ? "secili" : "") + '" aria-selected="' + (tip === id) + '" style="height:auto;padding:8px 0;display:flex;flex-direction:column;gap:2px">' +
    '<span style="font-size:13px">' + ad + '</span><b class="say ' + r + '" style="font-size:17px">' + tl(t) + "</b></button>").join("") + "</div>";
  // Karşılaştırma kartı
  let fark = "";
  if (onceki > 0) {
    const yuzde = Math.round((toplam - onceki) / onceki * 100);
    const iyi = tip === "gider" ? yuzde <= 0 : yuzde >= 0;
    fark = ' <span class="' + (iyi ? "gelir-renk" : "gider-renk") + '">' + (yuzde >= 0 ? "▲" : "▼") + " %" + Math.abs(yuzde) + "</span>";
  }
  html += '<div class="kutu kutu-ic"><div class="bilgi-izgara">' +
    "<div><small>" + (o.mod === "ay" ? "Bu ay " : "Bu yıl ") + (tip === "gider" ? "gider" : "gelir") + "</small><b>" + tl(toplam) + "</b></div>" +
    "<div><small>" + ar.karsilastir + "</small><b>" + tl(onceki) + fark + "</b></div>" +
    (plan ? "<div><small>Planlanan</small><b>" + tl(plan) + "</b></div>" : "") + "</div></div>";
  // Pasta + liste
  if (!dilimler.length) html += '<div class="kutu bos-durum">Bu ' + (o.mod === "ay" ? "dönemde" : "yılda") + " " + (tip === "gider" ? "gider" : "gelir") + " yok.</div>" + (iadeSatir ? '<div class="kutu">' + iadeSatir + "</div>" : "");
  else {
    const butceler = o.mod === "ay" && tip === "gider" ? (D.ayarlar.butceler || {}) : {};
    html += '<div class="kutu">' + grafikCiz(dilimler, dilimToplami) + dilimler.map(d => {
      const butce = butceler[d.id];
      const acik = o.acik === d.id;
      let ic = '<span class="yuzde-rozet" style="background:' + d.renk + '">%' + Math.round(d.tutar / dilimToplami * 100) + "</span>";
      if (butce > 0) {
        const oran = Math.min(1, d.tutar / butce), asti = d.tutar > butce;
        ic += '<span class="ana" style="gap:6px"><span style="display:flex;align-items:baseline;gap:8px"><b style="flex:1">' + esc(d.ad) + '</b><span class="tutar' + (asti ? " uyari-renk" : "") + '">' + sayi(d.tutar) +
          ' <span class="soluk" style="font-weight:500">/ ' + tl(butce) + '</span></span></span><span class="ilerleme' + (asti ? " asti" : "") + '" role="img" aria-label="Bütçenin yüzde ' + Math.round(d.tutar / butce * 100) + '’i kullanıldı"><div style="width:' + (oran * 100) + '%"></div></span></span>';
      } else ic += '<span class="ana"><b>' + esc(d.ad) + '</b></span><span class="tutar">' + tl(d.tutar) + "</span>";
      const acilir = tip === "gider" || o.mod === "ay";
      const ok = !acilir ? "" : '<span class="ozet-ok' + (acik ? " acik" : "") + '">' + simge("sag", "#9AA3B2", 16) + "</span>";
      if (!acilir) return '<div class="satir">' + ic + "</div>";
      return '<button type="button" class="satir" data-is="ozet-dilim" data-id="' + esc(d.id) + '" aria-expanded="' + acik + '">' + ic + ok + "</button>" +
        (acik ? ozetAcilim(tip, d.id, ar.bas, ar.son, o.mod === "ay") : "");
    }).join("") + iadeSatir + "</div>";
  }
  // Kalan
  const kalan = y2(top.gelir - top.gider), kalanPlan = y2(top.gelir + top.gelirPlan - top.gider - top.giderPlan);
  html += '<div class="kutu kutu-ic"><div class="bilgi-izgara"><div><small>Kalan</small><b class="' + (kalan < 0 ? "gider-renk" : "") + '" style="font-size:20px">' + tlIsaretli(kalan).replace("+", "") + "</b></div>" +
    (kalanPlan !== kalan ? "<div><small>Planlananlarla birlikte</small><b>" + tlIsaretli(kalanPlan).replace("+", "") + "</b></div>" : "") + "</div></div>";
  // Kalan borç ve birikim (güncel kurla TL)
  let borc = 0, birikim = 0;
  D.borclar.forEach(b => { if (!borcKapali(b)) borc += tlKarsilik(b.birim, borcKalan(b)) || 0; });
  D.birikimler.forEach(s => { birikim += tlKarsilik(s.birim, birikimBakiye(s)) || 0; });
  if (D.borclar.length || D.birikimler.length) html += '<div style="display:flex;gap:10px">' +
    '<button type="button" class="kutu kutu-ic" style="flex:1;text-align:left" data-sekme="borc"><div class="soluk" style="font-size:13px">Kalan borç</div><b class="say" style="font-size:17px">' + tl(borc) + "</b></button>" +
    '<button type="button" class="kutu kutu-ic" style="flex:1;text-align:left" data-sekme="birikim"><div class="soluk" style="font-size:13px">Birikim</div><b class="say" style="font-size:17px">' + tl(birikim) + "</b></button></div>";
  if (o.mod === "ay" && tip === "gider") html += trendCiz();
  html += "</div>";
  return html;
};

// =====================================================
// TREND (Özet › Ay, en altta): seçili ayla biten son 6 dönemin gideri.
// Çipler yana kayar: Tümü + bütün gider grupları (grubun rengiyle). Tümü = Özet'teki net gider (iadeler düşülmüş),
// grup = o grubun tutarı (arkadaştan gelen geri ödemeler düşülmüş, Özet'teki grup tutarıyla aynı).
// Bitmemiş ayda kesikli kısım planlananlar (ileri tarihli kayıtlar, taksitler, "Bütçeye dahil" tekrarlar).
// Kesikli yatay çizgi: tamamlanmış ayların ortalaması (gideri olmayan aylar sayılmaz). Çubuğa basınca o aya gidilir.
// =====================================================
function trendDegeri(grupId, ay) {
  const ar = donemAraligi(ay), bg = bugun();
  if (!grupId) { const t = aralikToplami(ar.bas, ar.son); return { gercek: Math.max(0, t.gider), plan: Math.max(0, t.giderPlan) }; }
  let gercek = 0, plan = 0;
  D.kayitlar.forEach(k => {
    if (k.tip !== "gider" || k.grupId !== grupId || k.tarih < ar.bas || k.tarih > ar.son) return;
    if (k.tarih > bg) plan += k.tutar; else gercek += k.tutar;
  });
  gercek -= aralikDusumleri(ar.bas, ar.son, false)[grupId] || 0;
  plan -= aralikDusumleri(ar.bas, ar.son, true)[grupId] || 0;
  if (typeof planliTekrarlar === "function") planliTekrarlar(ar.bas, ar.son).forEach(p => { if (p.kural.kesin && p.kural.tip === "gider" && p.kural.grupId === grupId) plan += p.kural.tutar; });
  return { gercek: Math.max(0, y2(gercek)), plan: Math.max(0, y2(plan)) };
}
// Planlanan kısım: grubun renginde çapraz taralı (içi boş görünmesin)
const taramali = renk => "repeating-linear-gradient(135deg, color-mix(in srgb, " + renk + " 45%, transparent) 0 3px, transparent 3px 8px)";
function trendCiz() {
  const o = UI.ozet, g = o.trendGrup && grupBul(o.trendGrup) ? o.trendGrup : null;
  const renk = g ? grupRengi(g) : "var(--vurgu)";
  const bg = bugun();
  const aylar = [];
  for (let i = 5; i >= 0; i--) {
    const ay = ayKaydir(o.ay, -i), ar = donemAraligi(ay);
    aylar.push(Object.assign({ ay, bitti: ar.son < bg, basladi: ar.bas <= bg }, trendDegeri(g, ay)));
  }
  const biten = aylar.filter(a => a.bitti && a.gercek > 0);
  const ort = biten.length ? Math.round(biten.reduce((t, a) => t + a.gercek, 0) / biten.length) : 0;
  const max = Math.max(ort, ...aylar.map(a => a.gercek + a.plan)) || 1;
  const yuk = 120; // çubuk alanı (px)
  const cipler = '<div class="cipler">' + cip("Tümü", !g, 'data-is="trend-grup" data-id=""') + giderGruplari().map(gr =>
    cip('<span class="renk-kare" style="width:10px;height:10px;border-radius:3px;background:' + grupRengi(gr.id) + '"></span>' + esc(gr.ad), g === gr.id, 'data-is="trend-grup" data-id="' + gr.id + '"')).join("") + "</div>";
  const cubuklar = aylar.map(a => {
    const h1 = Math.round(a.gercek / max * yuk), h2 = Math.round(a.plan / max * yuk);
    const secili = a.ay === o.ay;
    const etiket = a.gercek + a.plan > 0 ? kisa(a.gercek + a.plan) : "";
    return '<button type="button" class="trend-sutun' + (secili ? " secili" : "") + '" data-is="trend-ay" data-ay="' + a.ay + '" aria-label="' + esc(ayAdi(a.ay) + " " + tl(a.gercek) + (a.plan ? ", planlanan " + tl(a.plan) : "")) + '">' +
      '<em class="say">' + etiket + "</em>" +
      (h2 ? '<span class="trend-plan" style="height:' + h2 + "px;border-color:" + renk + ";background:" + taramali(renk) + '"></span>' : "") +
      '<span class="trend-cubuk" style="height:' + Math.max(h1, a.gercek > 0 ? 3 : 0) + "px;background:" + renk + (h2 ? ";border-radius:0 0 3px 3px" : "") + '"></span>' +
      "<small>" + AYLAR_KISA[+a.ay.slice(5, 7) - 1] + "</small></button>";
  }).join("");
  const cizgi = ort ? '<div class="trend-ort" style="bottom:' + (22 + Math.round(ort / max * yuk)) + 'px"></div>' : "";
  // Seçili ayın ortalamayla karşılaştırması (bitmemiş ayda planlananlarla)
  const s = aylar[5];
  const deger = s.gercek + s.plan;
  let alt = "";
  if (!s.bitti) alt += (s.plan > 0 ? '<span class="trend-plan-isaret" style="border-color:' + renk + ";background:" + taramali(renk) + '"></span>' + "Taralı: henüz gelmemiş " + tl(s.plan) + " · " : "") +
    (s.basladi ? "Planlananlarla ay sonu " : "Planlanan ") + '<b class="say" style="color:var(--uyari)">' + tl(deger) + "</b>";
  if (ort && deger > 0) {
    const yuzde = Math.round((deger - ort) / ort * 100);
    if (alt) alt += " · ";
    alt += yuzde === 0 ? "ortalama kadar" : '<span class="' + (yuzde < 0 ? "gelir-renk" : "gider-renk") + '">ortalamanın %' + Math.abs(yuzde) + (yuzde < 0 ? " altında" : " üstünde") + "</span>";
  }
  return '<div class="bolum trend"><div class="bolum-baslik"><span>Trend · son 6 ay</span>' + (ort ? "<span>Ortalama " + tl(ort) + "</span>" : "") + "</div>" + cipler +
    '<div class="kutu kutu-ic" style="margin-top:10px"><div class="trend-grafik">' + cizgi + cubuklar + "</div>" +
    (alt ? '<div class="bilgi-yazi" style="margin-top:8px">' + alt + "</div>" : "") + "</div></div>";
}
TIK["trend-grup"] = el => {
  UI.ozet.trendGrup = el.dataset.id || null; ciz();
  const c = document.querySelector(".trend .cip.secili");
  if (c) c.scrollIntoView({ inline: "center", block: "nearest" });
};
TIK["trend-ay"] = el => { UI.ozet.ay = el.dataset.ay; ozetKapat(); ciz(); };
// Ayarlar › Görünüm › Özet grafiği: Pasta / Tek şerit
function grafikCiz(dilimler, toplam) {
  const tur = D.ayarlar.grafik || "pasta";
  if (tur === "serit") return '<div class="kutu-ic"><div class="serit" style="height:18px;border-radius:9px" role="img" aria-label="Dağılım">' +
    dilimler.map(d => '<div style="flex:' + d.tutar + ";background:" + d.renk + '"></div>').join("") + '</div><div style="display:flex;flex-wrap:wrap;gap:6px 14px;margin-top:10px">' +
    dilimler.map(d => '<span style="display:flex;align-items:center;gap:6px;font-size:13px"><span class="renk-kare" style="background:' + d.renk + ';width:10px;height:10px"></span>' + esc(d.ad) + ' <b class="say">%' + Math.round(d.tutar / toplam * 100) + "</b></span>").join("") + "</div></div>";
  return '<div class="pasta-kutu">' + pastaCiz(dilimler, toplam) + "</div>";
}
const ozetKapat = () => { UI.ozet.acik = null; UI.ozet.acikKalem = null; };
TIK["ozet-mod"] = el => { UI.ozet.mod = el.dataset.mod; ozetKapat(); ciz(); };
TIK["ozet-tip"] = el => { UI.ozet.tip = el.dataset.tip; ozetKapat(); ciz(); };
TIK["ozet-kaydir"] = el => {
  const n = +el.dataset.n, o = UI.ozet;
  if (o.mod === "ay") { const yeni = ayKaydir(o.ay, n); if (yeni > ayKaydir(buDonemAyi(), 12)) return; o.ay = yeni; }
  else { if (n > 0 && o.yil >= +bugun().slice(0, 4) + 1) return; o.yil += n; }
  ozetKapat(); ciz();
};
TIK["ozet-iadeler"] = () => {
  const ar = ozetAraligi();
  altSayfaAc({ tip: "ozetIadeler", bas: ar.bas, son: ar.son, baslik: ar.baslik });
};
// Dönemde gelen iadeler: hangi harcamanın iadesi olduğu ve toplamı
ALT_SAYFALAR.ozetIadeler = function (s) {
  const l = aralikIadeleri(s.bas, s.son, false).sort((a, b) => (b.i.tarih + (b.i.saat || "")).localeCompare(a.i.tarih + (a.i.saat || "")));
  const top = l.reduce((a, x) => a + x.d, 0);
  let html = '<div class="yigin"><div class="kutu kutu-ic"><div class="soluk" style="font-size:13px">' + esc(s.baslik) + ' · İadeler</div><div class="buyuk-tutar gelir-renk">' + tl(top) + "</div></div>";
  if (l.length) html += '<div class="kutu">' + l.map(x => iadeSatiri(x.i, true)).join("") + "</div>";
  return { baslik: "İadeler", govde: html + "</div>" };
};
// Gruba (ya da pasta dilimine) basınca altı yerinde açılır; başka gruba basınca önceki kapanır
TIK["ozet-dilim"] = el => {
  const o = UI.ozet, id = el.dataset.id;
  o.acikKalem = null;
  o.acik = o.acik === id ? null : id;
  ciz();
  // Pastadan açılınca listedeki satıra kaydır
  if (o.acik && ["path", "circle"].includes(el.tagName.toLowerCase())) {
    const satir = document.querySelector('.satir[data-is="ozet-dilim"][data-id="' + CSS.escape(id) + '"]');
    if (satir) satir.scrollIntoView({ block: "center", behavior: "smooth" });
  }
};
// Alt başlığa basınca o dönemin harcamaları altında açılır (sadece Ay); başka alt başlığa basınca önceki kapanır
TIK["ozet-kalem"] = el => {
  const o = UI.ozet;
  if (o.mod !== "ay") return;
  o.acikKalem = o.acikKalem === el.dataset.id ? null : el.dataset.id;
  ciz();
};

// Açık grubun altı: gider → alt başlıklar (Ay'da her biri açılır, harcamalar listelenir); gelir → o kalemin kayıtları (sadece Ay)
function ozetAcilim(turu, id, bas, son, ayMi) {
  const bg = bugun();
  const l = D.kayitlar.filter(k => k.tip === turu && k.tarih >= bas && k.tarih <= son && k.tarih <= bg && (turu === "gider" ? k.grupId === id : k.kalemId === id))
    .sort((a, b) => (b.tarih + (b.saat || "")).localeCompare(a.tarih + (a.saat || "")));
  const kayitSatiri = k => {
    const ad = k.baskasina && k.not && k.kalemId === KALEM_BASKASINA ? k.not : kalemAdi(k);
    const geri = turu === "gider" ? iadeToplami(k.id) : 0;
    const iadeMi = geri && D.kayitlar.some(i => i.magaza && iadeHarcamasi(i) && harcamaParcalari(k).includes(iadeHarcamasi(i)));
    return satirHtml(ad, kisaTarih(k.tarih) + " · " + hesapAdi(k.hesapId) + (k.taksitGrup ? " · " + k.taksitNo + "/" + k.taksitSayisi + " taksit" : "") + (k.not && !k.baskasina ? " · " + k.not : "") +
      (geri ? " · " + tl(geri) + (iadeMi ? " iade edildi" : " geri ödendi") : ""), null, 'data-is="kayit-duzenle" data-id="' + k.id + '"', false, k.tutar);
  };
  if (turu === "gelir") return ayMi ? '<div class="ozet-alt kayitlar">' + l.map(kayitSatiri).join("") + "</div>" : "";
  // Alt başlıklar; arkadaştan gelen geri ödemeler kendi alt başlığından düşer
  const kt = {};
  l.forEach(k => { const a = kalemAdi(k); (kt[a] = kt[a] || { tutar: 0, l: [] }).tutar += k.tutar; kt[a].l.push(k); });
  iadeDusumleri().forEach(x => { if (!x.ayri && x.grupId === id && x.tarih >= bas && x.tarih <= son && x.tarih <= bg && kt[x.kalem]) kt[x.kalem].tutar = Math.max(0, kt[x.kalem].tutar - x.d); });
  const kl = Object.keys(kt).sort((a, b) => kt[b].tutar - kt[a].tutar);
  return '<div class="ozet-alt">' + kl.map(a => {
    const acik = ayMi && UI.ozet.acikKalem === a;
    const ic = '<span class="ana"><b>' + esc(a) + '</b></span><span class="tutar">' + tl(kt[a].tutar) + "</span>";
    return (ayMi ? '<button type="button" class="satir" data-is="ozet-kalem" data-id="' + esc(a) + '" aria-expanded="' + acik + '">' + ic + '<span class="ozet-ok' + (acik ? " acik" : "") + '">' + simge("sag", "#9AA3B2", 14) + "</span></button>"
      : '<div class="satir">' + ic + "</div>") +
      (acik ? '<div class="ozet-alt kayitlar">' + kt[a].l.map(kayitSatiri).join("") + "</div>" : "");
  }).join("") + "</div>";
}

// Grup (ya da gelir kalemi) ayrıntısı: kalemlere göre dağılım ve kayıtlar
ALT_SAYFALAR.ozetDetay = function (s) {
  const bg = bugun();
  const l = D.kayitlar.filter(k => k.tip === s.turu && k.tarih >= s.bas && k.tarih <= s.son && k.tarih <= bg && (s.turu === "gider" ? k.grupId === s.id : k.kalemId === s.id))
    .sort((a, b) => (b.tarih + (b.saat || "")).localeCompare(a.tarih + (a.saat || "")));
  const ad = s.turu === "gider" ? grupAdi({ grupId: s.id }) : (kalemBul(s.id) ? kalemBul(s.id).kalem.ad : "Gelir");
  // Bu aralıkta bu gruptan düşen, arkadaştan gelen geri ödemeler (iadeler Özet'teki "İadeler" satırında)
  const dusler = s.turu === "gider" ? iadeDusumleri().filter(x => !x.ayri && x.grupId === s.id && x.tarih >= s.bas && x.tarih <= s.son && x.tarih <= bg) : [];
  const top = l.reduce((t, k) => t + k.tutar, 0) - dusler.reduce((t, x) => t + x.d, 0);
  let html = '<div class="yigin"><div class="kutu kutu-ic"><div class="soluk" style="font-size:13px">' + esc(s.baslik) + " · " + esc(ad) + '</div><div class="buyuk-tutar">' + tl(top) + "</div></div>";
  if (s.turu === "gider") {
    const kt = {};
    l.forEach(k => { const a = kalemAdi(k); kt[a] = (kt[a] || 0) + k.tutar; });
    dusler.forEach(x => { if (kt[x.kalem] !== undefined) kt[x.kalem] = Math.max(0, kt[x.kalem] - x.d); });
    const kl = Object.keys(kt).sort((a, b) => kt[b] - kt[a]);
    if (kl.length > 1) html += '<div class="kutu">' + kl.map(a => '<div class="satir"><span class="ana"><b>' + esc(a) + '</b></span><span class="tutar">' + tl(kt[a]) + "</span></div>").join("") + "</div>";
  }
  if (l.length) html += '<div class="bolum"><div class="bolum-baslik"><span>Kayıtlar</span></div><div class="kutu">' + l.map(k => {
    const ad2 = k.baskasina && k.not && k.kalemId === KALEM_BASKASINA ? k.not : kalemAdi(k);
    const geri = iadeToplami(k.id);
    return satirHtml(ad2, uzunTarih(k.tarih) + " · " + hesapAdi(k.hesapId) + (k.not && !k.baskasina ? " · " + k.not : "") + (geri ? " · " + tl(geri) + (D.kayitlar.some(i => i.magaza && iadeHarcamasi(i) && harcamaParcalari(k).includes(iadeHarcamasi(i))) ? " iade edildi" : " geri ödendi") : ""), null, 'data-is="kayit-duzenle" data-id="' + k.id + '"', false, k.tutar);
  }).join("") + "</div></div>";
  if (dusler.length) html += '<div class="bolum"><div class="bolum-baslik"><span>Geri ödemeler</span></div><div class="kutu">' +
    dusler.slice().sort((a, b) => b.i.tarih.localeCompare(a.i.tarih)).map(x => iadeSatiri(x.i, true)).join("") + "</div></div>";
  return { baslik: ad, govde: html + "</div>" };
};
