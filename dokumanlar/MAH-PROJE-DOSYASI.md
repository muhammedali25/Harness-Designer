# Yerel proje dosyaları — WIREx 2.21

**Dosya → Bilgisayara Kaydet** tüm mevcut projeyi `.mah` dosyası olarak verir. Şema, konektörler, damar bağlantıları, renkler, kesim boyları, aksesuarlar, revizyon geçmişi, BOM ve diğer proje verileri dosyada kalır.

Dosya adı otomatik oluşur:

`Şerit_Kablo_Rev-A_2026-09-09_18-20-35-142_a1b2c3d4-1.mah`

Sırasıyla **proje adı, revizyon, kaydetme günü, saat-dakika-saniye-milisaniye, kısa rastgele kimlik ve oturum sayacı** bulunur. Saat bilgisayarın yerel saatidir. Antetteki proje tarihi dosyanın içinde korunur; dosya adındaki zaman yedeğin alındığı andır. Aynı milisaniyede yapılan kayıtlar da ayrı ad alır. Türkçe harfler korunur; dosya adında kullanılamayan işaretler sadeleştirilir. Revizyon girilmemişse `Rev-belirsiz` yazılır.

Tarayıcıda dosya normal indirme yoluyla alınır. Tarayıcının indirme ayarına göre doğrudan İndirilenler'e kaydedilir veya klasör sorulur; Masaüstü seçmek için indirmede konum sorma ayarını kullanın. Electron'da kayıt penceresi Masaüstü klasörünü önerir ve başka klasör seçilebilir.

**Dosya → Bilgisayardan Aç** ile `.mah` dosyasını seçin. Eski `.json`/`.hwproj.json` dosyaları da açılır. Revizyon karşılaştırma bu uzantıları kabul eder. Dosya açmadan önce kaydedilmemiş değişiklik için mevcut onay gösterilir; bozuk veya desteklenmeyen dosya açık projeyi değiştirmez.

Yerel yedek almak sunucudaki projenin kimliğini veya sonraki **Kaydet** hedefini değiştirmez. Bilgisayardan açılan proje ise ayrı yerel çalışma olarak açılır; önceki sunucu projesinin üzerine yazılmaz. Sunucuda yeni proje oluşturmak için **Farklı Kaydet → Sunucu** kullanılabilir.

`.mah`, mevcut proje şemasının UTF-8 JSON gösterimidir; şifreli veya sıkıştırılmış değildir. Kütüphanenin tamamı proje dosyasına eklenmez; seçilmiş parçaların proje üzerindeki özellikleri korunur. Kütüphaneyi taşımak/güncellemek için ayrıca [XML aktarımını](KUTUPHANE-XML.md) kullanın.

Tarayıcı indirme tamamlanmasını uygulamaya güvenilir şekilde bildirmediğinden yerel/sunucu kurtarma yedekleri korunur. **Bilgisayara Kaydet**, otomatik kesinti kurtarmasına ek bir kullanıcı yedeğidir.
