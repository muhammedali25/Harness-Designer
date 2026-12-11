#!/usr/bin/env python3
"""
Node OLMADAN sunucu katmanı ön kontrolü — EHSİM'de sık sık Node'suz makinede
çalışılıyor (bkz. EHSIM-DAGITIM-BRIEF.md). Bu betik JS RUNTIME'ını sınamaz;
yalnızca en riskli iki katmanı GERÇEK çalıştırarak doğrular:

  1) veritabani.js göç SQL'i + yeni/değişen sorgular  -> gerçek SQLite
     (node:sqlite ile standart sqlite3 SQL'i birebir)
  2) çerez imza matematiği (HMAC-SHA256 + base64url) + parolaDogru + kimlik()
     dallanması                                       -> Python'da yeniden yazıp

Çalıştırma:  python3 tests/sunucu-python-kontrol.py    (PYTHONIOENCODING=utf-8)

DİKKAT: veritabani.js / auth.js / sunucu.js değişince buradaki kopyalar da
elle güncellenmeli — bu betik kaynağı OKUMAZ, deseni yeniden yazar. Node'lu
makinede asıl testler:  node tests/sunucu-test.js
"""

import sqlite3, hashlib, hmac, base64, json, time, sys

ok = 0; fail = 0
def check(ad, kosul):
    global ok, fail
    if kosul: ok += 1; print(f"  OK   {ad}")
    else: fail += 1; print(f"  HATA {ad}")

# ---------------- veritabani.js SQL'i (birebir) ----------------
GOC1 = """
CREATE TABLE kullanici (
  uid TEXT PRIMARY KEY, ad TEXT NOT NULL DEFAULT '', admin INTEGER NOT NULL DEFAULT 0, son_giris TEXT
);
CREATE TABLE proje (
  id TEXT PRIMARY KEY, ad TEXT NOT NULL DEFAULT '', dok_no TEXT NOT NULL DEFAULT '',
  revizyon TEXT NOT NULL DEFAULT '', sahip_uid TEXT NOT NULL, olusturma TEXT NOT NULL,
  guncelleme TEXT NOT NULL, guncelleyen TEXT NOT NULL DEFAULT '', silindi TEXT
);
CREATE INDEX ix_proje_sahip ON proje(sahip_uid);
CREATE INDEX ix_proje_guncelleme ON proje(guncelleme DESC);
CREATE TABLE proje_surum (
  id INTEGER PRIMARY KEY AUTOINCREMENT, proje_id TEXT NOT NULL REFERENCES proje(id),
  surum_no INTEGER NOT NULL, icerik TEXT NOT NULL, tur TEXT NOT NULL,
  yazan_uid TEXT NOT NULL, zaman TEXT NOT NULL
);
CREATE UNIQUE INDEX ix_surum_proje_no ON proje_surum(proje_id, surum_no);
CREATE INDEX ix_surum_proje_zaman ON proje_surum(proje_id, id DESC);
CREATE TABLE proje_kilit (
  proje_id TEXT PRIMARY KEY REFERENCES proje(id), uid TEXT NOT NULL,
  alindi TEXT NOT NULL, son_canlilik TEXT NOT NULL
);
CREATE TABLE kutuphane_kayit (
  id TEXT PRIMARY KEY, veri TEXT NOT NULL, durum TEXT NOT NULL DEFAULT 'dogrulanmamis',
  ekleyen_uid TEXT NOT NULL, eklenme TEXT NOT NULL, dogrulayan TEXT, dogrulama TEXT, silindi TEXT
);
CREATE TABLE stok_no (
  kayit_id TEXT PRIMARY KEY, deger TEXT NOT NULL, giren_uid TEXT NOT NULL, giris TEXT NOT NULL
);
CREATE TABLE denetim (
  id INTEGER PRIMARY KEY AUTOINCREMENT, zaman TEXT NOT NULL, uid TEXT NOT NULL, eylem TEXT NOT NULL,
  hedef_tur TEXT NOT NULL, hedef_id TEXT NOT NULL, eski TEXT, yeni TEXT, gerekce TEXT
);
CREATE INDEX ix_denetim_zaman ON denetim(id DESC);
CREATE INDEX ix_denetim_hedef ON denetim(hedef_tur, hedef_id);
"""

GOC2 = """
ALTER TABLE kullanici ADD COLUMN sifre_hash TEXT;
ALTER TABLE kullanici ADD COLUMN rol        TEXT NOT NULL DEFAULT 'kullanici';
ALTER TABLE kullanici ADD COLUMN sicil      TEXT NOT NULL DEFAULT '';
ALTER TABLE kullanici ADD COLUMN aktif      INTEGER NOT NULL DEFAULT 1;
ALTER TABLE kullanici ADD COLUMN olusturma  TEXT;
CREATE TABLE ayar ( anahtar TEXT PRIMARY KEY, deger TEXT NOT NULL );
"""

print("=== 1) Göç sırası (ac() gibi) ===")
db = sqlite3.connect(":memory:")
db.executescript("PRAGMA journal_mode=WAL; PRAGMA foreign_keys=ON;")
db.executescript("CREATE TABLE IF NOT EXISTS goc (no INTEGER PRIMARY KEY, ad TEXT, zaman TEXT)")
for no, ad, sql in [(1, "baslangic", GOC1), (2, "yerel-hesaplar", GOC2)]:
    db.execute("BEGIN")
    try:
        db.executescript(sql)
        db.execute("INSERT INTO goc (no,ad,zaman) VALUES (?,?,?)", (no, ad, "t"))
        db.execute("COMMIT")
        print(f"  OK   göç {no} — {ad}")
    except Exception as e:
        db.execute("ROLLBACK"); fail += 1
        print(f"  HATA göç {no}: {e}")

# göç idempotent mi (ikinci kez atlanır)
uygulanan = {r[0] for r in db.execute("SELECT no FROM goc")}
check("göç 1 ve 2 kayıtlı", uygulanan == {1, 2})

cols = {r[1] for r in db.execute("PRAGMA table_info(kullanici)")}
check("kullanici sütunları eklendi", {"sifre_hash","rol","sicil","aktif","olusturma"} <= cols)
check("ayar tablosu var", db.execute("SELECT count(*) FROM sqlite_master WHERE name='ayar'").fetchone()[0] == 1)

print("\n=== 2) veritabani.js yeni sorguları ===")
now = "2026-09-03T10:00:00Z"

# ayarYaz / ayarAl
db.execute("INSERT INTO ayar (anahtar,deger) VALUES (?,?) ON CONFLICT(anahtar) DO UPDATE SET deger=excluded.deger", ("oturum_gizli", "abc"))
db.execute("INSERT INTO ayar (anahtar,deger) VALUES (?,?) ON CONFLICT(anahtar) DO UPDATE SET deger=excluded.deger", ("oturum_gizli", "def"))
check("ayar upsert", db.execute("SELECT deger FROM ayar WHERE anahtar='oturum_gizli'").fetchone()[0] == "def")

# kullaniciYaz (yeni: olusturma sütunlu upsert)
db.execute("""INSERT INTO kullanici (uid,ad,admin,son_giris,olusturma) VALUES (?,?,?,?,?)
              ON CONFLICT(uid) DO UPDATE SET ad=excluded.ad, admin=excluded.admin, son_giris=excluded.son_giris""",
           ("ayse","Ayşe",0,now,now))
db.execute("""INSERT INTO kullanici (uid,ad,admin,son_giris,olusturma) VALUES (?,?,?,?,?)
              ON CONFLICT(uid) DO UPDATE SET ad=excluded.ad, admin=excluded.admin, son_giris=excluded.son_giris""",
           ("ayse","Ayşe Yılmaz",1,now,now))
r = db.execute("SELECT ad,admin,rol,aktif FROM kullanici WHERE uid='ayse'").fetchone()
check("kullaniciYaz upsert ad/admin günceller, rol korunur", r == ("Ayşe Yılmaz", 1, "kullanici", 1))

# kullaniciEkle
db.execute("""INSERT INTO kullanici (uid,ad,sifre_hash,rol,sicil,admin,aktif,olusturma)
              VALUES (?,?,?,?,?,?,1,?)""", ("admin","Admin","H"*64,"root","",1,now))
db.execute("""INSERT INTO kullanici (uid,ad,sifre_hash,rol,sicil,admin,aktif,olusturma)
              VALUES (?,?,?,?,?,?,1,?)""", ("demirci","Ali","A"*64,"kullanici","",0,now))
check("kullaniciEkle root admin=1", db.execute("SELECT admin FROM kullanici WHERE uid='admin'").fetchone()[0] == 1)

# kullaniciListe (parola_var türev sütunu)
rows = db.execute("""SELECT uid, ad, rol, sicil, aktif, son_giris, olusturma,
                     (sifre_hash IS NOT NULL AND sifre_hash <> '') AS parola_var
                     FROM kullanici ORDER BY (rol = 'root') DESC, rol, ad""").fetchall()
check("kullaniciListe çalışır, root en üstte", rows[0][0] == "admin")
check("kullaniciListe parola_var doğru", dict((r[0], r[7]) for r in rows) == {"admin":1,"demirci":1,"ayse":0})

# kullaniciGuncelle — dinamik SET (ad + rol -> admin de yazılır)
def guncelle(uid, alanlar):
    izin = ["ad","sifre_hash","rol","sicil","aktif"]
    setp, deg = [], []
    for a in izin:
        if a in alanlar:
            setp.append(f"{a} = ?")
            deg.append(1 if (a=="aktif" and alanlar[a]) else (0 if a=="aktif" else alanlar[a]))
    if "rol" in alanlar:
        setp.append("admin = ?"); deg.append(1 if alanlar["rol"] in ("root","yonetici") else 0)
    if not setp: return
    deg.append(uid)
    db.execute("UPDATE kullanici SET " + ", ".join(setp) + " WHERE uid = ?", deg)

guncelle("demirci", {"rol":"yonetici","ad":"Ali Demirci"})
r = db.execute("SELECT ad,rol,admin FROM kullanici WHERE uid='demirci'").fetchone()
check("kullaniciGuncelle rol->admin senkron", r == ("Ali Demirci","yonetici",1))
guncelle("demirci", {"aktif": False})
check("kullaniciGuncelle aktif=0", db.execute("SELECT aktif FROM kullanici WHERE uid='demirci'").fetchone()[0] == 0)

print("\n=== 3) Oturum çerezi imza matematiği ===")
GIZLI = "0"*64

def b64url(b):  # sunucu.js b64url
    return base64.b64encode(b).decode().replace("+","-").replace("/","_").rstrip("=")
def b64urlCoz(s):
    s = s.replace("-","+").replace("_","/")
    s += "=" * (-len(s) % 4)
    return base64.b64decode(s)

def oturumUret(uid, iat=None):
    iat = iat or int(time.time()*1000)
    govde = b64url(json.dumps({"uid":uid,"iat":iat}, separators=(",",":")).encode())
    imza = b64url(hmac.new(GIZLI.encode(), govde.encode(), hashlib.sha256).digest())
    return govde + "." + imza

def oturumCoz(token, omur_ms=7*24*3600*1000):
    if not token or "." not in token: return None
    govde, imza = token.split(".", 1)
    beklenen = b64url(hmac.new(GIZLI.encode(), govde.encode(), hashlib.sha256).digest())
    if not hmac.compare_digest(imza, beklenen): return None
    try: j = json.loads(b64urlCoz(govde))
    except Exception: return None
    if not j.get("uid") or not j.get("iat"): return None
    if int(time.time()*1000) - j["iat"] > omur_ms: return None
    return j["uid"]

tok = oturumUret("demirci")
check("üret->çöz round-trip", oturumCoz(tok) == "demirci")
check("imza bozulunca reddedilir", oturumCoz(tok[:-2]+"xx") is None)
check("gövde bozulunca reddedilir", oturumCoz("YWJj." + tok.split(".")[1]) is None)
check("süresi geçmiş çerez reddedilir", oturumCoz(oturumUret("x", iat=1)) is None)
check("nokta yok -> None", oturumCoz("sadenmetin") is None)

print("\n=== 4) auth akışı (parolaDogru + kimlik) ===")
CLIENT_HASH = hashlib.sha256("gizli1234".encode()).hexdigest()   # istemcinin ürettiği
db.execute("UPDATE kullanici SET sifre_hash=?, aktif=1, rol='kullanici' WHERE uid='demirci'", (CLIENT_HASH,))

def hashNormalize(h):
    s = str(h or "").strip().lower()
    return s if (len(s)==64 and all(c in "0123456789abcdef" for c in s)) else None

def parolaDogru(row, girenHash):
    g = hashNormalize(girenHash)
    if not g or not row: return False
    sifre_hash, aktif = row["sifre_hash"], row["aktif"]
    if not aktif or not sifre_hash: return False
    return hmac.compare_digest(sifre_hash, g)

db.row_factory = sqlite3.Row
u = db.execute("SELECT * FROM kullanici WHERE uid='demirci'").fetchone()
check("doğru parola -> True", parolaDogru(u, CLIENT_HASH) is True)
check("yanlış parola -> False", parolaDogru(u, hashlib.sha256(b'yanlis').hexdigest()) is False)
check("bilinmeyen kullanıcı -> False", parolaDogru(None, CLIENT_HASH) is False)

db.execute("UPDATE kullanici SET aktif=0 WHERE uid='demirci'")
u2 = db.execute("SELECT * FROM kullanici WHERE uid='demirci'").fetchone()
check("pasif hesap giriş yapamaz", parolaDogru(u2, CLIENT_HASH) is False)

# kimlik() çerez dalı: çerez geçerli AMA hesap pasif -> yok say
def kimlik_cerez(uid):
    row = db.execute("SELECT * FROM kullanici WHERE uid=?", (uid,)).fetchone()
    if row and row["aktif"]:
        return {"uid": row["uid"], "admin": row["rol"] in ("root","yonetici"), "rol": row["rol"]}
    return None
check("pasif hesabın çerezi kimlik vermez", kimlik_cerez("demirci") is None)
db.execute("UPDATE kullanici SET aktif=1, rol='yonetici' WHERE uid='demirci'")
k = kimlik_cerez("demirci")
check("aktif yönetici -> admin:True", k and k["admin"] is True)

print(f"\n{'GECTI' if fail==0 else 'HATA'}  {ok} gecti, {fail} hata")
sys.exit(1 if fail else 0)
