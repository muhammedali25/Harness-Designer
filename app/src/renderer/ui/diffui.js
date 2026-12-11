/* Harness Designer - Revizyon karşılaştırma kipi (core/diffproject.js'in kabuğu)
 *
 * NİYE VAR
 *   core/diffproject.js iki proje durumu arasındaki farkı eksiksiz üretiyordu:
 *   yazılmış, 30 testle doğrulanmış, index.html'de yüklenmiş — ve hiçbir ekran
 *   onu ÇAĞIRMIYORDU. Modül YETİM kaldığı için kullanıcı iki revizyonun farkını
 *   hiç göremedi. Böyle bir kopukluk ne çekirdek testinden ne de tarayıcı
 *   hatasından belli olur: her şey "geçer", ekranda hiçbir şey yoktur. Bu depoda
 *   aynı hata daha önce core/mass.js ve core/pinpropagate.js'te de yaşandı.
 *   Bu dosya o bağı kurar; bekçisi tests/diffui-test.js'tir.
 *
 * BURADA KARŞILAŞTIRMA MANTIĞI YOKTUR
 *   Hangi alanın karşılaştırılacağı, kimliklerin nasıl eşleştirileceği, neyin
 *   "gürültü" sayılacağı kararlarının TAMAMI core/diffproject.js'te durur ve
 *   orada kalmalıdır: iki yerde iki ölçüt tutmak, biri değiştiğinde ötekini
 *   bayat bırakır. Bu dosya yalnızca HDiffProject.diff() çıktısını satırlara
 *   çevirir ve çizer.
 *
 * KİP KENDİ DOM'UNU KURAR
 *   Kütüphane yöneticisi (ui/library.js) kabuğunu index.html'den okur. O desen
 *   burada BİLEREK kullanılmadı: modül, index.html'e tek satır bile eklenmeden
 *   çalışabilmeli. Aksi halde "modül bağlanmamış" hatası bir kez daha, bu sefer
 *   "kabuğu HTML'e eklemeyi unuttuk" biçiminde tekrarlanırdı — ve yine sessizce.
 *   Örnek alınan desen app.js showHelp(): overlay JS ile kurulup
 *   document.body'ye eklenir.
 *   Overlay BİR KEZ kurulup saklanır, açılıp kapanması display ile olur.
 *   REDDEDİLEN ALTERNATİF: her açılışta kurup kapanışta remove() etmek. O zaman
 *   yüklenmiş karşılaştırma dosyası ve süzgeç seçimi her kapanışta kaybolur;
 *   kullanıcı "şu kategoriye bir daha bakayım" dediğinde dosyayı yeniden
 *   seçmek zorunda kalırdı.
 *
 * "NE'DEN NE'YE" — ASIL DEĞER BURADA
 *   "J1-3 değişti" demek hiçbir işe yaramaz. Revizyon farkının bütün değeri
 *   ESKİ ve YENİ değerin YAN YANA görünmesidir; bu yüzden her değişiklik satırı
 *   üç sütundur: alan | eski | yeni. Tezgâhta iş değiştiren (fiziksel) alanlar
 *   ayrıca işaretlenir — ölçütü core/diffproject.js başlığında yazılıdır.
 *
 * YÖN SESSİZ BIRAKILMAZ
 *   "Karşılaştır" tek başına belirsizdir: seçilen dosya eski revizyon mu, yeni
 *   revizyon mu? Varsayılan, AÇIK PROJENİN yeni durum olmasıdır (kullanıcı
 *   üstünde çalıştığı şeyi "şimdi" sayar). Ama bu bir varsayımdır, o yüzden
 *   hangi tarafın hangisi olduğu başlıkta METİN olarak yazılır ve yönü tersine
 *   çeviren bir düğme vardır. Sessiz bir yön varsayımı, ekleme ile silmenin yer
 *   değiştirdiği bir liste üretir; imalata inen bir belgede bunun bedeli yüksek.
 *
 * BOZUK DOSYA SESSİZCE "BOŞ PROJE" OLMAZ
 *   HMigrate.migrate() tanımadığı bir nesneye HSchema.createEmpty() döndürür.
 *   Doğrudan migrate'e verilseydi rastgele bir JSON dosyası "boş proje" olur ve
 *   ekranda "her şey silinmiş" diye devasa, tamamen yanlış bir fark listesi
 *   çıkardı. Bu yüzden dosya migrate'ten ÖNCE elenir (looksLikeProject) ve
 *   tanınmayan dosya hata mesajıyla reddedilir.
 *
 * BÜYÜK FARK ARAYÜZÜ KİLİTLEMEZ
 *   Boş proje ile dolu proje karşılaştırıldığında binlerce satır çıkar. Her
 *   bölüm MAX_ROWS satırda kesilir ve kaç satırın gizlendiği YAZILIR. Kırpıldığı
 *   söylenmeden kesmek, eksik listeyi tam liste diye göstermek olurdu.
 */
(function () {
  /* ================= Çeviri sözlüğü =================
   *
   * Desen ui/bom.js ile aynı (core/i18n.js bölüm 4): sözlük bu dosyada durur,
   * HI18n varsa ona kaydedilir, yoksa yerel yedekten TÜRKÇE okunur —
   * tests/diffui-test.js bu dosyayı core/i18n.js OLMADAN yükleyip kipi
   * gerçekten çizdiriyor.
   *
   * ---- NELER ÇEVRİLMEZ ----
   *
   * (1) TÜR ADLARI (HDiffProject.KINDS → it.kindTr) VE ALAN ETİKETLERİ
   *     (f.label). Bunlar core/diffproject.js'in kendi kütüğünden gelir; buraya
   *     ikinci bir liste yazmak dosya başındaki "burada karşılaştırma mantığı
   *     yoktur" kuralını çiğner ve yeni bir tür eklendiğinde bu ekran onu
   *     ÖĞRENEMEZ olur. İngilizcesi çekirdeğe eklendiğinde bu ekran
   *     kendiliğinden İngilizce gösterecektir.
   * (2) ÜRETİM ÖZETİ SATIRLARI (p.lines), açılma gerekçeleri (c.reasons),
   *     belge notları (c.documentation) ve kıvırma gerekçesi (r.reason) —
   *     hepsi çekirdekte HAZIR METİN olarak üretilir.
   * (3) KULLANICI VERİSİ: Ref Des, öğe adı, pin numarası, parça numarası,
   *     dosya adı, antet ALANLARININ DEĞERLERİ (alan ADLARI çevrilir, içindeki
   *     'HW-1042-01WW' çevrilmez), eski/yeni sütunlarındaki her şey.
   * (4) İstisna metinleri (e.message): altyapının ürettiği ham metindir,
   *     çeviri katmanının işi değildir; hata şablonuna {err} olarak girer.
   */
  const TEXT = {
    tr: {
      /* --- kip kabuğu --- */
      'ui.diff.title': 'Revizyon Karşılaştırma',
      'ui.diff.btn.reverse': 'Yönü Çevir',
      'ui.diff.btn.close': 'Kapat',
      'ui.diff.btn.pick': 'Dosya Seç…',
      /* --- açılış engelleri --- */
      'ui.diff.err.noModuleOpen': 'Revizyon karşılaştırma modülü (core/diffproject.js) yüklenmedi; ' +
        'karşılaştırma açılamıyor.',
      'ui.diff.err.noProject': 'Açık bir proje yok; karşılaştırılacak bir taraf bulunamadı.',
      'ui.diff.err.noOpenState': 'Açık proje okunamadı.',
      'ui.diff.err.readFail': 'Dosya okunamadı.',
      'ui.diff.err.readFailWhy': 'Dosya okunamadı: {err}',
      /* --- dosya ayrıştırma --- */
      'ui.diff.parse.empty': 'Dosya boş.',
      'ui.diff.parse.badJson': 'Dosya geçerli bir JSON değil: {err}',
      'ui.diff.parse.notObject': 'Dosya bir proje nesnesi içermiyor.',
      'ui.diff.parse.notProject': 'Bu dosya bir Harness Designer projesi gibi görünmüyor ' +
        '(konektör / kablo listesi ve antet bulunamadı).',
      'ui.diff.parse.migrateFail': 'Proje geçerli şemaya taşınamadı: {err}',
      'ui.diff.parse.migrateEmpty': 'Şema taşıması boş sonuç üretti; dosya okunamadı.',
      /* --- rapor üretimi --- */
      'ui.diff.build.noModule': 'Karşılaştırma modülü (core/diffproject.js) yüklenmemiş.',
      'ui.diff.build.crashed': 'Karşılaştırma yapılamadı: {err}',
      'ui.diff.build.badResult': 'Karşılaştırma beklenen sonucu üretmedi.',
      /* --- dosya etiketi --- */
      'ui.diff.file.default': 'seçilen dosya',
      'ui.diff.file.migrated': ' (şema v{from} → v{to})',
      /* --- hata ekranı --- */
      'ui.diff.error.head': 'Karşılaştırma yapılamadı.',
      'ui.diff.error.hint': 'Bu uygulamanın kaydettiği .mah ve eski .hwproj.json dosyaları karşılaştırılabilir. ' +
        'Eski şema sürümleri kabul edilir, otomatik olarak taşınır.',
      /* --- giriş ekranı --- */
      'ui.diff.intro.lead': 'Açık projeyi kayıtlı başka bir proje dosyasıyla karşılaştırın.',
      'ui.diff.intro.note': 'Karşılaştırma açık projeyi DEĞİŞTİRMEZ; seçilen dosya yalnızca okunur.',
      'ui.diff.intro.hint': 'Sonuç üç soruya cevap verir: hangi konektör açılacak, hangi damar ' +
        'değişecek, hangi kontak yeniden kıvrılacak. Başlamak için "Dosya Seç…" düğmesine basın.',
      /* --- yön --- */
      'ui.diff.side.old': 'ESKİ: {name}',
      'ui.diff.side.new': 'YENİ: {name}',
      'ui.diff.proj.label': 'Açık proje — {name}',
      'ui.diff.proj.rev': ' (Rev {rev})',
      'ui.diff.proj.unnamed': 'açık proje',
      /* --- bölüm adları (SECTIONS ve özet kartları bu anahtarları paylaşır:
         aynı kavramın iki adı olmamalı) --- */
      'ui.diff.sec.production': 'Üretim etkisi',
      'ui.diff.sec.changed': 'Değişen',
      'ui.diff.sec.added': 'Eklenen',
      'ui.diff.sec.removed': 'Silinen',
      'ui.diff.sec.moved': 'Taşınan',
      'ui.diff.sec.meta': 'Antet',
      'ui.diff.sec.movedFull': 'Taşınan (yalnız kanvas konumu)',
      'ui.diff.sec.metaFull': 'Antet / başlık bloğu',
      'ui.diff.card.rebuilt': 'Yeniden oluşturulan',
      'ui.diff.filter.all': 'Tümü',
      /* --- gövde --- */
      'ui.diff.same': 'Karşılaştırılan proje alanlarında fark bulunmadı.',
      'ui.diff.uncompared': 'Uzmanlık karşılaştırması dışında kalan alanlar değişti. Alanlar · {fields}',
      'ui.diff.designSame': 'Karşılaştırılan tasarım ve üretim alanlarında fark bulunmadı. ' +
        'Aşağıdaki farklar yalnızca antet ve kanvas yerleşimindedir — tezgâhta iş değiştirmez.',
      'ui.diff.emptyFilter': 'Bu kategoride fark yok.',
      'ui.diff.footHint': 'Kanvas konumu değişiklikleri ayrı "Taşınan" kategorisindedir ve üretimi etkilemez. ' +
        'Revizyon geçmişi çizelgesi (Doküman Değişiklik Çizelgesi) karşılaştırmaya GİRMEZ: ' +
        'o bir belge kütüğüdür, tasarımın kendisi değil.',
      'ui.diff.trim': '…+{n} satır daha gösterilmedi (sayfa kilitlenmesin diye {max} satırda kesildi).',
      /* --- alan | eski | yeni --- */
      'ui.diff.col.field': 'Alan',
      'ui.diff.col.old': 'Eski',
      'ui.diff.col.new': 'Yeni',
      'ui.diff.phys': 'tezgâh',
      /* --- satır ayrıntıları --- */
      'ui.diff.tag.changed': 'Değişti',
      'ui.diff.tag.moved': 'Taşındı',
      'ui.diff.count.items': '{n} öğe',
      'ui.diff.oldName': 'eski adı: {name}',
      'ui.diff.rebuiltHint': 'Kimliği değişmiş; Ref Des / bağlantı imzasıyla eşleştirildi — büyük ' +
        'olasılıkla yeniden oluşturulmuş öğe. Eşleştirme kesin değildir.',
      'ui.diff.cavity': 'Pin {num}',
      'ui.diff.pin.added': 'pin eklendi',
      'ui.diff.pin.removed': 'pin silindi',
      'ui.diff.pin.changed': 'pin değişti',
      'ui.diff.addedNote': 'yeni revizyonda var, eskisinde yoktu',
      'ui.diff.removedNote': 'eski revizyonda vardı, yenisinde yok',
      'ui.diff.movedHint': 'Bu öğelerin yalnızca çizimdeki yeri değişti; üretimde hiçbir karşılığı yoktur.',
      /* --- üretim etkisi --- */
      'ui.diff.prod.noSummary': 'Üretim özeti üretilmedi.',
      'ui.diff.prod.open': 'Açılacak konektör / uç',
      'ui.diff.prod.cavities': 'pinler: {list}',
      'ui.diff.prod.shellWork': 'gövde / aksesuar işi',
      'ui.diff.prod.recrimp': 'Yeniden kıvrılacak kontak',
      'ui.diff.prod.col.refDes': 'Ref Des',
      'ui.diff.prod.col.cavity': 'Pin',
      'ui.diff.prod.col.wire': 'Damar',
      'ui.diff.prod.col.reason': 'Gerekçe',
      'ui.diff.prod.docOnly': 'Yalnız belge güncellemesi (tezgâhta iş yok)',
      /* --- antet alan adları (META_TR bu anahtarlardan türetilir) --- */
      'ui.diff.meta.projectName': 'Proje adı',
      'ui.diff.meta.partNumber': 'Parça no',
      'ui.diff.meta.ehsimPartNumber': 'EHSİM parça no',
      'ui.diff.meta.drawingNumber': 'Doküman no',
      'ui.diff.meta.revision': 'Revizyon no',
      'ui.diff.meta.description': 'Tanım',
      'ui.diff.meta.classification': 'Gizlilik derecesi',
      'ui.diff.meta.configuration': 'Konfigürasyon (kontrol)',
      'ui.diff.meta.lengthTolerance': 'Uzunluk toleransı'
    },
    en: {
      'ui.diff.title': 'Revision Comparison',
      'ui.diff.btn.reverse': 'Swap Direction',
      'ui.diff.btn.close': 'Close',
      'ui.diff.btn.pick': 'Choose File…',
      'ui.diff.err.noModuleOpen': 'The revision comparison module (core/diffproject.js) is not loaded; ' +
        'the comparison cannot be opened.',
      'ui.diff.err.noProject': 'There is no open project; no side to compare was found.',
      'ui.diff.err.noOpenState': 'The open project could not be read.',
      'ui.diff.err.readFail': 'The file could not be read.',
      'ui.diff.err.readFailWhy': 'The file could not be read: {err}',
      'ui.diff.parse.empty': 'The file is empty.',
      'ui.diff.parse.badJson': 'The file is not valid JSON: {err}',
      'ui.diff.parse.notObject': 'The file does not contain a project object.',
      'ui.diff.parse.notProject': 'This file does not look like a Harness Designer project ' +
        '(no connector / cable list and no title block found).',
      'ui.diff.parse.migrateFail': 'The project could not be migrated to the current schema: {err}',
      'ui.diff.parse.migrateEmpty': 'The schema migration produced an empty result; the file could not be read.',
      'ui.diff.build.noModule': 'The comparison module (core/diffproject.js) is not loaded.',
      'ui.diff.build.crashed': 'The comparison failed: {err}',
      'ui.diff.build.badResult': 'The comparison did not produce the expected result.',
      'ui.diff.file.default': 'selected file',
      'ui.diff.file.migrated': ' (schema v{from} → v{to})',
      'ui.diff.error.head': 'The comparison could not be made.',
      'ui.diff.error.hint': '.mah and legacy .hwproj.json files saved by this application can be compared. ' +
        'Older schema versions are accepted and migrated automatically.',
      'ui.diff.intro.lead': 'Compare the open project with another saved project file.',
      'ui.diff.intro.note': 'The comparison DOES NOT CHANGE the open project; the selected file is only read.',
      'ui.diff.intro.hint': 'The result answers three questions: which connector will be opened, which conductor ' +
        'will change, which contact will be re-crimped. Press the "Choose File…" button to start.',
      'ui.diff.side.old': 'OLD: {name}',
      'ui.diff.side.new': 'NEW: {name}',
      'ui.diff.proj.label': 'Open project — {name}',
      'ui.diff.proj.rev': ' (Rev {rev})',
      'ui.diff.proj.unnamed': 'open project',
      'ui.diff.sec.production': 'Production impact',
      'ui.diff.sec.changed': 'Changed',
      'ui.diff.sec.added': 'Added',
      'ui.diff.sec.removed': 'Removed',
      'ui.diff.sec.moved': 'Moved',
      'ui.diff.sec.meta': 'Title block',
      'ui.diff.sec.movedFull': 'Moved (canvas position only)',
      'ui.diff.sec.metaFull': 'Title block / header',
      'ui.diff.card.rebuilt': 'Rebuilt',
      'ui.diff.filter.all': 'All',
      'ui.diff.same': 'There is no difference at all between the two projects.',
      'ui.diff.uncompared': 'Fields outside the engineering comparison also changed. Fields · {fields}',
      'ui.diff.designSame': 'No differences were found in the compared design and manufacturing fields. ' +
        'The differences below are only in the title block and the canvas layout — they change no work on the bench.',
      'ui.diff.emptyFilter': 'No difference in this category.',
      'ui.diff.footHint': 'Canvas position changes are in the separate "Moved" category and do not affect production. ' +
        'The revision history table (Document Change Record) is NOT part of the comparison: ' +
        'it is a document register, not the design itself.',
      'ui.diff.trim': '…+{n} more row(s) not shown (cut off at {max} rows so the page does not freeze).',
      'ui.diff.col.field': 'Field',
      'ui.diff.col.old': 'Old',
      'ui.diff.col.new': 'New',
      'ui.diff.phys': 'bench',
      'ui.diff.tag.changed': 'Changed',
      'ui.diff.tag.moved': 'Moved',
      'ui.diff.count.items': '{n} item(s)',
      'ui.diff.oldName': 'former name: {name}',
      'ui.diff.rebuiltHint': 'Its identity changed; it was matched by Ref Des / connection signature — most ' +
        'probably a rebuilt item. The match is not certain.',
      'ui.diff.cavity': 'Cavity {num}',
      'ui.diff.pin.added': 'cavity added',
      'ui.diff.pin.removed': 'cavity removed',
      'ui.diff.pin.changed': 'cavity changed',
      'ui.diff.addedNote': 'present in the new revision, absent in the old one',
      'ui.diff.removedNote': 'present in the old revision, absent in the new one',
      'ui.diff.movedHint': 'Only the position of these items on the drawing changed; there is no counterpart in production.',
      'ui.diff.prod.noSummary': 'No production summary was produced.',
      'ui.diff.prod.open': 'Connector / end to be opened',
      'ui.diff.prod.cavities': 'cavities: {list}',
      'ui.diff.prod.shellWork': 'shell / accessory work',
      'ui.diff.prod.recrimp': 'Contact to be re-crimped',
      'ui.diff.prod.col.refDes': 'Ref Des',
      'ui.diff.prod.col.cavity': 'Cavity',
      'ui.diff.prod.col.wire': 'Conductor',
      'ui.diff.prod.col.reason': 'Reason',
      'ui.diff.prod.docOnly': 'Documentation update only (no work on the bench)',
      'ui.diff.meta.projectName': 'Project name',
      'ui.diff.meta.partNumber': 'Part no',
      'ui.diff.meta.ehsimPartNumber': 'EHSİM part no',
      'ui.diff.meta.drawingNumber': 'Document no',
      'ui.diff.meta.revision': 'Revision no',
      'ui.diff.meta.description': 'Description',
      'ui.diff.meta.classification': 'Classification',
      'ui.diff.meta.configuration': 'Configuration (control)',
      'ui.diff.meta.lengthTolerance': 'Length tolerance'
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
  /* ARAYÜZ metni. Bu kip yalnızca ekrandır — dosya/belge üretmez, bu yüzden
   * HI18n.d() (belge dili) karşılığı YOKTUR. */
  function T(key, vars) {
    if (typeof window !== 'undefined' && window.HI18n) { ensureRegistered(); return HI18n.t(key, vars); }
    return localText(key, 'tr', vars);
  }

  ensureRegistered();

  /* Bölüm başına çizilen en fazla satır. Kesme sınırı, sayfanın kilitlenmemesi
   * için vardır; sayının kendisi ölçüm değil, deneyle seçilmiş bir üst sınırdır. */
  const MAX_ROWS = 150;

  /* Görüntü sırası. Üretim etkisi EN ÜSTTE, çünkü sahadan gelen soru
   * "hangi konektör açılacak" sorusudur; ham fark listesi onun dayanağıdır.
   *
   * `tr` alanı DIŞA AÇIK sözleşmenin parçasıdır (HDiffUi.SECTIONS) ve
   * sözlükten TÜRETİLİR; ikinci bir metin kütüğü tutulmaz. Ekranda gösterilen
   * ad her zaman T('ui.diff.sec.<id>') ile okunur, bu alandan değil — yoksa
   * dil değişince başlıklar Türkçe kalırdı. */
  const SECTIONS = ['production', 'changed', 'added', 'removed', 'moved', 'meta']
    .map((id) => ({ id: id, tr: TEXT.tr['ui.diff.sec.' + id] }));

  /* Antet alan adlarının Türkçesi — dışa açık (HDiffUi.META_TR), sözlükten
   * türetilir.
   * REDDEDİLEN ALTERNATİF: etiketleri HExportGate.META_REQUIRED / META_ADVISED
   * listelerinden okumak. O listeler "hangi alan PDF'i durdurur" sorusunun
   * cevabıdır, genel bir etiket kütüğü değildir; kapının ölçütü değişince
   * buradaki başlıklar sessizce ham anahtar adına düşerdi. HDiffProject'in
   * karşılaştırdığı dokuz alan burada tek tek yazılıdır. */
  const META_FIELDS = ['projectName', 'partNumber', 'ehsimPartNumber', 'drawingNumber',
    'revision', 'description', 'classification', 'configuration', 'lengthTolerance'];
  const META_TR = {};
  META_FIELDS.forEach((f) => { META_TR[f] = TEXT.tr['ui.diff.meta.' + f]; });

  let overlay = null;          /* bir kez kurulup saklanan kip kabuğu */
  let leadEl = null, sumEl = null, filterEl = null, bodyEl = null, dirBtn = null;
  let getStateFn = null;

  let loadedState = null;      /* seçilen dosyadan gelen proje durumu */
  let loadedLabel = '';        /* kullanıcıya gösterilecek dosya adı */
  let reversed = false;        /* yön çevrildi mi */
  let report = null;           /* geçerli rapor (buildReport çıktısı) */
  let filter = 'all';

  /* ================= Küçük yardımcılar ================= */

  function h(tag, cls, text) {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }

  /* Boş değer tabloda görünmez olurdu; farkın yönü okunamaz hale gelir. */
  function shown(v) {
    return (v == null || v === '') ? '—' : String(v);
  }

  function currentState() {
    if (typeof getStateFn === 'function') return getStateFn();
    /* Kabuk init() çağırmamış olabilir; app.js durumu HApp üzerinden açıyor.
     * Böylece modül app.js'e tek satır eklenmeden de çalışır. */
    if (window.HApp && typeof HApp.getState === 'function') return HApp.getState();
    return null;
  }

  function notify(msg, kind) {
    if (window.HApp && typeof HApp.toast === 'function') { HApp.toast(msg, kind || null, 5000); return; }
    if (typeof window.alert === 'function') window.alert(msg);
  }

  function isElectronMode() {
    return !!(window.harnessAPI && typeof window.harnessAPI.openProject === 'function');
  }

  /* ================= Saf katman: dosya metni -> proje durumu ================= */

  /* migrate() KABUL ÖLÇÜTÜNÜN AYNISI. Burada tekrarlanmasının sebebi:
   * migrate tanımadığı nesneyi sessizce boş projeye çevirir, biz ise
   * reddetmek istiyoruz. Ölçüt aynı kalmalı ki migrate'in kabul edeceği
   * eski (v1) bir dosya burada haksız yere elenmesin. */
  function looksLikeProject(raw) {
    try {
      HProjectFile.validate(raw);
      return true;
    } catch (error) {
      return false;
    }
  }

  /* Metin -> karşılaştırılabilir proje. Normal dosya açma ile aynı
     okuma, doğrulama ve taşıma yolunu kullanır. */
  function parseProject(text) {
    if (typeof text !== 'string' || !text.trim()) {
      return { ok: false, error: T('ui.diff.parse.empty') };
    }
    try {
      const {state, schemaFrom} = HProjectFile.read(text, HMigrate.migrate);
      return { ok: true, state, schemaFrom, migrated: schemaFrom < HSchema.SCHEMA_VERSION };
    } catch (error) {
      const message = error instanceof SyntaxError ? T('ui.diff.parse.badJson', { err: error.message })
        : T('ui.diff.parse.notProject') + ' ' + error.message;
      return { ok: false, error: message };
    }
  }

  /* ================= Saf katman: fark -> gösterilecek satırlar ================= */

  /* Türlerin kanonik sırası ve Türkçe adı HDiffProject.KINDS'ten gelir; burada
   * ikinci bir liste tutulmaz (yeni bir tür eklenince bu ekran kendiliğinden
   * öğrenir). */
  function kindOrder() {
    const kinds = (window.HDiffProject && HDiffProject.KINDS) || [];
    const idx = {};
    kinds.forEach((k, i) => { idx[k.kind] = i; });
    return idx;
  }

  /* Öğeleri türüne göre gruplar; gruplar KINDS sırasına göre dizilir. */
  function groupByKind(items, mapRow) {
    const idx = kindOrder();
    const map = {};
    const order = [];
    items.forEach((it) => {
      const k = it.kind || 'other';
      if (!map[k]) { map[k] = { kind: k, kindTr: it.kindTr || k, rows: [] }; order.push(k); }
      map[k].rows.push(mapRow(it));
    });
    order.sort((a, b) => {
      const ia = idx[a] == null ? 99 : idx[a];
      const ib = idx[b] == null ? 99 : idx[b];
      return ia - ib;
    });
    return order.map((k) => map[k]);
  }

  function fieldRows(fields) {
    return (Array.isArray(fields) ? fields : []).map((f) => ({
      label: f.label || f.field,
      from: f.from,
      to: f.to,
      phys: !!f.phys
    }));
  }

  /* Pin (pin) farkları, ait olduğu öğenin satırının altında durur: pin
   * numarası tek başına anlamsızdır, hangi konektörün pinsi olduğu görünmeli. */
  function pinRows(pins) {
    if (!pins) return [];
    const out = [];
    (pins.added || []).forEach((p) => out.push({ num: p.num, state: 'added', changes: [] }));
    (pins.removed || []).forEach((p) => out.push({ num: p.num, state: 'removed', changes: [] }));
    (pins.changed || []).forEach((p) => out.push({
      num: p.num, state: 'changed', rebuilt: !!p.rebuilt, changes: fieldRows(p.fields)
    }));
    return out;
  }

  /* Antet alan adı, arayüz dilinde. Bilinmeyen alan için ham anahtar döner —
   * boş etiket "burada bir şey yok" der, ham anahtar "burada eksik var" der. */
  function metaLabel(field) {
    return META_FIELDS.indexOf(field) >= 0 ? T('ui.diff.meta.' + field) : (field || '');
  }

  /* DOM'suz, saf: iki durumdan çizilecek raporu üretir.
   * Çekirdek modül yoksa ya da çökerse hata döner, istisna fırlatmaz. */
  function buildReport(oldState, newState) {
    if (!window.HDiffProject || typeof HDiffProject.diff !== 'function') {
      return { ok: false, error: T('ui.diff.build.noModule') };
    }
    let d;
    try {
      d = HDiffProject.diff(oldState, newState);
    } catch (e) {
      return { ok: false, error: T('ui.diff.build.crashed', { err: e.message }) };
    }
    if (!d || !d.counts) {
      return { ok: false, error: T('ui.diff.build.badResult') };
    }

    const sections = {
      changed: groupByKind(d.changed, (it) => ({
        name: it.name,
        oldName: it.oldName,
        rebuilt: !!it.rebuilt,
        changes: fieldRows(it.fields),
        pins: pinRows(it.pins)
      })),
      added: groupByKind(d.added, (it) => ({ name: it.name })),
      removed: groupByKind(d.removed, (it) => ({ name: it.name })),
      moved: groupByKind(d.moved, (it) => ({ name: it.name, changes: fieldRows(it.fields) })),
      meta: (d.meta || []).map((m) => ({
        /* Alan ADI çevrilir, DEĞERİ (m.from / m.to) çevrilmez. */
        label: metaLabel(m.field), from: m.from, to: m.to, phys: false
      })),
      production: d.production || { connectors: [], openConnectors: [], wires: [], recrimp: [], lines: [] }
    };

    const counts = {
      changed: d.counts.changed,
      added: d.counts.added,
      removed: d.counts.removed,
      moved: d.counts.moved,
      rebuilt: d.counts.rebuilt,
      meta: sections.meta.length,
      production: sections.production.openConnectors.length + sections.production.recrimp.length
    };

    /* HDiffProject.identical YALNIZ tasarım içeriğini ölçer: antet alanı ya da
     * kanvas konumu değişmişse identical yine true olur. Kullanıcıya "hiç fark
     * yok" demek için ikisinin de boş olması gerekir, yoksa gördüğü satırla
     * okuduğu cümle çelişir. */
    const designIdentical = !!d.identical;
    const nothingAtAll = designIdentical && !counts.meta && !counts.moved;

    return {
      ok: true,
      diff: d,
      sections: sections,
      counts: counts,
      designIdentical: designIdentical,
      nothingAtAll: nothingAtAll,
      warnings: [
        ...(d.warnings || []),
        ...(d.uncomparedFields?.length
          ? [T('ui.diff.uncompared', { fields: d.uncomparedFields.join(', ') })] : [])
      ]
    };
  }

  /* Süzgeç dışarıdan da sınanabilsin diye saf erişimci. */
  function sectionOf(rep, id) {
    if (!rep || !rep.ok || !rep.sections) return null;
    return rep.sections[id] == null ? null : rep.sections[id];
  }

  /* ================= Kip kabuğu (bir kez kurulur) ================= */

  function ensureShell() {
    if (overlay) return overlay;

    overlay = h('div', 'modal-overlay');
    overlay.style.display = 'none';

    const box = h('div', 'modal-box modal-box-wide diff-box');
    overlay.appendChild(box);

    box.appendChild(h('h2', null, T('ui.diff.title')));

    leadEl = h('div', 'diff-lead');
    box.appendChild(leadEl);

    sumEl = h('div', 'diff-sum');
    box.appendChild(sumEl);

    filterEl = h('div', 'panel-actions diff-filter');
    box.appendChild(filterEl);

    bodyEl = h('div', 'diff-scroll');
    box.appendChild(bodyEl);

    /* Düğme sırası ve rengi app.js showExportGate() ile aynı sözleşmeye uyar:
     * onay yeşilini YALNIZCA ilerleten düğme taşır. Burada ilerleten eylem
     * dosya seçmektir; "Kapat" ve "Yönü Çevir" ikincildir. */
    const actions = h('div', 'modal-actions');

    dirBtn = h('button', 'btn-secondary', T('ui.diff.btn.reverse'));
    dirBtn.addEventListener('click', () => {
      reversed = !reversed;
      recompute();
    });
    actions.appendChild(dirBtn);

    const closeBtn = h('button', 'btn-secondary', T('ui.diff.btn.close'));
    closeBtn.addEventListener('click', close);
    actions.appendChild(closeBtn);

    const pick = h('button', null, T('ui.diff.btn.pick'));
    pick.addEventListener('click', pickFile);
    actions.appendChild(pick);

    box.appendChild(actions);

    overlay.addEventListener('mousedown', (e) => { if (e.target === overlay) close(); });
    document.body.appendChild(overlay);
    return overlay;
  }

  function open() {
    /* Çekirdek modül yoksa kip HİÇ AÇILMAZ. Boş bir pencere açmak, kullanıcıya
     * "özellik var ama bozuk" demektir; sebebini söyleyip hiç açmamak dürüst. */
    if (!window.HDiffProject || typeof HDiffProject.diff !== 'function') {
      notify(T('ui.diff.err.noModuleOpen'), 'error');
      return false;
    }
    if (!currentState()) {
      notify(T('ui.diff.err.noProject'), 'error');
      return false;
    }
    ensureShell();
    overlay.style.display = 'flex';
    /* Daha önce bir dosya seçildiyse rapor tazelenir: kullanıcı bu arada
     * projeyi düzenlemiş olabilir, bayat bir fark listesi göstermek yanıltır. */
    if (loadedState) recompute(); else renderIntro();
    return true;
  }

  function close() {
    if (overlay) overlay.style.display = 'none';
  }

  function isOpen() {
    return !!(overlay && overlay.style.display !== 'none');
  }

  /* ================= Dosya seçme ================= */

  /* app.js openProject() ile aynı iki yol (Electron / tarayıcı). app.js'teki
   * işlev ÇAĞRILMIYOR, çünkü o dosyanın işi projeyi AÇMAK: açık projeyi
   * değiştirir ve geri alma yığınına dokunur. Karşılaştırma hiçbir şeyi
   * değiştirmez, yalnızca okur. */
  function pickFile() {
    if (isElectronMode()) {
      Promise.resolve()
        .then(() => window.harnessAPI.openProject())
        .then((res) => {
          if (!res || res.canceled) return;
          /* Dosya adı KULLANICI VERİSİDİR; yalnız adı olmayan durumun yerine
             geçen not çevrilir. */
          const name = res.filePath ? String(res.filePath).split(/[\\/]/).pop() : T('ui.diff.file.default');
          applyProjectText(res.json, name);
        })
        .catch((e) => showError(T('ui.diff.err.readFailWhy', { err: e.message })));
      return;
    }

    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.mah,.json';
    input.addEventListener('change', () => {
      const file = input.files && input.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onerror = () => showError(T('ui.diff.err.readFail'));
      reader.onload = () => applyProjectText(reader.result, file.name);
      reader.readAsText(file);
    });
    input.click();
  }

  /* Her iki yolun da buluştuğu tek nokta. Testler bu kapıdan geçerek gerçek
   * kod yolunu sınayabilsin diye dışa açılır. */
  function applyProjectText(text, label) {
    const parsed = parseProject(text);
    if (!parsed.ok) { showError(parsed.error); return false; }
    loadedState = parsed.state;
    loadedLabel = label || T('ui.diff.file.default');
    if (parsed.migrated) {
      loadedLabel += T('ui.diff.file.migrated',
        { from: parsed.schemaFrom, to: HSchema.SCHEMA_VERSION });
    }
    return recompute();
  }

  /* ================= Çizim ================= */

  function recompute() {
    const mine = currentState();
    if (!mine) { showError(T('ui.diff.err.noOpenState')); return false; }
    if (!loadedState) { renderIntro(); return false; }

    /* Varsayılan yön: seçilen dosya ESKİ, açık proje YENİ. */
    const oldState = reversed ? mine : loadedState;
    const newState = reversed ? loadedState : mine;
    report = buildReport(oldState, newState);
    if (!report.ok) { showError(report.error); return false; }
    render();
    return true;
  }

  function clear(el) { if (el) el.innerHTML = ''; }

  function showError(msg) {
    ensureShell();
    overlay.style.display = 'flex';
    report = null;
    clear(sumEl); clear(filterEl); clear(bodyEl);
    leadEl.className = 'diff-lead sev-error';
    leadEl.textContent = T('ui.diff.error.head');
    const box = h('div', 'warn-banner', msg);
    bodyEl.appendChild(box);
    bodyEl.appendChild(h('div', 'drc-hint', T('ui.diff.error.hint')));
  }

  function renderIntro() {
    report = null;
    clear(sumEl); clear(filterEl); clear(bodyEl);
    leadEl.className = 'diff-lead';
    leadEl.textContent = T('ui.diff.intro.lead');
    const note = h('div', 'diff-intro');
    note.appendChild(h('div', null, T('ui.diff.intro.note')));
    note.appendChild(h('div', 'drc-hint', T('ui.diff.intro.hint')));
    bodyEl.appendChild(note);
  }

  function revisionCurtain(rep, oldState, newState) {
    if (!window.HDiagram?.schematicSnapshot) return null;
    const en = window.HI18n?.getUiLang() === 'en';
    const section = h('details', 'revision-curtain');
    const title = h('summary', null, en ? 'Drawing curtain' : 'Revizyon perdesi');
    section.appendChild(title);
    let mounted = false;
    section.addEventListener('toggle', () => {
      if (!section.open || mounted) return;
      mounted = true;
      if (oldState.wires.length + newState.wires.length > 1200) {
        section.append(h('p', 'drc-hint', en ? 'Use the detailed list for larger projects.' : 'Büyük projeleri aşağıdaki ayrıntı listesinden inceleyin.'));
        return;
      }
      const before = HDiagram.schematicSnapshot(oldState), after = HDiagram.schematicSnapshot(newState);
      const parts = before.parts.concat(after.parts).filter(item => [item.x, item.y, item.w, item.h].every(Number.isFinite));
      if (!parts.length) { section.append(h('p', 'drc-hint', en ? 'No placed parts.' : 'Yerleştirilmiş parça yok.')); return; }
      const minX = Math.min(...parts.map(p => p.x)) - 32, minY = Math.min(...parts.map(p => p.y)) - 32;
      const width = Math.max(...parts.map(p => p.x + p.w)) + 32 - minX;
      const height = Math.max(...parts.map(p => p.y + p.h)) + 32 - minY;
      const S = (type, attributes = {}, text) => {
        const node = document.createElementNS('http://www.w3.org/2000/svg', type);
        Object.entries(attributes).forEach(([key, value]) => node.setAttribute(key, String(value)));
        if (text != null) node.textContent = text;
        return node;
      };
      const svg = S('svg', { class: 'revision-curtain-svg', viewBox: [minX, minY, width, height].join(' '),
        role: 'img', 'aria-label': title.textContent });
      const clip = S('clipPath', { id: 'revisionCurtainClip' });
      const boundary = S('rect', { x: minX, y: minY, width: width / 2, height });
      clip.append(boundary);
      const defs = S('defs'); defs.append(clip); svg.append(defs);
      const group = (scene, cls) => {
        const layer = S('g', { class: cls });
        scene.wires.forEach(wire => layer.append(S('path', { d: wire.d, class: 'revision-wire' })));
        for (const p of scene.parts) {
          if (![p.x, p.y, p.w, p.h].every(Number.isFinite)) continue;
          layer.append(S('rect', { x: p.x, y: p.y, width: p.w, height: p.h, rx: 3, class: 'revision-part' }));
          if (p.ref) layer.append(S('text', { x: p.x + 4, y: p.y + 14, class: 'revision-ref' }, p.ref));
        }
        return layer;
      };
      const newDrawing = group(after, 'revision-new');
      const oldDrawing = group(before, 'revision-old');
      oldDrawing.setAttribute('clip-path', 'url(#revisionCurtainClip)');
      const guide = S('line', { x1: minX + width / 2, x2: minX + width / 2, y1: minY, y2: minY + height,
        class: 'revision-guide' });
      const arrows = S('g', { class: 'revision-moves', display: 'none' });
      const pinMarks = S('g', { class: 'revision-pin-marks', 'pointer-events': 'none' });
      const now = new Map(after.parts.map(part => [part.id, part]));
      const prior = new Map(before.parts.map(part => [part.id, part]));
      for (const move of rep.diff.moved) {
        const a = prior.get(move.id), b = now.get(move.id);
        if (!a || !b) continue;
        const from = { x: a.x + a.w / 2, y: a.y + a.h / 2 }, to = { x: b.x + b.w / 2, y: b.y + b.h / 2 };
        if (![from.x, from.y, to.x, to.y].every(Number.isFinite)) continue;
        arrows.append(S('rect', { x: a.x, y: a.y, width: a.w, height: a.h, rx: 3, class: 'revision-origin' }),
          S('line', { x1: from.x, y1: from.y, x2: to.x, y2: to.y }),
          S('circle', { cx: to.x, cy: to.y, r: 4 }));
      }
      svg.append(newDrawing, oldDrawing, guide, arrows, pinMarks);
      const controls = h('div', 'revision-curtain-controls');
      const range = h('input');
      Object.assign(range, { type: 'range', min: '0', max: '100', value: '50' });
      range.setAttribute('aria-label', title.textContent);
      const labels = h('span', null, en ? 'Old → New' : 'Eski → Yeni');
      range.addEventListener('input', () => {
        boundary.setAttribute('width', Number(range.value) / 100 * width);
        guide.setAttribute('x1', minX + Number(range.value) / 100 * width);
        guide.setAttribute('x2', minX + Number(range.value) / 100 * width);
      });
      controls.append(labels, range);
      if (arrows.childNodes.length) {
        const label = h('label');
        const input = h('input'); input.type = 'checkbox';
        input.addEventListener('change', () => {
          arrows.setAttribute('display', input.checked ? 'inline' : 'none');
          if (input.checked) window.HMotion?.reveal(arrows);
        });
        label.append(input, document.createTextNode(en ? ' Show moved parts' : ' Taşınan parçaları göster'));
        controls.append(label);
      }
      section.append(controls, svg);
      for (const item of rep.diff.changed.filter(row => row.kind === 'wire')) {
        const fields = item.fields.filter(field => field.field === 'endA' || field.field === 'endB');
        if (!fields.length) continue;
        const row = h('div', 'revision-pin-change');
        const focus = h('button', 'tbtn', item.name);
        focus.type = 'button';
        focus.addEventListener('click', () => {
          pinMarks.replaceChildren();
          const oldWire = before.wires.find(w => w.id === item.oldId);
          const newWire = after.wires.find(w => w.id === item.id);
          for (const field of fields) {
            const side = field.field === 'endA' ? 'a' : 'b';
            for (const [point, value, className, offset] of [
              [oldWire?.[side], field.from, 'revision-pin-old', -10],
              [newWire?.[side], field.to, 'revision-pin-new', 18]
            ]) {
              if (!point || ![point.x, point.y].every(Number.isFinite)) continue;
              pinMarks.append(S('circle', { cx: point.x, cy: point.y, r: 5, class: className }),
                S('text', { x: point.x + 9, y: point.y + offset, class: className }, shown(value)));
            }
          }
          window.HMotion?.reveal(pinMarks);
        });
        row.append(focus);
        for (const field of fields) row.append(h('span', 'diff-old', shown(field.from)), h('span', null, ' → '), h('span', 'diff-new', shown(field.to)));
        section.appendChild(row);
      }
      window.HMotion?.reveal(svg);
    });
    return section;
  }

  function render() {
    const rep = report;
    if (!rep || !rep.ok) return;

    /* --- Başlık: hangi taraf hangisi --- */
    const mineName = projectLabel(currentState());
    leadEl.className = 'diff-lead';
    clear(leadEl);
    const left = reversed ? mineName : loadedLabel;
    const right = reversed ? loadedLabel : mineName;
    /* left / right dosya ve proje adıdır: KULLANICI VERİSİ, çevrilmez. */
    leadEl.appendChild(h('span', 'diff-side diff-old-side', T('ui.diff.side.old', { name: left })));
    leadEl.appendChild(h('span', 'diff-arrow', '→'));
    leadEl.appendChild(h('span', 'diff-side diff-new-side', T('ui.diff.side.new', { name: right })));

    /* --- Sayı özeti --- */
    clear(sumEl);
    /* Kart adları bölüm adlarıyla AYNI anahtarlardan okunur: aynı kavramın
     * süzgeçte ve kartta farklı adı olması kullanıcıyı ikisinin ayrı şeyler
     * olduğuna inandırırdı. */
    const cards = [
      [T('ui.diff.sec.added'), rep.counts.added, 'sev-info'],
      [T('ui.diff.sec.removed'), rep.counts.removed, 'sev-error'],
      [T('ui.diff.sec.changed'), rep.counts.changed, 'sev-warning'],
      [T('ui.diff.sec.moved'), rep.counts.moved, 'sev-info'],
      [T('ui.diff.card.rebuilt'), rep.counts.rebuilt, 'sev-info'],
      [T('ui.diff.sec.meta'), rep.counts.meta, 'sev-info']
    ];
    const sum = h('div', 'drc-summary');
    cards.forEach(([tr, n, cls]) => {
      const card = h('div', 'drc-sum-card ' + (n ? cls : 'sev-info'));
      card.appendChild(h('div', 'drc-sum-n', String(n)));
      card.appendChild(h('div', 'drc-sum-t', tr));
      sum.appendChild(card);
    });
    sumEl.appendChild(sum);

    /* --- Kategori süzgeci (ui/drc.js panelindeki desenle aynı) --- */
    clear(filterEl);
    const total = rep.counts.added + rep.counts.removed + rep.counts.changed +
      rep.counts.moved + rep.counts.meta;
    filterEl.appendChild(mkFilter(T('ui.diff.filter.all'), 'all', total));
    SECTIONS.forEach((s) => filterEl.appendChild(
      mkFilter(T('ui.diff.sec.' + s.id), s.id, rep.counts[s.id])));

    /* --- Gövde --- */
    clear(bodyEl);
    const mine = currentState();
    if (mine && loadedState) {
      const preview = revisionCurtain(rep, reversed ? mine : loadedState, reversed ? loadedState : mine);
      if (preview) bodyEl.appendChild(preview);
    }

    (rep.warnings || []).forEach((w) => bodyEl.appendChild(h('div', 'warn-banner', w)));

    if (rep.nothingAtAll) {
      const okBox = h('div', 'drc-clean');
      okBox.appendChild(h('div', 'drc-clean-icon', '✓'));
      okBox.appendChild(h('div', null, T('ui.diff.same')));
      bodyEl.appendChild(okBox);
      return;
    }
    if (rep.designIdentical) {
      bodyEl.appendChild(h('div', 'diff-note', T('ui.diff.designSame')));
    }

    /* Çizilen bölüm SAYILIR; "bodyEl boş mu" diye bakmak yanlış olurdu, çünkü
     * uyarı bandı ve açıklama notu da aynı kabın içinde duruyor. */
    let drawn = 0;
    SECTIONS.forEach((s) => {
      if (filter !== 'all' && filter !== s.id) return;
      const node = renderSection(s, rep);
      if (node) { bodyEl.appendChild(node); drawn++; }
    });

    /* Süzgeç bir kategoriyi seçtiyse ve o kategori boşsa, boş ekran bırakmak
     * "arayüz bozuldu" gibi okunur; açıkça söylenir. */
    if (!drawn) {
      bodyEl.appendChild(h('div', 'empty-note', T('ui.diff.emptyFilter')));
    }

    bodyEl.appendChild(h('div', 'panel-hint', T('ui.diff.footHint')));
  }

  function projectLabel(state) {
    const m = (state && state.meta) || {};
    /* Doküman no / proje adı / revizyon KULLANICI VERİSİDİR. */
    const name = m.drawingNumber || m.projectName || T('ui.diff.proj.unnamed');
    return T('ui.diff.proj.label', { name: name }) +
      (m.revision ? T('ui.diff.proj.rev', { rev: m.revision }) : '');
  }

  function mkFilter(label, id, n) {
    const b = h('button', 'tbtn' + (filter === id ? ' on' : ''),
      label + (n != null ? ' (' + n + ')' : ''));
    b.addEventListener('click', () => { filter = id; render(); });
    return b;
  }

  /* ================= Bölümler ================= */

  function renderSection(def, rep) {
    if (def.id === 'production') return renderProduction(rep);
    if (def.id === 'meta') return renderMeta(rep);
    if (def.id === 'changed') return renderChanged(rep);
    if (def.id === 'moved') return renderMoved(rep);
    return renderPlain(def, rep);
  }

  function sectionTitle(text, n) {
    return h('div', 'modal-section-title', text + (n != null ? ' (' + n + ')' : ''));
  }

  /* Kırpma uyarısı — kaç satırın gizlendiği yazılır. */
  function trimNote(parent, total, drawnCount) {
    if (total > drawnCount) {
      parent.appendChild(h('div', 'diff-more',
        T('ui.diff.trim', { n: total - drawnCount, max: MAX_ROWS })));
    }
  }

  /* Alan | Eski | Yeni tablosu. Üç sütun ŞART: "değişti" demek yetmez. */
  function changeTable(changes) {
    const table = h('table', 'mini-table diff-table');
    const tb = h('tbody');
    const head = h('tr');
    head.appendChild(h('th', null, T('ui.diff.col.field')));
    head.appendChild(h('th', null, T('ui.diff.col.old')));
    head.appendChild(h('th', null, T('ui.diff.col.new')));
    tb.appendChild(head);
    changes.forEach((c) => {
      const tr = h('tr');
      const label = h('td', 'diff-field');
      /* c.label çekirdeğin alan kütüğünden gelir (sözlük notu, 1). */
      label.appendChild(h('span', null, c.label));
      /* Fiziksel alan = tezgâhta iş değişir. Belge alanından ayırt edilmezse
       * kullanıcı her satırı aynı ağırlıkta okur. */
      if (c.phys) label.appendChild(h('span', 'diff-phys', T('ui.diff.phys')));
      tr.appendChild(label);
      tr.appendChild(h('td', 'diff-old', shown(c.from)));
      tr.appendChild(h('td', 'diff-new', shown(c.to)));
      tb.appendChild(tr);
    });
    table.appendChild(tb);
    return table;
  }

  const PIN_STATE_CLS = { added: 'sev-info', removed: 'sev-error', changed: 'sev-warning' };

  function renderChanged(rep) {
    const groups = rep.sections.changed;
    if (!groups.length) return null;
    const wrap = h('div');
    wrap.appendChild(sectionTitle(T('ui.diff.sec.changed'), rep.counts.changed));

    groups.forEach((g) => {
      const box = h('div', 'drc-group sev-warning');
      const head = h('div', 'drc-group-head');
      head.appendChild(h('span', 'drc-sev-tag sev-warning', T('ui.diff.tag.changed')));
      /* g.kindTr çekirdeğin tür kütüğünden gelir (sözlük notu, 1). */
      head.appendChild(h('span', 'drc-rule-name', g.kindTr));
      head.appendChild(h('span', 'drc-count', T('ui.diff.count.items', { n: g.rows.length })));
      box.appendChild(head);

      const rows = g.rows.slice(0, MAX_ROWS);
      rows.forEach((r) => {
        const item = h('div', 'drc-item');
        const msg = h('div', 'drc-msg');
        msg.appendChild(h('span', 'drc-ref', r.name));
        /* Ad da değiştiyse (Ref Des yeniden yazıldıysa) eski adı görünmeli,
         * yoksa kullanıcı satırı kendi listesinde bulamaz. */
        if (r.oldName && r.oldName !== r.name) {
          msg.appendChild(document.createTextNode(T('ui.diff.oldName', { name: r.oldName })));
        }
        item.appendChild(msg);
        if (r.rebuilt) {
          item.appendChild(h('div', 'drc-hint', T('ui.diff.rebuiltHint')));
        }
        if (r.changes.length) item.appendChild(changeTable(r.changes));

        (r.pins || []).slice(0, MAX_ROWS).forEach((p) => {
          const pin = h('div', 'diff-pin');
          const tag = h('span', 'drc-sev-tag ' + PIN_STATE_CLS[p.state], T('ui.diff.pin.' + p.state));
          pin.appendChild(tag);
          pin.appendChild(h('span', 'drc-ref', T('ui.diff.cavity', { num: shown(p.num) })));
          if (p.changes && p.changes.length) pin.appendChild(changeTable(p.changes));
          item.appendChild(pin);
        });
        box.appendChild(item);
      });
      trimNote(box, g.rows.length, rows.length);
      wrap.appendChild(box);
    });
    return wrap;
  }

  function renderPlain(def, rep) {
    const groups = rep.sections[def.id];
    if (!groups || !groups.length) return null;
    const isAdd = def.id === 'added';
    const sev = isAdd ? 'sev-info' : 'sev-error';

    const wrap = h('div');
    const secName = T('ui.diff.sec.' + def.id);
    wrap.appendChild(sectionTitle(secName, rep.counts[def.id]));
    groups.forEach((g) => {
      const box = h('div', 'drc-group ' + sev);
      const head = h('div', 'drc-group-head');
      head.appendChild(h('span', 'drc-sev-tag ' + sev, secName));
      head.appendChild(h('span', 'drc-rule-name', g.kindTr));
      head.appendChild(h('span', 'drc-count', T('ui.diff.count.items', { n: g.rows.length })));
      box.appendChild(head);

      const rows = g.rows.slice(0, MAX_ROWS);
      rows.forEach((r) => {
        const item = h('div', 'drc-item');
        const msg = h('div', 'drc-msg');
        msg.appendChild(h('span', 'drc-ref', r.name));
        msg.appendChild(document.createTextNode(
          T(isAdd ? 'ui.diff.addedNote' : 'ui.diff.removedNote')));
        item.appendChild(msg);
        box.appendChild(item);
      });
      trimNote(box, g.rows.length, rows.length);
      wrap.appendChild(box);
    });
    return wrap;
  }

  function renderMoved(rep) {
    const groups = rep.sections.moved;
    if (!groups.length) return null;
    const wrap = h('div');
    wrap.appendChild(sectionTitle(T('ui.diff.sec.movedFull'), rep.counts.moved));
    wrap.appendChild(h('div', 'drc-hint', T('ui.diff.movedHint')));
    groups.forEach((g) => {
      const box = h('div', 'drc-group sev-info');
      const head = h('div', 'drc-group-head');
      head.appendChild(h('span', 'drc-sev-tag sev-info', T('ui.diff.tag.moved')));
      head.appendChild(h('span', 'drc-rule-name', g.kindTr));
      head.appendChild(h('span', 'drc-count', T('ui.diff.count.items', { n: g.rows.length })));
      box.appendChild(head);
      const rows = g.rows.slice(0, MAX_ROWS);
      rows.forEach((r) => {
        const item = h('div', 'drc-item');
        const msg = h('div', 'drc-msg');
        msg.appendChild(h('span', 'drc-ref', r.name));
        msg.appendChild(document.createTextNode(
          (r.changes || []).map((c) => c.label + ': ' + shown(c.from) + ' → ' + shown(c.to)).join(', ')));
        item.appendChild(msg);
        box.appendChild(item);
      });
      trimNote(box, g.rows.length, rows.length);
      wrap.appendChild(box);
    });
    return wrap;
  }

  function renderMeta(rep) {
    const rows = rep.sections.meta;
    if (!rows.length) return null;
    const wrap = h('div');
    wrap.appendChild(sectionTitle(T('ui.diff.sec.metaFull'), rows.length));
    const box = h('div', 'drc-group sev-info');
    const item = h('div', 'drc-item');
    item.appendChild(changeTable(rows));
    box.appendChild(item);
    wrap.appendChild(box);
    return wrap;
  }

  /* Üretim etkisi: "hangi konektör açılacak, hangi damar değişecek, hangi
   * kontak yeniden kıvrılacak". Bu bölüm ham fark listesinin ÖZETİ değil,
   * farklı bir sorunun cevabıdır; o yüzden en üstte ve kendi başlığıyla durur. */
  function renderProduction(rep) {
    const p = rep.sections.production;
    const wrap = h('div');
    wrap.appendChild(sectionTitle(T('ui.diff.sec.production')));

    const lines = h('div', 'drc-group ' + (p.openConnectors.length ? 'sev-warning' : 'sev-info'));
    /* p.lines çekirdekte HAZIR METİN olarak üretilir (sözlük notu, 2). */
    (p.lines || []).forEach((l) => {
      const row = h('div', 'drc-item');
      row.appendChild(h('div', 'drc-msg', l));
      lines.appendChild(row);
    });
    if (!(p.lines || []).length) {
      lines.appendChild(h('div', 'empty-note', T('ui.diff.prod.noSummary')));
    }
    wrap.appendChild(lines);

    if (p.openConnectors.length) {
      wrap.appendChild(sectionTitle(T('ui.diff.prod.open'), p.openConnectors.length));
      const box = h('div', 'drc-group sev-warning');
      p.openConnectors.slice(0, MAX_ROWS).forEach((c) => {
        const item = h('div', 'drc-item');
        const msg = h('div', 'drc-msg');
        msg.appendChild(h('span', 'drc-ref', c.refDes));
        /* Pin numaraları KULLANICI VERİSİDİR; yalnız önündeki söz çevrilir. */
        msg.appendChild(document.createTextNode(c.cavities.length
          ? T('ui.diff.prod.cavities', { list: c.cavities.join(', ') })
          : T('ui.diff.prod.shellWork')));
        item.appendChild(msg);
        (c.reasons || []).forEach((r) => item.appendChild(h('div', 'drc-hint', r)));
        box.appendChild(item);
      });
      trimNote(box, p.openConnectors.length, Math.min(p.openConnectors.length, MAX_ROWS));
      wrap.appendChild(box);
    }

    if (p.recrimp.length) {
      wrap.appendChild(sectionTitle(T('ui.diff.prod.recrimp'), p.recrimp.length));
      const table = h('table', 'data-table diff-table');
      const tb = h('tbody');
      const head = h('tr');
      ['refDes', 'cavity', 'wire', 'reason'].forEach((k) =>
        head.appendChild(h('th', null, T('ui.diff.prod.col.' + k))));
      tb.appendChild(head);
      p.recrimp.slice(0, MAX_ROWS).forEach((r) => {
        const tr = h('tr');
        tr.appendChild(h('td', null, shown(r.refDes)));
        tr.appendChild(h('td', null, shown(r.cavity)));
        tr.appendChild(h('td', null, shown(r.wire)));
        tr.appendChild(h('td', null, shown(r.reason)));
        tb.appendChild(tr);
      });
      table.appendChild(tb);
      wrap.appendChild(table);
      trimNote(wrap, p.recrimp.length, Math.min(p.recrimp.length, MAX_ROWS));
    }

    /* Yalnız belge güncellemesi gerektiren uçlar: tezgâhta iş yok ama çizim
     * değişti. Ayrı listelenmezse "hiç iş yok" sanılıp belge güncellenmez. */
    const docOnly = (p.connectors || []).filter((c) => !c.open && c.documentation.length);
    if (docOnly.length) {
      wrap.appendChild(sectionTitle(T('ui.diff.prod.docOnly'), docOnly.length));
      const box = h('div', 'drc-group sev-info');
      docOnly.slice(0, MAX_ROWS).forEach((c) => {
        const item = h('div', 'drc-item');
        const msg = h('div', 'drc-msg');
        msg.appendChild(h('span', 'drc-ref', c.refDes));
        msg.appendChild(document.createTextNode(c.documentation.join(' · ')));
        item.appendChild(msg);
        box.appendChild(item);
      });
      trimNote(box, docOnly.length, Math.min(docOnly.length, MAX_ROWS));
      wrap.appendChild(box);
    }
    return wrap;
  }

  /* ================= Kurulum ================= */

  function init(opts) {
    const o = opts || {};
    if (typeof o.getState === 'function') getStateFn = o.getState;
  }

  /* Dil değişimi: kabuk BİR KEZ kurulup saklandığı için başlık, düğmeler ve
   * "Dosya Seç…" etiketi eski dilde kalırdı. Kabuk atılıp yeniden kurulur;
   * yüklenmiş dosya (loadedState) KORUNUR, çünkü dil değiştirmek kullanıcının
   * karşılaştırma seçimini geri almak anlamına gelmez. */
  if (typeof window !== 'undefined' && window.HI18n && HI18n.onUiLangChange) {
    HI18n.onUiLangChange(() => {
      if (!overlay) return;
      const wasOpen = isOpen();
      try {
        if (overlay.parentNode && overlay.parentNode.removeChild) overlay.parentNode.removeChild(overlay);
      } catch (e) { /* yoksay */ }
      overlay = null;
      leadEl = sumEl = filterEl = bodyEl = dirBtn = null;
      if (wasOpen) { try { open(); } catch (e) { /* yoksay */ } }
    });
  }

  window.HDiffUi = {
    init, open, close, isOpen,
    /* Saf katman — DOM'suz sınanabilir. */
    parseProject, buildReport, sectionOf, looksLikeProject,
    /* Her iki dosya seçme yolunun buluştuğu kapı; testler gerçek yolu buradan
     * sürer (dosya seçici sahnesi olmadan). */
    applyProjectText,
    SECTIONS, META_TR, MAX_ROWS
  };
})();
