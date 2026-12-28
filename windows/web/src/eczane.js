import {haber} from './arayuz.js';
import {gonder} from './kabuk.js';

/** Yakındaki nöbetçi eczaneler tarayıcıda, haritada aranır. */
export function eczaneAra() {
  gonder('ac', {adres: 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent('nöbetçi eczane')});
  haber('Harita tarayıcıda açılıyor. Gitmeden önce eczaneyi ara, nöbet değişmiş olabilir.');
}
