/* Harness Designer — Pin Sayısı / Kütüphane Kaydı Uyumu (Connector Fit)
 *
 * SAF MANTIK MODÜLÜ: proje durumunu (state) yalnızca OKUR, asla değiştirmez.
 * Hiçbir fonksiyonu konektöre, kütüphane kaydına ya da duruma yazmaz; hepsi
 * "durum böyleyse sonuç şu olur" diyen bir rapor döndürür. DEĞİŞTİREN taraf
 * core/schema.js setPinCount()'tur, SORAN taraf arayüştür (kanvas +/− düğmeleri
 * ve ui/inspector.js).
 *
 *   HConnectorFit.fitFor(entry, pinCount)             tek kaydın uyumu
 *   HConnectorFit.rankLibrary(entries, pinCount)      { matching, other }
 *   HConnectorFit.pinCountChange(conn, n, entry, o)   değişimin sonucu
 *   HConnectorFit.pinCountLimits(conn, entry)         { min, max, step, snap, fixed }
 *   HConnectorFit.detachPlan(conn, entry)             bağ koparsa TEMİZLENECEK alanlar
 *   HConnectorFit.applyPlan(conn, entry, o)           kayıt uygulanınca pin sayısı ne olmalı
 *   HConnectorFit.bulkRead(entities, kind)            çoklu seçimde alanların ortak değeri
 *   HConnectorFit.bulkPlan(entities, kind, edits)     çoklu seçimde YAZILACAK olanlar
 *   HConnectorFit.pinPastePlan(conn, text, o)         yapıştırılan adların pinlere dağılımı
 *
 * NEDEN AYRI DOSYA
 *   Aynı karar üç ayrı yerden soruluyor: kanvastaki +/− düğmeleri, denetçideki
 *   pin sayısı alanı ve "Kütüphaneden Uygula" menüsü. Üçü de kendi kopyasını
 *   taşısaydı, kurallar er geç birbirinden ayrışırdı — menü bir kaydı yeşile
 *   boyarken denetçi aynı kayıt için bağı koparabilirdi. Karar TEK yerde durur;
 *   üç taraf da aynı cevabı okur.
 *
 * ================== "BİLİNMİYOR" İLE "UYMUYOR" AYRIMI ==================
 * Bu modülün en önemli kuralı ve bu kod tabanının yazılı duruşu:
 *
 *   EKSİK VERİDEN OLUMSUZ KARAR ÇIKARILMAZ.
 *
 * data/contacts.js isCompatible() bilinmeyen AWG aralığı için `false` değil
 * `null` döndürür; data/inserts.js kavite boyutu bilinmiyorsa `known: false`
 * der ve DRC bulgu ÜRETMEZ. Aynı çizgi burada da geçerlidir:
 *
 *   'mismatch' = kayıt bu pin sayısını AÇIKÇA desteklemediğini söylüyor
 *                (sabit kaviteli parça, ya da ailenin bilinen aralığının dışı).
 *                Bu POZİTİF bir bilgidir; kayıt konuşmuştur.
 *   'unknown'  = kayıtta pin sayısı bilgisi YOK. Kayıt hiçbir şey söylememiştir.
 *                Susan kayıt "hayır" demiş sayılmaz.
 *
 * Sonuçları somuttur: `commonPinCounts` alanı olmayan bir kullanıcı kaydı
 * menüde kırmızıya boyanmaz, listenin en altına atılmaz ve pin sayısı
 * değişince kütüphane bağını KOPARTMAZ. Bunun bedeli, gerçekten uymayan bir
 * kaydın da uyar gibi durmasıdır — bilinçli tercih: yanlış alarm, kullanıcının
 * kendi girdiği kaydı çöpe atmaktan daha ucuzdur ve veriyi yok etmez.
 *
 * ================== BAĞIN KOPMASI (detach) ==================
 * Bağ YALNIZCA `fit === 'mismatch'` iken kopar. 'range' ve 'unknown' KOPARMAZ.
 *
 *   Reddedilen alternatif — "matching değilse kopar": 'unknown' da matching
 *   değildir; bu kural, pin sayısı bilgisi olmayan HER kaydın bağını ilk pin
 *   dokunuşunda koparırdı. Yani veri eksikliği, kullanıcının kaydını silen bir
 *   cezaya dönüşürdü. Yukarıdaki duruşun tam tersi.
 *
 *   Reddedilen alternatif — "range de kopsun": 'range', ailenin o kavite
 *   sayısını ürettiğini ama kayıtta tipik diye yazmadığını söyler (D38999'un
 *   MIL-STD-1560 düzenleri, kayıttaki 11 tipik sayıdan çok daha fazladır).
 *   Aile kaydı hâlâ doğru ailedir; koparmak bilgi kaybıdır.
 *
 * Kopan bağın NE SİLDİĞİ detachPlan() başlığında ayrı ayrı gerekçelidir.
 */
(function () {
  /* Uyum dereceleri — iyiden kötüye DEĞİL, "karar netliği" sırasına göre.
   * 'unknown', 'mismatch'in ÖNÜNDE durur: kararsız kayıt, açıkça uymayan
   * kayıttan daha iyi bir adaydır. */
  const FIT_ORDER = ['exact', 'common', 'range', 'unknown', 'mismatch'];

  /* Uyum derecesi etiketleri. Metin DEĞİL anahtar tutulur: bu etiketler
   * kütüphane menüsünde kullanıcıya görünür ve arayüz dilini izlemek
   * zorundadır. Sabit Türkçe dururken İngilizce arayüzde Türkçe çıkıyordu. */
  const FIT_KEY = {
    exact: 'fit.exact',
    common: 'fit.common',
    range: 'fit.range',
    unknown: 'fit.unknown',
    mismatch: 'fit.mismatch'
  };

  /* Sözlükten okuma. HI18n yüklenmemişse (test kum havuzu) anahtarın kendisi
   * döner — sessizce boş metin dönmek, etiketin kaybolduğunu gizlerdi. */
  function fitLabelOf(fit) {
    const k = FIT_KEY[fit];
    return k ? L('cf.' + k) : '';
  }

  /* Sözlükten okuma. HI18n yoksa (test kum havuzu) ANAHTAR döner; boş metin
     dönmek etiketin kaybolduğunu gizlerdi. */
  function L(key) {
    if (!key) return '';
    return (window.HI18n && window.HI18n.t) ? window.HI18n.t(key) : key;
  }

  /* rankLibrary'nin "matching" kovasına giren dereceler. 'range' bilerek
   * DIŞARIDA: menünün üst bölümü "bu sayı için yazılmış kayıtlar" demektir;
   * ailenin yapabileceği ama kayıtta yazmayan sayılar orada durursa üst bölüm
   * anlamını yitirir. */
  const MATCHING_FITS = ['exact', 'common'];

  /* Şemanın kendi sınırları (core/schema.js resizeConnectorPins ile AYNI).
   * İki yerde iki ayrı sayı olursa arayüz 300'e izin verir, şema 256'ya
   * kırpar ve kullanıcı neden 256'da kaldığını anlamaz. */
  const MIN_PINS = 1;
  const MAX_PINS = 256;

  /* ================= Yardımcılar ================= */

  function isFilled(v) {
    return v != null && String(v).trim() !== '';
  }

  /* commonPinCounts'u güvenli sayı listesine çevirir: tekrarları ve
   * sayı olmayanları atar, artan sıraya koyar. Dizi değilse BOŞ döner —
   * boş liste "bilgi yok" demektir, "hiçbir sayıya uymuyor" demek değildir. */
  function numList(v) {
    if (!Array.isArray(v)) return [];
    const out = [];
    v.forEach((x) => {
      const n = Number(x);
      if (isFinite(n) && n >= MIN_PINS && Math.floor(n) === n && out.indexOf(n) < 0) out.push(n);
    });
    return out.sort((a, b) => a - b);
  }

  function fixedOf(entry) {
    if (!entry) return null;
    const n = Number(entry.fixedPinCount);
    return (isFinite(n) && n >= MIN_PINS && Math.floor(n) === n) ? n : null;
  }

  /* Konektörün sinyal (gövde/SH hariç) pinleri. HSchema varsa onun tanımı
   * kullanılır — "sinyal pini nedir" sorusunun tek sahibi odur. */
  function signalPinsOf(conn) {
    if (!conn || !Array.isArray(conn.pins)) return [];
    if (typeof window !== 'undefined' && window.HSchema && HSchema.signalPins) {
      return HSchema.signalPins(conn);
    }
    return conn.pins.filter((p) => !p.isShell);
  }

  /* Kavite düzeni tablosu (data/inserts.js) bu aile için bu kavite sayısında
   * BİR DÜZEN TANIYOR MU? Tanıyorsa "aile bunu üretiyor" kanıtlıdır ve karar
   * tabloya dayanır, aradeğerlemeye değil.
   *
   * Savunmacı çağrı: tablo modülü yüklenmemiş olabilir (testler tek tek modül
   * yükler) ve kayıtta insertFamily bulunmayabilir — o durumda KANIT YOKTUR,
   * "kanıt yok" ile "kanıt olumsuz" karıştırılmaz. */
  function insertProof(entry, n) {
    if (!entry || !isFilled(entry.insertFamily)) return false;
    if (typeof window === 'undefined' || !window.HInserts || !HInserts.byContactCount) return false;
    try {
      const codes = HInserts.byContactCount(entry.insertFamily, n);
      return Array.isArray(codes) && codes.length > 0;
    } catch (e) { return false; }
  }

  function R(fit, reason) { return { fit: fit, reason: reason }; }

  /* ================= fitFor ================= */

  /* Tek bir kütüphane kaydının verilen pin sayısına uyumu.
   * -> { fit, reason }   fit: FIT_ORDER değerlerinden biri
   *                      reason: kullanıcıya gösterilebilir Türkçe gerekçe
   *
   * KARAR SIRASI (ilk eşleşen kazanır):
   *   1. fixedPinCount   — kayıt "ben tam bu kadar kaviteliyim" diyor. Bu, tek
   *                        bir parça numarasını tanımlayan en kesin bilgidir;
   *                        commonPinCounts ile çelişirse o değil bu geçerlidir.
   *   2. commonPinCounts — tipik kavite sayıları listesi.
   *   3. hiçbiri         — 'unknown'. Dosya başındaki duruş.
   */
  function fitFor(entry, pinCount) {
    if (!entry || typeof entry !== 'object') {
      return R('unknown', 'Kütüphane kaydı okunamadı; uyum değerlendirilemedi.');
    }
    const n = Number(pinCount);
    if (!isFinite(n) || n < MIN_PINS || Math.floor(n) !== n) {
      return R('unknown', 'Pin sayısı okunamadı; uyum değerlendirilemedi.');
    }

    const fixed = fixedOf(entry);
    if (fixed != null) {
      if (fixed === n) {
        return R('exact', 'Kayıt tam ' + fixed + ' kaviteli parçayı tanımlıyor.');
      }
      return R('mismatch', 'Kayıt sabit ' + fixed + ' kaviteli; ' + n +
        ' pinli hâli bu parça numarası değildir.');
    }

    const common = numList(entry.commonPinCounts);
    if (!common.length) {
      /* ASIL KURAL. Kayıt susuyor; susan kayıt "hayır" demiş sayılmaz. */
      return R('unknown', 'Kayıtta pin sayısı bilgisi yok; bu konektöre uyup ' +
        'uymadığı belirlenemiyor — uyumsuz olduğu anlamına GELMEZ.');
    }

    /* Tek elemanlı liste, o sayı için yazılmış bir kayıttır (denetçideki
     * "Bu Konektörü Kütüphaneye Ekle" düğmesi tam olarak böyle bir kayıt
     * üretir: commonPinCounts = [konektörün o anki pin sayısı]). Aileyi
     * tanımlayan çok sayılı kayıtlarla aynı kovaya koymak, kullanıcının az
     * önce kendi kaydettiği kaydı listenin ortasına gömerdi. */
    if (common.length === 1 && common[0] === n) {
      return R('exact', 'Kayıt yalnızca ' + n + ' pinli hâl için yazılmış.');
    }
    if (common.indexOf(n) >= 0) {
      return R('common', n + ' pin, bu kaydın tipik kavite sayılarından biri (' +
        common.join(', ') + ').');
    }

    /* Kavite düzeni tablosunda kanıt varsa karar VERİYE dayanır. */
    if (insertProof(entry, n)) {
      return R('range', 'Kayıtta tipik diye yazmıyor ama kavite düzeni tablosu ' +
        'bu aile için ' + n + ' kaviteli düzen tanıyor (bkz. data/inserts.js).');
    }

    /* Kanıt yoksa aradeğerleme: bilinen en küçük ve en büyük tipik sayının
     * ARASINDAKİ bir değer, ailenin ürettiği ama kayda yazılmamış bir düzen
     * olabilir (kayıtlardaki listeler "yaygın olanlar"dır, tam liste değil).
     * ARALIĞIN DIŞI ise kaydın söylediğiyle çelişir: 128'e kadar sayan bir
     * kayıt 200 kaviteli üretilmiyor demektir. */
    const lo = common[0], hi = common[common.length - 1];
    if (n > lo && n < hi) {
      return R('range', n + ' pin, kaydın tipik listesinde yok ama bilinen ' +
        lo + '–' + hi + ' aralığının içinde; aile bu düzeni üretiyor olabilir.');
    }
    return R('mismatch', 'Kayıt ' + lo + '–' + hi + ' kavite aralığını tanıyor; ' +
      n + ' pin bu aralığın dışında.');
  }

  /* ================= rankLibrary ================= */

  /* Bir kaydı BOZMADAN uyum bilgisiyle zenginleştirir.
   *
   * NEDEN KOPYA: rankLibrary saf kalmalıdır. Kayda doğrudan `fit` yazmak
   * HLibrary.all()'ın döndürdüğü YERLEŞİK nesneleri kalıcı olarak kirletir
   * (BUILTIN dizisi her çağrıda aynı nesneleri verir) ve bir sonraki çağrıda
   * bayat `fit` alanı okunurdu.
   *
   * NEDEN SIĞ KOPYA (Object.assign), { entry, fit } sarmalayıcı DEĞİL: menüyü
   * çizen taraf e.name / e.family / e.id alanlarını doğrudan okuyabilsin diye.
   * Sarmalayıcı, her okuma noktasına ".entry" eklemeyi zorunlu kılardı ve
   * unutulan tek bir yer sessizce undefined üretirdi. */
  function decorate(entry, fit) {
    if (!entry || typeof entry !== 'object') {
      return {
        id: '', name: '(okunamayan kayıt)', family: '', invalid: true,
        fit: fit.fit, reason: fit.reason, fitRank: FIT_ORDER.indexOf(fit.fit),
        fitLabel: fitLabelOf(fit.fit)
      };
    }
    return Object.assign({}, entry, {
      fit: fit.fit,
      reason: fit.reason,
      fitRank: FIT_ORDER.indexOf(fit.fit),
      fitLabel: fitLabelOf(fit.fit)
    });
  }

  /* Kaydın bilinen kavite sayılarına en yakın uzaklık (sıralama için). */
  function distanceTo(entry, n) {
    const list = numList(entry && entry.commonPinCounts);
    const fixed = fixedOf(entry);
    if (fixed != null) list.push(fixed);
    if (!list.length) return Infinity;
    return list.reduce((best, c) => Math.min(best, Math.abs(c - n)), Infinity);
  }

  /* Aile adı, sonra kayıt adı. Türkçe sıralama: 'İ' ve 'ı' ASCII sırasında
   * yanlış yere düşer; localeCompare('tr') listeyi kullanıcının beklediği
   * sırada verir. */
  function byName(a, b) {
    const fa = String(a.family || ''), fb = String(b.family || '');
    if (fa !== fb) return fa.localeCompare(fb, 'tr');
    return String(a.name || '').localeCompare(String(b.name || ''), 'tr');
  }

  /* Kütüphaneyi verilen pin sayısına göre İKİYE ayırır.
   *
   *   matching : exact + common  — "bu pin sayısı için yazılmış" kayıtlar
   *   other    : range + unknown + mismatch
   *
   * HİÇBİR KAYIT DÜŞMEZ: matching.length + other.length === entries.length.
   * Okunamayan girdiler bile 'unknown' olarak other'a girer. Süzüp atmak,
   * kullanıcının kendi eklediği bir kaydın menüden sessizce kaybolması
   * demektir — aradığını bulamayan kullanıcı ikinci bir kopya ekler.
   *
   * SIRALAMA GEREKÇESİ
   *   matching içinde: önce 'exact' (tek bir parçayı tanımlayan kayıt), sonra
   *     'common'. İkisinin içinde aile adına göre alfabetik — hepsi uyduğuna
   *     göre kullanıcı artık ADA bakarak seçer, öngörülebilir sıra gerekir.
   *   other içinde: FIT_ORDER sırası (range -> unknown -> mismatch), yani
   *     "olabilir" > "bilinmiyor" > "hayır". 'mismatch' kayıtları kendi
   *     içinde pin sayısına YAKINLIĞA göre sıralanır: 9 pinlik bir arayışta
   *     10 kaviteli D-Sub, 128 kaviteli D38999'dan önce görünmelidir.
   */
  function rankLibrary(entries, pinCount) {
    const list = Array.isArray(entries) ? entries : [];
    const n = Number(pinCount);
    const matching = [], other = [];

    list.forEach((e) => {
      const f = fitFor(e, pinCount);
      const item = decorate(e, f);
      if (MATCHING_FITS.indexOf(f.fit) >= 0) matching.push(item);
      else other.push(item);
    });

    matching.sort((a, b) => (a.fitRank - b.fitRank) || byName(a, b));
    other.sort((a, b) => {
      if (a.fitRank !== b.fitRank) return a.fitRank - b.fitRank;
      if (a.fit === 'mismatch') {
        const da = distanceTo(a, n), db = distanceTo(b, n);
        if (da !== db) return da - db;
      }
      return byName(a, b);
    });

    const counts = { exact: 0, common: 0, range: 0, unknown: 0, mismatch: 0 };
    matching.concat(other).forEach((e) => { counts[e.fit]++; });

    return { pinCount: n, matching: matching, other: other, counts: counts };
  }

  /* ================= detachPlan ================= */

  /* Bağ koptuğunda TEMİZLENECEK alanların listesi.
   * -> [{ key, tr, value }]  key: conn üzerindeki yol ('shell.size' gibi)
   *
   * Bu liste hem RAPORDUR (pinCountChange.clearedFields) hem de TALİMATTIR
   * (core/schema.js setPinCount aynı listeyi uygular). Tek kaynak olması
   * şart: iki ayrı liste olsaydı arayüz "parça numarası silinecek" der,
   * şema silmez ya da tersi olurdu — ikisi de sessiz yalan.
   *
   * Değeri ZATEN BOŞ olan alan listeye GİRMEZ: boş bir alanı temizlemek bir
   * değişiklik değildir ve kullanıcıya "şunlar silindi" diye göstermek
   * olmamış bir kaybı bildirmektir.
   *
   * ============ NEDEN SİLİNİYOR (kütüphaneden gelen KİMLİK) ============
   *   libraryId     Bağın kendisi. Kopan bağın kimliği kalamaz.
   *   partNumber    ASIL GEREKÇE. core/derive.js malzeme listesini konektörün
   *                 partNumber alanından üretir ve o listeden SİPARİŞ verilir.
   *                 9 pinli bir D-Sub'ın parça numarasını taşıyan 10 pinli bir
   *                 konektör, yanlış parçayı sipariş ettirir. Boş alan
   *                 "doldurulmamış" diye okunur; BAYAT numara "doğru" diye
   *                 okunur — core/exportgate.js PLACEHOLDERS bölümündeki
   *                 gerekçenin aynısı.
   *   ehsimStockNo  Aynı gerekçe: iç stok numarası da o parçanın numarasıdır
   *                 ve malzeme listesinde ayrı sütun olarak sipariş edilir.
   *   shell.size    Kabuk boyutu kavite sayısıyla BİRLİKTE değişir (D38999'da
   *                 kabuk 11 ile kabuk 25 aynı düzeni almaz). Bayat kabuk
   *                 boyutu data/inserts.js forConnector()'da YANLIŞ düzene
   *                 eşleşir ve DRC yanlış kavite boyutu bulgusu üretir.
   *   insert kodu   (conn.insertCode / shell.insert / shell.arrangement /
   *                 shell.insertCode) Düzen kodu DOĞRUDAN kavite sayısıdır;
   *                 pin sayısı değiştiği anda kesinlikle bayattır.
   *
   * ============ NEDEN KOŞULLU SİLİNİYOR ============
   *   shell.style, insertFamily, massG — YALNIZCA değer hâlâ kaydınkine EŞİTSE.
   *   Gerekçe: bu üç alan kullanıcı tarafından da elle doldurulabiliyor. Değer
   *   kayıttakinden farklıysa kullanıcı üstüne yazmış demektir ve bu onun
   *   işidir. Koşulsuz silmek, kullanıcının elle girdiği gövde stilini ya da
   *   KENDİ TARTTIĞI ağırlığı, pin sayısına dokunduğu için yok etmek olurdu.
   *
   *   massG bu listeye sonradan girdi ve gerekçesi partNumber'ınkinin aynısı:
   *   data/library.js applyToConnector kayıtta değer varsa onu konektöre yazar
   *   (kayıtta yoksa mevcut değeri SİLMEZ). O değer 9 kaviteli parçanın
   *   ağırlığıdır; 10 pinli hâlde BAYATTIR ve core/mass.js onu kütle dökümüne
   *   katarak toplamı sessizce yanlışlar. "Kayıttan mı geldi" sorusunun cevabı
   *   karşılaştırmayla bulunabildiği için koşulsuz silmeye gerek yok.
   *
   * ============ NEDEN KORUNUYOR (kullanıcının kendi işi) ============
   *   refDes, name, x/y   Çizimdeki kimlik ve konum; kablolar ve notlar bunlara
   *                       bakar. Silinirse çizim okunamaz hâle gelir.
   *   pin etiketleri, sinyal adları, bağlı kablolar
   *                       Kullanıcının ÇİZDİĞİ bağlantı. Bu modül pin sayısını
   *                       değiştirir, tasarımı silmez.
   *   gender, symbol, faceLayout, mountType, family, manufacturer, numbering,
   *   accessories         Bunlar parçanın TEKİL numarasını değil TÜRÜNÜ anlatır
   *                       ve pin sayısı değişse de doğru kalır: 10 pinli hâl de
   *                       aynı ailenin, aynı cinsiyette, aynı sembolle çizilen
   *                       bir fişidir. Ayrıca faceLayout silinirse yüz diyagramı
   *                       çizilemez — kullanıcı, alakasız bir alanı kaybeder.
   */
  function detachPlan(conn, entry) {
    const out = [];
    if (!conn || typeof conn !== 'object') return out;
    const sh = conn.shell || {};

    /* İkinci parametre artık METİN DEĞİL sözlük anahtarıdır. Sabit Türkçe
       dururken bu etiketler İngilizce arayüzde de Türkçe çıkıyordu; oysa
       "şunlar silinecek" onayı kullanıcının veri kaybını anladığı yerdir. */
    function add(key, labelKey, value) {
      if (isFilled(value)) out.push({ key: key, tr: L('cf.fld.' + labelKey), value: String(value).trim() });
    }

    add('libraryId', 'libEntry', conn.libraryId);
    add('partNumber', 'partNo', conn.partNumber);
    add('ehsimStockNo', 'stockNo', conn.ehsimStockNo);
    add('shell.size', 'shellSize', sh.size);
    add('insertCode', 'insertCode', conn.insertCode);
    add('shell.insert', 'insert', sh.insert);
    add('shell.arrangement', 'insert', sh.arrangement);
    add('shell.insertCode', 'insertCode', sh.insertCode);

    if (entry && typeof entry === 'object') {
      const es = entry.shell || {};
      if (isFilled(es.style) && String(sh.style || '').trim() === String(es.style).trim()) {
        add('shell.style', 'shellStyle', sh.style);
      }
      if (isFilled(entry.insertFamily) &&
        String(conn.insertFamily || '').trim() === String(entry.insertFamily).trim()) {
        add('insertFamily', 'insertFamily', conn.insertFamily);
      }

      /* Kütle, aynı ölçütle (bkz. başlık). BOŞ METNE DEĞİL null'A çekilir:
       * core/mass.js için null "BİLİNMİYOR"dur ve 0'dan (ağırlıksız parça)
       * AYRI bir durumdur; '' yazmak sayı bekleyen tarafta alanı bozar ve
       * "kütlesi bilinmeyen kalem" sayımını da kaçırırdı. `clear` alanı tam
       * bunun için var — uygulayan taraf (core/schema.js applyClear) varsayılan
       * boş metin yerine burada yazan değeri kullanır. */
      const em = Number(entry.massG);
      if (entry.massG != null && entry.massG !== '' && isFinite(em) &&
        conn.massG != null && Number(conn.massG) === em) {
        out.push({ key: 'massG', tr: L('cf.fld.massG'), value: String(conn.massG), clear: null });
      }
    }
    return out;
  }

  /* ================= pinCountLimits ================= */

  /* Pin sayısı alanının sınırları.
   * -> { min, max, step, snap, fixed, hardMin, hardMax, reason }
   *
   * fixed=true iken min=max'tır ve arayüz alanı KİLİTLER; ama hardMin/hardMax
   * (şemanın mutlak sınırları) yine verilir. Gerekçe: kilit bir DUVAR değil,
   * bir UYARIDIR — kullanıcı "bağı kopar ve yine de değiştir" diyebilmelidir,
   * yoksa 9 pinli bir D-Sub kaydı seçen kullanıcı o konektörü bir daha asla
   * değiştiremez ve tek çıkışı konektörü silip yeniden çizmek olurdu.
   *
   * snap: kaydın tipik kavite sayıları. Kanvastaki +/− düğmeleri bu sayılara
   * atlayabilsin diye verilir — dairesel konektörde 10'dan 11'e değil 13'e
   * gitmek gerçek dünyada olan şeydir.
   */
  function pinCountLimits(conn, entry) {
    if ((entry === undefined || entry === null) && conn && conn.libraryId) {
      entry = lookupEntry(conn.libraryId);
    }
    const base = {
      min: MIN_PINS, max: MAX_PINS, step: 1, snap: [], fixed: false,
      hardMin: MIN_PINS, hardMax: MAX_PINS, reason: ''
    };

    const fixed = fixedOf(entry);
    if (fixed != null) {
      return Object.assign(base, {
        min: fixed, max: fixed, snap: [fixed], fixed: true,
        reason: 'Bu kütüphane kaydı sabit ' + fixed + ' kaviteli bir parçayı ' +
          'tanımlıyor; pin sayısı ancak kütüphane bağı koparılarak değiştirilebilir.'
      });
    }

    const common = numList(entry && entry.commonPinCounts);
    if (common.length) {
      return Object.assign(base, {
        min: MIN_PINS, max: MAX_PINS, snap: common,
        reason: 'Kaydın tipik kavite sayıları: ' + common.join(', ') +
          '. Arada bir değer seçilebilir; kayıtta yazmadığı için "tipik değil" ' +
          'olarak işaretlenir.'
      });
    }

    /* Kayıt yok ya da pin sayısı bilgisi yok -> ŞEMANIN sınırları.
     * Uydurma bir üst sınır (ör. 128) koymak, gerçekten 200 kaviteli bir
     * konektör çizen kullanıcıyı sebepsiz durdururdu; alt sınır 1'dir çünkü
     * tek kaviteli konektör (koaksiyel) gerçek bir parçadır. */
    return Object.assign(base, {
      reason: entry
        ? 'Kayıtta pin sayısı bilgisi olmadığı için sınır konmadı; şemanın ' +
          'sınırları geçerli (' + MIN_PINS + '–' + MAX_PINS + ').'
        : 'Kütüphane kaydı yok; şemanın sınırları geçerli (' + MIN_PINS + '–' + MAX_PINS + ').'
    });
  }

  /* ================= pinCountChange ================= */

  function lookupEntry(id) {
    if (!isFilled(id)) return null;
    if (typeof window === 'undefined' || !window.HLibrary || !HLibrary.findById) return null;
    try { return HLibrary.findById(id); } catch (e) { return null; }
  }

  /* Kablo denetimi için proje durumu.
   *
   * Sözleşmedeki imza (conn, newCount, entry) state TAŞIMAZ; kablolar ise
   * state.wires içindedir. Bu yüzden state 4. argümandan (opts.state) alınır,
   * verilmemişse kabuk üzerinden (HApp.getState) DENENİR.
   *
   * NEDEN "denenir" ve NEDEN bulunamayınca sessizce "kablo yok" DENMEZ:
   * denetim yapılamadığında `wiredKnown` false döner. "Baktım, kablo yok" ile
   * "bakamadım" aynı şey değildir; ikincisini birincisi gibi raporlamak,
   * kullanıcının çizdiği bağlantıyı onay almadan sildirir. */
  function resolveState(opts) {
    if (opts && opts.state) return opts.state;
    if (typeof window !== 'undefined' && window.HApp && HApp.getState) {
      try { return HApp.getState(); } catch (e) { return null; }
    }
    return null;
  }

  function wiresAt(state, connId, pinId) {
    if (!state || !Array.isArray(state.wires)) return 0;
    if (typeof window !== 'undefined' && window.HSchema && HSchema.wiresAtPin) {
      return HSchema.wiresAtPin(state, 'connector', connId, pinId).length;
    }
    return state.wires.filter((w) =>
      (w.endA && w.endA.kind === 'connector' && w.endA.refId === connId && w.endA.pinId === pinId) ||
      (w.endB && w.endB.kind === 'connector' && w.endB.refId === connId && w.endB.pinId === pinId)).length;
  }

  function pinLabels(list) {
    return list.map((p) => p.num || ('#' + (p.index + 1))).join(', ');
  }

  /* Pin sayısı değişiminin SONUCU — hiçbir şey değiştirmeden.
   *
   * pinCountChange(conn, newCount, entry, opts)
   *   entry : kütüphane kaydı. undefined/null verilirse conn.libraryId
   *           üzerinden ARANIR (arayüzün kaydı ayrıca çözmesi gerekmesin diye).
   *   opts  : { state }  kablo denetimi için proje durumu (bkz. resolveState)
   *
   * -> {
   *      allowed      değişim yapılabilir mi (sınır dışı / bozuk girdi -> false)
   *      from, to     eski / yeni sinyal pini sayısı
   *      fit, reason  yeni sayının kütüphane kaydına uyumu
   *      detach       kütüphane bağı kopmalı mı  (yalnızca fit==='mismatch')
   *      clearedFields bağ koparsa temizlenecek alanlar (bkz. detachPlan)
   *      lostPins     azaltmada silinecek pinler [{id,num,index,signal}]
   *      wiredLost    silinecek pinlerden KABLOSU OLANLAR (+ wireCount)
   *      wiredKnown   kablo denetimi YAPILABİLDİ mi (false ise wiredLost boş
   *                   olması "kablo yok" demek DEĞİLDİR)
   *      warning      kullanıcıya gösterilecek tek cümle Türkçe uyarı | null
   *    }
   */
  function pinCountChange(conn, newCount, entry, opts) {
    const out = {
      allowed: false, from: 0, to: 0,
      fit: 'unknown', reason: '', detach: false, clearedFields: [],
      lostPins: [], wiredLost: [], wiredKnown: false, warning: null
    };

    if (!conn || typeof conn !== 'object') {
      out.warning = 'Konektör okunamadı; pin sayısı değiştirilemez.';
      return out;
    }
    const sig = signalPinsOf(conn);
    out.from = sig.length;

    const to = Math.floor(Number(newCount));
    out.to = isFinite(to) ? to : 0;
    if (!isFinite(to)) {
      out.warning = 'Pin sayısı bir sayı olmalıdır.';
      return out;
    }
    if (to < MIN_PINS || to > MAX_PINS) {
      out.warning = 'Pin sayısı ' + MIN_PINS + ' ile ' + MAX_PINS + ' arasında olmalıdır.';
      return out;
    }
    out.allowed = true;

    if (entry === undefined || entry === null) entry = lookupEntry(conn.libraryId);

    /* Uyum yalnızca BAĞLI konektör için anlamlıdır. Bağ yoksa kayıt da yoktur;
     * 'unknown' döner ve hiçbir şey kopmaz. */
    if (entry) {
      const f = fitFor(entry, to);
      out.fit = f.fit;
      out.reason = f.reason;
      /* Bağ YALNIZCA açık uyumsuzlukta kopar — gerekçesi dosya başında. */
      if (isFilled(conn.libraryId) && f.fit === 'mismatch') {
        out.detach = true;
        out.clearedFields = detachPlan(conn, entry);
      }
    } else {
      out.reason = isFilled(conn.libraryId)
        ? 'Konektörün bağlı olduğu kütüphane kaydı bulunamadı; uyum değerlendirilemedi.'
        : 'Konektör bir kütüphane kaydına bağlı değil.';
    }

    if (to < sig.length) {
      const lost = sig.slice(to);
      out.lostPins = lost.map((p) => ({
        id: p.id, num: p.num, index: p.index, signal: p.signal || ''
      }));
      const state = resolveState(opts);
      if (state) {
        out.wiredKnown = true;
        out.wiredLost = out.lostPins
          .map((p) => Object.assign({}, p, { wireCount: wiresAt(state, conn.id, p.id) }))
          .filter((p) => p.wireCount > 0);
      }
    }

    out.warning = buildWarning(conn, out);
    return out;
  }

  /* Tek cümlelik Türkçe uyarı. Makine tarafı (lostPins / wiredLost /
   * clearedFields) ayrıntıyı zaten taşır; bu cümle kullanıcının onay
   * kutusunda okuyacağı şeydir, o yüzden EN AĞIR sonuçla başlar. */
  function buildWarning(conn, r) {
    if (!r.allowed) return r.warning;
    if (r.to === r.from && !r.detach) return null;

    const who = (conn.refDes ? conn.refDes + ': ' : '');
    const parts = [];

    if (r.wiredLost.length) {
      parts.push('silinecek ' + r.lostPins.length + ' pinden ' + r.wiredLost.length +
        ' tanesinde KABLO BAĞLI (' + pinLabels(r.wiredLost) + ')');
    } else if (r.lostPins.length && !r.wiredKnown) {
      parts.push('sondan ' + r.lostPins.length + ' pin silinecek ve bu pinlerde ' +
        'kablo olup olmadığı DENETLENEMEDİ');
    } else if (r.lostPins.length) {
      parts.push('sondan ' + r.lostPins.length + ' pin silinecek (' +
        pinLabels(r.lostPins) + ')');
    }

    if (r.detach) {
      parts.push('yeni pin sayısı kütüphane kaydına uymadığı için bağ kopacak ve ' +
        r.clearedFields.map((f) => f.tr).join(', ') + ' temizlenecek');
    }

    if (!parts.length) return null;
    return who + 'pin sayısı ' + r.from + ' -> ' + r.to + ' yapılırsa ' +
      parts.join(', ayrıca ') + '.';
  }

  /* ================= applyPlan =================
   *
   * "Bu kütüphane kaydı bu konektöre uygulanırsa pin sayısı NE OLMALI?"
   *
   *   applyPlan(conn, entry, opts) -> {
   *     pinCount     KARAR: uygulanacak sinyal pini sayısı. Karar YOKSA null.
   *     needsResize  pinCount kararı mevcut sayıdan farklı mı
   *     fixed        hedef `fixedPinCount`tan mı geldi (yani tartışılmaz mı)
   *     ask          kullanıcıya SORULMALI mı (çok seçenekli kayıt)
   *     options      sorulacaksa seçenekler (kaydın tipik kavite sayıları)
   *     from, to     mevcut / hedef sayı (karar yoksa to === from)
   *     lostPins     azaltmada silinecek pinler
   *     wiredLost    o pinlerden KABLOSU OLANLAR — veri kaybı kapısının girdisi
   *     wiredKnown   kablo denetimi yapılabildi mi
   *     warning      kullanıcıya gösterilecek Türkçe cümle | null
   *     reason       kararın (ya da kararsızlığın) gerekçesi
   *   }
   *
   * ============ NEDEN BU FONKSİYON VAR ============
   * data/library.js applyToConnector, kayıtta `fixedPinCount` varsa
   * HSchema.resizeConnectorPins'i DOĞRUDAN çağırıyor: pin sayısı değişiyor ama
   * VERİ KAYBI KAPISI ATLANIYOR — 25 pinli, kabloları çizilmiş bir konektöre
   * D-Sub 9 uygulandığında 16 pin ve onların kabloları hiçbir şey sorulmadan
   * gidiyor. Kayıtta yalnızca `commonPinCounts` varsa ise TERSİ oluyor: hiçbir
   * şey değişmiyor, 4 pinli konektör 9 kaviteli bir parça numarasını üstünde
   * taşıyor. İkisi de aynı sessiz yalanın iki yüzü: parça numarası ile şema
   * birbirini yalanlıyor.
   *
   * Bu fonksiyon KARARI verir, uygulamayı DEĞİL. Uygulayan taraf yine
   * HSchema.setPinCount'tur; kapı orada kurulu ve burada YENİDEN YAZILMADI —
   * `pinCountChange` çağrılarak aynı kapının raporu alınır. İki ayrı kapı
   * olsaydı biri "kablo var" derken öteki sessiz kalırdı.
   *
   * ============ NE ZAMAN KARAR VERİLİR, NE ZAMAN SORULUR ============
   *   fixedPinCount           -> KARAR. Kayıt "ben tam bu kadar kaviteliyim"
   *                              diyor; başka bir sayı zaten o parça numarası
   *                              değildir. Sormak, tek cevabı olan bir soruyu
   *                              sormaktır.
   *   commonPinCounts tek     -> KARAR. Kayıt yalnızca o hâl için yazılmış
   *                              (denetçinin "Kütüphaneye Ekle" düğmesi tam
   *                              böyle kayıt üretir).
   *   commonPinCounts çok +
   *   mevcut sayı listede     -> KARAR YOK ama SORU DA YOK: kayıt konektörün
   *                              şu anki kavite sayısını zaten tanıyor.
   *                              Değiştirmek, kullanıcının seçmediği bir düzeni
   *                              dayatmak olurdu.
   *   commonPinCounts çok +
   *   mevcut sayı listede yok -> SORULUR. 3, 6, 8, 10, 13… arasından hangisinin
   *                              istendiğini bu modül BİLEMEZ; "en yakını" gibi
   *                              bir tahmin, 55 kaviteli bir parça numarasını
   *                              66 kaviteli bir şemaya yapıştırabilir.
   *   pin sayısı bilgisi yok  -> KARAR YOK, SORU YOK. Susan kayıt hiçbir şey
   *                              istememiştir (dosya başındaki duruş).
   */
  function applyPlan(conn, entry, opts) {
    const out = {
      pinCount: null, needsResize: false, fixed: false, ask: false, options: [],
      from: 0, to: 0, lostPins: [], wiredLost: [], wiredKnown: false,
      warning: null, reason: ''
    };

    if (!conn || typeof conn !== 'object') {
      out.warning = 'Konektör okunamadı; kayıt uygulanamaz.';
      out.reason = out.warning;
      return out;
    }
    out.from = signalPinsOf(conn).length;
    out.to = out.from;

    if (!entry || typeof entry !== 'object') {
      out.reason = 'Kütüphane kaydı okunamadı; pin sayısına dokunulmaz.';
      return out;
    }

    const fixed = fixedOf(entry);
    const common = numList(entry.commonPinCounts);

    if (fixed != null) {
      out.fixed = true;
      out.pinCount = fixed;
      out.reason = 'Kayıt sabit ' + fixed + ' kaviteli bir parçayı tanımlıyor; ' +
        'başka bir pin sayısı bu parça numarası değildir.';
    } else if (common.length === 1) {
      out.pinCount = common[0];
      out.reason = 'Kayıt yalnızca ' + common[0] + ' pinli hâl için yazılmış.';
    } else if (common.length > 1) {
      if (common.indexOf(out.from) >= 0) {
        /* Kayıt mevcut sayıyı zaten tanıyor: değiştirilecek bir şey yok. */
        out.pinCount = out.from;
        out.reason = out.from + ' pin, bu kaydın tipik kavite sayılarından biri (' +
          common.join(', ') + '); pin sayısı değişmiyor.';
      } else {
        out.ask = true;
        out.options = common;
        out.reason = 'Kayıt birden çok kavite sayısı tanıyor (' + common.join(', ') +
          '); hangisinin isteneceğine bu modül KARAR VEREMEZ, kullanıcıya sorulmalıdır.';
        out.warning = 'Bu kayıt ' + common.join(', ') + ' kaviteli hâllerde üretiliyor. ' +
          'Konektör şu an ' + out.from + ' pinli; hangi kavite sayısı isteniyor?';
      }
    } else {
      out.reason = 'Kayıtta pin sayısı bilgisi yok; pin sayısına DOKUNULMAZ ' +
        '(bilgi eksikliği, değiştirme emri değildir).';
    }

    if (out.pinCount == null || out.pinCount === out.from) return out;

    out.needsResize = true;
    out.to = out.pinCount;

    /* VERİ KAYBI KAPISI BURADA YENİDEN YAZILMAZ: mevcut rapor çağrılır.
     * Kapının kuralı (kablolu pin siliniyorsa onay şart) tek yerde durur;
     * ikinci bir kopya, kural değiştiğinde birinin güncellenmemesi demektir. */
    const chg = pinCountChange(conn, out.pinCount, entry, opts);
    out.lostPins = chg.lostPins;
    out.wiredLost = chg.wiredLost;
    out.wiredKnown = chg.wiredKnown;
    out.warning = chg.warning;
    return out;
  }

  /* ================= ÇOKLU SEÇİMDE TOPLU DÜZENLEME =================
   *
   * NEDEN BU DOSYADA (saf mantık modülünde)
   *   "Beş konektörün cinsiyeti ortak mı, karışık mı" sorusu bir OKUMA
   *   sorusudur ve cevabı arayüzden bağımsızdır. DOM'un içine gömülseydi
   *   test edilemezdi; bu bölümün ASIL amacı ise tam olarak test edilmek:
   *   sessiz ezme (karışık alanın ilkinin değeriyle doldurulup kaydedilmesi)
   *   ekrana bakarak fark edilmesi en zor hatalardan biridir.
   *
   * SAFLIK KORUNUYOR: burada hiçbir şey YAZILMAZ. bulkPlan "şunlar
   * yazılacak" diyen bir liste döndürür; yazan taraf ui/inspector.js'tir
   * (tek onChange -> tek Ctrl+Z, gerekçesi orada).
   *
   * ================== KARIŞIK DEĞER GÖSTERİLMEZ ==================
   * bulkRead karışık alanda `value: null` döndürür — İLKİNİN DEĞERİNİ ASLA
   * DÖNDÜRMEZ. Gerekçe: kullanıcı dokunmadığı bir alanda bir değer görürse
   * onu "hepsinin değeri" sanır; kaydederken o alan da yazılır ve diğer dördün
   * verisi sessizce ezilir. `mixed: true`, "sana söyleyemem" demektir ve
   * bilinçli olarak boş bir kutuya karşılık gelir.
   */

  /* Nokta yolu okuma/yazma — 'accessories.backshell.type' gibi alanlar için. */
  function readPath(obj, path) {
    return String(path).split('.').reduce((x, k) => (x == null ? x : x[k]), obj);
  }

  /* Alanın karşılaştırma anahtarı. null / undefined / '' AYNI kovaya girer:
   * ekranda üçü de "boş" görünür, farklıymış gibi "karışık" demek kullanıcıya
   * olmayan bir fark bildirmek olurdu. Sayılar metne çevrilir (12 ile "12"
   * aynı kütledir). */
  function bulkKey(v) {
    if (v == null) return '';
    return String(v).trim();
  }

  /* Toplu düzenlenebilir alanlar — VARLIK TÜRÜNE GÖRE.
   *
   * NEDEN TÜRE GÖRE, "ortak alanların kesişimi" DEĞİL: konektör + terminal
   * seçiminde kesişim yalnızca kütle ve stok numarasına inerdi; kullanıcı
   * panelin asıl geldiği alanları (cinsiyet, backshell) hiç göremezdi ve
   * gördüğü şeyin neden bu kadar az olduğunu da anlayamazdı. Tür tür gruplamak
   * her alanı TEK bir gruba bağlar: bir yazının hangi varlıklara gittiği
   * tartışmasızdır.
   *
   *   type: 'select' -> optionsKey, HSchema üzerindeki liste adıdır
   *         'text'   -> düz metin
   *         'mass'   -> kütle: boş = null (BİLİNMİYOR, sıfır değil), negatif REDDEDİLİR
   *   side: uygulayan tarafın ek olarak yapması gereken iş (bkz. inspector). */
  const BULK_FIELDS = {
    connector: [
      { id: 'gender', trKey: 'cf.bulk.gender', path: 'gender', type: 'select', optionsKey: 'GENDERS',
        side: 'contactType',
        hintKey: 'cf.bulk.gender.hint' },
      { id: 'backshell', trKey: 'cf.bulk.backshell', path: 'accessories.backshell.type',
        type: 'select', optionsKey: 'BACKSHELL_TYPES', side: 'backshell',
        hintKey: 'cf.bulk.backshell.hint' },
      { id: 'boot', trKey: 'cf.bulk.boot', path: 'accessories.boot.type',
        type: 'select', optionsKey: 'BOOT_TYPES' },
      { id: 'mountType', trKey: 'cf.bulk.mountType', path: 'mountType', type: 'select', optionsKey: 'MOUNT_TYPES' },
      { id: 'massG', trKey: 'cf.bulk.massG', path: 'massG', type: 'mass' },
      { id: 'manufacturer', trKey: 'cf.bulk.manufacturer', path: 'manufacturer', type: 'text' },
      { id: 'ehsimStockNo', trKey: 'cf.bulk.stockNo', path: 'ehsimStockNo', type: 'text' }
    ],
    terminal: [
      { id: 'type', trKey: 'cf.bulk.terminalType', path: 'type', type: 'select', optionsKey: 'TERMINAL_TYPES' },
      { id: 'massG', trKey: 'cf.bulk.massG', path: 'massG', type: 'mass' },
      { id: 'manufacturer', trKey: 'cf.bulk.manufacturer', path: 'manufacturer', type: 'text' },
      { id: 'ehsimStockNo', trKey: 'cf.bulk.stockNo', path: 'ehsimStockNo', type: 'text' }
    ],
    node: [
      { id: 'type', trKey: 'cf.bulk.nodeType', path: 'type', type: 'select', optionsKey: 'NODE_TYPES' },
      { id: 'massG', trKey: 'cf.bulk.massG', path: 'massG', type: 'mass' },
      { id: 'ehsimStockNo', trKey: 'cf.bulk.stockNo', path: 'ehsimStockNo', type: 'text' }
    ],
    component: [
      { id: 'massG', trKey: 'cf.bulk.massG', path: 'massG', type: 'mass' },
      { id: 'manufacturer', trKey: 'cf.bulk.manufacturer', path: 'manufacturer', type: 'text' },
      { id: 'ehsimStockNo', trKey: 'cf.bulk.stockNo', path: 'ehsimStockNo', type: 'text' }
    ]
  };

  /* Etiketler ÇAĞRI ANINDA çözülür, tabloda değil: tablo modül yüklenirken
   * bir kez kurulur, dil ise sonradan değişir. Tabloda çözseydik dil
   * değiştiren kullanıcı eski dilin etiketlerini görmeye devam ederdi.
   * Çağıran taraf .tr / .hint okumaya devam eder; imza korunuyor. */
  function bulkFields(kind) {
    return (BULK_FIELDS[kind] || []).map((f) => {
      const o = {};
      Object.keys(f).forEach((k) => { o[k] = f[k]; });
      o.tr = L(f.trKey);
      if (f.hintKey) o.hint = L(f.hintKey);
      return o;
    });
  }

  /* Seçili varlıkların her alandaki durumu.
   * -> { fieldId: { mixed, value, filled, count } }
   *
   *   mixed=true  -> DEĞER VERİLMEZ (value: null). Bkz. bölüm başlığı.
   *   mixed=false -> value ortak değerdir (hepsi boşsa null). */
  function bulkRead(entities, kind) {
    const list = Array.isArray(entities) ? entities.filter(Boolean) : [];
    const out = {};
    bulkFields(kind).forEach((f) => {
      const st = { mixed: false, value: null, filled: 0, count: list.length };
      if (!list.length) { out[f.id] = st; return; }
      let key = null, first = true, raw = null;
      list.forEach((e) => {
        const v = readPath(e, f.path);
        const k = bulkKey(v);
        if (k !== '') st.filled++;
        if (first) { key = k; raw = v; first = false; }
        else if (k !== key) st.mixed = true;
      });
      /* Ortak değer YALNIZCA karışık değilken verilir. */
      st.value = st.mixed ? null : (bulkKey(raw) === '' ? null : raw);
      out[f.id] = st;
    });
    return out;
  }

  /* Toplu düzenlemenin YAZMA LİSTESİ.
   *
   *   bulkPlan(entities, kind, edits) -> {
   *     writes    [{ entity, refDes, field, tr, path, from, to, side }]
   *     counts    { fieldId: yazılacak varlık sayısı }
   *     fields    dokunulan alanların kimlikleri
   *     rejected  [{ field, tr, value, reason }]  geçersiz giriş (ör. negatif kütle)
   *     total     yazılacak varlık-alan çifti sayısı
   *   }
   *
   * `edits` YALNIZCA DOKUNULAN alanları taşır: panelin AÇILMASI hiçbir alanı
   * edits'e sokmaz, dolayısıyla hiçbir şey yazılmaz. Reddedilen alternatif —
   * "panelin bütün alanlarını oku, değişenleri bul": karışık bir alan boş
   * görünür, boş değer de geçerli bir değerdir (kütlede "bilinmiyor", metinde
   * "silinsin"); ayrım yapılamaz ve dokunulmamış alan kaydederken herkesin
   * verisini boşaltırdı.
   *
   * Değeri ZATEN AYNI olan varlık listeye GİRMEZ: yazılmayan bir yazıyı
   * "3 öğeye uygulandı" diye saymak, kullanıcıya olmamış bir işi bildirmektir.
   */
  function bulkPlan(entities, kind, edits) {
    const list = Array.isArray(entities) ? entities.filter(Boolean) : [];
    const defs = bulkFields(kind);
    const out = { writes: [], counts: {}, fields: [], rejected: [], total: 0 };
    if (!edits || typeof edits !== 'object') return out;

    defs.forEach((f) => {
      if (!Object.prototype.hasOwnProperty.call(edits, f.id)) return;   // DOKUNULMADI
      let val = edits[f.id];

      if (f.type === 'mass') {
        /* Boş = BİLİNMİYOR (null), sıfır DEĞİL — core/mass.js'in duruşu. */
        if (val === '' || val == null) val = null;
        else {
          const n = Number(val);
          if (!isFinite(n) || n < 0) {
            out.rejected.push({
              field: f.id, tr: f.tr, value: val,
              reason: 'Kütle negatif ya da sayı olmayan bir değer olamaz; alan yazılmadı.'
            });
            return;
          }
          val = n;
        }
      } else if (val == null) {
        val = '';
      }

      out.fields.push(f.id);
      out.counts[f.id] = 0;
      list.forEach((e) => {
        const from = readPath(e, f.path);
        if (bulkKey(from) === bulkKey(val)) return;   // zaten aynı; yazı değil
        out.writes.push({
          entity: e, refDes: e.refDes || '', field: f.id, tr: f.tr,
          path: f.path, from: from, to: val, side: f.side || null
        });
        out.counts[f.id]++;
        out.total++;
      });
    });
    return out;
  }

  /* ================= PİN ADLARINI YAPIŞTIRMA =================
   *
   *   pinPastePlan(conn, text, opts) -> önizleme (hiçbir şey yazılmaz)
   *     opts.field : 'signal' (varsayılan) | 'num'
   *
   * ============ SATIR VE SÜTUN AYRACI ============
   * SATIR ayracı yeni satırdır. Bir satır içinde SEKME ve NOKTALI VİRGÜL
   * SÜTUN ayracı sayılır ve YALNIZCA İLK SÜTUN alınır: Excel'den çok sütunlu
   * bir seçim kopyalandığında sütunlar sekmeyle gelir ve kullanıcının istediği
   * neredeyse her zaman ilk sütundur.
   *
   * VİRGÜL BİLEREK AYRAÇ DEĞİLDİR: sinyal adları virgül içerebilir
   * ("28V, RTN" gibi bir açıklama) ve virgülü ayraç saymak o adı sessizce
   * yarım keserdi. Sekme ile noktalı virgül metinsel bir ad içinde pratikte
   * bulunmaz; virgül bulunur.
   *
   * ============ SONDAKİ BOŞ SATIRLAR ATILIR, ARADAKİLER ATILMAZ ============
   * Excel kopyası sonda bir boş satır bırakır; onu "bu pini atla" saymak,
   * hiç istenmemiş bir atlama üretirdi. ARADAKİ boş satır ise kullanıcının
   * bilerek boş bıraktığı bir hücredir.
   *
   * ============ BOŞ SATIR = ATLA, BOŞALT DEĞİL ============
   * Boş bir satır o pine DOKUNMAZ; mevcut adı OLDUĞU GİBİ KALIR. Boşaltma
   * anlamı verilseydi, Excel'de doldurulmamış tek bir hücre kullanıcının
   * elle yazdığı adı silerdi ve bu kayıp önizlemede "değişiklik yok" gibi
   * görünürdü. Silmek isteyen kullanıcı pini tek tek temizleyebilir; bu,
   * yapıştırmanın işi değildir.
   *
   * ============ FAZLA / EKSİK SATIR ============
   * Satır sayısı pin sayısından FAZLAysa fazlası YOK SAYILIR ve sayısı
   * raporlanır (sessizce atmak, 61 pinlik bir listeden 4 satırın kaybolduğunu
   * gizlerdi). AZSA kalan pinlere DOKUNULMAZ — boşaltılmaz.
   *
   * Gövde (SH) pini hedef DEĞİLDİR: o bir kavite değil, gövde bağlantısıdır ve
   * pin sayısına da dahil değildir (bkz. HSchema.signalPins).
   */
  function pasteRows(text) {
    if (text == null) return [];
    const lines = String(text).replace(/\r\n?/g, '\n').split('\n');
    while (lines.length && lines[lines.length - 1].trim() === '') lines.pop();
    return lines.map((l) => String(l).split(/[\t;]/)[0].trim());
  }

  function pinPastePlan(conn, text, opts) {
    const field = (opts && opts.field === 'num') ? 'num' : 'signal';
    const out = {
      ok: false, field: field, rows: [], targets: [],
      writes: 0, skips: 0, same: 0, overwrites: [],
      extraRows: 0, untouchedPins: 0, pinCount: 0, warning: null, summary: ''
    };
    if (!conn || !Array.isArray(conn.pins)) {
      out.warning = 'Konektör okunamadı; yapıştırma yapılamaz.';
      return out;
    }
    const pins = signalPinsOf(conn);
    out.pinCount = pins.length;

    const rows = pasteRows(text);
    out.rows = rows;
    if (!rows.length) {
      out.warning = 'Yapıştırılan metinde satır yok; yapılacak bir şey bulunamadı.';
      return out;
    }

    out.ok = true;
    out.extraRows = Math.max(0, rows.length - pins.length);
    out.untouchedPins = Math.max(0, pins.length - rows.length);

    const n = Math.min(rows.length, pins.length);
    for (let i = 0; i < n; i++) {
      const p = pins[i];
      const cur = p[field] == null ? '' : String(p[field]);
      const val = rows[i];
      let action;
      if (val === '') action = 'skip';            // boş satır: DOKUNMA
      else if (val === cur) action = 'same';      // aynı değer: yazı değil
      else action = 'write';

      if (action === 'write') {
        out.writes++;
        /* EZİLECEK adlar ayrıca listelenir: 61 pinlik bir ezme geri
         * alınabilir olsa bile şaşırtıcıdır; kullanıcı NEYİ kaybedeceğini
         * onaydan ÖNCE görmelidir. */
        if (cur !== '') {
          out.overwrites.push({
            pinId: p.id, index: i, num: p.num || ('#' + (i + 1)), from: cur, to: val
          });
        }
      } else if (action === 'skip') out.skips++;
      else out.same++;

      out.targets.push({
        pinId: p.id, index: i, num: p.num || ('#' + (i + 1)),
        current: cur, next: val, action: action
      });
    }

    out.summary = pasteSummary(out, field);
    return out;
  }

  function pasteSummary(r, field) {
    const what = field === 'num' ? 'pin etiketi' : 'sinyal adı';
    const parts = [];
    parts.push(r.rows.length + ' satır okundu; ' + r.writes + ' pinin ' + what + ' yazılacak');
    if (r.overwrites.length) {
      parts.push(r.overwrites.length + ' pinin MEVCUT adı EZİLECEK (' +
        r.overwrites.slice(0, 6).map((o) => o.num + ': "' + o.from + '" → "' + o.to + '"').join(', ') +
        (r.overwrites.length > 6 ? ', …' : '') + ')');
    }
    if (r.same) parts.push(r.same + ' pinde değer zaten aynı');
    if (r.skips) parts.push(r.skips + ' satır BOŞ olduğu için o pinler ATLANACAK (adları silinmez)');
    if (r.extraRows) parts.push('satır sayısı pin sayısından fazla: son ' + r.extraRows + ' satır YOK SAYILACAK');
    if (r.untouchedPins) parts.push('satır sayısı pin sayısından az: son ' + r.untouchedPins + ' pine DOKUNULMAYACAK (boşaltılmaz)');
    return parts.join('; ') + '.';
  }

  /* ================= Sözlük =================
   * Bu modülün metinleri BURADA durur, ui/inspector.js'te değil: uyum
   * dereceleri ve toplu düzenleme alanları bu modülün kavramlarıdır ve iki
   * ekranda (denetçi + kanvas kütüphane menüsü) aynı adı taşımalıdır. Metni
   * çağıran ekrana koymak, aynı dereceye iki ad verilmesine yol açardı —
   * ui/diagram.js'te bir süre öyle oldu.
   *
   * 'cf.fld.*' pin sayısı değişince KOPAN BAĞDA silinecek alanların adıdır;
   * kullanıcının veri kaybını onayladığı yerde okunur. */
  if (window.HI18n && window.HI18n.register) {
    window.HI18n.register({
      tr: {
        'cf.fit.exact': 'Tam uyum',
        'cf.fit.common': 'Tipik kavite sayısı',
        'cf.fit.range': 'Aile destekliyor (tipik değil)',
        'cf.fit.unknown': 'Pin sayısı bilgisi yok',
        'cf.fit.mismatch': 'Bu pin sayısını desteklemiyor',

        'cf.bulk.gender': 'Cinsiyet',
        'cf.bulk.gender.hint': 'Kontak tipleri (pin / soket) de birlikte güncellenir.',
        'cf.bulk.backshell': 'Backshell Tipi',
        'cf.bulk.backshell.hint': 'EMI bandı ve gerilim azaltıcı bayrakları tipe göre tazelenir.',
        'cf.bulk.boot': 'Buşon (Boot) Tipi',
        'cf.bulk.mountType': 'Montaj Tipi',
        'cf.bulk.terminalType': 'Terminal Tipi',
        'cf.bulk.nodeType': 'Nokta Tipi',
        'cf.bulk.massG': 'Kütle (g)',
        'cf.bulk.manufacturer': 'Üretici',
        'cf.bulk.stockNo': 'EHSİM Stok No',

        'cf.fld.libEntry': 'Kütüphane Kaydı',
        'cf.fld.partNo': 'Parça Numarası',
        'cf.fld.stockNo': 'EHSİM Stok No',
        'cf.fld.shellSize': 'Gövde Boyutu (Shell Size)',
        'cf.fld.insertCode': 'Kavite Düzen Kodu',
        'cf.fld.insert': 'Kavite Düzeni',
        'cf.fld.shellStyle': 'Gövde Stili',
        'cf.fld.insertFamily': 'Insert Ailesi',
        'cf.fld.massG': 'Kütle (g)'
      },
      en: {
        'cf.fit.exact': 'Exact match',
        'cf.fit.common': 'Typical cavity count',
        'cf.fit.range': 'Family supports it (not typical)',
        'cf.fit.unknown': 'No pin-count data',
        'cf.fit.mismatch': 'Does not support this pin count',

        'cf.bulk.gender': 'Gender',
        'cf.bulk.gender.hint': 'Contact types (pin / socket) are updated together with it.',
        'cf.bulk.backshell': 'Backshell Type',
        'cf.bulk.backshell.hint': 'EMI band and strain-relief flags are refreshed to match the type.',
        'cf.bulk.boot': 'Boot Type',
        'cf.bulk.mountType': 'Mounting Type',
        'cf.bulk.terminalType': 'Terminal Type',
        'cf.bulk.nodeType': 'Node Type',
        'cf.bulk.massG': 'Mass (g)',
        'cf.bulk.manufacturer': 'Manufacturer',
        'cf.bulk.stockNo': 'EHSİM Stock No',

        'cf.fld.libEntry': 'Library Entry',
        'cf.fld.partNo': 'Part Number',
        'cf.fld.stockNo': 'EHSİM Stock No',
        'cf.fld.shellSize': 'Shell Size',
        'cf.fld.insertCode': 'Insert Arrangement Code',
        'cf.fld.insert': 'Insert Arrangement',
        'cf.fld.shellStyle': 'Shell Style',
        'cf.fld.insertFamily': 'Insert Family',
        'cf.fld.massG': 'Mass (g)'
      }
    });
  }

  window.HConnectorFit = {
    FIT_ORDER, FIT_KEY, fitLabelOf, MATCHING_FITS, MIN_PINS, MAX_PINS, BULK_FIELDS,
    fitFor, rankLibrary, pinCountChange, pinCountLimits, detachPlan,
    applyPlan, bulkFields, bulkRead, bulkPlan, pinPastePlan, pasteRows, readPath
  };
})();
