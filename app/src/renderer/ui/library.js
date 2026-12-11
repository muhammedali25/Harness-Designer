/* Harness Designer - Kütüphane yöneticisi (sekmeli parça kataloğu penceresi)
 *
 * NE İŞE YARAR
 *   Projede kullanılabilecek TÜM parça kataloglarını tek pencerede, kategori
 *   sekmelerine ayrılmış olarak gösterir; her sekmede arama, satır seçince
 *   detay ve kullanıcı kaydı ekleme/silme vardır.
 *
 * NEDEN AYRI BİR MODÜL
 *   Bu iş eskiden app.js içindeydi ve yalnızca konektörleri listeliyordu
 *   (renderLibList + initLibModal, ~80 satır). Sekme, arama, detay ve kategori
 *   başına form eklenince app.js'in yarısı kütüphane koduna dönerdi. app.js
 *   artık yalnızca pencereyi AÇAR; içeriğin tamamı burada.
 *
 * SEKMELER NEDEN BUNLAR — VERİ KAYNAĞI OLMAYAN SEKME AÇILMADI
 *   Her sekme gerçek bir veri kaynağına bağlıdır; "olsa güzel olurdu" diye boş
 *   sekme eklenmedi:
 *     Konektörler     -> HLibrary.all()            (BUILTIN + kullanıcı kayıtları)
 *     Terminaller     -> HLibrary.TERMINAL_LIBRARY (+ kullanıcı kayıtları)
 *     Kablolar        -> HCables.CATALOG           (+ kullanıcı kayıtları)
 *     Kontaklar/Pinler-> HContacts.CONTACTS        (+ kullanıcı kayıtları)
 *     Backshell/Buşon -> HBackshells.all()         (+ kullanıcı kayıtları)
 *     Insert Düzenleri-> HInserts                  (salt okunur referans)
 *     Tel Şartnamesi  -> HWireSpec.cableTypes()    (salt okunur referans)
 *     Kıvırma Değerleri-> HCrimpSpec               (salt okunur referans)
 *
 * BACKSHELL SEKMESİ — TİP LİSTESİ KATALOG DEĞİLDİR, ARTIK KATALOG VAR
 *   HSchema.BACKSHELL_TYPES ve HSchema.BOOT_TYPES birer ÇİZİM TİPİ listesidir:
 *   "90° backshell", "EMI bantlı", "düz buşon"… Bunlar konektörün nasıl
 *   çizileceğini ve hangi aksesuar alanlarının açılacağını belirler. İçlerinde
 *   üretici, parça numarası, kabuk boyutu, kütle YOKTUR — yani sipariş
 *   edilebilir bir parça tarif etmezler. Bu yüzden tip listesi burada yalnızca
 *   yeni kayıt formunda AÇILIR LİSTE olarak kullanılır.
 *   Sekmenin kayıtları ise data/backshells.js'ten gelir: parça DESENİ, aile,
 *   şartname ve kaynak taşıyan gerçek bir katalog. Kataloğun neden kısa
 *   olduğu, hangi alanların neden null bırakıldığı o dosyanın başlığında
 *   yazılıdır — doğrulanmamış hiçbir kabuk boyutu, kütle ya da parça numarası
 *   yazılmamıştır.
 *
 * BACKSHELL SATIRLARINDA SEMBOL ÖNİZLEMESİ NEDEN AYRI YOLDAN ÇİZİLİR
 *   HSymbols.symbolMeta() tanımadığı kimliği sessizce 'circular-plug'a düşürür;
 *   backshell kimlikleri (emi-band, angle90…) SYMBOLS içinde bulunmadığı için
 *   her backshell satırının yanında DAİRESEL FİŞ çizilirdi. Yanlış parça
 *   göstermek hiç göstermemekten kötüdür; bu yüzden backshell satırları
 *   HSymbols.backshellMeta() ile çizilir (bilinmeyende null döner, çizim yok).
 *
 * ÜÇ SEKME NEDEN SALT OKUNUR
 *   Insert düzenleri, tel şartnamesi ve kıvırma değerleri PARÇA KATALOĞU değil
 *   MÜHENDİSLİK REFERANS TABLOSUDUR; standardın (MIL-STD-1560, MIL-DTL-22759,
 *   IPC/WHMA-A-620) kendisini taşırlar ve hesap yapan modüller doğrudan
 *   onlardan okur. Kullanıcının bu tablolara satır eklemesine izin vermek iki
 *   sorun doğururdu: (1) eklenen satırı hiçbir hesap modülü görmez — kayıt
 *   görünür ama etkisizdir, (2) standart tablosunun içine kullanıcı verisi
 *   karışır ve "bu değer şartnameden mi geliyor?" sorusu cevapsız kalır.
 *   Bu yüzden o sekmelerde ekleme düğmesi yerine gerekçe yazar.
 *
 * ARAMA NEDEN TÜRKÇE SADELEŞTİRMESİYLE
 *   Kullanıcı "buson" yazıp "buşon"u bulamazsa arama kutusu bozuk sayılır.
 *   Aynı sadeleştirme data/cables.js içinde de var; oradaki iç fonksiyon
 *   dışa verilmediği için burada tekrarlandı (kopya küçük ve donmuş).
 *
 * EHSİM STOK NO NEDEN HER DÜZENLENEBİLİR SEKMEDE
 *   Alan eskiden YALNIZCA backshell formunda vardı. Sonuç: numara detay
 *   görünümünde gösteriliyor ama hiçbir yerden GİRİLEMİYORDU — yani alan
 *   varmış gibi görünüp çalışmıyordu. core/derive.js stok numarasını PARÇA
 *   düzeyinde okuyup malzeme listesine "EHSİM Stok No" sütunu olarak yazar ve
 *   HLibrary.applyToConnector değeri kayıttan konektöre taşır; numara bir kez
 *   kütüphaneye girilince her projenin listesinde kendiliğinden çıkar.
 *   Bu yüzden alan konektör, terminal, kablo, kontak ve backshell formlarının
 *   HEPSİNDE var. Veri katmanı da hazırdı: addCustom ve addCustomPart alanı
 *   zaten normalize edip saklıyordu (bkz. data/library.js) — eksik olan tek
 *   şey giriş kutusuydu.
 *   KARIŞTIRILMAZ: `meta.ehsimPartNumber` ÇİZİMİN (antetin) numarasıdır ve
 *   projeye aittir; buradaki `ehsimStockNo` PARÇANIN numarasıdır.
 *
 * KONEKTÖR SEKMESİ NEDEN KATEGORİYE GÖRE GRUPLANIYOR
 *   Yüzlerce kayıt içeren düz bir liste, "nasıl bir konektör eklemek
 *   istiyorum" sorusuna cevap vermez: kullanıcı aradığı şeyin ADINI bilmek
 *   zorunda kalır. Kayıtlar data/library.js'teki `category` alanına göre
 *   katlanabilir gruplara ayrıldı (dairesel-askeri, D-Sub, RF/koaks…), böylece
 *   önce TÜR seçilir, sonra o türün içinden parça.
 *   KORUMA: `HLibrary.CATEGORIES` yoksa (eski veri dosyası) gruplama tamamen
 *   devre dışı kalır ve eski düz liste görünür — arayüz çökmez. Kategorisi
 *   olmayan ya da tanınmayan kimlik taşıyan kayıtlar GİZLENMEZ, "Kategorisiz"
 *   grubunda toplanır: gruplama bir kaydı bile yutarsa kütüphane yalan söyler.
 *
 * PARÇA NUMARASI NEDEN LİSTEDE ÖNE ÇIKTI
 *   Parça numarası eskiden sağda, soluk ve küçük bir sütundu; ad ile numara
 *   arasında göz gezdirmek gerekiyordu. Sipariş edilen şey ADI değil
 *   NUMARASIDIR. Satır artık iki satırlı: üstte ad, altında vurgulu tek
 *   aralıklı (monospace) parça numarası ve yanında üretici.
 *   REDDEDİLEN SEÇENEK: numarayı adın önüne almak — kullanıcı listede önce
 *   tanıdığı adı arıyor, numara ayırt edici ikinci bilgi.
 *
 *   Konektörlerde kategori ve pin sayısı önce gelir. Diğer süzgeçler
 *   aramayı daraltmak için açılır. Pin sayısı bilinmeyen kayıtlar sayaca
 *   eklenir ve ölçüt seçiliyken listede görünmeye devam eder.
 */
(function () {

  /* ================= Sözlük (ui.lib.*) =================
   *
   * Bu pencerenin metinleri BU DOSYADA durur ve HI18n.register() ile
   * bildirilir (core/i18n.js, bölüm 4): metin, onu kullanan kodun yanında
   * kalsın diye. index.html'deki kütüphane satırları da aynı ui.lib.*
   * anahtarlarını kullanıyor — sekme adının iki ayrı sözlükte iki kopyası
   * olsaydı menü ile pencerenin sekmesi ayrı şeyler yazabilirdi.
   *
   * ÇEVRİLMEYENLER — bu dosyanın en kritik sınırı
   *   Katalog kayıtlarının KENDİSİ çevrilmez: parça adı, üretici, parça no
   *   deseni, aile adı, standart atfı (MIL-DTL-38999), sembol adı, kullanıcının
   *   girdiği not. Onlar mühendislik kaydıdır ve zaten uluslararasıdır;
   *   çevrilirse kütüphanede aranan numara ile malzeme listesindeki numara
   *   tutmaz. Çevrilen YALNIZCA çerçevedir: sekme başlığı, sütun/alan etiketi,
   *   süzgeç adı, boş-durum notu, düğme metni.
   *
   * t() SARMALAYICISI: HI18n olmadan da çalışır. tests/library-test.js bu
   * modülü i18n YÜKLEMEDEN koşturuyor (sekme tanımları saf veri olduğu için);
   * orada ekranda anahtar değil kaynak dil (Türkçe) görünmeli. */
  const TR = {
    'ui.lib.title': 'Kütüphane Yöneticisi',
    'ui.lib.searchPh': 'Parça numarası, ad, aile, üretici veya stok no ara…',
    'ui.lib.newPart': '＋ Yeni Bileşen',
    'ui.lib.newPartTitle': 'Bu kategoriye kendi parçanızı ekleyin',

    'ui.lib.tab.connectors': 'Konektörler',
    'ui.lib.tab.terminals': 'Terminaller',
    'ui.lib.tab.cables': 'Kablolar',
    'ui.lib.tab.contacts': 'Kontaklar / Pinler',
    'ui.lib.tab.backshells': 'Backshell / Boot',
    'ui.lib.tab.inserts': 'Pin Yerleşimleri',
    'ui.lib.tab.wirespec': 'Tel Şartnamesi',
    'ui.lib.tab.crimp': 'Kontak Sıkma Değerleri',

    /* --- alan etiketleri (hem form hem detay dökümü) --- */
    'ui.lib.f.name': 'Ad',
    'ui.lib.f.nameSeries': 'Ad / Seri',
    'ui.lib.f.family': 'Aile',
    'ui.lib.f.category': 'Kategori',
    'ui.lib.f.manufacturer': 'Üretici',
    'ui.lib.f.mfrExamples': 'Üretici Örnekleri',
    'ui.lib.f.partNumber': 'Parça No',
    'ui.lib.f.partPattern': 'Parça No Deseni',
    'ui.lib.f.stockNo': 'EHSİM Stok No',
    'ui.lib.f.symbol': 'Çizim Sembolü',
    'ui.lib.f.catalogSymbol': 'Katalog Sembolü',
    'ui.lib.f.faceLayout': 'Yüz Yerleşimi',
    'ui.lib.f.gender': 'Cinsiyet',
    'ui.lib.f.mountType': 'Montaj Tipi',
    'ui.lib.f.shell': 'Konektör Gövdesi',
    'ui.lib.f.shellGroundable': 'Gövdeye Topraklama Bağlanabilir',
    'ui.lib.f.defaultBoot': 'Varsayılan Kablo Çıkış Kılıfı',
    'ui.lib.f.defaultBackshell': 'Varsayılan Backshell',
    'ui.lib.f.insertFamily': 'Pin Yerleşim Ailesi',
    'ui.lib.f.commonPins': 'Tipik Pin Sayıları',
    'ui.lib.f.fixedPins': 'Sabit Pin Sayısı',
    'ui.lib.f.massG': 'Kütle (g)',
    'ui.lib.f.massPerM': 'Kütle (g/m)',
    'ui.lib.f.note': 'Not',
    'ui.lib.f.source': 'Kaynak',
    'ui.lib.f.standard': 'Standart',
    'ui.lib.f.verified': 'Doğrulanmış',
    'ui.lib.f.checkedScope': 'Kaynakla Kontrol Edilen Alanlar',
    'ui.lib.f.pitch': 'Kontak Aralığı',
    'ui.lib.f.terminalLabels': 'Kontak Etiketleri',
    'ui.lib.f.partialReview': 'Kontrol kapsamı listelenen alanlarla sınırlı.',
    'ui.lib.f.noFieldReview': 'Alan bazında kontrol kaydı bulunmuyor.',
    'ui.lib.f.checkedOn': 'Kontrol tarihi · {date}',
    'ui.lib.f.terminalType': 'Terminal Tipi',
    'ui.lib.f.bladeSize': 'Bıçak / Ölçü',
    'ui.lib.f.awgRange': 'AWG Aralığı',
    'ui.lib.f.crossSection': 'Kesit (mm²)',
    'ui.lib.f.material': 'Malzeme',
    'ui.lib.f.plating': 'Kaplama',
    'ui.lib.f.insulation': 'Yalıtım',
    'ui.lib.f.ratedCurrent': 'Anma Akımı (A)',
    'ui.lib.f.ratedVoltage': 'Anma Gerilimi (V)',
    'ui.lib.f.crimpTool': 'Kontak Sıkma Aleti',
    'ui.lib.f.conductorCount': 'Damar Sayısı',
    'ui.lib.f.awg': 'Kesit (AWG)',
    'ui.lib.f.shielded': 'Ekranlı',
    'ui.lib.f.shieldType': 'Ekran Tipi',
    'ui.lib.f.twisted': 'Bükümlü',
    'ui.lib.f.impedance': 'Empedans (Ω)',
    'ui.lib.f.odMm': 'Dış Çap (mm)',
    'ui.lib.f.tempC': 'Sıcaklık (°C)',
    'ui.lib.f.voltV': 'Gerilim (V)',
    'ui.lib.f.jacket': 'Kılıf Malzemesi',
    'ui.lib.f.conductorColors': 'Damar Renkleri',
    'ui.lib.f.contactSize': 'Kontak Boyutu',
    'ui.lib.f.pinPN': 'Erkek Kontak Parça No',
    'ui.lib.f.socketPN': 'Dişi Kontak Parça No',
    'ui.lib.f.awgMin': 'AWG (en ince)',
    'ui.lib.f.awgMax': 'AWG (en kalın)',
    'ui.lib.f.currentA': 'Akım (A)',
    'ui.lib.f.positioner': 'Kontak Konumlandırma Aparatı',
    'ui.lib.f.stripLength': 'Yalıtım Soyma Uzunluğu (mm)',
    'ui.lib.f.bodyType': 'Çizim Tipi',
    'ui.lib.f.shellSize': 'Konektör Gövde Boyutu',
    'ui.lib.f.shellSizes': 'Uyumlu Gövde Boyutları',
    'ui.lib.f.entryMm': 'Kablo Girişi (mm)',
    'ui.lib.f.role': 'İşlev',
    'ui.lib.f.angle': 'Çıkış Açısı (°)',
    'ui.lib.f.emiBand': 'EMI Bant Sonlandırma',
    'ui.lib.f.strainRelief': 'Kablo Tutucu Kelepçe',
    'ui.lib.f.layoutCode': 'Düzen Kodu',
    'ui.lib.f.cavityCount': 'Pin Sayısı',
    'ui.lib.f.sizeDist': 'Kontak Boyutu Dağılımı',
    'ui.lib.f.rowDist': 'Sıra Dağılımı',
    'ui.lib.f.type': 'Tip',
    'ui.lib.f.spec': 'Şartname',
    'ui.lib.f.wallMm': 'Yalıtım Kalınlığı (mm)',
    'ui.lib.f.conductors': 'Damar Sayısı',
    'ui.lib.f.section': 'Kesit',
    'ui.lib.f.pullForce': 'Asgari Çekme Kuvveti',
    'ui.lib.f.pullForceSi': 'Asgari Çekme Kuvveti (SI)',
    'ui.lib.f.crimpHeightMethod': 'Kontak Sıkma Yüksekliği Yöntemi',

    /* --- form yer tutucuları --- */
    'ui.lib.ph.connName': 'ör. MIL-DTL-38999 Seri III Fiş',
    'ui.lib.ph.mfr': 'ör. Glenair',
    'ui.lib.ph.partPattern': 'ör. D38999/26W__',
    'ui.lib.ph.stockNo': 'kurum içi stok numarası',
    'ui.lib.ph.massUnknown': 'boş = bilinmiyor',
    'ui.lib.ph.termName': 'ör. Halka Uç M5 · 16-14 AWG',
    'ui.lib.ph.awgRange': 'ör. 16-14',
    'ui.lib.ph.cableName': 'ör. 4 damar ekranlı 22 AWG',
    'ui.lib.ph.cableStandard': 'ör. MIL-DTL-27500',
    'ui.lib.ph.contactName': 'ör. #22D pim kontak — gümüş kaplı',
    'ui.lib.ph.contactSize': 'ör. 22D',
    'ui.lib.ph.backshellName': 'ör. Glenair 90° EMI Backshell · gövde boyutu 13',
    'ui.lib.ph.shellSize': 'ör. 13',

    /* --- değerler ve seçenekler --- */
    'ui.lib.v.present': 'Var',
    'ui.lib.v.absent': 'Yok',
    'ui.lib.opt.uncategorized': '(kategorisiz)',
    'ui.lib.opt.fromTermType': '(terminal tipinden gelsin)',
    'ui.lib.opt.backshellPrefix': 'Backshell · {name}',
    'ui.lib.opt.bootPrefix': 'Kablo Çıkış Kılıfı · {name}',
    'ui.lib.cat.uncategorized': 'Kategorisiz',
    'ui.lib.cat.uncategorizedNote': 'Kayıtta kategori alanı yok ya da tanınmayan bir kategori taşıyor.',

    /* Kategori BAŞLIKLARI — anahtar HLibrary.CATEGORIES'teki KİMLİKTİR.
     * Türkçeleri data/library.js'te de var ve orası kaynaktır; buradaki tr
     * karşılıklar onunla BİREBİR aynıdır, çünkü sözlüğün tek işi İngilizce
     * karşılığı taşımak. Kimliği bilinmeyen (sonradan eklenen) bir kategori
     * için anahtar YOKSA categoryLabel katalogdaki Türkçe ada düşer —
     * yeni kategori ekleyen kişi bu dosyayı beklemek zorunda kalmaz.
     * Kategoriye AİT parça adları, üretici ve standart atıfları çevrilmez. */
    'ui.lib.cat.circular-mil': 'Dairesel — Askeri / Havacılık',
    'ui.lib.cat.circular-ind': 'Dairesel — Endüstriyel',
    'ui.lib.cat.dsub': 'D-Sub ve D-Şekilli',
    'ui.lib.cat.rect-crimp': 'Dikdörtgen — Kıvırmalı Gövde',
    'ui.lib.cat.heavy-duty': 'Ağır Hizmet',
    'ui.lib.cat.rf-coax': 'Koaksiyel / RF',
    'ui.lib.cat.power': 'Güç',
    'ui.lib.cat.data': 'Veri / Ağ',
    'ui.lib.cat.terminal-block': 'Klemens ve Bağlantı Blokları',
    'ui.lib.cat.junction': 'Terminal Bağlantı Sistemleri',
    'ui.lib.cat.audio': 'Ses / Ölçüm',
    'ui.lib.cat.header': 'Devre Kartı Bağlantıları / IDC',

    /* --- liste / satır --- */
    'ui.lib.row.unnamed': '(adsız)',
    'ui.lib.row.noPn': 'P/N —',
    'ui.lib.row.user': 'Kullanıcı',
    'ui.lib.row.builtin': 'Yerleşik',
    'ui.lib.row.unverified': 'DOĞRULANMAMIŞ',
    'ui.lib.row.userFull': 'Kullanıcı kaydı',
    'ui.lib.row.builtinFull': 'Yerleşik katalog',
    'ui.lib.row.delTitle': 'Kullanıcı kaydını sil',
    'ui.lib.count': '{n} kayıt',
    'ui.lib.countMatches': '{total} kayıttan {n} eşleşme',
    'ui.lib.countUnknownPins': ' · {n} kayıtta pin sayısı bilinmiyor',
    'ui.lib.unknownPinGroup': 'Pin sayısı belirsiz · {n} kayıt',
    'ui.lib.compare.baseline': 'Karşılaştırma için sabitle',
    'ui.lib.compare.clear': 'Karşılaştırmayı kapat',
    'ui.lib.nav.parts': 'Parçalar',
    'ui.lib.nav.reference': 'Teknik Tablolar',
    'ui.lib.countCat': ' · {n} kategori',
    'ui.lib.countFiltered': ' (süzüldü)',
    'ui.lib.empty.search': '"{q}" için kayıt yok.',
    'ui.lib.empty.filter': 'Seçilen süzgeçlere uyan kayıt yok.',
    'ui.lib.empty.tab': 'Bu kategoride kayıt yok.',
    'ui.lib.detail.empty': 'Ayrıntıları görmek için soldaki listeden bir kayıt seçin. Kaydın adı, ' +
      'parça numarası ve tüm teknik alanları burada görünür.',

    /* --- hızlı süzgeçler --- */
    'ui.lib.filter.gender': 'Kontak cinsiyeti',
    'ui.lib.filter.genderAll': 'Kontak: tümü',
    'ui.lib.filter.mount': 'Montaj tipi',
    'ui.lib.filter.mountAll': 'Montaj: tümü',
    'ui.lib.filter.family': 'Aile / seri',
    'ui.lib.filter.familyAll': 'Aile / seri: tümü',
    'ui.lib.browse': 'Bir kategori açın veya parça numarasıyla arayın.',
    'ui.lib.filter.pins': 'Pin sayısı',
    'ui.lib.filter.pinsAll': 'Pin sayısı: hepsi',
    'ui.lib.filter.pinsN': '{n} pin',
    'ui.lib.filter.source': 'Kaynak',
    'ui.lib.filter.sourceAll': 'Kaynak: hepsi',
    'ui.lib.filter.builtin': 'Yerleşik katalog',
    'ui.lib.filter.user': 'Eklenen kayıtlar',
    'ui.lib.filter.clear': 'Süzgeçleri temizle',
    'ui.lib.filter.reset': 'Aramayı ve Süzgeçleri Temizle',
    'ui.lib.filter.more': 'Diğer Süzgeçler',
    'ui.lib.filter.moreActive': 'Diğer Süzgeçler ({n} etkin)',
    'ui.lib.filter.all': 'Tümü',
    'ui.lib.filter.evidence': 'Katalog kanıtı',
    'ui.lib.filter.sourceLink': 'Kaynak bağlantısı var',
    'ui.lib.filter.approved': 'Doğrulanmış',
    'ui.lib.filter.pending': 'Doğrulanmamış',
    'ui.lib.filter.accessory': 'Aksesuar türü',
    'ui.lib.filter.backshell': 'Backshell',
    'ui.lib.filter.boot': 'Kablo çıkış kılıfı',
    'ui.lib.filter.cover': 'Koruyucu kapak',
    'ui.lib.filter.categoryUnknown': 'Kategorisiz',
    'ui.lib.cableCategory.flat': 'Şerit Kablo',
    'ui.lib.cableCategory.data': 'Ağ / Veri',
    'ui.lib.cableCategory.mil': 'Havacılık / Askerî',
    'ui.lib.cableCategory.power': 'Güç / Endüstriyel',

    /* --- detay eylemleri --- */
    'ui.lib.addToCanvas': '＋ Bu Konektörü Kanvasa Ekle',
    'ui.lib.addToCanvasTitle': 'Kaydı kanvasa yeni bir konektör olarak koyar ve alanlarını uygular',
    'ui.lib.stock.label': 'EHSİM Stok No',
    'ui.lib.stock.ph': 'kurum içi stok numarası',
    'ui.lib.stock.title': 'Malzeme listesine "EHSİM Stok No" sütunu olarak geçer. Boş bırakmak ' +
      'numarayı temizler.',
    'ui.lib.stock.hint': 'Kuruma özgüdür, katalogda bulunmaz. Bir kez girilince bu kaydı uygulayan ' +
      'her konektör onu taşır ve malzeme listesinde çıkar.',
    'ui.lib.stock.window': 'Bu numarayı siz girdiniz; düzeltme süreniz {n} dakika sonra doluyor. ' +
      'Sonrasında yalnızca yönetici değiştirebilir.',
    'ui.lib.stock.reddedildi': 'Sunucu bu değişikliği reddetti.',
    'ui.lib.stock.storageError': 'Stok numarası yerel depoya kaydedilemedi.',
    'ui.lib.form.backup': 'Taslak XML İndir',
    'ui.lib.form.storageFailed': 'Yerel depoya yazılamadı. Hazırladığınız kaydı taslak XML olarak indirebilirsiniz.',
    'ui.lib.evidence.partNumber': 'Sipariş parça numarası',
    'ui.lib.evidence.pinMap': 'Fiziksel pin haritası',
    'ui.lib.evidence.dimensions': 'Ölçü bilgisi',
    'ui.lib.evidence.compatibility': 'Uyumluluk verisi',
    'ui.lib.evidence.source': 'Kaynak belgesi',
    'ui.lib.evidence.checked': 'Doğrulanan alan',
    'ui.lib.evidence.partial': 'Bazı değerler doğrulandı',
    'ui.lib.opt.coverType': 'Toz kapağı',
    'ui.lib.evidence.review': 'Veri mevcut · doğrulama gerekli',
    'ui.lib.evidence.declared': 'Kaynakta doğrulandı olarak işaretli · inceleme gerekli',
    'ui.lib.evidence.missing': 'Veri yok',
    'ui.lib.evidence.na': 'Bu parça türünde uygulanmaz',
    'ui.lib.evidence.pattern': 'Genel desen · kesin sipariş P/N yok',
    'ui.lib.evidence.referencePn': 'Boyut referansı · siparişe hazır kayıt değil',
    'ui.lib.evidence.originVerified': 'Kaynak kaydın durumu · doğrulanmış',
    'ui.lib.evidence.originUnverified': 'Kaynak kaydın durumu · doğrulanmamış',
    'ui.lib.evidence.overview': '{sources} kaynak bağlantılı · {fields} alan bazlı teyitli · {approved} doğrulanmış kayıt',

    /* --- form --- */
    'ui.lib.form.newTitle': 'Yeni {tab} Kaydı',
    'ui.lib.form.save': '＋ Kütüphaneye Ekle',
    'ui.lib.form.cancel': 'Vazgeç',

    /* --- bildirimler --- */
    'ui.lib.toast.deleted': 'Kütüphane kaydı silindi.',
    'ui.lib.toast.added': 'Kütüphaneye eklendi: {name}',
    'ui.lib.toast.required': 'Zorunlu alan (*) boş bırakılamaz; kayıt eklenmedi.',
    'ui.lib.toast.noCanvas': 'Kanvas modülü yüklenemedi; konektör eklenemedi.',
    'ui.lib.toast.onCanvas': 'Kanvasa eklendi: {name}',
    'ui.lib.toast.stockSet': '{name} → stok no: {no}',
    'ui.lib.toast.stockCleared': '{name} stok numarası temizlendi.',

    /* --- salt okunur sekmelerin gerekçeleri --- */
    'ui.lib.note.inserts': 'Pin yerleşimleri MIL-STD-1560 ve muadili standart tablolarıdır; ' +
      'pin sayısı ve kontak boyutu denetimleri (core/drc.js) doğrudan buradan okur. Kullanıcı ' +
      'satırı hesaba katılamayacağı için bu sekme salt okunurdur.',
    'ui.lib.note.wirespec': 'Tel şartnamesi tablosu (MIL-DTL-22759 / 27500 / 81044) direnç, akım, ' +
      'dış çap ve kütle hesaplarının girdisidir. Şartname değerlerinin arasına kullanıcı kaydı ' +
      'karışırsa "bu değer standarttan mı geliyor?" sorusu cevapsız kalır; bu sekme salt okunurdur.',
    'ui.lib.note.crimp': 'Asgari çekme kuvvetleri IPC/WHMA-A-620 ve MIL-T-7928 ailesinin kabul ' +
      'kriterleridir; kalite şartnamesi niteliğinde olduğu için uygulama içinden değiştirilemez. ' +
      'Proje kendi kriterini kullanıyorsa kıvırma çizelgesindeki notlara yazılmalıdır.',
    'ui.lib.note.backshellsEmpty': 'Yerleşik Backshell kataloğu yüklenemedi (data/backshells.js). ' +
      'Kullandığınız gerçek parçaları buraya ekleyebilirsiniz; parça numarası, stok numarası ve ' +
      'kütle malzeme listesine taşınır.',

    /* --- satır alt bilgileri --- */
    'ui.lib.sub.cavities': '{n} pin',
    'ui.lib.sub.unverified': ' · doğrulanmalı',
    'ui.lib.sub.pullForce': 'asgari çekme kuvveti',
    'ui.lib.name.contactSize': 'Kontak Boyutu #{size}'
  };

  const EN = {
    'ui.lib.title': 'Library Manager',
    'ui.lib.searchPh': 'Search part number, name, family, manufacturer or stock no…',
    'ui.lib.newPart': '＋ New Part',
    'ui.lib.newPartTitle': 'Add your own part to this category',

    'ui.lib.tab.connectors': 'Connectors',
    'ui.lib.tab.terminals': 'Terminals',
    'ui.lib.tab.cables': 'Cables',
    'ui.lib.tab.contacts': 'Contacts / Pins',
    'ui.lib.tab.backshells': 'Backshell / Boot',
    'ui.lib.tab.inserts': 'Insert Arrangements',
    'ui.lib.tab.wirespec': 'Wire Specification',
    'ui.lib.tab.crimp': 'Crimp Values',

    'ui.lib.f.name': 'Name',
    'ui.lib.f.nameSeries': 'Name / Series',
    'ui.lib.f.family': 'Family',
    'ui.lib.f.category': 'Category',
    'ui.lib.f.manufacturer': 'Manufacturer',
    'ui.lib.f.mfrExamples': 'Manufacturer Examples',
    'ui.lib.f.partNumber': 'Part No',
    'ui.lib.f.partPattern': 'Part No Pattern',
    'ui.lib.f.stockNo': 'EHSİM Stock No',
    'ui.lib.f.symbol': 'Drawing Symbol',
    'ui.lib.f.catalogSymbol': 'Catalog Symbol',
    'ui.lib.f.faceLayout': 'Face Layout',
    'ui.lib.f.gender': 'Gender',
    'ui.lib.f.mountType': 'Mounting Type',
    'ui.lib.f.shell': 'Shell',
    'ui.lib.f.shellGroundable': 'Shell Groundable',
    'ui.lib.f.defaultBoot': 'Default Boot',
    'ui.lib.f.defaultBackshell': 'Default Backshell',
    'ui.lib.f.insertFamily': 'Insert Family',
    'ui.lib.f.commonPins': 'Typical Pin Counts',
    'ui.lib.f.fixedPins': 'Fixed Pin Count',
    'ui.lib.f.massG': 'Mass (g)',
    'ui.lib.f.massPerM': 'Mass (g/m)',
    'ui.lib.f.note': 'Note',
    'ui.lib.f.source': 'Source',
    'ui.lib.f.standard': 'Standard',
    'ui.lib.f.verified': 'Verified',
    'ui.lib.f.checkedScope': 'Fields Checked Against Source',
    'ui.lib.f.pitch': 'Contact Pitch',
    'ui.lib.f.terminalLabels': 'Contact Labels',
    'ui.lib.f.partialReview': 'The checks cover the fields listed below.',
    'ui.lib.f.noFieldReview': 'No field-level check is recorded.',
    'ui.lib.f.checkedOn': 'Checked on · {date}',
    'ui.lib.f.terminalType': 'Terminal Type',
    'ui.lib.f.bladeSize': 'Blade / Size',
    'ui.lib.f.awgRange': 'AWG Range',
    'ui.lib.f.crossSection': 'Cross Section (mm²)',
    'ui.lib.f.material': 'Material',
    'ui.lib.f.plating': 'Plating',
    'ui.lib.f.insulation': 'Insulation',
    'ui.lib.f.ratedCurrent': 'Rated Current (A)',
    'ui.lib.f.ratedVoltage': 'Rated Voltage (V)',
    'ui.lib.f.crimpTool': 'Crimp Tool',
    'ui.lib.f.conductorCount': 'Conductor Count',
    'ui.lib.f.awg': 'Size (AWG)',
    'ui.lib.f.shielded': 'Shielded',
    'ui.lib.f.shieldType': 'Shield Type',
    'ui.lib.f.twisted': 'Twisted',
    'ui.lib.f.impedance': 'Impedance (Ω)',
    'ui.lib.f.odMm': 'Outer Diameter (mm)',
    'ui.lib.f.tempC': 'Temperature (°C)',
    'ui.lib.f.voltV': 'Voltage (V)',
    'ui.lib.f.jacket': 'Jacket Material',
    'ui.lib.f.conductorColors': 'Conductor Colours',
    'ui.lib.f.contactSize': 'Contact Size',
    'ui.lib.f.pinPN': 'Pin P/N',
    'ui.lib.f.socketPN': 'Socket P/N',
    'ui.lib.f.awgMin': 'AWG (thinnest)',
    'ui.lib.f.awgMax': 'AWG (thickest)',
    'ui.lib.f.currentA': 'Current (A)',
    'ui.lib.f.positioner': 'Positioner',
    'ui.lib.f.stripLength': 'Strip Length (mm)',
    'ui.lib.f.bodyType': 'Drawing Type',
    'ui.lib.f.shellSize': 'Shell Size',
    'ui.lib.f.shellSizes': 'Compatible Shell Sizes',
    'ui.lib.f.entryMm': 'Cable Entry (mm)',
    'ui.lib.f.role': 'Role',
    'ui.lib.f.angle': 'Exit Angle (°)',
    'ui.lib.f.emiBand': 'EMI Band Termination',
    'ui.lib.f.strainRelief': 'Strain Relief',
    'ui.lib.f.layoutCode': 'Arrangement Code',
    'ui.lib.f.cavityCount': 'Cavity Count',
    'ui.lib.f.sizeDist': 'Contact Size Distribution',
    'ui.lib.f.rowDist': 'Row Distribution',
    'ui.lib.f.type': 'Type',
    'ui.lib.f.spec': 'Specification',
    'ui.lib.f.wallMm': 'Insulation Wall (mm)',
    'ui.lib.f.conductors': 'Conductor Count',
    'ui.lib.f.section': 'Size',
    'ui.lib.f.pullForce': 'Minimum Pull Force',
    'ui.lib.f.pullForceSi': 'Minimum Pull Force (SI)',
    'ui.lib.f.crimpHeightMethod': 'Crimp Height Method',

    'ui.lib.ph.connName': 'e.g. MIL-DTL-38999 Series III Plug',
    'ui.lib.ph.mfr': 'e.g. Glenair',
    'ui.lib.ph.partPattern': 'e.g. D38999/26W__',
    'ui.lib.ph.stockNo': 'internal stock number',
    'ui.lib.ph.massUnknown': 'empty = unknown',
    'ui.lib.ph.termName': 'e.g. Ring Lug M5 · 16-14 AWG',
    'ui.lib.ph.awgRange': 'e.g. 16-14',
    'ui.lib.ph.cableName': 'e.g. 4 conductor shielded 22 AWG',
    'ui.lib.ph.cableStandard': 'e.g. MIL-DTL-27500',
    'ui.lib.ph.contactName': 'e.g. #22D pin contact — silver plated',
    'ui.lib.ph.contactSize': 'e.g. 22D',
    'ui.lib.ph.backshellName': 'e.g. Glenair 90° EMI backshell — shell 13',
    'ui.lib.ph.shellSize': 'e.g. 13',

    'ui.lib.v.present': 'Yes',
    'ui.lib.v.absent': 'None',
    'ui.lib.opt.uncategorized': '(uncategorized)',
    'ui.lib.opt.fromTermType': '(take from terminal type)',
    'ui.lib.opt.backshellPrefix': 'Backshell · {name}',
    'ui.lib.opt.bootPrefix': 'Boot · {name}',
    'ui.lib.cat.uncategorized': 'Uncategorized',
    'ui.lib.cat.uncategorizedNote': 'The record has no category field, or carries an unknown category.',

    'ui.lib.cat.circular-mil': 'Circular — Military / Aerospace',
    'ui.lib.cat.circular-ind': 'Circular — Industrial',
    'ui.lib.cat.dsub': 'D-Sub and D-Shaped',
    'ui.lib.cat.rect-crimp': 'Rectangular — Crimp Housing',
    'ui.lib.cat.heavy-duty': 'Heavy Duty',
    'ui.lib.cat.rf-coax': 'Coaxial / RF',
    'ui.lib.cat.power': 'Power',
    'ui.lib.cat.data': 'Data / Network',
    'ui.lib.cat.terminal-block': 'Terminal and Connection Blocks',
    'ui.lib.cat.junction': 'Junction Systems',
    'ui.lib.cat.audio': 'Audio / Measurement',
    'ui.lib.cat.header': 'Board Header / IDC',

    'ui.lib.row.unnamed': '(unnamed)',
    'ui.lib.row.noPn': 'P/N —',
    'ui.lib.row.user': 'User',
    'ui.lib.row.builtin': 'Built-in',
    'ui.lib.row.unverified': 'UNVERIFIED',
    'ui.lib.row.userFull': 'User record',
    'ui.lib.row.builtinFull': 'Built-in catalog',
    'ui.lib.row.delTitle': 'Delete user record',
    'ui.lib.count': '{n} records',
    'ui.lib.countMatches': '{n} of {total} records',
    'ui.lib.countUnknownPins': ' · {n} without a known pin count',
    'ui.lib.unknownPinGroup': 'Unknown pin count · {n} records',
    'ui.lib.compare.baseline': 'Pin for comparison',
    'ui.lib.compare.clear': 'Close comparison',
    'ui.lib.nav.parts': 'Parts',
    'ui.lib.nav.reference': 'Reference Tables',
    'ui.lib.countCat': ' · {n} categories',
    'ui.lib.countFiltered': ' (filtered)',
    'ui.lib.empty.search': 'No records for "{q}".',
    'ui.lib.empty.filter': 'No records match the selected filters.',
    'ui.lib.empty.tab': 'No records in this category.',
    'ui.lib.detail.empty': 'Select a record from the list on the left to see its details. Its name, ' +
      'part number and every technical field appear here.',

    'ui.lib.filter.gender': 'Contact gender',
    'ui.lib.filter.genderAll': 'Contact: all',
    'ui.lib.filter.mount': 'Mount type',
    'ui.lib.filter.mountAll': 'Mount: all',
    'ui.lib.filter.family': 'Family / series',
    'ui.lib.filter.familyAll': 'Family / series: all',
    'ui.lib.browse': 'Open a category or search by part number.',
    'ui.lib.filter.pins': 'Pin count',
    'ui.lib.filter.pinsAll': 'Pin count: all',
    'ui.lib.filter.pinsN': '{n} pins',
    'ui.lib.filter.source': 'Source',
    'ui.lib.filter.sourceAll': 'Source: all',
    'ui.lib.filter.builtin': 'Built-in catalog',
    'ui.lib.filter.user': 'Added records',
    'ui.lib.filter.clear': 'Clear filters',
    'ui.lib.filter.reset': 'Clear Search and Filters',
    'ui.lib.filter.more': 'More Filters',
    'ui.lib.filter.moreActive': 'More Filters ({n} active)',
    'ui.lib.filter.all': 'All',
    'ui.lib.filter.evidence': 'Catalog evidence',
    'ui.lib.filter.sourceLink': 'With a source link',
    'ui.lib.filter.approved': 'Verified',
    'ui.lib.filter.pending': 'Unverified',
    'ui.lib.filter.accessory': 'Accessory type',
    'ui.lib.filter.backshell': 'Backshell',
    'ui.lib.filter.boot': 'Boot',
    'ui.lib.filter.cover': 'Protective cover',
    'ui.lib.filter.categoryUnknown': 'Uncategorized',
    'ui.lib.cableCategory.flat': 'Ribbon Cable',
    'ui.lib.cableCategory.data': 'Network / Data',
    'ui.lib.cableCategory.mil': 'Aerospace / Military',
    'ui.lib.cableCategory.power': 'Power / Industrial',

    'ui.lib.addToCanvas': '＋ Add This Connector to the Canvas',
    'ui.lib.addToCanvasTitle': 'Places the record on the canvas as a new connector and applies its fields',
    'ui.lib.stock.label': 'EHSİM Stock No',
    'ui.lib.stock.ph': 'internal stock number',
    'ui.lib.stock.title': 'Appears in the bill of materials as the "EHSİM Stock No" column. Leaving ' +
      'it empty clears the number.',
    'ui.lib.stock.hint': 'Specific to your organisation, not found in the catalog. Once entered, ' +
      'every connector that applies this record carries it into the bill of materials.',
    'ui.lib.stock.window': 'You entered this number; your correction window closes in {n} minutes. ' +
      'After that only an administrator can change it.',
    'ui.lib.stock.reddedildi': 'The server rejected this change.',
    'ui.lib.stock.storageError': 'Could not save the stock number to local storage.',
    'ui.lib.form.backup': 'Download Draft XML',
    'ui.lib.form.storageFailed': 'Could not write to local storage. You can download your record as a draft XML.',
    'ui.lib.evidence.partNumber': 'Ordering part number',
    'ui.lib.evidence.pinMap': 'Physical pin map',
    'ui.lib.evidence.dimensions': 'Dimensions',
    'ui.lib.evidence.compatibility': 'Compatibility data',
    'ui.lib.evidence.source': 'Source document',
    'ui.lib.evidence.checked': 'Checked field',
    'ui.lib.evidence.partial': 'Some values checked',
    'ui.lib.opt.coverType': 'Dust cover',
    'ui.lib.evidence.review': 'Data supplied · review required',
    'ui.lib.evidence.declared': 'Marked as checked by source · review required',
    'ui.lib.evidence.missing': 'No data',
    'ui.lib.evidence.na': 'Not applicable to this part type',
    'ui.lib.evidence.pattern': 'General pattern · no exact ordering P/N',
    'ui.lib.evidence.referencePn': 'Size reference · not a purchase-ready record',
    'ui.lib.evidence.originVerified': 'Source record state · verified',
    'ui.lib.evidence.originUnverified': 'Source record state · unverified',
    'ui.lib.evidence.overview': '{sources} with a source link · {fields} with field-level review · {approved} verified records',

    'ui.lib.form.newTitle': 'New {tab} Record',
    'ui.lib.form.save': '＋ Add to Library',
    'ui.lib.form.cancel': 'Cancel',

    'ui.lib.toast.deleted': 'Library record deleted.',
    'ui.lib.toast.added': 'Added to the library: {name}',
    'ui.lib.toast.required': 'Required fields (*) cannot be empty; the record was not added.',
    'ui.lib.toast.noCanvas': 'The canvas module could not be loaded; no connector was added.',
    'ui.lib.toast.onCanvas': 'Added to the canvas: {name}',
    'ui.lib.toast.stockSet': '{name} → stock no: {no}',
    'ui.lib.toast.stockCleared': 'Stock number of {name} cleared.',

    'ui.lib.note.inserts': 'Insert (cavity) arrangements are MIL-STD-1560 and equivalent standard ' +
      'tables; the cavity count and contact size checks (core/drc.js) read them directly. A user ' +
      'row could never enter those calculations, so this tab is read-only.',
    'ui.lib.note.wirespec': 'The wire specification table (MIL-DTL-22759 / 27500 / 81044) is the ' +
      'input of the resistance, current, outer diameter and mass calculations. If user records were ' +
      'mixed into specification values, "does this value come from the standard?" would have no ' +
      'answer; this tab is read-only.',
    'ui.lib.note.crimp': 'Minimum pull forces are the acceptance criteria of the IPC/WHMA-A-620 and ' +
      'MIL-T-7928 family; being quality specification, they cannot be changed from inside the ' +
      'application. If the project uses its own criterion, write it into the crimp chart notes.',
    'ui.lib.note.backshellsEmpty': 'The built-in backshell catalog could not be loaded ' +
      '(data/backshells.js). You can add the real parts you use here; part number, stock number and ' +
      'mass are carried into the bill of materials.',

    'ui.lib.sub.cavities': '{n} cavities',
    'ui.lib.sub.unverified': ' · to be verified',
    'ui.lib.sub.pullForce': 'minimum pull force',
    'ui.lib.name.contactSize': 'Contact Size #{size}'
  };

  if (window.HI18n) HI18n.register({ tr: TR, en: EN });

  function fillLocal(template, vars) {
    if (!vars) return template;
    return String(template).replace(/\{([A-Za-z0-9_]+)\}/g, (m, name) =>
      (Object.prototype.hasOwnProperty.call(vars, name) ? String(vars[name]) : m));
  }

  function t(key, vars) {
    if (window.HI18n && HI18n.t) return HI18n.t(key, vars);
    return fillLocal(Object.prototype.hasOwnProperty.call(TR, key) ? TR[key] : key, vars);
  }

  /* Ortak metinler core/i18n.js'te (common.yes / common.no): "Evet"in üç ayrı
   * dosyada üç kopyası olmasın. HI18n yoksa yerel karşılığa düşülür. */
  function tCommon(key, fallback) {
    return (window.HI18n && HI18n.t) ? HI18n.t(key) : fallback;
  }

  /* Arayüz dili — HSchema.labelIn'e verilir. HI18n yoksa Türkçe. */
  function uiLang() {
    return (window.HI18n && HI18n.getUiLang) ? HI18n.getUiLang() : 'tr';
  }

  /* Etiketi OKUNDUĞU ANDA çözen alan.
   *
   * NEDEN ERİŞİMCİ (get), NEDEN SABİT METİN DEĞİL: TABS modül yüklenirken BİR
   * KEZ kurulur ve ömrü boyunca aynı nesne kalır (dışa da veriliyor). Sabit
   * metin yazsaydık dil değişince sekme adları ve alan etiketleri Türkçe
   * donardı; TABS'ı yeniden kurmak ise dışarıdaki referansları bayat bırakırdı.
   *
   * REDDEDİLEN ALTERNATİF — anahtarı saklayıp çizim anında çözmek: TABS'ı
   * okuyan tek yer çizim değil (menü, form üreticisi, testler de okuyor);
   * her okuyanın "bu aslında anahtar" diye hatırlaması gerekirdi. */
  function trProp(obj, prop, key) {
    Object.defineProperty(obj, prop, { get: () => t(key), enumerable: true });
    return obj;
  }

  function labeled(obj, key) { return trProp(obj, 'tr', key); }

  /* Form alanı: `phKey` verilirse yer tutucu da anahtardan çözülür. */
  function fld(key, labelKey, extra) {
    const o = Object.assign({ key: key }, extra || {});
    const phKey = o.phKey;
    delete o.phKey;
    labeled(o, labelKey);
    if (phKey) trProp(o, 'ph', phKey);
    return o;
  }

  let overlay, tabsEl, listEl, detailEl, searchEl, countEl, formEl, addBtn, noteEl, previousFocus;
  /* Hızlı süzgeç çubuğu index.html'de YOK; çalışma anında kurulur (bkz. init). */
  let filterBarEl = null;
  let activeTab = 'connectors';
  let query = '';
  let selectedId = null;
  let compareId = null;
  let formOpen = false;
  /* Konektör sekmesinin hızlı süzgeçleri. Sekme değişince sıfırlanır: başka
   * bir sekmede görünmeyen bir süzgecin sessizce kayıt gizlemesi, kullanıcıya
   * "kütüphane boşalmış" dedirtirdi. */
  let filters = {};
  let filtersRefined = false;
  let resetBtn;
  /* Kategoriler arama/süzgeç yokken bir tarama görünümü olarak kapalı başlar.
     Kullanıcının açtığı veya kapadığı grup, yeni bir aramaya kadar korunur. */
  let collapsed = {};

  /* ================= Yardımcılar ================= */

  function h(tag, cls, text) {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }

  function norm(s) {
    return String(s == null ? '' : s).toLocaleLowerCase('tr')
      .replace(/ı/g, 'i').replace(/ş/g, 's').replace(/ğ/g, 'g')
      .replace(/ü/g, 'u').replace(/ö/g, 'o').replace(/ç/g, 'c');
  }

  function toast(msg, kind) {
    if (window.HApp && HApp.toast) HApp.toast(msg, kind || null);
  }

  /* Tip adları ÇEKİRDEKTEN dilli okunur (core/schema.js labelIn): TERMINAL_TYPES,
   * GENDERS, MOUNT_TYPES, BOOT_TYPES, BACKSHELL_TYPES ve HFace.LAYOUTS kendi
   * `en` alanlarını taşır. Buraya kopya bir liste yazılsaydı iki kütük zamanla
   * ayrışır ve aynı tip iki ekranda iki ad taşırdı. `en` yoksa labelIn zaten
   * Türkçeye düşer. */
  function trOf(list, id) {
    if (window.HSchema && HSchema.labelIn) return HSchema.labelIn(list || [], id, uiLang(), id || '');
    const e = (list || []).find((x) => x.id === id);
    return e ? e.tr : (id || '');
  }

  /* Sembol önizlemesi — app.js'teki libSymbolPreview ile aynı işi yapar ama
   * orası artık yalnızca "Ekle" menüsünü besliyor; buraya kopyalamak yerine
   * ortak bir modüle taşımak tek satırlık bir SVG sarmalayıcı için fazla
   * olurdu. Sembol yoksa boş döner (terminal/kablo sekmelerinde sembol yok). */
  function symbolPreview(symbolType, kind) {
    if (!symbolType || !window.HSymbols) return '';
    /* kind === 'backshell' -> buşon/backshell sembol haritası (bkz. başlık).
     * Kimlik tanınmıyorsa ÇİZİM YAPILMAZ; yanlış parça çizmektense boş kalır. */
    const m = kind === 'backshell'
      ? (HSymbols.backshellMeta ? HSymbols.backshellMeta(symbolType) : null)
      : HSymbols.symbolMeta(symbolType);
    if (!m) return '';
    /* Backshell sembolleri (0,0)'dan +X yönünde uzanır; konektör sembolleri
     * -X yönünde. viewBox bu yüzden yöne göre kurulur. */
    if (kind === 'backshell') {
      const p = 6;
      return '<svg viewBox="' + (-p) + ' ' + (-m.h / 2 - p) + ' ' + (m.len + p * 2) + ' ' + (m.h + p * 2) +
        '" class="lib-sym">' + m.svg + '</svg>';
    }
    const pad = 6;
    const w = m.len + pad * 2, hh = m.h + pad * 2;
    return '<svg viewBox="' + (-m.len - pad) + ' ' + (-hh / 2) + ' ' + w + ' ' + hh +
      '" class="lib-sym">' + m.svg + '</svg>';
  }

  /* null / '' değerleri "—" olarak gösterilir. Kataloglarda null "BİLİNMİYOR"
   * demektir (bkz. data/*.js başlıkları); 0 ile karıştırılmamalıdır. */
  function val(v) {
    if (v == null || v === '') return '—';
    if (Array.isArray(v)) return v.length ? v.join(', ') : '—';
    if (typeof v === 'boolean') return v ? tCommon('common.yes', 'Evet') : tCommon('common.no', 'Hayır');
    return String(v);
  }

  /* ================= Sekme tanımları =================
   *
   * Her sekme dört şey söyler:
   *   rows()   -> listelenecek kayıtlar  { id, name, sub, pn, custom, symbol }
   *   detail() -> seçili kaydın alan dökümü  [ [etiket, değer], … ]
   *   part     -> kullanıcı kaydı kategorisi (data/library.js) — yoksa salt okunur
   *   form     -> yeni kayıt formunun alanları
   */

  function connectorRows() {
    return HLibrary.all().map((e) => ({
      id: e.id, name: e.name, sub: e.manufacturer || '', pn: e.partNumber || e.partPattern || e.basePartNumber || '',
      custom: !!e.custom, symbol: e.symbol, raw: e,
      /* Süzgeç ve gruplama alanları satır nesnesine ÇIKARILDI: süzgeç
       * fonksiyonu böylece saf kalır ve kayıt şemasını bilmek zorunda olmaz. */
      gender: e.gender || '',
      mount: e.mountType || '',
      family: String(e.family || '').trim(),
      pinCounts: e.fixedPinCount
        ? [Number(e.fixedPinCount)]
        : (Array.isArray(e.commonPinCounts) ? e.commonPinCounts.map(Number) : []),
      category: e.category || ''
    }));
  }

  function connectorDetail(r) {
    const e = r.raw;
    const sh = e.shell || {};

    /* SOL sütun (alan adı) ÇEVRİLİR, SAĞ sütun (kayıt değeri) çevrilmez:
     * e.name, e.family, e.partPattern, e.symbol katalog verisidir. */
    return [
      [t('ui.lib.f.nameSeries'), e.name], [t('ui.lib.f.family'), e.family],
      [t('ui.lib.f.category'), categoryLabel(e.category)],
      [t('ui.lib.f.manufacturer'), e.manufacturer],
      [t('ui.lib.f.partPattern'), e.partPattern],
      /* Stok numarası detayda GÖSTERİLİR ve artık formdan GİRİLİR de; eskiden
       * konektör detayında hiç yoktu, oysa applyToConnector değeri konektöre
       * taşıyıp malzeme listesine yazıyordu — girilen değer görünmezdi. */
      [t('ui.lib.f.stockNo'), e.ehsimStockNo],
      [t('ui.lib.f.symbol'), e.symbol],
      [t('ui.lib.f.faceLayout'), trOf(window.HFace ? HFace.LAYOUTS : [], e.faceLayout)],
      [t('ui.lib.f.gender'), trOf(HSchema.GENDERS, e.gender)],
      [t('ui.lib.f.mountType'), trOf(HSchema.MOUNT_TYPES, e.mountType)],
      [t('ui.lib.f.shell'), sh.present ? (sh.style || t('ui.lib.v.present')) : t('ui.lib.v.absent')],
      [t('ui.lib.f.shellGroundable'), sh.present ? !!sh.groundable : '—'],
      [t('ui.lib.f.defaultBoot'), trOf(HSchema.BOOT_TYPES, e.defaultBoot)],
      [t('ui.lib.f.defaultBackshell'), trOf(HSchema.BACKSHELL_TYPES, e.defaultBackshell)],
      [t('ui.lib.f.insertFamily'), e.insertFamily],
      [t('ui.lib.f.commonPins'), e.commonPinCounts],
      [t('ui.lib.f.fixedPins'), e.fixedPinCount],
      [t('ui.lib.f.massG'), e.massG],
      [t('ui.lib.f.note'), e.note]
    ];
  }

  function terminalRows() {
    const builtin = HLibrary.applyStockOverrides(HLibrary.TERMINAL_LIBRARY || []).map((e) => ({
      id: e.id, name: e.name, sub: e.manufacturer || '', pn: e.partNumber || '',
      custom: false, symbol: e.symbol, terminalType: e.terminalType, raw: e
    }));
    const user = HLibrary.getCustomParts('terminal').map((e) => ({
      id: e.id, name: e.name, sub: e.manufacturer || '', pn: e.partNumber || '',
      custom: true, symbol: e.symbol || HSchema.TERMINAL_TYPES.reduce(
        (acc, t) => (t.id === e.terminalType ? t.symbol : acc), ''),
      terminalType: e.terminalType, raw: e
    }));
    return Array.from(new Map(builtin.concat(user).map(r => [r.id, r])).values());
  }

  function terminalDetail(r) {
    const e = r.raw;
    return [
      [t('ui.lib.f.name'), e.name], [t('ui.lib.f.family'), e.family],
      [t('ui.lib.f.manufacturer'), e.manufacturer],
      [t('ui.lib.f.partNumber'), e.partNumber], [t('ui.lib.f.stockNo'), e.ehsimStockNo],
      [t('ui.lib.f.terminalType'), trOf(HSchema.TERMINAL_TYPES, e.terminalType)],
      [t('ui.lib.f.bladeSize'), e.bladeSize], [t('ui.lib.f.awgRange'), e.awgRange],
      [t('ui.lib.f.crossSection'), e.crossSectionMm2], [t('ui.lib.f.material'), e.material],
      [t('ui.lib.f.plating'), e.plating], [t('ui.lib.f.insulation'), e.insulation],
      [t('ui.lib.f.ratedCurrent'), e.ratedCurrentA], [t('ui.lib.f.ratedVoltage'), e.ratedVoltageV],
      [t('ui.lib.f.standard'), e.standard], [t('ui.lib.f.crimpTool'), e.crimpTool],
      [t('ui.lib.f.massG'), e.massG], [t('ui.lib.f.source'), e.source || e.sourceNote], [t('ui.lib.f.note'), e.note]
    ];
  }

  function cableRows() {
    const builtin = HLibrary.applyStockOverrides((window.HCables && HCables.CATALOG) || []).map((e) => ({
      id: e.id, name: e.name,
      sub: HCables.categoryLabel(e.category) + (e.standard ? ' · ' + e.standard : ''),
      pn: e.partPattern || '', custom: false, symbol: '',
      cableCategory: e.category || UNCATEGORIZED_ID, raw: e
    }));
    const user = HLibrary.getCustomParts('cable').map((e) => ({
      id: e.id, name: e.name, sub: e.manufacturer || '', pn: e.partNumber || e.partPattern || '',
      custom: true, symbol: '', cableCategory: e.category || UNCATEGORIZED_ID, raw: e
    }));
    return Array.from(new Map(builtin.concat(user).map(r => [r.id, r])).values());
  }

  function cableDetail(r) {
    const e = r.raw;
    if (e.custom) {
      return [
        [t('ui.lib.f.name'), e.name], [t('ui.lib.f.manufacturer'), e.manufacturer],
        [t('ui.lib.f.partNumber'), e.partNumber || e.partPattern],
        [t('ui.lib.f.stockNo'), e.ehsimStockNo],
        [t('ui.lib.f.conductorCount'), e.conductorCount], [t('ui.lib.f.awg'), e.awg],
        [t('ui.lib.f.shielded'), e.shielded], [t('ui.lib.f.standard'), e.standard],
        [t('ui.lib.f.odMm'), e.odMm], [t('ui.lib.f.massPerM'), e.massPerMeterG],
        [t('ui.lib.f.source'), e.source || e.sourceNote],
        [t('ui.lib.f.note'), e.note]
      ];
    }
    /* HCables.categoryLabel / shieldTypeLabel data/cables.js'ten HAZIR METİN
     * verir; kategori adı katalog verisidir ve burada yeniden yazılmaz. */
    return [
      [t('ui.lib.f.name'), e.name], [t('ui.lib.f.category'), HCables.categoryLabel(e.category)],
      [t('ui.lib.f.standard'), e.standard], [t('ui.lib.f.partPattern'), e.partPattern],
      [t('ui.lib.f.source'), e.source || e.sourceNote],
      [t('ui.lib.f.mfrExamples'), e.manufacturerExamples],
      [t('ui.lib.f.conductorCount'), e.conductorCount], [t('ui.lib.f.awg'), e.awg],
      [t('ui.lib.f.twisted'), e.twisted], [t('ui.lib.f.shielded'), e.shielded],
      [t('ui.lib.f.shieldType'), e.shieldType ? HCables.shieldTypeLabel(e.shieldType) : null],
      [t('ui.lib.f.impedance'), e.impedanceOhm], [t('ui.lib.f.odMm'), e.odMm],
      [t('ui.lib.f.tempC'), e.temperatureC], [t('ui.lib.f.voltV'), e.voltageV],
      [t('ui.lib.f.jacket'), e.jacketMaterial],
      [t('ui.lib.f.conductorColors'), e.conductors.map((c) => c.num + ':' + (c.color.base || '?') +
        (c.color.stripe ? '/' + c.color.stripe : '') + (c.fn ? ' (' + c.fn + ')' : ''))],
      [t('ui.lib.f.note'), e.note]
    ];
  }

  function contactRows() {
    const builtin = HLibrary.applyStockOverrides(((window.HContacts && HContacts.CONTACTS) || [])
      .map(contact => ({ ...contact, id: 'size-' + contact.size }))).map((e) => ({
      /* Yerleşik kontak kaydının "adı" veri değil, boyuttan ÜRETİLEN bir
         başlıktır; bu yüzden çevrilir. Boyut kodu (#22D) çevrilmez. */
      id: 'size-' + e.size, name: t('ui.lib.name.contactSize', { size: e.size }),
      sub: HContacts.awgRangeLabel ? HContacts.awgRangeLabel(e.size) : (e.awgMax + '–' + e.awgMin + ' AWG'),
      pn: e.pinPN || '', custom: false, symbol: '',
      contactSize: contactSizeKey(e.size), extraNumbers: [e.socketPN], raw: e
    }));
    const user = HLibrary.getCustomParts('contact').map((e) => ({
      id: e.id, name: e.name, sub: e.manufacturer || '', pn: e.pinPN || e.partNumber || '',
      custom: true, symbol: '', contactSize: contactSizeKey(e.size),
      extraNumbers: [e.partNumber, e.socketPN], raw: e
    }));
    return Array.from(new Map(builtin.concat(user).map(r => [r.id, r])).values());
  }

  function contactSizeKey(size) {
    return String(size || '').trim().replace(/^#\s*/, '').toUpperCase();
  }

  function contactDetail(r) {
    const e = r.raw;
    if (e.custom) {
      return [
        [t('ui.lib.f.name'), e.name], [t('ui.lib.f.contactSize'), e.size],
        [t('ui.lib.f.manufacturer'), e.manufacturer],
        [t('ui.lib.f.pinPN'), e.pinPN], [t('ui.lib.f.socketPN'), e.socketPN],
        [t('ui.lib.f.stockNo'), e.ehsimStockNo],
        [t('ui.lib.f.awgMin'), e.awgMin], [t('ui.lib.f.awgMax'), e.awgMax],
        [t('ui.lib.f.currentA'), e.currentA], [t('ui.lib.f.crimpTool'), e.tool],
        [t('ui.lib.f.positioner'), e.positioner], [t('ui.lib.f.note'), e.note]
      ];
    }
    const strip = (window.HCrimpSpec && HCrimpSpec.stripLength) ? HCrimpSpec.stripLength(e.size) : null;
    return [
      [t('ui.lib.f.contactSize'), '#' + e.size],
      [t('ui.lib.f.awgRange'), e.awgMax == null || e.awgMin == null ? null : e.awgMax + ' – ' + e.awgMin],
      [t('ui.lib.f.ratedCurrent'), e.currentA],
      [t('ui.lib.f.pinPN'), e.pinPN], [t('ui.lib.f.socketPN'), e.socketPN],
      [t('ui.lib.f.crimpTool'), e.tool], [t('ui.lib.f.positioner'), e.positionerByType
        ? t('ui.lib.f.pinPN').split(' ')[0] + ': ' + e.positionerByType.pin + ' / ' + t('ui.lib.f.socketPN').split(' ')[0] + ': ' + e.positionerByType.socket : e.positioner],
      [t('ui.lib.f.stripLength'), strip ? strip.min + ' – ' + strip.max : null],
      [t('ui.lib.f.note'), e.note]
    ];
  }

  /* Yerleşik katalog (data/backshells.js) + kullanıcı kayıtları.
   * Diğer sekmelerle aynı desen: önce yerleşikler, sonra kullanıcınınkiler;
   * rozet ayrımını `custom` alanı yapar. */
  function backshellRows() {
    const builtin = HLibrary.applyStockOverrides((window.HBackshells && HBackshells.all()) || []).map((e) => ({
      id: e.id, name: e.name,
      sub: e.manufacturer || e.family || '',
      pn: e.partPattern || '', custom: false, symbol: e.symbol, symKind: 'backshell',
      accessoryRole: e.role || '', raw: e
    }));
    const user = HLibrary.getCustomParts('backshell').map((e) => ({
      id: e.id, name: e.name, sub: e.manufacturer || '', pn: e.partNumber || '',
      /* Kullanıcı kaydında çizim tipi 'backshell:xxx' / 'boot:xxx' önekiyle
       * saklanır (bkz. form tanımı); önek atılınca sembol kimliği kalır. */
      custom: true, symbol: String(e.bodyType || '').split(':')[1] || '',
      symKind: 'backshell', accessoryRole: String(e.bodyType || '').split(':')[0], raw: e
    }));
    return Array.from(new Map(builtin.concat(user).map(r => [r.id, r])).values());
  }

  function backshellDetail(r) {
    const e = r.raw;
    if (e.custom) {
      return [
        [t('ui.lib.f.name'), e.name], [t('ui.lib.f.manufacturer'), e.manufacturer],
        [t('ui.lib.f.partNumber'), e.partNumber],
        [t('ui.lib.f.bodyType'), e.bodyType], [t('ui.lib.f.shellSize'), e.shellSize],
        [t('ui.lib.f.entryMm'), e.entryMm], [t('ui.lib.f.massG'), e.massG],
        [t('ui.lib.f.stockNo'), e.ehsimStockNo], [t('ui.lib.f.note'), e.note]
      ];
    }
    /* Yerleşik katalog kaydı. null alanlar val() sayesinde "—" görünür; bu
     * kataloglarda null "BİLİNMİYOR" demektir (bkz. data/backshells.js). */
    return [
      [t('ui.lib.f.name'), e.name], [t('ui.lib.f.family'), e.family],
      [t('ui.lib.f.role'), window.HBackshells ? HBackshells.roleLabel(e.role) : e.role],
      [t('ui.lib.f.manufacturer'), e.manufacturer], [t('ui.lib.f.partPattern'), e.partPattern],
      [t('ui.lib.f.bodyType'), trOf(HSchema.BACKSHELL_TYPES, e.type)],
      [t('ui.lib.f.catalogSymbol'), e.symbol],
      [t('ui.lib.f.shellSizes'), e.shellSizes],
      [t('ui.lib.f.angle'), e.angle],
      [t('ui.lib.f.emiBand'), e.emiBand], [t('ui.lib.f.strainRelief'), e.strainRelief],
      [t('ui.lib.f.entryMm'), e.cableEntryMm], [t('ui.lib.f.massG'), e.massG],
      [t('ui.lib.f.stockNo'), e.ehsimStockNo],
      [t('ui.lib.f.standard'), e.standard], [t('ui.lib.f.verified'), e.verified],
      [t('ui.lib.f.source'), e.source || e.sourceNote], [t('ui.lib.f.note'), e.note]
    ];
  }

  function insertRows() {
    if (!window.HInserts) return [];
    const out = [];
    HInserts.families().forEach((f) => {
      HInserts.entries(f.id).forEach((rec) => {
        out.push({
          id: f.id + '/' + rec.code,
          name: f.tr.split(' (')[0] + ' — ' + rec.code,
          sub: t('ui.lib.sub.cavities', { n: rec.contacts }) +
            (rec.verified ? '' : t('ui.lib.sub.unverified')),
          pn: rec.sizeGroups.map((x) => '#' + x.size + '×' + x.count).join(' + '),
          custom: false, symbol: '', insertFamily: f.tr, pinCounts: [rec.contacts],
          raw: Object.assign({ familyTr: f.tr }, rec)
        });
      });
    });
    return out;
  }

  function insertDetail(r) {
    const e = r.raw;
    /* e.familyTr insert ailesinin KATALOG adıdır (MIL-STD-1560 vb.) — veri. */
    return [
      [t('ui.lib.f.family'), e.familyTr], [t('ui.lib.f.layoutCode'), e.code],
      [t('ui.lib.f.cavityCount'), e.contacts],
      [t('ui.lib.f.sizeDist'), e.sizeGroups.map((x) => '#' + x.size + ' × ' + x.count)],
      [t('ui.lib.f.rowDist'), e.rows],
      [t('ui.lib.f.verified'), e.verified], [t('ui.lib.f.source'), e.source || e.sourceNote],
      [t('ui.lib.f.note'), e.note]
    ];
  }

  function wirespecRows() {
    if (!window.HWireSpec) return [];
    return HWireSpec.cableTypes().map((t) => ({
      id: t.id, name: t.tr || t.id, sub: t.spec || t.family || '',
      pn: t.id, custom: false, symbol: '', raw: t
    }));
  }

  function wirespecDetail(r) {
    const e = r.raw;
    return [
      [t('ui.lib.f.type'), e.id], [t('ui.lib.f.family'), e.family], [t('ui.lib.f.spec'), e.spec],
      [t('ui.lib.f.insulation'), e.insulation], [t('ui.lib.f.plating'), e.plating],
      [t('ui.lib.f.tempC'), e.tempC], [t('ui.lib.f.voltV'), e.voltV],
      [t('ui.lib.f.awgRange'), e.awgRange ? (e.awgRange.thin + ' – ' + e.awgRange.thick) : null],
      [t('ui.lib.f.wallMm'), e.wallMm], [t('ui.lib.f.conductors'), e.conductors],
      [t('ui.lib.f.shielded'), e.shielded], [t('ui.lib.f.note'), e.note]
    ];
  }

  function crimpRows() {
    if (!window.HCrimpSpec) return [];
    return HCrimpSpec.PULL_FORCE.map((r) => {
      const f = HCrimpSpec.pullForce(r.awg);
      return {
        id: 'awg-' + r.awg, name: 'AWG ' + r.awg,
        sub: t('ui.lib.sub.pullForce'), pn: f ? (f.lbf + ' lbf · ' + f.newton + ' N') : '',
        custom: false, symbol: '', raw: r
      };
    });
  }

  function crimpDetail(r) {
    const f = HCrimpSpec.pullForce(r.raw.awg);
    /* CRIMP_HEIGHT_METHOD data/crimpspec.js'ten hazır metindir — kalite
     * şartnamesi alıntısıdır, burada yeniden yazılmaz. */
    return [
      [t('ui.lib.f.section'), 'AWG ' + r.raw.awg],
      [t('ui.lib.f.pullForce'), f ? f.lbf + ' lbf' : null],
      [t('ui.lib.f.pullForceSi'), f ? f.newton + ' N' : null],
      [t('ui.lib.f.crimpHeightMethod'), HCrimpSpec.CRIMP_HEIGHT_METHOD]
    ];
  }

  /* Sembol seçenekleri yalnızca konektör grubundan gelir (kütüphane kaydı bir
   * konektörü tarif eder; terminal sembolü buraya girmemeli). */
  function connectorSymbolOptions() {
    return Object.keys(HSymbols.SYMBOLS)
      .filter((k) => HSymbols.SYMBOLS[k].group === 'Konektör')
      .map((k) => ({ id: k, tr: HSymbols.SYMBOLS[k].label }));
  }

  /* Terminal sembolleri — kullanıcı terminal kaydı için.
   *
   * NEDEN EKLENDİ: terminalRows() zaten kayıttaki `symbol` alanını okuyordu ama
   * formda o alanı dolduracak bir giriş YOKTU; alan hep boş kalıyor, kullanıcı
   * kaydı yalnızca terminal TİPİNİN sembolüne düşüyordu. Tip listesi
   * (HSchema.TERMINAL_TYPES) her uç biçimini kapsamadığı için (ör. bayrak tipi
   * faston, lehimli manşon, ekran sonlandırıcı) kullanıcının kendi kaydına
   * doğru çizimi seçebilmesi gerekir; aksi hâlde bu semboller uygulamanın
   * hiçbir yerinden erişilemeyen ölü çizimler olurdu. */
  function terminalSymbolOptions() {
    /* Sembol ADLARI (HSymbols.SYMBOLS[k].label) çizim kütüğünden gelir ve
       burada çevrilmez; yalnız "boş bırak" seçeneği bir arayüz metnidir. */
    return [labeled({ id: '' }, 'ui.lib.opt.fromTermType')].concat(
      Object.keys(HSymbols.SYMBOLS)
        .filter((k) => HSymbols.SYMBOLS[k].group === 'Terminal')
        .map((k) => ({ id: k, tr: HSymbols.SYMBOLS[k].label })));
  }

  /* ================= Kategoriler =================
   *
   * KAYNAK: data/library.js — `HLibrary.CATEGORIES` ({ id, tr, note } dizisi)
   * ve kayıtlardaki `category` alanı.
   *
   * NEDEN HER ERİŞİM KORUMALI: kategori verisi bu dosyadan BAĞIMSIZ gelir.
   * Alan hiç yoksa (eski sürüm, yarım yüklenmiş dosya) gruplamayı kapatıp
   * eski düz listeye düşmek gerekir — kütüphanenin AÇILMAMASI, gruplarının
   * olmamasından çok daha ağır bir arızadır. `categoryDefs()` bu kararın tek
   * noktasıdır: null dönerse gruplama yoktur.
   *
   * NEDEN "Kategorisiz" AYRI BİR GRUP: kategorisi boş ya da CATEGORIES içinde
   * bulunmayan bir kimlik taşıyan kayıt GİZLENEMEZ. Gizlenirse liste sessizce
   * eksilir ve kullanıcı var olan bir parçayı "kütüphanede yok" sanır. Bu
   * grup, veride eksik kalan kategorileri de görünür kılar. */
  const UNCATEGORIZED_ID = '__uncategorized__';

  function categoryDefs() {
    const src = (window.HLibrary && HLibrary.CATEGORIES) || null;
    if (!Array.isArray(src) || !src.length) return null;
    const out = src.filter((c) => c && c.id).map((c) => ({
      id: String(c.id), tr: c.tr || String(c.id), note: c.note || ''
    }));
    return out.length ? out : null;
  }

  /* Kategori adı, arayüz dilinde.
   *
   * KAYNAK SIRASI: önce bu dosyanın sözlüğü (İngilizcesi orada), sonra
   * data/library.js'teki Türkçe ad, en sonda ham kimlik. Sözlüğe yazılmamış
   * yeni bir kategori böylece kaybolmaz, yalnız Türkçe kalır — kaybolmasından
   * iyidir (core/i18n.js'in eksik çeviri politikasıyla aynı ilke). */
  function categoryLabel(id) {
    if (!id) return '';
    const key = 'ui.lib.cat.' + String(id);
    if (Object.prototype.hasOwnProperty.call(TR, key)) return t(key);
    const defs = categoryDefs();
    if (!defs) return String(id);
    const d = defs.find((c) => c.id === String(id));
    return d ? d.tr : String(id);
  }

  /* Yeni konektör formundaki kategori açılır listesi. Kategori verisi yoksa
   * TEK bir "(kategorisiz)" seçeneği kalır: boş bir açılır liste, kullanıcıya
   * doldurulacak ama doldurulamayan bir alan gösterirdi. */
  function categoryOptions() {
    const defs = categoryDefs() || [];
    /* Kategori ADLARI HLibrary.CATEGORIES'ten gelir (katalog verisi);
       İngilizcesi orada yoksa Türkçe kalır — bilinen sınır. */
    return [labeled({ id: '' }, 'ui.lib.opt.uncategorized')]
      .concat(defs.map((c) => ({ id: c.id, tr: categoryLabel(c.id) })));
  }

  /* Satırları kategori gruplarına ayırır.
   * Dönüş: [{ id, tr, note, rows }] — ya da gruplama yapılamıyorsa null.
   * SÖZLEŞME: grupların satır sayıları toplamı GİRDİYE EŞİTTİR. Boş gruplar
   * atılır (boş "RF / Koaks" başlığı bilgi değil gürültüdür), ama boş olmayan
   * hiçbir kayıt düşmez. */
  function groupRows(rows) {
    const defs = categoryDefs();
    if (!defs) return null;
    const byId = Object.create(null);
    const groups = defs.map((d) => {
      /* Grup adı çevrilir; `note` katalogda parça ailesi listesidir
       * ('MIL-DTL-38999, 5015, …') ve veri olduğu için çevrilmez. */
      const g = { id: d.id, tr: categoryLabel(d.id), note: d.note, rows: [] };
      byId[d.id] = g;
      return g;
    });
    const other = {
      id: UNCATEGORIZED_ID, tr: t('ui.lib.cat.uncategorized'),
      note: t('ui.lib.cat.uncategorizedNote'),
      rows: []
    };
    (rows || []).forEach((r) => {
      const g = byId[String((r && r.category) || '')];
      (g || other).rows.push(r);
    });
    groups.push(other);
    return groups.filter((g) => g.rows.length);
  }

  /* TABS'ın metin alanları (`tr`, `ph`, `readOnlyNote`, `emptyNote`) SABİT
   * DEĞİL, OKUNDUĞU ANDA ÇÖZÜLEN erişimcilerdir (labeled/fld/trProp — bkz.
   * trProp başlığındaki gerekçe). Sabit metin yazılsaydı dil değişince sekme
   * adları ve form etiketleri Türkçe donardı. */
  const TABS = [
    labeled({
      id: 'connectors', rows: connectorRows, detail: connectorDetail,
      group: true, filters: ['category', 'pins'],
      /* Konektörler kendi eski depolama anahtarını kullanır (bkz. data/library.js) */
      addFn: (v) => HLibrary.addCustom(v),
      delFn: (id) => HLibrary.removeCustom(id),
      form: [
        fld('name', 'ui.lib.f.nameSeries', { required: true, phKey: 'ui.lib.ph.connName' }),
        fld('manufacturer', 'ui.lib.f.manufacturer', { phKey: 'ui.lib.ph.mfr' }),
        fld('partPattern', 'ui.lib.f.partPattern', { phKey: 'ui.lib.ph.partPattern' }),
        fld('ehsimStockNo', 'ui.lib.f.stockNo', { phKey: 'ui.lib.ph.stockNo' }),
        fld('category', 'ui.lib.f.category', { opts: categoryOptions }),
        fld('symbol', 'ui.lib.f.symbol', { opts: connectorSymbolOptions }),
        fld('gender', 'ui.lib.f.gender', { opts: () => HSchema.GENDERS }),
        fld('faceLayout', 'ui.lib.f.faceLayout', { opts: () => (window.HFace ? HFace.LAYOUTS : []) }),
        fld('mountType', 'ui.lib.f.mountType', { opts: () => HSchema.MOUNT_TYPES }),
        fld('defaultBoot', 'ui.lib.f.defaultBoot', { opts: () => HSchema.BOOT_TYPES }),
        fld('defaultBackshell', 'ui.lib.f.defaultBackshell', { opts: () => HSchema.BACKSHELL_TYPES }),
        fld('shellPresent', 'ui.lib.f.shell', {
          opts: () => [labeled({ id: '1' }, 'ui.lib.v.present'), labeled({ id: '0' }, 'ui.lib.v.absent')]
        }),
        fld('massG', 'ui.lib.f.massG', { num: true, phKey: 'ui.lib.ph.massUnknown' }),
        fld('note', 'ui.lib.f.note')
      ],
      /* Form değerleri kütüphane kaydı şemasına burada çevrilir: shell bir
       * nesnedir, numbering varsayılanı gerekir. */
      build: (v) => ({
        name: v.name, family: v.name, manufacturer: v.manufacturer,
        partPattern: v.partPattern, symbol: v.symbol, faceLayout: v.faceLayout,
        /* Stok numarası ve kategori kayda AYNI ADLA taşınır: data/library.js
         * `ehsimStockNo`'yu addCustom içinde normalize eder, `category` de
         * gruplama için doğrudan okunur. Ara dönüşüm katmanı YOK — alan adı
         * bir uçta değişip diğerinde kalırsa sessiz kopukluk doğar. */
        ehsimStockNo: v.ehsimStockNo, category: v.category,
        gender: v.gender, mountType: v.mountType,
        shell: { present: v.shellPresent === '1', groundable: true },
        numbering: { scheme: 'numeric', order: 'row' },
        defaultBoot: v.defaultBoot, defaultBackshell: v.defaultBackshell,
        commonPinCounts: [],
        massG: v.massG === '' || v.massG == null ? null : Number(v.massG),
        note: v.note
      })
    }, 'ui.lib.tab.connectors'),
    labeled({
      id: 'terminals', rows: terminalRows, detail: terminalDetail, filters: ['terminalType', 'source'],
      part: 'terminal',
      form: [
        fld('name', 'ui.lib.f.name', { required: true, phKey: 'ui.lib.ph.termName' }),
        fld('manufacturer', 'ui.lib.f.manufacturer'),
        fld('partNumber', 'ui.lib.f.partNumber'),
        fld('ehsimStockNo', 'ui.lib.f.stockNo', { phKey: 'ui.lib.ph.stockNo' }),
        fld('terminalType', 'ui.lib.f.terminalType', { opts: () => HSchema.TERMINAL_TYPES }),
        /* Bu alan BİLEREK `key: 'symbol'` biçiminde açık yazıldı (fld() ile
         * değil): tests/libdata-backshells-test.js, terminal sembollerinin
         * ölü çizim olmadığını `key: 'symbol' … opts: terminalSymbolOptions`
         * bağını kaynakta arayarak bekçiliyor. Bağ gerçek, yalnız yazımı
         * testin gördüğü biçimde tutuluyor. */
        labeled({ key: 'symbol', opts: terminalSymbolOptions }, 'ui.lib.f.symbol'),
        fld('awgRange', 'ui.lib.f.awgRange', { phKey: 'ui.lib.ph.awgRange' }),
        fld('material', 'ui.lib.f.material'),
        fld('plating', 'ui.lib.f.plating'),
        fld('ratedCurrentA', 'ui.lib.f.ratedCurrent', { num: true }),
        fld('crimpTool', 'ui.lib.f.crimpTool'),
        fld('massG', 'ui.lib.f.massG', { num: true, phKey: 'ui.lib.ph.massUnknown' }),
        fld('note', 'ui.lib.f.note')
      ]
    }, 'ui.lib.tab.terminals'),
    labeled({
      id: 'cables', rows: cableRows, detail: cableDetail, filters: ['cableCategory', 'source'],
      part: 'cable',
      form: [
        fld('name', 'ui.lib.f.name', { required: true, phKey: 'ui.lib.ph.cableName' }),
        fld('manufacturer', 'ui.lib.f.manufacturer'),
        fld('partNumber', 'ui.lib.f.partNumber'),
        fld('ehsimStockNo', 'ui.lib.f.stockNo', { phKey: 'ui.lib.ph.stockNo' }),
        fld('conductorCount', 'ui.lib.f.conductorCount', { num: true }),
        fld('awg', 'ui.lib.f.awg'),
        /* Evet/Hayır ORTAK sözlükten (core/i18n.js common.*): üç dosyada üç
         * kopya olmasın. */
        fld('shielded', 'ui.lib.f.shielded', {
          opts: () => [
            { id: '', tr: tCommon('common.no', 'Hayır') },
            { id: '1', tr: tCommon('common.yes', 'Evet') }
          ]
        }),
        fld('standard', 'ui.lib.f.standard', { phKey: 'ui.lib.ph.cableStandard' }),
        fld('odMm', 'ui.lib.f.odMm', { num: true }),
        fld('massPerMeterG', 'ui.lib.f.massPerM', { num: true, phKey: 'ui.lib.ph.massUnknown' }),
        fld('note', 'ui.lib.f.note')
      ]
    }, 'ui.lib.tab.cables'),
    labeled({
      id: 'contacts', rows: contactRows, detail: contactDetail, filters: ['contactSize', 'source'],
      part: 'contact',
      form: [
        fld('name', 'ui.lib.f.name', { required: true, phKey: 'ui.lib.ph.contactName' }),
        fld('size', 'ui.lib.f.contactSize', { phKey: 'ui.lib.ph.contactSize' }),
        fld('manufacturer', 'ui.lib.f.manufacturer'),
        fld('pinPN', 'ui.lib.f.pinPN'),
        fld('socketPN', 'ui.lib.f.socketPN'),
        fld('ehsimStockNo', 'ui.lib.f.stockNo', { phKey: 'ui.lib.ph.stockNo' }),
        fld('awgMin', 'ui.lib.f.awgMin', { num: true }),
        fld('awgMax', 'ui.lib.f.awgMax', { num: true }),
        fld('currentA', 'ui.lib.f.ratedCurrent', { num: true }),
        fld('tool', 'ui.lib.f.crimpTool'),
        fld('positioner', 'ui.lib.f.positioner'),
        fld('note', 'ui.lib.f.note')
      ]
    }, 'ui.lib.tab.contacts'),
    trProp(labeled({
      id: 'backshells', rows: backshellRows, detail: backshellDetail, filters: ['accessoryRole', 'source'],
      part: 'backshell',
      form: [
        fld('name', 'ui.lib.f.name', { required: true, phKey: 'ui.lib.ph.backshellName' }),
        fld('manufacturer', 'ui.lib.f.manufacturer'),
        fld('partNumber', 'ui.lib.f.partNumber'),
        fld('bodyType', 'ui.lib.f.bodyType', {
          /* Backshell ve buşon tipleri TEK listede birleştirilir: kullanıcı için
           * ikisi de "konektörün arkasına takılan parça"dır, ayrı iki açılır
           * liste gereksiz bir ayrım olurdu. Önek hangisi olduğunu söyler.
           * Tip adı (b.tr) ÇEKİRDEKTEN gelir; yalnız önek çevrilir. */
          opts: () => HSchema.BACKSHELL_TYPES.filter((b) => b.id !== 'none')
            .map((b) => ({
              id: 'backshell:' + b.id,
              tr: t('ui.lib.opt.backshellPrefix', { name: trOf(HSchema.BACKSHELL_TYPES, b.id) })
            }))
            .concat(HSchema.BOOT_TYPES.filter((b) => b.id !== 'none')
              .map((b) => ({
                id: 'boot:' + b.id,
                tr: t('ui.lib.opt.bootPrefix', { name: trOf(HSchema.BOOT_TYPES, b.id) })
              })))
            .concat({ id:'cover', tr:t('ui.lib.opt.coverType') })
        }),
        fld('shellSize', 'ui.lib.f.shellSize', { phKey: 'ui.lib.ph.shellSize' }),
        fld('entryMm', 'ui.lib.f.entryMm', { num: true }),
        fld('massG', 'ui.lib.f.massG', { num: true, phKey: 'ui.lib.ph.massUnknown' }),
        /* EHSİM stok numarası kuruma özgüdür; yerleşik katalogda daima null
         * bırakılır (bkz. data/backshells.js), kullanıcı burada girer ve
         * core/derive.js onu Malzeme Listesi'ne taşır. */
        fld('ehsimStockNo', 'ui.lib.f.stockNo'),
        fld('note', 'ui.lib.f.note')
      ]
      /* Sekme boşken (ör. data/backshells.js yüklenmediyse) gösterilen açıklama.
       * Yerleşik katalog artık var; boşluk görülüyorsa sebebi eksik dosyadır. */
    }, 'ui.lib.tab.backshells'), 'emptyNote', 'ui.lib.note.backshellsEmpty'),
    trProp(labeled({
      id: 'inserts', rows: insertRows, detail: insertDetail, filters: ['insertFamily', 'pins']
    }, 'ui.lib.tab.inserts'), 'readOnlyNote', 'ui.lib.note.inserts'),
    trProp(labeled({
      id: 'wirespec', rows: wirespecRows, detail: wirespecDetail
    }, 'ui.lib.tab.wirespec'), 'readOnlyNote', 'ui.lib.note.wirespec'),
    trProp(labeled({
      id: 'crimp', rows: crimpRows, detail: crimpDetail
    }, 'ui.lib.tab.crimp'), 'readOnlyNote', 'ui.lib.note.crimp')
  ];

  function tabDef(id) {
    return TABS.find((t) => t.id === id) || TABS[0];
  }

  /* ================= Liste / detay ================= */

  function hasSourceLink(row) {
    return /^https?:\/\//i.test(String(row.raw?.source || '').trim());
  }

  function isVerifiedRow(row) {
    return !!row.raw && !HLibrary.isUnverified(row.raw);
  }

  /* Saf süzgeç: modül durumuna DOKUNMAZ, bu yüzden DOM olmadan sınanabilir
   * (bkz. tests/library-test.js). Arama ve hızlı süzgeçler aynı yerde çünkü
   * ikisi de "listede hangi satırlar kalır" sorusunu yanıtlar; ayrılırlarsa
   * sayaçlardan biri diğerinin elediğini saymaya başlar. */
  function filterRows(rows, q, f) {
    let out = rows || [];
    const s = f || {};

    const exactFields = ['gender', 'mount', 'family', 'terminalType', 'cableCategory',
      'contactSize', 'accessoryRole', 'insertFamily'];
    const activeFields = exactFields.filter((field) => s[field]);
    if (activeFields.length) out = out.filter((r) => activeFields.every((field) => r[field] === s[field]));

    if (s.category === UNCATEGORIZED_ID) {
      const known = new Set((categoryDefs() || []).map((item) => item.id));
      out = out.filter((r) => !known.has(r.category));
    } else if (s.category) {
      out = out.filter((r) => r.category === s.category);
    }

    if (s.pins) {
      const n = Number(s.pins);
      /* BİLİNMEYEN ELENMEZ (bkz. başlık): pin sayısı listesi boş olan kayıt
       * "uymuyor" değil "bilinmiyor" demektir. */
      out = out.filter((r) => !Array.isArray(r.pinCounts) || !r.pinCounts.length ||
        r.pinCounts.indexOf(n) >= 0);
    }

    if (s.source) out = out.filter((r) => (s.source === 'user') === !!r.custom);
    if (s.evidence === 'sourceLink') out = out.filter(hasSourceLink);
    if (s.evidence === 'approved') out = out.filter(isVerifiedRow);
    if (s.evidence === 'pending') out = out.filter((row) => !isVerifiedRow(row));

    const qq = norm(q).trim();
    if (qq) {
      const compact = value => value.replace(/[^a-z0-9]/g, '');
      const words = qq.split(/\s+/).map(word => ({word, part: compact(word)}));
      const partQuery = compact(qq);
      out = out.map(r => {
        const stock = r.raw?.ehsimStockNo;
        const number = norm(r.pn);
        const numbers = [number, norm(stock), ...(r.extraNumbers || []).map(norm)];
        const parts = numbers.map(compact).filter(Boolean);
        const exact = partQuery.length >= 3 && parts.includes(partQuery);
        const terminal = r.terminalType && HSchema.TERMINAL_TYPES.find((item) => item.id === r.terminalType);
        const terms = terminal ? [terminal.tr, terminal.en] : [];
        const hay = norm([r.id, r.name, r.family, r.sub, r.pn, stock, ...terms, ...numbers].join(' '));
        if (!exact && !words.every(({word, part}) =>
          hay.includes(word) || (part.length >= 3 && parts.some(value => value.includes(part))))) return null;
        const rank = numbers.includes(qq) ? 0 : exact ? 1 :
          numbers.some(value => value.startsWith(qq)) ? 2 : 3;
        return { row: r, rank };
      }).filter(Boolean).sort((a,b) => a.rank - b.rank).map(value => value.row);
    }
    return out;
  }

  function filteredRows(def, allRows = def.rows() || []) {
    return filterRows(allRows, query, def.filters ? filters : null);
  }

  function anyFilterOn() {
    return Object.values(filters).some(Boolean);
  }

  function resetSearch() {
    query = '';
    filters = {};
    collapsed = {};
    filtersRefined = false;
    searchEl.value = '';
  }

  function switchLibraryTab(id) {
    if (id === activeTab) return;
    activeTab = id;
    selectedId = null;
    compareId = null;
    formOpen = false;
    resetSearch();
    render();
    const tab = tabsEl.querySelector('.lib-tab.active');
    tab?.focus({ preventScroll: true });
    tab?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }

  function renderTabs() {
    tabsEl.innerHTML = '';
    const parts = TABS.filter((tab) => tab.form);
    const references = TABS.filter((tab) => !tab.form);
    [[parts, 'parts'], [references, 'reference']].forEach(([tabs, section]) => {
      const group = h('div', 'lib-tab-section');
      group.setAttribute('role', 'group');
      group.setAttribute('aria-label', t('ui.lib.nav.' + section));
      group.appendChild(h('span', 'lib-tab-section-title', t('ui.lib.nav.' + section)));
      tabs.forEach((tab) => {
        const active = tab.id === activeTab;
        const button = h('button', 'lib-tab' + (active ? ' active' : ''), tab.tr);
        button.id = 'libTab-' + tab.id;
        button.type = 'button';
        button.tabIndex = active ? 0 : -1;
        button.setAttribute('role', 'tab');
        button.setAttribute('aria-selected', String(active));
        button.setAttribute('aria-controls', listEl.parentNode.id);
        const count = h('span', 'lib-tab-count', String((tab.rows() || []).length));
        count.setAttribute('aria-hidden', 'true');
        button.appendChild(count);
        button.addEventListener('click', () => switchLibraryTab(tab.id));
        group.appendChild(button);
      });
      tabsEl.appendChild(group);
    });
    listEl.parentNode.setAttribute('aria-labelledby', 'libTab-' + activeTab);
  }

  /* Tek satır. İKİ SATIRLI DÜZEN (bkz. başlık): üstte ad, altında vurgulu
   * parça numarası + üretici. Eski düzende ad / üretici / parça numarası üç
   * ayrı sütundu ve numara en soluk olanıydı. */
  function rowEl(def, r) {
    const row = h('div', 'lib-row' + (r.id === selectedId ? ' sel' : ''));
    row.dataset.catalogRow = r.id;
    const chooser = h('button', 'lib-row-pick');
    chooser.type = 'button';
    chooser.setAttribute('aria-pressed', String(r.id === selectedId));
    chooser.setAttribute('aria-controls', 'libDetail');
    row.appendChild(chooser);
    const sym = symbolPreview(r.symbol, r.symKind);
    if (sym) {
      const s = h('span', 'lib-sym-wrap');
      s.innerHTML = sym;
      chooser.appendChild(s);
    }

    const main = h('span', 'lib-main');
    /* r.name / r.pn / r.sub KATALOG VERİSİDİR; çevrilen yalnızca eksik
       değerin yerine geçen yer tutucular ve rozettir. */
    main.appendChild(h('span', 'lib-name', r.name || t('ui.lib.row.unnamed')));
    const line2 = h('span', 'lib-sub');
    /* Parça numarası yoksa yer tutucu yazılır: boş bir satır, numarası olan
     * ve olmayan kayıtları görsel olarak ayırt edilemez kılardı. */
    line2.appendChild(h('span', 'lib-pn', r.pn || t('ui.lib.row.noPn')));
    if (r.sub) line2.appendChild(h('span', 'lib-mfr-inline', r.sub));
    main.appendChild(line2);
    chooser.appendChild(main);

    chooser.appendChild(h('span', 'lib-tag' + (r.custom ? ' user' : ''),
      t(HLibrary.isUnverified && HLibrary.isUnverified(r.raw) ? 'ui.lib.row.unverified' : r.custom ? 'ui.lib.row.user' : 'ui.lib.row.builtin')));

    chooser.addEventListener('click', () => {
      const restore = document.activeElement === chooser;
      selectedId = r.id;
      formOpen = false;
      render();
      if (restore) listEl.querySelector('.lib-row.sel .lib-row-pick')?.focus();
    });

    /* Silme YALNIZCA kullanıcı kayıtlarında. Yerleşik kayıt dosyadan gelir;
     * "silinmiş" gibi görünen bir yerleşik kayıt uygulama yeniden açılınca
     * geri gelirdi — yani düğme yalan söylerdi. */
    if (r.custom) {
      const del = h('button', 'row-del-btn', '✕');
      del.type = 'button';
      del.title = t('ui.lib.row.delTitle');
      del.addEventListener('click', async (e) => {
        e.stopPropagation();
        if(HLibrary.sunucuAcik()) {
          try{await HSunucu.kutuphaneSil(r.id);}catch(err){toast(err.message,'warn');return;}
        } else {
        if (def.delFn) def.delFn(r.id);
        else if (def.part) HLibrary.removeCustomPart(def.part, r.id);
        }
        if (selectedId === r.id) selectedId = null;
        render();
        toast(t('ui.lib.toast.deleted'));
      });
      row.appendChild(del);
    }
    return row;
  }

  /* Katlanabilir grup başlığı. Kayıt sayısı başlıkta durur ki grup kapalıyken
   * bile "burada ne kadar var" görünsün — kapalı ve boş grup aynı görünürse
   * kullanıcı kapalı grubu boş sanır. */
  function groupHeaderEl(g, open) {
    const b = h('button', 'lib-group' + (open ? ' open' : ''));
    b.type = 'button';
    b.setAttribute('aria-expanded', open ? 'true' : 'false');
    b.dataset.group = g.id;
    if (g.note) b.title = g.note;
    b.appendChild(h('span', 'lib-group-caret', open ? '▾' : '▸'));
    b.appendChild(h('span', 'lib-group-name', g.tr));
    b.appendChild(h('span', 'lib-group-count', String(g.rows.length)));
    b.addEventListener('click', () => {
      const restore = document.activeElement === b;
      collapsed[g.id] = open;
      renderList(tabDef(activeTab));
      if (restore) [...listEl.querySelectorAll('.lib-group')].find(x => x.dataset.group === b.dataset.group)?.focus();
    });
    return b;
  }

  function renderList(def, allRows = def.rows() || [], rows = filteredRows(def, allRows)) {
    const hasQuery = Boolean(query.trim());
    const unknownRows = filters.pins ? rows.filter(row => !row.pinCounts?.length) : [];
    const confirmed = unknownRows.length ? rows.filter(row => row.pinCounts?.length) : rows;
    const groups = def.group && !hasQuery && !filters.category ? groupRows(confirmed) : null;
    const previous = new Map();
    if (window.HMotion && !HMotion.reduced() && hasQuery) {
      Array.from(listEl.querySelectorAll('[data-catalog-row]')).slice(0, 35).forEach(row =>
        previous.set(row.dataset.catalogRow, row.getBoundingClientRect().top));
    }
    listEl.innerHTML = '';

    const narrowed = hasQuery || (def.filters && anyFilterOn());
    const unknownPins = filters.pins ? rows.filter((row) => !row.pinCounts?.length).length : 0;
    countEl.textContent = (narrowed
      ? t('ui.lib.countMatches', { n: confirmed.length, total: allRows.length })
      : t('ui.lib.count', { n: rows.length })) +
      (unknownPins ? t('ui.lib.countUnknownPins', { n: unknownPins }) : '');
    resetBtn.hidden = !narrowed;

    if (!rows.length) {
      const note = h('div', 'lib-empty');
      /* Arama metni KULLANICININ yazdığıdır; şablona değişken olarak girer. */
      note.textContent = narrowed
        ? (hasQuery && !anyFilterOn() ? t('ui.lib.empty.search', { q: query })
          : t('ui.lib.empty.filter'))
        : (def.emptyNote || t('ui.lib.empty.tab'));
      listEl.appendChild(note);
      return;
    }

    if (!groups) {
      /* KORUMA YOLU: HLibrary.CATEGORIES yoksa groupRows null döner ve
       * kütüphane eski düz listesiyle çalışmaya devam eder. */
      confirmed.forEach((r) => listEl.appendChild(rowEl(def, r)));
    } else {
      if (!narrowed && !selectedId) listEl.appendChild(h('p', 'lib-browse-hint', t('ui.lib.browse')));
      groups.forEach((g) => {
        const showMatch = narrowed || g.rows.some(row => row.id === selectedId);
        const open = collapsed[g.id] == null ? showMatch : !collapsed[g.id];
        listEl.appendChild(groupHeaderEl(g, open));
        if (open) g.rows.forEach((r) => listEl.appendChild(rowEl(def, r)));
      });
    }
    if (unknownRows.length) {
      const uncertain = h('details', 'lib-unknown-pins');
      uncertain.open = unknownRows.some(r => r.id === selectedId);
      uncertain.appendChild(h('summary', null, t('ui.lib.unknownPinGroup', { n: unknownRows.length })));
      unknownRows.forEach(r => uncertain.appendChild(rowEl(def, r)));
      listEl.appendChild(uncertain);
    }
    if (previous.size) {
      Array.from(listEl.querySelectorAll('[data-catalog-row]')).slice(0, 35).forEach(row => {
        const oldTop = previous.get(row.dataset.catalogRow);
        const shift = oldTop - row.getBoundingClientRect().top;
        if (Number.isFinite(shift) && Math.abs(shift) > 1 && Math.abs(shift) < 160)
          HMotion.play(row, [{ translate: '0 ' + shift + 'px' }, { translate: '0 0' }]);
      });
    }
    scrollSelectedIntoView();
  }

  /* Seçili satır listenin dışında kalmış olabilir (yeni kayıt eklendiğinde ya
   * da denetçiden "Kütüphanede Göster" ile gelindiğinde). 'nearest' görünürse
   * hiçbir şey yapmaz; görünmüyorsa en az kaydırmayla getirir. */
  function scrollSelectedIntoView() {
    const el = listEl.querySelector('.lib-row.sel');
    if (el && el.scrollIntoView) el.scrollIntoView({ block: 'nearest' });
  }

  /* ================= Hızlı süzgeçler =================
   *
   * NEDEN AÇILIR LİSTE, ROZET (chip) DEĞİL: pin sayısı seçenekleri kataloğa
   * göre yirmiyi aşıyor; yan yana yirmi rozet, sadeleştirmesi istenen ekranı
   * daha da kalabalıklaştırırdı. */
  function pinCountOptions(rows) {
    const seen = new Set(rows.flatMap((row) => row.pinCounts || [])
      .filter((count) => Number.isInteger(count) && count > 0));
    if (filters.pins) seen.add(Number(filters.pins));
    return [...seen].sort((a, b) => a - b)
      .map((count) => ({ id: String(count), tr: t('ui.lib.filter.pinsN', { n: count }) }));
  }

  function filterSelect(label, key, opts) {
    const wrap = h('label', 'lib-filter' + (filters[key] ? ' on' : ''));
    wrap.appendChild(h('span', 'lib-filter-lbl', label));
    const sel = document.createElement('select');
    sel.dataset.libFilter = key;
    [{ id: '', tr: t('ui.lib.filter.all') }, ...opts].forEach((o) => {
      const opt = document.createElement('option');
      opt.value = o.id; opt.textContent = o.tr;
      sel.appendChild(opt);
    });
    sel.value = filters[key] || '';
    sel.addEventListener('change', () => {
      filters[key] = sel.value;
      /* Süzgeç değişince katlama sıfırlanır: eşleşen kayıtları kapalı bir
       * grubun içinde saklamak, süzgecin "hiç sonuç yok" demesiyle aynı
       * etkiyi yapardı. */
      collapsed = {};
      renderResults(tabDef(activeTab));
      const next = filterBarEl.querySelector('[data-lib-filter="' + key + '"]');
      (next || searchEl).focus();
    });
    wrap.appendChild(sel);
    return wrap;
  }

  function filterOptions(key, rows) {
    switch (key) {
      case 'category': {
        const groups = groupRows(rows) || [];
        const available = new Map((groupRows(filterRows(rows, query, { ...filters, category: '' })) || [])
          .map((group) => [group.id, group.rows.length]));
        if (filters.category && !groups.some((group) => group.id === filters.category)) {
          const label = filters.category === UNCATEGORIZED_ID ? t('ui.lib.cat.uncategorized') : categoryLabel(filters.category);
          groups.push({ id: filters.category, tr: label });
        }
        return groups.map((group) => ({ id: group.id, tr: group.tr + ' (' + (available.get(group.id) || 0) + ')' }));
      }
      case 'pins':
        return pinCountOptions(rows);
      case 'gender':
        return HSchema.GENDERS.map((item) => ({ id: item.id, tr: trOf(HSchema.GENDERS, item.id) }));
      case 'mount':
        return HSchema.MOUNT_TYPES.map((item) => ({ id: item.id, tr: trOf(HSchema.MOUNT_TYPES, item.id) }));
      case 'terminalType': {
        const values = new Set(rows.map((row) => row.terminalType));
        return HSchema.TERMINAL_TYPES.filter((item) => values.has(item.id) || filters.terminalType === item.id)
          .map((item) => ({ id: item.id, tr: trOf(HSchema.TERMINAL_TYPES, item.id) }));
      }
      case 'cableCategory': {
        const values = new Set(rows.map((row) => row.cableCategory));
        if (filters.cableCategory) values.add(filters.cableCategory);
        return [...values].map((id) => {
          const key = 'ui.lib.cableCategory.' + id;
          const label = id === UNCATEGORIZED_ID ? t('ui.lib.filter.categoryUnknown') :
            Object.prototype.hasOwnProperty.call(TR, key) ? t(key) : id;
          return { id, tr: label };
        }).sort((a, b) => a.tr.localeCompare(b.tr, uiLang()));
      }
      case 'accessoryRole':
        return ['backshell', 'boot', 'cover'].filter((id) =>
          filters.accessoryRole === id || rows.some((row) => row.accessoryRole === id))
          .map((id) => labeled({ id }, 'ui.lib.filter.' + id));
      case 'source':
        return [labeled({ id: 'builtin' }, 'ui.lib.filter.builtin'), labeled({ id: 'user' }, 'ui.lib.filter.user')];
      case 'evidence':
        return ['sourceLink', 'approved', 'pending'].map((id) => labeled({ id }, 'ui.lib.filter.' + id));
      default: {
        // Family is narrowed by the other connector controls. Read-only
        // inserts and contact sizes remain available if another field conflicts.
        const available = key === 'family' ? filterRows(rows, query, { ...filters, family: '' }) : rows;
        const values = new Set(available.map((row) => row[key]).filter(Boolean));
        if (filters[key]) values.add(filters[key]);
        return [...values].sort((a, b) => a.localeCompare(b, uiLang(), { numeric: true }))
          .map((id) => ({ id, tr: id }));
      }
    }
  }

  const FILTER_LABELS = {
    category: 'ui.lib.f.category', pins: 'ui.lib.filter.pins', gender: 'ui.lib.filter.gender',
    mount: 'ui.lib.filter.mount', family: 'ui.lib.filter.family', terminalType: 'ui.lib.f.terminalType',
    cableCategory: 'ui.lib.f.category', contactSize: 'ui.lib.f.contactSize', accessoryRole: 'ui.lib.filter.accessory',
    source: 'ui.lib.filter.source', evidence: 'ui.lib.filter.evidence', insertFamily: 'ui.lib.filter.family'
  };

  function renderFilters(def, rows) {
    if (!filterBarEl) return;
    filterBarEl.innerHTML = '';
    if (!def.filters) { filterBarEl.style.display = 'none'; return; }
    filterBarEl.style.display = '';
    const addControls = (keys, target) => keys.forEach((key) => {
      const options = filterOptions(key, rows);
      if (options.length || filters[key]) target.appendChild(filterSelect(t(FILTER_LABELS[key]), key, options));
    });

    const primary = h('div', 'lib-filter-primary');
    addControls(def.filters, primary);
    if (primary.childElementCount) filterBarEl.appendChild(primary);
    if (def.id === 'connectors') {
      const keys = ['gender', 'mount', 'family', 'source', 'evidence'];
      const count = keys.filter((key) => filters[key]).length;
      const refine = h('details', 'lib-filter-refine');
      refine.open = filtersRefined;
      refine.addEventListener('toggle', () => {
        if (refine.isConnected) filtersRefined = refine.open;
      });
      refine.appendChild(h('summary', null, t(count ? 'ui.lib.filter.moreActive' : 'ui.lib.filter.more', { n: count })));
      const options = h('div', 'lib-filter-advanced');
      addControls(keys, options);
      refine.appendChild(options);
      filterBarEl.appendChild(refine);
    }
  }

  /* Seçili kaydı doğrudan kanvasa konektör olarak koyar.
   *
   * NEDEN VAR: kullanıcı doğru kaydı kütüphanede bulduktan sonra pencereyi
   * kapatmak, "Ekle" menüsünden BOŞ bir konektör koymak ve denetçiden aynı
   * kaydı BİR DAHA seçmek zorundaydı. Seçim burada yapılıyorsa eylem de
   * burada olmalı.
   *
   * NEDEN HHistory.batch: HDiagram.addConnector() kendi içinde onChange
   * çağırır ve o anda konektör HENÜZ kütüphane alanlarını almamıştır. Batch
   * kullanılmazsa iki ayrı anlık görüntü oluşur; tek Ctrl+Z yalnızca kütüphane
   * uygulamasını geri alır ve kanvasta boş bir konektör kalırdı.
   *
   * REDDEDİLEN SEÇENEK: ui/diagram.js'e kütüphane kaydı alan yeni bir
   * addConnector(entry) imzası eklemek. Daha temiz olurdu ama o dosya bu iş
   * sırasında başka bir ajanda; mevcut genel API (addConnector + setSelection)
   * dışarıdan aynı sonucu veriyor. Önerilen imza rapora yazıldı. */
  function addConnectorFromEntry(entry) {
    if(window.HDiagram&&HDiagram.addLibraryConnector){
      close();HDiagram.addLibraryConnector(null,entry.id);return;
    }
    if (!window.HDiagram || !HDiagram.addConnector) {
      toast(t('ui.lib.toast.noCanvas'), 'error');
      return;
    }
    let conn = null;
    const work = () => {
      conn = HDiagram.addConnector();
      if (conn && window.HLibrary) HLibrary.applyToConnector(conn, entry);
    };
    if (window.HHistory && HHistory.batch) HHistory.batch('kutuphaneden-konektor', work);
    else work();
    if (!conn) return;

    if (window.HApp && HApp.renderAll) HApp.renderAll();
    else if (HDiagram.render) HDiagram.render();
    if (HDiagram.setSelection) HDiagram.setSelection({ type: 'connector', id: conn.id });

    /* Pencere kapanır: eylem kanvasta gerçekleşti, kullanıcının sonucu görmesi
     * gerekiyor. Açık kalsaydı "bir şey oldu mu?" sorusu doğardı. */
    close();
    toast(t('ui.lib.toast.onCanvas', { name: entry.name || t('ui.lib.row.unnamed') }));
  }

  const CATALOG_TABS = ['connectors','terminals','cables','contacts','backshells'];

  function fieldCoverage(entry, tab) {
    const checked = new Set(Array.isArray(entry.checkedFields) ? entry.checkedFields : []);
    const reference = tab === 'contacts' && !entry.custom;
    if (reference && entry.verified) ['pinPN','socketPN'].forEach(key => checked.add(key));
    const lookup = key => key.split('.').reduce((value, part) => value?.[part], entry);
    const present = value => Array.isArray(value) ? value.length > 0
      : value != null && String(value).trim() !== '';
    const assess = fields => {
      const filled = fields.filter(key => present(lookup(key)));
      if (!filled.length) return 'missing';
      const matched = filled.filter(key => checked.has(key)).length;
      if (!matched) return 'review';
      if (entry.custom && HLibrary.isUnverified(entry)) return 'declared';
      return matched === filled.length ? 'checked' : 'partial';
    };
    const pinMap = ['pinMap','pinout','terminalLabels','numbering.customLabels'];
    const dimensions = ['shell.size','shellSize','pitchMm','odMm','stripLengthMm','entryMm','cableEntryMm','studSize','size'];
    const fit = ['shellSizes','compatibleSeries','matingPairs','awgRange','awgMin','awgMax','terminalType','schemaType'];
    const exact = ['partNumber','pinPN','socketPN','partPattern'].filter(key => {
      const value = lookup(key);
      return present(value) && !/_{2,}/.test(value) && (key !== 'partPattern'
        || (!entry.template && (checked.has('partPattern') || HLibrary.catalogPartNumber(entry,'cable') === value)));
    });
    return {
      partNumber: reference && exact.length ? (entry.verified ? 'checked' : 'referencePn')
        : !exact.length && present(entry.partPattern) ? 'pattern' : assess(exact),
      pinMap: tab === 'connectors' ? assess(pinMap) : 'na',
      dimensions: assess(dimensions),
      compatibility: assess(fit),
      source: assess(['source','sourceNote'])
    };
  }

  function catalogEvidence(entry, tab) {
    const fieldKeys = new Map([
      ['identity', 'nameSeries'], ['partNumber', 'partNumber'], ['partPattern', 'partPattern'],
      ['manufacturer', 'manufacturer'], ['fixedPinCount', 'fixedPins'], ['commonPinCounts', 'commonPins'],
      ['pitchMm', 'pitch'], ['terminalLabels', 'terminalLabels'], ['mountType', 'mountType'],
      ['gender', 'gender'], ['insertFamily', 'insertFamily'], ['faceLayout', 'faceLayout']
    ]);
    const fields = [...new Set(Array.isArray(entry.checkedFields) ? entry.checkedFields : [])]
      .filter(key => typeof key === 'string' && key.trim())
      .map(key => fieldKeys.has(key) ? t('ui.lib.f.' + fieldKeys.get(key)) : key);
    const ev = h('section', 'catalog-evidence');
    ev.appendChild(h('h4', null, t('ui.lib.f.checkedScope')));
    const coverage = h('dl', 'catalog-field-coverage');
    for (const [field,status] of Object.entries(fieldCoverage(entry,tab))) {
      const dt = h('dt', null, t('ui.lib.evidence.' + field));
      const dd = h('dd', null, t('ui.lib.evidence.' + status));
      dd.dataset.evidence = field;
      dd.dataset.evidenceStatus = status;
      coverage.append(dt, dd);
    }
    ev.appendChild(coverage);
    if (entry.catalogVerification) ev.appendChild(h('p', null, t('ui.lib.evidence.' +
      (entry.catalogVerification === 'verified' ? 'originVerified' : 'originUnverified'))));
    if (tab === 'contacts' && !entry.custom) ev.appendChild(h('p', null, t('ui.lib.evidence.referencePn')));
    if (fields.length) {
      const list = h('ul', 'catalog-checked-fields');
      fields.forEach(field => list.appendChild(h('li', null, field)));
      ev.append(list, h('p', null, t('ui.lib.f.partialReview')));
    } else {
      ev.appendChild(h('p', null, t('ui.lib.f.noFieldReview')));
    }
    if (entry.sourceCheckedAt) ev.appendChild(h('p', null, t('ui.lib.f.checkedOn', { date: entry.sourceCheckedAt })));
    const source = entry.source || entry.sourceNote;
    if (source) {
      const item = h('p', 'catalog-source');
      item.append(h('strong', null, t('ui.lib.f.source')), h('span', null, String(source)));
      ev.appendChild(item);
    }
    return ev;
  }

  function renderDetail(def, rows = filteredRows(def)) {
    detailEl.innerHTML = '';
    const r = rows.find((x) => x.id === selectedId);
    if (!r) {
      detailEl.appendChild(h('div', 'lib-detail-empty', t('ui.lib.detail.empty')));
      return;
    }

    /* Künye bloğu: ad + parça numarası + rozetler. Kullanıcı "konektör adını
     * konektöre tıklayınca görmek istiyorum" dedi; detayın en üstünde duran
     * ve listeden görsel olarak ayrılan bir başlık bu yüzden var. */
    const head = h('div', 'lib-detail-head');
    head.appendChild(h('div', 'lib-detail-title', r.name || t('ui.lib.row.unnamed')));
    if (r.pn) head.appendChild(h('div', 'lib-detail-pn', r.pn));
    const meta = h('div', 'lib-detail-meta');
    meta.appendChild(h('span', 'lib-tag' + (r.custom ? ' user' : ''),
      t(HLibrary.isUnverified && HLibrary.isUnverified(r.raw) ? 'ui.lib.row.unverified' : r.custom ? 'ui.lib.row.userFull' : 'ui.lib.row.builtinFull')));
    const catTr = categoryLabel(r.category);
    if (catTr) meta.appendChild(h('span', 'lib-cat-chip', catTr));
    if (r.sub) meta.appendChild(h('span', 'lib-detail-sub', r.sub));
    head.appendChild(meta);
    detailEl.appendChild(head);
    const baseline = compareId && (def.rows() || []).find(row => row.id === compareId);
    const comparison = h('div', 'lib-detail-actions');
    const compare = h('button', 'mini-btn', t(baseline ? 'ui.lib.compare.clear' : 'ui.lib.compare.baseline'));
    compare.type = 'button';
    compare.addEventListener('click', () => { compareId = baseline ? null : r.id; renderDetail(def, rows); });
    comparison.appendChild(compare);
    detailEl.appendChild(comparison);
    if (baseline && baseline.id !== r.id) {
      const table = h('table', 'lib-comparison');
      const header = h('tr');
      header.append(h('th', null, ''), h('th', null, baseline.name), h('th', null, r.name));
      const head = h('thead'); head.appendChild(header); table.appendChild(head);
      const body = h('tbody');
      for (const [label, from, to] of [
        ['ui.lib.f.partNumber', baseline.pn, r.pn],
        ['ui.lib.filter.pins', baseline.pinCounts?.join(', '), r.pinCounts?.join(', ')],
        ['ui.lib.f.mountType', trOf(HSchema.MOUNT_TYPES || [], baseline.raw.mountType), trOf(HSchema.MOUNT_TYPES || [], r.raw.mountType)],
        ['ui.lib.f.gender', trOf(HSchema.GENDERS, baseline.raw.gender), trOf(HSchema.GENDERS, r.raw.gender)],
        ['ui.lib.f.manufacturer', baseline.raw.manufacturer, r.raw.manufacturer]
      ]) {
        if (!from && !to) continue;
        const row = h('tr', from === to ? '' : 'lib-comparison-diff');
        row.append(h('th', null, t(label)), h('td', null, from || '—'), h('td', null, to || '—'));
        body.appendChild(row);
      }
      table.appendChild(body);
      detailEl.appendChild(table);
      window.HMotion?.reveal(table);
    }

    /* Doğrudan eylem YALNIZCA konektör sekmesinde: terminal/kablo/kontak
     * kanvasa "konektör" olarak konulamaz, düğme oralarda yalan söylerdi. */
    if (def.id === 'connectors' && window.HDiagram && HDiagram.addConnector) {
      const act = h('div', 'lib-detail-actions');
      const add = h('button', 'mini-btn lib-add-btn', t('ui.lib.addToCanvas'));
      add.type = 'button';
      add.title = t('ui.lib.addToCanvasTitle');
      add.addEventListener('click', () => addConnectorFromEntry(r.raw));
      act.appendChild(add);
      detailEl.appendChild(act);
    }

    if (CATALOG_TABS.includes(def.id)) detailEl.appendChild(catalogEvidence(r.raw, def.id));

    const sym = symbolPreview(r.symbol, r.symKind);
    if (sym) {
      const s = h('div', 'lib-detail-sym');
      s.innerHTML = sym;
      detailEl.appendChild(s);
    }

    /* ---- EHSİM Stok No: YERLEŞİK kayıtta da düzenlenebilir ----
     *
     * Yerleşik kayıtlar dosyadan gelir ve hiçbir alanı düzenlenemez — doğru
     * karar, çünkü katalog verisi kullanıcı verisi değildir. Ama EHSİM stok
     * numarası tam TERSİDİR: kuruma özgüdür, dosyada bilinemez ve `null`
     * bırakılmıştır. Yani düzenlenemez olması, alanın hiç doldurulamaması
     * demekti — kullanıcı 86 yerleşik konektörün hiçbirine kendi numarasını
     * yazamıyordu.
     *
     * Bu yüzden tek istisna: numara ayrı bir üstyazım haritasında tutulur
     * (HLibrary.setStockNo), dosya değişmez. Diğer alanlar yerleşikte hâlâ
     * salt okunur. */
    if (r.id && window.HLibrary && HLibrary.setStockNo) {
      const box = h('div', 'lib-stock-box');
      box.appendChild(h('div', 'lib-stock-label', t('ui.lib.stock.label')));

      /* SUNUCU KİPİNDE stok numarası ORTAK katmandır ve yazma kuralı sunucuda
       * uygulanır: boşsa herkes doldurur; giren kişi 15 dakika düzeltebilir;
       * sonrası yalnızca yönetici. Bu ekran o kuralı GÖSTERİR (kilitli alan +
       * sebep) ve yazmayı SUNUCUYA yollar — böylece Yönetim → Stok Numaraları
       * ekranında da görünür. Sunucu kapalıysa eski yerel yol (localStorage)
       * sürer. Denetçideki stockNoField ile birebir aynı davranış. */
      const sunucu = HLibrary.sunucuAcik && HLibrary.sunucuAcik();
      const durum = (sunucu && HLibrary.stockNoWritable)
        ? HLibrary.stockNoWritable(r.id) : { izin: true, sebep: '' };
      const mevcut = String(r.raw?.ehsimStockNo || '');

      const inp = document.createElement('input');
      inp.type = 'text';
      inp.className = 'lib-stock-input';
      inp.value = mevcut;
      inp.placeholder = t('ui.lib.stock.ph');

      if (!durum.izin) {
        inp.disabled = true;
        inp.title = durum.sebep;
        box.appendChild(inp);
        box.appendChild(h('div', 'lib-stock-hint lib-stock-locked', durum.sebep));
        detailEl.appendChild(box);
      } else {
        inp.title = t('ui.lib.stock.title');
        const commit = () => {
          const now = inp.value.trim();
          if (mevcut === now) return;
          const bitir = (numara) => {
            toast(numara
              ? t('ui.lib.toast.stockSet', { name: r.name, no: numara })
              : t('ui.lib.toast.stockCleared', { name: r.name }));
            render();
          };
          if (sunucu && HLibrary.setStockNoAsync) {
            HLibrary.setStockNoAsync(r.id, now).then((s) => {
              if (!s.ok) { toast(s.sebep || t('ui.lib.stock.reddedildi'), 'warn'); render(); return; }
              if (s.sebep) toast(s.sebep, 'info');
              bitir(now);
            });
          } else {
            if (HLibrary.setStockNo(r.id, now)) bitir(now);
            else { toast(t('ui.lib.stock.storageError'), 'warn'); render(); }
          }
        };
        inp.addEventListener('change', commit);
        inp.addEventListener('keydown', (ev) => {
          if (ev.key === 'Enter') { ev.preventDefault(); inp.blur(); }
          if (ev.key === 'Escape') { inp.value = mevcut; inp.blur(); }
        });
        box.appendChild(inp);
        box.appendChild(h('div', 'lib-stock-hint',
          durum.kalanDk ? t('ui.lib.stock.window', { n: durum.kalanDk }) : t('ui.lib.stock.hint')));
        detailEl.appendChild(box);
      }
    }

    const table = document.createElement('table');
    table.className = 'data-table';
    const tb = document.createElement('tbody');
    def.detail(r).forEach(([k, v]) => {
      const tr = document.createElement('tr');
      const th = document.createElement('td');
      th.className = 'lib-k';
      th.textContent = k;
      const td = document.createElement('td');
      td.textContent = val(v);
      tr.appendChild(th); tr.appendChild(td);
      tb.appendChild(tr);
    });
    table.appendChild(tb);
    detailEl.appendChild(table);
  }

  /* ================= Yeni kayıt formu ================= */

  function renderForm(def) {
    formEl.innerHTML = '';
    if (!formOpen || !def.form) { formEl.style.display = 'none'; return; }
    formEl.style.display = '';

    formEl.appendChild(h('div', 'modal-section-title', t('ui.lib.form.newTitle', { tab: def.tr })));
    const grid = h('div', 'modal-grid modal-grid-3');
    const inputs = {};

    def.form.forEach((f) => {
      const lab = document.createElement('label');
      lab.textContent = f.tr + (f.required ? ' *' : '');
      let inp;
      if (f.opts) {
        inp = document.createElement('select');
        (f.opts() || []).forEach((o) => {
          const opt = document.createElement('option');
          opt.value = o.id; opt.textContent = o.tr;
          inp.appendChild(opt);
        });
      } else {
        inp = document.createElement('input');
        inp.type = f.num ? 'number' : 'text';
        /* Kütle / uzunluk gibi fiziksel değerler negatif olamaz. */
        if (f.num) inp.min = '0';
        if (f.ph) inp.placeholder = f.ph;
      }
      inputs[f.key] = inp;
      lab.appendChild(inp);
      grid.appendChild(lab);
    });
    formEl.appendChild(grid);

    const actions = h('div', 'lib-form-actions');
    const save = h('button', 'mini-btn', t('ui.lib.form.save'));
    save.type = 'button';
    const backup = h('button','mini-btn',t('ui.lib.form.backup'));
    backup.type = 'button';
    backup.hidden = true;
    let draft;
    backup.addEventListener('click', () => { if (draft) HLibraryXMLUi.downloadDraft([draft]); });
    save.addEventListener('click', async () => {
      const v = {};
      Object.keys(inputs).forEach((k) => { v[k] = inputs[k].value.trim(); });

      /* Sayısal alanlarda BOŞ = BİLİNMİYOR (null), 0 DEĞİL. Sıfır yazmak
       * "kütlesi sıfır" demektir ve toplamları sessizce yanlışlar. */
      def.form.forEach((f) => {
        if (!f.num) return;
        if (v[f.key] === '') { v[f.key] = null; return; }
        const n = Number(v[f.key]);
        v[f.key] = (isFinite(n) && n >= 0) ? n : null;
      });

      const entry = def.build ? def.build(v) : v;
      save.disabled = true;
      const result = await HLibrary.addCustomAsync(entry, def.part || 'connector');
      save.disabled = false;
      draft = result.draft;
      backup.hidden = !draft;
      if (!result.ok) {
        toast(draft ? t('ui.lib.form.storageFailed')
          : result.sebep === 'ad-yok' ? t('ui.lib.toast.required') : result.sebep, 'warn');
        return;
      }
      const added = result.kayit;
      formOpen = false;
      selectedId = added.id;
      render();
      toast(t('ui.lib.toast.added', { name: added.name }));
    });

    const cancel = h('button', 'mini-btn', t('ui.lib.form.cancel'));
    cancel.type = 'button';
    cancel.addEventListener('click', () => { formOpen = false; render(); });

    actions.appendChild(save);
    actions.appendChild(backup);
    actions.appendChild(cancel);
    formEl.appendChild(actions);
  }

  function renderAddButton(def) {
    addBtn.innerHTML = '';
    if (def.readOnlyNote) {
      addBtn.style.display = 'none';
      return;
    }
    addBtn.style.display = '';
    addBtn.textContent = t('ui.lib.newPart');
    addBtn.title = t('ui.lib.newPartTitle');
  }

  /* Salt okunur sekmelerin gerekçesi. Kendi kabında durur (#libNote): DOM
   * içine sonradan sokuşturulan bir düğüm, yerleşim değişince sessizce yanlış
   * yere düşerdi. */
  function renderNote(def, rows) {
    const coverage = CATALOG_TABS.includes(def.id) && rows.length ? t('ui.lib.evidence.overview', {
      sources: rows.filter(hasSourceLink).length,
      fields: rows.filter((row) => row.raw.checkedFields?.length ||
        (def.id === 'contacts' && !row.custom && row.raw.verified)).length,
      approved: rows.filter(isVerifiedRow).length
    }) : '';
    noteEl.textContent = [def.readOnlyNote,coverage].filter(Boolean).join(' ');
    noteEl.style.display = noteEl.textContent ? '' : 'none';
  }

  function render() {
    const def = tabDef(activeTab);
    renderTabs();
    renderAddButton(def);
    renderResults(def);
    renderForm(def);
  }

  function renderResults(def) {
    const allRows = def.rows() || [];
    const rows = filteredRows(def, allRows);
    renderNote(def, rows);
    renderFilters(def, allRows);
    renderList(def, allRows, rows);
    if (!rows.some((row) => row.id === selectedId)) listEl.scrollTop = 0;
    renderDetail(def, rows);
  }

  /* ================= Açma / kapama ================= */

  function open(tabId, focusId) {
    if (!overlay) return;
    if (!isOpen()) previousFocus = document.activeElement;
    if (tabId && TABS.some((t) => t.id === tabId)) activeTab = tabId;
    selectedId = focusId || null;
    formOpen = false;
    resetSearch();
    overlay.style.display = 'flex';
    render();
    if (searchEl) searchEl.focus();
  }

  function close() {
    if (!isOpen()) return;
    overlay.style.display = 'none';
    const target = previousFocus;
    previousFocus = null;
    if (target?.isConnected && target.getClientRects().length && target !== document.body) {
      target.focus();
    } else {
      document.querySelector('#ddLibrary [data-dd-toggle]')?.focus();
    }
  }

  function isOpen() {
    return !!(overlay && overlay.style.display !== 'none');
  }

  function init() {
    overlay = document.getElementById('libOverlay');
    if (!overlay) return;
    const dialog = overlay.querySelector('.modal-box');
    const title = dialog?.querySelector('h2');
    if (title) {
      title.id = 'libDialogTitle';
      dialog.setAttribute('role', 'dialog');
      dialog.setAttribute('aria-modal', 'true');
      dialog.setAttribute('aria-labelledby', title.id);
    }
    overlay.addEventListener('keydown', event => {
      if (event.key !== 'Tab') return;
      const enabled = [...dialog.querySelectorAll('button, input, select, textarea, a[href], [tabindex="0"]')]
        .filter(node => !node.disabled && node.tabIndex >= 0 && node.getClientRects().length);
      const first = enabled[0], last = enabled[enabled.length - 1];
      if (!first || (event.shiftKey ? document.activeElement !== first : document.activeElement !== last)) return;
      event.preventDefault();
      (event.shiftKey ? last : first).focus();
    });
    tabsEl = document.getElementById('libTabs');
    listEl = document.getElementById('libList');
    detailEl = document.getElementById('libDetail');
    searchEl = document.getElementById('libSearch');
    countEl = document.getElementById('libCount');
    formEl = document.getElementById('libForm');
    addBtn = document.getElementById('btnLibNew');
    noteEl = document.getElementById('libNote');
    listEl.parentNode.id = 'libTabPanel';
    listEl.parentNode.setAttribute('role', 'tabpanel');
    countEl.setAttribute('role', 'status');
    searchEl.setAttribute('aria-label', t('ui.lib.searchPh'));

    tabsEl.addEventListener('keydown', (event) => {
      const keys = ['ArrowLeft', 'ArrowRight', 'Home', 'End'];
      if (!keys.includes(event.key) || !event.target.matches('[role="tab"]')) return;
      event.preventDefault();
      event.stopPropagation();
      const index = TABS.findIndex((tab) => tab.id === activeTab);
      const next = event.key === 'Home' ? 0 : event.key === 'End' ? TABS.length - 1 :
        (index + (event.key === 'ArrowRight' ? 1 : -1) + TABS.length) % TABS.length;
      switchLibraryTab(TABS[next].id);
    });

    const toolbar = searchEl.parentNode;
    resetBtn = h('button', 'mini-btn lib-filter-clear', t('ui.lib.filter.reset'));
    resetBtn.type = 'button';
    resetBtn.hidden = true;
    resetBtn.addEventListener('click', () => {
      resetSearch();
      renderResults(tabDef(activeTab));
      searchEl.focus({ preventScroll: true });
    });
    toolbar.insertBefore(resetBtn, addBtn);
    filterBarEl = h('div', 'lib-filters');
    filterBarEl.style.display = 'none';
    toolbar.after(filterBarEl);

    if (window.HI18n && HI18n.onUiLangChange) HI18n.onUiLangChange(() => {
      searchEl.setAttribute('aria-label', t('ui.lib.searchPh'));
      resetBtn.textContent = t('ui.lib.filter.reset');
      if (isOpen()) render();
    });

    window.addEventListener('storage', event => {
      if (isOpen() && !HLibrary.sunucuAcik() &&
          (event.key === HLibrary.LS_STOCK || event.key === HLibrary.XML_STORE || event.key === null)) render();
    });

    searchEl.addEventListener('input', () => {
      query = searchEl.value;
      /* Arama TÜM gruplarda çalışır ve eşleşen grupları AÇAR: kapalı bir
       * grubun içindeki eşleşme, "sonuç yok" ile aynı görünürdü. */
      collapsed = {};
      renderResults(tabDef(activeTab));
    });

    addBtn.addEventListener('click', () => {
      formOpen = !formOpen;
      render();
    });

    document.getElementById('btnLibClose').addEventListener('click', close);
    overlay.addEventListener('mousedown', (e) => { if (e.target === overlay) close(); });
  }

  /* TABS, groupRows ve filterRows DIŞA VERİLİR çünkü üçü de DOM'a
   * dokunmayan saf yapılardır ve asıl kuralları onlar taşır: hangi sekmede
   * hangi alan var, hangi kayıt hangi gruba düşer, hangi satır elenir.
   * tests/library-test.js bunları doğrudan sınar — kaynak metnini regex'le
   * yoklayan bir test DAVRANIŞI değil KOD YERLEŞİMİNİ ölçerdi. */
  window.HLibraryUi = { init, open, close, isOpen, TABS, groupRows, filterRows, refresh: render, catalogEvidence };
})();
