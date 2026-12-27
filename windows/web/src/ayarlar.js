import {h, simge, dugme, simgeDugme, acKapa, haber, pencere} from './arayuz.js';
import {karekod, INDIR} from './karekod.js';
import {gonder, dinle} from './kabuk.js';
import {denemeBildirimi} from './bildirim.js';
import {hesapIcerigi} from './hesap.js';
import {durum} from './bulut.js';

const TEMALAR = [['', 'Bilgisayara uy', 'settings'], ['aydinlik', 'Aydınlık', 'sun'], ['karanlik', 'Karanlık', 'moon']];
const koyu = matchMedia('(prefers-color-scheme: dark)');
export const surum = {bu: '', yeni: null, durum: ''};
let otomatik = false, otoGuncelleme = true, bildirimAcik = true, klasor = null;
let cizer = () => {};
const ekCizer = new Set();

/** Ekranı yeniden çizer. */
export const yenile = () => cizer();
/** Açık bir çekmece de kayıtlarla birlikte tazelensin. @return bırakma işi */
yenile.ekle = f => {
  ekCizer.add(f);
  return () => ekCizer.delete(f);
};

const uygula = () => {
  const t = localStorage.getItem('tema') || '', k = t ? t === 'karanlik' : koyu.matches;
  document.documentElement.classList.toggle('karanlik', k);
  document.documentElement.classList.toggle('buyuk', localStorage.getItem('buyuk') === '1');
  gonder('tema', {koyu: k});
};
export function gorunumUygula(ciz) {
  cizer = ciz;
  koyu.addEventListener('change', uygula);
  uygula();
}
export const ekleriCiz = () => ekCizer.forEach(f => f());

dinle('bilgi', m => {
  surum.bu = m.surum;
  otomatik = m.otomatik;
  otoGuncelleme = m.otoGuncelleme !== false;
  bildirimAcik = m.bildirimAcik !== false;
  cizer();
});
dinle('masaustu', m => haber(m.oldu ? 'Dosely simgesi masaüstünde.' : 'Simge oluşturulamadı. Dosely\'yi yeniden kurunca masaüstüne gelir.'));
dinle('guncelleme', m => {
  surum.yeni = m.yeni || null;
  surum.durum = m.durum || '';
  if (m.yeni?.notlar) localStorage.setItem('yenilikler', JSON.stringify(m.yeni)); // Kurulduktan sonra da okunabilsin.
  cizer();
});

function telefonaIndir() {
  const kod = h('div.karekod');
  kod.innerHTML = karekod(INDIR);
  pencere('Telefon uygulamasını indir', h('div', {style: 'text-align:center'}, h('p', 'Android telefonunun kamerasını karekoda tut, çıkan bağlantıya dokun.'), kod,
    h('p.muted.kucuk', 'Karekod okunmazsa telefonun tarayıcısına bu adresi yaz:'), h('p.kalin.kucuk', {style: 'user-select:text;overflow-wrap:anywhere'}, INDIR.replace('https://', ''))),
  [['Bağlantıyı kopyala', () => { navigator.clipboard.writeText(INDIR).then(() => haber('Bağlantı kopyalandı.'), () => haber('Kopyalanamadı.')); return false; }], ['Kapat', null, 'ana']]);
}

const KLASORLER = {
  hesap: ['Hesap', '', 'person', hesapIcerigi],
  gorunum: ['Görünüm', 'Tema, büyük yazı', 'palette', gorunum],
  bildirim: ['Bildirimler', 'Başlangıçta açılma, deneme', 'bell', bildirimler],
  telefon: ['Telefon ve kısayol', 'Telefon uygulaması, masaüstü simgesi', 'phone', telefon],
  guncelleme: ['Güncelleme', '', 'download', guncelleme],
};
/** @param ad boşsa klasörlerin listesi */
export const ayarKlasoru = ad => { klasor = KLASORLER[ad] ? ad : null; };

function gec(ad) {
  ayarKlasoru(ad);
  cizer();
}

export function ayarEkrani() {
  if (klasor) {
    const [ad, , , icerik] = KLASORLER[klasor];
    return [h('header.baslik', simgeDugme('back', 'Ayarlara dön', () => gec(null)), h('h1', ad)), h('div.govde', h('div.dar', icerik()))];
  }
  return [h('header.baslik', h('h1', 'Ayarlar')), h('div.govde', h('div.dar', Object.entries(KLASORLER).map(([k, [ad, alt, ikon]]) => {
    const uyari = k === 'bildirim' && !bildirimAcik ? 'Windows bildirimleri kapatmış' : '';
    return h('button.klasor', {onclick: () => gec(k)}, simge(ikon), h('span.esnek', h('div.kalin', ad),
      h('div.kucuk' + (uyari ? '.bad' : '.muted'), uyari || (k === 'hesap' ? durum.ben.email : k !== 'guncelleme' ? alt : surum.yeni ? 'Yeni sürüm var: ' + surum.yeni.ad : 'Dosely ' + surum.bu))),
    k === 'guncelleme' && surum.yeni && h('i.nokta', {title: 'Yeni sürüm var'}));
  })))];
}

function gorunum() {
  const tema = localStorage.getItem('tema') || '';
  return [TEMALAR.map(([v, ad, ikon]) => h('button.ac', {style: 'width:100%', 'aria-pressed': v === tema, onclick: () => { localStorage.setItem('tema', v); uygula(); cizer(); }}, simge(ikon), h('span', ad), v === tema && h('b.accent', simge('check')))),
    acKapa('Büyük yazı', localStorage.getItem('buyuk') === '1', v => { localStorage.setItem('buyuk', v ? '1' : ''); uygula(); })];
}

function bildirimler() {
  return [h('p.muted.kucuk', 'Bilgisayarda alarm çalmaz, saati gelince bildirim çıkar. Pencereyi kapatsan da Dosely saatin yanında açık kalır.'),
    !bildirimAcik && h('div.uyari', 'Windows, Dosely bildirimlerini kapatmış. Hatırlatmalar görünmez.', h('div', dugme('Windows ayarını aç', () => gonder('bildirimAyari'), {tur: 'cizgi'}))),
    acKapa('Bilgisayar açılınca Dosely de başlasın', otomatik, v => { otomatik = v; gonder('otomatik', {acik: v}); }),
    dugme('Deneme bildirimi göster', () => { denemeBildirimi(); haber('Bildirim çıkmadıysa Windows Ayarlar > Sistem > Bildirimler bölümünde Dosely açık mı bak.'); }, {className: 'dugme genis'})];
}

function telefon() {
  return [dugme('Telefon uygulamasını indir', telefonaIndir, {className: 'dugme genis', ikon: 'download'}),
    dugme('Masaüstü simgesi oluştur', () => gonder('masaustu'), {className: 'dugme genis', ikon: 'plus'})];
}

function guncelleme() {
  const eski = JSON.parse(localStorage.getItem('yenilikler') || 'null'), not = surum.yeni || (eski?.ad === surum.bu ? eski : null);
  return [h('div.kart', h('div.satir', h('div.esnek', h('div.kalin', 'Dosely ' + surum.bu), h('div.muted.kucuk', surum.durum || (surum.yeni ? 'Yeni sürüm var: ' + surum.yeni.ad : ''))),
    surum.yeni ? dugme('Güncelle', () => gonder('guncelle'), {tur: 'ana'}) : dugme('Güncelleme var mı?', () => gonder('guncellemeBak'), {tur: 'duz'})),
  not?.notlar && h('div.kucuk', {style: 'margin-top:.75rem'}, h('div.kalin', surum.yeni ? 'Yeni sürümde' : 'Bu sürümde'), h('p', {style: 'white-space:pre-line'}, not.notlar))),
  acKapa('Kendiliğinden güncellensin', otoGuncelleme, v => { otoGuncelleme = v; gonder('otoGuncelleme', {acik: v}); }),
  h('p.muted.kucuk', {style: 'margin-top:.5rem'}, 'Yeni sürüm arkada iner. Pencere kapalıyken ve yakında ilaç ya da hatırlatma yokken kurulur, bitince haber verilir.')];
}
