/* Harness Designer - Açık / Koyu tema yönetimi
 *
 * Tema, <html> üzerindeki data-theme özniteliğiyle uygulanır; renkler
 * styles/theme.css içindeki CSS değişkenlerinden gelir.
 *
 * ÖNEMLİ: Teknik çizim yüzeyleri (montaj çizimi, wiring diagram, konektör yüz
 * diyagramı) ve PDF çıktısı her zaman baskıya uygun beyaz zeminde kalır.
 * Koyu tema yalnızca uygulama kabuğunu ve blok şema kanvasını etkiler.
 */
(function () {
  const LS_KEY = 'harness_theme_v1';
  const THEMES = ['light', 'dark'];
  let current = 'light';
  const listeners = [];

  function read() {
    try {
      const v = localStorage.getItem(LS_KEY);
      return THEMES.indexOf(v) >= 0 ? v : null;
    } catch (e) { return null; }
  }

  function write(v) {
    try { localStorage.setItem(LS_KEY, v); } catch (e) { /* yoksay */ }
  }

  function systemPreference() {
    try {
      return window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
    } catch (e) { return 'light'; }
  }

  function apply(theme) {
    current = THEMES.indexOf(theme) >= 0 ? theme : 'light';
    document.documentElement.setAttribute('data-theme', current);
    write(current);
    listeners.forEach((fn) => { try { fn(current); } catch (e) { /* yoksay */ } });
  }

  function toggle() {
    apply(current === 'dark' ? 'light' : 'dark');
    return current;
  }

  function get() { return current; }

  function onChange(fn) { listeners.push(fn); }

  function init() {
    apply(read() || systemPreference());
  }

  window.HTheme = { init, apply, toggle, get, onChange, THEMES };
})();
