# Değişiklik Günlüğü

Bu dosya `HARNESS/app` altındaki **Harness Designer** uygulamasının sürüm geçmişini tutar.
Her sürümün tam kaynak kopyası `HARNESS/versions/vX.Y.Z/` altında saklanır.

---

## [2.0.0] - 2026-08-18 — Faz 1: Veri modeli v2, çekirdek altyapı ve hata düzeltmeleri

### Yeni veri modeli (şema v2)
- Yeni varlık tipleri: **terminals** (ring, spade, ferrule, erkek/dişi hızlı bağlantı,
  pim uç, ek manşonu, muz fiş, timsah klips, açık uç, yalıtımlı kapak, bıçak uç),
  **nodes** (dallanma, ek/splice, birleşme, topraklama, ekran bağlantı noktası),
  **components** (diyot, direnç, kondansatör, sigorta, ferrit, termistör, LED, TVS, röle, anahtar),
  **cables** (çok damarlı kablo tanımı; damarlar ve ekran ayrı ayrı), **segments** (demet parçası).
- **Konektör gövdesi (shell)** artık bağlanabilir bir uç: pin listesinde `SH` olarak
  görünür, ekran/şase kabloları doğrudan buraya bağlanır. Gövde boyutu, stili,
  keying, malzeme ve kaplama alanları eklendi.
- **Aksesuar tanımları:** buşon (düz / 45° / 90° / ısıyla daralan / kalıplı), backshell
  (düz / 45° / 90° / EMI bantlı / EMI ısıyla daralan / gerilim azaltıcılı / kendinden kilitli),
  toz kapağı (zincirli seçeneğiyle), kilit halkası, panel somunu (jam nut),
  grommet, boş kavite tıpası, konektör etiketi.
- **Pin nesnesi genişledi:** kavite, grup, kontak tipi (pim/soket), kontak boyutu,
  kontak parça no, kıvırma aleti, sızdırmazlık durumu, sinyal, ağ sınıfı.
- **Şema sürümleme ve taşıma (migration):** v1 projeleri açılırken otomatik olarak
  v2'ye yükseltilir. `looseEnds` → `terminals`, metin tabanlı buşon / kılıf / kablo
  tipleri → kimlik, serbest metin renkler → renk kodu. Eski dosyalar kayıpsız açılır.

### Kablo renkleri
- MIL-STD-681 / IEC 60757 renk kodu veritabanı (BK, BN, RD, OG, YE, GN, BU, VT, GY,
  WH, PK, TQ, SR, GD, CL, GNYE) — kod, Türkçe ad ve ekran rengi karşılıklarıyla.
- Ana renk + **şerit (tracer)** rengi; kablolar kanvasta ve wiring diagram'da
  **gerçek renginde** çizilir, şeritli kablolar çift renkli gösterilir.
- Ekranlı kablolar kesikli dış hat, bükümlü çiftler dalgalı çizgi ile ayırt edilir.

### Çekirdek altyapı
- **Geri al / yinele (undo–redo)** — anlık görüntü tabanlı, 80 adım derinlik;
  yazarken ardışık düzenlemeler tek adımda birleşir.
- **Uygulama menüsü ve klavye kısayolları** — Ctrl+N/O/S/Shift+S/E/Z/Y, Ctrl+1…6
  (sayfa geçişi), Ctrl+0 (ekrana sığdır), Ctrl+Shift+D (tema), Delete, Esc, F1.
- **Açık / koyu tema**, tercih kalıcı olarak saklanır. Teknik çizim yüzeyleri ve
  PDF çıktısı her iki temada da baskıya uygun beyaz kalır.
- **Kanvasta yakınlaştırma / kaydırma**, ızgara ve ızgaraya yapıştırma, ekrana
  sığdırma. Sabit 2400×1400 kanvas kaldırıldı.
- BOM ve test planı türetme motoru yeniden yazıldı: kontaklar, aksesuarlar,
  terminaller, ek noktaları, hat üstü elemanlar ve kılıflar artık BOM'a giriyor;
  test planına splice çekme testi, topraklama bağ direnci, büküm adımı doğrulama
  ve kutuplu eleman yön kontrolü eklendi.
- Malzeme listesi ve test planı için **CSV dışa aktarma**.

### Arayüz
- Tüm arayüz ve PDF çıktısı **tam Türkçe karakterlerle** yeniden yazıldı.
- Yeniden tasarlanan özellik denetçisi: katlanabilir bölümler, renk seçici,
  pin doluluk göstergesi, akım taşıma kapasitesi uyarısı.
- Ekleme menüleri (terminal / demet noktası / eleman) sembol önizlemeli.
- Bildirim (toast) sistemi, durum çubuğunda proje istatistikleri ve kayıt durumu.
- Geçiş, açılma, kablo çizimi ve seçim animasyonları; `prefers-reduced-motion` desteği.

### Düzeltilen hatalar (v1.1'den devralınan)
1. `pdf-template.js:buildRevisionTable()` var olmayan alanları (`rev`, `drawnBy`)
   okuyordu — ölü ve bozuk kod kaldırıldı.
2. Sekme numaraları ile panel başlıkları uyuşmuyordu (sekme "3. Montaj Notlari",
   panel "2. Montaj ve Entegrasyon Notlari") — tüm sayfa adları hizalandı.
3. `package.json` sürümü 1.0.0 iken arayüzde v1.1 yazıyordu.
4. `connectorCenter()` gerçek yerleşim genişliği yerine kaba kutuyu kullanıyordu;
   pin sayısı arttıkça kablo uçları kutudan kayıyordu — tek geçişli, önbellekli
   yerleşim hesabıyla düzeltildi (aynı zamanda O(n²) yeniden hesaplama kalktı).
5. Kablo çizilirken lastik-bant çizgisi her yeniden çizimde siliniyordu — ayrı bir
   overlay katmanına taşındı.
6. `normalizeState()` sığ `Object.assign` yapıyordu; eksik alanlı projeler çöküyordu
   — derinlemesine varsayılan doldurma ve taşıma katmanı eklendi.
7. Montaj çizimi, ana konektöre değmeyen bağlantıları **sessizce düşürüyordu** —
   artık uyarı bandı ve "Ek Bağlantılar" listesiyle raporlanıyor.
8. Kaydedilen ama hiçbir çıktıyı etkilemeyen ölü alanlar (`pinSide`,
   `viewDirection`, `stripLengthMm`, `state.view`) ya işlevsel hale getirildi ya kaldırıldı.
9. `Menu.setApplicationMenu(null)` yüzünden hiçbir klavye kısayolu yoktu.
10. Kanvas sabit boyutluydu; yakınlaştırma / kaydırma yoktu.

### Kaynak düzeni
Tek klasördeki düz dosya yapısı modüllere ayrıldı:
`core/` (sürüm, şema, taşıma, türetme, geçmiş, tema, örnek proje),
`data/` (renkler, konektör kütüphanesi), `render/` (semboller, montaj çizimi,
wiring diagram), `ui/` (kanvas, denetçi, notlar, BOM, test planı), `styles/`.

### Doğrulama
56 birim testi (model, taşıma, renk, kütüphane, semboller, çizim üreticileri,
geri al / yinele, otomatik senkronizasyon) ve tarayıcı üzerinde arayüz duman testi.

---

## [1.1.0] - 2026-08-18 — Faz 0: Versiyonlama altyapısı

### Eklendi
- `HARNESS/versions/` arşiv klasörü; v1.1.0 kaynağının tam kopyası alındı.
- Git deposu başlatıldı, taban (baseline) commit'i atıldı.
- `src/renderer/core/version.js` — sürüm numarası için tek kaynak. Arayüz rozeti
  ve PDF çıktısı artık bu dosyadan okur.
- Bu değişiklik günlüğü.

### Düzeltildi
- `package.json` sürümü `1.0.0` iken arayüzde `v1.1` yazıyordu; ikisi de `1.1.0`
  değerine hizalandı.

### Not
Bu sürüm işlevsel olarak v1.1 ile aynıdır; yalnızca sürüm yönetimi altyapısı kurulmuştur.
