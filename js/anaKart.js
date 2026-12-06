// Ana ekrandaki tek "Mantar zamanı" kartı (Metin'in isteği, 2026-10-26: üç ayrı kart yerine tek kart):
// - Üstte mantar mevsimi ve takip edilen yerin çubukları; altında Şimdi güncelle / Takibi bırak.
// - (i) düğmesi bütün açıklamaları tek yerde açar: mevsim tarihleri, nereye bakmalı, yerin yağmur ayrıntıları.
// - "Yerlerim": kayıtlı ve gizli yerlerin tek listesi, yer arama, konum ve elle yağmur tarihi.
import { cubukCiz, el, kucukFotograf } from './dom.js';
import { MEVSIM_NOTU, SICAKLIK_IPUCU, mevsimDurumu } from './mevsim.js';
import { turleriYukle } from './turler.js';
import { aranmaSirasinaGore, mevsimdeMi, toplananTurler } from './uygunluk.js';
import { KAYNAK_NOTU, YAGMUR_NOTU } from './yagmur.js';
import { aramaBolumu, takipBilgisi, takipSatiri } from './yagmurKarti.js';
import { arananTurIdleri, takipBilgiMetni, takipKutulari, takipSecici } from './takipMantarlari.js';
import { konumBolumu, yerlerimAcildi, yerlerimListesi } from './yerlerim.js';

const tarih = (t) => t.toLocaleDateString('tr-TR', { day: 'numeric', month: 'long' });

const mevsimSatiri = el('div', { className: 'ana-satir' });
const mevsimBilgisi = el('div', { className: 'bilgi-bolum' });

// Kartın en üstünde bu mevsimin bütün mantarları: kaydırılabilir şerit, fotoğraf ve ad (Metin, 2026-10-28: "Mantar zamanı"
// başlığı kalktı, altındaki "Sonbahar mantar mevsimi" satırı aynı şeyi söylüyordu). Yalnızca şu ay mevsimi olan (TASLAK
// `aylar`) toplanan türler, aranma sırasıyla; dokununca ansiklopedideki sayfası açılır. Toprak altında yetişen yumrular
// (trüf, keme) renk katmadığı için sona. Fotoğrafları çekenler ve lisansları (i) panelinde yazar.
const YUMRULAR = new Set(['kara-truf', 'keme']);
const mevsimFotolari = el('div', { className: 'mevsim-fotolari', role: 'list', 'aria-label': 'Bu mevsimin mantarları' });
const fotoKaynaklari = el('p', { className: 'not' });
const takipNotu = el('p', { className: 'not' });

const bilgiPaneli = el('div', { className: 'bilgi-paneli', hidden: true },
  mevsimBilgisi,
  takipBilgisi(),
  takipNotu,
  el('p', { className: 'not', textContent: `${YAGMUR_NOTU} ${KAYNAK_NOTU}` }),
  fotoKaynaklari,
);

// Aranan mantarlar (js/takipMantarlari.js) şeridin başında; mevsim listesinde tekrar edilmezler (Metin, 2026-11-04).
let cizimSirasi = 0;
async function mevsimFotolariniCiz() {
  const bu = ++cizimSirasi;
  const ay = new Date().getMonth() + 1;
  const turler = await turleriYukle();
  const aranan = new Set(arananTurIdleri());
  const secilen = aranmaSirasinaGore(turler
    .filter((t) => toplananTurler([t]).length && t.aylar?.length && mevsimdeMi(t, ay) && t.fotograf?.dosya && !aranan.has(t.id)))
    .sort((x, y) => YUMRULAR.has(x.id) - YUMRULAR.has(y.id));
  const notMetni = await takipBilgiMetni();
  if (bu !== cizimSirasi) return; // Arada yeni bir çizim başladıysa eskisi yazılmasın.
  mevsimFotolari.replaceChildren(...takipKutulari(turler), ...secilen.map((t) => {
    const d = el('button', { type: 'button', className: 'mevsim-foto', onclick: () => document.dispatchEvent(new CustomEvent('ansiklopedide-ac', { detail: t.id })) },
      kucukFotograf(t, 'mevsim-foto-resim'), el('span', { className: 'mevsim-foto-ad', textContent: t.ad.replace(/\s*\(.*\)$/, '') }));
    d.setAttribute('role', 'listitem');
    d.setAttribute('aria-label', `${t.ad.replace(/\s*\(.*\)$/, '')}: ansiklopedide aç`);
    return d;
  }));
  takipNotu.textContent = notMetni;
  const fotolu = [...turler.filter((t) => aranan.has(t.id) && t.fotograf), ...secilen];
  fotoKaynaklari.textContent = fotolu.length
    ? `Üstteki fotoğraflar: ${fotolu.map((t) => `${t.ad.replace(/\s*\(.*\)$/, '')}: ${t.fotograf.cekan ?? t.fotograf.ceken ?? ''}, ${t.fotograf.lisans}`).join('; ')}.`
    : '';
}
document.addEventListener('mevsim-seridi-yenile', () => mevsimFotolariniCiz());

const bilgiDugmesi = el('button', {
  type: 'button',
  className: 'bilgi-dugme',
  textContent: 'i',
  onclick: () => {
    bilgiPaneli.hidden = !bilgiPaneli.hidden;
    bilgiDugmesi.setAttribute('aria-expanded', String(!bilgiPaneli.hidden));
  },
});
bilgiDugmesi.setAttribute('aria-label', 'Açıklamaları göster');
bilgiDugmesi.setAttribute('aria-expanded', 'false');

const yerlerim = el('details', { className: 'yerlerim' },
  el('summary', {},
    el('span', {},
      el('strong', { textContent: 'Yerlerim' }),
      el('span', { className: 'yagmur-ozet', textContent: 'Kayıtlı yerler, yer ara, konumum' }),
    ),
    el('span', { className: 'acilir-ok', 'aria-hidden': 'true' }),
  ),
  el('div', { className: 'yerlerim-govde' }, yerlerimListesi(), konumBolumu(), aramaBolumu()),
);
yerlerim.addEventListener('toggle', () => { if (yerlerim.open) yerlerimAcildi(); });
// "Yer seç" düğmesi (takip edilen yer yokken) Yerlerim'i açar.
document.addEventListener('yerlerimi-ac', () => {
  yerlerim.open = true;
  yerlerim.scrollIntoView({ behavior: 'smooth', block: 'start' });
});

const kart = el('section', { className: 'kart ana-kart' },
  el('div', { className: 'ana-ust' },
    mevsimFotolari,
    bilgiDugmesi,
  ),
  // Aradığın mantarların seçicisi şeridin hemen altında açılır.
  takipSecici(),
  mevsimSatiri,
  takipSatiri(),
  // "Mantar ara" düğmesi 2026-11-04'te sayfanın en üstüne, Fotoğrafla tanımla'nın yanına taşındı (js/tanimla.js).
  bilgiPaneli,
  yerlerim,
);

// Mevsim adının önündeki renkli yaprak (Metin, 2026-11-08: "mevsimi çağrıştıran güzel bir yaprak koysak").
// İlkbahar taze yeşil, yaz koyu yeşil, sonbahar turuncu-kahve akçaağaç yaprağı, kış buz mavisi kırağılı yaprak.
// Sabit metinlerdir; kullanıcı girdisi içermez.
const YAPRAK = '<path class="yaprak-govde" d="M4.5 19.5C4.5 10.5 10 4 20 4c0 10-5.5 15.5-15.5 15.5z"/><path class="yaprak-damar" d="M4.5 19.5 15 9M9.5 14.2V10.5M12.4 11.4h3.4"/>';
const AKCAAGAC = '<path class="yaprak-govde" d="M12 2.5l1.7 3.4 2.4-1-.4 3.6 3.3-1.3-1 3.1 3.3 1.2-3.6 2.7.9 2.2-4.1-.7-1 2.6H12.6v3.9h-1.2v-3.9H10.5l-1-2.6-4.1.7.9-2.2-3.6-2.7 3.3-1.2-1-3.1 3.3 1.3-.4-3.6 2.4 1z"/><path class="yaprak-damar" d="M12 18.1V6.5M12 13l-4-3.5M12 13l4-3.5"/>';
const KIRAGI = '<circle class="yaprak-kiragi" cx="14.5" cy="7" r="0.9"/><circle class="yaprak-kiragi" cx="17.3" cy="9.6" r="0.7"/><circle class="yaprak-kiragi" cx="9" cy="17.3" r="0.7"/>';
const MEVSIM_YAPRAKLARI = { ilkbahar: YAPRAK, yaz: YAPRAK, sonbahar: AKCAAGAC, kis: YAPRAK + KIRAGI };

export function mevsimYapragi(tur) {
  const y = el('span', { className: `mevsim-yaprak yaprak-${tur}`, 'aria-hidden': 'true' });
  y.innerHTML = `<svg viewBox="0 0 24 24">${MEVSIM_YAPRAKLARI[tur] || YAPRAK}</svg>`;
  return y;
}

const kisaMevsimAdi = (ad) => ad.replace(/ mantar mevsimi$/, '');

// Mevsim satırı ve açıklaması; gün değişince yeniden çizilir.
export function mevsimiYenile() {
  mevsimFotolariniCiz();
  const d = mevsimDurumu();
  mevsimSatiri.className = `ana-satir${d.icinde ? '' : ' mevsim-disi'}`;
  mevsimSatiri.replaceChildren(
    el('div', { className: 'mevsim-ust' },
      // Mevsim dışında sıradaki mevsimin adı ve başlamasına kalan gün yazar (Metin, 2026-10-27: "bitince sıradaki sezona
      // kadar şu kadar gün kaldı mı yazacak?").
      // Satırda yalnızca mevsimin adı (Metin, 2026-11-22: "Sonbahar mantar mevsimi" iki satıra taşıyıp sayfayı aşağı
      // itiyordu); yaprak simgesi ve kalan gün zaten mantar mevsimini anlatıyor. Uzun ad (i) panelinde duruyor.
      el('strong', { className: 'mevsim-ad' }, mevsimYapragi(d.tur), d.icinde ? kisaMevsimAdi(d.ad) : `Sıradaki: ${kisaMevsimAdi(d.ad)}`),
      el('span', { className: 'mevsim-gun', textContent: d.icinde ? `${d.kalanGun} gün kaldı` : `${d.kalanGun} gün sonra başlıyor` }),
    ),
    cubukCiz(Math.round((d.icinde ? d.kalanOran : 0) * 100), 'Mantar mevsiminin kalan kısmı'),
  );
  mevsimBilgisi.replaceChildren(
    el('p', {}, el('strong', { textContent: d.icinde ? `${d.ad}: ` : `Sıradaki: ${d.ad}, ` }),
      d.icinde ? `${tarih(d.baslangic)} – ${tarih(d.bitis)}. ` : `başlangıç ${tarih(d.baslangic)}. `,
      MEVSIM_NOTU),
    el('p', { textContent: `${d.ipucu} ${SICAKLIK_IPUCU}` }),
  );
}

export function anaKart() {
  mevsimiYenile();
  return kart;
}
