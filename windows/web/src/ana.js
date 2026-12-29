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
import {acikOlanlar} from './bolum.js';

export function anaEkran() {
  const simdi = Date.now(), k = kisi(), ben = k === B.durum.ben;
  if (!k.hazir) return [ustBaslik('Ana ekran'), h('div.govde', h('p.bos', 'Kayıtların geliyor…'))];
  const ekle = e => menu(e.currentTarget, acikOlanlar([['', 'İlaç', () => ilacDuzenle(k)], ...TURLER.map(tur => [tur, M.OLCUM_ADI[tur], () => olcumDuzenle(k, tur)]), ['belirti', 'Belirti', () => belirtiDuzenle(k)],
    ['randevu', 'Randevu', () => randevuDuzenle(k)], ben && ['alarmlar', 'Alarm', () => alarmDuzenle()]]));
  const belirti = belirtiler(k)[0];
  return [ustBaslik('Ana ekran', bittiDugmesi('ana') || [dugme('Ekle', ekle, {ikon: 'plus', tur: 'ana'}), digerleri(() => [['Kartları düzenle', () => duzenBasla('ana')]])]),
    h('div.govde', kartlar('ana', [
      {id: 'bugun', ad: 'Bugün', genis: true, e: bugunKarti(k, simdi), uyari: 'Bugün kartı gizlendi. Hatırlatmalar sürer.'},
      {id: 'yaklasan', ad: 'Yaklaşan', genis: true, e: yaklasanKarti(k, simdi)},
      ...saglikKartlari(k, simdi).map(x => ({...x, ek: true})),
      {id: 'belirti', ad: 'Belirtiler', ek: true, e: kutucuk('symptom', 'Belirtiler', belirti && `${belirti.o.text}, ${M.gunAdi(M.gununNo(belirti.o.at), simdi)}`, () => git('belirtiler'))},
      {id: 'bahce', ad: 'Bahçe', ek: true, genis: true, e: bahceKarti(k, simdi)}]))];
}

const EN_COK = 3, RANDEVU_GUN = 30;
let hepsiAcik = false;

/** Randevu, biten ilaç, tarihi yaklaşanlar ve sıradaki alarm: simge, kısa ad ve gün. */
function yaklasanKarti(k, simdi) {
  const liste = [], bugun = M.gununNo(simdi), ekle = (an, ikon, ad, ne, tam, is, uyari) => liste.push({an, ikon, ad, ne, tam, is, uyari});
  const ilaca = key => () => { ilacAc(key); git('tedavi'); };
  /** Bugünse saati, yarınsa "Yarın", değilse günü. */
  const kisa = (an, saatli) => { const g = M.gununNo(an); return g === bugun && saatli ? M.anSaati(an) : M.gunAdi(g, simdi); };
  for (const {key, r} of k.randevular.values()) {
    if (r.at <= simdi || r.at > simdi + RANDEVU_GUN * M.GUN) continue;
    ekle(r.at, 'health', r.title || 'Randevu', kisa(r.at, true), M.gunSaat(r.at, simdi), () => git('randevular'));
    const soru = [...M.sorulari(k, key), ...M.sorulari(k, '')].filter(x => !x.o.done).length;
    if (soru && M.gununNo(r.at) === bugun) ekle(r.at + 1, 'list', 'Doktora sorulacaklar', soru + ' soru', soru + ' soru', () => git('sorular', key));
  }
  for (const {key, a, adet} of k.ilaclar.values()) if (a.enabled && M.bitiyorMu(a, adet, simdi)) ekle(simdi, 'box', a.label, adet.stock > 0 ? M.sayi(adet.stock) + ' adet kaldı' : 'Bitti', M.kutuMetni(a, adet, simdi), ilaca(key), true);
  for (const x of M.yaklasanTarihler({ilaclar: k.ilaclar.values(), belgeler: k.belgeler.values(), asilar: [...k.asilar.values()]}, simdi)) {
    const [ikon, is] = {kutu: ['pill', ilaca(x.key)], belge: ['doc', () => belgeGoster(k, x.key)], asi: ['vaccine', () => git('asilar')]}[x.tur];
    const an = M.anOf(M.gunNo(x.gun), 0);
    ekle(an, ikon, x.ad, kisa(an), x.metin, is, true);
  }
  if (k === B.durum.ben) {
    const alarm = [...B.durum.alarmlar.values()].filter(x => x.a.enabled).map(x => ({x, an: M.sonraki(x.a, simdi)})).filter(x => x.an !== null).sort((x, y) => x.an - y.an)[0];
    if (alarm) ekle(alarm.an, 'alarm', alarm.x.a.label || 'Sıradaki alarm', kisa(alarm.an, true), M.gunSaat(alarm.an, simdi), () => git('alarmlar'));
  }
  if (!liste.length) return null;
  liste.sort((x, y) => x.an - y.an);
  const n = hepsiAcik || liste.length <= EN_COK ? liste.length : EN_COK - 1;
  return h('section.yaklasan', {'aria-label': 'Yaklaşan'}, liste.slice(0, n).map(x => h('button.kart' + (x.uyari ? '.uyarirengi' : ''), {title: `${x.ad}: ${x.tam}`, 'aria-label': `Yaklaşan: ${x.ad}, ${x.tam}`, onclick: x.is},
    simge(x.ikon), h('span.kalin', x.ne), h('span.muted.kucuk.dozadi', x.ad))),
  n < liste.length && h('button.kart.dahasi', {'aria-label': `${liste.length - n} yaklaşan daha`, title: 'Hepsini göster', onclick: () => { hepsiAcik = true; yenile(); }}, '+' + (liste.length - n)));
}
