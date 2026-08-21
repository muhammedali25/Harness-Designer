/* Harness Designer - Türetilmiş veriler
 *
 * Diyagramdan otomatik üretilen malzeme listesi (BOM) ve test planı.
 * Kullanıcının elle düzenlediği satırlar "kilitli" işaretlenerek korunur;
 * kilitsiz otomatik satırlar her senkronizasyonda yeniden hesaplanır.
 */
(function () {
  const nextId = (p) => HSchema.nextId(p);
  const L = (list, id) => HSchema.labelOf(list, id);

  /* Otomatik satırları mevcut listeyle birleştirir. */
  function mergeAutoRows(existingArr, computedArr, idPrefix) {
    const computedKeys = new Set(computedArr.map((c) => c.autoKey));
    for (let i = existingArr.length - 1; i >= 0; i--) {
      const row = existingArr[i];
      if (row.autoKey && !row.locked && !computedKeys.has(row.autoKey)) existingArr.splice(i, 1);
    }
    computedArr.forEach((c) => {
      const existing = existingArr.find((r) => r.autoKey === c.autoKey);
      if (existing) {
        if (!existing.locked) {
          existing.qty = c.qty;
          existing.refDes = c.refDes;
          if (!existing.description) existing.description = c.description;
          if (!existing.partNumber) existing.partNumber = c.partNumber;
          /* EHSİM stok numarası da parça numarası gibi davranır: kullanıcı
             elle bir değer yazdıysa senkronizasyon onu ezmez, boşsa varlıktan
             gelen değerle doldurulur. */
          if (!existing.ehsimStockNo) existing.ehsimStockNo = c.ehsimStockNo;
          /* "Kütüphaneye eklenmemiş" işareti TÜRETİLMİŞ bir veridir, kullanıcı
             girdisi değil: her senkronizasyonda kaynağından yeniden yazılır ki
             kullanıcı konektörü kütüphaneye bağladığında işaret satırda
             ASILI KALMASIN. Boş dizeyle de ezilir — koşullu yazsaydık işaret
             bir kez konduktan sonra hiç kalkmazdı.
             `in` denetimi bu işlevin test planı satırlarında da kullanılıyor
             olmasındandır; oradaki satırlarda alan hiç bulunmaz. */
          if ('undefLibrary' in c) existing.undefLibrary = c.undefLibrary;
          Object.keys(c).forEach((k) => {
            if (['testName', 'procedure', 'equipment', 'expectedResult', 'netLabel'].indexOf(k) >= 0) existing[k] = c[k];
          });
        }
      } else {
        existingArr.push(Object.assign({ id: nextId(idPrefix), auto: true, locked: false }, c));
      }
    });
  }

  /* ================= BOM ================= */

  function group(map, key, seed) {
    if (!map[key]) map[key] = Object.assign({ autoKey: key, refDesList: [], qty: 0 }, seed);
    return map[key];
  }

  /* Aynı kaleme birden çok varlık düşerse, ilk boş olmayan EHSİM stok
     numarası gruba yazılır (ör. iki konektörden yalnız birine girilmişse). */
  function stock(g, value) {
    if (!g.ehsimStockNo && value) g.ehsimStockNo = value;
    return g;
  }

  /* ---- "Kütüphaneye eklenmemiş" izi ----
   *
   * NEDEN SATIRA YAZILIYOR: parça numarasının boş olduğu satırdan bakınca
   * bellidir (ui/bom.js satırın kendisinden okur), ama "kütüphane kaydına bağlı
   * değil" bilgisi satırda HİÇ YOKTUR — libraryId varlığın üstündedir, BOM
   * satırının değil. Malzeme listesi ekranının varlıklara geri gitmesi
   * gerekmesin diye iz burada, satır üretilirken bırakılır.
   *
   * Bir BOM satırı birden çok konektörü toplayabilir (aynı P/N + pin sayısı +
   * cinsiyet tek satırda gruplanır). Bu yüzden bayrak değil, kütüphane bağı
   * OLMAYAN varlıkların Ref Des LİSTESİ tutulur: kullanıcı 4 konektörlü bir
   * satırda hangisinin bağsız olduğunu görebilmelidir.
   *
   * Yalnızca konektörde çağrılır; core/schema.js'te libraryId taşıyan tek
   * varlık odur (aynı gerekçe core/drc.js'teki kural kapsamında da yazılıdır). */
  function libLink(g, obj) {
    if (!g.noLibrary) g.noLibrary = [];
    const id = String(obj && obj.libraryId != null ? obj.libraryId : '').trim();
    if (!id) g.noLibrary.push(obj && obj.refDes ? obj.refDes : '?');
    return g;
  }

  function flush(map, out) {
    Object.values(map).forEach((g) => {
      out.push({
        autoKey: g.autoKey, item: g.item, refDes: g.refDesList.join(', '),
        partNumber: g.partNumber || '', ehsimStockNo: g.ehsimStockNo || '', description: g.description,
        qty: Math.round(g.qty * 100) / 100, unit: g.unit, manufacturer: g.manufacturer || '', notes: g.notes || '',
        /* Boş dize = "bu satırda kütüphane bağı eksiği yok" ya da "bu tür
           parçanın kütüphane kaydı zaten olmaz". İkisini ayırmak gerekmez:
           ekranda da CSV'de de gösterilecek bir şey kalmaz. */
        undefLibrary: (g.noLibrary || []).join(', ')
      });
    });
  }

  function syncBom(state) {
    const out = [];

    /* --- Konektörler --- */
    const conns = {};
    state.connectors.forEach((c) => {
      const key = 'conn:' + (c.partNumber || 'NOPN') + ':' + HSchema.signalPins(c).length + ':' + c.gender;
      const g = group(conns, key, {
        item: 'Konektör', partNumber: c.partNumber,
        description: L(HSchema.GENDERS, c.gender) + ', ' + HSchema.signalPins(c).length + ' pin'
          + (c.shell.size ? ', Gövde ' + c.shell.size : '') + (c.name ? ' — ' + c.name : ''),
        unit: 'adet', manufacturer: c.manufacturer
      });
      stock(g, c.ehsimStockNo);
      libLink(g, c);
      g.refDesList.push(c.refDes);
      g.qty += 1;
    });
    flush(conns, out);

    /* --- Karşılık (mating) konektörler ---
     * Tedarik aşamasında her konektörün karşılığının da sipariş edilmesi gerekir;
     * aksi hâlde kablo takımı bağlanacağı üniteye takılamaz. Bu satırlar
     * "tedarik kalemi" olarak ayrı gösterilir ve demetin kendi malzemesi değildir. */
    if (window.HLibrary && HLibrary.matingForConnector) {
      const mates = {};
      state.connectors.forEach((c) => {
        const m = HLibrary.matingForConnector(c);
        if (!m) return;
        const pn = m.partPattern || m.basePartNumber || '';
        const key = 'mate:' + (m.libraryId || 'yok') + ':' + (pn || 'NOPN');
        const g = group(mates, key, {
          item: 'Karşılık Konektör (Tedarik)',
          partNumber: pn,
          description: m.name +
            (m.confirmed ? '' : '  — parça numarası doğrulanmalı') +
            '  [' + c.refDes + ' konektörünün karşılığı]',
          unit: 'adet',
          notes: m.note || ''
        });
        g.refDesList.push(c.refDes);
        g.qty += 1;
      });
      flush(mates, out);
    }

    /* --- Kontaklar (crimp) ---
     * Parça numarası ve kıvırma aleti girilmemişse M39029 / M22520 referans
     * tablosundan tamamlanır. */
    const contacts = {};
    state.connectors.forEach((c) => {
      HSchema.signalPins(c).forEach((p) => {
        if (!HSchema.wiresAtPin(state, 'connector', c.id, p.id).length) return;
        const size = p.contactSize || '';
        const type = p.contactType === 'socket' ? 'socket' : 'pin';
        const pn = p.contactPN || (size ? HContacts.partNumberFor(size, type) : '');
        const tool = p.crimpTool || (size ? HContacts.toolFor(size).tool : '');
        const positioner = size ? HContacts.toolFor(size).positioner : '';
        const key = 'contact:' + (pn || 'NOPN') + ':' + (size || '?') + ':' + type;
        const g = group(contacts, key, {
          item: 'Kontak (Crimp)', partNumber: pn,
          description: (type === 'socket' ? 'Soket kontak' : 'Pim kontak') +
            (size ? ', boyut ' + size + ' (' + HContacts.awgRangeLabel(size) + ')' : ', boyut belirtilmedi'),
          notes: tool ? ('Alet: ' + tool + (positioner && positioner !== '—' ? ' / ' + positioner : '')) : '',
          unit: 'adet'
        });
        if (g.refDesList.indexOf(c.refDes) < 0) g.refDesList.push(c.refDes);
        g.qty += 1;
      });
    });
    flush(contacts, out);

    /* --- Aksesuarlar --- */
    const acc = {};
    state.connectors.forEach((c) => {
      const A = c.accessories;
      const push = (key, item, pn, desc, unit, ehsim) => {
        const g = group(acc, key, { item, partNumber: pn, description: desc, unit: unit || 'adet' });
        stock(g, ehsim);
        g.refDesList.push(c.refDes);
        g.qty += 1;
      };
      if (A.boot.type !== 'none') push('boot:' + A.boot.type + ':' + (A.boot.partNumber || 'NOPN'), 'Buşon', A.boot.partNumber, L(HSchema.BOOT_TYPES, A.boot.type), 'adet', A.boot.ehsimStockNo);
      if (A.backshell.type !== 'none') push('bs:' + A.backshell.type + ':' + (A.backshell.partNumber || 'NOPN'), 'Backshell', A.backshell.partNumber, L(HSchema.BACKSHELL_TYPES, A.backshell.type), 'adet', A.backshell.ehsimStockNo);
      if (A.dustCover.present) push('dust:' + (A.dustCover.partNumber || 'NOPN'), 'Toz Kapağı', A.dustCover.partNumber, 'Toz kapağı' + (A.dustCover.lanyard ? ' (zincirli)' : ''), 'adet', A.dustCover.ehsimStockNo);
      if (A.lockRing.present) push('lock:' + (A.lockRing.partNumber || 'NOPN'), 'Kilit Halkası', A.lockRing.partNumber, A.lockRing.type || 'Kilit halkası / kaplin', 'adet', A.lockRing.ehsimStockNo);
      if (A.jamNut.present) push('jam:' + (A.jamNut.partNumber || 'NOPN'), 'Panel Somunu', A.jamNut.partNumber, 'Jam nut', 'adet', A.jamNut.ehsimStockNo);
      if (A.grommet.present) push('grom:' + (A.grommet.partNumber || 'NOPN'), 'Grommet', A.grommet.partNumber, 'Sızdırmazlık lastiği', 'adet', A.grommet.ehsimStockNo);
      if (A.sealingPlug.qty > 0) {
        const key = 'plug:' + (A.sealingPlug.partNumber || 'NOPN');
        const g = group(acc, key, { item: 'Kavite Tıpası', partNumber: A.sealingPlug.partNumber, description: 'Boş kavite sızdırmazlık tıpası', unit: 'adet' });
        stock(g, A.sealingPlug.ehsimStockNo);
        g.refDesList.push(c.refDes);
        g.qty += Number(A.sealingPlug.qty) || 0;
      }
    });
    flush(acc, out);

    /* --- Terminaller --- */
    const terms = {};
    state.terminals.forEach((t) => {
      const key = 'term:' + t.type + ':' + (t.partNumber || 'NOPN') + ':' + (t.studSize || '');
      const g = group(terms, key, {
        item: 'Terminal', partNumber: t.partNumber,
        description: L(HSchema.TERMINAL_TYPES, t.type) + (t.studSize ? ', ' + t.studSize : '') + (t.awgRange ? ', AWG ' + t.awgRange : ''),
        unit: 'adet', manufacturer: t.manufacturer
      });
      stock(g, t.ehsimStockNo);
      g.refDesList.push(t.refDes);
      g.qty += 1;
    });
    flush(terms, out);

    /* --- Ek noktaları (splice) --- */
    const splices = {};
    state.nodes.forEach((n) => {
      if (n.type !== 'splice' && n.type !== 'junction') return;
      const key = 'splice:' + n.method + ':' + (n.partNumber || 'NOPN');
      const g = group(splices, key, {
        item: 'Ek Noktası (Splice)', partNumber: n.partNumber,
        description: L(HSchema.SPLICE_METHODS, n.method), unit: 'adet'
      });
      stock(g, n.ehsimStockNo);
      g.refDesList.push(n.refDes);
      g.qty += 1;
    });
    flush(splices, out);

    /* --- Hat üstü elemanlar --- */
    const comps = {};
    state.components.forEach((c) => {
      const key = 'comp:' + c.type + ':' + (c.partNumber || c.value || 'NOPN');
      const g = group(comps, key, {
        item: L(HSchema.COMPONENT_TYPES, c.type), partNumber: c.partNumber,
        description: (c.value || '') + (c.rating ? ', ' + c.rating : ''),
        unit: 'adet', manufacturer: c.manufacturer
      });
      stock(g, c.ehsimStockNo);
      g.refDesList.push(c.refDes);
      g.qty += 1;
    });
    flush(comps, out);

    /* --- Kablolar (uzunluk toplamı) --- */
    const wires = {};
    state.wires.forEach((w) => {
      const awg = HSchema.wireAwg(state, w);
      const color = HSchema.wireColor(state, w);
      const key = 'wire:' + w.cableType + ':' + awg + ':' + HColors.codeLabel(color) + ':' + (w.partNumber || 'NOPN');
      const g = group(wires, key, {
        item: 'Kablo', partNumber: w.partNumber,
        description: L(HSchema.CABLE_TYPES, w.cableType) + ', AWG' + awg
          + (color.base ? ', ' + HColors.trLabel(color) : '') + (w.shielded ? ', ekranlı' : ''),
        unit: 'mm'
      });
      /* Damar bir kablo kaydına bağlıysa ve kendi stok numarası girilmemişse,
         stok numarası o kablonun kaydından gelir. */
      const cab = w.cableId ? HSchema.findCable(state, w.cableId) : null;
      stock(g, w.ehsimStockNo || (cab ? cab.ehsimStockNo : ''));
      g.refDesList.push(HSchema.computeWireLabel(state, w));
      g.qty += Number(w.lengthMm) || 0;
    });
    flush(wires, out);

    /* --- Kılıf / koruma --- */
    const sleeves = {};
    state.wires.forEach((w) => {
      if (!w.sleeveType || w.sleeveType === 'none') return;
      const key = 'sleeve:' + w.sleeveType;
      const g = group(sleeves, key, { item: 'Kılıf / Koruma', description: L(HSchema.SLEEVE_TYPES, w.sleeveType), unit: 'mm' });
      g.refDesList.push(HSchema.computeWireLabel(state, w));
      g.qty += Number(w.lengthMm) || 0;
    });
    state.segments.forEach((s) => {
      if (!s.sleeveType || s.sleeveType === 'none') return;
      const key = 'sleeve-seg:' + s.sleeveType + ':' + (s.sleevePartNumber || 'NOPN');
      const g = group(sleeves, key, {
        item: 'Kılıf / Koruma', partNumber: s.sleevePartNumber,
        description: L(HSchema.SLEEVE_TYPES, s.sleeveType) + ' (demet parçası)', unit: 'mm'
      });
      stock(g, s.ehsimStockNo);
      g.refDesList.push(s.refDes);
      g.qty += Number(s.lengthMm) || 0;
    });
    flush(sleeves, out);

    mergeAutoRows(state.bom, out, 'bom');
    return state.bom;
  }

  /* ================= Test planı ================= */

  /* Bir kabloya ÖZGÜ testler. Her kabloda aynı metinle tekrarlanan testler
   * buraya girmez; onlar demet geneli tek satır olarak syncTestPlan'da üretilir
   * (bkz. 'general:' anahtarlı satırlar). */
  function testsForWire(state, w) {
    const t = [];
    /* Görsel muayene demet geneli TEK satırdır (bkz. syncTestPlan): metni
     * kabloya göre değişmiyordu, her kablo için ayrı satır basılınca test
     * planı aynı cümleyi kablo sayısı kadar tekrarlıyordu (örnek projede
     * 11, gerçek projede 161 kez) ve çizelge tek başına yapraklar dolduruyordu.
     *
     * Süreklilik/bağlantı ölçümü MIL-STD-202G Metod 303 standart paketinden
     * gelir (bkz. data/teststd.js); burada tekrarlanmaz. */

    if (w.cableType === 'coax') {
      t.push({
        testName: 'Empedans / VSWR Testi',
        procedure: 'RF analizör ile hat empedansı ve VSWR ölçümü.',
        equipment: 'VNA / RF Analizör',
        expectedResult: 'VSWR ≤ 1.5:1 (belirtilen frekans bandında), empedans 50 Ω ±2 Ω.'
      });
    }
    if (w.shielded) {
      t.push({
        testName: 'Ekran Süreklilik Testi',
        procedure: 'Ekran örgüsü ile konektör gövdesi / topraklama noktası arası direnç ölçümü.',
        equipment: 'Mikro-ohmmetre',
        expectedResult: '< 0.1 Ω'
      });
    }
    if (w.twisted) {
      t.push({
        testName: 'Büküm Adımı Doğrulama',
        procedure: 'Bükümlü çiftin metre başına tur sayısının ölçülmesi.',
        equipment: 'Cetvel / gözle sayım',
        expectedResult: (w.twistPerMeter ? w.twistPerMeter : 'Belirtilen değer') + ' ±%10'
      });
    }
    /* İzolasyon direnci demet geneli bir ölçümdür ve MIL-STD-202G Metod 302
     * standart paketinde yer alır; kablo başına tekrarlanmaz. */
    return t;
  }

  function syncTestPlan(state) {
    const out = [];

    /* --- Standart kabul testleri (MIL-STD-202G) ---
     * Şartname metinleri ve limit değerleri data/teststd.js içinde tanımlıdır;
     * çizelgenin başında yer alırlar. */
    if (window.HTestStd) {
      HTestStd.buildRows(state).forEach((r) => out.push(r));
    }

    state.wires.forEach((w) => {
      const label = HSchema.computeWireLabel(state, w);
      testsForWire(state, w).forEach((t) => {
        out.push(Object.assign({ autoKey: 'wire:' + w.id + ':' + t.testName, wireId: w.id, netLabel: label }, t));
      });
    });

    /* Ek noktaları için çekme testi */
    state.nodes.filter((n) => n.type === 'splice').forEach((n) => {
      out.push({
        autoKey: 'splice:' + n.id, wireId: null, netLabel: n.refDes,
        testName: 'Ek Noktası Çekme Testi (Pull Test)',
        procedure: 'Splice bağlantısına AWG değerine karşılık gelen minimum çekme kuvvetinin uygulanması.',
        equipment: 'Kalibreli çekme test cihazı',
        expectedResult: 'MIL-STD/IPC-A-620 tablosundaki minimum çekme kuvvetinde kopma veya sıyrılma yok.'
      });
    });

    /* Topraklama noktaları için bağ direnci */
    state.nodes.filter((n) => n.type === 'ground' || n.type === 'shieldTie').forEach((n) => {
      out.push({
        autoKey: 'gnd:' + n.id, wireId: null, netLabel: n.refDes,
        testName: 'Topraklama Bağ Direnci (Bonding)',
        procedure: 'Topraklama noktası ile şase arasındaki bağ direncinin ölçülmesi.',
        equipment: 'Mikro-ohmmetre / bonding tester',
        expectedResult: '< 2.5 mΩ'
      });
    });

    /* Kutuplu elemanlar için yön doğrulama */
    state.components.forEach((c) => {
      const def = HSchema.COMPONENT_TYPES.find((t) => t.id === c.type);
      if (!def || !def.polar) return;
      out.push({
        autoKey: 'comp:' + c.id, wireId: null, netLabel: c.refDes,
        testName: 'Kutup Yönü Doğrulama',
        procedure: c.refDes + ' (' + (c.value || def.tr) + ') elemanının yön/kutup doğrulaması.',
        equipment: 'Multimetre (diyot kademesi)',
        expectedResult: 'İleri yönde iletim, ters yönde açık devre; yerleşim yönü çizimle uyumlu.'
      });
    });

    /* Genel testler — demetin tamamı için bir kez uygulanır. */
    out.push({
      autoKey: 'general:visual', wireId: null, netLabel: 'GENEL / TÜM DEMET',
      testName: 'Görsel Muayene',
      procedure: 'Konektör/kablo hasarı, doğru pin yerleşimi, kıvırma kalitesi ve etiketleme kontrolü (tüm uçlar).',
      equipment: 'Gözle muayene / büyüteç (10x)',
      expectedResult: 'Hasar yok, etiketler doğru, kıvırma IPC/WHMA-A-620 Sınıf 3 kriterlerine uygun.'
    });
    out.push({
      autoKey: 'general:pinout', wireId: null, netLabel: 'GENEL / TÜM DEMET',
      testName: 'Pin-out Doğrulama',
      procedure: 'Bağlantı listesine göre uçtan uca pin eşleşmesinin doğrulanması.',
      equipment: 'Kablo demeti test cihazı',
      expectedResult: 'Bağlantı listesiyle %100 uyumlu, çapraz bağlantı yok.'
    });
    /* İzolasyon direnci ve yüksek gerilim dayanımı, MIL-STD-202G Metod 302 ve
     * Metod 301 olarak standart paketten gelir; burada tekrarlanmaz. */

    mergeAutoRows(state.testPlan, out, 'test');
    return state.testPlan;
  }

  function syncAll(state) {
    syncBom(state);
    syncTestPlan(state);
  }

  window.HDerive = { syncBom, syncTestPlan, syncAll, mergeAutoRows, testsForWire };
})();
