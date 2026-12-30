// Bahçedeki rozet (MedalView.java): kurdeleli madalya. Kazanılmayan soluk ve kurdelesizdir.
import {h} from '../arayuz.js';
import {SIMGELER} from '../simgeler.js';

const BRONZ = 0, GUMUS = 1, ALTIN = 2;
/** Rozet → değeri, üstünde yazan sayı, simgesi. */
const MADALYA = {gun1: [BRONZ, '', 'check'], seri7: [BRONZ, '7', 'flame'], seri30: [GUMUS, '30', 'flame'], seri100: [ALTIN, '100', 'flame'], seri365: [ALTIN, '365', 'star'], gun100: [ALTIN, '100', 'pill'],
  adim1: [BRONZ, '', 'steps'], adim10: [GUMUS, '10', 'steps'], adim10000: [ALTIN, '10B', 'steps'], cicek5: [GUMUS, '5', 'flower'], cicek15: [ALTIN, '15', 'flower']};
/** Açık, asıl ve koyu ton; kurdele ve arkada kalan ucu. */
const MADEN = [['#F6C9A0', '#D08A54', '#8A4F26', '#3F9A5A', '#347E4A'], ['#F7FAFD', '#B9C4D0', '#5E6C7C', '#4B7FD6', '#3E68AF'], ['#FFEFA6', '#F3B72E', '#8F5C05', '#E0503F', '#B84234']];
const DALGA = Array.from({length: 113}, (_, i) => { const a = Math.PI * 2 * i / 112, d = 95.5 + 4.5 * Math.cos(a * 14); return `${(Math.cos(a) * d).toFixed(1)},${(Math.sin(a) * d).toFixed(1)}`; }).join('L');

let sira = 0;
export function madalya(id, kazanildi) {
  const [deger, sayi, ikon] = MADALYA[id], [acik, asil, koyu, kurdele, arka] = MADEN[deger], no = 'md' + sira++, boy = sayi ? 50 : 95, y = sayi ? -33 : 0, renk = kazanildi ? koyu : 'var(--muted)';
  const gecis = (ad, u, a) => `<linearGradient id="${no + ad}" x1="0" x2="0" y1="0" y2="1"><stop stop-color="${u}"/><stop offset="1" stop-color="${a}"/></linearGradient>`;
  const uc = (yon, r) => `<path transform="rotate(${-yon * 20})" fill="${r}" d="M-30,0V142L0,120L30,142V0z"/>`;
  const e = h('span.madalya', {'aria-hidden': 'true'}); // Yalnız sabit yazı ve renklerden oluşur.
  e.innerHTML = `<svg viewBox="-100 -102 200 245">${kazanildi ? `<defs>${gecis('a', acik, asil)}${gecis('b', asil, acik)}</defs>${uc(-1, arka)}${uc(1, kurdele)}<path fill="url(#${no}a)" d="M${DALGA}z"/><circle r="80" fill="url(#${no}b)"/><circle r="72" fill="url(#${no}a)"/>`
    : `<path fill="var(--line)" d="M${DALGA}z"/><circle r="76" fill="color-mix(in srgb, var(--surface) 45%, var(--line))"/>`}
    <svg x="${-boy / 2}" y="${y - boy / 2}" width="${boy}" height="${boy}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="color:${renk}">${SIMGELER[ikon]}</svg>
    ${sayi && `<text y="45" text-anchor="middle" fill="${renk}" font-size="${sayi.length > 2 ? 52 : 66}" font-weight="800">${sayi}</text>`}</svg>`;
  return e;
}
