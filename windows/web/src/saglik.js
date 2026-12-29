// Sağlık: her ölçümün son değeri; ayrıntısı kendi sayfasında.
import * as M from './model.js';
import * as B from './bulut.js';
import {h, dugme, menu, haber} from './arayuz.js';
import {git} from './yol.js';
import {kisi} from './kisi.js';
import {ustBaslik, digerleri, kutucuk} from './baslik.js';
import {kartlar, duzenBasla, bittiDugmesi} from './kartlar.js';
import {TURLER, OLCUM_SIMGESI, olcumler, olcumDuzenle} from './olcumler.js';
import {geceler, uykuDuzenle} from './uyku.js';
import {gecmis} from './ilaclar.js';
import {acikOlanlar} from './bolum.js';

/** Sağlık kutuları; Ana ekrana da eklenebilir. */
export function saglikKartlari(k, simdi) {
  const gun = M.gunMetni(M.gunOf(simdi)), su = M.gununSuyu(k.sular, gun), adim = k.adimlar.get(gun)?.steps, uyku = geceler(k)[0];
  return [...TURLER.map(tur => {
    const x = olcumler(k, tur)[0], disi = x && M.hedefDisi(k.plan, x.o);
    return {id: tur, ad: M.OLCUM_ADI[tur], e: kutucuk(OLCUM_SIMGESI[tur], M.OLCUM_ADI[tur], x && `${M.olcumSayisi(x.o)}${tur === M.KILO ? ' kg' : ''}, ${M.gunAdi(M.gununNo(x.o.at), simdi)}${disi ? ', hedefin dışında' : ''}`, () => git(tur), disi)};
  }),
  {id: 'su', ad: 'Su', e: kutucuk('glass', 'Su', `${M.sayi(su.glasses)} / ${M.sayi(su.goal)} bardak`, () => git('su'))},
  {id: 'adim', ad: 'Adım', e: kutucuk('steps', 'Adım', adim === undefined ? '' : `${M.binli(adim)} bugün`, () => git('adim'))},
  {id: 'uyku', ad: 'Uyku', e: kutucuk('moon', 'Uyku', uyku && `${M.sureMetni(M.uykuDakikasi(uyku.o))}, ${M.gunAdi(M.gunNo(uyku.key), simdi)}`, () => git('uyku'))}];
}

export function saglikEkrani() {
  const simdi = Date.now(), k = kisi();
  const ekle = e => menu(e.currentTarget, acikOlanlar([...TURLER.map(tur => [tur, M.OLCUM_ADI[tur], () => olcumDuzenle(k, tur)]), ['su', 'Bir bardak su', () => {
    const gun = M.gunMetni(M.gunOf(Date.now())), o = M.gununSuyu(k.sular, gun);
    B.suYaz(k, gun, {...o, glasses: o.glasses + 1});
    haber('Bir bardak su eklendi.');
  }], ['uyku', 'Uyku', () => uykuDuzenle(k)]]));
  return [ustBaslik('Sağlık', bittiDugmesi('saglik') || [dugme('Ölçüm ekle', ekle, {tur: 'ana', ikon: 'plus'}), digerleri(() => [['Kartları düzenle', () => duzenBasla('saglik')]])]),
    h('div.govde', !k.hazir ? h('p.bos', 'Kayıtlar geliyor…') : kartlar('saglik', [...saglikKartlari(k, simdi), {id: 'takvim', ad: 'Takvim', e: kutucuk('calendar', 'Takvim', 'Gün gün bütün kayıtlar', () => gecmis(k))}]))];
}
