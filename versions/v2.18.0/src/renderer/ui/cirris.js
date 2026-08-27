/* Harness Designer - Cirris Test sayfası
 *
 * Hesabın tamamı core/cirris.js içindedir (DOM'suz, saf mantık). Bu dosya
 * yalnızca gösterir ve parametre alanlarını yönetir.
 *
 * ============ NE NEREDE SAKLANIR? ============
 *
 * (1) HESAP PARAMETRELERİ ve ADAPTÖR NOKTA SAYISI → localStorage.
 * Kontak direnci payı, ölçüm/imalat payı, örgü düzeltmesi, ölçüm sıcaklığı ve
 * bir adaptör plakasının nokta sayısı KULLANICI / TESİS TERCİHİDİR, proje
 * verisi DEĞİLDİR:
 *   - Kullanılan test cihazına, adaptör takımına ve ölçüm ortamına bağlıdır;
 *     aynı proje dosyası başka bir tesiste başka değerlerle sınanır.
 *   - Çizimin, BOM'un veya PDF'in içeriğini değiştirmezler; yalnızca bu
 *     sayfadaki öneri sayısını etkilerler.
 *   - Değişmeleri projeyi "kaydedilmemiş" duruma düşürmemelidir.
 * Bu yüzden localStorage'da tutulurlar (core/theme.js ve blok şema görünüm
 * anahtarlarıyla aynı kalıp).
 *
 * (2) ADAPTÖR / TEST NOKTASI HARİTASI ve BİLEŞEN TEST PARAMETRELERİ → PROJE.
 * Bunlar bilinçli olarak ZIT karardır ve projenin içinde durur
 * (`connector.testAdapter`, `component.test`):
 *   - Harita bu kablajın KENDİ pinlerine atıf yapar; başka projede hiçbir
 *     anlamı yoktur. Parametreler ise her projede aynı anlamı taşır.
 *   - Harita bir sayı önerisi değil ADRES TABLOSUDUR: değişmesi test
 *     programının hangi teli ölçtüğünü değiştirir. Projeyi "kaydedilmemiş"
 *     yapması DOĞRUDUR — bu yüzden düzenlemeler onEdit ile geçmişe yazılır.
 *   - Test programı çizimin yanında yürüyen kontrollü bir belgedir. Harita
 *     localStorage'da dursaydı makine değişiminde sessizce kaybolur, AYNI
 *     resim numarası için BAŞKA bir test programı üretilirdi.
 * Ayrımın sınırı şudur: KABLAJA ait olan projede, TEZGÂHA ait olan tercihte
 * durur. Adaptörün kaç noktası olduğu tezgâha aittir, hangi pinin hangi
 * noktaya bağlandığı kablaja.
 *
 * Şema alanlarını başka bir ajan ekliyor; bu dosya alanları core/cirris.js
 * üzerinden SAVUNMACI okur (alan yoksa varsayılan üretilir) ve yazarken
 * gerekirse çalışma anında oluşturur (HCirris.ensureAdapter / setPoint /
 * setComponentTest). core/schema.js'e dokunulmaz.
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
    risk: 'Hatalı bir test programı, hatalı kablajı GEÇTİ diye onaylar; demet doğrulanmış ' +
      'sayılarak sahaya çıkar.',
    rule: 'ÜRETİM TESTİNDE KULLANMAYIN. Her değer, cihaza girilmeden önce sorumlu mühendis ' +
      'tarafından elle doğrulanmalıdır.'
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
      'ui.cirris.title': 'Cirris Test',
      'ui.cirris.sub': 'Adaptör / nokta haritası, gömülü bileşen parametreleri, süreklilik direnç limitleri ve ' +
        'test edilebilirlik denetimi',
      'ui.cirris.csvBtn': '⤓ CSV (BETA)',
      'ui.cirris.csvBtn.title': 'Nokta haritasını, bileşen parametrelerini, ağ tablosunu ve kullanılan ' +
        'parametreleri CSV olarak indir. BETA: çıktı doğrulanmamıştır, üretim testinde ' +
        'kullanılmamalıdır.',
      'ui.cirris.intro': 'Her elektriksel ağ için beklenen döngü direnci ve Cirris süreklilik testine girecek üst limit önerisi. ' +
        'Direnç, data/wirespec.js AWG tablosundan (20 °C, tavlanmış bakır) hesaplanır: R = Ω/km × mm / 1.000.000. ' +
        'Üst limit = (bakır direnci × örgü düzeltmesi × sıcaklık düzeltmesi + kontak sayısı × kontak payı) × (1 + ölçüm payı). ' +
        'Ağlar Kural Denetimi ile aynı kurallarla kurulur: pin düzeyinde birleşme, elemanın iki yakası ayrı ağ, ' +
        'dallanma noktası birleştirilmez.',
      'ui.cirris.noDeviceNote': 'Bu sayfa cihaza PROGRAM DOSYASI ÜRETMEZ. Hangi Cirris cihazını ve yazılım sürümünü kullandığınız ' +
        'henüz belirtilmediği için içe aktarma biçimi varsayılmadı — biçimi uydurmak yanlış test programı ' +
        'üretirdi. Nokta haritası ve bileşen parametreleri dâhil bütün değerler cihaz arayüzüne elle ' +
        'girilmek üzere verilir; CSV dışa aktarımı vardır. Cihaz/sürüm bilgisini paylaştığınızda dosya ' +
        'çıktısı eklenebilir.',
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
      'ui.cirris.find.ok': '✓ Test edilebilirlik bulgusu yok: her ağın uçları erişilebilir ve adreslenebilir.',
      'ui.cirris.find.count': '{n} ağ',
      'ui.cirris.find.more': '… (+{n})',
      'ui.cirris.find.goDrc': 'Kural Denetimi sayfasında aç',
      /* --- adaptör / nokta haritası --- */
      'ui.cirris.ad.title': 'Adaptör / Test Noktası Haritası',
      'ui.cirris.ad.hint': 'Cirris konektör adıyla değil KENDİ nokta numarasıyla çalışır: her konektör bir adaptöre takılır ve ' +
        'her pin o adaptörde bir nokta numarası alır (J1-A → adaptör 1, nokta 14). Numaralar adaptör başına ' +
        '1\'den başlayarak ardışık önerilir; elle girdiğiniz numaralar korunur ve otomatik atama onların ' +
        'üzerinden atlar. Kablo bağlanmamış kaviteler de haritalanır — izolasyon denetimi haritada olmayan ' +
        'bir noktaya kaçmış teli göremez. Bu harita PROJE VERİSİDİR ve dosyayla birlikte taşınır.',
      'ui.cirris.ad.empty': 'Konektör yok. Blok Şema sayfasında konektör eklediğinizde adaptör haritası burada üretilir.',
      'ui.cirris.ad.card.cap': ' · kapasite {n}',
      'ui.cirris.ad.card.title': 'En yüksek nokta: {max}, elle atanmış: {manual}',
      'ui.cirris.ad.card.noCap': ' · kapasite girilmedi, denetim yapılmadı',
      'ui.cirris.ad.noStored': 'Bu projede henüz kayıtlı nokta ataması yok; tablodaki numaraların tamamı ÖNERİDİR. ' +
        '"Önerilen numaraları projeye yaz" düğmesi bunları sabitler, ondan sonra otomatik atama ' +
        'onlara dokunmaz.',
      'ui.cirris.ad.ok': '✓ Nokta haritasında çakışma, eksik atama veya kapasite aşımı yok.',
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
      'ui.cirris.ad.col.point': 'Nokta',
      'ui.cirris.ad.col.state': 'Durum',
      'ui.cirris.ad.shell': ' (gövde)',
      'ui.cirris.ad.unwired.title': 'Bu kavitede kablo yok. Yine de haritalanır: Cirris izolasyon ' +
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
      'ui.cirris.comp.hint': 'Cihaza "burada diyot var, yönü şu, ileri gerilimi şu" denmezse o bağlantı kopuk ya da tek yönlü ' +
        'kaçak sayılır ve HER KOŞUMDA hata verir. Hangi parametrenin anlamlı olduğu eleman tipinden gelir; ' +
        'yön modelden türetilir, ayrıca sorulmaz. Yıldızlı (*) alanlar girilmeden test programı üretilemez. ' +
        'Değerlerin VARSAYILANI YOKTUR ve uydurulmaz — eleman veri sayfasından girilmelidir. İleri gerilim ' +
        'serbest metinden hiç okunmaz: "1 A / 1000 V" gibi bir künyedeki gerilim ters dayanma gerilimidir.',
      'ui.cirris.comp.empty': 'Projede hat üstü eleman yok; tanımlanacak bileşen test parametresi de yok.',
      'ui.cirris.comp.card.total': 'hat üstü eleman',
      'ui.cirris.comp.card.ready': 'tanımlı',
      'ui.cirris.comp.card.blocking': 'eksik — program üretilemez',
      'ui.cirris.comp.banner': '⚠ {n} elemanın test parametresi girilmemiş. Bu elemanlar ' +
        'tanımlanmadan test programı üretilemez; cihaz o bağlantıları her koşumda hatalı gösterir. ' +
        'Değerler bilinçli olarak UYDURULMAMIŞTIR, eleman veri sayfasından girilmelidir.',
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
      'ui.cirris.comp.blocking': 'TANIMLANMADAN TEST PROGRAMI ÜRETİLEMEZ',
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
      'ui.cirris.net.col.limit': 'Önerilen Üst Limit',
      'ui.cirris.net.col.comp': 'Bileşen',
      'ui.cirris.net.noAccess': 'yok',
      'ui.cirris.net.ap.title': '{kind} · bağlantı: {probe} · cihaz adresi: {addr}',
      'ui.cirris.net.ap.titleNoAdapter': '{kind} · bağlantı: {probe} · adaptöre takılmaz',
      'ui.cirris.net.breakout': '+{n} dallanma',
      'ui.cirris.net.breakout.title': 'Hat dallanma noktasında sürüyor; ölçüm karşı taraftaki ağla birlikte yapılır.',
      'ui.cirris.net.path.title': 'Ölçüm yolu: {a} ↔ {b} (en kötü hâl). 20 °C iletken direnci.',
      'ui.cirris.net.seg.title': 'Ölçülebilir bir yol yok; bu, ağdaki kabloların toplam iletken direncidir.',
      'ui.cirris.net.limit.noContact': 'Kontak direnci payı girilmedi; limit uydurulmaz.',
      'ui.cirris.net.limit.noAccess': 'İki erişim noktası yok; ölçülecek yol tanımlı değil.',
      'ui.cirris.net.limit.noWire': 'Kablo verisi eksik.',
      'ui.cirris.net.comp.title': 'Bu ağda hat üstü eleman bacağı var; saf iletken direnci ölçüme esas değildir.',
      'ui.cirris.sum.nets': 'elektriksel ağ',
      'ui.cirris.sum.measurable': 'ölçülebilir (≥2 erişim)',
      'ui.cirris.sum.withLimit': 'limit önerildi',
      'ui.cirris.sum.withComponent': 'bileşen içeren',
      'ui.cirris.res.noContact': '⚠ Kontak direnci payı girilmediği için üst limit HESAPLANMADI. Bu değer bilinçli olarak ' +
        'uydurulmamıştır: kullanacağınız kontağın veri sayfasındaki milivolt düşümünü test akımına ' +
        'bölerek elde edin ve yukarıdaki alana girin. Alan doldurulduğu anda tablo güncellenir.',
      'ui.cirris.res.noTemp': 'Sıcaklık düzeltmesi UYGULANMADI: direnç tablosu 20 °C içindir. Ölçümü belirgin farklı bir ' +
        'sıcaklıkta yapıyorsanız "Ölçüm sıcaklığı" alanını doldurun.',
      'ui.cirris.res.empty': 'Elektriksel ağ yok. Blok Şema sayfasında konektörler arasına kablo çizdiğinizde bu tablo dolar.',
      /* --- denetim kapısı kipi --- */
      'ui.cirris.gate.titleBlocked': 'Cirris test çıktısı üretilemez',
      'ui.cirris.gate.titleOk': 'Cirris test çıktısından önce',
      'ui.cirris.gate.leadBlocked': '{n} engel giderilmeden test çıktısı üretilmez. ' +
        'Bu dosyayı insan değil MAKİNE okur ve uygular: ölçülemeyen ya da hatalı bir ' +
        'tasarımdan üretilen test programı, hatalı kablajı GEÇTİ diye onaylar.',
      'ui.cirris.gate.leadOk': 'Engel yok. Aşağıdaki {n} bulgu çıktıyı durdurmaz, ' +
        'ancak değerleri cihaza girmeden önce gözden geçirilmelidir.',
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
      'ui.cirris.title': 'Cirris Test',
      'ui.cirris.sub': 'Adapter / point map, embedded component parameters, continuity resistance limits and ' +
        'testability check',
      'ui.cirris.csvBtn': '⤓ CSV (BETA)',
      'ui.cirris.csvBtn.title': 'Download the point map, component parameters, net table and the parameters ' +
        'used as CSV. BETA: the output is unverified and must not be used in production testing.',
      'ui.cirris.intro': 'Expected loop resistance and the suggested continuity-test upper limit for every electrical net. ' +
        'Resistance is computed from the AWG table in data/wirespec.js (20 °C, annealed copper): R = Ω/km × mm / 1,000,000. ' +
        'Upper limit = (copper resistance × strand factor × temperature factor + contact count × contact allowance) × (1 + measurement allowance). ' +
        'Nets are built with the same rules as the Design Rule Check: merging at pin level, the two sides of a component are separate nets, ' +
        'a breakout point does not merge them.',
      'ui.cirris.noDeviceNote': 'This page DOES NOT PRODUCE A DEVICE PROGRAM FILE. Since you have not yet stated which Cirris ' +
        'device and software version you use, the import format was not assumed — inventing a format would produce a wrong ' +
        'test program. Every value, including the point map and the component parameters, is given to be entered manually ' +
        'in the device interface; CSV export is available. Once you share the device/version information a file output can ' +
        'be added.',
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
      'ui.cirris.find.ok': '✓ No testability finding: every net has accessible and addressable ends.',
      'ui.cirris.find.count': '{n} net(s)',
      'ui.cirris.find.more': '… (+{n})',
      'ui.cirris.find.goDrc': 'Open on the Design Rule Check page',
      /* --- adaptör / nokta haritası --- */
      'ui.cirris.ad.title': 'Adapter / Test Point Map',
      'ui.cirris.ad.hint': 'Cirris works with ITS OWN point numbers, not with connector names: every connector is fitted to an ' +
        'adapter and every pin gets a point number on that adapter (J1-A → adapter 1, point 14). Numbers are suggested ' +
        'consecutively starting from 1 per adapter; numbers you enter by hand are kept and automatic assignment skips ' +
        'over them. Cavities with no wire are mapped as well — an insulation check cannot see a wire that has strayed to ' +
        'a point outside the map. This map is PROJECT DATA and travels with the file.',
      'ui.cirris.ad.empty': 'No connector. Once you add connectors on the Block Diagram page, the adapter map is produced here.',
      'ui.cirris.ad.card.cap': ' · capacity {n}',
      'ui.cirris.ad.card.title': 'Highest point: {max}, manually assigned: {manual}',
      'ui.cirris.ad.card.noCap': ' · capacity not entered, not checked',
      'ui.cirris.ad.noStored': 'This project has no stored point assignment yet; every number in the table is a SUGGESTION. ' +
        'The "Write suggested numbers to the project" button fixes them, after which automatic assignment ' +
        'leaves them alone.',
      'ui.cirris.ad.ok': '✓ No conflict, missing assignment or capacity overflow in the point map.',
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
      'ui.cirris.ad.col.point': 'Point',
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
      'ui.cirris.comp.hint': 'Unless the device is told "there is a diode here, this is its direction, this is its forward voltage", ' +
        'that connection counts as open or as a one-way leak and fails on EVERY run. Which parameter is meaningful comes from the ' +
        'component type; direction is derived from the model and is not asked separately. No test program can be produced until the ' +
        'starred (*) fields are filled. The values have NO DEFAULT and are not invented — they must be taken from the component ' +
        'datasheet. Forward voltage is never read from free text: in a marking such as "1 A / 1000 V" the voltage is the reverse ' +
        'withstand voltage.',
      'ui.cirris.comp.empty': 'There is no in-line component in the project; there is no component test parameter to define either.',
      'ui.cirris.comp.card.total': 'in-line component(s)',
      'ui.cirris.comp.card.ready': 'defined',
      'ui.cirris.comp.card.blocking': 'missing — no program can be produced',
      'ui.cirris.comp.banner': '⚠ Test parameters are missing for {n} component(s). No test program can be produced until they ' +
        'are defined; the device will report those connections as faulty on every run. The values were deliberately NOT INVENTED, ' +
        'they must be taken from the component datasheet.',
      'ui.cirris.comp.col.name': 'Component',
      'ui.cirris.comp.col.expect': 'Expected Behaviour',
      'ui.cirris.comp.col.dir': 'Direction',
      'ui.cirris.comp.col.legs': 'Legs (adapter:point)',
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
      'ui.cirris.comp.blocking': 'NO TEST PROGRAM CAN BE PRODUCED UNTIL DEFINED',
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
      'ui.cirris.net.col.limit': 'Suggested Upper Limit',
      'ui.cirris.net.col.comp': 'Component',
      'ui.cirris.net.noAccess': 'none',
      'ui.cirris.net.ap.title': '{kind} · connection: {probe} · device address: {addr}',
      'ui.cirris.net.ap.titleNoAdapter': '{kind} · connection: {probe} · not fitted to an adapter',
      'ui.cirris.net.breakout': '+{n} breakout',
      'ui.cirris.net.breakout.title': 'The run continues at the breakout point; the measurement is made together with the net on the other side.',
      'ui.cirris.net.path.title': 'Measurement path: {a} ↔ {b} (worst case). Conductor resistance at 20 °C.',
      'ui.cirris.net.seg.title': 'There is no measurable path; this is the total conductor resistance of the cables in the net.',
      'ui.cirris.net.limit.noContact': 'The contact resistance allowance was not entered; the limit is not invented.',
      'ui.cirris.net.limit.noAccess': 'There are not two access points; no path to measure is defined.',
      'ui.cirris.net.limit.noWire': 'Cable data is missing.',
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
      'ui.cirris.gate.titleBlocked': 'The Cirris test output cannot be produced',
      'ui.cirris.gate.titleOk': 'Before the Cirris test output',
      'ui.cirris.gate.leadBlocked': 'No test output is produced until {n} blocker(s) are cleared. ' +
        'This file is read and applied by a MACHINE, not a human: a test program produced from an unmeasurable or faulty ' +
        'design approves a faulty harness as PASSED.',
      'ui.cirris.gate.leadOk': 'No blockers. The {n} finding(s) below do not stop the output, ' +
        'but the values should be reviewed before they are entered into the device.',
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
    try { localStorage.setItem(LS_KEY, JSON.stringify(params)); } catch (e) { /* yoksay */ }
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
    return r ? (r.adapterId + ':' + r.point) : tx('ui.cirris.addr.unmapped');
  }

  function toCsv(state) {
    const res = HCirris.analyze(state, params);
    const esc = (v) => '"' + String(v == null ? '' : v).replace(/"/g, '""') + '"';
    const row = (arr) => arr.map(esc).join(';');
    const dec = (v) => (v == null ? '' : String(v).replace('.', ','));
    const lines = [];
    const pmap = pointIndex(res);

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
    lines.push(row(['# Kontak direnci payı (mΩ/kontak)',
      res.params.contactMilliOhm == null ? 'GİRİLMEDİ — limit hesaplanmadı' : res.params.contactMilliOhm]));
    lines.push(row(['# Ölçüm / imalat payı (%)', res.params.tolerancePct]));
    lines.push(row(['# Örgü / kaplama düzeltmesi (×)', res.params.strandFactor]));
    lines.push(row(['# Ölçüm sıcaklığı (°C)',
      res.params.tempC == null ? 'düzeltme uygulanmadı (tablo 20 °C)' : res.params.tempC]));
    lines.push(row(['# Adaptör nokta sayısı',
      res.params.adapterPoints == null ? 'GİRİLMEDİ — kapasite denetlenmedi' : res.params.adapterPoints]));
    lines.push(row(['# Bu dosya cihaz programı DEĞİLDİR; değerler Cirris arayüzüne elle girilir.']));
    lines.push('');

    /* ---- 1) Ağ tablosu (v2.11.0) + cihaz adresi sütunları ---- */
    lines.push(row(['# 1) AĞ TABLOSU — direnç limitleri']));
    lines.push(row(['#', 'Ağ', 'Sinyal', 'Erişim Noktaları', 'Erişim Noktaları (adaptör:nokta)',
      'Ölçüm Yolu', 'Ölçüm Yolu (adaptör:nokta)', 'Damar', 'Toplam Uzunluk (mm)',
      'AWG', 'Yol Direnci (Ω)', 'Ağ Toplam İletken Direnci (Ω)', 'Kontak Sayısı',
      'Önerilen Üst Limit (Ω)', 'Bileşen', 'Not']));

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
        n.hasComponent ? 'VAR — ' + n.componentPoints.map((c) => c.label).join(', ') : 'yok',
        n.notes.join(' ')
      ]));
    });

    /* ---- 2) Adaptör / test noktası haritası ---- */
    const ad = res.adapters || { rows: [], adapters: [], issues: [] };
    lines.push('');
    lines.push(row(['# 2) ADAPTÖR / TEST NOKTASI HARİTASI']));
    lines.push(row(['# Cirris konektör adıyla değil nokta numarasıyla çalışır. "otomatik" satırlar ' +
      'öneridir ve henüz projeye yazılmamıştır.']));
    ad.adapters.forEach((a) => {
      lines.push(row(['# Adaptör ' + a.id, a.connectors.join(' + '), a.pointCount + ' nokta',
        'en yüksek nokta: ' + a.maxPoint,
        a.capacity == null ? 'kapasite girilmedi' : ('kapasite: ' + a.capacity + (a.over ? ' — AŞILDI' : ''))]));
    });
    lines.push(row(['Konektör', 'Konektör Adı', 'Pin', 'Sinyal', 'Kabloya Bağlı',
      'Adaptör', 'Nokta', 'Kaynak', 'Uyarı']));
    ad.rows.forEach((r) => {
      lines.push(row([
        r.refDes, r.connName, r.pinNum, r.signal,
        r.wired ? 'evet' : 'hayır (izolasyon için haritalanır)',
        r.adapterId, r.point,
        r.source === 'manual' ? 'elle' : 'otomatik',
        r.issues.map((k) => HCirris.ADAPTER_ISSUE_TR[k] || k).join(' / ')
      ]));
    });

    /* ---- 3) Gömülü bileşen test parametreleri ---- */
    const cm = res.components || { rows: [], issues: [] };
    lines.push('');
    lines.push(row(['# 3) GÖMÜLÜ BİLEŞEN TEST PARAMETRELERİ']));
    lines.push(row(['# Boş bırakılmış değerler UYDURULMAMIŞTIR; eleman veri sayfasından girilmelidir.']));
    lines.push(row(['Ref Des', 'Tip', 'Değer', 'Sınıf', 'Beklenen Davranış', 'Yön',
      'Bacaklar (adaptör:nokta)', 'İleri Gerilim (V)', 'Beklenen Direnç (Ω)', 'Tolerans (%)',
      'Test Notu', 'Durum']));
    cm.rows.forEach((c) => {
      const legs = c.legs.map((l) => l.num + '→' + (l.accessPoints.length
        ? l.accessPoints.map((lbl) => {
          const hit = ad.rows.find((r) => r.label === lbl);
          return hit ? (lbl + ' (' + hit.adapterId + ':' + hit.point + ')') : lbl;
        }).join(' | ')
        : 'erişim noktası yok')).join('  ');
      lines.push(row([
        c.refDes, c.typeTr, c.value, c.modeTr, c.expectTr,
        c.direction.text || 'yönsüz', legs,
        c.fields.indexOf('forwardV') < 0 ? 'ilgisiz' : (c.test.forwardV || 'GİRİLMEDİ'),
        c.fields.indexOf('expectedOhm') < 0 ? 'ilgisiz' : (c.test.expectedOhm || 'GİRİLMEDİ'),
        c.fields.indexOf('tolerancePct') < 0 ? 'ilgisiz' : (c.test.tolerancePct || 'GİRİLMEDİ'),
        c.test.note,
        c.blocking ? 'TANIMLANMADAN TEST PROGRAMI ÜRETİLEMEZ' : (c.advisory.length ? 'test koşulu eksik' : 'tanımlı')
      ]));
    });

    /* ---- 4) Bulgular ---- */
    const all = ad.issues.concat(cm.issues);
    lines.push('');
    lines.push(row(['# 4) BULGULAR']));
    if (!all.length) lines.push(row(['—', 'Adaptör haritası ve bileşen tanımlarında bulgu yok.']));
    all.forEach((f) => {
      lines.push(row([
        f.severity === 'error' ? 'HATA' : (f.severity === 'warning' ? 'UYARI' : 'BİLGİ'),
        f.tr || f.id, f.message
      ]));
    });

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
    const base = ((state && state.meta && state.meta.drawingNumber) || 'harness')
      .replace(/[^a-z0-9\-_]+/gi, '_');
    return base + '_Cirris_BETA_DOGRULANMAMIS.csv';
  }

  /* Dosyayı üreten TEK yol. Kapıdan geçtikten SONRA çağrılır; kendisi denetim
   * yapmaz ama BETA onayını sorar — onay, dosyanın son adımıdır.
   *
   * İndirme mantığı bilerek tek bir işlevde toplanmıştır: ikinci bir
   * `a.download` yolu açılırsa kapı ve onay atlanabilir hale gelir ve bu
   * SESSİZ bir kırılma olur (core/exportgate.js'in buildAndSendPdf'i tek
   * yerde tutmasıyla aynı gerekçe). */
  function downloadCsv(state) {
    /* Onay ALINMADAN dosya üretilmez. Blob ve URL onaydan SONRA kurulur:
     * vazgeçilen bir indirmenin arkada nesne bırakmaması için. */
    if (!confirmBeta()) {
      if (window.HApp) HApp.toast(T('ui.cirris.toast.cancelled'));
      return;
    }
    const blob = new Blob([toCsv(state)], { type: 'text/csv;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = csvFileName(state);
    a.click();
    if (window.HApp) HApp.toast(T('ui.cirris.toast.downloaded'));
  }

  /* ================= Parametre alanları ================= */

  function paramGrid(defs) {
    const grid = h('div', 'cirris-param-grid');
    defs.forEach((d) => {
      const lab = h('label', 'cirris-param');
      const head = h('span', 'cirris-param-head');
      head.appendChild(h('span', 'cirris-param-name', d.tr));
      head.appendChild(h('span', 'cirris-param-unit', d.unit));
      lab.appendChild(head);

      const inp = document.createElement('input');
      inp.type = 'number';
      inp.step = String(d.step);
      inp.min = String(d.min);
      inp.max = String(d.max);
      inp.value = params[d.key] == null ? '' : String(params[d.key]);
      if (d.placeholder) inp.placeholder = d.placeholder;
      inp.title = d.hint;
      inp.addEventListener('input', () => {
        const raw = inp.value.trim();
        const next = Object.assign({}, params);
        next[d.key] = raw === '' ? null : Number(raw);
        params = HCirris.normalizeParams(next);
        saveParams();
        refreshResults();
        refreshAdapters();
      });
      lab.appendChild(inp);
      lab.appendChild(h('span', 'cirris-param-hint', d.hint));
      grid.appendChild(lab);
    });
    return grid;
  }

  function buildParams() {
    const box = h('div', 'cirris-params');
    box.appendChild(h('div', 'cirris-params-title', T('ui.cirris.params.title')));
    /* PARAM_DEFS etiketleri (d.tr / d.hint) ÇEKİRDEKTEN gelir ve İngilizcesi
     * yoktur; buraya kopyalanmaz (dosya başındaki çeviri notu, madde 3). */
    box.appendChild(paramGrid(HCirris.PARAM_DEFS));

    /* Adaptör donanımı ayrı başlık: kablaja değil TEZGÂHA aittir, bu yüzden
     * aşağıdaki nokta haritasının aksine projeye değil tercihe yazılır. */
    box.appendChild(h('div', 'cirris-params-title', T('ui.cirris.params.bench')));
    box.appendChild(paramGrid(HCirris.ADAPTER_PARAM_DEFS));

    const reset = h('button', 'mini-btn', T('ui.cirris.params.reset'));
    reset.title = T('ui.cirris.params.reset.title');
    reset.addEventListener('click', () => {
      params = HCirris.normalizeParams(HCirris.DEFAULTS);
      saveParams();
      render();
      if (window.HApp) HApp.toast(T('ui.cirris.toast.paramsReset'));
    });
    box.appendChild(reset);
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
    ['conn', 'pin', 'signal', 'adapter', 'point', 'state'].forEach((k) => {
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
        cPin.textContent = r.pinNum + (r.isShell ? T('ui.cirris.ad.shell') : '');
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
          HCirris.setPoint(conn, r.pinId, pi.value);
          commit('cirris-nokta');
        });
        cPt.appendChild(pi);
        trow.appendChild(cPt);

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
    refreshAdapters();
    refreshComponents();
    refreshResults();
  }

  function refreshAdapters() {
    if (!adapterBox) return;
    const res = HCirris.analyze(getState(), params);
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

    adapterBox.appendChild(buildAdapterTable(res));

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
      const st = getState();
      (Array.isArray(st.connectors) ? st.connectors : []).forEach((c) => {
        if (!c) return;
        const ta = HCirris.ensureAdapter(c);
        if (!ta) return;
        ta.adapterId = '';
        ta.pointMap = {};
      });
      commit('cirris-harita-temizle');
      if (window.HApp) HApp.toast(T('ui.cirris.toast.cleared'));
    });
    tools.appendChild(clear);
    adapterBox.appendChild(tools);
  }

  /* ================= Gömülü bileşen test parametreleri ================= */

  function buildComponentTable(cm, ad) {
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
      if (c.blocking) trow.className = 'cirris-row-untestable';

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
          line.textContent = l.num + ' → ' + l.accessPoints.map((lbl) => {
            const hit = ad.rows.find((r) => r.label === lbl);
            return hit ? (lbl + ' [' + hit.adapterId + ':' + hit.point + ']') : lbl;
          }).join(', ');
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
      if (c.blocking) {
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

  function refreshComponents() {
    if (!componentBox) return;
    const res = HCirris.analyze(getState(), params);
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
    card(cm.summary.blocking, T('ui.cirris.comp.card.blocking'), cm.summary.blocking ? 'warn' : 'muted');
    componentBox.appendChild(bar);

    if (cm.summary.blocking) {
      componentBox.appendChild(h('div', 'warn-banner cirris-banner',
        T('ui.cirris.comp.banner', { n: cm.summary.blocking })));
    }

    componentBox.appendChild(buildComponentTable(cm, res.adapters));
  }

  /* ================= Test edilebilirlik özeti ================= */

  function buildFindings(state) {
    const box = h('div', 'cirris-findings');
    let findings = [];
    /* DRC metni BURADA ÇEVRİLMEZ: dili çekirdeğe SÖYLENİR ve hazır metin
     * oradan gelir (core/drc.js kendi sözlüğünü taşır). Bulgu cümlelerini
     * buraya kopyalamak ikinci bir sözlük yaratır ve iki kopya ayrışır. */
    try {
      findings = HDrc.check(state, { lang: uiLang() })
        .findings.filter((f) => f.category === 'testability');
    } catch (e) { findings = []; }

    const title = h('div', 'cirris-params-title', T('ui.cirris.find.title'));
    box.appendChild(title);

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
      'ohm', 'contact', 'limit', 'comp'].forEach((k) => {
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
        cR.title = T('ui.cirris.net.path.title', { a: n.pathFrom.label, b: n.pathTo.label });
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
        cL.title = T(n.limitReason === 'kontak-payi-yok'
          ? 'ui.cirris.net.limit.noContact'
          : (n.limitReason === 'erisim-yetersiz'
            ? 'ui.cirris.net.limit.noAccess'
            : 'ui.cirris.net.limit.noWire'));
      }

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

  function refreshResults() {
    if (!resultsBox) return;
    const state = getState();
    resultsBox.innerHTML = '';

    const res = HCirris.analyze(state, params);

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
    card(s.withComponent, T('ui.cirris.sum.withComponent'), s.withComponent ? 'warn' : 'muted');
    resultsBox.appendChild(bar);

    if (res.params.contactMilliOhm == null) {
      resultsBox.appendChild(h('div', 'warn-banner cirris-banner', T('ui.cirris.res.noContact')));
    }
    if (!res.tempApplied) {
      resultsBox.appendChild(h('div', 'panel-hint', T('ui.cirris.res.noTemp')));
    }

    resultsBox.appendChild(buildTable(res));

    if (!res.nets.length) {
      resultsBox.appendChild(h('div', 'empty-note', T('ui.cirris.res.empty')));
    }
  }

  /* ================= Sayfa ================= */

  function render() {
    const state = getState();
    container.innerHTML = '';
    if (!params) params = loadParams();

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
      const res = HCirris.analyze(cur, params);
      const report = HExportGate.checkCirris(cur, { tempApplied: !!res.tempApplied });

      if (!report.ok) {
        if (window.HApp) HApp.toast(T('ui.cirris.toast.gateBlocked', { n: report.blockers.length }), 'error', 5000);
        showCirrisGate(report, null);
        return;
      }
      if (report.warnings.length) {
        showCirrisGate(report, () => downloadCsv(cur));
        return;
      }
      downloadCsv(cur);
    });
    actions.appendChild(csvBtn);
    header.appendChild(actions);
    container.appendChild(header);

    container.appendChild(h('div', 'panel-hint', T('ui.cirris.intro')));

    /* CİHAZA ÖZGÜ DOSYA BİÇİMİ HÂLÂ YOK — not korunuyor, kapsamı bu turdaki
     * iki yeni tabloyu da içerecek biçimde güncellendi. */
    container.appendChild(h('div', 'cirris-note', T('ui.cirris.noDeviceNote')));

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

    refreshAdapters();
    refreshComponents();
    refreshResults();
  }

  function init(opts) {
    container = opts.container;
    getState = opts.getState;
    /* Adaptör haritası ve bileşen parametreleri PROJE VERİSİDİR; düzenlemeleri
     * geçmişe yazmak için onEdit gerekir (sayfa artık salt okur değildir). */
    onEdit = opts.onEdit || opts.onChange || null;
    params = loadParams();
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
  window.HCirrisUi = { init, render, toCsv, BETA, csvFileName };
})();
