/* Önceki dağıtımın veritabanını gerçek SQLite dosyasında yükseltme provası.
   Kullanıcı/veri dizinine erişmez; yalnız işletim sistemi geçici dizini kullanılır. */
const assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const {DatabaseSync}=require('node:sqlite');
const current=require('../sunucu/veritabani');
const previousFile=path.resolve(__dirname,'.audit-baseline/harness-designer-v2.21.0/sunucu/veritabani.js');
const previous=fs.existsSync(previousFile)?require(previousFile):current;
const temp=fs.mkdtempSync(path.join(os.tmpdir(),'harness-upgrade-')),file=path.join(temp,'old.db');
let passed=0;function t(name,fn){fn();passed++;console.log('  ✓ '+name);}
try {
 previous.ac(file);previous.kullaniciYaz('audit','Denetim',true);
 const project={schemaVersion:2,meta:{projectName:'Eski çalışma'},connectors:[],wires:[],custom:{keep:'Türkçe'}};
 previous.projeOlustur('p1','audit',{ad:'Eski çalışma',revizyon:'A'});
 previous.surumYaz('p1','audit',JSON.stringify(project),'kayit',{ad:'Eski çalışma',revizyon:'A'});
 previous.surumYaz('p1','audit',JSON.stringify({...project,custom:{keep:'İkinci sürüm'}}),'kayit',{ad:'Eski çalışma',revizyon:'B'});
 previous.kutuphaneEkle('contact-a',{id:'contact-a',recordType:'contact',name:'Kurum kontağı',pinPN:'P-1'},'audit','dogrulanmis');
 previous.stokYaz('contact-a','EH-001','audit');previous.kurtarmaYaz('audit','r1',{state:project});
 const secret=previous.oturumGizli();previous.kapat();
 const snapshot=()=>{const db=new DatabaseSync(file);try{return Object.fromEntries(['kullanici','proje','proje_surum','kutuphane_kayit','stok_no','denetim','ayar','kurtarma'].map(table=>[table,db.prepare('SELECT * FROM '+table+' ORDER BY rowid').all().map(r=>({...r}))]));}finally{db.close();}};
 const before=snapshot();
 current.ac(file);
 t('Eski oturum imza anahtarı korunur',()=>assert.equal(current.oturumGizli(),secret));current.kapat();
 t('Kullanıcı, iki proje sürümü, kurum kontağı, stok, iz ve kurtarma bayt içerikleri korunur',()=>assert.deepEqual(snapshot(),before));
 current.ac(file);current.kapat();
 t('İkinci açılış aynı veriyi korur (göç tekrar uygulanmaz)',()=>assert.deepEqual(snapshot(),before));
 // 2.19 şemasında kurtarma tablosu yoktu. Sadece bu sentetik DB'de geri kur.
 const old=new DatabaseSync(file);old.exec('DROP TABLE kurtarma; DELETE FROM goc WHERE no=3');old.close();
 current.ac(file);
 t('Göç 2’den 3’e yükseltme yeni kurtarma tablosunu oluşturur',()=>assert.deepEqual(current.kurtarmaListe('audit'),[]));current.kapat();
 const after=snapshot();delete before.kurtarma;delete after.kurtarma;
 t('Eski şema yükseltilirken kullanıcılar, projeler, kütüphane ve anahtar değişmez',()=>assert.deepEqual(after,before));
 console.log(`\n${passed} yükseltme testi geçti.`);
} finally { current.kapat();if(previous!==current)previous.kapat();fs.rmSync(temp,{recursive:true,force:true}); }
