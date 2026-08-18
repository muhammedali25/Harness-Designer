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

  /* faceLayout: circular | dsub | microd | grid | coax
   * numbering.scheme: numeric | alphaMil | alphaFull | rowAlpha | custom  */
  const BUILTIN = [
    {
      id: 'd38999-3-plug', name: 'MIL-DTL-38999 Seri III Fiş', family: 'MIL-DTL-38999 III',
      manufacturer: 'Amphenol / ITT Cannon / Souriau', partPattern: 'D38999/26W__ __',
      symbol: 'circular-plug', faceLayout: 'circular', gender: 'pin', mountType: 'plug',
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
      symbol: 'header', faceLayout: 'grid', gender: 'pin', mountType: 'header',
      shell: { present: false, groundable: false },
      numbering: { scheme: 'numeric', order: 'zigzag' },
      defaultBoot: 'none', defaultBackshell: 'none',
      commonPinCounts: [6, 10, 14, 16, 20, 26, 34, 40], note: '2.54 mm adım, kart üstü'
    },
    {
      id: 'bnc', name: 'BNC Koaksiyel', family: 'Koaksiyel',
      manufacturer: 'Amphenol / Radiall', partPattern: '31-___',
      symbol: 'coax', faceLayout: 'coax', gender: 'pin', mountType: 'plug',
      shell: { present: true, style: 'BNC gövde', material: 'Pirinç', finish: 'Nikel', keying: 'bayonet', groundable: true },
      numbering: { scheme: 'custom', customLabels: ['C'] },
      defaultBoot: 'heatshrink', defaultBackshell: 'none',
      commonPinCounts: [1], fixedPinCount: 1, note: '50 Ω / 75 Ω, DC-4 GHz'
    },
    {
      id: 'tnc', name: 'TNC Koaksiyel', family: 'Koaksiyel',
      manufacturer: 'Amphenol / Huber+Suhner', partPattern: '__-TNC-__',
      symbol: 'coax', faceLayout: 'coax', gender: 'pin', mountType: 'plug',
      shell: { present: true, style: 'TNC gövde', material: 'Pirinç', finish: 'Nikel', keying: 'vidalı', groundable: true },
      numbering: { scheme: 'custom', customLabels: ['C'] },
      defaultBoot: 'heatshrink', defaultBackshell: 'none',
      commonPinCounts: [1], fixedPinCount: 1, note: 'Vidalı, titreşim dayanımlı, DC-11 GHz'
    },
    {
      id: 'sma', name: 'SMA Koaksiyel', family: 'Koaksiyel',
      manufacturer: 'Radiall / Huber+Suhner', partPattern: 'R125___',
      symbol: 'coax', faceLayout: 'coax', gender: 'pin', mountType: 'plug',
      shell: { present: true, style: 'SMA gövde', material: 'Paslanmaz', finish: 'Pasivasyon', keying: 'vidalı', groundable: true },
      numbering: { scheme: 'custom', customLabels: ['C'] },
      defaultBoot: 'heatshrink', defaultBackshell: 'none',
      commonPinCounts: [1], fixedPinCount: 1, note: 'DC-18 GHz'
    }
  ];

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

  function addCustom(entry) {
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

    /* Numaralandırma şeması ailelere göre değişir (D38999 harf, D-Sub sayı...);
     * şema uygulandıktan sonra pin etiketleri yeniden üretilir. */
    if (entry.numbering) {
      Object.assign(conn.numbering, entry.numbering);
      if (window.HNumbering) HNumbering.applyToConnector(conn);
    }
    return conn;
  }

  window.HLibrary = {
    BUILTIN, all, findById, families, getCustom, addCustom, removeCustom, saveCustom, applyToConnector
  };
})();
