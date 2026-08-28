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
    const bs = { 'X-Remote-User': kullanici };
    if (admin) bs['X-Remote-Groups'] = 'harness-admin';
    if (veri) { bs['Content-Type'] = 'application/json'; bs['Content-Length'] = veri.length; }

    const q = http.request({ host: '127.0.0.1', port: PORT, path: yol, method: yontem, headers: bs }, (s) => {
      let g = '';
      s.on('data', (c) => { g += c; });
      s.on('end', () => {
        let j = null;
        try { j = JSON.parse(g); } catch (e) { /* metin cevap olabilir */ }
        coz({ kod: s.statusCode, govde: j, ham: g });
      });
    });
    q.on('error', red);
    if (veri) q.write(veri);
    q.end();
  });
}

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
    '--port', String(PORT), '--vt', VT_DOSYA, '--kok', path.join(KOK, 'app', 'src', 'renderer')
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
  await sunucuDurdur();
  console.log('\n' + (fail ? '❌ ' : '✅ ') + pass + ' geçti, ' + fail + ' hata');
  process.exit(fail ? 1 : 0);
}

calistir().catch(async (e) => {
  console.error('KOŞU HATASI: ' + e.message);
  await sunucuDurdur();
  process.exit(1);
});
