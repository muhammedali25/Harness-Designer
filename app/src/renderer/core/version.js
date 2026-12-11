/* Harness Designer - sürüm bilgisi (tek kaynak).
 * package.json ile senkron tutulur; arayüz rozeti ve PDF antedi buradan okur.
 */
(function () {
  const APP_VERSION = '3.0.0';
  const DISPLAY_VERSION = APP_VERSION;
  const APP_NAME = 'EHSİM Harness Designer';
  const SCHEMA_VERSION = 2;

  window.HVersion = {
    APP_VERSION,
    DISPLAY_VERSION,
    APP_NAME,
    SCHEMA_VERSION,
    full: () => `${APP_NAME} v${DISPLAY_VERSION}`
  };
})();
