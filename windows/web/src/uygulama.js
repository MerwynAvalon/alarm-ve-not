import * as M from './model.js';
import * as B from './bulut.js';
import {h, simge, logo, haber} from './arayuz.js';
import {gonder, dinle} from './kabuk.js';
import {bildirimBak, dugmeleriIsle, ekranAcici} from './bildirim.js';
import {alarmEkrani, alarmDuzenle} from './alarmlar.js';
import {anaEkran} from './ana.js';
import {gosterSayfasi, gunuGoster} from './ilaclar.js';
import {tedaviEkrani} from './tedavi.js';
import {saglikEkrani} from './saglik.js';
import {olcumSayfasi, suSayfasi, adimSayfasi, TURLER} from './olcumler.js';
import {uykuSayfasi} from './uyku.js';
import {belirtiEkrani} from './belirtiler.js';
import {belgeSayfasi} from './belgeler.js';
import {randevuSayfasi, soruSayfasi} from './randevular.js';
import {asiSayfasi} from './asilar.js';
import {degerSayfasi} from './degerler.js';
import {araSayfasi, aramaTemizle} from './ara.js';
import {acilKart} from './kart.js';
import {bahceEkrani} from './bahce.js';
import {eczaneAra} from './eczane.js';
import {gitAyarla} from './yol.js';
import {notEkrani, notAc, notEkle, notTazele} from './notlar.js';
import {girisEkrani, silinecekEkrani, hesapSilindi, onaySor} from './hesap.js';
import {onayGerek} from './gizlilik.js';
import {bolumKapali, saglikKapali} from './bolum.js';
import {yakinBak} from './yakin.js';
import {kisiSec} from './kisi.js';
import {duzenBitir} from './kartlar.js';
import {ayarEkrani, ayarKlasoru, gorunumUygula, ekleriCiz, surum} from './ayarlar.js';

/** Ekranlar: çizen iş ve yan menüde altında durduğu bölüm. */
const SAYFALAR = {
  ana: [anaEkran], tedavi: [tedaviEkrani], saglik: [saglikEkrani], alarmlar: [alarmEkrani], notlar: [notEkrani], ayarlar: [ayarEkrani], ara: [araSayfasi],
  goster: [gosterSayfasi, 'tedavi'], randevular: [randevuSayfasi, 'tedavi'], sorular: [soruSayfasi, 'tedavi'], receteler: [belgeSayfasi, 'tedavi'], tahliller: [degerSayfasi, 'tedavi'],
  asilar: [asiSayfasi, 'tedavi'], belirtiler: [belirtiEkrani, 'tedavi'],
  ...Object.fromEntries(TURLER.map(tur => [tur, [() => olcumSayfasi(tur), 'saglik']])), su: [suSayfasi, 'saglik'], adim: [adimSayfasi, 'saglik'], uyku: [uykuSayfasi, 'saglik'],
};
/** Yan menü; işi olanlar ekran değil çekmece ya da tarayıcı açar. */
const ANA = [['ana', 'Ana ekran', 'home'], ['tedavi', 'Tedavi', 'pill'], ['saglik', 'Sağlık', 'heart']], KENDI = [['alarmlar', 'Hatırlatmalar', 'alarm'], ['notlar', 'Notlar', 'note']];
const ALT = [['bahce', 'Bahçe', 'flower', () => bahceEkrani(B.durum.ben)], ['kart', 'Acil durum kartı', 'sos', acilKart], ['eczane', 'Nöbetçi eczane', 'pharmacy', eczaneAra], ['ayarlar', 'Ayarlar', 'settings']];
let sekme = 'ana', kayit;
const kok = document.getElementById('kok');
let bekleyen = false;

/** @param ne açılacak kayıt ya da ayar klasörü */
function git(yeni, ne) {
  if (yeni === 'ara' && sekme !== 'ara') aramaTemizle();
  sekme = yeni;
  kayit = ne;
  duzenBitir();
  ayarKlasoru(yeni === 'ayarlar' ? ne : null);
  if (yeni === 'notlar' && ne) notAc(ne);
  ciz();
  document.querySelector('.govde')?.scrollTo(0, 0);
  if (yeni === 'ara') document.querySelector('[data-tut=ara]').focus();
}
gitAyarla(git);

/** Art arda gelen değişiklikler tek çizimde toplanır. */
function cizSoon() {
  if (bekleyen) return;
  bekleyen = true;
  queueMicrotask(() => {
    bekleyen = false;
    ciz();
    ekleriCiz();
  });
}

function ciz() {
  const d = B.durum;
  if (d.oturum === 'silinecek') {
    silinecekEkrani(kok);
    return;
  }
  if (d.oturum !== 'var') {
    girisEkrani(kok);
    return;
  }
  if (onayGerek() && !document.getElementById('ust').childElementCount) {
    onaySor(kok, ciz);
    return;
  }
  // Yazılan yer ve kaydırma, başka cihazdan değişiklik gelince kaybolmasın.
  if (sekme === 'notlar' && kok.querySelector('.notlar')) {
    kok.querySelector('.yan').replaceWith(yan());
    notTazele();
    return;
  }
  const govde = kok.querySelector('.govde'), kay = govde?.dataset.sekme === sekme ? govde.scrollTop : 0;
  const odaklanan = document.activeElement, odak = [...kok.querySelectorAll(ODAKLANAN)].indexOf(odaklanan);
  const yarim = [...kok.querySelectorAll('input')].filter(e => e.dataset.tut || e === odaklanan && ['text', 'search'].includes(e.type)).map(e => [e.dataset.tut || e.getAttribute('aria-label'), e.value, e.selectionStart, e.selectionEnd]);
  kok.replaceChildren(yan(), h('main', SAYFALAR[sekme][0](kayit)));
  const yeni = kok.querySelector('.govde');
  if (yeni) {
    if (govde?.dataset.sekme === sekme) yarim.forEach(([ad, deger, bas, son]) => {
      const e = [...yeni.querySelectorAll('input')].find(x => (x.dataset.tut || x.getAttribute('aria-label')) === ad);
      if (!e) return;
      e.value = deger;
      e.setSelectionRange(bas, son);
    });
    yeni.dataset.sekme = sekme;
    yeni.scrollTop = kay;
  }
  if (odak >= 0) kok.querySelectorAll(ODAKLANAN)[odak]?.focus({preventScroll: true});
}
const ODAKLANAN = 'button, input, select';

function yan() {
  const d = B.durum, bolum = SAYFALAR[sekme][1] || sekme;
  const dg = ([ad, yazi, ikon, is]) => !(ad === 'saglik' ? saglikKapali() : bolumKapali(ad)) && h('button', {'aria-current': ad === bolum ? 'page' : false, onclick: is || (() => git(ad))},
    simge(ikon), yazi, ad === 'ayarlar' && surum.yeni && h('i.nokta', {title: 'Yeni sürüm var'}));
  return h('nav.yan', h('div.marka', logo(), 'Dosely'), ANA.map(dg), h('hr'), KENDI.map(dg), h('div.bosluk'),
    d.hata ? h('div.cevrimdisi.bad', d.hata) : d.alarmHazir && !d.cevrimici && h('div.cevrimdisi', 'İnternet yok. Değişikliklerin bağlanınca gönderilir.'),
    ALT.map(dg));
}

ekranAcici(nereye => {
  const [ad, key] = nereye.split('.');
  if (ad === 'not') git('notlar', key);
  else if (ad === 'hata') git('ayarlar', ad);
  else if (ad === 'yakin') {
    const [, uid, ekran] = nereye.split('.'), k = B.durum.yakinlar.find(y => y.uid === uid);
    if (k) kisiSec(k);
    git(ekran === 'dun' ? 'ana' : ekran);
    gunuGoster(ekran === 'dun' ? -1 : 0);
  }
  else if (ad === 'guncelleme') git('ayarlar', ad);
  else if (ad === 'ilaclar') git('tedavi');
  else if (SAYFALAR[ad]) git(ad);
});

document.addEventListener('keydown', e => {
  if (!e.ctrlKey || e.altKey || document.getElementById('ust').childElementCount || B.durum.oturum !== 'var') return;
  if (ANA[e.key - 1]) git(ANA[e.key - 1][0]);
  else if (e.key === 'f') git('ara');
  else if (e.key === 'n' && sekme === 'notlar') notEkle();
  else if (e.key === 'n' && sekme === 'alarmlar') alarmDuzenle();
  else return;
  e.preventDefault();
});

function tik() {
  bildirimBak();
  yakinBak();
  dugmeleriIsle();
}
let gizliden = 0, gorunuyor = !document.hidden;
/** İnmiş yeni sürüm, pencere bir süredir kapalıysa ya da simge durumundaysa ve yakında hatırlatma yoksa kurulur. */
function guncellemeZamani(simdi = Date.now()) {
  if (gorunuyor) gizliden = 0;
  else gizliden ||= simdi;
  const d = B.durum;
  if (!surum.yeni?.inik || !gizliden || simdi - gizliden < 30_000 || document.getElementById('ust').childElementCount) return;
  if (d.oturum === 'bekle' || d.oturum === 'var' && !(d.alarmHazir && d.ben.hazir)) return;
  if (d.oturum === 'var' && M.hatirlatmaYakin([...d.alarmlar.values(), ...d.ben.ilaclar.values()], simdi)) return;
  surum.yeni.inik = false; // Bir kez istenir; olmazsa kabuk yeniden bildirir.
  gonder('guncelleArkada');
}
let sonDakika = 0;
/** Kabuk her birkaç saniyede bir yollar: pencere gizliyken tarayıcının kendi saati yavaşlar. */
function saat(m) {
  if (m) ({gorunuyor} = m);
  document.documentElement.classList.toggle('gizli', !gorunuyor); // Bahçe boşuna çizmesin.
  tik();
  guncellemeZamani();
  const dk = Math.floor(Date.now() / M.DAKIKA);
  if (dk !== sonDakika && !document.hidden && sekme !== 'notlar' && ['var', 'silinecek'].includes(B.durum.oturum)) cizSoon(); // "3 saat sonra" yazıları.
  sonDakika = dk;
}
dinle('saat', saat);
setInterval(() => saat(), 5000);

gorunumUygula(cizSoon);
B.basla(() => {
  cizSoon();
  tik();
}, haber, hesapSilindi);
ciz();
if (sessionStorage.getItem('haber')) haber(sessionStorage.getItem('haber'));
sessionStorage.removeItem('haber');
gonder('hazir');
