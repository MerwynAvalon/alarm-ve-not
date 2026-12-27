import * as B from './bulut.js';
import {h, logo, dugme, simgeDugme, alan, haber, haberiKapat, sor, yaziSor, pencere} from './arayuz.js';
import {giris} from './parca.js';
import {gonder, dinle} from './kabuk.js';
import {kisiAdi} from './ilaclar.js';

const adresMi = s => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s);

// Giriş

let ekran = 'giris', mesgul = false, cizilen = '';
let yazilan = {ad: '', email: ''};

export function girisEkrani(kok) {
  const o = B.durum.oturum, ne = o + ekran + mesgul;
  if (kok.firstElementChild?.classList.contains('giris') && cizilen === ne) return;
  cizilen = ne;
  kok.replaceChildren(h('div.giris', logo(), h('h1', 'Dosely'), o === 'bekle' ? h('p.muted', 'Açılıyor…') : o === 'dogrula' ? dogrula(kok) : form(kok)));
}

/** @return iş bittiyse true */
async function yap(kok, is) {
  mesgul = true;
  haberiKapat();
  girisEkrani(kok);
  try {
    await is();
    return true;
  } catch (e) {
    console.warn(e);
    haber(B.hataMetni(e));
    return false;
  } finally {
    mesgul = false;
    if (B.durum.oturum !== 'var') girisEkrani(kok);
  }
}

function form(kok) {
  const uye = ekran === 'uye';
  const ad = giris({value: yazilan.ad, autocomplete: 'name', oninput: e => { yazilan.ad = e.target.value; }});
  const email = giris({type: 'email', value: yazilan.email, autocomplete: 'username', oninput: e => { yazilan.email = e.target.value; }});
  const parola = giris({type: 'password', autocomplete: uye ? 'new-password' : 'current-password'});
  const git = v => { ekran = v; girisEkrani(kok); };
  const gir = () => {
    const e = email.value.trim(), p = parola.value;
    if (uye && !ad.value.trim()) return haber('Adını yaz. İlaçlarını açtığın kişi bu adı görür.'), ad.focus();
    if (!adresMi(e)) return haber('E-posta adresini tam yaz, örneğin ornek@gmail.com.'), email.focus();
    if (uye ? p.length < 6 : !p) return haber(uye ? 'Parola en az 6 karakter olmalı.' : 'Parolanı yaz.'), parola.focus();
    yap(kok, () => uye ? B.uyeOl(ad.value.trim(), e, p) : B.girisYap(e, p));
  };
  return h('form', {onsubmit: e => { e.preventDefault(); if (!mesgul) gir(); }},
    h('p.muted', {style: 'text-align:center;margin-bottom:.5rem'}, uye ? 'Üye olunca kayıtların hesabında saklanır, telefonunda da görünür.' : 'Telefondaki hesabınla gir; alarmların, ilaçların ve notların burada da görünsün.'),
    !uye && [dugme('Google ile giriş yap', () => { gonder('google'); haber('Tarayıcıda açılan sayfadan giriş yap, sonra buraya dön.'); }, {tur: 'ana', disabled: mesgul}),
      h('p.muted.kucuk', {style: 'text-align:center;margin-top:1rem'}, 'ya da e-posta ve parolayla')],
    uye && alan('Adın', ad), alan('E-posta adresin', email), alan(uye ? 'Parola belirle (en az 6 karakter)' : 'Parola', parola),
    h('button.dugme' + (uye ? '.ana' : ''), {type: 'submit', disabled: mesgul}, mesgul ? 'Bekle…' : uye ? 'Üye ol' : 'Giriş yap'),
    !uye && dugme('Parolamı unuttum', async () => {
      const e = email.value.trim();
      if (!adresMi(e)) return haber('Önce e-posta adresini yaz.'), email.focus();
      if (await yap(kok, () => B.parolaYenile(e))) haber('Bu adresle bir hesap varsa parola yenileme postası gönderildi.');
    }, {tur: 'duz', className: 'dugme duz accent'}),
    dugme(uye ? 'Zaten hesabım var' : 'Hesabım yok, üye ol', () => git(uye ? 'giris' : 'uye'), {className: 'dugme duz accent'}));
}

function dogrula(kok) {
  return h('div', h('p', `${B.adres()} adresine bir posta gönderdik. İçindeki bağlantıya tıkla, sonra buraya dönüp Doğruladım'a bas.`),
    h('p.muted.kucuk', {style: 'margin-top:.5rem'}, 'Posta birkaç dakika içinde gelmezse gereksiz (spam) klasörüne bak.'),
    dugme('Doğruladım', () => yap(kok, async () => { if (!await B.dogrulandiMi()) haber('Adres henüz doğrulanmamış. Postadaki bağlantıya tıkla.'); }), {tur: 'ana', disabled: mesgul}),
    dugme('Postayı yeniden gönder', async () => { if (await yap(kok, B.postaGonder)) haber('Posta yeniden gönderildi.'); }, {disabled: mesgul}),
    dugme('Başka bir adresle gir', cikVeYenile, {className: 'dugme duz accent'}));
}

dinle('googleGiris', ({idToken, accessToken}) => {
  gonder('one');
  yap(document.getElementById('kok'), () => B.googleGiris(idToken, accessToken));
});

async function cikVeYenile() {
  try {
    await B.cik();
  } finally {
    location.reload(); // Kapatılan veritabanı bağlantısı baştan kurulsun.
  }
}

// Hesap

async function hesapSilSor() {
  try {
    if (!await B.girisTaze()) {
      pencere('Önce yeniden giriş yap', h('p', "Hesabı gerçekten sen mi siliyorsun diye son birkaç dakika içinde giriş yapmış olman gerekiyor. Çıkış yap, yeniden gir, sonra hemen Hesap ekranından Hesabı sil'e bas."),
        [['Vazgeç'], ['Çıkış yap', cikVeYenile, 'ana']]);
      return;
    }
  } catch (e) {
    console.warn(e);
    haber(B.hataMetni(e));
    return;
  }
  pencere('Hesap silinsin mi?', h('div', {style: 'display:grid;gap:.75rem'},
    h('p', 'Hesabın ve buluttaki bütün kayıtların kalıcı olarak silinir, geri alınamaz. Bu bilgisayardaki kopya da silinir.'),
    h('p', 'İlaçlarını paylaştığın kişiler onları artık göremez.'),
    h('p', 'Telefonundaki kayıtlar telefonunda kalır ve alarmların orada çalmaya devam eder, ama artık eşlenmez.'),
    h('p.kalin', 'Telefonunda Dosely hesabı açıksa önce oradan çıkış yap. Yoksa telefon bir saat kadar daha buluta kayıt gönderebilir.')),
  [['Vazgeç'], ['Hesabı sil', hesapSil, 'kotu']]);
}

let siliniyor = false;
async function hesapSil() {
  if (siliniyor) return;
  siliniyor = true;
  pencere('Hesap siliniyor', h('p', 'Bitene kadar Dosely açık kalsın.'));
  let soz = 'Hesabın ve buluttaki kayıtların silindi.';
  try {
    await B.hesabiSil();
  } catch (e) {
    console.warn(e);
    soz = 'Hesap silinemedi. İnternetini kontrol edip yeniden dene.';
  }
  sessionStorage.setItem('haber', soz); // Yenilenen sayfada gösterilir.
  location.reload();
}

export function hesapEkrani() {
  const d = B.durum;
  const paylas = async (liste, soz) => {
    try {
      await B.gorenleriYaz(liste);
      haber(soz);
    } catch (e) {
      console.warn(e);
      haber('Değiştirilemedi. İnternetini kontrol edip yeniden dene.');
    }
  };
  return [h('header.baslik', h('h1', 'Hesap')), h('div.govde', h('div.dar',
    h('div.kart', h('div.kalin', d.ben.ad), h('div.muted', d.ben.email), h('div.kucuk.muted', {style: 'margin-top:.5rem'}, d.cevrimici ? 'Telefonundaki değişiklikler burada kendiliğinden görünür.' : 'Şu an internete ulaşılamıyor.')),
    h('h2.bolum', 'İlaçlarımı görebilenler'),
    h('p.muted.kucuk', 'Eklediğin kişi ilaçlarını ve geçmişini görür, ilaçlarını değiştirebilir. Alarmlarını ve notlarını göremez.'),
    d.gorenler.map(e => h('div.ac', {style: 'cursor:default'}, h('span', e), simgeDugme('close', e + ' adresini kaldır', () => sor(`${e} artık ilaçlarını göremesin mi?`, 'Kaldır', () => paylas(d.gorenler.filter(x => x !== e), e + ' artık ilaçlarını göremez.'))))),
    dugme('Kişi ekle', () => yaziSor('Yakınının e-posta adresi', 'ornek@gmail.com', '', s => {
      s = s.toLowerCase();
      if (!adresMi(s)) return haber('Adresi tam yaz, örneğin ornek@gmail.com.'), false;
      if (s === d.ben.email.toLowerCase()) return haber('Bu senin kendi adresin.'), false;
      if (d.gorenler.length >= 20) return haber('En çok 20 kişi eklenebilir.'), false;
      if (!d.gorenler.includes(s)) paylas([...d.gorenler, s], s + ' artık ilaçlarını görebilir.');
    }, {tur: 'email', yazi: 'Ekle', aciklama: 'Onun Hesap ekranında yazan adresle aynı olmalı.'}), {tur: 'cizgi', ikon: 'plus', style: 'margin-top:.625rem'}),
    h('h2.bolum', 'Bana ilaçlarını açanlar'),
    d.yakinlar.length ? d.yakinlar.map(y => h('div.ac', {style: 'cursor:default'}, h('span', kisiAdi(y), h('div.muted.kucuk', y.email))))
      : h('p.muted.kucuk', 'Kimse yok. Yakının kendi telefonunda Hesap ekranından senin adresini ekleyince ilaçları, İlaçlar sekmesinde görünür.'),
    dugme('Çıkış yap', () => sor(d.cevrimici ? 'Çıkış yapılsın mı? Kayıtların hesabında ve telefonunda kalır, bu bilgisayardan silinir.'
      : 'Şu an internet yok. Çıkarsan bu bilgisayarda yapıp henüz gönderilmemiş değişiklikler kaybolur. Yine de çıkılsın mı?', 'Çıkış yap', cikVeYenile), {style: 'margin-top:2rem', className: 'dugme genis'}),
    dugme('Hesabı sil', hesapSilSor, {style: 'margin-top:.625rem', className: 'dugme genis sil'})))];
}
