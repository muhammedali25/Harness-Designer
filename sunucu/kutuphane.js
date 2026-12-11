/* XML toplu aktarımı: tarayıcıdaki katalog ve doğrulayıcı, sunucuda da aynıdır.
 * Yalnız uygulamanın kendi sabit JS dosyaları VM'de okunur; yüklenen XML/JSON
 * hiçbir zaman kod olarak değerlendirilmez. */
'use strict';
const fs=require('fs'),path=require('path'),vm=require('vm');
function loadCatalog(kok) {
  const env={console,TextEncoder,localStorage:{getItem:()=>null,setItem(){},removeItem(){}},document:{getElementById:()=>null}};
  env.window=env; vm.createContext(env);
  ['core/version.js','data/colors.js','data/contacts.js','data/crimpspec.js','core/schema.js',
    'core/numbering.js','render/symbols.js','render/face.js','data/inserts.js','data/wirespec.js',
    'data/library-imported.js','data/library-expanded.js','data/libdata-documented.js',
    'data/libdata-bench-review.js','data/library.js','data/cables.js',
    'data/backshells.js','core/library-xml.js'].forEach(file=>{
      vm.runInContext(fs.readFileSync(path.join(kok,file),'utf8'),env,{filename:file,timeout:5000});
    });
  return {env,XML:env.HLibraryXML,records:env.HLibraryXML.collect(env)};
}
function service(kok,VT,Y) {
  let cache;
  const catalog=()=>cache||(cache=loadCatalog(kok));
  function builtin(id) { return catalog().records.find(r=>r.id===id); }
  function importRecords(user,input) {
    const {env,XML,records}=catalog();
    if(!input || !['skip','update'].includes(input.mode)) return {ok:false,sebep:'Aktarım modu skip veya update olmalıdır.'};
    if(!Array.isArray(input.records)||input.records.length>10000)return {ok:false,sebep:'Geçersiz kayıt listesi (en fazla 10000).'};
    const current=new Map(records.map(r=>[r.kind+':'+r.id,Object.assign({},r,{data:XML.dataOf(r.data)})]));
    VT.kutuphaneListe().forEach(row=>{
      const data=JSON.parse(row.veri),kind=data.recordType||'connector';
      current.set(kind+':'+row.id,{kind,id:row.id,data:XML.dataOf(data),custom:true});
    });
    VT.stokListe().forEach(stock=>current.forEach(r=>{if(r.id===stock.kayit_id)r.data=Object.assign({},r.data,{ehsimStockNo:stock.deger});}));
    const plan=XML.plan(input.records,Array.from(current.values()),{mode:input.mode,env,canWrite:(r,old)=>{
      const base=builtin(r.id),row=VT.kutuphaneKayit(r.id);
      if(base&&base.readOnly) return 'Mühendislik referansı değiştirilemez.';
      if(base&&!user.admin) return 'Yerleşik kayıtları yalnızca yönetici güncelleyebilir.';
      if(old&&row) { const y=Y.kutuphaneyiDuzenle(user,row); if(!y.izin)return y.sebep; }
      if(!row&&VT.kutuphaneSilinmis(r.id)) return 'Bu kimlikte silinmiş kayıt var; yeni bir kimlik kullanın.';
      if(input.expected && Object.prototype.hasOwnProperty.call(input.expected,r.kind+':'+r.id) &&
         (!old||XML.signature(old.data)!==input.expected[r.kind+':'+r.id])) return 'Kayıt önizlemeden sonra değişti. Dosyayı yeniden önizleyin.';
      const stock=VT.stok(r.id),value=String(r.data.ehsimStockNo||'').trim();
      if(value!==String(stock?stock.deger:(old&&old.data.ehsimStockNo)||'').trim()) {
        const y=Y.stokNoYaz(user,stock||((old&&old.data.ehsimStockNo)?{deger:old.data.ehsimStockNo,giren_uid:'',giris:''}:null),VT.simdi());
        if(!y.izin)return y.sebep;
      }
      return '';
    }});
    if(!plan.ok)return {ok:false,plan};
    const changed=plan.rows.filter(r=>r.status==='add'||r.status==='update');
    VT.transaction(()=>changed.forEach(({record:r})=>{
      const data=Object.assign({},r.data,{id:r.id,recordType:r.kind,verified:false});
      if(VT.kutuphaneKayit(r.id)) {
        VT.kutuphaneGuncelle(r.id,data,user.uid);
        VT.kutuphaneDurum(r.id,'dogrulanmamis',user.uid);
      } else VT.kutuphaneEkle(r.id,data,user.uid,'dogrulanmamis');
      if(Object.prototype.hasOwnProperty.call(r.data,'ehsimStockNo')) VT.stokYaz(r.id,String(r.data.ehsimStockNo||'').trim(),user.uid);
    }));
    return {ok:true,plan};
  }
  return {builtin,importRecords};
}
module.exports={loadCatalog,service};
