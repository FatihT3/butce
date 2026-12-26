// =====================================================
// EKRAN ALTYAPISI
// Simgeler, sekmeler, alt sayfa yığını, alttan açılan paneller ve soru penceresi.
// Ekranlar HTML metni olarak çizilir; tıklamalar data-* öznitelikleriyle tek yerden yakalanır.
// =====================================================

// ---------- Simgeler (çizgi simgeler, emoji yok) ----------
const SIMGE_YOLLARI = {
  takvim: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>',
  ozet: '<path d="M12 3a9 9 0 1 0 9 9h-9z"/><path d="M15 3.5A9 9 0 0 1 20.5 9H15z"/>',
  hesaplar: '<path d="M3 7a2 2 0 0 1 2-2h13v4"/><rect x="3" y="7" width="18" height="13" rx="2"/><path d="M16 13.5h2"/>',
  borc: '<path d="M12 3v18M7 8l5-5 5 5M5 21h14"/>',
  birikim: '<path d="M4 11a7 7 0 0 1 14 0v5a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2z"/><path d="M18 11h2M9 18v2M14 18v2M10 8h3"/>',
  ayarlar: '<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M19 5l-2 2M7 17l-2 2"/>',
  arti: '<path d="M12 5v14M5 12h14"/>',
  geri: '<path d="M15 5l-7 7 7 7"/>',
  ileri: '<path d="M9 6l6 6-6 6"/>',
  sag: '<path d="M9 6l6 6-6 6"/>',
  asagi: '<path d="M6 9l6 6 6-6"/>',
  kapat: '<path d="M6 6l12 12M18 6L6 18"/>',
  kart: '<rect x="2.5" y="5" width="19" height="14" rx="2"/><path d="M2.5 10h19M6 15h4"/>',
  banka: '<path d="M3 10l9-6 9 6M5 10v8M19 10v8M9 10v8M15 10v8M3 20h18"/>',
  nakit: '<rect x="2.5" y="6" width="19" height="12" rx="2"/><circle cx="12" cy="12" r="2.5"/><path d="M6 9v.01M18 15v.01"/>',
  kisi: '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
  esitle: '<path d="M20 11a8 8 0 0 0-14.5-4.5M4 4v4h4M4 13a8 8 0 0 0 14.5 4.5M20 20v-4h-4"/>',
  liste: '<path d="M8 6h13M8 12h13M8 18h13M3.5 6h.01M3.5 12h.01M3.5 18h.01"/>',
  duzenle: '<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="M13 7l4 4"/>',
  sil: '<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/>',
  havale: '<path d="M17 3l4 4-4 4M3 7h18M7 21l-4-4 4-4M21 17H3"/>',
  uyari: '<path d="M12 4l9 16H3z"/><path d="M12 10v4M12 17v.01"/>',
  hesapMak: '<rect x="5" y="3" width="14" height="18" rx="2.5"/><path d="M8.5 7h7M8.5 12h.01M12 12h.01M15.5 12h.01M8.5 16.5h.01M12 16.5h.01M15.5 16.5h.01"/>',
  silGeri: '<path d="M9 5h10a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H9l-6-7z"/><path d="M11.5 9.5l5 5M16.5 9.5l-5 5"/>',
  goz: '<path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z"/><circle cx="12" cy="12" r="3"/>',
  gozKapali: '<path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z"/><circle cx="12" cy="12" r="3"/><path d="M4 4l16 16"/>',
  ok: '<path d="M5 12.5l4.5 4.5L19 7.5"/>'
};
// Renkler tema değişkenine çevrilir (açık/koyu mod ve renk teması için)
const SIMGE_RENK = { "#F2F4F7": "var(--yazi)", "#9AA3B2": "var(--soluk)", "#7AA7FF": "var(--vurgu)", "#0A1530": "var(--vurgu-yazi)", "#F2A65A": "var(--uyari)", "#FF8A7A": "var(--gider)" };
function simge(ad, renk, boy, kalin) {
  return '<svg aria-hidden="true" width="' + (boy || 22) + '" height="' + (boy || 22) + '" viewBox="0 0 24 24" fill="none" style="stroke:' + (SIMGE_RENK[renk] || renk || "currentColor") +
    '" stroke-width="' + (kalin || 1.8) + '" stroke-linecap="round" stroke-linejoin="round">' + SIMGE_YOLLARI[ad] + "</svg>";
}

// ---------- Alt menü simgeleri (çok renkli çizim; seçili sekmenin arkası kendi renginde) ----------
const SEKME_RENK = { takvim: "#FF6B5E", ozet: "#F5A524", hesaplar: "#4F8CFF", borc: "#A78BFA", birikim: "#F472B6", ayarlar: "#8E9AAF" };
const SEKME_SIMGE = {
"takvim":'<rect x="3" y="4.5" width="18" height="16.5" rx="3" fill="#F4F6FA" stroke="#C5CCD8" stroke-width=".6"/><path d="M3 7.5a3 3 0 0 1 3-3h12a3 3 0 0 1 3 3V10H3z" fill="#FF5A4E"/><rect x="7" y="2.5" width="2" height="4" rx="1" fill="#3B4252"/><rect x="15" y="2.5" width="2" height="4" rx="1" fill="#3B4252"/><rect x="6.5" y="12.5" width="3" height="2.5" rx=".6" fill="#FF8A7A"/><rect x="10.5" y="12.5" width="3" height="2.5" rx=".6" fill="#C5CCD8"/><rect x="14.5" y="12.5" width="3" height="2.5" rx=".6" fill="#C5CCD8"/><rect x="6.5" y="16.5" width="3" height="2.5" rx=".6" fill="#C5CCD8"/><rect x="10.5" y="16.5" width="3" height="2.5" rx=".6" fill="#C5CCD8"/>',
"ozet":'<path d="M11 3.5a8.5 8.5 0 1 0 8.5 8.5H11z" fill="#4F8CFF"/><path d="M11 12h8.5a8.5 8.5 0 0 1-3 6.5z" fill="#5FD3C0"/><path d="M13.5 2a8.5 8.5 0 0 1 8.5 8.5h-8.5z" fill="#F5A524"/>',
"hesaplar":'<rect x="5" y="3" width="13" height="8" rx="1.5" fill="#5FD3C0" transform="rotate(-8 11 7)"/><rect x="2.5" y="7" width="19" height="14" rx="3" fill="#C98A4B"/><path d="M2.5 10a3 3 0 0 1 3-3h13a3 3 0 0 1 3 3v1h-19z" fill="#A86E35"/><rect x="14.5" y="12.5" width="7" height="5" rx="2" fill="#8A5626"/><circle cx="17.5" cy="15" r="1.2" fill="#F5C26B"/>',
"borc":'<rect x="2" y="5" width="20" height="14" rx="3" fill="#7C6CF0"/><rect x="2" y="8.5" width="20" height="2.8" fill="#3E318F"/><rect x="5" y="13.5" width="4" height="3" rx=".8" fill="#F5C26B"/><rect x="11" y="14.5" width="7" height="1.4" rx=".7" fill="#C9C1FF"/>',
"birikim":'<ellipse cx="11.5" cy="13" rx="8" ry="6.2" fill="#F472B6"/><path d="M6 8.5L5 4.5l4 2.2z" fill="#E0559C"/><rect x="18" y="11" width="3.5" height="4" rx="1.5" fill="#E0559C"/><rect x="7" y="17.5" width="2.6" height="4" rx="1" fill="#E0559C"/><rect x="13.5" y="17.5" width="2.6" height="4" rx="1" fill="#E0559C"/><rect x="9.5" y="7.6" width="5" height="1.5" rx=".75" fill="#9D2E68"/><circle cx="15.5" cy="11.5" r="1" fill="#3B1730"/><circle cx="12" cy="4" r="2.5" fill="#F5C26B"/>',
"ayarlar":'<path d="M10.3 2h3.4l.5 2.6 1.9.8 2.2-1.5 2.4 2.4-1.5 2.2.8 1.9 2.6.5v3.4l-2.6.5-.8 1.9 1.5 2.2-2.4 2.4-2.2-1.5-1.9.8-.5 2.6h-3.4l-.5-2.6-1.9-.8-2.2 1.5-2.4-2.4 1.5-2.2-.8-1.9L2 13.7v-3.4l2.6-.5.8-1.9-1.5-2.2 2.4-2.4 2.2 1.5 1.9-.8z" fill="#9AA3B2"/><circle cx="12" cy="12" r="3.6" fill="#5B6475"/><circle cx="12" cy="12" r="1.6" fill="#D5DAE3"/>',
};
function sekmeSimge(id) {
  return '<span class="sekme-simge" style="--sr:' + SEKME_RENK[id] + '"><svg aria-hidden="true" width="28" height="28" viewBox="0 0 24 24">' + SEKME_SIMGE[id] + "</svg></span>";
}

// ---------- Uygulama durumu ----------
const UI = {
  sekme: "takvim",
  yigin: [],          // alt sayfalar: [{ tip, ... }]
  paneller: [],       // açık paneller: [{ ciz: () => {baslik, govde, ayak, ...}, kapaninca }]
  takvimAy: null,     // gösterilen dönem (YYYY-MM)
  ozet: { mod: "ay", ay: null, yil: null, tip: "gider" }
};
const SEKMELER = [["takvim", "Takvim"], ["ozet", "Özet"], ["hesaplar", "Hesaplar"], ["borc", "Borç"], ["birikim", "Birikim"], ["ayarlar", "Ayarlar"]];
const EKRANLAR = {};     // sekme ve alt sayfa çizicileri: EKRANLAR[ad] = () => html
const ALT_SAYFALAR = {}; // ALT_SAYFALAR[tip] = sayfa => { baslik, altBaslik, govde, sabitAlt, arti }

function altMenuCiz() {
  $("alt-menu").innerHTML = SEKMELER.map(([id, ad]) =>
    '<button type="button" data-sekme="' + id + '" class="' + (UI.sekme === id ? "secili" : "") + '"' + (UI.sekme === id ? ' aria-current="page"' : "") + ">" +
    sekmeSimge(id) + ad + "</button>").join("");
}

// Ekranı baştan çizer (kaydırma yeri korunur)
function ciz(kaydirmaSifirla) {
  const sayfa = $("sayfa");
  const ust = UI.yigin[UI.yigin.length - 1];
  document.body.classList.toggle("alt-sayfada", !!ust);
  document.body.classList.remove("arti-var");
  sayfa.className = "";
  if (ust) {
    const s = cizerken(() => ALT_SAYFALAR[ust.tip](ust));
    sayfa.classList.add("alt-sayfa");
    if (s.sabitAlt) sayfa.classList.add("sabit-alt");
    if (s.arti) document.body.classList.add("arti-var");
    sayfa.innerHTML =
      '<div class="ust-cubuk"><button type="button" class="ikon-dugme" data-geri aria-label="Geri">' + simge("geri", "#F2F4F7", 24) + "</button>" +
      '<div class="orta"><b>' + esc(s.baslik) + "</b>" + (s.altBaslik ? "<small>" + esc(s.altBaslik) + "</small>" : "") + "</div>" +
      gozDugmesi() + (s.sag || "") + "</div>" + s.govde + (s.sabitAlt ? '<div class="sabit-alt-dugmeler">' + s.sabitAlt + "</div>" : "");
  } else {
    sayfa.classList.add("sekme-sayfa");
    sayfa.innerHTML = cizerken(() => sekmeUstCiz() + (EKRANLAR[UI.sekme] || (() => '<div class="bos-durum">Bu bölüm bir sonraki aşamada gelecek.</div>'))());
    altMenuCiz();
  }
  seritSigdir();
  if (kaydirmaSifirla) window.scrollTo(0, 0);
  // Açık panel varsa onu da tazele
  if (UI.paneller.length) panelTazele();
}

// Özet şeridindeki tutarlar (Gelir · Gider · Kalan) sığmıyorsa hepsi birlikte küçülür, birbirine girmez (1.9.3)
function seritSigdir() {
  document.querySelectorAll("#sayfa .ozet-serit").forEach(s => {
    const l = [...s.querySelectorAll("b")];
    l.forEach(b => { b.style.fontSize = b.dataset.boy || (b.dataset.boy = b.style.fontSize || "17px"); });
    let boy = parseFloat(l[0].style.fontSize);
    while (boy > 11 && l.some(b => b.scrollWidth > b.parentElement.clientWidth)) { boy -= 0.5; l.forEach(b => { b.style.fontSize = boy + "px"; }); }
  });
}

// ---------- Sekmelerin sabit üst barı: sayfa adı + dönem (Takvim ve Özet'te oklarla değişir) ----------
function sekmeUstBilgi() {
  const ad = (SEKMELER.find(x => x[0] === UI.sekme) || [, ""])[1];
  const ayYaz = ay => donemGunu() !== 1 ? ayAdi(ay) : "";
  if (UI.sekme === "takvim") {
    const ay = UI.takvimAy || buDonemAyi(), ar = donemAraligi(ay);
    return { ad, ana: ar.metin, alt: ayYaz(ay), kaydir: "takvim-kaydir", bugun: ay !== buDonemAyi() ? "takvim-bugun" : "" };
  }
  if (UI.sekme === "ozet") {
    const o = UI.ozet, ar = ozetAraligi();
    const ileriYok = o.mod === "ay" ? ayKaydir(o.ay, 0) >= ayKaydir(buDonemAyi(), 12) : o.yil >= +bugun().slice(0, 4) + 1;
    return { ad, ana: o.mod === "ay" ? donemAraligi(o.ay).metin : ar.baslik, alt: o.mod === "ay" ? ayYaz(o.ay) : "", kaydir: "ozet-kaydir", ileriYok, bugun: (o.mod === "ay" ? o.ay !== buDonemAyi() : o.yil !== +buDonemAyi().slice(0, 4)) ? "ozet-bugun" : "" };
  }
  const ay = buDonemAyi();
  return { ad, ana: donemAraligi(ay).metin, alt: ayYaz(ay) };
}
// Tutarları gizle / göster (1.9)
function gozDugmesi() {
  return '<button type="button" class="ikon-dugme goz" data-is="tutar-gizle" aria-pressed="' + tutarGizli + '" aria-label="Tutarları ' + (tutarGizli ? "göster" : "gizle") + '">' + simge(tutarGizli ? "gozKapali" : "goz", tutarGizli ? "#7AA7FF" : "#9AA3B2", 20) + "</button>";
}
function sekmeUstCiz() {
  const b = sekmeUstBilgi();
  const ok = (n, et) => b.kaydir ? '<button type="button" class="ikon-dugme" data-is="' + b.kaydir + '" data-n="' + n + '" aria-label="' + et + '"' + (n > 0 && b.ileriYok ? ' disabled style="opacity:.3"' : "") + ">" + simge(n < 0 ? "geri" : "ileri", "#F2F4F7") + "</button>" : "";
  const bugun = b.bugun ? '<button type="button" class="kucuk-dugme mavi" data-is="' + b.bugun + '">Bugün</button>' : "";
  return '<header class="sekme-ust' + (b.kaydir ? " gezinir" : "") + '">' +
    '<div class="su-ad">' + esc(b.ad) + gozDugmesi() + "</div>" +
    '<div class="su-donem">' + ok(-1, "Önceki dönem") + '<div class="su-orta"><b>' + esc(b.ana) + "</b>" + (b.alt ? "<small>" + esc(b.alt) + "</small>" : "") + "</div>" + bugun + ok(1, "Sonraki dönem") + "</div></header>";
}

function sekmeAc(id) { UI.sekme = id; UI.yigin = []; ciz(true); }
function altSayfaAc(sayfa) { UI.yigin.push(sayfa); ciz(true); }
function geri() { UI.yigin.pop(); ciz(true); }

// ---------- Alttan açılan panel ----------
// tanim: () => { baslik, altBaslik?, govde, ayak?, uzun?, sinif? }
function panelAc(tanim, kapaninca) {
  UI.paneller.push({ tanim, kapaninca });
  panelTazele(true);
}
function panelTazele(yeni) {
  const p = UI.paneller[UI.paneller.length - 1];
  const kutu = $("panel"), perde = $("perde");
  if (!p) { kutu.classList.remove("acik"); perde.classList.remove("acik"); setTimeout(() => { if (!UI.paneller.length) kutu.innerHTML = ""; }, 260); return; }
  const govdeKaydirma = !yeni && kutu.querySelector(".panel-govde") ? kutu.querySelector(".panel-govde").scrollTop : 0;
  const t = cizerken(p.tanim);
  kutu.className = "panel" + (t.uzun ? " uzun" : "") + " acik";
  kutu.setAttribute("aria-label", t.baslik);
  kutu.innerHTML =
    '<div class="panel-bas"><div class="tutamak"></div><div class="satir-bas"><div><h2>' + esc(t.baslik) + "</h2>" +
    (t.altBaslik ? '<span class="alt-baslik">' + esc(t.altBaslik) + "</span>" : "") + "</div>" +
    (t.sag || "") +
    '<button type="button" class="ikon-dugme" data-panel-kapat aria-label="Kapat">' + simge("kapat", "#9AA3B2") + "</button></div>" + (t.basAlti || "") + "</div>" +
    '<div class="panel-govde">' + t.govde + "</div>" + (t.ayak ? '<div class="panel-ayak">' + t.ayak + "</div>" : "");
  perde.classList.add("acik");
  const g = kutu.querySelector(".panel-govde");
  if (g && govdeKaydirma) g.scrollTop = govdeKaydirma;
  secilenCipiGoster(kutu);
  if (t.sonra) t.sonra(kutu);
}
// Yana kayan sırada seçili çip ekranın dışında kalıyorsa sıra ona kaydırılır (1.9.5). Borcu öde'de kart seçili geliyor
// ama hesap çoksa sağda kaldığı için seçilmemiş gibi görünüyordu.
function secilenCipiGoster(kutu) {
  kutu.querySelectorAll(".cipler").forEach(s => {
    const c = s.querySelector(".cip.secili");
    if (!c) return;
    const a = s.getBoundingClientRect(), b = c.getBoundingClientRect();
    if (b.left < a.left + 20 || b.right > a.right - 20) s.scrollLeft += b.left + b.width / 2 - (a.left + a.width / 2);
  });
}
// Klavye açıkken panel klavyenin üstünde kalan alana sığar (1.9.4). iPhone klavyeyi sayfanın üstüne açıyor ve sayfanın
// boyunu değiştirmiyor: panelin altındaki Kaydet klavyenin arkasında kalıyordu.
function klavyeKur() {
  const g = window.visualViewport, kok = document.documentElement;
  if (!g) return;
  let once = "";
  const ayarla = () => {
    const kapali = window.innerHeight - g.height; // klavyenin (ve kaymanın) kapattığı yükseklik
    const acik = kapali > 120 && g.scale < 1.05;
    const alt = acik ? Math.max(0, Math.round(kapali - g.offsetTop)) : 0, boy = Math.round(g.height);
    const hal = acik ? alt + "|" + boy : "";
    if (hal === once) return;
    once = hal;
    kok.classList.toggle("klavye", acik);
    kok.style.setProperty("--klavye", alt + "px");
    kok.style.setProperty("--gorunen", boy + "px");
    const e = document.activeElement;
    if (acik && e && e.closest && e.closest(".panel-govde")) e.scrollIntoView({ block: "nearest" });
  };
  g.addEventListener("resize", ayarla);
  g.addEventListener("scroll", ayarla);
}
function panelKapat() {
  const p = UI.paneller.pop();
  panelTazele();
  if (p && p.kapaninca) p.kapaninca();
}
function tumPanelleriKapat() { UI.paneller = []; panelTazele(); }

// ---------- Soru penceresi ----------
// secenekler: [{ yazi, tur: "" | "ikincil" | "tehlike", is: () => {} }]
function sor(baslik, metin, secenekler) {
  soruKapat();
  const perde = document.createElement("div"); perde.id = "soru-perde";
  const k = document.createElement("div"); k.className = "soru"; k.id = "soru"; k.setAttribute("role", "alertdialog");
  k.innerHTML = "<div><h3>" + esc(baslik) + "</h3>" + (metin ? "<p style='margin-top:6px'>" + esc(metin) + "</p>" : "") + "</div>" +
    '<div class="dugmeler">' + secenekler.map((s, i) => '<button type="button" class="dugme ' + (s.tur || "") + '" data-soru="' + i + '">' + esc(s.yazi) + "</button>").join("") + "</div>";
  document.body.append(perde, k);
  k.addEventListener("click", e => {
    const b = e.target.closest("[data-soru]");
    if (!b) return;
    soruKapat();
    const s = secenekler[+b.dataset.soru];
    if (s.is) s.is();
  });
  perde.addEventListener("click", soruKapat);
}
function soruKapat() { ["soru", "soru-perde"].forEach(id => { const e = $(id); if (e) e.remove(); }); }

// ---------- Tıklama yönlendirici ----------
// Ekranlar kendi data-* işleyicilerini buraya ekler: TIK["eylem"] = (el, olay) => {}
const TIK = {};
TIK["tutar-gizle"] = () => { tutarGizli = !tutarGizli; if (tutarGizli) yaz(GIZLI_ANAHTAR, 1); else localStorage.removeItem(GIZLI_ANAHTAR); ciz(); };
function tiklamaKur() {
  document.addEventListener("click", e => {
    const el = e.target.closest("[data-sekme],[data-geri],[data-panel-kapat],[data-is]");
    if (!el) return;
    if (el.dataset.sekme) return sekmeAc(el.dataset.sekme);
    if (el.hasAttribute("data-geri")) return geri();
    if (el.hasAttribute("data-panel-kapat")) return panelKapat();
    const f = TIK[el.dataset.is];
    if (f) f(el, e);
  });
  $("perde").addEventListener("click", panelKapat);
}
