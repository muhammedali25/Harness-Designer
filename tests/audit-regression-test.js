/* Eleştirel mühendislik denetimi: yalnız başarı yolu değil, yanlış güven üreten
   girdiler ve kaydet/aç sonrası verinin korunması. HARNESS_RENDERER eski paketle
   aynı testleri çalıştırarak kusurların önceki sürümde varlığını kanıtlar. */
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const R = process.env.HARNESS_RENDERER || path.resolve(__dirname, '../app/src/renderer');
const {env:e} = require('../sunucu/kutuphane').loadCatalog(R);
['core/migrate.js','core/project-file.js','core/cutlength.js','core/derive.js','core/demo.js','core/drc.js','core/mass.js','core/cirris.js','core/history.js','ui/crimp.js'].forEach(f =>
  vm.runInContext(fs.readFileSync(path.join(R,f),'utf8'),e,{filename:f}));
const {HSchema:S,HContacts:C,HDerive:D,HMass:M,HMigrate:G,HCutLength:L,HCirris:Q} = e;
let pass=0,fail=0;
function t(name,fn){try{fn();pass++;console.log('  ✓ '+name);}catch(err){fail++;console.error('  ✗ '+name+'\n    '+err.message);}}
const plain=x=>JSON.parse(JSON.stringify(x));
function build(){const s=S.createEmpty(),a=S.addConnector(s,{pinCount:3}),b=S.addConnector(s,{pinCount:3});
 const wire=(ai,bi,opts={})=>S.addWire(s,Object.assign({endA:{kind:'connector',refId:a.id,pinId:S.signalPins(a)[ai].id},endB:{kind:'connector',refId:b.id,pinId:S.signalPins(b)[bi].id},lengthMm:1000,awg:'22'},opts));return {s,a,b,wire};}

t('Kütüphane kontağı kablosuz pine atanır ve BOM’da P/N, adet, stok, doğrulama izi taşır',()=>{
 const {s,a}=build(),p=S.signalPins(a)[0];
 const rec={id:'audit-contact',name:'Denetim kontağı',size:'22D',pinPN:'AUDIT-P',socketPN:'AUDIT-S',tool:'AUDIT-TOOL',positioner:'AUDIT-POS',ehsimStockNo:'STOK-1',custom:true,verified:false};
 assert.equal(C.assignPart(p,rec,'pin').ok,true);D.syncBom(s);
 const row=s.bom.find(r=>r.partNumber==='AUDIT-P');assert.ok(row);assert.equal(row.qty,1);assert.equal(row.ehsimStockNo,'STOK-1');assert.match(row.notes,/AUDIT-POS/);assert.ok(row.unverifiedLibrary);
 a.accessories.sealingPlug.autoFill=true;assert.equal(S.sealingPlugStatus(s,a).qty,2);
 assert.equal(M.projectMass(s).unknownItems.find(r=>r.kind==='contact').count,1);
});
t('Eksik cinsiyet P/N ataması reddedilir, pin verisi değişmez; SH kontağı atanamaz',()=>{
 const {a}=build(),p=S.signalPins(a)[0],before=JSON.stringify(p);
 assert.equal(C.assignPart(p,{id:'x',pinPN:'P'},'socket').ok,false);assert.equal(JSON.stringify(p),before);
 assert.equal(C.assignPart(a.pins.find(p=>p.isShell),{pinPN:'P'},'pin').ok,false);
});
t('Aynı pinde kontak + kablo tek kontak sayılır; bağlantısız monte kontak da sayılır',()=>{
 const {s,a,b,wire}=build();const p=S.signalPins(a)[0],p2=S.signalPins(a)[1];
 C.assignPart(p,{id:'x',pinPN:'AUDIT-P'},'pin');C.assignPart(p2,{id:'x',pinPN:'AUDIT-P'},'pin');wire(0,0);D.syncBom(s);
 assert.equal(s.bom.find(r=>r.partNumber==='AUDIT-P').qty,2);C.clearPart(p2);D.syncBom(s);assert.equal(s.bom.find(r=>r.partNumber==='AUDIT-P').qty,1);
});
t('Kontak seçimi JSON / taşıma ve geri al-yinele turunda korunur',()=>{
 const {s,a}=build(),p=S.signalPins(a)[0];let current=s;const hist=e.HHistory;hist.init({getState:()=>current,applyState:v=>{current=v;}});
 C.assignPart(p,{id:'x',pinPN:'P',positioner:'POS'},'pin');hist.commit('kontak');
 const restored=G.migrate(plain(s));assert.equal(S.signalPins(restored.connectors[0])[0].contactPN,'P');
 hist.undo();assert.equal(S.signalPins(current.connectors[0])[0].contactPN,'');hist.redo();assert.equal(S.signalPins(current.connectors[0])[0].contactPN,'P');
});
t('v2 taşıma girdiyi değiştirmez; kimlik, uzantı ve kilitli satırlar korunur',()=>{
 const raw={schemaVersion:2,meta:{projectName:'Eski'},connectors:[],wires:[],extension:{x:1},bom:[{id:'b1',locked:true,qty:7,partNumber:'ÖZEL'}]};
 const before=JSON.stringify(raw),s=G.migrate(raw);assert.equal(JSON.stringify(raw),before);assert.deepEqual(plain(s.extension),raw.extension);
 D.syncBom(s);assert.equal(s.bom.find(r=>r.id==='b1').qty,7);s.extension.x=9;assert.equal(raw.extension.x,1);
});
t('v1 özel alanlar üst düzey, konektör, pin, tel ve terminalde korunur',()=>{
 const raw={connectors:[{id:'c',pins:[{id:'p',num:'1',contactPN:'LEGACY-P',custom:{pin:1}}],custom:{conn:1}}],looseEnds:[{id:'t',terminationType:'Banana Plug',custom:{term:1}}],wires:[{id:'w',endA:{kind:'connector',refId:'c',pinId:'p'},endB:{kind:'looseEnd',refId:'t'},custom:{wire:1}}],custom:{project:1}};
 const s=G.migrate(raw);assert.deepEqual(plain(s.custom),raw.custom);assert.deepEqual(plain(s.connectors[0].custom),{conn:1});assert.deepEqual(plain(s.connectors[0].pins[0].custom),{pin:1});assert.equal(s.connectors[0].pins[0].contactPN,'LEGACY-P');assert.equal(s.wires[0].custom.wire,1);assert.equal(s.terminals[0].custom.term,1);assert.equal(s.wires[0].endB.refId,'t');
});
t('Gelecek/geçersiz şema sessizce eski sürüme çevrilmez',()=>{[3,99,'bozuk',-1,1.5].forEach(v=>assert.throws(()=>G.migrate({schemaVersion:v,connectors:[],wires:[]})));});
t('Eski projede boş meta/view alanları girdi değiştirilmeden tamamlanır',()=>{
 const raw={schemaVersion:2,meta:null,view:null,connectors:[],wires:[]};const s=G.migrate(raw);assert.equal(s.meta.docLang,'tr');assert.ok(s.view);assert.equal(raw.meta,null);
});
t('Eksik segment eski önbellek boyuyla kesim sonucu üretemez',()=>{
 const {s,wire}=build(),w=wire(0,0,{lengthMode:'segment',lengthMm:999});
 assert.equal(L.forWire(s,w).cutMm,null);assert.equal(M.wireMass(s,w).known,false);assert.equal(Q.analyze(s,{contactMilliOhm:10}).nets[0].limitOhm,null);
});
t('Segment değişince önbellek yenilenmeden kütle ve direnç güncel boyu kullanır',()=>{
 const {s,wire}=build(),w=wire(0,0,{massGPerM:10});S.syncSegments(s);w.lengthMode='segment';s.segments[0].lengthMm=2000;
 assert.equal(w.lengthMm,1000);assert.equal(M.wireMass(s,w).grams,20);
 assert.ok(Math.abs(Q.analyze(s,{contactMilliOhm:10}).nets[0].pathOhm-Q.wireOhm('22',2000))<0.000002);
});
t('Negatif, boş, sıfır ve sonsuz boy bilinen sıfır/negatif kütleye dönüşmez',()=>{
 const {s,wire}=build(),w=wire(0,0,{massGPerM:10});[null,'',0,-100,Infinity,'yanlış'].forEach(v=>{w.lengthMm=v;assert.equal(M.wireMass(s,w).known,false);});
});
t('Kütle tel başına yuvarlanmaz: 1000 kısa telde küçük kütle kaybolmaz',()=>{
 const {s,wire}=build();for(let i=0;i<1000;i++)wire(0,0,{lengthMm:1,massGPerM:1});assert.equal(M.projectMass(s).wires,1);
});
t('Kilit halkası, panel somunu, grommet ve etiket kütle bütçesine girer',()=>{
 const {s,a}=build();['lockRing','jamNut','grommet','label'].forEach(k=>Object.assign(a.accessories[k],{present:true,massG:2}));assert.equal(M.projectMass(s).accessories,8);
});
t('Karışık çap sonucu en büyük iki kablonun toplamından küçük olamaz',()=>{
 [[10,1],[2.64,1.75,1.14],[8,7,1,1]].forEach(ds=>{const sorted=ds.slice().sort((a,b)=>b-a);assert.ok(M.bundleODFromDiameters(ds)>=sorted[0]+sorted[1]-0.01);});
 assert.ok(Number.isFinite(M.bundleODFromDiameters([Infinity,2,1])));
});
t('Paralel dirençte en kısa yol eşdeğer dirençmiş gibi raporlanmaz',()=>{
 const {s,wire}=build();wire(0,0);wire(0,0);const n=Q.analyze(s,{contactMilliOhm:10}).nets[0];assert.equal(n.limitOhm,null);assert.equal(n.limitReason,'paralel-yol');
});
t('Bir dalın direnci bilinmiyorsa başka çiftin sayısı tüm ağ için limit olamaz',()=>{
 const s=S.createEmpty(),node=S.addNode(s,{type:'splice'});
 [1000,1000,0].forEach(lengthMm=>{const c=S.addConnector(s,{pinCount:1});S.addWire(s,{endA:{kind:'connector',refId:c.id,pinId:S.signalPins(c)[0].id},endB:{kind:'node',refId:node.id},lengthMm,awg:'22'});});
 assert.equal(Q.analyze(s,{contactMilliOhm:10}).nets[0].limitOhm,null);
});
t('Banana ve Krokodil yerleşik terminal tipi, sembol ve katalog kayıtlarında bulunur',()=>{
 for (const [type, label, english, recordId, symbol] of [
  ['banana', 'Banana', 'Banana Plug', 'banana-plug-4mm', 'banana-plug'],
  ['alligator', 'Krokodil', 'Alligator Clip', 'alligator-clip-test', 'alligator-clip']
 ]) {
  assert.equal(S.labelIn(S.TERMINAL_TYPES, type, 'tr'), label);
  assert.equal(S.labelIn(S.TERMINAL_TYPES, type, 'en'), english);
  const record=e.HLibrary.TERMINAL_LIBRARY.find(row=>row.id===recordId);
  assert.equal(record.terminalType, type);
  assert.equal(record.symbol, symbol);
  assert.ok(record.name.includes(label));
  assert.ok(e.HSymbols.SYMBOLS[symbol].label.includes(label));
 }
 const pomona=e.HLibrary.findById('pomona-1325-double-banana');
 assert.match(pomona.name,/Banana/);
 assert.equal(pomona.symbol,'banana-plug');
 assert.deepEqual(plain(pomona.commonPinCounts),[1]);
});
t('Eski Banana ve Krokodil .mah uçları kaydet/aç turunda tel kimliği ve sinyalleriyle korunur',()=>{
 const file=e.HProjectFile;
 const legacy=JSON.stringify({
  schemaVersion:1,
  connectors:[],
  looseEnds:[
   {id:'old-banana',refDes:'E1',terminationType:'Banana Plug',signal:'TEST_A'},
   {id:'old-clip',refDes:'E2',terminationType:'Alligator Clip',signal:'TEST_B'}
  ],
  wires:[{id:'old-wire',lengthMm:300,
   endA:{kind:'looseEnd',refId:'old-banana'},
   endB:{kind:'looseEnd',refId:'old-clip'}}]
 });
 const migrated=file.read(legacy,G.migrate).state;
 const reopened=file.read(file.stringify(migrated),G.migrate).state;
 assert.deepEqual(plain(reopened.terminals.map(({id,type,signal})=>[id,type,signal])),
  [['old-banana','banana','TEST_A'],['old-clip','alligator','TEST_B']]);
 const wire=reopened.wires.find(row=>row.id==='old-wire');
 assert.equal(wire.endA.refId,'old-banana');
 assert.equal(wire.endB.refId,'old-clip');
 assert.equal(wire.lengthMm,300);
});
t('Combo-D kodunun ilk sayısı toplam kavitedir, büyük kontaklar tekrar eklenmez',()=>{
 [['7w2',7,5],['11w1',11,10],['9w4',9,5],['17w5',17,12]].forEach(([id,total,signal])=>{
  const r=e.HLibrary.findById('dsub-combod-'+id);assert.deepEqual(plain(r.commonPinCounts),[total]);assert.ok(r.name.includes(signal+' Sinyal'));
 });
});
t('Özel kontağın boş mühendislik verisi genel boyut tablosundan uydurulmaz',()=>{
 const {a}=build(),p=S.signalPins(a)[0];C.assignPart(p,{id:'custom',pinPN:'P',size:'22D'},'pin');
 assert.equal(C.pinCompatible(p,'24'),null);assert.equal(C.pinCurrent(p),null);
 C.assignPart(p,{id:'custom',pinPN:'P',size:'22D',awgMin:26,awgMax:24,currentA:2},'pin');
 assert.equal(C.pinCompatible(p,'22'),false);assert.equal(C.pinCompatible(p,'24'),true);assert.equal(C.pinCurrent(p),2);
 const restored=G.migrate(plain({schemaVersion:2,connectors:[a],wires:[]}));assert.equal(C.pinCurrent(S.signalPins(restored.connectors[0])[0]),2);
});
t('Konektörün uç paylarından biri bilinmiyorsa kısmi kesim boyu verilmez',()=>{
 const {s,a,wire}=build(),w=wire(0,0);a.stripLengthMm=null;assert.equal(L.forWire(s,w).cutMm,null);
});
t('Özel kontakta soyma için kayıtlı konektör ayarı kullanılır; alet ve ölçü uydurulmaz',()=>{
 const {s,a,wire}=build(),p=S.signalPins(a)[0];wire(0,0);
 C.assignPart(p,{id:'custom',pinPN:'P'},'pin');let row=e.HCrimp.buildRows(s).find(r=>r.pin===p);
 assert.equal(row.size,'');assert.equal(row.strip,a.stripLengthMm+' mm');assert.equal(row.tool,'');assert.equal(row.positioner,'');
 a.stripLengthMm=null;assert.equal(e.HCrimp.buildRows(s).find(r=>r.pin===p).strip,'—');
 C.assignPart(p,{id:'custom',pinPN:'P',stripLengthMm:4.5},'pin');row=e.HCrimp.buildRows(s).find(r=>r.pin===p);assert.equal(row.strip,'4.5 mm');
});

function catalogScenario() {
  const state = S.createEmpty();
  const connector = S.addConnector(state, { pinCount: 1 });
  const terminal = S.addTerminal(state, { type: 'ring', signal: 'TEST_OUT', note: 'Terminal notu' });
  const pin = S.signalPins(connector)[0];
  pin.signal = 'TEST_IN';
  pin.note = 'Pin notu';
  const wire = S.addWire(state, {
    endA: { kind: 'connector', refId: connector.id, pinId: pin.id },
    endB: { kind: 'terminal', refId: terminal.id },
    awg: '22', lengthMm: 100, currentA: 8
  });
  return { state, pin, terminal, wire };
}

function catalogFixtures(run) {
  const before = e.localStorage;
  const memory = new Map();
  e.localStorage = {
    getItem: key => memory.get(key) ?? null,
    setItem: (key, value) => memory.set(key, String(value)),
    removeItem: key => memory.delete(key)
  };
  try {
    const lib = e.HLibrary;
    const contactA = lib.addCustomPart('contact', {
      id: 'qa-contact-a', name: 'Kontak A', pinPN: 'QA-PIN-A',
      size: '20', manufacturer: 'Üretici A', ehsimStockNo: 'A-STOK',
      tool: 'A-ALET', positioner: 'A-POZ', stripLengthMm: 8,
      awgMin: 24, awgMax: 20, currentA: 5
    });
    const contactB = lib.addCustomPart('contact', {
      id: 'qa-contact-b', name: 'Kontak B', pinPN: 'QA-PIN-B',
      tool: '', currentA: null
    });
    const terminalA = lib.addCustomPart('terminal', {
      id: 'qa-terminal-a', name: 'Terminal A', terminalType: 'ring', partNumber: 'QA-TERM-A',
      manufacturer: 'Üretici A', ehsimStockNo: 'A-TERM-STOK', crimpTool: 'A-TERM-ALET',
      stripLengthMm: 8, massG: 1, awgRange: '20–24', insulation: 'PVC', studSize: 'M3'
    });
    const terminalB = lib.addCustomPart('terminal', {
      id: 'qa-terminal-b', name: 'Terminal B', terminalType: 'ring', partNumber: 'QA-TERM-B',
      stripLengthMm: '', massG: null
    });
    run({ lib, contactA, contactB, terminalA, terminalB });
  } finally {
    e.localStorage = before;
  }
}

function mahRoundTrip(state) {
  const format = e.HProjectFile;
  return format.prepare(format.parse(format.stringify(state)), G.migrate);
}

function bomPart(state, partNumber) {
  const row = state.bom.find(item => item.partNumber === partNumber);
  assert.ok(row, partNumber);
  return row;
}

t('A→B kontak değişiminde eski stok, üretici, sıkma ve elektrik verisi BOM/DRC/kıvırmaya taşınmaz', () => {
  catalogFixtures(({ contactA, contactB }) => {
    const { state, pin, wire } = catalogScenario();
    assert.ok(C.assignPart(pin, contactA, 'pin').ok);
    D.syncBom(state);
    assert.equal(bomPart(state, 'QA-PIN-A').manufacturer, 'Üretici A');
    assert.equal(C.pinCurrent(pin), 5);
    assert.equal(e.HCrimp.buildRows(state).find(row => row.pin === pin).strip, '8 mm');
    assert.ok(e.HDrc.check(state).findings.some(item => item.ruleId === 'current-over-contact'));

    const reloaded = mahRoundTrip(state);
    const restoredPin = S.signalPins(reloaded.connectors[0])[0];
    assert.ok(C.assignPart(restoredPin, contactB, 'pin').ok);
    D.syncBom(reloaded);
    assert.equal(restoredPin.id, pin.id);
    assert.equal(restoredPin.signal, 'TEST_IN');
    assert.equal(restoredPin.note, 'Pin notu');
    assert.deepEqual(plain(reloaded.wires[0].endA), plain(wire.endA));
    assert.equal(restoredPin.contactCatalogId, contactB.id);
    assert.equal(restoredPin.contactStripLengthMm, null);
    assert.equal(C.pinCurrent(restoredPin), null);
    assert.equal(C.pinCompatible(restoredPin, '22'), null);
    const bom = bomPart(reloaded, 'QA-PIN-B');
    assert.equal(bom.manufacturer, '');
    assert.equal(bom.ehsimStockNo, '');
    assert.ok(!reloaded.bom.some(item => item.partNumber === 'QA-PIN-A'));
    assert.ok(!e.HDrc.check(reloaded).findings.some(item => item.ruleId === 'current-over-contact'));
    const crimp = e.HCrimp.buildRows(reloaded).find(row => row.pin === restoredPin);
    assert.equal(crimp.tool, '');
    assert.equal(crimp.positioner, '');
    assert.equal(crimp.strip, reloaded.connectors[0].stripLengthMm + ' mm');
  });
});

t('Terminal A→B değişimi tek geri alma adımıyla kimlik, bağlantı, not ve sinyali korur', () => {
  catalogFixtures(({ lib, terminalA, terminalB }) => {
    const { state, terminal, wire } = catalogScenario();
    lib.applyToTerminal(terminal, terminalA);
    D.syncBom(state);
    assert.equal(bomPart(state, 'QA-TERM-A').ehsimStockNo, 'A-TERM-STOK');

    let current = mahRoundTrip(state);
    const history = e.HHistory;
    history.init({ getState: () => current, applyState: value => { current = value; } });
    lib.applyToTerminal(current.terminals[0], terminalB);
    D.syncBom(current);
    history.commit('terminal B');
    const reloaded = mahRoundTrip(current);
    const restored = reloaded.terminals[0];
    assert.equal(restored.id, terminal.id);
    assert.deepEqual(plain(reloaded.wires[0].endB), plain(wire.endB));
    assert.equal(restored.signal, 'TEST_OUT');
    assert.equal(restored.note, 'Terminal notu');
    assert.equal(restored.catalogId, terminalB.id);
    assert.equal(restored.stripLengthMm, null);
    assert.equal(restored.massG, null);
    assert.equal(restored.crimpTool, '');
    assert.equal(restored.awgRange, '');
    assert.equal(restored.insulation, '');
    assert.equal(restored.studSize, '');
    const bom = bomPart(reloaded, 'QA-TERM-B');
    assert.equal(bom.manufacturer, '');
    assert.equal(bom.ehsimStockNo, '');
    assert.ok(!reloaded.bom.some(item => item.partNumber === 'QA-TERM-A'));
    const crimp = e.HCrimp.buildRows(reloaded).find(row => row.entity === restored);
    assert.equal(crimp.tool, '');
    assert.equal(crimp.strip, '—');
    history.undo();
    assert.equal(current.terminals[0].partNumber, 'QA-TERM-A');
    assert.equal(current.terminals[0].stripLengthMm, 8);
    assert.equal(bomPart(current, 'QA-TERM-A').ehsimStockNo, 'A-TERM-STOK');
    history.redo();
    assert.equal(current.terminals[0].partNumber, 'QA-TERM-B');
    assert.equal(current.terminals[0].stripLengthMm, null);
  });
});

t('B’nin boş alanları elle girilen, kaynak değeriyle aynı olan ve eski .mah alanlarını korur', () => {
  catalogFixtures(({ lib, contactA, contactB, terminalA, terminalB }) => {
    const { state, pin, terminal } = catalogScenario();
    assert.ok(C.assignPart(pin, contactA, 'pin').ok);
    lib.applyToTerminal(terminal, terminalA);
    delete pin.contactCatalogFields;
    delete terminal.catalogFields;
    // Eski dosyada işaret yoksa katalogdaki değerle farkı olan el girdisi tanınır.
    pin.contactStockNo = 'ELLE-KONTAK-STOK';
    terminal.insulation = 'ELLE-ETFE';
    C.setManualField(pin, 'crimpTool', 'A-ALET', 'contactCatalogFields', true);
    lib.setTerminalField(terminal, 'ehsimStockNo', 'A-TERM-STOK');
    lib.setTerminalField(terminal, 'stripLengthMm', 0);

    const reloaded = mahRoundTrip(state);
    const restoredPin = S.signalPins(reloaded.connectors[0])[0];
    const restoredTerminal = reloaded.terminals[0];
    assert.ok(C.assignPart(restoredPin, contactB, 'pin').ok);
    lib.applyToTerminal(restoredTerminal, terminalB);
    assert.equal(restoredPin.contactStockNo, 'ELLE-KONTAK-STOK');
    assert.equal(restoredPin.crimpTool, 'A-ALET');
    assert.equal(restoredPin.contactPositioner, '');
    assert.equal(restoredPin.contactManufacturer, '');
    assert.equal(restoredTerminal.insulation, 'ELLE-ETFE');
    assert.equal(restoredTerminal.ehsimStockNo, 'A-TERM-STOK');
    assert.equal(restoredTerminal.stripLengthMm, 0);
    assert.equal(restoredTerminal.crimpTool, '');
    assert.equal(restoredTerminal.manufacturer, '');
    D.syncBom(reloaded);
    assert.equal(bomPart(reloaded, 'QA-PIN-B').ehsimStockNo, 'ELLE-KONTAK-STOK');
    assert.equal(bomPart(reloaded, 'QA-TERM-B').ehsimStockNo, 'A-TERM-STOK');
  });
});

t('Kayıp eski katalog açık dosyayı değiştirmez; atamada yalnızca belirsiz alanlar uyarıya girer', () => {
  catalogFixtures(({ lib, contactA, contactB, terminalA, terminalB }) => {
    const { state, pin, terminal } = catalogScenario();
    assert.ok(C.assignPart(pin, contactA, 'pin').ok);
    lib.applyToTerminal(terminal, terminalA);
    delete pin.contactCatalogFields;
    delete terminal.catalogFields;
    C.setManualField(pin, 'crimpTool', 'ELLE-ALET', 'contactCatalogFields', true);
    lib.setTerminalField(terminal, 'stripLengthMm', 0);
    lib.removeCustomPart('contact', contactA.id);
    lib.removeCustomPart('terminal', terminalA.id);

    const reloaded = mahRoundTrip(state);
    const restoredPin = S.signalPins(reloaded.connectors[0])[0];
    const restoredTerminal = reloaded.terminals[0];
    assert.equal(restoredPin.contactManufacturer, 'Üretici A');
    assert.equal(restoredTerminal.massG, 1);
    const contact = C.assignPart(restoredPin, contactB, 'pin');
    assert.ok(contact.ok);
    assert.ok(contact.uncertain.includes('contactManufacturer'));
    assert.ok(contact.uncertain.includes('currentA'));
    assert.ok(!contact.uncertain.includes('crimpTool'));
    let terminalFields;
    lib.applyToTerminal(restoredTerminal, terminalB, fields => { terminalFields = fields; });
    assert.ok(terminalFields.includes('massG'));
    assert.ok(terminalFields.includes('ehsimStockNo'));
    assert.ok(!terminalFields.includes('stripLengthMm'));
    assert.equal(restoredPin.contactManufacturer, '');
    assert.equal(restoredPin.crimpTool, 'ELLE-ALET');
    assert.equal(restoredTerminal.massG, null);
    assert.equal(restoredTerminal.stripLengthMm, 0);
  });
});

console.log(`\n${pass} başarılı, ${fail} başarısız`);process.exitCode=fail?1:0;
