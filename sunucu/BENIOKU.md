# Sunucu

Merkezî proje deposu ve **ortak kütüphane**. Bağımlılık sıfır.

## Çalıştırma

```bash
node sunucu/sunucu.js
```

Varsayılan: `127.0.0.1:8099`, veritabanı `sunucu/veri/harness.db`.

| Seçenek | Anlamı | Varsayılan |
|---|---|---|
| `--port` | Dinlenecek kapı | `8099` |
| `--host` | Dinlenecek adres | `127.0.0.1` |
| `--kok` | Uygulama dosyalarının kökü | `app/src/renderer` |
| `--vt` | Veritabanı dosyası | `sunucu/veri/harness.db` |
| `--gelistirme <kullanici>` | Başlık yoksa bu kullanıcı varsayılır | (kapalı) |
| `--admin a,b` | Yönetici kullanıcı listesi (başlık yolu) | (boş) |
| `--chrome <yol>` | Başsız Chrome ikilisi (doğrudan PDF) | otomatik ara |
| `--env <yol>` | Ortam dosyası (bootstrap root, sırlar) | `sunucu/.env` |

Deneme için:
```bash
node sunucu/sunucu.js --gelistirme ahmet --admin ahmet
```

## Kimlik — iki kaynak (v2.19.0)

**1. Yerel hesap (giriş ekranı).** Kullanıcı uygulamadan girer, imzalı bir
çerez alır. `kullanici` tablosunda `sifre_hash` (SHA-256, istemcide üretilir).
Oturum çerezi HMAC ile imzalı, sunucuda oturum tablosu yok.

İlk `root` hesabı `sunucu/.env`'den oluşturulur (yalnız tablo boşken):

```
BOOTSTRAP_ROOT_KULLANICI=admin
BOOTSTRAP_ROOT_SIFRE=...
```

Sonraki hesaplar üç yoldan açılır:

1. **Kullanıcının kendisi** — giriş ekranındaki "Kayıt ol" bağlantısı.
   `--kayit` / `.env KAYIT=`:
   - `acik` (varsayılan): hemen giriş yapılır, rol `kullanici`
   - `onay`: hesap açılır ama pasif; yönetici etkinleştirir
   - `kapali`: kayıt bağlantısı gizlenir
2. **Yönetici** — Yönetim → Kullanıcılar ekranı (ekle / rol / pasifleştir /
   parola sıfırla).
3. **Komut satırı:**
   ```bash
   node sunucu/kullanici.js liste
   node sunucu/kullanici.js ekle ahmet "Ahmet Yılmaz" kullanici
   node sunucu/kullanici.js parola ahmet          # gizli sorar
   node sunucu/kullanici.js rol   ahmet yonetici
   node sunucu/kullanici.js pasif ahmet
   ```

Roller: `root` (silinemez/değiştirilemez) · `yonetici` · `kullanici`.

**2. LDAP (şirket içi Active Directory).** `--kimlik` / `.env KIMLIK=`:

| Kip | Ne yapar |
|---|---|
| `yerel` (varsayılan) | Yalnız uygulamanın giriş ekranı. `X-Remote-User` başlığı **yok sayılır**. |
| `ldap` | Giriş ekranındaki kullanıcı adı + parola LDAP'a **bind** edilir. Kendi kendine kayıt kapanır. Yönetici = LDAP admin grubu üyeliği. |
| `karma` | Önce yerel parola, tutmazsa LDAP (geçiş). |

Parola HTTPS üzerinden sunucuya düz gelir, **yalnız bind için** kullanılır,
saklanmaz — `malzeme_talep/app/auth.py ldap_auth` ile aynı desen.

### LDAP'a bağlama (nginx DEĞİŞMEZ)

1. `pip install ldap3` (EHSİM `offline_packages` içinde var).
2. `sunucu/ldap-dogrula.py` yerinde (pakette geliyor).
3. `sunucu/.env`:
   ```
   KIMLIK=ldap
   LDAP_KOMUT=/usr/bin/python3 /opt/harness/sunucu/ldap-dogrula.py
   LDAP_URL=ldap://dc.ehsim.local:389
   LDAP_DOMAIN=EHSIM
   LDAP_BASE=DC=ehsim,DC=local
   LDAP_USER_FORMAT={domain}\{user}
   ```
4. `--admin-grup harness-admin` (varsayılan) — bu AD grubunun üyeleri yönetici olur.
5. `sudo systemctl restart harness`

Elle sınama:
```bash
echo '{"kullanici":"ahmet","parola":"..."}' | \
  LDAP_URL=ldap://dc.ehsim.local:389 LDAP_DOMAIN=EHSIM LDAP_BASE=DC=ehsim,DC=local \
  python3 /opt/harness/sunucu/ldap-dogrula.py
# -> {"ok": true, "ad": "Ahmet Yılmaz", "gruplar": ["CN=harness-admin,OU=..."]}
```

Ayrıntı: `ldap-dogrula.py` dosya başlığı.

### 3. Ters vekil başlığı (SSO — ileride)

`--kimlik ldap` veya `karma`'da `X-Remote-User` başlığı da kabul edilir
(Nextcloud SSO / Authelia gibi bir vekil doldurursa). `--kimlik yerel`'de
yok sayılır. Vekil kullanılıyorsa istemciden gelen başlığı **silmelidir**.

## Gereksinimler

**Node 22.5 veya üstü.** `node:sqlite` o sürümde çekirdeğe girdi. Başka
hiçbir şey gerekmiyor: `npm install` yok, ayrı veritabanı sunucusu yok,
internet yok. Kapalı ağa kurulum "Node'u koy, dosyaları kopyala"dan ibaret.

## Kimlik — ve tek güvenlik şartı

Kullanıcı `X-Remote-User` başlığından okunur; yönetici yetkisi
`X-Remote-Groups` içinde `harness-admin` görülmesinden. Başlıkları **ters
vekil** doldurur. Nextcloud SSO'ya geçildiğinde uygulama kodu değişmez —
yalnızca vekilin başlığı nereden doldurduğu değişir.

> **Bu süreç yalnızca `127.0.0.1` üzerinde dinlemeli** ve dışarıya yalnızca
> ters vekil üzerinden açılmalıdır. Vekil, istemciden gelen `X-Remote-User`
> başlığını **silmelidir**. Aksi halde herkes başlığı kendisi gönderip
> yönetici olur.

Varsayılan dinleme adresi bu yüzden `127.0.0.1`'dir; `--host` ile
değiştirildiğinde program uyarı basar.

### nginx örneği

```nginx
location / {
    proxy_pass http://127.0.0.1:8099;
    proxy_set_header X-Remote-User   $remote_user;   # kimlik doğrulamadan gelir
    proxy_set_header X-Remote-Groups "";             # sonra doldurun
    proxy_set_header Host $host;
}
```

İstemciden gelen başlığın silinmesi kritiktir: `proxy_set_header` ile
üzerine yazmak bunu sağlar.

## Veri

| Tablo | Ne tutar |
|---|---|
| `proje` | Proje künyesi (ad, dok no, revizyon, sahip) |
| `proje_surum` | İçerik — **yalnızca eklenir**, elle ve otomatik kayıtlar |
| `proje_kilit` | Tek yazar kilidi ve canlılık damgası |
| `kutuphane_kayit` | Sunucuya eklenen konektörler + doğrulama durumu |
| `stok_no` | EHSİM stok numaraları (ortak katman) |
| `denetim` | Kim, ne zaman, neyi değiştirdi — **yalnızca eklenir** |
| `kullanici` | Yerel hesaplar: `sifre_hash`, `rol`, `aktif` (v2.19.0) |
| `ayar` | Anahtar/değer — çerez imza anahtarı (v2.19.0) |

Yerleşik 555 konektör veritabanına **girmez** — `data/library.js` ve
`data/library-imported.js` içinde kodla gelmeye devam eder. Kimlik
çakışmasında elle yazılan kayıt kazanır.

## Yedekleme

WAL kipi açık olduğu için üç dosya birlikte kopyalanmalı:

```bash
sqlite3 sunucu/veri/harness.db ".backup '/yedek/harness-$(date +%F).db'"
```

`sqlite3` yoksa sunucuyu durdurup `harness.db`, `harness.db-wal` ve
`harness.db-shm` dosyalarının üçünü birden kopyalayın.

## PostgreSQL'e geçiş

Kapalı değil. Bütün SQL `veritabani.js` içinde ve dışarıya verilen şey
fonksiyonlardır, sorgu değil; geçiş o dosyanın içiyle sınırlı kalır.
`SUNUCU-MIMARI.md`'de gerekçesi var.
