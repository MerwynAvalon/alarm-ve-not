// Tedavi: ilaçlar ve doktorla ilgili kayıtlar.
import * as M from './model.js';
import * as B from './bulut.js';
import {h, dugme} from './arayuz.js';
import {git} from './yol.js';
import {yenile} from './ayarlar.js';
import {kisi} from './kisi.js';
import {ustBaslik, digerleri, kutucuk} from './baslik.js';
import {kartlar, duzenBasla, bittiDugmesi} from './kartlar.js';
import {ilacKartlari, ilacDuzenle, gecmis} from './ilaclar.js';
import {belirtiler} from './belirtiler.js';
import {eczaneAra} from './eczane.js';
import {acikOlanlar} from './bolum.js';

export function tedaviEkrani() {
  const simdi = Date.now(), k = kisi();
  const ek = bittiDugmesi('tedavi') || [dugme('İlaç ekle', () => ilacDuzenle(k), {tur: 'ana', ikon: 'plus'}),
    digerleri(() => acikOlanlar([['', 'İlaçları göster', () => git('goster')], ['takvim', 'Takvim', () => gecmis(k)], ['', 'Kartları düzenle', () => duzenBasla('tedavi')]]))];
  if (!k.hazir) return [ustBaslik('Tedavi', ek), h('div.govde', h('p.bos', 'İlaçlar geliyor…'))];
  const ilaclar = ilacKartlari(k, simdi);
  return [ustBaslik('Tedavi', ek), h('div.govde', ayniMadde(k, simdi), h('h2.bolum.ilk', 'İlaçlar'),
    ilaclar.length ? h('div.izgara', ilaclar) : h('p.bos', k === B.durum.ben ? 'Henüz ilaç yok.\nBuradan eklediğin ilaç telefonunda da hatırlatılır.' : 'Burada henüz ilaç yok.'),
    h('h2.bolum', 'Kayıtlar'), kartlar('tedavi', tedaviKartlari(k, simdi)))];
}

/** Aynı etkin maddeli ilaçlar; "Tamam, biliyorum" denen eşleşme bir daha söylenmez. */
function ayniMadde(k, simdi) {
  if (localStorage.getItem('madde') === '0') return null;
  const bilinen = JSON.parse(localStorage.getItem('madde.bilinen') || '[]');
  return M.ayniMadde([...k.ilaclar.values()], simdi).filter(x => !bilinen.includes(x.kimlik)).map(x => h('div.uyari.ayri', h('div', `${x.adlar} aynı etkin maddeyi içeriyor${x.madde ? `: ${x.madde}` : ''}.`),
    h('div', {style: 'font-weight:400'}, 'Doktoruna ya da eczacına sor. Sormadan ilacını bırakma ya da değiştirme.'),
    dugme('Tamam, biliyorum', () => { localStorage.setItem('madde.bilinen', JSON.stringify([...bilinen, x.kimlik])); yenile(); }, {tur: 'cizgi'})));
}

function tedaviKartlari(k, simdi) {
  const randevu = [...k.randevular.values()].filter(x => x.r.at > simdi).sort((x, y) => x.r.at - y.r.at)[0], soru = [...k.sorular.values()].filter(x => !x.o.done).length;
  const belge = [...k.belgeler.values()], tahlil = belge.filter(x => M.belgeTuru(x.o) === 'lab').length, gruplar = [...M.tahlilGruplari(k.degerler.values()).values()];
  const asi = M.bekleyenAsilar([...k.asilar.values()])[0], belirti = belirtiler(k)[0], kac = (n, ad) => n > 0 && `${n} ${ad}`;
  return [
    {id: 'randevu', ad: 'Randevular', e: kutucuk('health', 'Randevular', randevu && M.gunSaat(randevu.r.at, simdi), () => git('randevular'))},
    {id: 'soru', ad: 'Doktora sorulacaklar', e: kutucuk('list', 'Doktora sorulacaklar', kac(soru, 'soru'), () => git('sorular'))},
    {id: 'recete', ad: 'Reçete, rapor', e: kutucuk('doc', 'Reçete, rapor', kac(belge.length - tahlil, 'belge'), () => git('receteler'))},
    {id: 'tahlil', ad: 'Tahliller', e: kutucuk('lab', 'Tahliller', kac(tahlil, 'belge'), () => git('tahliller'))},
    {id: 'deger', ad: 'Tahlil değerleri', e: kutucuk('chart', 'Tahlil değerleri', gruplar[0] && `${gruplar[0][0].o.name} ${M.tahlilMetni(gruplar[0][0].o)}`, () => git('degerler'))},
    {id: 'asi', ad: 'Aşılar', e: kutucuk('vaccine', 'Aşılar', asi && `${asi.o.name}, ${M.tarih(asi.o.next)}`, () => git('asilar'))},
    {id: 'belirti', ad: 'Belirtiler', e: kutucuk('symptom', 'Belirtiler', belirti && `${belirti.o.text}, ${M.gunAdi(M.gununNo(belirti.o.at), simdi)}`, () => git('belirtiler'))},
    {id: 'takvim', ad: 'Takvim', e: kutucuk('calendar', 'Takvim', 'Gün gün bütün kayıtlar', () => gecmis(k))},
    {id: 'eczane', ad: 'Nöbetçi eczane', e: kutucuk('pharmacy', 'Nöbetçi eczane', 'e-Devlet listesi', eczaneAra)}];
}
