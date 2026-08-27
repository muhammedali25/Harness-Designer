/* Veritabanı katmanı — SQLite (node:sqlite, Node 22.5+ çekirdeğinde).
 *
 * NEDEN SQLITE, NEDEN AYRI BİR SUNUCU DEĞİL
 * Hedef makine internete kapalı. Ayrı bir veritabanı sunucusu (PostgreSQL,
 * MySQL) kurmak orada bir sürücü paketi indirmeyi gerektirir — `npm install`
 * yok. node:sqlite Node'un içinde geliyor: bağımlılık sıfır, kurulum "dosyayı
 * kopyala"dan ibaret, yine de gerçek bir ACID veritabanı.
 *
 * PostgreSQL'e geçiş kapalı DEĞİL: bütün SQL bu dosyada duruyor ve dışarıya
 * verilen şey fonksiyonlardır, sorgu değil. Geçiş bu dosyanın içiyle sınırlı
 * kalır. Nextcloud'un veritabanına yaslanma kararı hâlâ geçerli — ama önce
 * çalışan bir şey olsun; Nextcloud koordinasyonu haftalar sürer.
 *
 * WAL kipi açık: bir yazar çok okuyucuyla çakışmaz. Uygulamanın kilit modeli
 * zaten "tek yazar, çok okuyucu" — veritabanı da aynı şekilde davranıyor.
 */
'use strict';

const { DatabaseSync } = require('node:sqlite');
const path = require('path');
const fs = require('fs');

let db = null;

/* ================= Şema =================
 *
 * Sürümlü göç. Uygulanan her göç `goc` tablosuna yazılır ve BİR DAHA
 * uygulanmaz. Uygulanmış bir göç dosyası asla düzenlenmez — düzenlenirse
 * yeni kurulumla eski kurulum sessizce farklı şemalara sahip olur.
 */
const GOCLER = [
  {
    no: 1,
    ad: 'baslangic',
    sql: `
      CREATE TABLE kullanici (
        uid         TEXT PRIMARY KEY,
        ad          TEXT NOT NULL DEFAULT '',
        admin       INTEGER NOT NULL DEFAULT 0,
        son_giris   TEXT
      );

      CREATE TABLE proje (
        id          TEXT PRIMARY KEY,
        ad          TEXT NOT NULL DEFAULT '',
        dok_no      TEXT NOT NULL DEFAULT '',
        revizyon    TEXT NOT NULL DEFAULT '',
        sahip_uid   TEXT NOT NULL,
        olusturma   TEXT NOT NULL,
        guncelleme  TEXT NOT NULL,
        guncelleyen TEXT NOT NULL DEFAULT '',
        silindi     TEXT
      );
      CREATE INDEX ix_proje_sahip ON proje(sahip_uid);
      CREATE INDEX ix_proje_guncelleme ON proje(guncelleme DESC);

      /* İçerik burada ve YALNIZCA EKLENİR. Satır güncellenmez, silinmez
         (budama hariç — bkz. budaOtomatik). */
      CREATE TABLE proje_surum (
        id          INTEGER PRIMARY KEY AUTOINCREMENT,
        proje_id    TEXT NOT NULL REFERENCES proje(id),
        surum_no    INTEGER NOT NULL,
        icerik      TEXT NOT NULL,
        tur         TEXT NOT NULL,            -- 'kayit' | 'otomatik'
        yazan_uid   TEXT NOT NULL,
        zaman       TEXT NOT NULL
      );
      CREATE UNIQUE INDEX ix_surum_proje_no ON proje_surum(proje_id, surum_no);
      CREATE INDEX ix_surum_proje_zaman ON proje_surum(proje_id, id DESC);

      CREATE TABLE proje_kilit (
        proje_id      TEXT PRIMARY KEY REFERENCES proje(id),
        uid           TEXT NOT NULL,
        alindi        TEXT NOT NULL,
        son_canlilik  TEXT NOT NULL
      );

      /* Sunucuya eklenen konektör kayıtları. Yerleşik 555 kayıt BURAYA
         GİRMEZ — onlar data/library.js ve data/library-imported.js içinde
         kodla birlikte gelir ve kimlik çakışmasında onlar kazanır. */
      CREATE TABLE kutuphane_kayit (
        id           TEXT PRIMARY KEY,
        veri         TEXT NOT NULL,
        durum        TEXT NOT NULL DEFAULT 'dogrulanmamis',
        ekleyen_uid  TEXT NOT NULL,
        eklenme      TEXT NOT NULL,
        dogrulayan   TEXT,
        dogrulama    TEXT,
        silindi      TEXT
      );

      /* EHSİM stok numaraları. Kütüphane kaydının ÜSTÜNE BİNEN ayrı katman;
         yerleşik kayıtlar veritabanında olmadığı için onlara sütun
         eklenemez. Bugün localStorage'daki harness_stockno_v1 üstyazımının
         paylaşılmış hâli. */
      CREATE TABLE stok_no (
        kayit_id    TEXT PRIMARY KEY,
        deger       TEXT NOT NULL,
        giren_uid   TEXT NOT NULL,
        giris       TEXT NOT NULL
      );

      CREATE TABLE denetim (
        id          INTEGER PRIMARY KEY AUTOINCREMENT,
        zaman       TEXT NOT NULL,
        uid         TEXT NOT NULL,
        eylem       TEXT NOT NULL,
        hedef_tur   TEXT NOT NULL,
        hedef_id    TEXT NOT NULL,
        eski        TEXT,
        yeni        TEXT,
        gerekce     TEXT
      );
      CREATE INDEX ix_denetim_zaman ON denetim(id DESC);
      CREATE INDEX ix_denetim_hedef ON denetim(hedef_tur, hedef_id);
    `
  }
];

function ac(dosya) {
  const dizin = path.dirname(dosya);
  if (dizin && dizin !== '.') fs.mkdirSync(dizin, { recursive: true });

  db = new DatabaseSync(dosya);

  /* WAL: okuyucular yazarı beklemez. Uygulamanın kilit modeliyle aynı ilke. */
  db.exec('PRAGMA journal_mode = WAL');
  /* Yabancı anahtarlar SQLite'ta VARSAYILAN OLARAK KAPALI. Açılmazsa
     REFERENCES satırları yalnızca belge olur, kural olmaz. */
  db.exec('PRAGMA foreign_keys = ON');
  db.exec('PRAGMA busy_timeout = 5000');

  db.exec('CREATE TABLE IF NOT EXISTS goc (no INTEGER PRIMARY KEY, ad TEXT, zaman TEXT)');
  const uygulanan = new Set(db.prepare('SELECT no FROM goc').all().map((r) => r.no));

  GOCLER.forEach((g) => {
    if (uygulanan.has(g.no)) return;
    db.exec('BEGIN');
    try {
      db.exec(g.sql);
      db.prepare('INSERT INTO goc (no, ad, zaman) VALUES (?, ?, ?)').run(g.no, g.ad, simdi());
      db.exec('COMMIT');
      console.log('  göç uygulandı: ' + g.no + ' — ' + g.ad);
    } catch (e) {
      db.exec('ROLLBACK');
      throw new Error('göç ' + g.no + ' başarısız: ' + e.message);
    }
  });

  return db;
}

function simdi() { return new Date().toISOString(); }

function kapat() { if (db) { db.close(); db = null; } }

/* ================= Kullanıcı ================= */

function kullaniciYaz(uid, ad, admin) {
  db.prepare(`INSERT INTO kullanici (uid, ad, admin, son_giris) VALUES (?, ?, ?, ?)
              ON CONFLICT(uid) DO UPDATE SET ad = excluded.ad,
                                             admin = excluded.admin,
                                             son_giris = excluded.son_giris`)
    .run(uid, ad || uid, admin ? 1 : 0, simdi());
}

function kullanici(uid) {
  return db.prepare('SELECT * FROM kullanici WHERE uid = ?').get(uid) || null;
}

/* ================= Denetim izi ================= */

function denetimYaz(uid, eylem, hedefTur, hedefId, eski, yeni, gerekce) {
  db.prepare(`INSERT INTO denetim (zaman, uid, eylem, hedef_tur, hedef_id, eski, yeni, gerekce)
              VALUES (?, ?, ?, ?, ?, ?, ?, ?)`)
    .run(simdi(), uid, eylem, hedefTur, String(hedefId),
      eski == null ? null : JSON.stringify(eski),
      yeni == null ? null : JSON.stringify(yeni),
      gerekce || null);
}

function denetimListe(limit) {
  return db.prepare('SELECT * FROM denetim ORDER BY id DESC LIMIT ?').all(Math.min(limit || 200, 1000));
}

/* ================= Projeler ================= */

function projeListe(dahilSilinen) {
  const sql = `
    SELECT p.*, k.uid AS kilit_uid, k.alindi AS kilit_alindi, k.son_canlilik AS kilit_canlilik,
           (SELECT COUNT(*) FROM proje_surum s WHERE s.proje_id = p.id AND s.tur = 'kayit') AS kayit_sayisi
    FROM proje p
    LEFT JOIN proje_kilit k ON k.proje_id = p.id
    ${dahilSilinen ? '' : 'WHERE p.silindi IS NULL'}
    ORDER BY p.guncelleme DESC`;
  return db.prepare(sql).all();
}

function proje(id) {
  return db.prepare('SELECT * FROM proje WHERE id = ?').get(id) || null;
}

function projeOlustur(id, uid, kunye) {
  const t = simdi();
  db.prepare(`INSERT INTO proje (id, ad, dok_no, revizyon, sahip_uid, olusturma, guncelleme, guncelleyen)
              VALUES (?, ?, ?, ?, ?, ?, ?, ?)`)
    .run(id, kunye.ad || '', kunye.dokNo || '', kunye.revizyon || '', uid, t, t, uid);
  return proje(id);
}

function projeKunyeGuncelle(id, uid, kunye) {
  db.prepare(`UPDATE proje SET ad = ?, dok_no = ?, revizyon = ?, guncelleme = ?, guncelleyen = ?
              WHERE id = ?`)
    .run(kunye.ad || '', kunye.dokNo || '', kunye.revizyon || '', simdi(), uid, id);
}

function projeSil(id, uid) {
  db.prepare('UPDATE proje SET silindi = ? WHERE id = ?').run(simdi(), id);
  denetimYaz(uid, 'proje-sil', 'proje', id, null, null, null);
}

/* ---- Sürümler ---- */

function surumYaz(projeId, uid, icerik, tur, kunye) {
  const t = simdi();
  db.exec('BEGIN IMMEDIATE');
  try {
    const son = db.prepare('SELECT MAX(surum_no) AS n FROM proje_surum WHERE proje_id = ?').get(projeId);
    const no = (son && son.n ? son.n : 0) + 1;

    db.prepare(`INSERT INTO proje_surum (proje_id, surum_no, icerik, tur, yazan_uid, zaman)
                VALUES (?, ?, ?, ?, ?, ?)`)
      .run(projeId, no, icerik, tur, uid, t);

    db.prepare('UPDATE proje SET guncelleme = ?, guncelleyen = ? WHERE id = ?').run(t, uid, projeId);
    if (kunye) {
      db.prepare('UPDATE proje SET ad = ?, dok_no = ?, revizyon = ? WHERE id = ?')
        .run(kunye.ad || '', kunye.dokNo || '', kunye.revizyon || '', projeId);
    }

    /* Elle kayıt gelince ondan ÖNCEKİ otomatik kayıtlar budanır. Kuralsız
       budama insanların güvendiği kurtarma noktasını kaybettirir; budamamak
       da depoyu doldurur. Elle kayıtlar HİÇ silinmez. */
    if (tur === 'kayit') budaOtomatik(projeId, no);

    db.exec('COMMIT');
    return no;
  } catch (e) {
    db.exec('ROLLBACK');
    throw e;
  }
}

/* Bu elle kayıttan önceki otomatik kayıtları siler, son 20'yi bırakır. */
function budaOtomatik(projeId, kayitNo) {
  db.prepare(`DELETE FROM proje_surum
              WHERE proje_id = ? AND tur = 'otomatik' AND surum_no < ?
                AND surum_no NOT IN (
                  SELECT surum_no FROM proje_surum
                  WHERE proje_id = ? AND tur = 'otomatik'
                  ORDER BY surum_no DESC LIMIT 20
                )`)
    .run(projeId, kayitNo, projeId);
}

function sonSurum(projeId, tur) {
  const sql = tur
    ? 'SELECT * FROM proje_surum WHERE proje_id = ? AND tur = ? ORDER BY surum_no DESC LIMIT 1'
    : 'SELECT * FROM proje_surum WHERE proje_id = ? ORDER BY surum_no DESC LIMIT 1';
  return (tur ? db.prepare(sql).get(projeId, tur) : db.prepare(sql).get(projeId)) || null;
}

function surum(projeId, no) {
  return db.prepare('SELECT * FROM proje_surum WHERE proje_id = ? AND surum_no = ?').get(projeId, no) || null;
}

function surumListe(projeId) {
  return db.prepare(`SELECT id, surum_no, tur, yazan_uid, zaman, LENGTH(icerik) AS boyut
                     FROM proje_surum WHERE proje_id = ? ORDER BY surum_no DESC`).all(projeId);
}

/* ---- Kilitler ---- */

function kilit(projeId) {
  return db.prepare('SELECT * FROM proje_kilit WHERE proje_id = ?').get(projeId) || null;
}

function kilitAl(projeId, uid) {
  db.prepare(`INSERT INTO proje_kilit (proje_id, uid, alindi, son_canlilik) VALUES (?, ?, ?, ?)
              ON CONFLICT(proje_id) DO UPDATE SET uid = excluded.uid,
                                                  alindi = excluded.alindi,
                                                  son_canlilik = excluded.son_canlilik`)
    .run(projeId, uid, simdi(), simdi());
}

function kilitTazele(projeId, uid) {
  const r = db.prepare('UPDATE proje_kilit SET son_canlilik = ? WHERE proje_id = ? AND uid = ?')
    .run(simdi(), projeId, uid);
  return r.changes > 0;
}

function kilitBirak(projeId, uid) {
  db.prepare('DELETE FROM proje_kilit WHERE proje_id = ? AND uid = ?').run(projeId, uid);
}

function kilitZorlaBirak(projeId) {
  db.prepare('DELETE FROM proje_kilit WHERE proje_id = ?').run(projeId);
}

/* ================= Kütüphane ================= */

function kutuphaneListe() {
  return db.prepare('SELECT * FROM kutuphane_kayit WHERE silindi IS NULL ORDER BY eklenme DESC').all();
}

function kutuphaneKayit(id) {
  return db.prepare('SELECT * FROM kutuphane_kayit WHERE id = ? AND silindi IS NULL').get(id) || null;
}

function kutuphaneEkle(id, veri, uid, durum) {
  db.prepare(`INSERT INTO kutuphane_kayit (id, veri, durum, ekleyen_uid, eklenme)
              VALUES (?, ?, ?, ?, ?)`)
    .run(id, JSON.stringify(veri), durum, uid, simdi());
  denetimYaz(uid, 'kutuphane-ekle', 'kutuphane_kayit', id, null, { durum: durum, ad: veri.name }, null);
}

function kutuphaneGuncelle(id, veri, uid) {
  const eski = kutuphaneKayit(id);
  db.prepare('UPDATE kutuphane_kayit SET veri = ? WHERE id = ?').run(JSON.stringify(veri), id);
  denetimYaz(uid, 'kutuphane-guncelle', 'kutuphane_kayit', id,
    eski ? JSON.parse(eski.veri) : null, veri, null);
}

function kutuphaneDurum(id, durum, uid) {
  const eski = kutuphaneKayit(id);
  db.prepare('UPDATE kutuphane_kayit SET durum = ?, dogrulayan = ?, dogrulama = ? WHERE id = ?')
    .run(durum, durum === 'dogrulanmis' ? uid : null, durum === 'dogrulanmis' ? simdi() : null, id);
  denetimYaz(uid, 'kutuphane-durum', 'kutuphane_kayit', id,
    eski ? { durum: eski.durum } : null, { durum: durum }, null);
}

function kutuphaneSil(id, uid) {
  db.prepare('UPDATE kutuphane_kayit SET silindi = ? WHERE id = ?').run(simdi(), id);
  denetimYaz(uid, 'kutuphane-sil', 'kutuphane_kayit', id, null, null, null);
}

/* ================= Stok numaraları ================= */

function stokListe() {
  return db.prepare('SELECT * FROM stok_no').all();
}

function stok(kayitId) {
  return db.prepare('SELECT * FROM stok_no WHERE kayit_id = ?').get(kayitId) || null;
}

function stokYaz(kayitId, deger, uid) {
  const eski = stok(kayitId);

  /* DEĞİŞMEYEN DEĞER İZE YAZILMAZ. Aynı numarayı ikinci kez yazmak bir
   * değişiklik değildir; ize geçerse "EH-1207 → EH-1207" gibi satırlar
   * birikir ve GERÇEK değişiklikleri bulmayı zorlaştırır. Denetim izinin
   * işe yaraması, içindeki her satırın bir şey ANLATMASINA bağlıdır.
   *
   * Yazmanın kendisi de atlanıyor: giren_uid ve giris damgasını tazelemek,
   * ilk girenin 15 dakikalık düzeltme süresini sessizce yeniden başlatırdı —
   * kural o kişinin ilk girişine dayanıyor. */
  if (eski && eski.deger === deger) return false;

  if (deger === '') {
    db.prepare('DELETE FROM stok_no WHERE kayit_id = ?').run(kayitId);
  } else {
    db.prepare(`INSERT INTO stok_no (kayit_id, deger, giren_uid, giris) VALUES (?, ?, ?, ?)
                ON CONFLICT(kayit_id) DO UPDATE SET deger = excluded.deger,
                                                    giren_uid = excluded.giren_uid,
                                                    giris = excluded.giris`)
      .run(kayitId, deger, uid, simdi());
  }
  denetimYaz(uid, 'stok-no-yaz', 'stok_no', kayitId,
    eski ? { deger: eski.deger, giren: eski.giren_uid } : null,
    deger === '' ? null : { deger: deger }, null);
  return true;
}

module.exports = {
  ac, kapat, simdi,
  kullaniciYaz, kullanici,
  denetimYaz, denetimListe,
  projeListe, proje, projeOlustur, projeKunyeGuncelle, projeSil,
  surumYaz, sonSurum, surum, surumListe,
  kilit, kilitAl, kilitTazele, kilitBirak, kilitZorlaBirak,
  kutuphaneListe, kutuphaneKayit, kutuphaneEkle, kutuphaneGuncelle, kutuphaneDurum, kutuphaneSil,
  stokListe, stok, stokYaz
};
