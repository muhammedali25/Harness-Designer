/* EHSİM Harness Designer — sunucu.
 *
 * BAĞIMLILIK SIFIR. Yalnızca Node çekirdeği kullanılır (http, fs, crypto,
 * node:sqlite). Hedef makine internete kapalı; `npm install` yok. Bir paket
 * eklemek, o paketi ve bütün alt bağımlılıklarını elle taşımak demektir.
 *
 * İKİ İŞ YAPAR
 *   1. Statik dosya servisi  — uygulamanın kendisi
 *   2. /api/*                — projeler, kütüphane, stok numaraları
 *
 * KİMLİK BİR BAŞLIKTAN GELİR (X-Remote-User).
 * Bunu ters vekil (nginx/Caddy) ayarlar. Nextcloud SSO'ya geçildiğinde
 * UYGULAMA KODU DEĞİŞMEZ — yalnızca vekilin başlığı nereden doldurduğu
 * değişir. Bu yüzden parola, oturum, çerez yönetimi burada yok.
 *
 * ============================ GÜVENLİK ============================
 * Başlık tabanlı kimliğin TEK şartı vardır ve atlanırsa kimlik doğrulama
 * tamamen sahtedir:
 *
 *   Bu süreç YALNIZCA 127.0.0.1 üzerinde dinlemeli ve dışarıya
 *   yalnızca ters vekil üzerinden açılmalıdır. Vekil de istemciden
 *   gelen X-Remote-User başlığını SİLMELİDİR.
 *
 * Aksi halde herkes başlığı kendi elleriyle gönderip yönetici olur.
 * Varsayılan dinleme adresi bu yüzden 127.0.0.1'dir; değiştirmek için
 * bilerek --host vermek gerekir ve program uyarı basar.
 * ==================================================================
 */
'use strict';

const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const VT = require('./veritabani.js');
const Y = require('./yetki.js');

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
    basGrup: 'x-remote-groups'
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
  }
  return a;
}

const A = ayarlar();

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

function kimlik(req) {
  let uid = req.headers[A.basUser];
  let ad = req.headers[A.basAd] || '';
  /* Vekiller grubu virgülle ya da noktalı virgülle ayırır; ikisi de kabul. */
  let gruplar = String(req.headers[A.basGrup] || '').split(/[,;]/).map((s) => s.trim());

  if (!uid && A.gelistirmeKullanicisi) {
    uid = A.gelistirmeKullanicisi;
    ad = A.gelistirmeKullanicisi;
    gruplar = A.adminler.includes(uid) ? [A.adminGrup] : [];
  }
  if (!uid) return null;

  uid = String(uid).slice(0, 128);
  const admin = A.adminler.includes(uid) || grupEslesir(gruplar, A.adminGrup);
  return { uid: uid, ad: String(ad || uid).slice(0, 200), admin: admin, gruplar: gruplar };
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

async function api(req, res, yol, k) {
  const parca = yol.split('/').filter(Boolean);   // ['api', ...]
  const bolum = parca[1];
  const M = req.method;

  /* ---- kim ---- */
  if (bolum === 'ben' && M === 'GET') {
    return json(res, 200, {
      uid: k.uid, ad: k.ad, admin: k.admin,
      duzeltmeSuresiDk: Y.DUZELTME_SURESI_DK,
      kilitZamanAsimiDk: Y.KILIT_ZAMAN_ASIMI_DK
    });
  }

  /* ---- projeler ---- */
  if (bolum === 'proje') {
    const id = parca[2];

    if (!id && M === 'GET') {
      const liste = VT.projeListe(false).map((p) => ({
        id: p.id, ad: p.ad, dokNo: p.dok_no, revizyon: p.revizyon,
        sahip: p.sahip_uid, olusturma: p.olusturma, guncelleme: p.guncelleme,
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
      VT.surumYaz(yeniId, k.uid, JSON.stringify(g.icerik), 'kayit', ku);
      VT.kilitAl(yeniId, k.uid);
      VT.denetimYaz(k.uid, 'proje-olustur', 'proje', yeniId, null, ku, null);
      return json(res, 201, { id: yeniId, kunye: ku });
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
        tur: s.tur,
        yazilabilir: karar.izin,
        sebep: karar.sebep,
        kilitleyen: kl && !Y.kilitOlu(kl, VT.simdi()) ? kl.uid : null,
        sahip: p.sahip_uid
      });
    }

    /* Kaydet / otomatik kaydet */
    if (!eylem && M === 'PUT') {
      const karar = Y.projeyiDuzenle(k, p, kl, VT.simdi());
      if (!karar.izin) return hata(res, 409, karar.sebep);
      const g = await govdeOku(req);
      if (!g || !g.icerik) return hata(res, 400, 'icerik gerekli');
      const tur = g.tur === 'otomatik' ? 'otomatik' : 'kayit';
      const ku = kunyeCikar(g.icerik);
      const no = VT.surumYaz(id, k.uid, JSON.stringify(g.icerik), tur, ku);
      VT.kilitAl(id, k.uid);
      return json(res, 200, { surumNo: no, tur: tur, kunye: ku });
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

/* ================= Sunucu ================= */

function baslat() {
  console.log('EHSİM Harness Designer — sunucu');
  console.log('  kök        : ' + A.kok);
  console.log('  veritabanı : ' + A.vt);
  console.log('  yönetici grubu: ' + A.adminGrup + '  (başlık: ' + A.basGrup + ')');
  VT.ac(A.vt);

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

      const k = kimlik(req);
      if (!k) {
        return hata(res, 401, 'kimlik yok. Ters vekil X-Remote-User başlığını ayarlamalı, ' +
          'ya da geliştirme için --gelistirme <kullanici> ile başlatın.');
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
