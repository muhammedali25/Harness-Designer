# WIREx — Harness Engineering Suite

Askerî kablo demeti tasarımı: blok şemadan montaj çizimi, kural denetimi,
malzeme listesi ve test planına. Electron masaüstü uygulaması + bağımlılığı
sıfır bir iç ağ sunucusu.

---

## COMMIT KİMLİĞİ — İSTİSNASIZ

Commit atmadan önce kimliği doğrula:

```bash
git config user.name   # muhammedali25
git config user.email  # m.ali.hasiloglu@gmail.com
```

Yanlışsa düzelt. Deponun 37 commit'i bir kez tek kimliğe çekildi; yeni bir
isim girmesi o işi geri alır.

- Commit mesajlarına **`Co-Authored-By` satırı ekleme.**
- Mesajlara oturum bağlantısı, araç adı veya model adı **yazma.**
- Depo içeriğinde araç adı geçmemeli. `.claude/` gibi yerel araç ayarları
  `.gitignore`'dadır ve öyle kalmalı — bir kez depoya girmiş ve içinde mutlak
  Windows yolları ile kullanıcı adı taşımıştı.

---

## Çalıştırma

```bash
cd app && npm install && npm start   # Electron
node sunucu/sunucu.js --gelistirme ahmet --admin ahmet   # iç ağ, :8099
node tests/run-all.js                # 46 paket, 1549 sınama
```

Renderer'ın **derleme adımı yoktur**: düz script dosyaları, her biri IIFE ve
tek bir `window.H*` global'i. `npm install` yalnız Electron ve paketleyici
içindir.

## İki tuzak — ikisi de sessizce bozar

**Script yükleme sırası.** `index.html`'de: `data/colors.js` ve
`data/contacts.js` → `core/schema.js`; `data/wirespec.js` → `data/cables.js`;
`data/teststd.js` → `core/derive.js`. Sıra bozulursa uygulama hata vermez,
eksik davranır.

**Sunucu yalnız 127.0.0.1 dinlemeli.** Kimlik `X-Remote-User` başlığından
gelir ve onu ters vekil doldurur. Süreç doğrudan erişilebilirse herkes o
başlığı kendi elleriyle gönderip yönetici olur. `--host` ile dışarı açmak
bilinçli bir eylemdir ve program uyarı basar.

Diğer tuzaklar `DEVAM.md` → **"Bilinen tuzaklar"** başlığında. Kaynak kodda
(`ui/diagram.js`, `app.js`) o başlığa atıf yapan yorumlar var — **başlık adını
değiştirme.**

## Bu projenin değişmez kuralı

**Uydurma veri yok.** Emin olunmayan parça numarası ya da sayısal değer `null`
bırakılır ve notlandırılır. Kullanıcının eklediği kütüphane kayıtları yönetici
onaylayana kadar **DOĞRULANMAMIŞ** rozetiyle taşınır ve o rozet malzeme
listesine kadar gider.

Çizim değişikliklerinde **gözle doğrulama zorunlu**: sahte DOM ile yerleşim
sınanamaz, düğüm testleri yalnız üretilen işaretlemeyi denetler.

## Sürüm çıkarma sırası

Sürümü **hem** `app/package.json` **hem** `core/version.js` içinde yükselt →
CHANGELOG girdisi → commit + etiket.

`versions/` klasörü artık yalnız etiketle eşleşmeyen üç sürümü tutuyor
(`v1.1.0`, `v2.7.0`, `v2.13.0` — sebepleri `versions/BENIOKU.md`'de). Bir
sürümün kaynağı `git checkout vX.Y.Z -- app/` ile alınır; klasöre yeni kopya
eklemeye gerek yok.

## Dil

Arayüz, kod yorumları, commit mesajları ve PDF çıktısı **Türkçe** (ş, ı, ğ, ö,
ç, ü). Arayüzün ayrıca İngilizce dil desteği var; belge dili ile arayüz dili
ayrı kavramlardır.

## Lisans

Tescilli, açık kaynak değil. Telif hakkı Muhammed Ali HAŞILOĞLU'na aittir.
Depoya açık kaynak lisansı ekleme.
