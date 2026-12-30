import * as B from './bulut.js';
import {h, logo, dugme, simgeDugme, alan, haber, haberiKapat, sor, yaziSor, yazarakSor, pencere} from './arayuz.js';
import {giris} from './parca.js';
import {gonder, dinle} from './kabuk.js';
import {kisiAdi} from './kisi.js';
import {kodlaEkle, kodYaz} from './davet.js';
import {onayKutusu, onaySatiri, onayEkrani, gizlilikGoster} from './gizlilik.js';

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
  const git = v => { ekran = v; girisEkrani(kok); }, onay = onayKutusu();
  const gir = () => {
    const e = email.value.trim(), p = parola.value;
    if (uye && !ad.value.trim()) return haber('Adını yaz. İlaçlarını açtığın kişi bu adı görür.'), ad.focus();
    if (!adresMi(e)) return haber('E-posta adresini tam yaz, örneğin ornek@gmail.com.'), email.focus();
    if (uye ? p.length < 6 : !p) return haber(uye ? 'Parola en az 6 karakter olmalı.' : 'Parolanı yaz.'), parola.focus();
    if (uye && !onay.checked) return haber('Üye olmak için onay kutusunu işaretle.'), onay.focus();
    yap(kok, () => uye ? B.uyeOl(ad.value.trim(), e, p) : B.girisYap(e, p));
  };
  return h('form', {onsubmit: e => { e.preventDefault(); if (!mesgul) gir(); }},
    h('p.muted', {style: 'text-align:center;margin-bottom:.5rem'}, uye ? 'Üye olunca kayıtların hesabında saklanır, telefonunda da görünür.' : 'Telefondaki hesabınla gir; alarmların, ilaçların ve notların burada da görünsün.'),
    !uye && [dugme('Google ile giriş yap', () => { gonder('google'); haber('Tarayıcıda açılan sayfadan giriş yap, sonra buraya dön.'); }, {tur: 'ana', disabled: mesgul}),
      h('p.muted.kucuk', {style: 'text-align:center;margin-top:1rem'}, 'ya da e-posta ve parolayla')],
    uye && alan('Adın', ad), alan('E-posta adresin', email), alan(uye ? 'Parola belirle (en az 6 karakter)' : 'Parola', parola), uye && onaySatiri(onay),
    h('button.dugme' + (uye ? '.ana' : ''), {type: 'submit', disabled: mesgul}, mesgul ? 'Bekle…' : uye ? 'Üye ol' : 'Giriş yap'),
    !uye && dugme('Parolamı unuttum', async () => {
      const e = email.value.trim();
      if (!adresMi(e)) return haber('Önce e-posta adresini yaz.'), email.focus();
      if (await yap(kok, () => B.parolaYenile(e))) haber('Bu adresle bir hesap varsa parola yenileme postası gönderildi.');
    }, {tur: 'duz', className: 'dugme duz accent'}),
    dugme(uye ? 'Zaten hesabım var' : 'Hesabım yok, üye ol', () => git(uye ? 'giris' : 'uye'), {className: 'dugme duz accent'}),
    h('p.muted.kucuk', {style: 'text-align:center;margin-top:1rem'}, 'Dosely hatırlatır, tıbbi tavsiye vermez. Tek hatırlatıcın bu olmasın.'),
    dugme('Gizlilik metni', () => gizlilikGoster(), {className: 'dugme duz accent'}));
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

export const gizlilikMetni = () => gizlilikGoster(cikVeYenile, hesapSilSor);
export const onaySor = (kok, bitti) => onayEkrani(kok, bitti, cikVeYenile, hesapSilSor);

// Hesap

const GIRIS_YOK = 'Oturum kapanmış olabilir. Çıkış yapıp yeniden gir.';
const gunAdi = an => new Date(an).toLocaleDateString('tr-TR', {day: 'numeric', month: 'long', weekday: 'long'});

function hesapSilSor() {
  yazarakSor('Hesap silinsin mi?', [
    h('p', 'Hesabın 14 gün sonra buluttaki bütün kayıtlarınla birlikte silinir. O zamana kadar buradan ya da telefonundan iptal edebilirsin.'),
    h('p', 'Eşleme ve yakınlarınla paylaşma hemen durur, bu bilgisayarda bildirim çıkmaz. Telefonundaki kayıtların kalır, alarmların orada çalmaya devam eder.'),
    h('p', 'Silmeyi süre dolunca Dosely yapar: o güne kadar telefonunda ya da bu bilgisayarda hesabın açık kalsın.'),
  ], 'Hesabı sil', () => silmeIsi(B.silmeyiIste, 'Hesap silinmedi. ', ''));
}

let silmeMesgul = false;
async function silmeIsi(is, olmadi, oldu) {
  if (silmeMesgul) return;
  silmeMesgul = true;
  haber('Bekle…');
  try {
    await is();
    oldu ? haber(oldu) : haberiKapat();
  } catch (e) {
    console.warn(e);
    haber(olmadi + (/Firestore 40[13]/.test(e.message) ? GIRIS_YOK : B.hataMetni(e)));
  } finally {
    silmeMesgul = false;
  }
}

/** Silinmeyi bekleyen hesap: kalan süre ve iptal. */
export function silinecekEkrani(kok) {
  const an = B.durum.silinme, gunBasi = x => new Date(x).setHours(0, 0, 0, 0);
  const gun = Math.round((gunBasi(an) - gunBasi(Date.now())) / 864e5), ne = 'silinecek' + an + gun;
  if (kok.firstElementChild?.classList.contains('giris') && cizilen === ne) return;
  if (!cizilen.startsWith('silinecek')) document.getElementById('ust').replaceChildren(); // Açık kalan düzenleme kaydedilemez.
  cizilen = ne;
  kok.replaceChildren(h('div.giris', logo(), h('h1', gun > 0 ? `Hesabın ${gun} gün sonra silinecek` : 'Hesabın bugün silinecek'),
    h('p.muted', B.durum.ben.email),
    h('p', {style: 'margin-top:1rem'}, gunAdi(an) + ' günü buluttaki bütün kayıtların silinir. O zamana kadar eşleme, paylaşma ve bu bilgisayardaki bildirimler durur. Telefonundaki alarmlar çalmaya devam eder.'),
    dugme('Silmeyi iptal et', () => silmeIsi(B.silmeyiGeriAl, 'İptal edilemedi. ', 'Silme iptal edildi, hesabın eskisi gibi çalışıyor.'), {tur: 'ana'}),
    h('p.muted.kucuk', {style: 'margin-top:1.5rem'}, 'Silmeyi süre dolunca, hesabının açık olduğu bir telefon ya da bilgisayardaki Dosely yapar. Hepsinden çıkacaksan hemen sil.'),
    dugme('Beklemeden hemen sil', hemenSilSor, {tur: 'sil'}),
    dugme('Çıkış yap', () => sor('Çıkış yapılsın mı? Hesabın başka bir cihazda açık değilse süre dolunca silinemez.', 'Çıkış yap', cikVeYenile), {className: 'dugme duz accent'})));
}

/** Bekleyen hesap silinince; pencere gizli olabileceği için bildirim de çıkar. */
export function hesapSilindi(hepsi) {
  gonder('bildirim', {id: 'hesap', baslik: 'Hesabın silindi', kalici: true, tikla: 'ac/ana', dugmeler: [],
    metin: hepsi ? 'Buluttaki bütün kayıtların silindi. Telefonundakiler duruyor.'
      : "Buluttaki bütün kayıtların silindi. Sunucuda yalnızca giriş adresin kaldı; onu da silmek için bir kez giriş yapıp Hesabı sil'e, sonra Beklemeden hemen sil'e bas."});
  cikVeYenile();
}

async function hemenSilSor() {
  try {
    if (!await B.girisTaze()) {
      pencere('Önce yeniden giriş yap', h('p', "Hesabı gerçekten sen mi siliyorsun diye son birkaç dakika içinde giriş yapmış olman gerekiyor. Çıkış yap, yeniden gir, sonra Beklemeden hemen sil'e bir daha bas."),
        [['Vazgeç'], ['Çıkış yap', cikVeYenile, 'ana']]);
      return;
    }
  } catch (e) {
    console.warn(e);
    haber(B.hataMetni(e));
    return;
  }
  yazarakSor('Hesap hemen silinsin mi?', [
    h('p', 'Hesabın ve buluttaki bütün kayıtların şimdi kalıcı olarak silinir, geri alınamaz. Bu bilgisayardaki kopya da silinir.'),
    h('p', 'Telefonundaki kayıtlar telefonunda kalır ve alarmların orada çalmaya devam eder.'),
  ], 'Hemen sil', () => { hesapSil(); });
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

/** Ayarlar'daki Hesap klasörünün içi. */
export function hesapIcerigi() {
  const d = B.durum;
  const paylas = async (liste, soz) => {
    try {
      await B.gorenleriYaz(liste);
      haber(soz);
      return true;
    } catch (e) {
      console.warn(e);
      haber('Değiştirilemedi. İnternetini kontrol edip yeniden dene.');
      return false;
    }
  };
  const ekle = async (adres, soz) => {
    const liste = B.durum.gorenler;
    if (liste.length >= 20 && !liste.includes(adres)) return haber('En çok 20 kişi eklenebilir.'), false;
    return paylas([...new Set([...liste, adres])], soz);
  };
  return [h('div.kart', h('div.kalin', d.ben.ad), h('div.muted', d.ben.email), h('div.kucuk.muted', {style: 'margin-top:.5rem'}, d.cevrimici ? 'Telefonundaki değişiklikler burada kendiliğinden görünür.' : 'Şu an internete ulaşılamıyor.')),
    h('h2.bolum', 'Beni takip edenler'),
    h('p.muted.kucuk', 'Eklediğin kişi ilaçlarını ve geçmişini görür, ilaçlarını değiştirebilir. Alarmlarını ve notlarını göremez.'),
    d.gorenler.map(e => h('div.ac', {style: 'cursor:default'}, h('span', e), simgeDugme('close', e + ' adresini kaldır', () => sor(`${e} artık ilaçlarını göremesin mi?`, 'Kaldır', () => paylas(d.gorenler.filter(x => x !== e), e + ' artık ilaçlarını göremez.'))))),
    h('div.satir.sar', {style: 'margin-top:.625rem'}, dugme('Kodla ekle', () => kodlaEkle(ekle), {tur: 'cizgi', ikon: 'plus'}), dugme('E-postayla ekle', () => yaziSor('Yakınının e-posta adresi', 'ornek@gmail.com', '', s => {
      s = s.toLowerCase();
      if (!adresMi(s)) return haber('Adresi tam yaz, örneğin ornek@gmail.com.'), false;
      if (s === d.ben.email.toLowerCase()) return haber('Bu senin kendi adresin.'), false;
      ekle(s, s + ' artık ilaçlarını görebilir.');
    }, {tur: 'email', yazi: 'Ekle', aciklama: 'Onun Ayarlar > Hesap ekranında yazan adresle aynı olmalı.'}), {tur: 'cizgi'})),
    h('h2.bolum', 'Takip ettiğim kişiler'),
    d.yakinlar.length ? d.yakinlar.map(y => h('div.ac', {style: 'cursor:default'}, h('span', kisiAdi(y), h('div.muted.kucuk', y.email))))
      : h('p.muted.kucuk', 'Kimse yok. Yakının sana 6 haneli bir kod verirse buraya yaz, ilaçları burada da görünsün.'),
    dugme('Kod yaz', kodYaz, {tur: 'cizgi', ikon: 'edit', style: 'margin-top:.625rem'}),
    dugme('Gizlilik metni', gizlilikMetni, {style: 'margin-top:2rem', className: 'dugme genis', ikon: 'shield'}),
    dugme('Çıkış yap', () => sor(d.cevrimici ? 'Çıkış yapılsın mı? Kayıtların hesabında ve telefonunda kalır, bu bilgisayardan silinir.'
      : 'Şu an internet yok. Çıkarsan bu bilgisayarda yapıp henüz gönderilmemiş değişiklikler kaybolur. Yine de çıkılsın mı?', 'Çıkış yap', cikVeYenile), {style: 'margin-top:.625rem', className: 'dugme genis'}),
    dugme('Hesabı sil', hesapSilSor, {style: 'margin-top:.625rem', className: 'dugme genis sil'})];
}
