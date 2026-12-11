/* EHSİM Harness Designer — sunucu.
 *
 * BAĞIMLILIK SIFIR. Yalnızca Node çekirdeği kullanılır (http, fs, crypto,
 * node:sqlite). Hedef makine internete kapalı; `npm install` yok. Bir paket
 * eklemek, o paketi ve bütün alt bağımlılıklarını elle taşımak demektir.
 *
 * İKİ İŞ YAPAR
 *   1. Statik dosya servisi  — uygulamanın kendisi
 *   2. /api/*                — giriş, projeler, kütüphane, stok no, PDF
 *
 * KİMLİK — İKİ KAYNAK (bkz. kimlik())
 *   1. YEREL HESAP: uygulamanın giriş ekranı → imzalı çerez. kullanici
 *      tablosunda sifre_hash. LDAP kurulana kadar EHSİM'in kullandığı yol.
 *   2. TERS VEKİL: X-Remote-User başlığı (LDAP/SSO). Vekil başlığı
 *      doldurursa yerel parolaya bakılmaz. LDAP gelince kod DEĞİŞMEZ.
 *
 * ============================ GÜVENLİK ============================
 *   Bu süreç YALNIZCA 127.0.0.1 üzerinde dinlemeli ve dışarıya yalnızca
 *   ters vekil üzerinden açılmalıdır. Vekil, istemciden gelen X-Remote-User
 *   / X-Remote-Groups başlıklarını SİLMELİDİR — aksi halde herkes o başlığı
 *   kendi gönderip yönetici olur. Çerez yolu bundan etkilenmez (HMAC imzalı)
 *   ama başlık yolu tamamen vekile güvenir.
 *
 *   Varsayılan dinleme adresi bu yüzden 127.0.0.1'dir; --host ile değiştirmek
 *   bilinçli bir eylemdir ve program uyarı basar.
 * ==================================================================
 */
'use strict';

const http = require('http');
const fs = require('fs');
const os = require('os');
const path = require('path');
const crypto = require('crypto');
const { execFile } = require('child_process');

const VT = require('./veritabani.js');
const Y = require('./yetki.js');
const AUTH = require('./auth.js');

/* ================= .env (küçük ayrıştırıcı) =================
 * Bağımlılık sıfır kuralı → dotenv paketi yok. systemd EnvironmentFile= ile
 * de yüklenebilir; bu ayrıştırıcı elle/servis dışı çalıştırmayı kolaylaştırır.
 * process.env'de ZATEN olan bir anahtarın üzerine YAZMAZ. */
function envYukle(dosya) {
  let metin;
  try { metin = fs.readFileSync(dosya, 'utf8'); } catch (e) { return; }
  metin.split(/\r?\n/).forEach((satir) => {
    const s = satir.trim();
    if (!s || s[0] === '#') return;
    const i = s.indexOf('=');
    if (i < 1) return;
    const k = s.slice(0, i).trim();
    let v = s.slice(i + 1).trim();
    if ((v[0] === '"' && v.slice(-1) === '"') || (v[0] === "'" && v.slice(-1) === "'")) v = v.slice(1, -1);
    if (process.env[k] === undefined) process.env[k] = v;
  });
}

/* ================= Ayarlar ================= */

function ayarlar() {
  const a = {
    port: 8099,
    host: '127.0.0.1',
    kok: path.join(__dirname, '..', 'app', 'src', 'renderer'),
    vt: path.join(__dirname, 'veri', 'harness.db'),
    /* Geliştirme kipinde başlık yoksa bu kullanıcı varsayılır. Üretimde
       BOŞ bırakılmalı — boşken başlıksız istek reddedilir. */
    gelistirmeKullanicisi: '',
    adminler: [],
    /* LDAP grubunun adı. Yetki LDAP'ta tanımlanır, uygulamada değil —
     * bkz. kimlik() başlığı. */
    adminGrup: 'harness-admin',
    /* Kimliğin okunacağı başlıklar. Vekiller farklı adlar kullanır:
     * nginx auth_request genelde X-Remote-User, Apache mod_authnz_ldap
     * REMOTE_USER, bazı SSO vekilleri X-Forwarded-User. Sabitlemek yerine
     * ayarlanabilir bıraktık; yanlış başlık adı, herkesin kimliksiz
     * görünmesi demektir ve sebebi kolay bulunmaz. */
    basUser: 'x-remote-user',
    basAd: 'x-remote-name',
    basGrup: 'x-remote-groups',
    /* Başsız Chrome/Chromium ikilisi — doğrudan PDF indirme için. Boşsa
       otomatik aranır (bkz. chromeBul). Yoksa PDF ucu 501 döner ve istemci
       eski "yeni sekmede aç + yazdır" yoluna düşer. */
    chrome: '',
    /* .env yolu — bootstrap root parolası ve isteğe bağlı ayarlar için. */
    env: path.join(__dirname, '.env'),
    /* Kendi kendine kayıt. 'acik' (varsayılan): herkes giriş ekranından hesap
       açar, hemen girer, rol='kullanici'. 'onay': hesap açılır ama pasif,
       yönetici etkinleştirene kadar giriş yapamaz. 'kapali': hesabı yalnız
       yönetici açar. .env'den KAYIT=... ile de verilebilir. */
    kayit: 'acik',
    /* Kimlik kaynağı:
     *   'yerel' (VARSAYILAN) — yalnızca uygulamanın giriş ekranı (sifre_hash).
     *            X-Remote-User başlığı YOK SAYILIR; yanlış yapılandırılmış bir
     *            vekil kimlik uyduramaz. LDAP gelene kadar güvenli varsayılan.
     *   'ldap'  — giriş ekranındaki kullanıcı adı+parola LDAP'a bind edilir.
     *            Parola sunucuya HTTPS üzerinden düz gelir, bind için kullanılır,
     *            SAKLANMAZ. malzeme_talep/app/auth.py ldap_auth ile aynı desen.
     *            Kendi kendine kayıt kapanır; yönetici = LDAP admin grubu.
     *   'karma' — önce yerel parola denenir, tutmazsa LDAP. Geçiş dönemi için.
     * .env'den KIMLIK=... ile de verilebilir. */
    kimlik: 'yerel',
    /* LDAP bind'i yapan komut. Argümanları boşlukla ayrılır; STDIN'e
     * {"kullanici","parola"} JSON'u yazılır, STDOUT'tan {"ok","ad","gruplar"}
     * JSON'u beklenir. Örnek betik: sunucu-ornekleri/ldap/ldap-dogrula.py
     * .env: LDAP_KOMUT=/usr/bin/python3 /opt/harness/sunucu/ldap-dogrula.py */
    ldapKomut: ''
  };
  const arg = process.argv.slice(2);
  for (let i = 0; i < arg.length; i++) {
    const [k, v] = arg[i].includes('=') ? arg[i].split(/=(.*)/s) : [arg[i], arg[i + 1]];
    if (!arg[i].includes('=') && v !== undefined) i++;
    if (k === '--port') a.port = Number(v);
    else if (k === '--host') a.host = v;
    else if (k === '--kok') a.kok = path.resolve(v);
    else if (k === '--vt') a.vt = path.resolve(v);
    else if (k === '--gelistirme') a.gelistirmeKullanicisi = v;
    else if (k === '--admin') a.adminler = String(v).split(',').map((s) => s.trim()).filter(Boolean);
    else if (k === '--admin-grup') a.adminGrup = String(v).trim();
    else if (k === '--bas-user') a.basUser = String(v).toLowerCase();
    else if (k === '--bas-ad') a.basAd = String(v).toLowerCase();
    else if (k === '--bas-grup') a.basGrup = String(v).toLowerCase();
    else if (k === '--chrome') a.chrome = String(v);
    else if (k === '--env') a.env = path.resolve(v);
    else if (k === '--kayit') a.kayit = String(v).trim().toLowerCase();
    else if (k === '--kimlik') a.kimlik = String(v).trim().toLowerCase();
    else if (k === '--ldap-komut') a.ldapKomut = String(v);
  }
  return a;
}

const A = ayarlar();
const Kutuphane = require('./kutuphane.js').service(A.kok,VT,Y);

/* ================= Kimlik ================= */

/* Kimlik ve yetki.
 *
 * ================= LDAP =================
 * Kullanıcılar ve yetkiler LDAP'ta durur; uygulama LDAP'a KENDİSİ BAĞLANMAZ.
 * Zinciri ters vekil kurar:
 *
 *   LDAP  ->  vekil (nginx auth_request / Apache mod_authnz_ldap / SSO)
 *         ->  X-Remote-User, X-Remote-Groups başlıkları
 *         ->  bu uygulama
 *
 * NEDEN DOĞRUDAN BAĞLANMIYOR: Node çekirdeğinde LDAP istemcisi yok; bir
 * paket eklemek "bağımlılık sıfır" kuralını bozar ve kapalı ağda o paketi
 * bütün alt bağımlılıklarıyla elle taşımayı gerektirir. Ayrıca vekilde
 * yapılan kimlik doğrulama, uygulamanın LDAP parolalarını hiç görmemesi
 * demektir — görmediği şeyi sızdıramaz.
 *
 * YÖNETİCİ YETKİSİ LDAP GRUBUNDAN GELİR (--admin-grup, varsayılan
 * 'harness-admin'). Yetkiyi uygulama içinde ayrıca yönetmek, aynı kişiyi iki
 * yerde tanımlamak olurdu; iki liste zamanla ayrışır ve hangisinin doğru
 * olduğu belli olmaz. --admin listesi yalnızca LDAP'sız kurulum ve deneme
 * içindir.
 *
 * Grup adı karşılaştırması BÜYÜK/KÜÇÜK HARF AYIRMAZ ve LDAP'ın tam ayırt
 * edici adını (CN=Harness-Admin,OU=...) da kabul eder: bazı vekiller grubu
 * kısa adıyla, bazıları DN olarak geçirir.
 */
function grupEslesir(gruplar, aranan) {
  const a = String(aranan || '').trim().toLowerCase();
  if (!a) return false;
  return gruplar.some((g) => {
    const s = String(g || '').trim().toLowerCase();
    if (!s) return false;
    if (s === a) return true;
    /* "CN=harness-admin,OU=Gruplar,DC=ehsim,DC=local" -> ilk CN değeri */
    const m = s.match(/^cn=([^,]+)/);
    return !!(m && m[1].trim() === a);
  });
}

/* ================= Oturum çerezi ================= */

/* İmzalı, DURUM TUTMAYAN çerez: sunucuda oturum tablosu yok. Biçim:
 *   base64url(JSON{uid,iat}) . base64url(HMAC-SHA256(payload, gizli))
 * Doğrulama: HMAC'i yeniden hesapla (sabit zamanlı), iat yaşını kontrol et. */
const CEREZ_AD = 'harness_oturum';
const OTURUM_OMUR_MS = 7 * 24 * 60 * 60 * 1000;

function b64url(buf) {
  return Buffer.from(buf).toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
function b64urlCoz(s) {
  s = String(s).replace(/-/g, '+').replace(/_/g, '/');
  return Buffer.from(s, 'base64');
}

function oturumUret(uid) {
  const govde = b64url(JSON.stringify({ uid: uid, iat: Date.now() }));
  const imza = b64url(crypto.createHmac('sha256', VT.oturumGizli()).update(govde).digest());
  return govde + '.' + imza;
}

function oturumCoz(token) {
  if (!token || token.indexOf('.') === -1) return null;
  const [govde, imza] = token.split('.');
  const beklenen = b64url(crypto.createHmac('sha256', VT.oturumGizli()).update(govde).digest());
  if (!AUTH.esitZamanGuvenli(imza, beklenen)) return null;
  let j;
  try { j = JSON.parse(b64urlCoz(govde).toString('utf8')); } catch (e) { return null; }
  if (!j || !j.uid || !j.iat) return null;
  if (Date.now() - j.iat > OTURUM_OMUR_MS) return null;
  return j.uid;
}

function cerezOku(req, ad) {
  const ham = req.headers.cookie || '';
  const parcalar = ham.split(';');
  for (let i = 0; i < parcalar.length; i++) {
    const es = parcalar[i].indexOf('=');
    if (es === -1) continue;
    if (parcalar[i].slice(0, es).trim() === ad) {
      return decodeURIComponent(parcalar[i].slice(es + 1).trim());
    }
  }
  return null;
}

function cerezYaz(req, res, token) {
  const guvenli = req.headers['x-forwarded-proto'] === 'https' ||
    (req.socket && req.socket.encrypted);
  const parcalar = [
    CEREZ_AD + '=' + encodeURIComponent(token),
    'Path=/', 'HttpOnly', 'SameSite=Lax',
    'Max-Age=' + Math.floor(OTURUM_OMUR_MS / 1000)
  ];
  if (guvenli) parcalar.push('Secure');
  res.setHeader('Set-Cookie', parcalar.join('; '));
}

function cerezSil(res) {
  res.setHeader('Set-Cookie', CEREZ_AD + '=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0');
}

/* ================= Kimlik ================= */

/* İKİ KAYNAK, tek sonuç. Sıra: çerez → başlık → geliştirme kullanıcısı.
 *
 *   ÇEREZ    — uygulamanın giriş ekranından gelen yerel hesap. kullanici
 *              tablosundan rol ve aktif okunur; yönetici = rol ∈ {root,yonetici}.
 *   BAŞLIK   — X-Remote-User (LDAP/SSO, ters vekil). LDAP kurulunca bu yol
 *              devreye girer; yönetici = X-Remote-Groups'ta admin grubu.
 *   GELİŞTİRME — --gelistirme <kullanici> ile, başlıksız denemeler için.
 *
 * Hiçbiri yoksa null → istemci giriş ekranını gösterir. */
function kimlik(req) {
  /* 1) Çerez — her kimlik kipinde geçerli (LDAP/yerel girişten sonra çerez
     kurulur; kimlik() bir daha LDAP'a gitmez). */
  const uidC = oturumCoz(cerezOku(req, CEREZ_AD));
  if (uidC) {
    const u = VT.kullanici(uidC);
    if (u && u.aktif) {
      return {
        uid: u.uid,
        ad: u.ad || u.uid,
        /* admin: LDAP grubundan türetilen bayrak (u.admin) VEYA elle atanan rol. */
        admin: !!u.admin || AUTH.yoneticiRol(u.rol),
        rol: u.rol,
        kaynak: 'cerez'
      };
    }
    /* Çerez geçerli ama hesap silinmiş/pasif → çerezi yok say. */
  }

  /* 2) Başlık (ters vekil) — YALNIZCA kimlik kipi başlığa güveniyorsa.
     'yerel' kipte X-Remote-User TAMAMEN yok sayılır: yanlış yapılandırılmış
     bir vekil ya da doğrudan erişen biri kimlik uyduramaz. */
  let uid = '';
  let ad = '';
  let gruplar = [];
  if (A.kimlik !== 'yerel') {
    uid = req.headers[A.basUser] || '';
    ad = req.headers[A.basAd] || '';
    gruplar = String(req.headers[A.basGrup] || '').split(/[,;]/).map((s) => s.trim());
  }

  /* 3) Geliştirme kullanıcısı */
  if (!uid && A.gelistirmeKullanicisi) {
    uid = A.gelistirmeKullanicisi;
    ad = A.gelistirmeKullanicisi;
    gruplar = A.adminler.includes(uid) ? [A.adminGrup] : [];
  }
  if (!uid) return null;

  uid = String(uid).slice(0, 128);
  const admin = A.adminler.includes(uid) || grupEslesir(gruplar, A.adminGrup);
  return { uid: uid, ad: String(ad || uid).slice(0, 200), admin: admin, gruplar: gruplar, kaynak: 'baslik' };
}

/* ================= HTTP yardımcıları ================= */

function json(res, kod, govde) {
  const b = Buffer.from(JSON.stringify(govde), 'utf8');
  res.writeHead(kod, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': b.length,
    'Cache-Control': 'no-store'
  });
  res.end(b);
}

function hata(res, kod, mesaj) { json(res, kod, { hata: mesaj }); }

function govdeOku(req, limitMB) {
  return new Promise((coz, red) => {
    const limit = (limitMB || 32) * 1024 * 1024;
    let boyut = 0;
    const parcalar = [];
    req.on('data', (c) => {
      boyut += c.length;
      if (boyut > limit) { red(new Error('gövde çok büyük (' + limitMB + ' MB sınırı)')); req.destroy(); return; }
      parcalar.push(c);
    });
    req.on('end', () => {
      const s = Buffer.concat(parcalar).toString('utf8');
      if (!s) return coz(null);
      try { coz(JSON.parse(s)); } catch (e) { red(new Error('geçersiz JSON: ' + e.message)); }
    });
    req.on('error', red);
  });
}

/* ================= Statik dosya ================= */

const TIPLER = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2'
};

function statik(req, res, yol) {
  let p = yol === '/' ? '/index.html' : yol;

  /* decodeURIComponent BOZUK yüzde kaçışında (GET /% gibi) URIError fırlatır.
     Burası istek işleyicisinin senkron gövdesi olduğu için, yakalanmayan bir
     fırlatma Node'un varsayılan davranışıyla SÜRECİ SONLANDIRIR: kimlik
     doğrulaması bile gerektirmeyen tek bir istek sunucuyu düşürebilirdi. */
  let cozulmus;
  try {
    cozulmus = decodeURIComponent(p);
  } catch (e) {
    return hata(res, 400, 'geçersiz yol kodlaması');
  }

  /* NUL baytı yolu erkenden keser: fs çağrıları NUL içeren yolda senkron
     TypeError fırlatır ve yukarıdakiyle aynı sonucu doğurur. Ayrıca uzantı
     denetimini atlatmanın klasik yoludur. */
  if (cozulmus.indexOf('\0') !== -1) {
    return hata(res, 400, 'geçersiz yol');
  }

  const dosya = path.join(A.kok, cozulmus);

  /* Dizin kaçışı. path.join('..') zincirini normalize eder; kökün DIŞINA
     çıkan her yol reddedilir. */
  if (!dosya.startsWith(A.kok + path.sep) && dosya !== path.join(A.kok, 'index.html')) {
    return hata(res, 403, 'yasak');
  }
  fs.stat(dosya, (e, st) => {
    if (e || !st.isFile()) { res.writeHead(404); return res.end('bulunamadı'); }

    /* ETag + no-cache: tarayıcı önbelleğe alır ama HER KULLANIMDA doğrular.
       Uzun önbellek, dağıtımdan sonra kullanıcının eski sürümde kalması ve
       bunu fark etmemesi demektir. */
    const etag = '"' + st.size.toString(16) + '-' + st.mtimeMs.toString(16) + '"';
    if (req.headers['if-none-match'] === etag) { res.writeHead(304); return res.end(); }

    res.writeHead(200, {
      'Content-Type': TIPLER[path.extname(dosya).toLowerCase()] || 'application/octet-stream',
      'Content-Length': st.size,
      'Cache-Control': 'no-cache',
      'ETag': etag
    });
    fs.createReadStream(dosya).pipe(res);
  });
}

/* ================= API ================= */

function kunyeCikar(icerik) {
  /* Proje künyesi antetten okunur. İçeriği sunucuda AYRIŞTIRMIYORUZ —
     yalnızca listede göstermek için üç alan alınıyor. Şema bilgisi sunucuya
     sızarsa istemci ile sunucu iki ayrı şema anlayışına sahip olur. */
  try {
    const m = (icerik && icerik.meta) || {};
    return {
      ad: String(m.projectName || '').slice(0, 300),
      dokNo: String(m.drawingNumber || '').slice(0, 100),
      revizyon: String(m.revision || '').slice(0, 50)
    };
  } catch (e) { return { ad: '', dokNo: '', revizyon: '' }; }
}

/* ================= LDAP ================= */

/* LDAP bind'i dış komuta yaptırır (Node çekirdeğinde LDAP istemcisi yok →
 * bağımlılık sıfır kuralı). Komut STDIN'den {"kullanici","parola"} okur,
 * STDOUT'a {"ok","ad","gruplar"} yazar. Örnek: sunucu-ornekleri/ldap/ldap-dogrula.py
 * -> Promise<{ ok, ad?, gruplar?, sebep? }> */
function ldapGiris(kullanici, parola) {
  return new Promise((coz) => {
    if (!A.ldapKomut) return coz({ ok: false, sebep: 'LDAP yapılandırılmadı' });
    const parcalar = A.ldapKomut.split(/\s+/).filter(Boolean);
    let cocuk;
    try {
      cocuk = execFile(parcalar[0], parcalar.slice(1),
        { timeout: 15000, maxBuffer: 256 * 1024 }, (err, stdout) => {
          const metin = String(stdout || '').trim();
          if (!metin) return coz({ ok: false, sebep: 'LDAP doğrulaması yapılamadı' });
          let j;
          try { j = JSON.parse(metin); } catch (e) { return coz({ ok: false, sebep: 'LDAP yanıtı okunamadı' }); }
          if (!j || !j.ok) return coz({ ok: false, sebep: (j && j.sebep) || 'kullanıcı adı veya parola hatalı' });
          coz({
            ok: true,
            ad: String(j.ad || kullanici).slice(0, 200),
            gruplar: Array.isArray(j.gruplar) ? j.gruplar.map(String) : []
          });
        });
    } catch (e) {
      return coz({ ok: false, sebep: 'LDAP komutu çalıştırılamadı' });
    }
    try {
      cocuk.stdin.write(JSON.stringify({ kullanici: kullanici, parola: String(parola) }));
      cocuk.stdin.end();
    } catch (e) { /* execFile geri çağrısı hatayı zaten ele alır */ }
  });
}

/* Kimlik gerektirmeyen uçlar — istek işleyicisinden ÖNCE ele alınır. */
async function apiGiris(req, res) {
  const g = await govdeOku(req, 4).catch(() => null);
  const kadi = String((g && g.kullanici) || '').trim().toLowerCase().slice(0, 128);
  if (!kadi) return hata(res, 400, 'kullanıcı adı gerekli');

  /* 1) YEREL PAROLA — kimlik 'yerel' veya 'karma' ise. */
  if (A.kimlik === 'yerel' || A.kimlik === 'karma') {
    const hash = AUTH.hashNormalize(g && g.sifreHash);
    const u = VT.kullanici(kadi);
    if (hash && AUTH.parolaDogru(u, hash)) {
      const admin = !!u.admin || AUTH.yoneticiRol(u.rol);
      VT.kullaniciYaz(u.uid, u.ad, admin);
      cerezYaz(req, res, oturumUret(u.uid));
      VT.denetimYaz(u.uid, 'giris', 'kullanici', u.uid, null, null, null);
      return json(res, 200, { uid: u.uid, ad: u.ad, admin: admin, rol: u.rol });
    }
    /* 'yerel'de LDAP yok. 'karma'da yalnız düz parola gönderilmişse LDAP'a
       düşülür (yalnız sifreHash gönderen istek = yerel istemci → burada biter). */
    if (A.kimlik === 'yerel' || (A.kimlik === 'karma' && !(g && g.parola))) {
      return hata(res, 401, 'kullanıcı adı veya parola hatalı');
    }
  }

  /* 2) LDAP — kimlik 'ldap' veya (karma + düz parola var). */
  if (A.kimlik === 'ldap' || A.kimlik === 'karma') {
    const parola = g && g.parola;
    if (!parola) return hata(res, 400, 'parola gerekli');
    const y = await ldapGiris(kadi, parola);
    if (!y.ok) return hata(res, 401, y.sebep || 'kullanıcı adı veya parola hatalı');

    const ldapAdmin = A.adminler.includes(kadi) || grupEslesir(y.gruplar, A.adminGrup);
    VT.kullaniciYaz(kadi, y.ad, ldapAdmin);        // yeni kullanıcıyı da açar
    const u = VT.kullanici(kadi);
    if (!u.aktif) return hata(res, 403, 'hesabınız pasif — yöneticiye başvurun');
    const admin = !!ldapAdmin || AUTH.yoneticiRol(u.rol);
    cerezYaz(req, res, oturumUret(u.uid));
    VT.denetimYaz(u.uid, 'giris-ldap', 'kullanici', u.uid, null, null, null);
    return json(res, 200, { uid: u.uid, ad: u.ad, admin: admin, rol: u.rol });
  }

  return hata(res, 401, 'kullanıcı adı veya parola hatalı');
}

/* Kendi kendine kayıt. --kayit / KAYIT ayarına göre davranır:
 *   'acik'   -> hesap açılır, HEMEN girer (çerez), rol='kullanici'
 *   'onay'   -> hesap açılır ama PASİF; yönetici etkinleştirene kadar giremez
 *   'kapali' -> uç reddedilir; hesabı yalnız yönetici açar
 * Yönetici yükseltmesi her zaman ayrı bir iştir (Yönetim → Kullanıcılar). */
async function apiKayit(req, res) {
  if (A.kimlik === 'ldap') {
    return hata(res, 403, 'LDAP kipinde hesaplar LDAP üzerinden gelir — kayıt kapalı');
  }
  if (A.kayit === 'kapali') {
    return hata(res, 403, 'kendi kendine kayıt kapalı — yöneticiye başvurun');
  }
  const g = await govdeOku(req, 4).catch(() => null);
  const kadi = String((g && g.kullanici) || '').trim().toLowerCase();
  const ad = String((g && g.ad) || '').trim().slice(0, 200) || kadi;
  const hash = AUTH.hashNormalize(g && g.sifreHash);
  if (!/^[a-z0-9._-]{3,32}$/.test(kadi)) {
    return hata(res, 400, 'kullanıcı adı: 3-32 karakter, küçük harf/rakam/. _ -');
  }
  if (!hash) return hata(res, 400, 'parola gerekli');
  if (VT.kullanici(kadi)) return hata(res, 409, 'bu kullanıcı adı zaten alınmış');

  const onaySiz = A.kayit === 'onay';
  const u = VT.kullaniciEkle(kadi, ad, hash, 'kullanici', '');
  if (onaySiz) VT.kullaniciGuncelle(kadi, { aktif: false });
  VT.denetimYaz(kadi, 'kayit', 'kullanici', kadi, null,
    { ad: ad, aktif: onaySiz ? 0 : 1 }, onaySiz ? 'yönetici onayı bekliyor' : null);

  if (onaySiz) {
    return json(res, 202, { uid: u.uid, onayBekliyor: true });
  }
  VT.kullaniciYaz(u.uid, u.ad, false);
  cerezYaz(req, res, oturumUret(u.uid));
  return json(res, 201, { uid: u.uid, ad: u.ad, admin: false, rol: 'kullanici' });
}

async function api(req, res, yol, k) {
  const parca = yol.split('/').filter(Boolean);   // ['api', ...]
  const bolum = parca[1];
  const M = req.method;

  /* ---- kim ---- */
  if (bolum === 'ben' && M === 'GET') {
    /* Çerez oturumunu her ben çağrısında tazele (kayan ömür). */
    if (k.kaynak === 'cerez') cerezYaz(req, res, oturumUret(k.uid));
    return json(res, 200, {
      uid: k.uid, ad: k.ad, admin: k.admin, rol: k.rol || null, kaynak: k.kaynak,
      pdfSunucu: !!chromeYolu,
      duzeltmeSuresiDk: Y.DUZELTME_SURESI_DK,
      kilitZamanAsimiDk: Y.KILIT_ZAMAN_ASIMI_DK
    });
  }

  /* ---- çıkış: kimlik gerektirmez, istek işleyicisinde ele alınır ---- */

  /* ---- kendi parolanı değiştir ---- */
  if (bolum === 'parola' && M === 'POST') {
    if (k.kaynak !== 'cerez') return hata(res, 400, 'parola yalnızca yerel hesaplarda değiştirilir');
    const g = await govdeOku(req, 4);
    const yeni = AUTH.hashNormalize(g && g.yeniSifreHash);
    if (!yeni) return hata(res, 400, 'yeni parola gerekli');
    const u = VT.kullanici(k.uid);
    if (u && u.sifre_hash && !AUTH.parolaDogru(u, AUTH.hashNormalize(g && g.eskiSifreHash))) {
      return hata(res, 403, 'mevcut parola hatalı');
    }
    VT.kullaniciGuncelle(k.uid, { sifre_hash: yeni });
    VT.denetimYaz(k.uid, 'parola-degistir', 'kullanici', k.uid, null, null, null);
    return json(res, 200, { ok: true });
  }

  /* ---- kullanıcı yönetimi (yalnız yönetici) ---- */
  if (bolum === 'kullanicilar') {
    const karar = Y.yonetici(k);
    if (!karar.izin) return hata(res, 403, karar.sebep);
    const uid = parca[2] ? decodeURIComponent(parca[2]) : null;

    if (!uid && M === 'GET') return json(res, 200, { kullanicilar: VT.kullaniciListe() });

    if (!uid && M === 'POST') {
      const g = await govdeOku(req, 4);
      const yeni = String((g && g.uid) || '').trim().toLowerCase().slice(0, 128);
      if (!/^[a-z0-9._-]{2,}$/.test(yeni)) {
        return hata(res, 400, 'geçersiz kullanıcı adı — küçük harf, rakam ve . _ - kullanın');
      }
      if (VT.kullanici(yeni)) return hata(res, 409, 'bu kullanıcı adı zaten var');
      const rol = (AUTH.rolGecerli(g.rol) && g.rol !== 'root') ? g.rol : 'kullanici';
      const hash = g.sifreHash ? AUTH.hashNormalize(g.sifreHash) : null;
      const u = VT.kullaniciEkle(yeni, String(g.ad || yeni).slice(0, 200), hash, rol,
        String(g.sicil || '').slice(0, 40));
      VT.denetimYaz(k.uid, 'kullanici-ekle', 'kullanici', yeni, null, { ad: u.ad, rol: u.rol }, null);
      return json(res, 201, { uid: u.uid, rol: u.rol });
    }

    if (!uid) return hata(res, 405, 'yöntem desteklenmiyor');
    const hedef = VT.kullanici(uid);
    if (!hedef) return hata(res, 404, 'kullanıcı bulunamadı');

    if (M === 'PUT') {
      const g = await govdeOku(req, 4);
      const alanlar = {};
      if (g.ad !== undefined) alanlar.ad = String(g.ad).slice(0, 200);
      if (g.sicil !== undefined) alanlar.sicil = String(g.sicil).slice(0, 40);
      if (g.sifreHash) {
        const h = AUTH.hashNormalize(g.sifreHash);
        if (!h) return hata(res, 400, 'geçersiz parola');
        alanlar.sifre_hash = h;
      }
      if (g.rol !== undefined) {
        if (hedef.rol === 'root') return hata(res, 403, 'root hesabının rolü değiştirilemez');
        if (!AUTH.rolGecerli(g.rol) || g.rol === 'root') return hata(res, 400, 'geçersiz rol');
        alanlar.rol = g.rol;
      }
      if (g.aktif !== undefined) {
        if (hedef.rol === 'root') return hata(res, 403, 'root hesabı pasifleştirilemez');
        alanlar.aktif = !!g.aktif;
      }
      const u = VT.kullaniciGuncelle(uid, alanlar);
      VT.denetimYaz(k.uid, 'kullanici-guncelle', 'kullanici', uid,
        { rol: hedef.rol, aktif: !!hedef.aktif }, { rol: u.rol, aktif: !!u.aktif }, null);
      return json(res, 200, { uid: u.uid, rol: u.rol, aktif: !!u.aktif });
    }

    return hata(res, 404, 'bilinmeyen kullanıcı eylemi');
  }

  /* ---- doğrudan PDF (sunucuda başsız Chrome) ---- */
  if (bolum === 'pdf' && M === 'POST') {
    if (!chromeYolu) return hata(res, 501, 'sunucuda PDF üretimi yapılandırılmadı');
    const g = await govdeOku(req, 64);
    if (!g || typeof g.html !== 'string' || !g.html) return hata(res, 400, 'html gerekli');
    try {
      const pdf = await htmlToPdf(g.html);
      res.writeHead(200, {
        'Content-Type': 'application/pdf',
        'Content-Length': pdf.length,
        'Content-Disposition': 'attachment; filename="' +
          encodeURIComponent(String(g.isim || 'harness') + '.pdf') + '"',
        'Cache-Control': 'no-store'
      });
      return res.end(pdf);
    } catch (e) {
      console.error('PDF hatası: ' + (e && e.message ? e.message : e));
      return hata(res, 500, 'PDF üretilemedi');
    }
  }

  /* ---- projeler ---- */
  // Kurtarma kişiseldir. Taslaklar kayıtlı projenin son sürümünü değiştirmez.
  if (bolum === 'kurtarma') {
    const id = parca[2];
    if (!id && M === 'GET') return json(res, 200, { kayitlar: VT.kurtarmaListe(k.uid) });
    if (!id || !/^[a-zA-Z0-9_-]{1,100}$/.test(id)) return hata(res, 400, 'Geçersiz kurtarma kimliği.');
    if (M === 'PUT') {
      const g = await govdeOku(req);
      const r = g && g.kayit;
      if (!r || r.format !== 'harness-autosave' || r.recordVersion !== 1 || !r.state || !r.state.meta)
        return hata(res, 400, 'Geçersiz kurtarma kaydı.');
      VT.kurtarmaYaz(k.uid, id, Object.assign({}, r, { owner: k.uid, recoveryId: id }));
      return json(res, 200, { ok: true });
    }
    if (M === 'DELETE') { VT.kurtarmaSil(k.uid, id); return json(res, 200, { ok: true }); }
    return hata(res, 405, 'Yöntem desteklenmiyor.');
  }

  if (bolum === 'proje') {
    const id = parca[2];

    if (!id && M === 'GET') {
      const liste = VT.projeListe(false).map((p) => ({
        id: p.id, ad: p.ad, dokNo: p.dok_no, revizyon: p.revizyon,
        silinebilir: Y.projeyiSil(k, p).izin, sahip: p.sahip_uid, olusturma: p.olusturma, guncelleme: p.guncelleme,
        guncelleyen: p.guncelleyen, kayitSayisi: p.kayit_sayisi,
        kilitleyen: (p.kilit_uid && !Y.kilitOlu(
          { son_canlilik: p.kilit_canlilik }, VT.simdi())) ? p.kilit_uid : null,
        /* Ham kilit bilgisi de veriliyor: yönetici ekranı ÖLÜ kilidi de
         * görebilmeli. kilitleyen alanı ölü kilidi gizler (doğru davranış —
         * normal kullanıcı için o kilit yok sayılır) ama yönetici "kim
         * bıraktı, ne zaman koptu" sorusunu sorabilmeli. */
        kilitHam: p.kilit_uid ? {
          uid: p.kilit_uid,
          alindi: p.kilit_alindi,
          sonCanlilik: p.kilit_canlilik,
          olu: Y.kilitOlu({ son_canlilik: p.kilit_canlilik }, VT.simdi())
        } : null
      }));
      return json(res, 200, { projeler: liste });
    }

    if (!id && M === 'POST') {
      const g = await govdeOku(req);
      if (!g || !g.icerik) return hata(res, 400, 'icerik gerekli');
      const yeniId = crypto.randomUUID();
      const ku = kunyeCikar(g.icerik);
      VT.projeOlustur(yeniId, k.uid, ku);
      const no = VT.surumYaz(yeniId, k.uid, JSON.stringify(g.icerik), 'kayit', ku);
      VT.kilitAl(yeniId, k.uid);
      VT.denetimYaz(k.uid, 'proje-olustur', 'proje', yeniId, null, ku, null);
      return json(res, 201, { id: yeniId, surumNo: no, kunye: ku });
    }

    if (!id) return hata(res, 405, 'yöntem desteklenmiyor');

    const p = VT.proje(id);
    if (!p || p.silindi) return hata(res, 404, 'proje bulunamadı');
    const kl = VT.kilit(id);
    const eylem = parca[3];

    /* Aç — görüntüleme herkese açık. Kilit yoksa yazma kilidi de alınır. */
    if (!eylem && M === 'GET') {
      const s = VT.sonSurum(id);
      if (!s) return hata(res, 404, 'projenin hiç sürümü yok');
      const karar = Y.projeyiDuzenle(k, p, kl, VT.simdi());
      if (karar.izin) VT.kilitAl(id, k.uid);
      return json(res, 200, {
        id: id,
        icerik: JSON.parse(s.icerik),
        surumNo: s.surum_no,
        zaman: s.zaman,
        tur: s.tur,
        yazilabilir: karar.izin,
        sebep: karar.sebep,
        kilitleyen: kl && !Y.kilitOlu(kl, VT.simdi()) ? kl.uid : null,
        sahip: p.sahip_uid
      });
    }

    /* Kaydet / otomatik kaydet */
    if (!eylem && M === 'PUT') {
      const g = await govdeOku(req);
      if (!g || !g.icerik) return hata(res, 400, 'icerik gerekli');
      const simdikiProje = VT.proje(id);
      if (!simdikiProje || simdikiProje.silindi) return hata(res, 404, 'proje bulunamadı');
      const karar = Y.projeyiDuzenle(k, simdikiProje, VT.kilit(id), VT.simdi());
      if (!karar.izin) return hata(res, 409, karar.sebep);
      if (g.beklenenSurum != null && (!Number.isSafeInteger(g.beklenenSurum) || g.beklenenSurum < 1))
        return hata(res, 400, 'geçersiz temel sürüm numarası');
      const tur = g.tur === 'otomatik' ? 'otomatik' : 'kayit';
      const ku = kunyeCikar(g.icerik);
      const no = VT.surumYaz(id, k.uid, JSON.stringify(g.icerik), tur, ku, g.beklenenSurum);
      if (no?.conflict) return json(res, 409, {
        hata: 'Bu proje başka bir sekmede kaydedildi. Açık değişikliklerinizi ayrı bir kopya olarak kaydedebilirsiniz.',
        kod: 'surum-cakismasi', beklenenSurum: g.beklenenSurum,
        surumNo: no.surumNo, zaman: no.zaman, yazan: no.yazan, revizyon: simdikiProje.revizyon
      });
      VT.kilitAl(id, k.uid);
      return json(res, 200, { surumNo: no, zaman: VT.sonSurum(id)?.zaman || null, tur: tur, kunye: ku });
    }

    if (!eylem && M === 'DELETE') {
      const karar = Y.projeyiSil(k, p);
      if (!karar.izin) return hata(res, 403, karar.sebep);
      VT.projeSil(id, k.uid);
      return json(res, 200, { silindi: true });
    }

    if (eylem === 'canlilik' && M === 'POST') {
      const tazelendi = VT.kilitTazele(id, k.uid);
      if (!tazelendi) {
        const karar = Y.projeyiDuzenle(k, p, VT.kilit(id), VT.simdi());
        return json(res, 200, { kilit: false, sebep: karar.sebep });
      }
      return json(res, 200, { kilit: true });
    }

    if (eylem === 'kilit' && M === 'DELETE') {
      if (kl && kl.uid !== k.uid && !k.admin) return hata(res, 403, 'kilit sizde değil');
      if (kl && kl.uid !== k.uid) {
        VT.denetimYaz(k.uid, 'kilit-zorla-al', 'proje', id, { kilit: kl.uid }, null, 'yönetici devraldı');
      }
      VT.kilitZorlaBirak(id);
      return json(res, 200, { birakildi: true });
    }

    if (eylem === 'surumler' && M === 'GET') {
      return json(res, 200, { surumler: VT.surumListe(id) });
    }

    if (eylem === 'surum' && M === 'GET') {
      const s = VT.surum(id, Number(parca[4]));
      if (!s) return hata(res, 404, 'sürüm bulunamadı');
      return json(res, 200, { surumNo: s.surum_no, icerik: JSON.parse(s.icerik), zaman: s.zaman, yazan: s.yazan_uid });
    }

    return hata(res, 404, 'bilinmeyen proje eylemi');
  }

  /* ---- kütüphane ---- */
  if (bolum === 'kutuphane') {
    const id = parca[2];

    if(id==='aktar' && M==='POST') {
      const g=await govdeOku(req,16);
      const result=Kutuphane.importRecords(k,g);
      return json(res,200,result);
    }

    if (!id && M === 'GET') {
      const kayitlar = VT.kutuphaneListe().map((r) => {
        const v = JSON.parse(r.veri);
        v.id = r.id;
        v.sunucuDurum = r.durum;
        v.ekleyen = r.ekleyen_uid;
        v.eklenme = r.eklenme;
        return v;
      });
      const stoklar = {};
      VT.stokListe().forEach((s) => {
        stoklar[s.kayit_id] = { deger: s.deger, giren: s.giren_uid, giris: s.giris };
      });
      return json(res, 200, { kayitlar: kayitlar, stoklar: stoklar });
    }

    if (!id && M === 'POST') {
      const g = await govdeOku(req);
      if (!g || !g.veri || !String(g.veri.name || '').trim()) {
        return hata(res, 400, 'kaydın adı zorunludur');
      }
      const karar = Y.kutuphaneyeEkle(k);
      const yeniId = String(g.veri.id || ('ozel-' + crypto.randomUUID().slice(0, 8)));
      if(Kutuphane.builtin(yeniId)) return hata(res,409,'Yerleşik kayıt kimliği: güncelleme için XML aktarımını kullanın.');
      if (VT.kutuphaneKayit(yeniId)) return hata(res, 409, 'bu kimlikte bir kayıt zaten var');
      const veri = Object.assign({}, g.veri, { id: yeniId });
      VT.kutuphaneEkle(yeniId, veri, k.uid, karar.durum);
      return json(res, 201, { id: yeniId, durum: karar.durum, sebep: karar.sebep });
    }

    if (!id) return hata(res, 405, 'yöntem desteklenmiyor');

    const kayit = VT.kutuphaneKayit(id);

    if (M === 'PUT') {
      const karar = Y.kutuphaneyiDuzenle(k, kayit);
      if (!karar.izin) return hata(res, 403, karar.sebep);
      const g = await govdeOku(req);
      if (!g || !g.veri) return hata(res, 400, 'veri gerekli');
      if(!k.admin && Kutuphane.builtin(id)) return hata(res,403,'Yerleşik kayıtları yalnız yönetici güncelleyebilir.');
      const onceki=JSON.parse(kayit.veri);
      if((g.veri.recordType||'connector')!==(onceki.recordType||'connector')) return hata(res,400,'Kayıt türü değiştirilemez.');
      VT.kutuphaneGuncelle(id, Object.assign({}, g.veri, { id: id }), k.uid);
      return json(res, 200, { guncellendi: true });
    }

    if (M === 'DELETE') {
      const karar = Y.kutuphaneyiDuzenle(k, kayit);
      if (!karar.izin) return hata(res, 403, karar.sebep);
      VT.kutuphaneSil(id, k.uid);
      return json(res, 200, { silindi: true });
    }

    if (parca[3] === 'durum' && M === 'POST') {
      const karar = Y.kutuphaneDurumDegistir(k);
      if (!karar.izin) return hata(res, 403, karar.sebep);
      const g = await govdeOku(req);
      const d = g && g.durum === 'dogrulanmis' ? 'dogrulanmis' : 'dogrulanmamis';
      if (!kayit) return hata(res, 404, 'kayıt bulunamadı');
      VT.kutuphaneDurum(id, d, k.uid);
      return json(res, 200, { durum: d });
    }

    return hata(res, 404, 'bilinmeyen kütüphane eylemi');
  }

  /* ---- stok numaraları ---- */
  if (bolum === 'stok') {
    const kayitId = parca[2];
    if (!kayitId) return hata(res, 400, 'kayıt kimliği gerekli');

    if (M === 'PUT') {
      const g = await govdeOku(req);
      const deger = String((g && g.deger) || '').trim();
      const mevcut = VT.stok(kayitId);
      const karar = Y.stokNoYaz(k, mevcut, VT.simdi());
      if (!karar.izin) return hata(res, 403, karar.sebep);
      VT.stokYaz(kayitId, deger, k.uid);
      const yeni = VT.stok(kayitId);
      return json(res, 200, {
        deger: yeni ? yeni.deger : '',
        giren: yeni ? yeni.giren_uid : null,
        giris: yeni ? yeni.giris : null,
        sebep: karar.sebep
      });
    }
    return hata(res, 405, 'yöntem desteklenmiyor');
  }

  /* ---- yönetim ---- */
  if (bolum === 'yonetim') {
    const karar = Y.yonetici(k);
    if (!karar.izin) return hata(res, 403, karar.sebep);
    if (parca[2] === 'denetim' && M === 'GET') {
      return json(res, 200, { kayitlar: VT.denetimListe(200) });
    }
    return hata(res, 404, 'bilinmeyen yönetim eylemi');
  }

  return hata(res, 404, 'bilinmeyen uç');
}

/* ================= PDF — sunucuda başsız Chrome ================= */

let chromeYolu = null;

function chromeBul() {
  if (A.chrome) return fs.existsSync(A.chrome) ? A.chrome : null;
  const adaylar = [
    process.env.CHROME_BIN,
    /* Linux (üretim hedefi) */
    '/usr/bin/chromium', '/usr/bin/chromium-browser',
    '/usr/bin/google-chrome', '/usr/bin/google-chrome-stable',
    '/snap/bin/chromium', '/opt/google/chrome/chrome',
    '/usr/lib/chromium/chromium', '/usr/lib/chromium-browser/chromium-browser',
    /* Windows / macOS — yerel test için. Edge de Chromium'dur, --print-to-pdf
       aynı çalışır. */
    'C:/Program Files/Google/Chrome/Application/chrome.exe',
    'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
    'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
    'C:/Program Files/Microsoft/Edge/Application/msedge.exe',
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
  ];
  for (let i = 0; i < adaylar.length; i++) {
    if (adaylar[i] && fs.existsSync(adaylar[i])) return adaylar[i];
  }
  return null;
}

/* HTML -> PDF. Geçici dosyaya yaz, Chrome'u --print-to-pdf ile çağır, baytları
 * oku, temizle. Sayfa boyutu/yönü pdf-template.js'teki @page kuralından gelir
 * (A4 yatay, kenar boşluğu 0) — Electron printToPDF ile aynı belge. */
function htmlToPdf(html) {
  return new Promise((coz, red) => {
    const isim = 'harness-pdf-' + crypto.randomBytes(6).toString('hex');
    const htmlDosya = path.join(os.tmpdir(), isim + '.html');
    const pdfDosya = path.join(os.tmpdir(), isim + '.pdf');
    const temizle = () => {
      try { fs.unlinkSync(htmlDosya); } catch (e) { /* yoksa sorun değil */ }
      try { fs.unlinkSync(pdfDosya); } catch (e) { /* yoksa sorun değil */ }
    };
    try { fs.writeFileSync(htmlDosya, html, 'utf8'); } catch (e) { return red(e); }

    const args = [
      '--headless=new', '--disable-gpu', '--no-sandbox', '--no-first-run',
      '--no-pdf-header-footer', '--print-to-pdf-no-header',
      '--print-to-pdf=' + pdfDosya,
      'file://' + htmlDosya
    ];
    execFile(chromeYolu, args, { timeout: 90000, maxBuffer: 8 * 1024 * 1024 }, (err) => {
      if (!fs.existsSync(pdfDosya)) { temizle(); return red(err || new Error('çıktı yok')); }
      let buf;
      try { buf = fs.readFileSync(pdfDosya); } catch (e) { temizle(); return red(e); }
      temizle();
      if (!buf || !buf.length) return red(new Error('boş PDF'));
      coz(buf);
    });
  });
}

/* ================= İlk kurulum ================= */

/* .env'de BOOTSTRAP_ROOT_* varsa VE veritabanında hiç kullanıcı yoksa bir
 * root hesabı oluşturur. malzeme_talep/run.py _ilk_root_hesabini_olustur ile
 * aynı desen: parola koda gömülmez, yalnız sunucudaki .env'den okunur, tablo
 * boş değilse hiçbir şey yapmaz. */
function bootstrapRoot() {
  const kadi = String(process.env.BOOTSTRAP_ROOT_KULLANICI || '').trim().toLowerCase();
  const sifre = process.env.BOOTSTRAP_ROOT_SIFRE || '';
  if (!kadi || !sifre) return;
  if (VT.kullaniciSayisi() > 0) return;
  VT.kullaniciEkle(kadi, process.env.BOOTSTRAP_ROOT_AD || kadi,
    AUTH.duzParolaHash(sifre), 'root', '');
  console.log('  ✓ ilk kurulum: root hesabı oluşturuldu — ' + kadi);
}

/* ================= Sunucu ================= */

function baslat() {
  console.log('EHSİM Harness Designer — sunucu');
  envYukle(A.env);
  if (process.env.KAYIT) A.kayit = String(process.env.KAYIT).trim().toLowerCase();
  if (['acik', 'onay', 'kapali'].indexOf(A.kayit) === -1) A.kayit = 'acik';
  if (process.env.KIMLIK) A.kimlik = String(process.env.KIMLIK).trim().toLowerCase();
  if (['yerel', 'ldap', 'karma'].indexOf(A.kimlik) === -1) A.kimlik = 'yerel';
  if (!A.ldapKomut && process.env.LDAP_KOMUT) A.ldapKomut = String(process.env.LDAP_KOMUT);
  /* 'ldap' kipinde LDAP komutu ZORUNLU: yoksa hiç kimse giremezdi → yerel'e
     düş ve uyar. 'karma'da düşme: yerel çalışır, LDAP denemeleri sadece
     başarısız olur (ldapGiris zaten "yapılandırılmadı" döndürür). */
  if (A.kimlik === 'ldap' && !A.ldapKomut) {
    console.log('  ⚠  kimlik=ldap ama LDAP_KOMUT tanımsız — yerel kipe düşülüyor');
    A.kimlik = 'yerel';
  }
  console.log('  kök        : ' + A.kok);
  console.log('  kimlik     : ' + A.kimlik + (A.kimlik !== 'yerel' ? '  (LDAP: ' + A.ldapKomut + ')' : ''));
  console.log('  kayıt      : ' + (A.kimlik === 'ldap' ? 'LDAP (kendi kendine kayıt kapalı)' : A.kayit));
  console.log('  veritabanı : ' + A.vt);
  console.log('  yönetici grubu: ' + A.adminGrup + '  (başlık: ' + A.basGrup + ')');
  VT.ac(A.vt);
  bootstrapRoot();

  chromeYolu = chromeBul();
  console.log('  PDF (Chrome) : ' + (chromeYolu || 'YOK — istemci yeni sekmede aç + yazdır yoluna düşer'));

  if (A.host !== '127.0.0.1' && A.host !== 'localhost') {
    console.log('');
    console.log('  ⚠  DİKKAT: ' + A.host + ' üzerinde dinleniyor.');
    console.log('     Kimlik X-Remote-User başlığından okunuyor. Bu süreç doğrudan');
    console.log('     erişilebilirse HERKES o başlığı gönderip yönetici olabilir.');
    console.log('     Ters vekil arkasına alın ve vekil istemciden gelen başlığı SİLSİN.');
    console.log('');
  }

  const sunucu = http.createServer((req, res) => {
    /* SON SAVUNMA HATTI. İçerideki her yol kendi hatasını ele almalıdır; bu
       sarmalayıcı, gözden kaçan senkron bir fırlatmanın tek bir isteği değil
       BÜTÜN SUNUCUYU düşürmesini engeller. İstemciye ayrıntı sızdırmaz,
       sunucu günlüğüne tam izi yazar. */
    try {
      const yol = new URL(req.url, 'http://x').pathname;

      if (!yol.startsWith('/api/')) return statik(req, res, yol);

      /* Kimlik GEREKTİRMEYEN uçlar: giriş ekranının kendisi çalışabilmeli. */
      if (yol === '/api/giris' && req.method === 'POST') {
        return apiGiris(req, res).catch((e) => {
          console.error('giriş hatası: ' + (e && e.message ? e.message : e));
          if (!res.headersSent) hata(res, 500, 'giriş işlenemedi');
        });
      }
      if (yol === '/api/kayit' && req.method === 'POST') {
        return apiKayit(req, res).catch((e) => {
          console.error('kayıt hatası: ' + (e && e.message ? e.message : e));
          if (!res.headersSent) hata(res, 500, 'kayıt işlenemedi');
        });
      }
      /* Giriş ekranı: hangi kip (LDAP mı yerel mi), "kayıt" bağlantısı görünsün
         mü. Kimlik gerektirmez. */
      if (yol === '/api/giris-bilgi' && req.method === 'GET') {
        return json(res, 200, {
          kimlik: A.kimlik,
          kayit: A.kimlik === 'ldap' ? 'kapali' : A.kayit
        });
      }
      if (yol === '/api/cikis' && req.method === 'POST') {
        cerezSil(res);
        return json(res, 200, { ok: true });
      }

      const k = kimlik(req);
      if (!k) {
        /* girisGerekli: istemci "sunucu var ama giriş lazım" ile "sunucu yok"u
           ayırır — birincide giriş ekranı gösterilir, ikincide tek kullanıcı
           kipine düşülür (Electron / dosyadan açılış). */
        return json(res, 401, { hata: 'giriş gerekli', girisGerekli: true });
      }
      VT.kullaniciYaz(k.uid, k.ad, k.admin);

      api(req, res, yol, k).catch((e) => {
        console.error('API hatası ' + req.method + ' ' + yol + ' : ' + e.message);
        if (!res.headersSent) hata(res, 500, e.message);
      });
    } catch (e) {
      console.error('İstek hatası ' + req.method + ' ' + req.url + ' : ' + (e && e.stack || e));
      if (!res.headersSent) hata(res, 400, 'istek işlenemedi');
      else res.end();
    }
  });

  sunucu.listen(A.port, A.host, () => {
    console.log('  dinleniyor : http://' + A.host + ':' + A.port);
    if (A.gelistirmeKullanicisi) {
      console.log('  geliştirme kullanıcısı: ' + A.gelistirmeKullanicisi +
        (A.adminler.includes(A.gelistirmeKullanicisi) ? ' (yönetici)' : ''));
    }
    console.log('');
  });

  const kapan = () => { console.log('\nkapanıyor…'); sunucu.close(); VT.kapat(); process.exit(0); };
  process.on('SIGINT', kapan);
  process.on('SIGTERM', kapan);
}

if (require.main === module) baslat();

module.exports = { baslat, ayarlar };
