// Tahliller: kâğıttaki sayılar, grafikleri ve kâğıtların resimleri. Değer hakkında hiçbir yorum yapılmaz.
import * as M from './model.js';
import * as B from './bulut.js';
import {bosSayfa} from './bahce/gorunum.js';
import {h, simge, dugme, alan, cekmece, haber} from './arayuz.js';
import {giris, gunGiris} from './parca.js';
import {kisi} from './kisi.js';
import {icBaslik} from './baslik.js';
import {tahlilBelgeleri, tahlilBelgesiEkle} from './belgeler.js';
import {git} from './yol.js';
import {cizgiGrafik} from './grafik.js';

/** @param anahtar tek değerin sayfası; boşsa hepsi */
export function degerSayfasi(anahtar) {
  const simdi = Date.now(), k = kisi(), gruplar = M.tahlilGruplari(k.degerler.values()), tek = gruplar.get(anahtar), son = tek?.[0].o;
  if (tek) {
    return [icBaslik('tahliller', son.name, dugme('Değer ekle', () => degerEkle(k, son), {tur: 'ana', ikon: 'plus'})), h('div.govde', h('div.orta',
      h('section.kart', {'aria-label': 'Özet'}, h('div.muted.kucuk', 'Son sonuç, ' + M.gunAdi(M.gunNo(son.day), simdi)), h('div.buyuksayi', M.tahlilMetni(son)),
        tek.length > 1 ? grafik(tek.toReversed().map(x => x.o)) : h('p.muted.kucuk', {style: 'margin-top:.5rem'}, 'İkinci sonucu ekleyince grafiği çizilir.')),
      h('p.muted.kucuk', {style: 'margin-top:.5rem'}, 'Sonuçların ne anlama geldiğini doktorun söyler.'),
      h('h2.bolum', 'Bütün sonuçlar'), h('div.kart', tek.map(x => h('button.uye.olcum', {onclick: () => degerDuzenle(k, x)}, h('span.esnek', h('span', M.tarih(x.o.day)), x.o.note && h('span.muted.kucuk', x.o.note)), h('b', M.tahlilSayisi(x.o.value)))))))];
  }
  const belgeler = tahlilBelgeleri(k);
  return [icBaslik('tedavi', 'Tahliller', [dugme('Değer ekle', () => degerEkle(k), {tur: 'ana', ikon: 'plus'}), dugme('Belge ekle', () => tahlilBelgesiEkle(k), {ikon: 'image'})]),
    h('div.govde', h('div.orta', !k.hazir ? h('p.bos', 'Değerler geliyor…') : !gruplar.size && !belgeler ? bosSayfa('lab', 'Henüz tahlil yok\nKâğıttaki sayıları yaz ya da fotoğrafını ekle.', 'İlk değeri yaz', () => degerEkle(k))
      : [gruplar.size > 0 && [h('h2.bolum.ilk', 'Değerler'), h('div.kart', [...gruplar].map(([a, l]) => h('button.uye.olcum', {onclick: () => git('tahliller', a)}, simge('chart'), h('span.esnek', h('span.kalin', l[0].o.name),
        h('span.muted.kucuk', M.gunAdi(M.gunNo(l[0].o.day), simdi) + (l.length > 1 ? `  ·  ${l.length} sonuç` : ''))), h('b', M.tahlilMetni(l[0].o))))) ], h('h2.bolum' + (gruplar.size ? '' : '.ilk'), 'Kâğıtlar'), belgeler || h('p.muted.kucuk', 'Tahlil kâğıdının fotoğrafını da ekleyebilirsin.')]))];
}

function grafik(liste) {
  const an = o => M.anOf(M.gunNo(o.day), 720);
  return cizgiGrafik({ikon: 'chart', noktalar: liste.map(o => ({an: an(o), d: [o.value], metin: [h('b', M.tahlilMetni(o)), '  ' + M.tarih(o.day)]})), adlar: [''], bas: an(liste[0]), son: an(liste.at(-1)),
    basYazi: M.tarih(liste[0].day), sonYazi: M.tarih(liste.at(-1).day), ad: `${liste[0].name} grafiği, ${liste.length} sonuç, son ${M.tahlilMetni(liste.at(-1))}`});
}

const bugun = () => M.gunMetni(M.gununNo(Date.now()));
const sayiGirisi = (ad, deger = '') => giris({value: deger, inputMode: 'decimal', maxLength: 12, 'aria-label': ad, style: 'width:7rem;flex:none'});

/** Kâğıttaki sayıların hepsi tek ekranda yazılır, boş kalanlar kaydedilmez. @param benzer verilirse yalnız o türden yeni sonuç */
export function degerEkle(k, benzer) {
  let day = bugun(), c;
  const yer = h('div'), satirlar = [];
  const ekle = t => {
    const s = {...t, sayi: sayiGirisi(t.name), birim: giris({value: t.unit, maxLength: 20, placeholder: 'birim', 'aria-label': t.name + ' birimi', style: 'width:6rem;flex:none'})};
    satirlar.push(s);
    yer.append(h('div.satir', {style: 'margin-top:.5rem'}, h('span.esnek', t.name), s.sayi, s.birim));
    return s;
  };
  if (benzer) ekle(benzer);
  else {
    // Daha önce yazılanlar önce gelir, son kullanılan birimleriyle; sonra hazır türler.
    const bilinen = new Set();
    for (const [x] of M.tahlilGruplari(k.degerler.values()).values()) {
      if (x.o.test && bilinen.has(x.o.test)) continue;
      bilinen.add(x.o.test);
      ekle(x.o);
    }
    for (const [test, name, unit] of M.TAHLILLER) if (!bilinen.has(test)) ekle({test, name, unit});
  }
  const yeniAd = giris({placeholder: 'ör. Magnezyum', maxLength: 60, 'aria-label': 'Başka bir değerin adı', onkeydown: e => { if (e.key === 'Enter') { e.preventDefault(); baska(); } }});
  const baska = () => {
    const name = yeniAd.value.trim();
    if (!name) return yeniAd.focus();
    const hazir = M.TAHLILLER.find(([, n]) => M.kucuk(n) === M.kucuk(name));
    (hazir && satirlar.find(s => s.test === hazir[0]) || ekle({test: '', name, unit: ''})).sayi.focus();
    yeniAd.value = '';
  };
  const kaydet = () => {
    const dolu = satirlar.filter(s => s.sayi.value.trim());
    if (!dolu.length) return haber('En az bir değer yaz.');
    const yanlis = dolu.find(s => M.tahlilOku(s.sayi.value) < 0);
    if (yanlis) return haber(yanlis.name + ' için yalnızca sayı yaz, ör. 6,1.'), yanlis.sayi.focus();
    B.kayitlariYaz(k, 'degerler', dolu.map(s => [B.yeniKey(), {test: s.test || '', name: s.name, unit: s.birim.value.trim(), value: M.tahlilOku(s.sayi.value), day, note: ''}]));
    haber(dolu.length > 1 ? `${dolu.length} değer kaydedildi.` : 'Değer kaydedildi.');
    c.kapat();
  };
  c = cekmece(benzer ? benzer.name : 'Tahlil değerleri', h('form', {onsubmit: e => { e.preventDefault(); kaydet(); }}, alan('Tahlilin günü', gunGiris(day, v => { day = v; }, {max: day})),
    !benzer && h('p.muted.kucuk', {style: 'margin-top:.75rem'}, 'Kâğıttaki sayıları yaz, olmayanları boş bırak. Birim farklıysa değiştir.'), yer,
    !benzer && h('div.satir', {style: 'margin-top:.75rem;align-items:flex-end'}, h('div.esnek', alan('Başka bir değer', yeniAd)), dugme('Ekle', baska, {tur: 'cizgi'})),
    h('button', {type: 'submit', hidden: true})), [dugme('Vazgeç', () => c.kapat()), dugme('Kaydet', kaydet, {tur: 'ana'})]);
  satirlar[0].sayi.focus();
}

function degerDuzenle(k, x) {
  let day = x.o.day, c;
  const sayi = sayiGirisi(x.o.name, M.tahlilSayisi(x.o.value)), birim = giris({value: x.o.unit || '', maxLength: 20}), not = giris({value: x.o.note || '', maxLength: 500});
  const kaydet = () => {
    const value = M.tahlilOku(sayi.value);
    if (value < 0) return haber('Yalnızca sayı yaz, ör. 6,1.'), sayi.focus();
    B.kayitYaz(k, 'degerler', x.key, {...x.o, value, unit: birim.value.trim(), day, note: not.value.trim()});
    haber('Değer kaydedildi.');
    c.kapat();
  };
  c = cekmece(x.o.name, h('form', {onsubmit: e => { e.preventDefault(); kaydet(); }}, h('div.satir', {style: 'gap:.75rem;align-items:flex-end'}, alan('Değer', sayi), h('div.esnek', alan('Birim', birim))),
    alan('Tahlilin günü', gunGiris(day, v => { day = v; }, {max: bugun()})), alan('Not', not),
    dugme('Sonucu sil', () => { c.kapat(); B.kayitSil(k, 'degerler', x.key); haber('Sonuç silindi.', 'Geri al', () => B.kayitYaz(k, 'degerler', x.key, x.o)); }, {tur: 'sil', style: 'margin-top:1rem'}),
    h('button', {type: 'submit', hidden: true})), [dugme('Vazgeç', () => c.kapat()), dugme('Kaydet', kaydet, {tur: 'ana'})]);
}
