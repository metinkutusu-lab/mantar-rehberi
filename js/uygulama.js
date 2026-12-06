import { ETIKETLER, egitimTamamlanabilirMi, tanimlamaAcilabilirMi } from './kurallar.js';
import { DERSLER, FERAGAT_MADDELERI, FERAGAT_TASLAK_NOTU, SORULAR } from './egitim.js';
import { durumuOku, durumuYaz } from './durum.js';
import { bildirim, cizim, el, ikon, ilerlemeCiz, kucukFotograf } from './dom.js';
import { tanimlamaCiz, tanimlamaKapat } from './tanimla.js';
import { hizliSuruyor } from './hizliTanimla.js';
import { guncellemeyiDenetle, kayitAta, surumSatiri } from './surumSatiri.js';
import { SOZLUK, SOZLUK_FOTOGRAFLARI } from './sozluk.js';
import { sozlukFotografi } from './isaretliFoto.js';
import { oku } from './depo.js';
import { ACIL_PAYLASIM_METNI, ozetiIndir, ozetiPaylas } from './ozet.js';
import { CIG_UYARISI, FOTOGRAF_UYARISI, ZEHIRLILIK_ADLARI, fotografAtfi, ozellikSatirlari, tehlikeyeGoreSirala, turleriYukle } from './turler.js';
import { takibiYenile } from './yagmurKarti.js';
import { anaKart, mevsimiYenile } from './anaKart.js';
import { mantarAraAc, mantarAraKapat } from './mantarAra.js';
import { listedeGorunurMu } from './uygunluk.js';

const EKRANLAR = ['tanimla', 'mantar-ara', 'ansiklopedi', 'tarifler', 'acil'];
const EGITIM_ADIM_SAYISI = DERSLER.length + SORULAR.length + 1;

// Eğitimin o anki durumu; yalnızca eğitim bitince cihaza kaydedilir.
const egitim = { adim: 0, cevaplar: [], isaretler: [], tekrar: false };

function egitimiSifirla(tekrar) {
  Object.assign(egitim, { adim: 0, cevaplar: [], isaretler: [], tekrar });
}

function adimaGit(adim) {
  egitim.adim = adim;
  tanimlaCiz();
  window.scrollTo(0, 0);
}

function dersCiz(ders) {
  const govde = el('div', { className: 'ders' }, el('h2', { className: 'adim-baslik', textContent: ders.baslik }));
  if (ders.renkler) {
    for (const etiket of Object.values(ETIKETLER)) {
      govde.append(
        el('div', { className: `renk-kutu renk-${etiket.renk}` },
          el('strong', { textContent: etiket.baslik }),
          el('span', { textContent: etiket.mesaj }),
        ),
      );
    }
  }
  for (const paragraf of ders.paragraflar) govde.append(el('p', { className: 'yonerge', textContent: paragraf }));
  return govde;
}

function soruCiz(i) {
  const soru = SORULAR[i];
  const secilen = egitim.cevaplar[i];
  const liste = el('div', { className: 'secenekler' });
  soru.secenekler.forEach((secenek, j) => {
    liste.append(
      el('button', {
        type: 'button',
        className: `secenek${secilen === j ? ' secili' : ''}`,
        textContent: secenek.metin,
        onclick: () => {
          egitim.cevaplar[i] = j;
          tanimlaCiz();
        },
      }),
    );
  });
  const govde = el('div', { className: 'ders' },
    el('p', { className: 'ust-etiket', textContent: 'Kendini dene' }),
    el('h2', { className: 'adim-baslik', textContent: soru.soru }),
    liste,
  );
  if (secilen !== undefined) {
    const dogru = soru.secenekler[secilen].dogru;
    govde.append(
      bildirim(dogru ? 'tamam' : 'uyari',
        el('p', {}, el('strong', { textContent: dogru ? 'Doğru.' : 'Bu cevap tehlikeli. Tekrar dene.' })),
        el('p', { textContent: soru.aciklama }),
      ),
    );
  }
  return govde;
}

function feragatCiz() {
  const govde = el('div', { className: 'ders' },
    el('h2', { className: 'adim-baslik', textContent: 'Son adım: onay' }),
    el('p', { className: 'yonerge', textContent: 'Devam etmek için üç maddeyi de okuyup işaretle.' }),
  );
  FERAGAT_MADDELERI.forEach((madde, i) => {
    const kutu = el('input', {
      type: 'checkbox',
      checked: egitim.isaretler[i] === true,
      onchange: (olay) => {
        egitim.isaretler[i] = olay.target.checked;
        tanimlaCiz();
      },
    });
    govde.append(el('label', { className: `onay-satiri${egitim.isaretler[i] ? ' secili' : ''}` }, kutu, el('span', { textContent: madde })));
  });
  govde.append(el('p', { className: 'not', textContent: FERAGAT_TASLAK_NOTU }));
  return govde;
}

function egitimiBitir() {
  durumuYaz({
    ...durumuOku(),
    egitimTamam: true,
    feragatOnay: true,
    egitimTarihi: new Date().toISOString(),
  });
  egitimiSifirla(false);
  adimaGit(0);
}

function tekrarIzlemeyiKapat() {
  egitimiSifirla(false);
  adimaGit(0);
}

function egitimAdimiCiz() {
  const { adim } = egitim;
  const soruBaslangici = DERSLER.length;
  const feragatAdimi = soruBaslangici + SORULAR.length;
  let govde;
  let ileriAcik = true;

  if (adim < soruBaslangici) {
    govde = dersCiz(DERSLER[adim]);
  } else if (adim < feragatAdimi) {
    const i = adim - soruBaslangici;
    govde = soruCiz(i);
    ileriAcik = SORULAR[i].secenekler[egitim.cevaplar[i]]?.dogru === true;
  } else {
    govde = feragatCiz();
    ileriAcik = egitimTamamlanabilirMi(SORULAR, egitim.cevaplar, FERAGAT_MADDELERI, egitim.isaretler);
  }

  const sonAdim = adim === feragatAdimi;
  const dugmeler = el('div', { className: 'dugmeler' });
  if (adim > 0) {
    dugmeler.append(el('button', { type: 'button', className: 'ikincil', textContent: 'Geri', onclick: () => adimaGit(adim - 1) }));
  } else if (egitim.tekrar) {
    dugmeler.append(el('button', { type: 'button', className: 'ikincil', textContent: 'Geri', onclick: tekrarIzlemeyiKapat }));
  }
  dugmeler.append(
    el('button', {
      type: 'button',
      className: 'birincil',
      textContent: sonAdim ? 'Eğitimi bitir' : 'İleri',
      disabled: !ileriAcik,
      onclick: () => (sonAdim ? egitimiBitir() : adimaGit(adim + 1)),
    }),
  );

  // Eğitimi daha önce bitiren biri tekrar izlerken istediği an çıkabilir (ilk eğitim yine zorunludur, kural 11).
  if (egitim.tekrar) {
    return el('div', { className: 'adim' },
      el('div', { className: 'tekrar-ust' },
        el('button', { type: 'button', className: 'metin-dugme tekrar-kapat', textContent: '✕ Kapat', onclick: tekrarIzlemeyiKapat }),
      ),
      ilerlemeCiz('Güvenlik eğitimi (tekrar)', adim + 1, EGITIM_ADIM_SAYISI), govde, dugmeler);
  }
  return el('div', { className: 'adim' }, ilerlemeCiz('Güvenlik eğitimi', adim + 1, EGITIM_ADIM_SAYISI), govde, dugmeler);
}

// Kural 11: eğitim ve feragat tamamlanmadan tanımlama açılmaz; onun yerine eğitim gösterilir.
function tanimlaCiz() {
  const kap = document.getElementById('tanimla-icerik');
  if (egitim.tekrar || !tanimlamaAcilabilirMi(durumuOku())) {
    // Mevsim kartları yalnızca ana ekranda görünür; eğitim sırasında yer kaplamasın.
    document.getElementById('mevsim').hidden = true;
    document.getElementById('ana-dugmeler').hidden = true;
    kap.replaceChildren(egitimAdimiCiz());
    return;
  }
  tanimlamaCiz(kap, {
    egitimiTekrarIzle: () => {
      egitimiSifirla(true);
      adimaGit(0);
    },
  });
}

function sozlukCiz() {
  document.getElementById('sozluk').replaceChildren(
    ...SOZLUK.map((madde) => {
      const foto = SOZLUK_FOTOGRAFLARI[madde.foto];
      if (!foto) {
        return el('div', { className: 'kart sozluk-karti' },
          cizim(madde.cizim, 'cizim sozluk-cizim'),
          el('div', {},
            el('h3', { className: 'kart-baslik', textContent: madde.terim }),
            el('p', { textContent: madde.tanim }),
          ),
        );
      }
      return el('div', { className: 'kart sozluk-karti sozluk-fotolu' },
        el('div', {},
          el('h3', { className: 'kart-baslik', textContent: madde.terim }),
          el('p', { textContent: madde.tanim }),
        ),
        sozlukFotografi(foto),
      );
    }),
  );
}

// Kural 8: yenen her türün sayfasında zehirli benzerleri ve ayırt edici farklar yan yana durur.
// adlaTur: tür adından tür kaydına (benzerin fotoğrafını göstermek için).
function turKartiCiz(tur, adlaTur) {
  const govde = el('div', { className: 'tur-govde' });
  if (tur.fotograf) {
    govde.append(el('figure', { className: 'tur-fotograf' },
      el('img', { src: tur.fotograf.dosya, alt: `${tur.ad} (${tur.bilimselAd ?? ''})`, loading: 'lazy', decoding: 'async' }),
      el('figcaption', { textContent: fotografAtfi(tur) }),
    ));
    govde.append(bildirim('uyari', el('p', { textContent: FOTOGRAF_UYARISI })));
  }
  if (tur.cigkenZehirli) govde.append(bildirim('tehlike', el('p', {}, el('strong', { textContent: CIG_UYARISI }))));
  govde.append(el('p', { textContent: tur.aciklama ?? '' }));
  if (tur.nerede) {
    govde.append(el('p', { className: 'tur-nerede' }, el('strong', { textContent: 'Nerede çıkar: ' }), tur.nerede));
  }
  // Püf noktası ve neden zehirlenilir (Metin, 2026-11-01: "püf noktalar nedir, insanlar niye zehirlendi?"; TASLAK).
  if (tur.pufNoktasi) govde.append(el('div', { className: 'puf-noktasi' }, el('strong', { textContent: 'Püf noktası (taslak): ' }), tur.pufNoktasi));
  if (tur.zehirlenmeNedeni) govde.append(bildirim('uyari', el('p', {}, el('strong', { textContent: 'İnsanlar neden zehirleniyor: ' }), tur.zehirlenmeNedeni)));
  if (tur.zehirliBenzerler?.length) {
    govde.append(
      el('h4', { className: 'tur-alt-baslik', textContent: 'Karıştırılan zehirli türler' }),
      ...tur.zehirliBenzerler.map((benzer) =>
        el('div', { className: 'benzer-karti' },
          kucukFotograf(adlaTur.get(benzer.ad), 'benzer-kucuk'),
          el('div', {},
            el('strong', { textContent: benzer.ad }),
            el('p', { textContent: benzer.fark }),
          ),
        ),
      ),
    );
  }
  if (tur.karistirilanlar?.length) {
    govde.append(el('p', {}, el('strong', { textContent: 'Şunlarla karıştırılır: ' }), tur.karistirilanlar.join(', ')));
  }
  const ozellikler = ozellikSatirlari(tur);
  if (ozellikler.length) {
    govde.append(el('details', { className: 'uzman-ayrinti' },
      el('summary', { textContent: 'Uygulamanın kullandığı özellikler (uzman kontrolü için)' }),
      el('ul', {}, ...ozellikler.map((o) => el('li', {}, el('span', { className: 'not', textContent: `${o.soru} ` }), o.cevaplar.join(', ')))),
    ));
  }
  govde.append(el('p', { className: 'not', textContent: `Kaynak: ${tur.kaynak ?? 'belirtilmedi'}` }));

  return el('details', { className: `kart tur-karti tur-${tur.zehirlilik}`, id: `tur-${tur.id}` },
    el('summary', {},
      kucukFotograf(tur),
      el('span', { className: 'tur-baslik' },
        el('strong', { textContent: tur.ad }),
        el('em', { className: 'bilimsel-ad', textContent: tur.bilimselAd ?? '' }),
      ),
      el('span', { className: `rozet rozet-${tur.zehirlilik}`, textContent: ZEHIRLILIK_ADLARI[tur.zehirlilik] ?? 'Bilinmiyor' }),
    ),
    govde,
  );
}

async function turleriCiz() {
  const hepsi = await turleriYukle();
  const turler = tehlikeyeGoreSirala(hepsi.filter(listedeGorunurMu));
  const adlaTur = new Map(hepsi.map((t) => [t.ad, t]));
  const kartCiz = (tur) => turKartiCiz(tur, adlaTur);
  const tehlikeli = turler.filter((t) => t.zehirlilik !== 'yenen');
  const yenen = turler.filter((t) => t.zehirlilik === 'yenen');
  const kap = document.getElementById('turler-listesi');
  kap.replaceChildren();
  if (tehlikeli.length) {
    kap.append(el('h2', { className: 'bolum-basligi', textContent: 'Ölümcül ve zehirli türler' }), ...tehlikeli.map(kartCiz));
  }
  if (yenen.length) {
    kap.append(
      el('h2', { className: 'bolum-basligi', textContent: 'Yenen türler' }),
      el('p', { className: 'not', textContent: 'Her birinin ölümcül veya zehirli bir benzeri vardır. Uzman görmeden yeme.' }),
      ...yenen.map(kartCiz),
    );
  }
}

// Acil ekranı: son tanımlamanın özeti doktora gösterilmek üzere cihazdan okunur.
let sonOzetAdresi;
async function sonOzetiGoster() {
  const kayit = await oku('son-ozet');
  if (!kayit?.resim) return;
  if (sonOzetAdresi) URL.revokeObjectURL(sonOzetAdresi);
  sonOzetAdresi = URL.createObjectURL(kayit.resim);
  const tarih = new Date(kayit.tarih).toLocaleString('tr-TR', { dateStyle: 'long', timeStyle: 'short' });
  // Gönder ve kaydet (Metin, 2026-11-02: "zehirlendiyse indirebilmeli, WhatsApp'la ya da e-postayla gönderebilmeli").
  const durumMetni = el('p', { className: 'not', 'aria-live': 'polite' });
  const bildir = (sonucu) => {
    durumMetni.textContent = {
      paylasildi: 'Özet gönderildi.',
      vazgecildi: '',
      indirildi: 'Özet resmi telefona kaydedildi (İndirilenler ya da galeri).',
    }[sonucu];
  };
  document.getElementById('son-ozet').replaceChildren(
    el('div', { className: 'kart' },
      el('h2', { className: 'kart-baslik', textContent: 'Son tanımlaman' }),
      el('p', { textContent: `${tarih}. Mantar yediysen bu resmi doktora göster ya da gönder: fotoğraflar ve cevapların içinde.` }),
      el('img', { className: 'son-ozet-resmi', src: sonOzetAdresi, alt: 'Son tanımlamanın özeti' }),
      el('div', { className: 'son-ozet-dugmeler' },
        el('button', { type: 'button', className: 'birincil', onclick: async () => bildir(await ozetiPaylas(kayit.resim, null, ACIL_PAYLASIM_METNI)) },
          ikon('paylas'), el('span', { textContent: 'Gönder (WhatsApp, e-posta…)' })),
        el('button', { type: 'button', className: 'ikincil', onclick: () => bildir(ozetiIndir(kayit.resim)) },
          ikon('indir'), el('span', { textContent: 'Telefona kaydet' })),
      ),
      durumMetni,
    ),
  );
}

function ekraniGoster() {
  const istenen = location.hash.slice(1);
  const secili = EKRANLAR.includes(istenen) ? istenen : 'tanimla';
  for (const ad of EKRANLAR) {
    document.getElementById(ad).hidden = ad !== secili;
  }
  for (const link of document.querySelectorAll('.alt-menu a')) {
    link.classList.toggle('secili', link.getAttribute('href') === `#${secili}`);
  }
  if (secili === 'acil') sonOzetiGoster();
  // Canlı konum yalnızca Mantar ara ekranı açıkken çalışır.
  if (secili === 'mantar-ara') mantarAraAc();
  else mantarAraKapat();
  // Kamera ve mikrofon yalnızca Tanımla ekranı açıkken çalışır.
  if (secili !== 'tanimla') tanimlamaKapat();
  window.scrollTo(0, 0);
}

window.addEventListener('hashchange', ekraniGoster);
// Ana karttaki mevsim fotoğrafına dokununca: ansiklopedi açılır, o türün kartı açılıp ekrana getirilir.
// Ansiklopediye ana sayfadan gelindiyse altta "Ana sayfaya dön" düğmesi durur (Metin, 2026-10-28: "çıkmak için buton yok");
// başka bir ekrana geçince kaybolur.
const anaSayfayaDon = el('a', { className: 'ana-sayfaya-don', href: '#tanimla', hidden: true },
  el('span', { className: 'geri-ok', 'aria-hidden': 'true' }), 'Ana sayfaya dön');
document.body.append(anaSayfayaDon);
window.addEventListener('hashchange', () => { if (location.hash !== '#ansiklopedi') anaSayfayaDon.hidden = true; });

// Acil ekranından geldiğin yere dönüş (Metin, 2026-11-02: "acile basınca ana sayfaya dönmek için buton göremedim").
// Yarım kalan tanımlama kaybolmaz; düğme onu söyler.
const DONUS_ADLARI = { 'mantar-ara': 'Haritaya dön', ansiklopedi: 'Ansiklopediye dön', tarifler: 'Tariflere dön' };
let oncekiEkran = 'tanimla';
const aciltenDon = el('a', { className: 'ana-sayfaya-don', href: '#tanimla', hidden: true });
document.body.append(aciltenDon);
window.addEventListener('hashchange', ({ oldURL }) => {
  const onceki = new URL(oldURL).hash.slice(1) || 'tanimla';
  if (location.hash === '#acil') {
    if (onceki !== 'acil') oncekiEkran = EKRANLAR.includes(onceki) ? onceki : 'tanimla';
    const ad = DONUS_ADLARI[oncekiEkran] ?? (hizliSuruyor() ? 'Tanımlamaya dön' : 'Ana sayfaya dön');
    aciltenDon.href = `#${oncekiEkran}`;
    aciltenDon.replaceChildren(el('span', { className: 'geri-ok', 'aria-hidden': 'true' }), ad);
    aciltenDon.hidden = false;
  } else aciltenDon.hidden = true;
});
document.addEventListener('ansiklopedide-ac', ({ detail: id }) => {
  location.hash = 'ansiklopedi';
  anaSayfayaDon.hidden = false;
  const ac = (deneme = 0) => {
    const kart = document.getElementById(`tur-${id}`);
    if (!kart) { if (deneme < 20) setTimeout(() => ac(deneme + 1), 100); return; }
    kart.open = true;
    kart.scrollIntoView({ block: 'start' });
    window.scrollBy(0, -70);
  };
  setTimeout(ac, 50);
});
// Uygulama günlerce açık kalabilir; öne gelince mevsim çubuğu ve takip edilen yerin yağmuru güncellenir.
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible') {
    mevsimiYenile();
    takibiYenile();
  }
});
document.getElementById('mevsim').replaceChildren(anaKart());
tanimlaCiz();
sozlukCiz();
turleriCiz();
ekraniGoster();
// Sayfa kurulunca ana ekran görünür olur (css: #tanimla:not(.hazir)); kurulurken kartlar yerleşip zıplamasın.
document.getElementById('tanimla').classList.add('hazir');

// Yeni sürüm indirilince sayfa kendiliğinden yenilenir (Metin'in isteği, 2026-10-26: güncelleme geç geliyordu).
// Yarım kalan bir tanımlama varsa yenilenmez (fotoğraflar kaybolmasın): bant gösterilir, uygulama öne gelince yeniden bakılır.
let yeniSurumHazir = false;
function yeniSurumaGec() {
  yeniSurumHazir = true;
  if (hizliSuruyor()) guncellemeUyarisiGoster();
  else location.reload();
}

function guncellemeUyarisiGoster() {
  if (document.getElementById('guncelleme')) return;
  document.body.append(
    el('div', { id: 'guncelleme', className: 'guncelleme-bandi', role: 'status' },
      el('span', { textContent: 'Uygulamanın yeni sürümü hazır.' }),
      el('button', { type: 'button', className: 'birincil', textContent: 'Yenile', onclick: () => location.reload() }),
    ),
  );
}

// Sayfanın altında sürüm, yayın tarihi, "son sürüm yüklü" ve güncelle düğmesi (Metin'in isteği, 2026-10-27).
document.querySelector('.feragat-satiri')?.before(surumSatiri());

if ('serviceWorker' in navigator) {
  // İlk kurulumda da denetleyici değişir; uyarı yalnızca eski bir sürüm çalışıyorken gösterilir.
  const eskiSurumVardi = Boolean(navigator.serviceWorker.controller);
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (eskiSurumVardi) yeniSurumaGec();
  });
  navigator.serviceWorker.register('./sw.js', { updateViaCache: 'none' }).then((kayit) => {
    // Uygulama öne gelince ve açıkken yarım saatte bir yeni sürüm var mı diye bakılır (internet yoksa sessizce geçilir).
    kayitAta(kayit);
    const bak = () => guncellemeyiDenetle();
    bak();
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState !== 'visible') return;
      if (yeniSurumHazir && !hizliSuruyor()) location.reload();
      else bak();
    });
    setInterval(() => {
      if (document.visibilityState === 'visible') bak();
    }, 30 * 60 * 1000);
  });
}
