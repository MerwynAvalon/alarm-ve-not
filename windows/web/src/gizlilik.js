// Gizlilik metni ve kayıtların hesapta saklanmasına verilen açık onay (PrivacyActivity.java, Consent.java).
import METIN from '../gizlilik.txt';
import * as M from './model.js';
import * as B from './bulut.js';
import {h, dugme, cekmece, pencere, haber, logo} from './arayuz.js';

const SOZ = 'Sağlık bilgilerimin hesabımda, yurt dışındaki Google sunucularında saklanmasına açık rıza veriyorum.';
const YENIDEN = 24 * M.SAAT;

/** "# " başlık, "• " madde. */
const metin = () => h('div.gizlilik', METIN.split('\n').filter(s => s.trim()).map(s => s.startsWith('# ') ? h('h3', s.slice(2)) : s.startsWith('• ') ? h('p.madde', s.slice(2)) : h('p', s)));

/** Hiçbir zaman işaretli gelmez. */
export const onayKutusu = () => h('input.onay', {type: 'checkbox', 'data-onay': '1'});
export const onaySatiri = kutu => h('label.onaysatiri', kutu, h('span', SOZ));

/** Metin her zaman okunabilir; oturum açıksa onay da buradan geri alınır. */
export function gizlilikGoster(cikis, sil) {
  const an = B.durum.oturum === 'var' && B.onayAni();
  let c;
  const icerik = h('div', metin(), an > 0 && [h('p.muted.kucuk', {style: 'margin:1.5rem 0 .5rem'}, 'Onay verdiğin gün: ' + M.tarih(M.gunMetni(M.gunOf(an)))),
    dugme('Onayımı geri al', () => { c.kapat(); geriAl(cikis, sil); }, {className: 'dugme genis'})]);
  c = cekmece('Gizlilik metni', icerik);
}

const sorulan = () => 'onay.soruldu.' + B.durum.ben.uid;
/** Onaysız hesaba, öbür cihazda verilip verilmediği sunucudan öğrenildikten sonra sorulur. */
export const onayGerek = () => B.durum.oturum === 'var' && B.durum.ozelHazir && !B.onayAni() && Math.abs(Date.now() - (Number(localStorage.getItem(sorulan())) || 0)) > YENIDEN;

export function onayEkrani(kok, bitti, cikis, sil) {
  if (kok.querySelector('.onayekrani')) return; // İşaretlenen kutu, gelen değişikliklerle silinmesin.
  const kutu = onayKutusu(), sonra = () => { localStorage.setItem(sorulan(), Date.now()); bitti(); };
  // Kutu metnin sonunda: önce okunsun, sonra onaylansın.
  const son = h('div.onaysonu', onaySatiri(kutu), h('div.satir.sar', dugme('Kabul ediyorum', () => {
      if (!kutu.checked) return haber('Önce kutuyu işaretle.');
      B.onayVer();
      bitti();
    }, {tur: 'ana'}), dugme('Kabul etmiyorum', () => geriAl(cikis, sil)), dugme('Daha sonra', sonra, {className: 'dugme duz accent'})));
  kok.replaceChildren(h('div.onayekrani', h('div.orta', h('div.satir', {style: 'gap:.875rem'}, logo(), h('h1', 'Onayın gerekiyor')),
    h('p', 'Dosely hatırlatır, tıbbi tavsiye vermez. Tek hatırlatıcın bu olmasın.'), h('p', 'Hesabın açık olduğu için kayıtların internette de saklanıyor. Bunun için onayın gerekiyor.'),
    dugme('Onaya git', () => { son.scrollIntoView({behavior: 'smooth', block: 'end'}); kutu.focus({preventScroll: true}); }, {tur: 'cizgi'}),
    h('div.kart', h('h2.altbaslik', 'Gizlilik metni'), metin()), son)));
}
function geriAl(cikis, sil) {
  pencere('Onay vermeden devam et', [h('p', 'Bilgisayardaki Dosely kayıtlarını hesabından gösterir, onayın olmadan çalışamaz. Çıkış yaparsan bu bilgisayardaki kopya silinir, buluttaki kayıtların kalır.'),
    h('p', {style: 'margin-top:.75rem'}, 'Buluttakiler de silinsin istersen Hesabı sil\'i seç. Telefonundaki kayıtların ve alarmların çalışmaya devam eder.')],
  [['Vazgeç'], ['Hesabı sil', sil, 'sil'], ['Çıkış yap', async () => {
    haber('Çıkış yapılıyor…');
    try { await B.onayiGeriAl(); } catch (e) { console.warn(e); }
    cikis();
  }, 'ana']]);
}
