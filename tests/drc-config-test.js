const { strict: assert } = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const renderer = path.resolve(__dirname, '../app/src/renderer');
const sandbox = { console };
sandbox.window = sandbox;
vm.createContext(sandbox);
for (const file of ['core/version.js', 'data/colors.js', 'data/contacts.js', 'core/schema.js', 'core/migrate.js',
  'core/project-file.js', 'core/drc-config.js', 'core/wirerules.js', 'core/drc-connectivity.js', 'core/drc-engineering.js', 'core/drc.js']) {
  vm.runInContext(fs.readFileSync(path.join(renderer, file), 'utf8'), sandbox, { filename: file });
}
const { HSchema, HProjectFile, HMigrate, HDrcConfig, HDrc } = sandbox;

function test(label, run) {
  run();
  console.log('  ✓ ' + label);
}

function fixture() {
  const state = HSchema.createEmpty();
  state.meta.revision = 'A';
  const a = HSchema.addConnector(state, { refDes: 'J1', pinCount: 2, hasShell: false });
  const b = HSchema.addConnector(state, { refDes: 'J2', pinCount: 2, hasShell: false });
  const pins = HDrcConfig.endpoints(state);
  const end = (label) => pins.find((point) => point.label === label).ref;
  return { state, a, b, a1: end('J1 · 1'), b1: end('J2 · 1') };
}

test('Offline Netlist import resolves drawing labels and requires explicit revision confirmation', () => {
  const { state, a1 } = fixture();
  const json = JSON.stringify({ source: 'QA spec §3', revision: 'B', confirmed: true, nets: [{ id: 'P', points: ['J1 · 1'] }] });
  const plan = HDrcConfig.parseExpected(json, state);
  assert.equal(plan.confirmed, false);
  assert.equal(plan.projectRevision, 'A');
  assert.equal(HDrcConfig.endpointKey(plan.nets[0].points[0]), HDrcConfig.endpointKey(a1));
  assert.equal(HDrcConfig.canConfirmExpected(plan, state), true);
  assert.throws(() => HDrcConfig.parseExpected(JSON.stringify({ nets: [{ id: 'X', points: ['J3 · 1'] }] }), state));
  assert.throws(() => HDrcConfig.parseExpected(JSON.stringify({ nets: [{ id: 'X', points: [a1, a1] }] }), state));
  assert.throws(() => HDrcConfig.parseExpected('{"nets":[],"__proto__":{}}', state));
});

test('A review is current for unchanged design, stale after a change, and cannot waive a blocker', () => {
  const { state, a1, b1 } = fixture();
  const finding = { ruleId: 'test-rule', severity: 'warning', entity: a1, evidence: { value: 2 } };
  assert.equal(HDrcConfig.recordReview(state, finding, 'QR QA-1', 'Reviewer'), true);
  assert.equal(HDrcConfig.applyReviewRecords(state, [finding])[0].review.current, true);
  HDrcConfig.setSetting(state, 'drcProfile', 'production');
  assert.equal(HDrcConfig.applyReviewRecords(state, [finding])[0].review.current, true);
  const changedFinding = { ...finding, evidence: { value: 3 } };
  assert.equal(HDrcConfig.applyReviewRecords(state, [changedFinding])[0].review, undefined);
  HSchema.addWire(state, { endA: a1, endB: b1, lengthMm: 100, awg: '22' });
  assert.equal(HDrcConfig.applyReviewRecords(state, [finding])[0].review.current, false);
  assert.equal(HDrcConfig.recordReview(state, { ...finding, severity: 'error' }, 'ignore', 'Reviewer'), false);
});

test('An older .mah with missing DRC sections opens, and configured evidence round-trips', () => {
  const { state, a, b, a1, b1 } = fixture();
  const load = () => HProjectFile.read(HProjectFile.stringify(state), HMigrate.migrate).state;
  assert.equal(HDrcConfig.profile(load()), 'design');
  a.assemblyId = 'SUB-A';
  b.assemblyId = 'SUB-B';
  HDrcConfig.setSetting(state, 'harnessScope', 'multiple');
  HDrcConfig.setRequirement(state, 'expectedNetlist', { source: 'QA source', revision: '3', projectRevision: 'A',
    confirmed: true, nets: [{ id: 'LINK', points: [a1, b1] }] });
  const restored = load();
  assert.equal(HDrcConfig.assemblyScope(restored, 'en'), 'Multiple harnesses · SUB-A · SUB-B');
  assert.equal(restored.electricalSettings.drc.expectedNetlist.nets[0].points[1].pinId, b1.pinId);
  assert.equal(restored.electricalSettings.drc.expectedNetlist.confirmed, true);
});

test('The check profile hides tests outside its scope and keeps input gaps explicit', () => {
  const { state } = fixture();
  HDrcConfig.setRequirement(state, 'testGroups', [{ label: 'IR case', kind: 'isolation-resistance' }]);
  const check = (profile) => HDrc.check(state, { profile }).checks.find((row) => row.ruleId === 'engineering-test-groups');
  assert.equal(check('design').status, 'notApplicable');
  assert.equal(check('production').status, 'notApplicable');
  assert.equal(check('test').status, 'unevaluated');
  assert.equal(check('test').required, true);
});
