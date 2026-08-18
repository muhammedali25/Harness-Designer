/* Harness Designer - data model & core helpers
 * No build step: plain script, exposes window.HState
 */
(function () {
  let counter = 1;
  function nextId(prefix) {
    return `${prefix}_${Date.now().toString(36)}_${(counter++).toString(36)}`;
  }

  const TERMINATION_TYPES = [
    'Acik Uc (Open End)',
    'Banana Plug',
    'Ring Terminal',
    'Spade Terminal',
    'Ferrule',
    'Alligator Clip',
    'Yalitimli Uc (Heat Shrink Cap)'
  ];

  const CABLE_TYPES = [
    'Tek Damar (Single Conductor)',
    'Bukumlu Cift (Twisted Pair)',
    'Ekranli Bukumlu Cift (Shielded Twisted Pair)',
    'Koaksiyel / RF (Coax)',
    'Ribbon Kablo',
    'Ekranli Tek Damar (Shielded Single)'
  ];

  const AWG_OPTIONS = ['32', '30', '28', '26', '24', '22', '20', '18', '16', '14', '12', '10'];

  const BOOT_TYPES = [
    'Yok',
    'Duz Buson (Straight Boot)',
    '45 Derece Buson',
    '90 Derece Buson',
    'Isiyla Daralan Buson (Heat Shrink Boot)',
    'Kalipli Buson (Molded Boot)'
  ];

  const SLEEVE_TYPES = [
    'Yok',
    'Orgu Kilif (Braided Sleeving)',
    'Isiyla Daralan Makaron (Heat Shrink Tube)',
    'Spiral Sarim (Spiral Wrap)',
    'Konvolut Boru (Convoluted Tubing)',
    'Kablo Bandi (Harness Tape)'
  ];

  const VIEW_DIRECTIONS = [
    'Lehim Tarafi (Rear / Solder View)',
    'Temas Tarafi (Front / Mating View)'
  ];

  function createEmptyState() {
    return {
      meta: {
        projectName: 'Yeni Harness Projesi',
        description: '',
        partNumber: '999-99-9999-99',
        drawingNumber: '999-99-9999-99WW',
        revision: '-',
        date: new Date().toISOString().slice(0, 10),
        platform: '',
        sheetSize: 'A3',
        scale: 'YOK',
        cageCode: '',
        classification: 'HIZMETE OZEL',
        pageNoText: '001 / 001',
        drawnBy: '',
        designerName: '',
        groupLeader: '',
        configuration: '',
        quality: '',
        projectManager: ''
      },
      connectors: [],
      looseEnds: [],
      wires: [],
      revisionHistory: [
        { id: nextId('rev'), no: '-', date: new Date().toISOString().slice(0, 10), bs: '-', tr: '-', description: 'Ilk Yayin' }
      ],
      manufacturingNotes: [
        'Kablo demetini IPC/WHMA-A-620 standardina uygun olarak imal edin.',
        'Kullanilan tum malzemeler RoHS standardina uygun olmalidir.',
        'Tum kablo uzunluklari mm cinsindendir, aksi belirtilmedikce tolerans +/-10mm.'
      ],
      assemblySteps: [
        { id: nextId('step'), order: 1, text: 'Tum konektorleri ve kablolari bu dokumandaki referans tanimlayicilarla (Ref Des) karsilastirarak dogrulayin.' },
        { id: nextId('step'), order: 2, text: 'Kablo demetini olusturmadan once tum kablolari belirtilen uzunluklara kesin ve uc islemesi (stripping) yapin.' },
        { id: nextId('step'), order: 3, text: 'Ekranli kablolarda ekran (shield) baglantisini belirtilen konektor pinine veya govdeye (chassis ground) lehimleyin/sikin.' },
        { id: nextId('step'), order: 4, text: 'Tum kivrik (crimp) baglantilari cekme testi (pull test) ile kontrol edin.' },
        { id: nextId('step'), order: 5, text: 'Demet uzerinde uygun araliklarla kablo tutucu/orgu (braided sleeving) ve etiketleme uygulayin.' }
      ],
      bom: [],
      testPlan: [],
      view: { }
    };
  }

  function demoState() {
    const s = createEmptyState();
    s.meta.projectName = 'Ornek Harness - Sensor Arayuz Kablosu';
    s.meta.description = 'Sensor arayuz kablo demeti';
    s.meta.partNumber = 'HW-1042-01';
    s.meta.drawingNumber = 'HW-1042-01WW';
    s.meta.drawnBy = 'Ornek Ad Soyad';
    s.meta.designerName = 'Ornek Ad Soyad';

    const j1 = addConnector(s, { refDes: 'J1', name: 'ADC Unitesi', partNumber: 'MIL-DTL-38999-J1', manufacturer: 'Amphenol', gender: 'Erkek (Pin)', pinSide: 'right', x: 120, y: 140, pinCount: 4, bootType: '90 Derece Buson', bootPartNumber: 'M85049/82-12A', breakoutMm: 30, stripLengthMm: 6 });
    const j2 = addConnector(s, { refDes: 'J2', name: 'Sensor Modulu', partNumber: 'MIL-DTL-38999-J2', manufacturer: 'ITT Cannon', gender: 'Disi (Socket)', pinSide: 'left', x: 780, y: 140, pinCount: 4, bootType: 'Duz Buson (Straight Boot)', bootPartNumber: 'M85049/38-13N', breakoutMm: 25, stripLengthMm: 6 });

    j1.pins[0].signal = 'ADC1_SIGNAL';
    j1.pins[1].signal = 'ADC1_GND';
    j1.pins[2].signal = 'ADC1_PWR_28V';
    j1.pins[3].signal = 'ADC1_SHIELD';

    j2.pins[0].signal = 'ADC2_SIGNAL';
    j2.pins[1].signal = 'ADC2_GND';
    j2.pins[2].signal = 'ADC2_PWR_28V';
    j2.pins[3].signal = 'ADC2_SHIELD';

    const fe1 = addLooseEnd(s, { refDes: 'FE1', terminationType: 'Ring Terminal', signal: 'CHASSIS_GND', x: 440, y: 400 });

    addWire(s, {
      endA: { kind: 'connector', refId: j1.id, pinId: j1.pins[0].id },
      endB: { kind: 'connector', refId: j2.id, pinId: j2.pins[0].id },
      cableType: 'Koaksiyel / RF (Coax)', awg: '24', color: 'Siyah', shielded: true, lengthMm: 450,
      partNumber: 'RG-316', notes: 'RF hattini keskin bukmeyin, min. bukulme yaricapi 12mm.'
    });
    addWire(s, {
      endA: { kind: 'connector', refId: j1.id, pinId: j1.pins[1].id },
      endB: { kind: 'connector', refId: j2.id, pinId: j2.pins[1].id },
      cableType: 'Bukumlu Cift (Twisted Pair)', awg: '22', color: 'Siyah/Beyaz', shielded: false, lengthMm: 450,
      partNumber: 'M27500-22TG2T14', notes: ''
    });
    addWire(s, {
      endA: { kind: 'connector', refId: j1.id, pinId: j1.pins[2].id },
      endB: { kind: 'connector', refId: j2.id, pinId: j2.pins[2].id },
      cableType: 'Tek Damar (Single Conductor)', awg: '20', color: 'Kirmizi', shielded: false, lengthMm: 450,
      partNumber: 'M22759/16-20-2', notes: '28V hat, guc kaynagi acikken temas ettirmeyin.'
    });
    addWire(s, {
      endA: { kind: 'connector', refId: j1.id, pinId: j1.pins[3].id },
      endB: { kind: 'looseEnd', refId: fe1.id },
      cableType: 'Ekranli Tek Damar (Shielded Single)', awg: '22', color: 'Cift', shielded: true, lengthMm: 200,
      partNumber: 'M27500-22SB1T14', notes: 'Ekran sonlandirmasini govde topraklama noktasina (chassis ground stud) baglayin.'
    });

    syncAutoBom(s);
    syncAutoTestPlan(s);
    return s;
  }

  function addConnector(state, opts) {
    const pinCount = opts.pinCount || 4;
    const conn = {
      id: nextId('conn'),
      refDes: opts.refDes || `J${state.connectors.length + 1}`,
      name: opts.name || '',
      partNumber: opts.partNumber || '',
      gender: opts.gender || 'Erkek (Pin)',
      manufacturer: opts.manufacturer || '',
      viewDirection: opts.viewDirection || VIEW_DIRECTIONS[0],
      symbol: opts.symbol || 'circular-plug',
      libraryId: opts.libraryId || '',
      pinSide: opts.pinSide || 'right',
      bootType: opts.bootType || BOOT_TYPES[0],
      bootPartNumber: opts.bootPartNumber || '',
      breakoutMm: opts.breakoutMm != null ? opts.breakoutMm : 30,
      stripLengthMm: opts.stripLengthMm != null ? opts.stripLengthMm : 6,
      backshellPartNumber: opts.backshellPartNumber || '',
      x: opts.x != null ? opts.x : 100 + state.connectors.length * 60,
      y: opts.y != null ? opts.y : 100 + state.connectors.length * 40,
      pinCount,
      pins: []
    };
    for (let i = 1; i <= pinCount; i++) {
      conn.pins.push({ id: nextId('pin'), num: i, signal: '' });
    }
    state.connectors.push(conn);
    return conn;
  }

  function resizeConnectorPins(conn, newCount) {
    newCount = Math.max(1, Math.min(200, newCount));
    if (newCount > conn.pins.length) {
      for (let i = conn.pins.length + 1; i <= newCount; i++) {
        conn.pins.push({ id: nextId('pin'), num: i, signal: '' });
      }
    } else if (newCount < conn.pins.length) {
      conn.pins = conn.pins.slice(0, newCount);
    }
    conn.pinCount = newCount;
  }

  function addLooseEnd(state, opts) {
    const le = {
      id: nextId('loose'),
      refDes: opts.refDes || `FE${state.looseEnds.length + 1}`,
      terminationType: opts.terminationType || TERMINATION_TYPES[0],
      signal: opts.signal || '',
      x: opts.x != null ? opts.x : 300,
      y: opts.y != null ? opts.y : 300
    };
    state.looseEnds.push(le);
    return le;
  }

  function addWire(state, opts) {
    const wire = {
      id: nextId('wire'),
      endA: opts.endA,
      endB: opts.endB,
      label: opts.label || '',
      labelOverride: !!opts.labelOverride,
      cableType: opts.cableType || CABLE_TYPES[0],
      awg: opts.awg || '22',
      color: opts.color || '',
      shielded: !!opts.shielded,
      lengthMm: opts.lengthMm || 300,
      partNumber: opts.partNumber || '',
      sleeveType: opts.sleeveType || SLEEVE_TYPES[0],
      markerText: opts.markerText || '',
      twistPerMeter: opts.twistPerMeter || '',
      notes: opts.notes || ''
    };
    state.wires.push(wire);
    return wire;
  }

  function findConnector(state, id) {
    return state.connectors.find((c) => c.id === id);
  }
  function findLooseEnd(state, id) {
    return state.looseEnds.find((l) => l.id === id);
  }
  function findPin(state, connId, pinId) {
    const c = findConnector(state, connId);
    if (!c) return null;
    return c.pins.find((p) => p.id === pinId) || null;
  }

  function endpointInfo(state, end) {
    if (!end) return { label: '?', signal: '', refDes: '?' };
    if (end.kind === 'connector') {
      const c = findConnector(state, end.refId);
      const p = c ? findPin(state, end.refId, end.pinId) : null;
      return {
        refDes: c ? c.refDes : '?',
        pinNum: p ? p.num : '?',
        signal: p ? p.signal : '',
        label: c && p ? `${c.refDes}-${p.num}` : '?'
      };
    }
    const le = findLooseEnd(state, end.refId);
    return {
      refDes: le ? le.refDes : '?',
      pinNum: '-',
      signal: le ? le.signal : '',
      label: le ? `${le.refDes} (${le.terminationType})` : '?'
    };
  }

  function computeWireLabel(state, wire) {
    if (wire.labelOverride && wire.label) return wire.label;
    const a = endpointInfo(state, wire.endA);
    const b = endpointInfo(state, wire.endB);
    const sigA = (a.signal || '').trim();
    const sigB = (b.signal || '').trim();
    if (sigA && sigB) {
      if (sigA === sigB) return sigA;
      return `${sigA}_${sigB}`;
    }
    if (sigA) return sigA;
    if (sigB) return sigB;
    return `${a.label}_${b.label}`;
  }

  // ---------- BOM auto-sync ----------
  function syncAutoBom(state) {
    const computed = [];
    const connGroups = {};
    state.connectors.forEach((c) => {
      const key = `conn:${c.partNumber || 'NOPN'}:${c.pinCount}:${c.gender}`;
      if (!connGroups[key]) {
        connGroups[key] = { autoKey: key, item: 'Konektor', refDesList: [], partNumber: c.partNumber, description: `${c.gender}, ${c.pinCount} pin${c.name ? ' - ' + c.name : ''}`, qty: 0, manufacturer: '', unit: 'adet' };
      }
      connGroups[key].refDesList.push(c.refDes);
      connGroups[key].qty += 1;
    });
    Object.values(connGroups).forEach((g) => {
      computed.push({ autoKey: g.autoKey, item: g.item, refDes: g.refDesList.join(', '), partNumber: g.partNumber, description: g.description, qty: g.qty, manufacturer: g.manufacturer, unit: g.unit });
    });

    const bootGroups = {};
    state.connectors.forEach((c) => {
      if (c.bootType && c.bootType !== 'Yok') {
        const key = `boot:${c.bootType}:${c.bootPartNumber || 'NOPN'}`;
        if (!bootGroups[key]) bootGroups[key] = { autoKey: key, item: 'Buson', refDesList: [], partNumber: c.bootPartNumber, description: c.bootType, qty: 0, manufacturer: '', unit: 'adet' };
        bootGroups[key].refDesList.push(c.refDes);
        bootGroups[key].qty += 1;
      }
      if (c.backshellPartNumber) {
        const key = `backshell:${c.backshellPartNumber}`;
        if (!bootGroups[key]) bootGroups[key] = { autoKey: key, item: 'Backshell', refDesList: [], partNumber: c.backshellPartNumber, description: 'Konektor backshell', qty: 0, manufacturer: '', unit: 'adet' };
        bootGroups[key].refDesList.push(c.refDes);
        bootGroups[key].qty += 1;
      }
    });
    Object.values(bootGroups).forEach((g) => {
      computed.push({ autoKey: g.autoKey, item: g.item, refDes: g.refDesList.join(', '), partNumber: g.partNumber, description: g.description, qty: g.qty, manufacturer: g.manufacturer, unit: g.unit });
    });

    const sleeveGroups = {};
    state.wires.forEach((w) => {
      if (w.sleeveType && w.sleeveType !== 'Yok') {
        const key = `sleeve:${w.sleeveType}`;
        if (!sleeveGroups[key]) sleeveGroups[key] = { autoKey: key, item: 'Kilif / Koruma', refDesList: [], partNumber: '', description: w.sleeveType, qty: 0, manufacturer: '', unit: 'mm' };
        sleeveGroups[key].refDesList.push(computeWireLabel(state, w));
        sleeveGroups[key].qty += Number(w.lengthMm) || 0;
      }
    });
    Object.values(sleeveGroups).forEach((g) => {
      computed.push({ autoKey: g.autoKey, item: g.item, refDes: g.refDesList.join(', '), partNumber: g.partNumber, description: g.description, qty: g.qty, manufacturer: g.manufacturer, unit: g.unit });
    });

    const leGroups = {};
    state.looseEnds.forEach((l) => {
      const key = `loose:${l.terminationType}`;
      if (!leGroups[key]) leGroups[key] = { autoKey: key, item: 'Sonlandirma', refDesList: [], partNumber: '', description: l.terminationType, qty: 0, manufacturer: '', unit: 'adet' };
      leGroups[key].refDesList.push(l.refDes);
      leGroups[key].qty += 1;
    });
    Object.values(leGroups).forEach((g) => {
      computed.push({ autoKey: g.autoKey, item: g.item, refDes: g.refDesList.join(', '), partNumber: g.partNumber, description: g.description, qty: g.qty, manufacturer: g.manufacturer, unit: g.unit });
    });

    const wireGroups = {};
    state.wires.forEach((w) => {
      const key = `wire:${w.cableType}:${w.awg}:${w.color}:${w.partNumber || 'NOPN'}`;
      if (!wireGroups[key]) wireGroups[key] = { autoKey: key, item: 'Kablo', refDesList: [], partNumber: w.partNumber, description: `${w.cableType}, AWG${w.awg}${w.color ? ', Renk: ' + w.color : ''}${w.shielded ? ', Ekranli' : ''}`, qty: 0, manufacturer: '', unit: 'mm', totalLen: 0 };
      wireGroups[key].refDesList.push(computeWireLabel(state, w));
      wireGroups[key].totalLen += Number(w.lengthMm) || 0;
    });
    Object.values(wireGroups).forEach((g) => {
      computed.push({ autoKey: g.autoKey, item: g.item, refDes: g.refDesList.join(', '), partNumber: g.partNumber, description: g.description, qty: g.totalLen, manufacturer: g.manufacturer, unit: g.unit });
    });

    mergeAutoRows(state.bom, computed);
  }

  function mergeAutoRows(existingArr, computedArr) {
    const computedKeys = new Set(computedArr.map((c) => c.autoKey));
    for (let i = existingArr.length - 1; i >= 0; i--) {
      const row = existingArr[i];
      if (row.autoKey && !row.locked && !computedKeys.has(row.autoKey)) {
        existingArr.splice(i, 1);
      }
    }
    computedArr.forEach((c) => {
      const existing = existingArr.find((r) => r.autoKey === c.autoKey);
      if (existing) {
        if (!existing.locked) {
          existing.qty = c.qty;
          existing.refDes = c.refDes;
          if (!existing.description) existing.description = c.description;
        }
      } else {
        existingArr.push({ id: nextId('bom'), auto: true, locked: false, ...c });
      }
    });
  }

  // ---------- Test plan auto-sync ----------
  function suggestTestsForCableType(cableType) {
    const t = [];
    t.push({ testName: 'Gorsel Muayene', procedure: 'Konnektor/kablo hasari, dogru pin yerlesimi ve etiketleme kontrolu.', equipment: 'Gozle muayene / buyutec', expectedResult: 'Hasar yok, etiketler dogru.' });
    t.push({ testName: 'Sureklilik Testi (Continuity)', procedure: 'Her iki uc arasinda multimetre ile direnc/sureklilik olcumu.', equipment: 'Multimetre', expectedResult: '< 1 Ohm, acik devre yok.' });
    if (cableType.includes('Koaksiyel')) {
      t.push({ testName: 'Empedans / VSWR Testi', procedure: 'RF analizor ile 50 Ohm hat empedansi ve VSWR olcumu.', equipment: 'VNA / RF Analizor', expectedResult: 'VSWR <= 1.5:1 (belirtilen frekans bandinda)' });
      t.push({ testName: 'Ekran Sureklilik Testi', procedure: 'Ekran ile konnektor govdesi arasi direnc olcumu.', equipment: 'Multimetre / Micro-ohmmetre', expectedResult: '< 0.1 Ohm' });
    }
    if (cableType.includes('Ekranli')) {
      t.push({ testName: 'Ekran Sureklilik Testi', procedure: 'Ekran orgusu ile topraklama noktasi arasi direnc olcumu.', equipment: 'Multimetre / Micro-ohmmetre', expectedResult: '< 0.1 Ohm' });
    }
    t.push({ testName: 'Izolasyon Direnci Testi', procedure: 'Komsu damarlar / govde ile aradaki izolasyon direncinin olculmesi.', equipment: 'Megommetre (500V DC)', expectedResult: '> 100 Mohm' });
    t.push({ testName: 'Polarite / Pin-out Dogrulama', procedure: 'Baglanti listesine gore uctan uca pin eslesmesinin dogrulanmasi.', equipment: 'Pin-out test cihazi / multimetre', expectedResult: 'Baglanti listesiyle %100 uyumlu.' });
    return t;
  }

  function syncAutoTestPlan(state) {
    const computed = [];
    state.wires.forEach((w) => {
      const label = computeWireLabel(state, w);
      const tests = suggestTestsForCableType(w.cableType);
      tests.forEach((t) => {
        const autoKey = `wire:${w.id}:${t.testName}`;
        computed.push({ autoKey, wireId: w.id, netLabel: label, ...t });
      });
    });
    computed.push({ autoKey: 'general:hipot', wireId: null, netLabel: 'GENEL / TUM DEMET', testName: 'Yuksek Gerilim Dayanim (Hi-Pot) Testi', procedure: 'Demet genelinde komsu devreler ve govde arasinda yuksek gerilim dayanim testi.', equipment: 'Hi-Pot Test Cihazi', expectedResult: 'Atlama (breakdown) veya asiri sizinti akimi yok.' });
    mergeAutoRows(state.testPlan, computed);
  }

  window.HState = {
    nextId,
    TERMINATION_TYPES,
    CABLE_TYPES,
    AWG_OPTIONS,
    BOOT_TYPES,
    SLEEVE_TYPES,
    VIEW_DIRECTIONS,
    createEmptyState,
    demoState,
    addConnector,
    resizeConnectorPins,
    addLooseEnd,
    addWire,
    findConnector,
    findLooseEnd,
    findPin,
    endpointInfo,
    computeWireLabel,
    syncAutoBom,
    syncAutoTestPlan,
    suggestTestsForCableType
  };
})();
