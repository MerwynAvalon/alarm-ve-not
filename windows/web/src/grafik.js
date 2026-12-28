// Grafikler. Aynı bilgiler sayfadaki listede de vardır; grafiğin üstünde gezince değer yazıyla görünür.
import {h} from './arayuz.js';
import {sayi} from './model.js';

const EN = 640, BOY = 210;
const f1 = n => n.toFixed(1);
/** En çok dört aralığa bölen 1, 2, 5 × 10ⁿ adımı. */
function adimBul(fark) {
  const us = 10 ** Math.floor(Math.log10(fark / 4 || 1));
  return [1, 2, 5, 10].map(x => x * us).find(a => fark / a <= 4);
}

/** Fareyle gezilen grafiğin altındaki yazı. @param sec (0…EN yatay yer) → {x, yazi} */
function gezilir(svg, ipucu, sec) {
  const yazi = h('p.kucuk.muted', {style: 'min-height:1.25rem'}, ipucu);
  svg.addEventListener('pointermove', e => {
    const s = svg.getBoundingClientRect(), {x, metin} = sec((e.clientX - s.left) * EN / s.width);
    svg.querySelector('.imlec').setAttribute('d', `M${f1(x)},10V${BOY - 24}`);
    yazi.replaceChildren(...metin);
  });
  return h('div', svg, yazi);
}

/**
 * Zamana göre çizgi; hedef aralığı ve en düşükle en yüksek arası arkada gölgedir.
 * @param noktalar [{an, d: [her seri için değer], az, cok (seri başına, yoksa boş), disi: [], metin: [yazı ya da öğe]}] eskiden yeniye
 * @param adlar serilerin adı; tek seride ['']  @param hedefler seri başına [en az, en çok], girilmeyen 0
 */
export function cizgiGrafik({noktalar, adlar, hedefler = [], bas, son, basYazi, sonYazi, ad}) {
  const degerler = [...noktalar.flatMap(n => [...n.d, ...n.az || [], ...n.cok || []]), ...hedefler.flat().filter(v => v > 0)];
  const enAz = Math.min(...degerler), enCok = Math.max(...degerler), adim = adimBul(enCok - enAz || enCok || 1);
  const alt = Math.max(0, Math.floor(enAz / adim) * adim), ust = Math.max(Math.ceil(enCok / adim) * adim, alt + adim);
  const cok = adlar.length > 1, sol = 44, sag = EN - (cok ? 58 : 12), x = an => sol + (sag - sol) * (son > bas ? (an - bas) / (son - bas) : 0.5), y = v => BOY - 24 - (BOY - 34) * (v - alt) / (ust - alt);
  const cizgiler = [];
  for (let i = 0; alt + i * adim <= ust * 1.000001; i++) {
    const v = alt + i * adim;
    cizgiler.push(`<path class="izgaracizgi" d="M${sol},${f1(y(v))}H${sag}"/><text x="${sol - 6}" y="${f1(y(v) + 4)}" text-anchor="end">${adim < 0.01 ? String(+v.toFixed(4)).replace('.', ',') : sayi(v)}</text>`);
  }
  const ys = adlar.map((_, i) => y(noktalar.at(-1).d[i])); // Son noktalar yakınsa adları üst üste binmesin.
  if (cok && ys[1] - ys[0] < 15) ys[1] = ys[0] + 15;
  const svg = h('div.grafik', {role: 'img', 'aria-label': ad});
  svg.innerHTML = `<svg viewBox="0 0 ${EN} ${BOY}">${hedefler.map(([az, c], i) => az || c ? `<rect class="c${i} hedef" x="${sol}" width="${sag - sol}" y="${f1(y(c || ust))}" height="${f1(y(az || alt) - y(c || ust))}"/>` : '').join('')}${cizgiler.join('')}
    <text x="${sol}" y="${BOY - 5}">${basYazi}</text><text x="${sag}" y="${BOY - 5}" text-anchor="end">${sonYazi}</text><path class="imlec" d=""/>
    ${adlar.map((isim, i) => `<g class="c${i}">${noktalar[0].az ? `<path class="hedef" d="M${noktalar.map(n => `${f1(x(n.an))},${f1(y(n.cok[i]))}`).join('L')}L${noktalar.toReversed().map(n => `${f1(x(n.an))},${f1(y(n.az[i]))}`).join('L')}z"/>` : ''}<path class="cizgi" d="M${noktalar.map(n => `${f1(x(n.an))},${f1(y(n.d[i]))}`).join('L')}"/>${
      noktalar.map(n => noktalar.length > 45 && !n.disi?.[i] ? '' : `<circle${n.disi?.[i] ? ' class="disi"' : ''} cx="${f1(x(n.an))}" cy="${f1(y(n.d[i]))}" r="4.5"/>`).join('')}</g>${
      isim && `<text class="seriadi" x="${f1(x(noktalar.at(-1).an) + 10)}" y="${f1(ys[i] + 4)}">${isim}</text>`}`).join('')}</svg>`;
  return gezilir(svg, noktalar.length > 1 ? 'Değeri görmek için grafiğin üstünde gez.' : '', px => {
    const n = noktalar.reduce((en, z) => Math.abs(x(z.an) - px) < Math.abs(x(en.an) - px) ? z : en);
    return {x: x(n.an), metin: n.metin};
  });
}

/**
 * Gün, hafta ya da ay başına bir çubuk; ince çizgi en düşükle en yüksek arasıdır, kesik çizgi hedeftir.
 * @param bolmeler [{deger, az, cok, kac, alt (altına yazılan), metin: [yazı ya da öğe]}]  @param bicim sayının yazılışı
 */
export function cubukGrafik({bolmeler, hedef = 0, bicim, ad}) {
  const enCok = Math.max(hedef, 1, ...bolmeler.filter(b => b.kac).map(b => b.cok)), en = EN / bolmeler.length, kalin = Math.min(en * 0.7, 40), y = v => BOY - 24 - (BOY - 46) * v / enCok;
  const svg = h('div.grafik', {role: 'img', 'aria-label': ad});
  svg.innerHTML = `<svg viewBox="0 0 ${EN} ${BOY}"><path class="izgaracizgi" d="M0,${BOY - 24}H${EN}"/>${hedef ? `<path class="hedefcizgisi" d="M0,${f1(y(hedef))}H${EN}"/>` : ''}<path class="imlec" d=""/>${bolmeler.map((b, i) => {
    const m = en * (i + 0.5), ust = y(b.deger), r = Math.min(4, kalin / 2, BOY - 24 - ust);
    return (b.kac && b.deger > 0 ? `<path class="cubukdolu" d="M${f1(m - kalin / 2)},${BOY - 24}V${f1(ust + r)}q0,${-r} ${r},${-r}H${f1(m + kalin / 2 - r)}q${r},0 ${r},${r}V${BOY - 24}z"/>` : '')
      + (b.kac && b.cok > b.az ? `<path class="imlec" d="M${f1(m)},${f1(y(b.cok))}V${f1(y(b.az))}"/>` : '')
      + (b.kac && bolmeler.length <= 7 ? `<text class="seriadi" x="${f1(m)}" y="${f1(ust - 6)}" text-anchor="middle">${bicim(b.deger)}</text>` : '')
      + (b.alt ? `<text x="${f1(i ? i === bolmeler.length - 1 && bolmeler.length > 14 ? EN : m : bolmeler.length > 14 ? 0 : m)}" y="${BOY - 6}" text-anchor="${bolmeler.length <= 14 ? 'middle' : i ? 'end' : 'start'}">${b.alt}</text>` : '');
  }).join('')}</svg>`;
  return gezilir(svg, 'Değeri görmek için grafiğin üstünde gez.', px => {
    const i = Math.max(0, Math.min(bolmeler.length - 1, Math.floor(px / en)));
    return {x: en * (i + 0.5), metin: bolmeler[i].metin};
  });
}
