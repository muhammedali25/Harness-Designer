const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const file = require('../app/src/renderer/core/project-file');

const directory = path.resolve(__dirname, '../app/src/renderer');
const browser = {};
browser.window = browser;
vm.createContext(browser);
for (const name of ['data/colors.js', 'core/schema.js', 'core/migrate.js', 'data/inserts.js',
  'render/face.js', 'core/cutlength.js', 'core/bench.js', 'ui/bench.js']) {
  vm.runInContext(fs.readFileSync(path.join(directory, name), 'utf8'), browser, { filename: name });
}

const { HSchema: S, HBench: B, HMigrate, HFace } = browser;
let passed = 0;
function test(name, run) {
  run();
  passed++;
  console.log('  ✓ ' + name);
}
function project(revision = 'A') {
  const state = S.createEmpty();
  state.meta.projectName = 'Sentetik tezgâh';
  state.meta.drawingNumber = 'QA-DRAWING';
  state.meta.revision = revision;
  return state;
}
function connector(state, size = 5, refDes = 'J1') {
  return S.addConnector(state, { refDes, faceLayout: 'circular', pinCount: size });
}
function ref(conn, index) {
  return { kind: 'connector', refId: conn.id, pinId: S.signalPins(conn)[index].id };
}
function term(terminal) {
  return { kind: 'terminal', refId: terminal.id };
}
function wire(state, a, b, options = {}) {
  return S.addWire(state, { endA: a, endB: b, lengthMm: 200, awg: '22', color: 'RD', ...options });
}
function design() {
  const state = project();
  const a = connector(state), b = connector(state, 5, 'J2');
  const lead = wire(state, ref(a, 1), ref(b, 0), { stripLengthAMm: 3.5, stripLengthBMm: 4.25 });
  return { state, a, b, lead };
}
function start(state, serial = 'QA-001', options) {
  const result = B.createRun(state, serial, options);
  assert.equal(result.ok, true, result.error);
  return result.run;
}
function task(run, id) {
  const step = run.snapshot.tasks.find(item => item.id === id);
  assert.ok(step, id);
  return step;
}
function done(state, run, id, values = {}) {
  const result = B.setTaskStatus(state, run.id, id, 'done', values);
  assert.equal(result.ok, true, result.error);
  return result.event;
}
function reopen(state, run, id) {
  return B.setTaskStatus(state, run.id, id, 'pending');
}
function openFile(state) {
  return file.prepare(file.parse(file.stringify(state)), HMigrate.migrate);
}

test('revision and serial are required; equivalent serial clashes never overwrite a run', () => {
  const { state } = design();
  state.meta.revision = '—';
  assert.equal(B.createRun(state, '001').error, 'revision');
  state.meta.revision = 'B';
  assert.equal(B.createRun(state, '').error, 'serial');
  assert.equal(B.createRun(state, 'invalid\u0000name').error, 'serial');
  const a = start(state, 'SN-００１');
  assert.equal(B.createRun(state, '  sn-001  ').error, 'duplicate');
  assert.equal(state.benchRuns.length, 1);
  assert.equal(a.serial, 'SN-００１');
  state.meta.revision = 'C';
  const later = start(state, 'SN-001');
  assert.notEqual(later.id, a.id);
  assert.equal(later.project.revision, 'C');
});

test('frozen wire instructions preserve ends, preparation targets and BOM isolation', () => {
  const { state, a, b, lead } = design();
  state.bom = [{ id: 'bom-lock', qty: 1, partNumber: 'SYNTH-01', locked: true }];
  const original = JSON.stringify({ ...state, benchRuns: undefined });
  const run = start(state);
  assert.equal(JSON.stringify({ ...state, benchRuns: undefined }), original);
  const wireId = 'wire:' + lead.id;
  const step = task(run, wireId);
  assert.equal(step.ends[0].ref.pinId, ref(a, 1).pinId);
  assert.equal(step.ends[1].ref.pinId, ref(b, 0).pinId);
  assert.equal(step.target.stripAMm, 3.5);
  assert.equal(step.target.stripBMm, 4.25);
  assert.equal(step.target.cutMm, browser.HCutLength.forWire(state, lead).cutMm);
  assert.equal(step.awg, '22');
  assert.equal(step.colorCode, 'RD');
  const snapshot = JSON.stringify(run.snapshot);
  lead.lengthMm = 902;
  lead.endB = ref(b, 4);
  S.signalPins(a)[1].num = 'CHANGED';
  state.connectors = [a];
  done(state, run, wireId, { cutMm: 249, stripAMm: 3.5, stripBMm: 4.1 });
  assert.equal(JSON.stringify(run.snapshot), snapshot);
  assert.equal(state.wires[0].lengthMm, 902);
  assert.equal(state.bom[0].qty, 1);
});

function findSvg(node, predicate) {
  if (!Array.isArray(node)) return undefined;
  if (predicate(node)) return node;
  for (const child of node[2] || []) {
    const result = findSvg(child, predicate);
    if (result) return result;
  }
}
function shape(node, pinId) {
  const pin = findSvg(node, item => item[0] === 'g' && item[1]['data-pin'] === pinId);
  assert.ok(pin, pinId);
  return findSvg(pin, item => item[1].class?.startsWith('fc-contact'));
}

test('both views freeze mirrored pin geometry and keep stable IDs after renderer/library changes', () => {
  const { state, a } = design();
  const positions = HFace.editablePinPositions(a);
  positions[1].x += 80;
  assert.equal(HFace.applyPinPositions(a, positions), true);
  const run = start(state);
  const record = run.snapshot.connectors.find(item => item.id === a.id);
  const pinId = ref(a, 1).pinId;
  const frozenFront = shape(record.views.mating, pinId);
  const frozenRear = shape(record.views.rear, pinId);
  const frontX = Number(frozenFront[1].cx), rearX = Number(frozenRear[1].cx);
  assert.ok(Math.abs(frontX) > 10);
  assert.equal(rearX, -frontX);
  assert.equal(frozenFront[1].cy, frozenRear[1].cy);
  const serialized = JSON.stringify(record);
  const render = HFace.buildSvg;
  HFace.buildSvg = () => { throw Error('current catalog changed'); };
  try {
    state.connectors = [];
    assert.equal(JSON.stringify(B.getRun(state, run.id).snapshot.connectors[0]), serialized);
  } finally {
    HFace.buildSvg = render;
  }
  const attrs = Object.fromEntries(B.faceAttributes({
    d: 'M 0 0 L 50 5', class: 'fc-cav', onclick: 'run()', href: 'https://example.invalid', style: 'fill:red'
  }));
  assert.equal(attrs.d, 'M 0 0 L 50 5');
  assert.equal(Object.keys(attrs).length, 2);
});

test('each supported face layout retains both physical endpoint and shell marker geometry', () => {
  for (const layout of HFace.LAYOUTS) {
    const state = project();
    const a = S.addConnector(state, { faceLayout: layout.id, pinCount: 1 });
    const end = S.addTerminal(state, { type: 'ring' });
    wire(state, ref(a, 0), term(end));
    const saved = start(state).snapshot.connectors[0];
    for (const view of ['mating', 'rear']) {
      assert.ok(shape(saved.views[view], ref(a, 0).pinId), layout.id + ' / ' + view);
      assert.ok(findSvg(saved.views[view], item => item[1]['data-pin'] === S.shellPin(a).id), layout.id + ' shell ' + view);
    }
  }
});

test('incomplete targets stay explicitly unknown and unusable wire ends cannot be completed', () => {
  const { state, a, lead } = design();
  lead.lengthMm = null;
  lead.endB = null;
  assert.equal(B.createRun(state, 'QA-001').error, 'preflight');
  assert.deepEqual(Array.from(state.benchRuns), []);
  const run = start(state, 'QA-001', { allowIncomplete: true });
  const taskId = 'wire:' + lead.id;
  assert.equal(task(run, taskId).target.cutMm, null);
  assert.equal(task(run, taskId).ends[1], null);
  assert.equal(B.setTaskStatus(state, run.id, taskId, 'done').error, 'taskIssues');
  const t = S.addTerminal(state, { type: 'loose' });
  t.temporaryCableEnd = true;
  lead.endB = term(t);
  const second = start(state, 'QA-002');
  const event = done(state, second, taskId);
  assert.equal(event.actual.cutMm, null);
  assert.equal(event.actual.stripAMm, null);
  assert.equal(Object.hasOwn(event.actual, 'stripBMm'), false);
  assert.equal(task(second, taskId).ends[1].temporary, true);
  assert.equal(task(run, taskId).ends[0].ref.refId, a.id);
});

test('multi-conductor bodies are prepared once before individual wire installation', () => {
  const { state, a, b, lead } = design();
  const cable = S.addCable(state, { type: 'ribbon', conductorCount: 2 });
  cable.lengthMm = 310;
  cable.openEnded = true;
  lead.cableId = cable.id;
  lead.conductorId = cable.conductors[0].id;
  const other = wire(state, ref(a, 2), ref(b, 2), { cableId: cable.id, conductorId: cable.conductors[1].id });
  const run = start(state);
  const body = task(run, 'cable:' + cable.id);
  assert.equal(run.snapshot.tasks.filter(item => item.kind === 'cable').length, 1);
  assert.equal(body.target.cutMm, 310);
  const aWire = task(run, 'wire:' + lead.id);
  const bWire = task(run, 'wire:' + other.id);
  assert.equal(aWire.dependsOn[0], body.id);
  assert.equal(bWire.dependsOn[0], body.id);
  assert.ok(!B.measurementFields(aWire).includes('cutMm'));
  assert.equal(B.setTaskStatus(state, run.id, aWire.id, 'done').error, 'dependencies');
  done(state, run, body.id, { cutMm: 309 });
  done(state, run, bWire.id, { stripAMm: 3 });
  assert.equal(reopen(state, run, body.id).error, 'dependents');
});

function covers() {
  const state = project();
  const a = connector(state, 6);
  const branch = S.addNode(state, { type: 'breakout', refDes: 'BP1' });
  const source = { kind: 'connector', refId: a.id };
  const split = { kind: 'node', refId: branch.id };
  const leads = Array.from({ length: 5 }, (_, i) => {
    const t = S.addTerminal(state, { type: 'ring' });
    return wire(state, ref(a, i), term(t), { route: [branch.id] });
  });
  const unrelated = wire(state, ref(a, 5), term(S.addTerminal(state, { type: 'ring' })));
  const group = S.addWireGroup(state, { type: 'bundle', wireIds: leads.map(item => item.id), sleeveType: 'heatshrink' });
  const segment = S.addSegment(state, { fromRef: source, toRef: split, lengthMm: 120, sleeveType: 'braid' });
  return { state, group, segment, leads, unrelated };
}

test('five-wire split harness yields one group covering and one measured segment covering', () => {
  const { state, group, segment, leads, unrelated } = covers();
  const run = start(state);
  const groupStep = task(run, 'cover:' + group.id), segStep = task(run, 'segment-cover:' + segment.id);
  assert.equal(run.snapshot.tasks.filter(item => item.kind === 'cover').length, 2);
  assert.equal(groupStep.dependsOn.length, 5);
  assert.equal(segStep.dependsOn.length, 5);
  assert.equal(segStep.target.coverMm, 120);
  assert.equal(segStep.spans[0].from, 'J1');
  assert.equal(segStep.spans[0].to, 'BP1');
  assert.ok(!groupStep.dependsOn.includes('wire:' + unrelated.id));
  assert.equal(B.setTaskStatus(state, run.id, groupStep.id, 'done').error, 'dependencies');
  for (const lead of leads) done(state, run, 'wire:' + lead.id);
  done(state, run, groupStep.id);
  done(state, run, segStep.id, { coverMm: 121 });
  assert.equal(B.completion(run, groupStep.id).actual.coverMm, null);
  assert.equal(B.completion(run, segStep.id).actual.coverMm, 121);
  assert.equal(reopen(state, run, 'wire:' + leads[0].id).error, 'dependents');
  assert.ok(reopen(state, run, groupStep.id).ok);
  assert.equal(reopen(state, run, 'wire:' + leads[0].id).error, 'dependents');
  assert.ok(reopen(state, run, segStep.id).ok);
  assert.ok(reopen(state, run, 'wire:' + leads[0].id).ok);
  assert.equal(B.completion(run, 'wire:' + leads[0].id), null);
});

test('lost group references survive as blocked work rather than a reduced requirement', () => {
  const { state, group, segment } = covers();
  group.wireIds.push('missing-wire');
  const duplicate = S.addSegment(state, { fromRef: segment.fromRef, toRef: segment.toRef, lengthMm: 120 });
  assert.ok(duplicate);
  assert.equal(B.createRun(state, 'QA-001').error, 'preflight');
  const run = start(state, 'QA-001', { allowIncomplete: true });
  assert.equal(task(run, 'cover:' + group.id).issues[0], 'members');
  assert.equal(task(run, 'segment-cover:' + segment.id).issues[0], 'segment');
  assert.equal(B.setTaskStatus(state, run.id, 'cover:' + group.id, 'done').error, 'taskIssues');
});

test('manual and external continuity evidence is tracked per completion and survives rework', () => {
  const { state, lead } = design();
  const run = start(state);
  const id = 'wire:' + lead.id;
  assert.equal(B.recordTest(state, run.id, id, { source: 'manual', result: 'pass' }).error, 'testPending');
  const first = done(state, run, id, { cutMm: 201 });
  assert.equal(B.recordTest(state, run.id, id, { source: 'external', result: 'pass' }).error, 'evidence');
  const manual = B.recordTest(state, run.id, id, { source: 'manual', result: 'fail', resistanceOhm: '0' });
  const external = B.recordTest(state, run.id, id, { source: 'external', result: 'pass',
    provider: 'Synthetic provider', evidence: 'QA record 123', resistanceOhm: 0.12 });
  assert.equal(manual.record.resistanceOhm, 0);
  assert.equal(manual.record.provider, '');
  assert.equal(external.record.provider, 'Synthetic provider');
  assert.equal(external.record.completionId, first.id);
  const reopened = reopen(state, run, id);
  assert.equal(reopened.ok, true);
  const second = done(state, run, id);
  assert.notEqual(second.id, first.id);
  assert.equal(run.tests[0].completionId, first.id);
  assert.equal(run.tests.length, 2);
});

test('bad measurements and repeated actions leave the history unchanged', () => {
  const { state, lead } = design();
  const run = start(state);
  const id = 'wire:' + lead.id;
  for (const input of [-2, Infinity, true, 'oops']) {
    assert.equal(B.setTaskStatus(state, run.id, id, 'done', { cutMm: input }).error, 'measurement');
  }
  assert.equal(B.setTaskStatus(state, run.id, id, 'done', { cutMm: 0 }).error, 'measurement');
  assert.equal(run.progress.length, 0);
  assert.equal(reopen(state, run, id).error, 'unchanged');
  done(state, run, id, { cutMm: 150, stripAMm: 0 });
  assert.equal(B.setTaskStatus(state, run.id, id, 'done', {}).error, 'unchanged');
  assert.equal(run.progress.length, 1);
});

test('partial work resumes after native save/reopen with independent serial histories', () => {
  const { state, leads, segment } = covers();
  const first = start(state, 'S-01');
  const second = start(state, 'S-02');
  const id = 'wire:' + leads[0].id;
  const event = done(state, first, id, { cutMm: 203, stripAMm: 4 });
  assert.equal(B.completion(second, id), null);
  const reopened = openFile(state);
  const continued = B.getRun(reopened, first.id);
  assert.equal(B.completion(continued, id).id, event.id);
  assert.equal(B.completion(continued, id).actual.cutMm, 203);
  assert.equal(B.completion(B.getRun(reopened, second.id), id), null);
  assert.equal(B.blockers(continued, task(continued, 'segment-cover:' + segment.id)).length, 4);
  for (const member of leads.slice(1)) done(reopened, continued, 'wire:' + member.id);
  done(reopened, continued, 'segment-cover:' + segment.id);
  assert.equal(B.completion(continued, 'segment-cover:' + segment.id).actual.coverMm, null);
});

test('a legacy project opens with no bench records and remains intact when a run is added', () => {
  const old = { schemaVersion: 1, meta: { projectName: 'Eski çizim', revision: 'A' },
    connectors: [], wires: [], looseEnds: [] };
  const state = file.prepare(old, HMigrate.migrate);
  assert.equal(B.runs(state).length, 0);
  assert.equal(B.createRun(state, 'S-01').error, 'empty');
  const a = connector(state), b = connector(state, 5, 'J2');
  wire(state, ref(a, 0), ref(b, 0));
  start(state);
  assert.equal(openFile(state).wires.length, 1);
  assert.equal(openFile(state).benchRuns.length, 1);
});

test('invalid evidence and duplicate serial identities are quarantined without changing the drawing', () => {
  const { state, lead } = design();
  const one = start(state, 'QA-001');
  const duplicate = start(state, 'QA-002');
  const orphan = start(state, 'QA-003');
  const valid = start(state, 'QA-004');
  const id = 'wire:' + lead.id;
  done(state, orphan, id);
  const result = B.recordTest(state, orphan.id, id, { source: 'manual', result: 'pass' });
  result.record.completionId = 'nonexistent';
  duplicate.id = one.id;
  const loaded = openFile(state);
  assert.equal(loaded.wires.length, 1);
  assert.equal(loaded.benchRuns.length, 4);
  assert.ok(B.auditRuns(loaded).slice(0, 2).every(item => item.errors.includes('duplicateRun')));
  assert.ok(B.auditRuns(loaded)[2].errors.includes('evidence'));
  assert.deepEqual(Array.from(B.runs(loaded), item => item.id), [valid.id]);
  assert.equal(B.getRun(loaded, one.id), null);
});

test('an optional preload comes first and measured status is independent of completion', () => {
  const { state, group, leads } = covers();
  const firstId = 'wire:' + leads[0].id;
  const groupId = 'cover:' + group.id;
  const run = start(state, 'QA-001', { preloadCoverIds: [groupId], requireMeasurements: true,
    tolerances: { stripAMm: '0,25' } });
  const preloadId = 'preload:' + groupId, lead = task(run, firstId);
  assert.equal(task(run, preloadId).kind, 'preload');
  assert.ok(lead.dependsOn.includes(preloadId));
  assert.equal(B.setTaskStatus(state, run.id, firstId, 'done').error, 'dependencies');
  done(state, run, preloadId);
  const complete = done(state, run, firstId);
  assert.ok(B.measureState(lead, complete).missing.includes('stripAMm'));
  const result = B.recordMeasurements(state, run.id, firstId, { stripAMm: '7,00' });
  assert.ok(result.ok);
  assert.equal(B.completion(run, firstId).id, complete.id);
  assert.equal(B.completion(run, firstId).actual.stripAMm, 7);
  assert.ok(B.measureState(lead, B.completion(run, firstId)).outside.includes('stripAMm'));
  assert.ok(B.reopenChain(state, run.id, preloadId).ok);
  assert.equal(B.completion(run, preloadId), null);
  assert.equal(B.completion(run, firstId), null);
});

test('disconnected common spans are two cut operations and an individual cover is independent', () => {
  const state = project();
  const from = connector(state, 2);
  const to = connector(state, 2, 'J2');
  const nodes = ['BP1', 'BP2', 'BP3', 'BP4'].map(refDes => S.addNode(state, { refDes, type: 'breakout' }));
  const point = (item, kind) => ({ kind, refId: item.id });
  S.addSegment(state, { fromRef: point(from, 'connector'), toRef: point(nodes[0], 'node'), lengthMm: 100 });
  S.addSegment(state, { fromRef: point(nodes[3], 'node'), toRef: point(to, 'connector'), lengthMm: 60 });
  const reds = [0, 1].map(index => wire(state, ref(from, index), ref(to, index), {
    route: [nodes[0].id, nodes[index + 1].id, nodes[3].id], sleeveType: index === 0 ? 'braid' : 'none'
  }));
  const group = S.addWireGroup(state, { type: 'bundle', wireIds: reds.map(item => item.id), sleeveType: 'heatshrink' });
  const run = start(state);
  const groupTasks = run.snapshot.tasks.filter(item => item.sourceId === group.id);
  assert.deepEqual(Array.from(groupTasks, item => item.target.coverMm), [100, 60]);
  const individual = task(run, 'wire-cover:' + reds[0].id);
  assert.equal(individual.coveringScope, 'wire');
  assert.equal(individual.target.coverMm, null);
});

test('different design content under one revision is shown as a new design and archival releases a serial', () => {
  const { state, lead } = design();
  const original = start(state, 'QA-001');
  assert.equal(B.preflight(state).conflicting.length, 0);
  lead.stripLengthAMm = 20;
  assert.equal(B.preflight(state).conflicting.length, 1);
  assert.ok(B.archiveRun(state, original.id).ok);
  const replacement = start(state, 'QA-001');
  assert.notEqual(B.designId(original), B.designId(replacement));
  assert.equal(B.getRun(state, original.id).snapshot.tasks[0].target.stripAMm, 3.5);
  assert.equal(B.getRun(state, replacement.id).snapshot.tasks[0].target.stripAMm, 20);
});

function newReport(run) {
  return { format: B.evidenceFormat, serial: run.serial, drawing: run.project.drawingNumber,
    revision: run.project.revision, designId: B.designId(run), provider: 'Sentetik cihaz', reference: 'QA-REPORT-1', rows: [] };
}

test('report import rejects the wrong serial, stale completion and duplicate evidence', () => {
  const { state, lead } = design();
  const run = start(state);
  const id = 'wire:' + lead.id;
  const [from, to] = task(run, id).ends.map(end => end.label);
  const report = newReport(run);
  report.rows.push({ from, to, result: 'fail', fault: 'open', limitOhm: '0,25', order: 3 });
  const wrong = B.planTestReport(state, run.id, { ...report, serial: 'OTHER' });
  assert.equal(wrong.error, 'reportIdentity');
  assert.equal(wrong.field, 'serial');
  const pending = B.planTestReport(state, run.id, report);
  assert.equal(pending.rows[0].status, 'pending');
  assert.equal(B.applyTestReport(state, run.id, report, pending).error, 'reportNone');
  const first = done(state, run, id);
  const old = B.planTestReport(state, run.id, report);
  assert.equal(old.rows[0].completionId, first.id);
  assert.ok(reopen(state, run, id).ok);
  const current = done(state, run, id);
  assert.equal(B.applyTestReport(state, run.id, report, old).error, 'reportStale');
  const fresh = B.planTestReport(state, run.id, report);
  const valid = B.applyTestReport(state, run.id, report, fresh);
  assert.ok(valid.ok);
  assert.equal(valid.linked[0].completionId, current.id);
  assert.equal(valid.linked[0].limitOhm, 0.25);
  assert.equal(B.planTestReport(state, run.id, report).error, 'reportDuplicate');
  const reopened = B.getRun(openFile(state), run.id);
  assert.ok(reopened);
  assert.equal(reopened.reports[0].rows[0].fault, 'open');
  assert.equal(reopened.reports[0].sequence, true);
});

test('isolation and unexpected continuity remain observations for the serial and never mark unrelated steps passed', () => {
  const { state, a, b, lead } = design();
  const second = wire(state, ref(a, 3), ref(b, 3));
  state.electricalSettings = { drc: { testGroups: [{ groups: [[ref(b, 4)], [ref(a, 3)]] }] } };
  const run = start(state);
  const id = 'wire:' + lead.id, secondId = 'wire:' + second.id;
  const [firstEnd, secondEnd] = task(run, id).ends.map(end => end.label);
  const target = task(run, secondId).ends[0].label;
  const spare = S.endpointInfo(state, ref(b, 4)).short;
  done(state, run, id);
  const report = newReport(run);
  report.rows.push(
    { from: firstEnd, to: target, result: 'fail', fault: 'short', resistanceOhm: 0.12, order: 1 },
    { kind: 'isolation', groupA: [spare], groupB: [secondEnd], result: 'pass', resistanceOhm: 100, order: 2 },
    { from: firstEnd, to: 'UNKNOWN', result: 'inconclusive', order: 3 },
    { from: firstEnd, to: secondEnd, result: 'not-verified', order: 4 }
  );
  const preview = B.planTestReport(state, run.id, report);
  assert.deepEqual(Array.from(preview.rows, row => row.status), ['observation', 'observation', 'unmatched', 'invalid']);
  assert.equal(preview.sequence, false);
  const saved = B.applyTestReport(state, run.id, report, preview);
  assert.ok(saved.ok);
  assert.equal(saved.linked.length, 0);
  assert.equal(run.tests.length, 0);
  assert.equal(B.completion(run, secondId), null);
  const evidence = B.evidenceRows(run);
  assert.equal(evidence.filter(row => row.result === 'unmeasured').length, 2);
  assert.equal(evidence.find(row => row.kind === 'isolation').source, 'external');
});

test('CSV and printable markup retain manual / device / unmeasured statuses and escape project text', () => {
  const { state, a, b, lead } = design();
  const other = wire(state, ref(a, 4), ref(b, 4));
  const run = start(state);
  const id = 'wire:' + lead.id;
  const [from, to] = task(run, id).ends.map(end => end.label);
  done(state, run, id);
  B.recordTest(state, run.id, id, { source: 'manual', result: 'inconclusive',
    evidence: '=1+1', operator: 'QA <sample>', limitOhm: '0,25' });
  const report = newReport(run);
  report.rows.push({ from, to, result: 'pass', resistanceOhm: 0.1, limitOhm: 0.25, order: 1 });
  const preview = B.planTestReport(state, run.id, report);
  assert.ok(B.applyTestReport(state, run.id, report, preview).ok);
  assert.equal(B.completion(run, 'wire:' + other.id), null);
  const csv = browser.HBenchUi.toEvidenceCsv(run);
  const html = browser.HBenchUi.toEvidenceHtml(run);
  for (const caption of ['Manuel gözlem', 'Harici kayıt', 'Ölçülmedi', 'Belirsiz', 'QA-REPORT-1']) {
    assert.ok(csv.includes(caption), caption);
    assert.ok(html.includes(caption), caption);
  }
  assert.ok(csv.includes("'=1+1"));
  assert.ok(html.includes('QA &lt;sample&gt;'));
  assert.ok(!html.includes('QA <sample>'));
});

test('Workbench UI opens the requested serial step and resumes the last recorded operation', () => {
  const { state, a, b, lead } = design();
  const other = wire(state, ref(a, 4), ref(b, 4));
  const one = start(state, 'QA-FIRST'), two = start(state, 'QA-SECOND');
  const otherId = 'wire:' + other.id;
  done(state, two, otherId, { cutMm: 215 });
  const container = fakeElement('main');
  let focused = null;
  function fakeElement(name) {
    const attributes = new Map();
    const node = {
      tagName: name.toUpperCase(), localName: name, children: [], dataset: {}, style: { setProperty() {} },
      get lastChild() { return this.children.at(-1); },
      classList: { add() {}, toggle() {} }, append(...items) { this.children.push(...items); },
      replaceChildren(...items) { this.children = items; },
      addEventListener() {},
      setAttribute(key, value) { attributes.set(key, String(value)); },
      getAttribute(key) { return attributes.get(key) ?? null; },
      focus() { focused = this; }, scrollIntoView() {},
      querySelectorAll(selector) {
        const found = [];
        const walk = element => {
          if (!element?.children) return;
          const key = selector.slice(1, -1);
          const dataName = key.replace(/^data-/, '').replace(/-([a-z])/g, (_, ch) => ch.toUpperCase());
          if (selector.startsWith('[data-') && (element.getAttribute(key) != null ||
              Object.hasOwn(element.dataset, dataName))) found.push(element);
          element.children.forEach(walk);
        };
        this.children.forEach(walk);
        return found;
      },
      querySelector(selector) { return this.querySelectorAll(selector)[0] || null; }
    };
    return node;
  }
  browser.document = { createElement: fakeElement, createElementNS: (_, name) => fakeElement(name), createTextNode: text => ({ text }) };
  try {
    const UI = browser.HBenchUi;
    UI.init({ container, getState: () => state });
    UI.render();
    assert.equal(container.querySelector('[data-bench-run]').value, two.id);
    assert.equal(container.querySelectorAll('[data-bench-task]').find(item => item.getAttribute('aria-current') === 'step').dataset.benchTask, otherId);
    assert.equal(UI.openTask(one.id, 'wire:' + lead.id), true);
    assert.equal(container.querySelector('[data-bench-run]').value, one.id);
    assert.equal(focused.dataset.benchTask, 'wire:' + lead.id);
    assert.equal(UI.openTask('missing', otherId), false);
    assert.equal(container.querySelector('[data-bench-run]').value, one.id);
  } finally {
    delete browser.document;
  }
});

console.log('✅ ' + passed + ' workbench tests passed');
