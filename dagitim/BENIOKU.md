# Dağıtım Paketleri

İnternete kapalı ağdaki bir sunucuya kurmak için hazırlanmış paket.

| Paket | Sürüm | Boyut |
|---|---|---|
| `harness-designer-v2.18.0-sunucu.zip` | 2.18.0 | 0,87 MB |

SHA-256:
```
fec994f66658c4be973cdb51e1e699356327c9fc7ed3c9e537acc43396418bc1
```

```bash
sha256sum harness-designer-v2.18.0-sunucu.zip
```

## İki kurulum kipi

Bu paket **iki şekilde** kurulabilir. Farkı bilmeden başlamayın — sonradan
"kütüphane neden paylaşılmıyor" sorusu buradan çıkar.

| | **Statik kip** | **Sunucu kipi** |
|---|---|---|
| Kurulan | Yalnızca dosyalar | Dosyalar + Node süreci |
| Gereken | Web sunucusu | **Node 22.5+** ve ters vekil |
| Kütüphane | Tarayıcı başına | **Herkeste ORTAK** |
| Projeler | İndirilenler klasörüne | **Sunucuda**, otomatik kayıtla |
| Kullanıcı / yetki | Yok | **LDAP** + yönetici rolü |
| Kurulum | ~15 dakika | ~1 saat |

Aynı dosyalarla statik kipten sunucu kipine geçilebilir; **uygulamada
değişiklik gerekmez**.

## İçindekiler

```
harness-designer-v2.18.0/
├── uygulama/            57 dosya, 3,1 MB — uygulamanın kendisi
├── sunucu/              3 dosya, bağımlılık YOK
├── sunucu-ornekleri/    nginx (iki kip), Caddy, Apache, IIS, systemd
├── KURULUM.md           Kurulum kılavuzu — iki kip de anlatılıyor
└── SURUM.txt            Sürüm ve doğrulama künyesi
```

## Hızlı kurulum — sunucu kipi

```bash
node --version                      # v22.5.0 veya üstü OLMALI
unzip harness-designer-v2.18.0-sunucu.zip
mkdir -p /opt/harness/v2.18.0 /var/lib/harness
cp -r harness-designer-v2.18.0/uygulama harness-designer-v2.18.0/sunucu /opt/harness/v2.18.0/
ln -sfn /opt/harness/v2.18.0 /opt/harness/current
cp harness-designer-v2.18.0/sunucu-ornekleri/harness.service /etc/systemd/system/
systemctl daemon-reload && systemctl enable --now harness
```

Ardından `sunucu-ornekleri/nginx-sunucu-kipi.conf` ile LDAP ve ters vekili
kurun. Ayrıntı pakedeki `KURULUM.md`'de.

## Gerekmeyen şeyler

**npm paketi yok** — `npm install` çalıştırmayın. Veritabanı sunucusu yok
(`node:sqlite` Node çekirdeğinde). İnternet yok. Derleme adımı yok.

## ⚠ Sunucu kipinde atlanmaması gereken

Node süreci **yalnızca 127.0.0.1** dinlemeli ve ters vekil, istemciden gelen
`X-Remote-User` / `X-Remote-Groups` başlıklarının **üzerine yazmalıdır**.
Aksi halde herkes o başlığı kendisi gönderip **yönetici olur**.

Varsayılan dinleme adresi bu yüzden yereldir; `--host` ile değiştirdiğinizde
program uyarı basar.

## Paket nasıl doğrulandı

Zip açıldı ve **açılan paketten** çalıştırıldı:

- sunucu açıldı, göç uygulandı
- kimliksiz istek **401** ile reddedildi
- bozuk yol (`GET /%`) **400** ile reddedildi ve **süreç ayakta kaldı**
- sürüm rozeti **2.18.0**, `.js` doğru MIME tipiyle geldi

Tarayıcıda, iki ayrı kullanıcı oturumuyla: eksik modül yok, başarısız istek
yok, kütüphane 555, eksik çeviri 0, on sayfa hatasız, **biri diğerinin
eklediği kaydı gördü**, üretici alanları normal kullanıcıda da yöneticide de
kilitli, proje sunucuda göründü, yönetici ekranı dört sekmeyle açıldı, normal
kullanıcıda menü gizli.

**Statik kipte** ayrıca: `sunucuKipi: false`, kütüphane 555, on sayfa hatasız,
yönetim menüsü gizli. `/api/ben` isteğine gelen 404 beklenen davranıştır —
uygulama sunucu olup olmadığını böyle yoklar ve yoksa tek kullanıcı kipine
düşer.

Zip girdi adları **ileri bölü** kullanır (`bsdtar` ile üretildi). Windows'un
`Compress-Archive` komutu ters bölü yazıyor ve bazı Linux araçları bunu dizin
ağacı olarak değil, adında ters bölü bulunan tek dosya olarak açıyor.

## Bu sürümün sınırları

- **Eşzamanlı düzenleme yok** — tek yazar, çok okuyucu
- **Cirris Test sayfası BETA'dır**, çıktısı üretimde kullanılmamalıdır
- **Nextcloud entegrasyonu yapılmadı** — uygulama kendi başına duruyor

Sonraki aşamalar: `SUNUCU-MIMARI.md`
