const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const R=process.env.HARNESS_RENDERER||path.resolve(__dirname,'../app/src/renderer');
const {env:e}=require('../sunucu/kutuphane').loadCatalog(R);
['core/i18n.js','core/connectorfit.js','core/history.js','ui/connector-picker.js','ui/inspector.js'].forEach(f=>vm.runInContext(fs.readFileSync(path.join(R,f),'utf8'),e,{filename:f}));
const P=e.HConnectorPicker,S=e.HSchema;
let pass=0;function t(name,fn){fn();pass++;console.log('  ✓ '+name);}
const plain=v=>JSON.parse(JSON.stringify(v));
const records=[
 {id:'multi',name:'Dairesel Fiş',family:'D38999',manufacturer:'Ölçüm İmalat',partPattern:'D38999/26W__',commonPinCounts:[3,6,9],category:'circular-mil'},
 {id:'fixed',name:'Dokuz Pin',partPattern:'DE-9',fixedPinCount:9,commonPinCounts:[4],category:'dsub'},
 {id:'unknown',name:'Pin Sayısı Bilinmiyor',partPattern:'BİLİNMEYEN',category:'dsub'},
 {id:'jst',name:'JST PHR-2',manufacturer:'JST',partPattern:'PHR-2',commonPinCounts:[2],category:'rect-crimp'}
];
t('Türkçe I/İ/ı, aksan ve büyük-küçük harf aramada aynı davranır',()=>{
 assert.equal(P.fold('ÖLÇÜM İMALAT FİŞ'),'olcum imalat fis');assert.equal(P.searchEntries(records,{query:'olcum imalat'}).length,1);
 assert.equal(P.searchEntries(records,{query:'bilinmeyen'})[0].id,'unknown');
});
t('PN, ad, aile, üretici ve stok numarası birlikte aranabilir',()=>{
 assert.equal(P.searchEntries(records,{query:'D38999 /26w'})[0].id,'multi');
 assert.equal(P.searchEntries(records,{query:'jst phr-2'})[0].id,'jst');
 assert.equal(P.searchEntries([{id:'stock',ehsimStockNo:'EH-42'}],{query:'eh-42'})[0].id,'stock');
});
t('Pin filtresi yalnız açık kayıt sayısını eşler; aradeğer ve bilinmeyen uyum sayılmaz',()=>{
 assert.equal(P.searchEntries(records,{pinCount:4}).length,0);
 assert.deepEqual(plain(P.searchEntries(records,{pinCount:9}).map(r=>r.id)),['multi','fixed']);
});
t('Belirsiz pin sayısı isteğe bağlı görünür; bilinen uyumsuz sayı yine elenir', () => {
 const criteria={pinCount:'9',category:'dsub',includeUnknown:true};
 assert.deepEqual(plain(P.searchEntries(records,criteria).map(r=>r.id)),['fixed','unknown']);
 assert.equal(P.facetOptions(records,criteria,'category').get('dsub'),2);
 assert.deepEqual(plain(P.searchEntries(records,{...criteria,pinCount:2}).map(r=>r.id)),['unknown']);
 assert.equal(P.searchEntries(records,{...criteria,pinCount:'9.5'}).length,0);
});
t('Hatalı katalog değerleri pin kanıtı olarak görülmez; eski sayısal dizgiler okunur', () => {
 assert.deepEqual(plain(P.pinCounts({fixedPinCount:true,commonPinCounts:[null,true,[9],'4','0x5',4,7,257]})),[4,7]);
 assert.deepEqual(plain(P.pinCounts({fixedPinCount:'9',commonPinCounts:[4]})),[9]);
 assert.equal(P.searchEntries(records,{pinCount:'0x9',includeUnknown:true}).length,0);
 assert.deepEqual(plain(P.pinCounts({commonPinCounts:['9.0','1e1']})),[9,10]);
 assert.equal(P.searchEntries(records,null).length,records.length);
});
t('Sabit pin bilgisi çelişen tipik sayının önündedir; SH toplamı artırmaz',()=>{
 assert.deepEqual(plain(P.pinCounts(records[1])),[9]);
 const s=S.createEmpty(),c=S.addConnector(s,{pinCount:9});assert.equal(c.pins.length,10);
 assert.equal(P.searchEntries(records,{pinCount:S.signalPins(c).length}).length,2);
});
t('Pin filtresi temizlenince bilinmeyen ve farklı sayılı kayıtlar tekrar görünür',()=>{
 assert.equal(P.searchEntries(records,{pinCount:''}).length,4);assert.equal(P.searchEntries(records,{pinCount:null}).length,4);
});
t('Geçersiz pin filtresi tüm kataloğa sessizce düşmez',()=>{
 [-1,0,257,1.5,'yanlış','Infinity'].forEach(pinCount=>assert.equal(P.searchEntries(records,{pinCount}).length,0));
});
t('Arama ve kategori filtreleri birlikte uygulanır',()=>{
 assert.equal(P.searchEntries(records,{query:'D38999',category:'dsub'}).length,0);
 assert.equal(P.searchEntries(records,{query:'JST',pinCount:2,category:'rect-crimp'})[0].id,'jst');
});
t('Tam PN eşleşmesi öne gelir; katalog nesneleri sıralamada değişmez',()=>{
 const list=[{id:'broad',name:'Benzer',partPattern:'PHR-20'},{id:'exact',partPattern:'PHR-2'}],before=JSON.stringify(list);
 assert.equal(P.searchEntries(list,{query:'phr-2'})[0].id,'exact');assert.equal(JSON.stringify(list),before);
});
t('Birden çok numarası olan kayıtta tam P/N ilk, ayraçsız P/N erişilebilir', () => {
 const list = [{id:'long',partNumber:'PHR-20'}, {id:'pattern',partPattern:'PHR-2'},
   {id:'exact-match',partNumber:'PHR-2',partPattern:'PHR-2-K',basePartNumber:'PHR',family:'JST PH'}];
 assert.deepEqual(plain(P.searchEntries(list,{query:'PHR-2'}).map(r=>r.id)),['exact-match','pattern','long']);
 assert.equal(P.searchEntries(list,{query:'JST PHR2'})[0].id,'exact-match');
 assert.equal(P.searchEntries(list,{query:'PHR 2'}).includes(list[2]),true);
});
t('Dolu parça numarası desenin önüne geçer; pin yerleşim ailesi ve anahtarlama aranır', () => {
 const catalog=[
  {id:'pattern',partNumber:'P10__',insertFamily:'Series QA',shell:{keying:'D Key'}},
  {id:'part',partNumber:'P10',insertFamily:'Series QA',shell:{keying:'Special A'}}
 ];
 assert.deepEqual(plain(P.searchEntries(catalog,{query:'P10'}).map(r=>r.id)),['part','pattern']);
 assert.deepEqual(plain(P.searchEntries(catalog,{query:'series qa special a'}).map(r=>r.id)),['part']);
 assert.equal(P.compareFacts(catalog[0],catalog[1]).find(f=>f.key==='keying').different,true);
});
t('Aile, montaj, kontak ve kaynak filtreleri birlikte çalışır', () => {
 const list = [
   { ...records[0], id:'builtin', mountType:'plug', gender:'pin' },
   { ...records[0], id:'custom', custom:true, mountType:'plug', gender:'pin' },
   { ...records[0], id:'panel', family:'Diğer aile', custom:true, mountType:'receptacle', gender:'socket' }
 ];
 const criteria = { query:'olcum', pinCount:'9', category:'circular-mil',
   family:'D38999', mount:'plug', gender:'pin', source:'custom' };
 assert.deepEqual(plain(P.searchEntries(list,criteria).map(r=>r.id)),['custom']);
 assert.equal(P.facetOptions(list,criteria,'source').get('builtin'),1);
 assert.equal(P.facetOptions(list,criteria,'mount').has('receptacle'),false);
});
t('Kategori sayacı tüm kataloğu bir kez kapsar, eski kategorisiz kayıt kaybolmaz', () => {
 const all = e.HLibrary.all().concat([{ id:'legacy', category:'old-private-category' }, { id:'no-category' }]);
 const counts = P.facetOptions(all, {}, 'category');
 assert.equal([...counts.values()].reduce((total,count) => total + count,0),all.length);
 assert.equal(counts.get('__uncategorized__'),2);
 assert.deepEqual(plain(P.searchEntries(all,{category:'__uncategorized__'}).map(r=>r.id)),['legacy','no-category']);
});
t('Regex işaretleri kullanıcı aramasını çalıştırılabilir desen yapmaz',()=>{
 assert.equal(P.searchEntries(records,{query:'[.*('}).length,0);assert.equal(P.searchEntries([],{query:'x'}).length,0);
});
t('Karşılaştırma kesin P/N, pin sayısı ve montaj farklarını ayrı gösterir', () => {
 const a = { ...records[0], partNumber: 'PN-EXACT-1', fixedPinCount: 9, mountType: 'panel', gender: 'socket' };
 const b = { ...records[1], fixedPinCount: 9, mountType: 'cable', gender: 'socket' };
 const facts = Object.fromEntries(P.compareFacts(a,b).map(f => [f.key, f]));
 assert.equal(facts.exactPn.left, 'PN-EXACT-1'); assert.equal(facts.exactPn.right, '');
 assert.equal(facts.exactPn.different, false);
 assert.equal(facts.pattern.right, 'DE-9'); assert.equal(facts.pattern.different, true);
 assert.equal(facts.mount.different, true); assert.equal(facts.counts.different, false); assert.equal(facts.gender.different, false);
 assert.equal(facts.manufacturer.right, ''); assert.equal(facts.manufacturer.different, false);
});
t('Yeni seçici iki dilde aynı anahtarları kaydeder',()=>{
 assert.equal(e.HI18n.keyGaps().tr.length,0);assert.equal(e.HI18n.keyGaps().en.length,0);
 e.HI18n.setUiLang('en');assert.equal(P.t('title'),'Choose connector');e.HI18n.setUiLang('tr');assert.equal(P.t('title'),'Konektör seç');
});
function context(){let state=S.createEmpty(),changes=0,opened=null;
 const c=S.addConnector(state,{pinCount:9}),b=S.addConnector(state,{pinCount:1});
 S.addWire(state,{endA:{kind:'connector',refId:c.id,pinId:S.signalPins(c)[8].id},endB:{kind:'connector',refId:b.id,pinId:S.signalPins(b)[0].id},lengthMm:100});
 e.HHistory.init({getState:()=>state,applyState:s=>{state=s;}});
 e.HInspector.init({container:null,getState:()=>state,onChange:()=>{changes++;e.HHistory.commit('kutuphane');}});
 P.open=o=>{opened=o;};e.HInspector.openLibraryPicker(c.id);
 return {c,getState:()=>state,replace:()=>{state=S.createEmpty();},opened,changes:()=>changes};
}
t('Seçici mevcut sinyal pin sayısıyla açılır; açma/aramanın projeye yan etkisi yoktur',()=>{
 const c=context(),before=JSON.stringify(c.getState());assert.equal(c.opened.pinCount,9);
 P.searchEntries(records,{pinCount:c.opened.pinCount});assert.equal(JSON.stringify(c.getState()),before);assert.equal(c.changes(),0);
});
t('Kablolu pin kaybettiren seçim iptal edildiğinde eski proje aynen korunur',()=>{
 const c=context(),entry={id:'test2',name:'İki Pin',commonPinCounts:[2],symbol:'dsub',gender:'pin'};
 const before=JSON.stringify(c.getState());e.confirm=()=>false;const find=e.HLibrary.findById;e.HLibrary.findById=id=>id===entry.id?entry:find(id);
 assert.equal(c.opened.onSelect(entry),false);assert.equal(JSON.stringify(c.getState()),before);assert.equal(c.changes(),0);e.HLibrary.findById=find;
});
t('Aynı pinli kayıt tek işlemle uygulanır; kablolar korunur ve tek geri alma ile geri gelir',()=>{
 const c=context(),entry=e.HLibrary.findById('dsub-9')||e.HLibrary.all().find(r=>P.pinCounts(r).length===1&&P.pinCounts(r)[0]===9);
 assert.ok(entry);const before=JSON.stringify(c.getState());const ids=c.getState().wires.map(w=>w.id);
 assert.equal(c.opened.onSelect(entry),true);assert.equal(c.changes(),1);assert.deepEqual(c.getState().wires.map(w=>w.id),ids);
 e.HHistory.undo();assert.equal(JSON.stringify(c.getState()),before);
});
t('Seçici açıkken proje değişmişse veya kayıt silinmişse yanlış projeye uygulanmaz',()=>{
 const c=context(),entry=e.HLibrary.all()[0];c.replace();const before=JSON.stringify(c.getState());
 assert.equal(c.opened.onSelect(entry),false);assert.equal(JSON.stringify(c.getState()),before);
 const d=context();assert.equal(d.opened.onSelect({id:'silinmis-kayit'}),false);assert.equal(d.changes(),0);
});
t('Yeni modül tüketicilerinden önce yüklenir; dev katalog dropdown kaldırılmıştır',()=>{
 const html=fs.readFileSync(path.join(R,'index.html'),'utf8'),i=html.indexOf('src="ui/connector-picker.js"');
 assert.ok(i>0&&i<html.indexOf('src="ui/inspector.js"')&&i<html.indexOf('src="ui/diagram.js"'));
 const src=fs.readFileSync(path.join(R,'ui/inspector.js'),'utf8');assert.ok(!src.includes('const libOpts ='));assert.ok(src.includes('openLibraryPicker'));
});
console.log(`\n${pass} konektör seçici testi geçti.`);
