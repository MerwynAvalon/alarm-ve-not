import {h, simge, dugme, acKapa, haber, pencere} from './arayuz.js';
import {karekod, INDIR} from './karekod.js';
import {gonder, dinle} from './kabuk.js';
import {denemeBildirimi} from './bildirim.js';

const TEMALAR = [['', 'Bilgisayara uy', 'settings'], ['aydinlik', 'Aydınlık', 'sun'], ['karanlik', 'Karanlık', 'moon']];
const koyu = matchMedia('(prefers-color-scheme: dark)');
export const surum = {bu: '', yeni: null, durum: ''};
let otomatik = false, bildirimAcik = true;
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
  bildirimAcik = m.bildirimAcik !== false;
  cizer();
});
dinle('masaustu', m => haber(m.oldu ? 'Dosely simgesi masaüstünde.' : 'Simge oluşturulamadı. Dosely\'yi yeniden kurunca masaüstüne gelir.'));
dinle('guncelleme', m => {
  surum.yeni = m.yeni || null;
  surum.durum = m.durum || '';
  cizer();
});

function telefonaIndir() {
  const kod = h('div.karekod');
  kod.innerHTML = karekod(INDIR);
  pencere('Telefon uygulamasını indir', h('div', {style: 'text-align:center'}, h('p', 'Android telefonunun kamerasını karekoda tut, çıkan bağlantıya dokun.'), kod,
    h('p.muted.kucuk', 'Karekod okunmazsa telefonun tarayıcısına bu adresi yaz:'), h('p.kalin.kucuk', {style: 'user-select:text;overflow-wrap:anywhere'}, INDIR.replace('https://', ''))),
  [['Bağlantıyı kopyala', () => { navigator.clipboard.writeText(INDIR).then(() => haber('Bağlantı kopyalandı.'), () => haber('Kopyalanamadı.')); return false; }], ['Kapat', null, 'ana']]);
}

export function ayarEkrani() {
  const tema = localStorage.getItem('tema') || '';
  return [h('header.baslik', h('h1', 'Ayarlar')), h('div.govde', h('div.dar',
    h('h2.bolum', {style: 'margin-top:0'}, 'Görünüm'),
    TEMALAR.map(([v, ad, ikon]) => h('button.ac', {style: 'width:100%', 'aria-pressed': v === tema, onclick: () => { localStorage.setItem('tema', v); uygula(); cizer(); }}, simge(ikon), h('span', ad), v === tema && h('b.accent', simge('check')))),
    acKapa('Büyük yazı', localStorage.getItem('buyuk') === '1', v => { localStorage.setItem('buyuk', v ? '1' : ''); uygula(); }),
    h('h2.bolum', 'Bildirimler'),
    h('p.muted.kucuk', 'Bilgisayarda alarm çalmaz, saati gelince bildirim çıkar. Pencereyi kapatsan da Dosely saatin yanında açık kalır.'),
    !bildirimAcik && h('div.uyari', 'Windows, Dosely bildirimlerini kapatmış. Hatırlatmalar görünmez.', h('div', dugme('Windows ayarını aç', () => gonder('bildirimAyari'), {tur: 'cizgi'}))),
    acKapa('Bilgisayar açılınca Dosely de başlasın', otomatik, v => { otomatik = v; gonder('otomatik', {acik: v}); }),
    dugme('Deneme bildirimi göster', () => { denemeBildirimi(); haber('Bildirim çıkmadıysa Windows Ayarlar > Sistem > Bildirimler bölümünde Dosely açık mı bak.'); }, {className: 'dugme genis'}),
    h('h2.bolum', 'Telefon'),
    dugme('Telefon uygulamasını indir', telefonaIndir, {className: 'dugme genis', ikon: 'download'}),
    h('h2.bolum', 'Kısayol'),
    dugme('Masaüstü simgesi oluştur', () => gonder('masaustu'), {className: 'dugme genis', ikon: 'plus'}),
    h('h2.bolum', 'Sürüm'),
    h('div.kart', h('div.satir', h('div.esnek', h('div.kalin', 'Dosely ' + surum.bu), h('div.muted.kucuk', surum.durum || (surum.yeni ? 'Yeni sürüm var: ' + surum.yeni.ad : ''))),
      surum.yeni ? dugme('Güncelle', () => gonder('guncelle'), {tur: 'ana'}) : dugme('Güncelleme var mı?', () => gonder('guncellemeBak'), {tur: 'duz'})),
    surum.yeni?.notlar && h('p.kucuk', {style: 'margin-top:.5rem;white-space:pre-line'}, surum.yeni.notlar))))];
}
