/* Harness Designer - Cirris Test sayfası
 *
 * Hesabın tamamı core/cirris.js içindedir (DOM'suz, saf mantık). Bu dosya
 * yalnızca gösterir ve parametre alanlarını yönetir.
 *
 * ============ NE NEREDE SAKLANIR? ============
 *
 * Test profili, pin/adaptör haritası ve bileşen ölçütleri proje ile taşınır.
 * Profili olmayan dosyalarda yerel varsayılanlar kullanılır. Düzenleme veya
 * "Projeye kaydet" işlemi etkin profili proje geçmişine ekler. Kullanıcı
 * varsayılanı yalnız açıkça seçildiğinde localStorage'a yazılır.
 *
 * ============ CİHAZA DOSYA DIŞA AKTARIMI YOK ============
 * Cirris'e program dosyası üretmek, hedef cihazın ve yazılım sürümünün içe
 * aktarma biçimini bilmeyi gerektirir. Kullanıcı bunu henüz bildirmedi;
 * biçimi varsaymak projenin "uydurma veri yok" kuralına aykırı olurdu.
 * Bu turda yalnızca CSV verilir, cihaza elle girilmek üzere.
 *
 * ============ ÇIKTININ ÖNÜNDEKİ İKİ FARKLI ŞEY ============
 * CSV düğmesine basıldığında sırayla iki şey çalışır ve ikisi FARKLI işler
 * görür — biri diğerinin yerine geçmez:
 *
 *   KAPI (core/exportgate.js — HExportGate.checkCirris) ENGELLER. Tasarım
 *   ölçülemez ya da hatalıysa dosya HİÇ ÜRETİLMEZ; çıkış yolu düzeltmektir.
 *   BETA AFİŞİ / ONAYI ise CAYDIRIR. Tasarım geçerli olsa bile bu özelliğin
 *   çıktısı doğrulanmamıştır ve kullanıcı bunu bilerek almalıdır.
 *
 * Kapı ÖNCE gelir: bozuk bir tasarım için "beta olduğunu kabul ediyorum" diye
 * sormanın anlamı yoktur, onaylasa bile ortada indirilmeye değer dosya yoktur.
 *
 * ============ BETA İŞARETLEMESİ — NEDEN ÜÇ AYRI YERDE? ============
 *
 * Bu sayfanın çıktısı bir TEST PROGRAMIDIR. Yanlış bir test programının
 * maliyeti, yanlış bir çizimin maliyetinden farklıdır: çizim hatası imalatta
 * göze çarpar, test programı hatası ise hatalı kablajı "GEÇTİ" diye ONAYLAR
 * ve demet doğrulanmış sayılarak sahaya çıkar. Sessiz kalan tek hata türü
 * budur, bu yüzden uyarı tek bir yerde durmaz — çıktının geçtiği HER kapıda
 * tekrarlanır:
 *
 *   (1) SAYFA AFİŞİ (`betaBanner`) — sayfanın en üstünde, süzgeçten ve
 *       tablolardan bağımsız, her koşulda. Kullanıcı sayfaya bakarken görür.
 *   (2) İNDİRME ONAYI (`confirmBeta`) — dosya üretilmeden önce açık bir
 *       onay. Afiş pasiftir, göz onu bir süre sonra görmez olur; onay ise
 *       kullanıcıyı kararın içine sokar ve "görmedim" savunmasını kaldırır.
 *   (3) DOSYANIN İÇİ + DOSYA ADI (`toCsv`, `csvFileName`) — EN ÖNEMLİSİ.
 *       Dosya USB'ye kopyalanıp tezgâha götürüldüğünde ekrandaki afiş onunla
 *       BİRLİKTE GELMEZ. Dosyayı tezgâhta açan operatör bu sayfayı hiç
 *       görmemiş olabilir. Uyarı dosyanın kendisine yazılmazsa, çıktının
 *       BETA olduğu bilgisi dosya bilgisayardan çıkar çıkmaz kaybolur.
 *
 * Metin TEK KAYNAKTAN gelir (aşağıdaki `BETA` sabiti) ve üç yol da onu
 * kullanır. Ayrı ayrı yazılsaydı biri güncellenip diğerleri unutulurdu;
 * o durumda dosyadaki uyarı ekrandakinden daha zayıf kalabilirdi.
 *
 * CSV'YE NİÇİN YORUM SATIRI OLARAK YAZILABİLDİ (biçim araştırması)
 *   Bu CSV bir CİHAZ GİRDİ DOSYASI DEĞİLDİR — bkz. yukarıdaki başlık ve
 *   core/cirris.js'in kendi uyarı bloğu: cihaza program dosyası üretilmiyor.
 *   Dosya, Türkçe Excel yerel ayarı için üretilen bir İNSAN RAPORUDUR
 *   (BOM + ';' ayraç + CRLF, ui/testplan.js ve ui/bom.js ile aynı kalıp) ve
 *   `toCsv` ZATEN dosyanın başında '# ' ile başlayan parametre satırları
 *   yazmaktadır. Yani serbest yorum satırı bu biçimin var olan bir parçasıdır;
 *   uyarıyı başa eklemek hiçbir ayrıştırıcıyı bozmaz.
 *   Cihazın içe aktarma biçimi bilinseydi bu güvenli OLMAYABİLİRDİ; o gün
 *   geldiğinde (cihaz/sürüm bildirilip gerçek dosya çıktısı eklendiğinde)
 *   uyarının o biçime nasıl gireceği YENİDEN kararlaştırılmalıdır — bu
 *   satırlar oraya körlemesine taşınmamalıdır.
 *   Buna rağmen uyarı AYRICA DOSYA ADINA da konur: dosya adı, dosya hiç
 *   açılmadan (USB'de, e-posta ekinde, tezgâhtaki dosya listesinde) görünen
 *   tek alandır ve yanlış dosyanın makineye yüklenmesini açılmadan önce
 *   durdurabilir. İkisi birbirinin yedeğidir, alternatifi değil.
 */
(function () {
  let container, getState, onEdit;
  let params = null;
  let scopeBox = null, mappingTrace = null;
  let resultsBox = null;
  let adapterBox = null;
  let componentBox = null;

  const LS_KEY = 'hd.cirris.params';

  /* ================= BETA uyarısı — TEK KAYNAK =================
   *
   * Afiş, indirme onayı ve CSV başlığı bu dört parçadan kurulur. Metin burada
   * PARÇALI tutulur (tek bir uzun cümle değil), çünkü her yolun biçimi farklı:
   * afiş tek satır akar, onay kutusu satır sonlarıyla ayrılır, CSV'de her
   * parça ayrı bir yorum satırı olur. Tek bir birleşik metin tutulsaydı üç
   * yerden biri onu kendince kırpar ve metinler ayrışırdı.
   *
   * Parçaların sırası bilinçlidir: ÖNCE ne olduğu (title), SONRA neden
   * güvenilmeyeceği (why), SONRA yanlış giderse ne olacağı (risk), EN SONDA
   * ne yapılması gerektiği (rule). Kullanıcı metni yarıda bıraksa bile ilk
   * iki parça "bu çıktıya güvenme" demeye yeter.
   *
   * KISA TUTULMUŞTUR. Uzun uyarı okunmaz; okunmayan uyarı yoktur.
   *
   * METİNDE ÇİFT TIRNAK KULLANILMAZ. Sebep biçimseldir: CSV alanları çift
   * tırnakla sarılır ve içerideki tırnak ikizlenerek kaçışlanır ("" olur).
   * Metinde tırnak olsaydı dosyadaki uyarı, ekrandakinden FARKLI görünürdü —
   * üç yolun aynı metni taşıdığını sınamak da imkânsızlaşırdı. Vurgu için
   * tırnak yerine BÜYÜK HARF kullanılır.
   */
  const BETA = {
    title: 'BETA — DOĞRULANMAMIŞ TEST ÇIKTISI',
    why: 'Bu sayfanın ürettiği direnç limitleri, adaptör/nokta haritası ve bileşen test ' +
      'parametreleri gerçek bir Cirris cihazında DOĞRULANMAMIŞTIR.',
    risk: 'Yanlış nokta eşlemesi veya direnç sınırı, gerçek bir kablaj hatasını gizleyebilir.',
    rule: 'ÜRETİM TESTİNDE KULLANMAYIN. Cihaz modeli, fikstür ve test programı tezgâhta doğrulanmalıdır.'
  };

  /* ================= Çeviri sözlüğü =================
   *
   * Desen ui/bom.js ile aynı: sözlük bu dosyada durur (core/i18n.js bölüm 4),
   * HI18n varsa ona kaydedilir, yoksa yerel yedekten TÜRKÇE okunur —
   * tests/cirris-test.js ve tests/cirrisbeta-test.js bu dosyayı core/i18n.js
   * OLMADAN yükleyip sayfayı gerçekten çizdiriyor; yedeği olmayan bir sözlük
   * o paketlerde ham anahtar basardı.
   *
   * ---- BU DOSYADA NELER ÇEVRİLMEZ VE NEDEN ----
   *
   * (1) CSV ÇIKTISI (toCsv) TEK SATIRI BİLE ÇEVRİLMEZ.
   *     Dosya bir ekran görünümü değil, tezgâha giden sabit bir çalışma
   *     kâğıdıdır: sütun adlarını okuyan Excel tabloları ve değerleri cihaza
   *     elle girecek kişi hep aynı başlıkları bekler. Arayüz dili dosyayı
   *     değiştirseydi aynı projeden iki farklı belge çıkardı.
   *     ui/bom.js'te CSV BELGE diline (docLang) bağlandı; burada hiçbir dile
   *     bağlanmadı ve Türkçe sabitlendi. Fark bilinçlidir: BOM müşteriye giden
   *     bir TESLİM belgesidir, bu dosya ise tezgâhta kalan bir ARA kâğıttır ve
   *     içinde ADP-1:14 gibi cihaz adresleri vardır. Dolayısıyla ekrandaki
   *     'haritada yok' arayüz dilinde, CSV'deki 'haritada yok' TÜRKÇE olur —
   *     addrOf() bu yüzden çevirici işlevi PARAMETRE alır.
   *
   * (2) BETA UYARISI (BETA sabiti) ÇEVRİLMEZ — EKRANDAKİ AFİŞ DÂHİL.
   *     Bunu tercih değil, uyarının TEK KAYNAK olma zorunluluğu belirliyor:
   *     afiş, indirme onayı ve dosyanın içi AYNI metni taşımak zorundadır
   *     (dosya başındaki "üç ayrı yer" notu). Afişi çevirseydik ekrandaki
   *     uyarı ile dosyadaki uyarı iki ayrı metne dönüşürdü; biri güncellenip
   *     öteki unutulduğunda ortaya çıkacak durum tam olarak bu bloğun
   *     engellemek için var olduğu durumdur. Güvenlik metninin dilden bağımsız
   *     durması ayrıca istenir: dosya elden ele dolaşır ve uyarıyı okuyacak
   *     kişi bu ekranı hiç görmemiş olabilir.
   *     ÇEVRİLEN tek parça onay kutusunun SORUSUDUR ('…kabul ediyor musunuz?')
   *     — o bir uyarı değil, kullanıcıdan istenen KARARDIR ve kararın
   *     kullanıcının dilinde sorulması gerekir.
   *
   * (3) ÇEKİRDEKTEN GELEN ADLAR: HCirris.PARAM_DEFS (d.tr/d.hint),
   *     ADAPTER_ISSUE_TR, COMPONENT_TEST_FIELDS (f.tr/f.hint), c.typeTr,
   *     c.modeTr, c.expectTr, c.direction.tr, a.kindTr. Bunların İngilizcesi
   *     core/cirris.js'te YOKTUR; buraya kopyalansaydı iki kopya zamanla
   *     ayrışırdı. İngilizce arayüzde Türkçe kalırlar — bilinen ve bildirilen
   *     sınırdır (ui/bom.js'teki HMass/HCutLength notuyla aynı gerekçe).
   *     DRC bulguları bunun İSTİSNASIDIR: core/drc.js kendi çeviri arayüzünü
   *     veriyor (check({lang}), ruleLabel(id, lang)) ve metin ORADAN okunur;
   *     bulgu metni burada YENİDEN yazılmaz.
   *
   * (4) KULLANICI VERİSİ: Ref Des, konektör adı, sinyal adı, pin numarası,
   *     parça numarası, adaptör adı, nokta numarası.
   */
  const TEXT = {
    tr: {
      /* --- sayfa --- */
      'ui.cirris.title': 'Cirris test hazırlığı',
      'ui.cirris.sub': 'Bağlantı ve ölçüm planını çizim üzerinden hazırlayın.',
      'ui.cirris.csvBtn': 'Tezgâh taslağını indir (CSV · BETA)',
      'ui.cirris.csvBtn.title': 'İnsan tarafından okunabilen çalışma tablosu. BETA, cihazda doğrulanmamıştır.',
      'ui.cirris.intro': 'Cirris, kablajın doğru uçları birbirine bağlayıp bağlamadığını ve ayrı kalması gereken hatların izolasyonunu tezgâhta sınayan cihaz ailesidir.',
      'ui.cirris.noDeviceNote': 'Bu ekran çizimden bir çalışma taslağı hazırlar. Cihaza aktarılabilen program, ölçüm sonucu ve üretim onayı Cirris tezgâhında hazırlanır.',
      'ui.cirris.guide.map': 'Fikstürü eşleştir',
      'ui.cirris.guide.mapText': 'Çizimdeki pinleri, kablajı cihaza bağlayan adaptörün gerçek test noktalarıyla eşleştir.',
      'ui.cirris.guide.review': 'Ölçüm koşullarını kontrol et',
      'ui.cirris.guide.reviewText': 'Süreklilik yolunu, bağlantı paylarını ve varsa diyot veya direnç gibi elemanları incele.',
      'ui.cirris.guide.verify': 'Tezgâhta doğrula',
      'ui.cirris.guide.verifyText': 'Cihaz modeli, fikstür ve proje şartnamesine göre test programını doğrula.',
      'ui.cirris.guide.scopeTitle': 'Süreklilik, izolasyon ve yüksek gerilim farkı',
      'ui.cirris.guide.scopeText': 'Süreklilik beklenen iletken yolu, düşük gerilim izolasyonu ise ayrı kalması gereken noktaları sınar. IR, yalıtım direncini ölçer. DW (hipot), yalıtımın belirli gerilime dayanmasını sınar. Gerilim, süre ve kabul sınırları proje şartnamesi ile cihaz programından gelir.',
      /* --- BETA onayının SORUSU (uyarı metni değil, bkz. yukarıdaki not) --- */
      'ui.cirris.beta.confirmQ': 'Bu dosyanın DOĞRULANMAMIŞ bir taslak olduğunu ve üretim testinde ' +
        'kullanılmayacağını kabul ediyor musunuz?',
      /* --- bildirimler --- */
      'ui.cirris.toast.gateMissing': 'Dışa aktarma denetimi yüklenemedi; CSV üretilmedi.',
      'ui.cirris.toast.gateBlocked': 'CSV üretilmedi — {n} engel var.',
      'ui.cirris.toast.cancelled': 'CSV indirilmedi.',
      'ui.cirris.toast.downloaded': 'Cirris tablosu indirildi — BETA, doğrulanmamıştır.',
      'ui.cirris.toast.paramsReset': 'Cirris parametreleri varsayılana döndü.',
      'ui.cirris.toast.noAuto': 'Yazılacak otomatik numara yok.',
      'ui.cirris.toast.written': '{n} test noktası projeye yazıldı.',
      'ui.cirris.toast.cleared': 'Adaptör / nokta haritası temizlendi.',
      /* --- ağırlık etiketleri (DRC ve adaptör bulguları ortak) --- */
      'ui.cirris.sev.error': 'HATA',
      'ui.cirris.sev.warning': 'UYARI',
      'ui.cirris.sev.info': 'BİLGİ',
      /* --- cihaz adresi yerine geçen notlar (ekran; CSV Türkçe kalır) --- */
      'ui.cirris.addr.manual': 'elle klipslenir',
      'ui.cirris.addr.none': 'adaptörsüz',
      'ui.cirris.addr.unmapped': 'haritada yok',
      /* --- parametre kutusu --- */
      'ui.cirris.params.title': 'Hesap Parametreleri',
      'ui.cirris.params.bench': 'Tezgâh Donanımı',
      'ui.cirris.params.reset': '↺ Varsayılanlara Dön',
      'ui.cirris.params.reset.title': 'Parametreleri modülün gerekçeli varsayılanlarına döndürür. ' +
        'Adaptör / nokta haritasına DOKUNMAZ (o proje verisidir).',
      /* --- test edilebilirlik denetimi --- */
      'ui.cirris.find.title': 'Test Edilebilirlik Denetimi',
      'ui.cirris.find.ok': 'Çizim düzeyinde test edilebilirlik bulgusu yok. Fikstür ve cihaz doğrulaması ayrıca yapılır.',
      'ui.cirris.find.unavailable': 'Test edilebilirlik denetimi çalıştırılamadı.',
      'ui.cirris.find.count': '{n} ağ',
      'ui.cirris.find.more': '… (+{n})',
      'ui.cirris.find.goDrc': 'Kural Denetimi sayfasında aç',
      /* --- adaptör / nokta haritası --- */
      'ui.cirris.ad.title': 'Adaptör / Test Noktası Haritası',
      'ui.cirris.ad.hint': 'Adaptör, kablajı test cihazına bağlayan ara parçadır. Yerel nokta numarası adaptör içindeki sırayı gösterir. Cihaz noktası fiziksel fikstür eşlemesinden girilir. Harita proje dosyasıyla taşınır.',
      'ui.cirris.ad.empty': 'Konektör yok. Blok Şema sayfasında konektör eklediğinizde adaptör haritası burada üretilir.',
      'ui.cirris.ad.card.cap': ' · kapasite {n}',
      'ui.cirris.ad.card.title': 'En yüksek nokta: {max}, elle atanmış: {manual}',
      'ui.cirris.ad.card.noCap': ' · kapasite girilmedi, denetim yapılmadı',
      'ui.cirris.ad.noStored': 'Bu projede henüz kayıtlı nokta ataması yok; tablodaki numaraların tamamı ÖNERİDİR. ' +
        '"Önerilen numaraları projeye yaz" düğmesi bunları sabitler, ondan sonra otomatik atama ' +
        'onlara dokunmaz.',
      'ui.cirris.ad.ok': 'Yerel numaralarda çakışma veya bilinen kapasite aşımı yok.',
      'ui.cirris.ad.noCapHint': 'Adaptör kapasitesi girilmediği için kapasite aşımı DENETLENMEDİ. Değer uydurulmaz: ' +
        'Cirris adaptörleri farklı nokta sayılarında gelir, yukarıdaki "Adaptör nokta sayısı" ' +
        'alanına tezgâhınızdaki donanımın değerini girin.',
      'ui.cirris.ad.apply': '✓ Önerilen numaraları projeye yaz',
      'ui.cirris.ad.apply.title': 'Tablodaki otomatik numaraları projeye kaydeder; bundan sonra elle atanmış sayılırlar.',
      'ui.cirris.ad.clear': '↺ Haritayı temizle',
      'ui.cirris.ad.clear.title': 'Kayıtlı adaptör adlarını ve nokta atamalarını siler; tablo tümüyle otomatiğe döner.',
      /* --- harita tablosu --- */
      'ui.cirris.ad.col.conn': 'Konektör',
      'ui.cirris.ad.col.pin': 'Pin',
      'ui.cirris.ad.col.signal': 'Sinyal',
      'ui.cirris.ad.col.adapter': 'Adaptör',
      'ui.cirris.ad.col.point': 'Yerel nokta',
      'ui.cirris.ad.col.physical': 'Cihaz noktası',
      'ui.cirris.ad.physicalHelp': '{pin} için fikstürden doğrulanacak cihaz noktası',
      'ui.cirris.ad.physicalEmpty': 'Eşlenmedi',
      'ui.cirris.ad.isolated': '{mapped}/{total} kablosuz pin için cihaz noktası girildi. Bu pinler olası yanlış bağlantıların denetimine adaydır.',
      'ui.cirris.ad.clearPrompt': 'Projedeki yerel ve fiziksel nokta eşlemeleri temizlensin mi? İşlem geri alınabilir.',
      'ui.cirris.ad.col.state': 'Durum',
      'ui.cirris.ad.shell': ' (gövde)',
      'ui.cirris.ad.unwired.title': 'Bu pinde kablo yok. Yine de haritalanır: Cirris izolasyon ' +
        'denetimi haritada olmayan bir noktaya kaçmış teli göremez.',
      'ui.cirris.ad.autoPh': '{id} (otomatik)',
      'ui.cirris.ad.adapterInput.title': 'Bu konektörün takıldığı adaptör. Aynı plakayı paylaşan konektörlere ' +
        'AYNI adı verin; nokta numaraları adaptör içinde benzersizdir.',
      'ui.cirris.ad.pointManual.title': 'Elle atanmış nokta. Alanı boşaltırsanız otomatik numaraya döner.',
      'ui.cirris.ad.pointAuto.title': 'Otomatik öneri ({n}). Buraya yazarsanız numara sabitlenir ve ' +
        'otomatik atama bu numaraya dokunmaz.',
      'ui.cirris.src.manual': 'elle',
      'ui.cirris.src.auto': 'otomatik',
      /* --- gömülü bileşen parametreleri --- */
      'ui.cirris.comp.title': 'Gömülü Bileşen Test Parametreleri',
      'ui.cirris.comp.hint': 'Yıldızlı alanları elemanın veri sayfası ve ölçüm koşuluyla doldurun. Örneğin diyotun ters dayanma gerilimi, ileri yön ölçümünde kullanılmaz. İki bacak da test fikstüründen erişilebilir olmalıdır.',
      'ui.cirris.comp.empty': 'Projede hat üstü eleman yok; tanımlanacak bileşen test parametresi de yok.',
      'ui.cirris.comp.card.total': 'hat üstü eleman',
      'ui.cirris.comp.card.ready': 'tanımlı',
      'ui.cirris.comp.card.blocking': 'tamamlanmamış bileşen',
      'ui.cirris.comp.banner': '{n} bileşen için test koşulu veya erişim noktası eksik.',
      'ui.cirris.comp.col.name': 'Eleman',
      'ui.cirris.comp.col.expect': 'Beklenen Davranış',
      'ui.cirris.comp.col.dir': 'Yön',
      'ui.cirris.comp.col.legs': 'Bacaklar (adaptör:nokta)',
      'ui.cirris.comp.col.params': 'Test Parametreleri',
      'ui.cirris.comp.col.state': 'Durum',
      'ui.cirris.comp.noDir': 'yönsüz',
      'ui.cirris.comp.dir.title': '{dir} — yön eleman tipinden türetildi, ayrıca sorulmaz.',
      'ui.cirris.comp.leg.none': '{num} → erişim noktası yok',
      'ui.cirris.comp.ph.sug': 'değerden okunabilen: {v} — doğrulayın',
      'ui.cirris.comp.ph.need': 'veri sayfasından girilmelidir',
      'ui.cirris.comp.takeSug': '↧ {v} (değerden al)',
      'ui.cirris.comp.takeSug.title': '"{v}" alanından KESİN olarak okunabildi. Otomatik ' +
        'yazılmaz; onaylamak için tıklayın.',
      'ui.cirris.comp.noParams': 'parametre gerekmez',
      'ui.cirris.comp.blocking': 'Test bilgisi eksik',
      'ui.cirris.comp.advisory': 'test koşulu eksik',
      'ui.cirris.comp.ready': '✓ tanımlı',
      /* --- ağ tablosu --- */
      'ui.cirris.net.col.no': '#',
      'ui.cirris.net.col.net': 'Ağ / Sinyal',
      'ui.cirris.net.col.access': 'Erişim Noktaları',
      'ui.cirris.net.col.wires': 'Damar',
      'ui.cirris.net.col.length': 'Toplam Uzunluk',
      'ui.cirris.net.col.awg': 'AWG',
      'ui.cirris.net.col.ohm': 'Yol Direnci',
      'ui.cirris.net.col.contact': 'Kontak',
      'ui.cirris.net.col.limit': 'Tasarım tahmini',
      'ui.cirris.net.col.fixture': 'Ölçüm paylarıyla tahmin',
      'ui.cirris.net.col.fixtureTitle': 'Seçilen ölçüm yöntemi ve girilen ölçüm paylarıyla hesaplanan taslak değer.',
      'ui.cirris.net.col.comp': 'Bileşen',
      'ui.cirris.net.noAccess': 'yok',
      'ui.cirris.net.ap.title': '{kind} · bağlantı: {probe} · {addr}',
      'ui.cirris.net.ap.titleNoAdapter': '{kind} · bağlantı: {probe} · adaptöre takılmaz',
      'ui.cirris.net.breakout': '+{n} dallanma',
      'ui.cirris.net.breakout.title': 'Dallanma noktasından sonraki fiziksel kablo devamı çizimden kesin olarak belirlenemiyor.',
      'ui.cirris.net.path.title': 'Ölçüm yolu: {a} ↔ {b}. En yüksek toplam limiti veren yolun 20 °C iletken direnci.',
      'ui.cirris.net.path.copperTitle': 'Ölçüm yolu: {a} ↔ {b}. 20 °C’deki en yüksek iletken direnci.',
      'ui.cirris.net.seg.title': 'Ölçülebilir bir yol yok; bu, ağdaki kabloların toplam iletken direncidir.',
      'ui.cirris.net.limit.noContact': 'Kontak direnci payı girilmedi; limit uydurulmaz.',
      'ui.cirris.net.limit.noAccess': 'İki erişim noktası yok; ölçülecek yol tanımlı değil.',
      'ui.cirris.net.limit.noWire': 'Kablo verisi eksik.',
      'ui.cirris.net.limit.parallel': 'Paralel veya çevrimli ağ: tek yol hesabıyla eşdeğer direnç ve test limiti üretilemez.',
      'ui.cirris.net.comp.title': 'Bu ağda hat üstü eleman bacağı var; saf iletken direnci ölçüme esas değildir.',
      'ui.cirris.sum.nets': 'elektriksel ağ',
      'ui.cirris.sum.measurable': 'iki veya daha çok çizim ucu',
      'ui.cirris.sum.withLimit': 'tasarım tahmini hesaplandı',
      'ui.cirris.sum.fixtureMapped': 'fikstür eşlemesi girilen ağ',
      'ui.cirris.fixture.incomplete': 'Ölçüm paylarıyla hesaplama için ölçüm yöntemini ve aşağıdaki tezgâh verilerini girin.',
      'ui.cirris.fixture.method': 'Direnç ölçüm yöntemi',
      'ui.cirris.fixture.unknown': 'Belirtilmedi',
      'ui.cirris.fixture.two': '2 telli ölçüm',
      'ui.cirris.fixture.four': '4 telli (Kelvin) ölçüm',
      'ui.cirris.fixture.hint': '2 telli ölçümde fikstür ve ölçü kabloları dirence eklenebilir. Kelvin bağlantısında ölçüm noktalarını doğrulayın. Eşleşen kontakların direnci, cihaz çözünürlüğü ve belirsizliği dikkate alınır.',
      'ui.cirris.fixture.findings': 'Ölçüm kapsamı bulguları ({n})',
      'ui.cirris.addr.physical': 'Cihaz {point}',
      'ui.cirris.addr.proposed': '{addr} · yerel öneri',
      'ui.cirris.addr.entered': '{addr} · yerel atama',
      'ui.cirris.sum.withComponent': 'bileşen içeren',
      'ui.cirris.res.noContact': '⚠ Kontak direnci payı girilmediği için üst limit HESAPLANMADI. Bu değer bilinçli olarak ' +
        'uydurulmamıştır: kullanacağınız kontağın veri sayfasındaki milivolt düşümünü test akımına ' +
        'bölerek elde edin ve yukarıdaki alana girin. Alan doldurulduğu anda tablo güncellenir.',
      'ui.cirris.res.noTemp': 'Sıcaklık düzeltmesi UYGULANMADI: direnç tablosu 20 °C içindir. Ölçümü belirgin farklı bir ' +
        'sıcaklıkta yapıyorsanız "Ölçüm sıcaklığı" alanını doldurun.',
      'ui.cirris.res.empty': 'Elektriksel ağ yok. Blok Şema sayfasında konektörler arasına kablo çizdiğinizde bu tablo dolar.',
      /* --- denetim kapısı kipi --- */
      'ui.cirris.gate.titleBlocked': 'Cirris tezgâh taslağı üretilemez',
      'ui.cirris.gate.titleOk': 'Tezgâh taslağı incelemesi',
      'ui.cirris.gate.leadBlocked': 'Çalışma taslağını indirebilmek için aşağıdaki {n} engeli giderin.',
      'ui.cirris.gate.leadOk': 'Taslak indirilebilir. Aşağıdaki {n} bulguyu tezgâh doğrulamasından önce inceleyin.',
      'ui.cirris.gate.sec.test': 'Ölçülemez — test edilebilirlik engelleri',
      'ui.cirris.gate.sec.other': 'Diğer engeller — düzeltilmeden çıktı üretilmez',
      'ui.cirris.gate.sec.warn': 'Uyarılar — çıktıyı durdurmaz',
      'ui.cirris.gate.fixAntet': 'Antette düzelt',
      'ui.cirris.gate.goDrc': 'Denetime git',
      'ui.cirris.gate.proceed': 'Devam Et',
      'ui.cirris.gate.close': 'Kapat',
      'ui.cirris.gate.cancel': 'Vazgeç'
    },
    en: {
      /* --- sayfa --- */
      'ui.cirris.title': 'Cirris test preparation',
      'ui.cirris.sub': 'Plan connections and measurements from the drawing.',
      'ui.cirris.csvBtn': 'Download bench worksheet (CSV · BETA)',
      'ui.cirris.csvBtn.title': 'A human-readable worksheet. BETA, with no hardware validation.',
      'ui.cirris.intro': 'Cirris is a family of testers for checking that a harness joins the intended points and keeps separate circuits isolated.',
      'ui.cirris.noDeviceNote': 'This page prepares a worksheet from the drawing. The executable test program, measurements and production approval belong to the test bench.',
      'ui.cirris.guide.map': 'Map the fixture',
      'ui.cirris.guide.mapText': 'Match drawing pins to the real test points on the adapter connecting the harness to the tester.',
      'ui.cirris.guide.review': 'Review measurement conditions',
      'ui.cirris.guide.reviewText': 'Review the expected paths, resistance allowances and embedded parts such as diodes or resistors.',
      'ui.cirris.guide.verify': 'Verify on the bench',
      'ui.cirris.guide.verifyText': 'Verify the program against the tester model, fixture and project specification.',
      'ui.cirris.guide.scopeTitle': 'Continuity, isolation and high voltage',
      'ui.cirris.guide.scopeText': 'Continuity checks an expected conductive path. Low-voltage isolation checks that separate points remain separate. IR measures insulation resistance. DW (hipot) tests whether insulation withstands a specified voltage. Obtain the voltage, dwell time and acceptance limits from the project specification and verified program.',
      'ui.cirris.find.unavailable': 'The testability check could not run.',
      'ui.cirris.ad.col.physical': 'Tester point',
      'ui.cirris.ad.physicalHelp': 'Tester point for {pin}, to be checked against the fixture',
      'ui.cirris.ad.physicalEmpty': 'Unmapped',
      'ui.cirris.ad.isolated': '{mapped}/{total} unwired pins have a tester point. These pins are candidates for unintended-connection checks.',
      'ui.cirris.ad.clearPrompt': 'Clear local and physical point mappings in this project? You can undo this change.',
      'ui.cirris.net.col.fixture': 'Estimate including measurement allowances',
      'ui.cirris.net.col.fixtureTitle': 'Draft value calculated from the selected method and entered measurement allowances.',
      'ui.cirris.sum.fixtureMapped': 'nets with fixture points entered',
      'ui.cirris.fixture.incomplete': 'Select a method and enter the bench data below to calculate an estimate with measurement allowances.',
      'ui.cirris.fixture.method': 'Resistance measurement method',
      'ui.cirris.fixture.unknown': 'Unspecified',
      'ui.cirris.fixture.two': '2-wire measurement',
      'ui.cirris.fixture.four': '4-wire (Kelvin) measurement',
      'ui.cirris.fixture.hint': 'In 2-wire measurement, fixtures and leads can add resistance. Verify the sense points in a Kelvin connection. Include mating contact resistance, tester resolution and uncertainty.',
      'ui.cirris.fixture.findings': 'Measurement coverage findings ({n})',
      'ui.cirris.addr.physical': 'Tester {point}',
      'ui.cirris.addr.proposed': '{addr} · local suggestion',
      'ui.cirris.addr.entered': '{addr} · local assignment',
      'ui.cirris.beta.confirmQ': 'Do you accept that this file is an UNVERIFIED draft and will not be used ' +
        'in production testing?',
      /* --- bildirimler --- */
      'ui.cirris.toast.gateMissing': 'The export check could not be loaded; no CSV was produced.',
      'ui.cirris.toast.gateBlocked': 'No CSV produced — {n} blocker(s).',
      'ui.cirris.toast.cancelled': 'CSV was not downloaded.',
      'ui.cirris.toast.downloaded': 'Cirris table downloaded — BETA, unverified.',
      'ui.cirris.toast.paramsReset': 'Cirris parameters restored to defaults.',
      'ui.cirris.toast.noAuto': 'No automatic number to write.',
      'ui.cirris.toast.written': '{n} test point(s) written to the project.',
      'ui.cirris.toast.cleared': 'Adapter / point map cleared.',
      /* --- ağırlık etiketleri --- */
      'ui.cirris.sev.error': 'ERROR',
      'ui.cirris.sev.warning': 'WARNING',
      'ui.cirris.sev.info': 'INFO',
      /* --- cihaz adresi yerine geçen notlar --- */
      'ui.cirris.addr.manual': 'clipped manually',
      'ui.cirris.addr.none': 'no adapter',
      'ui.cirris.addr.unmapped': 'not in the map',
      /* --- parametre kutusu --- */
      'ui.cirris.params.title': 'Calculation Parameters',
      'ui.cirris.params.bench': 'Bench Hardware',
      'ui.cirris.params.reset': '↺ Restore Defaults',
      'ui.cirris.params.reset.title': 'Restores the parameters to the module\'s reasoned defaults. ' +
        'DOES NOT TOUCH the adapter / point map (that is project data).',
      /* --- test edilebilirlik denetimi --- */
      'ui.cirris.find.title': 'Testability Check',
      'ui.cirris.find.ok': 'No drawing-level testability findings. Fixture and tester validation are separate steps.',
      'ui.cirris.find.count': '{n} net(s)',
      'ui.cirris.find.more': '… (+{n})',
      'ui.cirris.find.goDrc': 'Open on the Design Rule Check page',
      /* --- adaptör / nokta haritası --- */
      'ui.cirris.ad.title': 'Adapter / Test Point Map',
      'ui.cirris.ad.hint': 'An adapter connects the harness to the tester. A local point is an adapter position. Enter actual tester points from the physical fixture map. This map travels with the project file.',
      'ui.cirris.ad.empty': 'No connector. Once you add connectors on the Block Diagram page, the adapter map is produced here.',
      'ui.cirris.ad.card.cap': ' · capacity {n}',
      'ui.cirris.ad.card.title': 'Highest point: {max}, manually assigned: {manual}',
      'ui.cirris.ad.card.noCap': ' · capacity not entered, not checked',
      'ui.cirris.ad.noStored': 'This project has no stored point assignment yet; every number in the table is a SUGGESTION. ' +
        'The "Write suggested numbers to the project" button fixes them, after which automatic assignment ' +
        'leaves them alone.',
      'ui.cirris.ad.ok': 'No local-number conflict or known capacity overflow.',
      'ui.cirris.ad.noCapHint': 'Capacity overflow was NOT CHECKED because the adapter capacity was not entered. The value is ' +
        'not invented: Cirris adapters come with different point counts, enter the value of your own bench hardware in ' +
        'the "Adapter point count" field above.',
      'ui.cirris.ad.apply': '✓ Write suggested numbers to the project',
      'ui.cirris.ad.apply.title': 'Saves the automatic numbers in the table to the project; from then on they count as manually assigned.',
      'ui.cirris.ad.clear': '↺ Clear the map',
      'ui.cirris.ad.clear.title': 'Deletes the stored adapter names and point assignments; the table returns fully to automatic.',
      /* --- harita tablosu --- */
      'ui.cirris.ad.col.conn': 'Connector',
      'ui.cirris.ad.col.pin': 'Pin',
      'ui.cirris.ad.col.signal': 'Signal',
      'ui.cirris.ad.col.adapter': 'Adapter',
      'ui.cirris.ad.col.point': 'Local point',
      'ui.cirris.ad.col.state': 'State',
      'ui.cirris.ad.shell': ' (shell)',
      'ui.cirris.ad.unwired.title': 'There is no wire in this cavity. It is mapped anyway: a Cirris insulation ' +
        'check cannot see a wire that has strayed to a point outside the map.',
      'ui.cirris.ad.autoPh': '{id} (automatic)',
      'ui.cirris.ad.adapterInput.title': 'The adapter this connector is fitted to. Give connectors sharing the same plate ' +
        'the SAME name; point numbers are unique within an adapter.',
      'ui.cirris.ad.pointManual.title': 'Manually assigned point. If you clear the field it returns to the automatic number.',
      'ui.cirris.ad.pointAuto.title': 'Automatic suggestion ({n}). If you type here the number is fixed and ' +
        'automatic assignment will not touch it.',
      'ui.cirris.src.manual': 'manual',
      'ui.cirris.src.auto': 'automatic',
      /* --- gömülü bileşen parametreleri --- */
      'ui.cirris.comp.title': 'Embedded Component Test Parameters',
      'ui.cirris.comp.hint': 'Fill the starred fields using the component datasheet and the measurement conditions. For example, a diode’s reverse voltage rating does not describe its forward measurement. Both legs must be accessible through the fixture.',
      'ui.cirris.comp.empty': 'There is no in-line component in the project; there is no component test parameter to define either.',
      'ui.cirris.comp.card.total': 'in-line component(s)',
      'ui.cirris.comp.card.ready': 'defined',
      'ui.cirris.comp.card.blocking': 'incomplete components',
      'ui.cirris.comp.banner': '{n} component(s) are missing test conditions or access points.',
      'ui.cirris.comp.col.name': 'Component',
      'ui.cirris.comp.col.expect': 'Expected Behaviour',
      'ui.cirris.comp.col.dir': 'Direction',
      'ui.cirris.comp.col.legs': 'Legs and test endpoints',
      'ui.cirris.comp.col.params': 'Test Parameters',
      'ui.cirris.comp.col.state': 'State',
      'ui.cirris.comp.noDir': 'non-directional',
      'ui.cirris.comp.dir.title': '{dir} — direction is derived from the component type, not asked separately.',
      'ui.cirris.comp.leg.none': '{num} → no access point',
      'ui.cirris.comp.ph.sug': 'readable from the value: {v} — verify',
      'ui.cirris.comp.ph.need': 'must be taken from the datasheet',
      'ui.cirris.comp.takeSug': '↧ {v} (take from value)',
      'ui.cirris.comp.takeSug.title': 'Read UNAMBIGUOUSLY from the "{v}" field. It is not written ' +
        'automatically; click to confirm.',
      'ui.cirris.comp.noParams': 'no parameter needed',
      'ui.cirris.comp.blocking': 'Test data incomplete',
      'ui.cirris.comp.advisory': 'test condition missing',
      'ui.cirris.comp.ready': '✓ defined',
      /* --- ağ tablosu --- */
      'ui.cirris.net.col.no': '#',
      'ui.cirris.net.col.net': 'Net / Signal',
      'ui.cirris.net.col.access': 'Access Points',
      'ui.cirris.net.col.wires': 'Conductors',
      'ui.cirris.net.col.length': 'Total Length',
      'ui.cirris.net.col.awg': 'AWG',
      'ui.cirris.net.col.ohm': 'Path Resistance',
      'ui.cirris.net.col.contact': 'Contacts',
      'ui.cirris.net.col.limit': 'Design estimate',
      'ui.cirris.net.col.comp': 'Component',
      'ui.cirris.net.noAccess': 'none',
      'ui.cirris.net.ap.title': '{kind} · connection: {probe} · {addr}',
      'ui.cirris.net.ap.titleNoAdapter': '{kind} · connection: {probe} · not fitted to an adapter',
      'ui.cirris.net.breakout': '+{n} breakout',
      'ui.cirris.net.breakout.title': 'The physical wire continuation beyond the breakout cannot be determined from the drawing alone.',
      'ui.cirris.net.path.title': 'Measurement path: {a} ↔ {b}. Conductor resistance at 20 °C for the path with the highest total limit.',
      'ui.cirris.net.path.copperTitle': 'Measurement path: {a} ↔ {b}. Highest conductor resistance at 20 °C.',
      'ui.cirris.net.seg.title': 'There is no measurable path; this is the total conductor resistance of the cables in the net.',
      'ui.cirris.net.limit.noContact': 'The contact resistance allowance was not entered; the limit is not invented.',
      'ui.cirris.net.limit.noAccess': 'There are not two access points; no path to measure is defined.',
      'ui.cirris.net.limit.noWire': 'Cable data is missing.',
      'ui.cirris.net.limit.parallel': 'Parallel or cyclic network: a single-path calculation cannot provide equivalent resistance or a test limit.',
      'ui.cirris.net.comp.title': 'This net has an in-line component leg; pure conductor resistance is not the basis of the measurement.',
      'ui.cirris.sum.nets': 'electrical net(s)',
      'ui.cirris.sum.measurable': 'measurable (≥2 access)',
      'ui.cirris.sum.withLimit': 'limit suggested',
      'ui.cirris.sum.withComponent': 'containing a component',
      'ui.cirris.res.noContact': '⚠ The upper limit was NOT CALCULATED because the contact resistance allowance was not entered. ' +
        'This value was deliberately not invented: divide the millivolt drop on the datasheet of the contact you will use by the ' +
        'test current and enter it in the field above. The table updates as soon as the field is filled.',
      'ui.cirris.res.noTemp': 'Temperature correction was NOT APPLIED: the resistance table is for 20 °C. If you measure at a ' +
        'markedly different temperature, fill in the "Measurement temperature" field.',
      'ui.cirris.res.empty': 'No electrical net. Once you draw cables between connectors on the Block Diagram page this table fills up.',
      /* --- denetim kapısı kipi --- */
      'ui.cirris.gate.titleBlocked': 'The Cirris worksheet cannot be exported',
      'ui.cirris.gate.titleOk': 'Bench worksheet review',
      'ui.cirris.gate.leadBlocked': 'Resolve the {n} blockers below before downloading the worksheet.',
      'ui.cirris.gate.leadOk': 'The worksheet can be downloaded. Review the {n} findings below before bench validation.',
      'ui.cirris.gate.sec.test': 'Unmeasurable — testability blockers',
      'ui.cirris.gate.sec.other': 'Other blockers — no output until fixed',
      'ui.cirris.gate.sec.warn': 'Warnings — do not stop the output',
      'ui.cirris.gate.fixAntet': 'Fix in the title block',
      'ui.cirris.gate.goDrc': 'Go to the check',
      'ui.cirris.gate.proceed': 'Continue',
      'ui.cirris.gate.close': 'Close',
      'ui.cirris.gate.cancel': 'Cancel'
    }
  };

  let REGISTERED = false;
  function ensureRegistered() {
    if (REGISTERED || typeof window === 'undefined' || !window.HI18n) return;
    HI18n.register(TEXT);
    REGISTERED = true;
  }
  function localText(key, lang, vars) {
    const map = TEXT[lang] || TEXT.tr;
    const tpl = Object.prototype.hasOwnProperty.call(map, key) ? map[key]
      : (Object.prototype.hasOwnProperty.call(TEXT.tr, key) ? TEXT.tr[key] : key);
    if (!vars) return tpl;
    return String(tpl).replace(/\{([A-Za-z0-9_]+)\}/g, (m, n) =>
      (Object.prototype.hasOwnProperty.call(vars, n) ? String(vars[n] == null ? '' : vars[n]) : m));
  }
  /* ARAYÜZ metni — ekran */
  function T(key, vars) {
    if (typeof window !== 'undefined' && window.HI18n) { ensureRegistered(); return HI18n.t(key, vars); }
    return localText(key, 'tr', vars);
  }
  /* CSV metni — HER ZAMAN TÜRKÇE, arayüz dilinden bağımsız.
   * HI18n.d() KULLANILMAZ: bu dosya belge diline de bağlı değildir (yukarıdaki
   * not, madde 1). Yerel sözlükten okunur ki HI18n hiç yüklenmemişken de aynı
   * metni versin — dosyanın içeriği ortamdan etkilenmemelidir. */
  function CSVT(key, vars) { return localText(key, 'tr', vars); }
  function uiLang() {
    if (typeof window !== 'undefined' && window.HI18n && HI18n.getUiLang) return HI18n.getUiLang();
    return 'tr';
  }

  ensureRegistered();

  /* ================= Küçük yardımcılar ================= */

  function h(tag, cls, text) {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }

  /* Türkçe ondalık ayracı virgüldür. */
  function tr(v, digits) {
    if (v == null || !isFinite(v)) return '—';
    return Number(v).toFixed(digits).replace('.', ',');
  }

  function ohm(v) { return v == null ? '—' : tr(v, 4) + ' Ω'; }

  function mm(v) { return v == null ? '—' : tr(v, 0) + ' mm'; }

  /* localStorage yoksa / bozuksa varsayılanlarla devam edilir; hiçbir koşulda
   * hata fırlatmaz. */
  function loadParams() {
    let raw = null;
    try { raw = localStorage.getItem(LS_KEY); } catch (e) { raw = null; }
    let obj = null;
    if (raw) { try { obj = JSON.parse(raw); } catch (e) { obj = null; } }
    return HCirris.normalizeParams(obj || HCirris.DEFAULTS);
  }

  function saveParams() {
    try { localStorage.setItem(LS_KEY, JSON.stringify(params)); return true; } catch (e) { return false; }
  }

  function profileParams(state) {
    const saved = state?.cirrisProfile;
    return saved?.version === 1 && saved.params && typeof saved.params === 'object' && !Array.isArray(saved.params)
      ? HCirris.normalizeParams(saved.params) : null;
  }

  function configuredParams(state) {
    return profileParams(state) || loadParams();
  }

  function saveProjectParams(next) {
    const state = getState();
    params = HCirris.normalizeParams(next);
    if (JSON.stringify(profileParams(state)) !== JSON.stringify(params)) {
      state.cirrisProfile = { version: 1, params: { ...params } };
      if (onEdit) onEdit('cirris-params-project');
    }
    refreshAnalysis();
  }

  /* ================= CSV ================= */

  /* ui/testplan.js ve ui/bom.js ile aynı kalıp: BOM işareti + noktalı virgül
   * ayraç (Türkçe Excel yerel ayarı) + CRLF. */
  /* Erişim noktası → cihaz adresi ('ADP-1:14'). Konektör olmayan uçlarda
   * adaptör yoktur: topraklama saplaması ve serbest uç terminaline test
   * kablosu elle klipslenir. */
  function pointIndex(res) {
    const map = new Map();
    ((res.adapters && res.adapters.rows) || []).forEach((r) => {
      map.set(r.connId + ':' + r.pinId, r);
    });
    return map;
  }

  /* `tx` çeviriciyi ÇAĞIRAN verir: ekran T() geçer (arayüz dili), toCsv ise
   * CSVT() geçer (her zaman Türkçe). İki ayrı işlev yazmak yerine parametre
   * seçildi çünkü adres kurma mantığı tek satır bile ayrışmamalıdır — asıl
   * değer ('ADP-1:14') zaten dilsizdir, yalnız yerine geçen not değişir. */
  function addrOf(map, ap, tx) {
    if (!ap || !ap.ref || ap.ref.kind !== 'connector' || !ap.ref.pinId) {
      return tx(ap && ap.probe === 'manuel' ? 'ui.cirris.addr.manual' : 'ui.cirris.addr.none');
    }
    const r = map.get(ap.ref.refId + ':' + ap.ref.pinId);
    if (!r) return tx('ui.cirris.addr.unmapped');
    if (r.physicalPoint != null && r.mappingStatus === 'entered') {
      return tx('ui.cirris.addr.physical', { point: r.physicalPoint });
    }
    return tx(r.source === 'manual' && !r.adapterAuto ? 'ui.cirris.addr.entered' : 'ui.cirris.addr.proposed',
      { addr: r.logicalAddress || (r.adapterId + ':' + r.point) });
  }

  function componentEndpoints(leg, map, tx) {
    if (!leg.accessRefs) return leg.accessPoints;
    return leg.accessRefs.map((a) => a.label + ' [' + addrOf(map, a, tx) + ']');
  }

  function toCsv(state, analysis, draft) {
    const res = analysis || HCirris.analyze(state, params);
    const esc = (v) => {
      const original = String(v == null ? '' : v);
      const safe = typeof v === 'string' && /^(?:[\t\r\n]|\s*[=+@-])/u.test(original) ? "'" + original : original;
      return '"' + safe.replace(/"/g, '""') + '"';
    };
    const row = (arr) => arr.map(esc).join(';');
    const dec = (v) => (v == null ? '' : String(v).replace('.', ','));
    const lines = [];
    const pmap = pointIndex(res);
    const meta = (state && state.meta) || {};
    const ad = res.adapters || { rows: [], adapters: [], issues: [] };
    const cm = res.components || { rows: [], issues: [] };

    /* ---- BETA uyarısı: dosyanın MUTLAK BAŞINDA ----
     *
     * Parametrelerin bile ÜSTÜNDE durur, çünkü okuma sırası önem sırasıdır:
     * dosyayı Excel'de açan kişinin göreceği ilk satır, sayılara güvenip
     * güvenmeyeceğini söylemelidir. Parametreleri okuyup uyarıyı ıskalayan
     * bir sıralama, uyarıyı hiç yazmamakla aynı kapıya çıkar.
     *
     * Çerçeve satırları göz içindir: '#' ile başlayan satırların hepsi aynı
     * göründüğünden, uyarı blok olarak ayrılmazsa parametre listesinin bir
     * satırı sanılır. */
    const rule = '# ' + new Array(69).join('=');
    lines.push(row([rule]));
    lines.push(row(['# ' + BETA.title]));
    lines.push(row(['# ' + BETA.why]));
    lines.push(row(['# ' + BETA.risk]));
    lines.push(row(['# ' + BETA.rule]));
    lines.push(row([rule]));
    lines.push('');

    /* Parametreler dosyanın başına yazılır: sayının hangi varsayımla üretildiği
     * dosyadan ayrılmasın. */
    lines.push(row(['# Cirris süreklilik testi — önerilen üst limitler']));
    lines.push(row(['# Doküman No', meta.drawingNumber]));
    lines.push(row(['# Revizyon No', meta.revision]));
    if (window.HDrcConfig) lines.push(row(['# Montaj kapsamı', HDrcConfig.assemblyScope(state, 'tr')]));
    const scope = reportScope(state, res, 'tr');
    lines.push(row(['# Proje', scope.name]));
    lines.push(row(['# Test kapsamı', scope.group]));
    lines.push(row(['# Profil kaynağı', profileParams(state) ? 'Proje profili' : 'Yerel varsayılanlar']));
    lines.push(row(['# Çıktı türü', 'İnsan tarafından okunur tezgâh taslağı']));
    lines.push(row(['# Cihaz / yazılım / fikstür doğrulaması', 'Yapılmadı']));
    lines.push(row(['# Tasarım tahmini hesaplanan ağlar', res.summary.withLimit + '/' + res.summary.netCount]));
    lines.push(row(['# Fiziksel eşleme girilen konektör pinleri',
      ad.rows.filter((r) => r.mappingStatus === 'entered').length + '/' + ad.rows.length]));
    if (draft) {
      lines.push(row(['# Yerel numara önerileri', draft.suggestedPointCount + '/' + draft.pointCount]));
      lines.push(row(['# Eksik bileşen sayısı', draft.blockingComponentCount]));
    }
    lines.push(row(['# Kontak direnci payı (mΩ/kontak)',
      res.params.contactMilliOhm == null ? 'GİRİLMEDİ — limit hesaplanmadı' : res.params.contactMilliOhm]));
    lines.push(row(['# Ölçüm / imalat payı (%)', res.params.tolerancePct]));
    lines.push(row(['# Örgü / kaplama düzeltmesi (×)', res.params.strandFactor]));
    lines.push(row(['# Ölçüm sıcaklığı (°C)',
      res.params.tempC == null ? 'düzeltme uygulanmadı (tablo 20 °C)' : res.params.tempC]));
    lines.push(row(['# Adaptör nokta sayısı',
      res.params.adapterPoints == null ? 'GİRİLMEDİ — kapasite denetlenmedi' : res.params.adapterPoints]));
    lines.push(row(['# Ölçüm yöntemi', res.params.measurementMethod || 'Belirtilmedi']));
    lines.push(row(['# Fikstür artığı (mΩ)', res.params.fixtureMilliOhm]));
    lines.push(row(['# Ölçüm belirsizliği (mΩ)', res.params.meterUncertaintyMilliOhm]));
    lines.push(row(['# Cihaz çözünürlüğü (mΩ)', res.params.meterResolutionMilliOhm]));
    lines.push(row(['# Bu dosya cihaz programı DEĞİLDİR. Tezgâh doğrulamasında başvuru tablosudur.']));
    lines.push('');

    /* ---- 1) Ağ tablosu (v2.11.0) + cihaz adresi sütunları ---- */
    lines.push(row(['# 1) AĞ TABLOSU — direnç limitleri']));
    lines.push(row(['#', 'Ağ', 'Sinyal', 'Erişim Noktaları', 'Erişim Noktaları (adaptör:nokta)',
      'Ölçüm Yolu', 'Ölçüm Yolu (adaptör:nokta)', 'Damar', 'Toplam Uzunluk (mm)',
      'AWG', 'Yol Direnci (Ω)', 'Ağ Toplam İletken Direnci (Ω)', 'Kontak Sayısı',
      'Tasarım Tahmini (Ω)', 'Ölçüm Paylarıyla Tahmin (Ω)', 'Bileşen', 'Not']));

    res.nets.forEach((n, i) => {
      lines.push(row([
        i + 1,
        n.label,
        n.signals.join(' / '),
        n.accessPoints.map((a) => a.label).join(' · '),
        n.accessPoints.map((a) => addrOf(pmap, a, CSVT)).join(' · '),
        n.pathFrom ? (n.pathFrom.label + ' ↔ ' + n.pathTo.label) : '',
        n.pathFrom ? (addrOf(pmap, n.pathFrom, CSVT) + ' ↔ ' + addrOf(pmap, n.pathTo, CSVT)) : '',
        n.wireCount,
        n.totalLengthMm == null ? '' : n.totalLengthMm,
        n.awgList.join(' / '),
        dec(n.pathOhm),
        dec(n.segmentOhm),
        n.contactCount == null ? '' : n.contactCount,
        dec(n.limitOhm),
        dec(n.fixtureAdjustedOhm),
        n.hasComponent ? 'VAR — ' + n.componentPoints.map((c) => c.label).join(', ') : 'yok',
        n.notes.join(' ')
      ]));
    });

    /* ---- 2) Adaptör / test noktası haritası ---- */
    lines.push('');
    lines.push(row(['# 2) ADAPTÖR / TEST NOKTASI HARİTASI']));
    lines.push(row(['# Yerel numaralar adaptör içi konumu gösterir. Cihaz noktası fiziksel fikstürden girilir.']));
    ad.adapters.forEach((a) => {
      lines.push(row(['# Adaptör ' + a.id, a.connectors.join(' + '), a.pointCount + ' nokta',
        'en yüksek nokta: ' + a.maxPoint,
        a.capacity == null ? 'kapasite girilmedi' : ('kapasite: ' + a.capacity + (a.over ? ' — AŞILDI' : ''))]));
    });
    lines.push(row(['Konektör', 'Konektör Adı', 'Pin', 'Sinyal', 'Kabloya Bağlı',
      'Adaptör', 'Nokta', 'Kaynak', 'Uyarı', 'Fiziksel Cihaz Noktası', 'Fiziksel Eşleme']));
    ad.rows.forEach((r) => {
      lines.push(row([
        r.refDes, r.connName, r.pinNum, r.signal,
        r.wired ? 'evet' : 'hayır (izolasyon için haritalanır)',
        r.adapterId, r.point,
        r.source === 'manual' ? 'elle' : 'otomatik',
        r.issues.map((k) => HCirris.ADAPTER_ISSUE_TR[k] || k).join(' / '),
        r.physicalPoint,
        r.mappingStatus === 'entered' ? 'girildi · tezgâhta doğrulanacak' : 'eşlenmedi'
      ]));
    });

    /* ---- 3) Gömülü bileşen test parametreleri ---- */
    lines.push('');
    lines.push(row(['# 3) GÖMÜLÜ BİLEŞEN TEST PARAMETRELERİ']));
    lines.push(row(['# Boş bırakılmış değerler UYDURULMAMIŞTIR; eleman veri sayfasından girilmelidir.']));
    lines.push(row(['Ref Des', 'Tip', 'Değer', 'Sınıf', 'Beklenen Davranış', 'Yön',
      'Bacaklar ve ölçüm uçları', 'İleri Gerilim (V)', 'Beklenen Direnç (Ω)', 'Tolerans (%)',
      'Test Notu', 'Durum']));
    cm.rows.forEach((c) => {
      const legs = c.legs.map((l) => l.num + '→' + (l.accessPoints.length
        ? componentEndpoints(l, pmap, CSVT).join(' | ')
        : 'erişim noktası yok')).join('  ');
      lines.push(row([
        c.refDes, c.typeTr, c.value, c.modeTr, c.expectTr,
        c.direction.text || 'yönsüz', legs,
        c.fields.indexOf('forwardV') < 0 ? 'ilgisiz' : (c.test.forwardV || 'GİRİLMEDİ'),
        c.fields.indexOf('expectedOhm') < 0 ? 'ilgisiz' : (c.test.expectedOhm || 'GİRİLMEDİ'),
        c.fields.indexOf('tolerancePct') < 0 ? 'ilgisiz' : (c.test.tolerancePct || 'GİRİLMEDİ'),
        c.test.note,
        c.blocking || c.executionBlocking ? 'Test bilgisi veya erişim eksik' : (c.advisory.length ? 'test koşulu eksik' : 'tanımlı')
      ]));
    });

    /* ---- 4) Bulgular ---- */
    const all = ad.issues.concat(cm.issues, res.coverageIssues || []);
    lines.push('');
    lines.push(row(['# 4) BULGULAR']));
    if (!all.length) lines.push(row(['—', 'Adaptör haritası ve bileşen tanımlarında bulgu yok.']));
    all.forEach((f) => {
      lines.push(row([
        f.severity === 'error' ? 'HATA' : (f.severity === 'warning' ? 'UYARI' : 'BİLGİ'),
        f.tr || f.id || f.code, f.message
      ]));
    });
    if (res.measurement) {
      const invalidParams = res.measurement.issues || [];
      const missingParams = res.measurement.missing || [];
      for (const def of (HCirris.MEASUREMENT_PARAM_DEFS || [])) {
        if (invalidParams.includes(def.key)) lines.push(row(['UYARI', def.tr, 'Geçersiz ölçüm verisi']));
        else if (missingParams.includes(def.key)) lines.push(row(['BİLGİ', def.tr, 'Ölçüm verisi girilmedi']));
      }
    }

    return '﻿' + lines.join('\r\n');
  }

  /* ================= BETA kapıları =================
   *
   * Afiş `warn-banner` sınıfını kullanır (kendi kutu stili icat edilmedi);
   * `cirris-beta-banner` yalnızca rengi warn'dan danger'a çeker. Gerekçe:
   * sayfada ZATEN bir warn-banner var ("kontak direnci payı girilmedi").
   * İkisi aynı renkte olsaydı BETA uyarısı, düzeltilebilir bir eksiklik
   * uyarısıyla aynı ağırlıkta görünürdü — oysa biri alan doldurunca kaybolur,
   * diğeri özelliğin durumudur ve kaybolmaz.
   */
  function betaBanner() {
    return h('div', 'warn-banner cirris-beta-banner',
      '⚠ ' + BETA.title + ' — ' + BETA.why + ' ' + BETA.risk + ' ' + BETA.rule);
  }

  /* Dosya üretilmeden önceki onay. app.js'teki window.confirm kalıbıyla aynı.
   *
   * Metin "Emin misiniz?" DEĞİLDİR: boş bir soruya kullanıcı ne onayladığını
   * bilmeden "evet" der ve onay bir tıklama gürültüsüne dönüşür. Burada soru,
   * neyi kabul ettiğini açıkça söyledikten SONRA sorulur.
   *
   * confirm YOKSA DOSYA ÜRETİLMEZ (fail closed, core/exportgate.js ile aynı
   * ilke). Onay alınamayan bir ortamda dosyayı yine de vermek, kapıyı hiç
   * koymamakla aynı şeydir; sessizce onaysız indirmektense indirmemek yeğdir. */
  function confirmBeta() {
    if (typeof window.confirm !== 'function') return false;
    return window.confirm(
      BETA.title + '\n\n' +
      BETA.why + '\n' +
      BETA.risk + '\n\n' +
      BETA.rule + '\n\n' +
      /* Uyarının kendisi ÇEVRİLMEZ (tek kaynak), ama kullanıcıdan istenen
       * KARAR onun dilinde sorulur: anlamadığı bir dilde onay tıklatmak,
       * onayı yeniden bir tıklama gürültüsüne çevirirdi. */
      T('ui.cirris.beta.confirmQ'));
  }

  /* ================= Denetim kapısı kipi =================
   *
   * BETA işareti CAYDIRIR, kapı ENGELLER — ikisi farklı işler görür ve biri
   * diğerinin yerine geçmez. Afiş "bu çıktıya güvenme" der; kapı, tasarımın
   * kendisi ölçülemez durumdayken dosyanın hiç üretilmemesini sağlar.
   *
   * SIRA: önce KAPI, sonra BETA onayı. Bozuk ya da ölçülemez bir tasarım için
   * "beta olduğunu kabul ediyorum" diye sormanın anlamı yoktur — kullanıcı
   * onaylasa bile ortada indirilmeye değer bir dosya yoktur. Onay, ancak
   * çıktının teknik olarak geçerli olduğu durumda anlamlı bir karardır.
   *
   * Kip app.js'teki showExportGate DESENİNİ izler (aynı .modal-* / .drc-*
   * sınıfları, engel varken "indir" düğmesinin HİÇ OLMAMASI). Onu çağırmaz:
   * app.js bu turda bu ajanın dosyası değildir ve showExportGate özeldir.
   */

  /* Bulgu odak hedefine gitme. app.js'teki focusGateTarget IIFE içinde
   * kapalıdır; buradan erişilemez. Bu yüzden kullanıcının kendisinin
   * tıklayacağı yollar kullanılır: sekme için HApp.switchTab, antet için
   * antet düğmesine tıklamak. Kabuk davranışı böylece tek yerde kalır —
   * app.js'in iç işleyişi buradan taklit edilmez. */
  function goToFocus(focus) {
    if (!focus) return;
    if (focus.type === 'tab') {
      if (window.HApp && HApp.switchTab) HApp.switchTab(focus.tab);
      return;
    }
    if (focus.type === 'antet') {
      const open = document.getElementById('btnAntet');
      if (open && open.click) open.click();
      const el = document.getElementById(focus.elId);
      if (el && el.focus) el.focus();
    }
  }

  /* Kapı raporunu gösterir.
   *   engel varsa  : "İndir" düğmesi YOKTUR — çıkış yolu düzeltmektir.
   *   yalnız uyarı : kullanıcı görüp devam edebilir; devam BETA onayına gider.
   * onProceed yalnızca engel yokken çağrılabilir. */
  function showCirrisGate(report, onProceed) {
    const blocked = report.blockers.length > 0;

    const overlay = h('div', 'modal-overlay');
    const box = h('div', 'modal-box');
    box.style.width = '640px';
    overlay.appendChild(box);

    box.appendChild(h('h2', null, T(blocked
      ? 'ui.cirris.gate.titleBlocked'
      : 'ui.cirris.gate.titleOk')));

    /* Giriş metni NİÇİN durdurulduğunu söyler. "3 engel var" tek başına bir
     * bürokrasi cümlesidir; asıl anlaşılması gereken, bu dosyayı MAKİNENİN
     * okuyup uygulayacağıdır. */
    box.appendChild(h('div', 'gate-lead ' + (blocked ? 'sev-error' : 'sev-warning'),
      blocked
        ? T('ui.cirris.gate.leadBlocked', { n: report.blockers.length })
        : T('ui.cirris.gate.leadOk', { n: report.warnings.length })));

    /* Test edilebilirlik bulguları AYRI ve ÖNCE: bu kapının asıl konusu odur.
     * Diğer hatalarla aynı yığında dursalardı, "ağ ölçülemez" satırı bir
     * kablo rengi hatasının arasında kaybolurdu. */
    function section(title, list, sevCls) {
      if (!list.length) return;
      box.appendChild(h('div', 'modal-section-title', title + ' (' + list.length + ')'));
      const group = h('div', 'drc-group ' + sevCls);
      list.forEach((f) => {
        const row = h('div', 'drc-item');
        row.appendChild(h('div', 'drc-msg', f.message));
        if (f.hint) row.appendChild(h('div', 'drc-hint', f.hint));
        if (f.focus) {
          const go = h('button', 'mini-btn',
            T(f.focus.type === 'antet' ? 'ui.cirris.gate.fixAntet' : 'ui.cirris.gate.goDrc'));
          go.addEventListener('click', () => { overlay.remove(); goToFocus(f.focus); });
          row.appendChild(go);
        }
        group.appendChild(row);
      });
      box.appendChild(group);
    }

    const isTest = (f) => f.kind === 'testability';
    section(T('ui.cirris.gate.sec.test'),
      report.blockers.filter(isTest), 'sev-error');
    section(T('ui.cirris.gate.sec.other'),
      report.blockers.filter((f) => !isTest(f)), 'sev-error');
    section(T('ui.cirris.gate.sec.warn'), report.warnings, 'sev-warning');

    const actions = h('div', 'modal-actions');
    const close = () => overlay.remove();

    if (!blocked) {
      const proceed = h('button', null, T('ui.cirris.gate.proceed'));
      proceed.addEventListener('click', () => { close(); onProceed(); });
      actions.appendChild(proceed);
    }
    const cancel = h('button', 'btn-secondary', T(blocked ? 'ui.cirris.gate.close' : 'ui.cirris.gate.cancel'));
    cancel.addEventListener('click', close);
    actions.appendChild(cancel);

    box.appendChild(actions);
    document.body.appendChild(overlay);
    overlay.addEventListener('mousedown', (e) => { if (e.target === overlay) close(); });
    if (cancel.focus) cancel.focus();
  }

  /* Dosya adı da uyarı taşır: dosya açılmadan görünen tek alan budur.
   * Ekleme, uzantıdan ÖNCE ve adın SONUNA gelir; baştaki resim numarası
   * korunur, yoksa dosyalar ada göre sıralandığında hepsi "BETA_" altında
   * toplanır ve resim numarasıyla arama yapılamaz hale gelir.
   * Türkçe karakter KULLANILMAZ (DOGRULANMAMIS): dosya adı FAT32 biçimli bir
   * USB üzerinden tezgâh bilgisayarına geçer ve orada bozulabilir. */
  function csvFileName(state) {
    const meta = (state && state.meta) || {};
    const safePart = (value) => String(value || '').trim().replace(/[^a-z0-9_-]+/gi, '_').slice(0, 80);
    const base = safePart(meta.drawingNumber) || 'harness';
    const revision = safePart(meta.revision);
    return base + (revision ? '_Rev-' + revision : '') + '_Cirris_BETA_DOGRULANMAMIS.csv';
  }

  /* Dosyayı üreten TEK yol. Kapıdan geçtikten SONRA çağrılır; kendisi denetim
   * yapmaz ama BETA onayını sorar — onay, dosyanın son adımıdır.
   *
   * İndirme mantığı bilerek tek bir işlevde toplanmıştır: ikinci bir
   * `a.download` yolu açılırsa kapı ve onay atlanabilir hale gelir ve bu
   * SESSİZ bir kırılma olur (core/exportgate.js'in buildAndSendPdf'i tek
   * yerde tutmasıyla aynı gerekçe). */
  function downloadCsv(file) {
    /* Onay ALINMADAN dosya üretilmez. Blob ve URL onaydan SONRA kurulur:
     * vazgeçilen bir indirmenin arkada nesne bırakmaması için. */
    if (!confirmBeta()) {
      if (window.HApp) HApp.toast(T('ui.cirris.toast.cancelled'));
      return;
    }
    const blob = new Blob([file.csv], { type: 'text/csv;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = file.name;
    a.click();
    if (typeof setTimeout === 'function' && typeof URL.revokeObjectURL === 'function') {
      setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    }
    if (window.HApp) HApp.toast(T('ui.cirris.toast.downloaded'));
  }

  /* ================= Parametre alanları ================= */

  function paramGrid(defs) {
    const grid = h('div', 'cirris-param-grid');
    defs.forEach((d) => {
      const lab = h('label', 'cirris-param');
      const head = h('span', 'cirris-param-head');
      head.appendChild(h('span', 'cirris-param-name', d.tr));
      if (d.unit) head.appendChild(h('span', 'cirris-param-unit', d.unit));
      lab.appendChild(head);

      const inp = document.createElement(d.options ? 'select' : 'input');
      if (d.options) {
        const methodLabels = { '2-wire': 'two', '4-wire': 'four' };
        inp.appendChild(h('option', null, T('ui.cirris.fixture.unknown')));
        inp.children[0].value = '';
        d.options.forEach((entry) => {
          const opt = h('option', null, T('ui.cirris.fixture.' + methodLabels[entry.value]));
          opt.value = entry.value;
          inp.appendChild(opt);
        });
      } else {
        inp.type = 'text';
        inp.inputMode = 'decimal';
        inp.step = String(d.step);
        inp.min = String(d.min);
        if (d.max != null) inp.max = String(d.max);
      }
      inp.value = params[d.key] == null ? '' : String(params[d.key]);
      if (d.placeholder) inp.placeholder = d.placeholder;
      inp.title = d.hint;
      inp.addEventListener('change', () => {
        const raw = inp.value.trim();
        const next = Object.assign({}, params);
        const val = d.options ? (raw || null) : window.HProjectFile?.userDecimal ?
          HProjectFile.userDecimal(raw) : raw === '' ? null : Number(raw.replace(',', '.'));
        if (!d.options && val !== null && (!Number.isFinite(val) || val < d.min || (d.max != null && val > d.max))) {
          inp.setAttribute('aria-invalid', 'true');
          return;
        }
        inp.removeAttribute?.('aria-invalid');
        next[d.key] = val;
        saveProjectParams(next);
        inp.value = params[d.key] == null ? '' : String(params[d.key]);
      });
      lab.appendChild(inp);
      lab.appendChild(h('span', 'cirris-param-hint', d.hint));
      grid.appendChild(lab);
    });
    return grid;
  }

  function buildParams() {
    const box = h('details', 'cirris-params cirris-details');
    box.appendChild(h('summary', 'cirris-params-title', T('ui.cirris.params.title')));
    /* PARAM_DEFS etiketleri (d.tr / d.hint) ÇEKİRDEKTEN gelir ve İngilizcesi
     * yoktur; buraya kopyalanmaz (dosya başındaki çeviri notu, madde 3). */
    box.appendChild(paramGrid(HCirris.PARAM_DEFS));

    box.appendChild(h('div', 'cirris-params-title', T('ui.cirris.params.bench')));
    box.appendChild(paramGrid(HCirris.ADAPTER_PARAM_DEFS));
    box.appendChild(h('div', 'cirris-param-hint cirris-method-hint', T('ui.cirris.fixture.hint')));
    box.appendChild(paramGrid(HCirris.MEASUREMENT_PARAM_DEFS || []));

    const reset = h('button', 'mini-btn', T('ui.cirris.params.reset'));
    reset.title = T('ui.cirris.params.reset.title');
    reset.addEventListener('click', () => {
      saveProjectParams(HCirris.DEFAULTS);
      render();
      if (window.HApp) HApp.toast(T('ui.cirris.toast.paramsReset'));
    });
    const status = h('p', 'cirris-param-hint');
    status.setAttribute('role', 'status');
    const save = h('button', 'mini-btn', uiLang() === 'tr' ? 'Projeye kaydet' : 'Save to Project');
    save.addEventListener('click', () => {
      saveProjectParams(params);
      status.textContent = uiLang() === 'tr' ? 'Profil projeye kaydedildi.' : 'Profile saved to the project.';
    });
    const setDefault = h('button', 'mini-btn', uiLang() === 'tr' ? 'Kullanıcı varsayılanı yap' : 'Use as Personal Default');
    setDefault.addEventListener('click', () => {
      const ok = saveParams();
      status.textContent = uiLang() === 'tr' ? (ok ? 'Kullanıcı varsayılanı güncellendi.' : 'Yerel varsayılan yazılamadı.') :
        (ok ? 'Personal defaults updated.' : 'Personal defaults could not be saved.');
    });
    const applyDefault = h('button', 'mini-btn', uiLang() === 'tr' ? 'Kullanıcı varsayılanını projeye uygula' : 'Apply Personal Default to Project');
    applyDefault.addEventListener('click', () => { saveProjectParams(loadParams()); render(); });
    const actions = h('div', 'panel-actions');
    [save, setDefault, applyDefault, reset].forEach(control => actions.appendChild(control));
    box.appendChild(actions);
    box.appendChild(status);
    return box;
  }

  /* ================= Adaptör / test noktası haritası ================= */

  function issueChips(keys) {
    const wrap = document.createElement('span');
    keys.forEach((k) => {
      const sev = (k === 'nokta-eksik') ? 'warn' : 'err';
      const c = h('span', sev === 'err' ? 'cirris-comp' : 'cirris-ap manual',
        HCirris.ADAPTER_ISSUE_TR[k] || k);
      wrap.appendChild(c);
    });
    return wrap;
  }

  function buildAdapterTable(res) {
    const ad = res.adapters;
    const table = document.createElement('table');
    table.className = 'data-table cirris-table';
    const thead = document.createElement('tr');
    ['conn', 'pin', 'signal', 'adapter', 'point', 'physical', 'state'].forEach((k) => {
      const th = document.createElement('th');
      th.textContent = T('ui.cirris.ad.col.' + k);
      thead.appendChild(th);
    });
    table.appendChild(thead);

    /* Satırlar adaptöre göre gruplu gelir; aynı konektörün satırları bitişiktir.
     * Konektör ve adaptör hücreleri blok başına bir kez, rowSpan ile yazılır. */
    let i = 0;
    while (i < ad.rows.length) {
      let j = i;
      while (j < ad.rows.length &&
        ad.rows[j].connId === ad.rows[i].connId &&
        ad.rows[j].adapterId === ad.rows[i].adapterId) j++;
      const block = ad.rows.slice(i, j);
      block.forEach((r, k) => {
        const trow = document.createElement('tr');
        if (r.issues.length) trow.className = 'cirris-row-untestable';

        if (k === 0) {
          const cConn = document.createElement('td');
          cConn.rowSpan = block.length;
          cConn.appendChild(h('div', 'cirris-net-label', r.refDes));
          if (r.connName) cConn.appendChild(h('div', 'cirris-net-sig', r.connName));
          trow.appendChild(cConn);
        }

        const cPin = document.createElement('td');
        /* r.pinNum KULLANICI VERİSİDİR; yalnız yanındaki not çevrilir. */
        const pinLabel = r.pinNum + (r.isShell ? T('ui.cirris.ad.shell') : '');
        const trace = h('button', 'mini-btn cirris-trace-pin', pinLabel);
        trace.type = 'button';
        trace.setAttribute('aria-label', (uiLang() === 'tr' ? 'Pin izini göster · ' : 'Trace pin · ') + r.label);
        trace.addEventListener('click', () => revealMapping(r));
        cPin.appendChild(trace);
        if (!r.wired) {
          cPin.title = T('ui.cirris.ad.unwired.title');
          cPin.className = 'cirris-faint';
        }
        trow.appendChild(cPin);

        const cSig = document.createElement('td');
        cSig.textContent = r.signal || '—';
        trow.appendChild(cSig);

        if (k === 0) {
          const cAd = document.createElement('td');
          cAd.rowSpan = block.length;
          const ai = document.createElement('input');
          ai.type = 'text';
          ai.className = 'cirris-adapter-id';
          ai.value = r.adapterAuto ? '' : r.adapterId;
          ai.placeholder = T('ui.cirris.ad.autoPh', { id: r.adapterId });
          ai.title = T('ui.cirris.ad.adapterInput.title');
          ai.addEventListener('change', () => {
            const conn = findConn(r.connId);
            if (!conn) return;
            HCirris.setAdapterId(conn, ai.value);
            commit('cirris-adaptor');
          });
          cAd.appendChild(ai);
          trow.appendChild(cAd);
        }

        const cPt = document.createElement('td');
        cPt.className = 'cirris-num';
        const pi = document.createElement('input');
        pi.type = 'number';
        pi.min = '1';
        pi.step = '1';
        /* Nokta alanlarını AYIRT EDİCİ olarak işaretle: sayfadaki parametre
         * kutuları da sayısal ve bir kısmının alt sınırı 1, dolayısıyla
         * "type=number && min=1" ölçütü onları da yakalıyordu. Denetim bu
         * bildirimden yapılır (projedeki data-* doğrulama kancası kalıbı). */
        pi.setAttribute('data-point-input', '1');
        pi.value = r.source === 'manual' ? String(r.point) : '';
        pi.placeholder = String(r.point);
        pi.title = r.source === 'manual'
          ? T('ui.cirris.ad.pointManual.title')
          : T('ui.cirris.ad.pointAuto.title', { n: r.point });
        if (r.source === 'auto') pi.classList.add('inherited');
        pi.addEventListener('change', () => {
          const conn = findConn(r.connId);
          if (!conn) return;
          if (pi.validity?.badInput || (pi.value !== '' && HCirris.pointNo(pi.value) === null)) {
            pi.value = r.source === 'manual' ? String(r.point) : '';
            return;
          }
          HCirris.setPoint(conn, r.pinId, pi.value);
          commit('cirris-nokta');
        });
        cPt.appendChild(pi);
        trow.appendChild(cPt);

        const physicalCell = h('td', 'cirris-num');
        const physical = h('input');
        physical.type = 'number';
        physical.min = '1';
        physical.step = '1';
        physical.value = r.physicalPoint == null ? '' : String(r.physicalPoint);
        physical.placeholder = T('ui.cirris.ad.physicalEmpty');
        physical.setAttribute('aria-label', T('ui.cirris.ad.physicalHelp', { pin: r.label }));
        physical.setAttribute('data-physical-point-input', '1');
        physical.addEventListener('change', () => {
          const conn = findConn(r.connId);
          if (!conn || !HCirris.setPhysicalPoint) return;
          const raw = physical.value;
          if (physical.validity?.badInput || (raw !== '' && HCirris.pointNo(raw) === null)) {
            physical.value = r.physicalPoint == null ? '' : String(r.physicalPoint);
            return;
          }
          HCirris.setPhysicalPoint(conn, r.pinId, raw);
          commit('cirris-fikstur-noktasi');
        });
        physicalCell.appendChild(physical);
        trow.appendChild(physicalCell);

        const cSt = document.createElement('td');
        if (r.issues.length) cSt.appendChild(issueChips(r.issues));
        else cSt.appendChild(h('span', 'cirris-ap' + (r.source === 'auto' ? ' cont' : ''),
          T(r.source === 'manual' ? 'ui.cirris.src.manual' : 'ui.cirris.src.auto')));
        trow.appendChild(cSt);

        table.appendChild(trow);
      });
      i = j;
    }
    return table;
  }

  function findConn(id) {
    const st = getState();
    return (Array.isArray(st && st.connectors) ? st.connectors : []).find((c) => c && c.id === id) || null;
  }

  function findComp(id) {
    const st = getState();
    return (Array.isArray(st && st.components) ? st.components : []).find((c) => c && c.id === id) || null;
  }

  /* Harita ve bileşen parametreleri PROJE VERİSİDİR: düzenleme geçmişe yazılır
   * ve projeyi "kaydedilmemiş" duruma düşürür. */
  function commit(label) {
    if (onEdit) onEdit(label);
    refreshAnalysis();
  }

  function refreshAnalysis() {
    const res = HCirris.analyze(getState(), params);
    refreshScope(res);
    refreshAdapters(res);
    refreshComponents(res);
    refreshResults(res);
  }

  function reportScope(state, analysis, language = uiLang()) {
    const meta = state?.meta || {};
    const tr = language === 'tr';
    const count = analysis?.summary?.netCount ?? 0;
    return {
      name: meta.projectName || '—',
      drawing: meta.drawingNumber || meta.ehsimPartNumber || '—',
      revision: meta.revision || '—',
      assembly: window.HDrcConfig?.assemblyScope(state, language) || (tr ? 'Geçerli proje' : 'Current project'),
      group: (tr ? 'Süreklilik · ' : 'Continuity · ') + count + (tr ? ' ağ' : ' nets')
    };
  }

  function refreshScope(analysis) {
    if (!scopeBox) return;
    const state = getState();
    const scope = reportScope(state, analysis);
    const tr = uiLang() === 'tr';
    scopeBox.innerHTML = '';
    scopeBox.appendChild(h('strong', '', tr ? 'Dışa aktarım kapsamı' : 'Export scope'));
    scopeBox.appendChild(h('span', '', [scope.name, scope.drawing, 'Rev. ' + scope.revision, scope.assembly, scope.group].join(' · ')));
    scopeBox.appendChild(h('span', 'cirris-param-hint', profileParams(state)
      ? (tr ? 'Ayar kaynağı · Proje profili' : 'Settings source · Project profile')
      : (tr ? 'Ayar kaynağı · Kullanıcı varsayılanı' : 'Settings source · Personal default')));
  }

  function revealMapping(row) {
    if (!mappingTrace) return;
    const tr = uiLang() === 'tr';
    mappingTrace.hidden = false;
    mappingTrace.innerHTML = '';
    const chain = h('ol', 'cirris-trace-chain');
    const missing = tr ? 'Eşleme bekliyor' : 'Mapping due';
    const provisional = tr ? ' · Öneri' : ' · Suggested';
    const mapping = row.mappingStatus === 'entered' ? String(row.physicalPoint) : missing;
    for (const [caption, value] of [
      [tr ? 'Çizim pini' : 'Drawing pin', row.label],
      [tr ? 'Adaptör / fikstür noktası' : 'Adapter / fixture point', row.adapterId + ':' + row.point +
        (row.source === 'auto' ? provisional : '')],
      [tr ? 'Kaydedilmiş cihaz kanalı' : 'Recorded tester channel', mapping]
    ]) {
      const card = h('li');
      card.appendChild(h('small', '', caption));
      card.appendChild(h('strong', '', value));
      chain.appendChild(card);
    }
    mappingTrace.appendChild(chain);
    if (row.issues.length) mappingTrace.appendChild(issueChips(row.issues));
  }

  function ambiguousPinLabels(analysis) {
    const labels = new Map();
    for (const row of analysis.adapters?.rows || []) {
      if (!row.wired) continue;
      const key = String(row.label).normalize('NFKC').trim().toUpperCase();
      if (!labels.has(key)) labels.set(key, []);
      labels.get(key).push(row);
    }
    const tr = uiLang() === 'tr';
    return Array.from(labels.values()).filter(rows => rows.length > 1).map(rows => ({
      kind: 'testability',
      message: (tr ? 'Belirsiz test pini · ' : 'Ambiguous test pin · ') + rows[0].label,
      hint: tr ? 'Bağlı pinlerin çizim etiketlerini benzersiz yapın.' : 'Give the wired pins unique drawing labels.'
    }));
  }

  function scrollTable(table) {
    const frame = h('div', 'cirris-table-scroll');
    frame.appendChild(table);
    return frame;
  }

  function refreshAdapters(res) {
    if (!adapterBox) return;
    const ad = res.adapters;
    adapterBox.innerHTML = '';

    adapterBox.appendChild(h('div', 'cirris-params-title', T('ui.cirris.ad.title')));
    adapterBox.appendChild(h('div', 'cirris-param-hint', T('ui.cirris.ad.hint')));

    if (!ad.rows.length) {
      adapterBox.appendChild(h('div', 'empty-note', T('ui.cirris.ad.empty')));
      return;
    }

    /* Adaptör özeti */
    const bar = h('div', 'cirris-summary');
    ad.adapters.forEach((a) => {
      const c = h('div', 'cirris-sum-card' + (a.over ? ' warn' : (a.manualCount ? ' good' : ' muted')));
      c.appendChild(h('div', 'cirris-sum-n', String(a.pointCount)));
      /* a.id ve a.connectors KULLANICI VERİSİDİR — çevrilmez, aralarındaki
       * bağlaçlar dilsizdir. */
      c.appendChild(h('div', 'cirris-sum-l', a.id + ' · ' + a.connectors.join(' + ') +
        (a.capacity == null ? '' : T('ui.cirris.ad.card.cap', { n: a.capacity }))));
      c.title = T('ui.cirris.ad.card.title', { max: a.maxPoint, manual: a.manualCount }) +
        (a.capacity == null ? T('ui.cirris.ad.card.noCap') : '');
      bar.appendChild(c);
    });
    adapterBox.appendChild(bar);

    if (!ad.summary.storedCount) {
      adapterBox.appendChild(h('div', 'panel-hint', T('ui.cirris.ad.noStored')));
    }

    const errs = ad.issues.filter((f) => f.severity === 'error');
    const warns = ad.issues.filter((f) => f.severity === 'warning');
    [].concat(errs, warns).forEach((f) => {
      const b = h('div', 'cirris-finding sev-' + (f.severity === 'error' ? 'error' : 'warning'));
      const head = h('div', 'cirris-finding-head');
      head.appendChild(h('span', 'drc-sev-tag sev-' + f.severity,
        T('ui.cirris.sev.' + (f.severity === 'error' ? 'error' : 'warning'))));
      /* f.tr ve f.message core/cirris.js'ten HAZIR METİN olarak gelir ve
       * İngilizcesi yoktur (bkz. çeviri notu, madde 3). */
      head.appendChild(h('span', 'cirris-finding-name', f.tr || f.id));
      b.appendChild(head);
      b.appendChild(h('div', 'cirris-finding-msg', f.message));
      adapterBox.appendChild(b);
    });
    if (!errs.length && !warns.length) {
      adapterBox.appendChild(h('div', 'cirris-ok', T('ui.cirris.ad.ok')));
    }
    if (ad.capacity == null) {
      adapterBox.appendChild(h('div', 'panel-hint', T('ui.cirris.ad.noCapHint')));
    }

    const singlePoints = res.singlePoints || [];
    if (singlePoints.length) {
      adapterBox.appendChild(h('div', 'panel-hint', T('ui.cirris.ad.isolated', {
        mapped: singlePoints.filter((point) => point.fixtureStatus === 'entered').length,
        total: singlePoints.length
      })));
    }
    for (const issue of ambiguousPinLabels(res)) {
      adapterBox.appendChild(h('div', 'cirris-finding sev-error', issue.message + ' · ' + issue.hint));
    }
    mappingTrace = h('section', 'cirris-mapping-trace');
    mappingTrace.hidden = true;
    mappingTrace.setAttribute('aria-live', 'polite');
    adapterBox.appendChild(mappingTrace);
    adapterBox.appendChild(scrollTable(buildAdapterTable(res)));

    const tools = h('div', 'panel-actions');
    const apply = h('button', 'mini-btn', T('ui.cirris.ad.apply'));
    apply.title = T('ui.cirris.ad.apply.title');
    apply.addEventListener('click', () => {
      const st = getState();
      let n = 0;
      ad.rows.forEach((r) => {
        if (r.source !== 'auto') return;
        const conn = (Array.isArray(st.connectors) ? st.connectors : []).find((c) => c && c.id === r.connId);
        if (!conn) return;
        if (r.adapterAuto) HCirris.setAdapterId(conn, r.adapterId);
        HCirris.setPoint(conn, r.pinId, r.point);
        n++;
      });
      if (!n) { if (window.HApp) HApp.toast(T('ui.cirris.toast.noAuto')); return; }
      commit('cirris-harita-yaz');
      if (window.HApp) HApp.toast(T('ui.cirris.toast.written', { n: n }));
    });
    tools.appendChild(apply);

    const clear = h('button', 'mini-btn', T('ui.cirris.ad.clear'));
    clear.title = T('ui.cirris.ad.clear.title');
    clear.addEventListener('click', () => {
      if (typeof window.confirm === 'function' && !window.confirm(T('ui.cirris.ad.clearPrompt'))) return;
      const st = getState();
      (Array.isArray(st.connectors) ? st.connectors : []).forEach((c) => {
        if (!c) return;
        const ta = HCirris.ensureAdapter(c);
        if (!ta) return;
        ta.adapterId = '';
        ta.pointMap = {};
        ta.physicalPointMap = {};
      });
      commit('cirris-harita-temizle');
      if (window.HApp) HApp.toast(T('ui.cirris.toast.cleared'));
    });
    tools.appendChild(clear);
    adapterBox.appendChild(tools);
  }

  /* ================= Gömülü bileşen test parametreleri ================= */

  function buildComponentTable(cm, pmap) {
    const table = document.createElement('table');
    table.className = 'data-table cirris-table';
    const thead = document.createElement('tr');
    ['name', 'expect', 'dir', 'legs', 'params', 'state'].forEach((k) => {
      const th = document.createElement('th');
      th.textContent = T('ui.cirris.comp.col.' + k);
      thead.appendChild(th);
    });
    table.appendChild(thead);

    cm.rows.forEach((c) => {
      const trow = document.createElement('tr');
      if (c.blocking || c.executionBlocking) trow.className = 'cirris-row-untestable';

      const cName = document.createElement('td');
      cName.appendChild(h('div', 'cirris-net-label', c.refDes));
      cName.appendChild(h('div', 'cirris-net-sig', c.typeTr + (c.value ? ' · ' + c.value : '')));
      if (c.partNumber) cName.appendChild(h('div', 'cirris-net-note', c.partNumber));
      trow.appendChild(cName);

      const cMode = document.createElement('td');
      cMode.appendChild(h('div', 'cirris-net-label', c.modeTr));
      cMode.appendChild(h('div', 'cirris-net-note', c.expectTr));
      trow.appendChild(cMode);

      const cDir = document.createElement('td');
      if (c.direction.text) {
        /* c.direction.text ('A→K' gibi) pin adlarından kurulur: KULLANICI
         * VERİSİ. c.direction.tr çekirdekten hazır metindir. */
        const chip = h('span', 'cirris-ap', c.direction.text);
        chip.title = T('ui.cirris.comp.dir.title', { dir: c.direction.tr });
        cDir.appendChild(chip);
      } else {
        cDir.appendChild(h('span', 'cirris-ap cont', T('ui.cirris.comp.noDir')));
      }
      trow.appendChild(cDir);

      const cLegs = document.createElement('td');
      c.legs.forEach((l) => {
        const line = h('div', 'cirris-net-note');
        if (!l.accessPoints.length) {
          line.textContent = T('ui.cirris.comp.leg.none', { num: l.num });
        } else {
          line.textContent = l.num + ' → ' + componentEndpoints(l, pmap, T).join(', ');
        }
        cLegs.appendChild(line);
      });
      trow.appendChild(cLegs);

      const cPar = document.createElement('td');
      HCirris.COMPONENT_TEST_FIELDS.forEach((f) => {
        if (c.fields.indexOf(f.key) < 0) return;      /* bu tip için anlamsız */
        const lab = h('label', 'cirris-param');
        const head = h('span', 'cirris-param-head');
        head.appendChild(h('span', 'cirris-param-name',
          f.tr + (c.needs.indexOf(f.key) >= 0 ? ' *' : '')));
        if (f.unit) head.appendChild(h('span', 'cirris-param-unit', f.unit));
        lab.appendChild(head);

        const inp = document.createElement('input');
        inp.type = f.numeric ? 'number' : 'text';
        if (f.numeric) inp.step = 'any';
        inp.value = c.test[f.key] || '';
        inp.title = f.hint;
        const sug = c.suggestions[f.key];
        inp.placeholder = sug != null
          ? T('ui.cirris.comp.ph.sug', { v: sug })
          : (c.needs.indexOf(f.key) >= 0 ? T('ui.cirris.comp.ph.need') : '');
        if (c.invalid.indexOf(f.key) >= 0) inp.classList.add('cirris-warn');
        inp.addEventListener('change', () => {
          const comp = findComp(c.id);
          if (!comp) return;
          HCirris.setComponentTest(comp, f.key, inp.value);
          commit('cirris-bilesen');
        });
        lab.appendChild(inp);
        if (sug != null) {
          const b = h('button', 'mini-btn', T('ui.cirris.comp.takeSug', { v: sug }));
          b.title = T('ui.cirris.comp.takeSug.title', { v: c.value || '' });
          b.addEventListener('click', () => {
            const comp = findComp(c.id);
            if (!comp) return;
            HCirris.setComponentTest(comp, f.key, sug);
            commit('cirris-bilesen-oneri');
          });
          lab.appendChild(b);
        }
        cPar.appendChild(lab);
      });
      if (!c.fields.length) cPar.appendChild(h('span', 'cirris-ap cont', T('ui.cirris.comp.noParams')));
      trow.appendChild(cPar);

      const cSt = document.createElement('td');
      if (c.blocking || c.executionBlocking) {
        const b = h('span', 'cirris-comp', T('ui.cirris.comp.blocking'));
        b.title = c.notes.join(' ');
        cSt.appendChild(b);
      } else if (c.advisory.length) {
        cSt.appendChild(h('span', 'cirris-ap manual', T('ui.cirris.comp.advisory')));
      } else {
        cSt.appendChild(h('span', 'cirris-ok', T('ui.cirris.comp.ready')));
      }
      c.notes.forEach((n) => cSt.appendChild(h('div', 'cirris-net-note', n)));
      trow.appendChild(cSt);

      table.appendChild(trow);
    });
    return table;
  }

  function refreshComponents(res) {
    if (!componentBox) return;
    const cm = res.components;
    componentBox.innerHTML = '';

    componentBox.appendChild(h('div', 'cirris-params-title', T('ui.cirris.comp.title')));
    componentBox.appendChild(h('div', 'cirris-param-hint', T('ui.cirris.comp.hint')));

    if (!cm.rows.length) {
      componentBox.appendChild(h('div', 'empty-note', T('ui.cirris.comp.empty')));
      return;
    }

    const bar = h('div', 'cirris-summary');
    const card = (n, label, cls) => {
      const c = h('div', 'cirris-sum-card' + (cls ? ' ' + cls : ''));
      c.appendChild(h('div', 'cirris-sum-n', String(n)));
      c.appendChild(h('div', 'cirris-sum-l', label));
      bar.appendChild(c);
    };
    card(cm.summary.total, T('ui.cirris.comp.card.total'));
    card(cm.summary.ready, T('ui.cirris.comp.card.ready'), cm.summary.ready ? 'good' : 'muted');
    const incomplete = cm.rows.filter((row) => row.blocking || row.executionBlocking).length;
    card(incomplete, T('ui.cirris.comp.card.blocking'), incomplete ? 'warn' : 'muted');
    componentBox.appendChild(bar);

    if (incomplete) {
      componentBox.appendChild(h('div', 'warn-banner cirris-banner',
        T('ui.cirris.comp.banner', { n: incomplete })));
    }

    componentBox.appendChild(scrollTable(buildComponentTable(cm, pointIndex(res))));
  }

  /* ================= Test edilebilirlik özeti ================= */

  function buildFindings(state) {
    const box = h('div', 'cirris-findings');
    let findings = [];
    /* DRC metni BURADA ÇEVRİLMEZ: dili çekirdeğe SÖYLENİR ve hazır metin
     * oradan gelir (core/drc.js kendi sözlüğünü taşır). Bulgu cümlelerini
     * buraya kopyalamak ikinci bir sözlük yaratır ve iki kopya ayrışır. */
    try {
      findings = HDrc.check(state, { lang: uiLang(), profile: 'test' })
        .findings.filter((f) => f.category === 'testability');
    } catch (e) { findings = null; }

    const title = h('div', 'cirris-params-title', T('ui.cirris.find.title'));
    box.appendChild(title);

    if (!findings) {
      box.appendChild(h('div', 'warn-banner', T('ui.cirris.find.unavailable')));
      return box;
    }
    if (!findings.length) {
      box.appendChild(h('div', 'cirris-ok', T('ui.cirris.find.ok')));
      return box;
    }

    const byRule = {};
    findings.forEach((f) => { (byRule[f.ruleId] = byRule[f.ruleId] || []).push(f); });

    Object.keys(byRule).forEach((ruleId) => {
      const arr = byRule[ruleId];
      /* Kural adı da çekirdekten dilli okunur; eski ruleById(id).tr yolu
       * yalnız Türkçe verirdi. HDrc eski sürümdeyse ada geri düşülür. */
      const ruleName = (HDrc.ruleLabel ? HDrc.ruleLabel(ruleId, uiLang())
        : ((HDrc.ruleById(ruleId) || {}).tr)) || ruleId;
      const row = h('div', 'cirris-finding sev-' + arr[0].severity);
      const head = h('div', 'cirris-finding-head');
      head.appendChild(h('span', 'drc-sev-tag sev-' + arr[0].severity,
        T('ui.cirris.sev.' + (arr[0].severity === 'error' ? 'error'
          : (arr[0].severity === 'warning' ? 'warning' : 'info')))));
      head.appendChild(h('span', 'cirris-finding-name', ruleName));
      head.appendChild(h('span', 'cirris-finding-count', T('ui.cirris.find.count', { n: arr.length })));
      row.appendChild(head);
      arr.slice(0, 6).forEach((f) => row.appendChild(h('div', 'cirris-finding-msg', '· ' + f.message)));
      if (arr.length > 6) row.appendChild(h('div', 'cirris-finding-msg',
        T('ui.cirris.find.more', { n: arr.length - 6 })));
      box.appendChild(row);
    });

    const go = h('button', 'mini-btn', T('ui.cirris.find.goDrc'));
    go.addEventListener('click', () => { if (window.HApp) HApp.switchTab('drc'); });
    box.appendChild(go);
    return box;
  }

  /* ================= Sonuç tablosu ================= */

  function buildTable(res) {
    const pmap = pointIndex(res);
    const table = document.createElement('table');
    table.className = 'data-table cirris-table';
    const thead = document.createElement('tr');
    ['no', 'net', 'access', 'wires', 'length', 'awg',
      'ohm', 'contact', 'limit', 'fixture', 'comp'].forEach((k) => {
        const th = document.createElement('th');
        th.textContent = T('ui.cirris.net.col.' + k);
        thead.appendChild(th);
      });
    table.appendChild(thead);

    res.nets.forEach((n, idx) => {
      const trow = document.createElement('tr');
      if (n.accessPoints.length < 2) trow.className = 'cirris-row-untestable';

      const td = (txt, cls) => {
        const c = document.createElement('td');
        if (cls) c.className = cls;
        if (txt != null) c.textContent = txt;
        trow.appendChild(c);
        return c;
      };

      td(idx + 1);

      const cName = td(null);
      cName.appendChild(h('div', 'cirris-net-label', n.label));
      if (n.signals.length) cName.appendChild(h('div', 'cirris-net-sig', n.signals.join(' / ')));
      if (n.notes.length) {
        const note = h('div', 'cirris-net-note', n.notes.join(' '));
        cName.appendChild(note);
      }

      const cAcc = td(null);
      if (!n.accessPoints.length) {
        cAcc.appendChild(h('span', 'cirris-warn', T('ui.cirris.net.noAccess')));
      } else {
        n.accessPoints.forEach((a) => {
          /* Cihazın gördüğü adres pin adı değil nokta numarasıdır; ağ satırında
           * ikisi birlikte gösterilir. */
          const addr = addrOf(pmap, a, T);
          const isPoint = a.ref && a.ref.kind === 'connector' && a.ref.pinId;
          const chip = h('span', 'cirris-ap', a.label + (isPoint ? ' · ' + addr : ''));
          /* a.kindTr ve a.probe çekirdekten hazır metindir (çeviri notu, 3). */
          chip.title = isPoint
            ? T('ui.cirris.net.ap.title', { kind: a.kindTr, probe: a.probe, addr: addr })
            : T('ui.cirris.net.ap.titleNoAdapter', { kind: a.kindTr, probe: a.probe });
          if (a.probe === 'manuel') chip.classList.add('manual');
          cAcc.appendChild(chip);
        });
      }
      if (n.breakoutCount) {
        const b = h('span', 'cirris-ap cont', T('ui.cirris.net.breakout', { n: n.breakoutCount }));
        b.title = T('ui.cirris.net.breakout.title');
        cAcc.appendChild(b);
      }

      td(n.wireCount);
      td(mm(n.totalLengthMm));
      td(n.awgList.length ? n.awgList.join(' / ') : '—');

      const cR = td(null, 'cirris-num');
      if (n.pathOhm != null) {
        cR.textContent = ohm(n.pathOhm);
        const pathTitle = n.limitOhm == null ? 'ui.cirris.net.path.copperTitle' : 'ui.cirris.net.path.title';
        cR.title = T(pathTitle, { a: n.pathFrom.label, b: n.pathTo.label });
      } else if (n.segmentOhm != null) {
        cR.textContent = '(' + ohm(n.segmentOhm) + ')';
        cR.className = 'cirris-num cirris-faint';
        cR.title = T('ui.cirris.net.seg.title');
      } else {
        cR.textContent = '—';
      }

      td(n.contactCount == null ? '—' : n.contactCount, 'cirris-num');

      const cL = td(null, 'cirris-num');
      if (n.limitOhm != null) {
        cL.textContent = ohm(n.limitOhm);
        cL.classList.add('cirris-limit');
      } else {
        cL.textContent = '—';
        cL.className = 'cirris-num cirris-faint';
        cL.title = T(n.limitReason === 'paralel-yol' ? 'ui.cirris.net.limit.parallel' : n.limitReason === 'kontak-payi-yok'
          ? 'ui.cirris.net.limit.noContact'
          : (n.limitReason === 'erisim-yetersiz'
            ? 'ui.cirris.net.limit.noAccess'
            : 'ui.cirris.net.limit.noWire'));
      }

      const estimate = td(ohm(n.fixtureAdjustedOhm), 'cirris-num');
      estimate.title = T('ui.cirris.net.col.fixtureTitle');
      const cC = td(null);
      if (n.hasComponent) {
        const b = h('span', 'cirris-comp', n.componentPoints.map((c) => c.label).join(', '));
        b.title = T('ui.cirris.net.comp.title');
        cC.appendChild(b);
      } else {
        cC.textContent = '—';
      }

      table.appendChild(trow);
    });
    return table;
  }

  function refreshResults(res) {
    if (!resultsBox) return;
    resultsBox.innerHTML = '';

    const s = res.summary;
    const bar = h('div', 'cirris-summary');
    const card = (n, label, cls) => {
      const c = h('div', 'cirris-sum-card' + (cls ? ' ' + cls : ''));
      c.appendChild(h('div', 'cirris-sum-n', String(n)));
      c.appendChild(h('div', 'cirris-sum-l', label));
      bar.appendChild(c);
    };
    card(s.netCount, T('ui.cirris.sum.nets'));
    card(s.measurable, T('ui.cirris.sum.measurable'));
    card(s.withLimit, T('ui.cirris.sum.withLimit'), s.withLimit ? 'good' : 'muted');
    card(s.fixtureMapped || 0, T('ui.cirris.sum.fixtureMapped'), s.fixtureMapped ? 'good' : 'muted');
    card(s.withComponent, T('ui.cirris.sum.withComponent'), s.withComponent ? 'warn' : 'muted');
    resultsBox.appendChild(bar);

    if (res.params.contactMilliOhm == null) {
      resultsBox.appendChild(h('div', 'warn-banner cirris-banner', T('ui.cirris.res.noContact')));
    }
    if (!res.tempApplied) {
      resultsBox.appendChild(h('div', 'panel-hint', T('ui.cirris.res.noTemp')));
    }
    if (res.measurement && !res.measurement.complete) {
      resultsBox.appendChild(h('div', 'panel-hint', T('ui.cirris.fixture.incomplete')));
    }
    const coverage = res.coverageIssues || [];
    if (coverage.length) {
      const detail = h('details', 'cirris-details cirris-params');
      detail.open = coverage.some((issue) => issue.severity === 'error');
      detail.appendChild(h('summary', 'cirris-params-title', T('ui.cirris.fixture.findings', { n: coverage.length })));
      for (const issue of coverage) {
        const finding = issue.label ? issue.label + ' · ' + issue.message : issue.message || issue.code;
        detail.appendChild(h('div', 'cirris-finding sev-' + issue.severity, finding));
      }
      resultsBox.appendChild(detail);
    }
    resultsBox.appendChild(scrollTable(buildTable(res)));

    if (!res.nets.length) {
      resultsBox.appendChild(h('div', 'empty-note', T('ui.cirris.res.empty')));
    }
  }

  /* ================= Sayfa ================= */

  function buildGuide() {
    const guide = h('section', 'cirris-guide');
    guide.appendChild(h('p', 'cirris-guide-intro', T('ui.cirris.intro')));
    guide.appendChild(h('p', 'cirris-guide-scope', T('ui.cirris.noDeviceNote')));
    const steps = h('div', 'cirris-guide-steps');
    for (const step of ['map', 'review', 'verify']) {
      const card = h('div', 'cirris-guide-step');
      card.appendChild(h('h3', null, T('ui.cirris.guide.' + step)));
      card.appendChild(h('p', null, T('ui.cirris.guide.' + step + 'Text')));
      steps.appendChild(card);
    }
    guide.appendChild(steps);
    const definitions = h('details', 'cirris-details cirris-guide-definitions');
    definitions.appendChild(h('summary', null, T('ui.cirris.guide.scopeTitle')));
    definitions.appendChild(h('p', null, T('ui.cirris.guide.scopeText')));
    guide.appendChild(definitions);
    return guide;
  }

  function render() {
    const state = getState();
    container.innerHTML = '';
    params = configuredParams(state);

    /* Afiş HER ŞEYDEN ÖNCE eklenir — başlığın bile üstünde. Panel içindeki
     * hiçbir süzgeç, sekme ya da kısmi yenileme (refreshResults / refreshAdapters
     * yalnız kendi kutularını temizler) bu düğüme dokunmaz; dolayısıyla sayfa
     * durduğu sürece afiş de durur. */
    container.appendChild(betaBanner());

    const header = h('div', 'panel-header');
    const left = h('div');
    left.appendChild(h('h2', null, T('ui.cirris.title')));
    left.appendChild(h('div', 'panel-sub', T('ui.cirris.sub')));
    header.appendChild(left);

    const actions = h('div', 'panel-actions');
    /* Düğme etiketi ve ipucu HER İKİ DİLDE de 'BETA' sözcüğünü taşır: uyarının
     * kullanıcıya ulaştığı ilk yer burasıdır. */
    const csvBtn = h('button', 'tbtn', T('ui.cirris.csvBtn'));
    csvBtn.title = T('ui.cirris.csvBtn.title');
    /* İndirme sırası: 1) KAPI  2) BETA onayı  3) dosya.
     * Gerekçeler `showCirrisGate` ve `confirmBeta` başlıklarında. */
    csvBtn.addEventListener('click', () => {
      /* Kapı modülü hiç yüklenmemişse üretim yapılmaz: kapıyı atlamak, kapıyı
       * hiç koymamakla aynı şeydir (core/exportgate.js — "fail closed"). */
      if (!window.HExportGate || typeof HExportGate.checkCirris !== 'function') {
        if (window.HApp) HApp.toast(T('ui.cirris.toast.gateMissing'), 'error', 5000);
        return;
      }

      const cur = getState();
      const res = HCirris.analyze(cur, configuredParams(cur));
      const baseReport = HExportGate.checkCirris(cur, { analysis: res, tempApplied: !!res.tempApplied });
      const ambiguous = ambiguousPinLabels(res);
      const report = ambiguous.length ? { ...baseReport, ok: false,
        blockers: [...baseReport.blockers, ...ambiguous] } : baseReport;

      if (!report.ok) {
        if (window.HApp) HApp.toast(T('ui.cirris.toast.gateBlocked', { n: report.blockers.length }), 'error', 5000);
        showCirrisGate(report, null);
        return;
      }
      const file = { name: csvFileName(cur), csv: toCsv(cur, res, report.draft) };
      if (report.warnings.length) showCirrisGate(report, () => downloadCsv(file));
      else downloadCsv(file);
    });
    actions.appendChild(csvBtn);
    header.appendChild(actions);
    container.appendChild(header);

    scopeBox = h('section', 'cirris-scope');
    container.appendChild(scopeBox);
    container.appendChild(buildGuide());

    container.appendChild(buildParams());
    container.appendChild(buildFindings(state));

    /* Sıra kullanıcının önem sıralamasını izler: önce adaptör / nokta haritası
     * (asıl engel), sonra gömülü bileşen parametreleri, sonra ağ tablosu. */
    adapterBox = h('div', 'cirris-params');
    container.appendChild(adapterBox);
    componentBox = h('div', 'cirris-params');
    container.appendChild(componentBox);

    resultsBox = h('div', 'cirris-results');
    container.appendChild(resultsBox);

    refreshAnalysis();
  }

  function init(opts) {
    container = opts.container;
    getState = opts.getState;
    /* Adaptör haritası ve bileşen parametreleri PROJE VERİSİDİR; düzenlemeleri
     * geçmişe yazmak için onEdit gerekir (sayfa artık salt okur değildir). */
    onEdit = opts.onEdit || opts.onChange || null;
    params = configuredParams(getState());
  }

  /* Dil değişince sayfa yeniden çizilir (ui/bom.js ile aynı kalıp). Kısmi
   * yenileyiciler yalnız kendi kutularını tazeler; başlık, giriş metni ve
   * afiş yalnız render() yolundan geçtiği için tam çizim gerekir. */
  if (typeof window !== 'undefined' && window.HI18n && HI18n.onUiLangChange) {
    HI18n.onUiLangChange(() => {
      if (!container) return;
      try { render(); } catch (e) { /* yoksay */ }
    });
  }

  /* BETA ve csvFileName DIŞARI VERİLİR ki testler uyarının üç yolda da
   * gerçekten göründüğünü tek kaynak üzerinden bekçileyebilsin. Uyarı metni
   * sessizce silinirse ya da yollardan biri kendi metnini yazmaya başlarsa
   * test kırılır — asıl korunmak istenen kayıp budur. */
  window.HCirrisUi = { init, render, toCsv, BETA, csvFileName, configuredParams, profileParams };
})();
