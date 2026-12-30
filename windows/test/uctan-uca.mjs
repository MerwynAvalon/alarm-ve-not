// Emülatörle uçtan uca deneme. Önce: npm run web; firebase emulators:start --only firestore,auth --project demo-dosely (test/ içinde)
// Kullanım: node test/uctan-uca.mjs [ekran görüntüsü klasörü]
import {createRequire} from 'node:module';
import {createServer} from 'node:http';
import {readFile, writeFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
const {chromium} = createRequire(import.meta.url)('playwright');
const resim = process.argv[2];
const FS = 'http://127.0.0.1:8085/v1/projects/demo-dosely/databases/(default)/documents', AUTH = 'http://127.0.0.1:9099';
const sahip = {Authorization: 'Bearer owner', 'Content-Type': 'application/json'};
await fetch(`http://127.0.0.1:8085/emulator/v1/projects/demo-dosely/databases/(default)/documents`, {method: 'DELETE'});
await fetch(`${AUTH}/emulator/v1/projects/demo-dosely/accounts`, {method: 'DELETE'});
async function hesap(email, ad) {
  const y = await (await fetch(`${AUTH}/identitytoolkit.googleapis.com/v1/projects/demo-dosely/accounts`, {method: 'POST', headers: sahip,
    body: JSON.stringify({email, password: 'parola1', displayName: ad, emailVerified: true})})).json();
  return y.localId;
}
const deger = v => typeof v === 'number' ? {integerValue: String(v)} : typeof v === 'boolean' ? {booleanValue: v} : Array.isArray(v) ? {arrayValue: {values: v.map(deger)}} : {stringValue: v};
/** Telefon gibi yazar: updateMask ve sunucu saati. */
async function telefon(yol, alanlar, s = true) {
  const f = Object.fromEntries(Object.entries(alanlar).map(([k, v]) => [k, deger(v)]));
  const y = await fetch(FS + ':commit', {method: 'POST', headers: sahip, body: JSON.stringify({writes: [{update: {name: `projects/demo-dosely/databases/(default)/documents/${yol}`, fields: f},
    updateMask: {fieldPaths: Object.keys(f)}, ...(s && {updateTransforms: [{fieldPath: 's', setToServerValue: 'REQUEST_TIME'}]})}]})});
  assert.equal(y.status, 200, await y.clone().text());
}
async function oku(yol) {
  const y = await fetch(`${FS}/${yol}`, {headers: sahip});
  if (y.status === 404) return null;
  const f = (await y.json()).fields, o = {};
  for (const [k, v] of Object.entries(f)) o[k] = v.integerValue ? Number(v.integerValue) : v.stringValue ?? v.booleanValue ?? v;
  return o;
}
async function bekle(is, ne) {
  for (let i = 0; i < 80; i++) {
    const s = await is();
    if (s) return s;
    await new Promise(r => setTimeout(r, 100));
  }
  throw new Error('Olmadı: ' + ne);
}

// Çalma anı içinde bulunulan dakikadır; dakika bitmeden denensin diye gerekirse yenisi beklenir.
if (Date.now() % 60_000 > 25_000) await new Promise(r => setTimeout(r, 60_500 - Date.now() % 60_000));
const simdi = Date.now(), G = 864e5, dk = 60_000;
const gun = n => { const t = new Date(simdi + n * G); return `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, '0')}-${String(t.getDate()).padStart(2, '0')}`; };
const suan = new Date(simdi), alarm = (hour, minute, o) => JSON.stringify({hour, minute, everyDays: 2, start: gun(0), label: '', vibrate: true, enabled: true, medicine: false, moreTimes: [], dose: '', photo: '',
  notifyOnly: false, end: '', group: '', nag: true, perDose: 1, warnDays: 5, shape: 0, tint: 0, voice: '', ...o});
const ilac = (h, m, o) => alarm(h, m, {everyDays: 1, medicine: true, start: gun(-20), ...o});
const ben = await hesap('ben@ornek.com', 'Ahmet Yılmaz'), anne = await hesap('anne@ornek.com', 'Fatma');
await telefon(`users/${ben}`, {email: 'ben@ornek.com', name: 'Ahmet Yılmaz', helpers: []}, false);
await telefon(`users/${anne}`, {email: 'anne@ornek.com', name: 'Fatma', helpers: ['ben@ornek.com']}, false);
const P = `users/${ben}/private/`, I = `users/${ben}/medicines/`, u = simdi - 10 * G;
await telefon(P + 'a_su', {d: alarm(7, 30, {label: 'Çiçekleri sula', gelecekteki: 'alan'}), u, x: false});
await telefon(P + 'a_cop', {d: alarm(21, 0, {label: 'Çöpü çıkar', days: 18, everyDays: 1}), u, x: false});
await telefon(P + 'a_kapali', {d: alarm(6, 45, {everyDays: 1, enabled: false}), u, x: false});
await telefon(P + 'n_1', {d: JSON.stringify({title: 'Alışveriş', body: '☐ Süt\n☑ Ekmek\n☐ Peynir', updated: simdi - 3e6, photos: [], pinned: true, color: 1, remindAt: 0, icon: 'shopping'}), u, x: false});
await telefon(P + 'n_2', {d: JSON.stringify({title: 'Araba', body: 'Muayene mart ayında bitiyor.', updated: simdi - 9e7, photos: [], pinned: false, color: 5, remindAt: simdi + 3 * G}), u, x: false});
await telefon(P + 'n_3', {d: JSON.stringify({title: '', body: 'Kapı şifresi komşuda', updated: simdi - 3e8, photos: []}), u, x: false});
await telefon(P + 'z_bilinmeyen', {d: '{}', u});
await telefon(I + 'k_onay', {d: JSON.stringify({on: true, code: 34, name: '3.7'}), u, x: false});
await telefon(I + 'k_surum', {d: JSON.stringify({code: 34, name: '3.7'}), u, x: false});
await telefon(`users/${anne}/private/s_onay`, {d: JSON.stringify({version: 1, uid: anne, at: u}), u, x: false}); // Telefonunda onay vermiş.
await telefon(I + 'm_tan', {d: ilac(9, 0, {label: 'Tansiyon ilacı', dose: '1 tablet', moreTimes: [1260], tint: 1}), u, x: false, q: JSON.stringify({stock: 3, boxSize: 28, lastTaken: 0}), v: u});
await telefon(I + 'm_b12', {d: ilac(8, 0, {label: 'B12', group: 'Sabah ilaçları', shape: 1, tint: 2}), u, x: false, q: JSON.stringify({stock: -1, boxSize: 0, lastTaken: 0}), v: u});
await telefon(I + 'm_dvit', {d: ilac(8, 0, {label: 'D vitamini', dose: '3 damla', group: 'Sabah ilaçları', shape: 2, tint: 6}), u, x: false, q: JSON.stringify({stock: -1, boxSize: 0, lastTaken: 0}), v: u});
await telefon(I + 'm_agri', {d: ilac(8, 0, {label: 'Ağrı kesici', asNeeded: true, minHours: 6, end: '2000-01-01', tint: 4}), u, x: false, q: JSON.stringify({stock: 10, boxSize: 20, lastTaken: simdi - 2 * 36e5}), v: u});
for (let g = 1; g < 9; g++) {
  const t = new Date(simdi - g * G); t.setHours(8, 0, 0, 0);
  for (const k of ['b12', 'dvit']) await telefon(`${I}d_${k}_${t.getTime()}`, {d: JSON.stringify({key: k, name: k === 'b12' ? 'B12' : 'D vitamini', at: t.getTime(), status: g === 3 ? 3 : g === 5 && k === 'b12' ? 2 : 1, takenAt: 0, used: 0}), u});
}
await telefon(I + 'v_goz', {d: JSON.stringify({title: 'Göz doktoru', place: 'Devlet Hastanesi, 3. kat', note: '', at: simdi + 5 * G}), u, x: false});
await telefon(`users/${anne}/medicines/m_an`, {d: ilac(22, 0, {label: 'Kalp ilacı', dose: '1 tablet', tint: 2}), u, x: false, q: JSON.stringify({stock: 40, boxSize: 40, lastTaken: 0}), v: u});

const sunucu = createServer(async (q, y) => {
  const ad = q.url.split('?')[0].slice(1) || 'index.html';
  try {
    const b = await readFile(new URL('../build/web/' + ad, import.meta.url));
    y.setHeader('Content-Type', ad.endsWith('.js') ? 'text/javascript' : ad.endsWith('.css') ? 'text/css' : 'text/html');
    y.end(b);
  } catch { y.statusCode = 404; y.end(); }
}).listen(8181);
const tarayici = await chromium.launch();
const c = await tarayici.newContext({bypassCSP: true, viewport: {width: 1180, height: 760}, deviceScaleFactor: resim ? 2 : 1, locale: 'tr-TR'});
const s = await c.newPage(), hatalar = [];
s.on('pageerror', e => hatalar.push(e.stack));
s.on('console', m => { if (m.type() === 'error' && !/400|403|404|INTERNET_DISCONNECTED|ERR_FAILED/.test(m.text())) hatalar.push(m.text()); });
await s.addInitScript(() => {
  globalThis.DOSELY_DENEME = true;
  globalThis.kabuk = [];
  globalThis.kabukDeneme = m => globalThis.kabuk.push(m);
  const f = {};
  globalThis.chrome = {...globalThis.chrome, webview: {postMessage: m => globalThis.kabuk.push(m), addEventListener: (_, g) => { f.g = g; }}};
  globalThis.kabuktan = data => f.g({data});
});
const kabuk = is => s.evaluate(is => globalThis.kabuk.filter(m => m.is === is), is);
const cek = async ad => { if (resim) { await s.waitForTimeout(350); await s.screenshot({path: `${resim}/${ad}.png`}); } };
const adim = ad => console.log('✓', ad);
/** Yan menü, kutucuk ve kişi seçimi. */
const ekrana = ad => s.locator('nav').getByRole('button', {name: ad, exact: true}).click();
const kutuya = async (bolum, ad) => { await ekrana(bolum); await s.locator('.kutucuk', {has: s.getByText(ad, {exact: true})}).click(); await s.getByRole('heading', {name: ad, level: 1}).waitFor(); };
const takvim = async () => { await ekrana('Sağlık'); await s.locator('.kutucuk', {has: s.getByText('Takvim', {exact: true})}).click(); };
const kisiye = async (ad, is = ad) => { await s.getByRole('button', {name: /^Kişi: /}).click(); await s.getByRole('menuitem', {name: is, exact: true}).click(); await s.getByRole('button', {name: 'Kişi: ' + ad}).waitFor(); };
try {
  await s.goto('http://localhost:8181/');
  await s.getByLabel('E-posta adresin').waitFor();
  await cek('giris');
  await s.getByLabel('E-posta adresin').fill('ben@ornek.com');
  await s.getByLabel('Parola').fill('yanlis1');
  await s.getByRole('button', {name: 'Giriş yap', exact: true}).click();
  await s.getByText('E-posta ya da parola yanlış.').waitFor();
  await s.getByLabel('Parola').fill('parola1');
  await s.getByRole('button', {name: 'Giriş yap', exact: true}).click();
  // Onayı olmayan eski hesaba bir kez sorulur; kutu işaretli gelmez.
  await s.getByRole('heading', {name: 'Onayın gerekiyor'}).waitFor();
  await cek('onay');
  assert.equal(await s.getByRole('checkbox').isChecked(), false);
  await s.getByRole('button', {name: 'Kabul ediyorum'}).click();
  await s.getByText('Önce kutuyu işaretle.').waitFor();
  assert.equal(await oku(P + 's_onay'), null);
  await s.getByRole('button', {name: 'Kabul etmiyorum'}).click();
  await s.getByText('Buluttakiler de silinsin istersen').waitFor();
  await s.getByRole('button', {name: 'Vazgeç'}).click();
  await s.getByRole('checkbox').check();
  await telefon(P + 'a_su', {u: u + 1}); // Gelen değişiklik işareti silmesin.
  await s.waitForTimeout(400);
  await s.getByRole('button', {name: 'Kabul ediyorum'}).click();
  await s.getByRole('heading', {name: 'Ana ekran'}).waitFor();
  const onayBelgesi = JSON.parse((await bekle(() => oku(P + 's_onay'), 'onay')).d);
  assert.deepEqual([onayBelgesi.version, onayBelgesi.uid, onayBelgesi.at >= simdi], [1, ben, true]);
  await s.getByRole('button', {name: 'Hatırlatmalar'}).click();
  await s.getByText('Çiçekleri sula').waitFor();
  await s.evaluate(() => kabuktan({is: 'bilgi', surum: '1.5', otomatik: true}));
  await cek('alarmlar');
  adim('giriş ve alarmlar');

  // Çalan alarm: bildirim çıkar, "Kapat" telefonu susturacak belgeyi yazar.
  const at = Math.floor(simdi / dk) * dk;
  await telefon(P + 'a_calan', {d: alarm(suan.getHours(), suan.getMinutes(), {label: 'Ocağı kapat', everyDays: 1}), u, x: false});
  const b = await bekle(async () => (await kabuk('bildirim')).find(m => m.id === `a_calan_${at}`), 'alarm bildirimi');
  assert.equal(b.baslik, 'Ocağı kapat');
  await s.evaluate(d => kabuktan({is: 'dugme', deger: d}), b.dugmeler[0].is);
  const r = await bekle(() => oku(P + 'r_calan'), 'r_ belgesi');
  assert.deepEqual(JSON.parse(r.d), {at, until: 0});
  await bekle(async () => (await kabuk('bildirimSil')).some(m => m.id === b.id), 'bildirimin kalkması');
  adim('bilgisayardan kapatma');

  // Telefondan kapatılınca bilgisayardaki bildirim kalkar; tek seferlik alarm kapatılınca silinir.
  await telefon(P + 'a_tek', {d: alarm(suan.getHours(), suan.getMinutes(), {label: 'Tek', once: true, end: gun(0)}), u, x: false});
  const tek = await bekle(async () => (await kabuk('bildirim')).find(m => m.id === `a_tek_${at}`), 'tek seferlik');
  await s.evaluate(d => kabuktan({is: 'dugme', deger: d}), tek.dugmeler[0].is);
  await bekle(async () => (await oku(P + 'a_tek')).x === true, 'tek seferlik silinir');
  await telefon(P + 'a_iki', {d: alarm(suan.getHours(), suan.getMinutes(), {label: 'İki', everyDays: 1}), u, x: false});
  await bekle(async () => (await kabuk('bildirim')).some(m => m.id === `a_iki_${at}`), 'ikinci alarm');
  await telefon(P + 'r_iki', {d: JSON.stringify({at, until: 0}), u: Date.now()});
  await bekle(async () => (await kabuk('bildirimSil')).some(m => m.id === `a_iki_${at}`), 'telefondan kapatma');
  adim('telefondan kapatma ve tek seferlik alarm');

  // İlaç: "Aldım" dozu ve kutuyu yazar.
  await telefon(I + 'm_simdi', {d: ilac(suan.getHours(), suan.getMinutes(), {label: 'Antibiyotik', dose: '1 tablet', perDose: 2}), u, x: false, q: JSON.stringify({stock: 9, boxSize: 20, lastTaken: 0}), v: u});
  const ib = await bekle(async () => (await kabuk('bildirim')).find(m => m.id === `m_${at / dk}`), 'ilaç bildirimi');
  assert.equal(ib.dugmeler[0].yazi, 'Aldım');
  await s.evaluate(d => { kabuktan({is: 'dugme', deger: d}); kabuktan({is: 'dugme', deger: d}); }, ib.dugmeler[0].is); // Çift basma iki kez düşmez.
  const dz = await bekle(() => oku(`${I}d_simdi_${at}`), 'doz');
  const doz = JSON.parse(dz.d);
  assert.deepEqual([doz.status, doz.used, doz.key, doz.name, doz.at], [1, 2, 'simdi', 'Antibiyotik', at]);
  assert.equal(JSON.parse((await oku(I + 'm_simdi')).q).stock, 7);
  adim('Aldım: doz ve kutu');

  await ekrana('Ana ekran');
  await s.getByRole('button', {name: /yaklaşan daha/}).click();
  await s.getByText('Göz doktoru').waitFor();
  await ekrana('Tedavi');
  await s.getByRole('button', {name: 'Tansiyon ilacı ayrıntıları'}).click();
  await cek('ilaclar');
  await kisiye('Fatma');
  await s.getByText('Kalp ilacı').first().waitFor();
  await s.getByRole('button', {name: 'Kişi: Fatma'}).click();
  await s.getByRole('menuitem', {name: 'Adı değiştir'}).click();
  await s.getByRole('textbox').last().fill('Annem');
  await s.getByRole('button', {name: 'Tamam'}).click();
  await s.getByRole('button', {name: 'Kişi: Annem'}).waitFor();
  assert.equal(JSON.parse((await bekle(() => oku(P + 's_names'), 'adlar')).d)[anne], 'Annem');
  await s.getByRole('button', {name: 'İlaç ekle'}).click();
  await s.getByLabel('İlacın adı').fill('Vitamin');
  await cek('ilac-yeni');
  await s.getByRole('button', {name: /Diğer ayarlar/}).click();
  await s.getByRole('button', {name: 'Hafta günleri'}).click();
  await s.getByRole('button', {name: 'Göz damlası'}).click();
  await cek('ilac-sekli');
  await s.locator('input[type=file]').first().setInputFiles({name: 'a.png', mimeType: 'image/png', buffer: Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64')});
  await s.locator('.cekmece img').waitFor();
  await cek('ilac-duzenle');
  await s.getByRole('button', {name: 'Kaydet'}).click();
  await s.getByText('Kaydedildi. Onun telefonuna gönderiliyor.').waitFor();
  const liste = await bekle(async () => {
    const y = await (await fetch(`${FS}/users/${anne}/medicines?pageSize=50`, {headers: sahip})).json();
    return y.documents.length > 1 && y.documents;
  }, 'yakının ilacı');
  const yeni = JSON.parse(liste.find(d => !d.name.endsWith('m_an')).fields.d.stringValue);
  assert.equal(yeni.label, 'Vitamin');
  assert.deepEqual([yeni.days > 0, yeni.shape, yeni.tint], [true, 7, 0]); // Annede kırmızı var, sıradaki mavi.
  assert.ok(yeni.photo && await oku(`users/${anne}/medicinePhotos/${yeni.photo}`), 'resim bulutta');
  adim('yakının ilaçları, ad verme, resimli ilaç ekleme');
  await kisiye('Benim');
  await takvim();
  await cek('gecmis');
  await s.keyboard.press('Escape');
  await ekrana('Tedavi');
  await s.getByRole('button', {name: 'Şimdi aldım'}).click();
  await s.getByText('henüz geçmedi').waitFor();
  await s.getByRole('button', {name: 'Vazgeç'}).click();
  adim('geçmiş ve gerektiğinde alınan ilaç uyarısı');

  // Alarm düzenleme tanınmayan alanı korur.
  await s.getByRole('button', {name: 'Hatırlatmalar'}).click();
  await s.getByText('Çiçekleri sula').click();
  await s.getByLabel('Etiket').fill('Çiçekleri sula!');
  await cek('alarm-duzenle');
  await s.getByRole('button', {name: 'Kaydet'}).click();
  const su = await bekle(async () => { const o = await oku(P + 'a_su'); return o.d.includes('sula!') && o; }, 'alarm kaydı');
  assert.equal(JSON.parse(su.d).gelecekteki, 'alan');
  assert.ok(su.u >= simdi);
  // Silme ve geri alma.
  await s.locator('.kart', {hasText: '06:45'}).getByRole('button', {name: 'Seçenekler'}).click();
  await s.getByRole('menuitem', {name: 'Sil'}).click();
  await bekle(async () => (await oku(P + 'a_kapali')).x, 'silme');
  await s.getByRole('button', {name: 'Geri al'}).click();
  await bekle(async () => !(await oku(P + 'a_kapali')).x, 'geri alma');
  adim('alarm düzenleme, silme, geri alma');

  // Alarm grubu: telefonda kurulan grup tek kutuda, tek düğmeyle açılıp kapanır.
  for (const [k, saat] of [['g1', 6], ['g2', 9]]) await telefon(P + 'a_' + k, {d: alarm(saat, 0, {label: 'Uyan ' + saat, group: 'Hafta içi'}), u, x: false});
  const grup = s.locator('article.kart', {hasText: 'Hafta içi'});
  await grup.getByText('Uyan 9').waitFor();
  await cek('alarm-grubu');
  await grup.getByRole('checkbox', {name: 'Hafta içi grubunun bütün alarmları'}).click();
  await bekle(async () => (await Promise.all(['g1', 'g2'].map(k => oku(P + 'a_' + k)))).every(o => JSON.parse(o.d).enabled === false), 'grubu kapatma');
  await grup.getByRole('button', {name: 'Seçenekler', exact: true}).last().click();
  await s.getByRole('menuitem', {name: 'Gruptan çıkar'}).click();
  await bekle(async () => JSON.parse((await oku(P + 'a_g2')).d).group === '', 'gruptan çıkarma');
  adim('alarm grupları');

  await s.getByRole('button', {name: 'Notlar'}).click();
  await s.getByText('Alışveriş').click();
  const n = s.getByLabel('Not', {exact: true});
  await n.click();
  await s.keyboard.press('Control+End');
  await s.keyboard.press('Enter');
  await s.keyboard.type('Zeytin');
  await bekle(async () => JSON.parse((await oku(P + 'n_1')).d).body === '☐ Süt\n☑ Ekmek\n☐ Peynir\n☐ Zeytin', 'not kaydı');
  await cek('notlar');
  await telefon(P + 'n_1', {d: JSON.stringify({title: 'Alışveriş', body: 'telefondan', updated: Date.now(), photos: [], pinned: true, color: 1, remindAt: 0}), u: Date.now() + 5, x: false});
  await bekle(async () => await n.inputValue() === 'telefondan', 'telefondaki değişiklik açık nota gelir');
  adim('notlar iki yönde');

  // İnternet yokken yapılan değişiklik sonra gider.
  await c.setOffline(true);
  await s.getByRole('button', {name: 'Not ekle'}).click();
  await s.keyboard.type('Çevrimdışı not');
  await s.waitForTimeout(1200);
  await c.setOffline(false);
  await bekle(async () => (await (await fetch(`${FS}/${P.slice(0, -1)}?pageSize=50`, {headers: sahip})).json()).documents.some(d => d.fields.d.stringValue.includes('Çevrimdışı not')), 'çevrimdışı not');
  adim('çevrimdışı değişiklik');

  await s.locator('.yan').getByRole('button', {name: 'Ayarlar', exact: true}).click();
  await s.getByRole('button', {name: 'Hesap'}).click();
  await s.getByRole('button', {name: 'E-postayla ekle'}).click();
  await s.getByRole('textbox').last().fill('kardes@ornek.com');
  await s.getByRole('button', {name: 'Ekle', exact: true}).click();
  await bekle(async () => (await oku(`users/${ben}`)).helpers.arrayValue.values?.length === 1, 'paylaşım');
  // Kodla ekleme, telefonun yazdığı biçimle ve gerçek kurallarla.
  const kizi = await hesap('Kizi@ornek.com', 'Ayşe'), KOD = 'projects/demo-dosely/databases/(default)/documents/codes/';
  const anahtar = (await (await fetch(`${AUTH}/identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=x`, {method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify({email: 'kizi@ornek.com', password: 'parola1', returnSecureToken: true})})).json()).idToken;
  const kizdan = async w => (await fetch(FS + ':commit', {method: 'POST', headers: {Authorization: 'Bearer ' + anahtar, 'Content-Type': 'application/json'}, body: JSON.stringify({writes: [w]})})).status;
  const katil = kod => kizdan({update: {name: KOD + kod, fields: {guest: deger(kizi), guestName: deger('Ayşe'), guestEmail: deger('kizi@ornek.com')}}, updateMask: {fieldPaths: ['guest', 'guestName', 'guestEmail']}, currentDocument: {exists: true}});
  const kodAc = async () => { await s.getByRole('button', {name: 'Kodla ekle'}).click(); await s.locator('.kodyazisi').waitFor(); return (await s.locator('.kodyazisi').textContent()).replace(' ', ''); };
  let kod = await kodAc();
  await cek('kodla-ekle');
  assert.equal(await katil(kod), 200);
  await s.getByText('Ayşe ilaçlarını görmek istiyor').waitFor();
  await cek('izin');
  await s.getByRole('button', {name: 'İzin verme'}).click();
  await bekle(async () => !await oku('codes/' + kod), 'reddedilen kod silinir');
  assert.equal((await oku(`users/${ben}`)).helpers.arrayValue.values.length, 1);
  kod = await kodAc();
  assert.equal(await katil(kod), 200);
  await s.getByRole('button', {name: 'İzin ver', exact: true}).click();
  await bekle(async () => (await oku(`users/${ben}`)).helpers.arrayValue.values.some(v => v.stringValue === 'kizi@ornek.com'), 'izin');
  await bekle(async () => !await oku('codes/' + kod), 'kullanılan kod silinir');
  // Başkasının kodunu yazma.
  await telefon(`users/${kizi}`, {email: 'kizi@ornek.com', name: 'Ayşe', helpers: []}, false);
  assert.equal(await kizdan({update: {name: KOD + '482913', fields: {owner: deger(kizi), name: deger('Ayşe')}}, currentDocument: {exists: false}, updateTransforms: [{fieldPath: 'at', setToServerValue: 'REQUEST_TIME'}]}), 200);
  await s.getByRole('button', {name: 'Kod yaz'}).click();
  await s.getByLabel('Yakınının kodu').fill('111 111');
  await s.getByRole('button', {name: 'Bağlan'}).click();
  await s.getByText('Kod yanlış ya da süresi dolmuş.').waitFor();
  await s.getByLabel('Yakınının kodu').fill('482 913');
  await s.getByRole('button', {name: 'Bağlan'}).click();
  await s.getByText('Ayşe izin versin').waitFor();
  assert.equal((await oku('codes/482913')).guestEmail, 'ben@ornek.com');
  await cek('kod-yaz');
  await telefon(`users/${kizi}`, {email: 'kizi@ornek.com', name: 'Ayşe', helpers: ['ben@ornek.com']}, false);
  await kizdan({delete: KOD + '482913'});
  await s.getByText('Ayşe eklendi.').waitFor();
  await telefon(`users/${kizi}`, {helpers: []}, false); // Sonraki denemeler tek yakınla sürer.
  adim('kodla ekleme');
  await cek('hesap');
  await s.locator('.yan').getByRole('button', {name: 'Ayarlar', exact: true}).click();
  await cek('ayarlar');
  await s.getByRole('button', {name: 'Görünüm'}).click();
  await cek('renkler');
  const renk = ad => s.evaluate(a => getComputedStyle(document.documentElement).getPropertyValue(a), ad);
  assert.equal(await renk('--accent'), '#FF6A00'); // Varsayılan tema turuncudur.
  await s.getByRole('button', {name: 'Desenli'}).click();
  for (const ad of ['Turuncu', 'Mavi', 'Yeşil', 'Turkuaz', 'Mor', 'Pembe', 'Gri', 'Narçiçeği']) {
    await s.locator('.temalar').getByRole('button', {name: ad}).click();
    await cek('desen-' + ad);
  }
  await s.getByRole('group', {name: 'Düğmeler'}).getByRole('button', {name: 'Yeşil'}).click();
  assert.deepEqual([await renk('--bg'), await renk('--ink'), await renk('--accent')], ['#FDECE8', '#5E1409', '#2E7D32']);
  const [secici] = await Promise.all([s.waitForEvent('filechooser'), s.getByRole('button', {name: 'Fotoğrafım'}).click()]);
  await secici.setFiles('/tmp/karekod-foto.png');
  await s.getByLabel('Fotoğrafın solukluğu').fill('70');
  assert.equal(await renk('--muted'), await renk('--ink'));
  await cek('fotograf');
  await s.getByRole('button', {name: 'Karanlık'}).click();
  await s.getByRole('button', {name: 'Varsayılana dön'}).click();
  await s.getByRole('button', {name: 'Döndür'}).click();
  assert.equal(await renk('--accent'), '#FF7A1A');
  assert.equal(await s.locator('#desen').isVisible(), false);
  await s.getByRole('button', {name: 'Geri', exact: true}).click();
  await s.getByRole('button', {name: 'Telefon ve kısayol'}).click();
  await s.getByRole('button', {name: 'Telefon uygulamasını indir'}).click();
  await s.locator('.karekod svg').screenshot({path: '/tmp/karekod.png'});
  await cek('telefon');
  await s.getByRole('button', {name: 'Kapat', exact: true}).click();
  await s.getByRole('button', {name: 'Masaüstü simgesi oluştur'}).click();
  assert.equal((await kabuk('masaustu')).length, 1);
  await s.evaluate(() => kabuktan({is: 'masaustu', oldu: true}));
  await s.getByText('Dosely simgesi masaüstünde.').waitFor();
  await s.getByRole('button', {name: 'Geri', exact: true}).click();
  // Kendiliğinden güncelleme: anahtar, yenilikler, yalnız pencere kapalıyken ve hatırlatma uzaktayken istenir.
  await s.evaluate(() => { kabuktan({is: 'bilgi', surum: '1.6', otomatik: true, otoGuncelleme: true}); kabuktan({is: 'guncelleme', yeni: {ad: '1.7', notlar: 'Bir yenilik', inik: true}, durum: ''}); });
  await s.getByRole('button', {name: 'Yeni sürüm var: 1.7'}).click();
  await s.getByText('Bir yenilik').waitFor();
  await cek('guncelleme');
  await s.getByRole('checkbox', {name: 'Kendiliğinden güncellensin'}).click();
  assert.equal((await kabuk('otoGuncelleme'))[0].acik, false);
  await s.evaluate(() => kabuktan({is: 'saat', gorunuyor: true}));
  assert.equal((await kabuk('guncelleArkada')).length, 0);
  await s.evaluate(() => { kabuktan({is: 'bilgi', surum: '1.7', otomatik: true}); kabuktan({is: 'guncelleme', yeni: null, durum: ''}); });
  await s.getByText('Bu sürümde').waitFor();
  adim('ayar klasörleri');
  // Kartların sırası sürükleyerek değişir, gizlenir, geri gelir.
  await ekrana('Ana ekran');
  const sira = () => s.evaluate(() => [...document.querySelectorAll('.duzenle > .tasinan')].map(k => k.dataset.kart));
  const duzenle = async () => { await s.getByRole('button', {name: 'Diğer'}).click(); await s.getByRole('menuitem', {name: 'Kartları düzenle'}).click(); };
  await duzenle();
  assert.deepEqual(await sira(), ['bugun', 'yaklasan']);
  for (const ad of ['Su', 'Adım', 'Uyku']) {
    await s.getByRole('button', {name: 'Kart ekle'}).click();
    await s.getByRole('menuitem', {name: ad, exact: true}).click();
  }
  assert.deepEqual(await sira(), ['bugun', 'yaklasan', 'su', 'adim', 'uyku']);
  const orta = async ad => { const k = await s.locator(`[data-kart=${ad}] .tutamac`).boundingBox(); return [k.x + 40, k.y + k.height / 2]; };
  await s.mouse.move(...await orta('uyku'));
  await s.mouse.down();
  await s.mouse.move(...await orta('adim'), {steps: 8});
  await cek('kart-surukleme');
  await s.evaluate(() => kabuktan({is: 'bilgi', surum: '1.7'})); // Sürüklerken ekran yeniden çizilse de sürer.
  const [bx, by] = await orta('su');
  await s.mouse.move(bx - 10, by, {steps: 5});
  await s.mouse.up();
  assert.deepEqual(await sira(), ['bugun', 'yaklasan', 'uyku', 'su', 'adim']);
  assert.equal(await s.locator('.golge').count(), 0);
  await s.getByRole('button', {name: 'Su kartını taşı'}).press('ArrowUp');
  await bekle(async () => (await sira())[2] === 'su', 'klavyeyle taşıma');
  await s.getByRole('button', {name: 'Adım kartı görünsün'}).click(); // Gizlenen kart düzen bitene kadar yerinde soluk durur.
  assert.equal(await s.locator('.gizlendi').getAttribute('data-kart'), 'adim');
  await cek('kart-duzeni');
  await s.getByRole('button', {name: 'Bitti'}).click();
  assert.deepEqual(await s.locator('.kutucuk .kalin').allTextContents(), ['Su', 'Uyku']);
  await duzenle();
  await s.getByRole('button', {name: 'Bugün kartı görünsün'}).click();
  await s.getByText('Hatırlatmalar sürer.').waitFor();
  await s.getByRole('button', {name: 'Varsayılan düzen'}).click();
  await s.getByRole('button', {name: 'Döndür'}).click();
  assert.deepEqual(await sira(), ['bugun', 'yaklasan']);
  await s.getByRole('button', {name: 'Bitti'}).click();
  adim('kart sırası');
  // Bahçe: buluttaki puan görünür, bilgisayar belgeyi yazmaz.
  await telefon(I + 'g_bahce', {d: JSON.stringify({badges: {seri7: gun(-9)}, days: Object.fromEntries(Array.from({length: 40}, (_, i) => [gun(-100 - i), 15]))}), u, x: false});
  await s.waitForTimeout(500);
  await ekrana('Bahçe');
  await s.locator('.kazanildi', {hasText: '7 gün seri'}).waitFor();
  await s.waitForTimeout(1500);
  await cek('bahce');
  await s.keyboard.press('Escape');
  assert.equal((await oku(I + 'g_bahce')).u, u);
  adim('bahçe');
  await ekrana('Tedavi');
  await cek('ilaclar-karanlik');
  // Saatlere göre miktar.
  await s.locator('article', {hasText: 'Tansiyon ilacı'}).getByRole('button', {name: 'Düzenle', exact: true}).click(); // Kartı daha önce açıldı.
  await s.getByLabel('2. saatte alınan miktar').fill('2,5');
  await s.getByRole('button', {name: 'Tok karnına'}).click();
  await s.getByRole('group', {name: 'Birim'}).evaluate(e => e.scrollIntoView({block: 'center'}));
  await cek('miktar');
  await s.getByLabel('2. saatte alınan miktar').evaluate(e => e.scrollIntoView({block: 'center'}));
  await cek('miktar-saat');
  await s.getByRole('button', {name: 'Kaydet'}).click();
  const tan = await bekle(async () => { const o = JSON.parse((await oku(I + 'm_tan')).d); return o.food === 2 && o; }, 'miktar kaydı');
  assert.deepEqual([tan.unit, tan.note, tan.perDose, tan.amounts, tan.dose], [0, '', 1.75, {540: 1, 1260: 2.5}, '09:00: 1 tablet, 21:00: 2,5 tablet, tok karnına']);
  // İlaç kapatılınca bekleyen dozu "sorulmadı" (skip) diye kapanır; yazarken tanınmayan alanlar korunur.
  const kapananAt = simdi - 3 * 36e5;
  await telefon(I + 'm_kapanan', {d: ilac(new Date(kapananAt).getHours(), 0, {label: 'Kapanan', drug: 'Resmi ad', atc: 'N02', substance: 'x'}), u, x: false, q: JSON.stringify({stock: -1, boxSize: 0, lastTaken: 0}), v: u});
  await telefon(`${I}d_kapanan_${kapananAt}`, {d: JSON.stringify({key: 'kapanan', name: 'Kapanan', at: kapananAt, status: 0, takenAt: 0, used: 0}), u, x: false});
  await s.getByRole('button', {name: 'Kapanan ayrıntıları'}).click();
  await s.getByRole('checkbox', {name: 'Kapanan hatırlatıcısı'}).click();
  const kapanan = await bekle(async () => { const o = JSON.parse((await oku(`${I}d_kapanan_${kapananAt}`)).d); return o.status === 2 && o; }, 'kapanan doz');
  assert.equal(kapanan.skip, true);
  const kapananIlac = JSON.parse((await oku(I + 'm_kapanan')).d);
  assert.deepEqual([kapananIlac.enabled, kapananIlac.drug, kapananIlac.atc, kapananIlac.substance], [false, 'Resmi ad', 'N02', 'x']);
  await ekrana('Ana ekran');
  const gunKarti = s.getByRole('region', {name: 'Günün ilaçları'}), gune = ad => gunKarti.getByRole('button', {name: ad + ' göster'}).click();
  await gune('Dünü');
  const dozu = (ad, durum = '') => gunKarti.getByRole('button', {name: new RegExp(`^${ad}.*${durum}`)});
  await dozu('B12', 'Alındı').waitFor(); // Dünkü kayıt.
  await cek('dun');
  // Dünün dozu düzeltilebilir ve dünün kaydına yazılır.
  await dozu('B12', 'Alındı').click();
  await cek('doz-duzelt');
  await s.getByRole('menuitem', {name: 'Saati düzelt'}).click();
  await s.getByLabel('Alındığı saat').fill('09:15');
  await s.getByRole('button', {name: 'Kaydet'}).click();
  await bekle(async () => { const o = JSON.parse((await oku(`${I}d_b12_${new Date(simdi - G).setHours(8, 0, 0, 0)}`)).d); return o.status === 1 && o.takenAt === new Date(simdi - G).setHours(9, 15, 0, 0); }, 'saat düzeltme');
  await dozu('B12', 'Alındı').click();
  await s.getByRole('menuitem', {name: 'Almadım olarak düzelt'}).click();
  const dunB12 = new Date(simdi - G).setHours(8, 0, 0, 0);
  await bekle(async () => JSON.parse((await oku(`${I}d_b12_${dunB12}`)).d).status === 2, 'dünün düzeltmesi');
  assert.equal((await oku(`${I}d_b12_${dunB12}`)).x, false);
  // Telefonda geçmişten silinen doz kaybolur, planlanan saati "kaçırıldı" diye geri gelmez; silinen ilacın dozu da görünmez.
  const dunDvit = await oku(`${I}d_dvit_${dunB12}`);
  await telefon(`${I}d_dvit_${dunB12}`, {x: true, u: Date.now() + 5});
  await dozu('D vitamini').waitFor({state: 'detached'});
  await telefon(`${I}d_dvit_${dunB12}`, {d: dunDvit.d, x: false, u: Date.now() + 10});
  await dozu('D vitamini', 'Alındı').waitFor();
  const dvit = await oku(I + 'm_dvit');
  await telefon(I + 'm_dvit', {x: true, u: Date.now() + 5});
  await dozu('D vitamini').waitFor({state: 'detached'});
  await ekrana('Tedavi');
  await takvim();
  await s.getByRole('button', {name: new RegExp(`^${new Date(dunB12).getDate()}, `)}).click();
  await s.locator('.cekmece .doz', {hasText: 'D vitamini'}).waitFor();
  await s.keyboard.press('Escape');
  await ekrana('Tedavi');
  await s.locator('.cekmece').waitFor({state: 'detached'});
  await ekrana('Ana ekran');
  await telefon(I + 'm_dvit', {d: dvit.d, x: false, u: Date.now() + 10});
  await gune('Bugünü');
  await gune('Yarını');
  await gunKarti.getByRole('img', {name: /^\d+ doz var$/}).waitFor();
  assert.equal(await dozu('B12', 'Vakti gelmedi').count(), 1);
  assert.equal(await gunKarti.locator('.bekler').count(), 0, 'yarının dozu cevaplanmaz');
  await cek('yarin');
  await gune('Bugünü');
  // Annenin 22:00 ilacının dünkü dozunun kaydı yok.
  await kisiye('Annem');
  await gune('Dünü');
  await dozu('Kalp ilacı', 'Kayıt gelmedi').waitFor();
  await cek('kayit-gelmedi');
  await gune('Bugünü');
  await kisiye('Benim');
  adim('dün ve yarın');

  // Ölçümler, hedefler, adımlar ve acil durum kartı.
  for (let g = 40; g >= 1; g -= 2) await telefon(`${I}o_t${g}`, {d: JSON.stringify({kind: 'bp', at: simdi - g * G, high: 124 + g * 7 % 23, low: 76 + g * 5 % 13, pulse: 70, note: ''}), u, x: false});
  for (let g = 21; g >= 1; g -= 3) await telefon(`${I}o_s${g}`, {d: JSON.stringify({kind: 'sugar', at: simdi - g * G, value: 98 + g * 11 % 31, meal: g % 2 ? 'fasting' : 'after', note: ''}), u, x: false});
  await telefon(I + 'o_yeni', {d: '{"kind":"bilinmeyen","at":5}', u, x: false});
  await telefon(I + 'h_plan', {d: JSON.stringify({high: [0, 135], remind_bp: {every: 2, start: gun(0), times: [540]}, gelecekteki: 'alan'}), u, x: false});
  for (let g = 0; g < 14; g++) await telefon(`${I}w_${gun(-g)}`, {d: JSON.stringify({steps: 2100 + g * 1700 % 6100, goal: 6000}), u, x: false});
  await ekrana('Sağlık');
  await s.locator('.kutucuk', {hasText: 'Tansiyon'}).getByText('hedefin dışında').waitFor();
  await s.locator('.kutucuk', {hasText: 'Adım'}).getByText('2.100 bugün').waitFor();
  await cek('saglik');
  await kutuya('Sağlık', 'Tansiyon');
  const bp = s.locator('main');
  await bp.getByText(/^14 ölçüm/).waitFor();
  await bp.getByText('Hedefin dışında', {exact: true}).first().waitFor();
  await bp.locator('.grafik').hover();
  await bp.locator('p b').waitFor();
  await cek('olcumler');
  await bp.getByRole('button', {name: 'Ölçüm ekle'}).click();
  await s.getByLabel('Büyük').fill('12');
  await s.getByLabel('Küçük', {exact: true}).fill('8');
  await s.getByRole('button', {name: 'Kaydet'}).click();
  await s.getByText('Sayıları üç haneli yaz').waitFor();
  await s.getByLabel('Büyük').fill('128');
  await s.getByLabel('Küçük', {exact: true}).fill('79');
  await cek('olcum-ekle');
  await s.getByRole('button', {name: 'Kaydet'}).click();
  await bp.getByText('128/79').first().waitFor();
  const olcumBelgeleri = async () => (await (await fetch(`${FS}/${I.slice(0, -1)}?pageSize=300`, {headers: sahip})).json()).documents.filter(d => /\/o_[0-9a-f]{32}$/.test(d.name));
  const [yb] = await bekle(async () => { const l = await olcumBelgeleri(); return l.length && l; }, 'ölçüm kaydı'), yo = JSON.parse(yb.fields.d.stringValue);
  assert.deepEqual([yo.kind, yo.high, yo.low, yo.pulse, yo.note], ['bp', 128, 79, 0, '']);
  await bp.getByRole('button', {name: /128\/79/}).first().click();
  await s.getByRole('button', {name: 'Ölçümü sil'}).click();
  await bekle(async () => (await olcumBelgeleri())[0].fields.x.booleanValue, 'ölçüm silme');
  await s.getByRole('button', {name: 'Geri al'}).click();
  await bekle(async () => !(await olcumBelgeleri())[0].fields.x.booleanValue, 'ölçümü geri alma');
  await bp.getByRole('button', {name: 'Tansiyon hedefi ve hatırlatması'}).click();
  await s.getByLabel('Küçük tansiyon, en çok').fill('85');
  await s.getByRole('button', {name: 'Saat ekle'}).click();
  await cek('olcum-hedef');
  await s.getByRole('button', {name: 'Kaydet'}).click();
  const plan = await bekle(async () => { const o = JSON.parse((await oku(I + 'h_plan')).d); return o.low && o; }, 'hedef');
  assert.deepEqual(plan, {high: [0, 135], low: [0, 85], remind_bp: {every: 2, start: gun(0), times: [540, 1260]}, gelecekteki: 'alan'});
  // Boy bir kez sorulur; son kilo üç aydan eski olsa da bulunur.
  await bp.getByRole('button', {name: 'Tüm zamanlar'}).click();
  await bp.getByText(/^21 ölçüm/).waitFor();
  await cek('tansiyon-tumu');
  await kutuya('Sağlık', 'Adım');
  const adimlar = s.locator('main');
  await adimlar.getByText('Haftalık ortalama').waitFor();
  await adimlar.getByRole('button', {name: 'Mesafe ve kalori için boyunu yaz'}).click();
  await s.getByLabel('Boyun kaç santim?').last().fill('170');
  await s.getByRole('button', {name: 'Kaydet'}).click();
  await adimlar.getByText('Yaklaşık 1,5 km').waitFor();
  await adimlar.getByRole('button', {name: 'Kalori için kilonu yaz'}).waitFor();
  assert.equal(JSON.parse((await oku(I + 'h_plan')).d).height, 170);
  await telefon(I + 'o_kilo', {d: JSON.stringify({kind: 'weight', at: simdi - 100 * G, value: 70, note: ''}), u, x: false});
  await adimlar.getByText('1,5 km, yaklaşık 50 kcal').waitFor();
  await cek('adimlar');
  await telefon(I + 'o_kilo', {x: true, u: u + 1});
  await kutuya('Sağlık', 'Şeker');
  await bp.getByRole('button', {name: '30 gün'}).click();
  await bp.getByRole('button', {name: 'Tok', exact: true}).click();
  await bp.getByText(/^3 ölçüm/).waitFor();
  await ekrana('Sağlık');
  await s.getByText('128/79').waitFor();
  await ekrana('Ana ekran');
  await cek('ana');
  await telefon(P + 's_kart', {d: JSON.stringify({name: 'Ahmet Yılmaz', blood: 'A Rh+', yeniAlan: 1}), u, x: false});
  await s.waitForTimeout(500);
  await s.getByRole('button', {name: 'Acil durum kartı'}).click();
  await s.getByText('A Rh+').waitFor();
  await cek('acil-kart');
  await s.getByRole('button', {name: 'Düzenle', exact: true}).click();
  await s.getByLabel('Alerjiler').fill('Penisilin');
  await s.getByRole('button', {name: 'Kaydet'}).click();
  const kart = await bekle(async () => { const o = JSON.parse((await oku(P + 's_kart')).d); return o.allergies && o; }, 'acil kart');
  assert.deepEqual([kart.allergies, kart.blood, kart.yeniAlan], ['Penisilin', 'A Rh+', 1]);
  // Yakının ölçümü de görünür.
  await telefon(`users/${anne}/medicines/o_a`, {d: JSON.stringify({kind: 'bp', at: simdi - 36e5, high: 141, low: 88, pulse: 0, note: ''}), u, x: false});
  await ekrana('Sağlık');
  await kisiye('Annem');
  await s.getByText('141/88').waitFor();
  await kisiye('Benim');
  adim('ölçümler, adımlar, acil durum kartı');

  // Kilo ve su.
  for (let g = 28; g >= 1; g -= 4) await telefon(`${I}o_k${g}`, {d: JSON.stringify({kind: 'weight', at: simdi - g * G, value: Math.round((72 + g * .06 + g % 3 * .2) * 10) / 10, note: ''}), u, x: false});
  await telefon(`${I}i_${gun(-1)}`, {d: JSON.stringify({glasses: 6, goal: 10, ml: 250, yeniAlan: 1}), u, x: false});
  await kutuya('Sağlık', 'Kilo');
  const kilo = s.locator('main'), suKarti = kilo;
  await kilo.getByText(/^7 ölçüm, 24 günde/).waitFor();
  await kilo.getByRole('button', {name: 'Ölçüm ekle'}).click();
  await s.getByLabel('Kilo (kg)').fill('71,85');
  await s.getByRole('button', {name: 'Kaydet'}).click();
  await kilo.getByText('71,9 kg').first().waitFor();
  assert.ok((await olcumBelgeleri()).some(d => { const o = JSON.parse(d.fields.d.stringValue); return o.kind === 'weight' && o.value === 71.9 && !('meal' in o); }));
  await kutuya('Sağlık', 'Su');
  await suKarti.getByText('0 / 10 bardak').waitFor();
  await suKarti.getByRole('button', {name: 'Bardak ekle'}).click();
  await suKarti.getByText('1 / 10 bardak').waitFor();
  await suKarti.getByRole('button', {name: 'Bardak ekle'}).click();
  await suKarti.getByRole('button', {name: 'Bir bardak sil'}).click();
  await suKarti.getByRole('button', {name: 'Su hedefi ve bardak boyu'}).click();
  await s.getByLabel('Günde kaç bardak?').fill('9');
  await s.getByRole('button', {name: 'Kaydet'}).click();
  await suKarti.getByText('1 / 9 bardak').waitFor();
  const suBelgesi = await bekle(async () => { const o = await oku(`${I}i_${gun(0)}`), d = o && JSON.parse(o.d); return d?.goal === 9 && d; }, 'su');
  assert.deepEqual(suBelgesi, {glasses: 1, goal: 9, ml: 250});
  await cek('kilo-su');
  adim('kilo ve su');

  // Belirtiler.
  for (const [g, text, level] of [[1, 'Baş dönmesi', 1], [3, 'Baş dönmesi', 3], [3.1, 'Bulantı', 2]]) await telefon(`${I}b_${text.length}${level}`, {d: JSON.stringify({text, at: simdi - g * G, level, yeniAlan: 1}), u, x: false});
  await kutuya('Tedavi', 'Belirtiler');
  await s.getByText('Bulantı').waitFor();
  await s.getByRole('button', {name: 'Belirti yaz'}).click();
  await s.locator('.cekmece').getByRole('button', {name: 'Baş dönmesi'}).click();
  await s.getByRole('button', {name: 'Orta', exact: true}).click();
  await cek('belirti-ekle');
  await s.getByRole('button', {name: 'Kaydet'}).click();
  await s.getByText('Belirti kaydedildi.').waitFor();
  await cek('belirtiler');
  await s.getByRole('button', {name: /Bulantı/}).click();
  await s.getByRole('button', {name: 'Şiddetli', exact: true}).click();
  await s.getByRole('button', {name: 'Kaydet'}).click();
  const bul = await bekle(async () => { const d = JSON.parse((await oku(I + 'b_72')).d); return d.level === 3 && d; }, 'belirti');
  assert.deepEqual([bul.text, bul.yeniAlan, bul.at], ['Bulantı', 1, simdi - 3.1 * G]);
  await ekrana('Tedavi');
  await takvim();
  await s.locator('.cekmece .doz', {hasText: 'Baş dönmesi'}).waitFor(); // Aynı takvimde.
  await s.locator('.cekmece .doz', {hasText: 'Kilo'}).waitFor();
  await s.keyboard.press('Escape');
  await ekrana('Tedavi');
  adim('belirtiler');

  // Belgeler: resim Windows'tan yüklenir, telefondan gelen açılır.
  await telefon(I + 't_eski', {d: JSON.stringify({kind: 'yeniTur', title: 'Röntgen', day: '2025-03-02', note: 'Sol diz', photos: [], yeniAlan: 1}), u, x: false});
  await kutuya('Tedavi', 'Reçete, rapor');
  await s.getByText('Röntgen').waitFor();
  await kutuya('Tedavi', 'Tahliller');
  await s.getByRole('button', {name: 'Belge ekle'}).click();
  const kagit = await s.evaluate(() => { const c = Object.assign(document.createElement('canvas'), {width: 2400, height: 3200}), x = c.getContext('2d'); x.fillStyle = '#FFF'; x.fillRect(0, 0, 2400, 3200); x.fillStyle = '#222'; x.font = '90px sans-serif';
    ['KAN TAHLİLİ', 'Glukoz   98 mg/dL', 'Hemoglobin   13,9 g/dL', 'B12   310 pg/mL'].forEach((t, i) => x.fillText(t, 200, 400 + i * 220)); return c.toDataURL('image/png').split(',')[1]; });
  await s.locator('.cekmece input[type=file]').setInputFiles({name: 'tahlil.png', mimeType: 'image/png', buffer: Buffer.from(kagit, 'base64')});
  await s.locator('.belgeduzen img').waitFor();
  assert.equal(await s.locator('.belgeduzen img').evaluate(e => e.naturalHeight), 1600);
  await s.getByRole('textbox', {name: 'Adı'}).fill('Kan tahlili');
  await cek('belge-ekle');
  await s.getByRole('button', {name: 'Kaydet'}).click();
  await s.locator('.belgeler img').waitFor();
  await cek('belgeler');
  const belgeler = (await (await fetch(`${FS}/${I.slice(0, -1)}?pageSize=300`, {headers: sahip})).json()).documents.filter(d => d.name.includes('/t_') && !d.name.endsWith('t_eski'));
  const belge = JSON.parse(belgeler[0].fields.d.stringValue);
  assert.deepEqual([belge.kind, belge.title, belge.day, belge.note, belge.photos.length], ['lab', 'Kan tahlili', gun(0), '', 1]);
  assert.ok(await oku(`users/${ben}/medicinePhotos/${belge.photos[0]}`));
  await s.getByRole('button', {name: /Kan tahlili/}).click();
  await s.locator('.belgeresmi img').waitFor();
  await cek('belge');
  await s.getByRole('button', {name: 'Düzenle', exact: true}).click();
  await s.getByRole('button', {name: 'Belgeyi sil'}).click();
  await s.getByRole('button', {name: /Kan tahlili/}).waitFor({state: 'detached'});
  await s.getByRole('button', {name: 'Geri al'}).click();
  await s.getByRole('button', {name: /Kan tahlili/}).waitFor();
  await kutuya('Tedavi', 'Reçete, rapor');
  await s.getByRole('button', {name: /Röntgen/}).click();
  await s.getByRole('button', {name: 'Düzenle', exact: true}).click();
  await s.getByLabel('Not', {exact: true}).fill('Sol diz, eski');
  await s.getByLabel('Bitiş günü (varsa)').fill(gun(3));
  await s.getByRole('button', {name: 'Kaydet'}).click();
  const ron = await bekle(async () => { const d = JSON.parse((await oku(I + 't_eski')).d); return d.note.endsWith('eski') && d; }, 'belge');
  assert.deepEqual([ron.kind, ron.yeniAlan, ron.day, ron.until], ['yeniTur', 1, '2025-03-02', gun(3)]);
  adim('belgeler');

  // Randevuda sorulacaklar, aşılar, tahlil değerleri, uyku, son kullanma tarihi, ilk günler sorusu.
  const belgeler2 = async on => (await (await fetch(`${FS}/${I.slice(0, -1)}?pageSize=300`, {headers: sahip})).json()).documents.filter(d => d.name.split('/').at(-1).startsWith(on)).map(d => ({ad: d.name.split('/').at(-1), x: d.fields.x?.booleanValue, ...JSON.parse(d.fields.d.stringValue)}));
  await telefon(I + 'q_bekleyen', {d: JSON.stringify({text: 'Tahlil gerekli mi?', at: simdi, done: false, answer: '', visit: '', yeniAlan: 1}), u, x: false});
  await kutuya('Tedavi', 'Doktora sorulacaklar');
  await s.getByRole('button', {name: 'Bekleyen 1 soruyu bu randevuya taşı'}).click();
  const tasinan = await bekle(async () => (await belgeler2('q_bekleyen')).find(q => q.visit === 'goz'), 'sorunun taşınması');
  assert.equal(tasinan.yeniAlan, 1);
  await s.getByLabel('Yeni soru').pressSequentially('Gözlük num');
  await telefon(P + 'a_cop', {d: alarm(21, 5, {label: 'Çöpü çıkar', days: 18, everyDays: 1}), u: Date.now(), x: false}); // Yazarken gelen değişiklik yazıyı silmez.
  await s.waitForTimeout(600);
  await s.keyboard.type('aram değişti mi?');
  await s.getByRole('button', {name: 'Ekle', exact: true}).click();
  await s.getByRole('checkbox', {name: 'Gözlük numaram değişti mi?'}).click();
  await s.getByLabel('Gözlük numaram değişti mi? cevabı').fill('Hayır');
  await s.getByLabel('Yeni soru').click();
  await bekle(async () => (await belgeler2('q_')).some(q => q.text === 'Gözlük numaram değişti mi?' && q.done && q.answer === 'Hayır' && q.visit === 'goz'), 'soru ve cevap');
  await cek('sorular');
  await s.getByRole('button', {name: 'Geri', exact: true}).click();
  await s.getByRole('heading', {name: 'Tedavi'}).waitFor();
  await kutuya('Tedavi', 'Randevular');
  await cek('randevular');

  await kutuya('Tedavi', 'Aşılar');
  await cek('bos');
  await s.getByRole('button', {name: 'Aşı ekle'}).click();
  await s.getByRole('button', {name: 'Tetanos'}).click();
  await s.getByLabel('Yapıldığı gün').fill(gun(-300));
  await s.getByLabel('Sonraki dozun günü (varsa)').fill(gun(6));
  await cek('asi-ekle');
  await s.getByRole('button', {name: 'Kaydet'}).click();
  await s.getByRole('button', {name: 'Tetanos yapıldı'}).waitFor();
  await cek('asilar');
  const [asi] = await bekle(async () => { const l = await belgeler2('x_'); return l.length && l; }, 'aşı');
  assert.deepEqual([asi.name, asi.day, asi.next, asi.note], ['Tetanos', gun(-300), gun(6), '']);

  for (const [i, v] of [[1, 6.4], [2, 6.1], [3, 5.9]]) await telefon(`${I}l_h${i}`, {d: JSON.stringify({test: 'hba1c', name: 'HbA1c', unit: '%', value: v, day: gun(-400 + i * 90), note: '', yeniAlan: 1}), u, x: false});
  await kutuya('Tedavi', 'Tahliller');
  await s.getByRole('button', {name: 'Değer ekle'}).click();
  await s.getByLabel('HbA1c', {exact: true}).fill('5,7');
  await s.getByLabel('TSH', {exact: true}).fill('2.1');
  await s.getByLabel('Başka bir değerin adı').fill('Magnezyum');
  await s.locator('.cekmece').getByRole('button', {name: 'Ekle', exact: true}).click();
  await s.keyboard.type('1,9');
  await s.getByLabel('Magnezyum birimi').fill('mg/dL');
  await cek('deger-ekle');
  await s.getByRole('button', {name: 'Kaydet'}).click();
  await s.getByText('3 değer kaydedildi.').waitFor();
  await cek('degerler');
  const degerler = await belgeler2('l_');
  assert.deepEqual(degerler.filter(l => l.day === gun(0)).map(l => [l.test, l.name, l.unit, l.value]).sort((x, y) => x[1].localeCompare(y[1])), [['hba1c', 'HbA1c', '%', 5.7], ['', 'Magnezyum', 'mg/dL', 1.9], ['tsh', 'TSH', 'mU/L', 2.1]]);
  await s.getByRole('button', {name: /HbA1c/}).click();
  await s.locator('.grafik').hover();
  await s.getByText('Sonuçların ne anlama geldiğini doktorun söyler.').waitFor();
  await cek('deger-grafigi');

  for (let g = 1; g < 12; g++) await telefon(`${I}u_${gun(-g)}`, {d: JSON.stringify({bed: new Date(simdi - (g + 1) * G).setHours(23, g * 7 % 60, 0, 0), wake: new Date(simdi - g * G).setHours(7, g * 5 % 60, 0, 0)}), u, x: false});
  await kutuya('Sağlık', 'Uyku');
  await s.getByText('Haftalık ortalama').waitFor();
  await cek('uyku');
  await s.getByRole('button', {name: 'Uyku ekle'}).click();
  await s.getByLabel('Kalktığın gün').fill(gun(-12));
  await s.getByLabel('Yatış saati').fill('23:15');
  await s.getByLabel('Kalkış saati').fill('06:45');
  await s.locator('.cekmece').getByText('7 sa 30 dk').waitFor();
  await s.getByRole('button', {name: 'Kaydet'}).click();
  const uyku = await bekle(() => oku(`${I}u_${gun(-12)}`), 'uyku'), uo = JSON.parse(uyku.d);
  assert.equal(uo.wake - uo.bed, 7.5 * 36e5);

  await telefon(I + 'm_par1', {d: ilac(10, 0, {label: 'Parol', substance: 'Parasetamol'}), u, x: false, q: JSON.stringify({stock: -1, boxSize: 0, lastTaken: 0}), v: u});
  await telefon(I + 'm_par2', {d: ilac(20, 0, {label: 'Minoset', substance: 'parasetamol'}), u, x: false, q: JSON.stringify({stock: -1, boxSize: 0, lastTaken: 0}), v: u});
  await ekrana('Tedavi');
  await s.getByText('aynı etkin maddeyi içeriyor').waitFor();
  await cek('tedavi');
  await s.getByRole('button', {name: 'Tamam, biliyorum'}).click();
  await s.getByText('aynı etkin maddeyi içeriyor').waitFor({state: 'detached'});
  await s.getByRole('button', {name: 'Parol ayrıntıları'}).click();
  await s.locator('article', {hasText: 'Parol'}).getByRole('button', {name: 'Düzenle', exact: true}).click();
  await s.getByLabel('Son kullanma tarihi', {exact: true}).fill(gun(5));
  await s.getByRole('button', {name: 'Son kullanma tarihini ekle'}).click();
  await s.getByRole('checkbox', {name: /Bugün nasılsın/}).click();
  await s.getByLabel('Son kullanma tarihi', {exact: true}).evaluate(e => e.scrollIntoView({block: 'center'}));
  await cek('son-kullanma');
  await s.getByRole('button', {name: 'Kaydet'}).click();
  await bekle(async () => JSON.parse((await oku(I + 'm_par1')).d).expires?.[0] === gun(5), 'son kullanma');
  assert.deepEqual((await bekle(async () => { const l = await belgeler2('y_par1'); return l.length && l; }, 'takip'))[0].from, gun(0));
  adim('sorular, aşılar, tahlil değerleri, uyku, son kullanma');

  // Alınma saatleri: Takvim'in üstünde özet, içinde ilaç başına grafik.
  await s.keyboard.press('Escape');
  for (let g = 1; g < 25; g++) {
    const t = new Date(simdi - g * G); t.setHours(21, 0, 0, 0);
    await telefon(`${I}d_tan_${t.getTime()}`, {d: JSON.stringify({key: 'tan', name: 'Tansiyon ilacı', at: t.getTime(), status: g % 7 === 3 ? 3 : 1, takenAt: g % 7 === 3 || g === 8 ? 0 : t.getTime() + (g * 37 % 90) * dk, used: 1}), u, x: false});
  }
  await ekrana('Tedavi');
  await takvim();
  await cek('takvim');
  await s.getByRole('button', {name: /^Son 30 gün/}).click();
  await s.getByRole('button', {name: /^Tansiyon ilacı, grafiği aç/}).click();
  await s.locator('.grafik[role=img] svg').hover();
  await s.getByText(/21:00 dozu/).waitFor();
  await cek('alinma');
  await s.keyboard.press('Escape');
  await s.keyboard.press('Escape');
  await ekrana('Tedavi');
  adim('alınma saatleri');

  // Doktor özeti tek sayfaya sığar; belirtiler taşarsa kısalır.
  for (let i = 0; i < 70; i++) await telefon(`${I}b_cok${i}`, {d: JSON.stringify({text: 'Şikâyet ' + i, at: simdi - 9 * G - i * 6e5, level: 1 + i % 3}), u, x: false});
  await telefon(P + 's_kart', {d: JSON.stringify({allergies: 'Penisilin', illnesses: 'Yüksek tansiyon', blood: 'A+'}), u: Date.now(), x: false});
  await s.getByRole('button', {name: 'Diğer'}).click();
  await s.getByRole('menuitem', {name: 'İlaçları göster'}).click();
  const ozetKagidi = s.getByRole('article', {name: 'Doktor özeti'});
  await ozetKagidi.getByText('Alerji: Penisilin').waitFor();
  await ozetKagidi.getByText(/^ve \d+ satır daha$/).first().waitFor();
  assert.ok(await ozetKagidi.evaluate(e => e.offsetHeight <= 297 * 96 / 25.4 + 2), 'tek sayfa');
  const pdf = await s.pdf({preferCSSPageSize: true});
  if (resim) await writeFile(`${resim}/doktor-ozeti.pdf`, pdf);
  assert.equal(pdf.toString('latin1').match(/\/Type \/Page\b/g).length, 1, 'yazdırınca tek sayfa');
  await s.getByRole('button', {name: 'Resimli liste'}).click();
  await s.locator('.dizi').first().waitFor();
  for (let i = 0; i < 70; i++) await telefon(`${I}b_cok${i}`, {x: true, u: Date.now()});
  adim('doktor özeti');

  // Yakın takibi: kaçan doz bir kez haber verilir, alınınca bildirim kalkar.
  const ikiSaat = new Date(simdi - 2 * 36e5), kacan = new Date(ikiSaat).setSeconds(0, 0);
  await telefon(`users/${anne}/medicines/m_kacan`, {d: ilac(ikiSaat.getHours(), ikiSaat.getMinutes(), {label: 'Şeker ilacı'}), u, x: false, q: JSON.stringify({stock: 2, boxSize: 0, lastTaken: 0}), v: u});
  const yakinHaberi = ad => bekle(async () => (await kabuk('bildirim')).find(m => m.id === `y_${ad}_${anne}` && /Şeker ilacı/.test(m.baslik + m.metin)), 'yakın bildirimi ' + ad);
  const kd = await yakinHaberi('doz'), ks = await yakinHaberi('stok');
  assert.match(kd.baslik, /^Annem: (ilaç|\d+ doz) alınmadı$/);
  assert.match(kd.metin, /Şeker ilacı: telefonundan haber alınamadı/);
  assert.equal(ks.baslik, 'Annem: Şeker ilacı bitiyor');
  const kacKez = async () => (await kabuk('bildirim')).filter(m => m.id === kd.id && !m.guncelle).length, ilkSayi = await kacKez();
  await s.waitForTimeout(6000);
  assert.equal(await kacKez(), ilkSayi, 'aynı doz yeniden haber verilmez');
  await telefon(`users/${anne}/medicines/d_kacan_${kacan}`, {d: JSON.stringify({key: 'kacan', name: 'Şeker ilacı', at: kacan, status: 1, takenAt: Date.now(), used: 1}), u: Date.now(), x: false});
  await bekle(async () => (await kabuk('bildirimSil')).some(m => m.id === kd.id) || (await kabuk('bildirim')).some(m => m.id === kd.id && m.guncelle && !/Şeker ilacı/.test(m.metin)), 'alınınca kalkması');
  await telefon(`users/${anne}/medicines/e_1`, {d: JSON.stringify({at: Date.now(), text: 'Alarm çaldı ama ekran açılmadı', app: 'Dosely 3.7', device: 'Redmi', crash: '', alarms: '', photos: []}), u: Date.now(), x: false});
  assert.equal((await bekle(async () => (await kabuk('bildirim')).find(m => m.id === `y_hata_${anne}`), 'yakının hatası')).baslik, 'Annem bir hata bildirdi');
  await s.evaluate(d => kabuktan({is: 'dugme', deger: d}), kd.tikla);
  await s.getByRole('button', {name: 'Kişi: Annem'}).waitFor();
  await cek('annem');
  await kisiye('Benim');
  await ekrana('Ayarlar');
  await s.getByRole('button', {name: 'Bildirimler'}).click();
  await cek('yakin-ayarlari');
  await s.getByRole('checkbox', {name: 'Annem: İlacı bitmek üzereyse'}).click();
  await bekle(async () => (await kabuk('bildirimSil')).some(m => m.id === ks.id), 'kapatınca kalkması');
  adim('yakın takibi');

  // Hata bildirme: yakınlarına bakanın bildirimi yalnız kendisine görünür.
  await ekrana('Ayarlar');
  await cek('ayarlar-yeni');
  await s.getByRole('button', {name: 'Hata bildir'}).click();
  await s.getByText('Alarm çaldı ama ekran açılmadı').waitFor();
  await s.getByRole('button', {name: 'Hata bildir'}).last().click();
  await s.getByLabel('Ne oldu?').fill('Bildirim geç çıktı');
  await s.locator('.cekmece input[type=file]').setInputFiles('/tmp/karekod-foto.png');
  await s.locator('.hataonizleme').waitFor();
  await cek('hata-bildir');
  await s.getByRole('button', {name: 'Gönder'}).click();
  await s.getByText('Bildirim geç çıktı').waitFor();
  const gizliHata = await bekle(async () => (await (await fetch(`${FS}/${P.slice(0, -1)}?pageSize=200`, {headers: sahip})).json()).documents.find(d => d.name.includes('/s_e_')), 'hata belgesi');
  const hb = JSON.parse(gizliHata.fields.d.stringValue);
  assert.deepEqual([hb.text, hb.alarms, hb.photos.length], ['Bildirim geç çıktı', '', 1]);
  assert.ok(await oku(`users/${ben}/notePhotos/${hb.photos[0]}`));
  await s.locator('.hataresmi').waitFor();
  await cek('hatalar');
  adim('hata bildirme');

  // Kullanılmayan bölüm menüden, kartlardan ve aramadan kalkar; kayıtları durur.
  await ekrana('Ayarlar');
  await s.getByRole('button', {name: 'Gün ve bölümler'}).click();
  await cek('bolumler');
  for (const ad of ['Aşılar', 'Notlar']) await s.getByRole('checkbox', {name: ad, exact: true}).click();
  assert.equal(await s.locator('nav').getByRole('button', {name: 'Notlar'}).count(), 0);
  await ekrana('Tedavi');
  assert.equal(await s.locator('.kutucuk', {hasText: 'Aşılar'}).count(), 0);
  await ekrana('Ayarlar');
  await s.getByRole('button', {name: 'Gün ve bölümler'}).click();
  for (const ad of ['Aşılar', 'Notlar']) await s.getByRole('checkbox', {name: ad, exact: true}).click();
  await s.getByLabel('Yeni gün başlangıcı').fill('04:30');
  assert.equal(await s.evaluate(() => localStorage.getItem('gun.basi')), '270');
  await s.getByLabel('Yeni gün başlangıcı').fill('05:00');
  // Telefona ait k_ belgelerine dokunulmaz.
  for (const id of ['k_onay', 'k_surum']) assert.deepEqual([(await oku(I + id)).u, (await oku(I + id)).x], [u, false], id);
  adim('bölümler ve k_ belgeleri');

  // Yaklaşan listesi ve Ara.
  await ekrana('Ana ekran');
  const yaklasan = s.getByRole('region', {name: 'Yaklaşan'});
  await cek('ana-yeni');
  if (await yaklasan.locator('.dahasi').count()) await yaklasan.locator('.dahasi').click();
  for (const yazi of ['Göz doktoru', 'Röntgen', 'Parol']) await yaklasan.getByText(yazi).first().waitFor();
  await yaklasan.getByText('Tetanos aşısı').waitFor();
  await cek('ana-son');
  await s.keyboard.press('Control+f');
  await s.keyboard.type('TAHLIL');
  await s.getByRole('button', {name: /Kan tahlili/}).waitFor();
  await s.getByRole('button', {name: 'Tahliller'}).waitFor();
  await telefon(P + 'a_cop', {d: alarm(21, 0, {label: 'Çöpü çıkar', days: 18, everyDays: 1}), u: Date.now(), x: false});
  await s.waitForTimeout(500);
  await s.keyboard.type(' ge'); // Yeniden çizilince imleç yazının sonunda kalır.
  assert.equal(await s.getByLabel('Aranacak yazı').inputValue(), 'TAHLIL ge');
  await cek('ara');
  await s.getByLabel('Aranacak yazı').fill('parol');
  await s.getByRole('button', {name: /^Parol/}).click();
  await s.getByRole('heading', {name: 'Tedavi'}).waitFor();
  await ekrana('Nöbetçi eczane');
  assert.match((await kabuk('ac')).at(-1).adres, /^https:\/\/www\.turkiye\.gov\.tr\/saglik-titck-nobetci-eczane/);
  adim('yaklaşan ve ara');

  // Bilgisayardan erteleme: bildirimdeki süreyle ve Ana ekrandan. Telefonun susacağı alanlar yazılır.
  if (Date.now() % 60_000 > 45_000) await s.waitForTimeout(60_500 - Date.now() % 60_000);
  const en = new Date(), eat = Math.floor(en / dk) * dk;
  await telefon(P + 'a_ert', {d: alarm(en.getHours(), en.getMinutes(), {label: 'Fırın', everyDays: 1, snoozeMinutes: 20}), u, x: false});
  await telefon(I + 'm_ertil', {d: ilac(en.getHours(), en.getMinutes(), {label: 'Ertelenen'}), u, x: false, q: JSON.stringify({stock: -1, boxSize: 0, lastTaken: 0}), v: u});
  const eb = await bekle(async () => (await kabuk('bildirim')).find(m => m.id === `a_ert_${eat}`), 'ertelenecek alarm');
  assert.equal(eb.sure, '20');
  assert.ok(eb.sureler.some(x => x.dk === '20') && eb.resim);
  const ertele = eb.dugmeler.find(d => d.yazi === 'Ertele').is;
  await s.evaluate(d => kabuktan({is: 'dugme', deger: d}), ertele + '/30');
  const er = JSON.parse((await bekle(() => oku(P + 'r_ert'), 'erteleme')).d);
  assert.equal(er.at, eat);
  assert.ok(Math.abs(er.until - Date.now() - 30 * dk) < 15_000, 'yarım saat');
  await bekle(async () => (await kabuk('bildirimSil')).some(m => m.id === eb.id), 'ertelenen bildirimin kalkması');
  await ekrana('Ana ekran');
  await gunKarti.locator('.saatgrubu', {hasText: 'Ertelenen'}).getByRole('button', {name: /ilaçlarını ertele$/}).click();
  await s.getByRole('menuitem', {name: '15 dakika sonra'}).click();
  const ed = await bekle(async () => { const o = await oku(`${I}d_ertil_${eat}`), d = o && JSON.parse(o.d); return d?.until && d; }, 'doz erteleme');
  assert.equal(ed.status, 0);
  assert.ok(Math.abs(ed.until - Date.now() - 15 * dk) < 15_000);
  await gunKarti.getByText(/^Ertelendi: /).waitFor();
  await cek('ertelendi');
  // Büyük resim gözle de bakılsın diye saklanır.
  if (resim) await (await import('node:fs/promises')).writeFile(`${resim}/bildirim-resmi.png`, Buffer.from(eb.resim.veri, 'base64'));
  adim('bilgisayardan erteleme');

  // Telefonda birlikte ertelenen ilaçlar birkaç milisaniye arayla gelir: tek bildirim, cevaplanan sessizce çıkar, erteleme aynı ana.
  const cift = Date.now() - 50, ciftli = async () => (await kabuk('bildirim')).filter(m => /Çift/.test(m.baslik + m.metin));
  for (const [i, k] of ['c1', 'c2', 'c3'].entries()) await telefon(`${I}d_${k}_${eat}`, {d: JSON.stringify({key: k, name: 'Çift ' + k, at: eat, status: 0, takenAt: 0, used: 0, until: cift + i * 7}), u: Date.now()});
  await fetch(FS + ':commit', {method: 'POST', headers: sahip, body: JSON.stringify({writes: ['c1', 'c2', 'c3'].map(k => ({update: {name: `projects/demo-dosely/databases/(default)/documents/${I}m_${k}`,
    fields: {d: deger(ilac(en.getHours(), en.getMinutes(), {label: 'Çift ' + k})), u: deger(u), x: deger(false), q: deger(JSON.stringify({stock: -1, boxSize: 0, lastTaken: 0})), v: deger(u)}}, updateTransforms: [{fieldPath: 's', setToServerValue: 'REQUEST_TIME'}]}))})});
  const [tb] = await bekle(async () => { const l = await ciftli(); return l.length && l; }, 'toplu bildirim');
  assert.ok(['c1', 'c2', 'c3'].every(k => (tb.baslik + tb.metin).includes('Çift ' + k)) && !tb.guncelle, JSON.stringify(tb));
  await telefon(`${I}d_c1_${eat}`, {d: JSON.stringify({key: 'c1', name: 'Çift c1', at: eat, status: 1, takenAt: Date.now(), used: 1, until: 0}), u: Date.now()});
  const kalan2 = await bekle(async () => (await ciftli())[1], 'kalanlarla yenilenen bildirim');
  assert.ok(kalan2.guncelle && kalan2.id === tb.id && !/c1/.test(kalan2.baslik + kalan2.metin), JSON.stringify(kalan2));
  await s.evaluate(d => kabuktan({is: 'dugme', deger: d + '/10'}), tb.dugmeler.find(d => d.yazi === 'Ertele').is); // Eski bildirimin düğmesi alınanı bozmaz.
  const [u2, u3] = await bekle(async () => { const l = await Promise.all(['c2', 'c3'].map(async k => JSON.parse((await oku(`${I}d_${k}_${eat}`)).d).until)); return l.every(x => x > Date.now()) && l; }, 'toplu erteleme');
  assert.equal(u2, u3);
  assert.equal(JSON.parse((await oku(`${I}d_c1_${eat}`)).d).status, 1);
  assert.equal((await ciftli()).length, 2);
  adim('aynı saatin ilaçları tek bildirimde');
  await s.getByRole('button', {name: 'Diğer'}).first().waitFor();
  await s.setViewportSize({width: 760, height: 620});
  await cek('ana-dar');
  await ekrana('Sağlık');
  await cek('saglik-dar');
  await ekrana('Tedavi');
  await cek('ilaclar-dar');
  await s.locator('.yan').getByRole('button', {name: 'Ayarlar', exact: true}).click();
  await s.getByRole('button', {name: 'Hesap'}).click();
  await s.getByRole('button', {name: 'Çıkış yap'}).click();
  await s.getByRole('button', {name: 'Çıkış yap'}).last().click();
  await s.getByLabel('E-posta adresin').waitFor();
  adim('paylaşım, ayarlar, çıkış');

  // Üye olurken onay kutusu işaretlenmeden hesap açılmaz; işaret, adres doğrulanınca hesaba yazılır.
  await s.getByRole('button', {name: 'Gizlilik metni'}).click();
  await s.getByText('Tıbbi tavsiye değildir').waitFor();
  await cek('gizlilik');
  await s.keyboard.press('Escape');
  await s.getByRole('button', {name: 'Hesabım yok, üye ol'}).click();
  await s.getByLabel('Adın').fill('Yeni');
  await s.getByLabel('E-posta adresin').fill('yeni@ornek.com');
  await s.getByLabel(/^Parola belirle/).fill('parola1');
  await cek('uye-ol');
  await s.getByRole('button', {name: 'Üye ol', exact: true}).click();
  await s.getByText('onay kutusunu işaretle').waitFor();
  await s.getByRole('checkbox').check();
  await s.getByRole('button', {name: 'Üye ol', exact: true}).click();
  await s.getByRole('button', {name: 'Doğruladım'}).waitFor();
  const yeniHesap = (await (await fetch(`${AUTH}/identitytoolkit.googleapis.com/v1/projects/demo-dosely/accounts:query`, {method: 'POST', headers: sahip, body: '{}'})).json()).userInfo.find(x => x.email === 'yeni@ornek.com');
  await fetch(`${AUTH}/identitytoolkit.googleapis.com/v1/projects/demo-dosely/accounts:update`, {method: 'POST', headers: sahip, body: JSON.stringify({localId: yeniHesap.localId, emailVerified: true})});
  await s.getByRole('button', {name: 'Doğruladım'}).click();
  await s.getByRole('heading', {name: 'Ana ekran'}).waitFor();
  const uyeOnayi = JSON.parse((await bekle(() => oku(`users/${yeniHesap.localId}/private/s_onay`), 'üyelik onayı')).d);
  assert.deepEqual([uyeOnayi.version, uyeOnayi.uid], [1, yeniHesap.localId]);
  await s.waitForTimeout(500);
  assert.equal(await s.getByText('Onayın gerekiyor').count(), 0);
  // Onayı geri alan çıkış yapar; belge "geri alındı" diye kalır.
  await ekrana('Ayarlar');
  await s.getByRole('button', {name: 'Hesap'}).click();
  await s.getByRole('button', {name: 'Gizlilik metni'}).click();
  await s.getByRole('button', {name: 'Onayımı geri al'}).click();
  await s.getByRole('dialog', {name: 'Onay vermeden devam et'}).getByRole('button', {name: 'Çıkış yap'}).click();
  await s.getByLabel('E-posta adresin').waitFor();
  assert.equal(JSON.parse((await oku(`users/${yeniHesap.localId}/private/s_onay`)).d).version, 0);
  await fetch(`${AUTH}/identitytoolkit.googleapis.com/v1/projects/demo-dosely/accounts:delete`, {method: 'POST', headers: sahip, body: JSON.stringify({localId: yeniHesap.localId})});
  adim('üyelik onayı ve geri alma');

  // Hesap silme. 300'den çok belge de bitene kadar silinir, yakının kayıtlarına dokunulmaz.
  await Promise.all(Array.from({length: 320}, (_, i) => telefon(`${I}d_eski_${i + 1}`, {d: '{}', u})));
  await telefon(`users/${ben}/notePhotos/1_a.jpg`, {b: 'x'});
  await telefon(`users/${ben}/medicinePhotos/1_b.jpg`, {b: 'x'});
  await s.getByLabel('E-posta adresin').fill('ben@ornek.com');
  await s.getByLabel('Parola').fill('parola1');
  await s.getByRole('button', {name: 'Giriş yap', exact: true}).click();
  await s.locator('.yan').getByRole('button', {name: 'Ayarlar', exact: true}).click();
  await s.getByRole('button', {name: 'Hesap'}).click();

  // Önce 14 günlük bekleme: istek, iptal, süre.
  await telefon(`users/${ben}`, {email: 'ben@ornek.com', name: 'Ahmet Yılmaz', helpers: ['anne@ornek.com']}, false);
  await s.getByText('anne@ornek.com').first().waitFor();
  const silDugmesi = s.getByRole('button', {name: 'Hesabı sil', exact: true}), istekPenceresi = s.getByRole('dialog', {name: 'Hesap silinsin mi?'});
  const silmeIste = async yazi => {
    await silDugmesi.click();
    const evet = istekPenceresi.getByRole('button', {name: 'Hesabı sil'});
    assert.ok(await evet.isDisabled(), 'SİL yazılmadan silinmez');
    await istekPenceresi.getByLabel('Onay kutusu').fill('sill');
    assert.ok(await evet.isDisabled());
    await istekPenceresi.getByLabel('Onay kutusu').fill(yazi);
    await cek('hesap-sil');
    await evet.click();
  };
  await s.route('**/*:commit', y => y.abort());
  await silmeIste('sil');
  await s.getByText('Hesap silinmedi. İnternete ulaşılamadı.').waitFor();
  await s.unroute('**/*:commit');
  assert.equal(await oku(P + 's_sil'), null);
  await silmeIste('SİL');
  const bekleme = s.getByText('Hesabın 14 gün sonra silinecek'), iptal = s.getByRole('button', {name: 'Silmeyi iptal et'});
  await bekleme.waitFor();
  await cek('hesap-silinecek');
  const sil1 = await oku(P + 's_sil');
  assert.equal(sil1.x, false);
  assert.deepEqual(JSON.parse(sil1.d), {helpers: 'anne@ornek.com'});
  assert.deepEqual((await oku(`users/${ben}`)).helpers, {arrayValue: {}});
  // Beklerken gelen kayıt görünmez, bildirim çıkmaz; yeniden açılınca da bekler.
  const once = (await kabuk('bildirim')).length, sn = new Date();
  await telefon(P + 'a_bekleyen', {d: alarm(sn.getHours(), sn.getMinutes(), {everyDays: 1, label: 'Beklerken gelen'}), u: Date.now(), x: false});
  await s.waitForTimeout(6000);
  assert.equal((await kabuk('bildirim')).length, once);
  assert.equal(await s.getByText('Beklerken gelen').count(), 0);
  await s.reload();
  await bekleme.waitFor();
  await iptal.click();
  await s.getByText('Silme iptal edildi').waitFor();
  await s.getByRole('button', {name: 'Hatırlatmalar'}).click();
  await s.getByText('Beklerken gelen').first().waitFor();
  assert.equal((await oku(P + 's_sil')).x, true);
  assert.deepEqual((await oku(`users/${ben}`)).helpers, {arrayValue: {values: [{stringValue: 'anne@ornek.com'}]}});
  adim('hesap silme isteği ve iptal');

  // İstek ve iptal telefondan gelir.
  const silmeKoy = async (gunOnce, x = false) => {
    const y = await fetch(`${FS}:commit`, {method: 'POST', headers: sahip, body: JSON.stringify({writes: [{update: {name: `projects/demo-dosely/databases/(default)/documents/${P}s_sil`,
      fields: {d: deger('{"helpers":"anne@ornek.com"}'), u: deger(Date.now()), x: deger(x), s: {timestampValue: new Date(Date.now() - gunOnce * G).toISOString()}}}}]})});
    assert.equal(y.status, 200);
  };
  await silmeKoy(4);
  await s.getByText('Hesabın 10 gün sonra silinecek').waitFor();
  await silmeKoy(0, true);
  await s.getByRole('button', {name: 'Hatırlatmalar'}).waitFor();
  adim('telefondan gelen silme isteği ve iptal');

  // Bilgisayardaki eski kopya bekliyor derken istek başka cihazda iptal edilmişse, süre dolmuş olsa da silinmez.
  await silmeKoy(13.9999);
  await s.getByText('Hesabın bugün silinecek').waitFor();
  await s.goto('about:blank');
  await silmeKoy(20, true);
  await s.waitForTimeout(9000); // Kopyadaki isteğin de süresi dolsun.
  await s.goto('http://localhost:8181/');
  await s.getByRole('button', {name: 'Hatırlatmalar'}).waitFor();
  await s.waitForTimeout(1500);
  assert.ok(await oku(P + 'a_su'), 'iptal edilen hesap silinmez');
  adim('iptal edilmiş istek hesabı silmez');

  await s.locator('.yan').getByRole('button', {name: 'Ayarlar', exact: true}).click();
  await s.getByRole('button', {name: 'Hesap'}).click();
  await silmeIste('SIL');
  await bekleme.waitFor();
  const eskit = async yol => {
    const y = await yol.fetch(), o = await y.json(), [a, b, i] = o.id_token.split('.');
    const k = JSON.parse(Buffer.from(b, 'base64url'));
    k.auth_time -= 600;
    o.id_token = o.access_token = [a, Buffer.from(JSON.stringify(k)).toString('base64url'), i].join('.');
    await yol.fulfill({response: y, json: o});
  };
  await s.route('**/securetoken.googleapis.com/**', eskit);
  const hemen = s.getByRole('button', {name: 'Beklemeden hemen sil'});
  await hemen.click();
  await s.getByRole('dialog', {name: 'Önce yeniden giriş yap'}).waitFor();
  await cek('hesap-yeniden-gir');
  await s.getByRole('button', {name: 'Vazgeç'}).click();
  await s.unroute('**/securetoken.googleapis.com/**', eskit);
  await hemen.click();
  const onay = s.getByRole('dialog', {name: 'Hesap hemen silinsin mi?'});
  await onay.waitFor();
  await cek('hesap-hemen-sil');
  await onay.getByRole('button', {name: 'Vazgeç'}).click();
  assert.ok(await oku(`users/${ben}`), 'vazgeçince silinmez');
  const onayla = async () => {
    await hemen.click();
    await onay.getByLabel('Onay kutusu').fill('SİL');
    await onay.getByRole('button', {name: 'Hemen sil'}).click();
  };
  // Sunucuya ulaşılamazsa hesap durur ve yeniden denenebilir.
  await s.route('**/*:commit', y => y.abort());
  await onayla();
  await s.getByText('Hesap silinemedi.').waitFor();
  await s.unroute('**/*:commit');
  await onayla();
  await s.getByText('Hesabın ve buluttaki kayıtların silindi.').waitFor();
  await s.getByLabel('E-posta adresin').waitFor();
  await s.waitForTimeout(1500); // Silinen profil geri yazılmamalı.
  for (const k of ['private', 'notePhotos', 'medicines', 'medicinePhotos']) {
    assert.deepEqual(await (await fetch(`${FS}/users/${ben}/${k}?pageSize=5`, {headers: sahip})).json(), {}, k);
  }
  assert.equal(await oku(`users/${ben}`), null);
  assert.ok(await oku(`users/${anne}/medicines/m_an`));
  const kalan = await (await fetch(`${AUTH}/identitytoolkit.googleapis.com/v1/projects/demo-dosely/accounts:query`, {method: 'POST', headers: sahip, body: '{}'})).json();
  assert.deepEqual(kalan.userInfo.map(x => x.email).sort(), ['anne@ornek.com', 'kizi@ornek.com']);
  adim('hesabı hemen silme');

  // Süresi dolan hesap kendiliğinden silinir; girişi eski olunca giriş adresi kalabilir ama kayıt kalmaz.
  const A = `users/${anne}/`;
  await s.getByLabel('E-posta adresin').fill('anne@ornek.com');
  await s.getByLabel('Parola').fill('parola1');
  await s.getByRole('button', {name: 'Giriş yap', exact: true}).click();
  await s.getByRole('button', {name: 'Tedavi', exact: true}).waitFor();
  await s.waitForTimeout(1000); // Emülatör, dinleme kurulurken aynı anda yazılan belgeyi bazen hiç bildirmiyor.
  const eskiIstek = await fetch(`${FS}:commit`, {method: 'POST', headers: sahip, body: JSON.stringify({writes: [{update: {name: `projects/demo-dosely/databases/(default)/documents/${A}private/s_sil`,
    fields: {d: deger('{"helpers":""}'), u: deger(simdi), x: deger(false), s: {timestampValue: new Date(Date.now() - 14 * G - 1000).toISOString()}}}}]})});
  assert.equal(eskiIstek.status, 200);
  await s.getByLabel('E-posta adresin').waitFor();
  await s.waitForTimeout(1500);
  assert.equal(await oku(A + 'medicines/m_an'), null);
  assert.equal(await oku(A + 'private/s_sil'), null);
  assert.equal(await oku(`users/${anne}`), null);
  adim('süresi dolan hesap');
  assert.deepEqual(hatalar, []);
  console.log('HEPSİ GEÇTİ');
} catch (e) {
  console.error(e.message, hatalar.slice(0, 5));
  await s.screenshot({path: '/tmp/hata.png', timeout: 5000}).catch(() => {});
  process.exitCode = 1;
} finally {
  await tarayici.close();
  sunucu.close();
}
