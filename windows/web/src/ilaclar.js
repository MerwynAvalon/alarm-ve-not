import * as M from './model.js';
import * as B from './bulut.js';
import {h, simge, dugme, simgeDugme, anahtar, acKapa, alan, secim, cekmece, pencere, menu, haber, sor, yaziSor} from './arayuz.js';
import {gunSeridi, giris, saatGiris, gunGiris, sayiGiris, siklikSecimi, hap, resimAlani, ilkBaslangic, ERTELEME, SEKILLER, RENKLER} from './parca.js';
import {yenile} from './ayarlar.js';

let kisiUid = '';
const acik = new Set();
const kisi = () => B.durum.yakinlar.find(y => y.uid === kisiUid) || B.durum.ben;
export const kisiAdi = k => k === B.durum.ben ? B.durum.adlar[''] || 'Benim' : B.durum.adlar[k.uid] || k.ad;

export function ilacEkrani() {
  const simdi = Date.now(), k = kisi(), ben = k === B.durum.ben;
  if (ben) kisiUid = '';
  const hepsi = [...k.ilaclar.values()].sort((x, y) => Number(x.a.asNeeded) - Number(y.a.asNeeded) || M.saatler(x.a)[0] - M.saatler(y.a)[0] || x.a.label.localeCompare(y.a.label, 'tr'));
  const kartlar = [], gorulen = new Set();
  for (const i of hepsi) {
    if (!i.a.group || i.a.asNeeded) kartlar.push(kart(k, i, simdi));
    else if (!gorulen.has(i.a.group)) {
      gorulen.add(i.a.group);
      kartlar.push(grupKarti(k, i.a.group, hepsi.filter(x => x.a.group === i.a.group && !x.a.asNeeded), simdi));
    }
  }
  return [h('header.baslik', h('h1', 'İlaçlar'), dugme('Geçmiş', () => gecmis(k), {ikon: 'calendar'}),
      hepsi.length > 0 && dugme('İlaçları göster', () => goster(k), {ikon: 'image'}), dugme('İlaç ekle', () => ilacDuzenle(k), {tur: 'ana', ikon: 'plus'})),
    h('div.govde', B.durum.yakinlar.length > 0 && h('div.kisiler', [B.durum.ben, ...B.durum.yakinlar].map(y => h('span.satir', {style: 'gap:0'},
        h('button.cip', {'aria-pressed': y === k, onclick: () => { kisiUid = y === B.durum.ben ? '' : y.uid; yenile(); }}, kisiAdi(y)),
        y === k && simgeDugme('edit', 'Adı değiştir', () => adDegistir(y))))),
      !ben && h('p.muted.kucuk', {style: 'margin-bottom:.75rem'}, 'Bu ilaçları onun telefonu hatırlatır. Yaptığın değişiklik oraya internete bağlanınca ulaşır.'),
      h('div.ikili', h('div', !k.hazir ? h('p.bos', 'İlaçlar geliyor…') : !kartlar.length
          ? h('p.bos', ben ? 'Henüz ilaç yok.\nİlacın adını yazıp resmini ve saatlerini ekle.' : 'Burada henüz ilaç yok.\nEklediğin ilaç onun telefonuna gider.')
          : h('div.izgara', kartlar)),
        h('div.sutun.saglar', bugunKarti(k, simdi), randevuKarti(k, simdi))))];
}

function adDegistir(y) {
  const ben = y === B.durum.ben;
  yaziSor(ben ? 'Adın' : 'Adını değiştir', ben ? 'ör. Ahmet' : 'ör. Annem', ben ? B.durum.adlar[''] || '' : kisiAdi(y), ad => B.adKoy(ben ? '' : y.uid, ad),
    {aciklama: ben ? 'İlaçlarını paylaştığın kişiler de bu adı görür.' : 'Bu adı yalnızca sen görürsün. Boş bırakırsan kendi adı görünür.'});
}

// Bugün

const IM = {[M.ALINDI]: ['check', 'Alındı', 'good'], [M.ALINMADI]: ['close', 'Alınmadı', 'bad'], [M.KACIRILDI]: ['close', 'Kaçırıldı', 'bad'], [M.BEKLIYOR]: [null, 'Bekliyor', 'accent'], [M.SONRA]: [null, '', 'muted'],
  [M.KAYIT_GELMEDI]: [null, 'Kayıt gelmedi', 'muted'], [M.KAYIT_YOK]: [null, 'Kayıt yok', 'muted']};

/** Karttaki gün: -1 dün, 0 bugün, 1 yarın. Gece yarısı kendiliğinden bugüne döner. */
let kayma = 0, kaymaGunu = 0;

function bugunKarti(k, simdi) {
  const bugun = M.gununNo(simdi);
  if (kaymaGunu !== bugun) kayma = 0;
  const no = bugun + kayma, bas = M.anOf(no, 0) - 1, son = M.anOf(no + 1, 0) - 1;
  const ilaclar = [...k.ilaclar.values()];
  const yakin = k !== B.durum.ben, liste = M.dozlar(ilaclar, k.dozlar, bas, son, simdi, {yakin, hepsi: yakin && !kayma})
    .filter(d => k.ilaclar.has(d.key)); // Silinen ilacın dozları yalnızca geçmişte durur.
  // Dünden kalan, hâlâ cevap bekleyen doz bugün de görünsün.
  const dunden = kayma ? [] : M.dozlar(ilaclar, k.dozlar, simdi - M.DOZ_OMRU, bas, simdi).filter(d => d.status === M.BEKLIYOR && ilaclar.some(i => i.key === d.key && i.a.enabled));
  const gunler = h('div.gunsec', {role: 'group', 'aria-label': 'Gün'}, [-1, 0, 1].map(g => h('button.cip', {'aria-pressed': g === kayma, onclick: () => { kayma = g; kaymaGunu = bugun; yenile(); }}, M.gunAdi(bugun + g, simdi))));
  if (!liste.length && !dunden.length) return h('section.kart', gunler, h('p.muted', M.gunAdi(no, simdi) + ' için doz yok.'));
  const alinan = liste.filter(d => d.status === M.ALINDI).length, bekleyen = [...dunden, ...liste.filter(d => d.status === M.BEKLIYOR)];
  return h('section.kart', gunler,
    kayma > 0 ? h('p.muted.kucuk', `${liste.length} doz`) : [h('p.kalin.kucuk.' + (alinan === liste.length ? 'good' : 'muted'), alinan === liste.length ? 'Hepsi alındı' : `${alinan} / ${liste.length} doz alındı`),
      h('div.cubuk', h('i', {style: `width:${liste.length ? 100 * alinan / liste.length : 0}%`}))],
    [...dunden, ...liste].map(d => dozSatiri(k, d, dunden.includes(d) ? 'Dün ' : '', kayma > 0)),
    bekleyen.length > 1 && dugme('Hepsini aldım', () => cevapla(k, bekleyen, true), {tur: 'ana', style: 'width:100%;margin-top:.75rem'}));
}

/** @param gelecek yarının dozu: atlanmış olabilir, ama cevaplanmaz */
function dozSatiri(k, d, on = '', gelecek = false) {
  const [ikon, yazi, renk] = IM[d.status];
  return h('div.doz', h(`span.im.d${d.status}`, ikon && simge(ikon)), h('time', on + M.anSaati(d.at)),
    h('span.esnek' + (d.status < 0 ? '.muted' : ''), d.name),
    gelecek ? d.status === M.ALINMADI && h('span.kucuk.muted', 'Atlandı') : d.status === M.BEKLIYOR ? dugme('Aldım', () => cevapla(k, [d], true), {tur: 'cizgi', style: 'min-height:2rem;padding:.125rem .75rem'})
      : d.status !== M.SONRA && h('button.kucuk.' + renk, {title: 'Düzelt', style: 'padding:.25rem', onclick: e => duzelt(e, k, d)}, yazi));
}

function duzelt(e, k, d) {
  menu(e.currentTarget, [d.status !== M.ALINDI && ['Aldım', () => cevapla(k, [d], true, 0)], d.status !== M.ALINMADI && ['Almadım', () => cevapla(k, [d], false)]]);
}

function cevapla(k, dozlar, alindi, an) {
  B.dozCevapla(k, dozlar, alindi, an);
  haber(alindi ? 'Alındı olarak işaretlendi.' : 'Alınmadı olarak işaretlendi.');
}

// Kartlar

function kart(k, i, simdi) {
  const {key, a} = i, son = i.adet.lastTaken;
  return h('article.kart', h('div.satir', {style: 'gap:.75rem'}, hap(k.uid, a, 4),
      h('div.esnek', h('div.kalin' + (a.enabled ? '' : '.muted'), {style: 'font-size:1.125rem'}, a.label), M.dozMetni(a) && h('div.muted', M.dozMetni(a))),
      !a.asNeeded && anahtar(a.label + ' hatırlatıcısı', a.enabled, v => B.ilacAcKapa(k, [i], v)), secenekler(k, i, simdi)),
    a.asNeeded ? [h('p.muted.kucuk', {style: 'margin:.75rem 0'}, son ? 'Son alınan: ' + M.gunSaat(son, simdi) : 'Gerektiğinde alınır, hatırlatılmaz.'),
      dugme('Şimdi aldım', () => simdiAldim(k, i), {tur: 'cizgi', ikon: 'check'})] : zaman(a, simdi, () => ac(key), acik.has(key)),
    kutuUyarisi(k, i, simdi), acik.has(key) && !a.asNeeded && ayrinti(k, i, simdi));
}

const ac = key => {
  if (!acik.delete(key)) acik.add(key);
  yenile();
};

function zaman(a, simdi, is, acikMi) {
  return h('div.satir', {style: 'margin-top:.625rem'}, h('div.esnek', h('div.saatler' + (a.enabled ? '' : '.muted'), M.saatler(a).map(M.saat).join('  ·  ')),
      h('div.muted.kucuk', (a.everyDays === 1 && !a.days ? '' : M.siklik(a) + '  ·  ') + M.durum(a, simdi))),
    is && simgeDugme(acikMi ? 'up' : 'down', acikMi ? 'Ayrıntıları kapat' : 'Ayrıntıları aç', is));
}

function ayrinti(k, i, simdi) {
  const {a, adet} = i, s = (ad, d) => d && [h('span.muted', ad), h('span', d)];
  return [h('div.ayrinti', s('Kullanım', M.siklik(a)), s('Hatırlatma', (a.notifyOnly ? 'Bildirim' : 'Alarm') + (a.voice ? ', ses kaydıyla' : '')),
      s('Son alınan', adet.lastTaken > 0 && M.gunSaat(adet.lastTaken, simdi)), s('Bitiş', a.end && M.gunAdi(M.gunNo(a.end), simdi)),
      !M.bitiyorMu(a, adet, simdi) && s('Kutu', M.kutuMetni(a, adet, simdi))),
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
    ['Düzenle', () => ilacDuzenle(k, i)],
    ['Yeni kutu aldım', () => yeniKutu(k, i)],
    !a.asNeeded && (atlandi ? ['Atlamayı geri al', () => atla(0)] : an !== null && ['Sıradaki dozu atla', () => {
      atla(an);
      haber(`${M.gunSaat(an, simdi)} dozu atlandı.`, 'Geri al', () => atla(0));
    }]),
    ['Kopyala', () => { B.ilacYaz(k, B.yeniKey(), {...a, skipUntil: 0}, {...M.yeniAdet(), stock: i.adet.stock, boxSize: i.adet.boxSize}); haber('İlaç kopyalandı.'); }],
    ['Sil', () => sil(k, i), true],
  ]));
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
  return h('article.kart', h('div.satir', h('div.esnek.kalin' + (bas.a.enabled ? '' : '.muted'), {style: 'font-size:1.125rem'}, grup),
      anahtar(grup + ' hatırlatıcısı', bas.a.enabled, v => B.ilacAcKapa(k, uyeler, v)),
      simgeDugme('more', grup + ' seçenekleri', e => menu(e.currentTarget, [
        ['Bu gruba ilaç ekle', () => ilacDuzenle(k, null, grup)],
        ['Adını değiştir', () => yaziSor('Grubun adı', '', grup, ad => {
          if (!ad) return false;
          // Var olan bir grubun adı verildiyse ona katılır.
          const hedef = ad !== grup && [...k.ilaclar.values()].find(x => x.a.group === ad);
          B.ilaclariDegistir(k, uyeler, a => ({...(hedef ? {...M.zamaniKopyala(a, hedef.a), enabled: hedef.a.enabled} : a), group: ad}));
        })],
        ['Grubu dağıt', () => { B.ilaclariDegistir(k, uyeler, a => ({...a, group: ''})); haber('Grup dağıtıldı. İlaçlar aynı saatlerle duruyor.'); }],
      ]))),
    zaman(bas.a, simdi),
    uyeler.map(i => h('div.uye', h('div.satir', {style: 'gap:.75rem'}, hap(k.uid, i.a, 3.25),
        h('div.esnek', h('div.kalin' + (i.a.enabled ? '' : '.muted'), i.a.label), M.dozMetni(i.a) && h('div.muted.kucuk', M.dozMetni(i.a)),
          M.sonraki(i.a, simdi) === null && h('div.muted.kucuk', M.durum(i.a, simdi))),
        simgeDugme(acik.has(i.key) ? 'up' : 'down', i.a.label + ' ayrıntıları', () => ac(i.key)), secenekler(k, i, simdi)),
      kutuUyarisi(k, i, simdi), acik.has(i.key) && ayrinti(k, i, simdi))));
}

// Düzenleme

function ilacDuzenle(k, i, grup = '') {
  const a = i ? {...i.a, moreTimes: [...i.a.moreTimes]} : M.yeniAlarm(true);
  if (a.asNeeded) a.end = '';
  const adet = i ? {...i.adet} : M.yeniAdet();
  const stokMetni = adet.stock < 0 ? '' : M.sayi(adet.stock);
  M.notuCevir(a, adet);
  let stok = stokMetni, kutu = adet.boxSize > 0 ? M.sayi(adet.boxSize) : '', gunSecildi = !!i, c, form, yeniGrup = null;
  const gruplar = [...new Set([...k.ilaclar.values()].map(x => x.a.group).filter(Boolean))].sort((x, y) => x.localeCompare(y, 'tr'));
  const ad = giris({value: a.label, placeholder: 'ör. Parol 500 mg'}), not = giris({value: a.note, placeholder: 'ör. bol suyla', maxLength: 200});

  const gorunus = h('div'), saatler = h('div'), gun = h('div'), bitis = h('div'), birim = h('div'), duzenli = h('div'), grupYeri = h('div');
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

  const cizDuzenli = () => {
    if (a.asNeeded) {
      duzenli.replaceChildren(h('p.muted.kucuk', {style: 'margin-top:.5rem'}, 'Hatırlatılmaz. Aldıkça "Şimdi aldım" düğmesine basarsın.'),
        h('div.satir', {style: 'margin-top:.75rem'}, h('span.esnek', 'Her seferinde'), miktarGiris(undefined, 'Her seferinde alınan miktar'), birimAdi()),
        sayiGiris('İki doz arası en az kaç saat olsun?', a.minHours ? M.sayi(a.minHours) : '', v => { a.minHours = Math.max(0, Math.round(M.sayiOku(v))); }, 'Uyarma'));
      return;
    }
    cizSaat(); cizGun(); cizBitis(); cizGrup();
    const siklik = h('div', siklikSecimi(a));
    duzenli.replaceChildren(h('div.bolum', 'Hangi grupta?'), grupYeri, h('div.bolum', 'Hangi saatlerde, ne kadar?'), saatler, h('div.bolum', 'Ne sıklıkla?'), siklik, gun,
      h('div.bolum', 'Ne kadar kullanacaksın?'), bitis, h('div.bolum', 'Telefonda nasıl hatırlatsın?'),
      secim([[false, 'Alarm'], [true, 'Bildirim']], a.notifyOnly, v => { a.notifyOnly = v; }, 'Telefonda nasıl hatırlatsın'),
      alan('Erteleme süresi', secim(ERTELEME, a.snoozeMinutes, v => { a.snoozeMinutes = v; })),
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
    B.ilacYaz(k, i?.key || B.yeniKey(), a, JSON.stringify(yeni) === JSON.stringify(guncel) && i ? null : yeni);
    haber(k !== B.durum.ben ? 'Kaydedildi. Onun telefonuna gönderiliyor.' : a.asNeeded ? 'Kaydedildi.' : 'Hatırlatıcı kuruldu: ' + M.kalan(Date.now(), an));
    c.kapat();
  };
  form = h('form', {onsubmit: e => { e.preventDefault(); kaydet(); }, onpaste: res.yapistir}, alan('İlacın adı', ad), h('div.bolum', 'Birimi'), birim,
    h('div', {style: 'margin-top:.5rem'}, secim([[0, 'Fark etmez'], [1, 'Aç karnına'], [2, 'Tok karnına']], a.food, v => { a.food = v; }, 'Aç ya da tok')), alan('Not', not), h('div', {style: 'margin-top:.75rem'}, res), gorunus,
    h('div.bolum', 'Nasıl kullanıyorsun?'), secim([[false, 'Düzenli'], [true, 'Gerektiğinde']], a.asNeeded, v => { a.asNeeded = v; if (v) M.miktarKoy(a, undefined, M.miktar({...a, asNeeded: false}, M.saatler(a)[0])); cizDuzenli(); }, 'Nasıl kullanıyorsun'), duzenli,
    h('div.bolum', 'Kutuda kaç tane kaldı?'), h('div.satir', {style: 'gap:.75rem;align-items:flex-end'}, h('div.esnek', sayiGiris('Kalan adet', stok, v => { stok = v; }, 'Sayılmıyor')),
      h('div.esnek', sayiGiris('Yeni kutudaki', kutu, v => { kutu = v; }, 'ör. 30'))),
    alan('Bitmesine kaç gün kala haber versin?', h('select.gir', {onchange: e => { a.warnDays = Number(e.target.value); }}, Array.from({length: 30}, (_, x) => h('option', {value: x + 1, selected: a.warnDays === x + 1}, `${x + 1} gün`)))),
    i && dugme('İlacı sil', () => { c.kapat(); sil(k, i); }, {tur: 'sil', style: 'margin-top:1rem'}), h('button', {type: 'submit', hidden: true}));
  cizBirim();
  cizGorunus();
  if (grup && !i) grubaKatil(grup);
  else cizDuzenli();
  c = cekmece(i ? 'İlacı düzenle' : 'Yeni ilaç', form, [dugme('Vazgeç', () => c.kapat()), dugme('Kaydet', kaydet, {tur: 'ana'})]);
}

// Geçmiş

function gecmis(k) {
  const t = new Date();
  let y = t.getFullYear(), ay = t.getMonth(), secili = M.gununNo(Date.now());
  const yer = h('div');
  const ciz = () => {
    const simdi = Date.now(), ilk = Math.round(Date.UTC(y, ay, 1) / M.GUN), sonra = Math.round(Date.UTC(y, ay + 1, 1) / M.GUN);
    const gunler = new Map();
    for (const d of M.dozlar([...k.ilaclar.values()], k.dozlar, M.anOf(ilk, 0) - 1, M.anOf(sonra, 0) - 1, simdi)) {
      if (d.status === M.SONRA) continue;
      const g = M.gununNo(d.at);
      gunler.set(g, [...(gunler.get(g) || []), d]);
    }
    const biten = [...gunler.values()].flat().filter(d => d.status !== M.BEKLIYOR), alinan = biten.filter(d => d.status === M.ALINDI).length;
    const cevir = n => { const z = new Date(y, ay + n, 1); y = z.getFullYear(); ay = z.getMonth(); eskiMi(); ciz(); };
    const liste = gunler.get(secili) || [];
    yer.replaceChildren(h('div.kart', h('div.satir', simgeDugme('back', 'Önceki ay', () => cevir(-1)), h('div.esnek.kalin', {style: 'text-align:center'}, M.ayAdi(y, ay)),
        h('button.simge', {'aria-label': 'Sonraki ay', title: 'Sonraki ay', style: 'transform:scaleX(-1)', onclick: () => cevir(1)}, simge('back'))),
      h('div.takvim', M.GUNLER.map(g => h('span.muted.kucuk', g)), Array.from({length: M.haftaninGunu(ilk)}, () => h('span')),
        Array.from({length: sonra - ilk}, (_, n) => {
          const g = ilk + n, b = (gunler.get(g) || []).filter(d => d.status !== M.BEKLIYOR), al = b.filter(d => d.status === M.ALINDI).length;
          const [sinif, soz] = !b.length ? ['', 'kayıt yok'] : al === b.length ? ['.hepsi', 'hepsi alındı'] : al ? ['.biraz', 'bir kısmı alındı'] : ['.hic', 'alınmadı'];
          return h('button', {'aria-pressed': g === secili, 'aria-label': `${n + 1}, ${soz}`, onclick: () => { secili = g; ciz(); }}, h('i' + sinif, n + 1));
        })),
      biten.length > 0 && h('p', {style: 'margin-top:.75rem'}, `Bu ay alınan doz: ${alinan} / ${biten.length}`)),
    h('div.bolum', M.gunAdi(secili, simdi)), !liste.length ? h('p.muted', 'Bu gün için kayıt yok.')
      : h('div.kart', liste.map(d => dozSatiri(k, d)), h('p.muted.kucuk', {style: 'margin-top:.5rem'}, 'Yanlış işaretlediysen sağdaki yazıya tıklayıp düzelt.')));
  };
  const eskiMi = () => {
    if (Date.now() - new Date(y, ay, 1) > 85 * M.GUN) B.eskiGecmis(k).catch(() => haber('Eski kayıtlar indirilemedi. İnterneti kontrol et.'));
  };
  ciz();
  const birak = yenile.ekle(ciz);
  cekmece('İlaç geçmişi' + (k === B.durum.ben ? '' : ': ' + kisiAdi(k)), yer, null, {kapanirken: birak});
}

/** İlaçları yalnızca görsel olarak gösterir, örneğin doktora. */
function goster(k) {
  const kutu = i => h('div.kart', {style: 'background:var(--bg);text-align:left'}, hap(k.uid, i.a, 8), h('div.kalin', {style: 'margin-top:.625rem;font-size:1.125rem'}, i.a.label), M.dozMetni(i.a) && h('div.muted', M.dozMetni(i.a)),
    !i.a.asNeeded && h('div.kalin', M.saatler(i.a).map(M.saat).join('  ·  ')), h('div.muted.kucuk', M.siklik(i.a)));
  const hepsi = [...k.ilaclar.values()], simdi = Date.now(), suan = i => i.a.asNeeded || i.a.enabled && M.sonraki(i.a, simdi) !== null;
  const bolum = l => h('div.izgara', {style: 'grid-template-columns:repeat(auto-fill,minmax(11rem,1fr));width:min(60rem,86vw)'}, l.map(kutu));
  pencere(k === B.durum.ben ? 'İlaçlarım' : kisiAdi(k) + ': ilaçlar', h('div', bolum(hepsi.filter(suan)), hepsi.some(i => !suan(i)) && [h('div.bolum.muted', {style: 'text-align:left'}, 'Şu an kullanılmayanlar'), bolum(hepsi.filter(i => !suan(i)))]), [['Kapat']], {genis: true});
}

// Randevular

function randevuKarti(k, simdi) {
  const liste = [...k.randevular.values()].filter(x => x.r.at > simdi - 3 * M.SAAT).sort((x, y) => x.r.at - y.r.at);
  return h('section.kart', h('div.satir', h('h2.esnek', {style: 'font-size:1.25rem'}, 'Doktor randevuları'), simgeDugme('plus', 'Randevu ekle', () => randevuDuzenle(k))),
    !liste.length ? h('p.muted.kucuk', 'Randevu yok. Eklersen bir gün önceden hatırlatılır.') : liste.map(x => h('button.uye', {style: 'width:100%;border-radius:0', onclick: () => randevuDuzenle(k, x)},
      h('div.kalin', x.r.title || 'Randevu'), h('div.kucuk', M.gunSaat(x.r.at, simdi)), x.r.place && h('div.muted.kucuk', x.r.place), x.r.note && h('div.muted.kucuk', x.r.note))));
}

function randevuDuzenle(k, x) {
  const r = x ? {...x.r} : {title: '', place: '', note: '', at: 0};
  const an = r.at || M.anOf(M.gununNo(Date.now()) + 1, 600), t = new Date(an);
  let gun = M.gunMetni(M.gununNo(an)), dk = t.getHours() * 60 + t.getMinutes(), c;
  const ad = giris({value: r.title, placeholder: 'ör. Göz doktoru'}), yer = giris({value: r.place, placeholder: 'ör. Devlet Hastanesi, 3. kat'}), not = giris({value: r.note, placeholder: 'ör. Tahlil sonuçlarını götür', maxLength: 500});
  const kaydet = () => {
    r.title = ad.value.trim();
    r.place = yer.value.trim();
    r.note = not.value.trim();
    r.at = M.anOf(M.gunNo(gun), dk);
    if (!r.title) return haber('Hangi doktor ya da bölüm olduğunu yaz.'), ad.focus();
    if (r.at <= Date.now()) return haber('Bu saat geçti, ileri bir gün ya da saat seç.');
    B.randevuYaz(k, x?.key || B.yeniKey(), r);
    haber('Randevu kaydedildi.');
    c.kapat();
  };
  c = cekmece(x ? 'Randevuyu düzenle' : 'Yeni randevu', h('form', {onsubmit: e => { e.preventDefault(); kaydet(); }}, alan('Doktor ya da bölüm', ad), h('div.satir', {style: 'gap:.75rem'}, h('div.esnek', alan('Gün', gunGiris(gun, v => { gun = v; }))),
      h('div.esnek', alan('Saat', saatGiris(dk, v => { dk = v; })))), alan('Yer', yer), alan('Not', not),
    x && dugme('Randevuyu sil', () => { c.kapat(); B.randevuSil(k, x.key); haber('Randevu silindi.', 'Geri al', () => B.randevuYaz(k, x.key, x.r)); }, {tur: 'sil', style: 'margin-top:1rem'}), h('button', {type: 'submit', hidden: true})),
  [dugme('Vazgeç', () => c.kapat()), dugme('Kaydet', kaydet, {tur: 'ana'})]);
}
