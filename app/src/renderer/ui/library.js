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
 */
(function () {
  let overlay, tabsEl, listEl, detailEl, searchEl, countEl, formEl, addBtn, noteEl;
  let activeTab = 'connectors';
  let query = '';
  let selectedId = null;
  let formOpen = false;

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

  function trOf(list, id) {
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
    if (typeof v === 'boolean') return v ? 'Evet' : 'Hayır';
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
      custom: !!e.custom, symbol: e.symbol, raw: e
    }));
  }

  function connectorDetail(r) {
    const e = r.raw;
    const sh = e.shell || {};
    return [
      ['Ad / Seri', e.name], ['Aile', e.family], ['Üretici', e.manufacturer],
      ['Parça No Deseni', e.partPattern], ['Çizim Sembolü', e.symbol],
      ['Yüz Yerleşimi', trOf(window.HFace ? HFace.LAYOUTS : [], e.faceLayout)],
      ['Cinsiyet', trOf(HSchema.GENDERS, e.gender)],
      ['Montaj Tipi', trOf(HSchema.MOUNT_TYPES, e.mountType)],
      ['Gövde (Shell)', sh.present ? (sh.style || 'Var') : 'Yok'],
      ['Gövde Bağlanabilir', sh.present ? !!sh.groundable : '—'],
      ['Varsayılan Buşon', trOf(HSchema.BOOT_TYPES, e.defaultBoot)],
      ['Varsayılan Backshell', trOf(HSchema.BACKSHELL_TYPES, e.defaultBackshell)],
      ['Insert Ailesi', e.insertFamily],
      ['Tipik Pin Sayıları', e.commonPinCounts],
      ['Sabit Pin Sayısı', e.fixedPinCount],
      ['Kütle (g)', e.massG],
      ['Not', e.note]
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
      ['Ad', e.name], ['Aile', e.family], ['Üretici', e.manufacturer],
      ['Parça No', e.partNumber],
      ['Terminal Tipi', trOf(HSchema.TERMINAL_TYPES, e.terminalType)],
      ['Bıçak / Ölçü', e.bladeSize], ['AWG Aralığı', e.awgRange],
      ['Kesit (mm²)', e.crossSectionMm2], ['Malzeme', e.material],
      ['Kaplama', e.plating], ['Yalıtım', e.insulation],
      ['Anma Akımı (A)', e.ratedCurrentA], ['Anma Gerilimi (V)', e.ratedVoltageV],
      ['Standart', e.standard], ['Kıvırma Aleti', e.crimpTool],
      ['Kütle (g)', e.massG], ['Kaynak', e.source], ['Not', e.note]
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
        ['Ad', e.name], ['Üretici', e.manufacturer], ['Parça No', e.partNumber],
        ['Damar Sayısı', e.conductorCount], ['Kesit (AWG)', e.awg],
        ['Ekranlı', e.shielded], ['Standart', e.standard],
        ['Dış Çap (mm)', e.odMm], ['Kütle (g/m)', e.massPerMeterG], ['Not', e.note]
      ];
    }
    return [
      ['Ad', e.name], ['Kategori', HCables.categoryLabel(e.category)],
      ['Standart', e.standard], ['Parça No Deseni', e.partPattern],
      ['Üretici Örnekleri', e.manufacturerExamples],
      ['Damar Sayısı', e.conductorCount], ['Kesit (AWG)', e.awg],
      ['Bükümlü', e.twisted], ['Ekranlı', e.shielded],
      ['Ekran Tipi', e.shieldType ? HCables.shieldTypeLabel(e.shieldType) : null],
      ['Empedans (Ω)', e.impedanceOhm], ['Dış Çap (mm)', e.odMm],
      ['Sıcaklık (°C)', e.temperatureC], ['Gerilim (V)', e.voltageV],
      ['Kılıf Malzemesi', e.jacketMaterial],
      ['Damar Renkleri', e.conductors.map((c) => c.num + ':' + (c.color.base || '?') +
        (c.color.stripe ? '/' + c.color.stripe : '') + (c.fn ? ' (' + c.fn + ')' : ''))],
      ['Not', e.note]
    ];
  }

  function contactRows() {
    const builtin = ((window.HContacts && HContacts.CONTACTS) || []).map((e) => ({
      id: 'size-' + e.size, name: 'Kontak Boyutu #' + e.size,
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
        ['Ad', e.name], ['Kontak Boyutu', e.size], ['Üretici', e.manufacturer],
        ['Pim (Pin) P/N', e.pinPN], ['Soket P/N', e.socketPN],
        ['AWG (en ince)', e.awgMin], ['AWG (en kalın)', e.awgMax],
        ['Akım (A)', e.currentA], ['Kıvırma Aleti', e.tool],
        ['Pozisyoner', e.positioner], ['Not', e.note]
      ];
    }
    const strip = (window.HCrimpSpec && HCrimpSpec.stripLength) ? HCrimpSpec.stripLength(e.size) : null;
    return [
      ['Kontak Boyutu', '#' + e.size],
      ['AWG Aralığı', e.awgMax + ' – ' + e.awgMin],
      ['Anma Akımı (A)', e.currentA],
      ['Pim (Pin) P/N', e.pinPN], ['Soket P/N', e.socketPN],
      ['Kıvırma Aleti', e.tool], ['Pozisyoner', e.positioner],
      ['Soyma Boyu (mm)', strip ? strip.min + ' – ' + strip.max : null],
      ['Not', e.note]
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
        ['Ad', e.name], ['Üretici', e.manufacturer], ['Parça No', e.partNumber],
        ['Çizim Tipi', e.bodyType], ['Kabuk Boyutu', e.shellSize],
        ['Kablo Girişi (mm)', e.entryMm], ['Kütle (g)', e.massG],
        ['EHSİM Stok No', e.ehsimStockNo], ['Not', e.note]
      ];
    }
    /* Yerleşik katalog kaydı. null alanlar val() sayesinde "—" görünür; bu
     * kataloglarda null "BİLİNMİYOR" demektir (bkz. data/backshells.js). */
    return [
      ['Ad', e.name], ['Aile', e.family],
      ['İşlev', window.HBackshells ? HBackshells.roleLabel(e.role) : e.role],
      ['Üretici', e.manufacturer], ['Parça No Deseni', e.partPattern],
      ['Çizim Tipi', trOf(HSchema.BACKSHELL_TYPES, e.type)],
      ['Katalog Sembolü', e.symbol],
      ['Uyumlu Kabuk Boyutları', e.shellSizes],
      ['Çıkış Açısı (°)', e.angle],
      ['EMI Bant Sonlandırma', e.emiBand], ['Gerilim Azaltıcı', e.strainRelief],
      ['Kablo Girişi (mm)', e.cableEntryMm], ['Kütle (g)', e.massG],
      ['EHSİM Stok No', e.ehsimStockNo],
      ['Standart', e.standard], ['Doğrulanmış', e.verified],
      ['Kaynak', e.source], ['Not', e.note]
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
          sub: rec.contacts + ' kavite' + (rec.verified ? '' : ' · doğrulanmalı'),
          pn: rec.sizeGroups.map((x) => '#' + x.size + '×' + x.count).join(' + '),
          custom: false, symbol: '', raw: Object.assign({ familyTr: f.tr }, rec)
        });
      });
    });
    return out;
  }

  function insertDetail(r) {
    const e = r.raw;
    return [
      ['Aile', e.familyTr], ['Düzen Kodu', e.code],
      ['Kavite Sayısı', e.contacts],
      ['Kontak Boyutu Dağılımı', e.sizeGroups.map((x) => '#' + x.size + ' × ' + x.count)],
      ['Sıra Dağılımı', e.rows],
      ['Doğrulanmış', e.verified], ['Kaynak', e.source], ['Not', e.note]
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
      ['Tip', e.id], ['Aile', e.family], ['Şartname', e.spec],
      ['Yalıtım', e.insulation], ['Kaplama', e.plating],
      ['Sıcaklık (°C)', e.tempC], ['Gerilim (V)', e.voltV],
      ['AWG Aralığı', e.awgRange ? (e.awgRange.thin + ' – ' + e.awgRange.thick) : null],
      ['Yalıtım Duvarı (mm)', e.wallMm], ['Damar Sayısı', e.conductors],
      ['Ekranlı', e.shielded], ['Not', e.note]
    ];
  }

  function crimpRows() {
    if (!window.HCrimpSpec) return [];
    return HCrimpSpec.PULL_FORCE.map((r) => {
      const f = HCrimpSpec.pullForce(r.awg);
      return {
        id: 'awg-' + r.awg, name: 'AWG ' + r.awg,
        sub: 'asgari çekme kuvveti', pn: f ? (f.lbf + ' lbf · ' + f.newton + ' N') : '',
        custom: false, symbol: '', raw: r
      };
    });
  }

  function crimpDetail(r) {
    const f = HCrimpSpec.pullForce(r.raw.awg);
    return [
      ['Kesit', 'AWG ' + r.raw.awg],
      ['Asgari Çekme Kuvveti', f ? f.lbf + ' lbf' : null],
      ['Asgari Çekme Kuvveti (SI)', f ? f.newton + ' N' : null],
      ['Kıvırma Yüksekliği Yöntemi', HCrimpSpec.CRIMP_HEIGHT_METHOD]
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
    return [{ id: '', tr: '(terminal tipinden gelsin)' }].concat(
      Object.keys(HSymbols.SYMBOLS)
        .filter((k) => HSymbols.SYMBOLS[k].group === 'Terminal')
        .map((k) => ({ id: k, tr: HSymbols.SYMBOLS[k].label })));
  }

  const TABS = [
    {
      id: 'connectors', tr: 'Konektörler', rows: connectorRows, detail: connectorDetail,
      /* Konektörler kendi eski depolama anahtarını kullanır (bkz. data/library.js) */
      addFn: (v) => HLibrary.addCustom(v),
      delFn: (id) => HLibrary.removeCustom(id),
      form: [
        { key: 'name', tr: 'Ad / Seri', required: true, ph: 'ör. MIL-DTL-38999 Seri III Fiş' },
        { key: 'manufacturer', tr: 'Üretici', ph: 'ör. Glenair' },
        { key: 'partPattern', tr: 'Parça No Deseni', ph: 'ör. D38999/26W__' },
        { key: 'symbol', tr: 'Çizim Sembolü', opts: connectorSymbolOptions },
        { key: 'gender', tr: 'Cinsiyet', opts: () => HSchema.GENDERS },
        { key: 'faceLayout', tr: 'Yüz Yerleşimi', opts: () => (window.HFace ? HFace.LAYOUTS : []) },
        { key: 'mountType', tr: 'Montaj Tipi', opts: () => HSchema.MOUNT_TYPES },
        { key: 'defaultBoot', tr: 'Varsayılan Buşon', opts: () => HSchema.BOOT_TYPES },
        { key: 'defaultBackshell', tr: 'Varsayılan Backshell', opts: () => HSchema.BACKSHELL_TYPES },
        { key: 'shellPresent', tr: 'Gövde (Shell)', opts: () => [{ id: '1', tr: 'Var' }, { id: '0', tr: 'Yok' }] },
        { key: 'massG', tr: 'Kütle (g)', num: true, ph: 'boş = bilinmiyor' },
        { key: 'note', tr: 'Not' }
      ],
      /* Form değerleri kütüphane kaydı şemasına burada çevrilir: shell bir
       * nesnedir, numbering varsayılanı gerekir. */
      build: (v) => ({
        name: v.name, family: v.name, manufacturer: v.manufacturer,
        partPattern: v.partPattern, symbol: v.symbol, faceLayout: v.faceLayout,
        gender: v.gender, mountType: v.mountType,
        shell: { present: v.shellPresent === '1', groundable: true },
        numbering: { scheme: 'numeric', order: 'row' },
        defaultBoot: v.defaultBoot, defaultBackshell: v.defaultBackshell,
        commonPinCounts: [],
        massG: v.massG === '' || v.massG == null ? null : Number(v.massG),
        note: v.note
      })
    },
    {
      id: 'terminals', tr: 'Terminaller', rows: terminalRows, detail: terminalDetail,
      part: 'terminal',
      form: [
        { key: 'name', tr: 'Ad', required: true, ph: 'ör. Halka Uç M5 · 16-14 AWG' },
        { key: 'manufacturer', tr: 'Üretici' },
        { key: 'partNumber', tr: 'Parça No' },
        { key: 'terminalType', tr: 'Terminal Tipi', opts: () => HSchema.TERMINAL_TYPES },
        { key: 'symbol', tr: 'Çizim Sembolü', opts: terminalSymbolOptions },
        { key: 'awgRange', tr: 'AWG Aralığı', ph: 'ör. 16-14' },
        { key: 'material', tr: 'Malzeme' },
        { key: 'plating', tr: 'Kaplama' },
        { key: 'ratedCurrentA', tr: 'Anma Akımı (A)', num: true },
        { key: 'crimpTool', tr: 'Kıvırma Aleti' },
        { key: 'massG', tr: 'Kütle (g)', num: true, ph: 'boş = bilinmiyor' },
        { key: 'note', tr: 'Not' }
      ]
    },
    {
      id: 'cables', tr: 'Kablolar', rows: cableRows, detail: cableDetail,
      part: 'cable',
      form: [
        { key: 'name', tr: 'Ad', required: true, ph: 'ör. 4 damar ekranlı 22 AWG' },
        { key: 'manufacturer', tr: 'Üretici' },
        { key: 'partNumber', tr: 'Parça No' },
        { key: 'conductorCount', tr: 'Damar Sayısı', num: true },
        { key: 'awg', tr: 'Kesit (AWG)' },
        { key: 'shielded', tr: 'Ekranlı', opts: () => [{ id: '', tr: 'Hayır' }, { id: '1', tr: 'Evet' }] },
        { key: 'standard', tr: 'Standart', ph: 'ör. MIL-DTL-27500' },
        { key: 'odMm', tr: 'Dış Çap (mm)', num: true },
        { key: 'massPerMeterG', tr: 'Kütle (g/m)', num: true, ph: 'boş = bilinmiyor' },
        { key: 'note', tr: 'Not' }
      ]
    },
    {
      id: 'contacts', tr: 'Kontaklar / Pinler', rows: contactRows, detail: contactDetail,
      part: 'contact',
      form: [
        { key: 'name', tr: 'Ad', required: true, ph: 'ör. #22D pim kontak — gümüş kaplı' },
        { key: 'size', tr: 'Kontak Boyutu', ph: 'ör. 22D' },
        { key: 'manufacturer', tr: 'Üretici' },
        { key: 'pinPN', tr: 'Pim (Pin) P/N' },
        { key: 'socketPN', tr: 'Soket P/N' },
        { key: 'awgMin', tr: 'AWG (en ince)', num: true },
        { key: 'awgMax', tr: 'AWG (en kalın)', num: true },
        { key: 'currentA', tr: 'Anma Akımı (A)', num: true },
        { key: 'tool', tr: 'Kıvırma Aleti' },
        { key: 'positioner', tr: 'Pozisyoner' },
        { key: 'note', tr: 'Not' }
      ]
    },
    {
      id: 'backshells', tr: 'Backshell / Buşon', rows: backshellRows, detail: backshellDetail,
      part: 'backshell',
      /* Sekme boşken (ör. data/backshells.js yüklenmediyse) gösterilen açıklama.
       * Yerleşik katalog artık var; boşluk görülüyorsa sebebi eksik dosyadır. */
      emptyNote: 'Yerleşik backshell kataloğu yüklenemedi (data/backshells.js). ' +
        'Kullandığınız gerçek parçaları buraya ekleyebilirsiniz; parça numarası, ' +
        'stok numarası ve kütle malzeme listesine taşınır.',
      form: [
        { key: 'name', tr: 'Ad', required: true, ph: 'ör. Glenair 90° EMI backshell — kabuk 13' },
        { key: 'manufacturer', tr: 'Üretici' },
        { key: 'partNumber', tr: 'Parça No' },
        {
          key: 'bodyType', tr: 'Çizim Tipi',
          /* Backshell ve buşon tipleri TEK listede birleştirilir: kullanıcı için
           * ikisi de "konektörün arkasına takılan parça"dır, ayrı iki açılır
           * liste gereksiz bir ayrım olurdu. Önek hangisi olduğunu söyler. */
          opts: () => HSchema.BACKSHELL_TYPES.filter((b) => b.id !== 'none')
            .map((b) => ({ id: 'backshell:' + b.id, tr: 'Backshell · ' + b.tr }))
            .concat(HSchema.BOOT_TYPES.filter((b) => b.id !== 'none')
              .map((b) => ({ id: 'boot:' + b.id, tr: 'Buşon · ' + b.tr })))
        },
        { key: 'shellSize', tr: 'Kabuk Boyutu', ph: 'ör. 13' },
        { key: 'entryMm', tr: 'Kablo Girişi (mm)', num: true },
        { key: 'massG', tr: 'Kütle (g)', num: true, ph: 'boş = bilinmiyor' },
        /* EHSİM stok numarası kuruma özgüdür; yerleşik katalogda daima null
         * bırakılır (bkz. data/backshells.js), kullanıcı burada girer ve
         * core/derive.js onu Malzeme Listesi'ne taşır. */
        { key: 'ehsimStockNo', tr: 'EHSİM Stok No' },
        { key: 'note', tr: 'Not' }
      ]
    },
    {
      id: 'inserts', tr: 'Insert Düzenleri', rows: insertRows, detail: insertDetail,
      readOnlyNote: 'Insert (kavite) düzenleri MIL-STD-1560 ve muadili standart ' +
        'tablolarıdır; kavite sayısı ve kontak boyutu denetimleri (core/drc.js) ' +
        'doğrudan buradan okur. Kullanıcı satırı hesaba katılamayacağı için bu ' +
        'sekme salt okunurdur.'
    },
    {
      id: 'wirespec', tr: 'Tel Şartnamesi', rows: wirespecRows, detail: wirespecDetail,
      readOnlyNote: 'Tel şartnamesi tablosu (MIL-DTL-22759 / 27500 / 81044) direnç, ' +
        'akım, dış çap ve kütle hesaplarının girdisidir. Şartname değerlerinin ' +
        'arasına kullanıcı kaydı karışırsa "bu değer standarttan mı geliyor?" ' +
        'sorusu cevapsız kalır; bu sekme salt okunurdur.'
    },
    {
      id: 'crimp', tr: 'Kıvırma Değerleri', rows: crimpRows, detail: crimpDetail,
      readOnlyNote: 'Asgari çekme kuvvetleri IPC/WHMA-A-620 ve MIL-T-7928 ailesinin ' +
        'kabul kriterleridir; kalite şartnamesi niteliğinde olduğu için uygulama ' +
        'içinden değiştirilemez. Proje kendi kriterini kullanıyorsa kıvırma ' +
        'çizelgesindeki notlara yazılmalıdır.'
    }
  ];

  function tabDef(id) {
    return TABS.find((t) => t.id === id) || TABS[0];
  }

  /* ================= Liste / detay ================= */

  function filteredRows(def) {
    const all = def.rows() || [];
    const q = norm(query).trim();
    if (!q) return all;
    const words = q.split(/\s+/);
    return all.filter((r) => {
      const hay = norm([r.id, r.name, r.sub, r.pn].join(' '));
      return words.every((w) => hay.indexOf(w) >= 0);
    });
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
        searchEl.value = '';
        render();
      });
      tabsEl.appendChild(b);
    });
  }

  function renderList(def) {
    const rows = filteredRows(def);
    listEl.innerHTML = '';
    countEl.textContent = rows.length + ' kayıt' +
      (query.trim() ? ' (süzüldü)' : '');

    if (!rows.length) {
      const note = h('div', 'lib-empty');
      note.textContent = query.trim()
        ? '"' + query + '" için kayıt yok.'
        : (def.emptyNote || 'Bu kategoride kayıt yok.');
      listEl.appendChild(note);
      return;
    }

    rows.forEach((r) => {
      const row = h('div', 'lib-row' + (r.id === selectedId ? ' sel' : ''));
      row.tabIndex = 0;
      const sym = symbolPreview(r.symbol, r.symKind);
      if (sym) {
        const s = h('span', 'lib-sym-wrap');
        s.innerHTML = sym;
        row.appendChild(s);
      }
      row.appendChild(h('span', 'lib-name', r.name || '(adsız)'));
      row.appendChild(h('span', 'lib-mfr', r.sub || ''));
      row.appendChild(h('span', 'lib-pn', r.pn || ''));
      row.appendChild(h('span', 'lib-tag' + (r.custom ? ' user' : ''), r.custom ? 'Kullanıcı' : 'Yerleşik'));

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
        del.title = 'Kullanıcı kaydını sil';
        del.addEventListener('click', (e) => {
          e.stopPropagation();
          if (def.delFn) def.delFn(r.id);
          else if (def.part) HLibrary.removeCustomPart(def.part, r.id);
          if (selectedId === r.id) selectedId = null;
          render();
          toast('Kütüphane kaydı silindi.');
        });
        row.appendChild(del);
      }
      listEl.appendChild(row);
    });
  }

  function renderDetail(def) {
    detailEl.innerHTML = '';
    const rows = filteredRows(def);
    const r = rows.find((x) => x.id === selectedId);
    if (!r) {
      detailEl.appendChild(h('div', 'lib-detail-empty',
        'Ayrıntıları görmek için soldaki listeden bir kayıt seçin.'));
      return;
    }

    detailEl.appendChild(h('div', 'lib-detail-title', r.name || '(adsız)'));
    const sym = symbolPreview(r.symbol, r.symKind);
    if (sym) {
      const s = h('div', 'lib-detail-sym');
      s.innerHTML = sym;
      detailEl.appendChild(s);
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

    formEl.appendChild(h('div', 'modal-section-title', 'Yeni ' + def.tr + ' Kaydı'));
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
    const save = h('button', 'mini-btn', '＋ Kütüphaneye Ekle');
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
        toast('Zorunlu alan (*) boş bırakılamaz; kayıt eklenmedi.', 'warn');
        return;
      }
      formOpen = false;
      selectedId = added.id;
      render();
      toast('Kütüphaneye eklendi: ' + added.name);
    });

    const cancel = h('button', 'mini-btn', 'Vazgeç');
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
    addBtn.textContent = '＋ Yeni Bileşen';
    addBtn.title = 'Bu kategoriye kendi parçanızı ekleyin';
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

    searchEl.addEventListener('input', () => {
      query = searchEl.value;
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

  window.HLibraryUi = { init, open, close, isOpen, TABS };
})();
