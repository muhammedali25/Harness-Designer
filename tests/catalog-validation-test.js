/* Manufacturer-audit regressions. Internal validity is not a production approval. */
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'../app/src/renderer');
const {env:e,XML,records}=require('../sunucu/kutuphane').loadCatalog(root);
for(const f of ['core/derive.js','ui/crimp.js','core/drc.js','core/migrate.js','core/project-file.js'])vm.runInContext(fs.readFileSync(path.join(root,f),'utf8'),e,{filename:f});
let pass=0,fail=0;
function t(name,fn){try{fn();pass++;console.log('  ✓ '+name);}catch(err){fail++;console.log('  ✗ '+name+'\n      '+err.message);}}
const plain=v=>JSON.parse(JSON.stringify(v));
t('Her katalog kaydı XML veri sözleşmesini sağlar; kimlikler benzersizdir',()=>{
 const seen=new Set();for(const r of records){assert(!seen.has(r.kind+':'+r.id));seen.add(r.kind+':'+r.id);XML.validate(r,e);}
 assert.equal(records.length,818);
});
t('50 yeni kayıt kaynaklı, sipariş numaraları ve uygulama kimlikleri benzersiz',()=>{
 const documented=e.HLibraryDocumented;
 const added=[...documented.connectors,...e.HLibraryBenchCatalog,...documented.terminals,...documented.cables];
 assert.equal(added.length,50);
 const seen=new Set();
 for(const row of records) {
  const pn=row.data.partNumber?.replace(/[^a-z0-9]/gi,'').toUpperCase();
  if(!pn) continue;
  const key=row.kind+':'+pn;
  assert(!seen.has(key),row.id+' duplicate P/N');
  seen.add(key);
 }
 for(const item of added) {
  const record=records.find(row=>row.id===item.id);
  assert.equal(record.data.partNumber,item.partNumber);
  assert.equal(record.data.catalogVerification,'unverified');
  assert(record.data.checkedFields.includes('partNumber'));
  assert.match(record.data.source,/^https:\/\/(www\.te\.com|www\.neutrik\.com|www\.amphenolrf\.com|(?:www|catalog)\.belden\.com)\//);
 }
});
t('Tam P/N gövdeler doğru sıra sayısında çizilir ve eş sayılı karşılık gösterir',()=>{
 const a=e.HLibrary.findById('te-dt06-3s');
 const b=e.HLibrary.findById('te-282107-1');
 for(const [row,rows,fixedPn,matePn] of [[a,2,'DT06-3S','DT04-3P'],[b,1,'282107-1','282089-1']]) {
  const s=e.HSchema.createEmpty();
  const c=e.HSchema.addConnector(s,{pinCount:row.fixedPinCount});
  const ids=Array.from(e.HSchema.signalPins(c),p=>p.id);
  e.HLibrary.applyToConnector(c,row);
  assert.equal(c.partNumber,fixedPn);
  assert.deepEqual(Array.from(e.HSchema.signalPins(c),p=>p.id),ids);
  assert.equal(new Set(e.HFace.computeLayout(c).items.map(pin=>pin.y)).size,rows);
  const mate=e.HLibrary.matingFor(row);
  assert.equal(mate.pnHint.value,matePn);
  assert.equal(e.HLibrary.findById(mate.libraryId).fixedPinCount,row.fixedPinCount);
  assert.equal(mate.confirmed,false);
 }
 const one=e.HLibrary.findById('te-282079-2');
 const s=e.HSchema.createEmpty();
 const c=e.HSchema.addConnector(s,{pinCount:1});
 e.HLibrary.applyToConnector(c,one);
 assert.equal(e.HFace.computeLayout(c).kind,'circular');
 assert.equal(e.HSchema.signalPins(c).length,1);
 assert.equal(e.HSchema.shellPin(c),null);
});
t('Belden çiftleri ve dış çapı projeye taşınır; ekran sinyal damarı sayılmaz',()=>{
 const item=e.HCables.findById('belden-9844');
 assert.equal(item.awg,'24');
 assert.equal(item.odMm,9.91);
 assert.equal(item.impedanceOhm,120);
 assert.deepEqual(plain(item.conductors[6].color),{base:'WH',stripe:'BN'});
 const s=e.HSchema.createEmpty();
 const created=e.HCables.createOpenCable(s,item.id,{lengthMm:1250});
 const cable=s.cables[0];
 assert(created);
 assert.equal(cable.partNumber,'9844');
 assert.equal(cable.conductors.filter(d=>!d.isShield).length,8);
 assert.equal(cable.pairs.length,4);
 assert.equal(cable.odMm,9.91);
});
t('Eski aile kimliği, tel, kullanıcı stok no ve proje notu .mah döngüsünde korunur',()=>{
 const old=e.HSchema.createEmpty();
 const j=e.HSchema.addConnector(old,{pinCount:4});
 e.HLibrary.applyToConnector(j,e.HLibrary.findById('te-superseal15'));
 j.ehsimStockNo='000073';
 j.name='Kullanıcının gövde adı';
 const edge=e.HSchema.addTerminal(old,{type:'butt',partNumber:'KURUM-1'});
 const endA={kind:'connector',refId:j.id,pinId:e.HSchema.signalPins(j)[0].id};
 const w=e.HSchema.addWire(old,{endA,endB:{kind:'terminal',refId:edge.id},lengthMm:325,note:'Kullanıcı notu'});
 const p=e.HProjectFile.read(e.HProjectFile.stringify(old,'2.31.6'),e.HMigrate.migrate).state;
 assert.equal(p.connectors[0].libraryId,'te-superseal15');
 assert.equal(p.connectors[0].ehsimStockNo,'000073');
 assert.equal(p.connectors[0].name,j.name);
 assert.deepEqual(plain(p.wires[0].endA),endA);
 assert.equal(p.wires[0].id,w.id);
 assert.equal(p.wires[0].note,w.note);
 assert.equal(p.terminals[0].type,'butt');
 assert.equal(e.HLibrary.findTerminal('m83519-solder-sleeve').terminalType,'shield-term');
});
t('Tüm konektör pin seçenekleri kayıpsız çizilir; pinler ve konumları tekildir',()=>{
 let variants=0;
 for(const r of e.HLibrary.all())for(const n of r.commonPinCounts||[]){
  const s=e.HSchema.createEmpty(),c=e.HSchema.addConnector(s,{pinCount:n});e.HLibrary.applyToConnector(c,r);
  const ps=e.HFace.computeLayout(c).items.filter(x=>x.pin);
  assert.equal(ps.length,n,r.id+' '+n);assert.equal(new Set(ps.map(x=>x.pin.id)).size,n,r.id);
  assert.equal(new Set(ps.map(x=>x.x.toFixed(3)+':'+x.y.toFixed(3))).size,n,r.id+' duplicate position');variants++;
 }
 assert(variants>2900);console.log('      ('+variants+' pin seçeneği)');
});
t('Çok kontaklı eski coax kaydı hiçbir pini gizlemez',()=>{
 const s=e.HSchema.createEmpty(),c=e.HSchema.addConnector(s,{pinCount:4,faceLayout:'coax'});
 assert.equal(e.HFace.computeLayout(c).items.filter(x=>x.pin).length,4);
 assert(e.HFace.buildSvg(c).includes('ÜRETİCİ PİN HARİTASI DEĞİLDİR'));
});
t('Micro-D 51 ve 100 ile DD-78 sıra dağılımları üretici çizimlerini izler',()=>{
 for(const [layout,n,expected] of [['microd',51,[18,17,16]],['microd',100,[26,25,24,25]],['dsub3',78,[20,19,20,19]]]){
  const s=e.HSchema.createEmpty(),c=e.HSchema.addConnector(s,{pinCount:n,faceLayout:layout});
  const counts=new Map();for(const p of e.HFace.computeLayout(c).items)counts.set(p.y,(counts.get(p.y)||0)+1);
  assert.deepEqual([...counts.values()],expected);
 }
});
t('Seri I fiş, Seri III duvar prizi P/N deseniyle sunulmaz',()=>{
 assert.match(e.HLibrary.findById('d38999-1-plug').partPattern,/MS27467/);
 assert.match(e.HLibrary.findById('d38999-3-plug').note,/dişli/);
 assert.match(e.HLibrary.findById('d38999-3-recep').note,/somun/);
});
t('JST VH ailesine katalog dışı 12-pin seçeneği önerilmez',()=>{
 assert.deepEqual(plain(e.HLibrary.findById('jst-vh').commonPinCounts),[2,3,4,5,6,7,8,9,10,11]);
});
t('speakON XLR gibi çizilmez ve iki/dört kutuplu etiketleri korunur',()=>{
 for(const id of ['neutrik-nl2','neutrik-nl4fxx'])assert.notEqual(e.HLibrary.findById(id).symbol,'xlr');
 assert.deepEqual(plain(e.HLibrary.findById('neutrik-nl4fxx').numbering.customLabels),['1+','1-','2+','2-']);
});
t('Yerleşik olmak doğrulama değildir; aile karşılığı kesin eşleşme sayılmaz',()=>{
 assert(e.HLibrary.isUnverified(e.HLibrary.findById('jst-phr-2')));
 assert(e.HLibrary.isUnverified({verified:false}));assert(!e.HLibrary.isUnverified({verified:true}));
 assert.equal(e.HLibrary.matingFor(e.HLibrary.findById('d38999-3-plug')).confirmed,false);
});
t('Güç ve Micro-D için yanlış genel M39029 P/N ve aletleri önerilmez',()=>{
 for(const size of ['23','8','4','0']){
  const c=e.HContacts.info(size);assert.equal(c.pinPN,null);assert.equal(c.socketPN,null);assert.equal(c.tool,null);assert.equal(c.currentA,null);
 }
});
t('22D pim ve soket farklı konumlandırıcı kullanır; cinsiyetsiz öneri yapılmaz',()=>{
 assert.equal(e.HContacts.toolFor('22D','pin').positioner,'M22520/2-09');
 assert.equal(e.HContacts.toolFor('22D','socket').positioner,'M22520/2-07');
 assert.equal(e.HContacts.toolFor('22D').positioner,'');
});
function connected(family){const s=e.HSchema.createEmpty();const a=e.HSchema.addConnector(s,{pinCount:1,family}),b=e.HSchema.addConnector(s,{pinCount:1,family});
 const p=e.HSchema.signalPins(a)[0],q=e.HSchema.signalPins(b)[0];p.contactSize='22D';q.contactSize='22D';
 e.HSchema.addWire(s,{endA:{kind:'connector',refId:a.id,pinId:p.id},endB:{kind:'connector',refId:b.id,pinId:q.id},awg:'24',lengthMm:100});return{s,a,b,p,q};}
t('JST/USB/Seri II için boyuttan M39029 kontağı ve aleti uydurulmaz',()=>{
 for(const family of ['JST PH','USB Type-C','MIL-DTL-38999 Seri II','']){
  const {s}=connected(family);const rows=e.HCrimp.buildRows(s);assert(rows.length);
  rows.forEach(r=>{assert.equal(r.pn,'');assert.equal(r.tool,'');assert.equal(r.positioner,'');});
 }
});
t('Desteklenen MIL referansı çalışır ve elle girilen P/N korunur',()=>{
 const {s,p}=connected('MIL-DTL-38999 III');assert.equal(e.HCrimp.buildRows(s)[0].pn,'M39029/58-360');
 p.contactPN='USER-CONTACT';assert.equal(e.HCrimp.buildRows(s)[0].pn,'USER-CONTACT');
});
t('Eski hatalı referanslar uyarılır; proje değiştirilmez ve yanlış JST önerisi verilmez',()=>{
 const {s,a,p}=connected('JST PH');p.contactSize='4';p.contactPN='M39029/90-529';
 a.libraryId='d38999-1-plug';a.partNumber='D38999/20W__ __';const before=JSON.stringify(s);
 const findings=e.HDrc.checkRule(s,'catalog-reference-review');assert.equal(findings.length,2);
 assert.equal(JSON.stringify(s),before);
 p.contactPN='';const hints=e.HDrc.checkRule(s,'contact-pn-missing');
 assert(hints.every(f=>!String(f.hint).includes('M39029')));
});
console.log('\n'+(fail?'❌ ':'✅ ')+pass+' başarılı, '+fail+' başarısız\n');process.exit(fail?1:0);
