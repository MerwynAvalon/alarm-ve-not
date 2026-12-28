import * as M from './model.js';
import * as B from './bulut.js';
import {h, simge, dugme, simgeDugme, menu, pencere, haber, alan} from './arayuz.js';
import {benimBaslik} from './baslik.js';
import {resim, saatGiris, gunGiris} from './parca.js';

const RENKLER = ['Renksiz', 'Sarı', 'Turuncu', 'Pembe', 'Mor', 'Mavi', 'Yeşil'];
const LISTELER = [['☐', 'Kutucuklu liste'], ['•', 'Noktalı liste'], ['1.', 'Numaralı liste'], ['–', 'Çizgili liste'], ['★', 'Yıldızlı liste']];
/** Hazır simgeler; adları Android ile ortaktır. */
const SIMGE = {shopping: ['🛒', 'Alışveriş'], health: ['🩺', 'Sağlık'], bill: ['🧾', 'Fatura'], home: ['🏠', 'Ev'], birthday: ['🎂', 'Doğum günü'],
  travel: ['✈️', 'Seyahat'], work: ['💼', 'İş'], food: ['🍽️', 'Yemek'], car: ['🚗', 'Araba'], book: ['📚', 'Kitap']};

let ara = '', yer = null, listeYeri, kagitYeri;
/** Açık not: {key, n, kirli}. `n` buradaki güncel hali, `kirli` henüz kaydedilmediğini söyler. */
let ac = null;
let kayitSaati;

export function notEkrani() {
  listeYeri = h('div.liste');
  kagitYeri = h('div', {style: 'display:grid;min-height:0'});
  yer = [benimBaslik(null, 'Notlar', dugme('Not ekle', notEkle, {tur: 'ana', ikon: 'plus'})),
    h('div.notlar', h('div.notsutunu', h('input.gir', {type: 'search', placeholder: 'Notlarda ara', value: ara, 'aria-label': 'Notlarda ara', oninput: e => { ara = e.target.value; cizListe(); }}), listeYeri), kagitYeri)];
  if (ac && !ac.kirli && !B.durum.notlar.has(ac.key) && !ac.yeni) ac = null;
  cizListe();
  cizKagit();
  return yer;
}

/** Başka cihazdan değişiklik gelince: yazılmakta olan nota dokunulmaz. */
export function notTazele() {
  cizListe();
  if (!ac || ac.kirli) return;
  const k = B.durum.notlar.get(ac.key);
  if (!k && ac.yeni) return;
  if (!k) ac = null;
  else if (JSON.stringify(k.n) === JSON.stringify(ac.n)) return;
  else ac = {key: k.key, n: {...k.n}};
  cizKagit();
}

function cizListe() {
  const simdi = Date.now(), q = M.kucuk(ara.trim());
  const hepsi = [...B.durum.notlar.values()].sort((x, y) => Number(!!y.n.pinned) - Number(!!x.n.pinned) || (y.n.updated || 0) - (x.n.updated || 0));
  const gorunen = hepsi.filter(({n}) => M.kucuk(n.title).includes(q) || M.kucuk(n.body).includes(q));
  const kay = listeYeri.scrollTop;
  listeYeri.replaceChildren(...(gorunen.length ? gorunen.map(({key, n}) => h('button.not', {style: `background:var(--n${n.color || 0})`, 'aria-current': ac?.key === key, onclick: () => notAc(key)},
    h('span.ad', simgesi(n, 1.5), h('span', M.notBasligi(n)), n.pinned && simge('pin_on')),
    n.title.trim() && n.body.trim() && h('p', n.body.trim()),
    n.photos.length > 0 && h('span.muted.kucuk', `${n.photos.length} resim`),
    n.remindAt > simdi && h('div.accent.kucuk.satir', simge('bell'), 'Hatırlatma: ' + M.gunSaat(n.remindAt, simdi)),
    h('div.muted.kucuk', M.gunSaat(n.updated || 0, simdi))))
    : [h('p.bos', !B.durum.alarmHazir ? 'Notların geliyor…' : hepsi.length ? `"${ara.trim()}" geçen not yok.` : 'Henüz not yok.\nYazdıkların kendiliğinden kaydedilir.')]));
  listeYeri.scrollTop = kay;
}

function simgesi(n, rem) {
  if (!n.icon) return null;
  if (SIMGE[n.icon]) return h('span', {style: `font-size:${rem * 0.8}rem;flex:none`, 'aria-hidden': 'true'}, SIMGE[n.icon][0]);
  return M.guvenliDosya(n.icon) ? h('span.hap', {style: `width:${rem}rem;height:${rem}rem`}, resim(B.durum.ben.uid, 'notePhotos', n.icon, 'Not simgesi')) : null;
}

export function notAc(key) {
  bitir();
  const k = B.durum.notlar.get(key);
  ac = k ? {key, n: {...k.n}} : null;
  if (!listeYeri?.isConnected) return;
  cizListe();
  cizKagit();
}

export function notEkle() {
  bitir();
  ac = {key: B.yeniKey(), yeni: true, n: {title: '', body: '', updated: 0, photos: [], pinned: false, color: 0, remindAt: 0, icon: ''}};
  cizListe();
  cizKagit();
  kagitYeri.querySelector('.ad').focus();
}

const bosMu = n => !n.title.trim() && !n.body.trim() && !n.photos.length;
const kaydet = () => {
  clearTimeout(kayitSaati);
  if (!ac?.kirli) return;
  ac.kirli = false;
  if (bosMu(ac.n) && ac.yeni) return;
  ac.yeni = false;
  B.notYaz(ac.key, ac.n);
};
/** Yazmaya ara verilince kaydeder. @param icerik yazı mı değişti; renk ve sabitleme notun tarihini değiştirmez */
function degisti(icerik) {
  ac.kirli = true;
  if (icerik) ac.n.updated = Date.now();
  clearTimeout(kayitSaati);
  kayitSaati = setTimeout(kaydet, icerik ? 700 : 0);
}
function bitir() {
  kaydet();
  // Telefondaki gibi: içi tamamen boşaltılan not saklanmaz.
  if (ac && !ac.yeni && bosMu(ac.n) && B.durum.notlar.has(ac.key)) B.notSil(ac.key);
}
addEventListener('pagehide', kaydet);
addEventListener('blur', kaydet);

function cizKagit() {
  if (!ac) {
    kagitYeri.replaceChildren(h('p.bos', B.durum.notlar.size ? 'Okumak ya da yazmak için bir not seç.' : ''));
    return;
  }
  const {n, key} = ac, uid = B.durum.ben.uid, simdi = Date.now();
  const ad = h('input.ad', {type: 'text', value: n.title, placeholder: 'Başlık', 'aria-label': 'Başlık', maxLength: 300, oninput: () => { n.title = ad.value; degisti(true); },
    onkeydown: e => { if (e.key === 'Enter') { e.preventDefault(); govde.focus(); } }});
  const govde = h('textarea', {value: n.body, placeholder: 'Notunu yaz', 'aria-label': 'Not', oninput: () => { n.body = govde.value; degisti(true); }});
  const uygula = s => {
    if (!s) return false;
    govde.value = n.body = s.metin;
    govde.setSelectionRange(s.imlec, s.imlec);
    degisti(true);
    return true;
  };
  govde.addEventListener('keydown', e => {
    if (e.key === 'Enter' && !e.shiftKey && !e.isComposing && govde.selectionStart === govde.selectionEnd && uygula(M.listeEnter(govde.value, govde.selectionStart))) e.preventDefault();
  });
  govde.addEventListener('click', () => { if (govde.selectionStart === govde.selectionEnd) uygula(M.kutuDegistir(govde.value, govde.selectionStart)); });
  const dosya = h('input', {type: 'file', accept: 'image/*', multiple: true, hidden: true, onchange: () => { resimler(dosya.files); dosya.value = ''; }});
  const resimler = async liste => {
    const hedef = ac;
    for (const f of [...liste].filter(x => x.type.startsWith('image/'))) {
      try {
        const yeni = await B.resimEkle(uid, 'notePhotos', f);
        if (ac !== hedef) return;
        n.photos = [...n.photos, yeni];
        degisti(true);
      } catch (e) {
        console.warn(e);
        haber('Bu resim açılamadı.');
      }
    }
    if (ac === hedef) cizKagit();
  };
  const yapistir = e => {
    const f = (e.clipboardData || e.dataTransfer).files;
    if (!f.length) return;
    e.preventDefault();
    resimler(f);
  };
  kagitYeri.replaceChildren(h('section.kagit', {style: `background:var(--n${n.color || 0})`, onpaste: yapistir, ondragover: e => { if (e.dataTransfer.types.includes('Files')) e.preventDefault(); }, ondrop: yapistir},
    h('div.arac', LISTELER.map(([im, yazi]) => h('button.simge', {title: yazi, 'aria-label': yazi, onmousedown: e => e.preventDefault(), onclick: () => {
        uygula(M.listeYap(govde.value, govde.selectionStart, govde.selectionEnd, im));
        govde.focus();
      }}, im)), simgeDugme('image', 'Resim ekle', () => dosya.click()), h('span.esnek'),
      simgeDugme('palette', 'Notun rengi', () => renkSec(n)),
      h('button.simge', {title: 'Notun simgesi', 'aria-label': 'Notun simgesi', onclick: () => simgeSec(n, uid)}, simgesi(n, 1.5) || '☺'),
      simgeDugme('bell', 'Hatırlatıcı kur', () => hatirlat(n), {className: 'simge' + (n.remindAt > simdi ? ' acik' : '')}),
      simgeDugme(n.pinned ? 'pin_on' : 'pin', n.pinned ? 'Sabitlemeyi kaldır' : 'Notu sabitle', () => { n.pinned = !n.pinned; degisti(false); cizKagit(); }, {className: 'simge' + (n.pinned ? ' acik' : '')}),
      simgeDugme('more', 'Diğer seçenekler', e => menu(e.currentTarget, [['Kopyala', () => navigator.clipboard.writeText([n.title, n.body].filter(Boolean).join('\n')).then(() => haber('Not panoya kopyalandı.'))], ['Sil', () => sil(key, n), true]]))),
    n.remindAt > simdi && h('button.accent.kucuk.satir', {style: 'padding:.25rem 1.25rem', onclick: () => hatirlat(n)}, simge('bell'), 'Hatırlatma: ' + M.gunSaat(n.remindAt, simdi)),
    ad, n.photos.length > 0 && h('div.resimler', n.photos.map(f => h('button', {'aria-label': 'Resmi büyüt', onclick: () => buyut(n, f, uid)}, resim(uid, 'notePhotos', f, 'Not resmi', h('span.muted.kucuk', 'Resim yükleniyor…'))))), govde, dosya));
}

function sil(key, n) {
  clearTimeout(kayitSaati);
  const vardi = B.durum.notlar.has(key);
  ac = null;
  if (vardi) {
    B.notSil(key);
    haber('Not silindi.', 'Geri al', () => { B.notYaz(key, n); notAc(key); });
  }
  cizListe();
  cizKagit();
}

function renkSec(n) {
  const p = pencere('Notun rengi', h('div.satir.sar', RENKLER.map((ad, i) => h('button.nokta-renk', {style: `background:var(--n${i})`, title: ad, 'aria-label': ad, 'aria-pressed': (n.color || 0) === i,
    onclick: () => { n.color = i; degisti(false); p.kapat(); cizKagit(); }}))), [['Kapat']]);
}

function simgeSec(n, uid) {
  const koy = ad => { n.icon = ad; degisti(false); p.kapat(); cizKagit(); };
  const dosya = h('input', {type: 'file', accept: 'image/*', hidden: true, onchange: () => B.resimEkle(uid, 'notePhotos', dosya.files[0]).then(koy, () => haber('Bu resim açılamadı.'))});
  const p = pencere('Notun simgesi', h('div', h('div.satir.sar', Object.entries(SIMGE).map(([ad, [im, yazi]]) => h('button.simge', {title: yazi, 'aria-label': yazi, style: 'font-size:1.5rem', onclick: () => koy(ad)}, im))),
    h('div.satir.sar', {style: 'margin-top:.75rem'}, dugme('Kendi resmini seç', () => dosya.click(), {ikon: 'image'}), n.icon && dugme('Simgeyi kaldır', () => koy(''), {tur: 'sil'})), dosya), [['Kapat']]);
}

function hatirlat(n) {
  const simdi = Date.now(), an = n.remindAt > simdi ? n.remindAt : simdi + M.SAAT, t = new Date(an);
  let gun = M.gunMetni(M.gununNo(an)), dk = t.getHours() * 60 + (n.remindAt > simdi ? t.getMinutes() : 0);
  const koy = v => { n.remindAt = v; degisti(false); cizKagit(); };
  pencere('Ne zaman hatırlatılsın?', h('div.satir', {style: 'gap:.75rem'}, h('div.esnek', alan('Gün', gunGiris(gun, v => { gun = v; }))), h('div.esnek', alan('Saat', saatGiris(dk, v => { dk = v; })))),
    [n.remindAt > simdi && ['Kaldır', () => koy(0), 'sil'], ['Vazgeç'], ['Kur', () => {
      const yeni = M.anOf(M.gunNo(gun), dk);
      if (yeni <= Date.now()) return haber('Bu saat geçti, ileri bir saat seç.'), false;
      if (bosMu(n)) return haber('Önce nota bir şey yaz.'), false;
      koy(yeni);
    }, 'ana']].filter(Boolean));
}

function buyut(n, f, uid) {
  pencere('', resim(uid, 'notePhotos', f, 'Not resmi'), [['Resmi sil', () => { n.photos = n.photos.filter(x => x !== f); degisti(true); cizKagit(); }, 'sil'], ['Kapat']], {genis: true});
}
