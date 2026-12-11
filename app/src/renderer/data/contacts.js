/* Harness Designer - Kontak (crimp) ve kıvırma aleti veritabanı
 *
 * MIL-DTL-38999 / MIL-DTL-26482 ailesinde kullanılan M39029 kontakları ve
 * M22520 kıvırma aletleri için REFERANS değerlerdir. Akım değerleri
 * MIL-STD-1560'a göre serbest havada tek kontak içindir.
 *
 * UYARI: Bu tablo tasarım kolaylığı için sunulan bir başlangıç referansıdır.
 * Nihai parça numarası, alet ve pozisyoner seçimi her zaman konektör
 * üreticisinin ilgili veri sayfasından doğrulanmalıdır.
 *
 * ==================== VERİ DURUŞU ====================
 * Bu dosya data/inserts.js ile AYNI duruşu benimser: EKSİK TABLO, YANLIŞ
 * TABLODAN İYİDİR. Gerekçe, bu verinin nereye aktığıdır:
 *
 *   currentA          -> core/drc.js 'current-over-contact' (akım sınırı denetimi)
 *   awgMin / awgMax   -> core/drc.js 'contact-awg-mismatch' (kesit uyum denetimi)
 *   pinPN / socketPN  -> core/derive.js malzeme listesi (SİPARİŞ edilir)
 *   tool / positioner -> ui/crimp.js tezgâh çizelgesi (TEZGÂHTA UYGULANIR)
 *
 * Yanlış bir akım değeri aşırı yüklenen bir kabloya, yanlış bir M39029 slash
 * numarası yanlış siparişe, yanlış bir pozisyoner numarası kopan bir kıvırmaya
 * dönüşür. Bu yüzden emin olunmayan hiçbir sayı/parça numarası yazılmaz; alan
 * `null` bırakılır ve `note` alanında neyin doğrulanması gerektiği söylenir.
 *
 * BİLİNMEYENİN DAVRANIŞI (önemli): awgMin/awgMax `null` olan bir kayıt için
 * isCompatible() `false` DEĞİL `null` döner; yani "uyumsuz" demez, "karar
 * veremem" der ve DRC kuralı o pini sessizce atlar. Bilinmeyen veri yanlış
 * alarm üretmemelidir.
 *
 * KAYIT ALANLARI
 *   size          kontak boyutu anahtarı (BÜYÜK harf; info() büyük harfe çevirir)
 *   awgMin        kabul edilen EN İNCE tel (AWG'de BÜYÜK sayı = ince tel)
 *   awgMax        kabul edilen EN KALIN tel (AWG'de KÜÇÜK sayı = kalın tel)
 *   currentA      MIL-STD-1560 anma akımı (serbest havada tek kontak) | null
 *   pinPN         pim kontak parça numarası | null
 *   socketPN      soket kontak parça numarası | null
 *   tool          M22520 alet gövdesi | null
 *   positioner    pozisyoner | null
 *   style         (YENİ) kontak yapısı: 'crimp-removable' vb. bkz. CONTACT_STYLES
 *   plating       (YENİ) kaplama | null   - kaplama slash sayfasına bağlıdır
 *   tempClass     (YENİ) sıcaklık sınıfı (°C) | null
 *   verified      (YENİ) parça numaraları birbirini doğrulayan kaynaklarda aynı mı?
 *                 false ise kayıt KULLANILABİLİR ama imalattan önce doğrulanmalı.
 *   note          açıklama / doğrulama uyarısı
 * =====================================================
 */
(function () {
  /* ---------------------------------------------------------------------
   * KONTAK KATALOĞU
   *
   * Aşağıdaki 8 kayıt bu dosyanın kurulu çekirdeğidir; SAYISAL DEĞERLERİ VE
   * PARÇA NUMARALARI DEĞİŞTİRİLMEMİŞTİR. Yalnızca açıklayıcı alanlar
   * (style / plating / tempClass / verified) eklenmiştir.
   *
   * `verified: true` yalnızca M39029/58-36x (pim) ve M39029/56-35x (soket)
   * eşleşmesinin birbirini doğrulayan kaynaklarda aynı çıktığı boyutlarda
   * verilmiştir. Geri kalanlar `false` işaretlidir: değer silinmemiştir çünkü
   * mevcut projeler bu değerlere dayanıyor, ama imalattan önce doğrulanmalıdır.
   *
   * SIRALAMA UYARISI: suggestSize() listedeki İLK uygun kaydı döndürür.
   * Yeni kayıtlar bu 8'in ARKASINA eklenmelidir; araya girecek bir kayıt
   * mevcut tasarımların önerilen kontak boyutunu sessizce değiştirir.
   * ------------------------------------------------------------------- */
  const CONTACTS = [
    {
      size: '23', awgMin: null, awgMax: null, currentA: null,
      pinPN: null, socketPN: null,
      tool: null, positioner: null,
      style: 'crimp-removable', plating: null, tempClass: null, verified: false,
      note: '#23 için evrensel M39029 pim/soket ve alet çifti yoktur. Micro-D ve minyatür dairesel kontaklar aynı değildir; üretici parçası seçilmelidir.'
    },
    {
      size: '22D', awgMin: 28, awgMax: 22, currentA: 5,
      pinPN: 'M39029/58-360', socketPN: 'M39029/56-348',
      tool: 'M22520/2-01', positioner: null, positionerByType: { pin: 'M22520/2-09', socket: 'M22520/2-07' },
      style: 'crimp-removable', plating: null, tempClass: null, verified: true,
      source: 'https://www.astrotool.com/wp-content/uploads/2020/11/Astro-Catalog.pdf',
      note: 'D38999 Seri I/III/IV standart sinyal referansı; Seri II soketi ve konumlandırıcısı farklıdır.'
    },
    {
      size: '20', awgMin: 24, awgMax: 20, currentA: 7.5,
      pinPN: 'M39029/58-363', socketPN: 'M39029/56-351',
      tool: 'M22520/1-01', positioner: 'M22520/1-04',
      style: 'crimp-removable', plating: null, tempClass: null, verified: true,
      source: 'https://www.amphenol-aerospace.com/resources/literature/download/38999-catalog',
      note: 'M39029 sinyal/güç kontağı referansı; her konektör ailesine uygulanmaz.'
    },
    {
      size: '16', awgMin: 20, awgMax: 16, currentA: 13,
      pinPN: 'M39029/58-364', socketPN: 'M39029/56-352',
      tool: 'M22520/1-01', positioner: 'M22520/1-04',
      style: 'crimp-removable', plating: null, tempClass: null, verified: true,
      source: 'https://www.astrotool.com/wp-content/uploads/2020/11/Astro-Catalog.pdf',
      note: 'Standart M39029 #16 referansı; alet ve tel aralığı parça bağlamında kontrol edilmiştir.'
    },
    {
      size: '12', awgMin: 14, awgMax: 12, currentA: 23,
      pinPN: 'M39029/58-365', socketPN: 'M39029/56-353',
      tool: 'M22520/1-01', positioner: 'M22520/1-04',
      style: 'crimp-removable', plating: null, tempClass: null, verified: true,
      source: 'https://www.astrotool.com/wp-content/uploads/2020/11/Astro-Catalog.pdf',
      note: 'Standart M39029 #12 referansı; akım demet ve sıcaklık koşullarında ayrıca değerlendirilir.'
    },
    {
      size: '8', awgMin: null, awgMax: null, currentA: null,
      pinPN: null, socketPN: null,
      tool: null, positioner: null,
      style: 'crimp-removable', plating: null, tempClass: null, verified: false,
      note: 'Güç, koaksiyel ve twinaks #8 kontaklar farklıdır. Evrensel güç kontağı P/N ve alet önerisi kaldırıldı; üretici parçası seçilmelidir.'
    },
    {
      size: '4', awgMin: null, awgMax: null, currentA: null,
      pinPN: null, socketPN: null,
      tool: null, positioner: null,
      style: 'crimp-removable', plating: null, tempClass: null, verified: false,
      note: 'M39029/90-529 bir #8 twinaks pimidir; #4 güç kontağı değildir. Güç kontağı ve aleti üretici parçasından seçilmelidir.'
    },
    {
      size: '0', awgMin: null, awgMax: null, currentA: null,
      pinPN: null, socketPN: null,
      tool: null, positioner: null,
      style: 'crimp-removable', plating: null, tempClass: null, verified: false,
      note: 'Üreticiye özgü güç kontağı; evrensel akım, tel aralığı veya alet önerisi verilmez.'
    }
  ];

  const BY_SIZE = {};
  CONTACTS.forEach((c) => { BY_SIZE[c.size] = c; });

  const SIZES = CONTACTS.map((c) => c.size);

  /* ---------------------------------------------------------------------
   * TABLOYA GİRMEYEN BOYUTLAR — NEDEN GİRMEDİKLERİ
   *
   * Bu liste bir "yapılacaklar" listesidir, bir veri kaynağı DEĞİLDİR: hiçbir
   * denetim (core/drc.js) ve hiçbir ekran (ui/*) buradan okumaz. Amacı, bir
   * boyutun tabloda olmamasının "unutulmuş" değil "doğrulanmamış" olduğunu
   * yazılı bırakmaktır. Bir satırın CONTACTS'e taşınabilmesi için `unknown`
   * listesindeki alanların HEPSİ üretici veri sayfasından doldurulmalıdır.
   *
   * Neden buraya konuldular da CONTACTS'e null alanlarla eklenmediler:
   * CONTACTS'teki her kayıt ui/inspector.js'te kontak boyutu açılır listesine
   * düşer ve kullanıcı onu seçebilir. Sayısal alanları boş bir boyutu seçilebilir
   * kılmak, tezgâha "boyut girildi ama alet/akım yok" durumu üretir. Boyut
   * ancak sayıları doğrulandığında listeye çıkar.
   * ------------------------------------------------------------------- */
  const PENDING_SIZES = [
    {
      size: '22M',
      family: 'MIL-DTL-26482 Serisi 1 / MIL-DTL-83723',
      unknown: ['awgMin', 'awgMax', 'currentA', 'pinPN', 'socketPN', 'tool', 'positioner'],
      note: 'Boyut adlandırması gerçektir (22D\'den farklı, daha büyük kıvırma namlusu). ' +
        'Kesit aralığı ve akımı 22D ile AYNI VARSAYILMAMALIDIR; üretici veri sayfasından doğrulanmalı.'
    },
    {
      size: '10',
      family: 'MIL-DTL-38999 / MIL-DTL-5015 güç pinleri',
      unknown: ['awgMin', 'awgMax', 'currentA', 'pinPN', 'socketPN', 'tool', 'positioner'],
      note: '#12 ile #8 arasında yer alan bir güç boyutudur. Anma akımı için dolaşımda ' +
        'farklı değerler var; MIL-STD-1560 tablosundan doğrulanmadan yazılmadı.'
    }
  ];

  /* İSTENEN AMA VARLIĞI DOĞRULANAMAYAN ADLANDIRMALAR
   * '20HD', '12HD' (yüksek yoğunluk) ve '6', '2', '1/0' boyutları MIL-DTL-38999 /
   * MIL-DTL-26482 / MIL-DTL-5015 ailelerinde STANDART kontak boyutu adı olarak
   * doğrulanamadı. Bu ailelerde yüksek yoğunluk, ayrı bir kontak boyutu değil
   * daha sık pin yerleşimi ile (çoğunlukla #22D kontakla) sağlanır. Yanlış bir
   * boyut adı, pin/kontak uyum denetimini (cavity-contact-size-mismatch)
   * sessizce bozacağı için tabloya HİÇ yazılmadı. Kullanıcı bu adların hangi
   * konektör ailesinden geldiğini söylerse doğrulanıp eklenebilir. */

  /* ---------------------------------------------------------------------
   * M39029 SLASH (ALT AİLE) SAYFALARI
   *
   * M39029/56-348 gibi bir numarada '/56' kontağın TÜRÜNÜ (cinsiyet, yapı,
   * kaplama) belirleyen alt aile sayfasıdır; '-348' o sayfadaki tekil parçadır.
   * Aşağıda YALNIZCA anlamı emin olunan sayfalar 'verified: true' işaretlidir.
   * gender: null olan satırlar "bu sayfa vardır ama cinsiyetini/yapısını burada
   * iddia etmiyoruz" demektir — DFARS/üretici veri sayfasından doğrulanmalıdır.
   * ------------------------------------------------------------------- */
  const M39029_SLASH = [
    { slash: '/56', gender: 'socket', verified: true,
      note: 'Soket (dişi) kıvırmalı çıkarılabilir kontak. Tablodaki -347..-354 kayıtları bu sayfadandır.' },
    { slash: '/58', gender: 'pin', verified: true,
      note: 'Pim (erkek) kıvırmalı çıkarılabilir kontak. Tablodaki -359..-366 kayıtları bu sayfadandır.' },
    { slash: '/57', gender: null, verified: false,
      note: 'Sayfa mevcuttur; cinsiyeti/yapısı doğrulanmadı — üretici veri sayfasından doğrulanmalı.' },
    { slash: '/63', gender: null, verified: false,
      note: 'Sayfa mevcuttur; cinsiyeti/yapısı doğrulanmadı — üretici veri sayfasından doğrulanmalı.' },
    { slash: '/64', gender: null, verified: false,
      note: 'Sayfa mevcuttur; cinsiyeti/yapısı doğrulanmadı — üretici veri sayfasından doğrulanmalı.' },
    { slash: '/90', gender: null, verified: false,
      note: 'Tabloda #4 boyutu için kullanılıyor (-529 pim, -530 soket olarak girilmiş). ' +
        'Bu eşleme doğrulanmadı; sipariş öncesi kontrol edilmeli.' }
  ];

  /* ---------------------------------------------------------------------
   * KONTAK YAPILARI (TÜRLERİ)
   *
   * CONTACTS tablosundaki her kayıt 'crimp-removable' yapısındadır. Aşağıdaki
   * liste, aynı pinde kullanılabilen DİĞER yapıları adlandırır; sayısal
   * iddia içermez (bu yüzden güvenlidir) ve hiçbir denetimi beslemez.
   * Amacı, tezgâhın "bu pinde lehim kuyruklu kontak da olabilir" bilgisini
   * kaybetmemesidir. Parça numarası ailesi emin olunmadığı için null'dır.
   * ------------------------------------------------------------------- */
  const CONTACT_STYLES = [
    { id: 'crimp-removable', tr: 'Kıvırmalı, çıkarılabilir (arkadan takılır/sökülür)',
      pnFamily: 'M39029', cavitySizes: null, verified: true,
      note: 'Bu dosyadaki CONTACTS kayıtlarının tamamı bu yapıdadır.' },
    { id: 'solder-cup', tr: 'Lehim kuyruklu (solder cup)',
      pnFamily: null, cavitySizes: null, verified: false,
      note: 'Kıvırma aleti/pozisyoneri YOKTUR; tezgâh çizelgesinde kıvırma adımı yerine lehim adımı çıkar.' },
    { id: 'pc-tail', tr: 'Baskılı devre kuyruğu (PC tail)',
      pnFamily: null, cavitySizes: null, verified: false,
      note: 'Kart üstü konektörlerde; demet tarafında kıvırma yoktur.' },
    { id: 'thermocouple', tr: 'Termokupl kontağı (alaşım)',
      pnFamily: null, cavitySizes: null, verified: false,
      note: 'Gövdesi bakır DEĞİL, termokupl alaşımıdır; kablo alaşımıyla EŞLEŞMELİDİR ' +
        '(uyumsuz alaşım parazit termo-gerilim üretir). Alaşım/parça numarası doğrulanmalı.' },
    { id: 'coaxial', tr: 'Koaksiyel kontak',
      pnFamily: null, cavitySizes: ['8'], verified: false,
      note: 'D38999 kombine (combination-D) düzenlerinde koaksiyel kontaklar tipik olarak #8 pine oturur; ' +
        'pin boyutu düzen sayfasından doğrulanmalı. Kıvırma değil, koaksiyel sonlandırma aleti gerekir.' },
    { id: 'twinax-quadrax', tr: 'Twinax / Quadrax kontak',
      pnFamily: null, cavitySizes: null, verified: false,
      note: 'Veri yolu (ör. 1553 / Ethernet) için; pin boyutu ve alet takımı doğrulanmalı.' },
    { id: 'power', tr: 'Güç kontağı',
      pnFamily: 'M39029', cavitySizes: ['8', '4', '0'], verified: false,
      note: 'Tablodaki #8/#4/#0 kayıtları bu amaçla kullanılır; ayrı bir parça ailesi değildir.' }
  ];

  /* ---------------------------------------------------------------------
   * M22520 ALET GÖVDELERİ
   *
   * Gövde (frame) + pozisyoner + seçici ayarı (selector setting) üçlüsünden
   * burada yalnızca GÖVDE tanımlanır. Seçici ayarı tel kesitine ve kontağa göre
   * değişir, alet veri sayfasından okunur ve UYDURULAMAZ; bkz. data/crimpspec.js
   * içindeki TOOL_SELECTION / SELECTOR_SETTING_NOTE.
   * ------------------------------------------------------------------- */
  const TOOL_FAMILIES = [
    { frame: 'M22520/1', tr: '4 çeneli (4-indent) el tipi kıvırma aleti gövdesi',
      positionerFamily: 'M22520/1-xx', awgRange: null, verified: true,
      note: 'Tablodaki #20/#16/#12 kayıtları bu gövdeyi kullanır. Kapsadığı AWG aralığı alet veri sayfasından doğrulanmalı.' },
    { frame: 'M22520/2', tr: 'Minyatür 4 çeneli el tipi kıvırma aleti gövdesi',
      positionerFamily: 'M22520/2-xx', awgRange: null, verified: true,
      note: 'Tablodaki #23/#22D kayıtları bu gövdeyi kullanır. Kapsadığı AWG aralığı doğrulanmalı.' },
    { frame: 'M22520/7', tr: null,
      positionerFamily: null, awgRange: null, verified: false,
      note: 'Gövde mevcuttur; hangi kontak boyutlarına hizmet ettiği doğrulanmadı.' },
    { frame: 'M22520/23', tr: null,
      positionerFamily: 'M22520/23-xx', awgRange: null, verified: false,
      note: 'Tabloda #8 ve #4 için kullanılıyor; gövde/pozisyoner eşlemesi doğrulanmalı.' }
  ];

  function info(size) {
    return BY_SIZE[String(size || '').toUpperCase()] || null;
  }

  /* Bir kaydın AWG aralığı BİLİNİYOR mu? null aralık "uyumsuz" değil
   * "karar verilemez" demektir; bu ayrım yanlış DRC alarmını önler. */
  function hasAwgRange(contact) {
    return !!contact &&
      isFinite(Number(contact.awgMin)) && contact.awgMin !== null &&
      isFinite(Number(contact.awgMax)) && contact.awgMax !== null;
  }

  /* AWG değerinde küçük sayı = kalın kablo. awgMin kalın uçtur. */
  function fitsAwg(contact, awg) {
    if (awg == null || String(awg).trim() === '') return false;
    const n = Number(awg);
    if (!isFinite(n)) return false;
    if (!hasAwgRange(contact)) return false;   // aralık bilinmiyor -> öneri üretme
    return n >= contact.awgMax && n <= contact.awgMin;
  }

  /* Verilen AWG için uygun kontak boyutları (en küçükten büyüğe). */
  function sizesForAwg(awg) {
    return CONTACTS.filter((c) => fitsAwg(c, awg));
  }

  /* Verilen AWG için önerilen (en küçük uygun) kontak boyutu. */
  function suggestSize(awg) {
    const list = sizesForAwg(awg);
    return list.length ? list[0].size : null;
  }

  /* Kontak boyutu ile AWG uyumlu mu?
   * null = karar verilemez (bilinmeyen boyut VEYA aralığı doğrulanmamış kayıt) */
  function isCompatible(size, awg) {
    const c = info(size);
    if (!c) return null;              // bilinmeyen boyut -> karar verilemez
    if (!hasAwgRange(c)) return null; // aralığı doğrulanmamış kayıt -> karar verilemez
    return fitsAwg(c, awg);
  }

  function awgRangeLabel(size) {
    const c = info(size);
    if (!c) return '';
    if (!hasAwgRange(c)) return 'AWG aralığı doğrulanmadı';
    return c.awgMax === c.awgMin ? ('AWG ' + c.awgMin) : ('AWG ' + c.awgMin + '–' + c.awgMax);
  }

  /* Cinsiyete göre kontak parça numarası.
   * null (doğrulanmamış) parça numarası '' olarak döner: çağıranlar (core/derive.js,
   * ui/library.js) metin bekliyor ve boş metni "veri yok" olarak zaten doğru
   * işliyor. 'null' yazısının malzeme listesine sızmasını engeller. */
  function partNumberFor(size, contactType) {
    const c = info(size);
    if (!c) return '';
    const v = contactType === 'socket' ? c.socketPN : c.pinPN;
    return v || '';
  }

  function toolFor(size, contactType) {
    const c = info(size);
    if (!c) return { tool: '', positioner: '' };
    return { tool: c.tool || '', positioner: (c.positionerByType ? c.positionerByType[contactType] : c.positioner) || '' };
  }

  // Size alone does not establish a contact system. Never put M39029
  // contacts into a JST, USB, soldered or unknown connector automatically.
  function referenceAllowed(conn) {
    if (!conn) return false;
    if (window.HSchema?.connectorTermination && HSchema.connectorTermination(conn) !== 'crimp') return false;
    const text=[conn.family,conn.partNumber,conn.libraryId,conn.shell && conn.shell.style].join(' ');
    if (!/38999|MS2746[678]/i.test(text)) return false;
    if (/38999-2-|(?:Seri|Series)\s*II\b|38999\s+II\b|D38999\/(?:21|23|25|27)\b/i.test(text)) return false;
    const entry=conn.libraryId && window.HLibrary && HLibrary.findById(conn.libraryId);
    return !entry || !/hermetik|hermetic/i.test([entry.name,entry.note].join(' '));
  }

  /* Akım sınırı. undefined ASLA dönmez: core/drc.js 'current-over-contact'
   * kuralı `limit === null` kontrolüyle "sınır bilinmiyor -> denetleme" kararı
   * verir; undefined dönerse karşılaştırma sessizce yanlış sonuç üretir. */
  function currentFor(size) {
    const c = info(size);
    if (!c) return null;
    return (c.currentA === undefined || c.currentA === '') ? null : c.currentA;
  }

  /* Bir slash sayfasının anlamı (bilinmiyorsa null döner) */
  function slashInfo(slash) {
    const key = String(slash || '').trim();
    for (let i = 0; i < M39029_SLASH.length; i++) {
      if (M39029_SLASH[i].slash === key) return M39029_SLASH[i];
    }
    return null;
  }

  /* Bir parça numarasının slash sayfası (ör. 'M39029/56-348' -> '/56') */
  function slashOfPartNumber(pn) {
    const m = /^M39029(\/\d+)-/.exec(String(pn || '').trim().toUpperCase());
    return m ? m[1] : null;
  }

  function styleInfo(id) {
    const key = String(id || '').trim();
    for (let i = 0; i < CONTACT_STYLES.length; i++) {
      if (CONTACT_STYLES[i].id === key) return CONTACT_STYLES[i];
    }
    return null;
  }

  function toolFamily(frame) {
    const key = String(frame || '').trim().toUpperCase();
    for (let i = 0; i < TOOL_FAMILIES.length; i++) {
      if (TOOL_FAMILIES[i].frame.toUpperCase() === key) return TOOL_FAMILIES[i];
    }
    return null;
  }

  /* Bir kayıtta imalat öncesi doğrulanması gereken alanlar.
   * Tezgâha/siparişe çıkmadan önce nelerin eksik olduğunu tek yerden söyler. */
  function unverifiedFields(size) {
    const c = info(size);
    if (!c) return null;
    const miss = [];
    ['awgMin', 'awgMax', 'currentA', 'pinPN', 'socketPN', 'tool', 'positioner']
      .forEach((k) => { if (c[k] === null || c[k] === undefined || c[k] === '') miss.push(k); });
    if (!c.verified) miss.push('verified');
    return miss;
  }

  /* Boyut referansı ile sipariş edilebilir kullanıcı kontağı ayrı kayıtlardır.
     Liste her açılışta okunur: sunucu/XML ile eklenen kontak da seçilebilir. */
  function catalogParts() {
    return window.HLibrary && HLibrary.getCustomParts ? HLibrary.getCustomParts('contact') : [];
  }

  // Öneri, pine kaydedilmiş P/N ve katalog bağı farklı bilgilerdir.
  function pinContact(conn, pin, awg, catalog) {
    const type = (pin.contactType || conn.gender) === 'socket' ? 'socket' : 'pin';
    const linked = !!pin.contactCatalogId;
    const number = String(pin.contactPN || '').trim();
    const separateCrimp = !window.HSchema?.connectorTermination || HSchema.connectorTermination(conn, pin) === 'crimp';
    const reference = !linked && !number && separateCrimp && referenceAllowed(conn);
    const size = pin.contactSize || (reference && awg ? suggestSize(awg) : '') || '';
    if (!number) {
      const suggested = reference && size ? partNumberFor(size, type) : '';
      return { type, size, kind: suggested ? 'suggested' : 'missing', pn: suggested || '', assigned: false, reference };
    }
    if (!linked) return { type, size, kind: 'entered', pn: number, assigned: true };
    const record = catalog ? catalog.get(pin.contactCatalogId) : catalogParts().find(r => r.id === pin.contactCatalogId);
    const catalogPn = record && String((type === 'socket' ? record.socketPN : record.pinPN) || '').trim();
    const checked = record && catalogPn === number &&
      (window.HLibrary && HLibrary.isUnverified ? !HLibrary.isUnverified(record) : record.verified === true);
    return {
      type, size, pn: number, assigned: true,
      kind: !record ? 'saved' : checked ? 'catalog' : 'review'
    };
  }

  /* Katalogdan yazılan değerin anlık kopyası projede saklanır. null alanın
   * elden geldiğini veya bilinmediğini belirtir. Doğrudan model düzenlemeleri
   * de eski katalog kopyasından ayrıştıkları sürece el girdisi sayılır. */
  function mergeCatalogFields(target, fields, next, snapshot, legacy, uncertain) {
    const sources = {};
    for (const [field, empty] of Object.entries(fields)) {
      if (Object.hasOwn(next, field)) {
        target[field] = next[field];
        sources[field] = next[field];
        continue;
      }
      const recorded = Object.hasOwn(snapshot || {}, field);
      const catalogValue = recorded ? snapshot[field] : (legacy ? legacy[field] : target[field]);
      if (catalogValue != null && String(target[field]).trim() === String(catalogValue).trim()) {
        if (!recorded && !legacy && String(catalogValue).trim() !== '') uncertain.push(field);
        target[field] = empty;
      }
      sources[field] = null;
    }
    return sources;
  }

  function markManualField(target, field, provenanceKey) {
    target[provenanceKey] = { ...target[provenanceKey], [field]: null };
  }

  function setManualField(target, field, value, provenanceKey, linked) {
    target[field] = value;
    if (linked) markManualField(target, field, provenanceKey);
  }

  const CONTACT_FIELDS = {
    contactSize: '', crimpTool: '', contactPositioner: '', contactStockNo: '',
    contactManufacturer: '', contactStripLengthMm: null
  };
  const CONTACT_SPEC_FIELDS = { awgMin: null, awgMax: null, currentA: null };

  function contactFields(record, gender) {
    const filled = value => value != null && String(value).trim() !== '';
    const values = {};
    const stock = window.HLibrary?.currentStock ? HLibrary.currentStock(record) : record.ehsimStockNo;
    for (const [field, value] of [
      ['contactSize', record.size], ['crimpTool', record.tool],
      ['contactPositioner', record.positionerByType?.[gender] || record.positioner],
      ['contactStockNo', stock], ['contactManufacturer', record.manufacturer]
    ]) {
      if (filled(value)) values[field] = String(value).trim();
    }
    const strip = Number(record.stripLengthMm);
    if (filled(record.stripLengthMm) && Number.isFinite(strip) && strip >= 0) values.contactStripLengthMm = strip;
    const spec = {};
    for (const field of Object.keys(CONTACT_SPEC_FIELDS)) {
      if (filled(record[field])) spec[field] = record[field];
    }
    return { values, spec };
  }

  function applyContactFields(pin, next) {
    const previous = pin.contactCatalogId && catalogParts().find(record => record.id === pin.contactCatalogId);
    /* Kaydedilmiş eski projede eşleşen alanlar katalogdan gelmiştir.
     * Önceki kayıt yoksa işaretlenmemiş değerler yeni parçaya devredilmez. */
    const legacy = previous ? contactFields(previous, pin.contactType)
      : pin.contactCatalogId ? { values: null, spec: null }
      : { values: {}, spec: {} };
    const snapshot = pin.contactCatalogFields;
    const spec = { ...pin.contactSpec };
    const uncertain = [];
    pin.contactCatalogFields = mergeCatalogFields(pin, CONTACT_FIELDS, next.values, snapshot, legacy.values, uncertain);
    const specSources = mergeCatalogFields(spec, CONTACT_SPEC_FIELDS, next.spec, snapshot, legacy.spec, uncertain);
    Object.assign(pin.contactCatalogFields, specSources);
    pin.contactSpec = { ...CONTACT_SPEC_FIELDS, ...spec };
    return uncertain;
  }

  function setManualPartNumber(pin, value, onUncertain) {
    const pn = String(value || '').trim();
    if (pn === String(pin.contactPN || '').trim()) return false;
    if (pin.contactCatalogId) {
      const uncertain = applyContactFields(pin, { values: {}, spec: {} });
      delete pin.contactCatalogId;
      delete pin.contactCatalogFields;
      if (uncertain.length) onUncertain?.(uncertain);
    }
    pin.contactPN = pn;
    pin.contactInstalled = !!pn;
    pin.contactUnverified = !!pn;
    return true;
  }

  function assignPart(pin, record, type) {
    if (!pin || pin.isShell || !record) return { ok: false, reason: 'Geçerli bir sinyal pini ve kontak seçin.' };
    const gender = (type || pin.contactType) === 'socket' ? 'socket' : 'pin';
    const pn = String((gender === 'socket' ? record.socketPN : record.pinPN) ?? '').trim();
    if (!pn) return { ok: false, reason: 'Seçilen kontak için bu cinsiyette parça numarası tanımlı değil.' };
    const uncertain = applyContactFields(pin, contactFields(record, gender));
    pin.contactCatalogId = record.id;
    pin.contactPN = pn;
    pin.contactType = gender;
    pin.contactUnverified = window.HLibrary && HLibrary.isUnverified ? HLibrary.isUnverified(record) : record.verified !== true;
    pin.contactInstalled = true;
    return { ok: true, uncertain };
  }

  function clearPart(pin) {
    ['contactCatalogId', 'contactCatalogFields', 'contactPositioner', 'contactStockNo', 'contactManufacturer',
      'contactStripLengthMm', 'contactSpec', 'contactUnverified', 'contactInstalled'].forEach(k => { delete pin[k]; });
    pin.contactPN = '';
    pin.crimpTool = '';
  }

  function isInstalled(state, connector, pin) {
    return !pin.isShell && (pin.contactInstalled === true || HSchema.wiresAtPin(state, 'connector', connector.id, pin.id).length > 0);
  }

  function pinCompatible(pin, awg) {
    if (!pin.contactCatalogId) return isCompatible(pin.contactSize, awg);
    return hasAwgRange(pin.contactSpec) ? fitsAwg(pin.contactSpec, awg) : null;
  }

  function pinCurrent(pin) {
    if (!pin.contactCatalogId) return currentFor(pin.contactSize);
    const value = pin.contactSpec && pin.contactSpec.currentA;
    return value != null && value !== '' && Number.isFinite(Number(value)) && Number(value) >= 0 ? Number(value) : null;
  }

  function pinRangeLabel(pin) {
    if (!pin.contactCatalogId) return awgRangeLabel(pin.contactSize);
    const s = pin.contactSpec;
    return hasAwgRange(s) ? 'AWG ' + s.awgMax + '–' + s.awgMin : '';
  }

  window.HContacts = {
    mergeCatalogFields, markManualField, setManualField,
    catalogParts, pinContact, setManualPartNumber, assignPart, clearPart, isInstalled, pinCompatible, pinCurrent, pinRangeLabel,
    CONTACTS, SIZES, PENDING_SIZES, M39029_SLASH, CONTACT_STYLES, TOOL_FAMILIES,
    info, sizesForAwg, suggestSize, isCompatible,
    awgRangeLabel, partNumberFor, toolFor, currentFor, fitsAwg, hasAwgRange,
    slashInfo, slashOfPartNumber, styleInfo, toolFamily, unverifiedFields, referenceAllowed
  };
})();
