// =====================================================
// HESAP MAKİNESİ
// Tutar kutusunun sağındaki düğmeyle açılır; toplama, çıkarma, çarpma ve parantez.
// İşlem önceliği vardır (2+3×4 = 14). Sonuç "Kullan" ile kutuya kuruşa yuvarlanmış yazılır.
// Hesap ondalık hatası olmasın diye tam sayılarla (BigInt) yapılır: 0,1+0,2 = 0,3
// =====================================================

const HM_EN_UZUN = 80;     // işlemdeki en çok karakter
const HM_KESIR_HANE = 6;   // bir sayının virgülden sonra en çok hanesi (oranla çarpmak için)

// ---------- Hesaplama ----------
// Sayı: { n: BigInt, h: ondalık hane } → n / 10^h
function _hmTopla(a, b, isaret) {
  const h = Math.max(a.h, b.h);
  return { n: a.n * 10n ** BigInt(h - a.h) + isaret * b.n * 10n ** BigInt(h - b.h), h };
}
// "12,5+3×(4−1)" → sonuç; yazım hatalıysa null
function hmHesapla(s) {
  let i = 0;
  const toplam = () => {
    let a = carpim();
    while (a && (s[i] === "+" || s[i] === "−")) {
      const isaret = s[i++] === "+" ? 1n : -1n, b = carpim();
      a = b && _hmTopla(a, b, isaret);
    }
    return a;
  };
  const carpim = () => {
    let a = carpan();
    while (a && s[i] === "×") { i++; const b = carpan(); a = b && { n: a.n * b.n, h: a.h + b.h }; }
    return a;
  };
  const carpan = () => {
    if (s[i] === "−") { i++; const a = carpan(); return a && { n: -a.n, h: a.h }; }
    if (s[i] === "(") { i++; const a = toplam(); return a && s[i++] === ")" ? a : null; }
    const m = /^\d+(?:,(\d*))?/.exec(s.slice(i));
    if (!m) return null;
    i += m[0].length;
    return { n: BigInt(m[0].replace(",", "")), h: (m[1] || "").length };
  };
  const a = toplam();
  return a && i === s.length ? a : null;
}
// Sonucu kuruşa yuvarlar (yarım kuruş yukarı) ve sade yazar: "-1234,5"
function hmYuvarla(a) {
  let n = a.n < 0n ? -a.n : a.n;
  if (a.h > 2) { const b = 10n ** BigInt(a.h - 2); n = (n + b / 2n) / b; } else n *= 10n ** BigInt(2 - a.h);
  const kesir = String(n % 100n).padStart(2, "0").replace(/0+$/, "");
  return (a.n < 0n && n ? "−" : "") + n / 100n + (kesir ? "," + kesir : "");
}
const _hmParantez = s => (s.match(/\(/g) || []).length - (s.match(/\)/g) || []).length;
// Yarım kalan işlemi tamamlar: sondaki işaretler atılır, açık parantezler kapanır
function hmTamamla(s) {
  s = s.replace(/[+−×(,]+$/, "");
  return s + ")".repeat(Math.max(0, _hmParantez(s)));
}
// İşlemin sonucu: { yazi: "1234,5", buyuk } ya da null (boş)
function hmSonuc(s) {
  const t = hmTamamla(s), a = t && hmHesapla(t);
  if (!a) return null;
  const yazi = hmYuvarla(a);
  return { yazi, buyuk: yazi.replace("−", "").split(",")[0].length > TUTAR_TAM_HANE };
}

// ---------- Tuşlar ----------
// İşleme tuşu ekler ve yeni işlemi döndürür; olmayacak tuş işlemi değiştirmez
// sonucta: ekranda "=" sonucu ya da kutudan gelen tutar var; rakam basılınca yeni sayı başlar
function hmTus(s, tus, sonucta) {
  if (tus === "C") return "";
  if (tus === "sil") return s.slice(0, -1);
  if (tus === "=") { const r = hmSonuc(s); return r && !r.buyuk ? r.yazi : s; }
  if (sonucta && /[\d,(]/.test(tus)) s = "";
  const son = s.slice(-1), sayi_ = (/\d+(?:,\d*)?$/.exec(s) || [""])[0];
  let y = s;
  if (/\d/.test(tus)) {
    if (son === ")") y = s + "×" + tus;
    else if (sayi_ === "0") y = s.slice(0, -1) + tus;
    else {
      const [tam, kesir] = sayi_.split(",");
      if (kesir !== undefined ? kesir.length < HM_KESIR_HANE : tam.length < TUTAR_TAM_HANE) y = s + tus;
    }
  } else if (tus === ",") {
    if (son === ")") y = s + "×0,";
    else if (!sayi_) y = s + "0,";
    else if (!sayi_.includes(",")) y = s + ",";
  } else if (tus === "(") {
    y = (son === "," ? s.slice(0, -1) : s) + (sayi_ || son === ")" ? "×(" : "(");
  } else if (tus === ")") {
    if (_hmParantez(s) > 0 && (sayi_ || son === ")")) y = (son === "," ? s.slice(0, -1) : s) + ")";
  } else {
    // + − ×: sondaki işaretin yerine geçer; başta ve "(" sonrasında sadece eksi olur
    const kok = s.replace(/[+−×,]+$/, "");
    if (kok && !kok.endsWith("(")) y = kok + tus;
    else y = tus === "−" ? kok + "−" : kok;
  }
  return y.length > HM_EN_UZUN ? s : y;
}

// ---------- Panel ----------
let HM = null; // { hedef: kutu id'si, islem, onceki, sonucta }

const HM_TUSLAR = ["C", "(", ")", "sil", "7", "8", "9", "×", "4", "5", "6", "−", "1", "2", "3", "+", "0", ",", "="];
const HM_AD = { C: "Temizle", "(": "Parantez aç", ")": "Parantez kapat", sil: "Son haneyi sil", "×": "Çarpı", "−": "Eksi", "+": "Artı", ",": "Virgül", "=": "Eşittir" };

// Tutar kutusunun içine konan düğme
function hesapMakDugmesi(kutuId) {
  return '<button type="button" class="hm-ac" data-is="hesapmak-ac" data-hedef="' + kutuId + '" aria-label="Hesap makinesi">' + simge("hesapMak", "#7AA7FF", 24) + "</button>";
}
const hmGoster = s => s.replace(/\d+(,\d*)?/g, binlikYaz);

TIK["hesapmak-ac"] = el => {
  const kutu = $(el.dataset.hedef);
  if (!kutu) return;
  const t = tutarOku(kutu.value);
  HM = { hedef: el.dataset.hedef, islem: t > 0 ? hmYuvarla({ n: BigInt(Math.round(t * 100)), h: 2 }) : "", onceki: "", sonucta: t > 0 };
  kutu.blur();
  panelAc(hesapMakPaneli, () => { HM = null; });
};
function hesapMakPaneli() {
  return {
    baslik: "Hesap makinesi",
    govde: '<div class="hm-ekran"><div class="hm-ust" id="hm-ust"></div><div class="hm-islem" id="hm-islem" aria-live="polite"></div></div>' +
      '<div class="hm-tuslar">' + HM_TUSLAR.map(t => '<button type="button" data-is="hm-tus" data-tus="' + t + '" class="' + (/[\d,]/.test(t) ? "" : t === "=" ? "esit" : "islem") + (t === "0" ? " genis" : "") + '"' +
        (HM_AD[t] ? ' aria-label="' + HM_AD[t] + '"' : "") + ">" + (t === "sil" ? simge("silGeri", "#7AA7FF", 24) : t) + "</button>").join("") + "</div>",
    ayak: '<button type="button" class="dugme" data-is="hm-kullan" id="hm-kullan"></button>',
    sonra: hmEkranTazele
  };
}
// Sadece ekran ve Kullan düğmesi tazelenir (tuşlar yeniden çizilmez)
function hmEkranTazele() {
  const r = hmSonuc(HM.islem), islemVar = /[+−×(]/.test(HM.islem.replace(/^−/, ""));
  const e = $("hm-islem");
  e.textContent = hmGoster(HM.islem) || "0";
  e.classList.toggle("uzun", HM.islem.length > 14);
  e.scrollLeft = e.scrollWidth;
  $("hm-ust").textContent = r && r.buyuk ? "Sonuç çok büyük" : HM.onceki ? hmGoster(HM.onceki) + " =" : islemVar && r ? "= " + hmGoster(r.yazi) : "";
  const olur = !!r && !r.buyuk && r.yazi !== "0" && !r.yazi.startsWith("−");
  const b = $("hm-kullan");
  b.disabled = !olur;
  b.innerHTML = "<span>Kullan</span><small>" + (olur ? esc(hmGoster(r.yazi)) + " ₺" : r && !r.buyuk ? "Tutar sıfırdan büyük olmalı" : "") + "</small>";
}
function hmBas(tus) {
  const eski = HM.islem, yeni = hmTus(eski, tus, HM.sonucta);
  if (tus === "=") {
    const r = hmSonuc(eski);
    if (!r || r.buyuk) return;
    if (yeni !== eski) HM.onceki = hmTamamla(eski);
    HM.sonucta = true;
  } else { HM.onceki = ""; HM.sonucta = false; }
  HM.islem = yeni;
  hmEkranTazele();
}
TIK["hm-tus"] = el => hmBas(el.dataset.tus);
TIK["hm-kullan"] = () => {
  const r = hmSonuc(HM.islem), hedef = HM.hedef;
  if (!r || r.buyuk) return;
  panelKapat();
  // Kutuya elle yazılmış gibi verilir; ekranın kendi dinleyicisi değeri alır
  const kutu = $(hedef);
  if (!kutu) return;
  kutu.value = binlikYaz(r.yazi);
  kutu.dispatchEvent(new Event("input", { bubbles: true }));
};
// Bilgisayarda klavyeyle de kullanılır
document.addEventListener("keydown", e => {
  if (!HM || !$("hm-islem") || e.ctrlKey || e.metaKey || e.altKey) return;
  const t = { "*": "×", x: "×", "-": "−", ".": ",", Backspace: "sil", Delete: "C", Enter: "=" }[e.key] || e.key;
  if (e.key === "Escape") { e.preventDefault(); return panelKapat(); }
  if (e.key === "Enter" && e.target.closest && e.target.closest("button:not([data-tus])")) return; // odaktaki düğme çalışsın
  if (!HM_TUSLAR.includes(t)) return;
  e.preventDefault();
  hmBas(t);
});
