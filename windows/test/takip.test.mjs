process.env.TZ = 'Europe/Istanbul';
import test from 'node:test';
import assert from 'node:assert/strict';
const M = await import('../web/src/model.js'), T = await import('../web/src/takip.js');
const an = s => new Date(s).getTime(), u = an('2026-12-01T00:00');
const ilac = o => ({...M.yeniAlarm(true), start: '2026-12-01', hour: 8, minute: 0, label: 'Parol 500 mg', ...o});
const kisi = (ilaclar, dozlar = [], ek) => ({ilaclar: new Map(ilaclar.map(([key, o, adet]) => [key, {key, u, a: ilac(o), adet: adet || M.yeniAdet()}])),
  dozlar: new Map(dozlar.map(d => [M.dozId(d.key, an(d.at)), {name: 'Parol', takenAt: 0, used: 0, until: 0, ...d, at: an(d.at), takenAt: d.takenAt ? an(d.takenAt) : 0}])),
  olcumler: new Map(), belirtiler: new Map(), degerler: new Map(), sorular: new Map(), randevular: new Map(), plan: {}, planU: 0, ...ek});

test('gün sınırı 05:00: gece alınan doz önceki güne yazılır', () => {
  const g = s => M.gunMetni(M.gunOf(an(s)));
  assert.deepEqual([g('2026-12-28T04:59'), g('2026-12-28T05:00'), g('2027-01-01T00:00')], ['2026-12-27', '2026-12-28', '2026-12-31']);
  assert.equal(M.gunBasindan(M.gunNo('2026-12-28')), an('2026-12-28T05:00'));
  assert.equal(M.yazilanGun(M.gunNo('2026-12-27'), an('2026-12-28T01:00')), 'Bugün');
  // 01:00 dozu da alınınca önceki gün tamamlanır; gece yarısından sonra seri bozulmaz.
  const i = [{key: 'a', u, a: ilac({hour: 1})}], k = kisi([], [{key: 'a', at: '2026-12-27T01:00', status: 1}, {key: 'a', at: '2026-12-28T01:00', status: 1}]).dozlar;
  assert.equal(M.seri(i, k, an('2026-12-28T02:00')), 2);
  M.gunBasiKoy(0);
  assert.equal(g('2026-12-28T00:00'), '2026-12-28');
  M.gunBasiKoy(NaN);
  assert.equal(M.gunBasiAl(), 300);
  // Alarm saatleri değişmez.
  assert.equal(M.sonraki(ilac({hour: 2}), an('2026-12-28T01:00')), an('2026-12-28T02:00'));
});
test('alınma saatleri', () => {
  const k = kisi([['a', {}], ['g', {asNeeded: true}]], [
    {key: 'a', at: '2026-12-25T08:00', status: 1, takenAt: '2026-12-25T08:30'}, {key: 'a', at: '2026-12-26T08:00', status: 1, takenAt: '2026-12-26T09:20'},
    {key: 'a', at: '2026-12-27T08:00', status: 3}, {key: 'a', at: '2026-12-24T08:00', status: 2}, {key: 'a', at: '2026-12-23T08:00', status: 1}, {key: 'a', at: '2026-12-22T08:00', status: 2, skip: true},
    {key: 'a', at: '2026-11-20T08:00', status: 3}, {key: 'g', at: '2026-12-25T10:00', status: 1, takenAt: '2026-12-25T10:00'}]);
  const t = T.alinma(k, an('2026-12-28T12:00'));
  assert.deepEqual([t.dozlar.length, t.zamaninda, t.gec, t.alinmadi, t.belirsiz, t.yuzde, t.gecikme, t.kacan], [5, 1, 1, 2, 1, 25, 55, '08:00']);
  assert.equal(t.satir, 'Zamanında alınan: %25 (1/4), ortalama gecikme 55 dk, en çok kaçan saat 08:00 (2 kez)');
  assert.equal(T.dozAnlat(t.dozlar[3], an('2026-12-28T12:00')), '26 Aralık Cmt 08:00 dozu: saat 09:20, 1 sa 20 dk geç');
});
test('düzeltilen saat dozun gününe düşer', () => {
  const d = an('2026-12-27T23:00'), a = (s, dk) => T.alinmaAni(d, s * 60 + dk);
  assert.deepEqual([a(23, 30), a(0, 15), a(20, 0), a(19, 59)], ['2026-12-27T23:30', '2026-12-28T00:15', '2026-12-27T20:00', '2026-12-28T19:59'].map(an));
});
test('yakının kaçan dozu', () => {
  const k = kisi([['a', {}], ['b', {hour: 9, label: 'B12'}], ['c', {hour: 9, label: 'Kapalı', enabled: false}]], [{key: 'b', at: '2026-12-28T09:00', status: 2}]);
  const f = s => T.kacanDozlar(k, 'Annem', an(s), 60);
  assert.deepEqual(f('2026-12-28T08:59').acik, []);
  assert.deepEqual([f('2026-12-28T09:00').baslik, f('2026-12-28T09:00').satirlar], ['Annem: ilaç alınmadı', ['08:00  Parol 500 mg: telefonundan haber alınamadı']]);
  assert.deepEqual([f('2026-12-28T10:00').baslik, f('2026-12-28T10:00').satirlar[1]], ['Annem: 2 doz alınmadı', '09:00  B12: almadığını işaretledi']);
  k.dozlar.set(M.dozId('a', an('2026-12-28T08:00')), {key: 'a', at: an('2026-12-28T08:00'), status: 1});
  assert.equal(f('2026-12-28T10:00').acik.length, 1);
});
test('yakının biten ilacı ve ölçümleri', () => {
  const simdi = an('2026-12-28T09:00'), k = kisi([['a', {}, {stock: 4, boxSize: 0, lastTaken: 0}], ['b', {label: 'B12'}, {stock: 60, boxSize: 0, lastTaken: 0}]]);
  assert.deepEqual(T.bitenIlaclar(k, 'Annem', simdi), {acik: ['a_1'], baslik: 'Annem: Parol 500 mg bitiyor', satirlar: ['4 adet kaldı, yeni kutu gerekli: 2 Ocak Cmt']});
  const s = stock => T.stokSeviyesi(ilac({}), {stock}, simdi);
  assert.deepEqual([s(-1), s(30), s(4), s(1), s(0)], [0, 0, 1, 2, 3]);
  k.plan = {high: [0, 140], remind_sugar: {every: 1, start: '2026-12-01', times: [480]}};
  k.olcumler.set('o', {key: 'o', o: {kind: 'bp', high: 150, low: 80, at: an('2026-12-28T07:00')}});
  assert.deepEqual(T.olcumUyarilari(k, 'Annem', simdi).satirlar, ['Tansiyon 150/80, hedefin dışında (Bugün 07:00)', 'Şeker ölçümü gelmedi (Bugün 08:00)']);
});
test('sabah raporu', () => {
  const k = kisi([['a', {}], ['b', {hour: 20, label: 'B12'}], ['c', {hour: 1, label: 'Gece'}]], [{key: 'a', at: '2026-12-27T08:00', status: 1}, {key: 'b', at: '2026-12-27T20:00', status: 3, name: 'B12'}]);
  assert.deepEqual(T.sabahRaporu(k, 'Annem', an('2026-12-28T09:30')), {baslik: 'Annem, dün: 1 / 3 doz alındı', satirlar: ['Alınmadı: 20:00 B12', 'Kayıt gelmedi: 01:00 Gece', 'Alındı: 08:00 Parol']});
  assert.equal(T.sabahRaporu(kisi([]), 'Annem', an('2026-12-28T09:30')), null);
});
test('doktor özeti ve kısaltma', () => {
  const simdi = an('2026-12-28T12:00'), k = kisi([['a', {unit: 0}]], [{key: 'a', at: '2026-12-27T08:00', status: 1, takenAt: '2026-12-27T08:05'}, {key: 'a', at: '2026-12-26T08:00', status: 3}]);
  for (let i = 0; i < 9; i++) k.belirtiler.set('b' + i, {o: {text: 'Belirti ' + i, at: simdi - i * M.SAAT, level: 2}});
  k.belirtiler.set('b9', {o: {text: 'Belirti 0', at: simdi - M.GUN, level: 1}});
  const o = T.doktorOzeti(k, {allergies: 'Penisilin'}, simdi);
  assert.deepEqual(o.map(b => b.baslik), ['Bilgiler', 'Kullandığı ilaçlar', 'Alınma düzeni', 'Belirtiler']);
  assert.equal(o[1].satirlar[0], '•  Parol 500 mg, 1 tablet. Her gün, saat 08:00. 2 dozdan 1 tanesi alındı');
  assert.equal(o[2].satirlar[0], 'Toplam 2 dozdan 1 tanesi alındı (%50)');
  assert.equal(o[3].satirlar[0], '•  Belirti 0: 2 kez, son 28 Aralık 2026 (orta)');
  T.ozetiKisalt(o);
  assert.deepEqual([o[3].satirlar.length, o[3].atilan], [8, 1]);
  while (T.ozetiKisalt(o));
  assert.ok(o.every(b => b.satirlar.length === 1));
});
test('kısa ad', () => {
  assert.equal(T.kisaAd('Parol 500 mg film tablet', ['Parol 500 mg film tablet', 'B12']), 'Parol');
  assert.equal(T.kisaAd('Coraspin 100 mg', ['Coraspin 100 mg', 'Coraspin 300 mg']), 'Coraspin 100 mg');
});
