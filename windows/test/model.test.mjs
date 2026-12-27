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
