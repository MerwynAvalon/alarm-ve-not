import * as M from './model.js';
import * as B from './bulut.js';
import {h, simge, dugme, simgeDugme, anahtar, acKapa, alan, secim, cekmece, menu, haber} from './arayuz.js';
import {gunSeridi, giris, saatGiris, gunGiris, siklikSecimi, resim, resimAlani, ilkBaslangic, ERTELEME} from './parca.js';

export function alarmEkrani() {
  const simdi = Date.now(), d = B.durum;
  const liste = [...d.alarmlar.values()].sort((x, y) => M.saatler(x.a)[0] - M.saatler(y.a)[0]);
  return [h('header.baslik', h('h1', 'Alarmlar'), dugme('Alarm kur', () => alarmDuzenle(), {tur: 'ana', ikon: 'plus'})),
    h('div.govde', !d.alarmHazir ? h('p.bos', 'Alarmların geliyor…')
      : !liste.length ? h('p.bos', 'Henüz alarm yok.\nBuradan kurduğun alarm telefonunda çalar, bilgisayarda bildirim çıkar.')
        : h('div.izgara', liste.map(k => kart(k, simdi))))];
}

function kart(k, simdi) {
  const {key, a} = k, an = M.sonraki(a, simdi), atlandi = a.enabled && a.skipUntil > simdi;
  const c = B.durum.cevaplar.get(key), ertelendi = a.enabled && c && c.until > simdi;
  return h('article.kart', {onclick: e => { if (!e.target.closest('button, input')) alarmDuzenle(k); }, style: 'cursor:pointer'},
    h('div.satir', a.photo && h('span.hap', {style: 'width:3.25rem;height:3.25rem;background:none'}, resim(B.durum.ben.uid, 'notePhotos', a.photo, a.label || 'Alarm resmi')),
      h('div.zaman.esnek' + (a.enabled ? '' : '.kapali'), M.saatler(a).map(M.saat).join(' · ')),
      anahtar(`${M.saat(M.saatler(a)[0])} alarmı`, a.enabled, acik => B.alarmYaz(key, {...a, enabled: acik})),
      simgeDugme('more', 'Seçenekler', e => menu(e.currentTarget, [
        ['Düzenle', () => alarmDuzenle(k)],
        a.enabled && !a.once && (atlandi ? ['Atlamayı geri al', () => B.alarmYaz(key, {...a, skipUntil: 0})]
          : an !== null && ['Sıradakini atla', () => {
            B.alarmYaz(key, {...a, skipUntil: an});
            haber(`${M.gunSaat(an, simdi)} alarmı çalmayacak.`, 'Geri al', () => B.alarmYaz(key, {...a, skipUntil: a.skipUntil || 0}));
          }]),
        ['Kopyala', () => { B.alarmYaz(B.yeniKey(), {...a, skipUntil: 0}); haber('Alarm kopyalandı.'); }],
        ['Sil', () => sil(k), true],
      ]))),
    h('p.kalin', M.siklik(a) + (a.label ? '  ·  ' + a.label : '')),
    h('p.muted.kucuk', ertelendi ? 'Ertelendi: ' + M.anSaati(c.until) : M.durum(a, simdi) + (atlandi ? ' (bir çalış atlandı)' : '')),
    a.enabled && !a.once && gunSeridi(a, simdi));
}

function sil({key, a}) {
  B.alarmSil(key);
  haber('Alarm silindi.', 'Geri al', () => B.alarmYaz(key, a));
}

export function alarmDuzenle(k) {
  const a = k ? {...k.a, moreTimes: [...k.a.moreTimes]} : M.yeniAlarm(false);
  let gunSecildi = !!k, k2;
  const saatler = h('div'), gun = h('div'), ek = h('div');
  const cizGun = () => {
    if (!gunSecildi) ilkBaslangic(a);
    gun.replaceChildren(alan(a.once ? 'Hangi gün?' : 'Başlangıç günü', gunGiris(a.start, v => { a.start = v; gunSecildi = true; })));
  };
  const cizSaat = () => saatler.replaceChildren(h('div.satir', {style: 'margin-top:.5rem'}, h('div.esnek', saatGiris(a.hour * 60 + a.minute, dk => {
    a.hour = Math.floor(dk / 60);
    a.minute = dk % 60;
    cizGun();
  }))));
  const etiket = giris({value: a.label, placeholder: 'ör. çiçekleri sula'});
  const siklik = h('div', siklikSecimi(a, {tekSefer: true}));
  siklik.addEventListener('click', cizGun);
  const res = resimAlani({uid: B.durum.ben.uid, klasor: 'notePhotos', ad: a.photo, etiket: 'Alarm resmi', yoksa: () => simge('image'), degis: ad => { a.photo = ad; }});
  cizSaat();
  cizGun();
  ek.append(h('div.bolum', 'Telefonda çalarken'), alan('Erteleme süresi', secim(ERTELEME, a.snoozeMinutes, v => { a.snoozeMinutes = v; })),
    acKapa('Ses giderek yükselsin', a.rising, v => { a.rising = v; }), acKapa('Titreşim', a.vibrate, v => { a.vibrate = v; }));
  const kaydet = () => {
    a.label = etiket.value.trim();
    a.enabled = true;
    a.skipUntil = 0;
    const an = M.sonraki(a, Date.now());
    if (an === null) return haber(a.once ? 'Bu saat geçti, ileri bir gün ya da saat seç.' : 'Çalacağı gün kalmadı.');
    B.alarmYaz(k?.key || B.yeniKey(), a);
    haber('Alarm kuruldu: ' + M.kalan(Date.now(), an));
    k2.kapat();
  };
  const form = h('form', {onsubmit: e => { e.preventDefault(); kaydet(); }, onpaste: res.yapistir}, saatler, h('div.bolum', 'Ne sıklıkla çalsın?'), siklik, gun,
    alan('Etiket', etiket), h('div.bolum', 'Resim'), res, ek,
    k && dugme('Alarmı sil', () => { k2.kapat(); sil(k); }, {tur: 'sil', style: 'margin-top:1rem'}), h('button', {type: 'submit', hidden: true}));
  k2 = cekmece(k ? 'Alarmı düzenle' : 'Yeni alarm', form, [dugme('Vazgeç', () => k2.kapat()), dugme('Kaydet', kaydet, {tur: 'ana'})]);
}
