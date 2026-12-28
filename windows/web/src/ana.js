// Ana ekran: bugünün ilaçları ve yaklaşanlar; gerisi istenirse eklenir.
import * as M from './model.js';
import * as B from './bulut.js';
import {h, simge, dugme, menu} from './arayuz.js';
import {git} from './yol.js';
import {yenile} from './ayarlar.js';
import {kisi} from './kisi.js';
import {ustBaslik, digerleri, kutucuk} from './baslik.js';
import {bugunKarti, ilacDuzenle, ilacAc} from './ilaclar.js';
import {olcumDuzenle, TURLER} from './olcumler.js';
import {belirtiler, belirtiDuzenle} from './belirtiler.js';
import {randevuDuzenle} from './randevular.js';
import {saglikKartlari} from './saglik.js';
import {alarmDuzenle} from './alarmlar.js';
import {belgeGoster} from './belgeler.js';
import {kartlar, duzenBasla, bittiDugmesi} from './kartlar.js';
import {bahceKarti} from './bahce.js';

export function anaEkran() {
  const simdi = Date.now(), k = kisi(), ben = k === B.durum.ben;
  if (!k.hazir) return [ustBaslik('Ana ekran'), h('div.govde', h('p.bos', 'Kayıtların geliyor…'))];
  const ekle = e => menu(e.currentTarget, [['İlaç', () => ilacDuzenle(k)], ...TURLER.map(tur => [M.OLCUM_ADI[tur], () => olcumDuzenle(k, tur)]), ['Belirti', () => belirtiDuzenle(k)],
    ['Randevu', () => randevuDuzenle(k)], ben && ['Alarm', () => alarmDuzenle()]]);
  const belirti = belirtiler(k)[0];
  return [ustBaslik('Ana ekran', bittiDugmesi('ana') || [dugme('Ekle', ekle, {ikon: 'plus', tur: 'ana'}), digerleri(() => [['Kartları düzenle', () => duzenBasla('ana')]])]),
    h('div.govde', kartlar('ana', [
      {id: 'bugun', ad: 'Bugün', genis: true, e: bugunKarti(k, simdi), uyari: 'Bugün kartı gizlendi. Hatırlatmalar sürer.'},
      {id: 'yaklasan', ad: 'Yaklaşan', genis: true, e: yaklasanKarti(k, simdi)},
      ...saglikKartlari(k, simdi).map(x => ({...x, ek: true})),
      {id: 'belirti', ad: 'Belirtiler', ek: true, e: kutucuk('symptom', 'Belirtiler', belirti && `${belirti.o.text}, ${M.gunAdi(M.gununNo(belirti.o.at), simdi)}`, () => git('belirtiler'))},
      {id: 'bahce', ad: 'Bahçe', ek: true, genis: true, e: bahceKarti(k, simdi)}]))];
}

const KAC = 5, RANDEVU_GUN = 30;
let hepsiAcik = false;

/** Randevu, biten ilaç, tarihi yaklaşanlar ve sıradaki alarm tek listede. */
function yaklasanKarti(k, simdi) {
  const satirlar = [], bugun = M.gununNo(simdi), ekle = (an, ikon, ad, sag, is, uyari) => satirlar.push({an, e: h('button.uye.olcum', {onclick: is}, simge(ikon), h('span.esnek', ad), h('span.kucuk' + (uyari ? '.uyarirengi' : '.muted'), sag))});
  const ilaca = key => () => { ilacAc(key); git('tedavi'); };
  for (const {key, r} of k.randevular.values()) {
    if (r.at <= simdi || r.at > simdi + RANDEVU_GUN * M.GUN) continue;
    ekle(r.at, 'health', r.title || 'Randevu', M.gunSaat(r.at, simdi), () => git('randevular'));
    const soru = [...M.sorulari(k, key), ...M.sorulari(k, '')].filter(x => !x.o.done).length;
    if (soru && M.gununNo(r.at) === bugun) ekle(r.at + 1, 'list', 'Doktora sorulacaklar', soru + ' soru', () => git('sorular', key));
  }
  for (const {key, a, adet} of k.ilaclar.values()) if (M.bitiyorMu(a, adet, simdi)) ekle(simdi, 'pill', a.label + ' bitiyor', adet.stock > 0 ? M.sayi(adet.stock) + ' adet' : 'Bitti', ilaca(key), true);
  for (const x of M.yaklasanTarihler({ilaclar: k.ilaclar.values(), belgeler: k.belgeler.values(), asilar: [...k.asilar.values()]}, simdi)) {
    const [ikon, ek, is] = {kutu: ['box', x.gecti ? ', tarihi geçti' : ', son kullanma', ilaca(x.key)], belge: ['doc', x.gecti ? ', süresi bitti' : ', bitiş', () => belgeGoster(k, x.key)], asi: ['vaccine', '', () => git('asilar')]}[x.tur];
    ekle(M.anOf(M.gunNo(x.gun), 0), ikon, x.ad + ek, M.tarih(x.gun), is, x.gecti);
  }
  if (k === B.durum.ben) {
    const alarm = [...B.durum.alarmlar.values()].filter(x => x.a.enabled).map(x => ({x, an: M.sonraki(x.a, simdi)})).filter(x => x.an !== null).sort((x, y) => x.an - y.an)[0];
    if (alarm) ekle(alarm.an, 'alarm', alarm.x.a.label || 'Alarm', M.gunSaat(alarm.an, simdi), () => git('alarmlar'));
  }
  if (!satirlar.length) return null;
  satirlar.sort((x, y) => x.an - y.an);
  return h('section.kart.liste', {'aria-label': 'Yaklaşan'}, h('h2.altbaslik', 'Yaklaşan'), satirlar.slice(0, hepsiAcik ? undefined : KAC).map(x => x.e),
    satirlar.length > KAC && !hepsiAcik && dugme(`${satirlar.length - KAC} tane daha`, () => { hepsiAcik = true; yenile(); }, {tur: 'duz', style: 'width:100%;margin-top:.75rem'}));
}
