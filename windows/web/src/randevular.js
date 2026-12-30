// Doktor randevuları ve randevuda sorulacaklar.
import * as M from './model.js';
import * as B from './bulut.js';
import {bosSayfa} from './bahce/gorunum.js';
import {h, simge, dugme, simgeDugme, alan, cekmece, haber} from './arayuz.js';
import {giris, saatGiris, gunGiris} from './parca.js';
import {kisi} from './kisi.js';
import {icBaslik, bolumSimgesi} from './baslik.js';
import {git} from './yol.js';

export function randevuSayfasi() {
  const simdi = Date.now(), k = kisi(), hepsi = [...k.randevular.values()], gelen = hepsi.filter(x => x.r.at > simdi).sort((x, y) => x.r.at - y.r.at), gecen = hepsi.filter(x => x.r.at <= simdi).sort((x, y) => y.r.at - x.r.at);
  const bekleyen = M.sorulari(k, '').filter(x => !x.o.done);
  return [icBaslik('tedavi', 'Randevular', dugme('Randevu ekle', () => randevuDuzenle(k), {tur: 'ana', ikon: 'plus'})),
    h('div.govde', h('div.orta', !k.hazir ? h('p.bos', 'Randevular geliyor…') : [
      !hepsi.length && bosSayfa('health', 'Henüz randevu yok\nEklediğin randevu bir gün önceden hatırlatılır.', 'Randevu yaz', () => randevuDuzenle(k)), gelen.map(x => kart(k, x, simdi)),
      bekleyen.length > 0 && h('button.kart.satirkart', {onclick: () => git('sorular')}, simge('list'), h('span.esnek', h('span.kalin', 'Sıradaki randevuda sorulacaklar'), h('span.muted.kucuk', bekleyen.length + ' soru'))),
      gecen.length > 0 && [h('h2.bolum', 'Geçmiş randevular'), gecen.map(x => kart(k, x, simdi))]]))];
}

function kart(k, x, simdi) {
  const sorular = M.sorulari(k, x.key), acik = sorular.filter(s => !s.o.done).length, gecti = x.r.at <= simdi;
  return h('article.kart', h('div.satir', {style: 'gap:.75rem'}, bolumSimgesi('health'), h('div.esnek', h('div.kalin', x.r.title || 'Randevu'), h('div.kucuk', M.gunSaat(x.r.at, simdi)),
      x.r.place && h('div.muted.kucuk', x.r.place), x.r.note && h('div.muted.kucuk', x.r.note)), simgeDugme('edit', (x.r.title || 'Randevu') + ' randevusunu düzenle', () => randevuDuzenle(k, x))),
    (!gecti || sorular.length > 0) && dugme(gecti ? `Sorular ve cevaplar (${sorular.length})` : `Doktora sorulacaklar${acik ? ` (${acik})` : ''}`, () => git('sorular', x.key), {tur: 'cizgi', ikon: 'list', style: 'margin-top:.75rem'}));
}

/** @param visit randevunun kimliği; sıradaki randevuyu bekleyen sorular için boş */
export function soruSayfasi(visit = '') {
  const simdi = Date.now(), k = kisi(), r = k.randevular.get(visit);
  const siradaki = [...k.randevular.values()].filter(x => x.r.at > simdi).sort((x, y) => x.r.at - y.r.at)[0];
  // Randevu seçilmediyse sorular sıradaki randevuya yazılır.
  const hedef = r ? visit : siradaki?.key || '', liste = M.sorulari(k, hedef), bekleyen = hedef ? M.sorulari(k, '').filter(x => !x.o.done) : [];
  const randevu = k.randevular.get(hedef)?.r, yaz = (x, degisen) => B.kayitYaz(k, 'sorular', x.key, {...x.o, ...degisen});
  const sil = x => { B.kayitSil(k, 'sorular', x.key); haber('Soru silindi.', 'Geri al', () => B.kayitYaz(k, 'sorular', x.key, x.o)); };
  const satir = x => h('div.uye', h('div.satir', h('label.satir.esnek', {style: 'cursor:pointer'}, h('input.onay', {type: 'checkbox', checked: !!x.o.done, onchange: e => yaz(x, {done: e.target.checked})}), h('span' + (x.o.done ? '.muted' : ''), x.o.text)),
      simgeDugme('trash', 'Soruyu sil', () => sil(x))),
    x.o.done && h('input.gir', {type: 'text', value: x.o.answer || '', placeholder: 'Doktorun cevabı', 'aria-label': x.o.text + ' cevabı', maxLength: 1000, onchange: e => yaz(x, {answer: e.target.value.trim()})}));
  const yeni = giris({placeholder: 'Ne soracaksın?', 'aria-label': 'Yeni soru', maxLength: 500, 'data-tut': 'yeni'});
  const ekle = e => {
    e.preventDefault();
    const text = yeni.value.trim();
    if (!text) return yeni.focus();
    yeni.value = '';
    B.kayitYaz(k, 'sorular', B.yeniKey(), {text, at: Date.now(), done: false, answer: '', visit: hedef});
  };
  return [icBaslik(r ? 'randevular' : 'tedavi', 'Doktora sorulacaklar'), h('div.govde', h('div.orta', !k.hazir ? h('p.bos', 'Sorular geliyor…') : [
    h('p.muted', randevu ? `${randevu.title || 'Randevu'}, ${M.gunSaat(randevu.at, simdi)}` : 'Randevu eklenince bu sorular ona bağlanır.'),
    h('form.satir', {onsubmit: ekle}, yeni, h('button.dugme.ana', {type: 'submit'}, simge('plus'), 'Ekle')),
    bekleyen.length > 0 && dugme(`Bekleyen ${bekleyen.length} soruyu bu randevuya taşı`, () => B.kayitlariYaz(k, 'sorular', bekleyen.map(x => [x.key, {...x.o, visit: hedef}])), {tur: 'cizgi', ikon: 'calendar'}),
    !liste.length ? !bekleyen.length && h('p.bos', 'Henüz soru yok.\nAklına geldikçe yaz, doktorda elinin altında olsun.') : h('div.kart', liste.filter(x => !x.o.done).map(satir), liste.filter(x => x.o.done).map(satir))]))];
}

export function randevuDuzenle(k, x) {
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
