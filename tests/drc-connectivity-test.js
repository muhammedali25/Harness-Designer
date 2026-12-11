const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const projectFile = require('../app/src/renderer/core/project-file');

const renderer = path.resolve(__dirname, '../app/src/renderer');
const scope = {};
scope.window = scope;
vm.createContext(scope);
for (const file of [
  'data/colors.js', 'core/schema.js', 'core/wirerules.js', 'data/inserts.js', 'core/migrate.js',
  'core/drc-connectivity.js', 'core/drc.js'
]) {
  vm.runInContext(fs.readFileSync(path.join(renderer, file), 'utf8'), scope, { filename: file });
}

const { HSchema, HDrc, HDrcConnectivity } = scope;
const evidence = { source: 'Synthetic drawing or process document', revision: '01', confirmed: true };
let passed = 0;
function test(name, run) {
  run();
  passed++;
  console.log('  ✓ ' + name);
}
function connector(state, refDes, gender = 'pin') {
  return HSchema.addConnector(state, { refDes, pinCount: 2, gender });
}
function pin(part, index) {
  return { kind: 'connector', refId: part.id, pinId: HSchema.signalPins(part)[index].id };
}
function sh(part) {
  return { kind: 'connector', refId: part.id, pinId: HSchema.shellPin(part).id };
}
function terminal(part) {
  return { kind: 'terminal', refId: part.id };
}
function wire(state, endA, endB, options = {}) {
  return HSchema.addWire(state, { endA, endB, lengthMm: 100, ...options });
}
function nets(state, points, flags = {}) {
  if (!state.meta.revision) state.meta.revision = 'QA-REV';
  const expectedNetlist = { ...evidence, projectRevision: state.meta.revision,
    nets: points.map(([id, ...members]) => ({ id, points: members })), ...flags };
  return { expectedNetlist };
}
function check(rule, state, requirements, lang = 'en') {
  const before = JSON.stringify(state);
  const result = HDrcConnectivity.check(rule, state, { requirements, lang });
  assert.equal(JSON.stringify(state), before, rule + ' changed project state');
  return result;
}

test('controlled empty ends and unassigned spare conductors are valid', () => {
  const state = HSchema.createEmpty();
  const a = connector(state, 'J1');
  const cable = HSchema.addCable(state, { conductorCount: 2 });
  const draft = wire(state, pin(a, 0), null, { cableId: cable.id, conductorId: cable.conductors[0].id });
  const report = check('conductor-ownership', state);
  assert.equal(report.evaluated, 1);
  assert.equal(report.unevaluated, 0);
  assert.equal(report.findings.length, 0);
  assert.equal(draft.endB, null);
});

test('conductor ownership catches duplicates, wrong cable, broken route and deleted group members', () => {
  const state = HSchema.createEmpty();
  const a = connector(state, 'J1'), b = connector(state, 'J2');
  const cable = HSchema.addCable(state, { conductorCount: 2 });
  const otherCable = HSchema.addCable(state, { conductorCount: 2 });
  const connection = { cableId: cable.id, conductorId: cable.conductors[0].id };
  const first = wire(state, pin(a, 0), pin(b, 0), connection);
  wire(state, pin(a, 1), pin(b, 1), connection);
  const wrong = wire(state, pin(a, 0), pin(b, 0), { cableId: otherCable.id, conductorId: cable.conductors[1].id });
  wrong.endB.pinId = 'missing-pin';
  wrong.route = ['removed-breakout'];
  const group = HSchema.addWireGroup(state, { type: 'bundle', wireIds: [first.id, 'removed-wire'] });
  const findings = check('conductor-ownership', state).findings;
  assert.equal(findings.length, 3);
  assert.ok(findings.some(f => f.key.startsWith('duplicate:') && f.entity.refId === first.id));
  assert.ok(findings.some(f => f.key === 'wire:' + wrong.id && /another cable.*invalid end reference.*route point/.test(f.message)));
  assert.ok(findings.some(f => f.key === 'group:' + group.id && /removed-wire/.test(f.message)));
});

test('physical conductors with the same legacy local ID in distinct cables stay independent', () => {
  const state = HSchema.createEmpty();
  const a = connector(state, 'J1'), b = connector(state, 'J2');
  for (const index of [0, 1]) {
    const cable = HSchema.addCable(state, { conductorCount: 1 });
    cable.conductors[0].id = '1';
    wire(state, pin(a, index), pin(b, index), { cableId: cable.id, conductorId: '1' });
  }
  assert.equal(check('conductor-ownership', state).findings.length, 0);
});

test('confirmed expected list ignores mirrored drawing positions and keeps shell and signal separate', () => {
  const state = HSchema.createEmpty();
  state.meta.revision = 'R1';
  const a = connector(state, 'J1'), b = connector(state, 'J2');
  b.faceView = 'rear';
  a.pins[0].num = 'A';
  b.pins[0].num = 'A';
  wire(state, pin(a, 0), pin(b, 0));
  wire(state, sh(a), sh(b));
  const requirements = nets(state, [['SIG', pin(a, 0), pin(b, 0)], ['SH', sh(a), sh(b)], ['NC', pin(a, 1)]], { complete: true });
  const good = check('expected-netlist', state, requirements);
  assert.equal(good.evaluated, 3);
  assert.equal(good.findings.length, 0);
  wire(state, pin(a, 0), sh(b));
  const shorts = check('expected-netlist', state, requirements);
  assert.equal(shorts.findings.length, 1);
  assert.match(shorts.findings[0].key, /^short:/);
  const oldKey = shorts.findings[0].key;
  state.wires.reverse();
  assert.equal(check('expected-netlist', state, requirements, 'tr').findings[0].key, oldKey);
});

test('expected list detects missing continuity and the wrong pin inside its declared complete scope', () => {
  const state = HSchema.createEmpty();
  state.meta.revision = 'R2';
  const a = connector(state, 'J1'), b = connector(state, 'J2');
  wire(state, pin(a, 0), pin(b, 1));
  let report = check('expected-netlist', state, nets(state, [['A', pin(a, 0), pin(b, 0)]], { complete: true }));
  assert.equal(report.findings.length, 2);
  assert.ok(report.findings.some(f => f.key === 'open:A' && f.entity.pinId === pin(b, 0).pinId));
  assert.ok(report.findings.some(f => f.key.startsWith('unexpected:') && f.entity.pinId === pin(b, 1).pinId));
  report = check('expected-netlist', state, nets(state, [['A', pin(a, 0), pin(b, 0)]]));
  assert.equal(report.findings.length, 1, 'partial scope does not declare an unlisted point incompatible');
});

test('complete scope reports a whole unlisted net and a declared singleton stays isolated', () => {
  const state = HSchema.createEmpty();
  const a = connector(state, 'J1'), b = connector(state, 'J2');
  wire(state, pin(a, 0), pin(b, 0));
  const requirements = nets(state, [['NC', pin(a, 1)]], { complete: true });
  const result = check('expected-netlist', state, requirements);
  assert.equal(result.findings.length, 1);
  assert.match(result.findings[0].key, /^unexpected:/);
  wire(state, pin(a, 1), pin(b, 1));
  const isolated = check('expected-netlist', state, nets(state, [['NC', pin(a, 1)]]));
  assert.equal(isolated.findings.length, 1);
  assert.match(isolated.findings[0].message, /stay isolated/);
});

test('draft, stale revision and ambiguous net lists are never used as proof', () => {
  const state = HSchema.createEmpty();
  state.meta.revision = 'B';
  const a = connector(state, 'J1'), b = connector(state, 'J2');
  const points = [['A', pin(a, 0), pin(b, 0)]];
  for (const flags of [{ confirmed: false }, { projectRevision: 'A' }, { projectRevision: '' }, { source: '' }]) {
    const record = nets(state, points, flags);
    assert.equal(HDrcConnectivity.validateExpectedNetlist(record.expectedNetlist, state).ok, true);
    const result = check('expected-netlist', state, record);
    assert.equal(result.unevaluated, 1);
    assert.equal(result.findings.length, 0);
  }
  const duplicate = nets(state, [...points, ['B', pin(a, 0)]]);
  assert.equal(HDrcConnectivity.validateExpectedNetlist(duplicate.expectedNetlist, state).ok, false);
  assert.equal(check('expected-netlist', state, duplicate).unevaluated, 2);
});

test('mechanical breakout does not join electrically expected points', () => {
  const state = HSchema.createEmpty();
  const a = connector(state, 'J1'), b = connector(state, 'J2');
  const node = HSchema.addNode(state, { type: 'breakout' });
  const ref = { kind: 'node', refId: node.id };
  wire(state, pin(a, 0), ref);
  wire(state, pin(b, 0), ref);
  const requirements = nets(state, [['A', pin(a, 0), pin(b, 0)]]);
  assert.equal(check('expected-netlist', state, requirements).findings.length, 1);
  node.type = 'splice';
  assert.equal(check('expected-netlist', state, requirements).findings.length, 0);
});

function pairFixture() {
  const state = HSchema.createEmpty();
  const a = connector(state, 'J1', 'pin'), b = connector(state, 'J2', 'socket');
  a.mountType = 'plug';
  b.mountType = 'receptacle';
  a.partNumber = 'SYNTHETIC-A-P';
  b.partNumber = 'SYNTHETIC-B-S';
  const spec = { series: 'QA', shellSize: 9, locking: 'bayonet', keying: 'N', insert: 'QA-2', interface: 'QA' };
  const record = { ...evidence, id: 'QA-MATE', aId: a.id, bId: b.id,
    a: { ...spec, partNumber: a.partNumber, plating: 'A' },
    b: { ...spec, partNumber: b.partNumber, plating: 'B' },
    contacts: [0, 1].map(i => ({ aPinId: pin(a, i).pinId, bPinId: pin(b, i).pinId })) };
  return { state, a, b, record, requirements: { matingPairs: [record] } };
}

test('mating uses declared exact variants and treats mounting independently of pin/socket types', () => {
  const { state, b, record, requirements } = pairFixture();
  assert.equal(check('connector-mating', state).evaluated, 0);
  assert.equal(check('connector-mating', state, requirements).evaluated, 1);
  assert.equal(check('connector-mating', state, requirements).findings.length, 0);
  HSchema.signalPins(b)[0].contactType = 'pin';
  record.samePlating = true;
  const result = check('connector-mating', state, requirements);
  assert.equal(result.findings.length, 1);
  assert.match(result.findings[0].evidence.value, /plating.*contact types/);
});

test('mating altered or missing part number, unconfirmed source and missing mappings remain incomplete', () => {
  const { state, b, record, requirements } = pairFixture();
  const part = b.partNumber;
  for (const mutate of [() => { b.partNumber = 'DIFFERENT'; }, () => {
    b.partNumber = part;
    record.confirmed = false;
  }, () => {
    record.confirmed = true;
    record.contacts = [];
  }]) {
    mutate();
    const result = check('connector-mating', state, requirements);
    assert.equal(result.unevaluated, 1);
    assert.equal(result.findings.length, 0);
  }
});

function crimpFixture() {
  const state = HSchema.createEmpty();
  const end = HSchema.addTerminal(state, { type: 'ring', refDes: 'E1', partNumber: 'QA-CONTACT' });
  const wires = ['22', '24'].map((awg, index) => {
    const open = HSchema.addTerminal(state, { type: 'loose', refDes: 'OPEN-' + (index + 1) });
    return wire(state, terminal(open), terminal(end), { awg });
  });
  const record = { ...evidence, endpoint: terminal(end), contactPN: end.partNumber,
    combinations: [[{ minMm2: 0.2, maxMm2: 0.4 }, { awg: '22' }]],
    minOdMm: 0.5, maxOdMm: 0.9, constructions: ['stranded'], sealRequired: true, sealPNs: ['QA-SEAL'],
    tool: 'QA-TOOL', positioner: 'QA-POS', actual: {
      wires: wires.map((item, index) => ({ wireId: item.id, areaMm2: index ? 0.25 : 0.3,
        insulationOdMm: 0.7, construction: 'stranded' })),
      sealPN: 'QA-SEAL', tool: 'QA-TOOL', positioner: 'QA-POS', setting: '2A', pullTestReference: 'QA-PULL-1'
    } };
  return { state, end, wires, record, requirements: { contactQualifications: [record] } };
}

test('crimp accepts only a documented whole combination with unique per-wire slot assignment', () => {
  const { state, record, requirements } = crimpFixture();
  let result = check('crimp-qualification', state, requirements);
  assert.equal(result.evaluated, 1);
  assert.equal(result.findings.length, 0);
  // An individually acceptable wire cannot be used to satisfy both slots.
  record.combinations = [[{ awg: '22' }, { awg: '22' }], [{ awg: '24' }]];
  result = check('crimp-qualification', state, requirements);
  assert.equal(result.findings.length, 1);
  assert.match(result.findings[0].evidence.value, /combination is incompatible/);
});

test('crimp groups known mismatches and separately reports missing physical acceptance', () => {
  const { state, record, requirements } = crimpFixture();
  record.actual.wires[0].insulationOdMm = 1.2;
  record.actual.sealPN = 'DIFFERENT-SEAL';
  record.actual.tool = 'DIFFERENT-TOOL';
  delete record.actual.pullTestReference;
  const result = check('crimp-qualification', state, requirements);
  assert.equal(result.findings.length, 1);
  assert.equal(result.unevaluated, 1);
  assert.match(result.findings[0].evidence.value, /outside diameter.*seal part.*crimp tool/);
  assert.match(result.reason, /pull-test acceptance record/);
});

test('an incomplete or unconfirmed contact record cannot generate a manufacturer limit finding', () => {
  const { state, record, requirements } = crimpFixture();
  delete record.actual.wires[1].areaMm2;
  record.actual.wires[1].insulationOdMm = null;
  let result = check('crimp-qualification', state, requirements);
  assert.equal(result.unevaluated, 1);
  assert.equal(result.findings.length, 0);
  assert.match(result.reason, /wire size/);
  record.confirmed = false;
  record.actual.tool = 'DIFFERENT-TOOL';
  result = check('crimp-qualification', state, requirements);
  assert.equal(result.unevaluated, 1);
  assert.equal(result.findings.length, 0);
});

test('ambiguous physical measurements do not pick an arbitrary last result', () => {
  const { state, record, requirements } = crimpFixture();
  record.actual.wires.push({ ...record.actual.wires[0], insulationOdMm: 1.2 });
  const result = check('crimp-qualification', state, requirements);
  assert.equal(result.unevaluated, 1);
  assert.equal(result.findings.length, 0);
  assert.match(result.reason, /multiple measurement records/);
});

test('confirmed netlist and stable pin references round trip in native project files', () => {
  const state = HSchema.createEmpty();
  const a = connector(state, 'J1'), b = connector(state, 'J2');
  state.meta.revision = 'B.01';
  wire(state, pin(a, 0), pin(b, 0));
  const requirements = nets(state, [['A', pin(a, 0), pin(b, 0)]]);
  state.electricalSettings = { drc: requirements };
  const reopened = projectFile.prepare(projectFile.parse(projectFile.stringify(state)), scope.HMigrate.migrate);
  const result = check('expected-netlist', reopened);
  assert.equal(result.evaluated, 1);
  assert.equal(result.findings.length, 0);
  assert.equal(reopened.electricalSettings.drc.expectedNetlist.nets[0].points[1].pinId, pin(b, 0).pinId);
});

test('main DRC reads the four providers and uses saved requirements', () => {
  const { state, record, requirements } = crimpFixture();
  record.actual.tool = 'WRONG-TOOL';
  state.electricalSettings = { drc: requirements };
  const rules = HDrcConnectivity.rules.map(item => item.id);
  const result = HDrc.check(state, { only: rules, lang: 'en' });
  assert.equal(result.checks.filter(item => rules.includes(item.ruleId)).length, 4);
  assert.ok(result.findings.some(item => item.ruleId === 'crimp-qualification'));
  assert.ok(result.checks.some(item => item.ruleId === 'expected-netlist' && item.status === 'unevaluated'));
});

console.log('✅ ' + passed + ' connectivity DRC tests passed');
