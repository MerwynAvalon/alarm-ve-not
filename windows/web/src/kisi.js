// Kendi kayıtlarım ya da ilaçlarını bana açan bir yakınınki; seçim ekranlar arasında ortaktır.
import * as B from './bulut.js';
import {h, simgeDugme, yaziSor} from './arayuz.js';
import {yenile} from './ayarlar.js';

let kisiUid = '';
export const kisi = () => B.durum.yakinlar.find(y => y.uid === kisiUid) || B.durum.ben;
export const kisiAdi = k => k === B.durum.ben ? B.durum.adlar[''] || 'Benim' : B.durum.adlar[k.uid] || k.ad;

/** Yakın varsa kişi düğmeleri. */
export const kisiler = () => B.durum.yakinlar.length > 0 && h('div.kisiler', [B.durum.ben, ...B.durum.yakinlar].map(y => h('span.satir', {style: 'gap:0'},
  h('button.cip', {'aria-pressed': y === kisi(), onclick: () => { kisiUid = y === B.durum.ben ? '' : y.uid; yenile(); }}, kisiAdi(y)),
  y === kisi() && simgeDugme('edit', 'Adı değiştir', () => adDegistir(y)))));

function adDegistir(y) {
  const ben = y === B.durum.ben;
  yaziSor(ben ? 'Adın' : 'Adını değiştir', ben ? 'ör. Ahmet' : 'ör. Annem', ben ? B.durum.adlar[''] || '' : kisiAdi(y), ad => B.adKoy(ben ? '' : y.uid, ad),
    {aciklama: ben ? 'İlaçlarını paylaştığın kişiler de bu adı görür.' : 'Bu adı yalnızca sen görürsün. Boş bırakırsan kendi adı görünür.'});
}
