/* Tüm test paketlerini sırayla çalıştırır: node tests/run-all.js */
const { execFileSync } = require('child_process');
const path = require('path');

const suites = ['model-test.js', 'numbering-test.js', 'face-test.js', 'assembly-test.js', 'engineering-test.js', 'teststd-test.js', 'group-test.js', 'cables-test.js', 'wiring-test.js', 'pdf-test.js', 'meta-test.js', 'split-test.js', 'twist-test.js', 'readycable-test.js', 'stockno-test.js', 'symbols-test.js', 'viewsearch-test.js', 'layout-test.js', 'elecdrc-test.js', 'wirerules-test.js', 'cirris-test.js', 'blockasm-test.js', 'cutlength-test.js', 'connection-trace-test.js', 'cavity-mass-test.js', 'formboard-test.js', 'diffproject-test.js', 'exportgate-test.js', 'massui-test.js',
  'pinprop-test.js', 'library-test.js', 'cirrisbeta-test.js', 'autosave-test.js',
  'diffui-test.js',
  /* v2.14.0 — kütüphane verisi ve kanvas düzenleme */
  'libdata-connectors-test.js', 'libdata-contacts-test.js', 'libdata-cables-test.js',
  'libdata-inserts-test.js', 'libdata-backshells-test.js',
  'connectorfit-test.js', 'canvasedit-test.js', 'undefpart-test.js',
  /* v2.14.0 — menü birleştirme, sayfa menüsü ve kısayollar */
  'menubridge-test.js',
  /* v2.15.0 — ortogonal kablo güzergâhı ve ara noktalar */
  'wireroute-test.js',
  /* Arayüz metinleri. Paketler vardı ama bu listeye hiç eklenmemişti, yani
     `npm test` onları hiç koşmuyordu — 121 sınama sessizce boştaydı. */
  'i18n-test.js', 'i18n-diagram-test.js',
  /* Sunucu API'si ve yetki kuralları. Aynı sebeple boştaydı; en sona konur
     çünkü tek gerçek portu (8137) tutan ve diske veritabanı yazan paket
     budur. */
  'workflow-regression-test.js', 'library-xml-test.js', 'project-file-test.js', 'audit-regression-test.js', 'catalog-validation-test.js', 'bom-pn-test.js', 'connector-picker-test.js', 'drc-connectivity-test.js', 'drc-engineering-test.js', 'drc-config-test.js',
  'assembly-impact-test.js', 'bench-test.js', 'part-detail-motion-test.js', 'alpha-integration-test.js', 'upgrade-test.js', 'sunucu-test.js'];
let failed = 0;

suites.forEach((s) => {
  process.stdout.write('\n=========== ' + s + ' ===========\n');
  try {
    execFileSync(process.execPath, [path.join(__dirname, s)], { stdio: 'inherit' });
  } catch (e) {
    failed++;
  }
});

process.stdout.write('\n' + (failed ? '❌ ' + failed + ' pakette hata var\n' : '✅ Tüm test paketleri geçti\n'));
process.exit(failed ? 1 : 0);
