// Tahlil ve reçete arşivi. Resimler ilaç resimlerinin yanında durur.
import * as M from './model.js';
import * as B from './bulut.js';
import {bosSayfa} from './bahce/gorunum.js';
import {h, simge, dugme, simgeDugme, alan, secim, cekmece, pencere, haber} from './arayuz.js';
import {giris, gunGiris, resim} from './parca.js';
import {kisi} from './kisi.js';
import {icBaslik} from './baslik.js';

/** Belgedeki yazılar okunsun. */
const EN_BUYUK = 1600;
export const tahlilBelgesiEkle = k => duzenle(k, null, 'lab');
const sirala = (k, tahlil) => [...k.belgeler.values()].filter(({o}) => (M.belgeTuru(o) === 'lab') === tahlil).sort((x, y) => y.o.day.localeCompare(x.o.day) || y.u - x.u);
const izgara = (k, liste) => h('div.izgara.belgeler', liste.map(x => kutu(k, x, Date.now())));
/** Tahliller sayfasındaki kâğıt resimleri; yoksa null. */
export const tahlilBelgeleri = k => { const l = sirala(k, true); return l.length ? izgara(k, l) : null; };

/** Reçeteler ve raporlar. */
export function belgeSayfasi() {
  const k = kisi(), liste = sirala(k, false);
  return [icBaslik('tedavi', 'Reçete, rapor', dugme('Belge ekle', () => duzenle(k, null, 'prescription'), {tur: 'ana', ikon: 'plus'})),
    h('div.govde', !k.hazir ? h('p.bos', 'Belgeler geliyor…') : !liste.length ? bosSayfa('doc', 'Henüz belge yok\nReçetenin ya da raporun fotoğrafını ekle, aradığında burada olsun.', 'Belge ekle', () => duzenle(k, null, 'prescription'))
      : izgara(k, liste))];
}

function kutu(k, x, simdi) {
  const {o} = x;
  return h('button.kart', {onclick: () => belgeGoster(k, x.key)}, h('span.kapak', o.photos.length ? resim(k.uid, 'medicinePhotos', o.photos[0], '', simge('image')) : simge('note')),
    h('span.kalin', M.belgeAdi(o)), h('span.muted.kucuk', M.gunAdi(M.gunNo(o.day), simdi) + (o.photos.length > 1 ? `  ·  ${o.photos.length} resim` : '')), M.gunMu(o.until) && h('span.muted.kucuk', M.belgeTarihi(o.until, simdi)));
}

export function belgeGoster(k, key) {
  const x = k.belgeler.get(key), {o} = x;
  const c = cekmece(M.belgeAdi(o), [h('p.muted', M.gunAdi(M.gunNo(o.day), Date.now())), M.gunMu(o.until) && h('p.muted', M.belgeTarihi(o.until, Date.now())), o.note && h('p', {style: 'white-space:pre-line;user-select:text;margin-top:.5rem'}, o.note),
    o.photos.map(f => h('button.belgeresmi', {'aria-label': 'Resmi büyüt', onclick: () => buyut(k, f)}, resim(k.uid, 'medicinePhotos', f, 'Belge resmi', h('span.muted.kucuk', 'Resim yükleniyor…'))))],
  [dugme('Kapat', () => c.kapat()), dugme('Düzenle', () => { c.kapat(); duzenle(k, x); }, {tur: 'ana'})]);
}

const buyut = (k, f) => pencere('', resim(k.uid, 'medicinePhotos', f, 'Belge resmi'), [['Kapat']], {genis: true});

function duzenle(k, x, yeniTur) {
  const eski = x?.o || {}, resimler = [...eski.photos || []], yer = h('div.resimler.belgeduzen');
  let kind = x ? M.belgeTuru(eski) : yeniTur, day = eski.day || M.gunMetni(M.gununNo(Date.now())), yukleniyor = 0, c;
  const ad = giris({value: eski.title || '', placeholder: 'ör. Kan tahlili', maxLength: 200}), not = h('textarea.gir', {value: eski.note || '', rows: 3, maxLength: 2000});
  const bitis = giris({type: 'date', value: eski.until || '', max: '2100-01-01'}), bitisYeri = h('div'), cizBitis = () => bitisYeri.replaceChildren(...(kind === 'lab' ? [] : [alan('Bitiş günü (varsa)', bitis)]));
  cizBitis();
  const dosya = h('input', {type: 'file', accept: 'image/*', multiple: true, hidden: true, onchange: () => { ekle([...dosya.files]); dosya.value = ''; }});
  const ciz = () => yer.replaceChildren(...resimler.map(f => h('span', h('button', {'aria-label': 'Resmi büyüt', onclick: () => buyut(k, f)}, resim(k.uid, 'medicinePhotos', f, 'Belge resmi', h('span.muted.kucuk', 'Yükleniyor…'))),
    simgeDugme('close', 'Resmi kaldır', () => { resimler.splice(resimler.indexOf(f), 1); ciz(); }))));
  const ekle = async dosyalar => {
    for (const f of dosyalar) {
      if (!f.type.startsWith('image/')) {
        haber('Yalnızca resim eklenebilir. PDF ise ekran görüntüsünü alıp yapıştır.');
        continue;
      }
      yukleniyor++;
      try {
        resimler.push(await B.resimEkle(k.uid, 'medicinePhotos', f, EN_BUYUK));
      } catch (e) {
        console.warn(e);
        haber('Bu resim açılamadı. Başka bir resim dene.');
      }
      yukleniyor--;
      ciz();
    }
  };
  const birak = e => {
    const f = [...(e.clipboardData || e.dataTransfer).files];
    if (!f.length) return;
    e.preventDefault();
    ekle(f);
  };
  const kaydet = () => {
    const title = ad.value.trim(), note = not.value.trim();
    if (yukleniyor) return haber('Resim hazırlanıyor, birazdan yeniden dene.');
    if (!title && !note && !resimler.length) return haber('Bir resim ekle ya da belgenin adını yaz.');
    // Tanınmayan tür "Diğer" görünür; dokunulmadıysa kendi adıyla kalsın.
    B.belgeYaz(k, x?.key || B.yeniKey(), {...eski, kind: x && kind === M.belgeTuru(eski) ? eski.kind : kind, title, day, note, photos: resimler, until: kind === 'lab' ? '' : bitis.value});
    haber('Belge kaydedildi.');
    c.kapat();
  };
  ciz();
  c = cekmece(x ? 'Belgeyi düzenle' : 'Yeni belge', h('form', {onsubmit: e => { e.preventDefault(); kaydet(); }, onpaste: birak, ondragover: e => { if (e.dataTransfer.types.includes('Files')) e.preventDefault(); }, ondrop: birak},
    secim(M.BELGELER, kind, v => { kind = v; cizBitis(); }, 'Belge türü'), h('div.bolum', 'Resimler'), yer, dugme('Bilgisayardan resim seç', () => dosya.click(), {ikon: 'image', tur: 'cizgi'}), dosya,
    h('p.muted.kucuk', {style: 'margin-top:.5rem'}, 'Kopyaladığın resmi Ctrl+V ile yapıştırabilir ya da buraya sürükleyebilirsin.'),
    alan('Adı', ad), alan('Günü', gunGiris(day, v => { day = v; })), bitisYeri, alan('Not', not),
    x && dugme('Belgeyi sil', () => { c.kapat(); B.belgeSil(k, x.key); haber('Belge silindi.', 'Geri al', () => B.belgeYaz(k, x.key, x.o)); }, {tur: 'sil', style: 'margin-top:1rem'}),
    h('button', {type: 'submit', hidden: true})), [dugme('Vazgeç', () => c.kapat()), dugme('Kaydet', kaydet, {tur: 'ana'})]);
}
