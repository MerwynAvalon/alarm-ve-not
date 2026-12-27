// Acil durum kartı. Yakınlar göremez; kilit ekranında gösterme telefonun ayarıdır.
import * as M from './model.js';
import * as B from './bulut.js';
import {h, dugme, alan, cekmece, haber} from './arayuz.js';
import {giris} from './parca.js';

const ALANLAR = [['name', 'Ad soyad', ''], ['blood', 'Kan grubu', 'ör. A Rh+'], ['allergies', 'Alerjiler', 'ör. Penisilin'], ['illnesses', 'Hastalıklar', 'ör. Tip 2 şeker, tansiyon'],
  ['note', 'Diğer bilgiler', 'ör. Kalp pili var'], ['contact', 'Aranacak kişi', 'ör. Kızım Ayşe'], ['phone', 'Telefonu', 'ör. 0532 000 00 00']];

export function acilKart() {
  const kart = B.durum.kart, simdi = Date.now();
  if (!ALANLAR.some(([ad]) => kart[ad])) return duzenle();
  const ilaclar = [...B.durum.ben.ilaclar.values()].filter(i => i.a.asNeeded || i.a.enabled && M.sonraki(i.a, simdi) !== null);
  const satir = (ad, deger) => deger && h('div.uye', h('div.muted.kucuk', ad), h('div', {style: 'font-size:1.125rem;white-space:pre-line;user-select:text'}, deger));
  const c = cekmece('Acil durum kartı', h('div.kart', ALANLAR.slice(0, 5).map(([ad, yazi]) => satir(yazi, kart[ad])),
    satir('Kullandığı ilaçlar', ilaclar.map(i => [i.a.label, M.dozMetni(i.a)].filter(Boolean).join(', ')).join('\n')),
    satir('Aranacak kişi', [kart.contact, kart.phone].filter(Boolean).join('\n'))),
  [dugme('Kapat', () => c.kapat()), dugme('Düzenle', () => { c.kapat(); duzenle(); }, {tur: 'ana'})]);
}

function duzenle() {
  const girisler = ALANLAR.map(([ad, , ipucu]) => giris({value: B.durum.kart[ad] || '', placeholder: ipucu, maxLength: 500}));
  let c;
  const kaydet = () => {
    B.kartYaz({...B.durum.kart, ...Object.fromEntries(ALANLAR.map(([ad], i) => [ad, girisler[i].value.trim()]))});
    haber('Acil durum kartı kaydedildi. Telefonunda da görünür.');
    c.kapat();
  };
  c = cekmece('Acil durum kartı', h('form', {onsubmit: e => { e.preventDefault(); kaydet(); }},
    h('p.muted.kucuk', 'Boş bıraktıkların kartta görünmez. Kullandığın ilaçlar listenden kendiliğinden eklenir. Yakınların bu kartı göremez.'),
    ALANLAR.map(([, yazi], i) => alan(yazi, girisler[i])), h('button', {type: 'submit', hidden: true})), [dugme('Vazgeç', () => c.kapat()), dugme('Kaydet', kaydet, {tur: 'ana'})]);
}
