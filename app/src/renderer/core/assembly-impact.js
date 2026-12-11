/* Offline preview and atomic application of physical harness segment measurements. */
(function (root) {
  'use strict';

  const tickets = new WeakMap();
  const arr = value => Array.isArray(value) ? value : [];
  const finiteMm = value => typeof value === 'number' || typeof value === 'string'
    ? Number(value) : NaN;
  function measured(value) {
    const length = finiteMm(value);
    return Number.isFinite(length) && length > 0 ? length : null;
  }
  const delta = (before, after) => before === null || after === null ? null : Number((after - before).toPrecision(12));
  const mm = value => value == null || value === '' ? null : measured(value);
  const activeCover = item => item?.sleeveType && item.sleeveType !== 'none';
  const problem = (code, refId, label, detail) => ({ code, ...(refId != null ? { refId } : {}),
    ...(label ? { label } : {}), ...(detail ? { detail } : {}) });

  function result(errors = []) {
    return { ok: !errors.length, changed: false, errors, warnings: [], segments: [], wires: [],
      covers: [], bodies: [], bom: [], continuityUnchanged: true };
  }

  function fingerprint(state) {
    return JSON.stringify([
      state.connectors, state.terminals, state.nodes, state.components, state.wires,
      state.segments, state.wireGroups, state.cables, state.cutParams, state.bom
    ]);
  }

  function normalizedLength(value) {
    if (typeof value === 'string') {
      const text = value.trim();
      if (!/^(?:\d+(?:[.,]\d*)?|[.,]\d+)$/.test(text)) return null;
      value = Number(text.replace(',', '.'));
    }
    if (typeof value !== 'number' || !Number.isFinite(value) || value < 0 ||
        value > Number.MAX_SAFE_INTEGER / 10) return null;
    return value === 0 ? 0 : value;
  }

  function normalizedProposal(proposal) {
    return Array.isArray(proposal?.segments) ? proposal.segments : proposal ? [proposal] : [];
  }

  function validEnd(state, ref, requirePin) {
    if (!ref || !['connector', 'node', 'terminal', 'component'].includes(ref.kind) ||
        !root.HSchema.findEntity(state, ref.kind, ref.refId)) return false;
    return !requirePin || !['connector', 'component'].includes(ref.kind) ||
      Boolean(root.HSchema.findPin(state, ref.kind, ref.refId, ref.pinId));
  }

  function selectSegments(state, proposal, out) {
    const schema = root.HSchema;
    const edits = normalizedProposal(proposal);
    if (!edits.length) { out.errors.push(problem('invalid-proposal')); return new Map(); }
    const byId = new Map();
    const keyCount = new Map();
    const idCount = new Map();
    for (const segment of arr(state.segments)) {
      if (!segment) continue;
      const key = schema.segmentKey(segment);
      keyCount.set(key, (keyCount.get(key) || 0) + 1);
      idCount.set(segment.id, (idCount.get(segment.id) || 0) + 1);
      byId.set(segment.id, segment);
    }

    const changes = new Map();
    const seen = new Set();
    edits.forEach(edit => {
      const id = edit?.segmentId;
      if (id == null || id === '') { out.errors.push(problem('invalid-proposal')); return; }
      const segment = byId.get(id);
      if (!segment) { out.errors.push(problem('segment-not-found', id)); return; }
      const key = schema.segmentKey(segment);
      const label = segment.refDes || String(id);
      const length = edit.removeMeasurement === true && edit.lengthMm === undefined
        ? 0 : normalizedLength(edit.lengthMm);
      if (seen.has(id) || idCount.get(id) > 1 || (key && keyCount.get(key) > 1)) {
        out.errors.push(problem('duplicate-segment', id, label));
        return;
      }
      seen.add(id);
      if (!key || !validEnd(state, segment.fromRef, false) || !validEnd(state, segment.toRef, false)) {
        out.errors.push(problem('invalid-segment', id, label));
        return;
      }
      if (length === null) { out.errors.push(problem('invalid-length', id, label)); return; }
      const beforeMm = measured(segment.lengthMm);
      const afterMm = length === 0 ? null : length;
      out.segments.push({ segmentId: id, refDes: label, beforeMm, afterMm, deltaMm: delta(beforeMm, afterMm) });
      if (beforeMm !== afterMm) changes.set(id, { segment, key, length });
    });
    return changes;
  }

  function pathKeys(state, wire) {
    const schema = root.HSchema;
    const resolved = schema.wireSegmentPath(state, wire);
    if (resolved.length) return resolved.map(step => step.key);
    // A damaged route may share a visible portion. Use that information only
    // to flag it for repair. Never derive a physical length from this path.
    const refs = schema.wirePathRefs(state, wire);
    return refs.slice(1).map((end, i) => schema.segmentPairKey(refs[i], end));
  }

  function wireImpact(state, draft, wire, segmentIds, out) {
    const schema = root.HSchema;
    const cut = root.HCutLength;
    const beforeLength = schema.wireLength(state, wire);
    const afterLength = schema.wireLength(draft, wire);
    const before = cut.forWire(state, wire);
    const after = cut.forWire(draft, wire);
    const valid = [wire.endA, wire.endB].every(end => validEnd(state, end, true));
    const bodyRefInvalid = Boolean(wire.cableId || wire.conductorId) && !after.cableId;
    const beforeCutMm = valid && !bodyRefInvalid ? before.cutMm : null;
    const afterCutMm = valid && !bodyRefInvalid ? after.cutMm : null;
    const manual = !schema.isSegmentMode(wire);
    const failure = !valid ? 'invalid-endpoint' : bodyRefInvalid ? 'invalid-cable-body'
      : !manual && afterLength.mm === null ? 'unresolved-route' : afterCutMm === null && !manual ? 'unresolved-cut' : '';
    const status = failure ? 'unresolved' : after.fixedCut ? 'fixed-cut' : manual ? 'manual' : 'derived';
    const beforeStatus = valid && !bodyRefInvalid ? beforeLength.status : failure;
    const afterStatus = valid && !bodyRefInvalid ? afterLength.status : failure;
    const displayBefore = valid ? beforeLength.mm : null;
    const displayAfter = valid ? afterLength.mm : null;
    if (failure) out.warnings.push(problem(failure, wire.id, after.label, after.missing.join(' ')));
    if (manual) out.warnings.push(problem('manual-wire-preserved', wire.id, after.label));
    if (manual && afterCutMm === null && !failure)
      out.warnings.push(problem('unresolved-cut', wire.id, after.label, after.missing.join(' ')));
    const breakdown = afterCutMm === null || after.fixedCut ? null : {
      route: after.routeMm, endA: after.ends[0].mm, endB: after.ends[1].mm,
      service: after.serviceApplied ? after.serviceMm : 0, total: afterCutMm
    };
    return { wireId: wire.id, label: after.label, status, mode: manual ? 'manual' : 'segment',
      beforeRouteMm: displayBefore, afterRouteMm: displayAfter,
      beforePhysicalMm: valid ? schema.segmentLengthSum(state, wire) : null,
      afterPhysicalMm: valid ? schema.segmentLengthSum(draft, wire) : null,
      beforeCutMm, afterCutMm, deltaCutMm: delta(beforeCutMm, afterCutMm),
      beforeStatus, afterStatus, cableId: after.cableId, cutJob: !after.cableId && !bodyRefInvalid,
      endpoints: valid ? [after.endALabel, after.endBLabel] : null,
      stripMm: valid ? [after.stripA, after.stripB] : null, breakdown,
      segmentIds, missingBefore: before.missing, missingAfter: after.missing };
  }

  function bodyImpact(state, draft, cable, out) {
    const schema = root.HSchema;
    const before = schema.cableBodyMeasurement(state, cable);
    const after = schema.cableBodyMeasurement(draft, cable);
    const label = cable.refDes || String(cable.id);
    if (after.fixedMm === null) {
      out.warnings.push(problem('cable-body-cut-undeclared', cable.id, label));
    } else if (after.routeMm !== null && after.routeMm > after.fixedMm) {
      out.warnings.push(problem('cable-body-shorter-than-route', cable.id, label,
        after.fixedMm + ' mm < ' + after.routeMm + ' mm'));
    }
    return { cableId: cable.id, label, beforeRouteMm: before.routeMm, afterRouteMm: after.routeMm,
      beforePurchaseMm: before.purchase.mm, afterPurchaseMm: after.purchase.mm,
      beforeCutMm: before.fixedMm, afterCutMm: after.fixedMm, fixedCut: after.fixedMm !== null };
  }

  function coverBomRow(state, key, refDes) {
    const list = arr(state.bom).filter(row => row && typeof row.autoKey === 'string' &&
      (row.autoKey === key || row.autoKey.startsWith(key + '|supplier:')));
    return list.find(row => String(row.refDes || '').split(/,\s*/).includes(refDes)) ||
      (list.length === 1 ? list[0] : null);
  }

  function coverImpact(state, kind, owner, beforeMm, afterMm, out) {
    const refDes = owner.refDes || String(owner.id);
    const key = kind === 'group' ? 'sleeve-group:' + owner.id + ':' + owner.sleeveType
      : 'sleeve-seg:' + owner.sleeveType + ':' + (owner.sleevePartNumber || 'NOPN');
    const row = coverBomRow(state, key, refDes);
    const bomLocked = Boolean(row && (row.locked || row.auto === false));
    const bomAggregated = Boolean(row && String(row.refDes || '').split(/,\s*/).length > 1);
    const bomBeforeMm = bomAggregated && !bomLocked ? null : row ? mm(row.qty) : beforeMm;
    const bomAfterMm = bomLocked ? bomBeforeMm : bomAggregated ? null : afterMm;
    if (afterMm === null) out.warnings.push(problem('cover-length-unresolved', owner.id, refDes));
    if (bomLocked && beforeMm !== afterMm) out.warnings.push(problem('bom-row-preserved', owner.id, refDes));
    return { id: owner.id, refDes, kind, beforeMm, afterMm, deltaMm: delta(beforeMm, afterMm),
      bomBeforeMm, bomAfterMm, bomLocked, bomAggregated };
  }

  function preview(state, proposal) {
    const out = result();
    if (!state || typeof state !== 'object' || !root.HSchema || !root.HCutLength || !root.HDerive)
      return result([problem('calculation-failed')]);
    try {
      const changes = selectSegments(state, proposal, out);
      if (out.errors.length) { out.ok = false; out.segments = []; return out; }
      const segments = arr(state.segments).map(segment =>
        changes.has(segment?.id) ? { ...segment, lengthMm: changes.get(segment.id).length } : segment);
      const draft = { ...state, segments };
      const idsByKey = new Map(Array.from(changes, ([id, edit]) => [edit.key, id]));
      const affected = new Set();
      const bodies = new Set();
      arr(state.wires).forEach(wire => {
        if (!wire) return;
        const ids = [...new Set(pathKeys(state, wire).map(key => idsByKey.get(key)).filter(id => id !== undefined))];
        if (!ids.length) return;
        affected.add(wire.id);
        const row = wireImpact(state, draft, wire, ids, out);
        if (row.cableId) bodies.add(row.cableId);
        out.wires.push(row);
      });
      arr(state.cables).filter(cable => bodies.has(cable?.id)).forEach(cable =>
        out.bodies.push(bodyImpact(state, draft, cable, out)));
      arr(state.wireGroups).filter(activeCover).forEach(group => {
        if (!arr(group.wireIds).some(id => affected.has(id))) return;
        const before = root.HSchema.groupCovering(state, group);
        const after = root.HSchema.groupCovering(draft, group);
        const unresolved = !before.keys.length && !before.fanout && before.lengthMm === null;
        const limitChanged = before.fanout?.limitMm !== after.fanout?.limitMm;
        if (!unresolved && !limitChanged && !before.keys.some(key => idsByKey.has(key)) &&
            before.lengthMm === after.lengthMm) return;
        out.covers.push(coverImpact(state, 'group', group, before.lengthMm, after.lengthMm, out));
      });
      for (const { segment, length } of changes.values()) {
        if (activeCover(segment))
          out.covers.push(coverImpact(state, 'segment', segment, measured(segment.lengthMm), measured(length), out));
      }
      const used = new Set(out.wires.flatMap(wire => wire.segmentIds));
      for (const [id, edit] of changes) {
        if (!used.has(id)) out.warnings.push(problem('segment-unused', id, edit.segment.refDes));
      }
      out.changed = changes.size > 0;
      if (out.changed) out.bom = previewBom(state, draft);
      tickets.set(out, {
        state, signature: fingerprint(state), changes: Array.from(changes, ([segmentId, edit]) => ({ segmentId, lengthMm: edit.length })),
        rows: JSON.stringify(out)
      });
      return out;
    } catch (error) {
      return result([problem('calculation-failed', null, '', error?.message)]);
    }
  }

  function isMeasurementRow(row) {
    return row && row.auto !== false && !row.locked &&
      /^(?:wire:|cable:|sleeve:|sleeve-seg:|sleeve-group:)/.test(row.autoKey || '');
  }

  function previewBom(state, draft) {
    const original = arr(state.bom).filter(isMeasurementRow);
    if (!original.length) return [];
    const calculate = project => {
      const bom = arr(state.bom).map(row => ({ ...row }));
      const copy = { ...project, bom };
      root.HDerive.refreshMeasuredBomRows(copy);
      root.HDerive.refreshSharedCoveringRows(copy);
      return new Map(bom.filter(isMeasurementRow).map(row => [row.autoKey, row]));
    };
    const before = calculate(state);
    const after = calculate(draft);
    return original.flatMap(row => {
      const old = before.get(row.autoKey), next = after.get(row.autoKey);
      if (!old || !next || (old.qty === next.qty && old.lengthIssue === next.lengthIssue &&
          old.coverLengthIssue === next.coverLengthIssue)) return [];
      const beforeMm = mm(row.qty), afterMm = mm(next.qty);
      return [{ autoKey: row.autoKey, label: row.description || row.item || row.refDes,
        refDes: row.refDes || '', beforeMm, afterMm, deltaMm: delta(beforeMm, afterMm) }];
    });
  }

  function measurementRows(state) {
    const bom = arr(state.bom).map(row => ({
      ...row, ...(row?.auto === false ? { locked: true } : {})
    }));
    const snapshot = { ...state, bom };
    root.HDerive.syncBom(snapshot);
    return new Map(snapshot.bom.filter(isMeasurementRow).map(row => [row.autoKey, row]));
  }

  function stage(state, changes, candidate) {
    const lengths = new Map(changes.map(edit => [edit.segmentId, edit.lengthMm]));
    const segments = state.segments.map(segment =>
      lengths.has(segment?.id) ? { ...segment, lengthMm: lengths.get(segment.id) } : segment);
    const affected = new Set(candidate.wires.filter(row => row.mode === 'segment' &&
      !['invalid-endpoint', 'invalid-cable-body'].includes(row.afterStatus)).map(row => row.wireId));
    const wires = arr(state.wires).map(wire => affected.has(wire?.id) ? { ...wire } : wire);
    const draft = { ...state, segments, wires };
    const writes = [];
    state.segments.forEach(segment => {
      if (lengths.has(segment?.id)) writes.push([segment, 'lengthMm', lengths.get(segment.id)]);
    });
    wires.forEach((wire, i) => {
      if (wire && affected.has(wire.id) && root.HSchema.refreshWireLength(draft, wire))
        writes.push([state.wires[i], 'lengthMm', wire.lengthMm]);
    });

    const originalRows = arr(state.bom);
    const rowsByKey = new Map(originalRows.filter(row => row?.autoKey).map(row => [row.autoKey, row]));
    const beforeRows = measurementRows(state);
    const afterRows = measurementRows(draft);
    const additions = [];
    const fields = ['qty', 'lengthIssue', 'coverLengthIssue'];
    for (const [key, after] of afterRows) {
      const before = beforeRows.get(key);
      if (before && fields.every(field => (before[field] ?? '') === (after[field] ?? ''))) continue;
      const current = rowsByKey.get(key);
      if (!current) { additions.push(after); continue; }
      if (!isMeasurementRow(current)) continue;
      fields.forEach(field => {
        const value = after[field] ?? '';
        if ((current[field] ?? '') !== value) writes.push([current, field, value]);
      });
    }
    if (additions.length)
      writes.push([state, 'bom', [...originalRows, ...additions]]);
    return writes;
  }

  function commit(writes) {
    const before = writes.map(([target, field]) => Object.getOwnPropertyDescriptor(target, field));
    if (!writes.every(([target], i) => before[i] ? before[i].writable === true : Object.isExtensible(target)))
      return false;
    let i = 0;
    try {
      for (; i < writes.length; i++) {
        const [target, field, value] = writes[i];
        if (!Reflect.set(target, field, value)) throw Error('Could not write ' + field);
      }
      return true;
    } catch (error) {
      for (let restore = i; restore >= 0; restore--) {
        const [target, field] = writes[restore];
        const original = before[restore];
        if (original) Reflect.defineProperty(target, field, original);
        else Reflect.deleteProperty(target, field);
      }
      return false;
    }
  }

  function apply(state, confirmed) {
    const ticket = confirmed && typeof confirmed === 'object' ? tickets.get(confirmed) : null;
    const stale = () => ({ ok: false, changed: false, errors: [problem('stale-preview')] });
    if (!ticket || ticket.state !== state) return stale();
    try {
      if (fingerprint(state) !== ticket.signature || JSON.stringify(confirmed) !== ticket.rows) return stale();
      if (!ticket.changes.length) return { ok: true, changed: false, errors: [] };
      const candidate = preview(state, { segments: ticket.changes });
      if (!candidate.ok) return { ok: false, changed: false, errors: candidate.errors };
      if (JSON.stringify(candidate.wires) !== JSON.stringify(confirmed.wires) ||
          JSON.stringify(candidate.covers) !== JSON.stringify(confirmed.covers) ||
          JSON.stringify(candidate.bodies) !== JSON.stringify(confirmed.bodies) ||
          JSON.stringify(candidate.bom) !== JSON.stringify(confirmed.bom)) return stale();
      const writes = stage(state, ticket.changes, candidate);
      if (!commit(writes)) return { ok: false, changed: false, errors: [problem('apply-failed')] };
      tickets.delete(confirmed);
      return { ok: true, changed: true, errors: [] };
    } catch (error) {
      return { ok: false, changed: false, errors: [problem('apply-failed', null, '', error?.message)] };
    }
  }

  root.HAssemblyImpact = { preview, apply };
})(window);
