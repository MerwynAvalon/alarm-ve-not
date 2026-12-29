import {h, simge, dugme, acKapa, secim, haber, pencere, sor} from './arayuz.js';
import {karekod, INDIR} from './karekod.js';
import {gonder, dinle} from './kabuk.js';
import {denemeBildirimi} from './bildirim.js';
import {hesapIcerigi} from './hesap.js';
import {durum} from './bulut.js';
import {benimBaslik, ayarBasligi} from './baslik.js';
import {hataIcerigi} from './hata.js';
import {yakinAyarlari} from './yakin.js';
import {BOLUMLER, bolumKapali, bolumKoy} from './bolum.js';
import {saatGiris} from './parca.js';
import * as M from './model.js';
import {sutunSayisi, sutunKoy} from './kartlar.js';
import * as T from './tema.js';

const TEMALAR = [['', 'Bilgisayara uy', 'settings'], ['aydinlik', 'Aydınlık', 'sun'], ['karanlik', 'Karanlık', 'moon']];
export const surum = {bu: '', yeni: null, durum: ''};
let otomatik = false, otoGuncelleme = true, bildirimAcik = true, klasor = null;
let cizer = () => {};
const ekCizer = new Set();
M.gunBasiKoy(Number(localStorage.getItem('gun.basi') ?? M.GUN_BASI));

/** Ekranı yeniden çizer. */
export const yenile = () => cizer();
/** Açık bir çekmece de kayıtlarla birlikte tazelensin. @return bırakma işi */
yenile.ekle = f => {
  ekCizer.add(f);
  return () => ekCizer.delete(f);
};

export function gorunumUygula(ciz) {
  cizer = ciz;
  T.basla(() => cizer());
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
  gorunum: ['Görünüm', 'Tema, renkler, arka plan, kartlar', 'palette', gorunum],
  bolumler: ['Gün ve bölümler', 'Yeni günün saati, kullanmadıklarını gizle', 'list', bolumler],
  bildirim: ['Bildirimler', 'Yakınların, başlangıçta açılma, deneme', 'bell', bildirimler],
  telefon: ['Telefon ve kısayol', 'Telefon uygulaması, masaüstü simgesi', 'phone', telefon],
  guncelleme: ['Güncelleme', '', 'download', guncelleme],
  hata: ['Hata bildir', 'Bir şey ters giderse yaz', 'flag', hataIcerigi],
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
    return [ayarBasligi(() => gec(null), ad), h('div.govde', h('div.dar', icerik()))];
  }
  return [benimBaslik(null, 'Ayarlar'), h('div.govde', h('div.dar', Object.entries(KLASORLER).map(([k, [ad, alt, ikon]]) => {
    const uyari = k === 'bildirim' && !bildirimAcik ? 'Windows bildirimleri kapatmış' : '';
    return h('button.klasor', {onclick: () => gec(k)}, simge(ikon), h('span.esnek', h('div.kalin', ad),
      h('div.kucuk' + (uyari ? '.bad' : '.muted'), uyari || (k === 'hesap' ? durum.ben.email : k !== 'guncelleme' ? alt : surum.yeni ? 'Yeni sürüm var: ' + surum.yeni.ad : 'Dosely ' + surum.bu))),
    k === 'guncelleme' && surum.yeni && h('i.nokta', {title: 'Yeni sürüm var'}));
  })))];
}

function gorunum() {
  const tema = localStorage.getItem('tema') || '', g = T.gorunum();
  const koy = (ad, deger) => { localStorage.setItem(ad, deger); T.uygula(); cizer(); };
  const secici = (parca, ad) => [h('div.bolum', ad), h('div.renkler', {role: 'group', 'aria-label': ad}, T.RENKLER.map((r, i) => renkDugmesi(r, T.ornek(parca, i), g[parca] === i, () => koy('renk.' + parca, i))))];
  return [TEMALAR.map(([v, ad, ikon]) => h('button.ac', {style: 'width:100%', 'aria-pressed': v === tema, onclick: () => koy('tema', v)}, simge(ikon), h('span', ad), v === tema && h('b.accent', simge('check')))),
    acKapa('Büyük yazı', localStorage.getItem('buyuk') === '1', v => koy('buyuk', v ? '1' : '')),
    acKapa('Aynı etkin maddeli ilaçları haber ver', localStorage.getItem('madde') !== '0', v => { localStorage.setItem('madde', v ? '1' : '0'); localStorage.removeItem('madde.bilinen'); }),
    h('div.bolum', 'Bir satırda kaç kart olsun?'), secim([2, 3].map(n => [n, () => h('span.sutunornek', {'aria-hidden': 'true'}, Array.from({length: n}, () => h('i'))), `Satırda ${n} kart`]), sutunSayisi(), n => { sutunKoy(n); cizer(); }, 'Satırdaki kart'),
    h('div.bolum', 'Hazır temalar'), h('div.temalar', T.RENKLER.map((r, i) => h('button', {'aria-pressed': [g.arka, g.yazi, g.dugme].every(x => x === i), style: `background:${T.ornek('arka', i)};color:${T.ornek('yazi', i)}`,
      onclick: () => { for (const p of ['arka', 'yazi', 'dugme']) localStorage.setItem('renk.' + p, i); T.uygula(); cizer(); }}, h('i', {style: `background:${T.ornek('dugme', i)}`}), r))),
    h('div.bolum', 'Arka plan resmi'), secim([[T.DUZ, 'Düz'], [T.DESENLI, 'Desenli'], [T.FOTOGRAF, 'Fotoğrafım']], g.resim, v => v === T.FOTOGRAF && !T.fotoVar() ? (fotoSec(koy), cizer()) : koy('arkaplan', v), 'Arka plan resmi'),
    g.resim === T.FOTOGRAF && [h('label.satir', {style: 'margin-top:.75rem'}, h('span.kucuk', 'Belirgin'),
      h('input.esnek', {type: 'range', min: T.EN_AZ, max: T.EN_COK, value: g.soluk, 'aria-label': 'Fotoğrafın solukluğu', oninput: e => { localStorage.setItem('arkaplan.soluk', e.target.value); T.uygula(); }}), h('span.kucuk', 'Soluk')),
    dugme('Fotoğrafı değiştir', () => fotoSec(koy), {ikon: 'image', style: 'margin-top:.5rem'}), h('p.kucuk', {style: 'margin-top:.5rem'}, 'Fotoğraf bu bilgisayardan çıkmaz.')],
    secici('arka', 'Arka plan'), secici('yazi', 'Yazı'), secici('dugme', 'Düğmeler'),
    h('p.muted.kucuk', {style: 'margin:.75rem 0'}, 'Renkler yalnızca bu bilgisayarda değişir.'),
    dugme('Varsayılana dön', () => sor('Renkler ve arka plan ilk hâline dönsün mü? Seçtiğin fotoğraf da silinir.', 'Döndür', () => { T.varsayilan().catch(e => console.warn(e)); cizer(); }))];
}

function renkDugmesi(ad, renk, secili, is) {
  const [r, g, b] = [1, 3, 5].map(i => parseInt(renk.slice(i, i + 2), 16));
  return h('button', {title: ad, 'aria-label': ad, 'aria-pressed': secili, onclick: is, style: `background:${renk};color:${0.3 * r + 0.59 * g + 0.11 * b > 140 ? '#000' : '#FFF'}`}, secili && simge('check'));
}

function fotoSec(koy) {
  h('input', {type: 'file', accept: 'image/*', onchange: async e => {
    if (!e.target.files[0]) return;
    try {
      await T.fotoKoy(e.target.files[0]);
      koy('arkaplan', T.FOTOGRAF);
    } catch (hata) {
      console.warn(hata);
      haber('Bu resim açılamadı. JPG ya da PNG bir resim seç.');
    }
  }}).click();
}

function bildirimler() {
  return [h('p.muted.kucuk', 'Bilgisayarda alarm çalmaz, saati gelince bildirim çıkar. Pencereyi kapatsan da Dosely saatin yanında açık kalır.'),
    !bildirimAcik && h('div.uyari', 'Windows, Dosely bildirimlerini kapatmış. Hatırlatmalar görünmez.', h('div', dugme('Windows ayarını aç', () => gonder('bildirimAyari'), {tur: 'cizgi'}))),
    acKapa('Bilgisayar açılınca Dosely de başlasın', otomatik, v => { otomatik = v; gonder('otomatik', {acik: v}); }),
    dugme('Deneme bildirimi göster', () => { denemeBildirimi(); haber('Bildirim çıkmadıysa Windows Ayarlar > Sistem > Bildirimler bölümünde Dosely açık mı bak.'); }, {className: 'dugme genis'}), yakinAyarlari(cizer)];
}

function bolumler() {
  const basi = M.gunBasiAl();
  return [h('div.bolum', {style: 'margin-top:0'}, 'Yeni gün başlangıcı'), saatGiris(basi, v => { localStorage.setItem('gun.basi', v); M.gunBasiKoy(v); cizer(); }, 'Yeni gün başlangıcı'),
    h('p.muted.kucuk', {style: 'margin-top:.375rem'}, 'Bu saatten önceki gece dozları, su ve adımlar önceki güne yazılır. Alarm saatleri değişmez. Telefonunda da aynı saat seçili olsun.'),
    h('div.bolum', 'Bölümler'), h('p.muted.kucuk', 'Kapattığın gizlenir. Kayıtların silinmez, kurduğun hatırlatmalar gelmeye devam eder.'),
    BOLUMLER.map(([ad, liste]) => [h('div.bolum.muted', ad), liste.map(([id, isim]) => acKapa(isim, !bolumKapali(id), v => { bolumKoy(id, v); cizer(); }, isim))])];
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
