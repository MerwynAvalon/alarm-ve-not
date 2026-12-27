// Bahçe: ilaçlar alındıkça ve yürüdükçe büyür. Kart Ana ekranda, ayrıntısı çekmecede.
import * as M from './model.js';
import * as B from './bulut.js';
import {h, simge, simgeDugme, cekmece, pencere} from './arayuz.js';
import {yenile} from './ayarlar.js';
import {kisi, kisiAdi} from './kisi.js';

export const bahceAcik = () => localStorage.getItem('bahce') !== '0';
export const bahceAc = acik => localStorage.setItem('bahce', acik ? '1' : '0');
const gorulen = () => Number(localStorage.getItem('bahceSeviye')) || 1;

const bahcesi = (k, simdi) => M.bahce(k.bahce, k === B.durum.ben ? {ilaclar: [...k.ilaclar.values()], dozlar: k.dozlar, adimlar: k.adimlar} : null, simdi);
const siradaki = b => `Sıradaki çiçek: ${M.CICEKLER[b.cicek % M.CICEKLER.length]}, ${b.kalan} puan kaldı`;

export function bahceKarti(k, simdi) {
  if (!bahceAcik() || k !== B.durum.ben && !k.bahce) return null;
  const b = bahcesi(k, simdi);
  if (!b.puan && !k.ilaclar.size) return null; // Henüz bakılacak bir şey yok.
  const yeni = k === B.durum.ben && b.seviye > gorulen();
  return h('button.kart.bahcekarti', {'aria-label': 'Bahçeyi aç', onclick: () => bahceEkrani(k)}, cizim(b, 110),
    h('div.kalin', {style: 'margin-top:.625rem'}, yeni ? 'Yeni çiçek açtı: ' + M.CICEKLER[(b.cicek - 1) % M.CICEKLER.length] : 'Seviye ' + b.seviye), h('div.muted.kucuk', siradaki(b)));
}

function bahceEkrani(k) {
  const ben = k === B.durum.ben, yer = h('div.bahce');
  const ciz = () => {
    const simdi = Date.now(), b = bahcesi(k, simdi);
    if (ben) localStorage.setItem('bahceSeviye', b.seviye);
    yer.replaceChildren(h('div.kart', cizim(b, 200), h('div.satir', {style: 'margin-top:.75rem'}, h('b.altbaslik.esnek', 'Seviye ' + b.seviye), h('span.muted', M.binli(b.puan) + ' puan')),
      h('div.cubuk', h('i', {style: `width:${100 * b.oran}%`})), h('div.muted.kucuk', siradaki(b))),
    h('div', ben && hafta(simdi)), h('div.satir', h('div.bolum.esnek', 'Rozetler'), simgeDugme('info', 'Bahçe nasıl büyür?', anlat)),
    h('div.rozetler', M.ROZETLER.map(([id, ad]) => {
      const gun = b.rozetler[id];
      return h('div.kart' + (gun ? '.kazanildi' : ''), {'aria-label': `${ad}, ${gun ? 'kazanıldı' : 'henüz kazanılmadı'}`},
        h('span.rozet', simge(SIMGE[id.replace(/\d+/, '')])), h('div.kucuk', ad), gun && h('div.muted.kucuk', M.gunAdi(M.gunNo(gun), simdi)));
    })));
  };
  ciz();
  const birak = yenile.ekle(ciz);
  cekmece('Bahçe', yer, null, {kapanirken: () => { birak(); yenile(); }});
}
const SIMGE = {gun: 'check', seri: 'flame', adim: 'steps', cicek: 'flower'};

/** Kendisi ve ilaçlarını paylaşanlar tek hedefe birlikte sayılır. */
function hafta(simdi) {
  const kisiler = [B.durum.ben, ...B.durum.yakinlar].filter(k => k.hazir).map(k => ({k, ...M.bahceHaftasi([...k.ilaclar.values()], k.dozlar, simdi)})).filter(x => x.dozlu);
  if (!kisiler.length) return null;
  const tam = kisiler.reduce((n, x) => n + x.tam, 0), hedef = M.haftaHedefi(kisiler.reduce((n, x) => n + x.dozlu, 0)), ortak = kisiler.some(x => x.k !== B.durum.ben);
  return h('div.kart', {style: 'margin-top:.75rem'}, h('div.kalin', ortak ? 'Haftanın ortak hedefi' : 'Haftanın hedefi'), h('div.cubuk', h('i', {style: `width:${Math.min(100, 100 * tam / hedef)}%`})),
    h('div' + (tam >= hedef ? '.good' : ''), tam >= hedef ? `Hedef tamam! ${tam} günde bütün dozlar alındı.` : `${hedef} tam günden ${tam} tanesi oldu.`),
    ortak && h('div.muted.kucuk', kisiler.map(x => `${x.k === B.durum.ben ? 'Sen' : kisiAdi(x.k)} ${x.tam} gün`).join(', ')));
}

const anlat = () => pencere('Bahçe nasıl büyür?', h('div', {style: 'display:grid;gap:.75rem'}, h('p', 'Bütün ilaçların alındığı gün: 10 puan, üst üste günlerde 15 puana kadar.'), h('p', 'Adım hedefin: 5 puan.'),
  h('p', 'Fazladan alınan doz puan vermez. İlaçlarını yalnızca doktorunun söylediği kadar al.'), h('p', 'Kaçırılan doz hiçbir şeyi soldurmaz.')), [['Tamam', null, 'ana']]);

// Çizim (GardenView.java)

const SIRADA = 8, SIRALAR = 3;
/** Biçim, renk, yaprak sayısı, orta rengi; M.CICEKLER ile aynı sırada. */
const BICIMLER = [['papatya', '#FDFDF8', 11, '#F2B705'], ['lale', '#E5484D'], ['papatya', '#E03A2E', 5, '#2B2B2B'], ['basak', '#9B7BD8'], ['gul', '#D6336C'], ['papatya', '#F5B301', 15, '#6B4423'],
  ['papatya', '#7048C6', 5, '#F7D046'], ['lale', '#F7D9E8'], ['basak', '#4C7BE0'], ['gul', '#F0708F'], ['papatya', '#F26CA7', 6, '#F9E27D'], ['gul', '#F4A6C0']];

const koyu = (renk, k) => '#' + [1, 3, 5].map(i => Math.floor(parseInt(renk.slice(i, i + 2), 16) * k).toString(16).padStart(2, '0')).join('');
const n = x => Math.round(x * 100) / 100;
const elips = (x, y, rx, ry, renk, ek = '') => `<ellipse cx="${n(x)}" cy="${n(y)}" rx="${n(rx)}" ry="${n(ry)}" fill="${renk}"${ek}/>`;
const daire = (x, y, r, renk) => elips(x, y, r, r, renk);
const yaprak = (x, y, uzun, aci) => `<path transform="rotate(${aci} ${n(x)} ${n(y)})" fill="var(--yaprak)" d="M${n(x)},${n(y)}q${n(uzun / 2)},${n(-uzun * 0.38)} ${n(uzun)},0q${n(-uzun / 2)},${n(uzun * 0.38)} ${n(-uzun)},0z"/>`;
const sap = (x, yer, boy, b, yaprakli) => `<path d="M${n(x)},${n(yer)}v${n(-boy)}" stroke="var(--yaprak)" stroke-width="${n(Math.max(1, b * 0.045))}" stroke-linecap="round"/>`
  + (yaprakli ? yaprak(x, yer - boy * 0.3, b * 0.22, -35) + yaprak(x, yer - boy * 0.42, b * 0.2, 215) : '');

function acan(sira, x, yer, b) {
  const [bicim, renk, kac, orta] = BICIMLER[sira % BICIMLER.length], boy = b * 0.78, r = b * 0.2, y = yer - boy;
  let s = sap(x, yer, boy, b, true);
  if (bicim === 'papatya') {
    const en = kac <= 6 ? 0.62 : 0.3;
    for (let i = 0; i < kac; i++) s += elips(x, y - r * 0.65, r * en, r * 0.55, i % 2 ? koyu(renk, 0.94) : renk, ` transform="rotate(${n(360 * i / kac)} ${n(x)} ${n(y)})"`);
    return s + daire(x, y, r * (kac === 15 ? 0.55 : 0.36), orta);
  }
  if (bicim === 'lale') {
    s += elips(x, y - r * 0.375, r * 0.45, r * 0.875, koyu(renk, 0.85));
    for (const yan of [-1, 1]) {
      const p = (dx, dy) => `${n(x + yan * r * dx)},${n(y + r * dy)}`;
      s += `<path fill="${renk}" d="M${p(0, 0.6)}C${p(1.1, 0.5)} ${p(0.95, -0.5)} ${p(0.75, -1.2)}C${p(0.4, -0.7)} ${p(0, -0.4)} ${p(0, 0.6)}z"/>`;
    }
    return s;
  }
  if (bicim === 'basak') {
    for (let i = 0; i < 6; i++) {
      const ust = y + r * 1.3 - i * r * 0.55, d = r * (0.42 - 0.045 * i), c = i % 2 ? koyu(renk, 0.88) : renk;
      s += daire(x - d * 0.8, ust, d, c) + daire(x + d * 0.8, ust, d, c) + daire(x, ust - d * 0.6, d, c);
    }
    return s;
  }
  for (let i = 0; i < 6; i++) s += daire(x + Math.cos(Math.PI * i / 3) * r * 0.55, y + Math.sin(Math.PI * i / 3) * r * 0.55, r * 0.55, i % 2 ? renk : koyu(renk, 0.92));
  return s + daire(x, y, r * 0.55, koyu(renk, 0.84)) + daire(x + r * 0.08, y - r * 0.06, r * 0.36, renk) + daire(x, y, r * 0.16, koyu(renk, 0.78));
}

/** Tohum, filiz, tomurcuk. */
function buyuyen(sira, x, yer, b, oran) {
  const toprak = elips(x, yer, b * 0.24, b * 0.09, 'var(--toprak)');
  if (oran < 0.08) return toprak + elips(x, yer - b * 0.035, b * 0.05, b * 0.055, '#C9A26B');
  const boy = b * (0.2 + 0.62 * oran), s = toprak + sap(x, yer, boy, b, oran > 0.3), ust = yer - boy;
  if (oran < 0.55) return s + yaprak(x, ust, b * 0.16, -40) + yaprak(x, ust, b * 0.16, 220);
  const t = b * 0.07 * (0.6 + oran);
  return s + elips(x, ust - t * 0.9, t, t * 1.3, BICIMLER[sira % BICIMLER.length][1])
    + `<path fill="var(--yaprak)" d="M${n(x - t * 1.1)},${n(ust - t * 0.25)}a${n(t * 1.1)},${n(t * 0.95)} 0 0,0 ${n(t * 2.2)},0z"/>`;
}

/** En yeni çiçekler önde; sığmayan eskiler görünmez. */
function cizim(b, y) {
  const w = 400, hepsi = b.cicek + 1, gorunen = Math.min(hepsi, SIRADA * SIRALAR), ilk = hepsi - gorunen, siralar = Math.ceil(gorunen / SIRADA);
  let s = elips(w * 0.275, y * 1.05, w * 0.475, y * 0.55, 'var(--uzak)') + elips(w * 0.5, y * 1.26, w * 0.75, y * 0.64, 'var(--cimen)');
  for (let sira = 0; sira < siralar; sira++) {
    const bas = ilk + sira * SIRADA, kac = Math.min(SIRADA, hepsi - bas), tek = siralar === 1, oran = tek ? 1 : sira / (siralar - 1);
    const yer = y * (tek ? 0.88 : 0.74 + 0.2 * oran), boy = y * 0.6 * (tek ? 1 : 0.72 + 0.28 * oran);
    for (let i = 0; i < kac; i++) {
      const no = bas + i, x = w * (i + 0.5 + (sira % 2 ? 0.18 : 0)) / (tek ? kac : SIRADA), b1 = boy * (0.86 + 0.014 * (no * 37 % 10)); // Hepsi aynı boyda durmasın.
      s += no === hepsi - 1 ? buyuyen(no, x, yer, b1, b.oran) : acan(no, x, yer, b1);
    }
  }
  const e = h('div.bahcecizimi', {role: 'img', 'aria-label': b.cicek ? `Bahçe, ${b.cicek} çiçek açtı` : 'Bahçe, ilk çiçek büyüyor'});
  e.innerHTML = `<svg viewBox="0 0 ${w} ${y}" preserveAspectRatio="xMidYMax slice" style="height:${y / 16}rem">${s}</svg>`; // Yalnızca sayılardan ve sabit renklerden oluşur.
  return e;
}
