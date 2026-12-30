// Tema: aydınlık ya da karanlık, üç ayrı renk ve arka plan resmi. Yalnız bu bilgisayarda durur.
import {desenCiz} from './desen.js';
import {gonder} from './kabuk.js';

export const RENKLER = ['Turuncu', 'Mavi', 'Yeşil', 'Turkuaz', 'Mor', 'Pembe', 'Gri', 'Narçiçeği'];
// Telefondakiyle aynı renkler (themes.xml): her yazı, arka plan ve düğme birleşimi en az 4,5:1 karşıtlıkla okunur.
const ACIK = {
  arka: ['FFF1E6 FFFFFF E8D6C8', 'EAF2FD FFFFFF CED9E8', 'EAF5EB FFFFFF CFDDD0', 'E3F4F2 FFFFFF C7DCDA', 'F3ECFB FFFFFF DBD1E7', 'FCEAF2 FFFFFF E7CED9', 'EEF1F3 FFFFFF D4D8DB', 'FDECE8 FFFFFF E8D0CB'],
  yazi: ['4F2200 765338', '12305C 445C7F', '173D1A 446246', '0B3F39 38625D', '3A1A63 674F87', '5C1034 824864', '263238 525C61', '5E1409 844B43'],
  dugme: ['FF6A00 2B1000 9E4200', '1F66C7 FFFFFF 1C5DB5', '2E7D32 FFFFFF 286C2B', '00796B FFFFFF 006A5E', '7A3FC4 FFFFFF 793EC2', 'C2296B FFFFFF AF2560', '546E7A FFFFFF 4B626D', 'D0341F FFFFFF B12C1A'],
};
const KOYU = {
  arka: ['1E1208 2E2116 46382C', '101B2B 1E293A 354050', '111F13 1F2E21 364538', '0D201E 1B2F2C 314643', '1C1428 2A2237 41394E', '26121B 352029 4C3740', '171C1F 252A2D 3B4144', '26130F 35211D 4D3733'],
  yazi: ['FFE6D0 B2A192', 'DCE9FB 9AA3B0', 'DDF0DE 9BA89B', 'D6F1ED 96A9A6', 'EBDFFA A59DB0', 'FBDDE9 B09BA3', 'E1E7EA 9EA2A4', 'FCDDD6 B19C97'],
  dugme: ['FF7A1A 2B1000 FF7A1A', '8DBBF7 0B2347 8DBBF7', '8FD094 0D2E10 8FD094', '74CFC2 062E29 74CFC2', 'C4A1F0 2C1050 C4A1F0', 'F39ABF 4A0A28 F39ABF', 'AFC0C8 1C272C AFC0C8', 'FF9A85 4A0F05 FF9A85'],
};
const DEGISKEN = {arka: ['--bg', '--surface', '--line'], yazi: ['--ink', '--muted'], dugme: ['--accent', '--on-accent', '--accent-text']};
export const DUZ = 0, DESENLI = 1, FOTOGRAF = 2;
/** Fotoğrafın üstüne sürülen arka plan renginin yüzdesi; en azında da yazı okunur. */
export const EN_AZ = 70, EN_COK = 95;

const koyuEkran = matchMedia('(prefers-color-scheme: dark)');
const sayi = (ad, varsayilan, az, cok) => {
  const n = Number(localStorage.getItem(ad) ?? varsayilan);
  return Number.isInteger(n) && n >= az && n <= cok ? n : varsayilan;
};
export const gorunum = () => ({arka: sayi('renk.arka', 0, 0, 7), yazi: sayi('renk.yazi', 0, 0, 7), dugme: sayi('renk.dugme', 0, 0, 7),
  resim: sayi('arkaplan', DUZ, DUZ, FOTOGRAF), soluk: sayi('arkaplan.soluk', 80, EN_AZ, EN_COK)});
export const karanlikMi = () => {
  const t = localStorage.getItem('tema') || '';
  return t ? t === 'karanlik' : koyuEkran.matches;
};
const renkler = (parca, n) => (karanlikMi() ? KOYU : ACIK)[parca][n].split(' ').map(r => '#' + r);
/** Seçicideki örnek renk. */
export const ornek = (parca, n) => renkler(parca, n)[0];

// Bölümlerin kendi renkleri (Sections.java): aynı bölüm kutusunda, ölçüm kartında ve grafiğinde aynı renktedir.
const BOLUM_RENGI = {heart: 'C62828', health: 'C62828', drop: 'B45309', vaccine: 'B45309', scale: '7B3FA0', list: '7B3FA0', glass: '1E6FBF', doc: '1E6FBF', steps: '2E7D32', chart: '2E7D32', moon: '3F51B5', calendar: '546E7A', lab: '00796B', pharmacy: '00796B', symptom: 'B83268'};
const uclu = r => [0, 2, 4].map(i => parseInt(r.slice(i, i + 2), 16));
const kar = (a, b, pay) => a.map((v, i) => Math.round(v + (b[i] - v) * pay));
const isik = r => r.reduce((t, v, i) => t + [0.2126, 0.7152, 0.0722][i] * (v / 255 <= 0.03928 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4), 0);
const karsitlik = (a, b) => (Math.max(isik(a), isik(b)) + 0.05) / (Math.min(isik(a), isik(b)) + 0.05);
const PAY = 0.14;
/** Temanın kartı üstünde seçilecek kadar açılır ya da koyulur. */
function bolumRengi(kendi, zemin) {
  const uc = isik(zemin) < 0.2 ? [255, 255, 255] : [0, 0, 0];
  let r = kendi;
  for (let i = 1; i <= 20 && karsitlik(r, kar(zemin, r, PAY)) < 4; i++) r = kar(kendi, uc, i / 20);
  return r;
}

const tuval = document.getElementById('desen');
let foto = null;

export function uygula() {
  const g = gorunum(), k = karanlikMi(), kok = document.documentElement;
  kok.classList.toggle('karanlik', k);
  kok.classList.toggle('buyuk', localStorage.getItem('buyuk') === '1');
  for (const [parca, adlar] of Object.entries(DEGISKEN)) {
    const r = renkler(parca, g[parca]);
    // Fotoğrafın her yerinde okunsun diye ikincil yazı da ana yazı renginde.
    if (parca === 'yazi' && g.resim === FOTOGRAF) r[1] = r[0];
    adlar.forEach((ad, i) => kok.style.setProperty(ad, r[i]));
  }
  const zemin = uclu(renkler('arka', g.arka)[1].slice(1));
  for (const [ikon, r] of Object.entries(BOLUM_RENGI)) kok.style.setProperty('--b-' + ikon, `rgb(${bolumRengi(uclu(r), zemin)})`);
  // Logo, telefondaki gibi düğme renginin açık temadaki hâlinde durur.
  kok.style.setProperty('--logo', '#' + ACIK.dugme[g.dugme].split(' ')[0]);
  kok.style.setProperty('--logo-cizgi', '#' + (g.dugme ? ACIK.yazi[g.dugme].split(' ')[0] : '2B1000'));
  ciz();
  gonder('tema', {koyu: k});
}

function ciz() {
  const g = gorunum(), w = innerWidth, y = innerHeight, oran = devicePixelRatio || 1;
  tuval.hidden = g.resim === DUZ || g.resim === FOTOGRAF && !foto;
  if (tuval.hidden || !w || !y) return;
  tuval.width = Math.round(w * oran);
  tuval.height = Math.round(y * oran);
  const c = tuval.getContext('2d'), arka = ornek('arka', g.arka);
  c.scale(oran, oran);
  if (g.resim === DESENLI) {
    desenCiz(c, w, y, g.arka, arka, ornek('dugme', g.arka));
    return;
  }
  const buyut = Math.max(w / foto.width, y / foto.height);
  c.drawImage(foto, (w - foto.width * buyut) / 2, (y - foto.height * buyut) / 2, foto.width * buyut, foto.height * buyut);
  c.globalAlpha = g.soluk / 100;
  c.fillStyle = arka;
  c.fillRect(0, 0, w, y);
}

// Fotoğraf bu bilgisayarda, tarayıcı deposunda durur; buluta gitmez.

const depo = (tur, is) => new Promise((oldu, olmadi) => {
  const ac = indexedDB.open('dosely-gorunum', 1);
  ac.onupgradeneeded = () => ac.result.createObjectStore('resim');
  ac.onerror = () => olmadi(ac.error);
  ac.onsuccess = () => {
    const t = ac.result.transaction('resim', tur), istek = is(t.objectStore('resim'));
    t.oncomplete = () => { ac.result.close(); oldu(istek.result); };
    t.onerror = t.onabort = () => { ac.result.close(); olmadi(t.error); };
  };
});
export const fotoVar = () => !!foto;
async function fotoAl(kaynak) {
  foto?.close();
  foto = kaynak ? await createImageBitmap(kaynak) : null;
}
/** Seçilen resmi küçültüp saklar. Resim açılamazsa hata verir. */
export async function fotoKoy(dosya) {
  const r = await createImageBitmap(dosya), oran = Math.min(1, 1920 / Math.max(r.width, r.height));
  const t = new OffscreenCanvas(Math.max(1, Math.round(r.width * oran)), Math.max(1, Math.round(r.height * oran))), c = t.getContext('2d');
  c.fillStyle = '#FFF';
  c.fillRect(0, 0, t.width, t.height);
  c.drawImage(r, 0, 0, t.width, t.height);
  r.close();
  const veri = await t.convertToBlob({type: 'image/jpeg', quality: 0.85});
  await depo('readwrite', d => d.put(veri, 'arka'));
  await fotoAl(veri);
}
export async function varsayilan() {
  for (const ad of ['renk.arka', 'renk.yazi', 'renk.dugme', 'arkaplan', 'arkaplan.soluk']) localStorage.removeItem(ad);
  uygula();
  await depo('readwrite', d => d.delete('arka'));
  await fotoAl(null);
}

export function basla(degisince) {
  koyuEkran.addEventListener('change', () => { uygula(); degisince(); });
  let bekle = 0;
  addEventListener('resize', () => { cancelAnimationFrame(bekle); bekle = requestAnimationFrame(ciz); });
  uygula();
  if (gorunum().resim === FOTOGRAF) depo('readonly', d => d.get('arka')).then(async v => { await fotoAl(v); ciz(); }).catch(e => console.warn(e));
}
