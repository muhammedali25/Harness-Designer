# Harness Designer

Askerî kablo demeti (harness) tasarımı için masaüstü ve iç ağ uygulaması: blok
şemadan başlayıp montaj çizimi, kural denetimi, malzeme listesi ve test planına
kadar tek bir proje dosyası üzerinden ilerler; çıktı olarak antetli, sayfalanmış
teknik resim üretir.

Arayüz ve belge dili Türkçe/İngilizce olarak ayrı seçilir; kullanıcı notları ve mevcut test prosedürleri otomatik çevrilmez. Uygulama
Electron ile masaüstünde, ya da `sunucu/` üzerinden iç ağda tarayıcıda çalışır.

**Sürüm** 3.0.0a.1 · Paket sürümü `3.0.0-alpha.1`

[3.0.0a Montaj etkisi ve Tezgâh Modu](dokumanlar/DEGISIKLIKLER-3.0.0-alpha.md) · [2.31.8 Kural Denetimi ve Cirris](dokumanlar/DEGISIKLIKLER-2.31.8.md) · [2.31.7 Kütüphane düzeni ve genişletme](dokumanlar/DEGISIKLIKLER-2.31.7.md) · [2.31.6 Konektör yüzü düzenleme](dokumanlar/DEGISIKLIKLER-2.31.6.md)

[2.25.0 kütüphane denetimi](dokumanlar/KUTUPHANE-DENETIM-2.25.0.md) · [Çevrimdışı kayıt raporu](dokumanlar/KUTUPHANE-DENETIM-2.25.0.html) · [2.31.5 Bağlantı İzi ve hareket](dokumanlar/DEGISIKLIKLER-2.31.5.md) · [2.31.4 P2 iyileştirmeleri](dokumanlar/DEGISIKLIKLER-2.31.4.md) · [2.31.3 Üretim, veri ve arayüz düzeltmeleri](dokumanlar/DEGISIKLIKLER-2.31.3.md) · [2.31.2 Beş kritik düzeltme](dokumanlar/DEGISIKLIKLER-2.31.2.md) · [2.31.1 Kütüphane seçimi ve mavi şeritli logo](dokumanlar/DEGISIKLIKLER-2.31.1.md) · [2.31.0 Montaj ve Blok Şema yerleşimi](dokumanlar/DEGISIKLIKLER-2.31.0.md) · [2.30.0 Montaj’da elle yerleşim](dokumanlar/DEGISIKLIKLER-2.30.0.md) · [2.29.0 ortak kaplama ve soyma](dokumanlar/DEGISIKLIKLER-2.29.0.md) · [Bağlantı İzi oynatma](dokumanlar/BAGLANTI-IZI-2.28.0.gif) · [İş akışı denetimi](dokumanlar/IS-AKISI-DENETIMI-2.27.0.md) · [Aramalı konektör seçimi](dokumanlar/KONEKTOR-SECICI-2.23.0.md) · [XML kütüphanesi](dokumanlar/KUTUPHANE-XML.md) · [Yerel proje dosyaları](dokumanlar/MAH-PROJE-DOSYASI.md)

---

[Eleştirel denetim ve kalan sınırlar](dokumanlar/DENETIM-RAPORU-2.22.0.md) · [Uygulanan denetim promptu](dokumanlar/DENETIM-PROMPTU-2.22.0.md)

## Özellikler

Uygulama on sayfadan oluşur; her biri aynı proje modelinin farklı bir görünümüdür.

| Sayfa | Ne yapar |
|---|---|
| **Blok Şema** | Konektörleri ve kabloları kanvasta çizme, pinden pine bağlama, demet noktaları, otomatik yerleşim (Ctrl+L) |
| **Montaj Çizimi** | Demetin fiziksel çizimi. Elle ve otomatik yerleşim. Bağlantı İzi, seçili telin uçlarını, kayıtlı güzergâhını ve boy hesabını gösterir |
| **Bağlantı Şeması** | Her kablo tam olarak bir satır; numaralar blok şema ve PDF'teki bağlantı listesiyle aynı |
| **Konektör Yüzleri** | Şematik pin görünümü; üreticinin gerçek pin konum haritası değildir |
| **Kıvırma Çizelgesi** | Kontak, alet ve kıvırma değerleri |
| **Kural Denetimi (DRC)** | Elektriksel ve mekanik kurallar — besleme↔toprak kısa devresi, gerilim çakışması, yalıtım gerilimi aşımı, kesit farkı, ek noktası akım dengesi, toprak döngüsü, pin↔kontak boyutu uyumu |
| **Montaj Notları** | Numaralı imalat notları; teknik resim dilinde, koşullu notlar sona eklenir |
| **Malzeme Listesi** | BOM; karşılık (mating) konektör tedarik kalemi dahil |
| **Test Planı** | MIL-STD-202G standart kabul testleri; kapsam dışı olanlar gerekçesiyle listelenir |
| **Cirris Test** | Ağ bazlı direnç limitleri, test edilebilirlik kuralları, adaptör / nokta haritası |

Bunların yanında: kesim uzunluğu ve segment bazlı uzunluk hesabı, formboard 1:1
üretim şablonu, kütle ve demet çapı hesabı, revizyon karşılaştırma
(`core/diffproject.js`), bükümlü çift ve ekran modellemesi, hazır kablo kataloğu,
Ctrl+F arama ve açılıp kapanabilir görünüm anahtarları.

### Veri konusundaki kural

Katalog yapısal kontrolden geçirilmiştir; bütün teknik değerleri üretici onaylı değildir.
2.25.0 denetimi 768 kaydın tamamında veri sözleşmesini, 2.993 pin seçeneğinde
pin sayısını ve benzersiz konumları kontrol eder. 124 kayıtta belirtilen alanlar
üretici kaynaklarıyla karşılaştırılmıştır; bu sayı tam parça doğrulaması değildir.
Eksik ve yanlış bulunan genel kontak değerleri kaldırılmıştır. Açıkça onaylanmamış
yerleşik kayıtlar da **DOĞRULANMAMIŞ** olarak gösterilir. Kesin sipariş P/N,
anahtarlama, eş parça, akım ve gerçek pin konumları tam ürün bağlamında doğrulanmalıdır.

---

## Mimari

İki ayrı çalıştırma biçimi, tek renderer:

```
app/src/renderer/     ← uygulamanın tamamı; çerçeve yok, derleme adımı yok
      │                 düz script dosyaları, her biri IIFE + tek window.H* global'i
      │
      ├── Electron ile   → app/src/main.js + preload.js (altı metot)
      └── Tarayıcı ile   → sunucu/sunucu.js statik servis + /api
```

Renderer en baştan Electron'a bağımsız yazıldı: Electron'a özgü her yerde
`const isElectron = !!(window.harnessAPI)` bayrağı var ve her birinin tarayıcı
karşılığı da yazılı (dosya seçici ↔ `<input type="file">`, kaydetme ↔ blob
indirme, `printToPDF` ↔ tarayıcı baskısı).

**Katmanlar.** `core/` saf mantıktır — DOM'a dokunmaz, Node içinde doğrudan
koşar; `render/` SVG üretir; `ui/` sayfaları kurar; `data/` referans tabloları
taşır. `core/drc.js` ve `core/exportgate.js`'in saf olması, aynı kural
denetiminin sunucuda da çalıştırılabilmesi demektir.

**Sunucu.** `sunucu/` merkezî proje deposunu ve ortak kütüphaneyi tutar.
Bağımlılığı sıfırdır — yalnızca Node çekirdeği (`http`, `fs`, `crypto`,
`node:sqlite`). Hedef makine internete kapalı olduğu için bu bilinçli bir
kısıttır: `npm install` yok.

Ayrıntı: `SUNUCU-MIMARI.md` (mimari kararlar), `sunucu/BENIOKU.md` (çalıştırma),
`WEB-DAGITIM.md` (iç ağ dağıtımı ve kalan işler).

---

## Kurulum

**Gereksinim:** Node.js 22.5 veya üzeri (sunucu `node:sqlite` kullanır).
Masaüstü sürüm için ayrıca Electron — `app/` içinde `npm install` ile gelir.

```bash
git clone https://github.com/muhammedali25/harness-designer
cd harness-designer/app
npm install
```

Renderer'ın derleme adımı yoktur; `npm install` yalnızca Electron ve paketleyici
içindir.

---

## Çalıştırma

**Masaüstü (Electron):**

```bash
cd app
npm start
```

**İç ağ / tarayıcı:**

```bash
node sunucu/sunucu.js --gelistirme ahmet --admin ahmet
# http://127.0.0.1:8099
```

`--gelistirme` yalnızca deneme içindir: kimlik başlığı yokken bu kullanıcı
varsayılır. Üretimde boş bırakılmalıdır.

### Yapılandırma

| Seçenek | Anlamı | Varsayılan |
|---|---|---|
| `--port` | Dinlenecek kapı | `8099` |
| `--host` | Dinlenecek adres | `127.0.0.1` |
| `--kok` | Uygulama dosyalarının kökü | `app/src/renderer` |
| `--vt` | Veritabanı dosyası | `sunucu/veri/harness.db` |
| `--gelistirme <kullanıcı>` | Başlık yoksa bu kullanıcı varsayılır | (kapalı) |
| `--admin a,b` | Yönetici listesi (LDAP'sız kurulum için) | (boş) |
| `--admin-grup` | Yönetici LDAP grubu | `harness-admin` |
| `--bas-user` / `--bas-ad` / `--bas-grup` | Kimliğin okunacağı başlıklar | `x-remote-user` vb. |

---

## Güvenlik

Kimlik bir HTTP başlığından (`X-Remote-User`) gelir; onu ters vekil
(nginx/Apache/SSO) doldurur. Uygulama LDAP'a kendisi bağlanmaz ve parola
görmez — görmediğini sızdıramaz.

> **Bu tasarımın tek şartı vardır ve atlanırsa kimlik doğrulama tamamen
> sahtedir:** süreç yalnızca `127.0.0.1` üzerinde dinlemeli, dışarıya yalnızca
> ters vekil üzerinden açılmalı ve **vekil istemciden gelen `X-Remote-User`
> başlığını silmelidir.** Aksi halde herkes başlığı kendi elleriyle gönderip
> yönetici olur.

Varsayılan dinleme adresi bu yüzden `127.0.0.1`'dir; `--host` ile değiştirmek
bilinçli bir eylemdir ve program açılışta uyarı basar.

Yetki kuralları HTTP'den ve veritabanından ayrı, saf bir modülde durur
(`sunucu/yetki.js`) ve ayrıca test edilir. Her karar bir **gerekçe** döndürür:
kullanıcıya "yapamazsınız" demek yetmez, neden yapamadığı yazılmalıdır.

---

## Geliştirme

```bash
node tests/run-all.js      # 46 paket, 1549 sınama
cd app && npm test         # aynısı
node --check <dosya>       # sözdizimi taraması
```

`index.html`'deki script yükleme sırası önemlidir; bozulursa uygulama sessizce
eksik davranır. Ayrıntı, çalışma kuralları ve bilinen tuzaklar: `DEVAM.md`.

Sürüm çıkarma sırası: sürüm numarasını **hem** `app/package.json` **hem**
`core/version.js` içinde yükselt → `versions/vX.Y.Z/` anlık kopyası → CHANGELOG
girdisi → commit + etiket.

---

## Test

Testler bağımlılıksızdır; koşucu `tests/run-all.js` düz Node ile çalışır.

- `sunucu-test.js` gerçek sunucuya ve gerçek veritabanına gider — yetki
  kurallarının sonucu veritabanındaki duruma bağlı olduğu için taklit
  veritabanı kuralı değil kuralın taklidini sınardı. Her koşuda taze dosya açılır.
- Yerleşim ve sayfalama sahte DOM ile sınanamaz; düğüm testleri yalnız üretilen
  işaretlemeyi denetler, çizim değişiklikleri gözle doğrulanır.

---

## Dağıtım

`dagitim/` iç ağa taşınabilir sunucu paketini içerir (`BENIOKU.md` kurulumu
anlatır). Windows'ta masaüstü sürüm için:

```bash
cd app
npm run dist:win
```

`electron-builder` sembolik bağlantı yetkisi olmayan makinede `winCodeSign`
çıkaramaz; bu yüzden `signAndEditExecutable: false` ve
`CSC_IDENTITY_AUTO_DISCOVERY=false` gerekir.

---

## Sorun giderme

| Belirti | Sebep |
|---|---|
| Uygulama beyaz ekran açılıyor | `index.html` script sırası bozulmuş, ya da `.js` yanlış MIME tipiyle servis ediliyor |
| Tarayıcıda "Kaydet" hiçbir şey yapmıyor | Sayfa çapraz kaynaklı `<iframe>` içinde; File System Access API orada engellidir. Yeni sekmede veya aynı kaynaktan açın |
| File System Access API hiç çalışmıyor | Güvenli bağlam şartı — HTTP üzerinden çalışmaz, HTTPS gerekir |
| Sunucu açılışta uyarı basıyor | `--host` ile 127.0.0.1 dışına çıkılmış; ters vekil olmadan kimlik doğrulama sahte olur (bkz. Güvenlik) |
| Kütüphane kaydı "DOĞRULANMAMIŞ" görünüyor | Yerleşik veya kullanıcı kaydında açık onay yoktur. Alan bazlı kaynak incelemesi bütün parçanın onayı sayılmaz |

---

## Yol haritası

Kapanmamış boşlukların tam listesi `DEVAM.md`'dedir. Başlıklar:

- Netlist içe/dışa aktarım (şematikten from-to, KBL/VEC, PLM) ve Excel BOM şablonu
- A3/A2 form seçeneği, revizyon bulutu, detay görünüşü
- Kesim listesi, etiket baskı listesi, iş emri
- İzolasyon / hipot değerleri; cihaza test dosyası dışa aktarımı
- Çoklu sayfa / varyant ve konfigürasyon yönetimi
- Parça numarası çözümleyici; insert tabloları şu an yalnız 38999 ailesini kapsıyor
- Konektör / kontak kütleleri — şu an "bilinmeyen" olarak raporlanıyor

---

## Lisans

Tescilli — açık kaynak değil. Telif hakkı Muhammed Ali HAŞILOĞLU'na aittir.
Şartlar `LICENSE` dosyasındadır: kopyalama, dağıtım ve üçüncü taraflara verme
telif hakkı sahibinin yazılı iznine bağlıdır.
