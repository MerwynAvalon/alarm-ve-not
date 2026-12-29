import {haber} from './arayuz.js';
import {gonder} from './kabuk.js';

/** Haritalar kapalı eczaneleri de gösterdiği için Sağlık Bakanlığı'nın (TİTCK) e-Devlet'teki nöbetçi listesi açılır; il ve ilçe orada seçilir. */
export function eczaneAra() {
  gonder('ac', {adres: 'https://www.turkiye.gov.tr/saglik-titck-nobetci-eczane-sorgulama'});
  haber('e-Devlet sayfası tarayıcıda açılıyor. İlini ve ilçeni seç, şifre gerekmez.');
}
