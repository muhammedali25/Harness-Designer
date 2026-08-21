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
      size: '23', awgMin: 28, awgMax: 24, currentA: 3,
      pinPN: 'M39029/58-359', socketPN: 'M39029/56-347',
      tool: 'M22520/2-01', positioner: 'M22520/2-06',
      style: 'crimp-removable', plating: null, tempClass: null, verified: false,
      note: 'Yüksek yoğunluklu Micro-D / minyatür dairesel'
    },
    {
      size: '22D', awgMin: 28, awgMax: 22, currentA: 5,
      pinPN: 'M39029/58-360', socketPN: 'M39029/56-348',
      tool: 'M22520/2-01', positioner: 'M22520/2-08',
      style: 'crimp-removable', plating: null, tempClass: null, verified: true,
      note: 'D38999 standart sinyal kontağı'
    },
    {
      size: '20', awgMin: 24, awgMax: 20, currentA: 7.5,
      pinPN: 'M39029/58-363', socketPN: 'M39029/56-351',
      tool: 'M22520/1-01', positioner: 'M22520/1-02',
      style: 'crimp-removable', plating: null, tempClass: null, verified: true,
      note: 'Genel amaçlı sinyal / düşük güç'
    },
    {
      size: '16', awgMin: 20, awgMax: 16, currentA: 13,
      pinPN: 'M39029/58-364', socketPN: 'M39029/56-352',
      tool: 'M22520/1-01', positioner: 'M22520/1-04',
      style: 'crimp-removable', plating: null, tempClass: null, verified: true,
      note: 'Güç hattı'
    },
    {
      size: '12', awgMin: 14, awgMax: 12, currentA: 23,
      pinPN: 'M39029/58-365', socketPN: 'M39029/56-353',
      tool: 'M22520/1-01', positioner: 'M22520/1-05',
      style: 'crimp-removable', plating: null, tempClass: null, verified: true,
      note: 'Yüksek akım'
    },
    {
      size: '8', awgMin: 10, awgMax: 8, currentA: 46,
      pinPN: 'M39029/58-366', socketPN: 'M39029/56-354',
      tool: 'M22520/23-01', positioner: 'M22520/23-02',
      style: 'crimp-removable', plating: null, tempClass: null, verified: true,
      note: 'Ana güç besleme'
    },
    {
      size: '4', awgMin: 6, awgMax: 4, currentA: 80,
      pinPN: 'M39029/90-529', socketPN: 'M39029/90-530',
      tool: 'M22520/23-01', positioner: 'M22520/23-04',
      style: 'crimp-removable', plating: null, tempClass: null, verified: false,
      note: 'Ağır güç'
    },
    {
      size: '0', awgMin: 2, awgMax: 0, currentA: 150,
      pinPN: '—', socketPN: '—',
      tool: 'Hidrolik / pnömatik pres', positioner: '—',
      style: 'crimp-removable', plating: null, tempClass: null, verified: false,
      note: 'Baraya yakın kesitler; üretici verisi zorunlu'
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
      family: 'MIL-DTL-38999 / MIL-DTL-5015 güç kaviteleri',
      unknown: ['awgMin', 'awgMax', 'currentA', 'pinPN', 'socketPN', 'tool', 'positioner'],
      note: '#12 ile #8 arasında yer alan bir güç boyutudur. Anma akımı için dolaşımda ' +
        'farklı değerler var; MIL-STD-1560 tablosundan doğrulanmadan yazılmadı.'
    }
  ];

  /* İSTENEN AMA VARLIĞI DOĞRULANAMAYAN ADLANDIRMALAR
   * '20HD', '12HD' (yüksek yoğunluk) ve '6', '2', '1/0' boyutları MIL-DTL-38999 /
   * MIL-DTL-26482 / MIL-DTL-5015 ailelerinde STANDART kontak boyutu adı olarak
   * doğrulanamadı. Bu ailelerde yüksek yoğunluk, ayrı bir kontak boyutu değil
   * daha sık kavite yerleşimi ile (çoğunlukla #22D kontakla) sağlanır. Yanlış bir
   * boyut adı, kavite/kontak uyum denetimini (cavity-contact-size-mismatch)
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
   * liste, aynı kavitede kullanılabilen DİĞER yapıları adlandırır; sayısal
   * iddia içermez (bu yüzden güvenlidir) ve hiçbir denetimi beslemez.
   * Amacı, tezgâhın "bu kavitede lehim kuyruklu kontak da olabilir" bilgisini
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
      note: 'D38999 kombine (combination-D) düzenlerinde koaksiyel kontaklar tipik olarak #8 kaviteye oturur; ' +
        'kavite boyutu düzen sayfasından doğrulanmalı. Kıvırma değil, koaksiyel sonlandırma aleti gerekir.' },
    { id: 'twinax-quadrax', tr: 'Twinax / Quadrax kontak',
      pnFamily: null, cavitySizes: null, verified: false,
      note: 'Veri yolu (ör. 1553 / Ethernet) için; kavite boyutu ve alet takımı doğrulanmalı.' },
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

  function toolFor(size) {
    const c = info(size);
    if (!c) return { tool: '', positioner: '' };
    return { tool: c.tool || '', positioner: c.positioner || '' };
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

  window.HContacts = {
    CONTACTS, SIZES, PENDING_SIZES, M39029_SLASH, CONTACT_STYLES, TOOL_FAMILIES,
    info, sizesForAwg, suggestSize, isCompatible,
    awgRangeLabel, partNumberFor, toolFor, currentFor, fitsAwg, hasAwgRange,
    slashInfo, slashOfPartNumber, styleInfo, toolFamily, unverifiedFields
  };
})();
