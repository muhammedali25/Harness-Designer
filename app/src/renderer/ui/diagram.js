/* Harness Designer - Blok şema editörü (SVG kanvas)
 *
 * Katman düzeni:
 *   defs      -> renk desenleri (şeritli kablolar)
 *   grid      -> kılavuz ızgara
 *   wires     -> kablolar
 *   entities  -> konektör / terminal / nokta / eleman
 *   overlay   -> çizim halindeki kablo, seçim çerçevesi (render'da silinmez)
 *
 * Görünüm dönüşümü tek bir <g id="viewport"> üzerinde tutulur; yakınlaştırma ve
 * kaydırma yalnızca bu transform'u değiştirir, yeniden çizim gerektirmez.
 *
 * ============ ÇEVİRİ (v2.14.0) ============
 *
 * Kanvasın SABİT metinleri (menü satırları, ipuçları, bildirimler, onay
 * soruları) ARAYÜZ dilindedir: HI18n.t / yerel T(). Ad alanı 'ui.diag.*',
 * sözlük bu dosyada durur (gerekçe: core/i18n.js bölüm 4 — modül tek başına
 * yüklendiğinde kendi metinlerine sahip olmalı; nitekim tests/viewsearch-test.js,
 * tests/canvasedit-test.js ve tests/wireroute-test.js bu dosyayı core/i18n.js
 * OLMADAN yüklüyor).
 *
 * BURADA ÇEVRİLMEYENLER — ve neden:
 *   · KULLANICI VERİSİ: Ref Des, sinyal adı, pin numarası/etiketi, kablo
 *     etiketi, parça/stok numarası, not. Kablo üstündeki etiket, test
 *     cihazının nokta listesi ve müşteri belgesi birbirini TUTMAK ZORUNDA.
 *   · KATALOG VERİSİ: HLibrary / HCables kayıt adları, üretici adları,
 *     standart referansları.
 *   · BAŞKA MODÜLÜN METNİ: DRC bulguları HDrc.check(state, { lang }) ile
 *     hazır gelir; tip adları HSchema.labelIn / kindLabelIn ile o dilde
 *     okunur. Metni buraya kopyalamak iki kopya demekti, kopyalar ayrışır.
 */
(function () {
  const SVGNS = 'http://www.w3.org/2000/svg';

  /* ================= Çeviri sözlüğü =================
   * Düz anahtar, dil başına ayrı harita (core/i18n.js bölüm 4). Anahtar
   * kümeleri iki dilde AYNI olmalıdır; tests/i18n-diagram-test.js bunu ve
   * "kaynakta kullanılan her anahtar tanımlı mı" sorusunu bekçiler. */
  const TEXT = {
    tr: {
      'ui.diag.keyboard.canvas': 'Blok Şema bağlantı alanı',
      'ui.diag.keyboard.help': 'Tab ile bağlantı uçlarına geçin. Ok tuşlarıyla ucu seçin. Enter veya Boşluk ile kabloyu başlatın ve bağlayın. Esc ile iptal edin. T ile Bağlantı İzi’ni açın.',
      'ui.diag.keyboard.noTrace': 'Bağlantı izini açmak için bir kablo veya bağlı bir uç seçin.',
      /* --- görünüm anahtarları (alt bar + Görünüm paneli) --- */
      'ui.diag.view.group.canvas': 'Kanvas',
      'ui.diag.view.group.highlight': 'Vurgulama',
      'ui.diag.view.group.wire': 'Kablo Gösterimi',
      'ui.diag.view.group.labels': 'Etiketler',
      'ui.diag.view.group.warnings': 'Uyarılar',

      'ui.diag.view.showGrid.name': 'Izgarayı Göster',
      'ui.diag.view.showGrid.short': 'Izgara',
      'ui.diag.view.showGrid.hint': 'Kanvas arka planındaki ölçü ızgarası çizilir.',
      'ui.diag.view.snapToGrid.name': 'Izgaraya Yapıştır',
      'ui.diag.view.snapToGrid.short': 'Yapıştır',
      'ui.diag.view.snapToGrid.hint': 'Taşınan öğeler ızgara adımlarına oturur.',
      'ui.diag.view.highlightNets.name': 'Netleri Vurgula',
      'ui.diag.view.highlightNets.short': 'Net',
      'ui.diag.view.highlightNets.hint': 'Seçtiğiniz kablonun ya da noktanın netleri vurgulanır, gerisi soluklaşır. Konektör seçiminde yalnız o kutu parlak kalır.',
      'ui.diag.view.dashUndefinedRoutes.name': 'Tanımsız Güzergâhları Kesikli Göster',
      'ui.diag.view.dashUndefinedRoutes.short': 'Tanımsız',
      'ui.diag.view.dashUndefinedRoutes.hint': 'Uzunluğu girilmemiş veya güzergâhı tanımlanmamış kablolar kesikli çizilir.',
      'ui.diag.view.showCoverings.name': 'Kaplamaları Göster',
      'ui.diag.view.showCoverings.short': 'Kaplama',
      'ui.diag.view.showCoverings.hint': 'Kablo kılıfı / örgü / makaron ve ortak ekran kaplamaları kanvasta çizilir.',
      'ui.diag.view.showPartNumbers.name': 'Parça Numaralarını Göster',
      'ui.diag.view.showPartNumbers.short': 'P/N',
      'ui.diag.view.showPartNumbers.hint': 'Konektör, terminal, nokta ve elemanlarda üretici parça numarası ile EHSİM stok numarası görünür.',
      'ui.diag.view.showWireNames.name': 'Kablo Adlarını Göster',
      'ui.diag.view.showWireNames.short': 'Kablo Adı',
      'ui.diag.view.showWireNames.hint': 'Kablonun üstündeki ad kutusu (hesaplanan bağlantı adı) çizilir.',
      'ui.diag.view.showLengths.name': 'Uzunlukları Göster',
      'ui.diag.view.showLengths.short': 'Ölçü',
      'ui.diag.view.showLengths.hint': 'Kablo etiketinin altındaki uzunluk / AWG / renk satırı gösterilir. Ad kapalıyken bu satır adın yerine çıkar.',
      'ui.diag.view.showWireNumbers.name': 'Kablo Numaralarını Göster',
      'ui.diag.view.showWireNumbers.short': 'Numara',
      'ui.diag.view.showWireNumbers.hint': 'Kablo etiketinin yanındaki kırmızı balon numarası çizilir; bu sayı Bağlantı Listesi\'ndeki "#" sütunuyla aynıdır.',
      'ui.diag.view.showPinNumbers.name': 'Pin Numaralarını Göster',
      'ui.diag.view.showPinNumbers.short': 'Pin',
      'ui.diag.view.showPinNumbers.hint': 'Konektör ve eleman uçlarındaki pin numarası ile sinyal adı gösterilir.',
      'ui.diag.view.showDestinations.name': 'Hedefleri Göster',
      'ui.diag.view.showDestinations.short': 'Hedef',
      'ui.diag.view.showDestinations.hint': 'Her uca bağlı kablonun karşı ucu, pinin yanında kısa biçimde yazılır (ör. → J2-5).',
      'ui.diag.view.showComponentIds.name': 'Eleman ID\'lerini Göster',
      'ui.diag.view.showComponentIds.short': 'ID',
      'ui.diag.view.showComponentIds.hint': 'Ref Des yanında öğenin iç kimliği (id) görünür — hata ayıklama ve dış veri eşleştirmesi için.',
      'ui.diag.view.showWarnings.name': 'Uyarıları Göster',
      'ui.diag.view.showWarnings.short': 'Uyarı',
      'ui.diag.view.showWarnings.hint': 'Kural denetiminde (DRC) bulgusu olan öğeler kanvasta uyarı rozetiyle işaretlenir.',

      /* --- bağlam (sağ tık) menüsü --- */
      'ui.diag.ctx.back': '‹ Geri',
      'ui.diag.ctx.len': 'Uzunluk (mm)',
      'ui.diag.ctx.canvas': 'Blok Şema',
      'ui.diag.ctx.actions': 'Bağlam komutları',
      'ui.diag.ctx.section.connector': 'Konektör',
      'ui.diag.ctx.section.add': 'Buraya ekle',
      'ui.diag.ctx.section.route': 'Güzergâh',
      'ui.diag.ctx.section.ends': 'Uç bağlantıları',
      'ui.diag.ctx.section.view': 'Görünüm',
      'ui.diag.ctx.openPins': 'Pinleri aç',
      'ui.diag.ctx.openPin': 'Pini düzenle',
      'ui.diag.ctx.drawFromPin': 'Bu pinden kablo çiz',
      'ui.diag.ctx.trace': 'Montajda bağlantıyı izle',
      'ui.diag.ctx.libraryShow': 'Katalog kaydını aç',
      'ui.diag.ctx.manualConnector': 'Konektör Ekle (elle)',
      'ui.diag.ctx.pinCount': '{n} pin',
      'ui.diag.ctx.fit': 'Ekrana Sığdır',
      'ui.diag.ctx.del': 'Sil',
      'ui.diag.ctx.del.multi': 'Seçilenleri Sil',
      'ui.diag.ctx.dup': 'Çoğalt',
      'ui.diag.ctx.dup.hint': 'kopyasını yanına koyar',
      'ui.diag.ctx.dup.multi': 'Seçilenleri Çoğalt',
      'ui.diag.ctx.dup.multi.hint': '{n} varlık',
      'ui.diag.ctx.inspector': 'Denetçide Düzenle',
      'ui.diag.ctx.selectAll': 'Tümünü Seç',
      'ui.diag.ctx.autoArrange': 'Otomatik Yerleşim',
      'ui.diag.ctx.search': 'Ara…',
      'ui.diag.ctx.sel.head': 'Seçim · {n} öğe',
      'ui.diag.ctx.sel.head.wires': ' ({n} kablo)',
      'ui.diag.ctx.swapEnds': 'Uçları Yer Değiştir',
      'ui.diag.ctx.selectNet': 'Netteki Kabloları Seç',
      'ui.diag.ctx.selectNet.hint': '{n} kablo',
      'ui.diag.ctx.selectNet.alone': 'Bu kablo tek başına bir net; seçilecek başka kablo yok.',
      'ui.diag.ctx.selectNet.title': 'Bu hatla elektriksel olarak aynı nette olan tüm kabloları seçer.',
      'ui.diag.ctx.wp.add': 'Ara Nokta Ekle',
      'ui.diag.ctx.wp.add.has': '{n} ara nokta var',
      'ui.diag.ctx.wp.add.none': 'hattı buradan bük',
      'ui.diag.ctx.wp.add.title': 'Tıklanan noktaya bir ara nokta koyar; sonra sürükleyerek taşıyabilirsiniz.',
      'ui.diag.ctx.wp.reset': 'Güzergâhı Sıfırla',
      'ui.diag.ctx.wp.reset.has': '{n} ara nokta silinir',
      'ui.diag.ctx.wp.reset.none': 'zaten otomatik',
      'ui.diag.ctx.wp.reset.title': 'Elle konmuş tüm ara noktaları siler.',
      'ui.diag.ctx.wp.reset.empty': 'Bu kabloda elle konmuş ara nokta yok.',
      'ui.diag.ctx.ungroup': 'Gruptan Çıkar',
      'ui.diag.ctx.group.head': 'Damar Grubu ({n} kablo)',
      'ui.diag.ctx.addTerminal': 'Terminal Ekle…',
      'ui.diag.ctx.addTerminal.hint': 'tip seçin',
      'ui.diag.ctx.terminalTypes': 'Terminal Tipleri',
      'ui.diag.ctx.addNode': 'Demet Noktası Ekle…',
      'ui.diag.ctx.addNode.hint': 'ek / dallanma / şase',
      'ui.diag.ctx.nodeTypes': 'Demet Üzerindeki Noktalar',
      'ui.diag.ctx.addComponent': 'Eleman Ekle…',
      'ui.diag.ctx.addComponent.hint': 'diyot / direnç / röle…',
      'ui.diag.ctx.componentTypes': 'Hat Üstü Elemanlar',
      'ui.diag.ctx.asm.title': 'Hazır Kablaj Ekle',
      'ui.diag.ctx.asm.recommended': 'Önerilen — konektöre uygun',
      'ui.diag.ctx.asm.cores': '{n} damar',
      'ui.diag.ctx.asm.coresEnds': '{n} damar · {name} uçlu',
      'ui.diag.ctx.asm.pick': 'Hazır Kablaj Ekle…',
      'ui.diag.ctx.asm.pick.hint': 'bu konektör için tanımlı eşleşme yok, katalogdan seçin',
      'ui.diag.ctx.asm.page': '{ref} için hazır kablaj',
      'ui.diag.ctx.asm.free.hint': 'iki ucu konektörlü bağımsız takım',
      'ui.diag.ctx.lib': 'Kütüphaneden Uygula…',
      'ui.diag.ctx.lib.hint': 'seri / parça numarası deseni',
      'ui.diag.ctx.lib.head': '{ref} — Kütüphaneden Uygula · {n} pin',
      'ui.diag.ctx.lib.missing': 'Kütüphane yüklenmedi.',
      'ui.diag.ctx.lib.groupHead': '{title} ({n})',
      'ui.diag.ctx.prop': 'Aynı Adı Yay',
      'ui.diag.ctx.prop.named': 'Aynı Adı Yay — {sig}',
      'ui.diag.ctx.prop.targets': '{n} uca yazılacak',
      'ui.diag.ctx.prop.conflicts': '{n} çakışma',
      'ui.diag.ctx.prop.same': '{n} zaten aynı',
      'ui.diag.ctx.prop.skipped': '{n} atlandı',
      'ui.diag.ctx.prop.stopped': '{list} dallanmasında durdu',
      'ui.diag.ctx.prop.nothing': 'Bu netteki tüm uçlarda ad zaten doğru.',
      'ui.diag.ctx.prop.title': '{src} pinindeki adı aynı elektriksel netteki uçlara yazar.',

      /* --- kütüphane menüsü: uyum dereceleri ve grup başlıkları --- */
      'ui.diag.fit.exact': 'Tam uyum',
      'ui.diag.fit.common': 'Tipik boy',
      'ui.diag.fit.range': 'Aile destekliyor',
      'ui.diag.fit.unknown': 'Bilinmiyor',
      'ui.diag.fit.mismatch': 'Farklı pin sayısı',
      'ui.diag.fitgroup.fit': 'Uyan Kayıtlar',
      'ui.diag.fitgroup.range': 'Aile Destekliyor',
      'ui.diag.fitgroup.unknown': 'Pin Sayısı Bilinmeyen',
      'ui.diag.fitgroup.other': 'Farklı Pin Sayılı',

      /* --- damar grubu komutları --- */
      'ui.diag.group.twisted-pair': 'Bükümlü Çift Yap',
      'ui.diag.group.twisted-triple': 'Bükümlü Üçlü Yap',
      'ui.diag.group.twisted-quad': 'Bükümlü Dörtlü Yap',
      'ui.diag.group.bundle': 'Demet Olarak Grupla',
      'ui.diag.group.shielded-group': 'Ortak Ekranlı Grup Yap',
      'ui.diag.group.make': '{name} Yap',
      'ui.diag.group.unverified': 'doğrulanamadı',

      /* --- onay soruları (window.confirm) --- */
      'ui.diag.confirm.pin.head': '{ref}: pin sayısı {cur} → {next}',
      'ui.diag.confirm.pin.wired': 'Kablosu olan ve silinecek pinler:',
      'ui.diag.confirm.pin.cleared': 'Ayrıca temizlenecek alanlar: {list}',
      'ui.diag.confirm.pin.go': 'Devam edilsin mi?',
      'ui.diag.confirm.prop.head': '{n} uçta FARKLI bir sinyal adı var:',
      'ui.diag.confirm.prop.overwrite': 'Bunların üzerine "{sig}" yazılsın mı?',
      'ui.diag.confirm.prop.no': 'Hayır: yalnızca boş olan {n} uç doldurulur.',

      /* --- bildirimler (toast) --- */
      'ui.diag.toast.del.n': '{n} öğe silindi.',
      'ui.diag.toast.del.one': 'Seçili öğe silindi.',
      'ui.diag.toast.dup.n': '{n} öğe çoğaltıldı.',
      'ui.diag.toast.dup.conn': 'Konektör çoğaltıldı.',
      'ui.diag.toast.dup.item': 'Öğe çoğaltıldı.',
      'ui.diag.toast.netSelected': '{n} kablo seçildi.',
      'ui.diag.toast.routeReset': 'Güzergâh otomatik hâline döndü.',
      'ui.diag.toast.connAdded': 'Konektör eklendi.',
      'ui.diag.toast.termAdded': 'Terminal eklendi.',
      'ui.diag.toast.nodeAdded': 'Demet noktası eklendi.',
      'ui.diag.toast.compAdded': 'Eleman eklendi.',
      'ui.diag.toast.prop.none': 'Yayma yapılmadı.',
      'ui.diag.toast.prop.noTarget': 'Yazılacak uç kalmadı.',
      'ui.diag.toast.prop.done': '{n} uca "{sig}" yazıldı.',
      'ui.diag.toast.group.created': '{label} oluşturuldu.',
      'ui.diag.toast.group.detached': 'Kablo {n} gruptan çıkarıldı; kablo silinmedi.',
      'ui.diag.toast.lib.noLayer': 'Kütüphane uygulama katmanı yüklenmedi.',
      'ui.diag.toast.asm.noEntry': 'Hazır kablaj eklenemedi: katalog kaydı bulunamadı.',
      'ui.diag.toast.asm.added': '{ref} hazır kablajı eklendi: {a} ↔ {b} · {name} · {n} damar · {len} mm.',
      'ui.diag.toast.asm.detached': 'Bu takım henüz ana demete bağlı değil; Kural Denetimi\'nde uyarı görürsünüz.',
      'ui.diag.toast.pin.noModule': 'Pin sayısı değiştirilemedi (uyum modülü yanıt vermedi).',
      'ui.diag.toast.pin.fixed': 'Bu konektörde pin sayısı değiştirilemiyor.',
      'ui.diag.toast.pin.failed': 'Pin sayısı değiştirilemedi.',
      'ui.diag.toast.pin.unchanged': 'Pin sayısı değiştirilmedi.',
      'ui.diag.toast.pin.count': '{ref} → {n} pin',
      'ui.diag.toast.pin.wiresDeleted': '{n} kablo silindi',
      'ui.diag.toast.pin.cleared': 'temizlenen: {list}',
      'ui.diag.toast.arrange.empty': 'Kanvasta düzenlenecek öğe yok.',
      'ui.diag.toast.arrange.already': 'Yerleşim zaten düzenli.',
      'ui.diag.toast.arrange.done': '{n} öğe yeniden yerleştirildi.',
      'ui.diag.toast.arrange.doneCleared': '{n} öğe yeniden yerleştirildi · {c} kabloda elle güzergâh sıfırlandı.',

      /* --- alt bardaki durum satırı --- */
      'ui.diag.status.wpAdded': 'Ara nokta eklendi — Ctrl+Z ile geri alabilir, sağ tık menüsünden güzergâhı sıfırlayabilirsiniz.',
      'ui.diag.status.arrange.empty': 'Otomatik yerleşim: kanvasta düzenlenecek öğe yok.',
      'ui.diag.status.arrange.already': 'Otomatik yerleşim: düzen zaten güncel ({n} öğe).',
      'ui.diag.status.arrange.done': 'Otomatik yerleşim uygulandı — {n} öğe yeniden konumlandırıldı. Ctrl+Z ile geri alabilir, öğeleri elle taşımaya devam edebilirsiniz.',
      'ui.diag.status.arrange.doneCleared': 'Otomatik yerleşim uygulandı — {n} öğe yeniden konumlandırıldı, {c} kablonun elle konmuş ara noktaları silindi. Ctrl+Z ile geri alabilir, öğeleri elle taşımaya devam edebilirsiniz.',

      /* --- kanvas ipuçları (<title>) ve yerinde düzenleme --- */
      'ui.diag.tip.conn.box': '{ref} — seçmek için tıklayın, taşımak için başlık çubuğundan sürükleyin (Ctrl ile çoklu seçim)',
      'ui.diag.tip.conn.title': '{ref} — taşımak için sürükleyin; seçiliyken Ref Des ya da adın üstüne tek tıklayın',
      'ui.diag.tip.hit.refDes': 'Ref Des — değiştirmek için tıklayın (Tab: Ad/İşlev)',
      'ui.diag.tip.hit.name': 'Adı / İşlevi — değiştirmek için tıklayın (Tab: ilk pin)',
      'ui.diag.tip.hit.pinRow': 'Pin {num} — sinyal adını değiştirmek için (seçiliyken) tıklayın (Tab: sonraki pin)',
      'ui.diag.tip.hit.pinNum': 'Pin numarası — değiştirmek için (seçiliyken) tıklayın',
      'ui.diag.tip.pin.shell': 'Gövde / Ekran bağlantısı',
      'ui.diag.tip.pin.dot': 'Pin {num}',
      'ui.diag.tip.pin.dotSignal': 'Pin {num} — {sig}',
      'ui.diag.tip.term.box': '{ref} — taşımak için sürükleyin, kablo için sol kenardaki noktaya tıklayın',
      'ui.diag.tip.node.box': '{name} — taşımak için ortasından sürükleyin',
      'ui.diag.tip.node.port': '{name} — kablo çekmek için dış halkaya tıklayın',
      'ui.diag.tip.comp.box': '{ref} — taşımak için sürükleyin, kablo için kenardaki uç noktalarına tıklayın',
      'ui.diag.tip.wire.undef': 'güzergâh / uzunluk tanımsız',
      'ui.diag.tip.wire.ctrl': 'Ctrl ile tıklayarak seçime ekleyin',
      'ui.diag.tip.wp.add': 'Sürükleyerek ara nokta ekleyin',
      'ui.diag.tip.wp.move': 'Ara nokta {n} — sürükleyin, çift tıkla silin',
      'ui.diag.tip.gender': 'Cinsiyet: {name} — tıklayınca sıradakine geçer (Pin → Soket → Aynı Tip Kontakla Eşleşen)',
      'ui.diag.tip.pc.fixed': 'Bu kütüphane kaydı sabit pin sayılıdır.',
      'ui.diag.tip.pc.fixedN': 'Bu kütüphane kaydı sabit pin sayılıdır ({n}).',
      'ui.diag.tip.pc.min': 'Alt sınır: {n} pin.',
      'ui.diag.tip.pc.max': 'Üst sınır: {n} pin.',
      'ui.diag.tip.pc.dec': 'Bir pin azalt ({cur} → {next}).',
      'ui.diag.tip.pc.inc': 'Bir pin artır ({cur} → {next}).',
      'ui.diag.tip.pc.snap': 'Shift ile standart sayıya atlar: {list}.',
      'ui.diag.tip.pc.countFixed': 'Sinyal pini sayısı: {n} (kütüphane kaydı sabit)',
      'ui.diag.tip.pc.countRange': 'Sinyal pini sayısı: {n} — sınırlar: {min}…{max}',
      'ui.diag.edit.refDes': 'Enter onaylar · Esc iptal eder · Tab Ad/İşlev alanına geçer',
      'ui.diag.edit.name': 'Adı / İşlevi — Enter onaylar · Esc iptal eder · Tab ilk pine geçer',
      'ui.diag.edit.pin': 'Enter onaylar · Esc iptal eder · Tab sonraki pine geçer',
      'ui.diag.placeholder.name': 'ad / işlev…',

      /* --- kutu üstü rozetler ve kısa etiketler --- */
      'ui.diag.badge.pins': '{n} pin',
      'ui.diag.badge.pinsShell': '{n} pin + SH',
      'ui.diag.gender.pin': 'Pin',
      'ui.diag.gender.socket': 'Soket',
      'ui.diag.gender.herm': 'Herm',
      'ui.diag.acc.dustCover': 'Toz Kapağı',
      'ui.diag.acc.lockRing': 'Kilit',
      'ui.diag.dest.more': '→ {n} uç',
      'ui.diag.covering.common': 'Ortak Ekran',
      'ui.diag.covering.shield': 'Ekran',

      /* --- uyarı rozeti ve balonu --- */
      'ui.diag.warn.sev.error': 'Hata',
      'ui.diag.warn.sev.warning': 'Uyarı',
      'ui.diag.warn.sev.info': 'Bilgi',
      'ui.diag.warn.badge.more': '(Ayrıntılar için tıklayın)',
      'ui.diag.warn.count': '{n} bulgu · {sev}',
      'ui.diag.warn.more': '+{n} bulgu daha — tam liste Kural Denetimi\'nde',
      'ui.diag.warn.open': 'Kural Denetimi\'nde aç',
      'ui.diag.warn.wire': 'Kablo',

      /* --- arama --- */
      'ui.diag.search.group.connector': 'Konektörler',
      'ui.diag.openCable.add': 'Konektörsüz Hazır Kablo Ekle',
      'ui.diag.ribbon.make': 'Seçili Damarlardan Şerit Kablo Oluştur',
      'ui.diag.openCable.hint': 'Kesilmiş kablo; açık uçtan hedef pine tıklayarak bağlayın.',
      'ui.diag.reconnect.label': 'Başka pine bağla',
      'ui.diag.reconnect.pick': 'Yeni hedef pine veya ek noktasına tıklayın. Esc: iptal.',
      'ui.diag.search.group.pin': 'Pin / Pin',
      'ui.diag.search.group.terminal': 'Terminaller',
      'ui.diag.search.group.node': 'Demet Noktaları',
      'ui.diag.search.group.component': 'Elemanlar',
      'ui.diag.search.group.wire': 'Kablolar (Netler)',
      'ui.diag.search.group.cable': 'Kablo Kayıtları',
      'ui.diag.search.group.group': 'Damar Grupları',
      'ui.diag.search.f.refDes': 'Ref Des',
      'ui.diag.search.f.name': 'Ad',
      'ui.diag.search.f.partNumber': 'Parça No',
      'ui.diag.search.f.stock': 'EHSİM Stok No',
      'ui.diag.search.f.mfr': 'Üretici',
      'ui.diag.search.f.family': 'Aile',
      'ui.diag.search.f.library': 'Kütüphane',
      'ui.diag.search.f.pinNo': 'Pin No',
      'ui.diag.search.f.signal': 'Sinyal',
      'ui.diag.search.f.note': 'Not',
      'ui.diag.search.f.type': 'Tip',
      'ui.diag.search.f.value': 'Değer',
      'ui.diag.search.f.netName': 'Net Adı',
      'ui.diag.search.f.label': 'Etiket',
      'ui.diag.search.f.cableType': 'Kablo Tipi',
      'ui.diag.search.f.awg': 'AWG',
      'ui.diag.search.f.markerText': 'Etiket Metni',
      'ui.diag.search.cavities': '{n} pin',
      'ui.diag.search.cores': '{n} damar',
      'ui.diag.search.noLength': 'uzunluk yok'
    },
    en: {
      'ui.diag.keyboard.canvas': 'Block diagram connections',
      'ui.diag.keyboard.help': 'Tab to connection points. Use the arrow keys to choose a point. Press Enter or Space to start and finish a wire. Press Escape to cancel or T to open the connection trace.',
      'ui.diag.keyboard.noTrace': 'Select a wire or a connected point to open its trace.',
      'ui.diag.view.group.canvas': 'Canvas',
      'ui.diag.view.group.highlight': 'Highlighting',
      'ui.diag.view.group.wire': 'Wire Display',
      'ui.diag.view.group.labels': 'Labels',
      'ui.diag.view.group.warnings': 'Warnings',

      'ui.diag.view.showGrid.name': 'Show Grid',
      'ui.diag.view.showGrid.short': 'Grid',
      'ui.diag.view.showGrid.hint': 'Draws the dimension grid on the canvas background.',
      'ui.diag.view.snapToGrid.name': 'Snap to Grid',
      'ui.diag.view.snapToGrid.short': 'Snap',
      'ui.diag.view.snapToGrid.hint': 'Items being moved land on grid steps.',
      'ui.diag.view.highlightNets.name': 'Highlight Nets',
      'ui.diag.view.highlightNets.short': 'Net',
      'ui.diag.view.highlightNets.hint': 'The nets of the wire or point you select are highlighted and the rest fade out. When a connector is selected only that box stays bright.',
      'ui.diag.view.dashUndefinedRoutes.name': 'Dash Undefined Routes',
      'ui.diag.view.dashUndefinedRoutes.short': 'Undefined',
      'ui.diag.view.dashUndefinedRoutes.hint': 'Wires with no length entered or no defined route are drawn dashed.',
      'ui.diag.view.showCoverings.name': 'Show Coverings',
      'ui.diag.view.showCoverings.short': 'Covering',
      'ui.diag.view.showCoverings.hint': 'Wire sleeving / braid / heat-shrink tubing and common shield coverings are drawn on the canvas.',
      'ui.diag.view.showPartNumbers.name': 'Show Part Numbers',
      'ui.diag.view.showPartNumbers.short': 'P/N',
      'ui.diag.view.showPartNumbers.hint': 'Manufacturer part number and EHSİM stock number are shown on connectors, terminals, points and components.',
      'ui.diag.view.showWireNames.name': 'Show Wire Names',
      'ui.diag.view.showWireNames.short': 'Wire Name',
      'ui.diag.view.showWireNames.hint': 'The name box above the wire (the computed connection name) is drawn.',
      'ui.diag.view.showLengths.name': 'Show Lengths',
      'ui.diag.view.showLengths.short': 'Dim',
      'ui.diag.view.showLengths.hint': 'The length / AWG / colour line under the wire label is shown. When the name is off, this line takes its place.',
      'ui.diag.view.showWireNumbers.name': 'Show Wire Numbers',
      'ui.diag.view.showWireNumbers.short': 'Number',
      'ui.diag.view.showWireNumbers.hint': 'The red balloon number next to the wire label is drawn; this number is the same as the "#" column of the Connection List.',
      'ui.diag.view.showPinNumbers.name': 'Show Pin Numbers',
      'ui.diag.view.showPinNumbers.short': 'Pin',
      'ui.diag.view.showPinNumbers.hint': 'Pin number and signal name are shown on connector and component ends.',
      'ui.diag.view.showDestinations.name': 'Show Destinations',
      'ui.diag.view.showDestinations.short': 'Dest',
      'ui.diag.view.showDestinations.hint': 'The far end of each wire connected to a terminal end is written next to the pin in short form (e.g. → J2-5).',
      'ui.diag.view.showComponentIds.name': 'Show Item IDs',
      'ui.diag.view.showComponentIds.short': 'ID',
      'ui.diag.view.showComponentIds.hint': 'The internal identifier (id) of the item is shown next to the Ref Des — for debugging and matching external data.',
      'ui.diag.view.showWarnings.name': 'Show Warnings',
      'ui.diag.view.showWarnings.short': 'Warning',
      'ui.diag.view.showWarnings.hint': 'Items with a design rule check (DRC) finding are marked with a warning badge on the canvas.',

      /* --- context (right-click) menu --- */
      'ui.diag.ctx.back': '‹ Back',
      'ui.diag.ctx.len': 'Length (mm)',
      'ui.diag.ctx.canvas': 'Block Diagram',
      'ui.diag.ctx.actions': 'Context actions',
      'ui.diag.ctx.section.connector': 'Connector',
      'ui.diag.ctx.section.add': 'Add here',
      'ui.diag.ctx.section.route': 'Route',
      'ui.diag.ctx.section.ends': 'End connections',
      'ui.diag.ctx.section.view': 'View',
      'ui.diag.ctx.openPins': 'Open pins',
      'ui.diag.ctx.openPin': 'Edit pin',
      'ui.diag.ctx.drawFromPin': 'Draw a wire from this pin',
      'ui.diag.ctx.trace': 'Trace in assembly',
      'ui.diag.ctx.libraryShow': 'Open catalogue record',
      'ui.diag.ctx.manualConnector': 'Add Connector (manual)',
      'ui.diag.ctx.pinCount': '{n} pins',
      'ui.diag.ctx.fit': 'Fit to Screen',
      'ui.diag.ctx.del': 'Delete',
      'ui.diag.ctx.del.multi': 'Delete Selected',
      'ui.diag.ctx.dup': 'Duplicate',
      'ui.diag.ctx.dup.hint': 'places a copy beside it',
      'ui.diag.ctx.dup.multi': 'Duplicate Selected',
      'ui.diag.ctx.dup.multi.hint': '{n} entities',
      'ui.diag.ctx.inspector': 'Edit in Inspector',
      'ui.diag.ctx.selectAll': 'Select All',
      'ui.diag.ctx.autoArrange': 'Auto Layout',
      'ui.diag.ctx.search': 'Search…',
      'ui.diag.ctx.sel.head': 'Selection · {n} items',
      'ui.diag.ctx.sel.head.wires': ' ({n} wires)',
      'ui.diag.ctx.swapEnds': 'Swap Ends',
      'ui.diag.ctx.selectNet': 'Select Wires on Net',
      'ui.diag.ctx.selectNet.hint': '{n} wires',
      'ui.diag.ctx.selectNet.alone': 'This wire is a net on its own; there is no other wire to select.',
      'ui.diag.ctx.selectNet.title': 'Selects every wire on the same electrical net as this line.',
      'ui.diag.ctx.wp.add': 'Add Waypoint',
      'ui.diag.ctx.wp.add.has': '{n} waypoints already',
      'ui.diag.ctx.wp.add.none': 'bend the line here',
      'ui.diag.ctx.wp.add.title': 'Places a waypoint where you clicked; you can then drag it around.',
      'ui.diag.ctx.wp.reset': 'Reset Route',
      'ui.diag.ctx.wp.reset.has': '{n} waypoints will be deleted',
      'ui.diag.ctx.wp.reset.none': 'already automatic',
      'ui.diag.ctx.wp.reset.title': 'Deletes every manually placed waypoint.',
      'ui.diag.ctx.wp.reset.empty': 'This wire has no manually placed waypoint.',
      'ui.diag.ctx.ungroup': 'Remove from Group',
      'ui.diag.ctx.group.head': 'Conductor Group ({n} wires)',
      'ui.diag.ctx.addTerminal': 'Add Terminal…',
      'ui.diag.ctx.addTerminal.hint': 'choose a type',
      'ui.diag.ctx.terminalTypes': 'Terminal Types',
      'ui.diag.ctx.addNode': 'Add Harness Point…',
      'ui.diag.ctx.addNode.hint': 'splice / breakout / ground',
      'ui.diag.ctx.nodeTypes': 'Points on the Harness',
      'ui.diag.ctx.addComponent': 'Add Component…',
      'ui.diag.ctx.addComponent.hint': 'diode / resistor / relay…',
      'ui.diag.ctx.componentTypes': 'In-line Components',
      'ui.diag.ctx.asm.title': 'Add Ready-Made Assembly',
      'ui.diag.ctx.asm.recommended': 'Recommended — fits the connector',
      'ui.diag.ctx.asm.cores': '{n} conductors',
      'ui.diag.ctx.asm.coresEnds': '{n} conductors · ends: {name}',
      'ui.diag.ctx.asm.pick': 'Add Ready-Made Assembly…',
      'ui.diag.ctx.asm.pick.hint': 'no match defined for this connector, pick from the catalogue',
      'ui.diag.ctx.asm.page': 'Ready-made assembly for {ref}',
      'ui.diag.ctx.asm.free.hint': 'standalone assembly with a connector at each end',
      'ui.diag.ctx.lib': 'Apply from Library…',
      'ui.diag.ctx.lib.hint': 'series / part number pattern',
      'ui.diag.ctx.lib.head': '{ref} — Apply from Library · {n} pins',
      'ui.diag.ctx.lib.missing': 'Library not loaded.',
      'ui.diag.ctx.lib.groupHead': '{title} ({n})',
      'ui.diag.ctx.prop': 'Propagate Name',
      'ui.diag.ctx.prop.named': 'Propagate Name — {sig}',
      'ui.diag.ctx.prop.targets': 'will be written to {n} ends',
      'ui.diag.ctx.prop.conflicts': '{n} conflicts',
      'ui.diag.ctx.prop.same': '{n} already the same',
      'ui.diag.ctx.prop.skipped': '{n} skipped',
      'ui.diag.ctx.prop.stopped': 'stopped at breakout {list}',
      'ui.diag.ctx.prop.nothing': 'The name is already correct on every end of this net.',
      'ui.diag.ctx.prop.title': 'Writes the name on pin {src} to the ends on the same electrical net.',

      /* --- library menu: fit grades and group headings --- */
      'ui.diag.fit.exact': 'Exact fit',
      'ui.diag.fit.common': 'Typical size',
      'ui.diag.fit.range': 'Family supports it',
      'ui.diag.fit.unknown': 'Unknown',
      'ui.diag.fit.mismatch': 'Different pin count',
      'ui.diag.fitgroup.fit': 'Matching Records',
      'ui.diag.fitgroup.range': 'Family Supports It',
      'ui.diag.fitgroup.unknown': 'Pin Count Unknown',
      'ui.diag.fitgroup.other': 'Different Pin Count',

      /* --- conductor group commands --- */
      'ui.diag.group.twisted-pair': 'Make Twisted Pair',
      'ui.diag.group.twisted-triple': 'Make Twisted Triple',
      'ui.diag.group.twisted-quad': 'Make Twisted Quad',
      'ui.diag.group.bundle': 'Group as Bundle',
      'ui.diag.group.shielded-group': 'Make Commonly Shielded Group',
      'ui.diag.group.make': 'Make {name}',
      'ui.diag.group.unverified': 'could not be verified',

      /* --- confirmation questions (window.confirm) --- */
      'ui.diag.confirm.pin.head': '{ref}: pin count {cur} → {next}',
      'ui.diag.confirm.pin.wired': 'Wired pins that will be deleted:',
      'ui.diag.confirm.pin.cleared': 'Fields that will also be cleared: {list}',
      'ui.diag.confirm.pin.go': 'Continue?',
      'ui.diag.confirm.prop.head': '{n} ends carry a DIFFERENT signal name:',
      'ui.diag.confirm.prop.overwrite': 'Overwrite them with "{sig}"?',
      'ui.diag.confirm.prop.no': 'No: only the {n} empty ends are filled.',

      /* --- notifications (toast) --- */
      'ui.diag.toast.del.n': '{n} items deleted.',
      'ui.diag.toast.del.one': 'Selected item deleted.',
      'ui.diag.toast.dup.n': '{n} items duplicated.',
      'ui.diag.toast.dup.conn': 'Connector duplicated.',
      'ui.diag.toast.dup.item': 'Item duplicated.',
      'ui.diag.toast.netSelected': '{n} wires selected.',
      'ui.diag.toast.routeReset': 'The route is back to automatic.',
      'ui.diag.toast.connAdded': 'Connector added.',
      'ui.diag.toast.termAdded': 'Terminal added.',
      'ui.diag.toast.nodeAdded': 'Harness point added.',
      'ui.diag.toast.compAdded': 'Component added.',
      'ui.diag.toast.prop.none': 'Nothing was propagated.',
      'ui.diag.toast.prop.noTarget': 'No end left to write to.',
      'ui.diag.toast.prop.done': '"{sig}" written to {n} ends.',
      'ui.diag.toast.group.created': '{label} created.',
      'ui.diag.toast.group.detached': 'The wire was removed from {n} groups; the wire itself was not deleted.',
      'ui.diag.toast.lib.noLayer': 'The library apply layer is not loaded.',
      'ui.diag.toast.asm.noEntry': 'Ready-made assembly could not be added: catalogue record not found.',
      'ui.diag.toast.asm.added': 'Ready-made assembly {ref} added: {a} ↔ {b} · {name} · {n} conductors · {len} mm.',
      'ui.diag.toast.asm.detached': 'This assembly is not connected to the main harness yet; you will see a warning in the Design Rule Check.',
      'ui.diag.toast.pin.noModule': 'Pin count could not be changed (the fit module did not answer).',
      'ui.diag.toast.pin.fixed': 'The pin count of this connector cannot be changed.',
      'ui.diag.toast.pin.failed': 'Pin count could not be changed.',
      'ui.diag.toast.pin.unchanged': 'Pin count was not changed.',
      'ui.diag.toast.pin.count': '{ref} → {n} pins',
      'ui.diag.toast.pin.wiresDeleted': '{n} wires deleted',
      'ui.diag.toast.pin.cleared': 'cleared: {list}',
      'ui.diag.toast.arrange.empty': 'There is nothing on the canvas to arrange.',
      'ui.diag.toast.arrange.already': 'The layout is already tidy.',
      'ui.diag.toast.arrange.done': '{n} items rearranged.',
      'ui.diag.toast.arrange.doneCleared': '{n} items rearranged · manual routes cleared on {c} wires.',

      /* --- status line in the bottom bar --- */
      'ui.diag.status.wpAdded': 'Waypoint added — you can undo with Ctrl+Z, or reset the route from the right-click menu.',
      'ui.diag.status.arrange.empty': 'Auto layout: there is nothing on the canvas to arrange.',
      'ui.diag.status.arrange.already': 'Auto layout: the arrangement is already up to date ({n} items).',
      'ui.diag.status.arrange.done': 'Auto layout applied — {n} items repositioned. You can undo with Ctrl+Z and keep moving items by hand.',
      'ui.diag.status.arrange.doneCleared': 'Auto layout applied — {n} items repositioned, manually placed waypoints of {c} wires deleted. You can undo with Ctrl+Z and keep moving items by hand.',

      /* --- canvas tooltips (<title>) and inline editing --- */
      'ui.diag.tip.conn.box': '{ref} — click to select, drag the title bar to move (Ctrl for multiple selection)',
      'ui.diag.tip.conn.title': '{ref} — drag to move; when selected, single-click the Ref Des or the name',
      'ui.diag.tip.hit.refDes': 'Ref Des — click to change (Tab: Name/Function)',
      'ui.diag.tip.hit.name': 'Name / Function — click to change (Tab: first pin)',
      'ui.diag.tip.hit.pinRow': 'Pin {num} — click (while selected) to change the signal name (Tab: next pin)',
      'ui.diag.tip.hit.pinNum': 'Pin number — click (while selected) to change it',
      'ui.diag.tip.pin.shell': 'Shell / shield connection',
      'ui.diag.tip.pin.dot': 'Pin {num}',
      'ui.diag.tip.pin.dotSignal': 'Pin {num} — {sig}',
      'ui.diag.tip.term.box': '{ref} — drag to move, click the dot on the left edge to draw a wire',
      'ui.diag.tip.node.box': '{name} — drag from the centre to move',
      'ui.diag.tip.node.port': '{name} — click the outer ring to draw a wire',
      'ui.diag.tip.comp.box': '{ref} — drag to move, click the end dots on the edges to draw a wire',
      'ui.diag.tip.wire.undef': 'route / length undefined',
      'ui.diag.tip.wire.ctrl': 'Ctrl-click to add to the selection',
      'ui.diag.tip.wp.add': 'Drag to add a waypoint',
      'ui.diag.tip.wp.move': 'Waypoint {n} — drag to move, double-click to delete',
      'ui.diag.tip.gender': 'Gender: {name} — click to step to the next one (Pin → Socket → Hermaphroditic)',
      'ui.diag.tip.pc.fixed': 'This library record has a fixed pin count.',
      'ui.diag.tip.pc.fixedN': 'This library record has a fixed pin count ({n}).',
      'ui.diag.tip.pc.min': 'Lower limit: {n} pins.',
      'ui.diag.tip.pc.max': 'Upper limit: {n} pins.',
      'ui.diag.tip.pc.dec': 'One pin fewer ({cur} → {next}).',
      'ui.diag.tip.pc.inc': 'One pin more ({cur} → {next}).',
      'ui.diag.tip.pc.snap': 'Shift jumps to a standard count: {list}.',
      'ui.diag.tip.pc.countFixed': 'Signal pin count: {n} (fixed by the library record)',
      'ui.diag.tip.pc.countRange': 'Signal pin count: {n} — limits: {min}…{max}',
      'ui.diag.edit.refDes': 'Enter confirms · Esc cancels · Tab moves to the Name/Function field',
      'ui.diag.edit.name': 'Name / Function — Enter confirms · Esc cancels · Tab moves to the first pin',
      'ui.diag.edit.pin': 'Enter confirms · Esc cancels · Tab moves to the next pin',
      'ui.diag.placeholder.name': 'name / function…',

      /* --- badges and short labels --- */
      'ui.diag.badge.pins': '{n} pins',
      'ui.diag.badge.pinsShell': '{n} pins + SH',
      'ui.diag.gender.pin': 'Pin',
      'ui.diag.gender.socket': 'Socket',
      'ui.diag.gender.herm': 'Herm',
      'ui.diag.acc.dustCover': 'Dust Cover',
      'ui.diag.acc.lockRing': 'Lock Ring',
      'ui.diag.dest.more': '→ {n} ends',
      'ui.diag.covering.common': 'Common Shield',
      'ui.diag.covering.shield': 'Shield',

      /* --- warning badge and popup --- */
      'ui.diag.warn.sev.error': 'Error',
      'ui.diag.warn.sev.warning': 'Warning',
      'ui.diag.warn.sev.info': 'Info',
      'ui.diag.warn.badge.more': '(Click for details)',
      'ui.diag.warn.count': '{n} findings · {sev}',
      'ui.diag.warn.more': '+{n} more findings — the full list is in the Design Rule Check',
      'ui.diag.warn.open': 'Open in Design Rule Check',
      'ui.diag.warn.wire': 'Wire',

      /* --- search --- */
      'ui.diag.search.group.connector': 'Connectors',
      'ui.diag.openCable.add': 'Add Cable without Connectors',
      'ui.diag.ribbon.make': 'Create Ribbon Cable from Selected Conductors',
      'ui.diag.openCable.hint': 'Cut cable; click an open end then the target pin to connect.',
      'ui.diag.reconnect.label': 'Reconnect to another pin',
      'ui.diag.reconnect.pick': 'Click the new pin or splice. Esc: cancel.',
      'ui.diag.search.group.pin': 'Pin / Cavity',
      'ui.diag.search.group.terminal': 'Terminals',
      'ui.diag.search.group.node': 'Harness Points',
      'ui.diag.search.group.component': 'Components',
      'ui.diag.search.group.wire': 'Wires (Nets)',
      'ui.diag.search.group.cable': 'Cable Records',
      'ui.diag.search.group.group': 'Conductor Groups',
      'ui.diag.search.f.refDes': 'Ref Des',
      'ui.diag.search.f.name': 'Name',
      'ui.diag.search.f.partNumber': 'Part No',
      'ui.diag.search.f.stock': 'EHSİM Stock No',
      'ui.diag.search.f.mfr': 'Manufacturer',
      'ui.diag.search.f.family': 'Family',
      'ui.diag.search.f.library': 'Library',
      'ui.diag.search.f.pinNo': 'Pin No',
      'ui.diag.search.f.signal': 'Signal',
      'ui.diag.search.f.note': 'Note',
      'ui.diag.search.f.type': 'Type',
      'ui.diag.search.f.value': 'Value',
      'ui.diag.search.f.netName': 'Net Name',
      'ui.diag.search.f.label': 'Label',
      'ui.diag.search.f.cableType': 'Cable Type',
      'ui.diag.search.f.awg': 'AWG',
      'ui.diag.search.f.markerText': 'Marker Text',
      'ui.diag.search.cavities': '{n} cavities',
      'ui.diag.search.cores': '{n} conductors',
      'ui.diag.search.noLength': 'no length'
    }
  };

  let REGISTERED = false;
  function ensureRegistered() {
    if (REGISTERED || typeof window === 'undefined' || !window.HI18n) return;
    HI18n.register(TEXT);
    REGISTERED = true;
  }

  /* HI18n yokken kullanılan yerel arama. Çökmez, Türkçe'ye düşer — kanvas
   * çeviri altyapısı olmadan da çizilmelidir (bkz. dosya başı). */
  function localText(key, vars) {
    const map = TEXT.tr;
    const tpl = Object.prototype.hasOwnProperty.call(map, key) ? map[key] : key;
    if (!vars) return tpl;
    return String(tpl).replace(/\{([A-Za-z0-9_]+)\}/g, (m, n) =>
      (Object.prototype.hasOwnProperty.call(vars, n) ? String(vars[n] == null ? '' : vars[n]) : m));
  }

  /* ARAYÜZ metni. Dil sorulmaz: ekranda tek bir doğru cevap var. */
  function T(key, vars) {
    if (typeof window !== 'undefined' && window.HI18n) { ensureRegistered(); return HI18n.t(key, vars); }
    return localText(key, vars);
  }

  function uiLang() {
    if (typeof window !== 'undefined' && window.HI18n && HI18n.getUiLang) return HI18n.getUiLang();
    return 'tr';
  }

  ensureRegistered();

  const CONN_W = 230;
  const TITLE_H = 30;
  const PAD_TOP = 12;
  const PAD_BOTTOM = 22;
  const ROW_H = 19;
  const TERM_W = 44;
  const TERM_H = 34;
  const NODE_R = 13;
  const COMP_W = 76;
  const COMP_H = 46;

  /* Demet noktasında kablo çekme halkasının iç/dış yarıçapı. Halkanın içi
   * boştur; oradaki tıklama gövdeye (sürükleme) ulaşır. */
  const NODE_PORT_RI = NODE_R - 2;
  const NODE_PORT_RO = NODE_R + 7;

  /* Sürükleme bu eşiği (ekran pikseli) aşmadan başlamaz; böylece küçük el
   * titremeleri tıklamayı sürüklemeye çevirmez. */
  const DRAG_THRESHOLD = 5;
  /* Kement seçimi bu eşiği aşınca başlar. */
  const MARQUEE_THRESHOLD = 4;
  /* Kaydırma bittikten sonra bu süre içindeki sağ tık menü AÇMAZ (ms).
   * contextmenu, kaydırmayı bitiren mouseup'ın hemen ardından geldiği için
   * kısa bir pencere yeter; insan eli bu sürede yeni bir tıklama üretemez. */
  const CTX_AFTER_PAN_MS = 350;

  const MIN_ZOOM = 0.15;
  const MAX_ZOOM = 4;

  /* ================= Dünya sınırları =================
   *
   * Kanvasın sol ve üst kenarı eskiden SERT BİR DUVARDI: taşıma sırasında
   * koordinatlar `Math.max(0, …)` ile kırpıldığı için öğeler sıfırın soluna
   * ve üstüne hiç götürülemiyordu. Kullanıcı, ekranı kaydırıp boş alana
   * baktığında bile kutuyu oraya taşıyamıyordu.
   *
   * Blok şema dünyası artık NEGATİF koordinat kabul eder. Sınır yalnızca
   * kazara sonsuza sürükleme ve sayısal taşma içindir; pratikte duvara
   * çarpılmaz (±100 000 birim ≈ 200 000 piksellik bir tuval).
   *
   * Negatifin her yerde güvenli olduğu doğrulandı:
   *   · fitToView() sınırları Infinity/-Infinity'den başlayan min/max ile
   *     bulur, işaretten bağımsız çalışır.
   *   · drawGrid() EKRAN uzayında çizer (ızgara katmanı viewport'un dışında),
   *     dünya koordinatının işaretini hiç görmez.
   *   · Kement seçimi normRect() ile normalleştirilir.
   *   · Proje dosyası koordinatı ham sayı olarak saklar; core/schema.js ve
   *     core/migrate.js x/y üzerinde hiçbir kırpma yapmaz — negatif değerler
   *     kaydet/aç turunda birebir korunur.
   *   · Montaj çizimi, wiring diagram ve PDF blok şema koordinatını hiç
   *     okumaz; kendi yerleşimlerini baştan kurar.
   */
  const WORLD_MIN = -100000;
  const WORLD_MAX = 100000;

  function clampWorld(v) {
    return Math.min(WORLD_MAX, Math.max(WORLD_MIN, v));
  }

  let svg, viewport, defsEl, gridEl, wiresEl, wireEffectsEl, entsEl, overlayEl;
  let wireCreationEffect = null;
  let getState, onChange, onEdit, onSelectionChange;

  let selections = [];           // [{ type, id }, …] — çoklu seçim
  let pendingFrom = null;        // { kind, refId, pinId }
  let keyboardPorts = [];
  let keyboardPort = null;
  let drag = null;               // { kind, id, dx, dy, movers, moved, active }
  let marquee = null;            // { x0, y0, x1, y1, base, rect, active }
  let panning = null;            // { sx, sy, px, py }
  let panMoved = false;          // süren kaydırmada eşik aşıldı mı?
  /* Son GERÇEK kaydırmanın bittiği an. Menü kararı bu damgayla verilir; nedeni
   * için aşağıdaki CTX_AFTER_PAN_MS notuna bakınız. */
  let panEndedAt = 0;
  let layoutCache = new Map();

  const view = { zoom: 1, panX: 0, panY: 0, grid: true, snap: true, gridSize: 10 };

  /* ================= Görünüm anahtarları (alt bar) =================
   *
   * Bunlar KULLANICI GÖRÜNÜM TERCİHİDİR, proje verisi değildir: proje dosyasına
   * yazılmaz, localStorage'da tutulur (core/theme.js ile aynı kalıp).
   *
   * Varsayılanlar seçilirken kural şu oldu: bugün zaten çizilen bilgiler (parça
   * numarası, ölçü satırı, pin numarası) AÇIK gelir — anahtar onları kapatmaya
   * yarar; yeni eklenen bilgiler (kaplama, iç kimlik, uyarı rozeti, net
   * vurgusu, kesikli güzergâh) KAPALI gelir ki mevcut çizim görünümü
   * kendiliğinden değişmesin.
   */
  const VIEW_OPT_KEY = 'harness_viewopts_v1';
  /* Taşıma bayrağı. Anahtar kimliği DEĞİL — `_` öneki VIEW_OPT_BY_ID'de
     bulunmadığı için loadViewOptions onu görünüm anahtarı sanmaz, sessizce atar. */
  const NET_HL_MIGRATED = '_netHighlightDefaultOn';

  /* Liste SIRASI panel düzenidir: aynı 'group' değerini taşıyanlar tek başlık
   * altında görünür (bkz. app.js buildViewMenu).
   *
   * Kanvasın sağ altındaki hızlı erişim çubuğu (app.js buildViewBar) aynı
   * listeden üretilir; ORADA yer alacak anahtarlar 'bar' sırası, 'icon' simge
   * adı ve 'key' tek harflik kısayol taşır. Çubuğa girmeyenler (Izgara,
   * Yapıştır, Ölçüler, Pin Numaraları, Netleri Vurgula, Eleman ID'leri)
   * yalnızca panelden erişilir — çubuk dokuz düğmeyi geçerse kanvası
   * kapatmaya başlıyor. Çubuk kotası doluyken yeni anahtar eklemek, eskisini
   * çıkarmayı gerektirir; ÇIKARILAN ANAHTAR SİLİNMEZ, yalnızca panele iner
   * (kısayolu da çalışmaya devam eder).
   *
   * KISAYOL HARFLERİ: tümü tek harf ve BENZERSİZ; mevcut kısayollarla
   * çakışmazlar (uygulama menüsündeki accelerator'ların hepsi Ctrl'lü ya da
   * işlev tuşu, renderer'daki çıplak tuşlar ise yalnızca Delete, Esc, F1,
   * + ve −). */
  const VIEW_OPTIONS = [
    /* Izgara ve yapıştırma eskiden araç çubuğunda ayrı iki düğmeydi; arayüzü
     * sadeleştirmek için buraya alındılar. Diğer anahtarlardan farkları,
     * çizimi değil kanvas davranışını değiştirmeleri (canvas: true). */
    {
      id: 'showGrid', groupKey: 'ui.diag.view.group.canvas', canvas: true, def: true
    },
    {
      id: 'snapToGrid', groupKey: 'ui.diag.view.group.canvas', canvas: true, def: true
    },
    /* Net vurgusu ÇUBUKTAN İNDİRİLDİ (v2.9.0'da bar: 1 idi): yalnızca fareyle
     * üstüne gelindiğinde çalıştığı için tek tıklık bir anahtara değmiyordu.
     * Özellik silinmedi — panelde ve N kısayolunda duruyor, ayrıca artık
     * SEÇİLİ öğenin netini de vurguluyor (bkz. selectionNet). */
    {
      id: 'highlightNets', groupKey: 'ui.diag.view.group.highlight',
      icon: 'net', key: 'N',
      /* VARSAYILAN AÇIK. v2.9.0–v2.13.0 arasında kapalıydı ve bu bir kusurdu:
       * vurgu, kullanıcının istediği TIKLAMA DAVRANIŞININ KENDİSİ — "konektöre
       * tıklayınca diğerleri sönsün" — ama bir anahtarın arkasında kapalı
       * durduğu için hiç görülmüyordu. Kullanıcı özelliğin eklenmediğini sandı.
       * Varsayılan olarak kapalı bir etkileşim, olmayan bir etkileşimdir.
       * Rahatsız edeni N tuşuyla kapatır; kapalıyken arayanın bulması ise zordu. */
      def: true
    },
    {
      id: 'dashUndefinedRoutes', groupKey: 'ui.diag.view.group.wire',
      bar: 3, icon: 'dashed', key: 'U', def: false
    },
    {
      id: 'showCoverings', groupKey: 'ui.diag.view.group.wire',
      bar: 5, icon: 'covering', key: 'C', def: false
    },
    {
      id: 'showPartNumbers', groupKey: 'ui.diag.view.group.labels',
      bar: 4, icon: 'partNo', key: 'P', def: true
    },
    /* Kablo adı, ölçü satırı ve balon numarası aynı etiketin üç katmanıdır;
     * panelde de çubukta da bu sırayla dururlar (üst satır → alt satır → balon). */
    {
      id: 'showWireNames', groupKey: 'ui.diag.view.group.labels',
      bar: 1, icon: 'wireLabel', key: 'A', def: true
    },
    {
      id: 'showLengths', groupKey: 'ui.diag.view.group.labels', def: true
    },
    /* Balon numarası VARSAYILAN AÇIK bırakıldı, çünkü süs değil ATIFTIR:
     * aynı sayı PDF'teki Bağlantı Listesi'nin "#" sütununda ve wiring diagram
     * balonunda da yazıyor (üçü de kablonun proje içindeki sırası). PDF'in blok
     * şema yaprağı kanvas SVG'sinin kopyasıdır; varsayılanı kapatmak, numarasız
     * bir çizimle numaralı bir liste basmak olurdu. Rahatsız eden kullanıcı tek
     * tuşla (B) kapatır, tercih localStorage'da kalıcıdır. */
    {
      id: 'showWireNumbers', groupKey: 'ui.diag.view.group.labels',
      bar: 2, icon: 'balloonNo', key: 'B', def: true
    },
    {
      id: 'showPinNumbers', groupKey: 'ui.diag.view.group.labels', def: true
    },
    /* Hedef gösterimi kablaj çizimlerinin klasik "from-to" bilgisidir: pinin
     * yanında karşı ucun kısa adı yazılır. Varsayılanı KAPALI, çünkü kalabalık
     * projelerde kutuların içini doldurur. */
    {
      id: 'showDestinations', groupKey: 'ui.diag.view.group.labels',
      bar: 6, icon: 'destination', key: 'D', def: false
    },
    /* Eleman ID'si de çubuktan indirildi: hata ayıklama / dış veri eşleştirme
     * aracı, günlük çizim işinde çevrilmiyor. Kısayolu (I) ve paneldeki yeri
     * duruyor. */
    {
      id: 'showComponentIds', groupKey: 'ui.diag.view.group.labels',
      icon: 'hash', key: 'I', def: false
    },
    {
      id: 'showWarnings', groupKey: 'ui.diag.view.group.warnings',
      bar: 7, icon: 'warnCircle', key: 'W', def: false
    }
  ];

  /* GÖRÜNEN ADLAR NEDEN GETTER — LİSTE YENİDEN KURULMUYOR
   *
   * app.js (buildViewMenu / buildViewBar) ve testler bu alanları DÜZ METİN
   * gibi okuyor: o.tr, o.short, o.hint, o.group. Dil değişince listeyi baştan
   * kurmak, VIEW_OPTIONS'a tutunan her yerin (VIEW_BAR, VIEW_OPT_BY_ID,
   * app.js'in sakladığı satır referansları) bayatlaması demekti. Getter,
   * metni OKUNDUĞU AN üretir: nesne kimliği sabit kalır, dil her okumada
   * güncel olur ve dışarıdaki hiçbir çağıranın değişmesi gerekmez.
   *
   * 'tr' alan adı BİLEREK korundu; artık "Türkçe metin" değil "gösterilecek
   * ad" anlamına geliyor. Yeniden adlandırmak app.js'i ve altı testi birden
   * kırardı, kazancı ise yalnızca isim güzelliği olurdu. */
  VIEW_OPTIONS.forEach((o) => {
    const base = 'ui.diag.view.' + o.id + '.';
    Object.defineProperty(o, 'tr', { enumerable: true, get: () => T(base + 'name') });
    Object.defineProperty(o, 'short', { enumerable: true, get: () => T(base + 'short') });
    Object.defineProperty(o, 'hint', { enumerable: true, get: () => T(base + 'hint') });
    Object.defineProperty(o, 'group', { enumerable: true, get: () => T(o.groupKey) });
  });

  const VIEW_OPT_BY_ID = {};
  VIEW_OPTIONS.forEach((o) => { VIEW_OPT_BY_ID[o.id] = o; });

  /* Kanvas çubuğunun düğme sırası — 'bar' alanına göre. Sıralama burada
   * yapılır ki arayüz tarafı listeyi olduğu gibi kullanabilsin. */
  const VIEW_BAR = VIEW_OPTIONS.filter((o) => o.bar).sort((a, b) => a.bar - b.bar);

  /* Kısayol harfi -> anahtar kimliği. Aynı harf iki anahtara verilirse İLK
   * tanım kazanır; testte benzersizlik ayrıca doğrulanıyor. */
  const VIEW_KEY_BY_LETTER = {};
  VIEW_OPTIONS.forEach((o) => {
    if (o.key && !VIEW_KEY_BY_LETTER[o.key]) VIEW_KEY_BY_LETTER[o.key] = o.id;
  });

  const viewOpts = {};
  VIEW_OPTIONS.forEach((o) => { viewOpts[o.id] = !!o.def; });

  let viewOptsLoaded = false;

  /* localStorage yoksa / bozuksa varsayılanlarla devam edilir; hiçbir koşulda
   * çökmez (Electron dışı önizleme, gizli pencere, bozuk JSON). */
  function loadViewOptions() {
    if (viewOptsLoaded) return;
    viewOptsLoaded = true;
    let raw = null;
    try { raw = localStorage.getItem(VIEW_OPT_KEY); } catch (e) { raw = null; }
    if (!raw) return;
    let obj = null;
    try { obj = JSON.parse(raw); } catch (e) { obj = null; }
    if (!obj || typeof obj !== 'object') return;
    /* Yalnızca TANINAN anahtarlar okunur: eski/bilinmeyen adlar sessizce atılır. */
    Object.keys(obj).forEach((k) => {
      if (VIEW_OPT_BY_ID[k]) viewOpts[k] = !!obj[k];
    });

    /* ---- Tek seferlik taşıma: highlightNets varsayılanı açıldı ----
     *
     * `def` değişikliği YALNIZ yeni kullanıcıya ulaşır: burada kayıtlı değer
     * varsayılanı ezer. v2.13.0'a kadar bu anahtar kapalı varsayılandı, yani
     * uygulamayı bir kez açmış herkesin diskinde `false` yazılı ve varsayılanı
     * açmak onlarda HİÇBİR ŞEY değiştirmezdi — kullanıcı özelliğin
     * eklenmediğini görmeye devam ederdi.
     *
     * Taşıma bir kez çalışır ve kendi bayrağını yazar. Bayrak ayrı tutuluyor
     * ki kullanıcı bundan SONRA anahtarı bilerek kapatırsa kapalı kalsın —
     * her açılışta tercihi geri ezmek, ayarı yok saymak olurdu. */
    if (!obj[NET_HL_MIGRATED]) {
      viewOpts.highlightNets = true;
      /* DEĞERİN KENDİSİ de diske yazılır, yalnız bayrak değil. Yalnız bayrak
       * yazılsaydı: ikinci açılışta diskteki `false` yine okunur, bayrak zaten
       * konmuş olduğu için taşıma bir daha çalışmaz ve anahtar sessizce geri
       * kapanırdı — kullanıcı özelliği bir kez görüp bir daha göremezdi. */
      obj.highlightNets = true;
      obj[NET_HL_MIGRATED] = true;
      try { localStorage.setItem(VIEW_OPT_KEY, JSON.stringify(obj)); } catch (e) { /* yoksay */ }
    }
  }

  function saveViewOptions() {
    /* Taşıma bayrakları KORUNUR. viewOpts yalnızca görünüm anahtarlarını tutar;
     * düz kaydetmek bayrağı düşürürdü ve bir sonraki açılışta taşıma yeniden
     * çalışıp kullanıcının BİLEREK kapattığı anahtarı geri açardı. Yani ayar
     * kaydedilir gibi görünüp her açılışta geri gelirdi — kullanıcının en çok
     * güvenini sarsan kusur türü. */
    const out = {};
    Object.keys(viewOpts).forEach((k) => { out[k] = !!viewOpts[k]; });
    out[NET_HL_MIGRATED] = true;
    try { localStorage.setItem(VIEW_OPT_KEY, JSON.stringify(out)); } catch (e) { /* yoksay */ }
  }

  /* Bilinmeyen anahtar adı false döndürür — çağıran taraf çökmez. */
  function getViewOption(id) {
    loadViewOptions();
    return !!viewOpts[id];
  }

  function getViewOptions() {
    loadViewOptions();
    const out = {};
    Object.keys(viewOpts).forEach((k) => { out[k] = !!viewOpts[k]; });
    return out;
  }

  /* Bilinmeyen anahtarda hiçbir şey yapmaz ve false döner. */
  function setViewOption(id, on) {
    loadViewOptions();
    if (!VIEW_OPT_BY_ID[id]) return false;
    const next = !!on;
    if (viewOpts[id] === next) return true;
    viewOpts[id] = next;
    saveViewOptions();
    if (id === 'highlightNets' && !next) clearAllNetHighlight();
    applyCanvasViewOptions();
    render();
    notifyViewOption(id, next);
    return true;
  }

  /* Anahtar nereden çevrilirse çevrilsin (alt bardaki panel, kanvas çubuğu ya
   * da klavye kısayolu) arayüzün TÜM yüzleri aynı durumu göstermeli. Bunun
   * için tek bir olay yayınlanır; app.js dinleyip hem paneli hem çubuğu
   * tazeler. Sahte DOM'lu testlerde CustomEvent bulunmaz — sessizce atlanır. */
  function notifyViewOption(id, on) {
    try {
      if (typeof CustomEvent !== 'function' || !document || !document.dispatchEvent) return;
      document.dispatchEvent(new CustomEvent('harness:viewopt', { detail: { id: id, on: !!on } }));
    } catch (e) { /* yoksay */ }
  }

  /* Kanvas davranışı anahtarlarını görünüm durumuna uygular. Hem anahtar
   * değişince hem de açılışta (kayıtlı tercih) çağrılır. */
  function applyCanvasViewOptions() {
    loadViewOptions();
    view.grid = !!viewOpts.showGrid;
    view.snap = !!viewOpts.snapToGrid;
    /* Izgara ayrı bir katman; render() onu yeniden çizmez, drawGrid() gerekir.
     * Kanvas ölçülemiyorsa (sekme gizli) drawGrid kendi içinde çıkar. */
    if (gridEl && svg) drawGrid();
  }

  function toggleViewOption(id) {
    if (!VIEW_OPT_BY_ID[id]) return false;
    setViewOption(id, !getViewOption(id));
    return getViewOption(id);
  }

  /* Vurgulanan arama sonuçları — 'tur:id' anahtarları */
  let searchKeys = null;
  /* Fare ile vurgulanan net: { wires: Set, ends: Set } */
  let hoverNet = null;
  /* Seçimden gelen net — fare kanvastan çekilince kaybolmaz (bkz. selectionNet). */
  let pinnedNet = null;

  /* ================= Yardımcılar ================= */

  function el(tag, attrs, parent) {
    const e = document.createElementNS(SVGNS, tag);
    Object.keys(attrs || {}).forEach((k) => e.setAttribute(k, attrs[k]));
    if (parent) parent.appendChild(e);
    return e;
  }

  function esc(v) {
    return String(v == null ? '' : v)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  /* Ekran koordinatı -> dünya koordinatı */
  function toWorld(evt) {
    const rect = svg.getBoundingClientRect();
    return {
      x: (evt.clientX - rect.left - view.panX) / view.zoom,
      y: (evt.clientY - rect.top - view.panY) / view.zoom
    };
  }

  function snapVal(v) {
    if (!view.snap) return Math.round(v);
    const g = view.gridSize || 10;
    return Math.round(v / g) * g;
  }

  /* ================= Yerleşim (layout) ================= */

  /* Kaba kutu: kenar atamasından bağımsız, yön tahmini için kullanılır. */
  function baseBox(conn) {
    const rows = Math.max(conn.pins.length, 1);
    return { width: CONN_W, height: TITLE_H + PAD_TOP + rows * ROW_H + PAD_BOTTOM };
  }

  function provisionalCenter(state, kind, obj) {
    if (kind === 'connector') {
      const b = baseBox(obj);
      return { x: obj.x + b.width / 2, y: obj.y + b.height / 2 };
    }
    if (kind === 'terminal') return { x: obj.x + TERM_W / 2, y: obj.y + TERM_H / 2 };
    if (kind === 'component') return { x: obj.x + COMP_W / 2, y: obj.y + COMP_H / 2 };
    return { x: obj.x, y: obj.y };
  }

  function endpointProvisional(state, end) {
    if (!end) return null;
    const e = HSchema.findEntity(state, end.kind, end.refId);
    return e ? provisionalCenter(state, end.kind, e) : null;
  }

  /* Konektörün pinlerini, bağlı oldukları hedefin yönüne göre kenarlara dağıtır. */
  function computeLayout(state, conn) {
    if (layoutCache.has(conn.id)) return layoutCache.get(conn.id);

    const self = provisionalCenter(state, 'connector', conn);
    const sides = { left: [], right: [], top: [], bottom: [] };

    conn.pins.forEach((p) => {
      const wires = HSchema.wiresAtPin(state, 'connector', conn.id, p.id);
      let target = null;
      if (wires.length) {
        const w = wires[0];
        const isA = w.endA.kind === 'connector' && w.endA.refId === conn.id && w.endA.pinId === p.id;
        target = endpointProvisional(state, isA ? w.endB : w.endA);
      }
      if (!target) { sides.right.push(p); return; }
      const dx = target.x - self.x;
      const dy = target.y - self.y;
      if (Math.abs(dx) >= Math.abs(dy)) sides[dx >= 0 ? 'right' : 'left'].push(p);
      else sides[dy >= 0 ? 'bottom' : 'top'].push(p);
    });

    const vRows = Math.max(sides.left.length, sides.right.length, 1);
    const height = TITLE_H + PAD_TOP + vRows * ROW_H + PAD_BOTTOM;
    const hSlots = Math.max(sides.top.length, sides.bottom.length);
    const width = Math.max(CONN_W, hSlots * 74);

    const layout = { width, height, rows: vRows, sides };
    layoutCache.set(conn.id, layout);
    return layout;
  }

  function pinPos(state, conn, pinId) {
    const L = computeLayout(state, conn);
    const s = L.sides;

    const li = s.left.findIndex((p) => p.id === pinId);
    if (li >= 0) return { x: conn.x, y: conn.y + TITLE_H + PAD_TOP + li * ROW_H + ROW_H / 2, side: 'left' };

    const ri = s.right.findIndex((p) => p.id === pinId);
    if (ri >= 0) return { x: conn.x + L.width, y: conn.y + TITLE_H + PAD_TOP + ri * ROW_H + ROW_H / 2, side: 'right' };

    const ti = s.top.findIndex((p) => p.id === pinId);
    if (ti >= 0) return { x: conn.x + (ti + 0.5) * (L.width / s.top.length), y: conn.y, side: 'top' };

    const bi = s.bottom.findIndex((p) => p.id === pinId);
    if (bi >= 0) return { x: conn.x + (bi + 0.5) * (L.width / s.bottom.length), y: conn.y + L.height, side: 'bottom' };

    return { x: conn.x, y: conn.y, side: 'left' };
  }

  function componentPinPos(comp, pinId) {
    const idx = comp.pins.findIndex((p) => p.id === pinId);
    const n = comp.pins.length;
    if (n <= 2) {
      return idx === 0
        ? { x: comp.x, y: comp.y + COMP_H / 2, side: 'left' }
        : { x: comp.x + COMP_W, y: comp.y + COMP_H / 2, side: 'right' };
    }
    /* Çok uçlu (röle vb.): sol ve sağ kolonlara böl */
    const half = Math.ceil(n / 2);
    if (idx < half) return { x: comp.x, y: comp.y + 12 + idx * 14, side: 'left' };
    return { x: comp.x + COMP_W, y: comp.y + 12 + (idx - half) * 14, side: 'right' };
  }

  function endpointPos(state, end) {
    if (!end) return { x: 0, y: 0, side: 'right' };
    const e = HSchema.findEntity(state, end.kind, end.refId);
    if (!e) return { x: 0, y: 0, side: 'right' };
    if (end.kind === 'connector') return pinPos(state, e, end.pinId);
    if (end.kind === 'component') return componentPinPos(e, end.pinId);
    if (end.kind === 'terminal') return { x: e.x, y: e.y + TERM_H / 2, side: 'left' };
    if (end.kind === 'node') return { x: e.x, y: e.y, side: 'left' };
    return { x: 0, y: 0, side: 'right' };
  }

  function normalOf(side) {
    if (side === 'left') return { nx: -1, ny: 0 };
    if (side === 'right') return { nx: 1, ny: 0 };
    if (side === 'top') return { nx: 0, ny: -1 };
    return { nx: 0, ny: 1 };
  }

  /* ================= Geometri yardımcıları ================= */

  /* Bir varlığın dünya koordinatındaki sınır kutusu. */
  function entityBox(state, kind, obj) {
    if (kind === 'connector') {
      const L = computeLayout(state, obj);
      return { x: obj.x, y: obj.y, w: L.width, h: L.height };
    }
    if (kind === 'terminal') return { x: obj.x, y: obj.y, w: TERM_W, h: TERM_H };
    if (kind === 'component') return { x: obj.x, y: obj.y, w: COMP_W, h: COMP_H };
    if (kind === 'node') return { x: obj.x - NODE_R, y: obj.y - NODE_R, w: NODE_R * 2, h: NODE_R * 2 };
    return { x: obj.x, y: obj.y, w: TERM_W, h: TERM_H };
  }

  /* Normalleştirilmiş (x,y,w,h) dikdörtgen */
  function normRect(x0, y0, x1, y1) {
    return {
      x: Math.min(x0, x1), y: Math.min(y0, y1),
      w: Math.abs(x1 - x0), h: Math.abs(y1 - y0)
    };
  }

  function rectsOverlap(a, b) {
    return a.x <= b.x + b.w && a.x + a.w >= b.x && a.y <= b.y + b.h && a.y + a.h >= b.y;
  }

  function pointInRect(p, r) {
    return p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h;
  }

  /* İki doğru parçası kesişiyor mu? */
  function segsCross(p1, p2, p3, p4) {
    const d = (p2.x - p1.x) * (p4.y - p3.y) - (p2.y - p1.y) * (p4.x - p3.x);
    if (Math.abs(d) < 1e-9) return false;
    const t = ((p3.x - p1.x) * (p4.y - p3.y) - (p3.y - p1.y) * (p4.x - p3.x)) / d;
    const u = ((p3.x - p1.x) * (p2.y - p1.y) - (p3.y - p1.y) * (p2.x - p1.x)) / d;
    return t >= 0 && t <= 1 && u >= 0 && u <= 1;
  }

  function segHitsRect(p1, p2, r) {
    if (pointInRect(p1, r) || pointInRect(p2, r)) return true;
    const c = [
      { x: r.x, y: r.y }, { x: r.x + r.w, y: r.y },
      { x: r.x + r.w, y: r.y + r.h }, { x: r.x, y: r.y + r.h }
    ];
    for (let i = 0; i < 4; i++) {
      if (segsCross(p1, p2, c[i], c[(i + 1) % 4])) return true;
    }
    return false;
  }

  /* ================= Kablo güzergâhı (ortogonal / Manhattan) =================
   *
   * v2.15.0'a kadar her kablo TEK BİR KÜBİK BEZIER'di: uçlardan normal yönünde
   * çıkan iki denetim noktası ve arada serbest bir eğri. Kullanıcının itirazı
   * şuydu: "netler oval hareket etmesin, muntazam dursun". Elektrik şeması
   * geleneği de bunu ister — hatlar dik açılı gider, paralel damarlar birbirine
   * eşit aralıkla hizalanır.
   *
   * REDDEDİLEN ALTERNATİF: bezier'i bırakıp denetim noktalarını sertleştirmek
   * (ör. c1/c2'yi köşelere yaklaştırmak). İki geometriyi bir arada tutmak
   * demekti: etiket / ölçü / balon konumu `t` parametresiyle EĞRİ ÜZERİNDEN
   * bulunuyor, isabet alanı eğriyi örnekliyor, büküm örgüsü iki eğriyi
   * karıştırıyor. Yol kırık çizgiye dönüşünce bunların hepsi yanlış yere
   * düşerdi. Bu yüzden geometri BAŞTAN yazıldı: tek kaynak artık bir NOKTA
   * DİZİSİDİR (polyline); çizim, etiket, isabet ve örgü hepsi ondan türer.
   *
   * Yol şeması (tipik hâl — iki uç da yatay çıkıyor):
   *     uçtan STUB kadar yatay çık → ara kanalda dikey in/çık → yatay gir
   * Köşeler sabit yarıçaplı YAY ile yuvarlatılır (bkz. routePathD).
   */

  /* Uçtan dik çıkış boyu: hat, kutunun kenarından hemen kıvrılmasın. */
  const ROUTE_STUB = 24;
  /* Köşe yayı yarıçapı. SABİTTİR — yol uzunluğuyla ya da kutu boyuyla
   * ölçeklenmez: köşelerin bir kısmı geniş bir kısmı dar olsaydı şema
   * "muntazam" durmazdı, istenen tam olarak buydu. */
  const ROUTE_CORNER_R = 9;
  /* Aynı koridordan geçen damarların ara kanaldaki SABİT aralığı. Gövde 2.4 px,
   * isabet alanı 14 px; 16 px ikisini de rahat ayırır. */
  const ROUTE_LANE_GAP = 16;
  /* Karşılıklı olmayan uçlarda hattın kutunun etrafından dolaşma payı. */
  const ROUTE_DETOUR = 34;
  /* İki koordinat bu farkın altındaysa AYNI sayılır (eş doğrultu / çakışma). */
  const ROUTE_EPS = 0.5;

  function waypointsOf(w) {
    return HSchema.wireWaypoints ? HSchema.wireWaypoints(w) : [];
  }

  /* Ucun DIŞA çıkış yönü.
   *
   * Konektör pini, eleman ucu ve terminal kutunun bir KENARINDADIR; yön oradan
   * gelir. Demet noktası (node) ise bir DAİREDİR, sabit kenarı yoktur:
   * endpointPos ona hep 'left' der, yani ortogonal yolda her kablo soldan
   * çıkmaya zorlanırdı — sağdaki konektöre giden hat önce sola kıvrılırdı.
   * Bu yüzden node'un yönü, gideceği KOMŞU NOKTAYA göre belirlenir. */
  function endpointDir(state, end, toward) {
    const p = endpointPos(state, end);
    if (end && end.kind === 'node') {
      return (toward && toward.x < p.x - ROUTE_EPS) ? { nx: -1, ny: 0 } : { nx: 1, ny: 0 };
    }
    return normalOf(p.side);
  }

  /* Yolun DEĞİŞMEZ girdileri: iki uç, çıkış yönleri, çıkış noktaları (stub
   * sonu) ve elle konmuş ara noktalar. Hem şerit hesabı hem yol üretimi bunun
   * üzerine kurulur; ikisi ayrı ayrı hesaplasaydı ayrışırlardı. */
  function routeEnds(state, w) {
    const a = endpointPos(state, w.endA);
    const b = endpointPos(state, w.endB);
    const wps = waypointsOf(w);
    const na = endpointDir(state, w.endA, wps.length ? wps[0] : b);
    const nb = endpointDir(state, w.endB, wps.length ? wps[wps.length - 1] : a);
    return {
      a: { x: a.x, y: a.y }, b: { x: b.x, y: b.y }, na: na, nb: nb,
      a2: { x: a.x + na.nx * ROUTE_STUB, y: a.y + na.ny * ROUTE_STUB },
      b2: { x: b.x + nb.nx * ROUTE_STUB, y: b.y + nb.ny * ROUTE_STUB },
      wps: wps
    };
  }

  /* İki stub ucunu birleştiren ARA KANAL: hangi eksende, nerede.
   *   { axis: 'x', base }  -> dikey ara parça, x = base
   *   { axis: 'y', base }  -> yatay ara parça, y = base
   *   null                 -> kanal gerekmez (düz hat ya da tek köşe)
   *
   * `base` yalnızca BAŞLANGIÇ değeridir; aynı koridordaki damarlar buradan
   * eşit aralıkla ayrılır (bkz. buildLanes). */
  function channelOf(e) {
    const hh = e.na.ny === 0 && e.nb.ny === 0;
    const vv = e.na.nx === 0 && e.nb.nx === 0;
    if (hh) {
      if (Math.abs(e.a2.y - e.b2.y) < ROUTE_EPS) return null;   /* düz yatay hat */
      const facing = e.na.nx * e.nb.nx < 0;
      const room = facing && ((e.na.nx > 0 && e.b2.x - e.a2.x > ROUTE_EPS) ||
        (e.na.nx < 0 && e.a2.x - e.b2.x > ROUTE_EPS));
      if (room) return { axis: 'x', base: (e.a2.x + e.b2.x) / 2 };
      if (!facing) {
        /* İki uç AYNI yöne bakıyor (ör. ikisi de sağdan çıkıyor): hat, en
         * dıştaki ucun ötesinden dolanır. */
        const out = e.na.nx > 0
          ? Math.max(e.a2.x, e.b2.x) + ROUTE_STUB
          : Math.min(e.a2.x, e.b2.x) - ROUTE_STUB;
        return { axis: 'x', base: out };
      }
      /* Karşılıklı ama arada yer yok (uçlar birbirini geçmiş): alttan dolan. */
      return { axis: 'y', base: Math.max(e.a2.y, e.b2.y) + ROUTE_DETOUR };
    }
    if (vv) {
      if (Math.abs(e.a2.x - e.b2.x) < ROUTE_EPS) return null;   /* düz dikey hat */
      const facing = e.na.ny * e.nb.ny < 0;
      const room = facing && ((e.na.ny > 0 && e.b2.y - e.a2.y > ROUTE_EPS) ||
        (e.na.ny < 0 && e.a2.y - e.b2.y > ROUTE_EPS));
      if (room) return { axis: 'y', base: (e.a2.y + e.b2.y) / 2 };
      if (!facing) {
        const out = e.na.ny > 0
          ? Math.max(e.a2.y, e.b2.y) + ROUTE_STUB
          : Math.min(e.a2.y, e.b2.y) - ROUTE_STUB;
        return { axis: 'y', base: out };
      }
      return { axis: 'x', base: Math.max(e.a2.x, e.b2.x) + ROUTE_DETOUR };
    }
    return null;   /* karışık (biri yatay biri dikey): tek köşe yeter */
  }

  /* Yola, hedefe YATAY+DİKEY iki parçayla ulaşan bir köşe ekler.
   * `horizFirst`, gidiş yönünün ekseninde devam edip 180° dönüş üretmemek
   * içindir. */
  function pushOrth(pts, q, horizFirst) {
    const cur = pts[pts.length - 1];
    const dx = Math.abs(cur.x - q.x), dy = Math.abs(cur.y - q.y);
    if (dx >= ROUTE_EPS && dy >= ROUTE_EPS) {
      pts.push(horizFirst ? { x: q.x, y: cur.y } : { x: cur.x, y: q.y });
    }
    pts.push(q);
  }

  /* Yolun SON gerçek hareketinin ekseni (yatay mı?). Sıfır boylu parçalar
   * atlanır; yoksa iki eş nokta "yön yok" der ve köşe yanlış eksende açılır. */
  function lastAxisH(pts) {
    for (let i = pts.length - 1; i > 0; i--) {
      if (Math.abs(pts[i].x - pts[i - 1].x) > ROUTE_EPS) return true;
      if (Math.abs(pts[i].y - pts[i - 1].y) > ROUTE_EPS) return false;
    }
    return true;
  }

  /* Yinelenen ve EŞ DOĞRULTULU ara noktaları atar.
   * ELLE KONMUŞ noktalar (p.wp != null) asla atılmaz: tutamakları ve
   * "hangi parçadan sonra hangi ara nokta geliyor" eşlemesi onlara dayanır. */
  function simplifyRoute(pts) {
    const uniq = [];
    pts.forEach((p) => {
      const last = uniq[uniq.length - 1];
      if (last && Math.abs(last.x - p.x) < ROUTE_EPS && Math.abs(last.y - p.y) < ROUTE_EPS) {
        if (p.wp != null) uniq[uniq.length - 1] = p;
        return;
      }
      uniq.push(p);
    });
    const out = [];
    for (let i = 0; i < uniq.length; i++) {
      const p = uniq[i];
      if (i > 0 && i < uniq.length - 1 && p.wp == null) {
        const q = out[out.length - 1], r = uniq[i + 1];
        const flat = (Math.abs(q.x - p.x) < ROUTE_EPS && Math.abs(p.x - r.x) < ROUTE_EPS) ||
          (Math.abs(q.y - p.y) < ROUTE_EPS && Math.abs(p.y - r.y) < ROUTE_EPS);
        if (flat) continue;
      }
      out.push(p);
    }
    return out;
  }

  /* Yol noktalarını üretir. `at` verilmişse ara kanalın gerçek konumudur
   * (şerit kaymış hâli); verilmezse channelOf'un temel değeri kullanılır. */
  function buildRoutePoints(e, ch, at) {
    const pts = [{ x: e.a.x, y: e.a.y }, { x: e.a2.x, y: e.a2.y }];
    if (e.wps.length) {
      /* ELLE GÜZERGÂH: otomatik kanal devre dışı — kullanıcı nereden
       * geçeceğini kendisi söylemiştir. Ara noktalar sırayla, aradaki her
       * geçiş tek köşeyle bağlanır. */
      e.wps.forEach((wp, i) => {
        pushOrth(pts, { x: wp.x, y: wp.y, wp: i }, lastAxisH(pts));
      });
      /* Son parça, b2'ye ucun EKSENİNE DİK gelir: aksi hâlde b2 -> b adımı
       * 180° dönüş olurdu (hat kendi üstüne katlanırdı). */
      pushOrth(pts, { x: e.b2.x, y: e.b2.y }, e.nb.ny === 0);
    } else if (ch) {
      const v = at == null ? ch.base : at;
      if (ch.axis === 'x') {
        pts.push({ x: v, y: e.a2.y }, { x: v, y: e.b2.y }, { x: e.b2.x, y: e.b2.y });
      } else {
        pts.push({ x: e.a2.x, y: v }, { x: e.b2.x, y: v }, { x: e.b2.x, y: e.b2.y });
      }
    } else {
      pushOrth(pts, { x: e.b2.x, y: e.b2.y }, lastAxisH(pts));
    }
    pts.push({ x: e.b.x, y: e.b.y });
    return simplifyRoute(pts);
  }

  /* ---- Şeritler (lane): demet hâlinde giden damarların hizası ----
   *
   * Aynı iki varlık arasındaki tüm kablolar aynı ara kanalı ister; hepsi kendi
   * orta noktasını kullansaydı dikey parçalar ÜST ÜSTE binerdi (dört damar tek
   * çizgi gibi görünürdü). Çözüm ikisi birden:
   *   · HİZA  — koridordaki tüm damarlar TEK bir temel değeri paylaşır
   *             (üyelerin ortalaması). Bu, averageCurve'ün ortogonal karşılığı.
   *   · ARALIK— temel değerden ±ROUTE_LANE_GAP katlarıyla simetrik ayrılırlar,
   *             yani aralık sabittir ve damarlar birbirine yapışmaz.
   *
   * SIRALAMA KESİŞMEYİ BELİRLER. Aşağı inen damarlarda kaynak y'si BÜYÜK olan
   * en içteki (temele en yakın) şeridi almalıdır; tersi olursa her damarın
   * yatay parçası bir alttakinin dikey parçasını keser. Yukarı çıkanlarda kural
   * simetriktir. Karışık yönlü koridorda bu bir SEZGİDİR, kesişmesizlik garanti
   * değildir — iki damar birbirinin içine geçmişse kesişme geometrik olarak
   * kaçınılmazdır.
   *
   * REDDEDİLEN ALTERNATİF: kesişme sayısını enküçükleyen genel bir sıralama
   * (kanal atama / permütasyon araması). Doğru sonuç verirdi ama koridor başına
   * O(k!) ya da en iyi hâlde O(k² log k); sürükleme sırasında renderSvg HER
   * FARE HAREKETİNDE koşuyor, oraya arama sığmaz. */
  function laneSortKey(e, axis) {
    const s0 = axis === 'x' ? e.a2.y : e.a2.x;
    const s1 = axis === 'x' ? e.b2.y : e.b2.x;
    return s1 > s0 ? -s0 : s0;
  }

  /* Koridor kimliği: kablonun bağlandığı İKİ VARLIK (pin değil) + kanal ekseni.
   * Pin düzeyinde ayırmak her damara ayrı koridor verirdi, yani hiç hizalama
   * olmazdı; asıl istenen "aynı iki kutu arasında giden damarlar" kümesidir. */
  function corridorKey(w, axis) {
    return axis + '|' + [endKeyOf(w.endA), endKeyOf(w.endB)].sort().join('~');
  }

  function buildLanes(state) {
    const out = {};
    const groups = new Map();
    const fanouts = new Map();
    (state.wires || []).forEach((w, i) => {
      const e = routeEnds(state, w);
      if (e.wps.length) return;                 /* elle güzergâh şeride girmez */
      const ch = channelOf(e);
      if (!ch) return;                          /* düz hat: kanal yok */
      const swapped = w.endB?.kind === 'connector';
      const entry = swapped ? w.endB : w.endA;
      const exit = swapped ? w.endA : w.endB;
      const start = swapped ? e.b2 : e.a2;
      const finish = swapped ? e.a2 : e.b2;
      const normal = swapped ? e.nb : e.na;
      // Separate the parallel bends from a connector to aligned terminal
      // boxes. Outer contacts turn toward their ends before inner contacts.
      if (ch.axis === 'x' && entry?.kind === 'connector' && exit?.kind === 'terminal' &&
          normal.nx > 0 && finish.x - start.x > ROUTE_EPS &&
          Math.abs(finish.y - start.y) >= ROW_H / 2) {
        const down = finish.y > start.y;
        const key = [entry.refId, finish.x, down].join('|');
        if (!fanouts.has(key)) fanouts.set(key, []);
        fanouts.get(key).push({
          id: w.id, source: start.x, end: finish.x,
          row: down ? -start.y : start.y, targetRow: down ? -finish.y : finish.y, i
        });
        return;
      }
      const key = corridorKey(w, ch.axis);
      const list = groups.get(key) || (groups.set(key, []), groups.get(key));
      list.push({ id: w.id, base: ch.base, key: laneSortKey(e, ch.axis), i: i });
    });
    groups.forEach((list) => {
      const base = list.reduce((a, x) => a + x.base, 0) / list.length;
      /* Proje sırası eşitlik bozucudur: aynı anahtarlı iki damar her karede
       * aynı şeride düşsün (yoksa çizim titrerdi). */
      list.sort((p, q) => (p.key - q.key) || (p.i - q.i));
      const n = list.length;
      list.forEach((x, k) => { out[x.id] = base + (k - (n - 1) / 2) * ROUTE_LANE_GAP; });
    });
    fanouts.forEach((list) => {
      list.sort((a, b) => (a.row - b.row) || (a.targetRow - b.targetRow) || (a.i - b.i));
      const source = Math.max(...list.map((entry) => entry.source));
      const end = Math.min(...list.map((entry) => entry.end));
      const mid = (source + end) / 2;
      const spacing = Math.min(ROUTE_LANE_GAP, (end - source) / (list.length + 1));
      list.forEach((entry, rank) => { out[entry.id] = mid + (rank - (list.length - 1) / 2) * spacing; });
    });
    return out;
  }

  /* ---- Kare önbelleği ----
   *
   * renderSvg her fare hareketinde koşuyor ve tek karede güzergâh en az üç kez
   * soruluyor (çizim, etiket yerleşimi, isabet). Şerit haritası da koridor
   * başına sıralama içeriyor. İkisi de KARE BAŞINA BİR KEZ hesaplanır;
   * netCache / layoutCache ile birebir aynı desen — geçerlilik penceresi tek
   * karedir, renderSvg başında düşer. State'i değiştiren her yol zaten
   * render'dan geçer. */
  let routeLanes = null;
  let routeCache = null;

  function invalidateRoutes() {
    routeLanes = null;
    routeCache = null;
  }

  function laneMap(state) {
    if (!routeLanes) routeLanes = buildLanes(state);
    return routeLanes;
  }

  /* Kablonun güzergâhı: { pts, a, b, na, nb }. pts[i].wp, o noktanın kaçıncı
   * ELLE KONMUŞ ara nokta olduğunu söyler (yoksa tanımsız). */
  function wireRoute(state, w) {
    const stationary = drag?.active && drag.stationaryRoutes?.get(w.id);
    if (stationary) return stationary;
    if (!routeCache) routeCache = new Map();
    const hit = routeCache.get(w.id);
    if (hit) return hit;
    const e = routeEnds(state, w);
    const ch = e.wps.length ? null : channelOf(e);
    const at = ch ? laneMap(state)[w.id] : null;
    const rt = {
      a: e.a, b: e.b, na: e.na, nb: e.nb,
      pts: buildRoutePoints(e, ch, at)
    };
    routeCache.set(w.id, rt);
    return rt;
  }

  function wireRoutePoints(state, w) {
    return wireRoute(state, w).pts;
  }

  function schematicSnapshot(state) {
    const previous = { layoutCache, routeLanes, routeCache, drag };
    drag = null;
    layoutCache = new Map();
    invalidateRoutes();
    try {
      return {
        parts: HSchema.placedEntities(state).map(({kind, obj}) =>
          ({ kind, id: obj.id, ref: obj.refDes, ...entityBox(state, kind, obj) })),
        wires: state.wires.map(wire => {
          const route = wireRoute(state, wire);
          return { id: wire.id, d: routePathD(route.pts, ROUTE_CORNER_R), a: route.a, b: route.b };
        })
      };
    } finally {
      ({ layoutCache, routeLanes, routeCache, drag } = previous);
    }
  }

  /* ---- Yol -> SVG 'd' ----
   *
   * Parçalar L, köşeler A (yay). Yay bilerek seçildi: Q (kısa bezier) ile de
   * yuvarlanabilirdi ama o zaman "bu yolda eğik parça var mı" sorusu gözle de
   * testle de yanıtlanamazdı — L'lerin hepsinin eksene paralel olması,
   * ortogonalliğin makine ile doğrulanabilir kanıtıdır.
   *
   * Yarıçap, iki komşu parçanın YARISINI geçmeyecek şekilde kısılır; kısa
   * parçalarda yaylar birbirinin içine girip yolu ters çevirirdi. */
  function routePathD(pts, radius) {
    if (!pts || !pts.length) return '';
    const f = (v) => (Math.round(v * 100) / 100);
    if (pts.length < 2) return 'M ' + f(pts[0].x) + ' ' + f(pts[0].y);
    const r0 = radius == null ? ROUTE_CORNER_R : radius;
    let d = 'M ' + f(pts[0].x) + ' ' + f(pts[0].y);
    for (let i = 1; i < pts.length - 1; i++) {
      const p0 = pts[i - 1], p = pts[i], p1 = pts[i + 1];
      const l0 = Math.hypot(p.x - p0.x, p.y - p0.y);
      const l1 = Math.hypot(p1.x - p.x, p1.y - p.y);
      const r = Math.min(r0, l0 / 2, l1 / 2);
      if (!(r > 0.6)) { d += ' L ' + f(p.x) + ' ' + f(p.y); continue; }
      const u0 = { x: (p.x - p0.x) / l0, y: (p.y - p0.y) / l0 };
      const u1 = { x: (p1.x - p.x) / l1, y: (p1.y - p.y) / l1 };
      const sx = p.x - u0.x * r, sy = p.y - u0.y * r;
      const tx = p.x + u1.x * r, ty = p.y + u1.y * r;
      /* Dönüş yönü: çapraz çarpımın işareti. Ekran ekseni y AŞAĞI baktığı için
       * pozitif çapraz = saat yönü = sweep 1. */
      const cross = u0.x * u1.y - u0.y * u1.x;
      d += ' L ' + f(sx) + ' ' + f(sy) +
        ' A ' + f(r) + ' ' + f(r) + ' 0 0 ' + (cross > 0 ? 1 : 0) + ' ' + f(tx) + ' ' + f(ty);
    }
    const e = pts[pts.length - 1];
    return d + ' L ' + f(e.x) + ' ' + f(e.y);
  }

  function wireRoutePath(state, w) {
    return routePathD(wireRoute(state, w).pts, ROUTE_CORNER_R);
  }

  /* ---- Kırık çizgi üzerinde yay uzunluğuyla örnekleme ----
   *
   * Etiket / ölçü / balon konumu ve büküm örgüsü hâlâ `t ∈ [0,1]` ile
   * soruluyor (planWireLabels'ın aday listesi buna dayanıyor). Bezier'in
   * doğal parametresi gitti; yerine YAY UZUNLUĞU parametresi geldi — üstelik
   * bu daha iyisi: bezier'de t=0.5 eğrinin ortası DEĞİLDİ, burada tam ortası. */
  function polySampler(pts) {
    const cum = [0];
    for (let i = 1; i < pts.length; i++) {
      cum.push(cum[i - 1] + Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y));
    }
    const total = cum[cum.length - 1];
    return function (t) {
      if (!pts.length) return { x: 0, y: 0 };
      if (pts.length === 1 || !(total > 0)) return { x: pts[0].x, y: pts[0].y };
      const d = Math.min(total, Math.max(0, t * total));
      let i = 1;
      while (i < cum.length - 1 && cum[i] < d) i++;
      const seg = cum[i] - cum[i - 1];
      const f = seg > 0 ? (d - cum[i - 1]) / seg : 0;
      return {
        x: pts[i - 1].x + (pts[i].x - pts[i - 1].x) * f,
        y: pts[i - 1].y + (pts[i].y - pts[i - 1].y) * f
      };
    };
  }

  /* Kement testi: yol zaten parça parça; örneklemeye gerek yok, doğrudan
   * kesiştirilir (eski bezier sürümünde 24 örnek gerekiyordu). */
  function wireHitsRect(state, w, r) {
    const pts = wireRoute(state, w).pts;
    for (let i = 0; i < pts.length; i++) {
      if (pointInRect(pts[i], r)) return true;
      if (i && segHitsRect(pts[i - 1], pts[i], r)) return true;
    }
    return false;
  }

  /* ================= Seçim / etkileşim ================= */

  /* Seçim her zaman bir dizidir. Tek öğe API'si (setSelection/getSelection)
   * bu dizinin üzerine ince bir sarmalayıcıdır ve geriye dönük çalışır. */

  function sameSel(a, b) {
    return !!a && !!b && a.type === b.type && a.id === b.id;
  }

  /* Dizi girdilerini temizler: geçersizleri atar, yinelenenleri teker. */
  function normalizeSelections(list) {
    const out = [];
    (Array.isArray(list) ? list : (list ? [list] : [])).forEach((s) => {
      if (!s || !s.type || !s.id) return;
      if (out.some((o) => sameSel(o, s))) return;
      out.push({ type: s.type, id: s.id });
    });
    return out;
  }

  /* Seçim listesini olduğu gibi kurar; değişiklik varsa geri çağrıyı tetikler. */
  function setSelections(list) {
    const next = normalizeSelections(list);
    const changed = next.length !== selections.length || next.some((s, i) => !sameSel(s, selections[i]));
    /* Başka bir şey seçildiyse açık yerinde düzenleme kapanır. Doğrudan
     * sıfırlanır, closeInline() ÇAĞRILMAZ: o da render() çağırdığı için
     * aşağıdaki render ile ikinci kez çizim yapılırdı. */
    if (inlineEdit && !next.some((s) => s.type === 'connector' && s.id === inlineEdit.connId)) {
      inlineEdit = null;
    }
    /* Kurulmuş ama henüz mouseup'ını beklemekte olan TEK TIK düzenlemesi de
     * düşer. "Zaten seçili olana tıklandı" varsayımı seçim değişince geçersiz
     * olur; düşürülmezse mouseup, ARTIK SEÇİLİ OLMAYAN konektörde bir giriş
     * alanı açardı (sahipsiz kutu). */
    disarmInline();
    selections = next;
    if (changed && onSelectionChange) onSelectionChange(selections[0] || null);
    render();
    if (changed && pinnedNet?.wires?.size && window.HMotion) {
      Array.from(wiresEl.children).filter(node => pinnedNet.wires.has(node.getAttribute('data-id')))
        .slice(0, 50).forEach(node => HMotion.play(node, [{ opacity: .5 }, { opacity: 1 }], 170));
    }
    return selections.slice();
  }

  function getSelections() { return selections.slice(); }

  /* --- Geriye dönük tek öğe API'si --- */

  function setSelection(sel) { setSelections(sel ? [sel] : []); }

  function getSelection() { return selections[0] || null; }

  function isSelected(type, id) {
    return selections.some((s) => s.type === type && s.id === id);
  }

  /* Ctrl/Cmd ile seçime ekler ya da seçimden çıkarır. */
  function toggleSelection(type, id) {
    const found = selections.some((s) => s.type === type && s.id === id);
    if (found) setSelections(selections.filter((s) => !(s.type === type && s.id === id)));
    else setSelections(selections.concat([{ type: type, id: id }]));
  }

  /* Sürüklenmeyen öğelere (kablo, konektör gövdesi) tıklama davranışı:
   *   Ctrl/Cmd basılı -> seçime ekle/çıkar
   *   aksi halde      -> yalnızca bu öğeyi seç
   * Sürüklenebilir varlıklarda grup korunur; bkz. startDrag. */
  function selectFromEvent(evt, type, id) {
    if (evt && (evt.ctrlKey || evt.metaKey)) toggleSelection(type, id);
    else setSelections([{ type: type, id: id }]);
  }

  function selectAll() {
    const state = getState();
    const list = HSchema.placedEntities(state).map((it) => ({ type: it.kind, id: it.obj.id }));
    state.wires.forEach((w) => list.push({ type: 'wire', id: w.id }));
    return setSelections(list);
  }

  let pendingReconnect = null;

  function cancelPending() {
    pendingReconnect = null;
    pendingFrom = null;
    clearOverlay();
    render();
  }

  function clearOverlay() {
    while (overlayEl && overlayEl.firstChild) overlayEl.removeChild(overlayEl.firstChild);
  }

  function isPending(kind, refId, pinId) {
    return pendingFrom && pendingFrom.kind === kind && pendingFrom.refId === refId && pendingFrom.pinId === pinId;
  }

  function startReconnect(wireId, side) {
    const w = HSchema.findWire(getState(), wireId);
    if (!w) return;
    pendingReconnect = { wireId, side };
    pendingFrom = w[side === 'endA' ? 'endB' : 'endA'];
    toast(T('ui.diag.reconnect.pick'));
    render();
  }

  function startWireAt(end) {
    pendingReconnect = null;
    pendingFrom = end;
    clearOverlay();
    render();
  }

  function onPortClick(evt, kind, refId, pinId) {
    /* Kabloyu YALNIZCA sol tuş çizer. Sağ tuş menü (ve kaydırma) tuşudur;
     * eskiden buradan da geçtiği için pine sağ tıklamak görünmeden bir kablo
     * çizimi başlatıyordu: menü kapandıktan sonra ekranda asılı kalan uç,
     * sonraki sol tıklamada istenmeyen bir kablo üretiyordu. Olay burada
     * YUTULMAZ (stopPropagation'dan önce çıkılır), çünkü svg üzerindeki
     * kaydırma ve menü dinleyicilerinin bu tıklamayı görmesi gerekir —
     * .wire-hit dinleyicisi de aynı kalıbı kullanır. */
    if (evt.button !== 0) return;
    evt.stopPropagation();
    evt.preventDefault();
    activatePort({ kind, refId, pinId: pinId ?? undefined });
  }

  function activatePort(thisEnd) {
    const state = getState();
    const { kind, refId } = thisEnd;
    if (pendingReconnect) {
      const r = HSchema.reconnectWire(state, pendingReconnect.wireId, pendingReconnect.side, thisEnd);
      if (!r.ok) { toast(r.reason, 'warn'); return; }
      const wireId = pendingReconnect.wireId;
      cancelPending();
      onChange('uc-yeniden-bagla');
      setSelection({ type: 'wire', id: wireId });
      return;
    }
    // Açık kablo ucundan çizmek mevcut damarı taşır; ikinci bir damar üretmez.
    const open = HSchema.findTerminal(state, refId);
    if (kind === 'terminal' && open && open.temporaryCableEnd) {
      const w = HSchema.wiresAtEntity(state, 'terminal', refId)[0];
      if (w) {
        const side = w.endA.refId === refId ? 'endA' : 'endB';
        if (pendingFrom) {
          const r = HSchema.reconnectWire(state, w.id, side, pendingFrom);
          if (!r.ok) { toast(r.reason, 'warn'); return; }
          cancelPending(); onChange('acik-ucu-bagla'); setSelection({ type: 'wire', id: w.id });
        } else startReconnect(w.id, side);
        return;
      }
    }
    if (!pendingFrom) {
      startWireAt(thisEnd);
      return;
    }
    const same = pendingFrom.kind === thisEnd.kind && pendingFrom.refId === thisEnd.refId && pendingFrom.pinId === thisEnd.pinId;
    if (same) { cancelPending(); return; }

    const wire = HSchema.addWire(state, { endA: pendingFrom, endB: thisEnd });
    inheritWireDefaults(state, wire);
    pendingFrom = null;
    clearOverlay();
    markNewWire(state, wire);
    onChange('kablo-ekle');
    setSelection({ type: 'wire', id: wire.id });
  }

  /* Yeni kablonun ekran/büküm özelliklerini uçlardan türet. */
  function inheritWireDefaults(state, wire) {
    const a = HSchema.endpointInfo(state, wire.endA);
    const b = HSchema.endpointInfo(state, wire.endB);
    if (a.isShell || b.isShell) {
      wire.shielded = true;
      wire.cableType = 'shielded-single';
      wire.color = HColors.parse('SR');
      if (!wire.labelOverride) wire.label = '';
    }
    const nodeEnd = [wire.endA, wire.endB].find((e) => e && e.kind === 'node');
    if (nodeEnd) {
      const n = HSchema.findNode(state, nodeEnd.refId);
      if (n && n.type === 'ground') wire.color = HColors.parse('GNYE');
    }
  }

  function startDrag(evt, kind, id) {
    if (evt.button !== 0) return;
    evt.preventDefault();
    evt.stopPropagation();
    const state = getState();
    const obj = HSchema.findEntity(state, kind, id);
    if (!obj) return;

    /* Ctrl/Cmd'li tıklama seçimi değiştirir, sürükleme başlatmaz. */
    if (evt.ctrlKey || evt.metaKey) { toggleSelection(kind, id); return; }

    /* Öğe seçili değilse seçim ona indirgenir; seçiliyse çoklu seçim korunur
     * ve seçili tüm varlıklar birlikte taşınır. */
    if (!isSelected(kind, id)) setSelections([{ type: kind, id: id }]);

    const pt = toWorld(evt);
    const movers = [];
    selections.forEach((s) => {
      if (s.type === 'wire') return;
      const o = HSchema.findEntity(state, s.type, s.id);
      if (o) movers.push({ kind: s.type, id: s.id, ox: o.x, oy: o.y });
    });
    if (!movers.length) movers.push({ kind: kind, id: id, ox: obj.x, oy: obj.y });

    drag = {
      kind: kind, id: id,
      dx: pt.x - obj.x, dy: pt.y - obj.y,
      ox: obj.x, oy: obj.y,
      movers: movers,
      sx: evt.clientX, sy: evt.clientY,
      moved: false, active: false
    };
    document.addEventListener('mousemove', onDragMove);
    document.addEventListener('mouseup', onDragEnd);
  }

  function onDragMove(evt) {
    if (!drag) return;
    const state = getState();
    /* Eşik aşılmadan sürükleme başlamaz (tıklama ile ayırt etmek için). */
    if (!drag.active) {
      if (Math.hypot(evt.clientX - drag.sx, evt.clientY - drag.sy) < DRAG_THRESHOLD) return;
      drag.active = true;
      const moved = new Set(drag.movers.map(item => item.id));
      drag.stationaryRoutes = new Map(state.wires.filter(wire =>
        !moved.has(wire.endA?.refId) && !moved.has(wire.endB?.refId) &&
        !(wire.route || []).some(id => moved.has(id))).map(wire => [wire.id, wireRoute(state, wire)]));
    }
    const pt = toWorld(evt);
    const nx = snapVal(clampWorld(pt.x - drag.dx));
    const ny = snapVal(clampWorld(pt.y - drag.dy));

    /* Birincil öğenin ötelemesi tüm seçime aynen uygulanır; böylece gruptaki
     * göreli konumlar korunur. Grup, dünya sınırına dayandığında TOPLUCA
     * durur — sol/üst artık 0 değil WORLD_MIN'dir, yani sola ve yukarı
     * taşıma serbesttir. */
    let ddx = nx - drag.ox;
    let ddy = ny - drag.oy;
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    drag.movers.forEach((m) => {
      minX = Math.min(minX, m.ox); minY = Math.min(minY, m.oy);
      maxX = Math.max(maxX, m.ox); maxY = Math.max(maxY, m.oy);
    });
    if (minX + ddx < WORLD_MIN) ddx = WORLD_MIN - minX;
    if (minY + ddy < WORLD_MIN) ddy = WORLD_MIN - minY;
    if (maxX + ddx > WORLD_MAX) ddx = WORLD_MAX - maxX;
    if (maxY + ddy > WORLD_MAX) ddy = WORLD_MAX - maxY;

    let changed = false;
    drag.movers.forEach((m) => {
      const o = HSchema.findEntity(state, m.kind, m.id);
      if (!o) return;
      const tx = m.ox + ddx;
      const ty = m.oy + ddy;
      if (o.x !== tx || o.y !== ty) changed = true;
      o.x = tx;
      o.y = ty;
    });
    if (changed) drag.moved = true;
    renderSvg();
  }

  function onDragEnd() {
    const d = drag;
    drag = null;
    document.removeEventListener('mousemove', onDragMove);
    document.removeEventListener('mouseup', onDragEnd);
    if (!d) return;
    if (d.moved) { onChange('tasi'); return; }
    /* Taşınmadan bırakıldıysa bu bir tıklamadır: çoklu seçim varken seçim
     * tıklanan öğeye indirgenir (sürükleme grubu bozulmasın diye bu iş
     * mousedown'da değil burada yapılır). */
    if (selections.length > 1) setSelections([{ type: d.kind, id: d.id }]);
  }

  /* ---- Kement (marquee) seçimi ---- */

  /* Boş alanda sol tuşla sürükleme kement seçimini başlatır. Sağ/orta tuş
   * kaydırma için ayrılmıştır ve buraya hiç gelmez. */
  function startMarquee(evt) {
    const pt = toWorld(evt);
    marquee = {
      x0: pt.x, y0: pt.y, x1: pt.x, y1: pt.y,
      base: (evt.ctrlKey || evt.metaKey) ? selections.slice() : [],
      rect: null, active: false
    };
    document.addEventListener('mousemove', onMarqueeMove);
    document.addEventListener('mouseup', onMarqueeEnd);
  }

  function marqueeRect() {
    return normRect(marquee.x0, marquee.y0, marquee.x1, marquee.y1);
  }

  function onMarqueeMove(evt) {
    if (!marquee) return;
    const pt = toWorld(evt);
    marquee.x1 = pt.x;
    marquee.y1 = pt.y;
    const r = marqueeRect();
    if (!marquee.active) {
      if (Math.max(r.w, r.h) * view.zoom < MARQUEE_THRESHOLD) return;
      marquee.active = true;
    }

    if (!marquee.rect) marquee.rect = el('rect', { class: 'marquee-rect' }, overlayEl);
    /* Çizgi kalınlığı dünya biriminde tutulur; yakınlaştırmaya bölünerek
     * ekranda her ölçekte aynı incelikte görünür. */
    marquee.rect.setAttribute('style',
      'fill: rgba(47,127,216,0.16); stroke: rgb(47,127,216); stroke-width: ' +
      (1.5 / view.zoom) + '; stroke-dasharray: ' + (5 / view.zoom) + ' ' + (3 / view.zoom) +
      '; pointer-events: none;');
    marquee.rect.setAttribute('x', r.x);
    marquee.rect.setAttribute('y', r.y);
    marquee.rect.setAttribute('width', r.w);
    marquee.rect.setAttribute('height', r.h);

    const hits = hitsInRect(r);
    const wireCount = hits.filter(item => item.type === 'wire').length;
    if (!marquee.count) marquee.count = el('text', { class: 'diagram-marquee-count', 'text-anchor': 'end' }, overlayEl);
    marquee.count.setAttribute('x', r.x + r.w - 5 / view.zoom);
    marquee.count.setAttribute('y', r.y - 5 / view.zoom);
    marquee.count.setAttribute('font-size', 12 / view.zoom);
    marquee.count.textContent = T('ui.diag.ctx.sel.head.wires', { n: wireCount }).trim() + ' · ' +
      T('ui.diag.ctx.sel.head', { n: hits.length - wireCount });
    const next = marquee.base.concat(hits);
    const norm = normalizeSelections(next);
    const same = norm.length === selections.length && norm.every((s, i) => sameSel(s, selections[i]));
    if (!same) setSelections(norm);
  }

  /* Dikdörtgenle kesişen tüm varlık ve kablolar */
  function hitsInRect(r) {
    const state = getState();
    const out = [];
    HSchema.placedEntities(state).forEach((it) => {
      if (rectsOverlap(entityBox(state, it.kind, it.obj), r)) out.push({ type: it.kind, id: it.obj.id });
    });
    state.wires.forEach((w) => {
      if (wireHitsRect(state, w, r)) out.push({ type: 'wire', id: w.id });
    });
    return out;
  }

  function removeMarqueeRect() {
    if (marquee && marquee.rect && marquee.rect.parentNode) marquee.rect.parentNode.removeChild(marquee.rect);
    marquee?.count?.remove();
  }

  function onMarqueeEnd() {
    const wasActive = marquee && marquee.active;
    removeMarqueeRect();
    const base = marquee ? marquee.base : [];
    marquee = null;
    document.removeEventListener('mousemove', onMarqueeMove);
    document.removeEventListener('mouseup', onMarqueeEnd);
    /* Sürüklenmeden bırakıldıysa bu bir "boşluğa tıklama"dır: seçimi temizle
     * (Ctrl basılıysa mevcut seçim korunur). */
    if (!wasActive) setSelections(base);
  }

  function cancelMarquee() {
    if (!marquee) return;
    removeMarqueeRect();
    const base = marquee.base;
    marquee = null;
    document.removeEventListener('mousemove', onMarqueeMove);
    document.removeEventListener('mouseup', onMarqueeEnd);
    setSelections(base);
  }

  /* ---- Kaydırma (pan) ve yakınlaştırma (zoom) ---- */

  let miniMapFrame = null;
  let edgeWire = null;
  let edgeLabels = [];
  function renderEdgeReferences() {
    if (!edgeLabels.length) return;
    const area = svg.getBoundingClientRect();
    for (const [i, flag] of edgeLabels.entries()) {
      const end = i ? edgeWire?.endB : edgeWire?.endA;
      flag.hidden = true;
      if (!end || area.width < 40 || area.height < 40) continue;
      const point = endpointPos(getState(), end);
      const x = point.x * view.zoom + view.panX, y = point.y * view.zoom + view.panY;
      const left = x < 0, right = x > area.width, above = y < 0, below = y > area.height;
      if (!left && !right && !above && !below) continue;
      const arrow = left ? '←' : right ? '→' : above ? '↑' : '↓';
      flag.textContent = arrow + ' ' + HSchema.endpointInfo(getState(), end).short;
      flag.style.left = Math.max(8, Math.min(area.width - 130, x + (i ? 6 : 0))) + 'px';
      flag.style.top = Math.max(8 + i * 22, Math.min(area.height - 32 - i * 22, y)) + 'px';
      flag.hidden = false;
    }
  }
  function rebuildMiniMap() {
    const map = document.getElementById('diagramMiniMap');
    miniMapFrame = null;
    if (!map || map.hasAttribute('hidden')) return;
    map.replaceChildren();
    const state = getState();
    const boxes = HSchema.placedEntities(state).map(({kind, obj}) => entityBox(state, kind, obj));
    if (!boxes.length) return;
    const bounds = boxes.reduce((acc, b) => [
      Math.min(acc[0], b.x), Math.min(acc[1], b.y),
      Math.max(acc[2], b.x + b.w), Math.max(acc[3], b.y + b.h)
    ], [Infinity, Infinity, -Infinity, -Infinity]);
    const margin = Math.max(20, (bounds[2] - bounds[0]) * .045);
    map.setAttribute('viewBox', [bounds[0] - margin, bounds[1] - margin,
      bounds[2] - bounds[0] + margin * 2, bounds[3] - bounds[1] + margin * 2].join(' '));
    boxes.forEach(b => el('rect', { class: 'diagram-minimap__entity',
      x: b.x, y: b.y, width: b.w, height: b.h }, map));
    miniMapFrame = el('rect', { class: 'diagram-minimap__viewport', 'stroke-width': 1.5 }, map);
    updateMiniMap();
    renderEdgeReferences();
  }

  function updateMiniMap() {
    if (!miniMapFrame || !svg) return;
    const area = svg.getBoundingClientRect();
    miniMapFrame.setAttribute('x', -view.panX / view.zoom);
    miniMapFrame.setAttribute('y', -view.panY / view.zoom);
    miniMapFrame.setAttribute('width', area.width / view.zoom);
    miniMapFrame.setAttribute('height', area.height / view.zoom);
  }

  function applyView() {
    viewport.setAttribute('transform', 'translate(' + view.panX + ',' + view.panY + ') scale(' + view.zoom + ')');
    drawGrid();
    const z = document.getElementById('zoomLabel');
    if (z) z.textContent = Math.round(view.zoom * 100) + '%';
    updateMiniMap();
  }

  function moveView(previous) {
    applyView();
    if (!previous || !window.HMotion) return;
    if (Math.abs(previous.x - view.panX) + Math.abs(previous.y - view.panY) + Math.abs(previous.z - view.zoom) < .002) return;
    viewport.getAnimations?.().forEach(animation => animation.cancel());
    HMotion.play(viewport, [
      { transform: 'translate(' + previous.x + 'px,' + previous.y + 'px) scale(' + previous.z + ')' },
      { transform: 'translate(' + view.panX + 'px,' + view.panY + 'px) scale(' + view.zoom + ')' }
    ], 155);
  }

  function zoomAt(clientX, clientY, factor) {
    if (!canMeasure()) return;
    const rect = svg.getBoundingClientRect();
    const cx = clientX - rect.left;
    const cy = clientY - rect.top;
    const wx = (cx - view.panX) / view.zoom;
    const wy = (cy - view.panY) / view.zoom;
    const nz = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, view.zoom * factor));
    view.panX = cx - wx * nz;
    view.panY = cy - wy * nz;
    view.zoom = nz;
    applyView();
  }

  function setZoom(z) {
    if (!canMeasure()) return;
    const rect = svg.getBoundingClientRect();
    zoomAt(rect.left + rect.width / 2, rect.top + rect.height / 2, z / view.zoom);
  }

  /* Kanvas gizliyken (başka sekme etkinken) ölçüsü 0×0'dır; bu durumda
   * yapılan sığdırma hesabı yakınlaştırmayı alt sınıra çökertip çizimi
   * ekran dışına atar. Ölçü alınamıyorsa istek ertelenir ve sekme
   * görünür olduğunda uygulanır. */
  let pendingFit = false;

  function canMeasure() {
    const r = svg ? svg.getBoundingClientRect() : null;
    return !!(r && r.width > 20 && r.height > 20);
  }

  /* Sekme yeniden görünür olduğunda çağrılır. */
  function onShown() {
    if (pendingFit) { pendingFit = false; fitToView(); return; }
    if (pendingCenter) {
      const c = pendingCenter;
      pendingCenter = null;
      centerOn(c.box, c.minZoom);
      return;
    }
    applyView();
  }

  /* Tüm içeriği görünüme sığdırır. */
  function fitToView() {
    if (!canMeasure()) { pendingFit = true; return; }
    const state = getState();
    const previous = { x: view.panX, y: view.panY, z: view.zoom };
    const items = HSchema.placedEntities(state);
    if (!items.length) { view.zoom = 1; view.panX = 40; view.panY = 40; applyView(); return; }
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    items.forEach(({ kind, obj }) => {
      const b = entityBox(state, kind, obj);
      /* Konektörün altındaki aksesuar satırı kutunun dışında kalır */
      const h = b.h + (kind === 'connector' ? 26 : 0);
      minX = Math.min(minX, b.x); minY = Math.min(minY, b.y);
      maxX = Math.max(maxX, b.x + b.w); maxY = Math.max(maxY, b.y + h);
    });
    const rect = svg.getBoundingClientRect();
    const pad = 60;
    const zx = (rect.width - pad * 2) / Math.max(1, maxX - minX);
    const zy = (rect.height - pad * 2) / Math.max(1, maxY - minY);
    view.zoom = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, Math.min(zx, zy, 1.6)));
    view.panX = pad - minX * view.zoom + (rect.width - pad * 2 - (maxX - minX) * view.zoom) / 2;
    view.panY = pad - minY * view.zoom + (rect.height - pad * 2 - (maxY - minY) * view.zoom) / 2;
    const selected = getSelection();
    const entity = selected && selected.type !== 'wire' && HSchema.findEntity(state, selected.type, selected.id);
    if (entity) {
      const box = entityBox(state, selected.type, entity);
      const x = box.x + box.w / 2, y = box.y + box.h / 2;
      const visibleX = x * previous.z + previous.x, visibleY = y * previous.z + previous.y;
      if (visibleX > 0 && visibleY > 0 && visibleX < rect.width && visibleY < rect.height) {
        const left = pad - minX * view.zoom, right = rect.width - pad - maxX * view.zoom;
        const top = pad - minY * view.zoom, bottom = rect.height - pad - maxY * view.zoom;
        if (left <= right) view.panX = Math.max(left, Math.min(right, visibleX - x * view.zoom));
        if (top <= bottom) view.panY = Math.max(top, Math.min(bottom, visibleY - y * view.zoom));
      }
    }
    moveView(previous);
  }

  function drawGrid() {
    while (gridEl.firstChild) gridEl.removeChild(gridEl.firstChild);
    if (!view.grid) return;
    const rect = svg.getBoundingClientRect();
    if (!rect.width) return;
    const g = (view.gridSize || 10) * view.zoom;
    const step = g < 8 ? g * 5 : g;
    if (step < 6) return;
    const majorEvery = 5;
    const x0 = view.panX % (step * majorEvery);
    const y0 = view.panY % (step * majorEvery);
    let d = '', dm = '';
    for (let i = -majorEvery; x0 + i * step < rect.width; i++) {
      const x = x0 + i * step;
      if (i % majorEvery === 0) dm += 'M ' + x + ' 0 V ' + rect.height + ' ';
      else d += 'M ' + x + ' 0 V ' + rect.height + ' ';
    }
    for (let i = -majorEvery; y0 + i * step < rect.height; i++) {
      const y = y0 + i * step;
      if (i % majorEvery === 0) dm += 'M 0 ' + y + ' H ' + rect.width + ' ';
      else d += 'M 0 ' + y + ' H ' + rect.width + ' ';
    }
    el('path', { d: d, class: 'grid-minor' }, gridEl);
    el('path', { d: dm, class: 'grid-major' }, gridEl);
  }

  /* ================= Çizim ================= */

  /* Parça numarası + EHSİM stok numarası (ikisi de olmayabilir).
   * ehsimStockNo alanı yeni eklendi; eski projelerde tanımsızdır. */
  function partBits(obj) {
    if (!obj || !getViewOption('showPartNumbers')) return [];
    const out = [];
    if (obj.partNumber) out.push(String(obj.partNumber));
    if (obj.ehsimStockNo) out.push('EHSİM ' + String(obj.ehsimStockNo));
    return out;
  }

  /* Ref Des yanında görünen iç kimlik (anahtar kapalıysa boş). */
  function idSuffix(obj) {
    return (obj && getViewOption('showComponentIds')) ? ('  [' + obj.id + ']') : '';
  }

  /* ================= Hedef (destination) etiketleri =================
   *
   * Kablaj çizimlerinin klasik "from-to" gösterimi: bir ucun yanında, oraya
   * bağlı kablonun KARŞI UCU kısaca yazılır (ör. "→ J2-5"). Boşta uçlarda
   * hiçbir şey yazılmaz — boş satır bilgi taşımaz, yalnızca kutuyu doldurur.
   *
   * Etiket metni BURADA ÜRETİLMEZ: HSchema.endpointInfo() zaten her uç için
   * kısa gösterim (refDes-pin) veriyor ve wiring diagram, BOM, kıvırma
   * çizelgesi de onu kullanıyor. İkinci bir etiket mantığı yazmak, aynı ucun
   * iki sayfada farklı adla görünmesi demek olurdu.
   *
   * ÇOKLU BAĞLANTI KARARI: bir uçta birden çok kablo olabilir (özellikle ek
   * noktaları ve şase terminalleri). En fazla İKİ hedef yazılır; üç ve
   * üzerinde satır kutudan taşıp okunmaz hale geldiği için "→ N uç"
   * özetine düşülür. Sayı, kaç kablonun orada birleştiğini yine de söyler;
   * ayrıntı zaten denetçide ve wiring diagram'da duruyor.
   */
  const DEST_MAX = 12;          /* tek bir hedef adının azami karakteri */

  function destShorten(v) {
    const s = String(v == null ? '' : v);
    return s.length > DEST_MAX ? (s.slice(0, DEST_MAX - 1) + '…') : s;
  }

  /* Kablonun "benim olmayan" ucu. Uç kimliği eksikse undefined döner. */
  function otherEndOf(w, kind, refId, pinId) {
    if (!w) return null;
    const mineIsA = !!(w.endA && w.endA.kind === kind && w.endA.refId === refId &&
      (pinId === undefined || w.endA.pinId === pinId));
    return mineIsA ? w.endB : w.endA;
  }

  /* Bozuk / eksik uç referansı çökertmez: okunamayan uç sessizce atlanır. */
  function destinationText(state, kind, refId, pinId) {
    if (!getViewOption('showDestinations')) return '';
    let list = null;
    try {
      list = (pinId === undefined)
        ? HSchema.wiresAtEntity(state, kind, refId)
        : HSchema.wiresAtPin(state, kind, refId, pinId);
    } catch (e) { list = null; }
    if (!list || !list.length) return '';

    const parts = [];
    for (let i = 0; i < list.length && parts.length < 2; i++) {
      const other = otherEndOf(list[i], kind, refId, pinId);
      if (!other || !other.kind) continue;
      let info = null;
      try { info = HSchema.endpointInfo(state, other); } catch (e) { info = null; }
      const s = info && (info.short || info.label);
      if (s && s !== '?') parts.push(destShorten(s));
    }
    if (!parts.length) return '';
    if (list.length > 2) return T('ui.diag.dest.more', { n: list.length });
    /* parts KULLANICI verisidir (uçların kısa adları) — çevrilmez. */
    return '→ ' + parts.join(', ');
  }

  /* ================= Kanvas üstü düzenleme =================
   *
   * Konektörü değiştirmek için denetçi paneline gitmek zorunda kalmamak
   * içindir: seçili konektörün ÜSTÜNDE yüzen küçük bir şerit (cinsiyet
   * rozeti + `−  N  +` pin sayacı) ve kutunun kendisinde yerinde (inline)
   * metin düzenleme.
   *
   * NEDEN YALNIZCA SEÇİLİYKEN: bu denetimler her konektörde sürekli dursaydı
   * on beş konektörlük bir şemada otuz düğme birden görünür, çizimin kendisi
   * okunmaz olurdu. Seçim zaten "şu an bununla ilgileniyorum" demektir.
   *
   * NEDEN KARAR MANTIĞI BURADA DEĞİL: pin sayısı sınırları ve bir değişimin
   * neye mal olacağı core/connectorfit.js'in, uygulama ise core/schema.js'in
   * işidir. Burası yalnızca SORAR, GÖSTERİR ve ONAY ALIR. Aynı kuralın iki
   * yerde yazılması, denetçi ile kanvasın farklı davranmasıyla biterdi.
   *
   * MODÜL YOKKEN: HConnectorFit paralel geliştirilmektedir. Yokluğunda kanvas
   * ÇALIŞMAYA DEVAM ETMELİ, yalnızca yeni denetimler görünmemelidir; bu yüzden
   * her giriş noktasında varlık denetimi vardır (canEditPinCount).
   */

  const STRIP_H = 18;          /* yüzen şeridin yüksekliği */
  const STRIP_GAP = 6;         /* kutunun üst kenarıyla şerit arasındaki boşluk */
  const PC_BTN_W = 18;         /* −/+ düğme genişliği */
  const PC_VAL_W = 34;         /* sayı alanının genişliği */
  const GENDER_W = 58;

  /* Açık yerinde düzenleme: { connId, field:'refDes'|'signal'|'num', pinId }
   * ÇİZİM DURUMUNUN PARÇASIDIR, DOM'un değil: her render bunu yeniden çizer.
   * Alternatif (DOM'da tutup render'ı atlatmak) denenmedi — Tab ile sonraki
   * pine geçmek yeniden çizim gerektiriyor, kaçırılan tek bir render kutuyla
   * kutunun üstündeki alanı birbirinden koparırdı. */
  let inlineEdit = null;

  function libEntryOf(conn) {
    if (!window.HLibrary || !conn || !conn.libraryId) return null;
    try { return HLibrary.findById(conn.libraryId); } catch (e) { return null; }
  }

  /* Pin sayacı yalnızca HER İKİ taraf da hazırsa çizilir: kararı veren
   * connectorfit ve işi yapan schema.setPinCount. Yalnız biri varken sayaç
   * göstermek, basınca hiçbir şey olmayan bir düğme demekti. */
  function canEditPinCount() {
    return !!(window.HConnectorFit
      && typeof HConnectorFit.pinCountLimits === 'function'
      && typeof HConnectorFit.pinCountChange === 'function'
      && window.HSchema && typeof HSchema.setPinCount === 'function');
  }

  function pinLimitsOf(conn) {
    const def = { min: 1, max: 256, step: 1, snap: null, fixed: false, reason: '' };
    if (!canEditPinCount()) return def;
    let r = null;
    try { r = HConnectorFit.pinCountLimits(conn, libEntryOf(conn)); } catch (e) { r = null; }
    return Object.assign(def, r || {});
  }

  function clampPin(v, lim) {
    const n = Math.round(Number(v) || 0);
    return Math.max(lim.min || 1, Math.min(lim.max || 256, n));
  }

  /* Bir adımın hedefi.
   *
   * SNAP DİZİSİ NASIL SUNULUYOR — SHIFT + TIK
   *   D-Sub 9/15/25/37 gibi ailelerde ara sayı diye bir şey yoktur; sayacı
   *   birer birer yirmi kez tıklatmak anlamsız. Üç seçenek tartıldı:
   *     (a) sayıya tıklayınca açılan standart-sayı listesi — kanvasta üçüncü
   *         bir açılır katman demekti, sağ tık menüsüyle çakışırdı;
   *     (b) sayacı doğrudan standart sayılara kilitlemek — kütüphane dışı,
   *         elle kurulmuş konektörlerde ara değerleri imkânsız kılardı;
   *     (c) SHIFT + tık standart sayıya atlar, düz tık birer birer ilerler.
   *   (c) seçildi: varsayılan davranışı hiç değiştirmiyor, öğrenilmesi
   *   gereken tek şey ipucu balonunda zaten yazıyor ve Shift, arayüzlerde
   *   "kaba adım" için tanıdık değiştiricidir. */
  function nextPinCount(cur, dir, lim, jump) {
    const snap = Array.isArray(lim.snap) ? lim.snap.slice().sort((a, b) => a - b) : null;
    if (jump && snap && snap.length) {
      const hit = dir > 0
        ? snap.find((v) => v > cur)
        : snap.slice().reverse().find((v) => v < cur);
      return hit == null ? cur : hit;       /* o yönde standart sayı kalmadı */
    }
    return cur + dir * Math.max(1, lim.step || 1);
  }

  /* Kaybedilecek pinin kullanıcıya gösterilecek adı. connectorfit'in ne
   * döndüreceği (pin nesnesi mi, kimlik mi) sözleşmede sabit değil; okuyan
   * taraf savunmacı olmalı. */
  function pinLostLabel(x) {
    if (x == null) return '?';
    if (typeof x === 'string' || typeof x === 'number') return String(x);
    const num = x.num != null ? x.num : (x.pinNum != null ? x.pinNum : x.id);
    const sig = x.signal || x.name || '';
    return String(num) + (sig ? ' — ' + sig : '');
  }

  /* Onay penceresi yoksa (test ortamı, kısıtlı kabuk) İŞLEM YAPILMAZ:
   * kablosu olan pini sessizce silmektense hiç silmemek doğrudur. */
  function askConfirm(msg) {
    if (typeof window.confirm !== 'function') return false;
    return window.confirm(msg);
  }

  /* clearedFields girdileri [{ key, tr, value }] biçimindedir; yalnızca
   * insan okunur adı gösterilir. Eski / sade biçimler (düz dize) de kabul
   * edilir — okuyan taraf savunmacı olmalı. */
  function clearedLabels(list) {
    return (Array.isArray(list) ? list : [])
      .map((f) => (f && f.tr) || (f && f.key) || (f == null ? '' : String(f)))
      .filter(Boolean);
  }

  function applyPinCount(conn, next) {
    if (!canEditPinCount() || !conn) return false;
    const state = getState();
    const cur = HSchema.signalPins(conn).length;
    if (next === cur) return false;

    const entry = libEntryOf(conn);
    let chk = null;
    /* DÖRDÜNCÜ ARGÜMAN ZORUNLU. connectorfit kablolu pinleri ancak proje
     * durumunu görebilirse sayar (resolveState); state verilmezse wiredLost
     * BOŞ döner ve kablolu pin onay sorulmadan silinirdi — sessiz veri
     * kaybının tam da kaçınılmak istenen hâli. */
    try { chk = HConnectorFit.pinCountChange(conn, next, entry, { state: state }); } catch (e) { chk = null; }
    if (!chk) { toast(T('ui.diag.toast.pin.noModule'), 'warn'); return false; }
    if (chk.allowed === false) {
      /* chk.warning core/connectorfit.js'in HAZIR cümlesidir (başka modül):
       * aynı işlem denetçiden yapıldığında kullanıcı farklı metin okumamalı. */
      toast(chk.warning || T('ui.diag.toast.pin.fixed'), 'warn');
      return false;
    }

    const wired = Array.isArray(chk.wiredLost) ? chk.wiredLost : [];
    const cleared = clearedLabels(chk.clearedFields);

    /* KABLOSU OLAN PİN SESSİZCE SİLİNMEZ. Kaç kablo koptuğunu ve hangi
     * pinlerin gittiğini kullanıcı ONAYDAN ÖNCE görmelidir; geri alınabilir
     * olması yeterli değil, şaşırtmamalı (bkz. "Aynı Adı Yay" ile aynı ilke).
     *
     * Uyarı CÜMLESİ modülden gelir (chk.warning) — aynı işlem denetçiden
     * yapıldığında kullanıcı farklı bir metin okumamalı. Pin listesi ise
     * buraya özgüdür: onay kutusunda tek tek görülmesi gerekir. */
    if (wired.length) {
      const shown = wired.slice(0, 8).map((x) => '  · ' + pinLostLabel(x)).join('\n');
      const ok = askConfirm(
        (chk.warning || T('ui.diag.confirm.pin.head', { ref: conn.refDes, cur: cur, next: next })) +
        '\n\n' + T('ui.diag.confirm.pin.wired') + '\n' + shown +
        (wired.length > 8 ? '\n  … (+' + (wired.length - 8) + ')' : '') +
        (cleared.length ? '\n\n' + T('ui.diag.confirm.pin.cleared', { list: cleared.join(', ') }) : '') +
        '\n\n' + T('ui.diag.confirm.pin.go'));
      if (!ok) { toast(T('ui.diag.toast.pin.unchanged')); return false; }
    }

    /* wires yalnızca ONAY ALINDIYSA 'delete' olur. Verilmediğinde şema kendi
     * kapısını kurar (needsConfirm) — iki katmanlı koruma bilerek bırakıldı:
     * buradaki denetim atlanırsa bile kablo sessizce silinmez. */
    const res = HSchema.setPinCount(state, conn, next, {
      entry: entry,
      detach: chk.detach,
      wires: wired.length ? 'delete' : undefined
    });
    if (!res || !res.ok) {
      toast((res && res.warning) || T('ui.diag.toast.pin.failed'), 'warn');
      return false;
    }
    if (!res.changed) return false;

    /* onChange BİR KEZ: pin sayısı ve kopan bağın temizlediği alanlar tek
     * geri alma adımında toplanmalı (bkz. schema.setPinCount "GERİ ALMA"). */
    onChange('pin-sayisi');

    /* Sonuç, onay penceresi görmeyen yolda da söylenir (kablosuz pin silme). */
    const removed = Array.isArray(res.removedWires) ? res.removedWires : [];
    const resCleared = clearedLabels(res.clearedFields);
    const bits = [T('ui.diag.toast.pin.count', { ref: conn.refDes, n: HSchema.signalPins(conn).length })];
    if (removed.length) bits.push(T('ui.diag.toast.pin.wiresDeleted', { n: removed.length }));
    if (res.detached && resCleared.length) bits.push(T('ui.diag.toast.pin.cleared', { list: resCleared.join(', ') }));
    toast(bits.join(' · '), (removed.length || res.detached) ? 'warn' : null);
    return true;
  }

  /* ---- Cinsiyet rozeti ---- */

  const GENDER_KEY = {
    pin: 'ui.diag.gender.pin',
    socket: 'ui.diag.gender.socket',
    herm: 'ui.diag.gender.herm'
  };

  function genderKey(conn) {
    const id = conn && conn.gender;
    return GENDER_KEY[id] ? id : 'pin';
  }

  /* Cinsiyetin TAM adı şemadan O DİLDE okunur; rozetteki kısa ad buradadır
   * (şemada kısa karşılık yok, rozet dar bir alan). */
  function genderName(id) {
    return HSchema.labelIn ? HSchema.labelIn(HSchema.GENDERS, id, uiLang())
      : HSchema.labelOf(HSchema.GENDERS, id);
  }

  /* Tek tıkla sıradaki cinsiyete geçer. Üç değer olduğu için açılır liste
   * yerine döngü seçildi: iki tıkla en uzak değere ulaşılıyor ve kanvasta
   * yeni bir menü katmanı açılmıyor. */
  function cycleGender(conn) {
    const ids = HSchema.GENDERS.map((x) => x.id);
    const i = ids.indexOf(conn.gender);
    conn.gender = ids[(i < 0 ? 0 : i + 1) % ids.length];
    /* Denetçideki "Cinsiyet" alanıyla AYNI yan etki (ui/inspector.js): kontak
     * tipi de döner. İki giriş yolunun farklı sonuç vermesi, kanvastan
     * yapılan düzenlemeyi "eksik" hâle getirirdi. */
    conn.pins.forEach((p) => { if (!p.isShell) p.contactType = conn.gender === 'socket' ? 'socket' : 'pin'; });
    onChange('cinsiyet');
    toast(conn.refDes + ' → ' + genderName(conn.gender));
  }

  function drawGenderBadge(parent, conn, x, y) {
    const gk = genderKey(conn);
    const b = el('g', { class: 'gender-badge gender-' + gk }, parent);
    el('rect', { x: x, y: y, width: GENDER_W, height: STRIP_H, rx: 4, class: 'strip-btn' }, b);
    /* RENK TEK AYIRT EDİCİ DEĞİLDİR: pin dolu daire, soket halka,
     * hermafrodit yarım dolu daire alır — renk körlüğünde de ayrışır,
     * siyah-beyaz çıktıda da. */
    el('circle', { cx: x + 11, cy: y + STRIP_H / 2, r: 4.2, class: 'gender-mark' }, b);
    if (gk === 'herm') {
      const cy = y + STRIP_H / 2;
      el('path', { d: 'M ' + (x + 6.8) + ' ' + cy + ' A 4.2 4.2 0 0 1 ' + (x + 15.2) + ' ' + cy + ' Z', class: 'gender-half' }, b);
    }
    const t = el('text', { x: x + 20, y: y + STRIP_H / 2 + 3.6, class: 'strip-text' }, b);
    t.textContent = T(GENDER_KEY[gk]);
    t.style.pointerEvents = 'none';
    el('title', {}, b).textContent = T('ui.diag.tip.gender', { name: genderName(conn.gender) });
    /* mousedown yutulur: aksi hâlde kutu seçimi / sürükleme tetiklenirdi. */
    b.addEventListener('mousedown', (e) => { e.stopPropagation(); e.preventDefault(); });
    b.addEventListener('click', (e) => { e.stopPropagation(); cycleGender(conn); });
    return b;
  }

  /* ---- Pin sayacı ---- */

  function drawPinStepBtn(parent, conn, x, y, dir, cur, lim) {
    const target = clampPin(nextPinCount(cur, dir, lim, false), lim);
    const disabled = !!lim.fixed || target === cur;
    const b = el('g', {
      class: 'pc-btn ' + (dir < 0 ? 'pc-dec' : 'pc-inc') + (disabled ? ' disabled' : '')
    }, parent);
    el('rect', { x: x, y: y, width: PC_BTN_W, height: STRIP_H, rx: 4, class: 'pc-hit' }, b);
    const t = el('text', {
      x: x + PC_BTN_W / 2, y: y + STRIP_H / 2 + 3.6, class: 'strip-text pc-sign', 'text-anchor': 'middle'
    }, b);
    t.textContent = dir < 0 ? '−' : '+';
    t.style.pointerEvents = 'none';

    const snap = Array.isArray(lim.snap) ? lim.snap : null;
    let tip;
    if (lim.fixed) {
      /* GEREKÇE ZORUNLU: sönük bir düğme, sebebi söylenmezse kusur gibi
       * görünür. connectorfit gerekçe verirse o kullanılır, vermezse
       * kütüphane kaydından okunabilir olanı yazılır. */
      tip = lim.reason || ((lim.min === lim.max && lim.min != null)
        ? T('ui.diag.tip.pc.fixedN', { n: lim.min })
        : T('ui.diag.tip.pc.fixed'));
    } else if (target === cur) {
      tip = dir < 0 ? T('ui.diag.tip.pc.min', { n: lim.min }) : T('ui.diag.tip.pc.max', { n: lim.max });
    } else {
      tip = T(dir < 0 ? 'ui.diag.tip.pc.dec' : 'ui.diag.tip.pc.inc', { cur: cur, next: target });
      if (snap && snap.length) tip += ' ' + T('ui.diag.tip.pc.snap', { list: snap.join(', ') });
    }
    el('title', {}, b).textContent = tip;

    if (disabled) return b;
    b.addEventListener('mousedown', (e) => { e.stopPropagation(); e.preventDefault(); });
    b.addEventListener('click', (e) => {
      e.stopPropagation();
      /* Sınırlar ve mevcut sayı TIKLAMA ANINDA yeniden okunur: çizimden bu
       * yana kütüphane kaydı değişmiş olabilir. */
      const lim2 = pinLimitsOf(conn);
      const cur2 = HSchema.signalPins(conn).length;
      applyPinCount(conn, clampPin(nextPinCount(cur2, dir, lim2, e && e.shiftKey), lim2));
    });
    return b;
  }

  function drawPinCounter(parent, conn, L, y) {
    const cur = HSchema.signalPins(conn).length;
    const lim = pinLimitsOf(conn);
    const total = PC_BTN_W * 2 + PC_VAL_W;
    const x0 = conn.x + (L.width - total) / 2;
    const gc = el('g', { class: 'pin-counter' + (lim.fixed ? ' fixed' : '') }, parent);
    el('rect', { x: x0, y: y, width: total, height: STRIP_H, rx: 4, class: 'strip-btn' }, gc);
    drawPinStepBtn(gc, conn, x0, y, -1, cur, lim);
    const v = el('text', {
      x: x0 + total / 2, y: y + STRIP_H / 2 + 3.6, class: 'strip-text pc-value', 'text-anchor': 'middle'
    }, gc);
    v.textContent = String(cur);
    v.style.pointerEvents = 'none';
    el('title', {}, gc).textContent = lim.fixed
      ? T('ui.diag.tip.pc.countFixed', { n: cur })
      : T('ui.diag.tip.pc.countRange', { n: cur, min: lim.min, max: lim.max });
    drawPinStepBtn(gc, conn, x0 + total - PC_BTN_W, y, 1, cur, lim);
    return gc;
  }

  /* Seçili konektörün üstündeki yüzen şerit. */
  function drawEditStrip(conn, L, g) {
    const y = conn.y - STRIP_H - STRIP_GAP;
    const strip = el('g', { class: 'conn-edit-strip' }, g);
    drawGenderBadge(strip, conn, conn.x, y);
    /* Sayaç, modüller hazır değilken hiç çizilmez — şeridin geri kalanı
     * (cinsiyet) çalışmaya devam eder. */
    if (canEditPinCount()) drawPinCounter(strip, conn, L, y);
    return strip;
  }

  /* ---- Yerinde (inline) düzenleme ----
   *
   * Metin kutusu SVG'nin içinde, <foreignObject> ile durur. NEDEN ekranda
   * yüzen bir HTML kutusu DEĞİL: foreignObject viewport dönüşümünün altında
   * olduğu için yakınlaştırma ve kaydırmada kutuyla birlikte hareket eder;
   * ekran uzayında yüzen bir kutu, her zoom/pan olayında elle yeniden
   * konumlandırılmak zorunda kalır ve bir kare geriden gelirdi.
   *
   * ODAK VE KISAYOLLAR: alan gerçek bir <input>'tur, bu yüzden onKeyDown'ın
   * başındaki isTypingTarget koruması kanvas kısayollarını (Delete, tek
   * harfli görünüm anahtarları, Ctrl+A) zaten susturur. stopPropagation
   * ikinci settir; tek başına isTypingTarget'a güvenmek, ileride kanvas
   * dışında bir dinleyici eklendiğinde yetmezdi. */

  /* ÇİFT TIK NEDEN TARAYICININ 'dblclick' OLAYINA BAĞLANMADI
   *
   * Kanvas her seçim değişikliğinde varlık katmanını BAŞTAN çizer; ilk
   * tıklamanın hedefi olan düğüm ikinci tıklamadan önce DOM'dan kopar.
   * Tarayıcı dblclick'i iki tıklamanın hedeflerini karşılaştırarak üretir —
   * kopmuş bir hedefle olay ya hiç doğmaz ya da ortak ataya (tüm konektör
   * grubuna) düşer, yani hangi pine tıklandığı kaybolur.
   *
   * Bu yüzden çift tık DOM düğümüne değil MANTIKSAL HEDEFE göre sayılır:
   * anahtar konektör kimliği + alan + pin kimliğidir, yeniden çizimden
   * etkilenmez. Eşik 450 ms — Windows'un varsayılan çift tık süresine yakın. */
  const DBL_TAP_MS = 450;
  let lastTap = { key: '', at: 0 };

  function isDoubleTap(key) {
    const now = Date.now();
    const hit = lastTap.key === key && (now - lastTap.at) < DBL_TAP_MS;
    lastTap = hit ? { key: '', at: 0 } : { key: key, at: now };
    return hit;
  }

  /* ---- TEK TIKLA DÜZENLEME ----
   *
   * İSTEK: "çift tık değil, tek tık açsın." SORUN: kanvasta tek tık zaten
   * DÖRT iş yapıyor ve hiçbiri kaybolamaz:
   *   1) konektörü SEÇER (ve seçim net vurgusunu tetikler),
   *   2) başlıktan basılı tutup çekmek kutuyu TAŞIR,
   *   3) pin NOKTASINDA kablo çizimini başlatır,
   *   4) boşlukta kement (marquee) seçimi başlatır.
   * Metin alanlarına koşulsuz "tek tık = düzenle" koymak 1 ve 2'yi öldürür:
   * konektöre yaklaşan her tıklama giriş alanı açar, kutu seçilemez ve
   * taşınamaz olurdu.
   *
   * TARTILAN SEÇENEKLER
   *   (a) Koşulsuz tek tık — yukarıdaki nedenle elendi.
   *   (b) Değiştirici tuş (Alt+tık) — kullanıcı "tek tık" istedi, gizli bir
   *       tuş kombinasyonu isteği karşılamıyor; üstelik keşfedilebilir değil.
   *   (c) Ayrı bir "düzenle" kalemi düğmesi — seçili konektörün üstündeki
   *       şerit zaten dolu, her metin alanı için ayrı bir kalem çizimi
   *       okunmaz hâle getirirdi.
   *   (d) SEÇİLİ OLANA TEK TIK  ← seçilen.
   *
   * (d) NEDEN: dosya gezginlerindeki yeniden adlandırmanın kalıbı budur —
   * ilk tık seçer, seçili öğenin adına yapılan İKİNCİ tık (hızlı olmak
   * zorunda değil) düzenlemeyi açar. Seçili DEĞİLKEN metin alanı sıradan bir
   * seçim/sürükleme yüzeyidir; yani 1-4 arası davranışların hiçbiri
   * kaybolmaz, yalnızca "zaten seçili" durumunda bir yetenek eklenir.
   *
   * EK KOŞUL — TEK ÖĞE SEÇİLİ OLMALI: çoklu seçimde başlığa tıklamak seçimi
   * tıklanan öğeye indirger (bkz. onDragEnd). Aynı tıklamanın hem seçimi
   * daraltıp hem giriş alanı açması iki iş birden yapardı; çoklu seçimden
   * çıkan kullanıcı düzenleme beklemiyor.
   *
   * SÜRÜKLEME KORUMASI: karar MOUSEDOWN'da değil MOUSEUP'ta verilir. Basılı
   * tutup DRAG_THRESHOLD (5 px) kadar hareket edildiği anda kurulum iptal
   * olur — o bir sürüklemedir. Eşik sürüklemeninkiyle AYNI sabittir; iki
   * ayrı eşik olsaydı arada "ne taşıyan ne düzenleyen" ölü bir bant kalırdı.
   */
  let armedInline = null;      /* { target, sx, sy } — mouseup'ı bekleyen tık */

  function disarmInline() {
    if (!armedInline) return;
    armedInline = null;
    document.removeEventListener('mousemove', onArmedInlineMove);
    document.removeEventListener('mouseup', onArmedInlineUp);
  }

  function onArmedInlineMove(e) {
    if (!armedInline) return;
    if (Math.hypot(e.clientX - armedInline.sx, e.clientY - armedInline.sy) >= DRAG_THRESHOLD) {
      disarmInline();          /* sürükleme başladı: düzenleme AÇILMAZ */
    }
  }

  function onArmedInlineUp() {
    const a = armedInline;
    disarmInline();
    if (a) openInline(a.target);
  }

  /* Tek tık düzenlemesi bu konektör için geçerli mi? */
  function inlineClickReady(connId) {
    return selections.length === 1 && isSelected('connector', connId);
  }

  function armInlineClick(evt, target) {
    disarmInline();
    armedInline = { target: target, sx: evt.clientX, sy: evt.clientY };
    document.addEventListener('mousemove', onArmedInlineMove);
    document.addEventListener('mouseup', onArmedInlineUp);
  }

  /* Bir metin alanının mousedown'ı için ORTAK karar noktası.
   *
   * `fallback` alanın eski davranışıdır (başlıkta startDrag, pin satırında
   * selectFromEvent) ve HER ZAMAN çalışır — düzenleme kurulumu onun ÜSTÜNE
   * eklenir, yerine geçmez. Seçme ve taşımanın bozulmamasının sebebi budur.
   *
   * Çift tık yolu KORUNDU: seçili olmayan bir konektörün başlığına çift tık
   * hâlâ doğrudan düzenleme açar (eski kullanıcı alışkanlığı) ve `isDoubleTap`
   * mantıksal-hedef gerekçesi (bkz. üstteki blok) aynen geçerlidir. */
  function textFieldMouseDown(evt, connId, tapKey, target, fallback) {
    if (evt.button !== 0) { fallback(evt); return; }
    if (isDoubleTap(tapKey)) {
      evt.preventDefault();
      evt.stopPropagation();
      disarmInline();
      openInline(target);
      return;
    }
    const ready = inlineClickReady(connId);
    fallback(evt);
    if (ready) armInlineClick(evt, target);
  }

  /* Kaba metin genişliği tahmini (başlıktaki Ref Des / Ad ayrımı için).
   *
   * NEDEN GERÇEK ÖLÇÜM (getComputedTextLength) DEĞİL: doğru değer ancak düğüm
   * belgeye eklendikten ve düzen hesaplandıktan sonra gelir; çizim döngüsünün
   * ortasında çağırmak her karede zorla yeniden akış (reflow) tetikler ve
   * renderSvg sürükleme sırasında her mousemove'da koşuyor — kare düşerdi.
   * Ayrıca sahte DOM ile sınanamazdı.
   *
   * TAHMİN BİLEREK CÖMERTTİR (üstten tahmin): eksik tahmin iki yazının
   * ÜST ÜSTE binmesi demektir; fazla tahmin yalnızca birkaç piksel geniş bir
   * boşluk bırakır. Yanlış olacaksa zararsız yönde yanılsın. */
  const W_NARROW = ' ilj|!.,:;\'`()[]{}I1·';
  const W_WIDE = 'MWmw@%';

  function textWidth(s, px) {
    const str = String(s == null ? '' : s);
    let u = 0;
    for (let i = 0; i < str.length; i++) {
      const ch = str.charAt(i);
      u += W_NARROW.indexOf(ch) >= 0 ? 0.36 : (W_WIDE.indexOf(ch) >= 0 ? 0.95 : 0.64);
    }
    return u * (px || 12);
  }

  /* app.css `.conn-title-text` ile AYNI olmalı; tahmin oradaki punto üzerinden
   * yapılıyor. İkisi ayrışırsa Ref Des ile Ad'ın araları açılır/daralır. */
  const TITLE_FS = 12;
  const TITLE_SEP_W = 9;       /* Ref Des ile ad arasındaki sabit boşluk */

  function inlineIs(connId, field, pinId) {
    return !!inlineEdit && inlineEdit.connId === connId && inlineEdit.field === field
      && (inlineEdit.pinId || null) === (pinId || null);
  }

  /* Her iki kapıda da kurulmuş bir tek-tık beklentisi varsa iptal edilir:
   * alan zaten açıldığına göre bekleyen mouseup'ın ikinci bir alan açması
   * (ya da kapanmışı geri açması) anlamsız olurdu. */
  function openInline(target) {
    disarmInline();
    inlineEdit = target;
    render();
  }

  function closeInline() {
    disarmInline();
    if (!inlineEdit) return;
    inlineEdit = null;
    render();
  }

  /* Tab sırası: Ref Des → Ad/İşlev → pinler, konektörün pin sırasıyla.
   * Ardışık isimlendirme bu yüzden tek elle yapılabiliyor.
   *
   * AD NEDEN REF DES'İN HEMEN ARDINDA: ikisi de başlık çubuğunda, yan yana
   * duruyor; kullanıcının gözü soldan sağa giderken Tab da aynı yolu
   * izlemeli. Adı en sona (pinlerden sonra) koymak, kutunun üstündeki bir
   * alana ancak on pin geçildikten sonra ulaşmak demekti. */
  function inlineTabTarget(conn, cur, dir) {
    const firstPin = () => {
      const p = conn.pins[0];
      return p ? { connId: conn.id, field: 'signal', pinId: p.id } : null;
    };
    if (cur.field === 'refDes') {
      if (dir < 0) return null;
      return { connId: conn.id, field: 'name' };
    }
    if (cur.field === 'name') {
      if (dir < 0) return { connId: conn.id, field: 'refDes' };
      return firstPin();
    }
    const i = conn.pins.findIndex((p) => p.id === cur.pinId);
    if (i < 0) return null;
    const j = i + dir;
    if (j < 0) return { connId: conn.id, field: 'name' };
    if (j >= conn.pins.length) return null;      /* son pinden sonra kapanır */
    return { connId: conn.id, field: cur.field, pinId: conn.pins[j].id };
  }

  function drawInlineInput(parent, box, opts) {
    const fo = el('foreignObject', {
      x: box.x, y: box.y, width: box.w, height: box.h, class: 'inline-edit'
    }, parent);
    const inp = document.createElement('input');
    inp.type = 'text';
    inp.className = 'canvas-inline-input';
    inp.value = opts.value == null ? '' : String(opts.value);
    if (opts.title) inp.title = opts.title;
    fo.appendChild(inp);

    /* Tek seferlik kapanış: Enter/Esc/Tab kutuyu DOM'dan koparır, ardından
     * gelen blur ikinci bir kaydetme yapmamalı (fazladan geri-al adımı). */
    let finished = false;
    const once = (fn) => { if (finished) return; finished = true; fn(); };

    inp.addEventListener('keydown', (e) => {
      e.stopPropagation();
      if (e.key === 'Enter') { e.preventDefault(); once(() => opts.commit(inp.value, 0)); }
      else if (e.key === 'Escape') { e.preventDefault(); once(() => closeInline()); }
      else if (e.key === 'Tab') { e.preventDefault(); once(() => opts.commit(inp.value, e.shiftKey ? -1 : 1)); }
    });
    /* Başka bir yere tıklamak ONAYLAR. İptal etmek Esc'tir; kullanıcı yazdığı
     * metni tıklayarak kaybetmemeli. */
    inp.addEventListener('blur', () => once(() => opts.commit(inp.value, 0)));
    inp.addEventListener('mousedown', (e) => e.stopPropagation());
    inp.addEventListener('dblclick', (e) => e.stopPropagation());

    /* Odak, düğüm ağaca eklendikten SONRA verilir. */
    setTimeout(() => {
      if (typeof inp.focus === 'function') inp.focus();
      if (typeof inp.select === 'function') inp.select();
    }, 0);
    return fo;
  }

  /* Ref Des onayı. Benzersizlik / boşluk kuralı HSchema.setRefDes'indir;
   * burada yalnızca sonucu bildiririz — kural iki yerde yazılmaz. */
  function commitRefDes(conn, value, dir) {
    const res = HSchema.setRefDes(getState(), conn, value);
    if (res && res.ok && res.value !== res.previous) onChange('ref-des');
    else if (res && !res.ok && String(value || '').trim() !== res.previous) toast(res.reason, 'warn');
    const nextTarget = dir ? inlineTabTarget(conn, { field: 'refDes' }, dir) : null;
    if (nextTarget) openInline(nextTarget); else closeInline();
  }

  /* Ad / İşlev onayı.
   *
   * DOĞRULAMA YOK, BİLEREK: Ref Des bir ADRESTİR (benzersiz olmalı, şema
   * kuralı var), ad ise serbest bir açıklamadır — "Ana Güç Girişi", boş
   * bırakılabilir, aynı ad iki konektörde olabilir. Denetçideki alan da
   * (ui/inspector.js "Adı / İşlevi") hiçbir kural uygulamıyor; burada kural
   * icat etmek iki giriş yolunu birbirinden ayırırdı.
   *
   * ETİKET DENETÇİYLE AYNI ('ad'): geri alma listesinde aynı işin kanvastan
   * mı denetçiden mi yapıldığına göre farklı satır görünmemeli. */
  function commitName(conn, value, dir) {
    const v = String(value == null ? '' : value).trim();
    if (v !== String(conn.name || '')) {
      conn.name = v;
      onEdit('ad');
    }
    const nextTarget = dir ? inlineTabTarget(conn, { field: 'name' }, dir) : null;
    if (nextTarget) openInline(nextTarget); else closeInline();
  }

  function commitPinField(conn, pin, field, value, dir) {
    const v = String(value == null ? '' : value).trim();
    if (field === 'num') {
      /* Pin numarası BOŞ bırakılamaz: numarasız pin, kesim listesinde ve test
       * planında adressiz kalırdı. Boş gelirse eski değer korunur. */
      if (v && v !== String(pin.num)) { pin.num = v; onEdit('pin-no'); }
    } else if (v !== String(pin.signal || '')) {
      pin.signal = v;
      onEdit('pin-sinyal');
    }
    const nextTarget = dir
      ? inlineTabTarget(conn, { field: field, pinId: pin.id }, dir)
      : null;
    if (nextTarget) openInline(nextTarget); else closeInline();
  }

  /* ---- Kütüphane menüsü sıralaması ----
   *
   * SAF fonksiyon: DOM'a dokunmaz, bu yüzden doğrudan test edilebilir.
   *
   * NEDEN 'unknown' AYRI VE NÖTR BİR GRUP: kayıtta pin sayısı bilgisi
   * yoksa bu "uymuyor" demek DEĞİL, "bilinmiyor" demektir. Bu kod tabanının
   * duruşu (kütle, kesim payı, pin sayısı… hepsinde aynı) eksik veriden
   * olumsuz karar çıkarmamaktır; bilinmeyeni uymayanların arasına atmak
   * kullanıcıya gerçekte var olmayan bir bilgi söylerdi.
   *
   * NEDEN GÜVENLİK AĞI VAR: rankLibrary paralel geliştirilen bir modüldür.
   * Bir kaydı hiç döndürmezse ya da iki listeye birden koyarsa MENÜDEN KAYIT
   * DÜŞMEMELİDİR — kullanıcı aradığı konektörü bulamayınca hata sessiz kalır.
   * Bu yüzden çıktı, girdi listesiyle karşılaştırılır ve eksik kalanlar
   * "bilinmiyor" grubuna eklenir. */
  /* Uyum derecesinin ROZET metni — kısa olmak zorunda (sabit genişlikte, tek
   * satırlık alan). Modülün tam ifadesi ("Bu pin sayısını desteklemiyor")
   * oraya sığmadığı için burada kısaltılmış karşılıklar durur; tam ifade
   * ipucunda gösterilir (fitLabel). */
  const FIT_KEY = {
    exact: 'ui.diag.fit.exact',
    common: 'ui.diag.fit.common',
    range: 'ui.diag.fit.range',
    unknown: 'ui.diag.fit.unknown',
    mismatch: 'ui.diag.fit.mismatch'
  };

  /* Rozetin KISA metni. */
  function fitShort(fit) {
    return FIT_KEY[fit] ? T(FIT_KEY[fit]) : String(fit || '');
  }

  /* Rozetin ipucundaki TAM ifade.
   *
   * Derece adları core/connectorfit.js'in malıdır: denetçi ile kanvas aynı
   * dereceye başka ad vermemelidir. O modül artık İKİ dili de taşıyor, bu
   * yüzden buradaki eski "Türkçede oradan, İngilizcede burdan" yaması kalktı —
   * yama, connectorfit'te İngilizce yokken kurulmuştu ve tek kaynağı ikiye
   * bölüyordu. Modül yüklenmemişse kısa metne düşülür. */
  function fitLabel(fit) {
    const CF = window.HConnectorFit;
    const s = CF && CF.fitLabelOf ? CF.fitLabelOf(fit) : '';
    return s || fitShort(fit);
  }

  /* Grup listesi FIT_ORDER'ı izler; her derece kendi başlığını alır.
   *
   * 'range' NEDEN "uyanlar"ın İÇİNDE DEĞİL: connectorfit'in MATCHING_FITS'i
   * bilerek yalnızca exact + common; üst bölüm "bu pin sayısı için YAZILMIŞ
   * kayıtlar" demektir. Ailenin yapabileceği ama kayıtta geçmeyen sayıları
   * oraya karıştırmak üst bölümü güvenilmez kılardı. Ayrı ve olumlu bir
   * başlık alır, uymayanlarla aynı torbaya da atılmaz.
   *
   * Boş gruplar çizilmez (filter), yani pratikte iki-üç başlık görünür. */
  const FIT_GROUPS = [
    { key: 'fit', titleKey: 'ui.diag.fitgroup.fit', fits: ['exact', 'common'] },
    { key: 'range', titleKey: 'ui.diag.fitgroup.range', fits: ['range'] },
    { key: 'unknown', titleKey: 'ui.diag.fitgroup.unknown', fits: ['unknown'] },
    { key: 'other', titleKey: 'ui.diag.fitgroup.other', fits: ['mismatch'] }
  ];

  const DEFAULT_FIT_ORDER = ['exact', 'common', 'range', 'unknown', 'mismatch'];

  function libraryMenuGroups(entries, pinCount) {
    const list = Array.isArray(entries) ? entries : [];
    const seen = new Set();
    const rows = [];
    /* rankLibrary kaydı ya doğrudan (fit/reason alanları eklenmiş bir KOPYA)
     * ya da sarmalayarak döndürebilir; ikisi de okunur. */
    const entryOf = (r) => (r && r.entry && r.entry.id ? r.entry : r);
    /* Satıra ASIL kayıt bağlanır, modülün süslediği kopya değil: "Uygula"
     * o nesneyi HLibrary.applyToConnector'a verir ve oradan projeye geçer.
     * Kopyada uyum alanları (fit / fitRank / fitLabel) da vardır; onların
     * proje verisine sızma ihtimali hiç doğmasın. */
    const byId = new Map();
    list.forEach((e) => { if (e && e.id && !byId.has(e.id)) byId.set(e.id, e); });

    const push = (r, fallbackEntry) => {
      const found = entryOf(r) || fallbackEntry;
      if (!found || !found.id || seen.has(found.id)) return;
      seen.add(found.id);
      const raw = r && r.fit;
      rows.push({
        entry: byId.get(found.id) || found,
        fit: FIT_KEY[raw] ? raw : 'unknown',
        reason: (r && r.reason) || ''
      });
    };

    let ranked = null;
    if (window.HConnectorFit && typeof HConnectorFit.rankLibrary === 'function') {
      try { ranked = HConnectorFit.rankLibrary(list, pinCount); } catch (e) { ranked = null; }
    }
    if (ranked) {
      (Array.isArray(ranked.matching) ? ranked.matching : [])
        .concat(Array.isArray(ranked.other) ? ranked.other : [])
        .forEach((r) => push(r, null));
    }
    list.forEach((e) => push(null, e));          /* güvenlik ağı */

    const order = (window.HConnectorFit && Array.isArray(HConnectorFit.FIT_ORDER))
      ? HConnectorFit.FIT_ORDER : DEFAULT_FIT_ORDER;
    const rank = (f) => {
      const i = order.indexOf(f);
      return i < 0 ? order.length : i;
    };

    return FIT_GROUPS.map((g) => ({
      key: g.key,
      title: T(g.titleKey),
      /* Sıralama KARARLI: aynı uyum derecesindekiler rankLibrary'nin verdiği
       * sırayı korur, yalnızca dereceler arasında sıralanır. */
      items: rows.filter((r) => g.fits.indexOf(r.fit) >= 0)
        .sort((a, b) => rank(a.fit) - rank(b.fit))
    })).filter((g) => g.items.length);
  }

  function drawConnector(state, conn) {
    const L = computeLayout(state, conn);
    const g = el('g', {
      class: 'conn-group' + (isSearchHit('connector', conn.id) ? ' search-hit' : ''),
      'data-id': conn.id
    }, entsEl);

    const sel = isSelected('connector', conn.id);
    /* SEÇİM ÇERÇEVESİ CİNSİYETE GÖRE AYRIŞIR (bkz. app.css .conn-box.selected):
     * renk theme.css değişkenlerinden gelir, kesikli desen renk körlüğü için
     * ikinci ayırt edicidir; üstteki cinsiyet rozeti üçüncüsü. */
    const box = el('rect', {
      x: conn.x, y: conn.y, width: L.width, height: L.height, rx: 6,
      class: 'conn-box' + (sel ? ' selected sel-' + genderKey(conn) : '')
    }, g);
    box.addEventListener('mousedown', (e) => selectFromEvent(e, 'connector', conn.id));
    el('title', {}, box).textContent = T('ui.diag.tip.conn.box', { ref: conn.refDes });

    const editingRef = inlineIs(conn.id, 'refDes');
    const editingName = inlineIs(conn.id, 'name');
    /* Başlık çubuğu ÖNCE sürükleme yüzeyidir. Ref Des / Ad'a giriş iki yoldan
     * olur: (1) çubuğa ÇİFT TIK — Ref Des (seçili olmasa da çalışır, eski
     * alışkanlık), (2) SEÇİLİ konektörde yazının üstüne TEK TIK — aşağıdaki
     * ayrı isabet dikdörtgenleri. Yazının kendisi pointer-events:none olduğu
     * için hedef her zaman bir dikdörtgendir. */
    const title = el('rect', { x: conn.x, y: conn.y, width: L.width, height: TITLE_H, rx: 6, class: 'conn-title-bar' }, g);
    title.addEventListener('mousedown', (e) => {
      if (e.button === 0 && isDoubleTap('ref:' + conn.id)) {
        e.preventDefault();
        e.stopPropagation();
        disarmInline();
        openInline({ connId: conn.id, field: 'refDes' });
        return;
      }
      startDrag(e, 'connector', conn.id);
    });
    el('title', {}, title).textContent = T('ui.diag.tip.conn.title', { ref: conn.refDes });
    el('rect', { x: conn.x, y: conn.y + TITLE_H - 6, width: L.width, height: 6, class: 'conn-title-bar' }, g)
      .addEventListener('mousedown', (e) => startDrag(e, 'connector', conn.id));

    /* --- Başlık yazısı: Ref Des ve Ad AYRI iki <text> ---
     *
     * NEDEN BÖLÜNDÜ: ikisi ayrı alanlar ve ayrı düzenlenmeleri isteniyor;
     * tek bir yazı düğümü içinde "kullanıcı hangi kelimeye tıkladı"yı
     * bilmenin tarayıcıdan bağımsız bir yolu yok. Ayrı düğümler, ayrı isabet
     * dikdörtgenleri demek. Konumlar textWidth ile ÜSTTEN tahmin edilir
     * (bkz. textWidth) — tahmin cömert olduğu için en kötü ihtimalle araya
     * birkaç piksel fazla boşluk girer, yazılar çakışmaz. */
    const refX = conn.x + 11;
    const refW = textWidth(conn.refDes, TITLE_FS);
    const nameX = refX + refW + TITLE_SEP_W;
    /* Adın sağ sınırı: sağ üstteki pin sayısı rozeti. Rozetin altına girmemeli. */
    const nameMaxX = conn.x + L.width - 62;

    if (editingRef) {
      drawInlineInput(g, {
        x: conn.x + 7, y: conn.y + 4, w: Math.max(60, Math.min(160, L.width - 14)), h: TITLE_H - 8
      }, {
        value: conn.refDes,
        title: T('ui.diag.edit.refDes'),
        commit: (v, dir) => commitRefDes(conn, v, dir)
      });
    } else {
      const t = el('text', { x: refX, y: conn.y + TITLE_H / 2 + 4.5, class: 'conn-title-text' }, g);
      t.textContent = conn.refDes;
      t.style.pointerEvents = 'none';

      if (!editingName && (conn.name || sel)) {
        /* Ad boşken yer tutucu YALNIZCA SEÇİLİYKEN yazılır: on konektörlük bir
         * şemada on tane sönük "ad / işlev…" çizimin kendisini bastırırdı.
         * Seçiliyken görünmesi, tek tıkla düzenlenebileceğinin de işaretidir. */
        const nt = el('text', {
          x: nameX, y: conn.y + TITLE_H / 2 + 4.5,
          class: 'conn-title-text conn-name-text' + (conn.name ? '' : ' empty')
        }, g);
        /* conn.name KULLANICI verisidir; yalnızca YER TUTUCU çevrilir. */
        nt.textContent = '·  ' + (conn.name || T('ui.diag.placeholder.name')) + idSuffix(conn);
        nt.style.pointerEvents = 'none';
      } else if (!conn.name && !editingName) {
        /* Seçili değil ve ad yok: yalnızca kimlik eki (açıksa) yazılır. */
        const sfx = idSuffix(conn);
        if (sfx) {
          const st = el('text', { x: nameX, y: conn.y + TITLE_H / 2 + 4.5, class: 'conn-title-text' }, g);
          st.textContent = sfx;
          st.style.pointerEvents = 'none';
        }
      }
    }

    /* --- Tek tık isabet dikdörtgenleri (YALNIZCA SEÇİLİ KONEKTÖRDE) ---
     *
     * Seçili değilken hiç çizilmezler; başlık çubuğu o durumda tamamen eski
     * hâlindedir (seç + sürükle). Seçiliyken bile mousedown'ları startDrag'e
     * düşer, yani BURADAN DA SÜRÜKLENEBİLİR — yalnızca hareketsiz bırakılan
     * tıklama düzenleme açar (bkz. textFieldMouseDown / armInlineClick). */
    if (sel && !editingRef && !editingName) {
      const barY = conn.y + 2;
      const barH = TITLE_H - 8;
      const refHit = el('rect', {
        x: refX - 5, y: barY, width: refW + 8, height: barH, class: 'title-field-hit title-ref-hit'
      }, g);
      refHit.addEventListener('mousedown', (e) => textFieldMouseDown(
        e, conn.id, 'ref:' + conn.id, { connId: conn.id, field: 'refDes' },
        (ev) => startDrag(ev, 'connector', conn.id)));
      el('title', {}, refHit).textContent = T('ui.diag.tip.hit.refDes');

      const nameW = Math.max(46, nameMaxX - nameX);
      if (nameW > 20) {
        const nameHit = el('rect', {
          x: nameX - 4, y: barY, width: nameW, height: barH, class: 'title-field-hit title-name-hit'
        }, g);
        nameHit.addEventListener('mousedown', (e) => textFieldMouseDown(
          e, conn.id, 'name:' + conn.id, { connId: conn.id, field: 'name' },
          (ev) => startDrag(ev, 'connector', conn.id)));
        el('title', {}, nameHit).textContent = T('ui.diag.tip.hit.name');
      }
    }

    if (editingName) {
      drawInlineInput(g, {
        x: nameX - 4, y: conn.y + 4,
        w: Math.max(70, Math.min(190, conn.x + L.width - 6 - nameX)), h: TITLE_H - 8
      }, {
        value: conn.name || '',
        title: T('ui.diag.edit.name'),
        commit: (v, dir) => commitName(conn, v, dir)
      });
    }

    /* Sağ üstte pin sayısı rozeti */
    const cnt = HSchema.signalPins(conn).length;
    const badge = el('text', { x: conn.x + L.width - 10, y: conn.y + TITLE_H / 2 + 4.5, class: 'conn-title-badge', 'text-anchor': 'end' }, g);
    badge.textContent = conn.shell.present
      ? T('ui.diag.badge.pinsShell', { n: cnt })
      : T('ui.diag.badge.pins', { n: cnt });
    badge.style.pointerEvents = 'none';

    /* Alt bilgi satırı */
    const sub = el('text', { x: conn.x + 9, y: conn.y + L.height - 8, class: 'conn-sub-text' }, g);
    const bits = [genderName(conn.gender)].concat(partBits(conn));
    sub.textContent = bits.join('  |  ');
    sub.style.pointerEvents = 'none';

    /* Aksesuar rozetleri */
    const chips = [];
    if (conn.accessories.boot.type !== 'none') chips.push(shortLabel(HSchema.BOOT_TYPES, conn.accessories.boot.type));
    if (conn.accessories.backshell.type !== 'none') chips.push(shortLabel(HSchema.BACKSHELL_TYPES, conn.accessories.backshell.type));
    if (conn.accessories.dustCover.present) chips.push(T('ui.diag.acc.dustCover'));
    if (conn.accessories.lockRing.present) chips.push(T('ui.diag.acc.lockRing'));
    if (chips.length) {
      const c = el('text', { x: conn.x + 9, y: conn.y + L.height + 13, class: 'conn-acc-text' }, g);
      c.textContent = chips.join(' · ');
      c.style.pointerEvents = 'none';
    }

    const showPins = getViewOption('showPinNumbers');

    conn.pins.forEach((p) => {
      const pos = pinPos(state, conn, p.id);
      const connected = HSchema.wiresAtPin(state, 'connector', conn.id, p.id).length > 0;

      /* PİN SATIRI GİRİŞ ALANI — sinyal adını yerinde düzenlemek için.
       *
       * NEDEN AYRI, GÖRÜNMEZ BİR DİKDÖRTGEN: tıklama pin NOKTASINA
       * bağlanamaz (orada mousedown kablo çizimini başlatır); yazıya da
       * bağlanamaz (pin numaraları kapalıyken yazı hiç çizilmiyor). Satır
       * bandı her iki durumda da yerindedir. mousedown kutuyla aynı
       * davranışı yapar, yani seçimi bozmaz.
       *
       * PİN NOKTASI / PİN METNİ İSABET AYRIMI — TEK TIK YÜZÜNDEN KRİTİK
       *   Nokta kabloyu başlatır, bant düzenlemeyi açar; ikisi ASLA
       *   çakışmamalıdır, yoksa kablolama yapılamaz hâle gelirdi. Ayrım İKİ
       *   KATLIDIR ve kasıtlı olarak fazladan güvenlidir:
       *     1) GEOMETRİ — bant noktaya hiç değmez. Sol kenarda nokta
       *        conn.x'te (r ≈ 4.8), bant conn.x + 6'dan başlar; sağ kenarda
       *        bant kutunun içinde biter, üst/alt kenarda bant yazının
       *        çevresindedir, noktanın 7 px ötesinde. Yani ÖRTÜŞME YOK.
       *     2) ÇİZİM SIRASI — bant noktadan ÖNCE eklenir, dolayısıyla SVG'de
       *        nokta bandın ÜSTÜNDEDİR. Geometri bir gün kayarsa bile isabet
       *        testini nokta kazanır; "kablo çizilemiyor" kusuru doğmaz.
       *   Alternatif (bandı noktanın çevresinden kesmek) elendi: her kenar
       *   için ayrı bir dışlama geometrisi demekti ve zaten çakışma yok.
       *
       * Sol/sağ kenardaki pinlerde bant KUTUNUN İÇİNDEDİR (zararsız).
       * Üst/alt kenardakilerde bant kutunun dışına düşeceği için yalnızca
       * yazılar zaten görünürken çizilir — boş kanvasa görünmez tıklama
       * alanı taşırmamak için. */
      const rowBox = pinRowBox(conn, L, pos);
      if (rowBox && (pos.side === 'left' || pos.side === 'right' || getViewOption('showPinNumbers'))) {
        const hit = el('rect', {
          x: rowBox.x, y: rowBox.y, width: rowBox.w, height: rowBox.h,
          class: 'pin-row-hit' + (sel ? ' editable' : ''),
          'data-end': endKey({ kind: 'connector', refId: conn.id, pinId: p.id })
        }, g);
        hit.addEventListener('mousedown', (e) => textFieldMouseDown(
          e, conn.id, 'sig:' + conn.id + ':' + p.id,
          { connId: conn.id, field: 'signal', pinId: p.id },
          (ev) => selectFromEvent(ev, 'connector', conn.id)));
        el('title', {}, hit).textContent = T('ui.diag.tip.hit.pinRow', { num: p.num });
      }

      if (inlineIs(conn.id, 'signal', p.id) && rowBox) {
        drawInlineInput(g, rowBox, {
          value: p.signal || '',
          title: T('ui.diag.edit.pin'),
          commit: (v, dir) => commitPinField(conn, p, 'signal', v, dir)
        });
      }

      const cls = 'pin-dot'
        + (isPending('connector', conn.id, p.id) ? ' pending' : '')
        + (p.isShell ? ' shell' : '')
        + (connected ? ' connected' : '');
      const dot = el('circle', {
        cx: pos.x, cy: pos.y, r: p.isShell ? 5.4 : 4.8, class: cls,
        'data-end': endKey({ kind: 'connector', refId: conn.id, pinId: p.id })
      }, g);
      registerKeyboardPort(dot, { kind: 'connector', refId: conn.id, pinId: p.id },
        [conn.refDes + '-' + p.num, p.signal].filter(Boolean).join(' · '));
      dot.addEventListener('mousedown', (e) => onPortClick(e, 'connector', conn.id, p.id));
      dot.addEventListener('mouseenter', () => setHoverNetByEnd({ kind: 'connector', refId: conn.id, pinId: p.id }));
      dot.addEventListener('mouseleave', () => clearNetHighlight());
      /* Pin numarası ve sinyal adı KULLANICI verisidir; yalnızca çerçeve
       * cümlesi çevrilir. */
      el('title', {}, dot).textContent = p.isShell
        ? T('ui.diag.tip.pin.shell')
        : (p.signal ? T('ui.diag.tip.pin.dotSignal', { num: p.num, sig: p.signal })
          : T('ui.diag.tip.pin.dot', { num: p.num }));

      /* Hedef etiketi pin numarasından BAĞIMSIZDIR: pin numaraları kapalıyken
       * de görünür. Yeri, satırın kutu içindeki boş orta bölgesidir — sol
       * kenardaki pinlerin yazısı sola, sağdakilerin sağa yaslı olduğu için
       * orta şerit boştur; hedef oraya yaslanınca pin numarası ve sinyal
       * metniyle çakışmaz. Üst/alt kenardaki pinlerde satır kutunun dışında
       * olduğundan etiket, sinyal satırının bir kademe ötesine yazılır. */
      const dest = destinationText(state, 'connector', conn.id, p.id);
      if (dest) {
        let dx, dy, danchor;
        if (pos.side === 'left') { dx = conn.x + L.width / 2 - 3; dy = pos.y - 2; danchor = 'end'; }
        else if (pos.side === 'right') { dx = conn.x + L.width / 2 + 3; dy = pos.y - 2; danchor = 'start'; }
        else if (pos.side === 'top') { dx = pos.x; dy = pos.y - 24; danchor = 'middle'; }
        else { dx = pos.x; dy = pos.y + 32; danchor = 'middle'; }
        const dt = el('text', { x: dx, y: dy, class: 'pin-dest', 'text-anchor': danchor }, g);
        dt.textContent = dest;
        dt.style.pointerEvents = 'none';
      }

      if (!showPins) return;

      let tx, ty1, ty2, anchor;
      if (pos.side === 'left') { tx = conn.x + 9; ty1 = pos.y - 2; ty2 = pos.y + 8; anchor = 'start'; }
      else if (pos.side === 'right') { tx = conn.x + L.width - 9; ty1 = pos.y - 2; ty2 = pos.y + 8; anchor = 'end'; }
      else if (pos.side === 'top') { tx = pos.x; ty1 = pos.y - 15; ty2 = pos.y - 6; anchor = 'middle'; }
      else { tx = pos.x; ty1 = pos.y + 14; ty2 = pos.y + 23; anchor = 'middle'; }

      const lab = el('text', { x: tx, y: ty1, class: 'pin-label' + (p.isShell ? ' shell' : ''), 'text-anchor': anchor }, g);
      lab.textContent = p.num;
      /* Pin NUMARASI ayrı bir alandır (sinyal adı değil), bu yüzden kendi
       * tıklama hedefidir: kullanıcı değiştirmek istediği yazının üstüne
       * tıklar. Yazı artık olay alıyor; seçimi bozmamak için mousedown
       * kutuyla aynı davranışa bağlanır. Gövde pini (shell) numarası
       * şemanındır, elle değiştirilmez. */
      if (p.isShell) {
        lab.style.pointerEvents = 'none';
      } else {
        lab.style.cursor = 'text';
        lab.addEventListener('mousedown', (e) => textFieldMouseDown(
          e, conn.id, 'num:' + conn.id + ':' + p.id,
          { connId: conn.id, field: 'num', pinId: p.id },
          (ev) => selectFromEvent(ev, 'connector', conn.id)));
        el('title', {}, lab).textContent = T('ui.diag.tip.hit.pinNum');
      }
      const sg = el('text', { x: tx, y: ty2, class: 'pin-signal', 'text-anchor': anchor }, g);
      sg.textContent = p.signal || '—';
      sg.style.pointerEvents = 'none';

      if (inlineIs(conn.id, 'num', p.id)) {
        const w = 46;
        drawInlineInput(g, {
          x: anchor === 'end' ? tx - w : (anchor === 'middle' ? tx - w / 2 : tx),
          y: ty1 - 11, w: w, h: 14
        }, {
          value: p.num,
          title: T('ui.diag.edit.pin'),
          commit: (v, dir) => commitPinField(conn, p, 'num', v, dir)
        });
      }
    });

    /* Kaplama: konektör arkasındaki buşon / backshell zaten rozet olarak
     * yazılıyor; kaplama anahtarı açıkken kutunun altına kalın bir kılıf
     * göstergesi çizilir (demetin konektöre girdiği yer). */
    if (getViewOption('showCoverings') && conn.accessories &&
      (conn.accessories.boot.type !== 'none' || conn.accessories.backshell.type !== 'none')) {
      el('rect', {
        x: conn.x + 4, y: conn.y + L.height + 2, width: L.width - 8, height: 5, rx: 2.5,
        class: 'conn-covering'
      }, g).style.pointerEvents = 'none';
    }

    /* Şerit uyarı rozetinden ÖNCE çizilir: ikisi de kutunun üstüne taşar ve
     * sağ üst köşede örtüşebilir; orada üstte kalması gereken uyarıdır. */
    if (sel) drawEditStrip(conn, L, g);

    if (warnMapThisFrame) drawWarnBadge(g, conn.x + L.width - 12, conn.y - 10, warnOf('connector', conn.id),
      { kind: 'connector', id: conn.id });
  }

  /* Bir pin satırının yerinde düzenleme / çift tık bandı.
   * Sol-sağ kenarda kutunun ilgili yarısı, üst-alt kenarda yazının çevresi. */
  function pinRowBox(conn, L, pos) {
    if (!pos) return null;
    const half = L.width / 2 - 10;
    if (pos.side === 'left') return { x: conn.x + 6, y: pos.y - ROW_H / 2 + 1, w: half, h: ROW_H - 2 };
    if (pos.side === 'right') return { x: conn.x + L.width / 2 + 4, y: pos.y - ROW_H / 2 + 1, w: half, h: ROW_H - 2 };
    if (pos.side === 'top') return { x: pos.x - 34, y: pos.y - 24, w: 68, h: 17 };
    return { x: pos.x - 34, y: pos.y + 8, w: 68, h: 17 };
  }

  /* Şema listelerinin KISA adı: parantezli İngilizce açıklama atılır.
   * Ad, ARAYÜZ dilinde core/schema.js'ten okunur (labelIn); İngilizce
   * karşılığı orada yoksa Türkçesine düşer — o kararın yeri şemadır. */
  function shortLabel(list, id) {
    const full = HSchema.labelIn ? HSchema.labelIn(list, id, uiLang()) : HSchema.labelOf(list, id);
    return String(full).split(' (')[0];
  }

  /* Şema listelerinin TAM adı, arayüz dilinde. */
  function fullLabel(list, id) {
    return HSchema.labelIn ? HSchema.labelIn(list, id, uiLang()) : HSchema.labelOf(list, id);
  }

  function drawTerminal(state, t) {
    const g = el('g', {
      class: 'term-group' + (isSearchHit('terminal', t.id) ? ' search-hit' : ''), 'data-id': t.id
    }, entsEl);
    const sel = isSelected('terminal', t.id);

    const box = el('rect', {
      x: t.x, y: t.y, width: TERM_W, height: TERM_H, rx: 5,
      class: 'term-box' + (sel ? ' selected' : '')
    }, g);
    box.addEventListener('mousedown', (e) => startDrag(e, 'terminal', t.id));
    el('title', {}, box).textContent = T('ui.diag.tip.term.box', { ref: t.refDes });

    /* Terminal sembolü kutunun içinde ölçeklenir */
    const symId = HSymbols.symbolForTerminal(t.type);
    const m = HSymbols.symbolMeta(symId);
    const sc = Math.min((TERM_W - 8) / Math.max(m.len, 1), (TERM_H - 10) / Math.max(m.h, 1), 0.82);
    const inner = el('g', {
      transform: 'translate(' + (t.x + TERM_W - 5) + ',' + (t.y + TERM_H / 2) + ') scale(' + sc + ')',
      class: 'term-symbol'
    }, g);
    inner.innerHTML = m.svg;
    inner.style.pointerEvents = 'none';

    const lab = el('text', { x: t.x + TERM_W / 2, y: t.y - 6, class: 'term-ref', 'text-anchor': 'middle' }, g);
    lab.textContent = t.refDes + idSuffix(t);
    lab.style.pointerEvents = 'none';

    const subBits = [t.signal || shortLabel(HSchema.TERMINAL_TYPES, t.type)].concat(partBits(t));
    const sub = el('text', { x: t.x + TERM_W / 2, y: t.y + TERM_H + 12, class: 'term-sub', 'text-anchor': 'middle' }, g);
    sub.textContent = subBits.join(' | ');
    sub.style.pointerEvents = 'none';

    /* Terminalin tek bağlantı noktası vardır; hedef, tip/parça satırının
     * altına ayrı bir satır olarak yazılır (kutu 44 px, yan yana sığmaz). */
    const tDest = destinationText(state, 'terminal', t.id, undefined);
    if (tDest) {
      const d = el('text', { x: t.x + TERM_W / 2, y: t.y + TERM_H + 22, class: 'pin-dest', 'text-anchor': 'middle' }, g);
      d.textContent = tDest;
      d.style.pointerEvents = 'none';
    }

    const connected = HSchema.wiresAtEntity(state, 'terminal', t.id).length > 0;
    const dot = el('circle', {
      cx: t.x, cy: t.y + TERM_H / 2, r: 5,
      class: 'pin-dot' + (isPending('terminal', t.id, undefined) ? ' pending' : '') + (connected ? ' connected' : ''),
      'data-end': endKey({ kind: 'terminal', refId: t.id })
    }, g);
    registerKeyboardPort(dot, { kind: 'terminal', refId: t.id }, t.refDes);
    dot.addEventListener('mousedown', (e) => onPortClick(e, 'terminal', t.id, undefined));
    dot.addEventListener('mouseenter', () => setHoverNetByEnd({ kind: 'terminal', refId: t.id }));
    dot.addEventListener('mouseleave', () => clearNetHighlight());
    el('title', {}, dot).textContent = fullLabel(HSchema.TERMINAL_TYPES, t.type);

    if (warnMapThisFrame) drawWarnBadge(g, t.x + TERM_W + 8, t.y + 4, warnOf('terminal', t.id),
      { kind: 'terminal', id: t.id });
  }

  /* İçi boş halka (annulus) yolu: even-odd dolgu ile yalnızca iki yarıçap
   * arasındaki şerit tıklanabilir olur, halkanın içi altındaki öğeye geçer. */
  function ringPath(cx, cy, ri, ro) {
    const arc = (r) => 'M ' + (cx - r) + ' ' + cy +
      ' a ' + r + ' ' + r + ' 0 1 0 ' + (r * 2) + ' 0' +
      ' a ' + r + ' ' + r + ' 0 1 0 ' + (-r * 2) + ' 0 Z ';
    return arc(ro) + arc(ri);
  }

  function drawNode(state, n) {
    const g = el('g', {
      class: 'node-group' + (isSearchHit('node', n.id) ? ' search-hit' : ''), 'data-id': n.id
    }, entsEl);
    const sel = isSelected('node', n.id);

    /* Gövde: taşımak için burayı tut */
    const box = el('circle', {
      cx: n.x, cy: n.y, r: NODE_R,
      class: 'node-box node-' + n.type + (sel ? ' selected' : '')
    }, g);
    box.addEventListener('mousedown', (e) => {
      if (pendingFrom) onPortClick(e, 'node', n.id);
      else startDrag(e, 'node', n.id);
    });
    el('title', {}, box).textContent =
      T('ui.diag.tip.node.box', { name: fullLabel(HSchema.NODE_TYPES, n.type) });

    const m = HSymbols.renderNode(n.type, n.x, n.y, 0.85);
    const inner = el('g', { class: 'node-symbol' }, g);
    inner.innerHTML = m.svg;
    inner.style.pointerEvents = 'none';

    const lab = el('text', { x: n.x, y: n.y - NODE_R - 6, class: 'node-ref', 'text-anchor': 'middle' }, g);
    lab.textContent = n.refDes + idSuffix(n);
    lab.style.pointerEvents = 'none';

    /* Parça / stok numarası, kaplama (ek noktasındaki makaron) ve hedef.
     * Demet noktasında genelde ikiden çok kablo birleşir; destinationText()
     * o durumda "→ N uç" özetine düşer, satır kısa kalır. */
    const nBits = partBits(n);
    if (getViewOption('showCoverings') && n.sleevePartNumber) nBits.push('⌇ ' + n.sleevePartNumber);
    const nDest = destinationText(state, 'node', n.id, undefined);
    if (nDest) nBits.push(nDest);
    if (nBits.length) {
      const nsub = el('text', { x: n.x, y: n.y + NODE_R + 14, class: 'node-sub', 'text-anchor': 'middle' }, g);
      nsub.textContent = nBits.join(' | ');
      nsub.style.pointerEvents = 'none';
    }

    if (warnMapThisFrame) drawWarnBadge(g, n.x + NODE_R + 10, n.y - NODE_R, warnOf('node', n.id),
      { kind: 'node', id: n.id });

    /* Görsel halka (bekleyen kablo göstergesi) — tıklamayı yakalamaz */
    const ring = el('circle', {
      cx: n.x, cy: n.y, r: NODE_R + 3,
      class: 'node-port' + (isPending('node', n.id, undefined) ? ' pending' : '')
    }, g);
    ring.style.pointerEvents = 'none';

    /* Kablo çekme alanı: yalnızca gövdenin dış kenarındaki halka. İçi boş
     * olduğu için gövdedeki sürükleme artık engellenmiyor. */
    const port = el('path', {
      d: ringPath(n.x, n.y, NODE_PORT_RI, NODE_PORT_RO),
      'fill-rule': 'evenodd',
      class: 'node-port-hit'
    }, g);
    port.setAttribute('style', 'fill: transparent; pointer-events: all; cursor: crosshair;');
    registerKeyboardPort(port, { kind: 'node', refId: n.id }, n.refDes);
    port.addEventListener('mousedown', (e) => onPortClick(e, 'node', n.id, undefined));
    port.addEventListener('mouseenter', () => setHoverNetByEnd({ kind: 'node', refId: n.id }));
    port.addEventListener('mouseleave', () => clearNetHighlight());
    el('title', {}, port).textContent =
      T('ui.diag.tip.node.port', { name: fullLabel(HSchema.NODE_TYPES, n.type) });
  }

  function drawComponent(state, c) {
    const g = el('g', {
      class: 'comp-group' + (isSearchHit('component', c.id) ? ' search-hit' : ''), 'data-id': c.id
    }, entsEl);
    const sel = isSelected('component', c.id);

    const box = el('rect', {
      x: c.x, y: c.y, width: COMP_W, height: COMP_H, rx: 5,
      class: 'comp-box' + (sel ? ' selected' : '')
    }, g);
    box.addEventListener('mousedown', (e) => startDrag(e, 'component', c.id));
    el('title', {}, box).textContent = T('ui.diag.tip.comp.box', { ref: c.refDes });

    const m = HSymbols.renderComponent(c.type, c.x + COMP_W / 2, c.y + COMP_H / 2, 1);
    const inner = el('g', { class: 'comp-symbol' }, g);
    inner.innerHTML = m.svg;
    inner.style.pointerEvents = 'none';

    const lab = el('text', { x: c.x + COMP_W / 2, y: c.y - 6, class: 'comp-ref', 'text-anchor': 'middle' }, g);
    lab.textContent = c.refDes + (c.value ? ' · ' + c.value : '') + idSuffix(c);
    lab.style.pointerEvents = 'none';

    const cBits = partBits(c);
    if (cBits.length) {
      const csub = el('text', { x: c.x + COMP_W / 2, y: c.y + COMP_H + 12, class: 'comp-sub', 'text-anchor': 'middle' }, g);
      csub.textContent = cBits.join(' | ');
      csub.style.pointerEvents = 'none';
    }

    const showPins = getViewOption('showPinNumbers');

    c.pins.forEach((p) => {
      const pos = componentPinPos(c, p.id);
      const connected = HSchema.wiresAtPin(state, 'component', c.id, p.id).length > 0;
      const dot = el('circle', {
        cx: pos.x, cy: pos.y, r: 4.6,
        class: 'pin-dot' + (isPending('component', c.id, p.id) ? ' pending' : '') + (connected ? ' connected' : ''),
        'data-end': endKey({ kind: 'component', refId: c.id, pinId: p.id })
      }, g);
      registerKeyboardPort(dot, { kind: 'component', refId: c.id, pinId: p.id }, c.refDes + '-' + p.num);
      dot.addEventListener('mousedown', (e) => onPortClick(e, 'component', c.id, p.id));
      dot.addEventListener('mouseenter', () => setHoverNetByEnd({ kind: 'component', refId: c.id, pinId: p.id }));
      dot.addEventListener('mouseleave', () => clearNetHighlight());
      el('title', {}, dot).textContent = c.refDes + '-' + p.num;

      /* Eleman kutusu 76 px; pin numarası içeride, hedef ise DIŞARIDA yazılır.
       * Böylece ikisi aynı satırda olsa bile üst üste binmez. */
      const cDest = destinationText(state, 'component', c.id, p.id);
      if (cDest) {
        const dt = el('text', {
          x: pos.side === 'left' ? pos.x - 7 : pos.x + 7, y: pos.y + 3,
          class: 'pin-dest', 'text-anchor': pos.side === 'left' ? 'end' : 'start'
        }, g);
        dt.textContent = cDest;
        dt.style.pointerEvents = 'none';
      }

      if (!showPins) return;
      const t = el('text', {
        x: pos.side === 'left' ? pos.x + 7 : pos.x - 7, y: pos.y - 5,
        class: 'comp-pin-label', 'text-anchor': pos.side === 'left' ? 'start' : 'end'
      }, g);
      t.textContent = p.num;
      t.style.pointerEvents = 'none';
    });

    if (warnMapThisFrame) drawWarnBadge(g, c.x + COMP_W + 8, c.y + 4, warnOf('component', c.id),
      { kind: 'component', id: c.id });
  }

  /* ---- Kablolar ---- */

  /* ================= Bükümlü grup örgüsü =================
   *
   * SEÇİLEN GÖSTERİM: (a) — grubun üyeleri ORTAK bir güzergâhta örgü olarak
   * çizilir. Gerekçe:
   *   · Büküm, tek kablonun değil KABLOLAR ARASI ilişkinin özelliğidir
   *     (v2.7.0 veri modeli). Tek bir kablonun üstüne desen bindirmek
   *     (seçenek b) ilişkiyi göstermez; iki ayrı kabloya aynı deseni
   *     bindirmek ise "iki ayrı bükümlü kablo" gibi okunur.
   *   · Gerçek teknik çizimde bükümlü çift, birbirinin etrafına sarılan iki
   *     iletken olarak çizilir. Bunun için iki iletkenin AYNI güzergâhı
   *     paylaşması ve karşıt fazda salınması gerekir.
   *
   * NASIL: Her üye kendi pininden çıkar, uçlardaki kısa bir geçiş payında
   * (TWIST_MERGE) grubun ortalama güzergâhına karışır, ortak bölümde
   * 2π·i/n faz farkıyla salınır, sonra kendi pinine geri ayrılır. Böylece:
   *   · üyeler kendi uçlarına bağlı kalır (elektriksel doğruluk korunur),
   *   · orta bölümde gerçek bir örgü görünür, kesişme noktaları belirgindir,
   *   · her kablo kendi rengini taşır — hangi damarın hangisi olduğu okunur.
   *
   * Grubu olmayan eski `wire.twisted` kabloları kendi yolları üzerinde tek
   * başına salınır; eksik eşi soluk bir hayalet iplikle gösterilir.
   */
  const TWIST_AMP = 6;          /* örgü genliği (piksel) */
  const TWIST_PERIOD = 30;      /* bir tam sarım için gereken yol uzunluğu */
  const TWIST_MERGE = 0.24;     /* uçlarda ortak güzergâha karışma payı (0–0.5) */

  function endKeyOf(e) { return e && e.kind ? (e.kind + ':' + e.refId) : 'yok'; }

  /* Kablonun ait olduğu ilk BÜKÜMLÜ grup (yoksa null) */
  function twistGroupOf(state, w) {
    if (!w || !w.id || !HSchema.groupsOfWire) return null;
    const gs = HSchema.groupsOfWire(state, w.id).filter((g) => HSchema.isTwistedGroupType(g.type));
    return gs.length ? gs[0] : null;
  }

  /* Grubun gerçekten var olan üyeleri (silinmiş kimlikler elenir) */
  function twistMembers(state, group) {
    if (!group || !Array.isArray(group.wireIds)) return [];
    return group.wireIds.map((id) => HSchema.findWire(state, id)).filter((x) => !!x);
  }

  /* Üye ters yöne mi bakıyor? (referansın endA'sı bu kablonun endB'si mi) */
  function isFlipped(w, refW) {
    if (!refW || refW === w) return false;
    const ra = endKeyOf(refW.endA);
    return endKeyOf(w.endA) !== ra && endKeyOf(w.endB) === ra;
  }

  /* Üyenin YOLUNU referans üyeyle AYNI yöne çevirir; aksi halde bir üye baştan
     sona, diğeri sondan başa salınır ve örgü ters faza düşer. */
  function orientedRoute(state, w, refW) {
    const pts = wireRoute(state, w).pts;
    return isFlipped(w, refW) ? pts.slice().reverse() : pts;
  }

  /* Grubun ORTAK GÜZERGÂHI — averageCurve'ün ortogonal karşılığı.
   *
   * Nokta dizilerini nokta nokta ortalamak İŞLEMEZ: iki üyenin köşe sayısı
   * farklı olabilir ve ortalama, hiçbir eksene paralel olmayan kırık bir yol
   * verirdi. Bunun yerine ortalama UÇLARDAN yeni bir ortogonal yol kurulur:
   * grup tek bir demet gibi gider, üyeler ona mergeEase ile karışır. Şerit
   * kayması UYGULANMAZ — bu, demetin ORTA EKSENİDİR. */
  function averageRoute(state, members, ref) {
    const ends = members.map((m) => {
      const e = routeEnds(state, m);
      return isFlipped(m, ref)
        ? { a: e.b, b: e.a, na: e.nb, nb: e.na, a2: e.b2, b2: e.a2, wps: [] }
        : { a: e.a, b: e.b, na: e.na, nb: e.nb, a2: e.a2, b2: e.b2, wps: [] };
    });
    const mid = (pick) => ({
      x: ends.reduce((s, e) => s + pick(e).x, 0) / ends.length,
      y: ends.reduce((s, e) => s + pick(e).y, 0) / ends.length
    });
    const e0 = {
      a: mid((e) => e.a), b: mid((e) => e.b),
      na: ends[0].na, nb: ends[0].nb,
      a2: mid((e) => e.a2), b2: mid((e) => e.b2),
      wps: []
    };
    return buildRoutePoints(e0, channelOf(e0), null);
  }

  /* Uçlarda 0, ortada 1 olan yumuşak geçiş (smoothstep) */
  function mergeEase(t, f) {
    let s = 1;
    if (t < f) s = t / f;
    else if (t > 1 - f) s = (1 - t) / f;
    if (s < 0) s = 0;
    return s * s * (3 - 2 * s);
  }

  /* Kendi eğrisinden ortak güzergâha karışan, üzerinde sinüs örgüsü taşıyan
     yolu üretir. Dönen: { d, pts } — pts etiket konumlandırmada kullanılır. */
  function braidPath(mine, route, phase, ampScale) {
    /* mine / route artık NOKTA DİZİSİDİR (eskiden bezier denetim noktalarıydı).
       Örnekleme yay uzunluğu üzerinden yapılır; iki yolun köşe sayısı farklı
       olsa bile t=0.5 ikisinde de yolun tam ortasıdır. */
    const sm = polySampler(mine);
    const sr = polySampler(route);
    const sample = (n) => {
      const arr = [];
      for (let i = 0; i <= n; i++) {
        const t = i / n;
        const s = mergeEase(t, TWIST_MERGE);
        const m = sm(t);
        const r = sr(t);
        arr.push({ x: m.x + (r.x - m.x) * s, y: m.y + (r.y - m.y) * s, s: s, t: t });
      }
      return arr;
    };

    let base = sample(64);
    let len = 0;
    for (let i = 1; i < base.length; i++) {
      len += Math.hypot(base[i].x - base[i - 1].x, base[i].y - base[i - 1].y);
    }
    if (!isFinite(len) || len <= 0) return null;

    const turns = Math.max(2, Math.round(len / TWIST_PERIOD));
    const n = Math.max(96, Math.min(420, turns * 16));
    base = sample(n);

    const amp = TWIST_AMP * (ampScale == null ? 1 : ampScale);
    const pts = [];
    let d = '';
    for (let i = 0; i <= n; i++) {
      const p = base[i];
      const q0 = base[Math.max(0, i - 1)], q1 = base[Math.min(n, i + 1)];
      const dx = q1.x - q0.x, dy = q1.y - q0.y;
      const L = Math.hypot(dx, dy) || 1;
      const off = amp * p.s * Math.sin(2 * Math.PI * turns * p.t + phase);
      const x = p.x + (-dy / L) * off;
      const y = p.y + (dx / L) * off;
      if (!isFinite(x) || !isFinite(y)) return null;
      pts.push({ x: x, y: y });
      d += (i ? ' L ' : 'M ') + x.toFixed(2) + ' ' + y.toFixed(2);
    }
    return { d: d, pts: pts };
  }

  function wireStyle(state, w, idx) {
    const color = HSchema.wireColor(state, w);
    const hex = color.base ? HColors.hexOf(color.base) : null;
    const stripe = HColors.stripeHexOf(color);
    return { hex, stripe, color };
  }

  function clearWireCreationEffect() {
    const effect = wireCreationEffect;
    if (!effect) return;
    wireCreationEffect = null;
    clearTimeout(effect.timer);
    effect.preference?.removeEventListener?.('change', effect.onMotionChange);
    if (effect.path?.parentNode === wireEffectsEl) wireEffectsEl.removeChild(effect.path);
  }

  /* Create an effect only for a user-created wire. Render only supplies its
   * current path, so a selection or drag cannot restart the animation. */
  function markNewWire(state, wire) {
    clearWireCreationEffect();
    const preference = window.HMotion?.preference || window.matchMedia?.('(prefers-reduced-motion: reduce)');
    if (preference?.matches) return;
    const effect = { state, wire, preference, path: null, timer: null };
    wireCreationEffect = effect;
    effect.finish = () => {
      if (wireCreationEffect === effect) clearWireCreationEffect();
    };
    effect.onMotionChange = event => {
      if (event.matches) effect.finish();
    };
    preference?.addEventListener?.('change', effect.onMotionChange);
    // A hidden canvas may not report the end of its CSS animation.
    effect.timer = setTimeout(effect.finish, 450);
  }

  function updateWireCreationPath(wire, d) {
    const effect = wireCreationEffect;
    if (!effect || effect.wire !== wire) return;
    if (effect.path) {
      effect.path.setAttribute('d', d);
      return;
    }
    effect.path = el('path', {
      d, class: 'wire-creation-trace', pathLength: 1, 'vector-effect': 'non-scaling-stroke'
    }, wireEffectsEl);
    effect.path.addEventListener('animationend', effect.finish, { once: true });
    effect.path.addEventListener('animationcancel', effect.finish, { once: true });
  }

  function drawWire(state, w, index, plan) {
    const rt = wireRoute(state, w);
    const pts = rt.pts;
    let d = routePathD(pts, ROUTE_CORNER_R);

    /* --- Büküm: yol örgüye çevrilir (bkz. yukarıdaki tasarım notu) --- */
    const grp = twistGroupOf(state, w);
    let braid = null, ghost = null, badge = null;
    if (grp) {
      const members = twistMembers(state, grp);
      const ref = members[0] || w;
      const idx = Math.max(0, members.indexOf(w));
      const n = Math.max(2, members.length);
      const route = averageRoute(state, members, ref);
      braid = braidPath(orientedRoute(state, w, ref), route, (2 * Math.PI * idx) / n, 1);
      /* Grup etiketi yalnızca bir kez — ilk üyenin çiziminde */
      if (braid && members[0] === w) {
        const bp = polySampler(route)(0.17);
        badge = { x: bp.x, y: bp.y, text: grp.refDes || 'TP' };
      }
    } else if (w.twisted) {
      /* Eski proje: grubu olmayan bükümlü kablo. Kendi yolunda salınır,
         eksik eşi soluk bir hayalet iplikle gösterilir. */
      braid = braidPath(pts, pts, 0, 0.8);
      ghost = braidPath(pts, pts, Math.PI, 0.8);
    }
    if (braid) d = braid.d;
    updateWireCreationPath(w, d);

    const g = el('g', {
      class: 'wire-group' + (isSearchHit('wire', w.id) ? ' search-hit' : ''), 'data-id': w.id
    }, wiresEl);
    const st = wireStyle(state, w, index);
    const sel = isSelected('wire', w.id);
    const undefinedRoute = getViewOption('dashUndefinedRoutes') && HSchema.effectiveWireLength(state, w) === null;

    /* Tıklama alanı (görünmez kalın hat) */
    const hit = el('path', { d: d, class: 'wire-hit' }, g);
    hit.addEventListener('mousedown', (e) => {
      if (e.button !== 0) return;
      e.stopPropagation();
      selectFromEvent(e, 'wire', w.id);
    });
    /* Net vurgusu: yalnızca anahtar açıkken çalışır, yeniden çizim yapmaz. */
    hit.addEventListener('mouseenter', () => setHoverNetByWire(w.id));
    hit.addEventListener('mouseleave', () => clearNetHighlight());

    const dimTxt = wireDimText(state, w);
    /* computeWireLabel ve ölçü satırı KULLANICI/HESAP verisidir. */
    el('title', {}, hit).textContent = HSchema.computeWireLabel(state, w)
      + (dimTxt ? ' — ' + dimTxt : '')
      + (undefinedRoute ? ' — ' + T('ui.diag.tip.wire.undef') : '')
      + ' — ' + T('ui.diag.tip.wire.ctrl');

    /* Kaplama (kılıf / örgü / makaron / ortak ekran): hattın etrafında
     * kalın, saydam bir dış çizgi. Gövdenin ALTINA çizilir. */
    const covering = getViewOption('showCoverings') ? coveringOf(state, w) : null;
    if (covering) {
      el('path', { d: d, class: 'wire-covering' }, g).style.pointerEvents = 'none';
    }

    /* Eksik eşin hayalet ipliği (yalnızca grubu olmayan eski kablolarda) */
    if (ghost) {
      el('path', { d: ghost.d, class: 'wire-twist-ghost' }, g).style.pointerEvents = 'none';
    }

    /* Gerçek tel rengi korunur. İnce dış çizgi zeminden ayrılmasını sağlar. */
    const lineVariant = (braid ? ' twisted' : '') + (sel ? ' selected' : '') +
      (undefinedRoute ? ' route-undefined' : '');
    if (st.hex) el('path', { d, class: 'wire-contrast' + lineVariant, 'aria-hidden': 'true' }, g);
    const body = el('path', {
      d,
      class: 'wire-line' + lineVariant + (w.shielded ? ' shielded' : '')
    }, g);
    if (st.hex) body.setAttribute('stroke', st.hex);
    body.style.pointerEvents = 'none';

    /* Şerit (tracer) */
    if (st.stripe) {
      const sp = el('path', { d: d, class: 'wire-stripe' }, g);
      sp.setAttribute('stroke', st.stripe);
      sp.style.pointerEvents = 'none';
    }

    /* Ekran göstergesi: kesikli dış hat */
    if (w.shielded) {
      const sh = el('path', { d: d, class: 'wire-shield-outline' }, g);
      sh.style.pointerEvents = 'none';
    }

    /* Etiket — konumu planWireLabels tarafından çakışmasız seçilir (bkz. o
       bölümdeki tasarım notu). Plan yoksa (eski çağrı yolu) eğrinin ortası. */
    const label = HSchema.computeWireLabel(state, w);
    const showName = getViewOption('showWireNames');
    const p = plan || (function () {
      const m = polySampler(pts)(0.5);
      const dimOn = getViewOption('showLengths') && !!dimTxt;
      return {
        x: m.x, y: m.y, withName: showName, withDim: dimOn,
        boxW: showName ? labelBoxW(label) : (dimOn ? labelBoxW(dimTxt) : 0)
      };
    })();
    const mid = { x: p.x, y: p.y };
    const boxW = p.boxW;
    /* Plan alanı yoksa (dışarıdan gelen eski plan nesnesi) ad çizilir. */
    const withName = p.withName !== false;
    const withDim = !!p.withDim && !!dimTxt;
    const hasBox = withName || withDim;

    /* Etiket çakışma yüzünden hattan uzaklaştıysa ince bir bağlantı çizgisiyle
     * kendi kablosuna bağlanır; yoksa hangi etiketin hangi kabloya ait olduğu
     * kalabalıkta okunmaz. Kutu hiç çizilmiyorsa kılavuz çizgisi de çizilmez:
     * hiçbir şeye gitmeyen çizgi kırık çizim gibi durur. */
    if (p.dy && hasBox) {
      const anchorY = mid.y - p.dy;
      const boxEdge = p.dy > 0 ? (mid.y - 17) : (mid.y + (withName && withDim ? 16 : -3));
      el('path', {
        d: 'M ' + mid.x + ' ' + anchorY + ' L ' + mid.x + ' ' + boxEdge,
        class: 'wire-label-leader'
      }, g).style.pointerEvents = 'none';
    }

    /* Ad kutusu. Ad kapalı ama ölçü açıksa kutu KALIR ve içine ölçü satırı
     * yazılır (aşağıda): ölçü, adın bıraktığı yere yükselir. Böylece iki
     * anahtar birbirinden bağımsız çalışır ve "adsız ama ölçülü" kablo, hattın
     * üstünde boşlukta yüzen bir yazı olmaz. İkisi de kapalıysa kutu yok. */
    if (hasBox) {
      el('rect', { x: mid.x - boxW / 2, y: mid.y - 17, width: boxW, height: 14, rx: 3, class: 'wire-label-bg' }, g)
        .style.pointerEvents = 'none';
    }
    if (withName) {
      const lt = el('text', {
        x: mid.x, y: mid.y - 6.5, 'text-anchor': 'middle',
        class: 'wire-label' + (isSearchHit('wire', w.id) ? ' search-hit-text' : '')
      }, g);
      lt.textContent = label;
      lt.style.pointerEvents = 'none';
    }

    /* Ölçü satırı: uzunluk | AWG | renk. Kalabalıkta plan bu satırı kapatır;
       bilgi kaybolmaz, hattın ipucunda (<title>) durur. */
    if (withDim) {
      const dim = el('text', {
        x: mid.x, y: withName ? (mid.y + 13) : (mid.y - 6.5),
        class: 'wire-dim-text' + (withName ? '' : ' wire-dim-solo'), 'text-anchor': 'middle'
      }, g);
      dim.textContent = dimTxt;
      dim.style.pointerEvents = 'none';
    }

    /* Kaplama etiketi */
    if (covering) {
      const cvt = el('text', {
        x: mid.x, y: mid.y - 21, class: 'wire-covering-text', 'text-anchor': 'middle'
      }, g);
      cvt.textContent = '⌇ ' + covering;
      cvt.style.pointerEvents = 'none';
    }

    /* Balon numarası — kablonun proje içindeki SIRASI. Aynı sayı wiring
     * diagram balonunda ve PDF Bağlantı Listesi'nin "#" sütununda da yazar;
     * üç yaprağı birbirine bağlayan atıf budur. Anahtarla kapatılabilir. */
    if (getViewOption('showWireNumbers')) {
      const bx = mid.x + boxW / 2 + 13;
      const by = mid.y - 10;
      el('circle', { cx: bx, cy: by, r: 8.5, class: 'balloon-circle' }, g).style.pointerEvents = 'none';
      const bt = el('text', { x: bx, y: by + 3.4, class: 'balloon-text', 'text-anchor': 'middle' }, g);
      bt.textContent = index + 1;
      bt.style.pointerEvents = 'none';
    }

    /* Uyarı rozeti (DRC) */
    if (warnMapThisFrame) drawWarnBadge(g, mid.x - boxW / 2 - 12, mid.y - 10, warnOf('wire', w.id),
      { kind: 'wire', id: w.id });

    /* İç kimlik */
    if (getViewOption('showComponentIds')) {
      const idt = el('text', { x: mid.x, y: mid.y + 25, class: 'entity-id-text', 'text-anchor': 'middle' }, g);
      idt.textContent = w.id;
      idt.style.pointerEvents = 'none';
    }

    /* Grup rozeti (TP1 / TT1 …) — örgünün başında, hattın üstünde */
    if (badge) {
      const gw = Math.max(24, badge.text.length * 5.8 + 10);
      el('rect', {
        x: badge.x - gw / 2, y: badge.y - 21, width: gw, height: 13, rx: 6.5,
        class: 'wire-twist-badge-bg'
      }, g).style.pointerEvents = 'none';
      const gt = el('text', {
        x: badge.x, y: badge.y - 11.5, class: 'wire-twist-badge', 'text-anchor': 'middle'
      }, g);
      gt.textContent = badge.text;
      gt.style.pointerEvents = 'none';
    }

    /* Güzergâh tutamakları — YALNIZCA seçili kabloda. Her kabloda çizilseydi
     * 200 kablolu projede kanvas noktalarla dolar, üstelik her karede
     * yüzlerce fazladan düğüm kurulurdu. */
    if (sel) drawRouteHandles(state, w, pts, g);
  }

  /* ---- Elle güzergâh düzenleme tutamakları ----
   *
   * İki tür tutamak var ve ikisi de STANDART kalıptır (draw.io / Figma):
   *   · dolu kare  -> var olan ara nokta. Sürükle: taşır. Çift tık: siler.
   *   · içi boş yuvarlak -> her parçanın ortasındaki "hayalet". Sürükle:
   *     oraya YENİ bir ara nokta ekler ve onu sürüklemeye başlar.
   *
   * Hayaletin hangi SIRAYA ekleneceği, o parçadan ÖNCE kaç işaretli nokta
   * geçtiğinden bulunur (bkz. simplifyRoute'un işaretli nokta koruması). */
  const HANDLE_MIN_SEG = 26;   /* bu boydan kısa parçaya hayalet konmaz */

  function drawRouteHandles(state, w, pts, g) {
    const wps = waypointsOf(w);
    /* Hayaletler: parça ortaları */
    let before = 0;
    for (let i = 1; i < pts.length; i++) {
      const p0 = pts[i - 1], p1 = pts[i];
      if (p0.wp != null) before = p0.wp + 1;
      const len = Math.hypot(p1.x - p0.x, p1.y - p0.y);
      if (len < HANDLE_MIN_SEG) continue;
      const mx = (p0.x + p1.x) / 2, my = (p0.y + p1.y) / 2;
      const at = before;
      const dot = el('circle', { cx: mx, cy: my, r: 4.2, class: 'wire-wp-add' }, g);
      el('title', {}, dot).textContent = T('ui.diag.tip.wp.add');
      dot.addEventListener('mousedown', (e) => startWaypointDrag(e, w.id, at, 'add', { x: mx, y: my }));
    }
    /* Var olan ara noktalar */
    wps.forEach((p, i) => {
      const h = el('rect', {
        x: p.x - 4.5, y: p.y - 4.5, width: 9, height: 9, rx: 1.5, class: 'wire-wp'
      }, g);
      el('title', {}, h).textContent = T('ui.diag.tip.wp.move', { n: i + 1 });
      h.addEventListener('mousedown', (e) => startWaypointDrag(e, w.id, i, 'move', null));
      h.addEventListener('dblclick', (e) => {
        e.preventDefault();
        e.stopPropagation();
        removeWaypoint(w.id, i);
      });
    });
  }

  /* Ara nokta sürükleme. Tek onChange ile biter -> TEK Ctrl+Z.
   *   mode 'add'  : `at` sırasına yeni nokta koyar (fare hiç kıpırdamasa da
   *                 kalır — kullanıcı hayalete bilerek bastı).
   *   mode 'move' : var olan noktayı taşır; eşik aşılmazsa hiçbir şey olmaz. */
  let wpDrag = null;

  function startWaypointDrag(evt, wireId, at, mode, seed) {
    if (evt.button !== 0) return;
    evt.preventDefault();
    evt.stopPropagation();
    const state = getState();
    const w = HSchema.findWire(state, wireId);
    if (!w) return;
    const list = waypointsOf(w);
    if (mode === 'add') {
      const p = seed || { x: 0, y: 0 };
      list.splice(Math.max(0, Math.min(list.length, at)), 0, { x: snapVal(p.x), y: snapVal(p.y) });
      HSchema.setWireWaypoints(w, list);
    } else if (!list[at]) {
      return;
    }
    wpDrag = {
      wireId: wireId, at: at, mode: mode,
      sx: evt.clientX, sy: evt.clientY, moved: false, active: false
    };
    invalidateRoutes();
    renderSvg();
    document.addEventListener('mousemove', onWaypointMove);
    document.addEventListener('mouseup', onWaypointEnd);
  }

  function onWaypointMove(evt) {
    if (!wpDrag) return;
    if (!wpDrag.active) {
      if (Math.hypot(evt.clientX - wpDrag.sx, evt.clientY - wpDrag.sy) < DRAG_THRESHOLD) return;
      wpDrag.active = true;
    }
    const state = getState();
    const w = HSchema.findWire(state, wpDrag.wireId);
    if (!w) return;
    const list = waypointsOf(w);
    if (!list[wpDrag.at]) return;
    const pt = toWorld(evt);
    list[wpDrag.at] = { x: snapVal(clampWorld(pt.x)), y: snapVal(clampWorld(pt.y)) };
    if (HSchema.setWireWaypoints(w, list)) wpDrag.moved = true;
    invalidateRoutes();
    renderSvg();
  }

  function onWaypointEnd() {
    const d = wpDrag;
    wpDrag = null;
    document.removeEventListener('mousemove', onWaypointMove);
    document.removeEventListener('mouseup', onWaypointEnd);
    if (!d) return;
    if (d.mode === 'add') {
      onChange('kablo-ara-nokta-ekle');
      setStatusText(T('ui.diag.status.wpAdded'));
      return;
    }
    if (d.moved) onChange('kablo-ara-nokta-tasi');
  }

  /* Verilen dünya noktasına ara nokta koyar. Sıra, noktanın EN YAKIN OLDUĞU
   * parçadan bulunur: menüden eklenen nokta, hattın hangi bölümüne tıklandıysa
   * oraya girmeli — sona eklenseydi hat, tıklanan yerden çok uzakta bükülürdü. */
  function addWaypointAt(wireId, at) {
    const state = getState();
    const w = HSchema.findWire(state, wireId);
    if (!w) return false;
    const pts = wireRoute(state, w).pts;
    let bestD = Infinity, bestIdx = waypointsOf(w).length, before = 0;
    for (let i = 1; i < pts.length; i++) {
      if (pts[i - 1].wp != null) before = pts[i - 1].wp + 1;
      const d = segDist(pts[i - 1], pts[i], at);
      if (d < bestD) { bestD = d; bestIdx = before; }
    }
    const list = waypointsOf(w);
    list.splice(Math.max(0, Math.min(list.length, bestIdx)), 0,
      { x: snapVal(clampWorld(at.x)), y: snapVal(clampWorld(at.y)) });
    HSchema.setWireWaypoints(w, list);
    invalidateRoutes();
    onChange('kablo-ara-nokta-ekle');
    setSelection({ type: 'wire', id: wireId });
    return true;
  }

  /* Bir noktanın doğru PARÇASINA (sonsuz doğruya değil) uzaklığı */
  function segDist(p0, p1, q) {
    const dx = p1.x - p0.x, dy = p1.y - p0.y;
    const l2 = dx * dx + dy * dy;
    if (l2 < 1e-9) return Math.hypot(q.x - p0.x, q.y - p0.y);
    let t = ((q.x - p0.x) * dx + (q.y - p0.y) * dy) / l2;
    t = Math.max(0, Math.min(1, t));
    return Math.hypot(q.x - (p0.x + dx * t), q.y - (p0.y + dy * t));
  }

  function removeWaypoint(wireId, at) {
    const state = getState();
    const w = HSchema.findWire(state, wireId);
    if (!w) return false;
    const list = waypointsOf(w);
    if (!list[at]) return false;
    list.splice(at, 1);
    HSchema.setWireWaypoints(w, list);
    invalidateRoutes();
    onChange('kablo-ara-nokta-sil');
    return true;
  }

  /* Güzergâhı otomatik hâline döndürür (tüm ara noktalar silinir). */
  function resetWireRoute(wireIds) {
    const state = getState();
    let n = 0;
    (wireIds || []).forEach((id) => {
      const w = HSchema.findWire(state, id);
      if (w && HSchema.clearWireWaypoints(w)) n++;
    });
    if (!n) return 0;
    invalidateRoutes();
    onChange('kablo-guzergah-sifirla');
    return n;
  }

  /* ================= Netler (elektriksel ağlar) =================
   *
   * Bir net, birbirine elektriksel olarak bağlı kabloların kümesidir. İki kablo
   * aynı nete girer eğer:
   *   · aynı uç noktasını paylaşıyorlarsa (aynı konektör pini, aynı ek noktası,
   *     aynı terminal) — ek (splice) ve demet noktaları pin taşımadığı için
   *     oraya bağlanan her kablo kendiliğinden aynı uç anahtarını alır;
   *   · ya da uçlarındaki SİNYAL ADI birebir aynıysa (ör. iki ayrı segmentte
   *     giden "28V_PWR"). Kullanıcı "aynı sinyal adı" beklediği için bu ikinci
   *     kural bilinçli olarak eklendi; ad boşsa birleştirme yapılmaz.
   */

  function endKey(e) {
    return e ? (e.kind + ':' + e.refId + ':' + (e.pinId || '')) : '';
  }

  /* Uçtaki sinyal adı (yoksa boş) */
  function endSignal(state, e) {
    if (!e || !e.kind) return '';
    const obj = HSchema.findEntity(state, e.kind, e.refId);
    if (!obj) return '';
    if (e.kind === 'terminal') return obj.signal || '';
    if (!e.pinId || !Array.isArray(obj.pins)) return '';
    const p = obj.pins.find((x) => x.id === e.pinId);
    return (p && p.signal) || '';
  }

  /* Basit birleşim-bulma (union-find) */
  function makeUf() {
    const parent = {};
    function find(a) {
      if (parent[a] == null) { parent[a] = a; return a; }
      while (parent[a] !== a) { parent[a] = parent[parent[a]]; a = parent[a]; }
      return a;
    }
    function union(a, b) {
      const ra = find(a), rb = find(b);
      if (ra !== rb) parent[ra] = rb;
    }
    return { find: find, union: union };
  }

  /* Tüm netleri kurar: { byWire: {wireId -> netId}, nets: {netId -> {wires:Set, ends:Set}} } */
  function buildNets(state) {
    const uf = makeUf();
    const wires = (state && state.wires) || [];
    wires.forEach((w) => {
      const ka = endKey(w.endA), kb = endKey(w.endB);
      uf.union('w:' + w.id, ka);
      uf.union('w:' + w.id, kb);
      const sa = endSignal(state, w.endA);
      const sb = endSignal(state, w.endB);
      if (sa) uf.union(ka, 'sig:' + sa);
      if (sb) uf.union(kb, 'sig:' + sb);
    });

    const nets = {};
    wires.forEach((w) => {
      const root = uf.find('w:' + w.id);
      const net = nets[root] || (nets[root] = { id: root, wires: new Set(), ends: new Set(), ents: new Set() });
      net.wires.add(w.id);
      /* `ends` UÇ anahtarlarını (pin ayrıntısıyla), `ents` ise VARLIK
       * anahtarlarını tutar. İkisi ayrı durur çünkü vurgu iki ayrı soru sorar:
       * "bu pin noktası nette mi?" ve "bu kutu nete hiç dokunuyor mu?". */
      [w.endA, w.endB].forEach((e) => {
        net.ends.add(endKey(e));
        if (e && e.kind && e.refId) net.ents.add(e.kind + ':' + e.refId);
      });
    });

    const byWire = {};
    Object.keys(nets).forEach((k) => {
      nets[k].wires.forEach((id) => { byWire[id] = k; });
    });
    return { byWire: byWire, nets: nets, find: uf.find };
  }

  let netCache = null;      /* renderSvg başına bir kez kurulur */

  function netsOf(state) {
    if (!netCache) netCache = buildNets(state);
    return netCache;
  }

  /* Vurgulanan net: fare her zaman önceliklidir, fare bir yerde değilse seçim
   * devam eder. İkisi de yoksa vurgu kapalıdır. */
  function activeNet() {
    return hoverNet || pinnedNet;
  }

  /* Birden çok neti TEK bir vurgu kümesinde toplar (bkz. selectionNet:
   * konektör seçimi onlarca nete dokunur). Dönen nesne tek net ile aynı
   * biçimdedir; böylece applyNetHighlight'ta "tek net / çok net" diye ikinci
   * bir kod yolu açılmaz — iki yollu vurgu er geç ayrışırdı. */
  function mergeNets(list) {
    const nets = (list || []).filter(Boolean);
    if (!nets.length) return null;
    if (nets.length === 1) return nets[0];
    const out = {
      /* Kimlik, üyelerin kimliklerinden türetilir: fare/seçim aynı kümeye
       * yeniden gelince "değişmedi" kısa devresi çalışsın. */
      id: nets.map((n) => n.id).sort().join('+'),
      wires: new Set(), ends: new Set(), ents: new Set()
    };
    nets.forEach((n) => {
      n.wires.forEach((v) => out.wires.add(v));
      n.ends.forEach((v) => out.ends.add(v));
      if (n.ents) n.ents.forEach((v) => out.ents.add(v));
    });
    return out;
  }

  /* Vurgu sırasında soluklaştırılacak varlık grupları: sınıf -> varlık türü. */
  const ENT_GROUP_KIND = [
    ['conn-group', 'connector'],
    ['term-group', 'terminal'],
    ['node-group', 'node'],
    ['comp-group', 'component']
  ];

  /* Vurguyu DOM sınıflarıyla uygular; yeniden çizim yapmaz (fare hareketinde
   * her karede tam render pahalıdır). */
  function applyNetHighlight() {
    if (!svg) return;
    const net = activeNet();
    /* Vurgu, kablo kümesi BOŞ olsa da açılabilir: konektör seçiminde odak
     * yalnızca kutunun kendisidir (aşağıdaki "yalnız kutu" kararı), o durumda
     * net.wires boş ama net.ents tek elemanlıdır. Kapı yalnız wires'a bakarsa
     * o kip hiç açılmaz. */
    const on = !!(net && ((net.wires && net.wires.size) || (net.ents && net.ents.size)));
    svg.classList.toggle('net-focus', on);
    const groups = wiresEl ? wiresEl.querySelectorAll('g.wire-group') : [];
    Array.prototype.forEach.call(groups, (g) => {
      const hit = on && net.wires.has(g.getAttribute('data-id'));
      g.classList.toggle('net-hi', !!hit);
      g.classList.toggle('net-dim', on && !hit);
    });
    const dots = entsEl ? entsEl.querySelectorAll('.pin-dot[data-end]') : [];
    Array.prototype.forEach.call(dots, (d) => {
      d.classList.toggle('net-hi', on && net.ends.has(d.getAttribute('data-end')));
    });
    /* VARLIK KUTULARI da söner. Yalnızca kablolar soluklaştığında ekran hâlâ
     * kalabalık kalıyordu: vurgulanan hat, ilgisiz konektörlerin arasında
     * kayboluyordu. Nete DOKUNAN kutu tam parlaklığında kalır. */
    ENT_GROUP_KIND.forEach((pair) => {
      const list = entsEl ? entsEl.querySelectorAll('g.' + pair[0] + '[data-id]') : [];
      Array.prototype.forEach.call(list, (g) => {
        const hit = on && net.ents && net.ents.has(pair[1] + ':' + g.getAttribute('data-id'));
        g.classList.toggle('ent-dim', on && !hit);
      });
    });
  }

  /* Fare vurgusunu bırakır; seçimden gelen vurgu varsa ONA düşer. */
  function clearNetHighlight() {
    if (!hoverNet) return;
    hoverNet = null;
    applyNetHighlight();
  }

  /* Her iki kaynağı da kapatır (anahtar kapatıldığında). */
  function clearAllNetHighlight() {
    hoverNet = null;
    pinnedNet = null;
    applyNetHighlight();
  }

  /* SEÇİMDEN gelen net. v2.9.0'da vurgu yalnızca fareyle çalışıyordu: fare
   * kablodan ayrılır ayrılmaz kayboluyordu, yani vurguya bakarken şemayı
   * gezmek imkânsızdı — anahtarın "işe yaramaz" görünmesinin asıl nedeni
   * buydu. Artık tek bir kablo / terminal / demet noktası seçmek neti kalıcı
   * olarak vurguluyor.
   *
   * KONEKTÖR SEÇİMİ: v2.12.0'da BİLEREK kapsam dışı bırakılmıştı. O günkü
   * gerekçe şuydu ve hâlâ doğrudur: bir konektör onlarca nete dokunur, o
   * netlerin birleşimi de şemanın neredeyse tamamıdır — yani "vurgulanan"
   * küme her şeyi kapsayınca vurgu bilgi taşımaz.
   *
   * Karar KULLANICI TARAFINDAN tersine çevrildi — ama vurgunun kapsamı da
   * değişti, ve değişen kapsam eski gerekçeyi geçersiz kılıyor. Önce
   * "konektörün netlerinin birleşimi" denendi; yukarıdaki itiraz tam da ona
   * yöneliktir ve doğrudur. Kullanıcı iki seçenek yan yana konduğunda
   * netleri DEĞİL, YALNIZ KUTUYU seçti: konektör seçilince kablolar dahil
   * her şey söner, yalnız o kutu parlak kalır.
   *
   * Bu kapsamda eski itiraz düşer, çünkü artık hiçbir net "vurgulanan küme"
   * olarak sunulmuyor — gösterilen şey tek bir nesne. Sorulan soru da
   * değişti: "bu konektör nereye gidiyor" değil, "bu konektör NEREDE".
   * Kalabalık demette aranan kutuyu gözle taramak yerine seçim onu tek
   * parlak nesne yapıyor.
   *
   * Bağlantıyı görmek isteyen için iki yol duruyor: konektörün bir kablosuna
   * tıklamak (net vurgusu), ya da kabloya sağ tıkla "Netteki Kabloları Seç". */
  /* ÇOKLU SEÇİM: her seçili öğenin katkısı BİRLEŞTİRİLİR.
   *
   * Eskiden burada `if (selections.length !== 1) return null;` vardı: Ctrl ile
   * iki kablo seçildiğinde vurgu tümden KAPANIYORDU — yani seçim büyüdükçe
   * kullanıcı DAHA AZ bilgi görüyordu. Beklenen tam tersi: seçtiklerim parlak,
   * gerisi sönük.
   *
   * Kural her öğe için tekil davranışın AYNISI, sonra birleşim:
   *   kablo / terminal / demet noktası / eleman  -> kendi neti
   *   konektör                                    -> yalnız kendi kutusu
   * Böylece iki kablo seçmek "iki netin birleşimi", bir kablo + bir konektör
   * seçmek "o netin üstüne o kutu" demek olur. Tekil davranış çoklu seçimin
   * özel hâli olarak kalır; ikinci bir kural öğrenmek gerekmez. */
  function selectionNet(state) {
    if (!getViewOption('highlightNets')) return null;
    if (!selections.length) return null;
    if (selections.length > 1) {
      const parts = [];
      selections.forEach((s) => {
        const one = selectionNetOf(state, s);
        if (one) parts.push(one);
      });
      return mergeNets(parts);
    }
    return selectionNetOf(state, selections[0]);
  }

  /* TEK bir seçim öğesinin vurgu katkısı. selectionNet hem tekil hem çoklu
     yolda bunu çağırır — iki yerde iki ayrı kural tutulmasın diye. */
  function selectionNetOf(state, sel) {
    if (!sel) return null;
    const info = netsOf(state);
    if (sel.type === 'wire') {
      const netId = info.byWire[sel.id];
      return (netId && info.nets[netId]) || null;
    }
    if (sel.type === 'terminal' || sel.type === 'node') {
      return info.nets[info.find(sel.type + ':' + sel.id + ':')] || null;
    }
    /* KONEKTÖR: "yalnız kutu" kipi — kablolar DAHİL her şey söner, seçilen
     * konektör tek başına parlak kalır.
     *
     * Bu, ara bir sürümde denenen "konektörün netlerini vurgula" davranışının
     * yerini aldı; kullanıcı iki seçenek yan yana konduğunda bunu seçti.
     * Gerekçesi kalabalık şemada konektörü BULMAK: 40 kutuluk bir demette
     * aranan konektörü gözle taramak yerine seçim onu tek parlak nesne yapar.
     * "Bu konektör nereye gidiyor" sorusunun cevabı burada değil — onun için
     * bir kablosuna tıklamak ya da sağ tıktan "Netteki Kabloları Seç" var.
     *
     * ELEMAN (component) bilerek bu kipe alınmadı: iki bacaklı bir diyot hat
     * ÜSTÜNDE durur, onu tek başına parlatmak hattı gizlerdi. Eleman net
     * vurgusunda kalır. */
    if (sel.type === 'connector') {
      const obj = HSchema.findEntity(state, sel.type, sel.id);
      if (!obj) return null;
      return {
        id: 'solo:connector:' + sel.id,
        wires: new Set(), ends: new Set(),
        ents: new Set(['connector:' + sel.id])
      };
    }
    if (sel.type === 'component') {
      const obj = HSchema.findEntity(state, sel.type, sel.id);
      if (!obj) return null;
      const seen = {};
      const list = [];
      (obj.pins || []).forEach((p) => {
        if (!p || !p.id) return;
        /* Bağlantısız pinin kökü hiçbir nete düşmez; sessizce atlanır. */
        const net = info.nets[info.find(endKey({ kind: sel.type, refId: sel.id, pinId: p.id }))];
        if (!net || seen[net.id]) return;
        seen[net.id] = true;
        list.push(net);
      });
      return mergeNets(list);
    }
    return null;
  }

  /* Bir kablo ya da uç için neti bulur ve vurgular. */
  function setHoverNetByWire(wireId) {
    if (!getViewOption('highlightNets')) return;
    const info = netsOf(getState());
    const netId = info.byWire[wireId];
    const net = netId ? info.nets[netId] : null;
    if (!net) { clearNetHighlight(); return; }
    if (hoverNet && hoverNet.id === net.id) return;
    hoverNet = net;
    applyNetHighlight();
  }

  function setHoverNetByEnd(end) {
    if (!getViewOption('highlightNets')) return;
    const info = netsOf(getState());
    const key = endKey(end);
    const root = info.find(key);
    const net = info.nets[root] || null;
    if (!net) { clearNetHighlight(); return; }
    if (hoverNet && hoverNet.id === net.id) return;
    hoverNet = net;
    applyNetHighlight();
  }

  /* ================= Uyarı rozetleri (DRC) =================
   *
   * Tam denetim büyük projede pahalıdır ve renderSvg sürükleme sırasında her
   * karede çalışır. Bu yüzden sonuç, denetimi ETKİLEYEN alanlardan üretilen
   * ucuz bir imza ile önbelleklenir. Taşıma yalnızca x/y değiştirdiği için
   * imza sabit kalır ve sürüklerken yeniden denetim yapılmaz.
   */

  const SEV_RANK = { error: 0, warning: 1, info: 2 };

  let drcCache = { sig: null, map: null };

  /* Metni 32 bit tamsayıya indirger (FNV-1a türevi). İmzanın ucuz kalması için
   * alan değerleri tek tek dizeye eklenmez, bu toplayıcıya karıştırılır. */
  function sigMix(h, v) {
    const s = v == null ? '' : String(v);
    for (let i = 0; i < s.length; i++) {
      h ^= s.charCodeAt(i);
      h = (h * 16777619) >>> 0;
    }
    return (h ^ 0x2d) >>> 0;
  }

  function drcSignature(state) {
    if (!state) return 'yok';
    const n = (a) => (Array.isArray(a) ? a.length : 0);
    let pins = 0;
    /* ELEKTRİKSEL alanlar da imzaya girer: sinyal adı, net sınıfı, gerilim ve
     * akım kuralları (net-power-ground-short, net-voltage-conflict, …) bu
     * alanları okur. İmzada olmasalardı kullanıcı bir sinyali GND'den +28V'a
     * çevirdiğinde kanvas rozetleri eski denetimde takılı kalırdı. */
    let h = 2166136261;
    (state.connectors || []).forEach((c) => {
      pins += n(c.pins);
      (c.pins || []).forEach((p) => {
        h = sigMix(h, p.signal);
        h = sigMix(h, p.netClass);
        h = sigMix(h, p.contactSize);
      });
    });
    (state.terminals || []).forEach((t) => { h = sigMix(h, t.signal); });
    (state.nodes || []).forEach((nd) => { h = sigMix(h, nd.type); });
    (state.wires || []).forEach((w) => {
      h = sigMix(h, w.lengthMm);
      h = sigMix(h, w.lengthMode);
      h = sigMix(h, Array.isArray(w.route) ? w.route.join('|') : w.route);
      h = sigMix(h, w.awg);
      h = sigMix(h, w.voltageV);
      h = sigMix(h, w.currentA);
      h = sigMix(h, w.cableType);
      h = sigMix(h, w.shielded ? '1' : '0');
    });
    (state.segments || []).forEach((segment) => {
      h = sigMix(h, HSchema.segmentKey(segment));
      h = sigMix(h, segment?.lengthMm);
    });
    return [n(state.connectors), n(state.terminals), n(state.nodes), n(state.components),
      n(state.wires), n(state.cables), n(state.segments), n(state.wireGroups), pins, h].join('|');
  }

  /* Rozet balonunda gösterilecek en fazla bulgu. Üstü "+N bulgu daha" olarak
   * özetlenir ve tam liste Kural Denetimi sekmesindedir; kanvasın üstünde
   * yüzen bir kutu, ekranı kaplayan bir listeye dönüşmemeli. */
  const WARN_POP_MAX = 12;

  /* { 'tur:id' -> { count, severity, messages[], findings[] } }
   *
   * `findings` NEDEN EKLENDİ: `messages` en çok 5 taşır ve YALNIZCA metindir —
   * ipucu (hint) ve kural kimliği (ruleId) yoktur; rozete tıklayınca açılan
   * balon "ne yapmalı"yı da göstermeli. HDrc.check ZATEN bu geçişte çalışıyor,
   * bulgular ATILMAK yerine saklanıyor: fazladan TEK BİR denetim koşusu bile
   * eklenmedi, drcSignature önbelleği aynen geçerli (sürükleme sırasında kare
   * başına denetim çalışmaz — bkz. drcSignature).
   *
   * `messages` KAPALI KALDI (5): tarayıcının <title> ipucu odur, uzun bir
   * ipucu balonu ekranı kaplardı. */
  function warningMap(state) {
    if (!window.HDrc || !HDrc.check) return {};
    /* İMZAYA DİL DE GİRER: bulgu METİNLERİ core/drc.js'ten HAZIR ve o dilde
     * geliyor. Dil imzada olmasaydı, dil değişince rozet ipuçları ve balon
     * eski dilde takılı kalırdı — üstelik sessizce, çünkü sayılar doğru. */
    const sig = drcSignature(state) + '|' + uiLang();
    if (drcCache.sig === sig && drcCache.map) return drcCache.map;

    /* Metni BURADA çevirmiyoruz: kural adları ve bulgu cümleleri core/drc.js'in
     * malıdır ve Kural Denetimi paneliyle birebir aynı olmalıdır. */
    let res = null;
    try { res = HDrc.check(state, { lang: uiLang() }); } catch (e) { res = null; }
    const map = {};
    ((res && res.findings) || []).forEach((f) => {
      const e = f.entity;
      if (!e || !e.kind || !e.refId) return;
      const k = e.kind + ':' + e.refId;
      const cur = map[k] || (map[k] = { count: 0, severity: 'info', messages: [], findings: [] });
      cur.count++;
      if (SEV_RANK[f.severity] != null && SEV_RANK[f.severity] < SEV_RANK[cur.severity]) cur.severity = f.severity;
      if (cur.messages.length < 5) cur.messages.push(f.message);
      if (cur.findings.length < WARN_POP_MAX) {
        cur.findings.push({
          ruleId: f.ruleId || '', severity: f.severity || 'info',
          message: f.message || '', hint: f.hint || '', refDes: f.refDes || ''
        });
      }
    });
    /* Bulgular önem sırasına dizilir: hata önce, bilgi sonra. Kural Denetimi
     * paneli de aynı sırayı kullanıyor (core/drc.js SEVERITY_ORDER); iki
     * ekranın aynı bulguları farklı sırada göstermesi kafa karıştırırdı. */
    Object.keys(map).forEach((k) => {
      map[k].findings.sort((a, b) => (SEV_RANK[a.severity] || 9) - (SEV_RANK[b.severity] || 9));
    });
    drcCache = { sig: sig, map: map };
    return map;
  }

  function invalidateWarnings() { drcCache = { sig: null, map: null }; }

  let warnMapThisFrame = null;

  function warnOf(kind, id) {
    if (!warnMapThisFrame) return null;
    return warnMapThisFrame[kind + ':' + id] || null;
  }

  /* Küçük uyarı üçgeni; ipucu olarak bulgu metinleri taşınır.
   *
   * ESKİ KUSUR VE NEDEN BÖYLEYDİ
   *   Rozet `pointerEvents = 'none'` ile çiziliyordu; tıklama altındaki
   *   konektöre düşüyor, kullanıcı hiçbir şey göremiyordu. Bu KASITLIYDI:
   *   rozet kutunun üstüne taşar, tıklanabilir olsaydı seçmeyi ve
   *   SÜRÜKLEMEYİ yutardı. Yani düzeltme "none'ı kaldır" değildir.
   *
   * ÇÖZÜM: rozet olayları alır AMA altındaki eylemi çalmaz —
   *   · mousedown'da varlığın kendi davranışı (sürükle / seç) HER ZAMAN
   *     çalışır (`fallback`), yani rozetten de sürüklenebilir;
   *   · balon ancak fare KIPIRDAMADAN bırakılırsa açılır (armWarnPopup,
   *     eşik DRAG_THRESHOLD = 5 px, tek tık düzenlemesiyle aynı sabit).
   *   Fare basılı tutulup hareket ederse bu bir sürüklemedir ve balon
   *   AÇILMAZ.
   *
   * <title> KALDIRILMADI: klavye/erişilebilirlik için tek metinsel karşılık
   * odur ve fare kullanmayan kullanıcı balona hiç ulaşamaz. */
  function drawWarnBadge(g, x, y, info, ent) {
    if (!info) return;
    const w = el('g', { class: 'warn-badge sev-' + info.severity + (ent ? ' clickable' : '') }, g);
    el('path', { d: 'M ' + x + ' ' + (y - 7) + ' L ' + (x + 8) + ' ' + (y + 6) + ' L ' + (x - 8) + ' ' + (y + 6) + ' Z' }, w);
    const t = el('text', { x: x, y: y + 4.5, 'text-anchor': 'middle', class: 'warn-badge-text' }, w);
    t.textContent = info.count > 1 ? String(info.count) : '!';
    t.style.pointerEvents = 'none';
    /* info.messages HDrc'den HAZIR ve arayüz dilinde gelir (warningMap). */
    el('title', {}, w).textContent = info.messages.join('\n')
      + (ent ? '\n\n' + T('ui.diag.warn.badge.more') : '');

    if (!ent) { w.style.pointerEvents = 'none'; return w; }

    w.addEventListener('mousedown', (e) => {
      if (e.button !== 0) return;              /* sağ tuş: menü / kaydırma */
      /* Kablonun sürükleme diye bir davranışı yok; seçim yeterlidir. */
      if (ent.kind === 'wire') selectFromEvent(e, 'wire', ent.id);
      else startDrag(e, ent.kind, ent.id);
      armWarnPopup(e, ent);
    });
    return w;
  }

  /* ================= Uyarı balonu =================
   *
   * NEREDE DURUYOR — EKRAN UZAYINDA HTML, foreignObject DEĞİL
   *   Yerinde metin düzenleme (drawInlineInput) bilerek SVG içindedir: kutunun
   *   bir parçası gibi davranmalı, zoom/pan'de kutuyla birlikte gitmeli.
   *   Balon ise TAM TERSİ bir şey — okunacak bir metin paneli. foreignObject
   *   içinde olsaydı %40 yakınlaştırmada yazısı da küçülür, okunmaz olurdu;
   *   ayrıca kutunun dışına taşan uzun listeler çizimin altına girerdi.
   *   Bu yüzden sağ tık menüsüyle (ctxMenu) AYNI kalıptadır: ekran uzayında,
   *   sabit punto, tıklama noktasına yerleşen geçici bir DOM katmanı.
   *
   * ZOOM/PAN'DE NE OLUYOR — KAPANIYOR
   *   Ekran uzayında olduğu için rozetle birlikte hareket edemez. İki seçenek
   *   vardı: (a) her pan/zoom karesinde yeniden konumlandırmak — bir kare
   *   geriden gelen, titreyen bir kutu demekti; (b) kapatmak. (b) seçildi:
   *   sağ tık menüsü de tekerlekte kapanıyor, kullanıcı bu sözleşmeyi zaten
   *   biliyor ve balon "okuyup kapatılacak" kısa ömürlü bir şey.
   */

  let warnPop = null;
  let warnPopSig = null;        /* balon açılırken geçerli olan DRC imzası */
  let armedWarn = null;

  function disarmWarnPopup() {
    if (!armedWarn) return;
    armedWarn = null;
    document.removeEventListener('mousemove', onArmedWarnMove);
    document.removeEventListener('mouseup', onArmedWarnUp);
  }

  function onArmedWarnMove(e) {
    if (!armedWarn) return;
    if (Math.hypot(e.clientX - armedWarn.sx, e.clientY - armedWarn.sy) >= DRAG_THRESHOLD) {
      disarmWarnPopup();       /* sürükleme: balon AÇILMAZ */
    }
  }

  function onArmedWarnUp(e) {
    const a = armedWarn;
    disarmWarnPopup();
    if (a) openWarnPopup(e && e.clientX != null ? e.clientX : a.sx,
      e && e.clientY != null ? e.clientY : a.sy, a.ent);
  }

  function armWarnPopup(evt, ent) {
    disarmWarnPopup();
    armedWarn = { ent: ent, sx: evt.clientX, sy: evt.clientY };
    document.addEventListener('mousemove', onArmedWarnMove);
    document.addEventListener('mouseup', onArmedWarnUp);
  }

  function closeWarnPopup() {
    disarmWarnPopup();
    if (!warnPop) return;
    if (warnPop.parentNode) warnPop.parentNode.removeChild(warnPop);
    warnPop = null;
    warnPopSig = null;
    document.removeEventListener('mousedown', onWarnPopOutside, true);
    document.removeEventListener('keydown', onWarnPopKey, true);
    window.removeEventListener('resize', closeWarnPopup);
  }

  function onWarnPopOutside(e) {
    if (warnPop && warnPop.contains && warnPop.contains(e.target)) return;
    closeWarnPopup();
  }

  function onWarnPopKey(e) {
    if (!warnPop) return;
    if (e.key !== 'Escape') return;
    /* Esc BURADA yutulur: aksi hâlde aynı tuş kanvasın onKeyDown'ına da düşer
     * ve balonu kapatırken seçimi de temizlerdi — kullanıcı tek Esc'ten iki
     * iş beklemiyor. */
    e.stopPropagation();
    e.preventDefault();
    closeWarnPopup();
  }

  const WARN_SEV_KEY = {
    error: 'ui.diag.warn.sev.error',
    warning: 'ui.diag.warn.sev.warning',
    info: 'ui.diag.warn.sev.info'
  };

  function severityName(sev) {
    return WARN_SEV_KEY[sev] ? T(WARN_SEV_KEY[sev]) : String(sev || '');
  }

  /* Balonun başlığı: KULLANICI verisi (Ref Des / hesaplanan kablo adı).
   * Yalnızca hiçbiri yoksa genel bir ad kullanılır. */
  function entityTitleOf(ent) {
    const state = getState();
    let o = null;
    try { o = HSchema.findEntity(state, ent.kind, ent.id); } catch (e) { o = null; }
    if (o && o.refDes) return o.refDes;
    if (ent.kind === 'wire') {
      try { return HSchema.computeWireLabel(state, o) || T('ui.diag.warn.wire'); }
      catch (e) { return T('ui.diag.warn.wire'); }
    }
    return HSchema.kindLabelIn ? HSchema.kindLabelIn(ent.kind, uiLang()) : ent.kind;
  }

  function openWarnPopup(clientX, clientY, ent) {
    closeWarnPopup();
    closeContextMenu();
    const state = getState();
    /* ÖNBELLEKTEN OKUNUR: warningMap aynı imzada HDrc.check'i TEKRAR
     * ÇAĞIRMAZ. Burada doğrudan HDrc.check(state) demek, her rozet
     * tıklamasında tam bir denetim koşusu başlatırdı. */
    const map = warningMap(state);
    const info = map[ent.kind + ':' + ent.id];
    if (!info) return null;                    /* bulgusu yoksa balon da yok */

    const pop = ctxEl('div', 'warn-pop sev-' + info.severity);
    warnPop = pop;
    warnPopSig = drcCache.sig;      /* warningMap az önce tazeledi */

    const head = ctxEl('div', 'warn-pop-head');
    head.appendChild(ctxEl('span', 'warn-pop-title', entityTitleOf(ent)));
    head.appendChild(ctxEl('span', 'warn-pop-count',
      T('ui.diag.warn.count', { n: info.count, sev: severityName(info.severity) })));
    pop.appendChild(head);

    const list = ctxEl('div', 'warn-pop-list');
    (info.findings || []).forEach((f) => {
      const row = ctxEl('div', 'warn-pop-row sev-' + f.severity);
      row.appendChild(ctxEl('span', 'warn-pop-dot'));
      const body = ctxEl('div', 'warn-pop-body');
      body.appendChild(ctxEl('div', 'warn-pop-msg', f.message));
      /* İPUCU VARSA GÖSTERİLİR: kullanıcının sorduğu şey "ne oldu" kadar
       * "ne yapmalıyım"dır; hint tam da onu tek cümlede söylüyor. */
      if (f.hint) body.appendChild(ctxEl('div', 'warn-pop-hint', f.hint));
      if (f.ruleId) body.appendChild(ctxEl('div', 'warn-pop-rule', f.ruleId));
      row.appendChild(body);
      list.appendChild(row);
    });
    if (info.count > (info.findings || []).length) {
      list.appendChild(ctxEl('div', 'warn-pop-more',
        T('ui.diag.warn.more', { n: info.count - info.findings.length })));
    }
    pop.appendChild(list);

    /* ARA YOL: balon hızlı bakış içindir, tam liste + "Şemada göster"
     * düğmeleri Kural Denetimi sekmesindedir. Kullanıcıyı sekmeye zorlamak
     * akışı bozardı; sekmeyi hiç önermemek ise balonu çıkmaz sokak yapardı. */
    const foot = ctxEl('div', 'warn-pop-foot');
    const btn = ctxEl('button', 'warn-pop-link', T('ui.diag.warn.open'));
    btn.type = 'button';
    btn.addEventListener('click', () => {
      closeWarnPopup();
      if (window.HApp && typeof HApp.switchTab === 'function') HApp.switchTab('drc');
    });
    foot.appendChild(btn);
    pop.appendChild(foot);

    document.body.appendChild(pop);

    /* Sağ tık menüsüyle aynı yerleştirme kuralı: tıklama noktasına, ekran
     * dışına taşmadan. */
    pop.style.left = '0px';
    pop.style.top = '0px';
    const r = pop.getBoundingClientRect ? pop.getBoundingClientRect() : { width: 300, height: 200 };
    pop.style.left = Math.max(6, Math.min(clientX + 10, window.innerWidth - r.width - 8)) + 'px';
    pop.style.top = Math.max(6, Math.min(clientY + 8, window.innerHeight - r.height - 8)) + 'px';

    document.addEventListener('mousedown', onWarnPopOutside, true);
    document.addEventListener('keydown', onWarnPopKey, true);
    window.addEventListener('resize', closeWarnPopup);
    return pop;
  }

  /* ================= Kaplamalar (kılıf / örgü / makaron) ================= */

  /* Kablonun taşıdığı kaplamanın kısa adı (yoksa null). Alanlar eski
   * projelerde eksik olabilir; hepsi savunmacı okunur. */
  function coveringOf(state, w) {
    if (!w) return null;
    const parts = [];
    if (w.sleeveType && w.sleeveType !== 'none' && window.HSchema && HSchema.SLEEVE_TYPES) {
      parts.push(shortLabel(HSchema.SLEEVE_TYPES, w.sleeveType));
    }
    if (HSchema.groupsOfWire) {
      HSchema.groupsOfWire(state, w.id).forEach((g) => {
        /* g.refDes KULLANICI verisidir (grup etiketi) — olduğu gibi eklenir. */
        if (g && g.shielded) parts.push(T('ui.diag.covering.common') + (g.refDes ? ' ' + g.refDes : ''));
      });
    }
    if (w.shielded && !parts.length) parts.push(T('ui.diag.covering.shield'));
    return parts.length ? parts.join(' · ') : null;
  }

  /* ================= Kablo etiketlerinin yerleştirilmesi =================
   *
   * SORUN: 8 damarlı hazır kablaj eklendiğinde kablolar neredeyse paralel gider;
   * eski kod etiketi yalnızca `0.5 + ((index % 3) - 1) * 0.13` ile üç kademeye
   * dağıtıyordu. Kademeler her üç kabloda tekrar ettiği için 4. kablo 1.'nin,
   * 5. kablo 2.'nin etiketiyle BİREBİR çakışıyordu.
   *
   * ÇÖZÜM (seçilen): gerçek dikdörtgen çakışma testi + açgözlü yerleştirme.
   * Her kablo için tercih sırasına dizilmiş aday konumlar denenir
   * (yol üzerinde t, dikeyde dy, ölçü satırı açık/kapalı); ÇAKIŞMAYAN ilk aday
   * seçilir. Hiçbiri boş değilse en az çakışan aday alınır.
   *
   * Neden bu yöntem: (a) bilgi kaybı yok — her kablonun kendi etiketi duruyor;
   * (b) tek kablolu basit projede ilk aday (t=0.5, dy=0) hemen boş çıkar, yani
   * mevcut görünüm hiç bozulmaz; (c) saf geometridir, DOM'suz test edilebilir.
   *
   * Kalabalık durum: tüm adaylar dolu ise ölçü satırı olmayan (daha kısa) kutu
   * denenir; ölçü bilgisi kaybolmaz, kablonun ipucuna (<title>) taşınır.
   */

  const LABEL_H_FULL = 32;        /* etiket + ölçü satırı yüksekliği */
  const LABEL_H_SLIM = 16;        /* tek satır (ad ya da ölçü) */
  const LABEL_H_NONE = 18;        /* ad ve ölçü kapalı: yalnız balon numarası */
  const LABEL_BALLOON_W = 24;     /* sağdaki balon numarası için ek genişlik */
  const LABEL_T_CANDS = [0.5, 0.42, 0.58, 0.34, 0.66, 0.26, 0.74, 0.18, 0.82, 0.12, 0.88];
  /* Dikey adaylar merkezden dışa doğru genişler: 0, ∓34, ∓68 … ∓340.
   * 24 damarın tek bir konektör çifti arasından geçtiği en sıkışık durumda
   * bile boş yuva kalsın diye aralık geniş tutuldu. */
  const LABEL_DY_CANDS = (function () {
    const out = [0];
    for (let k = 1; k <= 10; k++) { out.push(-34 * k); out.push(34 * k); }
    return out;
  })();
  /* Bu sayının üstünde kablo varsa yerleştirme kapatılır (etiketler eski
   * kademeli yönteme düşer); amaç çok büyük projelerde kare süresini korumak. */
  const LABEL_PLAN_MAX_WIRES = 400;

  /* Etiket kutusunun genişliği yazılan metne bağlıdır. Ad kapalıyken kutuya
   * ölçü satırı yerleştiği için aynı hesap onun metniyle de çağrılır. */
  function labelBoxW(text) {
    return Math.max(34, String(text == null ? '' : text).length * 6.1 + 10);
  }

  /* Etiketin kaç satır tuttuğu, hangi anahtarların açık olduğuna bağlıdır. */
  function labelH(withName, withDim) {
    const lines = (withName ? 1 : 0) + (withDim ? 1 : 0);
    if (lines >= 2) return LABEL_H_FULL;
    return lines === 1 ? LABEL_H_SLIM : LABEL_H_NONE;
  }

  /* ---- Dikdörtgen uzamsal dizini ----
   * Aday konumların her biri için TÜM yerleşmiş etiketleri taramak, 160
   * kablolu projede kare başına milyonlarca karşılaştırma demekti (ölçüldü:
   * ~1,8 s). Dikdörtgenler ızgara hücrelerine kovalanır; bir aday yalnızca
   * kendi hücrelerindeki komşularla karşılaştırılır. */
  const LABEL_CELL = 300;

  function cellKeys(r) {
    const x0 = Math.floor(r.x / LABEL_CELL), x1 = Math.floor((r.x + r.w) / LABEL_CELL);
    const y0 = Math.floor(r.y / LABEL_CELL), y1 = Math.floor((r.y + r.h) / LABEL_CELL);
    const keys = [];
    for (let x = x0; x <= x1; x++) {
      for (let y = y0; y <= y1; y++) keys.push(x + ',' + y);
    }
    return keys;
  }

  function makeRectIndex() {
    const map = new Map();
    let stamp = 0;
    return {
      add(r) {
        cellKeys(r).forEach((k) => {
          const a = map.get(k);
          if (a) a.push(r); else map.set(k, [r]);
        });
      },
      remove(r) {
        cellKeys(r).forEach((k) => {
          const a = map.get(k);
          if (!a) return;
          const i = a.indexOf(r);
          if (i >= 0) a.splice(i, 1);
        });
      },
      /* Aynı dikdörtgen birden çok hücrede olabilir; damga ile bir kez sayılır. */
      cost(rect, weight) {
        stamp++;
        let c = 0;
        const keys = cellKeys(rect);
        for (let ki = 0; ki < keys.length; ki++) {
          const a = map.get(keys[ki]);
          if (!a) continue;
          for (let i = 0; i < a.length; i++) {
            const o = a[i];
            if (o.__stamp === stamp) continue;
            o.__stamp = stamp;
            c += rectOverlapArea(rect, o) * weight;
          }
        }
        return c;
      }
    };
  }

  function rectOverlapArea(a, b) {
    const ox = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x);
    if (ox <= 0) return 0;
    const oy = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y);
    if (oy <= 0) return 0;
    return ox * oy;
  }

  /* Kablonun ÇİZİLEN yolu üzerindeki nokta. Bükümlü grup üyelerinde çizim,
   * üyenin kendi eğrisinden grubun ortak güzergâhına karışır; etiket de aynı
   * karışımı kullanmazsa hattan kopar (8 damarlı grupta 70 px'e varan sapma). */
  function wireGeom(state, w) {
    const grp = twistGroupOf(state, w);
    const members = grp ? twistMembers(state, grp) : [];
    if (members.length < 2) {
      return { mine: polySampler(wireRoute(state, w).pts), route: null };
    }
    const ref = members[0] || w;
    return {
      mine: polySampler(orientedRoute(state, w, ref)),
      route: polySampler(averageRoute(state, members, ref))
    };
  }

  function geomPointAt(geom, t) {
    const m = geom.mine(t);
    if (!geom.route) return m;
    const r = geom.route(t);
    const s = mergeEase(t, TWIST_MERGE);
    return { x: m.x + (r.x - m.x) * s, y: m.y + (r.y - m.y) * s };
  }

  function wireDimText(state, w) {
    const parts = [];
    const mm = HSchema.effectiveWireLength(state, w);
    if (mm !== null) parts.push(mm + ' mm');
    const awg = HSchema.wireAwg(state, w);
    if (awg) parts.push('AWG' + awg);
    const cc = HColors.codeLabel(HSchema.wireColor(state, w));
    if (cc) parts.push(cc);
    return parts.join('  ·  ');
  }

  /* Saf geometri — DOM'a dokunmaz, test edilebilir.
   * Dönen: { wireId: { x, y, boxW, withName, withDim, rect, t, dy } }
   *
   * Kapalı anahtar yalnızca çizimi değil YER AYIRMAYI da kapatır: kablo adı
   * kapalıyken görünmeyen bir kutu için hâlâ boşluk bırakılsaydı şema sebepsiz
   * seyrek kalır, etiketler birbirinden kaçmaya devam ederdi. */
  function planWireLabels(state, opts) {
    opts = opts || {};
    const wantDim = opts.showLengths !== false;
    const wantName = opts.showWireNames !== false;
    const balloonW = opts.showWireNumbers === false ? 0 : LABEL_BALLOON_W;
    const wires = (state && state.wires) || [];
    const plan = {};
    if (!wires.length) return plan;

    /* Varlık kutuları engel sayılır: etiket konektörün üstüne binmesin. */
    const obstacles = makeRectIndex();
    if (opts.avoidEntities !== false) {
      HSchema.placedEntities(state).forEach((it) => {
        const b = entityBox(state, it.kind, it.obj);
        obstacles.add({ x: b.x, y: b.y, w: b.w, h: b.h + (it.kind === 'connector' ? 26 : 0) });
      });
    }

    const placed = makeRectIndex();
    /* `fast`: SÜRÜKLEME sırasında açgözlü yerleştirme atlanır.
     *
     * NEDEN: aday sayısı kablo başına 2 × 11 × 21 ≈ 460'tır; 200 kablolu
     * projede kare başına ~90 000 dikdörtgen sorgusu eder ve ÖLÇÜLDÜ: bir
     * kare 430 ms. Sürüklerken bu, saniyede iki kareye düşer — kanvas donmuş
     * görünür. (Bu maliyet ortogonal güzergâhtan GELMİYOR: yol hesabı 200
     * kablo için 1 ms'nin altında, aynı ölçüm bezier sürümünde de 408 ms
     * veriyordu. Sürüklemeyi akıcı kılan kapı burada açıldı.)
     *
     * Fedakârlık BİLİNÇLİ ve GEÇİCİ: sürüklerken etiketler çakışabilir, fare
     * bırakılınca tam yerleşim yeniden koşar ve son görüntü birebir aynıdır.
     * Sürükleme sırasında kullanıcı zaten kutunun yerine bakıyor, etiket
     * dizilimine değil. */
    const simple = !!opts.fast || wires.length > (opts.maxWires || LABEL_PLAN_MAX_WIRES);

    wires.forEach((w, index) => {
      const label = HSchema.computeWireLabel(state, w);
      const dim = wireDimText(state, w);
      const dimOn = wantDim && !!dim;
      /* Kutuya ne yazılacaksa genişliği o belirler: ad açıksa ad, ad kapalı
       * ama ölçü açıksa ölçü satırı (drawWire onu adın yerine yazar). */
      const boxW = wantName ? labelBoxW(label) : (dimOn ? labelBoxW(dim) : 0);
      const geom = wireGeom(state, w);

      if (simple) {
        /* Çok büyük projede eski kademeli yöntem (hızlı, kusurlu) */
        const t = 0.5 + ((index % 3) - 1) * 0.13;
        const p = geomPointAt(geom, t);
        plan[w.id] = {
          x: p.x, y: p.y, boxW: boxW, withName: wantName, withDim: dimOn, t: t, dy: 0,
          rect: { x: p.x - boxW / 2, y: p.y - 18, w: boxW + balloonW, h: labelH(wantName, dimOn) }
        };
        return;
      }

      const best = bestSlot(geom, {
        boxW: boxW, withName: wantName, withDim: dimOn, balloonW: balloonW
      }, placed, obstacles);
      best.wireId = w.id;
      placed.add(best.rect);
      plan[w.id] = best;
    });

    /* İKİNCİ GEÇİŞ: açgözlü yerleştirmede sıra önemlidir — erken yerleşen bir
     * etiket, sonrakinin tek boş yuvasını kapatmış olabilir. Yeri çakışan
     * etiketler, TÜM diğerleri belli olduktan sonra bir kez daha denenir.
     * Bu geçiş yalnızca hâlâ çakışanlar için çalışır, maliyeti düşüktür. */
    if (!simple) {
      wires.forEach((w) => {
        const cur = plan[w.id];
        if (!cur || cur.cost === 0) return;
        placed.remove(cur.rect);
        const dim = wireDimText(state, w);
        const retry = bestSlot(wireGeom(state, w), {
          boxW: cur.boxW, withName: wantName, withDim: wantDim && !!dim, balloonW: balloonW
        }, placed, obstacles);
        const keep = retry.cost < cur.cost ? retry : cur;
        keep.wireId = w.id;
        placed.add(keep.rect);
        plan[w.id] = keep;
      });
    }

    return plan;
  }

  /* Bir etiket için en iyi yuvayı bulur: çakışmayan İLK aday, yoksa en az
   * çakışan aday. Adaylar tercih sırasındadır (yol ortası ve ölçü satırı
   * açık olan başta), böylece basit projede görünüm hiç değişmez.
   *
   * spec: { boxW, withName, withDim, balloonW } */
  function bestSlot(geom, spec, placed, obstacles) {
    let best = null;
    const boxW = spec.boxW;
    /* Kalabalıkta ölçü satırı feda edilebilir — AMA yalnızca ad çiziliyorsa.
     * Ad kapalıyken ölçü, kutuda kalan tek bilgidir; onu da atmak kabloyu
     * tümüyle etiketsiz bırakırdı. */
    const dimModes = (spec.withDim && spec.withName) ? [true, false] : [!!spec.withDim];

    for (let dm = 0; dm < dimModes.length && (!best || best.cost > 0); dm++) {
      const withDim = dimModes[dm];
      const h = labelH(spec.withName, withDim);
      for (let ti = 0; ti < LABEL_T_CANDS.length && (!best || best.cost > 0); ti++) {
        const t = LABEL_T_CANDS[ti];
        const p = geomPointAt(geom, t);
        for (let di = 0; di < LABEL_DY_CANDS.length; di++) {
          const dy = LABEL_DY_CANDS[di];
          const rect = { x: p.x - boxW / 2, y: p.y - 18 + dy, w: boxW + spec.balloonW, h: h };
          /* Varlık kutusuyla çakışma daha ucuz sayılır: etiketin kaybolmasındansa
             konektörün köşesine yaklaşması yeğdir. */
          const cost = placed.cost(rect, 1) + obstacles.cost(rect, 0.35);
          if (!best || cost < best.cost) {
            best = {
              cost: cost, x: p.x, y: p.y + dy, boxW: boxW,
              withName: !!spec.withName, withDim: withDim, t: t, dy: dy, rect: rect
            };
          }
          if (cost === 0) break;
        }
      }
    }
    return best;
  }

  /* ================= Arama =================
   *
   * Türkçe karakter duyarsızlığı: sorgu ve hedef aynı "katlama" (folding)
   * işleminden geçer. Sıra önemlidir — önce Türkçe'ye özgü harfler ASCII
   * karşılığına çevrilir, sonra küçük harfe inilir; aksi halde 'I' harfi
   * toLowerCase ile 'i' olur ve 'ı' ile eşleşmez.
   */

  const TR_FOLD_MAP = {
    'İ': 'i', 'I': 'i', 'ı': 'i', 'Ş': 's', 'ş': 's', 'Ğ': 'g', 'ğ': 'g',
    'Ü': 'u', 'ü': 'u', 'Ö': 'o', 'ö': 'o', 'Ç': 'c', 'ç': 'c',
    'Â': 'a', 'â': 'a', 'Î': 'i', 'î': 'i', 'Û': 'u', 'û': 'u'
  };

  function foldTr(v) {
    return String(v == null ? '' : v)
      .replace(/[İIıŞşĞğÜüÖöÇçÂâÎîÛû]/g, (ch) => TR_FOLD_MAP[ch] || ch)
      .toLowerCase();
  }

  const SEARCH_GROUP_KEYS = {
    connector: 'ui.diag.search.group.connector',
    pin: 'ui.diag.search.group.pin',
    terminal: 'ui.diag.search.group.terminal',
    node: 'ui.diag.search.group.node',
    component: 'ui.diag.search.group.component',
    wire: 'ui.diag.search.group.wire',
    cable: 'ui.diag.search.group.cable',
    group: 'ui.diag.search.group.group'
  };

  /* Eşleşmenin HANGİ ALANDA olduğunu söyleyen adlar. Alan ADI arayüz metnidir
   * ve çevrilir; alanın DEĞERİ kullanıcı verisidir ve çevrilmez. */
  const SEARCH_FIELD_KEYS = {
    refDes: 'ui.diag.search.f.refDes',
    name: 'ui.diag.search.f.name',
    partNumber: 'ui.diag.search.f.partNumber',
    stock: 'ui.diag.search.f.stock',
    mfr: 'ui.diag.search.f.mfr',
    family: 'ui.diag.search.f.family',
    library: 'ui.diag.search.f.library',
    pinNo: 'ui.diag.search.f.pinNo',
    signal: 'ui.diag.search.f.signal',
    note: 'ui.diag.search.f.note',
    type: 'ui.diag.search.f.type',
    value: 'ui.diag.search.f.value',
    netName: 'ui.diag.search.f.netName',
    label: 'ui.diag.search.f.label',
    cableType: 'ui.diag.search.f.cableType',
    awg: 'ui.diag.search.f.awg',
    markerText: 'ui.diag.search.f.markerText'
  };

  function fieldName(id) { return T(SEARCH_FIELD_KEYS[id]); }

  const SEARCH_GROUP_ORDER = ['connector', 'pin', 'wire', 'terminal', 'node', 'component', 'cable', 'group'];

  const SEARCH_MAX_PER_GROUP = 60;

  /* Alan listesindeki ilk eşleşen alanın adını döndürür (yoksa null). */
  function matchFields(q, fields) {
    for (let i = 0; i < fields.length; i++) {
      const f = fields[i];
      if (!f || !f[1]) continue;
      if (foldTr(f[1]).indexOf(q) >= 0) return f[0];
    }
    return null;
  }

  /* Saf mantık — DOM'a dokunmaz.
   * Dönen: { query, total, truncated, groups: [{ kind, title, items: [...] }] } */
  function searchProject(state, query, opts) {
    opts = opts || {};
    const q = foldTr(query).trim();
    const empty = { query: String(query == null ? '' : query), total: 0, truncated: false, groups: [] };
    if (!q || !state) return empty;

    const buckets = {};
    const push = (kind, item) => {
      const b = buckets[kind] || (buckets[kind] = []);
      if (b.length < (opts.maxPerGroup || SEARCH_MAX_PER_GROUP)) b.push(item);
      else b.truncated = true;
    };

    /* Tip adları core/schema.js'ten ARAYÜZ dilinde okunur; karşılığı yoksa
     * kimliğin kendisi döner (aranabilirlik kaybolmasın). */
    const lang = uiLang();
    const L = (list, id) => (window.HSchema && HSchema.labelIn
      ? HSchema.labelIn(list, id, lang, id)
      : (window.HSchema && HSchema.labelOf ? HSchema.labelOf(list, id, id) : id));

    (state.connectors || []).forEach((c) => {
      const hit = matchFields(q, [
        [fieldName('refDes'), c.refDes], [fieldName('name'), c.name], [fieldName('partNumber'), c.partNumber],
        [fieldName('stock'), c.ehsimStockNo], [fieldName('mfr'), c.manufacturer],
        [fieldName('family'), c.family], [fieldName('library'), c.libraryId]
      ]);
      if (hit) {
        push('connector', {
          kind: 'connector', id: c.id, sel: { type: 'connector', id: c.id },
          label: c.refDes + (c.name ? ' · ' + c.name : ''),
          detail: [hit, c.partNumber || c.ehsimStockNo || '',
            T('ui.diag.search.cavities', { n: (c.pins || []).length })]
            .filter(Boolean).join(' · '),
          field: hit
        });
      }
      (c.pins || []).forEach((p) => {
        const ph = matchFields(q, [[fieldName('pinNo'), p.num], [fieldName('signal'), p.signal], [fieldName('note'), p.note]]);
        if (!ph) return;
        push('pin', {
          kind: 'pin', id: c.id, pinId: p.id, sel: { type: 'connector', id: c.id },
          label: c.refDes + '-' + p.num + (p.signal ? ' · ' + p.signal : ''),
          detail: ph + ' · ' + (c.name || L(HSchema.GENDERS, c.gender)),
          field: ph
        });
      });
    });

    (state.terminals || []).forEach((t) => {
      const hit = matchFields(q, [
        [fieldName('refDes'), t.refDes], [fieldName('signal'), t.signal], [fieldName('partNumber'), t.partNumber],
        [fieldName('stock'), t.ehsimStockNo], [fieldName('mfr'), t.manufacturer],
        [fieldName('type'), L(HSchema.TERMINAL_TYPES, t.type)], [fieldName('note'), t.note]
      ]);
      if (!hit) return;
      push('terminal', {
        kind: 'terminal', id: t.id, sel: { type: 'terminal', id: t.id },
        label: t.refDes + (t.signal ? ' · ' + t.signal : ''),
        detail: hit + ' · ' + L(HSchema.TERMINAL_TYPES, t.type),
        field: hit
      });
    });

    (state.nodes || []).forEach((n) => {
      const hit = matchFields(q, [
        [fieldName('refDes'), n.refDes], [fieldName('partNumber'), n.partNumber], [fieldName('stock'), n.ehsimStockNo],
        [fieldName('type'), L(HSchema.NODE_TYPES, n.type)], [fieldName('note'), n.note]
      ]);
      if (!hit) return;
      push('node', {
        kind: 'node', id: n.id, sel: { type: 'node', id: n.id },
        label: n.refDes,
        detail: hit + ' · ' + L(HSchema.NODE_TYPES, n.type),
        field: hit
      });
    });

    (state.components || []).forEach((c) => {
      const hit = matchFields(q, [
        [fieldName('refDes'), c.refDes], [fieldName('value'), c.value], [fieldName('partNumber'), c.partNumber],
        [fieldName('stock'), c.ehsimStockNo], [fieldName('mfr'), c.manufacturer],
        [fieldName('type'), L(HSchema.COMPONENT_TYPES, c.type)], [fieldName('note'), c.note]
      ]);
      if (!hit) return;
      push('component', {
        kind: 'component', id: c.id, sel: { type: 'component', id: c.id },
        label: c.refDes + (c.value ? ' · ' + c.value : ''),
        detail: hit + ' · ' + L(HSchema.COMPONENT_TYPES, c.type),
        field: hit
      });
    });

    (state.wires || []).forEach((w) => {
      const net = HSchema.computeWireLabel(state, w);
      const hit = matchFields(q, [
        [fieldName('netName'), net], [fieldName('label'), w.label], [fieldName('partNumber'), w.partNumber],
        [fieldName('stock'), w.ehsimStockNo], [fieldName('cableType'), L(HSchema.CABLE_TYPES, w.cableType)],
        [fieldName('awg'), w.awg ? ('AWG' + w.awg) : ''], [fieldName('markerText'), w.markerText], [fieldName('note'), w.notes]
      ]);
      if (!hit) return;
      const mm = HSchema.effectiveWireLength(state, w);
      push('wire', {
        kind: 'wire', id: w.id, sel: { type: 'wire', id: w.id },
        label: net,
        detail: hit + ' · ' + (mm === null ? T('ui.diag.search.noLength') : mm + ' mm') +
          (w.awg ? ' · AWG' + w.awg : ''),
        field: hit
      });
    });

    (state.cables || []).forEach((c) => {
      const hit = matchFields(q, [
        [fieldName('refDes'), c.refDes], [fieldName('name'), c.name], [fieldName('partNumber'), c.partNumber],
        [fieldName('stock'), c.ehsimStockNo], [fieldName('mfr'), c.manufacturer],
        [fieldName('type'), L(HSchema.CABLE_TYPES, c.type)]
      ]);
      if (!hit) return;
      push('cable', {
        kind: 'cable', id: c.id, sel: null,
        label: c.refDes + (c.name ? ' · ' + c.name : ''),
        detail: hit + ' · ' + T('ui.diag.search.cores', { n: (c.conductors || []).length }),
        field: hit
      });
    });

    (HSchema.wireGroupList ? HSchema.wireGroupList(state) : []).forEach((g) => {
      const hit = matchFields(q, [
        [fieldName('refDes'), g.refDes], [fieldName('type'), L(HSchema.WIRE_GROUP_TYPES, g.type)], [fieldName('note'), g.note]
      ]);
      if (!hit) return;
      const first = (g.wireIds || [])[0];
      push('group', {
        kind: 'group', id: g.id, sel: first ? { type: 'wire', id: first } : null,
        label: g.refDes,
        detail: hit + ' · ' + L(HSchema.WIRE_GROUP_TYPES, g.type) + ' · ' +
          T('ui.diag.search.cores', { n: (g.wireIds || []).length }),
        field: hit
      });
    });

    const groups = [];
    let total = 0, truncated = false;
    SEARCH_GROUP_ORDER.forEach((k) => {
      const b = buckets[k];
      if (!b || !b.length) return;
      if (b.truncated) truncated = true;
      total += b.length;
      groups.push({ kind: k, title: SEARCH_GROUP_KEYS[k] ? T(SEARCH_GROUP_KEYS[k]) : k, items: b.slice() });
    });

    return { query: String(query == null ? '' : query), total: total, truncated: truncated, groups: groups };
  }

  /* Sonuçları kanvasta vurgulamak için 'tur:id' anahtar kümesi üretir. */
  function searchHighlightKeys(res) {
    const keys = new Set();
    ((res && res.groups) || []).forEach((g) => {
      g.items.forEach((it) => { if (it.sel) keys.add(it.sel.type + ':' + it.sel.id); });
    });
    return keys;
  }

  function setSearchHighlight(res) {
    const keys = res ? searchHighlightKeys(res) : null;
    searchKeys = (keys && keys.size) ? keys : null;
    renderSvg();
  }

  function isSearchHit(type, id) {
    return !!(searchKeys && searchKeys.has(type + ':' + id));
  }

  /* ================= Görünümü bir öğeye taşıma ================= */

  /* Kanvas gizliyken ölçü alınamaz; istek ertelenir (fitToView ile aynı kalıp). */
  let pendingCenter = null;

  function centerOn(box, minZoom, motion) {
    if (!canMeasure()) { pendingCenter = { box: box, minZoom: minZoom }; return false; }
    const previous = motion ? { x: view.panX, y: view.panY, z: view.zoom } : null;
    const rect = svg.getBoundingClientRect();
    if (minZoom && view.zoom < minZoom) view.zoom = minZoom;
    view.panX = rect.width / 2 - (box.x + box.w / 2) * view.zoom;
    view.panY = rect.height / 2 - (box.y + box.h / 2) * view.zoom;
    moveView(previous);
    return true;
  }

  /* Öğeyi seçer ve kanvasta ortalar (arama sonucuna tıklama yolu). */
  function focusEntity(sel, opts) {
    if (!sel || !sel.type || !sel.id) return false;
    const state = getState();
    const minZoom = (opts && opts.minZoom != null) ? opts.minZoom : 0.75;
    if (sel.type === 'wire') {
      const w = HSchema.findWire(state, sel.id);
      if (!w) return false;
      setSelections([sel]);
      const p = geomPointAt(wireGeom(state, w), 0.5);
      centerOn({ x: p.x - 60, y: p.y - 60, w: 120, h: 120 }, minZoom, opts?.attention);
      if (opts?.attention) highlightSelection(sel, w);
      return true;
    }
    const obj = HSchema.findEntity(state, sel.type, sel.id);
    if (!obj) return false;
    setSelections([sel]);
    centerOn(entityBox(state, sel.type, obj), minZoom, opts?.attention);
    if (opts?.attention) highlightSelection(sel);
    return true;
  }

  function highlightSelection(sel, wire) {
    edgeWire = wire || null;
    renderEdgeReferences();
    svg.querySelectorAll('.motion-focus').forEach(node => node.classList.remove('motion-focus'));
    const match = node => node.getAttribute('data-id') === String(sel.id);
    const nodes = sel.type === 'wire' ? wiresEl.children : entsEl.children;
    window.HMotion?.focus(Array.from(nodes).find(match));
    if (wire) {
      const keys = new Set([wire.endA && endKey(wire.endA), wire.endB && endKey(wire.endB)]);
      svg.querySelectorAll('.pin-dot[data-end]').forEach(pin => {
        if (keys.has(pin.getAttribute('data-end'))) window.HMotion?.focus(pin);
      });
    }
  }

  function animateConnectedPins(connectorId) {
    if (!window.HMotion || HMotion.reduced() || !svg) return;
    const state = getState();
    const connector = HSchema.findConnector(state, connectorId);
    if (!connector) return;
    const linked = new Set(HSchema.wiresAtEntity(state, 'connector', connector.id).map(wire => String(wire.id)));
    wiresEl.querySelectorAll('[data-id]').forEach(group => {
      if (linked.has(group.getAttribute('data-id'))) HMotion.play(group, [{ opacity: .4 }, { opacity: 1 }], 230);
    });
    const parent = Array.from(entsEl.children).find(group => group.getAttribute('data-id') === String(connector.id));
    parent?.querySelectorAll('.pin-dot[data-end]').forEach(pin => HMotion.reveal(pin));
  }
  
  let crossingFocus;
  function closestCrossing(state, wire, point) {
    const segments = points => points.slice(1).map((end, i) => [points[i], end]);
    const first = segments(wireRoutePoints(state, wire));
    let best = null;
    const strictlyInside = (v, a, b) => v > Math.min(a, b) + .02 && v < Math.max(a, b) - .02;
    for (const other of state.wires) {
      if (other.id === wire.id) continue;
      const second = segments(wireRoutePoints(state, other));
      for (const a of first) for (const b of second) {
        const aHorizontal = a[0].y === a[1].y;
        const bHorizontal = b[0].y === b[1].y;
        if (aHorizontal === bHorizontal) continue;
        const [h, v] = aHorizontal ? [a, b] : [b, a];
        if (v[0].x !== v[1].x) continue;
        const x = v[0].x, y = h[0].y;
        if (!strictlyInside(x, h[0].x, h[1].x) || !strictlyInside(y, v[0].y, v[1].y)) continue;
        const distance = Math.hypot(x - point.x, y - point.y);
        if (distance < 19 / view.zoom && (!best || best.distance > distance)) best = { x, y, distance, other };
      }
    }
    return best;
  }

  /* ================= Kanvas klavye odağı ================= */

  function registerKeyboardPort(element, end, name) {
    const key = JSON.stringify([end.kind, end.refId, end.pinId ?? null]);
    keyboardPorts.push({ element, end, key });
    element.setAttribute('data-keyboard-port', '');
    element.setAttribute('role', 'button');
    element.setAttribute('aria-label', name);
    element.setAttribute('aria-pressed', String(!!isPending(end.kind, end.refId, end.pinId)));
    element.setAttribute('tabindex', '-1');
  }

  function setKeyboardPort(port) {
    keyboardPort?.element.setAttribute('tabindex', '-1');
    keyboardPort = port || null;
    keyboardPort?.element.setAttribute('tabindex', '0');
  }

  function fitKeyboardPort(port) {
    if (!canMeasure()) return;
    const point = endpointPos(getState(), port.end);
    const bounds = svg.getBoundingClientRect();
    const margin = 24;
    const x = view.panX + view.zoom * point.x;
    const y = view.panY + view.zoom * point.y;
    const dx = Math.min(bounds.width - margin, Math.max(margin, x)) - x;
    const dy = Math.min(bounds.height - margin, Math.max(margin, y)) - y;
    if (dx || dy) {
      view.panX += dx;
      view.panY += dy;
      applyView();
    }
  }

  function keyboardFocusIn(event) {
    const port = keyboardPorts.find(item => item.element === event.target);
    if (!port) return;
    setKeyboardPort(port);
    fitKeyboardPort(port);
  }

  function openKeyboardTrace(port) {
    const state = getState();
    const selection = getSelection();
    const selectedWire = selection?.type === 'wire' && HSchema.findWire(state, selection.id);
    const end = port?.end;
    const wires = end && (end.pinId == null
      ? HSchema.wiresAtEntity(state, end.kind, end.refId)
      : HSchema.wiresAtPin(state, end.kind, end.refId, end.pinId));
    const wire = wires
      ? (wires.find(wire => selectedWire && wire.id === selectedWire.id) || wires[0])
      : selectedWire;
    if (wire) window.HApp?.openConnectionTrace?.(wire.id);
    else toast(T('ui.diag.keyboard.noTrace'), 'warn');
  }

  function handleKeyboardPort(event) {
    if (event.ctrlKey || event.metaKey || event.altKey || event.shiftKey || event.isComposing) return false;
    const onCanvas = event.target === svg;
    const port = onCanvas ? null : keyboardPorts.find(item => item.element === event.target);
    if (!port && !onCanvas) return false;
    const key = event.key || '';
    if (key === 'Escape' && (pendingFrom || pendingReconnect)) cancelPending();
    else if (port && key === 'Escape') svg.focus({ preventScroll: true });
    else if (key.toLowerCase() === 't') openKeyboardTrace(port);
    else if (port && (key === 'Enter' || key === ' ')) {
      if (!event.repeat) activatePort(port.end);
    } else if (keyboardPort && ['ArrowDown', 'ArrowUp', 'ArrowLeft', 'ArrowRight', 'Home', 'End', 'Enter', ' '].includes(key)) {
      const index = keyboardPorts.indexOf(port);
      const last = keyboardPorts.length - 1;
      const next = key === 'Home' ? keyboardPorts[0] : key === 'End' ? keyboardPorts[last] :
        port ? keyboardPorts[Math.max(0, Math.min(last, index + (key === 'ArrowUp' || key === 'ArrowLeft' ? -1 : 1)))]
          : keyboardPort;
      next.element.focus({ preventScroll: true });
    } else return false;
    event.preventDefault();
    event.stopPropagation();
    return true;
  }

  /* ================= Render ================= */

  function renderSvg() {
    if (!svg) return;
    const state = getState();
    crossingFocus?.remove();
    crossingFocus = null;
    if (edgeWire && !selections.some(selection => selection.type === 'wire' && selection.id === edgeWire.id)) {
      edgeWire = null;
      renderEdgeReferences();
    }
    if (wireCreationEffect &&
        (wireCreationEffect.state !== state || !state.wires.includes(wireCreationEffect.wire))) {
      clearWireCreationEffect();
    }
    layoutCache = new Map();
    const hadPortFocus = keyboardPorts.some(port => port.element === document.activeElement);
    const previousPortKey = keyboardPort?.key;
    keyboardPorts = [];
    svg.setAttribute('aria-label', T('ui.diag.keyboard.canvas'));
    svg.setAttribute('aria-description', T('ui.diag.keyboard.help'));

    /* Düzenlenen konektör silindiyse / proje değiştiyse açık kutu düşer;
     * yoksa bir sonraki karede sahipsiz bir giriş alanı çizilirdi. */
    if (inlineEdit && !HSchema.findConnector(state, inlineEdit.connId)) inlineEdit = null;

    /* Açık uyarı balonu BAYAT bulgu gösteremez: proje değiştiyse kapanır.
     * İmza YALNIZCA balon açıkken hesaplanır — kapalıyken (yani neredeyse her
     * karede) fazladan hiçbir iş yapılmaz. */
    if (warnPop && warnPopSig !== drcSignature(state)) closeWarnPopup();

    [wiresEl, entsEl].forEach((layer) => {
      while (layer.firstChild) layer.removeChild(layer.firstChild);
    });

    /* Kare başına bir kez kurulan yardımcı veriler */
    netCache = null;
    /* Güzergâh ve şerit haritası da kare başına bir kez (bkz. invalidateRoutes
     * üstündeki not): kutular taşınmış olabilir, eski yol geçersizdir. */
    invalidateRoutes();
    warnMapThisFrame = getViewOption('showWarnings') ? warningMap(state) : null;
    const labelPlan = planWireLabels(state, {
      showLengths: getViewOption('showLengths'),
      showWireNames: getViewOption('showWireNames'),
      showWireNumbers: getViewOption('showWireNumbers'),
      /* Sürükleme sürüyorsa hızlı yerleşim (bkz. planWireLabels `fast` notu).
       * Eşiği aşmamış, yani GERÇEKTEN sürüklenmeyen bir tıklama bunu açmaz. */
      fast: !!(drag && drag.active) || !!(wpDrag && wpDrag.active) || !!(marquee && marquee.active)
    });

    state.wires.forEach((w, i) => drawWire(state, w, i, labelPlan[w.id]));
    state.nodes.forEach((n) => drawNode(state, n));
    state.terminals.forEach((t) => drawTerminal(state, t));
    state.components.forEach((c) => drawComponent(state, c));
    state.connectors.forEach((c) => drawConnector(state, c));

    // Gezinme önce konektör pinlerini izler, sonra diğer bağlantı uçlarına geçer.
    keyboardPorts.sort((a, b) => Number(b.end.kind === 'connector') - Number(a.end.kind === 'connector'));
    setKeyboardPort(keyboardPorts.find(port => port.key === previousPortKey) || keyboardPorts[0]);
    if (hadPortFocus) (keyboardPort?.element || svg).focus({ preventScroll: true });

    /* Çizim yenilendiği için vurgu sınıfları kayboldu; net vurgusu duruyorsa
     * yeni düğümlere yeniden uygulanır. Seçim de bu kareye göre tazelenir:
     * renderSvg her seçim değişikliğinde çalışır (setSelections -> render). */
    pinnedNet = selectionNet(state);
    /* Vurgu YOKSA da bir kez geçilir: önceki karede açık kalan 'net-focus'
     * işaretini yalnızca applyNetHighlight kaldırabilir. Hiçbir vurgu yokken
     * ve işaret de kapalıyken hiç dolaşılmaz (sürüklerken kare maliyeti). */
    if (activeNet() || (svg.classList && svg.classList.contains('net-focus'))) applyNetHighlight();

    const cancelBtn = document.getElementById('btnCancelWire');
    if (cancelBtn) cancelBtn.style.display = pendingFrom ? 'inline-flex' : 'none';
    rebuildMiniMap();
  }

  function render() {
    renderSvg();
    if (window.HInspector) HInspector.render();
  }

  /* Çizim halindeki kablo overlay katmanında tutulur; renderSvg onu silmez. */
  function onCanvasMouseMove(evt) {
    if (!pendingFrom) return;
    const state = getState();
    const from = endpointPos(state, pendingFrom);
    const pin = evt.target?.closest?.('.pin-dot[data-end], .pin-row-hit[data-end]');
    const candidate = pin && endFromKey(pin.getAttribute('data-end'));
    let snaps = candidate && endKey(candidate) !== endKey(pendingFrom);
    if (snaps && pendingReconnect) snaps = HSchema.canReconnectWire(state, pendingReconnect.wireId, pendingReconnect.side, candidate).ok;
    else if (snaps && candidate.kind === 'terminal' && HSchema.findTerminal(state, candidate.refId)?.temporaryCableEnd) {
      const linked = HSchema.wiresAtEntity(state, 'terminal', candidate.refId)[0];
      if (linked) snaps = HSchema.canReconnectWire(state, linked.id,
        linked.endA?.refId === candidate.refId ? 'endA' : 'endB', pendingFrom).ok;
    }
    const pt = snaps ? endpointPos(state, candidate) : toWorld(evt);
    let tmp = overlayEl.querySelector('#pendingWireLine');
    if (!tmp) tmp = el('path', { id: 'pendingWireLine', class: 'pending-wire-line' }, overlayEl);
    /* Önizleme de ORTOGONAL: kullanıcı fareyi sürüklerken gördüğü hat, tıklama
     * sonrası çizilecek hatla aynı dille konuşmalı. Serbest uç için yön yok,
     * o yüzden tek köşeli L yeter. */
    const n = endpointDir(state, pendingFrom, pt);
    const pts = simplifyRoute((function () {
      const arr = [{ x: from.x, y: from.y },
        { x: from.x + n.nx * ROUTE_STUB, y: from.y + n.ny * ROUTE_STUB }];
      pushOrth(arr, { x: pt.x, y: pt.y }, n.ny === 0);
      return arr;
    })());
    tmp.setAttribute('d', routePathD(pts, ROUTE_CORNER_R));
    tmp.classList.toggle('pin-candidate', !!snaps);
  }

  /* ================= Ekleme işlemleri ================= */

  function viewCenter() {
    const rect = svg.getBoundingClientRect();
    return {
      x: snapVal((rect.width / 2 - view.panX) / view.zoom),
      y: snapVal((rect.height / 2 - view.panY) / view.zoom)
    };
  }

  function scatter(i) {
    return { dx: (i % 4) * 30, dy: Math.floor(i / 4) * 30 };
  }

  function addConnector(at) {
    const state = getState();
    const c = viewCenter();
    const s = scatter(state.connectors.length);
    const position = at || { x: c.x - 300 + s.dx, y: c.y - 120 + s.dy };
    const conn = HSchema.addConnector(state, { ...position, pinCount: 4 });
    onChange('konektor-ekle');
    setSelection({ type: 'connector', id: conn.id });
    return conn;
  }

  function addLibraryConnector(at,initialId) {
    if(!window.HConnectorPicker)return;
    const state=getState();
    return HConnectorPicker.open({newConnector:true,initialId,onSelect:(entry,pinCount)=>{
      if(getState()!==state)return false;
      const current=HLibrary.findById(entry.id);
      if(!current)return false;
      const counts=HConnectorPicker.pinCounts(current);
      if(counts.length&&!counts.includes(pinCount))return false;
      const center = viewCenter();
      const s = scatter(state.connectors.length);
      const position = at || { x: center.x + s.dx, y: center.y + s.dy };
      const conn = HSchema.addConnector(state, { ...position, pinCount });
      const rep=HInspector.applyLibraryToConnector(state,conn,current);
      if(!rep.applied){HSchema.removeEntity(state,'connector',conn.id);return false;}
      onChange('katalog-konektor-ekle');setSelection({type:'connector',id:conn.id});return true;
    }});
  }

  function addTerminal(type, at) {
    const state = getState();
    const c = viewCenter();
    const s = scatter(state.terminals.length);
    const position = at || { x: c.x + 180 + s.dx, y: c.y + s.dy };
    const t = HSchema.addTerminal(state, { ...position, type: type || 'ring' });
    onChange('terminal-ekle');
    setSelection({ type: 'terminal', id: t.id });
    return t;
  }

  function addNode(type, at) {
    const state = getState();
    const c = viewCenter();
    const s = scatter(state.nodes.length);
    const position = at || { x: c.x + s.dx, y: c.y + 140 + s.dy };
    const n = HSchema.addNode(state, { ...position, type: type || 'breakout' });
    onChange('nokta-ekle');
    setSelection({ type: 'node', id: n.id });
    return n;
  }

  function addComponent(type, at) {
    const state = getState();
    const c = viewCenter();
    const s = scatter(state.components.length);
    const position = at || { x: c.x - 40 + s.dx, y: c.y + 220 + s.dy };
    const comp = HSchema.addComponent(state, { ...position, type: type || 'diode' });
    onChange('eleman-ekle');
    setSelection({ type: 'component', id: comp.id });
    return comp;
  }

  /* ---- Çoğaltma ---- */

  const DUP_OFFSET = 40;
  const ID_PREFIX = { connector: 'conn', terminal: 'term', node: 'node', component: 'comp' };

  /* "J12" -> "J" ; sondaki sayı atılır, kalan yoksa 'X' */
  function refDesPrefix(refDes) {
    const p = String(refDes == null ? '' : refDes).replace(/\d+$/, '');
    return p || 'X';
  }

  /* Seçili VARLIKLARIN kopyasını yanına koyar.
   *
   * Kablolar bilerek kopyalanmaz: iki ucu aynı pinlere bağlı ikinci bir kablo
   * elektriksel olarak anlamsızdır ve kural denetiminde çift bağlantı hatası
   * üretir. Kopyanın pin kimlikleri yenilenir, yoksa iki konektör aynı pin
   * kimliklerini paylaşır ve kablolar yanlış uca bağlanmış görünür. */
  function duplicateEntities(list) {
    const state = getState();
    const created = [];
    (list || []).forEach((s) => {
      if (!s || s.type === 'wire') return;
      const src = HSchema.findEntity(state, s.type, s.id);
      const coll = HSchema.COLLECTIONS[s.type];
      if (!src || !coll || !Array.isArray(state[coll])) return;

      const copy = HSchema.clone(src);
      copy.id = HSchema.nextId(ID_PREFIX[s.type] || 'obj');
      copy.refDes = HSchema.nextRefDes(state, refDesPrefix(src.refDes));
      copy.x = (Number(src.x) || 0) + DUP_OFFSET;
      copy.y = (Number(src.y) || 0) + DUP_OFFSET;
      if (Array.isArray(copy.pins)) {
        copy.pins.forEach((p) => { p.id = HSchema.nextId('pin'); });
        if (copy.shell && copy.shell.present) {
          const sp = copy.pins.find((p) => p.isShell);
          copy.shell.pinId = sp ? sp.id : null;
        }
      }
      state[coll].push(copy);
      created.push({ type: s.type, id: copy.id });
    });
    if (!created.length) return 0;
    onChange('cogalt');
    setSelections(created);
    return created.length;
  }

  /* ---- Damar grubu komutları (sağ tık menüsü) ----
   *
   * Grup mantığı YENİDEN YAZILMAZ: denetçideki "Bükümlü Çift Yap" düğmesiyle
   * birebir aynı şema API'si (HSchema.validateWireGroup / addWireGroup)
   * çağrılır; buradaki tek fark komutun nereden tetiklendiğidir. */

  const GROUP_CMD_KEYS = {
    'twisted-pair': 'ui.diag.group.twisted-pair',
    'twisted-triple': 'ui.diag.group.twisted-triple',
    'twisted-quad': 'ui.diag.group.twisted-quad',
    'bundle': 'ui.diag.group.bundle',
    'shielded-group': 'ui.diag.group.shielded-group'
  };

  function selectedWireIds() {
    return selections.filter((s) => s.type === 'wire').map((s) => s.id);
  }

  /* [{ type, label, ok, reason }] — seçili kablolar için uygulanabilir gruplar */
  function groupCommands(state, wireIds) {
    if (!window.HSchema || !HSchema.WIRE_GROUP_TYPES || wireIds.length < 2) return [];
    const lang = uiLang();
    return HSchema.WIRE_GROUP_TYPES.map((def) => {
      const probe = { id: '__yeni__', type: def.id, wireIds: wireIds };
      let val = { ok: false, errors: [T('ui.diag.group.unverified')] };
      try { val = HSchema.validateWireGroup(state, probe); } catch (e) { /* yoksay */ }
      /* Tip adı ŞEMADAN okunur (HSchema.labelIn): grup tipleri core/schema.js'in
       * verisidir, buraya kopyalanırsa iki kopya ayrışır. Bilinmeyen bir tip
       * için komut adı o addan türetilir. */
      const typeName = HSchema.labelIn
        ? HSchema.labelIn(HSchema.WIRE_GROUP_TYPES, def.id, lang)
        : def.tr;
      return {
        type: def.id,
        label: GROUP_CMD_KEYS[def.id]
          ? T(GROUP_CMD_KEYS[def.id])
          : T('ui.diag.group.make', { name: typeName.split(' (')[0] }),
        ok: !!val.ok,
        reason: val.ok ? typeName : (val.errors || []).join(' · ')
      };
    });
  }

  function createWireGroup(type, wireIds) {
    const state = getState();
    const g = HSchema.addWireGroup(state, { type: type, wireIds: wireIds });
    onChange('grup-olustur');
    /* Grup etiketi (TP1 …) KULLANICI/ŞEMA verisidir; çevrilmez, yalnızca
     * cümlenin içine konur. */
    toast(T('ui.diag.toast.group.created', { label: HSchema.wireGroupLabel(state, g) }));
    return g;
  }

  /* Kabloyu üye olduğu tüm gruplardan çıkarır. */
  function detachWireFromGroups(wireId) {
    const state = getState();
    const groups = HSchema.groupsOfWire(state, wireId);
    if (!groups.length) return 0;
    HSchema.detachWiresFromGroups(state, [wireId]);
    onChange('gruptan-cikar');
    toast(T('ui.diag.toast.group.detached', { n: groups.length }));
    return groups.length;
  }

  /* Seçili olan her şeyi siler ve silinen öğe sayısını döndürür. Önce
   * kablolar temizlenir; varlık silindiğinde ona bağlı kablolar zaten
   * HSchema.removeEntity tarafından kaldırılır. */
  function deleteSelection() {
    if (!selections.length) return 0;
    const state = getState();
    const list = selections.slice();
    let n = 0;

    list.forEach((s) => {
      if (s.type !== 'wire') return;
      if (!HSchema.findWire(state, s.id)) return;
      HSchema.removeWire(state, s.id);
      n++;
    });
    list.forEach((s) => {
      if (s.type === 'wire') return;
      if (!HSchema.findEntity(state, s.type, s.id)) return;
      HSchema.removeEntity(state, s.type, s.id);
      n++;
    });

    if (!n) return 0;
    selections = [];
    if (onSelectionChange) onSelectionChange(null);
    onChange('sil');
    return n;
  }

  /* ================= Hazır kablaj (ready-made assembly) =================
   *
   * İki senaryo vardır:
   *   A) Kanvastaki bir konektöre sağ tıklanır -> o konektöre uygun katalog
   *      kablosu ve kablonun diğer ucundaki karşı konektör eklenir.
   *   B) Boşluğa sağ tıklanır -> iki ucu da konektörlü, KENDİ BAŞINA DURAN bir
   *      takım eklenir. Projenin geri kalanına bağlanması zorunlu değildir;
   *      kullanıcı yalnızca uzunluğunu girip bırakabilir.
   *
   * Veri kurulumunun tamamı HCables.createAssembly içindedir; burada yalnızca
   * kanvas yerleşimi, seçim ve kullanıcı bildirimi yapılır. İşlem tek bir
   * onChange ile bitirilir, böylece Ctrl+Z tek seferde geri alır.
   */

  const ASM_GAP = 420;              /* iki uç arasındaki yatay açıklık */
  const ASM_MARGIN = 40;            /* boş yer ararken varlıklara bırakılan pay */
  const ASM_BOX_H = 280;            /* yer ararken kullanılan kaba konektör yüksekliği */

  function toast(msg, kind, ms) {
    if (window.HApp && HApp.toast) HApp.toast(msg, kind || null, ms);
  }

  /* Bir varlığın "dolu" saydığımız alanı: kutusu + aksesuar satırı + pay. */
  function occupiedBox(state, kind, obj) {
    const b = entityBox(state, kind, obj);
    return {
      x: b.x - ASM_MARGIN, y: b.y - ASM_MARGIN,
      w: b.w + ASM_MARGIN * 2,
      h: b.h + (kind === 'connector' ? 26 : 0) + ASM_MARGIN * 2
    };
  }

  /* İstenen noktadan başlayarak, var olan hiçbir öğenin üstüne binmeyen ilk
   * ızgara noktasını döndürür. skipIds içindeki varlıklar yok sayılır. */
  function findFreeSpot(state, x0, y0, w, h, skipIds) {
    const skip = skipIds || [];
    const boxes = [];
    HSchema.placedEntities(state).forEach((it) => {
      if (skip.indexOf(it.obj.id) >= 0) return;
      boxes.push(occupiedBox(state, it.kind, it.obj));
    });
    const stepX = w + 60;
    const stepY = h + 50;
    for (let row = 0; row < 24; row++) {
      for (let col = 0; col < 8; col++) {
        /* Kırpma 0'dan değil dünya sınırından yapılır: çizimin tamamı
         * negatif bölgeye taşınmışsa yeni takım da oraya konabilmelidir. */
        const x = snapVal(clampWorld(x0 + col * stepX));
        const y = snapVal(clampWorld(y0 + row * stepY));
        const cand = { x: x, y: y, w: w, h: h };
        if (!boxes.some((b) => rectsOverlap(b, cand))) return { x: x, y: y };
      }
    }
    return { x: snapVal(clampWorld(x0)), y: snapVal(clampWorld(y0 + 24 * stepY)) };
  }

  /* Takım kurulduktan sonraki ortak son işlemler: bildirim, seçim, geri alma. */
  function finishAssembly(state, res, cableId) {
    if (!res) { toast(T('ui.diag.toast.asm.noEntry'), 'error'); return null; }

    /* Etiket kablo kimliğini taşır: art arda eklenen iki takım geçmişte
     * birleşmez, her biri ayrı Ctrl+Z adımı olur. */
    onChange('hazir-kablaj-' + cableId);

    const first = res.wires[0];
    if (first) setSelection({ type: 'wire', id: first.id });
    else setSelections(res.createdConnectors.map((c) => ({ type: 'connector', id: c.id })));

    const sig = res.wires.filter((w) => !w.shielded || w.conductorId).length;
    /* Ref Des'ler KULLANICI verisi, res.entry.name KATALOG verisidir; ikisi de
     * olduğu gibi cümlenin içine girer. */
    toast(T('ui.diag.toast.asm.added', {
      ref: res.cable.refDes, a: res.connectorA.refDes, b: res.connectorB.refDes,
      name: res.entry.name, n: res.wires.length, len: res.lengthMm
    }), null, 4600);
    /* res.notes data/cables.js'in HAZIR metnidir (başka modül) — olduğu gibi. */
    res.notes.forEach((n) => toast(n, 'warn', 6000));

    /* Bağımsız takım projeyi iki parçaya böler; bu BEKLENEN davranıştır,
     * engellenmez — kullanıcı yalnızca bilgilendirilir. */
    if (window.HDrc && HDrc.harnessGroups) {
      const groups = HDrc.harnessGroups(state);
      if (groups.length > 1) {
        toast(T('ui.diag.toast.asm.detached'), 'warn', 6500);
      }
    }
    return res;
  }

  /* Senaryo A — var olan konektörden. */
  function addReadyAssemblyFrom(connId, cableId, lengthMm) {
    const state = getState();
    const conn = HSchema.findConnector(state, connId);
    if (!conn || !window.HCables) return null;

    const box = entityBox(state, 'connector', conn);
    const spot = findFreeSpot(state, box.x + box.w + 190, box.y, CONN_W, ASM_BOX_H, [conn.id]);
    const res = HCables.createAssembly(state, {
      cableId: cableId,
      sourceConnectorId: conn.id,
      lengthMm: lengthMm,
      bx: spot.x, by: spot.y
    });
    return finishAssembly(state, res, cableId);
  }

  /* Senaryo B — boşluktan, kendi başına duran takım. */
  function addOpenCable(entryId, lengthMm, at) {
    const state = getState();
    const res = HCables.createOpenCable(state, entryId, { lengthMm: lengthMm, x: at && at.x, y: at && at.y });
    if (!res) return null;
    if (res.wires.length === 1) markNewWire(state, res.wires[0]);
    onChange('acik-uclu-kablo');
    setSelection({ type: 'wire', id: res.wires[0].id });
    fitToView();
    toast(T('ui.diag.openCable.hint'));
    return res.cable;
  }

  function addReadyAssembly(cableId, lengthMm, at) {
    const state = getState();
    if (!window.HCables) return null;
    const start = at || viewCenter();
    const spot = findFreeSpot(state, start.x, start.y, ASM_GAP + CONN_W, ASM_BOX_H, []);
    const res = HCables.createAssembly(state, {
      cableId: cableId,
      lengthMm: lengthMm,
      x: spot.x, y: spot.y,
      bx: spot.x + ASM_GAP, by: spot.y,
      gap: ASM_GAP
    });
    return finishAssembly(state, res, cableId);
  }

  /* ================= Otomatik yerleşim (auto layout) =================
   *
   * İHTİYAÇ: elle taşınan kutular zamanla dağılıyor; tek düğmeyle okunabilir
   * bir düzene dönmek isteniyor. Yerleşim KİLİT DEĞİLDİR — sonuç yalnızca
   * yeni koordinatlardır: kullanıcı hemen ardından her şeyi elle taşımaya
   * devam edebilir, tek Ctrl+Z ile de eski düzene döner.
   *
   * Her bağlı grup kendi yatay bandına yerleşir. Konektör, varsa bandın
   * başlangıcını belirler. Kayıtlı ara güzergâh noktaları aynı gruba
   * alınır. Komşu pinlerin konumu ve referans adları sütun sırasını kurar.
   * Sonuç önceki koordinatlara ve tel uçlarının kayıt sırasına bağlı değildir.
   */

  const AL_COL_GAP = 160;        /* sütunlar arası yatay boşluk */
  const AL_ROW_GAP = 40;         /* aynı sütunda kutular arası dikey boşluk */
  const AL_BAND_GAP = 120;       /* ayrı demet blokları arası dikey boşluk */
  const AL_ORIGIN_X = 80;        /* yerleşimin sol üst başlangıcı */
  const AL_ORIGIN_Y = 80;
  const AL_FREE_COLS = 6;        /* bağlantısız öğe ızgarasının sütun sayısı */
  const AL_PASSES = 4;           /* ortanca sıralamasının ileri-geri geçiş sayısı */

  /* Yerleşimde bir varlığın kapladığı alan.
   *
   * computeLayout() BİLEREK kullanılmaz: o, kutunun genişliğini pinlerin
   * hangi kenara düştüğüne — yani MEVCUT konumlara — bakarak hesaplar;
   * yerleşim ise konumları daha yeni belirleyecektir (tavuk-yumurta). Ayrıca
   * layoutCache'i doldurur, bu da saf fonksiyon olma sözünü bozardı. Onun
   * yerine konumdan bağımsız, kutunun dışına taşan etiketleri de kapsayan
   * kaba bir alan kullanılır.
   *
   * ox/oy: alanın sol üst köşesinden varlığın SAKLANAN (x,y) noktasına olan
   * kayma. Demet noktasında (x,y) merkezdir, diğerlerinde sol üst köşedir. */
  function arrangeFootprint(kind, obj) {
    if (kind === 'connector') {
      const rows = Math.max(((obj && obj.pins) || []).length, 1);
      /* +26: kutunun altındaki aksesuar satırı (fitToView de bunu ekler) */
      return { w: CONN_W, h: TITLE_H + PAD_TOP + rows * ROW_H + PAD_BOTTOM + 26, ox: 0, oy: 0 };
    }
    if (kind === 'component') return { w: COMP_W + 60, h: COMP_H + 36, ox: 30, oy: 18 };
    if (kind === 'node') {
      return { w: NODE_R * 2 + 60, h: NODE_R * 2 + 44, ox: NODE_R + 30, oy: NODE_R + 22 };
    }
    /* terminal ve bilinmeyen türler */
    return { w: TERM_W + 60, h: TERM_H + 36, ox: 30, oy: 18 };
  }

  /* Sayı dizisinin ortancası (boşsa null). */
  function medianOf(vals) {
    if (!vals.length) return null;
    const s = vals.slice().sort((a, b) => a - b);
    const m = s.length >> 1;
    return (s.length % 2) ? s[m] : (s[m - 1] + s[m]) / 2;
  }

  /* SAF HESAP — DOM'a hiç dokunmaz, state'i DEĞİŞTİRMEZ.
   *
   * Dönen değer: { varlıkId: { x, y, box: { x, y, w, h } } }
   *   x / y : varlığın SAKLANACAĞI koordinat (obj.x / obj.y ile aynı anlam)
   *   box   : o varlık için ayrılan alan — çakışma denetimi buradan yapılır.
   *
   * Boş projede boş nesne döner; tek öğeli projede de çökmez. */
  function autoArrangePositions(state) {
    const out = {};
    if (!state || !window.HSchema) return out;
    const collator = new Intl.Collator('en', { numeric: true, sensitivity: 'base' });
    const items = HSchema.placedEntities(state).sort((a, b) =>
      collator.compare(a.obj.refDes || '', b.obj.refDes || ''));
    if (!items.length) return out;

    const order = new Map();
    const info = new Map();
    items.forEach((it, i) => {
      const pins = Array.isArray(it.obj.pins) ? it.obj.pins : [];
      const pinRows = new Map(pins.map((pin, row) => [pin.id, (row - (pins.length - 1) / 2) * ROW_H]));
      order.set(it.obj.id, i);
      info.set(it.obj.id, { kind: it.kind, box: arrangeFootprint(it.kind, it.obj), pinRows });
    });

    // Physical route points contribute to grouping and depth. The schematic
    // endpoints contribute their contact order to the visible wire alignment.
    const adj = new Map(items.map(({ obj }) => [obj.id, new Set()]));
    const visible = new Map(items.map(({ obj }) => [obj.id, new Set()]));
    const ports = new Map(items.map(({ obj }) => [obj.id, new Map()]));
    function link(a, b) {
      if (a === b) return;
      adj.get(a).add(b);
      adj.get(b).add(a);
    }
    function rememberPort(end, near) {
      const { pinRows } = info.get(end.refId);
      if (!pinRows.has(end.pinId)) return;
      const byNeighbor = ports.get(end.refId);
      if (!byNeighbor.has(near)) byNeighbor.set(near, new Set());
      byNeighbor.get(near).add(pinRows.get(end.pinId));
    }

    for (const wire of state.wires || []) {
      const a = wire?.endA, b = wire?.endB;
      if (!a || !b || a.refId === b.refId || !info.has(a.refId) || !info.has(b.refId) ||
          info.get(a.refId).kind !== a.kind || info.get(b.refId).kind !== b.kind) continue;
      const path = HSchema.wirePathRefs(state, wire).filter((ref) => adj.has(ref.refId));
      for (let i = 1; i < path.length; i++) link(path[i - 1].refId, path[i].refId);
      if (path.length > 1) {
        rememberPort(a, path[1].refId);
        rememberPort(b, path[path.length - 2].refId);
      }
      visible.get(a.refId).add(b.refId);
      visible.get(b.refId).add(a.refId);
    }

    /* --- 2) Ayrı demet parçaları --- */
    const visited = new Set();
    const bands = [];      /* kablolarla birbirine bağlı parçalar */
    const loose = [];      /* hiç kablosu olmayan öğeler */
    items.forEach((it) => {
      const id = it.obj.id;
      if (visited.has(id)) return;
      visited.add(id);
      if (!adj.get(id).size) { loose.push(id); return; }
      const comp = [];
      const stackIds = [id];
      while (stackIds.length) {
        const cur = stackIds.pop();
        comp.push(cur);
        adj.get(cur).forEach((n) => {
          if (visited.has(n)) return;
          visited.add(n);
          stackIds.push(n);
        });
      }
      comp.sort((p, q) => order.get(p) - order.get(q));
      bands.push(comp);
    });

    /* Verilen düğümden BFS: en uzak düğüm ve tüm uzaklıklar. Eşit uzaklıkta
     * sabit sıradaki ilk düğüm seçilir (determinizm). */
    function farthest(from) {
      const dist = new Map([[from, 0]]);
      const q = [from];
      let best = from;
      for (let i = 0; i < q.length; i++) {
        const cur = q[i];
        const d = dist.get(cur);
        if (d > dist.get(best) || (d === dist.get(best) && order.get(cur) < order.get(best))) best = cur;
        adj.get(cur).forEach((n) => {
          if (dist.has(n)) return;
          dist.set(n, d + 1);
          q.push(n);
        });
      }
      return { node: best, dist: dist };
    }

    function columnsOf(comp) {
      const connectors = comp.filter((id) => info.get(id).kind === 'connector');
      const hub = comp.length > 3 && connectors.find((id) => adj.get(id).size === comp.length - 1);
      let root = connectors.length === 1 ? connectors[0] : hub;
      if (!root) {
        // Preserve a long horizontal spine for chained harnesses. A connector
        // at the end is preferable to a loose terminal or a mid-span branch.
        const ends = connectors.filter((id) => adj.get(id).size === 1);
        const structure = comp.filter((id) => info.get(id).kind !== 'terminal');
        const candidates = ends.length ? ends : connectors.length ? connectors : structure.length ? structure : comp;
        const fromFarEnd = farthest(farthest(candidates[0]).node).dist;
        root = candidates.reduce((best, id) => fromFarEnd.get(id) > fromFarEnd.get(best) ? id : best);
      }
      const cols = [];
      const layer = farthest(root).dist;
      comp.forEach((id) => {
        const d = layer.get(id);
        if (!cols[d]) cols[d] = [];
        cols[d].push(id);
      });
      return { cols, layer };
    }

    /* Bir sütunun yüksekliği (boşluklar dahil) */
    function colHeight(col) {
      return col.reduce((a, id, i) => a + info.get(id).box.h + (i ? AL_ROW_GAP : 0), 0);
    }

    /* Sütunu bandın dikey ortasına hizalayarak istifler; kutu merkezlerini
     * cy haritasına yazar. */
    function stackColumn(col, centerY, cy) {
      let y = centerY - colHeight(col) / 2;
      col.forEach((id) => {
        const b = info.get(id).box;
        cy.set(id, y + b.h / 2);
        y += b.h + AL_ROW_GAP;
      });
    }

    function place(id, bx, by) {
      const b = info.get(id).box;
      const sx = snapVal(bx + b.ox);
      const sy = snapVal(by + b.oy);
      out[id] = { x: sx, y: sy, box: { x: sx - b.ox, y: sy - b.oy, w: b.w, h: b.h } };
    }

    let bandTop = AL_ORIGIN_Y;

    bands.forEach((comp) => {
      const { cols, layer } = columnsOf(comp);
      const bandH = cols.reduce((a, c) => Math.max(a, colHeight(c)), 0);
      const centerY = bandTop + bandH / 2;

      const cy = new Map();
      cols.forEach((c) => stackColumn(c, centerY, cy));

      /* --- 4) Ortanca geçişleri: kesişmeleri azalt ---
       * Her sütun, komşu sütundaki bağlantı noktalarının ortancasına göre
       * yeniden sıralanır; sıra değişince istif yenilenir. Geçişler bir ileri
       * bir geri yapılır ki bilgi grafiğin iki yönünde de yayılsın. */
      for (let pass = 0; pass < AL_PASSES; pass++) {
        const fwd = (pass % 2) === 0;
        for (let k = 1; k < cols.length; k++) {
          const ci = fwd ? k : (cols.length - 1 - k);
          const ref = fwd ? ci - 1 : ci + 1;
          if (ref < 0 || ref >= cols.length) continue;
          const keyed = cols[ci].map((id) => {
            const vals = [...adj.get(id)].filter((n) => layer.get(n) === ref).map((n) => {
              const rows = ports.get(n).get(id);
              return cy.get(n) + (rows ? medianOf([...rows]) : 0);
            });
            const m = medianOf(vals);
            /* Komşusu olmayan düğüm yerinde kalsın diye kendi y'si anahtar olur. */
            return { id: id, key: (m == null ? cy.get(id) : m) };
          });
          keyed.sort((a, b) => (a.key - b.key) || (order.get(a.id) - order.get(b.id)));
          cols[ci] = keyed.map((e) => e.id);
          stackColumn(cols[ci], centerY, cy);
        }
      }

      // Reserve enough horizontal room for facing ports when a wide band
      // would otherwise force outer connections onto the top or bottom.
      const widths = cols.map((col) => Math.max(...col.map((id) => info.get(id).box.w)));
      const left = [];
      cols.forEach((col, ci) => {
        const w = widths[ci];
        let x = ci ? left[ci - 1] + widths[ci - 1] + AL_COL_GAP : AL_ORIGIN_X;
        col.forEach((id) => {
          for (const other of visible.get(id)) {
            const previous = layer.get(other);
            if (previous >= ci || (info.get(id).kind !== 'connector' &&
                info.get(other).kind !== 'connector')) continue;
            const minCenterGap = Math.abs(cy.get(id) - cy.get(other)) + 30;
            x = Math.max(x, left[previous] + widths[previous] / 2 + minCenterGap - w / 2);
          }
        });
        left[ci] = x;
        col.forEach((id) => {
          const b = info.get(id).box;
          place(id, x + (w - b.w) / 2, cy.get(id) - b.h / 2);
        });
      });

      bandTop += bandH + AL_BAND_GAP;
    });

    /* --- Bağlantısız öğeler: en altta düzenli bir ızgara --- */
    if (loose.length) {
      const cellW = loose.reduce((a, id) => Math.max(a, info.get(id).box.w), 0) + AL_COL_GAP;
      let rowTop = bandTop;
      for (let i = 0; i < loose.length; i += AL_FREE_COLS) {
        const row = loose.slice(i, i + AL_FREE_COLS);
        const rowH = row.reduce((a, id) => Math.max(a, info.get(id).box.h), 0);
        row.forEach((id, j) => place(id, AL_ORIGIN_X + j * cellW, rowTop));
        rowTop += rowH + AL_ROW_GAP;
      }
    }

    return out;
  }

  /* Alt bardaki durum satırı. app.js'teki setStatus dışa açılmadığı için
   * hedef metin düğümü doğrudan yazılır; eleman yoksa (test ortamı) sessizce
   * geçilir. */
  function setStatusText(msg) {
    const e = document.getElementById('statusText');
    if (e) e.textContent = msg;
  }

  /* Saf hesabın sonucunu kanvasa uygular. Tek onChange ile bittiği için
   * Ctrl+Z yerleşimi TEK ADIMDA geri alır. Uygulandıktan sonra hiçbir şey
   * kilitlenmez: her öğe yine elle taşınabilir. */
  function autoArrange() {
    const state = getState();
    const pos = autoArrangePositions(state);
    const ids = Object.keys(pos);
    if (!ids.length) {
      setStatusText(T('ui.diag.status.arrange.empty'));
      toast(T('ui.diag.toast.arrange.empty'), 'warn');
      return 0;
    }

    let moved = 0;
    const movedIds = new Set();
    HSchema.placedEntities(state).forEach((it) => {
      const p = pos[it.obj.id];
      if (!p) return;
      if (it.obj.x === p.x && it.obj.y === p.y) return;
      it.obj.x = p.x;
      it.obj.y = p.y;
      movedIds.add(it.obj.id);
      moved++;
    });

    if (!moved) {
      setStatusText(T('ui.diag.status.arrange.already', { n: ids.length }));
      toast(T('ui.diag.toast.arrange.already'));
      return 0;
    }

    /* ELLE KONMUŞ ARA NOKTALAR: UCU TAŞINAN kablolarda SİLİNİR.
     *
     * Ara nokta MUTLAK dünya koordinatıdır ve kullanıcı onu o günkü kutu
     * yerleşimine bakarak koymuştur. Otomatik yerleşim kutuları bambaşka bir
     * düzene taşır; nokta yerinde kalırsa hat, artık hiçbir anlamı olmayan bir
     * yere doğru uzayıp geri döner — çoğu zaman bir kutunun içinden geçer.
     *
     * REDDEDİLEN ALTERNATİFLER:
     *   · KORUMAK — sessizce bozuk güzergâh bırakır; kullanıcı önce hatanın
     *     kendisinde olduğunu sanar. Görev tanımı bunu açıkça yasaklıyor.
     *   · KUTUYLA BİRLİKTE ÖTELEMEK — bir kablonun iki ucu farklı yönlere
     *     taşınıyor; "hangi ucun ötelemesi" sorusunun doğru yanıtı yok, ve
     *     kutular arası mesafe değiştiği için ölçeklenmiş nokta da yanlış yere
     *     düşer. Yarı doğru bir güzergâh, açıkça sıfırlanmış olandan kötüdür.
     *   · SORMAK — komut zaten TEK Ctrl+Z ile tamamen geri alınabilir; geri
     *     alınabilir bir işlemin önüne onay kutusu koymak, kullanıcıyı her
     *     yerleşimde bir soruya mahkûm ederdi.
     * Karar: sil, SÖYLE (durum satırı + bildirim), tek adımda geri alınabilir
     * bırak — silme aynı onChange'e girer.
     *
     * İki ucu da yerinde kalan kablonun noktalarına DOKUNULMAZ: o güzergâh
     * hâlâ doğrudur, silmek gereksiz bir kayıp olurdu. */
    let cleared = 0;
    (state.wires || []).forEach((w) => {
      if (!waypointsOf(w).length) return;
      const a = w.endA && w.endA.refId, b = w.endB && w.endB.refId;
      if (!movedIds.has(a) && !movedIds.has(b)) return;
      if (HSchema.clearWireWaypoints(w)) cleared++;
    });

    invalidateRoutes();
    onChange('otomatik-yerlesim');
    fitToView();
    /* İki ayrı anahtar, cümle parçası birleştirmek yerine: parça birleştirme
     * Türkçede işleyen ekiyle, İngilizcede sözdizimiyle çakışır. */
    setStatusText(cleared
      ? T('ui.diag.status.arrange.doneCleared', { n: moved, c: cleared })
      : T('ui.diag.status.arrange.done', { n: moved }));
    toast(cleared
      ? T('ui.diag.toast.arrange.doneCleared', { n: moved, c: cleared })
      : T('ui.diag.toast.arrange.done', { n: moved }),
    cleared ? 'warn' : null);
    return moved;
  }

  let clearLayoutPreview = null;
  function previewAutoArrange() {
    clearLayoutPreview?.();
    if (!svg || !overlayEl || !canMeasure()) return autoArrange();
    const state = getState();
    const positions = autoArrangePositions(state);
    const stamp = JSON.stringify(positions);
    const changed = HSchema.placedEntities(state).filter(({obj}) => {
      const p = positions[obj.id];
      return p && (p.x !== obj.x || p.y !== obj.y);
    });
    if (!changed.length) return autoArrange();
    const group = el('g', { 'pointer-events': 'none' }, overlayEl);
    for (const {kind, obj} of changed) {
      const box = entityBox(state, kind, obj), target = positions[obj.id];
      const ghost = el('rect', { class: 'diagram-layout-ghost', x: box.x + target.x - obj.x,
        y: box.y + target.y - obj.y, width: box.w, height: box.h, rx: 4 }, group);
      window.HMotion?.reveal(ghost);
    }
    const bar = document.createElement('div');
    bar.className = 'diagram-layout-preview';
    const opener = document.activeElement;
    const en = window.HI18n?.getUiLang() === 'en';
    const summary = document.createElement('span');
    summary.setAttribute('role', 'status');
    summary.textContent = en ? changed.length + ' parts would move.' : changed.length + ' parça yer değiştirecek.';
    const button = (text, fn) => {
      const b = document.createElement('button');
      b.type = 'button'; b.className = 'tbtn'; b.textContent = text;
      b.addEventListener('click', fn);
      return b;
    };
    const close = () => {
      group.remove();
      bar.remove();
      clearLayoutPreview = null;
      opener?.focus?.({ preventScroll: true });
    };
    clearLayoutPreview = close;
    const apply = button(en ? 'Apply layout' : 'Yerleşimi uygula', () => {
      close();
      if (getState() !== state) return;
      if (stamp !== JSON.stringify(autoArrangePositions(state))) previewAutoArrange();
      else autoArrange();
    });
    bar.append(summary, apply, button(en ? 'Cancel' : 'Vazgeç', close));
    bar.addEventListener('keydown', event => {
      if (event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); close(); }
    });
    svg.parentNode.appendChild(bar);
    apply.focus();
    return changed.length;
  }

  /* ================= Sağ tık menüsü =================
   *
   * Menü index.html'e gömülmez; kanvasın üstünde konumlanan geçici bir DOM
   * katmanı olarak burada kurulur. Görsel dili araç çubuğundaki .dropdown-menu
   * ile aynıdır. Dışarı tıklama, Esc, tekerlek ve pencere boyutu değişimi
   * menüyü kapatır.
   */

  let ctxMenu = null;
  let ctxReturnFocus = null;
  let ctxLengthMm = 1000;

  function closeContextMenu(restoreFocus = false) {
    if (!ctxMenu) return;
    const previous = ctxReturnFocus;
    ctxReturnFocus = null;
    if (ctxMenu.parentNode) ctxMenu.parentNode.removeChild(ctxMenu);
    ctxMenu = null;
    document.removeEventListener('mousedown', onCtxOutside, true);
    document.removeEventListener('focusin', onCtxOutside, true);
    document.removeEventListener('keydown', onCtxKey, true);
    window.removeEventListener('resize', closeContextMenu);
    if (restoreFocus === true) {
      const target = previous?.isConnected ? previous : svg;
      target?.focus({ preventScroll: true });
    }
  }

  function onCtxOutside(e) {
    if (ctxMenu && ctxMenu.contains(e.target)) return;
    closeContextMenu();
  }

  /* Menüdeki seçilebilir (etkin) girdiler */
  function ctxItems() {
    if (!ctxMenu) return [];
    return Array.prototype.filter.call(
      ctxMenu.querySelectorAll('button.dropdown-item'), (b) => !b.disabled);
  }

  /* Klavye: Esc kapatır, ok tuşları gezinir, Enter çalıştırır.
   * Uzunluk kutusundayken ok tuşları sayıyı değiştirsin diye metin alanında
   * gezinme devralınmaz. */
  function onCtxKey(e) {
    if (!ctxMenu || !ctxMenu.contains(e.target)) return;
    if (e.key !== 'Tab') e.stopPropagation();
    if (e.key === 'Escape') {
      e.preventDefault();
      closeContextMenu(true);
      return;
    }
    if (e.key === 'ArrowLeft' && !isTypingTarget(e.target)) {
      const back = ctxMenu.querySelector('.ctx-back');
      if (back) {
        e.preventDefault();
        e.stopPropagation();
        back.click();
      }
      return;
    }
    if (isTypingTarget(e.target)) return;

    const items = ctxItems();
    if (!items.length) return;
    const idx = items.indexOf(document.activeElement);

    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      e.stopPropagation();
      const dir = e.key === 'ArrowDown' ? 1 : -1;
      const next = idx < 0
        ? items[dir > 0 ? 0 : items.length - 1]
        : items[(idx + dir + items.length) % items.length];
      if (next) next.focus();
      return;
    }
    if (e.key === 'Home' || e.key === 'End') {
      e.preventDefault();
      e.stopPropagation();
      items[e.key === 'Home' ? 0 : items.length - 1].focus();
      return;
    }
    if ((e.key === 'Enter' || e.key === ' ') && idx >= 0) {
      e.preventDefault();
      e.stopPropagation();
      items[idx].click();
    }
  }

  function ctxEl(tag, cls, text) {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }

  /* ================= Menü satırı simgeleri =================
   *
   * Simgeler BURADA ÇİZİLMEZ: uygulamanın tek simge seti render/icons.js'tir
   * (HIcons) ve üst menü ile araç çubuğu zaten onu kullanıyor. İkinci bir set,
   * aynı komutun menüde ve araç çubuğunda farklı görünmesiyle biterdi.
   *
   * EŞLEME TABLOSU NEDEN AYRI BİR SABİT: adı satırın içine gömmek, bir yazım
   * hatasının SESSİZCE boş kutu çizmesi demekti (HIcons.svg bilinmeyen adda ''
   * döndürür). Tablo tek yerde durunca test, kullanılan HER adın HIcons'ta
   * gerçekten var olduğunu tek bakışta doğrulayabiliyor.
   *
   * KARŞILIĞI OLMAYAN SATIR SİMGESİZ KALIR — bilerek. Yanlış simge
   * simgesizlikten kötüdür: kullanıcı satırı okumadan simgeye göre seçer ve
   * yanlış komutu çalıştırır. Aşağıda BİLEREK boş bırakılanlar ve sebepleri:
   *   · Çoğalt / Seçilenleri Çoğalt — sette "kopyala" simgesi yok.
   *   · Uçları Yer Değiştir — "takas" simgesi yok; undo/redo okları bu işi
   *     anlatmaz, üstelik geri almayla karıştırılır.
   *   · Gruptan Çıkar — `link` "bağla" demek, yani TERSİ.
   *   · Denetçide Düzenle — `id` denetçinin "Kimlik" BÖLÜMÜNÜN simgesi,
   *     denetçinin kendisinin değil.
   *   · Otomatik Yerleşim — `grid` kanvas ızgarası anahtarıdır; yerleşim
   *     komutuna takmak iki farklı şeyi aynı simgeyle gösterirdi.
   *   · Tümünü Seç — karşılığı yok.
   *   · Damar grubu komutları — etiketleri veriden geliyor, güvenilir
   *     eşleme kurulamaz.
   */
  const CTX_ICON = {
    fit: 'fit',                    /* Ekrana Sığdır — araç çubuğundaki komutun aynısı */
    del: 'trash',                  /* Sil — araç çubuğunda da trash */
    search: 'search',              /* Ara… — araç çubuğundaki arama */
    addConnector: 'connector',
    addTerminal: 'terminal',
    addNode: 'node',
    addComponent: 'component',
    library: 'library',            /* Kütüphaneden Uygula — kütüphane paneliyle aynı */
    readyAssembly: 'wire',         /* Hazır Kablaj Ekle — eklenen şey bir kablodur */
    /* "Aynı Adı Yay" ve "Netteki Kabloları Seç" ikisi de ELEKTRİKSEL NET
     * üzerinde iş yapar; `net` simgesi tam olarak onu gösteriyor. */
    propagate: 'net',
    selectNet: 'net',
    trace: 'assembly',
    pins: 'connector',
    identity: 'id'
  };

  /* opts.keepOpen: menüyü kapatmadan çalıştırır. Sayfa değiştiren girdiler
   * (katalog listesi, geri) bunu kullanır; menü kapatılsaydı sayfa DOM'dan
   * kopmuş bir eleman üzerine kurulur ve hiç görünmezdi.
   *
   * opts.icon:  HIcons adı (CTX_ICON üzerinden verilir).
   * opts.plain: satır ALT SAYFAYA aittir (katalog / tip listesi / ‹ Geri).
   *   Bunlar komut değil GEZİNMEdir, simge almazlar — ve simge sütunu da
   *   almazlar: yüzlerce katalog satırının hepsinde boş bir sütun tutmak
   *   yalnızca yeri daraltırdı, üstelik kütüphane satırlarının (.ctx-lib)
   *   uyum rozeti mutlak konumlu ve o düzen bozulmamalı. */
  function ctxItem(label, hint, onPick, opts) {
    const plain = !!(opts && opts.plain);
    const b = ctxEl('button', 'dropdown-item' + (plain ? '' : ' ctx-row'));
    b.type = 'button';

    if (plain) {
      b.appendChild(ctxEl('span', null, label));
      if (hint) b.appendChild(ctxEl('span', 'ctx-item-hint', hint));
    } else {
      /* Simge sütunu HER komut satırında vardır, simge olmasa bile: aksi
       * hâlde simgeli ve simgesiz satırların metinleri farklı yerden başlar
       * ve liste tırtıklı görünür. */
      const ico = ctxEl('span', 'ctx-icon');
      const name = opts && opts.icon;
      if (name && window.HIcons && HIcons.has(name)) {
        /* data-icon, üst çubuğun (app.js applyIcons) kullandığı sözleşmenin
         * aynısı — hangi satırın hangi simgeyi istediği DOM'dan okunabilir
         * kalsın diye yazılır; testin yazım hatasını yakalaması buna dayanır. */
        ico.setAttribute('data-icon', name);
        ico.innerHTML = HIcons.svg(name);
      }
      b.appendChild(ico);

      const txt = ctxEl('span', 'ctx-text');
      txt.appendChild(ctxEl('span', 'ctx-label', label));
      if (hint) txt.appendChild(ctxEl('span', 'ctx-item-hint', hint));
      b.appendChild(txt);
    }

    if (opts?.primary) b.classList.add('ctx-primary');
    if (opts?.keepOpen && !plain) {
      const arrow = ctxEl('span', 'ctx-subpage-arrow', '›');
      arrow.setAttribute('aria-hidden', 'true');
      b.appendChild(arrow);
    }
    if (opts && opts.title) b.title = opts.title;
    if (opts && opts.disabled) {
      b.disabled = true;
      b.classList.add('ctx-disabled');
      return b;
    }
    b.addEventListener('click', () => {
      if (!(opts && opts.keepOpen)) closeContextMenu(true);
      onPick();
    });
    return b;
  }

  function ctxTarget(body, title, detail) {
    const head = ctxEl('header', 'ctx-target');
    head.appendChild(ctxEl('strong', 'ctx-target-title', title));
    if (detail) head.appendChild(ctxEl('span', 'ctx-target-detail', detail));
    body.appendChild(head);
  }

  function ctxSection(body, id) {
    body.appendChild(ctxEl('div', 'ctx-section', T('ui.diag.ctx.section.' + id)));
  }

  function ctxCatalogPage(body, opts) {
    ctxTarget(body, opts.title || T('ui.diag.ctx.asm.title'));
    const label = ctxEl('label', 'ctx-len-row');
    label.appendChild(ctxEl('span', null, T('ui.diag.ctx.len')));
    const length = document.createElement('input');
    length.type = 'number';
    length.min = '1';
    length.max = String(Number.MAX_SAFE_INTEGER);
    length.step = '1';
    length.required = true;
    length.value = String(ctxLengthMm);
    label.appendChild(length);
    body.appendChild(label);

    const pick = (id) => {
      const mm = Number(length.value);
      if (!Number.isSafeInteger(mm) || mm < 1) {
        length.reportValidity();
        length.focus();
        return;
      }
      ctxLengthMm = mm;
      closeContextMenu(true);
      opts.pick(id, mm);
    };

    if (opts.recommended) {
      const e = HCables.findById(opts.recommended);
      if (e) {
        body.appendChild(ctxEl('div', 'dropdown-head', T('ui.diag.ctx.asm.recommended')));
        /* e.name ve HCables.categoryLabel KATALOG verisidir — çevrilmez. */
        body.appendChild(ctxItem(e.name, T('ui.diag.ctx.asm.cores', { n: e.conductorCount }),
          () => pick(e.id), { plain: true, keepOpen: true }));
        body.appendChild(ctxEl('div', 'dropdown-sep'));
      }
    }

    HCables.categories().forEach((cat) => {
      const list = HCables.byCategory(cat).filter((e) => e.id !== opts.recommended);
      if (!list.length) return;
      body.appendChild(ctxEl('div', 'dropdown-head', HCables.categoryLabel(cat)));
      list.forEach((e) => {
        const asm = HCables.assembliesForCable(e.id)[0];
        const lib = asm && window.HLibrary ? HLibrary.findById(asm.connectorId) : null;
        body.appendChild(ctxItem(e.name,
          lib ? T('ui.diag.ctx.asm.coresEnds', { n: e.conductorCount, name: lib.name })
            : T('ui.diag.ctx.asm.cores', { n: e.conductorCount }),
          () => pick(e.id), { plain: true, keepOpen: true }));
      });
    });
  }

  /* Menüyü kurar ve ekranda konumlandırır. */
  function openContextMenu(clientX, clientY, hit) {
    closeContextMenu();
    closeWarnPopup();              /* iki geçici katman üst üste durmasın */
    const state = getState();
    const menu = ctxEl('div', 'ctx-menu');
    menu.setAttribute('role', 'dialog');
    menu.setAttribute('aria-label', T('ui.diag.ctx.actions'));
    menu.tabIndex = -1;
    const active = document.activeElement;
    ctxReturnFocus = !active || active === document.body ? svg : active;
    ctxMenu = menu;

    /* Menüyü tıklama noktasına yerleştirir, ekran dışına taşmasını engeller.
     * Sayfa değişince menünün boyu değiştiği için HER SAYFADA yeniden çağrılır;
     * yoksa uzun katalog listesi pencerenin altından taşar. */
    const place = () => {
      if (!menu.parentNode) return;
      menu.style.left = '0px';
      menu.style.top = '0px';
      const r = menu.getBoundingClientRect();
      const left = Math.max(6, Math.min(clientX, window.innerWidth - (menu.offsetWidth || r.width) - 6));
      const top = Math.max(6, Math.min(clientY, window.innerHeight - (menu.offsetHeight || r.height) - 6));
      menu.style.left = left + 'px';
      menu.style.top = top + 'px';
      menu.style.transformOrigin = (left < clientX ? 'right' : 'left') + ' ' + (top < clientY ? 'bottom' : 'top');
    };

    /* Menü içeriği iki "sayfa" arasında geçiş yapabilir (kök / katalog). */
    const showPage = (builder) => {
      menu.innerHTML = '';
      builder(menu);
      menu.scrollTop = 0;
      place();
      if (ctxMenu === menu) (ctxItems()[0] || menu).focus({ preventScroll: true });
    };

    const backRow = (body) => {
      const back = ctxItem(T('ui.diag.ctx.back'), null, () => showPage(rootPage), { keepOpen: true, plain: true });
      back.classList.add('ctx-back');
      body.appendChild(back);
    };

    const catalogPage = (opts) => showPage((body) => {
      backRow(body);
      ctxCatalogPage(body, opts);
    });

    /* Tip listesi alt sayfası (terminal / nokta / eleman tipleri) */
    const typePage = (opts) => showPage((body) => {
      backRow(body);
      ctxTarget(body, opts.title);
      /* Tip adları core/schema.js'in verisidir; İngilizce karşılığı orada
       * tanımlıysa labelIn onu verir, değilse Türkçesine düşer. Buraya
       * kopyalanmaz — iki kopya ayrışır. */
      const lang = uiLang();
      (opts.list || []).forEach((t) => {
        const name = HSchema.labelIn ? HSchema.labelIn(opts.list, t.id, lang) : t.tr;
        body.appendChild(ctxItem(name, opts.hint || null, () => opts.pick(t.id), { plain: true }));
      });
    });

    const openInspector = (sel) => {
      if (!isSelected(sel.type, sel.id) || selections.length > 1) setSelection(sel);
      const inspector = document.getElementById('inspector');
      const control = inspector?.querySelector('input:not([disabled]), select:not([disabled]), textarea:not([disabled])');
      control?.focus();
    };

    const addInspectorRow = (body, sel) => {
      body.appendChild(ctxItem(T('ui.diag.ctx.inspector'), null, () => {
        if (sel.type === 'connector' && window.HInspector?.openConnectorSection?.(sel.id, 'identity')) return;
        openInspector(sel);
      }, { icon: CTX_ICON.identity }));
    };

    /* --- Ortak bölümler --- */

    const addGroupCommands = (body, wireIds) => {
      const cmds = groupCommands(state, wireIds);
      if (!cmds.length) return false;
      body.appendChild(ctxEl('div', 'dropdown-head', T('ui.diag.ctx.group.head', { n: wireIds.length })));
      cmds.forEach((c) => {
        body.appendChild(ctxItem(c.label, c.ok ? null : c.reason,
          () => createWireGroup(c.type, wireIds),
          { disabled: !c.ok, title: c.reason }));
      });
      if (window.HCables && HCables.ribbonFromWires) body.appendChild(ctxItem(T('ui.diag.ribbon.make'), null, () => {
        const res = HCables.ribbonFromWires(state, wireIds);
        if (!res.ok) { toast(res.reason, 'warn'); return; }
        onChange('serit-kablo-olustur');
      }));
      return true;
    };

    const addFitRow = (body) => {
      ctxSection(body, 'view');
      body.appendChild(ctxItem(T('ui.diag.ctx.fit'), 'Ctrl+0', () => fitToView(), { icon: CTX_ICON.fit }));
    };

    const addDeleteRow = (body, sel, label) => {
      const del = ctxItem(label || T('ui.diag.ctx.del'), null, () => {
        if (sel) setSelections(sel);
        const n = deleteSelection();
        if (n) toast(n > 1 ? T('ui.diag.toast.del.n', { n: n }) : T('ui.diag.toast.del.one'));
      }, { icon: CTX_ICON.del });
      del.classList.add('ctx-danger');
      body.appendChild(del);
    };

    /* --- "Aynı Adı Yay" (pin noktasına sağ tık) ---
     *
     * Karar core/pinpropagate.js'te verilir; buradaki iş yalnızca SAYIYI
     * göstermek ve ÇAKIŞMA varsa onay almaktır. Kaç uca yazılacağı satırın
     * altında peşinen yazar: kullanıcı, tıklamadan önce işlemin büyüklüğünü
     * görmelidir — geri alınabilir olması yeterli değil, şaşırtmamalı. */
    const runPropagate = (end, p) => {
      let overwrite = false;
      if (p.conflicts.length) {
        /* c.label ve c.current KULLANICI verisidir (uç adı, mevcut sinyal adı):
         * onay kutusunda da olduğu gibi görünmelidir. */
        const shown = p.conflicts.slice(0, 8)
          .map((c) => '  · ' + c.label + '  →  "' + c.current + '"').join('\n');
        overwrite = window.confirm(
          T('ui.diag.confirm.prop.head', { n: p.conflicts.length }) + '\n\n' + shown +
          (p.conflicts.length > 8 ? '\n  … (+' + (p.conflicts.length - 8) + ')' : '') +
          '\n\n' + T('ui.diag.confirm.prop.overwrite', { sig: p.signal }) + '\n' +
          T('ui.diag.confirm.prop.no', { n: p.targets.length }));
        if (!overwrite && !p.targets.length) { toast(T('ui.diag.toast.prop.none')); return; }
      }
      const n = HPinPropagate.apply(getState(), end, { overwrite: overwrite });
      if (!n) { toast(T('ui.diag.toast.prop.noTarget')); return; }
      onChange('pin-adi-yay');
      toast(T('ui.diag.toast.prop.done', { n: n, sig: p.signal }));
    };

    const addPropagateRow = (body, end) => {
      if (!end || !window.HPinPropagate) return;
      let p = null;
      try { p = HPinPropagate.preview(state, end); } catch (e) { p = null; }
      if (!p) return;

      /* Yapılamıyorsa satır GİZLENMEZ, sebebiyle birlikte sönük gösterilir:
       * "önce ad girin" bilgisi, komutun hiç görünmemesinden yararlıdır. */
      if (!p.ok) {
        /* p.reason core/pinpropagate.js'in HAZIR gerekçesidir (başka modül). */
        body.appendChild(ctxItem(T('ui.diag.ctx.prop'), p.reason, () => {},
          { icon: CTX_ICON.propagate, disabled: true, title: p.reason }));
        return;
      }
      const bits = [T('ui.diag.ctx.prop.targets', { n: p.targets.length })];
      if (p.conflicts.length) bits.push(T('ui.diag.ctx.prop.conflicts', { n: p.conflicts.length }));
      if (p.sameName.length) bits.push(T('ui.diag.ctx.prop.same', { n: p.sameName.length }));
      if (p.skipped.length) bits.push(T('ui.diag.ctx.prop.skipped', { n: p.skipped.length }));
      /* Dallanma noktasında durulduysa söylenir; yoksa kullanıcı eksik yayma
       * sanır (bkz. core/pinpropagate.js "DALLANMA NOKTASI YAYMAYI DURDURUR"). */
      if (p.stoppedAtBreakout.length) {
        /* Dallanma noktalarının Ref Des'leri KULLANICI verisidir. */
        bits.push(T('ui.diag.ctx.prop.stopped', { list: p.stoppedAtBreakout.join(', ') }));
      }
      const nothing = !p.targets.length && !p.conflicts.length;
      body.appendChild(ctxItem(
        T('ui.diag.ctx.prop.named', { sig: p.signal }),
        bits.join(' · '),
        () => runPropagate(end, p),
        {
          icon: CTX_ICON.propagate,
          disabled: nothing,
          title: nothing
            ? T('ui.diag.ctx.prop.nothing')
            : T('ui.diag.ctx.prop.title', { src: p.source.label })
        }));
    };

    const rootPage = (body) => {
      const wireIds = selectedWireIds();
      const entitySel = selections.filter((s) => s.type !== 'wire');
      const multi = selections.length > 1;

      /* Boşlukta ekleme komutları kullanılabilir; seçim korunur. */
      if (multi && hit) {
        ctxTarget(body, T('ui.diag.ctx.sel.head', { n: selections.length }),
          wireIds.length ? T('ui.diag.ctx.sel.head.wires', { n: wireIds.length }).trim() : '');
        if (wireIds.length >= 2) addGroupCommands(body, wireIds);
        if (entitySel.length) {
          body.appendChild(ctxItem(T('ui.diag.ctx.dup.multi'),
            T('ui.diag.ctx.dup.multi.hint', { n: entitySel.length }), () => {
              const n = duplicateEntities(entitySel);
              if (n) toast(T('ui.diag.toast.dup.n', { n: n }));
            }));
        }
        addFitRow(body);
        addDeleteRow(body, null, T('ui.diag.ctx.del.multi'));
        return;
      }

      /* --- Kablo üzerinde --- */
      if (hit && hit.type === 'wire') {
        const w = HSchema.findWire(state, hit.id);
        if (!w) { closeContextMenu(); return; }
        const endA = HSchema.endpointInfo(state, w.endA).short;
        const endB = HSchema.endpointInfo(state, w.endB).short;
        ctxTarget(body, HSchema.computeWireLabel(state, w), endA + ' ↔ ' + endB);
        const crossing = closestCrossing(state, w, toWorld({ clientX, clientY }));
        if (crossing) {
          const en = window.HI18n?.getUiLang() === 'en';
          body.appendChild(ctxItem(en ? 'Inspect wire crossing' : 'Tel kesişimini büyüt',
            HSchema.computeWireLabel(state, crossing.other), () => {
              centerOn({ x: crossing.x, y: crossing.y, w: 0, h: 0 }, 1.4, true);
              crossingFocus?.remove();
              crossingFocus = el('circle', { class: 'diagram-crossing-marker',
                cx: crossing.x, cy: crossing.y, r: 12 / view.zoom }, overlayEl);
              setStatusText(en ? 'Independent crossing · no common junction at this point'
                : 'Bağımsız geçiş · Bu noktada ortak bağlantı yok');
              window.HMotion?.reveal(crossingFocus);
            }));
        }
        if (window.HApp?.editWireStrip) {
          const uiLang = window.HI18n?.getUiLang();
          body.appendChild(ctxItem(uiLang === 'en' ? 'Edit strip lengths' : 'Soyma boylarını düzenle',
            null, () => HApp.editWireStrip(w.id), { primary: true }));
        }
        if (window.HApp?.openConnectionTrace) {
          body.appendChild(ctxItem(T('ui.diag.ctx.trace'), null,
            () => HApp.openConnectionTrace(w.id), { icon: CTX_ICON.trace, primary: true }));
        }
        if (window.HApp?.openWireJourney) body.appendChild(ctxItem(
          window.HI18n?.getUiLang() === 'en' ? 'Wire walkthrough' : 'Çizimden tezgâha tel izi',
          null, () => HApp.openWireJourney(w.id)));
        addInspectorRow(body, { type: 'wire', id: w.id });

        /* Netteki kabloları topluca seç. Net tanımı olarak EKRANDAKİ net
         * (netsOf / buildNets) kullanılır, core/drc.js'inki değil: kullanıcı
         * seçimin, "Netleri Vurgula" ile sarıya boyanan kümenin AYNISI
         * olmasını bekler. İki farklı "net" göstermek, hangisinin doğru
         * olduğu sorusunu doğururdu. */
        const wireNet = (() => {
          const info = netsOf(state);
          const id = info.byWire[w.id];
          const n = id ? info.nets[id] : null;
          return n ? Array.from(n.wires) : [w.id];
        })();
        body.appendChild(ctxItem(T('ui.diag.ctx.selectNet'),
          T('ui.diag.ctx.selectNet.hint', { n: wireNet.length }),
          () => {
            setSelections(wireNet.map((id) => ({ type: 'wire', id: id })));
            toast(T('ui.diag.toast.netSelected', { n: wireNet.length }));
          },
          {
            icon: CTX_ICON.selectNet,
            disabled: wireNet.length < 2,
            title: wireNet.length < 2
              ? T('ui.diag.ctx.selectNet.alone')
              : T('ui.diag.ctx.selectNet.title')
          }));
        /* --- Güzergâh (ara noktalar) ---
         * Sürükleme tutamakları seçili kabloda zaten görünüyor; menü satırı
         * onları KEŞFEDİLEBİLİR kılmak ve "sıfırla" yolunu açmak için var —
         * kullanıcı elle bozduğunu geri alabilmeli. */
        ctxSection(body, 'route');
        const wpCount = waypointsOf(w).length;
        body.appendChild(ctxItem(T('ui.diag.ctx.wp.add'),
          wpCount ? T('ui.diag.ctx.wp.add.has', { n: wpCount }) : T('ui.diag.ctx.wp.add.none'),
          () => addWaypointAt(w.id, toWorld({ clientX: clientX, clientY: clientY })),
          { title: T('ui.diag.ctx.wp.add.title') }));
        body.appendChild(ctxItem(T('ui.diag.ctx.wp.reset'),
          wpCount ? T('ui.diag.ctx.wp.reset.has', { n: wpCount }) : T('ui.diag.ctx.wp.reset.none'),
          () => {
            const n = resetWireRoute([w.id]);
            if (n) toast(T('ui.diag.toast.routeReset'));
          },
          {
            disabled: !wpCount,
            title: wpCount ? T('ui.diag.ctx.wp.reset.title') : T('ui.diag.ctx.wp.reset.empty')
          }));

        ctxSection(body, 'ends');
        ['endA', 'endB'].forEach((side) => body.appendChild(ctxItem(
          (side === 'endA' ? 'A · ' : 'B · ') + T('ui.diag.reconnect.label'),
          HSchema.endpointInfo(state, w[side]).short, () => startReconnect(w.id, side))));
        body.appendChild(ctxItem(T('ui.diag.ctx.swapEnds'), null, () => {
          HSchema.swapWireEnds(w);
          onChange('uc-degistir');
        }));

        const inGroups = HSchema.groupsOfWire(state, w.id);
        if (inGroups.length) {
          for (const group of inGroups) if (window.HApp?.editGroupCover) {
            const en = window.HI18n?.getUiLang() === 'en';
            body.appendChild(ctxItem((en ? 'Shared covering · ' : 'Ortak kaplama · ') + group.refDes,
              null, () => HApp.editGroupCover(w.id, group.id)));
          }
          /* Grup Ref Des'leri KULLANICI verisi — ipucunda olduğu gibi. */
          body.appendChild(ctxItem(T('ui.diag.ctx.ungroup'),
            inGroups.map((g) => g.refDes).join(', '),
            () => detachWireFromGroups(w.id)));
        }
        addFitRow(body);
        addDeleteRow(body, [{ type: 'wire', id: w.id }]);
        return;
      }

      /* --- Konektör üzerinde --- */
      if (hit && hit.type === 'connector') {
        const conn = HSchema.findConnector(state, hit.id);
        if (!conn) { closeContextMenu(); return; }
        const title = [conn.refDes, conn.name].filter(Boolean).join(' · ');
        const pins = conn.pins.filter((pin) => !pin.isShell).length;
        const detail = hit.end
          ? HSchema.endpointInfo(state, hit.end).label
          : [conn.partNumber, T('ui.diag.ctx.pinCount', { n: pins })].filter(Boolean).join(' · ');
        ctxTarget(body, title, detail);
        const sel = { type: 'connector', id: conn.id };

        body.appendChild(ctxItem(T(hit.end ? 'ui.diag.ctx.openPin' : 'ui.diag.ctx.openPins'), null, () => {
          const opened = hit.end
            ? window.HInspector?.openConnectorPin?.(conn.id, hit.end.pinId)
            : window.HInspector?.openConnectorSection?.(conn.id, 'pins');
          if (!opened) openInspector(sel);
        }, { icon: CTX_ICON.pins, primary: true }));
        if (hit.end) {
          body.appendChild(ctxItem(T('ui.diag.ctx.drawFromPin'), null,
            () => startWireAt(hit.end), { icon: CTX_ICON.readyAssembly }));
          addPropagateRow(body, hit.end);
          ctxSection(body, 'connector');
        }
        addInspectorRow(body, sel);
        if (window.HApp?.changeAssemblyOrientation) {
          const en = window.HI18n?.getUiLang() === 'en';
          body.appendChild(ctxItem(en ? 'Assembly orientation' : 'Montaj yönü', null,
            () => typePage({
              title: en ? 'Assembly orientation' : 'Montaj yönü',
              list: [
                { id: 'left', tr: 'Sol', en: 'Left' }, { id: 'right', tr: 'Sağ', en: 'Right' },
                { id: 'up', tr: 'Yukarı', en: 'Up' }, { id: 'down', tr: 'Aşağı', en: 'Down' },
                { id: 'auto', tr: 'Otomatik', en: 'Automatic' }
              ],
              pick: value => HApp.changeAssemblyOrientation(conn, value)
            }), { keepOpen: true }));
        }
        body.appendChild(ctxItem(T('ui.diag.ctx.lib'), T('ui.diag.ctx.lib.hint'),
          () => HInspector.openLibraryPicker(conn.id),
          { icon: CTX_ICON.library, disabled: !window.HInspector?.openLibraryPicker }));
        if (conn.libraryId && window.HLibrary?.findById(conn.libraryId) && window.HApp?.openLibrary) {
          body.appendChild(ctxItem(T('ui.diag.ctx.libraryShow'), null,
            () => HApp.openLibrary('connectors', conn.libraryId), { icon: CTX_ICON.library }));
        }

        if (window.HCables) {
          const asm = HCables.readyAssemblyFor(conn.libraryId);
          const rec = asm && HCables.findById(asm.cableId);
          body.appendChild(ctxEl('div', 'dropdown-sep'));
          body.appendChild(ctxItem(T('ui.diag.ctx.asm.pick'),
            rec ? rec.name : T('ui.diag.ctx.asm.pick.hint'),
            () => catalogPage({
              title: T('ui.diag.ctx.asm.page', { ref: conn.refDes }),
              recommended: rec?.id,
              pick: (id, mm) => addReadyAssemblyFrom(conn.id, id, mm)
            }), { keepOpen: true, icon: CTX_ICON.readyAssembly }));
        }
        body.appendChild(ctxItem(T('ui.diag.ctx.dup'), T('ui.diag.ctx.dup.hint'), () => {
          if (duplicateEntities([sel])) toast(T('ui.diag.toast.dup.conn'));
        }));
        addFitRow(body);
        addDeleteRow(body, [sel]);
        return;
      }

      /* --- Terminal / nokta / eleman üzerinde --- */
      if (hit) {
        const obj = HSchema.findEntity(state, hit.type, hit.id);
        /* Tür adı core/schema.js'ten O DİLDE okunur (kindLabelIn). */
        ctxTarget(body,
          (HSchema.kindLabelIn ? HSchema.kindLabelIn(hit.type, uiLang()) : (HSchema.KIND_LABELS[hit.type] || ''))
          + (obj ? ' · ' + obj.refDes : ''));
        const sel = { type: hit.type, id: hit.id };
        if (hit.type === 'node') {
          const linked = HSchema.wiresAtEntity(state, 'node', obj.id);
          if (linked.length > 1) {
            const en = window.HI18n?.getUiLang() === 'en';
            body.appendChild(ctxItem(en ? 'Inspect junction' : 'Bağlantı noktasını büyüt',
              linked.map(wire => HSchema.computeWireLabel(state, wire)).join(' · '), () => {
                focusEntity(sel, { attention: true, minZoom: 1.45 });
                const physical = HSchema.isPhysicalNode(obj);
                setStatusText(physical ? (en ? 'Recorded physical junction' : 'Kayıtlı fiziksel bağlantı')
                  : (en ? 'Recorded drawing node' : 'Kayıtlı çizim noktası'));
              }));
          }
        }
        addInspectorRow(body, sel);
        /* Terminal ve eleman bacağı da birer uçtur; onların sinyal adı da
         * aynı net üzerinden yayılabilir (demet noktalarının adı yoktur —
         * addPropagateRow onları sönük satırla ve gerekçesiyle karşılar). */
        if (hit.end) {
          addPropagateRow(body, hit.end);
          body.appendChild(ctxEl('div', 'dropdown-sep'));
        }
        body.appendChild(ctxItem(T('ui.diag.ctx.dup'), T('ui.diag.ctx.dup.hint'), () => {
          if (duplicateEntities([{ type: hit.type, id: hit.id }])) toast(T('ui.diag.toast.dup.item'));
        }));
        addFitRow(body);
        addDeleteRow(body, [sel]);
        return;
      }

      /* --- Boşluk --- */
      const point = toWorld({ clientX, clientY });
      const at = { x: snapVal(clampWorld(point.x)), y: snapVal(clampWorld(point.y)) };
      ctxTarget(body, T('ui.diag.ctx.canvas'));
      ctxSection(body, 'add');
      if (window.HConnectorPicker) body.appendChild(ctxItem(HConnectorPicker.t('add'), null,
        () => addLibraryConnector(at), { icon: CTX_ICON.library, primary: true }));
      body.appendChild(ctxItem(T('ui.diag.ctx.manualConnector'), null,
        () => { addConnector(at); toast(T('ui.diag.toast.connAdded')); }, { icon: CTX_ICON.addConnector }));
      body.appendChild(ctxItem(T('ui.diag.ctx.addTerminal'), T('ui.diag.ctx.addTerminal.hint'),
        () => typePage({
          title: T('ui.diag.ctx.terminalTypes'),
          list: HSchema.TERMINAL_TYPES,
          pick: (id) => { addTerminal(id, at); toast(T('ui.diag.toast.termAdded')); }
        }), { keepOpen: true, icon: CTX_ICON.addTerminal }));
      body.appendChild(ctxItem(T('ui.diag.ctx.addNode'), T('ui.diag.ctx.addNode.hint'),
        () => typePage({
          title: T('ui.diag.ctx.nodeTypes'),
          list: HSchema.NODE_TYPES,
          pick: (id) => { addNode(id, at); toast(T('ui.diag.toast.nodeAdded')); }
        }), { keepOpen: true, icon: CTX_ICON.addNode }));
      body.appendChild(ctxItem(T('ui.diag.ctx.addComponent'), T('ui.diag.ctx.addComponent.hint'),
        () => typePage({
          title: T('ui.diag.ctx.componentTypes'),
          list: HSchema.COMPONENT_TYPES,
          pick: (id) => { addComponent(id, at); toast(T('ui.diag.toast.compAdded')); }
        }), { keepOpen: true, icon: CTX_ICON.addComponent }));
      if (window.HCables) {
        body.appendChild(ctxItem(T('ui.diag.openCable.add'), T('ui.diag.openCable.hint'),
          () => catalogPage({
            title: T('ui.diag.openCable.add'),
            pick: (id, mm) => addOpenCable(id, mm, at)
          }), { keepOpen: true, icon: CTX_ICON.readyAssembly }));
        body.appendChild(ctxItem(T('ui.diag.ctx.asm.pick'),
          T('ui.diag.ctx.asm.free.hint'),
          () => catalogPage({
            title: T('ui.diag.ctx.asm.title'),
            pick: (id, mm) => addReadyAssembly(id, mm, at)
          }), { keepOpen: true, icon: CTX_ICON.readyAssembly }));
      }
      ctxSection(body, 'view');
      /* Araç çubuğundaki "Otomatik Yerleşim" düğmesiyle aynı komut. */
      body.appendChild(ctxItem(T('ui.diag.ctx.autoArrange'), 'Ctrl+L', () => previewAutoArrange()));
      body.appendChild(ctxItem(T('ui.diag.ctx.selectAll'), 'Ctrl+A', () => { selectAll(); }));
      body.appendChild(ctxItem(T('ui.diag.ctx.fit'), 'Ctrl+0', () => fitToView(), { icon: CTX_ICON.fit }));
      /* Arama katmanının ikinci giriş yolu; araç çubuğuna düğme eklenmedi. */
      if (window.HApp && HApp.openSearch) {
        body.appendChild(ctxItem(T('ui.diag.ctx.search'), 'Ctrl+F', () => HApp.openSearch(), { icon: CTX_ICON.search }));
      }
    };

    document.body.appendChild(menu);
    showPage(rootPage);

    if (ctxMenu !== menu) return;
    document.addEventListener('mousedown', onCtxOutside, true);
    document.addEventListener('focusin', onCtxOutside, true);
    document.addEventListener('keydown', onCtxKey, true);
    window.addEventListener('resize', closeContextMenu);
  }

  /* Olayın hangi varlığın üstünde olduğunu SVG grubundan çözer. */
  const CTX_HIT_MAP = [
    ['g.conn-group', 'connector'],
    ['g.term-group', 'terminal'],
    ['g.node-group', 'node'],
    ['g.comp-group', 'component'],
    ['g.wire-group', 'wire']
  ];

  /* 'kind:refId:pinId' -> { kind, refId, pinId }. Anahtarı endKey() üretir;
   * varlık ve pin kimlikleri iki nokta içermediği için düz bölme yeterlidir. */
  function endFromKey(key) {
    const p = String(key || '').split(':');
    if (p.length < 2 || !p[0] || !p[1]) return null;
    return { kind: p[0], refId: p[1], pinId: p[2] || undefined };
  }

  function hitFromEvent(e) {
    const t = e.target;
    if (!t || typeof t.closest !== 'function') return null;

    /* PİN NOKTASI: menüde uca özel komutlar (ör. "Aynı Adı Yay") çıkabilsin
     * diye ayrıca çözülür. Dönen isabet yine VARLIK isabetidir — seçim,
     * çoğaltma ve silme satırları hiç değişmeden çalışmaya devam etsin diye;
     * uç bilgisi yanına `end` alanı olarak eklenir. */
    const dot = t.closest('.pin-dot[data-end]') || t.closest('.pin-row-hit[data-end]');
    if (dot) {
      const end = endFromKey(dot.getAttribute('data-end'));
      const g = dot.closest('g[data-id]');
      if (end && g) return { type: end.kind, id: g.getAttribute('data-id'), end: end };
    }

    for (let i = 0; i < CTX_HIT_MAP.length; i++) {
      const g = t.closest(CTX_HIT_MAP[i][0]);
      if (g && g.getAttribute('data-id')) {
        return { type: CTX_HIT_MAP[i][1], id: g.getAttribute('data-id') };
      }
    }
    return null;
  }

  /* ================= Başlatma ================= */

  function init(opts) {
    clearWireCreationEffect();
    svg = opts.svg;
    if (svg.parentNode?.id === 'canvasWrap') {
      edgeLabels = [0, 1].map(() => {
        const flag = document.createElement('output');
        flag.className = 'diagram-edge-pin';
        flag.hidden = true;
        svg.parentNode.appendChild(flag);
        return flag;
      });
    }
    const mapButton = document.getElementById('btnMiniMap');
    mapButton?.addEventListener('click', () => {
      const map = document.getElementById('diagramMiniMap');
      const show = map.hasAttribute('hidden');
      map.toggleAttribute('hidden', !show);
      mapButton.setAttribute('aria-pressed', String(show));
      rebuildMiniMap();
    });
    svg.setAttribute('tabindex', '0');
    svg.setAttribute('role', 'group');
    svg.setAttribute('aria-keyshortcuts', 'ArrowDown ArrowUp ArrowLeft ArrowRight Enter Space Escape T Shift+F10 ContextMenu');
    svg.addEventListener('focusin', keyboardFocusIn);
    getState = opts.getState;
    onChange = opts.onChange;
    onEdit = opts.onEdit || opts.onChange;
    onSelectionChange = opts.onSelectionChange;

    /* Kayıtlı ızgara / yapıştırma tercihi açılışta uygulanır. */
    applyCanvasViewOptions();

    while (svg.firstChild) svg.removeChild(svg.firstChild);
    defsEl = el('defs', { id: 'canvasDefs' }, svg);
    gridEl = el('g', { id: 'layerGrid', class: 'layer-grid' }, svg);
    viewport = el('g', { id: 'viewport' }, svg);
    wiresEl = el('g', { id: 'layerWires' }, viewport);
    wireEffectsEl = el('g', { id: 'layerWireEffects', 'aria-hidden': 'true', 'pointer-events': 'none' }, viewport);
    entsEl = el('g', { id: 'layerEntities' }, viewport);
    overlayEl = el('g', { id: 'layerOverlay' }, viewport);

    svg.addEventListener('mousemove', onCanvasMouseMove);

    svg.addEventListener('mousedown', (e) => {
      /* Orta tuş veya sağ tuş: kaydırma */
      if (e.button === 1 || e.button === 2) {
        e.preventDefault();
        closeContextMenu();
        closeWarnPopup();          /* kaydırma balonu yerinde bırakırdı */
        panMoved = false;
        panning = { sx: e.clientX, sy: e.clientY, px: view.panX, py: view.panY };
        svg.classList.add('panning');
        document.addEventListener('mousemove', onPanMove);
        document.addEventListener('mouseup', onPanEnd);
        return;
      }
      /* Sol tuş + boş alan: kement seçimi (kablo çizimi sürüyorsa iptal) */
      if (e.button === 0 && isEmptyTarget(e.target)) {
        if (pendingFrom) { cancelPending(); return; }
        startMarquee(e);
      }
    });

    /* Sağ tık menüsü. Sağ tuş aynı zamanda kaydırma tuşudur; kullanıcı gerçekten
     * kaydırdıysa menü açılmaz, yalnızca yerinde tıklamada açılır.
     *
     * KARAR NEDEN BAYRAKLA DEĞİL ZAMAN DAMGASIYLA VERİLİYOR
     *   Eskiden bir `panMoved` bayrağı vardı ve bayrağı SIFIRLAYAN tek yer bu
     *   dinleyiciydi. Kaydırma kanvasın dışında bittiğinde (fare denetçi
     *   panelinin, alt araç çubuğunun ya da pencerenin dışına çıkmışsa)
     *   contextmenu olayı bu svg'ye HİÇ ULAŞMIYOR, bayrak açık kalıyordu —
     *   ve bir SONRAKİ, yerinde yapılmış sağ tık sessizce yutuluyordu.
     *   Kullanıcının "konektörde Çoğalt / Sil yok" dediği kusur buydu: menü
     *   eksik değil, hiç açılmamış oluyordu. Aynı sızıntının ikinci yolu da
     *   vardı: pin noktası mousedown'ı yutunca bayrak burada sıfırlanamıyordu.
     *   Zaman damgası kendi kendini iyileştirir; unutulmuş bir bayrak
     *   bırakmaz, çünkü contextmenu her zaman kaydırmayı bitiren mouseup'ın
     *   hemen ardından gelir. */
    svg.addEventListener('contextmenu', (e) => {
      e.preventDefault();
      if (Date.now() - panEndedAt < CTX_AFTER_PAN_MS) return;
      const hit = hitFromEvent(e);
      /* Menü, seçili olmayan bir öğe üzerinde açıldıysa seçimi ona taşı;
       * zaten seçiliyse çoklu seçim korunur. */
      if (hit && !isSelected(hit.type, hit.id)) setSelections([hit]);
      openContextMenu(e.clientX, e.clientY, hit);
    });

    svg.addEventListener('keydown', (e) => {
      if (isTypingTarget(e.target) || modalOpen() || e.defaultPrevented) return;
      if (handleKeyboardPort(e)) return;
      if (e.key !== 'ContextMenu' && !(e.shiftKey && e.key === 'F10')) return;
      e.preventDefault();
      e.stopPropagation();
      const rect = svg.getBoundingClientRect();
      const port = keyboardPorts.find(item => item.element === e.target);
      const hit = port ? { type: port.end.kind, id: port.end.refId, end: port.end } : getSelection();
      let point = port ? endpointPos(getState(), port.end) : null;
      if (hit && !point) {
        const state = getState();
        if (hit.type === 'wire') {
          const wire = HSchema.findWire(state, hit.id);
          if (wire) point = geomPointAt(wireGeom(state, wire), 0.5);
        } else {
          const entity = HSchema.findEntity(state, hit.type, hit.id);
          if (entity) {
            const box = entityBox(state, hit.type, entity);
            point = { x: box.x + box.w / 2, y: box.y + box.h / 2 };
          }
        }
      }
      const x = point ? view.panX + point.x * view.zoom : rect.width / 2;
      const y = point ? view.panY + point.y * view.zoom : rect.height / 2;
      openContextMenu(rect.left + Math.max(0, Math.min(rect.width, x)),
        rect.top + Math.max(0, Math.min(rect.height, y)), hit);
    });

    svg.addEventListener('wheel', (e) => {
      e.preventDefault();
      closeContextMenu();
      /* Balon ekran uzayındadır, rozetle birlikte gidemez (bkz. openWarnPopup). */
      closeWarnPopup();
      if (e.ctrlKey || e.metaKey || !e.shiftKey) {
        zoomAt(e.clientX, e.clientY, e.deltaY < 0 ? 1.12 : 1 / 1.12);
      } else {
        view.panX -= e.deltaX;
        view.panY -= e.deltaY;
        applyView();
      }
    }, { passive: false });

    if (window.ResizeObserver) new window.ResizeObserver(drawGrid).observe(svg);
    else window.addEventListener('resize', drawGrid);
    document.addEventListener('keydown', onKeyDown);

    view.panX = 40;
    view.panY = 40;
    applyView();
    render();
  }

  /* Kanvasın boş zemini mi? (ızgara ve svg'nin kendisi boş sayılır) */
  function isEmptyTarget(t) {
    return t === svg || t === gridEl || (t && t.parentNode === gridEl);
  }

  function isTypingTarget(t) {
    if (!t) return false;
    const tag = (t.tagName || '').toLowerCase();
    return tag === 'input' || tag === 'textarea' || tag === 'select' || t.isContentEditable;
  }

  function modalOpen() {
    return !!document.querySelector('dialog[open], .connector-picker-overlay') ||
      Array.from(document.querySelectorAll('.modal-overlay')).some(o => o.style.display !== 'none');
  }

  /* Klavye: Ctrl/Cmd+A tümünü seçer, Esc seçimi temizler.
   * Delete tuşu uygulama kabuğu (app.js) tarafından deleteSelection'a
   * yönlendirilir; burada tekrar ele alınmaz.
   *
   * Görünüm anahtarlarının TEK HARFLİ kısayolları da buradadır — çünkü
   * "yalnızca blok şema etkinken" koşulunu sağlayan canMeasure() denetimi
   * zaten burada. Uygulama menüsüne accelerator olarak eklenmezler: menü
   * kısayolu metin kutusundayken de tetiklenir ve odak denetimi yapılamaz
   * (bkz. DEVAM.md "bilinen tuzaklar"). */
  function onKeyDown(e) {
    if (e.defaultPrevented || isTypingTarget(e.target) || modalOpen()) return;
    if (!canMeasure()) return;          /* blok şema görünür değilse karışma */
    const ctrl = e.ctrlKey || e.metaKey;

    if (ctrl && (e.key === 'a' || e.key === 'A')) {
      e.preventDefault();
      selectAll();
      return;
    }
    if (e.key === 'Escape') {
      if (marquee) { cancelMarquee(); return; }
      if (pendingFrom) return;          /* kablo çizimini app.js iptal eder */
      if (selections.length) setSelections([]);
      return;
    }
    /* Ctrl+L — otomatik yerleşim (Layout). Aşağıdaki "değiştirici tuş varsa
     * çık" korumasından ÖNCE durmalı, yoksa hiç tetiklenmez. */
    if (ctrl && !e.shiftKey && (e.key === 'l' || e.key === 'L')) {
      e.preventDefault();
      autoArrange();
      return;
    }

    /* Değiştirici tuş basılıysa karışılmaz: Ctrl+N / Ctrl+P gibi uygulama
     * kısayolları çıplak harf kısayollarıyla ele geçirilmemeli. */
    if (ctrl || e.altKey) return;
    const optId = VIEW_KEY_BY_LETTER[String(e.key || '').toUpperCase()];
    if (optId) {
      e.preventDefault();
      toggleViewOption(optId);          /* durum metnini app.js olaydan yazar */
    }
  }

  function onPanMove(e) {
    if (!panning) return;
    if (Math.hypot(e.clientX - panning.sx, e.clientY - panning.sy) > DRAG_THRESHOLD) panMoved = true;
    view.panX = panning.px + (e.clientX - panning.sx);
    view.panY = panning.py + (e.clientY - panning.sy);
    applyView();
  }

  function onPanEnd() {
    /* Damga MOUSEUP'ta basılır: contextmenu hemen ardından gelir ve pencerenin
     * neresinde doğduğuna bakmaksızın doğru kararı verir. */
    if (panMoved) panEndedAt = Date.now();
    panMoved = false;
    panning = null;
    svg.classList.remove('panning');
    document.removeEventListener('mousemove', onPanMove);
    document.removeEventListener('mouseup', onPanEnd);
  }

  /* ARAYÜZ DİLİ DEĞİŞİNCE KANVAS YENİDEN ÇİZİLİR.
   *
   * Buradaki metinlerin hemen hepsi ÇİZİM ANINDA üretiliyor (ipuçları, rozet
   * yazıları, menü satırları). Yeniden çizmeden eski dil ekranda kalır ve
   * kullanıcı dili değiştirdiğini ancak bir öğeye dokununca fark ederdi.
   *
   * Uyarı önbelleği de düşürülür: DRC bulgu metinleri HDrc.check'ten O DİLDE
   * geliyor, imzası dili taşıyor (warningMap) — ama balon açıkken dil
   * değişirse balon eski metni gösterirdi. */
  if (typeof window !== 'undefined' && window.HI18n && HI18n.onUiLangChange) {
    HI18n.onUiLangChange(() => {
      if (!svg) return;
      closeContextMenu();
      closeWarnPopup();
      invalidateWarnings();
      try { render(); } catch (e) { /* yoksay */ }
    });
  }

  function setGrid(on) { view.grid = !!on; applyView(); }
  function setSnap(on) { view.snap = !!on; }
  function getView() { return view; }

  window.HDiagram = {
    init, render, renderSvg,
    setSelection, getSelection,            /* tek öğe (geriye dönük) */
    setSelections, getSelections, selectAll, toggleSelection,
    deleteSelection, duplicateEntities,
    addConnector, addLibraryConnector, addTerminal, addNode, addComponent,
    addReadyAssembly, addReadyAssemblyFrom,
    openContextMenu, closeContextMenu,
    /* Uyarı rozeti balonu — kapatma dışarıdan da gerekebilir (sekme değişimi). */
    openWarnPopup, closeWarnPopup,
    cancelPending, fitToView, onShown, setZoom, zoomAt, setGrid, setSnap, getView,
    addOpenCable, startReconnect,
    computeLayout, endpointPos, entityBox,
    /* Otomatik yerleşim: autoArrangePositions saf hesaptır (state'i
     * değiştirmez), autoArrange onu kanvasa uygular. */
    autoArrange, autoArrangePositions, previewAutoArrange,
    cancelLayoutPreview: () => clearLayoutPreview?.(),
    /* Görünüm anahtarları */
    VIEW_OPTIONS, VIEW_BAR, getViewOption, getViewOptions, setViewOption, toggleViewOption,
    invalidateWarnings, drcSignature,
    /* Arama */
    foldTr, searchProject, setSearchHighlight, searchHighlightKeys,
    focusEntity, centerOn, animateConnectedPins,
    /* Etiket yerleşimi (saf geometri — test edilebilir) */
    planWireLabels, buildNets,
    /* Ortogonal güzergâh — saf geometri. wireRoutePoints nokta dizisini,
     * wireRoutePath çizilen 'd'yi verir; ikisi de DOM'suz sınanabilir.
     * Ara nokta komutları dışarı açık: sağ tık menüsü dışında bir yol
     * (ör. denetçi düğmesi) açılırsa aynı kapıdan geçsin. */
    wireRoutePoints, wireRoutePath, routePathD, buildLanes, invalidateRoutes, schematicSnapshot,
    addWaypointAt, removeWaypoint, resetWireRoute,
    /* Kanvas üstü düzenleme — saf kısımlar dışarıdan sınanabilsin diye açık.
     * libraryMenuGroups menü sıralamasını DOM kurmadan doğrulatır. */
    libraryMenuGroups, nextPinCount,
    /* Menü simge eşlemesi dışarı açık: testin "kullanılan her ad HIcons'ta
     * gerçekten var mı" sorusunu tek yerden sorabilmesi için (yazım hatası
     * sessizce boş kutu çizer). */
    CTX_ICON
  };
})();
