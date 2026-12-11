'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const sandbox = {};
sandbox.window = sandbox;
vm.runInNewContext(fs.readFileSync(path.join(__dirname, '../app/src/renderer/ui/part-detail-motion.js'), 'utf8'), sandbox);
const M = sandbox.HPartDetailMotion;
const plain = value => JSON.parse(JSON.stringify(value));
let count = 0;
function check(label, fn) {
  fn();
  count++;
  console.log('✓ ' + label);
}

check('Ölçü alanı virgüllü ondalığı korur ve sayı dışı metni reddeder', () => {
  assert.equal(M.decimal('12,4'), 12.4);
  assert.equal(M.decimal(''), null);
  assert.equal(M.decimal('1,2.9'), null);
  assert.equal(M.decimal('1e3'), null);
});

check('Makaron hesabı iki mevcut ürün çapına ve kaynak referansına dayanır', () => {
  assert.deepEqual(plain(M.shrinkPlan('6,4', '3,2', 'Doc A · Rev B')),
    { expandedMinMm: 6.4, recoveredMaxMm: 3.2, source: 'Doc A · Rev B', ratio: 2 });
  assert.equal(M.shrinkPlan(6, 8, 'Doc A'), null);
  assert.equal(M.shrinkPlan(6, 3, ''), null);
  assert.equal(M.shrinkPlan(6, 0, 'Doc A'), null);
});

check('Kelepçe ofseti kaydedilmiş segment ölçüsünün dışına çıkamaz', () => {
  assert.deepEqual(plain(M.clampPlan('250', '125,5')), { lengthMm: 250, offsetMm: 125.5, position: .502 });
  assert.equal(M.clampPlan(250, 0).position, 0);
  assert.equal(M.clampPlan(250, 250).position, 1);
  for (const bad of [-1, 251, '']) assert.equal(M.clampPlan(250, bad), null);
  assert.equal(M.clampPlan(0, 0), null);
});

check('Kaynak yüzü koordinatları gerçek pin adlarına bağlanır ve kısmi harita üretilebilir', () => {
  assert.deepEqual(plain(M.pinMap('A;-12,5;4\r\nC;5.2;-2', ['A', 'B', 'C'])), [
    { label: 'A', x: -12.5, y: 4 }, { label: 'C', x: 5.2, y: -2 }
  ]);
  assert.equal(M.pinMap('A;0;1\nA;2;3', ['A']), null);
  assert.equal(M.pinMap('B;0;1', ['A']), null);
  assert.equal(M.pinMap('A;1', ['A']), null);
});

check('Doğrulanmış eşleşme iki tarafta da tekil kayıtlı pinler kullanır', () => {
  assert.deepEqual(plain(M.pinPairs('A;2\nC;1', ['A', 'B', 'C'], ['1', '2'])), [['A', '2'], ['C', '1']]);
  assert.equal(M.pinPairs('A;2\nB;2', ['A', 'B'], ['1', '2']), null);
  assert.equal(M.pinPairs('Y;2', ['A', 'B'], ['1', '2']), null);
  assert.equal(M.pinPairs('A;2;extra', ['A'], ['2']), null);
});

check('Yedek işareti bağlı damarı koparmaz ve ekranı yedek gruba almaz', () => {
  const cable = { id: 'c', conductors: [{ id: 'a' }, { id: 'b' }, { id: 's', isShield: true }] };
  const wires = [{ id: 'wire1', cableId: 'c', conductorId: 'a' },
    { id: 'wire2', cableId: 'different', conductorId: 'b' }];
  assert.deepEqual(plain(M.sparePlan(cable, wires, ['a', 's'])), [
    { pin: { id: 'a' }, spare: true, wires: [wires[0]] },
    { pin: { id: 'b' }, spare: false, wires: [] }
  ]);
});

check('Kaynak çizimi bağımsız sınır kutusuna oran korunarak sığar', () => {
  const points = M.sourcePoints([{ label: '1', x: 5, y: 0 }, { label: '2', x: 5, y: 10 }],
    { x: 100, y: 50, width: 180, height: 100 });
  assert.deepEqual(plain(points), [{ label: '1', x: 100, y: 0 }, { label: '2', x: 100, y: 100 }]);
});

class Element {
  constructor(tag) {
    this.tag = tag;
    this.children = [];
    this.attributes = {};
    this.listeners = {};
    this._value = '';
  }
  get value() { return this._value || (this.tag === 'select' && this.children[0] ? this.children[0]._value : ''); }
  set value(value) { this._value = String(value); }
  get isConnected() { return this.attached || Boolean(this.parent?.isConnected); }
  append(...nodes) {
    nodes.forEach(node => {
      this.children.push(node);
      if (typeof node === 'object') node.parent = this;
    });
  }
  replaceChildren(...nodes) { this.children.length = 0; this.append(...nodes); }
  setAttribute(key, value) { this.attributes[key] = value; }
  addEventListener(name, fn) { (this.listeners[name] ||= []).push(fn); }
  dispatch(name) { (this.listeners[name] || []).forEach(fn => fn()); }
  showModal() { this.setAttribute('open', ''); }
  close() { this.dispatch('close'); }
  remove() { if (this.parent) this.parent.children = this.parent.children.filter(item => item !== this); }
  focus() {}
  querySelector(query) { return find(this, node => (node.className || node.attributes.class || '') === query.slice(1)); }
}

function find(root, match) {
  if (typeof root !== 'object') return null;
  if (match(root)) return root;
  return root.children.map(item => find(item, match)).find(Boolean) || null;
}

function fixture() {
  const body = new Element('body');
  body.attached = true;
  sandbox.document = { body, createElement: tag => new Element(tag), createElementNS: (_, tag) => new Element(tag) };
  sandbox.HMotion = { reduced: () => true };
  sandbox.HLibrary = { matingForConnector: () => ({ name: 'Family candidate', confirmed: false }) };
  sandbox.HSchema = {
    signalPins: connector => connector.pins,
    hasSeparateContact: (_, pin) => !pin.integral,
    endpointInfo: (_, ref) => ({ short: ref?.refId || '—' })
  };
  sandbox.HFace = { computeLayout: connector => ({
    items: connector.pins.map((pin, i) => ({ pin, x: i * 20, y: 0 }))
  }) };
  const a = { id: 'J1', refDes: 'J1', partNumber: 'QA-A', shell: { keying: 'A' },
    mountType: 'receptacle', pins: [{ id: 'a1', num: 'A', contactPN: 'QA-C' }, { id: 'a2', num: 'B' }] };
  const b = { id: 'J2', refDes: 'J2', partNumber: 'QA-B', shell: { keying: 'A' },
    pins: [{ id: 'b1', num: '1' }, { id: 'b2', num: '2' }] };
  const segment = { id: 'seg', refDes: 'S1', lengthMm: 250, sleeveType: 'heatshrink', sleevePartNumber: 'QA-HS',
    fromRef: { kind: 'connector', refId: 'J1' }, toRef: { kind: 'connector', refId: 'J2' } };
  const cable = { id: 'W1', refDes: 'W1', conductors: [{ id: 'c1', num: '1' }, { id: 'c2', num: '2' }] };
  const state = { connectors: [a, b], segments: [segment], wires: [], cables: [cable] };
  const calls = [];
  const open = (category, type) => M.open({ category, type, lang: 'en', windowState: () => state,
    commit: label => calls.push(label) });
  const byLabel = (dialog, label) => {
    const owner = find(dialog, node => node.tag === 'label' && node.children[0]?.textContent === label);
    assert.ok(owner, label);
    return owner.children[1];
  };
  const save = dialog => find(dialog, node => node.tag === 'button' && node.textContent === 'Save and show').dispatch('click');
  return { a, b, segment, cable, state, calls, open, byLabel, save };
}

check('Kontakt ve panel çizimleri kaynakla açılır, azaltılmış hareket oynatmayı kapatır', () => {
  const f = fixture();
  const contact = f.open('faces', 'contact');
  f.save(contact);
  assert.equal(f.a.motionDetails, undefined);
  f.byLabel(contact, 'Document / drawing reference').value = 'QA-C document';
  f.byLabel(contact, 'Insertion side').value = 'rear';
  f.save(contact);
  assert.equal(f.a.motionDetails.contact.contactPN, 'QA-C');
  assert.ok(find(contact, node => node.tag === 'svg'));
  assert.equal(find(contact, node => node.tag === 'button' && node.textContent === 'Play').hidden, true);
  const panel = f.open('faces', 'panel');
  f.byLabel(panel, 'Panel reference').value = 'P-01';
  f.byLabel(panel, 'Fastener').value = 'nut';
  f.byLabel(panel, 'Connector installation side').value = 'front';
  f.byLabel(panel, 'Document / drawing reference').value = 'QA panel Rev B';
  f.byLabel(panel, 'Recorded panel thickness (mm, optional)').value = '2,5';
  f.save(panel);
  assert.equal(f.a.motionDetails.panel.thicknessMm, 2.5);
  assert.ok(find(panel, node => node.tag === 'svg'));
  panel.close();
});

check('Eşleşme ve kaynak yüzü aynı pin kimliklerini korur', () => {
  const f = fixture();
  const mating = f.open('faces', 'mating');
  f.byLabel(mating, 'Keying reference · J1').value = 'A-slot';
  f.byLabel(mating, 'Keying reference · Other connector').value = 'A-key';
  f.byLabel(mating, 'Document / drawing reference').value = 'QA pair document';
  f.byLabel(mating, 'Verified pin pairs (one A;B pair per line)').value = 'A;2\nB;1';
  f.save(mating);
  assert.equal(f.a.motionDetails.mating.matePN, 'QA-B');
  assert.equal(f.a.motionDetails.mating.rows, 'A;2\nB;1');
  const map = f.open('faces', 'catalog');
  f.byLabel(map, 'Document / drawing reference').value = 'QA panel drawing';
  f.byLabel(map, 'Pin points in document (one Pin;X;Y per line)').value = 'A;0;0\nB;1;2';
  f.save(map);
  assert.ok(find(map, node => node.tag === 'svg'));
  assert.equal(f.a.pins[1].id, 'a2');
  map.close();
});

check('Makaron ve kelepçe kaydedilir, kullanıcı konumu değiştirirken proje aynı kalır', () => {
  const f = fixture();
  const shrink = f.open('assembly', 'shrink');
  f.byLabel(shrink, 'Minimum expanded ID (mm)').value = '6';
  f.byLabel(shrink, 'Maximum recovered ID (mm)').value = '2';
  f.byLabel(shrink, 'Document / drawing reference').value = 'QA-HS catalog';
  f.save(shrink);
  assert.equal(f.segment.motionDetails.shrink.ratio, 3);
  const clamp = f.open('assembly', 'clamp');
  f.byLabel(clamp, 'Position from start (mm)').value = '125,5';
  f.save(clamp);
  assert.equal(f.segment.motionDetails.clamp.offsetMm, 125.5);
  const slider = find(clamp, node => node.type === 'range');
  slider.value = '75';
  slider.dispatch('input');
  assert.equal(f.segment.motionDetails.clamp.offsetMm, 125.5);
  f.save(clamp);
  assert.equal(f.segment.motionDetails.clamp.offsetMm, 187.5);
  assert.equal(f.segment.lengthMm, 250);
  clamp.close();
});

check('Yedek damar görünümü atamayı silmeden seçili damarı kaydeder', () => {
  const f = fixture();
  f.state.wires.push({ id: 'w', cableId: 'W1', conductorId: 'c1',
    endA: { refId: 'J1' }, endB: { refId: 'J2' } });
  const spare = f.open('assembly', 'spare');
  find(spare, node => node.type === 'checkbox').checked = true;
  f.save(spare);
  assert.deepEqual(plain(f.cable.motionDetails.spare.ids), ['c1']);
  assert.equal(f.state.wires[0].conductorId, 'c1');
  assert.ok(find(spare, node => node.textContent === '1 · Spare · J1 ↔ J2'));
  spare.close();
});

check('Ayrıntıların proje verisi .mah açılış ve yeniden kaydında korunur', () => {
  const renderer = path.resolve(__dirname, '../app/src/renderer');
  const { env } = require('../sunucu/kutuphane').loadCatalog(renderer);
  vm.runInContext(fs.readFileSync(path.join(renderer, 'core/migrate.js'), 'utf8'), env);
  const file = require('../app/src/renderer/core/project-file');
  const state = env.HSchema.createEmpty();
  const a = env.HSchema.addConnector(state, { pinCount: 3, partNumber: 'QA-J1' });
  const b = env.HSchema.addConnector(state, { pinCount: 3, partNumber: 'QA-J2' });
  const c = env.HSchema.addCable(state, { conductorCount: 3, type: 'multicore' });
  const segment = env.HSchema.addSegment(state, {
    fromRef: { kind: 'connector', refId: a.id }, toRef: { kind: 'connector', refId: b.id },
    lengthMm: 250, sleeveType: 'heatshrink', sleevePartNumber: 'QA-HS'
  });
  a.motionDetails = { catalog: { part: 'QA-J1', source: 'QA drawing', view: 'rear', coordinates: '1;0;0' } };
  c.motionDetails = { spare: { ids: [c.conductors[2].id] } };
  segment.motionDetails = { clamp: { offsetMm: 125.5, fromKey: 'connector:' + a.id + ':', toKey: 'connector:' + b.id + ':' },
    shrink: { part: 'QA-HS', productPN: 'QA-HS', expandedMinMm: 6, recoveredMaxMm: 2, source: 'QA-TD' } };
  const reopened = file.prepare(file.parse(file.stringify(state)), env.HMigrate.migrate);
  assert.deepEqual(plain(reopened.connectors[0].motionDetails), plain(a.motionDetails));
  assert.deepEqual(plain(reopened.cables[0].motionDetails), plain(c.motionDetails));
  assert.deepEqual(plain(reopened.segments[0].motionDetails), plain(segment.motionDetails));
});
console.log('✓ ' + count + ' parça hareketi veri kontrolü');
