// Alınma saatleri (Timing.java), yakın takibi (Watch.java, Morning.java) ve doktor özeti (Report.java). Ekran ve ağ bilmez.
import * as M from './model.js';

export const GUNLER = 30;
/** Vaktinden sonra bu kadar içinde alınan doz zamanında sayılır. */
export const ZAMANINDA = 30;

const kisaSure = dk => dk < 60 ? `${dk} dk` : `${Math.floor(dk / 60)} sa${dk % 60 ? ` ${dk % 60} dk` : ''}`;
export {kisaSure};

/** Son 30 günde dozların ne zaman alındığı; yalnız durumu anlatır. @param key yalnız bu ilaç, hepsi için boş */
export function alinma(k, simdi, key) {
  const bas = M.gunBasindan(M.gunOf(simdi) - GUNLER + 1), kacan = new Map();
  const dozlar = M.dozlar([], k.dozlar, bas - 1, simdi, simdi).filter(d => !d.skip && d.status !== M.BEKLIYOR && k.ilaclar.has(d.key) && !k.ilaclar.get(d.key).a.asNeeded && (!key || d.key === key));
  let zamaninda = 0, gec = 0, alinmadi = 0, belirsiz = 0, toplam = 0;
  for (const d of dozlar) {
    if (d.status !== M.ALINDI) {
      alinmadi++;
      kacan.set(M.anSaati(d.at), (kacan.get(M.anSaati(d.at)) || 0) + 1);
    } else if (!d.takenAt) belirsiz++;
    else {
      toplam += Math.max(0, d.takenAt - d.at);
      if (d.takenAt - d.at <= ZAMANINDA * M.DAKIKA) zamaninda++;
      else gec++;
    }
  }
  const sayilan = zamaninda + gec + alinmadi, enCok = [...kacan].filter(([, n]) => n >= 2).sort((x, y) => y[1] - x[1] || x[0].localeCompare(y[0]))[0];
  const yuzde = sayilan ? Math.round(100 * zamaninda / sayilan) : -1, gecikme = zamaninda + gec ? Math.round(toplam / M.DAKIKA / (zamaninda + gec)) : -1;
  return {dozlar, zamaninda, gec, alinmadi, belirsiz, sayilan, yuzde, gecikme, kacan: enCok?.[0] || '',
    satir: yuzde < 0 ? '' : `Zamanında alınan: %${yuzde} (${zamaninda}/${sayilan})${gecikme >= 0 ? `, ortalama gecikme ${kisaSure(gecikme)}` : ''}${enCok ? `, en çok kaçan saat ${enCok[0]} (${enCok[1]} kez)` : ''}`};
}

/** Dozun gününün başından beri geçen dakika; gece yarısından sonrası aynı günün devamıdır. */
export const gunDakikasi = (gun, an) => Math.floor((an - M.gunBasindan(gun)) / M.DAKIKA);

/** Seçilen saatin, dozun vaktinden en çok üç saat önceki ya da sonraki 21 saat içindeki anı. */
export function alinmaAni(planlanan, dakika) {
  let gun = M.gununNo(planlanan) - 1, an;
  do an = M.anOf(gun++, dakika); while (an < planlanan - 3 * M.SAAT);
  return an;
}

export function dozAnlat(d, simdi) {
  const bas = `${M.gunSaat(d.at, simdi)} dozu: `, gec = Math.floor((d.takenAt - d.at) / M.DAKIKA);
  return bas + (d.status !== M.ALINDI ? 'alınmadı' : !d.takenAt ? 'alındı, saati bilinmiyor' : `saat ${M.anSaati(d.takenAt)}${gec > 0 ? `, ${kisaSure(gec)} geç` : ''}`);
}

// Yakın takibi. Her iş {acik: [kimlik…], baslik, satirlar} verir; aynı kimlikler bir daha haber verilmez.

export const BEKLEMELER = [30, 60, 120, 180];
const ESKI = 12 * M.SAAT;

/** Vakti `bekle` dakika geçtiği hâlde alınmayan dozlar. */
export function kacanDozlar(k, ad, simdi, bekle) {
  const acik = [], satirlar = [];
  for (const {key, a, u} of k.ilaclar.values()) {
    if (!a.enabled || a.asNeeded) continue;
    for (const at of M.planli(a, simdi - ESKI, simdi - bekle * M.DAKIKA)) {
      const d = k.dozlar.get(M.dozId(key, at));
      if (d?.silindi || at <= (a.skipUntil || 0) || !d && at < u || d && (d.status === M.ALINDI || d.skip || d.status === M.BEKLIYOR && d.until > simdi)) continue;
      acik.push(`${key}_${at}`);
      satirlar.push([at, `${M.anSaati(at)}  ${a.label}${!d ? ': telefonundan haber alınamadı' : d.status === M.ALINMADI ? ': almadığını işaretledi' : ''}`]);
    }
  }
  return {acik, baslik: ad + (acik.length === 1 ? ': ilaç alınmadı' : `: ${acik.length} doz alınmadı`), satirlar: satirlar.sort((x, y) => x[0] - y[0]).map(([, s]) => s)};
}

/** 0 yeterli, 1 azaldı, 2 son günler, 3 bitti. */
export function stokSeviyesi(a, adet, simdi) {
  if (adet.stock < 0) return 0;
  if (a.asNeeded) return adet.stock < a.perDose - 1e-9 ? 3 : adet.stock < a.perDose * 4 - 1e-9 ? 1 : 0;
  if (!M.bitiyorMu(a, adet, simdi)) return 0;
  if (M.kutuMetni(a, adet, simdi).search(/^(Kutu bitti|Bir doza)/) === 0) return 3;
  return M.gununNo(M.biterAn(a, adet, simdi)) - M.gununNo(simdi) <= 2 ? 2 : 1;
}
export function bitenIlaclar(k, ad, simdi) {
  const acik = [], biten = [];
  for (const {key, a, adet} of k.ilaclar.values()) {
    const seviye = a.enabled ? stokSeviyesi(a, adet, simdi) : 0;
    for (let i = 1; i <= seviye; i++) acik.push(`${key}_${i}`);
    if (seviye) biten.push([a.label, M.kutuMetni(a, adet, simdi)]);
  }
  return {acik, baslik: `${ad}: ${biten.length === 1 ? biten[0][0] + ' bitiyor' : biten.length + ' ilaç bitiyor'}`, satirlar: biten.map(([isim, s]) => biten.length === 1 ? s : `${isim}: ${s}`)};
}

/** Girilen hedefin dışındaki ve hatırlatıldığı hâlde bir saat içinde gelmeyen ölçümler. */
export function olcumUyarilari(k, ad, simdi) {
  const acik = [], satirlar = [];
  for (const tur of [M.TANSIYON, M.SEKER]) {
    const hepsi = [...k.olcumler.values()].filter(x => x.o.kind === tur);
    for (const {key, o} of hepsi) {
      if (o.at < simdi - ESKI || !M.hedefDisi(k.plan, o)) continue;
      acik.push(key);
      satirlar.push(`${M.OLCUM_ADI[tur]} ${M.olcumSayisi(o)}, hedefin dışında (${M.gunSaat(o.at, simdi)})`);
    }
    const r = k.plan['remind_' + tur], saatler = (Array.isArray(r?.times) ? r.times : []).filter(dk => dk >= 0 && dk < 1440).sort((x, y) => x - y);
    if (!saatler.length || !M.gunMu(r.start)) continue;
    const a = {hour: Math.floor(saatler[0] / 60), minute: saatler[0] % 60, moreTimes: saatler.slice(1), everyDays: Math.max(1, r.every || 1), start: r.start, end: '', days: 0};
    const at = M.planli(a, Math.max(simdi - ESKI, k.planU || 0), simdi - M.SAAT).pop();
    if (at === undefined || hepsi.some(x => x.o.at >= at - 2 * M.SAAT)) continue;
    acik.push(`${tur}_${at}`);
    satirlar.push(`${M.OLCUM_ADI[tur]} ölçümü gelmedi (${M.gunSaat(at, simdi)})`);
  }
  return {acik, baslik: ad + ': ölçüm uyarısı', satirlar};
}

/** Dünün raporu; dozu yoksa null. Önce alınmayanlar, sonra kaydı gelmeyenler, en sonda alınanlar. */
export function sabahRaporu(k, ad, simdi) {
  const dun = M.gunOf(simdi) - 1, ilaclar = [...k.ilaclar.values()];
  const liste = M.dozlar(ilaclar, k.dozlar, M.gunBasindan(dun) - 1, M.gunBasindan(dun + 1) - 1, simdi, {yakin: true}).filter(d => k.ilaclar.has(d.key) && !k.ilaclar.get(d.key).a.asNeeded && !d.skip);
  if (!liste.length) return null;
  const bolum = (isim, ...durumlar) => {
    const saatler = Map.groupBy(liste.filter(d => durumlar.includes(d.status)), d => M.anSaati(d.at));
    return saatler.size > 0 && `${isim}: ${[...saatler].map(([s, l]) => `${s} ${l.map(d => d.name).join(', ')}`).join('; ')}`;
  };
  const alinan = liste.filter(d => d.status === M.ALINDI).length;
  return {baslik: `${ad}, dün: ${alinan === liste.length ? 'hepsi alındı' : `${alinan} / ${liste.length} doz alındı`}`,
    satirlar: [bolum('Alınmadı', M.KACIRILDI, M.ALINMADI), bolum('Kayıt gelmedi', M.KAYIT_GELMEDI, M.BEKLIYOR), bolum('Alındı', M.ALINDI)].filter(Boolean)};
}

// Doktor özeti

/** Tek sayfaya sığacak bölümler: [{baslik, satirlar, enAz, atilan}]. @param kart acil durum kartı; yakınınki bilinmez */
export function doktorOzeti(k, kart, simdi) {
  const bas = M.gunBasindan(M.gunOf(simdi) - GUNLER + 1), duz = s => String(s).replace(/\s*\n\s*/g, ' ').trim(), bolumler = [];
  const bolum = (baslik, enAz, satirlar) => { if (satirlar.length) bolumler.push({baslik, enAz, satirlar, atilan: 0}); };
  const gun = g => M.tarih(g), anGunu = an => gun(M.gunMetni(M.gunOf(an)));
  bolum('Bilgiler', 3, [['allergies', 'Alerji'], ['illnesses', 'Hastalıklar'], ['blood', 'Kan grubu']].filter(([a]) => kart?.[a]).map(([a, ad]) => `${ad}: ${duz(kart[a])}`));

  const sirali = [...k.ilaclar.values()].sort((x, y) => Number(x.a.asNeeded) - Number(y.a.asNeeded) || M.saatler(x.a)[0] - M.saatler(y.a)[0] || x.a.label.localeCompare(y.a.label, 'tr'));
  const ilaclar = [], tum = alinma(k, simdi);
  for (const {key, a} of sirali) {
    if (!a.enabled || !a.asNeeded && M.sonraki(a, simdi) === null) continue;
    const doz = M.dozMetni(a), t = alinma(k, simdi, key);
    ilaclar.push(`•  ${a.label}${doz ? ', ' + doz : ''}. ${M.siklik(a)}${a.asNeeded ? '' : `, saat ${M.saatler(a).map(M.saat).join(', ')}`}${a.end && !a.asNeeded ? `, son gün ${gun(a.end)}` : ''}${
      t.dozlar.length ? `. ${t.dozlar.length} dozdan ${t.dozlar.length - t.alinmadi} tanesi alındı` : ''}`);
  }
  bolum('Kullandığı ilaçlar', 100, ilaclar.length ? ilaclar : ['Kayıtlı ilaç yok.']);
  const alinan = tum.dozlar.length - tum.alinmadi;
  bolum('Alınma düzeni', 1, [tum.dozlar.length && `Toplam ${tum.dozlar.length} dozdan ${alinan} tanesi alındı (%${Math.round(100 * alinan / tum.dozlar.length)})`, tum.satir].filter(Boolean));

  const olcum = tur => [...k.olcumler.values()].map(x => x.o).filter(o => o.kind === tur && o.at >= bas && o.at <= simdi).sort((x, y) => y.at - x.at);
  const uc = (l, f) => [l.reduce((x, y) => f(y) < f(x) ? y : x), l.reduce((x, y) => f(y) > f(x) ? y : x)].map(M.olcumSayisi), satirlar = [];
  const bp = olcum(M.TANSIYON), seker = olcum(M.SEKER), kilo = olcum(M.KILO);
  if (bp.length) { const [az, cok] = uc(bp, o => o.high); satirlar.push(`Tansiyon: ortalama ${M.ortalama(bp)}, en düşük ${az}, en yüksek ${cok} (${bp.length} ölçüm)`); }
  for (const [v, ad] of M.OGUNLER) {
    const l = seker.filter(o => o.meal === v);
    if (!l.length) continue;
    const [az, cok] = uc(l, o => o.value);
    satirlar.push(`Şeker, ${M.kucuk(ad)}: ortalama ${M.ortalama(l)} mg/dL${az === cok ? '' : `, en düşük ${az}, en yüksek ${cok}`} (${l.length} ölçüm)`);
  }
  if (kilo.length) satirlar.push(`Kilo: ${M.olcumSayisi(kilo[0])} kg${kilo.length > 1 ? `, ${anGunu(kilo.at(-1).at)} günü ${M.olcumSayisi(kilo.at(-1))} kg` : ''}`);
  bolum('Ölçümler', 3, satirlar);
  bolum('Son tahlil değerleri', 3, [...M.tahlilGruplari(k.degerler.values()).values()].map(l => `${l[0].o.name}: ${M.tahlilMetni(l[0].o)} (${gun(l[0].o.day)})${l[1] ? `, önceki ${M.tahlilSayisi(l[1].o.value)}` : ''}`));
  const belirtiler = Map.groupBy([...k.belirtiler.values()].map(x => x.o).filter(o => o.at >= bas && o.at <= simdi).sort((x, y) => y.at - x.at), o => duz(o.text));
  bolum('Belirtiler', 2, [...belirtiler].map(([ad, l]) => `•  ${ad}: ${l.length} kez, son ${anGunu(l[0].at)} (${M.kucuk(M.siddetAdi(l[0].level))})`));
  const siradaki = [...k.randevular.values()].filter(x => x.r.at > simdi).sort((x, y) => x.r.at - y.r.at)[0];
  bolum('Doktora sorulacaklar', 2, [...(siradaki ? M.sorulari(k, siradaki.key) : []), ...M.sorulari(k, '')].filter(x => !x.o.done).map(x => '•  ' + duz(x.o.text)));
  return bolumler;
}
/** En uzun bölümün son satırını çıkarır; ilaçlar ancak öbürleri kısalınca kısalır. @return kısaltılacak yer kaldı mı */
export function ozetiKisalt(bolumler) {
  const enUzun = f => bolumler.filter(b => f(b) > 0).sort((x, y) => f(y) - f(x))[0];
  const b = enUzun(b => b.satirlar.length - b.enAz) || enUzun(b => b.satirlar.length - 1);
  if (!b) return false;
  b.satirlar.pop();
  b.atilan++;
  return true;
}

/** "Parol 500 mg film tablet" yerine "Parol"; aynı kısa adı taşıyan ikinci ilaç varsa adın tamamı. */
export function kisaAd(ad, hepsi) {
  const kisalt = s => s.replace(/\s+[\d.,/]+\s*(mg|mcg|µg|g|gr|ml|iu|ıu|ünite|%).*$/iu, '').trim() || s, kisa = kisalt(ad);
  return hepsi.filter(x => M.kucuk(kisalt(x)) === M.kucuk(kisa)).length > 1 ? ad : kisa;
}
