// Windows bildirimleri: hangisi gösterilecek, hangisi başka cihazda cevaplandığı için kalkacak.
import * as M from './model.js';
import * as B from './bulut.js';
import {gonder, dinle} from './kabuk.js';

/** Gösterilmiş bildirimler: id → an. Uygulama yeniden açılınca aynı bildirim bir daha çıkmasın. */
let gosterilen = new Map(JSON.parse(localStorage.getItem('gosterilen') || '[]'));
/** Ekranda ya da bildirim merkezinde duranlar. */
const duran = new Set(JSON.parse(localStorage.getItem('duran') || '[]'));
/** Geç kalmış çalma: bilgisayar uykudan yeni kalkmış olabilir, önce telefondan cevap gelmiş mi diye beklenir. */
const gecIlk = new Map();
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
    degisti = true;
  }
  for (const b of liste) {
    const anahtar = b.id + '@' + b.an;
    if (gosterilen.has(anahtar) || !b.yeni) continue;
    if (simdi - b.an > 60_000 || !d.cevrimici) {
      if (!gecIlk.has(anahtar)) gecIlk.set(anahtar, simdi);
      if (simdi - gecIlk.get(anahtar) < GEC_BEKLE) continue;
    }
    gosterilen.set(anahtar, b.an);
    duran.add(b.id);
    degisti = true;
    b.tur === 'alarm' ? alarmGoster(b) : ilacGoster(b);
  }
  degisti = notlar(d, simdi) | randevular(d, simdi) | degisti;
  if (degisti) {
    for (const [id, an] of gosterilen) if (simdi - an > 3 * M.GUN) gosterilen.delete(id);
    kaydet();
  }
}

async function alarmGoster({id, key, at, a}) {
  const resim = await resimAl('notePhotos', a.photo);
  if (!duran.has(id)) return; // Resim gelene kadar başka cihazda kapatılmış.
  gonder('bildirim', {id, baslik: a.label || 'Alarm', metin: M.anSaati(at), kalici: true, tikla: 'ac/alarmlar', resim,
    dugmeler: [{yazi: 'Kapat', is: `kapat/${key}.${at}`}]});
}

async function ilacGoster({id, an, ilaclar}) {
  const tek = ilaclar.length === 1, resim = tek ? await resimAl('medicinePhotos', ilaclar[0].a.photo) : null;
  if (!duran.has(id)) return;
  gonder('bildirim', {id, baslik: M.baslik(ilaclar.map(i => i.a)),
    metin: ilaclar.map(i => [!tek && i.a.label, M.dozMetni(i.a, i.at)].filter(Boolean).join(': ')).join('\n') || 'İlaç vakti',
    alt: M.anSaati(an), kalici: true, tikla: 'ac/ilaclar', resim,
    dugmeler: [{yazi: tek ? 'Aldım' : 'Hepsini aldım', is: 'aldim/' + ilaclar.map(i => `${i.key}.${i.at}`).join('_')}]});
}

/** Bildirimde gösterilecek resim; hızlı gelmezse bildirim resimsiz çıkar. */
async function resimAl(klasor, ad) {
  if (!ad) return null;
  try {
    const adres = await Promise.race([B.dosya(B.durum.ben.uid, klasor, ad), new Promise(r => setTimeout(r, 3000))]);
    if (!adres) return null;
    const b = new Uint8Array(await (await fetch(adres)).arrayBuffer());
    let s = '';
    for (let i = 0; i < b.length; i += 8192) s += String.fromCharCode(...b.subarray(i, i + 8192));
    return {ad, veri: btoa(s)};
  } catch (e) {
    console.warn(e);
    return null;
  }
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
      tikla: 'ac/ilaclar', dugmeler: []});
    degisti = true;
  }
  return degisti;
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
    const [is, ne = ''] = deger.split('/');
    if (is === 'ac') {
      gonder('one');
      ekranAc(ne);
      continue;
    }
    if (d.oturum !== 'var') continue;
    // Adres dışarıdan da çağrılabilir: yalnızca bilinen kayıtlar değişir.
    const parcalar = ne.split('_').map(p => p.split('.')).map(([key, at]) => ({key, at: Number(at)})).filter(p => Number.isSafeInteger(p.at));
    if (is === 'kapat') {
      for (const p of parcalar) if (d.alarmlar.has(p.key)) B.alarmKapat(p.key, p.at);
    } else if (is === 'aldim') {
      const dozlar = parcalar.filter(p => d.ben.ilaclar.has(p.key)
        && ![M.ALINDI, M.ALINMADI].includes(d.ben.dozlar.get(M.dozId(p.key, p.at))?.status));
      if (dozlar.length) B.dozCevapla(d.ben, dozlar, true);
    }
  }
}

export function denemeBildirimi() {
  gonder('bildirim', {id: 'deneme', baslik: 'Deneme bildirimi', metin: 'Alarm ve ilaç saatlerinde böyle bir bildirim çıkar.',
    kalici: true, tikla: 'ac/ayarlar', dugmeler: [{yazi: 'Kapat', is: 'bos/'}]});
}
