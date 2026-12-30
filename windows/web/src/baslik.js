// Bütün ekranların ortak başlığı ve kutucuklar.
import {h, simge, simgeDugme, menu} from './arayuz.js';
import {git} from './yol.js';
import {kisiSecici} from './kisi.js';

const UST = {ana: 'Ana ekran', tedavi: 'Tedavi', saglik: 'Sağlık', ayarlar: 'Ayarlar'};

/** Her ekranda aynı sıra: geri, ad, kimin kayıtları; sağda işler ve Ara. @param geri sayfa adı ya da iş, yoksa boş  @param kisili yakına göre değişen ekran */
const baslik = (geri, ad, kisili, ek, ustu = geri) => h('header.baslik', geri && basDugmesi('back', 'Geri', () => typeof geri === 'string' ? git(geri) : geri()), h('div', UST[ustu] && h('button.ustbolum', {onclick: () => git(ustu)}, UST[ustu], simge('right')), h('h1', ad)), kisili && kisiSecici(),
  h('span.esnek'), ek, basDugmesi('search', 'Ara', () => git('ara'), 'Ara (Ctrl+F)'));
export const basDugmesi = (ikon, ad, is, ipucu = ad) => simgeDugme(ikon, ad, is, {className: 'simge kutulu', title: ipucu});

/** Yan menüden açılan, yakına göre değişen ekran. */
export const ustBaslik = (ad, ...ek) => baslik(null, ad, true, ek);
/** Başka bir ekranın içinden açılan sayfa. */
export const icBaslik = (geri, ad, ...ek) => baslik(geri, ad, true, ek);
/** Yalnız kendi kayıtlarımın olduğu ekran. */
export const benimBaslik = (geri, ad, ...ek) => baslik(geri, ad, false, ek);
/** Ayarlar'daki bir klasör. */
export const ayarBasligi = (geri, ad) => baslik(geri, ad, false, null, 'ayarlar');

/** ⋮ düğmesi; seçenekleri açılırken hesaplanır. */
export const digerleri = secenekler => basDugmesi('more', 'Diğer', e => menu(e.currentTarget, secenekler()));

/** Bölümün kendi renginde simgesi. */
export const bolumSimgesi = ikon => h('span.kutusimge', {style: `--b: var(--b-${ikon}, var(--accent-text))`}, simge(ikon));
/** Simge, ad ve son değer; tıklanınca kendi sayfası açılır. */
export const kutucuk = (ikon, ad, deger, onclick, uyari) => h('button.kutucuk', {onclick}, bolumSimgesi(ikon),
  h('span.esnek', h('span.kalin', ad), deger && h('span.kucuk' + (uyari ? '.uyarirengi' : '.muted'), deger)));
