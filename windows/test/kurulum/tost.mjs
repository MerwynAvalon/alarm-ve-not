import {chromium} from 'playwright-core';
import {readFileSync} from 'node:fs';
const [id, deger] = process.argv.slice(2), uyu = ms => new Promise(r => setTimeout(r, ms));
let t;
for (let i = 0; !t; i++) try { t = await chromium.connectOverCDP('http://127.0.0.1:9222'); } catch (e) { if (i > 15) throw e; await uyu(1000); }
let s;
for (let i = 0; !(s = t.contexts()[0].pages()[0]) && i < 30; i++) await uyu(500);
await uyu(3000);
await s.evaluate(m => chrome.webview.postMessage(m), {is: 'bildirim', id, baslik: 'Tansiyon ilacı', metin: '1 tablet, tok karnına', alt: '09:00', kalici: true, tikla: 'ac/ana', resim: {ad: id + '.png', veri: readFileSync('ornek.png').toString('base64')},
  sure: '20', sureler: [5, 10, 20, 60].map(dk => ({dk: String(dk), yazi: dk + ' dakika sonra'})), dugmeler: [{yazi: 'Aldım', is: 'aldim/' + deger}, {yazi: 'Ertele', is: 'ertele/' + deger}]});
await uyu(3000);
process.exit(0);
