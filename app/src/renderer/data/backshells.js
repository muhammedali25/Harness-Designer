/* Harness Designer - Backshell / buşon (konektör arkası aksesuar) kataloğu
 *
 * ============================ UYARI ============================
 * Bu katalog TASARIM KOLAYLIĞI için sunulan bir referanstır. Nihai parça
 * numarası, kabuk boyutu uyumu, kablo giriş çapı, kütle ve sıkma torku HER
 * ZAMAN üreticinin veri sayfasından ve ilgili slash sayfasından (MIL-DTL-85049
 * / SAE AS85049) DOĞRULANMALIDIR. Buradaki hiçbir kayıt tek başına sipariş
 * ya da imalat verisi değildir.
 * ===============================================================
 *
 * NEDEN AYRI BİR DOSYA — TİP LİSTESİ KATALOG DEĞİLDİR
 *   HSchema.BACKSHELL_TYPES ve HSchema.BOOT_TYPES birer ÇİZİM TİPİ listesidir:
 *   "90° backshell", "EMI bantlı", "düz buşon"… Bunlar konektörün nasıl
 *   çizileceğini ve denetçide hangi alanların açılacağını belirler; içlerinde
 *   üretici, parça numarası, kabuk boyutu ya da kütle YOKTUR. Yani sipariş
 *   edilebilir bir parça tarif etmezler.
 *   Bu dosya ise PARÇALARI tarif eder. İkisi bilerek ayrı tutulmuştur:
 *     - tip listesi şemanın parçasıdır, proje dosyasına yazılır ve göç
 *       (migrate) kurallarına tabidir;
 *     - katalog salt okunur bir referanstır, proje dosyasına girmez, yalnızca
 *       kullanıcı bir kaydı seçtiğinde alanları kopyalanır.
 *   Aynı ayrımın gerekçesi ui/library.js başlığında da yazılıdır.
 *
 * NEDEN data/library.js'e EKLENMEDİ
 *   Orası konektör kayıtlarının şemasıdır (faceLayout, insertFamily, pin
 *   numaralandırma, cinsiyet…). Bir backshell'in bunların hiçbiri yoktur;
 *   aynı listeye konsaydı kayıtların yarısı boş alanlarla dolardı ve
 *   "konektör seç" açılır listesinde backshell'ler görünürdü.
 *
 * ============ HANGİ ALAN NEDEN null — VERİ DÜRÜSTLÜĞÜ ============
 *   massG        TÜM kayıtlarda null. Bir backshell'in kütlesi kabuk boyutuna,
 *                açıya, malzemeye (alüminyum / paslanmaz / kompozit) ve
 *                kaplamaya göre değişir; aile düzeyinde tek bir sayı YOKTUR.
 *                Uydurulmuş bir kütle, kütle dökümünü sessizce yanlışlar.
 *   cableEntryMm TÜM kayıtlarda null. Kablo giriş çapı parça numarasının tire
 *                (dash) kodunda gizlidir; aile düzeyinde bilinemez.
 *   shellSizes   TÜM kayıtlarda null. "Hangi backshell hangi kabuk boyutuna
 *                oturur" sorusu bu katalogda CEVAPSIZDIR: uyum tablosu ancak
 *                üreticinin çapraz referans sayfasından okunabilir. Yanlış bir
 *                kabuk boyutu eşleşmesi montajda parçanın takılmaması demektir;
 *                bu yüzden tahmin edilmedi (bkz. forShellSize gerekçesi).
 *   angle        Yalnızca kaydın kendisi bir açı belirtiyorsa doludur
 *                (0 / 45 / 90). Slash sayfası birden çok açıyı tire numarasıyla
 *                ayırıyorsa null'dır — "45°" yazmak kaydın kapsamını daraltır.
 *   ehsimStockNo TÜM kayıtlarda null; aşağıda ayrıca açıklanmıştır.
 *   manufacturer Standart (M85049) kayıtlarında null: parça, tek bir üreticinin
 *                değil şartnamenin parçasıdır, nitelikli üreticiler QPL'dedir.
 *
 * ehsimStockNo NEDEN VAR VE NEDEN BOŞ
 *   EHSİM stok numarası kuruma özgüdür; bir şartnamenin ya da üretici
 *   kataloğunun parçası değildir. Alan burada BULUNUR ki katalogdan gelen
 *   kayıt ile kullanıcının kendi stok numarası aynı şemada birleşsin
 *   (core/derive.js parça düzeyinde `ehsimStockNo` okuyup Malzeme Listesi'ne
 *   yazar). Değeri kullanıcı kütüphaneden girer. DİKKAT: proje düzeyindeki
 *   `meta.ehsimPartNumber` ile aynı şey DEĞİLDİR — o, üretilen demetin kendi
 *   numarasıdır; bu ise satın alınan parçanın stok numarasıdır.
 *
 * KAYIT ALANLARI
 *   id            benzersiz kimlik
 *   name          Türkçe ad (kullanıcının listede gördüğü)
 *   family        aile / grup adı (arama ve gruplama için)
 *   manufacturer  üretici ya da null
 *   partPattern   parça numarası DESENİ; bilinmeyen kısımlar `__` bırakılır.
 *                 Uydurma tam parça numarası YAZILMAZ.
 *   role          parçanın işlevi: 'backshell' | 'cover'  (bkz. ROLES)
 *   type          ÇİZİM tipi — HSchema.BACKSHELL_TYPES kimliklerinden biri.
 *                 Arka Kapak olmayan kayıtlarda 'none'dır: o parça konektörün
 *                 arkasına takılan bir gövde değildir, çizim tipi de yoktur.
 *   symbol        katalog satırında çizilecek sembol; HSymbols.BACKSHELL_SYMBOLS
 *                 (ya da BOOT_SYMBOLS) kimliği. type ile AYNI OLMAK ZORUNDA
 *                 DEĞİLDİR: gövde açısı ile ekran sonlandırma yöntemi bağımsız
 *                 iki bilgidir, sembol ikisini birden gösterebilir
 *                 (bkz. render/symbols.js — "açı × sonlandırma birleşimleri").
 *   shellSizes    uyumlu kabuk boyutları dizisi ya da null (bilinmiyor)
 *   angle         0 / 45 / 90 ya da null
 *   emiBand       ekran örgüsü BANT ile mi sonlandırılıyor (bool)
 *   strainRelief  kablo kelepçesi / gerilim azaltıcı var mı (bool)
 *   cableEntryMm  kablo giriş çapı (mm) ya da null
 *   massG         kütle (g) ya da null
 *   ehsimStockNo  EHSİM stok numarası ya da null
 *   standard      dayandığı şartname
 *   verified      kaydın işlevi bağımsız kaynakla doğrulandı mı
 *   source        kaydın dayandığı kaynak (her kayıtta ZORUNLU)
 *   note          uyarılar ve ek açıklama
 *
 * KATALOG NEDEN BU KADAR KISA
 *   Emin olunmayan hiçbir slash sayfası / ticari aile eklenmedi. M85049
 *   ailesinin /1, /2, /5, /49, /82, /88, /128 gibi slash sayfaları ile
 *   Glenair, Amphenol ve Souriau'nun ticari aile önekleri, hangi sayfanın
 *   hangi parçayı tarif ettiği bağımsız olarak doğrulanamadığı için DIŞARIDA
 *   BIRAKILDI. Eksik katalog, yanlış kataloğdan iyidir (aynı ilke:
 *   data/inserts.js başlığı). Doğrulandıkça buraya eklenmelidir.
 *
 * BAĞIMLILIK: yoktur. Dosya saf veridir; HSchema / HSymbols kimliklerine
 *   METİN olarak atıfta bulunur, yükleme sırasında onları ÇAĞIRMAZ. Kimlik
 *   uyumu testlerle bekçilenir (tests/libdata-backshells-test.js).
 */
(function () {
  const DISCLAIMER =
    'Arka Kapak / kablo çıkış kılıfı kataloğu tasarım kolaylığı için referanstır; parça ' +
    'numarası, gövde boyutu uyumu ve kütle üretici veri sayfasından ' +
    'doğrulanmalıdır.';

  /* Parçanın işlevi. Konektörün arkasına takılan her aksesuar "backshell"
   * değildir: toz kapağı kabloyu değil KONEKTÖR YÜZÜNÜ kapatır, malzeme
   * listesinde de ayrı kalemdir (bkz. core/derive.js — 'Toz Kapağı'). */
  const ROLES = [
    { id: 'backshell', tr: 'Arka Kapak / Kablo Çıkış Kılıfı' },
    { id: 'cover', tr: 'Koruyucu Kapak' }
  ];

  /* Ticari kayıtlarda üretici alanı: tek bir marka değil, bu tip aksesuarı
   * üreten başlıca firmalar yazılır (data/library.js'te de aynı biçim var).
   * Kesin parça numarası ilgili üreticinin kataloğundan alınmalıdır. */
  const MFR_LIST = 'Glenair / Amphenol / Souriau / TE (üretici kataloğundan seçilir)';

  const CATALOG = [
    /* ---------------- Şartname (M85049 / AS85049) ---------------- */
    {
      id: 'm85049-38-band',
      name: 'M85049/38 — EMI Bantlı Ekran Sonlandırma Adaptörü',
      family: 'M85049 (MIL-DTL-85049)',
      manufacturer: null,
      partPattern: 'M85049/38-__',
      role: 'backshell', type: 'emi-band', symbol: 'emi-band',
      shellSizes: null, angle: null, emiBand: true, strainRelief: false,
      cableEntryMm: null, massG: null, ehsimStockNo: null,
      standard: 'MIL-DTL-85049 / SAE AS85049 — slash sayfası /38',
      verified: false,
      source: null,
      sourceNote: 'Slash sayfası numarası ve işlevi PROJE GİRDİSİ olarak verildi; ' +
        'MIL-DTL-85049/38 sayfasından doğrulanmadan imalat verisi sayılmamalıdır.',
      note: 'Tire (dash) numarası gövde boyutunu, kablo giriş çapını ve kaplamayı ' +
        'birlikte kodlar; hangi tire numarasının hangi gövde boyutuna oturduğu slash ' +
        'sayfasından okunmalıdır. Bant sonlandırma AYRICA bant ve bant sıkma aleti ' +
        'gerektirir — bunlar ayrı kalemdir, bu kayda dâhil değildir.'
    },
    {
      id: 'm85049-95-cover',
      name: 'M85049/95 — Koruyucu Kapak (Toz Kapağı)',
      family: 'M85049 (MIL-DTL-85049)',
      manufacturer: null,
      partPattern: 'M85049/95-__',
      /* Arka Kapak DEĞİLDİR: kabloya değil konektör yüzüne takılır, bu yüzden
       * çizim tipi 'none' — konektörün arka çizimini değiştirmez. */
      role: 'cover', type: 'none', symbol: 'dust-cover',
      shellSizes: null, angle: null, emiBand: false, strainRelief: false,
      cableEntryMm: null, massG: null, ehsimStockNo: null,
      standard: 'MIL-DTL-85049 / SAE AS85049 — slash sayfası /95',
      verified: false,
      source: null,
      sourceNote: 'Slash sayfası numarası ve işlevi PROJE GİRDİSİ olarak verildi; ' +
        'MIL-DTL-85049/95 sayfasından doğrulanmalıdır.',
      note: 'Zincirli (lanyard) ve zincirsiz türleri vardır; hangisinin sipariş ' +
        'edileceği tire numarasıyla belirlenir. Denetçide konektörün "Toz Kapağı" ' +
        'aksesuar alanına işlenir, arka kapak alanına DEĞİL.'
    },

    /* ---------------- Yapılandırma bazlı ticari kayıtlar ----------------
     * Bu kayıtlar bir MARKA parçasını değil, sektörde standart olan
     * YAPILANDIRMAYI tarif eder: gövde açısı × ekran sonlandırma yöntemi.
     * Her büyük aksesuar üreticisi bu yapılandırmaların tümünü sunar; parça
     * numarası markadan markaya değiştiği için partPattern null bırakılmıştır
     * (uydurma desen yazmak, kullanıcıyı var olmayan bir numaraya inandırır). */
    {
      id: 'bs-band-straight',
      name: 'EMI Bantlı Arka Kapak — Düz',
      family: 'EMI Bant Sonlandırma', manufacturer: MFR_LIST, partPattern: null,
      role: 'backshell', type: 'emi-band', symbol: 'emi-band',
      shellSizes: null, angle: 0, emiBand: true, strainRelief: false,
      cableEntryMm: null, massG: null, ehsimStockNo: null,
      standard: 'MIL-DTL-85049 muadili (üretici kataloğundan doğrulanmalı)',
      verified: false,
      source: null,
      sourceNote: 'Sektörde ortak yapılandırma tarifi (açı + sonlandırma yöntemi); ' +
        'parça numarası ve ölçüler üretici kataloğundan alınmalıdır.',
      note: 'Ekran örgüsü adaptör boynuna bant ile sıkılır. Bant ve sıkma aleti ' +
        'ayrı kalemdir.'
    },
    {
      id: 'bs-band-45',
      name: 'EMI Bantlı Arka Kapak — 45°',
      family: 'EMI Bant Sonlandırma', manufacturer: MFR_LIST, partPattern: null,
      role: 'backshell', type: 'angle45', symbol: 'emi-band-45',
      shellSizes: null, angle: 45, emiBand: true, strainRelief: false,
      cableEntryMm: null, massG: null, ehsimStockNo: null,
      standard: 'MIL-DTL-85049 muadili (üretici kataloğundan doğrulanmalı)',
      verified: false,
      source: null,
      sourceNote: 'Sektörde ortak yapılandırma tarifi; ölçüler üretici kataloğundan.',
      note: 'Çizim tipi 45° açıdır; EMI bandı yalnızca katalog sembolünde ' +
        'görünür (konektöre uygulanınca şema yalnızca açıyı taşır).'
    },
    {
      id: 'bs-band-90',
      name: 'EMI Bantlı Arka Kapak — 90°',
      family: 'EMI Bant Sonlandırma', manufacturer: MFR_LIST, partPattern: null,
      role: 'backshell', type: 'angle90', symbol: 'emi-band-90',
      shellSizes: null, angle: 90, emiBand: true, strainRelief: false,
      cableEntryMm: null, massG: null, ehsimStockNo: null,
      standard: 'MIL-DTL-85049 muadili (üretici kataloğundan doğrulanmalı)',
      verified: false,
      source: null,
      sourceNote: 'Sektörde ortak yapılandırma tarifi; ölçüler üretici kataloğundan.',
      note: '90° çıkış, konektörün arkasında kalan boşluğu azaltır; demet ' +
        'yönlendirmesi formboard üzerinde buna göre planlanmalıdır.'
    },
    {
      id: 'bs-shrink-straight',
      name: 'Isıyla Daralan Geçiş Adaptörü — Düz',
      family: 'Isı Büzüşmeli Geçiş', manufacturer: MFR_LIST, partPattern: null,
      role: 'backshell', type: 'emi-shrink', symbol: 'emi-shrink',
      shellSizes: null, angle: 0, emiBand: false, strainRelief: false,
      cableEntryMm: null, massG: null, ehsimStockNo: null,
      standard: 'MIL-DTL-85049 muadili (üretici kataloğundan doğrulanmalı)',
      verified: false,
      source: null,
      sourceNote: 'Sektörde ortak yapılandırma tarifi; ölçüler üretici kataloğundan.',
      note: 'Adaptörün boynuna ısıyla daralan kablo çıkış kılıfı geçirilir; KILIFIN KENDİSİ ' +
        'ayrı bir kalemdir ve kablo dış çapına göre seçilir.'
    },
    {
      id: 'bs-strain-straight',
      name: 'Kablo Tutucu Kelepçeli Arka Kapak — Düz',
      family: 'Kablo Tutucu Kelepçe', manufacturer: MFR_LIST, partPattern: null,
      role: 'backshell', type: 'strain-relief', symbol: 'strain-relief',
      shellSizes: null, angle: 0, emiBand: false, strainRelief: true,
      cableEntryMm: null, massG: null, ehsimStockNo: null,
      standard: 'MIL-DTL-85049 muadili (üretici kataloğundan doğrulanmalı)',
      verified: false,
      source: null,
      sourceNote: 'Sektörde ortak yapılandırma tarifi; ölçüler üretici kataloğundan.',
      note: 'Kablo kelepçesi demetin çekme yükünü kontaklardan alır. Kelepçe ' +
        'aralığı kablo dış çapına uymalıdır — aralık kayıtta YOKTUR (bilinmiyor).'
    },
    {
      id: 'bs-strain-45',
      name: 'Kablo Tutucu Kelepçeli Arka Kapak — 45°',
      family: 'Kablo Tutucu Kelepçe', manufacturer: MFR_LIST, partPattern: null,
      role: 'backshell', type: 'angle45', symbol: 'strain-relief-45',
      shellSizes: null, angle: 45, emiBand: false, strainRelief: true,
      cableEntryMm: null, massG: null, ehsimStockNo: null,
      standard: 'MIL-DTL-85049 muadili (üretici kataloğundan doğrulanmalı)',
      verified: false,
      source: null,
      sourceNote: 'Sektörde ortak yapılandırma tarifi; ölçüler üretici kataloğundan.',
      note: 'Çizim tipi 45° açıdır; kelepçe yalnızca katalog sembolünde görünür.'
    },
    {
      id: 'bs-strain-90',
      name: 'Kablo Tutucu Kelepçeli Arka Kapak — 90°',
      family: 'Kablo Tutucu Kelepçe', manufacturer: MFR_LIST, partPattern: null,
      role: 'backshell', type: 'angle90', symbol: 'strain-relief-90',
      shellSizes: null, angle: 90, emiBand: false, strainRelief: true,
      cableEntryMm: null, massG: null, ehsimStockNo: null,
      standard: 'MIL-DTL-85049 muadili (üretici kataloğundan doğrulanmalı)',
      verified: false,
      source: null,
      sourceNote: 'Sektörde ortak yapılandırma tarifi; ölçüler üretici kataloğundan.',
      note: 'Çizim tipi 90° açıdır; kelepçe yalnızca katalog sembolünde görünür.'
    },
    {
      id: 'bs-plain-straight',
      name: 'Düz Adaptör (Ekran Sonlandırmasız)',
      family: 'Düz / Açılı Adaptör', manufacturer: MFR_LIST, partPattern: null,
      role: 'backshell', type: 'straight', symbol: 'straight',
      shellSizes: null, angle: 0, emiBand: false, strainRelief: false,
      cableEntryMm: null, massG: null, ehsimStockNo: null,
      standard: 'MIL-DTL-85049 muadili (üretici kataloğundan doğrulanmalı)',
      verified: false,
      source: null,
      sourceNote: 'Sektörde ortak yapılandırma tarifi; ölçüler üretici kataloğundan.',
      note: 'Yalnızca mekanik geçiş sağlar. Ekranlı kablolarda ekran bu adaptörle ' +
        'SONLANDIRILAMAZ; ekran yolu ayrıca çözülmelidir.'
    },
    {
      id: 'bs-plain-45',
      name: 'Açılı Adaptör — 45° (Ekran Sonlandırmasız)',
      family: 'Düz / Açılı Adaptör', manufacturer: MFR_LIST, partPattern: null,
      role: 'backshell', type: 'angle45', symbol: 'angle45',
      shellSizes: null, angle: 45, emiBand: false, strainRelief: false,
      cableEntryMm: null, massG: null, ehsimStockNo: null,
      standard: 'MIL-DTL-85049 muadili (üretici kataloğundan doğrulanmalı)',
      verified: false,
      source: null,
      sourceNote: 'Sektörde ortak yapılandırma tarifi; ölçüler üretici kataloğundan.',
      note: 'Yalnızca mekanik geçiş ve yön değiştirme sağlar.'
    },
    {
      id: 'bs-plain-90',
      name: 'Açılı Adaptör — 90° (Ekran Sonlandırmasız)',
      family: 'Düz / Açılı Adaptör', manufacturer: MFR_LIST, partPattern: null,
      role: 'backshell', type: 'angle90', symbol: 'angle90',
      shellSizes: null, angle: 90, emiBand: false, strainRelief: false,
      cableEntryMm: null, massG: null, ehsimStockNo: null,
      standard: 'MIL-DTL-85049 muadili (üretici kataloğundan doğrulanmalı)',
      verified: false,
      source: null,
      sourceNote: 'Sektörde ortak yapılandırma tarifi; ölçüler üretici kataloğundan.',
      note: 'Yalnızca mekanik geçiş ve yön değiştirme sağlar.'
    },
    {
      id: 'bs-self-locking',
      name: 'Kendinden Kilitli Arka Kapak — Düz',
      family: 'Kendinden Kilitli', manufacturer: MFR_LIST, partPattern: null,
      role: 'backshell', type: 'self-locking', symbol: 'self-locking',
      shellSizes: null, angle: 0, emiBand: false, strainRelief: false,
      cableEntryMm: null, massG: null, ehsimStockNo: null,
      standard: 'MIL-DTL-85049 muadili (üretici kataloğundan doğrulanmalı)',
      verified: false,
      source: null,
      sourceNote: 'Sektörde ortak yapılandırma tarifi; ölçüler üretici kataloğundan.',
      note: 'Yaylı kilit bileziği titreşim altında gevşemeyi önler; emniyet teli ' +
        'gereksinimini kaldırıp kaldırmadığı proje şartnamesinden doğrulanmalıdır.'
    }
  ];

  /* ================= Sorgular ================= */

  function all() {
    return CATALOG.slice();
  }

  function findById(id) {
    return CATALOG.find((e) => e.id === id) || null;
  }

  function families() {
    const out = [];
    CATALOG.forEach((e) => { if (e.family && out.indexOf(e.family) < 0) out.push(e.family); });
    return out;
  }

  function byFamily(family) {
    return CATALOG.filter((e) => e.family === family);
  }

  function byRole(role) {
    return CATALOG.filter((e) => e.role === role);
  }

  /* Çizim tipine göre süzme — denetçide seçili backshell tipine uyan katalog
   * kayıtlarını göstermek için. */
  function byType(type) {
    return CATALOG.filter((e) => e.type === type);
  }

  function roleLabel(id) {
    const r = ROLES.find((x) => x.id === id);
    return r ? r.tr : (id || '');
  }

  /* Kabuk boyutuna göre uygun kayıtlar.
   *
   * NEDEN DİZİ DEĞİL NESNE DÖNER: bu katalogda hiçbir kaydın gövde boyutu
   * uyumu doğrulanmamıştır (hepsinde shellSizes = null). Düz bir dizi dönseydi
   * sonuç DAİMA boş dizi olurdu ve çağıran taraf bunu "hiçbir parça uymuyor"
   * diye okurdu — oysa doğru cevap "bilinmiyor"dur. İkisi karıştırılırsa
   * kullanıcı var olan bir parçayı yok sanar. Bu yüzden bilinmeyenler ayrı bir
   * listede AÇIKÇA döner; veri doğrulandıkça `fit` kendiliğinden dolar.
   */
  function forShellSize(size) {
    const key = String(size == null ? '' : size).trim();
    const fit = [], unknown = [];
    CATALOG.forEach((e) => {
      if (!Array.isArray(e.shellSizes)) { unknown.push(e); return; }
      if (e.shellSizes.map(String).indexOf(key) >= 0) fit.push(e);
    });
    return { size: key, fit, unknown };
  }

  /* Kabuk boyutu uyumu BİLİNMEYEN kayıtlar (bugün: hepsi). */
  function unknownShellSize() {
    return CATALOG.filter((e) => !Array.isArray(e.shellSizes));
  }

  /* Arama — Türkçe sadeleştirmesiyle (kullanıcı "buson" yazıp "kablo çıkış kılıfı"u
   * bulamazsa arama bozuk sayılır; aynı sadeleştirme ui/library.js'te de var). */
  function norm(s) {
    return String(s == null ? '' : s).toLocaleLowerCase('tr')
      .replace(/ı/g, 'i').replace(/ş/g, 's').replace(/ğ/g, 'g')
      .replace(/ü/g, 'u').replace(/ö/g, 'o').replace(/ç/g, 'c');
  }

  function search(q) {
    const words = norm(q).trim().split(/\s+/).filter(Boolean);
    if (!words.length) return all();
    return CATALOG.filter((e) => {
      const hay = norm([e.id, e.name, e.family, e.manufacturer, e.partPattern, e.standard].join(' '));
      return words.every((w) => hay.indexOf(w) >= 0);
    });
  }

  window.HBackshells = {
    DISCLAIMER, CATALOG, ROLES,
    all, findById, families, byFamily, byRole, byType, roleLabel,
    forShellSize, unknownShellSize, search
  };
})();
