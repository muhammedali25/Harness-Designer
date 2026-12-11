
/* Project-declared engineering checks. Source cells contain document/revision
 * references supplied by the designer; results compare declarations, never
 * certify a part, an installed harness or a bench setup. */
(function () {
  'use strict';

  const definitions = [
    ['engineering-voltage-drop', 'Gerilim düşümü', 'Voltage drop', 'current', 'voltageDrops', ['production'], voltageDrop],
    ['engineering-protection', 'Devre koruma koordinasyonu', 'Circuit protection coordination', 'current', 'protection', ['production'], protection],
    ['engineering-voltage-limits', 'Çalışma ve geçici gerilim sınırları', 'Working and transient voltage limits', 'current', 'voltageLimits', ['production'], voltageLimits],
    ['engineering-test-groups', 'Süreklilik ve izolasyon test kapsamı', 'Continuity and insulation test coverage', 'testability', 'testGroups', ['test'], testGroups],
    ['engineering-splice', 'Fiziksel ek parçası ve tel kombinasyonu', 'Physical splice and wire combination', 'contact', 'splices', ['production'], splice],
    ['engineering-route', 'Ölçülendirilmiş fiziksel güzergâh', 'Dimensioned physical route', 'length', 'routes', ['production'], route],
    ['engineering-differential-pair', 'Diferansiyel çift ve kol boyu farkı', 'Differential pair and leg length difference', 'length', 'pairs', ['production'], pair]
  ];
  const rules = definitions.map(([id, tr, en, category, settingKey, requiredFor]) =>
    ({ id, tr, en, category, settingKey, severity: 'error', requiredFor,
      profiles: category === 'testability' ? ['test'] : ['design', 'production'] }));

  const collections = new Map([
    ['wire', 'wires'], ['cable', 'cables'], ['connector', 'connectors'],
    ['terminal', 'terminals'], ['node', 'nodes'], ['component', 'components'],
    ['segment', 'segments']
  ]);
  const list = (value) => Array.isArray(value) ? value : [];
  const text = (value) => typeof value === 'string' ? value.trim() : '';
  const validId = (value) => typeof value === 'number' ? Number.isSafeInteger(value) : !!text(value);
  const object = (value) => value && typeof value === 'object' && !Array.isArray(value);
  const has = (value, key) => object(value) && Object.prototype.hasOwnProperty.call(value, key);
  const distinct = (values) => new Set(values).size === values.length;
  const ref = (kind, refId, pinId) => pinId == null ? { kind, refId } : { kind, refId, pinId };
  const keyOf = (target) => JSON.stringify([target.kind, target.refId, target.pinId ?? '']);

  function numeric(value, minimum = 0, positive = false) {
    if (typeof value === 'string') {
      const clean = value.trim();
      if (!/^[+-]?(?:\d+(?:[.,]\d*)?|[.,]\d+)(?:e[+-]?\d+)?$/i.test(clean)) return null;
      value = Number(clean.replace(',', '.'));
    }
    return Number.isFinite(value) && (positive ? value > minimum : value >= minimum) ? value : null;
  }

  function entityOf(state, target) {
    if (!target || !validId(target.refId) || !collections.has(target.kind)) return null;
    const entity = list(state[collections.get(target.kind)]).find((item) => item && item.id === target.refId);
    if (!entity || target.pinId == null) return entity || null;
    return list(entity.pins).some((pin) => pin && pin.id === target.pinId) ? entity : null;
  }

  function validEnd(state, endpoint) {
    if (!endpoint || !['connector', 'component', 'terminal', 'node'].includes(endpoint.kind)) return false;
    if ((endpoint.kind === 'connector' || endpoint.kind === 'component') && !validId(endpoint.pinId)) return false;
    return !!entityOf(state, endpoint);
  }

  function wiresOf(state, ids) {
    if (!Array.isArray(ids) || !ids.length || !distinct(ids)) return null;
    const wires = ids.map((id) => entityOf(state, ref('wire', id)));
    return wires.every((wire) => wire && validEnd(state, wire.endA) && validEnd(state, wire.endB)) ? wires : null;
  }

  function isSeriesPath(state, wires) {
    if (!wires || !wires.length) return false;
    const endpoints = wires.flatMap((wire) => [wire.endA, wire.endB]);
    const breakoutKeys = endpoints.filter((end) => end.kind === 'node' && entityOf(state, end).type === 'breakout').map(keyOf);
    if (!distinct(breakoutKeys)) return false;
    const sides = wires.map((wire) => [keyOf(wire.endA), keyOf(wire.endB)]);
    return [0, 1].some((start) => {
      let current = sides[0][start];
      const visited = new Set([current]);
      return sides.every(([a, b]) => {
        if (a === current) current = b;
        else if (b === current) current = a;
        else return false;
        if (visited.has(current)) return false;
        visited.add(current);
        return true;
      });
    });
  }

  function wireLength(state, wire) {
    const mm = HSchema.effectiveWireLength(state, wire);
    return numeric(mm, 0, true);
  }

  function physicalRefs(state, wires, includeBodies) {
    const refs = new Map();
    const push = (target) => refs.set(keyOf(target), target);
    wires.forEach((wire) => {
      push(ref('wire', wire.id));
      if (includeBodies && wire.cableId) push(ref('cable', wire.cableId));
      [wire.endA, wire.endB].forEach((end) => {
        const entity = entityOf(state, end);
        if (end.kind === 'connector') {
          push(ref(end.kind, end.refId, end.pinId));
          if (includeBodies) push(ref(end.kind, end.refId));
        } else if (end.kind === 'component') {
          push(ref(end.kind, end.refId));
        } else if (end.kind === 'terminal' && HSchema.isPhysicalTerminal(entity) ||
                   end.kind === 'node' && (HSchema.isPhysicalNode(entity) || entity.type === 'ground')) {
          push(ref(end.kind, end.refId));
        }
      });
    });
    return refs;
  }

  function entriesOf(state, entries, required) {
    if (!Array.isArray(entries)) return null;
    const map = new Map();
    for (const entry of entries) {
      if (!entry || !entityOf(state, entry.target)) return null;
      const key = keyOf(entry.target);
      if (map.has(key)) return null;
      map.set(key, entry);
    }
    return [...required.keys()].every((key) => map.has(key)) ? map : null;
  }

  function check(ruleId, state, opts) {
    const rule = rules.find((item) => item.id === ruleId);
    const result = { findings: [], evaluated: 0, unevaluated: 0, analysis: [] };
    if (!rule) return result;
    const choose = (tr, en) => opts?.lang === 'en' ? en : tr;
    state = object(state) ? state : {};
    const settings = opts?.requirements || state.electricalSettings?.drc || {};
    const rows = list(settings[rule.settingKey]);
    if (!rows.length) {
      if (has(settings, rule.settingKey) && !Array.isArray(settings[rule.settingKey])) {
        result.unevaluated = 1;
        result.reason = choose('Denetim yapılandırması bir liste olmalıdır.', 'The check configuration must be an array.');
      }
      return result;
    }
    const run = definitions.find(([id]) => id === ruleId)[6];
    const usedKeys = new Map();
    let nets;
    const getNets = () => nets || (nets = HDrc.nets(state));
    rows.forEach((row, index) => {
      const label = text(row?.label);
      const source = text(row?.source);
      const sourceRevision = text(row?.revision);
      const baseKey = text(row?.id) || text(row?.nodeId) || text(row?.segmentId) || String(index + 1);
      const occurrence = (usedKeys.get(baseKey) || 0) + 1;
      usedKeys.set(baseKey, occurrence);
      const scopeKey = JSON.stringify([baseKey, occurrence]);
      const display = (target) => {
        const entity = entityOf(state, target);
        return label || entity?.refDes || entity?.label || target?.refId || '#' + (index + 1);
      };
      const gap = (tr, en, target) => {
        result.unevaluated++;
        const reason = display(target) + ' — ' + choose(tr, en);
        result.reason = result.reason ? result.reason + '\n' + reason : reason;
      };
      const finding = (code, tr, en, target, evidence) => {
        const find = {
          ruleId, category: rule.category, severity: rule.severity,
          message: choose(tr, en), refDes: display(target),
          hint: choose('Girilen tasarım verisini ve geçerli kaynak belgesini kontrol edin.',
            'Check the declared design data and the applicable source document.'),
          key: scopeKey + ':' + code
        };
        if (target) find.entity = target;
        if (evidence) find.evidence = Object.assign({ source: sourceRevision ? source + ' · Rev ' + sourceRevision : source }, evidence);
        result.findings.push(find);
      };
      const compare = (code, value, limit, target, tr, en, relation = 'max') => {
        result.evaluated++;
        const precision = Number.EPSILON * Math.max(Math.abs(value), Math.abs(limit)) * 4;
        const excess = relation === 'min' ? limit - value : value - limit;
        if (relation === 'strict-max' ? excess >= -precision : excess > precision) {
          finding(code, tr, en, target, { value, limit });
        }
      };
      const analyze = (type, evidence) => result.analysis.push({
        type, ruleId, dataset: rule.settingKey, recordId: row.id || '',
        label: display(evidence.target), source: sourceRevision ? source + ' · Rev ' + sourceRevision : source,
        ...evidence
      });
      if (!object(row) || !source) {
        gap('Kaynak belgesi ve kapsam satırı gerekli.', 'A source document and a scope record are required.');
        return;
      }
      run(state, row, { result, gap, finding, compare, getNets, analyze });
    });
    return result;
  }

  function voltageDrop(state, row, check) {
    const forward = wiresOf(state, row.forwardWireIds);
    const back = wiresOf(state, row.returnWireIds);
    const target = forward ? ref('wire', forward[0].id) : undefined;
    if (!isSeriesPath(state, forward) || !isSeriesPath(state, back) ||
        !distinct(forward.concat(back).map((wire) => wire.id))) {
      check.gap('Besleme ve dönüş ayrı, sıralı, kesintisiz tel yolları olmalı.',
        'Supply and return must be separate, ordered, uninterrupted wire paths.', target);
      return;
    }
    const supplyPoints = new Set(forward.flatMap((wire) => [keyOf(wire.endA), keyOf(wire.endB)]));
    if (back.some((wire) => supplyPoints.has(keyOf(wire.endA)) || supplyPoints.has(keyOf(wire.endB)))) {
      check.gap('Besleme ve dönüş, aynı fiziksel elektrik ucunu paylaşıyor.',
        'Supply and return share a physical electrical termination.', target);
      return;
    }
    const current = numeric(row.currentA, 0, true);
    const temperature = numeric(row.tempC, -273.15, true);
    const extra = numeric(row.extraResistanceMilliOhm);
    const limit = numeric(row.maxDropV, 0, true);
    if ([current, temperature, extra, limit].includes(null)) {
      check.gap('Senaryo akımı, iletken sıcaklığı, bağlantı direnci payı ve düşüm sınırı gerekli.',
        'Scenario current, conductor temperature, joint resistance allowance and drop limit are required.', target);
      return;
    }
    const contributions = forward.concat(back).map((wire, index) => {
      const length = wireLength(state, wire);
      const declared = has(row.resistanceOhmPerKm20, wire.id) ? row.resistanceOhmPerKm20[wire.id] : null;
      const perKm = numeric(declared, 0, true);
      if (length === null || perKm === null) return null;
      const model = has(row.wireMaterialModels, wire.id) ? row.wireMaterialModels[wire.id] : row.materialModel;
      const material = text(model?.material) || text(wire.conductorMaterial);
      if (material && text(wire.conductorMaterial) &&
          material.toLowerCase() !== text(wire.conductorMaterial).toLowerCase()) return null;
      const alpha = numeric(model?.coefficientPerC, -Infinity);
      const low = numeric(model?.minTemperatureC, -273.15);
      const high = numeric(model?.maxTemperatureC, -273.15);
      const withinModel = material && alpha !== null && low !== null && high !== null &&
        low <= 20 && high >= 20 && temperature >= low && temperature <= high;
      const needsModel = temperature !== 20 || model != null;
      if (needsModel && !withinModel) return null;
      const factor = needsModel ? 1 + alpha * (temperature - 20) : 1;
      const ohms = perKm * length / 1000000 * factor;
      if (!(factor > 0) || !Number.isFinite(ohms)) return null;
      return {
        target: ref('wire', wire.id), label: HSchema.computeWireLabel(state, wire),
        leg: index < forward.length ? 'supply' : 'return',
        lengthMm: length, material, alpha: needsModel ? alpha : null, low, high,
        resistanceOhmPerKm20: perKm, resistanceOhm: ohms, dropV: current * ohms
      };
    });
    if (contributions.includes(null)) {
      check.gap('Her tel için fiziksel boy ve 20 °C direnci gerekli. Sıcaklık düzeltmesi için malzeme, katsayı ve geçerli sıcaklık aralığını belgeleyin.',
        'Each wire needs a physical length and resistance at 20 °C. Temperature correction needs a documented material, coefficient and applicable temperature range.', target);
      return;
    }
    const jointDropV = current * extra / 1000;
    const drop = contributions.reduce((sum, contribution) => sum + contribution.dropV, jointDropV);
    if (!Number.isFinite(drop)) {
      check.gap('Gerilim düşümü hesap aralığını aşıyor.', 'Voltage drop is outside the calculation range.', target);
      return;
    }
    check.compare('voltage', drop, limit, target,
      'Besleme ve dönüş döngüsünün hesaplanan gerilim düşümü tasarım sınırını aşıyor.',
      'The calculated supply and return loop voltage drop exceeds the design limit.');
    check.analyze('voltageDrop', { target, dropV: drop, limitV: limit, currentA: current,
      temperatureC: temperature, jointDropV, contributions });
  }


  function protection(state, row, check) {
    const wires = wiresOf(state, row.wireIds);
    const first = wires ? ref('wire', wires[0].id) : undefined;
    const current = numeric(row.continuousA, 0, true);
    const ambient = numeric(row.ambientC, -273.15, true);
    const deviceLimit = numeric(row.deviceLimitA, 0, true);
    const interrupt = numeric(row.deviceInterruptRatingA, 0, true);
    const maxHolding = numeric(row.deviceMaxHoldingA, 0, true);
    if (!wires || [current, ambient, deviceLimit, interrupt, maxHolding].includes(null) || maxHolding < deviceLimit) {
      check.gap('Korunan teller, ortam sıcaklığı, sürekli akım ve cihazın taşıma/kesme sınırları gerekli.',
        'Protected wires, ambient temperature, continuous current and device carry/interrupt ratings are required.', first);
      return;
    }
    const required = physicalRefs(state, wires, false);
    const scoped = new Set(row.wireIds);
    const missedBranch = list(state.wires).some((wire) => wire && !scoped.has(wire.id) &&
      [wire.endA, wire.endB].some((end) => end?.kind === 'node' && required.has(keyOf(end)) &&
        entityOf(state, end)?.type === 'splice'));
    if (missedBranch) {
      check.gap('Fiziksel eke bağlı bir dal koruma senaryosunun dışında. Cihaz kapsamını veya dal korumasını tanımlayın.',
        'A branch at a physical splice is outside the protection scenario. Define its device scope or branch protection.', first);
    }
    const parts = entriesOf(state, row.parts, required);
    if (!parts) {
      check.gap('Tellerin ve bağlı fiziksel uçların tümü benzersiz parça sınırlarıyla kapsanmalı.',
        'All wires and connected physical terminations need distinct part ratings.', first);
      return;
    }
    check.compare('device-load', current, deviceLimit, first,
      'Senaryo akımı koruyucu cihazın sürekli taşıma sınırını aşıyor.',
      'Scenario current exceeds the protective device continuous carry rating.');
    for (const [key, part] of parts) {
      const limit = numeric(part.limitA, 0, true);
      if (limit === null) {
        check.gap('Parça için belirtilen ısı ve montaj koşullarındaki akım sınırı eksik.',
          'The part current rating at the declared thermal and installation conditions is missing.', part.target);
        continue;
      }
      check.compare('part-load:' + key, current, limit, part.target,
        'Senaryo akımı bu parçanın sürekli akım sınırını aşıyor.',
        'Scenario current exceeds this part’s continuous current rating.');
      check.compare('holding:' + key, maxHolding, limit, part.target,
        'Koruyucu cihazın devreyi sürekli kapalı tutabildiği üst akım bu parçanın sınırını aşıyor.',
        'The upper current that the protective device can sustain without tripping exceeds this part’s rating.');
    }
    if (!list(row.faults).length) {
      check.gap('Cihaz açma eğrisinden ve parça dayanımından doğrulanmış hata senaryosu gerekli.',
        'A fault case based on the device trip curve and part withstand is required.', first);
      return;
    }
    row.faults.forEach((fault, index) => {
      const faultA = numeric(fault?.currentA, 0, true);
      const clearing = numeric(fault?.deviceClearingS, 0, true);
      const byTarget = Array.isArray(fault?.withstand) ? entriesOf(state, fault.withstand, parts) : null;
      const hasWithstand = Array.isArray(fault?.withstand) ? byTarget?.size === parts.size
        : list(fault?.withstandS).length === parts.size;
      if (faultA === null || faultA <= Math.max(current, maxHolding) || clearing === null ||
          !hasWithstand) {
        check.gap('Hata akımı, en uzun toplam açma süresi ve her parça için o senaryodaki dayanım süresi gerekli.',
          'Fault current, maximum total clearing time and each part’s withstand time for that case are required.', first);
        return;
      }
      check.compare('interrupt:' + index, faultA, interrupt, first,
        'Hata akımı koruyucu cihazın kesme kapasitesini aşıyor.',
        'Fault current exceeds the protective device interrupt rating.');
      row.parts.forEach((part, i) => {
        const key = keyOf(part.target);
        const limit = numeric(byTarget ? byTarget.get(key).seconds : fault.withstandS[i], 0, true);
        if (limit === null) {
          check.gap('Hata akımında parça dayanım süresi bilinmiyor.',
            'Part withstand time at the fault current is unknown.', part.target);
          return;
        }
        check.compare('clearing:' + index + ':' + key, clearing, limit, part.target,
          'Cihazın en uzun açma süresi, bu parçanın hata senaryosundaki dayanımından kısa olmalı.',
          'Maximum device clearing time must be shorter than this part’s withstand time for the fault case.', 'strict-max');
      });
    });
  }

  function voltageLimits(state, row, check) {
    const wires = wiresOf(state, row.wireIds);
    const work = numeric(row.workingV);
    const transient = numeric(row.transientPeakV);
    const first = wires ? ref('wire', wires[0].id) : undefined;
    if (!wires || !['dc', 'ac-rms', 'ac-peak'].includes(row.mode) || work === null || transient === null) {
      check.gap('Teller, diferansiyel çalışma gerilimi, gerilim türü ve geçici tepe değeri gerekli.',
        'Wires, differential working voltage, voltage mode and transient peak are required.', first);
      return;
    }
    const entries = entriesOf(state, row.items, physicalRefs(state, wires, true));
    if (!entries) {
      check.gap('Beyan edilen teller ve bağlı kablo, gövde, kontak ve bileşenlerin gerilim sınırları eksik.',
        'Ratings are missing for the declared wires or connected cable bodies, contacts, shells or components.', first);
      return;
    }
    for (const [key, item] of entries) {
      const maxWork = numeric(item.workingRatedV, 0, true);
      const maxPeak = numeric(item.transientRatedPeakV, 0, true);
      if (maxWork === null || (item.mode != null && item.mode !== row.mode)) {
        check.gap('Aynı AC/DC türünde çalışma anma değeri gerekli.',
          'A working rating in the same AC/DC mode is required.', item.target);
      } else {
        check.compare('working:' + key, work, maxWork, item.target,
          'Diferansiyel çalışma gerilimi parçanın aynı gerilim türündeki sınırını aşıyor.',
          'Differential working voltage exceeds the part rating for the same mode.');
      }
      if (transient === 0) continue;
      if (maxPeak === null) {
        check.gap('Geçici tepe gerilimi için kaynaklı parça sınırı gerekli.',
          'A sourced part limit for the transient peak is required.', item.target);
      } else {
        check.compare('transient:' + key, transient, maxPeak, item.target,
          'Geçici tepe gerilimi parçanın geçici gerilim sınırını aşıyor.',
          'Transient peak voltage exceeds the part transient rating.');
      }
    }
  }


  function testEndpoint(state, target, pointNets, attached) {
    const entity = entityOf(state, target);
    if (!entity) return null;
    if (target.kind !== 'terminal' && !(target.kind === 'node' && entity.type === 'ground') &&
        !(target.kind === 'connector' && validId(target.pinId))) return null;
    const key = keyOf(target);
    if (pointNets.has(key)) return 'net:' + pointNets.get(key);
    if (attached.has(key) || target.kind !== 'connector') return null;
    return 'single:' + key;
  }

  function testGroups(state, row, check) {
    const ir = row.kind === 'isolation-resistance';
    const groups = list(row.groups);
    if ((!ir && row.kind !== 'continuity') || !groups.length || ir && groups.length < 2 ||
        groups.some((g) => !Array.isArray(g) || g.length < (ir ? 1 : 2))) {
      check.gap('Test türü ve ölçüm grupları gerekli. Süreklilik grubunda en az iki uç, izolasyon için en az iki ayrı grup olmalı.',
        'A test type and point groups are required. Continuity needs at least two points per group; insulation needs at least two groups.');
      return;
    }
    const pointNets = new Map();
    const componentNets = new Map();
    check.getNets().forEach((net) => {
      const kinds = HDrc.netAccess(net);
      kinds.access.forEach((ep) => pointNets.set(keyOf(ref(ep.kind, ep.refId, ep.pin?.id)), net.id));
      kinds.component.forEach((ep) => {
        if (!componentNets.has(ep.refId)) componentNets.set(ep.refId, new Set());
        componentNets.get(ep.refId).add('net:' + net.id);
      });
    });
    const incompleteComponents = new Set();
    const attached = new Set();
    list(state.wires).filter(Boolean).forEach((wire) => {
      const ends = [wire.endA, wire.endB].filter((end) => validEnd(state, end));
      ends.forEach((end) => {
        attached.add(keyOf(end));
        if (end.kind === 'component' && ends.length !== 2) incompleteComponents.add(end.refId);
      });
    });
    const flattened = groups.flat();
    const resolved = groups.map((group) => group.map((target) => testEndpoint(state, target, pointNets, attached)));
    if (resolved.flat().includes(null) || !distinct(flattened.map(keyOf))) {
      check.gap('Her test ucu erişilebilir ve test gruplarında yalnızca bir kez seçilmiş olmalı.',
        'Each test point must be accessible and selected only once across the test groups.');
      return;
    }
    if (!ir) {
      const limit = numeric(row.continuityLimitOhm, 0, true);
      if (limit === null) {
        check.gap('Beyan edilen süreklilik eşiği eksik.', 'The declared continuity threshold is missing.', flattened[0]);
        return;
      }
      resolved.forEach((points, index) => {
        check.result.evaluated++;
        if (new Set(points).size > 1) {
          check.finding('discontinuous:' + index, 'Süreklilik grubu aynı elektriksel ağa bağlı değil.',
            'The continuity group is not on a single electrical net.', groups[index][0],
            { value: new Set(points).size, limit: 1 });
        }
      });
      return;
    }

    const volts = numeric(row.testVoltageV, 0, true);
    const fixture = numeric(row.fixtureLimitV, 0, true);
    const circuit = numeric(row.circuitLimitV, 0, true);
    const minIr = numeric(row.minInsulationMohm, 0, true);
    const dwell = numeric(row.dwellS, 0, true);
    const target = flattened[0];
    if ([volts, fixture, circuit, minIr, dwell].includes(null) || row.voltageMode != null && row.voltageMode !== 'dc') {
      check.gap('DC test gerilimi, bekleme süresi, en az izolasyon direnci ve devre/fikstür gerilim sınırları gerekli.',
        'DC test voltage, dwell time, minimum insulation resistance and circuit/fixture voltage limits are required.', target);
      return;
    }
    const groupOf = new Map();
    const split = new Set();
    resolved.forEach((points, index) => points.forEach((point) => {
      if (groupOf.has(point) && groupOf.get(point) !== index) split.add(point);
      groupOf.set(point, index);
    }));
    check.result.evaluated++;
    if (split.size) {
      check.finding('split-net', 'Bir elektriksel ağ ayrı tutulması gereken izolasyon gruplarına bölünmüş.',
        'One electrical net has been split between isolation groups that must be kept separate.', target,
        { value: split.size, limit: 0 });
    }
    check.compare('fixture-voltage', volts, fixture, target,
      'Planlanan DC test gerilimi fikstür sınırını aşıyor.', 'Planned DC test voltage exceeds the fixture limit.');
    check.compare('circuit-voltage', volts, circuit, target,
      'Planlanan DC test gerilimi devrenin beyan edilen test sınırını aşıyor.',
      'Planned DC test voltage exceeds the declared circuit test limit.');

    const componentRatings = new Map();
    for (const item of list(row.componentLimits)) {
      const id = item?.componentId;
      if (!entityOf(state, ref('component', id)) || componentRatings.has(id)) {
        check.gap('Testteki bileşen gerilim listesi geçerli ve benzersiz kimlikler içermeli.',
          'Test component voltage records must contain valid, distinct component IDs.', target);
        return;
      }
      componentRatings.set(id, numeric(item.limitV, 0, true));
    }
    for (const [id, networks] of componentNets) {
      const applied = [...networks].map((net) => groupOf.get(net));
      if (applied.every((n) => n === undefined)) continue;
      const component = ref('component', id);
      if (applied.some((n) => n === undefined) || incompleteComponents.has(id)) {
        check.gap('Hat üstü bileşenin bağlı olduğu tüm ağlar için izolasyon grubu gerekli.',
          'All nets attached to this embedded component require an insulation group assignment.', component);
      } else {
        check.result.evaluated++;
        if (new Set(applied).size > 1) {
          check.finding('split-component:' + id, 'Hat üstü bileşen iki izolasyon grubunu bağlıyor.',
            'An embedded component bridges two insulation groups.', component,
            { value: new Set(applied).size, limit: 1 });
        }
      }
      const rating = componentRatings.get(id);
      if (rating == null) {
        check.gap('Uygulanan test düzeninde bileşene ait DC test sınırı eksik.',
          'The component DC test limit for the declared setup is missing.', component);
      } else {
        check.compare('component-voltage:' + id, volts, rating, component,
          'Planlanan DC test gerilimi bileşenin test sınırını aşıyor.',
          'Planned DC test voltage exceeds the component test limit.');
      }
    }
  }

  function awgSignature(values) {
    if (!Array.isArray(values) || !values.length) return null;
    const gauges = values.map((value) => {
      const code = (typeof value === 'number' ? String(value) : text(value)).replace(/^AWG\s*/i, '');
      if (/^0{1,4}$/.test(code)) return code.length + '/0';
      return /^(?:[1-9]\d?|[1-4]\/0)$/.test(code) ? code : null;
    });
    return gauges.includes(null) ? null : gauges.sort().join('+');
  }

  function splice(state, row, check) {
    const target = ref('node', row.nodeId);
    const node = entityOf(state, target);
    if (!node) {
      check.gap('Ek noktası bulunamadı.', 'The splice node could not be resolved.');
      return;
    }
    if (node.type !== 'splice' || !HSchema.isPhysicalNode(node)) {
      check.gap('Kapsam fiziksel bir ek parçasına bağlanmalı.',
        'The scope must name a physical splice part.', target);
      return;
    }
    const installed = text(node.partNumber);
    const qualified = text(row.partNumber);
    if (!installed || !qualified) {
      check.gap('Projede ve uygulama şartında ek parçasının P/N bilgisi gerekli.',
        'The splice part number must be present in the project and qualification record.', target);
      return;
    }
    check.result.evaluated++;
    if (installed !== qualified) {
      check.finding('part-number', 'Montajdaki ek parçası, tel kombinasyonunun onaylandığı P/N ile eşleşmiyor.',
        'The installed splice part differs from the part number qualified for the wire combination.', target,
        { value: installed, limit: qualified });
      return;
    }
    const attached = list(state.wires).filter((wire) => wire &&
      [wire.endA, wire.endB].some((end) => end?.kind === 'node' && end.refId === node.id));
    const declaredA = list(row.sideAWireIds);
    const sideA = new Set(declaredA);
    const combination = list(row.combinations).map((value) =>
      [awgSignature(value?.sideAAwg), awgSignature(value?.sideBAwg)]);
    const connected = wiresOf(state, attached.map((wire) => wire.id));
    if (!connected || !declaredA.length || !distinct(declaredA) ||
        declaredA.some((id) => !attached.some((wire) => wire.id === id)) ||
        !combination.length || combination.some((sides) => sides.includes(null))) {
      check.gap('A tarafı telleri ve parça için izin verilen iki taraflı tel kombinasyonları gerekli.',
        'Side A wire assignments and approved two-sided wire combinations are required.', target);
      return;
    }
    const a = awgSignature(attached.filter((wire) => sideA.has(wire.id)).map((wire) => HSchema.wireAwg(state, wire)));
    const b = awgSignature(attached.filter((wire) => !sideA.has(wire.id)).map((wire) => HSchema.wireAwg(state, wire)));
    if (a === null || b === null) {
      check.gap('İki tarafta da geçerli iletken AWG değerleri gerekli.',
        'Valid conductor AWG values are required on both sides.', target);
    } else {
      check.result.evaluated++;
      if (!combination.some(([qa, qb]) => qa === a && qb === b)) {
        check.finding('wire-combination', 'Bu P/N için tel adedi ve kesitlerin taraflara dağılımı onaylı kombinasyonlarda yok.',
          'The wire counts and gauges on each side are absent from the qualified combinations for this part.', target,
          { value: a + ' / ' + b, limit: combination.map((sides) => sides.join(' / ')).join('; ') });
      }
    }
    if (typeof row.sealingRequired !== 'boolean' || row.sealingRequired && typeof row.sealingPresent !== 'boolean') {
      check.gap('Sızdırmazlık gereksinimi ve gerekiyorsa uygulama durumu belirtilmeli.',
        'Specify the sealing requirement and, where required, its declared installation.', target);
    } else if (row.sealingRequired) {
      check.result.evaluated++;
      if (!row.sealingPresent) {
        check.finding('sealing', 'Fiziksel ek için gerekli sızdırmazlık tanımlanmamış.',
          'The physical splice is missing required sealing.', target, { value: false, limit: true });
      }
    }
    if (typeof row.sleeveRequired !== 'boolean') {
      check.gap('Ek kılıfının gerekip gerekmediği belirtilmeli.', 'Specify whether a splice sleeve is required.', target);
    } else if (row.sleeveRequired) {
      check.result.evaluated++;
      if (!text(node.sleevePartNumber)) {
        check.finding('sleeve', 'Gerekli kılıfın P/N bilgisi montajın ek noktası kaydında yok.',
          'The required sleeve part number is missing from the assembly splice record.', target,
          { value: '', limit: 'P/N' });
      }
    }
  }

  const routeDimensions = [
    ['bendRadiusMm', 'minBendRadiusMm', true, 'Bükülme yarıçapı', 'Bend radius'],
    ['exitAllowanceMm', 'minExitAllowanceMm', true, 'Çıkış payı', 'Exit allowance'],
    ['sleeveOuterDiameterMm', 'maxSleeveOuterDiameterMm', false, 'Kılıf dış çapı', 'Sleeve outer diameter'],
    ['supportSpacingMm', 'maxSupportSpacingMm', false, 'Destek aralığı', 'Support spacing'],
    ['separationMm', 'minSeparationMm', true, 'Kablo ayrımı', 'Cable separation']
  ];

  function route(state, row, check) {
    const target = ref('segment', row.segmentId);
    const segment = entityOf(state, target);
    if (!segment || !entityOf(state, segment.fromRef) || !entityOf(state, segment.toRef) ||
        keyOf(segment.fromRef) === keyOf(segment.toRef) || numeric(segment.lengthMm, 0, true) === null) {
      check.gap('Fiziksel güzergâh için geçerli iki uç ve pozitif parça boyu gerekli.',
        'The physical route needs two valid endpoints and a positive segment length.', segment ? target : undefined);
      return;
    }
    const declared = routeDimensions.filter(([, limit]) => has(row.limits, limit));
    if (!declared.length && row.fill == null && row.lengthToleranceMm == null) {
      check.gap('Ölçülendirilmiş güzergâh için denetlenecek sınırları girin.',
        'Enter the limits applicable to this dimensioned route.', target);
      return;
    }
    declared.forEach(([metric, criterion, minimum, tr, en]) => {
      const strictlyPositive = !['exitAllowanceMm', 'separationMm'].includes(metric);
      const measured = numeric(row.measured?.[metric], 0, strictlyPositive);
      const limit = numeric(row.limits[criterion], 0, strictlyPositive);
      if (measured === null || limit === null) {
        check.gap(tr + ' için fiziksel ölçü ve geçerli sınır gerekli.',
          'A physical dimension and a valid limit are required for ' + en.toLowerCase() + '.', target);
        return;
      }
      check.compare(metric, measured, limit, target,
        tr + ' proje sınırına uymuyor.', en + ' is outside the project limit.', minimum ? 'min' : 'max');
      check.analyze('routeDimension', { target, metric, metricLabel: { tr, en },
        measuredMm: measured, limitMm: limit, relation: minimum ? 'min' : 'max' });
    });
    const fill = row.fill;
    if (fill != null) {
      const inner = numeric(fill?.sleeveInsideDiameterMm, 0, true);
      const members = HSchema.wiresOnSegment(state, segment);
      const diameters = members.map(wire => ({
        target: ref('wire', wire.id), label: HSchema.computeWireLabel(state, wire),
        mm: numeric(fill?.wireOuterDiameterMm?.[wire.id], 0, true)
      }));
      const uniqueBodies = members.every(wire => !wire.cableId);
      const maximum = numeric(fill?.maxFillPercent, 0, true);
      if (!inner || !diameters.length || diameters.some(wire => wire.mm === null) ||
          !uniqueBodies || !(maximum > 0 && maximum <= 100)) {
        check.gap('Doluluk için kılıf iç çapı, her bağımsız telin dış çapı ve geçerli doluluk sınırı gerekli.',
          'Fill requires the sleeve inside diameter, each standalone wire outside diameter and a valid fill limit.', target);
      } else {
        const percent = diameters.reduce((sum, wire) => sum + (wire.mm / inner) ** 2 * 100, 0);
        if (Number.isFinite(percent)) {
          check.compare('fill', percent, maximum, target,
            'İletkenlerin hesaplanan alanı kılıf doluluk sınırını aşıyor.',
            'The calculated conductor area exceeds the sleeve fill limit.');
          check.analyze('routeFill', { target, percent, maxPercent: maximum, innerMm: inner, diameters });
        } else {
          check.gap('Doluluk hesabı sayısal aralığı aşıyor.', 'The fill calculation is outside the numeric range.', target);
        }
      }
    }
    if (row.lengthToleranceMm != null) {
      const nominal = numeric(segment.lengthMm, 0, true);
      const minus = numeric(row.lengthToleranceMm?.minus);
      const plus = numeric(row.lengthToleranceMm?.plus);
      if (minus === null || plus === null || !(minus < nominal) || !Number.isFinite(nominal + plus)) {
        check.gap('Boy toleransı için nominal parçadan küçük eksi pay ve sonlu artı pay gerekli.',
          'Length tolerances need a minus allowance below the nominal length and a finite plus allowance.', target);
      } else {
        check.analyze('segmentTolerance', { target, nominalMm: nominal, minusMm: minus, plusMm: plus });
        check.result.evaluated++;
      }
    }
  }

  function sharedTwistedPair(state, a, b) {
    const ids = [a.id, b.id];
    if (list(state.wireGroups).some((group) => group?.type === 'twisted-pair' &&
        list(group.wireIds).length === 2 && ids.every((id) => group.wireIds.includes(id)))) return true;
    if (!a.cableId || a.cableId !== b.cableId || !a.conductorId || a.conductorId === b.conductorId) return false;
    const body = entityOf(state, ref('cable', a.cableId));
    const signalIds = list(body?.conductors).filter((conductor) => conductor?.id && !conductor.isShield)
      .map((conductor) => conductor.id);
    return !!body && (body.twisted === true || body.type === 'twisted-pair') && signalIds.length === 2 &&
      [a.conductorId, b.conductorId].every((id) => signalIds.includes(id));
  }

  function pair(state, row, check) {
    const ids = [row.plusWireId, row.minusWireId];
    const wires = wiresOf(state, ids);
    if (!wires) {
      check.gap('Artı ve eksi kol için iki ayrı, geçerli tel seçilmeli.',
        'Select two distinct, valid wires for the positive and negative legs.');
      return;
    }
    const [a, b] = wires;
    const target = ref('wire', a.id);
    check.result.evaluated++;
    if (!sharedTwistedPair(state, a, b)) {
      check.finding('twist', 'Artı ve eksi kol aynı iki damarlı bükümlü grup veya kablo gövdesinde tanımlanmamış.',
        'The positive and negative legs are not assigned to the same two-conductor twisted group or cable body.', target,
        { value: ids.join(' / '), limit: 2 });
    }
    const short = check.getNets().some((net) => ids.every((id) => net.links.some((link) => link.wire.id === id)));
    if (short) {
      check.finding('pair-net', 'Artı ve eksi kol aynı elektriksel ağa bağlı.',
        'The positive and negative legs are connected to the same electrical net.', target, { value: 1, limit: 0 });
      return;
    }
    const limit = numeric(row.maxSkewMm);
    const hasMeasurement = has(row, 'plusMeasuredLengthMm') || has(row, 'minusMeasuredLengthMm');
    const plus = hasMeasurement ? numeric(row.plusMeasuredLengthMm, 0, true) : wireLength(state, a);
    const minus = hasMeasurement ? numeric(row.minusMeasuredLengthMm, 0, true) : wireLength(state, b);
    if ([limit, plus, minus].includes(null)) {
      check.gap('Kol boyu farkı sınırı ve iki kol için aynı türde fiziksel boy bilgisi gerekli.',
        'A leg length difference limit and two physical lengths of the same kind are required.', target);
      return;
    }
    check.compare(hasMeasurement ? 'measured-skew' : 'design-skew', Math.abs(plus - minus), limit, target,
      hasMeasurement ? 'Ölçülen kol boyu farkı proje sınırını aşıyor.' : 'Fiziksel tasarım boyları arasındaki fark proje sınırını aşıyor.',
      hasMeasurement ? 'The measured leg length difference exceeds the project limit.' :
        'The difference between the physical design lengths exceeds the project limit.');
  }

  window.HDrcEngineering = { rules, check };
})();

