/* Connection Trace keeps route geometry, recorded lengths, and cut math distinct. */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');

const renderer = path.resolve(__dirname, '../app/src/renderer');
const context = vm.createContext({ console });
context.window = context;
[
  'data/colors.js', 'data/contacts.js', 'core/schema.js', 'core/numbering.js',
  'render/symbols.js', 'render/face.js', 'data/library.js',
  'core/cutlength.js', 'core/connection-trace.js', 'render/assembly.js'
].forEach((file) => vm.runInContext(fs.readFileSync(path.join(renderer, file), 'utf8'), context, { filename: file }));

const { HSchema, HConnectionTrace, HAssembly, HCutLength } = context;

function fixture() {
  const state = HSchema.createEmpty();
  const j1 = HSchema.addConnector(state, { refDes: 'J1', pinCount: 2 });
  const j2 = HSchema.addConnector(state, { refDes: 'J2', pinCount: 2 });
  const node = HSchema.addNode(state, { refDes: 'BP1', type: 'breakout' });
  const a = { kind: 'connector', refId: j1.id, pinId: HSchema.signalPins(j1)[0].id };
  const b = { kind: 'connector', refId: j2.id, pinId: HSchema.signalPins(j2)[0].id };
  const mid = { kind: 'node', refId: node.id };
  const wire = HSchema.addWire(state, {
    endA: a, endB: b, route: [node.id], lengthMode: 'segment', lengthMm: 999
  });
  const inspect = () => HConnectionTrace.inspect(state, wire.id);
  const lengths = () => [
    HSchema.addSegment(state, { fromRef: a, toRef: mid, lengthMm: 143.2 }),
    HSchema.addSegment(state, { fromRef: mid, toRef: b, lengthMm: 200.5 })
  ];
  return { state, a, b, mid, wire, inspect, lengths };
}

test('orders the recorded steps from End A and reuses the production cut calculation', () => {
  const { state, a, b, mid, wire, inspect, lengths } = fixture();
  lengths();
  state.cutParams.serviceLoopMm = 12;
  const trace = inspect();
  assert.equal(trace.endA, 'J1-1');
  assert.equal(trace.endB, 'J2-1');
  assert.equal(trace.steps.map((step) => step.key).join(','), [
    HSchema.segmentPairKey(a, mid), HSchema.segmentPairKey(mid, b)
  ].join(','));
  assert.equal(trace.steps.map((step) => step.from + '>' + step.to).join(','), 'J1>BP1,BP1>J2');
  assert.equal(trace.steps.map((step) => step.lengthMm).join(','), '143.2,200.5');
  assert.equal(trace.mode, 'segment');
  assert.equal(trace.routeMm, 343.7);
  assert.equal(trace.cutMm, HCutLength.forWire(state, wire).cutMm);
  assert.equal(trace.cutMm, trace.routeMm + trace.endAMm + trace.endBMm + trace.serviceMm);
  assert.equal(wire.lengthMm, 999);
});

test('marks only genuine drawn segments, including cycle-closing paths and fragmented curves', () => {
  const { state, a, b, wire, inspect, lengths } = fixture();
  lengths();
  HSchema.addWire(state, { endA: a, endB: b, lengthMm: 300 });
  const svg = HAssembly.build(state, { trace: true }).svg;
  assert.ok(!HAssembly.build(state).svg.includes('data-segment-key='));
  const paths = [...svg.matchAll(/<path[^>]+data-segment-key="([^"]+)"[^>]*>/g)];
  assert.deepEqual(new Set(paths.map((tag) => tag[1])), new Set([
    ...inspect().steps.map((step) => step.key),
    HSchema.segmentPairKey(wire.endA, wire.endB)
  ]));
  assert.ok(paths.some((tag) => tag[0].includes('data-ret="1"')));
  assert.ok(paths.some((tag) => tag[1] === HSchema.segmentPairKey(a, b)));
  assert.ok(paths.length > new Set(paths.map((tag) => tag[1])).size);
  assert.ok(paths.every((tag) => !tag[0].includes('data-stub=') && !tag[0].includes('as-bundle-fill')));
  assert.ok([...svg.matchAll(/<path[^>]+data-stub="1"[^>]*>/g)].length > 0);
});

test('tracing carries a physical start key for every screen SVG fragment in both directions', () => {
  const { state, wire, inspect, lengths } = fixture();
  lengths();
  const svg = HAssembly.build(state, { trace: true }).svg;
  const fragments = [...svg.matchAll(/data-segment-key="([^"]+)" data-segment-from="([^"]+)"/g)];
  const forward = inspect().steps;
  for (const step of forward) {
    const starts = fragments.filter((fragment) => fragment[1] === step.key).map((fragment) => fragment[2]);
    assert.ok(starts.length);
    assert.ok(starts.every((start) => start === starts[0] && step.key.split('|').includes(start)));
  }
  HSchema.swapWireEnds(wire);
  const backward = inspect().steps;
  assert.equal(backward[0].key, forward[1].key);
  assert.equal(backward[0].from, 'J2');
  assert.notEqual(backward[0].fromKey, forward[1].fromKey);
  assert.ok(!HAssembly.build(state).svg.includes('data-segment-from='));
});

test('a legacy wire without route/segment fields stays a read-only manual wire', () => {
  const { state, wire, inspect } = fixture();
  delete state.segments;
  delete wire.route;
  delete wire.lengthMode;
  const original = JSON.stringify(state);
  const trace = inspect();
  assert.equal(trace.mode, 'manual');
  assert.equal(trace.routeMm, 999);
  assert.equal(trace.steps.length, 1);
  assert.equal(trace.steps[0].lengthMm, null);
  assert.equal(trace.steps[0].lengthSource, 'absent');
  assert.equal(JSON.stringify(state), original);
});

test('a manual whole-wire length stays distinct from the actual length of each step', () => {
  const { wire, inspect, lengths } = fixture();
  const [first, second] = lengths();
  second.lengthMm = 0;
  wire.lengthMode = 'manual';
  const trace = inspect();
  assert.equal(trace.routeMm, 999);
  assert.equal(trace.steps[0].lengthMm, first.lengthMm);
  assert.equal(trace.steps[1].lengthMm, null);
  assert.equal(trace.steps[1].lengthSource, 'segment');
});

test('missing part lengths in segment mode never reuse the cached wire length', () => {
  const { inspect, lengths } = fixture();
  const [, second] = lengths();
  second.lengthMm = 0;
  const trace = inspect();
  assert.equal(trace.routeMm, null);
  assert.equal(trace.cutMm, null);
  assert.ok(trace.issues.includes('segment-length-missing'));
  assert.equal(trace.steps[1].lengthMm, null);
});

test('a dangling route point cannot masquerade as a short direct route', () => {
  const { wire, inspect } = fixture();
  wire.route.push('missing-node');
  const trace = inspect();
  assert.equal(trace.topologyValid, false);
  assert.equal(trace.steps.length, 0);
  assert.equal(trace.routeMm, null);
  assert.equal(trace.cutMm, null);
  assert.ok(trace.issues.includes('invalid-route'));
});

test('a dangling endpoint pin prevents drawing a verified trace', () => {
  const { wire, inspect } = fixture();
  wire.endA.pinId = 'missing-pin';
  const trace = inspect();
  assert.equal(trace.topologyValid, false);
  assert.equal(trace.steps.length, 0);
  assert.ok(trace.issues.includes('invalid-endpoint'));
});

test('multiple length records for one segment are surfaced as ambiguous', () => {
  const { state, inspect, lengths } = fixture();
  const [first] = lengths();
  state.segments.push({ ...first, id: 'second-record', lengthMm: 80 });
  const trace = inspect();
  assert.equal(trace.steps[0].lengthSource, 'duplicate');
  assert.equal(trace.steps[0].lengthMm, null);
  assert.equal(trace.routeMm, null);
  assert.equal(trace.cutMm, null);
});

test('a known fixed cable cut length stays independent of incomplete segment measurements', () => {
  const { state, wire, inspect } = fixture();
  state.cables.push({ id: 'stock-cable', openEnded: true, lengthMm: 120.5, conductors: [{id:'stock-core'}] });
  wire.cableId = 'stock-cable';
  wire.conductorId = 'stock-core';
  const trace = inspect();
  assert.equal(trace.mode, 'fixed');
  assert.equal(trace.routeMm, null);
  assert.equal(trace.cutMm, 120.5);
  assert.equal(trace.serviceMm, null);
  assert.equal(trace.steps[0].lengthMm, null);
  assert.equal(trace.issues.length, 0);
});

test('an internal pin-to-pin wire has no external segments but retains its cut length', () => {
  const { state, a, wire, inspect } = fixture();
  const j1 = HSchema.findConnector(state, a.refId);
  wire.endB = { ...a, pinId: HSchema.signalPins(j1)[1].id };
  wire.route = [];
  wire.lengthMode = 'manual';
  const trace = inspect();
  assert.equal(trace.topologyValid, true);
  assert.equal(trace.steps.length, 0);
  assert.equal(trace.endB, 'J1-2');
  assert.equal(trace.cutMm, HCutLength.forWire(state, wire).cutMm);
});

test('unknown wire selection returns no trace', () => {
  assert.equal(HConnectionTrace.inspect(HSchema.createEmpty(), 'deleted'), null);
});

