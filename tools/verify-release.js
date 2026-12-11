/* Dağıtım kanıtını sabit sayı yazmadan gerçek koşudan üretir. */
const fs=require('node:fs'),path=require('node:path'),{spawnSync}=require('node:child_process');
const root=path.resolve(__dirname,'..'),docs=path.join(root,'dokumanlar');
const version=JSON.parse(fs.readFileSync(path.join(root,'app/package.json'),'utf8')).version;
function files(dir){return fs.readdirSync(dir,{withFileTypes:true}).flatMap(e=>e.name.startsWith('.')?[]:e.isDirectory()?files(path.join(dir,e.name)):e.name.endsWith('.js')?[path.join(dir,e.name)]:[]);}
const js=['app/src','sunucu','tests','tools'].flatMap(d=>files(path.join(root,d)));
for(const file of js){const r=spawnSync(process.execPath,['--check',file],{encoding:'utf8'});if(r.status!==0)throw Error(file+'\n'+r.stderr);}
const run=spawnSync(process.execPath,[path.join(root,'tests/run-all.js')],{encoding:'utf8',maxBuffer:32*1024*1024,cwd:root});
const log=(run.stdout||'')+(run.stderr||'');
fs.writeFileSync(path.join(docs,`TEST-SONUCLARI-${version}.log`),log);
if(run.status!==0)throw Error('Testler başarısız; ayrıntı TEST-SONUCLARI günlüğünde.');
const report={version,node:process.version,platform:process.platform,suites:(log.match(/^=========== /gm)||[]).length,
  passedChecks:(log.match(/^\s*[✓✔] /gm)||[]).length,syntaxFiles:js.length,exitCode:run.status,
  note:'Kontrol sayısı test çıktısındaki başarılı kontrol satırlarıdır; üretici veri sayfası veya cihaz sertifikası sayısı değildir.'};
fs.writeFileSync(path.join(docs,`DOGRULAMA-${version}.json`),JSON.stringify(report,null,2)+'\n');
console.log(JSON.stringify(report,null,2));
