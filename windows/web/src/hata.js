// Hata bildir (Bug.java, BugActivity.java): uygulamada görülen bir sorun; ilaç adı ve sağlık kaydı eklenmez.
import * as M from './model.js';
import * as B from './bulut.js';
import {h, dugme, simgeDugme, acKapa, cekmece, pencere, haber, sor} from './arayuz.js';
import {yenile, surum} from './ayarlar.js';
import {kisiAdi} from './kisi.js';

// Son çökmenin yeri: yalnız türü ve kod satırları, iletisi değil (içinde kayıt olabilir).
const yerleri = e => [e?.name || 'Error', ...String(e?.stack || '').split('\n').filter(s => /^\s*at /.test(s)).slice(0, 6).map(s => s.trim())].join('\n');
const tut = e => { if (e) localStorage.setItem('son.cokme', yerleri(e)); };
addEventListener('error', e => tut(e.error));
addEventListener('unhandledrejection', e => tut(e.reason instanceof TypeError || e.reason instanceof ReferenceError ? e.reason : null));

async function bilgisayar() {
  try {
    const {platformVersion} = await navigator.userAgentData.getHighEntropyValues(['platformVersion']);
    return `Bilgisayar, Windows ${parseInt(platformVersion, 10) >= 13 ? 11 : 10}`;
  } catch {
    return 'Bilgisayar, Windows';
  }
}

const bildirimleri = k => [...[...k.hatalar.values()].map(x => ({...x, k})), ...(k === B.durum.ben ? [...B.durum.gizliHatalar.values()].map(x => ({...x, k, gizli: true})) : [])];
const hepsi = () => [B.durum.ben, ...B.durum.yakinlar].flatMap(bildirimleri).sort((x, y) => y.o.at - x.o.at);

/** Ayarlar'daki klasörün içi. */
export function hataIcerigi() {
  const liste = hepsi(), simdi = Date.now();
  return [h('p.muted.kucuk', 'Bir şey ters giderse buradan yaz. İlaç adları ve sağlık kayıtların eklenmez.'), dugme('Hata bildir', hataBildir, {className: 'dugme ana genis', ikon: 'flag'}),
    h('h2.bolum', 'Bildirilen hatalar'), !liste.length ? h('p.muted', 'Bildirilen hata yok.') : liste.map(x => h('div.kart', {style: 'margin-bottom:.5rem'}, h('div.satir', h('div.esnek.kalin', {style: 'white-space:pre-line;user-select:text'}, x.o.text),
      simgeDugme('trash', 'Bildirimi sil', () => sor('Bu bildirim silinsin mi?', 'Sil', () => B.hataSil(x.k, x, x.gizli), 'kotu'))),
    h('div.muted.kucuk', [x.k !== B.durum.ben && kisiAdi(x.k), M.gunSaat(x.o.at, simdi), x.o.app, x.o.device].filter(Boolean).join('  ·  ')),
    (Array.isArray(x.o.photos) ? x.o.photos : []).map(ad => resim(x, ad)),
    (x.o.crash || x.o.alarms) && dugme('Teknik ayrıntı', () => pencere('Teknik ayrıntı', h('pre.teknik', [x.o.crash, x.o.alarms].filter(Boolean).join('\n\n')), [['Kapat', null, 'ana']], {genis: true}), {tur: 'duz', style: 'margin-top:.5rem'})))];
}

function resim(x, ad) {
  const yer = h('div');
  B.dosya(x.k.uid, x.gizli ? 'notePhotos' : 'medicinePhotos', ad).then(adres => {
    if (adres) yer.replaceChildren(h('button.hataresmi', {title: 'Büyüt', 'aria-label': 'Ekran görüntüsünü büyüt', onclick: () => pencere('', h('img', {src: adres, alt: 'Ekran görüntüsü'}), [['Kapat', null, 'ana']], {genis: true})}, h('img', {src: adres, alt: ''})));
  });
  return yer;
}

export async function hataBildir() {
  const cihaz = await bilgisayar(), app = 'Dosely Windows ' + surum.bu, crash = localStorage.getItem('son.cokme') || '';
  // Yakınlarına bakan kişinin bildirimi baştan gizlidir; bakılan kişininki yakınına gider.
  let gizli = B.durum.yakinlar.length > 0, dosya = null, c, mesgul = false;
  const yazi = h('textarea.gir', {rows: 5, maxLength: 2000, placeholder: 'Ne oldu? Ör. bildirim çıktı ama Aldım düğmesi çalışmadı', 'aria-label': 'Ne oldu?'}), yer = h('div', {style: 'margin-top:.75rem'});
  const sec = h('input', {type: 'file', accept: 'image/*', hidden: true, onchange: () => { koy(sec.files[0]); sec.value = ''; }});
  const koy = async f => {
    if (f) try { (await createImageBitmap(f)).close(); } catch { return haber('Bu resim açılamadı. Başka bir resim dene.'); }
    dosya = f || null;
    const adres = dosya && URL.createObjectURL(dosya);
    yer.replaceChildren(...(adres ? [h('img.hataonizleme', {src: adres, alt: 'Ekran görüntüsü'})] : []), dosya ? dugme('Resmi kaldır', () => koy(null), {tur: 'sil'}) : dugme('Ekran görüntüsü ekle', () => sec.click(), {tur: 'cizgi', ikon: 'image'}),
      ...(dosya ? [] : [h('p.muted.kucuk', {style: 'margin-top:.375rem'}, 'Win + Shift + S ile ekranı kesip burada Ctrl+V de yapabilirsin.')]));
  };
  koy(null);
  const gonder = async () => {
    const text = yazi.value.trim();
    if (!text) return haber('Ne olduğunu kısaca yaz.'), yazi.focus();
    if (mesgul) return;
    mesgul = true;
    try {
      await B.hataYaz({text, app, device: cihaz, crash}, gizli, dosya);
      localStorage.removeItem('son.cokme');
      c.kapat();
      haber('Hata bildirimin gönderildi.');
      yenile();
    } catch (e) {
      console.warn(e);
      haber('Gönderilemedi. Yeniden dene.');
    } finally {
      mesgul = false;
    }
  };
  c = cekmece('Hata bildir', h('div', {onpaste: e => { const f = [...e.clipboardData.files].find(x => x.type.startsWith('image/')); if (f) { e.preventDefault(); koy(f); } }}, yazi, yer, sec,
    h('div.bolum', 'Bunlar da gidecek'), h('div.kart', h('div', app), h('div.muted.kucuk', cihaz), crash && h('pre.teknik', 'Son hatanın kaydı:\n' + crash)),
    B.durum.gorenler.length > 0 && [acKapa('Yakınım da görsün', !gizli, v => { gizli = !v; }), h('p.muted.kucuk', {style: 'margin-top:.375rem'}, B.durum.gorenler.join(', '))],
    h('p.muted.kucuk', {style: 'margin-top:.75rem'}, 'İlaç adları ve sağlık kayıtların eklenmez.')), [dugme('Vazgeç', () => c.kapat()), dugme('Gönder', gonder, {tur: 'ana'})]);
  yazi.focus();
}
