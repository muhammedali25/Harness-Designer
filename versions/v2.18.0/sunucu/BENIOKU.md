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
| `--admin a,b` | Yönetici kullanıcı listesi | (boş) |

Deneme için:
```bash
node sunucu/sunucu.js --gelistirme ahmet --admin ahmet
```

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
| `kullanici` | Nextcloud kimliğinin yerel karşılığı; **parola yok** |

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
