/* Harness Designer - uygulama başlatma ve genel kabuk */
(function () {

  /* ================= Arayüz sözlüğü (ui.shell.*) =================
   *
   * NEDEN BURADA, TEK BİR SÖZLÜK DOSYASINDA DEĞİL
   *   core/i18n.js'in kayıt defteri deseni: her alan kendi metnini kendi
   *   dosyasında taşır ve yüklenince register() ile bildirir. Tek merkezi
   *   sözlük, paralel çalışan herkesin çakıştığı tek dosya olurdu; ayrıca
   *   silinen bir ekranın metni orada kimsenin silmeye cesaret edemediği ölü
   *   satır olarak kalırdı (kim kullanıyor bilinmez).
   *
   * NEDEN t() BURADA BİR KEZ DAHA SARMALANIYOR
   *   HI18n yüklenmemiş olabilir: betik sırası bozulursa ya da bir test
   *   app.js'i tek başına yüklerse. O durumda ekranda ANAHTAR görünmemeli.
   *   Sarmalayıcı kendi tr haritasına düşer — kaynak dil zaten Türkçedir,
   *   yani en kötü durumda uygulama v2.13'teki gibi TÜRKÇE çalışır. Aynı
   *   desen ui/library.js ve ui/diffui.js içinde de var; oradaki testler
   *   (library-test, diffui-test) modülleri i18n YÜKLEMEDEN koşturuyor.
   *
   * NELER YOK: kullanıcı verisi (proje adı, Ref Des, sinyal, imalat notu) ve
   * katalog verisi (parça adı, üretici, MIL-DTL-… standart adı). Gerekçe
   * core/i18n.js başlığı bölüm 3'te; özeti: kablo etiketi, test cihazının
   * nokta listesi ve müşteri belgesi birbirini TUTMAK ZORUNDA.
   */
  const TR = {
    /* --- menü çubuğu --- */
    'ui.shell.menu.aria': 'Uygulama menüsü',
    'ui.shell.menu.pagesAria': 'Sayfalar',
    'ui.shell.menu.file': 'Dosya',
    'ui.shell.menu.edit': 'Düzen',
    'ui.shell.menu.view': 'Görünüm',
    'ui.shell.menu.library': 'Kütüphane',
    'ui.shell.menu.help': 'Yardım',

    /* --- sayfalar --- */
    'ui.shell.nav.projectPages': 'Proje sayfaları',
    'ui.shell.nav.group.diagram': 'Şema',
    'ui.shell.nav.group.assembly': 'Montaj',
    'ui.shell.nav.group.production': 'Üretim',
    'ui.shell.nav.group.control': 'Kontrol',
    'ui.shell.inspector.title': 'Denetçi',
    'ui.shell.inspector.close': 'Denetçiyi kapat',
    'ui.shell.page.diagram': 'Blok Şema',
    'ui.shell.page.assembly': 'Montaj Çizimi',
    'ui.shell.asm.scope': 'Çizim kapsamı',
    'ui.shell.asm.overview': 'Genel görünüş',
    'ui.shell.asm.fullDrawing': 'Tam teknik çizim',
    'ui.shell.asm.branch': 'Dal detayı',
    'ui.shell.asm.branchHint': 'Ortak kaplamaları ve yerleşim ayarlarını genel görünüşte açabilirsiniz.',
    'ui.shell.page.wiring': 'Bağlantı Şeması',
    'ui.shell.page.faces': 'Konektör Yüzleri',
    'ui.shell.page.crimp': 'Uç Sonlandırma Çizelgesi',
    'ui.shell.page.drc': 'Kural Denetimi',
    'ui.shell.page.notes': 'Montaj Notları',
    'ui.shell.page.bom': 'Malzeme Listesi',
    'ui.shell.page.testplan': 'Test Planı',
    'ui.shell.page.cirris': 'Cirris Test',
    'ui.shell.page.bench': 'Tezgâh Modu',
    'ui.shell.page.btnTitle': 'Sayfa: {name} — değiştirmek için tıklayın (Alt+1…0)',

    /* --- menü satırları --- */
    'ui.shell.mn.new': 'Yeni Proje',
    'ui.shell.mn.open': 'Aç…',
    'ui.shell.mn.openLocal': 'Bilgisayardan Aç…',
    'ui.shell.mn.downloadProject': 'Bilgisayara Kaydet…',
    'ui.shell.mn.diffProject': 'Revizyon Karşılaştır…',
    'ui.shell.mn.save': 'Kaydet',
    'ui.shell.mn.saveAs': 'Farklı Kaydet…',
    'ui.shell.mn.recentHead': 'Son Açılanlar',
    'ui.shell.mn.clearRecent': 'Listeyi Temizle',
    'ui.shell.mn.antet': 'Antet / Başlık Bloğu…',
    'ui.shell.mn.exportPdf': 'PDF Dışa Aktar…',
    'ui.shell.mn.undo': 'Geri Al',
    'ui.shell.mn.redo': 'Yinele',
    'ui.shell.mn.selectAll': 'Tümünü Seç',
    'ui.shell.mn.delete': 'Seçili Öğeyi Sil',
    'ui.shell.mn.find': 'Projede Ara…',
    'ui.shell.mn.autoLayout': 'Otomatik Yerleşim',
    'ui.shell.mn.fit': 'Ekrana Sığdır',
    'ui.shell.mn.zoomIn': 'Yakınlaştır',
    'ui.shell.mn.zoomOut': 'Uzaklaştır',
    'ui.shell.mn.viewOpts': 'Görünüm Anahtarları…',
    'ui.shell.mn.theme': 'Açık / Koyu Tema',
    'ui.shell.mn.libManager': 'Kütüphane Yöneticisi…',
    'ui.shell.mn.help': 'Klavye Kısayolları',
    'ui.shell.mn.about': 'Hakkında',

    /* --- üst çubuk --- */
    'ui.shell.meta.projectName': 'Proje Adı',
    'ui.shell.meta.drawingNo': 'Dok. No',
    'ui.shell.btn.antet': 'Antet',
    'ui.shell.btn.antetTitle': 'Antet / başlık bloğu bilgileri',
    'ui.shell.btn.exportPdf': 'PDF Dışa Aktar',
    'ui.shell.btn.exportPdfTitle': 'PDF dışa aktar (Ctrl+E)',
    'ui.shell.btn.themeTitle': 'Açık / koyu tema (Ctrl+Shift+D)',
    'ui.shell.btn.toLight': 'Açık temaya geç (Ctrl+Shift+D)',
    'ui.shell.btn.toDark': 'Koyu temaya geç (Ctrl+Shift+D)',
    'ui.shell.btn.close': 'Kapat',
    'ui.shell.btn.cancel': 'Vazgeç',

    /* --- blok şema araç çubuğu --- */
    'ui.shell.tb.add': 'Ekle',
    'ui.shell.tb.autoLayoutTitle': 'Otomatik yerleşim (Ctrl+L) — konektör, terminal, demet noktası ve ' +
      'elemanları düzene sokar. Ctrl+Z ile geri alınır.',
    'ui.shell.tb.undoTitle': 'Geri al (Ctrl+Z)',
    'ui.shell.tb.redoTitle': 'Yinele (Ctrl+Y)',
    'ui.shell.tb.cancelWire': 'Kablo çizimini iptal et (Esc)',

    /* --- sayfa açıklama şeritleri --- */
    'ui.shell.hint.diagram': 'Kanvasa sağ tıklayarak ekleyin ve düzenleyin · kablo için bir pine, ' +
      'sonra hedef pine tıklayın · arama Ctrl+F.',
    'ui.shell.hint.assembly': 'Bu teknik çizim, Blok Şema sayfasındaki konektör / kablo verisinden ' +
      'otomatik üretilir ve PDF\'in 1. sayfası olarak basılır.',
    'ui.shell.hint.wiring': 'Elektriksel bağlantı şeması; hatlar gerçek kablo renginde çizilir ve ' +
      'bağlantılardan otomatik üretilir.',
    'ui.shell.hint.faces': 'Her konektörün pin yerleşimi, pin numaraları ve doluluk durumu. ' +
      'Bir pine tıklayarak o konektörü düzenleyebilirsiniz.',
    'ui.shell.hint.crimp': 'Her kıvrılacak uç için kontak, alet, pozisyoner, soyma boyu ve kabul ' +
      'kriteri. Üretim sahasına verilecek çizelge.',
    'ui.shell.hint.drc': 'Tasarımı elektriksel, kontak, akım, ekran ve topoloji kurallarına göre ' +
      'denetler. Bulgular kaynağına tıklanarak düzeltilebilir.',

    /* --- arama --- */
    'ui.shell.search.keyTitle': 'Blok şemada Ctrl+F ile, diğer sayfalardan Ctrl+Shift+F ile proje araması',
    'ui.shell.tableFind.label': 'Bu sayfada ara',
    'ui.shell.tableFind.empty': 'Bu sayfada aranabilir tablo yok.',
    'ui.shell.tableFind.count': '{n} eşleşme',
    'ui.shell.tableFind.next': 'Sonraki eşleşme',
    'ui.shell.tableFind.project': 'Projede ara',
    'ui.shell.file.localOpen': 'Proje Aç…',
    'ui.shell.file.localSave': 'Proje Dosyası İndir',
    'ui.shell.search.ph': 'Ref Des, sinyal, net, parça no, kablo tipi…',
    'ui.shell.search.close': 'Aramayı kapat (Esc)',
    'ui.shell.search.count': '{n} sonuç',
    'ui.shell.search.empty': '"{q}" için sonuç yok.',
    'ui.shell.search.noPlace': '{label} — kanvasta yeri yok (kayıt listesi öğesi).',
    'ui.shell.search.at': 'Arama: {label}',
    'ui.shell.search.gone': 'Öğe bulunamadı; proje değişmiş olabilir.',

    /* --- görünüm anahtarları --- */
    'ui.shell.vb.aria': 'Blok şema görünüm anahtarları',
    'ui.shell.vb.all': 'Tüm Görünüm Anahtarları',
    'ui.shell.view.btn': 'Görünüm',
    'ui.shell.view.btnTitle': 'Blok şema görünüm anahtarları',
    'ui.shell.state.on': 'açık',
    'ui.shell.state.off': 'kapalı',
    'ui.shell.status.viewOpt': '{name}: {state}',

    /* --- alt bar --- */
    'ui.shell.status.ready': 'Hazır.',
    'ui.shell.status.demoLoaded': 'Hazır — örnek proje yüklendi. Yeni bir proje için Ctrl+N.',
    'ui.shell.status.bosProje': 'Hazır — boş proje. Kaydettiğinizde sunucuya yeni proje olarak yazılır; var olanı açmak için Dosya → Aç.',
    'ui.shell.status.langChanged': 'Arayüz dili: {lang}. Belge dili değişmedi — o antette tutulur.',
    'ui.shell.dirty.saved': 'Kaydedildi',
    'ui.shell.dirty.saving': 'Kaydediliyor…',
    'ui.shell.mn.reduceMotion': 'Azaltılmış hareket',
    'ui.shell.mn.miniMap': 'Mini harita',
    'ui.shell.mn.miniMapArea': 'Çizim ve görüş alanı',
    'ui.shell.dirty.dirty': 'Kaydedilmemiş değişiklik',
    'ui.shell.dirty.never': 'Kaydedilmedi',
    'ui.shell.dirty.readOnly': 'Sunucu projesi · salt okunur',
    'ui.shell.stats': '{conn} konektör · {wire} kablo · {term} terminal · {node} nokta · ' +
      '{comp} eleman · {mm} mm{missing}',
    'ui.shell.stats.partial': ' · boyu eksik {n} kablo',
    'ui.shell.asm.production': 'Üretim için',
    'ui.shell.asm.cutList': 'Kesim listesi',
    'ui.shell.asm.mass': 'Kütle hesabı',
    'ui.shell.asm.formboard': '1:1 şablon ayarı',
    'ui.shell.autosave.title': 'Otomatik kurtarma kaydı — kendi proje dosyanızın üzerine yazılmaz.',
    'ui.shell.autosave.none': 'Kurtarma kopyası yok',
    'ui.shell.autosave.pending': 'Kurtarma kopyası bekleniyor',
    'ui.shell.autosave.pendingTitle': 'Son değişiklikler kurtarma kopyasına yazılmayı bekliyor.',
    'ui.shell.autosave.at': 'Kurtarma kopyası · {time}',
    'ui.shell.autosave.failed': 'Kurtarma kopyası yazılamadı',
    'ui.shell.autosave.failedTitle': 'Kurtarma kaydı yazılamadı (disk/kota). İşinizi Ctrl+S ile kaydedin.',
    'ui.shell.autosave.savedTitle': 'Son otomatik kurtarma kaydı. Kendi proje dosyanızın üzerine ' +
      'YAZILMAZ; yalnızca çökme durumunda işi geri getirmek içindir.',
    'ui.shell.autosave.cleanTitle': 'Kaydedilmemiş değişiklik yok — kurtarma kaydı tutulmuyor.',

    /* --- antet kipi --- */
    'ui.shell.antet.title': 'Antet / Başlık Bloğu Bilgileri',
    'ui.shell.antet.secDoc': 'Belge Bilgileri',
    'ui.shell.antet.secApproval': 'Onay Blokları (Ad Soyad)',
    'ui.shell.antet.secRev': 'Revizyon Geçmişi',
    'ui.shell.antet.secNotes': 'Çizim üstü imalat notları',
    'ui.shell.antet.description': 'Tanım',
    'ui.shell.antet.partNo': 'Parça No',
    'ui.shell.antet.ehsimPartNo': 'EHSİM Parça No',
    'ui.shell.antet.ehsimPartNoPh': 'EHSİM iç parça numarası',
    'ui.shell.antet.revNo': 'Rev. No',
    'ui.shell.antet.date': 'Tarih',
    'ui.shell.antet.platform': 'Platform',
    'ui.shell.antet.sheetFormat': 'PDF sayfa biçimi · A4 yatay',
    'ui.shell.antet.sheetScale': 'PDF ölçeği · Yaprak türüne göre',
    'ui.shell.antet.cageCode': 'CAGE Kodu',
    'ui.shell.antet.classification': 'Gizlilik Derecesi',
    'ui.shell.antet.lengthTolerance': 'Uzunluk Toleransı',
    'ui.shell.antet.lengthTolerancePh': 'ör. ±10',
    'ui.shell.antet.formboard': 'Formboard (1:1 üretim şablonu) yapraklarını PDF\'e ekle',
    'ui.shell.antet.formboardTitle': '1:1 üretim şablonu yaprakları PDF\'e eklenir. Gerçek ölçekli ' +
      'olduğu için belge onlarca yaprak uzar; imalata inerken açın.',
    'ui.shell.antet.drawnBy': 'Çizen (Tasarım)',
    'ui.shell.antet.designerName': 'Tasarım',
    'ui.shell.antet.groupLeader': 'Grup Lideri (Kontrol)',
    'ui.shell.antet.configuration': 'Konfigürasyon (Kontrol)',
    'ui.shell.antet.quality': 'Kalite (Kontrol)',
    'ui.shell.antet.projectManager': 'Proje Yöneticisi (Onay)',
    'ui.shell.antet.docLangSet': 'Belge dili: {lang}. Arayüz diliniz değişmedi.',
    /* Sunucu kipi bildirimi. Sessiz kalmak, kullanıcının kendi yerel
       kütüphanesine yazdığını sanmasına yol açar. */
    'ui.shell.sunucu.bagli': 'Sunucuya bağlı: {kullanici} ({rol}) · kütüphane ORTAK',
    'ui.shell.sunucu.yonetici': 'yönetici',
    'ui.shell.sunucu.kullanici': 'kullanıcı',
    'ui.shell.mn.yonetim': 'Yönetim…',
    'ui.shell.sunucu.kaydedildi': '{ad} sunucuya kaydedildi.',
    'ui.shell.sunucu.adsiz': '(adsız proje)',
    'ui.shell.sunucu.acildi': '{ad} açıldı.',
    'ui.shell.sunucu.saltOkunur': 'SALT OKUNUR — projeyi şu anda {kim} düzenliyor.',
    'ui.shell.sunucu.kilitDustu': 'Düzenleme kilidiniz düştü; değişiklikleriniz sunucuya yazılamıyor. Farklı Kaydet ile diske alabilirsiniz.',
    'ui.shell.giris.baslik': 'Giriş',
    'ui.shell.giris.kullanici': 'Kullanıcı adı',
    'ui.shell.giris.parola': 'Parola',
    'ui.shell.giris.gonder': 'Giriş yap',
    'ui.shell.giris.hata': 'Kullanıcı adı veya parola hatalı.',
    'ui.shell.giris.cikis': 'Çıkış',
    'ui.shell.giris.kayitBaslik': 'Hesap oluştur',
    'ui.shell.giris.adSoyad': 'Ad soyad',
    'ui.shell.giris.kayitGonder': 'Hesap oluştur',
    'ui.shell.giris.kayitOl': 'Hesabın yok mu? Kayıt ol',
    'ui.shell.giris.geriGiris': '← Girişe dön',
    'ui.shell.giris.kayitHata': 'Hesap oluşturulamadı.',
    'ui.shell.giris.onayBekliyor': 'Hesabınız oluşturuldu. Yönetici onayından sonra giriş yapabilirsiniz.',
    'ui.shell.pdf.sunucuUretiliyor': 'PDF sunucuda üretiliyor…',
    'ui.shell.pdf.indi': 'PDF indirildi.',
    'ui.shell.pdf.sunucuHata': 'Sunucu PDF üretemedi; yeni sekmede açıldı — Ctrl+P ile kaydedin.',
    'ui.shell.hedef.baslik': 'Nereye kaydedilsin?',
    'ui.shell.hedef.aciklama': 'Sunucuya kaydedilen projeye herkes erişebilir ve otomatik kayıt devam eder. Diske kaydedilen kopya yalnızca sizde kalır.',
    'ui.shell.hedef.sunucu': 'Sunucuya yeni proje',
    'ui.shell.hedef.disk': 'Diske indir',
    'ui.shell.hedef.iptal': 'Vazgeç',
    'ui.shell.projeler.baslik': 'Sunucudaki projeler',
    'ui.shell.projeler.bos': 'Sunucuda henüz proje yok. Kaydettiğinizde ilk proje burada görünür.',
    'ui.shell.projeler.ad': 'Proje', 'ui.shell.projeler.dokNo': 'Dok. No',
    'ui.shell.projeler.rev': 'Rev', 'ui.shell.projeler.sahip': 'Sahip',
    'ui.shell.projeler.guncelleme': 'Güncelleme', 'ui.shell.projeler.ac': 'Aç',
    'ui.shell.projeler.kilitli': '{kim} düzenliyor',
    'ui.shell.projeler.kapat': 'Kapat',
    'ui.shell.antet.addRev': '＋ Revizyon Satırı Ekle',
    'ui.shell.antet.addNote': '＋ Not Ekle',
    'ui.shell.rev.no': 'No',
    'ui.shell.rev.date': 'Tarih',
    'ui.shell.rev.bs': 'B/S',
    'ui.shell.rev.tr': 'Tr',
    'ui.shell.rev.desc': 'Açıklama',

    /* --- montaj çizimi yan tablosu --- */
    'ui.shell.asm.no': 'NO',
    'ui.shell.asm.labelDesc': 'ETİKET AÇIKLAMASI',

    /* --- "Ekle" menüsü --- */
    'ui.shell.add.connectorHead': 'Konektör',
    'ui.shell.add.connector': 'Boş Konektör Ekle (manuel)',
    'ui.shell.add.terminalHead': 'Terminal Tipleri',
    'ui.shell.add.nodeHead': 'Demet Üzerindeki Noktalar',
    'ui.shell.add.componentHead': 'Hat Üstü Elemanlar',
    'ui.shell.cable.length': 'Kablo kesim boyu (mm)',
    'ui.shell.cable.invalidLength': 'Kesim boyu sıfırdan büyük bir sayı olmalıdır.',
    'ui.shell.add.cableHead': 'Konektörsüz Kablo · {cat}',
    'ui.shell.add.cableItem': '{name}  ·  {n} damar',
    'ui.shell.toast.connectorAdded': 'Konektör eklendi.',
    'ui.shell.toast.terminalAdded': 'Terminal eklendi.',
    'ui.shell.toast.nodeAdded': 'Demet noktası eklendi.',
    'ui.shell.toast.componentAdded': 'Eleman eklendi.',
    'ui.shell.toast.cableAdded': '{ref} eklendi: {name} ({n} damar). Açık uçları istediğiniz pinlere bağlayabilirsiniz.',

    /* --- proje işlemleri --- */
    'ui.shell.confirm.newProject': 'Kaydedilmemiş değişiklikler kaybolacak. Yeni proje oluşturulsun mu?',
    'ui.shell.confirm.discard': 'Kaydedilmemiş değişiklikler kaybolacak. Devam edilsin mi?',
    'ui.shell.toast.newProject': 'Yeni proje oluşturuldu.',
    'ui.shell.toast.downloaded': '.mah indirmesi başlatıldı. Dosyayı Masaüstü veya istediğiniz klasöre kaydedebilirsiniz.',
    'ui.shell.toast.saved': 'Kaydedildi: {file}',
    'ui.shell.toast.migrated': 'Proje şema v{from} → v{to} sürümüne taşındı.',
    'ui.shell.file.newer': 'Dosya {version} ile yazılmış. Ayrı bir kopyada açıldı.',
    'ui.shell.file.benchIssues': '{n} tezgâh kaydı inceleme bekliyor. Ham kayıtlar proje dosyasında korunuyor.',
    'ui.shell.file.migrationCounts': '{connectors} konektör · {terminals} terminal · {wires} tel · {groups} demet · {positions} elle yerleştirme',
    'ui.shell.file.migrationFields': 'Dönüştürülmeyen alanlar · {fields}',
    'ui.shell.file.conflict': 'Açtığınız sürüm {base}, sunucudaki sürüm {latest}. Sunucu revizyonu {rev}, tarih {date}. Açık çalışmayı yerel .mah kopyası olarak kaydetmek ister misiniz?',
    'ui.shell.rec.base': 'Temel kopya',
    'ui.shell.rec.recovered': 'Kurtarma kopyası',
    'ui.shell.rec.differences': 'Kayıt sayısı farkları',
    'ui.shell.rec.compareLatest': 'Son kayıtla karşılaştır',
    'ui.shell.rec.latest': 'Dosyada veya sunucuda son kayıt',
    'ui.shell.rec.noLatest': 'Karşılaştırılacak son kayıt bulunamadı.',
    'ui.shell.toast.opened': 'Proje açıldı.',
    'ui.shell.toast.readFail': 'Dosya okunamadı: {msg}',
    'ui.shell.toast.libMissing': 'Kütüphane modülü yüklenemedi.',
    'ui.shell.toast.recentGone': 'Dosya bulunamadı, listeden çıkarıldı: {file}',
    'ui.shell.toast.recentCleared': 'Son açılanlar listesi temizlendi.',
    'ui.shell.recent.browser': 'Tarayıcı önizleme kipinde kullanılamaz: tarayıcı bir dosya yolunu ' +
      'yeniden açamaz.',
    'ui.shell.recent.empty': 'Henüz proje açılmadı.',
    'ui.shell.status.formboardOn': 'Formboard yaprakları PDF\'e eklenecek — belge gerçek ölçek ' +
      'nedeniyle uzayacaktır.',
    'ui.shell.status.formboardOff': 'Formboard yaprakları PDF\'e eklenmeyecek.',

    /* --- kurtarma kipi --- */
    "ui.shell.save.copyName": "Yeni proje kopyasının adı",
    "ui.shell.projeler.sil": "Sil",
    "ui.shell.projeler.silOnay": "“{ad}” projesi listeden kaldırılacak. Açık çalışması olan kullanıcılar bu projeye kaydedemeyecek. Devam edilsin mi?",
    "ui.shell.projeler.silindi": "Proje silindi.",
    "ui.shell.rec.empty": "Kurtarılacak başka çalışma bulunamadı.",
    "ui.shell.rec.later": "Daha sonra",
    'ui.shell.value.apply': 'Uygula',
    'ui.shell.rec.title': 'Kurtarılacak çalışma var',
    'ui.shell.rec.lead': 'Uygulama en son düzgün kapatılmamış görünüyor. Aşağıdaki otomatik ' +
      'kurtarma kaydı bulundu. Bu kayıt sizin proje dosyanıza YAZILMADI — dosyanız en son ' +
      'kaydettiğiniz hâlindedir.',
    'ui.shell.rec.project': 'Proje',
    'ui.shell.rec.savedAt': 'Son otomatik kayıt',
    'ui.shell.rec.content': 'İçerik',
    'ui.shell.rec.file': 'Dosya',
    'ui.shell.rec.noFile': 'Henüz kaydedilmemiş (dosya yolu yok)',
    'ui.shell.rec.recover': 'Kurtar',
    'ui.shell.rec.discard': 'Yoksay (sil)',
    'ui.shell.rec.done': 'Kurtarıldı. İşiniz henüz dosyaya yazılmadı — Ctrl+S ile kaydedin.',
    'ui.shell.rec.doneStatus': 'Otomatik kurtarma kaydından geri yüklendi — kaydedilmedi.',
    'ui.shell.rec.failed': 'Kurtarma kaydı yüklenemedi: {msg}',

    /* --- dışa aktarma kapısı --- */
    'ui.shell.gate.blockedTitle': 'PDF oluşturulamaz',
    'ui.shell.gate.warnTitle': 'PDF oluşturulmadan önce',
    'ui.shell.gate.blockedLead': '{n} engel giderilmeden belge üretilmez. Bu belge imalata iner; ' +
      'kritik hata veya eksik antet ile dışarı çıkamaz.',
    'ui.shell.gate.warnLead': 'Engel yok. Aşağıdaki {n} eksik belgeyi durdurmaz, ancak ' +
      'yayımlamadan önce gözden geçirilmelidir.',
    'ui.shell.gate.blockers': 'Engeller — düzeltilmeden PDF üretilmez',
    'ui.shell.gate.warnings': 'Uyarılar — belgeyi durdurmaz',
    'ui.shell.gate.section': '{title} ({n})',
    'ui.shell.gate.fixAntet': 'Antette düzelt',
    'ui.shell.gate.goDrc': 'Denetime git',
    'ui.shell.gate.goAssembly': 'Montaj Çizimi’ne git',
    'ui.shell.gate.formboard.unavailable': '1:1 üretim şablonu hazırlanamadı.',
    'ui.shell.gate.formboard.empty': '1:1 şablon için çizilecek bir demet bulunamadı.',
    'ui.shell.gate.formboard.geometry': 'Demet geometrisi 1:1 üretim şablonuna hazır değil.',
    'ui.shell.gate.formboard.pageLimit': '1:1 şablon {required} yaprak gerektiriyor. PDF sınırı {limit} yaprak.',
    'ui.shell.gate.proceed': 'Yine de Oluştur',
    'ui.shell.pdf.noGate': 'Dışa aktarma denetimi yüklenemedi; PDF üretilmedi.',
    'ui.shell.pdf.noGateStatus': 'PDF üretilmedi — denetim modülü yok.',
    'ui.shell.pdf.blockedStatus': 'PDF üretilmedi — {n} engel var.',
    'ui.shell.pdf.browser': 'Tarayıcı önizleme modu — Ctrl+P ile PDF olarak kaydedebilirsiniz.',
    'ui.shell.pdf.building': 'PDF oluşturuluyor...',
    'ui.shell.pdf.canceled': 'PDF dışa aktarma iptal edildi.',
    'ui.shell.pdf.doneStatus': 'PDF oluşturuldu: {path}',
    'ui.shell.pdf.done': 'PDF oluşturuldu.',

    /* --- düzenleme / tema / yardım --- */
    'ui.shell.toast.deleted': 'Seçili öğe silindi.',
    'ui.shell.toast.selected': '{n} öğe seçildi.',
    'ui.shell.toast.undone': 'Geri alındı.',
    'ui.shell.toast.redone': 'Yinelendi.',
    'ui.shell.toast.themeDark': 'Koyu tema',
    'ui.shell.toast.themeLight': 'Açık tema',
    'ui.shell.about.lead': 'Sürüm',
    'ui.shell.about.text': 'Askeri kablo demeti (harness) tasarım, montaj çizimi, malzeme listesi ' +
      've test planı üretim aracı.',
    'ui.shell.help.title': 'Klavye Kısayolları',
    'ui.shell.help.viewKeys': 'Görünüm anahtarları — yalnızca Blok Şema sayfasında',
    'ui.shell.split.drcBtnTitle': 'Kopuk demetleri Kural Denetimi sayfasında görün'
  };

  const EN = {
    'ui.shell.menu.aria': 'Application menu',
    'ui.shell.menu.pagesAria': 'Pages',
    'ui.shell.menu.file': 'File',
    'ui.shell.menu.edit': 'Edit',
    'ui.shell.menu.view': 'View',
    'ui.shell.menu.library': 'Library',
    'ui.shell.menu.help': 'Help',

    'ui.shell.nav.projectPages': 'Project pages',
    'ui.shell.nav.group.diagram': 'Schematic',
    'ui.shell.nav.group.assembly': 'Assembly',
    'ui.shell.nav.group.production': 'Production',
    'ui.shell.nav.group.control': 'Checks',
    'ui.shell.inspector.title': 'Inspector',
    'ui.shell.inspector.close': 'Close inspector',
    'ui.shell.page.diagram': 'Block Diagram',
    'ui.shell.page.assembly': 'Assembly Drawing',
    'ui.shell.asm.scope': 'Drawing scope',
    'ui.shell.asm.overview': 'Overview',
    'ui.shell.asm.fullDrawing': 'Full technical drawing',
    'ui.shell.asm.branch': 'Branch detail',
    'ui.shell.asm.branchHint': 'Shared coverings and layout controls are available in the overview.',
    'ui.shell.page.wiring': 'Wiring Diagram',
    'ui.shell.page.faces': 'Connector Faces',
    'ui.shell.page.crimp': 'Termination Schedule',
    'ui.shell.page.drc': 'Design Rule Check',
    'ui.shell.page.notes': 'Assembly Notes',
    'ui.shell.page.bom': 'Bill of Materials',
    'ui.shell.page.testplan': 'Test Plan',
    'ui.shell.page.cirris': 'Cirris Test',
    'ui.shell.page.bench': 'Workbench',
    'ui.shell.page.btnTitle': 'Page: {name} — click to switch (Alt+1…0)',

    'ui.shell.mn.new': 'New Project',
    'ui.shell.mn.open': 'Open…',
    'ui.shell.mn.openLocal': 'Open from Computer…',
    'ui.shell.mn.downloadProject': 'Save to Computer…',
    'ui.shell.mn.diffProject': 'Compare Revisions…',
    'ui.shell.mn.save': 'Save',
    'ui.shell.mn.saveAs': 'Save As…',
    'ui.shell.mn.recentHead': 'Recent Projects',
    'ui.shell.mn.clearRecent': 'Clear List',
    'ui.shell.mn.antet': 'Title Block…',
    'ui.shell.mn.exportPdf': 'Export PDF…',
    'ui.shell.mn.undo': 'Undo',
    'ui.shell.mn.redo': 'Redo',
    'ui.shell.mn.selectAll': 'Select All',
    'ui.shell.mn.delete': 'Delete Selection',
    'ui.shell.mn.find': 'Search Project…',
    'ui.shell.mn.autoLayout': 'Auto Layout',
    'ui.shell.mn.fit': 'Fit to Screen',
    'ui.shell.mn.zoomIn': 'Zoom In',
    'ui.shell.mn.zoomOut': 'Zoom Out',
    'ui.shell.mn.viewOpts': 'View Switches…',
    'ui.shell.mn.theme': 'Light / Dark Theme',
    'ui.shell.mn.libManager': 'Library Manager…',
    'ui.shell.mn.help': 'Keyboard Shortcuts',
    'ui.shell.mn.about': 'About',

    'ui.shell.meta.projectName': 'Project Name',
    'ui.shell.meta.drawingNo': 'Doc. No',
    'ui.shell.btn.antet': 'Title Block',
    'ui.shell.btn.antetTitle': 'Title block information',
    'ui.shell.btn.exportPdf': 'Export PDF',
    'ui.shell.btn.exportPdfTitle': 'Export PDF (Ctrl+E)',
    'ui.shell.btn.themeTitle': 'Light / dark theme (Ctrl+Shift+D)',
    'ui.shell.btn.toLight': 'Switch to light theme (Ctrl+Shift+D)',
    'ui.shell.btn.toDark': 'Switch to dark theme (Ctrl+Shift+D)',
    'ui.shell.btn.close': 'Close',
    'ui.shell.btn.cancel': 'Cancel',

    'ui.shell.tb.add': 'Add',
    'ui.shell.tb.autoLayoutTitle': 'Auto layout (Ctrl+L) — arranges connectors, terminals, harness ' +
      'nodes and inline components. Undo with Ctrl+Z.',
    'ui.shell.tb.undoTitle': 'Undo (Ctrl+Z)',
    'ui.shell.tb.redoTitle': 'Redo (Ctrl+Y)',
    'ui.shell.tb.cancelWire': 'Cancel wire drawing (Esc)',

    'ui.shell.hint.diagram': 'Right-click the canvas to add and edit · click a pin, then the target ' +
      'pin to draw a wire · press Ctrl+F to search.',
    'ui.shell.hint.assembly': 'This technical drawing is generated automatically from the connector ' +
      'and wire data on the Block Diagram page and is printed as page 1 of the PDF.',
    'ui.shell.hint.wiring': 'Electrical connection diagram; lines are drawn in the actual wire ' +
      'colour and generated automatically from the connections.',
    'ui.shell.hint.faces': 'Cavity layout, pin numbers and fill state of every connector. Click a ' +
      'cavity to edit that connector.',
    'ui.shell.hint.crimp': 'Contact, tool, positioner, strip length and acceptance criterion for ' +
      'every crimped end. The chart handed to the shop floor.',
    'ui.shell.hint.drc': 'Checks the design against electrical, contact, current, shield and ' +
      'topology rules. Click a finding to jump to its source and fix it.',

    'ui.shell.search.keyTitle': 'Ctrl+F from the diagram, Ctrl+Shift+F from other pages to search the project',
    'ui.shell.tableFind.label': 'Find on this page',
    'ui.shell.tableFind.empty': 'There is no searchable table on this page.',
    'ui.shell.tableFind.count': '{n} matches',
    'ui.shell.tableFind.next': 'Next match',
    'ui.shell.tableFind.project': 'Search project',
    'ui.shell.file.localOpen': 'Open Project…',
    'ui.shell.file.localSave': 'Download Project File',
    'ui.shell.search.ph': 'Ref Des, signal, net, part no, cable type…',
    'ui.shell.search.close': 'Close search (Esc)',
    'ui.shell.search.count': '{n} results',
    'ui.shell.search.empty': 'No results for "{q}".',
    'ui.shell.search.noPlace': '{label} — has no place on the canvas (record list item).',
    'ui.shell.search.at': 'Search: {label}',
    'ui.shell.search.gone': 'Item not found; the project may have changed.',

    'ui.shell.vb.aria': 'Block diagram view switches',
    'ui.shell.vb.all': 'All View Switches',
    'ui.shell.view.btn': 'View',
    'ui.shell.view.btnTitle': 'Block diagram view switches',
    'ui.shell.state.on': 'on',
    'ui.shell.state.off': 'off',
    'ui.shell.status.viewOpt': '{name}: {state}',

    'ui.shell.status.ready': 'Ready.',
    'ui.shell.status.demoLoaded': 'Ready — sample project loaded. Press Ctrl+N for a new project.',
    'ui.shell.status.bosProje': 'Ready — empty project. Saving writes a new project to the server; use File → Open for an existing one.',
    'ui.shell.status.langChanged': 'Interface language: {lang}. The document language is unchanged — ' +
      'it lives in the title block.',
    'ui.shell.dirty.saved': 'Saved',
    'ui.shell.dirty.saving': 'Saving…',
    'ui.shell.mn.reduceMotion': 'Reduced motion',
    'ui.shell.mn.miniMap': 'Minimap',
    'ui.shell.mn.miniMapArea': 'Drawing and viewport',
    'ui.shell.dirty.dirty': 'Unsaved changes',
    'ui.shell.dirty.never': 'Not saved',
    'ui.shell.dirty.readOnly': 'Server project · read-only',
    'ui.shell.stats': '{conn} connectors · {wire} wires · {term} terminals · {node} nodes · ' +
      '{comp} components · {mm} mm{missing}',
    'ui.shell.stats.partial': ' · {n} wires without length',
    'ui.shell.asm.production': 'Production',
    'ui.shell.asm.cutList': 'Cut list',
    'ui.shell.asm.mass': 'Mass calculation',
    'ui.shell.asm.formboard': '1:1 template setting',
    'ui.shell.autosave.title': 'Automatic recovery record — your own project file is never overwritten.',
    'ui.shell.autosave.none': 'No recovery copy',
    'ui.shell.autosave.pending': 'Recovery copy pending',
    'ui.shell.autosave.pendingTitle': 'The latest changes are waiting for a recovery copy.',
    'ui.shell.autosave.at': 'Recovery copy · {time}',
    'ui.shell.autosave.failed': 'Recovery copy failed',
    'ui.shell.autosave.failedTitle': 'The recovery record could not be written (disk/quota). Save ' +
      'your work with Ctrl+S.',
    'ui.shell.autosave.savedTitle': 'Last automatic recovery record. Your own project file is NEVER ' +
      'overwritten; this exists only to bring the work back after a crash.',
    'ui.shell.autosave.cleanTitle': 'No unsaved changes — no recovery record is kept.',

    'ui.shell.antet.title': 'Title Block Information',
    'ui.shell.antet.secDoc': 'Document Information',
    'ui.shell.antet.secApproval': 'Approval Blocks (Full Name)',
    'ui.shell.antet.secRev': 'Revision History',
    'ui.shell.antet.secNotes': 'Manufacturing notes printed on the drawing',
    'ui.shell.antet.description': 'Description',
    'ui.shell.antet.partNo': 'Part No',
    'ui.shell.antet.ehsimPartNo': 'EHSİM Part No',
    'ui.shell.antet.ehsimPartNoPh': 'EHSİM internal part number',
    'ui.shell.antet.revNo': 'Rev. No',
    'ui.shell.antet.date': 'Date',
    'ui.shell.antet.platform': 'Platform',
    'ui.shell.antet.sheetFormat': 'PDF page format · A4 landscape',
    'ui.shell.antet.sheetScale': 'PDF scale · By sheet type',
    'ui.shell.antet.cageCode': 'CAGE Code',
    'ui.shell.antet.classification': 'Classification',
    'ui.shell.antet.lengthTolerance': 'Length Tolerance',
    'ui.shell.antet.lengthTolerancePh': 'e.g. ±10',
    'ui.shell.antet.formboard': 'Append formboard (1:1 production template) sheets to the PDF',
    'ui.shell.antet.formboardTitle': '1:1 production template sheets are appended to the PDF. Being ' +
      'full scale, the document grows by dozens of sheets; enable it when releasing to production.',
    'ui.shell.antet.drawnBy': 'Drawn By (Design)',
    'ui.shell.antet.designerName': 'Design',
    'ui.shell.antet.groupLeader': 'Group Leader (Check)',
    'ui.shell.antet.configuration': 'Configuration (Check)',
    'ui.shell.antet.quality': 'Quality (Check)',
    'ui.shell.antet.projectManager': 'Project Manager (Approval)',
    'ui.shell.antet.docLangSet': 'Document language: {lang}. Your interface language is unchanged.',
    'ui.shell.sunucu.bagli': 'Connected to server: {kullanici} ({rol}) · library is SHARED',
    'ui.shell.sunucu.yonetici': 'administrator',
    'ui.shell.sunucu.kullanici': 'user',
    'ui.shell.mn.yonetim': 'Administration…',
    'ui.shell.sunucu.kaydedildi': '{ad} saved to the server.',
    'ui.shell.sunucu.adsiz': '(untitled project)',
    'ui.shell.sunucu.acildi': '{ad} opened.',
    'ui.shell.sunucu.saltOkunur': 'READ ONLY — {kim} is editing this project.',
    'ui.shell.sunucu.kilitDustu': 'Your editing lock expired; changes cannot be written to the server. Use Save As to keep a copy on disk.',
    'ui.shell.giris.baslik': 'Sign in',
    'ui.shell.giris.kullanici': 'Username',
    'ui.shell.giris.parola': 'Password',
    'ui.shell.giris.gonder': 'Sign in',
    'ui.shell.giris.hata': 'Wrong username or password.',
    'ui.shell.giris.cikis': 'Sign out',
    'ui.shell.giris.kayitBaslik': 'Create account',
    'ui.shell.giris.adSoyad': 'Full name',
    'ui.shell.giris.kayitGonder': 'Create account',
    'ui.shell.giris.kayitOl': "Don't have an account? Sign up",
    'ui.shell.giris.geriGiris': '← Back to sign in',
    'ui.shell.giris.kayitHata': 'Could not create the account.',
    'ui.shell.giris.onayBekliyor': 'Your account was created. You can sign in after an administrator approves it.',
    'ui.shell.pdf.sunucuUretiliyor': 'Generating PDF on the server…',
    'ui.shell.pdf.indi': 'PDF downloaded.',
    'ui.shell.pdf.sunucuHata': 'The server could not generate the PDF; opened in a new tab — save with Ctrl+P.',
    'ui.shell.hedef.baslik': 'Where should it be saved?',
    'ui.shell.hedef.aciklama': 'A project saved to the server is available to everyone and keeps autosaving. A copy saved to disk stays only with you.',
    'ui.shell.hedef.sunucu': 'New project on server',
    'ui.shell.hedef.disk': 'Download to disk',
    'ui.shell.hedef.iptal': 'Cancel',
    'ui.shell.projeler.baslik': 'Projects on the server',
    'ui.shell.projeler.bos': 'No projects on the server yet. The first one appears here once you save.',
    'ui.shell.projeler.ad': 'Project', 'ui.shell.projeler.dokNo': 'Doc. No',
    'ui.shell.projeler.rev': 'Rev', 'ui.shell.projeler.sahip': 'Owner',
    'ui.shell.projeler.guncelleme': 'Updated', 'ui.shell.projeler.ac': 'Open',
    'ui.shell.projeler.kilitli': '{kim} editing',
    'ui.shell.projeler.kapat': 'Close',
    'ui.shell.antet.addRev': '＋ Add Revision Row',
    'ui.shell.antet.addNote': '＋ Add Note',
    'ui.shell.rev.no': 'No',
    'ui.shell.rev.date': 'Date',
    'ui.shell.rev.bs': 'A/D',
    'ui.shell.rev.tr': 'By',
    'ui.shell.rev.desc': 'Description',

    'ui.shell.asm.no': 'NO',
    'ui.shell.asm.labelDesc': 'LABEL DESCRIPTION',

    'ui.shell.add.connectorHead': 'Connector',
    'ui.shell.add.connector': 'Add Blank Connector (manual)',
    'ui.shell.add.terminalHead': 'Terminal Types',
    'ui.shell.add.nodeHead': 'Points on the Harness',
    'ui.shell.add.componentHead': 'Inline Components',
    'ui.shell.cable.length': 'Cable cut length (mm)',
    'ui.shell.cable.invalidLength': 'Cut length must be a positive number.',
    'ui.shell.add.cableHead': 'Connectorless Cable · {cat}',
    'ui.shell.add.cableItem': '{name}  ·  {n} conductors',
    'ui.shell.toast.connectorAdded': 'Connector added.',
    'ui.shell.toast.terminalAdded': 'Terminal added.',
    'ui.shell.toast.nodeAdded': 'Harness node added.',
    'ui.shell.toast.componentAdded': 'Component added.',
    'ui.shell.toast.cableAdded': '{ref} added: {name} ({n} conductors). Connect the open ends to the desired pins.',

    'ui.shell.confirm.newProject': 'Unsaved changes will be lost. Create a new project?',
    'ui.shell.confirm.discard': 'Unsaved changes will be lost. Continue?',
    'ui.shell.toast.newProject': 'New project created.',
    'ui.shell.toast.downloaded': '.mah download started. Save the file to Desktop or a folder of your choice.',
    'ui.shell.toast.saved': 'Saved: {file}',
    'ui.shell.toast.migrated': 'Project migrated from schema v{from} to v{to}.',
    'ui.shell.file.newer': 'This file was written by {version}. It opened as a separate copy.',
    'ui.shell.file.benchIssues': '{n} workbench records need review. Original records are retained in the file.',
    'ui.shell.file.migrationCounts': '{connectors} connectors · {terminals} terminals · {wires} wires · {groups} bundles · {positions} manual positions',
    'ui.shell.file.migrationFields': 'Fields without a conversion · {fields}',
    'ui.shell.file.conflict': 'You opened version {base}. The server has version {latest}, revision {rev}, dated {date}. Save this work as a separate local .mah copy?',
    'ui.shell.rec.base': 'Base copy',
    'ui.shell.rec.recovered': 'Recovery copy',
    'ui.shell.rec.differences': 'Changes in item counts',
    'ui.shell.rec.compareLatest': 'Compare with latest save',
    'ui.shell.rec.latest': 'Latest file or server record',
    'ui.shell.rec.noLatest': 'The latest saved record was unavailable.',
    'ui.shell.toast.opened': 'Project opened.',
    'ui.shell.toast.readFail': 'File could not be read: {msg}',
    'ui.shell.toast.libMissing': 'The library module could not be loaded.',
    'ui.shell.toast.recentGone': 'File not found, removed from the list: {file}',
    'ui.shell.toast.recentCleared': 'Recent projects list cleared.',
    'ui.shell.recent.browser': 'Not available in browser preview mode: a browser cannot reopen a ' +
      'file path.',
    'ui.shell.recent.empty': 'No project opened yet.',
    'ui.shell.status.formboardOn': 'Formboard sheets will be appended to the PDF — the document ' +
      'will grow because they are full scale.',
    'ui.shell.status.formboardOff': 'Formboard sheets will not be appended to the PDF.',

    "ui.shell.save.copyName": "Name of the new project copy",
    "ui.shell.projeler.sil": "Delete",
    "ui.shell.projeler.silOnay": "Remove “{ad}” from the project list? Users with this project open will no longer be able to save to it.",
    "ui.shell.projeler.silindi": "Project deleted.",
    "ui.shell.rec.empty": "No other recoverable work was found.",
    "ui.shell.rec.later": "Later",
    'ui.shell.value.apply': 'Apply',
    'ui.shell.rec.title': 'Recoverable work found',
    'ui.shell.rec.lead': 'The application does not appear to have been closed properly. The ' +
      'automatic recovery record below was found. It was NOT written to your project file — your ' +
      'file is still as you last saved it.',
    'ui.shell.rec.project': 'Project',
    'ui.shell.rec.savedAt': 'Last auto-save',
    'ui.shell.rec.content': 'Contents',
    'ui.shell.rec.file': 'File',
    'ui.shell.rec.noFile': 'Not saved yet (no file path)',
    'ui.shell.rec.recover': 'Recover',
    'ui.shell.rec.discard': 'Discard (delete)',
    'ui.shell.rec.done': 'Recovered. Your work is not written to a file yet — save it with Ctrl+S.',
    'ui.shell.rec.doneStatus': 'Restored from the automatic recovery record — not saved.',
    'ui.shell.rec.failed': 'The recovery record could not be loaded: {msg}',

    'ui.shell.gate.blockedTitle': 'PDF cannot be generated',
    'ui.shell.gate.warnTitle': 'Before generating the PDF',
    'ui.shell.gate.blockedLead': 'The document is not generated until {n} blocking issues are ' +
      'resolved. This document goes to production; it cannot leave with a critical error or an ' +
      'incomplete title block.',
    'ui.shell.gate.warnLead': 'No blocking issues. The {n} items below do not stop the document, ' +
      'but should be reviewed before release.',
    'ui.shell.gate.blockers': 'Blocking issues — no PDF until they are fixed',
    'ui.shell.gate.warnings': 'Warnings — they do not stop the document',
    'ui.shell.gate.section': '{title} ({n})',
    'ui.shell.gate.fixAntet': 'Fix in title block',
    'ui.shell.gate.goDrc': 'Go to rule check',
    'ui.shell.gate.goAssembly': 'Open assembly drawing',
    'ui.shell.gate.formboard.unavailable': 'The 1:1 production template could not be generated.',
    'ui.shell.gate.formboard.empty': 'There is no harness to draw on a 1:1 template.',
    'ui.shell.gate.formboard.geometry': 'The harness geometry is incomplete for a 1:1 production template.',
    'ui.shell.gate.formboard.pageLimit': 'The 1:1 template requires {required} sheets. The PDF limit is {limit}.',
    'ui.shell.gate.proceed': 'Generate Anyway',
    'ui.shell.pdf.noGate': 'The export check could not be loaded; no PDF was generated.',
    'ui.shell.pdf.noGateStatus': 'No PDF generated — the check module is missing.',
    'ui.shell.pdf.blockedStatus': 'No PDF generated — {n} blocking issues.',
    'ui.shell.pdf.browser': 'Browser preview mode — use Ctrl+P to save as PDF.',
    'ui.shell.pdf.building': 'Generating PDF...',
    'ui.shell.pdf.canceled': 'PDF export canceled.',
    'ui.shell.pdf.doneStatus': 'PDF generated: {path}',
    'ui.shell.pdf.done': 'PDF generated.',

    'ui.shell.toast.deleted': 'Selection deleted.',
    'ui.shell.toast.selected': '{n} items selected.',
    'ui.shell.toast.undone': 'Undone.',
    'ui.shell.toast.redone': 'Redone.',
    'ui.shell.toast.themeDark': 'Dark theme',
    'ui.shell.toast.themeLight': 'Light theme',
    'ui.shell.about.lead': 'Version',
    'ui.shell.about.text': 'Design tool for military wire harnesses: block diagram, assembly ' +
      'drawing, bill of materials and test plan.',
    'ui.shell.help.title': 'Keyboard Shortcuts',
    'ui.shell.help.viewKeys': 'View switches — Block Diagram page only',
    'ui.shell.split.drcBtnTitle': 'See the disconnected harnesses on the Design Rule Check page'
  };

  if (window.HI18n) HI18n.register({ tr: TR, en: EN });

  /* Yer tutucu doldurma — YALNIZCA HI18n yokken kullanılır (HI18n varsa aynı
   * işi o yapar). Karşılığı olmayan yer tutucu olduğu gibi bırakılır: silmek
   * metni sessizce bozar, ham '{n}' ise göze çarpar. */
  function fillLocal(template, vars) {
    if (!vars) return template;
    return String(template).replace(/\{([A-Za-z0-9_]+)\}/g, (m, name) =>
      (Object.prototype.hasOwnProperty.call(vars, name) ? String(vars[name]) : m));
  }

  function t(key, vars) {
    if (window.HI18n && HI18n.t) return HI18n.t(key, vars);
    return fillLocal(Object.prototype.hasOwnProperty.call(TR, key) ? TR[key] : key, vars);
  }

  function uiLang() {
    return (window.HI18n && HI18n.getUiLang) ? HI18n.getUiLang() : 'tr';
  }

  let currentState = HSchema.createEmpty();
  let currentFilePath = null;
  let dirty = false;
  let editRevision = 0;
  let stateEpoch = 0;
  let saveBusy = false;
  let savedBase = null;
  let localSaveTarget = false;
  let activeTab = 'diagram';
  let traceWireId = '';
  let animateTraceOnOpen = false;

  const isElectron = !!(window.harnessAPI);

  /* ---- Otomatik kayıt durumu ----
   * Zaman damgaları yalnızca burada tutulur; "yazılsın mı" kararını
   * HAutosave.planWrite() verir (saf mantık, core/autosave.js).
   *
   * autosaveArmed: kurtarma kaydı OKUNUP kullanıcıya sorulana kadar false
   * kalır. Sebebi bir sıralama tuzağıdır: açılışta loadState(demo) çağrılır,
   * o da clearDirty() çağırır, clearDirty ise kurtarma kaydını siler. Bayrak
   * olmasaydı, uygulama daha kullanıcıya sormadan kurtarılacak işi silerdi. */
  let autosaveArmed = false;
  let autosaveLastEditAt = null;
  let autosaveFirstEditAt = null;
  let autosaveLastWriteAt = null;
  let autosaveBusy = false;
  let autosaveFailed = false;
  let autosaveTimer = null;

  function getState() { return currentState; }

  /* ================= Bildirim ================= */

  function toast(message, kind, ms) {
    const host = document.getElementById('toastHost');
    if (!host) return;
    const el = document.createElement('div');
    el.className = 'toast' + (kind ? ' ' + kind : '');
    el.textContent = message;
    host.appendChild(el);
    setTimeout(() => {
      el.classList.add('out');
      const exit = el.getAnimations?.().find(animation => animation.animationName === 'toastOut');
      if (exit) {
        const remove = () => el.remove();
        exit.finished.then(remove, remove);
      } else {
        el.remove();
      }
    }, ms || 2800);
  }

  /* ================= Durum çubuğu ================= */

  function setStatus(text) {
    const el = document.getElementById('statusText');
    if (el) el.textContent = text;
  }

  function refreshStats() {
    const s = currentState;
    const el = document.getElementById('statsText');
    if (!el) return;
    let totalMm = 0;
    let missing = 0;
    s.wires.forEach((wire) => {
      const mm = HCutLength.routeLengthMm(s, wire);
      if (Number.isFinite(mm) && mm > 0) totalMm += mm;
      else missing++;
    });
    el.textContent = t('ui.shell.stats', {
      conn: s.connectors.length, wire: s.wires.length, term: s.terminals.length,
      node: s.nodes.length, comp: s.components.length,
      mm: (Math.round(totalMm * 10) / 10).toLocaleString(uiLang()),
      missing: missing ? t('ui.shell.stats.partial', { n: missing }) : ''
    });
  }

  function refreshDirtyIndicator() {
    const dot = document.getElementById('dirtyDot');
    const txt = document.getElementById('dirtyText');
    const hasTarget = !!(currentFilePath || sunucuProjeId);
    const readOnly = !!sunucuProjeId && !sunucuYazilabilir;
    if (dot) {
      dot.classList.toggle('dirty', dirty);
      dot.classList.toggle('unsaved', !dirty && (!hasTarget || readOnly));
    }
    const status = saveBusy ? 'saving' : dirty ? 'dirty' : readOnly ? 'readOnly' : hasTarget ? 'saved' : 'never';
    const label = t('ui.shell.dirty.' + status);
    if (txt && txt.textContent !== label) txt.textContent = label;
  }

  /* Kanvas uyarı rozetleri DRC sonucunu önbelleğe alır. Önbellek kendi ucuz
   * imzasıyla da korunuyor; burada her durum değişikliğinde açıkça
   * geçersizleştirilmesi ikinci güvence — imzanın gözden kaçırdığı bir alan
   * düzenlense bile rozetler bayat kalmaz. */
  function invalidateDrcBadges() {
    if (window.HDiagram && HDiagram.invalidateWarnings) HDiagram.invalidateWarnings();
  }

  function markDirty({ layoutOnly = false } = {}) {
    editRevision++;
    if (!layoutOnly) {
      HSchema.syncSealingPlugs(currentState);
      invalidateDrcBadges();
    }
    if (!dirty) autosaveFirstEditAt = Date.now();
    dirty = true;
    touchRecoveryLease();
    /* Otomatik kaydın zamanlaması buradan beslenir. Damga her düzenlemede
     * yenilenir ama YAZMA yapılmaz — yazma kararı zamanlayıcıda verilir
     * (gerekçe: core/autosave.js "NEDEN İKİ ZAMANLAMA BİRDEN"). */
    autosaveLastEditAt = Math.max(Date.now(), (autosaveLastWriteAt || 0) + 1);
    if (isElectron) window.harnessAPI.setDirty(true);
    refreshDirtyIndicator();
    updateAutosavePill();
  }

  function clearDirty() {
    invalidateDrcBadges();
    dirty = false;
    if (isElectron) window.harnessAPI.setDirty(false);
    refreshDirtyIndicator();
    /* KULLANICI GERÇEKTEN KAYDETTİ → KURTARMA KAYDI SİLİNİR.
     * Kalsaydı bir sonraki açılışta "kurtarılacak iş var" denip ARTIK ESKİ
     * olan bir kopya önerilirdi; kullanıcı onu kabul ederse kaydettiği
     * sürümün üstüne eski hâli gelirdi. Yani bayat kurtarma kaydı, koruma
     * değil veri kaybı kaynağıdır.
     * autosaveArmed denetimi açılış sırası içindir (yukarıdaki gerekçe). */
    autosaveLastEditAt = null;
    autosaveFirstEditAt = null;
    autosaveLastWriteAt = null;
    autosaveFailed = false;
    if (autosaveArmed) {
      recoveryClear();
      recoverySourceIds.forEach((id) => recoveryClear(id));
      recoverySourceIds = [];
      updateAutosavePill();
    }
  }

  /* ================= Değişiklik akışı ================= */

  /* Yapısal değişiklik: geçmişe kaydet + aktif sekmeyi yeniden çiz. */
  function onChange(label) {
    if (activeTab === 'diagram') HDiagram.cancelLayoutPreview?.();
    markDirty();
    /* Konektörde seçilmiş kontak BOM'a elle ikinci kez eklenmez.
       Kilitli/manüel satırları mergeAutoRows korur; aynı işlem tek geri aldır. */
    if (!String(label || '').startsWith('bom-')) HDerive.syncBom(currentState);
    HHistory.commit(label || 'duzenle');
    renderActiveTab();
    if (label === 'num-uygula' && activeTab === 'diagram' && HDiagram.getSelection()?.type === 'connector')
      HDiagram.animateConnectedPins?.(HDiagram.getSelection().id);
    refreshStats();
  }

  /* Alan düzenlemesi: geçmişe kaydet ama tam yeniden çizim yapma. */
  function onEdit(label, group) {
    if (activeTab === 'diagram') HDiagram.cancelLayoutPreview?.();
    markDirty();
    if (!String(label || '').startsWith('bom-')) HDerive.syncBom(currentState);
    HHistory.commit(label || 'alan', { group });
    refreshStats();
  }

  function commitBenchRecord(label) {
    markDirty({ layoutOnly: true });
    HHistory.commit(label || 'tezgah-kaydi');
    refreshStats();
  }

  /* Araç çubuğundaki düğmeler ve Düzen menüsündeki satırlar aynı durumu
   * gösterir: menüde tıklanabilir görünen ama hiçbir şey yapmayan bir "Geri
   * Al" satırı, kullanıcıya komutun bozuk olduğunu düşündürür. */
  function refreshHistoryButtons(st) {
    [['btnUndo', st.canUndo], ['mnUndo', st.canUndo],
      ['btnRedo', st.canRedo], ['mnRedo', st.canRedo]].forEach(([id, on]) => {
      const el = document.getElementById(id);
      if (el) el.disabled = !on;
    });
  }

  /* ================= Sayfalar =================
   *
   * Sekme çubuğu (#tabbar) kaldırıldı, yerine menü çubuğundaki tek bir açılır
   * "sayfa" menüsü geçti (index.html #ddPage). Gerekçesi orada; burada o
   * kararın BEDELİ karşılanıyor.
   *
   * Sekme çubuğunun tek gerçek üstünlüğü, hangi sayfada olunduğunu SÜREKLİ
   * göstermesiydi. Açılır menü kapalıyken hiçbir şey göstermez — bu yüzden
   * menünün düğmesi etkin sayfanın adını ve simgesini taşır
   * (updatePageButton). İkinci bedeli — tek tık yerine iki tık — Alt+1…0
   * kısayolları karşılıyor (initShortcuts).
   *
   * Kısayol numaraları MENÜNÜN KENDİ SIRASINDAN türetilir; ikinci bir sayfa
   * listesi tutulmaz. İki liste olsaydı, index.html'e eklenen yeni bir sayfa
   * buradaki listeye eklenmeyi unuttuğunda sessizce kısayolsuz kalırdı. */

  const PAGE_DIGITS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '0'];
  let pageByDigit = {};

  function pageItems() {
    return Array.from(document.querySelectorAll('#ddPageMenu .dropdown-item[data-tab]'));
  }

  /* Menü düğmesi = "buradasınız" göstergesi. Simge, ad ve varsa BETA rozeti
   * menüdeki satırın kendisinden kopyalanır; ikinci bir ad/simge tablosu
   * tutmak, sayfa adı değiştiğinde düğmeyi bayat bırakırdı. */
  function updatePageButton() {
    const btn = document.getElementById('btnPageMenu');
    const item = currentPageEntry();
    if (!btn || !item) return;
    const nameEl = item.querySelector('.pg-name');
    const name = nameEl ? nameEl.textContent : activeTab;
    const icon = (window.HIcons && item.dataset.icon && HIcons.has(item.dataset.icon))
      ? HIcons.svg(item.dataset.icon) : '';
    const beta = item.querySelector('.beta-badge') ? '<span class="beta-badge">BETA</span>' : '';
    btn.innerHTML = icon + '<span class="pg-name">' + escHtml(name) + '</span>' + beta +
      '<span class="pg-caret" aria-hidden="true">▾</span>';
    btn.title = t('ui.shell.page.btnTitle', { name: name });
  }

  const NAV_GROUPS = ['diagram', 'assembly', 'production', 'control'];
  const lastGroupPage = new Map();
  let navigationAction = '';

  function pageEntries() {
    return Array.from(document.querySelectorAll('#ddPageMenu .dropdown-item:is([data-tab], [data-page-action])'));
  }

  function openNavigationEntry(item) {
    if (item.dataset.pageAction === 'cut') {
      HApp.openCutList();
    } else {
      switchTab(item.dataset.tab);
    }
  }

  function markCutNavigation() {
    if (activeTab !== 'bom') return;
    navigationAction = 'cut';
    updatePageButton();
    updatePageStrip();
  }

  function currentPageEntry() {
    const items = pageEntries();
    return (navigationAction && items.find((item) => item.dataset.pageAction === navigationAction)) ||
      items.find((item) => item.dataset.tab === activeTab);
  }

  function updatePageStrip() {
    const strip = document.querySelector('.project-page-strip');
    const groups = document.querySelector('.project-page-groups');
    const current = currentPageEntry();
    if (!strip || !groups || !current) return;
    const activeGroup = current.dataset.pageGroup;
    for (const button of groups.children) {
      if (!button.dataset.pageGroup) continue;
      const group = button.dataset.pageGroup;
      const active = group === activeGroup;
      button.textContent = t('ui.shell.nav.group.' + group);
      button.setAttribute('aria-pressed', String(active));
    }
    const entries = pageEntries();
    for (const item of entries) {
      const selected = item === current;
      item.classList.toggle('page-active', selected);
      if (selected) item.setAttribute('aria-current', 'page');
      else item.removeAttribute('aria-current');
    }
    for (const button of strip.children) {
      const entry = button.dataset.pageAction
        ? entries.find((item) => item.dataset.pageAction === button.dataset.pageAction)
        : entries.find((item) => item.dataset.tab === button.dataset.page);
      if (!entry) continue;
      button.hidden = entry.dataset.pageGroup !== activeGroup;
      button.querySelector('.pg-name').textContent = entry.querySelector('.pg-name').textContent;
      if (entry === current) button.setAttribute('aria-current', 'page');
      else button.removeAttribute('aria-current');
    }
    window.HMotion?.activate(groups, groups.querySelector('button[aria-pressed="true"]'));
    window.HMotion?.activate(strip, strip.querySelector('button[aria-current="page"]'));
  }

  function initPageStrip() {
    const strip = document.querySelector('.project-page-strip');
    const groups = document.querySelector('.project-page-groups');
    if (!strip || !groups) return;
    const items = pageEntries();
    const defaults = { diagram: 'diagram', assembly: 'assembly', production: 'bom', control: 'drc' };
    for (const group of NAV_GROUPS) {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'project-page-group';
      button.dataset.pageGroup = group;
      button.addEventListener('click', () => {
        const active = currentPageEntry();
        if (active?.dataset.pageGroup === group) return;
        const tab = lastGroupPage.get(group) || defaults[group];
        switchTab(tab);
      });
      groups.appendChild(button);
    }
    items.forEach((item) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'project-page';
      if (item.dataset.pageAction) button.dataset.pageAction = item.dataset.pageAction;
      else {
        const i = pageItems().indexOf(item);
        button.dataset.page = item.dataset.tab;
        button.setAttribute('aria-controls', 'tab-' + item.dataset.tab);
        if (PAGE_DIGITS[i]) button.setAttribute('aria-keyshortcuts', 'Alt+' + PAGE_DIGITS[i]);
      }
      if (window.HIcons) HIcons.prepend(button, item.dataset.icon);
      button.appendChild(item.querySelector('.pg-name').cloneNode(true));
      const beta = item.querySelector('.beta-badge');
      if (beta) button.appendChild(beta.cloneNode(true));
      button.addEventListener('click', () => openNavigationEntry(item));
      strip.appendChild(button);
    });
    [groups, strip].forEach((row) => row.addEventListener('keydown', (event) => {
      const buttons = [...row.children].filter((button) => button.tagName === 'BUTTON' && !button.hidden);
      const index = buttons.indexOf(event.target);
      if (index === -1 || event.altKey || event.ctrlKey || event.metaKey) return;
      const direction = event.key === 'ArrowRight' ? 1 : event.key === 'ArrowLeft' ? -1 : 0;
      const next = direction ? buttons[(index + direction + buttons.length) % buttons.length] :
        event.key === 'Home' ? buttons[0] : event.key === 'End' ? buttons.at(-1) : null;
      if (!next) return;
      event.preventDefault();
      next.focus();
    }));
    updatePageStrip();
  }

  function initPageMenu() {
    pageByDigit = {};
    pageItems().forEach((el, i) => {
      const digit = PAGE_DIGITS[i];
      el.addEventListener('click', () => switchTab(el.dataset.tab));
      /* Onuncudan sonraki sayfa kısayolsuz kalır — var olan bir kısayolu
         sessizce başka sayfaya taşımaktansa kısayolsuz sayfa yeğdir. */
      if (!digit) return;
      pageByDigit[digit] = el.dataset.tab;
      const k = document.createElement('span');
      k.className = 'dd-key';
      k.textContent = 'Alt+' + digit;
      el.appendChild(k);
    });
    /* Açılış durumu: switchTab henüz çağrılmadı, ama menü daha ilk saniyede
       doğru sayfayı göstermeli. */
    pageItems().forEach((b) => b.classList.toggle('page-active', b.dataset.tab === activeTab));
    pageEntries().filter((item) => item.dataset.pageAction)
      .forEach((item) => item.addEventListener('click', () => openNavigationEntry(item)));
    initPageStrip();
    updatePageButton();
  }

  /* Sayfa değiştirmenin TEK giriş noktası. Dışarıdan da çağrılıyor
   * (HApp.switchTab → ui/drc.js "Şemada göster", ui/diffui.js, dışa aktarma
   * kapısının odak hedefleri); bu yüzden menüye özgü hiçbir şey burada
   * varsayılmaz, menü de yalnızca bu işlevi çağırır. */
  function switchTab(tabName) {
    if (!document.getElementById('tab-' + tabName)) return;
    if (tabName !== activeTab && activeTab === 'diagram') HDiagram.cancelLayoutPreview?.();
    if (tabName !== activeTab && activeTab === 'assembly') {
      window.HAssemblyView?.cancel?.(document.getElementById('assemblyPanel'));
      window.HConnectionTraceView?.stop();
    }
    const previousTab = activeTab;
    activeTab = tabName;
    navigationAction = '';
    const group = pageItems().find((item) => item.dataset.tab === activeTab)?.dataset.pageGroup;
    if (group) lastGroupPage.set(group, activeTab);
    pageItems().forEach((b) => {
      const on = b.dataset.tab === tabName;
      b.classList.toggle('page-active', on);
      if (on) b.setAttribute('aria-current', 'page');
      else b.removeAttribute('aria-current');
    });
    document.querySelectorAll('.tab-panel').forEach((p) => p.classList.toggle('active', p.id === 'tab-' + tabName));
    updatePageButton();
    updatePageStrip();
    renderActiveTab();
    if (previousTab !== tabName && tabName === 'assembly') {
      const picked = HDiagram.getSelection();
      const ref = picked && picked.type !== 'wire' ? HSchema.findEntity(currentState, picked.type, picked.id)?.refDes : null;
      if (ref) {
        const marks = document.querySelectorAll('#assemblyPanel svg [data-ref], #assemblyPanel svg [data-assembly-ref]');
        [...marks].filter(node => (node.dataset.ref || node.dataset.assemblyRef) === ref).slice(0, 4)
          .forEach(node => window.HMotion?.focus(node));
      }
    }
    if (previousTab !== tabName && tabName === 'diagram' && previousTab === 'assembly' && assemblyFocusRef) {
      const selected = HSchema.placedEntities(currentState).find(({obj}) => obj.refDes === assemblyFocusRef);
      if (selected) HDiagram.focusEntity({ type: selected.kind, id: selected.obj.id }, { attention: true });
    }
  }

  function openConnectionTrace(wireId, animate = true) {
    if (!HSchema.findWire(currentState, wireId)) return;
    const branches = assemblyBranches(uiLang());
    if (branches.length && assemblyScreen.large) assemblyScreen.scope = branches.find((branch) => branch.wireIds.includes(wireId))?.key || '';
    traceWireId = wireId;
    animateTraceOnOpen = animate;
    if (!animate) renderedAssembly = null;
    switchTab('assembly');
    document.querySelector('#assemblyPanel .connection-trace__select')?.focus();
  }

  function openWireJourney(wireId) {
    window.HWireJourney?.open({
      getState,
      showStage(stage, wire, item) {
        if (stage === 'diagram') {
          switchTab('diagram');
          HDiagram.focusEntity({ type: 'wire', id: wire.id }, { attention: true });
        } else if (stage === 'route') openConnectionTrace(wire.id, false);
        else if (stage === 'face') {
          switchTab('faces');
          const end = [wire.endA, wire.endB].find(value => value?.kind === 'connector');
          const selector = document.getElementById('facesPanel');
          const card = end && [...(selector?.querySelectorAll('[data-face-layout-edit]') || [])]
            .find(node => node.dataset.faceLayoutEdit === String(end.refId))?.closest('.face-card');
          card?.scrollIntoView({ block: 'nearest' });
          window.HMotion?.focus(card);
        } else {
          switchTab('bench');
          if (item) window.HBenchUi?.openTask?.(item.run.id, item.task.id);
        }
      }
    }, currentState, wireId);
  }

  function openBomSection(id) {
    switchTab('bom');
    if (id === 'bomCutList') markCutNavigation();
    const section = document.getElementById(id);
    if (section) {
      section.focus({ preventScroll: true });
      section.scrollIntoView({ block: 'start' });
    }
  }

  function doAutoLayout() {
    if (activeTab === 'assembly') {
      document.querySelector('#assemblyPanel [data-assembly-action="auto-layout"]')?.click();
    } else if (HDiagram.previewAutoArrange) HDiagram.previewAutoArrange();
    else HDiagram.autoArrange();
  }

  function commitAssemblyLayout(label) {
    markDirty({ layoutOnly: true });
    HHistory.commit(label);
    renderAssembly();
    return true;
  }

  function commitAssemblyMeasurement(label) {
    markDirty({ layoutOnly: true });
    invalidateDrcBadges();
    HHistory.commit(label);
    renderAssembly();
    refreshStats();
    return true;
  }

  let assemblyScreen = { epoch: -1, scope: '', index: [], revision: -1 };
  let assemblyFocusRef = null;
  let renderedAssembly;

  function assemblyBranches(lang) {
    if (assemblyScreen.epoch !== stateEpoch || assemblyScreen.state !== currentState) {
      const scope = assemblyScreen.epoch === stateEpoch ? assemblyScreen.scope : '';
      assemblyScreen = { epoch: stateEpoch, state: currentState, scope, index: [], revision: -1 };
    }
    if (assemblyScreen.revision === editRevision && assemblyScreen.lang === lang) return assemblyScreen.index;
    const large = currentState.wires.length >= 64 || currentState.segments.length >= 64;
    const index = HAssembly.branchDetails(currentState, lang);
    Object.assign(assemblyScreen, { index, revision: editRevision, lang, large });
    if (assemblyScreen.scope !== '*' && !index.some((branch) => branch.key === assemblyScreen.scope)) {
      assemblyScreen.scope = '';
    }
    return index;
  }

  function renderAssembly() {
    const boxEl = document.getElementById('assemblyPanel');
    if (!boxEl) return;
    const lang = uiLang();
    const branches = assemblyBranches(lang);
    const scope = branches.length ? assemblyScreen.scope : '';
    const stamp = [currentState, stateEpoch, editRevision, lang, scope];
    if (!animateTraceOnOpen && renderedAssembly?.every((value, i) => value === stamp[i])) return;
    const branch = branches.find((entry) => entry.key === scope);
    const wireIds = branch && new Set(branch.wireIds);
    const drawingState = wireIds ? {
      ...currentState,
      wires: currentState.wires.filter((wire) => wireIds.has(wire.id)),
      wireGroups: (currentState.wireGroups || []).filter((group) =>
        group?.wireIds?.length && group.wireIds.every((id) => wireIds.has(id)))
    } : currentState;
    const compact = !!assemblyScreen.large && !!branches.length && !scope;
    const res = HAssembly.build(drawingState, { lang, trace: true, editable: !branch, compact });
    const drawing = HSchema.assemblyOptions(currentState);

    let warn = '';
    (res.warnings || []).forEach((w) => {
      warn += '<div class="warn-banner"><span>⚠</span><span>' + escHtml(w) + '</span></div>';
    });

    const attr = (value) => escHtml(value).replace(/"/g, '&quot;');
    let labelRows = compact ? '' : res.labels.map((l) =>
      '<tr data-assembly-ref="' + attr(l.refDes || '') + '"><td class="assembly-part-number">' +
      '<button type="button" class="assembly-part-btn" aria-label="' + attr(l.text) + '">' + l.no + '</button></td><td>' + escHtml(l.text) + '</td></tr>').join('');
    if (!labelRows) labelRows = '<tr><td colspan="2" class="empty-note">—</td></tr>';

    boxEl.innerHTML = '<style>' + HAssembly.CSS + '</style>' +
      '<div class="assembly-toolbar" role="group"></div>' +
      '<div class="assembly-viewport"><div class="print-surface assembly-sheet">' + res.svg + '</div></div>' +
      '<div class="assembly-hint"></div>' + warn +
      '<div class="assembly-production-links" role="group" aria-label="' + attr(t('ui.shell.asm.production')) + '">' +
      '  <button type="button" class="tbtn" data-production="cut">' + escHtml(t('ui.shell.asm.cutList')) + '</button>' +
      '  <button type="button" class="tbtn" data-production="mass">' + escHtml(t('ui.shell.asm.mass')) + '</button>' +
      '  <button type="button" class="tbtn" data-production="formboard">' + escHtml(t('ui.shell.asm.formboard')) + '</button>' +
      '</div>' +
      (compact ? '' : '<div class="drawing-side">' +
      '  <div class="drawing-col"><table class="data-table"><thead><tr><th style="width:38px">' +
      escHtml(t('ui.shell.asm.no')) + '</th><th>' + escHtml(t('ui.shell.asm.labelDesc')) +
      '</th></tr></thead><tbody>' + labelRows + '</tbody></table></div>' +
      '  <div class="drawing-col narrow print-surface drawing-wrap">' + HAssembly.buildCoveringGuide(drawingState, { lang }) + '</div>' +
      '</div>');
    if (window.HAssemblyView) {
      HAssemblyView.init(boxEl, {
        projectKey: stateEpoch + ':' + scope,
        diagramBounds: res.diagramBounds,
        overview: compact,
        rootKey: res.startKey,
        focusRef: assemblyFocusRef,
        onFocusRef(ref) { assemblyFocusRef = ref; },
        formboardPreview: () => window.HFormboard?.build(drawingState, { lang, maxSheets: 12 }),
        sections: () => HAssembly.sectionRoutes?.(drawingState, lang),
        layout: branch ? null : {
          manual: Object.keys(HSchema.assemblyPositions(currentState)).length > 0,
          locked: HAssembly.layoutLocks?.(currentState),
          setLock(key, point, locked) {
            return HAssembly.setLayoutLock?.(currentState, key, point, locked) &&
              commitAssemblyLayout('montaj-konum-kilidi');
          },
          plan(keys, strategy) {
            return HAssembly.layoutPlan?.(currentState, keys, strategy, { lang, editable: true, compact });
          },
          commitPlan(plan) {
            return HAssembly.commitLayoutPlan?.(currentState, plan) &&
              commitAssemblyLayout('montaj-otomatik-yerlesim');
          },
          advanced: {
            rootKey: drawing.startKey,
            effectiveRootKey: res.startKey,
            strategy: drawing.strategy,
            directions: drawing.directions,
            routes: drawing.routes,
            routeOptions: res.routeOptions,
            previewRoot(key) {
              const staged = { ...currentState };
              return HSchema.setAssemblyStart(staged, key)
                ? HAssembly.build(staged, { lang, editable: true, compact }).svg : '';
            },
            previewDirection(key, direction) {
              const staged = { ...currentState };
              return HSchema.setAssemblyDirection(staged, key, direction)
                ? HAssembly.build(staged, { lang, editable: true, compact }).svg : '';
            },
            setRoot(key) {
              return HSchema.setAssemblyStart(currentState, key) &&
                commitAssemblyLayout('montaj-baslangic');
            },
            setStrategy(strategy) {
              return HSchema.setAssemblyStrategy(currentState, strategy) &&
                commitAssemblyLayout('montaj-duzen-tipi');
            },
            setDirection(key, direction) {
              return HSchema.setAssemblyDirection(currentState, key, direction) &&
                commitAssemblyLayout('montaj-konektor-yonu');
            },
            setRoute(key, corridor) {
              return HSchema.setAssemblyRoute(currentState, key, corridor) &&
                commitAssemblyLayout('montaj-kablo-koridoru');
            }
          },
          preview(key, point) {
            const previewState = { ...currentState };
            if (!HSchema.setAssemblyPosition(previewState, key, point)) return '';
            return HAssembly.build(previewState, { lang, editable: true, compact }).svg;
          },
          move(key, point) {
            return HSchema.setAssemblyPosition(currentState, key, point) &&
              commitAssemblyLayout('montaj-konum');
          },
          reset() {
            return HSchema.resetAssemblyPositions(currentState) &&
              commitAssemblyLayout('montaj-otomatik-yerlesim');
          }
        }
      });
    }
    appendPartDetails(boxEl.querySelector('.assembly-toolbar'), 'assembly');
    if (branches.length && (assemblyScreen.large || res.multipleRoutes || scope)) {
      const toolbar = boxEl.querySelector('.assembly-toolbar');
      const field = document.createElement('label');
      field.className = 'assembly-scope';
      const select = document.createElement('select');
      select.dataset.assemblyScope = '';
      const add = (value, title) => {
        const option = document.createElement('option');
        option.value = value;
        option.textContent = title;
        select.appendChild(option);
      };
      add('', assemblyScreen.large ? t('ui.shell.asm.overview') : t('ui.shell.asm.fullDrawing'));
      add('*', t('ui.shell.asm.fullDrawing'));
      for (const detail of branches) add(detail.key, t('ui.shell.asm.branch') + ' · ' + detail.label +
        (detail.wireIds.length > 1 ? ' (' + detail.wireIds.length + ')' : ''));
      select.value = scope;
      select.addEventListener('change', () => {
        assemblyScreen.scope = select.value;
        if (traceWireId && !branches.find((entry) => entry.key === select.value)?.wireIds.includes(traceWireId) &&
            select.value && select.value !== '*') traceWireId = '';
        renderAssembly();
        boxEl.querySelector('[data-assembly-scope]')?.focus({ preventScroll: true });
      });
      field.append(t('ui.shell.asm.scope'), select);
      toolbar.prepend(field);
      if (branch) boxEl.querySelector('.assembly-hint').textContent = t('ui.shell.asm.branchHint');
    }
    boxEl.querySelector('[data-production="cut"]').onclick = () => HApp.openCutList();
    boxEl.querySelector('[data-production="mass"]').onclick = () => openBomSection('bomMass');
    boxEl.querySelector('[data-production="formboard"]').onclick = () => {
      openAntet();
      document.getElementById('metaIncludeFormboard')?.focus();
    };
    if (traceWireId && !HSchema.findWire(currentState, traceWireId)) traceWireId = '';
    if (window.HConnectionTraceView) {
      HConnectionTraceView.mount(boxEl, {
        state: drawingState, wireId: traceWireId, lang, animateOnOpen: animateTraceOnOpen,
        onWireChange: (id) => { traceWireId = id; }
      });
    }
    if (window.HAssemblyImpactView && window.HAssemblyImpact) {
      const measuredState = currentState;
      HAssemblyImpactView.mount(boxEl, {
        state: measuredState, lang, projectKey: stateEpoch + ':' + scope,
        onApply(preview) {
          const result = HAssemblyImpact.apply(currentState, preview);
          if (result.ok && result.changed) {
            HDerive.refreshMeasuredBomRows?.(currentState);
            commitAssemblyMeasurement('montaj-fiziksel-degisiklik');
          }
          return result;
        },
        onPrepare(keys) {
          if (measuredState !== currentState || !Array.isArray(keys)) return 0;
          const requested = new Set(keys);
          const valid = { ...measuredState, wires: measuredState.wires.filter(wire => HSchema.wireRouteValid(measuredState, wire)) };
          const missing = HSchema.segmentCandidates(valid).filter(candidate =>
            requested.has(candidate.key) && !candidate.segment &&
            !HSchema.findSegmentBetween(measuredState, candidate.fromRef, candidate.toRef));
          for (const candidate of missing) {
            HSchema.addSegment(measuredState, { fromRef: candidate.fromRef, toRef: candidate.toRef });
          }
          if (missing.length) commitAssemblyMeasurement('montaj-segmentleri-olustur');
          return missing.length;
        }
      });
    }
    animateTraceOnOpen = false;
    renderedAssembly = stamp;
  }

  function renderWiring() {
    const boxEl = document.getElementById('wiringPanel');
    if (!boxEl) return;
    boxEl.innerHTML = '<style>' + HWireDrawing.CSS + '</style>' +
      '<div class="print-surface drawing-wrap">' + HWireDrawing.buildSvg(currentState, { lang: uiLang() }) + '</div>';
  }

  /* Blok şema üstündeki kopuk demet şeridi.
   *
   * Kural: blok şemadaki tüm kablajlar tek bir demet oluşturmalıdır. Denetimin
   * kendisi HDrc'de (harness-split kuralı), özeti HDrcUi.splitSummary()'de.
   * Şerit yalnızca proje kopuksa görünür ve engelleyici değildir — henüz ana
   * demete bağlanmamış hazır kablaj takımı da bu şeridi gösterir. */
  function refreshSplitAlert() {
    const box = document.getElementById('diagramAlert');
    if (!box) return;
    const sum = (window.HDrcUi && HDrcUi.splitSummary) ? HDrcUi.splitSummary(currentState) : null;
    if (!sum || !sum.split || sum.intentional) { box.style.display = 'none'; box.innerHTML = ''; return; }

    box.innerHTML = '';
    const banner = document.createElement('div');
    banner.className = 'warn-banner';
    const icon = document.createElement('span');
    icon.textContent = '⚠';
    const text = document.createElement('span');
    text.style.flex = '1';
    text.innerHTML = '<b>' + escHtml(sum.title) + '</b><br />' + escHtml(sum.text) +
      (sum.advice ? '<br />' + escHtml(sum.advice) : '');
    const btn = document.createElement('button');
    btn.className = 'tbtn';
    btn.textContent = t('ui.shell.page.drc');
    btn.title = t('ui.shell.split.drcBtnTitle');
    btn.addEventListener('click', () => switchTab('drc'));
    banner.appendChild(icon);
    banner.appendChild(text);
    banner.appendChild(btn);
    box.appendChild(banner);
    box.style.display = '';
  }

  function renderActiveTab() {
    refreshSplitAlert();
    if (activeTab === 'diagram') { HDiagram.render(); HDiagram.onShown(); }
    else if (activeTab === 'assembly') renderAssembly();
    else if (activeTab === 'wiring') renderWiring();
    else if (activeTab === 'faces') {
      HFaces.render();
      appendPartDetails(document.querySelector('#tab-faces .toolbar'), 'faces');
    }
    else if (activeTab === 'crimp') HCrimp.render();
    else if (activeTab === 'drc') HDrcUi.render();
    else if (activeTab === 'notes') HNotes.render();
    else if (activeTab === 'bom') HBom.render();
    else if (activeTab === 'testplan') HTestPlan.render();
    else if (activeTab === 'cirris') HCirrisUi.render();
    else if (activeTab === 'bench') window.HBenchUi?.render();
  }

  function appendPartDetails(toolbar, category) {
    if (!toolbar || !window.HPartDetailMotion) return;
    const lang = uiLang();
    const current = toolbar.querySelector('[data-part-details]');
    if (current?.dataset.partDetails === lang) return;
    const button = HPartDetailMotion.button({ windowState: getState, commit: onChange, category, lang });
    if (!button) return;
    button.dataset.partDetails = lang;
    if (current) current.replaceWith(button);
    else toolbar.appendChild(button);
  }

  function renderAll() {
    refreshSplitAlert();
    HDiagram.render();
    if (activeTab === 'assembly') renderAssembly();
    renderWiring();
    HFaces.render();
    HCrimp.render();
    HDrcUi.render();
    HNotes.render();
    HBom.render();
    HTestPlan.render();
    HCirrisUi.render();
    if (activeTab === 'bench') window.HBenchUi?.render();
    refreshStats();
  }

  function escHtml(v) {
    return String(v == null ? '' : v).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  }

  /* ================= Antet alanları ================= */

  const META_FIELD_MAP = {
    projectName: ['metaProjectName'],
    drawingNumber: ['metaDrawingNumber', 'metaDrawingNumber2'],
    revision: ['metaRevision', 'metaRevision2'],
    date: ['metaDate', 'metaDate2'],
    description: ['metaDescription'],
    partNumber: ['metaPartNumber'],
    ehsimPartNumber: ['metaEhsimPartNumber'],
    platform: ['metaPlatform'],
    cageCode: ['metaCageCode'],
    classification: ['metaClassification'],
    lengthTolerance: ['metaLengthTolerance'],
    drawnBy: ['metaDrawnBy'],
    designerName: ['metaDesignerName'],
    groupLeader: ['metaGroupLeader'],
    configuration: ['metaConfiguration'],
    quality: ['metaQuality'],
    projectManager: ['metaProjectManager']
  };

  /* Onay kutusu META_FIELD_MAP'e girmez: o harita `.value` okuyan metin
   * kutuları içindir, onay kutusunda `.checked` okunur. */
  function bindFormboardToggle() {
    const box = document.getElementById('metaIncludeFormboard');
    if (!box) return;
    box.addEventListener('change', () => {
      currentState.meta.includeFormboard = !!box.checked;
      onEdit('antet');
      setStatus(t(box.checked ? 'ui.shell.status.formboardOn' : 'ui.shell.status.formboardOff'));
    });
  }

  function bindMetaFields() {
    bindFormboardToggle();
    Object.keys(META_FIELD_MAP).forEach((key) => {
      META_FIELD_MAP[key].forEach((elId) => {
        const input = document.getElementById(elId);
        if (!input) return;
        input.addEventListener('input', () => {
          currentState.meta[key] = input.value;
          META_FIELD_MAP[key].forEach((otherId) => {
            if (otherId !== elId) {
              const other = document.getElementById(otherId);
              if (other) other.value = input.value;
            }
          });
          onEdit('antet', 'antet:' + elId);
        });
        input.addEventListener('blur', () => HHistory.breakGroup());
      });
    });
  }

  function refreshMetaFields() {
    Object.keys(META_FIELD_MAP).forEach((key) => {
      META_FIELD_MAP[key].forEach((elId) => {
        const input = document.getElementById(elId);
        if (input) input.value = currentState.meta[key] || '';
      });
    });
    const fb = document.getElementById('metaIncludeFormboard');
    if (fb) fb.checked = !!currentState.meta.includeFormboard;
    /* Belge dili de bir antet alanıdır ve PROJEDEN gelir: proje değişince
     * (aç / yeni / kurtar / geri al) seçici de tazelenmeli, yoksa ekranda
     * önceki projenin dili durur. */
    refreshDocLangSelect();
  }

  function renderRevisionEditor() {
    const boxEl = document.getElementById('revisionEditor');
    boxEl.innerHTML = '';
    const table = document.createElement('table');
    table.className = 'mini-table';
    const head = document.createElement('tr');
    /* Son sütun BOŞTUR (silme düğmesi): başlığı olmayan bir sütuna çeviri
     * anahtarı uydurmak, sözlüğe hiçbir yerde görünmeyen bir satır eklerdi. */
    [t('ui.shell.rev.no'), t('ui.shell.rev.date'), t('ui.shell.rev.bs'),
      t('ui.shell.rev.tr'), t('ui.shell.rev.desc'), ''].forEach((label) => {
      const th = document.createElement('th'); th.textContent = label; head.appendChild(th);
    });
    table.appendChild(head);

    currentState.revisionHistory.forEach((r) => {
      const tr = document.createElement('tr');
      [['no', 'text'], ['date', 'date'], ['bs', 'text'], ['tr', 'text'], ['description', 'text']].forEach(([key, type]) => {
        const td = document.createElement('td');
        const inp = document.createElement('input');
        inp.type = type; inp.value = r[key] || '';
        inp.addEventListener('input', () => { r[key] = inp.value; onEdit('revizyon', 'revizyon:' + r.id + ':' + key); });
        inp.addEventListener('blur', () => HHistory.breakGroup());
        td.appendChild(inp); tr.appendChild(td);
      });
      const tdDel = document.createElement('td');
      const del = document.createElement('button');
      del.className = 'row-del-btn'; del.textContent = '✕';
      del.addEventListener('click', () => {
        currentState.revisionHistory = currentState.revisionHistory.filter((x) => x.id !== r.id);
        onEdit('revizyon-sil'); renderRevisionEditor();
      });
      tdDel.appendChild(del); tr.appendChild(tdDel);
      table.appendChild(tr);
    });
    boxEl.appendChild(table);
  }

  /* Antet penceresini açar. ÜÇ yerden çağrılıyor (üst çubuk düğmesi, Dosya
   * menüsü, PDF kapısındaki "Antette düzelt"); açma sırası — pencereyi göster,
   * sonra düzenleyicileri tazele — üç yerde de aynı olmak zorunda, o yüzden
   * tek işlevde toplandı. */
  function openAntet() {
    const overlay = document.getElementById('antetModalOverlay');
    if (!overlay) return;
    overlay.style.display = 'flex';
    refreshDocLangSelect();
    renderRevisionEditor();
    renderMfgNotesEditor();
  }

  function renderMfgNotesEditor() {
    const boxEl = document.getElementById('mfgNotesEditor');
    boxEl.innerHTML = '';
    currentState.manufacturingNotes.forEach((note, idx) => {
      const row = document.createElement('div');
      row.className = 'note-row';
      const num = document.createElement('span');
      num.className = 'note-num'; num.textContent = idx + 1;
      const inp = document.createElement('input');
      inp.type = 'text'; inp.value = note;
      inp.addEventListener('input', () => { currentState.manufacturingNotes[idx] = inp.value; onEdit('imalat-not', 'imalat-not:' + idx); });
      inp.addEventListener('blur', () => HHistory.breakGroup());
      const del = document.createElement('button');
      del.className = 'row-del-btn'; del.textContent = '✕';
      del.addEventListener('click', () => {
        currentState.manufacturingNotes.splice(idx, 1);
        onEdit('not-sil'); renderMfgNotesEditor();
      });
      row.appendChild(num); row.appendChild(inp); row.appendChild(del);
      boxEl.appendChild(row);
    });
  }

  /* ================= Kütüphane =================
   *
   * Kütüphane penceresinin TAMAMI ui/library.js'e taşındı (sekmeler, arama,
   * detay, kategori başına form). app.js burada yalnızca pencereyi AÇAR —
   * kabuk dosyasının işi budur. Sembol önizlemesi burada kaldı çünkü onu
   * kullanan asıl yer aşağıdaki "Ekle" menüsüdür. */

  function libSymbolPreview(symbolType) {
    const m = HSymbols.symbolMeta(symbolType);
    const pad = 6;
    const w = m.len + pad * 2, hh = m.h + pad * 2;
    return '<svg viewBox="' + (-m.len - pad) + ' ' + (-hh / 2) + ' ' + w + ' ' + hh + '" class="lib-sym">' + m.svg + '</svg>';
  }

  function openLibrary(tabId, focusId) {
    if (!window.HLibraryUi) { toast(t('ui.shell.toast.libMissing'), 'error'); return; }
    HLibraryUi.open(tabId, focusId);
  }

  /* ================= Ekleme menüleri ================= */

  function buildDropdown(menuId, items, onPick) {
    const menu = document.getElementById(menuId);
    if (!menu) return;
    menu.innerHTML = '';
    items.forEach((it) => {
      if (it.head) { menu.appendChild(Object.assign(document.createElement('div'), { className: 'dropdown-head', textContent: it.head })); return; }
      if (it.sep) { menu.appendChild(Object.assign(document.createElement('div'), { className: 'dropdown-sep' })); return; }
      const b = document.createElement('button');
      b.className = 'dropdown-item';
      b.type = 'button';
      b.innerHTML = (it.symbol ? '<span class="di-sym">' + libSymbolPreview(it.symbol) + '</span>' : '') +
        '<span>' + escHtml(it.tr) + '</span>';
      b.addEventListener('click', () => {
        menu.parentElement.classList.remove('open');
        onPick(it.id);
      });
      menu.appendChild(b);
    });
  }

  function closeAllDropdowns() {
    document.querySelectorAll('.dropdown.open').forEach((d) => d.classList.remove('open'));
    document.querySelectorAll('.dropdown-item.mb-active').forEach((i) => i.classList.remove('mb-active'));
  }

  /* YALNIZCA menü çubuğunu kapatır. Ayrımın nedeni: menü çubuğundaki bir
   * komut alt bardaki Görünüm panelini AÇABİLİR ("Görünüm Anahtarları…").
   * Komut satırı hepsini kapatsaydı, az önce açılan paneli de kapatırdı —
   * düğme hiçbir şey yapmıyor gibi görünürdü. */
  function closeMenubar() {
    document.querySelectorAll('#menubar .dropdown.open').forEach((d) => d.classList.remove('open'));
    document.querySelectorAll('#menubar .dropdown-item.mb-active').forEach((i) => i.classList.remove('mb-active'));
  }

  function initDropdowns() {
    document.querySelectorAll('[data-dd-toggle]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const dd = btn.parentElement;
        const wasOpen = dd.classList.contains('open');
        if (dd.id === 'ddAdd' && !wasOpen) buildAddMenu();
        closeAllDropdowns();
        dd.classList.toggle('open', !wasOpen);
      });
    });
    document.addEventListener('click', closeAllDropdowns);
    /* Menü çubuğundaki komutlar seçilince menü kapanır. Eskiden bu yalnızca
     * #ddFileMenu için yapılıyordu; menü çubuğu beş menüye çıkınca kural
     * çubuğun tamamına genelleştirildi — menü başına bağlayıcı yazmak,
     * unutulan menünün açık kalmasıyla biterdi. Alt bardaki görünüm paneli
     * bilinçli olarak DIŞARIDA: orada arka arkaya birkaç anahtar çevrilir. */
    document.querySelectorAll('#menubar .dropdown-item').forEach((it) => {
      it.addEventListener('click', () => closeMenubar());
    });

    initMenubarNav();
    buildAddMenu();
  }

  /* ================= Menü çubuğu gezinmesi =================
   *
   * İki davranış eklenir; ikisi de masaüstü menü çubuklarının yerleşik
   * beklentisidir ve olmadıklarında menü "yarım" hissettirir:
   *
   *   1. FARE: bir menü açıkken başka bir menü başlığının ÜSTÜNE gelmek o
   *      menüyü açar (tıklamak gerekmez). Menüler arasında gezinirken her
   *      seferinde tıklamak zorunda kalmak masaüstü alışkanlığını bozar.
   *
   *   2. KLAVYE: ↓/↑ satırlar arasında, ←/→ menüler arasında gezinir,
   *      Enter seçer (düğmenin kendi tıklaması), Esc kapatır ve odağı menü
   *      başlığına geri verir. Klavyeyle açılan bir menüde ok tuşu çalışmazsa
   *      menü fareye mahkûm olur.
   *
   * Ayraçlar ve kilitli satırlar atlanır: gezinme yalnızca SEÇİLEBİLİR
   * satırlarda durur, yoksa kullanıcı boş satırda takılır. */

  function menubarMenus() {
    return Array.from(document.querySelectorAll('#menubar .dropdown'));
  }

  /* Gizlenmiş satırlar da elenir: "Son Açılanlar" bölümünde liste boşken
   * "Listeyi Temizle" satırı display:none olur. Yalnızca disabled bakılsaydı,
   * ok tuşuyla gezerken görünmeyen bir satıra odak düşer ve menü kilitlenmiş
   * gibi görünürdü. */
  function menuItems(dd) {
    return Array.from(dd.querySelectorAll('.dropdown-item'))
      .filter((b) => !b.disabled && b.style.display !== 'none');
  }

  function highlightItem(dd, idx) {
    const items = menuItems(dd);
    if (!items.length) return;
    items.forEach((b) => b.classList.remove('mb-active'));
    const el = items[(idx + items.length) % items.length];
    el.classList.add('mb-active');
    el.focus();
  }

  function moveInMenu(dd, dir) {
    const items = menuItems(dd);
    if (!items.length) return;
    const cur = items.findIndex((b) => b.classList.contains('mb-active'));
    highlightItem(dd, cur < 0 ? (dir > 0 ? 0 : items.length - 1) : cur + dir);
  }

  /* Yan menüye geçer. Menü AÇIKSA yan menü de açılır ve ilk satırı işaretlenir
   * (masaüstü menü çubuğu davranışı); menü kapalıyken yalnızca odak kayar —
   * çubukta ok tuşuyla dolaşmak menü açmamalı. */
  function moveToMenu(dd, dir) {
    const menus = menubarMenus().filter((menu) => menu.getClientRects().length);
    const i = menus.indexOf(dd);
    if (i < 0) return;
    const wasOpen = dd.classList.contains('open');
    const next = menus[(i + dir + menus.length) % menus.length];
    closeAllDropdowns();
    if (wasOpen) {
      next.classList.add('open');
      highlightItem(next, 0);
      return;
    }
    const toggle = next.querySelector('[data-dd-toggle]');
    if (toggle) toggle.focus();
  }

  function initMenubarNav() {
    const bar = document.getElementById('menubar');
    if (!bar) return;

    menubarMenus().forEach((dd) => {
      dd.addEventListener('mouseenter', () => {
        /* Yalnızca ZATEN bir menü açıkken devral: menü kapalıyken fareyi
         * çubuğun üstünden geçirmek menü açmamalı. */
        const anyOpen = document.querySelector('#menubar .dropdown.open');
        if (!anyOpen || anyOpen === dd) return;
        closeAllDropdowns();
        dd.classList.add('open');
      });
    });

    bar.addEventListener('keydown', (e) => {
      const dd = e.target.closest ? e.target.closest('.dropdown') : null;
      if (!dd) return;
      const open = dd.classList.contains('open');

      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        closeAllDropdowns();
        const toggle = dd.querySelector('[data-dd-toggle]');
        if (toggle) toggle.focus();
        return;
      }
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        if (!open) { closeAllDropdowns(); dd.classList.add('open'); highlightItem(dd, 0); }
        else moveInMenu(dd, 1);
        return;
      }
      if (e.key === 'ArrowUp') {
        e.preventDefault();
        if (!open) { closeAllDropdowns(); dd.classList.add('open'); highlightItem(dd, -1); }
        else moveInMenu(dd, -1);
        return;
      }
      if (e.key === 'ArrowRight') { e.preventDefault(); moveToMenu(dd, 1); return; }
      if (e.key === 'ArrowLeft') { e.preventDefault(); moveToMenu(dd, -1); }
    });
  }

  /* Tek "Ekle" menüsü: eskiden araç çubuğunda beş ayrı açılır düğme vardı
   * (Konektör / Terminal / Demet Noktası / Eleman / Hazır Kablo). Hepsi burada
   * başlıklara ayrılmış tek listede toplandı; aynı komutlar kanvasa sağ
   * tıklayınca da çıkıyor. Kimlikler önekli, çünkü farklı listelerdeki
   * kimlikler çakışabilir. */
  function buildAddMenu() {
    const items = [{ head: t('ui.shell.add.connectorHead') },
      { id: 'catalogconn', tr: HConnectorPicker.t('add') },
      { id: 'conn', tr: t('ui.shell.add.connector') }];

    items.push({ head: t('ui.shell.add.terminalHead') });
    const terminalTypes = HSchema.TERMINAL_TYPES;
    const language = uiLang();
    terminalTypes.forEach((x) => items.push({
      id: 'term:' + x.id, tr: HSchema.labelIn(terminalTypes, x.id, language), symbol: x.symbol
    }));

    items.push({ head: t('ui.shell.add.nodeHead') });
    HSchema.NODE_TYPES.forEach((x) => items.push({ id: 'node:' + x.id, tr: x.tr }));

    items.push({ head: t('ui.shell.add.componentHead') });
    HSchema.COMPONENT_TYPES.forEach((x) => items.push({ id: 'comp:' + x.id, tr: x.tr }));

    /* Hazır kablo kataloğu: seçilen kayıttan damarları hazır bir kablo üretir.
     * Kablo kanvasa yerleşmez; damarları kablo denetçisinden atanır. (İki ucu
     * konektörlü hazır KABLAJ takımı için kanvasa sağ tıklayın.) */
    if (window.HCables) {
      HCables.categories().forEach((cat) => {
        items.push({
          head: t('ui.shell.add.cableHead',
            { cat: HCables.categoryLabel ? HCables.categoryLabel(cat) : cat })
        });
        HCables.byCategory(cat).forEach((e) => {
          items.push({
            id: 'cable:' + e.id,
            /* e.name KATALOG VERİSİDİR — çevrilmez; yalnız "damar" sayacının
             * çerçevesi çevrilir (bkz. dosya başı sözlük notu). */
            tr: e.conductorCount
              ? t('ui.shell.add.cableItem', { name: e.name, n: e.conductorCount })
              : e.name
          });
        });
      });
    }

    buildDropdown('ddAddMenu', items, async (id) => {
      const sep = id.indexOf(':');
      const kind = sep < 0 ? id : id.slice(0, sep);
      const rest = sep < 0 ? '' : id.slice(sep + 1);

      if (kind === 'catalogconn') { HDiagram.addLibraryConnector(); return; }
      if (kind === 'conn') { HDiagram.addConnector(); toast(t('ui.shell.toast.connectorAdded')); return; }
      if (kind === 'term') { HDiagram.addTerminal(rest); toast(t('ui.shell.toast.terminalAdded')); return; }
      if (kind === 'node') { HDiagram.addNode(rest); toast(t('ui.shell.toast.nodeAdded')); return; }
      if (kind === 'comp') { HDiagram.addComponent(rest); toast(t('ui.shell.toast.componentAdded')); return; }
      if (kind === 'cable' && window.HCables) {
        const entry = HCables.findById(rest);
        if (!entry) return;
        const rawLength = await askValue(t('ui.shell.cable.length'), '1000', true);
        if (rawLength === null) return;
        const length = Number(rawLength);
        if (!Number.isFinite(length) || length <= 0) { toast(t('ui.shell.cable.invalidLength'), 'warn'); return; }
        const cab = HDiagram.addOpenCable(rest, length);
        if (!cab) return;
        /* refDes ve entry.name KULLANICI / KATALOG verisidir: yer tutucudan
         * geçer, çeviriye girmez. */
        toast(t('ui.shell.toast.cableAdded',
          { ref: cab.refDes, name: entry.name, n: cab.conductors.length }), null, 4200);
      }
    });
  }

  /* ================= Proje işlemleri ================= */

  function applyState(newState) {
    currentState = newState;
    refreshMetaFields();
    HDiagram.setSelection(null);
    renderAll();
    markDirty();
  }

  function loadState(newState, filePath, serverId) {
    HDerive.syncBom(newState);
    const previous = currentState;
    const previousTrace = traceWireId;
    const previousSelection = HDiagram.getSelections();
    currentState = newState;
    traceWireId = '';
    /* Bütün görünümler yeni modeli okuyabilmeden önceki çalışma ve
       kurtarma kaydı hâlâ geçerlidir. Bir görünüm bozuk girdi görürse
       eski modeli yeniden göster ve kaydı temizlemeden hatayı bildir. */
    try {
      invalidateDrcBadges();
      HDiagram.setSelection(null);
      refreshMetaFields();
      renderAll();
    } catch (error) {
      currentState = previous;
      traceWireId = previousTrace;
      invalidateDrcBadges();
      try {
        HDiagram.setSelections(previousSelection);
        refreshMetaFields();
        renderAll();
      } catch (restoreError) {
        console.error(restoreError);
      }
      throw error;
    }

    detachServerProject(serverId);
    window.HWireJourney?.close();
    stateEpoch++;
    savedBase = null;
    assemblyFocusRef = null;
    currentFilePath = filePath || null;
    clearDirty();
    recoveryId = newRecoveryId();
    recoverySourceIds = [];
    localSaveTarget = false;
    HDiagram.cancelPending && HDiagram.cancelPending();
    HHistory.reset();
    HDiagram.fitToView();
    setStatus(currentState.meta.projectName + (currentFilePath ? '  —  ' + currentFilePath : ''));
  }

  function newProject() {
    if (dirty && !window.confirm(t('ui.shell.confirm.newProject'))) return;
    loadState(HSchema.createEmpty(), null);
    toast(t('ui.shell.toast.newProject'));
  }

  function askValue(title, value, numeric) {
    return new Promise((resolve) => {
      const overlay = document.createElement('div'); overlay.className = 'modal-overlay';
      const form = document.createElement('form'); form.className = 'modal-box'; form.style.width = '460px';
      const label = document.createElement('label'); label.textContent = title;
      const input = document.createElement('input'); input.value = value || ''; input.required = true;
      input.style.width = '100%'; input.type = numeric ? 'number' : 'text';
      if (numeric) { input.min = '0.01'; input.step = 'any'; }
      label.appendChild(input); form.appendChild(label);
      const actions = document.createElement('div'); actions.className = 'modal-actions';
      const cancel = document.createElement('button'); cancel.type = 'button'; cancel.textContent = t('ui.shell.hedef.iptal');
      const save = document.createElement('button'); save.type = 'submit'; save.className = 'primary'; save.textContent = t('ui.shell.value.apply');
      const finish = (v) => { overlay.remove(); resolve(v); };
      cancel.addEventListener('click', () => finish(null));
      form.addEventListener('submit', (e) => { e.preventDefault(); if (input.value.trim()) finish(input.value.trim()); });
      form.addEventListener('keydown', (e) => { if (e.key === 'Escape') { e.stopPropagation(); finish(null); } });
      actions.appendChild(cancel); actions.appendChild(save); form.appendChild(actions);
      overlay.appendChild(form); document.body.appendChild(overlay); input.focus(); input.select();
    });
  }

  function suggestedName(ext) {
    return (currentState.meta.drawingNumber || 'harness-projesi').replace(/[^a-z0-9\-_]+/gi, '_') + ext;
  }

  /* ================= SUNUCU KİPİNDE PROJE =================
   *
   * Sunucu varsa projeler SUNUCUDA tutulur ve otomatik kayıt da oraya gider.
   * "Farklı Kaydet" iki hedef sunar: yeni bir sunucu projesi ya da yerel disk.
   * Yerel kayıt kaldırılmadı — kullanıcı "masaüstüne de kaydedebilsin" dedi.
   *
   * sunucuProjeId, açık projenin sunucudaki kimliğidir. null ise proje henüz
   * sunucuya konmamıştır (yeni proje ya da diskten açılmış). */
  let sunucuProjeId = null;
  let sunucuSurumNo = null;
  let sunucuYazilabilir = true;
  let canlilikSayaci = null;

  function detachServerProject(nextId) {
    const old = sunucuProjeId;
    sunucuProjeId = null;
    sunucuSurumNo = null;
    sunucuYazilabilir = true;
    canlilikDurdur();
    if (old && old !== nextId && sunucuKipi()) HSunucu.kilitBirak(old).catch(() => {});
  }

  function sunucuKipi() {
    return !!(window.HSunucu && HSunucu.acik());
  }

  async function sunucuyaKaydet(farkliKaydet) {
    let copyName = null;
    if (farkliKaydet) {
      copyName = await askValue(t('ui.shell.save.copyName'), (currentState.meta.projectName || '') + ' (kopya)');
      if (copyName === null || !copyName.trim()) return false;
    }
    const epoch = stateEpoch, revision = editRevision, oldId = sunucuProjeId;
    const snapshot = HSchema.clone(currentState);
    snapshot.appVersion = HVersion.APP_VERSION;
    if (copyName) snapshot.meta.projectName = copyName.trim();
    try {
      if (farkliKaydet || !oldId) {
        const y = await HSunucu.projeOlustur(snapshot);
        if (epoch !== stateEpoch) { HSunucu.kilitBirak(y.id).catch(() => {}); return true; }
        detachServerProject();
        sunucuProjeId = y.id;
        sunucuSurumNo = y.surumNo;
        savedBase = HProjectFile.summary(snapshot, y.zaman);
        localSaveTarget = false;
        if (copyName) { currentState.meta.projectName = snapshot.meta.projectName; refreshMetaFields(); }
        sunucuYazilabilir = true;
        canlilikBaslat();
      } else {
        const result = await HSunucu.projeKaydet(oldId, snapshot, 'kayit', sunucuSurumNo);
        if (epoch === stateEpoch && oldId === sunucuProjeId) {
          sunucuSurumNo = result.surumNo;
          savedBase = HProjectFile.summary(snapshot, result.zaman);
        }
      }
      if (epoch === stateEpoch && revision === editRevision) clearDirty();
      toast(t('ui.shell.sunucu.kaydedildi', { ad: snapshot.meta.projectName || t('ui.shell.sunucu.adsiz') }));
      return true;
    } catch (e) {
      if (e.govde?.kod === 'surum-cakismasi' && epoch === stateEpoch && oldId === sunucuProjeId) {
        const latest = e.govde;
        const date = latest.zaman ? new Date(latest.zaman).toLocaleString(uiLang()) : '—';
        if (window.confirm(t('ui.shell.file.conflict', {
          base: latest.beklenenSurum, latest: latest.surumNo, rev: latest.revizyon || '—', date
        }))) {
          const json = HProjectFile.stringify(currentState, HVersion.APP_VERSION);
          downloadMah(json, HProjectFile.fileName(currentState));
        }
        if (dirty && autosaveArmed) runAutosave();
        return false;
      }
      toast(e.message, 'warn');
      return false;
    }
  }

  /* Kilit canlılık sinyali. Kesilirse sunucu kilidi düşürür ve proje başkasına
     açılır; bu yüzden düzenleme sürdüğü sürece atılır. */
  function canlilikBaslat() {
    canlilikDurdur();
    if (!sunucuKipi() || !sunucuProjeId) return;
    canlilikSayaci = setInterval(() => {
      const id = sunucuProjeId;
      HSunucu.canlilik(id).then((y) => {
        if (id !== sunucuProjeId) return;
        if (y && y.kilit === false && sunucuYazilabilir) {
          sunucuYazilabilir = false;
          refreshDirtyIndicator();
          toast(y.sebep || t('ui.shell.sunucu.kilitDustu'), 'warn');
        }
      }, () => { /* geçici ağ hatası: bir sonraki sinyalde toparlanır */ });
    }, 30000);
  }

  function canlilikDurdur() {
    if (canlilikSayaci) { clearInterval(canlilikSayaci); canlilikSayaci = null; }
  }

  /* "Farklı Kaydet" hedefi: sunucu mu, disk mi.
   * -> 'sunucu' | 'disk' | 'iptal' */
  function sunucuHedefSor() {
    return new Promise((coz) => {
      const ov = document.createElement('div');
      ov.className = 'modal-overlay';
      const kutu = document.createElement('div');
      kutu.className = 'modal-box';
      kutu.style.width = '460px';
      ov.appendChild(kutu);

      const b = document.createElement('h2');
      b.textContent = t('ui.shell.hedef.baslik');
      kutu.appendChild(b);

      const a = document.createElement('p');
      a.textContent = t('ui.shell.hedef.aciklama');
      kutu.appendChild(a);

      const sat = document.createElement('div');
      sat.className = 'modal-actions';
      kutu.appendChild(sat);

      function dugme(metin, deger, birincil) {
        const d = document.createElement('button');
        d.textContent = metin;
        if (birincil) d.className = 'primary';
        d.addEventListener('click', () => { ov.remove(); coz(deger); });
        sat.appendChild(d);
      }
      dugme(t('ui.shell.hedef.iptal'), 'iptal');
      dugme(t('ui.shell.hedef.disk'), 'disk');
      dugme(t('ui.shell.hedef.sunucu'), 'sunucu', true);

      ov.addEventListener('click', (e) => { if (e.target === ov) { ov.remove(); coz('iptal'); } });
      document.body.appendChild(ov);
    });
  }

  /* Sunucudaki projeler. Herkes hepsini GÖRÜR; düzenlemeyi kilit belirler. */
  async function sunucuProjeListesiAc() {
    let y;
    try { y = await HSunucu.projeListe(); }
    catch (e) { toast(e.message, 'warn'); return; }

    const ov = document.createElement('div');
    ov.className = 'modal-overlay';
    const kutu = document.createElement('div');
    kutu.className = 'modal-box';
    kutu.style.width = '720px';
    ov.appendChild(kutu);

    const b = document.createElement('h2');
    b.textContent = t('ui.shell.projeler.baslik');
    kutu.appendChild(b);

    if (!y.projeler.length) {
      const p = document.createElement('p');
      p.textContent = t('ui.shell.projeler.bos');
      kutu.appendChild(p);
    } else {
      const tbl = document.createElement('table');
      tbl.className = 'proje-listesi';
      const th = document.createElement('tr');
      [t('ui.shell.projeler.ad'), t('ui.shell.projeler.dokNo'), t('ui.shell.projeler.rev'),
        t('ui.shell.projeler.sahip'), t('ui.shell.projeler.guncelleme'), ''].forEach((s) => {
        const c = document.createElement('th'); c.textContent = s; th.appendChild(c);
      });
      tbl.appendChild(th);

      y.projeler.forEach((p) => {
        const tr = document.createElement('tr');
        function hucre(metin) { const c = document.createElement('td'); c.textContent = metin; tr.appendChild(c); return c; }
        hucre(p.ad || t('ui.shell.sunucu.adsiz'));
        hucre(p.dokNo || '—');
        hucre(p.revizyon || '—');
        hucre(p.sahip);
        hucre(HSunucu.tarih(p.guncelleme));

        const son = document.createElement('td');
        /* Kilitli proje GİZLENMEZ, işaretlenir: kullanıcı görüntülemek için
           açabilir, ama neyle karşılaşacağını önceden bilir. */
        if (p.kilitleyen) {
          const rozet = document.createElement('span');
          rozet.className = 'kilit-rozet';
          rozet.textContent = t('ui.shell.projeler.kilitli', { kim: p.kilitleyen });
          son.appendChild(rozet);
        }
        const ac = document.createElement('button');
        ac.textContent = t('ui.shell.projeler.ac');
        ac.addEventListener('click', async () => {
          ov.remove();
          await sunucuProjeAc(p.id);
        });
        son.appendChild(ac);
        if (p.silinebilir) {
          const sil = document.createElement('button');
          sil.textContent = t('ui.shell.projeler.sil');
          sil.addEventListener('click', async () => {
            if (!window.confirm(t('ui.shell.projeler.silOnay', { ad: p.ad || t('ui.shell.sunucu.adsiz') }))) return;
            sil.disabled = true;
            try {
              await HSunucu.projeSil(p.id);
              if (sunucuProjeId === p.id) { detachServerProject(); markDirty(); }
              tr.remove();
              toast(t('ui.shell.projeler.silindi'));
            } catch (e) { sil.disabled = false; toast(e.message, 'warn'); }
          });
          son.appendChild(sil);
        }
        tr.appendChild(son);
        tbl.appendChild(tr);
      });
      kutu.appendChild(tbl);
    }

    const sat = document.createElement('div');
    sat.className = 'modal-actions';
    const kapat = document.createElement('button');
    kapat.textContent = t('ui.shell.projeler.kapat');
    kapat.addEventListener('click', () => ov.remove());
    sat.appendChild(kapat);
    kutu.appendChild(sat);

    ov.addEventListener('click', (e) => { if (e.target === ov) ov.remove(); });
    document.body.appendChild(ov);
  }

  async function sunucuProjeAc(id) {
    if (dirty && !window.confirm(t('ui.shell.confirm.discard'))) return;
    let y;
    try {
      y = await HSunucu.projeAc(id);
      const opened = HProjectFile.read(y.icerik, HMigrate.migrate);
      if (HProjectFile.newerVersion(opened.report.originalVersion, HVersion.APP_VERSION)) {
        loadState(opened.state, null, id);
        if (y.yazilabilir) HSunucu.kilitBirak(id).catch(() => {});
        localSaveTarget = true;
        savedBase = HProjectFile.summary(opened.state, y.zaman);
        showOpenReport(opened);
        toast(t('ui.shell.file.newer', { version: opened.report.originalVersion }), 'warn', 7000);
        return;
      }
      loadState(opened.state, null, id);
      savedBase = HProjectFile.summary(opened.state, y.zaman);
      showOpenReport(opened);
    } catch (e) {
      if (y?.yazilabilir && sunucuProjeId !== id) HSunucu.kilitBirak(id).catch(() => {});
      toast(t('ui.shell.toast.readFail', { msg: e.message }), 'error', 5000);
      return;
    }

    sunucuProjeId = id;
    sunucuSurumNo = y.surumNo;
    sunucuYazilabilir = y.yazilabilir;
    refreshDirtyIndicator();
    canlilikBaslat();

    if (!y.yazilabilir) {
      /* SALT OKUNUR. Sebebi söylenir — "neden kaydedemiyorum" sorusunu
         kullanıcının kendi kendine çözmesine bırakmak, veri kaybı gibi
         görünen bir deneyim üretir. */
      toast(y.sebep, 'warn');
      setStatus(t('ui.shell.sunucu.saltOkunur', { kim: y.kilitleyen || '?' }));
    } else {
      setStatus(t('ui.shell.sunucu.acildi', { ad: currentState.meta.projectName || t('ui.shell.sunucu.adsiz') }));
    }
  }

  function downloadMah(json,name) {
    const url=URL.createObjectURL(new Blob([json],{type:'application/octet-stream'}));
    const a=document.createElement('a');a.href=url;a.download=name;
    document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),30000);
  }

  // Yerel yedek almak açık sunucu projesini veya sonraki Kaydet hedefini değiştirmez.
  async function downloadProject() {
    if(saveBusy)return;
    saveBusy=true;
    try{
      const json=HProjectFile.stringify(currentState,HVersion.APP_VERSION),name=HProjectFile.fileName(currentState);
      if(isElectron){
        const res=await window.harnessAPI.saveProjectAs({json,suggestedName:name});
        if(res.canceled)return;
        pushRecent(res.filePath);toast(t('ui.shell.toast.saved',{file:res.filePath.split(/[\\/]/).pop()}));
      }else{downloadMah(json,name);toast(t('ui.shell.toast.downloaded'));}
      if(dirty&&autosaveArmed)runAutosave();
    }catch(e){toast(e.message,'error');}finally{saveBusy=false;}
  }

  async function saveProject(saveAs) {
    if (saveBusy) return;
    saveBusy = true;
    refreshDirtyIndicator();
    try { return await performSaveProject(saveAs); }
    catch (e) { toast(e.message, 'error'); }
    finally { saveBusy = false; refreshDirtyIndicator(); }
  }

  async function performSaveProject(saveAs) {
    HHistory.breakGroup();
    const epoch = stateEpoch, revision = editRevision;
    currentState.appVersion = HVersion.APP_VERSION;
    const base = HProjectFile.summary(currentState);
    const json = HProjectFile.stringify(currentState,HVersion.APP_VERSION);
    const name = HProjectFile.fileName(currentState);

    /* Sunucu kipinde varsayılan hedef SUNUCUDUR. "Farklı Kaydet" diske
       inmek isteyene sorar — yerel kayıt yolu kapanmadı. */
    if (sunucuKipi() && (saveAs || !localSaveTarget)) {
      if (!saveAs) return void await sunucuyaKaydet(false);
      const hedef = await sunucuHedefSor();
      if (hedef === 'iptal') return;
      if (hedef === 'sunucu') return void await sunucuyaKaydet(true);
      /* Disk kopyasından sonraki Ctrl+S eski sunucu projesine yazamaz. */
      detachServerProject();
      localSaveTarget = true;
    }

    if (!isElectron) {
      downloadMah(json,name);
      // Tarayıcı indirmenin diske tamamlandığını bildirmez; kurtarma korunur.
      if (dirty && autosaveArmed) runAutosave();
      toast(t('ui.shell.toast.downloaded'));
      return;
    }

    const res = saveAs
      ? await window.harnessAPI.saveProjectAs({ json, suggestedName: name })
      : await window.harnessAPI.saveProject({ json, suggestedName: name, existingPath: currentFilePath });

    if (res.canceled) return;
    if (epoch !== stateEpoch) return;
    currentFilePath = res.filePath;
    savedBase = { ...base, date: res.savedAt };
    if (revision === editRevision) clearDirty();
    pushRecent(currentFilePath);
    setStatus(currentState.meta.projectName + '  —  ' + currentFilePath);
    toast(t('ui.shell.toast.saved', { file: currentFilePath.split(/[\\/]/).pop() }));
  }

  function showOpenReport(opened) {
    const { report, schemaFrom } = opened;
    if (schemaFrom < HSchema.SCHEMA_VERSION) {
      const details = t('ui.shell.file.migrationCounts', report.after);
      toast(t('ui.shell.toast.migrated', { from: schemaFrom, to: HSchema.SCHEMA_VERSION }) + ' ' + details, null, 6500);
    }
    if (report.removedFields.length)
      toast(t('ui.shell.file.migrationFields', { fields: report.removedFields.join(', ') }), 'warn', 7500);
    if (report.benchIssues.length)
      toast(t('ui.shell.file.benchIssues', { n: report.benchIssues.length }), 'warn', 9000);
  }

  function openParsed(source, filePath, savedAt) {
    const opened = HProjectFile.read(source, HMigrate.migrate);
    const newer = HProjectFile.newerVersion(opened.report.originalVersion, HVersion.APP_VERSION);
    loadState(opened.state, newer ? null : filePath);
    savedBase = HProjectFile.summary(opened.state, savedAt);
    localSaveTarget = true;
    if (newer) toast(t('ui.shell.file.newer', { version: opened.report.originalVersion }), 'warn', 7000);
    else if (opened.schemaFrom === HSchema.SCHEMA_VERSION) toast(t('ui.shell.toast.opened'));
    showOpenReport(opened);
  }

  function openProjectDefault() {
    return sunucuKipi() ? sunucuProjeListesiAc() : openProject();
  }

  function updateProjectFileMenu() {
    const localDownload = !isElectron && !sunucuKipi();
    ['btnOpenLocal', 'btnSaveAs', 'btnDownloadProject'].forEach(id => {
      const option = document.getElementById(id);
      if (option) option.style.display = localDownload ? 'none' : '';
    });
    for (const [id, local, normal] of [['btnOpen','localOpen','open'],['btnSave','localSave','save']]) {
      const option = document.getElementById(id);
      if (!option) continue;
      const key = localDownload ? 'ui.shell.file.' + local : 'ui.shell.mn.' + normal;
      option.setAttribute('data-i18n', key);
      const label = firstTextNode(option);
      if (label) label.nodeValue = t(key);
    }
  }

  async function openProject() {
    if (dirty && !window.confirm(t('ui.shell.confirm.discard'))) return;

    if (!isElectron) {
      const input = document.createElement('input');
      input.type = 'file';
      input.accept = '.mah,.json';
      input.addEventListener('change', () => {
        const file = input.files[0];
        if (!file) return;
        if(file.size>64*1024*1024){toast(t('ui.shell.toast.readFail',{msg:'64 MB sınırı aşıldı.'}),'error');return;}
        const reader = new FileReader();
        reader.onerror=()=>toast(t('ui.shell.toast.readFail',{msg:'Dosya okunamadı.'}),'error');
        reader.onload = () => {
          try { openParsed(reader.result, null, file.lastModified ? new Date(file.lastModified).toISOString() : null); }
          catch (e) { toast(t('ui.shell.toast.readFail', { msg: e.message }), 'error', 5000); }
        };
        reader.readAsText(file);
      });
      input.click();
      return;
    }

    try {
      const res = await window.harnessAPI.openProject();
      if (res.canceled) return;
      openParsed(res.json, res.filePath, res.savedAt);
      pushRecent(res.filePath);
    }
    catch (e) { toast(t('ui.shell.toast.readFail', { msg: e.message }), 'error', 5000); }
  }

  /* ================= Otomatik kayıt ve kurtarma =================
   *
   * KARARLARIN GEREKÇESİ core/autosave.js BAŞLIĞINDADIR (neden kullanıcının
   * dosyasına yazılmaz, neden IndexedDB öncelikli, neden iki zamanlama birden).
   * Burada yalnızca o kararların arayüz ve depolama tarafı durur.
   *
   * İKİ DEPO, TEK ARAYÜZ
   *   Electron : main.js, userData/recovery/autosave.json (geçici dosya+taşıma).
   *   Tarayıcı : oturum başına IndexedDB kaydı; kapanış veya yazma hatasında
   *              localStorage acil kopyası. Sunuculu kipte ayrıca kullanıcıya
   *              özel kurtarma kaydı; asıl proje sürümleri değişmez.
   *   Aşağıdaki üç işlev (recoveryWrite/Read/Clear) bu farkı gizler ve HİÇBİR
   *   KOŞULDA reddedilen bir söz (rejected promise) döndürmez: otomatik kayıt
   *   arka plan güvencesidir, başarısızlığı kullanıcının işini durduramaz.
   *
   * GEÇMİŞLE İLİŞKİSİ YOKTUR
   *   Otomatik kayıt HHistory.commit() ÇAĞIRMAZ ve durumu DEĞİŞTİRMEZ; yalnızca
   *   okuyup diske yazar. Bu yüzden kullanıcının Ctrl+Z'si otomatik kaydı geri
   *   almaz, otomatik kayıt da geri alma yığınına adım eklemez.
   *
   * KAYDIN ÖMRÜ
   *   Başarılı kayıtta clearDirty(), açıkça vazgeçildiğinde kullanıcı kararı
   *   kurtarma kaydını siler. Sekme/pencere kapanması tek başına silmez.
   *   Tarayıcı indirmesinin diske tamamlandığı doğrulanamaz; kopyası korunur.
   */

  const IDB_NAME = 'harness-designer';
  const IDB_STORE = 'recovery';
  const IDB_KEY = 'autosave'; // Eski tek kayıt biçimi okunmaya devam eder.
  function newRecoveryId() { return 'rec_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2); }
  let recoveryId = newRecoveryId();
  let recoverySourceIds = [];
  let recoveryQueue = Promise.resolve();
  let recoveryRemoteQueue = Promise.resolve();
  let recoveryPromptBusy = false;
  function recoveryOwner() { return sunucuKipi() ? HSunucu.ben().uid : 'local'; }
  function recoveryLocalKey(id) { return 'harness.recovery.' + recoveryOwner() + '.' + id; }
  function leaseKey(id) { return 'harness.recoveryLease.' + recoveryOwner() + '.' + id; }
  function touchRecoveryLease() {
    try { localStorage.setItem(leaseKey(recoveryId), String(Date.now())); } catch (e) {}
  }
  function releaseRecoveryLease() {
    try { localStorage.removeItem(leaseKey(recoveryId)); } catch (e) {}
  }
  function recoveryIsLive(id) {
    try { const time = Number(localStorage.getItem(leaseKey(id))); return time > 0 && Date.now() - time < 30000; }
    catch (e) { return false; }
  }
  function queueRemote(fn) {
    recoveryRemoteQueue = recoveryRemoteQueue.catch(() => {}).then(fn);
    recoveryRemoteQueue.catch(() => {});
  }
  function emergencyRecovery() {
    if (!dirty || !autosaveArmed) return;
    try { localStorage.setItem(recoveryLocalKey(recoveryId), JSON.stringify(makeRecoveryRecord())); }
    catch (e) { /* IndexedDB kopyası korunur; kapanışta asenkron iş garanti edilemez. */ }
  }
  function makeRecoveryRecord() {
    return Object.assign(HAutosave.makeRecord(currentState, {
      filePath: currentFilePath, appVersion: HVersion.APP_VERSION
    }), { recoveryId, sourceIds: recoverySourceIds.slice(), owner: recoveryOwner(), serverProjectId: sunucuProjeId, localSaveTarget, base: savedBase });
  }

  /* Zamanlayıcı sıklığı. Kararın kendisi ucuz (birkaç sayı karşılaştırması),
   * asıl maliyet yazmada; bu yüzden sık bakıp nadiren yazmak doğru dengedir. */
  const AUTOSAVE_TICK_MS = 1000;

  function idbOpen() {
    return new Promise((resolve) => {
      let req;
      try { req = indexedDB.open(IDB_NAME, 1); } catch (e) { resolve(null); return; }
      req.onupgradeneeded = () => {
        try { req.result.createObjectStore(IDB_STORE); } catch (e) { /* zaten var */ }
      };
      req.onsuccess = () => resolve(req.result);
      /* Gizli kip, kapalı depolama izni ya da bozuk veritabanı: hepsinde
       * "kurtarma yok" gibi davranılır, uygulama açılmaya devam eder. */
      req.onerror = () => resolve(null);
      req.onblocked = () => resolve(null);
    });
  }

  function idbRun(mode, fn) {
    return idbOpen().then((db) => {
      if (!db) return null;
      return new Promise((resolve) => {
        let tx;
        try { tx = db.transaction(IDB_STORE, mode); } catch (e) { resolve(null); return; }
        let out = null;
        const req = fn(tx.objectStore(IDB_STORE));
        if (req) req.onsuccess = () => { out = req.result; };
        tx.oncomplete = () => { db.close(); resolve(out === undefined ? null : out); };
        /* KOTA AŞIMI BURADAN GEÇER: işlem iptal olur, söz null ile biter.
         * Sessizce başarısız olunur — uygulama kilitlenmez, yalnızca alt
         * bardaki gösterge "yazılamadı" der. */
        tx.onerror = () => { try { db.close(); } catch (e) {} resolve(null); };
        tx.onabort = () => { try { db.close(); } catch (e) {} resolve(null); };
      });
    }).catch(() => null);
  }

  /* json: metin. Dönüş: true = yazıldı. */
  function recoveryWrite(json) {
    const rec = HAutosave.parseRecord(json);
    if (!rec) return Promise.resolve(false);
    const id = rec.recoveryId, ownerKey = recoveryLocalKey(id);
    const job = async () => {
      let ok = false;
      if (isElectron) {
        try { ok = !!(await window.harnessAPI.autosaveWrite(json)).ok; } catch (e) {}
      } else {
        ok = await idbRun('readwrite', (store) => store.put(json, id)) !== null;
      }
      try {
        if (ok) localStorage.removeItem(ownerKey);
        else { localStorage.setItem(ownerKey, json); ok = true; }
      } catch (e) {}
      if (sunucuKipi()) queueRemote(() => HSunucu.kurtarmaYaz(id, rec));
      return ok;
    };
    recoveryQueue = recoveryQueue.catch(() => {}).then(job);
    return recoveryQueue;
  }

  async function recoveryRecords() {
    const records = new Map();
    function add(raw, fallbackId) {
      const rec = HAutosave.parseRecord(raw);
      if (!rec || (rec.owner && rec.owner !== recoveryOwner())) return;
      const id = rec.recoveryId || fallbackId || IDB_KEY;
      rec.recoveryId = id;
      const old = records.get(id);
      if (!old || String(rec.savedAt) > String(old.savedAt)) records.set(id, rec);
    }
    if (isElectron) {
      try { const r = await window.harnessAPI.autosaveRead(); if (r && r.exists) add(r.json); } catch (e) {}
    } else {
      const list = await idbRun('readonly', (store) => store.getAll());
      (list || []).forEach((r) => add(r));
    }
    try {
      const prefix = 'harness.recovery.' + recoveryOwner() + '.';
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        if (k.startsWith(prefix)) add(localStorage.getItem(k), k.slice(prefix.length));
      }
    } catch (e) {}
    if (sunucuKipi()) {
      try { const r = await HSunucu.kurtarmaListe(); (r.kayitlar || []).forEach((x) => add(x.kayit, x.id)); }
      catch (e) { /* Ağ olmadan yerel kayıtlarla kurtarılabilir. */ }
    }
    return Array.from(records.values()).filter((r) => !recoveryIsLive(r.recoveryId) && !(dirty && r.recoveryId === recoveryId))
      .sort((a, b) => String(b.savedAt).localeCompare(String(a.savedAt)));
  }

  function recoveryClear(id) {
    id = id || recoveryId;
    const key = recoveryLocalKey(id);
    try { localStorage.removeItem(leaseKey(id)); } catch (e) {}
    recoveryQueue = recoveryQueue.catch(() => {}).then(async () => {
      try { localStorage.removeItem(key); } catch (e) {}
      if (isElectron) { try { await window.harnessAPI.autosaveClear(); } catch (e) {} }
      else await idbRun('readwrite', (store) => store.delete(id));
      if (sunucuKipi()) queueRemote(() => HSunucu.kurtarmaSil(id));
    });
    return recoveryQueue;
  }

  /* Kurtarma durumu proje kaydından bağımsızdır. */
  function updateAutosavePill() {
    const dot = document.getElementById('autosaveDot');
    const txt = document.getElementById('autosaveText');
    const pill = document.getElementById('autosavePill');
    if (!txt || !dot) return;

    const pending = dirty && (!autosaveLastWriteAt || autosaveLastWriteAt < autosaveLastEditAt);
    const saved = dirty && !autosaveFailed && !pending && !!autosaveLastWriteAt;
    dot.classList.toggle('fail', autosaveFailed);
    dot.classList.toggle('pending', !autosaveFailed && pending);
    dot.classList.toggle('ok', saved);
    let label;
    let title;
    if (autosaveFailed) {
      label = t('ui.shell.autosave.failed');
      title = t('ui.shell.autosave.failedTitle');
    } else if (pending) {
      label = t('ui.shell.autosave.pending');
      title = t('ui.shell.autosave.pendingTitle');
    } else if (saved) {
      label = t('ui.shell.autosave.at',
        { time: HAutosave.formatTime(new Date(autosaveLastWriteAt).toISOString()).slice(11) });
      title = t('ui.shell.autosave.savedTitle');
    } else {
      label = t('ui.shell.autosave.none');
      title = t('ui.shell.autosave.cleanTitle');
    }
    if (txt.textContent !== label) txt.textContent = label;
    if (pill) pill.title = title;
  }

  async function runAutosave() {
    if (autosaveBusy) return;
    autosaveBusy = true;
    const revision = editRevision, epoch = stateEpoch, editAt = autosaveLastEditAt;
    try {
      const rec = makeRecoveryRecord();
      let json;
      /* Döngüsel referans ya da beklenmedik veri: yazma başarısız sayılır,
       * uygulama çalışmaya devam eder. */
      try { json = JSON.stringify(rec); } catch (e) { json = null; }
      const ok = json ? await recoveryWrite(json) : false;
      if (epoch !== stateEpoch || !dirty) return;
      if (ok) {
        autosaveLastWriteAt = revision === editRevision ? Math.max(Date.now(), editAt) : Math.min(editAt, autosaveLastEditAt) - 1;
        autosaveFailed = false;
      } else {
        autosaveFailed = true;
      }
      updateAutosavePill();
    } finally {
      autosaveBusy = false;
    }
  }

  function autosaveTick() {
    if (dirty) touchRecoveryLease();
    if (!autosaveArmed || autosaveBusy || !window.HAutosave) return;
    const plan = HAutosave.planWrite({
      dirty,
      now: Date.now(),
      lastEditAt: autosaveLastEditAt,
      lastWriteAt: autosaveLastWriteAt,
      firstEditAt: autosaveFirstEditAt
    });
    if (plan.write) runAutosave();
  }

  /* ---- Açılışta kurtarma ----
   * SESSİZCE YÜKLENMEZ, SORULUR. Kurtarma kaydı kullanıcının en son gördüğü
   * ekran olmayabilir (başka bir projeyi açmak üzere olabilir); sormadan
   * yüklemek, onun niyetinin yerine bizim tahminimizi koymak olurdu.
   * Kip üç bilgiyi verir: hangi proje, ne zaman yazıldı, içinde ne var. */
  function showRecoveryPrompt(rec) {
    return new Promise((resolve) => {
      const d = HAutosave.describe(rec, Date.now());

      const overlay = document.createElement('div');
      overlay.className = 'modal-overlay';
      const box = document.createElement('div');
      box.className = 'modal-box';
      box.style.width = '540px';
      overlay.appendChild(box);

      const h2 = document.createElement('h2');
      h2.textContent = t('ui.shell.rec.title');
      box.appendChild(h2);

      const lead = document.createElement('div');
      lead.className = 'recovery-lead';
      lead.textContent = t('ui.shell.rec.lead');
      box.appendChild(lead);

      const facts = document.createElement('dl');
      facts.className = 'recovery-facts';
      /* Değerler (proje adı, doküman no, dosya yolu, içerik özeti) KULLANICI
       * VERİSİDİR ve HAutosave'den geldiği gibi basılır; yalnız satır
       * ETİKETLERİ çevrilir. */
      const rows = [
        [t('ui.shell.rec.project'), d.projectName + (d.drawingNumber ? '  ·  ' + d.drawingNumber : '')],
        [t('ui.shell.rec.savedAt'), d.savedAtText + (d.savedAtRelative ? '  (' + d.savedAtRelative + ')' : '')],
        [t('ui.shell.rec.content'), d.itemsText],
        [t('ui.shell.rec.file'), d.filePath || t('ui.shell.rec.noFile')]
      ];
      const recovered = HProjectFile.summary(rec.state, rec.savedAt);
      const describeCopy = entry => [
        entry.revision || '—',
        entry.date && !Number.isNaN(Date.parse(entry.date)) ? new Date(entry.date).toLocaleString(uiLang()) : '—',
        t('ui.shell.file.migrationCounts', entry)
      ].join(' · ');
      if (rec.base && typeof rec.base === 'object') {
        rows.push([t('ui.shell.rec.base'), describeCopy(rec.base)]);
        const additions = Object.fromEntries(
          ['connectors', 'terminals', 'wires', 'groups', 'positions'].map(key => {
            const difference = recovered[key] - (Number(rec.base[key]) || 0);
            return [key, (difference > 0 ? '+' : '') + difference];
          })
        );
        rows.push([t('ui.shell.rec.differences'), t('ui.shell.file.migrationCounts', additions)]);
      }
      rows.push([t('ui.shell.rec.recovered'), describeCopy(recovered)]);
      rows.forEach(([k, v]) => {
        const dt = document.createElement('dt');
        dt.textContent = k;
        const dd = document.createElement('dd');
        dd.textContent = v;
        facts.appendChild(dt);
        facts.appendChild(dd);
      });
      box.appendChild(facts);
      if ((rec.serverProjectId && sunucuKipi()) || (rec.filePath && isElectron)) {
        const compare = document.createElement('button');
        compare.type = 'button';
        compare.className = 'tbtn';
        compare.textContent = t('ui.shell.rec.compareLatest');
        compare.addEventListener('click', async () => {
          compare.disabled = true;
          let latest;
          try {
            if (rec.serverProjectId && sunucuKipi()) {
              const head = (await HSunucu.surumListe(rec.serverProjectId))?.surumler?.[0];
              const version = head && await HSunucu.surumAl(rec.serverProjectId, head.surum_no);
              if (version) latest = HProjectFile.summary(HProjectFile.parse(JSON.stringify(version.icerik)), version.zaman);
            } else {
              const file = await window.harnessAPI.openProjectPath(rec.filePath);
              if (!file.missing) latest = HProjectFile.summary(HProjectFile.parse(file.json), file.savedAt);
            }
          } catch (_) {}
          if (!compare.isConnected) return;
          const dt = document.createElement('dt'), dd = document.createElement('dd');
          dt.textContent = t('ui.shell.rec.latest');
          dd.textContent = latest ? describeCopy(latest) : t('ui.shell.rec.noLatest');
          facts.append(dt, dd);
          if (latest) {
            const totals = ['connectors', 'terminals', 'wires', 'groups', 'positions'];
            const diff = Object.fromEntries(totals.map(key => [key, recovered[key] - latest[key]]));
            const caption = document.createElement('dt'), result = document.createElement('dd');
            caption.textContent = t('ui.shell.rec.differences');
            result.textContent = t('ui.shell.file.migrationCounts', diff);
            facts.append(caption, result);
          }
        });
        box.appendChild(compare);
      }

      const actions = document.createElement('div');
      actions.className = 'modal-actions';

      const finish = (choice) => { overlay.remove(); resolve(choice); };

      const recover = document.createElement('button');
      recover.textContent = t('ui.shell.rec.recover');
      recover.addEventListener('click', () => finish('recover'));
      actions.appendChild(recover);

      /* "Yoksay" GERÇEKTEN SİLER. Kaydı yerinde bırakmak, kullanıcıya
       * reddettiğini sandığı şeyi her açılışta yeniden sormak demektir;
       * düğmenin adı ile yaptığı iş ayrılırsa kipe güven kalmaz. */
      const discard = document.createElement('button');
      discard.className = 'btn-secondary';
      discard.textContent = t('ui.shell.rec.discard');
      discard.addEventListener('click', () => finish('discard'));
      actions.appendChild(discard);
      const later = document.createElement('button');
      later.textContent = t('ui.shell.rec.later');
      later.addEventListener('click', () => finish('later'));
      actions.appendChild(later);

      box.appendChild(actions);
      document.body.appendChild(overlay);
      /* Diğer kiplerin aksine zemine tıklayarak KAPANMAZ: burada verilecek
       * karar iki yönlü ve yıkıcıdır (kurtar / sil). Kazara kapatma, hangi
       * yorumu seçersek seçelim yanlış olurdu. */
      recover.focus();
    });
  }

  async function offerRecovery(manual) {
    if (recoveryPromptBusy) return;
    recoveryPromptBusy = true;
    try {
      const records = await recoveryRecords();
      if (!manual && dirty) return; // Açılış sorgusu sürerken başlanan çalışmayı bölme.
      if (!records.length && manual) toast(t('ui.shell.rec.empty'));
      for (const rec of records) {
        const choice = await showRecoveryPrompt(rec);
        if (choice === 'later') continue;
        if (choice === 'discard') { await recoveryClear(rec.recoveryId); continue; }
        if (dirty) await runAutosave();
        // Açık çalışmanın kurtarma kaydı yeni çalışma yüklenirken silinmez.
        const armed = autosaveArmed;
        autosaveArmed = false;
        try {
          const opened = HProjectFile.read(rec.state, HMigrate.migrate);
          loadState(opened.state, null);
          savedBase = rec.base || null;
          showOpenReport(opened);
          recoveryId = newRecoveryId();
          recoverySourceIds = Array.from(new Set([rec.recoveryId].concat(rec.sourceIds || [])));
          // Kurtarılan taslak Ctrl+S ile yeni sunucu projesi olur; eski sürüm ezilmez.
          localSaveTarget = !!rec.localSaveTarget || !!rec.filePath;
          markDirty();
          toast(t('ui.shell.rec.done'), null, 5200);
        } catch (e) { toast(t('ui.shell.rec.failed', { msg: e.message }), 'error'); }
        finally { autosaveArmed = armed; }
        break;
      }
    } finally { recoveryPromptBusy = false; }
  }

  async function initAutosave() {
    if (!window.HAutosave) return;
    autosaveArmed = true;
    updateAutosavePill();
    if (dirty) runAutosave();
    if (autosaveTimer) clearInterval(autosaveTimer);
    autosaveTimer = setInterval(autosaveTick, AUTOSAVE_TICK_MS);
    window.addEventListener('pagehide', () => { emergencyRecovery(); releaseRecoveryLease(); });
    window.addEventListener('beforeunload', (e) => {
      emergencyRecovery();
      if (dirty) { e.preventDefault(); e.returnValue = ''; }
    });
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'hidden' && dirty) { emergencyRecovery(); runAutosave(); }
    });
    window.addEventListener('offline', emergencyRecovery);
    window.addEventListener('online', () => { if (dirty) runAutosave(); });
    const recover = document.getElementById('btnRecover');
    if (recover) recover.addEventListener('click', () => offerRecovery(true));
    await offerRecovery(false);
  }

  /* ================= Son açılan projeler =================
   *
   * Liste localStorage'da; NEDEN orada olduğu core/autosave.js başlığında.
   * Buradaki iş yalnızca okuma/yazma sarmalayıcıları ve menünün üretimi.
   *
   * TARAYICI KİPİNDE LİSTE YOKTUR
   *   Tarayıcı bir dosya YOLUNU yeniden açamaz — dosya seçici dışında dosya
   *   sistemine erişim yoktur. Yol biriktirip menüde göstermek, tıklandığında
   *   hiçbir şey yapamayan satırlar üretirdi. Bu yüzden o kipte liste hiç
   *   TUTULMAZ ve menüde bunun nedenini söyleyen tek bir açıklama satırı
   *   gösterilir.
   *   İLERİDE: File System Access API (showOpenFilePicker) tutamakları
   *   IndexedDB'de saklanabilir ve kullanıcıdan tek tıkla izin istenerek
   *   yeniden açılabilir. ŞİMDİ YAPILMADI: izin akışı, tarayıcı desteği ve
   *   tutamak geçerliliği ayrı bir tasarım işi; yarım yapılırsa "bazen açılan"
   *   bir liste olurdu ki hiç olmamasından kötüdür. */

  function readRecent() {
    try { return HAutosave.normalizeRecent(localStorage.getItem(HAutosave.RECENT_LS_KEY)); }
    catch (e) { return []; }
  }

  function writeRecent(list) {
    try { localStorage.setItem(HAutosave.RECENT_LS_KEY, JSON.stringify(list)); }
    catch (e) { /* kota / gizli kip: liste bir kolaylıktır, kaybı zararsızdır */ }
  }

  function pushRecent(filePath) {
    if (!isElectron || !window.HAutosave || !filePath) return;
    writeRecent(HAutosave.addRecent(readRecent(), filePath));
    renderRecentMenu();
  }

  function dropRecent(filePath) {
    if (!window.HAutosave) return;
    writeRecent(HAutosave.removeRecent(readRecent(), filePath));
    renderRecentMenu();
  }

  /* Silinmiş / taşınmış dosya BEKLENEN bir durumdur (arşivleme, ağ sürücüsü,
   * yeniden adlandırma). Çökmez: listeden düşürülür ve kullanıcıya söylenir. */
  async function openRecent(filePath) {
    if (dirty && !window.confirm('Kaydedilmemiş değişiklikler kaybolacak. Devam edilsin mi?')) return;

    let res = null;
    try { res = await window.harnessAPI.openProjectPath(filePath); }
    catch (e) { res = null; }

    if (!res || res.missing) {
      dropRecent(filePath);
      toast(t('ui.shell.toast.recentGone', { file: HAutosave.fileLabel(filePath) }), 'error', 5000);
      return;
    }
    try { openParsed(res.json, filePath, res.savedAt); pushRecent(filePath); }
    catch (e2) {
      /* Dosya YERİNDE ama içeriği bozuk: listeden DÜŞÜRÜLMEZ. Yol hâlâ
       * geçerlidir; kullanıcı dosyayı düzeltip yeniden deneyebilir. */
      toast(t('ui.shell.toast.readFail', { msg: e2.message }), 'error', 5000);
    }
  }

  function renderRecentMenu() {
    const host = document.getElementById('recentList');
    const clearBtn = document.getElementById('btnClearRecent');
    if (!host) return;
    host.innerHTML = '';

    const note = (text) => {
      const el = document.createElement('div');
      el.className = 'recent-note';
      el.textContent = text;
      host.appendChild(el);
    };

    if (!isElectron) {
      note(t('ui.shell.recent.browser'));
      if (clearBtn) clearBtn.style.display = 'none';
      return;
    }

    const list = readRecent();
    if (!list.length) {
      note(t('ui.shell.recent.empty'));
      if (clearBtn) clearBtn.style.display = 'none';
      return;
    }
    if (clearBtn) clearBtn.style.display = '';

    list.forEach((p) => {
      const btn = document.createElement('button');
      btn.className = 'dropdown-item recent-item';
      btn.title = p;
      const name = document.createElement('span');
      name.className = 'recent-name';
      name.textContent = HAutosave.fileLabel(p);
      btn.appendChild(name);
      const dir = HAutosave.fileDir(p);
      if (dir) {
        const d = document.createElement('span');
        d.className = 'recent-dir';
        d.textContent = dir;
        btn.appendChild(d);
      }
      /* Menüyü kapatma bağlayıcısı initDropdowns() içinde yalnızca AÇILIŞTA
       * var olan satırlara kuruluyor; bu satırlar sonradan üretildiği için
       * kapanma burada açıkça çağrılır. */
      btn.addEventListener('click', () => { closeMenubar(); openRecent(p); });
      host.appendChild(btn);
    });
  }

  /* ================= PDF dışa aktarma kapısı =================
   *
   * Kapının GEREKÇESİ core/exportgate.js başlığında yazılıdır; burada yalnızca
   * arayüz tarafı durur. Kural: kapı ÜRETİMDEN ÖNCE çalışır — engel varsa
   * HPdf.buildPdfHtml() hiç çağrılmaz, tarayıcı önizlemesi de açılmaz. Yarım
   * üretilmiş bir belgenin ekranda görünmesi bile onun paylaşılmasına yeter.
   */

  /* Bulgudaki hedefe gider: antet alanına odaklanır ya da sekmeye geçer. */
  function focusGateTarget(focus) {
    if (!focus) return;
    if (focus.type === 'tab') { switchTab(focus.tab); return; }
    if (focus.type === 'antet') {
      openAntet();
      const el = document.getElementById(focus.elId);
      if (el) {
        el.focus();
        if (el.select) { try { el.select(); } catch (e) { /* date girdisi seçilemez */ } }
        el.classList.add('field-flash');
        setTimeout(() => el.classList.remove('field-flash'), 1200);
      }
    }
  }

  /* Kapı raporunu gösterir.
   *   engel varsa  : "Oluştur" düğmesi YOKTUR — çıkış yolu düzeltmektir.
   *   yalnız uyarı : kullanıcı görüp "Yine de Oluştur" diyebilir.
   * onProceed yalnızca engel yokken çağrılabilir. */
  function showExportGate(report, onProceed) {
    const blocked = report.blockers.length > 0;

    const overlay = document.createElement('div');
    overlay.className = 'modal-overlay';
    const box = document.createElement('div');
    box.className = 'modal-box';
    box.style.width = '640px';
    overlay.appendChild(box);

    const h2 = document.createElement('h2');
    h2.textContent = t(blocked ? 'ui.shell.gate.blockedTitle' : 'ui.shell.gate.warnTitle');
    box.appendChild(h2);

    const lead = document.createElement('div');
    lead.className = 'gate-lead ' + (blocked ? 'sev-error' : 'sev-warning');
    lead.textContent = blocked
      ? t('ui.shell.gate.blockedLead', { n: report.blockers.length })
      : t('ui.shell.gate.warnLead', { n: report.warnings.length });
    box.appendChild(lead);

    /* Bulgu listesi — DRC panelinin görsel diliyle aynı (drc-* sınıfları). */
    function section(title, list, sevCls) {
      if (!list.length) return;
      const head = document.createElement('div');
      head.className = 'modal-section-title';
      head.textContent = t('ui.shell.gate.section', { title: title, n: list.length });
      box.appendChild(head);

      const group = document.createElement('div');
      group.className = 'drc-group ' + sevCls;
      list.forEach((f) => {
        const row = document.createElement('div');
        row.className = 'drc-item';
        const msg = document.createElement('div');
        msg.className = 'drc-msg';
        msg.textContent = f.message;
        row.appendChild(msg);
        if (f.hint) {
          const hint = document.createElement('div');
          hint.className = 'drc-hint';
          hint.textContent = f.hint;
          row.appendChild(hint);
        }
        if (f.focus) {
          const go = document.createElement('button');
          go.className = 'mini-btn';
          go.textContent = t(f.focus.type === 'antet' ? 'ui.shell.gate.fixAntet'
            : f.focus.tab === 'assembly' ? 'ui.shell.gate.goAssembly' : 'ui.shell.gate.goDrc');
          go.addEventListener('click', () => { overlay.remove(); focusGateTarget(f.focus); });
          row.appendChild(go);
        }
        group.appendChild(row);
      });
      box.appendChild(group);
    }

    /* Bulgu metinleri (f.message / f.hint) core/exportgate.js'ten HAZIR gelir
     * ve burada çevrilmez — kapı kendi dilini kendi bilir. */
    section(t('ui.shell.gate.blockers'), report.blockers, 'sev-error');
    section(t('ui.shell.gate.warnings'), report.warnings, 'sev-warning');

    const actions = document.createElement('div');
    actions.className = 'modal-actions';

    const close = () => overlay.remove();

    if (!blocked) {
      const proceed = document.createElement('button');
      proceed.textContent = t('ui.shell.gate.proceed');
      proceed.addEventListener('click', () => { close(); onProceed(); });
      actions.appendChild(proceed);
    }

    const cancel = document.createElement('button');
    cancel.className = 'btn-secondary';
    cancel.textContent = t(blocked ? 'ui.shell.btn.close' : 'ui.shell.btn.cancel');
    cancel.addEventListener('click', close);
    actions.appendChild(cancel);

    box.appendChild(actions);
    document.body.appendChild(overlay);
    overlay.addEventListener('mousedown', (e) => { if (e.target === overlay) close(); });
    cancel.focus();
  }

  async function exportPdf() {
    HDerive.syncAll(currentState);
    renderAll();

    /* Kapı modülü hiç yüklenmemişse üretim yapılmaz: kapıyı atlamak, kapıyı
     * hiç koymamakla aynı şeydir (core/exportgate.js — "fail closed"). */
    if (!window.HExportGate) {
      toast(t('ui.shell.pdf.noGate'), 'error', 5000);
      setStatus(t('ui.shell.pdf.noGateStatus'));
      return;
    }

    const report = HExportGate.check(currentState);
    if (!report.ok) {
      setStatus(t('ui.shell.pdf.blockedStatus', { n: report.blockers.length }));
      showExportGate(report, null);
      return;
    }
    if (report.warnings.length) {
      showExportGate(report, () => { buildAndSendPdf(); });
      return;
    }
    buildAndSendPdf();
  }

  /* Yayımlama denetiminden sonra kesin 1:1 geometriyi üretir. */
  async function buildAndSendPdf() {
    const svgEl = document.getElementById('canvasSvg');
    let html;
    try {
      html = HPdf.buildPdfHtml(currentState, svgEl);
    } catch (error) {
      if (error.code !== 'FORMBOARD_INVALID') throw error;
      const geometry = error.reason === 'geometry';
      const blocker = {
        message: t('ui.shell.gate.formboard.' + error.reason, error.details),
        hint: geometry && Array.isArray(error.details) ? error.details.join(' ') : '',
        focus: geometry ? { type: 'tab', tab: 'assembly' } : { type: 'antet', elId: 'metaIncludeFormboard' }
      };
      setStatus(t('ui.shell.pdf.blockedStatus', { n: 1 }));
      showExportGate({ blockers: [blocker], warnings: [] }, null);
      return;
    }
    const name = suggestedName('.pdf');

    /* Sunucu kipi + sunucuda Chrome varsa: gerçek PDF üretilip indirilir —
     * "yeni sekmede aç + Ctrl+P" yok. Sunucu üretemezse eski yola düşülür. */
    if (!isElectron && sunucuKipi() && HSunucu.pdfSunucuVar()) {
      setStatus(t('ui.shell.pdf.sunucuUretiliyor'));
      try {
        const blob = await HSunucu.pdfUret(html, name.replace(/\.pdf$/i, ''));
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = name;
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(function () { URL.revokeObjectURL(url); }, 10000);
        setStatus(t('ui.shell.pdf.doneStatus', { path: name }));
        toast(t('ui.shell.pdf.indi'));
        return;
      } catch (e) {
        toast(t('ui.shell.pdf.sunucuHata'), 'warn', 6000);
        /* devam: aşağıdaki yeni-sekme yoluna düş */
      }
    }

    if (!isElectron) {
      const w = window.open('', '_blank');
      w.document.write(html);
      w.document.close();
      toast(t('ui.shell.pdf.browser'), null, 5000);
      return;
    }

    setStatus(t('ui.shell.pdf.building'));
    const res = await window.harnessAPI.exportPdf({ html, suggestedName: name });
    if (res.canceled) { setStatus(t('ui.shell.pdf.canceled')); return; }
    setStatus(t('ui.shell.pdf.doneStatus', { path: res.filePath }));
    toast(t('ui.shell.pdf.done'));
  }

  /* ================= Görünüm anahtarları (alt bar paneli + kanvas çubuğu) ====
   *
   * Anahtarlar kullanıcı GÖRÜNÜM tercihidir: proje dosyasına yazılmaz,
   * localStorage'da tutulur (durum yönetimi HDiagram tarafında).
   *
   * ARAYÜZ KARARI: anahtarların TAMAMI alt bardaki tek "Görünüm" panelinde
   * durur — orası kanonik listedir. Ama en sık çevrilenler için panel açmak
   * üç tıklık bir yol; bu yüzden kanvasın sağ alt köşesinde ikon düğmelerinden
   * oluşan bir hızlı erişim çubuğu var (HDiagram.VIEW_BAR). Çubuk ve panel
   * AYNI durumu gösterir: hangi yüzden çevrilirse çevrilsin HDiagram
   * 'harness:viewopt' olayını yayınlar, syncViewUi() iki yüzü de tazeler.
   * Klavye kısayolları da (ui/diagram.js onKeyDown) aynı yoldan geçer. */

  function refreshViewCount() {
    const badge = document.getElementById('viewCount');
    if (!badge || !window.HDiagram) return;
    const on = HDiagram.VIEW_OPTIONS.filter((o) => HDiagram.getViewOption(o.id)).length;
    badge.textContent = on ? String(on) : '';
    badge.style.display = on ? '' : 'none';
  }

  function buildViewMenu() {
    const menu = document.getElementById('ddViewMenu');
    if (!menu || !window.HDiagram || !HDiagram.VIEW_OPTIONS) return;
    menu.innerHTML = '';

    let lastGroup = null;
    HDiagram.VIEW_OPTIONS.forEach((o) => {
      if (o.group && o.group !== lastGroup) {
        lastGroup = o.group;
        const h = document.createElement('div');
        h.className = 'dropdown-head';
        h.textContent = o.group;
        menu.appendChild(h);
      }

      const row = document.createElement('button');
      row.type = 'button';
      row.className = 'dropdown-item vt-row';
      row.dataset.viewOpt = o.id;
      row.title = o.hint || o.tr;

      const box = document.createElement('span');
      box.className = 'vt-box';

      const txt = document.createElement('span');
      txt.className = 'vt-text';
      txt.textContent = o.tr;

      row.appendChild(box);
      row.appendChild(txt);

      /* Kısayolu olan anahtarlarda harfi panelde de göster: kullanıcı
       * çubuktaki baloncuğu görmeden de kısayolu öğrenebilsin. */
      if (o.key) {
        const k = document.createElement('span');
        k.className = 'dd-key';
        k.textContent = o.key;
        row.appendChild(k);
      }

      /* Panel açık kalır: kullanıcı arka arkaya birkaç anahtar çevirebilsin.
       * Durumun boyanması ve durum metni 'harness:viewopt' olayından gelir —
       * anahtarın çubuktan mı, panelden mi, klavyeden mi çevrildiği fark
       * etmesin diye tek bir yol var. */
      row.addEventListener('click', (e) => {
        e.stopPropagation();
        HDiagram.toggleViewOption(o.id);
      });

      menu.appendChild(row);
    });

    syncViewUi();
  }

  /* Kanvasın sağ alt köşesindeki hızlı erişim çubuğu. Düğme sırası, simgesi ve
   * kısayol harfi HDiagram.VIEW_BAR'dan gelir; burada yalnızca DOM kurulur. */
  function buildViewBar() {
    const bar = document.getElementById('viewBar');
    if (!bar || !window.HDiagram || !HDiagram.VIEW_BAR) return;

    /* Yeniden kurulumda yalnızca üretilen düğmeler temizlenir; statik
     * "Ekrana Sığdır" düğmesi ve ayracı yerinde kalır (app.js onu açılışta
     * bağlıyor, yeniden üretilirse bağ kopar). */
    Array.from(bar.querySelectorAll('[data-generated]')).forEach((n) => n.remove());

    const tip = (btn, text, key) => {
      const box = document.createElement('span');
      box.className = 'vb-tip';
      box.textContent = text;
      if (key) {
        const k = document.createElement('kbd');
        k.textContent = key;
        box.appendChild(k);
      }
      btn.appendChild(box);
    };

    HDiagram.VIEW_BAR.forEach((o) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'vb-btn';
      btn.dataset.viewOpt = o.id;
      btn.dataset.generated = '1';
      btn.setAttribute('aria-label', o.tr);
      if (window.HIcons) HIcons.prepend(btn, o.icon);
      tip(btn, o.tr, o.key);
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        HDiagram.toggleViewOption(o.id);
      });
      bar.appendChild(btn);
    });

    /* Taşma düğmesi: çubuğa girmeyen anahtarlar (Izgara, Yapıştır, Ölçüler,
     * Pin Numaraları, Netleri Vurgula, Eleman ID'leri) alt bardaki panelde
     * durur; bu düğme onu açar. Çubuk kısa, panel eksiksizdir. */
    const sep = document.createElement('span');
    sep.className = 'vb-sep';
    sep.dataset.generated = '1';
    bar.appendChild(sep);

    const more = document.createElement('button');
    more.type = 'button';
    more.className = 'vb-btn';
    more.dataset.generated = '1';
    more.setAttribute('aria-label', t('ui.shell.vb.all'));
    if (window.HIcons) HIcons.prepend(more, 'eye');
    tip(more, t('ui.shell.vb.all'));
    more.addEventListener('click', (e) => {
      e.stopPropagation();
      const dd = document.getElementById('ddView');
      if (!dd) return;
      const wasOpen = dd.classList.contains('open');
      document.querySelectorAll('.dropdown.open').forEach((d) => d.classList.remove('open'));
      dd.classList.toggle('open', !wasOpen);
    });
    bar.appendChild(more);

    syncViewUi();
  }

  /* Anahtar durumunu arayüzün TÜM yüzlerine yazar. Panel satırları ve çubuk
   * düğmeleri aynı 'data-view-opt' işaretini taşıdığı için tek geçiş yeter. */
  function syncViewUi() {
    if (!window.HDiagram) return;
    document.querySelectorAll('[data-view-opt]').forEach((node) => {
      const on = HDiagram.getViewOption(node.dataset.viewOpt);
      node.classList.toggle('on', on);
      node.setAttribute('aria-pressed', on ? 'true' : 'false');
      const box = node.querySelector('.vt-box');
      if (box) box.textContent = on ? '✓' : '';
    });
    refreshViewCount();
  }

  /* Anahtar nereden çevrilirse çevrilsin tek noktadan yankılanır. */
  function initViewOptionSync() {
    document.addEventListener('harness:viewopt', (e) => {
      syncViewUi();
      const d = (e && e.detail) || {};
      const opt = window.HDiagram && HDiagram.VIEW_OPTIONS.find((o) => o.id === d.id);
      /* opt.tr ui/diagram.js'in metnidir (başka ajan); yalnız çerçeve burada. */
      if (opt) setStatus(t('ui.shell.status.viewOpt',
        { name: opt.tr, state: t(d.on ? 'ui.shell.state.on' : 'ui.shell.state.off') }));
    });
  }

  /* ================= Arama =================
   *
   * Arama MANTIĞI HDiagram.searchProject() içindedir ve DOM'a dokunmaz;
   * buradaki kod yalnızca katmanı açıp kapatır, sonuçları listeler ve seçilen
   * sonucu kanvasta ortalar. Ctrl+F bilinçli olarak Electron menüsüne
   * accelerator olarak EKLENMEDİ: accelerator metin kutusundayken de tetiklenir
   * ve odak denetimi yapılamaz (bkz. DEVAM.md "bilinen tuzaklar"). */

  let searchRes = null;
  let searchActiveIdx = -1;

  function searchEls() {
    return {
      layer: document.getElementById('searchLayer'),
      input: document.getElementById('searchInput'),
      list: document.getElementById('searchResults'),
      count: document.getElementById('searchCount')
    };
  }

  function isSearchOpen() {
    const l = document.getElementById('searchLayer');
    return !!(l && l.style.display !== 'none');
  }

  let tableSearchClose = null;

  function openTableSearch() {
    const panel = document.getElementById('tab-' + activeTab);
    if (!panel) return;
    const existing = panel.querySelector('#panelFind');
    if (existing) {
      const input = existing.querySelector('input');
      input.dispatchEvent(new Event('input'));
      input.focus();
      input.select();
      return;
    }
    tableSearchClose?.();
    const opener = document.activeElement;
    const bar = document.createElement('div');
    bar.className = 'panel-find';
    bar.id = 'panelFind';
    bar.setAttribute('role', 'search');
    bar.setAttribute('aria-label', t('ui.shell.tableFind.label'));
    const input = document.createElement('input');
    input.type = 'search';
    input.placeholder = t('ui.shell.tableFind.label');
    input.setAttribute('aria-label', input.placeholder);
    const summary = document.createElement('span');
    summary.setAttribute('role', 'status');
    const button = key => {
      const el = document.createElement('button');
      el.type = 'button';
      el.className = 'tbtn';
      el.textContent = t(key);
      return el;
    };
    const next = button('ui.shell.tableFind.next');
    const project = button('ui.shell.tableFind.project');
    const done = button('ui.shell.btn.close');
    let marked = [], cursor = -1;

    function clear() {
      marked.forEach(row => row.classList.remove('panel-find-match', 'panel-find-current'));
      marked = [];
      cursor = -1;
    }
    function scan() {
      clear();
      const query = input.value.trim().toLocaleLowerCase(uiLang());
      const rows = Array.from(panel.querySelectorAll('table tr'))
        .filter(row => row.cells?.length && row.cells[0].tagName !== 'TH' &&
          !row.closest('[hidden]') && !row.closest('details:not([open])'));
      if (query) {
        marked = rows.filter(row => {
          const text = [...row.cells].map(cell =>
            cell.querySelector('input, textarea, select')?.value || cell.textContent).join(' ');
          return text.toLocaleLowerCase(uiLang()).includes(query);
        });
        marked.forEach(row => row.classList.add('panel-find-match'));
      }
      next.disabled = !marked.length;
      summary.textContent = !rows.length ? t('ui.shell.tableFind.empty')
        : query ? t('ui.shell.tableFind.count', {n:marked.length}) : '';
    }
    function advance(dir) {
      if (!marked.length) return;
      marked[cursor]?.classList.remove('panel-find-current');
      cursor = cursor < 0 && dir < 0 ? marked.length - 1 : (cursor + dir + marked.length) % marked.length;
      marked[cursor].classList.add('panel-find-current');
      marked[cursor].scrollIntoView({block:'nearest'});
    }
    function close(restore) {
      clear();
      bar.remove();
      tableSearchClose = null;
      if (restore) opener?.focus?.({preventScroll:true});
    }
    input.addEventListener('input', scan);
    input.addEventListener('keydown', e => {
      if (e.key === 'Enter') { e.preventDefault(); advance(e.shiftKey ? -1 : 1); }
    });
    bar.addEventListener('keydown', e => {
      if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); close(true); }
    });
    next.addEventListener('click', () => advance(1));
    project.addEventListener('click', () => { close(false); openSearch(); });
    done.addEventListener('click', () => close(true));
    tableSearchClose = close;
    bar.append(input, summary, next, project, done);
    panel.prepend(bar);
    scan();
    input.focus();
  }

  function openSearch() {
    tableSearchClose?.(false);
    const e = searchEls();
    if (!e.layer) return;
    if (activeTab !== 'diagram') switchTab('diagram');
    e.layer.style.display = '';
    e.input.focus();
    e.input.select();
    runSearch();
  }

  function closeSearch() {
    const e = searchEls();
    if (!e.layer) return;
    e.layer.style.display = 'none';
    searchRes = null;
    searchActiveIdx = -1;
    if (window.HDiagram && HDiagram.setSearchHighlight) HDiagram.setSearchHighlight(null);
  }

  /* Düz liste — klavye ile gezinmek için sıralı sonuç dizisi */
  function searchFlatItems() {
    const out = [];
    ((searchRes && searchRes.groups) || []).forEach((g) => {
      g.items.forEach((it) => out.push(it));
    });
    return out;
  }

  function runSearch() {
    const e = searchEls();
    if (!e.layer || !window.HDiagram || !HDiagram.searchProject) return;
    const q = e.input.value;
    searchRes = HDiagram.searchProject(currentState, q);
    searchActiveIdx = -1;
    HDiagram.setSearchHighlight(searchRes);

    e.count.textContent = q.trim()
      ? (t('ui.shell.search.count', { n: searchRes.total }) + (searchRes.truncated ? '+' : ''))
      : '';

    e.list.innerHTML = '';
    if (!q.trim()) return;
    if (!searchRes.total) {
      const empty = document.createElement('div');
      empty.className = 'search-empty';
      empty.textContent = t('ui.shell.search.empty', { q: q });
      e.list.appendChild(empty);
      return;
    }

    let idx = 0;
    searchRes.groups.forEach((g) => {
      const head = document.createElement('div');
      head.className = 'search-group-head';
      head.textContent = g.title + ' · ' + g.items.length;
      e.list.appendChild(head);
      g.items.forEach((it) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'search-item';
        b.dataset.idx = String(idx++);
        const label = document.createElement('span');
        label.textContent = it.label;
        const d = document.createElement('span');
        d.className = 'si-detail';
        d.textContent = it.detail || '';
        b.appendChild(label);
        b.appendChild(d);
        b.addEventListener('click', () => pickSearchItem(it));
        e.list.appendChild(b);
      });
    });
  }

  /* Sonucu seçer ve kanvasta ortalar. Arama katmanı açık kalır ki kullanıcı
   * sonuçlar arasında gezinebilsin. */
  function pickSearchItem(it) {
    if (!it) return;
    /* it.label PROJE VERİSİDİR (Ref Des, sinyal adı): yer tutucudan geçer. */
    if (!it.sel) { toast(t('ui.shell.search.noPlace', { label: it.label }), 'warn'); return; }
    if (activeTab !== 'diagram') switchTab('diagram');
    if (HDiagram.focusEntity(it.sel, { attention: true })) setStatus(t('ui.shell.search.at', { label: it.label }));
    else toast(t('ui.shell.search.gone'), 'warn');
  }

  function moveSearchActive(dir) {
    const items = searchFlatItems();
    if (!items.length) return;
    searchActiveIdx = (searchActiveIdx + dir + items.length) % items.length;
    const list = document.getElementById('searchResults');
    Array.prototype.forEach.call(list.querySelectorAll('.search-item'), (b) => {
      const on = Number(b.dataset.idx) === searchActiveIdx;
      b.classList.toggle('active', on);
      if (on && b.scrollIntoView) b.scrollIntoView({ block: 'nearest' });
    });
  }

  /* Arama, arayüze düğme EKLEMEDEN iki yoldan açılır: Ctrl+F ve kanvas sağ tık
   * menüsündeki "Ara…" girdisi (o girdi HApp.openSearch'ü çağırır). */
  function initSearch() {
    const e = searchEls();
    if (!e.layer) return;
    document.getElementById('btnSearchClose').addEventListener('click', closeSearch);

    e.input.addEventListener('input', runSearch);
    e.input.addEventListener('keydown', (ev) => {
      if (ev.key === 'Escape') { ev.preventDefault(); ev.stopPropagation(); closeSearch(); return; }
      if (ev.key === 'ArrowDown') { ev.preventDefault(); moveSearchActive(1); return; }
      if (ev.key === 'ArrowUp') { ev.preventDefault(); moveSearchActive(-1); return; }
      if (ev.key === 'Enter') {
        ev.preventDefault();
        const items = searchFlatItems();
        if (!items.length) return;
        pickSearchItem(items[searchActiveIdx >= 0 ? searchActiveIdx : 0]);
      }
    });
  }

  /* ================= Klavye kısayolları ================= */

  function isTyping(e) {
    const el = e.target;
    if (!el) return false;
    const tag = (el.tagName || '').toLowerCase();
    return tag === 'input' || tag === 'textarea' || tag === 'select' || el.isContentEditable;
  }

  /* ================= Kısayolların TEK yeri burasıdır =================
   *
   * Eskiden masaüstü sürümde Ctrl'lü kısayollar işletim sistemi menüsünün
   * accelerator'larından geliyordu; bu blok da iki kez çalışmasınlar diye
   * `!isElectron` ile kapatılmıştı. O menü artık komut taşımıyor (gerekçe:
   * app/src/main.js menü başlığı) ve dolayısıyla kısayol da kaydetmiyor.
   * Guard kaldırılmasaydı Electron'da Ctrl+S hiçbir şey yapmazdı.
   *
   * Tek yerde toplanmasının ikinci faydası ODAK denetimidir: menü
   * accelerator'ı metin kutusuna yazarken de tetiklenir, odağın nerede
   * olduğunu ayırt edemez. Burada ayırt edilebiliyor (isTyping). */
  function initShortcuts() {
    document.addEventListener('keydown', (e) => {
      const ctrl = e.ctrlKey || e.metaKey;

      if (ctrl && !e.altKey && e.key.toLowerCase() === 'f') {
        if (e.defaultPrevented || document.querySelector('dialog[open]') ||
            Array.from(document.querySelectorAll('.modal-overlay')).some(el => el.style.display !== 'none')) return;
        e.preventDefault();
        if (e.shiftKey || activeTab === 'diagram') openSearch();
        else openTableSearch();
        return;
      }

      if (e.key === 'Escape') {
        /* Açık menü EN ÖNCE kapanır: menü ekranın en üstündeki katmandır,
         * Esc'in altındaki pencereyi kapatması şaşırtıcı olurdu. */
        if (document.querySelector('.dropdown.open')) { closeAllDropdowns(); return; }
        const openOverlay = Array.from(document.querySelectorAll('.modal-overlay'))
          .find((o) => o.style.display !== 'none');
        if (openOverlay) { openOverlay.style.display = 'none'; return; }
        if (isSearchOpen()) { closeSearch(); return; }
        HDiagram.cancelPending();
        return;
      }

      /* ---- Alt + 1…0 : sayfa geçişi ----
       *
       * NEDEN Alt, NEDEN Ctrl DEĞİL
       *   Ctrl+1…9 Chrome ve Edge'de TARAYICI SEKMESİ değiştirir; sayfa bu
       *   tuşları göremez, preventDefault edemez. Uygulama iç ağda tarayıcı
       *   üzerinden de sunulacağı için (WEB-DAGITIM.md) Ctrl'lü bir şema tam
       *   da açılır menünün iki tıklık bedelinin en çok battığı yerde ölü
       *   kalırdı. Alt+rakam Chromium'da serbesttir; Electron'da da serbest,
       *   çünkü işletim sistemi menüsü görünmez ve Alt onu geri getirmiyor
       *   (main.js autoHideMenuBar: false).
       *   Ctrl+0 zaten "ekrana sığdır"; Alt şeması onunla da çakışmaz.
       *
       * NEDEN METİN KUTUSUNDA ÇALIŞMAZ
       *   Windows'ta Alt + rakam tuşları özel karakter girişidir (Alt kodları).
       *   Metin kutusundayken sayfa değiştirmek, hem yazılanı yarıda keser hem
       *   de o girişi bozardı. */
      if (e.altKey && !ctrl && !isTyping(e)) {
        const tab = pageByDigit[e.key];
        if (tab) { e.preventDefault(); switchTab(tab); return; }
      }

      if (ctrl) {
        const k = e.key.toLowerCase();
        if (e.shiftKey && k === 'd') { e.preventDefault(); toggleTheme(); return; }
        if (k === 's') { e.preventDefault(); saveProject(e.shiftKey); return; }
        if (k === 'o') { e.preventDefault(); openProjectDefault(); return; }
        if (k === 'n') { e.preventDefault(); newProject(); return; }
        if (k === 'e') { e.preventDefault(); exportPdf(); return; }
        if (k === 'l' && !e.shiftKey && !e.altKey && activeTab === 'assembly' && !isTyping(e)) {
          e.preventDefault(); doAutoLayout(); return;
        }
        if (e.key === '0') { e.preventDefault(); HDiagram.fitToView(); return; }
        if (k === 'z' || k === 'y') {
          if (e.defaultPrevented || e.altKey || isTyping(e)) return;
          e.preventDefault();
          if (k === 'y' || e.shiftKey) doRedo();
          else doUndo();
          return;
        }
        /* Ctrl+A — yalnızca METİN dalı burada. Kanvas dalı ui/diagram.js'in
         * kendi keydown'ında; "yalnızca blok şema görünürken" koşulu orada
         * zaten var. İkisini de burada yapsaydık aynı seçim iki kez kurulur,
         * biri de yanlış sayfada çalışırdı.
         * Kaldırılan menüde bu komut bir `role` DEĞİLDİ (rol, kanvastayken
         * sayfanın tüm metnini seçerdi); o ayrım burada da korunuyor. */
        if (k === 'a') {
          if (!isTyping(e)) return;
          e.preventDefault();
          doSelectAll();
          return;
        }
      }

      if (isTyping(e)) return;

      if (e.key === 'Delete') {
        if (activeTab === 'diagram' && HDiagram.deleteSelection()) { e.preventDefault(); toast(t('ui.shell.toast.deleted')); }
        return;
      }
      if (e.key === 'F1') { e.preventDefault(); showHelp(); return; }
      if (activeTab === 'diagram' && !ctrl) {
        if (e.key === '+' || e.key === '=') { e.preventDefault(); HDiagram.setZoom(HDiagram.getView().zoom * 1.2); }
        else if (e.key === '-' || e.key === '_') { e.preventDefault(); HDiagram.setZoom(HDiagram.getView().zoom / 1.2); }
      }
    });
  }

  /* Odak bir metin alanındaysa metni, değilse kanvastaki tüm öğeleri seçer. */
  function doSelectAll() {
    const ae = document.activeElement;
    const tag = ae && ae.tagName ? ae.tagName.toLowerCase() : '';
    if (tag === 'input' || tag === 'textarea' || (ae && ae.isContentEditable)) {
      if (ae.select) ae.select();
      return;
    }
    if (activeTab === 'diagram' && HDiagram.selectAll) {
      const n = HDiagram.selectAll();
      toast(t('ui.shell.toast.selected',
        { n: (typeof n === 'number' ? n : HDiagram.getSelections().length) }), null, 1400);
    }
  }

  function doDelete() {
    if (HDiagram.deleteSelection()) toast(t('ui.shell.toast.deleted'));
  }

  function showAbout(event) {
    if (document.getElementById('aboutDialog')) return;
    const opener = event?.currentTarget || document.activeElement;
    const dialog = document.createElement('dialog');
    dialog.id = 'aboutDialog';
    dialog.className = 'modal-box about-dialog';
    dialog.setAttribute('aria-labelledby', 'aboutBrand');
    dialog.innerHTML =
      '<h2 id="aboutBrand" class="about-brand"><img src="brand-lockup.png" alt="' +
      escHtml(HVersion.APP_NAME) + '" /></h2>' +
      '<div class="about-description">' +
      escHtml(t('ui.shell.about.lead')) + ' <b>' + escHtml(HVersion.DISPLAY_VERSION) + '</b><br />' +
      escHtml(t('ui.shell.about.text')) + '</div>' +
      '<div class="modal-actions"><button type="button" data-close>' + escHtml(t('ui.shell.btn.close')) +
      '</button></div>';
    document.body.appendChild(dialog);
    const close = () => dialog.close();
    const closeButton = dialog.querySelector('[data-close]');
    closeButton.addEventListener('click', close);
    dialog.addEventListener('close', () => {
      dialog.remove();
      HDialogKeyboard.restoreFocus(opener, document.getElementById('canvasSvg'));
    }, { once: true });
    dialog.addEventListener('keydown', (event) => {
      event.stopPropagation();
      HDialogKeyboard.trapTab(event, dialog);
    });
    dialog.addEventListener('click', (event) => {
      if (event.target !== dialog) return;
      const bounds = dialog.getBoundingClientRect();
      if (event.clientX < bounds.left || event.clientX > bounds.right ||
          event.clientY < bounds.top || event.clientY > bounds.bottom) close();
    });
    dialog.showModal();
    closeButton.focus();
  }

  /* ================= Menü çubuğu komutları =================
   *
   * Bu harita artık komutların TEK menü kaynağıdır: işletim sistemi menüsü
   * (app/src/main.js) komut taşımıyor, onun köprüsü de kaldırıldı. Menü
   * çubuğu hem Electron'da hem tarayıcıda çalıştığı için taşınabilen yüzey
   * odur; gerekçenin tamamı main.js menü başlığında.
   *
   * Buradaki her satırın klavye karşılığı initShortcuts()'ta, listesi de
   * SHORTCUTS'tadır — üçü birlikte güncellenir. */
  function bindMenubar() {
    const map = {
      mnAntet: openAntet,
      /* Revizyon karşılaştırma: açık projeyi DEĞİŞTİRMEZ, yalnız okur.
         Kip kabuğunu ui/diffui.js kendi kurar, burada bağlanacak DOM yok. */
      mnDiffProject: () => { if (window.HDiffUi) HDiffUi.open(); },
      mnExportPdf: exportPdf,
      mnUndo: doUndo,
      mnRedo: doRedo,
      mnSelectAll: doSelectAll,
      mnDelete: doDelete,
      mnFind: openSearch,
      mnAutoLayout: doAutoLayout,
      mnFit: () => HDiagram.fitToView(),
      mnZoomIn: () => HDiagram.setZoom(HDiagram.getView().zoom * 1.2),
      mnZoomOut: () => HDiagram.setZoom(HDiagram.getView().zoom / 1.2),
      mnTheme: toggleTheme,
      mnReduceMotion: () => window.HMotion?.toggle(),
      mnAbout: showAbout,
      btnLibraryManager: () => openLibrary(null)
    };
    Object.keys(map).forEach((id) => {
      const el = document.getElementById(id);
      if (el) el.addEventListener('click', map[id]);
    });
    const motionButton = document.getElementById('mnReduceMotion');
    const updateMotion = () => {
      motionButton?.setAttribute('aria-checked', String(!!window.HMotion?.reduced()));
      if (motionButton) motionButton.disabled = !!window.HMotion?.reduced() && !window.HMotion?.manual();
    };
    window.HMotion?.preference.addEventListener('change', updateMotion);
    updateMotion();

    /* Kütüphane sekmesine doğrudan açan kısa yollar. Sekme kimlikleri
     * ui/library.js TABS listesinden gelir; buradaki data-dd-lib değeri
     * tanınmazsa yönetici varsayılan sekmeyle açılır (sessiz kırılma yerine
     * çalışan bir pencere). */
    document.querySelectorAll('#menubar [data-dd-lib]').forEach((el) => {
      el.addEventListener('click', () => openLibrary(el.dataset.ddLib));
    });

    /* Görünüm anahtarları paneli alt bardadır; menü satırı onu açar. Olayın
     * yayılması DURDURULUR: yayılırsa belgeye bağlı "her tıkta menüleri kapat"
     * dinleyicisi az önce açtığımız paneli hemen kapatırdı. */
    const viewOpts = document.getElementById('mnViewOpts');
    if (viewOpts) {
      viewOpts.addEventListener('click', (e) => {
        e.stopPropagation();
        closeMenubar();
        const dd = document.getElementById('ddView');
        if (dd) dd.classList.add('open');
      });
    }
  }

  /* KALDIRILDI: initMenuBridge().
   *
   * İşletim sistemi menüsünden gelen 'menu:command' / 'menu:tab' iletilerini
   * buradaki işleyicilere bağlıyordu. O menü artık komut taşımadığı için
   * (gerekçe: app/src/main.js menü başlığı) kanala GÖNDEREN kalmadı; köprü
   * hiç çağrılmayan bir dinleyici olurdu. Ölü kod bırakmak yerine preload'daki
   * karşılığıyla (onMenuCommand / onMenuTab) birlikte silindi.
   *
   * Taşıdığı komutların hepsi duruyor ve hepsine iki yoldan ulaşılıyor:
   * menü çubuğu satırı (bindMenubar / index.html #menubar) ve klavye kısayolu
   * (initShortcuts). Kaybolan komut yok. */

  const SHORTCUTS = [
    ['Ctrl + N', 'Yeni proje'],
    ['Ctrl + O', 'Proje aç'],
    ['Ctrl + S', 'Kaydet'],
    ['Ctrl + Shift + S', 'Farklı kaydet'],
    ['Ctrl + E', 'PDF dışa aktar'],
    ['Ctrl + Z / Ctrl + Y', 'Geri al / yinele'],
    ['Ctrl + A', 'Tümünü seç'],
    ['Ctrl + L', 'Otomatik yerleşim'],
    /* Sayfa geçişi Ctrl+1…6 iken Alt+1…0 oldu: artık ON sayfanın hepsi
       kapsanıyor ve tuşlar tarayıcı sürümünde de çalışıyor (Ctrl+rakam'ı
       Chrome kendi sekmeleri için ayırıyor). Gerekçe initShortcuts()'ta. */
    ['Alt + 1…0', 'Sayfalar arasında geçiş (menüdeki sırayla)'],
    ['Ctrl + 0', 'Çizimi ekrana sığdır'],
    ['Ctrl + Shift + D', 'Açık / koyu tema'],
    ['Ctrl + F', 'Blok şemada / kablajda ara'],
    ['F1', 'Bu pencere — klavye kısayolları'],
    ['Delete', 'Seçili öğeyi sil'],
    ['Esc', 'Kablo çizimini / pencereyi iptal et'],
    ['+ / −', 'Yakınlaştır / uzaklaştır'],
    ['Fare tekerleği', 'Yakınlaştır'],
    ['Sağ tuşla sürükle', 'Kanvası kaydır'],
    ['Pine tıkla → hedefe tıkla', 'Kablo çiz']
  ];

  /* ---- Kısayol metinlerinin çevirisi ----
   *
   * TÜRKÇESİ YUKARIDAKİ LİSTEDEN ÜRETİLİR, sözlüğe ikinci bir Türkçe kopya
   * YAZILMAZ. İki kopya olsaydı biri değiştiğinde yardım ekranı ile sözlük
   * sessizce ayrışır ve hangisinin doğru olduğu belli olmazdı. Üstelik bu
   * liste yalnız ekran metni değil, bir SÖZLEŞMEDİR: tests/menubridge-test.js
   * onu okuyup her satırın gerçekten bir işleyicisi olduğunu sınıyor.
   *
   * ANAHTAR TUŞ DİZİSİNDEN TÜRETİLMEZ: '+ / −' gibi satırlar okunabilir bir
   * ada dönüşmez (slug boş kalır), 'Fare tekerleği' ise Türkçe bir anahtar
   * üretirdi. Bu yüzden eşleme açıkça yazılıyor; eksik satırı hem konsol
   * uyarısı hem tests/i18n-shell-test.js yakalar. */
  const SHORTCUT_ID = {
    'Ctrl + N': 'new',
    'Ctrl + O': 'open',
    'Ctrl + S': 'save',
    'Ctrl + Shift + S': 'saveAs',
    'Ctrl + E': 'exportPdf',
    'Ctrl + Z / Ctrl + Y': 'undoRedo',
    'Ctrl + A': 'selectAll',
    'Ctrl + L': 'autoLayout',
    'Alt + 1…0': 'pages',
    'Ctrl + 0': 'fit',
    'Ctrl + Shift + D': 'theme',
    'Ctrl + F': 'find',
    'F1': 'help',
    'Delete': 'del',
    'Esc': 'cancel',
    '+ / −': 'zoom',
    'Fare tekerleği': 'wheel',
    'Sağ tuşla sürükle': 'pan',
    'Pine tıkla → hedefe tıkla': 'drawWire'
  };

  /* Sol sütunu TUŞ DEĞİL Türkçe cümle olan satırlar: onların sol sütunu da
   * çevrilmeli. Tuş adları ('Ctrl + N') çevrilmez — klavyede öyle yazıyor. */
  const MOUSE_ROWS = { wheel: 1, pan: 1, drawWire: 1 };

  function shortcutKey(k) { return 'ui.shell.sc.' + (SHORTCUT_ID[k] || 'tanimsiz'); }

  function shortcutLabel(k) {
    const id = SHORTCUT_ID[k];
    return (id && MOUSE_ROWS[id]) ? t('ui.shell.sck.' + id) : k;
  }

  (function registerShortcutTexts() {
    const tr = {};
    SHORTCUTS.forEach(([k, desc]) => {
      const id = SHORTCUT_ID[k];
      if (!id) { try { console.warn('[i18n] kısayol satırı anahtarsız: ' + k); } catch (e) { /* yoksay */ } return; }
      tr['ui.shell.sc.' + id] = desc;
      if (MOUSE_ROWS[id]) tr['ui.shell.sck.' + id] = k;
    });
    const en = {
      'ui.shell.sc.new': 'New project',
      'ui.shell.sc.open': 'Open project',
      'ui.shell.sc.save': 'Save',
      'ui.shell.sc.saveAs': 'Save as',
      'ui.shell.sc.exportPdf': 'Export PDF',
      'ui.shell.sc.undoRedo': 'Undo / redo',
      'ui.shell.sc.selectAll': 'Select all',
      'ui.shell.sc.autoLayout': 'Auto layout',
      'ui.shell.sc.pages': 'Switch pages (in menu order)',
      'ui.shell.sc.fit': 'Fit drawing to screen',
      'ui.shell.sc.theme': 'Light / dark theme',
      'ui.shell.sc.find': 'Search the block diagram / harness',
      'ui.shell.sc.help': 'This window — keyboard shortcuts',
      'ui.shell.sc.del': 'Delete selection',
      'ui.shell.sc.cancel': 'Cancel wire drawing / close window',
      'ui.shell.sc.zoom': 'Zoom in / out',
      'ui.shell.sc.wheel': 'Zoom',
      'ui.shell.sc.pan': 'Pan the canvas',
      'ui.shell.sc.drawWire': 'Draw a wire',
      'ui.shell.sck.wheel': 'Mouse wheel',
      'ui.shell.sck.pan': 'Drag with right button',
      'ui.shell.sck.drawWire': 'Click a pin → click the target'
    };
    /* Yerel harita da beslenir: HI18n hiç yüklenmemişse yardım ekranı yine
     * Türkçe çalışmalı (bkz. dosya başındaki t() sarmalayıcısı). */
    Object.keys(tr).forEach((k) => { TR[k] = tr[k]; });
    Object.keys(en).forEach((k) => { EN[k] = en[k]; });
    if (window.HI18n) HI18n.register({ tr: tr, en: en });
  })();

  function showHelp() {
    let rows = '';
    SHORTCUTS.forEach(([k]) => {
      rows += '<tr><td style="white-space:nowrap;font-weight:600">' + escHtml(shortcutLabel(k)) +
        '</td><td>' + escHtml(t(shortcutKey(k))) + '</td></tr>';
    });

    /* Görünüm anahtarı kısayolları listeden ÜRETİLİR; yeni bir anahtar
     * eklendiğinde yardım ekranı kendiliğinden güncellenir. Bu tuşlar
     * yalnızca Blok Şema etkinken ve metin kutusuna yazılmıyorken çalışır. */
    const viewKeys = ((window.HDiagram && HDiagram.VIEW_OPTIONS) || []).filter((o) => o.key);
    if (viewKeys.length) {
      rows += '<tr><td colspan="2" style="padding-top:12px;font-weight:700;color:var(--fg-muted)">' +
        escHtml(t('ui.shell.help.viewKeys')) + '</td></tr>';
      viewKeys.forEach((o) => {
        rows += '<tr><td style="white-space:nowrap;font-weight:600">' + escHtml(o.key) +
          '</td><td>' + escHtml(o.tr) + '</td></tr>';
      });
    }
    const overlay = document.createElement('div');
    overlay.className = 'modal-overlay';
    overlay.innerHTML = '<div class="modal-box" style="width:520px">' +
      '<h2>' + escHtml(t('ui.shell.help.title')) + '</h2>' +
      '<table class="mini-table"><tbody>' + rows + '</tbody></table>' +
      '<div class="modal-actions"><button data-close>' + escHtml(t('ui.shell.btn.close')) +
      '</button></div></div>';
    document.body.appendChild(overlay);
    const close = () => overlay.remove();
    overlay.querySelector('[data-close]').addEventListener('click', close);
    overlay.addEventListener('mousedown', (e) => { if (e.target === overlay) close(); });
  }

  function doUndo() {
    if (HHistory.undo()) { toast(t('ui.shell.toast.undone'), null, 1400); }
  }
  function doRedo() {
    if (HHistory.redo()) { toast(t('ui.shell.toast.redone'), null, 1400); }
  }

  /* ================= Tema ================= */

  function toggleTheme() {
    /* Değişken adı 'theme': t() artık çeviri işlevidir, gölgelenmemeli. */
    const theme = HTheme.toggle();
    updateThemeButton();
    renderActiveTab();
    toast(t(theme === 'dark' ? 'ui.shell.toast.themeDark' : 'ui.shell.toast.themeLight'), null, 1400);
  }

  function updateThemeButton() {
    const b = document.getElementById('btnTheme');
    if (!b || !window.HIcons) return;
    b.innerHTML = HIcons.svg(HTheme.get() === 'dark' ? 'sun' : 'moon');
    b.title = t(HTheme.get() === 'dark' ? 'ui.shell.btn.toLight' : 'ui.shell.btn.toDark');
  }

  /* ================= HTML'deki sabit metinler =================
   *
   * YÖNTEM: `data-i18n` öznitelikleri + TEK tazeleme geçişi (applyI18nDom).
   *
   * REDDEDİLEN ALTERNATİF — app.js'ten tek tek atama
   *   `document.getElementById('mnUndo').textContent = t('…')` biçiminde ~90
   *   satır. Ölçüt "dil değişince TEK çağrıyla hepsi tazelenebilmeli" idi ve
   *   bu yol onu ancak elle yazılmış 90 satırlık bir tazeleme işleviyle
   *   sağlıyor: yeni bir menü satırı eklendiğinde o listeye eklenmeyi unutmak
   *   SESSİZ bir kusurdur — satır ilk dilde doğru görünür, dil değişince
   *   Türkçe kalır. Üstelik her metin için bir de id uydurmak gerekirdi
   *   (bugün id'siz olan onlarca etiket var).
   *
   * SEÇİLEN YOLUN GEREKÇESİ
   *   - Metin, onu gösteren düğümün YANINDA duruyor; anahtar HTML'de görünür.
   *   - Tazeleme tek geçiş: `[data-i18n]` seç, çöz, yaz. Yeni satır özniteliği
   *     taşıdığı anda kendiliğinden kapsanır.
   *   - HTML'de KAYNAK Türkçe metin DURUYOR: betikler hiç çalışmasa bile
   *     (dosya yolu hatası, eski tarayıcı) ekran boş değil, v2.13'teki gibi
   *     Türkçedir. Anahtar adı yazan bir arayüz teslim edilemez.
   *   - tests/i18n-shell-test.js index.html'deki her görünür metnin bir
   *     data-i18n taşıdığını sınıyor; "çevirdim" demek ile çevirmek arasındaki
   *     farkı yakalayan asıl bekçi budur.
   *
   * SADECE İLK METİN DÜĞÜMÜ değiştirilir, textContent DEĞİL: satırların içinde
   * simge <svg>'si, kısayol rozeti (<span class="dd-key">) ve <input> gibi
   * KARDEŞ düğümler var; textContent yazmak onları silerdi. */

  function firstTextNode(el) {
    const kids = el.childNodes || [];
    for (let i = 0; i < kids.length; i++) {
      if (kids[i].nodeType === 3 && String(kids[i].nodeValue).trim()) return kids[i];
    }
    return null;
  }

  const I18N_ATTRS = [
    ['data-i18n-title', 'title'],
    ['data-i18n-ph', 'placeholder'],
    ['data-i18n-aria', 'aria-label']
  ];

  function applyI18nDom(root) {
    const scope = root || document;
    Array.prototype.forEach.call(scope.querySelectorAll('[data-i18n]'), (el) => {
      const text = t(el.getAttribute('data-i18n'));
      const node = firstTextNode(el);
      if (!node) { el.appendChild(document.createTextNode(text)); return; }
      /* Kaynak metnin çevresindeki boşluk KORUNUR: "Proje Adı <input>"
       * satırında etiketle kutu arasındaki tek boşluk yerleşimin parçasıdır. */
      const raw = String(node.nodeValue);
      node.nodeValue = (raw.match(/^\s*/) || [''])[0] + text + (raw.match(/\s*$/) || [''])[0];
    });
    I18N_ATTRS.forEach(([attr, target]) => {
      Array.prototype.forEach.call(scope.querySelectorAll('[' + attr + ']'), (el) => {
        el.setAttribute(target, t(el.getAttribute(attr)));
      });
    });
    /* Belgenin dil özniteliği: ekran okuyucu ve tarayıcı yazım denetimi bunu
     * okur. Arayüz dilini takip eder, BELGE dilini değil — bu ekranın dilidir. */
    if (document.documentElement) document.documentElement.lang = uiLang();
  }

  /* ================= Dil seçicileri =================
   *
   * İKİSİ AYRI YERDEDİR VE BU BİLEREKTİR (core/i18n.js başlığı, bölüm 1):
   *
   *   ARAYÜZ DİLİ → Görünüm menüsü. Kişisel tercihtir, localStorage'da durur,
   *     projeye yazılmaz. Görünüm menüsünde durmasının sebebi orada zaten aynı
   *     cinsten bir ayarın olmasıdır: açık/koyu tema. İkisi de "bu makinede
   *     ekran nasıl görünsün" sorusunun cevabı; ikisi de projeyi kirletmez.
   *     REDDEDİLEN YER — Dosya menüsü: orası PROJEYE dokunan komutların yeri;
   *     dil oraya konsaydı kullanıcı arayüz dilini değiştirmenin belgeyi de
   *     etkilediğini sanırdı ki bu tam da kaçınmak istediğimiz karışıklık.
   *
   *   BELGE DİLİ → Antet kipi. Proje verisidir (state.meta.docLang), dosyayla
   *     taşınır, revizyonla gider. Antet belgenin KİMLİK alanlarının yeridir
   *     (parça no, CAGE, gizlilik derecesi); belgenin dili de o kimliğin
   *     parçasıdır. Değiştirmek projeyi KİRLETİR (onEdit) — çünkü kaydedilmesi
   *     gereken bir değişikliktir.
   *
   * İki ayrı yerde durmaları kullanıcıya farkı ANLATAN ilk şeydir; ikisinin
   * yanında core/i18n.js'in hazır yardım metinleri (lang.ui.help / lang.doc.help)
   * de yazılı. Yeni bir yardım metni YAZILMADI: aynı cümleyi iki dosyada iki
   * kez yazmak, biri düzeltilince ötekini bayat bırakır. */

  function langName(id) {
    /* Dil adı KENDİ dilinde yazılır (Türkçe / English). Arayüz dili ne olursa
     * olsun kullanıcı kendi dilini listede tanıyabilmeli — İngilizce arayüzde
     * "Turkish" yazsaydı Türkçe bilen ama İngilizce bilmeyen operatör geri
     * dönüş yolunu bulamazdı. */
    const rec = ((window.HI18n && HI18n.LANGS) || []).find((l) => l.id === id);
    return rec ? rec.native : id;
  }

  function buildUiLangMenu() {
    const host = document.getElementById('uiLangList');
    if (!host) return;
    host.innerHTML = '';
    const langs = (window.HI18n && HI18n.LANGS) || [];
    const cur = uiLang();
    langs.forEach((l) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'dropdown-item lang-item' + (l.id === cur ? ' lang-active' : '');
      b.dataset.uiLang = l.id;
      const mark = document.createElement('span');
      mark.className = 'lang-check';
      mark.textContent = l.id === cur ? '✓' : '';
      const name = document.createElement('span');
      name.textContent = l.native;
      b.appendChild(mark);
      b.appendChild(name);
      /* Menüyü kapatma bağlayıcısı initDropdowns() içinde yalnızca AÇILIŞTA
       * var olan satırlara kuruluyor; bu satırlar sonradan üretiliyor. */
      b.addEventListener('click', () => { closeMenubar(); setUiLanguage(l.id); });
      host.appendChild(b);
    });
  }

  /* Dil değişiminin TEK giriş noktası. Sayfa YENİLENMEZ: yenileme açık projeyi,
   * seçimi, yakınlaştırmayı ve kaydedilmemiş işi riske atardı — dil değiştirmek
   * gibi geri alınabilir bir tercihin bedeli olamaz. */
  function setUiLanguage(id) {
    if (!window.HI18n || !HI18n.setUiLang) return;
    if (id === uiLang()) return;
    HI18n.setUiLang(id);            /* dinleyici zinciri refreshShellTexts'i çağırır */
  }

  /* Dil değişince YENİDEN ÇİZİLECEKLER. Statik HTML tek geçişte tazelenir;
   * geri kalanı JS ile yazılmış metinlerdir ve kendi üreticileri yeniden
   * çağrılır. Kütüphane ve karşılaştırma kipleri KENDİ dinleyicilerini kurar
   * (metinleri onların dosyasında). */
  function refreshShellTexts() {
    applyI18nDom(document);
    updateThemeButton();
    updatePageButton();
    updatePageStrip();
    buildUiLangMenu();
    refreshDocLangSelect();
    refreshMetaFields();
    refreshDirtyIndicator();
    updateAutosavePill();
    refreshStats();
    renderRecentMenu();
    buildAddMenu();
    buildViewMenu();
    buildViewBar();
    if (document.getElementById('revisionEditor')) renderRevisionEditor();
    if (isSearchOpen()) runSearch();
    renderActiveTab();
    /* Durum çubuğunda o an duran cümle geçmiş bir olayın metnidir; onu hedef
     * dile çevirmenin yolu yok (hangi olaydı bilinmiyor). Bayat bir cümle
     * bırakmak yerine dil değişiminin kendisi yazılıyor — ve aynı satırda
     * belge dilinin DEĞİŞMEDİĞİ söyleniyor, çünkü kullanıcının bu noktada
     * sorduğu asıl soru odur. */
    setStatus(t('ui.shell.status.langChanged', { lang: langName(uiLang()) }));
  }

  /* ---- Belge dili (antet kipindeki açılır liste) ---- */

  function refreshDocLangSelect() {
    const sel = document.getElementById('metaDocLang');
    if (!sel) return;
    const langs = (window.HI18n && HI18n.LANGS) || [];
    const cur = (window.HI18n && HI18n.docLangOf) ? HI18n.docLangOf(currentState) : 'tr';
    sel.innerHTML = '';
    langs.forEach((l) => {
      const opt = document.createElement('option');
      opt.value = l.id;
      /* Liste ARAYÜZ dilinde okunur ("İngilizce" / "English"): kullanıcı
       * belgenin hangi dilde basılacağını kendi dilinde seçer. */
      opt.textContent = t('lang.name.' + l.id) + ' (' + l.native + ')';
      sel.appendChild(opt);
    });
    sel.value = cur;
  }

  function bindDocLang() {
    const sel = document.getElementById('metaDocLang');
    if (!sel) return;
    sel.addEventListener('change', () => {
      currentState.meta.docLang = sel.value;
      /* PROJE VERİSİ değişti: onEdit projeyi kirletir ve geçmişe adım ekler.
       * Arayüz dili için bu YAPILMAZ — o kişisel tercihtir, projeye yazılmaz.
       * İki seçicinin kodu da bu satırda ayrışıyor. */
      onEdit('antet');
      setStatus(t('ui.shell.antet.docLangSet', { lang: t('lang.name.' + sel.value) }));
    });
  }

  /* ================= Başlatma ================= */

  /* data-icon taşıyan her düğme / sekme için simgeyi başa ekler. */
  function applyIcons() {
    if (!window.HIcons) return;
    document.querySelectorAll('[data-icon]').forEach((el) => {
      if (el.querySelector('svg.icn')) return;
      HIcons.prepend(el, el.dataset.icon);
    });
  }

  function applyVersionBadge() {
    const n = document.getElementById('brandName');
    const v = document.getElementById('brandVer');
    if (n) n.textContent = HVersion.APP_NAME;
    if (v) v.textContent = 'v' + HVersion.DISPLAY_VERSION;
    document.title = HVersion.full();
  }

  function init() {
    HTheme.init();
    /* Metinler EN ÖNCE yerleşir: simgeler, düğme bağları ve ilk çizim hepsi
     * ekrandaki metni okuyup kopyalayabiliyor (updatePageButton menü satırının
     * adını alıyor). Sonraya bırakılsaydı ilk karede yanlış dil görünürdü. */
    applyI18nDom(document);
    applyIcons();
    updateThemeButton();
    applyVersionBadge();
    bindMetaFields();
    bindDocLang();
    buildUiLangMenu();
    /* Dil değişince sayfa YENİLENMEZ, arayüz yeniden çizilir. Dinleyici tek
     * yerde: her modül kendi metnini kendi tazeler (ui/library.js ve
     * ui/diffui.js de aynı olaya kendi abone oluyor). */
    if (window.HI18n && HI18n.onUiLangChange) HI18n.onUiLangChange(refreshShellTexts);

    /* Sayfa menüsü: satırların tıklaması ve Alt+rakam eşlemesi burada kurulur
     * (eski sekme çubuğunun yerine geçen menü — index.html #ddPage). */
    initPageMenu();

    document.getElementById('btnNew').addEventListener('click', newProject);
    /* Sunucu kipinde "Aç" sunucudaki proje listesini gösterir; diskten açma
       yolu kapanmadı ama artık ikinci sıradadır — projelerin asıl evi
       sunucudur. Sunucu yoksa davranış aynen eskisi gibi kalır. */
    updateProjectFileMenu();
    document.getElementById('btnOpen').addEventListener('click', openProjectDefault);
    document.getElementById('btnSave').addEventListener('click', () => saveProject(false));
    document.getElementById('btnSaveAs').addEventListener('click', () => saveProject(true));
    document.getElementById('btnOpenLocal').addEventListener('click', openProject);
    document.getElementById('btnDownloadProject').addEventListener('click', downloadProject);
    document.getElementById('btnExportPdf').addEventListener('click', exportPdf);
    document.getElementById('btnTheme').addEventListener('click', toggleTheme);

    /* Listeyi temizleme: kullanıcı hangi projeleri açtığını göstermek
     * istemeyebilir (paylaşılan makine, sunum). Onay sorulmaz — yıkıcı değil,
     * yalnızca bir kolaylık listesi siliniyor ve dosyalara dokunulmuyor. */
    const clearRecentBtn = document.getElementById('btnClearRecent');
    if (clearRecentBtn) {
      clearRecentBtn.addEventListener('click', () => {
        writeRecent([]);
        renderRecentMenu();
        toast(t('ui.shell.toast.recentCleared'), null, 1800);
      });
    }

    const helpBtn = document.getElementById('btnHelp');
    if (helpBtn) helpBtn.addEventListener('click', showHelp);

    document.getElementById('btnCloseInspector')?.addEventListener('click', () => {
      HDiagram.setSelection(null);
      document.getElementById('canvasSvg').focus({ preventScroll: true });
    });
    document.getElementById('btnUndo').addEventListener('click', doUndo);
    document.getElementById('btnRedo').addEventListener('click', doRedo);
    /* Otomatik yerleşim: durum metnini ve geri alma adımını HDiagram.autoArrange
     * kendisi yönetir; burada yalnızca düğme bağlanır. */
    const autoBtn = document.getElementById('btnAutoLayout');
    if (autoBtn) autoBtn.addEventListener('click', () => HDiagram.autoArrange());
    document.getElementById('btnCancelWire').addEventListener('click', () => HDiagram.cancelPending());

    document.getElementById('btnZoomIn').addEventListener('click', () => HDiagram.setZoom(HDiagram.getView().zoom * 1.2));
    document.getElementById('btnZoomOut').addEventListener('click', () => HDiagram.setZoom(HDiagram.getView().zoom / 1.2));
    document.getElementById('btnZoomFit').addEventListener('click', () => HDiagram.fitToView());

    /* Izgara ve yapıştırma artık alt bardaki Görünüm panelinde
     * (HDiagram.VIEW_OPTIONS içinde showGrid / snapToGrid). */

    if (window.HLibraryUi) HLibraryUi.init();
    if (window.HLibraryXMLUi) HLibraryXMLUi.init();
    if (window.HYonetim) HYonetim.init();
    /* getState AÇIK bağlanır: modül bağsız kalırsa HApp.getState()'e düşüyor,
       ama o dolaylı yol bağın koptuğunu gizler. */
    if (window.HDiffUi) HDiffUi.init({ getState });
    bindMenubar();
    initDropdowns();
    applyIcons();
    initShortcuts();
    initSearch();

    const antetOverlay = document.getElementById('antetModalOverlay');
    document.getElementById('btnAntet').addEventListener('click', openAntet);
    document.getElementById('btnAddRevision').addEventListener('click', () => {
      currentState.revisionHistory.push({
        id: HSchema.nextId('rev'), no: '', date: new Date().toISOString().slice(0, 10),
        bs: '', tr: '', description: ''
      });
      onEdit('revizyon-ekle'); renderRevisionEditor();
    });
    document.getElementById('btnAddMfgNote').addEventListener('click', () => {
      currentState.manufacturingNotes.push('');
      onEdit('not-ekle'); renderMfgNotesEditor();
    });
    document.getElementById('btnAntetClose').addEventListener('click', () => { antetOverlay.style.display = 'none'; });
    antetOverlay.addEventListener('mousedown', (e) => { if (e.target === antetOverlay) antetOverlay.style.display = 'none'; });

    HDiagram.init({
      svg: document.getElementById('canvasSvg'),
      getState, onChange, onEdit,
      onSelectionChange: () => {
        if (window.HInspector) HInspector.render();
        window.HMotion?.reveal(document.getElementById('inspector')?.firstElementChild);
      }
    });
    HInspector.init({ container: document.getElementById('inspector'), getState, onChange, onEdit });
    HFaces.init({ container: document.getElementById('facesPanel'), getState, onChange, onEdit });
    HCrimp.init({ container: document.getElementById('crimpPanel'), getState, onChange, onEdit });
    HDrcUi.init({ container: document.getElementById('drcPanel'), getState, onChange, onEdit });
    HNotes.init({ container: document.getElementById('notesPanel'), getState, onChange, onEdit });
    HBom.init({ container: document.getElementById('bomPanel'), getState, onChange, onEdit });
    HTestPlan.init({ container: document.getElementById('testplanPanel'), getState, onChange, onEdit });
    /* Cirris sayfası projeyi yalnızca OKUR (hesap ve denetim); onChange/onEdit
     * yine de kalıp gereği verilir. Parametreleri localStorage'da tutar. */
    HCirrisUi.init({ container: document.getElementById('cirrisPanel'), getState, onChange, onEdit });
    window.HBenchUi?.init({
      container: document.getElementById('benchPanel'), getState,
      onChange: commitBenchRecord, onEdit: commitBenchRecord
    });

    HHistory.init({
      getState,
      applyState,
      onUpdate: refreshHistoryButtons
    });

    /* Görünüm anahtarları HDiagram kurulduktan sonra üretilir (liste oradan
     * gelir ve durum localStorage'dan okunur). Önce olay dinleyicisi kurulur:
     * panel ve çubuk kendi durumlarını ondan alıyor. */
    initViewOptionSync();
    buildViewMenu();
    buildViewBar();

    /* KALDIRILDI: window.addEventListener('resize', moveTabIndicator) ve
       moveTabIndicator() çağrısı. Gösterge şeridi sekme çubuğuna aitti;
       çubuk açılır menüye dönüşünce ölçülecek bir sekme kalmadı. Etkin
       sayfayı artık menü düğmesinin kendi metni gösteriyor. */

    /* SUNUCU KİPİNDE açılış BOŞ bir projedir — "Farklı Kaydet → yeni proje"
     * seçmiş gibi. Örnek proje yalnızca tek kullanıcı kipinde (Electron /
     * dosyadan açılış) yüklenir; orada onboarding değeri var, sunucuda ise
     * kullanıcı kendi işini açacak. */
    if (window.HSunucu && HSunucu.acik()) {
      loadState(HSchema.createEmpty(), null);
      setStatus(t('ui.shell.status.bosProje'));
    } else {
      loadState(HDemo.build(), null);
      setStatus(t('ui.shell.status.demoLoaded'));
    }

    /* Otomatik kayıt EN SONDA kurulur: kurtarma kipi, örnek proje yüklendikten
     * sonra açılmalı ki kullanıcı "Yoksay" derse arkasında çalışan bir ekran
     * bulsun. initAutosave() eşzamansızdır ve BEKLENMEZ — açılışı bir dosya
     * okumasına bağlamak, disk yavaşsa uygulamayı donmuş gösterirdi. */
    renderRecentMenu();
    initAutosave();
  }

  window.HApp = {
    toast, getState, renderActiveTab, renderAll, switchTab, openSearch, closeSearch,
    openConnectionTrace, openWireJourney, openCutList: () => openBomSection('bomCutList'),
    editWireStrip(wireId) {
      switchTab('diagram');
      HDiagram.focusEntity({ type: 'wire', id: wireId }, { attention: true });
      const field = document.getElementById('wire-strip-endA') || document.getElementById('wire-strip-endB');
      field?.focus();
      field?.select?.();
    },
    editGroupCover(wireId, groupId) {
      switchTab('diagram');
      HDiagram.focusEntity({ type: 'wire', id: wireId }, { attention: true });
      document.getElementById('group-sleeve-' + groupId)?.focus();
    },
    changeAssemblyOrientation(conn, orientation) {
      if (HSchema.setAssemblyDirection(currentState, 'connector:' + conn.id, orientation))
        commitAssemblyLayout('montaj-konektor-yonu');
      assemblyFocusRef = conn.refDes;
      switchTab('assembly');
    },
    /* Denetçideki "Kütüphanede göster" bağlantısı buradan geçer — ui/inspector.js
     * HLibraryUi'yi doğrudan çağırmasın diye kabuk üzerinden veriliyor. */
    openLibrary,
    /* Sabit metinlerin TEK tazeleme kapısı. Dışa veriliyor çünkü (1) sonradan
     * DOM'a eklenen bir parça da data-i18n taşıyorsa aynı geçişten geçmeli,
     * (2) tests/i18n-shell-test.js gerçek işlevi sınıyor — kaynak metnini
     * regex'le yoklayan bir test, çevirinin ÇALIŞTIĞINI değil YAZILDIĞINI
     * ölçerdi. */
    applyI18nDom
  };

  /* Açılış: ÖNCE sunucu yoklanır, SONRA arayüz kurulur.
   *
   * Sıra önemli. data/library.js açılışta "sunucu kipi açık mı" diye soruyor;
   * kütüphane çizildikten sonra cevap gelirse ekranda önce yerel kütüphane
   * görünür, sonra sessizce değişir — kullanıcı neye baktığını bilemez.
   *
   * Sunucu yoksa baslat() zaten hemen false döner ve hiçbir şey değişmez:
   * Electron'da ve dosyadan açılışta bugünkü davranış aynen sürer. */
  document.addEventListener('DOMContentLoaded', function () {
    if (!window.HSunucu) { init(); return; }
    HSunucu.baslat().then(function (sonuc) {
      if (sonuc === 'giris') { girisEkraniGoster(); return; }
      init();
      if (sonuc === 'acik') {
        sunucuKipiBildir();
        yonetimMenusunuAyarla();
        girisDurumunuAyarla();
      }
    }, function () { init(); });
  });

  /* ================= Giriş ekranı =================
   *
   * Yalnızca SUNUCU KİPİNDE ve giriş yapılmamışken gösterilir (baslat()
   * 'giris' döndürür). Uygulamanın geri kalanı kurulmaz; başarılı girişten
   * sonra sayfa yeniden yüklenir ve bootstrap temiz baştan çalışır. */
  function girisEkraniGoster() {
    document.body.classList.add('giris-kipi');
    var o = document.createElement('div');
    o.className = 'giris-overlay';
    document.body.appendChild(o);

    var kayitKipi = false;         // false: giriş, true: kayıt
    var kimlikKipi = 'yerel';      // 'yerel' | 'ldap' | 'karma' — sunucudan gelir

    function ciz(kayitAyari) {
      var kayitVar = kayitAyari && kayitAyari !== 'kapali';
      o.innerHTML =
        '<form class="giris-kutu" autocomplete="on">' +
        '  <div class="giris-marka">' + (window.HVersion ? HVersion.APP_NAME : 'EHSİM Harness Designer') + '</div>' +
        '  <h1>' + t(kayitKipi ? 'ui.shell.giris.kayitBaslik' : 'ui.shell.giris.baslik') + '</h1>' +
        (kayitKipi
          ? '  <label>' + t('ui.shell.giris.adSoyad') +
            '    <input id="gAd" type="text" autocomplete="name" required></label>'
          : '') +
        '  <label>' + t('ui.shell.giris.kullanici') +
        '    <input id="gKul" type="text" autocomplete="username" autocapitalize="none" spellcheck="false" required></label>' +
        '  <label>' + t('ui.shell.giris.parola') +
        '    <input id="gPar" type="password" autocomplete="' + (kayitKipi ? 'new-password' : 'current-password') + '" required></label>' +
        '  <div class="giris-hata" id="gHata" hidden></div>' +
        '  <div class="giris-bilgi" id="gBilgi" hidden></div>' +
        '  <button type="submit" id="gGonder">' + t(kayitKipi ? 'ui.shell.giris.kayitGonder' : 'ui.shell.giris.gonder') + '</button>' +
        (kayitVar
          ? '  <button type="button" class="giris-link" id="gGecis">' +
            t(kayitKipi ? 'ui.shell.giris.geriGiris' : 'ui.shell.giris.kayitOl') + '</button>'
          : '') +
        '</form>';

      var form = o.querySelector('form');
      var hata = o.querySelector('#gHata');
      var bilgi = o.querySelector('#gBilgi');
      var dugme = o.querySelector('#gGonder');
      var gecis = o.querySelector('#gGecis');
      (o.querySelector('#gAd') || o.querySelector('#gKul')).focus();

      if (gecis) gecis.addEventListener('click', function () {
        kayitKipi = !kayitKipi; ciz(kayitAyari);
      });

      form.addEventListener('submit', function (e) {
        e.preventDefault();
        var kul = o.querySelector('#gKul').value.trim();
        var par = o.querySelector('#gPar').value;
        var ad = o.querySelector('#gAd') ? o.querySelector('#gAd').value.trim() : '';
        if (!kul || !par || (kayitKipi && !ad)) return;
        dugme.disabled = true; hata.hidden = true; bilgi.hidden = true;

        var istek = kayitKipi ? HSunucu.kayit(kul, ad, par) : HSunucu.giris(kul, par, kimlikKipi);
        istek.then(function (y) {
          if (kayitKipi && y && y.onayBekliyor) {
            /* 'onay' kipi: hesap açıldı ama yönetici etkinleştirene kadar
               giriş yapılamaz. */
            kayitKipi = false; ciz(kayitAyari);
            var b = o.querySelector('#gBilgi');
            b.textContent = t('ui.shell.giris.onayBekliyor');
            b.hidden = false;
            return;
          }
          window.location.reload();
        }, function (err) {
          dugme.disabled = false;
          hata.textContent = (err && err.message) ||
            t(kayitKipi ? 'ui.shell.giris.kayitHata' : 'ui.shell.giris.hata');
          hata.hidden = false;
        });
      });
    }

    /* Kimlik kipi + kayıt durumunu sunucuya sor; cevap gelene kadar sade
       giriş formunu göster (kayıt bağlantısız). */
    ciz('kapali');
    HSunucu.girisBilgi().then(function (bilgi) {
      kimlikKipi = bilgi.kimlik || 'yerel';
      if (!kayitKipi) ciz(bilgi.kayit);
    });
  }

  /* Sunucu kipinde kullanıcıya kim olarak bağlandığı ve kütüphanenin ORTAK
   * olduğu söylenir. Sessiz kalmak, kullanıcının kendi yerel kütüphanesine
   * yazdığını sanmasına yol açar. */
  /* Yönetim menüsü YALNIZCA yöneticide görünür. Bu bir güvenlik önlemi
   * DEĞİL — sunucu her işlemde yetkiyi yeniden sorar — gereksiz düğme
   * göstermeme nezaketidir. */
  function yonetimMenusunuAyarla() {
    const d = document.getElementById('btnYonetim');
    if (!d) return;
    const goster = !!(window.HSunucu && HSunucu.acik() && HSunucu.yonetici());
    d.style.display = goster ? '' : 'none';
    if (goster && !d.dataset.bagli) {
      d.dataset.bagli = '1';
      d.addEventListener('click', () => { if (window.HYonetim) HYonetim.ac(); });
    }
  }

  function sunucuKipiBildir() {
    updateProjectFileMenu();
    const b = HSunucu.ben();
    if (!b) return;
    setStatus(t('ui.shell.sunucu.bagli', {
      kullanici: b.ad || b.uid,
      rol: b.admin ? t('ui.shell.sunucu.yonetici') : t('ui.shell.sunucu.kullanici')
    }));
  }

  /* Yerel hesapla (çerez) girildiyse üst çubuğa "kullanıcı ▾ / Çıkış" düğmesi
   * eklenir. Başlık (LDAP/SSO) yolunda çıkış uygulamanın işi değildir —
   * oturumu vekil yönetir, düğme gösterilmez. */
  function girisDurumunuAyarla() {
    const b = HSunucu.ben();
    if (!b || b.kaynak !== 'cerez') return;
    const alan = document.querySelector('#topbar .topbar-actions');
    if (!alan || document.getElementById('btnCikisUst')) return;

    const sarmal = document.createElement('div');
    sarmal.className = 'kullanici-menu';
    const ad = String(b.ad || b.uid || '');
    const dugme = document.createElement('button');
    dugme.id = 'btnKullaniciUst';
    dugme.className = 'btn icon';
    dugme.type = 'button';
    dugme.title = ad;
    dugme.setAttribute('aria-expanded', 'false');
    dugme.setAttribute('aria-controls', 'kuMenu');

    const adAlani = document.createElement('span');
    adAlani.className = 'ku-ad';
    adAlani.textContent = ad;
    dugme.append(adAlani, '▾');

    const menu = document.createElement('div');
    menu.id = 'kuMenu';
    menu.className = 'ku-menu';
    menu.hidden = true;
    const cikis = document.createElement('button');
    cikis.id = 'btnCikisUst';
    cikis.type = 'button';
    cikis.dataset.i18n = 'ui.shell.giris.cikis';
    cikis.textContent = t('ui.shell.giris.cikis');
    menu.appendChild(cikis);
    sarmal.append(dugme, menu);
    alan.appendChild(sarmal);

    function menuAc(acik) {
      menu.hidden = !acik;
      dugme.setAttribute('aria-expanded', String(acik));
    }
    dugme.addEventListener('click', (event) => {
      event.stopPropagation();
      menuAc(menu.hidden);
    });
    document.addEventListener('click', () => menuAc(false));
    sarmal.addEventListener('keydown', (event) => {
      if (event.key !== 'Escape' || menu.hidden) return;
      event.stopPropagation();
      menuAc(false);
      dugme.focus();
    });
    cikis.addEventListener('click', () => {
      HSunucu.cikis().then(() => window.location.reload());
    });
  }
})();
