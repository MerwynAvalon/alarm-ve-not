// Google girişi: kabuk bu sayfayı bilgisayarın tarayıcısında http://localhost adresinde açar (kabuk/Giris.cs).
// Google, uygulama içindeki tarayıcıda girişe izin vermez.
import {initializeApp} from 'firebase/app';
import {initializeAuth, inMemoryPersistence, browserPopupRedirectResolver, GoogleAuthProvider, signInWithPopup, signOut} from 'firebase/auth';
import {FIREBASE} from './ayar.js';

const auth = initializeAuth(initializeApp(FIREBASE), {persistence: inMemoryPersistence, popupRedirectResolver: browserPopupRedirectResolver});
auth.languageCode = 'tr';
const dugme = document.getElementById('giris'), mesaj = document.getElementById('mesaj');

dugme.addEventListener('click', async () => {
  dugme.disabled = true;
  mesaj.textContent = '';
  try {
    const saglayici = new GoogleAuthProvider();
    saglayici.setCustomParameters({prompt: 'select_account'});
    const sonuc = await signInWithPopup(auth, saglayici);
    const {idToken, accessToken} = GoogleAuthProvider.credentialFromResult(sonuc);
    const y = await fetch('bitti', {method: 'POST', body: JSON.stringify({idToken, accessToken})});
    if (!y.ok) throw new Error('Dosely yanıt vermedi');
    await signOut(auth);
    dugme.hidden = true;
    mesaj.textContent = 'Giriş yapıldı. Bu sekmeyi kapatıp Dosely penceresine dönebilirsin.';
  } catch (e) {
    console.error(e);
    mesaj.textContent = e.code === 'auth/popup-blocked' ? 'Tarayıcı Google penceresini engelledi. İzin verip yeniden dene.'
      : e.code === 'auth/popup-closed-by-user' || e.code === 'auth/cancelled-popup-request' ? 'Giriş tamamlanmadı. Yeniden dene.'
      : e.code === 'auth/network-request-failed' ? 'İnternete ulaşılamadı. Bağlantını kontrol edip yeniden dene.'
      : e.code ? `Giriş yapılamadı (${e.code}).` : 'Giriş Dosely\'ye iletilemedi. Dosely\'de "Google ile giriş yap" düğmesine yeniden bas.';
  } finally {
    dugme.disabled = false;
  }
});
