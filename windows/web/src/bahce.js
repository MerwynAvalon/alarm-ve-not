// Bahçe: ilaçlar alındıkça ve yürüdükçe büyür. Yan menüden açılır, kartı istenirse Ana ekrana eklenir.
import * as M from './model.js';
import * as B from './bulut.js';
import {h, simgeDugme, cekmece, pencere} from './arayuz.js';
import {yenile} from './ayarlar.js';
import {kisiAdi} from './kisi.js';
import {bahceResmi, cicekYuvarlagi} from './bahce/gorunum.js';
import {madalya} from './bahce/madalya.js';

const gorulen = () => Number(localStorage.getItem('bahceSeviye')) || 1;

function bahcesi(k, simdi) {
  const bakim = M.bakimGunleri(k);
  return {...M.bahce(k.bahce, k === B.durum.ben ? {ilaclar: [...k.ilaclar.values()], dozlar: k.dozlar, adimlar: k.adimlar, bakim} : null, simdi), bakimli: bakim.has(M.gunOf(simdi))};
}
const siradaki = b => `Sıradaki çiçek: ${M.CICEKLER[b.cicek % M.CICEKLER.length]}, ${b.kalan} puan kaldı`;

export function bahceKarti(k, simdi) {
  if (k !== B.durum.ben && !k.bahce) return null;
  const b = bahcesi(k, simdi);
  if (!b.puan && !k.ilaclar.size) return null; // Henüz bakılacak bir şey yok.
  const yeni = k === B.durum.ben && b.seviye > gorulen();
  return h('button.kart.bahcekarti', {'aria-label': 'Bahçeyi aç', onclick: () => bahceEkrani(k)}, bahceResmi(b, 9),
    h('div.kalin', {style: 'margin-top:.625rem'}, yeni ? 'Yeni çiçek açtı: ' + M.CICEKLER[(b.cicek - 1) % M.CICEKLER.length] : 'Seviye ' + b.seviye), h('div.muted.kucuk', siradaki(b)));
}

export function bahceEkrani(k) {
  const ben = k === B.durum.ben, yer = h('div.bahce');
  let cizilen = '';
  const ciz = () => {
    const simdi = Date.now(), b = bahcesi(k, simdi), ne = JSON.stringify([b, M.gunOf(simdi), new Date(simdi).getHours(), localStorage.getItem('tema'), ben && B.durum.yakinlar.map(y => y.dozlar.size)]);
    if (ne === cizilen) return; // Gelen her kayıtta sallanma baştan başlamasın.
    cizilen = ne;
    const yeni = ben && b.seviye > gorulen();
    if (ben) localStorage.setItem('bahceSeviye', b.seviye);
    yer.replaceChildren(h('div.kart.bahcesayfasi', bahceResmi(b, 20, {canli: true, acilsin: yeni}),
      h('div.satir', {style: 'gap:.875rem;padding:.75rem .5rem 0'}, cicekYuvarlagi(b.cicek % M.CICEKLER.length, false, b.oran, 4.25),
        h('div.esnek', h('b.altbaslik', 'Seviye ' + b.seviye), h('div.muted', siradaki(b))), h('span.muted.kucuk', M.binli(b.puan) + ' puan')),
      ben && h('p.kucuk' + (b.bakimli ? '.good' : '.muted'), {style: 'padding:.625rem .5rem .25rem'}, b.bakimli ? 'Bugünün bakımı tamam, bahçen sulandı.' : 'Bugün tansiyon, şeker, kilo, su, uyku ya da belirti yazarsan bahçen sulanır.')),
    h('div', ben && hafta(simdi)), h('div.bolum', 'Çiçekler'),
    h('div.kart.cicekler', M.CICEKLER.map((ad, i) => {
      const kac = Math.floor(b.cicek / M.CICEKLER.length) + (b.cicek % M.CICEKLER.length > i ? 1 : 0);
      return h('div' + (kac ? '' : '.muted'), {role: 'img', 'aria-label': `${ad}, ${kac ? kac + ' kez açtı' : 'henüz açmadı'}`}, cicekYuvarlagi(i, kac > 0, -1, 4), h('div.kucuk', ad + (kac > 1 ? ' ×' + kac : '')));
    })),
    h('div.satir', h('div.bolum.esnek', 'Rozetler'), simgeDugme('info', 'Bahçe nasıl büyür?', anlat)),
    h('div.kart.rozetler', M.ROZETLER.map(([id, ad]) => {
      const gun = b.rozetler[id];
      return h('div' + (gun ? '.kazanildi' : '.muted'), {role: 'img', 'aria-label': `${ad}, ${gun ? 'kazanıldı' : 'henüz kazanılmadı'}`}, madalya(id, !!gun), h('div.kucuk', ad), gun && h('div.muted.kucuk', M.yazilanGun(M.gunNo(gun), simdi)));
    })));
  };
  ciz();
  const birak = yenile.ekle(ciz);
  cekmece('Bahçe', yer, null, {kapanirken: () => { birak(); yenile(); }});
}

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
  h('p', 'Günlük bakım (o gün yazılan bir ölçüm, su, uyku ya da belirti): 2 puan. Değerin kaç olduğu fark etmez.'),
  h('p', 'Fazladan alınan doz puan vermez. İlaçlarını yalnızca doktorunun söylediği kadar al.'), h('p', 'Kaçırılan doz hiçbir şeyi soldurmaz.'), h('p', 'Seviye yükseldikçe bahçeye çit, ağaç, gölet ve ev gelir.')), [['Tamam', null, 'ana']]);
