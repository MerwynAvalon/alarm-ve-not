// Çalışan uygulamaya WebView2'nin hata ayıklama kapısından bağlanır.
import {chromium} from 'playwright-core';
import {execSync} from 'node:child_process';
import {existsSync, rmSync} from 'node:fs';
const bak = (ad, k, ek = '') => console.log((k ? 'GECTI  ' : 'KALDI  ') + ad, k ? '' : ek);
const uyu = ms => new Promise(r => setTimeout(r, ms));
let t;
for (let i = 0; !t; i++) {
  try { t = await chromium.connectOverCDP('http://127.0.0.1:9222'); } catch (e) { if (i > 15) throw e; await uyu(1000); }
}
let s;
for (let i = 0; !(s = t.contexts()[0].pages()[0]) && i < 30; i++) await uyu(500); // Yavaş makinede sayfa bağlantıdan sonra gelir.
bak('giris ekrani', await s.getByRole('button', {name: 'Google ile giriş yap'}).waitFor({timeout: 15000}).then(() => true, () => false), s.url());
await s.evaluate(() => {
  globalThis.gelenler = [];
  chrome.webview.addEventListener('message', e => gelenler.push(e.data));
});
const yolla = m => s.evaluate(m => chrome.webview.postMessage(m), m);
const tostlar = () => execSync(`powershell -NoProfile -Command "[Windows.UI.Notifications.ToastNotificationManager,Windows.UI.Notifications,ContentType=WindowsRuntime] > $null; [Windows.UI.Notifications.ToastNotificationManager]::History.GetHistory('Dosely.Windows') | ForEach-Object { $_.Tag; $_.Content.GetXml() }"`).toString();
await uyu(6000);
bak('saat arka planda geliyor', await s.evaluate(() => gelenler.some(m => m.is === 'saat')));
const png = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';
await yolla({is: 'bildirim', id: 'm_1', baslik: 'Tansiyon ilacı <&>', metin: '1 tablet, tok karnına', alt: '09:00', kalici: true, tikla: 'ac/ilaclar', resim: {ad: 'a.png', veri: png}, dugmeler: [{yazi: 'Aldım', is: 'aldim/k.1'}]});
await yolla({is: 'bildirim', id: 'a_2', baslik: 'Silinecek', metin: '', kalici: true, tikla: 'ac/alarmlar', dugmeler: []});
await uyu(2500);
let h = tostlar();
bak('bildirim cikti', h.includes('m_1') && h.includes('a_2'), h);
bak('bildirim icerigi', h.includes('dosely-pc:aldim/k.1') && h.includes('scenario="reminder"') && h.includes('a.png'), h);
await yolla({is: 'bildirimSil', id: 'a_2'});
await uyu(1000);
h = tostlar();
bak('baska cihazda kapatilinca kalkiyor', h.includes('m_1') && !h.includes('a_2'), h);
execSync('start "" "dosely-pc:aldim/k.1"', {shell: 'cmd.exe'});
await uyu(2500);
bak('dugme uygulamaya ulasti', await s.evaluate(() => gelenler.some(m => m.is === 'dugme' && m.deger === 'aldim/k.1')), JSON.stringify(await s.evaluate(() => gelenler)));

// Gerçek sunucu: yanlış parola yanıtı gelmeli (adres kimseye ait değil).
await s.getByLabel('E-posta adresin').fill('yok@ornek.invalid');
await s.getByLabel('Parola').fill('yanlis1');
await s.getByRole('button', {name: 'Giriş yap', exact: true}).click();
bak('sunucuya ulasiyor', await s.getByText('E-posta ya da parola yanlış.').waitFor({timeout: 15000}).then(() => true, () => false), await s.locator('#haber').innerText());

const masaustu = execSync('powershell -NoProfile -Command "[Environment]::GetFolderPath(\'DesktopDirectory\')"').toString().trim() + '\\Dosely.lnk';
rmSync(masaustu, {force: true});
await yolla({is: 'masaustu'});
await uyu(1500);
bak('masaustu simgesi', existsSync(masaustu) && await s.evaluate(() => gelenler.some(m => m.is === 'masaustu' && m.oldu)));

await yolla({is: 'google'});
await uyu(5000);
const satir = execSync('powershell -NoProfile -Command "Get-CimInstance Win32_Process | ForEach-Object CommandLine"').toString().match(/http:\/\/localhost:\d+\/[0-9a-f]{48}\//);
bak('giris sayfasi tarayicida acildi', !!satir);
if (satir) {
  const a = satir[0], k = a.split('/').slice(0, 3).join('/');
  const y = await fetch(a), g = await y.text();
  bak('giris sayfasi', y.status === 200 && g.includes('Google hesabını seç'));
  bak('yanlis yol kapali', (await fetch(k + '/bitti', {method: 'POST', body: '{}', headers: {Origin: k}})).status === 404);
  bak('yabanci koken kapali', (await fetch(a + 'bitti', {method: 'POST', body: '{}', headers: {Origin: 'https://kotu.example'}})).status === 404);
  bak('dogru koken acik', (await fetch(a + 'bitti', {method: 'POST', body: JSON.stringify({idToken: 'x', accessToken: 'y'}), headers: {Origin: k}})).status === 200);
  await uyu(1500);
  bak('giris anahtari uygulamaya ulasti', await s.evaluate(() => gelenler.some(m => m.is === 'googleGiris' && m.idToken === 'x')));
}
await yolla({is: 'guncellemeBak'});
await uyu(5000);
bak('yeni surum bulundu', await s.evaluate(() => gelenler.some(m => m.is === 'guncelleme' && m.yeni?.ad === '1.5')), JSON.stringify(await s.evaluate(() => gelenler.filter(m => m.is === 'guncelleme'))));
await yolla({is: 'guncelle'}); // Buradan sonrası dene.ps1 içinde denetlenir.
process.exit(0);
