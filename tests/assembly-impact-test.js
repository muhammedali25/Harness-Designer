const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const runtime = vm.createContext({ console });
runtime.window = runtime;
const renderer = path.join(__dirname, '..', 'app', 'src', 'renderer');
for (const file of [
  'core/version.js', 'data/colors.js', 'data/contacts.js', 'core/schema.js',
  'core/numbering.js', 'render/symbols.js', 'data/library.js', 'data/wirespec.js',
  'data/teststd.js', 'core/cutlength.js', 'core/derive.js', 'core/migrate.js',
  'core/project-file.js', 'core/assembly-impact.js'
]) {
  vm.runInContext(fs.readFileSync(path.join(renderer, file), 'utf8'), runtime, { filename: file });
}
const { HSchema: S, HCutLength: C, HDerive: D, HAssemblyImpact: A, HProjectFile: P, HMigrate: M } = runtime;
const snapshot = value => JSON.stringify(value);
const ref = (entity, kind = 'connector') => ({ kind, refId: entity.id });
const pin = (connector, i) => ({ ...ref(connector), pinId: connector.pins[i].id });
const delta = row => row.deltaMm;
const coverKey = group => 'sleeve-group:' + group.id + ':' + group.sleeveType;

function fixture(count = 5) {
  const state = S.createEmpty();
  const left = S.addConnector(state, { pinCount: count });
  const right = S.addConnector(state, { pinCount: count });
  for (const connector of [left, right]) {
    connector.breakoutMm = 10;
    connector.stripLengthMm = 5;
  }
  const segment = S.addSegment(state, { fromRef: ref(left), toRef: ref(right), lengthMm: 300 });
  const wires = Array.from({ length: count }, (_, i) => {
    const wire = S.addWire(state, { endA: pin(left, i), endB: pin(right, i), awg: '22', lengthMm: 300 });
    wire.lengthMode = 'segment';
    return wire;
  });
  const group = count > 1 ? S.addWireGroup(state, {
    type: 'bundle', wireIds: wires.map(wire => wire.id), sleeveType: 'braid'
  }) : null;
  D.syncAll(state);
  return { state, left, right, segment, wires, group };
}

function plan(model, lengthMm) {
  return A.preview(model.state, { segmentId: model.segment.id, lengthMm });
}

test('five wires share one physical covering and standalone material reflects each conductor', () => {
  const model = fixture();
  const { state, segment, wires, group } = model;
  const before = snapshot(state);
  const p = plan(model, '360,0');
  assert.equal(p.ok, true, snapshot(p.errors));
  assert.equal(p.changed, true);
  assert.equal(snapshot(state), before);
  assert.deepEqual(Array.from(p.wires, wire => [wire.status, wire.beforeRouteMm, wire.afterRouteMm]), Array(5).fill(['derived', 300, 360]));
  assert.deepEqual(Array.from(p.wires, wire => [wire.beforeCutMm, wire.afterCutMm, wire.deltaCutMm]), Array(5).fill([330, 390, 60]));
  assert.deepEqual(Array.from(Object.values(p.wires[0].breakdown)), [360, 15, 15, 0, 390]);
  assert.deepEqual(Array.from(p.wires[0].stripMm), [5, 5]);
  assert.deepEqual(Array.from(p.covers, cover => [cover.id, cover.beforeMm, cover.afterMm]), [[group.id, 300, 360]]);
  assert.deepEqual(Array.from(p.bom, delta).sort((a, b) => a - b), [60, 300]);
  const body = state.bom.find(row => row.autoKey === coverKey(group));
  const wiring = state.bom.find(row => row.autoKey?.startsWith('wire:'));
  const electrical = snapshot(state.testPlan);
  const endpoints = snapshot(wires.map(wire => [wire.endA, wire.endB]));
  const wireIds = wires.map(wire => wire.id);
  const response = A.apply(state, p);
  assert.equal(response.ok, true, snapshot(response.errors));
  assert.equal(response.changed, true);
  assert.equal(state.segments[0], segment);
  assert.equal(segment.lengthMm, 360);
  assert.equal(body.qty, 360);
  assert.equal(wiring.qty, 1800);
  assert.equal(state.wires[0], wires[0]);
  assert.equal(wires[0].lengthMm, 360);
  assert.equal(p.continuityUnchanged, true);
  assert.equal(snapshot(state.testPlan), electrical);
  assert.equal(snapshot(wires.map(wire => [wire.endA, wire.endB])), endpoints);
  assert.deepEqual(Array.from(state.wires, wire => wire.id), wireIds);
  assert.equal(A.apply(state, p).errors[0].code, 'stale-preview');
  const reloaded = P.read(P.stringify(state), M.migrate).state;
  assert.equal(reloaded.segments[0].lengthMm, 360);
  assert.equal(reloaded.bom.find(row => row.autoKey === coverKey(group)).qty, 360);
  assert.equal(C.analyze(reloaded).summary.totalCutMm, 1950);
});

test('manual lengths and quantities survive; incomplete routes remain separately unresolved', () => {
  const model = fixture();
  const { state, wires, segment, group } = model;
  wires[0].lengthMode = 'manual';
  wires[0].lengthMm = 511;
  const extra = S.addNode(state, { type: 'breakout' });
  const extraSeg = S.addSegment(state, { fromRef: ref(model.right), toRef: ref(extra, 'node'), lengthMm: 0 });
  const unfinished = S.addWire(state, {
    endA: pin(model.left, 0), endB: ref(extra, 'node'), route: [model.right.id], lengthMm: 740
  });
  unfinished.lengthMode = 'segment';
  D.syncBom(state);
  const locked = state.bom.find(row => row.autoKey === coverKey(group));
  locked.locked = true;
  locked.qty = 289;
  const manual = { id: 'manual', item: 'Custom', qty: 7, auto: false, note: 'retained' };
  state.bom.push(manual);
  const lockedBefore = snapshot(locked);
  const manualBefore = snapshot(manual);
  const p = plan(model, 410);
  const m = p.wires.find(row => row.wireId === wires[0].id);
  const unknown = p.wires.find(row => row.wireId === unfinished.id);
  assert.equal(m.status, 'manual');
  assert.equal(m.beforeCutMm, m.afterCutMm);
  assert.equal(m.afterRouteMm, 511);
  assert.equal(m.afterPhysicalMm, 410);
  assert.equal(unknown.status, 'unresolved');
  assert.equal(unknown.afterStatus, 'missing-length');
  assert.equal(unknown.afterRouteMm, null);
  assert.equal(unknown.afterCutMm, null);
  assert.equal(p.covers[0].bomLocked, true);
  assert.equal(p.covers[0].afterMm, 410);
  assert.equal(p.covers[0].bomAfterMm, 289);
  assert.equal(A.apply(state, p).ok, true);
  assert.equal(wires[0].lengthMm, 511);
  assert.equal(unfinished.lengthMm, 740);
  assert.equal(extraSeg.lengthMm, 0);
  assert.equal(segment.lengthMm, 410);
  assert.equal(snapshot(locked), lockedBefore);
  assert.equal(snapshot(manual), manualBefore);
});

test('zero clears measured production values while an existing fallback cache survives', () => {
  const model = fixture();
  const p = plan(model, 0);
  assert.equal(p.segments[0].afterMm, null);
  assert.equal(p.wires[0].afterCutMm, null);
  assert.equal(p.covers[0].afterMm, null);
  assert.equal(A.apply(model.state, p).ok, true);
  assert.equal(model.segment.lengthMm, 0);
  assert.equal(model.wires[0].lengthMm, 300);
  assert.equal(S.effectiveWireLength(model.state, model.wires[0]), null);
  assert.equal(model.state.bom.find(row => row.autoKey === coverKey(model.group)).qty, '');
});

test('explicit measurement removal survives unrelated bench and project-title edits', () => {
  const model = fixture();
  const { state, segment } = model;
  const proposal = A.preview(state, { segmentId: segment.id, removeMeasurement: true });
  assert.equal(proposal.segments[0].afterMm, null);
  state.benchRuns.push({ serial: 'WIREx visibility test' });
  state.meta.name = 'Different title';
  assert.equal(A.apply(state, proposal).ok, true);
  assert.equal(segment.lengthMm, 0);
});

test('multiple segments are planned in one transaction and stale inputs reject all changes', () => {
  const model = fixture(1);
  const { state, segment, wires, left, right } = model;
  const move = S.addNode(state, { type: 'breakout' });
  segment.toRef = ref(move, 'node');
  const tail = S.addSegment(state, { fromRef: ref(right), toRef: ref(move, 'node'), lengthMm: 90 });
  wires[0].route = [move.id];
  D.syncBom(state);
  const proposal = { segments: [{ segmentId: segment.id, lengthMm: 400 }, { segmentId: tail.id, lengthMm: 110 }] };
  let p = A.preview(state, proposal);
  assert.equal(p.wires.length, 1);
  assert.equal(p.wires[0].beforeRouteMm, 390);
  assert.equal(p.wires[0].afterRouteMm, 510);
  right.breakoutMm = 24;
  const before = snapshot(state);
  assert.equal(A.apply(state, p).errors[0].code, 'stale-preview');
  assert.equal(snapshot(state), before);
  p = A.preview(state, proposal);
  assert.equal(A.apply(state, p).ok, true);
  assert.equal(segment.lengthMm, 400);
  assert.equal(tail.lengthMm, 110);
  assert.equal(wires[0].lengthMm, 510);
});

test('foreign, modified and frozen-copy previews cannot patch the project', () => {
  const model = fixture();
  const foreign = fixture();
  let p = plan(model, 350);
  assert.equal(A.apply(foreign.state, p).errors[0].code, 'stale-preview');
  p.wires[0].afterCutMm = 1;
  assert.equal(A.apply(model.state, p).errors[0].code, 'stale-preview');
  p = plan(model, 350);
  assert.equal(A.apply(model.state, { ...p }).errors[0].code, 'stale-preview');
  Object.freeze(model.wires[1]);
  const before = snapshot(model.state);
  assert.equal(A.apply(model.state, p).errors[0].code, 'apply-failed');
  assert.equal(snapshot(model.state), before);
});

test('invalid/duplicate length records fail before writes; a layout-only move may occur', () => {
  const model = fixture();
  const { state, segment } = model;
  assert.equal(plan(model, 'three').errors[0].code, 'invalid-length');
  assert.equal(plan(model, -500).errors[0].code, 'invalid-length');
  assert.equal(plan(model, Infinity).errors[0].code, 'invalid-length');
  assert.equal(A.preview(state, { segmentId: 'deleted', lengthMm: 10 }).errors[0].code, 'segment-not-found');
  const dup = S.addSegment(state, { fromRef: segment.toRef, toRef: segment.fromRef, lengthMm: 300 });
  assert.equal(plan(model, 350).errors[0].code, 'duplicate-segment');
  state.segments = state.segments.filter(row => row !== dup);
  const p = plan(model, 350);
  state.assemblyLayout = { positions: { 'connector:fiction': { x: 900, y: 800 } } };
  assert.equal(A.apply(state, p).ok, true);
  assert.equal(segment.lengthMm, 350);
  const noChange = plan(model, '350');
  assert.equal(noChange.ok, true);
  assert.equal(noChange.changed, false);
  assert.equal(A.apply(state, noChange).changed, false);
});

test('fixed multicore cuts are one body, with member preparation kept out of cut jobs', () => {
  const model = fixture(2);
  const { state, wires } = model;
  const body = S.addCable(state, { type: 'twisted-pair' });
  body.lengthMm = 640;
  wires.forEach((wire, i) => {
    wire.cableId = body.id;
    wire.conductorId = body.conductors[i].id;
  });
  D.syncAll(state);
  let p = plan(model, 390);
  assert.equal(p.bodies.length, 1);
  const fixed = p.bodies[0];
  assert.equal(fixed.beforeCutMm, 640);
  assert.equal(fixed.afterCutMm, 640);
  assert.equal(fixed.afterPurchaseMm, 640);
  assert.equal(fixed.afterRouteMm, 390);
  assert.ok(p.wires.every(wire => !wire.cutJob && wire.status === 'fixed-cut'));
  assert.equal(A.apply(state, p).ok, true);
  assert.equal(body.lengthMm, 640);
  assert.equal(C.analyze(state).summary.bodyCutMm, 640);
  assert.ok(plan(model, 700).warnings.some(warning => warning.code === 'cable-body-shorter-than-route'));
  body.lengthMm = 0;
  D.syncBom(state);
  p = plan(model, 430);
  assert.equal(p.bodies[0].afterCutMm, null);
  assert.equal(p.bodies[0].afterPurchaseMm, 430);
  assert.ok(p.warnings.some(warning => warning.code === 'cable-body-cut-undeclared'));
  assert.equal(A.apply(state, p).ok, true);
  assert.equal(body.lengthMm, 0);
  assert.equal(state.bom.find(row => row.autoKey?.startsWith('cable:')).qty, 430);
});

test('bad pins and stale conductor ownership are reported without manufacturing cut estimates', () => {
  const model = fixture(2);
  const { state, wires } = model;
  wires[0].endA.pinId = 'removed-pin';
  wires[1].cableId = 'removed-body';
  wires[1].conductorId = 'removed-conductor';
  const p = plan(model, 380);
  assert.equal(p.wires[0].afterCutMm, null);
  assert.equal(p.wires[1].afterCutMm, null);
  assert.ok(p.warnings.some(warning => warning.code === 'invalid-endpoint'));
  assert.ok(p.warnings.some(warning => warning.code === 'invalid-cable-body'));
  assert.equal(A.apply(state, p).ok, true);
  assert.equal(model.segment.lengthMm, 380);
  assert.equal(wires[0].lengthMm, 300);
  assert.equal(wires[1].lengthMm, 300);
});

test('an interrupted write restores segment, cache and BOM values', () => {
  const model = fixture();
  const original = model.wires[1];
  model.state.wires[1] = new Proxy(original, {
    set(target, key, value) {
      if (key === 'lengthMm' && value !== target.lengthMm) throw new Error('blocked write');
      return Reflect.set(target, key, value);
    }
  });
  const p = plan(model, 350);
  const before = snapshot(model.state);
  assert.equal(A.apply(model.state, p).errors[0].code, 'apply-failed');
  assert.equal(snapshot(model.state), before);
});
