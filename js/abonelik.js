// =====================================================
// ABONELİKLER (Ayarlar › İşlemler › Abonelikler)
// Ayrı veri yok: tekrarlayan giderlerden abonelik olanlar listelenir (durdurulan ve bitenler hariç). Kuralda `abonelik`
// true/false ise o geçerlidir ("Abonelik ekle" ya da "Aboneliklerde göster", grup fark etmez); yoksa grubunun adı "Abonelik…" ise sayılır (1.7).
// Aylık karşılık: haftalık ×52/12, yıllık /12, N ayda bir /N, N günde bir ×365/12/N.
// Sıradaki ödeme, her birinin aylık ve yıllık tutarı. Kuraldan yazılan son kaydın tutarı kuraldakinden
// farklıysa (fiyat değişmiş, kayıt elle düzeltilmiş) uyarı çıkar; "Güncelle" kuralın tutarını son ödemeye eşitler.
// =====================================================

const abonelikGrubuMu = g => !!g && normal(g.ad).startsWith("abonelik");
const abonelikMi = r => typeof r.abonelik === "boolean" ? r.abonelik : abonelikGrubuMu(grupBul(r.grupId));
function abonelikKurallari() {
  const bg = bugun();
  return (D.tekrarlar || []).filter(r => r.tip === "gider" && !r.durdu && !(r.bitis && r.bitis < bg) && abonelikMi(r));
}
function aylikKarsilik(r) {
  const n = r.aralik || 1;
  if (r.siklik === "hafta") return r.tutar * 52 / 12 / n;
  if (r.siklik === "yil") return r.tutar / 12;
  if (r.siklik === "gun") return r.tutar * 365 / 12 / (r.aralik || 30);
  return r.tutar / n;
}
const abonelikAylik = () => y2(abonelikKurallari().reduce((t, r) => t + aylikKarsilik(r), 0));
// Kuraldan yazılan son kayıt (bugüne kadar)
function sonAbonelikKaydi(r) {
  const bg = bugun();
  return D.kayitlar.filter(k => k.tekrarId === r.id && k.tarih <= bg).sort((a, b) => b.tarih.localeCompare(a.tarih))[0] || null;
}

ALT_SAYFALAR.abonelikler = function () {
  const l = abonelikKurallari().map(r => ({ r, aylik: aylikKarsilik(r), sonraki: sonrakiTekrar(r), son: sonAbonelikKaydi(r) }))
    .sort((a, b) => b.aylik - a.aylik);
  let html = '<div class="yigin">';
  const ekle = '<button type="button" class="ekle-dugme" data-is="abonelik-ekle">' + simge("arti", "#7AA7FF", 20, 2) + "Abonelik ekle</button>";
  if (!l.length) {
    html += '<div class="kutu bos-durum">Henüz abonelik yok. Netflix, iCloud gibi düzenli ödemelerini ekle, günü gelince harcama olarak kendiliğinden yazılır.</div>' + ekle;
    return { baslik: "Abonelikler", govde: html + "</div>" };
  }
  const aylik = l.reduce((t, x) => t + x.aylik, 0);
  html += '<div class="kutu ozet-serit"><div><small>Aylık</small><b style="font-size:22px">' + tl(aylik) + '</b></div><div><small>Yıllık</small><b style="font-size:22px">' + tl(aylik * 12) + "</b></div></div>";
  const siradaki = l.filter(x => x.sonraki).sort((a, b) => a.sonraki.localeCompare(b.sonraki))[0];
  if (siradaki) {
    const gun = gunFarki(bugun(), siradaki.sonraki);
    const d = tarihOku(siradaki.sonraki);
    html += '<div class="kutu satir" style="border:1px solid var(--kenar)"><span class="takvim-yaprak"><b>' + d.getDate() + "</b><small>" + AYLAR_KISA[d.getMonth()].toLocaleUpperCase("tr-TR") + "</small></span>" +
      '<span class="ana"><small>Sıradaki ödeme · ' + (gun <= 1 ? "yarın" : gun + " gün sonra") + "</small><b>" + esc(kalemAdi(siradaki.r)) + " · " + tl(siradaki.r.tutar) + "</b></span></div>";
  }
  html += '<div class="bolum"><div class="bolum-baslik"><span>Tümü · en pahalıdan</span></div><div class="kutu">' + l.map(x =>
    '<button type="button" class="satir" data-is="tekrar-duzenle" data-id="' + x.r.id + '"><span class="ana"><b>' + esc(kalemAdi(x.r)) + "</b><small>" + esc(siklikMetni(x.r) + " · " + hesapAdi(x.r.hesapId)) + "</small></span>" +
    '<span style="display:flex;flex-direction:column;align-items:flex-end"><span class="tutar">' + tl(x.r.tutar) + '</span><small class="soluk say" style="font-size:12px">' + tl(x.aylik * 12) + "/yıl</small></span></button>").join("") + "</div></div>";
  html += ekle;
  // Fiyatı değişenler
  l.filter(x => x.son && Math.abs(x.son.tutar - x.r.tutar) > 0.004).forEach(x => {
    html += '<div class="kutu satir" style="border:1px solid var(--uyari);align-items:flex-start;padding-top:12px;padding-bottom:12px">' + simge("uyari", "#F2A65A", 22) +
      '<span class="ana"><b style="white-space:normal">' + esc(kalemAdi(x.r)) + " fiyatı değişmiş olabilir</b><small style=\"white-space:normal\">Son ödeme " + esc(tl(x.son.tutar)) + " (" + esc(kisaTarih(x.son.tarih)) + "), tekrarda " + esc(tl(x.r.tutar)) + " yazıyor.</small></span>" +
      '<button type="button" class="kucuk-dugme mavi" style="align-self:center" data-is="abonelik-guncelle" data-id="' + x.r.id + '">Güncelle</button></div>';
  });
  html += '<div class="bilgi-yazi" style="padding:0 4px">Aboneliğe dokununca düzenlenir. Tekrarlayan bir gideri burada görmek için onu düzenleyip “Aboneliklerde göster”i işaretle.</div>';
  return { baslik: "Abonelikler", govde: html + "</div>" };
};
TIK["abonelik-ekle"] = () => tekrarYeni({ abonelik: true });
TIK["abonelik-guncelle"] = el => {
  const r = D.tekrarlar.find(x => x.id === el.dataset.id);
  const son = r && sonAbonelikKaydi(r);
  if (!son) return;
  r.tutar = son.tutar;
  kaydet("tekrarlar"); ciz();
  bildir(kalemAdi(r) + " tutarı " + tl(son.tutar) + " oldu");
};
