/* Harness Designer - Konektör / malzeme kütüphanesi
 *
 * Yerleşik kayıtlar + kullanıcının eklediği kayıtlar (localStorage).
 * Bir kayıt seçildiğinde konektöre uygulanan alanlar:
 *   sembol, yüz yerleşimi, cinsiyet, shell bilgileri, varsayılan buşon/backshell,
 *   pin numaralandırma şeması ve tipik pin sayıları.
 */
(function () {
  const LS_KEY = 'harness_connector_library_v2';
  const LS_KEY_V1 = 'harness_connector_library_v1';

  /* faceLayout (tamamı için bkz. HFace.LAYOUTS):
   *   circular | ring | ring-center | dsub | dsub3 | microd | row | grid
   *   header | rj | usb | usbb | usbc | single | coax
   * symbol (tamamı için bkz. HSymbols.SYMBOLS)
   * numbering.scheme: numeric | alphaMil | alphaFull | rowAlpha | custom  */
  const BUILTIN = [
    {
      id: 'd38999-3-plug', name: 'MIL-DTL-38999 Seri III Fiş', family: 'MIL-DTL-38999 III',
      manufacturer: 'Amphenol / ITT Cannon / Souriau', partPattern: 'D38999/26W__ __',
      symbol: 'circular-plug', faceLayout: 'circular', gender: 'pin', mountType: 'plug',
      /* insertFamily: kavite düzeni tablosunun anahtarı (bkz. data/inserts.js).
       * D38999 Seri I–IV MIL-STD-1560 düzenlerini kullanır; bu, şartnamenin
       * kendi tanımıdır. Diğer dairesel aileler (26482 -> MIL-STD-1669,
       * 5015 -> MIL-STD-1651) BAŞKA düzen tablolarına dayandığı için onlara
       * bilerek yazılmamıştır. */
      insertFamily: '38999',
      shell: { present: true, style: 'MIL-DTL-38999 Seri III', material: 'Alüminyum', finish: 'Kadmiyum/Nikel (W)', keying: 'N', groundable: true },
      numbering: { scheme: 'alphaMil', order: 'ring-cw' },
      defaultBoot: 'straight', defaultBackshell: 'emi-band',
      commonPinCounts: [3, 6, 8, 10, 13, 19, 26, 37, 55, 66, 128],
      note: 'Askeri dairesel, bayonet kilitli, EMI/RFI korumalı'
    },
    {
      id: 'd38999-3-recep', name: 'MIL-DTL-38999 Seri III Priz', family: 'MIL-DTL-38999 III',
      manufacturer: 'Amphenol / ITT Cannon / Souriau', partPattern: 'D38999/24W__ __',
      symbol: 'circular-receptacle', faceLayout: 'circular', gender: 'socket', mountType: 'receptacle',
      insertFamily: '38999',
      shell: { present: true, style: 'MIL-DTL-38999 Seri III', material: 'Alüminyum', finish: 'Kadmiyum/Nikel (W)', keying: 'N', groundable: true },
      numbering: { scheme: 'alphaMil', order: 'ring-ccw' },
      defaultBoot: 'none', defaultBackshell: 'none',
      commonPinCounts: [3, 6, 8, 10, 13, 19, 26, 37, 55, 66, 128],
      note: 'Panel montaj, kare flanş'
    },
    {
      id: 'd38999-1-plug', name: 'MIL-DTL-38999 Seri I Fiş', family: 'MIL-DTL-38999 I',
      manufacturer: 'Amphenol / Glenair', partPattern: 'D38999/20W__ __',
      symbol: 'circular-plug', faceLayout: 'circular', gender: 'pin', mountType: 'plug',
      insertFamily: '38999',
      shell: { present: true, style: 'MIL-DTL-38999 Seri I', material: 'Alüminyum', finish: 'Kadmiyum (W)', keying: 'N', groundable: true },
      numbering: { scheme: 'alphaMil', order: 'ring-cw' },
      defaultBoot: 'straight', defaultBackshell: 'straight',
      commonPinCounts: [3, 6, 10, 19, 26, 37], note: 'Vidalı kilit'
    },
    {
      id: 'm26482-plug', name: 'MIL-DTL-26482 Seri 2 Fiş', family: 'MIL-DTL-26482',
      manufacturer: 'Amphenol / Souriau', partPattern: 'MS3476L__-__',
      symbol: 'circular-plug', faceLayout: 'circular', gender: 'pin', mountType: 'plug',
      shell: { present: true, style: 'MIL-DTL-26482', material: 'Alüminyum', finish: 'Kadmiyum', keying: 'N', groundable: true },
      numbering: { scheme: 'alphaMil', order: 'ring-cw' },
      defaultBoot: 'straight', defaultBackshell: 'straight',
      commonPinCounts: [3, 6, 10, 14, 19, 26, 37], note: 'Bayonet kilitli'
    },
    {
      id: 'm5015-plug', name: 'MIL-DTL-5015 Fiş', family: 'MIL-DTL-5015',
      manufacturer: 'Amphenol', partPattern: 'MS3106__-__',
      symbol: 'circular-plug', faceLayout: 'circular', gender: 'pin', mountType: 'plug',
      shell: { present: true, style: 'MIL-DTL-5015', material: 'Alüminyum', finish: 'Olive Drab', keying: 'N', groundable: true },
      numbering: { scheme: 'alphaMil', order: 'ring-cw' },
      defaultBoot: 'angle90', defaultBackshell: 'strain-relief',
      commonPinCounts: [3, 4, 6, 10, 14, 19, 32, 37], note: 'Ağır hizmet, vida kilitli'
    },
    {
      id: 'glenair-mm-plug', name: 'Glenair Serisi 80 Mighty Mouse Fiş', family: 'Mighty Mouse',
      manufacturer: 'Glenair', partPattern: '801-007-__',
      symbol: 'circular-plug', faceLayout: 'circular', gender: 'pin', mountType: 'plug',
      shell: { present: true, style: 'Mighty Mouse', material: 'Alüminyum', finish: 'Siyah Zn-Ni', keying: 'N', groundable: true },
      numbering: { scheme: 'numeric', order: 'ring-cw' },
      defaultBoot: 'straight', defaultBackshell: 'emi-shrink',
      commonPinCounts: [2, 3, 4, 6, 7, 9, 12, 19], note: 'Minyatür dairesel, hafif'
    },
    {
      id: 'glenair-mm-recep', name: 'Glenair Serisi 80 Mighty Mouse Priz', family: 'Mighty Mouse',
      manufacturer: 'Glenair', partPattern: '801-001-__',
      symbol: 'circular-receptacle', faceLayout: 'circular', gender: 'socket', mountType: 'receptacle',
      shell: { present: true, style: 'Mighty Mouse', material: 'Alüminyum', finish: 'Siyah Zn-Ni', keying: 'N', groundable: true },
      numbering: { scheme: 'numeric', order: 'ring-ccw' },
      defaultBoot: 'none', defaultBackshell: 'none',
      commonPinCounts: [2, 3, 4, 6, 7, 9, 12, 19], note: ''
    },
    {
      id: 'souriau-8sta', name: 'Souriau 8STA Serisi', family: '8STA',
      manufacturer: 'Souriau (Eaton)', partPattern: '8STA6__-__',
      symbol: 'circular-plug', faceLayout: 'circular', gender: 'pin', mountType: 'plug',
      shell: { present: true, style: '8STA', material: 'Kompozit', finish: 'Siyah', keying: 'N', groundable: true },
      numbering: { scheme: 'alphaMil', order: 'ring-cw' },
      defaultBoot: 'straight', defaultBackshell: 'straight',
      commonPinCounts: [3, 6, 10, 19, 26], note: 'Hafif dairesel, kompozit gövde'
    },
    {
      id: 'amphenol-2m', name: 'Amphenol 2M Minyatür Dairesel', family: '2M',
      manufacturer: 'Amphenol', partPattern: '2M801-__',
      symbol: 'circular-plug', faceLayout: 'circular', gender: 'pin', mountType: 'plug',
      shell: { present: true, style: '2M', material: 'Alüminyum', finish: 'Nikel', keying: 'N', groundable: true },
      numbering: { scheme: 'numeric', order: 'ring-cw' },
      defaultBoot: 'straight', defaultBackshell: 'straight',
      commonPinCounts: [2, 3, 4, 6, 7, 10, 13, 19], note: ''
    },
    {
      id: 'dsub-9', name: 'D-Sub 9 Pin (DE-9)', family: 'D-Sub',
      manufacturer: 'Amphenol / Harwin / Positronic', partPattern: 'DE-9',
      symbol: 'dsub', faceLayout: 'dsub', gender: 'pin', mountType: 'plug',
      shell: { present: true, style: 'D-Sub metal kabuk', material: 'Çelik', finish: 'Nikel', keying: 'D-shape', groundable: true },
      numbering: { scheme: 'numeric', order: 'row' },
      defaultBoot: 'molded', defaultBackshell: 'straight',
      commonPinCounts: [9], fixedPinCount: 9, note: '2 sıra (5+4)'
    },
    {
      id: 'dsub-15', name: 'D-Sub 15 Pin (DA-15)', family: 'D-Sub',
      manufacturer: 'Amphenol / Harwin / Positronic', partPattern: 'DA-15',
      symbol: 'dsub', faceLayout: 'dsub', gender: 'pin', mountType: 'plug',
      shell: { present: true, style: 'D-Sub metal kabuk', material: 'Çelik', finish: 'Nikel', keying: 'D-shape', groundable: true },
      numbering: { scheme: 'numeric', order: 'row' },
      defaultBoot: 'molded', defaultBackshell: 'straight',
      commonPinCounts: [15], fixedPinCount: 15, note: '2 sıra (8+7)'
    },
    {
      id: 'dsub-25', name: 'D-Sub 25 Pin (DB-25)', family: 'D-Sub',
      manufacturer: 'Amphenol / Positronic', partPattern: 'DB-25',
      symbol: 'dsub', faceLayout: 'dsub', gender: 'socket', mountType: 'plug',
      shell: { present: true, style: 'D-Sub metal kabuk', material: 'Çelik', finish: 'Nikel', keying: 'D-shape', groundable: true },
      numbering: { scheme: 'numeric', order: 'row' },
      defaultBoot: 'molded', defaultBackshell: 'straight',
      commonPinCounts: [25], fixedPinCount: 25, note: '2 sıra (13+12)'
    },
    {
      id: 'dsub-37', name: 'D-Sub 37 Pin (DC-37)', family: 'D-Sub',
      manufacturer: 'Amphenol / Positronic', partPattern: 'DC-37',
      symbol: 'dsub', faceLayout: 'dsub', gender: 'pin', mountType: 'plug',
      shell: { present: true, style: 'D-Sub metal kabuk', material: 'Çelik', finish: 'Nikel', keying: 'D-shape', groundable: true },
      numbering: { scheme: 'numeric', order: 'row' },
      defaultBoot: 'molded', defaultBackshell: 'straight',
      commonPinCounts: [37], fixedPinCount: 37, note: '2 sıra (19+18)'
    },
    {
      id: 'dsub-hd15', name: 'D-Sub HD 15 Pin (VGA)', family: 'D-Sub HD',
      manufacturer: 'Amphenol', partPattern: 'DE-15HD',
      symbol: 'dsub', faceLayout: 'dsub3', gender: 'pin', mountType: 'plug',
      shell: { present: true, style: 'D-Sub metal kabuk', material: 'Çelik', finish: 'Nikel', keying: 'D-shape', groundable: true },
      numbering: { scheme: 'numeric', order: 'row' },
      defaultBoot: 'molded', defaultBackshell: 'straight',
      commonPinCounts: [15], fixedPinCount: 15, note: '3 sıra yüksek yoğunluk (5+5+5)'
    },
    {
      id: 'microd-m83513', name: 'Micro-D MIL-DTL-83513', family: 'Micro-D',
      manufacturer: 'Glenair / Harwin / Ulti-Mate', partPattern: 'M83513/__-__',
      symbol: 'micro-d', faceLayout: 'microd', gender: 'pin', mountType: 'plug',
      shell: { present: true, style: 'Micro-D metal kabuk', material: 'Alüminyum', finish: 'Kadmiyum', keying: 'D-shape', groundable: true },
      numbering: { scheme: 'numeric', order: 'row' },
      defaultBoot: 'heatshrink', defaultBackshell: 'emi-shrink',
      commonPinCounts: [9, 15, 21, 25, 31, 37, 51, 100], note: 'Yüksek yoğunluk, hafif, 1.27 mm adım'
    },
    {
      id: 'harwin-datamate', name: 'Harwin Datamate M80', family: 'Datamate',
      manufacturer: 'Harwin', partPattern: 'M80-___',
      symbol: 'rect-housing', faceLayout: 'grid', gender: 'pin', mountType: 'inline',
      shell: { present: false, groundable: false },
      numbering: { scheme: 'numeric', order: 'row' },
      defaultBoot: 'none', defaultBackshell: 'none',
      commonPinCounts: [2, 4, 6, 8, 10, 12, 16, 20, 26, 34], note: '2 mm adım, kilitli'
    },
    {
      id: 'harwin-gecko', name: 'Harwin Gecko G125', family: 'Gecko',
      manufacturer: 'Harwin', partPattern: 'G125-___',
      symbol: 'rect-housing', faceLayout: 'grid', gender: 'pin', mountType: 'inline',
      shell: { present: false, groundable: false },
      numbering: { scheme: 'numeric', order: 'row' },
      defaultBoot: 'none', defaultBackshell: 'none',
      commonPinCounts: [6, 10, 12, 16, 20, 26, 34, 50], note: '1.25 mm adım, minyatür'
    },
    {
      id: 'deutsch-dt', name: 'Deutsch DT Serisi', family: 'Deutsch DT',
      manufacturer: 'TE Connectivity (Deutsch)', partPattern: 'DT06-__S',
      symbol: 'rect-housing', faceLayout: 'grid', gender: 'socket', mountType: 'inline',
      shell: { present: false, groundable: false },
      numbering: { scheme: 'numeric', order: 'row' },
      defaultBoot: 'none', defaultBackshell: 'none',
      commonPinCounts: [2, 3, 4, 6, 8, 12], note: 'Sızdırmaz (IP67), arazi aracı'
    },
    {
      id: 'deutsch-dtm', name: 'Deutsch DTM Serisi', family: 'Deutsch DTM',
      manufacturer: 'TE Connectivity (Deutsch)', partPattern: 'DTM06-__S',
      symbol: 'rect-housing', faceLayout: 'grid', gender: 'socket', mountType: 'inline',
      shell: { present: false, groundable: false },
      numbering: { scheme: 'numeric', order: 'row' },
      defaultBoot: 'none', defaultBackshell: 'none',
      commonPinCounts: [2, 3, 4, 6, 8, 12], note: 'Minyatür sızdırmaz'
    },
    {
      id: 'molex-microfit', name: 'Molex Micro-Fit 3.0', family: 'Micro-Fit',
      manufacturer: 'Molex', partPattern: '43025-____',
      symbol: 'rect-housing', faceLayout: 'grid', gender: 'pin', mountType: 'inline',
      shell: { present: false, groundable: false },
      numbering: { scheme: 'numeric', order: 'row' },
      defaultBoot: 'none', defaultBackshell: 'none',
      commonPinCounts: [2, 4, 6, 8, 10, 12, 16, 20, 24], note: '3 mm adım'
    },
    {
      id: 'jst-sm', name: 'JST SM Serisi', family: 'JST SM',
      manufacturer: 'JST', partPattern: 'SMR-__V-B',
      symbol: 'rect-housing', faceLayout: 'grid', gender: 'socket', mountType: 'inline',
      shell: { present: false, groundable: false },
      numbering: { scheme: 'numeric', order: 'row' },
      defaultBoot: 'none', defaultBackshell: 'none',
      commonPinCounts: [2, 3, 4, 5, 6, 8, 10], note: '2.5 mm adım'
    },
    {
      id: 'header-2x5', name: 'IDC / Pin Header (2 Sıra)', family: 'Header',
      manufacturer: 'Genel', partPattern: '2.54mm __x__',
      symbol: 'header', faceLayout: 'header', gender: 'pin', mountType: 'header',
      shell: { present: false, groundable: false },
      numbering: { scheme: 'numeric', order: 'zigzag' },
      defaultBoot: 'none', defaultBackshell: 'none',
      commonPinCounts: [6, 10, 14, 16, 20, 26, 34, 40], note: '2.54 mm adım, kart üstü'
    },
    {
      id: 'bnc', name: 'BNC Koaksiyel', family: 'Koaksiyel',
      manufacturer: 'Amphenol / Radiall', partPattern: '31-___',
      symbol: 'bnc', faceLayout: 'coax', gender: 'pin', mountType: 'plug',
      shell: { present: true, style: 'BNC gövde', material: 'Pirinç', finish: 'Nikel', keying: 'bayonet', groundable: true },
      numbering: { scheme: 'custom', customLabels: ['C'] },
      defaultBoot: 'heatshrink', defaultBackshell: 'none',
      commonPinCounts: [1], fixedPinCount: 1, note: '50 Ω / 75 Ω, DC-4 GHz'
    },
    {
      id: 'tnc', name: 'TNC Koaksiyel', family: 'Koaksiyel',
      manufacturer: 'Amphenol / Huber+Suhner', partPattern: '__-TNC-__',
      symbol: 'sma', faceLayout: 'coax', gender: 'pin', mountType: 'plug',
      shell: { present: true, style: 'TNC gövde', material: 'Pirinç', finish: 'Nikel', keying: 'vidalı', groundable: true },
      numbering: { scheme: 'custom', customLabels: ['C'] },
      defaultBoot: 'heatshrink', defaultBackshell: 'none',
      commonPinCounts: [1], fixedPinCount: 1, note: 'Vidalı, titreşim dayanımlı, DC-11 GHz'
    },
    {
      id: 'sma', name: 'SMA Koaksiyel', family: 'Koaksiyel',
      manufacturer: 'Radiall / Huber+Suhner', partPattern: 'R125___',
      symbol: 'sma', faceLayout: 'coax', gender: 'pin', mountType: 'plug',
      shell: { present: true, style: 'SMA gövde', material: 'Paslanmaz', finish: 'Pasivasyon', keying: 'vidalı', groundable: true },
      numbering: { scheme: 'custom', customLabels: ['C'] },
      defaultBoot: 'heatshrink', defaultBackshell: 'none',
      commonPinCounts: [1], fixedPinCount: 1, note: 'DC-18 GHz'
    },
    /* ================= SİVİL / TİCARİ UYGULAMALAR =================
     * Endüstriyel otomasyon, bilişim, ses-görüntü ve pano içi bağlantılarda
     * kullanılan konektörler. Parça numarası deseni verilen yerlerde desen
     * geneldir; nihai sipariş numarası üretici kataloğundan doğrulanmalıdır. */

    /* --- USB --- */
    {
      id: 'usb-a', name: 'USB Tip A', family: 'USB',
      manufacturer: 'Genel (Amphenol / Molex / TE)', partPattern: 'USB-A',
      symbol: 'usb-a', faceLayout: 'usb', gender: 'pin', mountType: 'plug',
      shell: { present: true, style: 'USB metal kabuk', material: 'Çelik', finish: 'Nikel', keying: 'yönlü', groundable: true },
      numbering: { scheme: 'numeric', order: 'row' },
      defaultBoot: 'molded', defaultBackshell: 'none',
      commonPinCounts: [4], fixedPinCount: 4,
      note: 'USB 2.0 Tip A — 1:VBUS, 2:D−, 3:D+, 4:GND'
    },
    {
      id: 'usb-b', name: 'USB Tip B', family: 'USB',
      manufacturer: 'Genel (Amphenol / Molex / TE)', partPattern: 'USB-B',
      symbol: 'usb-b', faceLayout: 'usbb', gender: 'pin', mountType: 'plug',
      shell: { present: true, style: 'USB metal kabuk', material: 'Çelik', finish: 'Nikel', keying: 'yönlü', groundable: true },
      numbering: { scheme: 'numeric', order: 'row' },
      defaultBoot: 'molded', defaultBackshell: 'none',
      commonPinCounts: [4], fixedPinCount: 4,
      note: 'Yazıcı / cihaz tarafı kare gövde'
    },
    {
      id: 'usb-micro-b', name: 'USB Micro-B', family: 'USB',
      manufacturer: 'Genel', partPattern: 'USB-MicroB',
      symbol: 'usb-micro', faceLayout: 'usb', gender: 'pin', mountType: 'plug',
      shell: { present: true, style: 'Micro-USB kabuk', material: 'Çelik', finish: 'Nikel', keying: 'yönlü', groundable: true },
      numbering: { scheme: 'numeric', order: 'row' },
      defaultBoot: 'molded', defaultBackshell: 'none',
      commonPinCounts: [5], fixedPinCount: 5,
      note: '1:VBUS, 2:D−, 3:D+, 4:ID, 5:GND'
    },
    {
      id: 'usb-mini-b', name: 'USB Mini-B', family: 'USB',
      manufacturer: 'Genel', partPattern: 'USB-MiniB',
      symbol: 'usb-mini', faceLayout: 'usb', gender: 'pin', mountType: 'plug',
      shell: { present: true, style: 'Mini-USB kabuk', material: 'Çelik', finish: 'Nikel', keying: 'yönlü', groundable: true },
      numbering: { scheme: 'numeric', order: 'row' },
      defaultBoot: 'molded', defaultBackshell: 'none',
      commonPinCounts: [5], fixedPinCount: 5, note: ''
    },
    {
      id: 'usb-c', name: 'USB Tip C', family: 'USB',
      manufacturer: 'Genel (Amphenol / JAE / Molex)', partPattern: 'USB-C',
      symbol: 'usb-c', faceLayout: 'usbc', gender: 'herm', mountType: 'plug',
      shell: { present: true, style: 'USB-C kabuk', material: 'Paslanmaz', finish: '—', keying: 'çift yönlü', groundable: true },
      numbering: { scheme: 'custom', customLabels: ['A1','A2','A3','A4','A5','A6','A7','A8','A9','A10','A11','A12','B1','B2','B3','B4','B5','B6','B7','B8','B9','B10','B11','B12'] },
      defaultBoot: 'molded', defaultBackshell: 'none',
      commonPinCounts: [24], fixedPinCount: 24,
      note: 'Çift yönlü; A ve B sıraları 180° dönüşte eşlenir'
    },

    /* --- Ağ / haberleşme --- */
    {
      id: 'rj45', name: 'RJ45 (8P8C)', family: 'Modüler Jak',
      manufacturer: 'Genel (Panduit / TE / Hirose)', partPattern: '8P8C',
      symbol: 'rj45', faceLayout: 'rj', gender: 'pin', mountType: 'plug',
      shell: { present: false, groundable: false },
      numbering: { scheme: 'numeric', order: 'row' },
      defaultBoot: 'molded', defaultBackshell: 'none',
      commonPinCounts: [8], fixedPinCount: 8,
      note: 'Ethernet / Cat5e-Cat6. Ekranlı (STP) tipte gövde topraklanır'
    },
    {
      id: 'rj45-stp', name: 'RJ45 Ekranlı (STP)', family: 'Modüler Jak',
      manufacturer: 'Genel', partPattern: '8P8C-STP',
      symbol: 'rj45', faceLayout: 'rj', gender: 'pin', mountType: 'plug',
      shell: { present: true, style: 'Metal kaplı jak', material: 'Çinko alaşım', finish: 'Nikel', keying: 'kilit dili', groundable: true },
      numbering: { scheme: 'numeric', order: 'row' },
      defaultBoot: 'molded', defaultBackshell: 'none',
      commonPinCounts: [8], fixedPinCount: 8, note: ''
    },
    {
      id: 'rj11', name: 'RJ11 / RJ12 (6P4C-6P6C)', family: 'Modüler Jak',
      manufacturer: 'Genel', partPattern: '6P_C',
      symbol: 'rj11', faceLayout: 'rj', gender: 'pin', mountType: 'plug',
      shell: { present: false, groundable: false },
      numbering: { scheme: 'numeric', order: 'row' },
      defaultBoot: 'molded', defaultBackshell: 'none',
      commonPinCounts: [4, 6], note: 'Telefon / seri haberleşme'
    },

    /* --- Klemens (terminal blok) --- */
    {
      id: 'klemens-vidali', name: 'DIN Ray Vidalı Klemens', family: 'Klemens',
      manufacturer: 'Phoenix Contact / Weidmüller / WAGO', partPattern: 'UT __ / SAK __',
      symbol: 'terminal-block', faceLayout: 'row', gender: 'herm', mountType: 'receptacle',
      shell: { present: false, groundable: false },
      numbering: { scheme: 'numeric', order: 'row' },
      defaultBoot: 'none', defaultBackshell: 'none',
      commonPinCounts: [1, 2, 4, 8, 12],
      note: 'DIN 35 ray montajlı geçit klemensi; uçlar yüksük (ferrule) ile hazırlanır'
    },
    {
      id: 'klemens-yayli', name: 'Yaylı / Geçmeli (Push-in) Klemens', family: 'Klemens',
      manufacturer: 'Phoenix Contact / WAGO / Weidmüller', partPattern: 'PT __ / 221-__',
      symbol: 'terminal-block-spring', faceLayout: 'row', gender: 'herm', mountType: 'receptacle',
      shell: { present: false, groundable: false },
      numbering: { scheme: 'numeric', order: 'row' },
      defaultBoot: 'none', defaultBackshell: 'none',
      commonPinCounts: [1, 2, 3, 4, 5, 8],
      note: 'Vidasız yaylı bağlantı; tek telde doğrudan, çok telli telde yüksük gerekir'
    },
    {
      id: 'klemens-topraklama', name: 'Topraklama Klemensi (DIN Ray)', family: 'Klemens',
      manufacturer: 'Phoenix Contact / Weidmüller', partPattern: 'USLKG __',
      symbol: 'terminal-block', faceLayout: 'row', gender: 'herm', mountType: 'receptacle',
      shell: { present: true, style: 'Ray üzerinden topraklama', material: 'Çelik', finish: '—', keying: '—', groundable: true },
      numbering: { scheme: 'numeric', order: 'row' },
      defaultBoot: 'none', defaultBackshell: 'none',
      commonPinCounts: [1, 2], note: 'Sarı/yeşil gövde; DIN rayı üzerinden şaseye bağlanır'
    },
    {
      id: 'klemens-pcb', name: 'PCB Vidalı Klemens (5.08 mm)', family: 'Klemens',
      manufacturer: 'Phoenix Contact / Degson', partPattern: 'MKDS __ / 5.08',
      symbol: 'terminal-block', faceLayout: 'row', gender: 'herm', mountType: 'header',
      shell: { present: false, groundable: false },
      numbering: { scheme: 'numeric', order: 'row' },
      defaultBoot: 'none', defaultBackshell: 'none',
      commonPinCounts: [2, 3, 4, 5, 6, 8, 10, 12], note: 'Kart üstü vidalı terminal'
    },
    {
      id: 'klemens-fisli', name: 'Fişli Klemens (Pluggable / Combicon)', family: 'Klemens',
      manufacturer: 'Phoenix Contact / Weidmüller', partPattern: 'MC 1,5/__-ST-3,5',
      symbol: 'terminal-block-plug', faceLayout: 'row', gender: 'socket', mountType: 'plug',
      shell: { present: false, groundable: false },
      numbering: { scheme: 'numeric', order: 'row' },
      defaultBoot: 'none', defaultBackshell: 'none',
      commonPinCounts: [2, 3, 4, 5, 6, 8, 10, 12],
      note: 'Sökülebilir fiş + kart üstü priz; saha kablolaması fiş tarafında yapılır'
    },
    {
      id: 'klemens-baryer', name: 'Baryer Tipi Klemens (Barrier Strip)', family: 'Klemens',
      manufacturer: 'Genel', partPattern: 'Barrier __P',
      symbol: 'barrier-strip', faceLayout: 'row', gender: 'herm', mountType: 'receptacle',
      shell: { present: false, groundable: false },
      numbering: { scheme: 'numeric', order: 'row' },
      defaultBoot: 'none', defaultBackshell: 'none',
      commonPinCounts: [2, 3, 4, 6, 8, 12],
      note: 'Halka veya çatal uç (ring / spade) ile vidalanır'
    },

    /* --- Endüstriyel sensör / aktüatör --- */
    {
      id: 'm12-a', name: 'M12 A-Kodlu Sensör Konektörü', family: 'M12',
      manufacturer: 'Phoenix Contact / Turck / Binder', partPattern: 'M12-A-__P',
      symbol: 'm12', faceLayout: 'ring-center', gender: 'pin', mountType: 'plug',
      shell: { present: true, style: 'M12 vidalı kabuk', material: 'Pirinç', finish: 'Nikel', keying: 'A', groundable: true },
      numbering: { scheme: 'numeric', order: 'ring-cw' },
      defaultBoot: 'molded', defaultBackshell: 'none',
      commonPinCounts: [3, 4, 5, 8], note: 'Sensör / aktüatör; IP67 vidalı kilit'
    },
    {
      id: 'm12-d', name: 'M12 D-Kodlu (Endüstriyel Ethernet)', family: 'M12',
      manufacturer: 'Phoenix Contact / Turck', partPattern: 'M12-D-4P',
      symbol: 'm12', faceLayout: 'ring', gender: 'pin', mountType: 'plug',
      shell: { present: true, style: 'M12 vidalı kabuk', material: 'Pirinç', finish: 'Nikel', keying: 'D', groundable: true },
      numbering: { scheme: 'numeric', order: 'ring-cw' },
      defaultBoot: 'molded', defaultBackshell: 'none',
      commonPinCounts: [4], fixedPinCount: 4, note: '100 Mbit/s endüstriyel Ethernet'
    },
    {
      id: 'm8', name: 'M8 Sensör Konektörü', family: 'M8',
      manufacturer: 'Binder / Phoenix Contact', partPattern: 'M8-__P',
      symbol: 'm12', faceLayout: 'ring-center', gender: 'pin', mountType: 'plug',
      shell: { present: true, style: 'M8 vidalı kabuk', material: 'Pirinç', finish: 'Nikel', keying: 'A', groundable: true },
      numbering: { scheme: 'numeric', order: 'ring-cw' },
      defaultBoot: 'molded', defaultBackshell: 'none',
      commonPinCounts: [3, 4], note: 'Dar alan sensör bağlantısı'
    },
    {
      id: 'harting-han', name: 'Harting Han Modüler (Ağır Hizmet)', family: 'Han',
      manufacturer: 'Harting', partPattern: 'Han __E',
      symbol: 'heavy-duty', faceLayout: 'grid', gender: 'pin', mountType: 'plug',
      shell: { present: true, style: 'Han metal muhafaza', material: 'Alüminyum döküm', finish: 'Toz boya', keying: 'muhafaza kilidi', groundable: true },
      numbering: { scheme: 'numeric', order: 'row' },
      defaultBoot: 'none', defaultBackshell: 'strain-relief',
      commonPinCounts: [6, 10, 16, 24, 32], note: 'Pano / makine arası ağır hizmet bağlantısı'
    },

    /* --- Şebeke gücü ve ses --- */
    {
      id: 'iec-c13', name: 'IEC 60320 C13 / C14 Şebeke', family: 'IEC Güç',
      manufacturer: 'Schurter / Bulgin', partPattern: 'C13 / C14',
      symbol: 'iec-power', faceLayout: 'row', gender: 'socket', mountType: 'plug',
      shell: { present: true, style: 'Topraklı gövde', material: 'Termoplastik', finish: '—', keying: 'yönlü', groundable: true },
      numbering: { scheme: 'custom', customLabels: ['L', 'N', 'PE'] },
      defaultBoot: 'molded', defaultBackshell: 'none',
      commonPinCounts: [3], fixedPinCount: 3, note: 'Cihaz giriş soketi (10 A / 250 V)'
    },
    {
      id: 'xlr3', name: 'XLR 3 Pin', family: 'XLR',
      manufacturer: 'Neutrik / Amphenol', partPattern: 'NC3M__ / NC3F__',
      symbol: 'xlr', faceLayout: 'ring', gender: 'pin', mountType: 'plug',
      shell: { present: true, style: 'XLR metal kabuk', material: 'Çinko alaşım', finish: 'Nikel', keying: 'kilit mandalı', groundable: true },
      numbering: { scheme: 'numeric', order: 'ring-cw' },
      defaultBoot: 'molded', defaultBackshell: 'strain-relief',
      commonPinCounts: [3], fixedPinCount: 3, note: '1:ekran, 2:sıcak(+), 3:soğuk(−)'
    },
    {
      id: 'xlr-multi', name: 'XLR 4 / 5 Pin', family: 'XLR',
      manufacturer: 'Neutrik / Amphenol', partPattern: 'NC__M__',
      symbol: 'xlr', faceLayout: 'ring', gender: 'pin', mountType: 'plug',
      shell: { present: true, style: 'XLR metal kabuk', material: 'Çinko alaşım', finish: 'Nikel', keying: 'kilit mandalı', groundable: true },
      numbering: { scheme: 'numeric', order: 'ring-cw' },
      defaultBoot: 'molded', defaultBackshell: 'strain-relief',
      commonPinCounts: [4, 5], note: 'Aydınlatma (DMX) ve interkom uygulamaları'
    },
    {
      id: 'jack-trs', name: 'Jak 6.35 mm / 3.5 mm (TRS)', family: 'Jak',
      manufacturer: 'Neutrik / Switchcraft', partPattern: 'NP__ / TRS',
      symbol: 'jack-trs', faceLayout: 'row', gender: 'pin', mountType: 'plug',
      shell: { present: true, style: 'Metal gövde', material: 'Pirinç', finish: 'Nikel', keying: '—', groundable: true },
      numbering: { scheme: 'custom', customLabels: ['T', 'R', 'S'] },
      defaultBoot: 'molded', defaultBackshell: 'strain-relief',
      commonPinCounts: [2, 3], note: 'T:uç, R:halka, S:gövde'
    },

    /* --- Güç dağıtımı --- */
    {
      id: 'anderson-pp', name: 'Anderson Powerpole', family: 'Powerpole',
      manufacturer: 'Anderson Power Products', partPattern: 'PP15 / PP30 / PP45',
      symbol: 'powerpole', faceLayout: 'row', gender: 'herm', mountType: 'inline',
      shell: { present: false, groundable: false },
      numbering: { scheme: 'custom', customLabels: ['+', '−'] },
      defaultBoot: 'none', defaultBackshell: 'none',
      commonPinCounts: [2], fixedPinCount: 2,
      note: 'Hermafrodit güç konektörü; kutuplar renkle ayrılır (kırmızı/siyah)'
    },
    {
      id: 'blade-fuse-holder', name: 'Bıçak Sigorta Yuvası (ATO / ATC)', family: 'Sigorta',
      manufacturer: 'Littelfuse / Bussmann', partPattern: 'ATO / ATC',
      symbol: 'fuse-holder', faceLayout: 'row', gender: 'socket', mountType: 'inline',
      shell: { present: false, groundable: false },
      numbering: { scheme: 'numeric', order: 'row' },
      defaultBoot: 'none', defaultBackshell: 'none',
      commonPinCounts: [2], fixedPinCount: 2, note: 'Hat üstü sigorta yuvası'
    }
  ];


  /* ================= TERMİNAL KATALOĞU =================
   *
   * Buradaki kayıtlar KONEKTÖR değil, kablo ucuna kıvrılan / geçirilen
   * TERMİNAL parçalarıdır. Terminalin ÇİZİM TİPİ `HSchema.TERMINAL_TYPES`
   * içinde tanımlıdır (sembol + ad); üretici parça numarası ve teknik
   * değerler ise parça kataloğu katmanı olan bu dosyada tutulur.
   * `terminalType` alanı ikisini birbirine bağlar.
   *
   * UYDURMA DEĞER YOK — üreticinin ürün sayfasında yazmayan her alan `null`
   * bırakılır; kaydın notunda doğrulanması gerektiği belirtilir. */
  const TERMINAL_LIBRARY = [
    {
      id: 'hatko-sf1d-63',
      terminalType: 'faston-f-sf1d',
      name: 'SF1D (6.3) — Düz Tip Dişi Faston (Geçmeli) Terminal',
      family: 'Faston / Geçmeli Terminal',
      manufacturer: 'Hatko',
      partNumber: '04006',
      symbol: 'faston-female',
      bladeSize: '6,3 mm',
      /* Üretici ürün sayfasında VERİLMEYEN alanlar — doğrulanana kadar null */
      awgRange: null, crossSectionMm2: null, material: null, plating: null,
      insulation: null, ratedCurrentA: null, ratedVoltageV: null,
      standard: null, crimpTool: null,
      source: 'https://www.hatko.com/tr/04006',
      note: '6,3 mm bıçak için düz tip dişi (geçmeli) faston terminal. Kablo kesiti (mm²/AWG), ' +
        'malzeme, kaplama, yalıtım durumu, akım/gerilim değerleri ve standart referansı üretici ' +
        'ürün sayfasında verilmemiştir; değerler üretici veri sayfasından doğrulanmalıdır.'
    }
  ];

  function findTerminal(id) {
    return TERMINAL_LIBRARY.find((e) => e.id === id) || null;
  }

  /* Bir terminal tipine bağlı katalog kayıtları */
  function terminalsForType(type) {
    return TERMINAL_LIBRARY.filter((e) => e.terminalType === type);
  }

  /* Katalog kaydını bir TERMİNAL nesnesine uygular.
   * Yalnızca DOĞRULANMIŞ (null olmayan) alanlar yazılır; null alanlar
   * kullanıcının elle doldurması için boş bırakılır. */
  function applyToTerminal(term, entry) {
    if (!term || !entry) return term;
    term.catalogId = entry.id;
    if (entry.terminalType) term.type = entry.terminalType;
    if (entry.partNumber) term.partNumber = entry.partNumber;
    if (entry.manufacturer) term.manufacturer = entry.manufacturer;
    if (entry.awgRange) term.awgRange = entry.awgRange;
    if (entry.insulation) term.insulation = entry.insulation;
    if (entry.crimpTool) term.crimpTool = entry.crimpTool;
    if (entry.note && !term.note) term.note = entry.note;
    return term;
  }

  /* ================= Karşılık (mating) konektör eşleşmeleri =================
   * Tedarik aşamasında bir konektörün karşılığının da sipariş edilmesi gerekir.
   * Burada kütüphane kayıtları arasındaki eşleşmeler tanımlanır. Eşleşmesi
   * tanımlı olmayan aileler için karşılık, aynı aileden TERS CİNSİYETLİ kayıt
   * olarak türetilir; bulunamazsa yalnızca tarif üretilir ve parça numarasının
   * üretici kataloğundan doğrulanması istenir. */
  const MATING_PAIRS = {
    'd38999-3-plug': 'd38999-3-recep',
    'd38999-3-recep': 'd38999-3-plug',
    'glenair-mm-plug': 'glenair-mm-recep',
    'glenair-mm-recep': 'glenair-mm-plug'
  };

  /* Aynı aileden ters cinsiyetli kaydı arar. */
  function oppositeInFamily(entry) {
    if (!entry || !entry.family) return null;
    const want = entry.gender === 'socket' ? 'pin' : (entry.gender === 'pin' ? 'socket' : null);
    if (!want) return null;
    return all().find((e) => e.id !== entry.id && e.family === entry.family && e.gender === want) || null;
  }

  /* Bir kütüphane kaydının karşılığını döndürür.
   * { libraryId, name, partPattern, gender, confirmed, note }
   * confirmed=false ise parça numarası tarif düzeyindedir, doğrulanmalıdır. */
  function matingFor(entry) {
    if (!entry) return null;

    const pairId = MATING_PAIRS[entry.id];
    if (pairId) {
      const m = findById(pairId);
      if (m) {
        return {
          libraryId: m.id, name: m.name, partPattern: m.partPattern || "",
          gender: m.gender, confirmed: true,
          note: 'Kütüphanede tanımlı karşılık kaydı'
        };
      }
    }

    const opp = oppositeInFamily(entry);
    if (opp) {
      return {
        libraryId: opp.id, name: opp.name, partPattern: opp.partPattern || "",
        gender: opp.gender, confirmed: true,
        note: 'Aynı aileden ters cinsiyetli kayıt'
      };
    }

    /* Hermafrodit konektörler kendileriyle eşleşir. */
    if (entry.gender === 'herm') {
      return {
        libraryId: entry.id, name: entry.name, partPattern: entry.partPattern || "",
        gender: 'herm', confirmed: true,
        note: 'Hermafrodit — karşılığı kendisidir'
      };
    }

    const wantTr = entry.gender === 'socket' ? 'erkek (pim)' : 'dişi (soket)';
    return {
      libraryId: null,
      name: entry.family + ' — ' + wantTr + ' karşılık',
      partPattern: "",
      gender: entry.gender === 'socket' ? 'pin' : 'socket',
      confirmed: false,
      note: 'Kütüphanede eşleşme kaydı yok; parça numarası üretici kataloğundan doğrulanmalıdır.'
    };
  }

  /* Bir KONEKTÖR nesnesi (state içindeki) için karşılık bilgisi. */
  function matingForConnector(conn) {
    if (!conn) return null;
    const entry = conn.libraryId ? findById(conn.libraryId) : null;
    if (entry) {
      const m = matingFor(entry);
      if (m && !m.partPattern && conn.partNumber) m.basePartNumber = conn.partNumber;
      return m;
    }
    /* Kütüphane kaydı yoksa yalnızca cinsiyetten tarif üretilir. */
    const wantTr = conn.gender === 'socket' ? 'erkek (pim)' : 'dişi (soket)';
    return {
      libraryId: null,
      name: (conn.family || conn.name || conn.refDes) + ' — ' + wantTr + ' karşılık',
      partPattern: "",
      gender: conn.gender === 'socket' ? 'pin' : 'socket',
      confirmed: false,
      basePartNumber: conn.partNumber || "",
      note: 'Konektör kütüphane kaydına bağlı değil; karşılık parça numarası elle girilmelidir.'
    };
  }

  /* ---- Kullanıcı kayıtları ---- */
  function getCustom() {
    try {
      const v2 = localStorage.getItem(LS_KEY);
      if (v2) return JSON.parse(v2);
      /* v1 kayıtlarını bir kez taşı */
      const v1 = localStorage.getItem(LS_KEY_V1);
      if (v1) {
        const migrated = JSON.parse(v1).map(upgradeV1Entry);
        localStorage.setItem(LS_KEY, JSON.stringify(migrated));
        return migrated;
      }
      return [];
    } catch (e) { return []; }
  }

  function upgradeV1Entry(e) {
    return {
      id: e.id, name: e.name, family: e.name, manufacturer: e.manufacturer,
      partPattern: e.partPattern, symbol: e.symbol || 'circular-plug',
      faceLayout: (window.HMigrate ? HMigrate.guessFaceLayout(e.symbol) : 'circular'),
      gender: e.gender === 'Disi (Socket)' || e.gender === 'Dişi (Soket)' ? 'socket' : 'pin',
      mountType: 'plug',
      shell: { present: true, groundable: true },
      numbering: { scheme: 'numeric', order: 'row' },
      defaultBoot: 'straight', defaultBackshell: 'none',
      commonPinCounts: [], note: e.note || '', custom: true
    };
  }

  function saveCustom(list) {
    try { localStorage.setItem(LS_KEY, JSON.stringify(list)); } catch (e) { /* yoksay */ }
  }

  /* Boşluktan ibaret metin DOLU sayılmaz: "   " yazılmış bir ad, listede boş
   * satır olarak görünür ve aranamaz. */
  function isFilled(v) {
    return typeof v === 'string' ? v.trim().length > 0 : (v != null && v !== '');
  }

  /* Ad alanı ZORUNLUDUR ve doğrulama BURADA yapılır, çağıran arayüzde değil.
   *
   * Gerekçe: adsız bir kayıt sessizce kaybolur — kütüphane listesinde boş
   * satır olur, aramada bulunmaz, denetçideki "Kütüphane Kaydı" açılır
   * listesinde seçilemez hale gelir. Kullanıcı kaydı "eklediğini" sanır ama
   * ona bir daha ulaşamaz. Kabul edip sonra kaybetmektense ekleme ANINDA
   * reddedilir; çağıran null dönüşünü görüp gerekçeyi bildirir.
   *
   * Doğrulamanın arayüzde değil burada olmasının nedeni: kayıt eklemenin
   * artık İKİ yolu var (kütüphane yöneticisi formu ve denetçideki "Bu
   * konektörü kütüphaneye ekle" düğmesi). Kural tek yerde durmazsa
   * yollardan biri kuralsız kalır. */
  function addCustom(entry) {
    if (!entry || typeof entry !== 'object') return null;
    if (!isFilled(entry.name)) return null;
    const list = getCustom();
    entry.id = entry.id || ('user_' + Date.now().toString(36));
    entry.custom = true;
    list.push(entry);
    saveCustom(list);
    return entry;
  }

  function removeCustom(id) {
    saveCustom(getCustom().filter((e) => e.id !== id));
  }

  /* ================= ÖZEL (KULLANICI) PARÇA KAYITLARI =======================
   *
   * NE İŞE YARAR
   *   Kütüphane yöneticisi (ui/library.js) yalnızca konektörleri değil
   *   terminal, kablo, kontak ve backshell/buşon kayıtlarını da gösterir ve
   *   hepsinde "yeni bileşen ekle" ister. Yerleşik kataloglar ayrı dosyalarda
   *   (data/cables.js, data/contacts.js, TERMINAL_LIBRARY…) ve SALT OKUNURDUR;
   *   kullanıcının eklediği kayıtlar bu katmanda tutulur.
   *
   * NEDEN KATEGORİ KİMLİĞİYLE ÇALIŞAN TEK BİR KATMAN
   *   Her kategoriye ayrı get/add/remove üçlüsü yazmak aynı kodu dört kez
   *   doğururdu ve dördü zamanla birbirinden ayrışırdı (birinde doğrulama
   *   olur, ötekinde olmaz). Depolama deseni TEK; kategoriler arasındaki fark
   *   yalnızca zorunlu alan listesidir.
   *
   * NEDEN TEK ANAHTAR ALTINDA HARİTA, KATEGORİ BAŞINA AYRI ANAHTAR DEĞİL
   *   Tek okuma/yazma yolu, tek göç noktası ve bozuk JSON için tek kurtarma
   *   noktası demek. localStorage kotası zaten köken (origin) başınadır;
   *   anahtarı bölmenin ölçülebilir bir kazancı yok.
   *
   * NEDEN KONEKTÖRLER BU HARİTAYA TAŞINMADI
   *   Kullanıcıların tarayıcı deposunda ZATEN 'harness_connector_library_v2'
   *   anahtarında konektör kayıtları var. Onları buraya taşımak, taşıma kodu
   *   hatasız çalışsa bile geri dönüşü olmayan bir veri hareketidir ve tek
   *   kazancı simetridir. Eski anahtar yerinde bırakıldı; asimetri bilinçlidir
   *   ve yeni kategoriler yeni anahtara yazar.
   *
   * NEDEN KAYIT ŞEMASI SERBEST
   *   Kategorilerin alanları birbirine hiç benzemiyor (kontakta AWG aralığı ve
   *   alet, kabloda damar sayısı ve ekran). Ortak bir şema dayatmak alanların
   *   çoğunu boş bırakırdı. Zorunlu olan tek ortak alan `name`; gerisi
   *   kategoriye özgüdür ve formu ui/library.js tanımlar.
   */
  const LS_KEY_PARTS = 'harness_part_library_v1';

  const PART_CATEGORIES = [
    { id: 'terminal', tr: 'Terminaller', required: ['name'] },
    { id: 'cable', tr: 'Kablolar', required: ['name'] },
    { id: 'contact', tr: 'Kontaklar / Pinler', required: ['name'] },
    /* Backshell ve buşon için YERLEŞİK katalog yoktur (bkz. ui/library.js
     * başlığı: HSchema.BACKSHELL_TYPES bir ÇİZİM TİPİ listesidir, parça
     * kataloğu değil). Bu kategori tamamen kullanıcı kayıtlarından oluşur. */
    { id: 'backshell', tr: 'Backshell / Buşon', required: ['name'] }
  ];

  function partCategories() {
    return PART_CATEGORIES.map((c) => ({ id: c.id, tr: c.tr, required: c.required.slice() }));
  }

  function partCategory(cat) {
    return PART_CATEGORIES.find((c) => c.id === String(cat)) || null;
  }

  /* Tüm kategorileri içeren harita. Bozuk / eksik JSON sessizce boş haritaya
   * düşer: kütüphane yöneticisinin açılmaması, bir kaydın kaybolmasından daha
   * kötü bir arızadır. */
  function readPartStore() {
    try {
      const raw = localStorage.getItem(LS_KEY_PARTS);
      const obj = raw ? JSON.parse(raw) : {};
      return (obj && typeof obj === 'object' && !Array.isArray(obj)) ? obj : {};
    } catch (e) { return {}; }
  }

  function writePartStore(store) {
    try { localStorage.setItem(LS_KEY_PARTS, JSON.stringify(store)); } catch (e) { /* yoksay */ }
  }

  function getCustomParts(cat) {
    if (!partCategory(cat)) return [];
    const list = readPartStore()[String(cat)];
    if (!Array.isArray(list)) return [];
    return list.map((e) => Object.assign({ custom: true }, e));
  }

  function saveCustomParts(cat, list) {
    if (!partCategory(cat)) return;
    const store = readPartStore();
    store[String(cat)] = Array.isArray(list) ? list : [];
    writePartStore(store);
  }

  /* Kaydı ekler; kategori tanınmıyorsa ya da zorunlu alanlardan biri boşsa
   * null döner (bkz. addCustom gerekçesi — kural tek yerde durur). */
  function addCustomPart(cat, entry) {
    const def = partCategory(cat);
    if (!def || !entry || typeof entry !== 'object') return null;
    if (!def.required.every((k) => isFilled(entry[k]))) return null;
    const list = getCustomParts(cat);
    entry.id = entry.id || ('user_' + cat + '_' + Date.now().toString(36) +
      Math.random().toString(36).slice(2, 6));
    entry.custom = true;
    list.push(entry);
    saveCustomParts(cat, list);
    return entry;
  }

  function removeCustomPart(cat, id) {
    if (!partCategory(cat)) return;
    saveCustomParts(cat, getCustomParts(cat).filter((e) => e.id !== id));
  }

  function all() {
    return BUILTIN.concat(getCustom().map((e) => Object.assign({ custom: true }, e)));
  }

  function findById(id) {
    return all().find((e) => e.id === id) || null;
  }

  function families() {
    const set = [];
    all().forEach((e) => { if (e.family && set.indexOf(e.family) < 0) set.push(e.family); });
    return set;
  }

  /* Kütüphane kaydını mevcut bir konektöre uygular. */
  function applyToConnector(conn, entry) {
    if (!entry) { conn.libraryId = ''; return conn; }
    conn.libraryId = entry.id;
    conn.family = entry.family || '';
    conn.symbol = entry.symbol || conn.symbol;
    conn.faceLayout = entry.faceLayout || conn.faceLayout;
    conn.mountType = entry.mountType || conn.mountType;
    if (entry.manufacturer) conn.manufacturer = entry.manufacturer;
    if (entry.partPattern && !conn.partNumber) conn.partNumber = entry.partPattern;
    if (entry.gender) {
      conn.gender = entry.gender;
      conn.pins.forEach((p) => { if (!p.isShell) p.contactType = entry.gender === 'socket' ? 'socket' : 'pin'; });
    }
    if (entry.shell) {
      Object.assign(conn.shell, entry.shell);
      if (conn.shell.present) HSchema.attachShellPin(conn); else HSchema.detachShellPin(conn);
    }
    if (entry.defaultBoot) conn.accessories.boot.type = entry.defaultBoot;
    if (entry.defaultBackshell) conn.accessories.backshell.type = entry.defaultBackshell;
    if (entry.fixedPinCount) HSchema.resizeConnectorPins(conn, entry.fixedPinCount);

    /* KÜTLE KÜTÜPHANEDEN GELİR.
     *
     * Bir konektörün kütlesi parça numarasının özelliğidir; projeden projeye
     * değişmez. Her projede elle yeniden girilmesi hem zaman kaybı hem de
     * tutarsızlık kaynağıdır (aynı parça iki projede iki ayrı ağırlıkla
     * görünür). Kayıtta değer varsa konektöre yazılır ve Malzeme Listesi'ndeki
     * kütle dökümü kendiliğinden dolar.
     *
     * Kayıtta kütle YOKSA konektördeki değer SİLİNMEZ. Gerekçe: kullanıcı
     * değeri elle girmiş olabilir; bilinmeyen bir kaydın onu null'a çekmesi
     * bilgi kaybıdır. Bunun bedeli, kayıt değiştirildiğinde eski kütlenin
     * kalabilmesidir — bilinçli tercih: yanlış olabilecek bir değer, kesin
     * kaybolan bir değerden yeğdir ve alan denetçide görünür durumdadır. */
    if (entry.massG != null && entry.massG !== '' && isFinite(Number(entry.massG))) {
      conn.massG = Number(entry.massG);
    }

    /* Numaralandırma şeması ailelere göre değişir (D38999 harf, D-Sub sayı...);
     * şema uygulandıktan sonra pin etiketleri yeniden üretilir. */
    if (entry.numbering) {
      Object.assign(conn.numbering, entry.numbering);
      if (window.HNumbering) HNumbering.applyToConnector(conn);
    }
    return conn;
  }

  window.HLibrary = {
    BUILTIN, MATING_PAIRS, TERMINAL_LIBRARY, PART_CATEGORIES,
    all, findById, families, getCustom, addCustom, removeCustom, saveCustom,
    applyToConnector, matingFor, matingForConnector,
    findTerminal, terminalsForType, applyToTerminal,
    /* Konektör dışı kategorilerin kullanıcı kayıtları */
    partCategories, getCustomParts, addCustomPart, removeCustomPart, saveCustomParts
  };
})();
