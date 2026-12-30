// Aşılar: yapılanlar ve beklenen sonraki dozlar.
import * as M from './model.js';
import * as B from './bulut.js';
import {bosSayfa} from './bahce/gorunum.js';
import {h, simge, dugme, alan, cekmece, haber} from './arayuz.js';
import {giris, gunGiris} from './parca.js';
import {kisi} from './kisi.js';
import {icBaslik} from './baslik.js';

const SIK = ['Grip', 'Tetanos', 'Zatürre', 'Zona', 'Hepatit B', 'COVID-19', 'HPV'];

export function asiSayfasi() {
  const simdi = Date.now(), k = kisi(), hepsi = [...k.asilar.values()].sort((x, y) => y.o.day.localeCompare(x.o.day)), bekleyen = M.bekleyenAsilar(hepsi);
  return [icBaslik('tedavi', 'Aşılar', dugme('Aşı ekle', () => asiDuzenle(k), {tur: 'ana', ikon: 'plus'})),
    h('div.govde', h('div.orta', !k.hazir ? h('p.bos', 'Aşılar geliyor…') : !hepsi.length ? bosSayfa('vaccine', 'Henüz aşı yok\nSonraki dozun gününü de yazarsan vakti gelince haber verilir.', 'İlk aşıyı yaz', () => asiDuzenle(k)) : [
      bekleyen.length > 0 && [h('h2.bolum', 'Sıradaki dozlar'), h('div.kart', bekleyen.map(x => h('div.uye.olcum', h('span.esnek', h('span.kalin', x.o.name), h('span.muted.kucuk', M.asiTarihi(x.o.next, simdi))),
        dugme('Yapıldı', () => asiDuzenle(k, null, x.o.name), {tur: 'cizgi', 'aria-label': x.o.name + ' yapıldı'}))))],
      h('h2.bolum', 'Yapılanlar'), h('div.kart', hepsi.map(x => h('button.uye.olcum', {onclick: () => asiDuzenle(k, x)}, simge('vaccine'),
        h('span.esnek', h('span.kalin', x.o.name), h('span.muted.kucuk', M.tarih(x.o.day)), x.o.note && h('span.kucuk', x.o.note)))))]))];
}

/** @param ad yeni kayıtta hazır gelen ad */
export function asiDuzenle(k, x, adi = '') {
  const bugun = M.gunMetni(M.gununNo(Date.now()));
  let day = x?.o.day || bugun, next = x?.o.next || '', c;
  const ad = giris({value: x?.o.name || adi, placeholder: 'ör. Grip', maxLength: 100}), not = giris({value: x?.o.note || '', placeholder: 'ör. Sol kol', maxLength: 500});
  const sonraki = giris({type: 'date', value: next, max: '2100-01-01', onchange: e => { next = e.target.value; }});
  const kaydet = () => {
    const name = ad.value.trim();
    if (!name) return haber('Aşının adını yaz.'), ad.focus();
    if (next && next <= day) return haber('Sonraki doz, aşının yapıldığı günden sonra olmalı.');
    B.kayitYaz(k, 'asilar', x?.key || B.yeniKey(), {...x?.o, name, day, next, note: not.value.trim()});
    haber('Aşı kaydedildi.');
    c.kapat();
  };
  c = cekmece(x ? 'Aşıyı düzenle' : 'Yeni aşı', h('form', {onsubmit: e => { e.preventDefault(); kaydet(); }}, alan('Aşının adı', ad),
    !x && !adi && h('div.satir.sar', {style: 'margin-top:.5rem'}, SIK.map(s => h('button.cip.kucuk', {onclick: () => { ad.value = s; }}, s))),
    alan('Yapıldığı gün', gunGiris(day, v => { day = v; }, {max: bugun})), alan('Sonraki dozun günü (varsa)', sonraki), alan('Not', not),
    x && dugme('Aşıyı sil', () => { c.kapat(); B.kayitSil(k, 'asilar', x.key); haber('Aşı silindi.', 'Geri al', () => B.kayitYaz(k, 'asilar', x.key, x.o)); }, {tur: 'sil', style: 'margin-top:1rem'}),
    h('button', {type: 'submit', hidden: true})), [dugme('Vazgeç', () => c.kapat()), dugme('Kaydet', kaydet, {tur: 'ana'})]);
}
