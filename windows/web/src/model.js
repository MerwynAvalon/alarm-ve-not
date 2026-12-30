// Kayıtların kuralları: çalma günleri, kalan adet, Türkçe metinler. Ekran ve ağ bilmez.
// Biçim Android uygulamasıyla ortaktır (Alarm.java, Dose.java, Note.java).

export const DAKIKA = 60_000, SAAT = 60 * DAKIKA, GUN = 24 * SAAT;
export const BEKLIYOR = 0, ALINDI = 1, ALINMADI = 2, KACIRILDI = 3;
/** Vakti henüz gelmemiş doz; yalnızca ekranda kullanılır. */
export const SONRA = -1;
/** Yakının vakti geçmiş dozu: telefonundan kayıt gelmedi ya da ilaç o saatten sonra eklendi/değişti. */
export const KAYIT_GELMEDI = -4, KAYIT_YOK = -5;
/** Cevaplanmayan doz bu süreden sonra kaçırılmış sayılır. */
export const DOZ_OMRU = 12 * SAAT;

// Günler "2026-12-27" metnidir; hesap için gün numarasına çevrilir.

const iki = n => String(n).padStart(2, '0');
export const gunNo = gun => {
  const [y, a, g] = gun.split('-').map(Number);
  return Math.round(Date.UTC(y, a - 1, g) / GUN);
};
export const gunMetni = no => new Date(no * GUN).toISOString().slice(0, 10);
export const gununNo = an => {
  const t = new Date(an);
  return Math.round(Date.UTC(t.getFullYear(), t.getMonth(), t.getDate()) / GUN);
};
/** 0 Pazartesi … 6 Pazar. 1 Ocak 1970 Perşembe'dir. */
export const haftaninGunu = no => (((no + 3) % 7) + 7) % 7;
/** Yerel saatle o günün verilen dakikası. */
export const anOf = (no, dakika) => {
  const t = new Date(no * GUN);
  return new Date(t.getUTCFullYear(), t.getUTCMonth(), t.getUTCDate(), Math.floor(dakika / 60), dakika % 60).getTime();
};

// Uygulamanın günü (Today.java): gece alınan doz, içilen su ve adım önceki güne yazılır. Alarm saatleri ve takvim günleri değişmez.

export const GUN_BASI = 5 * 60;
let gunBasi = GUN_BASI;
/** @param dakika yeni günün başladığı dakika */
export const gunBasiKoy = dakika => { gunBasi = dakika >= 0 && dakika < 1440 ? Math.round(dakika) : GUN_BASI; };
export const gunBasiAl = () => gunBasi;
/** Anın yazıldığı gün. */
export const gunOf = an => {
  const t = new Date(an);
  return gununNo(t) - (t.getHours() * 60 + t.getMinutes() < gunBasi ? 1 : 0);
};
export const gunBasindan = no => anOf(no, gunBasi);

export function yeniAlarm(ilac, simdi = Date.now()) {
  const ortak = {
    hour: ilac ? 8 : 7, minute: ilac ? 0 : 30, everyDays: ilac ? 1 : 2, start: gunMetni(gununNo(simdi)), label: '',
    vibrate: true, enabled: true, medicine: ilac, moreTimes: [], dose: '', photo: '', notifyOnly: false, end: '',
    group: '', nag: true, perDose: 1, warnDays: 5, shape: 0, tint: 0, voice: '',
    days: 0, skipUntil: 0, snoozeMinutes: 10, rising: true, asNeeded: false, minHours: 0,
  };
  return ilac ? {...ortak, unit: 0, food: 0, amounts: {}, note: ''} : {...ortak, once: false};
}

/** Art arda eklenen ilaçlar kolay ayırt edilsin (Tints.java). */
const RENK_SIRASI = [0, 3, 1, 4, 2, 6, 5, 7];
/** En az kullanılan ilaç rengi. */
export function sonrakiRenk(renkler) {
  const kac = Array(8).fill(0);
  for (const r of renkler) kac[(r % 8 + 8) % 8]++;
  return RENK_SIRASI.reduce((x, y) => kac[y] < kac[x] ? y : x);
}

export const yeniAdet = () => ({stock: -1, boxSize: 0, lastTaken: 0});

/** Günün çalma dakikaları, erkenden geçe. */
export function saatler(a) {
  return [...new Set([a.hour * 60 + a.minute, ...(a.moreTimes || [])])].sort((x, y) => x - y);
}

export function saatleriKoy(a, dakikalar) {
  const s = [...new Set(dakikalar)].sort((x, y) => x - y);
  a.hour = Math.floor(s[0] / 60);
  a.minute = s[0] % 60;
  a.moreTimes = s.slice(1);
  miktarlariTasi(a);
}

// İlacın miktarı (Alarm.java: dose, readDose, setAmounts). "amounts" yalnızca saatlere göre değişiyorsa doludur.

export const BIRIMLER = ['tablet', 'kapsül', 'damla', 'ml', 'ölçek', 'adet'];
export const KARNINA = ['', 'aç karnına', 'tok karnına'];
const dolu = o => Object.keys(o || {}).length > 0;

/** Başka saat diliminde saat birebir bulunmaz: günün en yakın saatininki. */
function enYakin(miktarlar, dakika) {
  let en = Infinity, n = 0;
  for (const [dk, m] of Object.entries(miktarlar)) {
    const uzak = Math.abs(dk - dakika), fark = Math.min(uzak, 1440 - uzak);
    if (fark < en) [en, n] = [fark, m];
  }
  return n;
}
/** Günün o dakikasında alınan miktar; dakika yoksa (saatsiz ilaç) her seferki. */
export const miktar = (a, dakika) => a.asNeeded || dakika === undefined || !dolu(a.amounts) ? a.perDose : enYakin(a.amounts, dakika);
const miktarAn = (a, an) => {
  const t = new Date(an);
  return miktar(a, t.getHours() * 60 + t.getMinutes());
};
/** @param hepsi [[dakika, miktar], …] */
function miktarlariKoy(a, hepsi) {
  const ayni = hepsi.every(([, n]) => n === hepsi[0][1]);
  a.perDose = ayni ? hepsi[0][1] : hepsi.reduce((t, [, n]) => t + n, 0) / hepsi.length;
  a.amounts = ayni ? {} : Object.fromEntries(hepsi);
}
/** @param dakika yoksa bütün saatler */
export function miktarKoy(a, dakika, n) {
  miktarlariKoy(a, saatler(a).map(dk => [dk, dakika === undefined || dk === dakika ? n : miktar(a, dk)]));
}
/** Saatler değişince: duran saat kendi miktarını korur, kalanlar sırayla eşleşir. */
function miktarlariTasi(a) {
  if (!dolu(a.amounts)) return;
  const eski = a.amounts, s = saatler(a), acik = s.filter(dk => !(dk in eski)), kalan = Object.keys(eski).filter(dk => !s.includes(Number(dk))).map(dk => eski[dk]);
  miktarlariKoy(a, s.map(dk => [dk, dk in eski ? eski[dk] : kalan.length === acik.length ? kalan[acik.indexOf(dk)] : enYakin(eski, dk)]));
}

const miktarMetni = (a, n) => `${sayi(n)} ${BIRIMLER[a.unit]}`;
/** "08:00: 1 tablet, 20:00: 2 tablet, tok karnına" gibi. @param an verilirse yalnızca o dozda alınacak olan */
export function dozMetni(a, an) {
  const m = !(a.unit >= 0) ? '' : an !== undefined ? miktarMetni(a, miktarAn(a, an)) : a.asNeeded || !dolu(a.amounts) ? miktarMetni(a, a.perDose)
    : saatler(a).map(dk => `${saat(dk)}: ${miktarMetni(a, miktar(a, dk))}`).join(', ');
  return [m, KARNINA[a.food] || '', a.note || ''].filter(Boolean).join(', ');
}
/** Buluttan gelen ilacı okur. Kayıt 2.2 ya da öncesinde değiştirildiyse oradaki dose ve perDose geçerlidir, yeni alanlar bırakılır. */
export function dozuOku(o) {
  const a = {...o, unit: o.unit ?? -1, food: o.food ?? 0, amounts: {}, note: o.note || ''}, gelen = o.amounts || {}, s = saatler(a);
  let gecerli = typeof o.note === 'string' && (a.unit === -1 || a.unit in BIRIMLER) && a.food in KARNINA;
  if (gecerli && dolu(gelen)) {
    gecerli = Object.keys(gelen).length === s.length && s.every(dk => gelen[dk] > 0);
    if (gecerli) miktarlariKoy(a, s.map(dk => [dk, gelen[dk]]));
  }
  return gecerli && dozMetni(a) === (o.dose || '') && Math.abs(a.perDose - o.perDose) <= 0.01 ? a
    : {...a, unit: -1, food: 0, amounts: {}, note: o.dose || '', perDose: o.perDose};
}
const YAZILAN = /^(?:(\d{1,3}(?:[.,]\d{1,2})?|yarım) (tablet|kapsül|damla|ml|ölçek|adet))?(?:,? ?(aç|tok) karnına)?$/;
/** Elle yazılmış not baştan sona "1 tablet, tok karnına" biçimindeyse seçeneklere çevirir; belirsizse dokunmaz. */
export function notuCevir(a, adet) {
  const b = a.unit < 0 && a.note && YAZILAN.exec(a.note.trim().toLocaleLowerCase('tr'));
  if (!b) return;
  if (b[1]) {
    const n = b[1] === 'yarım' ? 0.5 : sayiOku(b[1]);
    if (!(n > 0) || adet.stock >= 0 && Math.abs(n - a.perDose) > 0.01) return; // Kutudan başka sayıda düşülüyormuş.
    a.perDose = n;
    a.unit = BIRIMLER.indexOf(b[2]);
  }
  if (b[3]) a.food = b[3] === 'aç' ? 1 : 2;
  a.note = '';
}

const sonGun = a => a.once ? gunNo(a.start) : a.end ? gunNo(a.end) : Infinity;

export function calarMi(a, no) {
  if (a.asNeeded) return false;
  const fark = no - gunNo(a.start);
  if (fark < 0 || no > sonGun(a)) return false;
  return a.days ? (a.days >> haftaninGunu(no) & 1) === 1 : fark % Math.max(1, a.everyDays) === 0;
}

/** `no` gününde ya da sonrasında ilk çalma günü; yoksa null. */
function ilkGun(a, no) {
  if (a.asNeeded) return null;
  const bas = gunNo(a.start);
  let g = Math.max(no, bas);
  if (a.days) {
    let i = 0;
    while (i < 7 && !(a.days >> haftaninGunu(g) & 1)) g++, i++;
    if (i === 7) return null;
  } else {
    const n = Math.max(1, a.everyDays), kalan = (g - bas) % n;
    if (kalan) g += n - kalan;
  }
  return g > sonGun(a) ? null : g;
}

/** `sonra` anından kesin olarak sonraki çalma; atlananlar da sayılır. */
function duzenliSonraki(a, sonra) {
  let g = ilkGun(a, gununNo(sonra));
  while (g !== null) {
    for (const d of saatler(a)) {
      const an = anOf(g, d);
      if (an > sonra) return an;
    }
    g = ilkGun(a, g + 1);
  }
  return null;
}

/** Sıradaki gerçek çalma (atlananlar dışında); bittiyse null. */
export const sonraki = (a, simdi) => duzenliSonraki(a, Math.max(simdi, a.skipUntil || 0));

/** (sonra, kadar] aralığındaki planlı anlar. */
export function planli(a, sonra, kadar) {
  const cikti = [];
  let an = duzenliSonraki(a, sonra);
  while (an !== null && an <= kadar) {
    cikti.push(an);
    an = duzenliSonraki(a, an);
  }
  return cikti;
}

// Kalan adet

/** Kutudakinin yetmeyeceği ilk dozun anı; sayılmıyorsa ya da bitişe kadar yetiyorsa null. */
export function biterAn(a, adet, simdi) {
  if (adet.stock < 0 || a.asNeeded) return null;
  let t = sonraki(a, simdi), kalan = adet.stock;
  for (let i = 0; i < 2000 && t !== null; i++) {
    kalan -= miktarAn(a, t);
    if (kalan < -1e-9) break;
    t = duzenliSonraki(a, t);
  }
  return t;
}

/** Sıradaki doza yetmiyor mu? */
function yetmez(a, adet, simdi) {
  const t = a.asNeeded ? null : sonraki(a, simdi);
  return adet.stock < (t === null ? a.perDose : miktarAn(a, t)) - 1e-9;
}

export function bitiyorMu(a, adet, simdi) {
  if (adet.stock < 0) return false;
  if (a.asNeeded) return yetmez(a, adet, simdi);
  const an = biterAn(a, adet, simdi);
  if (an === null) return false;
  return yetmez(a, adet, simdi) || gununNo(an) - gununNo(simdi) <= a.warnDays;
}

export function kutuMetni(a, adet, simdi) {
  if (adet.stock < 0) return '';
  const an = biterAn(a, adet, simdi);
  if (yetmez(a, adet, simdi) && (an !== null || a.asNeeded)) {
    return adet.stock > 0 ? `Bir doza yetmiyor, ${sayi(adet.stock)} adet kaldı` : 'Kutu bitti';
  }
  const s = `${sayi(adet.stock)} adet kaldı`;
  return an === null || !a.enabled ? s : `${s}, yeni kutu gerekli: ${gunAdi(gununNo(an), simdi)}`;
}

/** Dozu işaretler ve kutudaki adedi günceller; yeni doz ile yeni adedi verir. */
export function isaretle(doz, a, adet, alindi, alindigiAn) {
  const d = {...doz, status: alindi ? ALINDI : ALINMADI, takenAt: alindi ? alindigiAn : 0, until: 0};
  delete d.skip; // Sorulmadan atlanmış sayılmaz: artık kullanıcının kendi cevabı var.
  const n = {...adet};
  if (alindi && alindigiAn > 0) n.lastTaken = Math.max(n.lastTaken || 0, alindigiAn);
  if (alindi && doz.status !== ALINDI) {
    d.used = 0;
    if (a && n.stock >= 0) {
      d.used = Math.min(n.stock, miktarAn(a, doz.at));
      n.stock -= d.used;
    }
  } else if (!alindi && doz.status === ALINDI) {
    if (n.stock >= 0) n.stock += doz.used || 0;
    d.used = 0;
  }
  return {doz: d, adet: n};
}

/** Gruptaki ilaçların ortak ayarları (Alarm.copySchedule). */
const ORTAK = ['hour', 'minute', 'moreTimes', 'everyDays', 'start', 'days', 'notifyOnly', 'vibrate', 'nag', 'snoozeMinutes', 'rising', 'skipUntil'];
export function zamaniKopyala(a, kaynak) {
  const y = {...a};
  for (const k of ORTAK) if (kaynak[k] !== undefined) y[k] = Array.isArray(kaynak[k]) ? [...kaynak[k]] : kaynak[k];
  miktarlariTasi(y);
  return y;
}

/**
 * Bir kişinin (bas, son] aralığındaki dozları: kayıtlar ve telefonun henüz yazmadığı planlı anlar.
 * @param ilaclar [{key, a, u}]  @param dozlar Map(id → {key, name, at, status, silindi, …})
 * @param yakin yakının dozları: kaydı olmayana "kaçırıldı" denmez, KAYIT_GELMEDI denir
 * @param hepsi ilacın son değişikliğinden önceki saatler de KAYIT_YOK olarak görünsün
 */
export function dozlar(ilaclar, dozlar, bas, son, simdi, {yakin = false, hepsi = false} = {}) {
  const cikti = [], gorulen = new Set();
  for (const [id, d] of dozlar) {
    gorulen.add(id);
    if (d.silindi || d.at <= bas || d.at > son) continue;
    cikti.push(d.status === BEKLIYOR && simdi - d.at > DOZ_OMRU && !(d.until > simdi) ? {...d, status: KACIRILDI} : d);
  }
  for (const {key, a, u} of ilaclar) {
    if (!a.enabled || a.asNeeded) continue;
    // Ayar değiştiyse eski saatler artık bilinemez: yalnızca değişiklikten sonrası hesaplanır.
    for (const at of planli(a, Math.max(bas, hepsi ? bas : Math.min(u - 1, son), simdi - 7 * GUN), son)) {
      if (gorulen.has(dozId(key, at))) continue;
      const status = at > simdi ? at <= (a.skipUntil || 0) ? ALINMADI : SONRA
        : at <= (a.skipUntil || 0) ? ALINMADI : yakin ? at < u ? KAYIT_YOK : KAYIT_GELMEDI : simdi - at > DOZ_OMRU ? KACIRILDI : BEKLIYOR;
      cikti.push({key, name: a.label, at, status, takenAt: 0, used: 0, until: 0});
    }
  }
  return cikti.sort((x, y) => x.at - y.at || x.name.localeCompare(y.name, 'tr'));
}

export const dozId = (key, at) => `d_${key}_${at}`;

/**
 * Planlı bütün dozların alındığı günlerin serisi (Streak.java). Doz olmayan, bilerek atlanan ya da cevabı beklenen gün
 * seriyi ne bozar ne uzatır; bugün, bitmeden hiçbir zaman bozmaz.
 */
export function seri(ilaclar, kayitlar, simdi) {
  const bugun = gunOf(simdi);
  let n = 0;
  for (const [g, ne] of seriGunleri(ilaclar, kayitlar, simdi)) {
    if (ne === TAMAM) n++;
    else if (ne & EKSIK && g < bugun) n = 0;
  }
  return n;
}

const TAMAM = 1, BEKLER = 2, EKSIK = 4;
/** Dozu olan günler, eskiden yeniye: gün → TAMAM, BEKLER ve EKSIK bitleri. */
function seriGunleri(ilaclar, kayitlar, simdi) {
  const gunler = new Map(), bugun = gunOf(simdi);
  const ekle = (g, ne) => gunler.set(g, (gunler.get(g) || 0) | ne);
  const saatsiz = new Set(ilaclar.filter(i => i.a.asNeeded).map(i => i.key));
  for (const d of kayitlar.values()) {
    if (d.silindi || d.skip || saatsiz.has(d.key)) continue;
    ekle(gunOf(d.at), d.status === ALINDI ? TAMAM : d.status === BEKLIYOR && (simdi - d.at <= DOZ_OMRU || d.until > simdi) ? BEKLER : EKSIK);
  }
  const bas = gunBasindan(bugun) - 1, son = gunBasindan(bugun + 1) - 1;
  for (const {key, a, u} of ilaclar) {
    if (!a.enabled || a.asNeeded) continue;
    for (const at of planli(a, Math.max(bas, Math.min(u, simdi)), son)) if (at > (a.skipUntil || 0) && !kayitlar.has(dozId(key, at))) ekle(bugun, BEKLER);
  }
  return new Map([...gunler].sort((x, y) => x[0] - y[0]));
}

// Bahçe (Garden.java). Puan yalnız planlı dozlardan ve günde bir kez kazanılır; hiçbir şey azaltmaz.

export const CICEKLER = ['Papatya', 'Lale', 'Gelincik', 'Lavanta', 'Gül', 'Ayçiçeği', 'Menekşe', 'Zambak', 'Sümbül', 'Karanfil', 'Sardunya', 'Şakayık'];
export const ROZETLER = [['gun1', 'İlk tam gün'], ['seri7', '7 gün seri'], ['seri30', '30 gün seri'], ['seri100', '100 gün seri'], ['seri365', '1 yıl seri'], ['gun100', '100 tam gün'],
  ['adim1', 'İlk adım hedefi'], ['adim10', '10 kez hedef'], ['adim10000', 'Bir günde 10.000 adım'], ['cicek5', '5 çiçek'], ['cicek15', '15 çiçek']];
export const ADIM_HEDEFI = 6000;
const seviyePuani = n => 15 * n * (n - 1);

/**
 * Buluttaki bahçeye bu bilgisayarın gördüğü kayıtlardan kazanılanları ekler. Sonuç yalnızca gösterilir: belgeyi telefon
 * yazar ve aynı kayıtlardan aynı puanı bulur, burada eski bir kopyayla üstüne yazma tehlikesi olmaz.
 * @param kayit buluttaki {days, badges} ya da null  @param kayitlar verilmezse (yakının bahçesi) yalnızca buluttaki görünür
 */
export function bahce(kayit, kayitlar, simdi) {
  const puanlar = new Map(), rozetler = {...kayit?.badges};
  const kazan = (gun, n) => { if (n > (puanlar.get(gun) || 0)) puanlar.set(gun, n); };
  const rozet = (id, gun, oldu) => { if (oldu) rozetler[id] ??= gun; };
  for (const [gun, n] of Object.entries(kayit?.days || {})) if (Number.isFinite(n)) kazan(gun, n);
  const topla = () => {
    const puan = [...puanlar.values()].reduce((x, y) => x + y, 0);
    let seviye = 1;
    while (puan >= seviyePuani(seviye + 1)) seviye++;
    return {puan, seviye};
  };
  if (kayitlar) {
    for (const [gun, n] of kazanilan(kayitlar, simdi, rozet)) kazan(gunMetni(gun), n);
    const bugun = gunMetni(gunOf(simdi)), cicek = topla().seviye - 1;
    rozet('cicek5', bugun, cicek >= 5);
    rozet('cicek15', bugun, cicek >= 15);
  }
  const {puan, seviye} = topla(), bas = seviyePuani(seviye), son = seviyePuani(seviye + 1);
  return {puan, seviye, rozetler, cicek: seviye - 1, kalan: son - puan, oran: (puan - bas) / (son - bas)};
}

/** Günlük bakım: elle yazılmış bir sağlık kaydı, değeri ne olursa olsun günde bir kez. Eski günlere puan yazılmaz. */
const BAKIM = 2, BAKIM_BASI = gunNo('2026-12-30');
/** Tansiyon, şeker, kilo, su, uyku ya da belirti yazılmış günlerin numaraları. */
export function bakimGunleri(k) {
  const gunler = new Set();
  for (const {o} of [...k.olcumler.values(), ...k.belirtiler.values()]) if (Number.isFinite(o.at)) gunler.add(gunOf(o.at));
  for (const gun of k.uykular.keys()) gunler.add(gunNo(gun));
  for (const [gun, {o}] of k.sular) if (o.glasses > 0) gunler.add(gunNo(gun));
  return gunler;
}

function kazanilan({ilaclar, dozlar: kayitlar, adimlar, bakim = []}, simdi, rozet) {
  const bugun = gunOf(simdi), puanlar = new Map(), dozGunleri = new Map();
  const saatsiz = new Set(ilaclar.filter(i => i.a.asNeeded).map(i => i.key));
  for (const d of kayitlar.values()) {
    if (d.silindi || d.skip || saatsiz.has(d.key) || !Number.isFinite(d.at)) continue;
    const g = gunOf(d.at), s = dozGunleri.get(g) || {alinan: 0, hepsi: 0};
    s.hepsi++;
    if (d.status === ALINDI) s.alinan++;
    dozGunleri.set(g, s);
  }
  const bugunku = dozlar(ilaclar, kayitlar, gunBasindan(bugun) - 1, gunBasindan(bugun + 1) - 1, simdi)
    .filter(d => !saatsiz.has(d.key) && !(d.at > simdi && d.status === ALINMADI)).length;
  const durumlar = seriGunleri(ilaclar, kayitlar, simdi);
  let ust = 0, tam = 0;
  for (const [g, s] of [...dozGunleri].sort((x, y) => x[0] - y[0])) {
    if (g > bugun) continue;
    if (durumlar.get(g) === TAMAM) {
      ust++;
      tam++;
      puanlar.set(g, 10 + Math.min(5, ust - 1));
      rozet('gun1', gunMetni(g), true);
      rozet('gun100', gunMetni(g), tam >= 100);
      for (const n of [7, 30, 100, 365]) rozet('seri' + n, gunMetni(g), ust >= n);
    } else {
      if (g !== bugun) ust = 0;
      puanlar.set(g, Math.min(9, Math.floor(10 * s.alinan / (g === bugun ? Math.max(s.hepsi, bugunku) : s.hepsi))));
    }
  }
  let hedefler = 0;
  for (const [gun, o] of [...adimlar].sort((x, y) => x[0] < y[0] ? -1 : 1)) {
    const g = gunNo(gun), hedef = o.goal || ADIM_HEDEFI;
    if (!(o.steps > 0) || !Number.isFinite(g)) continue;
    if (o.steps >= hedef) hedefler++;
    puanlar.set(g, (puanlar.get(g) || 0) + (o.steps >= hedef ? 5 : o.steps >= Math.floor(hedef / 2) ? 2 : 0));
    rozet('adim1', gun, hedefler >= 1);
    rozet('adim10', gun, hedefler >= 10);
    rozet('adim10000', gun, o.steps >= 10_000);
  }
  for (const g of bakim) if (g >= BAKIM_BASI && g <= bugun) puanlar.set(g, (puanlar.get(g) || 0) + BAKIM);
  return puanlar;
}

/** Bu haftanın {tam, dozlu} gün sayısı; gelecek günler ikincisine girer. */
export function bahceHaftasi(ilaclar, kayitlar, simdi) {
  const bugun = gunOf(simdi), pazartesi = bugun - haftaninGunu(bugun), durumlar = seriGunleri(ilaclar, kayitlar, simdi);
  let tam = 0, dozlu = 0;
  for (let g = pazartesi; g < pazartesi + 7; g++) {
    const planliMi = durumlar.has(g) || g > bugun && ilaclar.some(({a}) => a.enabled && !a.asNeeded
      && planli(a, Math.max(gunBasindan(g) - 1, a.skipUntil || 0), gunBasindan(g + 1) - 1).length > 0);
    if (planliMi) dozlu++;
    if (g <= bugun && durumlar.get(g) === TAMAM) tam++;
  }
  return {tam, dozlu};
}
/** Dozu olan her beş günün dördü: bir aksilik haftayı bozmasın. */
export const haftaHedefi = gunSayisi => Math.ceil(gunSayisi * 4 / 5);

// Adımlardan çıkanlar (Walk.java)

/** Bugünden önceki günlerin günlük ortalaması; adım sayılmamış gün katılmaz. @param once kaç gün geriden başlasın */
export function adimOrtalamasi(adimlar, simdi, gunSayisi, once = 0) {
  const bugun = gunOf(simdi) - once;
  let toplam = 0, sayilan = 0;
  for (let i = 1; i <= gunSayisi; i++) {
    const n = adimlar.get(gunMetni(bugun - i))?.steps;
    if (n > 0) toplam += n, sayilan++;
  }
  return {gun: sayilan, adim: sayilan ? Math.round(toplam / sayilan) : 0};
}
/** Önceki eş süreyle karşılaştırma; ikisinden birinde günlerin yarısı bile sayılmadıysa boş. */
export function adimDegisimi(adimlar, simdi, gunSayisi) {
  const yeni = adimOrtalamasi(adimlar, simdi, gunSayisi), eski = adimOrtalamasi(adimlar, simdi, gunSayisi, gunSayisi);
  if (yeni.gun * 2 < gunSayisi || eski.gun * 2 < gunSayisi) return '';
  const yuzde = Math.round(100 * (yeni.adim - eski.adim) / eski.adim);
  return `Önceki ${gunSayisi} ${yuzde ? `günden %${Math.abs(yuzde)} ${yuzde > 0 ? 'fazla' : 'az'}` : 'günle aynı'}`;
}
/** "3,1 km, yaklaşık 110 kcal". @param boy santimetre, bilinmiyorsa 0  @param kilo bilinmiyorsa 0 */
export function yuruyus(adim, boy, kilo) {
  if (!boy) return '';
  const km = adim * boy * 0.414 / 100_000, yazi = sayi(Math.round(km * 10) / 10) + ' km', kcal = Math.round(0.5 * kilo * km / 10) * 10;
  return !kilo ? 'Yaklaşık ' + yazi : kcal ? `${yazi}, yaklaşık ${binli(kcal)} kcal` : yazi + ", 10 kcal'den az";
}

// Ölçümler (Measure.java, Plan.java)

export const TANSIYON = 'bp', SEKER = 'sugar', KILO = 'weight';
export const OLCUM_ADI = {bp: 'Tansiyon', sugar: 'Şeker', weight: 'Kilo'};
/** Şekerin ne zaman ölçüldüğü. */
export const OGUNLER = [['fasting', 'Aç'], ['after', 'Tok'], ['bed', 'Yatmadan']];
const ogunAdi = m => (OGUNLER.find(([v]) => v === m.meal) || OGUNLER[0])[1];

/** Bu sürümün tanıdığı bir ölçüm mü? */
export const olcumMu = o => Number.isFinite(o?.at) && (o.kind === TANSIYON ? o.high > 0 && o.low > 0 : (o.kind === SEKER || o.kind === KILO) && o.value > 0);
/** "128/79" ya da "110". */
export const olcumSayisi = o => o.kind === TANSIYON ? `${o.high}/${o.low}` : sayi(o.value);
/** Sayının yanına: "Nabız 70" ya da "mg/dL, aç". */
export const olcumEki = o => o.kind === KILO ? 'kg' : o.kind === SEKER ? 'mg/dL, ' + kucuk(ogunAdi(o)) : o.pulse > 0 ? 'Nabız ' + o.pulse : '';
export function ortalama(liste) {
  if (!liste.length) return '';
  const ort = f => Math.round(liste.reduce((t, o) => t + f(o), 0) / liste.length);
  return liste[0].kind === TANSIYON ? `${ort(o => o.high)}/${ort(o => o.low)}` : String(ort(o => o.value));
}

/** Doktorun verdiği aralık: [en az, en çok]; girilmeyen uç 0. */
export const aralik = (plan, ad) => Array.isArray(plan[ad]) ? [plan[ad][0] || 0, plan[ad][1] || 0] : [0, 0];
export const aralikDisi = ([az, cok], n) => az > 0 && n < az || cok > 0 && n > cok;
export const hedefDisi = (plan, o) => o.kind === TANSIYON ? aralikDisi(aralik(plan, 'high'), o.high) || aralikDisi(aralik(plan, 'low'), o.low)
  : o.kind === KILO ? false : aralikDisi(aralik(plan, OGUNLER.some(([v]) => v === o.meal) ? o.meal : 'fasting'), o.value);

/** Yalnızca yazım hatasını yakalar; değer hakkında yorum yapmaz. @return sorun yoksa boş */
export function olcumHatasi(o, simdi) {
  if (o.kind === KILO) {
    if (!(o.value >= 2 && o.value <= 400)) return 'Kiloyu yaz, ör. 72,4.';
  } else if (o.kind === SEKER) {
    if (!(o.value >= 20 && o.value <= 900)) return 'Şekeri mg/dL olarak yaz, ör. 110.';
    if (!OGUNLER.some(([v]) => v === o.meal)) return 'Aç, tok ya da yatmadan seç.';
  } else {
    const {high, low, pulse} = o;
    if (high >= 4 && high <= 30 && low >= 2 && low <= 20) return 'Sayıları üç haneli yaz: 12 yerine 120, 8 yerine 80.';
    if (!(high >= 40 && high <= 300 && low >= 20 && low <= 200)) return 'Büyük ve küçük tansiyonu yaz, ör. 128 ve 79.';
    if (low >= high) return 'Küçük tansiyon büyükten küçük olmalı.';
    if (pulse !== 0 && !(pulse >= 20 && pulse <= 300)) return 'Nabzı kontrol et ya da boş bırak.';
  }
  return o.at > simdi ? 'Bu saat henüz gelmedi.' : '';
}

/** Kilonun dönem içindeki değişimi, ör. "30 günde 1,2 kg azaldı"; tek ölçümde boş. @param liste en yenisi önce */
export function kiloFarki(liste) {
  if (liste.length < 2) return '';
  const fark = Math.round((liste[0].value - liste.at(-1).value) * 10) / 10, gun = Math.max(1, gununNo(liste[0].at) - gununNo(liste.at(-1).at));
  return `${gun} günde ${fark ? `${sayi(Math.abs(fark))} kg ${fark < 0 ? 'azaldı' : 'arttı'}` : 'değişmedi'}`;
}

// Su, belirtiler, belgeler

/** Günün suyu; o gün kayıt yoksa hedef ve bardak boyu en yeni günden sürer. @param sular Map("2026-12-27" → {o}) */
export function gununSuyu(sular, gun) {
  const o = sular.get(gun)?.o;
  if (o) return o;
  const son = [...sular.keys()].filter(g => g < gun).sort().at(-1), s = son ? sular.get(son).o : {};
  return {glasses: 0, goal: s.goal || 8, ml: s.ml || 200};
}

export const SIDDET = [[1, 'Hafif'], [2, 'Orta'], [3, 'Şiddetli']];
export const siddetAdi = n => (SIDDET.find(([v]) => v === n) || SIDDET[0])[1];
/** Sık yazılan belirtiler, en çok yazılandan aza; yazım büyük küçük harfe bakmadan birleşir. */
export function sikBelirtiler(liste, kac) {
  const say = new Map();
  for (const {text} of liste) {
    const k = kucuk(text), v = say.get(k) || {text, n: 0};
    v.n++;
    say.set(k, v);
  }
  return [...say.values()].sort((x, y) => y.n - x.n).slice(0, kac).map(v => v.text);
}

export const BELGELER = [['lab', 'Tahlil'], ['prescription', 'Reçete'], ['other', 'Diğer']];
export const belgeTuru = b => BELGELER.some(([v]) => v === b.kind) ? b.kind : 'other';
export const belgeAdi = b => b.title || BELGELER.find(([v]) => v === belgeTuru(b))[1];

/** Önümüzdeki ya da geçen on dakikada hatırlatma var mı? Varsa uygulama kendini yeniden başlatmaz. */
export function hatirlatmaYakin(kayitlar, simdi) {
  const yakin = 10 * DAKIKA;
  return kayitlar.some(({a}) => a.enabled && planli(a, simdi - yakin, simdi + yakin).length > 0);
}

/**
 * Kartların sırası. Sonradan gelen kart sona eklenir; "ek" kartlar kullanıcı eklemedikçe gizlidir.
 * @param kartlar [{id, ek}] varsayılan sırayla  @param kayit {sira: [id…], gizli: [id…]} ya da null
 */
export function kartDuzeni(kartlar, kayit) {
  const hepsi = new Set(kartlar.map(k => k.id)), sira = [...new Set(kayit?.sira || [])].filter(id => hepsi.has(id));
  const gizli = [...new Set(kayit?.gizli || [])].filter(id => hepsi.has(id) && !sira.includes(id));
  for (const {id, ek} of kartlar) if (!sira.includes(id) && !gizli.includes(id)) (ek ? gizli : sira).push(id);
  return {sira, gizli};
}
/** Kartı verilen sıraya koyar, gizliyse gösterir. @param yer yoksa gizler */
export function kartKoy({sira, gizli}, id, yer) {
  const y = {sira: sira.filter(x => x !== id), gizli: gizli.filter(x => x !== id)};
  if (yer === undefined) y.gizli.push(id);
  else y.sira.splice(yer, 0, id);
  return y;
}

// Yaklaşan tarihler (Expiry.java, Vaccine.java). Gün "2026-12-28" metnidir.

export const gunMu = s => typeof s === 'string' && /^\d{4}-\d\d-\d\d$/.test(s) && !Number.isNaN(Date.parse(s)) && gunMetni(gunNo(s)) === s;
/** Kaç gün kala haber verilir; büyükten küçüğe. */
const KUTU_GUN = [30, 7, -1], BELGE_GUN = [21, 7, 1], ASI_GUN = [14, 3, 0];
/** Süresi biten belge ve günü geçen aşı bu kadar gün sonra artık görünmez. */
const UNUT = 30;
const kalanGun = (gun, simdi) => gunNo(gun) - gununNo(simdi);
const tarihMetni = (gun, simdi, sinir, on, gecti) => {
  const n = kalanGun(gun, simdi);
  return n < 0 ? `${gecti}: ${tarih(gun)}` : `${on}: ${tarih(gun)}${n === 0 ? ', bugün' : n <= sinir ? `, ${n} gün kaldı` : ''}`;
};
export const kutuTarihi = (gun, simdi) => tarihMetni(gun, simdi, KUTU_GUN[0], 'Son kullanma', 'Son kullanma tarihi geçti');
export const belgeTarihi = (gun, simdi) => tarihMetni(gun, simdi, BELGE_GUN[0], 'Bitiş', 'Süresi bitti');
export const asiTarihi = (gun, simdi) => tarihMetni(gun, simdi, ASI_GUN[0], 'Sonraki doz', 'Günü geçti');
export const kutuYakin = (gun, simdi) => kalanGun(gun, simdi) <= KUTU_GUN[0];

/** Sonraki dozu beklenen aşılar, en yakını önce. Aynı aşı daha sonra yapıldıysa eski kaydın beklediği doz tamamdır. */
export const bekleyenAsilar = asilar => asilar.filter(({o}) => o.next && !asilar.some(y => y.o.day > o.day && kucuk(y.o.name) === kucuk(o.name)))
  .sort((x, y) => x.o.next.localeCompare(y.o.next));

/** Tarihi yaklaşan ya da geçenler, en yakını önce: [{tur, key, ad, gun, metin, gecti, esik}]. `esik` geçilen son haber verme sınırıdır. */
export function yaklasanTarihler({ilaclar, belgeler, asilar}, simdi) {
  const cikti = [], ekle = (tur, key, ad, gun, metin, gunler) => {
    const n = kalanGun(gun, simdi);
    if (n > gunler[0] || tur !== 'kutu' && n < -UNUT) return;
    cikti.push({tur, key, ad, gun, metin, gecti: n < 0, esik: gunler.filter(g => n <= g).length});
  };
  for (const {key, a} of ilaclar) if (a.enabled) for (const gun of kutuTarihleri(a)) ekle('kutu', key, a.label, gun, kutuTarihi(gun, simdi), KUTU_GUN);
  for (const {key, o} of belgeler) if (gunMu(o.until)) ekle('belge', key, belgeAdi(o), o.until, belgeTarihi(o.until, simdi), BELGE_GUN);
  for (const {key, o} of bekleyenAsilar(asilar)) ekle('asi', key, o.name + ' aşısı', o.next, asiTarihi(o.next, simdi), ASI_GUN);
  return cikti.sort((x, y) => x.gun.localeCompare(y.gun));
}
export const kutuTarihleri = a => (Array.isArray(a.expires) ? a.expires : []).filter(gunMu);

// Aynı etkin madde (Same.java). Yalnızca haber verir, doktora ya da eczacıya yönlendirir.

const maddeler = s => new Map((s || '').split(/\s*[+,;/]\s*|\s+ve\s+/i).map(p => [duz(p.trim()), p.trim()]).filter(([p]) => p.length > 2));
function ortakMadde(a, b) {
  const x = maddeler(a.substance), y = maddeler(b.substance), ortak = [...x.keys()].filter(p => y.has(p)).sort()[0];
  if (ortak) return kucuk(x.get(ortak));
  const kod = (a.atc || '').trim().toUpperCase();
  return kod.length === 7 && kod === (b.atc || '').trim().toUpperCase() ? kucuk(a.substance || b.substance || '') : null;
}
/** Kullanılan ilaçlardan etkin maddesi aynı olanlar: [{madde, adlar, kimlik}]. */
export function ayniMadde(ilaclar, simdi) {
  const kullanilan = ilaclar.filter(({a}) => a.enabled && (a.asNeeded || !a.end || gunNo(a.end) >= gununNo(simdi))), cikti = new Map();
  for (const i of kullanilan) {
    const es = kullanilan.map(j => [j, j === i ? null : ortakMadde(i.a, j.a)]).filter(([, m]) => m !== null);
    if (!es.length) continue;
    const hepsi = [i, ...es.map(([j]) => j)], kimlik = hepsi.map(x => x.key).sort().join(' ');
    if (!cikti.has(kimlik)) cikti.set(kimlik, {madde: es[0][1], kimlik, adlar: hepsi.map(x => x.a.label).join(', ').replace(/, ([^,]*)$/, ' ve $1')});
  }
  return [...cikti.values()];
}

// Doktora sorulacaklar, tahlil değerleri, uyku, yeni ilaç takibi

/** Yazılış sırasıyla; randevusu silinmiş soru sıradaki randevuyu bekler (visit ""). */
export const sorulari = ({sorular, randevular}, visit) => [...sorular.values()].filter(({o}) => (randevular.has(o.visit) ? o.visit : '') === visit).sort((x, y) => x.o.at - y.o.at);

export const TAHLILLER = [['hba1c', 'HbA1c', '%'], ['glucose', 'Açlık şekeri', 'mg/dL'], ['cholesterol', 'Total kolesterol', 'mg/dL'], ['ldl', 'LDL kolesterol', 'mg/dL'], ['hdl', 'HDL kolesterol', 'mg/dL'],
  ['triglyceride', 'Trigliserit', 'mg/dL'], ['creatinine', 'Kreatinin', 'mg/dL'], ['urea', 'Üre', 'mg/dL'], ['alt', 'ALT', 'U/L'], ['ast', 'AST', 'U/L'], ['tsh', 'TSH', 'mU/L'], ['hemoglobin', 'Hemoglobin', 'g/dL'],
  ['ferritin', 'Ferritin', 'ng/mL'], ['b12', 'B12 vitamini', 'pg/mL'], ['vitamin_d', 'D vitamini', 'ng/mL'], ['crp', 'CRP', 'mg/L'], ['inr', 'INR', '']];
/** Aynı grafikte durabilenlerin ortak anahtarı; birimi farklı olan ayrı durur. */
export const tahlilAnahtari = o => `${o.test || '?' + kucuk(o.name.trim())}|${kucuk((o.unit || '').trim())}`;
/** anahtar → sonuçlar (en yenisi önce); hazır türler listedeki sırayla, sonra eklenenler. */
export function tahlilGruplari(degerler) {
  const g = Map.groupBy([...degerler].sort((x, y) => y.o.day.localeCompare(x.o.day) || y.u - x.u), x => tahlilAnahtari(x.o));
  const sira = ([, l]) => { const i = TAHLILLER.findIndex(([t]) => t === l[0].o.test); return i < 0 ? TAHLILLER.length : i; };
  return new Map([...g].sort((x, y) => sira(x) - sira(y)));
}
/** Kâğıttaki gibi, basamak yuvarlanmadan. */
export const tahlilSayisi = v => (Number.isInteger(v) ? String(v) : v.toFixed(8).replace(/0+$/, '')).replace('.', ',');
export const tahlilMetni = o => tahlilSayisi(o.value) + (o.unit ? ' ' + o.unit : '');
/** @return sayı; yazılan okunamıyorsa -1 */
export const tahlilOku = s => /^\d{1,7}([.,]\d{1,4})?$/.test(s.trim()) ? Number(s.trim().replace(',', '.')) : -1;

export const uykuDakikasi = o => Math.floor((o.wake - o.bed) / DAKIKA);
export const sureMetni = dk => [Math.floor(dk / 60) && `${Math.floor(dk / 60)} sa`, (dk % 60 || dk < 60) && `${dk % 60} dk`].filter(Boolean).join(' ');
export const uykuSaatleri = o => `${anSaati(o.bed)} - ${anSaati(o.wake)}`;
/** Yatış saati kalkıştan önce değilse bir önceki akşamdır. */
export const uykuYap = (gun, yatis, kalkis) => ({bed: anOf(gunNo(gun) - (yatis < kalkis ? 0 : 1), yatis), wake: anOf(gunNo(gun), kalkis)});
/** Bugün dahil son günlerin gecesi, ortalama süresi ve ortalama saatleri. Saat bir çemberdir: 23.30 ile 00.30'un ortası gece yarısıdır. */
export function uykuOrtalamasi(uykular, simdi, gunSayisi) {
  const bugun = gununNo(simdi), geceler = [...uykular].filter(([g]) => gunNo(g) > bugun - gunSayisi && gunNo(g) <= bugun).map(([, x]) => x.o);
  if (!geceler.length) return {gece: 0};
  const usul = ad => {
    let x = 0, y = 0;
    for (const o of geceler) {
      const t = new Date(o[ad]), aci = (t.getHours() * 60 + t.getMinutes()) / 1440 * 2 * Math.PI;
      x += Math.cos(aci);
      y += Math.sin(aci);
    }
    return saat((Math.round(Math.atan2(y, x) / (2 * Math.PI) * 1440) + 1440) % 1440);
  };
  return {gece: geceler.length, dakika: Math.round(geceler.reduce((t, o) => t + uykuDakikasi(o), 0) / geceler.length), saatler: `${usul('bed')} - ${usul('wake')}`};
}

/** "3 gün iyi, 1 gün şikâyet"; soruyu yalnızca ilacın sahibinin telefonu sorar. */
export function takipOzeti(o) {
  const c = Object.values(o.days || {}), iyi = c.filter(x => x === 'good').length, kotu = c.length - iyi;
  return [iyi && `${iyi} gün iyi`, kotu && `${kotu} gün şikâyet`].filter(Boolean).join(', ') || 'Henüz cevap yok';
}

// "Tüm zamanlar" (Trend.java): 60 güne kadar gün gün, 60 haftaya kadar haftalık, sonrası aylık ortalama

const EN_COK_BOLME = 60;
export function bolmeTuru(ilk, son) {
  const n = son - ilk + 1;
  return n <= EN_COK_BOLME ? 'gun' : n <= EN_COK_BOLME * 7 ? 'hafta' : 'ay';
}
const bolmeBasi = (tur, no) => tur === 'gun' ? no : tur === 'hafta' ? no - haftaninGunu(no) : gunNo(gunMetni(no).slice(0, 8) + '01');
const bolmeSonrasi = (tur, no) => tur === 'gun' ? no + 1 : tur === 'hafta' ? no + 7 : bolmeBasi('ay', no + 31);
/** @param degerler [[gün no, sayı], …]  @return [{no, son, ort, az, cok, kac}] eskiden yeniye; kaydı olmayan bölmede kac 0 */
export function bolumle(degerler, simdi) {
  if (!degerler.length) return {tur: 'gun', bolmeler: []};
  const bugun = gunOf(simdi), ilk = Math.min(...degerler.map(([g]) => g)), tur = bolmeTuru(ilk, bugun), bul = new Map(), bolmeler = [];
  for (let no = bolmeBasi(tur, ilk); no <= bugun; no = bolmeSonrasi(tur, no)) {
    const b = {no, son: bolmeSonrasi(tur, no) - 1, ort: 0, az: Infinity, cok: -Infinity, kac: 0, toplam: 0};
    bolmeler.push(b);
    bul.set(no, b);
  }
  for (const [g, v] of degerler) {
    const b = bul.get(bolmeBasi(tur, g));
    if (!b) continue;
    b.kac++;
    b.toplam += v;
    b.ort = b.toplam / b.kac;
    b.az = Math.min(b.az, v);
    b.cok = Math.max(b.cok, v);
  }
  return {tur, bolmeler};
}
export function bolmeAdi(tur, b, simdi) {
  const t = new Date(b.no * GUN);
  return tur === 'gun' ? yazilanGun(b.no, simdi) : tur === 'ay' ? ayAdi(t.getUTCFullYear(), t.getUTCMonth()) : `${kisaTarih(b.no)} - ${kisaTarih(b.son)}`;
}

// Erteleme

export const EN_UZUN_ERTELEME = 180;
/** Bildirimdeki seçenekler, en çok beş (Windows'un sınırı); alarmın kendi süresi hep içindedir. */
export function ertelemeSureleri(kendi) {
  const s = [5, 10, 15, 30, 60];
  if (!s.includes(kendi)) s[s.reduce((en, x, i) => Math.abs(x - kendi) < Math.abs(s[en] - kendi) ? i : en, 0)] = kendi;
  return s;
}
export const ertelemeAdi = dk => (dk % 60 ? `${dk} dakika` : `${dk / 60} saat`) + ' sonra';

// Metinler

export const GUNLER = ['Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt', 'Paz'];
const AYLAR = ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'];
export const ayAdi = (y, ay) => `${AYLAR[ay]} ${y}`;
/** "31 Mart 2027". @param gun "2027-03-31" */
export const tarih = gun => { const [y, a, g] = gun.split('-').map(Number); return `${g} ${AYLAR[a - 1]} ${y}`; };
const kisaTarih = no => { const t = new Date(no * GUN); return `${t.getUTCDate()} ${AYLAR[t.getUTCMonth()].slice(0, 3)} ${t.getUTCFullYear()}`; };

export const saat = dakika => `${iki(Math.floor(dakika / 60))}:${iki(dakika % 60)}`;
export const anSaati = an => {
  const t = new Date(an);
  return `${iki(t.getHours())}:${iki(t.getMinutes())}`;
};
/** @param bugun "Bugün" denecek gün; verilmezse takvimdeki */
export function gunAdi(no, simdi, bugun = gununNo(simdi)) {
  if (no === bugun) return 'Bugün';
  if (no === bugun + 1) return 'Yarın';
  if (no === bugun - 1) return 'Dün';
  const t = new Date(no * GUN), ad = `${t.getUTCDate()} ${AYLAR[t.getUTCMonth()]}`;
  const ayniYil = t.getUTCFullYear() === new Date(simdi).getFullYear();
  return ayniYil || (no > bugun && no < bugun + 180) ? `${ad} ${GUNLER[haftaninGunu(no)]}` : `${ad} ${t.getUTCFullYear()}`;
}
/** Dozun, suyun, adımın yazıldığı günün adı. */
export const yazilanGun = (no, simdi) => gunAdi(no, simdi, gunOf(simdi));
export const gunSaat = (an, simdi) => `${gunAdi(gununNo(an), simdi)} ${anSaati(an)}`;

export function kalan(simdi, an) {
  const dk = Math.ceil((an - simdi) / DAKIKA);
  const g = Math.floor(dk / 1440), s = Math.floor(dk / 60) % 24, d = dk % 60;
  return [g && `${g} gün`, s && `${s} saat`, !g && d && `${d} dakika`, 'sonra'].filter(Boolean).join(' ');
}

export function siklik(a) {
  if (a.asNeeded) return 'Gerektiğinde';
  if (a.once) return 'Bir kez';
  if (a.days === 127) return 'Her gün';
  if (a.days) return GUNLER.filter((_, i) => a.days >> i & 1).join(', ');
  return a.everyDays === 1 ? 'Her gün' : `Her ${a.everyDays} günde bir`;
}

export const binli = n => n.toLocaleString('tr-TR');
export const sayi = d => String(Math.round(d * 100) / 100).replace('.', ',');
/** Sayı metnini okur; geçersizse -1. */
export function sayiOku(s) {
  const t = String(s).trim().replace(',', '.');
  const d = t === '' ? NaN : Number(t);
  return d >= 0 && d < 100_000 ? d : -1;
}

export function durum(a, simdi) {
  if (a.asNeeded) return '';
  if (!a.enabled) return 'Kapalı';
  const an = sonraki(a, simdi);
  if (an === null) return a.once ? 'Zamanı geçti' : `Bitti, son gün: ${gunAdi(gunNo(a.end), simdi)}`;
  return `Sıradaki: ${gunAdi(gununNo(an), simdi)}${saatler(a).length > 1 || a.medicine ? ' ' + anSaati(an) : ''}, ${kalan(simdi, an)}`;
}

export const notBasligi = n => n.title.trim() || n.body.trim().split('\n', 1)[0] || 'Not';
export const kucuk = s => s.toLocaleLowerCase('tr');
const DUZ = {ç: 'c', ğ: 'g', ı: 'i', ö: 'o', ş: 's', ü: 'u', â: 'a', î: 'i', û: 'u'};
/** Aramada Türkçe harfler ve büyük küçük harf fark etmesin. */
export const duz = s => kucuk(s).replace(/[çğıöşüâîû]/g, c => DUZ[c]);
export const guvenliDosya = ad => /^[\w-]+\.(jpg|png|m4a)$/.test(ad);

/** Aynı anda hatırlatılan ilaçların başlığı: grup adı ya da ilaç adları. */
export function baslik(ilaclar) {
  if (ilaclar.length === 1) return ilaclar[0].label;
  const grup = ilaclar[0].group;
  return grup && ilaclar.every(a => a.group === grup) ? grup : ilaclar.map(a => a.label).join(', ');
}

// Not metnindeki listeler (Lists.java)

const MADDE = /^(\d{1,4}\.|[•–★☐☑]) /;
const satirBasi = (t, i) => i <= 0 ? 0 : t.lastIndexOf('\n', i - 1) + 1;
const satirSonu = (t, i) => { const s = t.indexOf('\n', i); return s < 0 ? t.length : s; };
const isaretOf = satir => {
  const m = MADDE.exec(satir);
  return !m ? '' : /^\d/.test(m[1]) ? '1.' : m[1] === '☑' ? '☐' : m[1];
};

/** Seçili satırları listeye çevirir ya da hepsi o türdense düz yazıya döndürür. */
export function listeYap(metin, bas, son, isaret) {
  const b = satirBasi(metin, bas), s = satirSonu(metin, son);
  const satirlar = metin.slice(b, s).split('\n');
  const kaldir = satirlar.every(x => isaretOf(x) === isaret);
  let no = 0;
  const yeni = satirlar.map(x => {
    const duz = x.replace(MADDE, '');
    if (kaldir || (satirlar.length > 1 && !duz)) return duz;
    return `${isaret === '1.' ? ++no + '.' : isaret} ${duz}`;
  }).join('\n');
  return {metin: metin.slice(0, b) + yeni + metin.slice(s), imlec: b + yeni.length};
}

/** Enter'a basılınca listeyi sürdürür, boş maddede bitirir; liste değilse null. */
export function listeEnter(metin, imlec) {
  const b = satirBasi(metin, imlec), satir = metin.slice(b, imlec), m = MADDE.exec(satir);
  if (!m) return null;
  if (m[0].length === satir.length && imlec === satirSonu(metin, imlec)) {
    return {metin: metin.slice(0, b) + metin.slice(imlec), imlec: b};
  }
  const no = parseInt(m[1], 10);
  const ek = '\n' + (no >= 0 ? `${no + 1}.` : m[1] === '☑' ? '☐' : m[1]) + ' ';
  return {metin: metin.slice(0, imlec) + ek + metin.slice(imlec), imlec: imlec + ek.length};
}

/** Tıklanan yer bir kutucuksa işaretini değiştirir; değilse null. */
export function kutuDegistir(metin, imlec) {
  const b = satirBasi(metin, imlec);
  if (imlec > b + 1 || !/^[☐☑] /.test(metin.slice(b, b + 2))) return null;
  return {metin: metin.slice(0, b) + (metin[b] === '☐' ? '☑' : '☐') + metin.slice(b + 1), imlec};
}

/** Bildirim gösterilecek ya da gösterilmiş duran çalmalar. Dönen `yeni` olanlar henüz geç kalmamıştır. */
export function bildirimler({alarmlar, cevaplar, ilaclar, dozlar: kayitlar}, simdi) {
  const cikti = [];
  for (const {key, a, u} of alarmlar) {
    if (!a.enabled) continue;
    const c = cevaplar.get(key);
    let at = planli(a, simdi - SAAT, simdi).pop();
    // Ertelenen çalış, ilk saatinden çok sonra da yeniden çalar.
    if (at === undefined && c?.until && simdi - c.until <= SAAT && c.at >= u) at = c.at;
    if (at === undefined || at < u || at <= (a.skipUntil || 0)) continue;
    let an = at;
    if (c && c.at >= at) {
      if (!c.until || c.until > simdi) continue;
      an = c.until;
    }
    cikti.push({tur: 'alarm', id: `a_${key}_${at}`, an, at, key, a, yeni: simdi - an <= 10 * DAKIKA});
  }
  const sirada = [];
  for (const {key, a, u} of ilaclar) {
    if (!a.enabled || a.asNeeded) continue;
    const at = planli(a, simdi - DOZ_OMRU, simdi).pop();
    if (at === undefined || at <= (a.skipUntil || 0)) continue;
    const d = kayitlar.get(dozId(key, at));
    if (!d && at < u) continue;
    if (d && (d.silindi || d.status !== BEKLIYOR || d.until > simdi + DAKIKA)) continue;
    sirada.push({key, at, a, an: d && d.until ? d.until : at});
  }
  // Telefon birlikte ertelenen ilaçlara birkaç milisaniye farklı an yazmış olabilir: bir dakika içindekiler tek bildirimdir.
  let g = null;
  for (const ilac of sirada.sort((x, y) => x.an - y.an)) {
    const {an} = ilac;
    if (!g || an - g.an >= DAKIKA) {
      if (an > simdi) break;
      g = {tur: 'ilac', id: `m_${Math.floor(an / DAKIKA)}`, an, ilaclar: [], yeni: simdi - an <= 2 * SAAT};
      cikti.push(g);
    }
    g.ilaclar.push(ilac);
  }
  return cikti;
}
