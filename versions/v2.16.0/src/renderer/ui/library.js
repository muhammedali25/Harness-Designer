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
 *   Seksen küsur kayıtlık düz bir liste, "nasıl bir konektör eklemek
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
 * HIZLI SÜZGEÇLER NEDEN BU ÜÇÜ (cinsiyet · pin sayısı · kaynak)
 *   Cinsiyet: listeyi tek tıkla neredeyse yarıya indirir (fiş/priz ayrımı).
 *   Pin sayısı: kayıtta `commonPinCounts`/`fixedPinCount` içinde saklı, yani
 *     listeye BAKARAK görülemeyen tek ölçüt; mühendis çoğu zaman buradan
 *     başlar.
 *   Yerleşik / Kullanıcı: "geçen hafta kendi eklediğim parça" ancak böyle
 *     bulunur.
 *   AİLE SÜZGECİ BİLEREK EKLENMEDİ: aile ile kategori büyük ölçüde aynı şeyi
 *   söyler; grup başlıkları zaten o işi görüyor, ikinci bir liste kullanıcıyı
 *   "hangisi hangisiydi" sorusuyla baş başa bırakırdı.
 *   PİN SAYISI SÜZGECİNDE BİLİNMEYEN ELENMEZ: pin sayısı listesi boş olan
 *   kayıt "bu sayıyı desteklemiyor" demek değil, "bilinmiyor" demektir
 *   (kataloglardaki null sözleşmesinin aynısı). Elenirse kullanıcının kendi
 *   eklediği kayıtlar süzgeç açılır açılmaz topluca kaybolurdu.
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
    'ui.lib.searchPh': 'Ad, üretici, parça numarası ara…',
    'ui.lib.newPart': '＋ Yeni Bileşen',
    'ui.lib.newPartTitle': 'Bu kategoriye kendi parçanızı ekleyin',

    'ui.lib.tab.connectors': 'Konektörler',
    'ui.lib.tab.terminals': 'Terminaller',
    'ui.lib.tab.cables': 'Kablolar',
    'ui.lib.tab.contacts': 'Kontaklar / Pinler',
    'ui.lib.tab.backshells': 'Backshell / Buşon',
    'ui.lib.tab.inserts': 'Insert Düzenleri',
    'ui.lib.tab.wirespec': 'Tel Şartnamesi',
    'ui.lib.tab.crimp': 'Kıvırma Değerleri',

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
    'ui.lib.f.shell': 'Gövde (Shell)',
    'ui.lib.f.shellGroundable': 'Gövde Bağlanabilir',
    'ui.lib.f.defaultBoot': 'Varsayılan Buşon',
    'ui.lib.f.defaultBackshell': 'Varsayılan Backshell',
    'ui.lib.f.insertFamily': 'Insert Ailesi',
    'ui.lib.f.commonPins': 'Tipik Pin Sayıları',
    'ui.lib.f.fixedPins': 'Sabit Pin Sayısı',
    'ui.lib.f.massG': 'Kütle (g)',
    'ui.lib.f.massPerM': 'Kütle (g/m)',
    'ui.lib.f.note': 'Not',
    'ui.lib.f.source': 'Kaynak',
    'ui.lib.f.standard': 'Standart',
    'ui.lib.f.verified': 'Doğrulanmış',
    'ui.lib.f.terminalType': 'Terminal Tipi',
    'ui.lib.f.bladeSize': 'Bıçak / Ölçü',
    'ui.lib.f.awgRange': 'AWG Aralığı',
    'ui.lib.f.crossSection': 'Kesit (mm²)',
    'ui.lib.f.material': 'Malzeme',
    'ui.lib.f.plating': 'Kaplama',
    'ui.lib.f.insulation': 'Yalıtım',
    'ui.lib.f.ratedCurrent': 'Anma Akımı (A)',
    'ui.lib.f.ratedVoltage': 'Anma Gerilimi (V)',
    'ui.lib.f.crimpTool': 'Kıvırma Aleti',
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
    'ui.lib.f.pinPN': 'Pim (Pin) P/N',
    'ui.lib.f.socketPN': 'Soket P/N',
    'ui.lib.f.awgMin': 'AWG (en ince)',
    'ui.lib.f.awgMax': 'AWG (en kalın)',
    'ui.lib.f.currentA': 'Akım (A)',
    'ui.lib.f.positioner': 'Pozisyoner',
    'ui.lib.f.stripLength': 'Soyma Boyu (mm)',
    'ui.lib.f.bodyType': 'Çizim Tipi',
    'ui.lib.f.shellSize': 'Kabuk Boyutu',
    'ui.lib.f.shellSizes': 'Uyumlu Kabuk Boyutları',
    'ui.lib.f.entryMm': 'Kablo Girişi (mm)',
    'ui.lib.f.role': 'İşlev',
    'ui.lib.f.angle': 'Çıkış Açısı (°)',
    'ui.lib.f.emiBand': 'EMI Bant Sonlandırma',
    'ui.lib.f.strainRelief': 'Gerilim Azaltıcı',
    'ui.lib.f.layoutCode': 'Düzen Kodu',
    'ui.lib.f.cavityCount': 'Kavite Sayısı',
    'ui.lib.f.sizeDist': 'Kontak Boyutu Dağılımı',
    'ui.lib.f.rowDist': 'Sıra Dağılımı',
    'ui.lib.f.type': 'Tip',
    'ui.lib.f.spec': 'Şartname',
    'ui.lib.f.wallMm': 'Yalıtım Duvarı (mm)',
    'ui.lib.f.conductors': 'Damar Sayısı',
    'ui.lib.f.section': 'Kesit',
    'ui.lib.f.pullForce': 'Asgari Çekme Kuvveti',
    'ui.lib.f.pullForceSi': 'Asgari Çekme Kuvveti (SI)',
    'ui.lib.f.crimpHeightMethod': 'Kıvırma Yüksekliği Yöntemi',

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
    'ui.lib.ph.backshellName': 'ör. Glenair 90° EMI backshell — kabuk 13',
    'ui.lib.ph.shellSize': 'ör. 13',

    /* --- değerler ve seçenekler --- */
    'ui.lib.v.present': 'Var',
    'ui.lib.v.absent': 'Yok',
    'ui.lib.opt.uncategorized': '(kategorisiz)',
    'ui.lib.opt.fromTermType': '(terminal tipinden gelsin)',
    'ui.lib.opt.backshellPrefix': 'Backshell · {name}',
    'ui.lib.opt.bootPrefix': 'Buşon · {name}',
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
    'ui.lib.cat.header': 'Kart Üstü Header / IDC',

    /* --- liste / satır --- */
    'ui.lib.row.unnamed': '(adsız)',
    'ui.lib.row.noPn': 'P/N —',
    'ui.lib.row.user': 'Kullanıcı',
    'ui.lib.row.builtin': 'Yerleşik',
    'ui.lib.row.userFull': 'Kullanıcı kaydı',
    'ui.lib.row.builtinFull': 'Yerleşik katalog',
    'ui.lib.row.delTitle': 'Kullanıcı kaydını sil',
    'ui.lib.count': '{n} kayıt',
    'ui.lib.countCat': ' · {n} kategori',
    'ui.lib.countFiltered': ' (süzüldü)',
    'ui.lib.empty.search': '"{q}" için kayıt yok.',
    'ui.lib.empty.filter': 'Seçilen süzgeçlere uyan kayıt yok.',
    'ui.lib.empty.tab': 'Bu kategoride kayıt yok.',
    'ui.lib.detail.empty': 'Ayrıntıları görmek için soldaki listeden bir kayıt seçin. Kaydın adı, ' +
      'parça numarası ve tüm teknik alanları burada görünür.',

    /* --- hızlı süzgeçler --- */
    'ui.lib.filter.gender': 'Cinsiyet',
    'ui.lib.filter.genderAll': 'Cinsiyet: hepsi',
    'ui.lib.filter.pins': 'Pin sayısı',
    'ui.lib.filter.pinsAll': 'Pin sayısı: hepsi',
    'ui.lib.filter.pinsN': '{n} pin',
    'ui.lib.filter.source': 'Kaynak',
    'ui.lib.filter.sourceAll': 'Kaynak: hepsi',
    'ui.lib.filter.builtin': 'Yerleşik katalog',
    'ui.lib.filter.user': 'Kendi kayıtlarım',
    'ui.lib.filter.clear': 'Süzgeçleri temizle',

    /* --- detay eylemleri --- */
    'ui.lib.addToCanvas': '＋ Bu Konektörü Kanvasa Ekle',
    'ui.lib.addToCanvasTitle': 'Kaydı kanvasa yeni bir konektör olarak koyar ve alanlarını uygular',
    'ui.lib.stock.label': 'EHSİM Stok No',
    'ui.lib.stock.ph': 'kurum içi stok numarası',
    'ui.lib.stock.title': 'Malzeme listesine "EHSİM Stok No" sütunu olarak geçer. Boş bırakmak ' +
      'numarayı temizler.',
    'ui.lib.stock.hint': 'Kuruma özgüdür, katalogda bulunmaz. Bir kez girilince bu kaydı uygulayan ' +
      'her konektör onu taşır ve malzeme listesinde çıkar.',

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
    'ui.lib.note.inserts': 'Insert (kavite) düzenleri MIL-STD-1560 ve muadili standart tablolarıdır; ' +
      'kavite sayısı ve kontak boyutu denetimleri (core/drc.js) doğrudan buradan okur. Kullanıcı ' +
      'satırı hesaba katılamayacağı için bu sekme salt okunurdur.',
    'ui.lib.note.wirespec': 'Tel şartnamesi tablosu (MIL-DTL-22759 / 27500 / 81044) direnç, akım, ' +
      'dış çap ve kütle hesaplarının girdisidir. Şartname değerlerinin arasına kullanıcı kaydı ' +
      'karışırsa "bu değer standarttan mı geliyor?" sorusu cevapsız kalır; bu sekme salt okunurdur.',
    'ui.lib.note.crimp': 'Asgari çekme kuvvetleri IPC/WHMA-A-620 ve MIL-T-7928 ailesinin kabul ' +
      'kriterleridir; kalite şartnamesi niteliğinde olduğu için uygulama içinden değiştirilemez. ' +
      'Proje kendi kriterini kullanıyorsa kıvırma çizelgesindeki notlara yazılmalıdır.',
    'ui.lib.note.backshellsEmpty': 'Yerleşik backshell kataloğu yüklenemedi (data/backshells.js). ' +
      'Kullandığınız gerçek parçaları buraya ekleyebilirsiniz; parça numarası, stok numarası ve ' +
      'kütle malzeme listesine taşınır.',

    /* --- satır alt bilgileri --- */
    'ui.lib.sub.cavities': '{n} kavite',
    'ui.lib.sub.unverified': ' · doğrulanmalı',
    'ui.lib.sub.pullForce': 'asgari çekme kuvveti',
    'ui.lib.name.contactSize': 'Kontak Boyutu #{size}'
  };

  const EN = {
    'ui.lib.title': 'Library Manager',
    'ui.lib.searchPh': 'Search name, manufacturer, part number…',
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
    'ui.lib.row.userFull': 'User record',
    'ui.lib.row.builtinFull': 'Built-in catalog',
    'ui.lib.row.delTitle': 'Delete user record',
    'ui.lib.count': '{n} records',
    'ui.lib.countCat': ' · {n} categories',
    'ui.lib.countFiltered': ' (filtered)',
    'ui.lib.empty.search': 'No records for "{q}".',
    'ui.lib.empty.filter': 'No records match the selected filters.',
    'ui.lib.empty.tab': 'No records in this category.',
    'ui.lib.detail.empty': 'Select a record from the list on the left to see its details. Its name, ' +
      'part number and every technical field appear here.',

    'ui.lib.filter.gender': 'Gender',
    'ui.lib.filter.genderAll': 'Gender: all',
    'ui.lib.filter.pins': 'Pin count',
    'ui.lib.filter.pinsAll': 'Pin count: all',
    'ui.lib.filter.pinsN': '{n} pins',
    'ui.lib.filter.source': 'Source',
    'ui.lib.filter.sourceAll': 'Source: all',
    'ui.lib.filter.builtin': 'Built-in catalog',
    'ui.lib.filter.user': 'My own records',
    'ui.lib.filter.clear': 'Clear filters',

    'ui.lib.addToCanvas': '＋ Add This Connector to the Canvas',
    'ui.lib.addToCanvasTitle': 'Places the record on the canvas as a new connector and applies its fields',
    'ui.lib.stock.label': 'EHSİM Stock No',
    'ui.lib.stock.ph': 'internal stock number',
    'ui.lib.stock.title': 'Appears in the bill of materials as the "EHSİM Stock No" column. Leaving ' +
      'it empty clears the number.',
    'ui.lib.stock.hint': 'Specific to your organisation, not found in the catalog. Once entered, ' +
      'every connector that applies this record carries it into the bill of materials.',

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

  let overlay, tabsEl, listEl, detailEl, searchEl, countEl, formEl, addBtn, noteEl;
  /* Hızlı süzgeç çubuğu index.html'de YOK; çalışma anında kurulur (bkz. init). */
  let filterBarEl = null;
  let activeTab = 'connectors';
  let query = '';
  let selectedId = null;
  let formOpen = false;
  /* Konektör sekmesinin hızlı süzgeçleri. Sekme değişince sıfırlanır: başka
   * bir sekmede görünmeyen bir süzgecin sessizce kayıt gizlemesi, kullanıcıya
   * "kütüphane boşalmış" dedirtirdi. */
  let filters = { gender: '', pins: '', source: '' };
  /* Katlanmış grup kimlikleri. Varsayılan AÇIK: kapalı açılan bir kütüphane,
   * içinde ne olduğu görünmeyen bir dolap gibidir. */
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
      id: e.id, name: e.name, sub: e.manufacturer || '', pn: e.partPattern || '',
      custom: !!e.custom, symbol: e.symbol, raw: e,
      /* Süzgeç ve gruplama alanları satır nesnesine ÇIKARILDI: süzgeç
       * fonksiyonu böylece saf kalır ve kayıt şemasını bilmek zorunda olmaz. */
      gender: e.gender || '',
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
    const builtin = (HLibrary.TERMINAL_LIBRARY || []).map((e) => ({
      id: e.id, name: e.name, sub: e.manufacturer || '', pn: e.partNumber || '',
      custom: false, symbol: e.symbol, raw: e
    }));
    const user = HLibrary.getCustomParts('terminal').map((e) => ({
      id: e.id, name: e.name, sub: e.manufacturer || '', pn: e.partNumber || '',
      custom: true, symbol: e.symbol || HSchema.TERMINAL_TYPES.reduce(
        (acc, t) => (t.id === e.terminalType ? t.symbol : acc), ''), raw: e
    }));
    return builtin.concat(user);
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
      [t('ui.lib.f.massG'), e.massG], [t('ui.lib.f.source'), e.source], [t('ui.lib.f.note'), e.note]
    ];
  }

  function cableRows() {
    const builtin = ((window.HCables && HCables.CATALOG) || []).map((e) => ({
      id: e.id, name: e.name,
      sub: HCables.categoryLabel(e.category) + (e.standard ? ' · ' + e.standard : ''),
      pn: e.partPattern || '', custom: false, symbol: '', raw: e
    }));
    const user = HLibrary.getCustomParts('cable').map((e) => ({
      id: e.id, name: e.name, sub: e.manufacturer || '', pn: e.partNumber || '',
      custom: true, symbol: '', raw: e
    }));
    return builtin.concat(user);
  }

  function cableDetail(r) {
    const e = r.raw;
    if (e.custom) {
      return [
        [t('ui.lib.f.name'), e.name], [t('ui.lib.f.manufacturer'), e.manufacturer],
        [t('ui.lib.f.partNumber'), e.partNumber],
        [t('ui.lib.f.stockNo'), e.ehsimStockNo],
        [t('ui.lib.f.conductorCount'), e.conductorCount], [t('ui.lib.f.awg'), e.awg],
        [t('ui.lib.f.shielded'), e.shielded], [t('ui.lib.f.standard'), e.standard],
        [t('ui.lib.f.odMm'), e.odMm], [t('ui.lib.f.massPerM'), e.massPerMeterG],
        [t('ui.lib.f.note'), e.note]
      ];
    }
    /* HCables.categoryLabel / shieldTypeLabel data/cables.js'ten HAZIR METİN
     * verir; kategori adı katalog verisidir ve burada yeniden yazılmaz. */
    return [
      [t('ui.lib.f.name'), e.name], [t('ui.lib.f.category'), HCables.categoryLabel(e.category)],
      [t('ui.lib.f.standard'), e.standard], [t('ui.lib.f.partPattern'), e.partPattern],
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
    const builtin = ((window.HContacts && HContacts.CONTACTS) || []).map((e) => ({
      /* Yerleşik kontak kaydının "adı" veri değil, boyuttan ÜRETİLEN bir
         başlıktır; bu yüzden çevrilir. Boyut kodu (#22D) çevrilmez. */
      id: 'size-' + e.size, name: t('ui.lib.name.contactSize', { size: e.size }),
      sub: HContacts.awgRangeLabel ? HContacts.awgRangeLabel(e.size) : (e.awgMax + '–' + e.awgMin + ' AWG'),
      pn: e.pinPN || '', custom: false, symbol: '', raw: e
    }));
    const user = HLibrary.getCustomParts('contact').map((e) => ({
      id: e.id, name: e.name, sub: e.manufacturer || '', pn: e.pinPN || e.partNumber || '',
      custom: true, symbol: '', raw: e
    }));
    return builtin.concat(user);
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
      [t('ui.lib.f.awgRange'), e.awgMax + ' – ' + e.awgMin],
      [t('ui.lib.f.ratedCurrent'), e.currentA],
      [t('ui.lib.f.pinPN'), e.pinPN], [t('ui.lib.f.socketPN'), e.socketPN],
      [t('ui.lib.f.crimpTool'), e.tool], [t('ui.lib.f.positioner'), e.positioner],
      [t('ui.lib.f.stripLength'), strip ? strip.min + ' – ' + strip.max : null],
      [t('ui.lib.f.note'), e.note]
    ];
  }

  /* Yerleşik katalog (data/backshells.js) + kullanıcı kayıtları.
   * Diğer sekmelerle aynı desen: önce yerleşikler, sonra kullanıcınınkiler;
   * rozet ayrımını `custom` alanı yapar. */
  function backshellRows() {
    const builtin = ((window.HBackshells && HBackshells.all()) || []).map((e) => ({
      id: e.id, name: e.name,
      sub: e.manufacturer || e.family || '',
      pn: e.partPattern || '', custom: false, symbol: e.symbol, symKind: 'backshell', raw: e
    }));
    const user = HLibrary.getCustomParts('backshell').map((e) => ({
      id: e.id, name: e.name, sub: e.manufacturer || '', pn: e.partNumber || '',
      /* Kullanıcı kaydında çizim tipi 'backshell:xxx' / 'boot:xxx' önekiyle
       * saklanır (bkz. form tanımı); önek atılınca sembol kimliği kalır. */
      custom: true, symbol: String(e.bodyType || '').split(':')[1] || '',
      symKind: 'backshell', raw: e
    }));
    return builtin.concat(user);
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
      [t('ui.lib.f.source'), e.source], [t('ui.lib.f.note'), e.note]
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
          custom: false, symbol: '', raw: Object.assign({ familyTr: f.tr }, rec)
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
      [t('ui.lib.f.verified'), e.verified], [t('ui.lib.f.source'), e.source],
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
    const byId = {};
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
      /* Yalnızca bu sekme gruplanır ve hızlı süzgeç taşır: kayıt sayısı ve
       * seçim zorluğu asıl burada. Diğer sekmeler onlarca değil birkaç kayıt
       * gösteriyor; onlara grup başlığı koymak boş çerçeve olurdu. */
      group: true, filters: true,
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
      id: 'terminals', rows: terminalRows, detail: terminalDetail,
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
      id: 'cables', rows: cableRows, detail: cableDetail,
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
      id: 'contacts', rows: contactRows, detail: contactDetail,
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
      id: 'backshells', rows: backshellRows, detail: backshellDetail,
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
      id: 'inserts', rows: insertRows, detail: insertDetail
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

  /* Saf süzgeç: modül durumuna DOKUNMAZ, bu yüzden DOM olmadan sınanabilir
   * (bkz. tests/library-test.js). Arama ve hızlı süzgeçler aynı yerde çünkü
   * ikisi de "listede hangi satırlar kalır" sorusunu yanıtlar; ayrılırlarsa
   * sayaçlardan biri diğerinin elediğini saymaya başlar. */
  function filterRows(rows, q, f) {
    let out = rows || [];
    const s = f || {};

    if (s.gender) out = out.filter((r) => r.gender === s.gender);

    if (s.pins) {
      const n = Number(s.pins);
      /* BİLİNMEYEN ELENMEZ (bkz. başlık): pin sayısı listesi boş olan kayıt
       * "uymuyor" değil "bilinmiyor" demektir. */
      out = out.filter((r) => !Array.isArray(r.pinCounts) || !r.pinCounts.length ||
        r.pinCounts.indexOf(n) >= 0);
    }

    if (s.source) out = out.filter((r) => (s.source === 'user') === !!r.custom);

    const qq = norm(q || '').trim();
    if (qq) {
      const words = qq.split(/\s+/);
      out = out.filter((r) => {
        /* EHSİM stok numarası da ARANIR ve satır nesnesine ayrı bir alan
         * olarak kopyalanmaz: her sekmenin satır üreticisine bir alan daha
         * eklemek (on ayrı yer) numarayı bir sekmede unutmaya davetiyedir.
         * `raw` zaten kaydın kendisidir; tek okuma noktası tüm sekmeleri
         * kapsar. Depo/satın alma tarafı parçayı ADIYLA değil NUMARASIYLA
         * arar — numarayı girip aratamamak alanı yarım bırakırdı. */
        const stock = (r.raw && r.raw.ehsimStockNo) || '';
        const hay = norm([r.id, r.name, r.sub, r.pn, stock].join(' '));
        return words.every((w) => hay.indexOf(w) >= 0);
      });
    }
    return out;
  }

  function filteredRows(def) {
    /* Hızlı süzgeçler yalnızca onları GÖSTEREN sekmede uygulanır; görünmeyen
     * bir süzgeç kayıt gizlerse kullanıcı sebebini göremez. */
    return filterRows(def.rows() || [], query, def.filters ? filters : null);
  }

  function anyFilterOn() {
    return !!(filters.gender || filters.pins || filters.source);
  }

  function renderTabs() {
    tabsEl.innerHTML = '';
    TABS.forEach((t) => {
      const b = h('button', 'lib-tab' + (t.id === activeTab ? ' active' : ''), t.tr);
      b.type = 'button';
      b.setAttribute('role', 'tab');
      b.setAttribute('aria-selected', t.id === activeTab ? 'true' : 'false');
      const n = (t.rows() || []).length;
      b.appendChild(h('span', 'lib-tab-count', String(n)));
      b.addEventListener('click', () => {
        activeTab = t.id;
        selectedId = null;
        formOpen = false;
        query = '';
        /* Sekme değişince süzgeç ve katlama durumu SIFIRLANIR: bir sekmede
         * bırakılan süzgeç, öteki sekmede görünmeden kayıt gizlerdi. */
        filters = { gender: '', pins: '', source: '' };
        collapsed = {};
        searchEl.value = '';
        render();
      });
      tabsEl.appendChild(b);
    });
  }

  /* Tek satır. İKİ SATIRLI DÜZEN (bkz. başlık): üstte ad, altında vurgulu
   * parça numarası + üretici. Eski düzende ad / üretici / parça numarası üç
   * ayrı sütundu ve numara en soluk olanıydı. */
  function rowEl(def, r) {
    const row = h('div', 'lib-row' + (r.id === selectedId ? ' sel' : ''));
    row.tabIndex = 0;
    const sym = symbolPreview(r.symbol, r.symKind);
    if (sym) {
      const s = h('span', 'lib-sym-wrap');
      s.innerHTML = sym;
      row.appendChild(s);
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
    row.appendChild(main);

    row.appendChild(h('span', 'lib-tag' + (r.custom ? ' user' : ''),
      t(r.custom ? 'ui.lib.row.user' : 'ui.lib.row.builtin')));

    const pick = () => { selectedId = r.id; formOpen = false; render(); };
    row.addEventListener('click', pick);
    row.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pick(); }
    });

    /* Silme YALNIZCA kullanıcı kayıtlarında. Yerleşik kayıt dosyadan gelir;
     * "silinmiş" gibi görünen bir yerleşik kayıt uygulama yeniden açılınca
     * geri gelirdi — yani düğme yalan söylerdi. */
    if (r.custom) {
      const del = h('button', 'row-del-btn', '✕');
      del.type = 'button';
      del.title = t('ui.lib.row.delTitle');
      del.addEventListener('click', (e) => {
        e.stopPropagation();
        if (def.delFn) def.delFn(r.id);
        else if (def.part) HLibrary.removeCustomPart(def.part, r.id);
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
    if (g.note) b.title = g.note;
    b.appendChild(h('span', 'lib-group-caret', open ? '▾' : '▸'));
    b.appendChild(h('span', 'lib-group-name', g.tr));
    b.appendChild(h('span', 'lib-group-count', String(g.rows.length)));
    b.addEventListener('click', () => {
      collapsed[g.id] = !collapsed[g.id];
      renderList(tabDef(activeTab));
    });
    return b;
  }

  function renderList(def) {
    const rows = filteredRows(def);
    const groups = def.group ? groupRows(rows) : null;
    listEl.innerHTML = '';

    const narrowed = !!query.trim() || (def.filters && anyFilterOn());
    countEl.textContent = t('ui.lib.count', { n: rows.length }) +
      (groups ? t('ui.lib.countCat', { n: groups.length }) : '') +
      (narrowed ? t('ui.lib.countFiltered') : '');

    if (!rows.length) {
      const note = h('div', 'lib-empty');
      /* Arama metni KULLANICININ yazdığıdır; şablona değişken olarak girer. */
      note.textContent = narrowed
        ? (query.trim() ? t('ui.lib.empty.search', { q: query })
          : t('ui.lib.empty.filter'))
        : (def.emptyNote || t('ui.lib.empty.tab'));
      listEl.appendChild(note);
      return;
    }

    if (!groups) {
      /* KORUMA YOLU: HLibrary.CATEGORIES yoksa groupRows null döner ve
       * kütüphane eski düz listesiyle çalışmaya devam eder. */
      rows.forEach((r) => listEl.appendChild(rowEl(def, r)));
    } else {
      groups.forEach((g) => {
        const open = !collapsed[g.id];
        listEl.appendChild(groupHeaderEl(g, open));
        if (open) g.rows.forEach((r) => listEl.appendChild(rowEl(def, r)));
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
  function pinCountOptions(def) {
    const seen = [];
    (def.rows() || []).forEach((r) => {
      (r.pinCounts || []).forEach((n) => {
        if (isFinite(n) && n > 0 && seen.indexOf(n) < 0) seen.push(n);
      });
    });
    seen.sort((a, b) => a - b);
    return [labeled({ id: '' }, 'ui.lib.filter.pinsAll')]
      .concat(seen.map((n) => ({ id: String(n), tr: t('ui.lib.filter.pinsN', { n: n }) })));
  }

  function filterSelect(label, key, opts) {
    const wrap = h('label', 'lib-filter' + (filters[key] ? ' on' : ''));
    wrap.appendChild(h('span', 'lib-filter-lbl', label));
    const sel = document.createElement('select');
    opts.forEach((o) => {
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
      render();
    });
    wrap.appendChild(sel);
    return wrap;
  }

  function renderFilters(def) {
    if (!filterBarEl) return;
    filterBarEl.innerHTML = '';
    if (!def.filters) { filterBarEl.style.display = 'none'; return; }
    filterBarEl.style.display = '';

    /* Cinsiyet SEÇENEKLERİ çekirdekten dilli okunur (HSchema.labelIn);
     * "hepsi" satırı bu ekranın kendi metnidir. */
    filterBarEl.appendChild(filterSelect(t('ui.lib.filter.gender'), 'gender',
      [labeled({ id: '' }, 'ui.lib.filter.genderAll')].concat(
        HSchema.GENDERS.map((g) => ({ id: g.id, tr: trOf(HSchema.GENDERS, g.id) })))));
    filterBarEl.appendChild(filterSelect(t('ui.lib.filter.pins'), 'pins', pinCountOptions(def)));
    filterBarEl.appendChild(filterSelect(t('ui.lib.filter.source'), 'source', [
      labeled({ id: '' }, 'ui.lib.filter.sourceAll'),
      labeled({ id: 'builtin' }, 'ui.lib.filter.builtin'),
      labeled({ id: 'user' }, 'ui.lib.filter.user')
    ]));

    if (anyFilterOn()) {
      const clr = h('button', 'mini-btn lib-filter-clear', t('ui.lib.filter.clear'));
      clr.type = 'button';
      clr.addEventListener('click', () => {
        filters = { gender: '', pins: '', source: '' };
        collapsed = {};
        render();
      });
      filterBarEl.appendChild(clr);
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

  function renderDetail(def) {
    detailEl.innerHTML = '';
    const rows = filteredRows(def);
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
      t(r.custom ? 'ui.lib.row.userFull' : 'ui.lib.row.builtinFull')));
    const catTr = categoryLabel(r.category);
    if (catTr) meta.appendChild(h('span', 'lib-cat-chip', catTr));
    if (r.sub) meta.appendChild(h('span', 'lib-detail-sub', r.sub));
    head.appendChild(meta);
    detailEl.appendChild(head);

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
      const inp = document.createElement('input');
      inp.type = 'text';
      inp.className = 'lib-stock-input';
      inp.value = r.raw && r.raw.ehsimStockNo ? r.raw.ehsimStockNo : '';
      inp.placeholder = t('ui.lib.stock.ph');
      inp.title = t('ui.lib.stock.title');

      /* Kaydetme "change"de (odak çıkışı / Enter): her tuş vuruşunda
         localStorage'a yazmak, uzun numarada onlarca gereksiz yazma demek. */
      const commit = () => {
        const before = (r.raw && r.raw.ehsimStockNo) || '';
        const now = inp.value.trim();
        if (before === now) return;
        HLibrary.setStockNo(r.id, now);
        if (r.raw) r.raw.ehsimStockNo = now || null;
        /* Proje durumu DEĞİŞMEZ, dolayısıyla onChange yok: stok numarası
           kütüphane verisidir, açık projenin parçası değil. Projeye ancak
           kayıt bir konektöre UYGULANDIĞINDA geçer (applyToConnector). */
        /* r.name ve numara KULLANICI/KATALOG VERİSİDİR; şablona girer. */
        toast(now
          ? t('ui.lib.toast.stockSet', { name: r.name, no: now })
          : t('ui.lib.toast.stockCleared', { name: r.name }));
        render();
      };
      inp.addEventListener('change', commit);
      inp.addEventListener('keydown', (ev) => {
        if (ev.key === 'Enter') { ev.preventDefault(); inp.blur(); }
        if (ev.key === 'Escape') { inp.value = (r.raw && r.raw.ehsimStockNo) || ''; inp.blur(); }
      });
      box.appendChild(inp);
      box.appendChild(h('div', 'lib-stock-hint', t('ui.lib.stock.hint')));
      detailEl.appendChild(box);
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
    save.addEventListener('click', () => {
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
      const added = def.addFn ? def.addFn(entry) : HLibrary.addCustomPart(def.part, entry);
      if (!added) {
        toast(t('ui.lib.toast.required'), 'warn');
        return;
      }
      formOpen = false;
      selectedId = added.id;
      render();
      toast(t('ui.lib.toast.added', { name: added.name }));
    });

    const cancel = h('button', 'mini-btn', t('ui.lib.form.cancel'));
    cancel.type = 'button';
    cancel.addEventListener('click', () => { formOpen = false; render(); });

    actions.appendChild(save);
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
  function renderNote(def) {
    noteEl.textContent = def.readOnlyNote || '';
    noteEl.style.display = def.readOnlyNote ? '' : 'none';
  }

  function render() {
    const def = tabDef(activeTab);
    renderTabs();
    renderAddButton(def);
    renderNote(def);
    renderFilters(def);
    renderList(def);
    renderDetail(def);
    renderForm(def);
  }

  /* ================= Açma / kapama ================= */

  function open(tabId, focusId) {
    if (!overlay) return;
    if (tabId && TABS.some((t) => t.id === tabId)) activeTab = tabId;
    selectedId = focusId || null;
    formOpen = false;
    query = '';
    /* Pencere her açılışta TEMİZ gelir. Önceki oturumdan kalan bir süzgeç,
     * denetçiden "Kütüphanede Göster" ile gelen kaydı bile eleyebilirdi. */
    filters = { gender: '', pins: '', source: '' };
    collapsed = {};
    if (searchEl) searchEl.value = '';
    overlay.style.display = 'flex';
    render();
    if (searchEl) searchEl.focus();
  }

  function close() {
    if (overlay) overlay.style.display = 'none';
  }

  function isOpen() {
    return !!(overlay && overlay.style.display !== 'none');
  }

  function init() {
    overlay = document.getElementById('libOverlay');
    if (!overlay) return;
    tabsEl = document.getElementById('libTabs');
    listEl = document.getElementById('libList');
    detailEl = document.getElementById('libDetail');
    searchEl = document.getElementById('libSearch');
    countEl = document.getElementById('libCount');
    formEl = document.getElementById('libForm');
    addBtn = document.getElementById('btnLibNew');
    noteEl = document.getElementById('libNote');

    /* Süzgeç çubuğu index.html'de YOK ve oraya eklenmedi: bu sürümde
     * index.html başka bir ajanın dosyası. Çubuk çalışma anında kurulup araç
     * çubuğunun HEMEN ALTINA sokulur.
     * NEDEN LİSTENİN İÇİNE DEĞİL: #libList kendi içinde kayar (max-height +
     * overflow); süzgeçler oraya konsaydı liste aşağı kaydırılınca ekrandan
     * kaybolurlardı. Ayrıca yeni bir id ÜRETİLMEDİ — düğüm kapanış
     * değişkeninde tutuluyor, getElementById ile aranmıyor. */
    const toolbar = searchEl.parentNode;
    if (toolbar && toolbar.parentNode) {
      filterBarEl = h('div', 'lib-filters');
      filterBarEl.style.display = 'none';
      toolbar.parentNode.insertBefore(filterBarEl, toolbar.nextSibling);
    }

    searchEl.addEventListener('input', () => {
      query = searchEl.value;
      /* Arama TÜM gruplarda çalışır ve eşleşen grupları AÇAR: kapalı bir
       * grubun içindeki eşleşme, "sonuç yok" ile aynı görünürdü. */
      collapsed = {};
      const def = tabDef(activeTab);
      renderList(def);
      renderDetail(def);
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
  window.HLibraryUi = { init, open, close, isOpen, TABS, groupRows, filterRows };
})();
