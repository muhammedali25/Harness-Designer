# Değişiklik Günlüğü

Bu dosya `HARNESS/app` altındaki **Harness Designer** uygulamasının sürüm geçmişini tutar.
Sürümler Git etiketleriyle izlenir; `versions/` yalnız tarihî kaynak kopyalarını içerir.

---

## [3.0.0] - 2026-12-11

- Montaj yerleşimi, hareketli demet kesiti, konektör yüzleri, Tezgâh Modu, Cirris ve Kural Denetimi yenilendi.
- Dosya açma, çakışma denetimi ve eski proje uyumluluğu doğrulandı. Sürüm etiketi masaüstünde, tarayıcıda ve sunucu paketinde 3.0.0 olarak görünür.
- 150 maddenin karşılığı [kapsam ve kabul listesinde](dokumanlar/KABUL-3.0.0.md) yer alır.

## [3.0.0-alpha] - 2026-11-30 — Montaj etkisi ve Tezgâh Modu

- Montaj Çizimi’nde ölçülü segment değişiklikleri uygulanmadan önce tel güzergâhları, kesim boyları ve ortak kaplama üzerinden incelenir. Sayfa yerleşimi ve ölçülü değişiklik ayrı tutulur.
- Tezgâh Modu, seri numarası ve çizim revizyonuna bağlı bir montaj kaydı açar. Tel uçları, kaplamalar ve test sonuçları bu kayıt içinde takip edilir.
- Proje şeması 2 korunur. Tezgâh kayıtları aynı `.mah` dosyasına kaydedilir. Arayüz sürümü 3.0.0a, paket sürümü `3.0.0-alpha` olarak gösterilir.

## [2.31.8] - 2026-11-30 — Kural Denetimi ve Cirris

- Montaj koşulu Free air, demet veya otomatik olarak seçilir. Ampacity ön kontrolünde değerlendirilen ve bilgisi eksik teller ayrı gösterilir.
- Kural Denetimi tasarım, üretim ve test profilleriyle çalışır. Bulguların kaynağı ve kapsamı, uygulanamayan ve çalıştırılamayan kontrollerle birlikte görüntülenir.
- Revizyonlu Beklenen Netlist, eşleşme, Crimp, gerilim, yalıtım ve fiziksel güzergâh denetimleri için çevrimdışı veri düzenleyicisi eklendi.
- Cirris çıktısı revizyonlu tezgâh taslağıdır. Yerel adaptör noktası ve fiziksel cihaz noktası ayrı tutulur. İki veya dört telli ölçüm için girilen fikstür ve cihaz payları ayrı tahminde gösterilir.
- Krokodil ve Banana için kesim listesi uygun terminal uç payı açıklamasını kullanır. Backshell, Boot ve Crimp terimleri ilgili alanlarda kullanılır.

## [2.31.7] - 2026-11-29 — Kütüphane düzeni ve genişletme

- Üretici kaynaklı 50 yeni konektör, terminal ve kablo kaydı eklendi. Katalog toplam 818 kayıt içerir.
- Kütüphane sekmeleri gruplanır. Sonuç sayısı, parça tipine göre filtreleme ve ortak filtre temizleme kullanılır.
- Konektör seçici sipariş P/N’si, aile deseni, stok numarası ve anahtarlamayı ayrı gösterir. Pin sayısı belirtilmeyen kayıtlar isteğe bağlı açılır.
- Terminal menüsünde Krokodil, Banana ve Faston tipi terminal adları yer alır. MIL-S-83519 kaydı ekran sonlandırma manşonu olarak sınıflandırılır.

## [2.31.6] - 2026-11-29 — Konektör yüzü düzenleme

- Dairesel pinler halka sayıları, fare veya X/Y ile yerleştirilebilir. Kablo tarafı eşleşme yüzündeki düzeni aynalar. Proje ve PDF aynı yerleşimi kullanır.
- Statik barındırmada HTML yanıtı WIREx sunucu oturumu sayılmaz. Yerel .mah açma ve kurtarma işlemleri tarayıcı kipinde yürütülür.

## [2.31.5] - 2026-11-29 — Bağlantı İzi ve hareket

- Montaj Çizimi’ndeki Bağlantı İzi, **İzi oynat** ile telin gerçek çizim yolu üzerinde A ucundan B ucuna ilerler. Uç işaretleri, etkin segment ve ölçüsü izlenebilir. Oynatma durdurulabilir ve yeniden başlatılabilir.
- Sistem azaltılmış hareket istediğinde **Tüm yolu göster** komutu aynı rotayı ve uç işaretlerini sabit olarak gösterir. Tercih oynatma sırasında açılırsa hareket durur, etkin segment korunur.
- Sayfa, menü ve pencere geçişleri 100–140 ms süreli saydamlık değişimleri kullanır. Yeni telin kısa vurgusu çizilen yolu izler. Seçim ve proje geçmişi görsel geri bildirimden bağımsızdır.

## [2.31.4] - 2026-11-29 — P2 iyileştirmeleri

- Güzergâh, kesim boyu ve satın alma miktarı ayrı değerlendirilir. Demetli akım denetimi ve Montaj dal görünümü güncellendi.
- Katalog kayıt, uyum, doğrulama ve XML akışları iyileştirildi. Dosya açma, karşılaştırma ve kurtarma ortak denetimden geçer.
- Gezinme, BOM satır düzenleme, Kesim Listesi ve arama tekil akışlara toplandı. Katalog, kanvas ve Hakkında penceresinin klavye erişimi düzeltildi.

## [2.31.3] - 2026-11-29 — Üretim, veri ve arayüz düzeltmeleri

- Aynı uç soyma değeri Kesim Listesi’nde ve Kıvırma Çizelgesi’nde kullanılır. Uca özel elle girilen değer, parça değeri ve proje varsayılanı sırayla değerlendirilir.
- Revizyon karşılaştırması fiziksel güzergâhı, segment ölçülerini ve kaplamalarını, aksesuarları, soyma değerlerini, sabit kesim boyunu ve elle düzenlenen BOM satırlarını kapsar. Karşılaştırma kapsamı ayrıca gösterilir.
- Proje açılışı iç kimlikleri ve bağlantı başvurularını denetler. Geçersiz bir dosyayı açma denemesinde açık çalışma ve kurtarma kaydı korunur.
- Çok damarlı kablonun dış çapı demet hesabına bir kez girer. Çap verisi eksikse demet çapı ve kılıf önerisi belirsiz gösterilir.
- Segment kaplaması fiziksel segment boyuyla bir kez kütle hesabına girer.
- Tekil tel ve çok damarlı kablo gövdesinde katalog gerilim sınırı aynı yöntemle sınanır. Gerilim verisi eksikse değerlendirme durumu görünür.
- Çizim anteti, ölçeği yaprak türünden alır. Üretim şablonunda 1:1, montaj görünüşlerinde ölçeksiz gösterilir.
- Yoğun montaj PDF’leri numaralı genel görünüş ve okunabilir dal detaylarına ayrılır. Dal detayları özgün çizim geometrisini kullanır.
- Aynı parça numarası farklı tedarik kimlikleriyle ayrı BOM satırlarında görünür.
- Serbest uç işaretleri fiziksel malzeme sayımından ayrılır. Parça numaralı topraklama saplamaları BOM’a girer.
- Vidalı ve lehimli sonlandırmalarda işlem türü, kontak ve kıvırma hesabını belirler.
- Katalog stok numaraları yeni oturumda ve açık sekmeler arasında kayıt kimliği üzerinden güncellenir.
- Ctrl+Z ve Ctrl+Y metin düzenlerken metin geçmişine, çizim alanında proje geçmişine uygulanır.
- Blok Şema’da tel renkleri korunur. Temaya uygun kontur, beyaz ve siyah gibi tellere zeminle ayrım sağlar.
- Dar pencerede çizim alanı tam genişliği kullanır. Denetçi, seçim yapıldığında açılabilen bir çekmeceye geçer.

## [2.31.2] - 2026-11-29 — Beş kritik düzeltme

- Uzun malzeme listeleri PDF sayfalarına bölünür. Sayfaya sığmayan açıklamalar parça numarasına bağlı devam satırlarıyla basılır.
- 1:1 üretim şablonunda farklı uçlar veya güzergâhlar aynı geometriye düşerse dışa aktarma durur ve çakışan öğeler listelenir.
- .mah açılışı önce dosyayı denetler. Hatalı bir dosya açık projeyi, geri alma geçmişini ve mevcut kurtarma kaydını korur.
- Eksik veya geçersiz fiziksel uzunluk ölçülmemiş olarak gösterilir. Kesim listesi, BOM, güzergâh ve kural denetimi aynı hesabı kullanır. Ölçüsü eksik proje üretim PDF’si çıkaramaz.
- Terminal ve kontak kataloğunda kayıt değiştiğinde eski katalog değerleri güncellenir. Elle girilen değerler korunur. Eski dosyada kaynağı belirlenemeyen değerler, ilgili katalog kaydı değiştirilirse bildirimde gösterilir ve Geri Al ile geri getirilebilir.
- .mah şeması 2 ve SQLite göç numarası 3 ile uyumludur. Açıkça kaydedilmiş eski uzunluklar, bağlantı kimlikleri ve kilitli malzeme satırları korunur.

## [2.31.1] - 2026-11-29 — Kütüphane seçimi ve mavi şeritli logo

- Sağ panelde terminal, uyumlu kablo, arka kapak, kablo çıkış kılıfı ve toz kapağı için aramalı kütüphane seçimi. Seçim mevcut parçayı günceller ve proje bağlantılarını korur.
- Kontak seçimi ve diğer katalog uygulamalarında boş katalog alanları, elle girilen değerleri korur.
- Üst çubuk ve favicon için mavi şeritli simge. Hakkında penceresinde yazılı logo.
- .mah proje şeması 2 ve SQLite göç numarası 3 ile uyumludur.

## [2.31.0] - 2026-11-23 — Montaj ve Blok Şema yerleşimi

- **Montaj Çizimi** başlangıç için bağlı bir konektörü seçer. Başlangıç konektörü ve klasik ya da simetrik yerleşim proje içinde kaydedilebilir.
- Parça konumları sürüklenebilir. Her konektörün kablo çıkışı dört yönden birine döndürülebilir. Hat için üst, alt, sol ve sağ geçiş tercihleri verilebilir.
- Bir konektörden ayrılan uygun demet, tek ortak gövde ve hareketli ayrım noktasıyla çizilir. Ortak makaron çizime ve malzeme listesine bir kez yansır. Ölçülen ortak çıkış boyu girildiğinde makaron miktarı hesaplanır.
- Güzergâh tablosu ve Bağlantı İzi, beş serbest uç örneğinde J1 → E1…E5 bağlantılarını ayrı ayrı izler ve kayıtlı boyları kullanır.
- **Blok Şema** otomatik yerleşimi konektör başlangıcını, bağlantı sırasını ve güzergâhtaki düğümleri dikkate alır. Dağıtım kolları düzenlenir ve birbiriyle kesişen hatlar azaltılır.
- Mevcut .mah şeması 2 ve SQLite göç numarası 3 ile açılır. Yerel dosyalar, geçmiş revizyonlar ve kurum kütüphanesi aynı veri biçimini kullanır.

## [2.30.0] - 2026-11-23 — Montaj Çizimi’nde elle yerleşim

- Montaj Çizimi’nde **Elle yerleştir** ile konektör, terminal, demet noktası ve hat üstü elemanlar çizim üzerinden taşınabilir. Sürüklerken bağlantılar yeni konumda önizlenir.
- Parçayı seçip ok tuşlarıyla ince konumlandırma yapılabilir. Shift daha büyük adım verir. Esc devam eden sürüklemeyi iptal eder.
- **Otomatik yerleşim**, Montaj Çizimi için otomatik düzeni geri getirir. Her sürükleme ve otomatik yerleşim birer Geri Al adımıdır.
- Elle yerleştirilen konumlar .mah ve sunucu çalışmasına kaydedilir. Montaj PDF sayfası kayıtlı yerleşimden üretilir. Blok Şema koordinatları ve 1:1 şablon ayrı kalır.

## [2.29.0] - 2026-11-23 — Ortak demet kaplaması ve uç soyma

- Demet veya damar grubu, üyelerin paylaştığı demet parçalarında Montaj Çizimi’nde görünür. Örgü, makaron ve diğer ortak kaplamalar grup üzerinden atanır.
- Ortak kaplama miktarı, ortak parçaların ölçüsünden grup başına bir kez hesaplanır. Bilinmeyen boy için miktar boş ve gerekçe görünür. Telin ayrı kılıfı kendi kaydında kalır.
- Kablo Denetçisi’ne A ve B için uç soyma boyu eklendi. Girilen değer kesim hesabında ve ilgili kıvırma satırında kullanılır. Boş alan mevcut ayara geri döner. 0 mm geçerli ölçüdür.
- Montaj çıktısı, BOM ve kıvırma PDF/CSV aynı proje verisini kullanır. Yeni alanlar mevcut .mah şemasında isteğe bağlıdır.

## [2.28.0] - 2026-11-20 — Tema, sekmeler, katalog ve Denetçi

- Açık ve koyu tema yenilendi. On proje sayfası görünür sekmelerde, dar pencerede sayfa listesi ile erişilebilir. Alt+rakam kısayolları, ok tuşları, Home ve End çalışır.
- Bağlantı İzi’nde **İzi oynat** komutu, seçili telin çizilmiş güzergâhında A’dan B’ye ilerler. İlerleme, durdurma, yeniden oynatma ve azaltılmış harekette sabit gösterim eklendi.
- Konektör seçimine kategoriler, kesin P/N önceliği ve pin, aile, montaj, kontak ve kaynak filtreleri eklendi. Kütüphane Yöneticisi kategoriden veya doğrudan aramadan açılır.
- Konektör Denetçisi’nde kimlik özeti ve Pinler, Kimlik, Donanım sekmeleri var. Pinler numara veya sinyal ile aranabilir. Kontak alanı tek pin ayrıntısında geniş görünür.
- Sağ tık menüleri öğeye göre önceliklenir. Pine veya montaj izine doğrudan geçilir. Boş kanvasta tek öğe tıklanan konuma eklenir. Menü klavyeden de açılır.

## [2.27.0] - 2026-11-20 — Bağlantı İzi ve üretim akışı

- Konektör seçicide iki katalog kaydını yan yana karşılaştır. Pin, parça ve kaynak kapsamına seçimden önce bak.
- Kontak P/N atamasını, katalog kökenini, eski referans ve doğrulanmamış öneriyi ayrı gör. BOM satır ayrıntısı tam P/N’yi sarar ve kopyalar. Kıvırma Çizelgesi’nin bağlı uç özeti gerçek sipariş BOM’undan ayrıdır. Açık uç ve kıvırmasız ekler işlem almaz. Kıvırmalı eklerde çekme kuvveti için proje şartnamesi istenir.
- Yeni tel bir kez vurgulanır. Mevcut tel, yeniden çizim ve seçimde sabit kalır. Gerçek kablo rengi canlı şemada korunur. Kayıt ve kurtarma kopyası alt çubukta ayrı gösterilir.
- Montaj Çizimi’ne Bağlantı İzi eklendi. Uçlar, adımlar, güzergâh/kesim boyu ve eksik veri yan panelde görülür. Kesim listesi, kütle ve 1:1 ayarına geçişler eklendi.
- Antet, PDF’nin gerçek sayfa biçimi A4 yatayı gösterir. Eski sayfa bilgisi proje dosyasında korunur. Eksik boyu ya da 60 yaprak sınırını aşan 1:1 şablon yayımlanamaz.
- Test Planı’nda düzenlenen otomatik satır kilitlenir. PDF, yöntem ve limitin proje için doğrulanmasını hatırlatır.
- Proje şeması 2 ve SQLite göçü 3. Var olan pin bağlantıları, kilitli BOM kalemleri, XML kayıt kimlikleri ve kurum kataloğu yeni şemaya dönüştürülmeden okunur.

## [2.26.0] - 2026-11-20 — Güvenilirlik ve montaj çizimi

- Kullanıcı adı metin olarak gösterilir.
- BOM ve çıktı belgelerinde aile şablonu, karşılık adayı ve girilmiş P/N ayrılır.
- Cirris BETA en yüksek toplam dirençli uç çiftini seçer. Ek noktası denetiminde isteğe bağlı akım yönleri kullanılabilir.
- İki ayrı komut ayrı geri alınır. Toplu işlem başarısız olursa önceki durum geri yüklenir.
- Montajda çizimi sığdırma, tüm sayfayı sığdırma ve seçili parçaya odaklanma vardır.
- Uzun açıklamalar çizimde özetlenir, tam metin etiket listesinde bulunur. Teknik SVG metinleri arayüz ve belge dilini izler.

## [2.25.0] - 2026-11-06 — Kütüphane denetimi

- 768 kayıt ve 2.993 pin seçeneğinde veri sözleşmesi/pin bütünlüğü kontrolü; 124 kayıtta alan bazlı üretici incelemesi.
- Seri I/III parça aileleri, JST VH pin seçenekleri, Neutrik P/N ve sembolleri düzeltildi.
- Yanlış genel kontak P/N ve alet önerileri kaldırıldı; 22D konumlandırıcı cinsiyete göre seçilir.
- Micro-D 51/100 ve DD78 sıra düzenleri, çok kontaklı koaksiyel çizimde pin kaybı düzeltildi.
- Kesin üretici pin haritası olmayan yüzlerde şematik uyarısı; onaysız yerleşik kayıtlar da doğrulanmamış sayılır.
- Eski proje değerleri korunur; bilinen eski yanlış referanslar DRC uyarısıyla bildirilir.
- Ayrıntılı çevrimdışı HTML/JSON raporu ve 53 test grubu, 2430 başarılı kontrol.

## [2.24.1] - 2026-11-06 — Yatay konektörler ve kesişmeyi azaltan ek hatlar

- Ara konektörler de yatay yerleştirilir; J3 sağa bakar, bağlantı arka tarafta kalır.
- Ek hatlar için koşulsuz alt şerit yerine üst, alt ve yan koridorların geometrik maliyeti karşılaştırılır.
- Örnek J1–SP1 hattı SP1 sağ ucuna üstten yaklaşır; ana demetin altından dönmez. Üç ek hatta kesişmesiz aday seçilir.
- 52 test grubu, 2417 başarılı kontrol; tarayıcıda 15 görünüm/geometri kontrolü.

## [2.24.0] - 2026-11-06 — Montaj çizimi geometrisi ve görünümü

- Kayıtlı ara güzergâhları ve fiziksel demet parçası boylarını çizime yansıtma; eski tel boyu önbelleğinden sahte uzunluk üretmeme.
- Eksik ve çelişen boyların görünür bildirimi; yüzler arası ölçü oku yerine adlandırılmış güzergâh parça toplamları.
- Etiketlerde yatay/dikey boşluk arama, çakışmalı konumu kabul etmeme ve dinamik tuval sınırları.
- Yakınlaştırma, sığdırma, klavye gezinmesi ve çizim/liste arasında parça seçimi. Azaltılmış hareket tercihi desteklenir.
- 52 test grubu, 2413 başarılı kontrol; ayrıca gerçek tarayıcıda 15 görünüm/geometri kontrolü.
- [Kapsam ve görsel](dokumanlar/MONTAJ-CIZIMI-2.24.0.md).

## [2.23.1–2.23.2] - 2026-11-06 — Türkçe ifadelerin sadeleştirilmesi

- Test fişi, yaylı test klipsi, pin yuvası, arka kapak, kablo çıkış kılıfı ve diğer parça adları sadeleştirildi.
- Teknik kimlikler ve eski kayıt biçimi korundu.

## [2.23.0] - 2026-11-06 — Aramalı konektör seçici

- Uzun konektör dropdown ve sağ tık kataloğu yerine ortak arama, otomatik sinyal pin filtresi, kategori, ayrıntı ve açık Uygula adımı.
- Ekle menüsünden doğrudan katalog konektörü ekleme; aile kayıtlarında pin varyantını açıkça seçme. Kütüphane Yöneticisi aynı akışı kullanır.
- Türkçe karakter toleransı, tam P/N önceliği, 60'lık sonuç grupları, klavye gezinmesi ve modal kısayol yalıtımı.
- Şema 2 / SQLite göç 3 korunur. 52 paket, 2404 başarılı kontrol, 119 JavaScript sözdizimi kontrolü.
- [Kullanım ve test kapsamı](dokumanlar/KONEKTOR-SECICI-2.23.0.md).

## [2.22.0] - 2026-11-06 — Eleştirel mühendislik denetimi ve pin kontak iş akışı

- Kütüphanedeki kurum/XML kontağını konektör pinine atama, doğrudan P/N girişi, monte kontak sayımı ve otomatik BOM güncellemesi.
- Eksik/güncel segment, kütle ara yuvarlaması, atlanan aksesuarlar, demet çapı alt sınırı, eksik/negatif uç payı ve paralel ağdaki yanlış direnç limiti düzeltmeleri.
- Yan etkisiz eski proje normalizasyonu, v1 uzantı ve kontak P/N koruması; gelecekteki şemayı açıkça reddetme.
- Banana/krokodil terminolojisi; Pomona 1325 ve dört Combo-D kaydının üretici kaynaklarına göre düzeltilmesi.
- Gerçek A4 PDF anteti, test prosedürü otomatik yüksekliği, uzak montaj etiketlerine kılavuz.
- 51 paket, 2389 başarılı kontrol, 117 JavaScript sözdizimi kontrolü; gerçek SQLite yükseltme provası. Canlı dağıtım yapılmadı.
- Ayrıntı: [değişiklikler](dokumanlar/DEGISIKLIKLER-2.22.0.md), [eleştirel rapor](dokumanlar/DENETIM-RAPORU-2.22.0.md).

## [2.21.0] - 2026-09-09 — XML kütüphanesi ve yerel .mah proje dosyaları

- Kütüphane XML v1 dışa/içe aktarımı: beş parça grubu, önizleme, koruma/güncelleme, indirilebilir rapor ve hata halinde tüm aktarımı iptal etme. Yerel depoda tek yazma, sunucuda tek SQLite işlemi; yetki ve stok kuralları sunucuda da uygulanır.
- 102 kaynaklı JST gövdesi ve 21 adet 3M 3365 konektörsüz flat kablo varyantı; XML kapsamındaki toplam katalog 768 kayıt. Üretici kaynakları parça kayıtlarında yer alır.
- İçe alınan kablolar Ekle menüsünde hemen kullanılabilir. Kullanıcı terminal/kablo/kontak/backshell kayıtları sunucuda doğru türde paylaşılır. Doğrulanmamış konektör, terminal ve kablo verileri kütüphane/BOM/CSV üzerinde işaretlidir.
- Dosya menüsüne **Bilgisayara Kaydet / Bilgisayardan Aç** eklendi. `.mah` adları proje adı, revizyon, kayıt tarihi, saat/milisaniye, kısa kimlik ve sayaçla oluşur. Yerel yedek mevcut sunucu kayıt hedefini değiştirmez; eski JSON dosyaları açılır ve revizyon karşılaştırmada kullanılabilir. Butonlarda uzantı yazmaz.
- Doğrulama: 49 paket, 2361 başarılı kontrol. Tarayıcıda XML ekleme/güncelleme, 16 damar çizimi, BOM ve .mah açma/indirme komutu doğrulandı. SQLite göç 3 olarak kalır; yeni ortam ayarı yok. Canlı dağıtım yapılmadı.

## [2.20.0] - 2026-09-09 — Kayıt güvenliği, bağlantı düzenleme ve şerit kablo

- Proje listesindeki **Sil** işlemi root/yönetici ve sunucu admin hesaplarına açıldı; yetki sunucuda da denetlenir. Silinen proje arşivlenir, sürümleri fiziksel olarak kaldırılmaz.
- Kablo uçlarına **Başka pine bağla / Bağlantıyı ayır** eklendi. Damar kimliği, renk ve kablo üyeliği korunur; dolu pine taşıma reddedilir. Ek noktası (splice) merkezine ikiden fazla kablo bağlanabilir.
- Türkçe arayüzde **kavite → pin**. Boş pin tıpalarının elle/otomatik adedi, bağlı pinler değiştikçe kural denetimi, yüz çizimi, BOM ve kütle hesabıyla birlikte değerlendirilir. Tıpa P/N eksikliği ayrı uyarıdır.
- **Farklı Kaydet** yeni sunucu projesi oluşturur. Yeni/diskten açılan projeler önceki sunucu kimliğini taşımaz; gecikmiş kayıt yanıtları sonraki düzenlemeleri kaydedilmiş saymaz.
- Kullanıcıya ve çalışma oturumuna özel yerel + sunucu kurtarma kayıtları. Ağ kesilince yerel kayıt sürer; **Kurtar** düğmesi her hesapta görünür. Kapanış yedeği korunur; kurtarılan çalışma güvenli yeni proje olarak açılır. SQLite göç **3**, `kurtarma` tablosu.
- **Konektörsüz Kablo Ekle**: 10/16/20/26/34/40 damarlı flat/şerit şablonları ve mevcut kablo kataloğu. Kesim boyu girilir, açık damar uçları istenen konektör pinlerine bağlanır. Şablonların bilinmeyen teknik bilgileri boş bırakılır.
- Uygun bağımsız damarlardan şerit kablo oluşturma. Çok damarlı kablonun BOM boyu bir defa sayılır; hazır kesim boyuna konektör payı yeniden eklenmez. Kablo gövdesi fiziksel demet bütünlüğüne katılır, elektriksel damarlar kısa devre edilmez.
- Bilinmeyen AWG'nin 0 AWG gibi işlenmesi ve gereksiz kontak önerisi düzeltildi. Geçici açık uçlar satın alınacak terminal olarak listelenmez.
- Doğrulama: 47 test paketi, 2331 başarılı kontrol; 107 JavaScript dosyasının sözdizimi denetimi. Tarayıcıda 16 damar ekleme/bağlama, ayrı kaydetme ve tıpa doldurma kontrol edildi. Canlı sunucuya dağıtım yapılmadı.

---

## [2.19.2] - 2026-09-04 — LDAP altyapısı ve kütüphane stok alanı kuralı

### LDAP (şirket içi Active Directory)

- `--kimlik` / `.env KIMLIK=`: `yerel` (varsayılan) · `ldap` · `karma`.
- **`yerel`**: yalnız uygulamanın giriş ekranı. `X-Remote-User` başlığı
  **tamamen yok sayılır** — yanlış yapılandırılmış bir vekil kimlik uyduramaz.
- **`ldap`**: giriş ekranındaki kullanıcı adı + parola LDAP'a **bind** edilir
  (`sunucu/ldap-dogrula.py`, ldap3, `malzeme_talep/app/auth.py` deseni). Parola
  HTTPS ile gelir, yalnız bind için, saklanmaz. Kendi kendine kayıt kapanır.
  Yönetici = LDAP admin grubu üyeliği (`--admin-grup`, DN veya kısa ad).
- **`karma`**: önce yerel parola, düz parola da geldiyse LDAP.
- nginx DEĞİŞMEZ — LDAP doğrulaması uygulama içinde. `.env` + restart yeter.
- `GET /api/giris-bilgi` (kimlik gerektirmez): giriş ekranı kipi öğrenir;
  `/api/kayit-durumu` bu uca birleşti.
- `kullanici.admin` sütunu artık LDAP grubundan türetilen bayrak olarak da
  yaşıyor; `kimlik()` çerez dalı hem onu hem elle atanan rolü sayar.

### EHSİM stok numarası kuralı — Kütüphane Yöneticisi ekranında da

Denetçideki kural (boşsa herkes · giren 15 dk düzeltir · sonrası yönetici)
**Kütüphane Yöneticisi** ekranındaki stok no alanına da uygulandı. Eskiden o
alan kuralsızdı ve `localStorage`'a yazıyordu — girilen numara sunucuya
gitmiyor, dolayısıyla **Yönetim → Stok Numaraları** ekranında görünmüyordu.
Artık denetçiyle birebir aynı: kilitli alan + sebep + geri sayım, yazma
sunucuya, Yönetim ekranında görünür.

---

## [2.19.1] - 2026-09-04 — Kayıt, Kullanıcılar ekranı, açılışta boş proje

### Açılışta boş proje (sunucu kipi)

Sunucu kipinde giriş sonrası artık **örnek proje değil boş proje** açılır —
"Farklı Kaydet → yeni proje" seçmiş gibi. Örnek proje yalnız tek kullanıcı
kipinde (Electron / dosyadan açılış) yüklenir.

### Giriş ekranından kayıt

- Giriş ekranında **"Hesabın yok mu? Kayıt ol"** bağlantısı. Kullanıcı adı +
  ad soyad + parola girer, `POST /api/kayit` ile hesap açılır.
- `--kayit` / `.env` `KAYIT=` ile üç kip:
  `acik` (varsayılan — hemen giriş yapılır, rol `kullanici`),
  `onay` (hesap açılır ama pasif, yönetici etkinleştirene kadar giriş yok),
  `kapali` (bağlantı gizlenir, hesabı yalnız yönetici açar).
- Kayıt hep `rol='kullanici'` açar; yönetici yükseltmesi ayrı bir iştir.

### Yönetim → Kullanıcılar sekmesi

Yönetici ekranına beşinci sekme (Doğrulama Kuyruğu'ndan sonra):

- Tüm kullanıcılar: ad, kullanıcı adı, rol, durum, son giriş.
- **Rol** açılır kutudan değiştirilir (`kullanici` ↔ `yonetici`).
- **Pasifleştir / Aktifleştir** — pasif hesap giriş yapamaz, mevcut çerezi de
  anında geçersizleşir.
- **Parola sıfırla** — yönetici yeni parola atar.
- **＋ Ekle** — yönetici doğrudan hesap açar.
- `root` hesabı: rol değiştirilemez, pasifleştirilemez, listede rozetli.
- Sekme rozeti bekleyen (pasif) hesap sayısını gösterir — `onay` kipinde
  yönetici yeni kaydı burada görür.

`PUT /api/kullanicilar/:uid` ve `POST /api/kullanicilar` v2.19.0'da vardı;
bu sürüm arayüzlerini ekliyor.

---

## [2.19.0] - 2026-09-03 — Giriş ekranı ve doğrudan PDF

v2.18.0'a kadar sunucu kipinde kimlik YALNIZCA ters vekilin `X-Remote-User`
başlığından geliyordu; EHSİM'de LDAP henüz yok, o başlığı dolduran bir şey de
yok. Bu sürüm uygulamaya kendi giriş ekranını ekliyor ve PDF'i doğrudan
indirtiyor.

### Kendi giriş ekranı (yerel hesaplar)

- Göç 2: `kullanici` tablosuna `sifre_hash`, `rol` (`root` | `yonetici` |
  `kullanici`), `sicil`, `aktif`. Yeni `ayar` anahtar/değer tablosu (çerez imza
  anahtarı burada, ilk açılışta üretilir).
- Parola hash'i **istemcide** üretilir (SubtleCrypto SHA-256); düz parola
  sunucuya hiç gitmez. Biçim `malzeme_talep/app/auth.py` ile aynı.
- Oturum **durum tutmayan imzalı çerez** (HMAC-SHA256) — sunucuda oturum
  tablosu yok. `HttpOnly`, `SameSite=Lax`, HTTPS arkasında `Secure`, 7 gün
  kayan ömür.
- `kimlik()` artık **iki kaynak**: çerez → başlık → geliştirme kullanıcısı.
  LDAP kurulunca başlık yolu kod değişmeden devreye girer.
- İlk `root` hesabı `.env`'deki `BOOTSTRAP_ROOT_KULLANICI` / `_SIFRE`'den
  oluşturulur (yalnız tablo boşken) — `malzeme_talep/run.py` deseni.
- Komut satırı: `node sunucu/kullanici.js` (liste / ekle / parola / rol /
  pasif / aktif) — parola gizli okunur.
- Yeni uçlar: `POST /api/giris`, `POST /api/cikis`, `POST /api/parola`,
  `GET|POST /api/kullanicilar`, `PUT /api/kullanicilar/:uid`. `root` hesabının
  rolü değiştirilemez, pasifleştirilemez.
- İstemci: `HSunucu.baslat()` artık üç sonuçlu (`acik` / `giris` / `yok`).
  `giris` → uygulama gövdesi gizlenir, giriş formu gösterilir; başarılı
  girişten sonra sayfa yenilenir. Üst çubukta "kullanıcı ▾ / Çıkış".
- Başlık (LDAP) yolunda çıkış düğmesi gösterilmez — oturumu vekil yönetir.

### Doğrudan PDF (sunucuda başsız Chrome)

- `POST /api/pdf` { html } → sunucu Chrome/Chromium'u `--headless
  --print-to-pdf` ile çağırır, `application/pdf` + `Content-Disposition:
  attachment` döner. Belge Electron `printToPDF` ile aynı (aynı `@page` CSS).
- Chrome ikilisi `--chrome` ile verilir ya da standart yollarda otomatik
  aranır. Yoksa uç 501 döner ve istemci eski "yeni sekmede aç + Ctrl+P"
  yoluna **sessizce** düşer.
- `GET /api/ben` yanıtı `pdfSunucu` bayrağı taşır; istemci ona bakar.

### Alt dizin düzeltmesi

`core/sunucu.js` içindeki `API = '/api'` **mutlak**tı; uygulama
`uygulama.ehsim.net/kablaj/` altında sunulunca istek `/api`'ye (kök) gidip
404 alıyordu ve sunucu kipi **sessizce** çalışmıyordu. Artık yol
`window.location.pathname`'den türetiliyor: `/kablaj/` → `/kablaj/api`.

### Testler

`tests/sunucu-test.js` — yerel hesaplar (giriş, çerez, yanlış parola, pasif
hesap, parola değiştirme, root koruması, çıkış) ve PDF ucu için ~15 yeni
sınama. `--env` ile test yalıtımı.

---

## [2.18.0] - 2026-08-27 — Yönetici ekranı

v2.17.x'te yönetici işlemleri yalnızca API'den yapılabiliyordu. Artık ekranı var.

### Dört sekme, sırası kasıtlı

| Sekme | Ne için |
|---|---|
| **Doğrulama Kuyruğu** | Biriken iş — kullanıcı bekliyor, en üstte |
| **Stok Numaraları** | Düzeltme talebi — kilitli alan gören kullanıcının başvurusu burada cevaplanıyor |
| **Kilitler** | Sıkışmış proje — nadir ama acil |
| **Denetim İzi** | Geçmişe bakış — acil değil, en altta |

Sekme başlıklarında **bekleyen iş sayısı** yazar ve üstte dört özet kartı
durur. Yönetici ekranı açtığında "yapılacak bir şey var mı" sorusunun cevabını
aramak zorunda kalmamalı. Rozet yalnızca sıfırdan büyükken çıkar — "0"
göstermek, bakılacak bir şey varmış izlenimi verir ve rozet anlamını yitirir.

### Doğrulama kuyruğu

Kullanıcıların eklediği DOĞRULANMAMIŞ kayıtlar; her satırda ad, üretici, pin
sayısı, ekleyen ve ne kadar süre önce eklendiği. **Doğrula** rozeti kaldırır,
**Sil** kaydı kütüphaneden çıkarır.

Silme onay ister ve sebebini söyler: o kaydı kullanan projelerin kütüphane
bağı kopar, parça numaraları düşer, geri alınamaz.

### Stok numaraları

Girilmiş bütün EHSİM stok numaraları — **yerleşik kayıtlarınkiler dahil**.
Yöneticinin düzeltmesi gereken numara çoğunlukla orada olur, çünkü üstyazım
katmanı yerleşikleri de kapsıyor. Her satır düzenlenebilir; kim girdi ve ne
zaman girdiği yanında yazar.

### Kilitler

Kilitli projeler, kilidi tutan kişi, ne zaman alındığı ve canlılık durumu.
**Ölü kilitler soluk gösterilir ve ayrı rozet taşır** — ölü kilit zaten kimseyi
engellemez, sunucu onu yok sayar; ama yönetici "burada bir sorun var mı" diye
bakarken canlı olanla karıştırmamalı.

Canlı bir kilidi devralmak onay ister: o kişi kaydedemez hale gelir ve
ekranında uyarı görür.

### Denetim izi

Ham JSON değil, **okunabilir cümle**:

> `ayse` · Stok numarası değiştirildi: EH-1207 → EH-3310
> `yonetici` · Kayıt DOĞRULANDI
> `ayse` · Micro-D 21 Pin Özel kütüphaneye eklendi (dogrulanmamis)

Ham veriyi göstermek "kayıt var" demektir, "ne olduğunu anlıyorum" demek
değildir.

### Düzeltme: değişmeyen değer ize yazılmıyor

Aynı stok numarasını ikinci kez yazmak `EH-1207 → EH-1207` gibi bir denetim
satırı üretiyordu. Değişiklik olmayan kayıt gürültüdür ve gerçek değişiklikleri
bulmayı zorlaştırır.

Yazmanın kendisi de atlanıyor: `giren_uid` ve giriş damgasını tazelemek, ilk
girenin 15 dakikalık düzeltme süresini sessizce yeniden başlatırdı — kural o
kişinin **ilk** girişine dayanıyor.

### Menü

**Yönetim…** öğesi Kütüphane menüsünde ve yalnızca yöneticide görünür. Bu bir
güvenlik önlemi değil — sunucu her işlemde yetkiyi yeniden sorar — gereksiz
düğme göstermeme nezaketidir.

### Testler

`tests/sunucu-test.js` 34 → 35. Ayrıca ekran gerçek tarayıcıda, gerçek veriyle
uçtan uca doğrulandı: ekran açılıyor, dört özet kartı doluyor, kuyrukta iki
bekleyen kayıt görünüyor, doğrulama sonrası kuyruk bire düşüyor, yönetici stok
numarasını düzeltebiliyor, kilit listesi canlı rozetiyle çıkıyor, denetim izi
okunabilir cümlelere dönüşüyor — ve normal kullanıcıda menü gizli, denetim
izine erişim reddediliyor.

`sunucu/veritabani.js` `projeListe` artık kilidin alınma zamanını da veriyor;
yönetici ölü kilidin ne zaman koptuğunu görebilmeli.

---

## [2.17.1] - 2026-08-27 — LDAP kimliği ve kilitlerin görünür olması

v2.17.0'ın yetki kurallarında bir hata vardı ve kilitler yeterince görünmüyordu.
Bu sürüm ikisini de düzeltiyor, kimlik kaynağını LDAP olarak tanımlıyor.

### Düzeltme: yönetici üretici alanlarından muaf DEĞİL

v2.17.0'da yönetici bütün alan kilitlerinden muaftı. Yanlıştı. Doğrusu:

| Alan | Normal kullanıcı | Yönetici |
|---|---|---|
| Parça Numarası · Üretici · Aile | 🔒 | **🔒** |
| EHSİM Stok No | duruma göre | açık |

Ayrım kasıtlı. **Stok no** kuruma özgüdür, tek bir kaydın alanıdır, yönetici
düzeltebilmeli. **Parça no / üretici / aile** katalogdan gelir; konektör
denetçisi bir *proje* ekranıdır ve oradan ortak veriye yazmak, yapılan işin
kapsamını gizler — o kaydı kullanan bütün projelerin malzeme listesi değişirdi.

Yöneticinin kütüphane kaydını düzeltmesi gerekiyorsa yeri **Kütüphane
Yöneticisi** ekranıdır: orada hangi kaydı değiştirdiğini görür ve işlem denetim
izine yazılır.

### Kilitler artık GÖRÜNÜYOR

`disabled` koymak yetmiyordu: tarayıcının varsayılan görünümü metni
soluklaştırmakla kalıyor ve kullanıcı alanın **boş mu** yoksa **dokunulamaz mı**
olduğunu ayırt edemiyordu.

Kilitli alan artık kesikli kenar, ayrı zemin ve 🔒 simgesi taşıyor. Simgeye ya
da alana gelince **sebebi** yazıyor:

> *Kütüphane kaydından gelir — bu ekrandan değiştirilemez. Farklı bir parça
> kullanacaksanız kütüphane bağını koparın; kaydın kendisi hatalıysa Kütüphane
> Yöneticisi ekranından düzeltilmelidir.*

Sebepsiz kilit, kullanıcıyı kuralı dolanmanın yolunu aramaya iter — ve bu
uygulamada o yol vardır: kütüphane bağını koparmak. Kural anlaşılmazsa insanlar
bağı koparır ve korunmak istenen izlenebilirlik tam da o zaman kaybolur.

### Kimlik: LDAP

Kullanıcılar ve yetkiler LDAP'ta durur; uygulama LDAP'a **kendisi bağlanmaz**.
Zinciri ters vekil kurar: LDAP → vekil → `X-Remote-User` / `X-Remote-Groups` →
uygulama.

Neden doğrudan bağlanmıyor: Node çekirdeğinde LDAP istemcisi yok ve paket
eklemek "bağımlılık sıfır" kuralını bozar. Ayrıca vekilde yapılan doğrulama,
uygulamanın LDAP parolalarını hiç görmemesi demektir — görmediği şeyi
sızdıramaz.

**Yönetici yetkisi LDAP grubundan gelir** (`--admin-grup`, varsayılan
`harness-admin`). Karşılaştırma büyük/küçük harf ayırmaz ve tam ayırt edici adı
da kabul eder:

```
harness-admin                                   ✓
Harness-Admin                                   ✓
CN=Harness-Admin,OU=Gruplar,DC=ehsim,DC=local   ✓
CN=Muhendisler,OU=Gruplar,DC=ehsim,DC=local     ✗
```

Bazı vekiller grubu kısa adıyla, bazıları DN olarak geçirir. Yalnızca birini
kabul etmek, yetkinin kurulumda **sessizce çalışmaması** demek olurdu — kimse
hata görmez, sadece yönetici yönetici olmaz.

Başlık adları da ayarlanabilir (`--bas-user`, `--bas-grup`, `--bas-ad`): Apache
`REMOTE_USER`, bazı SSO vekilleri `x-forwarded-user` kullanır. Sabitlemek,
yanlış başlıkta herkesin kimliksiz görünmesi ve sebebinin zor bulunması
demekti. Grup listesi virgülle de noktalı virgülle de ayrılmış olabilir.

### Testler

`tests/sunucu-test.js` 32 → 34: DN biçimli grubun tanındığı ve alakasız grubun
yönetici yapmadığı sınanıyor.

Ayrıca denetçinin üç durumu gerçek tarayıcıda doğrulandı — normal kullanıcıda
3 kilitli alan + 3 kilit simgesi, yöneticide **aynı 3 kilitli alan**, stok no
boşken açık, dolduktan sonra girene 15 dakika, sonrasında yalnızca yönetici.

---

## [2.17.0] - 2026-08-27 — Ortak kütüphane ve merkezî proje deposu

Kütüphane artık **tarayıcı başına değil, herkeste ORTAK**. Projeler ve otomatik
kayıt **sunucuda**. İkisi de kullanıcının açıkça istediği şeydi ve ikisi de bu
sürüme kadar yoktu — önceki sürümlerde yalnızca tasarımı yazılmıştı.

### Sunucu — bağımlılık sıfır

`sunucu/` altında Node çekirdeğinden başka hiçbir şey kullanmayan bir sunucu:
`node:sqlite` (Node 22.5+ çekirdeğinde), `http`, `fs`, `crypto`. Kapalı ağda
`npm install` yok; kurulum "Node'u koy, dosyaları kopyala"dan ibaret.

PostgreSQL yerine SQLite seçildi çünkü hedef makine internete kapalı ve orada
bir sürücü paketi indirmek mümkün değil. Geçiş kapalı da değil: bütün SQL
`veritabani.js` içinde ve dışarıya fonksiyonlar veriliyor, sorgu değil.

### Ortak kütüphane

Bir kullanıcının eklediği konektörü **herkes görür**. Kayıt DOĞRULANMAMIŞ
durumda açılır ve rozeti malzeme listesine kadar gider — kütüphanede kaydın
olması, o kaydın doğru olduğu anlamına gelmez. Yönetici doğrulayınca rozet
kalkar.

**Üretici alanları kilitli.** Kütüphaneye bağlı bir konektörde parça numarası,
üretici ve aile alanları salt okunur gösterilir ve SEBEBİ yazılır. O alanlar
katalogdan gelir ve o kayıt herkesin kütüphanesindedir; tek kullanıcının
projesinden değiştirilmesi, başka herkesin malzeme listesini değiştirmek
olurdu. Kilidi kaldırmanın yolu alanı zorlamak değil bağı koparmaktır — o da
izli bir işlemdir ve parça numarasını zaten temizler.

Kilit deseni yeni değil: kataloğa bağlı kablolarda AWG ve parça numarası zaten
aynı şekilde kilitliydi. Konektöre uygulanan o desendir.

### EHSİM stok numarası

Denetçideki alan artık **ortak kütüphaneye yazar**. Kural:

| Durum | Kim yazabilir |
|---|---|
| Boş | Herkes |
| Dolu, giren = ben, < 15 dk | Ben |
| Dolu, giren = ben, > 15 dk | Yönetici |
| Dolu, giren = başkası | Yönetici |

Kilitli hâlde alan sebebini yazar: kim girdi, ne zaman, kime başvurulacak.
"Yapamazsınız" demek yetmez — neden yapamadığını bilmeyen insan kuralı
dolanmanın yolunu arar, o da korunmak istenen izlenebilirliği kaybettirir.

**Proje kendi kopyasını saklamaya devam eder.** Yayımlanmış bir çizimin malzeme
listesi, kütüphanede sonradan yapılan bir değişiklikle geriye dönük
değişmemelidir. İkisi farklılaşırsa denetçi bunu söyler.

### Projeler sunucuda

Kaydetme, açma ve **otomatik kayıt** sunucuya gider. Sürümler **yalnızca
eklenir**: elle kayıtlar süresiz saklanır, otomatik kayıtlar bir sonraki elle
kayda kadar budanır (son 20 her hâlükârda kalır). Revizyon Karşılaştır böylece
kullanıcılar arasında da çalışır.

**Tek yazar, çok okuyucu.** İlk açan yazma kilidini alır; sonrakiler salt
okunur girer ve kilidi kimin tuttuğunu görür. 30 saniyede bir canlılık sinyali,
5 dakika sessizlikte kilit düşer — sekmeyi açık bırakıp eve giden biri projeyi
ertesi güne kilitlemesin diye. Yönetici devralabilir; işlem denetim izine
gerekçesiyle yazılır ve kilidi kaybedenin ekranında görünür.

**Diske kaydetme kalkmadı:** Farklı Kaydet artık hedef soruyor — sunucuya yeni
proje mi, diske indirme mi.

### Eşzamansızlık yayılmadı

`library.js` okuma fonksiyonları arayüzün her yerinden çağrılıyor ve senkrondu.
Sunucuya taşınırken async yapmak, async'i denetçiye, kanvasa, malzeme listesine
ve DRC'ye yayardı. Bunun yerine kütüphane açılışta bir kez belleğe alınıyor:
**okumalar senkron kaldı, yalnızca yazmalar async oldu** — onlar da kullanıcının
düğmeye bastığı, sayıca az yerler.

### Üçüncü dal açılmadı

Sunucu yoksa hiçbir şey değişmez: Electron'da ve dosyadan açılışta bugünkü
davranış aynen sürer. `HSunucu.baslat()` açılışta bir kez yoklar; sunucu yanıt
vermezse tek kullanıcı kipinde devam edilir.

### Güvenlik

Kimlik `X-Remote-User` başlığından okunur ve bunu ters vekil doldurur; Nextcloud
SSO'ya geçildiğinde uygulama kodu değişmez. Şartı var ve atlanırsa kimlik
doğrulama tamamen sahtedir: **süreç yalnızca 127.0.0.1 üzerinde dinlemeli, vekil
istemciden gelen başlığı silmelidir.** Varsayılan dinleme adresi bu yüzden
yereldir; `--host` ile değiştirildiğinde program uyarı basar.

### Testler

`tests/sunucu-test.js` — 32 test, GERÇEK sunucuya ve GERÇEK veritabanına.
Taklit edilen bir veritabanı, kuralı değil kuralın taklidini sınardı.

Ayrıca iki kullanıcının ayrı oturumlarla aynı sunucuya bağlandığı uçtan uca
doğrulama yapıldı: Ayşe Ahmet'in eklediği kaydı görüyor, Ahmet Ayşe'nin girdiği
stok numarasını görüyor, ikisi de birbirinin verisini ezemiyor, kilitli projeyi
görüntüleyebiliyor ama yazamıyor, denetçide dört alan kilitli çıkıyor ve
yöneticide çıkmıyor.

İki kırılgan test davranışa bağlandı: `conn.libraryId = added.id` metnini şart
koşuyorlardı; yazma eşzamansız olunca ifade değişti ve davranış bozulmadığı
halde kırıldılar.

---

## [2.16.1] - 2026-08-23 — Çoklu seçim çökmesi ve İngilizce arayüzdeki Türkçe kalıntılar

İki gerçek kusurun yaması. İkisi de v2.15.0 ile girdi, v2.16.0 ile birlikte
yayına gitti ve dil dönüşümünü yarıda kesilen bir çalışmadan artakaldı.

### 1. Çoklu seçim çöküyordu (ReferenceError)

Birden fazla kablo seçilince denetçi paneli `GROUP_BTN_LABELS is not defined`
ile çöküyor, panel boş kalıyordu. Dil dönüşümü sırasında sabit silinmiş ama
onu kullanan satır güncellenmemişti. Aynı kusurdan **üç tane daha** vardı ve
hepsi toplu düzenleme panelindeydi: `MIXED_TR`, `MASS_HINT`, `EHSIM_HINT`.

Sabitler geri konmadı; çağrı yerleri doğrudan sözlüğe bağlandı. Aynı metnin
iki yerde (sabit + sözlük) durması tam olarak bu kopukluğu üreten şeydi.
`EHSIM_HINT` için zaten var olan `ehsimHint()` kullanıldı — yeni bir anahtar
açmak üçüncü bir kopya olurdu.

**Bekçi testi.** `tests/connectorfit-test.js` artık 16 arayüz ve çekirdek
modülünü tarayıp tanımsız sabit kullanımı arıyor. Kaynak taranırken yorumlar
ve dizeler ayıklanıyor (`ADC1_GND` gibi sinyal adları sabit adına benziyor) ve
yalnızca nokta öncesi olmayan adlar sayılıyor (`HSchema.CABLE_TYPES` başka
modülün sorumluluğudur).

### 2. İngilizce arayüzde Türkçe kalan alanlar

Arayüz İngilizceye alındığında toplu düzenleme panelindeki açılır listeler ve
alan adları Türkçe kalıyordu. Üç ayrı kaynağı vardı:

- **`core/connectorfit.js` hiç sözlük kaydetmiyordu.** Uyum dereceleri
  (`FIT_TR`), toplu düzenleme alan adları ve kopan bağda silinecek alanların
  adları sabit Türkçeydi. Modül artık kendi `tr`/`en` sözlüğünü kaydediyor.
  Alan etiketleri **çağrı anında** çözülüyor: tablo modül yüklenirken bir kez
  kurulur, dil ise sonradan değişir — tabloda çözseydik dil değiştiren
  kullanıcı eski dilin etiketlerini görmeye devam ederdi.

- **Panel çeviri yardımcılarını atlıyordu.** `localOpts` ve `kindLabel`
  dosyada duruyordu ama toplu düzenleme bölümü ham `o.tr` ve
  `HSchema.KIND_LABELS[k]` okuyordu.

- **47 seçenek kaydında `en` alanı yoktu.** `HSchema.labelIn` İngilizce
  karşılık bulamayınca Türkçesine düşer; sonuç, çevresi çevrilmiş bir menüde
  Türkçe kalan satırlardır — kusur gibi değil, eksik veri gibi görünür.
  Karşılıklar uydurulmadı: bu etiketlerin çoğu İngilizce terimi zaten
  parantezinde taşıyordu (`Halka Uç (Ring Terminal)`).

`ui/diagram.js`'teki yerel yama da kalktı. O dosya "Türkçede connectorfit'ten,
İngilizcede buradan" diye ikiye bölünmüş bir sözlük tutuyordu; yorumunda
gerekçesi de yazılıydı — connectorfit'te İngilizce yoktu. Artık var, tek
kaynak yeter.

### Testler

`tests/i18n-test.js` iki yeni bölüm aldı: her seçenek listesinin iki dili de
dolu mu, ve `bulkFields` / `fitLabelOf` dil değişince gerçekten başka metin
veriyor mu. Liste adı değişirse testlerin **sessizce atlanmasını** engelleyen
ayrı bir kontrol de var — sessiz atlama, bu paketin yakalamak için var olduğu
kusurun aynısıdır.

43 → 43 paket, hepsi geçiyor.

---
## [2.16.0] - 2026-08-22 — Konektör kütüphanesi 86 → 555

Dışarıda üretilmiş 475 kayıtlık bir konektör kataloğu doğrulanıp içe aktarıldı.
Katalog ayrı bir çalışmada, üretici ve dağıtıcı sayfalarına gerçekten bakılarak
hazırlandı; her kayıt bir `source` URL'si taşıyor.

### Sayılar
469 kayıt kabul edildi, 6'sı reddedildi. Kütüphane **86 → 555 konektöre** çıktı.

| Kategori | Kayıt | | Kategori | Kayıt |
|---|---|---|---|---|
| Dairesel — Askeri/Havacılık | 109 | | Veri / Ağ | 49 |
| Dikdörtgen — Kıvırmalı | 84 | | Güç | 45 |
| D-Sub / Micro-D / Nano-D | 67 | | Dairesel — Endüstriyel | 42 |
| Koaksiyel / RF | 56 | | Klemens | 28 |
| Terminal Bağlantı Sistemi | 23 | | Ses / Ölçüm | 20 |
| **Fiber Optik** (yeni) | 20 | | Ağır Hizmet | 11 |

Kaynak dağılımı: DigiKey 109, NASA NEPP 29, Glenair 28, MILNEC 28, Samtec 24,
ve üretici sitelerinin uzun kuyruğu.

### Yeni kategori: `fiber`
Kategori listesi İKİ AYRI YERE yazılmış ve tutmuyorlardı — içe aktarma
tarafında `header` vardı `fiber` yoktu, üretim belgesinde `fiber` vardı
`header` yoktu. Üretim belgeye uyunca 20 fiber kaydı içe aktarmada reddedildi.
Sebep kayıtların yanlışlığı değil, listenin tutarsızlığıydı.

`fiber` eklendi: askerî demetler MIL-PRF-28876, M29504 terminus ve ARINC 801
bağlantılarıyla gerçekten fiber taşır. Kapsam dışı bırakılan şey PCB montaj
konektörleridir, fiber değil.

### Ayrı dosya: `data/library-imported.js`
Kayıtlar `data/library.js`'e GÖMÜLMEDİ. O dosya elle yazılmış 86 kaydı ve her
kararın gerekçesini taşıyor — okunması gereken bir dosya; 469 üretilmiş kaydı
araya karıştırmak o gerekçeleri görünmez kılar ve dosyayı yeniden üretilemez
hale getirirdi.

Ayrım aynı zamanda KÖKEN bilgisidir: içe aktarılan her kaydın bir `source`
URL'si var ve doğrulayıcıdan geçmiştir; `library.js`'tekiler ise elle
gerekçelendirilmiştir (ve `source` taşımazlar).

**Kimlik çakışmasında ELLE YAZILAN kazanır.** Reddedilen 6 kayıt
(`d38999-4-plug`, `deutsch-dtm-recep`, `molex-minifit-jr`, `jst-xh/ph/vh`) zaten
kütüphanedeydi. Gerekçe köken: BUILTIN kayıtları gerekçesiyle konmuştur ve
testler kimliklerine dayanır; içe aktarılan katalog yeniden üretilebilir bir
türevdir. Türetilmiş verinin elle verilmiş kararı ezmesi, o kararı görünmez kılar.

### Doğrulama
`tools/import-library.js` kapısından geçenler: kaynaksız kayıt, tanınmayan
sembol / yüz düzeni / kategori, yer tutucusuz (uydurma görünümlü) parça
numarası, çakışan kimlik — hiçbiri içeri alınmadı. 475 kaydın hiçbiri uydurma
parça numarası kapısına takılmadı.

İçe aktarılan katalog stok numarası üstyazımına da dahil: kullanıcının bir
MIL-PRF-28876 fiber konektörüne girdiği numara, kaydın hangi dosyadan geldiğine
göre kaybolmuyor.

### Testler
`libdata-connectors-test.js` ve `library-test.js` artık içe aktarılan kataloğu
da yükleyip birleşik listeyi sınıyor. 43 paket, hepsi geçiyor.

---

## [2.15.0] - 2026-08-22 — Türkçe/İngilizce dil desteği, ortogonal kablo güzergâhı, menü birleştirme, kanvas üstü düzenleme

Dokuz iş kolu paralel yürütüldü; ikisi iş ortasında yarım kaldı ve
devralınıp tamamlandı.

### Dil desteği — ARAYÜZ dili ile BELGE dili AYRI
Uygulama v2.14.0'a kadar tamamen Türkçeydi (46 dosyada ~1300 metin).

**Ayrımın gerekçesi:** Türk personel arayüzü Türkçe kullanır, müşteriye İngilizce
çizim gider. Tek anahtar olsaydı İngilizce belge üretmek için arayüzü de
İngilizceye almak gerekirdi.
- `HI18n.t(key)` — arayüz metni, dili SORMAZ, kullanıcı tercihini kullanır.
  Tercih `localStorage`'da, projeyle taşınmaz. Seçici: **Görünüm menüsü**.
- `HI18n.d(key, lang)` — belge metni, dili ZORUNLU parametre alır ve varsayılana
  **düşmez**. Sessizce yanlış dilde belge üretmek, hiç üretmemekten kötüdür.
  Dil `state.meta.docLang`, antetle taşınır. Seçici: **Antet kipi**.

**Arayüz dili varsayılanı Türkçe; sistem dili SORULMAZ.** Sistem diline
bakılsaydı İngilizce Windows kullanan (mühendislik ortamlarında yaygın) bir
kullanıcı güncellemeden sonra uygulamayı istemediği hâlde İngilizce bulurdu.
Dil değişimi kullanıcının VERDİĞİ karar olmalı, işletim sisteminden çıkarılan
bir tahmin değil.

**Sözlük tek dosyada toplanmadı**, her modül kendi metnini tutup
`HI18n.register()` ile bildiriyor. 1300 metinlik tek dosya paralel çalışan
herkesin çakıştığı tek nokta olurdu; ayrıca her modül tek başına yüklendiğinde
metnine sahip olmalı (43 test paketi modülün alt kümesini yüklüyor).

**ÇEVRİLMEYENLER — kasıtlı:**
- **Kullanıcı verisi**: sinyal adları, Ref Des, parça/stok numaraları, kablo
  etiketleri, imalat notları, revizyon açıklamaları. Kablo üstündeki etiket,
  test cihazının nokta listesi ve müşteri belgesi birbirini TUTMAK ZORUNDA.
- **Katalog verisi**: parça/üretici adları, standart referansları.
- **Cirris CSV'si tek satırı bile**: onu insan değil MAKİNE okuyor.
- **Cirris BETA uyarısı**: güvenlik metni, dosya elden ele dolaşırken dilden
  bağımsız durmalı.

### Ortogonal kablo güzergâhı (`ui/diagram.js`)
Bezier eğrileri kaldırıldı; güzergâh artık dik açılı, köşeler yuvarlatılmış
(yarıçap 9). Tek geometri kaynağı bir nokta dizisi; çizim, etiket, isabet ve
örgü hepsi ondan türüyor. Demet damarları koridora gruplanıp ±16 px'lik simetrik
şeritlere ayrılıyor — ölçüldü: 4 damarlı demette dikey parçalar tam 16'şar,
kesişme yok.

**Ara noktalar** (`wire.waypoints`) proje verisine yazılıyor: seçili kabloda dolu
kare = var olan nokta, içi boş yuvarlak = hayalet. Sağ tıkta "Ara Nokta Ekle" ve
"Güzergâhı Sıfırla". `autoArrange` yalnız UCU TAŞINAN kablonun ara noktalarını
siler ve aynı geri alma adımına koyar.

**Başarım teşhisi:** sürükleme karesi 430 ms çıktı; ölçüldü ve suçlunun güzergâh
OLMADIĞI görüldü — eski bezier sürümü de 408 ms veriyordu, maliyet
`planWireLabels`'ın kablo başına ~460 aday denemesiydi. Sürükleme sırasında
açgözlü yerleştirme atlanıyor: **16 ms/kare**.

### Çoklu seçimde vurgu (kullanıcı bildirdi)
`selectionNet` içinde `if (selections.length !== 1) return null;` vardı: Ctrl ile
ikinci kablo seçilir seçilmez vurgu TÜMDEN kapanıyordu — seçim büyüdükçe
kullanıcı DAHA AZ bilgi görüyordu. Kural artık her seçili öğenin katkısının
birleşimi; tekil davranış çoklu seçimin özel hâli.

**Ayrıca `highlightNets` varsayılanı AÇILDI.** Kod baştan doğruydu ama anahtarın
arkasında kapalı durduğu için hiç görülmüyordu; kullanıcı özelliğin
eklenmediğini sandı. Varsayılan olarak kapalı bir etkileşim, olmayan bir
etkileşimdir. Mevcut kullanıcılara ulaşması için tek seferlik taşıma yazıldı —
`def` değişikliği tek başına diskteki `false`'u ezemezdi.

### Menü birleştirme (`main.js`, `index.html`, `app.js`)
Electron'un işletim sistemi menüsü kaldırıldı, uygulama içi menü çubuğu kaldı.
Gerekçe Nextcloud: **tarayıcıda Electron menüsü yoktur**, oradaki komutlara web
sürümünde hiç ulaşılamaz. İki menüden yalnız biri geleceğe taşınabiliyor.

Pano kısayolları varsayılmadı, **ölçüldü**: gerçek pencerede tuş olayları
gönderilip iki kip karşılaştırıldı — Windows 11 + Electron 31'de menüyü tamamen
silmek panoyu kırmıyor. Yine de görünmez bir rol menüsü bırakıldı, ama gerekçesi
pano değil: **F11 / F12 / Ctrl+Q yalnızca menüden geliyor.**

Sekme çubuğu açılır **Sayfa** menüsüne dönüştü. Bedeli (tek tık → iki tık)
kapatmak için düğme etkin sayfanın adını taşıyor ve **Alt+1…0** kısayolları
eklendi. `Ctrl+rakam` kullanılmadı: Chrome/Edge onu kendi sekmeleri için
ayırıyor ve sayfa `preventDefault` edemiyor — web dağıtımında ölü kalırdı.

### Kanvas üstü konektör düzenleme
Seçili konektörde `−  N  +` pin sayacı, cinsiyet rozeti, ve **tek tıkla yerinde
düzenleme** (Ref Des, Ad/İşlev, pin sinyali). Çakışma "zaten SEÇİLİ olanın
metnine tek tık" kalıbıyla çözüldü — seçme, sürükleme, kablolama ve kement
davranışlarının hiçbiri kaybolmadı. Sürükleme eşiği mevcut `DRAG_THRESHOLD`
sabitinin kendisi; ikinci bir eşik uydurulmadı ki arada "ne taşıyan ne
düzenleyen" ölü bant kalmasın.

Pin noktası / pin metni isabet ayrımı **iki katlı**: geometri olarak bant noktaya
değmiyor, VE çizim sırasında nokta üstte kalıyor — geometri bir gün kayarsa bile
isabeti nokta kazanır ve "kablo çizilemiyor" kusuru doğmaz.

**Uyarı rozeti tıklanabilir oldu.** Kök sebep `pointerEvents='none'` idi ve
kasıtlıydı (rozet kutuya taşıyor); çözüm "none'ı kaldır" değil — rozet olay
alıyor ama altındaki eylemi çalmıyor, balon ancak fare 5 px kıpırdamadan
bırakılırsa açılıyor.

Sağ tık menüsüne ikon eklendi. Karşılığı olmayan satırlar **bilerek ikonsuz**:
yanlış ikon, ikonsuzluktan kötüdür — kullanıcı satırı okumadan ikona göre seçer.

### EHSİM stok numarası yerleşik kayıtlarda da düzenlenebilir
Yerleşik 86 kayıt dosyadan geldiği için hiç düzenlenemiyordu, ama stok numarası
tam da onlara yazılması gereken kuruma özgü veri. Ayrı bir üstyazım haritası
(`harness_stockno_v1`) eklendi; dosya değişmiyor. Depo bilerek ayrı: kullanıcı
kütüphanesiyle aynı yere konsaydı, kullanıcı kendi kayıtlarını temizlediğinde
yerleşiklere girdiği numaralar da silinirdi.

### Düzeltilen veri kaybı hatası
`HLibrary.applyToConnector`, kayıtta `fixedPinCount` varsa
`HSchema.resizeConnectorPins`'i DOĞRUDAN çağırıp veri kaybı kapısını atlıyordu:
25 pinli, kabloları çizilmiş bir konektöre 9 pinli kayıt uygulanınca **16 pin ve
o pinlere bağlı kablolar hiçbir şey sorulmadan siliniyordu.** Kaldırıldı —
saf veri katmanı kullanıcıya soru soramaz, soramayan bir katmanın veri silmesi
tam da bu kusurun tarifidir. Kanvas menüsü de tek kapıdan geçirildi.

### Kırılgan test fikstürleri
Bu sürümde **beş kez** aynı tür kusur çıktı: davranışı değil KOD YERLEŞİMİNİ
ölçen testler. `undefRows(state)` → `undefRows(state, lang)` olunca, `undefOf(r)`
→ `undefOf(r, lang)` olunca, `tr: 'Çizim Sembolü'` bir anahtara dönünce, iki dize
arasındaki karakter mesafesi değişince kırıldılar — hiçbirinde davranış
bozulmamıştı. Hepsi argüman listesine değil çağrının YERİNE bakacak hâle
getirildi.

Ayrıca `viewsearch-test.js`'te "çoklu seçimde vurgu AÇILMAZ" testi vardı: kusuru
doğru davranış sayıp bekçiliyordu. Silinmedi, tersine çevrildi.

### Testler
Yeni: `i18n-test` (71), `i18n-diagram-test` (23), `wireroute-test` (51),
`menubridge-test` (36). Genişletilen: `viewsearch` 107 → 112,
`canvasedit` 58 → 95, `connectorfit` 60 → 100, `library` 34 → 71.
Toplam **43 paket, hepsi geçiyor**.

---

## [2.14.0] - 2026-08-21 — Kütüphane genişletmesi, kanvas üstü konektör düzenleme, tanımsız parça işaretlemesi

Yedi iş kolu paralel yürütüldü; dosya sahipliği önceden ayrıldı.

Bu sürümün teması **kütüphanenin büyümesi** ve **konektörün kanvas üzerinden
düzenlenebilmesi**. Ama asıl karakteri, NELERİN EKLENMEDİĞİ: her iş kolu
"emin olmadığın sayısal değeri yazma, uydurma parça numarası üretme" kuralına
bağlandı ve "ekleyemediklerim" listesi çoğu zaman "eklediklerim"den değerli
çıktı.

### Kütüphane büyümesi

| | Önce | Sonra |
|---|---|---|
| Konektör | 49 | **78** |
| Terminal | 1 | **15** |
| Kablo katalogu | 21 | **46** |
| Tel tipi | 17 | **41** |
| Kavite düzeni | 40 | **53** |
| Backshell | 0 | **13** |
| Sembol | 38 | **49** (+ 13 backshell, 6 buşon) |
| Yüz düzeni | 15 | **18** |

Konektörler: D38999 Seri I priz / II / IV, MIL-DTL-5015 MS3100/3101/3102/3108,
26482 Seri 1, 83723 Seri III, Souriau 8STA, D-Sub, Micro-D, Nano-D, LEMO B
push-pull, Deutsch DTM/DTP, Molex Mini-Fit Jr., JST XH/PH/VH.
Teller: MIL-W-16878/4 ve /5, RG-58/59/180/401, MIL-STD-1553B twinax, ARINC 429,
AFDX quadrax, DIN 47100 renk sıralı kontrol kabloları, M27500 türevleri (10 damara
kadar). Terminaller: MS25036 / MS20659 halka uçlar, MIL-T-7928 ek manşonu,
MIL-S-83519 lehimli manşon, DIN 46228 yüksükler, Faston 6,3/4,8/2,8 mm.

**`ehsimStockNo` kütüphaneye eklendi.** Alan adı bilerek `meta.ehsimPartNumber`
DEĞİL: o proje/antet düzeyidir. Parça düzeyindeki `ehsimStockNo` zaten
konektörde, buşonda, backshell'de vardı ve `core/derive.js` onu BOM'a yazıyordu.
Aynı adı kullanmak `applyToConnector`'ın değeri doğrudan taşımasını sağlıyor:
stok numarası kütüphaneye BİR KEZ girilir, her projenin malzeme listesinde çıkar.
Yerleşik kayıtlarda hepsi `null` — EHSİM iç numaraları bilinmiyor, uydurulmadı.

### Eklenmeyenler ve gerekçeleri — bu liste kasıtlıdır
- **Kontak tablosuna SIFIR yeni boyut.** `20HD`/`12HD` doğrulanamadı: M39029'un
  boyut listesi #0/#4/#6/#8/#10/#12/#16/#20/#22/#22D/#22M'dir ve HD diye bir
  boyut yoktur — o ailelerde yüksek yoğunluk daha sık kavite düzeninden gelir.
  `#22M` ve `#10` gerçek ama akım/alet satırları doğrulanamadı; `CONTACTS`'a
  değil ayrı bir `PENDING_SIZES` listesine kondular, çünkü `CONTACTS`'taki her
  kayıt denetçinin açılır listesinde çıkar ve akımsız bir seçilebilir boyut
  tezgâha yarım kıvırma satırı verirdi.
- **MIL-STD-1560 / 5015 / 26482 kavite düzenlerine hiç girilmedi.** Cazip ama
  yanlış olan akıl yürütme dosyaya yazıldı: düzen kodunun ikinci parçası kavite
  sayısı SANILIYOR, oysa sıra numarasıdır — `15-35` düzeninde 35 değil **37**
  kavite vardır.
- **12 damarlı kablo eklenmedi.** Sebep çap değil RENK: MIL-STD-681'in düz
  renkleri on tanedir, 11. damardan sonra şeritli kombinasyonlara geçilir ve
  hangisinin kaçıncı damara düştüğü doğrulanamadı. Rastgele şerit uydurmak
  tezgâhta yanlış tele kontak kıvırtır.
- **M85049 slash sayfaları** (`/1 /2 /5 /49 /82 /88 /128`), **M22759 slash'ları**
  (`/33 /34 /41 /43 /44 /86 /87 /92`), **ARINC 600 / EN 4165**, **backshell kabuk
  boyutu uyum tablosu** — hiçbiri doğrulanamadı.

### Kanvas üstü konektör düzenleme (`core/connectorfit.js` — yeni, `ui/diagram.js`)
Seçili konektörün üstünde `−  N  +` sayacı; cinsiyet rozeti tek tıkla döner;
Ref Des ve pin sinyali çift tıkla YERİNDE düzenlenir (Enter onaylar, Esc iptal,
Tab sonraki pine geçer). Seçim çerçevesi cinsiyete göre renklenir.

Çift tık tarayıcının `dblclick` olayına **bağlanmadı**: kanvas her seçimde varlık
katmanını baştan çiziyor, ilk tıklamanın hedefi kopuyor ve olay ya hiç doğmuyor
ya ortak ataya düşüyor. Mantıksal hedefe göre 450 ms'lik kendi sayacı var.

**Kütüphane menüsü pin sayısına göre sıralanıyor**: Uyan Kayıtlar → Aile
Destekliyor → Pin Sayısı Bilinmeyen → Farklı Pin Sayılı. Hiçbir kayıt
filtrelenmiyor; güvenlik ağı girdi listesiyle karşılaştırıp eksikleri
"bilinmeyen" grubuna alıyor.

**`unknown` ile `mismatch` bilerek ayrıldı.** `mismatch` yalnızca kayıt AÇIKÇA
konuştuğunda (`fixedPinCount` tutmuyor ya da bilinen aralığın dışı); `unknown`
= kayıt hiçbir şey söylemedi. Bilinmeyen rozeti kesik çizgili gri, uyarı rengi
YOK — eksik veriden olumsuz karar çıkarılmaz (`data/inserts.js` ve
`contacts.js isCompatible` ile aynı çizgi).

**Bağ yalnızca `mismatch`'te kopar.** "Uymuyorsa kopar" kuralı, pin sayısı
bilgisi olmayan her kullanıcı kaydını ilk pin dokunuşunda koparırdı.

### Pin sayısı değişince kütüphane bağının kopması
Kullanıcı kararı: *"bambaşka bir ürüne döndü o."* Temizlenenler: `libraryId`,
`partNumber`, `ehsimStockNo`, `shell.size`, düzen kodu. Korunanlar: `refDes`,
ad, konum, pin etiketleri, sinyal adları, bağlı kablolar.
`shell.style`, `insertFamily` ve `massG` **koşullu**: yalnız değer hâlâ
kaydınkine eşitse temizlenir — kullanıcı üstüne yazmışsa o onun işidir.
Bayat parça numarası tutmak silmekten tehlikelidir: `core/derive.js` onu BOM'a
yazar ve oradan sipariş edilir.

`massG` temizliğinde ince nokta: kütlenin "boş"u `''` değil **`null`** —
`core/mass.js` null'ı "bilinmiyor" sayıp `0`'dan (ağırlıksız parça) ayırıyor.
Temizlenecek her alan artık kendi boş değerini söylüyor.

**Veri kaybına iki kapı.** Denetçi onay soruyor, ama `HSchema.setPinCount` kendi
kapısını yine kuruyor: kablolu pin silinecekse ve niyet açıkça belirtilmemişse
hiçbir şey değişmiyor. Koruma `HConnectorFit`'in varlığına bağlı değil.

### Tanımsız parça işaretlemesi (`core/drc.js`, `core/derive.js`, `ui/bom.js`)
İki yeni kural, yeni `library` kategorisi: `library-link-missing` ve
`part-number-missing`, ikisi de **`warning`**.

`error` değil, çünkü PDF kapısı `error`'ı engel sayıyor — kurallar error olsaydı
parça seçimi yapılmamış her yarım tasarım hiç PDF üretemezdi. Bu, kural tanımına
bakarak değil `HExportGate.check` çağrılarak testte kanıtlandı.
`info` de değil: bu kod tabanında `info` "doğru ama zararsız" durumlar içindir;
tanımsız parça zararsız değildir, BOM satırı tedariğe boş gider. Ayrıca kütüphane
bağı yokken kavite/insert boyutu denetimi SESSİZCE ÇALIŞMIYOR — denetimin bir
kısmının koşmadığı bilgisi görünür olmalı.

İki eksik karıştırılmadı: elle P/N yazıp kütüphaneye eklememek meşrudur.

BOM'da satır rozetli, üstte "N kalem TANIMSIZ" sayacı, CSV'de ayrı sütun + özet
blok — ekrandaki rozet Excel'e gitmiyor (kütle uyarısı ve Cirris BETA ile aynı
gerekçe).

### Düzeltilen kusurlar
- `multiOd` içindeki `Math.sqrt(n/0.80)` **doluluk faktörü tahmini** söküldü:
  gerçek `CORE_RATIO` tablo değeriyle aynı `'hesaplanan'` etiketiyle dönüyordu,
  yani çağıran taraf teoremi tahminden ayıramıyordu. Kesin oran yoksa artık `null`.
- 8+ damarlı M27500 tel tablosunda tanınmıyordu; `core/mass.js` onun kütlesini
  **tek damarlı montaj telinin gramıyla**, üstelik "varsayıldı" etiketiyle
  raporlayacaktı. Tipler tabloya `massFromTable` ile kondu, cevap "bilinmiyor".
- `self-locking` backshell sembolü düz backshell ile **tıpatıp aynı** çizimi
  veriyordu — yaylı kilit bileziği eklendi.
- `symbolMeta()` bilinmeyen sembolü sessizce dairesel fişe düşürdüğü için
  backshell satırlarında yanlış şekil çiziliyordu; ayrı `backshellMeta()` eklendi.
- Terminal kayıtlarında `symbol` alanı okunuyordu ama onu dolduran hiçbir giriş
  yoktu — yeni terminal sembolleri erişilemeyen ölü çizim olarak kalacaktı.
- `HContacts.isCompatible()` AWG aralığı bilinmeyen kayıtta `false` döndürüyordu,
  yani "bilmiyorum"u "uyumsuz" diye raporluyordu; artık `null`.
- Denetçi ipucusu akımı düz birleştiriyordu; ilk `currentA: null` boyutta ekranda
  **"null A"** yazacaktı — uydurma değerden beter, çünkü hata gibi değil veri
  gibi görünür.
- `HSchema.TERMINAL_TYPES`'a `shield-term` (Ekran Sonlandırıcı, MIL-S-83519)
  eklendi: ekran sonlandırma askeri demette ayrı bir imalat adımıdır, ek (splice)
  ile aynı gösterilmesi yanlış işçilik demekti.

### Kırılgan test fikstürleri düzeltildi
Üç test kütüphanenin o günkü BÜYÜKLÜĞÜNÜ donduruyordu ve büyümeyi imkânsız
kılıyordu (`byCategory('mil').length === 9`, `search('M27500').length === 6`,
`terminalsForType('ring').length === 0`). Alt sınır / işlev sınamasına çevrildi:
testin işi kaydı KORUMAKTIR, büyümeyi yasaklamak değil.
`library-test.js`'te iki dize arasındaki **karakter mesafesini** ölçen bir sınama
vardı — davranışı değil kod yerleşimini test ediyordu, araya satır girince
kırıldı; gerçek koşula bağlandı.

### Testler
Yeni 8 paket: `libdata-connectors` (39), `libdata-contacts` (51),
`libdata-cables` (41), `libdata-inserts` (33), `libdata-backshells` (37),
`connectorfit` (60), `canvasedit` (58), `undefpart` (39).
Toplam **41 paket, 1500+ doğrulama, hepsi geçiyor.**

---

## [2.13.0] - 2026-08-21 — PDF ve Cirris kapıları, şema etkileşimleri, menü çubuğu, kütüphane yöneticisi, ağırlık, otomatik kayıt, revizyon farkı

Altı iş kolu paralel yürütüldü; dosya sahipliği önceden ayrıldı, çakışma olmadı.

Sürümün iki ana teması var. Birincisi **üç yetim modülün bağlanması**: `HMass`,
`HPinPropagate` ve `HDiffProject` tam yazılmış, testli ve `index.html`'de yüklü
hâlde duruyordu ama hiçbir arayüz onları çağırmıyordu. Böyle bir kopukluk ne
testten ne konsoldan belli olur — her şey "geçer", ekranda hiçbir şey yoktur.
Üçü de bağlandı ve her birine kopukluğun tekrarını yakalayan bekçi test yazıldı.

İkincisi **çıktıların önüne denetim kapısı konması**: kritik kural ihlali içeren
ya da kimliği eksik bir belge artık üretilmiyor (PDF ve Cirris için ayrı ayrı,
gerekçeleri farklı).

### Ağırlık — yetim modül bağlandı (`ui/bom.js`)
`core/mass.js` v2.12.0'da tam yazılmış, testli ve `index.html`'de yüklüydü ama
**hiçbir arayüz onu çağırmıyordu**. Malzeme Listesi sekmesine kütle bölümü eklendi:
kategori dökümü, bilinmeyen kalemler listesi, demet parçası çapları, önerilen
kılıf ölçüsü.

Modülün "veri uydurmama" duruşu arayüzde de korundu: ekranda **"Bilinen kütle"**
yazıyor, "Toplam ağırlık" yazmıyor, ve hesaba girmeyen kalem sayısı göze çarpar
biçimde gösteriliyor. Test bunu bekçiliyor — uyarı metni sabit değil, bütün
kütleler girilince kalkıyor.

`HMass.wireMassBreakdown` **bilerek kullanılmadı**: parça numarası çözülemeyen
kabloyu sessizce varsayılan tipe düşürüyor ve `assumed` bayrağı döndürmüyor
(`mass.js:151`). Kullanılsaydı varsayım "bilinen" gibi raporlanacaktı — modülün
duruşunu tam da orada bozardı. İletken/yalıtım ayrımı istenirse önce o bayrak
eklenmelidir.

### Kütle verisi girilebilir oldu (`ui/inspector.js`, `data/library.js`)
`massG` alanı şemada vardı ama **hiçbir arayüzde girilemiyordu** — panel açılsa
bile sonsuza kadar "bilinmiyor" diyecekti. Konektör, terminal, demet noktası,
eleman ve ayrıca buşon/backshell panellerine kütle alanı eklendi.

**Boş = null, 0 değil.** Sıfır yazmak "kütlesi sıfır" demektir ve toplamı sessizce
yanlışlar; boş "bilinmiyor" demektir ve sayaca girer. Negatif reddediliyor.

Kütle kütüphane kaydından da taşınıyor (`applyToConnector`): konektör ağırlığı
parça numarasının özelliğidir, her projede elle girilmesi saçmadır. Kayıtta kütle
yoksa konektördeki değer **silinmiyor** — elle girilmiş olabilir.

### Blok şema: pin adı yayma (`core/pinpropagate.js` — yeni)
Pine sağ tık → **"Aynı Adı Yay"**. Ad, pinin bağlı olduğu ELEKTRİKSEL NET üzerinden
yayılır; aynı net aynı sinyaldir, bu her zaman doğrudur.

Reddedilen alternatifler ve nedenleri modül başlığında: fiziksel kavite eşlemesi
(J1↔P1) — mate ilişkisi projede modellenmemiş; `ui/diagram.js`'teki `buildNets` —
**sinyal ADI üzerinden de birleştiriyor, ad yaymak için ada bakan net kullanmak
kendi kuyruğunu ısırırdı**; tek adımlık komşu-uç yayma — splice'ı geçemezdi.

Mantıksız sonuç üretmeme kuralları: boş ad yayılmaz; aynı ad tekrar yazılmaz;
farklı dolu ad **çakışmadır** ve onaysız ezilmez; karşılaştırma birebirdir (harf
farkı = çakışma); gövde (SH) pini ne kaynak ne hedeftir.

**Dallanma noktası geçilmez.** `core/drc.js` dallanmayı bilerek elektriksel
birleşme saymıyor ("farklı devrelerin kabloları aynı noktada sonlanabilir");
DRC'nin net tanımına uyuldu. Ek/terminal/şase geçilir. Durulan nokta menüde
yazılı: `"… · BP1 dallanmasında durdu"`.

### Blok şema: seçim vurgusu (`ui/diagram.js`, `styles/app.css`)
- **Konektör seçimi → "yalnız kutu" kipi.** Kablolar dahil her şey söner, seçilen
  konektör tek başına parlak kalır. v2.12.0'da konektör seçimi bilerek kapsam
  dışıydı (gerekçe: "onlarca nete dokunur, tüm şemayı boyar") — o gerekçe
  netleri vurgulamaya yönelikti ve bu kapsamda düşer, çünkü artık vurgulanan bir
  küme değil tek nesne var. Cevaplanan soru değişti: "nereye gidiyor" değil, "nerede".
  Yorum silinmedi, güncellendi.
- **Kablo/terminal/nokta seçimi → net vurgusu** (v2.9.0'dan beri var) artık
  VARLIK KUTULARINI da söndürüyor (`.ent-dim`, `opacity: 0.22`): yalnız kablolar
  soluklaşınca vurgulanan hat ilgisiz konektörlerin arasında kayboluyordu. Nete
  dokunan kutu tam parlaklıkta kalır — kablonun gittiği konektörler görünür.
- Eleman (component) bilerek "yalnız kutu" kipine alınmadı: iki bacaklı bir diyot
  hat ÜSTÜNDE durur, tek başına parlatmak hattı gizlerdi.
- Kabloya sağ tık → **"Netteki Kabloları Seç"**.

### Sağ tık menüsü — iki gerçek kusur düzeltildi (`ui/diagram.js`)
Kullanıcı konektörde "Çoğalt"/"Sil" bulamadığını bildirdi. Menü içeriği eksik
değildi; **menü hiç açılmıyordu.**

- Sağ tuş aynı zamanda kaydırma tuşu. `panMoved` bayrağını sıfırlayan TEK yer
  kanvasın `contextmenu` dinleyicisiydi. Kaydırma kanvas DIŞINDA bittiğinde (fare
  denetçi paneline / alt çubuğa taştıysa) o olay kanvasa hiç ulaşmıyor, bayrak
  açık kalıyor ve **bir sonraki yerinde sağ tık sessizce yutuluyordu.** Bayrak
  yerine zaman damgası (`panEndedAt`, 350 ms) — kendi kendini iyileştirir.
- `onPortClick` tuş denetimi yapmıyordu: pine sağ tıklamak görünmeyen bir kablo
  çizimi başlatıyor, menü kapandıktan sonra asılı kalan uç bir sonraki sol tıkta
  istenmeyen kablo üretiyordu.

### Üst çubuk menü çubuğu oldu (`index.html`, `app.js`, `styles/shell.css` — yeni)
Dosya / Düzen / Görünüm / Kütüphane / Yardım. Mevcut `.dropdown` deseni kullanıldı,
yeni mekanizma icat edilmedi; komutlar `SHORTCUTS` ve `initMenuBridge()`'ten
beslendi, Electron menüsüyle örtüşüyor. Klavye gezinmesi: ↓/↑ satır, ←/→ menü,
Enter seç, Esc kapat.

**PDF Dışa Aktar, Antet ve Tema üst çubukta KALDI.** PDF birincil eylem; Antet ise
PDF kapısının zorunlu alanlarını dolduran ikinci yarısı — birini görünür bırakıp
ötekini menüye gömmek, kullanıcıyı engelle karşılaştıktan sonra menü aramaya
iterdi. Tema düğmesi durum gösterir (güneş/ay), menü satırı bunu yapamaz.

### Kütüphane yöneticisi (`ui/library.js` — yeni)
Eski tek-kategorili konektör modalı kaldırıldı, yerine sekmeli yönetici: Konektörler
(49) · Terminaller (1) · Kablolar (21) · Kontaklar/Pinler (8) · Backshell/Buşon (0)
· Insert Düzenleri (40) · Tel Şartnamesi (17) · Kıvırma Değerleri (13). Her sekmede
arama, Yerleşik/Kullanıcı rozeti, detay dökümü, kullanıcı kaydını silme.

**Üç sekme salt okunur** (insert düzenleri, tel şartnamesi, kıvırma değerleri):
bunlar parça kataloğu değil, hesap modüllerinin (drc, mass, cutlength) doğrudan
okuduğu standart tablolarıdır. Kullanıcı satırı hiçbir hesaba girmez ve "bu değer
şartnameden mi?" sorusunu cevapsız bırakır. Ekleme yerine gerekçe gösteriliyor.

**Backshell tip listesi katalog diye gösterilmedi.** `HSchema.BACKSHELL_TYPES`
çizim tipidir; üretici, P/N, kabuk boyutu, kütle yoktur. Sekme boşken bunu yazıyor.

Denetçide **"Bu Konektörü Kütüphaneye Ekle"** — `libraryId` yoksa düğme, varsa
hangi kayıttan geldiği + "Kütüphanede Göster". `applyToConnector` çağrılmıyor
(pin etiketlerini ezerdi).

### Testler
Yeni: `pinprop-test.js` (27), `library-test.js` (34), `massui-test.js` (21).
`viewsearch-test.js` konektör vurgusu testi tersine çevrildi (silinmedi) ve
ayırt edici bir sınama eklendi: **kablosuz konektör de vurgu açar** — vurgu
netten değil kutudan geldiği için. Toplam 29 paket, hepsi geçiyor.

### Cirris BETA işaretlemesi ve dışa aktarma kapısı
Cirris çıktısı doğrulanmamıştır ve üretim testinde kullanılmamalıdır. İşaret
**üç yerde**: sekme rozeti, panel afişi ve **CSV dosyasının içinde**. Üçüncüsü
şart, çünkü ekrandaki afiş dosya USB'ye kopyalanınca kullanıcıyla gelmiyor.
Uyarı ayrıca dosya ADINDA (`..._Cirris_BETA_DOGRULANMAMIS.csv`) — dosya adı,
dosya hiç açılmadan görünen tek alandır.

Biçim araştırıldı, tahmin edilmedi: dosya bir cihaz girdi dosyası değil, Türkçe
Excel için insan raporudur ve `toCsv` zaten `#` ile başlayan satırlar yazıyordu.

**Kapı** (`core/exportgate.js` → `checkCirris`). BETA CAYDIRIR, kapı ENGELLER;
ikisi farklı işlerdir. Cirris çıktısı PDF'ten risklidir: PDF'i insan okur ve
şüphelenir, Cirris dosyasını MAKİNE okur ve uygular — hatalı netlist'ten üretilen
test programı hatalı kablajı "GEÇTİ" diye onaylayabilir.

İki kapı arasındaki bilinçli farklar:
- **`net-single-access-point` Cirris'te ENGEL, PDF'te uyarı.** Tek erişim noktası
  olan net çizimde sorun değil, ölçümde ÖLÇÜLEMEZ. `CIRRIS_ESCALATED` içinde tek
  yerde tutuluyor.
- **Cirris yalnız Dok. No + Revizyon istiyor**, PDF'in dokuz zorunlu alanını
  değil. Cirris çıktısı çizim değil makine dosyasıdır; Ölçek/Gizlilik/Çizen
  gerekçeleri oraya geçmez. Ama izlenebilirlik şart: hangi çizimin hangi
  revizyonuna ait olduğunu söylemeyen test programı arşivde işe yaramaz.

Sıra: **kapı → BETA onayı → dosya.** Bozuk bir tasarım için "beta olduğunu kabul
ediyorum" sorusu sormanın anlamı yok. `groupByRule` ortaklaştırıldı — iki kapı
aynı hatayı aynı sayıda satırla göstersin.

### Otomatik kayıt ve kurtarma (`core/autosave.js` — yeni)
- **Kullanıcının dosyasının üzerine ASLA yazılmaz.** Kurtarma ayrı konuma gider:
  Electron'da `userData/recovery/`, tarayıcıda IndexedDB. "Kaydetmedim ki" diyen
  kullanıcının dosyasını sessizce değiştirmek, korumayı zarara çevirir.
- Electron'da önce `.tmp`'ye yazılıp `rename` ile taşınıyor — kesintide yarım
  kayıt kalmaz.
- **localStorage bilerek kullanılmadı**: o kota `data/library.js`'in kullanıcı
  kütüphanesiyle paylaşılıyor; megabaytlık proje oraya konsaydı kütüphane
  yazılamaz hale gelirdi.
- Zamanlama: 5 sn debounce + 2 dk aralık. Kaydedince, temiz kapanışta ve
  kurtarma kararından sonra kayıt siliniyor — kalsaydı her açılışta yanlış alarm
  verir, kullanıcı uyarıyı ciddiye almayı bırakırdı.
- Açılışta SORULUR, sessizce yüklenmez: proje adı, zaman ve öğe sayısıyla.
  Alt barda son otomatik kayıt zamanı görünüyor — görünmeyen koruma güven vermez.
- Aralık ayarlanabilir YAPILMADI, tek kurtarma noktası tutuluyor: her ayar bir
  destek sorusudur ve kurtarma anında "hangisini seçeyim" en istenmeyen sorudur.

### Son açılan projeler
Dosya menüsünde, en fazla 10. Silinmiş/taşınmış dosya çökertmiyor, listeden
düşüyor. **Tarayıcı kipinde liste hiç tutulmuyor** ve yerine "tarayıcı bir dosya
yolunu yeniden açamaz" açıklaması gösteriliyor — tıklandığında hiçbir şey
yapmayan sahte satırlar göstermektense.

### Revizyon farkı arayüzü (`ui/diffui.js` — yeni)
`HDiffProject` üçüncü yetim modüldü (v2.12.0'da yazılmış, testli, hiç
çağrılmamış). Dosya menüsünde **Revizyon Karşılaştır…**, "Aç…"ın hemen altında:
diskten ikinci bir proje dosyası okur, ama açmak için değil karşılaştırmak için.

- **Dosya önce elenir, sonra `migrate()`'e girer.** `HMigrate.migrate()` tanımadığı
  nesneye boş proje döndürüyor; rastgele bir JSON doğrudan verilseydi "boş proje"
  sayılır ve ekranda **"her şey silinmiş"** diye tamamen yanlış devasa bir liste
  çıkardı.
- **Yön ekranda yazılı** (`ESKİ: … → YENİ: …`) ve "Yönü Çevir" düğmesi var. Fark
  listesinde yönü karıştırmak eklenenle sileneni ters okumak demektir.
- Üretim odaklı gösterim: açılacak konektör + kavite listesi, yeniden kıvrılacak
  kontak tablosu, yalnız-belge değişiklikleri ayrı. Fiziksel alanlar "tezgâh"
  rozetiyle — tezgâhta iş değiştiren fark ile antet düzeltmesi eşit görünmemeli.
- Açık projeyi DEĞİŞTİRMEZ; `app.js openProject()` bilerek çağrılmıyor.
- Bilinen eksik ekranda yazılı: revizyon geçmişi ÇİZELGESİNİN satırları
  karşılaştırmaya girmiyor (antetteki `revision` alanı giriyor). Uydurulmadı.

### Kütle: uydurma pay çıkarıldı (`core/mass.js`)
`wireMassBreakdown` parça numarası çözülemeyen kabloyu sessizce `DEFAULT_TYPE`'a
düşürüp `assumed` bayrağı DÖNDÜRMÜYORDU — fonksiyon kullanılamaz durumdaydı ve
sebebini bilmeyen biri sessizce yanlış rapor üretecekti. Bayrak eklendi.

Ardından daha derin bir kusur çıktı: `DEFAULT_TYPE` (`M22759/16`) tek damarlı
montaj telidir. RG-316 örgü ekran + dielektrik + kılıf taşır; kütlesi bambaşkadır.
`data/wirespec.js` zaten *"BİRİM AĞIRLIK BİLİNMİYOR → uydurulmadı"* diye yazmışken
kod başka bir telin değerini koyup üstüne "varsayıldı" etiketi yapıştırıyordu.

Yeni üç durumlu `massLookup`:
- **`'değer'`** — katalog gram verdi
- **`'bilinmiyor'`** — katalog tipi TANIYOR ama ağırlığını bilmiyor → varsayıma
  DÜŞÜLMEZ, `known:false, assumed:false`
- **`'yok'`** — katalog hiçbir şey döndüremedi → `DEFAULT_TYPE`, `assumed:true`

Ayrım yalnız KÜTLE yolundadır: koaksiyelin `fixedOdMm` çapı gerçek veridir,
`wireOd` hiç değişmedi ve demet çapı hesabı etkilenmedi (testi var).

Demo projede: bilinen kütle 30,82 g → **29,64 g**, bilinmeyen kalem 23 → **24**,
varsayılan tiple hesaplanan kablo 1 → **0**. Sayı küçüldü çünkü 1,18 g uydurma
pay çıktı.

### CSV: Türkçe Excel ondalık ayracı (`ui/bom.js`)
Dosya zaten UTF-8 BOM + `;` ayracı + CRLF ile yazılıyordu — Türkçe/Avrupa Excel
sözleşmesi. Ama ondalıklar noktaydı: Türkçe yereldeki Excel `30.82`yi sayı değil
METİN okur, hücre sola yaslanır, toplam alınamaz. Sözleşme yarım bırakılmıştı.

Sessiz bir kusur: kimse hata görmez, yalnız toplamlar tutmaz. Çevrim YALNIZCA
gerçek sayılara (`typeof 'number'`) uygulanıyor — `MIL-DTL-17/113` gibi metin
değerlerdeki noktalara dokunulmuyor. **Cirris CSV'si bu yoldan geçmez ve
geçmemelidir**: onu makine okur.

Ayrıca kütle dökümü CSV'ye eklendi (`# KÜTLE / AĞIRLIK`), kesim listesi desenine
uygun. Uyarı satırları dosyanın İÇİNDE: sayı Excel'e gidince ekrandaki
"KESİN AĞIRLIK DEĞİLDİR" uyarısı onunla gelmiyor, ve sayıyı bağlamından koparmak
verinin kendisini yanlışlamaktır.

### Testler
Yeni: `cirrisbeta-test.js` (53), `autosave-test.js` (77), `diffui-test.js` (31).
Genişletilen: `exportgate-test.js` 36 → 64, `cavity-mass-test.js` 61 → 73,
`massui-test.js` 21 → 32. Toplam **33 paket, hepsi geçiyor**.

### Belge
`WEB-DAGITIM.md` (yeni) — iç ağda web tabanlı dağıtım ve Nextcloud entegrasyonu
yol haritası. Uygulama zaten tarayıcıda çalışıyor; kritik bulgu, çapraz kaynaklı
iframe içinde `showSaveFilePicker`'ın engelli olması — yani Nextcloud'a gömmenin
en doğal yolu (External Sites + iframe), istenen "yerel klasöre kaydet"
özelliğini kırıyor. Çözüm: düğme yeni sekmede açsın ve uygulama Nextcloud ile
aynı kaynaktan sunulsun. `showSaveFilePicker` ayrıca HTTPS şartı arıyor.

### PDF dışa aktarma kapısı (`core/exportgate.js` — yeni)
Kritik kural ihlali veya eksik antet varken **PDF üretilmiyor**. Kapı belge
üretiminden ÖNCE çalışıyor: engel varsa `HPdf.buildPdfHtml()` hiç çağrılmıyor,
tarayıcı önizlemesi de açılmıyor — yarım üretilmiş belgenin ekranda görünmesi
bile paylaşılmasına yeter.

**Ekranda serbestlik, belgede sıkılık.** Kapı tasarımı hiçbir yerde
kısıtlamıyor; yalnız çıkışta duruyor. Sebebi asimetri: ekrandaki hata
düzeltilir, PDF'teki hata imzalanır ve imal edilir — PDF'in üstünde "bu
tasarımda 3 hata var" yazmaz.

**Engeller** (düzeltilmeden PDF yok, atlama yolu yok):
- Kural denetimindeki **her `error` seviyesi bulgu**. Kural başına tek satır
  gösteriliyor, bulgu başına değil — 400 kabloluk projede aynı hata yüzlerce
  kez çıkıp kipi okunamaz hale getiriyordu.
- **Dokuz zorunlu antet alanı**: Tanım, Parça No, Dok. No, Rev.No, Tarih,
  Syf. Boyutu, Ölçek, Gizlilik Derecesi, Çizen. Ölçüt "antette bastığı hücre
  boş kalıyor mu" — boş kalıyorsa belge o bilgiyi taşımıyor demektir.
- **Yer tutucu numaralar** (`999-99-9999-99`, `999-99-9999-99WW`). Boş alandan
  daha tehlikeli: boş hücre "doldurulmamış" diye okunur, yer tutucu ise gerçek
  numara gibi okunur ve öyle imal edilir. Şemanın `ehsimPartNumber` için zaten
  benimsediği "yer tutucu uydurulmaz" duruşu artık diğer iki numaraya da
  uygulanıyor.
- **Boş proje** ve **okunamayan proje verisi**.

**Uyarılar** (listeleniyor, "Yine de Oluştur" ile geçiliyor): onay bloğu adları,
CAGE kodu, EHSİM P/N, platform, uzunluk toleransı, DRC uyarıları, proje adının
varsayılanda kalması, antetteki revizyonun revizyon geçmişinde bulunmaması.

**Onay bloğu bilerek engel DEĞİL.** Grup Lideri / Konfigürasyon / Kalite / Proje
Yöneticisi adları gözden geçirme sırasında dolar, gözden geçirme ise bu PDF'in
kendisiyle yapılır — engel yapılsaydı imza alınacak belge hiç üretilemezdi.
"Çizen" engeldir: belgeyi kimin ürettiği üretim anında bellidir ve sahipsiz
çizim dolaşıma girmemelidir.

**Hata durumunda kapalı kalır (fail closed).** `core/exportgate.js` yüklenmemişse,
`HDrc` yoksa ya da denetim çökerse PDF üretilmiyor. Bilinmeyen durumda belgeyi
salıvermek, kapıyı hiç koymamakla aynı şey.

### Arayüz (`app.js`, `styles/app.css`, `styles/theme.css`)
- Kapı kipi DRC panelinin görsel diliyle aynı (`drc-*` sınıfları). Engelli
  durumda **"Oluştur" düğmesi yok** — çıkış yolu düzeltmek.
- Her bulguda hedefe atlama: **Antette düzelt** antet kipini açıp ilgili kutuya
  odaklanıp kutuyu kısa süre işaretliyor (`.field-flash`); **Denetime git**
  Kural Denetimi sekmesine geçiyor.
- `exportPdf()` ikiye ayrıldı: kapı denetimi + `buildAndSendPdf()`. Üretim tek
  yerden çağrılıyor, test bunu bekçiliyor.
- Yeni: `--danger-soft` teması, `.btn-secondary` (onay yeşilini yalnız ilerleten
  düğme taşısın diye), `.gate-lead`, `.field-flash`.

### Testler (`tests/exportgate-test.js` — yeni, 36 test)
Zorunlu alan listesi tek tek geziliyor; onay bloğunun engele kaymadığı ayrıca
doğrulanıyor (sessiz kayma üretim sürecini değiştirir). Ayrıca: denetim yoksa /
çökerse kapının kapalı kaldığı, `check()`'in durumu değiştirmediği, antet odak
kimliklerinin `index.html`'de gerçekten bulunduğu, `buildPdfHtml`'in tek yerden
çağrıldığı ve betik yükleme sırası.

---

## [2.12.0] - 2026-08-21 — Kesim uzunluğu, segment modeli, formboard, kavite/kütle, Cirris adaptör haritası, revizyon farkı ve kablo etiketi anahtarları

Kullanıcının "kablaj tasarlasan / test etsen neyi eklerdin" sorusuna verilen sekiz
maddelik listenin tamamı bu sürümde. Altı iş kolu paralel yürütüldü; dosya
sahipliği önceden ayrıldığı için çakışma olmadı.

**Dört iş kolu test aşamasında yarıda kaldı.** Kaynak işleri tamamdı;
devralınıp bitirildi (aşağıda "Yarım kalan test aşaması" başlığı).

### Blok şema: kablo etiketi anahtarları (`ui/diagram.js`)
- **Kablo Adlarını Göster** (**A**) ve **Kablo Numaralarını Göster** (**B**) — ikisi de
  kapatılabilir, varsayılan açık.
- Kırmızı numara **süs değil, atıf**: aynı sayı blok şema balonunda, wiring
  diagram balonunda ve PDF'teki Bağlantı Listesi'nin `#` sütununda geçiyor.
  Üstelik PDF'in blok şema yaprağı canlı kanvastan kopyalanıyor; varsayılanı
  kapatmak, numarasız bir çizimle numaralı bir listeyi aynı belgede basmak
  olurdu. Bu yüzden varsayılan açık, kapatma tek tuş.
- Ad kapalı + ölçü açıkken ölçü satırı adın **yerine** kutunun içine yükselir;
  ikisi de kapalıysa kutu ve kılavuz çizgisi hiç çizilmez. Kapalı anahtar
  **yer de ayırmaz** (yoksa şema sebepsiz seyrek kalırdı).
- **Netleri Vurgula** çubuktan indirildi (panelde ve **N** tuşunda duruyor) ve
  işlevsel hâle getirildi: vurgu yalnız fareyle çalıştığı için fare kablodan
  ayrılınca kayboluyordu; artık bir kablo/terminal/demet noktası seçmek neti
  **kalıcı** vurguluyor. Konektör seçimi kapsam dışı — bir konektör onlarca nete
  dokunur, tüm şemayı boyardı.
- Yer açmak için `Eleman ID'leri` de çubuktan indirildi (panelde, **I** tuşunda).

### Uzunluk modeli (`core/schema.js`, `core/cutlength.js` — yeni)
**Segment bazlı uzunluk.** Demet parçası artık birincil veri, tel boyu ondan
türüyor. Parça kimliği `render/assembly.js` `buildGraph()` ile **birebir aynı
ölçüt** (yönsüz varlık çifti) — aynı fiziksel gerçeği iki dosya aynı anahtarla
adlandırıyor. Bir parçadan geçen 12 telin boyu ayrışıyorsa artık görünür oluyor;
eskiden biri yanlış girilse fark edilmiyordu.

Geriye dönük uyum: `lengthMode` varsayılanı `'manual'`, açılışta dönüşüm yok
(`migrate.js`'e dokunulmadı), tutarsızlık veriyi değiştirmiyor — denetçide
bildiriliyor. Parça kipinde `wire.lengthMm` türetilen boyun yansıması olarak
yazılmaya devam ediyor (v2.7.0'da `wire.twisted` için kurulan desenin aynısı);
sayesinde BOM, montaj çizimi, DRC, Cirris ve PDF hiç değişmeden çalışıyor.

**Kesim uzunluğu:** `kesim = güzergâh + uç A payı + uç B payı + servis kıvrımı`.
Çift saymayı engelleyen ölçü sözleşmesi açıkça yazıldı: güzergâh boyu konektörün
**arka yüzünden** ölçülür, arkadan kontağa kadarki mesafe `breakoutMm` olarak uç
payına girer. **Servis kıvrımı, pabuç namlu boyu, ek noktası ve eleman bacağı
payları varsayılansız (null)** — IPC/WHMA-A-620 işçilik kriteri verir, ölçü
vermez; uydurulmadı. Pay boşken kesim boyu üretilmez, satır yine basılıp gerekçe
yazılır. Çıktı: BOM sekmesinde **Kesim Listesi** + düzenlenebilir pay paneli, CSV
dahil. Paylar proje dosyasıyla taşınır (imalat evrakının parçası).

### Formboard — 1:1 üretim şablonu (`render/formboard.js` — yeni)
Gerçek ölçekli, tahtaya çakılabilir şablon. Montaj çiziminin tersi: o ölçeksizdir
ve sayfaya sığsın diye sıkıştırır, formboard 1:1'dir. Sayfaya bölme (tiling),
hizalama işaretleri ve ölçek doğrulama cetveli içerir; sayfalayıcının küçültme
adımı bu yaprakları `pdf-noscale` işaretiyle atlar — 1:1 olmalarının anlamı budur.

**VARSAYILAN KAPALI.** W-2201 örneğinde 42 yaprak ediyor ve 11 sayfalık belgeyi
53'e çıkarıyordu; gözden geçirme çıktısını kullanılamaz hâle getirir. Antet
penceresindeki anahtarla açılır (`meta.includeFormboard`), tezgâha inerken.

### Kavite ↔ kontak boyutu ve kütle / çap (`data/inserts.js`, `core/mass.js`)
Kavitenin kabul ettiği kontak boyutu modellendi; uyuşmayan atama DRC'de
bildiriliyor ve konektör yüz diyagramında göze çarpıyor. Veri bulunmayan
insert düzenlerinde denetim **karar vermiyor** (bulgu üretmiyor) — uydurma
düzen eklenmedi.

Kütle: mekanizma kuruldu, veri uydurulmadı. Tel kütlesi kesitten hesaplanıyor;
konektör/kontak/aksesuar kütleleri `null` ve rapor "bilinen kütle + N kalem
bilinmiyor" diyor — bilinmeyen sıfır sayılmıyor. Demet çapı tel çaplarından
kestiriliyor, kaplama hesaba katılıyor.

### Cirris: adaptör haritası ve gömülü bileşen testi (`core/cirris.js`, `ui/cirris.js`)
Cihaz konektör adıyla değil kendi nokta numarasıyla çalışır. Her konektör bir
adaptöre atanıyor, her pin bir nokta numarası alıyor; otomatik numaralandırma
çakışmasız ve deterministik, elle değiştirilebiliyor ve elle atama korunuyor.
Çakışma, eksik pin ve kapasite aşımı bildiriliyor.

Gömülü bileşen test parametreleri (`component.test`): diyot yönü ve ileri
gerilimi, direnç değeri ve toleransı. Bunlar tanımlanmadan cihaz o bağlantıyı
kopuk sayıp her koşumda hata verir. **Değerler uydurulmadı** — eleman veri
sayfasından girilir; parametresi boş bileşen için tabloda açık uyarı var.

Cihaza özgü dosya biçimi **hâlâ yok**: hangi Cirris cihazı ve yazılım sürümü
kullanılacağı bildirilmedi, import biçimini varsaymak "uydurma veri yok"
kuralına aykırı olurdu.

### Revizyon karşılaştırma (`core/diffproject.js` — yeni)
İki proje durumunu karşılaştırır: eklenen/silinen/değişen konektör, pin, tel,
düğüm, terminal, eleman; ve üretimi etkileyen alan değişiklikleri (boy, AWG,
renk, sinyal adı, parça no, kontak boyutu). Çıktı üretime yönelik: hangi
konektör açılacak, hangi tel değişecek, hangi kontak yeniden kıvrılacak.
Konum (x/y) değişikliği üretimi etkilemediği için ayrı ve bastırılabilir
kategoride.

### Yarım kalan test aşamasının tamamlanması
Sürüm, test aşaması yarım kalmış halde devralındı. Tamamlananlar:
- `cirris-test.js`'te 3 test düşüyordu: nokta alanları `type=number && min=1`
  ölçütüyle aranıyordu, sayfaya bileşen parametreleri eklenince o ölçüt
  parametre kutularını da yakaladı ve sayım şişti. Nokta alanlarına
  `data-point-input` bildirimi eklendi, denetim ondan yapılıyor.
- `index.html` script satırları eklendi: `core/cutlength.js` (schema'dan sonra,
  bom'dan önce), `render/formboard.js` (pdf-template'ten önce),
  `core/diffproject.js`.
- `ui/diagram.js` `isRouteUndefined()`: `'segment'` kipindeki teller boş `route`
  yüzünden "tanımsız güzergâh" sayılıp kesikli çiziliyordu. Tek parçadan geçen
  telin rotası haklı olarak boştur; boy zaten ayrıca denetleniyor.
- Formboard'un varsayılan kapalı hâle getirilmesi ve antet anahtarı.

### Testler
22 paket / 898 test → **26 paket / 1181 test.**
Yeni paketler: `cutlength-test.js` (47), `cavity-mass-test.js` (61),
`formboard-test.js` (30), `diffproject-test.js` (30).
Büyüyenler: `viewsearch` 83 → 106, `cirris` 63 → 138, `model` 74 → 81,
`assembly` 63 → 64, `pdf` 34 → 43.

---

## [2.11.2] - 2026-08-21 — Ekran sonlandırma kuralı gerçek yöntemleri tanıyor

`shield-not-terminated` kuralı yalnız ekranlı kablonun **kendi ucuna** bakıyordu:
uç bir gövde (SH) pini, topraklama noktası veya ekran bağlantı noktası değilse
uyarı veriyordu. Sahada en yaygın iki sonlandırma yöntemi bu koşulu sağlamaz ve
kural **doğru tasarlanmış demetlerde yanlış alarm** üretiyordu:

1. **Backshell EMI bandı** — ekran konektörün arkasında 360° sıkılır; pine giden
   bir tel yoktur. Havacılık kablajının standart yöntemidir ve uygulama bunu
   `accessories.backshell.emiBand` alanında zaten kaydediyordu.
2. **Drenaj teli** — ekranlı damar sinyal pinlerinde biter, ekran ise AYRI bir
   telle o konektörün gövde (SH) pininden topraklamaya gider.

Kural artık her iki yolu da tanıyor. Kablonun kendi ucundaki sonlandırma
denetimi aynen korundu; ölçüt genişletildi, gevşetilmedi:

- Gövde pinine bağlı tel topraklamaya **gitmiyorsa** (başka bir sinyal pinine
  gidiyorsa) ekran hâlâ sonlanmamış sayılır.
- Hiçbir sonlandırma yoksa uyarı aynen çıkar.

Kuralın ipucu metni de üç yolu birden söyleyecek şekilde güncellendi.

Bu hata, kullanıcı için hazırlanan `W-2201` test kablajında ortaya çıktı: EMI
bantlı backshell ve ayrı drenaj telleriyle usulüne uygun sonlandırılmış dört
ekranlı damar uyarı üretiyordu.

### Testler
`tests/cirris-test.js` 60 → 63: EMI bandının sonlandırma sayıldığı, drenaj
telinin sonlandırma sayıldığı ve gövde pinine bağlı telin topraklamaya
gitmediği durumda uyarının **korunduğu**.

---

## [2.11.1] - 2026-08-20 — Çizim notları teknik resim diline çevrildi

**Bildirilen sorun:** montaj çizimindeki notlar yazılımın kendini anlatması gibi
duruyordu, "çok yapay". Örnek:

> ÖLÇEKLİ DEĞİLDİR — parça boyları sayfaya sığması için sıkıştırılmıştır; ancak
> uzun parça çizimde daima daha uzun gösterilir. Geçerli olan, etiketlerde yazan
> gerçek mm değerleridir.

Bu, çizim notu değil ölçek algoritmasının açıklamasıydı. Okuyan imalatçı yazılımın
nasıl çizdiğiyle değil parçanın nasıl yapılacağıyla ilgilenir. Teknik resimde bu
notun yerleşik karşılığı tek cümledir ve çakışma halinde neyin esas alınacağını
söyler.

### Notlar (`render/assembly.js`)

| Önce | Sonra |
|---|---|
| "ÖLÇEKLİ DEĞİLDİR — parça boyları sayfaya sığması için sıkıştırılmıştır; ancak uzun parça çizimde daima daha uzun gösterilir. Geçerli olan, etiketlerde yazan gerçek mm değerleridir." | "Ölçeksizdir; yazılı ölçüler geçerlidir." |
| "Demet kalınlığı, o parçadan geçen damar sayısıyla orantılı çizilmiştir. Ölçüler mm cinsindendir, tolerans ±10 mm." | "Ölçüler mm'dir. Tolerans ±10 mm." + "Demet kalınlığı damar sayısına göre çizilmiştir." (iki ayrı not) |
| "Demet üzerindeki örgü sembolü (iki karşıt fazlı iplik) o parçanın bükümlü damar içerdiğini gösterir; grup referansı ve büküm adımı parça etiketinde ve damar listesindedir." | "Örgü sembolü bükümlü damar bulunan parçaları gösterir. Grup referansı ve büküm adımı parça etiketindedir." |
| "Ekranlı kablolarda ekran, belirtilen topraklama noktasına / backshell EMI bandına sonlandırılacaktır." | "Ekranlar, belirtilen topraklama noktasına veya backshell EMI bandına sonlandırılacaktır." |

Notlar artık **numaralı** — başka belgelerden "bkz. Not 2" diye atıf yapılabilir.
Sabit notlar (ölçü, ölçek, kalınlık) 1–3 numaralarını her projede korur; koşullu
notlar (büküm, ekran) sona eklenir ki numaralar projeden projeye kaymasın.

Uygulanan ölçüt: tek hüküm, uzun tire yok, açıklayıcı yan cümle yok, yazılımın
davranışı anlatılmaz.

### Tekrarlanan ölçü notu (`core/schema.js`)
Varsayılan imalat notlarındaki "Tüm kablo uzunlukları mm cinsindendir, aksi
belirtilmedikçe tolerans ±10 mm." kaldırıldı: aynı bilgi montaj çiziminin kendi
not bloğunda (Not 1) yazıyor ve iki not **aynı yaprakta yan yana** basılıyordu.
Ölçü birimi ve toleransı bildirmek resmin işidir, imalat notunun değil.

Mevcut projelerdeki notlar kullanıcı verisidir, dokunulmadı — değişiklik yalnız
yeni projelerin varsayılanını etkiler.

### Ayrık demet uyarısı
"Proje birbirine bağlı olmayan N ayrı demet içeriyor; her biri çizimde ayrı olarak
gösterilmiştir." → "Proje N ayrı demet içeriyor. Her biri çizimde ayrı gösterildi."

### Testler
`tests/assembly-test.js` 62 → 63. Ölçek notu testi artık belirli bir cümleyi
değil notun **varlığını** arıyor (ölçeksizlik + yazılı ölçünün geçerliliği).
Yeni test notların numaralı, 130 karakterden kısa ve uzun tiresiz olduğunu
denetliyor. Not satırları `as-doc-note` sınıfıyla işaretlendi; `as-note` sınıfı
varlık açıklamalarında da kullanıldığı için denetim ayırt edici sınıftan yapılır.

---

## [2.11.0] - 2026-08-20 — Montaj çizimi artık graf, RefDes benzersiz, kablo tipi kuralları, Cirris test sekmesi ve PDF'te liste tekrarlarının kaldırılması

Bu sürüm dört iş kolu halinde paralel yürütüldü; dosya sahipliği önceden
ayrıldığı için çakışma yaşanmadı (assembly / inspector+schema / pdf+notlar /
drc+cirris).

### Montaj çizimi: demet artık ağaç değil, GRAF (`render/assembly.js`)

**Bildirilen sorun:** "sp ve bp'ler gerçekten bir şeyleri dallandırmıyor",
"dallanmış olan blok şemadakini montaj çiziminde göremiyoruz", "diyot var blok
şemada iki ucu da bir yere bağlı ama montaj çiziminde böyle görünmüyor".

**Kök neden:** demet fiziksel olarak çevrimli bir graftır, ama çizim onu kapsayan
ağaca indirip çevrimi kapatan kenarları hiç çizmiyordu. Örnek projede graf 10
kenar, çizim 7 parça. Çizilmeyenler: `J2—BP1` 210 mm, `SP1—GND1` 280 mm,
`D1—J3` 150 mm.

**İkinci ve daha sinsi sonuç:** `loadSegments()` çizilmeyen kenarların kablolarını
ağaç yolu boyunca yüklüyordu. `D1—J3` kablosu 150 mm iken ağaç yolu
`D1→BP1→J1→SP1→J3` = **980 mm**. Bu, sahte damar şişmesi üretiyordu: `J1—BP1`
parçası 1 damar yerine 3, `J1—SP1` 1 yerine 3 damar gösteriyordu.

Çözüm: parçanın damar sayısı artık **o kenardaki kablo sayısıdır**. Kapsayan ağaç
yalnızca YERLEŞİM için korundu (soldan sağa okunan gövde teknik çizimin ana
avantajı); çevrim kapatan kenarlar gövdenin altındaki ayrılmış geri dönüş
şeritlerinde iki düğümü doğrudan birleştirir. Ağaç topolojilerde yeni model eski
davranışla birebir aynı sonucu verir — fark yalnız çevrimlerde.

Bağlanma fiziksel kurala uyar: geri dönüş hattı konektörün ARKASINDAKİ dallanma
noktasına bağlanır, eşleşme yüzüne asla. Diyodun ikinci ucu böylece gerçekten bir
yere gider.

**Yol boyunca çıkan başka hatalar:**
- **Balon kılavuz çizgisi yanlış hedefe gidiyordu:** kök ve hat üstü varlıklarda
  çizgi varlığa değil referans YAZI BLOĞUNUN kenarına gidiyordu; yerleştirici
  bloğu kaydırınca balon hiçbir şeyi göstermiyordu. Balon artık varlığın yatay
  ortasında, kılavuz dairenin kenarından başlayıp varlığın gövdesinde dolu
  noktayla bitiyor (ISO 128). Kılavuz boyları 18–199 px'ten 17–40 px'e indi,
  çakışma sıfır.
- **Yerleşim hatası (v2.9.0'dan beri):** çok yapraklı bir dal, ayrılan şerit
  yuvasının ÜST kenarına göre konumlanıyor, band `(h - LANE)/2` kadar yukarı
  kayıp ilk yaprağı ana hattın üzerine düşürüyordu. Rastgele üretilen bir projede
  bu, bir demetin konektörün **eşleşme yüzünden** geçmesine yol açıyordu.
- Dal eğrisi varlığa 6 px kala kesilebiliyordu (`flat <= 6` iken düz uç hiç
  çizilmiyordu).
- Düğüm ve bileşen sembolleri hiçbir bildirim taşımıyordu; çizim denetlenemiyordu.

**Yeni bildirimler** (`data-*`, testlerin çizimi ölçebilmesi için): `.as-part`
(düğüm/bileşen), `.as-sym`'e `data-kind`, demet yollarına ve parça etiketlerine
`data-a`/`data-b`/`data-stub`/`data-ret`.

**Kaplama kılavuzu artık süzülüyor:** projede fiilen kullanılan kaplama tiplerini
gösterir (örnek projede 8 satır → 3). "Korumasız" satırları her hâlükârda kalır,
kılavuzun okuma anahtarı odur.

### RefDes benzersizliği (`core/schema.js`, `ui/inspector.js`)

**Bildirilen sorun:** "refdesler aynı yapabiliyoruz".

Kök neden: referans numarası dizi UZUNLUĞUNDAN türetiliyordu
(`'E' + (state.terminals.length + 1)`) — bir öğe silinince bir sonraki ekleme
kesin çakışıyordu. Tüm fabrikalar artık `uniqueRefDes()` ile ilk boş numarayı
alır; çoğaltma, hazır kablaj ve damar grupları (TP1…) dahil.

Yeni API: `refDesKey` (trim + Türkçe büyük harf), `refDesPrefixOf`,
`isRefDesTaken`, `uniqueRefDes`, `setRefDes`, `refDesConflicts`. Tüm varlık
türleri **tek isim uzayını** paylaşır (konektör J1 ile terminal J1 çakışır);
"j1" ile "J1" aynı sayılır, boş değer geçersizdir.

**Elle düzenlemede çakışan değer REDDEDİLİR**, sessizce benzersize çevrilmez:
J1'i sessizce J2 yapmak, şema ile onaylı imalat evrakı arasında kullanıcının fark
etmediği bir sapma yaratır. Doğrulama her tuş vuruşunda değil ONAYDA (Enter /
odak kaybı) yapılır — "J10" yazarken ara durum "J1"dir ve kullanıcı hedef değeri
hiç yazamazdı. Programatik üretimde ise sessizce ilk boş numaraya kaydırılır;
orada soracak an yoktur.

### Kablo özellikleri kural katmanı (`core/wirerules.js` — yeni)

**Bildirilen sorun:** "herhangi bir kabloyu seçip twisted pair diyebiliyorum…
kablo özellikleri sayfasını mantıklı hale getir, hepsi mantıklı olsun".

15 mantıksızlık bulundu. En ağırı: **kablo tipi seçimi `wire.twisted` alanını
doğrudan yazıyordu** ve bükümün kablolar arası grup ilişkisinden türetilmesi
kuralını (v2.7.0) sessizce bozuyordu. Diğerleri arasında: katalogdan gelen kabloda
AWG/renk/tip/parça no elle ezilebiliyor, ekransız kabloya elle "ekranlı"
denebiliyor, bükümsüz kabloda büküm adımı dolu kalıyor, `cableId` var ama
`conductorId` yokken renk/AWG belirsiz kalıyor, toplu düzenleme katalog
damarlarını da eziyor, ortak ekranlı grup kurulunca üyelerin `shielded` alanı
güncellenmiyordu.

`TYPE_RULES`: 10 kablo tipi için iletken sayısı, ekran, büküm, tek damara elle
verilebilirlik, rengin anlamı ve ekran eş tipi. Alan modları `edit` /
`derived` (kilitli) / `hidden` (bu birleşimde anlamsız). `checkAgainstSchema()`
tablonun `HSchema.CABLE_TYPES` ile senkron kalmasını testle güvenceye alır.

Büküm **yalnız** `wireGroups` üyeliğinden türetilir; tek kabloya elle "bükümlü"
dedirtmek yerine gerekçe metni doğrudan "iki kabloyu seçip Bükümlü Çift Yap"
yolunu gösterir.

**Geriye dönük uyum:** proje açılırken hiçbir veri değiştirilmez. Sessiz veri
değişimi onaylı imalat evrakını kullanıcı fark etmeden değiştirir ve açılıştaki
düzeltme geri alma yığınının dışında kalır — geri alınamaz. Bunun yerine
denetçide çip olarak bildirilir ve "Bu Damarı Kurallara Göre Düzelt" düğmesiyle,
ne değiştiği tek tek söylenerek düzeltilir. `migrate.js`'e dokunulmadı.

### Cirris test hazırlığı (`core/cirris.js`, `ui/cirris.js` — yeni; `core/drc.js`)

Kablaj Cirris cihazında sınanacak. Bu turda direnç limitleri ve test
edilebilirlik denetimi geldi.

**Direnç:** ölçüme esas değer tek kablonun direnci değil, iki erişim noktası
arasındaki YOLUN direncidir — Dijkstra ile hesaplanır ve **en kötü çift**
raporlanır (limit hepsini kapsamalı).

```
R20   = ohmKm(AWG) × lengthMm / 1.000.000        (data/wirespec.js, 20 °C)
Rbakır = yolDirenci × strandFactor × sıcaklıkDüzeltmesi
limit  = (Rbakır + kontakSayısı × contactMilliOhm/1000) × (1 + tolerancePct/100)
```

Dört parametrenin de kaynağı açıkça yazılı: `strandFactor` 1,08 (wirespec'in
kendi kaynak notu: kaplı örgü iletkende direnç %3–8 yüksek), `tolerancePct` %10
(kaynak yok — açıkça mühendislik seçimi), `tempC` boş (tablo 20 °C; girilirse
α = 0,00393 1/°C, IEC 60028).

`contactMilliOhm` **varsayılansız (null) bırakıldı** — MIL-DTL-39029 kontak
direncini ohm değil mV düşümü olarak şartlar. Uydurulmadı. Pay boşken
`limitOhm = null` ve gerekçe notlanır; 450 mm AWG 24 ≈ 0,038 Ω olduğundan kontak
payı olmadan üretilecek limit sahada toplu yanlış red üretirdi. İletken direnci
her hâlükârda gösterilir.

**5 yeni DRC kuralı** (kategori `testability`): `net-no-access-point` (hata),
`net-single-access-point`, `net-behind-component` (bilgi), `shield-no-test-access`,
`test-point-unnamed`. Sonuncusu Cirris nokta listesinin "J1-5" adresleriyle
çalışmasından gelir; Ref Des'i boş bir nokta cihazda adreslenemez. Dallanma
noktasında biten ağ muaftır (hat orada bitmez, sürer). Örnek projede hata/uyarı
üretmezler.

**"Cirris Test" sekmesi:** parametreler, test edilebilirlik özeti, ağ tablosu
(erişim noktaları, damar, uzunluk, AWG, yol direnci, kontak sayısı, önerilen
limit, üzerinde bileşen var mı), CSV. Parametreler localStorage'da tutulur —
tesis/cihaz tercihidir, proje verisi değil; aynı proje başka tesiste başka
değerlerle sınanır ve değişmeleri projeyi "kaydedilmemiş" yapmamalıdır.

**Cihaza dosya dışa aktarımı YOK.** Hangi Cirris cihazı ve yazılım sürümünün
kullanılacağı bildirilmedi; import biçimini varsaymak projenin "uydurma veri yok"
kuralına aykırı olurdu. Sekmede bunu belirten kalıcı bir not var.

### PDF: kendini tekrar eden listeler kaldırıldı (`pdf-template.js`, `core/derive.js`)

**Bildirilen sorun:** "etiket detayları iki kez verilmiş", "malzeme listesi birkaç
defa verilmiş… çok fazla kendini tekrar eden liste var".

| Liste | Önce | Sonra |
|---|---|---|
| ETİKET DETAYLARI | 2 kez — blok şemadaki kopya, aynı yaprakta duran Bağlantı Listesi'nin ikiziydi | 1 kez (montaj çizimi, balon açıklaması) |
| Kontak Sipariş Özeti | Kıvırma yaprağında, BOM'daki `Kontak (Crimp)` satırlarının birebir aynısı | Kaldırıldı, yerine atıf |
| Konektör listesi P/N + EHSİM Stok No | Hem konektör listesinde hem BOM'da | Yalnız BOM |
| Bağlantı bazlı özel notlar | Her kablo için satır; 6 sütunun 5'i Bağlantı Listesi'nin kopyası | Yalnız notu dolu kablolar, 3 sütun |
| "Görsel Muayene" test satırı | Her kablo için ayrı satır, metin birebir aynı | Tek satır, demet geneli |

Aynı proje üzerinde gerçek yerleşimle ölçüldü (30 konektör / 174 kablo):
**57 → 40 yaprak**, tablo satırı **1305 → 957**.

**Sadeleştirilen otomatik notlar** — ölçüt "tezgâhta ne yapılacağını değiştiriyor
mu": IPC/WHMA-A-620 telcik maddesi (standardın kendisi söylüyor, ayrıca imalat
notlarında ve Görsel Muayene beklenen sonucunda zaten yazılı), kıvırma aleti
kalibrasyon maddesi (her projede aynı kalite-sistemi kuralı; kalan madde zaten
"her vardiya başında ve alet değişiminde tekrarlanır" diyor), ve varsayılan
imalat notlarından "Kullanılan tüm malzemeler RoHS standardına uygun olmalıdır"
(tedarik şartnamesinin konusu, operatörün işini değiştirmez).

IPC/WHMA-A-620 **çağrısı korundu**: kabul kriterlerinin dayandığı işçilik
standardıdır, kaldırılırsa muayene neyi esas alacağını kaybeder. Kullanıcının
elle yazdığı hiçbir nota dokunulmadı.

**Yan bulgu:** `ui/crimp.js` test ortamına hiç yüklenmiyordu — kıvırma yaprağı
üretilmiyor ve testlerin tamamen dışında kalıyordu. Düzeltildi.

### Testler
19 paket / 730 test → **22 paket / 894 test.**

- `tests/blockasm-test.js` (yeni, 23): blok şema ↔ montaj çizimi çapraz denetimi.
  9 değişmez ailesi: varlık kapsamı (iki yönlü), her graf kenarının bir parçaya
  karşılık gelmesi + boy + damar sayısı, parça uçlarının **geometrik olarak**
  varlıklara oturması, düğüm derecesi = çizimdeki dal sayısı, eşleşme yüzü
  ihlali, balon/etiket sayısı ve çakışması, kılavuz ucunun varlık üzerinde
  olması. **Bildirim tek başına kanıt sayılmaz** — bir parça "J1—J2'yim" diyorsa
  uçlarının gerçekten J1 ve J2 üzerinde olduğu ayrıca ölçülür. Pakette 24
  rastgele proje; ayrıca yerel olarak 400 normal + 250 yoğun projede koşuldu.
- `tests/wirerules-test.js` (yeni, 48), `tests/cirris-test.js` (yeni, 60).
- `tests/model-test.js` 56 → 74 (RefDes), `tests/pdf-test.js` 19 → 34 (tekrar
  denetimi), `tests/stockno-test.js` yeni tasarıma göre güncellendi.

`tests/assembly-test.js` 62 testi geçmeye devam ediyor; ikisi güncellendi:
"çizilen parça sayısı" ölçütü artık **grafın kenar sayısı** (eski hali çevrim
kenarlarının çizilmemesini doğru kabul ederek hatayı sabitliyordu) ve boy
monotonluğu testinden geri dönüş parçaları (`data-ret="1"`) saplarla aynı
gerekçeyle hariç tutuldu. v2.10.0 boy monotonluğu ve `data-len`/`data-draw`
bildirimleri aynen korundu.

---

## [2.10.0] - 2026-08-20 — PDF sayfa düzeni: tek çerçeve, tek revizyon çizelgesi, notların yeri ve dul satır denetimi

Bildirilen sorun: "PDF çıktısı dağınık; çerçeveler, notlar, antetler her sayfada
karman çorman." Belgenin iskeleti yeniden düzenlendi. Örnek proje **13 yaprak →
11 yaprak** oldu ve içerik alanı yaprak başına ~18 mm büyüdü.

### Tek dış çerçeve (`pdf-template.js` → `printCss`)
Her yaprakta, kenarlardan 6 mm içeride tek çizgili bir çerçeve çizilir; üst bant,
içerik ve alt bant bu çerçevenin içinde **tek bir dikey eksende** (10 mm) hizalanır.
Eskiden çerçeve yoktu ve her blok kendi hizasında duruyordu: içerik 10 mm'de,
alt bant 7 mm'de, antet sağa yaslı. Çerçeve `::before` ile absolute çizilir —
içerik akışına ve sayfalayıcının ölçümlerine karışmaz.

### Doküman Değişiklik Çizelgesi yalnızca ilk yaprakta
Aynı revizyon listesi 13 yaprakta 13 kez basılıyor ve her seferinde ~18 mm yer
kaplıyordu. Artık yalnızca 1. yaprakta; sonraki yapraklar tek satırlık ince bir
şerit alır (gizlilik derecesi · sayfa adı · proje adı, altında tek çizgi).

Bilgi kaybı yoktur: doküman no, revizyon, sayfa n/N ve tarih zaten **antette**
her yaprakta duruyor. Gizlilik derecesi de her yaprakta korunur, yalnızca biçimi
değişir (kutu → şerit etiketi); `tests/pdf-test.js` bunu doğrular.

Devam yaprakları üst bandı kopyalayarak açıldığı için sayfalayıcıya `slimify()`
adımı eklendi: kopyalanan kalın bant ince şeride indirgenir, çizelge dipnotu düşer.

### İmalat notları: tek yer, doğru yer
- **Tekrar kaldırıldı:** notlar hem montaj çizimi hem wiring diagram yaprağında
  basılıyordu. Wiring yaprağındaki kopya, çizim yaprağı zaten doldurduğu için
  tek başına yarım boş bir yaprak açıyordu.
- **Yeri değişti:** notlar akışın sonundan alınıp **antetin solundaki** ayrılmış
  alana taşındı (teknik resim pratiğinde genel notların yeri orasıdır). Bu alan
  eskiden her yaprakta boş duruyor, sayfanın alt kenarı yarım kalmış görünüyordu.
- **Taşma güvencesi:** alan antet yüksekliğindedir. Not listesi sığmayacak kadar
  uzunsa sayfalayıcı, akış bölünmeden ÖNCE ölçüp notları akışa geri alır; normal
  sayfalama kuralları işler ve hiçbir not kaybolmaz. 18 uzun notla denendi:
  çerçeve dışına taşma yok, maddelerin tamamı belgede.

### Dul / yetim satır denetimi (`paginateDocument`)
Kesme noktası olduğu gibi kullanılınca yaprak sonunda tek satırlık kuyruk ya da
yaprak başında tek satırlık baş kalabiliyordu — örnek projede "Test Planı (devam)"
yaprağı **tek satır** için açılıyordu. Artık bu yaprakta en az 3, sonraki yaprağa
en az 2 satır düşer; kuyruk kısa kalıyorsa kesme noktası yukarı çekilir, o da
yetmiyorsa tablo hiç bölünmez ve tamamı sonraki yaprağa taşınır.

### İçeriğin antete binmesi (gerçek hata)
`.pdf-page` alt payı 34 mm idi, alt bandın gerçek yüksekliği ise 37,6 mm.
`flowLimit()` içeriği bu paya göre kestiği için içerik antetin üstüne binebiliyordu
(örnek projede kalan boşluk 6 px'e kadar iniyordu). Pay 42 mm'ye çıkarıldı ve alt
bandın konumu paya göre kuruldu; ölçümde tüm yapraklarda çakışma sıfır.

### Testler
`tests/pdf-test.js` 16 → 19: gizlilik derecesinin her yaprakta korunduğu (iki
biçimden biriyle), revizyon çizelgesinin yalnızca ilk yaprakta olduğu, ince
şeridin sonraki yapraklarda bulunduğu, notların belgede tek kez ve antetin
solundaki alanda basıldığı. Üst bandın akıştan önce geldiği testi, ince şeridi de
tanıyacak biçimde sıkılaştırıldı (eskiden `pdf-top-row` bulunmayan yaprakta
boşuna geçiyordu).

Sayfalayıcının çalışma anındaki davranışı (uzun not listesinin akışa geri
alınması, dul satır denetiminin gerçek yaprak sonucu) gerçek yerleşim ölçümü
gerektirir; tarayıcıda doğrulandı, düğüm testlerinde değil.

---

## [2.9.0] - 2026-08-20 — Kanvas görünüm çubuğu, hedef gösterimi, elektriksel DRC kuralları, otomatik yerleşim ve montaj çizimi boy ölçeği

### Kanvas görünüm çubuğu (`index.html`, `app.js`, `styles/app.css`, `render/icons.js`, `ui/diagram.js`)
Blok şema görünüm anahtarları tek bir açılır panelde saklıydı; artık kanvasın sağ alt
köşesinde yüzen bir ikon çubuğunda. Dokuz düğme: **Ekrana Sığdır**, Netleri Vurgula
(**N**), Tanımsız Güzergâhları Kesikli Göster (**U**), Parça Numaralarını Göster (**P**),
Kaplamaları Göster (**C**), Hedefleri Göster (**D**), Eleman ID'lerini Göster (**I**),
Uyarıları Göster (**W**) ve çubuğa girmeyen anahtarlar için taşma düğmesi.

- Tuş rozetli ipucu baloncuğu; sağ uçtaki düğmelerin baloncuğu kanvas dışına taşmaz.
- Tek harfli kısayollar yalnızca blok şema görünürken, metin kutusuna yazılmıyorken
  ve modal kapalıyken çalışır. Çakışma taraması yapıldı: uygulama menüsündeki
  accelerator'ların tamamı Ctrl'lü ya da işlev tuşu; renderer'daki değiştiricisiz
  tuşlar yalnızca `Delete`, `Esc`, `+`, `−`.
- Çubuk, panel ve klavye tek yoldan geçer: `setViewOption` artık `harness:viewopt`
  olayı yayınlıyor, `app.js` bunu dinleyip her iki yüzeyi de aynı anda boyuyor.
- `#btnZoomFit` kopyalanmadı, **taşındı** — yakınlaştırma HUD'unda −/%/+ kaldı.

### Yeni görünüm anahtarı: Hedefleri Göster (`ui/diagram.js`)
Açıkken her pin satırının yanında o pine bağlı kablonun karşı ucu yazılır (`→ J2-5`) —
kablaj çizimlerindeki klasik hedef gösterimi. Varsayılanı kapalı.

- Etiket metni uydurulmaz: `HSchema.endpointInfo(...).short` kullanılır, yani wiring
  diagram / BOM / kıvırma çizelgesiyle **aynı** ad.
- Konektörde satırın boş orta şeridine yazılır (pin numarası ve sinyal dış kenarlarda
  kaldığı için çakışma yok) ve **pin numarası anahtarından bağımsızdır**.
- Elemanda kutunun dışına, terminalde ayrı satıra, demet noktasında alt satıra yazılır.
- İkiden çok bağlantıda `→ 4 uç` özetine düşülür; boşta pinde ve bozuk uç
  referansında hiçbir şey yazılmaz.

### Elektriksel kural denetimi (`core/drc.js`) — 7 yeni kural, RULES 22 → 29
Kablaj tasarımında kısa devreye ve yanlış besleme dağıtımına yol açan durumlar artık
Kural Denetimi sekmesinde ve kanvas rozetlerinde görünüyor.

| Kural | Şiddet | Ne yakalar |
|---|---|---|
| `net-power-ground-short` | hata | Besleme ve toprak aynı elektriksel ağda (GND'yi 28V'a bağlama) |
| `net-voltage-conflict` | hata | Aynı ağda farklı gerilim seviyeleri (28V ile 5V) |
| `net-power-to-ground-point` | hata | Besleme hattı konektör gövdesine / ekran bağına / topraklama noktasına bağlı |
| `wire-voltage-over-cable` | hata | Kablonun çalışma gerilimi, kablo tipinin yalıtım gerilimini aşıyor |
| `net-awg-mismatch` | uyarı | Aynı ağda ≥6 kademe kesit farkı — ince kablo korumasız kalır |
| `splice-current-imbalance` | uyarı | Ek noktasında Kirchhoff dengesi tutmuyor (%5 tolerans) |
| `net-multiple-ground-points` | uyarı | Aynı ağ ≥2 topraklama noktasına bağlı — toprak döngüsü |

- **Net kurulumu** DRC'ye özgüdür: pin düzeyinde birleşme (diyot/direncin iki yakası
  ayrı net kalır), terminal/splice/junction/ground/shieldTie elektriksel birleşme,
  **dallanma noktası (breakout) birleştirilmez** — farklı devrelerin kabloları aynı
  BP'de sonlanabilir. `ui/diagram.js`'in aksine sinyal adı üzerinden birleştirme yok.
- **Sınıflandırma sezgiseldir** ve tablonun başında açıkça öyle yazar: önce `pin.netClass`
  (doldurulmuşsa kesin bilgidir), sonra ad deseni. `PWR`, `COM`, `PE`, `VIN` çok anlamlı
  oldukları için bilerek dışarıda; `28V_RTN` gibi dönüş hatları toprak sayılır.
- Toprağın şaseye bağlanması **meşrudur**, hata sayılmaz.
- Örnek projede yeni kuralların hiçbiri tetiklenmiyor — yanlış alarm üretmiyorlar.

**Değerlendirilip eklenmeyenler (gerekçeleriyle):** "aynı nette çelişen sinyal adı"
(bu projede sinyal adları konektöre yereldir — `ADC1_SIGNAL` ile `ADC2_SIGNAL` aynı nette
meşru olarak bulunur, neredeyse her kabloda yanlış alarm verirdi); "toprak neti hiçbir
toprak noktasına bağlı değil" (toprak, demeti konektör üzerinden meşru şekilde terk eder);
"aynı sinyal adı iki ayrı nette" (D1 diyodunun iki yakasındaki `PWR_28V` yanlış alarm
verirdi).

### Kanvas: sol ve üst kenar duvarı kaldırıldı (`ui/diagram.js`)
`onDragMove` içindeki `Math.max(0, …)` yüzünden öğeler kanvasın sol ve üst kenarının
ötesine taşınamıyordu. Sınır `WORLD_MIN` / `WORLD_MAX` (±100000) bandına çevrildi.

Negatif koordinatın güvenliği tek tek doğrulandı: `fitToView` sınırları min/max ile
bulur (işaretten bağımsız), `drawGrid` **ekran uzayında** çizdiği için ızgara
kaybolmaz, kement seçimi `normRect` kullanır, `schema.js` / `migrate.js` x/y'yi ham
sayı olarak saklar (kaydet/aç turunda negatif korunur), montaj çizimi · wiring ·
PDF blok şema koordinatlarını hiç okumaz.

### Otomatik yerleşim (`ui/diagram.js`, `index.html`, `app.js`)
Araç çubuğuna **Otomatik Yerleşim** düğmesi (**Ctrl+L**, ayrıca boş alana sağ tık
menüsünde). Karman çorman olmuş bir şemayı tek tıkla düzene sokar.

- Katmanlı (layered) yerleşim: bağlantısız demetler ayrı bantlara → her bantta çift
  BFS ile en uzun eksen bulunup derinlik = sütun → sütun içi sıra, komşuların y
  **ortancasına** göre 4 ileri-geri geçişle düzeltilir (kesişme azaltma) → gerçek kutu
  boyutlarıyla (konektör yüksekliği pin sayısına bağlı) çakışmasız istifleme.
- Force-directed **bilerek seçilmedi**: rastgele başlangıç gerektirir, determinizmi bozar.
  Tüm eşitlikler varlığın proje içindeki sabit sırasıyla bozulur — aynı proje, aynı sonuç.
- `HDiagram.autoArrangePositions(state)` saf hesaptır (DOM'a dokunmaz, state'i
  değiştirmez); `autoArrange()` onu tek geçmiş adımı olarak uygular, Ctrl+Z geri alır.
  Yerleşim hiçbir şeyi kilitlemez, öğeler sonrasında elle taşınmaya devam edilebilir.

### Montaj çizimi: boy ölçeği artık monoton (`render/assembly.js`)
**Bildirilen hata:** 450 mm'lik kablaj, 290 mm'likten daha kısa görünüyordu. İki nedeni vardı:

1. `layoutX` her parçayı `Math.max(MIN_SEG, Math.min(MAX_SEG, len*scale))` ile ayrı ayrı
   kırpıyordu; tipik bir projede 290 mm de 450 mm de üst sınıra çarpıp **aynı** boyda
   çiziliyordu. Kırpma tek başına sırayı tersine çeviremez, yalnızca düzler.
2. Asıl tersine çeviren: bir parçanın **görünen** boyu, çizilen mesafeden uçlardaki
   sembol payları düşülerek kalandır. Kalın backshell + buşonlu bir konektör uçta
   ~90 px yer. İki parça da 330'a kırpılınca, ucunda `emi-band` + `molded` olan 450 mm'lik
   dal 241 px, ucu çıplak 290 mm'lik dal 330 px görünüyordu.

**Çözüm:**
- `HAssembly.segmentDrawLengths(lengths, opts)` — saf, dışa açık ölçek fonksiyonu.
  Boylar tekilleştirilip kuvvet eğrisiyle banda yayılır, ardışık farklı boylar arasında
  en az `minStep` px fark **zorlanır** (kesin artan), taşma olursa bant sırayı bozmadan
  geri sıkıştırılır.
- Sembol payları önce sıfır noktasında ölçülüp çizim mesafesine eklenir; böylece
  **görünen** koşu tam olarak eşlenen değere eşit olur — backshell artık boy farkını yemez.
- Bant üst sınırı zincir derinliğine göre daralır, uzun zincirler sayfayı taşırmaz.
- **Ortak ölçek:** eskiden her demet ağacı kendi ölçeğini kuruyordu, yani "AYRI DEMET 2"
  içindeki 600 mm birincideki 200 mm ile aynı boyda çizilebiliyordu. Artık sayfadaki
  tüm demetler tek ölçeği paylaşır.
- Saplar (stub) sabit boyludur ve garantinin dışındadır — kodda açıklandı.
- Ölçü metinleri **gerçek mm** olarak kalır; çizime `ÖLÇEKLİ DEĞİLDİR` notu eklendi.
- `.as-seg-text` artık `data-len` / `data-draw` / `data-stub` bildiriyor (`.as-sym`
  üzerindeki `data-rear` / `data-face` ile aynı kalıp): çizilen boy sırası testlerden
  doğrudan ölçülebiliyor. Dal parçalarında etiketin x1'i eğri sonrasına kaydığı için
  `data-draw` düz ucu değil **tüm yatay açıklığı** yazar.

### Uyarı rozeti önbelleği (`ui/diagram.js`, `app.js`)
`drcSignature()` yalnızca sayı / uzunluk / AWG içeriyordu ve `invalidateWarnings()` hiç
çağrılmıyordu; kullanıcı bir sinyali GND'den +28V'a çevirdiğinde kanvas rozetleri
yapısal bir değişiklik olana kadar bayat kalabiliyordu (yeni elektriksel kurallarla
birlikte bu görünür bir hataya dönüşürdü). İmzaya `pin.signal`, `pin.netClass`,
`pin.contactSize`, `terminal.signal`, `node.type`, `wire.voltageV`, `wire.currentA`,
`wire.cableType`, `wire.shielded` alanları eklendi (ucuz FNV-1a karışımı) ve
`markDirty` / `clearDirty` artık önbelleği açıkça geçersizleştiriyor.

### Testler
17 paket / 602 test → **19 paket / 727 test.**

- `tests/elecdrc-test.js` (yeni, 64): her yeni kural için tetiklenme + yanlış alarm +
  bozuk veri; örnek projede yeni bulgu çıkmadığı; 200 konektör / 1990 kablo başarım testi.
- `tests/layout-test.js` (yeni, 24): negatife taşıma, çoklu seçimde göreli konum,
  `fitToView` negatifte, kaydet/aç turu; yerleşimde çakışmasızlık, determinizm, saflık,
  grup ayrışması, boş / tek öğe, tek geçmiş adımı, sonrasında elle taşıma.
- `tests/assembly-test.js` 41 → 62: 290 / 450 vakası, 300 turluk rastgele monotonluk
  özellik testi, kenar durumları, çizilen genişliğin `data-draw` üzerinden ölçülmesi.
- `tests/viewsearch-test.js` 67 → 83: hedef gösterimi, kısayol benzersizliği ve
  rezerve tuşlarla çakışmama, çubuk sırası, simgelerin varlığı, DRC imzası.

---

## [2.8.0] - 2026-08-20 — Hazır kablaj, sağ tık modu, konektör görselleri, EHSİM stok numarası ve sade arayüz

### Hazır kablaj (`data/cables.js`, `ui/diagram.js`, `ui/inspector.js`)
Kanvasa sağ tıklayıp **Hazır Kablaj Ekle** dendiğinde, iki ucu da konektörlü hazır
bir kablo takımı kuruluyor: kablo katalogdan gelir, damarlar pin↔pin bağlanır,
renk ve kesit damardan okunur, bükümlü çiftler grup olarak tanımlanır.

- **Eşleştirme tablosu** (`READY_ASSEMBLIES`): `rj45 → cat6-utp`, `rj45-stp → cat6-ftp`,
  `usb-a → usb2` (karşı uç `usb-b`), `bnc/tnc → rg58`, `sma → rg316`, `iec-c13 → mains-3core`.
  Her satırın gerekçesi kodda yazılı.
- **Bilerek dışarıda bırakılanlar:** `usb-c` (Tip C'de USB 2.0 damarları kavite sırasına
  göre gitmez, düz eşleme yanlış kablaj üretirdi), `xlr-multi → dmx512`, `m12-d → cat6`.
  Bu konektörlerde menü "tanımlı eşleşme yok, katalogdan seçin" diyerek genel yola düşer.
- İki uç da **aynı** kütüphane kaydından gelir (patch kablo simetriktir); ekipman
  tarafındaki dişi karşılık zaten BOM'daki "Karşılık Konektör (Tedarik)" kaleminde çıkar.
- Takım **hiçbir yere bağlı olmadan** eklenebilir; uzunluk menüdeki alandan girilir
  (varsayılan 1000 mm) ve denetçideki **"Takım Uzunluğu"** alanından topluca değişir.
- Kavite sayısı damar sayısından azsa fazlalık bağlanmaz ve bildirilir; ekran damarı
  gövde (SH) kavitesine bağlanır, yoksa damarlar `shielded` işaretlenir.

### "Proje tek parça olmalı" kuralı (`core/drc.js`, `ui/drc.js`, `app.js`)
Blok şemadaki tüm kablaj tek bir demet oluşturmalıdır. `harness-split` kuralı
**bilgi** seviyesinden **hata** seviyesine çıkarıldı ve iki yerde görünür oldu:
Kural Denetimi sayfasının tepesindeki kart ve blok şemanın üstündeki şerit.
Mesaj hangi grupların koptuğunu Ref Des'leriyle söyler, "Şemada göster" ile
öğeye gider. Uyarı **engelleyici değildir** — henüz bağlanmamış hazır kablaj
takımı da bu uyarıyı tetikler ve bu beklenen davranıştır.
Yeni API: `HDrc.harnessGroups(state)`, `HDrcUi.splitSummary(state)`.

### Sağ tık modu (`ui/diagram.js`)
Kanvasta bağlama duyarlı menü: boş alanda ekleme komutları ve hazır kablaj,
konektörde kütüphane uygulama / çoğaltma / silme, kabloda uçları değiştirme ve
**damar grubu komutları** (bükümlü çift / üçlü / dörtlü, demet, ortak ekran),
çoklu seçimde toplu işlemler. Uygulanamayan komutlar gerekçesiyle pasif görünür.
Esc, dışarı tıklama ve klavye okları desteklenir.

### Konektör sembolleri ve yüz diyagramları (`render/symbols.js`, `render/face.js`, `data/library.js`)
47 kütüphane kaydının **26'sı** genel bir dikdörtgen kutuya ya da yanlış sembole
düşüyordu. Eklenen/yeniden çizilen semboller: USB A / B / Mini-B / Micro-B / Tip C,
RJ45, RJ11, header (IDC), BNC, SMA/TNC, M12/M8, klemens (vidalı / yaylı / fişli / baryer),
IEC C13-C14, XLR, TRS jak, Powerpole, sigorta yuvası, ağır hizmet (Han), faston.
Yeni yüz yerleşimleri: `rj`, `usb`, `usbb`, `usbc`, `header`, `ring`, `ring-center`, `single`.
Dairesel (MIL) konektörün çizimine dokunulmadı. Ayrıca tek kaviteli dikdörtgen
konektörlerin koaksiyel daire olarak çizilmesi hatası giderildi.

**SF1D çözüldü:** Hatko **SF1D (6.3)**, düz tip dişi faston terminal, üretici parça
numarası **04006** (kaynak: hatko.com). Kesit, malzeme, kaplama, akım ve gerilim
değerleri üretici sayfasında yazmadığı için **null** bırakıldı ve "üretici veri
sayfasından doğrulanmalıdır" notu eklendi.

### Bükümlü çift gösterimi (`ui/diagram.js`, `render/wiredrawing.js`, `render/assembly.js`)
Büküm artık üç çizimde de gerçek bir örgü olarak görünüyor:
- **Blok şema:** grubun üyeleri uçlarda kendi pinlerinden çıkıp ortak güzergâhta
  karşıt fazla birbirine sarılır, grubun rozeti (TP1) örgünün başında durur.
- **Wiring diagram:** düz hat yerine karşıt fazlı iki iplik; grubun satırları
  köşeli parantez ve grup adıyla birleştirilir.
- **Montaj çizimi:** demet parçasının üstünde örgü sembolü, etikette "bükümlü çift (TP1)".
Grubu olmayan eski `wire.twisted` kabloları da soluk "hayalet eş" ile gösterilir.

### EHSİM numaraları
- **Parça bazlı `ehsimStockNo`** (`core/schema.js`, `ui/inspector.js`, `core/derive.js`,
  `ui/bom.js`, `pdf-template.js`): konektör, terminal, demet noktası, eleman, kablo
  ve 7 aksesuar (buşon, backshell, toz kapağı, kilit halkası, panel somunu, grommet,
  kavite tıpası) için üretici parça numarasından bağımsız firma stok numarası.
  Denetçide Parça Numarası'nın hemen altında; malzeme listesinde, CSV'de ve PDF'te sütun.
- **Doküman düzeyinde `meta.ehsimPartNumber`**: antet modalında "Parça No"nun yanında,
  PDF antedinde `EHSİM P/N` hücresi. Antet yüksekliği değişmedi (sayfalayıcı buna bağlı).

### Arama ve görünüm anahtarları (`ui/diagram.js`, `app.js`)
- **Ctrl+F** ile açılan arama: Ref Des, ad, sinyal, net adı, parça numarası, EHSİM stok
  numarası, kablo tipi, AWG, marker ve notlarda; Türkçe karakter ve büyük-küçük harf
  duyarsız ("guc" → "Güç Girişi"). Sonuca tıklayınca öğe seçilir ve kanvasta ortalanır.
- **Görünüm paneli** (alt bar): Izgara, Izgaraya Yapıştır, Netleri Vurgula, Tanımsız
  Güzergâhları Kesikli Göster, Kaplamaları Göster, Parça Numaralarını Göster,
  Uzunlukları Göster, Pin Numaralarını Göster, Eleman ID'lerini Göster, Uyarıları Göster.
  Tercihler `localStorage`'da saklanır, proje dosyasına yazılmaz.

### Etiket çakışması (`ui/diagram.js`)
Paralel giden kabloların etiketleri üst üste biniyordu (8 damarlı hazır kablajda
tamamen okunmaz hâle geliyordu). Sabit üç kademeli kaydırma yerine gerçek
dikdörtgen çakışma önleyici geldi: aday konumlar denenir, kalabalıkta ölçü satırı
düşürülür (bilgi ipucunda kalır) ve kaydırılan etiket kablosuna ince kesikli
bağlantı çizgisiyle bağlanır. 8 damarlı takımda **0 çakışan etiket**; 160 kablolu
projede yerleşim ~60 ms.

### Arayüz sadeleştirmesi
Aynı işlevler, daha az düğme:

| Alan | Önce | Sonra |
|---|---|---|
| Araç çubuğu | 10 düğme | **3** (Ekle ▾ · Geri · Yinele) |
| Üst bar | 5 | **4** (Dosya ▾ · Antet · PDF · tema) |
| Alt bar | — | **1** (Görünüm ▾) |

- Konektör / Terminal / Demet Noktası / Eleman / Hazır Kablo → tek **"Ekle"** menüsü.
- Izgara ve Yapıştır → **Görünüm** paneli (`showGrid`, `snapToGrid`).
- Kütüphane ve Klavye Kısayolları → **Dosya** menüsü.
- Aynı komutlar kanvasa sağ tıklayınca da açılır; araç çubuğu ipucu bunu anlatır.

### Düzeltilen hatalar
- **`core/migrate.js`:** `normalizeV2` içinde `Object.assign(base, raw)` sonrası
  varsayılan meta bloğu `raw`'ınkini gösterdiği için eksik alanlar **hiç
  doldurulmuyordu**; eski bir proje açıldığında meta'da yalnızca `projectName`
  kalıyor, gizlilik derecesi / parça no / sayfa boyutu dahil 20 alan `undefined`
  oluyordu. Varsayılan bloklar birleştirmeden önce ayrı tutulacak şekilde düzeltildi.
- Kütüphane formundaki "Yüz Yerleşimi" listesi 6 seçeneği sabit kodluyordu; artık
  `HFace.LAYOUTS`'tan besleniyor (15 yerleşim).
- Toplu üretimde Ref Des çakışması (`HSchema.allRefDes` / `nextRefDes`).
- Izgara anahtarı ayrı katman olduğu için `render()` ile yenilenmiyordu; `drawGrid()` bağlandı.

### Test
Yeni paketler: `readycable-test` (36), `split-test` (21), `twist-test` (26),
`symbols-test` (45), `stockno-test` (25), `viewsearch-test` (67), `meta-test` (17).
Toplam **17 paket / 602 test** geçiyor.

---

## [2.7.1] - 2026-08-20 — PDF sayfalama: her yaprak kendi anteti ve doğru numarasıyla

### Sorun
Uzun tablolar (malzeme listesi, test planı, bağlantı listesi) A4 yatay yaprağa
sığmıyordu. Tarayıcı taşan kısmı kendiliğinden ikinci bir yaprağa aktarıyor,
ancak o yaprakta **ne antet ne gizlilik bandı ne de tablo başlığı** bulunuyordu;
antetteki `SAYFA n / m` yazısı da basılan yaprak sayısını tutmuyordu.
Örnek projede 8 sayfa olduğu yazan doküman 12 yaprak olarak basılıyordu; büyük
bir projede fark 61 sayfaya karşılık 81 yaprağa çıkıyordu.

### Çözüm — baskı belgesine gömülü sayfalayıcı (`pdf-template.js`)
- Her sayfanın içeriği artık `.pdf-flow` kutusunda; üst bant ve antet bu kutunun dışında.
- Belge yüklendiğinde sayfalayıcı taşan akışı ölçüp böler:
  - **tablolar** satır satır, başlık satırı (`thead`) yeni yaprakta tekrarlanarak,
  - **listeler ve konektör yüz kartları** öğe öğe,
  - **çizim + yan sütun** satırlarında (montaj / blok şema) çizim yerinde kalır,
    yan sütundaki uzun tablo bölünür.
- Yeni yaprak, kaynağının üst bandını ve antedini birebir alır; başlığına `(devam)` eklenir.
- Bölünemeyen tek parça içerik (büyük bir çizim) yaprağa sığacak şekilde ölçeklenir
  (`transform: scale`, en fazla %50 küçültme) — içerik kırpılmaz.
- Sayfalama bittikten sonra tüm yapraklar yeniden numaralanır; `SAYFA n / m`
  artık basılan gerçek yaprak sayısını gösterir.

### Ölçüm hataları (taşmanın asıl kaynağı)
- Yaprak yüksekliği `offsetHeight` ile tam sayıya yuvarlanıyordu (794 px), gerçeği
  793,69 px. Yarım pikselik bu fark, dolu sayfaların baskıda ikinci yaprağa
  taşmasına yol açıyordu — ölçüm `getBoundingClientRect()` ile kesirli hale getirildi
  ve 3 px'lik kırpma payı bırakıldı.
- Akış kutusu `display: flow-root` yapıldı; çocukların alt boşlukları kutudan sızıp
  yaprağı sessizce büyütmüyor.

### Doğrulama
- Yeni test paketi `tests/pdf-test.js` (16 test): her sayfada tek akış kutusu, yeniden
  numaralanabilir başlık, antet ve gizlilik bandı; sayfalayıcının belgeye gömülü,
  korumalı ve uygulama global'lerinden bağımsız olması; içerik kaybı olmaması.
- Electron ile uçtan uca: örnek projede 13 bölüm → 13 fiziksel yaprak; 30 konektör /
  161 kablodan oluşan büyük projede 61 bölüm → 61 fiziksel yaprak (önce 81 idi).

### Ayrıca
- Sürüm rozeti ve antet v2.7.1.

---

## [2.7.0] - 2026-08-18 — MIL-STD-202G test şartnamesi, kanvas etkileşimi, damar grupları ve hazır kablolar

### MIL-STD-202G standart kabul testleri (`data/teststd.js`)
Proje şartnamesi olarak verilen beş test, metinleri ve limit değerleri **birebir
korunarak** veri modülüne alındı; test planının başında yer alıyor:

| Test | Standart | Limit |
|---|---|---|
| Bağlantı Testi | MIL-STD-202G Metod 303 | R < 1 Ω |
| Dielektrik Dayanım | MIL-STD-202G Metod 301 | 1000 V DC'de atlama yok |
| İzolasyon Direnci | MIL-STD-202G Metod 302, Test Koşulu B (500 V DC ±%10) | R > 100 MΩ |
| Dış Ekran Direnci | Mili-ohmmetre, iki uçtaki konnektörler üzerinden | R < 100 mΩ |
| Sızdırmazlık | MIL-STD-202G Metod 104A, kapaklar kapalı, HTR-IST-URG-006 | İş talimatı kriteri |

- Bağlantı testi **her bağlantı için ayrı satır** üretir ve ölçüm noktalarını yazar.
- Dış ekran ve sızdırmazlık **koşulludur**: projede ekran / sızdırmaz konektör yoksa
  çizelgeye girmez, PDF'te "Kapsam Dışı Standart Testler" başlığında gerekçesiyle listelenir.
- Standart paketle çakışan eski jenerik testler (Süreklilik, İzolasyon, Hi-Pot) kaldırıldı.
- Testler şartname metinlerinin sessizce değişmediğini de doğrular.

### Karşılık (mating) konektör tedariki
Tedarik aşamasında her konektörün karşılığının da sipariş edilmesi gerektiğinden,
BOM'a ayrı bir **"Karşılık Konektör (Tedarik)"** kalemi eklendi. Eşleşme kütüphaneden
gelir (fiş ↔ priz çiftleri), tanımlı değilse aynı aileden ters cinsiyetli kayıt aranır,
o da yoksa yalnızca tarif üretilip **"parça numarası doğrulanmalı"** işaretlenir —
uydurma parça numarası yazılmaz. Hermafrodit konektörlerde karşılık kendisidir.

### Kanvas: taşıma hatası ve çoklu seçim (`ui/diagram.js`)
- **Hata:** demet noktaları (BP/SP/GND) taşınamıyordu. Kablo çekme portu
  `fill: transparent` ile çiziliyordu; SVG'de `transparent` ≠ `none`, yani şeffaf
  alan hâlâ tıklama yakalıyor ve sürüklenebilir gövdeyi tamamen örtüyordu. Port
  artık **halka** (ortası boş): içi sürükleme, dış halka kablo çekme.
- **Çoklu seçim:** Ctrl/Cmd+tık, boş alanda kement, Ctrl+A, Esc, birlikte sürükleme,
  toplu silme. `getSelections()` / `setSelections()` API'si eklendi; tek öğe API'si
  geriye dönük çalışmaya devam ediyor.
- `Ctrl+A` masaüstünde menü `selectAll` rolüne takılıp kanvasa ulaşmıyordu; komut
  artık renderer'a iletiliyor ve odak metin alanındaysa metin, değilse kanvas seçiliyor.

### Damar grupları — bükümlü çift artık ilişki (`core/schema.js`, `ui/inspector.js`)
Büküm tek kablonun onay kutusu olmaktan çıktı; **kablolar arası grup** oldu:
bükümlü çift / üçlü / dörtlü / demet / ortak ekranlı grup. Denetçide birden fazla
kablo seçilince "Damar Grubu Oluştur" paneli çıkar; tip için yeterli damar yoksa
düğme gerekçesiyle devre dışı kalır. Toplu düzenleme (AWG, uzunluk, renk, kılıf)
de aynı panelden yapılır. `wire.twisted` kaldırılmadı, grup üyeliğinden **türetilen**
bir yansımaya dönüştü — mevcut çizim ve PDF kodu değişmeden çalışıyor. Üye sayısı
tipin altına düşerse grup silinmez, nötr "demet"e indirilir (2+ damar kalıyorsa);
1 veya 0 damarda tamamen silinir.

### Montaj çizimi: eşleşme yüzünden demet çıkmıyor (`render/assembly.js`)
Çizim her demet parçasını ebeveynin çıkışından çocuğun girişine çiziyordu; bir
konektör ağaçta ARA düğüm olduğunda bu çıkış noktası eşleşme (pin) yüzüne denk
geliyor, demet gövdenin içinden geçip pin yüzünden çıkıyordu. Kök terminallerde
de tüm kablolar halka ucundan çıkıyordu.

Çözüm (`stubTree`): konektör ve terminal bir hattın SONUDUR. Ara düğüm olan biri
yerini gövdesinin arkasındaki sanal bir dallanma noktasına bırakır, kendisi oraya
kısa bir sapla yaprak olarak asılır. Böylece dallanma konektörün arkasında olur,
eşleşme yüzü serbest kalır. Diyot/direnç ve ek/dallanma noktaları istisnadır —
onlar gerçekten iki uçlu geçiş elemanıdır. Semboller `data-rear`/`data-face`
taşıdığı için kural çizilmiş SVG üzerinden test edilebiliyor.

Yanında düzeltilen teknik resim hataları: dal eğrisinin tek büyük sınır kutusu
yüzünden parça etiketlerinin yanlış yere itilmesi, uzaklaşan etikete kılavuz
çizgisi, balonun demetten uzak tarafa konması, kök sembolünün ayrılan alanı ve
katman sırası (ölçü kuşağı → gövde → referans/balon → parça etiketleri).

### Wiring diagram: tüm bağlantılar (`render/wiredrawing.js`)
Şema tek bir "ana konektör" seçip yalnızca ona değen kabloları çiziyordu; kalanlar
altta düz metin listesine düşüyordu (örnek projede 11 kablonun 6'sı). Artık
**her kablo tam olarak bir satır** üretir — kapsam yapının kendisinden garanti.
Aynı iki varlık arasındaki kablolar tek blokta toplanır, bloklar sayfa oranına göre
sütunlara dengeli dağıtılır. Açık renkli kablolar (WH, CL, SR) beyaz zeminde
kaybolmasın diye altlarına gri gölge hat çizilir. 200 kablo 5 ms'de çiziliyor.

### Hazır kablo kataloğu (`data/cables.js`)
21 kayıt, damar renkleri ve işlevleriyle tam tanımlı:
- **Ağ / Veri:** Cat5e UTP, Cat6 UTP/FTP (tam T568B), USB 2.0, USB 3.0, RS-485,
  PROFIBUS DP-A, CAN (J1939), DMX512, RS-422
- **Havacılık / Askeri:** M27500 ailesi (2/3/4 damar × ekranlı/ekransız), RG-58, RG-316, RG-179
- **Güç / Endüstriyel:** şebeke 3 damar (IEC 60446), ekranlı motor kablosu

Araç çubuğuna **"Hazır Kablo"** menüsü eklendi; seçilen kayıttan damarları hazır bir
kablo üretilir. Kablo denetçisinde damar ataması yapılır — atandığında renk ve kesit
o damardan gelir. Emin olunmayan değerler (büküm adımı, bazı dış çap / sıcaklık /
gerilim alanları) **null bırakıldı ve notlarda belirtildi**, uydurulmadı.

### Doğrulama
Beş yeni test paketi: `teststd-test.js` (27), `group-test.js` (34), `cables-test.js` (38),
`wiring-test.js` (37) + mevcut paketler; montaj paketi 29 → 41 teste çıktı. Toplam **349 test** geçiyor.

---

## [2.6.0] - 2026-08-18 — Kıvırma çizelgesi, kural denetimi, kablo veritabanı ve sivil konektörler

### Kıvırma (Crimp) Çizelgesi — yeni sayfa
Kontak ve alet bilgisi veri modelinde vardı ama hiçbir ekranda görünmüyordu.
Artık üretim sahasına verilebilecek bir çizelge var:
- Uç bazında tablo: Ref Des · kavite · sinyal · kontak tipi · boyut · kontak P/N ·
  AWG · renk · **soyma boyu** · **kıvırma aleti** · **pozisyoner** · **asgari çekme kuvveti**.
  Konektör pinleri, terminaller ve ek noktalarının hepsi listelenir.
- Girilmemiş kontak P/N ve alet M39029 / M22520 referans tablosundan tamamlanır ve
  *italik* gösterilir; elle girilen değerle karışmaz, tek tuşla kalıcı hale getirilir.
- **Hazırlanacak alet listesi** (hangi alet + pozisyoner kaç uç için) ve
  **kontak sipariş özeti** (P/N bazında adet ve kullanıldığı konektörler).
- Kabul kriterleri: görsel muayene, çekme testi, kıvırma yüksekliği yöntemi, alet kalibrasyonu.
- CSV dışa aktarma + PDF'e ayrı sayfa.
- Yeni `data/crimpspec.js`: AWG bazında asgari çekme kuvveti (lbf ve N), kontak
  boyutuna göre soyma boyu aralığı. Kıvırma yüksekliği kontak/alet çiftine özgü
  olduğu için sayısal tablo değil, uygulanacak **yöntem** tanımlandı.

### Tasarım Kural Denetimi (DRC) — yeni sayfa
`core/drc.js` — 22 kural: aynı pinde çift kablo, geçersiz uç referansı, kontak
boyutu ↔ AWG uyumsuzluğu, akım taşıma kapasitesi ve kontak akım sınırı aşımı,
ekran sonlandırılmamış, gövdesiz konektörde SH bağlantısı, yinelenen pin etiketi
ve Ref Des, bağlantısız varlık, kopuk demet, sıfır uzunluk, aynı yolu izleyen
kabloların farklı uzunluğu ve diğerleri. Bulgular hata / uyarı / bilgi olarak
sınıflanır, kurala göre gruplanır ve "Şemada göster" ile kaynağına gidilir.
100 konektör / 400 kablo ölçeğinde sınandı.

### Kablo veritabanı ve ağırlık hesabı
- `data/wirespec.js` — 17 kablo tipi (M22759 ve M27500 aileleri), AWG 32–8 için
  kesit, tel yapısı, DC direnç, akım kapasitesi, dış çap ve birim ağırlık; kılıf
  malzemeleri için birim ağırlık ve duvar payı.
- `core/mass.js` — **demet dış çapı** (kesit toplamı / doluluk faktörü 0.65),
  hesaplanan çapa uygun **standart kılıf ölçüsü önerisi** ve **proje ağırlık
  dökümü**. Askeri projede ikisi de kritik. Konektör ve kontak kütleleri
  veritabanında olmadığı için uydurulmaz, "bilinmeyen" olarak raporlanır.

### MIL insert düzeni tabloları
`data/inserts.js` — MIL-DTL-38999 kabuk boyutu + düzen kodu için kavite sayısı ve
kontak boyutu dağılımı, her girdide kaynak künyesi ve doğrulanma bayrağı.

### Sivil / ticari konektörler — kütüphane 24 → 49 kayıt
- **USB**: Tip A, Tip B, Mini-B, Micro-B, Tip C (24 kontak, A/B sıra etiketleriyle)
- **Ağ**: RJ45 (8P8C), RJ45 ekranlı (STP), RJ11 / RJ12
- **Klemens**: DIN ray vidalı, yaylı / geçmeli (push-in), topraklama klemensi,
  PCB vidalı (5.08 mm), fişli (Combicon), baryer tipi
- **Endüstriyel**: M12 A-kodlu ve D-kodlu, M8, Harting Han modüler
- **Şebeke / ses**: IEC 60320 C13-C14 (L/N/PE etiketli), XLR 3 ve 4/5 pin, TRS jak
- **Güç**: Anderson Powerpole, bıçak sigorta yuvası (ATO/ATC)
- Yeni **tek sıra** yüz yerleşimi: USB, RJ, klemens ve M12 gibi konektörlerde
  kaviteler yan yana çizilir (önceden ikiye bölünüyordu).

### Konektör yüz diyagramı — D-Sub ailesi düzeltmeleri
- **D profili ters çiziliyordu.** Gerçek D-Sub'da geniş kenar, kontak sayısı fazla
  olan 1. sıranın tarafındadır; düzeltildi.
- Kilit vidası kulakları kabuktan kopuk duruyordu, kabuk siluetine kaynatıldı.
- DB-25'te kontaklar cidara değiyordu; kabuk payları eklendi.
- 3 sıralı yüksek yoğunluklu (HD) düzende sıra kaydırması yoktu, eklendi.
- IDC header numaralandırması yanlıştı (üst sıra 1,5,9,4,8); artık tek sayılar
  üst, çift sayılar alt sırada.
- SH rozeti görünüş notunun üstüne biniyordu, kabuğun sağ üstüne alındı.

### Doğrulama
43 yeni test (`tests/engineering-test.js`): DRC çerçevesi ve kural davranışları,
insert tablosu tutarlılığı, AWG tablosu monotonluğu, demet çapı ve ağırlık,
sivil konektör kayıtları, kıvırma kabul değerleri. Toplam **201 test** geçiyor.

---

## [2.5.0] - 2026-08-18 — Arayüz sadeleştirme, simge seti ve blok şema düzeltmeleri

### Düzeltilen hata — blok şema boş açılıyordu
Blok şema sekmesi **gizliyken** proje açıldığında (`Aç` / `Yeni` → `fitToView`),
kanvasın ölçüsü 0×0 olduğu için sığdırma hesabı yakınlaştırmayı alt sınıra
(%15) çökertiyor ve çizimi ekran dışına atıyordu; sekmeye dönüldüğünde sayfa
boş görünüyordu. Artık ölçü alınamadığında istek erteleniyor ve sekme görünür
olduğunda uygulanıyor. `zoomAt` ve `setZoom` de aynı şekilde korumalı.

### Arayüz sadeleştirme
- **Üst çubuk 7 düğmeden 4'e indi:** Yeni / Aç / Kaydet / Farklı Kaydet tek bir
  **Dosya** menüsünde toplandı; menü öğelerinde kısayol rozetleri var.
  Geriye Dosya · Antet · PDF Dışa Aktar · yardım · tema kaldı.
- Üst çubuktaki Rev ve Tarih alanları kaldırıldı (Antet penceresinde zaten var);
  Proje Adı ve Dok. No alanları genişletildi.
- **Yardım düğmesi** eklendi (kısayol listesi, F1).

### Simge seti (`render/icons.js`)
- 40'ı aşkın tek renkli SVG çizgi simge. Emoji yerine SVG: her platformda aynı
  görünür, tema rengini alır, teknik uygulamaya yakışır.
- **Sekmelerin tamamı simgeli** — blok şema, montaj çizimi, wiring diagram,
  konektör yüzü, notlar, malzeme listesi, test planı ayırt edilebilir.
- Araç çubuğu düğmeleri simgeli: konektör, terminal, demet noktası, eleman,
  geri al / yinele, ızgara, yapıştır, kütüphane, yakınlaştırma denetimleri.
- Tema düğmesi güneş / ay simgesiyle durumu gösteriyor.

### Blok şema
- **Kablo adları kısaldı:** uçlarda sinyal adı yoksa üretilen ad artık tip
  açıklamasını taşımıyor. `SP1 (Ek Noktası (Splice))_GND1 (Topraklama Noktası
  (Ground Stud))` gibi kanvası kaplayan etiketler yerine `SP1_GND1` yazılıyor.
  `endpointInfo` artık kısa etiket (`short`) de döndürüyor.
- **Etiket kaydırma:** yan yana giden kabloların etiketleri eğri üzerinde
  sıraya göre farklı noktalara yerleştiriliyor, üst üste binme azaldı.

---

## [2.4.0] - 2026-08-18 — Teknik çizim kalitesi: gerçekçi konektör yüzü ve demet gösterimi

Çizimler ekran görüntüsü alınarak gözle denetlendi ve harness / teknik resim
kurallarına göre yeniden ele alındı.

### Konektör yüz diyagramı — gerçek insert geometrisi
**Düzeltilen hata:** kavitenin ortasına çizilen pim/soket işareti **pin
numarasının üstünü kapatıyordu**; harfler okunmuyordu. Artık MIL-STD-1560 insert
düzeni sayfalarındaki gösterim uygulanıyor: kavite, numarası içine yazılan bir
dairedir ve numaranın üstüne hiçbir işaret konmaz. Cinsiyet, çemberin biçimiyle
belirtilir — pim tek kalın çember, soket içte ince ikinci çember (yuva ağzı).

- **Gerçek kabuk kesiti:** kavrama tırtılı (knurl), kabuk cidarı ve dielektrik
  (insert) yüzeyi ayrı ayrı çizilir; konektör artık tanınır bir profile sahip.
- **Kama yuvaları (keyway):** anahtarlama, kırmızı bir işaret yerine kabuğa
  açılmış çentikler olarak çizilir; ana kama ile yardımcı kamalar ayrılır ve
  konumları anahtarlama harfine (N/A/B/C/D/E) göre değişir.
- **Dielektrik yüzey kavite desenini sarar** — 4 kaviteli bir konektörde artık
  kocaman boş halka kalmıyor; insert çapı desene göre hesaplanıyor.
- **Panel konektörlerinde flanş** ve montaj delikleri, D-Sub'da **kilit vidası
  kulakları**, dikdörtgen gövdelerde **kilit dili** çiziliyor.
- **SH (gövde) rozeti** havada durmuyor; kabuğa bir kılavuz çizgiyle bağlanıyor.
- Görünüş notu kartlardan taşıp kırpılıyordu; tuval genişliği artık metne göre
  hesaplanıyor. Lehim tarafı görünüşünde "— AYNA" uyarısı korunuyor.

### Montaj çizimi — demet gösterimi ve yerleşim
**Kavramsal düzeltme:** demet fiziksel olarak bir ağaçtır; kablolar bu ağaç
üzerinde yol alır. Önceki sürümde "çevrim" sayılan bağlantılar çizimin ortasından
geçen dikey hatlar olarak çiziliyor ve çizimi okunmaz hale getiriyordu. Artık her
kablo ağaç üzerindeki yolunu izliyor ve **geçtiği her parçanın damar sayısını
artırıyor**.

- **Kablolar artık demet olarak çiziliyor:** her parçanın kalınlığı o parçadan
  geçen damar sayısıyla orantılı. Ana demet kalın, uç dallar ince, tek damarlı
  hatlar tek kablo çizgisi. Önceden hepsi aynı kalınlıkta düz çizgiydi.
- **Çorap / kılıf gösterimi:** örgü kılıf, EMI ekran örgüsü, konvolüt boru,
  spiral sarım, kablo bandı ve ısıyla daralan makaron demet üzerine desen olarak
  işleniyor; kılıf adı parça etiketinde yazıyor. Kaplama kılavuzu farklı demet
  kalınlıklarıyla yenilendi.
- **Çakışma önleyici etiket yerleştirme:** çizilen her demet, sembol ve yazı için
  sınır kutusu ayrılıyor; etiketler boş konum bulana kadar kaydırılıyor.
  Referans + açıklama tek blok halinde yerleştiriliyor, satırlar kopmuyor.
  Alt daldaki etiketler aşağı, üst daldakiler yukarı aranıyor — önceden alt
  daldaki bir etiket tüm çizimi tırmanıp üstteki balonlarla çakışıyordu.
- **Konektörler büyütüldü** (sembol ölçeği 1.35×) ve ölçek tutarlı hale geldi.
- **Ölçü çizgileri** artık geometriden kopma boşluğu bırakarak başlıyor ve
  içerikten ayrı bir kuşakta toplanıyor.
- Parça etiketleri demetin altında, referanslar üstünde — teknik çizim düzeni.

### Doğrulama
Montaj testleri yeni fiziksel-ağaç modeline göre yeniden yazıldı (29 test):
damar yükü hesabı, hiçbir kablonun düşmemesi, en yüklü parçanın kökten çıkması,
ağaç yolu doğruluğu, çorap gösterimi. Yüz testleri gerçek insert gösterimine
uyarlandı — merkez işaretinin geri gelmediğini doğrulayan regresyon testi dahil.
Toplam **158 test** geçiyor.

---

## [2.3.0] - 2026-08-18 — Montaj çizimi topoloji motoru (hata düzeltmesi)

### Düzeltilen hata
Montaj çizimi **yıldız topolojisi varsayıyordu**: yalnızca ana konektöre
*doğrudan* bağlı kablolar dal olarak çiziliyordu. İkinci ve daha derin
seviyedeki bağlantılar çizime hiç girmiyor, yalnızca çizimin altında metin
listesi olarak yazılıyordu.

Örnek projede 11 bağlantının **6'sı çizimde yoktu**; `D1` (diyot), `J3` ve `E1`
hiç görünmüyordu:

| Bağlantı | Önce | Sonra |
|---|---|---|
| BP1 → D1 (dallanma → diyot) | çizimde yok | çiziliyor |
| D1 → J3 (diyot → konektör) | çizimde yok | çiziliyor |
| BP1 → J2 | çizimde yok | çiziliyor |
| SP1 → J3 | çizimde yok | çiziliyor |
| SP1 → GND1 | çizimde yok | çiziliyor |
| GND1 → E1 (topraklama → halka uç) | çizimde yok | çiziliyor |

### Yeni topoloji motoru
Çizim artık projenin **bağlantı grafiğinden** üretiliyor:
1. Aynı iki varlık arasındaki kablolar tek bir demet parçasına toplanır
   (ör. J1–J2 arasındaki koaks + bükümlü çift → 2 damarlı tek parça).
2. En çok bağlantılı konektör kök seçilir, genişlik öncelikli aramayla kapsayan
   ağaç kurulur.
3. En ağır dal zinciri **ana yol** olarak yatay ve düz çizilir; ondan ayrılan
   dallar, çakışmayan şeritlere sırayla yukarı ve aşağı yerleştirilir. Şerit
   yüksekliği alt ağaçtaki uç sayısına göre ayrılır, bu yüzden dallar hiçbir
   derinlikte üst üste binmez.
4. Yatay konumlar gerçek uzunluklarla ölçeklenir (alt ve üst sınırlı), böylece
   uzun parçalar çizimde de uzun görünür.

### Çevrimler ve kopuk demetler artık atlanmıyor
- Demet topolojisi her zaman ağaç değildir; ortak bir noktada birleşen dallar
  **çevrim** oluşturur (örnek projede 3 tane). Bu hatlar artık çizimin altında
  ayrı şeritlere **dik açılı hatlar** olarak çiziliyor ve bilgi notu veriliyor.
- Birbirine bağlı olmayan parçalar **"AYRI DEMET n"** başlığıyla alt alta ayrı
  çizimler olarak üretiliyor.

### Diğer iyileştirmeler
- Her demet parçasının üzerine **uzunluk ve damar sayısı** yazılıyor.
- Hat üstü varlıklar (dallanma noktası, ek noktası, diyot, topraklama) demet
  üzerinde kendi sembolleriyle, referans adları ve balon numaralarıyla çiziliyor.
- Uç varlıkların yanına referans + açıklama yazılıyor; kökten her uca toplam
  uzunluk ölçü zinciri olarak veriliyor.
- Tuval genişliği içeriğe göre hesaplanıyor — çizim panelde ve PDF'te daha
  büyük görünüyor (örnek projede yatay doluluk %63 → %80).

### Doğrulama
21 yeni test (`tests/assembly-test.js`): her demet parçasının ve her varlığın
çizimde yer alması, uzunluk/damar bilgilerinin eşleşmesi, çevrimli topoloji,
kopuk demetler, uzun zincir, 10 dallı yıldız, aynı konektör içinde köprü kablo,
taşınmış v1 projesi ve dal çakışmaması. Toplam **150 test** geçiyor.

---

## [2.2.0] - 2026-08-18 — Faz 3: Konektör yüz (face) diyagramı

### Yüz diyagramı motoru (`render/face.js`)
Konektörün kavite yerleşimi artık gerçek geometrisiyle çiziliyor ve pin
numaraları kavitelerin üzerine yazılıyor.

| Yerleşim | Geometri |
|---|---|
| Dairesel (MIL / Circular) | Altıgen kafes üzerinde merkeze en yakın N kavite — gerçek insert düzenlerinin yapısı (1, 7, 19, 37 … merkezli altıgen sayılar) |
| D-Sub — 2 sıra | Kaydırmalı iki sıra + D biçimli kabuk (9 = 5+4, 25 = 13+12, 37 = 19+18) |
| D-Sub HD — 3 sıra | Yüksek yoğunluk (HD-15 = 5+5+5) |
| Micro-D | Dar adımlı iki sıra |
| Dikdörtgen Izgara | Molex / Deutsch / header; zikzak (IDC) sırası desteklenir |
| Koaksiyel | Tek merkez kontak + dış iletken halkası |

### Görünüş yönü — kontakt tarafı / lehim tarafı
- **Kontakt tarafı (mating / front):** konektöre eşleşme yüzünden bakış.
- **Lehim tarafı (rear / wire side):** kablo tarafından bakış — **yatay ayna**.
- Aynalama yalnızca konumları çevirir; **pin numaraları değişmez**.
- Hangi taraftan bakıldığı çizimin üzerine her zaman kırmızı olarak yazılır
  (`KONTAKT TARAFINDAN GÖRÜNÜŞ` / `LEHİM TARAFINDAN GÖRÜNÜŞ — AYNA`), böylece
  imalatta sağ–sol karışıklığı önlenir.
- Görünüş yönü konektör bazında ya da tüm proje için topluca değiştirilebilir.

### Diyagram üzerindeki bilgiler
- **Doluluk durumu:** bağlı kaviteler yeşil, boş kaviteler beyaz.
- **Pim / soket ayrımı:** pim içi dolu nokta, soket içi boş halka olarak çizilir.
- **Gövde (SH) rozeti:** gövdesi olan konektörlerde ekran bağlantısı ayrı bir
  rozetle gösterilir ve bağlı olup olmadığı renklenir.
- **Anahtarlama (keying) işareti:** dairesel kabuklarda kutup göstergesi çizilir.
- Kavite üzerine gelindiğinde sinyal adı, kontak boyutu ve bağlantı durumu
  ipucu olarak görünür.
- Altta kavite sayısı, gövde boyutu, keying ve cinsiyet özeti.

### Arayüz
- **Yeni "Konektör Yüzleri" sayfası:** projedeki tüm konektörlerin yüz
  diyagramları kart düzeninde; kavite doluluk oranı, görünüş yönünü çevirme ve
  doğrudan düzenlemeye geçiş.
- **Denetçide "Konektör Yüzü" bölümü:** canlı diyagram, yerleşim seçici ve
  görünüş yönü düğmeleri. Diyagramdaki bir kaviteye tıklandığında ilgili pin
  satırı işaretlenir, görünür alana kaydırılır ve sinyal alanı odaklanır.

### PDF çıktısı
- Yeni **"Konektör Yüz Diyagramları ve Pin Tabloları"** sayfası: her konektör
  için yüz çizimi + kavite / sinyal / kontak boyutu / kontak P/N / AWG / renk /
  karşı uç tablosu. Sayfa başına 3 konektör; konektör sayısına göre çoğalır.
- Sayfa numaralandırması dinamik hale getirildi: başlıktaki numara, antetteki
  "SAYFA n / N" değeri ve toplam sayfa sayısı artık her durumda tutarlı.
  (Yeni sayfa eklenirken eski sabit indeksler kaydığı için başlıklar yanlış
  numara gösteriyordu — düzeltildi.)
- Konektörü olmayan projelerde yüz sayfası hiç üretilmez.

### Doğrulama
36 yeni birim testi (altıgen kafes halka yapısı, D-Sub sıra dağılımı, aynalama
doğruluğu, etiket korunumu, doluluk / pim-soket / gövde / keying işaretleri,
128 kaviteye kadar ölçeklenme, tüm kütüphane kayıtlarının çizilebilirliği) +
Faz 1 ve Faz 2'nin 93 testi regresyon olarak yeniden çalıştırıldı.
Toplam **129 test**, tarayıcı arayüz doğrulaması ve Electron açılış kontrolü.

---

## [2.1.0] - 2026-08-18 — Faz 2: Pin numaralandırma motoru, kontak ve crimp veritabanı

### Pin numaralandırma motoru (`core/numbering.js`)
Bir konektörün kavite etiketleri artık seçilebilir şemalarla üretilir:

| Şema | Çıktı |
|---|---|
| Sayısal | 1, 2, 3, 4 … |
| Alfabetik — MIL | A, B, C, D, E, F, G, H, **J**, K … (**I, O, Q, S, X, Z atlanır**), 20 harf bitince AA, AB, AC … |
| Alfabetik — Tam | A … Z, AA, AB … |
| Sıra Harfi + Sütun No | A1, A2, A3 … B1, B2 … (sıra uzunluğu ayarlanabilir) |
| Özel Liste | Kullanıcının girdiği etiketler (ör. TX+, TX−, RX+, RX−) |

- **Sıralama seçenekleri:** satır öncelikli, sütun öncelikli, zikzak/IDC
  (1-2 / 3-4 karşılıklı), dairesel saat yönü ve saat yönünün tersi.
  Zikzak ve ters çevirme anında uygulanır; dairesel sıralamalar Faz 3'teki
  yüz diyagramı geometrisiyle birlikte devreye girer.
- **Ön ek / son ek / başlangıç değeri** desteği (ör. `P1`, `P2` … veya 10'dan başlama).
- **Kavite grupları:** karışık kontak boyutlu konektörler için kavite aralıklarına
  ayrı şema, başlangıç, ön ek ve kontak boyutu atanır. Tipik kullanım:
  ilk 4 kavite güç (size 16, harf etiketli), kalanlar sinyal (size 22D, sayısal).
  Yeni eklenen grup, numaralandırmayı bir öncekinin bittiği yerden sürdürür.
- **Doğrulama:** çakışan ve boş pin etiketleri denetçide uyarı olarak gösterilir.
- Denetçide **canlı önizleme** ve "Şemayı Pinlere Uygula" düğmesi.
- Gövde (shell) pini numaralandırmadan etkilenmez, her zaman `SH` kalır.

### Kontak ve kıvırma aleti veritabanı (`data/contacts.js`)
- M39029 kontak boyutları (23, 22D, 20, 16, 12, 8, 4, 0) için AWG aralığı,
  akım kapasitesi, pim / soket parça numarası, M22520 kıvırma aleti ve pozisyoner.
- **AWG → kontak boyutu önerisi:** kablo denetçisinde AWG seçildiğinde uygun
  kontak boyutu, akım kapasitesi ve kıvırma aleti gösterilir.
- **Uyumsuzluk denetimi:** pine bağlı kablonun AWG'si ile seçilen kontak boyutu
  uyuşmuyorsa pin tablosunda ilgili hücre işaretlenir ve uyarı listelenir.
- **"Kontakları bağlı kablo AWG'sinden doldur"** toplu işlemi — her pine boyut,
  parça numarası ve kıvırma aleti atar.
- Konektörün cinsiyetine göre pim veya soket parça numarası seçilir.
- BOM'daki kontak satırları artık AWG aralığını ve kıvırma aleti / pozisyoner
  bilgisini taşır; parça numarası girilmemişse referans tablodan tamamlanır.

### Kütüphane
- Kütüphane kayıtları artık numaralandırma şemasını da taşır ve konektöre
  uygulandığında pin etiketleri otomatik üretilir: MIL-DTL-38999 ailesi harf,
  D-Sub / Deutsch / Molex sayısal, IDC header zikzak, koaksiyel tek kontak (`C`).

### Not
Kontak tablosu tasarım kolaylığı için sunulan bir referanstır; nihai parça,
alet ve pozisyoner seçimi konektör üreticisinin veri sayfasından doğrulanmalıdır.
Bu uyarı denetçide de gösterilir.

### Doğrulama
37 yeni birim testi (etiket üretimi, MIL harf atlama, gruplar, çakışma tespiti,
kontak uyumu, kütüphane entegrasyonu, taşıma uyumluluğu) + Faz 1'in 56 testi
regresyon olarak yeniden çalıştırıldı. Arayüz tarayıcıda doğrulandı.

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
