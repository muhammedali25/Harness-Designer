/* Project-owned work records. Each serial uses a frozen revision snapshot. */
(function (root) {
  'use strict';

  const array = value => Array.isArray(value) ? value : [];
  const object = value => value !== null && typeof value === 'object' && !Array.isArray(value);
  const text = value => String(value ?? '').trim();
  const serialKey = value => text(value).normalize('NFKC').toUpperCase();
  const testSources = ['manual', 'external'];
  const testResults = ['pass', 'fail', 'inconclusive'];
  const evidenceFormat = 'wirex-test-evidence-1';
  const fail = error => ({ ok: false, error });
  const dateAt = () => new Date().toISOString();
  const faceTags = ['svg', 'g', 'circle', 'rect', 'path', 'polygon', 'line', 'ellipse', 'text', 'title', 'polyline'];
  const coordinates = new Set(['x', 'y', 'cx', 'cy', 'x1', 'x2', 'y1', 'y2', 'r', 'rx', 'ry',
    'width', 'height', 'font-size', 'stroke-width', 'viewBox', 'points']);
  const oldDesignIds = new WeakMap();

  function project(state) {
    const meta = state?.meta || {};
    return {
      name: text(meta.projectName),
      drawingNumber: text(meta.drawingNumber || meta.ehsimPartNumber),
      revision: text(meta.revision).replace(/^[-–—]+$/, '')
    };
  }

  function endSnapshot(state, ref) {
    if (!ref || !['connector', 'terminal', 'component', 'node'].includes(ref.kind)) return null;
    const schema = root.HSchema;
    const entity = schema.findEntity(state, ref.kind, ref.refId);
    if (!entity) return null;
    const hasPin = ref.kind === 'connector' || ref.kind === 'component';
    const pin = hasPin ? schema.findPin(state, ref.kind, ref.refId, ref.pinId) : null;
    if (hasPin && !pin) return null;
    const info = schema.endpointInfo(state, ref);
    return {
      ref: { kind: ref.kind, refId: entity.id, ...(pin ? { pinId: pin.id } : {}) },
      label: info.short || info.label,
      partNumber: text(pin ? pin.contactPN : entity.partNumber),
      crimpTool: text(pin ? pin.crimpTool : entity.crimpTool),
      positioner: text(pin ? pin.contactPositioner : entity.contactPositioner),
      temporary: !!entity.temporaryCableEnd,
      signal: text(info.signal),
      isShell: !!pin?.isShell
    };
  }

  function copyConnector(conn) {
    const views = {};
    if (root.HFace) {
      for (const view of ['mating', 'rear']) {
        views[view] = freezeFace(root.HFace.buildSvg(conn, { view, title: false }));
      }
    }
    return {
      id: conn.id, refDes: conn.refDes, name: conn.name, partNumber: conn.partNumber,
      views
    };
  }

  function unescapeSvg(value) {
    const entities = { amp: '&', lt: '<', gt: '>', quot: '"' };
    return value.replace(/&(amp|lt|gt|quot);/g, (_, name) => entities[name]);
  }

  function faceAttributes(values) {
    return Object.entries(values || {}).filter(([key, value]) => {
      if (typeof value !== 'string') return false;
      if (key === 'data-pin') return value.length <= 250;
      if (key === 'class') return value.split(/\s+/).every(name => /^fc-[a-z0-9-]+$|^(used|master|empty|plugged)$/.test(name));
      if (coordinates.has(key)) return /^[+\-0-9.eE,\s]+$/.test(value);
      if (key === 'd') return /^[MLCQZHVASTmlcqzhvast+\-0-9.eE,\s]+$/.test(value);
      if (key === 'transform') return /^scale\((-?1),1\)$/.test(value);
      if (key === 'text-anchor') return /^(start|middle|end)$/.test(value);
      return key === 'preserveAspectRatio' && value === 'xMidYMid meet';
    });
  }

  // HFace emits double-quoted SVG attributes and escaped text. Keep only its
  // static drawing primitives in the project; never store executable markup.
  function freezeFace(svg) {
    const tree = [];
    const parents = [tree];
    for (const token of svg.match(/<[^>]+>|[^<]+/g) || []) {
      if (token.startsWith('</')) { parents.pop(); continue; }
      if (!token.startsWith('<')) {
        parents[parents.length - 1].push(unescapeSvg(token));
        continue;
      }
      const tag = /^<([a-z]+)/.exec(token)?.[1];
      if (!faceTags.includes(tag)) return null;
      const attrs = Object.fromEntries(Array.from(token.matchAll(/([\w:-]+)="([^"]*)"/g),
        match => [match[1], unescapeSvg(match[2])]));
      const font = /^font-size:([\d.]+)px$/.exec(attrs.style || '');
      if (font) attrs['font-size'] = font[1];
      const children = [];
      if (tag !== 'title' && !/^fc-(view|sub)-note$/.test(attrs.class || '')) {
        parents[parents.length - 1].push([tag, Object.fromEntries(faceAttributes(attrs)), children]);
      }
      if (!token.endsWith('/>')) parents.push(children);
    }
    return tree.find(node => Array.isArray(node) && node[0] === 'svg') || null;
  }

  function locationLabel(state, ref) {
    const entity = ref && root.HSchema.findEntity(state, ref.kind, ref.refId);
    return entity ? text(entity.refDes || entity.id) : '';
  }

  function measurement(value) {
    if (value == null || (typeof value === 'string' && !value.trim())) return null;
    if (typeof value !== 'string' && typeof value !== 'number') return undefined;
    const raw = typeof value === 'string' ? value.trim() : value;
    if (typeof raw === 'string' && !/^\+?(?:\d+(?:[.,]\d+)?|[.,]\d+)$/.test(raw)) return undefined;
    const mm = Number(typeof raw === 'string' ? raw.replace(',', '.') : raw);
    return Number.isFinite(mm) && mm >= 0 ? mm : undefined;
  }

  function length(value) {
    const mm = measurement(value);
    return mm == null ? null : mm;
  }

  function continuousCoverPieces(spans) {
    const pieces = [];
    for (const span of array(spans)) {
      const piece = pieces.at(-1);
      const previous = piece?.at(-1);
      if (previous?.toRef?.kind === span.fromRef?.kind && previous?.toRef?.refId === span.fromRef?.refId && piece) {
        piece.push(span);
      } else {
        pieces.push([span]);
      }
    }
    return pieces.length ? pieces : [[]];
  }

  function buildSnapshot(state, options = {}) {
    const schema = root.HSchema;
    // Geometry helpers may normalize collections lazily. Work on a detached model.
    const models = ['connectors', 'terminals', 'components', 'nodes', 'cables', 'wires', 'wireGroups', 'segments'];
    const design = schema.clone({
      ...Object.fromEntries(models.map(key => [key, array(state[key]).filter(Boolean)])),
      cutParams: state.cutParams
    });
    const parameters = root.HCutLength.paramsOf(design);
    const tasks = [];
    const wires = new Map(design.wires.filter(wire => wire.id != null).map(wire => [wire.id, wire]));
    const cables = new Map(design.cables.map(cable => [cable.id, cable]));
    const assignments = new Map();
    const byCable = new Map();
    const wireTasks = new Map();
    const usedConnectors = new Set();
    for (const wire of wires.values()) {
      const cable = cables.get(wire.cableId);
      if (!cable || !array(cable.conductors).some(conductor => conductor?.id === wire.conductorId)) continue;
      const key = JSON.stringify([cable.id, wire.conductorId]);
      assignments.set(key, (assignments.get(key) || 0) + 1);
      if (!byCable.has(cable.id)) byCable.set(cable.id, []);
      byCable.get(cable.id).push(wire);
    }

    const cableTasks = new Map();
    byCable.forEach((members, id) => {
      const cable = cables.get(id);
      if (array(cable.conductors).length < 2) return;
      const body = schema.cableBodyMeasurement(design, cable, members);
      const task = {
        id: 'cable:' + id, kind: 'cable', sourceId: id,
        label: text(cable.refDes || cable.id), partNumber: text(cable.partNumber),
        openEnded: !!cable.openEnded, dependsOn: [], issues: [],
        target: { cutMm: length(body.fixedMm) }, cableWireCount: members.length
      };
      cableTasks.set(id, task);
      tasks.push(task);
    });

    for (const wire of wires.values()) {
      const cut = root.HCutLength.forWire(design, wire, parameters);
      const a = endSnapshot(design, wire.endA);
      const b = endSnapshot(design, wire.endB);
      for (const end of [a, b]) if (end?.ref.kind === 'connector') usedConnectors.add(end.ref.refId);
      const color = schema.wireColor(design, wire);
      const body = cableTasks.get(wire.cableId);
      const issues = [];
      if (!a) issues.push('endA');
      if (!b) issues.push('endB');
      if (!a?.temporary && !b?.temporary && a && b &&
          JSON.stringify(a.ref) === JSON.stringify(b.ref)) issues.push('sameEnd');
      const count = assignments.get(JSON.stringify([wire.cableId, wire.conductorId]));
      if ((wire.cableId || wire.conductorId) && !count) issues.push('conductor');
      if (count > 1) issues.push('duplicateConductor');
      const task = {
        id: 'wire:' + wire.id, kind: 'wire', sourceId: wire.id,
        label: text(cut.label || wire.id), ends: [a, b],
        awg: text(wire.cableId || wire.conductorId
          ? array(cables.get(wire.cableId)?.conductors).find(conductor => conductor?.id === wire.conductorId)?.awg
          : cut.awg),
        color: color?.base ? { base: color.base, stripe: color.stripe || '' } : null,
        colorCode: color?.base ? text(cut.colorCode) : '',
        partNumber: text(wire.partNumber), markerText: text(cut.markerText),
        individualCover: wire.sleeveType && wire.sleeveType !== 'none' ? wire.sleeveType : '',
        dependsOn: body ? [body.id] : [],
        issues,
        target: {
          cutMm: body || issues.includes('conductor') ? null : length(cut.cutMm),
          stripAMm: length(cut.stripA), stripBMm: length(cut.stripB),
          stripAApplicable: root.HCutLength.wireStripInfo(design, wire, 'endA', parameters).applicable,
          stripBApplicable: root.HCutLength.wireStripInfo(design, wire, 'endB', parameters).applicable
        }
      };
      wireTasks.set(wire.id, task);
      tasks.push(task);
    }

    // Measure the length of the specified covering, never infer it from the wire cut length.
    for (const wire of wires.values()) {
      if (!wire.sleeveType || wire.sleeveType === 'none') continue;
      const member = wireTasks.get(wire.id);
      tasks.push({
        id: 'wire-cover:' + wire.id, kind: 'cover', sourceId: wire.id, label: member.label,
        sleeveType: wire.sleeveType, coveringScope: 'wire', partNumber: text(wire.sleevePartNumber),
        dependsOn: [member.id], memberIds: [member.id], issues: member.issues.slice(),
        target: { coverMm: length(wire.sleeveLengthMm) }, spans: []
      });
    }

    for (const group of design.wireGroups) {
      if (group.id == null || !group.sleeveType || group.sleeveType === 'none') continue;
      const memberIds = [...new Set(array(group.wireIds))];
      const memberTasks = memberIds.map(id => wireTasks.get(id)).filter(Boolean);
      const geometry = schema.groupCovering(design, group);
      const pieces = continuousCoverPieces(geometry.spans);
      const memberTaskIds = memberTasks.map(task => task.id);
      const missing = memberIds.length < 2 || memberTasks.length !== memberIds.length;
      pieces.forEach((piece, index) => {
        const coveredMm = piece.length
          ? piece.every(span => span.lengthMm != null) ? piece.reduce((sum, span) => sum + span.lengthMm, 0) : null
          : length(geometry.lengthMm);
        const label = text(group.refDes || group.id) + (pieces.length > 1 ? ' · ' + (index + 1) + '/' + pieces.length : '');
        tasks.push({
          id: index ? 'cover-piece:' + JSON.stringify([group.id, index + 1]) : 'cover:' + group.id,
          kind: 'cover', sourceId: group.id, label,
          sleeveType: group.sleeveType, coveringScope: 'group', partNumber: text(group.sleevePartNumber),
          dependsOn: memberTaskIds.slice(), memberIds: memberTaskIds, issues: missing ? ['members'] : [],
          target: { coverMm: coveredMm },
          spans: piece.map(span => ({
            from: locationLabel(design, span.fromRef),
            to: locationLabel(design, span.toRef)
          })),
          fanout: geometry.fanout ? locationLabel(design, geometry.fanout.sourceRef) : ''
        });
      });
    }
    const segmentKeys = new Map();
    for (const segment of design.segments) {
      const key = schema.segmentKey(segment);
      segmentKeys.set(key, (segmentKeys.get(key) || 0) + 1);
    }
    for (const segment of design.segments) {
      if (segment.id == null || !segment.sleeveType || segment.sleeveType === 'none') continue;
      const members = schema.wiresOnSegment(design, segment).map(wire => wireTasks.get(wire.id)).filter(Boolean);
      const from = locationLabel(design, segment.fromRef), to = locationLabel(design, segment.toRef);
      const key = schema.segmentKey(segment);
      const mm = length(segment.lengthMm);
      tasks.push({
        id: 'segment-cover:' + segment.id, kind: 'cover', sourceId: segment.id,
        label: text(segment.refDes || segment.id), sleeveType: segment.sleeveType, coveringScope: 'segment',
        partNumber: text(segment.sleevePartNumber), dependsOn: members.map(task => task.id), memberIds: members.map(task => task.id),
        issues: !from || !to || segmentKeys.get(key) !== 1 || !members.length ? ['segment'] : [],
        target: { coverMm: mm > 0 ? mm : null }, spans: [{ from, to }]
      });
    }

    const preloadIds = new Set(array(options.preloadCoverIds));
    const preparation = [];
    const tasksById = new Map(tasks.map(task => [task.id, task]));
    for (const cover of tasks.filter(task => task.kind === 'cover' && preloadIds.has(task.id))) {
      if (cover.issues.length || !cover.memberIds.length) continue;
      const members = cover.memberIds.map(id => tasksById.get(id));
      const preload = { ...cover, id: 'preload:' + cover.id, kind: 'preload',
        dependsOn: [...new Set(members.flatMap(task => task.dependsOn).filter(id => id.startsWith('cable:')))] };
      preparation.push(preload);
      members.forEach(task => task.dependsOn.push(preload.id));
    }
    const firstWire = tasks.findIndex(task => task.kind === 'wire');
    tasks.splice(firstWire === -1 ? tasks.length : firstWire, 0, ...preparation);

    if (options.requireMeasurements || object(options.tolerances)) {
      for (const task of tasks) {
        const fields = measurementFields(task).filter(key => task.target?.[key] != null);
        if (options.requireMeasurements) task.requiredMeasures = fields;
        const tolerances = fields.flatMap(key => {
          const delta = measurement(options.tolerances?.[key]);
          return delta == null ? [] : [[key, { min: Math.max(0, task.target[key] - delta), max: task.target[key] + delta }]];
        });
        if (tolerances.length) task.measurementLimits = Object.fromEntries(tolerances);
      }
    }

    return {
      tasks, connectors: design.connectors.filter(conn => usedConnectors.has(conn.id)).map(copyConnector),
      testPoints: array(state.electricalSettings?.drc?.testGroups).flatMap(test =>
        array(test?.groups).flatMap(group => array(group).map(ref => endSnapshot(design, ref)).filter(Boolean)))
    };
  }

  function auditRuns(state) {
    const records = array(state?.benchRuns);
    const counts = new Map();
    for (const item of records) counts.set(item?.id, (counts.get(item?.id) || 0) + 1);
    return records.map((run, index) => {
      const errors = new Set();
      const id = text(run?.id), serial = text(run?.serial);
      if (!object(run) || typeof run.id !== 'string' || !id || !serial || !object(run.project) || !text(run.project.revision) ||
          !object(run.snapshot) || !Array.isArray(run.snapshot.tasks) || !Array.isArray(run.progress) ||
          !Array.isArray(run.tests)) errors.add('recordShape');
      if (id && counts.get(run.id) > 1) errors.add('duplicateRun');

      const tasks = new Map();
      for (const task of array(run?.snapshot?.tasks)) {
        if (!object(task) || typeof task.id !== 'string' || !task.id ||
            tasks.has(task.id) || !['wire', 'cable', 'cover', 'preload'].includes(task.kind) ||
            !Array.isArray(task.dependsOn)) {
          errors.add('taskShape');
        } else tasks.set(task.id, task);
      }
      const reverse = new Map();
      const pending = new Map();
      const ready = [];
      for (const task of tasks.values()) {
        const dependsOn = new Set(task.dependsOn);
        pending.set(task.id, dependsOn.size);
        if (!dependsOn.size) ready.push(task.id);
        for (const id of dependsOn) {
          if (!reverse.has(id)) reverse.set(id, []);
          reverse.get(id).push(task.id);
        }
      }
      for (let i = 0; i < ready.length; i++) {
        for (const dependent of array(reverse.get(ready[i]))) {
          const count = pending.get(dependent) - 1;
          pending.set(dependent, count);
          if (count === 0) ready.push(dependent);
        }
      }
      if (ready.length !== tasks.size) errors.add('dependency');

      const events = new Map();
      for (const event of array(run?.progress)) {
        const status = event?.status;
        if (!object(event) || !text(event.id) || events.has(event.id) || !tasks.has(event.taskId) ||
            !['done', 'pending', 'measurement'].includes(status) ||
            (status === 'measurement' && (!object(event.actual) || events.get(event.completionId)?.status !== 'done' ||
              events.get(event.completionId)?.taskId !== event.taskId))) {
          errors.add('progress');
        } else events.set(event.id, event);
      }
      const testIds = new Set();
      const reportIds = new Set();
      for (const report of array(run?.reports)) {
        if (!object(report) || !text(report.id) || reportIds.has(report.id) || !Array.isArray(report.rows) ||
            !text(report.provider) || !text(report.reference)) errors.add('evidence');
        else if (report.rows.some(row => !object(row) || !['invalid', 'ambiguous', 'unmatched', 'observation', 'pending', 'matched'].includes(row.status) ||
          (row.status !== 'invalid' && (!Array.isArray(row.groupA) || !Array.isArray(row.groupB) ||
            !testResults.includes(row.result) || !['continuity', 'isolation'].includes(row.kind))) ||
          (row.status === 'matched' && (events.get(row.completionId)?.taskId !== row.taskId ||
            events.get(row.completionId)?.status !== 'done')))) errors.add('evidence');
        reportIds.add(report?.id);
      }
      for (const result of array(run?.tests)) {
        const event = events.get(result?.completionId);
        if (!object(result) || !text(result.id) || testIds.has(result.id) || tasks.get(result.taskId)?.kind !== 'wire' ||
            !testSources.includes(result.source) || !testResults.includes(result.result) ||
            event?.status !== 'done' || event.taskId !== result.taskId ||
            (result.reportId && !reportIds.has(result.reportId))) errors.add('evidence');
        testIds.add(result?.id);
      }
      return { index, id, serial, errors: [...errors], valid: errors.size === 0 };
    });
  }

  function runs(state) {
    return auditRuns(state).filter(item => item.valid).map(item => state.benchRuns[item.index]);
  }

  function getRun(state, id) {
    return runs(state).find(run => run.id === id) || null;
  }

  function designSignature(snapshot) {
    const body = JSON.stringify(snapshot);
    let signature = 14695981039346656037n;
    for (let i = 0; i < body.length; i++) {
      signature = BigInt.asUintN(64, (signature ^ BigInt(body.charCodeAt(i))) * 1099511628211n);
    }
    return 'WB-' + signature.toString(16).toUpperCase().padStart(16, '0');
  }

  function designId(run) {
    const saved = text(run?.project?.designId);
    if (saved) return saved;
    if (!object(run?.snapshot)) return '';
    if (!oldDesignIds.has(run.snapshot)) oldDesignIds.set(run.snapshot, designSignature(run.snapshot));
    return oldDesignIds.get(run.snapshot);
  }

  function preflight(state, options = {}) {
    const drawing = project(state);
    const base = buildSnapshot(state);
    const snapshot = options.preloadCoverIds?.length || options.requireMeasurements || Object.keys(options.tolerances || {}).length
      ? buildSnapshot(state, options) : base;
    drawing.designId = designSignature(base);
    const conflicting = runs(state).filter(run => run.project.designId && run.project.drawingNumber === drawing.drawingNumber &&
      serialKey(run.project.revision) === serialKey(drawing.revision) && designId(run) !== drawing.designId);
    const issues = snapshot.tasks.filter(task => task.issues.length).map(task => ({ id: task.id, label: task.label, issues: task.issues }));
    return { drawing, snapshot, issues, conflicting };
  }

  function createRun(state, rawSerial, options = {}) {
    if (!state || (state.benchRuns != null && !Array.isArray(state.benchRuns))) return fail('runs');
    const serial = text(rawSerial);
    if (!serial || serial.length > 64 || /[\x00-\x1f\x7f]/.test(serial)) return fail('serial');
    const { drawing, snapshot, issues } = preflight(state, options);
    if (!drawing.revision) return fail('revision');
    if (runs(state).some(run => !run.archivedAt &&
      serialKey(run.serial) === serialKey(serial) && serialKey(run.project.revision) === serialKey(drawing.revision))) return fail('duplicate');
    if (!snapshot.tasks.some(task => task.kind === 'wire')) return fail('empty');
    if (issues.length && !options.allowIncomplete) return { ...fail('preflight'), issues };
    const existingIds = new Set(array(state.benchRuns).filter(Boolean).map(run => run.id));
    let id;
    do { id = root.HSchema.nextId('bench'); } while (existingIds.has(id));
    const run = { id, serial, project: drawing, createdAt: dateAt(), snapshot, progress: [], tests: [] };
    (state.benchRuns ||= []).push(run);
    return { ok: true, run };
  }

  function archiveRun(state, id) {
    const run = getRun(state, id);
    if (!run || run.archivedAt) return fail('runs');
    run.archivedAt = dateAt();
    return { ok: true, run };
  }

  function completion(run, taskId) {
    const events = array(run?.progress);
    let revision = null;
    for (let i = events.length - 1; i >= 0; i--) {
      const event = events[i];
      if (event?.taskId !== taskId) continue;
      if (event.status === 'measurement') { if (!revision) revision = event; continue; }
      return event.status === 'done' && event.id
        ? revision?.completionId === event.id ? { ...event, actual: revision.actual, measuredAt: revision.at } : event
        : null;
    }
    return null;
  }

  function taskOf(run, id) {
    return array(run?.snapshot?.tasks).find(task => task && task.id === id) || null;
  }

  function resumeTask(run) {
    return array(run?.progress).findLast(event => taskOf(run, event?.taskId))?.taskId || '';
  }

  function blockers(run, task) {
    return array(task?.dependsOn).filter(id => !completion(run, id));
  }

  function measurementFields(task) {
    if (task?.kind === 'cover') return ['coverMm'];
    if (task?.kind === 'cable') return ['cutMm'];
    if (task?.kind !== 'wire') return [];
    return [...(!array(task.dependsOn).some(id => String(id).startsWith('cable:')) ? ['cutMm'] : []),
      ...(task.target?.stripAApplicable ? ['stripAMm'] : []), ...(task.target?.stripBApplicable ? ['stripBMm'] : [])];
  }

  function measureState(task, event) {
    const required = array(task?.requiredMeasures);
    const fields = measurementFields(task);
    const missing = required.filter(key => event?.actual?.[key] == null);
    const outside = fields.filter(key => {
      const value = event?.actual?.[key];
      const limits = task.measurementLimits?.[key];
      return value != null && limits && (value < limits.min || value > limits.max);
    });
    return { missing, outside, measuredCount: fields.filter(key => event?.actual?.[key] != null).length };
  }

  function actualMeasurements(task, values) {
    const actual = Object.fromEntries(measurementFields(task).map(key => [key, measurement(values?.[key])]));
    return Object.entries(actual).some(([key, value]) => value === undefined ||
      (value === 0 && (key === 'cutMm' || key === 'coverMm'))) ? null : actual;
  }

  function recordMeasurements(state, runId, taskId, values) {
    const run = getRun(state, runId);
    const task = taskOf(run, taskId);
    const done = completion(run, taskId);
    if (!task || !done || run.archivedAt) return fail('task');
    const actual = actualMeasurements(task, values);
    if (!actual) return fail('measurement');
    if (JSON.stringify(actual) === JSON.stringify(done.actual)) return fail('unchanged');
    const event = { id: root.HSchema.nextId('bench_measure'), taskId,
      completionId: done.id, status: 'measurement', actual, at: dateAt() };
    run.progress.push(event);
    return { ok: true, event };
  }

  function setTaskStatus(state, runId, taskId, status, values = {}) {
    const run = getRun(state, runId);
    const task = taskOf(run, taskId);
    if (!task || run.archivedAt || !['done', 'pending'].includes(status) || !Array.isArray(run.progress)) return fail('task');
    const complete = completion(run, taskId);
    if ((status === 'done') === !!complete) return fail('unchanged');
    if (status === 'done' && array(task.issues).length) return fail('taskIssues');
    if (status === 'done' && blockers(run, task).length) return fail('dependencies');
    const dependents = run.snapshot.tasks.filter(item => item && array(item.dependsOn).includes(taskId) && completion(run, item.id));
    if (status === 'pending' && dependents.length) return { ...fail('dependents'), dependents: dependents.map(item => item.id) };
    const at = dateAt();
    const event = { id: root.HSchema.nextId('bench_step'), taskId, status, at };
    if (status === 'done') {
      const actual = actualMeasurements(task, values);
      if (!actual) return fail('measurement');
      event.actual = actual;
    }
    run.progress.push(event);
    return { ok: true, event };
  }

  function reopenChain(state, runId, taskId) {
    const run = getRun(state, runId);
    if (!run || run.archivedAt || !completion(run, taskId)) return fail('task');
    const affected = new Set([taskId]);
    const followers = new Map();
    for (const task of run.snapshot.tasks) {
      for (const id of task.dependsOn) {
        if (!followers.has(id)) followers.set(id, []);
        followers.get(id).push(task.id);
      }
    }
    for (const id of affected) {
      for (const child of array(followers.get(id))) affected.add(child);
    }
    const reopens = [...affected].filter(id => completion(run, id)).reverse();
    const at = dateAt();
    for (const id of reopens) run.progress.push({
      id: root.HSchema.nextId('bench_step'), taskId: id, status: 'pending', at
    });
    return { ok: true, reopened: reopens };
  }

  function recordTest(state, runId, taskId, fields) {
    const run = getRun(state, runId);
    const task = taskOf(run, taskId);
    if (!run || run.archivedAt || !Array.isArray(run.tests) || task?.kind !== 'wire' || !fields) return fail('test');
    const done = completion(run, taskId);
    if (!done?.id) return fail('testPending');
    const { source, result } = fields;
    if (!testSources.includes(source) || !testResults.includes(result)) return fail('test');
    const provider = source === 'external' ? text(fields.provider).slice(0, 120) : '';
    const evidence = text(fields.evidence).slice(0, 1024);
    if (source === 'external' && (!provider || !evidence)) return fail('evidence');
    const resistanceOhm = measurement(fields.resistanceOhm);
    const limitOhm = measurement(fields.limitOhm);
    if (resistanceOhm === undefined || limitOhm === undefined) return fail('measurement');
    const record = {
      id: root.HSchema.nextId('bench_test'), taskId, completionId: done.id,
      source, provider, evidence, result, resistanceOhm, limitOhm,
      criterion: text(fields.criterion).slice(0, 200), operator: text(fields.operator).slice(0, 120), at: dateAt()
    };
    run.tests.push(record);
    return { ok: true, record };
  }

  function pairKey(a, b) {
    return JSON.stringify([serialKey(a), serialKey(b)].sort());
  }

  function readReport(source) {
    const raw = typeof source === 'string' ? (source.length <= 2000000 ? JSON.parse(source.replace(/^\uFEFF/, '')) : null) : source;
    if (!object(raw) || raw.format !== evidenceFormat || !text(raw.serial) || !text(raw.drawing) || !text(raw.revision) ||
        !text(raw.provider) || !text(raw.reference) || !Array.isArray(raw.rows) || !raw.rows.length || raw.rows.length > 2000) return null;
    if ([raw.drawing, raw.revision, raw.provider, raw.reference].some(value => typeof value !== 'string' || value.trim().length > 300)) return null;
    return raw;
  }

  function planTestReport(state, runId, source) {
    const run = getRun(state, runId);
    if (!run || run.archivedAt) return fail('reportRun');
    let raw;
    try { raw = readReport(source); } catch (error) { return fail('reportFormat'); }
    if (!raw) return fail('reportFormat');
    const identity = [
      ['serial', run.serial], ['drawing', run.project.drawingNumber || run.project.name], ['revision', run.project.revision],
      ['designId', designId(run)]
    ];
    for (const [key, value] of identity) {
      if (key === 'designId' && !text(raw[key])) continue;
      if (serialKey(raw[key]) !== serialKey(value)) return { ...fail('reportIdentity'), field: key, expected: value };
    }
    if (!text(raw.designId) && runs(state).some(item => item !== run &&
        serialKey(item.serial) === serialKey(run.serial) &&
        serialKey(item.project.revision) === serialKey(run.project.revision) && designId(item) !== designId(run))) {
      return { ...fail('reportIdentity'), field: 'designId', expected: designId(run) };
    }
    const provider = text(raw.provider).slice(0, 120);
    const duplicate = array(run.reports).some(item =>
      serialKey(item.provider) === serialKey(provider) && serialKey(item.reference) === serialKey(raw.reference));
    if (duplicate) return fail('reportDuplicate');

    const knownEnds = new Map();
    const plannedPairs = new Map();
    function registerEnd(end) {
      if (!end?.label || !end.ref) return;
      const label = serialKey(end.label);
      if (!knownEnds.has(label)) knownEnds.set(label, new Map());
      const key = JSON.stringify([end.ref.kind, end.ref.refId, end.ref.pinId ?? '']);
      knownEnds.get(label).set(key, end.label);
    }
    array(run.snapshot.testPoints).forEach(registerEnd);
    for (const task of run.snapshot.tasks) {
      if (task.kind !== 'wire') continue;
      const ends = array(task.ends);
      ends.forEach(registerEnd);
      if (ends.every(end => end?.label) && ends.length === 2) {
        const key = pairKey(ends[0].label, ends[1].label);
        if (!plannedPairs.has(key)) plannedPairs.set(key, []);
        plannedPairs.get(key).push(task);
      }
    }
    const results = raw.rows.map((row, index) => {
      const invalid = { index, status: 'invalid' };
      if (!object(row) || !testResults.includes(row.result)) return invalid;
      const kind = row.kind ?? 'continuity';
      const fault = row.fault ?? '';
      if (!['continuity', 'isolation'].includes(kind) || !['', 'open', 'short'].includes(fault) ||
          (fault && (row.result !== 'fail' || kind !== 'continuity'))) return invalid;
      const left = kind === 'isolation' ? row.groupA : [row.from];
      const right = kind === 'isolation' ? row.groupB : [row.to];
      if (!Array.isArray(left) || !Array.isArray(right) || !left.length || !right.length ||
          left.length + right.length > 160) return invalid;
      const labels = left.concat(right);
      if (labels.some(label => typeof label !== 'string' || !text(label) || label.length > 200) ||
          new Set(labels.map(serialKey)).size !== labels.length) return invalid;
      const resistanceOhm = measurement(row.resistanceOhm), limitOhm = measurement(row.limitOhm);
      if (resistanceOhm === undefined || limitOhm === undefined) return invalid;
      const normalized = {
        index, kind, fault, result: row.result, resistanceOhm, limitOhm,
        groupA: left.map(text), groupB: right.map(text), note: text(row.note).slice(0, 500),
        operator: text(row.operator).slice(0, 120), criterion: text(row.criterion).slice(0, 200),
        order: Number.isSafeInteger(row.order) && row.order > 0 ? row.order : null
      };
      if (labels.some(label => (knownEnds.get(serialKey(label))?.size ?? 0) > 1)) {
        return { ...normalized, status: 'ambiguous' };
      }
      if (labels.some(label => !knownEnds.has(serialKey(label)))) return { ...normalized, status: 'unmatched' };
      if (kind === 'isolation' || fault === 'short') return { ...normalized, status: 'observation' };
      const tasks = plannedPairs.get(pairKey(left[0], right[0])) || [];
      if (tasks.length > 1) return { ...normalized, status: 'ambiguous' };
      if (!tasks.length) return { ...normalized, status: 'unmatched' };
      const task = tasks[0], event = completion(run, task.id);
      return { ...normalized, taskId: task.id, ...(event ? { status: 'matched', completionId: event.id } : { status: 'pending' }) };
    });
    const sequence = results.every(row => row.order != null) && new Set(results.map(row => row.order)).size === results.length;
    return { ok: true, provider, reference: text(raw.reference),
      rows: results, sequence, accepted: results.filter(row => ['matched', 'observation'].includes(row.status)).length };
  }

  function applyTestReport(state, runId, source, preview) {
    const next = planTestReport(state, runId, source);
    if (!next.ok) return next;
    if (!preview || JSON.stringify(preview) !== JSON.stringify(next)) return fail('reportStale');
    if (!next.accepted) return fail('reportNone');
    const run = getRun(state, runId);
    const report = {
      id: root.HSchema.nextId('bench_report'), provider: next.provider, reference: next.reference,
      sequence: next.sequence, rows: next.rows, at: dateAt()
    };
    const linked = report.rows.filter(row => row.status === 'matched').map(row => ({
      id: root.HSchema.nextId('bench_test'), taskId: row.taskId, completionId: row.completionId,
      source: 'external', provider: report.provider, evidence: report.reference + (row.note ? ' · ' + row.note : ''),
      reportId: report.id, result: row.result, resistanceOhm: row.resistanceOhm, limitOhm: row.limitOhm,
      operator: row.operator, criterion: row.criterion, at: report.at
    }));
    (run.reports ||= []).push(report);
    run.tests.push(...linked);
    return { ok: true, report, linked };
  }

  function evidenceRows(run) {
    const results = [];
    const tasks = array(run?.snapshot?.tasks).filter(task => task.kind === 'wire');
    for (const task of tasks) {
      const records = array(run.tests).filter(item => item.taskId === task.id);
      const endNames = array(task.ends).map(end => end?.label || '');
      if (!records.length || records.every(record => record.completionId !== completion(run, task.id)?.id)) {
        results.push({ task: task.label, from: endNames[0], to: endNames[1], kind: 'continuity', source: '', result: 'unmeasured' });
      }
      for (const record of records) results.push({ ...record, task: task.label, from: endNames[0], to: endNames[1],
        kind: 'continuity', stale: record.completionId !== completion(run, task.id)?.id });
    }
    for (const report of array(run?.reports)) {
      for (const row of report.rows) {
        if (row.status === 'matched' || row.status === 'invalid') continue;
        results.push({ ...row, task: '', from: row.groupA.join(' / '), to: row.groupB.join(' / '),
          source: 'external', provider: report.provider, evidence: report.reference, at: report.at, unbound: row.status !== 'observation' });
      }
    }
    return results;
  }

  root.HBench = {
    buildSnapshot, project, preflight, auditRuns, runs, getRun, designId, createRun, archiveRun, completion, blockers, resumeTask,
    measurementFields, measureState, recordMeasurements, setTaskStatus, reopenChain, recordTest, testSources, testResults,
    evidenceFormat, planTestReport, applyTestReport, evidenceRows,
    faceTags, faceAttributes
  };
})(window);
