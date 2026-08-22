/* Harness Designer - Arayüz simge seti
 *
 * 20×20 kutuda, tek renkli (currentColor) çizgi simgeler. Metin yerine/yanında
 * kullanılarak sekmeler, düğmeler ve denetçi bölümleri gözle taranabilir hale
 * gelir. Emoji yerine SVG kullanılır: her platformda aynı görünür, tema rengini
 * alır ve teknik bir uygulamaya yakışır.
 */
(function () {
  const P = (d, extra) =>
    '<path d="' + d + '"' + (extra || '') + ' />';

  const ICONS = {
    /* --- Sekmeler --- */
    // Blok şema: iki kutu + bağlantı
    diagram: P('M3 5h5v5H3z') + P('M12 10h5v5h-5z') + P('M8 7.5h2a2 2 0 0 1 2 2v3'),
    // Montaj çizimi: demet + dal
    assembly: P('M2 10h6') + P('M8 10c3 0 3-5 6-5h2') + P('M8 10c3 0 3 5 6 5h2') +
      '<circle cx="8" cy="10" r="1.6" fill="currentColor" stroke="none" />',
    // Wiring diagram: satırlar
    wiring: P('M3 6h14') + P('M3 10h14') + P('M3 14h14') +
      '<rect x="2" y="4.6" width="2.8" height="2.8" /><rect x="2" y="8.6" width="2.8" height="2.8" /><rect x="2" y="12.6" width="2.8" height="2.8" />',
    // Konektör yüzü: daire + kaviteler
    faces: '<circle cx="10" cy="10" r="7.5" /><circle cx="10" cy="6.6" r="1.8" />' +
      '<circle cx="7.1" cy="11.4" r="1.8" /><circle cx="12.9" cy="11.4" r="1.8" />',
    // Notlar: sayfa + satırlar
    notes: P('M5 2.5h7l3 3v12H5z') + P('M7.5 9h5') + P('M7.5 12h5') + P('M12 2.5v3h3'),
    // BOM: liste
    bom: P('M7 5h10') + P('M7 10h10') + P('M7 15h10') +
      '<circle cx="4" cy="5" r="1.2" fill="currentColor" stroke="none" />' +
      '<circle cx="4" cy="10" r="1.2" fill="currentColor" stroke="none" />' +
      '<circle cx="4" cy="15" r="1.2" fill="currentColor" stroke="none" />',
    // Test planı: onay
    testplan: P('M4 10.5l4 4 8-9'),
    // Kıvırma çizelgesi: pense ağzı + kontak
    crimp: P('M3 5l6 4.5') + P('M3 15l6-4.5') + P('M9 9.5h3') + P('M9 10.5h3') +
      '<rect x="12" y="7.5" width="5.5" height="5" rx="1" />',

    /* --- Araç çubuğu --- */
    connector: '<rect x="2.5" y="6" width="5" height="8" rx="1" />' +
      '<rect x="7.5" y="7.5" width="4" height="5" />' + P('M11.5 10h6'),
    terminal: '<circle cx="6" cy="10" r="3.4" /><circle cx="6" cy="10" r="1.2" />' + P('M9.4 10h8'),
    node: '<circle cx="7" cy="10" r="2.2" fill="currentColor" stroke="none" />' +
      P('M2 10h5') + P('M9.2 10c3 0 3-4 6-4h2') + P('M9.2 10c3 0 3 4 6 4h2'),
    component: P('M2 10h3') + '<rect x="5" y="7" width="10" height="6" rx="1" />' + P('M15 10h3'),
    undo: P('M8 6L4 10l4 4') + P('M4 10h8a4 4 0 0 1 0 8h-1'),
    redo: P('M12 6l4 4-4 4') + P('M16 10H8a4 4 0 0 0 0 8h1'),
    grid: P('M3 7.5h14') + P('M3 12.5h14') + P('M7.5 3v14') + P('M12.5 3v14'),
    magnet: P('M6 4v6a4 4 0 0 0 8 0V4') + P('M6 4h3v6') + P('M11 4h3v6'),
    library: P('M4 4v12') + P('M8 4v12') + P('M11.5 4.6l4 11.2') +
      P('M2.5 16.5h15'),
    zoomIn: '<circle cx="9" cy="9" r="5.5" />' + P('M13 13l4.5 4.5') + P('M6.8 9h4.4') + P('M9 6.8v4.4'),
    zoomOut: '<circle cx="9" cy="9" r="5.5" />' + P('M13 13l4.5 4.5') + P('M6.8 9h4.4'),
    fit: P('M3 7V3h4') + P('M13 3h4v4') + P('M17 13v4h-4') + P('M7 17H3v-4'),

    /* --- Üst çubuk --- */
    file: P('M5 2.5h7l3 3v12H5z') + P('M12 2.5v3h3'),
    newFile: P('M5 2.5h7l3 3v12H5z') + P('M12 2.5v3h3') + P('M10 9v5') + P('M7.5 11.5h5'),
    open: P('M2.5 15.5V5h5l2 2.5h8v8z') + P('M2.5 15.5l3-6h14l-3 6z'),
    save: P('M3.5 3.5h10l3 3v10h-13z') + P('M6.5 3.5v5h7v-5') + '<rect x="6.5" y="11" width="7" height="5.5" />',
    saveAs: P('M3.5 3.5h9l3 3v6') + P('M6.5 3.5v4h6v-4') + P('M12 17l5-5') + P('M17 12v4h-4'),
    pdf: P('M5 2.5h7l3 3v12H5z') + P('M12 2.5v3h3') + P('M10 8v6') + P('M7.5 11.5L10 14l2.5-2.5'),
    header: '<rect x="2.5" y="4" width="15" height="12" rx="1" />' + P('M2.5 8h15') + P('M11 8v8'),
    sun: '<circle cx="10" cy="10" r="3.6" />' + P('M10 2v2') + P('M10 16v2') + P('M2 10h2') +
      P('M16 10h2') + P('M4.5 4.5l1.5 1.5') + P('M14 14l1.5 1.5') + P('M15.5 4.5L14 6') + P('M6 14l-1.5 1.5'),
    moon: P('M15.5 12.5A6.5 6.5 0 0 1 7.5 4.5a6.5 6.5 0 1 0 8 8z'),
    help: '<circle cx="10" cy="10" r="7.5" />' + P('M7.8 8a2.3 2.3 0 1 1 3 2.2v1.3') +
      '<circle cx="10" cy="14" r="0.9" fill="currentColor" stroke="none" />',

    /* --- Denetçi bölümleri --- */
    id: '<rect x="2.5" y="5" width="15" height="10" rx="1.5" />' + P('M6 9h2.5') + P('M6 12h5') +
      '<circle cx="14" cy="10" r="2" />',
    shell: '<circle cx="10" cy="10" r="7.5" /><circle cx="10" cy="10" r="4.5" />' + P('M10 2.5v3'),
    accessory: '<circle cx="10" cy="10" r="2.6" />' +
      P('M10 3v2.4') + P('M10 14.6V17') + P('M3 10h2.4') + P('M14.6 10H17') +
      P('M5 5l1.7 1.7') + P('M13.3 13.3L15 15') + P('M15 5l-1.7 1.7') + P('M6.7 13.3L5 15'),
    ruler: '<rect x="2" y="6.5" width="16" height="7" rx="1" transform="rotate(-8 10 10)" />' +
      P('M6 7.6v2.2') + P('M9 7.2v3') + P('M12 6.8v2.2') + P('M15 6.4v3'),
    numbering: P('M4 6h1.5v6') + P('M9.5 6h3v3h-3v3h3') + P('M15.5 6h1.5v6'),
    pins: '<circle cx="6" cy="7" r="1.8" /><circle cx="12" cy="7" r="1.8" />' +
      '<circle cx="6" cy="13" r="1.8" /><circle cx="12" cy="13" r="1.8" />',
    wire: P('M2.5 13c4 0 4-6 7.5-6s3.5 6 7.5 6'),
    color: P('M10 2.5c-4 4-6.5 6.6-6.5 9.2a6.5 6.5 0 0 0 13 0c0-2.6-2.5-5.2-6.5-9.2z'),
    note: P('M4 3.5h12v13H4z') + P('M7 7.5h6') + P('M7 10.5h6') + P('M7 13.5h3'),
    bolt: P('M11.5 2.5L5 11h4l-.5 6.5L15 9h-4z'),
    link: P('M8.5 11.5a3 3 0 0 0 4.2 0l2.3-2.3a3 3 0 0 0-4.2-4.2l-1 1') +
      P('M11.5 8.5a3 3 0 0 0-4.2 0L5 10.8a3 3 0 0 0 4.2 4.2l1-1'),
    trash: P('M4 5.5h12') + P('M7 5.5V3.5h6v2') + P('M5.5 5.5l1 11h7l1-11'),
    warn: P('M10 3l7.5 13H2.5z') + P('M10 8v4') + '<circle cx="10" cy="14" r="0.8" fill="currentColor" stroke="none" />',
    // Arama: büyüteç
    search: '<circle cx="8.8" cy="8.8" r="5.6" />' + P('M12.9 12.9l4.3 4.3'),
    // Göz: görünüm anahtarları
    eye: P('M2 10s3-5 8-5 8 5 8 5-3 5-8 5-8-5-8-5z') + '<circle cx="10" cy="10" r="2.4" />',

    /* --- Görünüm anahtarları çubuğu (kanvas sağ alt) ---
     * Her simge, anahtarın KAPATTIĞI/AÇTIĞI bilgiyi tek bakışta anlatmalı;
     * çizgi dili yukarıdaki simgelerle aynı (20×20, 1.5 kalınlık, uçlar yuvarlak). */
    // Net vurgusu: bir iletken üzerinde ilerleyen kırık hat + düğüm noktaları
    net: P('M2.5 14l4-4.5 3.5 3L17 5.5') +
      '<circle cx="2.5" cy="14" r="1.3" fill="currentColor" stroke="none" />' +
      '<circle cx="6.5" cy="9.5" r="1.3" fill="currentColor" stroke="none" />' +
      '<circle cx="10" cy="12.5" r="1.3" fill="currentColor" stroke="none" />',
    // Tanımsız güzergâh: kesik çizgi
    dashed: P('M2 10h3.4') + P('M8.3 10h3.4') + P('M14.6 10H18'),
    // Parça numarası: hedef çemberi (kataloğa "nişan alma")
    partNo: '<circle cx="10" cy="10" r="7.2" /><circle cx="10" cy="10" r="2.6" />' +
      P('M10 1.4v3.2') + P('M10 15.4v3.2') + P('M1.4 10h3.2') + P('M15.4 10h3.2'),
    // Kablo adı: hattın üstünde duran ad kutusu (içinde yazı satırı)
    wireLabel: P('M2 14.5c4 0 4-4.5 8-4.5s4 4.5 8 4.5') +
      '<rect x="5.5" y="3" width="9" height="5.4" rx="1.2" />' + P('M7.6 5.7h4.8'),
    // Kablo numarası: kılavuz çizgisiyle bağlanmış balon (teknik resimdeki
    // konum numarası); içindeki eğik çizgi "sayı" yerine geçer
    balloonNo: '<circle cx="12.8" cy="7.2" r="4.6" />' + P('M11.6 9.2l2.4-4') +
      P('M8.2 7.2H2.5') + P('M2 14.5c4 0 4-3 8-3'),
    // Kaplama: içinden geçen damarları saran makaron / örgü
    covering: '<rect x="2" y="6.5" width="16" height="7" rx="3.5" />' +
      P('M6 6.5v7') + P('M10 6.5v7') + P('M14 6.5v7'),
    // Hedef: karşı ucu gösteren etiket (beşgen bagaj etiketi)
    destination: P('M2.5 5.5h9l5.2 4.5-5.2 4.5h-9z') +
      '<circle cx="6" cy="10" r="1.4" fill="currentColor" stroke="none" />',
    // Eleman kimliği: "#"
    hash: P('M7.4 3L5.8 17') + P('M14 3l-1.6 14') + P('M3.6 7.6h13.2') + P('M2.9 12.4h13.2'),
    // Uyarı: ünlem çemberi (üçgen simge DRC bulgusunun kendisinde kullanılıyor)
    warnCircle: '<circle cx="10" cy="10" r="7.5" />' + P('M10 5.7v5') +
      '<circle cx="10" cy="14" r="0.9" fill="currentColor" stroke="none" />'
  };

  /* Simgeyi SVG dizesi olarak döndürür. */
  function svg(name, cls) {
    const body = ICONS[name];
    if (!body) return '';
    return '<svg class="icn ' + (cls || '') + '" viewBox="0 0 20 20" aria-hidden="true" ' +
      'fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">' +
      body + '</svg>';
  }

  /* Simgeyi bir DOM öğesinin başına ekler. */
  function prepend(el, name) {
    if (!el || !ICONS[name]) return el;
    el.insertAdjacentHTML('afterbegin', svg(name));
    return el;
  }

  window.HIcons = { ICONS, svg, prepend, has: (n) => !!ICONS[n] };
})();
