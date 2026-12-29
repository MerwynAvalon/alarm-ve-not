// Kullanılmayan bölümler uygulamanın her yerinde gizlenir. Kayıtları durur; seçim yalnız bu bilgisayarda geçerlidir.
import * as M from './model.js';

/** [başlık, [[kimlik, ad, simge], …]]; kimlikler kartlarınkiyle aynıdır. */
export const BOLUMLER = [
  ['Tedavi', [['randevu', 'Randevular', 'health'], ['soru', 'Doktora sorulacaklar', 'list'], ['recete', 'Reçete, rapor', 'doc'], ['tahlil', 'Tahliller', 'lab'], ['deger', 'Tahlil değerleri', 'chart'],
    ['asi', 'Aşılar', 'vaccine'], ['belirti', 'Belirtiler', 'symptom'], ['takvim', 'Takvim', 'calendar'], ['eczane', 'Nöbetçi eczane', 'pharmacy']]],
  ['Sağlık', [[M.TANSIYON, 'Tansiyon', 'heart'], [M.SEKER, 'Şeker', 'drop'], [M.KILO, 'Kilo', 'scale'], ['su', 'Su', 'glass'], ['adim', 'Adım', 'steps'], ['uyku', 'Uyku', 'moon']]],
  ['Menü', [['alarmlar', 'Hatırlatmalar', 'alarm'], ['notlar', 'Notlar', 'note'], ['bahce', 'Bahçe', 'flower'], ['kart', 'Acil durum kartı', 'sos']]]];

let kapali;
try { kapali = new Set(JSON.parse(localStorage.getItem('bolum.kapali')) || []); } catch { kapali = new Set(); }

export const bolumKapali = id => kapali.has(id);
export function bolumKoy(id, acik) {
  if (acik) kapali.delete(id);
  else kapali.add(id);
  localStorage.setItem('bolum.kapali', JSON.stringify([...kapali]));
}
/** Sağlık'taki her şey gizliyse kendisi de menüde durmaz. */
export const saglikKapali = () => kapali.has('takvim') && BOLUMLER[1][1].every(([id]) => kapali.has(id));
/** Menü seçeneklerini süzer. @param liste [[bölüm ya da boş, …seçenek], …] */
export const acikOlanlar = liste => liste.filter(x => x && !kapali.has(x[0])).map(([, ...s]) => s);
