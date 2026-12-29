// Yakın takibi bildirimleri (Watch.java, Morning.java). Seçimler yalnız bu bilgisayarda geçerlidir.
import * as M from './model.js';
import * as T from './takip.js';
import * as B from './bulut.js';
import {h, acKapa, secim, alan} from './arayuz.js';
import {saatGiris} from './parca.js';
import {gonder} from './kabuk.js';
import {kisiAdi} from './kisi.js';

const SABAH = 9 * 60 + 30;
const oku = ad => { try { return JSON.parse(localStorage.getItem(ad)) || {}; } catch { return {}; } };
const ayar = uid => ({doz: true, bekle: 60, stok: true, olcum: true, sabah: true, ...oku('yakin.ayar.' + uid)});
const ayarKoy = (uid, degisen) => localStorage.setItem('yakin.ayar.' + uid, JSON.stringify({...ayar(uid), ...degisen}));
const sabahSaati = () => { const n = Number(localStorage.getItem('yakin.sabah') ?? SABAH); return n >= 0 && n < 1440 ? n : SABAH; };

let cevrimici = 0, sonBakis = 0;
/** Kayıtlar güncel sayılana kadar beklenir: bilgisayar uykudan yeni kalkmışsa eski kopyayla yanlış haber verilmesin. */
const BEKLE = 45_000;

/** Her birkaç saniyede bir çağrılır. */
export function yakinBak(simdi = Date.now()) {
  const d = B.durum, ara = simdi - sonBakis;
  sonBakis = simdi;
  if (d.oturum === 'yok' || d.oturum === 'silinecek') unut();
  if (d.oturum !== 'var' || !d.cevrimici) { cevrimici = 0; return; }
  if (!cevrimici || ara > 60_000) cevrimici = simdi;
  if (simdi - cevrimici < (globalThis.DOSELY_DENEME ? 0 : BEKLE)) return;
  for (const k of d.yakinlar) if (k.hazir) bak(k, simdi);
}

/** Çıkış yapılınca yakınların bildirimleri de kalkar. */
function unut() {
  for (const ad of Object.keys(localStorage).filter(x => x.startsWith('yakin.haber.'))) {
    for (const tur of ['doz', 'stok', 'olcum', 'hata', 'sabah']) gonder('bildirimSil', {id: `y_${tur}_${ad.slice(12)}`});
    localStorage.removeItem(ad);
  }
}

function bak(k, simdi) {
  const a = ayar(k.uid), ad = kisiAdi(k), anahtar = 'yakin.haber.' + k.uid, eski = localStorage.getItem(anahtar), kayit = oku(anahtar);
  const is = (tur, acik, f, ekran, yalnizYeni) => {
    const s = acik ? f() : {acik: []}, onceki = new Set(kayit[tur] || []), id = `y_${tur}_${k.uid}`;
    if (s.acik.length === onceki.size && s.acik.every(x => onceki.has(x))) return;
    kayit[tur] = s.acik;
    const yeni = s.acik.some(x => !onceki.has(x));
    if (!s.acik.length) gonder('bildirimSil', {id});
    // Yalnız biri düştüyse duran bildirim sessizce yenilenir.
    else if (yeni || !yalnizYeni) gonder('bildirim', {id, guncelle: !yeni, baslik: s.baslik, metin: s.satirlar.slice(0, 4).join('\n') + (s.satirlar.length > 4 ? `\nve ${s.satirlar.length - 4} tane daha` : ''), tikla: `ac/yakin.${k.uid}.${ekran}`, dugmeler: []});
  };
  is('doz', a.doz, () => T.kacanDozlar(k, ad, simdi, a.bekle), 'ana');
  is('stok', a.stok, () => T.bitenIlaclar(k, ad, simdi), 'tedavi');
  is('olcum', a.olcum, () => T.olcumUyarilari(k, ad, simdi), 'saglik', true);
  hatalar(k, ad, kayit);
  if (a.sabah) sabah(k, ad, kayit, simdi);
  const yeni = JSON.stringify(kayit);
  if (yeni !== eski) localStorage.setItem(anahtar, yeni);
}

/** Yeni bildirilen hata bir kez haber verilir; ilk açılışta eskiler söylenmez. */
function hatalar(k, ad, kayit) {
  const son = [...k.hatalar.values()].sort((x, y) => y.o.at - x.o.at)[0], bilinen = kayit.hata;
  kayit.hata = Math.max(bilinen || 0, son?.o.at || 0);
  if (son && bilinen !== undefined && son.o.at > bilinen) gonder('bildirim', {id: `y_hata_${k.uid}`, baslik: ad + ' bir hata bildirdi', metin: son.o.text.slice(0, 200), tikla: 'ac/hata', dugmeler: []});
}

/** Bilgisayar saatinde kapalıysa üç saat içinde yine gösterilir. */
function sabah(k, ad, kayit, simdi) {
  const gun = M.gununNo(simdi), an = M.anOf(gun, sabahSaati());
  if (kayit.sabah === gun || simdi < an || simdi > an + 3 * M.SAAT) return;
  kayit.sabah = gun;
  const r = T.sabahRaporu(k, ad, simdi);
  if (r) gonder('bildirim', {id: `y_sabah_${k.uid}`, baslik: r.baslik, metin: r.satirlar.join('\n'), tikla: `ac/yakin.${k.uid}.dun`, dugmeler: []});
}

/** Ayarlar > Bildirimler'de her yakın için hangi haberler gelsin. */
export function yakinAyarlari(yenile) {
  if (!B.durum.yakinlar.length) return null;
  return [h('h2.bolum', 'Yakınların için haber ver'), B.durum.yakinlar.map(k => {
    const a = ayar(k.uid), ac = (ad, tur, ipucu) => [acKapa(ad, a[tur], v => { ayarKoy(k.uid, {[tur]: v}); yenile(); }, `${kisiAdi(k)}: ${ad}`), ipucu && h('p.muted.kucuk', ipucu)];
    return h('div.kart.yakinayari', h('div.kalin', kisiAdi(k)), ac('İlacını almazsa', 'doz'),
      a.doz && h('div.kartsecim', h('p.muted.kucuk', {style: 'margin-bottom:.375rem'}, 'Dozun vakti ne kadar geçince?'), secim(T.BEKLEMELER.map(dk => [dk, T.kisaSure(dk)]), a.bekle, v => ayarKoy(k.uid, {bekle: v}), 'Dozun vakti ne kadar geçince')),
      ac('İlacı bitmek üzereyse', 'stok', 'Kutudaki adet girilmiş ilaçlarda çalışır.'), ac('Ölçümü hedefin dışındaysa ya da gelmediyse', 'olcum', 'Hedef ya da ölçüm hatırlatması girildiyse çalışır.'),
      ac('Her sabah dünkü ilaçları', 'sabah', 'Aldığı, almadığı ve kaydı gelmeyen dozları bildirir.'));
  }), alan('Sabah raporunun saati', saatGiris(sabahSaati(), v => localStorage.setItem('yakin.sabah', v), 'Sabah raporunun saati'))];
}
