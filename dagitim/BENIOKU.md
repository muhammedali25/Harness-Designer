# Dağıtım Paketleri

İnternete kapalı ağdaki bir sunucuya kurmak için hazırlanmış paketler.

| Paket | Sürüm | Boyut |
|---|---|---|
| `harness-designer-v2.16.1-sunucu.zip` | 2.16.1 | 0,83 MB |

SHA-256:
```
77efb54ffb6d6932f7a3a103825b356c659d8be3a8ef2cbc3895746c1abadac8
```

Doğrulama:
```bash
sha256sum harness-designer-v2.16.1-sunucu.zip
```

## İçindekiler

```
harness-designer-v2.16.1/
├── uygulama/            55 dosya, 3 MB — sunucuya konacak olan bu
├── sunucu-ornekleri/    nginx, Caddy, Apache, IIS yapılandırmaları
├── KURULUM.md           Kurulum kılavuzu
└── SURUM.txt            Sürüm ve doğrulama künyesi
```

## Hızlı kurulum

```bash
unzip harness-designer-v2.16.1-sunucu.zip
mkdir -p /var/www/harness/v2.16.1
cp -r harness-designer-v2.16.1/uygulama/* /var/www/harness/v2.16.1/
ln -sfn /var/www/harness/v2.16.1 /var/www/harness/current
cp harness-designer-v2.16.1/sunucu-ornekleri/nginx.conf /etc/nginx/sites-available/harness
ln -s /etc/nginx/sites-available/harness /etc/nginx/sites-enabled/
nginx -t && systemctl reload nginx
```

Ayrıntı için pakedeki `KURULUM.md`.

## Gerekmeyen şeyler

Veritabanı, çalışma zamanı (Node/PHP/Java), internet bağlantısı, derleme adımı.
Uygulamanın çalışma zamanı bağımlılığı **sıfırdır**; sunucu yalnızca statik
dosya servis eder.

## Paket nasıl doğrulandı

Zip açıldı, kaynak ağaçtan **ayrı bir kökten** ve Electron kabuğu olmadan
servis edildi, gerçek bir tarayıcıda açılıp sınandı:

- sürüm rozeti 2.16.1
- eksik modül yok · başarısız istek yok · konsol hatası yok
- Electron kipi **kapalı** — tarayıcı yolları etkin
- kütüphane 555 konektör · eksik çeviri 0
- 10 sayfanın hepsi hatasız açıldı

Zip girdi adları **ileri bölü** kullanır. Windows'un `Compress-Archive`
komutu ters bölü yazıyor ve bazı Linux araçları bunu dizin ağacı olarak değil,
adında ters bölü bulunan tek dosya olarak açıyor; paket bu yüzden `bsdtar`
ile üretildi.

## Bu sürümün sınırları

- Kütüphane **tarayıcı başınadır** — eklenen kayıtlar paylaşılmaz
- Projeler sunucuda tutulmaz, indirilenler klasörüne iner
- Cirris Test sayfası **BETA**'dır, çıktısı üretimde kullanılmamalıdır

Sonraki aşamalar: `SUNUCU-MIMARI.md`
