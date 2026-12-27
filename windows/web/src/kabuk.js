// Windows kabuğuyla (kabuk/*.cs) konuşma. Tarayıcıda denenirken kabuk yoktur.
const webview = globalThis.chrome?.webview;
const dinleyen = new Map();

export const kabukVar = !!webview;
export const gonder = (is, veri = {}) => {
  if (webview) webview.postMessage({is, ...veri});
  else globalThis.kabukDeneme?.({is, ...veri});
};
export const dinle = (is, f) => dinleyen.set(is, f);
export const gelen = m => dinleyen.get(m.is)?.(m);
webview?.addEventListener('message', e => gelen(e.data));
