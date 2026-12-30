// Uyku: kalkılan güne bir kayıt düşer.
import * as M from './model.js';
import * as B from './bulut.js';
import {bosSayfa} from './bahce/gorunum.js';
import {h, simge, dugme, alan, cekmece, haber} from './arayuz.js';
import {saatGiris, gunGiris} from './parca.js';
import {yenile} from './ayarlar.js';
import {kisi} from './kisi.js';
import {icBaslik} from './baslik.js';
import {gunlukGrafik, sureSecimi} from './olcumler.js';

const ADIM = 14;
let kac = ADIM;
/** En yenisi önce. */
export const geceler = k => [...k.uykular.values()].sort((x, y) => y.key.localeCompare(x.key));

export function uykuSayfasi() {
  const simdi = Date.now(), k = kisi(), hepsi = geceler(k);
  return [icBaslik('saglik', 'Uyku', dugme('Uyku ekle', () => uykuDuzenle(k), {tur: 'ana', ikon: 'plus'})),
    h('div.govde', h('div.orta', !k.hazir ? h('p.bos', 'Kayıtlar geliyor…') : !hepsi.length ? bosSayfa('moon', 'Henüz kayıt yok\nYattığın ve kalktığın saati yazman yeter.', 'İlk geceyi yaz', () => uykuDuzenle(k)) : [
      sureSecimi(k),
      h('div.ikikart', [[7, 'Haftalık ortalama'], [30, 'Aylık ortalama']].map(([n, ad]) => {
        const o = M.uykuOrtalamasi(k.uykular, simdi, n);
        return h('div.kart', h('div.muted.kucuk', ad), h('div.buyuksayi', o.gece ? M.sureMetni(o.dakika) : 'Henüz yok'), o.gece > 0 && h('div.muted.kucuk', `${o.gece} gece, ${o.saatler}`));
      })),
      gunlukGrafik(hepsi.map(({key, o}) => [M.gunNo(key), M.uykuDakikasi(o)]), simdi, {bicim: v => M.sureMetni(Math.round(v)), ad: 'Uyku', ikon: 'moon'}),
      h('h2.bolum', 'Geceler'), h('div.kart', hepsi.slice(0, kac).map(x => h('button.uye.olcum', {onclick: () => uykuDuzenle(k, x)}, simge('moon'),
        h('span.esnek', h('span', M.gunAdi(M.gunNo(x.key), simdi)), h('span.muted.kucuk', M.uykuSaatleri(x.o))), h('b', M.sureMetni(M.uykuDakikasi(x.o)))))),
      hepsi.length > kac && dugme('Daha eskiler', () => { kac += 3 * ADIM; yenile(); }, {className: 'dugme genis'})]))];
}

export function uykuDuzenle(k, x) {
  const son = x || geceler(k)[0], dk = an => { const t = new Date(an); return t.getHours() * 60 + t.getMinutes(); }, bugun = M.gunMetni(M.gununNo(Date.now()));
  let gun = x?.key || bugun, yatis = son ? dk(son.o.bed) : 23 * 60, kalkis = son ? dk(son.o.wake) : 7 * 60, c;
  const ozet = h('p.muted', {style: 'margin-top:.75rem'}), ciz = () => ozet.replaceChildren('Uyku süresi: ', h('b', M.sureMetni(M.uykuDakikasi(M.uykuYap(gun, yatis, kalkis)))));
  ciz();
  const kaydet = () => {
    const o = M.uykuYap(gun, yatis, kalkis);
    if (o.wake > Date.now()) return haber('Kalkış saati henüz gelmedi.');
    // Güne bir kayıt düşer: günü değişen kaydın eskisi kalkar, o günde kayıt varsa yerine geçer.
    B.kayitYaz(k, 'uykular', gun, {...(x || k.uykular.get(gun))?.o, ...o});
    if (x && x.key !== gun) B.kayitSil(k, 'uykular', x.key);
    haber('Uyku kaydedildi.');
    c.kapat();
  };
  c = cekmece(x ? 'Uykuyu düzenle' : 'Uyku ekle', h('form', {onsubmit: e => { e.preventDefault(); kaydet(); }}, alan('Kalktığın gün', gunGiris(gun, v => { gun = v; ciz(); }, {max: bugun})),
    h('div.satir', {style: 'gap:.75rem'}, h('div.esnek', alan('Yatış', saatGiris(yatis, v => { yatis = v; ciz(); }, 'Yatış saati'))), h('div.esnek', alan('Kalkış', saatGiris(kalkis, v => { kalkis = v; ciz(); }, 'Kalkış saati')))), ozet,
    x && dugme('Kaydı sil', () => { c.kapat(); B.kayitSil(k, 'uykular', x.key); haber('Uyku kaydı silindi.', 'Geri al', () => B.kayitYaz(k, 'uykular', x.key, x.o)); }, {tur: 'sil', style: 'margin-top:1rem'}),
    h('button', {type: 'submit', hidden: true})), [dugme('Vazgeç', () => c.kapat()), dugme('Kaydet', kaydet, {tur: 'ana'})]);
}
