// Ekran parçaları: öğe kurma, pencere, çekmece, menü, kısa haber.
import {SIMGELER} from './simgeler.js';

/** Öğe kurar: h('button.dugme', {onclick}, 'Yazı', altÖğe…) */
export function h(ad, ...cocuklar) {
  const [etiket, ...siniflar] = ad.split('.');
  const e = document.createElement(etiket);
  if (siniflar.length) e.className = siniflar.join(' ');
  if (etiket === 'button') e.type = 'button';
  const ilk = cocuklar[0];
  if (ilk && typeof ilk === 'object' && !(ilk instanceof Node) && !Array.isArray(ilk)) {
    cocuklar.shift();
    for (const [k, v] of Object.entries(ilk)) {
      if (v === undefined || v === null) continue;
      if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
      else if (k === 'style') e.style.cssText = v;
      else if (k in e && !k.startsWith('aria')) e[k] = v;
      else if (v !== false || k.startsWith('aria')) e.setAttribute(k, v);
    }
  }
  e.append(...cocuklar.flat(Infinity).filter(c => c !== null && c !== undefined && c !== false));
  return e;
}

export function simge(ad) {
  const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  s.setAttribute('viewBox', '0 0 24 24');
  s.setAttribute('class', 's');
  s.setAttribute('aria-hidden', 'true');
  s.innerHTML = SIMGELER[ad]; // Sabit dosyadan gelir, kayıtlardan değil.
  return s;
}

export function logo() {
  const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  s.setAttribute('viewBox', '0 0 145 145');
  s.setAttribute('class', 'logo');
  s.setAttribute('aria-hidden', 'true');
  s.innerHTML = '<rect width="145" height="145" rx="34" fill="var(--logo)"/><circle cx="66" cy="66" r="36" fill="#FFF"/><path d="M66 45v22l14 9" fill="none" stroke="var(--logo-cizgi)" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/><g transform="rotate(-40 100 102)"><rect x="70" y="87" width="60" height="30" rx="15" fill="#FFF" stroke="var(--logo-cizgi)" stroke-width="6"/><path d="M100 90h12a12 12 0 0 1 0 24h-12z" fill="var(--logo)"/></g>';
  return s;
}

export const dugme = (yazi, onclick, {tur = '', ikon, ...ek} = {}) =>
  h('button.dugme' + (tur ? '.' + tur : ''), {onclick, ...ek}, ikon && simge(ikon), yazi);
export const simgeDugme = (ikon, ad, onclick, ek) => h('button.simge', {onclick, title: ad, 'aria-label': ad, ...ek}, simge(ikon));
export const anahtar = (ad, acik, degis) =>
  h('input.anahtar', {type: 'checkbox', checked: acik, 'aria-label': ad, onclick: e => e.stopPropagation(), onchange: e => degis(e.target.checked)});
export const acKapa = (yazi, acik, degis, ad) => {
  const a = h('input.anahtar', {type: 'checkbox', checked: acik, 'aria-label': ad, onchange: e => degis(e.target.checked)});
  return h('label.ac', h('span', yazi), a);
};
export const alan = (ad, giris) => h('label.alan', ad && h('span', ad), giris);
/** Yan yana seçenekler; seçim değişince `degis(değer)`. */
export function secim(secenekler, deger, degis, ad) {
  const e = h('div.secim', {role: 'group', 'aria-label': ad});
  const ciz = () => e.replaceChildren(...secenekler.map(([v, yazi, etiket]) =>
    h('button', {'aria-pressed': v === deger, 'aria-label': etiket, title: etiket, onclick: () => { deger = v; ciz(); degis(v); }}, typeof yazi === 'function' ? yazi() : yazi)));
  ciz();
  return e;
}

const ust = () => document.getElementById('ust');
let acikMenu = null;

/** Ekranın üstüne katman koyar; Esc ve dışına tıklama kapatır. */
function perde(icerik, {kapanirken, sor} = {}) {
  const once = document.activeElement;
  const p = h('div.perde', icerik);
  const kapat = () => {
    if (!p.isConnected) return;
    p.remove();
    document.removeEventListener('keydown', tus, true);
    kapanirken?.();
    if (once?.isConnected) once.focus();
  };
  const iste = () => sor ? sor(kapat) : kapat();
  const tus = e => {
    if (ust().lastElementChild !== p) return;
    if (e.key === 'Escape') {
      e.stopPropagation();
      iste();
    } else if (e.key === 'Tab') {
      const odak = [...p.querySelectorAll('button, input, select, textarea')].filter(x => !x.disabled && x.offsetParent);
      const ilk = odak[0], son = odak.at(-1);
      if (e.shiftKey ? document.activeElement === ilk : document.activeElement === son) {
        e.preventDefault();
        (e.shiftKey ? son : ilk)?.focus();
      }
    }
  };
  // Yazı seçerken dışarıda bırakılan fare kapatmasın.
  p.addEventListener('pointerdown', e => { if (e.target === p) iste(); });
  document.addEventListener('keydown', tus, true);
  ust().append(p);
  (p.querySelector('[data-odak]') || p.querySelector('input, textarea') || p.querySelector('button'))?.focus();
  return {kapat, iste, p};
}

export function cekmece(baslik, icerik, alt, secenek) {
  let k;
  const e = h('div.cekmece', {role: 'dialog', 'aria-modal': 'true', 'aria-label': baslik},
    h('header', h('h2', baslik), simgeDugme('close', 'Kapat', () => k.iste())),
    h('div.icerik', icerik), alt && h('footer', alt));
  k = perde(e, secenek);
  return k;
}

export function pencere(baslik, icerik, dugmeler = [], {genis} = {}) {
  let k;
  const form = h('form.pencere' + (genis ? '.genis' : ''), {role: 'dialog', 'aria-modal': 'true', 'aria-label': baslik, onsubmit: e => e.preventDefault()},
    baslik && h('h2', baslik), icerik,
    h('div.alt', dugmeler.map(([yazi, is, tur]) => {
      const d = dugme(yazi, () => { if (is?.() !== false) k.kapat(); }, {tur});
      if (tur === 'ana') d.type = 'submit';
      return d;
    })));
  k = perde(form);
  return k;
}

export const sor = (soru, yazi, is, tur = 'ana') => pencere('', h('p', soru), [['Vazgeç'], [yazi, is, tur]]);

export function yaziSor(baslik, ipucu, deger, is, {tur = 'text', yazi = 'Tamam', aciklama, max = 100} = {}) {
  const g = h('input', {type: tur, placeholder: ipucu, value: deger, maxLength: max, 'aria-label': baslik});
  pencere(baslik, h('div', aciklama && h('p.muted.kucuk', {style: 'margin-bottom:.75rem'}, aciklama), g), [['Vazgeç'], [yazi, () => is(g.value.trim()), 'ana']]);
  g.select();
}

/** Türkçe klavyesi olmayan da yazabilsin: SIL ve sil de olur. */
export const silYazildi = s => s.trim().toLocaleUpperCase('tr').replace('İ', 'I') === 'SIL';

/** Geri alınması zor işler için: düğme ancak SİL yazılınca açılır. */
export function yazarakSor(baslik, icerik, yazi, is) {
  const g = h('input', {type: 'text', placeholder: 'SİL', maxLength: 10, autocomplete: 'off', spellcheck: false, 'aria-label': 'Onay kutusu',
    oninput: () => { onayla.disabled = !silYazildi(g.value); }});
  const k = pencere(baslik, h('div', {style: 'display:grid;gap:.75rem'}, icerik, h('p.kalin', 'Onaylamak için SİL yaz'), g),
    [['Vazgeç'], [yazi, () => silYazildi(g.value) && is(), 'kotu']]);
  const onayla = k.p.querySelector('.dugme.kotu');
  onayla.disabled = true;
}

/** @param baslik üstte duran bilgi; ilk satırı koyudur */
export function menu(yanina, secenekler, baslik) {
  acikMenu?.();
  const m = h('div.menu', {role: 'menu', 'aria-label': baslik}, baslik && h('div.menubasligi', baslik.split('\n').map((s, i) => h('div' + (i ? '.muted.kucuk' : '.kalin'), s))), secenekler.filter(Boolean).map(([yazi, is, kotu]) =>
    h('button' + (kotu ? '.bad' : ''), {role: 'menuitem', onclick: () => { kapat(); is(); }}, yazi)));
  const kapat = () => {
    m.remove();
    document.removeEventListener('pointerdown', disari, true);
    document.removeEventListener('keydown', tus, true);
    acikMenu = null;
  };
  const disari = e => { if (!m.contains(e.target)) kapat(); };
  const tus = e => {
    const d = [...m.querySelectorAll('button')], i = d.indexOf(document.activeElement);
    if (e.key === 'Escape') kapat(), yanina.isConnected && yanina.focus();
    else if (e.key === 'ArrowDown') d[(i + 1) % d.length].focus();
    else if (e.key === 'ArrowUp') d[(i - 1 + d.length) % d.length].focus();
    else return;
    e.preventDefault();
    e.stopPropagation();
  };
  document.body.append(m);
  const y = yanina.getBoundingClientRect();
  m.style.left = Math.max(8, Math.min(y.right - m.offsetWidth, innerWidth - m.offsetWidth - 8)) + 'px';
  m.style.top = (y.bottom + m.offsetHeight + 8 > innerHeight ? Math.max(8, y.top - m.offsetHeight - 4) : y.bottom + 4) + 'px';
  document.addEventListener('pointerdown', disari, true);
  document.addEventListener('keydown', tus, true);
  acikMenu = kapat;
  m.firstElementChild.focus();
}

let haberSaati;
/** Kısa haber; istenirse yanında bir düğme ("Geri al"). */
export function haber(metin, dugmeYazisi, is) {
  const e = document.getElementById('haber');
  const kapat = () => e.replaceChildren();
  e.replaceChildren(h('div', metin, dugmeYazisi && h('button', {onclick: () => { kapat(); is(); }}, dugmeYazisi)));
  clearTimeout(haberSaati);
  haberSaati = setTimeout(kapat, is ? 9000 : 4500);
}

export const haberiKapat = () => document.getElementById('haber').replaceChildren();
