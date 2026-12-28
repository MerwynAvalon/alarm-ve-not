// Kendi kayıtlarım ya da ilaçlarını bana açan bir yakınınki; seçim ekranlar arasında ortaktır.
import * as B from './bulut.js';
import {h, simge, menu, yaziSor} from './arayuz.js';
import {yenile} from './ayarlar.js';

let kisiUid = '';
export const kisi = () => B.durum.yakinlar.find(y => y.uid === kisiUid) || B.durum.ben;
export const kisiAdi = k => k === B.durum.ben ? B.durum.adlar[''] || 'Benim' : B.durum.adlar[k.uid] || k.ad;

/** Kimin kayıtlarına bakıldığı; yakın yoksa görünmez. */
export const kisiSecici = () => B.durum.yakinlar.length > 0 && h('button.dugme.kisisec', {'aria-haspopup': 'menu', 'aria-label': 'Kişi: ' + kisiAdi(kisi()), onclick: e => menu(e.currentTarget, [
  ...[B.durum.ben, ...B.durum.yakinlar].map(y => [kisiAdi(y), () => kisiSec(y)]), ['Adı değiştir', () => adDegistir(kisi())]])}, simge('person'), kisiAdi(kisi()), simge('down'));
export function kisiSec(y) {
  kisiUid = y === B.durum.ben ? '' : y.uid;
  yenile();
}

function adDegistir(y) {
  const ben = y === B.durum.ben;
  yaziSor(ben ? 'Adın' : 'Adını değiştir', ben ? 'ör. Ahmet' : 'ör. Annem', ben ? B.durum.adlar[''] || '' : kisiAdi(y), ad => B.adKoy(ben ? '' : y.uid, ad),
    {aciklama: ben ? 'İlaçlarını paylaştığın kişiler de bu adı görür.' : 'Bu adı yalnızca sen görürsün. Boş bırakırsan kendi adı görünür.'});
}
