// Ara: bütün kayıtlar ve ekranlar tek kutudan.
import * as M from './model.js';
import * as B from './bulut.js';
import {h, simge} from './arayuz.js';
import {giris} from './parca.js';
import {git} from './yol.js';
import {kisi, kisiAdi} from './kisi.js';
import {benimBaslik} from './baslik.js';
import {ilacAc, gecmis} from './ilaclar.js';
import {belirtiDuzenle} from './belirtiler.js';
import {belgeGoster} from './belgeler.js';
import {asiDuzenle} from './asilar.js';
import {alarmDuzenle} from './alarmlar.js';
import {bahceEkrani} from './bahce.js';
import {acilKart} from './kart.js';
import {eczaneAra} from './eczane.js';
import {bolumKapali, saglikKapali} from './bolum.js';
import {alinmaEkrani} from './alinma.js';
import {gizlilikMetni} from './hesap.js';

let aranan = '';
export const aramaTemizle = () => { aranan = ''; };

const SAYFALAR = [['Ana ekran', 'bugün doz', 'home', 'ana'], ['Tedavi', 'ilaçlar', 'pill', 'tedavi'], ['Sağlık', 'ölçümler', 'heart', 'saglik'], ['Hatırlatmalar', 'alarmlar', 'alarm', 'alarmlar'], ['Notlar', '', 'note', 'notlar'],
  ['İlaçları göster', 'doktor özeti yazdır', 'pill', 'goster'], ['Alınma saatleri', 'gecikme grafik', 'chart', () => alinmaEkrani(kisi()), 'takvim'], ['Randevular', 'doktor', 'health', 'randevular'], ['Doktora sorulacaklar', '', 'list', 'sorular'], ['Reçete, rapor', 'belgeler', 'doc', 'receteler'], ['Tahliller', 'belgeler', 'lab', 'tahliller'],
  ['Tahlil değerleri', 'grafik', 'chart', 'degerler'], ['Aşılar', '', 'vaccine', 'asilar'], ['Belirtiler', 'şikayet', 'symptom', 'belirtiler'], ['Tansiyon', 'nabız', 'heart', M.TANSIYON], ['Şeker', '', 'drop', M.SEKER], ['Kilo', '', 'scale', M.KILO],
  ['Su', 'bardak', 'glass', 'su'], ['Adım', 'yürüyüş kalori', 'steps', 'adim'], ['Uyku', '', 'moon', 'uyku'], ['Takvim', 'geçmiş', 'calendar', () => gecmis(kisi())], ['Bahçe', 'rozetler', 'flower', () => bahceEkrani(B.durum.ben)],
  ['Acil durum kartı', 'kan grubu alerji', 'sos', acilKart], ['Nöbetçi eczane', 'harita e-Devlet', 'pharmacy', eczaneAra], ['Ayarlar', 'hesap tema renk bildirim güncelleme', 'settings', 'ayarlar'], ['Bildirim ayarları', 'yakın sabah raporu haber', 'bell', () => git('ayarlar', 'bildirim')], ['Hata bildir', 'sorun', 'flag', () => git('ayarlar', 'hata')], ['Gizlilik metni', 'onay', 'shield', gizlilikMetni]];
/** Sayfa → gizlenebilen bölümü; aynı adı taşıyanlar yazılmaz. */
const BOLUM = {randevular: 'randevu', sorular: 'soru', receteler: 'recete', tahliller: 'tahlil', degerler: 'deger', asilar: 'asi', belirtiler: 'belirti'}, ADLA = {Takvim: 'takvim', Bahçe: 'bahce', 'Acil durum kartı': 'kart', 'Nöbetçi eczane': 'eczane'};
const acikMi = ([ad, , , is, bolum]) => is === 'saglik' ? !saglikKapali() : !bolumKapali(bolum || ADLA[ad] || BOLUM[is] || is);

/** [grup, [{ad, alt, ikon, is, metin}]] */
function kayitlar(k, simdi) {
  const sirali = (m, f) => [...m.values()].sort((x, y) => f(y) - f(x)), gun = g => M.gunNo(g);
  return [
    ['İlaçlar', [...k.ilaclar.values()].map(({key, a}) => ({ad: a.label, alt: a.asNeeded ? 'Gerektiğinde' : M.saatler(a).map(M.saat).join('  ·  '), ikon: 'pill', metin: [a.note, a.group, a.substance], is: () => { ilacAc(key); git('tedavi'); }}))],
    ['Hatırlatmalar', [...B.durum.alarmlar.values()].map(x => ({ad: x.a.label || 'Alarm', alt: M.saatler(x.a).map(M.saat).join('  ·  '), ikon: 'alarm', metin: [x.a.group], is: () => alarmDuzenle(x)}))],
    ['Notlar', sirali(B.durum.notlar, x => x.n.updated || 0).map(({key, n}) => ({ad: M.notBasligi(n), alt: M.gunSaat(n.updated || 0, simdi), ikon: 'note', metin: [n.body], is: () => git('notlar', key)}))],
    ['Randevular', sirali(k.randevular, x => x.r.at).map(({r}) => ({ad: r.title || 'Randevu', alt: M.gunSaat(r.at, simdi), ikon: 'health', metin: [r.place, r.note], is: () => git('randevular')}))],
    ['Doktora sorulacaklar', sirali(k.sorular, x => x.o.at).map(({o}) => ({ad: o.text, alt: o.answer, ikon: 'list', metin: [o.answer], is: () => git('sorular', o.visit)}))],
    ['Belgeler', sirali(k.belgeler, x => gun(x.o.day)).map(({key, o}) => ({ad: M.belgeAdi(o), alt: M.tarih(o.day), ikon: M.belgeTuru(o) === 'lab' ? 'lab' : 'doc', metin: [o.note], is: () => belgeGoster(k, key)}))],
    ['Tahlil değerleri', [...M.tahlilGruplari(k.degerler.values())].map(([a, l]) => ({ad: l[0].o.name, alt: `${M.tahlilMetni(l[0].o)}, ${M.tarih(l[0].o.day)}`, ikon: 'chart', metin: l.map(x => x.o.note), is: () => git('degerler', a)}))],
    ['Aşılar', sirali(k.asilar, x => gun(x.o.day)).map(x => ({ad: x.o.name, alt: M.tarih(x.o.day), ikon: 'vaccine', metin: [x.o.note], is: () => asiDuzenle(k, x)}))],
    ['Belirtiler', sirali(k.belirtiler, x => x.o.at).map(x => ({ad: x.o.text, alt: M.gunSaat(x.o.at, simdi), ikon: 'symptom', metin: [x.o.note], is: () => belirtiDuzenle(k, x)}))],
    ['Ekranlar', SAYFALAR.filter(acikMi).map(([ad, ek, ikon, is]) => ({ad, ikon, metin: [ek], is: typeof is === 'string' ? () => git(is) : is}))]];
}

const EN_COK = 20;

export function araSayfasi() {
  const k = kisi(), sonuc = h('div.orta', {'aria-live': 'polite'}), ciz = () => {
    const parcalar = M.duz(aranan).split(/\s+/).filter(Boolean);
    if (!parcalar.length) return sonuc.replaceChildren(h('p.bos', 'İlaç, not, randevu, belge, aşı ya da ekran adı yaz.'));
    const bulunan = kayitlar(k, Date.now()).map(([grup, l]) => [grup, l.filter(x => { const m = M.duz([x.ad, ...x.metin].filter(Boolean).join(' ')); return parcalar.every(p => m.includes(p)); })]).filter(([, l]) => l.length);
    sonuc.replaceChildren(...(bulunan.length ? bulunan.flatMap(([grup, l]) => [h('h2.bolum', grup), h('div.kart.liste', l.slice(0, EN_COK).map(x => h('button.uye.olcum', {onclick: x.is}, simge(x.ikon),
      h('span.esnek', h('span.kalin', x.ad), x.alt && h('span.muted.kucuk', x.alt)))), l.length > EN_COK && h('p.muted.kucuk', {style: 'margin-top:.75rem'}, `${l.length - EN_COK} sonuç daha var, biraz daha yaz.`))]) : [h('p.bos', `"${aranan.trim()}" bulunamadı.`)]));
  };
  ciz();
  const kutu = giris({type: 'search', value: aranan, placeholder: k === B.durum.ben ? 'Ne arıyorsun?' : `Ne arıyorsun? (${kisiAdi(k)})`, 'aria-label': 'Aranacak yazı', 'data-tut': 'ara', oninput: e => { aranan = e.target.value; ciz(); }});
  return [benimBaslik('ana', 'Ara'), h('div.govde', h('div.orta', kutu), sonuc)];
}
