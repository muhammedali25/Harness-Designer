/* Harness Designer - Malzeme Listesi (BOM) sayfası
 *
 * ============ ÇEVİRİ (v2.14.0) — İKİ AYRI DİL ============
 *
 * EKRAN  -> ARAYÜZ dili (HI18n.t). Kişisel tercihtir, makinede saklanır.
 * CSV    -> BELGE dili (state.meta.docLang, HI18n.d). Projeyle taşınır.
 *
 * NEDEN CSV ARAYÜZ DİLİNE BAĞLANMADI — KARAR VE GEREKÇE
 *   CSV bir ÇIKTIDIR, bir ekran görünümü değil. Tedarikçiye, kalite birimine
 *   ve müşteriye giden dosyanın dili, dosyayı ÜRETEN kişinin ekran tercihine
 *   göre değişemez:
 *
 *   1) İZLENEBİLİRLİK. Aynı proje, aynı revizyon iki kişide açılırsa iki
 *      farklı sütun başlığı taşıyan iki farklı dosya çıkardı. Aynı revizyon
 *      numarasına karşılık gelen iki farklı belge, belgelendirmenin temel
 *      kuralını çiğner. Belge dili PROJENİN özelliğidir (bkz. core/i18n.js
 *      bölüm 1) ve PDF antediyle aynı kaynaktan gelmelidir; CSV ile PDF'in
 *      farklı dillerde olması tek bir teslim paketinin kendi içinde
 *      çelişmesi demektir.
 *   2) YAN ETKİ. Türk personel arayüzünü Türkçe kullanırken müşteriye
 *      İngilizce belge üretmek zorunda. Arayüze bağlansaydı operatörün
 *      İngilizce CSV için önce kendi ekranını çevirmesi, sonra geri alması
 *      gerekirdi — geri almayı unuttuğu gün yanlış dilde çalışır.
 *   3) EXCEL MAKROLARI. Bu dosyayı sütun adına göre okuyan tablolar var;
 *      dilin ekran ayarıyla oynaması onları rastgele kırardı. Belge diline
 *      bağlıyken dil, projenin bilinçli ve kayıtlı bir alanıdır.
 *
 *   REDDEDİLEN ALTERNATİFLER
 *   - "CSV hep Türkçe kalsın": İngilizce teslim paketinde BOM Türkçe kalırdı;
 *     müşteri sütunları okuyamazdı. Belge dili alanı tam bu iş için var.
 *   - "İki dili de yan yana yaz (Kalem / Item)": sütun adları makroların
 *     anahtarıdır; birleşik başlık ikisini birden kırar.
 *
 *   ONDALIK AYRAÇ BU KARARDAN ETKİLENMEZ: esc() sayıları hâlâ virgüle çevirir
 *   (aşağıdaki not). Ayraç dilin değil, dosyayı açan EXCEL YERELİNİN
 *   sorunudur; kullanıcı Türkçe Excel ile çalışıyor ve İngilizce bir belge
 *   üretmek yerelini değiştirmez.
 *
 *   DIŞARIDAN GELEN METİNLER İngilizce belgede de Türkçe kalır: HMass kategori
 *   adları (b.tr), HCutLength pay adları (d.tr), HSchema etiketleri. Bunlar
 *   çekirdek modüllerde ve bu ajanın kapsamı dışındadır — kullanıcıya
 *   bildirilecek bilinen sınırdır, gizlenmiyor.
 */
(function () {
  let container, getState, onChange, onEdit;
  let bomFilter = 'all', activeRowId = '', renderedState;

  /* ================= Çeviri sözlüğü =================
   * Sözlük bu dosyada durur (core/i18n.js bölüm 4). Yerel yedeğin gerekçesi
   * ui/notes.js başındaki notta: bu dosya tests/massui-test.js,
   * tests/undefpart-test.js, tests/cutlength-test.js ve tests/stockno-test.js
   * içinde core/i18n.js OLMADAN yükleniyor. */
  const TEXT = {
    tr: {
      /* --- sayfa --- */
      'ui.bom.title': 'Malzeme Listesi (BOM)',
      'ui.bom.sub': '{n} kalem · toplam {q} adet parça',
      'ui.bom.sub.undef': ' · {n} kalem TANIMSIZ',
      'ui.bom.sync': '⟳ Diyagramdan Senkronize Et',
      'ui.bom.add': '＋ Manuel Satır',
      'ui.bom.csv': '⤓ CSV',
      'ui.bom.csv.title': 'Malzeme listesini, kesim listesini ve kütle dökümünü CSV olarak indir',
      'ui.bom.csv.done': 'BOM, CSV olarak indirildi.',
      'ui.bom.hint': 'Kilit açıkken (Oto) satırlar diyagramla otomatik güncellenir. Kilitli satırlar manuel düzenlemenizi korur ve senkronizasyondan etkilenmez. ' +
        'Durum rozetine tıklayarak kilidi değiştirebilirsiniz.',
      'ui.bom.empty': 'BOM boş. "Diyagramdan Senkronize Et" ile konektör, kontak, aksesuar, terminal, eleman ve kablo listesini otomatik oluşturabilirsiniz.',
      'ui.bom.locked': 'Kilitli',
      'ui.bom.auto': 'Oto',
      'ui.bom.manual': 'Manuel',
      'ui.bom.supplySplit': 'Ayrı tedarik',
      'ui.bom.supplySplit.detail': 'Aynı parça numarası için üretici veya stok numarası farklı. Tedarik satırları ayrı gösteriliyor. Kilitli bir eski satır varsa miktarını gözden geçirin.',
      'ui.bom.lockHint': 'Kilit durumunu değiştirmek için tıklayın',
      'ui.bom.undefTag': 'TANIMSIZ',
      'ui.bom.pn.templateTag': 'P/N TAMAMLANMALI',
      'ui.bom.pn.candidateTag': 'KARŞILIK ADAYI',
      'ui.bom.pn.selected': 'P/N girilmiş',
      'ui.bom.pn.template': 'P/N tamamlanmalı · Şablon {pn}',
      'ui.bom.pn.candidate': 'Karşılık adayı · {pn}',
      'ui.bom.pn.missing': 'karşılık P/N girilmeli',
      'ui.bom.pn.banner': '{n} kalemde P/N şablonu veya referans önerisi var. Sipariş için tam parça numarasını girin.',
      'ui.bom.pn.suggested': 'Kontak referans önerisi · {pn}',
      'ui.bom.pn.suggestedTag': 'KONTAK ÖNERİSİ',
      'ui.bom.details': 'Satır {n} ayrıntıları',
      'ui.bom.copyPn': 'P/N kopyala',
      'ui.bom.copyRef': 'Referansı kopyala',
      'ui.bom.copied': 'Kopyalandı.',
      'ui.bom.copySelect': 'Metin seçildi. Ctrl+C ile kopyalayın.',
      'ui.bom.source.catalog': 'Katalogdan atanmış',
      'ui.bom.source.entered': 'Kayıtlı P/N · inceleyin',
      'ui.bom.source.review': 'Katalog bağı · inceleyin',
      'ui.bom.source.saved': 'Arşiv P/N · katalog bulunamadı',
      'ui.bom.source.suggested': 'Referans önerisi',
      'ui.bom.source.missing': 'P/N atanmamış',
      'ui.bom.unverifiedTag': 'DOĞRULANMAMIŞ',
      'ui.bom.unverifiedBanner': '{n} kalemin parça verileri inceleme gerektiriyor. Kaynağı ve üretici belgesini kontrol edin.',
      'ui.bom.undef.contactReview': 'Kontak P/N incelemesi gerekli · {lib}',
      'ui.bom.sub.review': ' · {n} kalem inceleme gerektiriyor',
      'ui.bom.undefTag.title': 'Bu kalem tanımsız — {what}. Tanımsız kalem bu hâliyle sipariş edilemez; parça numarasını girin ya da konektörü kütüphane kaydına bağlayın.',
      'ui.bom.undefBanner': '{n} kalem TANIMSIZ ve bu hâliyle SİPARİŞ EDİLEMEZ — {noPn} kalemin parça numarası boş, {noLib} kalem kütüphane kaydına bağlı değil. ' +
        '(Bir kalem her iki eksiği birden taşıyabilir; sayıların toplamı kalem sayısını aşabilir.) Kütüphane bağı olmayan konektörün numarası elle girilmiş olsa bile ' +
        'hiçbir katalogla doğrulanmamıştır. Tanımsız satırlar aşağıda işaretlidir ve CSV çıktısına da "Tanım Durumu" sütunuyla girer.',
      /* --- tanımsızlık gerekçesi (ekran + CSV ortak) --- */
      'ui.bom.undef.noPn': 'parça numarası yok',
      'ui.bom.measurement-missing': 'fiziksel boy belirlenemedi',
      'ui.bom.cover.no-route': 'ortak güzergâh tanımlı değil',
      'ui.bom.cover.missing-length': 'ortak güzergâh boyu eksik',
      'ui.bom.cover.pending': 'Boy eksik',
      'ui.bom.cover.banner': '{n} ortak kaplamanın miktarı eksik. Ortak güzergâhı ve demet parçası boylarını kontrol edin.',
      'ui.bom.mass.sharedSleeves': '{n} ortak kaplamanın kütlesi, demet çapı ve kılıf malzemesi üzerinden tahmin edildi.',
      'ui.bom.undef.noLib': 'kütüphane kaydına bağlı değil: {lib}',
      'ui.bom.undef.unverified': 'DOĞRULANMAMIŞ kütüphane verisi: {lib}',
      'ui.bom.undef.cell': 'TANIMSIZ — {what}',
      /* --- malzeme listesi sütunları (ekran) --- */
      'ui.bom.col.no': '#',
      'ui.bom.col.item': 'Kalem',
      'ui.bom.col.refDes': 'Ref Des',
      'ui.bom.col.pn': 'Parça No',
      'ui.bom.col.stock': 'EHSİM Stok No',
      'ui.bom.col.desc': 'Açıklama',
      'ui.bom.col.qty': 'Miktar',
      'ui.bom.col.unit': 'Birim',
      'ui.bom.col.mfr': 'Üretici',
      'ui.bom.col.note': 'Not',
      /* Kesim listesi sütun başlıkları. Kullanılıyorlardı ama sözlüğe
         yazılmamışlardı: HI18n eksik anahtarı Türkçe'ye düşürdüğü için ekran
         bozulmuyordu, yalnız missing() listesinde birikiyorlardı — sessiz
         eksik tam da bu yüzden bekçileniyor. */
      'ui.bom.col.awgHead': 'AWG',
      'ui.bom.col.colorHead': 'Renk',
      'ui.bom.col.state': 'Durum',
      /* --- CSV: tanımsız kalemler bloğu --- */
      'ui.bom.csv.undefTitle': 'TANIMSIZ KALEMLER',
      'ui.bom.csv.undefClean': 'Tanımsız kalem yok — listedeki her satırın parça numarası var.',
      'ui.bom.csv.undefEmpty': 'Malzeme listesi boş.',
      'ui.bom.csv.undefWarn': 'UYARI: aşağıdaki {n} kalem BU HÂLİYLE SİPARİŞ EDİLEMEZ. Parça numarası ve doğrulama durumunu inceleyin.',
      'ui.bom.csv.undefMissing': 'Eksik olan',
      /* --- CSV: kesim listesi bloğu --- */
      'ui.bom.csv.cutTitle': 'KESİM LİSTESİ',
      'ui.bom.csv.cutNotEntered': 'girilmedi — uygulanmadı',
      'ui.bom.csv.cutComputed': 'Boyu belli / toplam kesim kalemi',
      'ui.bom.cut.col.wire': 'Tel',
      'ui.bom.cut.col.endA': 'Uç A',
      'ui.bom.cut.col.endB': 'Uç B',
      'ui.bom.cut.col.mode': 'Boy Kaynağı',
      'ui.bom.cut.col.route': 'Güzergâh (mm)',
      'ui.bom.cut.col.allowA': 'Uç A Payı (mm)',
      'ui.bom.cut.col.allowB': 'Uç B Payı (mm)',
      'ui.bom.cut.col.service': 'Servis Kıvrımı (mm)',
      'ui.bom.cut.col.cut': 'Kesim Boyu (mm)',
      'ui.bom.cut.col.marker': 'Etiket',
      'ui.bom.cut.col.missing': 'Eksik',
      'ui.bom.cut.modeSegment': 'demet parçası',
      'ui.bom.cut.modeManual': 'elle',
      'ui.bom.cut.unknownCaps': 'BİLİNMİYOR',
      'ui.bom.cut.notApplied': 'uygulanmadı',
      'ui.bom.cut.notComputed': 'HESAPLANAMADI',
      /* --- Kesim Listesi bölümü (ekran) --- */
      'ui.bom.cut.title': 'Kesim Listesi',
      'ui.bom.cut.bodies': 'Kablo gövdeleri',
      'ui.bom.cut.individual': 'Tekil teller',
      'ui.bom.cut.jobSum': 'Tekil tel kesimi {wire} mm · Gövde kesimi {body} mm · Gövde tedariki {purchase} mm',
      'ui.bom.cut.bodyCut': 'Gövde kesimi (mm)',
      'ui.bom.cut.purchase': 'Gövde tedariki (mm)',
      'ui.bom.cut.bodyRoute': 'En uzun ölçülmüş damar güzergâhı (mm)',
      'ui.bom.cut.preparation': 'Damar hazırlığı · {n}',
      'ui.bom.cut.stripA': 'Uç A soyma (mm)',
      'ui.bom.cut.stripB': 'Uç B soyma (mm)',
      'ui.bom.readHint': 'Tablo metnini seçip kopyalayabilirsiniz. Düzenlemek için satır numarasını açın.',
      'ui.bom.filter.all': 'Tüm kalemler',
      'ui.bom.filter.missing': 'Eksik parça veya katalog',
      'ui.bom.filter.unverified': 'Teyit bekleyen',
      'ui.bom.filter.review': 'P/N incelemesi',
      'ui.bom.filter.length': 'Boyu eksik',
      'ui.bom.filter.supply': 'Ayrı tedarik',
      'ui.bom.filter.empty': 'Bu süzgeçte kalem yok.',
      'ui.bom.purchaseQty': 'Tedarik miktarı',
      'ui.bom.editRow': 'Satırı düzenle',
      'ui.bom.deleteRow': 'Satırı sil',
      'ui.bom.cut.sub': '{n} kesim kalemi · {c} boy belli',
      'ui.bom.cut.sub.missing': ' · {n} kalemde eksik veri',
      'ui.bom.cut.sub.total': ' · hesaplananların toplamı {mm} mm',
      'ui.bom.cut.hint': 'Kesim boyu = güzergâh boyu + her iki uçtaki pay + servis kıvrımı. Güzergâh boyu, telin uç ' +
        'varlıkları arasındaki demet gövdesidir; konektörün arkasından kontağa kadarki mesafe güzergâha ' +
        'dahil değildir, uç payı olarak eklenir. Konektör uçlarında pay konektörün kendi kaydından ' +
        '(dal mesafesi + soyma boyu) gelir. Tel ucuna girilen soyma boyu önceliklidir. Diğer uç türlerinin payları aşağıda girilir. ' +
        'Boş bırakılan pay UYDURULMAZ: o uca sahip tellerin kesim boyu hesaplanmaz.',
      'ui.bom.cut.noService': 'Servis kıvrımı girilmedi ve hesaba KATILMADI. Bu pay için sayı veren bir standart ' +
        'bilinmiyor; değer müşteri şartnamesinden ya da atölye uygulamasından gelir.',
      'ui.bom.cut.paramsTitle': 'Kesim Payları',
      'ui.bom.cut.col.ends': 'Uçlar',
      'ui.bom.cut.col.allowAShort': 'Uç A Payı',
      'ui.bom.cut.col.allowBShort': 'Uç B Payı',
      'ui.bom.cut.col.serviceShort': 'Servis (mm)',
      'ui.bom.cut.endUnknown': '— bilinmiyor —',
      'ui.bom.cut.empty': 'Projede tel yok; kesim listesi boş.',
      /* --- Kütle bölümü (ekran) --- */
      'ui.bom.mass.title': 'Kütle / Ağırlık',
      'ui.bom.mass.warn': 'Aşağıdaki toplam KESİN AĞIRLIK DEĞİLDİR. Kütlesi tanımlı olmayan {n} kalem toplamın dışındadır — ' +
        'sıfır sayılmamış, hesabın dışında bırakılmıştır. Ağırlık bütçesine girmeden önce "Kütlesi Bilinmeyen Kalemler" ' +
        'listesindeki parçaların kütlesi (massG, gram) girilmelidir.',
      'ui.bom.mass.card.known': 'Bilinen kütle',
      'ui.bom.mass.card.known.title': 'Yalnızca kütlesi tanımlı kalemlerin toplamı. Bilinmeyenler dahil DEĞİLDİR.',
      'ui.bom.mass.card.unknown': 'Kalem kütlesi bilinmiyor',
      'ui.bom.mass.card.unknown.title': 'Bu kalemler toplama hiç katılmadı. Gerçek ağırlık gösterilen toplamdan büyüktür.',
      'ui.bom.mass.card.assumed': 'Kablo varsayılan tiple hesaplandı',
      'ui.bom.mass.card.assumed.title': 'Parça numarası çözülemeyen kablolar {type} tipinden hesaplandı. Değer üretildi ama kablonun KENDİ tipinden gelmiyor.',
      'ui.bom.mass.card.filled': 'Kütlesi girili kalem',
      'ui.bom.mass.card.filled.title': 'Kütle verisi olan kalem / toplam kalem.',
      'ui.bom.mass.card.maxOd': 'En kalın demet parçası Ø (mm)',
      'ui.bom.mass.card.maxOd.title': 'Geçiş deliği, kanal ve kılıf ölçüsü bu çapa göre seçilir.',
      'ui.bom.mass.sleeve': 'En kalın demet parçası {mm} mm. Bu çapa uyan standart kılıf ölçüsü: {size}. ' +
        'Öneri %15 montaj payı içerir; bu pay bir şartname değeri değil, geçirme kolaylığı içindir.',
      'ui.bom.mass.sleeve.none': 'ölçü tablosunun dışında — özel çözüm gerekir',
      'ui.bom.mass.bucketTitle': 'Kategori Dökümü',
      'ui.bom.mass.col.bucket': 'Kategori',
      'ui.bom.mass.col.known': 'Bilinen kütle',
      'ui.bom.mass.col.share': 'Toplamdaki payı',
      'ui.bom.mass.knownTotal': 'Bilinen toplam',
      'ui.bom.mass.zeroHint': '0 g yazan kategori iki farklı şey anlatabilir: o türde parça yoktur ya da parçalar vardır ' +
        'ama kütleleri tanımlı değildir. Hangisi olduğu aşağıdaki bilinmeyen kalemler listesinden görülür.',
      'ui.bom.mass.unknownTitle': 'Kütlesi Bilinmeyen Kalemler',
      'ui.bom.mass.unknownNone': 'Kütlesi bilinmeyen kalem yok — toplam, projedeki tüm kalemleri kapsıyor.',
      'ui.bom.mass.unknownNoItems': 'Projede kütlesi hesaplanacak kalem yok.',
      'ui.bom.mass.unknownHint': 'Eksik kütle verisini kapatmanın yol haritası budur. Konektör, kontak, aksesuar, terminal ve ' +
        'eleman kütleleri parça kaydındaki massG (gram) alanından okunur; üretici kataloğundan ya da ' +
        'tartımdan girilir. Kablo kütlesi normalde kesitten HESAPLANIR — kablo satırı burada ' +
        'görünüyorsa üç sebepten biri vardır: AWG çözülememiştir, parça numarası çözülememiştir, ' +
        'ya da katalog o tipi tanıyor ama birim ağırlığını bilmiyordur (koaksiyeller). Üçünde de ' +
        'çözüm aynı: kabloyu seçip denetçideki "Birim Kütle (g/m)" alanına ölçtüğünüz değeri girin — ' +
        'elle girilen değer katalogun önüne geçer.',
      'ui.bom.mass.col.kind': 'Tür',
      'ui.bom.mass.col.itemLabel': 'Kalem',
      'ui.bom.mass.col.count': 'Adet',
      'ui.bom.mass.segTitle': 'Demet Parçaları — Çap ve Kütle',
      'ui.bom.mass.segEmpty': 'Projede iki varlığı birleştiren kablo yok; demet parçası çıkarılamadı.',
      'ui.bom.mass.segHint': 'Parça kütlesi YALNIZCA o parçadaki kabloların ve kaplamanın kütlesidir; konektör, kontak ve ' +
        'aksesuar dahil değildir. Ayrıca parça boyu, gruptaki en uzun kablonun boyu alınır. Bu iki ' +
        'nedenle parça kütlelerinin toplamı proje toplamına eşit olmak zorunda değildir — bu bir ' +
        'tutarsızlık değil, iki farklı sorunun iki farklı cevabıdır. Çap hesabının yöntemi her satırın ' +
        'ipucu metnindedir.',
      'ui.bom.mass.seg.col.seg': 'Parça',
      'ui.bom.mass.seg.col.wires': 'Kablo',
      'ui.bom.mass.seg.col.length': 'Boy (mm)',
      'ui.bom.mass.seg.col.coreOd': 'Çekirdek Ø (mm)',
      'ui.bom.mass.seg.col.od': 'Dış Ø (mm)',
      'ui.bom.mass.seg.col.cover': 'Kaplama',
      'ui.bom.mass.seg.col.sleeve': 'Önerilen kılıf (mm)',
      'ui.bom.mass.seg.col.perM': 'Birim kütle (g/m)',
      'ui.bom.mass.seg.col.mass': 'Kütle (g)',
      'ui.bom.mass.seg.col.uncertainty': 'Belirsizlik',
      'ui.bom.mass.seg.outOfTable': '— tablo dışı',
      'ui.bom.mass.seg.diameterMissing': '— çap bilinmiyor',
      'ui.bom.mass.seg.title': 'Çap yöntemi: {method} · doluluk faktörü k={k}',
      'ui.bom.mass.seg.title.cover': ' · kaplama çapa +{mm} mm ekledi',
      'ui.bom.mass.unc.noWireMass': '{n} kablo kütlesi yok',
      'ui.bom.mass.unc.assumedMass': '{n} kütle varsayıldı',
      'ui.bom.mass.unc.noOd': '{n} kablo çapı yok',
      'ui.bom.mass.unc.assumedOd': '{n} çap varsayıldı',
      /* --- Kütlesi bilinmeyen kalem TÜRLERİ --- */
      'ui.bom.kind.wire': 'Kablo',
      'ui.bom.kind.connector': 'Konektör',
      'ui.bom.kind.contact': 'Kontak',
      'ui.bom.kind.accessory': 'Aksesuar',
      'ui.bom.kind.terminals': 'Terminal',
      'ui.bom.kind.nodes': 'Demet noktası',
      'ui.bom.kind.components': 'Hat üstü eleman',
      /* --- CSV: kütle bloğu --- */
      'ui.bom.csv.massTitle': 'KÜTLE / AĞIRLIK',
      'ui.bom.csv.massLead': 'Bu blok yalnızca kütlesi BİLİNEN kalemleri toplar. Kütlesi tanımlı olmayan kalem sıfır sayılmaz, toplamın DIŞINDA bırakılır.',
      'ui.bom.csv.massWarn': 'UYARI: Aşağıdaki toplam KESİN AĞIRLIK DEĞİLDİR. Kütlesi tanımlı olmayan {n} kalem hesabın dışındadır; ' +
        'gerçek ağırlık gösterilen toplamdan BÜYÜKTÜR. Eksik kalemler aşağıda "KÜTLESİ BİLİNMEYEN KALEMLER" başlığı altında satır satır listelenmiştir.',
      'ui.bom.csv.massAssumed': 'UYARI: {n} kablonun parça numarası çözülemedi; kütlesi {type} varsayılan tipinden hesaplandı. ' +
        'Değer üretildi ama kablonun KENDİ tipinden gelmiyor.',
      'ui.bom.csv.massTotal': 'Bilinen kütle (g)',
      'ui.bom.csv.massUnknownCount': 'Kütlesi bilinmeyen kalem',
      'ui.bom.csv.massAssumedCount': 'Varsayılan tiple hesaplanan kablo',
      'ui.bom.csv.massFilled': 'Kütlesi girili kalem / toplam kalem',
      'ui.bom.csv.massShare': 'Toplamdaki payı (%)',
      'ui.bom.csv.massZeroHint': '0 yazan kategori iki farklı şey anlatabilir: o türde parça yoktur, ya da parçalar vardır ' +
        'ama kütleleri tanımlı değildir. Hangisi olduğu aşağıdaki bilinmeyen kalemler listesinden görülür.',
      'ui.bom.csv.massUnknownTitle': 'KÜTLESİ BİLİNMEYEN KALEMLER',
      'ui.bom.csv.massUnknownNone': 'Kütlesi bilinmeyen kalem yok — toplam, projedeki tüm kalemleri kapsıyor.',
      'ui.bom.csv.massNoItems': 'Projede kütlesi hesaplanacak kalem yok.'
    },
    en: {
      'ui.bom.title': 'Bill of Materials (BOM)',
      'ui.bom.sub': '{n} items · {q} pieces in total',
      'ui.bom.sub.undef': ' · {n} items UNDEFINED',
      'ui.bom.sync': '⟳ Synchronise from Diagram',
      'ui.bom.add': '＋ Manual Row',
      'ui.bom.csv': '⤓ CSV',
      'ui.bom.csv.title': 'Download the bill of materials, the cut list and the mass breakdown as CSV',
      'ui.bom.csv.done': 'BOM downloaded as CSV.',
      'ui.bom.hint': 'While unlocked (Auto) the rows are updated automatically from the diagram. Locked rows keep your manual edits and are not affected by synchronisation. ' +
        'Click the status badge to toggle the lock.',
      'ui.bom.empty': 'The BOM is empty. Use "Synchronise from Diagram" to build the connector, contact, accessory, terminal, component and wire list automatically.',
      'ui.bom.locked': 'Locked',
      'ui.bom.auto': 'Auto',
      'ui.bom.manual': 'Manual',
      'ui.bom.supplySplit': 'Separate supply',
      'ui.bom.supplySplit.detail': 'This part number has different manufacturers or stock codes. The supply rows are separate. Review the quantity of any locked legacy row.',
      'ui.bom.lockHint': 'Click to toggle the lock',
      'ui.bom.undefTag': 'UNDEFINED',
      'ui.bom.pn.templateTag': 'P/N INCOMPLETE',
      'ui.bom.pn.candidateTag': 'MATE CANDIDATE',
      'ui.bom.pn.selected': 'P/N entered',
      'ui.bom.pn.template': 'P/N incomplete · Template {pn}',
      'ui.bom.pn.candidate': 'Mate candidate · {pn}',
      'ui.bom.pn.missing': 'enter the mating part number',
      'ui.bom.pn.banner': '{n} items contain a P/N template or reference suggestion. Enter the complete part number before ordering.',
      'ui.bom.pn.suggested': 'Contact reference suggestion · {pn}',
      'ui.bom.pn.suggestedTag': 'SUGGESTED CONTACT',
      'ui.bom.details': 'Row {n} details',
      'ui.bom.copyPn': 'Copy P/N',
      'ui.bom.copyRef': 'Copy reference',
      'ui.bom.copied': 'Copied.',
      'ui.bom.copySelect': 'Text selected. Press Ctrl+C to copy.',
      'ui.bom.source.catalog': 'Assigned from catalog',
      'ui.bom.source.entered': 'Saved P/N · review',
      'ui.bom.source.review': 'Catalog link · review',
      'ui.bom.source.saved': 'Archived P/N · catalog unavailable',
      'ui.bom.source.suggested': 'Reference suggestion',
      'ui.bom.source.missing': 'P/N unassigned',
      'ui.bom.unverifiedTag': 'UNVERIFIED',
      'ui.bom.unverifiedBanner': '{n} items have part data requiring review. Check the source and manufacturer documentation.',
      'ui.bom.undef.contactReview': 'Contact P/N requires review · {lib}',
      'ui.bom.sub.review': ' · {n} items require review',
      'ui.bom.undefTag.title': 'This item is undefined — {what}. An undefined item cannot be ordered as it stands; enter the part number or link the connector to a library record.',
      'ui.bom.undefBanner': '{n} items are UNDEFINED and CANNOT BE ORDERED as they stand — {noPn} items have an empty part number, {noLib} items are not linked to a library record. ' +
        '(One item may carry both gaps; the sum of the counts can exceed the number of items.) Even if it was typed in by hand, the part number of a connector without a library link ' +
        'has not been verified against any catalogue. Undefined rows are marked below and also appear in the CSV output in the "Definition Status" column.',
      'ui.bom.undef.noPn': 'no part number',
      'ui.bom.measurement-missing': 'physical length is unknown',
      'ui.bom.cover.no-route': 'no shared route defined',
      'ui.bom.cover.missing-length': 'shared route length is incomplete',
      'ui.bom.cover.pending': 'Length missing',
      'ui.bom.cover.banner': '{n} shared coverings have no quantity. Check the common route and its segment lengths.',
      'ui.bom.mass.sharedSleeves': 'Mass for {n} shared coverings was estimated from bundle diameter and sleeve material.',
      'ui.bom.undef.noLib': 'not linked to a library record: {lib}',
      'ui.bom.undef.unverified': 'UNVERIFIED library data: {lib}',
      'ui.bom.undef.cell': 'UNDEFINED — {what}',
      'ui.bom.col.no': '#',
      'ui.bom.col.item': 'Item',
      'ui.bom.col.refDes': 'Ref Des',
      'ui.bom.col.pn': 'Part No',
      'ui.bom.col.stock': 'EHSİM Stock No',
      'ui.bom.col.desc': 'Description',
      'ui.bom.col.qty': 'Qty',
      'ui.bom.col.unit': 'Unit',
      'ui.bom.col.mfr': 'Manufacturer',
      'ui.bom.col.note': 'Note',
      /* AWG uluslararası bir birim, iki dilde de aynı yazılır. */
      'ui.bom.col.awgHead': 'AWG',
      'ui.bom.col.colorHead': 'Color',
      'ui.bom.col.state': 'Status',
      'ui.bom.csv.undefTitle': 'UNDEFINED ITEMS',
      'ui.bom.csv.undefClean': 'No undefined items — every row in the list has a part number.',
      'ui.bom.csv.undefEmpty': 'The bill of materials is empty.',
      'ui.bom.csv.undefWarn': 'WARNING: the {n} items below CANNOT BE ORDERED as they stand. Review their part numbers and verification status.',
      'ui.bom.csv.undefMissing': 'What is missing',
      'ui.bom.csv.cutTitle': 'CUT LIST',
      'ui.bom.csv.cutNotEntered': 'not entered — not applied',
      'ui.bom.csv.cutComputed': 'Known / total cut jobs',
      'ui.bom.cut.col.wire': 'Wire',
      'ui.bom.cut.col.endA': 'End A',
      'ui.bom.cut.col.endB': 'End B',
      'ui.bom.cut.col.mode': 'Length Source',
      'ui.bom.cut.col.route': 'Route (mm)',
      'ui.bom.cut.col.allowA': 'End A Allowance (mm)',
      'ui.bom.cut.col.allowB': 'End B Allowance (mm)',
      'ui.bom.cut.col.service': 'Service Loop (mm)',
      'ui.bom.cut.col.cut': 'Cut Length (mm)',
      'ui.bom.cut.col.marker': 'Marker',
      'ui.bom.cut.col.missing': 'Missing',
      'ui.bom.cut.modeSegment': 'bundle segment',
      'ui.bom.cut.modeManual': 'manual',
      'ui.bom.cut.unknownCaps': 'UNKNOWN',
      'ui.bom.cut.notApplied': 'not applied',
      'ui.bom.cut.notComputed': 'NOT COMPUTED',
      'ui.bom.cut.title': 'Cut List',
      'ui.bom.cut.bodies': 'Cable bodies',
      'ui.bom.cut.individual': 'Individual wires',
      'ui.bom.cut.jobSum': 'Individual wire cuts {wire} mm · Body cuts {body} mm · Body procurement {purchase} mm',
      'ui.bom.cut.bodyCut': 'Body cut (mm)',
      'ui.bom.cut.purchase': 'Body procurement (mm)',
      'ui.bom.cut.bodyRoute': 'Longest measured core route (mm)',
      'ui.bom.cut.preparation': 'Core preparation · {n}',
      'ui.bom.cut.stripA': 'End A strip (mm)',
      'ui.bom.cut.stripB': 'End B strip (mm)',
      'ui.bom.readHint': 'Select and copy the table text. Open a row number to edit it.',
      'ui.bom.filter.all': 'All items',
      'ui.bom.filter.missing': 'Missing part or catalog',
      'ui.bom.filter.unverified': 'Verification pending',
      'ui.bom.filter.review': 'Part number review',
      'ui.bom.filter.length': 'Missing length',
      'ui.bom.filter.supply': 'Separate supply',
      'ui.bom.filter.empty': 'No items match this filter.',
      'ui.bom.purchaseQty': 'Procurement quantity',
      'ui.bom.editRow': 'Edit row',
      'ui.bom.deleteRow': 'Delete row',
      'ui.bom.cut.sub': '{n} cut jobs · {c} lengths known',
      'ui.bom.cut.sub.missing': ' · {n} jobs with missing data',
      'ui.bom.cut.sub.total': ' · computed total {mm} mm',
      'ui.bom.cut.hint': 'Cut length = route length + the allowance at both ends + the service loop. The route length is the bundle body between ' +
        'the end entities of the wire; the distance from the back of the connector to the contact is not part of the route, it is added as an ' +
        'end allowance. At connector ends the allowance starts with the connector record (breakout distance + strip length). An explicit wire end strip length takes priority. The allowances ' +
        'for the other end types are entered below. An allowance left empty is NOT INVENTED: the cut length of the wires with that end is not computed.',
      'ui.bom.cut.noService': 'The service loop was not entered and was NOT INCLUDED in the calculation. No standard is known that gives a number for ' +
        'this allowance; the value comes from the customer specification or from shop practice.',
      'ui.bom.cut.paramsTitle': 'Cut Allowances',
      'ui.bom.cut.col.ends': 'Ends',
      'ui.bom.cut.col.allowAShort': 'End A Allow.',
      'ui.bom.cut.col.allowBShort': 'End B Allow.',
      'ui.bom.cut.col.serviceShort': 'Service (mm)',
      'ui.bom.cut.endUnknown': '— unknown —',
      'ui.bom.cut.empty': 'There is no wire in the project; the cut list is empty.',
      'ui.bom.mass.title': 'Mass / Weight',
      'ui.bom.mass.warn': 'The total below IS NOT AN EXACT WEIGHT. {n} items without a defined mass are outside the total — they were not counted as zero, ' +
        'they were left out of the calculation. Before it enters a weight budget, the mass (massG, grams) of the parts in the "Items with Unknown Mass" list must be entered.',
      'ui.bom.mass.card.known': 'Known mass',
      'ui.bom.mass.card.known.title': 'The total of items with a defined mass only. Unknown ones are NOT included.',
      'ui.bom.mass.card.unknown': 'Items with unknown mass',
      'ui.bom.mass.card.unknown.title': 'These items were not counted at all. The real weight is greater than the total shown.',
      'ui.bom.mass.card.assumed': 'Wires computed with the default type',
      'ui.bom.mass.card.assumed.title': 'Wires whose part number could not be resolved were computed from the {type} type. A value was produced, but it does not come from the wire\'s OWN type.',
      'ui.bom.mass.card.filled': 'Items with mass entered',
      'ui.bom.mass.card.filled.title': 'Items with mass data / total items.',
      'ui.bom.mass.card.maxOd': 'Thickest bundle segment Ø (mm)',
      'ui.bom.mass.card.maxOd.title': 'Pass-through hole, duct and sleeve sizes are chosen from this diameter.',
      'ui.bom.mass.sleeve': 'The thickest bundle segment is {mm} mm. The standard sleeve size matching this diameter: {size}. ' +
        'The suggestion includes a 15% assembly margin; this margin is not a specification value, it is there for ease of fitting.',
      'ui.bom.mass.sleeve.none': 'outside the size table — a custom solution is required',
      'ui.bom.mass.bucketTitle': 'Category Breakdown',
      'ui.bom.mass.col.bucket': 'Category',
      'ui.bom.mass.col.known': 'Known mass',
      'ui.bom.mass.col.share': 'Share of total',
      'ui.bom.mass.knownTotal': 'Known total',
      'ui.bom.mass.zeroHint': 'A category showing 0 g can mean two different things: there is no part of that kind, or there are parts but their masses are not defined. ' +
        'Which one it is can be seen from the list of unknown items below.',
      'ui.bom.mass.unknownTitle': 'Items with Unknown Mass',
      'ui.bom.mass.unknownNone': 'No item with unknown mass — the total covers every item in the project.',
      'ui.bom.mass.unknownNoItems': 'There is no item in the project whose mass would be computed.',
      'ui.bom.mass.unknownHint': 'This is the road map for closing the missing mass data. Connector, contact, accessory, terminal and component masses are read from ' +
        'the massG (grams) field of the part record; they are entered from the manufacturer catalogue or from weighing. Wire mass is normally COMPUTED from the ' +
        'cross-section — if a wire row appears here there is one of three reasons: the AWG could not be resolved, the part number could not be resolved, or the ' +
        'catalogue knows the type but not its mass per metre (coaxials). The remedy is the same in all three: select the wire and enter the value you measured in ' +
        'the "Mass per Metre (g/m)" field of the inspector — a manually entered value takes precedence over the catalogue.',
      'ui.bom.mass.col.kind': 'Kind',
      'ui.bom.mass.col.itemLabel': 'Item',
      'ui.bom.mass.col.count': 'Qty',
      'ui.bom.mass.segTitle': 'Bundle Segments — Diameter and Mass',
      'ui.bom.mass.segEmpty': 'There is no wire joining two entities in the project; no bundle segment could be derived.',
      'ui.bom.mass.segHint': 'The segment mass is ONLY the mass of the wires and the covering in that segment; connectors, contacts and accessories are not included. ' +
        'The segment length is also taken as the length of the longest wire in the group. For these two reasons the sum of the segment masses does not have to equal ' +
        'the project total — this is not an inconsistency, it is two different answers to two different questions. The diameter method is given in the tooltip of each row.',
      'ui.bom.mass.seg.col.seg': 'Segment',
      'ui.bom.mass.seg.col.wires': 'Wires',
      'ui.bom.mass.seg.col.length': 'Length (mm)',
      'ui.bom.mass.seg.col.coreOd': 'Core Ø (mm)',
      'ui.bom.mass.seg.col.od': 'Outer Ø (mm)',
      'ui.bom.mass.seg.col.cover': 'Covering',
      'ui.bom.mass.seg.col.sleeve': 'Suggested sleeve (mm)',
      'ui.bom.mass.seg.col.perM': 'Mass per metre (g/m)',
      'ui.bom.mass.seg.col.mass': 'Mass (g)',
      'ui.bom.mass.seg.col.uncertainty': 'Uncertainty',
      'ui.bom.mass.seg.outOfTable': '— outside table',
      'ui.bom.mass.seg.diameterMissing': '— diameter unknown',
      'ui.bom.mass.seg.title': 'Diameter method: {method} · packing factor k={k}',
      'ui.bom.mass.seg.title.cover': ' · the covering added +{mm} mm to the diameter',
      'ui.bom.mass.unc.noWireMass': '{n} wires without mass',
      'ui.bom.mass.unc.assumedMass': '{n} masses assumed',
      'ui.bom.mass.unc.noOd': '{n} wires without diameter',
      'ui.bom.mass.unc.assumedOd': '{n} diameters assumed',
      'ui.bom.kind.wire': 'Wire',
      'ui.bom.kind.connector': 'Connector',
      'ui.bom.kind.contact': 'Contact',
      'ui.bom.kind.accessory': 'Accessory',
      'ui.bom.kind.terminals': 'Terminal',
      'ui.bom.kind.nodes': 'Bundle point',
      'ui.bom.kind.components': 'In-line component',
      'ui.bom.csv.massTitle': 'MASS / WEIGHT',
      'ui.bom.csv.massLead': 'This block only sums items whose mass is KNOWN. An item without a defined mass is not counted as zero, it is left OUTSIDE the total.',
      'ui.bom.csv.massWarn': 'WARNING: The total below IS NOT AN EXACT WEIGHT. {n} items without a defined mass are outside the calculation; the real weight is ' +
        'GREATER than the total shown. The missing items are listed row by row below, under the heading "ITEMS WITH UNKNOWN MASS".',
      'ui.bom.csv.massAssumed': 'WARNING: the part number of {n} wires could not be resolved; their mass was computed from the {type} default type. ' +
        'A value was produced, but it does not come from the wire\'s OWN type.',
      'ui.bom.csv.massTotal': 'Known mass (g)',
      'ui.bom.csv.massUnknownCount': 'Items with unknown mass',
      'ui.bom.csv.massAssumedCount': 'Wires computed with the default type',
      'ui.bom.csv.massFilled': 'Items with mass entered / total items',
      'ui.bom.csv.massShare': 'Share of total (%)',
      'ui.bom.csv.massZeroHint': 'A category showing 0 can mean two different things: there is no part of that kind, or there are parts but their masses are not ' +
        'defined. Which one it is can be seen from the list of unknown items below.',
      'ui.bom.csv.massUnknownTitle': 'ITEMS WITH UNKNOWN MASS',
      'ui.bom.csv.massUnknownNone': 'No item with unknown mass — the total covers every item in the project.',
      'ui.bom.csv.massNoItems': 'There is no item in the project whose mass would be computed.'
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
  /* BELGE metni — CSV. Dil ZORUNLU (core/i18n.js bölüm 1). */
  function D(key, lang, vars) {
    if (typeof window !== 'undefined' && window.HI18n) { ensureRegistered(); return HI18n.d(key, lang, vars); }
    return localText(key, lang, vars);
  }
  function docLang(state) {
    if (typeof window !== 'undefined' && window.HI18n && HI18n.docLangOf) return HI18n.docLangOf(state);
    const v = state && state.meta ? state.meta.docLang : null;
    return v === 'en' ? 'en' : 'tr';
  }
  function uiLang() {
    if (typeof window !== 'undefined' && window.HI18n && HI18n.getUiLang) return HI18n.getUiLang();
    return 'tr';
  }

  ensureRegistered();

  function h(tag, cls, text) {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }

  function cell(value, onInput, type) {
    const td = document.createElement('td');
    const i = document.createElement('input');
    i.type = type || 'text';
    i.value = value != null ? value : '';
    i.title = String(i.value);
    i.addEventListener('input', () => { i.title = String(i.value); onInput(i.value); });
    i.addEventListener('blur', () => {
      if (window.HHistory && HHistory.breakGroup) HHistory.breakGroup();
    });
    td.appendChild(i);
    return td;
  }

  /* CSV hücresi. SAYILARDA ondalık ayraç VİRGÜLE çevrilir.
   *
   * Dosyanın geri kalanı zaten Türkçe/Avrupa Excel sözleşmesine göre yazılıyor:
   * UTF-8 BOM, ';' ayracı, CRLF satır sonu. Ondalıkların noktayla kalması bu
   * sözleşmenin yarım bırakılmış hâliydi — Türkçe yereldeki Excel "30.82"yi
   * sayı değil METİN okur, hücre sola yaslanır ve toplam alınamaz. Ağırlık
   * bütçesi Excel'de tutulduğu için bu sessiz bir kusurdur: kimse hata görmez,
   * yalnız toplamlar tutmaz.
   *
   * Çevrim YALNIZCA gerçek sayılara uygulanır (typeof 'number'). Metin
   * değerlerine dokunulmaz — parça numaraları ve şartname referansları nokta
   * içerir ('MIL-DTL-17/113', 'HW-1042.01'); onlarda virgüle çevirmek veriyi
   * bozardı.
   *
   * BELGE DİLİ BU DAVRANIŞA DOKUNMAZ: sütun başlıkları İngilizce olsa bile
   * ayraç virgül kalır. Ayraç dilin değil, dosyayı açan Excel'in YERELİNİN
   * sorunudur; İngilizce bir belge üretmek kullanıcının Excel yerelini
   * değiştirmez. (Ayracı dile bağlamak, bugün çalışan ağırlık bütçesini
   * sessizce metne çevirirdi — tam da bu dosyanın kapatmak için var olduğu
   * kusur.)
   *
   * Cirris CSV'si BU YOLDAN GEÇMEZ (ui/cirris.js kendi yazıcısını kullanır) ve
   * geçmemelidir: onu insan değil MAKİNE okur, biçimi test cihazı dayatır. */
  const esc = (v) => {
    const s = typeof v === 'number' && isFinite(v) ? String(v).replace('.', ',') : String(v == null ? '' : v);
    return '"' + s.replace(/"/g, '""') + '"';
  };

  /* ================= "TANIMSIZ" kalem işaretlemesi =================
   *
   * Bir satır İKİ AYRI sebeple tanımsız olabilir ve ikisi bilerek
   * KARIŞTIRILMAZ — kullanıcı hangi eksiği kapatacağını bilmelidir:
   *
   *   P/N yok             Satırın parça numarası boş; kalem sipariş edilemez.
   *   Kütüphane bağı yok  Satırı üreten konektör hiçbir kütüphane kaydına
   *                       bağlı değil. Bu iz satıra core/derive.js tarafından
   *                       bırakılır (undefLibrary = bağsız Ref Des listesi),
   *                       çünkü libraryId VARLIĞIN üstündedir, satırın değil.
   *
   * Biri olmadan öteki olabilir: kullanıcı elle bir P/N yazıp parçayı
   * kütüphaneye hiç eklememiş olabilir (bu MEŞRUDUR — kütüphanede olmayan özel
   * parça), ya da kaydı seçmiş ama numara henüz boş kalmış olabilir.
   *
   * NEDEN P/N SATIRIN KENDİSİNDEN OKUNUR, TÜRETME ANINDA HESAPLANMAZ:
   * kilitli ve elle eklenen satırlara senkronizasyon hiç dokunmaz. Türetme
   * anında konmuş bir bayrak, kullanıcı numarayı yazdıktan sonra da satırda
   * ASILI KALIRDI; işaretin yalan söylemesi, hiç işaret olmamasından kötüdür.
   *
   * Kural Denetimi'ndeki `library-link-missing` / `part-number-missing`
   * kuralları AYNI eksiği varlık düzeyinde raporlar. İki ekran bilerek farklı
   * düzeyde konuşur: denetim "git şu konektörü düzelt" der, malzeme listesi
   * "bu satır tedariğe boş gidiyor" der. Kablo ve kılıf satırları bu yüzden
   * burada işaretlenir ama denetimde bulgu üretmez (gerekçesi core/drc.js'te).
   *
   * DİL: `lang` isteğe bağlıdır ve verilmezse TÜRKÇE'dir. Bu fonksiyon hem
   * ekrandan (arayüz dili) hem CSV'den (belge dili) çağrılıyor; satırın kendisi
   * hangi dile ait olduğunu bilemez, o yüzden dili ÇAĞIRAN söyler. Varsayılanın
   * Türkçe olması eski dışa açık imzayı ('undefOf(row)') aynen korur. */
  function partNumberPresentation(row, lang) {
    const pn = window.HDerive && HDerive.bomPartNumber
      ? HDerive.bomPartNumber(row)
      : { kind: '', value: String(row && row.partNumber != null ? row.partNumber : '').trim(), reference: '' };
    const text = pn.kind ? D('ui.bom.pn.' + pn.kind, lang === 'en' ? 'en' : 'tr', { pn: pn.reference }) : '';
    return { ...pn, text };
  }

  function coverLengthStatus(row, lang) {
    const issue = row?.coverLengthIssue;
    return issue === 'no-route' || issue === 'missing-length'
      ? D('ui.bom.cover.' + issue, lang === 'en' ? 'en' : 'tr')
      : row?.lengthIssue
        ? D('ui.bom.measurement-missing', lang === 'en' ? 'en' : 'tr') : '';
  }

  const visibleQuantity = (value, lang) => typeof value === 'number'
    ? value.toLocaleString(lang === 'en' ? 'en-US' : 'tr-TR', { maximumFractionDigits: 6, useGrouping: false })
    : value;

  function quantityNotes(state, row, lang) {
    const detail = window.HDerive?.detailsFor?.(state, row);
    if (!detail) return [];
    const note = [];
    const en = lang === 'en';
    if (detail.missing.length) {
      note.push((en ? 'Known subtotal' : 'Bilinen ara toplam') + ' ' +
        visibleQuantity(detail.known, lang) + ' ' + detail.unit);
      note.push((en ? 'Missing length' : 'Boyu eksik') + ' · ' + detail.missing.map(use => use.label).join(', '));
    }
    if (row.locked && detail.expected !== null &&
        (detail.expected === '' || row.qty === '' || Number(row.qty) !== detail.expected || detail.unit !== row.unit)) {
      const expected = detail.expected === '' ? (en ? 'unknown' : 'belirsiz')
        : visibleQuantity(detail.expected, lang) + ' ' + detail.unit;
      note.push((en ? 'Calculated quantity' : 'Hesaplanan miktar') + ' · ' + expected);
    }
    const extraPlugs = detail.uses.filter(use => use.status === 'extra-plug');
    if (extraPlugs.length) note.push((en ? 'Unallocated plugs' : 'Yuvaya atanmamış tıpalar') + ' · ' +
      extraPlugs.map(use => use.label + ' × ' + use.amount).join(', '));
    return note;
  }

  function undefOf(r, lang) {
    const lg = (lang === 'en' || lang === 'tr') ? lang : 'tr';
    const pn = partNumberPresentation(r, lg);
    const pnReview = ['template', 'candidate', 'suggested'].includes(pn.kind);
    const noPn = !pn.value && !pnReview;
    /* lib = bağsız Ref Des listesi — PROJE VERİSİDİR, çevrilmez. */
    const lib = String(r && r.undefLibrary != null ? r.undefLibrary : '').trim();
    const coverIssue = coverLengthStatus(r, lg);
    const parts = [];
    if (coverIssue) parts.push(coverIssue);
    if (pnReview || pn.kind === 'missing') parts.push(pn.text);
    else if (noPn) parts.push(D('ui.bom.undef.noPn', lg));
    if (lib) parts.push(D('ui.bom.undef.noLib', lg, { lib: lib }));
    if (r && r.unverifiedLibrary) {
      parts.push(D(r.contactSources ? 'ui.bom.undef.contactReview' : 'ui.bom.undef.unverified', lg, { lib: r.unverifiedLibrary }));
    }
    return {
      noPn, pn, pnReview, coverIssue,
      noLibrary: lib,
      unverified: !!(r && r.unverifiedLibrary),
      undef: parts.length > 0,
      text: parts.join(' · ')
    };
  }

  /* Satır numarası (no) ekrandaki ve CSV'deki "#" sütunuyla AYNI sayıdır:
     kullanıcı özet listedeki kalemi tabloda bulabilmelidir.

     Nesne olmayan satır ATLANIR. Bozuk proje dosyasında state.bom içinde null
     bulunabilir; böyle bir satır zaten hiç çizilemez, onun için "tanımsız"
     demek de anlamsızdır. Atlamak sessiz veri kaybı değildir — o satırın
     görünür bir karşılığı hiç yoktur. */
  function undefRows(state, lang) {
    const out = [];
    (state && Array.isArray(state.bom) ? state.bom : []).forEach((r, i) => {
      if (!r || typeof r !== 'object') return;
      const u = undefOf(r, lang);
      if (u.undef) out.push({ no: i + 1, row: r, undef: u });
    });
    return out;
  }

  /* Tanımsız satırın zemini ve şerit imi.
     styles/app.css'e YAZILMADI: bu iki kural yalnızca bu sayfanın tablosunda
     geçerlidir ve buradaki işaretleme mantığıyla birlikte okunur; ayrı dosyada
     dursaydı biri değişince ötekinin unutulması işten değildi.
     Renk UYDURULMAZ: temanın kendi uyarı değişkenleri kullanılır, böylece açık
     ve koyu temada aynı anlamı taşır. */
  let styleDone = false;
  function ensureStyle() {
    if (styleDone) return;
    styleDone = true;
    /* Sahte / kısıtlı DOM'da (testler) head olmayabilir; sayfa çökmemeli. */
    if (typeof document === 'undefined' || !document.head || !document.createElement) return;
    const st = document.createElement('style');
    st.id = 'bom-undef-style';
    st.textContent =
      '.data-table tr.bom-undef td { background: var(--warn-soft); }' +
      '.data-table tr.bom-undef td:first-child { box-shadow: inset 3px 0 0 var(--warn); }' +
      '.bom-pn-reference { display: block; color: var(--fg-muted, currentColor); font-size: 11px; overflow-wrap: anywhere; }' +
      '.bom-pn-reference:empty { display: none; }' +
      '.bom-pn-selected { margin-left: 5px; font-size: 11px; }' +
      '.bom-catalog { overflow-x: auto; } .data-table.bom-readout { width: 100%; }' +
      '.data-table.bom-readout th,.data-table.bom-readout td { height: auto; white-space: normal; overflow-wrap: anywhere; }' +
      '.bom-readout .bom-content { min-width: 8ch; user-select: text; } .bom-readout .bom-number { min-width: 11ch; }' +
      '.bom-row-edit { display:grid; grid-template-columns: repeat(auto-fit,minmax(165px,1fr)); gap:8px 12px; margin:8px 0; }' +
      '.bom-row-edit label { display:grid; gap:4px; } .bom-row-edit input { width:100%; min-width:0; }' +
      '.bom-filter-bar { display:flex; flex-wrap:wrap; gap:5px; margin:6px 0 12px; }' +
      '.cut-body-table { margin-bottom:10px; } .cut-body-table details { min-width: 10ch; }';
    document.head.appendChild(st);
  }

  /* Tanımsız kalemler CSV bloğu.
     NEDEN CSV'NİN İÇİNDE: ekrandaki "TANIMSIZ" rozeti dosya Excel'e gidince
     KULLANICIYLA GELMEZ. Kütle uyarısı ve Cirris BETA afişi tam bu gerekçeyle
     dosyanın içine yazılıyor (bkz. massCsvLines, ui/cirris.js BETA bloğu);
     burada da aynısı yapılır. Satırın kendi sütununda da işaret vardır
     (toCsv'deki "Tanım Durumu"), bu blok ise listeyi tek tek taramadan
     görülsün diye özet çıkarır. */
  function undefCsvLines(state) {
    const lang = docLang(state);
    const rows = undefRows(state, lang);
    const out = ['', esc('# ' + D('ui.bom.csv.undefTitle', lang))];
    if (!rows.length) {
      out.push(esc('# ' + ((state && state.bom && state.bom.length)
        ? D('ui.bom.csv.undefClean', lang)
        : D('ui.bom.csv.undefEmpty', lang))));
      return out;
    }
    out.push(esc('# ' + D('ui.bom.csv.undefWarn', lang, { n: rows.length })));
    out.push(['ui.bom.col.no', 'ui.bom.col.item', 'ui.bom.col.refDes', 'ui.bom.col.desc',
      'ui.bom.col.qty', 'ui.bom.col.unit', 'ui.bom.csv.undefMissing']
      .map((k) => esc(D(k, lang))).join(';'));
    rows.forEach((x) => {
      /* Satır DEĞERLERİ (kalem adı, Ref Des, açıklama, birim) kullanıcı
         verisidir ve hiçbir dilde çevrilmez. */
      out.push([x.no, x.row.item, x.row.refDes, x.row.description,
        x.row.qty, x.row.unit, x.undef.text].map(esc).join(';'));
    });
    return out;
  }

  /* Kesim listesi CSV bloğu. core/cutlength.js yüklü değilse BOŞ dizi döner —
     malzeme listesi CSV'si eskisi gibi çalışmaya devam eder. */
  function cutCsvLines(state) {
    if (!window.HCutLength || !HCutLength.analyze) return [];
    const lang = docLang(state);
    const res = HCutLength.analyze(state, null);
    const out = ['', esc('# ' + D('ui.bom.csv.cutTitle', lang))];
    /* Payların değerleri ve boş olanların gerekçesi başlıkta taşınır: CSV'yi
       tek başına okuyan kişi hangi payın uygulanmadığını görebilmelidir.
       d.tr / d.unit ÇEKİRDEK metnidir (core/cutlength.js) ve bu ajanın
       kapsamında değildir; İngilizce belgede de Türkçe kalır. */
    HCutLength.PARAM_DEFS.forEach((d) => {
      const v = res.params[d.key];
      out.push([esc('# ' + d.tr + ' (' + d.unit + ')'),
        esc(v === null ? D('ui.bom.csv.cutNotEntered', lang) : v)].join(';'));
    });
    out.push([esc('# ' + D('ui.bom.csv.cutComputed', lang)),
      esc(res.summary.computed + ' / ' + res.summary.jobCount)].join(';'));
    out.push('');
    out.push(['ui.bom.col.no', 'ui.bom.cut.col.wire', 'ui.bom.cut.col.endA', 'ui.bom.cut.col.endB',
      'ui.bom.cut.col.mode', 'ui.bom.cut.col.route', 'ui.bom.cut.col.allowA', 'ui.bom.cut.col.allowB',
      'ui.bom.cut.col.service', 'ui.bom.cut.col.cut', 'ui.bom.col.awgHead', 'ui.bom.col.colorHead',
      'ui.bom.cut.col.marker', 'ui.bom.cut.col.missing'].map((k) => esc(D(k, lang))).join(';'));
    res.standalones.forEach((r, i) => {
      out.push([
        i + 1, r.label, r.endALabel, r.endBLabel,
        r.lengthMode === 'segment' ? D('ui.bom.cut.modeSegment', lang) : D('ui.bom.cut.modeManual', lang),
        r.routeMm == null ? '—' : r.routeMm,
        r.ends[0].mm === null ? D('ui.bom.cut.unknownCaps', lang) : r.ends[0].mm,
        r.ends[1].mm === null ? D('ui.bom.cut.unknownCaps', lang) : r.ends[1].mm,
        r.serviceApplied ? r.serviceMm : D('ui.bom.cut.notApplied', lang),
        r.cutMm === null ? D('ui.bom.cut.notComputed', lang) : r.cutMm,
        r.awg, r.colorCode, r.markerText, r.missing.join(' ')
      ].map(esc).join(';'));
    });
    if (res.bodies.length) {
      out.push('', esc('# ' + D('ui.bom.cut.bodies', lang)));
      out.push(['ui.bom.cut.col.wire','ui.bom.cut.bodyRoute','ui.bom.cut.bodyCut','ui.bom.cut.purchase']
        .map(key => esc(D(key, lang))).join(';'));
      res.bodies.forEach(body => out.push([body.label, body.routeMm, body.cutMm, body.purchaseMm].map(esc).join(';')));
      out.push('', esc('# ' + D('ui.bom.cut.preparation', lang, {n:res.bodies.reduce((n,body)=>n+body.preparation.length,0)})));
      out.push(['ui.bom.cut.col.wire','ui.bom.col.refDes','ui.bom.cut.col.ends','ui.bom.cut.stripA','ui.bom.cut.stripB']
        .map(key => esc(D(key, lang))).join(';'));
      res.bodies.forEach(body => body.preparation.forEach(w => out.push(
        [body.label, w.label, w.endALabel + ' → ' + w.endBLabel, w.stripA, w.stripB].map(esc).join(';'))));
    }
    return out;
  }

  /* Kütle dökümü CSV bloğu. core/mass.js yüklü değilse BOŞ dizi döner —
     kesim listesiyle birebir aynı gerekçe (bkz. cutCsvLines).

     NEDEN CSV'YE GİRİYOR: kullanıcı ağırlık bütçesini Excel'de tutuyor; ekrandaki
     kütle bölümünü elle kopyalamak hem yorucu hem hataya açıktır.

     NEDEN UYARI SATIRLARI DA CSV'NİN İÇİNDE: ekranda toplamın yanında
     "KESİN AĞIRLIK DEĞİLDİR" bandı ve bilinmeyen kalem sayısı duruyor. CSV
     Excel'e taşınınca ekrandan KOPUYOR; uyarı kullanıcıyla birlikte gelmezse
     geriye bağlamsız bir sayı kalır ve o sayı bütçeye "kesin ağırlık" diye
     girer. Sayıyı bağlamından koparmak verinin kendisini yanlışlamaktır, bu
     yüzden uyarı satırları dosyanın İÇİNE yazılır.

     İkinci bir hesap YAPILMAZ: bütün sayılar ekranı besleyen HMass.report()
     çıktısından gelir — CSV ile ekran ayrışamasın diye. Kategori adları
     (b.tr) ÇEKİRDEKTEN gelir ve orada tek dillidir; ikinci bir karşılık tablosu
     açmak, kategori değiştiği gün ekranla CSV'yi ayrıştırırdı. */
  function massCsvLines(state) {
    if (!window.HMass || !HMass.report) return [];
    const lang = docLang(state);
    const rep = HMass.report(state);
    const m = rep.mass;
    const out = ['', esc('# ' + D('ui.bom.csv.massTitle', lang))];

    out.push(esc('# ' + D('ui.bom.csv.massLead', lang)));
    if (m.unknownCount) {
      out.push(esc('# ' + D('ui.bom.csv.massWarn', lang, { n: m.unknownCount })));
    }
    if (m.assumedWireCount) {
      out.push(esc('# ' + D('ui.bom.csv.massAssumed', lang,
        { n: m.assumedWireCount, type: HMass.DEFAULT_TYPE })));
    }
    if (m.estimatedSharedSleeveCount) {
      out.push(esc('# ' + D('ui.bom.mass.sharedSleeves', lang, { n: m.estimatedSharedSleeveCount })));
    }
    /* rep.note çekirdeğin YÖNTEM notudur; ikinci bir kopyası tutulmaz. */
    out.push(esc('# ' + rep.note));

    /* Özet satırları kesim listesindeki "# etiket";"değer" desenini izler. */
    out.push([esc('# ' + D('ui.bom.csv.massTotal', lang)), esc(m.total)].join(';'));
    out.push([esc('# ' + D('ui.bom.csv.massUnknownCount', lang)), esc(m.unknownCount)].join(';'));
    out.push([esc('# ' + D('ui.bom.csv.massAssumedCount', lang)), esc(m.assumedWireCount)].join(';'));
    out.push([esc('# ' + D('ui.bom.csv.massFilled', lang)),
      esc(m.knownItemCount + ' / ' + m.itemCount)].join(';'));

    /* --- Kategori dökümü: ekrandaki tabloyla aynı satırlar, aynı sıra --- */
    out.push('');
    out.push([D('ui.bom.col.no', lang), D('ui.bom.mass.col.bucket', lang),
      D('ui.bom.csv.massTotal', lang), D('ui.bom.csv.massShare', lang)].map(esc).join(';'));
    rep.buckets.forEach((b, i) => {
      /* Pay ekrandakiyle AYNI biçimde yuvarlanır; '%' imi başlıkta olduğu için
         hücreye yazılmaz — Excel'de sayı kalsın diye. */
      const share = m.total > 0 ? (Math.round((b.grams / m.total) * 1000) / 10) : '';
      out.push([i + 1, b.tr, b.grams, share].map(esc).join(';'));
    });
    out.push(['', D('ui.bom.mass.knownTotal', lang), m.total, m.total > 0 ? 100 : ''].map(esc).join(';'));
    /* Ekrandaki "0 g iki şey anlatabilir" ipucu CSV'de de gerekli — hatta daha
       çok: Excel'de "Konektör gövdesi 0" satırını gören kişi projede konektör
       olmadığını sanabilir, oysa kütleleri girilmemiş olabilir. */
    out.push(esc('# ' + D('ui.bom.csv.massZeroHint', lang)));

    /* --- Bilinmeyen kalemler: Excel'e taşınması gereken ASIL bilgi --- */
    out.push('');
    out.push(esc('# ' + D('ui.bom.csv.massUnknownTitle', lang)));
    if (!m.unknownItems.length) {
      out.push(esc('# ' + (m.itemCount
        ? D('ui.bom.csv.massUnknownNone', lang)
        : D('ui.bom.csv.massNoItems', lang))));
    } else {
      out.push([D('ui.bom.col.no', lang), D('ui.bom.mass.col.kind', lang),
        D('ui.bom.mass.col.itemLabel', lang), D('ui.bom.mass.col.count', lang)].map(esc).join(';'));
      m.unknownItems.forEach((it, i) => {
        /* it.label VERİDİR (parça / Ref Des); yalnız TÜR adı çevrilir. */
        out.push([i + 1, kindLabel(it.kind, lang), it.label, it.count].map(esc).join(';'));
      });
    }
    return out;
  }

  function toCsv(state) {
    const lang = docLang(state);
    /* Sütun başlıkları BELGE dilinden gelir (gerekçe dosya başında). İki dilin
       başlık dizisi bilerek YAN YANA ve AÇIK yazılıdır: bu satır dizisi bir
       SÖZLEŞMEDİR — sıra değişirse dosyayı sütun sırasına göre okuyan makrolar
       ve tests/undefpart-test.js sessizce kırılır. Anahtarların ardına
       gizlenmiş bir sıra, o sözleşmeyi tek bakışta okunmaz yapardı.

       "Tanım Durumu" sütunu SONA eklenir: mevcut sütunların yeri kaymasın diye. */
    const head = (lang === 'en')
      ? ['#', 'Item', 'Ref Des', 'Part No', 'EHSİM Stock No', 'Description', 'Qty', 'Unit', 'Manufacturer', 'Note', 'Definition Status']
      : ['#', 'Kalem', 'Ref Des', 'Parça No', 'EHSİM Stok No', 'Açıklama', 'Miktar', 'Birim', 'Üretici', 'Not', 'Tanım Durumu'];
    const lines = [head.map(esc).join(';')];
    state.bom.forEach((r, i) => {
      const u = undefOf(r, lang);
      const notes = [r.notes, ...quantityNotes(state, r, lang)].filter(Boolean).join(' · ');
      lines.push([i + 1, r.item, r.refDes, u.pn.value, r.ehsimStockNo, r.description, r.qty, r.unit, r.manufacturer, notes,
        u.undef ? D('ui.bom.undef.cell', lang, { what: u.text }) : u.pn.text].map(esc).join(';'));
    });
    undefCsvLines(state).forEach((l) => lines.push(l));
    cutCsvLines(state).forEach((l) => lines.push(l));
    massCsvLines(state).forEach((l) => lines.push(l));
    return '﻿' + lines.join('\r\n');
  }

  /* ================= Kesim Listesi =================
   *
   * Tezgâhta kesilen tel, uçtan uca mesafe DEĞİLDİR:
   *   kesim boyu = güzergâh boyu + uç payları + servis kıvrımı
   * Hesabın tamamı ve her payın KAYNAĞI core/cutlength.js başında yazılıdır.
   *
   * Paylar proje dosyasında (state.cutParams) tutulur; imalat evrakının
   * parçasıdır ve projeyle birlikte taşınır.
   */

  function cutParamsOf(state) {
    if (!state.cutParams || typeof state.cutParams !== 'object') {
      state.cutParams = HCutLength.normalizeParams(null);
    }
    return state.cutParams;
  }

  function renderCutParams(state) {
    const box = h('div', 'cirris-params');
    box.appendChild(h('div', 'cirris-params-title', T('ui.bom.cut.paramsTitle')));
    const params = cutParamsOf(state);

    HCutLength.PARAM_DEFS.forEach((d) => {
      const fld = h('div', 'fld');
      /* d.tr / d.unit / d.hint ÇEKİRDEK metnidir (core/cutlength.js); burada
         ikinci bir kopya tutulmaz, olduğu gibi gösterilir. */
      fld.appendChild(h('label', null, d.tr + ' (' + d.unit + ')'));
      const inp = document.createElement('input');
      inp.type = 'text';
      inp.inputMode = 'decimal';
      if (d.min != null) inp.min = d.min;
      if (d.max != null) inp.max = d.max;
      if (d.step != null) inp.step = d.step;
      if (d.placeholder) inp.placeholder = d.placeholder;
      inp.value = params[d.key] == null ? '' : String(params[d.key]);
      /* change: her tuş vuruşunda değil, onayda uygulanır — aksi hâlde tablo
         yeniden çizilir ve alan odağı kaybolurdu. */
      inp.addEventListener('change', () => {
        const value = window.HProjectFile?.userDecimal ? HProjectFile.userDecimal(inp.value) :
          inp.value.trim() === '' ? null : Number(inp.value.replace(',', '.'));
        if (value !== null && (!Number.isFinite(value) || (d.min != null && value < d.min) ||
            (d.max != null && value > d.max))) {
          inp.setAttribute('aria-invalid', 'true');
          return;
        }
        inp.removeAttribute('aria-invalid');
        const next = Object.assign({}, params);
        next[d.key] = value;
        state.cutParams = HCutLength.normalizeParams(next);
        onChange('kesim-pay');
      });
      fld.appendChild(inp);
      fld.appendChild(h('div', 'fld-hint', d.hint));
      box.appendChild(fld);
    });
    return box;
  }

  function renderCutList(state) {
    const wrap = h('div', 'cut-list-block');
    wrap.id = 'bomCutList';
    wrap.tabIndex = -1;
    const res = HCutLength.analyze(state, null);

    const header = h('div', 'panel-header');
    const left = h('div');
    left.appendChild(h('h2', null, T('ui.bom.cut.title')));
    left.appendChild(h('div', 'panel-sub',
      T('ui.bom.cut.sub', { n: res.summary.jobCount, c: res.summary.computed }) +
      (res.summary.missing ? T('ui.bom.cut.sub.missing', { n: res.summary.missing }) : '')));
    header.appendChild(left);
    wrap.appendChild(header);

    wrap.appendChild(h('div', 'panel-hint', T('ui.bom.cut.hint')));

    if (!res.summary.serviceApplied) {
      wrap.appendChild(h('div', 'panel-hint', T('ui.bom.cut.noService')));
    }

    wrap.appendChild(renderCutParams(state));
    const mm = value => value === null ? '—' : String(value);
    wrap.appendChild(h('div', 'panel-sub', T('ui.bom.cut.jobSum', {
      wire: mm(res.summary.standaloneCutMm), body: mm(res.summary.bodyCutMm), purchase: mm(res.summary.bodyPurchaseMm)
    })));
    if (res.bodies.length) {
      wrap.appendChild(h('h3', '', T('ui.bom.cut.bodies')));
      const bodyTable = massTable(['ui.bom.cut.col.wire','ui.bom.cut.bodyRoute','ui.bom.cut.bodyCut',
        'ui.bom.cut.purchase','ui.bom.col.note'].map(key => T(key)));
      bodyTable.className += ' cut-body-table';
      res.bodies.forEach(body => {
        const row = massRow(bodyTable, [body.label, mm(body.routeMm), mm(body.cutMm), mm(body.purchaseMm), '']);
        if (!body.preparation.length) return;
        const details = h('details', 'cut-body-preparation');
        details.appendChild(h('summary', '', T('ui.bom.cut.preparation', {n:body.preparation.length})));
        const prepTable = massTable(['ui.bom.cut.col.wire','ui.bom.cut.col.ends',
          'ui.bom.cut.stripA','ui.bom.cut.stripB'].map(key => T(key)));
        body.preparation.forEach(item => massRow(prepTable,
          [item.label, item.endALabel + ' → ' + item.endBLabel, mm(item.stripA), mm(item.stripB)]));
        details.appendChild(prepTable);
        row.lastElementChild.appendChild(details);
      });
      wrap.appendChild(bodyTable);
    }
    if (!res.standalones.length) {
      if (!res.bodies.length) wrap.appendChild(h('div', 'empty-note', T('ui.bom.cut.empty')));
      return wrap;
    }
    if (res.bodies.length) wrap.appendChild(h('h3', '', T('ui.bom.cut.individual')));

    const table = document.createElement('table');
    table.className = 'data-table';
    const thead = document.createElement('tr');
    ['ui.bom.col.no', 'ui.bom.cut.col.wire', 'ui.bom.cut.col.ends', 'ui.bom.cut.col.mode',
      'ui.bom.cut.col.route', 'ui.bom.cut.col.allowAShort', 'ui.bom.cut.col.allowBShort',
      'ui.bom.cut.col.serviceShort', 'ui.bom.cut.col.cut', 'ui.bom.col.awgHead',
      'ui.bom.col.colorHead', 'ui.bom.col.note'].forEach((k) => {
        const th = document.createElement('th'); th.textContent = T(k); thead.appendChild(th);
      });
    table.appendChild(thead);

    const td = (text, cls) => {
      const c = document.createElement('td');
      c.textContent = text;
      if (cls) c.className = cls;
      return c;
    };
    const endCell = (e) => {
      const c = document.createElement('td');
      c.textContent = e.mm === null ? T('ui.bom.cut.endUnknown') : String(e.mm);
      /* e.kindTr / e.source / x.tr ÇEKİRDEK metnidir (core/cutlength.js). */
      c.title = e.kindTr + ' — ' + e.source +
        (e.parts.length ? '  (' + e.parts.map((x) => x.tr + ' ' + x.mm).join(' + ') + ')' : '');
      return c;
    };

    res.standalones.forEach((r, i) => {
      const tr = document.createElement('tr');
      tr.appendChild(td(String(i + 1)));
      /* r.label / uç adları / AWG / renk kodu VERİDİR; çevrilmez. */
      tr.appendChild(td(r.label));
      tr.appendChild(td(r.endALabel + ' → ' + r.endBLabel));
      tr.appendChild(td(r.lengthMode === 'segment' ? T('ui.bom.cut.modeSegment') : T('ui.bom.cut.modeManual')));
      tr.appendChild(td(r.routeMm == null ? '—' : String(r.routeMm)));
      tr.appendChild(endCell(r.ends[0]));
      tr.appendChild(endCell(r.ends[1]));
      tr.appendChild(td(r.serviceApplied ? String(r.serviceMm) : T('ui.bom.cut.notApplied')));
      tr.appendChild(td(r.cutMm === null ? '—' : String(r.cutMm)));
      tr.appendChild(td(r.awg || '—'));
      tr.appendChild(td(r.colorCode || '—'));
      tr.appendChild(td(r.missing.join(' ')));
      table.appendChild(tr);
    });
    wrap.appendChild(table);

    return wrap;
  }

  /* ================= Kütle / Ağırlık =================
   *
   * Bölüm BOM sayfasındadır çünkü eksik kütle bir MALZEME verisidir: kapatıldığı
   * yer parça kaydıdır, çizim değil. Kullanıcı burada zaten parça listesine
   * bakarken hangi parçanın kütlesinin girilmediğini görür.
   *
   * TASARIM KURALI — core/mass.js "bilinmeyeni sıfır saymaz"; bu bölüm de o
   * duruşu bozmaz. Toplam TEK BAŞINA gösterilmez, bilinmeyen kalem adedi hep
   * yanındadır. Aksi hâlde konektör kütleleri hiç girilmemiş bir demetin
   * "184 g" yazan toplamı uçuş ağırlık bütçesine doğru sayı diye girerdi;
   * gerçek ağırlık birkaç katı olabilir. Bu yüzden başlık "Bilinen kütle"dir,
   * "Toplam ağırlık" değil.
   *
   * Kütlesi bilinmeyen kalemler listesi bölümün EN DEĞERLİ parçasıdır: eksik
   * veriyi kapatmanın yol haritası odur, bu yüzden gizlenmez ve katlanmaz.
   */

  /* unknownItems[].kind çekirdek modülün iç kimliğidir; kullanıcıya kendi
     dilindeki karşılığı gösterilir. Karşılığı olmayan kimlik SATIRI DÜŞÜRMEZ,
     kimliğiyle yazılır — sessizce kaybolan kalem, kapatılmamış eksik veri
     demektir. */
  const KIND_KEYS = ['wire', 'connector', 'contact', 'accessory', 'terminals', 'nodes', 'components'];
  function kindLabel(kind, lang) {
    if (KIND_KEYS.indexOf(kind) < 0) return kind;
    return lang ? D('ui.bom.kind.' + kind, lang) : T('ui.bom.kind.' + kind);
  }

  function massCard(cls, value, label, title) {
    const card = h('div', 'drc-sum-card' + (cls ? ' ' + cls : ''));
    card.appendChild(h('div', 'drc-sum-n', value));
    card.appendChild(h('div', 'drc-sum-t', label));
    if (title) card.title = title;
    return card;
  }

  function massTable(heads) {
    const table = document.createElement('table');
    table.className = 'data-table';
    const thead = document.createElement('tr');
    heads.forEach((t) => { const th = document.createElement('th'); th.textContent = t; thead.appendChild(th); });
    table.appendChild(thead);
    return table;
  }

  function massRow(table, values, title) {
    const tr = document.createElement('tr');
    values.forEach((v) => { const c = document.createElement('td'); c.textContent = v; tr.appendChild(c); });
    if (title) tr.title = title;
    table.appendChild(tr);
    return tr;
  }

  /* Bir parçanın belirsizlik özeti. Boş dönmek YERİNE '—' yazılır; boş hücre
     "sorun yok" ile "bakılmadı" arasındaki farkı gizlerdi. */
  function segUncertainty(s) {
    const bits = [];
    if (s.unknownMassCount) bits.push(T('ui.bom.mass.unc.noWireMass', { n: s.unknownMassCount }));
    if (s.assumedMassCount) bits.push(T('ui.bom.mass.unc.assumedMass', { n: s.assumedMassCount }));
    if (s.unknownOdCount) bits.push(T('ui.bom.mass.unc.noOd', { n: s.unknownOdCount }));
    if (s.assumedOdCount) bits.push(T('ui.bom.mass.unc.assumedOd', { n: s.assumedOdCount }));
    return bits.length ? bits.join(' · ') : '—';
  }

  function renderMassBlock(state) {
    const wrap = h('div', 'mass-block');
    wrap.id = 'bomMass';
    wrap.tabIndex = -1;
    const rep = HMass.report(state);
    const m = rep.mass;

    const header = h('div', 'panel-header');
    const left = h('div');
    left.appendChild(h('h2', null, T('ui.bom.mass.title')));
    /* Özet cümlesi çekirdek modülün kendi metnidir; arayüz onu yeniden
       yazmaz ki "bilinen kütle" ifadesi iki yerde ayrışmasın. */
    left.appendChild(h('div', 'panel-sub', HMass.summaryText(m)));
    header.appendChild(left);
    wrap.appendChild(header);

    if (m.unknownCount) {
      const w = h('div', 'warn-banner');
      w.appendChild(h('span', null, '⚠'));
      w.appendChild(h('span', null, T('ui.bom.mass.warn', { n: m.unknownCount })));
      wrap.appendChild(w);
    }

    const cards = h('div', 'drc-summary');
    /* Kart sayısı DRC sayfasındakinden fazla; dar pencerede taşmak yerine alt
       satıra insin diye tek özellik burada geçilir (yeni sınıf açmaya değmez). */
    cards.style.flexWrap = 'wrap';
    cards.appendChild(massCard('sev-info', HMass.formatGrams(m.total),
      T('ui.bom.mass.card.known'), T('ui.bom.mass.card.known.title')));
    cards.appendChild(massCard(m.unknownCount ? 'sev-error' : '', String(m.unknownCount),
      T('ui.bom.mass.card.unknown'), T('ui.bom.mass.card.unknown.title')));
    cards.appendChild(massCard(m.assumedWireCount ? 'sev-warning' : '', String(m.assumedWireCount),
      T('ui.bom.mass.card.assumed'),
      T('ui.bom.mass.card.assumed.title', { type: HMass.DEFAULT_TYPE })));
    cards.appendChild(massCard('', m.knownItemCount + ' / ' + m.itemCount,
      T('ui.bom.mass.card.filled'), T('ui.bom.mass.card.filled.title')));
    if (rep.maxOdMm > 0 && !rep.unknownOdSegments) {
      /* Birim kart sayısının içinde değil etiketinde: "5.01 mm" 26 px yazıyla
         kart genişliğine sığmıyor ve kartı komşularından uzun yapıyordu. */
      cards.appendChild(massCard('', String(rep.maxOdMm),
        T('ui.bom.mass.card.maxOd'), T('ui.bom.mass.card.maxOd.title')));
    }
    wrap.appendChild(cards);

    /* Yöntem notu doğrudan çekirdek modülden gelir: doluluk faktörünün
       şartname değeri OLMADIĞI uyarısı arayüzde kopyalanmaz, taşınır. */
    wrap.appendChild(h('div', 'panel-hint', rep.note));
    if (m.estimatedSharedSleeveCount) {
      wrap.appendChild(h('div', 'panel-hint', T('ui.bom.mass.sharedSleeves', { n: m.estimatedSharedSleeveCount })));
    }

    if (rep.maxOdMm > 0 && !rep.unknownOdSegments) {
      const sz = HMass.sleeveSizeFor(rep.maxOdMm);
      wrap.appendChild(h('div', 'panel-hint', T('ui.bom.mass.sleeve', {
        mm: rep.maxOdMm,
        size: sz != null ? (sz + ' mm') : T('ui.bom.mass.sleeve.none')
      })));
    }

    /* --- 1. Kategori dökümü --- */
    wrap.appendChild(h('div', 'section-title', T('ui.bom.mass.bucketTitle')));
    const bt = massTable([T('ui.bom.mass.col.bucket'), T('ui.bom.mass.col.known'), T('ui.bom.mass.col.share')]);
    rep.buckets.forEach((b) => {
      const share = m.total > 0 ? (Math.round((b.grams / m.total) * 1000) / 10) + ' %' : '—';
      /* b.tr ÇEKİRDEK kategori adıdır; ikinci bir karşılık tablosu açılmadı. */
      massRow(bt, [b.tr, HMass.formatGrams(b.grams), share]);
    });
    /* Toplam satırı: kalemlerin toplamı ile üstteki kartın aynı sayı olduğunu
       kullanıcı gözle doğrulayabilsin diye tabloda da tekrarlanır. */
    massRow(bt, [T('ui.bom.mass.knownTotal'), HMass.formatGrams(m.total), m.total > 0 ? '100 %' : '—'])
      .style.fontWeight = '700';
    wrap.appendChild(bt);
    wrap.appendChild(h('div', 'panel-hint', T('ui.bom.mass.zeroHint')));

    /* --- 2. Kütlesi bilinmeyen kalemler --- */
    wrap.appendChild(h('div', 'section-title', T('ui.bom.mass.unknownTitle')));
    if (!m.unknownItems.length) {
      wrap.appendChild(h('div', 'empty-note',
        m.itemCount ? T('ui.bom.mass.unknownNone') : T('ui.bom.mass.unknownNoItems')));
    } else {
      wrap.appendChild(h('div', 'panel-hint', T('ui.bom.mass.unknownHint')));
      const ut = massTable([T('ui.bom.col.no'), T('ui.bom.mass.col.kind'),
        T('ui.bom.mass.col.itemLabel'), T('ui.bom.mass.col.count')]);
      m.unknownItems.forEach((it, i) => {
        /* it.label VERİDİR (parça / Ref Des); yalnız TÜR adı çevrilir. */
        massRow(ut, [String(i + 1), kindLabel(it.kind), it.label, String(it.count)]);
      });
      wrap.appendChild(ut);
    }

    /* --- 3. Demet parçaları: çap, kılıf ölçüsü, birim kütle --- */
    wrap.appendChild(h('div', 'section-title', T('ui.bom.mass.segTitle')));
    if (!rep.segments.length) {
      wrap.appendChild(h('div', 'empty-note', T('ui.bom.mass.segEmpty')));
    } else {
      wrap.appendChild(h('div', 'panel-hint', T('ui.bom.mass.segHint')));
      const st = massTable([T('ui.bom.col.no'), T('ui.bom.mass.seg.col.seg'), T('ui.bom.mass.seg.col.wires'),
        T('ui.bom.mass.seg.col.length'), T('ui.bom.mass.seg.col.coreOd'), T('ui.bom.mass.seg.col.od'),
        T('ui.bom.mass.seg.col.cover'), T('ui.bom.mass.seg.col.sleeve'), T('ui.bom.mass.seg.col.perM'),
        T('ui.bom.mass.seg.col.mass'), T('ui.bom.mass.seg.col.uncertainty')]);
      rep.segments.forEach((s, i) => {
        massRow(st, [
          String(i + 1),
          /* Uç adları ve kaplama tipi VERİ / KATALOG değeridir; çevrilmez. */
          s.from + ' → ' + s.to,
          String(s.count),
          s.lengthMm == null ? '—' : String(s.lengthMm),
          s.coreOdMm == null ? '—' : String(s.coreOdMm),
          s.odMm == null ? '—' : String(s.odMm),
          s.coverType ? s.coverType + ' (' + s.coverSource + ')' : '—',
          s.odMm == null ? T('ui.bom.mass.seg.diameterMissing') :
            s.sleeveSize == null ? T('ui.bom.mass.seg.outOfTable') : String(s.sleeveSize),
          s.massPerMeter == null ? '—' : String(s.massPerMeter),
          s.massGrams == null ? '—' : String(s.massGrams),
          segUncertainty(s)
        ], T('ui.bom.mass.seg.title', { method: s.odMethod, k: s.packing }) +
          (s.coverGrowthMm ? T('ui.bom.mass.seg.title.cover', { mm: s.coverGrowthMm }) : ''));
      });
      wrap.appendChild(st);
    }

    return wrap;
  }

  function sourceSelections(state, uses) {
    const targets = uses.flatMap(use => {
      if (use.kind === 'cable') return HSchema.cableWires(state, HSchema.findCable(state, use.id))
        .map(wire => ({ type: 'wire', id: wire.id }));
      if (use.kind === 'segment') {
        const segment = state.segments.find(row => row.id === use.id);
        return segment ? HSchema.wiresOnSegment(state, segment).map(wire => ({ type: 'wire', id: wire.id })) : [];
      }
      if (use.kind === 'wireGroup') {
        const group = HSchema.findWireGroup(state, use.id);
        return (group?.wireIds || []).map(id => ({ type: 'wire', id }));
      }
      return [{ type: use.kind, id: use.id }];
    });
    return Array.from(new Map(targets.map(target => [JSON.stringify(target), target])).values());
  }

  function rowDetail(state, row, lang) {
    const pane = h('div', 'bom-row-detail');
    const u = undefOf(row, lang);
    const pn = u.pn.value || u.pn.reference;
    pane.appendChild(h('strong', null, [row.item, row.refDes].filter(Boolean).join(' · ')));
    if (pn) {
      const line = h('div', 'bom-copy-line');
      const number = h('code', 'bom-full-pn', pn);
      number.tabIndex = -1;
      const btn = h('button', 'mini-btn', T(u.pn.value ? 'ui.bom.copyPn' : 'ui.bom.copyRef'));
      const notice = h('span', 'contact-ref-note');
      notice.setAttribute('role', 'status');
      btn.type = 'button';
      btn.addEventListener('click', async () => {
        try {
          await navigator.clipboard.writeText(pn);
          notice.textContent = T('ui.bom.copied');
        } catch (_) {
          number.focus();
          window.getSelection().selectAllChildren(number);
          notice.textContent = T('ui.bom.copySelect');
        }
      });
      line.append(number, btn, notice);
      pane.appendChild(line);
    }
    if (u.text) pane.appendChild(h('div', 'contact-ref-note', u.text));
    if (row.description) pane.appendChild(h('div', null, row.description));
    if (row.notes) pane.appendChild(h('div', null, row.notes));
    const en = lang === 'en';
    for (const note of quantityNotes(state, row, lang)) pane.appendChild(h('div', 'contact-ref-note', note));
    const usage = window.HDerive?.detailsFor?.(state, row);
    if (usage?.uses.length) {
      const details = h('details', 'bom-uses');
      details.append(h('summary', '', (en ? 'Quantity sources' : 'Miktarı oluşturan kullanımlar') + ' (' + usage.uses.length + ')'));
      const list = h('ul');
      const statusLabels = {
        'installed-spare': en ? 'Installed spare contact' : 'Takılı yedek kontak',
        installed: en ? 'Installed contact' : 'Takılı kontak',
        planned: en ? 'Contact required by wiring' : 'Tel için gerekli kontak',
        'allocated-plug': en ? 'Allocated plug' : 'Yuvaya atanmış tıpa',
        'extra-plug': en ? 'Unallocated plugs' : 'Yuvaya atanmamış tıpa'
      };
      for (const use of usage.uses) {
        const amount = use.amount === null ? (en ? 'Length unknown' : 'Boy belirsiz')
          : visibleQuantity(use.amount, lang) + ' ' + usage.unit;
        list.append(h('li', '', [use.label, amount, statusLabels[use.status]].filter(Boolean).join(' · ')));
      }
      details.append(list);
      const targets = sourceSelections(state, usage.uses);
      if (targets.length && window.HDiagram && window.HApp) {
        const find = h('button', 'mini-btn', en ? 'Show all uses on drawing' : 'Tüm kullanımları çizimde göster');
        find.type = 'button';
        find.addEventListener('click', () => {
          HApp.switchTab('diagram');
          HDiagram.focusEntity(targets[0]);
          HDiagram.setSelections(targets);
          const classes = { connector: 'conn-group', terminal: 'term-group', node: 'node-group',
            component: 'comp-group', wire: 'wire-group' };
          const keys = new Set(targets.map(target => classes[target.type] + ':' + target.id));
          document.querySelectorAll('#tab-diagram g[data-id]').forEach(node => {
            if (Array.from(node.classList).some(name => keys.has(name + ':' + node.dataset.id)))
              node.classList.add('engineering-focus');
          });
        });
        details.append(find);
      }
      pane.append(details);
    }
    const keys = ['catalog', 'entered', 'review', 'saved', 'suggested', 'missing'];
    const sources = h('dl', 'bom-contact-sources');
    keys.forEach(kind => {
      const refs = row.contactSources?.[kind];
      if (refs) sources.append(h('dt', null, T('ui.bom.source.' + kind)), h('dd', null, refs));
    });
    if (sources.childElementCount) pane.appendChild(sources);
    return pane;
  }

  function render() {
    const state = getState();
    if (renderedState !== state) {
      renderedState = state;
      activeRowId = '';
      bomFilter = 'all';
    }
    container.innerHTML = '';
    ensureStyle();

    /* Ekranda ARAYÜZ dili geçerlidir; CSV kendi dilini kendisi ister. */
    const lang = uiLang();

    const header = h('div', 'panel-header');
    const left = h('div');
    left.appendChild(h('h2', null, T('ui.bom.title')));
    /* Sayaç özetin İÇİNDE: kullanıcı listeyi tek tek taramadan kaç kalemin
       tanımsız olduğunu görmeli. Sıfırken hiç yazılmaz — "0 tanımsız" satırı
       her açılışta yer kaplar ve bir süre sonra okunmaz olur.
       'adet' ÇEVRİLMEZ: satırın BİRİM alanının değeridir (veri), etiket değil. */
    const summary = h('div', 'panel-sub');
    left.appendChild(summary);
    header.appendChild(left);

    const actions = h('div', 'panel-actions');
    const syncBtn = h('button', 'tbtn', T('ui.bom.sync'));
    syncBtn.addEventListener('click', () => { HDerive.syncBom(state); onChange('bom-sync'); });
    const addBtn = h('button', 'tbtn', T('ui.bom.add'));
    addBtn.addEventListener('click', () => {
      activeRowId = HSchema.nextId('bom');
      bomFilter = 'all';
      state.bom.push({
        id: activeRowId, auto: false, locked: true, item: '', refDes: '',
        /* unit: 'adet' bir VERİ değeridir (core/derive.js de aynısını yazar) ve
           arayüz diline bağlanamaz — bağlansaydı İngilizce ekranda eklenen satır
           Türkçe satırlarla aynı birimde sayılmazdı ve üstteki toplam bozulurdu. */
        partNumber: '', ehsimStockNo: '', description: '', qty: 1, unit: 'adet', manufacturer: '', notes: ''
      });
      onChange('bom-ekle');
      document.getElementById('bom-edit-item')?.focus();
    });
    const csvBtn = h('button', 'tbtn', T('ui.bom.csv'));
    csvBtn.title = T('ui.bom.csv.title');
    csvBtn.addEventListener('click', () => {
      const blob = new Blob([toCsv(state)], { type: 'text/csv;charset=utf-8' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = (state.meta.drawingNumber || 'harness').replace(/[^a-z0-9\-_]+/gi, '_') + '_BOM.csv';
      a.click();
      if (window.HApp) HApp.toast(T('ui.bom.csv.done'));
    });
    actions.appendChild(syncBtn); actions.appendChild(addBtn); actions.appendChild(csvBtn);
    header.appendChild(actions);
    container.appendChild(header);

    container.appendChild(h('div', 'panel-hint', T('ui.bom.readHint')));

    const notices = h('div', 'bom-filter-bar');
    container.appendChild(notices);
    const matches = {
      all: () => true,
      missing: u => u.noPn || u.noLibrary,
      unverified: u => u.unverified,
      review: u => u.pnReview,
      length: u => u.coverIssue,
      supply: (_, row) => row.supplyConflict
    };

    function updateSummary() {
      const counts = Object.fromEntries(Object.keys(matches).map(id => [id, 0]));
      let pending = 0, qty = 0;
      for (const row of state.bom) {
        const status = undefOf(row,lang);
        if (status.undef) pending++;
        if (row.unit === 'adet') qty += Number(row.qty) || 0;
        Object.entries(matches).forEach(([id, match]) => { if (match(status, row)) counts[id]++; });
      }
      summary.textContent = T('ui.bom.sub', { n:state.bom.length, q:qty }) +
        (pending ? T(counts.unverified ? 'ui.bom.sub.review' : 'ui.bom.sub.undef', { n:pending }) : '');
      notices.innerHTML = '';
      for (const [id, n] of Object.entries(counts)) {
        if (id !== 'all' && !n && bomFilter !== id) continue;
        const button = h('button', 'tbtn' + (bomFilter === id ? ' on' : ''),
          T('ui.bom.filter.' + id) + ' (' + n + ')');
        button.id = 'bom-filter-' + id;
        button.type = 'button';
        if (id === 'missing') {
          const missingPn = state.bom.filter(row => undefOf(row,lang).noPn).length;
          const missingLib = state.bom.filter(row => undefOf(row,lang).noLibrary).length;
          button.title = T('ui.bom.undefBanner', {n, noPn:missingPn, noLib:missingLib});
        }
        button.setAttribute('aria-pressed', String(bomFilter === id));
        button.addEventListener('click', () => {
          activeRowId = '';
          bomFilter = id;
          render();
          document.getElementById('bom-filter-' + id)?.focus();
        });
        notices.appendChild(button);
      }
    }

    updateSummary();

    const tableHost = h('div', 'bom-catalog');
    const table = h('table', 'data-table bom-readout');
    const thead = document.createElement('tr');
    const fields = [
      ['item','item'], ['refDes','refDes'], ['partNumber','pn'], ['ehsimStockNo','stock'], ['description','desc'],
      ['qty','qty'], ['unit','unit'], ['manufacturer','mfr'], ['notes','note']
    ];
    ['no', ...fields.map(([, key]) => key), 'state'].forEach(key => {
      const th = h('th', '', T(key === 'qty' ? 'ui.bom.purchaseQty' : 'ui.bom.col.' + key));
      th.scope = 'col';
      thead.appendChild(th);
    });
    table.appendChild(thead);

    const display = (row, field) => field === 'partNumber' ? partNumberPresentation(row,lang).value : row[field];
    let currentDetails = null, displayed = 0;
    state.bom.forEach((row, idx) => {
      if (row.id !== activeRowId && !matches[bomFilter](undefOf(row,lang), row)) return;
      displayed++;
      const tr = h('tr');
      const details = h('tr', 'bom-details-row');
      details.id = 'bomRowDetail' + idx;
      details.hidden = true;
      const holder = h('td');
      holder.colSpan = fields.length + 2;
      details.appendChild(holder);

      const toggle = h('button', 'bom-row-toggle', String(idx+1));
      toggle.type = 'button';
      toggle.title = T('ui.bom.editRow');
      toggle.setAttribute('aria-label', T('ui.bom.details', {n:idx+1}));
      toggle.setAttribute('aria-controls', details.id);
      toggle.setAttribute('aria-expanded', 'false');
      const cellNo = h('td');
      cellNo.appendChild(toggle);
      tr.appendChild(cellNo);

      const valueCells = new Map();
      for (const [field] of fields) {
        const td = h('td');
        const span = h('span', 'bom-content' + (field === 'partNumber' ? ' bom-number' : ''), '');
        td.appendChild(span);
        if (field === 'ehsimStockNo' && row.supplyConflict) {
          const note = h('span', 'bom-pn-reference', T('ui.bom.supplySplit'));
          note.title = T('ui.bom.supplySplit.detail');
          td.appendChild(note);
        }
        tr.appendChild(td);
        valueCells.set(field, span);
      }
      const status = h('td');
      tr.appendChild(status);

      function updateRow() {
        for (const [field] of fields) {
          const value = display(row,field);
          valueCells.get(field).textContent = value === '' || value == null ? '—'
            : String(field === 'qty' ? visibleQuantity(value, lang) : value);
        }
        const u = undefOf(row,lang);
        tr.className = u.undef ? 'bom-undef' : '';
        status.innerHTML = '';
        status.appendChild(h('span', 'bom-state',
          T(row.locked ? 'ui.bom.locked' : row.auto ? 'ui.bom.auto' : 'ui.bom.manual')));
        if (u.undef) {
          const key = u.pnReview ? 'ui.bom.pn.' + u.pn.kind + 'Tag'
            : u.unverified ? 'ui.bom.unverifiedTag' : u.coverIssue && !u.noPn ? 'ui.bom.cover.pending' : 'ui.bom.undefTag';
          const badge = h('span', 'drc-sev-tag sev-warning', T(key));
          badge.title = u.text;
          status.appendChild(badge);
        }
      }

      function close() {
        details.hidden = true;
        holder.innerHTML = '';
        toggle.setAttribute('aria-expanded','false');
        activeRowId = '';
      }

      function open() {
        if (currentDetails) currentDetails();
        activeRowId = row.id;
        currentDetails = close;
        details.hidden = false;
        toggle.setAttribute('aria-expanded','true');
        const form = h('div', 'bom-row-edit');
        const evidence = rowDetail(state, row, lang);
        holder.appendChild(evidence);
        for (const [field, key] of fields) {
          const label = h('label', '', T('ui.bom.col.' + key));
          const input = h('input');
          input.id = 'bom-edit-' + field;
          input.type = field === 'qty' ? 'number' : 'text';
          if (field === 'qty') { input.step = 'any'; input.min = '0'; }
          input.value = display(row,field) ?? '';
          input.addEventListener('input', () => {
            if (input.validity?.badInput) return;
            row[field] = field === 'qty' && input.value !== '' ? Number(input.value) : input.value;
            if (field === 'partNumber') row.pnSelected = !!input.value.trim();
            if (row.auto) (row.manualFields ||= {})[field] = true;
            onEdit('bom-edition', 'bom:' + row.id + ':' + field);
            updateRow();
            updateSummary();
            const nextEvidence = rowDetail(state, row, lang);
            evidence.replaceChildren(...Array.from(nextEvidence.childNodes));
          });
          label.appendChild(input);
          form.appendChild(label);
        }
        holder.appendChild(form);
        const controls = h('div', 'panel-actions');
        const lock = h('button','lock-chip' + (row.locked ? ' locked' : ''),
          T(row.locked ? 'ui.bom.locked' : row.auto ? 'ui.bom.auto' : 'ui.bom.manual'));
        lock.type = 'button';
        lock.title = T('ui.bom.lockHint');
        lock.setAttribute('aria-pressed', String(!!row.locked));
        lock.addEventListener('click', () => { row.locked = !row.locked; onChange('bom-kilit'); });
        controls.appendChild(lock);
        const del = h('button', 'tbtn', T('ui.bom.deleteRow'));
        del.type = 'button';
        del.addEventListener('click', () => {
          activeRowId = '';
          state.bom = state.bom.filter(item => item.id !== row.id);
          onChange('bom-sil');
        });
        controls.appendChild(del);
        holder.appendChild(controls);
      }

      toggle.addEventListener('click', () => {
        if (details.hidden) open();
        else { close(); currentDetails = null; }
      });
      updateRow();
      table.appendChild(tr);
      table.appendChild(details);
      if (activeRowId === row.id) open();
    });
    tableHost.appendChild(table);
    container.appendChild(tableHost);
    if (state.bom.length && !displayed) container.appendChild(h('div','empty-note',T('ui.bom.filter.empty')));

    if (!state.bom.length) {
      container.appendChild(h('div', 'empty-note', T('ui.bom.empty')));
    }

    /* Kesim listesi — core/cutlength.js yüklü değilse bölüm sessizce atlanır
       (script satırı index.html'de bulunmayabilir); sayfa çökmez. */
    if (window.HCutLength && HCutLength.analyze) {
      container.appendChild(renderCutList(state));
    }

    /* Kütle bölümü — core/mass.js yüklü değilse sessizce atlanır (kesim
       listesiyle aynı gerekçe). Bu modül uzun süre index.html'de YÜKLÜ ama
       hiçbir yerden ÇAĞRILMIYORDU; aşağıdaki satır o bağı kuran tek yerdir,
       bu yüzden tests/massui-test.js kaynak metninde ayrıca bekçiler. */
    if (window.HMass && HMass.report) {
      container.appendChild(renderMassBlock(state));
    }
  }

  function init(opts) {
    container = opts.container;
    getState = opts.getState;
    onChange = opts.onChange;
    onEdit = opts.onEdit || opts.onChange;
  }

  if (typeof window !== 'undefined' && window.HI18n && HI18n.onUiLangChange) {
    HI18n.onUiLangChange(() => {
      if (!container) return;
      try { render(); } catch (e) { /* yoksay */ }
    });
  }

  /* massCsvLines dışa açıktır çünkü cutCsvLines de öyle: bloklar tek tek
     sınanabilsin ve HMass yokken gerçekten BOŞ döndüğü kanıtlanabilsin.
     undefOf / undefRows / undefCsvLines aynı gerekçeyle açıktır: "hangi satır
     neden tanımsız" kararı DOM'a hiç girmeden sınanabilmelidir. */
  window.HBom = { init, render, toCsv, cutCsvLines, massCsvLines, undefOf, undefRows, undefCsvLines,
    partNumberPresentation, coverLengthStatus, visibleQuantity, quantityNotes };
})();

