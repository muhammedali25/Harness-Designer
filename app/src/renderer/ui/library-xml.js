/* Kütüphane XML dosyaları: kapsam seçimi, aktarım önizlemesi ve hata raporu. */
(function () {
  const label=(tr,en)=>window.HI18n&&HI18n.getUiLang&&HI18n.getUiLang()==='en'?en:tr;
  const xmlError=(error,tr,en)=>HLibraryXML.errorText(error,label('tr','en'),label(tr,en));
  const names=()=>({connector:label('Konektörler','Connectors'),terminal:label('Terminaller','Terminals'),cable:label('Kablolar','Cables'),contact:label('Kontaklar','Contacts'),backshell:label('Backshell / Buşon','Backshell / Boot')});
  const statusNames=()=>({add:label('Yeni','New'),update:label('Güncelleme','Update'),unchanged:label('Aynı','Unchanged'),skip:label('Atlandı','Skipped'),error:label('Hata','Error')});
  const el=(tag,text,cls)=>{const e=document.createElement(tag);if(text)e.textContent=text;if(cls)e.className=cls;return e;};
  function button(text,fn){const b=el('button',text,'mini-btn');b.type='button';b.addEventListener('click',fn);return b;}
  function download(text,name,type){
    const url=URL.createObjectURL(new Blob([text],{type:type||'application/xml;charset=utf-8'}));
    const a=el('a');a.href=url;a.download=name;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),30000);
  }
  function downloadDraft(records){
    download(HLibraryXML.stringify(records),'wirex-katalog-taslak.xml');
  }
  function modal(title){
    const overlay=el('div',null,'modal-overlay lib-xml-overlay'),box=el('div',null,'modal-box lib-xml-box');
    box.setAttribute('role','dialog');box.setAttribute('aria-modal','true');box.setAttribute('aria-label',title);
    box.appendChild(el('h2',title));overlay.appendChild(box);document.body.appendChild(overlay);
    const close=()=>overlay.remove();
    overlay.addEventListener('keydown',e=>{if(e.key==='Escape')close();e.stopPropagation();});
    return {overlay,box,close};
  }
  function exportDialog(){
    const m=modal(label('XML Dışarı Aktar','Export XML')),all=HLibraryXML.collect();
    m.box.appendChild(el('p',label('Kütüphaneyi XML dosyasında düzenleyip yeniden içeri alabilirsiniz. Proje çizimleri dahil değildir.','Edit the XML library and import it again. Project drawings are not included.')));
    const scope=el('select');scope.setAttribute('aria-label',label('Dışa aktarma kapsamı','Export scope'));
    [['all',label('Tüm parça grupları','All part groups')],...Object.entries(names())].forEach(([id,name])=>{const o=el('option',name);o.value=id;scope.appendChild(o);});m.box.appendChild(scope);
    const customLabel=el('label',null,'lib-xml-check'),custom=el('input');custom.type='checkbox';customLabel.append(custom,el('span',label('Yalnız eklenen / güncellenen kayıtlar','Only added / updated records')));m.box.appendChild(customLabel);
    const count=el('p');m.box.appendChild(count);
    const selected=()=>all.filter(r=>(scope.value==='all'||r.kind===scope.value)&&(!custom.checked||r.custom));
    const refresh=()=>{count.textContent=selected().length+' '+label('kayıt dışarı aktarılacak.','records will be exported.');};
    scope.addEventListener('change',refresh);custom.addEventListener('change',refresh);refresh();
    m.box.appendChild(el('p',label('Yerleşik kontak boyutu referansları XML ile değiştirilemez. İçeri alınan üretici bilgileri doğrulama gerektirir.','Built-in contact size references cannot be changed through XML. Imported manufacturer data requires review.'),'fld-hint'));
    const actions=el('div',null,'modal-actions');
    actions.append(button(label('XML İndir','Download XML'),()=>{try{download(HLibraryXML.stringify(selected()),'wirex-kutuphane-'+new Date().toISOString().slice(0,10)+'.xml');m.close();}catch(e){count.textContent=xmlError(e,'XML dışarı aktarılamadı.','Could not export the XML.');}}),button(label('Kapat','Close'),m.close));m.box.appendChild(actions);scope.focus();
  }
  function canWrite(record,old){
    if(!HLibrary.sunucuAcik())return '';
    const me=HSunucu.ben();
    if(old&&!me.admin&&!(old.custom&&old.ekleyen===me.uid&&old.sunucuDurum==='dogrulanmamis'))return {tr:'Bu kaydı güncelleme yetkiniz yok.',en:'You do not have permission to update this record.'};
    if(old&&String(record.data.ehsimStockNo||'')!==String(old.data.ehsimStockNo||'')){
      const p=HLibrary.stockNoWritable(record.id);if(!p.izin)return {tr:p.sebep,en:'You do not have permission to change this stock number.'};
    }
    return '';
  }
  function preview(records,fileName){
    const m=modal(label('XML İçe Aktarma Önizlemesi','XML Import Preview')),current=HLibraryXML.collect();
    m.box.appendChild(el('p',fileName+' · '+records.length+' '+label('kayıt','records')));
    const mode=el('select');mode.setAttribute('aria-label',label('Mevcut kayıtlar','Existing records'));
    [['skip',label('Mevcut kayıtları koru; yalnız yenileri ekle','Keep existing records; add new only')],['update',label('Aynı kimlikteki kayıtları güncelle','Update records with matching IDs')]].forEach(([id,name])=>{const o=el('option',name);o.value=id;mode.appendChild(o);});m.box.appendChild(mode);
    m.box.appendChild(el('p',label('Kimlik korunursa kayıt güncellenir; yeni parça için farklı bir id kullanın. Hata varsa hiçbir kayıt yazılmaz. Mevcut projeler otomatik değiştirilmez.','Keep the ID to update a record; use a new ID for a new part. Errors prevent the entire import. Existing projects are not changed automatically.'),'fld-hint'));
    const summary=el('p',null,'lib-xml-summary'),list=el('div',null,'lib-xml-report');m.box.append(summary,list);
    let plan;
    const draft=button(label('Taslak XML İndir','Download Draft XML'),() => downloadDraft(records));
    draft.hidden=true;
    const apply=button(label('İçe Aktar','Import'),async()=>{
      apply.disabled=true;mode.disabled=true;
      const expected={};plan.rows.filter(r=>r.status==='update').forEach(r=>{const old=current.find(x=>x.kind===r.record.kind&&x.id===r.record.id);expected[r.record.kind+':'+r.record.id]=HLibraryXML.signature(old.data);});
      try{
        const result=await HLibrary.importRecords(records,mode.value,expected);
        if (!result.ok) {
          draft.hidden = result.code !== 'storage';
          summary.textContent = draft.hidden
            ? xmlError({message:result.sebep},'Aktarım yapılmadı. Aşağıdaki hataları düzeltin.','Import was not applied. Correct the errors below.')
            : label('Yerel depoya yazılamadı. Taslağı XML olarak indirebilirsiniz.', 'Could not write to local storage. You can download the draft as XML.');
          if (result.plan) { plan=result.plan; showRows(plan); }
          apply.disabled=false;
          return;
        }
        draft.hidden=true;
        const c=result.plan.counts;summary.textContent=label('Tamamlandı: ','Completed: ')+c.add+label(' yeni, ',' new, ')+c.update+label(' güncellendi, ',' updated, ')+(c.skip+c.unchanged)+label(' değişmedi.',' unchanged.');
        HLibraryUi.refresh();apply.remove();mode.disabled=true;
      }catch(e){summary.textContent=xmlError(e,'Aktarım başarısız.','Import failed.');apply.disabled=false;}
      finally{if(apply.isConnected)mode.disabled=false;}
    });
    function showRows(p){
      list.replaceChildren();const visible=p.rows.filter(r=>r.status!=='unchanged');
      visible.slice(0,200).forEach(row=>{const r=row.record||{},item=el('div',null,'lib-xml-result '+row.status);item.append(el('strong',statusNames()[row.status]+' · '+(r.id||'?')),el('span',(r.data&&r.data.name)||''));if(row.reason)item.appendChild(el('span',xmlError(row,'Kayıt aktarılamadı.','The record could not be imported.')));list.appendChild(item);});
      if(visible.length>200)list.appendChild(el('p',label('İlk 200 satır gösteriliyor. Tam liste için raporu indirin.','Showing the first 200 rows. Download the report for the full list.')));
    }
    function refresh(){plan=HLibraryXML.plan(records,current,{mode:mode.value,canWrite});summary.textContent=Object.entries(plan.counts).map(([k,n])=>statusNames()[k]+': '+n).join(' · ');showRows(plan);apply.disabled=!plan.ok||!(plan.counts.add+plan.counts.update);}
    mode.addEventListener('change',refresh);refresh();
    const actions=el('div',null,'modal-actions');actions.append(apply,draft,button(label('Rapor İndir','Download Report'),()=>download(plan.rows.map(r=>[statusNames()[r.status],r.record&&r.record.kind,r.record&&r.record.id,r.reason?xmlError(r,'Kayıt aktarılamadı.','The record could not be imported.'):''].join('\t')).join('\n'),'xml-aktarim-raporu.txt','text/plain;charset=utf-8')),button(label('Kapat','Close'),m.close));m.box.appendChild(actions);mode.focus();
  }
  function importDialog(){
    const m=modal(label('XML İçe Aktar','Import XML'));
    m.box.appendChild(el('p',label('WIREx XML v1 dosyasını seçin veya XML metnini yapıştırın. En fazla 16 MB / 10000 kayıt.','Choose a WIREx XML v1 file or paste XML. Maximum 16 MB / 10000 records.')));
    const input=el('input');input.type='file';input.accept='.xml,application/xml,text/xml';input.setAttribute('aria-label',label('XML dosyası','XML file'));
    const text=el('textarea');text.setAttribute('aria-label',label('XML metni','XML text'));text.placeholder='<wirex-library version="1">…</wirex-library>';
    const error=el('p',null,'lib-xml-error');error.setAttribute('role','alert');
    m.box.append(input,text,error);
    const previewButton=button(label('Önizle','Preview'),()=>{try{const records=HLibraryXML.parse(text.value);preview(records,input.files[0]?input.files[0].name:'XML');m.close();}catch(e){error.textContent=xmlError(e,'Geçersiz WIREx XML.','Invalid WIREx XML.');}});
    let reading=0;
    input.addEventListener('change',async()=>{
      const token=++reading,f=input.files[0];text.value='';error.textContent='';previewButton.disabled=false;
      if(!f)return;
      if(f.size>HLibraryXML.MAX_BYTES){error.textContent=label('XML en fazla 16 MB olabilir.','XML must be at most 16 MB.');return;}
      previewButton.disabled=true;text.disabled=true;
      try{const data=await f.text();if(token===reading)text.value=data;}catch(e){if(token===reading)error.textContent=xmlError(e,'XML dosyası okunamadı.','Could not read the XML file.');}
      finally{if(token===reading){previewButton.disabled=false;text.disabled=false;}}
    });
    const actions=el('div',null,'modal-actions');actions.append(previewButton,button(label('Kapat','Close'),m.close));m.box.appendChild(actions);input.focus();
  }
  function init(){const toolbar=document.querySelector('#libOverlay .lib-toolbar');if(toolbar){const a=button('',exportDialog),b=button('',importDialog);const refresh=()=>{a.textContent=label('XML Dışarı Aktar','Export XML');b.textContent=label('XML İçe Aktar','Import XML');};refresh();toolbar.append(a,b);if(window.HI18n)HI18n.onUiLangChange(refresh);}}
  window.HLibraryXMLUi={init,exportDialog,importDialog,downloadDraft};
})();
