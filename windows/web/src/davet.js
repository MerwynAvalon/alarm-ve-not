// Yakını kodla ekleme (Invite.java): sahibi kod açar, kodu yazan kişinin adı çıkar, erişim ancak "İzin ver" ile açılır.
import * as B from './bulut.js';
import {h, dugme, haber, pencere} from './arayuz.js';
import {karekod} from './karekod.js';
import {giris} from './parca.js';

const BAK = 3000, DENEME = 5, ARA = 60_000;
const aralikli = kod => kod.slice(0, 3) + ' ' + kod.slice(3);
/** Yazıdaki 6 haneli kod; yoksa boş. */
export const kodBul = s => s.replace(/(?<=\d) (?=\d)/g, '').match(/(?<!\d)\d{6}(?!\d)/)?.[0] || '';

/** İçi değişen pencere; kapanınca bekleyen işler durur. */
function sayfa(baslik, kapaninca) {
  const yer = h('div.davet');
  let acik = true, saat;
  const k = pencere(baslik, yer, [['Kapat']]);
  const bak = setInterval(() => {
    if (k.p.isConnected || !acik) return;
    acik = false;
    clearTimeout(saat);
    clearInterval(bak);
    kapaninca?.();
  }, 300);
  return {kapat: k.kapat, acik: () => k.p.isConnected, ciz: (...x) => yer.replaceChildren(...x.flat().filter(Boolean)), sonra: (is, ms) => { clearTimeout(saat); saat = setTimeout(() => k.p.isConnected && is(), ms); }};
}

// İlaçların sahibi

export function kodlaEkle(ekle) {
  let kod = '', son = 0, sayac;
  const s = sayfa('Kodla ekle', () => { clearInterval(sayac); if (kod) B.kodKapat().catch(e => console.warn(e)); });
  const yaz = (metin, sinif = '') => h('p' + sinif, metin);
  const bitti = (neden, yazi) => {
    clearInterval(sayac);
    kod = '';
    s.ciz(yaz(neden), dugme(yazi, ac, {tur: 'ana'}));
  };
  const ac = async () => {
    s.ciz(yaz('Bekle…', '.muted'));
    try {
      const y = await B.kodAc();
      if (!s.acik()) return B.kodKapat();
      ({kod, son} = y);
      goster();
      s.sonra(bak, BAK);
    } catch (e) {
      console.warn(e);
      if (s.acik()) bitti(e.hazirDegil ? 'Kodla ekleme şu an açılamadı. Biraz sonra yeniden dene ya da e-postayla ekle.' : B.hataMetni(e), 'Yeniden dene');
    }
  };
  const goster = () => {
    const kare = h('div.karekod.kucukkare'), kalan = h('p.muted.kucuk'), sayi = aralikli(kod);
    kare.innerHTML = karekod('dosely:' + kod);
    const say = () => {
      const sn = Math.max(0, Math.floor((son - Date.now()) / 1000));
      kalan.textContent = `${Math.floor(sn / 60)}:${String(sn % 60).padStart(2, '0')} sonra geçersiz olur`;
      if (!sn) { B.kodKapat().catch(e => console.warn(e)); bitti('Kodun süresi doldu.', 'Yeni kod oluştur'); }
    };
    clearInterval(sayac);
    sayac = setInterval(say, 1000);
    s.ciz(yaz('Yakının kendi telefonunda Ayarlar > Hesap\'ı açıp "Karekod okut" ya da "Kod yaz"a dokunsun.'), kare, h('div.kodyazisi', {'aria-label': 'Kod: ' + [...kod].join(' ')}, sayi), kalan,
      dugme('Kodu kopyala', () => { navigator.clipboard.writeText(`Dosely'de Ayarlar > Hesap > Kod yaz'a dokunup şu kodu yaz: ${sayi}\n10 dakika geçerli.`).then(() => haber('Kod kopyalandı.'), () => haber('Kopyalanamadı.')); }, {tur: 'cizgi'}),
      yaz('Kodu yazınca burada adı çıkar. Sen izin vermeden hiçbir kaydını göremez.', '.muted.kucuk'));
    say();
  };
  const bak = async () => {
    if (!kod) return;
    try {
      const b = await B.kodaBak(kod);
      if (b.guest && kod) return s.acik() && iste(b);
    } catch (e) {
      console.warn(e); // Birazdan yeniden bakılır.
    }
    if (kod) s.sonra(bak, BAK);
  };
  const iste = ({guestName, guestEmail}) => {
    clearInterval(sayac);
    s.ciz(h('p.kalin.buyukce', guestName + ' ilaçlarını görmek istiyor'), yaz(guestEmail, '.muted'),
      yaz('İzin verirsen ilaçlarını, ölçümlerini, belirtilerini, belgelerini ve geçmişini görür, değiştirebilir. Alarmlarını ve notlarını göremez.'),
      h('div.satir.sar', dugme('İzin ver', async () => {
        s.ciz(yaz('Bekle…', '.muted'));
        if (await ekle(guestEmail.toLowerCase(), guestName + ' artık ilaçlarını görebilir.')) s.kapat(); // Kapanınca kod silinir.
        else iste({guestName, guestEmail});
      }, {tur: 'ana'}), dugme('İzin verme', () => { s.kapat(); haber('İzin verilmedi.'); })));
  };
  ac();
}

// Kodu yazan kişi

let yanlis = 0, bekleme = 0;
export function kodYaz() {
  const s = sayfa('Kod yaz');
  let yazilan = '';
  const form = () => {
    const g = giris({value: yazilan, placeholder: '000 000', inputMode: 'numeric', maxLength: 12, autocomplete: 'off', className: 'gir kodyazisi', 'aria-label': 'Yakınının kodu', onkeydown: e => { if (e.key === 'Enter') { e.preventDefault(); baglan(g.value); } }});
    s.ciz(h('p', "Yakının telefonunda Ayarlar > Hesap > Kişi ekle > Kodla ekle'yi, bilgisayarında Ayarlar > Hesap > Kodla ekle'yi açsın. Çıkan 6 haneli kodu buraya yaz."), g,
      h('p.muted.kucuk', 'Bağlanınca adın ve e-posta adresin ona görünür.'), dugme('Bağlan', () => baglan(g.value), {tur: 'ana'}));
    g.focus();
  };
  const baglan = async metin => {
    const kod = kodBul(yazilan = metin), kalan = bekleme - Date.now();
    if (!kod) return haber('Kod 6 rakamdan oluşur.');
    if (kalan > 0) return haber(`Çok fazla yanlış kod girildi. ${Math.ceil(kalan / 1000)} saniye sonra yeniden dene.`);
    s.ciz(h('p.muted', 'Bekle…'));
    try {
      const sahip = await B.kodaKatil(kod);
      if (!sahip) {
        if (++yanlis >= DENEME) yanlis = 0, bekleme = Date.now() + ARA;
        haber('Kod yanlış ya da süresi dolmuş. Yakınından yeni kod iste.');
        return s.acik() && form();
      }
      yanlis = 0;
      if (!s.acik()) return;
      s.ciz(h('p.kalin.buyukce', sahip.name + ' izin versin'), h('p', 'Onun ekranında adın çıktı. "İzin ver"e basınca ilaçları burada görünür.'), h('p.muted', 'Bekleniyor…'));
      s.sonra(() => bak(kod, sahip), BAK);
    } catch (e) {
      console.warn(e);
      haber(B.hataMetni(e));
      if (s.acik()) form();
    }
  };
  const bak = async (kod, sahip, son = 0) => {
    // İzin, kod silinmeden hemen önce yazılır; yakın listesine düşmesi birkaç saniye sürebilir.
    if (B.durum.yakinlar.some(y => y.uid === sahip.owner)) {
      s.kapat();
      return haber(sahip.name + ' eklendi. İlaçları Ana ekranda ve Tedavi\'de.');
    }
    if (son > 3) {
      yazilan = '';
      haber('İzin verilmedi ya da kodun süresi doldu.');
      return form();
    }
    let acik = !son;
    try {
      acik &&= !!await B.kodaBak(kod);
    } catch (e) {
      console.warn(e);
      if (e.durum === 403 || e.durum === 404) acik = false;
    }
    if (s.acik()) s.sonra(() => bak(kod, sahip, acik ? 0 : son + 1), acik ? BAK : 1500);
  };
  form();
}
