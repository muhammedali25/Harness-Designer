/* XML verisi, kütüphane güncellemesi ve çizimde kullanımın regresyon testleri. */
const assert=require('assert/strict'),path=require('path');
const {loadCatalog}=require('../sunucu/kutuphane');
const {env:e,XML,records}=loadCatalog(path.resolve(__dirname,'../app/src/renderer'));
const store=new Map();
e.localStorage={getItem:k=>store.get(k)||null,setItem:(k,v)=>store.set(k,String(v)),removeItem:k=>store.delete(k)};
const plain=o=>JSON.parse(JSON.stringify(o));
let passed=0;
async function test(name,fn){await fn();passed++;console.log('  ✓ '+name);}
const connector={kind:'connector',id:'xml-j1',data:{name:'Deneme & Türkçe <gövde>',category:'rect-crimp',symbol:'rect-housing',faceLayout:'row',gender:'socket',fixedPinCount:4,commonPinCounts:[4],shell:{present:false,groundable:false},numbering:{scheme:'numeric',order:'row'},massG:null,ehsimStockNo:'00123',note:'İlk satır\r\nİkinci satır "üç"'}};
(async()=>{
 await test('Tüm katalog kayıtları XML gidiş-dönüşünde aynı ve tekrarsız',()=>{
   assert.equal(records.length,818);const xml=XML.stringify(records),back=XML.parse(xml);
   const plan=XML.plan(back,records,{mode:'update',env:e});assert.equal(plan.counts.unchanged,records.length);assert.equal(plan.counts.error,0);
   assert.equal(XML.stringify(back),xml);
 });
 await test('Türkçe, özel karakterler, baştaki sıfır, false ve null kayıpsız',()=>{
   const r=XML.parse(XML.stringify([connector]));assert.deepEqual(plain(r[0]),connector);
 });
 await test('DTD/XXE, işleme yönergesi, bozuk kök ve gelecek sürüm reddedilir',()=>{
   ['<!DOCTYPE x [<!ENTITY x SYSTEM "file:///secret">]><wirex-library version="1"/>',
    '<wirex-library version="2"/>','<wirex-library version="1"><?tool run="yes"?></wirex-library>',
    '<wirex-library version="1"/><wirex-library version="1"/>',
    '<wirex-library version="1"><record></wirex-library>','<x:wirex-library version="1"/>'].forEach(x=>assert.throws(()=>XML.parse(x)));
 });
 await test('Yinelenen alan/nitelik, prototip ve bozuk sayı reddedilir',()=>{
   const wrap=body=>'<wirex-library version="1"><record kind="connector" id="x">'+body+'</record></wirex-library>';
   ['<field name="name">a</field><field name="name">b</field>','<field name="__proto__" type="object"/>',
    '<field name="a" name="b"/>','<field name="v" type="number">NaN</field>','<field name="name">&unknown;</field>'].forEach(x=>assert.throws(()=>XML.parse(wrap(x))));
   assert.throws(()=>XML.parse('<wirex-library version="1">'+ ' '.repeat(XML.MAX_BYTES)+'</wirex-library>'));
 });
 await test('Yinelenen kimlik ve farklı türde kimlik çakışması raporlanır',()=>{
   assert.equal(XML.plan([connector,connector],[],{mode:'update',env:e}).counts.error,1);
   assert.equal(XML.plan([{...connector,kind:'terminal'}],[connector],{mode:'update',env:e}).counts.error,1);
 });
 await test('Yerel ekleme tek yazmada yapılır, ikinci aktarım kopya üretmez',async()=>{
   const r=await e.HLibrary.importRecords([connector],'update');assert.equal(r.ok,true);
   assert.equal(e.HLibrary.findById('xml-j1').name,connector.data.name);
   assert.equal((await e.HLibrary.importRecords([connector],'update')).plan.counts.unchanged,1);
   assert.equal(e.HLibrary.all().filter(x=>x.id==='xml-j1').length,1);
 });
 await test('Güncelleme/koruma kipleri ve yerleşik kayıt üstyazımı kalıcıdır',async()=>{
   const change=plain(connector);change.data.name='Yeni ad';
   assert.equal((await e.HLibrary.importRecords([change],'skip')).plan.counts.skip,1);
   assert.equal(e.HLibrary.findById('xml-j1').name,connector.data.name);
   assert.equal((await e.HLibrary.importRecords([change],'update')).plan.counts.update,1);
   const builtin=plain(records.find(r=>r.id==='jst-phr-2'));builtin.data.note='Kurum notu';
   assert.equal((await e.HLibrary.importRecords([builtin],'update')).ok,true);
   assert.equal(e.HLibrary.findById('jst-phr-2').note,'Kurum notu');
   assert.equal(e.HLibrary.all().filter(r=>r.id==='jst-phr-2').length,1);
 });
 await test('Hatalı bir satır tüm aktarımı durdurur; kota hatası eski kayıtları korur',async()=>{
   const before=store.get(e.HLibrary.XML_STORE);
   const bad={...connector,id:'bad',data:{name:'Hatalı',fixedPinCount:0}};
   const good={...connector,id:'not-written'};
   assert.equal((await e.HLibrary.importRecords([good,bad],'update')).ok,false);assert.equal(store.get(e.HLibrary.XML_STORE),before);
   const write=e.localStorage.setItem;e.localStorage.setItem=()=>{throw Error('QuotaExceeded');};
   assert.equal((await e.HLibrary.importRecords([good],'update')).ok,false);e.localStorage.setItem=write;
   assert.equal(store.get(e.HLibrary.XML_STORE),before);
 });
 await test('Önizlemeden sonra değişen kayıt eski XML ile ezilmez',async()=>{
   const old=e.HLibrary.findById('xml-j1'),expected={'connector:xml-j1':XML.signature(old)};
   const changed=plain(connector);changed.data.name='Yeni güncelleme';await e.HLibrary.importRecords([changed],'update');
   const stale=await e.HLibrary.importRecords([connector],'update',expected);assert.equal(stale.ok,false);
   assert.equal(e.HLibrary.findById('xml-j1').name,'Yeni güncelleme');
 });
 await test('XML stok numarası sonradan düzenlenebilir ve sıfırlar korunur',async()=>{
   assert.equal(e.HLibrary.getStockNo('xml-j1'),'00123');e.HLibrary.setStockNo('xml-j1','00007');assert.equal(e.HLibrary.getStockNo('xml-j1'),'00007');
   e.HLibrary.setStockNo('xml-j1','');assert.equal(e.HLibrary.getStockNo('xml-j1'),null);
   // Eski sürümden kalan üstyazım yeni XML güncellemesini perdelemez.
   store.set(e.HLibrary.LS_STOCK,JSON.stringify({'xml-j1':'00007'}));
   assert.equal((await e.HLibrary.importRecords([connector],'update')).ok,true);
   assert.equal(e.HLibrary.findById('xml-j1').ehsimStockNo,'00123');
   assert.equal(e.HLibrary.getStockNo('xml-j1'),'00123');
   store.delete(e.HLibrary.LS_STOCK);
 });
 await test('Kablo içeri alma, menü araması ve 16 damar çizimi birlikte çalışır',async()=>{
   const cable={kind:'cable',id:'xml-flat16',data:{name:'Özel 16 damar',category:'flat',schemaType:'ribbon',conductorCount:16,awg:'26',partNumber:'TEST-16',shielded:false}};
   assert.equal((await e.HLibrary.importRecords([cable],'update')).ok,true);
   assert.ok(e.HCables.search('Özel 16').some(x=>x.id===cable.id));
   const state=e.HSchema.createEmpty(),made=e.HCables.createOpenCable(state,cable.id,{lengthMm:750});
   assert.ok(made);assert.equal(state.wires.length,16);assert.equal(state.connectors.length,0);
   assert.equal(state.cables[0].partNumber,'TEST-16');assert.ok(state.cables[0].conductors.every(c=>c.awg==='26'));
   assert.equal((await e.HLibrary.importRecords([cable],'update')).plan.counts.unchanged,1);
 });
 await test('Terminal aktarımı seçim API ve çizim kaydında kullanılır',async()=>{
   const r={kind:'terminal',id:'xml-terminal',data:{name:'Test açık uç',terminalType:'loose',partNumber:'TEST-END'}};
   assert.equal((await e.HLibrary.importRecords([r],'update')).ok,true);
   assert.equal(e.HLibrary.findTerminal(r.id).partNumber,'TEST-END');assert.ok(e.HLibrary.terminalsForType('loose').some(x=>x.id===r.id));
 });
 await test('Stok üstyazımı beş seçicide yeniden açılır, ikinci oturumdan silme eski seçimde kalmaz',()=>{
   const L=e.HLibrary;
   const ring=L.addCustomPart('terminal',{id:'qa-stock-terminal',name:'QA terminal',terminalType:'ring',ehsimStockNo:'QA-embedded'});
   const contact=L.addCustomPart('contact',{id:'qa-stock-contact',name:'QA contact',size:'22',pinPN:'QA-CONTACT'});
   const ids=[e.HLibraryExpanded[0].id,e.HCables.all().find(c=>c.schemaType==='coax').id,
     L.accessoryEntries('backshell')[0].id,ring.id,contact.id];
   const fresh=loadCatalog(path.resolve(__dirname,'../app/src/renderer')).env;
   fresh.localStorage=e.localStorage;
   const read=env=>[env.HLibrary.findById(ids[0]),env.HCables.findById(ids[1]),
     env.HLibrary.accessoryEntries('backshell').find(r=>r.id===ids[2]),
     env.HLibrary.findTerminal(ids[3]),env.HContacts.catalogParts().find(r=>r.id===ids[4])];
   ids.forEach((id,index)=>assert.equal(L.setStockNo(id,'00'+index),true));
   const cached=read(fresh);
   cached.forEach((entry,index)=>{
     assert.equal(entry.ehsimStockNo,'00'+index);
     assert.equal(fresh.HLibrary.getStockNo(entry.id),'00'+index);
   });
   const state=fresh.HSchema.createEmpty();
   const connector=fresh.HSchema.addConnector(state,{pinCount:1});
   const terminal=fresh.HSchema.addTerminal(state,{type:'ring'});
   const cable=fresh.HCables.createCable(state,ids[1]);
   assert.equal(cable.ehsimStockNo,'001');
   assert.equal(fresh.HLibrary.applyToTerminal(terminal,cached[3]).ehsimStockNo,'003');
   assert.equal(fresh.HContacts.assignPart(connector.pins[0],cached[4],'pin').ok,true);
   assert.equal(connector.pins[0].contactStockNo,'004');
   ids.forEach(id=>assert.equal(L.setStockNo(id,''),true));
   read(fresh).forEach(entry=>assert.equal(entry.ehsimStockNo || null,null));
   cached.forEach(entry=>assert.equal(fresh.HLibrary.currentStock(entry),null));
   const second=fresh.HSchema.addTerminal(state,{type:'ring'});
   assert.equal(fresh.HLibrary.applyToTerminal(second,cached[3]).ehsimStockNo,'');
   assert.ok(fresh.HLibraryXML.collect(fresh).filter(r=>ids.includes(r.id)).every(r=>r.data.ehsimStockNo===null));
 });
 await test('Referans kontak boyutu XML ile değiştirilemez',async()=>{
   const r=plain(records.find(r=>r.readOnly));r.data.currentA=999;
   assert.equal((await e.HLibrary.importRecords([r],'update')).ok,false);
 });
 await test('Yeni üretici kayıtları kaynaklıdır; 3M 16 damar 28 AWG korunur',()=>{
   assert.equal(e.HLibraryExpanded.length,102);
   e.HLibraryExpanded.forEach(c=>{XML.validate({kind:'connector',id:c.id,data:c},e);assert.ok(c.source.startsWith('https://www.jst-mfg.com/'));assert.equal(c.massG,null);});
   const state=e.HSchema.createEmpty();e.HCables.createOpenCable(state,'3m-3365-16',{lengthMm:650});
   assert.equal(state.cables[0].partNumber,'3365/16');assert.equal(state.wires.length,16);assert.ok(state.cables[0].conductors.every(c=>c.awg==='28'));
 });
 await test('Doğrulanmamış XML kaydı BOM ve CSV boyunca işaretli, onaydan sonra temiz',()=>{
   const fs=require('fs'),vm=require('vm'),root=path.resolve(__dirname,'../app/src/renderer');
   e.document.addEventListener=()=>{};
   ['data/teststd.js','core/derive.js','ui/bom.js'].forEach(f=>vm.runInContext(fs.readFileSync(path.join(root,f),'utf8'),e));
   const state=e.HSchema.createEmpty();e.HCables.createOpenCable(state,'xml-flat16',{lengthMm:700});
   e.HDerive.syncBom(state);const row=state.bom.find(r=>r.item==='Çok Damarlı Kablo');
   assert.equal(row.unverifiedLibrary,'W1');assert.match(e.HBom.undefOf(row).text,/DOĞRULANMAMIŞ/);
   assert.match(e.HBom.toCsv(state),/DOĞRULANMAMIŞ/);
   assert.ok(e.HLibrary.isUnverified({custom:true,sunucuDurum:'dogrulanmamis',verified:true}));
   assert.equal(e.HLibrary.isUnverified({custom:true,sunucuDurum:'dogrulanmis',verified:false}),false);
   const approved=Object.assign({},e.HCables.findById('xml-flat16'),{recordType:'cable',sunucuDurum:'dogrulanmis'});
   e.HSunucu={acik:()=>true,kayitlar:()=>[approved],stok:()=>null};
   e.HDerive.syncBom(state);assert.equal(row.unverifiedLibrary,'');
   delete e.HSunucu;
 });

 await test('Kota doluysa konektör ve özel parça ekleme başarısızdır, XML taslağı geri alınabilir',async()=>{
   const L=e.HLibrary;
   const save=e.localStorage.setItem;
   const baseline=JSON.stringify(Array.from(store.entries()));
   e.localStorage.setItem=()=>{throw new Error('QuotaExceededError');};
   let connectorDraft, terminalDraft;
   try{
     connectorDraft=await L.addCustomAsync({id:'qa-store-conn',name:'QA storage connector'});
     terminalDraft=await L.addCustomAsync({id:'qa-store-term',name:'QA storage terminal',terminalType:'ring'},'terminal');
     assert.equal(L.addCustom({name:'must fail'}),null);
     assert.equal(L.addCustomPart('terminal',{name:'must fail'}),null);
     assert.deepEqual(JSON.stringify(Array.from(store.entries())),baseline);
   } finally {e.localStorage.setItem=save;}
   assert.equal(connectorDraft.ok,false);
   assert.equal(terminalDraft.ok,false);
   assert.equal(connectorDraft.sebep,'storage');
   assert.equal(terminalDraft.sebep,'storage');
   assert.equal(L.findById('qa-store-conn'),null);
   assert.equal(L.findTerminal('qa-store-term'),null);
   const drafts=XML.parse(XML.stringify([connectorDraft.draft,terminalDraft.draft]));
   assert.equal((await L.importRecords(drafts,'update')).ok,true);
   assert.equal(L.findTerminal('qa-store-term').name,'QA storage terminal');
 });
 await test('Gövde boyutu uyuşmayan aksesuar uygulanmaz, belirsiz uyum ayrı değerlendirilir',async()=>{
   const L=e.HLibrary;
   const s=e.HSchema.createEmpty();
   const j=e.HSchema.addConnector(s,{pinCount:1});
   j.shell.size='01';
   const bad={kind:'backshell',id:'qa-unknown-body',data:{name:'QA incompatible',bodyType:'crocodile'}};
   const good={kind:'backshell',id:'qa-shell-sz',data:{name:'QA known size',bodyType:'backshell:straight',
     shellSizes:[99],partNumber:'QA-FIT99'}};
   const cover={kind:'backshell',id:'qa-cover',data:{name:'QA shell cover',bodyType:'cover',shellSize:'1',partNumber:'QA-COVER'}};
   const boot={kind:'backshell',id:'qa-boot',data:{name:'QA unknown boot',bodyType:'boot:straight'}};
   assert.equal((await L.importRecords([bad,good],'update')).ok,false);
   assert.ok(!L.accessoryEntries('backshell').some(record=>record.id===good.id));
   assert.equal((await L.importRecords([good,cover,boot],'update')).ok,true);
   const match=(kind,id)=>L.accessoryEntries(kind).find(record=>record.id===id);
   assert.equal(L.accessoryFit(j,match('backshell',good.id)),'mismatch');
   const before=JSON.stringify(j.accessories.backshell);
   assert.equal(L.applyToAccessory(j.accessories.backshell,'backshell',match('backshell',good.id),j),false);
   assert.equal(JSON.stringify(j.accessories.backshell),before);
   assert.equal(L.accessoryFit(j,match('cover',cover.id)),'fit');
   assert.equal(L.applyToAccessory(j.accessories.dustCover,'cover',match('cover',cover.id),j),true);
   assert.equal(L.accessoryFit(j,match('boot',boot.id)),'unknown');
 });
 await test('Katalog kaynak doğrulaması eski XML, 4 yerleşik kontak ve yetkisiz kaynak beyanını ayırır',async()=>{
   const old=records.map(record=>{const copy=plain(record);delete copy.data.catalogVerification;return copy;});
   assert.equal(XML.plan(old,records,{mode:'update',env:e}).counts.unchanged,records.length);
   const next=XML.parse(XML.stringify(records));
   assert.equal(next.filter(record=>record.kind==='contact'&&record.data.catalogVerification==='verified').length,4);
   const declared={kind:'terminal',id:'qa-claimed-verified',data:{name:'QA source marking',terminalType:'ring',partNumber:'QA-DECLARED',
     catalogVerification:'verified',checkedFields:['partNumber'],source:'https://example.test/document'}};
   assert.equal((await e.HLibrary.importRecords([declared],'update')).ok,true);
   const imported=e.HLibrary.findTerminal(declared.id);
   assert.equal(imported.catalogVerification,'verified');
   assert.equal(e.HLibrary.isUnverified(imported),true);
   const exported=XML.collect(e).find(record=>record.id===declared.id);
   assert.equal(exported.data.catalogVerification,'verified');
   assert.equal((await e.HLibrary.importRecords([exported],'update')).plan.counts.unchanged,1);
   assert.equal(XML.plan([{...declared,id:'qa-claimed-malformed',data:{...declared.data,catalogVerification:'approved'}}],
     [],{mode:'update',env:e}).counts.error,1);
 });
 await test('Biçim ve doğrulama hatasının İngilizce metni Türkçe tanılamadan bağımsızdır',()=>{
   assert.throws(()=>XML.parse('<wirex-library version="2"/>'), error=>
     /bekleniyor/.test(error.message) && /Expected a WIREx/.test(XML.errorText(error,'en')));
   const {rows}=XML.plan([{kind:'backshell',id:'unsupported',data:{name:'QA',bodyType:'ghost'}}],[],
     {mode:'update',env:e});
   assert.match(rows[0].reason,/desteklenmiyor/);
   assert.equal(XML.errorText(rows[0],'en'),'This accessory type is not supported in drawings.');
 });
 await test('Eksik kablo yapısı eşleşme değildir, belirli yapıda kayıt bulunmaması ayrı durumdur',()=>{
   const cable=e.HLibrary.addCustomPart('cable',{id:'qa-shape-unknown',name:'Cable with no construction data'});
   assert.ok(cable);
   const single={cableType:'single'};
   const known={cableType:'coax'};
   assert.equal(e.HCables.catalogAvailability(single,'wire').matches.length,0);
   assert.ok(e.HCables.catalogAvailability(single,'wire').unknown>0);
   assert.ok(e.HCables.catalogAvailability(known,'wire').matches.length>0);
 });
 await test('Elle terminal P/N değişimi BOM doğrulamasını kaldırır, proje alanları korunur',()=>{
   const L=e.HLibrary;
   const review={id:'qa-last-verified',name:'QA part',terminalType:'ring',partNumber:'QA-VERIFIED',
     manufacturer:'QA maker',stripLengthMm:8,verified:true};
   assert.ok(L.addCustomPart('terminal',review));
   const state=e.HSchema.createEmpty();
   const term=e.HSchema.addTerminal(state,{type:'ring',note:'Keep note',signal:'QA'});
   L.applyToTerminal(term,L.findTerminal(review.id));
   L.setTerminalField(term,'crimpTool','MANUAL');
   e.HDerive.syncBom(state);
   assert.equal(state.bom.find(row=>row.partNumber==='QA-VERIFIED').unverifiedLibrary,'');
   // Önceki sürümde kaydedilmiş uygunsuz eşleşme, açılışta veriyi silmeden işaretlenir.
   term.partNumber='QA-LEGACY-EDIT';
   e.HDerive.syncBom(state);
   assert.equal(state.bom.find(row=>row.partNumber==='QA-LEGACY-EDIT').unverifiedLibrary,term.refDes);
   assert.equal(term.catalogId,review.id);
   assert.equal(L.setTerminalField(term,'partNumber',' QA-NEW '),true);
   assert.equal(term.catalogId,undefined);
   assert.equal(term.catalogReferenceId,review.id);
   assert.equal(term.stripLengthMm,null);
   assert.equal(term.crimpTool,'MANUAL');
   assert.equal(term.note,'Keep note');
   assert.equal(term.signal,'QA');
   e.HDerive.syncBom(state);
   assert.equal(state.bom.find(row=>row.partNumber==='QA-NEW').unverifiedLibrary,term.refDes);
 });
 console.log('\n'+passed+' XML testi geçti.');
})().catch(e=>{console.error(e);process.exitCode=1;});
