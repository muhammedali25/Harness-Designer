/* WIREx XML v1: bağımlılıksız, yalnız belgelenen veri şemasını okuyan codec.
 * DTD, dış varlık, ad alanı ve çalıştırılabilir içerik desteklenmez.
 * Tarayıcı ve sunucu aynı doğrulama/karşılaştırma kurallarını kullanır. */
(function (root) {
  'use strict';
  const KINDS = ['connector', 'terminal', 'cable', 'contact', 'backshell'];
  const MAX_BYTES = 16 * 1024 * 1024, MAX_RECORDS = 10000;
  const META = new Set(['id','recordType','custom','verified','sunucuDurum','ekleyen','eklenme','dogrulayan','dogrulama','xmlManaged']);
  const badKey = (key) => ['__proto__','prototype','constructor'].includes(key);
  const fail = (message, messageEn) => {
    const error = new Error(message);
    if (messageEn) error.messageEn = messageEn;
    throw error;
  };
  function errorText(error, lang, fallback) {
    return lang === 'en' ? (error?.messageEn || error?.reasonEn || fallback || 'Invalid WIREx XML.')
      : (error?.message || error?.reason || fallback || 'Geçersiz WIREx XML.');
  }
  const own = (o,k) => Object.prototype.hasOwnProperty.call(o,k);
  function clean(value, depth) {
    if ((depth || 0) > 24) fail('İç içe alan sınırı aşıldı.', 'The nested field limit was exceeded.');
    if (value === null || typeof value === 'boolean') return value;
    if (typeof value === 'number') { if (!Number.isFinite(value)) fail('Geçersiz sayı.', 'Invalid number.'); return value; }
    if (typeof value === 'string') {
      if (/[\u0000-\u0008\u000B\u000C\u000E-\u001F\uFFFE\uFFFF]/u.test(value)) fail('XML için geçersiz karakter.', 'Invalid character for XML.');
      return value;
    }
    if (Array.isArray(value)) return value.map(v => clean(v,(depth || 0)+1));
    if (!value || typeof value !== 'object') fail('Desteklenmeyen alan türü.', 'Unsupported field type.');
    const out = {};
    Object.keys(value).sort().forEach(k => {
      if (badKey(k)) fail('Geçersiz alan adı: ' + k, 'Invalid field name: ' + k);
      if (value[k] !== undefined) out[k] = clean(value[k], (depth || 0)+1);
    });
    return out;
  }
  function dataOf(data) {
    const out = {};
    Object.keys(data || {}).sort().forEach(k => { if (!META.has(k)) out[k] = data[k]; });
    // Eksik ve boş stok alanı aynı anlama gelir; tekrar aktarım değişiklik üretmez.
    if (out.ehsimStockNo == null || out.ehsimStockNo === '') out.ehsimStockNo = null;
    return clean(out);
  }
  const signature = data => JSON.stringify(dataOf(data));
  const escape = s => String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;')
    .replace(/"/g,'&quot;').replace(/'/g,'&apos;').replace(/\r/g,'&#13;');
  function valueXML(tag, value, indent, attrs) {
    const type = value === null ? 'null' : Array.isArray(value) ? 'array' : typeof value;
    const start = indent + '<' + tag + (attrs || '') + ' type="' + type + '"';
    if (type === 'null') return start + '/>\n';
    if (type === 'object' || type === 'array') {
      const body = type === 'array' ? value.map(v => valueXML('item',v,indent+'  ')).join('')
        : Object.keys(value).sort().map(k => valueXML('field',value[k],indent+'  ',' name="'+escape(k)+'"')).join('');
      return start + '>\n' + body + indent + '</' + tag + '>\n';
    }
    return start + '>' + escape(value) + '</' + tag + '>\n';
  }
  function stringify(records) {
    if (!Array.isArray(records) || records.length > MAX_RECORDS) fail('Kayıt sayısı sınırı aşıldı.', 'The record count limit was exceeded.');
    const body = records.map(r => '  <record kind="' + escape(r.kind) + '" id="' + escape(r.id) + '">\n' +
      Object.entries(dataOf(r.data)).map(([k,v]) => valueXML('field',v,'    ',' name="'+escape(k)+'"')).join('') +
      '  </record>\n').join('');
    return '<?xml version="1.0" encoding="UTF-8"?>\n<wirex-library version="1">\n' + body + '</wirex-library>\n';
  }
  function decode(s) {
    return s.replace(/&([^;]*);|&/g,(full,key) => {
      const named = {amp:'&',lt:'<',gt:'>',quot:'"',apos:"'"};
      if (own(named,key)) return named[key];
      if (/^#(?:[0-9]+|x[0-9a-f]+)$/i.test(key || '')) {
        const n = key[1].toLowerCase() === 'x' ? parseInt(key.slice(2),16) : Number(key.slice(1));
        if (n === 9 || n === 10 || n === 13 || (n >= 32 && n <= 0x10ffff && !(n >= 0xd800 && n <= 0xdfff) && n !== 0xfffe && n !== 0xffff)) return String.fromCodePoint(n);
      }
      fail('Geçersiz XML varlığı: ' + full, 'Invalid XML entity: ' + full);
    });
  }
  function parse(xml) {
    if (typeof xml !== 'string' || new TextEncoder().encode(xml).length > MAX_BYTES) fail('XML en fazla 16 MB olabilir.', 'XML must be at most 16 MB.');
    clean(xml);
    xml = xml.replace(/^\uFEFF/,'').replace(/\r\n?/g,'\n');
    // İşleme yönergesi yalnız başlangıçtaki standart XML bildiriminde geçerlidir.
    xml = xml.replace(/^<\?xml\s+version=["']1\.0["'](?:\s+encoding=["']UTF-8["'])?\s*\?>/i,'');
    let pos = 0, nodes = 0;
    const ws = () => {
      while (true) {
        const m = /^\s+/.exec(xml.slice(pos)); if (m) pos += m[0].length;
        if (!xml.startsWith('<!--',pos)) break;
        const end = xml.indexOf('-->',pos+4);
        if (end < 0 || xml.slice(pos+4,end).includes('--')) fail('Bozuk XML yorumu.', 'Malformed XML comment.');
        pos = end + 3;
      }
    };
    function node(depth) {
      if (depth > 28 || ++nodes > 750000) fail('XML yapı sınırı aşıldı.', 'The XML structure limit was exceeded.');
      const start = /^<([a-z][a-z0-9-]*)\b/.exec(xml.slice(pos));
      if (!start) fail('Beklenmeyen XML içeriği (konum ' + pos + ').', 'Unexpected XML content at position ' + pos + '.');
      pos += start[0].length;
      const name = start[1], attrs = {};
      while (true) {
        const space = /^\s*/.exec(xml.slice(pos))[0]; pos += space.length;
        if (xml.startsWith('/>',pos)) { pos += 2; return {name,attrs,children:[],text:''}; }
        if (xml[pos] === '>') { pos++; break; }
        const a = /^([a-z][a-z0-9-]*)\s*=\s*(["'])([^<]*?)\2/.exec(xml.slice(pos));
        if (!space || !a || own(attrs,a[1]) || badKey(a[1])) fail('Bozuk veya yinelenen XML niteliği.', 'Malformed or duplicate XML attribute.');
        attrs[a[1]] = decode(a[3]); pos += a[0].length;
      }
      const children = [], texts = [];
      while (pos < xml.length) {
        if (xml.startsWith('</',pos)) {
          const end = /^<\/([a-z][a-z0-9-]*)\s*>/.exec(xml.slice(pos));
          if (!end || end[1] !== name) fail('XML kapanış etiketi uyuşmuyor: ' + name, 'The XML closing tag does not match: ' + name);
          pos += end[0].length; return {name,attrs,children,text:texts.join('')};
        }
        if (xml.startsWith('<!--',pos)) { ws(); continue; }
        if (xml[pos] === '<') children.push(node(depth+1));
        else {
          const end = xml.indexOf('<',pos); if (end < 0) fail('XML kapanış etiketi eksik.', 'The XML closing tag is missing.');
          const text = xml.slice(pos,end); if (text.includes(']]>')) fail('Geçersiz XML metni.', 'Invalid XML text.');
          texts.push(decode(text)); pos=end;
        }
      }
      fail('XML dosyası yarım kalmış.', 'The XML file is incomplete.');
    }
    const attrsOnly = (n, names) => { if (Object.keys(n.attrs).some(k=>!names.includes(k))) fail('Bilinmeyen XML niteliği: ' + n.name, 'Unknown XML attribute on ' + n.name); };
    const fields = n => {
      if (n.text.trim()) fail('Nesne içinde alan etiketi gerekli.', 'An object requires field tags.');
      const out = {};
      n.children.forEach(c => {
        if (c.name !== 'field' || !c.attrs.name || badKey(c.attrs.name) || own(out,c.attrs.name)) fail('Geçersiz veya yinelenen alan.', 'Invalid or duplicate field.');
        out[c.attrs.name] = value(c);
      });
      return out;
    };
    function value(n) {
      attrsOnly(n, n.name === 'field' ? ['name','type'] : ['type']);
      const type = n.attrs.type || 'string';
      if (type === 'object') return fields(n);
      if (type === 'array') {
        if (n.text.trim() || n.children.some(c=>c.name!=='item')) fail('Dizi içinde yalnız item kullanılabilir.', 'Arrays can only contain item tags.');
        return n.children.map(value);
      }
      if (n.children.length) fail('Skaler alanda alt etiket olamaz.', 'A scalar field cannot contain nested tags.');
      if (type === 'null') { if(n.text.trim()) fail('null alanı boş olmalı.', 'A null field must be empty.'); return null; }
      if (type === 'string') return n.text;
      if (type === 'boolean' && /^(true|false)$/.test(n.text.trim())) return n.text.trim()==='true';
      if (type === 'number' && /^-?(?:0|[1-9]\d*)(?:\.\d+)?(?:e[+-]?\d+)?$/i.test(n.text.trim()) && Number.isFinite(Number(n.text))) return Number(n.text);
      fail('Geçersiz alan türü veya değeri: '+ type, 'Invalid field type or value: ' + type);
    }
    ws(); const tree = node(0); ws();
    if (pos !== xml.length || tree.name !== 'wirex-library' || tree.attrs.version !== '1' || tree.text.trim()) fail('WIREx XML v1 dosyası bekleniyor.', 'Expected a WIREx XML v1 file.');
    attrsOnly(tree,['version']);
    if (tree.children.length > MAX_RECORDS) fail('En fazla 10000 kayıt alınabilir.', 'You can import up to 10,000 records.');
    return tree.children.map(n => {
      if(n.name !== 'record') fail('record etiketi bekleniyor.', 'Expected a record tag.');
      attrsOnly(n,['kind','id']);
      return {kind:n.attrs.kind,id:n.attrs.id,data:fields(n)};
    });
  }
  function collect(env) {
    const e = env || root;
    const groups = {
      connector:e.HLibrary.all(),
      terminal:e.HLibrary.effectiveEntries('terminal',e.HLibrary.TERMINAL_LIBRARY),
      cable:e.HLibrary.effectiveEntries('cable',e.HCables.CATALOG),
      contact:e.HLibrary.effectiveEntries('contact',e.HContacts.CONTACTS.map(c=>Object.assign({id:'size-'+c.size,name:'Kontak #'+c.size},c))),
      backshell:e.HLibrary.effectiveEntries('backshell',e.HBackshells.CATALOG)
    };
    return KINDS.flatMap(kind => groups[kind].map(d => {
      const data = dataOf(d);
      // Belge kaynak durumunu taşır. Canlı onay her zaman kütüphane yetkisinden gelir.
      const origin = d.catalogVerification
        || (d.sunucuDurum ? (d.sunucuDurum === 'dogrulanmis' ? 'verified' : 'unverified')
          : typeof d.verified === 'boolean' ? (d.verified ? 'verified' : 'unverified') : '');
      if (origin) data.catalogVerification = origin;
      return {kind,id:d.id,data,readOnly:kind==='contact' && !d.custom,
        custom:!!d.custom,sunucuDurum:d.sunucuDurum,ekleyen:d.ekleyen};
    }));
  }
  function validate(r, env) {
    if (!r || !KINDS.includes(r.kind)) fail('Bilinmeyen kayıt türü.', 'Unknown record type.');
    if (typeof r.id !== 'string' || !/^[a-zA-Z0-9][a-zA-Z0-9_.-]{0,179}$/.test(r.id) || r.id==='aktar') fail('Geçersiz kayıt kimliği; harf, rakam, nokta, alt çizgi ve tire kullanın.', 'Invalid record ID. Use letters, digits, dots, underscores or hyphens.');
    if (!r.data || Array.isArray(r.data) || typeof r.data !== 'object') fail('Kayıt alanları gerekli.', 'Record fields are required.');
    const d = dataOf(r.data), e = env || root;
    if(typeof d.name !== 'string' || !d.name.trim()) fail('Ad zorunludur.', 'A name is required.');
    ['name','family','manufacturer','partPattern','partNumber','ehsimStockNo','source','note','category','symbol','faceLayout','gender','mountType','terminalType','schemaType','awg','shieldType','bodyType','size'].forEach(k=>{
      if(d[k] != null && typeof d[k] !== 'string') fail(k+' metin olmalıdır.', k + ' must be text.');
    });
    ['massG','massPerMeterG','odMm','voltageV','ratedVoltageV','ratedCurrentA','currentA','entryMm','pitchMm'].forEach(k=>{
      if(d[k]!=null && (typeof d[k]!=='number' || !Number.isFinite(d[k]) || d[k]<0)) fail(k+' sıfır veya pozitif sayı olmalıdır.', k + ' must be zero or a positive number.');
    });
    ['shielded','twisted','template','emiBand','strainRelief'].forEach(k=>{if(d[k]!=null&&typeof d[k]!=='boolean')fail(k+' true/false olmalıdır.', k + ' must be true or false.');});
    if(d.manufacturerExamples!=null && (!Array.isArray(d.manufacturerExamples)||d.manufacturerExamples.some(v=>typeof v!=='string')))fail('manufacturerExamples metin dizisi olmalıdır.', 'manufacturerExamples must be an array of text values.');
    const integer = (v,k) => { if (!Number.isInteger(v) || v < 1 || v > 256) fail(k+' 1–256 arasında tam sayı olmalıdır.', k + ' must be an integer between 1 and 256.'); };
    const enumValue = (key, allowed) => { if(d[key] && allowed && !allowed.includes(d[key])) fail(key+' tanınmıyor: '+d[key], key + ' is not recognized: ' + d[key]); };
    if(r.kind==='connector') {
      if(d.fixedPinCount!=null) integer(d.fixedPinCount,'fixedPinCount');
      if(d.commonPinCounts!=null) { if(!Array.isArray(d.commonPinCounts)) fail('commonPinCounts dizi olmalıdır.', 'commonPinCounts must be an array.'); d.commonPinCounts.forEach(v=>integer(v,'commonPinCounts')); }
      if(d.shell!=null && (typeof d.shell!=='object'||Array.isArray(d.shell))) fail('shell nesne olmalıdır.', 'shell must be an object.');
      if(d.numbering!=null && (typeof d.numbering!=='object'||Array.isArray(d.numbering))) fail('numbering nesne olmalıdır.', 'numbering must be an object.');
      if(d.shell) ['present','groundable'].forEach(k=>{if(d.shell[k]!=null&&typeof d.shell[k]!=='boolean')fail('shell.'+k+' true/false olmalıdır.', 'shell.' + k + ' must be true or false.');});
      if(d.numbering&&d.numbering.scheme&&e.HNumbering&&!e.HNumbering.SCHEMES.some(s=>s.id===d.numbering.scheme))fail('Numaralandırma şeması tanınmıyor.', 'Unknown numbering scheme.');
      enumValue('category',e.HLibrary && e.HLibrary.CATEGORIES.map(x=>x.id));
      enumValue('symbol',e.HSymbols && Object.keys(e.HSymbols.SYMBOLS));
      enumValue('faceLayout',e.HFace && e.HFace.LAYOUTS.map(x=>x.id));
      for (const [key,list] of [['gender','GENDERS'],['mountType','MOUNT_TYPES'],['defaultBoot','BOOT_TYPES'],['defaultBackshell','BACKSHELL_TYPES']]) enumValue(key,e.HSchema && e.HSchema[list].map(x=>x.id));
    }
    if (d.catalogVerification != null && !['verified','unverified'].includes(d.catalogVerification))
      fail('Katalog kaynak doğrulama durumu geçersiz.', 'Invalid catalog source verification state.');
    if (d.checkedFields != null && (!Array.isArray(d.checkedFields) ||
        d.checkedFields.some(key => typeof key !== 'string' || !key.trim())))
      fail('Doğrulanan alanlar metin dizisi olmalıdır.', 'Checked fields must be an array of text values.');
    if(r.kind==='terminal') enumValue('terminalType',e.HSchema && e.HSchema.TERMINAL_TYPES.map(x=>x.id));
    if (r.kind === 'backshell') {
      if (e.HLibrary && !['backshell','boot','cover'].some(kind => e.HLibrary.accessoryType(d,kind)))
        fail('Aksesuar türü çizimde desteklenmiyor.', 'This accessory type is not supported in drawings.');
      if (d.shellSizes != null && (!Array.isArray(d.shellSizes) ||
          d.shellSizes.some(size => !['number','string'].includes(typeof size) || !String(size).trim())))
        fail('Uyumlu gövde boyutları bir liste olmalıdır.', 'Compatible shell sizes must be a list of sizes.');
      if (d.shellSize != null && !['number','string'].includes(typeof d.shellSize))
        fail('Gövde boyutu metin veya sayı olmalıdır.', 'Shell size must be text or a number.');
    }
    if(r.kind==='cable') {
      integer(d.conductorCount,'conductorCount');
      enumValue('category',e.HCables && e.HCables.CATEGORIES.map(x=>x.id));
      enumValue('schemaType',e.HSchema && e.HSchema.CABLE_TYPES.map(x=>x.id));
      if(d.conductors!=null) {
        if(!Array.isArray(d.conductors)||d.conductors.length!==d.conductorCount) fail('Damar sayısı ile conductors listesi uyuşmuyor.', 'The conductor count does not match the conductors list.');
        const nums=new Set(); d.conductors.forEach(c=>{
          if(!c || typeof c!=='object' || Array.isArray(c) || !String(c.num || '') || nums.has(String(c.num))) fail('Damar numaraları benzersiz olmalıdır.', 'Conductor numbers must be unique.');
          nums.add(String(c.num));
          if(c.color!=null && (typeof c.color!=='object'||Array.isArray(c.color))) fail('Damar rengi nesne olmalıdır.', 'Conductor color must be an object.');
          if(c.awg!=null&&typeof c.awg!=='string')fail('Damar AWG değeri metin olmalıdır.', 'Conductor AWG must be text.');
          if(c.color)['base','stripe'].forEach(k=>{if(c.color[k]!=null&&typeof c.color[k]!=='string')fail('Renk kodu metin olmalıdır.', 'The color code must be text.');});
        });
      }
      if(d.pairs!=null && (!Array.isArray(d.pairs) || d.pairs.some(p=>!p || !Array.isArray(p.conductors) || p.conductors.some(n=>!d.conductors || !d.conductors.some(c=>String(c.num)===String(n)))))) fail('Büküm grubunda geçersiz damar.', 'Invalid conductor in the twist group.');
    }
    if(d.source && !/^https?:\/\/\S+$/i.test(d.source)) fail('Kaynak bir http/https adresi olmalıdır.', 'The source must be an HTTP or HTTPS URL.');
    return {kind:r.kind,id:r.id,data:d};
  }
  function plan(records,current,options) {
    options=options||{};
    if(!Array.isArray(records)||records.length>MAX_RECORDS) fail('En fazla 10000 kayıt alınabilir.', 'You can import up to 10,000 records.');
    const existing=new Map(current.map(r=>[r.kind+':'+r.id,r])), ids=new Map(), seen=new Set();
    current.forEach(r=>ids.set(r.id,r.kind));
    const rows=records.map(input=>{
      let r=input;
      try {
        if(!r || !KINDS.includes(r.kind)) fail('Bilinmeyen kayıt türü.', 'Unknown record type.');
        const key=r.kind+':'+r.id;
        if(seen.has(key)) fail('XML içinde yinelenen kimlik.', 'Duplicate record ID in XML.'); seen.add(key);
        if(ids.has(r.id)&&ids.get(r.id)!==r.kind) fail('Bu kimlik başka bir parça türüne ait.', 'This ID belongs to another part type.');
        ids.set(r.id,r.kind);
        const old=existing.get(key);
        if (old) {
          const previous = dataOf(old.data);
          const incoming = dataOf(r.data);
          // Eski XML alanı taşımıyorsa mevcut katalog kaynak durumunu korur.
          if (!own(incoming, 'catalogVerification')) delete previous.catalogVerification;
          if (signature(previous) === signature(incoming)) return {record:r,status:'unchanged'};
        }
        r=validate(r,options.env);
        if (old?.data?.catalogVerification && !own(r.data,'catalogVerification'))
          r.data.catalogVerification = old.data.catalogVerification;
        if(old && old.readOnly) fail('Bu kayıt mühendislik referansıdır; XML ile değiştirilemez.', 'This engineering reference cannot be changed through XML.');
        if(old && options.mode!=='update') return {record:r,status:'skip',reason:'Mevcut kayıt korundu.',reasonEn:'The existing record was retained.'};
        if (options.canWrite) {
          const reason = options.canWrite(r,old);
          if (reason) fail(reason.tr || reason, reason.en);
        }
        return {record:r,status:old?'update':'add'};
      } catch(err) { return {record:r,status:'error',reason:err.message,reasonEn:err.messageEn}; }
    });
    const counts={add:0,update:0,unchanged:0,skip:0,error:0}; rows.forEach(r=>counts[r.status]++);
    return {rows,counts,ok:counts.error===0};
  }
  const api={KINDS,MAX_BYTES,MAX_RECORDS,parse,stringify,clean,dataOf,signature,collect,validate,plan,errorText};
  if(typeof module!=='undefined'&&module.exports) module.exports=api;
  else root.HLibraryXML=api;
})(typeof window==='undefined'?{}:window);
