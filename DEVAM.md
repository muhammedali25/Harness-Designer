# Devam Notu — Harness Designer

Son durum: **v2.7.1**, etiket `v2.7.1`. Çalışma ağacı temiz, **365 test geçiyor** (10 paket).

## Nerede ne var

| Yol | İçerik |
|---|---|
| `app/` | Uygulama (Electron). Build adımı yok; düz script dosyaları, her biri IIFE + tek `window.H*` global'i |
| `app/src/renderer/core/` | version, schema, migrate, numbering, derive, drc, mass, history, theme, demo |
| `app/src/renderer/data/` | colors, contacts, crimpspec, library, inserts, wirespec, cables, teststd |
| `app/src/renderer/render/` | icons, symbols, face, assembly, wiredrawing |
| `app/src/renderer/ui/` | diagram, inspector, faces, crimp, drc, notes, bom, testplan |
| `tests/` | 10 paket, `node tests/run-all.js` veya `app/` içinden `npm test` |
| `versions/v1.1.0 … v2.7.0` | Her sürümün tam kaynak kopyası |
| `app/build-v270/` | Derlenmiş portable exe (`Harness Designer 2.7.0.exe`, 68 MB). Eski sürümler `build-v260/`, `build-v250/`. Hepsi gitignore'da |

**Script yükleme sırası `index.html`'de önemlidir**: `data/colors.js` ve `data/contacts.js` → `core/schema.js`; `data/wirespec.js` → `data/cables.js`; `data/teststd.js` → `core/derive.js`.

## Çalışma kuralları (bu projede yerleşik)

- Arayüz, yorumlar ve PDF **tam Türkçe** (ş, ı, ğ, ö, ç, ü).
- Her iş sonunda: sürüm yükselt (**hem** `app/package.json` **hem** `core/version.js`) → `versions/vX.Y.Z/` snapshot → CHANGELOG girdisi → commit + tag.
- **Uydurma veri yok.** Emin olunmayan parça numarası / sayısal değer `null` bırakılır ve notlandırılır. Referans tabloların başında "üretici veri sayfasından doğrulanmalıdır" uyarısı bulunur.
- Çizim değişikliklerinde **gözle doğrulama zorunlu**: Electron ile PNG alınıp Read ile incelenir (`scratchpad/capture.js`, `shot-faces.js`, `shot-drc.js` kalıpları).
- Teknik çizim yüzeyleri (`.print-surface`) ve PDF her iki temada da beyaz kalır.

## v2.7.0'da tamamlananlar

- MIL-STD-202G standart kabul testleri (`data/teststd.js`) — 5 test, metinler birebir korunuyor, koşullu olanlar "Kapsam Dışı" gerekçesiyle listeleniyor
- BOM'a karşılık (mating) konektör tedarik kalemi
- Kanvas: demet noktası taşıma hatası + çoklu seçim (`getSelections`/`setSelections`)
- Damar grupları: büküm artık kablolar arası ilişki, `wire.twisted` türetiliyor
- Wiring diagram: her kablo tam olarak bir satır, metin listesi kalmadı
- Montaj çizimi: eşleşme yüzünden demet çıkmıyor (`stubTree` — ara konektör arkasına dallanma + sap)
- Hazır kablo kataloğu (`data/cables.js`, 21 kayıt) + araç çubuğu menüsü + damar ataması

## v2.7.1'de tamamlananlar

- **Uçtan uca tur atıldı** (Electron ile gerçek DOM tıklamaları + her adımda PNG):
  Hazır Kablo menüsünden Cat6 eklemek (21 katalog kaydı), damarı kabloya atamak
  (renk/AWG damardan geliyor), iki kablo seçip "Bükümlü Çift Yap" (TP1 grubu,
  wiring diagram'da büküm çizimi), BP taşıma, kement seçimi (20 öğe, denetçide
  tür dökümü), 9 sekmenin tamamı, PDF dışa aktarma. Renderer hatası çıkmadı.
- **PDF sayfalama düzeltildi** (asıl iş, bkz. CHANGELOG): taşan içerik artık
  antetli ve doğru numaralı yeni yaprağa bölünüyor. Örnek proje 13 bölüm →
  13 yaprak; 30 konektör / 161 kablo → 61 bölüm → 61 yaprak (önce 81 idi).
- Yeni test paketi `tests/pdf-test.js` (16 test).

## Sıradaki işler

### Hemen yapılacak
1. **v2.7.1 exe'sini derlemek** (`app/` içinde `npm run dist:win`, `build-v271/`).
   v2.7.0 exe'si `app/build-v270/` altında duruyor.
2. Test planı sayfasında **Prosedür sütunundaki metin kutuları** iki satırda
   kesiliyor (ekranda; PDF'te tam metin var). Otomatik yükseklik verilebilir.

### Kapatılmamış boşluklar (profesyonel değerlendirmeden)
| # | Alan | Eksik |
|---|---|---|
| 1 | **Uzunluk & topoloji** | Segment bazlı uzunluk yok; her kablo ayrı girilir. Kesim uzunluğu (yol + soyma + servis payı) hesabı yok. **Formboard (1:1 üretim şablonu) yok** |
| 2 | Veri alışverişi | Netlist içe/dışa aktarım yok (şematikten from-to, KBL/VEC, PLM). Excel BOM şablonu yok |
| 3 | Çizim standardı | Sayfa çerçevesi ve ölçek yok (A3/A2 formu), revizyon bulutu / delta üçgeni yok, detay görünüşü yok. **Not:** antette "Syf. Boyutu A3 / Ölçek YOK" yazıyor ama baskı A4 yatay; ikisi uyumlanmalı |
| 4 | Üretim çıktıları | Kesim listesi, etiket (marker) baskı listesi, iş emri / operasyon rotası yok |
| 5 | Test | Test noktası tanımı ve otomatik test cihazı (Cirris vb.) program çıktısı yok |
| 6 | Uygulama | Çoklu sayfa/varyant, konfigürasyon (opsiyon) yönetimi, otomatik kaydetme yok |
| 7 | Kütüphane | Parça numarası çözümleyici (PN builder) yok; insert tabloları yalnızca 38999 ailesini kapsıyor |
| 8 | Kütle | Konektör / kontak / aksesuar kütleleri veritabanında yok — şu an "bilinmeyen" olarak raporlanıyor |

### Bekleyen küçük sorular
- **SF1D** — kullanıcı bu terminali istedi ama hangi seriye ait olduğu doğrulanamadı (Weidmüller mü, bir yüksük serisi mi). Tam ad / üretici öğrenilince `data/library.js` veya `HSchema.TERMINAL_TYPES`'a eklenecek.
- Montaj çiziminde birkaç etiket hâlâ birbirine yakın duruyor ve sağda boşluk kalıyor; blok şemadaki kablo etiketleri de aynı çakışma önleyiciyle sıkılaştırılabilir.

## Bilinen tuzaklar

- Bash heredoc, backtick/template literal içeren büyük JS dosyalarında kırılıyor → **Write aracını kullan**.
- Electron menü accelerator'ları metin kutusundayken de tetiklenir. `Delete`'e accelerator verilmez; `Ctrl+A` renderer'a yönlendirilip odak kontrolü orada yapılır.
- SVG'de `fill: transparent` ≠ `fill: none` — şeffaf alan hâlâ tıklama yakalar. (BP/SP taşıma hatasının kök nedeni buydu.)
- Kanvas gizliyken `getBoundingClientRect()` 0×0 döner; ölçüme dayanan işlemler (`fitToView`, `zoomAt`) korumalı olmalı.
- `electron-builder` bu makinede sembolik bağlantı yetkisi olmadığından `winCodeSign` çıkaramıyor → `signAndEditExecutable: false` ve `CSC_IDENTITY_AUTO_DISCOVERY=false` şart; ikon gömme devre dışı.
- Alt ajanlar aylık harcama limitine takılabiliyor; yarıda kalırlarsa dosyaları kısmi kalır, devralıp bitirmek gerekir.
