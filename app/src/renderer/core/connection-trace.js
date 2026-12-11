/* Connection Trace reads the saved wire path. Cut length stays owned by HCutLength. */
(function () {
  function positiveMm(value) {
    const mm = Number(value);
    return Number.isFinite(mm) && mm > 0 ? mm : null;
  }

  function validEndpoint(state, end) {
    if (!end || !['connector', 'terminal', 'node', 'component'].includes(end.kind) ||
        !HSchema.findEntity(state, end.kind, end.refId)) return false;
    return (end.kind !== 'connector' && end.kind !== 'component') ||
      Boolean(HSchema.findPin(state, end.kind, end.refId, end.pinId));
  }

  function stepLabel(state, ref) {
    return HSchema.findEntity(state, ref.kind, ref.refId).refDes || ref.refId;
  }

  function inspect(state, wireId) {
    const wire = HSchema.findWire(state, wireId);
    if (!wire) return null;

    const source = state;
    const endsValid = validEndpoint(source, wire.endA) && validEndpoint(source, wire.endB);
    const routeValid = HSchema.wireRouteValid(source, wire);
    const topologyValid = endsValid && routeValid;
    const issues = [];
    if (!endsValid) issues.push('invalid-endpoint');
    if (!routeValid) issues.push('invalid-route');

    const path = topologyValid ? HSchema.wireSegmentPath(source, wire) : [];
    const steps = path.map(({ fromRef, toRef, key, segment, duplicate }) => {
      return {
        key,
        from: stepLabel(source, fromRef),
        fromKey: fromRef.kind + ':' + fromRef.refId,
        to: stepLabel(source, toRef),
        toKey: toRef.kind + ':' + toRef.refId,
        lengthMm: segment ? positiveMm(segment.lengthMm) : null,
        lengthSource: duplicate ? 'duplicate' : segment ? 'segment' : 'absent'
      };
    });

    const cut = HCutLength.forWire(source, wire);
    const mode = cut.fixedCut ? 'fixed' : cut.lengthMode === 'segment' ? 'segment' : 'manual';
    const uncertainSegmentLength = mode === 'segment' && steps.some((step) => step.lengthMm === null);
    const routeMm = topologyValid && !uncertainSegmentLength ? positiveMm(cut.routeMm) : null;
    const cutMm = cut.fixedCut || routeMm !== null ? cut.cutMm : null;
    if (topologyValid && mode === 'manual' && routeMm === null) issues.push('manual-length-missing');
    if (topologyValid && mode === 'segment' && routeMm === null) issues.push('segment-length-missing');
    if (topologyValid && !cut.fixedCut && cut.allowanceMm === null) issues.push('end-allowance-missing');

    return {
      label: cut.label,
      endA: HSchema.endpointInfo(source, wire.endA).short,
      endB: HSchema.endpointInfo(source, wire.endB).short,
      awg: cut.awg,
      colorCode: cut.colorCode,
      topologyValid,
      steps,
      mode,
      routeMm,
      cutMm,
      endAMm: cut.ends[0].mm,
      endBMm: cut.ends[1].mm,
      serviceMm: cut.serviceMm,
      issues
    };
  }

  window.HConnectionTrace = { inspect };
})();

