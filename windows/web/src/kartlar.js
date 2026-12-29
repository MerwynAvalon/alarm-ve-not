// Bir ekrandaki kartların sırası: sürükleyerek değiştirilir, gizlenir, eklenir. Yalnız bu bilgisayarda geçerlidir.
import {kartDuzeni, kartKoy} from './model.js';
import {h, simge, dugme, sor, menu, haber} from './arayuz.js';
import {yenile} from './ayarlar.js';
import {bolumKapali} from './bolum.js';

let duzenlenen = null; // düzenlenen ekranın adı
let tutulan = null; // sürüklenen kartın kimliği
/** Bu düzenlemede gizlenenler, kapatılınca kaybolmasın diye yerlerinde soluk durur: kimlik → sıra. */
const soluk = new Map();

const anahtar = ekran => 'duzen.' + ekran;
const oku = ekran => {
  try { return JSON.parse(localStorage.getItem(anahtar(ekran))); } catch { return null; }
};
const yaz = (ekran, yeni) => {
  localStorage.setItem(anahtar(ekran), JSON.stringify(yeni));
  yenile();
};
/** Satırdaki kart sayısı. */
export const sutunSayisi = () => localStorage.getItem('duzen.sutun') === '2' ? 2 : 3;
export const sutunKoy = n => localStorage.setItem('duzen.sutun', n);

export const duzenBitir = () => {
  duzenlenen = null;
  soluk.clear();
};
export const duzenBasla = ekran => {
  duzenBitir();
  duzenlenen = ekran;
  yenile();
};
/** Düzenlenirken başlıkta duran düğme. */
export const bittiDugmesi = ekran => duzenlenen === ekran && dugme('Bitti', () => { duzenBitir(); yenile(); }, {tur: 'ana', ikon: 'check'});

/** @param liste [{id, ad, e, genis, ek, uyari}] varsayılan sırayla; e boşsa şu an gösterilecek bir şey yoktur, ek ancak istenince görünür */
export function kartlar(ekran, liste) {
  liste = liste.filter(k => !bolumKapali(k.id));
  const bul = new Map(liste.map(k => [k.id, k])), d = kartDuzeni(liste, oku(ekran)), stil = `--sutun:${sutunSayisi()}`;
  if (duzenlenen !== ekran) return h('div.kartlar', {style: stil}, d.sira.map(id => bul.get(id)).filter(k => k.e).map(k => h('div' + (k.genis ? '.genis' : ''), k.e)));
  const gorunen = [...d.sira];
  for (const [id, yer] of soluk) if (d.gizli.includes(id)) gorunen.splice(yer, 0, id);
  const eklenecek = d.gizli.filter(id => !gorunen.includes(id));
  const degis = id => {
    if (d.gizli.includes(id)) {
      yaz(ekran, kartKoy(d, id, gorunen.slice(0, gorunen.indexOf(id)).filter(x => d.sira.includes(x)).length));
      return;
    }
    soluk.set(id, gorunen.indexOf(id));
    yaz(ekran, kartKoy(d, id));
    if (bul.get(id).uyari) haber(bul.get(id).uyari);
  };
  return h('div', h('p.muted.kucuk', {style: 'margin-bottom:.75rem'}, 'Kartı tutup istediğin yere sürükle, gizlemek için işaretine tıkla. Düzen yalnızca bu bilgisayarda değişir.'),
    h('div.kartlar.duzenle', {style: stil}, gorunen.map(id => {
      const {ad, e, genis} = bul.get(id), acik = d.sira.includes(id);
      return h('div.tasinan' + (genis ? '.genis' : '') + (acik ? '' : '.gizlendi') + (id === tutulan ? '.tutuldu' : ''), {'data-kart': id, onpointerdown: t => acik && tut(t, ekran, liste, id)},
        h('div.satir', h('button.im' + (acik ? '.secili' : ''), {'aria-pressed': acik, title: acik ? 'Gizle' : 'Göster', 'aria-label': `${ad} kartı görünsün`, onclick: () => degis(id)}, acik && simge('check')),
          h('button.tutamac', {'aria-label': ad + ' kartını taşı (ok tuşları)', onkeydown: t => tusla(t, ekran, d, id)}, ad, h('span.esnek'), simge('kartlar'))),
        h('div', {inert: true}, e || h('p.muted.kucuk.kart', 'Şu an gösterilecek bir şey yok.')));
    }), eklenecek.length > 0 && h('button.artikart', {'aria-label': 'Kart ekle', title: 'Kart ekle', onclick: t => menu(t.currentTarget, eklenecek.map(id => [bul.get(id).ad, () => yaz(ekran, kartKoy(d, id, Infinity))]))}, simge('plus'))),
    h('div', {style: 'margin-top:.75rem'}, dugme('Varsayılan düzen', () => sor('Kartlar ilk düzenine dönsün mü?', 'Döndür', () => { localStorage.removeItem(anahtar(ekran)); soluk.clear(); yenile(); }), {tur: 'duz'})));
}

function tusla(t, ekran, d, id) {
  const i = d.sira.indexOf(id), yer = {ArrowUp: i - 1, ArrowLeft: i - 1, ArrowDown: i + 1, ArrowRight: i + 1}[t.key];
  if (yer === undefined || i < 0) return;
  t.preventDefault();
  if (yer < 0 || yer >= d.sira.length) return;
  soluk.clear();
  yaz(ekran, kartKoy(d, id, yer));
  setTimeout(() => document.querySelector(`[data-kart="${id}"] .tutamac`)?.focus()); // Çizim bitince.
}

/** Sürükleme sırasında ekran yeniden çizilebilir: öğeler her seferinde yeniden aranır, dinleyen belgedir. */
function tut(t, ekran, liste, id) {
  if (t.button !== 0 || t.target.closest('button.im')) return;
  const kaynak = t.currentTarget, y = kaynak.getBoundingClientRect(), dx = t.clientX - y.left, dy = t.clientY - y.top;
  let basladi = false, sonX = t.clientX, sonY = t.clientY, kare = 0;
  const yerlestir = () => {
    const obur = [...document.querySelectorAll('.duzenle > .tasinan')].filter(k => k.dataset.kart !== id);
    if (!obur.length) return;
    // Okuma sırasında imleçten önce gelen kartlar; kart ancak yarısı geçilince yer değiştirir, yoksa iki kart titrer.
    const once = obur.filter(k => {
      const r = k.getBoundingClientRect();
      if (sonY >= r.bottom) return true;
      return sonY > r.top && (k.classList.contains('genis') ? sonY > r.top + r.height / 2 : sonX > r.left + r.width / 2);
    }).length;
    const simdiki = kartDuzeni(liste, oku(ekran));
    if (simdiki.sira[once] !== id) yaz(ekran, kartKoy(simdiki, id, once));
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
      if (soluk.size) {
        soluk.clear();
        yenile();
      }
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
