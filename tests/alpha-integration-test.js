const { strict: assert } = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const R = path.resolve(__dirname, '../app/src/renderer');
const modules = [
  'core/version.js', 'data/colors.js', 'data/contacts.js', 'data/crimpspec.js',
  'core/schema.js', 'core/numbering.js', 'core/project-file.js', 'core/migrate.js', 'core/wirerules.js',
  'render/symbols.js', 'data/library.js', 'data/inserts.js', 'data/wirespec.js', 'data/cables.js',
  'data/teststd.js', 'core/cutlength.js', 'core/derive.js', 'core/drc.js', 'render/face.js'
];

function load(renderer, alpha) {
  const sandbox = { console };
  sandbox.window = sandbox;
  vm.createContext(sandbox);
  const scripts = alpha ? [...modules, 'core/assembly-impact.js', 'core/bench.js', 'core/history.js'] : modules;
  for (const script of scripts) {
    vm.runInContext(fs.readFileSync(path.join(renderer, script), 'utf8'), sandbox, { filename: script });
  }
  return sandbox;
}

function fixture({ HSchema: S, HDerive: D }) {
  const state = S.createEmpty();
  Object.assign(state.meta, {
    projectName: 'Sentetik QA · Ortak gövde',
    drawingNumber: 'QA-300A-WW', partNumber: 'QA-300A', revision: 'A'
  });
  const j1 = S.addConnector(state, { refDes: 'J1', faceLayout: 'circular', pinCount: 14, x: 90, y: 300, breakoutMm: 0 });
  const breakout = S.addNode(state, { type: 'breakout', refDes: 'BP1', x: 410, y: 300 });
  const node = { kind: 'node', refId: breakout.id };
  const trunk = S.addSegment(state, {
    refDes: 'S1', fromRef: { kind: 'connector', refId: j1.id }, toRef: node, lengthMm: 300
  });
  const wires = S.signalPins(j1).slice(0, 5).map((pin, index) => {
    const terminal = S.addTerminal(state, {
      type: index === 0 ? 'alligator' : index === 1 ? 'banana' : 'ferrule',
      refDes: 'E' + (index + 1), x: 780, y: 130 + 85 * index,
      partNumber: 'QA-END-' + (index + 1), ehsimStockNo: '000' + (index + 1)
    });
    const endB = { kind: 'terminal', refId: terminal.id };
    S.addSegment(state, { refDes: 'S' + (index + 2), fromRef: node, toRef: endB, lengthMm: 90 + index * 10 });
    return S.addWire(state, {
      endA: { kind: 'connector', refId: j1.id, pinId: pin.id }, endB, route: [breakout.id],
      lengthMode: 'segment', awg: '22', color: { base: index % 2 ? 'BU' : 'RD', stripe: '' },
      stripLengthAMm: 3, stripLengthBMm: 4, notes: 'Sentetik tel ' + (index + 1)
    });
  });
  const cover = S.addWireGroup(state, {
    refDes: 'B1', type: 'bundle', wireIds: wires.map(wire => wire.id), sleeveType: 'heatshrink'
  });
  cover.sleevePartNumber = 'QA-SLEEVE';
  S.syncWireLengths(state);
  D.syncAll(state);
  return { state, trunk, cover };
}

function check(label, operation) {
  operation();
  console.log('  ✓ ' + label);
}

const app = load(R, true);
const { HSchema: S, HBench: bench, HAssemblyImpact: impact, HProjectFile: mah, HMigrate: migrate } = app;
const read = json => mah.read(json, migrate.migrate).state;
const physicalKeys = state => JSON.stringify(state.wires.map(w => [w.id, w.endA, w.endB]));
const stringify = JSON.stringify;

check('A work order retains its frozen measurements across a confirmed physical change and a new order uses the new design', () => {
  const { state, trunk } = fixture(app);
  const design = stringify(state);
  const first = bench.createRun(state, 'QA-SERIAL-01');
  assert.equal(first.ok, true);
  assert.equal(stringify({ ...state, benchRuns: [] }), design, 'starting production must not modify the drawing or BOM');
  const oldSnapshot = stringify(first.run.snapshot);
  const oldEndpoints = physicalKeys(state);
  const before = state.wires.map(w => S.effectiveWireLength(state, w));
  const oldTestPlan = stringify(state.testPlan);
  const proposal = impact.preview(state, { segmentId: trunk.id, lengthMm: 360 });
  assert.equal(proposal.ok, true);
  assert.equal(proposal.wires.length, 5);
  assert.equal(proposal.covers.length, 1);
  assert.equal(proposal.covers[0].deltaMm, 60);
  assert.deepEqual(Array.from(state.wires, w => S.effectiveWireLength(state, w)), Array.from(before));
  assert.equal(impact.apply(state, proposal).ok, true);
  assert.deepEqual(Array.from(state.wires, w => S.effectiveWireLength(state, w)), Array.from(before, mm => mm + 60));
  assert.equal(physicalKeys(state), oldEndpoints);
  assert.equal(stringify(state.testPlan), oldTestPlan);
  const coverRows = state.bom.filter(row => row.autoKey?.startsWith('sleeve-group:'));
  assert.equal(coverRows.length, 1);
  assert.equal(coverRows[0].qty, 360);
  assert.equal(stringify(first.run.snapshot), oldSnapshot);
  const second = bench.createRun(state, 'QA-SERIAL-02');
  assert.equal(second.ok, true);
  const getCover = run => run.snapshot.tasks.find(task => task.kind === 'cover');
  assert.equal(getCover(first.run).target.coverMm, 300);
  assert.equal(getCover(second.run).target.coverMm, 360);
});

check('Serial progress and test evidence return in .mah along with a single dependent cover operation', () => {
  const { state } = fixture(app);
  const { run } = bench.createRun(state, 'QA-SERIAL-03');
  const tasks = run.snapshot.tasks;
  const cover = tasks.find(task => task.kind === 'cover');
  const wires = tasks.filter(task => task.kind === 'wire');
  assert.equal(wires.length, 5);
  assert.equal(cover.dependsOn.length, wires.length);
  assert.equal(bench.setTaskStatus(state, run.id, cover.id, 'done').ok, false);
  for (const wire of wires) {
    assert.equal(bench.setTaskStatus(state, run.id, wire.id, 'done', {
      cutMm: wire.target.cutMm, stripAMm: 3, stripBMm: 4
    }).ok, true);
  }
  assert.equal(bench.setTaskStatus(state, run.id, cover.id, 'done', { coverMm: 300 }).ok, true);
  assert.equal(bench.recordTest(state, run.id, wires[0].id, {
    source: 'external', result: 'pass', provider: 'Synthetic station', evidence: 'QA-only reading', resistanceOhm: 0.036
  }).ok, true);
  const restored = read(mah.stringify(state));
  const reopened = bench.getRun(restored, run.id);
  assert.equal(reopened.serial, run.serial);
  assert.equal(stringify(reopened.snapshot), stringify(run.snapshot));
  assert.equal(reopened.tests[0].result, 'pass');
  assert.equal(reopened.tests[0].resistanceOhm, 0.036);
  assert.equal(bench.completion(reopened, cover.id).actual.coverMm, 300);
  assert.equal(bench.setTaskStatus(restored, run.id, wires[0].id, 'pending').ok, false);
});

check('Undo and redo restore the physical change as one step while retaining the earlier serial record', () => {
  let { state, trunk, cover } = fixture(app);
  const { run } = bench.createRun(state, 'QA-HISTORY');
  const history = app.HHistory;
  history.init({ getState: () => state, applyState: next => { state = next; } });
  assert.equal(impact.apply(state, impact.preview(state, { segmentId: trunk.id, lengthMm: 360 })).ok, true);
  history.commit('montaj-fiziksel-degisiklik');
  assert.equal(history.status().depth, 2);
  assert.equal(history.undo(), true);
  assert.equal(S.groupCovering(state, S.findWireGroup(state, cover.id)).lengthMm, 300);
  assert.equal(bench.getRun(state, run.id).serial, 'QA-HISTORY');
  assert.equal(history.redo(), true);
  assert.equal(S.groupCovering(state, S.findWireGroup(state, cover.id)).lengthMm, 360);
});

check('The UI loads feature commands through the published drawing and production entry points', () => {
  const html = fs.readFileSync(path.join(R, 'index.html'), 'utf8');
  const main = fs.readFileSync(path.join(R, 'app.js'), 'utf8');
  assert.match(html, /data-tab="bench" data-page-group="production"/);
  assert.match(html, /id="benchPanel"/);
  for (const script of ['core/assembly-impact.js', 'core/bench.js', 'ui/assembly-impact.js', 'ui/bench.js']) {
    assert.ok(html.indexOf('src="' + script + '"') >= 0 && html.indexOf('src="' + script + '"') < html.indexOf('src="app.js"'));
  }
  assert.match(main, /HAssemblyImpactView\.mount\(boxEl/);
  assert.match(main, /HBenchUi\?\.init/);
  assert.equal(app.HVersion.APP_VERSION, '3.0.0');
  assert.equal(app.HVersion.DISPLAY_VERSION, '3.0.0');
});

if (process.argv[2]) {
  const prior = load(path.resolve(process.argv[2]), false);
  const priorVersion = prior.HVersion.APP_VERSION;
  const priorState = fixture(prior).state;
  priorState.bom.push({ id: 'qa-locked', locked: true, kind: 'other', partNumber: 'QA-EXTRA', qty: 3, ehsimStockNo: '00007' });
  const oldV2 = prior.HProjectFile.stringify(priorState, priorVersion);
  const oldV1 = prior.HProjectFile.stringify({
    schemaVersion: 1, meta: { projectName: 'Sentetik şema 1', revision: 'P' },
    connectors: [{ id: 'old-c', refDes: 'J1', pinCount: 1, pins: [{ id: 'old-p', num: 1, signal: 'STABLE' }] }],
    looseEnds: [{ id: 'old-lead', refDes: 'FE1', terminationType: 'Ring Terminal' }],
    wires: [{ id: 'old-w', endA: { kind: 'connector', refId: 'old-c', pinId: 'old-p' },
      endB: { kind: 'looseEnd', refId: 'old-lead' }, lengthMm: 260, notes: 'Şema 1 notu' }]
  }, '2.7.0');
  check('The verified ' + priorVersion + ' renderer writes legacy fixtures that 3.0.0 opens and rewrites without identity or material loss', () => {
    assert.ok(['2.31.8', '3.0.0-alpha', '3.0.0-alpha.1'].includes(priorVersion));
    for (const fixture of [oldV1, oldV2]) {
      const before = read(fixture);
      const after = read(mah.stringify(before));
      assert.equal(before.benchRuns.length, 0);
      assert.equal(physicalKeys(after), physicalKeys(before));
      assert.equal(stringify(after.connectors), stringify(before.connectors));
      assert.equal(stringify(after.bom), stringify(before.bom));
    }
    const v2 = read(oldV2);
    assert.equal(v2.bom.find(row => row.id === 'qa-locked').ehsimStockNo, '00007');
    assert.equal(v2.terminals[0].ehsimStockNo, '0001');
    assert.equal(v2.wireGroups[0].sleeveType, 'heatshrink');
    assert.equal(S.groupCovering(v2, v2.wireGroups[0]).lengthMm, 300);
    assert.equal(read(oldV1).wires[0].notes, 'Şema 1 notu');
  });
  if (process.argv[3]) {
    const folder = path.resolve(process.argv[3]);
    fs.writeFileSync(path.join(folder, 'QA-Bes-Tel-Ortak-Makaron-' + priorVersion + '.mah'), oldV2);
    fs.writeFileSync(path.join(folder, 'QA-Eski-Sema-1.mah'), oldV1);
  }
}
