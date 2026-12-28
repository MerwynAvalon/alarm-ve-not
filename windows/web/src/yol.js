// Ekranlar arası geçiş; ekranlar birbirini çağırabilsin diye uygulama.js'ten ayrı durur.
let gidici = () => {};
export const gitAyarla = f => { gidici = f; };
/** @param sayfa uygulama.js'teki SAYFALAR'dan  @param ne o sayfada açılacak kayıt */
export const git = (sayfa, ne) => gidici(sayfa, ne);
