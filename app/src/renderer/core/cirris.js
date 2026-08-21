/* Harness Designer - Cirris süreklilik testi hesapları
 *
 * Saf hesap modülüdür: proje durumunu yalnızca OKUR, DOM'a dokunmaz.
 * Arayüzü ui/cirris.js'dedir.
 *
 *   HCirris.DEFAULTS              varsayılan parametreler
 *   HCirris.PARAM_DEFS            arayüzün alan üreteceği parametre tanımları
 *   HCirris.normalizeParams(p)    eksik / bozuk parametreleri varsayılana çeker
 *   HCirris.wireOhm(awg, mm)      tek kablonun 20 °C iletken direnci (Ω)
 *   HCirris.adapterMap(state, p)  adaptör / test noktası haritası + çakışmalar
 *   HCirris.componentTests(state) gömülü bileşen test parametreleri
 *   HCirris.analyze(state, p)     { params, nets, summary, adapters, components }
 *
 * ============================ UYARI ============================
 * Bu modül Cirris cihazına GİRDİ DOSYASI ÜRETMEZ. Kullanıcı hangi cihaz ve
 * yazılım sürümünü kullandığını bildirmedi; içe aktarma biçimini varsaymak
 * projenin "uydurma veri yok" kuralına aykırıdır. Buradaki değerler cihaz
 * arayüzüne ELLE girilecek ÖNERİLERDİR.
 * ===============================================================
 *
 * ============================ BETA =============================
 * BU ÖZELLİK BETA'DIR: buradaki hesaplar gerçek bir Cirris cihazında
 * DOĞRULANMAMIŞTIR ve çıktısı ÜRETİM TESTİNDE KULLANILMAMALIDIR.
 *
 * Neden bu not HESAP modülünde de duruyor: uyarının kullanıcıya ulaştığı üç
 * yol (sayfa afişi, indirme onayı, CSV başlığı + dosya adı) ui/cirris.js
 * içindedir — bkz. oradaki "BETA İŞARETLEMESİ" başlığı ve `BETA` sabiti.
 * Ama sayıları ÜRETEN yer burasıdır. Bu modülü okuyan ya da HCirris.analyze()
 * çağrısını başka bir yerde kullanmaya kalkan biri, arayüz katmanına hiç
 * bakmadan da durumu bilmelidir; aksi hâlde uyarı yalnızca bir arayüz
 * ayrıntısı sanılır ve yeni bir çağrı yolu açıldığında sessizce düşer.
 *
 * BETA'nın kapsamı: aşağıdaki formüller ve kaynak notları elle
 * doğrulanabilir durumdadır, gerekçeleri tek tek yazılmıştır. Doğrulanmamış
 * olan, sonucun GERÇEK BİR TEZGÂHTA ölçümle karşılaştırılmamış olmasıdır —
 * kâğıt üzerinde tutarlı bir sayı, sahada doğru limit demek değildir.
 * Bu not, üretilen değerler bir Cirris tezgâhında ölçümle karşılaştırılıp
 * doğrulanana kadar KALDIRILMAMALIDIR.
 * ===============================================================
 *
 *
 * ================= 1) DİRENÇ FORMÜLÜ =================
 *
 * Tek kablonun iletken direnci:
 *
 *     R20 [Ω] = ohmKm(AWG) [Ω/km] × lengthMm [mm] / 1 000 000
 *
 * ohmKm değerleri `data/wirespec.js` AWG_TABLE tablosundan gelir; masif
 * tavlanmış bakır, 20 °C, ρ = 0.017241 Ω·mm²/m (IEC 60228).
 * Elle doğrulama: AWG 22 → 52.96 Ω/km, 1 m = 1000 mm →
 *     52.96 × 1000 / 1e6 = 0.05296 Ω.
 *
 * Ağın ölçüme esas direnci, ağın kablo ÇİZGESİ üzerinde iki ERİŞİM NOKTASI
 * arasındaki yolun direncidir (tek kablonun direnci değil, yolun toplamı).
 * En kötü hâl alınır: erişim noktası çiftleri arasındaki EN YÜKSEK yol
 * direnci raporlanır, çünkü önerilecek üst limit hepsini kapsamalıdır.
 *
 *
 * ================= 2) DÜZELTMELER VE PAYLAR =================
 *
 * Aşağıdaki dört parametrenin her birinin NEREDEN geldiği açıkça yazılmıştır.
 * Hiçbiri "Cirris standardı" değildir; ikisi izlenebilir bir kaynağa dayanır,
 * biri açıkça mühendislik seçimidir, biri de VARSAYILAN OLARAK BOŞTUR.
 *
 * (a) strandFactor — örgü + kaplama düzeltmesi. Varsayılan 1.08.
 *     KAYNAK: `data/wirespec.js` dosyasının kendi kaynak notu:
 *     "Kalay/gümüş kaplı ÖRGÜ iletkende gerçek direnç kaplama ve örgü yatışı
 *     nedeniyle yaklaşık %3-8 DAHA YÜKSEKTİR." Üst limit önerisi muhafazakâr
 *     olmalı, bu yüzden aralığın EN KÖTÜ ucu (%8) alınmıştır. AWG tablosu
 *     masif iletken içindir; havacılık kabloları örgülüdür.
 *
 * (b) tolerancePct — ölçüm / imalat payı. Varsayılan %10.
 *     KAYNAK YOK — bu bir MÜHENDİSLİK SEÇİMİDİR, standarttan alınmamıştır.
 *     Gerekçe: (i) kesim uzunluğu toleransı — antetteki "Uzunluk Toleransı"
 *     alanı tipik olarak ±10 mm'dir, 300 mm'lik bir kabloda bu ≈ %3'tür;
 *     (ii) cihazın kendi ölçüm belirsizliği ve test kablosu / adaptör
 *     direncinin sıfırlama sonrası artığı. İkisi toplanıp yuvarlanmıştır.
 *     PROJENİZE UYARLAYIN — alan ayarlanabilir bırakılmıştır.
 *     NOT: `meta.lengthTolerance` serbest metin bir alandır ("±10" gibi);
 *     bilinçli olarak AYRIŞTIRILMAZ, çünkü biçimi garanti değildir.
 *
 * (c) contactMilliOhm — kontak başına direnç payı. VARSAYILAN: null (BOŞ).
 *     UYDURULMAMIŞTIR. Kıvırma ve ayrılabilir kontak direnci için elimizde
 *     doğrulanmış bir kaynak yoktur; MIL-DTL-39029 kontak direncini doğrudan
 *     ohm olarak değil, belirli bir test akımındaki MİLİVOLT DÜŞÜMÜ olarak
 *     şartlandırır. Bu yüzden değer boş bırakılır ve boşken ÜST LİMİT
 *     HESAPLANMAZ (limitOhm = null).
 *     Bu kasıtlıdır: kısa bir demette bakır direnci çok küçüktür (450 mm
 *     AWG 24 ≈ 0.038 Ω), kontak payı olmadan üretilecek limit gerçekçi
 *     olmayacak kadar dar kalır ve sahada TOPLU YANLIŞ RED üretir.
 *     NASIL DOLDURULUR: kullanacağınız kontağın veri sayfasındaki milivolt
 *     düşümünü test akımına bölün (hesap yöntemi örneği: 50 mV / 7.5 A =
 *     6.7 mΩ — bu bir ÖNERİ DEĞİL, yalnızca işlemin gösterimidir).
 *
 * (d) tempC — ölçüm ortam sıcaklığı. VARSAYILAN: null → DÜZELTME UYGULANMAZ.
 *     AWG tablosu 20 °C içindir. Değer girilirse standart bakır sıcaklık
 *     katsayısıyla düzeltilir:
 *         R_T = R_20 × (1 + α × (T − 20)),  α = 0.00393 1/°C
 *     α, tavlanmış standart bakır için 20 °C'deki yerleşik değerdir
 *     (IEC 60028 / %100 IACS). Tabloyu 25 °C'ye taşımak direnci ≈ %2 artırır.
 *
 * ÖNERİLEN ÜST LİMİT (Cirris süreklilik eşiği):
 *
 *     Rbakır = yolDirenci × strandFactor × sıcaklıkDüzeltmesi
 *     Rkontak = kontakSayısı × contactMilliOhm / 1000
 *     limit  = (Rbakır + Rkontak) × (1 + tolerancePct / 100)
 *
 * kontakSayısı: yol üzerindeki ayrılabilir / kıvrılmış birleşme sayısıdır —
 * yolun geçtiği konektör kaviteleri, terminaller, ek noktaları, birleşme ve
 * topraklama noktaları sayılır. Dallanma noktası SAYILMAZ (orada kontak
 * yoktur). Cihazın KENDİ test kablosu ve adaptörü sayılmaz; onlar ölçüm
 * öncesi sıfırlama (zeroing) ile giderilir.
 *
 *
 * ================= 3) NE ZAMAN SAYI ÜRETİLMEZ =================
 *
 *   - Ağda iki erişim noktası yoksa    → pathOhm = null (ölçülecek yol yok)
 *   - Yoldaki bir kablonun AWG ya da uzunluğu eksikse → pathOhm = null
 *   - contactMilliOhm boşsa            → limitOhm = null
 *   - Ağda hat üstü eleman bacağı varsa ve iki erişim noktası yoksa
 *       → limitOhm = null. Diyot / direnç / sigorta üzerinden yapılan ölçüm
 *         SAF İLETKEN DİRENCİ DEĞİLDİR; beklenen değer elemanın veri
 *         sayfasından gelir ve burada UYDURULMAZ.
 *
 * Ağ kurulumu `core/drc.js` içindeki union-find'ın AYNISIDIR (HDrc.nets):
 * pin düzeyinde birleşme, elemanın iki yakası ayrı ağ, dallanma noktası
 * birleştirilmez. Uç sınıflandırması da oradan gelir (HDrc.accessKind).
 *
 *
 * ================= 4) ADAPTÖR / TEST NOKTASI HARİTASI =================
 *
 * Cirris konektör adıyla ÇALIŞMAZ. Cihazın gördüğü tek adres kendi test
 * noktası numarasıdır: her konektör bir ADAPTÖRE takılır ve adaptörün her
 * kavitesi cihazda bir NOKTA NUMARASI taşır. Test programı `J1-A` diye değil
 * `adaptör 1, nokta 14` diye yazılır. Bu eşleme olmadan program elle yazılır.
 *
 * MODEL (`connector.testAdapter`, şema alanı):
 *
 *     connector.testAdapter = { adapterId: 'ADP-1', pointMap: { <pinId>: 14 } }
 *
 * Bir adaptörde BİRDEN ÇOK konektör bulunabilir (küçük konektörler çok gözlü
 * bir adaptör plakasını paylaşır); bu yüzden nokta numarası konektörde değil
 * ADAPTÖRDE benzersizdir. Alan bu modülde her zaman SAVUNMACI okunur: yoksa
 * ya da bozuksa varsayılan üretilir, hiçbir koşulda hata fırlatılmaz.
 *
 * NEDEN PROJE VERİSİ, tercih değil? (v2.11.0'daki direnç parametrelerinin
 * localStorage'a konmasıyla bilinçli olarak ZIT bir karardır.)
 *   - Harita bu kablajın KENDİ pinlerine atıf yapar (`pointMap` anahtarları
 *     yalnız bu projede var olan `pin.id` değerleridir). Başka projeye
 *     taşındığında hiçbir anlamı kalmaz; direnç parametreleri ise her projede
 *     aynı anlamı taşır.
 *   - Harita bir SAYI ÖNERİSİ değil, bir ADRES TABLOSUDUR: değişmesi üretilen
 *     test programının hangi teli ölçtüğünü değiştirir. Kaydedilmemiş bir
 *     düzenleme olarak işaretlenmesi DOĞRUDUR.
 *   - Test programı çizimin yanında yürüyen kontrollü bir belgedir. Harita
 *     localStorage'da dursaydı makine değişiminde sessizce kaybolur ve AYNI
 *     resim numarası için BAŞKA bir test programı üretilirdi.
 * Buna karşılık ADAPTÖRÜN KAÇ NOKTASI OLDUĞU tesis donanımına aittir, kablaja
 * değil: o değer parametre olarak localStorage'da tutulur (arayüz tarafı).
 *
 * OTOMATİK NUMARALANDIRMA KURALI (deterministik, çakışmasız):
 *   1. Konektörler adaptörlerine göre gruplanır. `adapterId` boşsa konektörün
 *      proje dizisindeki sırasından üretilir: 'ADP-1', 'ADP-2', … (varsayılan
 *      = her konektöre kendi adaptörü).
 *   2. Grup içinde konektörler proje dizisi sırasını, pinler `index` sırasını
 *      korur; gövde (SH) pini konektörün SONUNA alınır.
 *   3. ELLE girilmiş numaralar önce ayrılır ve ASLA değiştirilmez.
 *   4. Kalan pinlere 1'den başlayarak, elle ayrılmış numaralar ATLANARAK
 *      ardışık numara verilir.
 * Aynı girdi her zaman aynı çıktıyı üretir (hiçbir yerde Map/Set sırasına ya
 * da zamana bağlı seçim yoktur).
 *
 * BAĞLANMAMIŞ KAVİTELER DE NUMARALANIR. Cirris yalnız sürekliliği değil
 * İZOLASYONU da sınar: haritada olmayan bir kavite, oraya kaçmış bir teli
 * göremez. Bu yüzden konektörün bütün pinleri haritalanır.
 *
 * ÇAKIŞMA DENETİMİ (bu modülde raporlanır; `core/drc.js` bu turda bu ajanın
 * dosyası değildir, oraya kural EKLENMEZ):
 *   'nokta-cakismasi'   aynı adaptörde aynı numara iki pine verilmiş  (hata)
 *   'nokta-gecersiz'    haritadaki değer pozitif tam sayı değil       (hata)
 *   'kapasite-asimi'    numara / nokta sayısı adaptör kapasitesini aşıyor (hata)
 *   'nokta-eksik'       kısmen doldurulmuş haritada pin atlanmış      (uyarı)
 *   'adaptor-atanmamis' konektöre adaptör seçilmemiş, varsayılan kullanıldı (bilgi)
 *
 *
 * ================= 5) GÖMÜLÜ BİLEŞEN TEST PARAMETRELERİ =================
 *
 * Hat üstü bir elemana "burada diyot var, yönü şu, ileri gerilimi şu" denmezse
 * cihaz o bağlantıyı kopuk ya da tek yönlü kaçak sayar ve HER KOŞUMDA hata
 * verir. Şema alanı (savunmacı okunur):
 *
 *     component.test = { forwardV: '', expectedOhm: '', tolerancePct: '', note: '' }
 *
 * Hangi parametrenin ANLAMLI olduğu eleman tipinden gelir (bkz.
 * COMPONENT_TEST_PROFILES): diyot/LED → yön + ileri gerilim; direnç/termistör
 * → değer + tolerans; sigorta/ferrit/anahtar → kısa devre; kondansatör/TVS →
 * süreklilik beklenmez; röle → bobin direnci + kontak konumu.
 *
 * YÖN KULLANICIYA TEKRAR SORULMAZ: `HSchema.COMPONENT_TYPES` içindeki `polar`
 * bayrağından ve pin adlarından (A/K, +/−) türetilir.
 *
 * UYDURMA DEĞER YASAĞI — burada üç ayrı yerde uygulanır:
 *   (a) İleri gerilim ve direnç değerlerinin VARSAYILANI YOKTUR. 1N4007 için
 *       "1,1 V" yazmak veri sayfasına bakmadan doğru olamaz; alan boş bırakılır
 *       ve "eleman veri sayfasından girilmelidir" diye notlanır.
 *   (b) `value` / `rating` SERBEST METİNDİR. Yalnızca KESİN biçimler okunur
 *       (IEC 60062 direnç yazımı ve açık yüzde), sonuç asla kendiliğinden
 *       yazılmaz — kullanıcıya ÖNERİ olarak gösterilir, onaylayınca girilir.
 *   (c) İLERİ GERİLİM HİÇBİR KOŞULDA METİNDEN OKUNMAZ. Örnek projedeki diyotun
 *       `rating` alanı "1 A / 1000 V" yazar; oradaki 1000 V TERS DAYANMA
 *       gerilimidir, ileri gerilim değildir. Okunsaydı sessizce yanlış bir test
 *       parametresi üretilirdi.
 *
 * Parametresi girilmemiş eleman `blocking: true` ile işaretlenir ve arayüzde
 * "bu eleman tanımlanmadan test programı üretilemez" diye bildirilir.
 */
(function () {
  /* Direnç sonuçlarının yuvarlanma basamağı. Demet dirençleri miliohm
   * mertebesindedir (450 mm AWG 24 ≈ 0,038 Ω); 6 basamak = 1 µΩ çözünürlük,
   * yani yuvarlama hesaba gürültü katmaz. Arayüz zaten 4 basamak gösterir. */
  const OHM_DIGITS = 6;

  /* Tavlanmış standart bakırın 20 °C'deki direnç sıcaklık katsayısı (1/°C). */
  const COPPER_ALPHA = 0.00393;

  const DEFAULTS = {
    strandFactor: 1.08,
    tolerancePct: 10,
    contactMilliOhm: null,
    tempC: null,
    adapterPoints: null
  };

  /* Arayüz alanlarını bu tanımdan üretir; gerekçe metinleri ipucu olarak
   * kullanıcıya da gösterilir. */
  const PARAM_DEFS = [
    {
      key: 'contactMilliOhm', tr: 'Kontak direnci payı', unit: 'mΩ / kontak',
      min: 0, max: 1000, step: 0.1, allowEmpty: true,
      placeholder: 'boş — girilene kadar limit hesaplanmaz',
      hint: 'Kontak başına direnç payı. Varsayılanı YOKTUR ve uydurulmaz: kullanacağınız ' +
        'kontağın veri sayfasındaki milivolt düşümünü test akımına bölerek elde edin ' +
        '(işlem örneği: 50 mV / 7,5 A = 6,7 mΩ — önerilen değer değil, yöntem gösterimi). ' +
        'Bu alan boşken önerilen üst limit hesaplanmaz.'
    },
    {
      key: 'tolerancePct', tr: 'Ölçüm / imalat payı', unit: '%',
      min: 0, max: 200, step: 1, allowEmpty: false,
      hint: 'Standarttan gelmez, mühendislik seçimidir: kesim uzunluğu toleransı (±10 mm, ' +
        '300 mm kabloda ≈ %3) + cihazın ölçüm belirsizliği ve sıfırlama artığı. ' +
        'Projenize göre değiştirin.'
    },
    {
      key: 'strandFactor', tr: 'Örgü / kaplama düzeltmesi', unit: '×',
      min: 1, max: 1.5, step: 0.01, allowEmpty: false,
      hint: 'AWG tablosu MASİF iletken içindir. data/wirespec.js kaynak notu: kalay/gümüş ' +
        'kaplı örgü iletkende gerçek direnç %3-8 daha yüksektir. Muhafazakâr olsun diye ' +
        'aralığın en kötü ucu (1,08) varsayılan alınmıştır.'
    },
    {
      key: 'tempC', tr: 'Ölçüm sıcaklığı', unit: '°C',
      min: -60, max: 200, step: 1, allowEmpty: true,
      placeholder: 'boş — düzeltme uygulanmaz (tablo 20 °C)',
      hint: 'Boş bırakılırsa SICAKLIK DÜZELTMESİ UYGULANMAZ; direnç tablosu 20 °C içindir. ' +
        'Değer girilirse R_T = R_20 × (1 + 0,00393 × (T − 20)) uygulanır (tavlanmış bakır).'
    }
  ];

  /* Adaptör donanımına ait parametreler. Direnç parametrelerinden AYRI bir
   * listede tutulurlar; arayüz ikisini ayrı başlık altında gösterir, ama
   * normalleştirme tek yerden geçer. */
  const ADAPTER_PARAM_DEFS = [
    {
      key: 'adapterPoints', tr: 'Adaptör nokta sayısı', unit: 'nokta / adaptör',
      min: 1, max: 8192, step: 1, allowEmpty: true,
      placeholder: 'boş — kapasite denetimi yapılmaz',
      hint: 'Bir adaptör plakasının kaç test noktası taşıdığı. Varsayılanı YOKTUR ve ' +
        'uydurulmaz: Cirris adaptörleri farklı nokta sayılarında gelir, tesisinizdeki ' +
        'donanımın kataloğundan girilir. Boşken kapasite aşımı denetlenmez; nokta ' +
        'ataması yine yapılır. Bu değer KABLAJA değil TEZGÂHA aittir, projeyle taşınmaz.'
    }
  ];

  /* normalizeParams her iki listeyi de tarar. */
  const ALL_PARAM_DEFS = PARAM_DEFS.concat(ADAPTER_PARAM_DEFS);

  /* ================= Küçük yardımcılar ================= */

  function num(v) {
    if (v === null || v === undefined || v === '') return null;
    const n = Number(v);
    return isFinite(n) ? n : null;
  }

  function rnd(v, n) {
    return (v == null || !isFinite(v)) ? null : Math.round(v * Math.pow(10, n)) / Math.pow(10, n);
  }

  function clamp(v, lo, hi) {
    if (lo != null && v < lo) return lo;
    if (hi != null && v > hi) return hi;
    return v;
  }

  /* Eksik / bozuk parametreler varsayılana çekilir; boşluğa izin verilen
   * alanlar null kalabilir (null = "bilinmiyor", 0 ile karıştırılmaz). */
  function normalizeParams(p) {
    const src = (p && typeof p === 'object') ? p : {};
    const out = {};
    ALL_PARAM_DEFS.forEach((d) => {
      const v = num(src[d.key]);
      if (v === null) {
        out[d.key] = d.allowEmpty ? null : DEFAULTS[d.key];
        return;
      }
      out[d.key] = clamp(v, d.min, d.max);
    });
    return out;
  }

  /* Tek kablonun 20 °C iletken direnci (Ω). Bilinmeyen AWG / uzunluk → null. */
  function wireOhm(awg, lengthMm) {
    const perKm = (typeof HWireSpec !== 'undefined') ? HWireSpec.resistancePerKm(awg) : null;
    const L = num(lengthMm);
    if (perKm == null || L === null || L <= 0) return null;
    return perKm * L / 1e6;
  }

  /* Sıcaklık düzeltmesi. tempC null ise düzeltme UYGULANMAZ (tablo 20 °C). */
  function tempFactor(tempC) {
    const t = num(tempC);
    if (t === null) return 1;
    return 1 + COPPER_ALPHA * (t - 20);
  }

  /* Kablonun etkin AWG değeri; çok damarlı kablo tanımından gelebilir.
   * core/drc.js içindeki wireAwg ile aynı önceliği izler. */
  function effectiveAwg(cableById, w) {
    if (w.cableId && w.conductorId) {
      const cab = cableById.get(w.cableId);
      if (cab) {
        const list = Array.isArray(cab.conductors) ? cab.conductors : [];
        const cd = list.find((c) => c && c.id === w.conductorId);
        if (cd && cd.awg) return String(cd.awg);
      }
    }
    return w.awg ? String(w.awg) : '';
  }

  /* ================= Ağ çizgesi üzerinde yol direnci ================= */

  /* Ağı, uç anahtarları düğüm / kablolar kenar olacak biçimde çizgeye çevirir.
   * Anahtarlar HDrc.nets() tarafından yerleştirilmiştir (netKey / netKeyA / netKeyB). */
  function buildGraph(net, cableById) {
    const adj = new Map();
    const edges = [];
    const addEdge = (u, v, e) => {
      if (!adj.has(u)) adj.set(u, []);
      adj.get(u).push({ to: v, edge: e });
    };
    (net.links || []).forEach((l) => {
      const u = l.netKeyA, v = l.netKeyB;
      if (!u || !v || u === v) return;                 /* kendi üstüne kapanan kablo */
      const awg = effectiveAwg(cableById, l.wire);
      const e = {
        wire: l.wire, label: l.label, awg: awg,
        lengthMm: num(l.wire.lengthMm),
        ohm: wireOhm(awg, l.wire.lengthMm)
      };
      edges.push(e);
      addEdge(u, v, e);
      addEdge(v, u, e);
    });
    return { adj: adj, edges: edges };
  }

  /* Tek kaynaktan Dijkstra. Direnci bilinmeyen kenar 0 ağırlıkla geçilir ama
   * `unknown` sayacı artar — sonuç "bilinmiyor" olarak işaretlenir. */
  function shortestFrom(graph, source) {
    const dist = new Map([[source, 0]]);
    const unknown = new Map([[source, 0]]);
    const prev = new Map();
    const done = new Set();
    for (;;) {
      let best = null, bestD = Infinity;
      dist.forEach((d, k) => { if (!done.has(k) && d < bestD) { bestD = d; best = k; } });
      if (best === null) break;
      done.add(best);
      (graph.adj.get(best) || []).forEach((n) => {
        const w = n.edge.ohm == null ? 0 : n.edge.ohm;
        const nd = bestD + w;
        if (dist.has(n.to) && dist.get(n.to) <= nd) return;
        dist.set(n.to, nd);
        unknown.set(n.to, (unknown.get(best) || 0) + (n.edge.ohm == null ? 1 : 0));
        prev.set(n.to, { from: best, edge: n.edge });
      });
    }
    return { dist: dist, unknown: unknown, prev: prev };
  }

  function pathVertices(res, source, target) {
    const out = [target];
    let cur = target;
    let guard = 0;
    while (cur !== source && guard++ < 10000) {
      const p = res.prev.get(cur);
      if (!p) return null;
      out.push(p.from);
      cur = p.from;
    }
    return out.reverse();
  }

  /* Yol üzerindeki kontak (ayrılabilir / kıvrılmış birleşme) sayısı.
   * Dallanma noktası sayılmaz — orada kontak yoktur. */
  function contactsOnPath(vertices, endByKey) {
    let n = 0;
    vertices.forEach((k) => {
      const e = endByKey.get(k);
      if (!e) return;
      if (HDrc.accessKind(e) === 'breakout') return;
      n++;
    });
    return n;
  }

  /* ================= Ağ analizi ================= */

  function endInfo(e) {
    const kind = HDrc.accessKind(e);
    return {
      label: e.label,
      refDes: e.refDes,
      kind: kind,
      kindTr: HDrc.ACCESS_KIND_TR[kind] || kind,
      /* Topraklama saplamasına test adaptörü takılmaz; kablo elle klipslenir. */
      probe: kind === 'ground' ? 'manuel' : (kind === 'connector' ? 'adaptör' : 'prob'),
      ref: { kind: e.kind, refId: e.refId, pinId: e.pin ? e.pin.id : undefined }
    };
  }

  function analyzeNet(net, cableById, p) {
    const acc = HDrc.netAccess(net);
    const endByKey = new Map();
    (net.ends || []).forEach((e) => { if (e.netKey) endByKey.set(e.netKey, e); });

    const graph = buildGraph(net, cableById);
    const notes = [];

    const wireCount = (net.links || []).length;
    let totalLengthMm = 0, lengthKnown = true;
    const awgSet = [];
    graph.edges.forEach((e) => {
      if (e.lengthMm === null || e.lengthMm <= 0) lengthKnown = false;
      else totalLengthMm += e.lengthMm;
      if (e.awg && awgSet.indexOf(e.awg) < 0) awgSet.push(e.awg);
    });

    const row = {
      id: net.id,
      label: net.label,
      signals: [],
      accessPoints: acc.access.map(endInfo),
      componentPoints: acc.component.map(endInfo),
      buriedPoints: acc.buried.map(endInfo),
      breakoutCount: acc.breakout.length,
      hasComponent: acc.component.length > 0,
      wireCount: wireCount,
      totalLengthMm: lengthKnown ? totalLengthMm : null,
      awgList: awgSet,
      pathFrom: null, pathTo: null,
      pathOhm: null, pathUnknown: false,
      /* segmentOhm: ağdaki TÜM kabloların 20 °C iletken direnci toplamı.
       * Ölçüme esas değildir (ölçüm iki nokta arasındaki YOLU görür); dallanma
       * noktasında sonlanan tek kablolu parçalarda tek bilgi kaynağıdır. */
      segmentOhm: null,
      copperOhm: null, contactCount: null, contactOhm: null,
      limitOhm: null, limitReason: '',
      notes: notes
    };

    let segSum = 0, segUnknown = false;
    graph.edges.forEach((e) => { if (e.ohm == null) segUnknown = true; else segSum += e.ohm; });
    if (graph.edges.length && !segUnknown) row.segmentOhm = rnd(segSum, OHM_DIGITS);

    /* Sinyal adları — cihaz nokta listesinde ağı tanımayı kolaylaştırır. */
    (net.ends || []).forEach((e) => {
      const sig = (e.pin && e.pin.signal) || (e.entity && e.entity.signal) || '';
      if (sig && row.signals.indexOf(sig) < 0) row.signals.push(String(sig));
    });

    if (!lengthKnown) notes.push('Bazı kabloların uzunluğu girilmemiş; toplam uzunluk gösterilmiyor.');

    if (acc.access.length < 2) {
      row.limitReason = 'erisim-yetersiz';
      if (acc.breakout.length) {
        /* Hat burada BİTMİYOR, dallanma noktasında sürüyor. "Ölçülemez"
         * demek yanlış olurdu; ölçüm karşı taraftaki ağla birlikte yapılır. */
        notes.push('Hat dallanma noktasında sürüyor; bu parçanın kendi uçlarında ' +
          (acc.access.length ? 'tek erişim noktası var' : 'erişim noktası yok') +
          '. Ölçüm, dallanmanın karşı tarafındaki ağla birlikte uçtan uca yapılır — ' +
          'aşağıdaki direnç yalnızca bu parçaya aittir.');
      } else {
        notes.push(acc.access.length === 0
          ? 'Erişim noktası yok — bu ağ cihazdan ölçülemez.'
          : 'Tek erişim noktası var — süreklilik ölçümü iki nokta ister.');
      }
      if (row.hasComponent) {
        notes.push('Ağın ucunda hat üstü eleman var: ölçüm elemanın kendi karakteristiğinden ' +
          'geçer, SAF İLETKEN DİRENCİ ANLAMSIZDIR. Beklenen değer eleman veri sayfasından ' +
          'alınmalıdır — burada üretilmez.');
      }
      return row;
    }

    /* En kötü hâl: erişim noktası çiftleri arasındaki EN YÜKSEK yol direnci. */
    let worst = null;
    acc.access.forEach((src) => {
      if (!src.netKey) return;
      const res = shortestFrom(graph, src.netKey);
      acc.access.forEach((dst) => {
        if (!dst.netKey || dst.netKey === src.netKey) return;
        if (!res.dist.has(dst.netKey)) return;
        const d = res.dist.get(dst.netKey);
        if (worst && d <= worst.ohm) return;
        worst = {
          ohm: d,
          unknown: (res.unknown.get(dst.netKey) || 0) > 0,
          from: src, to: dst,
          vertices: pathVertices(res, src.netKey, dst.netKey)
        };
      });
    });

    if (!worst || !worst.vertices) {
      row.limitReason = 'yol-bulunamadi';
      notes.push('Erişim noktaları arasında kablo yolu çözülemedi.');
      return row;
    }

    row.pathFrom = endInfo(worst.from);
    row.pathTo = endInfo(worst.to);
    row.contactCount = contactsOnPath(worst.vertices, endByKey);

    if (worst.unknown) {
      row.pathUnknown = true;
      row.limitReason = 'kablo-verisi-eksik';
      notes.push('Yol üzerindeki bir kablonun AWG değeri veya uzunluğu eksik; direnç hesaplanamıyor.');
      return row;
    }

    row.pathOhm = rnd(worst.ohm, OHM_DIGITS);
    row.copperOhm = rnd(worst.ohm * p.strandFactor * tempFactor(p.tempC), OHM_DIGITS);

    if (row.hasComponent) {
      notes.push('Bu ağa bir hat üstü eleman bacağı da bağlı (' +
        row.componentPoints.map((c) => c.label).join(', ') + '). Aşağıdaki limit YALNIZCA ' +
        row.pathFrom.label + ' ↔ ' + row.pathTo.label + ' bakır yolu içindir; elemanın ' +
        'üzerinden geçen ölçüm ayrı bir eleman testi olarak tanımlanmalıdır.');
    }

    if (p.contactMilliOhm === null) {
      row.limitReason = 'kontak-payi-yok';
      notes.push('Üst limit hesaplanmadı: kontak direnci payı girilmedi. Bu değer ' +
        'uydurulmaz — kullanacağınız kontağın veri sayfasından türetip parametre alanına girin.');
      return row;
    }

    const contactOhm = row.contactCount * (p.contactMilliOhm / 1000);
    row.contactOhm = rnd(contactOhm, OHM_DIGITS);
    row.limitOhm = rnd((row.copperOhm + contactOhm) * (1 + p.tolerancePct / 100), OHM_DIGITS);
    return row;
  }

  /* ================= Adaptör / test noktası haritası =================
   *
   * Kuralın tamamı dosya başındaki 4. bölümde yazılıdır. Buradaki hiçbir
   * fonksiyon proje durumunu DEĞİŞTİRMEZ; yazma işini yalnızca aşağıdaki
   * ensureAdapter / setAdapterId / setPoint üçlüsü yapar ve onları arayüz
   * kullanıcı düzenlemesinde çağırır. */

  const ADAPTER_ISSUE_TR = {
    'nokta-cakismasi': 'Aynı adaptörde aynı nokta numarası',
    'nokta-gecersiz': 'Geçersiz nokta numarası',
    'kapasite-asimi': 'Adaptör kapasitesi aşıldı',
    'nokta-eksik': 'Haritada karşılığı olmayan pin',
    'adaptor-atanmamis': 'Adaptör seçilmemiş'
  };

  function hasOwn(o, k) { return Object.prototype.hasOwnProperty.call(o, k); }

  /* SAVUNMACI OKUMA: `connector.testAdapter` şema alanını başka bir ajan
   * ekliyor. Alan henüz yoksa da, bozuksa da çökmeden varsayılan üretilir. */
  function readTestAdapter(conn) {
    const ta = (conn && conn.testAdapter && typeof conn.testAdapter === 'object') ? conn.testAdapter : null;
    const pm = (ta && ta.pointMap && typeof ta.pointMap === 'object' && !Array.isArray(ta.pointMap))
      ? ta.pointMap : {};
    const id = (ta && ta.adapterId != null) ? String(ta.adapterId).trim() : '';
    return { adapterId: id, pointMap: pm };
  }

  /* Alanı çalışma anında ÜRETİR (şemaya dokunmadan). Yalnız yazma yolunda. */
  function ensureAdapter(conn) {
    if (!conn || typeof conn !== 'object') return null;
    if (!conn.testAdapter || typeof conn.testAdapter !== 'object') conn.testAdapter = {};
    const ta = conn.testAdapter;
    if (typeof ta.adapterId !== 'string') ta.adapterId = '';
    if (!ta.pointMap || typeof ta.pointMap !== 'object' || Array.isArray(ta.pointMap)) ta.pointMap = {};
    return ta;
  }

  function setAdapterId(conn, id) {
    const ta = ensureAdapter(conn);
    if (!ta) return null;
    ta.adapterId = String(id == null ? '' : id).trim();
    return ta.adapterId;
  }

  /* Boş / geçersiz değer haritadan SİLİNİR: nokta yeniden otomatiğe döner.
   * Böylece kullanıcı elle atamayı geri alabilir. */
  function setPoint(conn, pinId, value) {
    const ta = ensureAdapter(conn);
    if (!ta || !pinId) return null;
    const n = pointNo(value);
    if (n === null) { delete ta.pointMap[pinId]; return null; }
    ta.pointMap[pinId] = n;
    return n;
  }

  /* Test noktası numarası: yalnız POZİTİF TAM SAYI geçerlidir. */
  function pointNo(v) {
    if (v === null || v === undefined || v === '') return null;
    const n = Number(v);
    if (!isFinite(n) || n <= 0 || Math.floor(n) !== n) return null;
    return n;
  }

  function defaultAdapterId(index) { return 'ADP-' + (index + 1); }

  /* Pin sırası: sinyal pinleri `index` sırasında, gövde (SH) pini SONDA.
   * Gövde bağlantısı adaptörde ayrı bir noktaya gider; listenin sonunda
   * durması hem fiziksel gerçeğe hem okumaya uyar. */
  function orderedPins(conn) {
    const all = (Array.isArray(conn && conn.pins) ? conn.pins : []).filter((p) => p && p.id);
    const sig = all.filter((p) => !p.isShell)
      .map((p, i) => ({ p: p, i: i }))
      .sort((a, b) => {
        const ai = a.p.index != null ? a.p.index : a.i;
        const bi = b.p.index != null ? b.p.index : b.i;
        return ai === bi ? a.i - b.i : ai - bi;
      })
      .map((x) => x.p);
    return sig.concat(all.filter((p) => p.isShell));
  }

  /* Kablo bağlı konektör pinleri — 'connId:pinId' kümesi. */
  function connectedPinKeys(state) {
    const set = new Set();
    (Array.isArray(state && state.wires) ? state.wires : []).forEach((w) => {
      if (!w || typeof w !== 'object') return;
      [w.endA, w.endB].forEach((e) => {
        if (e && e.kind === 'connector' && e.refId && e.pinId) set.add(e.refId + ':' + e.pinId);
      });
    });
    return set;
  }

  function adapterMap(state, params) {
    const p = normalizeParams(params);
    const capacity = p.adapterPoints;
    const out = {
      rows: [], adapters: [], issues: [], capacity: capacity,
      summary: {
        connectorCount: 0, adapterCount: 0, pointCount: 0,
        manualCount: 0, autoCount: 0, errorCount: 0, warningCount: 0, storedCount: 0
      }
    };
    const conns = (Array.isArray(state && state.connectors) ? state.connectors : [])
      .filter((c) => c && typeof c === 'object' && c.id);
    if (!conns.length) return out;

    const wired = connectedPinKeys(state);
    const addIssue = (id, severity, message, extra) => {
      out.issues.push(Object.assign({
        id: id, severity: severity, message: message,
        tr: ADAPTER_ISSUE_TR[id] || id
      }, extra || {}));
      if (severity === 'error') out.summary.errorCount++;
      else if (severity === 'warning') out.summary.warningCount++;
    };

    /* --- 1) Konektörleri oku, adaptörlerine göre grupla --- */
    const groups = [];
    const groupById = new Map();
    conns.forEach((c, idx) => {
      const ta = readTestAdapter(c);
      const adapterId = ta.adapterId || defaultAdapterId(idx);
      if (!ta.adapterId) {
        addIssue('adaptor-atanmamis', 'info',
          (c.refDes || '?') + ' için adaptör seçilmemiş; varsayılan "' + adapterId +
          '" kullanıldı. Aynı plakayı paylaşan konektörlere aynı adaptör adını verin.',
          { refDes: c.refDes || '?', connId: c.id, adapterId: adapterId });
      }
      let g = groupById.get(adapterId);
      if (!g) { g = { id: adapterId, entries: [], rows: [] }; groupById.set(adapterId, g); groups.push(g); }
      g.entries.push({ conn: c, index: idx, adapterId: adapterId, adapterAuto: !ta.adapterId, pointMap: ta.pointMap });
    });
    out.summary.connectorCount = conns.length;
    out.summary.adapterCount = groups.length;

    /* --- 2) Her adaptörde: önce ELLE atamalar, sonra otomatik doldurma --- */
    groups.forEach((g) => {
      const used = new Map();          /* nokta numarası -> [satır] */

      g.entries.forEach((e) => {
        const pins = orderedPins(e.conn);
        e.rows = [];
        let stored = 0;
        pins.forEach((pin) => {
          const raw = hasOwn(e.pointMap, pin.id) ? e.pointMap[pin.id] : undefined;
          const n = pointNo(raw);
          const filled = raw !== undefined && raw !== null && raw !== '';
          if (n !== null) stored++;
          const row = {
            connId: e.conn.id,
            refDes: e.conn.refDes || '?',
            connName: e.conn.name || '',
            pinId: pin.id,
            pinNum: pin.num || '',
            label: (e.conn.refDes || '?') + '-' + (pin.num || '?'),
            signal: pin.signal || '',
            isShell: !!pin.isShell,
            wired: wired.has(e.conn.id + ':' + pin.id),
            adapterId: g.id,
            adapterAuto: e.adapterAuto,
            point: n,
            source: n === null ? 'auto' : 'manual',
            invalidRaw: (filled && n === null) ? String(raw) : '',
            issues: []
          };
          if (row.invalidRaw) {
            row.issues.push('nokta-gecersiz');
            addIssue('nokta-gecersiz', 'error',
              row.label + ' için haritada "' + row.invalidRaw + '" yazıyor; test noktası ' +
              'numarası pozitif tam sayı olmalıdır. Satır otomatik numaraya döndürüldü.',
              { refDes: row.refDes, pinLabel: row.label, adapterId: g.id });
          }
          e.rows.push(row);
          g.rows.push(row);
        });
        e.storedCount = stored;
        e.pinCount = pins.length;
        out.summary.storedCount += stored;
      });

      /* 2a) Elle girilmiş numaralar ayrılır — otomatik atama bunlara dokunmaz. */
      g.rows.forEach((r) => {
        if (r.point === null) return;
        if (!used.has(r.point)) used.set(r.point, []);
        used.get(r.point).push(r);
      });

      /* 2b) Çakışma: aynı adaptörde aynı numara birden çok pine verilmiş. */
      const dups = [];
      used.forEach((arr, n) => { if (arr.length > 1) dups.push(n); });
      dups.sort((a, b) => a - b).forEach((n) => {
        const arr = used.get(n);
        arr.forEach((r) => r.issues.push('nokta-cakismasi'));
        addIssue('nokta-cakismasi', 'error',
          g.id + ' adaptöründe ' + n + ' numaralı nokta ' + arr.length + ' pine verilmiş: ' +
          arr.map((r) => r.label).join(', ') + '. Cihaz bu noktayı tek bir tel sanır; ' +
          'numaralardan biri değiştirilmelidir.',
          { adapterId: g.id, point: n, pins: arr.map((r) => r.label) });
      });

      /* 2c) Boş kalanlara ardışık numara: 1'den başlar, ayrılmışları atlar. */
      let next = 1;
      g.rows.forEach((r) => {
        if (r.point !== null) return;
        while (used.has(next)) next++;
        r.point = next;
        r.source = 'auto';
        used.set(next, [r]);
        next++;
      });

      /* 2d) Kısmen doldurulmuş harita: atlanan pin bilinçli mi, unutulmuş mu
       * belli değildir. Hiç kayıt yoksa tablo zaten tümüyle öneridir; o durumda
       * uyarı vermek yanlış alarm olurdu. */
      g.entries.forEach((e) => {
        if (!e.storedCount || e.storedCount >= e.pinCount) return;
        e.rows.filter((r) => r.source === 'auto').forEach((r) => {
          r.issues.push('nokta-eksik');
          addIssue('nokta-eksik', 'warning',
            r.label + ' haritada yok; ' + r.refDes + ' konektörünün diğer pinleri elle ' +
            'numaralanmış. Önerilen numara ' + r.point + ' — doğrulayıp onaylayın.',
            { refDes: r.refDes, pinLabel: r.label, adapterId: g.id, point: r.point });
        });
      });

      /* 2e) Kapasite. Kapasite girilmemişse denetim YAPILMAZ (uydurulmaz). */
      let maxPoint = 0;
      g.rows.forEach((r) => { if (r.point > maxPoint) maxPoint = r.point; });
      const over = capacity !== null && maxPoint > capacity;
      if (over) {
        g.rows.filter((r) => r.point > capacity).forEach((r) => r.issues.push('kapasite-asimi'));
        addIssue('kapasite-asimi', 'error',
          g.id + ' adaptörü ' + g.rows.length + ' nokta istiyor ve en yüksek numara ' + maxPoint +
          '; tanımlı kapasite ' + capacity + ' nokta. Konektörleri birden çok adaptöre bölün ' +
          'ya da parametrelerdeki adaptör nokta sayısını düzeltin.',
          { adapterId: g.id, point: maxPoint, capacity: capacity });
      }

      out.adapters.push({
        id: g.id,
        connectors: g.entries.map((e) => e.conn.refDes || '?'),
        pointCount: g.rows.length,
        maxPoint: maxPoint,
        capacity: capacity,
        over: over,
        manualCount: g.rows.filter((r) => r.source === 'manual').length
      });
      out.rows = out.rows.concat(g.rows);
    });

    out.summary.pointCount = out.rows.length;
    out.summary.manualCount = out.rows.filter((r) => r.source === 'manual').length;
    out.summary.autoCount = out.summary.pointCount - out.summary.manualCount;
    return out;
  }

  /* ================= Gömülü bileşen test parametreleri =================
   *
   * Gerekçeler dosya başındaki 5. bölümdedir. */

  const COMPONENT_TEST_MODES = {
    junction: {
      tr: 'PN jonksiyon (yönlü)',
      expect: 'İleri yönde iletir, ters yönde AÇIK DEVREDİR. Cihaza yön ve ileri gerilim ' +
        'bildirilmezse bağlantı ya kopuk ya da tek yönlü kaçak sayılır.'
    },
    resistive: {
      tr: 'Dirençli',
      expect: 'Belirtilen direnç ± tolerans aralığında ölçülmelidir. Süreklilik eşiğiyle ' +
        'sınanırsa kopuk görünür.'
    },
    short: {
      tr: 'Kısa devre beklenir',
      expect: 'İki bacak arasında süreklilik beklenir; ağın geri kalanıyla aynı süreklilik ' +
        'eşiğine girer.'
    },
    open: {
      tr: 'Süreklilik beklenmez',
      expect: 'İki bacak arasında DC süreklilik BEKLENMEZ. Cihazda açık devre / izolasyon ' +
        'olarak tanımlanmalıdır; aksi hâlde kopuk hatası verir.'
    },
    mixed: {
      tr: 'Karma (bobin + kontak)',
      expect: 'Bobin dirençlidir, kontaklar konumuna göre kısa ya da açık devredir. Test ' +
        'sırasındaki konum yazılmadan program üretilemez.'
    }
  };

  /* Eleman tipi → anlamlı parametre kümesi.
   *   fields  arayüzde AÇIK olan alanlar (diğerleri o tip için anlamsızdır)
   *   needs   girilmeden test programı üretilemeyenler (engelleyici)
   *   asks    girilmesi beklenen ama engellemeyen alanlar (uyarı) */
  const COMPONENT_TEST_PROFILES = {
    diode: { mode: 'junction', fields: ['forwardV', 'note'], needs: ['forwardV'], asks: [] },
    led: { mode: 'junction', fields: ['forwardV', 'note'], needs: ['forwardV'], asks: [] },
    resistor: { mode: 'resistive', fields: ['expectedOhm', 'tolerancePct', 'note'], needs: ['expectedOhm', 'tolerancePct'], asks: [] },
    /* Termistörün direnci sıcaklıkla değişir: ölçüm sıcaklığı yazılmadan
     * beklenen değerin bir anlamı yoktur (bu yüzden not beklenir). */
    thermistor: { mode: 'resistive', fields: ['expectedOhm', 'tolerancePct', 'note'], needs: ['expectedOhm', 'tolerancePct'], asks: ['note'] },
    fuse: { mode: 'short', fields: ['expectedOhm', 'note'], needs: [], asks: [] },
    ferrite: { mode: 'short', fields: ['expectedOhm', 'note'], needs: [], asks: [] },
    /* Anahtarın kısa devre olması KONUMUNA bağlıdır; konum yazılmazsa aynı
     * kablaj bir koşumda geçer, ötekinde kalır. */
    switch: { mode: 'short', fields: ['expectedOhm', 'note'], needs: [], asks: ['note'] },
    capacitor: { mode: 'open', fields: ['note'], needs: [], asks: [] },
    tvs: { mode: 'open', fields: ['note'], needs: [], asks: [] },
    relay: { mode: 'mixed', fields: ['expectedOhm', 'tolerancePct', 'note'], needs: ['expectedOhm'], asks: ['note'] }
  };

  /* Tanınmayan tip için engelleyici bir şey uydurulmaz; yalnız not istenir. */
  const COMPONENT_TEST_FALLBACK = { mode: 'open', fields: ['expectedOhm', 'note'], needs: [], asks: ['note'] };

  const COMPONENT_TEST_FIELDS = [
    {
      key: 'forwardV', tr: 'İleri gerilim', unit: 'V', numeric: true,
      hint: 'Elemanın veri sayfasındaki ileri gerilim düşümü (Vf). VARSAYILANI YOKTUR ve ' +
        'metinden okunmaz: `rating` alanındaki gerilim çoğunlukla TERS DAYANMA gerilimidir.'
    },
    {
      key: 'expectedOhm', tr: 'Beklenen direnç', unit: 'Ω', numeric: true,
      hint: 'Elemanın veri sayfasındaki nominal direnci. Kısa devre beklenen elemanlarda ' +
        '(sigorta, ferrit, anahtar) isteğe bağlı üst sınır olarak kullanılabilir.'
    },
    {
      key: 'tolerancePct', tr: 'Tolerans', unit: '%', numeric: true,
      hint: 'Elemanın kendi toleransı (ölçüm payı değil; o hesap parametrelerinde ayrıca var).'
    },
    {
      key: 'note', tr: 'Test notu', unit: '', numeric: false,
      hint: 'Cihaz operatörüne yazılan koşul: anahtar konumu, ölçüm sıcaklığı, röle kontak durumu.'
    }
  ];

  function componentTypeDef(type) {
    const list = (typeof HSchema !== 'undefined' && Array.isArray(HSchema.COMPONENT_TYPES))
      ? HSchema.COMPONENT_TYPES : [];
    return list.find((t) => t && t.id === type) || null;
  }

  function componentProfile(type) {
    return COMPONENT_TEST_PROFILES[type] || COMPONENT_TEST_FALLBACK;
  }

  /* SAVUNMACI OKUMA: `component.test` şema alanı başka bir ajanda. */
  function readComponentTest(comp) {
    const t = (comp && comp.test && typeof comp.test === 'object' && !Array.isArray(comp.test))
      ? comp.test : null;
    const s = (v) => (v === null || v === undefined) ? '' : String(v);
    return {
      forwardV: t ? s(t.forwardV) : '',
      expectedOhm: t ? s(t.expectedOhm) : '',
      tolerancePct: t ? s(t.tolerancePct) : '',
      note: t ? s(t.note) : ''
    };
  }

  function ensureComponentTest(comp) {
    if (!comp || typeof comp !== 'object') return null;
    if (!comp.test || typeof comp.test !== 'object' || Array.isArray(comp.test)) comp.test = {};
    ['forwardV', 'expectedOhm', 'tolerancePct', 'note'].forEach((k) => {
      if (typeof comp.test[k] !== 'string') comp.test[k] = comp.test[k] == null ? '' : String(comp.test[k]);
    });
    return comp.test;
  }

  function setComponentTest(comp, key, value) {
    const t = ensureComponentTest(comp);
    if (!t || !hasOwn(t, key)) return null;
    t[key] = String(value == null ? '' : value).trim();
    return t[key];
  }

  /* Yön MODELDEN türetilir, kullanıcıya tekrar sorulmaz:
   * COMPONENT_TYPES.polar bayrağı + pin adları (A/K, +/−). */
  function componentDirection(comp) {
    const def = componentTypeDef(comp && comp.type);
    const pins = Array.isArray(comp && comp.pins) ? comp.pins : [];
    const nameAt = (i) => {
      if (pins[i] && pins[i].num) return String(pins[i].num);
      if (def && Array.isArray(def.pins) && def.pins[i]) return String(def.pins[i]);
      return '';
    };
    const a = nameAt(0), b = nameAt(1);
    if (!def || !def.polar) return { polar: false, from: a, to: b, text: '', tr: 'Yönsüz (simetrik)' };
    const mode = componentProfile(comp && comp.type).mode;
    return {
      polar: true, from: a, to: b, text: a + ' → ' + b,
      tr: mode === 'junction'
        ? ('İletim yönü: ' + a + ' → ' + b + ' (ters yönde açık devre)')
        : ('Kutuplu: ' + a + ' / ' + b + ' — ters takılmamalıdır')
    };
  }

  /* ---- Serbest metinden KESİN okuma (yalnız öneri üretir) ---- */

  /* IEC 60062 direnç yazımı ve düz sayı. Belirsiz her şey null döner. */
  function readOhmFromText(txt) {
    const t = String(txt == null ? '' : txt).trim();
    if (!t) return null;
    /* 4k7 / 4R7 / 2M2 — birim simgesi ondalık ayracı yerine geçer */
    let m = /^([0-9]+)\s*(R|K|M)\s*([0-9]+)$/i.exec(t);
    if (m) {
      const v = Number(m[1] + '.' + m[3]);
      const mul = { R: 1, K: 1e3, M: 1e6 }[m[2].toUpperCase()];
      return (isFinite(v) && v > 0) ? v * mul : null;
    }
    /* 100 / 100R / 100Ω / 4.7k / 10 kohm */
    m = /^([0-9]+(?:[.,][0-9]+)?)\s*(R|Ω|OHM|K|KΩ|KOHM|M|MΩ|MOHM)?$/i.exec(t);
    if (!m) return null;
    const v = Number(m[1].replace(',', '.'));
    if (!isFinite(v) || v <= 0) return null;
    const u = (m[2] || '').toUpperCase();
    if (u === 'K' || u === 'KΩ' || u === 'KOHM') return v * 1e3;
    if (u === 'M' || u === 'MΩ' || u === 'MOHM') return v * 1e6;
    return v;
  }

  /* Yüzde işareti tek başına açıktır; ama metinde BİRDEN ÇOK yüzde geçiyorsa
   * hangisinin tolerans olduğu belirsizdir, okunmaz. */
  function readTolFromText(txt) {
    const t = String(txt == null ? '' : txt).trim();
    if (!t) return null;
    const all = t.match(/(?:±\s*)?(?:%\s*[0-9]+(?:[.,][0-9]+)?|[0-9]+(?:[.,][0-9]+)?\s*%)/g);
    if (!all || all.length !== 1) return null;
    const m = /([0-9]+(?:[.,][0-9]+)?)/.exec(all[0]);
    const v = m ? Number(m[1].replace(',', '.')) : NaN;
    return (isFinite(v) && v > 0 && v <= 100) ? v : null;
  }

  function componentTests(state, netList) {
    const out = {
      rows: [], issues: [],
      fields: COMPONENT_TEST_FIELDS,
      summary: { total: 0, ready: 0, blocking: 0, advisory: 0, unwired: 0 }
    };
    const comps = (Array.isArray(state && state.components) ? state.components : [])
      .filter((c) => c && typeof c === 'object' && c.id);
    if (!comps.length) return out;

    /* Bacağın hangi ağda olduğu ve o ağın erişim noktaları — operatöre
     * "hangi iki test noktası arasında" diye söyleyebilmek için. */
    const legNet = new Map();          /* 'compId:pinId' -> { netLabel, access:[] } */
    let nets = Array.isArray(netList) ? netList : null;
    if (!nets && typeof HDrc !== 'undefined' && HDrc.nets) {
      try { nets = HDrc.nets(state); } catch (e) { nets = null; }
    }
    (nets || []).forEach((n) => {
      let acc = [];
      try { acc = HDrc.netAccess(n).access.map((e) => e.label); } catch (e) { acc = []; }
      (n.ends || []).forEach((e) => {
        if (!e || e.kind !== 'component' || !e.refId || !e.pin) return;
        legNet.set(e.refId + ':' + e.pin.id, { netLabel: n.label || '', access: acc });
      });
    });

    comps.forEach((comp) => {
      const def = componentTypeDef(comp.type);
      const prof = componentProfile(comp.type);
      const mode = COMPONENT_TEST_MODES[prof.mode] || COMPONENT_TEST_MODES.open;
      const test = readComponentTest(comp);
      const dir = componentDirection(comp);

      const missing = [], advisory = [], invalid = [];
      prof.fields.forEach((k) => {
        const fd = COMPONENT_TEST_FIELDS.find((f) => f.key === k);
        const raw = test[k];
        if (raw === '') {
          if (prof.needs.indexOf(k) >= 0) missing.push(k);
          else if (prof.asks.indexOf(k) >= 0) advisory.push(k);
          return;
        }
        if (fd && fd.numeric && num(raw) === null) invalid.push(k);
      });

      const legs = (Array.isArray(comp.pins) ? comp.pins : []).filter((p) => p && p.id).map((p) => {
        const info = legNet.get(comp.id + ':' + p.id) || null;
        return {
          pinId: p.id,
          num: p.num || '',
          signal: p.signal || '',
          netLabel: info ? info.netLabel : '',
          accessPoints: info ? info.access : [],
          wired: !!info
        };
      });
      const wiredLegs = legs.filter((l) => l.wired).length;

      const notes = [];
      if (missing.length) {
        notes.push('Bu eleman tanımlanmadan test programı üretilemez: ' +
          missing.map((k) => (COMPONENT_TEST_FIELDS.find((f) => f.key === k) || {}).tr || k).join(', ') +
          ' boş. Değer eleman veri sayfasından girilmelidir — burada uydurulmaz.');
      }
      if (advisory.length) {
        notes.push('Girilmesi beklenen alan boş: ' +
          advisory.map((k) => (COMPONENT_TEST_FIELDS.find((f) => f.key === k) || {}).tr || k).join(', ') + '.');
      }
      if (invalid.length) notes.push('Sayı beklenen alanda sayı olmayan değer var.');
      if (!wiredLegs) notes.push('Elemanın hiçbir bacağı kabloya bağlı değil; cihazdan görülmez.');
      if (prof.mode === 'open') {
        notes.push('Bu elemanın üzerinden süreklilik BEKLENMEZ; cihazda iki bacak arası ' +
          'açık devre olarak tanımlanmalıdır, aksi hâlde her koşumda kopuk hatası verir.');
      }

      /* Öneriler: yalnız KESİN biçimlerden, ASLA kendiliğinden yazılmaz. */
      const suggestions = {};
      if (prof.fields.indexOf('expectedOhm') >= 0 && test.expectedOhm === '') {
        const v = readOhmFromText(comp.value);
        if (v !== null) suggestions.expectedOhm = v;
      }
      if (prof.fields.indexOf('tolerancePct') >= 0 && test.tolerancePct === '') {
        const v = readTolFromText(comp.value) !== null ? readTolFromText(comp.value) : readTolFromText(comp.rating);
        if (v !== null) suggestions.tolerancePct = v;
      }
      /* İLERİ GERİLİM İÇİN ÖNERİ ÜRETİLMEZ — gerekçesi dosya başında (5-c). */

      const row = {
        id: comp.id,
        refDes: comp.refDes || '?',
        type: comp.type || '',
        typeTr: (def && def.tr) || comp.type || 'Bilinmeyen tip',
        known: !!def && !!COMPONENT_TEST_PROFILES[comp.type],
        value: comp.value || '',
        rating: comp.rating || '',
        partNumber: comp.partNumber || '',
        mode: prof.mode,
        modeTr: mode.tr,
        expectTr: mode.expect,
        fields: prof.fields.slice(),
        needs: prof.needs.slice(),
        asks: prof.asks.slice(),
        polar: dir.polar,
        direction: dir,
        legs: legs,
        wiredLegs: wiredLegs,
        test: test,
        missing: missing,
        advisory: advisory,
        invalid: invalid,
        suggestions: suggestions,
        blocking: missing.length > 0 || invalid.length > 0,
        ready: missing.length === 0 && invalid.length === 0,
        notes: notes
      };
      out.rows.push(row);

      if (row.blocking) {
        out.issues.push({
          id: 'bilesen-tanimsiz', severity: 'error', refDes: row.refDes,
          tr: 'Test parametresi girilmemiş eleman',
          message: row.refDes + ' (' + row.typeTr + ') tanımlanmadan test programı üretilemez: ' +
            (missing.length
              ? missing.map((k) => (COMPONENT_TEST_FIELDS.find((f) => f.key === k) || {}).tr || k).join(', ') + ' boş'
              : 'geçersiz sayısal değer') + '.'
        });
      } else if (advisory.length) {
        out.issues.push({
          id: 'bilesen-eksik-not', severity: 'warning', refDes: row.refDes,
          tr: 'Test koşulu yazılmamış eleman',
          message: row.refDes + ' (' + row.typeTr + ') için ' +
            advisory.map((k) => (COMPONENT_TEST_FIELDS.find((f) => f.key === k) || {}).tr || k).join(', ') +
            ' boş; test koşulu belirsiz kalır.'
        });
      }
      if (!row.known) {
        out.issues.push({
          id: 'bilesen-tip-taninmadi', severity: 'info', refDes: row.refDes,
          tr: 'Tanınmayan eleman tipi',
          message: row.refDes + ' için "' + (comp.type || '(boş)') + '" tipine ait test profili yok; ' +
            'beklenen davranış uydurulmadı, test notu alanına elle yazın.'
        });
      }
    });

    out.rows.sort((a, b) => (a.refDes < b.refDes ? -1 : (a.refDes > b.refDes ? 1 : 0)));
    out.summary.total = out.rows.length;
    out.summary.ready = out.rows.filter((r) => r.ready).length;
    out.summary.blocking = out.rows.filter((r) => r.blocking).length;
    out.summary.advisory = out.rows.filter((r) => !r.blocking && r.advisory.length).length;
    out.summary.unwired = out.rows.filter((r) => !r.wiredLegs).length;
    return out;
  }

  /* ================= Giriş ================= */

  function analyze(state, params) {
    const p = normalizeParams(params);
    /* Adaptör haritası ve bileşen tablosu ağ çözümlemesinden BAĞIMSIZDIR:
     * ağ kurulamayan (ya da hiç kablosu olmayan) bir projede bile konektör
     * pinleri numaralanabilir ve elemanlar tanımlanabilir. Bu yüzden erken
     * çıkışlarda da doldurulurlar. */
    const safe = (fn, fallback) => { try { return fn(); } catch (e) { return fallback; } };
    const emptyAdapters = { rows: [], adapters: [], issues: [], capacity: p.adapterPoints,
      summary: { connectorCount: 0, adapterCount: 0, pointCount: 0, manualCount: 0, autoCount: 0,
        errorCount: 0, warningCount: 0, storedCount: 0 } };
    const emptyComponents = { rows: [], issues: [], fields: COMPONENT_TEST_FIELDS,
      summary: { total: 0, ready: 0, blocking: 0, advisory: 0, unwired: 0 } };
    const empty = {
      params: p, nets: [],
      summary: { netCount: 0, measurable: 0, withLimit: 0, withComponent: 0, unresolved: 0 },
      tempApplied: p.tempC !== null,
      adapters: emptyAdapters, components: emptyComponents
    };
    if (!state || typeof state !== 'object') return empty;
    empty.adapters = safe(() => adapterMap(state, p), emptyAdapters);
    empty.components = safe(() => componentTests(state, null), emptyComponents);
    if (typeof HDrc === 'undefined' || !HDrc.nets) return empty;

    let nets;
    try { nets = HDrc.nets(state); } catch (e) { return empty; }

    const cableById = new Map();
    (Array.isArray(state.cables) ? state.cables : []).forEach((c) => {
      if (c && c.id) cableById.set(c.id, c);
    });

    const rows = nets.map((n) => analyzeNet(n, cableById, p));
    rows.sort((a, b) => {
      const la = (a.pathFrom && a.pathFrom.label) || a.label || '';
      const lb = (b.pathFrom && b.pathFrom.label) || b.label || '';
      return la < lb ? -1 : (la > lb ? 1 : 0);
    });

    const summary = {
      netCount: rows.length,
      measurable: rows.filter((r) => r.accessPoints.length >= 2).length,
      withLimit: rows.filter((r) => r.limitOhm !== null).length,
      withComponent: rows.filter((r) => r.hasComponent).length,
      unresolved: rows.filter((r) => r.pathUnknown).length
    };

    return {
      params: p, nets: rows, summary: summary, tempApplied: p.tempC !== null,
      adapters: empty.adapters,
      components: safe(() => componentTests(state, nets), emptyComponents)
    };
  }

  window.HCirris = {
    DEFAULTS, PARAM_DEFS, ADAPTER_PARAM_DEFS, ALL_PARAM_DEFS, COPPER_ALPHA,
    normalizeParams, wireOhm, tempFactor, analyze,
    /* Adaptör / test noktası haritası */
    ADAPTER_ISSUE_TR, adapterMap, readTestAdapter, ensureAdapter,
    setAdapterId, setPoint, pointNo, defaultAdapterId, orderedPins,
    /* Gömülü bileşen test parametreleri */
    COMPONENT_TEST_MODES, COMPONENT_TEST_PROFILES, COMPONENT_TEST_FIELDS,
    componentTests, componentProfile, componentDirection,
    readComponentTest, ensureComponentTest, setComponentTest,
    readOhmFromText, readTolFromText
  };
})();
