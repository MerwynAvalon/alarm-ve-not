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

export function yeniAlarm(ilac, simdi = Date.now()) {
  const ortak = {
    hour: ilac ? 8 : 7, minute: ilac ? 0 : 30, everyDays: ilac ? 1 : 2, start: gunMetni(gununNo(simdi)), label: '',
    vibrate: true, enabled: true, medicine: ilac, moreTimes: [], dose: '', photo: '', notifyOnly: false, end: '',
    group: '', nag: true, perDose: 1, warnDays: 5, shape: 0, tint: 0, voice: '',
    days: 0, skipUntil: 0, snoozeMinutes: 10, rising: true, asNeeded: false, minHours: 0,
  };
  return ilac ? ortak : {...ortak, once: false};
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
  const kalan = Math.floor(adet.stock / a.perDose + 1e-9);
  let t = sonraki(a, simdi);
  for (let i = 0; i < Math.min(kalan, 2000) && t !== null; i++) t = duzenliSonraki(a, t);
  return t;
}

const yetmez = (a, adet) => adet.stock < a.perDose - 1e-9;

export function bitiyorMu(a, adet, simdi) {
  if (adet.stock < 0) return false;
  if (a.asNeeded) return yetmez(a, adet);
  const an = biterAn(a, adet, simdi);
  if (an === null) return false;
  return yetmez(a, adet) || gununNo(an) - gununNo(simdi) <= a.warnDays;
}

export function kutuMetni(a, adet, simdi) {
  if (adet.stock < 0) return '';
  const an = biterAn(a, adet, simdi);
  if (yetmez(a, adet) && (an !== null || a.asNeeded)) {
    return adet.stock > 0 ? `Bir doza yetmiyor, ${sayi(adet.stock)} adet kaldı` : 'Kutu bitti';
  }
  const s = `${sayi(adet.stock)} adet kaldı`;
  return an === null || !a.enabled ? s : `${s}, yeni kutu gerekli: ${gunAdi(gununNo(an), simdi)}`;
}

/** Dozu işaretler ve kutudaki adedi günceller; yeni doz ile yeni adedi verir. */
export function isaretle(doz, a, adet, alindi, alindigiAn) {
  const d = {...doz, status: alindi ? ALINDI : ALINMADI, takenAt: alindi ? alindigiAn : 0, until: 0};
  const n = {...adet};
  if (alindi && alindigiAn > 0) n.lastTaken = Math.max(n.lastTaken || 0, alindigiAn);
  if (alindi && doz.status !== ALINDI) {
    d.used = 0;
    if (a && n.stock >= 0) {
      d.used = Math.min(n.stock, a.perDose);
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

// Metinler

export const GUNLER = ['Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt', 'Paz'];
const AYLAR = ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'];
export const ayAdi = (y, ay) => `${AYLAR[ay]} ${y}`;

export const saat = dakika => `${iki(Math.floor(dakika / 60))}:${iki(dakika % 60)}`;
export const anSaati = an => {
  const t = new Date(an);
  return `${iki(t.getHours())}:${iki(t.getMinutes())}`;
};
export function gunAdi(no, simdi) {
  const bugun = gununNo(simdi);
  if (no === bugun) return 'Bugün';
  if (no === bugun + 1) return 'Yarın';
  if (no === bugun - 1) return 'Dün';
  const t = new Date(no * GUN), ad = `${t.getUTCDate()} ${AYLAR[t.getUTCMonth()]}`;
  const ayniYil = t.getUTCFullYear() === new Date(simdi).getFullYear();
  return ayniYil || (no > bugun && no < bugun + 180) ? `${ad} ${GUNLER[haftaninGunu(no)]}` : `${ad} ${t.getUTCFullYear()}`;
}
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
    const at = planli(a, simdi - SAAT, simdi).pop();
    if (at === undefined || at < u || at <= (a.skipUntil || 0)) continue;
    const c = cevaplar.get(key);
    let an = at;
    if (c && c.at >= at) {
      if (!c.until || c.until > simdi) continue;
      an = c.until;
    }
    cikti.push({tur: 'alarm', id: `a_${key}_${at}`, an, at, key, a, yeni: simdi - an <= 10 * DAKIKA});
  }
  const gruplar = new Map();
  for (const {key, a, u} of ilaclar) {
    if (!a.enabled || a.asNeeded) continue;
    const at = planli(a, simdi - DOZ_OMRU, simdi).pop();
    if (at === undefined || at <= (a.skipUntil || 0)) continue;
    const d = kayitlar.get(dozId(key, at));
    if (!d && at < u) continue;
    if (d && (d.silindi || d.status !== BEKLIYOR || d.until > simdi)) continue;
    const an = d && d.until ? d.until : at;
    const g = gruplar.get(an) || {tur: 'ilac', id: `m_${an}`, an, ilaclar: [], yeni: simdi - an <= 2 * SAAT};
    g.ilaclar.push({key, at, a});
    gruplar.set(an, g);
  }
  return [...cikti, ...gruplar.values()];
}
