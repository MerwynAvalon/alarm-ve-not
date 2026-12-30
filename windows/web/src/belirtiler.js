// Belirti günlüğü: ne hissettin, ne zaman, ne kadar şiddetli.
import * as M from './model.js';
import * as B from './bulut.js';
import {bosSayfa} from './bahce/gorunum.js';
import {h, dugme, alan, secim, cekmece, haber} from './arayuz.js';
import {giris, saatGiris, gunGiris} from './parca.js';
import {yenile} from './ayarlar.js';
import {kisi} from './kisi.js';
import {icBaslik} from './baslik.js';

const ADIM = 60;
let kac = ADIM;
export const belirtiler = k => [...k.belirtiler.values()].sort((x, y) => y.o.at - x.o.at);

export function belirtiEkrani() {
  const simdi = Date.now(), k = kisi(), hepsi = belirtiler(k), gunler = new Map();
  for (const x of hepsi.slice(0, kac)) {
    const g = M.gunOf(x.o.at);
    gunler.set(g, [...(gunler.get(g) || []), x]);
  }
  return [icBaslik('tedavi', 'Belirtiler', dugme('Belirti yaz', () => belirtiDuzenle(k), {tur: 'ana', ikon: 'plus'})),
    h('div.govde', !k.hazir ? h('p.bos', 'Belirtiler geliyor…') : !hepsi.length ? bosSayfa('symptom', 'Henüz kayıt yok\nBir şey hissedince yaz, doktoruna tarihiyle gösterirsin.', 'Belirti yaz', () => belirtiDuzenle(k))
      : h('div.orta', [...gunler].map(([g, liste]) => [h('div.bolum', M.yazilanGun(g, simdi)), h('div.kart', liste.map(x => satir(k, x)))]),
        (hepsi.length > kac || !k.eski) && dugme('Daha eskiler', () => {
          kac += ADIM;
          if (hepsi.length <= kac) B.eskiGecmis(k).catch(() => haber('Eski kayıtlar indirilemedi. İnterneti kontrol et.'));
          yenile();
        }, {className: 'dugme genis'})))];
}

const satir = (k, x) => h('button.uye.olcum', {onclick: () => belirtiDuzenle(k, x)}, h('time.kalin', M.anSaati(x.o.at)), h('span.esnek', x.o.text), siddet(x.o));
/** Şiddet hem yazıyla hem dolu noktalarla belli olur. */
const siddet = o => h('span.kucuk.siddet', M.siddetAdi(o.level), h('span', {'aria-hidden': 'true'}, [1, 2, 3].map(n => h('i' + (n <= (o.level || 1) ? '.dolu' : '')))));

/** Geçmiş takviminde seçili günün belirtileri. */
export function gunBelirtileri(k, gun) {
  const liste = belirtiler(k).filter(x => M.gunOf(x.o.at) === gun).reverse();
  return liste.length > 0 && [h('div.bolum', 'Belirtiler'), h('div.kart', liste.map(x => h('div.doz', h('time', M.anSaati(x.o.at)), h('span.esnek', x.o.text), siddet(x.o))))];
}

export function belirtiDuzenle(k, x) {
  const eski = x?.o || {}, t = new Date(eski.at || Date.now());
  let gun = M.gunMetni(M.gununNo(t)), dk = t.getHours() * 60 + t.getMinutes(), level = eski.level || 1, c;
  const yazi = giris({value: eski.text || '', placeholder: 'ör. Baş dönmesi', maxLength: 200});
  const sik = x ? [] : M.sikBelirtiler([...k.belirtiler.values()].map(y => y.o), 6);
  const kaydet = () => {
    const text = yazi.value.trim(), an = M.anOf(M.gunNo(gun), dk);
    if (!text) return haber('Ne hissettiğini yaz.'), yazi.focus();
    const at = x && an === Math.floor(eski.at / M.DAKIKA) * M.DAKIKA ? eski.at : an;
    if (at > Date.now()) return haber('Bu saat henüz gelmedi.');
    B.belirtiYaz(k, x?.key || B.yeniKey(), {...eski, text, at, level});
    haber('Belirti kaydedildi.');
    c.kapat();
  };
  c = cekmece(x ? 'Belirtiyi düzenle' : 'Yeni belirti', h('form', {onsubmit: e => { e.preventDefault(); kaydet(); }}, alan('Ne hissettin?', yazi),
    sik.length > 0 && h('div.satir.sar', {style: 'margin-top:.5rem'}, sik.map(s => h('button.cip.kucuk', {onclick: () => { yazi.value = s; yazi.focus(); }}, s))),
    h('div.bolum', 'Ne kadar şiddetli?'), secim(M.SIDDET, level, v => { level = v; }, 'Ne kadar şiddetli'),
    h('div.satir', {style: 'gap:.75rem;margin-top:.75rem'}, h('div.esnek', alan('Gün', gunGiris(gun, v => { gun = v; }, {max: M.gunMetni(M.gununNo(Date.now()))}))), h('div.esnek', alan('Saat', saatGiris(dk, v => { dk = v; })))),
    x && dugme('Belirtiyi sil', () => { c.kapat(); B.belirtiSil(k, x.key); haber('Belirti silindi.', 'Geri al', () => B.belirtiYaz(k, x.key, x.o)); }, {tur: 'sil', style: 'margin-top:1rem'}),
    h('button', {type: 'submit', hidden: true})), [dugme('Vazgeç', () => c.kapat()), dugme('Kaydet', kaydet, {tur: 'ana'})]);
}
