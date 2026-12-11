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
    { id: 'pin', tr: 'Erkek (Pin)', en: 'Male (Pin)' },
    { id: 'socket', tr: 'Dişi (Soket)', en: 'Female (Socket)' },
    { id: 'herm', tr: 'Aynı Tip Kontakla Eşleşen', en: 'Hermaphroditic' }
  ];

  const MOUNT_TYPES = [
    { id: 'plug', tr: 'Fiş', en: 'Plug' },
    { id: 'receptacle', tr: 'Panel Tipi Konektör', en: 'Receptacle / Panel Mount' },
    { id: 'inline', tr: 'Kablo Üzerine Takılan', en: 'In-line' },
    { id: 'header', tr: 'Devre Kartı Üzerine Takılan', en: 'Board Header' }
  ];

  const VIEW_SIDES = [
    { id: 'mating', tr: 'Kontak Tarafı (Ön Görünüş)', en: 'Mating Side (Front View)' },
    { id: 'rear', tr: 'Kablo Tarafı (Arka Görünüş)', en: 'Wire Side (Rear View)' }
  ];

  const CABLE_TYPES = [
    { id: 'single', tr: 'Tek Damar', en: 'Single Conductor', cond: 1, shielded: false, twisted: false },
    { id: 'twisted-pair', tr: 'Bükümlü Çift', en: 'Twisted Pair', en: 'Twisted Pair', cond: 2, shielded: false, twisted: true },
    { id: 'stp', tr: 'Ekranlı Bükümlü Çift (STP)', en: 'Shielded Twisted Pair (STP)', cond: 2, shielded: true, twisted: true },
    { id: 'twisted-triple', tr: 'Bükümlü Üçlü', en: 'Twisted Triple', en: 'Twisted Triple', cond: 3, shielded: false, twisted: true },
    { id: 'shielded-triple', tr: 'Ekranlı Bükümlü Üçlü', en: 'Shielded Twisted Triple', cond: 3, shielded: true, twisted: true },
    { id: 'coax', tr: 'Koaksiyel / RF (Coax)', en: 'Coaxial / RF (Coax)', cond: 1, shielded: true, twisted: false },
    { id: 'ribbon', tr: 'Şerit Kablo', en: 'Ribbon Cable', cond: 10, shielded: false, twisted: false },
    { id: 'shielded-single', tr: 'Ekranlı Tek Damar', en: 'Shielded Single Conductor', cond: 1, shielded: true, twisted: false },
    { id: 'multicore', tr: 'Çok Damarlı', en: 'Multicore', cond: 4, shielded: false, twisted: false },
    { id: 'shielded-multicore', tr: 'Ekranlı Çok Damarlı', en: 'Shielded Multicore', cond: 4, shielded: true, twisted: false }
  ];

  const AWG_OPTIONS = ['32', '30', '28', '26', '24', '22', '20', '18', '16', '14', '12', '10', '8'];

  /* Serbest uç terminal tipleri */
  const TERMINAL_TYPES = [
    { id: 'loose', tr: 'Bağlantı Parçası Takılmamış Kablo Ucu', en: 'Loose Wire End', symbol: 'open-end' },
    { id: 'ring', tr: 'Halka Kablo Pabucu', en: 'Ring Terminal', symbol: 'ring-terminal', stud: true },
    { id: 'spade', tr: 'Çatal Kablo Pabucu', en: 'Spade / Fork Terminal', symbol: 'spade-terminal', stud: true },
    { id: 'ferrule', tr: 'Kablo Ucu Yüksüğü', en: 'Ferrule / Bootlace', symbol: 'ferrule' },
    { id: 'faston-m', tr: 'Faston Tipi Erkek Terminal', en: 'Male Quick Connect', symbol: 'faston-male' },
    { id: 'faston-f', tr: 'Faston Tipi Dişi Terminal', en: 'Female Quick Connect', symbol: 'faston-female' },
    /* Katalog kaydı: HLibrary.TERMINAL_LIBRARY -> 'hatko-sf1d-63' (Hatko 04006).
     * Teknik değerler orada tutulur; doğrulanmayan alanlar null bırakılmıştır. */
    { id: 'faston-f-sf1d', tr: 'Dişi Faston 6,3 mm — SF1D (Hatko 04006)', en: 'Female Faston 6.3 mm — SF1D (Hatko 04006)', symbol: 'faston-female', catalogId: 'hatko-sf1d-63' },
    { id: 'pin-term', tr: 'Pim Tipi Kablo Ucu', en: 'Pin Terminal', symbol: 'pin-terminal' },
    { id: 'butt', tr: 'Düz Ek Manşonu (Butt Splice)', en: 'Butt Splice', symbol: 'butt-splice' },
    /* NEDEN EK MANŞONUNUN YANINDA, HALKA/ÇATAL UÇLARIN ARASINDA DEĞİL
     *   Liste kullanıcıya açılır menüde BU SIRAYLA gösteriliyor; manşon
     *   tipleri bir arada durmalı ki seçim sırasında gruplama anlamlı kalsın.
     *
     * NEDEN AYRI TİP, 'butt' YETMİYOR
     *   data/library.js'teki MIL-S-83519 lehimli manşon kaydı, listede karşılığı
     *   olmadığı için 'butt'a bağlanmıştı: ekran sonlandırma tezgâhta düz bir
     *   kablo eki gibi görünüyordu. Askeri demette bunlar AYRI imalat
     *   adımlarıdır (biri iletkeni ekler, öteki ekranı gövdeye/drenaj teline
     *   sonlandırır); aynı gösterilmesi yanlış işçiliğe yol açar.
     *
     * SEMBOL ALANI ZORUNLU: render/symbols.js symbolForTerminal() eşleşme
     * bulamazsa SESSİZCE 'open-end'e düşer — yani kanvasa yanlış şekil çizilir
     * ve hiçbir yerde hata görünmez. 'shield-terminator' SYMBOLS içinde
     * tanımlıdır; tests/connectorfit-test.js bu bağı bekçiler. */
    { id: 'shield-term', tr: 'Ekran Sonlandırma Manşonu (MIL-S-83519)', en: 'Shield Terminator (MIL-S-83519)', symbol: 'shield-terminator' },
    { id: 'banana', tr: 'Banana', en: 'Banana Plug', symbol: 'banana-plug' },
    { id: 'alligator', tr: 'Krokodil', en: 'Alligator Clip', symbol: 'alligator-clip' },
    { id: 'cap', tr: 'Isıyla Daralan Kablo Ucu Kapağı', en: 'Heat Shrink Cap', symbol: 'heatshrink-cap' },
    { id: 'blade', tr: 'Yassı Terminal (Blade)', en: 'Blade Terminal', symbol: 'faston-male' }
  ];

  /* Demet üzerindeki nokta tipleri */
  const NODE_TYPES = [
    { id: 'breakout', tr: 'Kablo Dallanma Noktası', en: 'Breakout' },
    { id: 'splice', tr: 'Kablo Ekleme Noktası', en: 'Splice' },
    { id: 'junction', tr: 'Birleşme Noktası', en: 'Junction' },
    { id: 'ground', tr: 'Topraklama Bağlantı Noktası', en: 'Ground Stud' },
    { id: 'shieldTie', tr: 'Ekran Bağlantı Noktası', en: 'Shield Tie' }
  ];

  const SPLICE_METHODS = [
    { id: 'crimp', tr: 'Sıkmalı Ek (Crimp)', en: 'Crimp' },
    { id: 'solder', tr: 'Lehim + Isıyla Daralan Makaron', en: 'Solder + Heat Shrink' },
    { id: 'ultrasonic', tr: 'Ultrasonik Kaynak', en: 'Ultrasonic Weld' },
    { id: 'solder-sleeve', tr: 'Lehimli Ek Manşonu (Solder Sleeve)', en: 'Solder Sleeve' }
  ];

  /* Hat üstü elemanlar */
  const COMPONENT_TYPES = [
    { id: 'diode', tr: 'Diyot', en: 'Diode', pins: ['A', 'K'], polar: true },
    { id: 'resistor', tr: 'Direnç', en: 'Resistor', pins: ['1', '2'], polar: false },
    { id: 'capacitor', tr: 'Kondansatör', en: 'Capacitor', pins: ['+', '-'], polar: true },
    { id: 'fuse', tr: 'Sigorta', en: 'Fuse', pins: ['1', '2'], polar: false },
    { id: 'ferrite', tr: 'Ferrit Bilezik', en: 'Ferrite Bead', pins: ['1', '2'], polar: false },
    { id: 'thermistor', tr: 'Termistör (NTC/PTC)', en: 'Thermistor (NTC/PTC)', pins: ['1', '2'], polar: false },
    { id: 'led', tr: 'LED', en: 'LED', pins: ['A', 'K'], polar: true },
    { id: 'tvs', tr: 'TVS / Transil', en: 'TVS / Transil', pins: ['1', '2'], polar: false },
    { id: 'relay', tr: 'Röle', en: 'Relay', pins: ['A1', 'A2', 'COM', 'NO', 'NC'], polar: false },
    { id: 'switch', tr: 'Anahtar', en: 'Switch', pins: ['1', '2'], polar: false }
  ];

  const COMP_PREFIX = {
    diode: 'D', resistor: 'R', capacitor: 'C', fuse: 'F', ferrite: 'FB',
    thermistor: 'RT', led: 'DS', tvs: 'VR', relay: 'K', switch: 'S'
  };

  const BOOT_TYPES = [
    { id: 'none', tr: 'Yok', en: 'None', en: 'None' },
    { id: 'straight', tr: 'Düz Kablo Çıkış Kılıfı', en: 'Straight Boot', angle: 0 },
    { id: 'angle45', tr: '45° Kablo Çıkış Kılıfı', en: '45° Boot', angle: 45 },
    { id: 'angle90', tr: '90° Kablo Çıkış Kılıfı', en: '90° Boot', angle: 90 },
    { id: 'heatshrink', tr: 'Isıyla Daralan Kablo Çıkış Kılıfı', en: 'Heat Shrink Tube', en: 'Heat Shrink Boot', angle: 0 },
    { id: 'molded', tr: 'Kalıplı Kablo Çıkış Kılıfı', en: 'Molded Boot', angle: 0 }
  ];

  const BACKSHELL_TYPES = [
    { id: 'none', tr: 'Yok', en: 'None', en: 'None' },
    { id: 'straight', tr: 'Düz Arka Kapak', en: 'Straight Backshell', angle: 0 },
    { id: 'angle45', tr: '45° Arka Kapak', en: '45° Backshell', angle: 45 },
    { id: 'angle90', tr: '90° Arka Kapak', en: '90° Backshell', angle: 90 },
    { id: 'emi-band', tr: 'EMI Bantlı Arka Kapak', en: 'EMI Band-Strap Backshell', angle: 0, emi: true },
    { id: 'emi-shrink', tr: 'EMI Isıyla Daralan Sonlandırma', en: 'EMI Heat-Shrink Termination', angle: 0, emi: true },
    { id: 'strain-relief', tr: 'Kablo Tutucu Kelepçeli Arka Kapak', en: 'Strain Relief Backshell', angle: 0 },
    { id: 'self-locking', tr: 'Kendinden Kilitli Arka Kapak', en: 'Self-Locking Backshell', angle: 0 }
  ];

  const SLEEVE_TYPES = [
    { id: 'none', tr: 'Yok', en: 'None' },
    { id: 'braid', tr: 'Örgü Koruma Kılıfı', en: 'Braided Sleeving' },
    { id: 'heatshrink', tr: 'Isıyla Daralan Makaron', en: 'Heat Shrink Tube' },
    { id: 'spiral', tr: 'Spiral Koruma Kılıfı', en: 'Spiral Wrap' },
    { id: 'convoluted', tr: 'Körüklü Koruma Borusu', en: 'Convoluted Tubing' },
    { id: 'tape', tr: 'Kablo Demeti Sarma Bandı', en: 'Harness Tape' },
    { id: 'emi-braid', tr: 'Elektromanyetik Koruma Örgüsü', en: 'EMI Shielding Braid' }
  ];

  /* Ad çözümlemesi için yardımcı */
  function labelOf(list, id, fallback) {
    const e = list.find((x) => x.id === id);
    return e ? e.tr : (fallback != null ? fallback : (id || ''));
  }

  /* Aynı listeden BELİRTİLEN DİLDE etiket.
   *
   * labelOf() BİLEREK olduğu gibi bırakıldı: arayüzün her yerinde çağrılıyor ve
   * üçüncü parametresi 'fallback'tir — oraya dil eklemek her çağrıyı sessizce
   * bozardı (dil kodu fallback sanılırdı). Bu yüzden dil isteyen çağıran ayrı
   * bir fonksiyon kullanır; iki fonksiyon AYNI listeyi okur, veri tek yerdedir.
   *
   * İngilizce karşılığı (en) tanımlı değilse TÜRKÇESİ döner: yarım çevrilmiş
   * bir liste yüzünden boş etiket basmaktansa Türkçe etiket basmak yeğdir
   * (aynı gerekçe için bkz. core/i18n.js, eksik çeviri politikası). */
  function labelIn(list, id, lang, fallback) {
    const e = list.find((x) => x.id === id);
    if (!e) return fallback != null ? fallback : (id || '');
    return (lang === 'en' && e.en) ? e.en : e.tr;
  }

  /* ================= Fabrika fonksiyonları ================= */

  function isPhysicalTerminal(terminal) {
    return Boolean(terminal && terminal.type !== 'loose' && !terminal.temporaryCableEnd);
  }

  function isPhysicalNode(node) {
    if (!node) return false;
    return (node.type === 'splice' && ['crimp', 'solder-sleeve'].includes(node.method)) ||
      Boolean(String(node.partNumber || '').trim() || String(node.ehsimStockNo || '').trim()) ||
      (node.massG != null && String(node.massG).trim() !== '' && Number.isFinite(Number(node.massG)) &&
       Number(node.massG) >= 0);
  }

  function connectorTermination(connector, pin) {
    if (!connector) return 'crimp';
    const symbol = connector.symbol;
    if (symbol === 'terminal-block-spring') return 'spring';
    if (symbol === 'terminal-block' || symbol === 'barrier-strip') return 'screw';
    if (symbol === 'terminal-block-plug') return 'clamp';
    const method = pin?.terminationMethod || pin?.contactStyle ||
      connector.terminationMethod || connector.contactStyle;
    if (['solder', 'solder-cup'].includes(method)) return 'solder';
    if (['press-fit', 'pc-tail', 'integral', 'idc'].includes(method)) return 'integral';
    if (['screw', 'spring', 'clamp', 'crimp'].includes(method)) return method;
    if (/(?:^|-)solder(?:-|$)/.test(connector.libraryId || '')) return 'solder';
    return 'crimp';
  }

  function hasSeparateContact(connector, pin) {
    const method = connectorTermination(connector, pin);
    return method === 'crimp' || (method === 'solder' && Boolean(String(pin?.contactPN || '').trim()));
  }

  function terminalTermination(terminal) {
    if (!isPhysicalTerminal(terminal)) return '';
    if (terminal.type === 'cap') return 'seal';
    if (terminal.type === 'shield-term' || terminal.terminationMethod === 'solder') return 'solder';
    if (['screw', 'spring', 'clamp', 'integral'].includes(terminal.terminationMethod)) return terminal.terminationMethod;
    return 'crimp';
  }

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
      /* Kesim uzunluğu payları — bkz. core/cutlength.js.
         breakoutMm    : demet dallanma noktasından konektörün ARKASINA kadar
                         olan mesafe; güzergâh boyuna DAHİL DEĞİLDİR.
         stripLengthMm : kontak namlusunda tüketilen soyulmuş uç boyu. */
      breakoutMm: opts.breakoutMm != null ? opts.breakoutMm : 30,
      stripLengthMm: opts.stripLengthMm != null ? opts.stripLengthMm : 6,
      /* Kütle (gram). null = BİLİNMİYOR — 0 ile karıştırılmamalıdır; kütle
         raporu bilinmeyen parçayı toplama katmaz (bkz. core/mass.js). */
      massG: opts.massG != null ? opts.massG : null,
      /* pointMap, adaptör grubundaki mantıksal pin numaralarını taşır.
         İsteğe bağlı physicalPointMap, fiziksel cihaz noktalarını pin ID'leriyle
         eşler. Eski projelerde testAdapter veya fiziksel eşleme bulunmayabilir. */
      testAdapter: opts.testAdapter || { adapterId: '', pointMap: {} },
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

  /* ================= PİN SAYISI DEĞİŞTİRME (tek giriş noktası) =================
   *
   *   setPinCount(state, conn, newCount, opts) -> rapor
   *
   * NEDEN resizeConnectorPins'İN ÜSTÜNE BİR KATMAN
   *   resizeConnectorPins pinleri EKLER/SİLER, hepsi bu. Bilmediği üç şey var:
   *   silinen pine bağlı KABLO ne olacak, yeni pinler hangi ŞEMAYA göre
   *   etiketlenecek, kütüphane BAĞI kopacak mı. Bu üçü çağıranlara bırakılırsa
   *   kanvastaki +/− düğmesi biri, denetçideki alan başkası yapar ve kullanıcı
   *   aynı işlemin iki farklı sonucunu görür. resizeConnectorPins SİLİNMEDİ:
   *   düğüm/etiket üretmeyen saf boyutlandırma hâlâ ona gerekiyor (kütüphane
   *   kaydı uygulanırken data/library.js onu doğrudan çağırıyor) ve mevcut
   *   testler ona dayanıyor. Yeni yol bu; ikinci bir yol açılmadı, VAR OLAN
   *   yolun üstüne bir kapı kondu.
   *
   * VARSAYILAN GÜVENLİDİR: KABLOLU PİN SESSİZCE SİLİNMEZ
   *   opts.wires verilmemişse ve silinecek pinlerin kablosu varsa işlem
   *   YAPILMAZ; rapor `needsConfirm: true` ile döner ve HİÇBİR ŞEY değişmez.
   *   Reddedilen alternatif 1 — varsayılan 'delete': kullanıcının çizdiği
   *   bağlantıyı onay almadan siler; geri alınabilir olması onu görünür
   *   yapmaz, kullanıcı kaybettiğini fark etmez.
   *   Reddedilen alternatif 2 — varsayılan 'keep': kablo, artık var olmayan
   *   bir pin kimliğine bakar. Model bozulur; core/drc.js bunu "pin bulunamadı"
   *   diye yakalar ama tasarım o ana kadar yanlış görünür. 'keep' yine de
   *   AÇIKÇA istenebilir (kullanıcı kabloyu başka pine taşımak isteyebilir);
   *   varsayılan olamaz.
   *
   * GERİ ALMA
   *   Bu fonksiyon HHistory ÇAĞIRMAZ — şemadaki hiçbir fonksiyon çağırmaz;
   *   anlık görüntüyü düzenleme bittikten sonra çağıran taraf (app.js onChange)
   *   alır. Tek bir çağrı içinde pin sayısı da, kopan bağın temizlediği alanlar
   *   da değiştiği için TEK Ctrl+Z hepsini birden geri getirir. Bu yüzden
   *   çağıran, bu işlemden sonra onChange'i BİR KEZ çağırmalıdır: iki ayrı
   *   çağrı (biri pin, biri kütüphane) iki ayrı geri alma adımı üretir ve
   *   kullanıcı parça numarasını elle geri yazmak zorunda kalır.
   *
   * opts:
   *   entry   kütüphane kaydı (verilmezse conn.libraryId üzerinden aranır)
   *   detach  true/false ile karar ZORLANIR; verilmezse HConnectorFit karar verir
   *   wires   'delete' | 'keep'  (verilmezse: kablolu pin varsa onay istenir)
   *   force   true ise kablolu pin onayı ARANMAZ ve kablolar silinir
   *           (wires:'delete' ile aynı; ayrı ad, çağrı yerinde niyeti okutur)
   */
  function setPinCount(state, conn, newCount, opts) {
    opts = opts || {};
    const res = {
      ok: false, changed: false, from: 0, to: 0,
      detached: false, clearedFields: [],
      removedPins: [], removedWires: [], danglingWires: [],
      needsConfirm: false, warning: null
    };
    if (!state || !conn || !Array.isArray(conn.pins)) {
      res.warning = 'Konektör bulunamadı; pin sayısı değiştirilmedi.';
      return res;
    }

    const sig = signalPins(conn);
    const to = Math.floor(Number(newCount));
    res.from = sig.length;
    res.to = isFinite(to) ? to : sig.length;
    if (!isFinite(to) || to < 1 || to > 256) {
      res.warning = 'Pin sayısı 1 ile 256 arasında olmalıdır; değişiklik yapılmadı.';
      return res;
    }

    /* --- Veri kaybı kapısı. HConnectorFit YÜKLÜ OLMASA DA çalışır: kullanıcının
     * çizdiği bağlantının korunması başka bir modülün varlığına bağlanamaz. --- */
    const lost = to < sig.length ? sig.slice(to) : [];
    const wiredLost = lost.filter((p) => wiresAtPin(state, 'connector', conn.id, p.id).length);
    const mode = opts.force ? 'delete' : (opts.wires || '');
    if (wiredLost.length && mode !== 'delete' && mode !== 'keep') {
      res.needsConfirm = true;
      res.warning = 'Silinecek ' + lost.length + ' pinden ' + wiredLost.length +
        ' tanesinde kablo bağlı (' + wiredLost.map((p) => p.num || ('#' + (p.index + 1))).join(', ') +
        '); onay verilmeden değişiklik yapılmadı.';
      return res;
    }

    if (to === sig.length && opts.detach !== true) {
      res.ok = true;
      return res;   // değişiklik yok; boş bir geçmiş adımı üretilmesin
    }

    /* --- Bağ kopacak mı? --- */
    let entry = opts.entry;
    if (entry === undefined) {
      entry = (conn.libraryId && window.HLibrary && HLibrary.findById)
        ? HLibrary.findById(conn.libraryId) : null;
    }
    let detach = opts.detach;
    if (detach == null) {
      /* Karar HConnectorFit'in; o yoksa KARAR YOKTUR ve bağ koparılmaz.
       * "Emin değilsen sil" bir kural olamaz — silinen alan geri gelmez. */
      detach = false;
      if (conn.libraryId && window.HConnectorFit) {
        try {
          detach = !!HConnectorFit.pinCountChange(conn, to, entry, { state: state }).detach;
        } catch (e) { detach = false; }
      }
    }

    /* --- Uygulama --- */
    if (to < sig.length) {
      res.removedPins = lost.map((p) => ({ id: p.id, num: p.num, index: p.index }));
      if (mode === 'delete') {
        const drop = [];
        lost.forEach((p) => {
          wiresAtPin(state, 'connector', conn.id, p.id).forEach((w) => {
            if (drop.indexOf(w.id) < 0) drop.push(w.id);
          });
        });
        drop.forEach((id) => removeWire(state, id));
        res.removedWires = drop;
      } else {
        /* 'keep': kablolar duruyor, uçları artık var olmayan pini gösteriyor.
         * Sessiz bırakılmaz — raporda listelenir ve DRC bunu bulgu olarak
         * yakalar (bkz. core/drc.js "pin bulunamadı"). */
        lost.forEach((p) => {
          wiresAtPin(state, 'connector', conn.id, p.id).forEach((w) => {
            if (res.danglingWires.indexOf(w.id) < 0) res.danglingWires.push(w.id);
          });
        });
      }
    }

    const firstNew = sig.length;
    resizeConnectorPins(conn, to);
    if (to > firstNew) relabelNewPins(conn, firstNew);

    if (detach) {
      const plan = (window.HConnectorFit && HConnectorFit.detachPlan)
        ? HConnectorFit.detachPlan(conn, entry)
        /* Modül yoksa yalnızca bağın kendisi koparılır; hangi alanların
         * kayıttan geldiğine karar verecek bilgi burada yoktur. */
        : [{ key: 'libraryId', tr: 'Kütüphane Kaydı', value: String(conn.libraryId || '') }];
      applyClear(conn, plan);
      res.detached = true;
      res.clearedFields = plan;
    }

    res.ok = true;
    res.changed = true;
    return res;
  }

  /* Yalnızca YENİ eklenen pinleri konektörün numaralandırma şemasına göre
   * etiketler (core/numbering.js).
   *
   * NEDEN HNumbering.applyToConnector ÇAĞRILMIYOR
   *   O fonksiyon TÜM pinleri yeniden etiketler. Kullanıcı pin etiketlerini
   *   elle düzenlemiş olabilir (özel liste, atlanan pinler, üreticinin
   *   kendi düzeni); tek bir pin eklemek için hepsini ezmek, alakasız bir
   *   veriyi yok etmektir. Burada eski pinlere DOKUNULMAZ.
   *
   * ÇAKIŞMA KORUMASI
   *   Üretilen etiket mevcut bir etiketle çakışıyorsa yazılmaz ve
   *   resizeConnectorPins'in koyduğu sayısal varsayılan kalır. Gerekçe:
   *   'reverse', 'zigzag' ya da pin grupları devredeyken üretilen dizinin
   *   kuyruğu eski etiketlerle örtüşebilir; çift etiketli konektör, tezgâhta
   *   yanlış pine kıvrılan kablo demektir. Çakışma olduğunda sessizce
   *   güvenli tarafta kalınır — kullanıcı isterse denetçiden şemayı yeniden
   *   uygulayabilir. */
  function relabelNewPins(conn, firstNewIndex) {
    if (!window.HNumbering || !HNumbering.generate) return;
    const N = conn.numbering || {};
    /* Özel liste kullanıcının kendi yazdığı etiketlerdir; üretilmez. */
    if (N.scheme === 'custom') return;

    const pins = signalPins(conn);
    let labels;
    try {
      labels = HNumbering.generate(pins.length, {
        scheme: N.scheme, start: N.start, prefix: N.prefix, suffix: N.suffix,
        rowSize: N.rowSize
      });
    } catch (e) { return; }

    const used = {};
    pins.slice(0, firstNewIndex).forEach((p) => { used[String(p.num)] = true; });
    for (let i = firstNewIndex; i < pins.length; i++) {
      const l = labels[i];
      if (l && !used[l]) { pins[i].num = l; used[l] = true; }
    }
  }

  /* detachPlan'ın ürettiği alan listesini UYGULAR (hepsi boş metne çekilir).
   * Liste ile uygulama AYNI kaynaktan gelir; "şunlar temizlenecek" diyen
   * rapor ile gerçekte temizlenen alanların ayrışması böyle engellenir.
   *
   * VARSAYILAN BOŞ METİNDİR, null değil: temizlenen alanların çoğu metindir,
   * şemadaki açılış değerleri '' (bkz. addConnector) ve denetçideki açılır
   * liste boş kimliği '' seçeneğiyle eşleştirir; null yazmak orada 'null'
   * metnine dönüşürdü.
   *
   * KALEM KENDİ BOŞ DEĞERİNİ SÖYLEYEBİLİR (`clear` alanı): her alanın "boş"u
   * aynı değildir. Kütle için boş değer null'dır — core/mass.js null'ı
   * "BİLİNMİYOR" sayar ve 0'dan (ağırlıksız parça) ayırır; '' yazmak hem sayı
   * bekleyen tarafı bozar hem de eksik veri sayımını kaçırır. Tek bir "hepsi
   * '' olsun" kuralı, alan çeşitlendikçe sessizce yanlışlanırdı. */
  function applyClear(conn, plan) {
    (plan || []).forEach((f) => {
      const blank = Object.prototype.hasOwnProperty.call(f, 'clear') ? f.clear : '';
      const path = String(f.key || '').split('.');
      if (path.length === 1) { conn[path[0]] = blank; return; }
      let o = conn;
      for (let i = 0; i < path.length - 1; i++) {
        if (!o[path[i]] || typeof o[path[i]] !== 'object') return;
        o = o[path[i]];
      }
      o[path[path.length - 1]] = blank;
    });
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
      /* Namluda tüketilen soyulmuş uç boyu (mm). null = BİLİNMİYOR; kesim
         uzunluğu hesabı bu durumda proje düzeyindeki terminal payına düşer,
         o da boşsa sayı ÜRETİLMEZ (bkz. core/cutlength.js). */
      stripLengthMm: opts.stripLengthMm != null ? opts.stripLengthMm : null,
      massG: opts.massG != null ? opts.massG : null,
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
      massG: opts.massG != null ? opts.massG : null,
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
      massG: opts.massG != null ? opts.massG : null,
      /* Gömülü eleman TEST parametreleri. `value` / `rating` serbest metindir
         ve cihaza girilebilecek sayısal bir beklenti taşımaz; test cihazı
         tanımsız bir diyot/direnç bacağını kopuk ya da kaçak sayar. Bu blok
         o beklentiyi sayısal ve ayrı tutar:
           forwardV     diyot / LED ileri gerilimi (V)
           expectedOhm  direnç / termistör beklenen değeri (Ω)
           tolerancePct kabul toleransı (%)
           note         ölçüm koşulu (ör. test akımı)
         Varsayılanları BOŞTUR — değerler eleman veri sayfasından gelir,
         uydurulmaz. Okuyan taraf savunmacı olmalıdır. */
      test: opts.test || { forwardV: '', expectedOhm: '', tolerancePct: '', note: '' },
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

  /* ---- Güzergâh ara noktaları (kanvasta elle bükülen hat) ----
   *
   * Üç işlev de SAVUNMACI okur: alan hiç yoksa, dizi değilse ya da içinde
   * sayı olmayan bir girdi varsa boş dizi döner. Nedeni: bu alan v2.15.0'da
   * eklendi ve eski proje dosyalarında BULUNMAZ; açılışta dönüştürme
   * yapılmadığı için (bkz. addWire notu) tek savunma hattı okuyan taraftır. */

  function normWaypoints(list) {
    if (!Array.isArray(list)) return [];
    const out = [];
    list.forEach((p) => {
      if (!p) return;
      const x = Number(p.x), y = Number(p.y);
      if (!isFinite(x) || !isFinite(y)) return;
      out.push({ x: x, y: y });
    });
    return out;
  }

  function wireWaypoints(wire) {
    return normWaypoints(wire && wire.waypoints);
  }

  /* Yeni listeyi kabloya YAZAR; dönen değer, listenin gerçekten değişip
   * değişmediğidir (çağıran tarafın gereksiz onChange atmaması için). */
  function setWireWaypoints(wire, list) {
    if (!wire) return false;
    const next = normWaypoints(list);
    const cur = wireWaypoints(wire);
    const same = cur.length === next.length &&
      cur.every((p, i) => p.x === next[i].x && p.y === next[i].y);
    wire.waypoints = next;
    return !same;
  }

  function clearWireWaypoints(wire) {
    return setWireWaypoints(wire, []);
  }

  /* Tıpalar bağlantı olmayan pinlere numara sırasıyla atanır. Otomatik
   * kipte adet her bağlantı değişikliğinde aynı kaynaktan yeniden hesaplanır. */
  function sealingPlugStatus(state, conn) {
    const pins = conn && Array.isArray(conn.pins) ? conn.pins.filter((p) => p && !p.isShell) : [];
    const wires = state && Array.isArray(state.wires) ? state.wires.filter(Boolean) : [];
    const free = pins.filter((p) => p.required !== true && !p.contactInstalled && !wires.some((w) => [w.endA, w.endB].some((e) => e && e.kind === 'connector' && e.refId === conn.id && e.pinId === p.id)));
    const plug = (conn && conn.accessories || {}).sealingPlug || {};
    const qty = plug.autoFill ? free.length : Math.max(0, Math.floor(Number(plug.qty) || 0));
    return { qty, free, plugged: free.slice(0, qty), unfilled: free.slice(qty) };
  }

  function syncSealingPlugs(state) {
    (state.connectors || []).forEach((c) => {
      const plug = (c && c.accessories || {}).sealingPlug;
      if (plug && plug.autoFill) plug.qty = sealingPlugStatus(state, c).qty;
    });
  }

  /* Uç değişiminde damar kimliği ve imalat özellikleri korunur. Ek noktası
   * çoklu bağlantı kabul eder; konektörün sinyal pini tek damar kabul eder. */
  function canReconnectWire(state, wireId, side, end) {
    const w = findWire(state, wireId);
    if (!w || !['endA', 'endB'].includes(side)) return { ok: false, reason: 'Kablo ucu bulunamadı.' };
    const entity = end && findEntity(state, end.kind, end.refId);
    if (!entity) return { ok: false, reason: 'Hedef bulunamadı.' };
    if (end.kind === 'connector' || end.kind === 'component') {
      const pin = (entity.pins || []).find((p) => p.id === end.pinId);
      if (!pin) return { ok: false, reason: 'Hedef pin bulunamadı.' };
      if (!pin.isShell && wiresAtPin(state, end.kind, end.refId, end.pinId).some((x) => x.id !== w.id))
        return { ok: false, reason: 'Hedef pin dolu. Boş bir pin veya ek noktası seçin.' };
    }
    const other = w[side === 'endA' ? 'endB' : 'endA'];
    if (other && other.kind === end.kind && other.refId === end.refId && other.pinId === end.pinId)
      return { ok: false, reason: 'Kablonun iki ucu aynı noktaya bağlanamaz.' };
    return { ok: true };
  }

  function reconnectWire(state, wireId, side, end) {
    const result = canReconnectWire(state, wireId, side, end);
    if (!result.ok) return result;
    const w = findWire(state, wireId);
    const old = w[side];
    // Güzergâh sıfırlanmadan önce sadece doğrulanmış toplamı elle kipe taşı.
    if (isSegmentMode(w)) w.lengthMm = effectiveWireLength(state, w);
    w[side] = { kind: end.kind, refId: end.refId, pinId: end.pinId };
    w.waypoints = [];
    w.route = [];
    w.lengthMode = 'manual';
    if (old && old.kind === 'terminal') {
      const t = findTerminal(state, old.refId);
      if (t && t.temporaryCableEnd && !wiresAtEntity(state, 'terminal', t.id).length)
        removeEntity(state, 'terminal', t.id);
    }
    syncSealingPlugs(state);
    return { ok: true };
  }

  function disconnectWire(state, wireId, side) {
    const w = findWire(state, wireId);
    if (!w || !['endA', 'endB'].includes(side)) return false;
    const old = w[side], e = old && findEntity(state, old.kind, old.refId);
    if (e && e.temporaryCableEnd) return false;
    const t = addTerminal(state, { type: 'loose', x: (e ? e.x : 100) + 70, y: (e ? e.y : 100) + 70 });
    t.temporaryCableEnd = true;
    return reconnectWire(state, wireId, side, { kind: 'terminal', refId: t.id }).ok;
  }

  function wireStripLengthMm(wire, side) {
    const field = side === 'endA' ? 'stripLengthAMm' : side === 'endB' ? 'stripLengthBMm' : '';
    const raw = wire && wire[field];
    if (typeof raw !== 'number' && (typeof raw !== 'string' || !raw.trim())) return null;
    const value = Number(raw);
    return Number.isFinite(value) && value >= 0 ? value : null;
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
      /* UZUNLUK KİPİ — bkz. dosya sonundaki "Demet parçası" bölümü.
       *   'manual'  : lengthMm kullanıcının girdiği değerdir (VARSAYILAN).
       *   'segment' : boy, telin geçtiği demet parçalarının TOPLAMIDIR;
       *               lengthMm o toplamın yansımasıdır (wire.twisted deseni).
       * Varsayılan bilerek 'manual'dır: mevcut projelerde parça tanımı yoktur
       * ve boylar elle girilmiştir; açılışta kip değiştirilmez. */
      lengthMode: opts.lengthMode || 'manual',
      lengthMm: opts.lengthMm ?? null,
      /* Telin geçtiği ARA noktaların varlık kimlikleri, uçtan uca sırayla
         (ör. J1 → [BP1] → J2). Uçlar burada YER ALMAZ. */
      route: opts.route || [],
      /* ELLE KONMUŞ GÜZERGÂH ARA NOKTALARI — dünya koordinatı, uçtan uca sırayla.
       *
       * `route` ile KARIŞTIRILMAMALI: o, telin geçtiği VARLIKLARIN kimlik
       * listesidir (imalat verisi, uzunluk hesabına girer); bu ise kanvasta
       * çizilen hattın nereden büküleceğidir (çizim verisi, hiçbir hesaba
       * girmez). İkisi aynı alanda toplansaydı "bu nokta bir ek yeri mi yoksa
       * yalnızca çizim kıvrımı mı" sorusu bir daha ayrılamazdı.
       *
       * VARSAYILAN BOŞ DİZİ: alan boşken güzergâh kendiliğinden hesaplanır
       * (ortogonal otomatik yol). Eski projelerde alan HİÇ BULUNMAZ; okuyan
       * taraf `[]` varsaymalıdır — wireWaypoints() bunun için var.
       *
       * core/migrate.js'e EKLENMEDİ: gerekçe oradaki kütle alanı notuyla aynı.
       * Doldurmak hiçbir şey kazandırmaz (okuyan taraf zaten savunmacı okur),
       * karşılığında salt okuma beklenen bir açılışta her kabloyu değiştirir. */
      waypoints: normWaypoints(opts.waypoints),
      partNumber: opts.partNumber || '',
      ehsimStockNo: opts.ehsimStockNo || '',
      /* BİRİM KÜTLE — GRAM / METRE. Kullanıcının kendi tarttığı ya da üretici
       * kataloğundan doğruladığı değer.
       *
       * NEDEN VAR: kablo kütlesi data/wirespec.js'ten HESAPLANIR, ama katalog
       * bazı tiplerin (koaksiyeller: RG-316/178/179/400/142) birim ağırlığını
       * BİLMEDİĞİNİ söyler ve orada sayı UYDURULMAZ. O hâlde kullanıcının
       * elinde ölçülmüş bir değer varsa onu yazacak HİÇBİR YER YOKTU: Malzeme
       * Listesi "şu kalemlerin kütlesi eksik" diye listeliyor ama kablo satırı
       * için kapatma yolu göstermiyordu — çıkmaz sokak. Alan o sokağı açar.
       *
       * REDDEDİLEN ALTERNATİF: değeri data/wirespec.js'e yazmak. Oradaki
       * `massGm: null` bilinçli bir duruştur ("BİRİM AĞIRLIK BİLİNMİYOR ->
       * uydurulmadı"); katalog HERKES için doğru olmak zorundadır, tek bir
       * projede tartılan makara ise o projenin verisidir. Katalog kaydı ile
       * proje ölçümü aynı yere yazılırsa ikisi bir daha ayrılamaz.
       *
       * NEDEN ADI BİRİMİ TAŞIYOR: varlıklardaki `massG` GRAMDIR (parçanın
       * tamamı), bu alan GRAM/METREDİR. İkisi karıştırılırsa hata SESSİZDİR —
       * 450 mm'lik bir kabloda 3 g ile 3 g/m arasında 2.2 kat fark vardır ve
       * hiçbir şey uyarı vermez. Ortak `massG` adı bu karışıklığı davet
       * ederdi; ad, birimi okuyanın gözüne sokar.
       *
       * VARSAYILAN null, 0 DEĞİL: 0 g/m "bu kablonun ağırlığı yoktur" DİYE bir
       * iddiadır ve toplamı sessizce küçültür; null "bilmiyorum"dur ve
       * core/mass.js bilinmeyeni ayrıca sayar. Boş bırakılan alan iddia
       * üretmemelidir.
       *
       * ESKİ PROJELER: alan hiç bulunmaz. Okuyan taraf null varsayar
       * (core/mass.js savunmacı okur); core/migrate.js'e EKLENMEDİ — gerekçesi
       * orada kablo alanlarını dolduran fill() bloğunun başındadır.
       *
       * ÇOK DAMARLI KABLO: bu alan bir KABLO TAKIMININ damarında YOK SAYILIR;
       * kararın tamamı ve gerekçesi tek yerdedir — core/mass.js
       * `manualWireMassPerM`. Buraya kopyalanmadı ki iki yerde ayrışmasın. */
      massGPerM: opts.massGPerM != null ? opts.massGPerM : null,
      sleeveType: opts.sleeveType || 'none',
      markerText: opts.markerText || '',
      currentA: opts.currentA != null ? opts.currentA : '',
      voltageV: opts.voltageV || '',
      notes: opts.notes || ''
    };
    const stripA = wireStripLengthMm(opts, 'endA');
    const stripB = wireStripLengthMm(opts, 'endB');
    if (stripA !== null) w.stripLengthAMm = stripA;
    if (stripB !== null) w.stripLengthBMm = stripB;
    if (opts.currentDirection === 'a-to-b' || opts.currentDirection === 'b-to-a') {
      w.currentDirection = opts.currentDirection;
    }
    state.wires.push(w);
    return w;
  }

  /* Yönler uçların fiziksel sırasını izler. Yalnız A/B adları değiştiğinde
     aynı akım yönü ve güzergâhı korumak için sıralı verileri de ters çevir. */
  function swapWireEnds(wire) {
    const endA = wire.endA;
    wire.endA = wire.endB;
    wire.endB = endA;
    const stripA = wireStripLengthMm(wire, 'endA');
    const stripB = wireStripLengthMm(wire, 'endB');
    if (stripB !== null) wire.stripLengthAMm = stripB;
    else delete wire.stripLengthAMm;
    if (stripA !== null) wire.stripLengthBMm = stripA;
    else delete wire.stripLengthBMm;
    if (Array.isArray(wire.route)) wire.route = wire.route.slice().reverse();
    if (Array.isArray(wire.waypoints)) wire.waypoints = wire.waypoints.slice().reverse();
    if (wire.currentDirection === 'a-to-b') wire.currentDirection = 'b-to-a';
    else if (wire.currentDirection === 'b-to-a') wire.currentDirection = 'a-to-b';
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

  /* ================= Demet parçası (segment) tabanlı uzunluk ==================
   *
   * SORUN: bugüne kadar her telin boyu AYRI giriliyordu. Gerçekte boy telin
   * değil, DEMET PARÇASININ özelliğidir: J1–BP1 arası 260 mm ise oradan geçen
   * 12 telin hepsi o boyu paylaşır. 12 kez ayrı ayrı girilen değerden biri
   * yanlış olduğunda hiçbir şey uyarmıyordu.
   *
   * MODEL
   *   • Birincil veri DEMET PARÇASIDIR (state.segments): iki varlık arasındaki
   *     fiziksel demet gövdesi ve onun boyu.
   *   • Telin YOLU = uç A → route[] ara noktaları → uç B. Ardışık her ikili bir
   *     demet parçasına düşer; telin boyu o parçaların TOPLAMIDIR.
   *   • Parça kimliği YÖNSÜZDÜR: (J1,BP1) ile (BP1,J1) aynı parçadır. Bu,
   *     render/assembly.js `buildGraph()` ile birebir aynı ölçüttür — orada da
   *     aynı iki varlık arasındaki bütün teller tek kenarda toplanır. İki yer
   *     aynı fiziksel gerçeği aynı anahtarla adlandırır.
   *
   * GERİYE DÖNÜK UYUM (KASITLI KARAR)
   *   • Varsayılan kip 'manual'dır; mevcut projelerde parça yoktur ve elle
   *     girilmiş boylar OLDUĞU GİBİ kalır.
   *   • Açılışta hiçbir dönüşüm yapılmaz — `core/migrate.js`'e dokunulmadı.
   *     Gerekçe CHANGELOG [2.11.0]'da: sessiz veri değişimi onaylı imalat
   *     evrakını kullanıcı fark etmeden değiştirir ve geri alma yığınının
   *     dışında kalır. Parça üretimi ve kip değişimi KULLANICI EYLEMİDİR.
   *   • Kip 'segment' iken lengthMm yalnızca geriye dönük bir yansımadır.
   *     Üretim verisini okuyanlar her zaman wireLength kullanır. Eksik
   *     segmentten veya çözülmeyen bir rotadan geçerli boy türetilmez.
   *   • Tutarsızlık (elle girilen boy ile parça toplamı uyuşmuyor) VERİYİ
   *     DEĞİŞTİRMEZ; denetçide bildirilir (bkz. lengthIssues).
   *
   * 0 mm = "GİRİLMEDİ": parça boyu 0 olan bir demet fiziksel olarak yoktur.
   * Bu yüzden 0, toplamı geçersiz kılar ve türetme sayı üretmez.
   */

  /* Uç / parça ucu anahtarı: 'connector:conn_x'. pinId KASITLA yok sayılır —
     parça bir GÖVDE parçasıdır, pin bazlı değildir. */
  function refKeyOf(ref) {
    if (!ref || !ref.kind || !ref.refId) return '';
    return ref.kind + ':' + ref.refId;
  }

  /* İki ucun sırasız parça anahtarı; aynı varlık ise geçersiz ('') döner. */
  function segmentPairKey(a, b) {
    const ka = refKeyOf(a), kb = refKeyOf(b);
    if (!ka || !kb || ka === kb) return '';
    return ka < kb ? ka + '|' + kb : kb + '|' + ka;
  }

  function segmentKey(seg) {
    return seg ? segmentPairKey(seg.fromRef, seg.toRef) : '';
  }

  /* SAVUNMACI ERİŞİM: eski / elle düzenlenmiş dosyalarda dizi eksik olabilir. */
  function segmentList(state) {
    if (!state) return [];
    if (!Array.isArray(state.segments)) state.segments = [];
    return state.segments;
  }

  function findSegmentBetween(state, a, b) {
    const key = segmentPairKey(a, b);
    if (!key) return null;
    return segmentList(state).find((s) => segmentKey(s) === key) || null;
  }

  /* Kanvasta yeri olan varlık türleri; kablo (cable) bir GÜZERGÂH noktası
     değildir, bu yüzden burada aranmaz. */
  const PLACED_KINDS = ['connector', 'terminal', 'node', 'component'];

  /* route[] içindeki ham varlık kimliğini {kind, refId} biçimine çözer. */
  function refOfEntityId(state, id) {
    if (!id) return null;
    for (let i = 0; i < PLACED_KINDS.length; i++) {
      if (findEntity(state, PLACED_KINDS[i], id)) return { kind: PLACED_KINDS[i], refId: id };
    }
    return null;
  }

  /* Telin fiziksel yolu: [uç A, ...ara noktalar, uç B].
     Var olmayan / ardışık tekrar eden noktalar sessizce atlanır (çökme yok). */
  function wirePathRefs(state, wire) {
    if (!wire) return [];
    const out = [];
    const push = (ref) => {
      const k = refKeyOf(ref);
      if (!k) return;
      if (out.length && refKeyOf(out[out.length - 1]) === k) return;
      out.push({ kind: ref.kind, refId: ref.refId });
    };
    if (wire.endA) push({ kind: wire.endA.kind, refId: wire.endA.refId });
    (Array.isArray(wire.route) ? wire.route : []).forEach((id) => push(refOfEntityId(state, id)));
    if (wire.endB) push({ kind: wire.endB.kind, refId: wire.endB.refId });
    return out;
  }

  function wireRouteValid(state, wire) {
    return Boolean(wire) && (wire.route == null ||
      (Array.isArray(wire.route) && wire.route.every(id => Boolean(refOfEntityId(state, id)))));
  }

  /* Ölçüm yolunda çözülemeyen bir ara noktayı atlamak, farklı fiziksel
     segmentten boy alabilir. Ölçü ve üretim çizimi o yolu kullanamaz. */
  function wireSegmentPath(state, wire) {
    if (!wireRouteValid(state, wire)) return [];
    const validEnd = (end) => end && PLACED_KINDS.includes(end.kind) &&
      findEntity(state, end.kind, end.refId);
    if (!validEnd(wire.endA) || !validEnd(wire.endB)) return [];
    const refs = wirePathRefs(state, wire);
    if (refs.length < 2) return [];
    const steps = refs.slice(1).map((toRef, i) => ({
      fromRef: refs[i], toRef, key: segmentPairKey(refs[i], toRef), segment: null
    }));
    const keys = new Set(steps.map(step => step.key));
    const matches = new Map();
    for (const segment of Array.isArray(state?.segments) ? state.segments : []) {
      const key = segmentKey(segment);
      if (keys.has(key)) matches.set(key, matches.has(key) ? null : segment);
    }
    return steps.map(step => {
      if (!matches.has(step.key)) return step;
      const segment = matches.get(step.key);
      return segment ? { ...step, segment } : { ...step, duplicate: true };
    });
  }

  function resolveSegmentLength(state, wire) {
    if (!wireRouteValid(state, wire)) return { mm: null, status: 'invalid-route' };
    const path = wireSegmentPath(state, wire);
    if (!path.length) return { mm: null, status: 'no-path' };
    if (path.some(step => step.duplicate)) return { mm: null, status: 'conflicting-segment' };
    if (path.some(step => !step.segment)) return { mm: null, status: 'missing-segment' };
    const lengths = path.map(step => measuredCoverMm(step.segment.lengthMm));
    if (lengths.includes(null)) return { mm: null, status: 'missing-length' };
    const mm = measuredCoverMm(lengths.reduce((sum, value) => sum + value, 0));
    return { mm, status: mm === null ? 'missing-length' : 'known' };
  }

  function segmentLengthSum(state, wire) {
    return resolveSegmentLength(state, wire).mm;
  }

  function isSegmentMode(wire) {
    return !!wire && wire.lengthMode === 'segment';
  }

  /* Bilinmeyen ölçü her kipte null. Bir önceki segment toplamı veya
     örnek varsayımı, yeni bir fiziksel ölçü yerine geçmez. */
  function wireLength(state, wire) {
    if (isSegmentMode(wire)) return resolveSegmentLength(state, wire);
    if (!wireRouteValid(state, wire)) return { mm: null, status: 'invalid-route' };
    const mm = measuredCoverMm(wire.lengthMm);
    return { mm, status: mm === null ? 'missing-length' : 'known' };
  }

  function effectiveWireLength(state, wire) {
    return wireLength(state, wire).mm;
  }

  /* Türetilen boyu wire.lengthMm alanına YANSITIR (eski tüketiciler için).
     Türetme yapılamıyorsa mevcut değere DOKUNULMAZ; kullanıcı verisi silinmez.
     Dönen: değer değiştiyse true. */
  function refreshWireLength(state, wire) {
    if (!isSegmentMode(wire)) return false;
    const sum = segmentLengthSum(state, wire);
    if (sum == null) return false;
    const rounded = Math.round(sum * 10) / 10;
    if (Number(wire.lengthMm) === rounded) return false;
    wire.lengthMm = rounded;
    return true;
  }

  /* Parça boyu değişince ondan beslenen bütün tellerin boyunu tazeler.
     Dönen: güncellenen tel sayısı. */
  function syncWireLengths(state) {
    let n = 0;
    (state && Array.isArray(state.wires) ? state.wires : []).forEach((w) => {
      if (refreshWireLength(state, w)) n++;
    });
    return n;
  }

  /* Uzunluk kipini değiştirir. Kip değişimi KULLANICI EYLEMİDİR ve geri alma
     yığınına düşer; bu yüzden burada veri yazmaktan çekinilmez.
     Dönen: { ok, mode, derivedMm, reason } */
  function setWireLengthMode(state, wire, mode) {
    if (!wire) return { ok: false, mode: 'manual', derivedMm: null, reason: 'Kablo bulunamadı.' };
    if (mode !== 'segment' && mode !== 'manual') {
      return { ok: false, mode: wire.lengthMode || 'manual', derivedMm: null, reason: 'Bilinmeyen uzunluk kipi: ' + mode };
    }
    if (mode === 'manual') {
      /* Geçerli toplam varsa elle düzenleme bu boydan başlar. Yolu artık
         ölçülemeyen bir telin önbelleği yeni bir elle ölçüm olamaz. */
      if (isSegmentMode(wire)) wire.lengthMm = segmentLengthSum(state, wire);
      wire.lengthMode = 'manual';
      return { ok: true, mode: 'manual', derivedMm: null, reason: '' };
    }
    const sum = segmentLengthSum(state, wire);
    wire.lengthMode = 'segment';
    if (sum == null) {
      return {
        ok: true, mode: 'segment', derivedMm: null,
        reason: 'Yolun demet parçaları veya boyları doğrulanamadı.'
      };
    }
    refreshWireLength(state, wire);
    return { ok: true, mode: 'segment', derivedMm: wire.lengthMm, reason: '' };
  }

  /* Diyagramdaki tel uçlarından ADAY demet parçaları çıkarır.
   * Ölçüt render/assembly.js `buildGraph()` ile aynıdır: aynı iki varlık
   * arasındaki bütün teller TEK parçaya düşer. */
  function segmentCandidates(state) {
    const map = {};
    (state && Array.isArray(state.wires) ? state.wires : []).forEach((w) => {
      const path = wireSegmentPath(state, w);
      path.forEach((step) => {
        if (!step.key) return;
        if (!map[step.key]) {
          map[step.key] = {
            key: step.key, fromRef: step.fromRef, toRef: step.toRef,
            wires: [], directWires: [], segment: step.segment
          };
        }
        map[step.key].wires.push(w);
        /* Boyu TOHUMLAMAYA yalnız tek parçalı yoldan geçen teller yarar:
           çok parçalı bir yolun toplam boyu parçalara bölünemez. */
        if (path.length === 1) map[step.key].directWires.push(w);
      });
    });
    return Object.keys(map).map((k) => map[k]);
  }

  /* Eksik demet parçalarını üretir. AÇILIŞTA ÇAĞRILMAZ — kullanıcı eylemidir.
   *
   * TOHUM BOYU: tek parçalı yoldan geçen tellerin elle girilmiş boylarının EN
   * BÜYÜĞÜ alınır. Gerekçe: parça, üstünden geçen en uzun telden kısa olamaz;
   * ayrıca montaj çizimi de (assembly.js) kenar boyunu aynı ölçütle seçer.
   * Değerler ayrışıyorsa rapor bunu ayrıca bildirir — hangi telin yanlış
   * girildiği ancak böyle görünür hale gelir.
   *
   * Dönen: { created:[], existing:[], details:[{ refDes, wireCount, seedMm,
   *          minMm, maxMm, distinct, seeded }] } */
  function syncSegments(state) {
    const report = { created: [], existing: [], details: [] };
    segmentCandidates(state).forEach((c) => {
      const found = findSegmentBetween(state, c.fromRef, c.toRef);
      if (found) { report.existing.push(found); return; }
      const lens = c.directWires.filter(w => !isSegmentMode(w))
        .map(w => effectiveWireLength(state, w)).filter(v => v !== null);
      const seed = lens.length ? Math.max.apply(null, lens) : 0;
      const seg = addSegment(state, { fromRef: c.fromRef, toRef: c.toRef, lengthMm: seed });
      report.created.push(seg);
      report.details.push({
        refDes: seg.refDes,
        wireCount: c.wires.length,
        seedMm: seed,
        minMm: lens.length ? Math.min.apply(null, lens) : 0,
        maxMm: lens.length ? Math.max.apply(null, lens) : 0,
        distinct: lens.filter((v, i, a) => a.indexOf(v) === i).length,
        seeded: lens.length > 0
      });
    });
    return report;
  }

  /* Bir parçadan geçen bütün teller (parça boyunu kimlerin paylaştığı). */
  function wiresOnSegment(state, seg) {
    const key = segmentKey(seg);
    if (!key) return [];
    return (state && Array.isArray(state.wires) ? state.wires : []).filter((w) =>
      wireSegmentPath(state, w).some((st) => st.key === key));
  }

  /* Denetçide ölçü sorununun kaynağını göster. DRC de wireLength okur.
     Dönen: [{ id, severity, wireId, segRefDes, tr }] */
  function lengthIssues(state, wire) {
    const out = [];
    if (!wire) return out;
    if (!wireRouteValid(state, wire)) {
      return [{ id: 'invalid-route', severity: 'warn', wireId: wire.id, segRefDes: '',
        tr: 'Güzergâhta çözülemeyen ara nokta var; boy hesaplanamıyor.' }];
    }
    const path = wireSegmentPath(state, wire);
    const label = computeWireLabel(state, wire);

    if (!path.length) {
      if (isSegmentMode(wire)) {
        out.push({
          id: 'no-path', severity: 'warn', wireId: wire.id, segRefDes: '',
          tr: 'Telin yolu çözümlenemedi (uçlar eksik ya da aynı varlık); parça toplamı hesaplanamaz.'
        });
      }
      return out;
    }

    const missing = path.filter((st) => !st.segment && !st.duplicate);
    const zero = path.filter((st) => st.segment && measuredCoverMm(st.segment.lengthMm) === null);

    if (isSegmentMode(wire)) {
      if (path.some(step => step.duplicate)) {
        out.push({
          id: 'segment-conflict', severity: 'warn', wireId: wire.id, segRefDes: '',
          tr: 'Güzergâhta aynı parça için birden fazla kayıt var; boy hesaplanamıyor.'
        });
      }
      if (missing.length) {
        out.push({
          id: 'segment-missing', severity: 'warn', wireId: wire.id, segRefDes: '',
          tr: 'Bu tel demet parçası kipinde ama yolundaki ' + missing.length +
            ' parça tanımlı değil; boy hesaplanamıyor.'
        });
      }
      zero.forEach((st) => {
        out.push({
          id: 'segment-zero', severity: 'warn', wireId: wire.id, segRefDes: st.segment.refDes,
          tr: st.segment.refDes + ' parçasının boyu girilmemiş (0 mm); toplam hesaplanamıyor.'
        });
      });
      return out;
    }

    /* Elle girilen boy — parça yolu tamsa toplamla karşılaştırılır. */
    const sum = segmentLengthSum(state, wire);
    if (sum == null) return out;
    const manual = effectiveWireLength(state, wire);
    if (manual === null) return out;
    const diff = Math.round((manual - sum) * 10) / 10;
    if (diff !== 0) {
      out.push({
        id: 'mismatch', severity: 'warn', wireId: wire.id, segRefDes: '',
        tr: label + ': elle girilen boy ' + manual + ' mm, geçtiği demet parçalarının toplamı ' +
          sum + ' mm (fark ' + (diff > 0 ? '+' : '') + diff + ' mm). Veri değiştirilmedi.'
      });
    }
    return out;
  }

  /* Projenin tamamı için uzunluk denetimi.
     Dönen: { wireIssues:[…], unusedSegments:[…], zeroSegments:[…] } */
  function lengthAudit(state) {
    const wires = (state && Array.isArray(state.wires)) ? state.wires : [];
    const wireIssues = [];
    wires.forEach((w) => { lengthIssues(state, w).forEach((i) => wireIssues.push(i)); });

    const used = {};
    wires.forEach((w) => { wireSegmentPath(state, w).forEach((st) => { if (st.key) used[st.key] = true; }); });

    const unusedSegments = segmentList(state).filter((s) => !used[segmentKey(s)]);
    const zeroSegments = segmentList(state).filter((s) => !(Number(s.lengthMm) > 0));
    return { wireIssues, unusedSegments, zeroSegments };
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
    { id: 'twisted-pair', tr: 'Bükümlü Çift', en: 'Twisted Pair', minWires: 2, maxWires: 2, twisted: true, prefix: 'TP' },
    { id: 'twisted-triple', tr: 'Bükümlü Üçlü', en: 'Twisted Triple', minWires: 3, maxWires: 3, twisted: true, prefix: 'TT' },
    { id: 'twisted-quad', tr: 'Bükümlü Dörtlü (Twisted Quad)', en: 'Twisted Quad', minWires: 4, maxWires: 4, twisted: true, prefix: 'TQ' },
    /* maxWires === null -> üst sınır yok */
    { id: 'bundle', tr: 'Damar Demeti (Bundle)', en: 'Wire Bundle', minWires: 2, maxWires: null, twisted: false, prefix: 'BD' },
    { id: 'shielded-group', tr: 'Ortak Ekranlı Grup (Shielded Group)', en: 'Shielded Group', minWires: 2, maxWires: null, twisted: false, prefix: 'SG' }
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

  function measuredCoverMm(value) {
    if (typeof value !== 'number' && typeof value !== 'string') return null;
    const mm = Number(value);
    return Number.isFinite(mm) && mm > 0 ? mm : null;
  }

  /* Bir konektörden ayrılan grubun ortak çıkışı çizimde ayrı bir demet
     gövdesidir. Elektrik bağlantıları ve ölçülmüş kablo yolları aynen kalır. */
  function groupFanout(state, group, wires, paths) {
    if (group.type !== 'bundle' && (!group.sleeveType || group.sleeveType === 'none')) return null;
    const ends = (refs) => [refs[0], refs[refs.length - 1]];
    const sources = ends(paths[0]).filter((ref) => ref.kind === 'connector' &&
      paths.every((refs) => ends(refs).some((end) => refKeyOf(end) === refKeyOf(ref))));
    if (sources.length !== 1) return null;

    const sourceRef = sources[0];
    const sourceKey = refKeyOf(sourceRef);
    const legs = paths.map((refs, i) => {
      const toRef = refKeyOf(refs[0]) === sourceKey ? refs[1] : refs[refs.length - 2];
      return { wireId: wires[i].id, edgeKey: segmentPairKey(sourceRef, toRef), fromRef: sourceRef, toRef };
    });
    const legsKeys = new Set(legs.map((leg) => leg.edgeKey));
    if (legsKeys.size < 2) return null;

    const members = new Set(wires.map((wire) => wire.id));
    const intersectsOtherWire = state.wires.some((wire) => {
      if (!wire || members.has(wire.id)) return false;
      const refs = wirePathRefs(state, wire);
      return refs.some((ref, i) => i > 0 && legsKeys.has(segmentPairKey(refs[i - 1], ref)));
    });
    if (intersectsOtherWire) return null;

    const source = Array.isArray(state.segments) ? state : { ...state, segments: [] };
    const wholeLengths = wires.map((wire) => {
      const cable = wire.cableId ? findCable(state, wire.cableId) : null;
      if (cable?.openEnded) return null;
      return effectiveWireLength(source, wire);
    }).filter((mm) => mm !== null);
    const limitMm = wholeLengths.length ? Math.min(...wholeLengths) : null;
    const entered = measuredCoverMm(group.fanoutLengthMm);
    const lengthMm = entered !== null && (limitMm === null || entered <= limitMm) ? entered : null;
    return { key: 'fanout:' + group.id, sourceKey, sourceRef, legs, lengthMm, limitMm };
  }

  /* Ortak kılıf, grubun her kablosunun geçtiği demet parçalarını kapsar.
     Çizim ve malzeme listesi aynı kapsamı kullanır. */
  function groupCovering(state, group) {
    const empty = { spans: [], keys: [], lengthMm: null, fanout: null };
    const ids = new Set(Array.isArray(group?.wireIds) ? group.wireIds : []);
    if (ids.size < 2 || !Array.isArray(state?.wires)) return empty;

    const validEnd = (end) => end && PLACED_KINDS.includes(end.kind) &&
      findEntity(state, end.kind, end.refId) &&
      (end.kind !== 'connector' && end.kind !== 'component' ||
        findPin(state, end.kind, end.refId, end.pinId));
    const wires = state.wires.filter((w) => w && ids.has(w.id));
    if (wires.length !== ids.size) return empty;

    let shared = null;
    let allDirect = true;
    const paths = [];
    for (const wire of wires) {
      if (!validEnd(wire.endA) || !validEnd(wire.endB)) return empty;
      if (wire.route != null && (!Array.isArray(wire.route) ||
          wire.route.some((id) => !refOfEntityId(state, id)))) return empty;
      const refs = wirePathRefs(state, wire);
      if (refs.length < 2) return empty;
      paths.push(refs);
      const path = new Map();
      for (let i = 1; i < refs.length; i++) {
        const fromRef = refs[i - 1];
        const toRef = refs[i];
        const key = segmentPairKey(fromRef, toRef);
        path.set(key, { key, fromRef, toRef });
      }
      const cable = wire.cableId ? findCable(state, wire.cableId) : null;
      if (refs.length !== 2 || isSegmentMode(wire) || cable?.openEnded) allDirect = false;
      if (shared === null) shared = path;
      else for (const key of shared.keys()) if (!path.has(key)) shared.delete(key);
    }

    if (!shared.size) {
      const fanout = groupFanout(state, group, wires, paths);
      return fanout ? { ...empty, lengthMm: fanout.lengthMm, fanout } : empty;
    }

    const measurements = new Map();
    if (Array.isArray(state.segments)) {
      for (const segment of state.segments) {
        const key = segmentKey(segment);
        if (shared.has(key)) {
          measurements.set(key, measurements.has(key) ? null : measuredCoverMm(segment.lengthMm));
        }
      }
    }
    // A direct run with agreeing lengths can be measured without a separate
    // segment record. For a routed wire, the whole-wire length is insufficient.
    let directMm = null;
    if (allDirect) {
      const first = measuredCoverMm(wires[0].lengthMm);
      if (first !== null && wires.every((wire) => measuredCoverMm(wire.lengthMm) === first)) directMm = first;
    }
    const spans = [...shared.values()].map((span) => ({
      ...span,
      lengthMm: measurements.has(span.key) ? measurements.get(span.key) : directMm
    }));
    return {
      spans,
      keys: [...shared.keys()],
      fanout: null,
      lengthMm: spans.every((span) => span.lengthMm !== null)
        ? spans.reduce((sum, span) => sum + span.lengthMm, 0) : null
    };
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
    if (opts.sleeveType && opts.sleeveType !== 'none' &&
        SLEEVE_TYPES.some((type) => type.id === opts.sleeveType)) g.sleeveType = opts.sleeveType;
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

  /* KIND_LABELS'ın İngilizcesi AYRI bir nesnede tutulur; KIND_LABELS içine
   * { tr, en } nesneleri KONMADI: KIND_LABELS[kind] doğrudan METİN bekleyen
   * çağıranlar var (ör. core/drc.js kindLabel). Yapıyı değiştirmek onları
   * "[object Object]" basar hâle getirirdi — sessiz ve her yerde. */
  const KIND_LABELS_EN = {
    connector: 'Connector',
    terminal: 'Terminal',
    node: 'Harness Node',
    component: 'Component',
    cable: 'Cable',
    wire: 'Wire'
  };

  /* Varlık türü etiketi, belirtilen dilde. Bilinmeyen tür kendi kimliğiyle
   * döner (boş metin DEĞİL — bkz. core/i18n.js eksik çeviri politikası). */
  function kindLabelIn(kind, lang) {
    const map = (lang === 'en') ? KIND_LABELS_EN : KIND_LABELS;
    return map[kind] || KIND_LABELS[kind] || kind || '';
  }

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

  function cableWires(state, cable) {
    if (!cable) return [];
    const ids = new Set((cable.conductors || []).map(d => d.id));
    return (state?.wires || []).filter(wire => wire.cableId === cable.id && ids.has(wire.conductorId));
  }

  function cableBodyMeasurement(state, cable, members = cableWires(state, cable)) {
    const declared = Number(cable?.lengthMm);
    const fixedMm = Number.isFinite(declared) && declared > 0 ? declared : null;
    const lengths = members.map(wire => {
      // Açık uçlu hazır kablo, eski projelerde gövde sipariş boyunu bütün
      // damarlara başlangıç olarak kopyalar. Bağımsız ölçüyü ayır.
      const copiedFromBody = cable.openEnded && fixedMm !== null && !isSegmentMode(wire) &&
        Number(wire.lengthMm) === fixedMm;
      return copiedFromBody ? { mm:null, status:'missing-length' } : wireLength(state, wire);
    });
    const missing = lengths.find(length => length.mm === null);
    const routeMm = lengths.length && !missing ? Math.max(...lengths.map(length => length.mm)) : null;
    const purchase = fixedMm !== null ? { mm: fixedMm, status: 'known' }
      : missing || { mm: routeMm, status: routeMm === null ? 'missing-length' : 'known' };
    return { fixedMm, routeMm, purchase };
  }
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

  /* Ölçeksiz Montaj Çizimi'nin konumları blok şemadaki x/y'den ayrıdır.
     Eski projede alan yoksa çizici otomatik yerleştirir. */
  function assemblyPositionPoint(point) {
    if (!point || !Number.isFinite(point.x) || !Number.isFinite(point.y) ||
        Math.abs(point.x) > 1000000 || Math.abs(point.y) > 1000000) return null;
    return {
      x: Math.round(point.x * 10) / 10,
      y: Math.round(point.y * 10) / 10
    };
  }

  function assemblyEntityKeys(state) {
    const keys = new Set(PLACED_KINDS.flatMap((kind) => (state[COLLECTIONS[kind]] || [])
      .filter((entry) => entry && typeof entry.id === 'string' && entry.id)
      .map((entry) => kind + ':' + entry.id)));
    if (Array.isArray(state.wireGroups)) {
      state.wireGroups.forEach((group) => {
        if (group?.id) keys.add('fanout:' + group.id);
      });
    }
    return keys;
  }

  function assemblyPositions(state) {
    const stored = state?.assemblyLayout?.positions;
    if (!stored || typeof stored !== 'object' || Array.isArray(stored)) return {};
    const keys = assemblyEntityKeys(state);
    const positions = {};
    for (const [key, value] of Object.entries(stored)) {
      if (!keys.has(key)) continue;
      const point = assemblyPositionPoint(value);
      if (point) positions[key] = point;
    }
    return positions;
  }

  function writeAssemblySetting(state, field, value) {
    const current = state.assemblyLayout;
    const layout = current && typeof current === 'object' && !Array.isArray(current)
      ? { ...current } : {};
    if (value === undefined) delete layout[field];
    else layout[field] = value;
    if (Object.keys(layout).length) state.assemblyLayout = layout;
    else delete state.assemblyLayout;
  }

  function writeAssemblyPositions(state, positions) {
    writeAssemblySetting(state, 'positions', Object.keys(positions).length ? positions : undefined);
  }

  const ASSEMBLY_FACES = ['left', 'right', 'up', 'down'];
  const ASSEMBLY_CORRIDORS = ['upper', 'lower', 'left', 'right'];

  function isAssemblyConnector(keys, key) {
    return typeof key === 'string' && key.startsWith('connector:') && keys.has(key);
  }

  function isAssemblyEdge(keys, key) {
    if (typeof key !== 'string') return false;
    const refs = key.split('|');
    return refs.length === 2 && refs[0] < refs[1] && refs.every((ref) => keys.has(ref));
  }

  function assemblyOptions(state) {
    const layout = state.assemblyLayout || {};
    const keys = assemblyEntityKeys(state);
    const viewMap = (value, filter) => Object.fromEntries(
      value && typeof value === 'object' && !Array.isArray(value) ? Object.entries(value).filter(filter) : []
    );
    return {
      startKey: isAssemblyConnector(keys, layout.startKey) ? layout.startKey : '',
      strategy: layout.strategy === 'balanced' ? 'balanced' : 'classic',
      directions: viewMap(layout.directions, ([key, value]) =>
        isAssemblyConnector(keys, key) && ASSEMBLY_FACES.includes(value)),
      routes: viewMap(layout.routes, ([key, value]) =>
        isAssemblyEdge(keys, key) && ASSEMBLY_CORRIDORS.includes(value))
    };
  }

  function setAssemblyStart(state, key) {
    if (key && !isAssemblyConnector(assemblyEntityKeys(state), key)) return false;
    const value = key || undefined;
    if (state.assemblyLayout?.startKey === value) return false;
    writeAssemblySetting(state, 'startKey', value);
    return true;
  }

  function setAssemblyStrategy(state, strategy) {
    if (strategy !== 'balanced' && strategy !== 'classic') return false;
    const value = strategy === 'balanced' ? strategy : undefined;
    if (state.assemblyLayout?.strategy === value) return false;
    writeAssemblySetting(state, 'strategy', value);
    return true;
  }

  function updateAssemblyMap(state, field, key, choice, allowed) {
    const value = choice === 'auto' || choice === '' ? undefined : choice;
    if (value !== undefined && !allowed.includes(value)) return false;
    const entries = assemblyOptions(state)[field];
    if (entries[key] === value) return false;
    if (value === undefined) delete entries[key];
    else entries[key] = value;
    writeAssemblySetting(state, field, Object.keys(entries).length ? entries : undefined);
    return true;
  }

  function setAssemblyDirection(state, key, choice) {
    if (!isAssemblyConnector(assemblyEntityKeys(state), key)) return false;
    return updateAssemblyMap(state, 'directions', key, choice, ASSEMBLY_FACES);
  }

  function setAssemblyRoute(state, key, choice) {
    if (!isAssemblyEdge(assemblyEntityKeys(state), key)) return false;
    return updateAssemblyMap(state, 'routes', key, choice, ASSEMBLY_CORRIDORS);
  }

  function setAssemblyPosition(state, key, point) {
    const position = assemblyPositionPoint(point);
    if (!state || !position || !assemblyEntityKeys(state).has(key)) return false;
    const positions = assemblyPositions(state);
    if (positions[key]?.x === position.x && positions[key]?.y === position.y) return false;
    positions[key] = position;
    writeAssemblyPositions(state, positions);
    return true;
  }

  function resetAssemblyPositions(state) {
    if (!state?.assemblyLayout ||
        !Object.prototype.hasOwnProperty.call(state.assemblyLayout, 'positions')) return false;
    writeAssemblyPositions(state, {});
    return true;
  }

  /* Bir varlığı ve ona bağlı tüm kabloları siler */
  function removeEntity(state, kind, id) {
    const key = COLLECTIONS[kind];
    if (!key) return;
    state[key] = state[key].filter((e) => e.id !== id);
    const positions = state.assemblyLayout?.positions;
    if (positions && Object.prototype.hasOwnProperty.call(positions, kind + ':' + id)) {
      writeAssemblyPositions(state, assemblyPositions(state));
    }
    const dropped = state.wires.filter((w) =>
      (w.endA && w.endA.kind === kind && w.endA.refId === id) ||
      (w.endB && w.endB.kind === kind && w.endB.refId === id)).map((w) => w.id);
    dropped.forEach((wireId) => removeWire(state, wireId));
    state.wires.forEach((w) => {
      if (w.route) w.route = w.route.filter((r) => r !== id);
    });
    state.segments = state.segments.filter((s) =>
      !(s.fromRef && s.fromRef.refId === id) && !(s.toRef && s.toRef.refId === id));
    /* Silinen kablolar damar gruplarından da düşer */
    detachWiresFromGroups(state, dropped);
  }

  function removeWire(state, id) {
    const w = findWire(state, id);
    state.wires = state.wires.filter((w) => w.id !== id);
    detachWiresFromGroups(state, [id]);
    if (w) [w.endA, w.endB].forEach((e) => {
      const t = e && e.kind === 'terminal' && findTerminal(state, e.refId);
      if (t && t.temporaryCableEnd && !wiresAtEntity(state, 'terminal', t.id).length)
        removeEntity(state, 'terminal', t.id);
    });
    if (w && w.cableId) {
      const cable = findCable(state, w.cableId);
      if (cable && cable.openEnded && !state.wires.some((x) => x.cableId === cable.id))
        state.cables = state.cables.filter((c) => c.id !== cable.id);
    }
    syncSealingPlugs(state);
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
        sheetSize: 'A4',
        scale: 'YOK',
        cageCode: '',
        classification: 'HİZMETE ÖZEL',
        /* BELGE DİLİ — çıktı belgelerinin (PDF, antet, tablo başlıkları) dili.
         *
         * NEDEN PROJE VERİSİ, KİŞİSEL AYAR DEĞİL
         *   Belge dili antetin bir alanıdır: hangi dilde basıldığı, o çizimin
         *   kendi özelliğidir — onu açan kişinin tercihi değil. Bu yüzden
         *   proje dosyasıyla birlikte taşınır ve revizyonla birlikte gider.
         *   Rev C'si İngilizce basılmış bir çizimin Rev D'si, onu kimin
         *   açtığından bağımsız olarak İngilizce basılmalıdır; aksi hâlde aynı
         *   doküman numarasının iki dilde iki farklı belgesi dolaşıma girer.
         *
         *   Kişisel ayar olsaydı: Türk personel arayüzü Türkçe kullandığı için
         *   müşteriye giden İngilizce çizim, PDF'i kimin aldığına göre Türkçe
         *   basılırdı. Arayüz dili AYRI ve kişiseldir (bkz. core/i18n.js).
         *
         * VARSAYILAN 'tr': v2.14.0'a kadar üretilmiş her belge Türkçedir; yeni
         * proje de aynı yerde açılır, davranış değişmez.
         *
         * ESKİ PROJELER: core/migrate.js bu alanı EKLEMEZ; alanı bulamayan
         * okuyucu 'tr' varsayar (bkz. HI18n.docLangOf). Varsayım tek yerdedir. */
        docLang: 'tr',
        /* PDF'e 1:1 formboard yapraklarını ekle. VARSAYILAN KAPALI: gerçek
         * ölçekli şablon doğası gereği onlarca yaprak eder ve gözden geçirme
         * amaçlı çıktıyı kullanılamaz hale getirir. Tezgâha inerken açılır.
         * Proje verisidir: hangi belgenin şablon içerdiği teslim kararıdır. */
        includeFormboard: false,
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
        'Sıkmalı kontakları kalibreli el aletiyle takın ve geçerli şartnameye göre çekme testi uygulayın.'
      ],
      assemblySteps: [
        { id: nextId('step'), order: 1, text: 'Tüm konektörleri ve kabloları bu dokümandaki referans tanımlayıcılarla (Ref Des) karşılaştırarak doğrulayın.' },
        { id: nextId('step'), order: 2, text: 'Kablo demetini oluşturmadan önce tüm kabloları belirtilen uzunluklara kesin ve uç işlemesi (stripping) yapın.' },
        { id: nextId('step'), order: 3, text: 'Ekranlı kablolarda ekran (shield) bağlantısını belirtilen konektör pinine veya gövdeye (chassis ground) lehimleyin/sıkın.' },
        { id: nextId('step'), order: 4, text: 'Tüm krimp bağlantılarını çekme testi (pull test) ile kontrol edin.' },
        { id: nextId('step'), order: 5, text: 'Demet üzerinde uygun aralıklarla kablo tutucu/örgü (braided sleeving) ve etiketleme uygulayın.' }
      ],
      bom: [],
      testPlan: [],
      benchRuns: [],
      /* Kesim uzunluğu payları — hesabı ve her payın KAYNAĞI core/cutlength.js
       * dosyasının başında yazılıdır. Buradaki null değerler "BİLİNMİYOR"
       * demektir, 0 demek değildir: kaynağı doğrulanmamış bir sayı uydurmak
       * yerine ilgili pay hesaba katılmaz ve kesim boyu ÜRETİLMEZ.
       * Proje dosyasıyla birlikte taşınır (imalat evrakının parçasıdır). */
      cutParams: { serviceLoopMm: null, terminalMm: null, spliceMm: null, componentMm: null, freeEndMm: 0 },
      view: { zoom: 1, panX: 0, panY: 0, grid: true, snap: true, gridSize: 10 }
    };
  }

  window.HSchema = {
    SCHEMA_VERSION, nextId, clone, labelOf,
    /* Dilli karşılıklar — labelOf/KIND_LABELS aynen duruyor (bkz. labelIn notu) */
    labelIn, kindLabelIn, KIND_LABELS_EN,
    GENDERS, MOUNT_TYPES, VIEW_SIDES, CABLE_TYPES, AWG_OPTIONS,
    TERMINAL_TYPES, NODE_TYPES, SPLICE_METHODS, COMPONENT_TYPES, COMP_PREFIX,
    BOOT_TYPES, BACKSHELL_TYPES, SLEEVE_TYPES, WIRE_GROUP_TYPES, COLLECTIONS, KIND_LABELS,
    makePin, defaultNumbering, attachShellPin, detachShellPin, signalPins, shellPin,
    isPhysicalTerminal, isPhysicalNode, connectorTermination, hasSeparateContact, terminalTermination,
    addConnector, resizeConnectorPins, setPinCount, addTerminal, addNode, addComponent, addCable, addWire, swapWireEnds, wireStripLengthMm, addSegment,
    findEntity, findConnector, findTerminal, findNode, findComponent, findCable, findWire, findPin,
    cableWires, cableBodyMeasurement,
    sealingPlugStatus, syncSealingPlugs, reconnectWire, canReconnectWire, disconnectWire,
    endpointInfo, computeWireLabel, removeEntity, removeWire, wiresAtPin, wiresAtEntity,
    /* Güzergâh ara noktaları — eski projede alan yok, hepsi savunmacı okur */
    wireWaypoints, setWireWaypoints, clearWireWaypoints,
    placedEntities, wireColor, wireAwg,
    assemblyPositions, setAssemblyPosition, resetAssemblyPositions,
    assemblyOptions, setAssemblyStart, setAssemblyStrategy, setAssemblyDirection, setAssemblyRoute,
    allRefDes, nextRefDes, refDesKey, refDesPrefixOf, isRefDesTaken, uniqueRefDes,
    setRefDes, refDesConflicts,
    /* Demet parçası tabanlı uzunluk */
    refKeyOf, segmentPairKey, segmentKey, segmentList, findSegmentBetween, refOfEntityId,
    wirePathRefs, wireRouteValid, wireSegmentPath, segmentLengthSum, isSegmentMode, wireLength, effectiveWireLength,
    refreshWireLength, syncWireLengths, setWireLengthMode, segmentCandidates, syncSegments,
    wiresOnSegment, lengthIssues, lengthAudit,
    wireGroupType, isTwistedGroupType, wireGroupList, addWireGroup, removeWireGroup,
    findWireGroup, groupsOfWire, groupCovering, validateWireGroup, wireGroupLabel,
    addWireToGroup, removeWireFromGroup, detachWiresFromGroups,
    syncWireGroupMembers, syncWireGroups, refreshWireTwist,
    createEmpty
  };
})();
