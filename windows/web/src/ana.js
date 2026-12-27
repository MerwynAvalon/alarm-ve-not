// Ana ekran: günün özeti.
import * as M from './model.js';
import * as B from './bulut.js';
import {h, simge, dugme} from './arayuz.js';
import {kisi, kisiler} from './kisi.js';
import {bugunKarti, randevuKarti, kutuUyarisi} from './ilaclar.js';
import {sonOlcumler, suKarti, adimKarti} from './olcumler.js';
import {sonBelirtiler} from './belirtiler.js';
import {acilKart} from './kart.js';
import {kartlar, kartDugmesi} from './kartlar.js';
import {bahceKarti} from './bahce.js';

export function anaEkran() {
  const simdi = Date.now(), k = kisi(), ben = k === B.durum.ben;
  if (!k.hazir) return [h('header.baslik', h('h1', 'Ana ekran')), h('div.govde', kisiler(), h('p.bos', 'Kayıtların geliyor…'))];
  const biten = [...k.ilaclar.values()].filter(i => M.bitiyorMu(i.a, i.adet, simdi));
  return [h('header.baslik', h('h1', 'Ana ekran'), ben && dugme('Acil durum kartı', acilKart, {ikon: 'sos'}), kartDugmesi('ana')),
    h('div.govde', kisiler(), kartlar('ana', [
      {id: 'seri', ad: 'Seri', sutun: 0, e: seri(k, simdi)},
      {id: 'bugun', ad: 'Bugünün ilaçları', sutun: 0, e: bugunKarti(k, simdi)},
      {id: 'bahce', ad: 'Bahçe', sutun: 0, e: bahceKarti(k, simdi)},
      {id: 'biten', ad: 'Biten ilaçlar', sutun: 0, e: biten.length > 0 && h('section.kart', h('h2.altbaslik', 'Biten ilaçlar'), biten.map(i => h('div.uye', h('div.kalin', i.a.label), kutuUyarisi(k, i, simdi))))},
      {id: 'olcum', ad: 'Son ölçümler', sutun: 1, e: sonOlcumler(k, simdi)},
      {id: 'su', ad: 'Su', sutun: 1, e: suKarti(k, simdi)},
      {id: 'adim', ad: 'Adımlar', sutun: 1, e: adimKarti(k, simdi)},
      {id: 'randevu', ad: 'Randevular', sutun: 1, e: randevuKarti(k, simdi)},
      {id: 'belirti', ad: 'Belirtiler', sutun: 1, e: sonBelirtiler(k, simdi)},
      {id: 'alarm', ad: 'Hatırlatmalar', sutun: 1, e: ben && siradakiAlarm(simdi)}]))];
}

/** Bütün dozların alındığı günler; iki günden kısası söylenmez. */
function seri(k, simdi) {
  const n = M.seri([...k.ilaclar.values()], k.dozlar, simdi);
  if (n > 80) B.eskiGecmis(k).catch(e => console.warn(e)); // Seri, kendiliğinden inen üç aydan uzun olabilir.
  return n > 1 && h('p.seri.kart', simge('flame'), h('span', h('b', n + ' gündür'), ' bütün ilaçlar alındı'));
}

/** Normal alarmların sıradaki ikisi. */
function siradakiAlarm(simdi) {
  const liste = [...B.durum.alarmlar.values()].filter(k => k.a.enabled).map(k => ({k, an: M.sonraki(k.a, simdi)})).filter(x => x.an !== null).sort((x, y) => x.an - y.an);
  return liste.length > 0 && h('section.kart', h('h2.altbaslik', 'Hatırlatmalar'),
    liste.slice(0, 2).map(({k, an}) => h('div.doz', simge('alarm'), h('span.esnek', k.a.label || 'Alarm'), h('span.kucuk.muted', M.gunSaat(an, simdi)))));
}
