/* .mah proje dosyası: mevcut proje şemasının UTF-8 JSON gösterimi.
 * Uzantı değişikliği eski .hwproj.json dosyalarının okunmasını engellemez. */
(function(root){
  'use strict';
  const EXTENSION='.mah';
  let sequence=0;
  function fileName(state,now,unique){
    const m=state&&state.meta||{},d=now||new Date();
    const part=(v,f,max)=>String(v||f).normalize('NFC').replace(/[<>:"/\\|?*\u0000-\u001f\u007f]/g,'_')
      .replace(/\s+/g,'_').replace(/^[. _]+|[. _]+$/g,'').slice(0,max).replace(/[. _]+$/g,'')||f;
    const pad=(v,n)=>String(v).padStart(n||2,'0');
    const date=d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate());
    const time=pad(d.getHours())+'-'+pad(d.getMinutes())+'-'+pad(d.getSeconds())+'-'+pad(d.getMilliseconds(),3);
    const cryptoApi=root.crypto||(typeof globalThis!=='undefined'&&globalThis.crypto);
    const token=unique||(cryptoApi&&cryptoApi.randomUUID?cryptoApi.randomUUID().slice(0,8):Math.random().toString(36).slice(2,10));
    // Sayaç aynı oturumda aynı milisaniyede alınan kopyaları da ayırır.
    const suffix=part(token,'kopya',12)+(!unique?'-'+(++sequence).toString(36):'');
    const rev=/^[\s—-]*$/.test(String(m.revision||''))?'belirsiz':m.revision;
    return part(m.projectName,'Harness-Projesi',90)+'_Rev-'+part(rev,'belirsiz',24)+'_'+date+'_'+time+'_'+suffix+EXTENSION;
  }
  function optionalObject(value,label){
    if(value!=null&&(typeof value!=='object'||Array.isArray(value)))throw Error('Proje alanı bozuk: '+label);
  }
  function validate(raw){
    if(!raw||typeof raw!=='object'||Array.isArray(raw)||
      !['connectors','wires','looseEnds'].some(k=>Array.isArray(raw[k])))throw Error('Geçerli bir WIREx proje dosyası seçin (.mah / .json).');
    if(raw.schemaVersion!=null&&(!Number.isInteger(Number(raw.schemaVersion))||Number(raw.schemaVersion)<1||Number(raw.schemaVersion)>2))
      throw Error('Bu proje şeması desteklenmiyor. Daha yeni uygulama sürümü gerekebilir.');
    if(raw.meta!=null&&(typeof raw.meta!=='object'||Array.isArray(raw.meta)))throw Error('Proje künyesi bozuk.');
    ['connectors','wires','looseEnds','terminals','nodes','components','cables','segments','bom','testPlan','revisionHistory','wireGroups'].forEach(k=>{
      if(raw[k]!=null&&(!Array.isArray(raw[k])||raw[k].some(x=>!x||typeof x!=='object'||Array.isArray(x))))throw Error('Proje listesi bozuk: '+k);
    });
    optionalObject(raw.view,'görünüm');
    optionalObject(raw.cutParams,'kesim payları');
    optionalObject(raw.electricalSettings,'elektriksel ayarlar');
    optionalObject(raw.assemblyLayout,'montaj yerleşimi');
    (raw.cables || []).forEach(cable => {
      if (cable.conductors != null && (!Array.isArray(cable.conductors) ||
          cable.conductors.some(c => !c || typeof c !== 'object' || Array.isArray(c)))) {
        throw Error('Kablo damar listesi bozuk: ' + (cable.refDes || cable.id || '?'));
      }
    });
    validateIds(raw);
    ['connectors','components'].forEach(k=>(raw[k]||[]).forEach(entity=>{
      if(entity.pins!=null&&(!Array.isArray(entity.pins)||entity.pins.some(p=>!p||typeof p!=='object'||Array.isArray(p))))
        throw Error('Proje pin listesi bozuk: '+(entity.refDes||entity.id||k));
    }));
    if(Number(raw.schemaVersion)>=2){
      (raw.connectors||[]).forEach(conn=>{
        const label=String(conn.refDes||conn.id||'konektör');
        optionalObject(conn.shell,label+' · gövde');
        optionalObject(conn.numbering,label+' · pin numaralandırma');
        optionalObject(conn.accessories,label+' · aksesuarlar');
        const parts=conn.accessories;
        if(parts) ['boot','backshell','dustCover','lockRing','jamNut','grommet','sealingPlug','label'].forEach(key=>
          optionalObject(parts[key],label+' · '+key));
      });
    }
    return raw;
  }
  const endpointCollections = Object.freeze({
    connector: 'connectors', terminal: 'terminals', node: 'nodes', component: 'components'
  });
  function validateIds(state){
    const ids = new Map();
    const kinds = [...Object.values(endpointCollections), 'looseEnds', 'cables', 'wires', 'segments', 'wireGroups'];
    // Şema 1'in taşınmış looseEnds listesi bir uyumluluk kopyası olabilir.
    if (Number(state.schemaVersion) >= 2 && Array.isArray(state.terminals)) kinds.splice(kinds.indexOf('looseEnds'), 1);
    function register(map, id, label){
      if (id == null || id === '') return;
      if (!['string','number'].includes(typeof id) || (typeof id === 'number' && !Number.isSafeInteger(id)))
        throw Error('Proje kimliği geçersiz: ' + label);
      if (map.has(id)) throw Error('Yinelenen proje kimliği: ' + id + ' (' + map.get(id) + ' / ' + label + ')');
      map.set(id, label);
    }
    kinds.forEach(kind => (state[kind] || []).forEach((entity, i) => {
      const label = String(entity.refDes || (kind + ' ' + (i + 1)));
      register(ids, entity.id, label);
      if (!Array.isArray(entity.pins)) return;
      const pins = new Map();
      entity.pins.forEach((pin, j) => {
        if (pin && typeof pin === 'object') register(pins, pin.id, label + '-' + (pin.num ?? j + 1));
      });
    }));
  }

  function validateReferences(state){
    const owners = new Map();
    Object.entries(endpointCollections).forEach(([kind, collection]) => {
      (state[collection] || []).forEach(entity => {
        if (entity.id == null || entity.id === '') return;
        const pins = Array.isArray(entity.pins) ? entity.pins.map(pin => pin.id) : [];
        owners.set(entity.id, {kind, pins: new Set(pins)});
      });
    });
    function endpoint(ref, label, needsPin){
      if (ref == null) return; // Taslak tel ucu boş bırakılabilir.
      const owner = owners.get(ref.refId);
      if (!owner || owner.kind !== ref.kind) throw Error('Çözülemeyen uç başvurusu: ' + label);
      if (needsPin && (owner.kind === 'connector' || owner.kind === 'component') &&
          (ref.pinId == null || ref.pinId === '' || !owner.pins.has(ref.pinId)))
        throw Error('Çözülemeyen pin başvurusu: ' + label + ' / ' + ref.pinId);
    }
    (state.wires || []).forEach((wire, i) => {
      const label = wire.label || wire.id || 'Tel ' + (i + 1);
      endpoint(wire.endA, label + ' / A', true);
      endpoint(wire.endB, label + ' / B', true);
      if (wire.route == null) return;
      if (!Array.isArray(wire.route)) throw Error('Geçersiz tel güzergâhı: ' + label);
      wire.route.forEach(id => {
        if (!owners.has(id)) throw Error('Çözülemeyen güzergâh noktası: ' + label + ' / ' + id);
      });
    });
    (state.segments || []).forEach((segment, i) => {
      const label = segment.refDes || segment.id || 'Demet parçası ' + (i + 1);
      endpoint(segment.fromRef, label + ' / A', false);
      endpoint(segment.toRef, label + ' / B', false);
    });
    return state;
  }

  function parseJson(text){
    if(typeof text!=='string'||text.length>64*1024*1024)throw Error('Proje dosyası en fazla 64 MB olabilir.');
    return JSON.parse(text.replace(/^\uFEFF/,''),(key,value)=>{
      if(['__proto__','prototype','constructor'].includes(key))throw Error('Geçersiz proje alanı.');
      return value;
    });
  }
  function parse(text){
    return validate(parseJson(text));
  }
  function summary(state, savedAt) {
    const list = key => Array.isArray(state[key]) ? state[key].length : 0;
    return {
      date: savedAt || null,
      revision: String(state.meta?.revision || ''),
      schema: Number(state.schemaVersion || 1),
      connectors: list('connectors'),
      terminals: Array.isArray(state.terminals) ? list('terminals') : list('looseEnds'),
      wires: list('wires'),
      groups: list('wireGroups'),
      segments: list('segments'),
      positions: Object.keys(state.assemblyLayout?.positions || {}).length,
      benchRuns: list('benchRuns')
    };
  }
  function newerVersion(value, running) {
    const parts = source => {
      const match = /^(\d+)\.(\d+)\.(\d+)(.*)$/.exec(String(source || ''));
      return match && [Number(match[1]), Number(match[2]), Number(match[3]), match[4]];
    };
    const a = parts(value), b = parts(running);
    if (!a || !b) return false;
    for (let i = 0; i < 3; i++) if (a[i] !== b[i]) return a[i] > b[i];
    if (!a[3] && b[3]) return true;
    if (a[3] && !b[3]) return false;
    const tag = suffix => /^[-]?(?:alpha|a)(?:\.(\d+))?$/.exec(suffix);
    const aa = tag(a[3]), bb = tag(b[3]);
    if (aa && bb) return Number(aa[1] || 0) > Number(bb[1] || 0);
    return aa ? false : !!bb;
  }
  function userDecimal(value) {
    if (typeof value === 'number') return Number.isFinite(value) ? value : NaN;
    const text = String(value ?? '').trim();
    if (!text) return null;
    return /^[+-]?(?:\d+(?:[.,]\d+)?|[.,]\d+)$/.test(text) ? Number(text.replace(',', '.')) : NaN;
  }
  function read(source,migrate){
    const raw=typeof source==='string'?parse(source):validate(source);
    const schemaFrom=Number(raw.schemaVersion||1);
    const previous = summary(raw);
    const coveredFields = new Set(Object.keys(raw));
    const malformedCollection = raw.benchRuns != null && !Array.isArray(raw.benchRuns) ? raw.benchRuns : undefined;
    const state=validateReferences(validate(migrate(raw)));
    if (malformedCollection !== undefined) state.benchRecovery = malformedCollection;
    const removedFields = [...coveredFields].filter(key => !Object.hasOwn(state, key));
    const benchIssues = root.HBench?.auditRuns?.(state).filter(item => !item.valid) || [];
    if (state.benchRecovery !== undefined) benchIssues.push({ valid: false, errors: ['collection'] });
    return { state, schemaFrom, report: {
      before: previous, after: summary(state), removedFields, benchIssues,
      originalVersion: String(raw.appVersion || '')
    } };
  }
  function prepare(raw,migrate){
    return read(raw,migrate).state;
  }
  function stringify(state,version){
    validate(state);
    return JSON.stringify(Object.assign({},state,version?{appVersion:version}:{}),null,2);
  }
  const api={EXTENSION,fileName,parseJson,parse,validate,read,prepare,stringify,summary,newerVersion,userDecimal};
  if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.HProjectFile=api;
})(typeof window==='undefined'?{}:window);
