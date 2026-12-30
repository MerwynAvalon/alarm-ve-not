// Tansiyon, şeker, kilo, su ve adım sayfaları. Adımı telefon sayar, burada yalnızca görünür.
import * as M from './model.js';
import * as B from './bulut.js';
import {bosSayfa} from './bahce/gorunum.js';
import {h, simge, dugme, simgeDugme, alan, secim, cekmece, pencere, haber, yaziSor} from './arayuz.js';
import {giris, saatGiris, gunGiris} from './parca.js';
import {yenile} from './ayarlar.js';
import {kisi} from './kisi.js';
import {icBaslik, basDugmesi} from './baslik.js';
import {cizgiGrafik, cubukGrafik} from './grafik.js';

export const TURLER = [M.TANSIYON, M.SEKER, M.KILO], OLCUM_SIMGESI = {bp: 'heart', sugar: 'drop', weight: 'scale'};
const ADIM = 10, TEK_TEK = 60;
let sure = 30, ogun = '', gunlukSure = 7;
const satirSayisi = {[M.TANSIYON]: ADIM, [M.SEKER]: ADIM, [M.KILO]: ADIM};

/** Bir türün ölçümleri, en yenisi önce. */
export const olcumler = (k, tur) => [...k.olcumler.values()].filter(x => x.o.kind === tur).sort((x, y) => y.o.at - x.o.at);
/** "Tüm zamanlar" ve eski kayıtlar için. */
export const eskiler = k => { B.eskiGecmis(k).catch(() => haber('Eski kayıtlar indirilemedi. İnterneti kontrol et.')); };

/** Bütün grafiklerin üstünde aynı süre seçimi. @param olcum günde birden çok olabilen ölçümler mi, günlük kayıtlar mı */
export const sureSecimi = (k, olcum) => secim([[7, '7 gün'], [30, '30 gün'], [90, '3 ay'], [0, 'Tüm zamanlar']], olcum ? sure : gunlukSure, v => {
  if (olcum) sure = v;
  else gunlukSure = v;
  if (!v) eskiler(k);
  yenile();
}, 'Süre');

export function olcumSayfasi(tur) {
  const simdi = Date.now(), k = kisi(), hepsi = olcumler(k, tur);
  if (tur === M.SEKER && !ogun && hepsi.length) ogun = hepsi[0].o.meal;
  const bas = sure ? simdi - sure * M.GUN : 0, liste = hepsi.map(x => x.o).filter(o => o.at >= bas && o.at <= simdi && (tur !== M.SEKER || o.meal === ogun));
  const disi = liste.filter(o => M.hedefDisi(k.plan, o)).length, n = satirSayisi[tur], uc = liste.length > 1 && uclar(liste, simdi);
  return [icBaslik('saglik', M.OLCUM_ADI[tur], dugme('Ölçüm ekle', () => olcumDuzenle(k, tur), {tur: 'ana', ikon: 'plus'}), tur !== M.KILO && basDugmesi('settings', M.OLCUM_ADI[tur] + ' hedefi ve hatırlatması', () => planDuzenle(k, tur))),
    h('div.govde', h('div.orta', !k.hazir ? h('p.bos', 'Ölçümler geliyor…') : !hepsi.length ? bosSayfa(OLCUM_SIMGESI[tur], 'Henüz ölçüm yok', 'İlk ölçümü yaz', () => olcumDuzenle(k, tur)) : [
      sureSecimi(k, true),
      tur === M.SEKER && secim(M.OGUNLER, ogun, v => { ogun = v; yenile(); }, 'Ne zaman ölçüldü'),
      h('section.kart', {'aria-label': 'Özet'}, !liste.length ? h('p.muted', 'Bu sürede ölçüm yok.') : [
        h('div.muted.kucuk', tur === M.KILO ? 'Son ölçüm' : 'Ortalama'), h('div.buyuksayi', tur === M.KILO ? M.olcumSayisi(liste[0]) + ' kg' : M.ortalama(liste)),
        h('div.muted.kucuk', `${liste.length} ölçüm${disi ? `, ${disi} tanesi hedefin dışında` : ''}${tur === M.KILO && liste.length > 1 ? ', ' + M.kiloFarki(liste) : ''}`),
        uc && h('div.muted.kucuk', uc), grafik(liste, k.plan, bas || liste.at(-1).at, simdi)]),
      h('h2.bolum', 'Bütün ölçümler'), h('div.kart', hepsi.slice(0, n).map(x => satir(k, x, simdi))),
      (hepsi.length > n || !k.eski) && dugme('Daha eskiler', () => {
        satirSayisi[tur] += 3 * ADIM;
        if (hepsi.length <= satirSayisi[tur]) eskiler(k);
        yenile();
      }, {className: 'dugme genis'})]))];
}

/** En düşük ve en yüksek ölçüm, günleriyle. */
function uclar(liste, simdi) {
  const deger = o => o.kind === M.TANSIYON ? o.high : o.value, yaz = o => `${M.olcumSayisi(o)} (${M.gunAdi(M.gununNo(o.at), simdi)})`;
  return `En düşük ${yaz(liste.reduce((x, y) => deger(y) < deger(x) ? y : x))}, en yüksek ${yaz(liste.reduce((x, y) => deger(y) > deger(x) ? y : x))}`;
}

function satir(k, x, simdi) {
  const {o} = x, disi = M.hedefDisi(k.plan, o), ek = M.olcumEki(o);
  return h('button.uye.olcum', {onclick: () => olcumDuzenle(k, o.kind, x)}, h('span.esnek', h('span.muted.kucuk', M.gunSaat(o.at, simdi) + (ek ? '  ·  ' + ek : '')),
      o.note && h('span.kucuk', o.note), disi && h('span.kucuk.kalin.bad', 'Hedefin dışında')),
    h('b' + (disi ? '.bad' : ''), M.olcumSayisi(o)));
}

function grafik(yeniden, plan, bas, simdi) {
  const n = yeniden.toReversed(), tur = n[0].kind, bp = tur === M.TANSIYON, al = bp ? [o => o.high, o => o.low] : [o => o.value];
  const hedefler = bp ? [M.aralik(plan, 'high'), M.aralik(plan, 'low')] : tur === M.KILO ? [] : [M.aralik(plan, n[0].meal)];
  let noktalar = n.map(o => {
    const ek = M.olcumEki(o);
    return {an: o.at, d: al.map(f => f(o)), disi: al.map((f, i) => hedefler[i] && M.aralikDisi(hedefler[i], f(o))), metin: [h('b', M.olcumSayisi(o)), `  ${ek ? ek + '  ·  ' : ''}${M.gunSaat(o.at, simdi)}`]};
  });
  if (n.length > TEK_TEK) { // Sık ölçümde tek tek noktalar okunmaz: ortalama çizilir.
    const parca = al.map(f => M.bolumle(n.map(o => [M.gunOf(o.at), f(o)]), simdi)), {tur: bolme} = parca[0], y = v => tur === M.KILO ? M.sayi(Math.round(v * 10) / 10) : String(Math.round(v));
    noktalar = parca[0].bolmeler.map((b, i) => ({b, hepsi: parca.map(p => p.bolmeler[i])})).filter(({b}) => b.kac).map(({b, hepsi}) => ({
      an: Math.min(simdi, Math.max(bas, (M.anOf(b.no, 720) + M.anOf(b.son, 720)) / 2)), d: hepsi.map(x => x.ort), az: hepsi.map(x => x.az), cok: hepsi.map(x => x.cok),
      metin: [h('b', hepsi.map(x => y(x.ort)).join('/')), `  ${M.bolmeAdi(bolme, b, simdi)}, ${b.kac} ölçüm, ${hepsi.map(x => `${y(x.az)}-${y(x.cok)}`).join(' / ')}`]}));
  }
  return cizgiGrafik({ikon: OLCUM_SIMGESI[tur], noktalar, adlar: bp ? ['Büyük', 'Küçük'] : [''], hedefler, bas, son: simdi, basYazi: M.gunAdi(M.gununNo(bas), simdi), sonYazi: 'Bugün',
    ad: `${M.OLCUM_ADI[tur]} grafiği, ${n.length} ölçüm, ${tur === M.KILO ? 'son ölçüm ' + M.olcumSayisi(n.at(-1)) : 'ortalama ' + M.ortalama(n)}`});
}

/** Günde bir değeri olan kayıtların (adım, su, uyku) grafiği; süresi üstteki seçimdendir. @param degerler [[gün no, sayı], …] */
export function gunlukGrafik(degerler, simdi, {hedef, bicim, ad, ikon}) {
  const bugun = M.gunOf(simdi), bul = new Map(degerler);
  let bolmeler;
  if (gunlukSure && gunlukSure < 90) {
    bolmeler = Array.from({length: gunlukSure}, (_, i) => {
      const g = bugun - gunlukSure + 1 + i, v = bul.get(g), gunAdi = M.yazilanGun(g, simdi);
      return {deger: v || 0, az: v, cok: v, kac: v === undefined ? 0 : 1, alt: gunlukSure === 7 ? M.GUNLER[M.haftaninGunu(g)] : i === 0 || g === bugun ? gunAdi : '', metin: [h('b', v === undefined ? 'Kayıt yok' : bicim(v)), '  ' + gunAdi]};
    });
  } else {
    const {tur, bolmeler: b} = M.bolumle(gunlukSure ? degerler.filter(([g]) => g > bugun - gunlukSure) : degerler, simdi);
    bolmeler = b.map((x, i) => ({deger: x.ort, az: x.az, cok: x.cok, kac: x.kac, alt: i === 0 || i === b.length - 1 ? M.bolmeAdi(tur, x, simdi) : '',
      metin: [h('b', x.kac ? bicim(x.ort) : 'Kayıt yok'), `  ${M.bolmeAdi(tur, x, simdi)}${x.kac > 1 ? `, en az ${bicim(x.az)}, en çok ${bicim(x.cok)}` : ''}`]}));
  }
  return h('section.kart', {'aria-label': ad + ' grafiği'}, bolmeler.length > 0 && cubukGrafik({ikon, bolmeler, hedef, bicim, ad: `${ad} grafiği, ${gunlukSure ? `son ${gunlukSure} gün` : 'tüm zamanlar'}`}));
}

export function suSayfasi() {
  const simdi = Date.now(), k = kisi(), gun = M.gunMetni(M.gunOf(simdi)), o = M.gununSuyu(k.sular, gun);
  const koy = degisen => B.suYaz(k, gun, {...M.gununSuyu(k.sular, gun), ...degisen}), bardak = n => koy({glasses: Math.max(0, M.gununSuyu(k.sular, gun).glasses + n)});
  return [icBaslik('saglik', 'Su', basDugmesi('settings', 'Su hedefi ve bardak boyu', () => suHedefi(o, koy))),
    h('div.govde', h('div.orta', !k.hazir ? h('p.bos', 'Kayıtlar geliyor…') : [sureSecimi(k), h('section.kart', {'aria-label': 'Su'},
      h('div.satir', h('div.esnek', h('div.buyuksayi', `${M.sayi(o.glasses)} / ${M.sayi(o.goal)} bardak`),
          h('div.muted.kucuk', `${M.sayi(o.glasses * o.ml / 1000)} litre${o.glasses >= o.goal ? ', hedef tamamlandı' : ''}`)),
        h('button.simge.eksi', {title: 'Bir bardak sil', 'aria-label': 'Bir bardak sil', disabled: o.glasses < 1, onclick: () => bardak(-1)}, simge('minus')),
        dugme('Bardak ekle', () => bardak(1), {tur: 'ana', ikon: 'plus'})),
      h('div.cubuk', h('i', {style: `width:${Math.min(100, 100 * o.glasses / o.goal)}%;background:var(--b-glass)`}))),
    gunlukGrafik([...k.sular].filter(([, x]) => x.o.glasses > 0).map(([g, x]) => [M.gunNo(g), x.o.glasses]), simdi, {hedef: o.goal, bicim: v => M.sayi(Math.round(v * 10) / 10) + ' bardak', ad: 'Su', ikon: 'glass'})]))];
}

function suHedefi(o, koy) {
  const hedef = sayiAlani(o.goal, {maxLength: 2}), ml = sayiAlani(o.ml);
  pencere('Su hedefi', h('div', alan('Günde kaç bardak?', hedef), alan('Bardağın kaç mililitre?', ml)), [['Vazgeç'], ['Kaydet', () => {
    const goal = tamSayi(hedef.value), boy = tamSayi(ml.value);
    if (!(goal >= 1 && goal <= 30)) return haber('Hedefi 1 ile 30 bardak arasında yaz.'), false;
    if (!(boy >= 50)) return haber('Bardağın boyunu yaz, ör. 200.'), false;
    koy({goal, ml: boy});
  }, 'ana']]);
}

export function adimSayfasi() {
  const simdi = Date.now(), k = kisi(), b = k.adimlar.get(M.gunMetni(M.gunOf(simdi))), hedef = b?.goal || M.ADIM_HEDEFI;
  const ben = k === B.durum.ben, boy = k.plan.height || 0, kilo = olcumler(k, M.KILO)[0]?.o.value || 0, yol = b && M.yuruyus(b.steps, boy, kilo);
  if (boy && !kilo) B.eskiGecmis(k).catch(e => console.warn(e)); // Son kilo, kendiliğinden inen üç aydan eski olabilir.
  return [icBaslik('saglik', 'Adım', ben && boy > 0 && basDugmesi('settings', 'Boyunu değiştir', () => boySor(k))),
    h('div.govde', h('div.orta', !k.hazir ? h('p.bos', 'Adımlar geliyor…') : !k.adimlar.size ? bosSayfa('steps', 'Henüz adım yok\nAdımları telefonun sayar, burada görünür.') : [
      sureSecimi(k), h('section.kart', {'aria-label': 'Adımlar'}, h('div.buyuksayi', b ? M.binli(b.steps) : '–'),
        h('div.muted.kucuk', b ? `Bugün, hedef ${M.binli(hedef)}${b.steps >= hedef ? ', tamamlandı' : ''}` : 'Telefonundan bugünün adımı henüz gelmedi.'),
        h('div.cubuk', h('i', {style: `width:${Math.min(100, 100 * (b?.steps || 0) / hedef)}%;background:var(--b-steps)`})),
        yol && h('div.satir.yol', simge('flame'), yol),
        ben && !(boy && kilo) && dugme(boy ? 'Kalori için kilonu yaz' : 'Mesafe ve kalori için boyunu yaz', () => boy ? olcumDuzenle(k, M.KILO) : boySor(k), {tur: 'cizgi', ikon: 'plus'}),
        h('div.ortalamalar', [[7, 'Haftalık ortalama'], [30, 'Aylık ortalama']].map(([sure, ad]) => {
          const o = M.adimOrtalamasi(k.adimlar, simdi, sure);
          return h('div', h('div.muted.kucuk', ad), h('b', o.gun ? M.binli(o.adim) : 'Henüz yok'),
            o.gun > 0 && h('div.muted.kucuk', M.adimDegisimi(k.adimlar, simdi, sure) || `Son ${sure} günün ${o.gun} günü sayıldı`));
        }))),
      gunlukGrafik([...k.adimlar].filter(([g, o]) => M.gunMu(g) && o.steps > 0).map(([g, o]) => [M.gunNo(g), o.steps]), simdi, {hedef, bicim: v => M.binli(Math.round(v)), ad: 'Adım', ikon: 'steps'})]))];
}

/** Boy, ölçüm hedefleriyle aynı belgede durur; telefon da kullanır. */
function boySor(k) {
  yaziSor('Boyun kaç santim?', 'ör. 170', k.plan.height || '', s => {
    const boy = tamSayi(s);
    if (!(boy >= 80 && boy <= 230)) return haber('Boyunu santimetre olarak yaz, ör. 170.'), false;
    B.planYaz(k, {...k.plan, height: boy});
  }, {yazi: 'Kaydet', max: 3});
}

/** Geçmiş takviminde seçili günün ölçümleri. */
export function gunOlcumleri(k, gun) {
  const liste = [...k.olcumler.values()].filter(x => M.gunOf(x.o.at) === gun).sort((x, y) => x.o.at - y.o.at);
  return liste.length > 0 && [h('div.bolum', 'Ölçümler'), h('div.kart', liste.map(({o}) => h('div.doz', h('time', M.anSaati(o.at)), h('span.esnek', M.OLCUM_ADI[o.kind]),
    h('b' + (M.hedefDisi(k.plan, o) ? '.bad' : ''), M.olcumSayisi(o)), h('span.muted.kucuk', M.olcumEki(o)))))];
}

// Düzenleme

const tamSayi = s => /^\d{1,3}$/.test(s.trim()) ? Number(s) : s.trim() ? -1 : 0;
const sayiAlani = (deger, ek) => giris({value: deger || '', inputMode: 'numeric', maxLength: 3, ...ek});

export function olcumDuzenle(k, tur, x) {
  const bp = tur === M.TANSIYON, eski = x?.o || {}, t = new Date(eski.at || Date.now());
  let gun = M.gunMetni(M.gununNo(t)), dk = t.getHours() * 60 + t.getMinutes(), meal = eski.meal || '', c;
  const alanlar = bp ? [['Büyük', 'high'], ['Küçük', 'low'], ['Nabız', 'pulse']] : [[tur === M.KILO ? 'Kilo (kg)' : 'Şeker (mg/dL)', 'value']];
  const girisler = alanlar.map(([, ad]) => sayiAlani(tur === M.KILO && eski[ad] ? M.sayi(eski[ad]) : eski[ad], {className: 'gir sayi', ...(tur === M.KILO && {inputMode: 'decimal', maxLength: 6})})), not = giris({value: eski.note || '', maxLength: 500});
  const kaydet = () => {
    const o = {...eski, kind: tur, note: not.value.trim()};
    // Dakikaya dokunulmadıysa ölçümün anı aynen kalsın.
    const an = M.anOf(M.gunNo(gun), dk);
    o.at = x && an === Math.floor(eski.at / M.DAKIKA) * M.DAKIKA ? eski.at : an;
    alanlar.forEach(([, ad], i) => { o[ad] = tur === M.KILO ? Math.round(M.sayiOku(girisler[i].value) * 10) / 10 : tamSayi(girisler[i].value); });
    if (tur === M.SEKER) o.meal = meal;
    const hata = M.olcumHatasi(o, Date.now());
    if (hata) return haber(hata);
    if (tur === M.SEKER) ogun = meal;
    B.olcumYaz(k, x?.key || B.yeniKey(), o);
    haber('Ölçüm kaydedildi.');
    c.kapat();
    yenile();
  };
  c = cekmece((x ? '' : 'Yeni ölçüm: ') + M.OLCUM_ADI[tur], h('form', {onsubmit: e => { e.preventDefault(); kaydet(); }},
    h('div.satir', {style: 'gap:.75rem'}, alanlar.map(([ad], i) => h('div.esnek', alan(ad, girisler[i])))),
    bp ? h('p.muted.kucuk', {style: 'margin-top:.375rem'}, 'Aletteki sayıları aynen yaz. Nabzı boş bırakabilirsin.')
      : tur === M.SEKER && h('div', {style: 'margin-top:.75rem'}, secim(M.OGUNLER, meal, v => { meal = v; }, 'Ne zaman ölçüldü')),
    h('div.satir', {style: 'gap:.75rem'}, h('div.esnek', alan('Gün', gunGiris(gun, v => { gun = v; }, {max: M.gunMetni(M.gununNo(Date.now()))}))), h('div.esnek', alan('Saat', saatGiris(dk, v => { dk = v; })))),
    alan('Not', not),
    x && dugme('Ölçümü sil', () => { c.kapat(); B.olcumSil(k, x.key); haber('Ölçüm silindi.', 'Geri al', () => B.olcumYaz(k, x.key, x.o)); }, {tur: 'sil', style: 'margin-top:1rem'}),
    h('button', {type: 'submit', hidden: true})),
  [dugme('Vazgeç', () => c.kapat()), dugme('Kaydet', kaydet, {tur: 'ana'})]);
}

function planDuzenle(k, tur) {
  const ad = 'remind_' + tur, eski = k.plan[ad], saatler = [...eski?.times || []], yer = h('div');
  let every = saatler.length ? Math.max(1, eski.every || 1) : 0, start = eski?.start || '', c;
  const secenekler = [[0, 'Kapalı'], [1, 'Her gün'], [2, '2 günde bir'], [7, 'Haftada bir']];
  if (!secenekler.some(([v]) => v === every)) secenekler.push([every, every + ' günde bir']);
  const ciz = () => {
    saatler.sort((a, b) => a - b);
    yer.replaceChildren(secim(secenekler, every, v => {
      every = v;
      start = M.gunMetni(M.gununNo(Date.now()));
      if (v && !saatler.length) saatler.push(540);
      ciz();
    }, 'Hatırlatma'), ...(every ? [...saatler.map((dk, i) => h('div.satir', {style: 'margin-top:.5rem'}, h('div.esnek', saatGiris(dk, v => { saatler[i] = v; ciz(); }, `${i + 1}. saat`)),
      saatler.length > 1 && simgeDugme('close', M.saat(dk) + ' saatini kaldır', () => { saatler.splice(i, 1); ciz(); }))),
    dugme('Saat ekle', () => { let dk = (saatler.at(-1) + 720) % 1440; while (saatler.includes(dk)) dk = (dk + 60) % 1440; saatler.push(dk); ciz(); }, {tur: 'cizgi', ikon: 'plus', style: 'margin-top:.5rem'}),
    h('p.muted.kucuk', {style: 'margin-top:.5rem'}, k === B.durum.ben ? 'Telefonun hatırlatır, bilgisayarda bildirim çıkmaz.' : 'Onun telefonu hatırlatır.')] : []));
  };
  ciz();
  const araliklar = (tur === M.TANSIYON ? [['high', 'Büyük tansiyon'], ['low', 'Küçük tansiyon']] : M.OGUNLER)
    .map(([a, isim]) => [a, isim, ...M.aralik(k.plan, a).map((v, i) => sayiAlani(v, {'aria-label': `${isim}, ${i ? 'en çok' : 'en az'}`, placeholder: i ? 'En çok' : 'En az'}))]);
  const kaydet = () => {
    const p = {...k.plan};
    for (const [a, isim, g1, g2] of araliklar) {
      const az = tamSayi(g1.value), cok = tamSayi(g2.value);
      if (az < 0 || cok < 0) return haber(isim + ' için yalnızca sayı yaz.');
      if (az && cok && az >= cok) return haber('En az, en çoktan küçük olmalı.'), g1.focus();
      if (az || cok) p[a] = [az, cok];
      else delete p[a];
    }
    if (every) p[ad] = {...eski, every, start, times: [...new Set(saatler)]};
    else delete p[ad];
    B.planYaz(k, p);
    haber('Kaydedildi.');
    c.kapat();
  };
  c = cekmece(M.OLCUM_ADI[tur] + ' takibi', h('form', {onsubmit: e => { e.preventDefault(); kaydet(); }}, h('div.bolum', {style: 'margin-top:0'}, 'Hatırlatma'), yer,
    h('div.bolum', 'Doktorunun verdiği hedef'), h('p.muted.kucuk', 'Yalnızca doktorun söylediyse yaz. Dışında kalan ölçümler kırmızı görünür. Bilmiyorsan boş bırak.'),
    araliklar.map(([, isim, g1, g2]) => h('div.satir', {style: 'margin-top:.5rem;gap:.75rem'}, h('span.esnek', isim), h('span', {style: 'width:6rem'}, g1), h('span', {style: 'width:6rem'}, g2))),
    h('button', {type: 'submit', hidden: true})), [dugme('Vazgeç', () => c.kapat()), dugme('Kaydet', kaydet, {tur: 'ana'})]);
}
