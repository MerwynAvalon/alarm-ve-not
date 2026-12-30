// Grafikler. Aynı bilgiler sayfadaki listede de vardır; grafiğin üstünde gezince değer yazıyla görünür.
import {h} from './arayuz.js';
import * as M from './model.js';
import * as T from './takip.js';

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
 * @param ikon hangi bölümün renginde  @param adlar serilerin adı; tek seride ['']  @param hedefler seri başına [en az, en çok], girilmeyen 0
 */
export function cizgiGrafik({noktalar, adlar, hedefler = [], bas, son, basYazi, sonYazi, ad, ikon}) {
  const degerler = [...noktalar.flatMap(n => [...n.d, ...n.az || [], ...n.cok || []]), ...hedefler.flat().filter(v => v > 0)];
  const enAz = Math.min(...degerler), enCok = Math.max(...degerler), adim = adimBul(enCok - enAz || enCok || 1);
  const alt = Math.max(0, Math.floor(enAz / adim) * adim), ust = Math.max(Math.ceil(enCok / adim) * adim, alt + adim);
  const cok = adlar.length > 1, sol = 44, sag = EN - (cok ? 58 : 12), x = an => sol + (sag - sol) * (son > bas ? (an - bas) / (son - bas) : 0.5), y = v => BOY - 24 - (BOY - 34) * (v - alt) / (ust - alt);
  const cizgiler = [];
  for (let i = 0; alt + i * adim <= ust * 1.000001; i++) {
    const v = alt + i * adim;
    cizgiler.push(`<path class="izgaracizgi" d="M${sol},${f1(y(v))}H${sag}"/><text x="${sol - 6}" y="${f1(y(v) + 4)}" text-anchor="end">${adim < 0.01 ? String(+v.toFixed(4)).replace('.', ',') : M.sayi(v)}</text>`);
  }
  const ys = adlar.map((_, i) => y(noktalar.at(-1).d[i])); // Son noktalar yakınsa adları üst üste binmesin.
  if (cok && ys[1] - ys[0] < 15) ys[1] = ys[0] + 15;
  const svg = h('div.grafik', {role: 'img', 'aria-label': ad, style: `--c0: var(--b-${ikon})`});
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
export function cubukGrafik({bolmeler, hedef = 0, bicim, ad, ikon}) {
  const enCok = Math.max(hedef, 1, ...bolmeler.filter(b => b.kac).map(b => b.cok)), en = EN / bolmeler.length, kalin = Math.min(en * 0.7, 40), y = v => BOY - 24 - (BOY - 46) * v / enCok;
  const svg = h('div.grafik', {role: 'img', 'aria-label': ad, style: `--c0: var(--b-${ikon})`});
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

// Alınma saatleri (TimingChart.java): her doz, günün hangi saatinde alındığıyla bir nokta. Kısa çizgi ilacın vaktidir.

const ISARETLER = {alindi: r => `<circle class="alindi" r="${r}"/>`, belirsiz: r => `<circle class="belirsiz" r="${r - 1}"/>`, alinmadi: r => `<path class="alinmadi" d="M${-r},${-r}L${r},${r}M${-r},${r}L${r},${-r}"/>`,
  vakit: () => '<path class="vakit" d="M-6,0H6"/>'};
/** Açıklama satırındaki işaret ve adı. */
export function isaret(tur, ad) {
  const s = h('span.grafik', {'aria-hidden': 'true'});
  s.innerHTML = `<svg viewBox="-7 -7 14 14">${ISARETLER[tur](4.5)}</svg>`;
  return h('span.satir', {style: 'gap:.25rem'}, s, ad);
}

export function alinmaGrafik(t, simdi) {
  const ilk = M.gunOf(simdi) - T.GUNLER + 1, sol = 44, dilim = (EN - sol) / T.GUNLER, gunBasi = M.gunBasindan(ilk) - M.anOf(ilk, 0);
  const basDk = gunBasi / M.DAKIKA, vakit = d => T.gunDakikasi(M.gunOf(d.at), d.at), yerDk = d => d.status === M.ALINDI && d.takenAt ? T.gunDakikasi(M.gunOf(d.at), d.takenAt) : vakit(d);
  const dakikalar = t.dozlar.flatMap(d => [vakit(d), yerDk(d)]);
  // Çizgiler tam saatlere gelsin; aralık en az üç saat olsun.
  const ust = Math.floor((Math.min(...dakikalar) + basDk - 30) / 60) * 60 - basDk, alt = Math.max(Math.ceil((Math.max(...dakikalar) + basDk + 30) / 60) * 60 - basDk, ust + 180);
  const saat = (alt - ust) / 60, adim = (saat <= 6 ? 1 : saat <= 12 ? 2 : saat <= 18 ? 3 : 4) * 60, y = dk => 10 + (BOY - 38) * (dk - ust) / (alt - ust), x = d => sol + dilim * (M.gunOf(d.at) - ilk + 0.5);
  const cizgiler = [];
  for (let m = ust; m <= alt; m += adim) cizgiler.push(`<path class="izgaracizgi" d="M${sol},${f1(y(m))}H${EN}"/><text x="${sol - 6}" y="${f1(y(m) + 4)}" text-anchor="end">${M.saat(((m + basDk) % 1440 + 1440) % 1440)}</text>`);
  const svg = h('div.grafik', {role: 'img', 'aria-label': 'Alınma saatleri grafiği. ' + t.satir});
  svg.innerHTML = `<svg viewBox="0 0 ${EN} ${BOY}">${cizgiler.join('')}${t.dozlar.map(d => `<path class="vakit" d="M${f1(x(d) - dilim / 2)},${f1(y(vakit(d)))}h${f1(dilim)}"/>`).join('')}${
    t.dozlar.map(d => `<g transform="translate(${f1(x(d))},${f1(y(yerDk(d)))})">${ISARETLER[d.status !== M.ALINDI ? 'alinmadi' : d.takenAt ? 'alindi' : 'belirsiz'](5)}</g>`).join('')}<circle class="secilen" r="9" cx="-20"/>
    <text x="${sol}" y="${BOY - 5}">${M.yazilanGun(ilk, simdi)}</text><text x="${EN}" y="${BOY - 5}" text-anchor="end">Bugün</text></svg>`;
  const yazi = h('p.kucuk', {style: 'min-height:1.25rem'}, h('span.muted', 'Bir dozu görmek için grafiğin üstünde gez.')), halka = svg.querySelector('.secilen');
  svg.addEventListener('pointermove', e => {
    const s = svg.getBoundingClientRect(), px = (e.clientX - s.left) * EN / s.width, py = (e.clientY - s.top) * EN / s.width, uzak = d => (2 * (x(d) - px)) ** 2 + (y(yerDk(d)) - py) ** 2; // Önce gün tutsun.
    const d = t.dozlar.reduce((en, z) => uzak(z) < uzak(en) ? z : en);
    halka.setAttribute('cx', f1(x(d)));
    halka.setAttribute('cy', f1(y(yerDk(d))));
    yazi.textContent = T.dozAnlat(d, simdi);
  });
  return h('div', {style: 'margin-top:.75rem'}, svg, yazi);
}
