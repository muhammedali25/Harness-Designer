/* Harness Designer - Çeviri altyapısı (i18n)
 * =============================================================================
 *
 * BU DOSYA NE YAPAR
 *   Uygulamadaki SABİT metinleri (etiket, başlık, kural adı, denetim mesajı)
 *   Türkçe ve İngilizce olarak tutar ve istenen dilde üretir.
 *
 * -----------------------------------------------------------------------------
 * 1) NEDEN İKİ AYRI DİL KAYNAĞI VAR — t() ve d()
 * -----------------------------------------------------------------------------
 * Bu uygulamada dil TEK bir ayar DEĞİLDİR. İki bağımsız dil vardır:
 *
 *   ARAYÜZ DİLİ (ui lang)   — KİŞİSEL tercihtir. Ekranı kim kullanıyorsa onun
 *                             okuduğu dildir. Makineye/kullanıcıya aittir,
 *                             projeye değil. localStorage'da saklanır.
 *
 *   BELGE DİLİ (doc lang)   — PROJE verisidir. state.meta.docLang alanında
 *                             durur, proje dosyasıyla birlikte taşınır ve
 *                             revizyonla birlikte gider.
 *
 * Gerçek iş akışı bu ayrımı zorunlu kılar: Türk personel arayüzü TÜRKÇE
 * kullanır, ama müşteriye giden çizim İNGİLİZCE basılır. Tek bir "dil" ayarı
 * olsaydı, İngilizce PDF üretmek için operatörün önce kendi arayüzünü
 * İngilizceye çevirmesi, sonra geri alması gerekirdi — ve geri almayı unuttuğu
 * gün ya yanlış dilde çalışır ya yanlış dilde belge basar.
 *
 * Bu yüzden iki AYRI çağrı vardır ve isimleri bilerek kısadır:
 *
 *   t(key, vars)          ARAYÜZ metni. Dili SORMAZ; getUiLang() ne diyorsa
 *                         onu kullanır. Çağıran taraf dili bilmek zorunda
 *                         değildir, çünkü ekranda tek bir doğru cevap vardır.
 *
 *   d(key, lang, vars)    BELGE metni. Dil ZORUNLU parametredir.
 *
 * d()'nin dili neden zorunlu: PDF üretilirken arayüz Türkçe, belge İngilizce
 * olabilir. d() dili varsayılana düşseydi, çağıran tarafta unutulan tek bir
 * parametre SESSİZCE Türkçe antetli bir "İngilizce" belge üretirdi. Yanlış
 * dilde basılmış bir çizim, hiç basılmamış bir çizimden kötüdür: birincisi
 * müşteriye gider, ikincisi fark edilir. Bu yüzden d() dilsiz çağrıldığında
 * ÇÖKER (TypeError). Gürültülü hata, sessiz yanlış belgeden iyidir.
 *
 * REDDEDİLEN ALTERNATİFLER
 *   - Tek t(key, lang) ve lang varsayılanı: yukarıdaki sessiz hata tam olarak
 *     bu tasarımda oluşur. Reddedildi.
 *   - d()'nin dilsiz çağrıda null/boş dönmesi: ekranda/belgede boş etiket
 *     bırakır; boş etiket yanlış etiketten daha zor fark edilir. Reddedildi.
 *   - "Belge dili de kişisel ayar olsun": aynı projeyi açan iki kişi farklı
 *     dilde PDF üretirdi; aynı revizyon numarası iki farklı belgeye karşılık
 *     gelirdi. Belge dili PROJENİN özelliğidir. Reddedildi (bkz. core/schema.js).
 *
 * -----------------------------------------------------------------------------
 * 2) EKSİK ÇEVİRİ NEDEN TÜRKÇE'YE DÜŞER
 * -----------------------------------------------------------------------------
 * Bir anahtar istenen dilde yoksa:
 *   a) ÇÖKMEZ            — tek bir eksik etiket yüzünden ekran/PDF kaybolmaz.
 *   b) SESSİZ GEÇMEZ     — missing() listesine yazılır, test bu listeyi okur.
 *   c) TÜRKÇE'YE düşer   — Türkçe bu uygulamanın kaynak dilidir; her metin
 *                          önce Türkçe yazılır, İngilizcesi sonra eklenir.
 *                          Yani Türkçe karşılık her zaman VARDIR ve doğrudur.
 *   d) Türkçesi de yoksa ANAHTARIN KENDİSİ döner ('pdf.antet.drawnBy' gibi).
 *
 * Boş string DÖNDÜRÜLMEZ. Ekranda boş bir etiket "burada bir şey eksik"
 * demez, "burada bir şey yok" der; gözden kaçar ve teslimatla birlikte gider.
 * Yanlış dilde ya da ham anahtar görünen bir etiket ise ilk bakışta yakalanır.
 *
 * -----------------------------------------------------------------------------
 * 3) NELER ÇEVRİLMEZ
 * -----------------------------------------------------------------------------
 * KULLANICI VERİSİ HİÇBİR KOŞULDA ÇEVRİLMEZ. Yalnızca uygulamanın kendi SABİT
 * metinleri çevrilir. Çevrilmeyenler:
 *
 *   - Proje adı, tanım, platform, gizlilik derecesi metni
 *   - Parça numaraları, EHSİM stok numaraları, Ref Des'ler, CAGE kodu
 *   - Sinyal adları, pin etiketleri, kablo etiketleri
 *   - Kullanıcının yazdığı imalat notları, montaj adımları, kablo notları
 *   - Revizyon açıklamaları, test planı satırları, BOM satır metinleri
 *   - Kütüphane kayıtlarındaki üretici metinleri ve parça açıklamaları
 *
 * NEDEN: bunlar mühendislik kaydıdır, arayüz metni değil. "GND_RTN" sinyali
 * İngilizce belgede "GND_RTN"dir; çevrilirse test cihazı nokta listesiyle,
 * kablo etiketiyle ve müşterinin arayüz belgesiyle uyuşmaz. Operatörün elle
 * yazdığı bir imalat notunu makine çevirisiyle değiştirmek, mühendisin
 * imzaladığı metni değiştirmek demektir — belge artık onaylanan belge değildir.
 *
 * Biri gelip "notları da çevirelim" derse cevap budur: not KULLANICI VERİSİDİR.
 * İngilizce not isteniyorsa notu İngilizce yazmak gerekir; çeviri katmanının
 * işi değildir.
 *
 * -----------------------------------------------------------------------------
 * 4) SÖZLÜK NEREDE DURUYOR — ALAN ALAN, TEK KAYIT NOKTASI
 * -----------------------------------------------------------------------------
 * Bu dosya TÜM metinleri içermez. Yalnızca ortak/kabuk metinlerini ve KAYIT
 * DEFTERİNİ tutar. Her alan kendi sözlüğünü kendi dosyasında taşır ve yüklenince
 * register() ile buraya bildirir:
 *
 *   core/i18n.js        common.* , lang.*        (ortak, kabuk)
 *   core/drc.js         drc.*                    (kural adları, bulgular)
 *   pdf-template.js     pdf.*                    (antet, tablo başlıkları)
 *   ui/*.js             ui.*                     (arayüz ajanı ekleyecek)
 *
 * NEDEN TEK DOSYA DEĞİL (1300 metin ölçütü)
 *   - 1300 satırlık tek sözlük dosyası, üzerinde paralel çalışan herkesin
 *     çakıştığı tek nokta olur; her arayüz değişikliği aynı dosyaya dokunur.
 *   - Metin, onu kullanan koddan uzaklaşınca bayatlar: kural silinir, çevirisi
 *     sözlükte kalır; kimse silmeye cesaret edemez çünkü kim kullanıyor bilinmez.
 *   - Bir modül tek başına yüklendiğinde (41 test paketi bunu yapıyor) kendi
 *     metinlerine sahip olmalıdır; sözlük ayrı dosyadaysa modül metinsiz kalır.
 *   - register() hepsini İKİ düz haritada birleştirdiği için missing() ve
 *     anahtar-kümesi denetimi yine TEK yerden, TÜM uygulama için yapılabilir.
 *
 * NEDEN DÜZ ANAHTAR ('pdf.antet.drawnBy'), İÇ İÇE NESNE DEĞİL
 *   - İki dilin anahtar kümesini karşılaştırmak tek Object.keys() ile biter;
 *     iç içe nesnede özyinelemeli gezinti gerekir (ve gezinti hatası =
 *     yakalanmayan eksik çeviri).
 *   - Anahtar metin olarak aranabilir: grep 'pdf.antet.drawnBy' hem tanımı hem
 *     tüm kullanımları bulur.
 *
 * NEDEN tr VE en AYRI HARİTALAR ({ tr:{...}, en:{...} }), ANAHTAR BAŞINA
 * EŞLEŞTİRİLMİŞ ÇİFT ({ key: {tr,en} }) DEĞİL
 *   Eşleştirilmiş çift, bir dildeki eksiği yapısal olarak İMKÂNSIZ kılardı —
 *   kulağa iyi geliyor ama denetimi de imkânsız kılar: yarım bırakılmış çeviri
 *   'en' alanına Türkçe metin yazılarak "tamamlanır" ve kimse fark etmez.
 *   Ayrı haritalarda eksik anahtar GÖRÜNÜR bir boşluktur; anahtar kümesi
 *   karşılaştırması (tests/i18n-test.js) onu yakalar.
 *
 * -----------------------------------------------------------------------------
 * 5) DEĞİŞKENLER (vars) VE İÇ İÇE METİN
 * -----------------------------------------------------------------------------
 * Şablonlar {ad} yer tutucusu kullanır: 'AWG{awg} kablo'.
 * Bir değişkenin değeri şunlardan biri olabilir:
 *   - sade değer (string/sayı)            → olduğu gibi basılır
 *   - { key, vars }                       → o dilde ÇÖZÜLÜR (iç içe metin)
 *   - { $join: [...], max: n }            → liste; ilk n eleman ', ' ile
 *                                           birleşir, kalan ' … (+k)' olur
 *   - dizi                                → ', ' ile birleşir
 *
 * İç içe çözüm NEDEN gerekli: bir DRC bulgusu "J1-3 — konektör pinsi" gibi
 * parçalar içerir; bu parçalar da çevrilmelidir. Bulgu üretilirken dil BİLİNMEZ
 * (bkz. core/drc.js), bu yüzden parça da hazır metin değil, anahtar olarak
 * taşınır ve gösterim anında hedef dilde çözülür.
 */
(function () {
  'use strict';

  const DEFAULT_LANG = 'tr';

  /* Desteklenen diller. Her dilin adı HER dilde yazılır: dil seçim listesi
   * arayüz dili ne olursa olsun okunabilir olmalıdır. `native`, listeyi
   * kullanıcının kendi dilinde göstermek isteyen arayüz içindir. */
  const LANGS = [
    { id: 'tr', tr: 'Türkçe', en: 'Turkish', native: 'Türkçe' },
    { id: 'en', tr: 'İngilizce', en: 'English', native: 'English' }
  ];

  const LANG_IDS = LANGS.map((l) => l.id);

  function isLang(id) { return LANG_IDS.indexOf(id) >= 0; }

  /* ================= Sözlük deposu ================= */

  /* Dil başına TEK düz harita. register() buraya yazar. */
  const DICT = {};
  LANG_IDS.forEach((id) => { DICT[id] = {}; });

  /* Eksik çeviri kaydı: 'lang key' -> { key, lang }.
   * Set/Map kullanılıyor çünkü aynı eksik anahtar ekran her çizildiğinde
   * yeniden istenir; liste tekrarlarla şişmemelidir. */
  const MISSING = new Map();

  function noteMissing(key, lang) {
    const k = lang + ' ' + key;
    if (!MISSING.has(k)) MISSING.set(k, { key: key, lang: lang });
  }

  /* Bir alanın sözlüğünü kaydeder: register({ tr: {...}, en: {...} }).
   *
   * Aynı anahtar iki kez kaydedilirse SONRAKİ kazanır ve konsola uyarı düşer.
   * Sessizce ezmek, iki alanın aynı ada talip olduğu çakışmayı gizlerdi;
   * çökmek ise tek bir isim çakışması yüzünden uygulamayı açılmaz yapardı. */
  function register(bundle) {
    if (!bundle || typeof bundle !== 'object') return;
    LANG_IDS.forEach((lang) => {
      const src = bundle[lang];
      if (!src || typeof src !== 'object') return;
      const dst = DICT[lang];
      Object.keys(src).forEach((key) => {
        if (Object.prototype.hasOwnProperty.call(dst, key) && dst[key] !== src[key]) {
          try {
            console.warn('[i18n] anahtar yeniden tanımlandı: ' + key + ' (' + lang + ')');
          } catch (e) { /* yoksay */ }
        }
        dst[key] = src[key];
      });
    });
  }

  /* ================= Biçimleme ================= */

  /* Bir değişken değerini hedef dilde metne çevirir.
   * Sade değerler dokunulmadan basılır — kullanıcı verisi buradan geçer ve
   * ASLA çeviriye sokulmaz (bkz. dosya başı, bölüm 3). */
  function resolveVar(v, lang, depth) {
    if (v == null) return '';
    if (typeof v === 'string' || typeof v === 'number' || typeof v === 'boolean') return String(v);
    if (depth > 8) return String(v);                       /* döngü kilidi */

    if (Array.isArray(v)) {
      return v.map((x) => resolveVar(x, lang, depth + 1)).join(', ');
    }
    if (typeof v === 'object') {
      /* Kısaltmalı liste: joinShort() ile aynı biçim ('a, b … (+3)').
       * Biçim BİLEREK dilden bağımsızdır; '…' ve '+3' her iki dilde aynıdır. */
      if (Array.isArray(v.$join)) {
        const max = v.max > 0 ? v.max : 8;
        const parts = v.$join.map((x) => resolveVar(x, lang, depth + 1));
        const head = parts.slice(0, max).join(', ');
        return parts.length > max ? (head + ' … (+' + (parts.length - max) + ')') : head;
      }
      /* İç içe metin */
      if (typeof v.key === 'string') return lookup(v.key, lang, v.vars, depth + 1);
    }
    return String(v);
  }

  /* {ad} yer tutucularını doldurur. Karşılığı olmayan yer tutucu OLDUĞU GİBİ
   * bırakılır ('{awg}'): silmek metni sessizce bozardı, ham yer tutucu ise
   * gözle görülür ve düzeltilir. */
  function fill(template, vars, lang, depth) {
    if (!vars) return template;
    return String(template).replace(/\{([A-Za-z0-9_]+)\}/g, function (m, name) {
      if (!Object.prototype.hasOwnProperty.call(vars, name)) return m;
      return resolveVar(vars[name], lang, depth || 0);
    });
  }

  /* Çekirdek arama. Eksik çeviri politikası burada tek yerde uygulanır. */
  function lookup(key, lang, vars, depth) {
    const map = DICT[lang] || {};
    if (Object.prototype.hasOwnProperty.call(map, key)) {
      return fill(map[key], vars, lang, depth || 0);
    }
    noteMissing(key, lang);
    /* Türkçe'ye düşüş */
    const src = DICT[DEFAULT_LANG] || {};
    if (Object.prototype.hasOwnProperty.call(src, key)) {
      return fill(src[key], vars, DEFAULT_LANG, depth || 0);
    }
    /* Türkçesi de yok: anahtarın kendisi döner. Boş string DÖNDÜRÜLMEZ. */
    return key;
  }

  /* ================= Arayüz dili (kişisel tercih) ================= */

  const LS_KEY = 'harness_ui_lang_v1';       /* core/theme.js ile aynı kalıp */
  let uiLang = null;                          /* tembel okuma; ilk get()'te dolar */
  const listeners = [];

  function readStored() {
    try {
      const v = localStorage.getItem(LS_KEY);
      return isLang(v) ? v : null;
    } catch (e) { return null; }
  }

  /* Tarayıcı dili SADECE hiç tercih kaydedilmemişken bakılır. Kaydedilmiş
   * tercih her zaman kazanır: kullanıcı bir kez seçtiyse, işletim sistemi
   * dilinin değişmesi onun seçimini geri almamalıdır. */
  function systemPreference() {
    try {
      const nav = (typeof navigator !== 'undefined' && navigator) || {};
      const list = nav.languages && nav.languages.length ? nav.languages : [nav.language || ''];
      for (let i = 0; i < list.length; i++) {
        const code = String(list[i] || '').slice(0, 2).toLowerCase();
        if (isLang(code)) return code;
      }
    } catch (e) { /* yoksay */ }
    return DEFAULT_LANG;
  }

  /* ARAYÜZ DİLİ VARSAYILANI: TÜRKÇE — sistem dili SORULMAZ.
   *
   * `systemPreference()` duruyor ve doğru yazılmış, ama açılış diline KARAR
   * VERMİYOR. Sebep bu uygulamanın geçmişi:
   *
   * Uygulama v2.14.0'a kadar YALNIZCA Türkçeydi. Mühendislik ortamlarında
   * İngilizce Windows yaygındır; tarayıcı/sistem diline bakılsaydı, aylardır
   * Türkçe kullanan bir mühendis güncellemeden sonra uygulamayı birden
   * İNGİLİZCE bulurdu — hiçbir şey istemediği hâlde. Dil değişimi, kullanıcının
   * VERDİĞİ bir karar olmalı; işletim sisteminden çıkarılan bir tahmin değil.
   *
   * Kaydedilmiş tercih her zaman kazanır. İngilizce isteyen bir kez seçer ve
   * seçimi kalıcıdır (readStored). Yeni kurulumda Türkçe açılır.
   *
   * `systemPreference()` silinmedi: ileride "ilk açılışta dil sor" gibi bir
   * karşılama ekranı yapılırsa makul bir ÖNERİ üretecek yer orasıdır — ama
   * öneri ile dayatma farklıdır. */
  function getUiLang() {
    if (uiLang === null) uiLang = readStored() || DEFAULT_LANG;
    return uiLang;
  }

  /* Geçersiz dil sessizce yok sayılır ve mevcut dil korunur: bilinmeyen bir
   * kod yüzünden arayüzün yarısının anahtar göstermesindense eski dil kalsın. */
  function setUiLang(id) {
    if (!isLang(id)) return getUiLang();
    uiLang = id;
    try { localStorage.setItem(LS_KEY, id); } catch (e) { /* yoksay */ }
    listeners.forEach((fn) => { try { fn(id); } catch (e) { /* yoksay */ } });
    return uiLang;
  }

  function onUiLangChange(fn) { if (typeof fn === 'function') listeners.push(fn); }

  /* ================= Belge dili (proje verisi) ================= */

  /* state.meta.docLang okunur. ESKİ PROJELERDE BU ALAN YOKTUR.
   *
   * core/migrate.js bu ajanın kapsamında değildir ve eski dosyalara alan
   * EKLEMEZ; bu yüzden okuyan taraf varsayımı burada, TEK yerde yapılır:
   * alan yoksa / bozuksa 'tr'. Gerekçe: v2.14.0'a kadar üretilmiş her belge
   * Türkçedir; eski bir projeyi açıp PDF alan kişi bugüne kadarki çıktısıyla
   * aynı belgeyi almalıdır. Göç betiği sonradan alanı yazsa bile bu varsayım
   * doğru kalır ve iki yerde ayrı ayrı karar verilmez. */
  function docLangOf(state) {
    const v = state && state.meta ? state.meta.docLang : null;
    return isLang(v) ? v : DEFAULT_LANG;
  }

  /* ================= Genel API ================= */

  /* ARAYÜZ metni — dil sorulmaz, kullanıcının tercihi kullanılır. */
  function t(key, vars) {
    return lookup(String(key), getUiLang(), vars, 0);
  }

  /* BELGE metni — dil ZORUNLU.
   *
   * Dil verilmezse ya da geçersizse ÇÖKER. Bu kasıtlıdır: bkz. dosya başı,
   * bölüm 1. Varsayılana düşmek, yanlış dilde basılmış bir çizimin müşteriye
   * gitmesi demektir; hata ise geliştirme sırasında ilk çalıştırmada görülür. */
  function d(key, lang, vars) {
    if (!isLang(lang)) {
      throw new TypeError(
        'HI18n.d("' + key + '"): belge dili zorunludur (' + LANG_IDS.join('/') + '), ' +
        'gelen: ' + JSON.stringify(lang) + '. Varsayılana DÜŞÜLMEZ — ' +
        'sessizce yanlış dilde belge üretmemek için.');
    }
    return lookup(String(key), lang, vars, 0);
  }

  /* has(key)        : anahtar HERHANGİ bir dilde tanımlı mı
   * has(key, lang)  : anahtar O DİLDE tanımlı mı
   * Denetim amaçlıdır; missing() kaydı TUTMAZ (sorgu, kullanım değildir). */
  function has(key, lang) {
    key = String(key);
    if (lang !== undefined) {
      return !!(DICT[lang] && Object.prototype.hasOwnProperty.call(DICT[lang], key));
    }
    return LANG_IDS.some((id) => Object.prototype.hasOwnProperty.call(DICT[id], key));
  }

  /* Bu oturumda karşılığı bulunamayan anahtarlar: [{ key, lang }, …] */
  function missing() {
    const out = [];
    MISSING.forEach((v) => out.push({ key: v.key, lang: v.lang }));
    return out;
  }

  function clearMissing() { MISSING.clear(); }

  /* Bir dilin tüm anahtarları — anahtar kümesi karşılaştırması için
   * (tests/i18n-test.js). Kopya döner; sözlük dışarıdan değiştirilemez. */
  function keysOf(lang) {
    return DICT[lang] ? Object.keys(DICT[lang]).slice() : [];
  }

  /* İki dil arasındaki anahtar farkı: { onlyIn: { tr:[…], en:[…] } }.
   * Bir dilde olup ötekinde olmayan anahtar = o dilde EKSİK EKRAN. */
  function keyGaps() {
    const gaps = {};
    LANG_IDS.forEach((lang) => {
      gaps[lang] = keysOf(lang).filter((k) =>
        LANG_IDS.some((other) => other !== lang && !has(k, other)));
    });
    return gaps;
  }

  /* ================= Ortak / kabuk sözlüğü =================
   * BURAYA YALNIZCA gerçekten alanlar arası ortak metinler girer. Alanına
   * özgü metin, o alanın dosyasında durur (bkz. dosya başı, bölüm 4). */
  register({
    tr: {
      'lang.name.tr': 'Türkçe',
      'lang.name.en': 'İngilizce',
      'lang.ui': 'Arayüz Dili',
      'lang.doc': 'Belge Dili',
      /* Arayüz ile belge dilinin neden ayrı olduğunu kullanıcıya tek cümlede
       * anlatan yardım metni; ayar penceresinde bu ikisinin yanında durur. */
      'lang.ui.help': 'Yalnızca ekranı etkiler. Bu makinede saklanır, projeyle taşınmaz.',
      'lang.doc.help': 'PDF ve çıktı belgelerinin dili. Projeyle birlikte kaydedilir.',
      'common.yes': 'Evet',
      'common.no': 'Hayır',
      'common.none': 'Yok',
      'common.unknown': 'Bilinmiyor',
      'common.dash': '—'
    },
    en: {
      'lang.name.tr': 'Turkish',
      'lang.name.en': 'English',
      'lang.ui': 'Interface Language',
      'lang.doc': 'Document Language',
      'lang.ui.help': 'Affects the screen only. Stored on this machine, not in the project.',
      'lang.doc.help': 'Language of PDF and output documents. Saved with the project.',
      'common.yes': 'Yes',
      'common.no': 'No',
      'common.none': 'None',
      'common.unknown': 'Unknown',
      'common.dash': '—'
    }
  });

  window.HI18n = {
    LANGS, LANG_IDS, DEFAULT_LANG,
    isLang, register,
    getUiLang, setUiLang, onUiLangChange,
    docLangOf,
    t, d,
    has, missing, clearMissing, keysOf, keyGaps
  };
})();
