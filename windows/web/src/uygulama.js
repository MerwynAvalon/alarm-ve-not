import * as M from './model.js';
import * as B from './bulut.js';
import {h, simge, logo, haber} from './arayuz.js';
import {gonder, dinle} from './kabuk.js';
import {bildirimBak, dugmeleriIsle, ekranAcici} from './bildirim.js';
import {alarmEkrani, alarmDuzenle} from './alarmlar.js';
import {anaEkran} from './ana.js';
import {ilacEkrani} from './ilaclar.js';
import {olcumEkrani} from './olcumler.js';
import {belirtiEkrani} from './belirtiler.js';
import {belgeEkrani} from './belgeler.js';
import {notEkrani, notAc, notEkle, notTazele} from './notlar.js';
import {girisEkrani, silinecekEkrani, hesapSilindi} from './hesap.js';
import {duzenBitir} from './kartlar.js';
import {ayarEkrani, ayarKlasoru, gorunumUygula, ekleriCiz, surum} from './ayarlar.js';

const SEKMELER = [['ana', 'Ana ekran', 'home'], ['ilaclar', 'İlaçlar', 'pill'], ['olcumler', 'Ölçümler', 'heart'],
  ['belirtiler', 'Belirtiler', 'smile'], ['belgeler', 'Belgeler', 'folder'], ['notlar', 'Notlar', 'note']];
const ALT = [['alarmlar', 'Hatırlatmalar', 'alarm'], ['ayarlar', 'Ayarlar', 'settings']];
const EKRANLAR = {ana: anaEkran, olcumler: olcumEkrani, belirtiler: belirtiEkrani, belgeler: belgeEkrani, alarmlar: alarmEkrani, ilaclar: ilacEkrani, notlar: notEkrani, ayarlar: ayarEkrani};
let sekme = 'ana';
const kok = document.getElementById('kok');
let bekleyen = false;

function git(yeni, klasor) {
  sekme = yeni;
  duzenBitir();
  ayarKlasoru(klasor);
  ciz();
  document.querySelector('.govde')?.scrollTo(0, 0);
}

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
  // Yazılan yer ve kaydırma, başka cihazdan değişiklik gelince kaybolmasın.
  if (sekme === 'notlar' && kok.querySelector('.notlar')) {
    kok.querySelector('.yan').replaceWith(yan());
    notTazele();
    return;
  }
  const govde = kok.querySelector('.govde'), kay = govde?.dataset.sekme === sekme ? govde.scrollTop : 0;
  const odak = [...kok.querySelectorAll('button, input, select')].indexOf(document.activeElement);
  const ekran = EKRANLAR[sekme]();
  kok.replaceChildren(yan(), h('main', ekran));
  const yeni = kok.querySelector('.govde');
  if (yeni) {
    yeni.dataset.sekme = sekme;
    yeni.scrollTop = kay;
  }
  if (odak >= 0) kok.querySelectorAll('button, input, select')[odak]?.focus({preventScroll: true});
}

function yan() {
  const d = B.durum, dg = ([ad, yazi, ikon]) => h('button', {'aria-current': ad === sekme ? 'page' : false, onclick: () => git(ad)},
    simge(ikon), yazi, ad === 'ayarlar' && surum.yeni && h('i.nokta', {title: 'Yeni sürüm var'}));
  return h('nav.yan', h('div.marka', logo(), 'Dosely'), SEKMELER.map(dg), h('div.bosluk'),
    d.hata ? h('div.cevrimdisi.bad', d.hata) : d.alarmHazir && !d.cevrimici && h('div.cevrimdisi', 'İnternet yok. Değişikliklerin bağlanınca gönderilir.'),
    ALT.map(dg));
}

ekranAcici(nereye => {
  const [ad, key] = nereye.split('.');
  if (ad === 'not') {
    git('notlar');
    notAc(key);
  } else if (ad === 'guncelleme') git('ayarlar', ad);
  else if (EKRANLAR[ad]) git(ad);
});

document.addEventListener('keydown', e => {
  if (!e.ctrlKey || e.altKey || document.getElementById('ust').childElementCount || B.durum.oturum !== 'var') return;
  if (SEKMELER[e.key - 1]) git(SEKMELER[e.key - 1][0]);
  else if (e.key === 'n' && sekme === 'notlar') notEkle();
  else if (e.key === 'n' && sekme === 'alarmlar') alarmDuzenle();
  else return;
  e.preventDefault();
});

function tik() {
  bildirimBak();
  dugmeleriIsle();
}
let gizliden = 0;
/** İnmiş yeni sürüm, pencere bir süredir kapalıysa ve yakında hatırlatma yoksa kurulur. */
function guncellemeZamani(simdi = Date.now()) {
  if (!document.hidden) gizliden = 0;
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
function saat() {
  tik();
  guncellemeZamani();
  const dk = Math.floor(Date.now() / M.DAKIKA);
  if (dk !== sonDakika && !document.hidden && sekme !== 'notlar' && ['var', 'silinecek'].includes(B.durum.oturum)) cizSoon(); // "3 saat sonra" yazıları.
  sonDakika = dk;
}
dinle('saat', saat);
setInterval(saat, 5000);

gorunumUygula(cizSoon);
B.basla(() => {
  cizSoon();
  tik();
}, haber, hesapSilindi);
ciz();
if (sessionStorage.getItem('haber')) haber(sessionStorage.getItem('haber'));
sessionStorage.removeItem('haber');
gonder('hazir');
