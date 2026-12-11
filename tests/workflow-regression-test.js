/* Kayıt, kesinti kurtarması ve kablo düzenlemesinin davranış testleri. */
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const assert = require('assert/strict');
const R = path.resolve(__dirname, '../app/src/renderer');
let pass = 0;
const test = async (name, fn) => { await fn(); pass++; console.log('  ✓ ' + name); };
const json = (x) => JSON.parse(JSON.stringify(x));

function runtime(app) {
  const storage = new Map(), idb = new Map(), remote = new Map(), projects = new Map(), calls = [];
  let nextProject = 0;
  let selected = [];
  const s = { console, Date, Math, JSON, Map, Set, Promise, AbortController, setTimeout, clearTimeout,
    setInterval: () => 1, clearInterval() {},
    localStorage: {
      getItem: (k) => storage.get(k) || null, setItem: (k,v) => storage.set(k,String(v)),
      removeItem: (k) => storage.delete(k), key: (i) => Array.from(storage.keys())[i],
      get length() { return storage.size; }
    },
    document: { addEventListener() {}, getElementById: () => null },
    confirm: () => true, addEventListener() {},
    HDiagram: { setSelection(item) { selected = item ? [item] : []; }, getSelections: () => selected.slice(),
      setSelections(items) { selected = items.slice(); }, fitToView() {}, cancelPending() {}, invalidateWarnings() {} },
    HHistory: { reset() {}, commit() {}, breakGroup() {} },
    HSunucu: {
      acik: () => true, ben: () => ({ uid: 'alice' }),
      kayitlar: () => [], stok: () => null,
      kilitBirak: async (id) => { calls.push(['release',id]); },
      projeAc: async (id) => ({ icerik: json(projects.get(id)), yazilabilir: true }),
      projeOlustur: async (state) => {
        const id = 'project-' + ++nextProject; projects.set(id,json(state)); calls.push(['create', id]);
        return { id, kunye: { ad: state.meta.projectName } };
      },
      projeKaydet: async (id,state) => { projects.set(id,json(state)); calls.push(['save',id]); },
      kurtarmaYaz: async (id,rec) => { remote.set(id,json(rec)); },
      kurtarmaListe: async () => ({ kayitlar: Array.from(remote, ([id,kayit]) => ({id,kayit})) }),
      kurtarmaSil: async (id) => { remote.delete(id); }
    }
  };
  s.window=s; vm.createContext(s);
  ['core/version.js','core/project-file.js','data/colors.js','data/contacts.js','data/crimpspec.js','core/schema.js',
    'core/numbering.js','data/library.js','data/inserts.js','data/wirespec.js','data/cables.js',
    'data/teststd.js','core/migrate.js','core/derive.js','core/drc.js','core/autosave.js','render/face.js',
    'core/mass.js','core/cutlength.js'].forEach((f) => vm.runInContext(fs.readFileSync(path.join(R,f),'utf8'),s));
  if(app) {
    s.testStore = idb;
    let code=fs.readFileSync(path.join(R,'app.js'),'utf8');
    code=code.replace('  window.HApp = {', `
      let renderFailure;
      renderAll = () => {
        if (!renderFailure) return;
        const error = renderFailure;
        renderFailure = null;
        throw error;
      };
      refreshMetaFields = setStatus = refreshDirtyIndicator = toast =
        updateAutosavePill = renderActiveTab = refreshStats = () => {};
      askValue = async () => 'Kopya';
      sunucuHedefSor = async () => 'sunucu';
      idbRun = async (mode, fn) => fn({
        put: (value,key) => { testStore.set(key,value); return key; },
        getAll: () => Array.from(testStore.values()),
        delete: (key) => { testStore.delete(key); return key; }
      });
      autosaveArmed = true;
      window.workflow = { loadState, newProject, openParsed, sunucuProjeAc, saveProject, downloadProject,
        markDirty, clearDirty, onChange, onEdit, runAutosave, recoveryRecords, emergencyRecovery, autosaveTick,
        getState, getStatus: () => ({dirty, sunucuProjeId, recoveryId, localSaveTarget}),
        drain: async () => { await recoveryQueue; await recoveryRemoteQueue.catch(() => {}); },
        failIdb: () => { idbRun = async () => null; },
        failNextRender: () => { renderFailure = Error('sentetik çizim hatası'); }
      };
      window.HApp = {`);
    vm.runInContext(code,s);
  }
  return Object.assign(s,{storage,idb,remote,projects,calls});
}

(async () => {
  await test('başarısız proje açma aktif modeli, seçimi, kilidi ve kurtarmayı korur', async () => {
    const s=runtime(true),w=s.workflow;
    const project=s.HSchema.createEmpty();
    project.meta.projectName='Önceki proje';
    s.projects.set('onceki',project);
    await w.sunucuProjeAc('onceki');
    const previous=w.getState();
    const terminal=s.HSchema.addTerminal(previous,{refDes:'E7'});
    s.HDiagram.setSelection({type:'terminal',id:terminal.id});
    w.onChange('terminal-ekle');
    await w.runAutosave();await w.drain();
    const oldStatus=json(w.getStatus());
    const drafts=Array.from(s.idb.entries());
    assert(drafts.length>0);
    const next=s.HSchema.createEmpty();
    next.meta.projectName='Yeni proje';
    w.failNextRender();
    assert.throws(()=>w.openParsed(next,null),/sentetik çizim hatası/);
    await w.drain();
    assert.equal(w.getState(),previous);
    assert.deepEqual(json(w.getStatus()),oldStatus);
    assert.deepEqual(Array.from(s.idb.entries()),drafts);
    assert.equal(s.HDiagram.getSelections()[0].id,terminal.id);
    assert(!s.calls.some(call=>call[0]==='release'));

    const broken=s.HSchema.createEmpty();
    s.HSchema.addConnector(broken,{refDes:'J7'}).accessories='invalid';
    s.projects.set('bozuk',broken);
    await w.sunucuProjeAc('bozuk');
    assert.equal(w.getState(),previous);
    assert.deepEqual(json(w.getStatus()),oldStatus);
    assert.deepEqual(s.calls.filter(call=>call[0]==='release'),[['release','bozuk']]);
  });
  await test('Pin kontak değişikliği BOM’a otomatik yansır; manuel kilitli satır korunur', () => {
    const s=runtime(true),w=s.workflow,st=s.HSchema.createEmpty();
    const c=s.HSchema.addConnector(st,{pinCount:2}),p=s.HSchema.signalPins(c)[0];
    st.bom.push({id:'manuel',locked:true,auto:false,partNumber:'KORU',qty:7});
    w.loadState(st,null);
    s.HContacts.assignPart(p,{id:'k1',pinPN:'CONTACT-1'},'pin');w.onChange('pin-katalog-kontak');
    assert.equal(w.getState().bom.find(r=>r.partNumber==='CONTACT-1').qty,1);
    p.contactPN='CONTACT-2';w.onEdit('pin-kontak-pn');
    assert.ok(!w.getState().bom.some(r=>r.partNumber==='CONTACT-1'));
    assert.equal(w.getState().bom.find(r=>r.partNumber==='CONTACT-2').qty,1);
    assert.equal(w.getState().bom.find(r=>r.id==='manuel').qty,7);
  });
  await test('16 damarlı flat: konektör yok, 650 mm, ayrı uçlar, bilinmeyen ürün verisi boş', () => {
    const s=runtime(), st=s.HSchema.createEmpty();
    const r=s.HCables.createOpenCable(st,'flat-16',{lengthMm:650});
    assert.equal(st.connectors.length,0); assert.equal(st.wires.length,16); assert.equal(st.terminals.length,32);
    assert.equal(new Set(st.terminals.map((t)=>t.id)).size,32);
    assert.ok(r.wires.every((w)=>w.lengthMm===650 && !w.awg));
    assert.equal(r.cable.partNumber,''); assert.equal(s.HContacts.suggestSize(''),null);
    assert.equal(s.HDrc.harnessGroups(st).length,1);
    const report=s.HDrc.check(st);
    assert.ok(!report.findings.some((f)=>f.ruleId==='harness-split' || f.msg.key==='drc.ruleFailed'));
    s.HDerive.syncBom(st);
    assert.equal(st.bom.filter((r)=>r.item==='Çok Damarlı Kablo')[0].qty,650);
    assert.ok(!st.bom.some((r)=>r.item==='Terminal'));
    assert.equal(s.HMigrate.migrate(json(st)).terminals[0].temporaryCableEnd,true);
  });
  await test('Damar taşıma tüm özellikleri korur, geçici ucu kaldırır, dolu pini reddeder', () => {
    const s=runtime(), S=s.HSchema, st=S.createEmpty();
    const r=s.HCables.createOpenCable(st,'flat-16',{lengthMm:650});
    const c=S.addConnector(st,{pinCount:16});
    const w=r.wires[0], id=w.id, conductor=w.conductorId;
    const target={kind:'connector',refId:c.id,pinId:c.pins[0].id};
    assert.ok(S.reconnectWire(st,id,'endA',target).ok);
    c.breakoutMm = 20; c.stripLengthMm = 10;
    assert.equal(s.HCutLength.forWire(st,w).cutMm,650);
    assert.equal(s.HCutLength.forWire(st,w).fixedCut,true);
    assert.equal(st.terminals.length,31); assert.equal(w.id,id); assert.equal(w.conductorId,conductor); assert.equal(w.lengthMm,650);
    assert.equal(S.reconnectWire(st,r.wires[1].id,'endA',target).ok,false);
    assert.ok(S.disconnectWire(st,id,'endA')); assert.equal(st.wires.length,16); assert.equal(st.terminals.length,32);
    assert.equal(S.reconnectWire(st,id,'endA',w.endB).ok,false);
  });
  await test('Splice dört bağımsız kabloyu aynı elektriksel noktada kabul eder', () => {
    const s=runtime(), S=s.HSchema, st=S.createEmpty();
    const splice=S.addNode(st,{type:'splice'}), target={kind:'node',refId:splice.id};
    for(let i=0;i<4;i++) {
      const a=S.addTerminal(st,{}), b=S.addTerminal(st,{});
      const w=S.addWire(st,{endA:{kind:'terminal',refId:a.id},endB:{kind:'terminal',refId:b.id}});
      assert.ok(S.reconnectWire(st,w.id,'endB',target).ok);
    }
    assert.equal(S.wiresAtEntity(st,'node',splice.id).length,4);
    assert.ok(!s.HDrc.check(st).findings.some((f)=>['pin-multi-wire','splice-underused'].includes(f.ruleId)));
  });
  await test('Otomatik tıpa: DRC, BOM, yüz çizimi ve bağlantı değişimi aynı doluluğu kullanır', () => {
    const s=runtime(), S=s.HSchema, st=S.createEmpty();
    const c=S.addConnector(st,{pinCount:4});
    c.accessories.sealingPlug={autoFill:true,qty:0,partNumber:'TEST-PLUG'};
    assert.equal(S.sealingPlugStatus(st,c).plugged.length,4);
    const rules=()=>s.HDrc.check(st).findings.filter((f)=>['pin-unused','sealing-plug-missing'].includes(f.ruleId));
    assert.equal(rules().length,0);
    assert.ok(s.HFace.buildSvg(c,{state:st}).includes('fc-plugged'));
    const a=S.addTerminal(st,{}), b=S.addTerminal(st,{});
    const w=S.addWire(st,{endA:{kind:'terminal',refId:a.id},endB:{kind:'terminal',refId:b.id}});
    S.reconnectWire(st,w.id,'endA',{kind:'connector',refId:c.id,pinId:c.pins[0].id});
    assert.equal(c.accessories.sealingPlug.qty,3); assert.equal(rules().length,0);
    s.HDerive.syncBom(st); assert.equal(st.bom.find((r)=>r.partNumber==='TEST-PLUG').qty,3);
    c.accessories.sealingPlug.autoFill=false; c.accessories.sealingPlug.qty=2;
    assert.equal(S.sealingPlugStatus(st,c).unfilled.length,1);
    assert.deepEqual(Array.from(rules(), finding => finding.ruleId), ['sealing-plug-missing']);
    const spare = S.sealingPlugStatus(st,c).unfilled[0];
    spare.contactInstalled = true;
    assert.equal(rules().length,0);
    spare.contactInstalled = false;
    c.accessories.sealingPlug.autoFill=true; c.accessories.sealingPlug.partNumber='';
    assert.ok(s.HDrc.check(st).findings.some((f)=>f.ruleId==='part-number-missing' && f.message.includes('tıpası')));
  });
  await test('Farklı kaydet kopyayı etkinleştirir, sonraki kayıt kaynak projeye yazmaz', async () => {
    const s=runtime(true), w=s.workflow;
    await w.saveProject(false); const original=w.getStatus().sunucuProjeId;
    w.getState().meta.projectName='Değişiklik'; w.markDirty();
    await w.saveProject(true); const copy=w.getStatus().sunucuProjeId;
    assert.notEqual(copy,original); assert.equal(w.getState().meta.projectName,'Kopya');
    assert.notEqual(s.projects.get(original).meta.projectName,'Kopya');
    await w.saveProject(false); assert.equal(s.calls.filter((x)=>x[0]==='save').at(-1)[1],copy);
  });
  await test('Yeni proje ve diskten açma eski sunucu kimliğini bırakır', async () => {
    const s=runtime(true), w=s.workflow;
    await w.saveProject(false); const first=w.getStatus().sunucuProjeId;
    w.newProject(); assert.equal(w.getStatus().sunucuProjeId,null);
    await w.saveProject(false); assert.notEqual(w.getStatus().sunucuProjeId,first);
    w.openParsed(s.HSchema.createEmpty(),null);
    assert.equal(w.getStatus().sunucuProjeId,null); assert.equal(w.getStatus().localSaveTarget,true);
  });
  await test('Kayıt sürerken yapılan düzenleme kaydedildi diye işaretlenmez', async () => {
    const s=runtime(true), w=s.workflow; await w.saveProject(false);
    let done;
    s.HSunucu.projeKaydet=()=>new Promise((r)=>{done=r;});
    w.markDirty(); const saving=w.saveProject(false);
    w.getState().meta.projectName='Yanıt beklerken'; w.markDirty();
    done({}); await saving; assert.equal(w.getStatus().dirty,true);
  });
  await test('Sunucu yanıtı eskiyse yeni açık projeyi değiştirmez', async () => {
    const s=runtime(true), w=s.workflow; let done;
    s.HSunucu.projeOlustur=()=>new Promise((r)=>{done=r;});
    const saving=w.saveProject(false); w.newProject();
    done({id:'stale',kunye:{}}); await saving;
    assert.equal(w.getStatus().sunucuProjeId,null);
  });
  await test('Ağ kesilse de kurtarma yerelde kalır, sunucu projesi değişmez', async () => {
    const s=runtime(true), w=s.workflow; await w.saveProject(false);
    s.HSunucu.kurtarmaYaz=async()=>{throw Error('offline');};
    w.getState().meta.projectName='Kurtarılacak'; w.markDirty(); await w.runAutosave(); await w.drain();
    assert.equal(s.idb.size,1);
    assert.equal(JSON.parse(Array.from(s.idb.values())[0]).state.meta.projectName,'Kurtarılacak');
    assert.equal(s.calls.filter((x)=>x[0]==='save').length,0);
    w.emergencyRecovery(); assert.ok(Array.from(s.storage.keys()).some((k)=>k.startsWith('harness.recovery.')));
  });
  await test('IndexedDB kota hatası görünür yedeğe düşer, başka kullanıcı kaydı önerilmez', async () => {
    const s=runtime(true), w=s.workflow; w.failIdb(); w.markDirty(); await w.runAutosave(); await w.drain();
    assert.equal(s.idb.size,0); assert.ok(s.storage.size>0);
    const rec=json(Array.from(s.remote.values())[0]); rec.owner='bob'; rec.recoveryId='bob-session';
    s.remote.clear(); s.remote.set(rec.recoveryId,rec);
    assert.ok(!(await w.recoveryRecords()).some((r)=>r.owner==='bob'));
  });
  await test('Aralıksız ilk düzenleme on saniye dolunca kurtarılır', () => {
    const s=runtime(); assert.equal(s.HAutosave.planWrite({dirty:true,now:20000,lastEditAt:19999,firstEditAt:9000}).write,true);
  });
  await test('Seçili damarlar şerit kablo olur; farklı boylar değişmeden reddedilir', () => {
    const s=runtime(), S=s.HSchema, st=S.createEmpty();
    const wires=[S.addWire(st,{lengthMm:500}),S.addWire(st,{lengthMm:650})];
    const ids=wires.map((w)=>w.id);
    assert.equal(s.HCables.ribbonFromWires(st,ids).ok,false); assert.equal(st.cables.length,0);
    wires[1].lengthMm=500;
    assert.ok(s.HCables.ribbonFromWires(st,ids).ok);
    assert.equal(st.cables[0].type,'ribbon'); assert.ok(wires.every((w)=>w.cableId===st.cables[0].id));
  });
  await test('Açık kablonun son damarı silinince sahipsiz uç ve BOM kalemi kalmaz', () => {
    const s=runtime(), st=s.HSchema.createEmpty();
    s.HCables.createOpenCable(st,'flat-16',{lengthMm:650});
    st.wires.slice().forEach((w)=>s.HSchema.removeWire(st,w.id));
    assert.equal(st.terminals.length,0); assert.equal(st.cables.length,0);
    s.HDerive.syncBom(st); assert.equal(st.bom.length,0);
  });
  await test('.mah yerel yedeği sunucu bağını, kirli durumu ve kurtarmayı korur', async () => {
    const s=runtime(true),w=s.workflow;
    const files=[],blobs=[];s.Blob=Blob;
    s.setTimeout=(fn,delay)=>delay===30000?0:setTimeout(fn,delay);
    s.URL={createObjectURL:b=>{blobs.push(b);return 'blob:test';},revokeObjectURL(){}};
    s.document.body={appendChild(){}};
    s.document.createElement=()=>({click(){files.push({name:this.download,href:this.href});},remove(){}});
    w.loadState(s.HSchema.createEmpty(),null);await w.saveProject(false);
    const id=w.getStatus().sunucuProjeId;
    s.HCables.createOpenCable(w.getState(),'flat-16',{lengthMm:750});w.markDirty();
    await w.downloadProject();await w.drain();
    assert.equal(files.length,1);assert.ok(files[0].name.endsWith('.mah'));
    assert.equal(s.HProjectFile.parse(await blobs[0].text()).wires.length,16);
    assert.equal(w.getStatus().sunucuProjeId,id);assert.equal(w.getStatus().localSaveTarget,false);
    assert.equal(w.getStatus().dirty,true);assert.ok(s.idb.size>0);
    await w.saveProject(false);assert.ok(s.calls.some(c=>c[0]==='save'&&c[1]===id));
    const before=w.getState();assert.throws(()=>w.openParsed({library:[]},null));assert.equal(w.getState(),before);
  });
  console.log('✅ '+pass+' iş akışı testi geçti');
})().catch((e)=>{console.error(e);process.exitCode=1;});

