import qrcode from 'qrcode-generator';

/** Telefon ve bilgisayar uygulamalarının ortak indirme sayfası; adres sürümle değişmez. */
export const INDIR = 'https://merwynavalon.github.io/alarm-ve-not/indir/';

/** Karekodun SVG metni. Karanlık temada da okunsun diye zemini hep beyazdır. */
export function karekod(metin) {
  const k = qrcode(0, 'M');
  k.addData(metin);
  k.make();
  const n = k.getModuleCount(), bosluk = 4;
  let yol = '';
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (k.isDark(y, x)) yol += `M${x + bosluk} ${y + bosluk}h1v1h-1z`;
  const boy = n + 2 * bosluk;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${boy} ${boy}" role="img" aria-label="Karekod" shape-rendering="crispEdges"><rect width="${boy}" height="${boy}" fill="#FFF"/><path d="${yol}" fill="#000"/></svg>`;
}
