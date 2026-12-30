// Alarm ve ilaç ekranlarının ortak parçaları.
import * as M from './model.js';
import * as B from './bulut.js';
import {h, simge, secim, dugme, alan, haber} from './arayuz.js';
import {gonder} from './kabuk.js';

/** Sıra değişmez, yenisi sona eklenir: kayıtta sıra numarası durur (BICIM.md 3.12). */
export const SEKILLER = [['tablet', 'Hap'], ['pill', 'Kapsül'], ['drop', 'Damla'], ['syrup', 'Şurup'], ['vaccine', 'İğne'], ['cream', 'Krem'], ['spray', 'Sprey'], ['eyedrop', 'Göz damlası'], ['half', 'Yarım hap']];
export const RENKLER = [['#1E6FBF', 'Mavi'], ['#2E7D32', 'Yeşil'], ['#C62828', 'Kırmızı'], ['#B45309', 'Turuncu'], ['#7B3FA0', 'Mor'],
  ['#B83268', 'Pembe'], ['#00796B', 'Turkuaz'], ['#546E7A', 'Gri']];
const mod = (n, m) => ((n % m) + m) % m;

/** Buluttan gelen resim; gelene kadar `yoksa` görünür. */
export function resim(uid, klasor, ad, etiket, yoksa) {
  const kutu = h('span', {style: 'display:contents'}, yoksa);
  if (ad) B.dosya(uid, klasor, ad).then(adres => { if (adres) kutu.replaceChildren(h('img', {src: adres, alt: etiket})); });
  return kutu;
}

/** İlacın görseli: resmi varsa resmi, yoksa şekli ve rengi. */
export function hap(uid, a, rem) {
  const e = h('span.hap', {style: `width:${rem}rem;height:${rem}rem;background:${RENKLER[mod(a.tint, 8)][0]}`});
  e.append(resim(uid, 'medicinePhotos', a.photo, a.label + ' resmi', simge(SEKILLER[mod(a.shape, SEKILLER.length)][0])));
  return e;
}

/** Bugünden başlayarak 14 gün; çalacağı günler dolu. */
export function gunSeridi(a, simdi) {
  const bugun = M.gununNo(simdi), an = M.sonraki(a, simdi), ilk = an === null ? Infinity : M.gununNo(an);
  return h('div.gunler', {'aria-hidden': 'true'}, Array.from({length: 14}, (_, i) => {
    const g = bugun + i, calar = a.enabled && g >= ilk && M.calarMi(a, g);
    return h('span', 'PSÇPCCP'[M.haftaninGunu(g)], h(calar ? 'b.calar' : 'b', Number(M.gunMetni(g).slice(8))));
  }));
}

export const giris = (ek = {}) => h('input.gir', {type: 'text', maxLength: 200, ...ek});
export const saatGiris = (dk, degis, ad = 'Saat') => giris({type: 'time', value: M.saat(dk), required: true, 'aria-label': ad,
  onchange: e => { const [s, d] = e.target.value.split(':').map(Number); if (d >= 0) degis(s * 60 + d); }});
export const gunGiris = (gun, degis, ek) => giris({type: 'date', value: gun, max: '2100-01-01', onchange: e => { if (e.target.value) degis(e.target.value); }, ...ek});

export function sayiGiris(ad, deger, degis, ipucu = '') {
  return alan(ad, giris({value: deger, placeholder: ipucu, inputMode: 'decimal', maxLength: 8, oninput: e => degis(e.target.value)}));
}

/** "Her gün", "Gün arayla" ya da "Haftanın günleri"; `a` üzerinde değiştirir. */
export function siklikSecimi(a, {tekSefer} = {}) {
  let tur = a.once ? 'once' : a.days ? 'hafta' : a.everyDays === 1 ? 'her' : 'ara';
  const alt = h('div', {style: 'margin-top:.5rem'});
  const uygula = () => {
    if (tekSefer) {
      if (a.once && tur !== 'once') a.end = '';
      a.once = tur === 'once';
    }
    if (tur !== 'hafta') a.days = 0;
    if (tur === 'her') a.everyDays = 1;
    if (tur === 'ara') {
      if (a.everyDays < 2) a.everyDays = 2;
      alt.replaceChildren(h('label.satir', 'Her', giris({type: 'number', min: 2, max: 365, value: a.everyDays, style: 'width:6rem', 'aria-label': 'Kaç günde bir',
        oninput: e => { a.everyDays = Math.min(365, Math.max(1, Math.round(Number(e.target.value)) || 2)); }}), 'günde bir'));
    } else if (tur === 'hafta') {
      // Yeni seçimde bugünün günü işaretli gelir.
      if (!a.days) a.days = 1 << M.haftaninGunu(M.gunNo(a.start));
      a.everyDays = 1; // Haftanın gününü bilmeyen eski sürüm için.
      const ciz = () => alt.replaceChildren(h('div.secim', M.GUNLER.map((g, i) => h('button', {'aria-pressed': (a.days >> i & 1) === 1, onclick: () => {
        const yeni = a.days ^ 1 << i;
        if (!yeni) return haber('En az bir gün seçili olmalı.');
        a.days = yeni;
        ciz();
      }}, g))));
      ciz();
    } else alt.replaceChildren();
  };
  uygula();
  return h('div', secim([tekSefer && ['once', 'Bir kez'], ['her', 'Her gün'], ['ara', 'Gün arayla'], ['hafta', 'Hafta günleri']].filter(Boolean), tur,
    v => { tur = v; uygula(); }, 'Ne sıklıkla'), alt);
}

/** Resim ekleme: dosya seçme, sürükleme, panodan yapıştırma. `degis(dosyaAdı)`. */
export function resimAlani({uid, klasor, ad, etiket, yoksa, ara, degis}) {
  const yer = h('div'), dosya = h('input', {type: 'file', accept: 'image/*', hidden: true, onchange: () => { ekle(dosya.files[0]); dosya.value = ''; }});
  const ekle = async kaynak => {
    if (!kaynak) return;
    try {
      ad = await B.resimEkle(uid, klasor, kaynak);
      degis(ad);
      ciz();
    } catch (e) {
      console.warn(e);
      haber('Bu resim açılamadı. Başka bir resim dene.');
    }
  };
  const ciz = () => yer.replaceChildren(h('div.satir', {style: 'align-items:stretch;gap:.75rem'},
    h('span.hap', {style: 'width:7rem;height:7rem;background:var(--surface);color:var(--muted)'}, resim(uid, klasor, ad, etiket, yoksa())),
    h('div.sutun.esnek', dugme('Bilgisayardan resim seç', () => dosya.click(), {ikon: 'image'}),
      ara && dugme('Resmini internette bul', () => {
        gonder('ac', {adres: 'https://www.google.com/search?udm=2&q=' + encodeURIComponent(ara())});
        haber('Tarayıcıda resme sağ tıklayıp "Resmi kopyala" de, sonra burada Ctrl+V yap.');
      }),
      ad ? dugme('Resmi kaldır', () => { ad = ''; degis(''); ciz(); }, {tur: 'sil'})
        : h('span.muted.kucuk', 'Kopyaladığın resmi Ctrl+V ile yapıştırabilir ya da buraya sürükleyebilirsin.'))), dosya);
  ciz();
  yer.yapistir = e => {
    const f = [...(e.clipboardData || e.dataTransfer).files].find(x => x.type.startsWith('image/'));
    if (!f) return;
    e.preventDefault();
    ekle(f);
  };
  yer.addEventListener('dragover', e => e.preventDefault());
  yer.addEventListener('drop', yer.yapistir);
  yer.yenile = ciz;
  return yer;
}

/** Yeni kayıtta saat bugün geçtiyse yarından başlar. */
export function ilkBaslangic(a, simdi = Date.now()) {
  const bugun = M.gununNo(simdi), son = Math.max(...M.saatler(a));
  a.start = M.gunMetni(M.anOf(bugun, son) > simdi ? bugun : bugun + 1);
}

/** Hazır süreler ya da istenen dakika. @param a snoozeMinutes alanı değişir */
export function ertelemeSecimi(a) {
  const yer = h('div'), hazir = [5, 10, 15, 30];
  const ciz = baska => yer.replaceChildren(secim([...hazir.map(dk => [dk, dk + ' dk']), [0, 'Başka']], baska || !hazir.includes(a.snoozeMinutes) ? 0 : a.snoozeMinutes, v => {
    if (v) a.snoozeMinutes = v;
    ciz(!v);
    yer.querySelector('input')?.focus();
  }, 'Erteleme süresi'), ...(baska || !hazir.includes(a.snoozeMinutes) ? [h('label.satir', {style: 'margin-top:.5rem'}, giris({type: 'number', min: 1, max: M.EN_UZUN_ERTELEME, value: a.snoozeMinutes, style: 'width:6rem', 'aria-label': 'Kaç dakika',
    oninput: e => { a.snoozeMinutes = Math.min(M.EN_UZUN_ERTELEME, Math.max(1, Math.round(Number(e.target.value)) || 10)); }}), 'dakika')] : []));
  ciz();
  return yer;
}
