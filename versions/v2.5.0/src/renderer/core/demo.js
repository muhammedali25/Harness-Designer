/* Harness Designer - Örnek proje
 *
 * Uygulama ilk açıldığında yüklenen, tüm yeni varlık tiplerini gösteren
 * temsili bir kablo demeti: ana konektör, dallanma noktası, ek noktası (splice),
 * topraklama, terminaller, koruma diyodu ve renkli/ekranlı kablolar.
 */
(function () {
  function build() {
    const s = HSchema.createEmpty();
    s.meta.projectName = 'Örnek Harness — Sensör Arayüz Kablosu';
    s.meta.description = 'Sensör arayüz kablo demeti';
    s.meta.partNumber = 'HW-1042-01';
    s.meta.drawingNumber = 'HW-1042-01WW';
    s.meta.platform = 'Test Standı';

    /* --- Konektörler --- */
    const j1 = HSchema.addConnector(s, {
      refDes: 'J1', name: 'ADC Ünitesi', gender: 'pin', x: 90, y: 120, pinCount: 4,
      breakoutMm: 30, stripLengthMm: 6
    });
    HLibrary.applyToConnector(j1, HLibrary.findById('d38999-3-plug'));
    j1.partNumber = 'D38999/26WB35PN';
    j1.shell.size = '11';
    j1.accessories.boot.type = 'angle90';
    j1.accessories.boot.partNumber = 'M85049/82-12A';
    j1.accessories.backshell.type = 'emi-band';
    j1.accessories.backshell.partNumber = 'M85049/38-13N';
    j1.accessories.backshell.emiBand = true;
    j1.accessories.dustCover.present = true;
    j1.accessories.dustCover.partNumber = 'M85049/95-12A';
    j1.accessories.dustCover.lanyard = true;
    const j1p = HSchema.signalPins(j1);
    [['ADC1_SIGNAL', '20'], ['ADC1_RETURN', '20'], ['ADC1_PWR_28V', '16'], ['ADC1_GND', '16']]
      .forEach(([sig, size], i) => { if (j1p[i]) { j1p[i].signal = sig; j1p[i].contactSize = size; j1p[i].contactPN = 'M39029/58-360'; } });

    const j2 = HSchema.addConnector(s, {
      refDes: 'J2', name: 'Sensör Modülü', gender: 'socket', x: 880, y: 90, pinCount: 3,
      breakoutMm: 25, stripLengthMm: 6
    });
    HLibrary.applyToConnector(j2, HLibrary.findById('d38999-3-recep'));
    j2.partNumber = 'D38999/24WB35SN';
    j2.shell.size = '11';
    j2.accessories.boot.type = 'straight';
    j2.accessories.backshell.type = 'straight';
    const j2p = HSchema.signalPins(j2);
    [['ADC2_SIGNAL', '20'], ['ADC2_RETURN', '20'], ['ADC2_PWR_28V', '16']]
      .forEach(([sig, size], i) => { if (j2p[i]) { j2p[i].signal = sig; j2p[i].contactSize = size; } });

    const j3 = HSchema.addConnector(s, {
      refDes: 'J3', name: 'Güç Girişi', gender: 'socket', x: 880, y: 420, pinCount: 2
    });
    HLibrary.applyToConnector(j3, HLibrary.findById('deutsch-dt'));
    j3.partNumber = 'DT06-2S';
    const j3p = HSchema.signalPins(j3);
    j3p[0].signal = 'PWR_28V';
    j3p[1].signal = 'PWR_RTN';

    /* --- Demet noktaları --- */
    const bp1 = HSchema.addNode(s, { type: 'breakout', refDes: 'BP1', x: 560, y: 250 });
    const sp1 = HSchema.addNode(s, { type: 'splice', refDes: 'SP1', method: 'crimp', partNumber: 'D-436-36', x: 560, y: 430 });
    const gnd1 = HSchema.addNode(s, { type: 'ground', refDes: 'GND1', partNumber: 'Şase civatası M5', x: 330, y: 560 });

    /* --- Terminaller --- */
    const e1 = HSchema.addTerminal(s, {
      refDes: 'E1', type: 'ring', signal: 'CHASSIS_GND', partNumber: 'PIDG 320565',
      manufacturer: 'TE Connectivity', studSize: 'M5', awgRange: '22-18',
      insulation: 'PIDG', crimpTool: 'M22520/5-01', x: 150, y: 560
    });
    HSchema.addTerminal(s, {
      refDes: 'E2', type: 'faston-f', signal: 'PWR_28V_TP', partNumber: '160758-2',
      manufacturer: 'TE Connectivity', awgRange: '20-16', x: 880, y: 560
    });

    /* --- Hat üstü eleman --- */
    const d1 = HSchema.addComponent(s, {
      type: 'diode', refDes: 'D1', value: '1N4007', partNumber: '1N4007',
      manufacturer: 'Vishay', rating: '1 A / 1000 V', x: 700, y: 400
    });
    d1.pins[0].signal = 'PWR_28V';
    d1.pins[1].signal = 'PWR_28V_PROT';

    /* --- Kablolar --- */
    const W = (opts) => HSchema.addWire(s, opts);

    W({
      endA: { kind: 'connector', refId: j1.id, pinId: j1p[0].id },
      endB: { kind: 'connector', refId: j2.id, pinId: j2p[0].id },
      cableType: 'coax', awg: '24', color: 'BK', shielded: true, lengthMm: 450,
      partNumber: 'RG-316', sleeveType: 'heatshrink',
      notes: 'RF hattını keskin bükmeyin; minimum bükülme yarıçapı 12 mm.'
    });
    W({
      endA: { kind: 'connector', refId: j1.id, pinId: j1p[1].id },
      endB: { kind: 'connector', refId: j2.id, pinId: j2p[1].id },
      cableType: 'twisted-pair', awg: '22', color: { base: 'WH', stripe: 'BU' },
      twisted: true, twistPerMeter: '12 tur/m', lengthMm: 450,
      partNumber: 'M27500-22TG2T14'
    });
    W({
      endA: { kind: 'connector', refId: j1.id, pinId: j1p[2].id },
      endB: { kind: 'node', refId: bp1.id },
      cableType: 'single', awg: '20', color: 'RD', lengthMm: 260,
      partNumber: 'M22759/16-20-2', currentA: '4',
      notes: '28 V hat; güç kaynağı açıkken temas ettirmeyin.'
    });
    W({
      endA: { kind: 'node', refId: bp1.id },
      endB: { kind: 'connector', refId: j2.id, pinId: j2p[2].id },
      cableType: 'single', awg: '20', color: 'RD', lengthMm: 210,
      partNumber: 'M22759/16-20-2', currentA: '2'
    });
    W({
      endA: { kind: 'node', refId: bp1.id },
      endB: { kind: 'component', refId: d1.id, pinId: d1.pins[0].id },
      cableType: 'single', awg: '20', color: 'RD', lengthMm: 180,
      partNumber: 'M22759/16-20-2'
    });
    W({
      endA: { kind: 'component', refId: d1.id, pinId: d1.pins[1].id },
      endB: { kind: 'connector', refId: j3.id, pinId: j3p[0].id },
      cableType: 'single', awg: '20', color: 'RD', lengthMm: 150,
      partNumber: 'M22759/16-20-2'
    });
    W({
      endA: { kind: 'connector', refId: j1.id, pinId: j1p[3].id },
      endB: { kind: 'node', refId: sp1.id },
      cableType: 'single', awg: '16', color: 'BK', lengthMm: 300,
      partNumber: 'M22759/16-16-0'
    });
    W({
      endA: { kind: 'node', refId: sp1.id },
      endB: { kind: 'connector', refId: j3.id, pinId: j3p[1].id },
      cableType: 'single', awg: '16', color: 'BK', lengthMm: 240,
      partNumber: 'M22759/16-16-0'
    });
    W({
      endA: { kind: 'node', refId: sp1.id },
      endB: { kind: 'node', refId: gnd1.id },
      cableType: 'single', awg: '16', color: 'GNYE', lengthMm: 280,
      partNumber: 'M22759/16-16-5'
    });
    W({
      endA: { kind: 'node', refId: gnd1.id },
      endB: { kind: 'terminal', refId: e1.id },
      cableType: 'single', awg: '16', color: 'GNYE', lengthMm: 90,
      partNumber: 'M22759/16-16-5'
    });
    /* Ekran sonlandırması: J1 gövdesinden topraklamaya */
    const j1Shell = HSchema.shellPin(j1);
    if (j1Shell) {
      W({
        endA: { kind: 'connector', refId: j1.id, pinId: j1Shell.id },
        endB: { kind: 'node', refId: gnd1.id },
        cableType: 'shielded-single', awg: '22', color: 'SR', shielded: true, lengthMm: 200,
        partNumber: 'M27500-22SB1T14',
        notes: 'Ekran sonlandırmasını backshell EMI bandı üzerinden şase topraklamasına bağlayın.'
      });
    }

    HDerive.syncAll(s);
    return s;
  }

  window.HDemo = { build };
})();
