/* Harness Designer - Veri Modeli v2
 *
 * Şema sürüm 1 (v1.x projeleri) otomatik olarak v2'ye taşınır; eski dosyalar
 * kayıpsız açılmaya devam eder.
 *
 * VARLIKLAR
 *   connectors  Konektör (shell + pin listesi + aksesuarlar)
 *   terminals   Serbest uç terminalleri (ring, spade, ferrule, faston, açık uç...)
 *   nodes       Demet üzerindeki noktalar (dallanma, splice, topraklama, ekran bağı)
 *   components  Hat üstü elemanlar (diyot, direnç, kondansatör, sigorta, ferrit)
 *   cables      Çok damarlı kablo tanımları (damarlar bu tanımdan gelir)
 *   wires       Tek bir iletken (uç A -> uç B)
 *   wireGroups  Birlikte sarılan / demetlenen damar grupları (bükümlü çift, üçlü, demet)
 *   segments    Demet parçası (nokta -> nokta), uzunluk burada tanımlanır
 */
(function () {
  const SCHEMA_VERSION = 2;
  let counter = 1;

  function nextId(prefix) {
    return prefix + '_' + Date.now().toString(36) + '_' + (counter++).toString(36);
  }

  const clone = (o) => JSON.parse(JSON.stringify(o));

  /* ================= Sabit listeler ================= */

  const GENDERS = [
    { id: 'pin', tr: 'Erkek (Pin)' },
    { id: 'socket', tr: 'Dişi (Soket)' },
    { id: 'herm', tr: 'Hermafrodit' }
  ];

  const MOUNT_TYPES = [
    { id: 'plug', tr: 'Fiş (Plug)' },
    { id: 'receptacle', tr: 'Priz / Panel (Receptacle)' },
    { id: 'inline', tr: 'Hat Üstü (In-line)' },
    { id: 'header', tr: 'Kart Üstü (Header)' }
  ];

  const VIEW_SIDES = [
    { id: 'mating', tr: 'Kontakt Tarafı (Mating / Front View)' },
    { id: 'rear', tr: 'Lehim Tarafı (Rear / Wire Side)' }
  ];

  const CABLE_TYPES = [
    { id: 'single', tr: 'Tek Damar', cond: 1, shielded: false, twisted: false },
    { id: 'twisted-pair', tr: 'Bükümlü Çift (Twisted Pair)', cond: 2, shielded: false, twisted: true },
    { id: 'stp', tr: 'Ekranlı Bükümlü Çift (STP)', cond: 2, shielded: true, twisted: true },
    { id: 'twisted-triple', tr: 'Bükümlü Üçlü (Twisted Triple)', cond: 3, shielded: false, twisted: true },
    { id: 'shielded-triple', tr: 'Ekranlı Bükümlü Üçlü', cond: 3, shielded: true, twisted: true },
    { id: 'coax', tr: 'Koaksiyel / RF (Coax)', cond: 1, shielded: true, twisted: false },
    { id: 'ribbon', tr: 'Ribbon (Şerit) Kablo', cond: 10, shielded: false, twisted: false },
    { id: 'shielded-single', tr: 'Ekranlı Tek Damar', cond: 1, shielded: true, twisted: false },
    { id: 'multicore', tr: 'Çok Damarlı (Multicore)', cond: 4, shielded: false, twisted: false },
    { id: 'shielded-multicore', tr: 'Ekranlı Çok Damarlı', cond: 4, shielded: true, twisted: false }
  ];

  const AWG_OPTIONS = ['32', '30', '28', '26', '24', '22', '20', '18', '16', '14', '12', '10', '8'];

  /* Serbest uç terminal tipleri */
  const TERMINAL_TYPES = [
    { id: 'loose', tr: 'Açık Uç (Loose Wire End)', symbol: 'open-end' },
    { id: 'ring', tr: 'Halka Uç (Ring Terminal)', symbol: 'ring-terminal', stud: true },
    { id: 'spade', tr: 'Çatal Uç (Spade / Fork)', symbol: 'spade-terminal', stud: true },
    { id: 'ferrule', tr: 'Yüksük (Ferrule / Bootlace)', symbol: 'ferrule' },
    { id: 'faston-m', tr: 'Erkek Hızlı Bağlantı (Male Quick Connect)', symbol: 'faston-male' },
    { id: 'faston-f', tr: 'Dişi Hızlı Bağlantı (Female Quick Connect)', symbol: 'faston-female' },
    /* Katalog kaydı: HLibrary.TERMINAL_LIBRARY -> 'hatko-sf1d-63' (Hatko 04006).
     * Teknik değerler orada tutulur; doğrulanmayan alanlar null bırakılmıştır. */
    { id: 'faston-f-sf1d', tr: 'Dişi Faston 6,3 mm — SF1D (Hatko 04006)', symbol: 'faston-female', catalogId: 'hatko-sf1d-63' },
    { id: 'pin-term', tr: 'Pim Uç (Pin Terminal)', symbol: 'pin-terminal' },
    { id: 'butt', tr: 'Ek Manşonu (Butt Splice)', symbol: 'butt-splice' },
    { id: 'banana', tr: 'Muz Fiş (Banana Plug)', symbol: 'banana-plug' },
    { id: 'alligator', tr: 'Timsah Klips (Alligator Clip)', symbol: 'alligator-clip' },
    { id: 'cap', tr: 'Yalıtımlı Kapak (Heat Shrink Cap)', symbol: 'heatshrink-cap' },
    { id: 'blade', tr: 'Bıçak Uç (Blade Terminal)', symbol: 'faston-male' }
  ];

  /* Demet üzerindeki nokta tipleri */
  const NODE_TYPES = [
    { id: 'breakout', tr: 'Dallanma Noktası (Breakout)' },
    { id: 'splice', tr: 'Ek Noktası (Splice)' },
    { id: 'junction', tr: 'Birleşme Noktası (Junction)' },
    { id: 'ground', tr: 'Topraklama Noktası (Ground Stud)' },
    { id: 'shieldTie', tr: 'Ekran Bağlantı Noktası (Shield Tie)' }
  ];

  const SPLICE_METHODS = [
    { id: 'crimp', tr: 'Kıvırma (Crimp - Raychem/DR25)' },
    { id: 'solder', tr: 'Lehim + Isıyla Daralan' },
    { id: 'ultrasonic', tr: 'Ultrasonik Kaynak' },
    { id: 'solder-sleeve', tr: 'Lehimli Manşon (Solder Sleeve)' }
  ];

  /* Hat üstü elemanlar */
  const COMPONENT_TYPES = [
    { id: 'diode', tr: 'Diyot', pins: ['A', 'K'], polar: true },
    { id: 'resistor', tr: 'Direnç', pins: ['1', '2'], polar: false },
    { id: 'capacitor', tr: 'Kondansatör', pins: ['+', '-'], polar: true },
    { id: 'fuse', tr: 'Sigorta', pins: ['1', '2'], polar: false },
    { id: 'ferrite', tr: 'Ferrit Bilezik', pins: ['1', '2'], polar: false },
    { id: 'thermistor', tr: 'Termistör (NTC/PTC)', pins: ['1', '2'], polar: false },
    { id: 'led', tr: 'LED', pins: ['A', 'K'], polar: true },
    { id: 'tvs', tr: 'TVS / Transil', pins: ['1', '2'], polar: false },
    { id: 'relay', tr: 'Röle', pins: ['A1', 'A2', 'COM', 'NO', 'NC'], polar: false },
    { id: 'switch', tr: 'Anahtar', pins: ['1', '2'], polar: false }
  ];

  const COMP_PREFIX = {
    diode: 'D', resistor: 'R', capacitor: 'C', fuse: 'F', ferrite: 'FB',
    thermistor: 'RT', led: 'DS', tvs: 'VR', relay: 'K', switch: 'S'
  };

  const BOOT_TYPES = [
    { id: 'none', tr: 'Yok' },
    { id: 'straight', tr: 'Düz Buşon (Straight Boot)', angle: 0 },
    { id: 'angle45', tr: '45° Buşon', angle: 45 },
    { id: 'angle90', tr: '90° Buşon', angle: 90 },
    { id: 'heatshrink', tr: 'Isıyla Daralan Buşon (Heat Shrink Boot)', angle: 0 },
    { id: 'molded', tr: 'Kalıplı Buşon (Molded Boot)', angle: 0 }
  ];

  const BACKSHELL_TYPES = [
    { id: 'none', tr: 'Yok' },
    { id: 'straight', tr: 'Düz Backshell', angle: 0 },
    { id: 'angle45', tr: '45° Backshell', angle: 45 },
    { id: 'angle90', tr: '90° Backshell', angle: 90 },
    { id: 'emi-band', tr: 'EMI Bantlı Backshell (Band-Strap)', angle: 0, emi: true },
    { id: 'emi-shrink', tr: 'EMI Isıyla Daralan Sonlandırma', angle: 0, emi: true },
    { id: 'strain-relief', tr: 'Gerilim Azaltıcılı Backshell (Strain Relief)', angle: 0 },
    { id: 'self-locking', tr: 'Kendinden Kilitli Backshell', angle: 0 }
  ];

  const SLEEVE_TYPES = [
    { id: 'none', tr: 'Yok' },
    { id: 'braid', tr: 'Örgü Kılıf (Braided Sleeving)' },
    { id: 'heatshrink', tr: 'Isıyla Daralan Makaron (Heat Shrink Tube)' },
    { id: 'spiral', tr: 'Spiral Sarım (Spiral Wrap)' },
    { id: 'convoluted', tr: 'Konvolüt Boru (Convoluted Tubing)' },
    { id: 'tape', tr: 'Kablo Bandı (Harness Tape)' },
    { id: 'emi-braid', tr: 'EMI Ekran Örgüsü (Shielding Braid)' }
  ];

  /* Ad çözümlemesi için yardımcı */
  function labelOf(list, id, fallback) {
    const e = list.find((x) => x.id === id);
    return e ? e.tr : (fallback != null ? fallback : (id || ''));
  }

  /* ================= Fabrika fonksiyonları ================= */

  function makePin(opts) {
    opts = opts || {};
    return {
      id: opts.id || nextId('pin'),
      index: opts.index != null ? opts.index : 0,
      num: opts.num != null ? String(opts.num) : '',
      cavity: opts.cavity || '',
      group: opts.group || '',
      isShell: !!opts.isShell,
      contactType: opts.contactType || 'pin',
      contactSize: opts.contactSize || '',
      contactPN: opts.contactPN || '',
      crimpTool: opts.crimpTool || '',
      sealed: opts.sealed !== false,
      signal: opts.signal || '',
      netClass: opts.netClass || '',
      note: opts.note || ''
    };
  }

  function defaultShell(opts) {
    opts = opts || {};
    return {
      present: opts.present !== false,
      size: opts.size || '',
      style: opts.style || '',
      keying: opts.keying || 'N',
      material: opts.material || '',
      finish: opts.finish || '',
      groundable: opts.groundable !== false,
      pinId: null
    };
  }

  /* Pin numaralandırma ayarları — ayrıntılı davranış core/numbering.js içinde. */
  function defaultNumbering(opts) {
    opts = opts || {};
    return {
      scheme: opts.scheme || 'numeric',
      start: opts.start || 1,
      order: opts.order || 'row',
      prefix: opts.prefix || '',
      suffix: opts.suffix || '',
      reverse: !!opts.reverse,
      rowSize: opts.rowSize || 10,
      customLabels: opts.customLabels || [],
      groups: opts.groups || []
    };
  }

  /* Her aksesuar malzeme listesinde ayrı bir sipariş kalemidir; bu yüzden
     üretici parça numarasının yanında kendi EHSİM stok numarasını da taşır
     (ehsimStockNo). Varsayılan BOŞTUR — numara uydurulmaz. */
  function defaultAccessories(opts) {
    opts = opts || {};
    return {
      boot: { type: opts.bootType || 'none', partNumber: opts.bootPartNumber || '', ehsimStockNo: opts.bootEhsimStockNo || '', lengthMm: opts.bootLengthMm || 0 },
      backshell: { type: opts.backshellType || 'none', partNumber: opts.backshellPartNumber || '', ehsimStockNo: opts.backshellEhsimStockNo || '', emiBand: false, strainRelief: false },
      dustCover: { present: false, partNumber: '', ehsimStockNo: '', lanyard: false },
      lockRing: { present: false, partNumber: '', ehsimStockNo: '', type: '' },
      jamNut: { present: false, partNumber: '', ehsimStockNo: '' },
      grommet: { present: false, partNumber: '', ehsimStockNo: '' },
      sealingPlug: { partNumber: '', ehsimStockNo: '', qty: 0 },
      label: { partNumber: '', ehsimStockNo: '', text: '' }
    };
  }

  function addConnector(state, opts) {
    opts = opts || {};
    const pinCount = opts.pinCount != null ? opts.pinCount : 4;
    const conn = {
      id: nextId('conn'),
      /* Ref Des BENZERSİZ üretilir. Eskiden dizi uzunluğundan türetiliyordu
         ('J' + length+1); araya silme girdiğinde çakışıyordu (3 konektörden
         ortadaki silinince yeni konektör yine J3 oluyordu). Elle verilen değer
         de kullanımdaysa ilk boş numaraya kaydırılır — bkz. uniqueRefDes. */
      refDes: uniqueRefDes(state, opts.refDes, 'J'),
      name: opts.name || '',
      partNumber: opts.partNumber || '',
      /* EHSİM'in kendi iç stok numarası. Üreticinin parça numarasından
         (partNumber) bağımsızdır; ikisi birlikte tutulur. Varsayılanı BOŞTUR. */
      ehsimStockNo: opts.ehsimStockNo || '',
      manufacturer: opts.manufacturer || '',
      family: opts.family || '',
      libraryId: opts.libraryId || '',
      gender: opts.gender || 'pin',
      mountType: opts.mountType || 'plug',
      symbol: opts.symbol || 'circular-plug',
      faceLayout: opts.faceLayout || 'circular',
      faceView: opts.faceView || 'mating',
      shell: defaultShell(opts.shell),
      numbering: defaultNumbering(opts.numbering),
      accessories: defaultAccessories(opts),
      breakoutMm: opts.breakoutMm != null ? opts.breakoutMm : 30,
      stripLengthMm: opts.stripLengthMm != null ? opts.stripLengthMm : 6,
      x: opts.x != null ? opts.x : 100 + state.connectors.length * 60,
      y: opts.y != null ? opts.y : 100 + state.connectors.length * 40,
      pins: []
    };
    for (let i = 0; i < pinCount; i++) {
      conn.pins.push(makePin({
        index: i,
        num: String(i + 1),
        contactType: conn.gender === 'socket' ? 'socket' : 'pin'
      }));
    }
    if (conn.shell.present) attachShellPin(conn);
    state.connectors.push(conn);
    return conn;
  }

  /* Shell, bağlanabilir bir "pin" olarak listeye eklenir (ekran / şase bağlantısı). */
  function attachShellPin(conn) {
    let sp = conn.pins.find((p) => p.isShell);
    if (!sp) {
      sp = makePin({ isShell: true, num: 'SH', contactType: 'shell', signal: 'SHIELD', sealed: false });
      conn.pins.push(sp);
    }
    conn.shell.pinId = sp.id;
    return sp;
  }

  function detachShellPin(conn) {
    conn.pins = conn.pins.filter((p) => !p.isShell);
    conn.shell.pinId = null;
  }

  function signalPins(conn) {
    return conn.pins.filter((p) => !p.isShell);
  }

  function shellPin(conn) {
    return conn.pins.find((p) => p.isShell) || null;
  }

  function resizeConnectorPins(conn, newCount) {
    newCount = Math.max(1, Math.min(256, newCount || 1));
    const sig = signalPins(conn);
    if (newCount > sig.length) {
      for (let i = sig.length; i < newCount; i++) {
        const p = makePin({ index: i, num: String(i + 1), contactType: conn.gender === 'socket' ? 'socket' : 'pin' });
        const shellIdx = conn.pins.findIndex((x) => x.isShell);
        if (shellIdx >= 0) conn.pins.splice(shellIdx, 0, p);
        else conn.pins.push(p);
      }
    } else if (newCount < sig.length) {
      const keep = new Set(sig.slice(0, newCount).map((p) => p.id));
      conn.pins = conn.pins.filter((p) => p.isShell || keep.has(p.id));
    }
    signalPins(conn).forEach((p, i) => { p.index = i; });
  }

  function addTerminal(state, opts) {
    opts = opts || {};
    const t = {
      id: nextId('term'),
      refDes: uniqueRefDes(state, opts.refDes, 'E'),
      type: opts.type || 'loose',
      partNumber: opts.partNumber || '',
      ehsimStockNo: opts.ehsimStockNo || '',
      manufacturer: opts.manufacturer || '',
      studSize: opts.studSize || '',
      awgRange: opts.awgRange || '',
      insulation: opts.insulation || '',
      crimpTool: opts.crimpTool || '',
      signal: opts.signal || '',
      note: opts.note || '',
      x: opts.x != null ? opts.x : 300,
      y: opts.y != null ? opts.y : 300
    };
    state.terminals.push(t);
    return t;
  }

  function addNode(state, opts) {
    opts = opts || {};
    const type = opts.type || 'breakout';
    const prefix = type === 'splice' ? 'SP' : (type === 'ground' ? 'GND' : (type === 'shieldTie' ? 'SHT' : 'BP'));
    const n = {
      id: nextId('node'),
      refDes: uniqueRefDes(state, opts.refDes, prefix),
      type: type,
      method: opts.method || 'crimp',
      partNumber: opts.partNumber || '',
      ehsimStockNo: opts.ehsimStockNo || '',
      sleevePartNumber: opts.sleevePartNumber || '',
      note: opts.note || '',
      x: opts.x != null ? opts.x : 400,
      y: opts.y != null ? opts.y : 300
    };
    state.nodes.push(n);
    return n;
  }

  function addComponent(state, opts) {
    opts = opts || {};
    const typeDef = COMPONENT_TYPES.find((t) => t.id === (opts.type || 'diode')) || COMPONENT_TYPES[0];
    const prefix = COMP_PREFIX[typeDef.id] || 'X';
    const c = {
      id: nextId('comp'),
      refDes: uniqueRefDes(state, opts.refDes, prefix),
      type: typeDef.id,
      value: opts.value || '',
      partNumber: opts.partNumber || '',
      ehsimStockNo: opts.ehsimStockNo || '',
      manufacturer: opts.manufacturer || '',
      rating: opts.rating || '',
      note: opts.note || '',
      x: opts.x != null ? opts.x : 450,
      y: opts.y != null ? opts.y : 380,
      pins: typeDef.pins.map((label, i) => makePin({ index: i, num: label, contactType: 'lead' }))
    };
    state.components.push(c);
    return c;
  }

  function addCable(state, opts) {
    opts = opts || {};
    const def = CABLE_TYPES.find((t) => t.id === (opts.type || 'single')) || CABLE_TYPES[0];
    const count = opts.conductorCount != null ? opts.conductorCount : def.cond;
    const cable = {
      id: nextId('cable'),
      refDes: uniqueRefDes(state, opts.refDes, 'W'),
      partNumber: opts.partNumber || '',
      ehsimStockNo: opts.ehsimStockNo || '',
      manufacturer: opts.manufacturer || '',
      type: def.id,
      shielded: opts.shielded != null ? opts.shielded : def.shielded,
      twisted: opts.twisted != null ? opts.twisted : def.twisted,
      twistPerMeter: opts.twistPerMeter || '',
      jacketColor: HColors.parse(opts.jacketColor || 'BK'),
      odMm: opts.odMm || 0,
      impedanceOhm: opts.impedanceOhm || '',
      conductors: []
    };
    const palette = ['WH', 'BK', 'RD', 'GN', 'BU', 'YE', 'BN', 'OG', 'VT', 'GY'];
    for (let i = 0; i < count; i++) {
      cable.conductors.push({
        id: nextId('cond'),
        num: String(i + 1),
        awg: opts.awg || '22',
        color: HColors.parse(palette[i % palette.length]),
        isShield: false
      });
    }
    if (cable.shielded) {
      cable.conductors.push({ id: nextId('cond'), num: 'SH', awg: '', color: HColors.parse('SR'), isShield: true });
    }
    state.cables.push(cable);
    return cable;
  }

  function addWire(state, opts) {
    opts = opts || {};
    const w = {
      id: nextId('wire'),
      endA: opts.endA,
      endB: opts.endB,
      cableId: opts.cableId || null,
      conductorId: opts.conductorId || null,
      label: opts.label || '',
      labelOverride: !!opts.labelOverride,
      cableType: opts.cableType || 'single',
      awg: opts.awg || '22',
      color: HColors.parse(opts.color || ''),
      shielded: !!opts.shielded,
      twisted: !!opts.twisted,
      twistPerMeter: opts.twistPerMeter || '',
      /* Ekran sonlandırma yalnızca ekranlı damarda anlamlıdır; ekransız
         damarda boş kalır (bkz. core/wirerules.js alan kuralları). Eski
         projelerde bu alan hiç bulunmaz, okuyan taraf '' varsaymalıdır. */
      shieldTermination: opts.shieldTermination || '',
      lengthMode: opts.lengthMode || 'manual',
      lengthMm: opts.lengthMm != null ? opts.lengthMm : 300,
      route: opts.route || [],
      partNumber: opts.partNumber || '',
      ehsimStockNo: opts.ehsimStockNo || '',
      sleeveType: opts.sleeveType || 'none',
      markerText: opts.markerText || '',
      currentA: opts.currentA || '',
      voltageV: opts.voltageV || '',
      notes: opts.notes || ''
    };
    state.wires.push(w);
    return w;
  }

  function addSegment(state, opts) {
    opts = opts || {};
    const s = {
      id: nextId('seg'),
      refDes: uniqueRefDes(state, opts.refDes, 'S'),
      fromRef: opts.fromRef || null,
      toRef: opts.toRef || null,
      lengthMm: opts.lengthMm != null ? opts.lengthMm : 0,
      sleeveType: opts.sleeveType || 'none',
      sleevePartNumber: opts.sleevePartNumber || '',
      /* Demet parçasının tek sipariş kalemi kılıfıdır; buradaki stok numarası
         o kılıfa aittir. */
      ehsimStockNo: opts.ehsimStockNo || '',
      note: opts.note || ''
    };
    state.segments.push(s);
    return s;
  }

  /* ================= Damar grupları (bükümlü çift / üçlü / demet) =================
   *
   * BÜKÜMLÜLÜK TEK BİR KABLONUN ÖZELLİĞİ DEĞİLDİR. Bükümlü çift, iki (veya daha
   * fazla) damarın birbirine sarılmasıyla oluşan bir İLİŞKİDİR. Bu nedenle büküm
   * bilgisi state.wireGroups içinde ayrı bir varlık olarak tutulur.
   *
   * wire.twisted alanı KALDIRILMADI; artık grup üyeliğinden TÜRETİLEN bir yansıma
   * olarak korunuyor. Böylece çizim (render/wiredrawing.js), PDF tablosu ve test
   * planı gibi eski tüketiciler ile v1/v2 proje dosyaları hiç bozulmadan çalışır.
   *
   * Grup düzeyindeki 'shielded' alanı ORTAK ekranı (grubun etrafındaki tek ekran)
   * anlatır; üye kabloların wire.shielded alanına bilerek yazılmaz — o alan
   * kablonun kendi ekranını ifade eder ve DRC / test planı onu ayrı yorumlar.
   */

  const WIRE_GROUP_TYPES = [
    { id: 'twisted-pair', tr: 'Bükümlü Çift (Twisted Pair)', minWires: 2, maxWires: 2, twisted: true, prefix: 'TP' },
    { id: 'twisted-triple', tr: 'Bükümlü Üçlü (Twisted Triple)', minWires: 3, maxWires: 3, twisted: true, prefix: 'TT' },
    { id: 'twisted-quad', tr: 'Bükümlü Dörtlü (Twisted Quad)', minWires: 4, maxWires: 4, twisted: true, prefix: 'TQ' },
    /* maxWires === null -> üst sınır yok */
    { id: 'bundle', tr: 'Damar Demeti (Bundle)', minWires: 2, maxWires: null, twisted: false, prefix: 'BD' },
    { id: 'shielded-group', tr: 'Ortak Ekranlı Grup (Shielded Group)', minWires: 2, maxWires: null, twisted: false, prefix: 'SG' }
  ];

  function wireGroupType(id) {
    return WIRE_GROUP_TYPES.find((t) => t.id === id) || null;
  }

  function isTwistedGroupType(id) {
    const d = wireGroupType(id);
    return !!(d && d.twisted);
  }

  /* SAVUNMACI ERİŞİM: eski projelerde (ve core/migrate.js normalizeV2 dizisinde yer
     almadığı için) state.wireGroups tanımsız olabilir. Buradaki tüm fonksiyonlar
     diziyi bu kapı üzerinden okur; hiçbiri eksik alanda çökmez. */
  function wireGroupList(state) {
    if (!state) return [];
    if (!Array.isArray(state.wireGroups)) state.wireGroups = [];
    return state.wireGroups;
  }

  function findWireGroup(state, id) {
    return wireGroupList(state).find((g) => g.id === id) || null;
  }

  /* Bir kablonun üye olduğu tüm gruplar */
  function groupsOfWire(state, wireId) {
    if (!wireId) return [];
    return wireGroupList(state).filter((g) => Array.isArray(g.wireIds) && g.wireIds.indexOf(wireId) >= 0);
  }

  /* Bir kablonun bükümünü grup üyeliğinden yeniden türetir.
     Grup üyeliği hiç değişmemiş kablolara DOKUNULMAZ (eski projelerde elle
     işaretlenmiş wire.twisted değerleri bu sayede korunur). */
  function refreshWireTwist(state, wireId) {
    const w = findWire(state, wireId);
    if (!w) return;
    const twistGroups = groupsOfWire(state, wireId).filter((g) => isTwistedGroupType(g.type));
    w.twisted = twistGroups.length > 0;
    const stepped = twistGroups.find((g) => g.twistPerMeter);
    if (stepped) w.twistPerMeter = stepped.twistPerMeter;
  }

  /* Grubun tüm üyelerinin türetilmiş alanlarını tazeler */
  function syncWireGroupMembers(state, group) {
    if (!group || !Array.isArray(group.wireIds)) return;
    group.wireIds.forEach((id) => refreshWireTwist(state, id));
  }

  /* Grup referansı da TEK isim uzayını paylaşır (TP1 ile konektör TP1 çakışır),
     bu yüzden tip başına sayım yerine benzersizlik üzerinden üretilir. */
  function nextGroupRefDes(state, def) {
    return uniqueRefDes(state, '', (def && def.prefix) || 'G');
  }

  function addWireGroup(state, opts) {
    opts = opts || {};
    const def = wireGroupType(opts.type) || WIRE_GROUP_TYPES[0];
    /* Yinelenen kimlikler burada temizlenir; doğrulama yine de uyarır. */
    const ids = [];
    (Array.isArray(opts.wireIds) ? opts.wireIds : []).forEach((id) => {
      if (id && ids.indexOf(id) < 0) ids.push(id);
    });
    const g = {
      id: nextId('wgrp'),
      refDes: uniqueRefDes(state, opts.refDes, (def && def.prefix) || 'G'),
      type: def.id,
      wireIds: ids,
      twistPerMeter: opts.twistPerMeter || '',
      shielded: opts.shielded != null ? !!opts.shielded : (def.id === 'shielded-group'),
      shieldTermination: opts.shieldTermination || '',
      note: opts.note || ''
    };
    wireGroupList(state).push(g);
    syncWireGroupMembers(state, g);
    return g;
  }

  function removeWireGroup(state, id) {
    const g = findWireGroup(state, id);
    if (!g) return null;
    const members = (g.wireIds || []).slice();
    state.wireGroups = wireGroupList(state).filter((x) => x.id !== id);
    /* Grup kalkınca üyelerin bükümü geri alınır — başka bir büküm grubunda
       kalmadıkları sürece wire.twisted false olur. */
    members.forEach((wid) => refreshWireTwist(state, wid));
    return g;
  }

  /* Üye sayısı tipin altına düştüğünde ne yapılacağı — GEREKÇE:
   *   • 0 veya 1 damar kalıyorsa grup fiziksel olarak anlamsızdır (tek damar
   *     kendi kendine sarılamaz), grup SİLİNİR.
   *   • 2+ damar kalıyorsa grup SİLİNMEZ, 'bundle' (demet) tipine düşürülür.
   *     Sebep: kalan damarlar hâlâ birlikte gidiyor olabilir ve grubun notu /
   *     ekran sonlandırma bilgisi kullanıcının girdiği veridir — sessizce
   *     atılmamalı. Öte yandan 3 damarlı bir büküm 2 damar kalınca kendiliğinden
   *     "bükümlü çift" sayılamaz: büküm adımı ve imalat yöntemi değişir. Bu
   *     yüzden nötr 'bundle' tipine düşürülür ve büküm iddiası kaldırılır;
   *     kullanıcı isterse denetçiden yeniden bükümlü çift tanımlar.
   */
  function reconcileGroupSize(state, group) {
    if (!group) return 'yok';
    const def = wireGroupType(group.type);
    const ids = Array.isArray(group.wireIds) ? group.wireIds : (group.wireIds = []);
    if (ids.length < 2) {
      removeWireGroup(state, group.id);
      return 'silindi';
    }
    if (def && ids.length < def.minWires && group.type !== 'bundle') {
      group.type = 'bundle';
      syncWireGroupMembers(state, group);
      return 'demete-dusuruldu';
    }
    syncWireGroupMembers(state, group);
    return 'korundu';
  }

  /* Kabloları gruplardan çıkarır (kablo silindiğinde veya elle çıkarıldığında) */
  function detachWiresFromGroups(state, wireIds) {
    const ids = Array.isArray(wireIds) ? wireIds : [wireIds];
    if (!ids.length) return;
    wireGroupList(state).slice().forEach((g) => {
      if (!Array.isArray(g.wireIds)) { g.wireIds = []; return; }
      const before = g.wireIds.length;
      g.wireIds = g.wireIds.filter((id) => ids.indexOf(id) < 0);
      if (g.wireIds.length !== before) reconcileGroupSize(state, g);
    });
    ids.forEach((id) => refreshWireTwist(state, id));
  }

  /* Tek bir kabloyu tek bir gruptan çıkarır */
  function removeWireFromGroup(state, groupId, wireId) {
    const g = findWireGroup(state, groupId);
    if (!g) return 'yok';
    g.wireIds = (g.wireIds || []).filter((id) => id !== wireId);
    const res = reconcileGroupSize(state, g);
    refreshWireTwist(state, wireId);
    return res;
  }

  function addWireToGroup(state, groupId, wireId) {
    const g = findWireGroup(state, groupId);
    if (!g || !wireId) return null;
    if (!Array.isArray(g.wireIds)) g.wireIds = [];
    if (g.wireIds.indexOf(wireId) < 0) g.wireIds.push(wireId);
    syncWireGroupMembers(state, g);
    return g;
  }

  function wireGroupLabel(state, group) {
    if (!group) return '';
    const def = wireGroupType(group.type);
    const name = def ? def.tr.split(' (')[0] : (group.type || 'Grup');
    const n = (group.wireIds || []).length;
    let s = name + ': ' + (group.refDes || '—') + ' — ' + n + ' damar';
    if (group.twistPerMeter) s += ', ' + group.twistPerMeter;
    if (group.shielded) s += ', ortak ekranlı';
    return s;
  }

  function validateWireGroup(state, group) {
    const errors = [];
    if (!group || typeof group !== 'object') return { ok: false, errors: ['Damar grubu nesnesi yok.'] };

    const def = wireGroupType(group.type);
    if (!def) errors.push('Bilinmeyen damar grubu tipi: ' + group.type);

    const ids = Array.isArray(group.wireIds) ? group.wireIds : [];
    if (!ids.length) errors.push('Grupta hiç damar yok.');

    /* Yinelenen üye */
    const seen = {};
    ids.forEach((id) => {
      if (seen[id]) errors.push('Aynı kablo grupta birden fazla kez var: ' + id);
      seen[id] = true;
    });

    /* Var olmayan kablo */
    ids.forEach((id) => {
      if (!findWire(state, id)) errors.push('Kablo bulunamadı: ' + id);
    });

    if (def) {
      if (ids.length < def.minWires) {
        errors.push(def.tr + ' en az ' + def.minWires + ' damar gerektirir (şu an ' + ids.length + ').');
      }
      if (def.maxWires != null && ids.length > def.maxWires) {
        errors.push(def.tr + ' en fazla ' + def.maxWires + ' damar alabilir (şu an ' + ids.length + ').');
      }
      /* Bir damar aynı anda yalnızca TEK bir büküm grubunda olabilir; bükümlü
         bir çift, ayrıca bir demetin (bundle) içinde yer alabilir. */
      if (def.twisted) {
        ids.forEach((id) => {
          const others = groupsOfWire(state, id)
            .filter((g) => g.id !== group.id && isTwistedGroupType(g.type));
          if (others.length) {
            const w = findWire(state, id);
            const nm = w ? computeWireLabel(state, w) : id;
            errors.push('Kablo birden fazla büküm grubunda olamaz: ' + nm +
              ' → ' + others.map((g) => g.refDes || g.id).join(', '));
          }
        });
      }
    }
    return { ok: errors.length === 0, errors: errors };
  }

  /* Tüm grupları tutarlı hale getirir: var olmayan üyeleri atar, yinelenenleri
     temizler, küçülen grupları kurala göre düşürür/siler, bükümü tazeler.
     Eski / elle düzenlenmiş dosyalar için savunma katmanıdır. */
  function syncWireGroups(state) {
    wireGroupList(state).slice().forEach((g) => {
      if (!Array.isArray(g.wireIds)) g.wireIds = [];
      const clean = [];
      g.wireIds.forEach((id) => {
        if (id && clean.indexOf(id) < 0 && findWire(state, id)) clean.push(id);
      });
      g.wireIds = clean;
      if (!wireGroupType(g.type)) g.type = 'bundle';
      reconcileGroupSize(state, g);
    });
    return wireGroupList(state);
  }

  /* ================= Referans tanımlayıcı (Ref Des) benzersizliği =============
   *
   * TEK İSİM UZAYI: konektör, terminal, demet noktası, eleman, kablo, demet
   * parçası ve damar grubu AYNI havuzu paylaşır. Konektör J1 ile terminal J1
   * çakışır — imalatta ikisi de "J1" diye çağrılır.
   *
   * KARŞILAŞTIRMA: baştaki/sondaki boşluklar atılır ve Türkçe kurallarına göre
   * büyük harfe çevrilir; "j1", " J1 " ve "J1" AYNI sayılır. Boş değer geçersizdir.
   *
   * ÜRETİM: fabrikalar (addConnector, addCable…) numarayı artık dizi
   * uzunluğundan türetmez — silme sonrası çakışırdı. Hepsi uniqueRefDes'ten
   * ilk BOŞ numarayı ister. Elle verilen (opts.refDes) değer de kullanımdaysa
   * sessizce ilk boş numaraya kaydırılır: programatik yollarda (çoğaltma, hazır
   * kablaj takımı, kütüphaneden ekleme) kullanıcıya soracak bir an yoktur ve
   * çakışan bir referans üretmek kabul edilemez.
   *
   * ELLE DÜZENLEME denetçiden yapılır ve farklı davranır — bkz. setRefDes.
   */

  const REFDES_COLLECTIONS = ['connectors', 'terminals', 'nodes', 'components', 'cables', 'segments'];

  /* Çakışma karşılaştırma anahtarı. */
  function refDesKey(v) {
    return String(v == null ? '' : v).trim().toLocaleUpperCase('tr');
  }

  /* Ref Des taşıyan tüm varlıklar (savunmacı: eksik diziler atlanır). */
  function refDesEntries(state) {
    const out = [];
    REFDES_COLLECTIONS.forEach((k) => {
      const list = (state && Array.isArray(state[k])) ? state[k] : [];
      list.forEach((o) => { if (o) out.push(o); });
    });
    wireGroupList(state).forEach((g) => { if (g) out.push(g); });
    return out;
  }

  function allRefDes(state) {
    const out = [];
    refDesEntries(state).forEach((o) => { if (o.refDes) out.push(String(o.refDes)); });
    return out;
  }

  /* "J12" -> "J" ; sondaki sayı atılır, kalan yoksa '' */
  function refDesPrefixOf(refDes) {
    return String(refDes == null ? '' : refDes).trim().replace(/\d+$/, '');
  }

  /* Bu Ref Des halihazırda kullanılıyor mu?
     excludeId verilirse o varlık (düzenlenen öğenin kendisi) sayılmaz. */
  function isRefDesTaken(state, refDes, excludeId) {
    const key = refDesKey(refDes);
    if (!key) return false;
    return refDesEntries(state).some((o) => o.id !== excludeId && refDesKey(o.refDes) === key);
  }

  function nextRefDes(state, prefix) {
    return uniqueRefDes(state, '', prefix);
  }

  /* İstenen değeri benzersiz hale getirir:
     · istenen değer boş değilse ve boştaysa aynen döner (kırpılmış hâliyle),
     · aksi hâlde ön ekten (verilen prefix ya da istenen değerin harf kısmı)
       ilk kullanılmayan numara üretilir. */
  function uniqueRefDes(state, desired, prefix, excludeId) {
    const want = String(desired == null ? '' : desired).trim();
    if (want && !isRefDesTaken(state, want, excludeId)) return want;
    const p = String(prefix || refDesPrefixOf(want) || 'X');
    const used = {};
    refDesEntries(state).forEach((o) => {
      if (o.id !== excludeId) used[refDesKey(o.refDes)] = true;
    });
    let n = 1;
    while (used[refDesKey(p + n)]) n++;
    return p + n;
  }

  /* ---- Denetçiden ELLE düzenleme ----
   *
   * DAVRANIŞ KARARI: çakışan / boş değer KABUL EDİLMEZ, eski değer korunur ve
   * kullanıcıya Türkçe gerekçe döner. Sessizce benzersize çevirmek (J1 -> J2)
   * seçilmedi: kullanıcı elle yazdığı referansı bilinçli olarak istiyor,
   * altından değiştirmek şemayla imalat evrakı arasında sessiz bir sapma yaratır.
   *
   * DOĞRULAMA ANI: bu fonksiyon her TUŞ VURUŞUNDA değil, ONAYDA (Enter / odak
   * kaybı) çağrılmak üzere tasarlandı. Sebebi: "J10" yazarken ara durum "J1"dir
   * ve J1 kullanımdadır; her vuruşta müdahale edilseydi kullanıcı hedeflediği
   * değeri yazamazdı. Arayüz tarafı bu sözleşmeye uyar (ui/inspector.js).
   *
   * Dönen: { ok, value, reason, previous, trimmed } */
  function setRefDes(state, entity, value) {
    if (!entity || typeof entity !== 'object') {
      return { ok: false, value: '', reason: 'Düzenlenecek varlık bulunamadı.', previous: '', trimmed: false };
    }
    const previous = entity.refDes == null ? '' : String(entity.refDes);
    const raw = String(value == null ? '' : value);
    const want = raw.trim();
    if (!want) {
      return { ok: false, value: previous, reason: 'Referans tanımlayıcı boş bırakılamaz.', previous: previous, trimmed: false };
    }
    if (isRefDesTaken(state, want, entity.id)) {
      return {
        ok: false, value: previous, previous: previous, trimmed: false,
        reason: '"' + want + '" referansı projede zaten kullanılıyor. ' +
          'Büyük/küçük harf ve baştaki/sondaki boşluk farkı çakışmayı ortadan kaldırmaz.'
      };
    }
    entity.refDes = want;
    return { ok: true, value: want, reason: '', previous: previous, trimmed: want !== raw };
  }

  /* Projedeki tüm çakışmaları raporlar (denetçi / DRC bilgilendirmesi için).
     Veriyi DEĞİŞTİRMEZ — eski projeler açılırken sessizce düzeltilmemelidir.
     Dönen: [{ key, refDes, count, ids }] */
  function refDesConflicts(state) {
    const byKey = {};
    refDesEntries(state).forEach((o) => {
      const key = refDesKey(o.refDes);
      if (!key) return;
      if (!byKey[key]) byKey[key] = { key: key, refDes: String(o.refDes).trim(), count: 0, ids: [] };
      byKey[key].count++;
      byKey[key].ids.push(o.id);
    });
    return Object.keys(byKey).map((k) => byKey[k]).filter((x) => x.count > 1);
  }

  /* ================= Sorgular ================= */

  const COLLECTIONS = {
    connector: 'connectors',
    terminal: 'terminals',
    node: 'nodes',
    component: 'components',
    cable: 'cables'
  };

  const KIND_LABELS = {
    connector: 'Konektör',
    terminal: 'Terminal',
    node: 'Demet Noktası',
    component: 'Eleman',
    cable: 'Kablo',
    wire: 'Kablo Bağlantısı'
  };

  function findEntity(state, kind, id) {
    const key = COLLECTIONS[kind];
    if (!key || !state[key]) return null;
    return state[key].find((e) => e.id === id) || null;
  }

  function findConnector(state, id) { return findEntity(state, 'connector', id); }
  function findTerminal(state, id) { return findEntity(state, 'terminal', id); }
  function findNode(state, id) { return findEntity(state, 'node', id); }
  function findComponent(state, id) { return findEntity(state, 'component', id); }
  function findCable(state, id) { return findEntity(state, 'cable', id); }
  function findWire(state, id) { return state.wires.find((w) => w.id === id) || null; }

  function findPin(state, kind, refId, pinId) {
    const e = findEntity(state, kind, refId);
    if (!e || !e.pins) return null;
    return e.pins.find((p) => p.id === pinId) || null;
  }

  /* Bir uç noktasının kısa etiketi, sinyali ve referansı */
  function endpointInfo(state, end) {
    const none = { label: '?', short: '?', signal: '', refDes: '?', pinNum: '-', kind: '' };
    if (!end) return none;
    const e = findEntity(state, end.kind, end.refId);
    if (!e) return none;

    if (end.kind === 'connector' || end.kind === 'component') {
      const p = (e.pins || []).find((x) => x.id === end.pinId);
      if (!p) return { kind: end.kind, refDes: e.refDes, pinNum: '?', signal: '', label: e.refDes + '-?', short: e.refDes };
      return {
        kind: end.kind,
        refDes: e.refDes,
        pinNum: p.num,
        signal: p.signal || '',
        isShell: !!p.isShell,
        label: e.refDes + '-' + p.num,
        short: e.refDes + '-' + p.num
      };
    }
    if (end.kind === 'terminal') {
      return {
        kind: 'terminal', refDes: e.refDes, pinNum: '-', signal: e.signal || '',
        label: e.refDes + ' (' + labelOf(TERMINAL_TYPES, e.type) + ')',
        short: e.refDes
      };
    }
    if (end.kind === 'node') {
      return {
        kind: 'node', refDes: e.refDes, pinNum: '-', signal: '',
        label: e.refDes + ' (' + labelOf(NODE_TYPES, e.type) + ')',
        short: e.refDes
      };
    }
    return none;
  }

  function computeWireLabel(state, wire) {
    if (wire.labelOverride && wire.label) return wire.label;
    const a = endpointInfo(state, wire.endA);
    const b = endpointInfo(state, wire.endB);
    const sigA = (a.signal || '').trim();
    const sigB = (b.signal || '').trim();
    if (sigA && sigB) return sigA === sigB ? sigA : (sigA + '_' + sigB);
    if (sigA) return sigA;
    if (sigB) return sigB;
    return (a.short || a.label) + '_' + (b.short || b.label);
  }

  /* Bir varlığı ve ona bağlı tüm kabloları siler */
  function removeEntity(state, kind, id) {
    const key = COLLECTIONS[kind];
    if (!key) return;
    state[key] = state[key].filter((e) => e.id !== id);
    const dropped = state.wires.filter((w) =>
      (w.endA && w.endA.kind === kind && w.endA.refId === id) ||
      (w.endB && w.endB.kind === kind && w.endB.refId === id)).map((w) => w.id);
    state.wires = state.wires.filter((w) => dropped.indexOf(w.id) < 0);
    state.wires.forEach((w) => {
      if (w.route) w.route = w.route.filter((r) => r !== id);
    });
    state.segments = state.segments.filter((s) =>
      !(s.fromRef && s.fromRef.refId === id) && !(s.toRef && s.toRef.refId === id));
    /* Silinen kablolar damar gruplarından da düşer */
    detachWiresFromGroups(state, dropped);
  }

  function removeWire(state, id) {
    state.wires = state.wires.filter((w) => w.id !== id);
    detachWiresFromGroups(state, [id]);
  }

  /* Bir pine bağlı kablolar */
  function wiresAtPin(state, kind, refId, pinId) {
    return state.wires.filter((w) =>
      (w.endA && w.endA.kind === kind && w.endA.refId === refId && w.endA.pinId === pinId) ||
      (w.endB && w.endB.kind === kind && w.endB.refId === refId && w.endB.pinId === pinId));
  }

  /* Bir varlığa bağlı tüm kablolar (pin ayrımı olmadan) */
  function wiresAtEntity(state, kind, refId) {
    return state.wires.filter((w) =>
      (w.endA && w.endA.kind === kind && w.endA.refId === refId) ||
      (w.endB && w.endB.kind === kind && w.endB.refId === refId));
  }

  /* Kanvasta konumu olan tüm varlıklar */
  function placedEntities(state) {
    const out = [];
    state.connectors.forEach((e) => out.push({ kind: 'connector', obj: e }));
    state.terminals.forEach((e) => out.push({ kind: 'terminal', obj: e }));
    state.nodes.forEach((e) => out.push({ kind: 'node', obj: e }));
    state.components.forEach((e) => out.push({ kind: 'component', obj: e }));
    return out;
  }

  /* Kablonun etkin rengi: damara bağlıysa damarın rengi, değilse kendi rengi */
  function wireColor(state, wire) {
    if (wire.cableId && wire.conductorId) {
      const cab = findCable(state, wire.cableId);
      if (cab) {
        const cond = cab.conductors.find((c) => c.id === wire.conductorId);
        if (cond) return cond.color;
      }
    }
    return wire.color || { base: '', stripe: '' };
  }

  function wireAwg(state, wire) {
    if (wire.cableId && wire.conductorId) {
      const cab = findCable(state, wire.cableId);
      if (cab) {
        const cond = cab.conductors.find((c) => c.id === wire.conductorId);
        if (cond && cond.awg) return cond.awg;
      }
    }
    return wire.awg || '';
  }

  /* ================= Boş proje ================= */

  function createEmpty() {
    const today = new Date().toISOString().slice(0, 10);
    return {
      schemaVersion: SCHEMA_VERSION,
      appVersion: (window.HVersion && HVersion.APP_VERSION) || '2.0.0',
      meta: {
        projectName: 'Yeni Harness Projesi',
        description: '',
        partNumber: '999-99-9999-99',
        /* EHSİM'in kendi iç parça numarası. Müşteri/proje parça numarasından
           (partNumber) bağımsızdır. Varsayılanı BOŞTUR: gerçek numara
           bilinmediği için yer tutucu uydurulmaz. */
        ehsimPartNumber: '',
        drawingNumber: '999-99-9999-99WW',
        revision: '-',
        date: today,
        platform: '',
        sheetSize: 'A3',
        scale: 'YOK',
        cageCode: '',
        classification: 'HİZMETE ÖZEL',
        pageNoText: '001 / 001',
        drawnBy: '',
        designerName: '',
        groupLeader: '',
        configuration: '',
        quality: '',
        projectManager: '',
        units: 'mm',
        lengthTolerance: '±10'
      },
      connectors: [],
      terminals: [],
      nodes: [],
      components: [],
      cables: [],
      wires: [],
      wireGroups: [],
      segments: [],
      revisionHistory: [
        { id: nextId('rev'), no: '-', date: today, bs: '-', tr: '-', description: 'İlk Yayın' }
      ],
      /* Varsayılan imalat notları BİLEREK AZDIR: okunmayan uzun not listesi,
       * gerçekten iş değiştiren notun da atlanmasına yol açar. Ölçüt "tezgâhta
       * ne yapılacağını değiştiriyor mu" — değiştirmiyorsa nota gerek yok.
       *
       * Kaldırıldı: "Kullanılan tüm malzemeler RoHS standardına uygun
       * olmalıdır." — tedarik şartnamesinin konusudur, operatörün yaptığı işi
       * değiştirmez; askerî kablajda ayrıca muafiyet kapsamına girebilir.
       *
       * IPC/WHMA-A-620 çağrısı KALDI: kabul kriterlerinin dayandığı işçilik
       * standardıdır, kaldırılırsa muayene neyi esas alacağını kaybeder.
       *
       * Kaldırıldı: "Tüm kablo uzunlukları mm cinsindendir, aksi belirtilmedikçe
       * tolerans ±10 mm." — aynı bilgi montaj çiziminin kendi not bloğunda
       * (Not 1) yazıyor ve iki not aynı yaprakta yan yana basılıyordu. Ölçü
       * birimi ve toleransı bildirmek resmin işidir, imalat notunun değil. */
      manufacturingNotes: [
        'Kablo demetini IPC/WHMA-A-620 standardına uygun olarak imal edin.',
        'Kıvırma işlemleri kalibreli el aletiyle yapılacak, her uç çekme testine tabi tutulacaktır.'
      ],
      assemblySteps: [
        { id: nextId('step'), order: 1, text: 'Tüm konektörleri ve kabloları bu dokümandaki referans tanımlayıcılarla (Ref Des) karşılaştırarak doğrulayın.' },
        { id: nextId('step'), order: 2, text: 'Kablo demetini oluşturmadan önce tüm kabloları belirtilen uzunluklara kesin ve uç işlemesi (stripping) yapın.' },
        { id: nextId('step'), order: 3, text: 'Ekranlı kablolarda ekran (shield) bağlantısını belirtilen konektör pinine veya gövdeye (chassis ground) lehimleyin/sıkın.' },
        { id: nextId('step'), order: 4, text: 'Tüm kıvrık (crimp) bağlantıları çekme testi (pull test) ile kontrol edin.' },
        { id: nextId('step'), order: 5, text: 'Demet üzerinde uygun aralıklarla kablo tutucu/örgü (braided sleeving) ve etiketleme uygulayın.' }
      ],
      bom: [],
      testPlan: [],
      view: { zoom: 1, panX: 0, panY: 0, grid: true, snap: true, gridSize: 10 }
    };
  }

  window.HSchema = {
    SCHEMA_VERSION, nextId, clone, labelOf,
    GENDERS, MOUNT_TYPES, VIEW_SIDES, CABLE_TYPES, AWG_OPTIONS,
    TERMINAL_TYPES, NODE_TYPES, SPLICE_METHODS, COMPONENT_TYPES, COMP_PREFIX,
    BOOT_TYPES, BACKSHELL_TYPES, SLEEVE_TYPES, WIRE_GROUP_TYPES, COLLECTIONS, KIND_LABELS,
    makePin, defaultNumbering, attachShellPin, detachShellPin, signalPins, shellPin,
    addConnector, resizeConnectorPins, addTerminal, addNode, addComponent, addCable, addWire, addSegment,
    findEntity, findConnector, findTerminal, findNode, findComponent, findCable, findWire, findPin,
    endpointInfo, computeWireLabel, removeEntity, removeWire, wiresAtPin, wiresAtEntity,
    placedEntities, wireColor, wireAwg,
    allRefDes, nextRefDes, refDesKey, refDesPrefixOf, isRefDesTaken, uniqueRefDes,
    setRefDes, refDesConflicts,
    wireGroupType, isTwistedGroupType, wireGroupList, addWireGroup, removeWireGroup,
    findWireGroup, groupsOfWire, validateWireGroup, wireGroupLabel,
    addWireToGroup, removeWireFromGroup, detachWiresFromGroups,
    syncWireGroupMembers, syncWireGroups, refreshWireTwist,
    createEmpty
  };
})();
