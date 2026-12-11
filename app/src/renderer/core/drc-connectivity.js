/* Offline checks for declared electrical and manufacturing requirements. */
(function (root) {
  'use strict';

  const rules = [
    { id: 'conductor-ownership', tr: 'Damar sahipliği ve başvuru bütünlüğü', en: 'Conductor ownership and reference integrity',
      category: 'topology', severity: 'error', requiredFor: ['production', 'test'] },
    { id: 'expected-netlist', tr: 'Beklenen ağ listesi', en: 'Expected netlist', category: 'electrical', severity: 'error' },
    { id: 'connector-mating', tr: 'Tanımlı konektör çifti', en: 'Declared connector mating pair', category: 'connector', severity: 'error' },
    { id: 'crimp-qualification', tr: 'Kontak, tel ve sıkma takımı', en: 'Contact, wire and crimp tooling', category: 'contact', severity: 'error' }
  ];
  const byId = new Map(rules.map(rule => [rule.id, rule]));
  const endKinds = new Set(['connector', 'component', 'terminal', 'node']);
  const array = value => Array.isArray(value) ? value : [];
  const text = value => String(value ?? '').trim();
  const code = value => text(value).toUpperCase();
  const proof = record => record?.confirmed === true && typeof record.source === 'string' &&
    typeof record.revision === 'string' && text(record.source) && text(record.revision);

  function countResult(reason = '') {
    return { findings: [], evaluated: 0, unevaluated: 0, reason };
  }

  function number(value) {
    if (typeof value !== 'number' && (typeof value !== 'string' || !value.trim())) return null;
    const n = Number(value);
    return Number.isFinite(n) && n > 0 ? n : null;
  }

  function endpointKey(ref) {
    return JSON.stringify([ref.kind, String(ref.refId),
      ref.kind === 'connector' || ref.kind === 'component' ? String(ref.pinId ?? '') : '']);
  }

  function pointOf(state, ref) {
    if (!ref || !endKinds.has(ref.kind) || !text(ref.refId)) return null;
    const entity = root.HSchema.findEntity(state, ref.kind, ref.refId);
    if (!entity) return null;
    const needsPin = ref.kind === 'connector' || ref.kind === 'component';
    const pin = needsPin ? root.HSchema.findPin(state, ref.kind, ref.refId, ref.pinId) : null;
    if (needsPin && !pin) return null;
    const target = { kind: ref.kind, refId: entity.id };
    if (pin) target.pinId = pin.id;
    const refDes = entity.refDes || entity.id;
    return { entity, pin, target, key: endpointKey(target), label: pin ? refDes + '-' + (pin.num || pin.id) : refDes };
  }

  function finding(out, rule, target, refDes, key, message, hint, evidence = {}) {
    out.findings.push({
      ruleId: rule.id, category: rule.category, severity: rule.severity, message, hint,
      entity: target, refDes, key, evidence
    });
  }

  function sourceOf(record) {
    return [text(record.source), text(record.revision)].filter(Boolean).join(' · ');
  }

  function ownership(rule, state, opts, L) {
    const out = countResult();
    const claims = new Map();
    const byWire = new Map(array(opts.ctx?.links).map(link => [link.wire.id, link]));
    const hint = L('Kablo gövdesini, damar seçimini ve atanan uçları kontrol edin.',
      'Check cable body, conductor selection and assigned ends.');

    array(state.wires).forEach(wire => {
      if (!wire || !text(wire.id)) return;
      out.evaluated++;
      const reasons = [];
      const target = { kind: 'wire', refId: wire.id };
      const link = byWire.get(wire.id);
      const label = wire.label || link?.label || root.HSchema.computeWireLabel(state, wire) || wire.id;
      if (wire.cableId || wire.conductorId) {
        const binding = root.HWireRules.context(state, wire);
        if (wire.cableId && !binding.cable) {
          reasons.push(L('kablo gövdesi bulunamadı', 'cable body was not found'));
        } else {
          const issues = root.HWireRules.validate(state, wire).issues;
          if (issues.some(issue => issue.field === 'conductorId')) {
            reasons.push(L('damar seçimi eksik veya kablo gövdesiyle uyuşmuyor',
              'conductor selection is missing or belongs to another cable'));
          } else if (binding.cable && binding.conductor) {
            const key = JSON.stringify([binding.cable.id, binding.conductor.id]);
            if (!claims.has(key)) claims.set(key, { binding, wires: [] });
            claims.get(key).wires.push({ target, label });
          }
        }
      }
      ['A', 'B'].forEach(side => {
        const end = wire['end' + side];
        const valid = link ? (side === 'A' ? link.a : link.b).valid : !!pointOf(state, end);
        if (end != null && !valid) reasons.push(side + ' · ' + L('uç başvurusu geçersiz', 'invalid end reference'));
      });
      array(wire.route).forEach(id => {
        if (!root.HSchema.refOfEntityId(state, id)) reasons.push(L('güzergâh noktası bulunamadı', 'route point was not found') + ' · ' + id);
      });
      if (wire.route != null && !Array.isArray(wire.route)) reasons.push(L('güzergâh kaydı geçersiz', 'invalid route record'));
      if (reasons.length) finding(out, rule, target, label, 'wire:' + wire.id,
        label + ' · ' + reasons.join(' · '), hint, { value: reasons.join(' · ') });
    });

    claims.forEach(({ binding, wires }, key) => {
      if (wires.length < 2) return;
      const body = binding.cable.refDes || binding.cable.id;
      const label = body + '/' + (binding.conductor.num || binding.conductor.id);
      const current = wires.map(wire => wire.label).join(', ');
      finding(out, rule, wires[0].target, label, 'duplicate:' + key,
        label + ' · ' + L('aynı fiziksel damar birden fazla tel kaydına atanmış', 'the same physical conductor is assigned to multiple wire records'),
        hint, { value: current, limit: '1' });
    });

    const wireIds = new Set(array(state.wires).filter(Boolean).map(wire => wire.id));
    array(state.wireGroups).filter(Boolean).forEach(group => {
      out.evaluated++;
      const ids = array(group.wireIds);
      if (root.HSchema.validateWireGroup(state, group).ok) return;
      const label = group.refDes || group.id;
      const member = ids.find(id => wireIds.has(id));
      const target = member ? { kind: 'wire', refId: member } : { kind: 'wireGroup', refId: group.id };
      const missing = ids.filter(id => !wireIds.has(id));
      finding(out, rule, target, label, 'group:' + group.id,
        label + ' · ' + (missing.length
          ? L('grup üyesi bulunamadı', 'group member was not found') + ' · ' + missing.join(', ')
          : L('grup üyeliği veya damar sayısı geçersiz', 'group membership or conductor count is invalid')),
        L('Grup tipini ve üyelerini kontrol edin.', 'Check group type and members.'),
        { value: missing.length ? missing.join(', ') : ids.join(', ') });
    });
    return out;
  }

  function validateExpectedNetlist(baseline, state, lang = 'tr') {
    const L = (tr, en) => lang === 'en' ? en : tr;
    const problems = [];
    if (!Array.isArray(baseline?.nets) || !baseline.nets.length) {
      return { ok: false, problems: [L('En az bir ağ tanımlayın.', 'Define at least one net.')] };
    }
    const netIds = new Set();
    const usedPoints = new Set();
    baseline.nets.forEach((net, index) => {
      const name = text(net?.id);
      const label = name || String(index + 1);
      if (!name || netIds.has(name)) problems.push(label + ' · ' + L('ağ kimliği boş veya yinelenmiş', 'net ID is missing or repeated'));
      netIds.add(name);
      if (!Array.isArray(net?.points) || !net.points.length) {
        problems.push(label + ' · ' + L('ağda uç yok', 'net has no points'));
        return;
      }
      net.points.forEach(ref => {
        const point = pointOf(state, ref);
        if (!point || (ref.kind === 'node' && point.entity.type === 'breakout')) {
          problems.push(label + ' · ' + L('uç kimliği elektriksel bir noktaya çözülemedi', 'point ID did not resolve to an electrical endpoint'));
          return;
        }
        if (usedPoints.has(point.key)) problems.push(point.label + ' · ' + L('uç ağ listesinde yinelenmiş', 'point occurs more than once in the netlist'));
        usedPoints.add(point.key);
      });
    });
    return { ok: problems.length === 0, problems };
  }

  function expectedNetlist(rule, state, opts, L, requirement) {
    const out = countResult();
    if (!requirement) {
      out.unevaluated = array(state.wires).length ? 1 : 0;
      out.reason = L('Beklenen ağ listesi tanımlanmadı.', 'No expected netlist is defined.');
      return out;
    }
    const valid = validateExpectedNetlist(requirement, state, opts.lang);
    const currentRevision = root.HDrcConfig?.revision(state) || text(state.meta?.revision);
    const boundRevision = text(requirement.projectRevision);
    if (!valid.ok || !proof(requirement) || !boundRevision || boundRevision !== currentRevision) {
      out.unevaluated = Math.max(1, array(requirement.nets).length);
      out.reason = !valid.ok ? valid.problems.slice(0, 3).join(' · ') : !proof(requirement)
        ? L('Ağ listesi için kaynak, revizyon ve kullanıcı onayı gerekiyor.', 'The netlist needs a source, revision and user confirmation.')
        : L('Ağ listesi mevcut proje revizyonu için onaylanmamış.', 'The netlist was not confirmed for the current project revision.');
      return out;
    }

    const graph = opts.ctx?._nets || root.HDrc.nets(state, opts);
    const netOf = new Map();
    const expectedByPoint = new Map();
    const source = sourceOf(requirement);
    const expected = requirement.nets.map(net => ({
      id: text(net.id), points: net.points.map(ref => pointOf(state, ref))
    }));
    const isolated = new Set(expected.filter(net => net.points.length === 1).map(net => net.id));
    expected.forEach(net => net.points.forEach(point => expectedByPoint.set(point.key, net.id)));
    graph.forEach(net => net.ends.forEach(end => {
      if (end.kind !== 'node' || end.entity?.type !== 'breakout') netOf.set(endpointKey(end), net);
    }));

    expected.forEach(net => {
      out.evaluated++;
      const components = new Set(net.points.map(point => netOf.get(point.key) || point.key));
      if (components.size <= 1) return;
      const first = net.points[0], actual = netOf.get(first.key);
      const separate = net.points.filter(point => point.key !== first.key && (!actual || netOf.get(point.key) !== actual));
      const missing = separate.map(point => point.label).join(', ');
      finding(out, rule, separate[0].target, separate[0].label, 'open:' + net.id,
        net.id + ' · ' + L('beklenen bağlantı bölünmüş', 'expected connection is split') + ' · ' + missing,
        L('Onaylı listedeki uçları blok şemada karşılaştırın.', 'Compare endpoints with the confirmed list in the block diagram.'),
        { value: missing, limit: net.points.map(point => point.label).join(', '), source });
    });

    graph.forEach(net => {
      const memberPoints = net.ends.filter(end => expectedByPoint.has(endpointKey(end)));
      const defined = [...new Set(memberPoints.map(end => expectedByPoint.get(endpointKey(end))))].sort();
      if (defined.length > 1) {
        const anchor = memberPoints[0];
        const target = { kind: anchor.kind, refId: anchor.refId, ...(anchor.pinId ? { pinId: anchor.pinId } : {}) };
        const key = 'short:' + JSON.stringify(memberPoints.map(endpointKey).sort());
        finding(out, rule, target, anchor.label, key,
          L('Ayrı kalması gereken ağlar bağlı', 'Nets expected to stay separate are connected') + ' · ' + defined.join(', '),
          L('Ortak bağlantı yolunu bulun ve onaylı ağ listesini kontrol edin.', 'Trace the common connection and check the confirmed netlist.'),
          { value: defined.join(', '), source });
      }
      const isolationBreach = defined.some(id => isolated.has(id));
      if (requirement.complete !== true && !isolationBreach) return;
      const extras = net.ends.filter(end => end.kind !== 'node' && !end.entity?.temporaryCableEnd &&
        !expectedByPoint.has(endpointKey(end)));
      if (!extras.length) return;
      const wrong = extras[0];
      const other = { kind: wrong.kind, refId: wrong.refId, ...(wrong.pinId ? { pinId: wrong.pinId } : {}) };
      const labels = extras.map(end => end.label).join(', ');
      finding(out, rule, other, wrong.label, 'unexpected:' + JSON.stringify(extras.map(endpointKey).sort()),
        (isolationBreach ? L('Ayrı kalması gereken uç bağlı', 'An endpoint expected to stay isolated is connected') :
          L('Beklenmeyen uç veya pin bağlantısı', 'Unexpected endpoint or pin connection')) + ' · ' + labels,
        L('Bağlı ucu onaylı listedeki pin kimliğiyle karşılaştırın.', 'Compare the connected endpoint ID with the confirmed list.'),
        { value: labels, limit: defined.join(', '), source });
    });
    return out;
  }

  function covered(out, gaps, label, missing) {
    if (missing.length) {
      out.unevaluated++;
      gaps.push(label + ' · ' + [...new Set(missing)].join(', '));
    } else {
      out.evaluated++;
    }
  }

  function incompleteSummary(gaps, L) {
    return gaps.slice(0, 3).join(' · ') + (gaps.length > 3
      ? ' · +' + (gaps.length - 3) + ' ' + L('kayıt', 'records') : '');
  }

  function exactPartNumber(value) {
    if (typeof value !== 'string') return '';
    const pn = code(value);
    return pn && !/[_*?]/.test(pn) && !/^[-–—]+$|^(N\/A|UNKNOWN|TBD)$/.test(pn) ? pn : '';
  }

  function matingCode(field, value) {
    const val = code(value);
    return field === 'shellSize' && /^\d+$/.test(val) ? String(Number(val)) : val;
  }

  function connectorMating(rule, state, L, records) {
    const out = countResult();
    const gaps = [];
    const fields = [
      ['series', L('seri', 'series')],
      ['shellSize', L('gövde boyutu', 'shell size')],
      ['locking', L('kilit', 'locking')],
      ['keying', L('yönlendirme anahtarı', 'keying')],
      ['insert', L('pin yerleşimi kodu', 'insert designation')],
      ['interface', L('arayüz', 'interface')]
    ];
    const seenPairs = new Set();
    array(records).forEach((pair, i) => {
      const key = text(pair?.id) || String(i + 1);
      const a = pair && root.HSchema.findConnector(state, pair.aId);
      const b = pair && root.HSchema.findConnector(state, pair.bId);
      const label = a && b ? (a.refDes || a.id) + ' ↔ ' + (b.refDes || b.id) : key;
      const missing = [];
      const differences = [];
      const pairKey = a && b && JSON.stringify([a.id, b.id].sort());
      if (!a || !b || a === b || seenPairs.has(pairKey)) {
        covered(out, gaps, label, [L('iki farklı ve çözülebilen konektör seçin', 'select two distinct resolvable connectors')]);
        return;
      }
      seenPairs.add(pairKey);
      if (!proof(pair)) {
        covered(out, gaps, label, [L('kaynak, revizyon ve kullanıcı onayı gerekiyor', 'source, revision and user confirmation required')]);
        return;
      }
      const pnA = exactPartNumber(a.partNumber);
      const pnB = exactPartNumber(b.partNumber);
      if (!pnA || !pnB || pnA !== exactPartNumber(pair.a?.partNumber) || pnB !== exactPartNumber(pair.b?.partNumber)) {
        covered(out, gaps, label, [L('mevcut tam parça numaraları kaynak kaydıyla doğrulanamadı', 'the installed exact part numbers could not be matched to the source record')]);
        return;
      }

      const pairFields = pair.samePlating === true ? [...fields, ['plating', L('kaplama', 'plating')]] : fields;
      pairFields.forEach(([field, heading]) => {
        const left = matingCode(field, pair.a[field]);
        const right = matingCode(field, pair.b[field]);
        if (!left || !right) missing.push(heading);
        else if (left !== right) differences.push(heading + ' (' + pair.a[field] + ' ↔ ' + pair.b[field] + ')');
      });
      for (const [connector, spec] of [[a, pair.a], [b, pair.b]]) {
        const family = root.HInserts?.familyOf(connector);
        const insert = family ? root.HInserts.codeOf(connector, family) : connector.insertCode ||
          connector.shell?.insert || connector.shell?.arrangement || connector.shell?.insertCode;
        [['shellSize', connector.shell?.size, L('gövde boyutu', 'shell size')],
          ['keying', connector.shell?.keying, L('yönlendirme anahtarı', 'keying')],
          ['locking', connector.shell?.locking, L('kilit', 'locking')],
          ['insert', insert, L('pin yerleşimi kodu', 'insert designation')]]
          .forEach(([field, current, heading]) => {
            if (text(current) && text(spec[field]) && matingCode(field, current) !== matingCode(field, spec[field])) {
              differences.push((connector.refDes || connector.id) + ' · ' + heading + ' (' + current + ' / ' + spec[field] + ')');
            }
          });
      }

      const aPins = new Map(root.HSchema.signalPins(a).map(pin => [pin.id, pin]));
      const bPins = new Map(root.HSchema.signalPins(b).map(pin => [pin.id, pin]));
      const usedA = new Set(), usedB = new Set();
      array(pair.contacts).forEach(contact => {
        const left = contact && aPins.get(contact.aPinId);
        const right = contact && bPins.get(contact.bPinId);
        if (!left || !right || usedA.has(left.id) || usedB.has(right.id)) {
          missing.push(L('kontak eşlemesi geçersiz veya yinelenmiş', 'contact mapping is invalid or repeated'));
          return;
        }
        usedA.add(left.id);
        usedB.add(right.id);
        const contactTypes = [left.contactType, right.contactType];
        if (!contactTypes.every(type => type === 'pin' || type === 'socket')) {
          missing.push(L('kontak tipi', 'contact type'));
        } else if (contactTypes[0] === contactTypes[1]) {
          differences.push(L('eşleşmeyen kontak tipleri', 'non-complementary contact types') + ' (' +
            (a.refDes || a.id) + '-' + (left.num || left.id) + ' ↔ ' +
            (b.refDes || b.id) + '-' + (right.num || right.id) + ')');
        }
      });
      if (!usedA.size || usedA.size !== aPins.size || usedB.size !== bPins.size) {
        missing.push(L('tam kontak eşlemesi', 'complete contact mapping'));
      }
      if (differences.length) finding(out, rule, { kind: 'connector', refId: a.id }, label, 'mating:' + pairKey,
        label + ' · ' + L('belgeli arayüz uyumsuzluğu', 'documented interface mismatch'),
        L('Konektör çifti ve pin eşlemesini kaynak belgeye göre düzeltin.', 'Correct the pair or pin mapping using the source document.'),
        { value: differences.join(' · '), limit: pnA + ' ↔ ' + pnB, source: sourceOf(pair) });
      covered(out, gaps, label, missing);
    });
    out.reason = gaps.length ? incompleteSummary(gaps, L) : !array(records).length
      ? L('Kullanıcı tarafından konektör çifti tanımlanmadı.', 'No connector pair was declared by the user.') : '';
    return out;
  }

  const awgCode = value => code(value).replace(/^AWG\s*/, '');
  const knownAwg = value => /^\d{1,2}$|^[1-4]\/0$/.test(awgCode(value));

  function limits(minRaw, maxRaw) {
    const min = number(minRaw);
    const max = number(maxRaw);
    if ((!min && text(minRaw)) || (!max && text(maxRaw)) || (!min && !max) || (min && max && min > max)) return null;
    return { min, max };
  }

  function inside(value, range) {
    return (range.min == null || value >= range.min) && (range.max == null || value <= range.max);
  }

  function sizeSpec(slot) {
    const awg = awgCode(slot?.awg);
    const area = limits(slot?.minMm2, slot?.maxMm2);
    if ((awg && !knownAwg(awg)) || (!area && (text(slot?.minMm2) || text(slot?.maxMm2)))) return null;
    return awg || area ? { awg, area } : null;
  }

  function sizeComparison(wire, slot) {
    if ((slot.awg && wire.awg && wire.awg !== slot.awg) ||
        (slot.area && wire.area && !inside(wire.area, slot.area))) return false;
    return (slot.awg && !wire.awg) || (slot.area && !wire.area) ? null : true;
  }

  // A wire may satisfy several candidates; matching assigns it to exactly one slot.
  function matchesCombination(wires, slots, allowUnknown) {
    if (wires.length !== slots.length) return false;
    const assign = new Map();
    function place(wireIndex, visited) {
      return slots.some((slot, slotIndex) => {
        if (visited.has(slotIndex)) return false;
        const compared = sizeComparison(wires[wireIndex], slot);
        if (compared !== true && !(allowUnknown && compared === null)) return false;
        visited.add(slotIndex);
        if (assign.has(slotIndex) && !place(assign.get(slotIndex), visited)) return false;
        assign.set(slotIndex, wireIndex);
        return true;
      });
    }
    return wires.every((wire, index) => place(index, new Set()));
  }

  function crimpQualification(rule, state, L, records) {
    const out = countResult();
    const gaps = [];
    const sites = new Map();
    const byPoint = new Map();
    array(records).forEach((record, i) => {
      const point = pointOf(state, record?.endpoint);
      if (!point || !['terminal', 'connector'].includes(point.target.kind) || point.pin?.isShell) {
        covered(out, gaps, text(record?.id) || String(i + 1), [L('sonlandırma ucu çözülemedi', 'termination endpoint could not be resolved')]);
        return;
      }
      if (!byPoint.has(point.key)) byPoint.set(point.key, []);
      byPoint.get(point.key).push(record);
    });
    array(state.wires).filter(Boolean).forEach(wire => {
      ['endA', 'endB'].forEach(side => {
        const ref = wire[side];
        if (!ref || !['terminal', 'connector'].includes(ref.kind)) return;
        const point = pointOf(state, ref);
        if (!point || point.pin?.isShell) return;
        const operation = point.pin ? root.HSchema.connectorTermination(point.entity, point.pin)
          : root.HSchema.terminalTermination(point.entity);
        if (operation !== 'crimp') return;
        if (!sites.has(point.key)) sites.set(point.key, { point, wires: new Map() });
        sites.get(point.key).wires.set(wire.id, wire);
      });
    });
    sites.forEach(({ point, wires }, key) => {
      const selected = byPoint.get(key) || [];
      const record = selected[0];
      const label = point.label;
      if (selected.length !== 1 || !proof(record)) {
        covered(out, gaps, label, [selected.length > 1 ? L('yinelenen sıkma gereksinimi', 'duplicate crimp requirement') :
          L('kaynaklı ve onaylı sıkma gereksinimi gerekiyor', 'a sourced, confirmed crimp requirement is needed')]);
        return;
      }
      const part = point.pin || point.entity;
      const pn = exactPartNumber(point.pin ? part.contactPN : part.partNumber);
      if (!pn || pn !== exactPartNumber(record.contactPN)) {
        covered(out, gaps, label, [L('mevcut tam kontak veya terminal parça numarası doğrulanamadı', 'the exact installed contact or terminal part number could not be verified')]);
        return;
      }

      const actual = record.actual || {};
      const measured = new Map();
      const duplicateMeasurements = new Set();
      array(actual.wires).filter(Boolean).forEach(wire => {
        if (measured.has(wire.wireId)) duplicateMeasurements.add(wire.wireId);
        measured.set(wire.wireId, wire);
      });
      duplicateMeasurements.forEach(id => measured.delete(id));
      const actualWires = [...wires.values()].map(wire => {
        const entry = measured.get(wire.id);
        const binding = wire.cableId || wire.conductorId ? root.HWireRules.context(state, wire) : null;
        const awg = binding ? binding.conductor?.awg : root.HSchema.wireAwg(state, wire);
        return { wire, awg: knownAwg(awg) ? awgCode(awg) : '', area: number(entry?.areaMm2),
          od: number(entry?.insulationOdMm), construction: code(entry?.construction) };
      });
      const differences = [];
      const missing = [];
      if ([...duplicateMeasurements].some(id => wires.has(id))) {
        missing.push(L('aynı tel için birden fazla ölçüm kaydı', 'multiple measurement records for the same wire'));
      }
      const combinations = array(record.combinations).map(combo => array(combo).map(sizeSpec));
      if (!combinations.length || combinations.some(combo => !combo.length || combo.includes(null))) {
        missing.push(L('izinli tel kesitleri ve kombinasyonları', 'permitted wire sizes and combinations'));
      } else if (!combinations.some(combo => matchesCombination(actualWires, combo, false))) {
        if (combinations.some(combo => matchesCombination(actualWires, combo, true))) {
          missing.push(L('tel kesiti', 'wire size'));
        } else {
          differences.push(L('tel sayısı veya kesit kombinasyonu uyumsuz', 'wire count or size combination is incompatible') +
            ' (' + actualWires.map(wire => wire.awg ? 'AWG ' + wire.awg : wire.area ? wire.area + ' mm²' : '?').join(', ') + ')');
        }
      }

      const odRange = limits(record.minOdMm, record.maxOdMm);
      const constructions = new Set(array(record.constructions).map(code).filter(Boolean));
      actualWires.forEach(wire => {
        if (!odRange || !wire.od) missing.push(L('yalıtım dış çapı veya belgeli sınırı', 'insulation outside diameter or documented limit'));
        else if (!inside(wire.od, odRange)) differences.push(L('yalıtım dış çapı', 'insulation outside diameter') +
          ' (' + wire.od + ' mm / ' + (odRange.min ?? '–') + '–' + (odRange.max ?? '–') + ' mm)');
        if (!constructions.size || !wire.construction) missing.push(L('tel yapısı veya izinli türü', 'wire construction or permitted type'));
        else if (!constructions.has(wire.construction)) differences.push(L('tel yapısı', 'wire construction') + ' (' + wire.construction + ')');
      });

      const seal = exactPartNumber(actual.sealPN);
      const permittedSeals = new Set(array(record.sealPNs).map(exactPartNumber).filter(Boolean));
      if (typeof record.sealRequired !== 'boolean') missing.push(L('sızdırmazlık gereksinimi', 'seal requirement'));
      if (seal && actual.sealInstalled === false) {
        missing.push(L('sızdırmazlık parçası kaydı çelişkili', 'seal installation record is contradictory'));
      } else if (record.sealRequired === true && actual.sealInstalled === false) {
        differences.push(L('zorunlu sızdırmazlık parçası takılmamış', 'required seal is not installed'));
      } else if (record.sealRequired === true && !seal) {
        missing.push(L('sızdırmazlık parça numarası', 'seal part number'));
      }
      if (seal && actual.sealInstalled !== false && permittedSeals.size && !permittedSeals.has(seal)) {
        differences.push(L('sızdırmazlık parçası', 'seal part') + ' (' + seal + ')');
      } else if (record.sealRequired === true && !permittedSeals.size) {
        missing.push(L('izinli sızdırmazlık parça numaraları', 'permitted seal part numbers'));
      }

      [[actual.tool || part.crimpTool, record.tool, L('sıkma takımı', 'crimp tool')],
        [actual.positioner || part.contactPositioner, record.positioner, L('pozisyoner', 'positioner')]]
        .forEach(([installed, specified, heading]) => {
          if (!text(installed) || !text(specified)) missing.push(heading);
          else if (code(installed) !== code(specified)) differences.push(heading + ' (' + installed + ' / ' + specified + ')');
        });
      if (!text(actual.setting)) missing.push(L('takım ayarı kaydı', 'tool setting record'));
      if (!text(actual.pullTestReference)) missing.push(L('çekme testi kabul kaydı', 'pull-test acceptance record'));

      if (differences.length) finding(out, rule, point.target, label, 'crimp:' + key,
        label + ' · ' + L('belgeli sıkma gereksinimine aykırı', 'does not meet the documented crimp requirement'),
        L('Sonlandırmayı ve kabul kaydını kaynak belgeye göre düzeltin.', 'Correct the termination and acceptance record using the source document.'),
        { value: [...new Set(differences)].join(' · '), limit: pn, source: sourceOf(record) });
      covered(out, gaps, label, missing);
    });
    out.reason = gaps.length ? incompleteSummary(gaps, L) : !sites.size
      ? L('Tel bağlı sıkmalı sonlandırma bulunmadı.', 'No wired crimp termination was found.') : '';
    return out;
  }

  function check(ruleId, state, opts = {}) {
    const rule = byId.get(ruleId);
    const L = (tr, en) => opts.lang === 'en' ? en : tr;
    const requirements = opts.requirements || state.electricalSettings?.drc || {};
    if (ruleId === 'conductor-ownership') return ownership(rule, state, opts, L);
    if (ruleId === 'expected-netlist') return expectedNetlist(rule, state, opts, L, requirements.expectedNetlist);
    if (ruleId === 'connector-mating') return connectorMating(rule, state, L, requirements.matingPairs);
    if (ruleId === 'crimp-qualification') return crimpQualification(rule, state, L, requirements.contactQualifications);
    return countResult();
  }

  root.HDrcConnectivity = { rules, check, validateExpectedNetlist };
})(window);
