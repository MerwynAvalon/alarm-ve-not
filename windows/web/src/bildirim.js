// Windows bildirimleri: hangisi gösterilecek, hangisi başka cihazda cevaplandığı için kalkacak.
import * as M from './model.js';
import * as B from './bulut.js';
import {gonder, dinle} from './kabuk.js';
import {SIMGELER} from './simgeler.js';
import {SEKILLER, RENKLER} from './parca.js';
import {gorunum, ornek} from './tema.js';

/** Gösterilmiş bildirimler: id → an. Uygulama yeniden açılınca aynı bildirim bir daha çıkmasın. */
let gosterilen = new Map(JSON.parse(localStorage.getItem('gosterilen') || '[]'));
/** Ekranda ya da bildirim merkezinde duranlar. */
const duran = new Set(JSON.parse(localStorage.getItem('duran') || '[]'));
/** Geç kalmış çalma: bilgisayar uykudan yeni kalkmış olabilir, önce telefondan cevap gelmiş mi diye beklenir. */
const gecIlk = new Map();
/** Duran ilaç bildirimlerinde yazan dozlar: id → dozlar. */
const icindekiler = new Map();
const dozlari = b => b.ilaclar.map(i => M.dozId(i.key, i.at)).sort().join();
const GEC_BEKLE = 30_000;
/** Notların bilinen hatırlatma anları. Telefon vakti gelince kaydı sıfırlar; bizde yine çıkmalı. */
const notAnlari = new Map();
const kaydet = () => {
  localStorage.setItem('gosterilen', JSON.stringify([...gosterilen]));
  localStorage.setItem('duran', JSON.stringify([...duran]));
};

export function bildirimBak(simdi = Date.now()) {
  const d = B.durum;
  if ((d.oturum === 'yok' || d.oturum === 'silinecek') && duran.size) {
    for (const id of duran) gonder('bildirimSil', {id});
    duran.clear();
    kaydet();
  }
  if (d.oturum !== 'var' || !d.alarmHazir || !d.ben.hazir) return;
  const liste = M.bildirimler({alarmlar: [...d.alarmlar.values()], cevaplar: d.cevaplar,
    ilaclar: [...d.ben.ilaclar.values()], dozlar: d.ben.dozlar}, simdi);
  const gecerli = new Set(liste.map(b => b.id));
  let degisti = false;
  for (const id of [...duran]) {
    if (gecerli.has(id) || !/^[am]_/.test(id)) continue;
    gonder('bildirimSil', {id});
    duran.delete(id);
    icindekiler.delete(id);
    degisti = true;
  }
  for (const b of liste) {
    const ilac = b.tur === 'ilac', anahtar = b.id + '@' + b.an;
    // Gruptan biri cevaplanınca kalanlar yeniden haber verilmez; yeni katılan olursa verilir.
    const anahtarlar = ilac ? b.ilaclar.map(i => M.dozId(i.key, i.at) + '@' + i.an) : [anahtar], bilinen = anahtarlar.every(x => gosterilen.has(x));
    if (ilac && bilinen && duran.has(b.id) && icindekiler.has(b.id) && icindekiler.get(b.id) !== dozlari(b)) ilacGoster(b, true); // Yalnız kalanlar yazsın.
    if (bilinen || !b.yeni) continue;
    if (simdi - b.an > 60_000 || !d.cevrimici) {
      if (!gecIlk.has(anahtar)) gecIlk.set(anahtar, simdi);
      if (simdi - gecIlk.get(anahtar) < GEC_BEKLE) continue;
    }
    for (const x of anahtarlar) gosterilen.set(x, b.an);
    duran.add(b.id);
    degisti = true;
    ilac ? ilacGoster(b) : alarmGoster(b);
  }
  degisti = notlar(d, simdi) | randevular(d, simdi) | degisti;
  tarihler(d, simdi);
  if (degisti) {
    for (const [id, an] of gosterilen) if (simdi - an > 3 * M.GUN) gosterilen.delete(id);
    kaydet();
  }
}

/** Süre seçimi, "Aldım" ya da "Kapat" ve "Ertele". @param kendi alarmın kendi erteleme süresi */
const dugmeler = (yazi, is, ne, kendi) => ({sureler: M.ertelemeSureleri(kendi).map(dk => ({dk: String(dk), yazi: M.ertelemeAdi(dk)})), sure: String(kendi),
  dugmeler: [{yazi, is: `${is}/${ne}`}, {yazi: 'Ertele', is: `ertele/${ne}`}]});
const kendiSuresi = a => a.snoozeMinutes >= 1 && a.snoozeMinutes <= M.EN_UZUN_ERTELEME ? Math.round(a.snoozeMinutes) : 10;

async function alarmGoster({id, key, at, a}) {
  const resim = await bildirimResmi(id, [{klasor: 'notePhotos', foto: a.photo, simge: 'alarm', renk: '#FF6A00'}]);
  if (!duran.has(id)) return; // Resim gelene kadar başka cihazda kapatılmış.
  gonder('bildirim', {id, baslik: a.label || 'Alarm', metin: M.anSaati(at), kalici: true, tikla: 'ac/alarmlar', resim, ...dugmeler('Kapat', 'kapat', `${key}.${at}`, kendiSuresi(a))});
}

/** @param guncelle duran bildirimin yazısı sessizce değişir; kullanıcı kapattıysa yeniden çıkmaz */
async function ilacGoster(b, guncelle = false) {
  const {id, an, ilaclar} = b, dozlar = dozlari(b);
  icindekiler.set(id, dozlar);
  const tek = ilaclar.length === 1, mod = (n, m) => ((n % m) + m) % m;
  const resim = await bildirimResmi(id, ilaclar.map(({a}) => ({klasor: 'medicinePhotos', foto: a.photo, simge: SEKILLER[mod(a.shape, SEKILLER.length)][0], renk: RENKLER[mod(a.tint, 8)][0]})));
  if (!duran.has(id) || icindekiler.get(id) !== dozlar) return; // Resim gelene kadar cevaplanmış.
  gonder('bildirim', {id, guncelle, baslik: M.baslik(ilaclar.map(i => i.a)),
    metin: [...ilaclar.map(i => [!tek && i.a.label, M.dozMetni(i.a, i.at)].filter(Boolean).join(': ')).filter(Boolean), M.anSaati(an)].join(tek ? '  ·  ' : '\n'),
    kalici: true, tikla: 'ac/ana', resim, ...dugmeler(tek ? 'Aldım' : 'Hepsini aldım', 'aldim', ilaclar.map(i => `${i.key}.${i.at}`).join('_'), kendiSuresi(ilaclar[0].a))});
}

// Bildirimin üstündeki büyük resim. Windows kenarları kırptığı için resim tam bu oranda, ilaç kesilmeden çizilir.

const EN = 728, BOY = 360, EN_COK_RESIM = 4;
async function bildirimResmi(id, ilaclar) {
  try {
    const t = new OffscreenCanvas(EN, BOY), c = t.getContext('2d'), n = Math.min(ilaclar.length, EN_COK_RESIM), bosluk = 24;
    const kenar = Math.min(BOY - 2 * bosluk, (EN - bosluk * (n + 1)) / n);
    c.fillStyle = ornek('arka', gorunum().arka);
    c.fillRect(0, 0, EN, BOY);
    const resimler = await Promise.all(ilaclar.slice(0, n).map(async i => await fotoAl(i.klasor, i.foto) || {simge: await simgeAl(i.simge), renk: i.renk}));
    resimler.forEach((r, i) => {
      // Tek fotoğraf bütün genişliği kullanır.
      const en = n === 1 && !r.simge ? EN - 2 * bosluk : kenar, x = (EN - n * en - (n - 1) * bosluk) / 2 + i * (en + bosluk), y = (BOY - kenar) / 2;
      const kaynak = r.simge || r, oran = r.simge ? kenar * 0.62 / kaynak.width : Math.min(en / kaynak.width, kenar / kaynak.height);
      const w = kaynak.width * oran, h = kaynak.height * oran;
      c.save();
      c.beginPath();
      if (r.simge) c.roundRect(x, y, en, kenar, kenar * 0.2);
      else c.roundRect(x + (en - w) / 2, y + (kenar - h) / 2, w, h, 20);
      c.clip();
      c.fillStyle = r.simge ? r.renk : '#FFF';
      c.fillRect(x, y, en, kenar);
      c.drawImage(kaynak, x + (en - w) / 2, y + (kenar - h) / 2, w, h);
      c.restore();
    });
    const b = new Uint8Array(await (await t.convertToBlob({type: 'image/jpeg', quality: 0.9})).arrayBuffer());
    let s = '';
    for (let i = 0; i < b.length; i += 8192) s += String.fromCharCode(...b.subarray(i, i + 8192));
    return {ad: `b_${id}.jpg`, veri: btoa(s)};
  } catch (e) {
    console.warn(e); // Resim çizilemese de hatırlatma çıksın.
    return null;
  }
}

/** Hızlı gelmeyen fotoğrafın yerine ilacın şekli çizilir. */
async function fotoAl(klasor, ad) {
  if (!ad) return null;
  try {
    const adres = await Promise.race([B.dosya(B.durum.ben.uid, klasor, ad), new Promise(r => setTimeout(r, 3000))]);
    return adres && await createImageBitmap(await (await fetch(adres)).blob());
  } catch (e) {
    console.warn(e);
    return null;
  }
}

async function simgeAl(ad) {
  const r = new Image(240, 240);
  r.src = 'data:image/svg+xml,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="240" height="240" viewBox="0 0 24 24" fill="none" stroke="#FFF" color="#FFF" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${SIMGELER[ad]}</svg>`);
  await r.decode();
  return r;
}

function notlar(d, simdi) {
  let degisti = false;
  const goster = (key, an, n) => {
    const id = `n_${key}`;
    notAnlari.delete(key);
    if (gosterilen.has(id + '@' + an) || simdi - an > 12 * M.SAAT) return;
    gosterilen.set(id + '@' + an, an);
    const b = M.notBasligi(n), m = n.body.trim();
    gonder('bildirim', {id, baslik: b, metin: m === b ? '' : m.slice(0, 200), tikla: 'ac/not.' + key, dugmeler: []});
    degisti = true;
  };
  for (const {key, n} of d.notlar.values()) {
    const eski = notAnlari.get(key), an = n.remindAt || 0;
    if (an && an <= simdi) goster(key, an, n);
    else if (!an && eski && eski <= simdi + 60_000) goster(key, eski, n);
    else if (an) notAnlari.set(key, an);
    else notAnlari.delete(key);
  }
  return degisti;
}

function randevular(d, simdi) {
  let degisti = false;
  for (const {key, u, r} of d.ben.randevular.values()) {
    // Telefondaki gibi: bir gün önceden; randevu daha geç eklendiyse iki saat önceden.
    const id = `v_${key}`, an = r.at - M.GUN > u ? r.at - M.GUN : r.at - 2 * M.SAAT;
    if (!(an <= simdi && simdi < r.at) || gosterilen.has(id + '@' + an)) continue;
    gosterilen.set(id + '@' + an, an);
    gonder('bildirim', {id, baslik: 'Randevu: ' + r.title, metin: [M.gunSaat(r.at, simdi), r.place].filter(Boolean).join('\n'),
      tikla: 'ac/ana', dugmeler: []});
    degisti = true;
  }
  return degisti;
}

/** Son kullanma, belge bitişi ve aşı günleri: her eşik (örneğin bir ay ve bir hafta kala) saat 10'dan sonra bir kez haber verilir. */
function tarihler(d, simdi) {
  if (new Date(simdi).getHours() < 10) return;
  const liste = M.yaklasanTarihler({ilaclar: [...d.ben.ilaclar.values()], belgeler: [...d.ben.belgeler.values()], asilar: [...d.ben.asilar.values()]}, simdi);
  const im = t => [t.key, t.gun, t.esik].join('|'), simdikiler = JSON.stringify(liste.map(im)), kayit = localStorage.getItem('tarihler') || '[]';
  if (simdikiler === kayit) return;
  const denen = new Set(JSON.parse(kayit)), yeni = liste.filter(t => !denen.has(im(t)));
  localStorage.setItem('tarihler', simdikiler);
  if (!yeni.length) return;
  const tek = yeni.length === 1;
  gonder('bildirim', {id: 'tarih', baslik: tek ? yeni[0].ad : `${yeni.length} tarih yaklaşıyor`, metin: yeni.slice(0, 3).map(t => tek ? t.metin : `${t.ad}: ${t.metin}`).join('\n'),
    tikla: 'ac/ana', dugmeler: []});
}

// Bildirimdeki düğmeler. Uygulama kapalıyken basıldıysa kayıtlar inene kadar bekler.

const bekleyen = [];
dinle('dugme', ({deger}) => {
  bekleyen.push(deger);
  dugmeleriIsle();
});

let ekranAc = () => {};
export const ekranAcici = f => { ekranAc = f; };

export function dugmeleriIsle() {
  const d = B.durum;
  if (d.oturum === 'bekle' || (d.oturum === 'var' && !(d.alarmHazir && d.ben.hazir))) return;
  for (const deger of bekleyen.splice(0)) {
    const [is, ne = '', sure = ''] = deger.split('/');
    if (is === 'ac') {
      gonder('one');
      ekranAc(ne);
      continue;
    }
    if (d.oturum !== 'var') continue;
    // Adres dışarıdan da çağrılabilir: yalnızca bilinen kayıtlar değişir.
    const parcalar = ne.split('_').map(p => p.split('.')).map(([key, at]) => ({key, at: Number(at)})).filter(p => Number.isSafeInteger(p.at));
    const cevapsiz = () => parcalar.filter(p => d.ben.ilaclar.has(p.key) && ![M.ALINDI, M.ALINMADI].includes(d.ben.dozlar.get(M.dozId(p.key, p.at))?.status));
    if (is === 'ertele') {
      ertele(parcalar.filter(p => d.alarmlar.has(p.key)), cevapsiz(), Number(sure));
    } else if (is === 'kapat') {
      for (const p of parcalar) if (d.alarmlar.has(p.key)) B.alarmKapat(p.key, p.at);
    } else if (is === 'aldim') {
      const dozlar = cevapsiz();
      if (dozlar.length) B.dozCevapla(d.ben, dozlar, true);
    }
  }
}

/** Telefon da susar ve aynı anda yeniden hatırlatır. Süre okunamadıysa kaydın kendi süresi geçerlidir. */
function ertele(alarmlar, dozlar, dk) {
  const ne = [...alarmlar.map(p => B.durum.alarmlar.get(p.key)), ...dozlar.map(p => B.durum.ben.ilaclar.get(p.key))][0];
  if (!ne) return;
  const until = Date.now() + (dk >= 1 && dk <= M.EN_UZUN_ERTELEME ? Math.round(dk) : kendiSuresi(ne.a)) * M.DAKIKA;
  for (const p of alarmlar) B.alarmErtele(p.key, p.at, until);
  if (dozlar.length) B.dozErtele(B.durum.ben, dozlar, until);
}

export async function denemeBildirimi() {
  const resim = await bildirimResmi('deneme', [{simge: 'pill', renk: RENKLER[0][0]}]);
  gonder('bildirim', {resim, id: 'deneme', baslik: 'Deneme bildirimi', metin: 'Alarm ve ilaç saatlerinde böyle bir bildirim çıkar.',
    kalici: true, tikla: 'ac/ayarlar', ...dugmeler('Kapat', 'bos', '', 10)});
}
