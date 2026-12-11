/* Offline catalog integrity audit and field-scoped review ledger. */
const fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'..'),R=path.join(root,'app/src/renderer'),docs=path.join(root,'dokumanlar');
const {env:e,XML,records}=require('../sunucu/kutuphane').loadCatalog(R);
const version=JSON.parse(fs.readFileSync(path.join(root,'app/package.json'),'utf8')).version;
const baselineFile=path.join(docs,'KUTUPHANE-ONCESI-2.25.0.json');
const before=fs.existsSync(baselineFile)?JSON.parse(fs.readFileSync(baselineFile,'utf8')):[];
const sourceFile=path.join(docs,'KUTUPHANE-KAYNAK-ERISIM-2.25.0.json');
const sources=fs.existsSync(sourceFile)?JSON.parse(fs.readFileSync(sourceFile,'utf8')):[];
const old=new Map(before.map(r=>[r.kind+':'+r.id,r]));
const http=new Map(sources.map(s=>[s.url,s]));
const externalReviews={
 'd38999-3-plug':['coupling','partPatternPrefix','finish'],
 'd38999-3-recep':['mountStyle','partPatternPrefix','finish'],
 'd38999-1-plug':['coupling','partPatternPrefix'],
 'd38999-1-recep':['partPatternPrefix']
};
let variants=0;const issues=[];
const rows=records.map(r=>{
 const d=r.data,previous=old.get(r.kind+':'+r.id);
 let valid=true;try{XML.validate(r,e);}catch(err){valid=false;issues.push({id:r.id,error:err.message});}
 const changed=previous?Object.keys(Object.assign({},previous.data,d)).filter(k=>JSON.stringify(previous.data[k])!==JSON.stringify(d[k])):[];
 const checked=[...(d.checkedFields||[]),...(externalReviews[r.id]||[])];
 if(r.kind==='contact'&&['22D','20','16','12'].includes(d.size))checked.push('pinPN','socketPN','wireRange','tool','positioner');
 const geometry=[];
 if(r.kind==='connector')for(const n of d.commonPinCounts||[]){
  const s=e.HSchema.createEmpty(),c=e.HSchema.addConnector(s,{pinCount:n});e.HLibrary.applyToConnector(c,Object.assign({id:r.id},d));
  const ps=e.HFace.computeLayout(c).items.filter(p=>p.pin);
  const good=ps.length===n&&new Set(ps.map(p=>p.pin.id)).size===n&&new Set(ps.map(p=>p.x.toFixed(3)+':'+p.y.toFixed(3))).size===n;
  geometry.push({pins:n,drawn:ps.length,unique:good});variants++;
  if(!good)issues.push({id:r.id,pins:n,error:'Pin loss or duplicate geometry'});
 }
 const pn=d.partNumber||d.partPattern||d.pinPN||'';
 const exactReviewed=checked.includes('partPattern')&&pn&&!/[_…]|\b(?:__|XX)\b/.test(pn);
 const pnStatus=!pn?'Tam P/N belirtilmedi':/[_…]/.test(pn)?'Eksik sipariş şablonu':exactReviewed?'Bu P/N alanı kaynakla kontrol edildi':'Tam P/N olduğu doğrulanmadı';
 const unresolved=['Üretici pin konumları ve anahtarlama','Tam parçanın mekanik/elektriksel uygunluğu'];
 if(!exactReviewed)unresolved.unshift('Kesin sipariş P/N doğrulaması');
 if(r.kind==='connector'&&!checked.includes('commonPinCounts'))unresolved.push('Pin sayılarının tam üretici varyant listesi');
 if(r.kind!=='contact')unresolved.push('Kontak/alet, akım, gerilim ve kütle değerlerinin tam ürün bağlamı');
 return {kind:r.kind,id:r.id,name:d.name||('Kontak #'+d.size),data:d,structuralValid:valid,
  checkedFields:[...new Set(checked)],manufacturingApproved:false,pnStatus,unresolved,geometry,
  sourceAccess:http.get(d.source)||null,changedFields:changed,
  differences:changed.map(k=>({field:k,before:previous.data[k]===undefined?null:previous.data[k],after:d[k]===undefined?null:d[k]}))};
});
const totals={};records.forEach(r=>totals[r.kind]=(totals[r.kind]||0)+1);
const report={version,date:'2026-11-06',total:records.length,counts:totals,variants,
 structuralFailures:issues.length,changedRecords:rows.filter(r=>r.changedFields.length).length,
 fieldReviewedRecords:rows.filter(r=>r.checkedFields.length).length,
 sourceAccess:{urls:sources.length,http200:sources.filter(s=>s.status===200).length,
  other:sources.filter(s=>s.status!==200).length,note:'HTTP availability is not technical verification; access denial is not proof of incorrect data.'},
 scope:'All records: structural and drawing-count audit. Manufacturer checks apply only to checkedFields. No complete production approval is asserted.',
 issues,records:rows};
fs.writeFileSync(path.join(docs,`KUTUPHANE-DENETIM-${version}.json`),JSON.stringify(report,null,2));
const code=['core/version.js','data/colors.js','data/contacts.js','core/schema.js','core/numbering.js','data/inserts.js','render/face.js']
 .map(f=>'<script>'+fs.readFileSync(path.join(R,f),'utf8').replace(/<\/script/gi,'<\\/script')+'</script>').join('');
const html=`<!doctype html><html lang="tr"><meta charset="utf-8"><title>WIREx kütüphane denetimi ${version}</title>
<style>*{box-sizing:border-box}body{margin:0;font:14px Arial,sans-serif;color:#172536;background:#edf1f6}header{background:#182b40;color:white;padding:22px 28px}h1{font-size:23px;margin:0 0 12px}header p{max-width:1100px;line-height:1.6;margin:8px 0}.stats{display:flex;gap:12px;flex-wrap:wrap}.stat{padding:10px;background:#ffffff14;border-radius:5px}main{display:grid;grid-template-columns:350px 1fr;gap:20px;padding:20px}aside,article{background:white;border:1px solid #d3dde8;border-radius:6px;padding:16px}input,select{padding:9px;width:100%;margin-bottom:8px;border:1px solid #bbc9d8;border-radius:4px;font:inherit}#list{max-height:70vh;overflow:auto}.record{display:block;background:white;text-align:left;width:100%;border:0;border-bottom:1px solid #e0e6ed;padding:12px;cursor:pointer;color:inherit}.record:hover,.record.active{background:#e6f0fb}.record small{display:block;color:#5d7083;margin-top:5px}h2{font-size:21px;margin-top:0}h3{font-size:16px}p,li{line-height:1.6}.status{padding:10px 12px;background:#fff2cd;border-left:4px solid #d49b19;margin:10px 0}.pass{background:#edf8f1;border-color:#2b8b5f}.fields{display:grid;grid-template-columns:1fr 1fr;gap:16px}pre{white-space:pre-wrap;overflow-wrap:anywhere;background:#f5f7fa;padding:12px;font:12px Consolas,monospace;max-height:330px;overflow:auto}a{color:#1569ad}.drawing{border:1px solid #dbe2eb;background:#fff;padding:15px;height:390px}svg{width:100%;height:100%}details{margin-top:14px}#count{color:#617489;padding:6px}.pill{font-size:12px;color:#9b5100}@media(max-width:900px){main,.fields{grid-template-columns:1fr}#list{max-height:260px}}</style>
<header><h1>WIREx · Kütüphane denetimi ${version}</h1><p>768 kaydın veri bütünlüğü kontrol edildi. Üretici kontrolü yalnız aşağıda adı yazılı alanları kapsar. Bu rapor, bütün parçaların üretim için onaylandığı anlamına gelmez. Kaynak erişim testi de teknik doğrulama değildir.</p><div class="stats"><span class="stat">${report.total} kayıt</span><span class="stat">${variants} pin seçeneği</span><span class="stat">${report.changedRecords} kayıtta düzeltme/denetim bilgisi</span><span class="stat">${report.fieldReviewedRecords} kayıtta alan bazlı kaynak kontrolü</span><span class="stat">${issues.length} yapısal/çizim sayısı hatası</span></div></header>
<main><aside><label for="search">Kayıt, üretici veya P/N ara</label><input id="search" placeholder="Örnek: Micro-D, PHR-2, M39029"><select id="kind"><option value="">Bütün türler</option><option>connector</option><option>terminal</option><option>cable</option><option>contact</option><option>backshell</option></select><select id="filter"><option value="">Bütün kayıtlar</option><option value="changed">Düzeltme / denetim bilgisi eklenen</option><option value="reviewed">Alan bazında kaynak kontrolü olan</option><option value="pending">Alan bazında üretici kontrolü bekleyen</option></select><div id="count"></div><div id="list"></div></aside><article id="detail"></article></main>
${code}<style>${e.HFace.CSS}</style><script>const report=${JSON.stringify(report).replace(/</g,'\\u003c')};
const labels={partPattern:'P/N alanı',commonPinCounts:'Pin sayısı seçenekleri',pitchMm:'Kontak aralığı',identity:'Ürün kimliği',terminalLabels:'Kontak etiketleri',coupling:'Bağlantı kilidi',partPatternPrefix:'P/N aile öneki',finish:'Kaplama sınıfı',mountStyle:'Gövde/montaj tipi',pinPN:'Erkek kontak P/N',socketPN:'Dişi kontak P/N',wireRange:'Tel aralığı',tool:'Sıkma aleti',positioner:'Konumlandırıcı'};
const detail=document.getElementById('detail');let current=null;
function el(tag,text,cls){const n=document.createElement(tag);if(text!==undefined)n.textContent=text;if(cls)n.className=cls;return n;}
function show(r){current=r.id;detail.replaceChildren();detail.append(el('h2',r.name),el('p',r.kind+' · '+r.id),el('div','Veri sözleşmesi: '+(r.structuralValid?'GEÇTİ':'HATALI')+' · Üretim doğrulaması tamamlanmadı','status pass'));
 detail.append(el('div',r.pnStatus,'status'));detail.append(el('h3','Kaynakla kontrol edilen alanlar'),el('p',r.checkedFields.map(k=>labels[k]||k).join(', ')||'Bu kaydın teknik değerleri üreticiyle birebir karşılaştırılmadı. Yapısal kontrol, teknik doğrulama değildir.'));
 if(r.data.source&&/^https?:/.test(r.data.source)){const a=el('a','Kaynak sayfasını aç');a.href=r.data.source;a.target='_blank';a.rel='noopener noreferrer';detail.append(a);}
 detail.append(el('h3','Doğrulama bekleyen alanlar'));const ul=el('ul');r.unresolved.forEach(x=>ul.append(el('li',x)));detail.append(ul);
 if(r.kind==='connector'){const ns=r.data.commonPinCounts||[];const input=el('input');input.type='number';input.min=1;input.max=256;input.value=ns[0]||4;input.setAttribute('aria-label','Önizleme pin sayısı');const canvas=el('div',undefined,'drawing');
 const draw=()=>{const n=Math.max(1,Math.min(256,Number(input.value)||1));const d=r.data,s=HSchema.createEmpty();const c=HSchema.addConnector(s,{pinCount:n,refDes:r.id,faceLayout:d.faceLayout||'grid',family:d.family,gender:d.gender,mountType:d.mountType,shell:d.shell,numbering:d.numbering});c.insertFamily=d.insertFamily;HNumbering.applyToConnector(c);canvas.innerHTML=HFace.buildSvg(c,{title:false});};input.oninput=draw;detail.append(el('h3','Şematik önizleme'),el('p',ns.length?'Kayıttaki pin seçenekleri: '+ns.join(', '):'Pin sayısı kayıtlı değil. Aşağıdaki sayı yalnız örnek önizlemedir.'),input,canvas);draw();}
 if(r.data.note)detail.append(el('h3','Kayıt notu'),el('p',r.data.note));if(r.data.sourceNote)detail.append(el('p',r.data.sourceNote));
 const d=el('details');d.append(el('summary','Değişen alanlar ('+r.changedFields.length+')'),el('pre',JSON.stringify(r.differences,null,2)));detail.append(d);const raw=el('details');raw.append(el('summary','Kayıt verisi ve denetim ayrıntısı'),el('pre',JSON.stringify(r,null,2)));detail.append(raw);}
function render(){const q=document.getElementById('search').value.toLocaleLowerCase('tr'),kind=document.getElementById('kind').value,f=document.getElementById('filter').value;const rows=report.records.filter(r=>(!kind||r.kind===kind)&&(!q||JSON.stringify(r.data).toLocaleLowerCase('tr').includes(q)||r.id.includes(q))&&(!f||(f==='changed'?r.changedFields.length:f==='reviewed'?r.checkedFields.length:!r.checkedFields.length)));const list=document.getElementById('list');list.replaceChildren();document.getElementById('count').textContent=rows.length+' kayıt';rows.forEach(r=>{const b=el('button',r.name,'record');b.append(el('small',r.id),el('small',r.data.partNumber||r.data.partPattern||r.data.pinPN||'Tam P/N yok'));b.onclick=()=>show(r);list.append(b);});}
for(const id of ['search','kind','filter'])document.getElementById(id).addEventListener('input',render);render();show(report.records.find(r=>r.id==='neutrik-nl4fxx')||report.records[0]);</script></html>`;
fs.writeFileSync(path.join(docs,`KUTUPHANE-DENETIM-${version}.html`),html);
console.log(JSON.stringify({version,total:report.total,counts:totals,variants,changedRecords:report.changedRecords,fieldReviewedRecords:report.fieldReviewedRecords,issues:issues.length,sourceAccess:report.sourceAccess},null,2));
if(issues.length)process.exitCode=1;
