/* Harness Designer - Tasarım Kural Denetimi (DRC — Design Rule Check)
 *
 * Saf mantık modülü: proje durumunu (state) yalnızca OKUR, asla değiştirmez.
 * Arayüzden bağımsızdır; HDrc.check(state) çağrısı bulgu listesi ve özet döndürür.
 *
 *   HDrc.RULES                  tüm kural tanımları
 *   HDrc.check(state, opts)     { findings, summary:{ error, warning, info, total } }
 *   HDrc.checkRule(state, id)   yalnızca o kuralın bulguları (dizi)
 *   HDrc.harnessGroups(state)   kablolarla birbirine bağlı varlık grupları
 *                               (büyükten küçüğe; 2+ ise proje tek parça değildir)
 *
 * bulgu (finding):
 *   {
 *     ruleId,                        makine-okunur kural kimliği (ör. 'pin-multi-wire')
 *     severity: 'error'|'warning'|'info',
 *     category,                      kural kategorisi
 *     message,                       kullanıcıya gösterilecek Türkçe açıklama
 *     entity: { kind, refId, pinId? },  bulgunun bağlı olduğu varlık (seçim/odaklama için)
 *     refDes,                        hızlı okuma için referans tanımlayıcı
 *     hint                           ne yapılması gerektiği — tek Türkçe cümle
 *   }
 *
 * TASARIM
 *   - Denetim başında tüm indeksler bir kez kurulur (varlık, pin, uç, kablo).
 *     Böylece kurallar iç içe taramalar yerine sabit zamanlı aramalar kullanır;
 *     200 konektör / 2000 kablo ölçeği tek geçişte biter.
 *   - Eksik alan, boş proje ve bozuk uç referansı ÇÖKMEYE yol açmaz; bozuk veri
 *     ilgili kural tarafından bulgu olarak raporlanır.
 */
(function () {
  /* ================= Akım taşıma kapasitesi tablosu =================
   *
   * KAYNAK: MIL-W-5088L, Tablo I — "Current Ratings for Single Wire in Free Air
   * and Wire Bundles" (standart bugün SAE AS50881 olarak sürdürülmektedir).
   * Bakır iletken, deniz seviyesi, yaklaşık 200 °C yalıtım sınıfı içindir.
   *
   * freeAir : serbest havada tek kablo (varsayılan denetim değeri)
   * bundled : demet içinde / kanal içinde kablo (opts.bundled = true ile kullanılır)
   *
   * UYARI: Bu tablo tasarım kolaylığı için sunulan YAKLAŞIK bir referanstır.
   * AWG 24 ve inceler ile yükseklik/sıcaklık düzeltmeleri (derating) için
   * standardın güncel tabloları ve eğrileri esas alınmalıdır.
   */
  const AMPACITY = [
    { awg: 32, freeAir: 2, bundled: 1 },
    { awg: 30, freeAir: 3, bundled: 1.5 },
    { awg: 28, freeAir: 4, bundled: 2 },
    { awg: 26, freeAir: 5, bundled: 2.5 },
    { awg: 24, freeAir: 7, bundled: 4 },
    { awg: 22, freeAir: 9, bundled: 5 },
    { awg: 20, freeAir: 11, bundled: 7.5 },
    { awg: 18, freeAir: 16, bundled: 10 },
    { awg: 16, freeAir: 22, bundled: 13 },
    { awg: 14, freeAir: 32, bundled: 17 },
    { awg: 12, freeAir: 41, bundled: 23 },
    { awg: 10, freeAir: 55, bundled: 33 },
    { awg: 8, freeAir: 73, bundled: 46 },
    { awg: 6, freeAir: 101, bundled: 60 },
    { awg: 4, freeAir: 135, bundled: 80 },
    { awg: 2, freeAir: 181, bundled: 100 },
    { awg: 1, freeAir: 211, bundled: 125 },
    { awg: 0, freeAir: 245, bundled: 150 }
  ];

  const AMPACITY_BY_AWG = {};
  AMPACITY.forEach((a) => { AMPACITY_BY_AWG[a.awg] = a; });

  /* AWG için akım sınırı; bilinmeyen kesitte null (karar verilemez). */
  function ampacity(awg, bundled) {
    const n = toNum(awg);
    if (n === null) return null;
    const row = AMPACITY_BY_AWG[n];
    if (!row) return null;
    return bundled ? row.bundled : row.freeAir;
  }

  /* ================= ÇEVİRİ =================
   *
   * BULGU ÜRETİMİ DİLDEN BAĞIMSIZDIR.
   *
   * Bir kural çalışırken hangi dilde gösterileceğini BİLMEZ ve bilmemelidir:
   * aynı bulgu aynı anda Türkçe ekranda ve İngilizce PDF kapısında görünebilir
   * (core/exportgate.js). Bu yüzden kural, hazır metin değil bir ÇEVİRİ
   * ANAHTARI ve DEĞİŞKENLER üretir; metin gösterim anında kurulur.
   *
   * GERİYE DÖNÜK UYUM — neden `message` alanı hâlâ hazır metin
   *   Üç tüketici doğrudan `f.message` / `f.hint` okuyor: ui/drc.js,
   *   core/exportgate.js, ui/cirris.js. Bu alanları anahtar nesnesine
   *   çevirmek üçünü birden "[object Object]" basar hâle getirirdi — üstelik
   *   PDF kapısı bir teslim kapısıdır, sessizce bozulması kabul edilemez.
   *
   *   Bu yüzden bulgu HER İKİSİNİ birden taşır:
   *     message, hint     → HAZIR METİN (eski alanlar, aynen duruyor)
   *     msg, hintMsg      → { key, vars } (yeni; dilden bağımsız kaynak)
   *
   *   `message` hangi dilde kurulur? check(state, { lang }) ne derse. VARSAYILAN
   *   'tr' — yani bugünkü davranış birebir korunur ve hiçbir çağıran
   *   değişmeden çalışır. Arayüz İngilizce metin istediğinde ya
   *   check(state, { lang: HI18n.getUiLang() }) çağırır, ya da elindeki
   *   bulguyu HDrc.findingText(f, lang) ile yeniden kurar.
   *
   *   REDDEDİLEN ALTERNATİFLER
   *     - message'ı doğrudan { key, vars } yapmak: üç tüketici de kırılırdı.
   *     - message'ı arayüz diline göre üretmek (opts'suz): denetim modülünün
   *       kişisel bir tercihi okuması demekti; aynı state için check() iki
   *       makinede iki farklı sonuç verirdi ve testler dile bağımlı olurdu.
   *     - Eski alanları bırakıp yenilerini eklememek: bulgu dilden bağımsız
   *       olmazdı, İngilizce PDF kapısı Türkçe mesaj basardı.
   *
   * SÖZLÜK BURADA DURUR (core/i18n.js'te değil): kural ile mesajı birlikte
   * yaşar, birlikte silinir; ayrıca bu dosya testlerde HI18n olmadan da
   * yükleniyor ve o hâlde metinsiz kalmamalı (bkz. TX yedeği).
   *
   * ÇEVRİLMEYEN: bulgu içindeki Ref Des'ler, pin/sinyal adları, kablo
   * etiketleri, parça numaraları, ölçüler — hepsi KULLANICI VERİSİDİR ve
   * değişken olarak olduğu gibi geçer. */
  const TEXT = {
    tr: {
      /* --- Ortak parçalar (mesajların içine gömülür) --- */
      'drc.endWithKind': '{label} — {kind}',
      'drc.val.unresolved': 'çözülemedi',
      'drc.val.rangeUnknown': 'aralık bilinmiyor',
      'drc.val.suitableSize': 'AWG değerine uygun bir boyut',
      'drc.val.notEntered': 'girilmemiş',
      'drc.val.undefined': 'tanımsız',
      'drc.val.mm': '{n} mm',
      'drc.mode.bundled': 'demet içi',
      'drc.mode.freeAir': 'serbest hava',
      'drc.bond.shell': 'konektör gövdesi (SH pini)',
      'drc.bond.ground': 'topraklama noktası',
      'drc.bond.shieldTie': 'ekran bağlantı noktası',
      'drc.tp.noRefDes': 'Ref Des boş',
      'drc.tp.noPinNum': 'Pin numarası boş',
      'drc.what.terminal': 'terminalin',
      'drc.what.node': 'ek noktasının',
      'drc.what.component': 'hat üstü elemanın',
      'drc.ruleFailed': '{rule} kuralı çalıştırılamadı: {err}',
      'drc.ruleFailed.hint': 'Bu kural atlandı; proje verisinde beklenmeyen bir alan olabilir.',

      /* --- Bulgu mesajları ve ipuçları --- */
      'drc.msg.pin-multi-wire': '{pin} pinine {n} kablo bağlı: {list}',
      'drc.hint.pin-multi-wire': 'Fazla kabloyu boş bir kaviteye taşıyın veya bağlantıları bir ek noktası (splice) üzerinden birleştirin.',
      'drc.msg.pin-unused': '{refDes}: {free} / {total} kavite boş ({list})',
      'drc.hint.pin-unused': 'Boş kavitelere sızdırmazlık tıpası takın veya konektörü daha küçük kaviteli bir tiple değiştirin.',
      'drc.msg.pin-unused.component': '{refDes}: {free} / {total} uç bağlanmamış ({list})',
      'drc.hint.pin-unused.component': 'Elemanın bağlanmamış uçlarını devreye bağlayın veya kullanılmayan elemanı çizimden çıkarın.',
      'drc.msg.wire-dangling-end': '{wire} kablosunun {end} ucu geçersiz: {reason}',
      'drc.hint.wire-dangling-end': 'Kablonun {end} ucunu geçerli bir varlık ve pin ile yeniden eşleştirin ya da kabloyu silin.',
      'drc.msg.wire-duplicate': '{a} ↔ {b} arasında {n} ayrı kablo tanımlı: {list}',
      'drc.hint.wire-duplicate': 'Yinelenen kabloyu silin; çift iletken gerçekten isteniyorsa farklı pinlere veya ayrı devreye taşıyın.',
      'drc.msg.wire-self-loop': '{wire} kablosunun iki ucu da {point} noktasına bağlı',
      'drc.hint.wire-self-loop': 'Kablonun uçlarından birini doğru hedef pine taşıyın veya bu kabloyu silin.',

      'drc.msg.contact-awg-mismatch': '{pin}: kontak boyutu {size} ({range}) ile AWG{awg} kablo uyumsuz',
      'drc.hint.contact-awg-mismatch': 'Kontak boyutunu {suggest} olarak değiştirin veya kablo kesitini kontak aralığına getirin.',
      'drc.msg.contact-size-missing': '{pin}: bağlı pinde kontak boyutu tanımlı değil',
      'drc.msg.contact-size-missing.awg': '{pin}: bağlı pinde kontak boyutu tanımlı değil (kablo AWG{awg})',
      'drc.hint.contact-size-missing': 'Pinin kontak boyutunu konektör veri sayfasına göre girin.',
      'drc.hint.contact-size-missing.suggest': 'Kontak boyutunu {suggest} olarak girin (AWG{awg} için önerilen boyut).',
      'drc.msg.contact-pn-missing': '{pin}: kontak boyutu {size} girili ama parça numarası boş',
      'drc.hint.contact-pn-missing': 'Kontak parça numarasını konektör üreticisinin veri sayfasından girin.',
      'drc.hint.contact-pn-missing.suggest': 'Referans tablodan {pn} parça numarasıyla doldurabilir, sonra üretici veri sayfasından doğrulayabilirsiniz.',
      'drc.msg.cavity-contact-size-mismatch': '{pin}: kaviteye {expected} kontak girer, pinde {actual} yazılı ({code} düzeni)',
      'drc.hint.cavity-contact-size-mismatch': 'Kontak boyutunu {expected} yapın veya bu bağlantıyı {actual} kontak kabul eden bir kaviteye taşıyın.',
      'drc.msg.cavity-contact-size-mismatch.notInInsert': '{pin}: {code} düzeninde {actual} boyutunda kavite yok (düzendeki boyutlar: {have})',
      'drc.hint.cavity-contact-size-mismatch.notInInsert': 'Kontak boyutunu düzenin kabul ettiği bir boyutla değiştirin veya konektörün insert düzenini düzeltin.',
      'drc.msg.cavity-size-capacity': '{refDes}: {code} düzeninde {size} boyutunda {have} kavite var, {used} pine bu boyut yazılmış',
      'drc.hint.cavity-size-capacity': '{size} boyutundaki pin sayısını en çok {have} yapın veya kavite sayısı yeterli bir insert düzeni seçin.',

      'drc.msg.current-over-awg': '{wire}: {cur} A akım, AWG{awg} kablonun {cap} A {mode} kapasitesini aşıyor',
      'drc.hint.current-over-awg': 'Kablo kesitini kalınlaştırın (daha küçük AWG) veya akımı birden fazla iletkene paylaştırın.',
      'drc.msg.current-over-contact': '{pin}: {cur} A akım, boyut {size} kontağın {limit} A sınırını aşıyor ({wire})',
      'drc.hint.current-over-contact': 'Daha büyük kesitli bir kontak boyutu seçin veya akımı paralel kontaklara bölün.',
      'drc.msg.net-voltage-conflict': 'Aynı elektriksel ağda farklı gerilim seviyeleri: {list}',
      'drc.hint.net-voltage-conflict': 'Farklı gerilim seviyeleri aynı hatta birleşmemelidir; hatları ayırın ya da yanlış girilmiş gerilim değerini / sinyal adını düzeltin.',
      'drc.msg.wire-voltage-over-cable': '{wire}: {v} V çalışma gerilimi, {cable} kablosunun {rating} V yalıtım gerilimini aşıyor',
      'drc.hint.wire-voltage-over-cable': 'Daha yüksek yalıtım gerilimli bir kablo tipi seçin veya kablonun çalışma gerilimini düzeltin.',
      'drc.msg.net-awg-mismatch': 'Aynı elektriksel ağda AWG{thick} ({thickLabel}) ile AWG{thin} ({thinLabel}) bir arada — {diff} kademe kesit farkı var',
      'drc.hint.net-awg-mismatch': 'İnce kabloyu kalınlaştırın veya ince kolu ayrı bir sigorta/koruma ile besleyin; aksi hâlde arıza akımında yalnızca ince kablo yanar.',
      'drc.msg.splice-current-imbalance': '{refDes}: en yüklü kol {feed} A ({feedLabel}), diğer kolların toplamı {rest} A — fark {diff} A',
      'drc.hint.splice-current-imbalance': 'Ek noktasında giren akım çıkan akımların toplamına eşit olmalıdır (Kirchhoff); kabloların akım değerlerini gözden geçirin veya eksik kolu ekleyin.',

      'drc.msg.shield-not-terminated': '{wire}: ekranlı kablonun hiçbir ucu gövde (SH) pinine, topraklama noktasına veya ekran bağlantı noktasına gitmiyor',
      'drc.hint.shield-not-terminated': 'Ekranı sonlandırın: gövde (SH) pininden drenaj teli çekin, topraklama / ekran bağlantı noktasına bağlayın veya konektöre EMI bantlı backshell tanımlayın.',
      'drc.msg.shell-pin-no-shell': '{refDes}: gövdesi tanımlı olmayan konektörde gövde (SH) pinine {n} bağlantı var',
      'drc.hint.shell-pin-no-shell': 'Konektörün gövde tanımını açın (metal kabuk) veya SH pinindeki bağlantıyı bir topraklama noktasına taşıyın.',
      'drc.msg.net-power-ground-short': 'Besleme ve toprak aynı elektriksel ağda: {power} ile {ground} {n} kablo üzerinden birbirine bağlı ({net})',
      'drc.hint.net-power-ground-short': 'Bu bağlantı besleme hattını doğrudan toprağa kısa devre eder: kabloların birini ayırın veya uçların sinyal adlarını / net sınıflarını düzeltin.',
      'drc.msg.net-power-to-ground-point': 'Besleme hattı {power}, {point} ({kind}) ile aynı elektriksel ağda',
      'drc.hint.net-power-to-ground-point': 'Besleme hattı gövdeye, ekrana veya şase topraklamasına bağlanamaz — bu doğrudan kısa devredir. Bağlantıyı ayırın. (Toprak hattının şaseye bağlanması normaldir.)',
      'drc.msg.net-multiple-ground-points': 'Aynı elektriksel ağ {n} ayrı topraklama noktasına bağlı: {list}',
      'drc.hint.net-multiple-ground-points': 'Çok noktalı topraklama şase üzerinden dolaşan akıma (toprak döngüsü) yol açar; tek nokta topraklama isteniyorsa fazla bağı ayırın.',

      'drc.msg.net-no-access-point': 'Bu ağın hiçbir ucu erişilebilir değil ({ends}): {n} kablo tamamen demetin içinde kalıyor ({net})',
      'drc.hint.net-no-access-point': 'Bu ağ üretimde ölçülemez: uçlarından en az ikisini bir konektör kavitesine veya serbest uç terminaline çıkarın; gerekiyorsa geçici bir test ucu ekleyin.',
      'drc.msg.net-single-access-point': '{point}: ağın tek erişim noktası bu; diğer uçlar demetin içinde ({buried})',
      'drc.hint.net-single-access-point': 'Süreklilik ölçümü iki nokta ister. Ağın karşı ucunu da bir konektör kavitesine veya terminale çıkarın; çıkaramıyorsanız bu ağı test planında "ölçülemez" olarak işaretleyin.',
      'drc.msg.net-behind-component': 'Bu ağın karşı ucu {list} eleman bacağında; erişim noktası sayısı {n} ({net})',
      'drc.hint.net-behind-component': 'Ölçüm elemanın kendi karakteristiğinden (diyot yön/ileri gerilim, direnç değeri, sigorta) geçer. Test cihazında düz süreklilik yerine eleman testi tanımlayın; beklenen değer eleman veri sayfasından alınmalıdır.',
      'drc.msg.shield-no-test-access': '{wire}: ekran sonlandırması ({terms}) tamamen demetin içinde kalan bir ağa gidiyor; ekran sürekliliği test cihazından ölçülemez',
      'drc.hint.shield-no-test-access': 'Ekran sonlandırma ağına erişilebilir bir uç ekleyin (konektör gövde pini, topraklama saplaması ya da serbest uç terminali) ki ekran sürekliliği sınanabilsin.',
      'drc.msg.test-point-unnamed': '{reason}: {point} erişim noktası test cihazı nokta listesinde adreslenemez',
      'drc.hint.test-point-unnamed': 'Varlığa bir Ref Des (ör. J1) ve konektör pinlerine numara verin; otomatik test programı noktaları bu adreslerle tanır.',

      'drc.msg.cavity-overflow': '{refDes}: {cavities} kaviteli konektörde {used} bağlantı var',
      'drc.hint.cavity-overflow': 'Konektörün kavite sayısını artırın veya fazla bağlantıları başka bir konektöre/ek noktasına taşıyın.',
      'drc.msg.sealing-plug-missing': '{refDes}: {free} boş kavite var, tanımlı sızdırmazlık tıpası adedi {qty}',
      'drc.hint.sealing-plug-missing': 'Aksesuarlar bölümünde sızdırmazlık tıpası adedini en az {free} yapın ve parça numarasını girin.',
      'drc.msg.pin-label-duplicate': '{refDes}: "{label}" pin etiketi {n} kez kullanılmış',
      'drc.hint.pin-label-duplicate': 'Yinelenen pin etiketlerini benzersiz yapın; numaralandırma şemasını yeniden uygulamak da düzeltir.',
      'drc.msg.refdes-duplicate': '"{refDes}" Ref Des {n} varlıkta kullanılmış ({kinds})',
      'drc.hint.refdes-duplicate': 'Referans tanımlayıcıları benzersiz yapın; aksi hâlde malzeme listesi ve test planı satırları karışır.',
      'drc.msg.backshell-missing': '{refDes}: ekranlı/sızdırmaz konektörde backshell tanımlı değil',
      'drc.hint.backshell-missing': 'Aksesuarlar bölümünde uygun bir backshell seçin (ekran sonlandırması için EMI bantlı tip önerilir).',

      'drc.msg.library-link-missing.withPn': '{refDes}: konektör kütüphane kaydına bağlı değil — parça tanımsız (parça numarası elle girilmiş: {pn})',
      'drc.msg.library-link-missing.noPn': '{refDes}: konektör kütüphane kaydına bağlı değil — parça tanımsız, parça numarası da boş',
      'drc.hint.library-link-missing': 'Denetçideki "Kütüphane Kaydı" alanından parçayı seçin veya kütüphaneye ekleyin. Kayıt olmadan kavite/insert boyutu denetimi ve karşılık konektör satırı sessizce çalışmaz; elle girilen numara da hiçbir katalogla doğrulanmaz.',
      'drc.msg.part-number-missing.connector': '{refDes}: konektörün parça numarası girilmemiş — malzeme listesinde tanımsız kalem',
      'drc.hint.part-number-missing.connector': 'Konektörün parça numarasını girin ya da kütüphane kaydını seçin; seçim numarayı da getirir.',
      'drc.msg.part-number-missing.accessories': '{refDes}: {n} aksesuarın parça numarası boş ({list})',
      'drc.hint.part-number-missing.accessories': 'Aksesuarlar bölümünde bu kalemlerin parça numarasını girin; her biri malzeme listesinde ayrı bir sipariş satırıdır ve numarasız sipariş edilemez.',
      'drc.msg.part-number-missing.entity': '{refDes}: {what} parça numarası girilmemiş — malzeme listesinde tanımsız kalem',
      'drc.hint.part-number-missing.entity': 'Parça numarasını denetçiden girin; numarasız kalem tedarik listesine boş gider.',

      'drc.msg.entity-unconnected': '{kind} {refDes} hiçbir kabloya bağlı değil',
      'drc.hint.entity-unconnected': 'Varlığı devreye bağlayın veya kullanılmıyorsa çizimden silin.',
      'drc.msg.harness-split': 'Proje tek parça değil: {groups} ayrı demete ayrılmış. Bu kopuk grupta {size} varlık var ({list}). En büyük demet {mainSize} varlık içeriyor ({mainList}).',
      'drc.hint.harness-split': 'Bu grubu bir kabloyla ana demete bağlayın ya da ayrı bir proje olarak kaydedin. Henüz ana demete bağlanmamış hazır kablaj takımı eklediyseniz bu uyarı beklenen davranıştır ve çalışmanızı engellemez.',
      'drc.msg.splice-underused': '{refDes}: ek noktasında {n} bağlantı var (en az 2 olmalı)',
      'drc.hint.splice-underused': 'Ek noktasına birleşmesi gereken kabloları bağlayın veya gereksizse noktayı silin.',
      'drc.msg.length-missing': '{wire}: kablo uzunluğu {len}',
      'drc.hint.length-missing': 'Kablonun uzunluğunu mm cinsinden girin; uzunluk olmadan kesim listesi ve malzeme miktarı hesaplanamaz.',
      'drc.msg.length-inconsistent': '{a} ↔ {b} arasındaki {n} kablonun uzunlukları farklı: {lens} mm',
      'drc.hint.length-inconsistent': 'Aynı yolu izleyen kabloları en uzun değere ({max} mm) eşitleyin.'
    },

    en: {
      /* --- Shared fragments --- */
      'drc.endWithKind': '{label} — {kind}',
      'drc.val.unresolved': 'could not be resolved',
      'drc.val.rangeUnknown': 'range unknown',
      'drc.val.suitableSize': 'a size suited to the wire gauge',
      'drc.val.notEntered': 'not entered',
      /* "undefined" YAZILMAZ: doldurulmamış bir değişken de ekrana tam olarak
       * bu kelimeyi basar. İkisini birbirinden ayırt edemezsek, gerçek bir
       * veri kaybını "normal metin" sanıp geçeriz. */
      'drc.val.undefined': 'not defined',
      'drc.val.mm': '{n} mm',
      'drc.mode.bundled': 'in-bundle',
      'drc.mode.freeAir': 'free-air',
      'drc.bond.shell': 'connector shell (SH pin)',
      'drc.bond.ground': 'ground stud',
      'drc.bond.shieldTie': 'shield tie point',
      'drc.tp.noRefDes': 'Ref Des is empty',
      'drc.tp.noPinNum': 'Pin number is empty',
      'drc.what.terminal': 'terminal',
      'drc.what.node': 'splice',
      'drc.what.component': 'in-line component',
      'drc.ruleFailed': 'Rule "{rule}" could not be executed: {err}',
      'drc.ruleFailed.hint': 'This rule was skipped; the project data may contain an unexpected field.',

      /* --- Finding messages and hints --- */
      'drc.msg.pin-multi-wire': '{n} wires are connected to pin {pin}: {list}',
      'drc.hint.pin-multi-wire': 'Move the extra wire to a free cavity, or join the connections through a splice.',
      'drc.msg.pin-unused': '{refDes}: {free} of {total} cavities are empty ({list})',
      'drc.hint.pin-unused': 'Fit sealing plugs into the empty cavities, or change to a connector with fewer cavities.',
      'drc.msg.pin-unused.component': '{refDes}: {free} of {total} terminals are unconnected ({list})',
      'drc.hint.pin-unused.component': 'Connect the free terminals of the component into the circuit, or remove the unused component from the drawing.',
      'drc.msg.wire-dangling-end': 'End {end} of wire {wire} is invalid: {reason}',
      'drc.hint.wire-dangling-end': 'Re-map end {end} of the wire to a valid entity and pin, or delete the wire.',
      'drc.msg.wire-duplicate': '{n} separate wires are defined between {a} ↔ {b}: {list}',
      'drc.hint.wire-duplicate': 'Delete the duplicate wire; if a redundant conductor is genuinely required, move it to different pins or a separate circuit.',
      'drc.msg.wire-self-loop': 'Both ends of wire {wire} are connected to {point}',
      'drc.hint.wire-self-loop': 'Move one end of the wire to its correct target pin, or delete this wire.',

      'drc.msg.contact-awg-mismatch': '{pin}: contact size {size} ({range}) is incompatible with an AWG{awg} wire',
      'drc.hint.contact-awg-mismatch': 'Change the contact size to {suggest}, or bring the wire gauge within the contact range.',
      'drc.msg.contact-size-missing': '{pin}: no contact size is defined on a loaded pin',
      'drc.msg.contact-size-missing.awg': '{pin}: no contact size is defined on a loaded pin (wire AWG{awg})',
      'drc.hint.contact-size-missing': 'Enter the pin contact size from the connector data sheet.',
      'drc.hint.contact-size-missing.suggest': 'Enter contact size {suggest} (recommended for AWG{awg}).',
      'drc.msg.contact-pn-missing': '{pin}: contact size {size} is entered but the part number is empty',
      'drc.hint.contact-pn-missing': 'Enter the contact part number from the connector manufacturer data sheet.',
      'drc.hint.contact-pn-missing.suggest': 'You may fill it from the reference table as {pn}, then verify against the manufacturer data sheet.',
      'drc.msg.cavity-contact-size-mismatch': '{pin}: the cavity accepts a {expected} contact but the pin states {actual} ({code} arrangement)',
      'drc.hint.cavity-contact-size-mismatch': 'Set the contact size to {expected}, or move this connection to a cavity that accepts a {actual} contact.',
      'drc.msg.cavity-contact-size-mismatch.notInInsert': '{pin}: arrangement {code} has no cavity of size {actual} (sizes in the arrangement: {have})',
      'drc.hint.cavity-contact-size-mismatch.notInInsert': 'Change the contact size to one the arrangement accepts, or correct the connector insert arrangement.',
      'drc.msg.cavity-size-capacity': '{refDes}: arrangement {code} has {have} cavities of size {size}, but {used} pins are marked with that size',
      'drc.hint.cavity-size-capacity': 'Reduce the number of size {size} pins to at most {have}, or choose an insert arrangement with enough cavities.',

      'drc.msg.current-over-awg': '{wire}: {cur} A exceeds the {cap} A {mode} capacity of an AWG{awg} wire',
      'drc.hint.current-over-awg': 'Increase the wire gauge (lower AWG), or split the current across several conductors.',
      'drc.msg.current-over-contact': '{pin}: {cur} A exceeds the {limit} A limit of a size {size} contact ({wire})',
      'drc.hint.current-over-contact': 'Select a larger contact size, or split the current across parallel contacts.',
      'drc.msg.net-voltage-conflict': 'Different voltage levels on one electrical net: {list}',
      'drc.hint.net-voltage-conflict': 'Different voltage levels must not meet on one line; separate the lines, or correct the mis-entered voltage value / signal name.',
      'drc.msg.wire-voltage-over-cable': '{wire}: {v} V working voltage exceeds the {rating} V insulation rating of cable {cable}',
      'drc.hint.wire-voltage-over-cable': 'Select a cable type with a higher insulation rating, or correct the working voltage of the wire.',
      'drc.msg.net-awg-mismatch': 'AWG{thick} ({thickLabel}) and AWG{thin} ({thinLabel}) share one electrical net — a gauge difference of {diff} steps',
      'drc.hint.net-awg-mismatch': 'Increase the gauge of the thin wire, or feed the thin branch through its own fuse / protection; otherwise only the thin wire burns under fault current.',
      'drc.msg.splice-current-imbalance': '{refDes}: the most loaded branch carries {feed} A ({feedLabel}), the remaining branches total {rest} A — a difference of {diff} A',
      'drc.hint.splice-current-imbalance': 'At a splice the incoming current must equal the sum of the outgoing currents (Kirchhoff); review the wire current values, or add the missing branch.',

      'drc.msg.shield-not-terminated': '{wire}: no end of this shielded wire reaches a shell (SH) pin, a ground stud or a shield tie point',
      'drc.hint.shield-not-terminated': 'Terminate the shield: run a drain wire from the shell (SH) pin, bond it to a ground stud / shield tie point, or specify an EMI band-strap backshell on the connector.',
      'drc.msg.shell-pin-no-shell': '{refDes}: {n} connections are made to the shell (SH) pin of a connector that has no shell defined',
      'drc.hint.shell-pin-no-shell': 'Enable the connector shell definition (metal shell), or move the connection on the SH pin to a ground stud.',
      'drc.msg.net-power-ground-short': 'Power and ground share one electrical net: {power} and {ground} are connected through {n} wires ({net})',
      'drc.hint.net-power-ground-short': 'This connection shorts the supply line straight to ground: disconnect one of the wires, or correct the signal names / net classes of the ends.',
      'drc.msg.net-power-to-ground-point': 'Supply line {power} shares an electrical net with {point} ({kind})',
      'drc.hint.net-power-to-ground-point': 'A supply line must not be bonded to a shell, a shield or chassis ground — that is a direct short. Break the connection. (Bonding the ground line to chassis is normal.)',
      'drc.msg.net-multiple-ground-points': 'One electrical net is bonded to {n} separate ground studs: {list}',
      'drc.hint.net-multiple-ground-points': 'Multi-point grounding creates current circulating through the chassis (a ground loop); if single-point grounding is intended, remove the extra bond.',

      'drc.msg.net-no-access-point': 'No end of this net is accessible ({ends}): {n} wires stay entirely inside the harness ({net})',
      'drc.hint.net-no-access-point': 'This net cannot be measured in production: bring at least two of its ends out to a connector cavity or a free-end terminal; add a temporary test point if required.',
      'drc.msg.net-single-access-point': '{point}: this is the only access point of the net; the other ends stay inside the harness ({buried})',
      'drc.hint.net-single-access-point': 'A continuity measurement needs two points. Bring the far end of the net out to a connector cavity or a terminal as well; if that is impossible, mark this net as not measurable in the test plan.',
      'drc.msg.net-behind-component': 'The far end of this net sits on the leg of component {list}; access point count is {n} ({net})',
      'drc.hint.net-behind-component': 'The measurement passes through the characteristic of the component (diode polarity / forward voltage, resistance value, fuse). Define a component test on the tester instead of plain continuity; the expected value must be taken from the component data sheet.',
      'drc.msg.shield-no-test-access': '{wire}: the shield termination ({terms}) goes to a net that stays entirely inside the harness; shield continuity cannot be measured on the tester',
      'drc.hint.shield-no-test-access': 'Add an accessible end to the shield termination net (a connector shell pin, a ground stud or a free-end terminal) so that shield continuity can be verified.',
      'drc.msg.test-point-unnamed': '{reason}: access point {point} cannot be addressed in the tester point list',
      'drc.hint.test-point-unnamed': 'Give the entity a Ref Des (e.g. J1) and number the connector pins; the automatic test program identifies points by these addresses.',

      'drc.msg.cavity-overflow': '{refDes}: {used} connections on a connector with {cavities} cavities',
      'drc.hint.cavity-overflow': 'Increase the cavity count of the connector, or move the excess connections to another connector / splice.',
      'drc.msg.sealing-plug-missing': '{refDes}: {free} cavities are empty, the defined sealing plug quantity is {qty}',
      'drc.hint.sealing-plug-missing': 'Set the sealing plug quantity to at least {free} in the Accessories section and enter its part number.',
      'drc.msg.pin-label-duplicate': '{refDes}: pin label "{label}" is used {n} times',
      'drc.hint.pin-label-duplicate': 'Make duplicate pin labels unique; re-applying the numbering scheme also fixes this.',
      'drc.msg.refdes-duplicate': 'Ref Des "{refDes}" is used on {n} entities ({kinds})',
      'drc.hint.refdes-duplicate': 'Make reference designators unique; otherwise bill of materials and test plan rows get mixed up.',
      'drc.msg.backshell-missing': '{refDes}: no backshell is defined on a shielded / sealed connector',
      'drc.hint.backshell-missing': 'Select a suitable backshell in the Accessories section (an EMI band-strap type is recommended for shield termination).',

      'drc.msg.library-link-missing.withPn': '{refDes}: connector is not linked to a library record — the part is unidentified (part number entered manually: {pn})',
      'drc.msg.library-link-missing.noPn': '{refDes}: connector is not linked to a library record — the part is unidentified, and the part number is empty as well',
      'drc.hint.library-link-missing': 'Select the part from the "Library Record" field in the inspector, or add it to the library. Without a record the cavity / insert size check and the mating connector row silently do not run; a manually entered number is not verified against any catalogue either.',
      'drc.msg.part-number-missing.connector': '{refDes}: the connector part number is not entered — an unidentified item in the bill of materials',
      'drc.hint.part-number-missing.connector': 'Enter the connector part number, or select its library record; the selection brings the number with it.',
      'drc.msg.part-number-missing.accessories': '{refDes}: {n} accessories have no part number ({list})',
      'drc.hint.part-number-missing.accessories': 'Enter the part numbers of these items in the Accessories section; each is a separate order line in the bill of materials and cannot be ordered without a number.',
      'drc.msg.part-number-missing.entity': '{refDes}: the {what} part number is not entered — an unidentified item in the bill of materials',
      'drc.hint.part-number-missing.entity': 'Enter the part number in the inspector; an item without a number goes to the procurement list empty.',

      'drc.msg.entity-unconnected': '{kind} {refDes} is not connected to any wire',
      'drc.hint.entity-unconnected': 'Connect the entity into the circuit, or delete it from the drawing if it is unused.',
      'drc.msg.harness-split': 'The project is not a single harness: it is split into {groups} separate harnesses. This detached group holds {size} entities ({list}). The largest harness holds {mainSize} entities ({mainList}).',
      'drc.hint.harness-split': 'Connect this group to the main harness with a wire, or save it as a separate project. If you have added a ready-made cable assembly that is not yet connected to the main harness, this warning is expected and does not block your work.',
      'drc.msg.splice-underused': '{refDes}: the splice has {n} connections (at least 2 required)',
      'drc.hint.splice-underused': 'Connect the wires that should join at this splice, or delete the node if it is unnecessary.',
      'drc.msg.length-missing': '{wire}: wire length is {len}',
      'drc.hint.length-missing': 'Enter the wire length in mm; without a length the cut list and the material quantities cannot be computed.',
      'drc.msg.length-inconsistent': 'The {n} wires between {a} ↔ {b} have different lengths: {lens} mm',
      'drc.hint.length-inconsistent': 'Equalise wires that follow the same route to the longest value ({max} mm).'
    }
  };

  /* Metin üretimi.
   *
   * HI18n varsa oraya devredilir (eksik çeviri kaydı ve anahtar denetimi tek
   * yerden yürüsün diye). YOKSA yerel yedek çalışır: bu dosya elektriksel
   * denetim testlerinde HI18n olmadan yükleniyor ve o hâlde bulgu metinsiz
   * kalmamalı — eksik bir betik yüzünden PDF kapısının boş mesaj basması,
   * yanlış mesaj basmasından daha tehlikelidir.
   *
   * Yedek, HI18n ile AYNI değişken biçimlerini destekler (iç içe { key, vars }
   * ve kısaltmalı liste { $join, max }); aksi hâlde aynı bulgu HI18n varken
   * ve yokken farklı görünürdü — hata ayıklanması en zor tutarsızlık türü. */
  let REGISTERED = false;
  function localVar(v, lang, depth) {
    if (v == null) return '';
    if (typeof v !== 'object') return String(v);
    if (depth > 8) return String(v);
    if (Array.isArray(v)) return v.map((x) => localVar(x, lang, depth + 1)).join(', ');
    if (Array.isArray(v.$join)) {
      const max = v.max > 0 ? v.max : 8;
      const parts = v.$join.map((x) => localVar(x, lang, depth + 1));
      const head = parts.slice(0, max).join(', ');
      return parts.length > max ? (head + ' … (+' + (parts.length - max) + ')') : head;
    }
    if (typeof v.key === 'string') return localText(v.key, lang, v.vars, depth + 1);
    return String(v);
  }
  function localText(key, lang, vars, depth) {
    const map = TEXT[lang] || TEXT.tr;
    const tpl = (key in map) ? map[key] : (key in TEXT.tr ? TEXT.tr[key] : key);
    if (!vars) return tpl;
    return String(tpl).replace(/\{([A-Za-z0-9_]+)\}/g, (m, n) =>
      (n in vars ? localVar(vars[n], lang, depth || 0) : m));
  }
  function ensureRegistered() {
    if (REGISTERED || typeof window === 'undefined' || !window.HI18n) return;
    HI18n.register(TEXT);
    REGISTERED = true;
  }
  function TX(key, lang, vars) {
    if (typeof window !== 'undefined' && window.HI18n) {
      ensureRegistered();
      return HI18n.d(key, lang, vars);
    }
    return localText(key, lang, vars, 0);
  }

  /* ================= Kategoriler ve kural tanımları ================= */

  const CATEGORIES = [
    { id: 'electrical', tr: 'Elektriksel' },
    { id: 'contact', tr: 'Kontak / Crimp' },
    { id: 'current', tr: 'Akım / Gerilim' },
    { id: 'shield', tr: 'Ekran / Topraklama' },
    { id: 'connector', tr: 'Konektör' },
    { id: 'library', tr: 'Kütüphane / Parça Tanımı' },
    { id: 'topology', tr: 'Topoloji' },
    { id: 'length', tr: 'Uzunluk' },
    { id: 'testability', tr: 'Test Edilebilirlik' }
  ];

  const RULES = [
    /* --- Elektriksel --- */
    { id: 'pin-multi-wire', severity: 'error', category: 'electrical',
      tr: 'Aynı pine birden fazla kablo bağlı' },
    { id: 'pin-unused', severity: 'info', category: 'electrical',
      tr: 'Bağlanmamış pin / boş kavite' },
    { id: 'wire-dangling-end', severity: 'error', category: 'electrical',
      tr: 'Kablo ucu geçersiz varlığa veya pine işaret ediyor' },
    { id: 'wire-duplicate', severity: 'warning', category: 'electrical',
      tr: 'Aynı iki nokta arasında yinelenen kablo' },
    { id: 'wire-self-loop', severity: 'error', category: 'electrical',
      tr: 'Kablonun iki ucu aynı noktaya bağlı' },
    { id: 'net-power-ground-short', severity: 'error', category: 'electrical',
      tr: 'Besleme ile toprak aynı elektriksel ağda — kısa devre' },

    /* --- Kontak / Crimp --- */
    { id: 'contact-awg-mismatch', severity: 'error', category: 'contact',
      tr: 'Kontak boyutu ile kablonun AWG değeri uyumsuz' },
    { id: 'contact-size-missing', severity: 'warning', category: 'contact',
      tr: 'Bağlı pinde kontak boyutu tanımsız' },
    { id: 'contact-pn-missing', severity: 'info', category: 'contact',
      tr: 'Kontak parça numarası boş' },
    { id: 'cavity-contact-size-mismatch', severity: 'error', category: 'contact',
      tr: 'Kontak boyutu kavitenin kabul ettiği boyutla uyuşmuyor' },
    { id: 'cavity-size-capacity', severity: 'warning', category: 'contact',
      tr: 'Bir kontak boyutundan insertteki kavite sayısından fazla kullanılmış' },

    /* --- Akım / Gerilim --- */
    { id: 'current-over-awg', severity: 'error', category: 'current',
      tr: 'Kablonun akımı AWG taşıma kapasitesini aşıyor' },
    { id: 'current-over-contact', severity: 'error', category: 'current',
      tr: 'Kablonun akımı kontak boyutunun akım sınırını aşıyor' },
    { id: 'net-voltage-conflict', severity: 'error', category: 'current',
      tr: 'Aynı elektriksel ağda farklı gerilim seviyeleri' },
    { id: 'wire-voltage-over-cable', severity: 'error', category: 'current',
      tr: 'Kablonun gerilimi kablo tipinin yalıtım gerilimini aşıyor' },
    { id: 'net-awg-mismatch', severity: 'warning', category: 'current',
      tr: 'Aynı elektriksel ağda birbirinden çok farklı kesitler' },
    { id: 'splice-current-imbalance', severity: 'warning', category: 'current',
      tr: 'Ek noktasında giren ve çıkan akım dengelenmiyor' },

    /* --- Ekran / Topraklama --- */
    { id: 'shield-not-terminated', severity: 'warning', category: 'shield',
      tr: 'Ekranlı kablonun ekranı hiçbir uçta sonlandırılmamış' },
    { id: 'shell-pin-no-shell', severity: 'error', category: 'shield',
      tr: 'Gövdesi olmayan konektörde gövde (SH) pinine bağlantı' },
    { id: 'net-power-to-ground-point', severity: 'error', category: 'shield',
      tr: 'Besleme hattı gövdeye, ekrana veya topraklama noktasına bağlı' },
    { id: 'net-multiple-ground-points', severity: 'warning', category: 'shield',
      tr: 'Aynı elektriksel ağ birden fazla topraklama noktasına bağlı (toprak döngüsü)' },

    /* --- Konektör --- */
    { id: 'cavity-overflow', severity: 'error', category: 'connector',
      tr: 'Konektörde kavite sayısından fazla bağlantı' },
    { id: 'sealing-plug-missing', severity: 'warning', category: 'connector',
      tr: 'Boş kaviteler için sızdırmazlık tıpası adedi eksik/tanımsız' },
    { id: 'pin-label-duplicate', severity: 'error', category: 'connector',
      tr: 'Aynı konektörde yinelenen pin etiketi' },
    { id: 'refdes-duplicate', severity: 'error', category: 'connector',
      tr: 'Aynı Ref Des birden fazla varlıkta kullanılmış' },
    { id: 'backshell-missing', severity: 'info', category: 'connector',
      tr: 'Ekranlı/sızdırmaz konektörde backshell tanımsız' },

    /* --- Kütüphane / Parça Tanımı ---
     *
     * "Bu parça TANIMSIZ" demenin İKİ AYRI anlamı vardır ve bu iki kural
     * bilerek ayrı tutulur; tek bulguya yığılsalardı kullanıcı hangi eksiği
     * kapatacağını bilemezdi:
     *
     *   library-link-missing : varlık bir KÜTÜPHANE KAYDINA bağlı değil
     *                          (connector.libraryId boş)
     *   part-number-missing  : varlığın PARÇA NUMARASI girilmemiş
     *
     * İkisi birbirinden bağımsızdır. Kullanıcı elle bir P/N yazıp kütüphaneye
     * hiç eklememiş olabilir — bu MEŞRUDUR (kütüphanede olmayan özel parça,
     * müşteri temini parça). Tersi de olur: kayıt seçilmiş ama numara henüz
     * boştur.
     *
     * NEDEN 'error' DEĞİL
     *   core/exportgate.js PDF kapısı 'error' seviyesini ENGEL sayar. Bu
     *   kurallar error yapılsaydı, parça seçimi henüz yapılmamış HER yarım
     *   tasarım hiç PDF üretemezdi. Oysa tasarım sürerken kütüphane bağı
     *   olmayan konektör NORMAL bir aradurumdur; kapı tasarımı değil BELGEYİ
     *   durdurmak içindir.
     *
     * NEDEN 'info' DE DEĞİL
     *   Bu dosyada 'info' seviyesi, doğru ama zararsız durumlar içindir
     *   (boş kavite, backshell önerisi, referans tablodan doldurulabilen
     *   kontak numarası). Tanımsız parça zararsız değildir: malzeme listesi
     *   satırı tedariğe BOŞ gider, kalem sipariş edilemez. Ayrıca kütüphane
     *   bağı yokken kavite/insert boyutu denetimi ve karşılık konektör satırı
     *   SESSİZCE çalışmaz — denetimin bir kısmının koşmadığı bilgisi görünür
     *   olmalıdır. 'warning' hem Kural Denetimi ekranında hem PDF kapısının
     *   uyarı sayısında görünür; 'info' iki yerde de kaybolurdu.
     *
     * ÇAKIŞMA: kontak (crimp) parça numarası BU KURALLARIN KAPSAMINDA
     * DEĞİLDİR; o zaten `contact-pn-missing` kuralında raporlanır. Aynı eksik
     * iki kuralda birden çıkmaz. */
    { id: 'library-link-missing', severity: 'warning', category: 'library',
      tr: 'Konektör kütüphane kaydına bağlı değil — parça tanımsız' },
    { id: 'part-number-missing', severity: 'warning', category: 'library',
      tr: 'Sipariş kaleminin parça numarası girilmemiş' },

    /* --- Topoloji --- */
    { id: 'entity-unconnected', severity: 'warning', category: 'topology',
      tr: 'Hiçbir kabloya bağlanmamış varlık' },
    { id: 'harness-split', severity: 'error', category: 'topology',
      tr: 'Proje tek parça değil — birbirine bağlı olmayan demetler var' },
    { id: 'splice-underused', severity: 'warning', category: 'topology',
      tr: 'Ek noktasında (splice) ikiden az bağlantı' },

    /* --- Uzunluk --- */
    { id: 'length-missing', severity: 'warning', category: 'length',
      tr: 'Uzunluğu sıfır veya tanımsız kablo' },
    { id: 'length-inconsistent', severity: 'warning', category: 'length',
      tr: 'Aynı iki nokta arasındaki kabloların uzunlukları farklı' },

    /* --- Test edilebilirlik (Cirris vb. otomatik test cihazı) ---
     * Bu kurallar "tasarım elektriksel olarak doğru mu" değil, "üretilen demet
     * bir süreklilik test cihazına BAĞLANIP sınanabilir mi" sorusunu sorar.
     * Tanımlar için bkz. aşağıdaki TEST EDİLEBİLİRLİK bölümünün başlığı. */
    { id: 'net-no-access-point', severity: 'error', category: 'testability',
      tr: 'Ağın hiçbir ucu erişilebilir değil — sınanamaz' },
    { id: 'net-single-access-point', severity: 'warning', category: 'testability',
      tr: 'Ağın tek erişim noktası var — süreklilik ölçülemez' },
    { id: 'net-behind-component', severity: 'info', category: 'testability',
      tr: 'Ağın karşı ucu bir hat üstü elemanın arkasında' },
    { id: 'shield-no-test-access', severity: 'warning', category: 'testability',
      tr: 'Ekran sonlandırılmış ama sonlandırma ağında erişim noktası yok' },
    { id: 'test-point-unnamed', severity: 'warning', category: 'testability',
      tr: 'Erişim noktasının Ref Des veya pin numarası boş — test listesinde adreslenemez' }
  ];

  const RULE_BY_ID = {};
  RULES.forEach((r) => { RULE_BY_ID[r.id] = r; });

  const CATEGORY_ORDER = {};
  CATEGORIES.forEach((c, i) => { CATEGORY_ORDER[c.id] = i; });

  const SEVERITY_ORDER = { error: 0, warning: 1, info: 2 };

  /* ================= Küçük yardımcılar ================= */

  function list(o, key) {
    return (o && Array.isArray(o[key])) ? o[key] : [];
  }

  /* Boş metin / null sayıya çevrilmez; '' değeri 0 sayılmaz. */
  function toNum(v) {
    if (v === null || v === undefined || v === '') return null;
    const n = Number(v);
    return isFinite(n) ? n : null;
  }

  function entKey(kind, refId) { return kind + ':' + refId; }
  function pinKeyOf(kind, refId, pinId) { return kind + ':' + refId + ':' + (pinId || ''); }

  function pinNum(p) {
    if (!p) return '?';
    if (p.num !== undefined && p.num !== null && String(p.num) !== '') return String(p.num);
    return '#' + ((toNum(p.index) || 0) + 1);
  }

  function pinsOf(o) { return (o && Array.isArray(o.pins)) ? o.pins.filter(Boolean) : []; }
  function signalPinsOf(o) { return pinsOf(o).filter((p) => !p.isShell); }

  function refDesOf(o) { return (o && o.refDes) ? String(o.refDes) : '?'; }

  function kindLabel(kind) {
    const K = (typeof HSchema !== 'undefined' && HSchema.KIND_LABELS) || {};
    return K[kind] || kind || 'Varlık';
  }

  function pushMap(map, key, val) {
    let a = map.get(key);
    if (!a) { a = []; map.set(key, a); }
    a.push(val);
  }

  function joinShort(arr, max) {
    max = max || 8;
    const head = arr.slice(0, max).join(', ');
    return arr.length > max ? (head + ' … (+' + (arr.length - max) + ')') : head;
  }

  function toSet(v) {
    if (!v) return null;
    const a = Array.isArray(v) ? v : [v];
    return a.length ? new Set(a) : null;
  }

  /* ================= Bağlam (indeksler) ================= */

  /* Bir kablo ucunu çözer; geçersizse valid=false ve Türkçe gerekçe döner. */
  function resolveEnd(ctx, end) {
    const r = {
      raw: end || null, kind: '', refId: '', pinId: '',
      entity: null, pin: null, valid: false, reason: '',
      key: '', entityKey: '', refDes: '?', label: '?'
    };
    if (!end || typeof end !== 'object' || !end.kind || !end.refId) {
      r.reason = 'uç tanımlı değil';
      return r;
    }
    r.kind = String(end.kind);
    r.refId = String(end.refId);
    r.pinId = end.pinId ? String(end.pinId) : '';
    r.entityKey = entKey(r.kind, r.refId);
    r.key = r.entityKey;

    const rec = ctx.entityByKey.get(r.entityKey);
    if (!rec) {
      r.reason = kindLabel(r.kind) + ' bulunamadı';
      return r;
    }
    r.entity = rec.obj;
    r.refDes = refDesOf(rec.obj);
    r.label = r.refDes;

    if (r.kind === 'connector' || r.kind === 'component') {
      const p = ctx.pinByKey.get(pinKeyOf(r.kind, r.refId, r.pinId));
      if (!p) {
        r.reason = r.pinId ? (r.refDes + ' üzerinde pin bulunamadı') : (r.refDes + ' için pin seçilmemiş');
        r.label = r.refDes + '-?';
        return r;
      }
      r.pin = p;
      r.key = pinKeyOf(r.kind, r.refId, p.id);
      r.label = r.refDes + '-' + pinNum(p);
    }
    r.valid = true;
    return r;
  }

  function wireLabelOf(w, a, b) {
    if (w && w.label) return String(w.label);
    return (a.label || '?') + '→' + (b.label || '?');
  }

  /* Kablonun etkin AWG değeri (çok damarlı kablo tanımından gelebilir). */
  function wireAwg(ctx, w) {
    if (w.cableId && w.conductorId) {
      const cab = ctx.cableById.get(w.cableId);
      if (cab) {
        const cd = (Array.isArray(cab.conductors) ? cab.conductors : []).find((c) => c && c.id === w.conductorId);
        if (cd && cd.awg) return String(cd.awg);
      }
    }
    return w.awg ? String(w.awg) : '';
  }

  /* Kablo ekranlı mı? (kendi bayrağı, kablo tipi tanımı veya bağlı kablo tanımı) */
  function isShielded(ctx, w) {
    if (w.shielded) return true;
    const types = (typeof HSchema !== 'undefined' && HSchema.CABLE_TYPES) || [];
    const t = types.find((x) => x.id === w.cableType);
    if (t && t.shielded) return true;
    if (w.cableId) {
      const cab = ctx.cableById.get(w.cableId);
      if (cab && cab.shielded) return true;
    }
    return false;
  }

  /* Ekranın sonlandırılabileceği uçlar: gövde (SH) pini, topraklama noktası,
   * ekran bağlantı noktası (shield tie). */
  function isShieldTermination(end) {
    if (!end || !end.valid) return false;
    if (end.pin && end.pin.isShell) return true;
    if (end.kind === 'node' && end.entity &&
      (end.entity.type === 'ground' || end.entity.type === 'shieldTie')) return true;
    return false;
  }

  function buildContext(state, opts) {
    const s = (state && typeof state === 'object') ? state : {};
    const ctx = {
      state: s,
      opts: opts || {},
      connectors: list(s, 'connectors'),
      terminals: list(s, 'terminals'),
      nodes: list(s, 'nodes'),
      components: list(s, 'components'),
      cables: list(s, 'cables'),
      wires: list(s, 'wires'),
      segments: list(s, 'segments'),
      entityByKey: new Map(),   // 'kind:id'      -> { kind, obj }
      pinByKey: new Map(),      // 'kind:id:pin'  -> pin
      cableById: new Map(),
      endsAtPin: new Map(),     // 'kind:id:pin'  -> [{ link, end }]
      endsAtEntity: new Map(),  // 'kind:id'      -> [{ link, end }]
      links: []                 // { wire, a, b, label }
    };

    const register = (kind, arr) => {
      arr.forEach((o) => {
        if (!o || !o.id) return;
        ctx.entityByKey.set(entKey(kind, o.id), { kind: kind, obj: o });
        pinsOf(o).forEach((p) => {
          if (p && p.id) ctx.pinByKey.set(pinKeyOf(kind, o.id, p.id), p);
        });
      });
    };
    register('connector', ctx.connectors);
    register('terminal', ctx.terminals);
    register('node', ctx.nodes);
    register('component', ctx.components);

    ctx.cables.forEach((c) => { if (c && c.id) ctx.cableById.set(c.id, c); });

    ctx.wires.forEach((w) => {
      if (!w || typeof w !== 'object') return;
      const a = resolveEnd(ctx, w.endA);
      const b = resolveEnd(ctx, w.endB);
      const link = { wire: w, a: a, b: b, label: wireLabelOf(w, a, b) };
      ctx.links.push(link);
      [a, b].forEach((e) => {
        if (!e.refId) return;
        pushMap(ctx.endsAtEntity, e.entityKey, { link: link, end: e });
        if (e.pin) pushMap(ctx.endsAtPin, e.key, { link: link, end: e });
      });
    });

    return ctx;
  }

  function entityConnectionCount(ctx, kind, id) {
    const a = ctx.endsAtEntity.get(entKey(kind, id));
    return a ? a.length : 0;
  }

  /* Bir pindeki BENZERSİZ kablolar (kendi üstüne kapanan kablo iki kez sayılmaz) */
  function uniqueLinksAtPin(ctx, key) {
    const entries = ctx.endsAtPin.get(key) || [];
    const seen = new Set();
    const out = [];
    entries.forEach((e) => {
      const id = e.link.wire.id || String(out.length);
      if (seen.has(id)) return;
      seen.add(id);
      out.push(e.link);
    });
    return out;
  }

  /* ================= Kural uygulamaları ================= */

  const RUNNERS = {};

  /* ---------------- ELEKTRİKSEL ---------------- */

  RUNNERS['pin-multi-wire'] = function (ctx, add) {
    ctx.endsAtPin.forEach((entries, key) => {
      const links = uniqueLinksAtPin(ctx, key);
      if (links.length < 2) return;
      const end = entries[0].end;
      add('pin-multi-wire',
        /* pin ve kablo etiketleri KULLANICI VERİSİDİR — değişken olarak geçer. */
        { key: 'drc.msg.pin-multi-wire', vars: { pin: end.label, n: links.length,
          list: joinShort(links.map((l) => l.label), 5) } },
        { kind: end.kind, refId: end.refId, pinId: end.pin.id },
        end.refDes,
        { key: 'drc.hint.pin-multi-wire' });
    });
  };

  RUNNERS['pin-unused'] = function (ctx, add) {
    /* Boş kaviteler konektör başına tek bulguda özetlenir. */
    ctx.connectors.forEach((c) => {
      if (!c || !c.id) return;
      const sig = signalPinsOf(c);
      if (!sig.length) return;
      const free = sig.filter((p) => !(ctx.endsAtPin.get(pinKeyOf('connector', c.id, p.id)) || []).length);
      if (!free.length) return;
      add('pin-unused',
        { key: 'drc.msg.pin-unused', vars: { refDes: refDesOf(c), free: free.length,
          total: sig.length, list: joinShort(free.map(pinNum), 10) } },
        { kind: 'connector', refId: c.id },
        refDesOf(c),
        { key: 'drc.hint.pin-unused' });
    });
    ctx.components.forEach((c) => {
      if (!c || !c.id) return;
      const pins = pinsOf(c);
      if (!pins.length) return;
      const free = pins.filter((p) => !(ctx.endsAtPin.get(pinKeyOf('component', c.id, p.id)) || []).length);
      if (!free.length) return;
      add('pin-unused',
        { key: 'drc.msg.pin-unused.component', vars: { refDes: refDesOf(c), free: free.length,
          total: pins.length, list: joinShort(free.map(pinNum), 10) } },
        { kind: 'component', refId: c.id },
        refDesOf(c),
        { key: 'drc.hint.pin-unused.component' });
    });
  };

  RUNNERS['wire-dangling-end'] = function (ctx, add) {
    ctx.links.forEach((l) => {
      [['A', l.a], ['B', l.b]].forEach((pair) => {
        const tag = pair[0], e = pair[1];
        if (e.valid) return;
        add('wire-dangling-end',
          /* e.reason resolveEnd()'in ürettiği Türkçe gerekçedir; şimdilik
           * değişken olarak geçer (bkz. rapor: 2. aşama uç gerekçeleri). */
          { key: 'drc.msg.wire-dangling-end', vars: { wire: l.label, end: tag,
            reason: e.reason || { key: 'drc.val.unresolved' } } },
          { kind: 'wire', refId: l.wire.id },
          l.label,
          { key: 'drc.hint.wire-dangling-end', vars: { end: tag } });
      });
    });
  };

  RUNNERS['wire-duplicate'] = function (ctx, add) {
    const groups = new Map();
    ctx.links.forEach((l) => {
      if (!l.a.valid || !l.b.valid) return;
      if (l.a.key === l.b.key) return;               // kendi üstüne kapanan kablo ayrı kuralda
      const k = [l.a.key, l.b.key].sort().join('||');
      pushMap(groups, k, l);
    });
    groups.forEach((links) => {
      if (links.length < 2) return;
      const l = links[0];
      add('wire-duplicate',
        { key: 'drc.msg.wire-duplicate', vars: { a: l.a.label, b: l.b.label, n: links.length,
          list: joinShort(links.map((x) => x.label), 5) } },
        { kind: 'wire', refId: l.wire.id },
        l.a.label + '↔' + l.b.label,
        { key: 'drc.hint.wire-duplicate' });
    });
  };

  RUNNERS['wire-self-loop'] = function (ctx, add) {
    ctx.links.forEach((l) => {
      if (!l.a.valid || !l.b.valid) return;
      if (l.a.key !== l.b.key) return;
      add('wire-self-loop',
        { key: 'drc.msg.wire-self-loop', vars: { wire: l.label, point: l.a.label } },
        { kind: 'wire', refId: l.wire.id },
        l.a.refDes,
        { key: 'drc.hint.wire-self-loop' });
    });
  };

  /* ---------------- KONTAK / CRIMP ---------------- */

  /* Kablo bağlı, gövde olmayan konektör pinleri üzerinde dolaşır. */
  function eachLoadedContact(ctx, fn) {
    ctx.connectors.forEach((c) => {
      if (!c || !c.id) return;
      signalPinsOf(c).forEach((p) => {
        const entries = ctx.endsAtPin.get(pinKeyOf('connector', c.id, p.id)) || [];
        if (!entries.length) return;
        fn(c, p, entries);
      });
    });
  }

  RUNNERS['contact-awg-mismatch'] = function (ctx, add) {
    eachLoadedContact(ctx, (c, p, entries) => {
      const size = String(p.contactSize || '').trim();
      if (!size) return;                                   // ayrı kural: contact-size-missing
      const reported = new Set();
      entries.forEach((e) => {
        const awg = wireAwg(ctx, e.link.wire);
        if (!awg) return;
        /* isCompatible: null = bilinmeyen kontak boyutu -> karar verilemez, atlanır. */
        if (HContacts.isCompatible(size, awg) !== false) return;
        if (reported.has(awg)) return;
        reported.add(awg);
        add('contact-awg-mismatch',
          { key: 'drc.msg.contact-awg-mismatch', vars: {
            pin: refDesOf(c) + '-' + pinNum(p), size: size, awg: awg,
            /* awgRangeLabel data/contacts.js'ten gelir (bu ajanın kapsamı
             * dışında); teknik bir aralık ifadesidir ("AWG 20-24"), dile
             * duyarlı değildir. Bulunamazsa çevrilebilir yedeğe düşer. */
            range: HContacts.awgRangeLabel(size) || { key: 'drc.val.rangeUnknown' } } },
          { kind: 'connector', refId: c.id, pinId: p.id },
          refDesOf(c),
          { key: 'drc.hint.contact-awg-mismatch', vars: {
            suggest: HContacts.suggestSize(awg) || { key: 'drc.val.suitableSize' } } });
      });
    });
  };

  RUNNERS['contact-size-missing'] = function (ctx, add) {
    eachLoadedContact(ctx, (c, p, entries) => {
      if (String(p.contactSize || '').trim()) return;
      const awg = wireAwg(ctx, entries[0].link.wire);
      const suggest = awg ? HContacts.suggestSize(awg) : null;
      /* AWG'li ve AWG'siz biçim AYRI anahtarlardır; cümle parçasını metin
       * birleştirmesiyle eklemek İngilizcede yanlış yere düşerdi. */
      add('contact-size-missing',
        awg
          ? { key: 'drc.msg.contact-size-missing.awg', vars: { pin: refDesOf(c) + '-' + pinNum(p), awg: awg } }
          : { key: 'drc.msg.contact-size-missing', vars: { pin: refDesOf(c) + '-' + pinNum(p) } },
        { kind: 'connector', refId: c.id, pinId: p.id },
        refDesOf(c),
        suggest
          ? { key: 'drc.hint.contact-size-missing.suggest', vars: { suggest: suggest, awg: awg } }
          : { key: 'drc.hint.contact-size-missing' });
    });
  };

  RUNNERS['contact-pn-missing'] = function (ctx, add) {
    eachLoadedContact(ctx, (c, p) => {
      const size = String(p.contactSize || '').trim();
      if (!size) return;
      if (String(p.contactPN || '').trim()) return;
      const type = p.contactType === 'socket' ? 'socket' : 'pin';
      const pn = HContacts.partNumberFor(size, type);
      add('contact-pn-missing',
        { key: 'drc.msg.contact-pn-missing', vars: { pin: refDesOf(c) + '-' + pinNum(p), size: size } },
        { kind: 'connector', refId: c.id, pinId: p.id },
        refDesOf(c),
        pn
          ? { key: 'drc.hint.contact-pn-missing.suggest', vars: { pn: pn } }
          : { key: 'drc.hint.contact-pn-missing' });
    });
  };

  /* ---- Kavite ↔ kontak boyutu ----
   *
   * `contact-awg-mismatch` kontağın KABLOYA uyup uymadığını sorar; buradaki iki
   * kural ise kontağın KAVİTEYE uyup uymadığını sorar. İkisi bağımsız hatalardır:
   * AWG22 teli #16 kontağa kıvırmak da, #16 kontağı #22D kaviteye sokmaya
   * çalışmak da sahada anlaşılır — ekranda değil.
   *
   * KARAR VERİLEBİLİRLİK: data/inserts.js yalnızca düzen tek boyutluysa ya da
   * kayıtta kavite haritası varsa boyut döner. Aksi halde (karışık boyutlu ama
   * haritasız düzen, doğrulanmamış dağılım, hiç çözülemeyen düzen) HİÇ bulgu
   * üretilmez. Eksik veriden karar çıkarmak yanlış alarm demektir.
   *
   * Konektörün insert kaydı, PARÇA NUMARASINDAN TÜRETİLMEZ; yalnızca açıkça
   * girilmiş insert kodu / ailesi ya da kabuk boyutu + kavite sayısı ile tek
   * adaya inen eşleşme kullanılır (bkz. HInserts.forConnector). */

  /* Konektör başına insert boyut raporu, denetim başına bir kez üretilir. */
  function sizeReportOf(ctx, conn) {
    if (typeof HInserts === 'undefined' || !HInserts.connectorSizeReport) return null;
    if (!ctx._sizeReports) ctx._sizeReports = new Map();
    if (ctx._sizeReports.has(conn.id)) return ctx._sizeReports.get(conn.id);
    let rep = null;
    try { rep = HInserts.connectorSizeReport(conn); } catch (e) { rep = null; }
    ctx._sizeReports.set(conn.id, rep);
    return rep;
  }

  RUNNERS['cavity-contact-size-mismatch'] = function (ctx, add) {
    ctx.connectors.forEach((c) => {
      if (!c || !c.id) return;
      const rep = sizeReportOf(ctx, c);
      if (!rep || !rep.arrangement || !rep.mismatches.length) return;
      const code = rep.arrangement.code;
      rep.mismatches.forEach((row) => {
        const p = row.pin;
        if (row.status === 'mismatch') {
          add('cavity-contact-size-mismatch',
            { key: 'drc.msg.cavity-contact-size-mismatch', vars: {
              pin: refDesOf(c) + '-' + pinNum(p), expected: row.expected,
              actual: row.actual, code: code } },
            { kind: 'connector', refId: c.id, pinId: p.id },
            refDesOf(c),
            { key: 'drc.hint.cavity-contact-size-mismatch', vars: {
              expected: row.expected, actual: row.actual } });
          return;
        }
        /* not-in-insert: kavite bazında karar veremesek de bu boyut düzende hiç yok */
        const have = (rep.arrangement.sizeGroups || []).map((g) => g.size).join(', ');
        add('cavity-contact-size-mismatch',
          { key: 'drc.msg.cavity-contact-size-mismatch.notInInsert', vars: {
            pin: refDesOf(c) + '-' + pinNum(p), code: code, actual: row.actual, have: have } },
          { kind: 'connector', refId: c.id, pinId: p.id },
          refDesOf(c),
          { key: 'drc.hint.cavity-contact-size-mismatch.notInInsert' });
      });
    });
  };

  RUNNERS['cavity-size-capacity'] = function (ctx, add) {
    ctx.connectors.forEach((c) => {
      if (!c || !c.id) return;
      const rep = sizeReportOf(ctx, c);
      if (!rep || !rep.arrangement || !rep.capacity.length) return;
      rep.capacity.forEach((cap) => {
        add('cavity-size-capacity',
          { key: 'drc.msg.cavity-size-capacity', vars: { refDes: refDesOf(c),
            code: rep.arrangement.code, size: cap.size, have: cap.have, used: cap.used } },
          { kind: 'connector', refId: c.id },
          refDesOf(c),
          { key: 'drc.hint.cavity-size-capacity', vars: { size: cap.size, have: cap.have } });
      });
    });
  };

  /* ---------------- AKIM / GERİLİM ---------------- */

  RUNNERS['current-over-awg'] = function (ctx, add) {
    const bundled = !!ctx.opts.bundled;
    ctx.links.forEach((l) => {
      const cur = toNum(l.wire.currentA);
      if (cur === null || cur <= 0) return;
      const awg = wireAwg(ctx, l.wire);
      const cap = ampacity(awg, bundled);
      if (cap === null) return;                        // tabloda olmayan kesit
      if (cur <= cap) return;
      add('current-over-awg',
        { key: 'drc.msg.current-over-awg', vars: { wire: l.label, cur: cur, awg: awg, cap: cap,
          mode: { key: bundled ? 'drc.mode.bundled' : 'drc.mode.freeAir' } } },
        { kind: 'wire', refId: l.wire.id },
        l.label,
        { key: 'drc.hint.current-over-awg' });
    });
  };

  RUNNERS['current-over-contact'] = function (ctx, add) {
    eachLoadedContact(ctx, (c, p, entries) => {
      const size = String(p.contactSize || '').trim();
      if (!size) return;
      const limit = HContacts.currentFor(size);
      if (limit === null || limit === undefined) return;
      const reported = new Set();
      entries.forEach((e) => {
        const cur = toNum(e.link.wire.currentA);
        if (cur === null || cur <= limit) return;
        if (reported.has(e.link.wire.id)) return;
        reported.add(e.link.wire.id);
        add('current-over-contact',
          { key: 'drc.msg.current-over-contact', vars: { pin: refDesOf(c) + '-' + pinNum(p),
            cur: cur, size: size, limit: limit, wire: e.link.label } },
          { kind: 'connector', refId: c.id, pinId: p.id },
          refDesOf(c),
          { key: 'drc.hint.current-over-contact' });
      });
    });
  };

  /* ---------------- EKRAN / TOPRAKLAMA ---------------- */

  /* Ekran, kablonun KENDİ ucu bir sonlandırma noktasına gitmese de sonlanmış
   * olabilir. Sahada yaygın iki yöntem:
   *
   *   1) Backshell EMI bandı — ekran konektörün arkasında 360° sıkılır. Havacılık
   *      kablajının standart yöntemidir; pin'e giden bir tel yoktur.
   *      (accessories.backshell.emiBand alanı tam olarak bunu kaydeder.)
   *   2) Drenaj teli — ekranlı damar sinyal pinlerinde biter, ekran ise AYRI bir
   *      telle o konektörün gövde (SH) pininden topraklamaya / ekran bağlantı
   *      noktasına gider.
   *
   * Eskiden kural yalnız kablonun kendi uçlarına bakıyordu ve doğru tasarlanmış
   * demetlerde yanlış alarm veriyordu. */
  function shellDrained(ctx, end) {
    if (!end || !end.valid || end.kind !== 'connector' || !end.entity) return false;
    const conn = end.entity;
    const shell = (conn.pins || []).find((p) => p && p.isShell);
    if (!shell) return false;
    return ctx.links.some((l) => {
      const hit = (e) => e && e.valid && e.kind === 'connector' &&
        e.entity && e.entity.id === conn.id && e.pin && e.pin.id === shell.id;
      if (!hit(l.a) && !hit(l.b)) return false;
      return isShieldTermination(hit(l.a) ? l.b : l.a);
    });
  }

  function shieldTerminatedAt(ctx, end) {
    if (isShieldTermination(end)) return true;
    if (end && end.valid && end.kind === 'connector' && end.entity) {
      const bs = end.entity.accessories && end.entity.accessories.backshell;
      if (bs && bs.emiBand) return true;
    }
    return shellDrained(ctx, end);
  }

  RUNNERS['shield-not-terminated'] = function (ctx, add) {
    ctx.links.forEach((l) => {
      if (!isShielded(ctx, l.wire)) return;
      if (shieldTerminatedAt(ctx, l.a) || shieldTerminatedAt(ctx, l.b)) return;
      add('shield-not-terminated',
        { key: 'drc.msg.shield-not-terminated', vars: { wire: l.label } },
        { kind: 'wire', refId: l.wire.id },
        l.label,
        { key: 'drc.hint.shield-not-terminated' });
    });
  };

  RUNNERS['shell-pin-no-shell'] = function (ctx, add) {
    ctx.connectors.forEach((c) => {
      if (!c || !c.id) return;
      const shellPresent = !!(c.shell && c.shell.present);
      if (shellPresent) return;
      pinsOf(c).filter((p) => p.isShell).forEach((p) => {
        const entries = ctx.endsAtPin.get(pinKeyOf('connector', c.id, p.id)) || [];
        if (!entries.length) return;
        add('shell-pin-no-shell',
          { key: 'drc.msg.shell-pin-no-shell', vars: { refDes: refDesOf(c), n: entries.length } },
          { kind: 'connector', refId: c.id, pinId: p.id },
          refDesOf(c),
          { key: 'drc.hint.shell-pin-no-shell' });
      });
    });
  };

  /* ================= ELEKTRİKSEL AĞ (NET) GÜVENLİĞİ =================
   *
   * Bu bölümdeki kurallar "GND'yi 28 V'a bağlamak" türü elektriksel hataları
   * arar. Bunun için önce elektriksel ağlar (net) kurulur: kablolar üzerinden
   * birbirine ulaşan uçlar aynı nettir.
   *
   * NET KURULUMU — bilinçli kararlar
   *   - Konektör ve hat üstü eleman uçları PİN düzeyinde birleşir; bir elemanın
   *     iki pini (ör. diyodun anodu ile katodu) birbirine BAĞLANMAZ. Böylece
   *     diyot / direnç gibi elemanların iki yakası ayrı net kalır.
   *   - Terminal, ek noktası (splice), birleşme noktası (junction), topraklama
   *     noktası ve ekran bağlantı noktası ELEKTRİKSEL birleşmedir; oraya gelen
   *     kabloların tamamı tek nettir.
   *   - DALLANMA NOKTASI (breakout) elektriksel birleşme SAYILMAZ. Dallanma
   *     noktası demetin mekanik olarak ayrıldığı yerdir ve farklı devrelerin
   *     kabloları aynı noktada sonlanabilir; birleştirmek yanlış kısa devre
   *     alarmı üretirdi. (Yanlış alarm, hiç alarm vermemekten kötüdür.)
   *   - Sinyal ADI üzerinden birleştirme YAPILMAZ. Blok şemadaki net vurgusu
   *     kolaylık olsun diye aynı adlı uçları birleştirir; denetim birleştirmez,
   *     yalnızca fiziksel bağlantıya bakar.
   *
   * Bu bölüm saf mantıktır: DOM'a dokunmaz, durumu değiştirmez ve ağlar denetim
   * başına yalnızca BİR KEZ kurulup (ctx._nets) tüm kurallarca paylaşılır.
   */

  /* ---- Sinyal adı sınıflandırması — SEZGİSELDİR (heuristic) ----
   *
   * UYARI: Aşağıdaki desenler sektörde yaygın adlandırma alışkanlıklarından
   * çıkarılmıştır; bir standarttan alınmamıştır ve projenin kendi adlandırma
   * kuralına bağlıdır. Bu yüzden tabloya YALNIZCA emin olunan desenler kondu.
   * Bir ad çözülemezse sınıfı boş kalır ve o uç için hiçbir bulgu üretilmez.
   *
   * KESİN BİLGİ ÖNCE GELİR: pin.netClass alanı doldurulmuşsa o kullanılır;
   * sinyal adına ancak netClass boşsa veya tanınmıyorsa bakılır.
   *
   * Bilerek DIŞARIDA bırakılanlar (çok anlamlı oldukları için):
   *   PWR / POWER  — "PWR_EN" gibi kumanda uçlarında da geçer
   *   COM / COMMON — seri port ya da röle ortak ucu olabilir
   *   PE / RET     — bu kısaltmalar başka anlamlarda da kullanılıyor
   *   VIN          — "video in" olabilir
   */
  const GROUND_TOKENS = new Set([
    'GND', 'GROUND', 'AGND', 'DGND', 'PGND', 'SGND', 'CGND', 'RGND',
    'GNDA', 'GNDD', 'GNDP', 'RTN', 'RETURN', 'CHASSIS', 'EARTH',
    '0V', '0VDC', 'TOPRAK', 'ŞASE', 'SASE'
  ]);

  const POWER_TOKENS = new Set([
    'VCC', 'VDD', 'VEE', 'VBAT', 'VBATT', 'BATT', 'BATTERY', 'VBUS', 'B+', 'BAT+'
  ]);

  /* Gerilim taşıyan ad parçaları: 28V, +28V, 28VDC, 3.3V, 3V3, P28V, N15V */
  const RE_VOLT = /^\+?(\d+(?:\.\d+)?)V(?:DC)?$/;
  const RE_VOLT_MID = /^(\d+)V(\d+)$/;
  const RE_VOLT_PN = /^[PN](\d+(?:\.\d+)?)V$/;

  /* netClass doldurulmuşsa KESİN bilgidir. 'other' = "besleme de toprak da
   * değil" demektir; o uçta sinyal adına hiç bakılmaz. */
  const NET_CLASS_MAP = {
    'power': 'power', 'guc': 'power', 'güc': 'power', 'güç': 'power', 'guç': 'power',
    'besleme': 'power', 'supply': 'power', 'pwr': 'power',
    'ground': 'ground', 'gnd': 'ground', 'toprak': 'ground', 'sase': 'ground',
    'şase': 'ground', 'chassis': 'ground', 'return': 'ground', 'rtn': 'ground',
    'donus': 'ground', 'dönüş': 'ground', 'donuş': 'ground',
    'signal': 'other', 'sinyal': 'other', 'data': 'other', 'veri': 'other',
    'shield': 'other', 'ekran': 'other'
  };

  const NO_CLASS = { cls: '', volt: null };

  /* Türkçe "I/İ" tuzağına düşmeden küçük harfe indirger. */
  function trLower(v) {
    return String(v == null ? '' : v)
      .replace(/İ/g, 'i').replace(/I/g, 'i').replace(/ı/g, 'i')
      .toLowerCase().trim();
  }

  /* Sinyal adını parçalara ayırır. Ayraç olarak '_', '-', boşluk vb. kullanılır;
   * '+' ve '.' korunur (ör. "B+", "3.3V"). Büyük harfe çevirirken Türkçe yerel
   * ayarı KULLANILMAZ: 'chassis' → 'CHASSİS' olmamalıdır. */
  function sigTokens(name) {
    const s = String(name == null ? '' : name).toUpperCase().trim();
    if (!s) return [];
    return s.split(/[^A-Z0-9.+ŞĞÜÖÇİ]+/).filter(Boolean);
  }

  function voltOfToken(tok) {
    let m = RE_VOLT.exec(tok);
    if (m) return Number(m[1]);
    m = RE_VOLT_MID.exec(tok);
    if (m) return Number(m[1] + '.' + m[2]);
    m = RE_VOLT_PN.exec(tok);
    if (m) return Number(m[1]);
    return null;
  }

  /* { cls: 'power'|'ground'|'', volt: sayı|null } */
  function classifySignalName(name) {
    const toks = sigTokens(name);
    let ground = false, power = false, volt = null;
    toks.forEach((t) => {
      if (GROUND_TOKENS.has(t)) { ground = true; return; }
      if (POWER_TOKENS.has(t)) { power = true; return; }
      const v = voltOfToken(t);
      if (v === null) return;
      if (v === 0) { ground = true; return; }        // 0V = toprak
      power = true;
      if (volt === null) volt = v;
    });
    /* Dönüş hattı gerilim taşımaz: "28V_RTN" toprak sayılır, 28 V değil. */
    if (ground) return { cls: 'ground', volt: null };
    if (power) return { cls: 'power', volt: volt };
    return NO_CLASS;
  }

  function endSignalName(end) {
    if (!end || !end.valid) return '';
    if (end.pin) return String(end.pin.signal || '').trim();
    if (end.kind === 'terminal' && end.entity) return String(end.entity.signal || '').trim();
    return '';
  }

  /* Bir ucun elektriksel sınıfı: önce netClass (kesin), sonra sinyal adı. */
  function endClass(end) {
    if (!end || !end.valid) return NO_CLASS;
    const nc = end.pin ? trLower(end.pin.netClass) : '';
    if (nc) {
      const mapped = NET_CLASS_MAP[nc];
      if (mapped === 'other') return NO_CLASS;
      if (mapped === 'ground') return { cls: 'ground', volt: null };
      if (mapped === 'power') {
        const byName = classifySignalName(endSignalName(end));
        return { cls: 'power', volt: byName.cls === 'power' ? byName.volt : null };
      }
      /* netClass doğrudan gerilim yazılmış olabilir (ör. "+28V") */
      const byClass = classifySignalName(nc);
      if (byClass.cls) return byClass;
    }
    return classifySignalName(endSignalName(end));
  }

  function entityRefOf(end) {
    if (!end || !end.kind || !end.refId) return null;
    const e = { kind: end.kind, refId: end.refId };
    if (end.pin) e.pinId = end.pin.id;
    return e;
  }

  function endLabels(ends) {
    return ends.map((e) => e.label + (endSignalName(e) ? ' (' + endSignalName(e) + ')' : ''));
  }

  /* ---- Ağ kurulumu (birleşme-bulma / union-find) ---- */

  function netEndKey(link, end, isA) {
    /* Dallanma noktası elektriksel birleşme değildir: her kablo ucu ayrı kalır. */
    if (end.kind === 'node' && end.entity && end.entity.type === 'breakout') {
      return 'bp:' + (link.wire.id || 'w') + ':' + (isA ? 'A' : 'B') + ':' + end.refId;
    }
    return end.key;
  }

  function netsOf(ctx) {
    if (ctx._nets) return ctx._nets;

    const parent = new Map();
    const find = (k) => {
      if (!parent.has(k)) { parent.set(k, k); return k; }
      let r = k;
      while (parent.get(r) !== r) r = parent.get(r);
      while (parent.get(k) !== r) { const nx = parent.get(k); parent.set(k, r); k = nx; }
      return r;
    };
    const union = (x, y) => {
      const rx = find(x), ry = find(y);
      if (rx !== ry) parent.set(rx, ry);
    };

    /* Yalnızca iki ucu da çözülebilen kablolar ağ kurar; bozuk uçlar
     * `wire-dangling-end` kuralında ayrıca raporlanır. */
    const good = ctx.links.filter((l) => l.a.valid && l.b.valid);
    good.forEach((l) => { union(netEndKey(l, l.a, true), netEndKey(l, l.b, false)); });

    const byRoot = new Map();
    good.forEach((l) => {
      const root = find(netEndKey(l, l.a, true));
      let n = byRoot.get(root);
      if (!n) { n = { id: root, links: [], ends: [], seen: new Set() }; byRoot.set(root, n); }
      /* Ağ düğüm anahtarları kablonun üstünde de saklanır: ağı bir ÇİZGE olarak
       * yeniden kuran tüketiciler (core/cirris.js yol direnci hesabı) uç
       * anahtarlarını yeniden türetmek zorunda kalmasın. */
      l.netKeyA = netEndKey(l, l.a, true);
      l.netKeyB = netEndKey(l, l.b, false);
      n.links.push(l);
      [[l.a, true], [l.b, false]].forEach((pr) => {
        const k = netEndKey(l, pr[0], pr[1]);
        if (n.seen.has(k)) return;
        n.seen.add(k);
        pr[0].netKey = k;
        n.ends.push(pr[0]);
      });
    });

    const out = [];
    byRoot.forEach((n) => {
      n.powerEnds = [];
      n.groundEnds = [];
      n.volts = [];        // { v, src } — yalnızca besleme sınıfı uçlardan
      n.groundNodes = [];  // topraklama noktaları (node.type === 'ground')
      n.bondEnds = [];     // { end, tr } gövde / ekran / topraklama bağları
      n.ends.forEach((e) => {
        const c = endClass(e);
        if (c.cls === 'power') {
          n.powerEnds.push(e);
          if (c.volt !== null) n.volts.push({ v: c.volt, src: e.label });
        } else if (c.cls === 'ground') {
          n.groundEnds.push(e);
        }
        if (e.pin && e.pin.isShell) {
          /* tr alanı GERİYE DÖNÜK UYUM için duruyor (dışarıdan okuyan olabilir);
           * mesajda artık `key` kullanılır, böylece bağ türü de çevrilebilir. */
          n.bondEnds.push({ end: e, tr: 'konektör gövdesi (SH pini)', key: 'drc.bond.shell' });
        } else if (e.kind === 'node' && e.entity && e.entity.type === 'ground') {
          n.bondEnds.push({ end: e, tr: 'topraklama noktası', key: 'drc.bond.ground' });
          n.groundNodes.push(e);
        } else if (e.kind === 'node' && e.entity && e.entity.type === 'shieldTie') {
          n.bondEnds.push({ end: e, tr: 'ekran bağlantı noktası', key: 'drc.bond.shieldTie' });
        }
      });
      n.label = joinShort(n.links.map((l) => l.label), 4);
      delete n.seen;
      out.push(n);
    });

    ctx._nets = out;
    return out;
  }

  /* Ağdaki bir bulgunun işaret edeceği varlık: önce pinli bir uç seçilir. */
  function netTarget(ends) {
    const withPin = ends.find((e) => e.pin);
    return withPin || ends[0] || null;
  }

  RUNNERS['net-power-ground-short'] = function (ctx, add) {
    netsOf(ctx).forEach((net) => {
      if (!net.powerEnds.length || !net.groundEnds.length) return;
      const target = netTarget(net.powerEnds);
      add('net-power-ground-short',
        { key: 'drc.msg.net-power-ground-short', vars: {
          power: joinShort(endLabels(net.powerEnds), 4),
          ground: joinShort(endLabels(net.groundEnds), 4),
          n: net.links.length, net: net.label } },
        entityRefOf(target),
        target ? target.refDes : '',
        { key: 'drc.hint.net-power-ground-short' });
    });
  };

  RUNNERS['net-voltage-conflict'] = function (ctx, add) {
    netsOf(ctx).forEach((net) => {
      const seen = new Map();     // yuvarlanmış gerilim -> kaynak etiketi
      const put = (v, src) => {
        const n = Math.round(v * 10) / 10;
        if (!seen.has(n)) seen.set(n, src);
      };
      net.volts.forEach((x) => put(x.v, x.src));
      /* Kablo üzerinde elle girilmiş çalışma gerilimi de karşılaştırmaya girer. */
      net.links.forEach((l) => {
        const v = toNum(l.wire.voltageV);
        if (v === null || v <= 0) return;
        put(v, l.label);
      });
      if (seen.size < 2) return;
      const rows = [];
      seen.forEach((src, v) => rows.push({ v: v, src: src }));
      rows.sort((a, b) => b.v - a.v);
      const target = netTarget(net.powerEnds.length ? net.powerEnds : net.ends);
      add('net-voltage-conflict',
        { key: 'drc.msg.net-voltage-conflict', vars: {
          list: joinShort(rows.map((r) => r.v + ' V (' + r.src + ')'), 5) } },
        entityRefOf(target),
        target ? target.refDes : '',
        { key: 'drc.hint.net-voltage-conflict' });
    });
  };

  RUNNERS['wire-voltage-over-cable'] = function (ctx, add) {
    ctx.links.forEach((l) => {
      const v = toNum(l.wire.voltageV);
      if (v === null || v <= 0) return;
      if (!l.wire.cableId) return;
      const cab = ctx.cableById.get(l.wire.cableId);
      if (!cab) return;
      /* Yalıtım gerilimi önce kablo kaydından, yoksa katalog kaydından okunur;
       * bilinmiyorsa (null) karar verilmez ve bulgu üretilmez. */
      let rating = toNum(cab.voltageV);
      if (rating === null && cab.catalogId && typeof HCables !== 'undefined' && HCables.findById) {
        const entry = HCables.findById(cab.catalogId);
        if (entry) rating = toNum(entry.voltageV);
      }
      if (rating === null || rating <= 0 || v <= rating) return;
      add('wire-voltage-over-cable',
        { key: 'drc.msg.wire-voltage-over-cable', vars: { wire: l.label, v: v,
          cable: refDesOf(cab), rating: rating } },
        { kind: 'wire', refId: l.wire.id },
        l.label,
        { key: 'drc.hint.wire-voltage-over-cable' });
    });
  };

  /* Ekran / gövde bağı kabloları kesit karşılaştırmasına girmez: bunlar arıza
   * akımına değil EMI gereksinimine göre seçilir ve doğal olarak incedir. */
  function isBondWire(ctx, l) {
    if (isShielded(ctx, l.wire)) return true;
    return [l.a, l.b].some((e) => e.valid && (
      (e.pin && e.pin.isShell) ||
      (e.kind === 'node' && e.entity && e.entity.type === 'shieldTie')));
  }

  /* AWG farkı bu değere ulaşınca uyarı verilir. 6 kademe ≈ 4 kat kesit farkı
   * demektir (ör. AWG18 ile AWG24); ince kablo, kalın kablonun beslediği arıza
   * akımına karşı korumasız kalır. */
  const AWG_SPREAD_LIMIT = 6;

  RUNNERS['net-awg-mismatch'] = function (ctx, add) {
    netsOf(ctx).forEach((net) => {
      if (net.links.length < 2) return;
      const rows = [];
      net.links.forEach((l) => {
        if (isBondWire(ctx, l)) return;
        const awg = toNum(wireAwg(ctx, l.wire));
        if (awg === null) return;
        rows.push({ awg: awg, label: l.label, wireId: l.wire.id });
      });
      if (rows.length < 2) return;
      rows.sort((a, b) => a.awg - b.awg);
      const thick = rows[0], thin = rows[rows.length - 1];
      if (thin.awg - thick.awg < AWG_SPREAD_LIMIT) return;
      add('net-awg-mismatch',
        { key: 'drc.msg.net-awg-mismatch', vars: { thick: thick.awg, thickLabel: thick.label,
          thin: thin.awg, thinLabel: thin.label, diff: thin.awg - thick.awg } },
        { kind: 'wire', refId: thin.wireId },
        thin.label,
        { key: 'drc.hint.net-awg-mismatch' });
    });
  };

  RUNNERS['splice-current-imbalance'] = function (ctx, add) {
    ctx.nodes.forEach((n) => {
      if (!n || !n.id) return;
      if (n.type !== 'splice' && n.type !== 'junction') return;
      const entries = ctx.endsAtEntity.get(entKey('node', n.id)) || [];
      const seen = new Set();
      const rows = [];
      let missing = false;
      entries.forEach((e) => {
        const id = e.link.wire.id;
        if (id && seen.has(id)) return;
        if (id) seen.add(id);
        const cur = toNum(e.link.wire.currentA);
        if (cur === null || cur <= 0) { missing = true; return; }
        rows.push({ cur: cur, label: e.link.label });
      });
      /* Akımı girilmemiş tek bir kablo bile varsa denge kurulamaz: karar
       * verilmez ve bulgu üretilmez (uydurma veri yok). */
      if (missing || rows.length < 2) return;
      rows.sort((a, b) => b.cur - a.cur);
      const feed = rows[0];
      const rest = rows.slice(1).reduce((t, r) => t + r.cur, 0);
      const diff = Math.abs(feed.cur - rest);
      const tol = Math.max(0.1, feed.cur * 0.05);
      if (diff <= tol) return;
      add('splice-current-imbalance',
        { key: 'drc.msg.splice-current-imbalance', vars: { refDes: refDesOf(n),
          feed: feed.cur, feedLabel: feed.label,
          rest: Math.round(rest * 100) / 100, diff: Math.round(diff * 100) / 100 } },
        { kind: 'node', refId: n.id },
        refDesOf(n),
        { key: 'drc.hint.splice-current-imbalance' });
    });
  };

  RUNNERS['net-power-to-ground-point'] = function (ctx, add) {
    netsOf(ctx).forEach((net) => {
      if (!net.powerEnds.length || !net.bondEnds.length) return;
      const bond = net.bondEnds[0];
      add('net-power-to-ground-point',
        { key: 'drc.msg.net-power-to-ground-point', vars: {
          power: joinShort(endLabels(net.powerEnds), 3),
          point: bond.end.label,
          kind: bond.key ? { key: bond.key } : bond.tr } },
        entityRefOf(bond.end),
        bond.end.refDes,
        { key: 'drc.hint.net-power-to-ground-point' });
    });
  };

  RUNNERS['net-multiple-ground-points'] = function (ctx, add) {
    netsOf(ctx).forEach((net) => {
      if (net.groundNodes.length < 2) return;
      const target = net.groundNodes[0];
      add('net-multiple-ground-points',
        { key: 'drc.msg.net-multiple-ground-points', vars: { n: net.groundNodes.length,
          list: joinShort(net.groundNodes.map((e) => e.label), 5) } },
        entityRefOf(target),
        target.refDes,
        { key: 'drc.hint.net-multiple-ground-points' });
    });
  };

  /* ================= TEST EDİLEBİLİRLİK =================
   *
   * Soru: üretilen demet bir otomatik süreklilik test cihazına (Cirris vb.)
   * bağlandığında bu ağ GERÇEKTEN ölçülebilir mi? Cihaz ölçümü ancak iki
   * ERİŞİM NOKTASI arasında yapabilir; ağın kendi içindeki gömülü birleşmeleri
   * göremez.
   *
   * UÇ SINIFLARI (accessKind) — bu sınıflandırma modülün dışına da açılır
   * (HDrc.accessKind) ve core/cirris.js aynı tanımı kullanır:
   *   'connector' erişilebilir — konektör kavitesi; test adaptörü takılır.
   *   'terminal'  erişilebilir — serbest uç terminali; prob / kroko takılır.
   *   'ground'    erişilebilir ama ADAPTÖRLE DEĞİL: topraklama saplaması,
   *               test kablosu elle klipslenir (probe = 'manuel').
   *   'breakout'  DEVAM noktası. Erişim noktası DEĞİLDİR, gömülü ek de
   *               değildir: demet burada yalnızca mekanik olarak dallanır,
   *               hat karşı taraftaki kabloyla fiziksel olarak sürer.
   *               (Ağ kurulumunda dallanma noktası bilerek birleştirilmez;
   *               bkz. yukarıdaki NET KURULUMU notu.)
   *   'component' hat üstü eleman bacağı — demetin içinde kalır, prob değmez.
   *   'buried'    ek noktası (splice), birleşme noktası, ekran bağlantı
   *               noktası: demetin içinde kalan, kapatılmış birleşmeler.
   *
   * YANLIŞ ALARM ÖNLEMLERİ (bilinçli kararlar)
   *   - İçinde DEVAM noktası (breakout) bulunan ağ, erişim sayımından muaf
   *     tutulur: hat orada bitmiyor, sürüyor. Muafiyet olmasaydı bir dallanma
   *     noktasından geçen her hat "tek uçlu ağ" sanılırdı.
   *   - Karşı ucu bir ELEMAN bacağı olan ağ da erişim sayımından muaf tutulur;
   *     onun yerine 'net-behind-component' bilgi bulgusu verilir. Bu ağ
   *     ölçülebilir, ama düz süreklilik olarak değil (diyot / direnç / sigorta
   *     karakteristiği devrededir) ve cihazda ayrı bir eleman testi gerekir.
   */

  const ACCESS_KIND_TR = {
    connector: 'konektör kavitesi',
    terminal: 'serbest uç terminali',
    ground: 'topraklama saplaması',
    breakout: 'dallanma noktası (devam)',
    component: 'hat üstü eleman bacağı',
    buried: 'gömülü birleşme'
  };

  /* "J1-3 — konektör kavitesi" parçası, DİLDEN BAĞIMSIZ biçimde.
   *
   * Uç etiketi (e.label) kullanıcı verisidir ve olduğu gibi geçer; uç sınıfı
   * adı çevrilebilir bir anahtardır. İkisi gösterim anında birleşir. Bulguyu
   * üreten kural hangi dile gideceğini bilmediği için burada metin KURULMAZ. */
  function endWithKind(e) {
    return { key: 'drc.endWithKind', vars: { label: e.label, kind: { key: 'drc.access.' + accessKind(e) } } };
  }

  /* Uç sınıfı — yukarıdaki tabloya bakınız. Geçersiz uç 'invalid' döner. */
  function accessKind(end) {
    if (!end || !end.valid) return 'invalid';
    if (end.kind === 'connector') return 'connector';
    if (end.kind === 'terminal') return 'terminal';
    if (end.kind === 'component') return 'component';
    if (end.kind === 'node') {
      const t = end.entity && end.entity.type;
      if (t === 'breakout') return 'breakout';
      if (t === 'ground') return 'ground';
      return 'buried';               /* splice, junction, shieldTie */
    }
    return 'buried';
  }

  function isAccessPoint(end) {
    const k = accessKind(end);
    return k === 'connector' || k === 'terminal' || k === 'ground';
  }

  /* Ağın test edilebilirlik dökümü — hem kurallar hem HDrc.nets() kullanır. */
  function netAccess(net) {
    const acc = [], comp = [], buried = [], brk = [];
    (net.ends || []).forEach((e) => {
      const k = accessKind(e);
      if (k === 'connector' || k === 'terminal' || k === 'ground') acc.push(e);
      else if (k === 'component') comp.push(e);
      else if (k === 'breakout') brk.push(e);
      else if (k === 'buried') buried.push(e);
    });
    return { access: acc, component: comp, buried: buried, breakout: brk };
  }

  RUNNERS['net-no-access-point'] = function (ctx, add) {
    netsOf(ctx).forEach((net) => {
      const a = netAccess(net);
      if (a.access.length) return;
      if (a.breakout.length) return;      /* hat dallanma noktasında sürüyor */
      if (a.component.length) return;     /* ayrı bilgi bulgusu verilir */
      const target = net.ends[0] || null;
      /* Uç listesi ÇEVRİLEBİLİR PARÇA içerir (uç sınıfı adı), bu yüzden hazır
       * metin olarak değil, $join listesi olarak taşınır: her eleman gösterim
       * anında hedef dilde çözülür. joinShort ile aynı kısaltma biçimini
       * ('… (+N)') üretir, böylece Türkçe çıktı birebir aynı kalır. */
      add('net-no-access-point',
        { key: 'drc.msg.net-no-access-point', vars: {
          ends: { $join: net.ends.map(endWithKind), max: 4 },
          n: net.links.length, net: net.label } },
        entityRefOf(target),
        target ? target.refDes : '',
        { key: 'drc.hint.net-no-access-point' });
    });
  };

  RUNNERS['net-single-access-point'] = function (ctx, add) {
    netsOf(ctx).forEach((net) => {
      const a = netAccess(net);
      if (a.access.length !== 1) return;
      if (a.breakout.length) return;      /* hat dallanma noktasında sürüyor */
      if (a.component.length) return;     /* eleman arkası: ayrı bilgi bulgusu */
      const target = a.access[0];
      add('net-single-access-point',
        { key: 'drc.msg.net-single-access-point', vars: { point: target.label,
          buried: { $join: a.buried.map(endWithKind), max: 4 } } },
        entityRefOf(target),
        target.refDes,
        { key: 'drc.hint.net-single-access-point' });
    });
  };

  RUNNERS['net-behind-component'] = function (ctx, add) {
    netsOf(ctx).forEach((net) => {
      const a = netAccess(net);
      if (!a.component.length) return;
      if (a.access.length >= 2) return;   /* iki erişim noktası var: düz ölçüm mümkün */
      const target = a.access[0] || a.component[0];
      add('net-behind-component',
        { key: 'drc.msg.net-behind-component', vars: {
          list: joinShort(a.component.map((e) => e.label), 3),
          n: a.access.length, net: net.label } },
        entityRefOf(target),
        target ? target.refDes : '',
        { key: 'drc.hint.net-behind-component' });
    });
  };

  /* Ekran sonlandırılmış AMA sonlandırma ağı ölçülemiyor.
   *
   * ÇAKIŞMA KONTROLÜ: 'shield-not-terminated' kuralı ekranın HİÇ
   * sonlandırılmadığı kabloları raporlar. Bu kural onun tam TERSİ kümeye
   * bakar (sonlandırma VAR) — aynı kablo iki kuralda birden çıkamaz. */
  RUNNERS['shield-no-test-access'] = function (ctx, add) {
    const netByKey = new Map();
    netsOf(ctx).forEach((net) => {
      (net.ends || []).forEach((e) => { if (e.netKey) netByKey.set(e.netKey, net); });
    });
    const reported = new Set();
    ctx.links.forEach((l) => {
      if (!isShielded(ctx, l.wire)) return;
      const terms = [l.a, l.b].filter(isShieldTermination);
      if (!terms.length) return;                       /* 'shield-not-terminated' işi */
      const ok = terms.some((e) => {
        const net = e.netKey ? netByKey.get(e.netKey) : null;
        return net ? netAccess(net).access.length > 0 : false;
      });
      if (ok) return;
      if (reported.has(l.wire.id)) return;
      reported.add(l.wire.id);
      add('shield-no-test-access',
        { key: 'drc.msg.shield-no-test-access', vars: { wire: l.label,
          terms: joinShort(terms.map((e) => e.label), 2) } },
        { kind: 'wire', refId: l.wire.id },
        l.label,
        { key: 'drc.hint.shield-no-test-access' });
    });
  };

  /* Cirris nokta listesi "J1-5" gibi ADRESLERLE çalışır; adı olmayan bir
   * erişim noktası cihaz programına yazılamaz. */
  RUNNERS['test-point-unnamed'] = function (ctx, add) {
    const seen = new Set();
    netsOf(ctx).forEach((net) => {
      netAccess(net).access.forEach((e) => {
        const noRefDes = !(e.entity && e.entity.refDes && String(e.entity.refDes).trim());
        const noPinNum = e.kind === 'connector' &&
          !(e.pin && e.pin.num !== undefined && e.pin.num !== null && String(e.pin.num).trim());
        if (!noRefDes && !noPinNum) return;
        const k = e.netKey || (e.kind + ':' + e.refId);
        if (seen.has(k)) return;
        seen.add(k);
        add('test-point-unnamed',
          { key: 'drc.msg.test-point-unnamed', vars: {
            reason: { key: noRefDes ? 'drc.tp.noRefDes' : 'drc.tp.noPinNum' },
            point: e.label } },
          entityRefOf(e),
          e.refDes,
          { key: 'drc.hint.test-point-unnamed' });
      });
    });
  };

  /* ---------------- KONEKTÖR ---------------- */

  RUNNERS['cavity-overflow'] = function (ctx, add) {
    ctx.connectors.forEach((c) => {
      if (!c || !c.id) return;
      const cavities = signalPinsOf(c).length;
      const entries = ctx.endsAtEntity.get(entKey('connector', c.id)) || [];
      const used = entries.filter((e) => e.end.pin && !e.end.pin.isShell).length;
      if (used <= cavities) return;
      add('cavity-overflow',
        { key: 'drc.msg.cavity-overflow', vars: { refDes: refDesOf(c), cavities: cavities, used: used } },
        { kind: 'connector', refId: c.id },
        refDesOf(c),
        { key: 'drc.hint.cavity-overflow' });
    });
  };

  RUNNERS['sealing-plug-missing'] = function (ctx, add) {
    ctx.connectors.forEach((c) => {
      if (!c || !c.id) return;
      const sig = signalPinsOf(c);
      const free = sig.filter((p) => !(ctx.endsAtPin.get(pinKeyOf('connector', c.id, p.id)) || []).length);
      if (!free.length) return;
      const acc = c.accessories || {};
      const plug = acc.sealingPlug || {};
      const qty = toNum(plug.qty);
      if (qty !== null && qty >= free.length) return;
      add('sealing-plug-missing',
        { key: 'drc.msg.sealing-plug-missing', vars: { refDes: refDesOf(c), free: free.length,
          qty: (qty === null ? { key: 'drc.val.notEntered' } : qty) } },
        { kind: 'connector', refId: c.id },
        refDesOf(c),
        { key: 'drc.hint.sealing-plug-missing', vars: { free: free.length } });
    });
  };

  RUNNERS['pin-label-duplicate'] = function (ctx, add) {
    const scan = (kind, arr) => {
      arr.forEach((o) => {
        if (!o || !o.id) return;
        const seen = new Map();
        pinsOf(o).forEach((p) => {
          const n = String(p.num == null ? '' : p.num).trim();
          if (!n) return;
          pushMap(seen, n.toLocaleUpperCase('tr'), p);
        });
        seen.forEach((pins, label) => {
          if (pins.length < 2) return;
          add('pin-label-duplicate',
            { key: 'drc.msg.pin-label-duplicate', vars: { refDes: refDesOf(o),
              label: pinNum(pins[0]), n: pins.length } },
            { kind: kind, refId: o.id, pinId: pins[1].id },
            refDesOf(o),
            { key: 'drc.hint.pin-label-duplicate' });
        });
      });
    };
    scan('connector', ctx.connectors);
    scan('component', ctx.components);
  };

  RUNNERS['refdes-duplicate'] = function (ctx, add) {
    const seen = new Map();
    const collect = (kind, arr) => arr.forEach((o) => {
      if (!o || !o.id) return;
      const rd = String(o.refDes == null ? '' : o.refDes).trim();
      if (!rd) return;
      pushMap(seen, rd.toLocaleUpperCase('tr'), { kind: kind, obj: o });
    });
    collect('connector', ctx.connectors);
    collect('terminal', ctx.terminals);
    collect('node', ctx.nodes);
    collect('component', ctx.components);
    collect('cable', ctx.cables);

    seen.forEach((items) => {
      if (items.length < 2) return;
      /* Varlık türü adları çevrilebilir; liste $join ile taşınır. */
      const kinds = items.map((i) => ({ key: 'drc.kind.' + i.kind }));
      add('refdes-duplicate',
        { key: 'drc.msg.refdes-duplicate', vars: { refDes: refDesOf(items[0].obj),
          n: items.length, kinds: { $join: kinds, max: 5 } } },
        { kind: items[1].kind, refId: items[1].obj.id },
        refDesOf(items[0].obj),
        { key: 'drc.hint.refdes-duplicate' });
    });
  };

  RUNNERS['backshell-missing'] = function (ctx, add) {
    /* Ekranlı kablo bağlanan veya metal/topraklanabilir gövdeli konektörlerde
     * ekran sonlandırması backshell üzerinden yapılır. */
    const shieldedAt = new Set();
    ctx.links.forEach((l) => {
      if (!isShielded(ctx, l.wire)) return;
      [l.a, l.b].forEach((e) => { if (e.valid && e.kind === 'connector') shieldedAt.add(e.refId); });
    });
    ctx.connectors.forEach((c) => {
      if (!c || !c.id) return;
      const acc = c.accessories || {};
      const bs = acc.backshell || {};
      if (bs.type && bs.type !== 'none') return;
      const shell = c.shell || {};
      const sealedHousing = !!(acc.grommet && acc.grommet.present);
      const needs = shieldedAt.has(c.id) || (shell.present && shell.groundable) || sealedHousing;
      if (!needs) return;
      add('backshell-missing',
        { key: 'drc.msg.backshell-missing', vars: { refDes: refDesOf(c) } },
        { kind: 'connector', refId: c.id },
        refDesOf(c),
        { key: 'drc.hint.backshell-missing' });
    });
  };

  /* ---------------- KÜTÜPHANE / PARÇA TANIMI ----------------
   *
   * KAPSAM — neden bu varlıklar, neden ötekiler değil
   *
   * Ölçüt tek cümledir: "malzeme listesinde ADETLE sipariş edilen, KENDİ parça
   * numarasını taşıyan bir kalem mi?" (bkz. core/derive.js syncBom).
   *
   *   KAPSAMDA
   *     konektör            kendi P/N'i + kütüphane bağı (libraryId)
   *     konektör aksesuarı  buşon, backshell, toz kapağı, kilit halkası, panel
   *                         somunu, grommet, kavite tıpası. Her biri BOM'da
   *                         AYRI bir sipariş satırıdır; numarasız satır
   *                         tedariğe boş gider.
   *     terminal            ayrı kalem
   *     ek / birleşme noktası (splice, junction)  ayrı kalem
   *     hat üstü eleman     diyot, direnç, sigorta — ayrı kalem
   *
   *   KAPSAM DIŞI (bilinçli kararlar)
   *     kontak (crimp)      `contact-pn-missing` kuralının işidir. Aynı eksiği
   *                         ikinci bir kuralla tekrar raporlamak, kullanıcıya
   *                         iki kez iş çıkarır ve sayıları şişirir.
   *     kablo ve kılıf      Adetle değil METREYLE alınır; BOM satırı kimliğini
   *                         tip + AWG + renkten kurar. Tel başına bulgu üretmek
   *                         161 telli bir projede denetimi boğardı. Bu satırlar
   *                         malzeme listesinde yine de işaretlenir (ui/bom.js):
   *                         ekran SATIR düzeyinde, denetim VARLIK düzeyinde
   *                         konuşur — fark bilinçlidir.
   *     dallanma / topraklama / ekran bağlantı noktası
   *                         Sipariş kalemi değildir, BOM satırı üretmezler.
   *     etiket aksesuarı    derive.js bunun için BOM satırı üretmiyor; olmayan
   *                         satırın eksik numarası aranmaz.
   *
   * Kütüphane bağı YALNIZCA konektörde aranır: core/schema.js'te libraryId
   * alanını taşıyan tek varlık odur. Terminale "kütüphaneye ekle" demek,
   * şemada bulunmayan bir alanı istemek olurdu.
   */

  /* Etkin (gerçekten sipariş edilen) konektör aksesuarları. `active` ölçütü
   * derive.js'in BOM satırı üretme ölçütüyle AYNIDIR; biri değişirse öteki de
   * değişmelidir, yoksa denetim var olmayan bir satırın numarasını arar. */
  const ACCESSORY_DEFS = [
    { key: 'boot', tr: 'Buşon', active: (a) => !!(a && a.type && a.type !== 'none') },
    { key: 'backshell', tr: 'Backshell', active: (a) => !!(a && a.type && a.type !== 'none') },
    { key: 'dustCover', tr: 'Toz kapağı', active: (a) => !!(a && a.present) },
    { key: 'lockRing', tr: 'Kilit halkası', active: (a) => !!(a && a.present) },
    { key: 'jamNut', tr: 'Panel somunu', active: (a) => !!(a && a.present) },
    { key: 'grommet', tr: 'Grommet', active: (a) => !!(a && a.present) },
    { key: 'sealingPlug', tr: 'Kavite tıpası', active: (a) => (toNum(a && a.qty) || 0) > 0 }
  ];

  function hasText(v) { return String(v == null ? '' : v).trim() !== ''; }

  RUNNERS['library-link-missing'] = function (ctx, add) {
    ctx.connectors.forEach((c) => {
      if (!c || !c.id) return;
      if (hasText(c.libraryId)) return;
      /* Elle girilmiş P/N ayrı bir durumdur ve mesajda AÇIKÇA söylenir:
       * kullanıcı numarayı yazmışsa "hiçbir şey girmedin" demek yanlış olur,
       * eksik olan doğrulanabilirliktir. */
      const pn = String((c.partNumber == null ? '' : c.partNumber)).trim();
      add('library-link-missing',
        pn
          ? { key: 'drc.msg.library-link-missing.withPn', vars: { refDes: refDesOf(c), pn: pn } }
          : { key: 'drc.msg.library-link-missing.noPn', vars: { refDes: refDesOf(c) } },
        { kind: 'connector', refId: c.id },
        refDesOf(c),
        { key: 'drc.hint.library-link-missing' });
    });
  };

  RUNNERS['part-number-missing'] = function (ctx, add) {
    /* --- 1. Konektörün kendi numarası --- */
    ctx.connectors.forEach((c) => {
      if (!c || !c.id) return;
      if (hasText(c.partNumber)) return;
      add('part-number-missing',
        { key: 'drc.msg.part-number-missing.connector', vars: { refDes: refDesOf(c) } },
        { kind: 'connector', refId: c.id },
        refDesOf(c),
        { key: 'drc.hint.part-number-missing.connector' });
    });

    /* --- 2. Aksesuarlar: konektör başına TEK bulgu ---
     * Yedi aksesuarın her biri ayrı bulgu olsaydı tek konektör listeyi yedi
     * satırla doldururdu. Eksiklerin hepsi zaten aynı kayıtta, aynı ekranda
     * kapatılır; tek satırda saymak hem kısa hem yeterlidir. */
    ctx.connectors.forEach((c) => {
      if (!c || !c.id) return;
      const acc = (c.accessories && typeof c.accessories === 'object') ? c.accessories : {};
      const miss = ACCESSORY_DEFS.filter((d) => {
        const a = acc[d.key];
        return d.active(a) && !hasText(a && a.partNumber);
      });
      if (!miss.length) return;
      add('part-number-missing',
        { key: 'drc.msg.part-number-missing.accessories', vars: { refDes: refDesOf(c),
          n: miss.length, list: miss.map((d) => ({ key: 'drc.acc.' + d.key })) } },
        { kind: 'connector', refId: c.id },
        refDesOf(c),
        { key: 'drc.hint.part-number-missing.accessories' });
    });

    /* --- 3. Terminal / ek noktası / hat üstü eleman --- */
    const scan = (kind, arr, want, what) => arr.forEach((o) => {
      if (!o || !o.id) return;
      if (want && !want(o)) return;
      if (hasText(o.partNumber)) return;
      add('part-number-missing',
        { key: 'drc.msg.part-number-missing.entity', vars: { refDes: refDesOf(o),
          what: { key: what } } },
        { kind: kind, refId: o.id },
        refDesOf(o),
        { key: 'drc.hint.part-number-missing.entity' });
    });
    /* `what` artık metin değil ANAHTAR: "terminalin" tamlaması İngilizcede
     * başka yere düşer, bu yüzden parça da çevrilebilir olmalıdır. */
    scan('terminal', ctx.terminals, null, 'drc.what.terminal');
    /* Yalnızca BOM satırı üreten düğümler: dallanma / topraklama / ekran
     * bağlantı noktası sipariş kalemi değildir. */
    scan('node', ctx.nodes, (n) => n.type === 'splice' || n.type === 'junction', 'drc.what.node');
    scan('component', ctx.components, null, 'drc.what.component');
  };

  /* ---------------- TOPOLOJİ ---------------- */

  RUNNERS['entity-unconnected'] = function (ctx, add) {
    /* Tek başına duran (hiçbir kablosu olmayan) varlıklar YALNIZCA burada
     * raporlanır; harness-split kuralı onları saymaz. İki kuralın kapsamı
     * bilerek ayrıktır, aynı varlık iki kez bulgu üretmez. */
    const scan = (kind, arr) => arr.forEach((o) => {
      if (!o || !o.id) return;
      if (entityConnectionCount(ctx, kind, o.id) > 0) return;
      add('entity-unconnected',
        { key: 'drc.msg.entity-unconnected', vars: { kind: { key: 'drc.kind.' + kind },
          refDes: refDesOf(o) } },
        { kind: kind, refId: o.id },
        refDesOf(o),
        { key: 'drc.hint.entity-unconnected' });
    });
    scan('connector', ctx.connectors);
    scan('terminal', ctx.terminals);
    scan('node', ctx.nodes);
    scan('component', ctx.components);
  };

  /* ---- Demet grupları (birleşme-bulma / union-find) ----
   *
   * Kablolar üzerinden birbirine ulaşabilen varlıklar tek bir gruptur.
   * Proje kuralı: TÜM kablaj tek bir demet oluşturmalıdır, yani grup sayısı
   * en fazla 1 olmalıdır.
   *
   * KAPSAM: yalnızca EN AZ BİR kabloya bağlı varlıklar gruplanır. Hiçbir
   * kabloya bağlı olmayan tekil varlıklar bilerek dışarıda bırakılır; onlar
   * zaten `entity-unconnected` kuralında ayrı ayrı raporlanır. Böylece iki
   * kural birbirini tekrar etmez: "hiç bağlı değil" ayrı bir sorundur,
   * "kendi içinde bağlı ama ana demetten kopuk" ayrı bir sorundur.
   *
   * Dönen dizi büyükten küçüğe sıralıdır; ilk eleman ana (en büyük) demettir.
   *   [{ keys, entities:[{kind,refId,refDes}], refDesList, size, main, label }]
   */
  function harnessGroupsFromCtx(ctx) {
    const parent = new Map();
    const addNode = (k) => { if (!parent.has(k)) parent.set(k, k); };
    const find = (k) => {
      let r = k;
      while (parent.get(r) !== r) r = parent.get(r);
      while (parent.get(k) !== r) { const nx = parent.get(k); parent.set(k, r); k = nx; }
      return r;
    };
    const union = (x, y) => {
      addNode(x); addNode(y);
      const rx = find(x), ry = find(y);
      if (rx !== ry) parent.set(rx, ry);
    };

    ctx.links.forEach((l) => {
      const va = l.a.valid, vb = l.b.valid;
      if (va && vb) union(l.a.entityKey, l.b.entityKey);
      else if (va) addNode(l.a.entityKey);
      else if (vb) addNode(l.b.entityKey);
    });

    const buckets = new Map();
    parent.forEach((_, k) => { pushMap(buckets, find(k), k); });

    const out = [];
    buckets.forEach((keys) => {
      const entities = keys.map((k) => {
        const rec = ctx.entityByKey.get(k);
        return {
          kind: rec ? rec.kind : String(k).split(':')[0],
          refId: rec ? rec.obj.id : String(k).split(':').slice(1).join(':'),
          refDes: rec ? refDesOf(rec.obj) : String(k)
        };
      });
      /* Ref Des'e göre sırala: mesajlar çalıştırmadan çalıştırmaya değişmesin. */
      entities.sort((x, y) => (x.refDes < y.refDes ? -1 : (x.refDes > y.refDes ? 1 : 0)));
      const refDesList = entities.map((e) => e.refDes);
      out.push({
        keys: keys.slice(),
        entities: entities,
        refDesList: refDesList,
        size: entities.length,
        main: false,
        label: entities.length + ' varlık (' + joinShort(refDesList, 6) + ')'
      });
    });

    out.sort((a, b) => (b.size - a.size) || (a.refDesList[0] < b.refDesList[0] ? -1 : 1));
    if (out.length) out[0].main = true;
    return out;
  }

  /* Dışarıya açık sürüm: durumdan doğrudan demet gruplarını hesaplar. */
  function harnessGroups(state) {
    return harnessGroupsFromCtx(buildContext(state, {}));
  }

  RUNNERS['harness-split'] = function (ctx, add) {
    const groups = harnessGroupsFromCtx(ctx);
    /* 0 grup = boş / hiç kablosu olmayan proje, 1 grup = tek parça: kural yok.
     * Yeni proje açan kullanıcı bu yüzden hata görmez. */
    if (groups.length < 2) return;

    const main = groups[0];
    /* Her kopuk (ana demet dışındaki) grup için ayrı bulgu üretilir; böylece
     * bulgu o gruptaki bir varlığa işaret eder ve "Şemada göster" çalışır. */
    groups.slice(1).forEach((g) => {
      const target = g.entities[0] || null;
      add('harness-split',
        { key: 'drc.msg.harness-split', vars: { groups: groups.length, size: g.size,
          list: joinShort(g.refDesList, 6), mainSize: main.size,
          mainList: joinShort(main.refDesList, 6) } },
        target ? { kind: target.kind, refId: target.refId } : null,
        target ? target.refDes : '',
        { key: 'drc.hint.harness-split' });
    });
  };

  RUNNERS['splice-underused'] = function (ctx, add) {
    ctx.nodes.forEach((n) => {
      if (!n || !n.id) return;
      if (n.type !== 'splice' && n.type !== 'junction') return;
      const cnt = entityConnectionCount(ctx, 'node', n.id);
      if (cnt >= 2) return;
      add('splice-underused',
        { key: 'drc.msg.splice-underused', vars: { refDes: refDesOf(n), n: cnt } },
        { kind: 'node', refId: n.id },
        refDesOf(n),
        { key: 'drc.hint.splice-underused' });
    });
  };

  /* ---------------- UZUNLUK ---------------- */

  RUNNERS['length-missing'] = function (ctx, add) {
    ctx.links.forEach((l) => {
      const len = toNum(l.wire.lengthMm);
      if (len !== null && len > 0) return;
      add('length-missing',
        { key: 'drc.msg.length-missing', vars: { wire: l.label,
          len: (len === null ? { key: 'drc.val.undefined' } : { key: 'drc.val.mm', vars: { n: len } }) } },
        { kind: 'wire', refId: l.wire.id },
        l.label,
        { key: 'drc.hint.length-missing' });
    });
  };

  RUNNERS['length-inconsistent'] = function (ctx, add) {
    /* Aynı iki varlık arasındaki kablolar fiziksel olarak aynı yolu izler;
     * uzunlukları da eşit olmalıdır. */
    const groups = new Map();
    ctx.links.forEach((l) => {
      if (!l.a.valid || !l.b.valid) return;
      if (l.a.entityKey === l.b.entityKey) return;
      const len = toNum(l.wire.lengthMm);
      if (len === null || len <= 0) return;             // ayrı kural: length-missing
      pushMap(groups, [l.a.entityKey, l.b.entityKey].sort().join('||'), { link: l, len: len });
    });
    groups.forEach((items) => {
      if (items.length < 2) return;
      const lens = [];
      items.forEach((i) => { if (lens.indexOf(i.len) < 0) lens.push(i.len); });
      if (lens.length < 2) return;
      lens.sort((x, y) => x - y);
      const l = items[0].link;
      add('length-inconsistent',
        { key: 'drc.msg.length-inconsistent', vars: { a: l.a.refDes, b: l.b.refDes,
          n: items.length, lens: lens.join(' / ') } },
        { kind: 'wire', refId: l.wire.id },
        l.a.refDes + '↔' + l.b.refDes,
        { key: 'drc.hint.length-inconsistent', vars: { max: lens[lens.length - 1] } });
    });
  };

  /* ================= Denetim girişi ================= */

  /* Bir mesaj tanımı (string ya da { key, vars }) → hazır metin.
   * String geçilirse olduğu gibi döner: eski çağrı biçimi kırılmaz. */
  function renderMsg(m, lang) {
    if (m == null) return '';
    if (typeof m === 'string') return m;
    if (typeof m.key === 'string') return TX(m.key, lang, m.vars);
    return String(m);
  }

  /* Bulgu üretici.
   *
   * message / hint parametreleri artık { key, vars } TAŞIYABİLİR. Bulgu her
   * iki biçimi de saklar:
   *   f.message / f.hint  → HAZIR METİN (lang dilinde) — eski tüketiciler için
   *   f.msg / f.hintMsg   → { key, vars } — dilden bağımsız kaynak; başka bir
   *                         dilde yeniden kurmak isteyen buradan kurar
   * Çağrı yeri düz metin verdiyse f.msg null olur (dönüştürülmemiş kalıntı
   * olduğu buradan anlaşılır — sessizce "çevrildi" görünmez). */
  function makeAdder(findings, lang) {
    return function (ruleId, message, entity, refDes, hint) {
      const r = RULE_BY_ID[ruleId];
      findings.push({
        ruleId: ruleId,
        severity: r ? r.severity : 'info',
        category: r ? r.category : '',
        message: renderMsg(message, lang),
        msg: (message && typeof message === 'object' && message.key) ? message : null,
        entity: entity || null,
        refDes: refDes || '',
        hint: renderMsg(hint, lang),
        hintMsg: (hint && typeof hint === 'object' && hint.key) ? hint : null
      });
    };
  }

  /* Bir bulgunun metinlerini BAŞKA bir dilde kur.
   *
   * Anahtar taşımayan (henüz dönüştürülmemiş ya da dışarıdan gelen) bulgu için
   * mevcut metin AYNEN döner: yanlış dilde bir cümle, boş bir cümleden iyidir. */
  function findingText(f, lang) {
    if (!f) return { message: '', hint: '' };
    return {
      message: f.msg ? TX(f.msg.key, lang, f.msg.vars) : (f.message || ''),
      hint: f.hintMsg ? TX(f.hintMsg.key, lang, f.hintMsg.vars) : (f.hint || '')
    };
  }

  /* Bulgu listesinin KOPYASINI istenen dilde döner. Özgün liste değişmez:
   * aynı denetim sonucu hem Türkçe ekranda hem İngilizce belgede kullanılabilsin
   * diye — tek listeyi yerinde çevirmek ikisinden birini bozardı. */
  function localize(findings, lang) {
    return (findings || []).map((f) => {
      const t = findingText(f, lang);
      return Object.assign({}, f, { message: t.message, hint: t.hint });
    });
  }

  function sortFindings(findings) {
    findings.sort((a, b) => {
      const sa = SEVERITY_ORDER[a.severity], sb = SEVERITY_ORDER[b.severity];
      if (sa !== sb) return sa - sb;
      const ca = CATEGORY_ORDER[a.category], cb = CATEGORY_ORDER[b.category];
      if (ca !== cb) return (ca == null ? 99 : ca) - (cb == null ? 99 : cb);
      if (a.ruleId !== b.ruleId) return a.ruleId < b.ruleId ? -1 : 1;
      if (a.refDes !== b.refDes) return a.refDes < b.refDes ? -1 : 1;
      return 0;
    });
    return findings;
  }

  /* opts:
   *   only / rules : yalnızca bu kural kimlikleri çalıştırılır
   *   skip         : bu kural kimlikleri atlanır
   *   bundled      : akım denetimi demet içi (bundled) değerlere göre yapılır
   *   lang         : f.message / f.hint alanlarının HAZIR METİN dili.
   *                  VARSAYILAN 'tr' — bugünkü davranış birebir korunur ve
   *                  mevcut çağıranların hiçbiri değişmek zorunda kalmaz.
   *                  Dil bir denetim SONUCUNU değiştirmez; yalnızca sunumu.
   */
  function check(state, opts) {
    opts = opts || {};
    const lang = (opts.lang === 'en') ? 'en' : 'tr';
    const ctx = buildContext(state, opts);
    const findings = [];
    const add = makeAdder(findings, lang);
    const only = toSet(opts.only || opts.rules);
    const skip = toSet(opts.skip);

    RULES.forEach((r) => {
      if (only && !only.has(r.id)) return;
      if (skip && skip.has(r.id)) return;
      const fn = RUNNERS[r.id];
      if (!fn) return;
      try {
        fn(ctx, add);
      } catch (e) {
        /* Bir kuralın hatası tüm denetimi durdurmamalı. Bu bulgu da anahtar
         * taşır: kural adı iç içe çözülür, hata metni değişkendir (çevrilmez —
         * altyapının ürettiği ham metindir). */
        const failMsg = {
          key: 'drc.ruleFailed',
          vars: { rule: { key: 'drc.rule.' + r.id }, err: (e && e.message) || String(e) }
        };
        const failHint = { key: 'drc.ruleFailed.hint' };
        findings.push({
          ruleId: r.id, severity: 'warning', category: r.category,
          message: renderMsg(failMsg, lang), msg: failMsg,
          entity: null, refDes: '',
          hint: renderMsg(failHint, lang), hintMsg: failHint
        });
      }
    });

    sortFindings(findings);
    const summary = { error: 0, warning: 0, info: 0, total: findings.length };
    findings.forEach((f) => { if (summary[f.severity] != null) summary[f.severity]++; });
    return { findings: findings, summary: summary };
  }

  function checkRule(state, ruleId, opts) {
    return check(state, Object.assign({}, opts || {}, { only: [ruleId] })).findings;
  }

  function ruleById(id) { return RULE_BY_ID[id] || null; }

  /* lang isteğe bağlı: verilmezse Türkçe. Eski tek parametreli çağrılar
   * (ui/drc.js, ui/cirris.js) aynen çalışır. */
  function categoryLabel(id, lang) {
    const c = CATEGORIES.find((x) => x.id === id);
    if (!c) return id || '';
    return TX('drc.cat.' + id, lang || 'tr');
  }

  /* Elektriksel ağların listesi — DIŞARIYA AÇILIR (core/cirris.js kullanır).
   *
   * Dönen ağ nesneleri proje durumuna CANLI referans tutar (end.entity,
   * link.wire); yalnızca OKUMAK içindir, değiştirilmemelidir. Ağ kurulumunun
   * kuralları için yukarıdaki "NET KURULUMU" notuna bakınız — özellikle
   * dallanma noktasının birleştirilmediğine dikkat edin.
   *
   * Her uçta `netKey`, her kabloda `netKeyA` / `netKeyB` alanı bulunur; ağı
   * çizge olarak yeniden kurmak için bunlar yeterlidir. */
  function nets(state, opts) {
    return netsOf(buildContext(state, opts || {}));
  }

  /* ================= Etiket sözlüğünün tamamlanması =================
   *
   * Kural adları, kategori adları, aksesuar adları, uç sınıfları ve varlık
   * türleri BU DOSYADA (ya da HSchema'da) ZATEN Türkçe olarak tanımlı. Aynı
   * metni sözlüğe ikinci kez YAZMAK yerine, sözlüğün Türkçe tarafı bu
   * tanımlardan ÜRETİLİR; yalnızca İngilizce karşılıklar elle yazılır.
   *
   * NEDEN: aynı metnin iki kopyası kaçınılmaz olarak ayrışır — kural adı
   * değişir, sözlükteki eski ad ekranda kalır ve kimse fark etmez. Tek kaynak
   * RULES/CATEGORIES dizileridir; sözlük onların bir görünümüdür.
   *
   * Anahtar kümesi denetimi (tests/i18n-test.js) yine çalışır: bir kurala
   * İngilizce ad yazılmayı unutulursa 'en' tarafında o anahtar EKSİK kalır ve
   * test bunu yakalar. */
  const RULE_EN = {
    'pin-multi-wire': 'More than one wire connected to the same pin',
    'pin-unused': 'Unconnected pin / empty cavity',
    'wire-dangling-end': 'Wire end points to an invalid entity or pin',
    'wire-duplicate': 'Duplicate wire between the same two points',
    'wire-self-loop': 'Both ends of a wire on the same point',
    'net-power-ground-short': 'Power and ground on the same electrical net — short circuit',
    'contact-awg-mismatch': 'Contact size incompatible with the wire AWG',
    'contact-size-missing': 'Contact size not defined on a loaded pin',
    'contact-pn-missing': 'Contact part number is empty',
    'cavity-contact-size-mismatch': 'Contact size does not match the size the cavity accepts',
    'cavity-size-capacity': 'More contacts of one size than the insert has cavities',
    'current-over-awg': 'Wire current exceeds the AWG carrying capacity',
    'current-over-contact': 'Wire current exceeds the current limit of the contact size',
    'net-voltage-conflict': 'Different voltage levels on the same electrical net',
    'wire-voltage-over-cable': 'Wire voltage exceeds the cable insulation rating',
    'net-awg-mismatch': 'Widely different conductor gauges on the same electrical net',
    'splice-current-imbalance': 'Current in and out of a splice does not balance',
    'shield-not-terminated': 'Shield of a shielded wire is not terminated at any end',
    'shell-pin-no-shell': 'Connection to the shell (SH) pin of a connector without a shell',
    'net-power-to-ground-point': 'Supply line bonded to a shell, a shield or a ground stud',
    'net-multiple-ground-points': 'One electrical net bonded to several ground studs (ground loop)',
    'cavity-overflow': 'More connections than cavities on a connector',
    'sealing-plug-missing': 'Sealing plug quantity missing or not defined for the empty cavities',
    'pin-label-duplicate': 'Duplicate pin label on the same connector',
    'refdes-duplicate': 'The same Ref Des used on more than one entity',
    'backshell-missing': 'Backshell not defined on a shielded / sealed connector',
    'library-link-missing': 'Connector not linked to a library record — part unidentified',
    'part-number-missing': 'Part number of an order item is not entered',
    'entity-unconnected': 'Entity not connected to any wire',
    'harness-split': 'Project is not a single harness — disconnected bundles exist',
    'splice-underused': 'Fewer than two connections at a splice',
    'length-missing': 'Wire with zero or undeclared length',
    'length-inconsistent': 'Wires between the same two points have different lengths',
    'net-no-access-point': 'No end of the net is accessible — cannot be tested',
    'net-single-access-point': 'The net has a single access point — continuity cannot be measured',
    'net-behind-component': 'The far end of the net sits behind an in-line component',
    'shield-no-test-access': 'Shield is terminated but its termination net has no access point',
    'test-point-unnamed': 'Access point has no Ref Des or pin number — cannot be addressed in the test list'
  };

  const CATEGORY_EN = {
    electrical: 'Electrical',
    contact: 'Contact / Crimp',
    current: 'Current / Voltage',
    shield: 'Shield / Grounding',
    connector: 'Connector',
    library: 'Library / Part Definition',
    topology: 'Topology',
    length: 'Length',
    testability: 'Testability'
  };

  const ACCESS_KIND_EN = {
    connector: 'connector cavity',
    terminal: 'free-end terminal',
    ground: 'ground stud',
    breakout: 'breakout point (continues)',
    component: 'in-line component leg',
    buried: 'buried junction'
  };

  const ACCESSORY_EN = {
    boot: 'Boot',
    backshell: 'Backshell',
    dustCover: 'Dust cover',
    lockRing: 'Lock ring',
    jamNut: 'Jam nut',
    grommet: 'Grommet',
    sealingPlug: 'Cavity plug'
  };

  RULES.forEach((r) => {
    TEXT.tr['drc.rule.' + r.id] = r.tr;
    if (RULE_EN[r.id]) TEXT.en['drc.rule.' + r.id] = RULE_EN[r.id];
  });
  CATEGORIES.forEach((c) => {
    TEXT.tr['drc.cat.' + c.id] = c.tr;
    if (CATEGORY_EN[c.id]) TEXT.en['drc.cat.' + c.id] = CATEGORY_EN[c.id];
  });
  Object.keys(ACCESS_KIND_TR).forEach((k) => {
    TEXT.tr['drc.access.' + k] = ACCESS_KIND_TR[k];
    if (ACCESS_KIND_EN[k]) TEXT.en['drc.access.' + k] = ACCESS_KIND_EN[k];
  });
  /* accessKind() geçersiz uç için 'invalid' döndürebilir; ACCESS_KIND_TR'de
   * karşılığı YOKTUR (o tablo yalnızca geçerli uçları sınıflar) ve eskiden
   * mesaja "undefined" olarak basılırdı. Anahtarı burada tanımlıyoruz —
   * kullanıcıya "undefined" göstermek çeviri kusurundan beterdir. */
  TEXT.tr['drc.access.invalid'] = 'geçersiz uç';
  TEXT.en['drc.access.invalid'] = 'invalid end';
  ACCESSORY_DEFS.forEach((d) => {
    TEXT.tr['drc.acc.' + d.key] = d.tr;
    if (ACCESSORY_EN[d.key]) TEXT.en['drc.acc.' + d.key] = ACCESSORY_EN[d.key];
  });
  /* Varlık türü adları HSchema'da; iki dili de oradan alırız (bkz.
   * HSchema.KIND_LABELS / KIND_LABELS_EN). HSchema yüklü değilse bu anahtarlar
   * hiç oluşmaz ve iki dilde de eksik olur — parite bozulmaz. */
  if (typeof HSchema !== 'undefined' && HSchema.KIND_LABELS) {
    Object.keys(HSchema.KIND_LABELS).forEach((k) => {
      TEXT.tr['drc.kind.' + k] = HSchema.KIND_LABELS[k];
      TEXT.en['drc.kind.' + k] = (HSchema.KIND_LABELS_EN && HSchema.KIND_LABELS_EN[k]) || HSchema.KIND_LABELS[k];
    });
  }

  /* Sözlük ancak ÜRETİLEN anahtarlar da eklendikten SONRA kaydedilir; yükleme
   * anında kaydetmenin gerekçesi için bkz. pdf-template.js ensureRegistered. */
  ensureRegistered();

  /* Kural / kategori adı, belirtilen dilde. lang verilmezse Türkçe —
   * categoryLabel'ın ESKİ imzası (tek parametre) böylece korunur; ui/drc.js ve
   * ui/cirris.js değişmeden çalışmayı sürdürür. */
  function ruleLabel(id, lang) {
    const r = RULE_BY_ID[id];
    if (!r) return id || '';
    return TX('drc.rule.' + id, lang || 'tr');
  }

  window.HDrc = {
    RULES, CATEGORIES, AMPACITY, ACCESS_KIND_TR, ACCESSORY_DEFS,
    check, checkRule, ruleById, categoryLabel, ampacity, harnessGroups,
    nets, accessKind, isAccessPoint, netAccess,
    /* --- Çeviri arayüzü (2. aşamada arayüz buraya bağlanacak) --- */
    ruleLabel, findingText, localize, TEXT
  };
})();
