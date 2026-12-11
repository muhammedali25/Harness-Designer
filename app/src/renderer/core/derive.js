/* Harness Designer - Türetilmiş veriler
 *
 * Diyagramdan otomatik üretilen malzeme listesi (BOM) ve test planı.
 * Kullanıcının elle düzenlediği satırlar "kilitli" işaretlenerek korunur;
 * kilitsiz otomatik satırlar her senkronizasyonda yeniden hesaplanır.
 */
(function () {
  const nextId = (p) => HSchema.nextId(p);
  const L = (list, id) => HSchema.labelOf(list, id);
  const bomUsage = new WeakMap();

  function addUse(row, kind, reference, amount, reason = '', pinId, status = '') {
    (row.uses ||= []).push({ kind, id: reference.id,
      label: reference.refDes || reference.label || String(reference.id), amount, reason, pinId, status });
  }

  function detailsFor(state, row) {
    const match = bomUsage.get(state)?.get(row.autoKey);
    const uses = match?.uses || [];
    const known = uses.filter(use => use.amount != null).reduce((sum, use) => sum + use.amount, 0);
    const missing = uses.filter(use => use.amount == null);
    return { uses, known, missing, expected: match?.qty ?? null, unit: match?.unit || row.unit };
  }

  /* Otomatik satırları mevcut listeyle birleştirir. */
  function mergeAutoRows(existingArr, computedArr, idPrefix) {
    const computedKeys = new Set(computedArr.map((c) => c.autoKey));
    for (let i = existingArr.length - 1; i >= 0; i--) {
      const row = existingArr[i];
      if (row.autoKey && row.auto !== false && !row.locked && !computedKeys.has(row.autoKey)) existingArr.splice(i, 1);
    }
    computedArr.forEach((c) => {
      const existing = existingArr.find((r) => r.autoKey === c.autoKey);
      if (existing) {
        if (!existing.locked) {
          existing.qty = c.qty;
          existing.refDes = c.refDes;
          if (!existing.description) existing.description = c.description;
          if (c.pnHint) {
            // Eski otomatik satırda türetilen şablon veya aday sipariş alanına yazılmıştı.
            // Satır kimliği ve düzenlenmiş değerleri korunur.
            if (!existing.pnHint && !existing.pnSelected && existing.auto) {
              const previous = bomPartNumber(existing);
              if (previous.kind !== 'selected' &&
                  (previous.kind || String(existing.partNumber || '').trim() === c.pnHint.value)) {
                existing.partNumber = '';
              }
            }
            existing.pnHint = c.pnHint;
          } else if ('undefLibrary' in c) {
            delete existing.pnHint;
          }
          if (!existing.partNumber && !existing.pnSelected) existing.partNumber = c.partNumber;
          const priorSupply = existing.supplySource;
          if (c.supplySource) {
            for (const field of ['manufacturer', 'ehsimStockNo']) {
              if (!existing.manualFields?.[field] &&
                  (!existing[field] || (priorSupply && existing[field] === priorSupply[field]))) {
                existing[field] = c[field];
              }
            }
            existing.supplySource = c.supplySource;
          }
          if (c.supplyConflict || 'supplyConflict' in existing) existing.supplyConflict = !!c.supplyConflict;
          /* EHSİM stok numarası da parça numarası gibi davranır: kullanıcı
             elle bir değer yazdıysa senkronizasyon onu ezmez, boşsa varlıktan
             gelen değerle doldurulur. */
          if (!c.supplySource && !existing.ehsimStockNo) existing.ehsimStockNo = c.ehsimStockNo;
          /* "Kütüphaneye eklenmemiş" işareti TÜRETİLMİŞ bir veridir, kullanıcı
             girdisi değil: her senkronizasyonda kaynağından yeniden yazılır ki
             kullanıcı konektörü kütüphaneye bağladığında işaret satırda
             ASILI KALMASIN. Boş dizeyle de ezilir — koşullu yazsaydık işaret
             bir kez konduktan sonra hiç kalkmazdı.
             `in` denetimi bu işlevin test planı satırlarında da kullanılıyor
             olmasındandır; oradaki satırlarda alan hiç bulunmaz. */
          if ('undefLibrary' in c) existing.undefLibrary = c.undefLibrary;
          if ('unverifiedLibrary' in c) existing.unverifiedLibrary = c.unverifiedLibrary;
          if (c.contactSources) existing.contactSources = c.contactSources;
          if ('coverLengthIssue' in c) existing.coverLengthIssue = c.coverLengthIssue;
          if (c.lengthIssue || 'lengthIssue' in existing) existing.lengthIssue = c.lengthIssue || '';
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

  // Eski karşılık anahtarının son alanı, otomatik kopyalanan değeri tanımaya
  // yarar. Geçerli P/N içinde iki nokta da olabileceği için kalan metin bütündür.
  function legacyMateHint(key, number) {
    const split = key.indexOf(':', 5);
    if (split < 0 || key.slice(split + 1) !== number) return null;
    const libraryId = key.slice(5, split);
    if (libraryId === 'yok') return { kind: 'missing', value: '' };
    const entry = window.HLibrary && HLibrary.findById(libraryId);
    // Eski sürüm, karşılık kaydı P/N alanı içermediğinde kaynak konektörün
    // kendi numarasını kopyalardı.
    if (entry && !entry.partPattern) return { kind: 'missing', value: '' };
    const kind = (entry ? HLibrary.partNumberTemplate(entry) === number : /_{2,}/.test(number))
      ? 'template' : 'candidate';
    return { kind, value: number };
  }

  function bomPartNumber(row) {
    const number = String(row && row.partNumber != null ? row.partNumber : '').trim();
    const key = String(row && row.autoKey || '');
    const mateRow = key.startsWith('mate:');
    const hint = row?.pnHint;
    const knownHint = hint && ['missing', 'template', 'candidate', 'suggested'].includes(hint.kind);
    if (knownHint && (!number || (hint.kind === 'template' && hint.value === number))) {
      return { kind: hint.kind, value: '', reference: hint.value || '' };
    }
    if (number && row.auto && !knownHint) {
      const legacy = mateRow && legacyMateHint(key, number);
      if (legacy && (!row.pnSelected || legacy.kind === 'template')) {
        return { kind: legacy.kind, value: '', reference: legacy.value };
      }
      if (key.startsWith('conn:') && /_{2,}/.test(number) && window.HLibrary &&
          HLibrary.all().some(entry => HLibrary.partNumberTemplate(entry) === number)) {
        return { kind: 'template', value: '', reference: number };
      }
    }
    if (!number) return { kind: mateRow ? 'missing' : '', value: '', reference: '' };
    return { kind: (knownHint || mateRow || row.pnSelected) ? 'selected' : '', value: number, reference: '' };
  }

  function group(map, key, seed) {
    if (!map[key]) map[key] = Object.assign({ autoKey: key, refDesList: [], qty: 0 }, seed);
    return map[key];
  }

  function supplyKey(row) {
    return JSON.stringify([row.manufacturer, row.ehsimStockNo]
      .map(value => String(value || '').trim().toUpperCase()));
  }

  function supplyGroup(map, key, seed, stockNo) {
    const supplySource = { manufacturer: seed.manufacturer || '', ehsimStockNo: stockNo || '' };
    return group(map, key + '|supplier:' + supplyKey(supplySource), {
      ...seed, ...supplySource, supplySource, autoKey: key
    });
  }

  /* Sade eski anahtar tek tedarikçi varken korunur. Ayrılmış satırlar bir
     tedarikçi sonradan silinse bile aynı kimlikle yeniden hesaplanır. */
  function assignSupplyKeys(rows, existing) {
    const groups = new Map();
    const previous = new Map(existing.map(row => [row.autoKey, row]));
    for (const row of rows) {
      if (!row.supplySource) continue;
      if (!groups.has(row.autoKey)) groups.set(row.autoKey, []);
      groups.get(row.autoKey).push(row);
    }
    for (const [baseKey, suppliers] of groups) {
      const old = previous.get(baseKey);
      const conflict = suppliers.length > 1;
      const oldKey = old && supplyKey(old.supplySource || old);
      const known = suppliers.find(row => supplyKey(row.supplySource) === oldKey);
      for (const row of suppliers) {
        const identity = supplyKey(row.supplySource);
        const newKey = baseKey + '|supplier:' + identity;
        if ((conflict && row !== known) || previous.has(newKey)) row.autoKey = newKey;
        row.supplyConflict = conflict;
      }
      // Kilitli satırın sayısı kullanıcıya aittir. Çelişkiyi görünür kıl.
      if (old?.locked && conflict) old.supplyConflict = true;
    }
    return rows;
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

  function reviewLink(g, obj, kind) {
    let pending = !!obj.libraryUnverified;
    if (window.HLibrary && HLibrary.isUnverified) {
      const entry = kind === 'connector' ? HLibrary.findById(obj.libraryId) :
        kind === 'terminal' ? HLibrary.findTerminal(obj.catalogId) :
        kind === 'accessory' ? HLibrary.accessoryEntries('backshell').concat(
          HLibrary.accessoryEntries('boot'), HLibrary.accessoryEntries('cover')).find(row => row.id === obj.catalogId) :
        ['cable', 'wire'].includes(kind) && window.HCables ? HCables.findById(obj.catalogId) : null;
      if (entry) {
        pending = HLibrary.isUnverified(entry);
        if (kind !== 'connector' && obj.partNumber) {
          const number = HLibrary.catalogPartNumber(entry, kind === 'wire' ? 'cable' : kind);
          pending ||= !number || number !== String(obj.partNumber).trim();
        }
      }
    }
    if (pending) { if (!g.unverified) g.unverified = []; g.unverified.push(obj.refDes || '?'); }
  }

  function flush(map, out) {
    Object.values(map).forEach((g) => {
      out.push({
        autoKey: g.autoKey, item: g.item, refDes: g.refDesList.join(', '),
        partNumber: g.partNumber || '', ehsimStockNo: g.ehsimStockNo || '', description: g.description,
        qty: g.qty, unit: g.unit,
        manufacturer: g.manufacturer || '', notes: g.notes || '',
        ...('coverLengthIssue' in g ? { coverLengthIssue: g.coverLengthIssue } : {}),
        ...(g.lengthIssue ? { lengthIssue: g.lengthIssue } : {}),
        ...(g.supplySource ? { supplySource: g.supplySource } : {}),
        /* Boş dize = "bu satırda kütüphane bağı eksiği yok" ya da "bu tür
           parçanın kütüphane kaydı zaten olmaz". İkisini ayırmak gerekmez:
           ekranda da CSV'de de gösterilecek bir şey kalmaz. */
        undefLibrary: (g.noLibrary || []).join(', '),
        unverifiedLibrary: (g.unverified || []).join(', '),
        ...(g.pnHint ? { pnHint: g.pnHint } : {}),
        ...(g.contactSources ? { contactSources: Object.fromEntries(
          Object.entries(g.contactSources).map(([kind, pins]) => [kind, pins.join(', ')])) } : {})
      });
      if (g.uses) out[out.length - 1].uses = g.uses;
    });
  }

  function sharedCoveringBomFields(state, bundle) {
    const cover = HSchema.groupCovering(state, bundle);
    const qty = cover.lengthMm === null ? '' : cover.lengthMm;
    const coverLengthIssue = cover.lengthMm === null
      ? (cover.spans.length || cover.fanout ? 'missing-length' : 'no-route') : '';
    return { qty, coverLengthIssue };
  }

  /* Açılan eski projedeki ortak kaplama satırını güncelle. El ile
     hazırlanan ve kilitlenen satırlar dahil diğer kayıtları koru. */
  function refreshSharedCoveringRows(state) {
    const groups = new Map((state.wireGroups || []).filter((bundle) =>
      bundle?.sleeveType && bundle.sleeveType !== 'none').map((bundle) =>
      ['sleeve-group:' + bundle.id + ':' + bundle.sleeveType, bundle]));
    (state.bom || []).forEach((row) => {
      const bundle = row && row.auto && !row.locked && groups.get(row.autoKey);
      if (bundle) Object.assign(row, sharedCoveringBomFields(state, bundle));
    });
  }

  function positiveMm(value) {
    const mm = Number(value);
    return Number.isFinite(mm) && mm > 0 ? mm : null;
  }

  function addMeasuredLength(row, length, kind, reference) {
    addUse(row, kind, reference, length.mm, length.mm === null ? length.status : '');
    if (length.mm === null) {
      row.qty = '';
      row.lengthIssue ||= length.status;
    } else if (row.qty !== '') {
      row.qty += length.mm;
    }
  }

  function measuredBomRows(state) {
    const out = [];
    /* --- Kablolar (uzunluk toplamı) --- */
    const wires = {};
    (state.cables || []).forEach((c) => {
      const members = HSchema.cableWires(state, c);
      const { fixedMm, purchase } = HSchema.cableBodyMeasurement(state, c, members);
      if (!members.length && fixedMm === null) return;
      const count = c.conductors.filter((d) => !d.isShield).length;
      const key = 'cable:' + c.type + ':' + count + ':' + (c.partNumber || c.id);
      const g = supplyGroup(wires, key, {
        item: 'Çok Damarlı Kablo', partNumber: c.partNumber,
        description: L(HSchema.CABLE_TYPES, c.type) + ', ' + count + ' damar',
        unit: 'mm', manufacturer: c.manufacturer
      }, c.ehsimStockNo);
      reviewLink(g, c, 'cable');
      g.refDesList.push(c.refDes);
      addMeasuredLength(g, purchase, 'cable', c);
    });
    state.wires.forEach((w) => {
      const body = w.cableId ? HSchema.findCable(state, w.cableId) : null;
      if (body && (body.conductors || []).some((d) => d.id === w.conductorId)) return;
      const awg = HSchema.wireAwg(state, w);
      const color = HSchema.wireColor(state, w);
      const key = 'wire:' + w.cableType + ':' + awg + ':' + HColors.codeLabel(color) + ':' + (w.partNumber || 'NOPN');
      const g = supplyGroup(wires, key, {
        item: 'Kablo', partNumber: w.partNumber,
        description: L(HSchema.CABLE_TYPES, w.cableType) + ', AWG' + awg
          + (color.base ? ', ' + HColors.trLabel(color) : '') + (w.shielded ? ', ekranlı' : ''),
        unit: 'mm', manufacturer: w.manufacturer
      }, w.ehsimStockNo);
      if (w.catalogId || w.libraryUnverified)
        reviewLink(g, { ...w, refDes: HSchema.computeWireLabel(state, w) }, 'wire');
      g.refDesList.push(HSchema.computeWireLabel(state, w));
      addMeasuredLength(g, HSchema.wireLength(state, w), 'wire',
        { id: w.id, label: HSchema.computeWireLabel(state, w) });
    });
    flush(wires, out);

    /* --- Kılıf / koruma --- */
    const sleeves = {};
    state.wires.forEach((w) => {
      if (!w.sleeveType || w.sleeveType === 'none') return;
      const key = 'sleeve:' + w.sleeveType;
      const g = group(sleeves, key, { item: 'Kılıf / Koruma', description: L(HSchema.SLEEVE_TYPES, w.sleeveType), unit: 'mm' });
      g.refDesList.push(HSchema.computeWireLabel(state, w));
      addMeasuredLength(g, HSchema.wireLength(state, w), 'wire',
        { id: w.id, label: HSchema.computeWireLabel(state, w) });
    });
    state.segments.forEach((s) => {
      if (!s.sleeveType || s.sleeveType === 'none') return;
      const key = 'sleeve-seg:' + s.sleeveType + ':' + (s.sleevePartNumber || 'NOPN');
      const g = supplyGroup(sleeves, key, {
        item: 'Kılıf / Koruma', partNumber: s.sleevePartNumber,
        description: L(HSchema.SLEEVE_TYPES, s.sleeveType) + ' (demet parçası)', unit: 'mm',
        manufacturer: s.manufacturer
      }, s.ehsimStockNo);
      g.refDesList.push(s.refDes);
      const mm = positiveMm(s.lengthMm);
      addMeasuredLength(g, { mm, status: mm === null ? 'missing-length' : 'known' }, 'segment', s);
    });

    flush(sleeves, out);
    return out;
  }

  /* Güncel miktarları yüklerken otomatik satırların kimliği ve el girişleri korunur. */
  function refreshMeasuredBomRows(state) {
    const measured = new Map(assignSupplyKeys(measuredBomRows(state), state.bom || [])
      .map(row => [row.autoKey, row]));
    const usage = new Map(bomUsage.get(state));
    measured.forEach((row, key) => usage.set(key, row));
    (state.wireGroups || []).forEach(group => {
      if (!group?.sleeveType || group.sleeveType === 'none') return;
      const material = sharedCoveringBomFields(state, group);
      const row = { qty: material.qty, unit: 'mm' };
      addUse(row, 'wireGroup', group, material.qty === '' ? null : material.qty, material.coverLengthIssue);
      usage.set('sleeve-group:' + group.id + ':' + group.sleeveType, row);
    });
    bomUsage.set(state, usage);
    (state.bom || []).forEach((row) => {
      const fresh = row?.auto && !row.locked && measured.get(row.autoKey);
      if (!fresh) return;
      row.qty = fresh.qty;
      row.lengthIssue = fresh.lengthIssue || '';
    });
  }

  function syncBom(state) {
    const out = [];

    /* --- Konektörler --- */
    const conns = {};
    state.connectors.forEach((c) => {
      const key = 'conn:' + (c.partNumber || 'NOPN') + ':' + HSchema.signalPins(c).length + ':' + c.gender;
      const g = supplyGroup(conns, key, {
        item: 'Konektör', partNumber: c.partNumber,
        description: L(HSchema.GENDERS, c.gender) + ', ' + HSchema.signalPins(c).length + ' pin'
          + (c.shell.size ? ', Gövde ' + c.shell.size : '') + (c.name ? ' — ' + c.name : ''),
        unit: 'adet', manufacturer: c.manufacturer
      }, c.ehsimStockNo);
      const entry = window.HLibrary && HLibrary.findById(c.libraryId);
      const template = entry && HLibrary.partNumberTemplate(entry);
      if (template && template === String(c.partNumber || '').trim()) {
        g.pnHint = { kind: 'template', value: template };
        g.partNumber = '';
      }
      libLink(g, c);
      reviewLink(g, c, 'connector');
      g.refDesList.push(c.refDes);
      addUse(g, 'connector', c, 1);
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
        // Önceki sürümlerdeki otomatik satır anahtarını koru.
        const previousKeyValue = m.partPattern || c.partNumber || 'NOPN';
        const key = 'mate:' + (m.libraryId || 'yok') + ':' + previousKeyValue;
        const g = group(mates, key, {
          item: 'Karşılık Konektör (Tedarik)',
          partNumber: '',
          pnHint: m.pnHint || { kind: 'missing', value: '' },
          description: m.name +
            (m.confirmed ? '' : '  — parça numarası doğrulanmalı') +
            '  [' + c.refDes + ' konektörünün karşılığı]',
          unit: 'adet',
          notes: m.note || ''
        });
        g.refDesList.push(c.refDes);
        addUse(g, 'connector', c, 1);
        g.qty += 1;
      });
      flush(mates, out);
    }

    /* --- Kontaklar (crimp) --- */
    const contacts = {};
    const catalog = new Map(HContacts.catalogParts().map(entry => [entry.id, entry]));
    state.connectors.forEach((c) => {
      HSchema.signalPins(c).forEach((p) => {
        const wire = HSchema.wiresAtPin(state, 'connector', c.id, p.id)[0];
        if (!wire && !p.contactInstalled) return;
        if (!HSchema.hasSeparateContact(c, p)) return;
        const operation = HSchema.connectorTermination(c, p);
        const awg = wire ? HSchema.wireAwg(state, wire) : '';
        const { size, type, pn, kind, assigned, reference } = HContacts.pinContact(c, p, awg, catalog);
        const referenceTool = reference && size ? HContacts.toolFor(size, type) : {};
        const tool = p.crimpTool || referenceTool.tool;
        const positioner = p.contactPositioner || (tool === referenceTool.tool ? referenceTool.positioner : '');
        const baseKey = 'contact:' + (pn || 'NOPN') + ':' + (size || '?') + ':' + type +
          (operation === 'solder' ? ':solder' : '');
        const suggested = kind === 'suggested';
        const g = supplyGroup(contacts, suggested ? baseKey + ':suggested' : baseKey, {
          item: operation === 'crimp' ? 'Kontak (Crimp)' : 'Kontak (Lehimli)', partNumber: assigned ? pn : '',
          contactSources: {},
          ...(suggested ? { pnHint: { kind: 'suggested', value: pn }, previousKey: baseKey } : {}),
          description: (type === 'socket' ? 'Soket kontak' : 'Pim kontak') +
            (size ? ', boyut ' + size + ' (' + HContacts.awgRangeLabel(size) + ')' : ', boyut belirtilmedi'),
          notes: operation === 'crimp' && tool ? ('Alet: ' + tool + (positioner && positioner !== '—' ? ' / ' + positioner : '')) : '',
          unit: 'adet', manufacturer: p.contactManufacturer || ''
        }, p.contactStockNo);
        const ref = c.refDes + ':' + p.num;
        (g.contactSources[kind] ||= []).push(ref);
        if (kind === 'entered' || kind === 'saved' || kind === 'review') (g.unverified ||= []).push(ref);
        if (g.refDesList.indexOf(c.refDes) < 0) g.refDesList.push(c.refDes);
        addUse(g, 'connector', { id: c.id, label: ref }, 1, '', p.id,
          !wire ? 'installed-spare' : p.contactInstalled ? 'installed' : 'planned');
        g.qty += 1;
      });
    });
    // Eski otomatik öneri satırının kimliğini koru; kilitli veya elle seçilmiş
    // eski satır, kullanıcı kararı olarak aynı anahtarda kalır.
    for (const g of Object.values(contacts)) {
      if (!g.previousKey || Object.values(contacts).some(row => row.autoKey === g.previousKey)) continue;
      const old = state.bom.find(r => r.autoKey === g.previousKey);
      if (old && (old.locked || old.pnSelected || (old.partNumber && old.partNumber !== g.pnHint.value))) {
        // Kilitli satırda kullanıcıya ait tam kayıt korunur.
        g.autoKey = g.previousKey;
        if (!old.locked) delete g.pnHint;
      } else if (old && !state.bom.some(r => r.autoKey === g.autoKey)) {
        old.autoKey = g.autoKey;
      }
    }
    flush(contacts, out);

    /* --- Aksesuarlar --- */
    const acc = {};
    state.connectors.forEach((c) => {
      const A = c.accessories;
      const push = (key, item, pn, desc, unit, ehsim, accessory) => {
        const g = supplyGroup(acc, key, { item, partNumber: pn, description: desc, unit: unit || 'adet',
          manufacturer: accessory?.manufacturer }, ehsim);
        if (accessory?.catalogId || accessory?.libraryUnverified)
          reviewLink(g, { ...accessory, refDes: c.refDes }, 'accessory');
        g.refDesList.push(c.refDes);
        addUse(g, 'connector', c, 1);
        g.qty += 1;
      };
      if (A.boot.type !== 'none') push('boot:' + A.boot.type + ':' + (A.boot.partNumber || 'NOPN'), 'Buşon', A.boot.partNumber, L(HSchema.BOOT_TYPES, A.boot.type), 'adet', A.boot.ehsimStockNo, A.boot);
      if (A.backshell.type !== 'none') push('bs:' + A.backshell.type + ':' + (A.backshell.partNumber || 'NOPN'), 'Backshell', A.backshell.partNumber, L(HSchema.BACKSHELL_TYPES, A.backshell.type), 'adet', A.backshell.ehsimStockNo, A.backshell);
      if (A.dustCover.present) push('dust:' + (A.dustCover.partNumber || 'NOPN'), 'Toz Kapağı', A.dustCover.partNumber, 'Toz kapağı' + (A.dustCover.lanyard ? ' (zincirli)' : ''), 'adet', A.dustCover.ehsimStockNo, A.dustCover);
      if (A.lockRing.present) push('lock:' + (A.lockRing.partNumber || 'NOPN'), 'Kilit Halkası', A.lockRing.partNumber, A.lockRing.type || 'Kilit halkası / kaplin', 'adet', A.lockRing.ehsimStockNo);
      if (A.jamNut.present) push('jam:' + (A.jamNut.partNumber || 'NOPN'), 'Panel Somunu', A.jamNut.partNumber, 'Jam nut', 'adet', A.jamNut.ehsimStockNo);
      if (A.grommet.present) push('grom:' + (A.grommet.partNumber || 'NOPN'), 'Grommet', A.grommet.partNumber, 'Sızdırmazlık lastiği', 'adet', A.grommet.ehsimStockNo);
      const plugStatus = HSchema.sealingPlugStatus(state, c);
      const plugQty = plugStatus.qty;
      if (plugQty > 0) {
        const key = 'plug:' + (A.sealingPlug.partNumber || 'NOPN');
        const g = supplyGroup(acc, key, { item: 'Pin Tıpası', partNumber: A.sealingPlug.partNumber,
          description: 'Boş pin sızdırmazlık tıpası', unit: 'adet',
          manufacturer: A.sealingPlug.manufacturer }, A.sealingPlug.ehsimStockNo);
        g.refDesList.push(c.refDes);
        for (const pin of plugStatus.plugged)
          addUse(g, 'connector', { id: c.id, label: c.refDes + ':' + pin.num }, 1, '', pin.id, 'allocated-plug');
        if (plugQty > plugStatus.plugged.length)
          addUse(g, 'connector', c, plugQty - plugStatus.plugged.length, '', undefined, 'extra-plug');
        g.qty += plugQty;
      }
    });
    flush(acc, out);

    /* --- Terminaller --- */
    const terms = {};
    state.terminals.forEach((t) => {
      if (!HSchema.isPhysicalTerminal(t)) return;
      const key = 'term:' + t.type + ':' + (t.partNumber || 'NOPN') + ':' + (t.studSize || '');
      const g = supplyGroup(terms, key, {
        item: 'Terminal', partNumber: t.partNumber,
        description: L(HSchema.TERMINAL_TYPES, t.type) + (t.studSize ? ', ' + t.studSize : '') + (t.awgRange ? ', AWG ' + t.awgRange : ''),
        unit: 'adet', manufacturer: t.manufacturer
      }, t.ehsimStockNo);
      reviewLink(g, t, 'terminal');
      g.refDesList.push(t.refDes);
      addUse(g, 'terminal', t, 1);
      g.qty += 1;
    });
    flush(terms, out);

    /* --- Fiziksel demet noktaları --- */
    const nodes = {};
    state.nodes.forEach((n) => {
      if (!HSchema.isPhysicalNode(n)) return;
      const splice = n.type === 'splice' || n.type === 'junction';
      const key = (splice ? 'splice:' + n.method : 'node:' + n.type) + ':' + (n.partNumber || 'NOPN');
      const kind = L(HSchema.NODE_TYPES, n.type);
      const g = supplyGroup(nodes, key, {
        item: splice ? 'Ek Noktası (Splice)' : kind, partNumber: n.partNumber,
        description: splice ? L(HSchema.SPLICE_METHODS, n.method) : kind,
        unit: 'adet', manufacturer: n.manufacturer
      }, n.ehsimStockNo);
      g.refDesList.push(n.refDes);
      addUse(g, 'node', n, 1);
      g.qty += 1;
    });
    flush(nodes, out);

    /* --- Hat üstü elemanlar --- */
    const comps = {};
    state.components.forEach((c) => {
      const key = 'comp:' + c.type + ':' + (c.partNumber || c.value || 'NOPN');
      const g = supplyGroup(comps, key, {
        item: L(HSchema.COMPONENT_TYPES, c.type), partNumber: c.partNumber,
        description: (c.value || '') + (c.rating ? ', ' + c.rating : ''),
        unit: 'adet', manufacturer: c.manufacturer
      }, c.ehsimStockNo);
      g.refDesList.push(c.refDes);
      addUse(g, 'component', c, 1);
      g.qty += 1;
    });
    flush(comps, out);

    out.push(...measuredBomRows(state));

    const sleeves = {};
    /* Demetin dış kaplaması, üyelerin ayrı kılıflarından bağımsızdır.
       Ortak güzergâhın boyu bir kez alınır. Boy eksikse miktar boş kalır. */
    const wireGroups = Array.isArray(state.wireGroups) ? state.wireGroups : [];
    wireGroups.forEach((bundle) => {
      const type = bundle?.sleeveType;
      if (!type || type === 'none') return;
      const key = 'sleeve-group:' + bundle.id + ':' + type;
      const material = sharedCoveringBomFields(state, bundle);
      const g = group(sleeves, key, {
        item: 'Ortak Kılıf / Koruma', description: L(HSchema.SLEEVE_TYPES, type),
        unit: 'mm', coverLengthIssue: material.coverLengthIssue
      });
      g.refDesList.push(bundle.refDes);
      g.qty = material.qty;
      addUse(g, 'wireGroup', bundle, material.qty === '' ? null : material.qty, material.coverLengthIssue);
    });
    flush(sleeves, out);

    const calculated = assignSupplyKeys(out, state.bom);
    bomUsage.set(state, new Map(calculated.map(row => [row.autoKey, row])));
    const persisted = calculated.map(({ uses, ...row }) => row);
    mergeAutoRows(state.bom, persisted, 'bom');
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

  window.HDerive = { syncBom, syncTestPlan, syncAll, mergeAutoRows, testsForWire, bomPartNumber,
    refreshMeasuredBomRows, refreshSharedCoveringRows, detailsFor };
})();
