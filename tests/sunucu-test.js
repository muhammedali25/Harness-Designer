/* Sunucu API testleri — GERÇEK sunucuya, GERÇEK veritabanına.
 *
 * Sahte istemciyle sınamak burada yetmez: sınanan şey yetki kurallarının
 * SONUCUDUR ve o sonuç veritabanındaki duruma bağlıdır (kim girdi, ne zaman
 * girdi, kilit kimde). Taklit edilen bir veritabanı, kuralı değil kuralın
 * taklidini sınardı.
 *
 * Her koşuda taze veritabanı dosyası açılır ve sonunda silinir.
 */
'use strict';

const http = require('http');
const path = require('path');
const fs = require('fs');
const vm = require('node:vm');
const { spawn } = require('child_process');

const PORT = 8137;
const KOK = path.resolve(__dirname, '..');
const VT_DOSYA = path.join(__dirname, '.sunucu-test-veri', 'test.db');

let pass = 0, fail = 0;
const basliklar = [];

function t(ad, fn) {
  return Promise.resolve().then(fn).then(() => {
    pass++; console.log('  ✓ ' + ad);
  }, (e) => {
    fail++; console.log('  ✗ ' + ad + '\n      ' + e.message);
  });
}
function ok(k, m) { if (!k) throw new Error(m || 'doğru değil'); }
function eq(a, b, m) { if (a !== b) throw new Error((m || 'eşit değil') + ': ' + JSON.stringify(a) + ' != ' + JSON.stringify(b)); }
function bolum(s) { console.log('\n=== ' + s + ' ==='); basliklar.push(s); }

/* İstek yardımcısı — kimlik başlıkla taşınır, sunucunun beklediği gibi. */
function iste(yontem, yol, kullanici, govde, admin) {
  return new Promise((coz, red) => {
    const veri = govde ? Buffer.from(JSON.stringify(govde), 'utf8') : null;
    const bs = {};
    if (kullanici) bs['X-Remote-User'] = kullanici;
    if (admin) bs['X-Remote-Groups'] = 'harness-admin';
    if (veri) { bs['Content-Type'] = 'application/json'; bs['Content-Length'] = veri.length; }

    const q = http.request({ host: '127.0.0.1', port: PORT, path: yol, method: yontem, headers: bs }, (s) => {
      let g = '';
      s.on('data', (c) => { g += c; });
      s.on('end', () => {
        let j = null;
        try { j = JSON.parse(g); } catch (e) { /* metin cevap olabilir */ }
        coz({ kod: s.statusCode, govde: j, ham: g, setCookie: s.headers['set-cookie'] || [] });
      });
    });
    q.on('error', red);
    if (veri) q.write(veri);
    q.end();
  });
}

/* Çerez taşıyan istek — yerel hesap (giriş) testleri için. */
function isteCerez(yontem, yol, cerez, govde, ekstra) {
  return new Promise((coz, red) => {
    const veri = govde ? Buffer.from(JSON.stringify(govde), 'utf8') : null;
    const bs = Object.assign({}, ekstra || {});
    if (cerez) bs.Cookie = cerez;
    if (veri) { bs['Content-Type'] = 'application/json'; bs['Content-Length'] = veri.length; }
    const q = http.request({ host: '127.0.0.1', port: PORT, path: yol, method: yontem, headers: bs }, (s) => {
      let g = '';
      s.on('data', (c) => { g += c; });
      s.on('end', () => {
        let j = null;
        try { j = JSON.parse(g); } catch (e) { /* metin/pdf olabilir */ }
        coz({ kod: s.statusCode, govde: j, ham: g, ct: s.headers['content-type'] || '', setCookie: s.headers['set-cookie'] || [] });
      });
    });
    q.on('error', red);
    if (veri) q.write(veri);
    q.end();
  });
}

/* Set-Cookie başlığından oturum çerezini "ad=deger" biçiminde çıkarır. */
function cerezAyikla(setCookie) {
  const s = (setCookie || []).find((c) => c.indexOf('harness_oturum=') === 0);
  return s ? s.split(';')[0] : null;
}

/* İstemcinin yaptığı gibi: düz parolayı SHA-256 hex'e çevir. */
function pHash(duz) { return require('crypto').createHash('sha256').update(String(duz), 'utf8').digest('hex'); }

function ornekProje(ad) {
  return { meta: { projectName: ad, drawingNumber: 'HW-1', revision: 'A' }, connectors: [], wires: [] };
}

function bekle(ms) { return new Promise((r) => setTimeout(r, ms)); }

/* ================= Koşu ================= */

let sunucu = null;

async function sunucuBaslat() {
  fs.rmSync(path.dirname(VT_DOSYA), { recursive: true, force: true });
  sunucu = spawn(process.execPath, [
    path.join(KOK, 'sunucu', 'sunucu.js'),
    '--chrome', path.join(KOK, 'tests', 'chrome-yok.exe'),
    '--port', String(PORT), '--vt', VT_DOSYA, '--kok', path.join(KOK, 'app', 'src', 'renderer'),
    /* Testlerin çoğu X-Remote-User başlığıyla kimlik veriyor; 'karma' kipte
       hem başlık hem yerel parola çalışır. 'yerel' kipin başlığı yok saydığı
       ayrı bir Python mantık testiyle doğrulanıyor. */
    '--kimlik', 'karma',
    /* Test yalıtımı: geliştiricinin sunucu/.env dosyası bootstrap root
       oluşturup sayımları bozmasın. */
    '--env', path.join(path.dirname(VT_DOSYA), 'yok.env')
  ], { stdio: ['ignore', 'pipe', 'pipe'] });

  await new Promise((coz, red) => {
    const zaman = setTimeout(() => red(new Error('sunucu 10 sn içinde açılmadı')), 10000);
    sunucu.stdout.on('data', (d) => {
      if (String(d).includes('dinleniyor')) { clearTimeout(zaman); coz(); }
    });
    sunucu.stderr.on('data', (d) => process.stderr.write('  [sunucu] ' + d));
  });
}

/* Windows'ta kill() eşzamansızdır ve SQLite dosya tutamacı süreç GERÇEKTEN
 * çıkana kadar bırakılmaz; hemen silmeye kalkmak EPERM verir. Çıkışı bekleyip
 * birkaç kez deniyoruz. Temizlik başarısız olursa test SONUCU değişmemeli —
 * artık dosya, geçen bir testi düşürmek için yeterli bir sebep değil. */
async function sunucuDurdur() {
  if (sunucu && sunucu.exitCode === null) {
    const cikti = new Promise((coz) => sunucu.once('exit', coz));
    sunucu.kill();
    await Promise.race([cikti, bekle(3000)]);
  }
  for (let i = 0; i < 5; i++) {
    try { fs.rmSync(path.dirname(VT_DOSYA), { recursive: true, force: true }); return; }
    catch (e) { await bekle(200); }
  }
  console.log('  (uyarı: test veritabanı silinemedi — ' + path.dirname(VT_DOSYA) + ')');
}

async function calistir() {
  console.log('Sunucu API testleri');
  await sunucuBaslat();

  await t('İstemci, statik HTML yanıtını gerçek uygulama sunucusu sanmaz', async () => {
    const source = fs.readFileSync(path.join(KOK, 'app/src/renderer/core/sunucu.js'), 'utf8');
    const client = (fetch) => {
      const context = { window: { location: { pathname: '/kablaj/' } }, fetch,
        AbortController, setTimeout, clearTimeout };
      vm.runInNewContext(source, context);
      return context.window.HSunucu;
    };
    const paths = [];
    const staticClient = client(async (url) => {
      paths.push(url);
      return new Response('<!doctype html><title>Static SPA</title>');
    });
    eq(await staticClient.baslat(), 'yok');
    eq(staticClient.acik(), false);
    eq(staticClient.ben(), null);
    eq(paths.join(','), '/kablaj/api/ben');

    const signedIn = client(async (url, options) =>
      fetch('http://127.0.0.1:' + PORT + url.replace(/^\/kablaj/, ''), {
        ...options, headers: { ...options.headers, 'X-Remote-User': 'ayse' }
      }));
    eq(await signedIn.baslat(), 'acik');
    eq(signedIn.ben().uid, 'ayse');

    const needsLogin = client(async () => Response.json({ girisGerekli: true }, { status: 401 }));
    eq(await needsLogin.baslat(), 'giris');
    eq(needsLogin.girisGerekli(), true);
  });

  /* ---------------------------------------------------------------- */
  bolum('Kimlik');

  await t('başlıksız istek 401 döner (kimlik uydurulamaz)', async () => {
    const r = await new Promise((coz) => {
      http.get({ host: '127.0.0.1', port: PORT, path: '/api/ben' }, (s) => {
        s.resume(); s.on('end', () => coz(s.statusCode));
      });
    });
    eq(r, 401, 'başlıksız istek kabul edildi');
  });

  await t('normal kullanıcı yönetici değildir', async () => {
    const r = await iste('GET', '/api/ben', 'ayse');
    eq(r.kod, 200); eq(r.govde.uid, 'ayse'); eq(r.govde.admin, false);
  });

  await t('harness-admin grubu yönetici yapar', async () => {
    const r = await iste('GET', '/api/ben', 'yonetici', null, true);
    eq(r.govde.admin, true);
  });

  await t('LDAP grubu DN biçiminde gelse de tanınır', async () => {
    /* Vekiller grubu ya kısa adıyla ya tam ayırt edici adıyla geçirir.
       Yalnızca birini kabul etmek, yetkinin kurulumda SESSİZCE çalışmaması
       demektir — kimse hata görmez, sadece yönetici yönetici olamaz. */
    const r = await new Promise((coz) => {
      http.get({ host: '127.0.0.1', port: PORT, path: '/api/ben', headers: {
        'X-Remote-User': 'ldapci',
        'X-Remote-Groups': 'CN=Harness-Admin,OU=Gruplar,DC=ehsim,DC=local;CN=Herkes,OU=Gruplar'
      } }, (s) => { let g=''; s.on('data',c=>g+=c); s.on('end',()=>coz(JSON.parse(g))); });
    });
    eq(r.admin, true, 'DN biçimindeki grup tanınmadı');
  });

  await t('başka gruptaki kullanıcı yönetici OLMAZ', async () => {
    const r = await new Promise((coz) => {
      http.get({ host: '127.0.0.1', port: PORT, path: '/api/ben', headers: {
        'X-Remote-User': 'siradan',
        'X-Remote-Groups': 'CN=Muhendisler,OU=Gruplar,DC=ehsim,DC=local'
      } }, (s) => { let g=''; s.on('data',c=>g+=c); s.on('end',()=>coz(JSON.parse(g))); });
    });
    eq(r.admin, false, 'alakasız grup yönetici yaptı');
  });

  /* ---------------------------------------------------------------- */
  bolum('Projeler sunucuda');

  let projeId = null;

  await t('proje oluşturulur ve sunucuda kalır', async () => {
    const r = await iste('POST', '/api/proje', 'ahmet', { icerik: ornekProje('Demet A') });
    eq(r.kod, 201); ok(r.govde.id, 'kimlik dönmedi');
    projeId = r.govde.id;
    eq(r.govde.kunye.ad, 'Demet A', 'künye antetten okunmadı');
  });

  await t('proje LİSTEDE herkese görünür', async () => {
    const r = await iste('GET', '/api/proje', 'ayse');
    eq(r.kod, 200);
    ok(r.govde.projeler.some((p) => p.id === projeId), 'başka kullanıcı projeyi listede görmüyor');
  });

  await t('proje içeriği geri okunur', async () => {
    const r = await iste('GET', '/api/proje/' + projeId, 'ahmet');
    eq(r.kod, 200);
    eq(r.govde.icerik.meta.projectName, 'Demet A');
    eq(r.govde.yazilabilir, true);
  });

  await t('kaydetme yeni SÜRÜM üretir, öncekini ezmez', async () => {
    const p = ornekProje('Demet A'); p.meta.revision = 'B';
    const r = await iste('PUT', '/api/proje/' + projeId, 'ahmet', { icerik: p, tur: 'kayit' });
    eq(r.kod, 200); eq(r.govde.surumNo, 2, 'sürüm numarası artmadı');

    const s = await iste('GET', '/api/proje/' + projeId + '/surumler', 'ahmet');
    eq(s.govde.surumler.length, 2, 'eski sürüm kayboldu');
  });

  await t('eski sürüm okunabilir (revizyon karşılaştırması için)', async () => {
    const r = await iste('GET', '/api/proje/' + projeId + '/surum/1', 'ahmet');
    eq(r.kod, 200); eq(r.govde.icerik.meta.revision, 'A', 'eski sürümün içeriği değişmiş');
  });

  await t('otomatik kayıt da sunucuya yazılır', async () => {
    const r = await iste('PUT', '/api/proje/' + projeId, 'ahmet',
      { icerik: ornekProje('Demet A'), tur: 'otomatik' });
    eq(r.kod, 200); eq(r.govde.tur, 'otomatik');
  });

  /* ---------------------------------------------------------------- */
  bolum('Tek yazar, çok okuyucu');

  await t('proje silme yalnız yöneticiye açıktır; normal sahip de silemez', async () => {
    const p = await iste('POST', '/api/proje', 'ahmet', { icerik: ornekProje('Silme testi') });
    const id = p.govde.id;
    eq((await iste('DELETE', '/api/proje/' + id, 'ahmet')).kod, 403);
    eq((await iste('DELETE', '/api/proje/' + id, 'ayse')).kod, 403);
    const userList = await iste('GET', '/api/proje', 'ahmet');
    eq(userList.govde.projeler.find((p) => p.id === id).silinebilir, false);
    const adminList = await iste('GET', '/api/proje', 'yonetici', null, true);
    eq(adminList.govde.projeler.find((p) => p.id === id).silinebilir, true);
    eq((await iste('DELETE', '/api/proje/' + id, 'yonetici', null, true)).kod, 200);
    eq((await iste('GET', '/api/proje/' + id, 'ahmet')).kod, 404);
    eq((await iste('PUT', '/api/proje/' + id, 'ahmet', {icerik:ornekProje('Eski sekme')})).kod, 404);
  });

  await t('kurtarma kullanıcıya özeldir ve kayıtlı proje sürümünü değiştirmez', async () => {
    const before = await iste('GET', '/api/proje/' + projeId + '/surumler', 'ahmet');
    const kayit = {format:'harness-autosave', recordVersion:1, owner:'ayse', state:ornekProje('Kurtarılacak')};
    eq((await iste('PUT', '/api/kurtarma/oturum-1', 'ahmet', {kayit})).kod,200);
    eq((await iste('PUT', '/api/kurtarma/oturum-2', 'ahmet', {kayit})).kod,200);
    const own = await iste('GET', '/api/kurtarma', 'ahmet');
    eq(own.govde.kayitlar.length,2); eq(own.govde.kayitlar[0].kayit.owner,'ahmet');
    eq((await iste('GET', '/api/kurtarma', 'ayse')).govde.kayitlar.length,0);
    eq((await iste('GET', '/api/kurtarma', 'yonetici', null, true)).govde.kayitlar.length,0);
    await iste('DELETE', '/api/kurtarma/oturum-1', 'ayse');
    eq((await iste('GET', '/api/kurtarma', 'ahmet')).govde.kayitlar.length,2);
    await iste('DELETE', '/api/kurtarma/oturum-1', 'ahmet');
    eq((await iste('GET', '/api/kurtarma', 'ahmet')).govde.kayitlar.length,1);
    eq((await iste('PUT', '/api/kurtarma/bozuk', 'ahmet', {kayit:{}})).kod,400);
    const after = await iste('GET', '/api/proje/' + projeId + '/surumler', 'ahmet');
    eq(after.govde.surumler.length,before.govde.surumler.length);
  });

  await t('ikinci kullanıcı SALT OKUNUR açar', async () => {
    const r = await iste('GET', '/api/proje/' + projeId, 'ayse');
    eq(r.kod, 200, 'görüntüleme engellendi — görüntüleme serbest olmalı');
    eq(r.govde.yazilabilir, false, 'ikinci kullanıcıya yazma izni verildi');
    eq(r.govde.kilitleyen, 'ahmet');
    ok(r.govde.sebep.includes('ahmet'), 'sebepte kilidi tutan yazmıyor');
  });

  await t('ikinci kullanıcının kaydetmesi REDDEDİLİR', async () => {
    const r = await iste('PUT', '/api/proje/' + projeId, 'ayse',
      { icerik: ornekProje('Ayşe ezdi'), tur: 'kayit' });
    eq(r.kod, 409, 'kilitliyken yazma kabul edildi');
  });

  await t('içerik gerçekten ezilmemiş', async () => {
    const r = await iste('GET', '/api/proje/' + projeId, 'ahmet');
    ok(r.govde.icerik.meta.projectName !== 'Ayşe ezdi', 'veri ezildi');
  });

  await t('kilit bırakılınca ikinci kullanıcı yazabilir', async () => {
    await iste('DELETE', '/api/proje/' + projeId + '/kilit', 'ahmet');
    const r = await iste('GET', '/api/proje/' + projeId, 'ayse');
    eq(r.govde.yazilabilir, true, 'kilit bırakıldığı halde yazılamıyor');
    await iste('DELETE', '/api/proje/' + projeId + '/kilit', 'ayse');
  });

  await t('yönetici kilidi devralabilir', async () => {
    await iste('GET', '/api/proje/' + projeId, 'ahmet');            // ahmet kilidi alır
    const r = await iste('GET', '/api/proje/' + projeId, 'yonetici', null, true);
    eq(r.govde.yazilabilir, true, 'yönetici devralamadı');
    await iste('DELETE', '/api/proje/' + projeId + '/kilit', 'yonetici', null, true);
  });

  /* ---------------------------------------------------------------- */
  bolum('Ortak kütüphane');

  let kayitId = null;

  await t('kullanıcı kütüphaneye kayıt ekler', async () => {
    const r = await iste('POST', '/api/kutuphane', 'ahmet',
      { veri: { name: 'Özel Konektör X', manufacturer: 'EHSİM', fixedPinCount: 4 } });
    eq(r.kod, 201);
    kayitId = r.govde.id;
    eq(r.govde.durum, 'dogrulanmamis', 'normal kullanıcının kaydı doğrulanmış geldi');
  });

  await t('BAŞKA kullanıcı o kaydı görür — kütüphane ORTAK', async () => {
    const r = await iste('GET', '/api/kutuphane', 'ayse');
    eq(r.kod, 200);
    const bulunan = r.govde.kayitlar.find((x) => x.id === kayitId);
    ok(bulunan, 'başka kullanıcı eklenen kaydı GÖRMÜYOR — kütüphane ortak değil');
    eq(bulunan.name, 'Özel Konektör X');
    eq(bulunan.sunucuDurum, 'dogrulanmamis');
  });

  await t('adsız kayıt reddedilir', async () => {
    const r = await iste('POST', '/api/kutuphane', 'ahmet', { veri: { manufacturer: 'X' } });
    eq(r.kod, 400);
  });

  await t('BAŞKASININ kaydını normal kullanıcı DEĞİŞTİREMEZ', async () => {
    const r = await iste('PUT', '/api/kutuphane/' + kayitId, 'ayse',
      { veri: { name: 'Ayşe değiştirdi', manufacturer: 'Başka' } });
    eq(r.kod, 403, 'başkasının kütüphane kaydı değiştirilebildi');
    ok(r.govde.hata.includes('yönetici'), 'sebep yöneticiden söz etmiyor');
  });

  await t('kendi doğrulanmamış kaydını düzeltebilir', async () => {
    const r = await iste('PUT', '/api/kutuphane/' + kayitId, 'ahmet',
      { veri: { name: 'Özel Konektör X2', manufacturer: 'EHSİM', fixedPinCount: 4 } });
    eq(r.kod, 200);
  });

  await t('doğrulamayı yalnızca yönetici yapar', async () => {
    const r = await iste('POST', '/api/kutuphane/' + kayitId + '/durum', 'ayse', { durum: 'dogrulanmis' });
    eq(r.kod, 403);
    const y = await iste('POST', '/api/kutuphane/' + kayitId + '/durum', 'yonetici', { durum: 'dogrulanmis' }, true);
    eq(y.kod, 200); eq(y.govde.durum, 'dogrulanmis');
  });

  await t('DOĞRULANDIKTAN sonra ekleyen bile değiştiremez', async () => {
    const r = await iste('PUT', '/api/kutuphane/' + kayitId, 'ahmet', { veri: { name: 'tekrar' } });
    eq(r.kod, 403, 'doğrulanmış kayıt ekleyen tarafından değiştirilebildi');
  });

  /* ---------------------------------------------------------------- */
  bolum('EHSİM stok numarası kuralları');

  await t('BOŞ alanı herkes doldurabilir', async () => {
    const r = await iste('PUT', '/api/stok/d38999-3-plug', 'ayse', { deger: 'EH-1001' });
    eq(r.kod, 200); eq(r.govde.deger, 'EH-1001'); eq(r.govde.giren, 'ayse');
  });

  await t('girilen numara ORTAKTIR — başkası da görür', async () => {
    const r = await iste('GET', '/api/kutuphane', 'ahmet');
    eq(r.govde.stoklar['d38999-3-plug'].deger, 'EH-1001',
      'stok numarası paylaşılmıyor');
  });

  await t('GİREN kişi 15 dakika içinde düzeltebilir', async () => {
    const r = await iste('PUT', '/api/stok/d38999-3-plug', 'ayse', { deger: 'EH-1002' });
    eq(r.kod, 200); eq(r.govde.deger, 'EH-1002');
    ok(r.govde.sebep.includes('dakika'), 'kalan süre bildirilmiyor');
  });

  await t('BAŞKASI dolu numarayı DEĞİŞTİREMEZ', async () => {
    const r = await iste('PUT', '/api/stok/d38999-3-plug', 'ahmet', { deger: 'EH-9999' });
    eq(r.kod, 403, 'başkasının girdiği stok numarası değiştirilebildi');
    ok(r.govde.hata.includes('ayse'), 'sebepte numarayı girenin adı yok');
    ok(r.govde.hata.includes('yönetici'), 'sebep yöneticiye yönlendirmiyor');
  });

  await t('değer gerçekten değişmemiş', async () => {
    const r = await iste('GET', '/api/kutuphane', 'ahmet');
    eq(r.govde.stoklar['d38999-3-plug'].deger, 'EH-1002', 'değer ezilmiş');
  });

  await t('YÖNETİCİ dolu numarayı değiştirebilir', async () => {
    const r = await iste('PUT', '/api/stok/d38999-3-plug', 'yonetici', { deger: 'EH-2000' }, true);
    eq(r.kod, 200); eq(r.govde.deger, 'EH-2000');
  });

  await t('AYNI değeri tekrar yazmak ize kayıt DÜŞMEZ', async () => {
    /* Değişiklik olmayan bir denetim kaydı gürültüdür: 'EH-1 → EH-1'
       satırları birikince gerçek değişiklikler kaybolur. Ayrıca yazma
       atlanmazsa ilk girenin 15 dakikalık düzeltme süresi sessizce
       yeniden başlardı. */
    const once = await iste('GET', '/api/yonetim/denetim', 'yonetici', null, true);
    const oncekiAdet = once.govde.kayitlar.filter((x) => x.eylem === 'stok-no-yaz').length;

    const r = await iste('PUT', '/api/stok/d38999-3-plug', 'yonetici', { deger: 'EH-2000' }, true);
    eq(r.kod, 200, 'aynı değer reddedildi — kabul edilmeli, sadece iz düşmemeli');

    const sonra = await iste('GET', '/api/yonetim/denetim', 'yonetici', null, true);
    const sonrakiAdet = sonra.govde.kayitlar.filter((x) => x.eylem === 'stok-no-yaz').length;
    eq(sonrakiAdet, oncekiAdet, 'değişmeyen değer ize yazıldı');
  });

  /* ---------------------------------------------------------------- */
  bolum('Denetim izi');

  await t('stok numarası değişiklikleri ize yazılır', async () => {
    const r = await iste('GET', '/api/yonetim/denetim', 'yonetici', null, true);
    eq(r.kod, 200);
    const stokIzleri = r.govde.kayitlar.filter((x) => x.eylem === 'stok-no-yaz');
    ok(stokIzleri.length >= 3, 'stok yazımları ize geçmemiş (' + stokIzleri.length + ')');
    const sonuncu = stokIzleri[0];
    eq(sonuncu.uid, 'yonetici');
    ok(sonuncu.eski && sonuncu.eski.includes('EH-1002'), 'eski değer kaydedilmemiş');
  });

  await t('denetim izini normal kullanıcı GÖREMEZ', async () => {
    const r = await iste('GET', '/api/yonetim/denetim', 'ayse');
    eq(r.kod, 403);
  });

  /* ---------------------------------------------------------------- */
  bolum('Statik dosya servisi');

  await t('uygulama aynı sunucudan servis ediliyor', async () => {
    const r = await new Promise((coz) => {
      http.get({ host: '127.0.0.1', port: PORT, path: '/index.html' }, (s) => {
        let g = ''; s.on('data', (c) => { g += c; }); s.on('end', () => coz({ kod: s.statusCode, g: g, h: s.headers }));
      });
    });
    eq(r.kod, 200);
    ok(r.g.includes('Harness Designer'), 'index.html içeriği beklenmedik');
    ok(r.h['content-type'].includes('text/html'), 'yanlış içerik tipi');
  });

  await t('.js doğru MIME tipiyle veriliyor (beyaz ekran kusuru)', async () => {
    const r = await new Promise((coz) => {
      http.get({ host: '127.0.0.1', port: PORT, path: '/app.js' }, (s) => {
        s.resume(); s.on('end', () => coz(s.headers['content-type']));
      });
    });
    ok(String(r).includes('application/javascript'), 'app.js yanlış tiple veriliyor: ' + r);
  });

  await t('dizin kaçışı engelleniyor', async () => {
    const r = await new Promise((coz) => {
      http.get({ host: '127.0.0.1', port: PORT, path: '/../../package.json' }, (s) => {
        s.resume(); s.on('end', () => coz(s.statusCode));
      });
    });
    ok(r === 403 || r === 404, 'kök dışına çıkılabildi: ' + r);
  });

  /* ---------------------------------------------------------------- */
  bolum('Yerel hesaplar (giriş ekranı)');

  let yerelCerez = null;

  await t('kimliksiz istek girisGerekli bayrağı taşır', async () => {
    const r = await isteCerez('GET', '/api/ben', null);
    eq(r.kod, 401);
    ok(r.govde && r.govde.girisGerekli === true, 'girisGerekli bayrağı yok');
  });

  await t('yönetici (başlık) yerel hesap oluşturabilir', async () => {
    const r = await iste('POST', '/api/kullanicilar',
      'yonetici', { uid: 'demirci', ad: 'Ali Demirci', rol: 'kullanici', sifreHash: pHash('gizli1234') }, true);
    eq(r.kod, 201, r.ham);
    eq(r.govde.uid, 'demirci');
  });

  await t('normal kullanıcı kullanıcı listesini göremez (403)', async () => {
    const r = await iste('GET', '/api/kullanicilar', 'ayse');
    eq(r.kod, 403);
  });

  await t('yanlış parola 401', async () => {
    const r = await isteCerez('POST', '/api/giris', null, { kullanici: 'demirci', sifreHash: pHash('yanlis') });
    eq(r.kod, 401);
  });

  await t('bilinmeyen kullanıcı 401 (aynı mesaj — tarama önlenir)', async () => {
    const r = await isteCerez('POST', '/api/giris', null, { kullanici: 'yokboyle', sifreHash: pHash('x') });
    eq(r.kod, 401);
  });

  await t('doğru parola giriş yapar ve çerez verir', async () => {
    const r = await isteCerez('POST', '/api/giris', null, { kullanici: 'demirci', sifreHash: pHash('gizli1234') });
    eq(r.kod, 200, r.ham);
    eq(r.govde.uid, 'demirci');
    eq(r.govde.admin, false);
    yerelCerez = cerezAyikla(r.setCookie);
    ok(yerelCerez, 'Set-Cookie gelmedi');
  });

  await t('çerezle /api/ben kaynak=cerez döndürür', async () => {
    const r = await isteCerez('GET', '/api/ben', yerelCerez);
    eq(r.kod, 200);
    eq(r.govde.uid, 'demirci');
    eq(r.govde.kaynak, 'cerez');
  });

  await t('bozuk çerez giriş sayılmaz (401)', async () => {
    const r = await isteCerez('GET', '/api/ben', 'harness_oturum=sahte.imza');
    eq(r.kod, 401);
  });

  await t('kullanıcı kendi parolasını değiştirebilir', async () => {
    const r = await isteCerez('POST', '/api/parola', yerelCerez,
      { eskiSifreHash: pHash('gizli1234'), yeniSifreHash: pHash('yeniParola9') });
    eq(r.kod, 200, r.ham);
    const g = await isteCerez('POST', '/api/giris', null, { kullanici: 'demirci', sifreHash: pHash('yeniParola9') });
    eq(g.kod, 200, 'yeni parola ile giriş yapılamadı');
  });

  await t('rol root yapılamaz (400)', async () => {
    const r = await iste('PUT', '/api/kullanicilar/demirci', 'yonetici', { rol: 'root' }, true);
    eq(r.kod, 400);
  });

  await t('yönetici kullanıcıyı pasifleştirince giriş yapamaz', async () => {
    const p = await iste('PUT', '/api/kullanicilar/demirci', 'yonetici', { aktif: false }, true);
    eq(p.kod, 200);
    const g = await isteCerez('POST', '/api/giris', null, { kullanici: 'demirci', sifreHash: pHash('yeniParola9') });
    eq(g.kod, 401, 'pasif hesap giriş yaptı');
    /* eski çerez de artık geçersiz */
    const b = await isteCerez('GET', '/api/ben', yerelCerez);
    eq(b.kod, 401, 'pasif hesabın çerezi hâlâ kabul ediliyor');
  });

  await t('çıkış çerezi temizler', async () => {
    const r = await isteCerez('POST', '/api/cikis', yerelCerez);
    eq(r.kod, 200);
    ok((r.setCookie[0] || '').indexOf('Max-Age=0') !== -1, 'çerez silinmedi');
  });

  /* ---------------------------------------------------------------- */
  bolum('Kendi kendine kayıt');

  await t('/api/giris-bilgi kimlik ve kayıt kipini döndürür', async () => {
    const r = await isteCerez('GET', '/api/giris-bilgi', null);
    eq(r.kod, 200);
    eq(r.govde.kimlik, 'karma');          // test sunucusu --kimlik karma
    ok(['acik', 'onay', 'kapali'].indexOf(r.govde.kayit) !== -1);
  });

  await t('kısa kullanıcı adı reddedilir', async () => {
    const r = await isteCerez('POST', '/api/kayit', null, { kullanici: 'ab', ad: 'X', sifreHash: pHash('parola1') });
    eq(r.kod, 400);
  });

  await t('kayıt yeni hesap açar ve hemen giriş yapılır (acik)', async () => {
    const r = await isteCerez('POST', '/api/kayit', null,
      { kullanici: 'yenici', ad: 'Yeni Kişi', sifreHash: pHash('parola1') });
    eq(r.kod, 201, r.ham);
    eq(r.govde.rol, 'kullanici');
    const c = cerezAyikla(r.setCookie);
    ok(c, 'kayıt sonrası çerez gelmedi');
    const b = await isteCerez('GET', '/api/ben', c);
    eq(b.kod, 200);
    eq(b.govde.uid, 'yenici');
  });

  await t('aynı kullanıcı adı ikinci kez alınamaz', async () => {
    const r = await isteCerez('POST', '/api/kayit', null,
      { kullanici: 'yenici', ad: 'Başka', sifreHash: pHash('parola2') });
    eq(r.kod, 409);
  });

  await t('yönetici yeni kullanıcının rolünü yükseltebilir', async () => {
    const r = await iste('PUT', '/api/kullanicilar/yenici', 'yonetici', { rol: 'yonetici' }, true);
    eq(r.kod, 200);
    eq(r.govde.rol, 'yonetici');
  });

  /* ---------------------------------------------------------------- */
  bolum('Doğrudan PDF');

  await t('Chrome yapılandırılmamışsa PDF ucu 501', async () => {
    /* Test sunucusu --chrome almadı; ikili de bulunmayabilir. */
    const r = await iste('POST', '/api/pdf', 'ayse', { html: '<html><body>x</body></html>' });
    ok(r.kod === 501 || r.kod === 200, 'beklenmeyen kod: ' + r.kod);
  });

  /* Bozuk yüzde kaçışı sunucuyu ÖLDÜRÜYORDU. decodeURIComponent istek
     işleyicisinin senkron gövdesinde URIError fırlatıyor, Node yakalanmayan
     istisnada süreci sonlandırıyordu — kimlik doğrulaması gerektirmeyen tek
     bir GET /% bütün servisi düşürüyordu. Bu testlerin değeri dönen kodda
     değil, ARDINDAN SUNUCUNUN AYAKTA OLMASINDA: son sınama onu doğrular. */
  const bozukYollar = ['/%', '/%zz', '/a%E0%A4%A', '/%00x'];
  for (const bozuk of bozukYollar) {
    await t('bozuk yol reddediliyor, süreç yaşıyor: ' + bozuk, async () => {
      const kod = await new Promise((coz, red) => {
        const q = http.get({ host: '127.0.0.1', port: PORT, path: bozuk }, (s2) => {
          s2.resume(); s2.on('end', () => coz(s2.statusCode));
        });
        q.on('error', red);   /* bağlantı sıfırlanması = sunucu öldü */
      });
      eq(kod, 400, bozuk + ' için beklenen 400');
    });
  }

  await t('bozuk isteklerden SONRA sunucu hâlâ hizmet veriyor', async () => {
    const kod = await new Promise((coz, red) => {
      const q = http.get({ host: '127.0.0.1', port: PORT, path: '/' }, (s2) => {
        s2.resume(); s2.on('end', () => coz(s2.statusCode));
      });
      q.on('error', red);
    });
    eq(kod, 200, 'sunucu bozuk isteklerden sonra ayakta kalmadı');
  });

  /* ---------------------------------------------------------------- */
  bolum('XML toplu kütüphane aktarımı');
  const {XML,records:xmlCatalog}=require('../sunucu/kutuphane').loadCatalog(path.join(KOK,'app/src/renderer'));
  const copy=x=>JSON.parse(JSON.stringify(x));
  const xmlCable={kind:'cable',id:'xml-api-flat16',data:{name:'XML 16 damar',conductorCount:16,category:'flat',awg:'28',verified:true}};
  const aktar=(who,records,admin,expected)=>iste('POST','/api/kutuphane/aktar',who,{records,mode:'update',expected},admin);
  await t('XML kablosu türüyle paylaşılır; doğrulama dosyadan alınmaz',async()=>{
    const r=await aktar('ahmet',[xmlCable]);eq(r.kod,200);eq(r.govde.ok,true);eq(r.govde.plan.counts.add,1);
    const all=await iste('GET','/api/kutuphane','ayse');const c=all.govde.kayitlar.find(x=>x.id===xmlCable.id);
    eq(c.recordType,'cable');eq(c.sunucuDurum,'dogrulanmamis');eq(c.verified,false);
  });
  await t('Aynı XML ikinci kez alınırsa denetim izi ve kayıt çoğalmaz',async()=>{
    const before=await iste('GET','/api/yonetim/denetim','yonetici',null,true);eq(before.kod,200);
    const r=await aktar('ahmet',[xmlCable]);eq(r.govde.plan.counts.unchanged,1);
    const after=await iste('GET','/api/yonetim/denetim','yonetici',null,true);eq(after.kod,200);
    eq(JSON.stringify(before.govde),JSON.stringify(after.govde));
  });
  await t('Bir yetkisiz güncelleme varsa aynı topludaki yeni kayıt da yazılmaz',async()=>{
    const changed=copy(xmlCable);changed.data.name='Yetkisiz';
    const r=await aktar('ayse',[{...xmlCable,id:'xml-not-written'},changed]);eq(r.govde.ok,false);eq(r.govde.plan.counts.error,1);
    const all=await iste('GET','/api/kutuphane','ayse');ok(!all.govde.kayitlar.some(x=>x.id==='xml-not-written'));
    eq(all.govde.kayitlar.find(x=>x.id===xmlCable.id).name,xmlCable.data.name);
  });
  await t('Ekleyen XML kaydını günceller; eski önizleme yeni veriyi ezemez',async()=>{
    const oldSignature=XML.signature(xmlCable.data);const changed=copy(xmlCable);changed.data.note='Yeni bilgi';
    eq((await aktar('ahmet',[changed])).govde.ok,true);
    const r=await aktar('ahmet',[xmlCable],false,{['cable:'+xmlCable.id]:oldSignature});eq(r.govde.ok,false);
  });
  await t('Yerleşik kaydı yalnız yönetici XML ile güncelleyebilir',async()=>{
    const c=copy(xmlCatalog.find(x=>x.id==='jst-phr-2'));c.data.note='Kurum güncellemesi';
    eq((await aktar('ahmet',[c])).govde.ok,false);
    eq((await aktar('yonetici',[c],true)).govde.plan.counts.update,1);
    const all=await iste('GET','/api/kutuphane','ayse');eq(all.govde.kayitlar.find(x=>x.id===c.id).sunucuDurum,'dogrulanmamis');
    const spoof=await iste('POST','/api/kutuphane','ahmet',{veri:{id:'jst-phr-3',name:'Taklit'}});eq(spoof.kod,409);
  });
  await t('Referans kontak tablosunu yönetici de XML ile değiştiremez',async()=>{
    const c=copy(xmlCatalog.find(x=>x.readOnly));c.data.currentA=999;
    eq((await aktar('yonetici',[c],true)).govde.ok,false);
  });
  await t('XML stok numarası başka kullanıcının kaydını veya zaman penceresini ezmez',async()=>{
    await iste('PUT','/api/stok/'+xmlCable.id,'ayse',{deger:'00005'});
    const c=copy(xmlCable);c.data.note='Yeni bilgi';c.data.ehsimStockNo='00009';
    eq((await aktar('ahmet',[c])).govde.ok,false);
    c.data.ehsimStockNo='00005';c.data.note='Stok korunarak güncellendi';eq((await aktar('ahmet',[c])).govde.ok,true);
    const all=await iste('GET','/api/kutuphane','ahmet');eq(all.govde.stoklar[xmlCable.id].giren,'ayse');
  });
  await t('Silinmiş kayıt kimliği ve geçersiz tür tüm aktarımı durdurur',async()=>{
    await iste('DELETE','/api/kutuphane/'+xmlCable.id,'yonetici',null,true);
    eq((await aktar('yonetici',[xmlCable],true)).govde.ok,false);
    const r=await aktar('ahmet',[{kind:'bogus',id:'x',data:{name:'X'}}]);eq(r.kod,200);eq(r.govde.ok,false);
    eq((await iste('POST','/api/kutuphane/aktar','ahmet',{mode:'update',records:null})).govde.ok,false);
  });
  await t('Aynı kullanıcının eski sekmesi güncel sürümü ezemez ve ayrı kopya oluşturabilir', async () => {
    const base = ornekProje('QA — İki sekme');
    const created = await iste('POST', '/api/proje', 'ahmet', { icerik: base });
    eq(created.kod, 201);
    const url = '/api/proje/' + created.govde.id;
    const [firstTab, secondTab] = await Promise.all([
      iste('GET', url, 'ahmet'), iste('GET', url, 'ahmet')
    ]);
    eq(firstTab.kod, 200); eq(secondTab.kod, 200);
    eq(firstTab.govde.surumNo, secondTab.govde.surumNo);
    const current = ornekProje('QA — İlk sekme');
    current.meta.revision = 'B';
    current.manufacturingNotes = ['Yazılan kayıt'];
    const stale = ornekProje('QA — İkinci sekme');
    stale.meta.revision = 'C';
    stale.manufacturingNotes = ['Kaybolmaması gereken kayıt'];
    const saved = await iste('PUT', url, 'ahmet',
      { icerik: current, tur: 'kayit', beklenenSurum: firstTab.govde.surumNo });
    eq(saved.kod, 200);
    const rejected = await iste('PUT', url, 'ahmet',
      { icerik: stale, tur: 'kayit', beklenenSurum: secondTab.govde.surumNo });
    eq(rejected.kod, 409);
    eq(rejected.govde.kod, 'surum-cakismasi');
    eq(rejected.govde.beklenenSurum, secondTab.govde.surumNo);
    eq(rejected.govde.surumNo, saved.govde.surumNo);
    eq(rejected.govde.revizyon, 'B');
    const versions = await iste('GET', url + '/surumler', 'ahmet');
    eq(versions.govde.surumler.length, 2);
    const earliest = await iste('GET', url + '/surum/' + firstTab.govde.surumNo, 'ahmet');
    const latest = await iste('GET', url + '/surum/' + saved.govde.surumNo, 'ahmet');
    eq(JSON.stringify(earliest.govde.icerik), JSON.stringify(base));
    eq(JSON.stringify(latest.govde.icerik), JSON.stringify(current));
    const copy = await iste('POST', '/api/proje', 'ahmet', { icerik: stale });
    eq(copy.kod, 201);
    ok(copy.govde.id !== created.govde.id);
    const copied = await iste('GET', '/api/proje/' + copy.govde.id, 'ahmet');
    eq(JSON.stringify(copied.govde.icerik), JSON.stringify(stale));
  });
  await sunucuDurdur();
  console.log('\n' + (fail ? '❌ ' : '✅ ') + pass + ' geçti, ' + fail + ' hata');
  process.exit(fail ? 1 : 0);
}

calistir().catch(async (e) => {
  console.error('KOŞU HATASI: ' + e.message);
  await sunucuDurdur();
  process.exit(1);
});
