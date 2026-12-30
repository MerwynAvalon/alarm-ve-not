// Bahçenin resmi (GardenView.java): manzara, açan çiçekler ve önde büyüyen bitki. Bahçe sayfasında rüzgârla sallanır, Ana ekranda durur.
import * as M from '../model.js';
import {h, simge, dugme} from '../arayuz.js';
import {karanlikMi} from '../tema.js';
import {Canvas, Paint, resimAc, tuvali, isikli, golgesi, renkten} from './tuval.js';
import {KINDS, HIGH, UNDER, bloom, growing, mix} from './cicek.js';
import * as S from './manzara.js';

/** Çiçeklerin yeri: soldan uzaklığı ve yakınlığı (0 arkada, 1 önde). Açan çiçeğin yeri değişmez; yerler dolunca en eskinin yerine yenisi açar. */
const YERLER = [[0.33, 0.80], [0.67, 0.82], [0.18, 0.92], [0.83, 0.94], [0.43, 0.48], [0.25, 0.55], [0.76, 0.58], [0.08, 0.62], [0.92, 0.64], [0.58, 0.46], [0.34, 0.22], [0.15, 0.30],
  [0.85, 0.32], [0.50, 0.18], [0.05, 0.98], [0.95, 1.00], [0.27, 1.00], [0.74, 0.99], [0.24, 0.06], [0.42, 0.04], [0.75, 0.24], [0.05, 0.26], [0.95, 0.28], [0.60, 0.12]];
const KARE = 40, ACILIS = 1600, KOK = 0.945;
const hareketsiz = matchMedia('(prefers-reduced-motion: reduce)');
const boya = new Paint();
const renk = (r, isik = null) => { boya.renk = r; boya.isik = isik; return boya; };

/** Son hazırlanan parçalar: ekran her değişiklikte yeniden kurulur, bahçe çoğu kez aynıdır. */
const hazirlar = new Map();
function hazirla(en, boy, an, b, uzun, canli) {
  const kimlik = [en, boy, an, b.cicek, b.oran.toFixed(3), b.bakimli, canli].join();
  const eski = hazirlar.get(kimlik);
  if (eski) return eski;
  const ust = Math.floor(boy / 5), isik = S.isik(an), gok = resimAc(en, boy * 0.6), yer = resimAc(en, boy - ust), on = resimAc(en, boy - Math.floor(boy * 4 / 5));
  S.gokyuzu(tuvali(gok), en, boy, an);
  const yt = tuvali(yer), ot = tuvali(on);
  yt.translate(0, -ust);
  S.yeryuzu(yt, en, boy, an, b.seviye);
  ot.translate(0, on.height - boy);
  S.onu(ot, en, boy, an, !b.bakimli);
  const p = {ust, gok, yer, on, kap: b.bakimli ? S.kap(boy, an) : null, fidan: isikli(growing(b.cicek, b.oran, uzun), isik),
    cicekler: Array.from({length: Math.min(KINDS, b.cicek)}, (_, i) => isikli(bloom(i, uzun), isik))};
  if (hazirlar.size > 2) hazirlar.delete(hazirlar.keys().next().value);
  hazirlar.set(kimlik, p);
  return p;
}

/**
 * @param b M.bahce sonucu ve bakimli  @param boyRem yüksekliği
 * @param canli Bahçe sayfası: sallanır, çiçeğe tıklanınca adı yazar  @param acilsin yeni açan çiçek açılarak gelsin
 */
export function bahceResmi(b, boyRem, {canli = false, acilsin = false} = {}) {
  const tuval = h('canvas', {style: `height:${boyRem}rem`}), kutu = h('div.bahcecizimi', {role: 'img', 'aria-label': b.cicek ? `Bahçe, ${b.cicek} çiçek açtı` : 'Bahçe, ilk çiçek büyüyor'}, tuval);
  const x2 = tuval.getContext('2d'), c = new Canvas(x2), an = S.vakit(karanlikMi(), new Date().getHours()), ilk = Math.max(0, b.cicek - YERLER.length), dogdu = performance.now();
  let en = 0, boy = 0, dokunulan = -1, dokunma = 0, sonKare = 0, bekle = 0;
  const uzunluk = () => Math.min(boy * (canli ? 0.35 : 0.5), en * 0.32);
  const yeri = i => YERLER[i % YERLER.length], X = i => yeri(i)[0] * en, Y = i => boy * (0.685 + 0.265 * yeri(i)[1]);
  const boyu = i => (0.56 + 0.44 * yeri(i)[1]) * (0.92 + 0.08 * (i * 37 % 10) / 10); // Hepsi aynı boyda durmasın.

  /** Rüzgâr soldan sağa geçer; tıklanan çiçek ayrıca sallanır. */
  const sallan = (i, t) => {
    if (!t) return 0;
    const gecen = (performance.now() - dokunma) / 1000;
    return Math.sin(t * 1.25 - yeri(i)[0] * 4) * 1.7 + Math.sin(t * 2.7 + i * 1.9) * 0.7 + (i === dokunulan && gecen < 1.6 ? Math.sin(gecen * 13) * 9 * Math.exp(-gecen * 2.4) : 0);
  };
  const dik = (resim, x, y, olcek, ters, aci) => {
    const u = uzunluk() / 100, k = u * olcek;
    c.drawOval(x - 17 * k, y - 2.6 * k, x + 21 * k, y + 3.4 * k, renk(0x2A00200C));
    c.save();
    c.translate(x, y);
    c.rotate(aci);
    c.scale(ters ? -olcek : olcek, olcek);
    x2.drawImage(resim, -resim.width / 2, -(HIGH - UNDER) * u);
    c.restore();
  };
  const parilti = (x, y, buyuk, t) => {
    for (let i = 0; i < 10; i++) {
      const a = Math.PI * 2 * i / 10 + 0.3, d = buyuk * (0.12 + 0.5 * t);
      c.drawCircle(x + Math.cos(a) * d, y + Math.sin(a) * d, buyuk * 0.03 * (1 - 0.5 * t), renk(Math.round(255 * (1 - t)) << 24 | (i % 2 ? 0xFFFFFF : 0xFFE27A)));
    }
  };

  function gok(p, t) {
    x2.drawImage(p.gok, 0, 0);
    boya.isik = null;
    for (const [bx, by, r, hiz] of [[0.12, 0.15, 0.050, 0.010], [0.52, 0.10, 0.036, 0.007], [0.93, 0.29, 0.040, 0.008]]) S.cloud(c, boya, ((bx + t * hiz + 0.2) % 1.4 - 0.2) * en, by * boy, r * boy * 1.25, an);
    if (b.seviye >= S.BALLOON) S.balloon(c, boya, en * 0.46 + Math.sin(t * 0.12) * en * 0.05, boy * 0.22 + Math.sin(t * 0.5) * boy * 0.012, boy * 0.05, an);
    x2.drawImage(p.yer, 0, p.ust);
  }
  function bitkiler(p, t) {
    const sira = Array.from({length: b.cicek - ilk}, (_, i) => ilk + i).sort((m, n) => yeri(m)[1] - yeri(n)[1] || m - n); // Arkadan öne
    for (const i of sira) {
      let acik = 1;
      if (acilsin && i === b.cicek - 1 && t > 0) {
        const o = Math.min(1, (t * 1000 - 400) / ACILIS);
        if (o <= 0) continue;
        acik = 1 + 2.2 * (o - 1) ** 3 + 1.2 * (o - 1) ** 2; // Biraz büyüyüp yerine oturur.
        if (o < 1) parilti(X(i), Y(i) - uzunluk() * boyu(i) * 0.8, uzunluk() * boyu(i), o);
      }
      dik(p.cicekler[i % KINDS], X(i), Y(i), boyu(i) * acik, i % 2 === 1, sallan(i, t));
    }
    const x = en * 0.5, y = boy * KOK, r = uzunluk() * 0.30, isik = S.isik(an); // Büyüyen bitki en önde, kendi toprağında.
    c.drawOval(x - r, y - r * 0.26, x + r, y + r * 0.34, renk(0xFF5E4230, isik));
    c.drawOval(x - r * 0.9, y - r * 0.32, x + r * 0.9, y + r * 0.2, renk(0xFF81593D, isik));
    for (let i = 0; i < 7; i++) c.drawCircle(x + r * (-0.66 + 0.22 * i), y + r * (i % 2 ? 0.04 : -0.1), r * 0.045, renk(0xFF6B4932, isik));
    dik(p.fidan, x, y, 1, false, sallan(b.cicek, t));
  }
  /** Bugünün bakımı yapıldıysa sulama kabı bitkinin üstüne eğilir; altı saniyenin yarısında su döker. */
  function sula(kap, t) {
    const s = boy * S.CAN, evre = t % 6 / 6;
    let kalk = t === 0 ? 1 : Math.max(0, Math.min(1, evre * 5, (0.75 - evre) * 5));
    kalk = kalk * kalk * (3 - 2 * kalk);
    const x = en * 0.5 + boy * (0.2 - 0.055 * kalk), y = boy * (KOK - 0.13 * kalk);
    if (kalk > 0.95) {
      const sol = x - s * 1.04, ust = y - s * 0.28;
      for (let i = 0; i < 9; i++) {
        const dus = (t * 1.6 + i / 9) % 1;
        c.drawCircle(sol - s * 0.12 * dus + s * 0.16 * (i % 3 - 1), ust + (boy * KOK - ust) * dus * (0.4 + 0.6 * dus), s * 0.065, renk(i % 3 ? 0xFF6BBDF0 : 0xFFBFE6FF));
      }
    }
    c.save();
    c.translate(x, y - s * 0.45);
    c.rotate(-34 * kalk);
    x2.drawImage(kap, -s * 1.3, -s);
    c.restore();
  }
  function kelebekler(t0) {
    const renkler = [0xFFFF9F45, 0xFF6FA8FF, 0xFFF58BC0];
    for (let i = 0; i < Math.min(3, 1 + Math.floor(b.seviye / 4)); i++) {
      const t = t0 * 0.35 + i * 2.3, s = boy * 0.026, kanat = t0 ? 0.35 + 0.65 * Math.abs(Math.sin(t0 * 7 + i)) : 0.8;
      c.save();
      c.translate(en * (0.5 + 0.36 * Math.sin(t * 0.8 + i)), boy * (0.50 + 0.07 * Math.sin(t * 2.1) + 0.045 * i));
      c.rotate(18 * Math.cos(t * 0.8 + i));
      for (const yan of [-1, 1]) {
        c.save();
        c.scale(yan * kanat, 1);
        c.drawOval(0, -s * 0.05, s * 0.8, s * 0.85, renk(mix(renkler[i], 0xFF3A1A40, 0.25)));
        c.drawOval(0, -s, s * 1.15, s * 0.2, renk(renkler[i]));
        c.drawCircle(s * 0.75, -s * 0.5, s * 0.15, renk(0xAAFFFFFF));
        c.restore();
      }
      c.drawRoundRect(-s * 0.09, -s * 0.7, s * 0.09, s * 0.6, s * 0.09, 0, renk(0xFF3A2A35));
      c.restore();
    }
  }
  function atesBocekleri(t) {
    for (let i = 0; i < 12; i++) {
      const x = en * ((i * 0.083 + 0.05 + 0.03 * Math.sin(t * 0.4 + i * 1.7)) % 1), y = boy * (0.52 + 0.32 * (i * 7 % 12) / 12 + 0.02 * Math.sin(t * 0.7 + i)), isik = Math.round(150 + 100 * Math.sin(t * 1.6 + i * 2.1));
      for (let k = 0; k < 3; k++) c.drawCircle(x, y, boy * (0.016 - 0.006 * k), renk((k === 2 ? isik : Math.floor(isik / 6)) << 24 | 0xFFF3A0));
    }
  }
  /** Tıklanan çiçeğin adı. */
  function adi() {
    const buyuyen = dokunulan === b.cicek, dp = devicePixelRatio || 1, yazi = M.CICEKLER[dokunulan % KINDS], tepe = 14 * dp;
    x2.font = `600 ${14 * dp}px 'Segoe UI', system-ui, sans-serif`;
    const yarim = x2.measureText(yazi).width / 2 + 10 * dp, x = Math.max(yarim + tepe / 2, Math.min(en - yarim - tepe / 2, buyuyen ? en * 0.5 : X(dokunulan)));
    const y = Math.max(tepe * 1.3, (buyuyen ? boy * KOK - uzunluk() * (0.3 + 0.65 * b.oran) : Y(dokunulan) - uzunluk() * boyu(dokunulan)) - tepe);
    c.drawRoundRect(x - yarim, y - tepe, x + yarim, y + tepe, tepe, 0, renk(0xF2FFFFFF));
    x2.fillStyle = '#33251C';
    x2.textAlign = 'center';
    x2.textBaseline = 'middle';
    x2.fillText(yazi, x, y);
  }

  function ciz() {
    if (!en || !boy) return;
    const t = canli && !hareketsiz.matches ? (performance.now() - dogdu) / 1000 : 0, p = hazirla(en, boy, an, b, uzunluk(), canli);
    gok(p, t);
    bitkiler(p, t);
    if (p.kap) sula(p.kap, t);
    x2.drawImage(p.on, 0, boy - p.on.height);
    if (an === S.NIGHT) atesBocekleri(t);
    else kelebekler(t);
    if (dokunulan >= 0 && performance.now() - dokunma < 2200) adi();
    else dokunulan = -1;
  }
  /** Pencere görünmüyorsa çizmez; sayfa kapanınca kendiliğinden biter. */
  function kare(simdi) {
    if (!tuval.isConnected) return;
    if (simdi - sonKare >= KARE - 4 && !document.documentElement.classList.contains('gizli')) {
      sonKare = simdi;
      ciz();
    }
    bekle = requestAnimationFrame(kare);
  }
  new ResizeObserver(([g]) => {
    const dp = devicePixelRatio || 1, w = Math.round(g.contentRect.width * dp), y = Math.round(g.contentRect.height * dp);
    if (!w || !y || w === en && y === boy) return;
    tuval.width = en = w;
    tuval.height = boy = y;
    ciz();
    cancelAnimationFrame(bekle);
    if (canli && !hareketsiz.matches) bekle = requestAnimationFrame(kare);
  }).observe(tuval);
  if (canli) tuval.addEventListener('click', e => {
    const s = tuval.getBoundingClientRect(), px = (e.clientX - s.left) * en / s.width, py = (e.clientY - s.top) * boy / s.height, u = uzunluk(), yakin = u * 0.24;
    let hedef = -1;
    if (Math.abs(px - en * 0.5) < yakin && py > boy * KOK - u * (0.3 + 0.6 * b.oran)) hedef = b.cicek;
    else for (let i = ilk; i < b.cicek; i++) if (Math.abs(px - X(i)) < yakin * boyu(i) && py < Y(i) && py > Y(i) - u * boyu(i) && (hedef < 0 || yeri(i)[1] > yeri(hedef)[1])) hedef = i;
    if (hedef < 0) return;
    [dokunulan, dokunma] = [hedef, performance.now()];
    if (hareketsiz.matches) {
      ciz();
      setTimeout(ciz, 2300);
    }
  });
  return kutu;
}

/**
 * Kaydı olmayan sayfa (Empty.java): bahçeden küçük bir manzara, tek cümle ve başlama düğmesi.
 * @param metin ilk satırı başlık, kalanı açıklama  @param yazi düğme yoksa boş
 */
export function bosSayfa(ikon, metin, yazi, is) {
  const tuval = h('canvas'), [baslik, ...kalan] = metin.split('\n');
  new ResizeObserver(([g]) => {
    const dp = devicePixelRatio || 1, en = Math.round(g.contentRect.width * dp), boy = Math.round(g.contentRect.height * dp);
    if (!en || !boy || en === tuval.width && boy === tuval.height) return;
    [tuval.width, tuval.height] = [en, boy];
    const x = tuval.getContext('2d'), an = S.vakit(karanlikMi(), new Date().getHours()), uzun = boy * 0.5;
    S.gokyuzu(tuvali(tuval), en, boy, an);
    S.yeryuzu(tuvali(tuval), en, boy, an, 1);
    for (const [tur, yer, alt] of [[0, 0.17, 0.94], [4, 0.83, 0.96]]) {
      const c = isikli(bloom(tur, uzun), S.isik(an));
      x.drawImage(c, en * yer - c.width / 2, boy * alt - c.height);
    }
  }).observe(tuval);
  return h('div.bossayfa', h('div.bosresim', {'aria-hidden': 'true'}, tuval, h('span', simge(ikon))), h('p.kalin.buyukce', baslik), kalan.length > 0 && h('p.muted', kalan.join(' ')), yazi && dugme(yazi, is, {tur: 'cizgi', ikon: 'plus'}));
}

const degisken = ad => renkten(getComputedStyle(document.documentElement).getPropertyValue(ad).trim().replace(/^#(.)(.)(.)$/, '#$1$1$2$2$3$3'));

/** Yuvarlak içinde çiçek (FlowerDisc.java): açan renkli, açmayan gölge. @param oran çevresindeki halkanın dolusu; halka yoksa -1 */
export function cicekYuvarlagi(tur, acik, oran, rem) {
  const dp = devicePixelRatio || 1, d = Math.round(rem * parseFloat(getComputedStyle(document.documentElement).fontSize) * dp), tuval = resimAc(d, d), x = tuval.getContext('2d'), c = new Canvas(x);
  const cizgi = degisken('--line'), zemin = degisken('--surface'), iyi = degisken('--good'), o = d / 2;
  let r = o;
  boya.isik = null;
  if (oran >= 0) {
    const kalin = r * 0.13;
    Object.assign(boya, {cizgi: true, uc: 'round', kalin});
    c.drawCircle(o, o, r - kalin / 2, renk(cizgi));
    if (oran > 0) c.drawArc(kalin / 2, kalin / 2, d - kalin / 2, d - kalin / 2, -90, 360 * oran, false, renk(iyi));
    boya.cizgi = false;
    r -= kalin * 1.6;
  }
  c.drawCircle(o, o, r, renk(acik || oran >= 0 ? mix(zemin, iyi, 0.20) : mix(zemin, cizgi, 0.55)));
  let resim = bloom(tur, r * 1.55);
  if (!acik) resim = golgesi(resim, oran >= 0 ? mix(zemin, iyi, 0.6) : mix(cizgi, degisken('--muted'), 0.3));
  x.drawImage(resim, o - resim.width / 2, o - resim.height * 0.5 - r * 0.02);
  tuval.style.cssText = `width:${rem}rem;height:${rem}rem`;
  tuval.setAttribute('aria-hidden', 'true');
  return tuval;
}
