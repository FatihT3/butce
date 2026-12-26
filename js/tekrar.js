// =====================================================
// TEKRARLAYAN İŞLEMLER
// Kural: Gider/Gelir, kalem, hesap, tutar, başlangıç, bitiş (isteğe bağlı), sıklık:
//   Her hafta (gün seçilir) · Her ay / 2–3–6 ayda bir (ayın günü ya da son günü) · Her yıl (ay + gün) · 28/30/N günde bir.
// Gün o ayda yoksa ayın son günü. Sunucu yok: günü gelen işlem uygulama açılınca doğru tarihle kayda dönüşür
// (kayıtta tekrarId; kural.son = bugün, silinen kayıt geri gelmez). Kart limiti yetmezse girilmez, bekleyenlere düşer.
// Gelecek tarihler takvimde "planlı" görünür, "Atla" ile atlanır. "Bütçeye dahil" ise Özet'te planlanana katılır.
// =====================================================

// Kuralın bas–son arasındaki tarihleri
function tekrarTarihleri(r, bas, son) {
  const l = [];
  const bit = r.bitis && r.bitis < son ? r.bitis : son;
  if (bit < r.baslangic) return l;
  const ilk = r.baslangic;
  let guvenlik = 0;
  if (r.siklik === "hafta") {
    let t = gunEkle(ilk, ((r.haftaGunu || 0) - haftaGunu(ilk) + 7) % 7);
    for (; t <= bit && guvenlik++ < 2000; t = gunEkle(t, 7 * (r.aralik || 1))) if (t >= bas) l.push(t);
  } else if (r.siklik === "gun") {
    for (let t = ilk; t <= bit && guvenlik++ < 5000; t = gunEkle(t, r.aralik || 30)) if (t >= bas) l.push(t);
  } else if (r.siklik === "yil") {
    for (let y = +ilk.slice(0, 4); guvenlik++ < 200; y++) {
      const t = ayaGunKoy(y + "-" + ikiHane(r.ay || 1), r.gun === "son" ? 31 : +r.gun || 1);
      if (t > bit) break;
      if (t >= ilk && t >= bas) l.push(t);
    }
  } else {
    // Her ay / N ayda bir: dizi başlangıç ayından başlar
    for (let ay = ilk.slice(0, 7); guvenlik++ < 1000; ay = ayKaydir(ay, r.aralik || 1)) {
      const t = ayaGunKoy(ay, r.gun === "son" ? 31 : +r.gun || 1);
      if (t > bit) break;
      if (t >= ilk && t >= bas) l.push(t);
    }
  }
  return l.filter(t => !(r.atlanan || []).includes(t));
}
// Bugünden sonraki planlı tekrarlar (takvim ve özet için)
function planliTekrarlar(bas, son) {
  const bg = bugun(), l = [];
  (D.tekrarlar || []).forEach(r => {
    if (r.durdu) return;
    const b = bas > bg ? bas : gunEkle(bg, 1);
    tekrarTarihleri(r, b, son).forEach(t => l.push({ kural: r, tarih: t }));
  });
  return l;
}
// Günü gelenleri kayda çevir (açılışta ve uygulamaya dönünce)
function tekrarlariUygula() {
  const bg = bugun();
  let degisti = false;
  D.tekrarlar.forEach(r => {
    if (r.durdu) return;
    const bas = r.son ? gunEkle(r.son, 1) : r.baslangic;
    tekrarTarihleri(r, bas, bg).forEach(t => {
      const h = hesapBul(r.hesapId);
      if (!h) return;
      if (r.tip === "gider" && kartMi(h) && h.limit > 0 && kartDurumu(h).kullanilan + r.tutar > h.limit + 0.001) {
        r.bekleyen = (r.bekleyen || []).concat(t); degisti = true; return;
      }
      tekrarKaydiYaz(r, t); degisti = true;
    });
    if (r.son !== bg) { r.son = bg; degisti = true; }
  });
  if (degisti) kaydet("tekrarlar", "kayitlar");
}
function tekrarKaydiYaz(r, t) {
  const b = kalemBul(r.kalemId);
  D.kayitlar.push({
    id: uid(), tip: r.tip, kalemId: r.kalemId, kalemAd: b ? b.kalem.ad : r.kalemAd, grupId: r.tip === "gider" ? r.grupId : "gelir",
    grupAd: r.tip === "gider" ? grupAdi({ grupId: r.grupId }) : "Gelir", hesapId: r.hesapId, tutar: r.tutar, tarih: t, saat: "", not: r.not || "", tekrarId: r.id
  });
}
function siklikMetni(r) {
  if (r.siklik === "hafta") return (r.aralik > 1 ? r.aralik + " haftada bir " : "Her hafta ") + GUNLER[r.haftaGunu || 0];
  if (r.siklik === "gun") return r.aralik + " günde bir";
  if (r.siklik === "yil") return "Her yıl " + (r.gun === "son" ? "son gün" : r.gun) + " " + AYLAR[(r.ay || 1) - 1];
  return (r.aralik > 1 ? r.aralik + " ayda bir " : "Her ay ") + (r.gun === "son" ? "son gün" : ekliGun(+r.gun));
}
function sonrakiTekrar(r) {
  if (r.durdu) return null;
  return tekrarTarihleri(r, gunEkle(bugun(), 1), gunEkle(bugun(), 800))[0] || null;
}

// Takvim gün panelindeki satırlar: planlı tekrarlar (Atla) ve bekleyen (limit yetmedi: Gir / Atla)
function tekrarGunSatirlari(tarih) {
  let html = "";
  (D.tekrarlar || []).forEach(r => {
    const ad = kalemAdi(r);
    if ((r.bekleyen || []).includes(tarih)) {
      html += '<div class="satir"><span class="ana"><b>' + esc(ad) + '</b><small class="uyari-renk">Limit yetmedi · ' + esc(hesapAdi(r.hesapId)) + '</small></span><span class="tutar">' + tl(r.tutar) + "</span>" +
        '<button type="button" class="kucuk-dugme mavi" data-is="tekrar-gir" data-id="' + r.id + '" data-t="' + tarih + '">Gir</button><button type="button" class="kucuk-dugme" data-is="tekrar-atla" data-id="' + r.id + '" data-t="' + tarih + '">Atla</button></div>';
    }
  });
  if (tarih > bugun()) planliTekrarlar(tarih, tarih).forEach(p => {
    const r = p.kural;
    html += '<div class="satir planli" style="opacity:1"><span class="ana" style="opacity:.75"><b>' + esc(kalemAdi(r)) + "</b><small>Tekrar · " + esc(siklikMetni(r)) + " · " + esc(hesapAdi(r.hesapId)) + '</small></span><span class="tutar ' + (r.tip === "gelir" ? "gelir-renk" : "gider-renk") + '" style="opacity:.6;font-style:italic">' + tlIsaretli(r.tip === "gelir" ? r.tutar : -r.tutar) + "</span>" +
      '<button type="button" class="kucuk-dugme" data-is="tekrar-atla" data-id="' + r.id + '" data-t="' + tarih + '">Atla</button></div>';
  });
  return html;
}
TIK["tekrar-atla"] = el => {
  const r = D.tekrarlar.find(x => x.id === el.dataset.id);
  r.atlanan = (r.atlanan || []).concat(el.dataset.t);
  r.bekleyen = (r.bekleyen || []).filter(t => t !== el.dataset.t);
  kaydet("tekrarlar"); ciz();
  bildir("Atlandı");
};
TIK["tekrar-gir"] = el => {
  const r = D.tekrarlar.find(x => x.id === el.dataset.id), h = hesapBul(r.hesapId);
  if (kartMi(h) && h.limit > 0 && kartDurumu(h).kullanilan + r.tutar > h.limit + 0.001) return bildir("Limitiniz bu tutarı karşılamıyor, lütfen kontrol edin.");
  tekrarKaydiYaz(r, el.dataset.t);
  r.bekleyen = r.bekleyen.filter(t => t !== el.dataset.t);
  kaydet("tekrarlar", "kayitlar"); ciz();
};

// ---------- Ayarlar › Tekrarlayan işlemler ----------
ALT_SAYFALAR.tekrarlar = function () {
  let html = '<div class="yigin">';
  if (!D.tekrarlar.length) html += '<div class="kutu bos-durum">Henüz tekrarlayan işlem yok. + ile kira, fatura, maaş gibi düzenli işlemleri ekleyebilirsin.</div>';
  else html += '<div class="kutu">' + D.tekrarlar.map(r => {
    const s = sonrakiTekrar(r);
    const durum = r.durdu ? "Durduruldu" : s ? siklikMetni(r) + " · Sonraki " + kisaTarih(s) : "Bitti";
    return '<button type="button" class="satir" data-is="tekrar-duzenle" data-id="' + r.id + '"' + (r.durdu ? ' style="opacity:.55"' : "") + '><span class="ana"><b>' + esc(kalemAdi(r)) + "</b><small>" + esc(durum + (r.kesin ? " · Bütçeye dahil" : "")) +
      '</small></span><span class="tutar' + (r.tip === "gelir" ? " gelir-renk" : "") + '">' + (r.tip === "gelir" ? "+" : "") + tl(r.tutar) + "</span></button>";
  }).join("") + "</div>";
  return { baslik: "Tekrarlayan işlemler", govde: html + "</div>", arti: true };
};

let TF = null;
// secenek.abonelik: Abonelikler ekranındaki "Abonelik ekle" (adı yazılır, kalemi seçilen grupta kendiliğinden açılır)
function tekrarYeni(secenek) {
  TF = { yeni: true, tip: "gider", grupId: "faturalar", kalemId: null, hesapId: (tumHesaplar().find(h => !kartMi(h)) || gorunurHesaplar()[0]).id, tutar: "", not: "",
    siklik: "ay", aralik: 1, gun: String(+bugun().slice(8, 10)), haftaGunu: haftaGunu(bugun()), ay: +bugun().slice(5, 7), gunSayisi: "",
    baslangic: bugun(), bitis: "", kesin: false, hata: "", silOnay: false };
  if (secenek && secenek.abonelik) {
    const sonHesap = hesapBul(oku("sifir_sonHesap", null));
    Object.assign(TF, { abonelikYeni: true, abonelik: true, ad: "", grupId: (giderGruplari().find(abonelikGrubuMu) || {}).id || null });
    if (sonHesap) TF.hesapId = sonHesap.id;
  }
  panelAc(tekrarFormu);
}
TIK["tekrar-duzenle"] = el => {
  const r = D.tekrarlar.find(x => x.id === el.dataset.id);
  TF = Object.assign({ yeni: false, id: r.id, hata: "", silOnay: false, gunSayisi: r.siklik === "gun" && ![28, 30].includes(r.aralik) ? String(r.aralik) : "" }, JSON.parse(JSON.stringify(r)), { tutar: kutuyaYaz(r.tutar), gun: String(r.gun || 1) });
  if (r.siklik === "gun") TF.siklik = [28, 30].includes(r.aralik) ? "gun" + r.aralik : "gunN";
  panelAc(tekrarFormu);
};
function tekrarFormu() {
  let g = TF.abonelikYeni ? '<div class="alan"><label for="tf-ad">Abonelik adı</label><div class="girdi"><input id="tf-ad" data-tf="ad" value="' + esc(TF.ad) + '" placeholder="Örn. Netflix" autocomplete="off"></div></div>'
    : '<div class="segment">' + [["gider", "Gider"], ["gelir", "Gelir"]].map(([id, ad]) => '<button type="button" data-is="tf-tip" data-tip="' + id + '" class="' + (TF.tip === id ? "secili" : "") + '">' + ad + "</button>").join("") + "</div>";
  g += '<div class="alan"><label for="tf-tutar">Tutar</label><div class="girdi buyuk"><input id="tf-tutar" data-tf="tutar" inputmode="decimal" placeholder="0" value="' + esc(TF.tutar) + '" autocomplete="off"><span class="birim">₺</span></div></div>';
  if (TF.tip === "gider") {
    g += cipSatiri("Grup", giderGruplari().map(gr => cip(esc(gr.ad), gr.id === TF.grupId, 'data-is="tf-grup" data-id="' + gr.id + '"')).join(""));
    if (!TF.abonelikYeni) g += cipSatiri("Kalem", (grupBul(TF.grupId) || { kalemler: [] }).kalemler.filter(k => !k.gizli && !k.sabit).map(k => cip(esc(k.ad), k.id === TF.kalemId, 'data-is="tf-kalem" data-id="' + k.id + '"')).join("") || '<span class="bilgi-yazi">Bu grupta kalem yok</span>');
  } else g += cipSatiri("Kalem", D.kategoriler.gelir.filter(k => !k.gizli).map(k => cip(esc(k.ad), k.id === TF.kalemId, 'data-is="tf-kalem" data-id="' + k.id + '"')).join(""));
  g += cipSatiri("Hesap", hesapCipleri(TF.hesapId, "tf-hesap"));
  const sik = TF.siklik === "ay" ? "ay" + TF.aralik : TF.siklik === "hafta" ? "hafta" : TF.siklik === "yil" ? "yil" : TF.siklik;
  g += cipSatiri("Sıklık", [["ay1", "Her ay"], ["hafta", "Her hafta"], ["ay2", "2 ayda bir"], ["ay3", "3 ayda bir"], ["ay6", "6 ayda bir"], ["yil", "Her yıl"], ["gun28", "28 günde bir"], ["gun30", "30 günde bir"], ["gunN", "Gün sayısı…"]]
    .map(([id, ad]) => cip(ad, sik === id, 'data-is="tf-siklik" data-id="' + id + '"')).join(""));
  if (TF.siklik === "hafta") g += cipSatiri("Gün", GUNLER_KISA.map((ad, i) => cip(ad, +TF.haftaGunu === i, 'data-is="tf-hgun" data-id="' + i + '"')).join(""));
  if (TF.siklik === "ay" || TF.siklik === "yil") {
    if (TF.siklik === "yil") g += cipSatiri("Ay", AYLAR.map((ad, i) => cip(ad, +TF.ay === i + 1, 'data-is="tf-ay" data-id="' + (i + 1) + '"')).join(""));
    g += '<div class="alan"><div class="etiket">Ayın günü</div><div style="display:grid;grid-template-columns:repeat(7,1fr);gap:6px">' +
      Array.from({ length: 31 }, (_, i) => '<button type="button" class="cip' + (TF.gun === String(i + 1) ? " secili" : "") + '" style="height:38px;padding:0;justify-content:center" data-is="tf-gun" data-id="' + (i + 1) + '">' + (i + 1) + "</button>").join("") +
      '<button type="button" class="cip' + (TF.gun === "son" ? " secili" : "") + '" style="height:38px;padding:0;justify-content:center;grid-column:span 4" data-is="tf-gun" data-id="son">Ayın son günü</button></div></div>';
  }
  if (TF.siklik === "gunN") g += '<div class="alan"><label for="tf-gunSayisi">Kaç günde bir</label><div class="girdi"><input id="tf-gunSayisi" data-tf="gunSayisi" inputmode="numeric" value="' + esc(TF.gunSayisi) + '" placeholder="Örn. 45"></div></div>';
  g += '<div class="yan-yana"><div class="alan"><label for="tf-baslangic">Başlangıç</label><div class="girdi"><input id="tf-baslangic" type="date" data-tf="baslangic" value="' + esc(TF.baslangic) + '"></div></div>' +
    '<div class="alan"><label for="tf-bitis">Bitiş</label><div class="girdi"><input id="tf-bitis" type="date" data-tf="bitis" value="' + esc(TF.bitis || "") + '"></div></div></div>';
  g += '<label class="onay-kutusu"><input type="checkbox" data-is="tf-kesin"' + (TF.kesin ? " checked" : "") + '><span class="kare" aria-hidden="true"></span><span>Bütçeye dahil</span></label>';
  if (TF.tip === "gider" && !TF.abonelikYeni) g += '<label class="onay-kutusu"><input type="checkbox" data-is="tf-abonelik"' + (abonelikMi(TF) ? " checked" : "") + '><span class="kare" aria-hidden="true"></span><span>Aboneliklerde göster</span></label>';
  g += '<div class="alan"><label for="tf-not">Not</label><div class="girdi"><input id="tf-not" data-tf="not" value="' + esc(TF.not || "") + '" placeholder="İsteğe bağlı" autocomplete="off"></div></div>';
  if (TF.hata) g += '<div class="hata-yazi" role="alert">' + esc(TF.hata) + "</div>";
  let ayak = "";
  if (!TF.yeni) {
    ayak += '<button type="button" class="dugme tehlike' + (TF.silOnay ? " onay" : "") + '" style="flex:0 0 auto;width:auto;padding:0 14px" data-is="tf-sil">' + (TF.silOnay ? "Tekrar dokun" : "Sil") + "</button>";
    ayak += '<button type="button" class="dugme ikincil" style="flex:0 0 auto;width:auto;padding:0 14px" data-is="tf-durdur">' + (TF.durdu ? "Devam" : "Durdur") + "</button>";
  }
  ayak += '<button type="button" class="dugme" data-is="tf-kaydet">Kaydet</button>';
  return {
    baslik: TF.abonelikYeni ? "Yeni abonelik" : TF.yeni ? "Yeni tekrar" : "Tekrarı düzenle", altBaslik: TF.yeni ? "" : "Silinse de girilmiş kayıtlar kalır", govde: g, ayak, uzun: true,
    sonra: k => k.querySelectorAll("[data-tf]").forEach(i => i.addEventListener("input", () => { TF[i.dataset.tf] = i.value; }))
  };
}
TIK["tf-tip"] = el => { TF.tip = el.dataset.tip; TF.kalemId = null; panelTazele(); };
TIK["tf-grup"] = el => { TF.grupId = el.dataset.id; TF.kalemId = null; panelTazele(); };
TIK["tf-kalem"] = el => { TF.kalemId = el.dataset.id; panelTazele(); };
TIK["tf-hesap"] = el => { TF.hesapId = el.dataset.id; panelTazele(); };
TIK["tf-siklik"] = el => {
  const id = el.dataset.id;
  if (id.startsWith("ay")) { TF.siklik = "ay"; TF.aralik = +id.slice(2); }
  else if (id === "hafta") { TF.siklik = "hafta"; TF.aralik = 1; }
  else if (id === "yil") { TF.siklik = "yil"; TF.aralik = 1; }
  else TF.siklik = id;
  panelTazele();
};
TIK["tf-hgun"] = el => { TF.haftaGunu = +el.dataset.id; panelTazele(); };
TIK["tf-ay"] = el => { TF.ay = +el.dataset.id; panelTazele(); };
TIK["tf-gun"] = el => { TF.gun = el.dataset.id; panelTazele(); };
TIK["tf-kesin"] = el => { TF.kesin = el.checked; };
TIK["tf-abonelik"] = el => { TF.abonelik = el.checked; };
TIK["tf-durdur"] = () => {
  const r = D.tekrarlar.find(x => x.id === TF.id);
  r.durdu = !r.durdu;
  if (!r.durdu) r.son = bugun(); // devam edince aradaki günler girilmez
  kaydet("tekrarlar"); TF = null; panelKapat(); ciz();
};
TIK["tf-sil"] = () => {
  if (!TF.silOnay) { TF.silOnay = true; return panelTazele(); }
  D.tekrarlar = D.tekrarlar.filter(x => x.id !== TF.id);
  kaydet("tekrarlar"); TF = null; panelKapat(); ciz();
};
TIK["tf-kaydet"] = () => {
  const hata = m => { TF.hata = m; panelTazele(); };
  const tutar = tutarOku(TF.tutar);
  if (!(tutar > 0)) return hata("Tutarı yaz.");
  if (TF.abonelikYeni) {
    if (!(TF.ad || "").trim()) return hata("Aboneliğin adını yaz.");
    if (!grupBul(TF.grupId)) return hata("Grup seç.");
  } else if (!TF.kalemId) return hata("Kalem seç.");
  if (!TF.baslangic) return hata("Başlangıç tarihini seç.");
  if (TF.bitis && TF.bitis < TF.baslangic) return hata("Bitiş başlangıçtan önce olamaz.");
  let siklik = TF.siklik, aralik = TF.aralik || 1;
  if (siklik === "gun28" || siklik === "gun30") { aralik = +siklik.slice(3); siklik = "gun"; }
  if (siklik === "gunN") { aralik = parseInt(TF.gunSayisi, 10); if (!(aralik > 0)) return hata("Gün sayısını yaz."); siklik = "gun"; }
  if (TF.abonelikYeni) TF.kalemId = kalemEkle("gider", TF.grupId, TF.ad).id; // aynı adlı kalem varsa o kullanılır
  const b = kalemBul(TF.kalemId);
  const veri = { tip: TF.tip, grupId: TF.tip === "gider" ? TF.grupId : "gelir", kalemId: TF.kalemId, kalemAd: b ? b.kalem.ad : "", hesapId: TF.hesapId, tutar, not: (TF.not || "").trim(),
    siklik, aralik, gun: TF.gun === "son" ? "son" : +TF.gun, haftaGunu: +TF.haftaGunu, ay: +TF.ay, baslangic: TF.baslangic, bitis: TF.bitis || "", kesin: !!TF.kesin };
  // Seçilmediyse yazılmaz: adı "Abonelik" ile başlayan gruptakiler kendiliğinden abonelik sayılır
  if (TF.tip === "gider" && typeof TF.abonelik === "boolean") veri.abonelik = TF.abonelik;
  if (TF.yeni) {
    // Geçmiş başlangıçla eklenirse aradaki günler hemen girilir (tekrarlariUygula)
    D.tekrarlar.push(Object.assign({ id: uid(), atlanan: [], son: gunEkle(TF.baslangic, -1) }, veri));
  } else {
    const r = D.tekrarlar.find(x => x.id === TF.id);
    Object.assign(r, veri);
  }
  tekrarlariUygula();
  kaydet("tekrarlar");
  TF = null; panelKapat(); ciz();
};
