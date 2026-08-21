# Devam Notu — Harness Designer

Son durum: **v2.12.0**, etiket `v2.12.0`. Çalışma ağacı temiz, **1181 test geçiyor** (26 paket).

**GitHub:** https://github.com/muhammedali25/harness-designer (public, `origin/master`).
`gh` bu makinede **yok** (eski nottaki `%LOCALAPPDATA%\gh-cli\bin\gh.exe` artık duruyor değil).
Push düz `git` ile yapılıyor; kimlik doğrulama Git Credential Manager üzerinden (`credential.helper=manager`).

## Nerede ne var

| Yol | İçerik |
|---|---|
| `app/` | Uygulama (Electron). Build adımı yok; düz script dosyaları, her biri IIFE + tek `window.H*` global'i |
| `app/src/renderer/core/` | version, schema, wirerules, cutlength, migrate, numbering, derive, drc, cirris, mass, diffproject, history, theme, demo |
| `app/src/renderer/data/` | colors, contacts, crimpspec, library, inserts, wirespec, cables, teststd |
| `app/src/renderer/render/` | icons, symbols, face, assembly, formboard, wiredrawing |
| `app/src/renderer/ui/` | diagram, inspector, faces, crimp, drc, notes, bom, testplan, cirris |
| `tests/` | 26 paket, `node tests/run-all.js` veya `app/` içinden `npm test` |
| `versions/v1.1.0 … v2.12.0` | Her sürümün tam kaynak kopyası |
| `app/build-v2111/` | Derlenmiş exe'ler: portable (`Harness Designer 2.11.1.exe`) + NSIS kurulum, ~69 MB. Eski sürümler `build-v2110/`, `build-v2100/`, `build-v290/`, `build-v280/`, `build-v270/`, `build-v260/`, `build-v250/`. Hepsi gitignore'da |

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

## v2.8.0'da tamamlananlar

Ayrıntı CHANGELOG'da. Başlıklar: **hazır kablaj** (sağ tıkla iki ucu konektörlü
takım), **sağ tık modu**, **"proje tek parça olmalı" uyarısı** (DRC hatası + iki
yerde şerit), **konektör sembolleri ve yüz diyagramları** (26 yanlış eşleşme
düzeltildi, USB/RJ45/header/SMA/faston… eklendi), **SF1D = Hatko 04006 dişi faston**,
**bükümlü çift örgüsü** (blok şema + wiring + montaj), **parça bazlı EHSİM Stok No**
(+ antette doküman düzeyi EHSİM P/N), **Ctrl+F arama**, **Görünüm anahtarları**,
**etiket çakışma önleyici** ve **arayüz sadeleştirmesi** (araç çubuğu 10 → 3 düğme).

Yol boyunca çıkan gerçek hata: `migrate.js` eski projelerin meta alanlarını hiç
doldurmuyordu (20 alan `undefined` kalıyordu) — düzeltildi.

## v2.9.0'da tamamlananlar

Ayrıntı CHANGELOG'da. Başlıklar: **kanvas görünüm çubuğu** (sağ altta 9 ikon düğmesi,
tuş rozetli ipuçları, tek harfli kısayollar), **Hedefleri Göster** anahtarı (pin
yanında karşı uç: `→ J2-5`), **7 yeni elektriksel DRC kuralı** (besleme↔toprak kısa
devresi, gerilim çakışması, besleme→şase, yalıtım gerilimi aşımı, kesit farkı,
ek noktası akım dengesi, toprak döngüsü), **sol/üst kenar duvarının kaldırılması**
(negatif koordinat), **Otomatik Yerleşim** (Ctrl+L, katmanlı deterministik yerleşim)
ve **montaj çizimi boy ölçeğinin monotonlaştırılması**.

Yol boyunca çıkan gerçek hatalar:
- Montaj çizimindeki boy tersliğinin asıl nedeni kırpma değil, **uçtaki sembol
  paylarının çizim mesafesinden düşülmesiydi** — kalın backshell'li 450 mm'lik dal,
  çıplak 290 mm'lik daldan kısa görünüyordu. Ayrıca her demet ağacı kendi ölçeğini
  kuruyordu; artık sayfadaki tüm demetler tek ölçeği paylaşıyor.
- `drcSignature()` elektriksel alanları içermiyordu ve `invalidateWarnings()` hiç
  çağrılmıyordu → sinyal adı / gerilim değişince **kanvas uyarı rozetleri bayat
  kalıyordu**. Yeni kurallarla bu görünür bir hataya dönüşecekti.

**İş bölümü notu:** bu sürüm 4 paralel alt ajanla yapıldı; dosya sahipliği önceden
ayrıldığı için çakışma yaşanmadı (drc / assembly / görünüm çubuğu / kanvas yerleşimi).

## v2.10.0'da tamamlananlar

PDF sayfa düzeni. Bildirilen sorun: "çerçeveler, notlar, antetler her sayfada
karman çorman". Ayrıntı CHANGELOG'da. Örnek proje **13 yaprak → 11 yaprak**.

- Tek dış çerçeve (6 mm), üç bant da tek dikey eksende (10 mm).
- Doküman Değişiklik Çizelgesi yalnız 1. yaprakta; sonrakiler ince şerit alır.
  Gizlilik derecesi her yaprakta korunur (biçimi değişir).
- İmalat notları tek yerde ve antetin solundaki ayrılmış alanda; sığmazsa
  sayfalayıcı akışa geri alır.
- Sayfalayıcıya dul/yetim satır kuralı (bu yaprakta ≥3, sonrakine ≥2 satır).

Yol boyunca çıkan gerçek hata: `.pdf-page` alt payı 34 mm, alt bandın gerçek
yüksekliği 37,6 mm idi — `flowLimit()` bu paya göre kestiği için **içerik
antetin üstüne binebiliyordu** (örnek projede pay 6 px'e kadar iniyordu).

**Not:** sayfalayıcının çalışma anı davranışı (uzun not listesi, dul satır)
gerçek yerleşim ölçümü ister; sahte DOM ile test edilemiyor, tarayıcıda
doğrulandı. Düğüm testleri yalnız üretilen işaretlemeyi denetler.

## v2.11.0'da tamamlananlar

Ayrıntı CHANGELOG'da. Dört paralel alt ajanla yapıldı (assembly / inspector+schema /
pdf+notlar / drc+cirris); dosya sahipliği önceden ayrıldığı için çakışma olmadı.

- **Montaj çizimi artık graf** — demet fiziksel olarak çevrimlidir, çizim onu
  ağaca indirip çevrim kapatan kenarları hiç çizmiyordu (örnek projede 10
  kenarın 7'si). Kapsayan ağaç yalnız YERLEŞİM için kaldı; çevrim kenarları
  gövdenin altındaki geri dönüş şeritlerinde çizilir.
- **RefDes benzersiz** — numara dizi uzunluğundan türetiliyordu, silme sonrası
  kesin çakışıyordu. Tüm türler tek isim uzayını paylaşır.
- **Kablo tipi kural katmanı** (`core/wirerules.js`) — 15 mantıksızlık.
- **Cirris Test sekmesi** + direnç limitleri + 5 test edilebilirlik kuralı.
- **PDF'te liste tekrarları kaldırıldı** — aynı projede 57 → 40 yaprak.

Yol boyunca çıkan gerçek hatalar:
- `loadSegments()` çizilmeyen kenarların kablolarını ağaç yolu boyunca
  yüklüyordu: `D1—J3` kablosu 150 mm iken yol 980 mm sayılıyor, komşu parçalar
  **1 damar yerine 3 damar** gösteriyordu.
- Balon kılavuz çizgisi varlığa değil **referans yazı bloğunun kenarına**
  gidiyordu; yerleştirici bloğu kaydırınca balon hiçbir şeyi göstermiyordu.
- v2.9.0'dan beri duran yerleşim hatası: çok yapraklı dal, şerit yuvasının üst
  kenarına göre konumlanıp ilk yaprağı ana hattın üzerine düşürüyordu —
  bir demetin konektörün **eşleşme yüzünden** geçmesine yol açabiliyordu.
- Kablo tipi seçimi `wire.twisted`'ı doğrudan yazıp v2.7.0 grup türetmesini
  sessizce bozuyordu.
- `ui/crimp.js` test ortamına hiç yüklenmiyordu → kıvırma yaprağı üretilmiyor,
  testlerin tamamen dışında kalıyordu.

**Sekme sayısı 9 → 10** (Cirris Test). Aşağıdaki "9 sekmeli gezinme" kararıyla
çelişmez: sekmeyi kullanıcı istedi.

**Alt ajan notu:** ajanların verdiği ÖLÇÜM KESTİRİMLERİ doğrulanmadan
aktarılmamalı. PDF ajanı "40 → 29 yaprak" bildirdi; aynı proje v2.10.0 anlık
kopyasıyla gerçek yerleşimde ölçülünce **57 → 40** çıktı. Yön doğru, sayılar
değildi.

## v2.11.1'de tamamlananlar

Çizim notları teknik resim diline çevrildi. Bildirilen sorun: notlar yazılımın
kendini anlatması gibi duruyordu ("çok yapay").

En belirgin örnek, ölçek notunun ölçek ALGORİTMASINI açıklamasıydı. Teknik
resimde karşılığı tek cümledir: **"Ölçeksizdir; yazılı ölçüler geçerlidir."**
(çakışma halinde çizimin değil ölçünün esas alınacağını söyler).

Uygulanan ölçüt: tek hüküm, uzun tire yok, açıklayıcı yan cümle yok, yazılımın
davranışı anlatılmaz. Notlar artık numaralı — "bkz. Not 2" diye atıf yapılabilir;
sabit notlar 1-3 numaralarını korur, koşullu notlar (büküm, ekran) sona eklenir.

Ayrıca: ölçü/tolerans notu hem çizimde hem varsayılan imalat notlarında yazıyor
ve **aynı yaprakta yan yana** basılıyordu; imalat notundan kaldırıldı (ölçü
birimi bildirmek resmin işidir).

## v2.11.2'de tamamlananlar

`shield-not-terminated` kuralı yalnız kablonun KENDİ ucuna bakıyordu; sahadaki
iki yaygın yöntem bu koşulu sağlamadığı için doğru tasarlanmış demetlere yanlış
alarm veriyordu: **backshell EMI bandı** (360° sıkma, pine giden tel yok) ve
**drenaj teli** (ekranlı damar sinyal pininde biter, ekran ayrı telle gövde
pininden toprağa gider). Kural ikisini de tanıyor; ölçüt genişletildi,
gevşetilmedi (gövde pinindeki tel toprağa gitmiyorsa uyarı korunur).

Hata, kullanıcı için hazırlanan **W-2201 test kablajında** ortaya çıktı.

**Test kablajı:** `W-2201 Test Kablajı.json` — FCC / hava verisi sensörü ara
kablosu. 3 konektör, 14 kablo, 2 splice + shield tie + ground stud, 2 ekranlı
bükümlü çift, 7 net. **DRC 0/0/0.** Üretici betiği
`scratchpad/make-harness.js` (repo dışında). Örnek projeden farkı: sinyal adı
net boyunca değişmiyor, splice akım dengesi tutuyor, her bağlı pinde kontak
boyutu + parça no + alet dolu (HContacts tablosundan), boşta terminal yok.

## v2.12.0'de tamamlananlar

"Kablaj tasarlasan/test etsen neyi eklerdin" listesinin sekiz maddesinin tamamı.
Altı paralel alt ajan. Ayrıntı CHANGELOG'da.

- **Kesim uzunluğu** + **segment bazlı uzunluk** (parça birincil, tel boyu türev)
- **Formboard 1:1** (varsayılan KAPALI — 42 yaprak eder, antetten açılır)
- **Kavite ↔ kontak boyutu** denetimi + **kütle / demet çapı**
- **Cirris adaptör / nokta haritası** + **gömülü bileşen test parametreleri**
- **Revizyon karşılaştırma** (`core/diffproject.js`)
- **Kablo adı / numarası anahtarları**; Netleri Vurgula çubuktan indi ve seçimle
  kalıcı vurgu kazandı

**ÖNEMLİ — alt ajan limiti:** dört ajan aylık harcama limitine takılıp TEST
aşamasında yarıda kaldı. Kaynak işleri tamdı, tek kırık paket vardı (3 test) ve
devralınıp bitirildi. Bu senaryo DEVAM.md'nin "bilinen tuzaklar" bölümünde zaten
yazılıydı; doğrulandı. Devralırken önce `node --check` ile tüm dosyaları tara,
sonra `node tests/run-all.js` ile hangi paketin kırık olduğunu bul — hasar
genelde sanıldığından küçük.

**Devralma sırasında bulunan gerçek hata:** formboard PDF'e koşulsuz giriyordu ve
11 sayfalık belgeyi 53 sayfaya çıkarıyordu. Varsayılan kapalıya çevrildi.

## Sıradaki işler

### Hemen yapılacak
1. Test planı sayfasında **Prosedür sütunundaki metin kutuları** iki satırda
   kesiliyor (ekranda; PDF'te tam metin var). Otomatik yükseklik verilebilir.

**Kapalı karar:** 9 sekmeli gezinme **böyle kalacak** (kullanıcı 2026-08-20'de
onayladı). Sadeleştirme yalnızca düğmeler içindi; sekmeleri gruplama önerisi
gündemden kalktı.

### Kapatılmamış boşluklar (profesyonel değerlendirmeden)
| # | Alan | Eksik |
|---|---|---|
| 1 | **Uzunluk & topoloji** | Segment bazlı uzunluk yok; her kablo ayrı girilir. Kesim uzunluğu (yol + soyma + servis payı) hesabı yok. **Formboard (1:1 üretim şablonu) yok** |
| 2 | Veri alışverişi | Netlist içe/dışa aktarım yok (şematikten from-to, KBL/VEC, PLM). Excel BOM şablonu yok |
| 3 | Çizim standardı | Sayfa çerçevesi v2.10.0'da geldi (tek çizgi, 6 mm). Kalan: A3/A2 form seçeneği, ölçek, revizyon bulutu / delta üçgeni, detay görünüşü. **Not:** antette "Syf. Boyutu A3 / Ölçek YOK" yazıyor ama baskı A4 yatay; ikisi uyumlanmalı |
| 4 | Üretim çıktıları | Kesim listesi, etiket (marker) baskı listesi, iş emri / operasyon rotası yok |
| 5 | Test | v2.11.0'da geldi: ağ bazlı direnç limitleri + 5 test edilebilirlik kuralı + Cirris Test sekmesi. **Kalan (önem sırasıyla):** ① **adaptör / test noktası haritası** — Cirris konektör adıyla değil kendi nokta numarasıyla çalışır (`J1-A → adaptör 1, nokta 14`); bu kavram modelde yok ve gerçek engel budur. ② **gömülü bileşen test parametreleri** — diyot yönü/ileri gerilimi, direnç değeri+toleransı; bunlar tanımlanmazsa cihaz o bağlantıyı kopuk/kaçak sayıp her koşumda hata verir (`component.value`/`rating` şu an serbest metin). ③ izolasyon / hipot değerleri. ④ ekran ve bükümlü çift test tanımları. ⑤ cihaza dosya dışa aktarımı — **cihaz ve yazılım sürümü bilinmeden yapılmaz** (uydurma veri yasağı) |
| 6 | Uygulama | Çoklu sayfa/varyant, konfigürasyon (opsiyon) yönetimi, otomatik kaydetme yok |
| 7 | Kütüphane | Parça numarası çözümleyici (PN builder) yok; insert tabloları yalnızca 38999 ailesini kapsıyor |
| 8 | Kütle | Konektör / kontak / aksesuar kütleleri veritabanında yok — şu an "bilinmeyen" olarak raporlanıyor |

### Bekleyen küçük sorular
- **SF1D çözüldü (v2.8.0):** Hatko **SF1D (6.3)**, düz tip dişi faston terminal, PN **04006**
  (https://www.hatko.com/tr/04006). Kaydı `data/library.js` → `TERMINAL_LIBRARY`,
  tipi `HSchema.TERMINAL_TYPES` → `faston-f-sf1d`. Kesit / malzeme / akım değerleri
  üretici sayfasında yazmadığı için `null`; **veri sayfasından doğrulanmalı**.
- Blok şemadaki kablo etiketleri v2.8.0'da çakışma önleyiciye kavuştu; **montaj
  çizimindeki** etiketler hâlâ birbirine yakın duruyor ve sağda boşluk kalıyor —
  aynı yaklaşım (`HDiagram.planWireLabels` benzeri) oraya da uygulanabilir.

## Bilinen tuzaklar

- Bash heredoc, backtick/template literal içeren büyük JS dosyalarında kırılıyor → **Write aracını kullan**.
- Electron menü accelerator'ları metin kutusundayken de tetiklenir. `Delete`'e accelerator verilmez; `Ctrl+A` renderer'a yönlendirilip odak kontrolü orada yapılır.
- SVG'de `fill: transparent` ≠ `fill: none` — şeffaf alan hâlâ tıklama yakalar. (BP/SP taşıma hatasının kök nedeni buydu.)
- Kanvas gizliyken `getBoundingClientRect()` 0×0 döner; ölçüme dayanan işlemler (`fitToView`, `zoomAt`) korumalı olmalı.
- `electron-builder` bu makinede sembolik bağlantı yetkisi olmadığından `winCodeSign` çıkaramıyor → `signAndEditExecutable: false` ve `CSC_IDENTITY_AUTO_DISCOVERY=false` şart; ikon gömme devre dışı.
- Alt ajanlar aylık harcama limitine takılabiliyor; yarıda kalırlarsa dosyaları kısmi kalır, devralıp bitirmek gerekir.
