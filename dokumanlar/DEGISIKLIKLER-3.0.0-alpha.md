# EHSİM Harness Designer 3.0.0a

Arayüz adı **3.0.0a**, paket sürümü **3.0.0-alpha**.

## Montaj Çizimi

**Montaj → Montaj Çizimi → Fiziksel Etki** bölümünü açın. Kayıtlı segmenti seçip taslak boyu girin. Ölçü segmenti eksik güzergâhlarda **Segmentleri oluştur** komutu görünür. Bu segmentlerin boyu girilene kadar belirsizdir. Güzergâh ve kesim boyu, ortak kaplama ve malzeme miktarı üzerinden öncesi ve sonrası görünür. Çizimde ilgili güzergâh vurgulanır. Sonucu uygulamak proje geçmişine bir işlem yazar. Çizim üzerinde konum düzenlemesi ve segment ölçüsünün düzenlemesi ayrı işlemlerdir.

Örnek kabul senaryosunda beş bağımsız tel 300 mm ortak gövdeden geçip ayrılır. Boy 360 mm olduğunda segment ölçüsünü kullanan beş güzergâha 60 mm eklenir. Ortak makaron için aynı BOM satırındaki miktar güncellenir. Kesim hesabı, gerekli uç payları tanımlı olduğunda çıkar. Uç eşlemesi fiziksel boy değişikliğinde korunur.

## Tezgâh Modu

**Üretim → Tezgâh Modu** içinde seri numarasına bağlı bir montaj kaydı açın. İş emrinin çizim referansı, revizyonu ve montaj adımları kayıt anındaki değerlerle saklanır. Telin iki ucu, rengi, AWG’si ve bilinen kesim ve soyma ölçüleri adımda yer alır. Konektörün eşleşme ve kablo giriş yüzleri arasında geçiş yapılabilir. Ortak kaplama, ilgili tellerin adımlarına bağlıdır. Operatör kontrolü ve dış ölçüm sonucu kaynağıyla birlikte kaydedilir.

Çizim düzenlemesi sonraki montaj kayıtlarının girdilerini değiştirir. Önceden başlatılmış seri numarasının referans aldığı veriler kayıtta saklanır. Kayıt, ekran ve imalat adımları çevrimdışı çalışır. Fiziksel test tezgâhta yürütülür.

## Dosyalar

`.mah` ve eski `.hwproj.json` dosyaları normal proje açma akışını kullanır. Proje şeması 2’dir. Montaj ölçüsü ve Tezgâh Modu kaydı proje dosyasına kaydedilir. Sunucu veri dizini ve mevcut kullanıcı projeleri dağıtım paketinin dışındadır. [Yerel proje dosyaları](MAH-PROJE-DOSYASI.md)
