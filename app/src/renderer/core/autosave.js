/* Harness Designer — Otomatik Kayıt / Kurtarma ve Son Açılan Projeler
 *
 * Saf mantık modülü: proje durumunu (state) yalnızca OKUR, asla değiştirmez.
 * Arayüzden, dosya sisteminden ve zamanlayıcılardan bağımsızdır. Burada yalnızca
 * KARARLAR verilir; yazma işini app.js'teki depolama katmanı yapar.
 *
 *   HAutosave.makeRecord(state, opts)   kurtarma kaydını üretir
 *   HAutosave.parseRecord(raw)          ham veriyi kayda çevirir (asla çökmez)
 *   HAutosave.validate(rec)             { ok, reason }
 *   HAutosave.describe(rec)             kipte gösterilecek Türkçe özet
 *   HAutosave.planWrite(ctx)            { write, reason } — şimdi yazılmalı mı?
 *   HAutosave.addRecent / removeRecent / normalizeRecent / fileLabel
 *
 * ================= NEDEN OTOMATİK KAYIT AYRI BİR YERE YAZAR =================
 * Kullanıcının kendi dosyasının ÜZERİNE ASLA yazılmaz. Bu bir kolaylık kararı
 * değil, güven kararıdır: kullanıcı "kaydetmedim, o zaman dosya eski halinde"
 * varsayımıyla çalışır — yanlış giden bir düzenlemeden dosyayı kapatarak döner.
 * Sessizce onun dosyasına yazsaydık bu kaçış yolunu yok ederdik ve kaybı geri
 * getirmenin hiçbir yolu kalmazdı. Kaydetme kararı kullanıcınındır; otomatik
 * kayıt yalnızca ÇÖKME/elektrik kesintisi durumunda işi geri getirmek içindir.
 *
 * REDDEDİLEN ALTERNATİF — "yanına .bak yaz": kullanıcının klasörünü kirletir,
 * konfigürasyon kontrolündeki bir proje dizinine imzasız dosya bırakır ve
 * dosya salt okunur bir paylaşımdaysa sessizce başarısız olur.
 *
 * ================= NEDEN IndexedDB ÖNCELİKLİ (tarayıcı kipi) =================
 * Proje JSON'u yüzlerce konektör / binlerce kablo ile megabaytlara çıkar;
 * localStorage kotası köken başına tipik olarak ~5 MB'tır ve BU KOTA
 * data/library.js'in kullanıcı kütüphanesi ile PAYLAŞILIR. Kurtarma kaydını
 * oraya koymak, kotayı doldurup kullanıcının kütüphanesini yazılamaz hale
 * getirirdi — yani koruma amaçlı bir özellik başka bir veriyi bozardı.
 * Bu yüzden tarayıcı kipinde IndexedDB kullanılır (büyük veri için tasarlanmış,
 * eşzamansız, kotası ayrı). Son açılanlar listesi ise birkaç yüz bayttır ve
 * localStorage'da durur (bkz. aşağıdaki bölüm). Kapanışta veya IndexedDB
 * hatasında localStorage acil kopyası da denenir; sonraki başarılı IndexedDB
 * yazması bu kopyayı kaldırır. İki deponun kotası da sınırlıdır.
 *
 * ================= NEDEN İKİ ZAMANLAMA BİRDEN =================
 * Her düzenlemede yazmak, büyük projede her tuş vuruşunda megabaytlık bir JSON
 * üretip diske basmak demektir — arayüz donar ve özellik "yavaşlatan bir şey"
 * olarak algılanıp kapatılmak istenir. Bu yüzden:
 *   DEBOUNCE  — düzenleme durduktan DEBOUNCE_MS sonra yazılır. Kullanıcı
 *               düşünmek için durduğunda iş güvenceye alınır.
 *   ARALIK    — hiç durmadan çalışan kullanıcıda debounce hiç tetiklenmez;
 *               ilk kaydedilmemiş düzenlemeden IDLE_INTERVAL_MS sonra yazılır.
 *               Depolama hatası veya askıya alınmış sekme bu süreyi uzatabilir.
 * İkisi birlikte "sık ama sürekli değil" davranışını verir.
 */
(function () {
  /* Kayıt biçimi kimliği. Kurtarma dosyasının bir proje dosyasıyla
   * karıştırılmaması için var: kullanıcı yanlışlıkla kurtarma dosyasını
   * "Aç..." ile seçerse, biçim kimliği sayesinde ne olduğu anlaşılır. */
  const FORMAT = 'harness-autosave';

  /* Kayıt sarmalayıcısının sürümü — İÇİNDEKİ projenin şema sürümü DEĞİLDİR.
   * Proje şeması core/migrate.js ile taşınır; bu numara yalnızca sarmalayıcı
   * alanları (savedAt, counts…) değişirse artar. İkisini tek numarada
   * birleştirmek, şema her değiştiğinde eski kurtarma kayıtlarını okunamaz
   * yapardı — oysa taşıma zaten mümkün. */
  const RECORD_VERSION = 1;

  /* Düzenleme durduktan 1 saniye sonra, bir sonraki zamanlayıcı turunda yaz. */
  const DEBOUNCE_MS = 1000;

  /* Aralıksız düzenlemede 10 saniyede bir kurtarma yazmayı dene. */
  const IDLE_INTERVAL_MS = 10000;

  /* ================= SON AÇILANLAR: neden localStorage =================
   * Bu liste KİŞİSEL BİR TERCİHTİR, proje verisi değildir: aynı projeyi açan
   * iki mühendisin listeleri farklıdır ve farklı olmalıdır. Proje dosyasına
   * yazılamaz (dosya kendi yolunu taşımaz ve her açılışta dosyayı kirletirdi),
   * kurtarma konumuna da yazılmaz (orası çökme kurtarma alanı; temiz kapanışta
   * silinir — liste de silinirdi). Veri birkaç yüz bayttır, eşzamanlı okunması
   * gerekir (menü açılırken) ve kaybı zararsızdır: localStorage tam olarak bu
   * profildeki veri içindir. Aynı kalıp core/theme.js ve ui/diagram.js görünüm
   * anahtarlarında da kullanılıyor. */
  const RECENT_LS_KEY = 'harness.recentProjects.v1';

  /* En fazla 10 kayıt. Daha uzun bir liste menüyü ekran boyuna zorlar ve
   * "son açılan" olmaktan çıkıp aranması gereken bir arşive dönüşür. */
  const RECENT_MAX = 10;

  const isObj = (v) => !!v && typeof v === 'object' && !Array.isArray(v);

  function num(v, d) {
    const n = Number(v);
    return isFinite(n) ? n : d;
  }

  /* ================= Kurtarma kaydı ================= */

  /* Kipte gösterilecek sayılar. Kullanıcı "kurtar" derken neyi kurtardığını
   * bilmeli: boş bir kaydı geri yüklemek, üzerinde çalıştığı işi silmek
   * demektir. Bu yüzden sayım kaydın İÇİNDE tutulur — kipi açmak için koca
   * projeyi yeniden taramak gerekmesin. */
  const ENTITY_KEYS = ['connectors', 'terminals', 'nodes', 'components', 'cables', 'wires'];

  function counts(state) {
    const out = {};
    ENTITY_KEYS.forEach((k) => {
      out[k] = (state && Array.isArray(state[k])) ? state[k].length : 0;
    });
    return out;
  }

  function countItems(state) {
    const c = counts(state);
    return ENTITY_KEYS.reduce((a, k) => a + c[k], 0);
  }

  /* opts: { filePath, savedAt, appVersion } — hepsi isteğe bağlı.
   * DİKKAT: state KOPYALANMAZ. Çağıran taraf kaydı hemen JSON'a çevirip
   * yazdığı için kopyalamak yalnızca büyük projede ikinci bir tam kopya
   * maliyeti getirirdi. */
  function makeRecord(state, opts) {
    const o = opts || {};
    const meta = (state && isObj(state.meta)) ? state.meta : {};
    return {
      format: FORMAT,
      recordVersion: RECORD_VERSION,
      savedAt: o.savedAt || new Date().toISOString(),
      appVersion: o.appVersion || (state && state.appVersion) || '',
      schemaVersion: num(state && state.schemaVersion, 0),
      projectName: String(meta.projectName || ''),
      drawingNumber: String(meta.drawingNumber || ''),
      /* Kullanıcının dosyası varsa YOLU saklanır ama İÇERİĞİ oraya yazılmaz.
       * Yol, kurtarmadan sonra "Kaydet" dendiğinde aynı dosyaya dönebilmek
       * içindir; kipte de hangi projenin kurtarıldığını gösterir. */
      filePath: o.filePath || null,
      counts: counts(state),
      itemCount: countItems(state),
      state: state
    };
  }

  /* Kaydın kullanılabilir olup olmadığını söyler. Yarım yazılmış (elektrik
   * kesintisi tam yazma sırasında geldiyse) ya da elle bozulmuş bir kaydın
   * kurtarma diye önerilmesi, kullanıcının işini boş bir projeyle değiştirme
   * riski taşır — bu yüzden denetim gevşek değil, açık kurallıdır. */
  function validate(rec) {
    if (!isObj(rec)) return { ok: false, reason: 'kayıt nesne değil' };
    if (rec.format !== FORMAT) return { ok: false, reason: 'biçim kimliği uyuşmuyor' };
    if (num(rec.recordVersion, 0) < 1) return { ok: false, reason: 'sürüm alanı yok' };
    /* İLERİ SÜRÜM: bu uygulamanın bilmediği bir sarmalayıcı sürümü. Okumaya
     * çalışıp yanlış yorumlamaktansa reddedilir; kullanıcı verisi tahmine
     * bırakılmaz. */
    if (num(rec.recordVersion, 0) > RECORD_VERSION) return { ok: false, reason: 'kayıt daha yeni bir sürümden' };
    if (!isObj(rec.state)) return { ok: false, reason: 'proje verisi yok' };
    try {
      const state = rec.state;
      HProjectFile.validate(state);
      if (isObj(rec.counts)) {
        const measured = counts(state);
        if (Number(state.schemaVersion || 1) === 1 && Array.isArray(state.looseEnds) && !Array.isArray(state.terminals)) {
          measured.terminals = state.looseEnds.length;
        }
        const mismatch = ENTITY_KEYS.find(key => rec.counts[key] != null &&
          (!Number.isInteger(Number(rec.counts[key])) || Number(rec.counts[key]) !== measured[key]));
        if (mismatch) return {ok:false, reason:'kurtarma sayımı proje içeriğiyle uyuşmuyor · ' + mismatch};
      }
      if (window.HMigrate) HProjectFile.prepare(state, HMigrate.migrate);
    } catch (error) {
      return { ok:false, reason:error.message };
    }
    return { ok: true, reason: '' };
  }

  /* Ham veriden (metin ya da nesne) geçerli kayda. GEÇERSİZ HER ŞEY için null
   * döner ve ASLA istisna fırlatmaz: kurtarma yolu, uygulamanın açılışında
   * çalışan koddur — orada atılan bir istisna uygulamayı hiç açılmaz hale
   * getirir. Yani bozuk bir kurtarma dosyası, kurtarılacak bir şey olmaması
   * gibi ele alınır. */
  function parseRecord(raw) {
    let obj = raw;
    if (typeof raw === 'string') {
      try { obj = HProjectFile.parseJson(raw); } catch (e) { return null; }
    }
    if (!validate(obj).ok) return null;
    return obj;
  }

  /* ISO damgasını kullanıcıya okunur hale getirir. Saat dilimi dönüşümü
   * yerelde yapılır; kullanıcı "ne zaman" sorusunun cevabını kendi saatiyle
   * arar. Bozuk damga çökertmez, boş metin döner. */
  function formatTime(iso) {
    try {
      const d = new Date(iso);
      if (isNaN(d.getTime())) return '';
      const p = (n) => (n < 10 ? '0' + n : String(n));
      return p(d.getDate()) + '.' + p(d.getMonth() + 1) + '.' + d.getFullYear() +
        ' ' + p(d.getHours()) + ':' + p(d.getMinutes());
    } catch (e) { return ''; }
  }

  /* "3 dakika önce" gibi göreli metin. Mutlak saatin YANINDA gösterilir,
   * yerine değil: göreli metin "ne kadar iş kaybederim" sorusunu, mutlak saat
   * "bu benim oturumum muydu" sorusunu yanıtlar; ikisi farklı sorulardır. */
  function relativeTime(iso, now) {
    try {
      const t = new Date(iso).getTime();
      if (isNaN(t)) return '';
      const diff = Math.max(0, num(now, Date.now()) - t);
      const min = Math.floor(diff / 60000);
      if (min < 1) return 'az önce';
      if (min < 60) return min + ' dakika önce';
      const hour = Math.floor(min / 60);
      if (hour < 24) return hour + ' saat önce';
      return Math.floor(hour / 24) + ' gün önce';
    } catch (e) { return ''; }
  }

  /* Kurtarma kipinin metinleri. Kip üç soruyu yanıtlamak zorundadır:
   * hangi proje, ne zaman yazıldı, içinde ne var. Üçü de yoksa kullanıcı
   * "Kurtar" düğmesine kör basar. */
  function describe(rec, now) {
    const r = isObj(rec) ? rec : {};
    const c = isObj(r.counts) ? r.counts : {};
    const parts = [];
    if (c.connectors) parts.push(c.connectors + ' konektör');
    if (c.wires) parts.push(c.wires + ' kablo');
    if (c.terminals) parts.push(c.terminals + ' terminal');
    if (c.nodes) parts.push(c.nodes + ' nokta');
    if (c.components) parts.push(c.components + ' eleman');
    if (c.cables) parts.push(c.cables + ' hazır kablo');
    return {
      projectName: r.projectName || 'Adsız proje',
      drawingNumber: r.drawingNumber || '',
      savedAtText: formatTime(r.savedAt),
      savedAtRelative: relativeTime(r.savedAt, now),
      filePath: r.filePath || null,
      fileLabel: r.filePath ? fileLabel(r.filePath) : '',
      itemCount: num(r.itemCount, 0),
      /* Boş kayıtta "—" değil açık bir cümle: sayı yoksa kullanıcı sayının
       * gösterilmediğini değil, içeriğin boş olduğunu bilmeli. */
      itemsText: parts.length ? parts.join(' · ') : 'içerik yok (boş proje)'
    };
  }

  /* ================= Yazma kararı =================
   *
   * ctx: { dirty, now, lastEditAt, lastWriteAt, debounceMs, intervalMs }
   * Dönüş: { write, reason } — reason yalnızca teşhis/test içindir.
   *
   * Zamanlayıcı burada YOKTUR; app.js saniyede bir bu işlevi çağırır. Kararın
   * saf tutulmasının sebebi test edilebilirlik: "5 saniye bekle" davranışını
   * gerçek zamanla sınamak, testleri yavaş ve kırılgan yapardı.
   */
  function planWrite(ctx) {
    const c = isObj(ctx) ? ctx : {};
    /* Temiz belge yazılmaz: kurtarılacak bir şey yok demektir. */
    if (!c.dirty) return { write: false, reason: 'clean' };

    const now = num(c.now, 0);
    const debounce = num(c.debounceMs, DEBOUNCE_MS);
    const interval = num(c.intervalMs, IDLE_INTERVAL_MS);
    const lastEdit = c.lastEditAt == null ? null : num(c.lastEditAt, 0);
    const lastWrite = c.lastWriteAt == null ? null : num(c.lastWriteAt, 0);

    /* Kirli ama düzenleme damgası yok — tutarsız durum; yazma. */
    if (lastEdit == null) return { write: false, reason: 'no-edit' };

    /* Son düzenlemeden SONRA zaten yazılmış: kurtarma kaydı güncel. Belge
     * kullanıcının dosyasına göre hâlâ kirlidir ama kurtarma açısından
     * yapılacak iş yoktur. Bu denetim olmasaydı aralıklı yazma, hiç
     * değişmeyen bir projeyi iki dakikada bir diske basardı. */
    if (lastWrite != null && lastWrite >= lastEdit) return { write: false, reason: 'up-to-date' };

    if (now - lastEdit >= debounce) return { write: true, reason: 'debounce' };

    /* Aralık ölçümü son YAZMADAN itibaren yapılır; hiç yazılmadıysa ilk
     * düzenlemeden itibaren. Ölçüm son düzenlemeden yapılsaydı, aralıksız
     * yazan bir kullanıcıda sayaç sürekli sıfırlanır ve aralık hiç dolmazdı —
     * yani debounce'un yakalayamadığı tam olarak o durumda koruma çalışmazdı. */
    const base = lastWrite == null ? (c.firstEditAt == null ? lastEdit : num(c.firstEditAt, lastEdit)) : lastWrite;
    if (now - base >= interval) return { write: true, reason: 'interval' };

    return { write: false, reason: 'wait' };
  }

  /* ================= Son açılan projeler ================= */

  /* Yoldan görünen ad. Menüde tam yol göstermek satırı ekran dışına taşırır;
   * tam yol title (araç ipucu) olarak verilir. */
  function fileLabel(p) {
    if (typeof p !== 'string' || !p) return '';
    const parts = p.split(/[\\/]/);
    return parts[parts.length - 1] || p;
  }

  /* Dosyanın bulunduğu klasör — aynı adlı iki projeyi ayırt etmek için
   * menüde soluk bir ikinci satır olarak gösterilir. */
  function fileDir(p) {
    if (typeof p !== 'string' || !p) return '';
    const i = Math.max(p.lastIndexOf('\\'), p.lastIndexOf('/'));
    return i > 0 ? p.slice(0, i) : '';
  }

  /* Yol karşılaştırması BÜYÜK/KÜÇÜK HARF DUYARSIZDIR ve ayraçları eşitler.
   * Sebep: bu uygulama Windows'ta çalışıyor; "C:\Proje\a.json" ile
   * "c:/proje/a.json" AYNI dosyadır. Duyarlı karşılaştırma, aynı dosyanın
   * listede iki kez görünmesine yol açardı. Saklanan değer kullanıcının
   * gördüğü hâliyle kalır; yalnızca karşılaştırma normalleştirilir. */
  function pathKey(p) {
    return String(p || '').replace(/\//g, '\\').replace(/\\+$/, '').toLowerCase();
  }

  function samePath(a, b) {
    return !!a && !!b && pathKey(a) === pathKey(b);
  }

  /* Depodan okunan her şey şüphelidir: elle düzenlenmiş, eski sürümden kalmış
   * ya da yarım yazılmış olabilir. Beklenmeyen her değer sessizce atılır —
   * bozuk bir tercih kaydı yüzünden Dosya menüsü açılmaz olamaz. */
  function normalizeRecent(raw) {
    let list = raw;
    if (typeof raw === 'string') {
      try { list = JSON.parse(raw); } catch (e) { return []; }
    }
    if (!Array.isArray(list)) return [];
    const out = [];
    const seen = {};
    list.forEach((item) => {
      /* Eski/başka biçimden gelen nesne kayıtları da kabul edilir: yalnızca
       * yol alanı okunur. Aksi halde biçim değişikliği listeyi çöpe atardı. */
      const p = typeof item === 'string' ? item : (isObj(item) ? item.path : null);
      if (typeof p !== 'string' || !p.trim()) return;
      const k = pathKey(p);
      if (seen[k]) return;
      seen[k] = 1;
      out.push(p);
    });
    return out.slice(0, RECENT_MAX);
  }

  /* Yeni girdi HER ZAMAN başa gelir; varsa eski kopyası çıkarılır. Aynı
   * dosyayı ikinci kez açmak onu listenin sonuna itmemeli — "son açılan"
   * ifadesinin anlamı budur. Dizi YERİNDE DEĞİŞTİRİLMEZ, yenisi döner. */
  function addRecent(list, filePath) {
    const base = normalizeRecent(list);
    if (typeof filePath !== 'string' || !filePath.trim()) return base;
    const k = pathKey(filePath);
    return [filePath].concat(base.filter((p) => pathKey(p) !== k)).slice(0, RECENT_MAX);
  }

  /* Silinmiş / taşınmış dosya listeden düşürülür. Bu KESİNLİKLE olacak bir
   * durumdur (dosya taşınır, ağ sürücüsü bağlanmaz, proje arşive alınır);
   * listede kalan ölü bir satır her tıklandığında hata verir ve kullanıcı
   * listeye güvenmeyi bırakır. */
  function removeRecent(list, filePath) {
    const k = pathKey(filePath);
    return normalizeRecent(list).filter((p) => pathKey(p) !== k);
  }

  window.HAutosave = {
    FORMAT, RECORD_VERSION,
    DEBOUNCE_MS, IDLE_INTERVAL_MS,
    RECENT_LS_KEY, RECENT_MAX,
    ENTITY_KEYS,
    counts, countItems,
    makeRecord, parseRecord, validate, describe,
    formatTime, relativeTime,
    planWrite,
    fileLabel, fileDir, samePath, normalizeRecent, addRecent, removeRecent
  };
})();
