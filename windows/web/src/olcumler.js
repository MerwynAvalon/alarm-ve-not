// Tansiyon, şeker, kilo, su ve adımlar. Adımı telefon sayar, burada yalnızca görünür.
import * as M from './model.js';
import * as B from './bulut.js';
import {h, simge, dugme, simgeDugme, alan, secim, cekmece, pencere, haber, yaziSor} from './arayuz.js';
import {giris, saatGiris, gunGiris} from './parca.js';
import {yenile} from './ayarlar.js';
import {kisi, kisiler} from './kisi.js';
import {kartlar, kartDugmesi} from './kartlar.js';

const TURLER = [M.TANSIYON, M.SEKER, M.KILO], ADIM = 10;
let sure = 30, ogun = '';
const satirSayisi = {[M.TANSIYON]: ADIM, [M.SEKER]: ADIM, [M.KILO]: ADIM};

/** Bir türün ölçümleri, en yenisi önce. */
const olcumler = (k, tur) => [...k.olcumler.values()].filter(x => x.o.kind === tur).sort((x, y) => y.o.at - x.o.at);

export function olcumEkrani() {
  const simdi = Date.now(), k = kisi();
  return [h('header.baslik', h('h1', 'Ölçümler'), k.hazir && kartDugmesi('olcumler')),
    h('div.govde', kisiler(), !k.hazir ? h('p.bos', 'Ölçümler geliyor…') : [
      h('div', {style: 'max-width:24rem;margin-bottom:.75rem'}, secim([[7, '7 gün'], [30, '30 gün'], [90, '3 ay']], sure, v => { sure = v; yenile(); }, 'Süre')),
      kartlar('olcumler', [...TURLER.map((tur, i) => ({id: 'o' + tur, ad: M.OLCUM_ADI[tur], sutun: i % 2, e: bolum(k, tur, simdi)})),
        {id: 'su', ad: 'Su', sutun: 1, e: suKarti(k, simdi)}, {id: 'adim', ad: 'Adımlar', sutun: 0, e: adimKarti(k, simdi, true)}])])];
}

function bolum(k, tur, simdi) {
  const hepsi = olcumler(k, tur);
  if (tur === M.SEKER && !ogun && hepsi.length) ogun = hepsi[0].o.meal;
  const bas = simdi - sure * M.GUN, liste = hepsi.map(x => x.o).filter(o => o.at >= bas && o.at <= simdi && (tur !== M.SEKER || o.meal === ogun));
  const disi = liste.filter(o => M.hedefDisi(k.plan, o)).length, n = satirSayisi[tur];
  return h('section.kart', {'aria-label': M.OLCUM_ADI[tur]}, h('div.satir', h('h2.altbaslik.esnek', M.OLCUM_ADI[tur]),
      tur !== M.KILO && simgeDugme('settings', M.OLCUM_ADI[tur] + ' hedefi ve hatırlatması', () => planDuzenle(k, tur)), dugme('Ölçüm ekle', () => olcumDuzenle(k, tur), {tur: 'cizgi', ikon: 'plus'})),
    !hepsi.length ? h('p.muted', {style: 'margin-top:.5rem'}, 'Henüz ölçüm yok.') : [
      tur === M.SEKER && h('div', {style: 'margin-top:.75rem'}, h('div.kartsecim', secim(M.OGUNLER, ogun, v => { ogun = v; yenile(); }, 'Ne zaman ölçüldü'))),
      !liste.length ? h('p.muted', {style: 'margin:.75rem 0'}, 'Bu sürede ölçüm yok.') : [
        h('div.muted.kucuk', {style: 'margin-top:.75rem'}, tur === M.KILO ? 'Son ölçüm' : 'Ortalama'), h('div.buyuksayi', tur === M.KILO ? M.olcumSayisi(liste[0]) + ' kg' : M.ortalama(liste)),
        h('div.muted.kucuk', `${liste.length} ölçüm${disi ? `, ${disi} tanesi hedefin dışında` : ''}${tur === M.KILO && liste.length > 1 ? ', ' + M.kiloFarki(liste) : ''}`), grafik(liste, k.plan, bas, simdi)],
      hepsi.slice(0, n).map(x => satir(k, x, simdi)),
      (hepsi.length > n || !k.eski) && dugme('Daha eskiler', () => {
        satirSayisi[tur] += 3 * ADIM;
        if (hepsi.length <= satirSayisi[tur]) B.eskiGecmis(k).catch(() => haber('Eski kayıtlar indirilemedi. İnterneti kontrol et.'));
        yenile();
      }, {tur: 'duz', style: 'width:100%;margin-top:.75rem'})]);
}

function satir(k, x, simdi) {
  const {o} = x, disi = M.hedefDisi(k.plan, o), ek = M.olcumEki(o);
  return h('button.uye.olcum', {onclick: () => olcumDuzenle(k, o.kind, x)}, h('span.esnek', h('span.muted.kucuk', M.gunSaat(o.at, simdi) + (ek ? '  ·  ' + ek : '')),
      o.note && h('span.kucuk', o.note), disi && h('span.kucuk.kalin.bad', 'Hedefin dışında')),
    h('b' + (disi ? '.bad' : ''), M.olcumSayisi(o)));
}

// Grafik

const EN = 520, BOY = 210;
/** Zamana göre çizgi; hedef girildiyse aralığı arkada gölgedir. Aynı bilgiler alttaki listede de var. */
function grafik(yeniden, plan, bas, son) {
  const n = yeniden.toReversed(), bp = n[0].kind === M.TANSIYON;
  const seriler = bp ? [['Büyük', o => o.high, M.aralik(plan, 'high')], ['Küçük', o => o.low, M.aralik(plan, 'low')]] : [['', o => o.value, n[0].kind === M.KILO ? [0, 0] : M.aralik(plan, n[0].meal)]];
  const degerler = seriler.flatMap(([, f, a]) => [...n.map(f), ...a.filter(v => v > 0)]);
  let alt = Math.max(0, Math.floor((Math.min(...degerler) - 5) / 20) * 20), ust = Math.floor((Math.max(...degerler) + 24) / 20) * 20, adim = ust - alt <= 80 ? 20 : ust - alt <= 200 ? 40 : 100;
  if (n[0].kind === M.KILO) { // Kilo az değişir: ölçek de dar olmalı.
    const en = Math.min(...degerler), cok = Math.max(...degerler);
    adim = [1, 2, 5, 10, 20, 50].find(x => (cok - en) / x <= 3) || 100;
    alt = (Math.ceil(en / adim) - 1) * adim;
    ust = (Math.floor(cok / adim) + 1) * adim;
  }
  const sol = 34, sag = EN - (bp ? 54 : 10), x = an => sol + (sag - sol) * (an - bas) / (son - bas), y = v => BOY - 24 - (BOY - 34) * (v - alt) / (ust - alt);
  const cizgi = [];
  for (let v = Math.ceil(alt / adim) * adim; v <= ust; v += adim) cizgi.push(`<path class="izgaracizgi" d="M${sol},${y(v)}H${sag}"/><text x="${sol - 6}" y="${y(v) + 4}" text-anchor="end">${v}</text>`);
  // Büyük ve küçüğün son noktaları yakınsa adları üst üste binmesin.
  const ad = seriler.map(([, f]) => y(f(n.at(-1))));
  if (bp && ad[1] - ad[0] < 15) ad[1] = ad[0] + 15;
  const svg = h('div.grafik', {role: 'img', 'aria-label': `${M.OLCUM_ADI[n[0].kind]} grafiği, ${n.length} ölçüm, ${n[0].kind === M.KILO ? 'son ölçüm ' + M.olcumSayisi(n.at(-1)) : 'ortalama ' + M.ortalama(n)}`});
  svg.innerHTML = `<svg viewBox="0 0 ${EN} ${BOY}">${seriler.map(([, , [az, cok]], i) => az || cok
    ? `<rect class="c${i} hedef" x="${sol}" width="${sag - sol}" y="${y(cok || ust)}" height="${y(az || alt) - y(cok || ust)}"/>` : '').join('')}${cizgi.join('')}
    <text x="${sol}" y="${BOY - 5}">${M.gunAdi(M.gununNo(bas), son)}</text><text x="${sag}" y="${BOY - 5}" text-anchor="end">Bugün</text><path class="imlec" d=""/>
    ${seriler.map(([isim, f, a], i) => `<g class="c${i}"><path class="cizgi" d="M${n.map(o => `${x(o.at).toFixed(1)},${y(f(o)).toFixed(1)}`).join('L')}"/>${
      n.map(o => { const d = M.aralikDisi(a, f(o)); return n.length > 45 && !d ? '' : `<circle${d ? ' class="disi"' : ''} cx="${x(o.at).toFixed(1)}" cy="${y(f(o)).toFixed(1)}" r="4.5"/>`; }).join('')
    }</g>${isim && `<text class="seriadi" x="${x(n.at(-1).at) + 10}" y="${ad[i] + 4}">${isim}</text>`}`).join('')}</svg>`;
  const secilen = h('p.kucuk.muted', {style: 'min-height:1.25rem'}, n.length > 1 ? 'Bir ölçümü görmek için grafiğin üstünde gez.' : '');
  svg.addEventListener('pointermove', e => {
    const s = svg.getBoundingClientRect(), px = (e.clientX - s.left) * EN / s.width;
    const o = n.reduce((en, z) => Math.abs(x(z.at) - px) < Math.abs(x(en.at) - px) ? z : en);
    svg.querySelector('.imlec').setAttribute('d', `M${x(o.at)},${y(ust)}V${y(alt)}`);
    const ek = M.olcumEki(o);
    secilen.replaceChildren(h('b', M.olcumSayisi(o)), `  ${ek ? ek + '  ·  ' : ''}${M.gunSaat(o.at, son)}`);
  });
  return h('div', svg, secilen);
}

// Ana ekrandaki kartlar

export function sonOlcumler(k, simdi) {
  return h('section.kart', h('h2.altbaslik', 'Ölçümler'), TURLER.map(tur => {
    const x = olcumler(k, tur)[0], disi = x && M.hedefDisi(k.plan, x.o);
    return h('div.uye.olcum', h('span.esnek', h('span.kalin', M.OLCUM_ADI[tur]), h('span.muted.kucuk', x ? M.gunSaat(x.o.at, simdi) + (tur === M.KILO ? '  ·  kg' : '') + (disi ? ', hedefin dışında' : '') : 'Henüz ölçüm yok')),
      x && h('b' + (disi ? '.bad' : ''), M.olcumSayisi(x.o)), simgeDugme('plus', M.OLCUM_ADI[tur] + ' ölçümü ekle', () => olcumDuzenle(k, tur)));
  }));
}

export function suKarti(k, simdi) {
  const gun = M.gunMetni(M.gununNo(simdi)), o = M.gununSuyu(k.sular, gun);
  const koy = degisen => B.suYaz(k, gun, {...M.gununSuyu(k.sular, gun), ...degisen});
  return h('section.kart', {'aria-label': 'Su'}, h('div.satir', h('h2.altbaslik.esnek', 'Su'), simgeDugme('settings', 'Su hedefi ve bardak boyu', () => suHedefi(o, koy))),
    h('div.satir', h('div.esnek', h('div.buyuksayi', `${M.sayi(o.glasses)} / ${M.sayi(o.goal)} bardak`),
        h('div.muted.kucuk', `${M.sayi(o.glasses * o.ml / 1000)} litre${o.glasses >= o.goal ? ', hedef tamamlandı' : ''}`)),
      h('button.simge', {title: 'Bir bardak sil', 'aria-label': 'Bir bardak sil', disabled: o.glasses < 1, onclick: () => koy({glasses: Math.max(0, o.glasses - 1)})}, simge('minus')),
      dugme('Bardak ekle', () => koy({glasses: o.glasses + 1}), {tur: 'cizgi', ikon: 'plus'})),
    h('div.cubuk', h('i', {style: `width:${Math.min(100, 100 * o.glasses / o.goal)}%;background:var(--su)`})));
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

/** Telefon adım paylaşmıyorsa hiçbir şey göstermez. @param gunler son iki haftanın çubukları da görünsün */
export function adimKarti(k, simdi, gunler) {
  if (!k.adimlar.size) return null;
  const bugun = M.gununNo(simdi), al = g => k.adimlar.get(M.gunMetni(g)), b = al(bugun), hedef = b?.goal || M.ADIM_HEDEFI;
  const son = Array.from({length: 14}, (_, i) => bugun - 13 + i), enCok = Math.max(hedef, ...son.map(g => al(g)?.steps || 0));
  const ben = k === B.durum.ben, boy = k.plan.height || 0, kilo = olcumler(k, M.KILO)[0]?.o.value || 0, yol = b && M.yuruyus(b.steps, boy, kilo);
  if (boy && !kilo) B.eskiGecmis(k).catch(e => console.warn(e)); // Son kilo, kendiliğinden inen üç aydan eski olabilir.
  return h('section.kart', {'aria-label': 'Adımlar'}, h('div.satir', h('h2.altbaslik.esnek', 'Adımlar'), gunler && ben && boy > 0 && simgeDugme('settings', 'Boyunu değiştir', () => boySor(k))), h('div.buyuksayi', b ? M.binli(b.steps) : '–'),
    h('div.muted.kucuk', b ? `Bugün, hedef ${M.binli(hedef)}${b.steps >= hedef ? ', tamamlandı' : ''}` : 'Telefonundan bugünün adımı henüz gelmedi.'),
    h('div.cubuk', h('i', {style: `width:${Math.min(100, 100 * (b?.steps || 0) / hedef)}%`})),
    yol && h('div.satir.yol', simge('flame'), yol),
    gunler && ben && !(boy && kilo) && dugme(boy ? 'Kalori için kilonu yaz' : 'Mesafe ve kalori için boyunu yaz', () => boy ? olcumDuzenle(k, M.KILO) : boySor(k), {tur: 'cizgi', ikon: 'plus'}),
    gunler && h('div.ortalamalar', [[7, 'Haftalık ortalama'], [30, 'Aylık ortalama']].map(([sure, ad]) => {
      const o = M.adimOrtalamasi(k.adimlar, simdi, sure);
      return h('div', h('div.muted.kucuk', ad), h('b', o.gun ? M.binli(o.adim) : 'Henüz yok'),
        o.gun > 0 && h('div.muted.kucuk', M.adimDegisimi(k.adimlar, simdi, sure) || `Son ${sure} günün ${o.gun} günü sayıldı`));
    })),
    gunler && h('div.adimlar', son.map(g => {
      const n = al(g)?.steps, yazi = `${M.gunAdi(g, simdi)}: ${n === undefined ? 'kayıt yok' : M.binli(n) + ' adım'}`;
      return h('span', {title: yazi, 'aria-label': yazi, role: 'img'}, h('i', {style: `height:${(n || 0) * 100 / enCok}%`}), h('small', 'PSÇPCCP'[M.haftaninGunu(g)]));
    })));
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
  const liste = [...k.olcumler.values()].filter(x => M.gununNo(x.o.at) === gun).sort((x, y) => x.o.at - y.o.at);
  return liste.length > 0 && [h('div.bolum', 'Ölçümler'), h('div.kart', liste.map(({o}) => h('div.doz', h('time', M.anSaati(o.at)), h('span.esnek', M.OLCUM_ADI[o.kind]),
    h('b' + (M.hedefDisi(k.plan, o) ? '.bad' : ''), M.olcumSayisi(o)), h('span.muted.kucuk', M.olcumEki(o)))))];
}

// Düzenleme

const tamSayi = s => /^\d{1,3}$/.test(s.trim()) ? Number(s) : s.trim() ? -1 : 0;
const sayiAlani = (deger, ek) => giris({value: deger || '', inputMode: 'numeric', maxLength: 3, ...ek});

function olcumDuzenle(k, tur, x) {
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
