// =====================================================
// TAKVİM
// Dönem mantığında: ayın başlangıç günü 1 değilse başlık "22 Eki – 21 Kas", altında "Dönem: Ekim 2026".
// Hafta Pazartesi başlar. Gün kutusunda gelir (yeşil) ve gider (kırmızı) kısa yazımla.
// Bugünden sonraki günler soluk/italik (planlı). Güne dokununca gün paneli açılır.
// =====================================================

EKRANLAR.takvim = function () {
  if (!UI.takvimAy) UI.takvimAy = buDonemAyi();
  const ay = UI.takvimAy;
  const ar = donemAraligi(ay);
  const top = aralikToplami(ar.bas, ar.son);
  const bg = bugun();

  // Günlere göre toplamlar
  const gunluk = {};
  D.kayitlar.forEach(k => {
    if (k.tarih < ar.bas || k.tarih > ar.son) return;
    const g = gunluk[k.tarih] = gunluk[k.tarih] || { gelir: 0, gider: 0 };
    g[k.tip] += k.tutar;
  });
  // Planlı tekrarlar ve kredi taksitleri (günü gelmemiş) kutuda soluk/italik görünür, toplama katılmaz
  const planli = {};
  planliTekrarlar(ar.bas, ar.son).forEach(p => { const g = planli[p.tarih] = planli[p.tarih] || { gelir: 0, gider: 0 }; g[p.kural.tip] += p.kural.tutar; });
  D.borclar.filter(b => b.tur === "kredi").forEach(b => krediDurumu(b).acik.forEach(t => {
    if (t < ar.bas || t > ar.son || t <= bg) return;
    const g = planli[t] = planli[t] || { gelir: 0, gider: 0 }; g.gider += b.taksit;
  }));
  // Kart son ödeme günleri (ödenmemiş ekstre) küçük nokta ile
  const sonOdemeler = new Set();
  tumHesaplar().filter(kartMi).forEach(h => { const s = kartDurumu(h); if (s.ekstre && s.ekstre.kalan > 0) sonOdemeler.add(s.ekstre.sonOdeme); });

  // Izgara: dönemin ilk gününün haftasının Pazartesi'sinden son gününün haftasının Pazar'ına
  let bas = gunEkle(ar.bas, -haftaGunu(ar.bas));
  const son = gunEkle(ar.son, 6 - haftaGunu(ar.son));
  // Dönemde iki ay varsa koyu ay: bugün dönemdeyse bugünün ayı, değilse dönemin bittiği ay
  const ikiAy = ar.bas.slice(0, 7) !== ar.son.slice(0, 7);
  const koyuAy = ikiAy ? (bg >= ar.bas && bg <= ar.son ? bg.slice(0, 7) : ar.son.slice(0, 7)) : null;
  let haftalar = "", hafta = "";
  for (let t = bas, i = 0; t <= son; t = gunEkle(t, 1), i++) {
    const donemde = t >= ar.bas && t <= ar.son;
    let sinif = "gun";
    let ic = '<span class="no">' + +t.slice(8, 10) + "</span>";
    if (!donemde) sinif += " bos";
    else {
      if (koyuAy && t.slice(0, 7) !== koyuAy) sinif += " soluk-ay";
      if (t > bg) sinif += " ileri";
      if (t === bg) sinif += " bugun";
      const g = gunluk[t];
      if (g && g.gelir) ic += '<span class="m gelir-renk">' + kisa(g.gelir) + "</span>";
      if (g && g.gider) ic += '<span class="m gider-renk">' + kisa(g.gider) + "</span>";
      const pl = planli[t];
      if (pl && pl.gelir && !(g && g.gelir)) ic += '<span class="m gelir-renk" style="font-style:italic;opacity:.75">' + kisa(pl.gelir) + "</span>";
      if (pl && pl.gider && !(g && g.gider)) ic += '<span class="m gider-renk" style="font-style:italic;opacity:.75">' + kisa(pl.gider) + "</span>";
      if (sonOdemeler.has(t)) ic += '<span class="nokta" aria-label="Kart son ödeme günü"></span>';
    }
    hafta += donemde
      ? '<button type="button" class="' + sinif + '" data-is="gun-ac" data-tarih="' + t + '" aria-label="' + esc(uzunTarih(t, true)) + '">' + ic + "</button>"
      : '<div class="' + sinif + '" aria-hidden="true">' + ic + "</div>";
    if (i % 7 === 6) { haftalar += '<div class="hafta">' + hafta + "</div>"; hafta = ""; }
  }
  const buDonem = buDonemAyi();
  const kalan = y2(top.gelir - top.gider);
  return '<div class="yigin">' + takvimBantlari() +
    '<div class="takvim-bas" style="position:relative;margin-top:4px">' +
    '<button type="button" class="ikon-dugme" data-is="takvim-kaydir" data-n="-1" aria-label="Önceki dönem">' + simge("geri", "#F2F4F7") + "</button>" +
    '<div class="orta"><b>' + esc(ar.metin) + "</b>" + (donemGunu() !== 1 ? "<small>Dönem: " + esc(ayAdi(ay)) + "</small>" : "") + "</div>" +
    (ay !== buDonem ? '<button type="button" class="kucuk-dugme mavi bugun-dugme" data-is="takvim-bugun">Bugün</button>' : "") +
    '<button type="button" class="ikon-dugme" data-is="takvim-kaydir" data-n="1" aria-label="Sonraki dönem">' + simge("ileri", "#F2F4F7") + "</button></div>" +
    '<div class="kutu ozet-serit">' +
    '<div><small>Gelir</small><b class="gelir-renk">' + tl(top.gelir) + "</b></div>" +
    '<div><small>Gider</small><b class="gider-renk">' + tl(top.gider) + "</b></div>" +
    '<div><small>Kalan</small><b>' + tlIsaretli(kalan).replace("+", "") + "</b></div></div>" +
    '<div style="display:flex;flex-direction:column;gap:4px">' +
    '<div class="gun-adlari">' + GUNLER_KISA.map(g => "<div>" + g + "</div>").join("") + "</div>" +
    '<div class="ay-izgara" id="ay-izgara">' + haftalar + "</div></div></div>";
};

TIK["takvim-kaydir"] = el => { UI.takvimAy = ayKaydir(UI.takvimAy, +el.dataset.n); ciz(); };
TIK["takvim-bugun"] = () => { UI.takvimAy = buDonemAyi(); ciz(); };
TIK["gun-ac"] = el => gunPaneliAc(el.dataset.tarih);

// Sağa-sola kaydırarak dönem değiştir
function takvimKaydirmaKur() {
  let x0 = null, y0 = 0;
  document.addEventListener("touchstart", e => {
    if (UI.sekme !== "takvim" || UI.yigin.length || UI.paneller.length || !e.target.closest("#ay-izgara")) { x0 = null; return; }
    x0 = e.touches[0].clientX; y0 = e.touches[0].clientY;
  }, { passive: true });
  document.addEventListener("touchend", e => {
    if (x0 === null) return;
    const dx = e.changedTouches[0].clientX - x0, dy = e.changedTouches[0].clientY - y0;
    x0 = null;
    if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 1.5) { UI.takvimAy = ayKaydir(UI.takvimAy, dx < 0 ? 1 : -1); ciz(); }
  }, { passive: true });
}

// ---------- Gün paneli ----------
// Bir güne ait satırlar (kayıtlar, havaleler, kart son ödemeleri); ücret kayıtları asıl kaydın altında ayrı satır olarak durur
function gunSatirlari(tarih) {
  const l = [];
  D.kayitlar.forEach(k => {
    if (k.tarih !== tarih) return;
    if (k.tip === "iade") { l.push({ saat: k.saat || "", html: iadeSatiri(k) }); return; }
    const isaret = k.tip === "gelir" ? 1 : -1;
    let alt = hesapAdi(k.hesapId) + (k.saat ? " · " + k.saat : "");
    if (k.taksitGrup) alt += " · Taksit " + k.taksitNo + "/" + k.taksitSayisi;
    let ad = kalemAdi(k);
    if (k.baskasina && k.not && k.kalemId === KALEM_BASKASINA) ad = k.not;
    else if (k.not && !k.baskasina) alt += " · " + k.not;
    l.push({ saat: k.saat || "", html: satirHtml(ad, alt, isaret * k.tutar, 'data-is="kayit-duzenle" data-id="' + k.id + '"', tarih > bugun()) });
  });
  D.havaleler.forEach(t => {
    if (t.tarih !== tarih) return;
    l.push({ saat: t.saat || "", html: satirHtml(havaleAdi(t), hesapAdi(t.kaynak) + " → " + hesapAdi(t.hedef) + (t.saat ? " · " + t.saat : ""), null, 'data-is="havale-duzenle" data-id="' + t.id + '"', tarih > bugun(), t.tutar) });
  });
  // Kredi taksitleri (ödenmemiş)
  D.borclar.filter(b => b.tur === "kredi").forEach(b => {
    const d = krediDurumu(b);
    if (!d.acik.includes(tarih)) return;
    const gecti = tarih <= bugun();
    l.push({ saat: "98", html: '<div class="satir' + (gecti ? "" : " planli") + '" style="opacity:1"><span class="ana"' + (gecti ? "" : ' style="opacity:.6"') + "><b>" + esc(b.ad) + "</b><small" + (gecti ? ' class="uyari-renk"' : "") + ">" +
      (gecti ? "⚠ Ödenmedi · " : "") + (d.tarihler.indexOf(tarih) + 1) + "/" + b.taksitSayisi + " taksit · " + esc(hesapAdi(b.odemeHesapId)) + '</small></span><span class="tutar">' + tl(b.taksit) + "</span>" +
      '<button type="button" class="kucuk-dugme mavi" data-is="borc-ode" data-id="' + b.id + '" data-t="' + tarih + '">Öde</button></div>' });
  });
  const tk = tekrarGunSatirlari(tarih);
  if (tk) l.push({ saat: "97", html: tk });
  tumHesaplar().filter(kartMi).forEach(h => {
    const s = kartDurumu(h);
    if (s.ekstre && s.ekstre.kalan > 0 && s.ekstre.sonOdeme === tarih)
      l.push({ saat: "99", html: satirHtml(h.ad + " son ödeme", "Ekstreye kalan", null, 'data-is="kart-ac" data-id="' + h.id + '"', false, s.ekstre.kalan, true) });
  });
  return l.sort((a, b) => a.saat < b.saat ? 1 : -1).map(x => x.html).join("");
}
function havaleAdi(t) {
  const h = hesapBul(t.hedef);
  return kartMi(h) ? yonelme(h.ad) + " ödeme" : "Havale";
}
// Ortak satır: miktar işaretliyse renkli; nötrse (havale) beyaz
function satirHtml(ad, alt, miktar, veri, planli, notr, uyari) {
  const tutar = miktar !== null && miktar !== undefined
    ? '<span class="tutar ' + (miktar > 0 ? "gelir-renk" : "gider-renk") + '">' + tlIsaretli(miktar) + "</span>"
    : '<span class="tutar' + (uyari ? " uyari-renk" : "") + '">' + tl(notr) + "</span>";
  return '<button type="button" class="satir' + (planli ? " planli" : "") + '" ' + veri + '><span class="ana"><b>' + esc(ad) + "</b><small>" + esc(alt) + "</small></span>" + tutar + "</button>";
}
TIK["kayit-duzenle"] = el => kayitDuzenle(el.dataset.id);
TIK["havale-duzenle"] = el => havaleDuzenle(el.dataset.id);

function gunPaneliAc(tarih) {
  panelAc(() => {
    let gelir = 0, gider = 0;
    D.kayitlar.forEach(k => { if (k.tarih === tarih && k.tip !== "iade") k.tip === "gelir" ? gelir += k.tutar : gider += k.tutar; });
    const satirlar = gunSatirlari(tarih);
    return {
      baslik: uzunTarih(tarih),
      altBaslik: GUNLER[haftaGunu(tarih)] + (tarih > bugun() ? " · planlı" : ""),
      sag: '<div style="text-align:right;margin-right:4px;display:flex;flex-direction:column;gap:2px">' +
        (gelir ? '<b class="say gelir-renk" style="font-size:15px">+' + tl(gelir) + "</b>" : "") +
        (gider ? '<b class="say gider-renk" style="font-size:15px">−' + tl(gider) + "</b>" : "") + "</div>",
      govde: (satirlar ? '<div class="kutu">' + satirlar + "</div>" : '<div class="bos-durum">Bu günde kayıt yok.</div>') + '<div style="height:64px"></div>',
      sonra: kutu => {
        // Sağ altta yuvarlak + (o güne kayıt)
        const b = document.createElement("button");
        b.type = "button"; b.setAttribute("aria-label", "Bu güne kayıt ekle"); b.dataset.is = "gune-kayit"; b.dataset.tarih = tarih;
        b.style.cssText = "position:absolute;right:20px;bottom:calc(var(--alt) + 20px);width:56px;height:56px;border-radius:28px;border:none;background:var(--vurgu);display:flex;align-items:center;justify-content:center;box-shadow:0 6px 20px rgba(0,0,0,.45)";
        b.innerHTML = simge("arti", "#0A1530", 26);
        kutu.appendChild(b);
      }
    };
  });
}
TIK["gune-kayit"] = el => kayitAc({ tarih: el.dataset.tarih });

// ---------- Takvim üstü uyarı bantları ----------
// Ödenmemiş kredi taksiti; yedek uyarısı (sadece Pazartesi, son 7 günde yedek yoksa; "Sonra" o gün için gizler)
function takvimBantlari() {
  let html = "";
  const odenmemis = [];
  D.borclar.filter(b => b.tur === "kredi").forEach(b => krediDurumu(b).odenmemis.forEach(t => odenmemis.push({ b, t })));
  if (odenmemis.length) {
    const o = odenmemis[0];
    html += '<div class="kutu kutu-ic" style="display:flex;align-items:center;gap:10px;border-color:var(--uyari)">' + simge("uyari", "#F2A65A", 20) +
      '<div style="flex:1;font-size:14px">' + (odenmemis.length === 1 ? esc(o.b.ad) + " taksiti ödenmedi · " + kisaTarih(o.t) + " · " + tl(o.b.taksit) : odenmemis.length + " kredi taksiti ödenmedi") + "</div>" +
      (odenmemis.length === 1 ? '<button type="button" class="kucuk-dugme mavi" data-is="borc-ode" data-id="' + o.b.id + '" data-t="' + o.t + '">Öde</button>' : '<button type="button" class="kucuk-dugme mavi" data-sekme="borc">Gör</button>') + "</div>";
  }
  const bg = bugun();
  const veriVar = D.kayitlar.length || D.havaleler.length || D.borclar.length || D.birikimler.length;
  const sonYedek = D.ayarlar.sonYedek;
  if (veriVar && haftaGunu(bg) === 0 && (!sonYedek || gunFarki(sonYedek, bg) >= 7) && D.ayarlar.yedekErtele !== bg) {
    html += '<div class="kutu kutu-ic" style="display:flex;align-items:center;gap:10px">' + simge("uyari", "#7AA7FF", 20) +
      '<div style="flex:1;font-size:14px">' + (sonYedek ? gunFarki(sonYedek, bg) + " gündür yedek alınmadı" : "Henüz yedek alınmadı") + "</div>" +
      '<button type="button" class="kucuk-dugme mavi" data-is="yedek-sayfa">Yedek al</button><button type="button" class="kucuk-dugme" data-is="yedek-sonra">Sonra</button></div>';
  }
  return html;
}
TIK["yedek-sonra"] = () => { D.ayarlar.yedekErtele = bugun(); kaydet("ayarlar"); ciz(); };
TIK["yedek-sayfa"] = () => { UI.sekme = "ayarlar"; UI.yigin = []; altSayfaAc({ tip: "yedek" }); };

// Başkasından gelen para / iade satırı (gelir sayılmaz; bağlıysa hangi harcamanın geri ödemesi olduğu yazar)
function iadeSatiri(k, tarihli) {
  const h = iadeHarcamasi(k);
  const alt = (tarihli ? kisaTarih(k.tarih) + " · " : "") + hesapAdi(k.hesapId) + (h ? " · " + kalemAdi(h) + (k.magaza ? " iadesi" : " geri ödemesi") : "") + (k.not ? " · " + k.not : "");
  return '<button type="button" class="satir" data-is="kayit-duzenle" data-id="' + k.id + '"><span class="ana"><b>' + esc(iadeAdi(k)) + '</b><small>' + esc(alt) +
    '</small></span><span class="tutar">+' + tl(k.tutar) + "</span></button>";
}
