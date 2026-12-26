// =====================================================
// YEDEK VE EXCEL
// Yedek: "butce-yedek-YYYY-AA-GG.json" (paylaşım menüsü ya da indirme). Geri yükleme BİRLEŞTİRİR:
// aynı kimlikli kayıt atlanır, hiçbir şey silinmez, başka uygulamanın dosyası reddedilir.
// Eski "butce" uygulamasının yedeği de kabul edilir: önce bu uygulamanın biçimine çevrilir (eskiYedekCevir).
// Excel: CSV (";" ayırıcı, ondalık virgül, GG.AA.YYYY, BOM).
// =====================================================

const YEDEK_ALANLARI = ["kayitlar", "havaleler", "esitlemeler", "borclar", "birikimler", "tekrarlar", "kategoriler", "hesaplar", "ayarlar", "etiketler"];

ALT_SAYFALAR.yedek = function () {
  const son = D.ayarlar.sonYedek;
  return {
    baslik: "Yedekle",
    govde: '<div class="yigin"><div class="kutu kutu-ic"><div class="soluk" style="font-size:13px">Son yedek</div><div style="font-size:20px;font-weight:700;margin-top:2px">' + (son ? uzunTarih(son, true) : "Henüz yok") + "</div></div>" +
      '<div class="kutu">' + ayarSatiri("yedek", "Yedek al", "", 'data-is="yedek-al"') +
      '<label class="satir" style="position:relative;cursor:pointer">' + simge("esitle", "#7AA7FF", 20) + '<span class="ana"><b>Yedekten geri yükle</b><small>Eski bütçe uygulamasının yedeği de olur. Var olan kayıtlar silinmez.</small></span>' +
      '<input type="file" accept=".json,application/json" data-yedek-dosya style="position:absolute;inset:0;opacity:0"></label>' +
      ayarSatiri("liste", "Excel’e aktar", "", 'data-is="excel-aktar"') +
      (ayrilanBozuklar().length ? ayarSatiri("uyari", "Okunamayan eski veri", "", 'data-is="bozuk-ayrilan"') : "") + "</div>" +
      '<div class="bilgi-yazi" style="padding:0 4px">Veriler sadece bu telefonda durur. Telefon değişirse ya da Safari verileri silinirse yedek dosyası olmadan geri gelmez; ara sıra yedek alıp dosyayı iCloud Drive’a kaydet.</div></div>'
  };
};

// Dosyayı paylaş (iPhone'da "Dosyalara Kaydet") ya da indir
async function dosyaVer(ad, icerik, tur) {
  const blob = new Blob([icerik], { type: tur });
  try {
    const dosya = new File([blob], ad, { type: tur });
    if (navigator.canShare && navigator.canShare({ files: [dosya] })) { await navigator.share({ files: [dosya] }); return true; }
  } catch (e) { if (e && e.name === "AbortError") return false; }
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob); a.download = ad;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  return true;
}

TIK["yedek-al"] = async () => {
  const veri = { uygulama: "sifir-butce", surum: SURUM, yedekTarihi: new Date().toISOString() };
  YEDEK_ALANLARI.forEach(a => { veri[a] = D[a]; });
  const ok = await dosyaVer("butce-yedek-" + bugun() + ".json", JSON.stringify(veri), "application/json");
  if (ok) { D.ayarlar.sonYedek = bugun(); yaz(ANAHTAR.ayarlar, D.ayarlar); ciz(); bildir("Yedek hazır"); }
};

function yedekKur() {
  document.addEventListener("change", e => {
    if (!e.target.hasAttribute || !e.target.hasAttribute("data-yedek-dosya")) return;
    const f = e.target.files && e.target.files[0];
    e.target.value = "";
    if (!f) return;
    const r = new FileReader();
    r.onload = () => {
      let v;
      try { v = JSON.parse(r.result); } catch (x) { return bildir("Dosya okunamadı."); }
      const eski = v && v.uygulama === "butce";
      if (!v || (v.uygulama !== "sifir-butce" && !eski)) return bildir("Bu dosya bir bütçe yedeği değil.");
      // Ayarlar yedeğe mi uygulamaya mı göre olsun? (renkler, adlar, sıralar, dönem günü, tema…)
      const yukle = yedegeGore => yedekYukle(v, eski, yedegeGore);
      sor("Ayarlar hangisine göre olsun?", "Yedeğe göre: grup renkleri ve adları, sıralar, gizli kalemler, hesap ve kart ayarları, bütçeler, ayın başlangıç günü, tema yedekteki gibi olur. Uygulamaya göre: uygulama olduğu gibi kalır, yedekteki kayıtlar uygulamanın ayarlarına göre eklenir.", [
        { yazi: "Yedeğe göre", is: () => yukle(true) },
        { yazi: "Uygulamaya göre", tur: "ikincil", is: () => yukle(false) }
      ]);
    };
    r.readAsText(f);
  });
}

function yedekYukle(v, eski, yedegeGore) {
  const birlestir = () => eski ? eskiYedekYukle(v, yedegeGore) : yedekBirlestir(v, yedegeGore);
  if (veriBozuk()) return bozukKurtar(birlestir);
  let n;
  try { n = birlestir(); } catch (e) {
    if (e instanceof KayitHatasi) throw e; // penceresi kaydet'te açıldı
    // Dosya beklenmedik biçimde bozuk (1.9.4): yarım birleşen veri bellekten atılır, telefondaki aynen durur
    console.error(e);
    veriYukle(); ciz();
    return sor("Yedek yüklenemedi", "Dosya bozuk ya da eksik olabilir. Telefondaki verilerin olduğu gibi duruyor. Başka bir yedekle dene.", [{ yazi: "Tamam" }]);
  }
  ciz(); bildir((n ? n + " kayıt eklendi" : "Yeni kayıt yok, hepsi zaten vardı") + (yedegeGore ? " · ayarlar yedekteki gibi" : ""));
}
// Bozulmuş ya da elle değiştirilmiş dosyada eksik olan listeler tamamlanır, boş öğeler atılır (1.9.4). Yoksa yüklenen veri
// sonraki açılışta "Bazı veriler okunamadı" ekranını çıkarıyordu. Uygulamanın kendi yedeğinde bir şey değişmez.
function yedekDuzelt(v) {
  const liste = x => Array.isArray(x) ? x.filter(e => nesneMi(e) && e.id) : [];
  const adli = l => l.map(x => typeof x.ad === "string" && x.ad ? x : Object.assign({}, x, { ad: "Adsız" }));
  const y = Object.assign({}, v);
  if (y.kategoriler) y.kategoriler = { gider: adli(liste(y.kategoriler.gider)).map(g => Object.assign({}, g, { kalemler: adli(liste(g.kalemler)) })), gelir: adli(liste(y.kategoriler.gelir)) };
  if (y.hesaplar) y.hesaplar = { basliklar: adli(liste(y.hesaplar.basliklar)), hesaplar: adli(liste(y.hesaplar.hesaplar)) };
  [["borclar", "odemeler"], ["birikimler", "hareketler"]].forEach(([a, alt]) => {
    if (Array.isArray(y[a])) y[a] = liste(y[a]).map(x => Array.isArray(x[alt]) ? Object.assign({}, x, { [alt]: x[alt].filter(nesneMi) }) : x);
  });
  return y;
}

// ---------- Okunamayan veri (1.8) ----------
// Açılışta bir veri okunamazsa uygulama açılmaz, bu ekran çıkar. Seçim yapılana kadar telefondaki hiçbir şey değişmez.
// Yedek yüklenince ya da yedeksiz devam edilince okunamayan metin silinmez, sifir_bozuk_ anahtarına ayrılır (Yedekle'den verilir).
const BOZUK_ADLARI = { kayitlar: "gelir ve giderler", havaleler: "havaleler", kategoriler: "kategoriler", hesaplar: "hesaplar", esitlemeler: "eşitlemeler", ayarlar: "ayarlar",
  borclar: "borçlar", birikimler: "birikimler", tekrarlar: "tekrarlayan işlemler", etiketler: "etiketler" };
const BOZUK_ON = "sifir_bozuk_";
const ayrilanBozuklar = () => Object.keys(localStorage).filter(k => k.startsWith(BOZUK_ON)).sort();
function bozukEkrani() {
  temaUygula();
  tiklamaKur();
  yedekKur();
  $("arti").hidden = true; $("alt-menu").hidden = true;
  const l = Object.keys(BOZUK).map(a => BOZUK_ADLARI[a]).join(", ");
  $("sayfa").innerHTML = '<div class="yigin" style="padding-top:calc(env(safe-area-inset-top) + 24px)"><h1 style="font-size:24px;margin:0 4px">Bazı veriler okunamadı</h1>' +
    '<div class="kutu kutu-ic"><p style="margin:0">Okunamayan: <b>' + esc(l) + '</b>.</p><p style="margin:10px 0 0">Hiçbir şey silinmedi ve üstüne yazılmadı. Son yedeğini yükleyerek devam edebilirsin. Okunabilen veriler korunur, yedekteki eksikler eklenir.</p></div>' +
    '<label class="dugme" style="position:relative;cursor:pointer">Yedekten geri yükle<input type="file" accept=".json,application/json" data-yedek-dosya style="position:absolute;inset:0;opacity:0"></label>' +
    '<button type="button" class="dugme ikincil" data-is="bozuk-ver">Okunamayan veriyi dosyaya kaydet</button>' +
    '<button type="button" class="dugme ikincil" data-is="bozuk-yeniden">Yeniden dene</button>' +
    '<button type="button" class="dugme tehlike" data-is="bozuk-yedeksiz">Yedeğim yok, devam et</button></div>';
  if ("serviceWorker" in navigator && location.protocol.startsWith("http")) guncellemeKur();
}
TIK["bozuk-ver"] = () => dosyaVer("butce-okunamayan-" + bugun() + ".txt", Object.keys(BOZUK).map(a => ANAHTAR[a] + "\n" + BOZUK[a]).join("\n\n"), "text/plain");
TIK["bozuk-yeniden"] = () => location.reload();
TIK["bozuk-yedeksiz"] = () => sor("Yedeksiz devam edilsin mi?", "Okunamayan bölümler boş başlar: " + Object.keys(BOZUK).map(a => BOZUK_ADLARI[a]).join(", ") + ". Okunamayan veri silinmez, Ayarlar › Yedekle’de durur.", [
  { yazi: "Vazgeç" },
  { yazi: "Boş başla", tur: "tehlike", is: () => bozukKurtar(null) }
]);
// Okunamayan metinleri kenara ayırır, sonra yedeği yükler. Olmazsa her şey eski yerine döner.
function bozukKurtar(yukle) {
  const ham = Object.assign({}, BOZUK), ek = "_" + Date.now(), ayrilan = [];
  let n = 0;
  try {
    Object.keys(ham).forEach(a => {
      ayrilan.push(a);
      localStorage.removeItem(ANAHTAR[a]); // önce yer açılır, iki kopya sığmayabilir
      localStorage.setItem(BOZUK_ON + a + ek, ham[a]);
      delete BOZUK[a];
    });
    if (yukle) n = yukle();
  } catch (e) {
    ayrilan.forEach(a => { localStorage.removeItem(BOZUK_ON + a + ek); localStorage.setItem(ANAHTAR[a], ham[a]); });
    veriYukle();
    if (!(e instanceof KayitHatasi)) console.error(e);
    return sor("Devam edilemedi", "Yazacak yer kalmamış ya da yedek dosyası bozuk olabilir. Telefondaki veriler olduğu gibi duruyor. Önce okunamayan veriyi dosyaya kaydet, sonra başka bir yedekle dene.", [{ yazi: "Tamam" }]);
  }
  if (!yukle) return location.reload();
  sor("Yedek yüklendi", (n ? n + " kayıt eklendi." : "Yedekte yeni kayıt yoktu.") + " Yedekten sonra girdiklerin eksik olabilir, kontrol et.", [{ yazi: "Tamam", is: () => location.reload() }]);
  $("soru-perde").addEventListener("click", () => location.reload());
}
TIK["bozuk-ayrilan"] = () => sor("Okunamayan eski veri", "Uygulamanın okuyamadığı veri burada saklanıyor. Dosyaya kaydedebilir ya da artık gerekmiyorsa silebilirsin.", [
  { yazi: "Dosyaya kaydet", is: () => dosyaVer("butce-okunamayan-" + bugun() + ".txt", ayrilanBozuklar().map(k => k + "\n" + localStorage.getItem(k)).join("\n\n"), "text/plain") },
  { yazi: "Sil", tur: "tehlike", is: () => { ayrilanBozuklar().forEach(k => localStorage.removeItem(k)); ciz(); } },
  { yazi: "Vazgeç", tur: "ikincil" }
]);

// Birleştirme: dizilerde aynı id'li kayıt atlanır (kayıtlar, havaleler…).
// yedegeGore (1.4, geri yüklerken sorulur): kullanıcının seçtiği her şey yedekteki gibi olur: grup/kalem adları,
// gizli kalemler, sıralar, grup renkleri, hesap adları ve kart ayarları, borç/birikim/etiket/tekrar ayarları, bütçeler,
// işyeri hafızası, uygulama ayarları. Değilse uygulama olduğu gibi kalır, yedekte olup uygulamada olmayanlar eklenir.
function yedekBirlestir(v, yedegeGore) {
  v = yedekDuzelt(v);
  let n = 0;
  const diziEkle = (alan, dogrula, guncelle) => {
    if (!Array.isArray(v[alan])) return;
    v[alan].forEach(x => {
      if (!x || !x.id || !dogrula(x)) return;
      const var_ = D[alan].find(y => y.id === x.id);
      if (!var_) { D[alan].push(x); n++; }
      else if (guncelle) {
        if (yedegeGore) guncelle(var_, x);
        // Uygulamaya göre: ayarlar aynı kalır, sadece yedekteki yeni ödemeler/hareketler eklenir
        else ["odemeler", "hareketler"].forEach(a => altBirlestir(var_, x, a));
      }
    });
  };
  // Yedekteki sıraya göre diz (yedekte olmayanlar sonda, sırası korunur)
  const sirala = (liste, yedek) => {
    const sira = new Map((yedek || []).filter(x => x && x.id).map((x, i) => [x.id, i]));
    const ic = liste.map((x, i) => [x, sira.has(x.id) ? sira.get(x.id) : 1e6 + i]);
    ic.sort((p, q) => p[1] - q[1]);
    return ic.map(p => p[0]);
  };
  const ata = (hedef, kaynak, alanlar) => alanlar.forEach(a => { if (kaynak[a] === undefined) delete hedef[a]; else hedef[a] = kaynak[a]; });
  // Hesaplar önce (kayıtlar onlara bağlı)
  if (v.hesaplar && Array.isArray(v.hesaplar.basliklar)) {
    v.hesaplar.basliklar.forEach(b => {
      if (!b || !b.id) return;
      const var_ = baslikBul(b.id);
      if (!var_) D.hesaplar.basliklar.push(b); else if (yedegeGore && b.ad) var_.ad = b.ad;
    });
    (v.hesaplar.hesaplar || []).forEach(h => {
      if (!h || !h.id) return;
      const var_ = hesapBul(h.id);
      if (!var_) { D.hesaplar.hesaplar.push(h); return; }
      // Hiç kullanılmamış, bakiyesi 0 olan hesap yedektekinin bütün bilgilerini alır; diğerinde ad ve kart ayarları
      if (!var_.baslangic && !hareketler(var_.id).length) Object.assign(var_, h);
      else if (yedegeGore) ata(var_, h, ["ad", "limit", "kesimGunu", "sonOdemeGunu", "asgariOran", "kesimSonraki", "gizli", "silindi"]);
      if (yedegeGore && h.baslikId && baslikBul(h.baslikId)) var_.baslikId = h.baslikId;
    });
    if (yedegeGore) {
      D.hesaplar.basliklar = sirala(D.hesaplar.basliklar, v.hesaplar.basliklar);
      D.hesaplar.hesaplar = sirala(D.hesaplar.hesaplar, v.hesaplar.hesaplar);
    }
  }
  if (v.kategoriler) {
    const yg = (v.kategoriler.gider || []).filter(g => g && g.id);
    yg.forEach(g => {
      const var_ = grupBul(g.id);
      if (!var_) { const y = Object.assign({}, g); if (!yedegeGore) delete y.renk; D.kategoriler.gider.splice(D.kategoriler.gider.length - 1, 0, y); return; }
      if (!yedegeGore) {
        // Uygulamaya göre: sadece eksik kalemler eklenir
        (g.kalemler || []).forEach(k => { if (k && k.id && !var_.kalemler.some(y => y.id === k.id)) var_.kalemler.push(k); });
        return;
      }
      if (g.ad) var_.ad = g.ad;
      if (g.renk) var_.renk = g.renk;
      (g.kalemler || []).forEach(k => {
        if (!k || !k.id) return;
        const x = var_.kalemler.find(y => y.id === k.id);
        if (!x) { var_.kalemler.push(k); return; }
        if (x.sabit) return;
        if (k.ad) x.ad = k.ad;
        if (k.gizli) x.gizli = true; else delete x.gizli;
      });
      var_.kalemler = sirala(var_.kalemler, g.kalemler);
    });
    // Grup sırası yedekteki gibi; Diğer hep sonda
    const diger = D.kategoriler.gider.filter(g => g.id === "diger");
    if (yedegeGore) D.kategoriler.gider = sirala(D.kategoriler.gider.filter(g => g.id !== "diger"), yg).concat(diger);
    // Yedekteki renkler önce yerini alır, çakışan ya da rengi olmayan gruba boştaki renk
    if (yedegeGore) yg.forEach(g => { const x = grupBul(g.id); if (x && g.renk) x.renk = g.renk; });
    const yr = new Map(yedegeGore ? yg.filter(g => g.renk).map(g => [g.id, g.renk]) : []);
    (v.kategoriler.gelir || []).forEach(k => {
      if (!k || !k.id) return;
      const x = D.kategoriler.gelir.find(y => y.id === k.id);
      if (!x) { D.kategoriler.gelir.push(k); return; }
      if (!yedegeGore) return;
      if (k.ad) x.ad = k.ad;
      if (k.gizli) x.gizli = true; else delete x.gizli;
    });
    if (yedegeGore) {
      D.kategoriler.gelir = sirala(D.kategoriler.gelir, v.kategoriler.gelir);
      // Renk çakışmasında yedekteki rengi olan grup kazanır
      const kazanan = new Set(), dolu = new Set();
      D.kategoriler.gider.forEach(g => { if (yr.get(g.id) === g.renk && !dolu.has(g.renk)) { dolu.add(g.renk); kazanan.add(g); } });
      D.kategoriler.gider.forEach(g => { if (!kazanan.has(g) && dolu.has(g.renk)) delete g.renk; });
    }
    renkleriTamamla();
  }
  const sayiMi = x => typeof x === "number" && isFinite(x);
  // Alt listeler (ödemeler, hareketler) id ile birleşir
  function altBirlestir(hedef, kaynak, alan) {
    if (!Array.isArray(kaynak[alan]) || !Array.isArray(hedef[alan])) return;
    kaynak[alan].forEach(o => { if (o && o.id && !hedef[alan].some(x => x.id === o.id)) { hedef[alan].push(o); n++; } });
  }
  diziEkle("kayitlar", x => sayiMi(x.tutar) && /^\d{4}-\d\d-\d\d$/.test(x.tarih));
  diziEkle("havaleler", x => sayiMi(x.tutar) && x.kaynak && x.hedef);
  diziEkle("esitlemeler", x => sayiMi(x.miktar));
  // Var olan borç/birikim: ayarları (ad, toplam, plan, hedef…) yedekteki gibi; ödemeler/hareketler birleşir
  const ayarlariAl = (hedef, kaynak, alt, korunan) => {
    const liste = hedef[alt], k = {};
    (korunan || []).forEach(a => { k[a] = hedef[a]; });
    Object.keys(hedef).forEach(a => { if (a !== "id") delete hedef[a]; });
    Object.assign(hedef, kaynak, { [alt]: liste });
    altBirlestir(hedef, kaynak, alt);
    return k;
  };
  diziEkle("borclar", x => sayiMi(x.toplam) && Array.isArray(x.odemeler), (b, y) => {
    const k = ayarlariAl(b, y, "odemeler", ["otoSon"]);
    // Otomatik ödemenin işlendiği son gün: hangisi ileriyse (aynı taksit iki kez ödenmesin)
    const son = [k.otoSon, y.otoSon].filter(Boolean).sort().pop();
    if (son) b.otoSon = son;
  });
  diziEkle("birikimler", x => Array.isArray(x.hareketler), (s, y) => { ayarlariAl(s, y, "hareketler"); });
  diziEkle("tekrarlar", x => sayiMi(x.tutar) && x.baslangic, (r, y) => {
    // Kuralın ayarları yedekteki gibi; işlendiği son gün ve atlanan günler birleşir (aynı gün iki kez yazılmasın)
    const son = [r.son, y.son].filter(Boolean).sort().pop(), atlanan = [...new Set([].concat(r.atlanan || [], y.atlanan || []))];
    // Kart limiti yetmediği için bekleyen günler de birleşir (1.9.4: önceden eski yedek yüklenince kayboluyordu).
    // Atlanan, kaydı girilmiş ya da uygulamada sonuçlanmış gün yeniden beklemeye düşmez
    const bizde = r.bekleyen || [], yedekte = (y.bekleyen || []).filter(t => !r.son || t > r.son);
    const bekleyen = [...new Set([].concat(bizde, yedekte))].filter(t => !atlanan.includes(t) && !D.kayitlar.some(k => k.tekrarId === r.id && k.tarih === t)).sort();
    Object.keys(r).forEach(k => { if (k !== "id") delete r[k]; });
    Object.assign(r, y, { son, atlanan });
    if (bekleyen.length) r.bekleyen = bekleyen; else delete r.bekleyen;
  });
  if (!Array.isArray(D.etiketler)) D.etiketler = [];
  diziEkle("etiketler", x => typeof x.ad === "string" && x.ad.trim(), (e, y) => ata(e, y, ["ad", "bas", "bit", "kapali"]));
  // Ayarlar: dönem başlangıç günü, görünüm, yuvarlama, kredi taksidi, grafik, bütçeler, işyeri hafızası yedekteki gibi olur
  if (v.ayarlar) {
    const a = v.ayarlar, gecerli = {
      donemGunu: x => Number.isInteger(x) && x >= 1 && x <= 31, // 28'den büyükse aşağıda 28 olur
      yuvarla: x => ["asagi", "yukari"].includes(x), krediOdeme: x => ["hatirlat", "oto"].includes(x),
      mod: x => typeof x === "string", renk: x => typeof x === "string", grafik: x => typeof x === "string"
    };
    const isyerleri = a.isyerleri && typeof a.isyerleri === "object" ? a.isyerleri : {}, butceler = a.butceler && typeof a.butceler === "object" ? a.butceler : {};
    if (yedegeGore) {
      Object.keys(gecerli).forEach(k => { if (gecerli[k](a[k])) D.ayarlar[k] = a[k]; });
      D.ayarlar.donemGunu = donemGunu();
      D.ayarlar.isyerleri = Object.assign(D.ayarlar.isyerleri || {}, isyerleri);
      Object.keys(butceler).forEach(g => { D.ayarlar.butceler[g] = butceler[g]; });
      if (typeof temaUygula === "function") temaUygula();
    } else {
      // Uygulamaya göre: sadece uygulamada olmayan işyeri hafızası ve bütçeler eklenir
      D.ayarlar.isyerleri = Object.assign({}, isyerleri, D.ayarlar.isyerleri || {});
      Object.keys(butceler).forEach(g => { if (!(D.ayarlar.butceler[g] > 0)) D.ayarlar.butceler[g] = butceler[g]; });
    }
  }
  hazirlariTamamla();
  kaydet(...YEDEK_ALANLARI);
  return n;
}

// =====================================================
// ESKİ UYGULAMADAN AKTARMA
// Eski yedek: { uygulama: "butce", kayitlar, kalemler, borclar, birikimler, hesaplar (başlıklar, içinde hesaplar), havaleler, tekrarlar }.
// - Gruplar ve kalemler adla eşleşir (Faturalar, Market…); eşleşmeyen grup/kalem eklenir. Kalem kimliği eskide "gider.grup.kalem".
// - Uygulamada henüz hiç hareket yoksa hesaplar eskidekiyle değiştirilir (ilk açılıştaki Cüzdan dahil); varsa birleştirilir.
// - Kartlar "kesim günü harcaması sonraki ekstreye" ayarıyla gelir (Ayarlar › Dönem ayrıntılarından değişir).
// - Eski uygulamadaki "Önceden ödendi" kredi taksitleri öyle işaretlenir; eski "gider olarak da kaydet" ile
//   yazılmış borç ödemelerinde para gider kaydından düştüğü için ödemenin hesabı kaldırılır (iki kez düşmesin).
// =====================================================
function eskiYedekYukle(v, yedegeGore) {
  const bos = !D.kayitlar.length && !D.havaleler.length && !D.borclar.length && !D.birikimler.length && !D.esitlemeler.length;
  const c = eskiYedekCevir(v);
  if (bos && c.hesaplar.hesaplar.length) {
    // Eski hesaplar olduğu gibi gelir; yeni uygulamada ilk açılışta yazılan Cüzdan bakiyesi eskisininkiyle değişir
    D.hesaplar = c.hesaplar; // yedekBirlestir hepsini birlikte yazar
    delete c.hesaplar;
  }
  return yedekBirlestir(c, yedegeGore);
}

function eskiYedekCevir(v) {
  const dizi = x => Array.isArray(x) ? x : [];
  const sayi = x => typeof x === "number" && isFinite(x);
  const sonParca = id => String(id || "").split(".").pop().replace(/[^a-z0-9_-]/gi, "") || uid();
  // Bu yedekte oluşacak kategoriler (var olanlar + yeniler); yedekBirlestir bunları ekler
  const kat = { gider: D.kategoriler.gider.map(g => ({ id: g.id, ad: g.ad, kalemler: g.kalemler.map(k => Object.assign({}, k)) })), gelir: D.kategoriler.gelir.map(k => Object.assign({}, k)) };
  const grupHarita = {}, kalemHarita = {};
  const ESKI_GRUP = { fatura: "faturalar" };

  // Eski grup → yeni grup (adla, sonra kimlikle; yoksa eklenir)
  function grupCevir(eskiId, ad) {
    if (grupHarita[eskiId]) return grupHarita[eskiId];
    let g = kat.gider.find(x => x.id === ESKI_GRUP[eskiId]) || (ad && kat.gider.find(x => normal(x.ad) === normal(ad))) || kat.gider.find(x => x.id === eskiId);
    if (!g) {
      let id = String(eskiId || "grup").replace(/[^a-z0-9_-]/gi, "") || "grup";
      while (kat.gider.some(x => x.id === id)) id += "1";
      g = { id, ad: String(ad || "Diğer").slice(0, 30), kalemler: [] };
      // "Diğer" grubu hep sonda kalsın
      const di = kat.gider.findIndex(x => x.id === "diger");
      di >= 0 ? kat.gider.splice(di, 0, g) : kat.gider.push(g);
    }
    return (grupHarita[eskiId] = g.id);
  }
  // Eski kalem → yeni kalem (aynı grupta adla; yoksa eklenir). olustur=false: eskide silinmiş kalem, eklenmez
  function kalemCevir(tip, eskiGrup, grupAd, eskiId, ad, olustur, gizli) {
    const anahtar = tip + "|" + eskiId;
    if (kalemHarita[anahtar]) return kalemHarita[anahtar];
    let id;
    if (tip === "gelir") {
      const var_ = ad && kat.gelir.find(x => normal(x.ad) === normal(ad));
      if (var_) { id = var_.id; if (gizli && olustur) var_.gizli = true; }
      else {
        id = "gelir." + sonParca(eskiId);
        while (kat.gelir.some(x => x.id === id)) id += "1";
        if (olustur) kat.gelir.push(Object.assign({ id, ad: String(ad || "Gelir").slice(0, 30) }, gizli ? { gizli: true } : {}));
      }
    } else {
      const g = kat.gider.find(x => x.id === grupCevir(eskiGrup, grupAd));
      const var_ = ad && g.kalemler.find(x => !x.sabit && normal(x.ad) === normal(ad));
      if (var_) { id = var_.id; if (gizli && olustur) var_.gizli = true; }
      else {
        id = g.id + "." + sonParca(eskiId);
        while (g.kalemler.some(x => x.id === id)) id += "1";
        if (olustur) g.kalemler.push(Object.assign({ id, ad: String(ad || "Diğer").slice(0, 30) }, gizli ? { gizli: true } : {}));
      }
    }
    return (kalemHarita[anahtar] = id);
  }

  // Eski kategoriler (sırayla, gizliler dahil)
  const ek = v.kalemler && typeof v.kalemler === "object" ? v.kalemler : {};
  dizi(ek.gider).forEach(g => {
    if (!g || typeof g.id !== "string") return;
    grupCevir(g.id, g.ad);
    dizi(g.kalemler).forEach(k => { if (k && typeof k.id === "string") kalemCevir("gider", g.id, g.ad, k.id, k.ad, true, !!k.gizli); });
  });
  dizi(ek.gelir).forEach(g => dizi(g && g.kalemler).forEach(k => { if (k && typeof k.id === "string") kalemCevir("gelir", "", "", k.id, k.ad, true, !!k.gizli); }));

  // Kayıt ya da tekrarın grup/kalem bilgisi
  const kalemBilgisi = k => {
    if (k.tip === "gelir") return { grupId: "gelir", grupAd: "Gelir", kalemId: kalemCevir("gelir", "", "", k.kalemId, k.kalemAd, true) };
    const grupId = grupCevir(k.grup, k.grupAd);
    return { grupId, grupAd: (kat.gider.find(g => g.id === grupId) || {}).ad || k.grupAd || "", kalemId: kalemCevir("gider", k.grup, k.grupAd, k.kalemId, k.kalemAd, true) };
  };

  const tarihMi = t => typeof t === "string" && /^\d{4}-\d\d-\d\d$/.test(t);
  const kayitlar = dizi(v.kayitlar).filter(k => k && k.id && (k.tip === "gelir" || k.tip === "gider") && sayi(k.tutar) && k.tutar > 0 && tarihMi(k.tarih)).map(k => {
    const yeni = Object.assign({ id: k.id, tip: k.tip }, kalemBilgisi(k), {
      kalemAd: String(k.kalemAd || ""), tutar: k.tutar, tarih: k.tarih, saat: typeof k.saat === "string" ? k.saat : "", not: String(k.not || ""), hesapId: k.hesapId || null
    });
    if (k.tekrarId) yeni.tekrarId = k.tekrarId;
    if (k.taksitGrup) Object.assign(yeni, { taksitGrup: k.taksitGrup, taksitNo: k.taksitNo, taksitSayisi: k.taksitSayisi, taksitToplam: k.taksitToplam || 0 });
    return yeni;
  });
  const kayitIdleri = new Set(kayitlar.map(k => k.id));

  // Hesaplar: başlıkların içindeki hesaplar düz listeye
  const hesaplar = { basliklar: [], hesaplar: [] };
  dizi(v.hesaplar).forEach(b => {
    if (!b || typeof b.id !== "string") return;
    const tur = ["nakit", "banka", "kart"].includes(b.tur) ? b.tur : "diger";
    hesaplar.basliklar.push({ id: b.id, ad: String(b.ad || "Hesaplar"), tur });
    dizi(b.hesaplar).forEach(h => {
      if (!h || typeof h.id !== "string") return;
      const y = { id: h.id, ad: String(h.ad || "Hesap"), baslikId: b.id, baslangic: sayi(h.baslangic) ? h.baslangic : 0 };
      ["limit", "kesimGunu", "sonOdemeGunu", "asgariOran"].forEach(a => { if (sayi(h[a]) && h[a] > 0) y[a] = h[a]; });
      if (tur === "kart") y.kesimSonraki = true;
      hesaplar.hesaplar.push(y);
    });
  });

  const borclar = dizi(v.borclar).filter(b => b && b.id && Array.isArray(b.odemeler)).map(b => {
    const y = Object.assign({}, b);
    y.toplam = sayi(b.toplam) ? b.toplam : 0;
    y.odemeler = b.odemeler.filter(o => o && o.id).map(o => {
      const oy = Object.assign({}, o);
      // Eski "gider olarak da kaydet": para gider kaydından düşüyor
      if (oy.kayitId && kayitIdleri.has(oy.kayitId)) delete oy.hesapId;
      delete oy.kayitId;
      if (!oy.hesapId && !oy.kapama && oy.not === "Önceden ödendi") { oy.onceden = true; oy.not = ""; }
      return oy;
    });
    if (y.plan) y.plan = { siklik: y.plan.siklik, aralik: y.plan.aralik, baslangic: y.plan.baslangic };
    return y;
  });

  const tekrarlar = dizi(v.tekrarlar).filter(r => r && r.id && sayi(r.tutar)).map(r => {
    const y = Object.assign({}, r, kalemBilgisi(r));
    delete y.grup; delete y.takvimde; delete y.limitYok;
    y.atlanan = dizi(r.atlanan);
    return y;
  });

  return {
    uygulama: "sifir-butce", kayitlar, hesaplar, borclar, tekrarlar,
    havaleler: dizi(v.havaleler).filter(t => t && t.id && sayi(t.tutar) && t.kaynak && t.hedef)
      .map(t => ({ id: t.id, kaynak: t.kaynak, hedef: t.hedef, tutar: t.tutar, tarih: t.tarih, saat: t.saat || "", not: t.not || "" })),
    birikimler: dizi(v.birikimler).filter(s => s && s.id && Array.isArray(s.hareketler)),
    kategoriler: kat
  };
}

// ---------- Excel (CSV) ----------
TIK["excel-aktar"] = () => {
  const sayiYaz = n => String(y2(n)).replace(".", ",");
  const tarihYaz_ = t => t.slice(8, 10) + "." + t.slice(5, 7) + "." + t.slice(0, 4);
  const hucre = s => { s = String(s == null ? "" : s); return /[;"\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
  const satirlar = [];
  const ekle = (tarih, saat, tur, grup, kalem, hesap, tutar, miktar, not) => satirlar.push({ tarih, d: [tarihYaz_(tarih), saat || "", tur, grup, kalem, hesap, sayiYaz(tutar), miktar, not || ""] });
  D.kayitlar.forEach(k => k.tip === "iade" ? ekle(k.tarih, k.saat, iadeAdi(k), "", iadeHarcamasi(k) ? kalemAdi(iadeHarcamasi(k)) + (k.magaza ? " iadesi" : " geri ödemesi") : "", hesapAdi(k.hesapId), k.tutar, "", k.not) : ekle(k.tarih, k.saat, k.tip === "gelir" ? "Gelir" : "Gider", k.tip === "gelir" ? "Gelir" : grupAdi(k), kalemAdi(k), hesapAdi(k.hesapId), k.tip === "gelir" ? k.tutar : -k.tutar, "",
    (k.taksitGrup ? "Taksit " + k.taksitNo + "/" + k.taksitSayisi + " " : "") + (k.not || "") + (k.etiketId && etiketBul(k.etiketId) ? (k.not || k.taksitGrup ? " · " : "") + "Etiket: " + etiketBul(k.etiketId).ad : "")));
  D.havaleler.forEach(t => ekle(t.tarih, t.saat, "Havale", "", "", hesapAdi(t.kaynak) + " → " + hesapAdi(t.hedef), t.tutar, "", t.not));
  D.borclar.forEach(b => {
    if (b.girisHesapId && b.girisMiktar) ekle(b.girisTarih || bugun(), "", b.tur === "kredi" ? "Kredi çekildi" : "Borç alındı", "", b.ad, hesapAdi(b.girisHesapId), b.girisMiktar, birimli(b.birim, b.toplam, true), b.not);
    b.odemeler.forEach(o => ekle(o.tarih, "", o.kapama ? "Borç kapatma" : "Borç ödemesi", "", b.ad, o.hesapId ? hesapAdi(o.hesapId) : "", -(b.birim === "TL" ? o.miktar : o.tlTutar || 0), birimli(b.birim, o.miktar, true), ""));
  });
  D.birikimler.forEach(s => s.hareketler.forEach(h => ekle(h.tarih, "", h.miktar >= 0 ? "Birikim yatırma" : "Birikimden çekme", "", s.ad, h.hesapId ? hesapAdi(h.hesapId) : "",
    h.hesapId ? (h.miktar >= 0 ? -1 : 1) * (s.birim === "TL" ? Math.abs(h.miktar) : h.tlTutar || 0) : 0, birimli(s.birim, Math.abs(h.miktar), true), h.not)));
  satirlar.sort((a, b) => a.tarih.localeCompare(b.tarih));
  const csv = "﻿" + ["Tarih;Saat;Tür;Grup;Kalem;Hesap;Tutar (₺);Miktar;Not"].concat(satirlar.map(s => s.d.map(hucre).join(";"))).join("\r\n");
  dosyaVer("butce-" + bugun() + ".csv", csv, "text/csv");
};

// =====================================================
// ESKİ UYGULAMADAN KENDİLİĞİNDEN AKTARMA (1.5)
// Yeni uygulama eskisinin adresinde (aynı site) açılınca eski veriler telefonda "butce…_v1" anahtarlarında durur.
// İlk açılışta bunlar okunur ve eski yedek gibi aktarılır; eski ayarlar (dönem günü, tema, renk, yuvarlama,
// kredi ödeme, grafik) de gelir. Eski anahtarlar SİLİNMEZ. Yalnızca bir kez çalışır.
// =====================================================
const ESKI_ANAHTAR = {
  kayitlar: "butceKayitlari_v1", kalemler: "butceKalemler_v1", borclar: "butceBorclar_v1", birikimler: "butceBirikimler_v1",
  hesaplar: "butceHesaplar_v1", havaleler: "butceHavaleler_v1", tekrarlar: "butceTekrarlar_v1"
};
function eskiOku(anahtar) {
  try { const v = localStorage.getItem(anahtar); return v === null ? undefined : JSON.parse(v); } catch (e) { return undefined; }
}
function eskiVeriVarMi() {
  return Object.values(ESKI_ANAHTAR).some(a => localStorage.getItem(a) !== null);
}
function eskiVeriyiAktar() {
  if (localStorage.getItem("sifir_eskiAktarildi") || !eskiVeriVarMi()) return false;
  const dizi = x => Array.isArray(x) ? x : [];
  const h = eskiOku(ESKI_ANAHTAR.hesaplar);
  const v = {
    uygulama: "butce", kendiliginden: true,
    kayitlar: dizi(eskiOku(ESKI_ANAHTAR.kayitlar)),
    kalemler: eskiOku(ESKI_ANAHTAR.kalemler) || null,
    borclar: dizi(eskiOku(ESKI_ANAHTAR.borclar)),
    birikimler: dizi(eskiOku(ESKI_ANAHTAR.birikimler)),
    hesaplar: h && Array.isArray(h.basliklar) ? h.basliklar : [],
    havaleler: dizi(eskiOku(ESKI_ANAHTAR.havaleler)),
    tekrarlar: dizi(eskiOku(ESKI_ANAHTAR.tekrarlar))
  };
  try {
    eskiYedekYukle(v, true);
  } catch (e) {
    console.error("Eski veriler aktarılamadı", e);
    return false;
  }
  // Eski ayarlar
  const a = D.ayarlar;
  const g = Math.floor(+eskiOku("butceDonemGun_v1"));
  if (g >= 1 && g <= 31) a.donemGunu = Math.min(g, DONEM_GUNU_EN_COK);
  if (eskiOku("butceYuvarla_v1") === "yukari") a.yuvarla = "yukari";
  if (eskiOku("butceKrediOdeme_v1") === "otomatik") a.krediOdeme = "oto";
  const mod = eskiOku("butceTema_v1"); if (["sistem", "acik", "koyu"].includes(mod)) a.mod = mod;
  const renk = eskiOku("butceRenk_v1"); if (["basit", "mavi", "pembe", "turkuaz", "lavanta", "grafit"].includes(renk)) a.renk = renk;
  if (eskiOku("butceGrafik_v1") === "serit") a.grafik = "serit";
  kaydet("ayarlar");
  localStorage.setItem("sifir_eskiAktarildi", new Date().toISOString());
  return true;
}
