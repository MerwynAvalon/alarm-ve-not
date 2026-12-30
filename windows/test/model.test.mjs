process.env.TZ = 'Europe/Istanbul';
import test from 'node:test';
import assert from 'node:assert/strict';
const M = await import('../web/src/model.js');
const an = s => new Date(s).getTime();
const al = o => ({...M.yeniAlarm(false), start: '2026-12-27', hour: 8, minute: 0, ...o}); // 27 Aralık 2026 Pazar
const ilac = o => ({...M.yeniAlarm(true), start: '2026-12-27', hour: 8, minute: 0, ...o});

test('gün arayla, haftanın günü, tek sefer, bitiş ve atlama', () => {
  const a = al({everyDays: 2});
  assert.equal(M.sonraki(a, an('2026-12-27T08:00')), an('2026-12-29T08:00'));
  assert.equal(M.sonraki(a, an('2026-12-27T07:59')), an('2026-12-27T08:00'));
  const h = al({days: 0b0001001, everyDays: 1}); // Pzt, Per
  assert.equal(M.sonraki(h, an('2026-12-27T09:00')), an('2026-12-28T08:00'));
  assert.equal(M.sonraki(h, an('2026-12-28T08:00')), an('2026-12-31T08:00'));
  assert.equal(M.siklik(h), 'Pzt, Per');
  const t = al({once: true, everyDays: 1});
  assert.equal(M.sonraki(t, an('2026-12-27T07:00')), an('2026-12-27T08:00'));
  assert.equal(M.sonraki(t, an('2026-12-27T08:00')), null);
  assert.equal(M.sonraki(al({everyDays: 1, end: '2026-12-28'}), an('2026-12-28T08:00')), null);
  assert.equal(M.sonraki(al({everyDays: 1, skipUntil: an('2026-12-28T08:00')}), an('2026-12-27T09:00')), an('2026-12-29T08:00'));
  assert.equal(M.sonraki(al({asNeeded: true}), an('2026-12-27T09:00')), null);
});
test('planlı anlar', () => {
  const a = ilac({moreTimes: [20 * 60]});
  assert.deepEqual(M.planli(a, an('2026-12-27T08:00'), an('2026-12-28T08:00')), [an('2026-12-27T20:00'), an('2026-12-28T08:00')]);
});
test('kutu', () => {
  const a = ilac({perDose: 1}), simdi = an('2026-12-27T09:00');
  assert.equal(M.biterAn(a, {stock: 2}, simdi), an('2026-12-30T08:00'));
  assert.equal(M.kutuMetni(a, {stock: 2}, simdi), '2 adet kaldı, yeni kutu gerekli: 30 Aralık Çar');
  assert.equal(M.bitiyorMu(a, {stock: 2}, simdi), true);
  assert.equal(M.bitiyorMu(a, {stock: 20}, simdi), false);
  assert.equal(M.biterAn(ilac({end: '2026-12-28'}), {stock: 5}, simdi), null);
  assert.equal(M.kutuMetni(a, {stock: 0}, simdi), 'Kutu bitti');
});
test('doz işaretleme kutudan düşer, geri alınca döner', () => {
  const a = ilac({perDose: 2}), d = {key: 'k', at: 1, status: 0, takenAt: 0, used: 0};
  const s = M.isaretle(d, a, {stock: 5, boxSize: 0, lastTaken: 0}, true, 100);
  assert.deepEqual([s.doz.status, s.doz.used, s.adet.stock, s.adet.lastTaken], [1, 2, 3, 100]);
  assert.equal(M.isaretle(s.doz, a, s.adet, true, 0).adet.stock, 3);
  const g = M.isaretle(s.doz, a, s.adet, false, 0);
  assert.deepEqual([g.doz.status, g.doz.used, g.adet.stock], [2, 0, 5]);
});
test('bildirimler: çalan, kapatılan, ertelenen', () => {
  const simdi = an('2026-12-27T08:00:30'), at = an('2026-12-27T08:00'), k = {key: 'a', a: al({}), u: 1};
  const b = (cevap, z = simdi) => M.bildirimler({alarmlar: [k], cevaplar: new Map(cevap ? [['a', cevap]] : []), ilaclar: [], dozlar: new Map()}, z);
  assert.equal(b().length, 1);
  assert.equal(b({at, until: 0}).length, 0);
  assert.equal(b({at: at - M.GUN, until: 0}).length, 1);
  assert.equal(b({at, until: simdi + 60_000}).length, 0);
  assert.equal(b({at, until: simdi - 1000})[0].an, simdi - 1000);
  assert.equal(b(null, at - 1).length, 0);
});
test('bildirimler: aynı saatteki ilaçlar tek bildirimde, cevaplanan çıkmaz', () => {
  const simdi = an('2026-12-27T08:01'), at = an('2026-12-27T08:00');
  const ilaclar = ['x', 'y'].map(key => ({key, a: ilac({label: key}), u: 1}));
  const b = dozlar => M.bildirimler({alarmlar: [], cevaplar: new Map(), ilaclar, dozlar}, simdi);
  assert.equal(b(new Map())[0].ilaclar.length, 2);
  assert.deepEqual(b(new Map([[M.dozId('x', at), {status: 1}]]))[0].ilaclar.map(i => i.key), ['y']);
  assert.equal(b(new Map([[M.dozId('x', at), {status: 1}], [M.dozId('y', at), {status: 2}]])).length, 0);
  // Telefon birlikte ertelenenlere ayrı an yazmış olabilir; ilki gelince hepsi çıkar.
  const e = (x, y) => b(new Map([[M.dozId('x', at), {status: 0, until: x}], [M.dozId('y', at), {status: 0, until: y}]])).map(g => g.ilaclar.map(i => i.key).join(''));
  assert.deepEqual(e(simdi - 40, simdi - 3), ['xy']);
  assert.deepEqual(e(simdi + 25, simdi), ['yx']);
  assert.deepEqual(e(simdi + 25, simdi + 30), []);
  assert.deepEqual(e(simdi - 60_000, simdi), ['x', 'y']);
  assert.deepEqual(e(simdi, simdi + 120_000), ['x']);
});
test('günün dozları', () => {
  const simdi = an('2026-12-27T12:00'), bas = M.anOf(M.gununNo(simdi), 0) - 1, son = bas + M.GUN;
  const i = {key: 'x', u: 1, a: ilac({label: 'X', moreTimes: [20 * 60]})};
  assert.deepEqual(M.dozlar([i], new Map(), bas, son, simdi).map(d => d.status), [M.BEKLIYOR, M.SONRA]);
  assert.deepEqual(M.dozlar([{...i, u: simdi - 1}], new Map(), bas, son, simdi).map(d => d.status), [M.SONRA]);
  const at = an('2026-12-27T08:00');
  assert.deepEqual(M.dozlar([i], new Map([[M.dozId('x', at), {key: 'x', name: 'X', at, status: 1}]]), bas, son, simdi).map(d => d.status), [1, M.SONRA]);
});
test('yakının kaydı gelmeyen dozları', () => {
  const simdi = an('2026-12-27T12:00'), bas = M.anOf(M.gununNo(simdi), 0) - 1, son = bas + M.GUN, at = an('2026-12-27T08:00');
  const i = {key: 'x', u: at, a: ilac({label: 'X', moreTimes: [20 * 60]})}, sonra = {...i, u: at + 1};
  const bak = (i, o, d = new Map()) => M.dozlar([i], d, bas, son, simdi, o).map(d => d.status);
  assert.deepEqual(bak(i, {yakin: true, hepsi: true}), [M.KAYIT_GELMEDI, M.SONRA]);
  assert.deepEqual(bak(sonra, {yakin: true, hepsi: true}), [M.KAYIT_YOK, M.SONRA]);
  assert.deepEqual(bak(sonra, {yakin: true}), [M.SONRA]); // Dün: o günkü saatler bilinemez.
  assert.deepEqual(bak(sonra), [M.SONRA]);
  assert.deepEqual(bak(sonra, {yakin: true, hepsi: true}, new Map([[M.dozId('x', at), {key: 'x', name: 'X', at, status: 1}]])), [1, M.SONRA]);
});
test('geçmişten silinen doz', () => {
  const simdi = an('2026-12-27T08:01'), at = an('2026-12-27T08:00'), bas = M.anOf(M.gununNo(simdi), 0) - 1;
  const ilaclar = [{key: 'x', u: 1, a: ilac({label: 'X'})}];
  for (const status of [0, 1, undefined]) {
    const dozlar = new Map([[M.dozId('x', at), {key: 'x', at, status, silindi: true}]]);
    assert.deepEqual(M.dozlar(ilaclar, dozlar, bas, bas + M.GUN, simdi), []);
    assert.deepEqual(M.dozlar(ilaclar, dozlar, bas, bas + M.GUN, simdi, {yakin: true, hepsi: true}), []);
    assert.deepEqual(M.bildirimler({alarmlar: [], cevaplar: new Map(), ilaclar, dozlar}, simdi), []);
  }
});
test('saatlere göre miktar ve eski sürümlerin değişikliği', () => {
  const a = ilac({unit: 0, food: 2, moreTimes: [1200]});
  M.miktarKoy(a, 1200, 2);
  a.dose = M.dozMetni(a);
  assert.deepEqual([a.perDose, a.amounts, a.dose], [1.5, {480: 1, 1200: 2}, '08:00: 1 tablet, 20:00: 2 tablet, tok karnına']);
  assert.equal(M.dozMetni(a, an('2026-12-27T20:00')), '2 tablet, tok karnına');
  assert.equal(M.miktar(a, 360), 1); // Başka saat dilimi: en yakın saat.
  assert.deepEqual(M.dozuOku(JSON.parse(JSON.stringify(a))), a);
  const eski = o => { const b = M.dozuOku({...a, ...o}); return [b.unit, b.food, b.perDose, b.amounts, b.note, M.dozMetni(b)]; };
  assert.deepEqual(eski({unit: undefined, food: undefined, note: undefined, amounts: undefined}), [-1, 0, 1.5, {}, a.dose, a.dose]);
  assert.deepEqual(eski({dose: '3 tablet', perDose: 3}), [-1, 0, 3, {}, '3 tablet', '3 tablet']);
  assert.equal(eski({perDose: 2})[0], -1);
  for (const bozuk of [{unit: 99}, {food: -3}, {amounts: {480: 0, 1200: 2}}, {amounts: {x: 1}}]) assert.equal(eski(bozuk)[0], -1);
  // Doz alınınca o saatin miktarı düşer; geri alınınca aynısı döner.
  const doz = {key: 'k', at: an('2026-12-27T20:00'), status: 0, takenAt: 0, used: 0}, adet = {stock: 6.5, boxSize: 0, lastTaken: 0};
  const s = M.isaretle(doz, a, adet, true, 1);
  assert.deepEqual([s.doz.used, s.adet.stock], [2, 4.5]);
  assert.equal(M.isaretle(s.doz, a, s.adet, false, 0).adet.stock, 6.5);
  // 4,5: 1 + 2 + 1 = 4 yeter, sonraki 2 yetmez.
  assert.equal(M.biterAn(a, s.adet, an('2026-12-27T21:00')), an('2026-12-29T20:00'));
});
test('elle cevaplanan doz atlanmış sayılmaz', () => {
  for (const alindi of [true, false]) {
    const {doz} = M.isaretle({key: 'k', at: 1, status: 2, takenAt: 0, used: 0, skip: true, yeni: 7}, ilac({}), M.yeniAdet(), alindi, 0);
    assert.deepEqual(['skip' in doz, doz.yeni], [false, 7]);
  }
});
test('saat değişince miktarlar taşınır', () => {
  const a = ilac({unit: 0, moreTimes: [1200]});
  M.miktarKoy(a, 1200, 2);
  M.saatleriKoy(a, [1260, 1200]);
  assert.deepEqual(a.amounts, {1200: 2, 1260: 1});
  M.saatleriKoy(a, [540, 1320]);
  assert.equal(M.dozMetni(a), '09:00: 2 tablet, 22:00: 1 tablet');
  M.saatleriKoy(a, [540]);
  assert.deepEqual([a.perDose, a.amounts], [2, {}]);
});
test('eski not seçeneklere çevrilir', () => {
  const cevir = (note, perDose = 1, stock = -1) => { const a = ilac({unit: -1, note, perDose}); M.notuCevir(a, {stock}); return [a.unit, a.food, a.perDose, a.note]; };
  assert.deepEqual(cevir('Yarım tablet, tok karnına'), [0, 2, 0.5, '']);
  assert.deepEqual(cevir('3 damla'), [2, 0, 3, '']);
  assert.deepEqual(cevir('3 damla', 1, 20), [-1, 0, 1, '3 damla']);
  assert.deepEqual(cevir('bol suyla'), [-1, 0, 1, 'bol suyla']);
});
test('not listeleri', () => {
  assert.equal(M.listeYap('süt\nekmek', 0, 9, '☐').metin, '☐ süt\n☐ ekmek');
  assert.equal(M.listeYap('☐ süt\n☑ ekmek', 0, 13, '☐').metin, 'süt\nekmek');
  assert.equal(M.listeYap('a\nb', 0, 3, '1.').metin, '1. a\n2. b');
  assert.equal(M.listeEnter('1. a', 4).metin, '1. a\n2. ');
  assert.equal(M.listeEnter('☑ a', 3).metin, '☑ a\n☐ ');
  assert.equal(M.listeEnter('• a\n• ', 6).metin, '• a\n');
  assert.equal(M.listeEnter('a', 1), null);
  assert.equal(M.kutuDegistir('☐ a', 0).metin, '☑ a');
  assert.equal(M.kutuDegistir('☐ a', 3), null);
});
test('metinler', () => {
  const s = an('2026-12-27T09:00');
  assert.equal(M.kalan(s, an('2026-12-28T12:00')), '1 gün 3 saat sonra');
  assert.equal(M.sayi(2.5), '2,5');
  assert.equal(M.sayiOku('2,5'), 2.5);
  assert.equal(M.sayiOku('x'), -1);
  assert.equal(M.sayiOku(''), -1);
});

test('seri: tamamlanan günler sayılır, atlanan bozmaz, eksik bozar, bugün bozmaz', () => {
  const simdi = new Date(2026, 11, 27, 12).getTime(), an = g => new Date(2026, 11, 27 - g, 8).getTime();
  const a = {...M.yeniAlarm(true), start: '2026-12-01'}, ilaclar = [{key: 'x', a, u: 0}];
  const kur = durumlar => new Map(durumlar.map(([g, status, ek]) => [M.dozId('x', an(g)), {key: 'x', at: an(g), status, ...ek}]));
  assert.equal(M.seri(ilaclar, kur([[3, 1], [2, 1], [1, 1], [0, 1]]), simdi), 4);
  assert.equal(M.seri(ilaclar, kur([[3, 1], [2, 2, {skip: true}], [1, 1]]), simdi), 2);
  assert.equal(M.seri(ilaclar, kur([[3, 1], [2, 2], [1, 1], [0, 2]]), simdi), 1);
  assert.equal(M.seri(ilaclar, kur([[2, 1], [1, 0]]), simdi), 0); // 12 saati geçen bekleyen doz kaçırılmıştır.
  assert.equal(M.seri([{key: 'x', a: {...a, asNeeded: true}, u: 0}], kur([[1, 1]]), simdi), 0);
});

test('ölçümler', () => {
  const t = {kind: 'bp', at: 1, high: 128, low: 79, pulse: 70, note: ''}, s = {kind: 'sugar', at: 1, value: 110, meal: 'fasting', note: ''};
  assert.ok(M.olcumMu(t) && M.olcumMu(s) && !M.olcumMu({kind: 'yeni', at: 1}) && !M.olcumMu({kind: 'bp', at: 1}));
  assert.deepEqual([M.olcumSayisi(t), M.olcumEki(t), M.olcumSayisi(s), M.olcumEki(s)], ['128/79', 'Nabız 70', '110', 'mg/dL, aç']);
  assert.equal(M.ortalama([t, {...t, high: 131, low: 80}]), '130/80');
  assert.ok(!M.hedefDisi({}, t) && M.hedefDisi({high: [0, 125]}, t) && !M.hedefDisi({high: [0, 128], low: [60, 0]}, t));
  assert.ok(M.hedefDisi({fasting: [70, 100]}, s) && !M.hedefDisi({after: [70, 100]}, s));
  assert.equal(M.olcumHatasi(t, 5), '');
  assert.match(M.olcumHatasi({...t, high: 12, low: 8}, 5), /üç haneli/);
  assert.match(M.olcumHatasi({...t, low: 130}, 5), /küçük olmalı/);
  assert.match(M.olcumHatasi({...t, pulse: -1}, 5), /Nabzı/);
  assert.match(M.olcumHatasi({...t, at: 9}, 5), /henüz/);
  assert.match(M.olcumHatasi({...s, meal: ''}, 5), /Aç, tok/);
});

test('kilo, su, belirti ve belge', () => {
  const k = (gun, value) => ({kind: 'weight', at: new Date(2026, 11, gun, 9).getTime(), value, note: ''});
  assert.ok(M.olcumMu(k(1, 72.4)));
  assert.deepEqual([M.olcumSayisi(k(1, 72.4)), M.olcumEki(k(1, 72.4)), M.hedefDisi({fasting: [80, 90]}, k(1, 72.4))], ['72,4', 'kg', false]);
  assert.match(M.olcumHatasi(k(1, -0.1), Infinity), /Kiloyu/);
  assert.equal(M.kiloFarki([k(20, 71.2), k(5, 73), k(1, 72.4)]), '19 günde 1,2 kg azaldı');
  assert.equal(M.kiloFarki([k(3, 72), k(1, 72)]), '2 günde değişmedi');
  const sular = new Map([['2026-12-20', {o: {glasses: 3, goal: 10, ml: 250}}], ['2026-12-18', {o: {glasses: 9, goal: 6, ml: 100}}]]);
  assert.deepEqual(M.gununSuyu(sular, '2026-12-27'), {glasses: 0, goal: 10, ml: 250});
  assert.equal(M.gununSuyu(sular, '2026-12-20').glasses, 3);
  assert.deepEqual(M.gununSuyu(new Map(), '2026-12-27'), {glasses: 0, goal: 8, ml: 200});
  assert.deepEqual(M.sikBelirtiler([{text: 'Bulantı'}, {text: 'İshal'}, {text: 'ishal'}], 1), ['İshal']);
  assert.deepEqual([M.belgeAdi({kind: 'lab', title: ''}), M.belgeAdi({kind: 'yeni', title: ''}), M.belgeAdi({kind: 'lab', title: 'Kan'})], ['Tahlil', 'Diğer', 'Kan']);
});

test('kart düzeni', () => {
  const k = [{id: 'a'}, {id: 'b'}, {id: 'c'}, {id: 'd', ek: true}], ilk = M.kartDuzeni(k, null);
  assert.deepEqual(ilk, {sira: ['a', 'b', 'c'], gizli: ['d']});
  const y = M.kartKoy(ilk, 'd', 1);
  assert.deepEqual(y, {sira: ['a', 'd', 'b', 'c'], gizli: []});
  assert.deepEqual(M.kartKoy(y, 'a'), {sira: ['d', 'b', 'c'], gizli: ['a']});
  assert.deepEqual(M.kartKoy(ilk, 'a', Infinity).sira, ['b', 'c', 'a']);
  // Yeni sürümde gelen kart kaybolmaz, kaldırılan ya da iki kez yazılmış kart bozmaz.
  assert.deepEqual(M.kartDuzeni([...k, {id: 'e'}, {id: 'f', ek: true}], {sira: ['d', 'yok', 'd', 'b'], gizli: ['c', 'yok']}), {sira: ['d', 'b', 'a', 'e'], gizli: ['c', 'f']});
});

test('yaklaşan tarihler', () => {
  const simdi = new Date(2026, 11, 28, 15).getTime(), ilac = (key, expires, o) => ({key, a: {label: key, enabled: true, expires, ...o}});
  const asilar = [{key: 'x1', o: {name: 'Grip', day: '2025-10-01', next: '2026-10-01'}}, {key: 'x2', o: {name: 'grip', day: '2026-10-02', next: ''}}, {key: 'x3', o: {name: 'Tetanos', day: '2017-01-01', next: '2027-01-02'}}];
  const l = M.yaklasanTarihler({ilaclar: [ilac('Parol', ['2026-12-20', '2027-01-15', '2028-01-01', 'bozuk']), ilac('Kapalı', ['2026-12-30'], {enabled: false}), ilac('Boş')],
    belgeler: [{key: 't', o: {title: 'Rapor', until: '2026-12-31'}}, {key: 't2', o: {title: 'Süresiz', until: ''}}], asilar}, simdi);
  assert.deepEqual(l.map(x => [x.tur, x.ad, x.gun, x.gecti]), [['kutu', 'Parol', '2026-12-20', true], ['belge', 'Rapor', '2026-12-31', false], ['asi', 'Tetanos aşısı', '2027-01-02', false], ['kutu', 'Parol', '2027-01-15', false]]);
  assert.ok(M.gunMu('2028-02-29') && !M.gunMu('2027-02-29') && !M.gunMu('2027-2-1'));
});

test('aynı etkin madde', () => {
  const i = (key, o) => ({key, a: {label: key, enabled: true, end: '', ...o}}), simdi = new Date(2026, 11, 28).getTime();
  const [x, ...gerisi] = M.ayniMadde([i('Parol', {substance: 'Parasetamol'}), i('Theraflu', {substance: 'parasetamol + klorfeniramin'}), i('Biten', {substance: 'parasetamol', end: '2026-01-01'}), i('Coraspin', {substance: 'Asetilsalisilik asit'})], simdi);
  assert.deepEqual([x.madde, x.adlar, gerisi.length], ['parasetamol', 'Parol ve Theraflu', 0]);
});

test('tahlil değerleri, uyku, sorular ve erteleme', () => {
  assert.deepEqual(['6,1', '6.1', '120', 'abc', '-1', ''].map(M.tahlilOku), [6.1, 6.1, 120, -1, -1, -1]);
  assert.equal(M.tahlilMetni({value: 5.7, unit: '%'}), '5,7 %');
  const d = (key, name, unit, value, day, test = '') => ({key, o: {test, name, unit, value, day}});
  const g = M.tahlilGruplari([d(1, 'HbA1c', '%', 6, '2026-01-01', 'hba1c'), d(2, 'HbA1c', '%', 5.7, '2026-06-01', 'hba1c'), d(3, 'HbA1c', 'mmol/mol', 40, '2026-03-01', 'hba1c'), d(4, 'Demir', '', 80, '2026-02-01')]);
  assert.equal(g.size, 3);
  assert.deepEqual(g.get('hba1c|%').map(x => x.key), [2, 1]);
  const u = M.uykuYap('2026-12-28', 23 * 60 + 30, 7 * 60);
  assert.deepEqual([M.sureMetni(M.uykuDakikasi(u)), M.uykuSaatleri(u)], ['7 sa 30 dk', '23:30 - 07:00']);
  assert.equal(M.uykuDakikasi(M.uykuYap('2026-12-28', 60, 8 * 60)), 420);
  const k = {randevular: new Map([['v1', {}]]), sorular: new Map([['a', {o: {visit: 'v1', at: 2}}], ['b', {o: {visit: 'silinen', at: 1}}], ['c', {o: {visit: '', at: 0}}]])};
  assert.deepEqual([M.sorulari(k, 'v1').length, M.sorulari(k, '').map(x => x.o.at)], [1, [0, 1]]);
  assert.ok(M.ertelemeSureleri(25).includes(25));
  assert.deepEqual([M.ertelemeAdi(10), M.ertelemeAdi(60)], ['10 dakika sonra', '1 saat sonra']);
  assert.equal(M.takipOzeti({days: {a: 'good', b: 'good', c: 'bad'}}), '2 gün iyi, 1 gün şikâyet');
});

test('tüm zamanlar: önce günlük, sonra haftalık, sonra aylık', () => {
  const simdi = new Date(2026, 11, 28, 12).getTime(), bugun = M.gununNo(simdi), dizi = n => Array.from({length: n}, (_, i) => [bugun - i, 10]);
  assert.equal(M.bolumle(dizi(20), simdi).bolmeler.length, 20);
  for (const n of [120, 900, 3000]) {
    const {bolmeler} = M.bolumle(dizi(n), simdi);
    assert.ok(bolmeler.length <= 130 && bolmeler.length < n, `${n}: ${bolmeler.length}`);
    assert.equal(bolmeler.reduce((t, b) => t + b.kac, 0), n);
    assert.ok(bolmeler.every(b => !b.kac || b.ort === 10));
  }
});

test('hatırlatma yakın mı', () => {
  const simdi = new Date(2026, 11, 27, 12, 0).getTime();
  const kur = (dakika, enabled = true) => {
    const t = new Date(simdi + dakika * 60_000);
    return [{a: al({hour: t.getHours(), minute: t.getMinutes(), enabled})}];
  };
  assert.deepEqual([5, -5, 30, -30].map(d => M.hatirlatmaYakin(kur(d), simdi)), [true, true, false, false]);
  assert.equal(M.hatirlatmaYakin(kur(5, false), simdi), false);
});

test('bahçe', () => {
  const simdi = new Date(2026, 11, 27, 20, 0).getTime(), a = ilac({start: '2026-12-20'}), i = {key: 'x', a, u: 0};
  const doz = (gun, status, ek) => { const at = new Date(2026, 11, gun, 8).getTime(); return [M.dozId('x', at), {key: 'x', name: 'x', at, status, takenAt: 0, used: 0, until: 0, ...ek}]; };
  const kayitlar = new Map([doz(21, 1), doz(22, 1), doz(23, 2), doz(24, 2, {skip: true}), doz(25, 1), doz(26, 1), doz(27, 1)]);
  const adimlar = new Map([['2026-12-26', {steps: 6000, goal: 6000}], ['2026-12-27', {steps: 3000, goal: 6000}]]);
  const b = M.bahce(null, {ilaclar: [i], dozlar: kayitlar, adimlar}, simdi);
  // 10 + 11 + 0 + (geçilen gün yok) + 10 + (11 + 5) + (12 + 2)
  assert.deepEqual([b.puan, b.seviye, b.cicek, b.kalan], [61, 2, 1, 29]);
  assert.deepEqual(b.rozetler, {gun1: '2026-12-21', adim1: '2026-12-26'});
  // Buluttaki büyük puan ve erken rozet kalır; hiçbir gün azalmaz.
  const c = M.bahce({days: {'2026-12-23': 7, '2026-12-21': 3}, badges: {gun1: '2026-12-01', yeni: '2026-12-02'}}, {ilaclar: [i], dozlar: kayitlar, adimlar}, simdi);
  assert.deepEqual([c.puan, c.rozetler.gun1, c.rozetler.yeni], [68, '2026-12-01', '2026-12-02']);
  assert.equal(M.bahce({days: {'2026-12-23': 7}}, null, simdi).puan, 7);
  // Gerektiğinde alınan ilaç puan vermez.
  assert.equal(M.bahce(null, {ilaclar: [{...i, a: {...a, asNeeded: true}}], dozlar: kayitlar, adimlar: new Map()}, simdi).puan, 0);
  assert.deepEqual(M.bahceHaftasi([i], kayitlar, simdi), {tam: 5, dozlu: 6}); // Pazar; atlanan gün sayılmaz.
  assert.deepEqual([5, 6, 7, 14].map(M.haftaHedefi), [4, 5, 6, 12]);
});

test('adım ortalaması, mesafe ve kalori', () => {
  const simdi = new Date(2026, 11, 27, 12).getTime(), g = n => M.gunMetni(M.gununNo(simdi) - n);
  const adimlar = new Map([[g(0), {steps: 99999}], ...[1, 2, 3, 4].map(n => [g(n), {steps: 6000}]), [g(5), {steps: 0}], ...[8, 9, 10, 11].map(n => [g(n), {steps: 5000}])]);
  assert.deepEqual(M.adimOrtalamasi(adimlar, simdi, 7), {gun: 4, adim: 6000});
  assert.equal(M.adimDegisimi(adimlar, simdi, 7), 'Önceki 7 günden %20 fazla');
  assert.equal(M.adimDegisimi(adimlar, simdi, 30), '');
  assert.equal(M.yuruyus(5000, 170, 70), '3,5 km, yaklaşık 120 kcal');
  assert.deepEqual([M.yuruyus(5000, 0, 70), M.yuruyus(5000, 170, 0), M.yuruyus(50, 170, 70)], ['', 'Yaklaşık 3,5 km', "0 km, 10 kcal'den az"]);
});

test('günlük bakım puanı ve yeni ilacın rengi', () => {
  const o = {sular: new Map([['2026-12-29', {o: {glasses: 3}}], ['2026-12-30', {o: {glasses: 1}}], ['2026-12-31', {o: {glasses: 0}}]]), uykular: new Map([['2026-12-30', {}]]),
    olcumler: new Map([['a', {o: {at: an('2027-01-01T12:00')}}]]), belirtiler: new Map()};
  const bakim = M.bakimGunleri(o), kayit = {ilaclar: [], dozlar: new Map(), adimlar: new Map(), bakim};
  assert.equal(bakim.size, 3);
  assert.equal(M.bahce(null, kayit, an('2027-01-02T12:00')).puan, 4); // 30 Aralık'tan öncesi sayılmaz, aynı günün iki kaydı bir kez sayılır.
  assert.deepEqual([M.sonrakiRenk([]), M.sonrakiRenk([0]), M.sonrakiRenk([0, 3, 1, 8]), M.sonrakiRenk([0, 1, 2, 3, 4, 5, 6, 7])], [0, 3, 4, 0]);
});
