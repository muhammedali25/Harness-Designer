
/* Explicit source and scope fixtures for the supplemental engineering rules. */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { test } = require('node:test');

const root = path.resolve(__dirname, '..', 'app', 'src', 'renderer');
const sandbox = { console, localStorage: { getItem: () => null } };
sandbox.window = sandbox;
vm.createContext(sandbox);
[
  'core/version.js', 'data/colors.js', 'data/contacts.js', 'data/crimpspec.js', 'core/schema.js',
  'core/numbering.js', 'render/symbols.js', 'render/face.js', 'data/library.js', 'data/inserts.js',
  'data/wirespec.js', 'data/cables.js', 'core/migrate.js', 'data/teststd.js', 'core/derive.js',
  'core/project-file.js', 'core/drc.js', 'core/drc-engineering.js'
].forEach((file) => vm.runInContext(fs.readFileSync(path.join(root, file), 'utf8'), sandbox, { filename: file }));
const { HSchema, HDrcEngineering } = sandbox;

const source = 'Controlled test fixture, Rev A';
const pin = (connector, index = 0) => ({
  kind: 'connector', refId: connector.id, pinId: HSchema.signalPins(connector)[index].id
});
const ref = (kind, item) => ({ kind, refId: item.id });
const wire = (s, endA, endB, attrs) =>
  HSchema.addWire(s, Object.assign({ endA, endB, awg: '22', lengthMm: 1000 }, attrs));
const key = (f, fragment) => f.findings.some((hit) => hit.key.includes(fragment));
const nearly = (actual, expected) => assert.ok(Math.abs(actual - expected) < 1e-8, String(actual));

function testRun(s, id, rows, lang = 'en') {
  const rule = HDrcEngineering.rules.find((r) => r.id === 'engineering-' + id);
  const settings = { [rule.settingKey]: rows };
  return HDrcEngineering.check(rule.id, s, { lang, requirements: settings });
}

function twoLegs(lengthB = 2000) {
  const s = HSchema.createEmpty();
  const a = HSchema.addConnector(s, { refDes: 'J1', pinCount: 3 });
  const b = HSchema.addConnector(s, { refDes: 'J2', pinCount: 3 });
  const forward = wire(s, pin(a), pin(b));
  const back = wire(s, pin(a, 1), pin(b, 1), { lengthMm: lengthB, awg: '24' });
  return { s, a, b, forward, back };
}

test('An old project has no results and is not mutated by undeclared checks', () => {
  const { s } = twoLegs();
  const before = JSON.stringify(s);
  for (const rule of HDrcEngineering.rules) {
    const result = HDrcEngineering.check(rule.id, s);
    assert.equal(result.evaluated, 0);
    assert.equal(result.unevaluated, 0);
    assert.equal(result.findings.length, 0);
  }
  assert.equal(JSON.stringify(s), before);
  assert.equal(testRun(s, 'voltage-drop', {}).unevaluated, 1);
  assert.equal(testRun(s, 'voltage-drop', [null]).unevaluated, 1);
});

test('Voltage drop uses the entire physical loop, explicit resistance and working temperature', () => {
  const { s, forward, back } = twoLegs();
  const loop = {
    label: 'P1', source, forwardWireIds: [forward.id], returnWireIds: [back.id],
    currentA: '2,0', tempC: 70, extraResistanceMilliOhm: 10, maxDropV: 0.35,
    materialModel: { material: 'Cu', coefficientPerC: 0.00393, minTemperatureC: 20, maxTemperatureC: 90 },
    resistanceOhmPerKm20: { [forward.id]: 52.96, [back.id]: 84.22 }
  };
  const result = testRun(s, 'voltage-drop', [loop]);
  assert.equal(result.evaluated, 1);
  assert.equal(result.unevaluated, 0);
  assert.equal(result.findings.length, 1);
  nearly(result.findings[0].evidence.value, 2 * ((0.05296 + 0.16844) * 1.1965 + 0.01));
  assert.equal(result.findings[0].evidence.limit, 0.35);
  assert.equal(result.findings[0].evidence.source, source);
  assert.equal(result.analysis[0].contributions.length, 2);
  assert.equal(result.analysis[0].contributions[1].leg, 'return');
  nearly(result.analysis[0].dropV,
    result.analysis[0].jointDropV + result.analysis[0].contributions.reduce((sum, part) => sum + part.dropV, 0));
  assert.equal(testRun(s, 'voltage-drop', [{ ...loop, maxDropV: 0.6 }]).findings.length, 0);
  const missing = testRun(s, 'voltage-drop', [{ ...loop, resistanceOhmPerKm20: {} }], 'tr');
  assert.equal(missing.evaluated, 0);
  assert.equal(missing.unevaluated, 1);
  assert.match(missing.reason, /direnci/);
  assert.equal(testRun(s, 'voltage-drop', [{ ...loop, materialModel: undefined }]).unevaluated, 1);
  assert.equal(testRun(s, 'voltage-drop', [{ ...loop, tempC: 110 }]).unevaluated, 1);
  const mixed = testRun(s, 'voltage-drop', [{
    ...loop, wireMaterialModels: {
      [back.id]: { material: 'Al', coefficientPerC: 0.004, minTemperatureC: 20, maxTemperatureC: 95 }
    }
  }]);
  assert.equal(mixed.analysis[0].contributions[1].material, 'Al');
  nearly(mixed.analysis[0].contributions[1].resistanceOhm, 0.16844 * 1.2);
  back.conductorMaterial = 'Al';
  assert.equal(testRun(s, 'voltage-drop', [loop]).unevaluated, 1);
  const incomplete = testRun(s, 'voltage-drop', [{ ...loop, forwardWireIds: [forward.id, back.id] }]);
  assert.match(incomplete.reason, /uninterrupted/);
});

test('Protection checks the weakest terminal, interruption and worst clearing time', () => {
  const { s, a, b, forward } = twoLegs();
  const row = {
    source, ambientC: 30, continuousA: 2, wireIds: [forward.id], deviceLimitA: 2.5,
    deviceMaxHoldingA: 3.5, deviceInterruptRatingA: 20,
    parts: [
      { target: ref('wire', forward), limitA: 8 },
      { target: pin(a), limitA: 3 },
      { target: pin(b), limitA: 4 }
    ],
    faults: [{ currentA: 24, deviceClearingS: 0.2, withstandS: [0.35, 0.14, 0.3] }]
  };
  const bad = testRun(s, 'protection', [row]);
  assert.equal(bad.unevaluated, 0);
  assert.equal(bad.findings.length, 3);
  assert.ok(key(bad, 'holding:'));
  assert.ok(key(bad, 'interrupt:'));
  assert.ok(key(bad, 'clearing:'));
  assert.ok(bad.findings.some((hit) => hit.entity.pinId === pin(a).pinId && hit.evidence.limit === 0.14));
  const keyedFault = {
    currentA: 24, deviceClearingS: 0.2,
    withstand: row.parts.map((part, i) => ({ target: part.target, seconds: row.faults[0].withstandS[i] }))
  };
  const reordered = testRun(s, 'protection', [{ ...row, parts: row.parts.slice().reverse(), faults: [keyedFault] }]);
  assert.equal(reordered.unevaluated, 0);
  assert.ok(reordered.findings.some(hit => hit.entity.pinId === pin(a).pinId && hit.evidence.limit === 0.14));
  const incomplete = testRun(s, 'protection', [{ ...row, parts: row.parts.slice(0, 2) }]);
  assert.equal(incomplete.unevaluated, 1);
  assert.equal(incomplete.evaluated, 0);
  const noFaults = testRun(s, 'protection', [{ ...row, faults: [] }]);
  assert.equal(noFaults.unevaluated, 1);
  assert.ok(noFaults.evaluated > 0);
});

test('Working and transient ratings remain separate and do not assume cable or contact coverage', () => {
  const { s, a, b, forward } = twoLegs();
  const targets = [ref('wire', forward), ref('connector', a), ref('connector', b), pin(a), pin(b)];
  const row = { source, wireIds: [forward.id], mode: 'ac-rms', workingV: 22, transientPeakV: 100,
    items: targets.map((target) => ({ target, workingRatedV: 25, transientRatedPeakV: 110, mode: 'ac-rms' })) };
  row.items[2].transientRatedPeakV = 90;
  row.items[4].mode = 'dc';
  const result = testRun(s, 'voltage-limits', [row]);
  assert.equal(result.unevaluated, 1);
  assert.equal(result.findings.length, 1);
  assert.ok(key(result, 'transient:'));
  assert.equal(result.findings[0].evidence.value, 100);
  const noRating = testRun(s, 'voltage-limits', [{ ...row, items: row.items.slice(0, 3) }]);
  assert.equal(noRating.unevaluated, 1);
  assert.equal(noRating.evaluated, 0);
  const noTransient = testRun(s, 'voltage-limits', [{ ...row, transientPeakV: 0,
    items: row.items.map((item) => ({ target: item.target, workingRatedV: 50 })) }]);
  assert.equal(noTransient.evaluated, 5);
  assert.equal(noTransient.unevaluated, 0);
  assert.equal(noTransient.findings.length, 0);
});

test('Continuity follows the modeled connector pin net and requires a declared threshold', () => {
  const { s, a, b } = twoLegs();
  const good = { source, kind: 'continuity', continuityLimitOhm: 0.5, groups: [[pin(a), pin(b)]] };
  assert.equal(testRun(s, 'test-groups', [good]).evaluated, 1);
  assert.equal(testRun(s, 'test-groups', [good]).findings.length, 0);
  assert.ok(key(testRun(s, 'test-groups', [{ ...good, groups: [[pin(a), pin(b, 1)]] }]), 'discontinuous'));
  assert.equal(testRun(s, 'test-groups', [{ ...good, groups: [[pin(a)]] }]).unevaluated, 1);
  assert.equal(testRun(s, 'test-groups', [{ ...good, continuityLimitOhm: true }]).unevaluated, 1);
  assert.equal(testRun(s, 'test-groups', [{ ...good, groups: [[pin(a), pin(a)]] }]).unevaluated, 1);
});

test('IR permits a declared isolated pin and detects a split net and excess fixture voltage', () => {
  const { s, a, b } = twoLegs();
  const row = {
    source, kind: 'isolation-resistance', groups: [[pin(a), pin(b)], [pin(a, 2)]],
    testVoltageV: 100, minInsulationMohm: 200, dwellS: 2, fixtureLimitV: 80, circuitLimitV: 150
  };
  const result = testRun(s, 'test-groups', [row]);
  assert.equal(result.unevaluated, 0);
  assert.equal(result.findings.length, 1);
  assert.ok(key(result, 'fixture-voltage'));
  assert.equal(testRun(s, 'test-groups', [{ ...row, fixtureLimitV: 120 }]).findings.length, 0);
  assert.ok(key(testRun(s, 'test-groups', [{ ...row, groups: [[pin(a)], [pin(b)]] }]), 'split-net'));
  assert.equal(testRun(s, 'test-groups', [{ ...row, dwellS: null }]).unevaluated, 1);
  assert.equal(testRun(s, 'test-groups', [{ ...row, voltageMode: 'ac-rms' }]).unevaluated, 1);
});

test('IR detects component bridges and missing component limits before any bench use', () => {
  const { s, a, b } = twoLegs();
  const d = HSchema.addComponent(s, { type: 'diode' });
  wire(s, pin(a), { kind: 'component', refId: d.id, pinId: d.pins[0].id });
  wire(s, pin(b, 1), { kind: 'component', refId: d.id, pinId: d.pins[1].id });
  const row = { source, kind: 'isolation-resistance', groups: [[pin(a)], [pin(b, 1)]],
    testVoltageV: 100, minInsulationMohm: 500, dwellS: 5, fixtureLimitV: 120, circuitLimitV: 120 };
  const separated = testRun(s, 'test-groups', [row]);
  assert.ok(key(separated, 'split-component'));
  assert.equal(separated.unevaluated, 1);
  const grouped = testRun(s, 'test-groups', [
    { ...row, groups: [[pin(a), pin(b, 1)], [pin(a, 2)]], componentLimits: [{ componentId: d.id, limitV: 75 }] }
  ]);
  assert.equal(grouped.unevaluated, 0);
  assert.equal(grouped.findings.length, 1);
  assert.ok(key(grouped, 'component-voltage'));
  const omitted = testRun(s, 'test-groups', [
    { ...row, groups: [[pin(a)], [pin(a, 2)]], componentLimits: [{ componentId: d.id, limitV: 120 }] }
  ]);
  assert.equal(omitted.unevaluated, 1);
});

test('Physical splice checks the exact ordered sides, P/N, sealing and sleeve', () => {
  const { s, a, b } = twoLegs();
  const sp = HSchema.addNode(s, { type: 'splice', method: 'crimp', partNumber: 'SP-3' });
  const j = ref('node', sp);
  const first = wire(s, pin(a, 2), j, { awg: '22' });
  wire(s, j, pin(b, 2), { awg: '24' });
  wire(s, j, pin(b, 1), { awg: '24' });
  const row = { nodeId: sp.id, source, partNumber: 'SP-3', sideAWireIds: [first.id],
    combinations: [{ sideAAwg: ['22'], sideBAwg: ['24', '24'] }],
    sealingRequired: true, sealingPresent: false, sleeveRequired: true };
  const issues = testRun(s, 'splice', [row]);
  assert.equal(issues.unevaluated, 0);
  assert.equal(issues.findings.length, 2);
  assert.ok(key(issues, 'sealing'));
  assert.ok(key(issues, 'sleeve'));
  sp.sleevePartNumber = 'SL-A';
  assert.equal(testRun(s, 'splice', [{ ...row, sealingPresent: true }]).findings.length, 0);
  const incorrect = testRun(s, 'splice', [{ ...row, sealingPresent: true,
    combinations: [{ sideAAwg: ['24', '24'], sideBAwg: ['22'] }] }]);
  assert.ok(key(incorrect, 'wire-combination'));
  assert.ok(key(testRun(s, 'splice', [{ ...row, partNumber: 'SP-4' }]), 'part-number'));
  sp.type = 'junction';
  assert.equal(testRun(s, 'splice', [row]).evaluated, 0);
});

test('Route checks each physical dimension with the correct inequality and refuses pixel position', () => {
  const { s, a, b } = twoLegs();
  const segment = HSchema.addSegment(s, { fromRef: ref('connector', a), toRef: ref('connector', b), lengthMm: 1000 });
  const row = { source, segmentId: segment.id, limits: { minBendRadiusMm: 12, maxSupportSpacingMm: 220, minSeparationMm: 7 },
    measured: { bendRadiusMm: 8, supportSpacingMm: 221 } };
  const result = testRun(s, 'route', [row]);
  assert.equal(result.evaluated, 2);
  assert.equal(result.unevaluated, 1);
  assert.equal(result.findings.length, 2);
  assert.ok(key(result, 'bendRadius'));
  assert.ok(key(result, 'supportSpacing'));
  segment.lengthMm = null;
  assert.equal(testRun(s, 'route', [row]).evaluated, 0);
});

test('Differential pair rejects loose parallel legs and distinguishes model and measured skew', () => {
  const { s, forward, back } = twoLegs(1007);
  const row = { source, label: 'CAN', plusWireId: forward.id, minusWireId: back.id, maxSkewMm: 5 };
  forward.twisted = true;
  back.twisted = true;
  const loose = testRun(s, 'differential-pair', [row]);
  assert.ok(key(loose, 'twist'));
  assert.ok(key(loose, 'design-skew'));
  s.wireGroups.push({ id: 'P01', type: 'twisted-pair', wireIds: [forward.id, back.id] });
  const measured = testRun(s, 'differential-pair', [{ ...row, plusMeasuredLengthMm: 1005, minusMeasuredLengthMm: 1006 }]);
  assert.equal(measured.unevaluated, 0);
  assert.equal(measured.findings.length, 0);
  const over = testRun(s, 'differential-pair', [{ ...row, plusMeasuredLengthMm: 1005, minusMeasuredLengthMm: 1000.1, maxSkewMm: 3 }]);
  assert.ok(key(over, 'measured-skew'));
  assert.equal(testRun(s, 'differential-pair', [{ ...row, plusMeasuredLengthMm: 1005 }]).unevaluated, 1);
  back.endA = forward.endA;
  assert.ok(key(testRun(s, 'differential-pair', [row]), 'pair-net'));
});

test('A mechanical breakout cannot serve as series continuity in a voltage drop loop', () => {
  const { s, a, b, back } = twoLegs();
  const bp = HSchema.addNode(s, { type: 'breakout' });
  const left = wire(s, pin(a, 2), ref('node', bp));
  const right = wire(s, ref('node', bp), pin(b, 2));
  const row = {
    source, forwardWireIds: [left.id, right.id], returnWireIds: [back.id],
    currentA: 2, tempC: 55, extraResistanceMilliOhm: 0, maxDropV: 1,
    resistanceOhmPerKm20: { [left.id]: 50, [right.id]: 50, [back.id]: 80 }
  };
  const unresolved = testRun(s, 'voltage-drop', [row]);
  assert.equal(unresolved.unevaluated, 1);
  assert.equal(unresolved.evaluated, 0);
});

test('Protection shows omitted branches and cannot accept equal clearing and withstand times', () => {
  const { s, a, b } = twoLegs();
  const sp = HSchema.addNode(s, { type: 'splice', partNumber: 'SP1' });
  const terminal = HSchema.addTerminal(s, { type: 'ring' });
  const supply = wire(s, pin(a, 2), ref('node', sp));
  const branch = wire(s, ref('node', sp), ref('terminal', terminal));
  wire(s, ref('node', sp), pin(b, 2));
  const row = {
    source, ambientC: 30, continuousA: 1, wireIds: [supply.id, branch.id], deviceLimitA: 2,
    deviceMaxHoldingA: 3, deviceInterruptRatingA: 100,
    parts: [ref('wire', supply), ref('wire', branch), pin(a, 2), ref('node', sp), ref('terminal', terminal)]
      .map((target) => ({ target, limitA: 3 })),
    faults: [{ currentA: 20, deviceClearingS: 0.5, withstandS: [1, 1, 1, 1, 0.5] }]
  };
  const result = testRun(s, 'protection', [row]);
  assert.equal(result.unevaluated, 1);
  assert.match(result.reason, /branch/);
  assert.equal(result.findings.length, 1);
  assert.ok(key(result, 'clearing'));
  assert.equal(result.findings[0].entity.refId, terminal.id);
});

test('Differential legs shorted indirectly through another wire are the same electrical net', () => {
  const { s, a, b, forward, back } = twoLegs(1000);
  s.wireGroups.push({ id: 'P01', type: 'twisted-pair', wireIds: [forward.id, back.id] });
  const row = { source, plusWireId: forward.id, minusWireId: back.id, maxSkewMm: 1 };
  wire(s, pin(a), pin(b, 1), { lengthMm: 20 });
  const result = testRun(s, 'differential-pair', [row]);
  assert.equal(result.findings.length, 1);
  assert.ok(key(result, 'pair-net'));
});

test('New declarations survive a .mah round trip and the real DRC reports coverage per profile', () => {
  const { s, forward, back } = twoLegs();
  const { HProjectFile, HMigrate, HDrc } = sandbox;
  const id = 'engineering-voltage-drop';
  s.electricalSettings = {
    drc: { voltageDrops: [{
      source, label: 'Primary DC feed', forwardWireIds: [forward.id], returnWireIds: [back.id],
      currentA: 1, tempC: 20, extraResistanceMilliOhm: 0, maxDropV: 0.1,
      resistanceOhmPerKm20: { [forward.id]: 52.96, [back.id]: 84.22 }
    }] }
  };
  const restored = HProjectFile.read(HProjectFile.stringify(s), HMigrate.migrate).state;
  assert.equal(restored.electricalSettings.drc.voltageDrops[0].source, source);
  const english = HDrc.check(restored, { only: [id], profile: 'production', lang: 'en' });
  assert.equal(english.checks[0].status, 'findings');
  assert.equal(english.checks[0].required, true);
  assert.equal(english.findings[0].ruleId, id);
  assert.match(english.findings[0].message, /exceeds/);
  const turkish = HDrc.check(restored, { only: [id], profile: 'production', lang: 'tr' });
  assert.equal(english.findings[0].key, turkish.findings[0].key);
  assert.match(turkish.findings[0].message, /aşıyor/);
  restored.electricalSettings.drc.voltageDrops[0].tempC = null;
  const missing = HDrc.check(restored, { only: [id], profile: 'production' });
  assert.equal(missing.checks[0].status, 'unevaluated');
  restored.electricalSettings.drc.voltageDrops = [];
  assert.equal(HDrc.check(restored, { only: [id], profile: 'production' }).checks[0].status, 'notApplicable');
});

test('Free-air and bundled route sections stay distinct and conflicting declarations are flagged as unknown', () => {
  const { s, a, b, forward } = twoLegs();
  const branch = HSchema.addNode(s, { type: 'breakout', refDes: 'B1' });
  forward.route = [branch.id];
  forward.currentA = 6;
  const left = HSchema.addSegment(s, { fromRef: ref('connector', a), toRef: ref('node', branch), lengthMm: 145 });
  const right = HSchema.addSegment(s, { fromRef: ref('node', branch), toRef: ref('connector', b), lengthMm: 210 });
  const result = () => sandbox.HDrc.check(s, { only: ['current-over-awg'] }).ampacityCoverage.rows
    .find(row => row.wireId === forward.id);
  const source = 'Controlled fixture';
  s.electricalSettings = { drc: { segmentConditions: [
    { segmentId: left.id, installation: 'freeAir', source },
    { segmentId: right.id, installation: 'bundled', source }
  ] } };
  assert.deepEqual(Array.from(result().segments, item => item.condition), ['freeAir', 'bundled']);
  assert.equal(result().verified, false);
  s.electricalSettings.drc.segmentConditions[0].ampacityByWireId = { [forward.id]: 7 };
  s.electricalSettings.drc.segmentConditions[1].ampacityByWireId = { [forward.id]: 5 };
  assert.equal(result().installation, 'mixed');
  assert.equal(result().verified, true);
  assert.equal(result().limit, 5);
  s.electricalSettings.drc.segmentConditions.push({ segmentId: left.id, installation: 'bundled', source });
  assert.equal(result().segments[0].condition, 'unknown');
});

test('Fill and accumulated length bounds use measured segments and are invariant under drawing movement', () => {
  const { s, a, b, forward } = twoLegs();
  const branch = HSchema.addNode(s, { type: 'breakout', refDes: 'B1' });
  forward.route = [branch.id];
  const left = HSchema.addSegment(s, { fromRef: ref('connector', a), toRef: ref('node', branch), lengthMm: 100 });
  const right = HSchema.addSegment(s, { fromRef: ref('node', branch), toRef: ref('connector', b), lengthMm: 60 });
  s.electricalSettings = { drc: { routes: [
    { segmentId: left.id, source, lengthToleranceMm: { minus: 1, plus: 4 },
      fill: { sleeveInsideDiameterMm: 4, wireOuterDiameterMm: { [forward.id]: 2 }, maxFillPercent: 20 } },
    { segmentId: right.id, source, lengthToleranceMm: { minus: 2, plus: 3 } }
  ] } };
  const result = () => sandbox.HDrc.check(s, { only: ['engineering-route'], profile: 'production' });
  const before = result();
  assert.equal(before.analysis.find(item => item.type === 'routeFill').percent, 25);
  const bounds = before.routeTolerances.find(item => item.target.refId === forward.id);
  assert.deepEqual([bounds.nominalMm, bounds.lowMm, bounds.highMm], [160, 157, 167]);
  a.x = 950; branch.y = 300; b.x = -550; s.view = { zoom: 0.25 };
  assert.equal(JSON.stringify(result().analysis), JSON.stringify(before.analysis));
  assert.equal(JSON.stringify(result().routeTolerances), JSON.stringify(before.routeTolerances));
  s.electricalSettings.drc.routes.pop();
  assert.equal(result().routeTolerances[0].nominalMm, null);
  assert.equal(result().routeTolerances[0].missing, 1);
});

test('Rule Denetimi renders calculation disclosures and keeps their result after a condition change', () => {
  function element(tag) {
    const listeners = new Map();
    return {
      tag, children: [], textContent: '', className: '', dataset: {}, style: { setProperty() {} },
      classList: { add() {} }, attributes: {},
      set innerHTML(value) { if (value === '') this.children = []; },
      append(...items) { this.children.push(...items); },
      appendChild(item) { this.append(item); return item; },
      setAttribute(key, value) { this.attributes[key] = value; },
      addEventListener(name, callback) { listeners.set(name, callback); },
      querySelector(selector) { return this.all().slice(1).find(child => child.className.split(' ').includes(selector.slice(1))); },
      all() { return [this, ...this.children.flatMap(child => child.all())]; },
      openDetails() { this.open = true; listeners.get('toggle')?.(); }
    };
  }
  sandbox.document = { createElement: element, createTextNode: value => {
    const node = element('#text');
    node.textContent = value;
    return node;
  } };
  for (const file of ['core/drc-config.js', 'ui/drc.js'])
    vm.runInContext(fs.readFileSync(path.join(root, file), 'utf8'), sandbox, { filename: file });
  const { s, forward, back } = twoLegs();
  forward.currentA = 2;
  const contact = HSchema.signalPins(s.connectors[0])[0];
  contact.contactSize = '22D';
  contact.contactSpec = { awgMin: 24, awgMax: 20, source };
  s.electricalSettings = { drcProfile: 'production', drc: {
    voltageDrops: [{ id: 'loop-1', source, tempC: 20, currentA: 2, maxDropV: 1, extraResistanceMilliOhm: 0,
      forwardWireIds: [forward.id], returnWireIds: [back.id], resistanceOhmPerKm20: { [forward.id]: 80, [back.id]: 80 } }]
  } };
  const host = element('section');
  sandbox.HDrcUi.init({ container: host, getState: () => s, onChange: () => {} });
  sandbox.HDrcUi.render();
  const report = host.all().find(node => node.tag === 'details' &&
    node.children.some(child => child.textContent.includes('Hesap ayrıntıları')));
  assert.ok(report);
  report.openDetails();
  assert.ok(host.all().some(node => node.textContent.includes('Gerilim düşümü')));
  assert.ok(host.all().some(node => node.attributes['aria-label']?.includes('Tel bazında gerilim düşümü')));
  assert.ok(host.all().some(node => node.className === 'engineering-awg-mark'));
  assert.ok(host.all().some(node => node.textContent === 'Kalın tel · düşük AWG'));
  const range = sandbox.HDrc.check(s).analysis.find(item => item.type === 'contactRange' &&
    item.target.pinId === contact.id);
  assert.deepEqual([range.minAwg, range.value, range.maxAwg, range.fit, range.verified], [20, 22, 24, true, true]);
  const design = sandbox.HDrcConfig.designFingerprint(s);
  s.connectors[0].x = 1200;
  s.connectors[0].rotation = 180;
  assert.equal(sandbox.HDrcConfig.designFingerprint(s), design);
  forward.lengthMm = 1200;
  assert.notEqual(sandbox.HDrcConfig.designFingerprint(s), design);
});

