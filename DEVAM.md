# Geliştirme Notu — Harness Designer

Depoyu ilk kez açan ya da uzun bir aradan sonra dönen biri için: neyin nerede
olduğu, projede yerleşik çalışma kuralları, kapanmamış boşluklar ve tekrar
tekrar zaman kaybettiren tuzaklar.

**Sürüm geçmişi bu belgede DEĞİL** — `CHANGELOG.md`'dedir. Burada yalnızca
hâlâ geçerli olan bilgi durur.

Son durum: **v2.18.0**. `node tests/run-all.js` ile **46 paket, 1549 sınama**
geçiyor.

---

## Nerede ne var

| Yol | İçerik |
|---|---|
| `app/` | Uygulama (Electron). Derleme adımı yok; düz script dosyaları, her biri IIFE + tek `window.H*` global'i |
| `app/src/renderer/core/` | version, schema, wirerules, cutlength, migrate, numbering, derive, drc, cirris, mass, diffproject, history, theme, demo |
| `app/src/renderer/data/` | colors, contacts, crimpspec, library, inserts, wirespec, cables, teststd |
| `app/src/renderer/render/` | icons, symbols, face, assembly, formboard, wiredrawing |
| `app/src/renderer/ui/` | diagram, inspector, faces, crimp, drc, notes, bom, testplan, cirris |
| `sunucu/` | Merkezî proje deposu + ortak kütüphane. Bağımlılık sıfır (`node:sqlite`). Ayrıntı: `sunucu/BENIOKU.md`, mimari: `SUNUCU-MIMARI.md` |
| `tests/` | 46 paket. `node tests/run-all.js`, ya da `app/` içinden `npm test` |
| `tools/` | `import-library.js` — dış katalogdan kütüphaneye içe aktarma |
| `versions/` | Etiketle eşleşmeyen üç sürümün kopyası; gerisi etiketlerde (bkz. `versions/BENIOKU.md`) |

**`index.html`'deki script yükleme sırası önemlidir**: `data/colors.js` ve
`data/contacts.js` → `core/schema.js`; `data/wirespec.js` → `data/cables.js`;
`data/teststd.js` → `core/derive.js`. Sıra bozulursa uygulama sessizce eksik
davranır, hata vermez.

> **`versions/` hakkında.** Klasör 25 sürümün tam kaynak kopyasını tutuyordu;
> 22'si git etiketleriyle birebir aynı olduğu doğrulanıp kaldırıldı. Geriye
> etiketle eşleşmeyen üçü kaldı (`v1.1.0`, `v2.7.0`, `v2.13.0`) — sebepleri
> `versions/BENIOKU.md`'de. Bir sürümün kaynağı artık `git checkout vX.Y.Z --
> app/` ile alınır.

---

## Çalışma kuralları (bu projede yerleşik)

- Arayüz, yorumlar ve PDF **tam Türkçe** (ş, ı, ğ, ö, ç, ü).
- Her iş sonunda: sürüm yükselt (**hem** `app/package.json` **hem**
  `core/version.js`) → `versions/vX.Y.Z/` anlık kopyası → CHANGELOG girdisi →
  commit + etiket.
- **Uydurma veri yok.** Emin olunmayan parça numarası veya sayısal değer `null`
  bırakılır ve notlandırılır. Referans tabloların başında "üretici veri
  sayfasından doğrulanmalıdır" uyarısı bulunur.
- Çizim değişikliklerinde **gözle doğrulama zorunlu**: sahte DOM ile yerleşim
  sınanamaz. Electron ile ekran görüntüsü alınıp bakılır; düğüm testleri yalnız
  üretilen işaretlemeyi denetler.
- Teknik çizim yüzeyleri (`.print-surface`) ve PDF her iki temada da beyaz kalır.

---

## Kapatılmamış boşluklar

| # | Alan | Eksik |
|---|---|---|
| 1 | Veri alışverişi | Netlist içe/dışa aktarım yok (şematikten from-to, KBL/VEC, PLM). Excel BOM şablonu yok |
| 2 | Çizim standardı | A3/A2 form seçeneği, ölçek, revizyon bulutu / delta üçgeni, detay görünüşü. **Not:** antette "Syf. Boyutu A3 / Ölçek YOK" yazıyor ama baskı A4 yatay; ikisi uyumlanmalı |
| 3 | Üretim çıktıları | Kesim listesi, etiket (marker) baskı listesi, iş emri / operasyon rotası yok |
| 4 | Test | Kalan, önem sırasıyla: ① izolasyon / hipot değerleri ② ekran ve bükümlü çift test tanımları ③ cihaza dosya dışa aktarımı — **cihaz ve yazılım sürümü bilinmeden yapılmaz** (uydurma veri yasağı) |
| 5 | Uygulama | Çoklu sayfa/varyant, konfigürasyon (opsiyon) yönetimi yok |
| 6 | Kütüphane | Parça numarası çözümleyici (PN builder) yok; insert tabloları yalnızca 38999 ailesini kapsıyor |
| 7 | Kütle | Konektör / kontak / aksesuar kütleleri veritabanında yok — şu an "bilinmeyen" olarak raporlanıyor |

### Bekleyen küçük işler

- Test planı sayfasında **Prosedür sütunundaki metin kutuları** ekranda iki
  satırda kesiliyor (PDF'te tam metin var). Otomatik yükseklik verilebilir.
- Blok şemadaki kablo etiketleri çakışma önleyiciye kavuştu; **montaj
  çizimindeki** etiketler hâlâ birbirine yakın duruyor ve sağda boşluk kalıyor.
  Aynı yaklaşım (`HDiagram.planWireLabels` benzeri) oraya da uygulanabilir.
- `data/library.js` → `TERMINAL_LIBRARY` içindeki Hatko **SF1D (6.3)** kaydının
  (PN **04006**) kesit / malzeme / akım değerleri üretici sayfasında yazmadığı
  için `null`; veri sayfasından doğrulanmalı.

**Kapalı karar:** 9 sekmeli gezinme böyle kalacak. Sadeleştirme yalnızca
düğmeler içindi; sekmeleri gruplama önerisi gündemden kalktı.

---

## Bilinen tuzaklar

Kaynak kodda bu başlığa atıf yapan yorumlar var (`ui/diagram.js`, `app.js`) —
başlık adı korunmalıdır.

- Electron menü accelerator'ları metin kutusundayken de tetiklenir. `Delete`'e
  accelerator verilmez; `Ctrl+A` renderer'a yönlendirilip odak denetimi orada
  yapılır.
- SVG'de `fill: transparent` ≠ `fill: none` — şeffaf alan hâlâ tıklama yakalar.
  (BP/SP taşıma hatasının kök nedeni buydu.)
- Kanvas gizliyken `getBoundingClientRect()` 0×0 döner; ölçüme dayanan işlemler
  (`fitToView`, `zoomAt`) korumalı olmalı.
- `electron-builder` sembolik bağlantı yetkisi olmayan makinede `winCodeSign`
  çıkaramaz → `signAndEditExecutable: false` ve `CSC_IDENTITY_AUTO_DISCOVERY=false`
  şart; ikon gömme devre dışı kalır.
- Ölçüm kestirimleri doğrulanmadan aktarılmamalı. Bir keresinde "40 → 29 yaprak"
  bildirildi; aynı proje gerçek yerleşimde ölçülünce **57 → 40** çıktı. Yön
  doğruydu, sayılar değildi.
- Yarım kalmış bir işi devralırken önce `node --check` ile tüm dosyaları tara,
  sonra `node tests/run-all.js` ile hangi paketin kırık olduğunu bul — hasar
  genelde sanıldığından küçüktür.
