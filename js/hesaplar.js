// =====================================================
// HESAPLAR
// Liste (başlıklara göre), toplam varlık, kartların "Ödenecek" toplamı.
// Hesap ayrıntısı (aylara göre hareketler), kart ayrıntısı (ekstre, limit dağılımı, taksitler,
// sabit "Borcu öde / Asgariyi öde"), bu dönemin harcamaları ve bankayla eşitleme.
// =====================================================

function hesapSimgesi(h) {
  const tur = hesapTuru(h);
  return simge(tur === "kart" ? "kart" : tur === "banka" ? "banka" : "nakit", "#7AA7FF", 22);
}

EKRANLAR.hesaplar = function () {
  const nv = netVarlik();
  let html = '<div class="yigin">' + netVarlikKarti(nv);
  D.hesaplar.basliklar.forEach(bs => {
    const l = gorunurHesaplar().filter(h => h.baslikId === bs.id);
    if (!l.length && bs.tur !== "kart") return;
    let sag = "";
    if (bs.tur === "kart" && l.length) {
      const t = kartlardaOdenecek();
      sag = '<span>Ödenecek <b class="say" style="color:var(--yazi)">' + tl(t) + "</b></span>";
    }
    html += '<div class="bolum"><div class="bolum-baslik"><button type="button" style="background:none;border:none;padding:0;color:inherit;font:inherit;text-align:left" data-is="baslik-duzenle" data-id="' + bs.id + '">' + esc(bs.ad) + "</button>" + sag + "</div>";
    if (!l.length) { html += '<div class="kutu bos-durum">Henüz kart yok.</div></div>'; return; }
    html += '<div class="kutu">' + l.map(h => {
      let alt, tutar;
      if (kartMi(h)) {
        const s = kartDurumu(h);
        // Büyük rakam ödenecek ekstre (o bitince sıradaki, 1.9.2; son ödemesi geçtiyse kırmızı), altında kartın bütün borcu.
        // Kesim günü girilmemiş kartta ikisi aynı.
        const g = s.gosterilen;
        alt = !(s.kullanilan > 0) ? "Borç yok" : g ? "Toplam borç " + tl(s.kullanilan) : "Toplam borç";
        tutar = '<span class="tutar' + (g && g.gecti ? " gider-renk" : "") + '">' + tl(g ? g.tutar : s.kullanilan) + "</span>";
      } else {
        alt = bs.ad === "Nakit" ? "Nakit" : "Banka";
        const b = bakiye(h);
        tutar = '<span class="tutar' + (b < 0 ? " gider-renk" : "") + '">' + tlIsaretli(b).replace("+", "") + "</span>";
      }
      return '<button type="button" class="satir" data-is="hesap-ac" data-id="' + h.id + '">' + hesapSimgesi(h) +
        '<span class="ana"><b>' + esc(h.ad) + "</b><small>" + esc(alt) + "</small></span>" + tutar + "</button>";
    }).join("") + "</div></div>";
  });
  const gizli = gizliKartlar();
  if (gizli.length) {
    const t = y2(gizli.reduce((a, h) => a + kartDurumu(h).kullanilan, 0));
    html += '<div class="kutu"><button type="button" class="satir" data-is="ayar-ac" data-tip="gizliKartlar">' + simge("kart", "#9AA3B2", 22) + '<span class="ana"><b>Gizli kartlar</b><small>' + gizli.length + ' kart</small></span><span class="tutar">' + (t ? "−" : "") + tl(t) + "</span></button></div>";
  }
  html += '<div style="display:flex;gap:10px"><button type="button" class="ekle-dugme" data-is="hesap-ekle">' + simge("arti", "#7AA7FF", 20, 2) + 'Hesap ekle</button><button type="button" class="ekle-dugme" style="flex:0 0 auto;width:auto;padding:0 18px" data-is="baslik-yeni">' + simge("arti", "#7AA7FF", 20, 2) + "Başlık</button></div></div>";
  return html;
};

TIK["hesap-ac"] = el => {
  const h = hesapBul(el.dataset.id);
  if (!h) return;
  altSayfaAc({ tip: kartMi(h) ? "kart" : "hesap", id: h.id });
};
TIK["kart-ac"] = el => { tumPanelleriKapat(); UI.sekme = "hesaplar"; UI.yigin = []; altSayfaAc({ tip: "kart", id: el.dataset.id }); };

// ---------- Hesap ayrıntısı ----------
ALT_SAYFALAR.hesap = function (s) {
  const h = hesapBul(s.id);
  if (!h) return { baslik: "Hesap", govde: "" };
  const b = bakiye(h), ileri = ileriEtki(h);
  let html = '<div class="yigin"><div class="kutu kutu-ic"><div class="soluk" style="font-size:13px">Güncel bakiye</div>' +
    '<div class="buyuk-tutar' + (b < 0 ? " gider-renk" : "") + '">' + tlIsaretli(b).replace("+", "") + "</div>" +
    (ileri ? '<div class="soluk say" style="font-size:13px;margin-top:4px">İleri tarihli ' + tlIsaretli(ileri) + "</div>" : "") + "</div>";
  html += hareketListesi(h);
  html += "</div>";
  return {
    baslik: h.ad, govde: html, arti: true,
    sag: '<button type="button" class="ikon-dugme" data-is="hesap-duzenle" data-id="' + h.id + '" aria-label="Hesabı düzenle">' + simge("duzenle", "#F2F4F7") + "</button>"
  };
};
// Aylara göre hareketler (en yeni üstte)
function hareketListesi(h) {
  const l = hareketler(h.id).slice().sort((a, b) => (b.tarih + b.saat).localeCompare(a.tarih + a.saat));
  if (!l.length) return '<div class="kutu bos-durum">Henüz hareket yok.</div>';
  const aylar = {};
  l.forEach(m => { (aylar[m.tarih.slice(0, 7)] = aylar[m.tarih.slice(0, 7)] || []).push(m); });
  return Object.keys(aylar).sort().reverse().map(ay => {
    const ml = aylar[ay];
    const giren = ml.filter(m => m.miktar > 0).reduce((t, m) => t + m.miktar, 0), cikan = ml.filter(m => m.miktar < 0).reduce((t, m) => t - m.miktar, 0);
    return '<div class="bolum"><div class="bolum-baslik"><span>' + ayAdi(ay) + '</span><span class="say">' +
      (giren ? '<span class="gelir-renk">+' + sayi(giren) + "</span>" : "") + (giren && cikan ? " · " : "") + (cikan ? '<span class="gider-renk">−' + sayi(cikan) + "</span>" : "") +
      '</span></div><div class="kutu">' + ml.map(hareketSatiri).join("") + "</div></div>";
  }).join("");
}
function hareketSatiri(m) {
  const planli = m.tarih > bugun();
  if (m.tur === "kayit") {
    const k = m.k;
    if (k.tip === "iade") return iadeSatiri(k, true);
    let ad = kalemAdi(k);
    if (k.baskasina && k.not && k.kalemId === KALEM_BASKASINA) ad = k.not;
    let alt = uzunTarih(k.tarih) + (k.taksitGrup ? " · Taksit " + k.taksitNo + "/" + k.taksitSayisi : "") + (k.not && !k.baskasina ? " · " + k.not : "");
    return satirHtml(ad, alt, m.miktar, 'data-is="kayit-duzenle" data-id="' + k.id + '"', planli);
  }
  if (m.tur === "havale") {
    const t = m.t;
    const ad = m.giden ? (kartMi(hesapBul(t.hedef)) ? yonelme(hesapAdi(t.hedef)) + " ödeme" : yonelme(hesapAdi(t.hedef)) + " havale") : ayrilma(hesapAdi(t.kaynak)) + " gelen";
    return satirHtml(ad, uzunTarih(t.tarih) + " · Havale", m.miktar, 'data-is="havale-duzenle" data-id="' + t.id + '"', planli);
  }
  // Birikim ve borç hareketleri (1.5.4: önceden yanlışlıkla "Bankayla eşitleme" yazıyordu)
  if (m.tur === "birikim") return satirHtml((m.miktar < 0 ? "Birikime yatırıldı: " : "Birikimden çekildi: ") + m.s.ad, uzunTarih(m.tarih) + " · Birikim", m.miktar, 'data-is="birikim-ac" data-id="' + m.s.id + '"', planli);
  if (m.tur === "borcodeme") return satirHtml("Borç ödemesi: " + m.b.ad, uzunTarih(m.tarih) + " · Borç", m.miktar, 'data-is="borc-ac" data-id="' + m.b.id + '"', planli);
  if (m.tur === "borcgiris") return satirHtml("Borç alındı: " + m.b.ad, uzunTarih(m.tarih) + " · Borç", m.miktar, 'data-is="borc-ac" data-id="' + m.b.id + '"', planli);
  return satirHtml("Bankayla eşitleme", uzunTarih(m.tarih) + " · Düzeltme", m.miktar, 'data-is="esitleme-bilgi"', planli);
}
TIK["esitleme-bilgi"] = () => bildir("Eşitlemeleri Ayarlar › Eşitlemeler’den gidere ya da gelire çevirebilirsin.");

// ---------- Gizli kartlar (1.8) ----------
ALT_SAYFALAR.gizliKartlar = () => {
  const l = gizliKartlar();
  return {
    baslik: "Gizli kartlar",
    govde: '<div class="yigin">' + (l.length ? '<div class="kutu">' + l.map(h => { const b = kartDurumu(h).kullanilan; return '<button type="button" class="satir" data-is="hesap-ac" data-id="' + h.id + '">' + hesapSimgesi(h) + '<span class="ana"><b>' + esc(h.ad) + '</b></span><span class="tutar">' + (b ? "−" : "") + tl(b) + "</span></button>"; }).join("") + "</div>" : '<div class="kutu bos-durum">Gizli kart yok.</div>') +
      '<div class="bilgi-yazi" style="padding:0 4px">Borçları net varlıkta sayılmaya devam eder. Yeniden kullanmak için karta girip “Kartı göster”e dokun.</div></div>'
  };
};
TIK["kart-goster"] = el => { const h = hesapBul(el.dataset.id); delete h.gizli; delete h.silindi; kaydet("hesaplar"); UI.yigin = []; ciz(true); bildir(h.ad + " yeniden görünüyor"); };

// ---------- Kart ayrıntısı ----------
ALT_SAYFALAR.kart = function (s) {
  const h = hesapBul(s.id);
  if (!h) return { baslik: "Kart", govde: "" };
  const st = kartDurumu(h);
  const e = st.ekstre, g = st.gosterilen;
  const duzenle = '<button type="button" class="ikon-dugme" data-is="hesap-duzenle" data-id="' + h.id + '" aria-label="Kartı düzenle">' + simge("duzenle", "#F2F4F7") + "</button>";
  let html = '<div class="yigin">';
  if (h.gizli || h.silindi) html += '<button type="button" class="ekle-dugme" data-is="kart-goster" data-id="' + h.id + '">Kartı göster</button>';
  // Üst kart: ödenecek ekstre (o bitince sıradaki, 1.9.2) + kullanılabilir
  html += '<div class="kutu kutu-ic">';
  if (e) {
    if (!g.siradaki) html += '<div class="soluk" style="font-size:13px">Bu ekstreye kalan</div><div class="buyuk-tutar' + (e.gecti ? " gider-renk" : "") + '">' + tl(e.kalan) + "</div>";
    else html += '<div class="soluk" style="font-size:13px">Sıradaki ekstre</div><div class="buyuk-tutar' + (g.tutar > 0 ? '">' + tl(g.tutar) : ' gelir-renk">Borç yok') + "</div>" +
      (g.fazla > 0 ? '<div class="soluk say" style="font-size:13px;margin-top:2px">Fazla ödeme ' + tl(g.fazla) + " · sonraki ekstreden düşer</div>" : "");
  } else html += '<div class="soluk" style="font-size:13px">Kart borcu</div><div class="buyuk-tutar">' + tl(st.kullanilan) + "</div>";
  html += '<div class="bilgi-izgara" style="margin-top:16px">' +
    (st.kullanilabilir !== null ? "<div><small>Kullanılabilir</small><b>" + tl(st.kullanilabilir) + "</b></div>" : "<div><small>Toplam borç</small><b>" + tl(st.kullanilan) + "</b></div>") +
    (e ? "<div><small>Hesap kesim</small><b>" + kisaTarih(g.kesim) + "</b></div><div><small>Son ödeme</small><b" + (g.gecti ? ' class="gider-renk"' : "") + ">" + kisaTarih(g.sonOdeme) + (g.gecti ? " · geçti" : "") + "</b></div>" +
      (e.asgari > 0 && e.kalan > 0 ? "<div><small>Asgari ödeme</small><b>" + (e.asgariKalan > 0 ? tl(e.asgariKalan) : "Ödendi") + "</b></div>" : "") : "") +
    "</div></div>";
  if (!e) html += '<div class="bilgi-yazi" style="padding:0 4px">Hesap kesim ve son ödeme gününü girersen ekstre, son ödeme ve asgari ödeme burada görünür.</div>';
  else {
    // Bankayla eşitle · Bu dönemin harcamaları
    html += '<div class="kutu">' +
      '<button type="button" class="satir" data-is="kart-esitle" data-id="' + h.id + '">' + simge("esitle", "#7AA7FF", 20) + '<span class="ana"><b>Bankayla eşitle</b></span>' + simge("sag", "#9AA3B2", 18) + "</button>" +
      '<button type="button" class="satir" data-is="kart-harcamalar" data-id="' + h.id + '">' + simge("liste", "#7AA7FF", 20) + '<span class="ana"><b>Bu dönemin harcamaları</b><small>' + kisaTarih(e.donemBas) + " – " + kisaTarih(e.donemSon) + "</small></span>" + simge("sag", "#9AA3B2", 18) + "</button></div>";
  }
  // Limit dağılımı
  if (st.limit > 0) {
    const parca = [
      ["Bu ekstreye ait", e ? e.kalan : 0, "#FF8A7A"],
      ["Bu dönem", e ? st.buDonem : st.kullanilan, "#F2A65A"],
      ["Sonraki aylara ait taksitler", e ? st.sonrakiTaksit : 0, "#A99BF0"],
      ["Kullanılabilir", Math.max(0, st.kullanilabilir), "var(--kenar2)"]
    ].filter(p => p[1] > 0 || p[0] === "Kullanılabilir");
    html += '<div class="bolum"><div class="bolum-baslik"><span>Limit dağılımı</span><span class="say">' + tl(st.limit) + '</span></div><div class="kutu kutu-ic">' +
      '<div class="serit" role="img" aria-label="Limit dağılımı">' + parca.map(p => '<div style="flex:' + p[1] + ";background:" + p[2] + '"></div>').join("") + "</div>" +
      '<div class="lejant">' + parca.map(p => '<div><i style="background:' + p[2] + '"></i><span>' + p[0] + "</span><b>" + tl(p[1]) + "</b></div>").join("") + "</div></div></div>";
  }
  // Taksitler
  if (e) {
    const tk = kartTaksitleri(h);
    if (tk.aylar.some(a => a.tutar > 0) || tk.devam.length) {
      const enCok = Math.max(...tk.aylar.map(a => a.tutar), 1);
      html += '<div class="bolum"><div class="bolum-baslik"><span>Sıradaki ekstredeki taksitler</span><span class="say" style="color:var(--yazi)">' + tl(tk.buAy) + '</span></div><div class="kutu kutu-ic">' +
        '<div class="cubuk-grafik" role="img" aria-label="Önümüzdeki ekstrelere düşen taksitler">' + tk.aylar.map((a, i) =>
          "<div>" + (a.tutar ? "<em>" + sayi(a.tutar) + "</em>" : "") + '<div class="c' + (i ? " sonra" : "") + '" style="height:' + Math.max(3, a.tutar / enCok * 90) + 'px"></div><small>' + a.etiket + "</small></div>").join("") + "</div></div></div>";
      if (tk.devam.length) html += '<div class="bolum"><div class="bolum-baslik"><span>Devam eden taksitler</span></div><div class="kutu">' + tk.devam.map(d =>
        '<div class="satir"><span class="ana"><b>' + esc(d.ad) + "</b><small>" + d.odenen + "/" + d.sayi + ' taksit karta yansıdı</small></span><span class="tutar">' + tl(d.aylik) + ' <span class="soluk" style="font-weight:500">/ ay</span></span></div>').join("") + "</div></div>";
    }
  }
  html += "</div>";
  // Sabit alt düğmeler
  let alt = "";
  // Borcu öde (1.9.5): ekrandaki ekstre (kesilen ödenmemişse onun kalanı, bittiyse sıradaki); ikisi de yoksa kartın bütün borcu
  const odenecek = (g && g.tutar) || st.kullanilan;
  if (st.kullanilan > 0) {
    alt = '<button type="button" class="dugme" data-is="kart-ode" data-id="' + h.id + '" data-tutar="' + odenecek + '"><span>Borcu öde</span><small>' + tl(odenecek) + "</small></button>";
    if (e && e.asgariKalan > 0 && e.asgariKalan < e.kalan) alt += '<button type="button" class="dugme ikincil" data-is="kart-ode" data-id="' + h.id + '" data-tutar="' + e.asgariKalan + '"><span>Asgariyi öde</span><small style="color:var(--soluk)">' + tl(e.asgariKalan) + "</small></button>";
  }
  return { baslik: h.ad, govde: html, sabitAlt: alt, sag: duzenle };
};
TIK["kart-ode"] = el => kayitAc({ tip: "havale", hedef: el.dataset.id, tutar: +el.dataset.tutar });

// ---------- Bu dönemin harcamaları ----------
TIK["kart-harcamalar"] = el => altSayfaAc({ tip: "kartHarcama", id: el.dataset.id });
ALT_SAYFALAR.kartHarcama = function (s) {
  const h = hesapBul(s.id);
  const st = kartDurumu(h);
  const e = st.ekstre;
  const l = hareketler(h.id).filter(m => m.tarih >= e.donemBas && m.tarih <= e.donemSon && m.tarih <= bugun() && m.miktar < 0)
    .sort((a, b) => (b.tarih + b.saat).localeCompare(a.tarih + a.saat));
  const top = l.reduce((t, m) => t - m.miktar, 0);
  let html = '<div class="yigin"><div class="kutu kutu-ic"><div class="soluk" style="font-size:13px">Bu dönem harcanan</div><div class="buyuk-tutar">' + tl(top) + "</div></div>";
  if (!l.length) html += '<div class="kutu bos-durum">Bu dönemde harcama yok.</div>';
  const gunler = {};
  l.forEach(m => { (gunler[m.tarih] = gunler[m.tarih] || []).push(m); });
  Object.keys(gunler).sort().reverse().forEach(t => {
    html += '<div class="bolum"><div class="bolum-baslik"><span>' + uzunTarih(t) + ", " + GUNLER[haftaGunu(t)] + '</span></div><div class="kutu">' + gunler[t].map(m => {
      if (m.tur === "kayit") {
        const k = m.k;
        const ad = k.baskasina && k.not && k.kalemId === KALEM_BASKASINA ? k.not : kalemAdi(k);
        return satirHtml(ad, k.taksitGrup ? "Taksit " + k.taksitNo + "/" + k.taksitSayisi : grupAdi(k), null, 'data-is="kayit-duzenle" data-id="' + k.id + '"', false, k.tutar);
      }
      return hareketSatiri(m);
    }).join("") + "</div></div>";
  });
  return { baslik: "Bu dönemin harcamaları", altBaslik: h.ad + " · " + kisaTarih(e.donemBas) + " – " + kisaTarih(e.donemSon), govde: html + "</div>" };
};

// ---------- Bankayla eşitle ----------
// Kart ekranında görünen ekstre eşitlenir (1.9.2). Kesilen ekstre ödenmemişse bankadaki kalan borç yazılır, fark kesimden
// bir gün önceye eklenir. Ödenmişse sıradaki ekstrenin bugüne kadar biriken borcu yazılır (ileri tarihli taksitler
// bankada henüz görünmediği için sayılmaz), fark bugüne eklenir.
function esitlemeBilgisi(h) {
  const e = kartDurumu(h).ekstre, g = kartDurumu(h).gosterilen, gun = kisaTarih(g.kesim);
  if (!g.siradaki) return { mevcut: g.tutar, tarih: gunEkle(e.kesim, -1), etiket: gun + " ekstresinden bankada kalan borç", uygulamada: "Uygulamada kalan" };
  const bg = bugun();
  return { mevcut: g.biriken, tarih: bg < e.donemBas ? e.donemBas : bg, etiket: gun + " ekstresi için bankada şu ana kadar biriken borç", uygulamada: "Uygulamada bugüne kadar" };
}
TIK["kart-esitle"] = el => {
  const h = hesapBul(el.dataset.id);
  let banka = "";
  panelAc(() => {
    const e = esitlemeBilgisi(h);
    const b = tutarOku(banka);
    const fark = banka !== "" ? y2(b - e.mevcut) : null;
    return {
      baslik: "Bankayla eşitle", altBaslik: h.ad,
      govde: '<div class="alan"><label for="f-banka">' + e.etiket + '</label><div class="girdi buyuk"><input id="f-banka" data-esitle inputmode="decimal" placeholder="0" value="' + esc(banka) + '" autocomplete="off"><span class="birim">₺</span></div></div>' +
        '<div class="kutu"><div class="satir"><span class="ana"><b>' + e.uygulamada + '</b></span><span class="tutar">' + tlAcik(e.mevcut).replace("-", "−") + "</span></div>" +
        '<div class="satir"><span class="ana"><b>Düzeltme</b></span><span class="tutar" id="esitle-fark">' + (fark === null ? "—" : fark === 0 ? "Fark yok" : (fark > 0 ? "+" : "−") + tlAcik(Math.abs(fark))) + "</span></div></div>",
      ayak: '<button type="button" class="dugme" data-is="esitle-kaydet" data-id="' + h.id + '">Eşitle</button>',
      sonra: kutu => {
        const i = kutu.querySelector("[data-esitle]");
        i.addEventListener("input", () => {
          banka = i.value;
          const f = y2(tutarOku(banka) - e.mevcut);
          $("esitle-fark").textContent = banka === "" ? "—" : f === 0 ? "Fark yok" : (f > 0 ? "+" : "−") + tlAcik(Math.abs(f));
        });
      }
    };
  });
  TIK["esitle-kaydet"] = () => {
    if (banka === "") return bildir("Bankanın gösterdiği tutarı yaz.");
    const e = esitlemeBilgisi(h);
    const fark = y2(tutarOku(banka) - e.mevcut);
    if (fark !== 0) {
      D.esitlemeler.push({ id: uid(), hesapId: h.id, tarih: e.tarih, miktar: -fark, not: "" });
      kaydet("esitlemeler");
    }
    panelKapat(); ciz();
    bildir(fark === 0 ? "Zaten eşit" : "Eşitlendi");
  };
};

// ---------- Hesap ekle / düzenle ----------
let HF = null;
TIK["hesap-ekle"] = () => {
  HF = { yeni: true, ad: "", baslikId: (D.hesaplar.basliklar.find(b => b.tur === "banka") || D.hesaplar.basliklar[0]).id, bakiye: "", limit: "", kesim: "", sonOdeme: "", asgari: "", hata: "", silOnay: false };
  panelAc(hesapPaneli);
};
TIK["hesap-duzenle"] = el => {
  const h = hesapBul(el.dataset.id);
  const kart = kartMi(h);
  HF = {
    yeni: false, id: h.id, ad: h.ad, baslikId: h.baslikId,
    bakiye: kutuyaYaz(kart ? -(h.baslangic || 0) : h.baslangic || 0), limit: kutuyaYaz(h.limit || 0),
    kesim: h.kesimGunu ? String(h.kesimGunu) : "", sonOdeme: h.sonOdemeGunu ? String(h.sonOdemeGunu) : "", asgari: h.asgariOran ? String(h.asgariOran).replace(".", ",") : "",
    hata: "", silOnay: false
  };
  panelAc(hesapPaneli);
};
function hesapPaneli() {
  const bs = baslikBul(HF.baslikId);
  const kart = bs && bs.tur === "kart";
  const alan = (et, a, ek, birim) => '<div class="alan"><label for="h-' + a + '">' + et + '</label><div class="girdi"><input id="h-' + a + '" data-hf="' + a + '" value="' + esc(HF[a]) + '" ' + (ek || "") + ">" + (birim ? '<span class="birim" style="font-size:17px">' + birim + "</span>" : "") + "</div></div>";
  let g = alan("Ad", "ad", 'autocomplete="off" placeholder="Örn. Vadesiz hesap"');
  if (HF.yeni) g += cipSatiri("Başlık", D.hesaplar.basliklar.map(b => cip(esc(b.ad), b.id === HF.baslikId, 'data-is="hf-baslik" data-id="' + b.id + '"')).join(""));
  if (kart) {
    g += alan(HF.yeni ? "Şu anki kart borcu" : "Başlangıç borcu", "bakiye", 'inputmode="decimal" placeholder="0"', "₺");
    g += alan("Kart limiti", "limit", 'inputmode="decimal" placeholder="İsteğe bağlı"', "₺");
    g += '<div class="yan-yana">' + alan("Hesap kesim günü", "kesim", 'inputmode="numeric" placeholder="1–31"') + alan("Son ödeme günü", "sonOdeme", 'inputmode="numeric" placeholder="1–31"') + "</div>";
    g += alan("Asgari ödeme oranı", "asgari", 'inputmode="decimal" placeholder="Örn. 20"', "%");
  } else g += alan(HF.yeni ? "Şu anki bakiye" : "Başlangıç bakiyesi", "bakiye", 'inputmode="decimal" placeholder="0"', "₺");
  if (HF.hata) g += '<div class="hata-yazi" role="alert">' + esc(HF.hata) + "</div>";
  let ayak = "";
  if (!HF.yeni) ayak += '<button type="button" class="dugme tehlike' + (HF.silOnay ? " onay" : "") + '" style="flex:0 0 auto;width:auto;padding:0 18px" data-is="hf-sil">' + (HF.silOnay ? "Tekrar dokun" : "Sil") + "</button>";
  ayak += '<button type="button" class="dugme" data-is="hf-kaydet">Kaydet</button>';
  return {
    baslik: HF.yeni ? "Hesap ekle" : "Hesabı düzenle", govde: g, ayak,
    sonra: kutu => kutu.querySelectorAll("[data-hf]").forEach(i => i.addEventListener("input", () => { HF[i.dataset.hf] = i.value; }))
  };
}
TIK["hf-baslik"] = el => { HF.baslikId = el.dataset.id; HF.hata = ""; panelTazele(); };
TIK["hf-kaydet"] = () => {
  const ad = HF.ad.trim();
  if (!ad) { HF.hata = "Hesabın adını yaz."; return panelTazele(); }
  const kart = baslikBul(HF.baslikId).tur === "kart";
  const tutar = tutarOku(HF.bakiye);
  const veri = { ad, baslikId: HF.baslikId, baslangic: kart ? -tutar : tutar };
  if (kart) {
    const kesim = parseInt(HF.kesim, 10), son = parseInt(HF.sonOdeme, 10), asg = tutarOku(HF.asgari), limit = tutarOku(HF.limit);
    if ((HF.kesim && !(kesim >= 1 && kesim <= 31)) || (HF.sonOdeme && !(son >= 1 && son <= 31))) { HF.hata = "Gün 1 ile 31 arasında olmalı."; return panelTazele(); }
    if (!!HF.kesim !== !!HF.sonOdeme) { HF.hata = "Kesim günü ve son ödeme gününü birlikte gir."; return panelTazele(); }
    if (asg < 0 || asg > 100) { HF.hata = "Asgari ödeme oranı 0 ile 100 arasında olmalı."; return panelTazele(); }
    Object.assign(veri, { limit: limit || 0, kesimGunu: kesim || 0, sonOdemeGunu: son || 0, asgariOran: asg || 0 });
    if (limit > 0) {
      const mevcut = HF.yeni ? tutar : Math.max(0, kartDurumu(Object.assign({}, hesapBul(HF.id), veri)).kullanilan);
      if (limit + 0.001 < mevcut) { HF.hata = "Limit mevcut borçtan düşük olamaz."; return panelTazele(); }
    }
  }
  let ilkHesap = null; // ilk açılışta eklenen hesap yeni kayıtta seçili gelir
  if (HF.yeni) {
    const h = Object.assign({ id: uid() }, veri);
    if (HF.ilk) ilkHesap = h.id;
    if (kart) h.kesimSonraki = true; // yeni kartta kesim günü harcamaları sonraki ekstreye
    D.hesaplar.hesaplar.push(h);
  } else Object.assign(hesapBul(HF.id), veri);
  kaydet("hesaplar");
  if (ilkHesap) yaz("sifir_sonHesap", ilkHesap);
  HF = null; panelKapat(); ciz();
};
// Silme (hf-sil): ayarlar.js

// =====================================================
// NET VARLIK (Hesaplar'ın en üstü)
// Net varlık = kart dışı hesapların bakiyesi + birikim (güncel kurla TL) − kart borçları (ileri tarihli taksitler dahil;
//            ileri tarihli ödeme ve tek çekim harcama dahil değil, karta fazla ödenen para Hesaplar'a eklenir)
//            − kalan borçlar (güncel kurla TL; kuru olmayan döviz/altın sayılmaz, bu kartta yazılır).
// Grafik: son 12 ayın sonundaki net varlık. Geçmiş ay için: o güne kadarki hareketler; kartta o güne kadar yapılmış
// taksitli alışverişlerin ileri taksitleri de borç sayılır; borcun kalanı = bugünkü kalan + o günden sonra yapılan ödemeler
// (borcun başladığı tarih bilinmediği için o ayda da var sayılır). Döviz/altın hep bugünkü kurla.
// =====================================================
function netVarlik(tarih) {
  const t = tarih || bugun();
  let hesap = 0, kart = 0, birikim = 0, borc = 0;
  const kursuz = new Set(); // kuru hiç alınamadığı için katılmayan birimler (1.8: ekranda yazılır)
  tumHesaplar().forEach(h => {
    if (!kartMi(h)) { hesap += bakiye(h, t); return; }
    // O güne kadarki hareketler + o güne kadar alınmış taksitlerin sonraki taksitleri
    // (ileri tarihli ödeme ve tek çekim harcama sayılmaz; karta fazla ödenen para varlık sayılır)
    let b = -bakiye(h, t);
    const { l: taksitler, ilk: ilkTaksit } = birKez("taksit|" + h.id, () => {
      const l = D.kayitlar.filter(k => k.hesapId === h.id && k.taksitGrup), ilk = {};
      l.forEach(k => { if (k.taksitNo === 1) ilk[k.taksitGrup] = k.tarih; });
      return { l, ilk };
    });
    taksitler.forEach(k => { if (k.tarih > t && ilkTaksit[k.taksitGrup] && ilkTaksit[k.taksitGrup] <= t) b += k.tutar; });
    if (b >= 0) kart += b; else hesap -= b;
  });
  D.birikimler.forEach(s => {
    const m = s.hareketler.reduce((a, x) => a + (x.tarih <= t ? x.miktar : 0), 0);
    const v = tlKarsilik(s.birim, m);
    if (v !== null) birikim += v; else if (Math.abs(m) > 0.0004) kursuz.add(s.birim);
  });
  D.borclar.forEach(b => {
    const sonra = b.odemeler.reduce((a, o) => a + (o.tarih > t ? o.miktar : 0), 0);
    const kalan = Math.min(b.toplam, borcKalan(b) + sonra);
    const v = tlKarsilik(b.birim, kalan);
    if (v !== null) borc += v; else if (kalan > 0.0004) kursuz.add(b.birim);
  });
  const r = { hesap: y2(hesap), kart: y2(kart), birikim: y2(birikim), borc: y2(borc), kursuz: [...kursuz] };
  r.net = y2(r.hesap + r.birikim - r.kart - r.borc);
  return r;
}
// "Altın ve Euro toplama katılmadı, güncel fiyat alınamadı." + Yenile
function kursuzUyarisi(birimler) {
  if (!birimler.length) return "";
  const l = [...new Set(birimler.map(b => b.startsWith("ALTIN") ? "Altın" : birimAdi(b)))];
  const ad = l.length > 1 ? l.slice(0, -1).join(", ") + " ve " + l[l.length - 1] : l[0];
  return '<div style="display:flex;align-items:center;gap:8px;margin-top:10px">' + simge("uyari", "#F2A65A", 16) +
    '<span class="uyari-renk" style="flex:1;font-size:13px">' + ad + ' toplama katılmadı, güncel fiyat alınamadı.</span><button type="button" class="kucuk-dugme mavi" data-is="kur-yenile">Yenile</button></div>';
}
function netVarlikKarti(nv) {
  // Son 12 ayın sonu (bu ay için bugün)
  const bg = bugun(), noktalar = [];
  for (let i = 11; i >= 0; i--) {
    const ay = ayKaydir(bg.slice(0, 7), -i);
    const son = i === 0 ? bg : ay + "-" + ikiHane(aydakiGun(+ay.slice(0, 4), +ay.slice(5, 7)));
    noktalar.push({ ay, v: i === 0 ? nv.net : netVarlik(son).net });
  }
  const gecenAy = noktalar[10].v, fark = y2(nv.net - gecenAy);
  // Çizgi grafik
  const W = 320, H = 70, min = Math.min(...noktalar.map(n => n.v)), max = Math.max(...noktalar.map(n => n.v));
  const aralik = max - min || 1;
  const xy = noktalar.map((n, i) => [(i * W / 11).toFixed(1), (6 + (H - 12) * (1 - (n.v - min) / aralik)).toFixed(1)]);
  const cizgi = xy.map((p, i) => (i ? "L" : "M") + p[0] + " " + p[1]).join(" ");
  const son = xy[11];
  const grafik = '<svg class="nv-grafik" viewBox="0 0 ' + W + " " + H + '" preserveAspectRatio="none" role="img" aria-label="Son 12 ayda net varlık ' + esc(tl(noktalar[0].v)) + " → " + esc(tl(nv.net)) + '">' +
    '<path d="' + cizgi + " L" + W + " " + H + " L0 " + H + ' Z" fill="var(--vurgu)" fill-opacity="0.12"/>' +
    '<path d="' + cizgi + '" fill="none" stroke="var(--vurgu)" stroke-width="2" stroke-linejoin="round" vector-effect="non-scaling-stroke"/></svg>' +
    '<div class="nv-aylar">' + [0, 3, 6, 9, 11].map(i => '<span' + (i === 11 ? ' style="color:var(--yazi);font-weight:600"' : "") + ">" + AYLAR_KISA[+noktalar[i].ay.slice(5, 7) - 1] + "</span>").join("") + "</div>";
  return '<div class="kutu kutu-ic"><div class="soluk" style="font-size:13px">Net varlık</div>' +
    '<div style="display:flex;align-items:baseline;gap:10px;flex-wrap:wrap"><div class="buyuk-tutar' + (nv.net < 0 ? " gider-renk" : "") + '">' + tlIsaretli(nv.net).replace("+", "") + "</div>" +
    (fark ? '<b class="' + (fark > 0 ? "gelir-renk" : "gider-renk") + '" style="font-size:14px">' + tlIsaretli(fark) + " bu ay</b>" : "") + "</div>" + kursuzUyarisi(nv.kursuz) +
    grafik +
    '<div class="bilgi-izgara" style="margin-top:14px;padding-top:14px;border-top:1px solid var(--cizgi)">' +
    "<div><small>Hesaplar</small><b>" + tlIsaretli(nv.hesap).replace("+", "") + "</b></div>" +
    "<div><small>Birikim</small><b>" + tl(nv.birikim) + "</b></div>" +
    "<div><small>Toplam kart borcu</small><b" + (nv.kart > 0 ? ' class="gider-renk"' : "") + ">" + (nv.kart > 0 ? "−" : "") + tl(nv.kart) + "</b></div>" +
    "<div><small>Borçlar</small><b" + (nv.borc > 0 ? ' class="gider-renk"' : "") + ">" + (nv.borc > 0 ? "−" : "") + tl(nv.borc) + "</b></div></div></div>";
}
