// Firestore ile anlık eşleme. Kayıtlar bilgisayarda da saklanır; internet yokken yapılan değişiklik sonra gider.
import {initializeApp} from 'firebase/app';
import {
  initializeAuth, indexedDBLocalPersistence, connectAuthEmulator, onAuthStateChanged, signInWithEmailAndPassword,
  createUserWithEmailAndPassword, updateProfile, sendEmailVerification, sendPasswordResetEmail, signInWithCredential,
  GoogleAuthProvider, signOut, deleteUser,
} from 'firebase/auth';
import {
  initializeFirestore, persistentLocalCache, connectFirestoreEmulator, collection, doc, query, where, documentId,
  onSnapshot, writeBatch, serverTimestamp, Bytes, getDoc, getDocs, getDocFromCache, getDocFromServer, setDoc,
  terminate, clearIndexedDbPersistence, waitForPendingWrites, Timestamp,
} from 'firebase/firestore';
import {FIREBASE} from './ayar.js';
import * as M from './model.js';

const deneme = globalThis.DOSELY_DENEME;
const app = initializeApp(deneme ? {...FIREBASE, projectId: 'demo-dosely'} : FIREBASE);
const auth = initializeAuth(app, {persistence: indexedDBLocalPersistence});
auth.languageCode = 'tr';
const db = initializeFirestore(app, {localCache: persistentLocalCache()});
if (deneme) {
  connectAuthEmulator(auth, 'http://127.0.0.1:9099', {disableWarnings: true});
  connectFirestoreEmulator(db, '127.0.0.1', 8085);
}

/** Geçmişin kendiliğinden inen kısmı; eskisi istenince iner. */
const GECMIS = 90 * M.GUN;

const bosKisi = (uid, ad, email) => ({uid, ad, email, ilaclar: new Map(), dozlar: new Map(), randevular: new Map(),
  olcumler: new Map(), plan: {}, planU: 0, adimlar: new Map(), bahce: null,
  sular: new Map(), belirtiler: new Map(), belgeler: new Map(),
  sorular: new Map(), uykular: new Map(), asilar: new Map(), degerler: new Map(), takipler: new Map(), hatalar: new Map(), hazir: false, eski: false});

/** Tümüyle inen küçük kayıtlar: belge öneki, kişideki yeri, okunabilir mi. */
const KAYITLAR = [
  ['q_', 'sorular', o => o.text && Number.isFinite(o.at)],
  ['u_', 'uykular', (o, key) => M.gunMu(key) && o.wake > o.bed],
  ['x_', 'asilar', o => o.name && M.gunMu(o.day)],
  ['l_', 'degerler', o => o.name && M.gunMu(o.day) && Number.isFinite(o.value)],
  ['y_', 'takipler', o => o.name && M.gunMu(o.from)],
  ['e_', 'hatalar', o => o.text && Number.isFinite(o.at)],
];

/** Ekranların okuduğu her şey. */
export const durum = {
  oturum: 'bekle', // bekle | yok | dogrula | var | silinecek
  silinme: 0, // silinmesi istenen hesabın silineceği an
  ben: null, // kendi kişi kaydım
  yakinlar: [],
  gorenler: [], // ilaçlarımı görebilenlerin adresleri
  alarmlar: new Map(), notlar: new Map(), cevaplar: new Map(), adlar: {},
  kart: {}, kartU: 0, // acil durum kartı
  gizliHatalar: new Map(), // yalnız benim gördüğüm hata bildirimleri
  onay: null, onayU: 0, // kayıtların hesapta saklanmasına verilen onay
  ozelHazir: false, // private kayıtları sunucudan geldi mi
  alarmHazir: false,
  /** Son bilgi sunucudan mı geldi? Değilse internet yoktur ve bilgisayardaki kopya görünür. */
  cevrimici: false,
  hata: '',
};

let degisti = () => {};
let bildir = () => {};
let silindi = () => {};
/** @param onSilindi süresi dolan hesap silinince; sunucu giriş adresini tuttuysa false ile çağrılır */
export function basla(onDegisti, onHata, onSilindi) {
  degisti = onDegisti;
  bildir = onHata;
  silindi = onSilindi;
  onAuthStateChanged(auth, oturumDegisti);
}

let kapat = [];
const yakinKapat = new Map();

/** Dinlemeleri bitirir. */
function durdur() {
  for (const f of [...kapat, ...yakinKapat.values()]) f();
  kapat = [];
  yakinKapat.clear();
}

function bosalt() {
  durdur();
  Object.assign(durum, {ben: null, yakinlar: [], gorenler: [], alarmlar: new Map(), notlar: new Map(), cevaplar: new Map(),
    adlar: {}, kart: {}, kartU: 0, gizliHatalar: new Map(), onay: null, onayU: 0, ozelHazir: false, alarmHazir: false, hata: '', silinme: 0});
}

function oturumDegisti(u) {
  silmeKapat();
  bosalt();
  if (!u) durum.oturum = 'yok';
  // Paylaşım adrese göre yapılır: sahibi belli olmayan adres hiçbir şeye erişemez.
  else if (!u.emailVerified) durum.oturum = 'dogrula';
  else {
    durum.oturum = 'bekle';
    silmeyiDinle(u);
  }
  degisti();
}

function baslat(u) {
  bosalt();
  durum.oturum = 'var';
  durum.ben = bosKisi(u.uid, u.displayName || u.email, u.email);
  dinleBen();
  degisti();
}

// Hesap silme isteği: private/s_sil. Belge dururken hiçbir şey eşlenmez, yalnızca bu belgeye bakılır.

const SILME_GUNU = 14;
let silmeKapat = () => {};

function silmeyiDinle(u) {
  const ref = doc(db, 'users', u.uid, 'private', 's_sil');
  let acik = true;
  const dinlemeyiBirak = onSnapshot(ref, {includeMetadataChanges: true}, s => {
    if (!acik) return;
    if (bekliyor(s)) bekleyeGec(u, s);
    else if (durum.oturum !== 'silinecek') {
      if (durum.oturum === 'bekle') baslat(u);
    } else if (s.exists()) baslat(u); // İptal edilmiş.
    else if (!s.metadata.fromCache) {
      silmeKapat();
      silindi(true); // Süresi dolmuş, öbür cihaz silmiş.
    }
  }, e => {
    if (!acik) return;
    if (durum.oturum === 'bekle') baslat(u);
    dinleHata(e);
  });
  const saat = setInterval(() => sureyeBak(u), M.SAAT);
  silmeKapat = () => {
    acik = false;
    silmeKapat = () => {};
    dinlemeyiBirak();
    clearInterval(saat);
  };
  // İnternet yokken sunucu beklenmesin. İlk girişte kopya yoktur, o zaman sunucunun yanıtı beklenir.
  Promise.all([getDocFromCache(ref).catch(() => null), getDocFromCache(doc(db, 'users', u.uid))]).then(([s]) => {
    if (acik && durum.oturum === 'bekle' && !(s && bekliyor(s))) baslat(u);
  }, () => {});
}

const bekliyor = s => s.exists() && s.data().x !== true && !!s.data().s;

function bekleyeGec(u, s) {
  const silinme = s.data().s.toMillis() + SILME_GUNU * M.GUN;
  if (durum.oturum === 'silinecek' && durum.silinme === silinme) return;
  bosalt();
  Object.assign(durum, {oturum: 'silinecek', silinme, ben: bosKisi(u.uid, u.displayName || u.email, u.email)});
  degisti();
  sureyeBak(u);
}

/**
 * Süre dolduysa hesabı siler. Belge de saat de o an sunucudan alınır: bu bilgisayardaki kopya, başka cihazda iptal
 * edilmiş bir isteği hâlâ bekliyor gösterebilir, bilgisayarın saati de yanlış olabilir.
 */
async function sureyeBak(u) {
  if (durum.oturum !== 'silinecek') return;
  try {
    const anahtar = await u.getIdToken();
    const [y] = await istek(anahtar, `/users/${u.uid}:runQuery`, {structuredQuery: {from: [{collectionId: 'private'}], limit: 1,
      where: {fieldFilter: {field: {fieldPath: '__name__'}, op: 'EQUAL', value: {referenceValue: `${KOK}/users/${u.uid}/private/s_sil`}}}}});
    const f = y.document?.fields;
    if (!f || f.x?.booleanValue === true || durum.oturum !== 'silinecek') return;
    if (!(Date.parse(y.readTime) >= Date.parse(f.s.timestampValue) + SILME_GUNU * M.GUN)) return;
    silmeKapat();
    await belgeleriSil(anahtar, u.uid);
  } catch (e) {
    console.warn(e); // Yarıda kaldıysa istek yerinde durur, bir saat sonra yeniden denenir.
    if (durum.oturum === 'silinecek' && auth.currentUser === u) {
      silmeKapat();
      silmeyiDinle(u);
    }
    return;
  }
  // Sunucu, girişi eski olan hesabın kendisini silmez; geriye yalnızca giriş adresi kalır.
  silindi(await deleteUser(u).then(() => true, e => { console.warn(e); return false; }));
}

const metinAlani = s => ({stringValue: s});
const silmeYazisi = (uid, d, x) => ({update: {name: `${KOK}/users/${uid}/private/s_sil`,
  fields: {d: metinAlani(JSON.stringify(d)), u: {integerValue: String(Date.now())}, x: {booleanValue: x}}},
updateTransforms: [{fieldPath: 's', setToServerValue: 'REQUEST_TIME'}]});
const profilYazisi = (u, profil, helpers) => ({update: {name: `${KOK}/users/${u.uid}`, fields: {email: metinAlani(u.email),
  name: metinAlani((profil?.name || u.displayName || u.email).slice(0, 100)), helpers: {arrayValue: {values: helpers.map(metinAlani)}}}}});

/** Hesabı 14 gün sonra silinmek üzere işaretler; paylaşma ve eşleme durur. İnternet yoksa hata verir, sonraya kalmaz. */
export async function silmeyiIste() {
  const u = auth.currentUser;
  // Son değişiklikler önce gitsin: iptal edilirse eksik kalmasın.
  await Promise.race([waitForPendingWrites(db), new Promise((_, red) => setTimeout(() => red({code: 'unavailable'}), 10_000))]);
  const [istekBelgesi, profil] = await Promise.all([getDocFromServer(doc(db, 'users', u.uid, 'private', 's_sil')), getDocFromServer(doc(db, 'users', u.uid))]);
  if (bekliyor(istekBelgesi)) return; // Öbür cihaz az önce istemiş; yakınların listesi onda.
  const helpers = profil.data()?.helpers || [];
  await istek(await u.getIdToken(), ':commit', {writes: [silmeYazisi(u.uid, {helpers: helpers.join('\n')}, false), profilYazisi(u, profil.data(), [])]});
}

/** Silmeyi iptal eder; paylaşma eskisi gibi sürer. */
export async function silmeyiGeriAl() {
  const u = auth.currentUser;
  const [istekBelgesi, profil] = await Promise.all([getDocFromServer(doc(db, 'users', u.uid, 'private', 's_sil')), getDocFromServer(doc(db, 'users', u.uid))]);
  if (!bekliyor(istekBelgesi)) return;
  const helpers = (icerik('s_sil', istekBelgesi.data())?.helpers || '').split('\n').filter(Boolean);
  await istek(await u.getIdToken(), ':commit', {writes: [profilYazisi(u, profil.data(), helpers), silmeYazisi(u.uid, {}, true)]});
}

export const adres = () => auth.currentUser?.email || '';

const sayiAl = (v, k) => typeof v[k] === 'number' ? v[k] : 0;
/** Belgenin JSON alanı; okunamıyorsa null. */
function icerik(id, v, alan = 'd') {
  try {
    const o = JSON.parse(v[alan]);
    return o && typeof o === 'object' && !Array.isArray(o) ? o : null;
  } catch {
    console.warn('Okunamayan belge atlandı', id);
    return null;
  }
}

function dinleHata(e) {
  console.warn(e);
  durum.hata = e.code === 'permission-denied' ? 'Sunucu izin vermedi.'
    : e.code === 'resource-exhausted' ? 'Günlük ücretsiz sınır doldu, yarın sürer.' : 'Eşleme durdu, uygulamayı yeniden aç.';
  degisti();
}

function dinleBen() {
  const {uid, email} = durum.ben;
  kapat.push(onSnapshot(doc(db, 'users', uid), s => {
    if (!s.exists()) {
      if (!s.metadata.fromCache) profilYaz(durum.ben.ad, []);
      return;
    }
    durum.gorenler = s.data().helpers || [];
    durum.ben.ad = s.data().name || durum.ben.ad;
    degisti();
  }, dinleHata));

  kapat.push(onSnapshot(collection(db, 'users', uid, 'private'), {includeMetadataChanges: true}, s => {
    durum.cevrimici = !s.metadata.fromCache;
    for (const c of s.docChanges()) {
      const id = c.doc.id, key = id.slice(2), v = c.doc.data(), sil = c.type === 'removed' || v.x === true;
      const hedef = {a_: durum.alarmlar, n_: durum.notlar, r_: durum.cevaplar}[id.slice(0, 2)];
      if (id === 's_names') durum.adlar = sil ? {} : icerik(id, v) || {};
      if (id === 's_kart') {
        durum.kart = sil ? {} : icerik(id, v) || {};
        durum.kartU = sayiAl(v, 'u');
      }
      if (id === 's_onay') {
        durum.onay = sil ? null : icerik(id, v);
        durum.onayU = sayiAl(v, 'u');
      }
      if (id.startsWith('s_e_')) {
        const o = sil ? null : icerik(id, v);
        if (o?.text && Number.isFinite(o.at)) durum.gizliHatalar.set(id.slice(4), {key: id.slice(4), u: sayiAl(v, 'u'), o});
        else durum.gizliHatalar.delete(id.slice(4));
      }
      if (!hedef) continue;
      const o = sil ? null : icerik(id, v);
      if (!o) hedef.delete(key);
      else if (hedef === durum.cevaplar) hedef.set(key, o);
      else if (hedef === durum.notlar) {
        hedef.set(key, {key, u: sayiAl(v, 'u'), n: {...o, title: o.title || '', body: o.body || '', photos: o.photos || []}});
      } else if (o.start) hedef.set(key, {key, u: sayiAl(v, 'u'), a: {...M.yeniAlarm(false), ...o}});
    }
    durum.alarmHazir = true;
    if (durum.cevrimici && !durum.ozelHazir) {
      durum.ozelHazir = true;
      isaretliOnay();
    }
    degisti();
  }, dinleHata));

  kapat.push(dinleIlaclar(durum.ben));
  kodKapat().catch(e => console.warn(e)); // Pencere açıkken kapanan uygulamanın kodu ortada kalmasın.

  kapat.push(onSnapshot(query(collection(db, 'users'), where('helpers', 'array-contains', email)), s => {
    const eski = new Map(durum.yakinlar.map(y => [y.uid, y]));
    durum.yakinlar = s.docs.map(d => {
      const v = d.data(), y = eski.get(d.id) || bosKisi(d.id, '', '');
      y.ad = v.name || v.email;
      y.email = v.email;
      return y;
    });
    const uidler = new Set(durum.yakinlar.map(y => y.uid));
    for (const [id, f] of yakinKapat) if (!uidler.has(id)) f(), yakinKapat.delete(id);
    for (const y of durum.yakinlar) if (!yakinKapat.has(y.uid)) yakinKapat.set(y.uid, dinleIlaclar(y));
    degisti();
  }, dinleHata));
}

function dinleIlaclar(kisi) {
  const al = (s) => {
    for (const c of s.docChanges()) {
      const id = c.doc.id, key = id.slice(2), v = c.doc.data(), sil = c.type === 'removed' || v.x === true;
      const o = sil ? null : icerik(id, v);
      if (id.startsWith('d_')) {
        if (c.type === 'removed') continue; // Sorgunun süresinden çıktı; kayıt duruyor.
        const doz = dozOku(id, v);
        if (doz) kisi.dozlar.set(id, doz);
      } else if (id.startsWith('m_')) {
        if (o?.start) {
          kisi.ilaclar.set(key, {key, u: sayiAl(v, 'u'), v: sayiAl(v, 'v'), a: M.dozuOku({...M.yeniAlarm(true), unit: undefined, note: undefined, ...o}),
            adet: {...M.yeniAdet(), ...(v.q ? icerik(id, v, 'q') : null)}});
        } else kisi.ilaclar.delete(key);
      } else if (id.startsWith('v_')) {
        if (o) kisi.randevular.set(key, {key, u: sayiAl(v, 'u'), r: {title: '', place: '', note: '', ...o}});
        else kisi.randevular.delete(key);
      } else if (id.startsWith('t_')) {
        if (o?.day) kisi.belgeler.set(key, {key, u: sayiAl(v, 'u'), o: {title: '', note: '', ...o, photos: Array.isArray(o.photos) ? o.photos : []}});
        else kisi.belgeler.delete(key);
      } else if (KAYITLAR.some(([on]) => id.startsWith(on))) {
        const [, yer, gecerli] = KAYITLAR.find(([on]) => id.startsWith(on));
        if (o && gecerli(o, key)) kisi[yer].set(key, {key, u: sayiAl(v, 'u'), o});
        else kisi[yer].delete(key);
      } else if (id === 'h_plan') {
        kisi.plan = o || {};
        kisi.planU = sayiAl(v, 'u');
      } else if (id === 'g_bahce') {
        kisi.bahce = o;
      } else if (c.type !== 'removed') birikenAl(kisi, id, v);
    }
  };
  const tum = collection(db, 'users', kisi.uid, 'medicines'), aralik = (bas, son) => query(tum, where(documentId(), '>=', bas), where(documentId(), '<', son));
  // Hata bildirimleri, bahçe, hedefler, ilaçlar, belgeler, uyku, randevular ve öbür küçük kayıtlar tümüyle iner; biriken kayıtların (doz, ölçüm, adım, su, belirti) yalnızca yenileri.
  const sorgular = [aralik('e_', 'i_'), aralik('l_', 'o_'), aralik('q_', 'r_'), aralik('t_', 'w_'), aralik('x_', 'z_'), query(tum, where('s', '>=', Timestamp.fromMillis(Date.now() - GECMIS)))];
  const gelmeyen = new Set(sorgular);
  const birak = sorgular.map(sorgu => onSnapshot(sorgu, s => {
    al(s);
    gelmeyen.delete(sorgu);
    kisi.hazir = !gelmeyen.size;
    degisti();
  }, dinleHata));
  return () => birak.forEach(f => f());
}

function birikenAl(kisi, id, v) {
  const o = v.x === true ? null : icerik(id, v), key = id.slice(2);
  if (id.startsWith('o_')) {
    if (M.olcumMu(o)) kisi.olcumler.set(key, {key, u: sayiAl(v, 'u'), o});
    else kisi.olcumler.delete(key);
  } else if (id.startsWith('w_')) {
    if (o?.steps >= 0) kisi.adimlar.set(key, o);
    else kisi.adimlar.delete(key);
  } else if (id.startsWith('i_')) {
    if (o?.glasses >= 0) kisi.sular.set(key, {u: sayiAl(v, 'u'), o});
    else kisi.sular.delete(key);
  } else if (id.startsWith('b_')) {
    if (o?.text && o.at) kisi.belirtiler.set(key, {key, u: sayiAl(v, 'u'), o});
    else kisi.belirtiler.delete(key);
  }
}

/** Geçmişten silinen doz da tutulur: unutulursa planlanan saati yeniden "bekliyor" görünür. */
function dozOku(id, v) {
  const silindi = v.x === true, o = icerik(id, v) || (silindi ? {} : null);
  return o && {used: 0, takenAt: 0, until: 0, name: '', ...o, u: sayiAl(v, 'u'), silindi};
}

/** Üç aydan eski dozları, ölçümleri, belirtileri, adımları ve suları da indirir. */
export async function eskiGecmis(kisi) {
  if (kisi.eski) return;
  kisi.eski = true;
  try {
    const iste = (bas, son) => getDocs(query(collection(db, 'users', kisi.uid, 'medicines'), where(documentId(), '>=', bas), where(documentId(), '<', son)));
    const [s, ...oburleri] = await Promise.all([iste('d_', 'e'), iste('o_', 'p'), iste('b_', 'c'), iste('w_', 'x'), iste('i_', 'j')]);
    const YERI = {o: kisi.olcumler, b: kisi.belirtiler, w: kisi.adimlar, i: kisi.sular};
    for (const d of oburleri.flatMap(x => x.docs)) if (!YERI[d.id[0]].has(d.id.slice(2))) birikenAl(kisi, d.id, d.data());
    for (const d of s.docs) {
      const doz = !kisi.dozlar.has(d.id) && dozOku(d.id, d.data());
      if (doz) kisi.dozlar.set(d.id, doz);
    }
    degisti();
  } catch (e) {
    kisi.eski = false;
    throw e;
  }
}

// Yazma. Söz beklenmez: internet yoksa sunucu onayı gecikir, kayıt ekranda hemen görünür.

const an = eski => Math.max(Date.now(), (eski || 0) + 1);
export const yeniKey = () => crypto.randomUUID().replace(/-/g, '');

class Yazi {
  constructor() { this.b = writeBatch(db); }
  koy(yol, alanlar) {
    this.b.set(doc(db, yol), {...alanlar, s: serverTimestamp()}, {merge: true});
    return this;
  }
  bitir() {
    if (durum.oturum !== 'var') return; // Silinmeyi bekleyen hesaba yazılmaz.
    this.b.commit().catch(e => {
      console.error(e);
      bildir(e.code === 'permission-denied' ? 'Kaydedilemedi: sunucu izin vermedi.' : 'Kaydedilemedi. Yeniden dene.');
    });
  }
}
const yer = (kisi, id) => `users/${kisi.uid}/medicines/${id}`;
const ozel = id => `users/${durum.ben.uid}/private/${id}`;
/** Ekran için eklenen varsayılanlar da yazılır; tanınmayan alanlar olduğu gibi kalır. */
const metin = o => JSON.stringify(o);

export function alarmYaz(key, a) {
  if (a.once) a.end = a.start; // Eski sürümler de yalnız bir kez çalsın.
  new Yazi().koy(ozel('a_' + key), {d: metin(a), u: an(durum.alarmlar.get(key)?.u), x: false}).bitir();
}
/** Birkaç alarmı birden değiştirir; gruptaki her alarm kendi saatinde ayrı çalar. */
export function alarmlariDegistir(kayitlar, degistir) {
  const y = new Yazi();
  for (const k of kayitlar) y.koy(ozel('a_' + k.key), {d: metin(degistir({...k.a})), u: an(k.u), x: false});
  y.bitir();
}
export function alarmSil(key) {
  new Yazi().koy(ozel('a_' + key), {d: '', u: an(durum.alarmlar.get(key)?.u), x: true}).bitir();
}
/** Çalan normal alarmı bütün cihazlarda susturur. */
export function alarmKapat(key, at) {
  const y = new Yazi(), k = durum.alarmlar.get(key);
  y.koy(ozel('r_' + key), {d: metin({at, until: 0}), u: Date.now(), x: false});
  if (k?.a.once) y.koy(ozel('a_' + key), {d: '', u: an(k.u), x: true});
  y.bitir();
}

/** Çalan normal alarmı bütün cihazlarda susturur; telefon da bilgisayar da `until` anında yeniden hatırlatır. */
export function alarmErtele(key, at, until) {
  new Yazi().koy(ozel('r_' + key), {d: metin({at, until}), u: Date.now(), x: false}).bitir();
}

export function notYaz(key, n) {
  new Yazi().koy(ozel('n_' + key), {d: metin(n), u: an(durum.notlar.get(key)?.u), x: false}).bitir();
}
export function notSil(key) {
  new Yazi().koy(ozel('n_' + key), {d: '', u: an(durum.notlar.get(key)?.u), x: true}).bitir();
}

const ilacAlanlari = (k, a) => ({d: metin({...a, dose: M.dozMetni(a)}), u: an(k?.u), x: false});
const adetAlanlari = (k, adet) => ({q: metin(adet), v: an(k?.v)});

/** İlacı kaydeder; gruptaysa zamanlaması bütün gruba uygulanır. @param adet değişmediyse null */
export function ilacYaz(kisi, key, a, adet) {
  const y = new Yazi(), eski = kisi.ilaclar.get(key);
  if (a.asNeeded) a.end = '2000-01-01'; // Eski sürümler hatırlatmasın.
  y.koy(yer(kisi, 'm_' + key), {...ilacAlanlari(eski, a), ...(adet || !eski ? adetAlanlari(eski, adet || M.yeniAdet()) : null)});
  if (a.group && !a.asNeeded) {
    for (const k of kisi.ilaclar.values()) {
      if (k.key === key || k.a.group !== a.group || k.a.asNeeded) continue;
      y.koy(yer(kisi, 'm_' + k.key), ilacAlanlari(k, {...M.zamaniKopyala(k.a, a), enabled: true}));
    }
  }
  y.bitir();
}
export function ilaclariDegistir(kisi, kayitlar, degistir) {
  const y = new Yazi();
  for (const k of kayitlar) y.koy(yer(kisi, 'm_' + k.key), ilacAlanlari(k, degistir({...k.a})));
  y.bitir();
}
export function ilacAcKapa(kisi, kayitlar, acik) {
  const y = new Yazi();
  for (const k of kayitlar) {
    y.koy(yer(kisi, 'm_' + k.key), ilacAlanlari(k, {...k.a, enabled: acik}));
    if (acik) continue;
    for (const [id, d] of kisi.dozlar) {
      if (!d.silindi && d.key === k.key && d.status === M.BEKLIYOR) dozKoy(y, kisi, id, {...d, status: M.ALINMADI, until: 0, skip: true});
    }
  }
  y.bitir();
}
export function ilacSil(kisi, key) {
  new Yazi().koy(yer(kisi, 'm_' + key), {d: '', u: an(kisi.ilaclar.get(key)?.u), x: true}).bitir();
}
export function adetYaz(kisi, key, adet) {
  new Yazi().koy(yer(kisi, 'm_' + key), adetAlanlari(kisi.ilaclar.get(key), adet)).bitir();
}

function dozKoy(y, kisi, id, {u, silindi, ...d}) {
  y.koy(yer(kisi, id), {d: metin(d), u: an(u), x: false});
}
/** @param dozlar [{key, at, …}]; aynı ilacın birden çok dozu olabilir */
export function dozCevapla(kisi, dozlar, alindi, alindigiAn = Date.now()) {
  const y = new Yazi(), adetler = new Map();
  for (const istek of dozlar) {
    const id = M.dozId(istek.key, istek.at), k = kisi.ilaclar.get(istek.key);
    const kayit = kisi.dozlar.get(id);
    const doz = kayit && !kayit.silindi ? kayit : {u: kayit?.u, key: istek.key, name: k?.a.label || istek.name || '', at: istek.at, status: M.BEKLIYOR, takenAt: 0, used: 0, until: 0};
    const s = M.isaretle(doz, k?.a, adetler.get(istek.key) || k?.adet || M.yeniAdet(), alindi, alindigiAn);
    dozKoy(y, kisi, id, s.doz);
    if (k) adetler.set(istek.key, s.adet);
  }
  for (const [key, adet] of adetler) {
    const k = kisi.ilaclar.get(key);
    if (metin(adet) !== metin(k.adet)) y.koy(yer(kisi, 'm_' + key), adetAlanlari(k, adet));
  }
  y.bitir();
}

/** Dozu, seçilen anda alınmış olarak yazar. */
export function dozSaati(kisi, doz, alindigiAn) {
  const id = M.dozId(doz.key, doz.at), k = kisi.ilaclar.get(doz.key), kayit = kisi.dozlar.get(id);
  const eski = kayit && !kayit.silindi ? kayit : {u: kayit?.u, key: doz.key, name: k?.a.label || doz.name || '', at: doz.at, status: M.BEKLIYOR, takenAt: 0, used: 0, until: 0};
  const s = M.isaretle(eski, k?.a, k?.adet || M.yeniAdet(), true, alindigiAn), y = new Yazi();
  dozKoy(y, kisi, id, s.doz);
  if (k) {
    // Eski bir doz düzeltildiyse son alınma saati geriye gitmesin, yanlış basılan an da kalmasın.
    const lastTaken = [...kisi.dozlar].reduce((en, [i, d]) => d.key === doz.key && i !== id && !d.silindi && d.status === M.ALINDI ? Math.max(en, d.takenAt || 0) : en, alindigiAn);
    const adet = {...s.adet, lastTaken};
    if (metin(adet) !== metin(k.adet)) y.koy(yer(kisi, 'm_' + doz.key), adetAlanlari(k, adet));
  }
  y.bitir();
}

/** Cevaplanmamış dozları `until` anına erteler. @param dozlar [{key, at}] */
export function dozErtele(kisi, dozlar, until) {
  const y = new Yazi();
  for (const {key, at} of dozlar) {
    const id = M.dozId(key, at), kayit = kisi.dozlar.get(id);
    const doz = kayit && !kayit.silindi ? kayit : {u: kayit?.u, key, name: kisi.ilaclar.get(key)?.a.label || '', at, status: M.BEKLIYOR, takenAt: 0, used: 0};
    if (doz.status === M.BEKLIYOR) dozKoy(y, kisi, id, {...doz, until});
  }
  y.bitir();
}

/** @param yer_ KAYITLAR'daki yeri: sorular, uykular, asilar, degerler, takipler */
const kayitKimligi = (yer_, key) => KAYITLAR.find(([, y]) => y === yer_)[0] + key;
export function kayitYaz(kisi, yer_, key, o) {
  kayitlariYaz(kisi, yer_, [[key, o]]);
}
export function kayitlariYaz(kisi, yer_, hepsi) {
  const y = new Yazi();
  for (const [key, o] of hepsi) y.koy(yer(kisi, kayitKimligi(yer_, key)), {d: metin(o), u: an(kisi[yer_].get(key)?.u), x: false});
  y.bitir();
}
export function kayitSil(kisi, yer_, key) {
  new Yazi().koy(yer(kisi, kayitKimligi(yer_, key)), {d: '', u: an(kisi[yer_].get(key)?.u), x: true}).bitir();
}

// Onay (Consent.java): private/s_onay. Öbür cihazda verildiyse burada sorulmaz.

/** Gizlilik metninin kapsamı genişlerse artar; artınca yeniden sorulur. */
const ONAY = 1;
/** Onay verildiği an; bu hesap için verilmediyse 0. */
export const onayAni = () => durum.onay?.version >= ONAY && durum.onay.uid === durum.ben?.uid ? durum.onay.at || 0 : 0;
export function onayVer(at = Date.now()) {
  new Yazi().koy(ozel('s_onay'), {d: metin({version: ONAY, uid: durum.ben.uid, at}), u: an(durum.onayU), x: false}).bitir();
}
/** Hesap açılmadan önce işaretlenen kutu, oturum açılınca hesaba yazılır. */
function isaretliOnay() {
  const {uid, at} = JSON.parse(localStorage.getItem('onay.isaretli') || '{}');
  if (uid !== durum.ben.uid) return;
  localStorage.removeItem('onay.isaretli');
  if (!onayAni()) onayVer(at);
}
/** Yazılana kadar bekler: ardından oturum kapanır. */
export async function onayiGeriAl() {
  new Yazi().koy(ozel('s_onay'), {d: metin({version: 0, uid: durum.ben.uid}), u: an(durum.onayU), x: false}).bitir();
  await Promise.race([waitForPendingWrites(db), new Promise(r => setTimeout(r, 5000))]);
}

// Hata bildirimleri (Bug.java): e_ yakınlara da görünür, s_e_ yalnız sahibine.

/** @param dosya ekran görüntüsü, yoksa boş */
export async function hataYaz(o, gizli, kaynak) {
  const uid = durum.ben.uid, photos = kaynak ? [await resimEkle(uid, gizli ? 'notePhotos' : 'medicinePhotos', kaynak, 1600)] : [], key = yeniKey();
  new Yazi().koy(gizli ? ozel('s_e_' + key) : yer(durum.ben, 'e_' + key), {d: metin({...o, at: Date.now(), alarms: '', photos}), u: Date.now(), x: false}).bitir();
}
export function hataSil(kisi, x, gizli) {
  new Yazi().koy(gizli ? ozel('s_e_' + x.key) : yer(kisi, 'e_' + x.key), {d: '', u: an(x.u), x: true}).bitir();
}

export function randevuYaz(kisi, key, r) {
  new Yazi().koy(yer(kisi, 'v_' + key), {d: metin(r), u: an(kisi.randevular.get(key)?.u), x: false}).bitir();
}
export function randevuSil(kisi, key) {
  new Yazi().koy(yer(kisi, 'v_' + key), {d: '', u: an(kisi.randevular.get(key)?.u), x: true}).bitir();
}

export function olcumYaz(kisi, key, o) {
  new Yazi().koy(yer(kisi, 'o_' + key), {d: metin(o), u: an(kisi.olcumler.get(key)?.u), x: false}).bitir();
}
export function olcumSil(kisi, key) {
  new Yazi().koy(yer(kisi, 'o_' + key), {d: '', u: an(kisi.olcumler.get(key)?.u), x: true}).bitir();
}
export function suYaz(kisi, gun, o) {
  const u = an(kisi.sular.get(gun)?.u);
  new Yazi().koy(yer(kisi, 'i_' + gun), {d: metin(o), u, x: false}).bitir();
  kisi.sular.set(gun, {...kisi.sular.get(gun), o, u}); // Art arda basınca sonraki bardak bunun üstüne sayılsın.
}
export function belirtiYaz(kisi, key, o) {
  new Yazi().koy(yer(kisi, 'b_' + key), {d: metin(o), u: an(kisi.belirtiler.get(key)?.u), x: false}).bitir();
}
export function belirtiSil(kisi, key) {
  new Yazi().koy(yer(kisi, 'b_' + key), {d: '', u: an(kisi.belirtiler.get(key)?.u), x: true}).bitir();
}
export function belgeYaz(kisi, key, o) {
  new Yazi().koy(yer(kisi, 't_' + key), {d: metin(o), u: an(kisi.belgeler.get(key)?.u), x: false}).bitir();
}
/** Resimleri durur ki "Geri al" çalışsın. */
export function belgeSil(kisi, key) {
  new Yazi().koy(yer(kisi, 't_' + key), {d: '', u: an(kisi.belgeler.get(key)?.u), x: true}).bitir();
}
export function planYaz(kisi, plan) {
  new Yazi().koy(yer(kisi, 'h_plan'), {d: metin(plan), u: an(kisi.planU), x: false}).bitir();
}
export function kartYaz(kart) {
  new Yazi().koy(ozel('s_kart'), {d: metin(kart), u: an(durum.kartU), x: false}).bitir();
}

/** @param uid kendi adım için boş */
export function adKoy(uid, ad) {
  const adlar = {...durum.adlar};
  if (ad) adlar[uid] = ad;
  else delete adlar[uid];
  new Yazi().koy(ozel('s_names'), {d: metin(adlar), u: Date.now(), x: false}).bitir();
  if (!uid && ad) profilYaz(ad, durum.gorenler).catch(e => dinleHata(e));
}

function profilYaz(ad, gorenler) {
  return setDoc(doc(db, 'users', durum.ben.uid), {email: durum.ben.email, name: ad.slice(0, 100), helpers: gorenler});
}
export const gorenleriYaz = gorenler => profilYaz(durum.ben.ad, gorenler);

// Kodla kişi ekleme: "codes/{kod}" (BICIM.md 3.8). Sıraya girmesin, sonucu hemen bilinsin diye SDK ile yazılmaz.

const KOD_SURESI = 10 * M.DAKIKA, ACIK_KOD = 'davet.kod';
const kodIstegi = async writes => istek(await auth.currentUser.getIdToken(), ':commit', {writes});

/** Eski kodu kapatıp yenisini açar. */
export async function kodAc() {
  await kodKapat();
  for (let i = 0; i < 4; i++) {
    const kod = String(crypto.getRandomValues(new Uint32Array(1))[0] % 1_000_000).padStart(6, '0');
    try {
      await kodIstegi([{update: {name: `${KOK}/codes/${kod}`, fields: {owner: metinAlani(durum.ben.uid), name: metinAlani(durum.ben.ad.slice(0, 100))}},
        currentDocument: {exists: false}, updateTransforms: [{fieldPath: 'at', setToServerValue: 'REQUEST_TIME'}]}]);
      localStorage.setItem(ACIK_KOD, kod);
      return {kod, son: Date.now() + KOD_SURESI};
    } catch (e) {
      if (e.durum !== 403 && e.durum !== 409) throw e; // Bu kod başkasında açık olabilir: bir başkası denenir.
    }
  }
  throw Object.assign(new Error('Kod açılamadı'), {hazirDegil: true});
}

/** Açık kod kalmışsa siler; açılışta da çağrılır. */
export async function kodKapat() {
  const kod = localStorage.getItem(ACIK_KOD);
  if (!kod) return;
  try {
    await kodIstegi([{delete: `${KOK}/codes/${kod}`}]);
  } catch (e) {
    if (e.durum !== 403 && e.durum !== 404) throw e; // Zaten yok.
  }
  if (localStorage.getItem(ACIK_KOD) === kod) localStorage.removeItem(ACIK_KOD);
}

/** Kodun belgesi: owner, name ve biri yazdıysa guest, guestName, guestEmail. */
export async function kodaBak(kod) {
  const {fields} = await istek(await auth.currentUser.getIdToken(), '/codes/' + kod);
  return Object.fromEntries(Object.entries(fields).map(([a, v]) => [a, v.stringValue]));
}

/** @return kod geçersizse null */
export async function kodaKatil(kod) {
  try {
    await kodIstegi([{update: {name: `${KOK}/codes/${kod}`, fields: {guest: metinAlani(durum.ben.uid), guestName: metinAlani(durum.ben.ad.slice(0, 100)), guestEmail: metinAlani(auth.currentUser.email)}},
      updateMask: {fieldPaths: ['guest', 'guestName', 'guestEmail']}, currentDocument: {exists: true}}]);
    return await kodaBak(kod);
  } catch (e) {
    if ([400, 403, 404].includes(e.durum)) return null;
    throw e;
  }
}

// Resimler ve ses kayıtları

const adresler = new Map();
const TURLER = {jpg: 'image/jpeg', png: 'image/png', m4a: 'audio/mp4'};
/** @param klasor "medicinePhotos" ya da "notePhotos" @return blob adresi, dosya henüz bulutta değilse null */
export function dosya(uid, klasor, ad) {
  if (!ad || !M.guvenliDosya(ad)) return Promise.resolve(null);
  const yol = `users/${uid}/${klasor}/${ad}`;
  if (!adresler.has(yol)) {
    adresler.set(yol, (async () => {
      const ref = doc(db, yol);
      const s = await getDocFromCache(ref).catch(() => getDoc(ref));
      const b = s.data()?.b;
      if (!b) throw new Error('yok');
      return URL.createObjectURL(new Blob([b.toUint8Array()], {type: TURLER[ad.split('.').pop()]}));
    })().catch(() => {
      setTimeout(() => adresler.delete(yol), 30_000); // Telefon az sonra yükleyebilir.
      return null;
    }));
  }
  return adresler.get(yol);
}

/** Resmi küçültüp buluta koyar. @param enBuyuk uzun kenarı; yazı okunacaksa 1600 @return dosya adı */
export async function resimEkle(uid, klasor, kaynak, enBuyuk = klasor === 'notePhotos' ? 1600 : 1024) {
  const resim = await createImageBitmap(kaynak);
  let veri;
  do {
    const oran = Math.min(1, enBuyuk / Math.max(resim.width, resim.height));
    const tuval = new OffscreenCanvas(Math.max(1, Math.round(resim.width * oran)), Math.max(1, Math.round(resim.height * oran)));
    const c = tuval.getContext('2d');
    c.fillStyle = '#FFF'; // JPEG saydamlık bilmez.
    c.fillRect(0, 0, tuval.width, tuval.height);
    c.drawImage(resim, 0, 0, tuval.width, tuval.height);
    veri = await tuval.convertToBlob({type: 'image/jpeg', quality: 0.9});
    enBuyuk = Math.round(enBuyuk * 0.75);
  } while (veri.size > 700_000 && enBuyuk > 200);
  const ad = `${Date.now()}_${crypto.randomUUID().slice(0, 8)}.jpg`, yol = `users/${uid}/${klasor}/${ad}`;
  new Yazi().koy(yol, {b: Bytes.fromUint8Array(new Uint8Array(await veri.arrayBuffer()))}).bitir();
  adresler.set(yol, Promise.resolve(URL.createObjectURL(veri)));
  return ad;
}

// Hesap

export async function girisYap(email, parola) {
  await signInWithEmailAndPassword(auth, email, parola);
}
/** Yalnız onay kutusu işaretliyken çağrılır. */
export async function uyeOl(ad, email, parola) {
  const {user} = await createUserWithEmailAndPassword(auth, email, parola);
  localStorage.setItem('onay.isaretli', JSON.stringify({uid: user.uid, at: Date.now()}));
  await updateProfile(user, {displayName: ad});
  await sendEmailVerification(user);
}
export const googleGiris = (idToken, accessToken) => signInWithCredential(auth, GoogleAuthProvider.credential(idToken, accessToken));
export const parolaYenile = email => sendPasswordResetEmail(auth, email);
export const postaGonder = () => sendEmailVerification(auth.currentUser);
/** @return adres doğrulandıysa true; oturum o zaman açılır */
export async function dogrulandiMi() {
  await auth.currentUser.reload();
  if (!auth.currentUser.emailVerified) return false;
  await auth.currentUser.getIdToken(true); // Kurallar kimlikteki "doğrulandı" bilgisine bakar.
  oturumDegisti(auth.currentUser);
  return true;
}
/** Çıkar ve bu bilgisayardaki kopyayı siler. */
export async function cik() {
  silmeKapat();
  durdur();
  await signOut(auth);
  await terminate(db);
  await clearIndexedDbPersistence(db).catch(e => console.warn(e));
}

/** Sunucu, girişin üstünden bu kadar geçince hesap silmez (sınır 5 dakika). */
const TAZE = 4 * 60_000;
/** @return hesap silinebilecek kadar yeni giriş yapılmışsa true */
export async function girisTaze() {
  const k = await auth.currentUser.getIdTokenResult(true);
  return Date.parse(k.issuedAtTime) - Date.parse(k.authTime) <= TAZE;
}

const KOK = `projects/${app.options.projectId}/databases/(default)/documents`;
/** @param govde yoksa yalnızca okunur */
async function istek(anahtar, yol, govde) {
  const y = await fetch(`${deneme ? 'http://127.0.0.1:8085' : 'https://firestore.googleapis.com'}/v1/${KOK}${yol}`,
    {method: govde ? 'POST' : 'GET', headers: {Authorization: 'Bearer ' + anahtar, 'Content-Type': 'application/json'}, body: govde && JSON.stringify(govde)});
  if (!y.ok) throw Object.assign(new Error(`Firestore ${y.status} ${await y.text()}`), {durum: y.status});
  return y.json();
}
/**
 * Hesabın buluttaki bütün belgelerini siler. Resimler inmesin diye yalnız belge adları istenir; SDK bunu yapamaz.
 * Yarıda kalırsa silme isteği yerinde dursun: "private" en son, istek de onun içinde adıyla en sonda.
 */
async function belgeleriSil(anahtar, uid) {
  for (const collectionId of ['notePhotos', 'medicines', 'medicinePhotos', 'private']) {
    if (collectionId === 'private') await istek(anahtar, ':commit', {writes: [{delete: `${KOK}/users/${uid}`}]});
    for (;;) {
      const s = await istek(anahtar, `/users/${uid}:runQuery`, {structuredQuery: {from: [{collectionId}], select: {fields: [{fieldPath: '__name__'}]}, limit: 300}});
      const writes = s.filter(x => x.document).map(x => ({delete: x.document.name}));
      if (!writes.length) break;
      await istek(anahtar, ':commit', {writes});
    }
  }
}
/** Hesabı, buluttaki bütün kayıtları ve bu bilgisayardaki kopyayı siler. Başarılı olsun olmasın ardından sayfa yenilenmeli. */
export async function hesabiSil() {
  const u = auth.currentUser, anahtar = await u.getIdToken();
  silmeKapat();
  durdur(); // Silinen profil yeniden yazılmasın.
  await terminate(db);
  // Önce kayıtlar: yarıda kalırsa hesap durur, silme yeniden denenebilir.
  await belgeleriSil(anahtar, u.uid);
  await deleteUser(u);
  await belgeleriSil(anahtar, u.uid).catch(e => console.warn(e)); // Öbür cihaz tam o arada yazmış olabilir.
  await clearIndexedDbPersistence(db).catch(e => console.warn(e));
}

export function hataMetni(e) {
  if (e instanceof TypeError || e?.code === 'unavailable') return 'İnternete ulaşılamadı. Bağlantını kontrol edip yeniden dene.'; // fetch ve Firestore
  return {
    'auth/network-request-failed': 'İnternete ulaşılamadı. Bağlantını kontrol edip yeniden dene.',
    'auth/email-already-in-use': 'Bu adresle zaten bir hesap var. Giriş yapmayı ya da Google ile girmeyi dene.',
    'auth/invalid-credential': 'E-posta ya da parola yanlış.',
    'auth/wrong-password': 'E-posta ya da parola yanlış.',
    'auth/user-not-found': 'E-posta ya da parola yanlış.',
    'auth/weak-password': 'Parola en az 6 karakter olmalı.',
    'auth/invalid-email': 'E-posta adresi geçersiz.',
    'auth/too-many-requests': 'Çok fazla deneme yapıldı. Biraz bekleyip yeniden dene.',
    'auth/user-disabled': 'Bu hesap kapatılmış.',
    'auth/admin-restricted-operation': 'Yeni üyelik kapalı.',
  }[e?.code] || 'Sunucu isteği kabul etmedi. Daha sonra yeniden dene.';
}
