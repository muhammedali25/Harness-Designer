/* Harness Designer - Proje dosyası taşıma (migration) katmanı
 *
 * Kaydedilmiş herhangi bir sürümdeki projeyi geçerli şemaya yükseltir.
 * v1 (şema alanı olmayan, looseEnds tabanlı) -> v2 dönüşümü burada yapılır.
 * Eksik alanlar varsayılanlarla tamamlanır; bilinmeyen alanlar korunur.
 */
(function () {
  /* ---- v1 metin değerleri -> v2 kimlikleri ---- */

  const GENDER_MAP = {
    'Erkek (Pin)': 'pin',
    'Disi (Socket)': 'socket',
    'Dişi (Socket)': 'socket',
    'Dişi (Soket)': 'socket',
    '-': 'herm'
  };

  const VIEW_MAP = {
    'Lehim Tarafi (Rear / Solder View)': 'rear',
    'Lehim Tarafı (Rear / Solder View)': 'rear',
    'Temas Tarafi (Front / Mating View)': 'mating',
    'Temas Tarafı (Front / Mating View)': 'mating'
  };

  const BOOT_MAP = {
    'Yok': 'none',
    'Duz Buson (Straight Boot)': 'straight',
    'Düz Buşon (Straight Boot)': 'straight',
    '45 Derece Buson': 'angle45',
    '45° Buşon': 'angle45',
    '90 Derece Buson': 'angle90',
    '90° Buşon': 'angle90',
    'Isiyla Daralan Buson (Heat Shrink Boot)': 'heatshrink',
    'Isıyla Daralan Buşon (Heat Shrink Boot)': 'heatshrink',
    'Kalipli Buson (Molded Boot)': 'molded',
    'Kalıplı Buşon (Molded Boot)': 'molded'
  };

  const SLEEVE_MAP = {
    'Yok': 'none',
    'Orgu Kilif (Braided Sleeving)': 'braid',
    'Örgü Kılıf (Braided Sleeving)': 'braid',
    'Isiyla Daralan Makaron (Heat Shrink Tube)': 'heatshrink',
    'Isıyla Daralan Makaron (Heat Shrink Tube)': 'heatshrink',
    'Spiral Sarim (Spiral Wrap)': 'spiral',
    'Spiral Sarım (Spiral Wrap)': 'spiral',
    'Konvolut Boru (Convoluted Tubing)': 'convoluted',
    'Konvolüt Boru (Convoluted Tubing)': 'convoluted',
    'Kablo Bandi (Harness Tape)': 'tape',
    'Kablo Bandı (Harness Tape)': 'tape'
  };

  const CABLE_MAP = {
    'Tek Damar (Single Conductor)': 'single',
    'Tek Damar': 'single',
    'Bukumlu Cift (Twisted Pair)': 'twisted-pair',
    'Bükümlü Çift (Twisted Pair)': 'twisted-pair',
    'Ekranli Bukumlu Cift (Shielded Twisted Pair)': 'stp',
    'Ekranlı Bükümlü Çift (STP)': 'stp',
    'Koaksiyel / RF (Coax)': 'coax',
    'Ribbon Kablo': 'ribbon',
    'Ribbon (Şerit) Kablo': 'ribbon',
    'Ekranli Tek Damar (Shielded Single)': 'shielded-single',
    'Ekranlı Tek Damar': 'shielded-single'
  };

  const TERMINATION_MAP = {
    'Acik Uc (Open End)': 'loose',
    'Açık Uç (Open End)': 'loose',
    'Banana Plug': 'banana',
    'Ring Terminal': 'ring',
    'Spade Terminal': 'spade',
    'Ferrule': 'ferrule',
    'Alligator Clip': 'alligator',
    'Yalitimli Uc (Heat Shrink Cap)': 'cap',
    'Yalıtımlı Uç (Heat Shrink Cap)': 'cap'
  };

  function mapOr(table, value, fallback) {
    if (value == null) return fallback;
    if (table[value]) return table[value];
    /* Zaten kimlik biçimindeyse olduğu gibi bırak */
    const v = String(value);
    return /^[a-z0-9-]+$/.test(v) ? v : fallback;
  }

  /* Eksik alanları varsayılanla doldurur; mevcut değerleri ezmez. */
  function fill(target, defaults) {
    Object.keys(defaults).forEach((k) => {
      const d = defaults[k];
      if (target[k] === undefined || target[k] === null) {
        target[k] = (d && typeof d === 'object' && !Array.isArray(d)) ? JSON.parse(JSON.stringify(d)) : d;
      } else if (d && typeof d === 'object' && !Array.isArray(d) && typeof target[k] === 'object' && !Array.isArray(target[k])) {
        fill(target[k], d);
      }
    });
    return target;
  }

  /* ================= v1 -> v2 ================= */

  function migrateV1toV2(old) {
    const s = Object.assign(HSchema.createEmpty(), JSON.parse(JSON.stringify(old)));
    s.connectors = []; s.terminals = []; s.wires = [];

    /* --- meta --- */
    if (old.meta) Object.assign(s.meta, old.meta);
    if (s.meta.classification === 'HIZMETE OZEL') s.meta.classification = 'HİZMETE ÖZEL';

    /* --- konektörler --- */
    const pinIdMap = new Map();
    (old.connectors || []).forEach((oc) => {
      const conn = HSchema.addConnector(s, {
        refDes: oc.refDes,
        name: oc.name,
        partNumber: oc.partNumber,
        manufacturer: oc.manufacturer,
        libraryId: oc.libraryId,
        gender: mapOr(GENDER_MAP, oc.gender, 'pin'),
        symbol: oc.symbol || 'circular-plug',
        faceView: mapOr(VIEW_MAP, oc.viewDirection, 'mating'),
        breakoutMm: oc.breakoutMm,
        stripLengthMm: oc.stripLengthMm,
        x: oc.x, y: oc.y,
        pinCount: 0
      });
      conn.id = oc.id ?? conn.id;
      const pinIds = new Map();
      pinIdMap.set(conn.id, pinIds);
      Object.keys(oc).forEach(k => { if (!(k in conn)) conn[k] = JSON.parse(JSON.stringify(oc[k])); });
      conn.accessories.boot.type = mapOr(BOOT_MAP, oc.bootType, 'none');
      conn.accessories.boot.partNumber = oc.bootPartNumber || '';
      if (oc.backshellPartNumber) {
        conn.accessories.backshell.type = 'straight';
        conn.accessories.backshell.partNumber = oc.backshellPartNumber;
      }
      conn.faceLayout = guessFaceLayout(conn.symbol);

      /* pinleri taşı, shell pinini sonda tut */
      const shell = conn.pins.find((p) => p.isShell);
      conn.pins = [];
      (oc.pins || []).forEach((op, i) => {
        const np = Object.assign({}, op, HSchema.makePin(Object.assign({}, op, {
          id: op.id,
          index: i,
          num: op.num != null ? String(op.num) : String(i + 1),
          signal: op.signal || '',
          contactType: conn.gender === 'socket' ? 'socket' : 'pin'
        })));
        if (op.id != null) pinIds.set(op.id, np.id);
        Object.keys(op).forEach(k => { if (!(k in np)) np[k] = JSON.parse(JSON.stringify(op[k])); });
        conn.pins.push(np);
      });
      if (shell) conn.pins.push(shell);
      HSchema.attachShellPin(conn);
    });

    /* --- serbest uçlar -> terminaller --- */
    const looseIdMap = new Map();
    (old.looseEnds || []).forEach((ol) => {
      const t = HSchema.addTerminal(s, {
        refDes: ol.refDes,
        type: mapOr(TERMINATION_MAP, ol.terminationType, 'loose'),
        signal: ol.signal,
        x: ol.x, y: ol.y
      });
      t.id = ol.id ?? t.id;
      Object.keys(ol).forEach(k => { if (!(k in t)) t[k] = JSON.parse(JSON.stringify(ol[k])); });
      if (ol.id != null) looseIdMap.set(ol.id, t.id);
    });

    /* --- kablolar --- */
    (old.wires || []).forEach((ow) => {
      const conv = (end) => {
        if (!end) return null;
        if (end.kind === 'looseEnd') {
          return { ...end, kind: 'terminal', refId: looseIdMap.get(end.refId) ?? end.refId };
        }
        const kind = end.kind || 'connector';
        return { ...end, kind, pinId: pinIdMap.get(end.refId)?.get(end.pinId) ?? end.pinId };
      };
      const w = HSchema.addWire(s, {
        endA: conv(ow.endA),
        endB: conv(ow.endB),
        label: ow.label,
        labelOverride: ow.labelOverride,
        cableType: mapOr(CABLE_MAP, ow.cableType, 'single'),
        awg: ow.awg,
        color: ow.color,
        shielded: ow.shielded,
        lengthMm: ow.lengthMm,
        partNumber: ow.partNumber,
        sleeveType: mapOr(SLEEVE_MAP, ow.sleeveType, 'none'),
        markerText: ow.markerText,
        twistPerMeter: ow.twistPerMeter,
        notes: ow.notes
      });
      w.id = ow.id ?? w.id;
      if (ow.route != null) w.route = JSON.parse(JSON.stringify(ow.route));
      Object.keys(ow).forEach(k => { if (!(k in w)) w[k] = JSON.parse(JSON.stringify(ow[k])); });
      const def = HSchema.CABLE_TYPES.find((c) => c.id === w.cableType);
      if (def) {
        w.twisted = def.twisted;
        if (def.shielded) w.shielded = true;
      }
    });

    /* --- düz listeler --- */
    if (Array.isArray(old.revisionHistory) && old.revisionHistory.length) s.revisionHistory = old.revisionHistory;
    if (Array.isArray(old.manufacturingNotes) && old.manufacturingNotes.length) s.manufacturingNotes = old.manufacturingNotes;
    if (Array.isArray(old.assemblySteps) && old.assemblySteps.length) s.assemblySteps = old.assemblySteps;
    if (Array.isArray(old.bom)) s.bom = old.bom;
    if (Array.isArray(old.testPlan)) s.testPlan = old.testPlan;

    s.schemaVersion = 2;
    return s;
  }

  function guessFaceLayout(symbol) {
    if (symbol === 'dsub') return 'dsub';
    if (symbol === 'micro-d') return 'microd';
    if (symbol === 'rect-housing') return 'grid';
    if (symbol === 'coax') return 'coax';
    return 'circular';
  }

  /* ================= v2 normalizasyonu ================= */

  function normalizeV2(raw) {
    raw = JSON.parse(JSON.stringify(raw));
    const base = HSchema.createEmpty();
    /* DİKKAT: Object.assign(base, raw) sonrası base.meta / base.view artık
       raw'ın nesnelerini gösterir; varsayılanlar bu noktadan sonra okunamaz.
       Bu yüzden eksik alanları tamamlamakta kullanılacak varsayılan bloklar
       birleştirmeden ÖNCE ayrı tutulur. (Aksi halde fill(s.meta, base.meta)
       nesnenin kendisiyle karşılaştırılır ve hiçbir eksik alan dolmaz;
       ör. eski dosyalarda meta.ehsimPartNumber tanımsız kalırdı.) */
    const metaDefaults = base.meta;
    const viewDefaults = base.view;
    const s = Object.assign(base, raw);
    if (!s.meta || typeof s.meta !== 'object' || Array.isArray(s.meta)) s.meta = {};
    if (!s.view || typeof s.view !== 'object' || Array.isArray(s.view)) s.view = {};

    /* dizilerin varlığını garanti et */
    ['connectors', 'terminals', 'nodes', 'components', 'cables', 'wires', 'segments',
      'bom', 'testPlan', 'benchRuns', 'assemblySteps', 'manufacturingNotes', 'revisionHistory'].forEach((k) => {
        if (!Array.isArray(s[k])) s[k] = [];
      });

    fill(s.meta, metaDefaults);
    fill(s.view, viewDefaults);

    const pinDefaults = HSchema.makePin({});
    delete pinDefaults.id;

    s.connectors.forEach((c) => {
      fill(c, {
        name: '', partNumber: '', ehsimStockNo: '', manufacturer: '', family: '', libraryId: '',
        gender: 'pin', mountType: 'plug', symbol: 'circular-plug',
        faceLayout: guessFaceLayout(c.symbol), faceView: 'mating',
        shell: { present: true, size: '', style: '', keying: 'N', material: '', finish: '', groundable: true, pinId: null },
        numbering: HSchema.defaultNumbering(),
        accessories: {
          boot: { type: 'none', partNumber: '', ehsimStockNo: '', lengthMm: 0 },
          backshell: { type: 'none', partNumber: '', ehsimStockNo: '', emiBand: false, strainRelief: false },
          dustCover: { present: false, partNumber: '', ehsimStockNo: '', lanyard: false },
          lockRing: { present: false, partNumber: '', ehsimStockNo: '', type: '' },
          jamNut: { present: false, partNumber: '', ehsimStockNo: '' },
          grommet: { present: false, partNumber: '', ehsimStockNo: '' },
          sealingPlug: { partNumber: '', ehsimStockNo: '', qty: 0 },
          label: { partNumber: '', ehsimStockNo: '', text: '' }
        },
        breakoutMm: 30, stripLengthMm: 6, x: 100, y: 100, pins: []
      });
      c.pins.forEach((p, i) => { fill(p, pinDefaults); if (p.index == null) p.index = i; });
      if (c.shell.present) HSchema.attachShellPin(c); else HSchema.detachShellPin(c);
    });

    s.terminals.forEach((t) => fill(t, {
      type: 'loose', partNumber: '', ehsimStockNo: '', manufacturer: '', studSize: '', awgRange: '',
      insulation: '', crimpTool: '', signal: '', note: '', x: 300, y: 300
    }));

    s.nodes.forEach((n) => fill(n, {
      type: 'breakout', method: 'crimp', partNumber: '', ehsimStockNo: '', sleevePartNumber: '', note: '', x: 400, y: 300
    }));

    s.components.forEach((c) => {
      fill(c, { type: 'diode', value: '', partNumber: '', ehsimStockNo: '', manufacturer: '', rating: '', note: '', x: 450, y: 380, pins: [] });
      c.pins.forEach((p, i) => { fill(p, pinDefaults); if (p.index == null) p.index = i; });
    });

    s.cables.forEach((c) => {
      fill(c, {
        partNumber: '', ehsimStockNo: '', manufacturer: '', type: 'single', shielded: false, twisted: false,
        twistPerMeter: '', jacketColor: { base: 'BK', stripe: '' }, odMm: 0, impedanceOhm: '', conductors: []
      });
      c.conductors.forEach((cd) => fill(cd, { awg: '22', color: { base: '', stripe: '' }, isShield: false }));
    });

    /* KÜTLE ALANLARI BİLEREK BU LİSTELERDE YOK — ne varlıkların `massG`'si ne
     * de kablonun `massGPerM`'i (bkz. core/schema.js addWire). Sebep: bu
     * dosyanın işi eksik alanı VARSAYILANLA doldurmaktır, kütlenin varsayılanı
     * ise "bilinmiyor"dur ve okuyan taraf (core/mass.js) alanı zaten savunmacı
     * okuyup yoksa null sayar — yani doldurmak hiçbir şey kazandırmaz.
     * Kazandırmadığı hâlde bir maliyeti vardır: açılışta her kabloya
     * `massGPerM: null` yazmak, dosyayı SALT OKUNMASI beklenen bir işlemde
     * değiştirir ve "açılışta veri dönüştürme" desenini (wire.twisted /
     * lengthMode kararları) delerdi. Eksik alan burada eksik kalır. */
    s.wires.forEach((w) => {
      fill(w, {
        cableId: null, conductorId: null, label: '', labelOverride: false, cableType: 'single',
        awg: '22', shielded: false, twisted: false, twistPerMeter: '',
        lengthMode: 'manual', lengthMm: null, route: [], partNumber: '', ehsimStockNo: '',
        sleeveType: 'none', markerText: '', currentA: '', voltageV: '', notes: ''
      });
      w.color = HColors.parse(w.color);
    });

    s.segments.forEach((sg) => fill(sg, {
      fromRef: null, toRef: null, lengthMm: 0, sleeveType: 'none', sleevePartNumber: '',
      ehsimStockNo: '', note: ''
    }));

    s.schemaVersion = HSchema.SCHEMA_VERSION;
    s.appVersion = (window.HVersion && HVersion.APP_VERSION) || s.appVersion;
    return s;
  }

  /* ================= Genel giriş noktası ================= */

  function migrate(raw) {
    if (!raw || typeof raw !== 'object') return HSchema.createEmpty();
    const v = Number(raw.schemaVersion || 0);
    if (!Number.isInteger(v) || v < 0 || v > HSchema.SCHEMA_VERSION) throw Error('Bu proje şeması desteklenmiyor; daha yeni uygulama sürümü gerekebilir.');

    if (v >= 2) return normalizeV2(raw);

    /* Şema alanı yoksa v1 kabul edilir (looseEnds varlığı ile doğrulanır). */
    const looksV1 = Array.isArray(raw.connectors) || Array.isArray(raw.looseEnds) || Array.isArray(raw.wires);
    if (!looksV1) return HSchema.createEmpty();
    return normalizeV2(migrateV1toV2(raw));
  }

  window.HMigrate = { migrate, migrateV1toV2, normalizeV2, fill, guessFaceLayout };
})();
