const assert=require('assert/strict'),path=require('path'),fs=require('fs'),vm=require('vm');
const F=require('../app/src/renderer/core/project-file');
const {env:e}=require('../sunucu/kutuphane').loadCatalog(path.resolve(__dirname,'../app/src/renderer'));
vm.runInContext(fs.readFileSync(path.resolve(__dirname,'../app/src/renderer/core/migrate.js'),'utf8'),e);
let count=0;const t=(name,fn)=>{fn();count++;console.log('  ✓ '+name);};
t('Türkçe proje adı, revizyon ve yerel tarih/saat/milisaniye dosya adına girer',()=>{
 const state={meta:{projectName:'Şerit Kablo',revision:'B.2',date:'2000-01-01'}};
 assert.equal(F.fileName(state,new Date(2026,8,9,18,20,35,142),'a1b2c3d4'),'Şerit_Kablo_Rev-B.2_2026-09-09_18-20-35-142_a1b2c3d4.mah');
});
t('Aynı milisaniyede alınan 1000 dosyanın adı ayrı',()=>{
 const d=new Date(2026,8,9,0,0,0);const names=new Set(Array.from({length:1000},()=>F.fileName({meta:{}},d)));
 assert.equal(names.size,1000);
});
t('Windows için geçersiz işaretler ve aşırı uzun adlar güvenli hale gelir',()=>{
 const name=F.fileName({meta:{projectName:'../A:<B>/C\\D|?*\n'+ 'ı'.repeat(300),revision:' /A: B '}});
 assert.ok(!/[<>:"/\\|?*\u0000-\u001f]/.test(name));assert.ok(name.length<180);assert.ok(name.endsWith('.mah'));
 assert.match(F.fileName({meta:{revision:'-'}}),/_Rev-belirsiz_/);
});
t('.mah tüm 16 damar, konektör, tıpa, revizyon ve özel alanları taşır',()=>{
 const state=e.HSchema.createEmpty();state.meta.projectName='Türkçe Proje';state.meta.revision='C';
 e.HCables.createOpenCable(state,'3m-3365-16',{lengthMm:875});
 const c=e.HSchema.addConnector(state,{pinCount:4});c.accessories.sealingPlug.qty=4;
 state.extensionData={note:'Kullanıcı alanı'};
 const before=JSON.stringify(state),text=F.stringify(state,'2.21.0');assert.equal(JSON.stringify(state),before);
 const back=e.HMigrate.migrate(F.parse(text));assert.equal(back.wires.length,16);assert.equal(back.cables[0].lengthMm,875);
 assert.equal(back.connectors[0].accessories.sealingPlug.qty,4);assert.equal(back.meta.revision,'C');assert.equal(back.extensionData.note,'Kullanıcı alanı');
 assert.deepEqual(JSON.parse(JSON.stringify(back.revisionHistory)),JSON.parse(JSON.stringify(state.revisionHistory)));
});
t('Eski .json proje verisi ve UTF-8 BOM açılır',()=>{
 assert.equal(F.parse('\uFEFF'+JSON.stringify({connectors:[],wires:[],looseEnds:[]})).wires.length,0);
 assert.equal(e.HMigrate.migrate(F.parse(JSON.stringify(e.HSchema.createEmpty()))).schemaVersion,2);
});
t('Akım kapasitesi için seçilen montaj koşulu .mah içinde korunur', () => {
 const state = e.HSchema.createEmpty();
 for (const mode of ['auto', 'freeAir', 'bundled']) {
  state.electricalSettings = { ampacityInstallation: mode };
  const reopened = F.prepare(F.parse(F.stringify(state)), e.HMigrate.migrate);
  assert.equal(reopened.electricalSettings.ampacityInstallation, mode);
 }
});
t('Yanlış dosya, bozuk liste, prototip alanı ve gelecek şema reddedilir',()=>{
 ['null','[]','{}','{"records":[]}','{"connectors":{},"wires":[]}',
  '{"connectors":[null]}','{"connectors":[{"pins":{}}]}','{"connectors":[{"pins":[null]}]}','{"connectors":[],"schemaVersion":999}',
  '{"connectors":[],"__proto__":{}}'].forEach(x=>assert.throws(()=>F.parse(x)));
});
t('bozuk aksesuar yapıları reddedilir, eski düz buşon alanları taşınır',()=>{
 for (const accessories of ['invalid',[],{boot:'invalid'},{dustCover:[]}]) {
   assert.throws(()=>F.prepare({schemaVersion:2,connectors:[{refDes:'J1',accessories}],wires:[]},e.HMigrate.migrate),/J1/);
 }
 const previous=F.prepare({schemaVersion:1,connectors:[{refDes:'J1',bootType:'45° Buşon',pins:[]}],wires:[],looseEnds:[]},e.HMigrate.migrate);
 assert.equal(previous.connectors[0].accessories.boot.type,'angle45');
 const partial=F.prepare({schemaVersion:2,connectors:[{refDes:'J1',accessories:{boot:null}}],wires:[]},e.HMigrate.migrate);
 assert.equal(partial.connectors[0].accessories.boot.type,'none');
});
t('aynı varlık veya aynı konektörün pin kimliği iki kez kullanılamaz',()=>{
 const build=()=>({schemaVersion:2,connectors:[{id:'j1',refDes:'J1',pins:[{id:'p1',num:'1'}]}],wires:[]});
 const dup=build();
 dup.connectors.push({id:'j1',refDes:'J2',pins:[{id:'p2',num:'1'}]});
 assert.throws(()=>F.parse(JSON.stringify(dup)),/Yinelenen.+j1.*J1.*J2/);
 const pin=build();
 pin.connectors[0].pins.push({id:'p1',num:'2'});
 assert.throws(()=>F.prepare(pin,e.HMigrate.migrate),/Yinelenen.+p1.*J1-1.*J1-2/);
 const typed=build();
 typed.nodes=[{id:'j1',refDes:'BP1'}];
 assert.throws(()=>F.prepare(typed,e.HMigrate.migrate),/Yinelenen.+j1/);
});
t('geçerli taslak ve sahip bazlı eski pin kimliği açılır, kopuk uçlar ve rotalar reddedilir',()=>{
 const base={schemaVersion:1,connectors:[{id:'j1',refDes:'J1',pins:[{id:'1',num:'1'}]},
  {id:'j2',refDes:'J2',pins:[{id:'1',num:'1'}]}],looseEnds:[{id:'e1',refDes:'E1'}],
  wires:[{id:'w1',lengthMm:300,endA:{kind:'connector',refId:'j2',pinId:'1'},
   endB:{kind:'looseEnd',refId:'e1'},route:['j1']},{id:'draft',endA:null,endB:null}]};
 const opened=F.prepare(base,e.HMigrate.migrate);
 assert.equal(opened.wires[0].endA.pinId,'1');
 assert.equal(opened.wires[0].endB.refId,'e1');
 assert.equal(opened.wires[1].endA,null);
 for (const [modify, reason] of [
  [w=>{w.endA.refId='absent';},/Çözülemeyen uç/],
  [w=>{w.endA.pinId='absent';},/Çözülemeyen pin/],
  [w=>{w.route=['absent'];},/Çözülemeyen güzergâh/],
  [w=>{w.route='j1';},/Geçersiz tel güzergâhı/]
 ]) {
  const broken=structuredClone(base);modify(broken.wires[0]);
  assert.throws(()=>F.prepare(broken,e.HMigrate.migrate),reason);
 }
});
t('açılış özeti eski terminal listesini ve taşınan elle yerleştirme kayıtlarını sayar', () => {
 const raw={schemaVersion:1,meta:{revision:'B'},connectors:[{id:'j1',refDes:'J1',pins:[]}],
  looseEnds:[{id:'e1',refDes:'E1'}],wires:[],wireGroups:[],assemblyLayout:{positions:{'connector:j1':{x:12,y:4}}}};
 const result=F.read(F.stringify(raw,'2.0.0'), e.HMigrate.migrate);
 assert.equal(result.report.before.schema,1);
 assert.equal(result.report.after.schema,2);
 assert.equal(result.report.before.terminals,1);
 assert.equal(result.report.after.terminals,1);
 assert.equal(result.report.before.positions,1);
 assert.equal(result.report.after.positions,1);
 assert.equal(result.report.originalVersion,'2.0.0');
});
t('bilinmeyen tezgâh koleksiyonu korunurken sağlam çizim açılır', () => {
 const raw={schemaVersion:2,connectors:[{id:'j1',refDes:'J1',pins:[]}],wires:[],benchRuns:{rawRecord:'koru'}};
 const opened=F.read(F.stringify(raw,'3.0.0-alpha'), e.HMigrate.migrate);
 assert.equal(opened.state.connectors[0].id,'j1');
 assert.deepEqual(Array.from(opened.state.benchRuns),[]);
 assert.equal(opened.state.benchRecovery.rawRecord,'koru');
 assert.equal(opened.report.benchIssues[0].errors[0],'collection');
 const again=F.read(F.stringify(opened.state,'3.0.0-alpha.1'), e.HMigrate.migrate);
 assert.equal(again.state.benchRecovery.rawRecord,'koru');
});
t('yeni sürüm kopya koruması ön sürüm ve kararlı sürüm sırasını ayırır', () => {
 assert.equal(F.newerVersion('2.31.8','3.0.0-alpha.1'),false);
 assert.equal(F.newerVersion('3.0.0-alpha','3.0.0-alpha.1'),false);
 assert.equal(F.newerVersion('3.0.0a.1','3.0.0-alpha'),true);
 assert.equal(F.newerVersion('3.0.0-beta','3.0.0-alpha.1'),true);
 assert.equal(F.newerVersion('3.0.0','3.0.0-alpha.1'),true);
 assert.equal(F.newerVersion('3.0.0-alpha.10','3.0.0-alpha.2'),true);
 assert.equal(F.newerVersion('x','3.0.0-alpha'),false);
});
t('ondalık virgül ve nokta aynı, boş ölçü ve 0 ayrı, iki ayraç geçersiz', () => {
 assert.equal(F.userDecimal('12,5'),12.5);
 assert.equal(F.userDecimal('12.5'),12.5);
 assert.equal(F.userDecimal('0,0'),0);
 assert.equal(F.userDecimal('  '),null);
 assert.ok(Number.isNaN(F.userDecimal('1.234,5')));
 assert.ok(Number.isNaN(F.userDecimal('12 mm')));
});
console.log('✅ '+count+' MAH dosya testi geçti');
