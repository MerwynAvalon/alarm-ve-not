import * as M from './model.js';
import * as B from './bulut.js';
import {h, simge, dugme, simgeDugme, acKapa, alan, secim, cekmece, menu, haber, sor, yaziSor, pencere} from './arayuz.js';
import {gunSeridi, giris, saatGiris, gunGiris, sayiGiris, siklikSecimi, hap, resimAlani, ilkBaslangic, ertelemeSecimi, SEKILLER, RENKLER} from './parca.js';
import {yenile} from './ayarlar.js';
import {kisi, kisiAdi, kisiSec} from './kisi.js';
import {icBaslik} from './baslik.js';
import {gunBelirtileri} from './belirtiler.js';
import {gunOlcumleri} from './olcumler.js';
import {kisaAd, alinmaAni, doktorOzeti, ozetiKisalt, GUNLER} from './takip.js';
import {ozetKarti, alinmaEkrani} from './alinma.js';
import {bolumKapali} from './bolum.js';

const acik = new Set();

/** Tedavi ekranındaki ilaç kartları. */
export function ilacKartlari(k, simdi) {
  const hepsi = [...k.ilaclar.values()].sort((x, y) => Number(x.a.asNeeded) - Number(y.a.asNeeded) || M.saatler(x.a)[0] - M.saatler(y.a)[0] || x.a.label.localeCompare(y.a.label, 'tr'));
  const kartlar = [], gorulen = new Set();
  for (const i of hepsi) {
    if (!i.a.group || i.a.asNeeded) kartlar.push(kart(k, i, simdi));
    else if (!gorulen.has(i.a.group)) {
      gorulen.add(i.a.group);
      kartlar.push(grupKarti(k, i.a.group, hepsi.filter(x => x.a.group === i.a.group && !x.a.asNeeded), simdi));
    }
  }
  return kartlar;
}

// Bugün

/** Doz durumunun simgesi, adı ve rengi. */
const IM = {[M.ALINDI]: ['check', 'Alındı', 'good'], [M.ALINMADI]: ['close', 'Alınmadı', 'bad'], [M.KACIRILDI]: ['close', 'Kaçırıldı', 'bad'], [M.BEKLIYOR]: [null, 'Bekliyor', 'accent'], [M.SONRA]: [null, 'Vakti gelmedi', 'muted'],
  [M.KAYIT_GELMEDI]: ['?', 'Kayıt gelmedi', 'muted'], [M.KAYIT_YOK]: ['?', 'Kayıt yok', 'muted']};
const im = d => { const [ikon] = IM[d.status]; return h(`span.im.d${d.status}`, {'aria-hidden': 'true'}, ikon === '?' ? '?' : ikon && simge(ikon)); };

/** Karttaki gün: -1 dün, 0 bugün, 1 yarın. Gün dönünce kendiliğinden bugüne döner. */
let kayma = 0, kaymaGunu = 0;

export function bugunKarti(k, simdi) {
  const bugun = M.gunOf(simdi);
  if (kaymaGunu !== bugun) kayma = 0;
  const no = bugun + kayma, bas = M.gunBasindan(no) - 1, son = M.gunBasindan(no + 1) - 1, ad = M.yazilanGun(no, simdi);
  const ilaclar = [...k.ilaclar.values()];
  const yakin = k !== B.durum.ben, liste = M.dozlar(ilaclar, k.dozlar, bas, son, simdi, {yakin, hepsi: yakin && !kayma})
    .filter(d => k.ilaclar.has(d.key)); // Silinen ilacın dozları yalnızca geçmişte durur.
  // Dünden kalan, hâlâ cevap bekleyen doz bugün de görünsün.
  const dunden = kayma ? [] : M.dozlar(ilaclar, k.dozlar, simdi - M.DOZ_OMRU, bas, simdi).filter(d => d.status === M.BEKLIYOR && ilaclar.some(i => i.key === d.key && i.a.enabled));
  const ok = (ikon, yon) => {
    const g = kayma + yon;
    return simgeDugme(ikon, g < -1 || g > 1 ? '' : { '-1': 'Dünü göster', 0: 'Bugünü göster', 1: 'Yarını göster' }[g], () => gunuGoster(g), g < -1 || g > 1 ? {style: 'visibility:hidden'} : {});
  };
  const n = kayma ? 0 : M.seri(ilaclar, k.dozlar, simdi);
  if (n > 80) B.eskiGecmis(k).catch(e => console.warn(e)); // Seri, kendiliğinden inen üç aydan uzun olabilir.
  const alinan = liste.filter(d => d.status === M.ALINDI).length, hepsi = [...dunden, ...liste], saatler = Map.groupBy(hepsi, d => Math.floor(d.at / M.DAKIKA));
  return h('section.kart.bugun', {'aria-label': 'Günün ilaçları'}, h('div.satir', ok('left', -1), h('h2', ad), ok('right', 1), h('span.esnek'),
      n > 1 && h('span.seri', {title: `Bütün ilaçlar ${n} gündür alındı`, 'aria-label': n + ' günlük seri'}, simge('flame'), n), liste.length > 0 && halka(alinan, liste.length, kayma > 0)),
    !hepsi.length && h('p.muted', {style: 'padding:.25rem .5rem .5rem'}, ad + ' için doz yok.'),
    h('div.saatler', [...saatler.values()].map(l => saatGrubu(k, l, dunden.includes(l[0]) ? 'Dün ' : '', kayma > 0))),
    !localStorage.getItem('doz.tiklandi') && !(kayma > 0) && hepsi.some(d => d.status === M.BEKLIYOR) && h('p.muted.kucuk', {style: 'margin-top:.75rem'}, 'Aldığın ilacın kutusuna tıkla.'));
}
export function gunuGoster(g) {
  kayma = g;
  kaymaGunu = M.gunOf(Date.now());
  yenile();
}

/** Günün ne kadarının alındığı: dolan halka, ortasında 2/5. */
function halka(alinan, hepsi, yarin) {
  const cevre = 2 * Math.PI * 21, tam = alinan === hepsi && !yarin, yazi = yarin ? hepsi : `${alinan}/${hepsi}`;
  const e = h('span.halka' + (tam ? '.tam' : ''), {role: 'img', 'aria-label': yarin ? `${hepsi} doz var` : tam ? `${hepsi} dozun hepsi alındı` : `${hepsi} dozun ${alinan} tanesi alındı`});
  e.innerHTML = `<svg viewBox="0 0 48 48"><circle cx="24" cy="24" r="21"/>${alinan && !yarin ? `<circle class="dolan" cx="24" cy="24" r="21" stroke-dasharray="${cevre * alinan / hepsi} ${cevre}" transform="rotate(-90 24 24)"/>` : ''}<text x="24" y="29" text-anchor="middle">${yazi}</text></svg>`;
  return e;
}

/** Bir saatin başlığı ve ilaçlarının kutuları. @param gelecek yarının dozu: atlanmış olabilir, ama cevaplanmaz */
function saatGrubu(k, liste, on, gelecek) {
  const an = liste[0].at, s = new Date(an).getHours(), bekleyen = gelecek ? [] : liste.filter(d => d.status === M.BEKLIYOR), ertelenen = bekleyen.find(d => d.until > Date.now()), saat = M.anSaati(an);
  return h('div.saatgrubu', h('div.satir', simge(s >= 6 && s < 19 ? 'sun' : 'moon'), h('time', on + saat), ertelenen && h('span.kucuk.muted', 'Ertelendi: ' + M.anSaati(ertelenen.until)), h('span.esnek'),
      bekleyen.length > 0 && k === B.durum.ben && simgeDugme('alarm', `${saat} ilaçlarını ertele`, e => ertele(e, k, bekleyen)),
      bekleyen.length > 1 && dugme('Hepsi', () => cevapla(k, bekleyen, true), {tur: 'cizgi', ikon: 'check', 'aria-label': `${on}${saat} ilaçlarının hepsini aldım`})),
    h('div.dozkutulari', liste.map(d => dozKutusu(k, d, gelecek))));
}

/** Az önce tıklanan doz; tiki yumuşakça gelir. */
let alinanDoz = '', alinanAn = 0;
function dozKutusu(k, d, gelecek) {
  const {a} = k.ilaclar.get(d.key), bekler = !gelecek && d.status === M.BEKLIYOR, atlandi = gelecek && d.status === M.ALINMADI, soz = atlandi ? 'Atlandı' : IM[d.status][1];
  const miktar = a.unit >= 0 && Object.keys(a.amounts || {}).length ? M.dozMetni({...a, food: 0, note: ''}, d.at) : ''; // Saatine göre değişen miktar gizlenmez.
  return h('button.dozkutusu' + (bekler ? '.bekler' : ''), {title: `${d.name}${miktar ? `, ${miktar}` : ''}: ${soz}`, 'aria-label': `${d.name}${miktar ? `, ${miktar}` : ''}, ${M.anSaati(d.at)}, ${soz}${bekler ? ', aldıysan tıkla' : ''}`,
    onclick: e => {
      if (!bekler) return dozMenusu(e, k, d, gelecek);
      localStorage.setItem('doz.tiklandi', '1');
      alinanAn = Date.now();
      alinanDoz = d.key + d.at;
      cevapla(k, [d], true);
    }}, h('span.dozresmi' + (d.status === M.ALINDI && alinanDoz === d.key + d.at && Date.now() - alinanAn < 700 ? '.yeni' : ''), hap(k.uid, a, 3.75), atlandi ? h('span.im', {'aria-hidden': 'true'}, simge('minus')) : im(d)), h('span.kalin.dozadi', kisaAd(a.label, [...k.ilaclar.values()].map(i => i.a.label))), miktar && h('span.muted.kucuk', miktar));
}

/** Takvimdeki satır. */
function dozSatiri(k, d) {
  const [, yazi, renk] = IM[d.status];
  return h('div.doz', im(d), h('time', M.anSaati(d.at)), h('span.esnek' + (d.status < 0 ? '.muted' : ''), d.name, d.status === M.ALINDI && d.takenAt > 0 && Math.abs(d.takenAt - d.at) >= M.DAKIKA && h('span.muted.kucuk', '  saat ' + M.anSaati(d.takenAt))),
    d.status === M.BEKLIYOR ? dugme('Aldım', () => cevapla(k, [d], true), {tur: 'cizgi'}) : d.status !== M.SONRA && h('button.kucuk.' + renk, {title: 'Düzelt', style: 'padding:.25rem', onclick: e => dozMenusu(e, k, d)}, yazi));
}

/** Telefon da susar ve aynı anda yeniden hatırlatır. */
function ertele(e, k, dozlar) {
  const kendi = k.ilaclar.get(dozlar[0].key)?.a.snoozeMinutes || 10;
  menu(e.currentTarget, M.ertelemeSureleri(kendi).map(dk => [M.ertelemeAdi(dk), () => {
    const until = Date.now() + dk * M.DAKIKA;
    B.dozErtele(k, dozlar, until);
    haber(`Ertelendi, ${M.anSaati(until)} saatinde yeniden hatırlatılır.`);
  }]));
}

/** Cevaplanmış ya da kaydı gelmemiş dozun ayrıntısı ve düzeltilmesi. */
function dozMenusu(e, k, d, gelecek) {
  const alindi = d.status === M.ALINDI, simdi = Date.now(), bilgi = `${M.gunSaat(d.at, simdi)}: ${alindi && d.takenAt ? `alındı, saat ${M.anSaati(d.takenAt)}` : M.kucuk(gelecek && d.status === M.ALINMADI ? 'Atlandı' : IM[d.status][1])}`;
  if (gelecek || d.status === M.SONRA) return pencere(d.name, h('p', bilgi), [['Kapat', null, 'ana']]);
  menu(e.currentTarget, [[alindi ? 'Saati düzelt' : 'Şu saatte aldım…', () => saatSor(k, d)], !alindi && ['Aldım olarak düzelt', () => cevapla(k, [d], true, 0)], d.status !== M.ALINMADI && ['Almadım olarak düzelt', () => cevapla(k, [d], false)]], `${d.name}\n${bilgi}`);
}

function saatSor(k, d) {
  const t = new Date(d.takenAt || d.at);
  let dk = t.getHours() * 60 + t.getMinutes();
  pencere('Saat kaçta alındı?', h('div', h('p.muted.kucuk', {style: 'margin-bottom:.75rem'}, `${d.name}, ${M.gunSaat(d.at, Date.now())} dozu`), saatGiris(dk, v => { dk = v; }, 'Alındığı saat')), [['Vazgeç'], ['Kaydet', () => {
    const an = alinmaAni(d.at, dk);
    if (an > Date.now()) return haber('Bu saat henüz gelmedi.'), false;
    B.dozSaati(k, d, an);
    haber(`Alındı, saat ${M.anSaati(an)}.`);
  }, 'ana']]);
}

function cevapla(k, dozlar, alindi, an) {
  B.dozCevapla(k, dozlar, alindi, an);
  haber(alindi ? 'Alındı olarak işaretlendi.' : 'Alınmadı olarak işaretlendi.');
}

// Kartlar

/** Kapalıyken yalnız ad ve saat; gerisi tıklanınca açılır. */
function kart(k, i, simdi) {
  const {key, a} = i, son = i.adet.lastTaken, acikMi = acik.has(key);
  return h('article.kart', ust(k, i, simdi, 3.25),
    a.asNeeded && dugme('Şimdi aldım', () => simdiAldim(k, i), {tur: 'cizgi', ikon: 'check', style: 'margin-top:.75rem'}),
    acikMi && [!a.asNeeded && [acKapa('Hatırlatılsın', a.enabled, v => B.ilacAcKapa(k, [i], v), a.label + ' hatırlatıcısı'), h('p.muted.kucuk', {style: 'margin-top:.5rem'}, M.durum(a, simdi))],
      a.asNeeded && h('p.muted.kucuk', {style: 'margin-top:.75rem'}, son ? 'Son alınan: ' + M.gunSaat(son, simdi) : 'Gerektiğinde alınır, hatırlatılmaz.'),
      ayrinti(k, i, simdi), uyarilar(k, i, simdi), h('div.satir', {style: 'margin-top:.75rem'}, dugme('Düzenle', () => ilacDuzenle(k, i), {tur: 'duz', ikon: 'edit'}), h('span.esnek'), secenekler(k, i, simdi))]);
}

/** Kartın görünen satırı: resim, ad, saat; dikkat isteyen bir şey varsa o da. */
function ust(k, i, simdi, rem, saatli = true) {
  const {key, a} = i, acikMi = acik.has(key), uyari = M.bitiyorMu(a, i.adet, simdi) ? M.kutuMetni(a, i.adet, simdi).split(',')[0] : M.kutuTarihleri(a).some(g => a.enabled && M.kutuYakin(g, simdi)) && 'Son kullanma tarihi yaklaşıyor ya da geçti';
  return h('button.ilacust', {'aria-expanded': acikMi, 'aria-label': `${a.label} ayrıntıları`, onclick: () => ac(key)}, hap(k.uid, a, rem),
    h('span.esnek', h('span.kalin' + (a.enabled ? '' : '.muted'), a.label), saatli && h('span.muted', a.asNeeded ? 'Gerektiğinde' : M.saatler(a).map(M.saat).join('  ·  ') + (a.enabled ? '' : ', kapalı')),
      !saatli && M.dozMetni(a) && h('span.muted.kucuk', M.dozMetni(a)), uyari && h('span.uyarirengi.kucuk', uyari)), simge(acikMi ? 'up' : 'down'));
}

/** Başka ekrandan gelince ilacın kartı açık dursun. */
export const ilacAc = key => acik.add(key);
const ac = key => {
  if (!acik.delete(key)) acik.add(key);
  yenile();
};

function ayrinti(k, i, simdi) {
  const {a, adet} = i, s = (ad, d) => d && [h('span.muted', ad), h('span', d)];
  const takip = k.takipler.get(i.key)?.o;
  return [h('div.ayrinti', s('Miktar', M.dozMetni(a)), s('Kullanım', M.siklik(a)), !a.asNeeded && s('Hatırlatma', (a.notifyOnly ? 'Bildirim' : 'Alarm') + (a.voice ? ', ses kaydıyla' : '')),
      s('Son alınan', adet.lastTaken > 0 && M.gunSaat(adet.lastTaken, simdi)), s('Bitiş', a.end && M.gunAdi(M.gunNo(a.end), simdi)),
      !M.bitiyorMu(a, adet, simdi) && s('Kutu', M.kutuMetni(a, adet, simdi)), s('Son kullanma', M.kutuTarihleri(a).map(M.tarih).join(', ')), s('İlk günler', takip && M.takipOzeti(takip))),
    (a.everyDays > 1 || a.days > 0) && gunSeridi(a, simdi),
    a.voice && h('div', {style: 'margin-top:.5rem'}, dugme('Ses kaydını dinle', () => dinlet(k, a.voice), {ikon: 'play', tur: 'duz'}))];
}

async function dinlet(k, ad) {
  const adres = await B.dosya(k.uid, 'medicinePhotos', ad);
  if (!adres) return haber('Kayıt henüz buluta yüklenmemiş.');
  new Audio(adres).play().catch(() => haber('Kayıt çalınamadı.'));
}

function secenekler(k, i, simdi) {
  const {a} = i, an = a.enabled ? M.sonraki(a, simdi) : null, atlandi = a.skipUntil > simdi;
  const atla = ms => B.ilaclariDegistir(k, [i], x => ({...x, skipUntil: ms}));
  return simgeDugme('more', a.label + ' seçenekleri', e => menu(e.currentTarget, [
    ['Yeni kutu aldım', () => yeniKutu(k, i)],
    !a.asNeeded && (atlandi ? ['Atlamayı geri al', () => atla(0)] : an !== null && ['Sıradaki dozu atla', () => {
      atla(an);
      haber(`${M.gunSaat(an, simdi)} dozu atlandı.`, 'Geri al', () => atla(0));
    }]),
    ['Kopyala', () => { B.ilacYaz(k, B.yeniKey(), {...a, skipUntil: 0}, {...M.yeniAdet(), stock: i.adet.stock, boxSize: i.adet.boxSize}); haber('İlaç kopyalandı.'); }],
    ['Sil', () => sil(k, i), true],
  ]));
}

function uyarilar(k, i, simdi) {
  return [kutuUyarisi(k, i, simdi), i.a.enabled && M.kutuTarihleri(i.a).filter(g => M.kutuYakin(g, simdi)).map(g => h('div.uyari', h('div', M.kutuTarihi(g, simdi)),
    dugme('Bu kutu bitti', () => B.ilaclariDegistir(k, [i], a => ({...a, expires: a.expires.filter(x => x !== g)})), {tur: 'cizgi', ikon: 'check'})))];
}

function kutuUyarisi(k, i, simdi) {
  return M.bitiyorMu(i.a, i.adet, simdi) && h('div.uyari', h('div', M.kutuMetni(i.a, i.adet, simdi)), dugme('Yeni kutu aldım', () => yeniKutu(k, i), {tur: 'cizgi', ikon: 'plus'}));
}

function yeniKutu(k, {key, a}) {
  yaziSor(`${a.label}: yeni kutuda kaç tane var?`, 'Kutudaki adet', k.ilaclar.get(key).adet.boxSize > 0 ? M.sayi(k.ilaclar.get(key).adet.boxSize) : '', s => {
    const n = M.sayiOku(s);
    if (n <= 0) return haber('Kutudaki adedi yaz.'), false;
    const adet = k.ilaclar.get(key).adet;
    B.adetYaz(k, key, {...adet, stock: Math.max(0, adet.stock) + n, boxSize: n});
  }, {yazi: 'Ekle', max: 8});
}

function simdiAldim(k, i) {
  const simdi = Date.now(), son = i.adet.lastTaken, sonraki = son + i.a.minHours * M.SAAT;
  const al = () => cevapla(k, [{key: i.key, at: simdi, name: i.a.label}], true, simdi);
  if (i.a.minHours && son && simdi < sonraki) {
    sor(`Son dozu ${M.gunSaat(son, simdi)} aldın, ${M.sayi(i.a.minHours)} saat henüz geçmedi (${M.gunSaat(sonraki, simdi)}). Yine de işaretlensin mi?`, 'Yine de aldım', al);
  } else al();
}

function sil(k, i) {
  B.ilacSil(k, i.key);
  haber(i.a.label + ' silindi.', 'Geri al', () => B.ilacYaz(k, i.key, i.a, i.adet));
}

function grupKarti(k, grup, uyeler, simdi) {
  const bas = uyeler.find(u => u.a.enabled && M.sonraki(u.a, simdi) !== null) || uyeler[0];
  return h('article.kart', h('div.satir', h('div.esnek', h('div.kalin' + (bas.a.enabled ? '' : '.muted'), grup), h('div.muted', M.saatler(bas.a).map(M.saat).join('  ·  ') + (bas.a.enabled ? '' : ', kapalı'))),
      simgeDugme('more', grup + ' seçenekleri', e => menu(e.currentTarget, [
        [bas.a.enabled ? 'Hatırlatmayı kapat' : 'Hatırlatmayı aç', () => B.ilacAcKapa(k, uyeler, !bas.a.enabled)],
        ['Bu gruba ilaç ekle', () => ilacDuzenle(k, null, grup)],
        ['Adını değiştir', () => yaziSor('Grubun adı', '', grup, ad => {
          if (!ad) return false;
          // Var olan bir grubun adı verildiyse ona katılır.
          const hedef = ad !== grup && [...k.ilaclar.values()].find(x => x.a.group === ad);
          B.ilaclariDegistir(k, uyeler, a => ({...(hedef ? {...M.zamaniKopyala(a, hedef.a), enabled: hedef.a.enabled} : a), group: ad}));
        })],
        ['Grubu dağıt', () => { B.ilaclariDegistir(k, uyeler, a => ({...a, group: ''})); haber('Grup dağıtıldı. İlaçlar aynı saatlerle duruyor.'); }],
      ]))),
    uyeler.map(i => h('div.uye', ust(k, i, simdi, 2.75, false), acik.has(i.key) && [M.sonraki(i.a, simdi) === null && h('p.muted.kucuk', {style: 'margin-top:.5rem'}, M.durum(i.a, simdi)), ayrinti(k, i, simdi), uyarilar(k, i, simdi),
      h('div.satir', {style: 'margin-top:.75rem'}, dugme('Düzenle', () => ilacDuzenle(k, i), {tur: 'duz', ikon: 'edit'}), h('span.esnek'), secenekler(k, i, simdi))])));
}

// Düzenleme

export function ilacDuzenle(k, i, grup = '') {
  const a = i ? {...i.a, moreTimes: [...i.a.moreTimes]} : {...M.yeniAlarm(true), tint: M.sonrakiRenk([...k.ilaclar.values()].map(x => x.a.tint))};
  if (a.asNeeded) a.end = '';
  const adet = i ? {...i.adet} : M.yeniAdet(), eskiTakip = k.takipler.get(i?.key)?.o;
  let takip = !!eskiTakip && !eskiTakip.off && M.gunNo(eskiTakip.from) + 7 > M.gununNo(Date.now());
  const takipVardi = takip;
  const stokMetni = adet.stock < 0 ? '' : M.sayi(adet.stock);
  M.notuCevir(a, adet);
  let stok = stokMetni, kutu = adet.boxSize > 0 ? M.sayi(adet.boxSize) : '', gunSecildi = !!i, c, form, yeniGrup = null;
  const gruplar = [...new Set([...k.ilaclar.values()].map(x => x.a.group).filter(Boolean))].sort((x, y) => x.localeCompare(y, 'tr'));
  const ad = giris({value: a.label, placeholder: 'ör. Parol 500 mg'}), not = giris({value: a.note, placeholder: 'ör. bol suyla', maxLength: 200});

  const gorunus = h('div'), saatler = h('div'), ust = h('div'), gun = h('div'), bitis = h('div'), birim = h('div'), duzenli = h('div'), grupYeri = h('div');
  const res = resimAlani({uid: k.uid, klasor: 'medicinePhotos', ad: a.photo, etiket: 'İlaç resmi', yoksa: () => hap(k.uid, {...a, photo: ''}, 7),
    ara: () => ad.value.trim() || 'ilaç kutusu', degis: v => { a.photo = v; cizGorunus(); }});
  const cizGorunus = () => gorunus.replaceChildren(...(a.photo ? [] : [h('p.muted.kucuk', {style: 'margin:.75rem 0 .5rem'}, 'Resim yoksa şekliyle ve rengiyle tanınsın:'),
    secim(SEKILLER.map(([s, n], x) => [x, () => simge(s), n]), a.shape, v => { a.shape = v; res.yenile(); }, 'Şekil'),
    h('div.renkler', RENKLER.map(([r, n], x) => h('button', {style: 'background:' + r, 'aria-label': n, title: n, 'aria-pressed': a.tint === x,
      onclick: () => { a.tint = x; res.yenile(); cizGorunus(); }}, a.tint === x && simge('check'))))]));

  const cizGun = () => {
    if (!gunSecildi) ilkBaslangic(a);
    gun.replaceChildren(alan('Başlangıç günü', gunGiris(a.start, v => { a.start = v; gunSecildi = true; })));
  };
  /** @param dk yoksa her seferinde aynı miktar */
  const miktarGiris = (dk, ad) => giris({value: M.sayi(M.miktar(a, dk)), inputMode: 'decimal', maxLength: 8, 'aria-label': ad, style: 'width:6rem;flex:none', onchange: e => {
    const n = M.sayiOku(e.target.value);
    if (n > 0) {
      if (a.unit < 0) { a.unit = M.BIRIMLER.length - 1; cizBirim(); } // Eski kayıt: birimi bilinmiyor, "adet" denir.
      M.miktarKoy(a, dk, n);
    }
    e.target.value = M.sayi(M.miktar(a, dk));
  }});
  const birimAdi = () => h('span.muted.birim', M.BIRIMLER[a.unit] || 'adet');
  const cizBirim = () => {
    birim.replaceChildren(secim(M.BIRIMLER.map((b, x) => [x, b]), a.unit, v => { a.unit = v; cizBirim(); }, 'Birim'));
    for (const e of form?.querySelectorAll('.birim') || []) e.textContent = M.BIRIMLER[a.unit] || 'adet';
  };
  const cizSaat = () => {
    const s = M.saatler(a), koy = yeni => { M.saatleriKoy(a, yeni); cizSaat(); cizGun(); };
    saatler.replaceChildren(...s.map((dk, x) => h('div.satir', {style: 'margin-top:.5rem'}, h('div.esnek', saatGiris(dk, v => koy(s.with(x, v)), `${x + 1}. saat`)), miktarGiris(dk, `${x + 1}. saatte alınan miktar`), birimAdi(),
      s.length > 1 && simgeDugme('close', M.saat(dk) + ' saatini kaldır', () => koy(s.filter((_, y) => y !== x))))),
      dugme('Saat ekle', () => { let dk = (s.at(-1) + 240) % 1440; while (s.includes(dk)) dk = (dk + 60) % 1440; koy([...s, dk]); }, {tur: 'cizgi', ikon: 'plus', style: 'margin-top:.5rem'}));
  };
  const cizBitis = () => bitis.replaceChildren(secim([[false, 'Sürekli kullanıyorum'], [true, 'Bitiş günü var']], !!a.end, v => {
    a.end = v ? M.gunMetni(Math.max(M.gunNo(a.start), M.gununNo(Date.now())) + 6) : '';
    cizBitis();
  }, 'Ne kadar kullanacaksın'), a.end && alan('Bitiş günü', gunGiris(a.end, v => { a.end = v; })));

  const cizGrup = () => grupYeri.replaceChildren(h('select.gir', {'aria-label': 'Grup', onchange: e => {
    if (e.target.value === '+') {
      yaziSor('Yeni grup', 'ör. Sabah ilaçları', '', g => { if (!g) return false; yeniGrup = g; grubaKatil(g); });
      cizGrup();
    } else grubaKatil(e.target.value);
  }}, [['', 'Grupsuz'], ...[...new Set([...gruplar, yeniGrup, grup].filter(Boolean))].map(g => [g, g]), ['+', 'Yeni grup…']].map(([v, n]) => h('option', {value: v, selected: v === a.group}, n))),
    a.group && h('p.muted.kucuk', {style: 'margin-top:.375rem'}, 'Saatler, günler ve hatırlatma şekli gruptaki bütün ilaçlarda ortaktır.'));
  const grubaKatil = g => {
    a.group = g;
    const uye = g && [...k.ilaclar.values()].find(x => x.key !== i?.key && x.a.group === g && !x.a.asNeeded);
    if (uye) {
      Object.assign(a, M.zamaniKopyala(a, uye.a));
      gunSecildi = true;
    }
    cizGrup();
    cizDuzenli();
  };

  const son = h('div'), cizSon = () => son.replaceChildren(...M.kutuTarihleri(a).sort().map(g => h('div.satir', {style: 'margin-top:.5rem'}, simge('box'), h('span.esnek', M.tarih(g)),
    simgeDugme('close', M.tarih(g) + ' tarihini kaldır', () => { a.expires = a.expires.filter(x => x !== g); cizSon(); }))),
  h('div.satir', {style: 'margin-top:.5rem'}, h('div.esnek', yeniTarih), dugme('Ekle', () => {
    if (!M.gunMu(yeniTarih.value)) return haber('Kutunun üstündeki tarihi seç.');
    a.expires = [...new Set([...a.expires || [], yeniTarih.value])];
    yeniTarih.value = '';
    cizSon();
  }, {tur: 'cizgi', 'aria-label': 'Son kullanma tarihini ekle'})));
  const yeniTarih = giris({type: 'date', max: '2100-01-01', 'aria-label': 'Son kullanma tarihi'});
  cizSon();
  const cizDuzenli = () => {
    if (a.asNeeded) {
      duzenli.replaceChildren();
      ust.replaceChildren(h('p.muted.kucuk', {style: 'margin-top:.5rem'}, 'Hatırlatılmaz. Aldıkça "Şimdi aldım" düğmesine basarsın.'),
        h('div.satir', {style: 'margin-top:.75rem'}, h('span.esnek', 'Her seferinde'), miktarGiris(undefined, 'Her seferinde alınan miktar'), birimAdi()),
        sayiGiris('İki doz arası en az kaç saat olsun?', a.minHours ? M.sayi(a.minHours) : '', v => { a.minHours = Math.max(0, Math.round(M.sayiOku(v))); }, 'Uyarma'));
      return;
    }
    cizSaat(); cizGun(); cizBitis(); cizGrup();
    const siklik = h('div', siklikSecimi(a));
    ust.replaceChildren(h('div.bolum', 'Hangi saatlerde, ne kadar?'), saatler);
    duzenli.replaceChildren(h('div.bolum', 'Ne sıklıkla?'), siklik, gun,
      h('div.bolum', 'Ne kadar kullanacaksın?'), bitis, h('div.bolum', 'Hangi grupta?'), grupYeri, h('div.bolum', 'Telefonda nasıl hatırlatsın?'),
      secim([[false, 'Alarm'], [true, 'Bildirim']], a.notifyOnly, v => { a.notifyOnly = v; }, 'Telefonda nasıl hatırlatsın'),
      h('div.alan', h('span', 'Erteleme süresi'), ertelemeSecimi(a)),
      acKapa('Aldım demezsem 15 dakikada bir tekrar hatırlat', a.nag, v => { a.nag = v; }),
      acKapa('Ses giderek yükselsin', a.rising, v => { a.rising = v; }), acKapa('Titreşim', a.vibrate, v => { a.vibrate = v; }));
  };

  const kaydet = () => {
    a.label = ad.value.trim();
    a.note = not.value.trim();
    if (!a.label) return haber('İlacın adını yaz.'), ad.focus();
    a.enabled = true;
    a.skipUntil = 0;
    if (a.asNeeded) a.amounts = {};
    const an = a.asNeeded ? 0 : M.sonraki(a, Date.now());
    if (an === null) return haber('Bitiş gününe kadar çalacağı gün kalmadı. Bitiş gününü ileri al.');
    // Adet yazısına dokunulmadıysa kayıttaki sayı kalır: pencere açıkken doz alınmış olabilir.
    const guncel = i && k.ilaclar.get(i.key)?.adet || adet;
    const yeni = {...guncel, stock: stok === stokMetni ? guncel.stock : M.sayiOku(stok), boxSize: Math.max(0, M.sayiOku(kutu))};
    const key = i?.key || B.yeniKey();
    if (takip !== takipVardi) B.kayitYaz(k, 'takipler', key, takip ? {name: a.label, from: M.gunMetni(M.gununNo(Date.now())), days: {}} : {...eskiTakip, off: true});
    B.ilacYaz(k, key, a, JSON.stringify(yeni) === JSON.stringify(guncel) && i ? null : yeni);
    haber(k !== B.durum.ben ? 'Kaydedildi. Onun telefonuna gönderiliyor.' : a.asNeeded ? 'Kaydedildi.' : 'Hatırlatıcı kuruldu: ' + M.kalan(Date.now(), an));
    c.kapat();
  };
  // Yeni ilaçta ad, saat ve miktar yeter; gerisi istenince açılır.
  const diger = h('div', {hidden: !i});
  const digerDugmesi = h('button.digerayar', {'aria-expanded': !!i, onclick: () => { diger.hidden = !diger.hidden; digerDugmesi.setAttribute('aria-expanded', !diger.hidden); }}, h('span.esnek', h('span.kalin', 'Diğer ayarlar'), h('span.muted.kucuk', 'Günler, grup, aç ya da tok, görünüş, kutu')), simge('right'));
  form = h('form', {onsubmit: e => { e.preventDefault(); kaydet(); }, onpaste: res.yapistir}, alan('İlacın adı', ad), h('div.bolum', 'Birimi'), birim, ust, digerDugmesi, diger, h('button', {type: 'submit', hidden: true}));
  diger.append(
    h('div.bolum', 'Nasıl kullanıyorsun?'), secim([[false, 'Düzenli'], [true, 'Gerektiğinde']], a.asNeeded, v => { a.asNeeded = v; if (v) M.miktarKoy(a, undefined, M.miktar({...a, asNeeded: false}, M.saatler(a)[0])); cizDuzenli(); }, 'Nasıl kullanıyorsun'), duzenli,
    h('div.bolum', 'Aç mı, tok mu?'), h('div', secim([[0, 'Fark etmez'], [1, 'Aç karnına'], [2, 'Tok karnına']], a.food, v => { a.food = v; }, 'Aç ya da tok')), alan('Not', not), h('div.bolum', 'Görünüşü'), h('div', res), gorunus,
    h('div.bolum', 'Kutuda kaç tane kaldı?'), h('div.satir', {style: 'gap:.75rem;align-items:flex-end'}, h('div.esnek', sayiGiris('Kalan adet', stok, v => { stok = v; }, 'Sayılmıyor')),
      h('div.esnek', sayiGiris('Yeni kutudaki', kutu, v => { kutu = v; }, 'ör. 30'))),
    alan('Bitmesine kaç gün kala haber versin?', h('select.gir', {onchange: e => { a.warnDays = Number(e.target.value); }}, Array.from({length: 30}, (_, x) => h('option', {value: x + 1, selected: a.warnDays === x + 1}, `${x + 1} gün`)))),
    h('div.bolum', 'Son kullanma tarihi'), h('p.muted.kucuk', 'Bir ay ve bir hafta kala haber verilir. Kutuda yalnız ay yazıyorsa ayın son gününü seç.'), son,
    acKapa('İlk 7 gün "Bugün nasılsın?" diye sorsun', takip, v => { takip = v; }), h('p.muted.kucuk', {style: 'margin-top:.375rem'}, k === B.durum.ben ? 'Soruyu telefonun sorar, cevaplar burada da görünür.' : 'Soruyu onun telefonu sorar.'),
    i && dugme('İlacı sil', () => { c.kapat(); sil(k, i); }, {tur: 'sil', style: 'margin-top:1rem'}));
  cizBirim();
  cizGorunus();
  if (grup && !i) grubaKatil(grup);
  else cizDuzenli();
  c = cekmece(i ? 'İlacı düzenle' : 'Yeni ilaç', form, [dugme('Vazgeç', () => c.kapat()), dugme('Kaydet', kaydet, {tur: 'ana'})]);
}

// Geçmiş

export function gecmis(k) {
  let secili = M.gunOf(Date.now()), [y, ay] = M.gunMetni(secili).split('-').map(Number);
  ay--;
  const yer = h('div');
  const ciz = () => {
    const simdi = Date.now(), ilk = Math.round(Date.UTC(y, ay, 1) / M.GUN), sonra = Math.round(Date.UTC(y, ay + 1, 1) / M.GUN);
    const gunler = new Map();
    for (const d of M.dozlar([...k.ilaclar.values()], k.dozlar, M.gunBasindan(ilk) - 1, M.gunBasindan(sonra) - 1, simdi)) {
      if (d.status === M.SONRA) continue;
      const g = M.gunOf(d.at);
      gunler.set(g, [...(gunler.get(g) || []), d]);
    }
    const biten = [...gunler.values()].flat().filter(d => d.status !== M.BEKLIYOR), alinan = biten.filter(d => d.status === M.ALINDI).length;
    const cevir = n => { const z = new Date(y, ay + n, 1); y = z.getFullYear(); ay = z.getMonth(); eskiMi(); ciz(); };
    const liste = gunler.get(secili) || [];
    const ozet = ozetKarti(k, simdi, () => alinmaEkrani(k));
    yer.replaceChildren(...(ozet ? [ozet] : []), h('div.kart', ozet && {style: 'margin-top:.75rem'}, h('div.satir', simgeDugme('back', 'Önceki ay', () => cevir(-1)), h('div.esnek.kalin', {style: 'text-align:center'}, M.ayAdi(y, ay)),
        h('button.simge', {'aria-label': 'Sonraki ay', title: 'Sonraki ay', style: 'transform:scaleX(-1)', onclick: () => cevir(1)}, simge('back'))),
      h('div.takvim', M.GUNLER.map(g => h('span.muted.kucuk', g)), Array.from({length: M.haftaninGunu(ilk)}, () => h('span')),
        Array.from({length: sonra - ilk}, (_, n) => {
          const g = ilk + n, b = (gunler.get(g) || []).filter(d => d.status !== M.BEKLIYOR), al = b.filter(d => d.status === M.ALINDI).length;
          const [sinif, soz] = !b.length ? ['', 'kayıt yok'] : al === b.length ? ['.hepsi', 'hepsi alındı'] : al ? ['.biraz', 'bir kısmı alındı'] : ['.hic', 'alınmadı'];
          return h('button', {'aria-pressed': g === secili, 'aria-label': `${n + 1}, ${soz}`, onclick: () => { secili = g; ciz(); }}, h('i' + sinif, n + 1, sinif && sinif !== '.biraz' && h('b', simge(sinif === '.hepsi' ? 'check' : 'close'))));
        })),
      biten.length > 0 && h('p', {style: 'margin-top:.75rem'}, `Bu ay alınan doz: ${alinan} / ${biten.length}`)),
    h('div.bolum', M.yazilanGun(secili, simdi)), !liste.length ? h('p.muted', 'Bu gün için kayıt yok.')
      : h('div.kart', liste.map(d => dozSatiri(k, d)), h('p.muted.kucuk', {style: 'margin-top:.5rem'}, 'Yanlış işaretlediysen sağdaki yazıya tıklayıp düzelt.')),
    h('div', gunOlcumleri(k, secili), !bolumKapali('belirti') && gunBelirtileri(k, secili)));
  };
  const eskiMi = () => {
    if (Date.now() - new Date(y, ay, 1) > 85 * M.GUN) B.eskiGecmis(k).catch(() => haber('Eski kayıtlar indirilemedi. İnterneti kontrol et.'));
  };
  ciz();
  const birak = yenile.ekle(ciz);
  cekmece('Takvim' + (k === B.durum.ben ? '' : ': ' + kisiAdi(k)), yer, null, {kapanirken: birak});
}

let ozetMi = true;
/** Doktora gösterilecek tek sayfa ya da ilaçların resimli listesi; yazdırılabilir. */
export function gosterSayfasi() {
  const k = kisi(), simdi = Date.now(), hepsi = [...k.ilaclar.values()], suan = i => i.a.asNeeded || i.a.enabled && M.sonraki(i.a, simdi) !== null, ben = k === B.durum.ben;
  const kutu = i => h('div.kart', hap(k.uid, i.a, 8), h('div.kalin', {style: 'margin-top:.625rem;font-size:1.125rem'}, i.a.label), M.dozMetni(i.a) && h('div.muted', M.dozMetni(i.a)),
    !i.a.asNeeded && h('div.kalin', M.saatler(i.a).map(M.saat).join('  ·  ')), h('div.muted.kucuk', M.siklik(i.a)));
  const bolum = l => h('div.izgara.dizi', l.map(kutu)), eski = hepsi.filter(i => !suan(i)), ad = ben ? B.durum.adlar[''] || k.ad : kisiAdi(k);
  return [icBaslik('tedavi', 'İlaçları göster', dugme('Yazdır', () => print(), {tur: 'ana', ikon: 'print'})), h('div.govde', !k.hazir ? h('p.bos', 'İlaçlar geliyor…') : [
    B.durum.yakinlar.length > 0 && h('div.kisiler', [B.durum.ben, ...B.durum.yakinlar].map(y => h('button.cip', {'aria-pressed': y === k, onclick: () => kisiSec(y)}, kisiAdi(y)))),
    h('div.ozetsecimi', secim([[true, 'Tek sayfa özet'], [false, 'Resimli liste']], ozetMi, v => { ozetMi = v; yenile(); }, 'Ne gösterilsin')),
    ozetMi ? ozetKagidi(k, ad.includes('@') ? '' : ad, simdi) : [h('h2.altbaslik', ad.includes('@') ? 'İlaçlarım' : ad + ': ilaçlar'), h('p.muted.kucuk', {style: 'margin-bottom:.75rem'}, M.tarih(M.gunMetni(M.gununNo(simdi)))),
      !hepsi.length ? h('p.bos', 'Burada henüz ilaç yok.') : bolum(hepsi.filter(suan)), eski.length > 0 && [h('div.bolum.muted', 'Şu an kullanılmayanlar'), bolum(eski)]]])];
}

/** Doktora verilecek A4 kâğıt; sığmayan satırlar en uzun bölümden başlayarak çıkar. */
function ozetKagidi(k, ad, simdi) {
  const bolumler = doktorOzeti(k, k === B.durum.ben ? B.durum.kart : null, simdi), ic = h('div'), kagit = h('article.kagita4', {'aria-label': 'Doktor özeti'}, ic,
    h('footer', 'Dosely ile hazırlandı. Kişinin kendi kayıtlarıdır, tıbbi değerlendirme değildir.'));
  const ciz = () => ic.replaceChildren(h('h2', 'Doktor özeti' + (ad ? ': ' + ad : '')), h('p.soluk', `${M.tarih(M.gunMetni(M.gununNo(simdi)))}, son ${GUNLER} gün`),
    ...bolumler.map(b => h('section', h('h3', b.baslik), b.satirlar.map(s => h('p' + (s.startsWith('•') ? '.madde' : ''), s.replace(/^•\s*/, ''))), b.atilan > 0 && h('p.soluk', `ve ${b.atilan} satır daha`))));
  const olcu = h('div.olcu', kagit);
  document.body.append(olcu); // Yüksekliği ancak sayfadayken bilinir.
  ciz();
  while (ic.offsetHeight > olcu.clientHeight && ozetiKisalt(bolumler)) ciz();
  olcu.remove();
  return kagit;
}
