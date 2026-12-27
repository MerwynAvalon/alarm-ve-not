// Bir ekrandaki kartların sırası: sürükleyerek değiştirilir, gizlenir. Yalnız bu bilgisayarda geçerlidir.
import {kartSirasi, kartKoy} from './model.js';
import {h, simge, dugme, simgeDugme, sor} from './arayuz.js';
import {yenile} from './ayarlar.js';

let duzenlenen = null; // düzenlenen ekranın adı
let tutulan = null; // sürüklenen kartın kimliği

const oku = ekran => {
  try { return JSON.parse(localStorage.getItem('kartlar.' + ekran)); } catch { return null; }
};
export const duzenBitir = () => { duzenlenen = null; };

/** Ekran başlığındaki düğme. */
export const kartDugmesi = ekran => duzenlenen === ekran
  ? dugme('Bitti', () => { duzenBitir(); yenile(); }, {tur: 'ana', ikon: 'check'})
  : simgeDugme('kartlar', 'Kartları düzenle', () => { duzenlenen = ekran; yenile(); });

/** @param kartlar [{id, ad, sutun, e}] varsayılan sırayla; e boşsa kartta şu an gösterilecek bir şey yoktur */
export function kartlar(ekran, liste) {
  const bul = new Map(liste.map(k => [k.id, k])), sira = kartSirasi(liste, oku(ekran));
  if (duzenlenen !== ekran) return h('div.anaduzen', sira.sutunlar.map(s => h('div.sutun', s.map(id => bul.get(id).e))));
  const yaz = yeni => {
    localStorage.setItem('kartlar.' + ekran, JSON.stringify(yeni));
    yenile();
  };
  const duzen = h('div.anaduzen.duzenle', sira.sutunlar.map((s, i) => h('div.sutun', {'data-sutun': i}, s.map(id => {
    const {ad, e} = bul.get(id);
    return h('div.tasinan' + (id === tutulan ? '.tutuldu' : ''), {'data-kart': id, onpointerdown: t => tut(t, ekran, liste, id)},
      h('div.satir', h('button.tutamac', {'aria-label': ad + ' kartını taşı (ok tuşları)', onkeydown: t => tusla(t, sira, id, yaz)}, simge('kartlar'), ad),
        simgeDugme('close', ad + ' kartını gizle', () => yaz(kartKoy(sira, id)))),
      h('div', {inert: true}, e || h('p.muted.kucuk.kart', 'Şu an gösterilecek bir şey yok.')));
  }))));
  return h('div', h('p.muted.kucuk', {style: 'margin-bottom:.75rem'}, 'Kartı tutup istediğin yere sürükle. Sıra yalnızca bu bilgisayarda değişir.'), duzen,
    sira.gizli.length > 0 && h('section.kart', {style: 'margin-top:.75rem'}, h('h2.altbaslik', 'Gizlenen kartlar'), sira.gizli.map(id =>
      h('div.uye.satir', h('span.esnek', bul.get(id).ad), dugme('Geri getir', () => yaz(kartKoy(sira, id, bul.get(id).sutun, Infinity)), {tur: 'cizgi', 'aria-label': bul.get(id).ad + ' kartını geri getir'})))),
    h('div', {style: 'margin-top:.75rem'}, dugme('Varsayılan sıra', () => sor('Kartlar ilk sırasına dönsün mü? Gizlenenler de geri gelir.', 'Döndür', () => { localStorage.removeItem('kartlar.' + ekran); yenile(); }), {tur: 'duz'})));
}

function tusla(t, {sutunlar, gizli}, id, yaz) {
  const s = sutunlar.findIndex(x => x.includes(id)), i = sutunlar[s].indexOf(id);
  const yer = {ArrowUp: [s, i - 1], ArrowDown: [s, i + 1], ArrowLeft: [s - 1, i], ArrowRight: [s + 1, i]}[t.key];
  if (!yer) return;
  t.preventDefault();
  if (!sutunlar[yer[0]] || yer[1] < 0 || (yer[0] === s && yer[1] >= sutunlar[s].length)) return;
  yaz(kartKoy({sutunlar, gizli}, id, ...yer));
  setTimeout(() => document.querySelector(`[data-kart="${id}"] .tutamac`)?.focus()); // Çizim bitince.
}

/** Sürükleme sırasında ekran yeniden çizilebilir: öğeler her seferinde yeniden aranır, dinleyen belgedir. */
function tut(t, ekran, liste, id) {
  if (t.button !== 0 || t.target.closest('button.simge')) return;
  const kaynak = t.currentTarget, y = kaynak.getBoundingClientRect(), dx = t.clientX - y.left, dy = t.clientY - y.top;
  let basladi = false, sonX = t.clientX, sonY = t.clientY, kare = 0;
  const yerlestir = () => {
    const sutunlar = [...document.querySelectorAll('.duzenle > .sutun')];
    if (!sutunlar.length) return;
    // Dar pencerede sütunlar alt alta durur: önce yatayda, sonra düşeyde en yakını.
    const uzak = (a, b, v) => Math.max(a - v, 0, v - b);
    const hedef = sutunlar.map(s => ({s, r: s.getBoundingClientRect()})).sort((a, b) =>
      uzak(a.r.left, a.r.right, sonX) - uzak(b.r.left, b.r.right, sonX) || uzak(a.r.top, a.r.bottom, sonY) - uzak(b.r.top, b.r.bottom, sonY))[0].s;
    const obur = [...hedef.children].filter(k => k.dataset.kart !== id);
    // Uzun kart, imleç onun yarısını geçmeden yer değiştirmesin; yoksa iki kart titrer.
    const sira = obur.filter(k => { const r = k.getBoundingClientRect(); return sonY > r.top + r.height / 2; }).length;
    const simdiki = kartSirasi(liste, oku(ekran)), i = Number(hedef.dataset.sutun);
    if (simdiki.sutunlar[i][sira] === id) return;
    localStorage.setItem('kartlar.' + ekran, JSON.stringify(kartKoy(simdiki, id, i, sira)));
    yenile();
  };
  const kaydir = () => {
    const g = document.querySelector('.govde'), r = g?.getBoundingClientRect();
    if (r) {
      const hiz = sonY < r.top + 48 ? -12 : sonY > r.bottom - 48 ? 12 : 0, once = g.scrollTop;
      g.scrollTop += hiz;
      if (g.scrollTop !== once) yerlestir();
    }
    kare = requestAnimationFrame(kaydir);
  };
  const oynat = e => {
    sonX = e.clientX;
    sonY = e.clientY;
    if (!basladi) {
      if (Math.hypot(sonX - dx - y.left, sonY - dy - y.top) < 5) return; // Tıklama titremesi sürükleme sayılmaz.
      basladi = true;
      kaydir();
    }
    golge.style.translate = `${sonX - dx}px ${sonY - dy}px`;
    yerlestir();
  };
  const birak = () => {
    document.removeEventListener('pointermove', oynat);
    document.removeEventListener('pointerup', birak);
    document.removeEventListener('pointercancel', birak);
    cancelAnimationFrame(kare);
    golge.remove();
    tutulan = null;
    yenile();
  };
  // Basar basmaz kalkar ve şeffaflaşır: tutulduğu, daha oynamadan belli olsun.
  tutulan = id;
  const golge = kaynak.cloneNode(true);
  golge.classList.add('golge');
  golge.style.width = y.width + 'px';
  golge.style.translate = `${y.left}px ${y.top}px`;
  document.body.append(golge);
  kaynak.classList.add('tutuldu');
  document.addEventListener('pointermove', oynat);
  document.addEventListener('pointerup', birak);
  document.addEventListener('pointercancel', birak);
}
