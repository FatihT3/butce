// =====================================================
// TUTAR KUTULARI
// Bütün tutar kutularında (inputmode="decimal") yazarken binlik nokta kendiliğinden konur: 1000 → 1.000
// Noktaları hep uygulama koyar: elle basılan nokta virgül sayılır, silme tuşu noktaya değil rakama işler.
// Virgülden sonra en çok 2 hane. İmleç, solundaki rakam sayısına göre yerinde kalır.
// =====================================================

const TUTAR_TAM_HANE = 12; // virgülden önce en çok hane

// "1234567,5" → "1.234.567,5" (baştaki eksi ve sondaki virgül korunur)
function binlikYaz(sade) {
  const v = sade.indexOf(",");
  const tam = v < 0 ? sade : sade.slice(0, v);
  return tam.replace(/\B(?=(\d{3})+$)/g, ".") + (v < 0 ? "" : sade.slice(v));
}

// Yapıştırılan metni sade hale getirir: "1,234.56 TL" → "1234,56", "1234.5" → "1234,5", "1.500" → "1500"
function tutarSadelestir(s) {
  s = String(s || "").replace(/−/g, "-").replace(/[^\d.,-]/g, "");
  const eksi = s[0] === "-" ? "-" : "";
  s = s.replace(/-/g, "");
  const n = s.lastIndexOf("."), v = s.lastIndexOf(",");
  let ayrac = -1; // ondalık ayracının yeri
  if (n >= 0 && v >= 0) ayrac = Math.max(n, v);
  else if (v >= 0) ayrac = s.indexOf(",") === v ? v : -1;
  else if (n >= 0) ayrac = s.indexOf(".") === n && !/^\d{1,3}\.\d{3}$/.test(s) ? n : -1;
  const rakam = x => x.replace(/\D/g, "");
  return eksi + (ayrac < 0 ? rakam(s) : rakam(s.slice(0, ayrac)) + "," + rakam(s.slice(ayrac + 1)));
}

// Kutudaki metni ve imleci düzeltir. Yeni hali { deger, imlec }; geçersizse null (değişiklik geri alınır)
function tutarDuzelt(deger, imlec) {
  let sade = "", sol = 0; // sol: imlecin solunda kalan karakter sayısı (noktalar hariç)
  for (let i = 0; i < deger.length; i++) {
    const c = deger[i];
    if (/\d/.test(c) || (c === "-" && !sade)) sade += c;
    else if (c === ",") { if (sade.includes(",")) return null; sade += c; }
    else continue;
    if (i < imlec) sol++;
  }
  const eksi = sade[0] === "-" ? 1 : 0;
  let v = sade.indexOf(",");
  let tam = sade.slice(eksi, v < 0 ? undefined : v), kesir = v < 0 ? null : sade.slice(v + 1, v + 3);
  // Baştaki gereksiz sıfırlar: "05" → "5"
  const kisa = tam.replace(/^0+(?=\d)/, "");
  sol -= Math.min(tam.length - kisa.length, Math.max(0, sol - eksi));
  tam = kisa;
  if (tam.length > TUTAR_TAM_HANE) return null;
  // ",5" → "0,5"
  if (kesir !== null && !tam) { tam = "0"; if (sol > eksi) sol++; }
  sade = (eksi ? "-" : "") + tam + (kesir === null ? "" : "," + kesir);
  const yeni = binlikYaz(sade);
  let yer = 0;
  for (let k = 0; yer < yeni.length && k < sol; yer++) if (yeni[yer] !== ".") k++;
  return { deger: yeni, imlec: yer };
}

(function tutarKutulariniKur() {
  const tutarMi = e => e.target && e.target.matches && e.target.matches('input[inputmode="decimal"]');
  let once = null; // değişiklikten önceki hali
  document.addEventListener("beforeinput", e => {
    once = tutarMi(e) ? { el: e.target, deger: e.target.value, bas: e.target.selectionStart, son: e.target.selectionEnd } : null;
  }, true);
  // Yakalama aşamasında çalışır: ekranların kendi dinleyicileri düzeltilmiş değeri görür
  document.addEventListener("input", e => {
    if (!tutarMi(e)) return;
    const el = e.target, tur = e.inputType || "";
    const o = once && once.el === el ? once : null;
    once = null;
    let deger = el.value, imlec = el.selectionStart == null ? deger.length : el.selectionStart;
    if (tur === "insertText" || tur === "insertCompositionText") {
      // Elle basılan nokta virgüldür
      if (e.data === "." && deger[imlec - 1] === ".") deger = deger.slice(0, imlec - 1) + "," + deger.slice(imlec);
    } else if (tur.startsWith("delete")) {
      // Sadece binlik nokta silindiyse yanındaki rakam silinir
      if (o && o.bas === o.son && deger.length === o.deger.length - 1 && o.deger[imlec] === ".") {
        if (tur === "deleteContentForward") deger = deger.slice(0, imlec) + deger.slice(imlec + 1);
        else { deger = deger.slice(0, imlec - 1) + deger.slice(imlec); imlec--; }
      }
    } else {
      // Yapıştırma, otomatik doldurma, kodla yazma
      deger = binlikYaz(tutarSadelestir(deger)); imlec = deger.length;
    }
    const y = tutarDuzelt(deger, imlec) || (o ? { deger: o.deger, imlec: o.bas } : { deger: "", imlec: 0 });
    if (el.value !== y.deger) el.value = y.deger;
    if (document.activeElement === el && el.selectionStart !== y.imlec) el.setSelectionRange(y.imlec, y.imlec);
  }, true);
})();
