// Alınma saatleri (TimingActivity.java): son 30 günün özeti ve her ilacın gün gün grafiği. Yalnız durumu anlatır.
import * as M from './model.js';
import * as T from './takip.js';
import {h, simge, cekmece} from './arayuz.js';
import {hap} from './parca.js';
import {yenile} from './ayarlar.js';
import {alinmaGrafik, isaret} from './grafik.js';

const sayi = (deger, ad) => h('div', h('b', deger), h('div.muted.kucuk', ad));

/** Üç sayı yan yana. @param ac tıklanınca ayrıntı açılacaksa iş */
export function ozetKarti(k, simdi, ac) {
  const t = T.alinma(k, simdi);
  if (!t.dozlar.length) return null;
  return h((ac ? 'button' : 'div') + '.kart.alinmaozeti', {'aria-label': `Son ${T.GUNLER} gün. ${t.satir || 'Alınma saatleri bilinmiyor'}`, onclick: ac},
    h('div.satir', h('span.kalin.esnek', `Son ${T.GUNLER} gün`), ac && simge('right')),
    h('div.uclu', sayi(t.yuzde < 0 ? '?' : '%' + t.yuzde, 'zamanında'), sayi(t.gecikme < 0 ? '?' : T.kisaSure(t.gecikme), 'ortalama gecikme'), t.kacan && sayi(t.kacan, 'en çok kaçan')));
}

let acik = '';
export function alinmaEkrani(k) {
  const yer = h('div.sutun', {style: 'gap:.75rem'});
  const ciz = () => {
    const simdi = Date.now(), ozet = ozetKarti(k, simdi);
    if (!ozet) return yer.replaceChildren(h('p.bos', `Son ${T.GUNLER} günde kayıtlı doz yok.`));
    const ilaclar = [...k.ilaclar.values()].sort((x, y) => x.a.label.localeCompare(y.a.label, 'tr')).map(i => ({i, t: T.alinma(k, simdi, i.key)})).filter(({t}) => t.dozlar.length);
    yer.replaceChildren(ozet, ...ilaclar.map(({i, t}) => ilacKarti(k, i, t, simdi)),
      h('p.muted.kucuk', `Vaktinden sonraki ${T.ZAMANINDA} dakika içinde alınan doz zamanında sayılır. Saat, Aldım'a bastığın andır; yanlışsa Takvim'de ya da Ana ekranda doza tıklayıp düzeltebilirsin.`));
  };
  const ilacKarti = (k, {key, a}, t, simdi) => {
    const on = acik === key;
    return h('div.kart', h('button.ilacust', {'aria-expanded': on, 'aria-label': `${a.label}, grafiği ${on ? 'kapat' : 'aç'}`, onclick: () => { acik = on ? '' : key; ciz(); }}, hap(k.uid, a, 3),
      h('span.esnek', h('span.kalin', a.label), h('span.muted.kucuk', [t.yuzde < 0 ? 'Alındı, saatleri bilinmiyor' : `%${t.yuzde} zamanında`, t.gecikme >= 0 && `ort. ${T.kisaSure(t.gecikme)}`, t.alinmadi > 0 && `${t.alinmadi} alınmadı`].filter(Boolean).join('  ·  '))),
      simge(on ? 'up' : 'down')),
    on && [alinmaGrafik(t, simdi), h('div.satir.sar.kucuk.muted.aciklama', isaret('alindi', 'Alındı'), t.alinmadi > 0 && isaret('alinmadi', 'Alınmadı'), t.belirsiz > 0 && isaret('belirsiz', 'Saati belirsiz'), isaret('vakit', 'İlacın vakti'))]);
  };
  ciz();
  const birak = yenile.ekle(ciz);
  cekmece('Alınma saatleri', yer, null, {kapanirken: birak});
}
