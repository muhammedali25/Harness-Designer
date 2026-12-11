/* BOM P/N durumunu kütüphane, eski proje, ekran düzenlemesi ve CSV arasında sınar. */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const R = path.join(__dirname, '..', 'app', 'src', 'renderer');
function element(tag) {
  const events = new Map();
  return {
    tag, childNodes: [], textContent: '', style: {},
    set innerHTML(value) { if (!value) this.childNodes.length = 0; },
    appendChild(child) { this.childNodes.push(child); return child; },
    append(...children) { children.forEach(child => this.appendChild(child)); },
    replaceChildren(...children) { this.childNodes = [...children]; },
    addEventListener(name, handler) { events.set(name, handler); },
    setAttribute(key, value) { this[key] = value; },
    fire(name) { events.get(name)?.({ target: this }); }
  };
}
function descendants(node) { return [node, ...node.childNodes.flatMap(descendants)]; }

const storage = new Map();
const env = {
  console,
  document: { createElement: element, head: element('head') },
  localStorage: {
    getItem: key => storage.get(key) ?? null,
    setItem: (key, value) => { storage.set(key, value); },
    removeItem: key => { storage.delete(key); }
  }
};
env.window = env;
vm.createContext(env);
for (const file of [
  'core/version.js', 'data/colors.js', 'data/contacts.js', 'core/schema.js',
  'core/numbering.js', 'data/wirespec.js', 'data/library-imported.js', 'data/library-expanded.js',
  'data/library.js', 'data/teststd.js',
  'core/migrate.js', 'core/derive.js', 'core/demo.js', 'core/i18n.js', 'data/crimpspec.js', 'ui/bom.js', 'ui/crimp.js'
]) vm.runInContext(fs.readFileSync(path.join(R, file), 'utf8'), env, { filename: file });

const { HSchema, HLibrary, HContacts, HDerive, HDemo, HBom, HCrimp, HMigrate } = env;
const mates = state => state.bom.filter(row => row.autoKey?.startsWith('mate:'));
const contacts = state => state.bom.filter(row => row.autoKey?.startsWith('contact:'));

function wiredContacts() {
  const state = HSchema.createEmpty();
  const a = HSchema.addConnector(state, { refDes: 'J1', family: 'MIL-DTL-38999 III', gender: 'pin', pinCount: 1 });
  const b = HSchema.addConnector(state, { refDes: 'J2', family: 'MIL-DTL-38999 III', gender: 'pin', pinCount: 1 });
  const [p] = HSchema.signalPins(a), [q] = HSchema.signalPins(b);
  p.contactSize = q.contactSize = '22D';
  HSchema.addWire(state, { endA: { kind: 'connector', refId: a.id, pinId: p.id },
    endB: { kind: 'connector', refId: b.id, pinId: q.id }, awg: '24', lengthMm: 100 });
  return { state, p, q };
}
function t(name, fn) {
  fn();
  console.log('  ✓ ' + name);
}

t('Örnek karşılık şablonları P/N alanını doldurmaz ve CSV durumunda görülebilir', () => {
  const state = HDemo.build();
  HDerive.syncBom(state);
  const rows = mates(state);
  assert.equal(rows.length, 3);
  for (const row of rows) {
    const pn = HBom.partNumberPresentation(row, 'tr');
    assert.equal(pn.kind, 'template');
    assert.equal(row.partNumber, '');
    assert.equal(pn.value, '');
    assert.match(pn.text, /P\/N tamamlanmalı/);
    assert.match(pn.reference, /__/);
    const line = HBom.toCsv(state).split('\r\n')[state.bom.indexOf(row) + 1];
    assert.match(line, /P\/N tamamlanmalı/);
    assert.ok(line.includes(pn.reference), line);
    assert.ok(line.split(';')[3] === '""', line);
  }
});

t('Bir konektörün kendi P/N değeri karşılık için kullanılmaz ve eski otomatik satır kimliği korunur', () => {
  const state = HSchema.createEmpty();
  HSchema.addConnector(state, { refDes: 'J1', name: 'Özel gövde', partNumber: 'OWN-PN-1', pinCount: 2 });
  const autoKey = 'mate:yok:OWN-PN-1';
  state.bom.push({ id: 'old-mate', auto: true, locked: false, autoKey, partNumber: 'OWN-PN-1' });
  HDerive.syncBom(state);
  const [row] = mates(state);
  assert.equal(row.id, 'old-mate');
  assert.equal(row.autoKey, autoKey);
  assert.equal(row.partNumber, '');
  assert.equal(HBom.partNumberPresentation(row).kind, 'missing');
  assert.equal(HBom.partNumberPresentation(row).reference, '');
});

t('Kütüphanedeki tam biçimli karşılık P/N değeri doğrulama bekleyen adaydır', () => {
  const plug = HLibrary.addCustom({ id: 'qa-plug', name: 'Fiş', family: 'Faz2-QA', gender: 'pin', partPattern: 'PLUG-PN' });
  HLibrary.addCustom({ id: 'qa-socket', name: 'Priz', family: 'Faz2-QA', gender: 'socket', partNumber: 'MATE-12_3' });
  const state = HSchema.createEmpty();
  const conn = HSchema.addConnector(state, { refDes: 'J1', pinCount: 2 });
  HLibrary.applyToConnector(conn, plug);
  HDerive.syncBom(state);
  const [row] = mates(state);
  const pn = HBom.partNumberPresentation(row, 'en');
  assert.equal(pn.kind, 'candidate');
  assert.equal(pn.value, '');
  assert.equal(pn.reference, 'MATE-12_3');
  assert.match(pn.text, /Mate candidate/);
  assert.equal(HBom.undefOf(row).undef, true);
});

t('Kilitli eski kullanıcı satırı ve gövdedeki asıl P/N proje turunda korunur', () => {
  const state = HSchema.createEmpty();
  const c = HSchema.addConnector(state, { refDes: 'J1', pinCount: 2 });
  HLibrary.applyToConnector(c, HLibrary.findById('d38999-3-plug'));
  const pattern = c.partNumber;
  const locked = { id: 'locked', auto: true, locked: true, autoKey: 'mate:d38999-3-recep:D38999/24W__ __',
    partNumber: 'ORDER__PN-77', description: 'Elle yazılmış', notes: 'sakla', qty: 2, unit: 'adet' };
  state.bom.push(locked);
  const before = JSON.stringify(locked);
  const copy = HMigrate.migrate(JSON.parse(JSON.stringify(state)));
  HDerive.syncBom(copy);
  HDerive.syncBom(copy);
  assert.equal(JSON.stringify(mates(copy)[0]), before);
  assert.equal(HBom.partNumberPresentation(mates(copy)[0]).kind, 'selected');
  assert.equal(HBom.partNumberPresentation(mates(copy)[0]).value, locked.partNumber);
  assert.equal(copy.connectors[0].partNumber, pattern);
  assert.equal(HBom.partNumberPresentation(copy.bom.find(r => r.item === 'Konektör')).kind, 'template');
});

t('Kilitli eski yer tutucu saklanır ve sipariş P/N çıktısına geçmez', () => {
  const row = { id: 'kept', auto: true, locked: true,
    autoKey: 'mate:d38999-3-recep:D38999/24W__ __', partNumber: 'D38999/24W__ __' };
  const before = JSON.stringify(row);
  const pn = HBom.partNumberPresentation(row, 'tr');
  assert.equal(pn.kind, 'template');
  assert.equal(pn.value, '');
  assert.equal(pn.reference, row.partNumber);
  assert.equal(JSON.stringify(row), before);
});

t('Eski kilitli öz P/N saklanır, parça numarası hücresinde veya CSV’de ihraç edilmez', () => {
  const row = {
    id: 'old-locked-self', item: 'Karşılık Konektör', auto: true, locked: true,
    autoKey: 'mate:yok:LEGACY-OWN-PN', partNumber: 'LEGACY-OWN-PN'
  };
  const before = JSON.stringify(row);
  const pn = HBom.partNumberPresentation(row);
  assert.equal(pn.kind, 'missing');
  assert.equal(pn.value, '');
  assert.equal(pn.reference, '');
  assert.doesNotMatch(HBom.toCsv({ bom: [row] }), /LEGACY-OWN-PN/);
  assert.equal(JSON.stringify(row), before);
});

t('Eksik satır ve bilinmeyen P/N kökeni güvenli biçimde değerlendirilir', () => {
  assert.equal(HBom.partNumberPresentation(undefined).value, '');
  assert.equal(HBom.undefOf(undefined).noPn, true);
  const unknown = HBom.partNumberPresentation({ partNumber: 'USER__PN', pnHint: { kind: 'future' } });
  assert.equal(unknown.text, '');
  assert.equal(unknown.value, 'USER__PN');
});

t('Atanmış ve referans önerisi olan aynı kontak numarası BOM ve kıvırmada ayrı sayılır', () => {
  const { state, p } = wiredContacts();
  p.contactPN = HContacts.partNumberFor('22D', 'pin');
  HDerive.syncBom(state);
  const candidates = contacts(state);
  assert.equal(candidates.length, 2);
  const [assigned, suggested] = candidates;
  assert.equal(assigned.partNumber, p.contactPN);
  assert.equal(assigned.contactSources.entered, 'J1:1');
  assert.equal(suggested.partNumber, '');
  assert.equal(suggested.contactSources.suggested, 'J2:1');
  assert.equal(HBom.partNumberPresentation(suggested).reference, p.contactPN);
  assert.equal(HBom.toCsv(state).split('\r\n')[state.bom.indexOf(suggested) + 1].split(';')[3], '""');
  const crimp = HCrimp.buildRows(state);
  assert.deepEqual(Array.from(crimp, r => r.pnOrigin.kind), ['entered', 'suggested']);
  assert.equal(crimp[0].tool, '');
  assert.equal(HCrimp.contactSummary(crimp).length, 2);
  const csv = HCrimp.toCsv(state).split('\r\n');
  assert.equal(csv[1].split(';')[5], '"' + p.contactPN + '"');
  assert.equal(csv[2].split(';')[5], '""');
  assert.match(csv[2], /Referans önerisi/);
});

t('Eski otomatik kontak önerisi satır kimliğini korur; kilitli satır değişmez', () => {
  const { state } = wiredContacts();
  const reference = HContacts.partNumberFor('22D', 'pin');
  const old = { id: 'old-contact', auto: true, autoKey: 'contact:' + reference + ':22D:pin', partNumber: reference };
  state.bom.push(old);
  const locked = HMigrate.migrate(JSON.parse(JSON.stringify(state)));
  locked.bom[0].locked = true;
  const before = JSON.stringify(locked.bom[0]);
  HDerive.syncBom(locked);
  assert.equal(contacts(locked).length, 1);
  assert.equal(JSON.stringify(contacts(locked)[0]), before);
  HDerive.syncBom(state);
  const [row] = contacts(state);
  assert.equal(row.id, 'old-contact');
  assert.equal(row.qty, 2);
  assert.equal(row.partNumber, '');
  assert.equal(HBom.partNumberPresentation(row).reference, reference);
  HDerive.syncBom(state);
  assert.equal(contacts(state)[0], row);
});

t('Elle değiştirilen P/N eski katalog aleti ve stok bilgilerini taşımaz', () => {
  const { state, p } = wiredContacts();
  const record = { id: 'P-SOURCE', size: '22D', pinPN: 'CATALOG-P', tool: 'CAT-TOOL', ehsimStockNo: 'CAT-STOCK' };
  assert.equal(HContacts.assignPart(p, record, 'pin').ok, true);
  assert.equal(HCrimp.buildRows(state)[0].pnOrigin.kind, 'saved');
  assert.equal(HContacts.setManualPartNumber(p, ' CATALOG-P '), false);
  assert.equal(p.contactCatalogId, record.id);
  assert.equal(HContacts.setManualPartNumber(p, 'CUSTOM-P'), true);
  HDerive.syncBom(state);
  const [row] = contacts(state);
  assert.equal(row.partNumber, 'CUSTOM-P');
  assert.equal(row.ehsimStockNo, '');
  assert.equal(row.notes, '');
  assert.equal(p.contactCatalogId, undefined);
});

t('Açık uçlar çizelgeye girmez; lehimli ek için çekme değeri ve çoklu kesitli ek için sayısal şart uydurulmaz', () => {
  const state = HSchema.createEmpty();
  const splice = HSchema.addNode(state, { type: 'splice', method: 'crimp', refDes: 'SP-QA', partNumber: 'SPLICE-QA' });
  const soldered = HSchema.addNode(state, { type: 'splice', method: 'solder', refDes: 'SP-SOLDER' });
  const open = HSchema.addTerminal(state, { type: 'loose', refDes: 'E-OPEN' });
  const temporary = HSchema.addTerminal(state, { type: 'ring', refDes: 'E-TEMP' });
  const eyelet = HSchema.addTerminal(state, { type: 'ring', refDes: 'E-RING' });
  temporary.temporaryCableEnd = true;
  const node = entity => ({ kind: 'node', refId: entity.id });
  const end = entity => ({ kind: 'terminal', refId: entity.id });
  [
    [end(open), node(splice), '24'],
    [end(temporary), node(splice), '20'],
    [end(eyelet), node(soldered), '22']
  ].forEach(([endA, endB, awg]) => HSchema.addWire(state, { endA, endB, awg, lengthMm: 180 }));
  const rows = HCrimp.buildRows(state, { lang: 'en' });
  assert.deepEqual(Array.from(rows, row => row.refDes), ['E-RING', 'SP-QA', 'SP-SOLDER']);
  assert.match(rows[0].pull, /N/);
  assert.deepEqual(rows[1].awg.split(' / ').sort(), ['20', '24']);
  assert.equal(rows[1].pull, 'Specification required');
  const csv = HCrimp.toCsv(state);
  assert.match(csv, /SP-QA.*Şartname gerekli/);
  assert.doesNotMatch(csv, /E-OPEN|E-TEMP/);
  assert.match(csv, /SP-SOLDER.*Lehimli sonlandırma/);
  assert.equal(rows[2].pull, '—');
  assert.equal(rows[2].tool, '');
  assert.equal(rows[2].contactType, 'Solder termination');
});

t('Aynı parça numarasının tedarik kimlikleri ayrılır, otomatik ve elle kaydedilmiş satırlar korunur', () => {
  const state = HSchema.createEmpty();
  const add = (manufacturer, ehsimStockNo) => HSchema.addTerminal(state,
    { type: 'ring', partNumber: 'QA-SAME', manufacturer, ehsimStockNo });
  add('Maker A', 'STK-A');
  HDerive.syncBom(state);
  const legacy = state.bom[0];
  delete legacy.supplySource;
  legacy.notes = 'Preserve old BOM note';
  add('Maker B', 'STK-B');
  add('maker b', 'stk-b');
  add('Maker B', 'STK-C');
  add('Maker B', '');
  HDerive.syncBom(state);
  const rows = state.bom.filter(r => r.partNumber === 'QA-SAME');
  assert.equal(rows.length, 4);
  assert.equal(rows.find(r => r.ehsimStockNo === 'STK-A').id, legacy.id);
  assert.equal(legacy.notes, 'Preserve old BOM note');
  assert.equal(rows.find(r => r.ehsimStockNo === 'STK-B').qty, 2);
  assert.ok(rows.every(r => r.supplyConflict));
  const before = rows.map(r => r.id);
  HDerive.syncBom(state);
  assert.deepEqual(state.bom.map(r => r.id), before);
  assert.match(HBom.toCsv(state), /STK-A/);
  assert.match(HBom.toCsv(state), /STK-B/);
});

t('Beş açık uç BOM’a girmez, fiziksel topraklama saplaması bir kez girer', () => {
  const state = HSchema.createEmpty();
  for (let i = 0; i < 5; i++) HSchema.addTerminal(state, { type: 'loose' });
  HSchema.addNode(state, { type: 'breakout' });
  HSchema.addNode(state, { type: 'ground', partNumber: 'QA-STUD', massG: 2 });
  HDerive.syncBom(state);
  assert.equal(state.bom.length, 1);
  assert.equal(state.bom[0].partNumber, 'QA-STUD');
  assert.equal(state.bom[0].qty, 1);
});

t('Vidalı, yaylı ve lehimli uçların çizelgesinde sahte sıkma parçası veya çekme kuvveti yok', () => {
  const state = HSchema.createEmpty();
  const screw = HSchema.addConnector(state, { symbol: 'terminal-block', refDes: 'PCB-5.08', pinCount: 1 });
  const spring = HSchema.addConnector(state, { symbol: 'terminal-block-spring', refDes: 'QB-SPRING', pinCount: 1 });
  const solder = HSchema.addConnector(state, { refDes: 'QB-SOLDER', pinCount: 1 });
  solder.pins[0].contactStyle = 'solder-cup';
  for (const c of [screw, spring, solder]) {
    const loose = HSchema.addTerminal(state, { type: 'loose' });
    const endA = { kind: 'connector', refId: c.id, pinId: c.pins[0].id };
    HSchema.addWire(state, { endA, endB: { kind: 'terminal', refId: loose.id }, awg: '22', lengthMm: 100 });
  }
  HDerive.syncBom(state);
  assert.equal(state.bom.filter(r => r.autoKey.startsWith('contact:')).length, 0);
  const rows = HCrimp.buildRows(state, { lang: 'en' });
  assert.deepEqual(Array.from(rows, r => r.operation), ['screw','spring','solder']);
  assert.ok(rows.every(r => r.pull === '—' && !r.fromPin && !r.tool && !r.pn));
  assert.match(rows[0].contactType, /Screw clamp/);
  assert.doesNotMatch(HCrimp.toCsv(state), /57[.,]8/);
});

t('P/N girişinden sonra odak alanı, uyarı sayacı ve CSV durumu aynı anda güncellenir', () => {
  const state = HDemo.build();
  state.bom = [mates(state)[0]];
  const container = element('section');
  const edits = [];
  HBom.init({ container, getState: () => state, onChange() {}, onEdit: (label, group) => edits.push([label, group]) });
  HBom.render();
  const tr = descendants(container).find(n => n.className === 'bom-undef');
  assert.equal(descendants(tr).filter(n => n.tag === 'input').length, 0);
  const summary = descendants(container).find(n => n.className === 'panel-sub');
  assert.match(summary.textContent, /1 kalem TANIMSIZ/);
  const editButton = descendants(tr).find(n => n.className === 'bom-row-toggle');
  editButton.fire('click');
  const field = descendants(container).find(n => n.id === 'bom-edit-partNumber');
  field.value = 'MANUAL__PN-9';
  field.fire('input');
  assert.equal(descendants(container).find(n => n.id === 'bom-edit-partNumber'), field);
  assert.equal(tr.childNodes[3].childNodes[0].textContent, 'MANUAL__PN-9');
  assert.equal(tr.className, '');
  assert.doesNotMatch(summary.textContent, /TANIMSIZ/);
  assert.match(HBom.toCsv(state), /MANUAL__PN-9.*P\/N girilmiş/);
  assert.deepEqual(edits[0], ['bom-edition', 'bom:' + state.bom[0].id + ':partNumber']);
});

t('BOM eksik boyları tanır, bilinen miktarı ve kaynakları CSV ile birlikte gösterir', () => {
  const { state } = wiredContacts();
  const first = state.wires[0];
  first.lengthMm = 125.1234567;
  const second = HSchema.addWire(state, { endA: first.endA, endB: first.endB, awg: '24' });
  first.label = 'W-A';
  second.label = 'W-B';
  first.labelOverride = second.labelOverride = true;
  second.lengthMm = null;
  HDerive.syncBom(state);
  const row = state.bom.find(item => item.autoKey.startsWith('wire:'));
  assert.equal(row.qty, '');
  const detail = HDerive.detailsFor(state, row);
  assert.equal(detail.known, 125.1234567);
  assert.equal(detail.missing[0].label, 'W-B');
  assert.equal(detail.expected, '');
  assert.match(HBom.toCsv(state), /Bilinen ara toplam 125,123457 mm.*Boyu eksik · W-B/);
  const container = element('div');
  HBom.init({ container, getState: () => state, onChange: () => {} });
  HBom.render();
  descendants(container).filter(n => n.className === 'bom-row-toggle')[state.bom.indexOf(row)].fire('click');
  assert.ok(descendants(container).some(n => n.textContent === 'W-A · 125,123457 mm'));
  assert.ok(descendants(container).some(n => n.textContent === 'W-B · Boy belirsiz'));
});

t('Kilitli miktar ve birim korunur, hesabın tam hassasiyeti ayrı kalır', () => {
  const { state } = wiredContacts();
  const first = state.wires[0];
  first.lengthMm = 120.1234567;
  HDerive.syncBom(state);
  const row = state.bom.find(item => item.autoKey.startsWith('wire:'));
  assert.equal(row.qty, 120.1234567);
  Object.assign(row, { locked: true, qty: 0.5, unit: 'm' });
  const locked = JSON.stringify(row);
  first.lengthMm = 135.2345678;
  HDerive.syncBom(state);
  assert.equal(JSON.stringify(row), locked);
  assert.equal(HDerive.detailsFor(state, row).expected, 135.2345678);
  assert.match(HBom.quantityNotes(state, row, 'tr')[0], /135,234568 mm/);
  assert.match(HBom.toCsv(state), /;"0,5";"m";.*Hesaplanan miktar/);
});

t('Takılı yedek kontak, planlı tel kontağı ve yuvaya atanmamış tıpa ayrı görünür', () => {
  const state = HSchema.createEmpty();
  const a = HSchema.addConnector(state, { refDes: 'J1', family: 'MIL-DTL-38999 III', pinCount: 3 });
  const b = HSchema.addConnector(state, { refDes: 'J2', family: 'MIL-DTL-38999 III', pinCount: 1 });
  const [wired, spare, plug] = HSchema.signalPins(a);
  const [other] = HSchema.signalPins(b);
  wired.contactSize = spare.contactSize = other.contactSize = '22D';
  spare.contactInstalled = true;
  a.accessories.sealingPlug.qty = 3;
  a.accessories.sealingPlug.autoFill = false;
  HSchema.addWire(state, { endA: { kind: 'connector', refId: a.id, pinId: wired.id },
    endB: { kind: 'connector', refId: b.id, pinId: other.id }, lengthMm: 75 });
  HDerive.syncBom(state);
  const contactUses = contacts(state).flatMap(row => HDerive.detailsFor(state, row).uses);
  assert.equal(contactUses.find(use => use.pinId === spare.id)?.status, 'installed-spare');
  assert.equal(contactUses.find(use => use.pinId === wired.id)?.status, 'planned');
  const row = state.bom.find(item => item.autoKey.startsWith('plug:'));
  const { uses } = HDerive.detailsFor(state, row);
  assert.equal(row.qty, 3);
  assert.equal(uses.find(use => use.status === 'allocated-plug')?.pinId, plug.id);
  assert.equal(uses.find(use => use.status === 'extra-plug')?.amount, 2);
});

