import * as M from './model.js';
import * as B from './bulut.js';
import {bosSayfa} from './bahce/gorunum.js';
import {h, simge, dugme, simgeDugme, anahtar, acKapa, alan, cekmece, menu, haber, yaziSor} from './arayuz.js';
import {benimBaslik} from './baslik.js';
import {gunSeridi, giris, saatGiris, gunGiris, siklikSecimi, resim, resimAlani, ilkBaslangic, ertelemeSecimi} from './parca.js';

export function alarmEkrani() {
  const simdi = Date.now(), d = B.durum;
  const liste = [...d.alarmlar.values()].sort((x, y) => M.saatler(x.a)[0] - M.saatler(y.a)[0]);
  const kartlar = [], gorulen = new Set();
  for (const k of liste) {
    if (!k.a.group) kartlar.push(h('article.kart', satir(k, simdi)));
    else if (!gorulen.has(k.a.group)) {
      gorulen.add(k.a.group);
      kartlar.push(grupKarti(k.a.group, liste.filter(x => x.a.group === k.a.group), simdi));
    }
  }
  return [benimBaslik(null, 'Hatırlatmalar', dugme('Alarm kur', () => alarmDuzenle(), {tur: 'ana', ikon: 'plus'})),
    h('div.govde', !d.alarmHazir ? h('p.bos', 'Alarmların geliyor…')
      : !liste.length ? bosSayfa('alarm', 'Henüz alarm yok\nBuradan kurduğun alarm telefonunda çalar, bilgisayarda bildirim çıkar.', 'İlk alarmı kur', () => alarmDuzenle())
        : h('div.izgara', kartlar))];
}

/** Aynı addaki alarmlar tek kutuda durur, ama her biri kendi saatinde ayrı çalar. */
function grupKarti(grup, uyeler, simdi) {
  const acik = uyeler.some(k => k.a.enabled);
  return h('article.kart', h('div.satir', h('div.esnek.kalin' + (acik ? '' : '.muted'), {style: 'font-size:1.125rem'}, grup),
      anahtar(grup + ' grubunun bütün alarmları', acik, v => B.alarmlariDegistir(uyeler.filter(k => k.a.enabled !== v), a => ({...a, enabled: v, skipUntil: 0}))),
      simgeDugme('more', grup + ' seçenekleri', e => menu(e.currentTarget, [
        ['Adını değiştir', () => yaziSor('Grubun adı', '', grup, ad => {
          if (!ad) return false;
          if (ad !== grup) B.alarmlariDegistir(uyeler, a => ({...a, group: ad}));
        })],
        ['Grubu dağıt', () => { B.alarmlariDegistir(uyeler, a => ({...a, group: ''})); haber('Grup dağıtıldı. Alarmlar duruyor.'); }],
      ]))),
    uyeler.map(k => h('div.uye', satir(k, simdi))));
}

function satir(k, simdi) {
  const {key, a} = k, an = M.sonraki(a, simdi), atlandi = a.enabled && a.skipUntil > simdi;
  const c = B.durum.cevaplar.get(key), ertelendi = a.enabled && c && c.until > simdi;
  return h('div', {onclick: e => { if (!e.target.closest('button, input')) alarmDuzenle(k); }, style: 'cursor:pointer'},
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
        a.group && ['Gruptan çıkar', () => B.alarmlariDegistir([k], x => ({...x, group: ''}))],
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
  const grupYeri = h('div'), gruplar = new Set([...B.durum.alarmlar.values()].map(x => x.a.group).filter(Boolean));
  const cizGrup = () => grupYeri.replaceChildren(h('select.gir', {'aria-label': 'Grup', onchange: e => {
    if (e.target.value === '+') yaziSor('Yeni grup', 'ör. Hafta içi', '', g => { if (!g) return false; gruplar.add(g); a.group = g; cizGrup(); });
    else a.group = e.target.value;
    cizGrup();
  }}, [['', 'Grupsuz'], ...[...gruplar].sort((x, y) => x.localeCompare(y, 'tr')).map(g => [g, g]), ['+', 'Yeni grup…']].map(([v, n]) => h('option', {value: v, selected: v === a.group}, n))));
  cizGrup();
  const siklik = h('div', siklikSecimi(a, {tekSefer: true}));
  siklik.addEventListener('click', cizGun);
  const res = resimAlani({uid: B.durum.ben.uid, klasor: 'notePhotos', ad: a.photo, etiket: 'Alarm resmi', yoksa: () => simge('image'), degis: ad => { a.photo = ad; }});
  cizSaat();
  cizGun();
  ek.append(h('div.bolum', 'Telefonda çalarken'), h('div.alan', h('span', 'Erteleme süresi'), ertelemeSecimi(a)),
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
    alan('Etiket', etiket), h('div.bolum', 'Hangi grupta?'), grupYeri, h('div.bolum', 'Resim'), res, ek,
    k && dugme('Alarmı sil', () => { k2.kapat(); sil(k); }, {tur: 'sil', style: 'margin-top:1rem'}), h('button', {type: 'submit', hidden: true}));
  k2 = cekmece(k ? 'Alarmı düzenle' : 'Yeni alarm', form, [dugme('Vazgeç', () => k2.kapat()), dugme('Kaydet', kaydet, {tur: 'ana'})]);
}
