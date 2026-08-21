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
        end.label + ' pinine ' + links.length + ' kablo bağlı: ' +
        joinShort(links.map((l) => l.label), 5),
        { kind: end.kind, refId: end.refId, pinId: end.pin.id },
        end.refDes,
        'Fazla kabloyu boş bir kaviteye taşıyın veya bağlantıları bir ek noktası (splice) üzerinden birleştirin.');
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
        refDesOf(c) + ': ' + free.length + ' / ' + sig.length + ' kavite boş (' +
        joinShort(free.map(pinNum), 10) + ')',
        { kind: 'connector', refId: c.id },
        refDesOf(c),
        'Boş kavitelere sızdırmazlık tıpası takın veya konektörü daha küçük kaviteli bir tiple değiştirin.');
    });
    ctx.components.forEach((c) => {
      if (!c || !c.id) return;
      const pins = pinsOf(c);
      if (!pins.length) return;
      const free = pins.filter((p) => !(ctx.endsAtPin.get(pinKeyOf('component', c.id, p.id)) || []).length);
      if (!free.length) return;
      add('pin-unused',
        refDesOf(c) + ': ' + free.length + ' / ' + pins.length + ' uç bağlanmamış (' +
        joinShort(free.map(pinNum), 10) + ')',
        { kind: 'component', refId: c.id },
        refDesOf(c),
        'Elemanın bağlanmamış uçlarını devreye bağlayın veya kullanılmayan elemanı çizimden çıkarın.');
    });
  };

  RUNNERS['wire-dangling-end'] = function (ctx, add) {
    ctx.links.forEach((l) => {
      [['A', l.a], ['B', l.b]].forEach((pair) => {
        const tag = pair[0], e = pair[1];
        if (e.valid) return;
        add('wire-dangling-end',
          l.label + ' kablosunun ' + tag + ' ucu geçersiz: ' + (e.reason || 'çözülemedi'),
          { kind: 'wire', refId: l.wire.id },
          l.label,
          'Kablonun ' + tag + ' ucunu geçerli bir varlık ve pin ile yeniden eşleştirin ya da kabloyu silin.');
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
        l.a.label + ' ↔ ' + l.b.label + ' arasında ' + links.length + ' ayrı kablo tanımlı: ' +
        joinShort(links.map((x) => x.label), 5),
        { kind: 'wire', refId: l.wire.id },
        l.a.label + '↔' + l.b.label,
        'Yinelenen kabloyu silin; çift iletken gerçekten isteniyorsa farklı pinlere veya ayrı devreye taşıyın.');
    });
  };

  RUNNERS['wire-self-loop'] = function (ctx, add) {
    ctx.links.forEach((l) => {
      if (!l.a.valid || !l.b.valid) return;
      if (l.a.key !== l.b.key) return;
      add('wire-self-loop',
        l.label + ' kablosunun iki ucu da ' + l.a.label + ' noktasına bağlı',
        { kind: 'wire', refId: l.wire.id },
        l.a.refDes,
        'Kablonun uçlarından birini doğru hedef pine taşıyın veya bu kabloyu silin.');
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
          refDesOf(c) + '-' + pinNum(p) + ': kontak boyutu ' + size + ' (' +
          (HContacts.awgRangeLabel(size) || 'aralık bilinmiyor') + ') ile AWG' + awg + ' kablo uyumsuz',
          { kind: 'connector', refId: c.id, pinId: p.id },
          refDesOf(c),
          'Kontak boyutunu ' + (HContacts.suggestSize(awg) ? HContacts.suggestSize(awg) : 'AWG değerine uygun bir boyut') +
          ' olarak değiştirin veya kablo kesitini kontak aralığına getirin.');
      });
    });
  };

  RUNNERS['contact-size-missing'] = function (ctx, add) {
    eachLoadedContact(ctx, (c, p, entries) => {
      if (String(p.contactSize || '').trim()) return;
      const awg = wireAwg(ctx, entries[0].link.wire);
      const suggest = awg ? HContacts.suggestSize(awg) : null;
      add('contact-size-missing',
        refDesOf(c) + '-' + pinNum(p) + ': bağlı pinde kontak boyutu tanımlı değil' +
        (awg ? ' (kablo AWG' + awg + ')' : ''),
        { kind: 'connector', refId: c.id, pinId: p.id },
        refDesOf(c),
        suggest
          ? ('Kontak boyutunu ' + suggest + ' olarak girin (AWG' + awg + ' için önerilen boyut).')
          : 'Pinin kontak boyutunu konektör veri sayfasına göre girin.');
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
        refDesOf(c) + '-' + pinNum(p) + ': kontak boyutu ' + size + ' girili ama parça numarası boş',
        { kind: 'connector', refId: c.id, pinId: p.id },
        refDesOf(c),
        pn
          ? ('Referans tablodan ' + pn + ' parça numarasıyla doldurabilir, sonra üretici veri sayfasından doğrulayabilirsiniz.')
          : 'Kontak parça numarasını konektör üreticisinin veri sayfasından girin.');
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
            refDesOf(c) + '-' + pinNum(p) + ': kaviteye ' + row.expected +
            ' kontak girer, pinde ' + row.actual + ' yazılı (' + code + ' düzeni)',
            { kind: 'connector', refId: c.id, pinId: p.id },
            refDesOf(c),
            'Kontak boyutunu ' + row.expected + ' yapın veya bu bağlantıyı ' +
            row.actual + ' kontak kabul eden bir kaviteye taşıyın.');
          return;
        }
        /* not-in-insert: kavite bazında karar veremesek de bu boyut düzende hiç yok */
        const have = (rep.arrangement.sizeGroups || []).map((g) => g.size).join(', ');
        add('cavity-contact-size-mismatch',
          refDesOf(c) + '-' + pinNum(p) + ': ' + code + ' düzeninde ' + row.actual +
          ' boyutunda kavite yok (düzendeki boyutlar: ' + have + ')',
          { kind: 'connector', refId: c.id, pinId: p.id },
          refDesOf(c),
          'Kontak boyutunu düzenin kabul ettiği bir boyutla değiştirin veya konektörün insert düzenini düzeltin.');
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
          refDesOf(c) + ': ' + rep.arrangement.code + ' düzeninde ' + cap.size +
          ' boyutunda ' + cap.have + ' kavite var, ' + cap.used + ' pine bu boyut yazılmış',
          { kind: 'connector', refId: c.id },
          refDesOf(c),
          cap.size + ' boyutundaki pin sayısını en çok ' + cap.have +
          ' yapın veya kavite sayısı yeterli bir insert düzeni seçin.');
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
        l.label + ': ' + cur + ' A akım, AWG' + awg + ' kablonun ' + cap + ' A ' +
        (bundled ? 'demet içi' : 'serbest hava') + ' kapasitesini aşıyor',
        { kind: 'wire', refId: l.wire.id },
        l.label,
        'Kablo kesitini kalınlaştırın (daha küçük AWG) veya akımı birden fazla iletkene paylaştırın.');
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
          refDesOf(c) + '-' + pinNum(p) + ': ' + cur + ' A akım, boyut ' + size +
          ' kontağın ' + limit + ' A sınırını aşıyor (' + e.link.label + ')',
          { kind: 'connector', refId: c.id, pinId: p.id },
          refDesOf(c),
          'Daha büyük kesitli bir kontak boyutu seçin veya akımı paralel kontaklara bölün.');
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
        l.label + ': ekranlı kablonun hiçbir ucu gövde (SH) pinine, topraklama noktasına veya ekran bağlantı noktasına gitmiyor',
        { kind: 'wire', refId: l.wire.id },
        l.label,
        'Ekranı sonlandırın: gövde (SH) pininden drenaj teli çekin, topraklama / ekran bağlantı noktasına bağlayın veya konektöre EMI bantlı backshell tanımlayın.');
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
          refDesOf(c) + ': gövdesi tanımlı olmayan konektörde gövde (SH) pinine ' + entries.length + ' bağlantı var',
          { kind: 'connector', refId: c.id, pinId: p.id },
          refDesOf(c),
          'Konektörün gövde tanımını açın (metal kabuk) veya SH pinindeki bağlantıyı bir topraklama noktasına taşıyın.');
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
          n.bondEnds.push({ end: e, tr: 'konektör gövdesi (SH pini)' });
        } else if (e.kind === 'node' && e.entity && e.entity.type === 'ground') {
          n.bondEnds.push({ end: e, tr: 'topraklama noktası' });
          n.groundNodes.push(e);
        } else if (e.kind === 'node' && e.entity && e.entity.type === 'shieldTie') {
          n.bondEnds.push({ end: e, tr: 'ekran bağlantı noktası' });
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
        'Besleme ve toprak aynı elektriksel ağda: ' +
        joinShort(endLabels(net.powerEnds), 4) + ' ile ' +
        joinShort(endLabels(net.groundEnds), 4) + ' ' +
        net.links.length + ' kablo üzerinden birbirine bağlı (' + net.label + ')',
        entityRefOf(target),
        target ? target.refDes : '',
        'Bu bağlantı besleme hattını doğrudan toprağa kısa devre eder: kabloların birini ' +
        'ayırın veya uçların sinyal adlarını / net sınıflarını düzeltin.');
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
        'Aynı elektriksel ağda farklı gerilim seviyeleri: ' +
        joinShort(rows.map((r) => r.v + ' V (' + r.src + ')'), 5),
        entityRefOf(target),
        target ? target.refDes : '',
        'Farklı gerilim seviyeleri aynı hatta birleşmemelidir; hatları ayırın ya da ' +
        'yanlış girilmiş gerilim değerini / sinyal adını düzeltin.');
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
        l.label + ': ' + v + ' V çalışma gerilimi, ' + refDesOf(cab) +
        ' kablosunun ' + rating + ' V yalıtım gerilimini aşıyor',
        { kind: 'wire', refId: l.wire.id },
        l.label,
        'Daha yüksek yalıtım gerilimli bir kablo tipi seçin veya kablonun çalışma gerilimini düzeltin.');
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
        'Aynı elektriksel ağda AWG' + thick.awg + ' (' + thick.label + ') ile AWG' +
        thin.awg + ' (' + thin.label + ') bir arada — ' + (thin.awg - thick.awg) +
        ' kademe kesit farkı var',
        { kind: 'wire', refId: thin.wireId },
        thin.label,
        'İnce kabloyu kalınlaştırın veya ince kolu ayrı bir sigorta/koruma ile besleyin; ' +
        'aksi hâlde arıza akımında yalnızca ince kablo yanar.');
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
        refDesOf(n) + ': en yüklü kol ' + feed.cur + ' A (' + feed.label +
        '), diğer kolların toplamı ' + (Math.round(rest * 100) / 100) + ' A — fark ' +
        (Math.round(diff * 100) / 100) + ' A',
        { kind: 'node', refId: n.id },
        refDesOf(n),
        'Ek noktasında giren akım çıkan akımların toplamına eşit olmalıdır (Kirchhoff); ' +
        'kabloların akım değerlerini gözden geçirin veya eksik kolu ekleyin.');
    });
  };

  RUNNERS['net-power-to-ground-point'] = function (ctx, add) {
    netsOf(ctx).forEach((net) => {
      if (!net.powerEnds.length || !net.bondEnds.length) return;
      const bond = net.bondEnds[0];
      add('net-power-to-ground-point',
        'Besleme hattı ' + joinShort(endLabels(net.powerEnds), 3) + ', ' +
        bond.end.label + ' (' + bond.tr + ') ile aynı elektriksel ağda',
        entityRefOf(bond.end),
        bond.end.refDes,
        'Besleme hattı gövdeye, ekrana veya şase topraklamasına bağlanamaz — bu doğrudan ' +
        'kısa devredir. Bağlantıyı ayırın. (Toprak hattının şaseye bağlanması normaldir.)');
    });
  };

  RUNNERS['net-multiple-ground-points'] = function (ctx, add) {
    netsOf(ctx).forEach((net) => {
      if (net.groundNodes.length < 2) return;
      const target = net.groundNodes[0];
      add('net-multiple-ground-points',
        'Aynı elektriksel ağ ' + net.groundNodes.length + ' ayrı topraklama noktasına bağlı: ' +
        joinShort(net.groundNodes.map((e) => e.label), 5),
        entityRefOf(target),
        target.refDes,
        'Çok noktalı topraklama şase üzerinden dolaşan akıma (toprak döngüsü) yol açar; ' +
        'tek nokta topraklama isteniyorsa fazla bağı ayırın.');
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
      add('net-no-access-point',
        'Bu ağın hiçbir ucu erişilebilir değil (' +
        joinShort(net.ends.map((e) => e.label + ' — ' + ACCESS_KIND_TR[accessKind(e)]), 4) +
        '): ' + net.links.length + ' kablo tamamen demetin içinde kalıyor (' + net.label + ')',
        entityRefOf(target),
        target ? target.refDes : '',
        'Bu ağ üretimde ölçülemez: uçlarından en az ikisini bir konektör kavitesine ' +
        'veya serbest uç terminaline çıkarın; gerekiyorsa geçici bir test ucu ekleyin.');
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
        target.label + ': ağın tek erişim noktası bu; diğer uçlar demetin içinde (' +
        joinShort(a.buried.map((e) => e.label + ' — ' + ACCESS_KIND_TR[accessKind(e)]), 4) +
        ')',
        entityRefOf(target),
        target.refDes,
        'Süreklilik ölçümü iki nokta ister. Ağın karşı ucunu da bir konektör kavitesine ' +
        'veya terminale çıkarın; çıkaramıyorsanız bu ağı test planında "ölçülemez" olarak işaretleyin.');
    });
  };

  RUNNERS['net-behind-component'] = function (ctx, add) {
    netsOf(ctx).forEach((net) => {
      const a = netAccess(net);
      if (!a.component.length) return;
      if (a.access.length >= 2) return;   /* iki erişim noktası var: düz ölçüm mümkün */
      const target = a.access[0] || a.component[0];
      add('net-behind-component',
        'Bu ağın karşı ucu ' + joinShort(a.component.map((e) => e.label), 3) +
        ' eleman bacağında; erişim noktası sayısı ' + a.access.length +
        ' (' + net.label + ')',
        entityRefOf(target),
        target ? target.refDes : '',
        'Ölçüm elemanın kendi karakteristiğinden (diyot yön/ileri gerilim, direnç değeri, ' +
        'sigorta) geçer. Test cihazında düz süreklilik yerine eleman testi tanımlayın; ' +
        'beklenen değer eleman veri sayfasından alınmalıdır.');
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
        l.label + ': ekran sonlandırması (' + joinShort(terms.map((e) => e.label), 2) +
        ') tamamen demetin içinde kalan bir ağa gidiyor; ekran sürekliliği test cihazından ölçülemez',
        { kind: 'wire', refId: l.wire.id },
        l.label,
        'Ekran sonlandırma ağına erişilebilir bir uç ekleyin (konektör gövde pini, ' +
        'topraklama saplaması ya da serbest uç terminali) ki ekran sürekliliği sınanabilsin.');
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
          (noRefDes ? 'Ref Des boş' : 'Pin numarası boş') + ': ' + e.label +
          ' erişim noktası test cihazı nokta listesinde adreslenemez',
          entityRefOf(e),
          e.refDes,
          'Varlığa bir Ref Des (ör. J1) ve konektör pinlerine numara verin; ' +
          'otomatik test programı noktaları bu adreslerle tanır.');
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
        refDesOf(c) + ': ' + cavities + ' kaviteli konektörde ' + used + ' bağlantı var',
        { kind: 'connector', refId: c.id },
        refDesOf(c),
        'Konektörün kavite sayısını artırın veya fazla bağlantıları başka bir konektöre/ek noktasına taşıyın.');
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
        refDesOf(c) + ': ' + free.length + ' boş kavite var, tanımlı sızdırmazlık tıpası adedi ' +
        (qty === null ? 'girilmemiş' : qty),
        { kind: 'connector', refId: c.id },
        refDesOf(c),
        'Aksesuarlar bölümünde sızdırmazlık tıpası adedini en az ' + free.length + ' yapın ve parça numarasını girin.');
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
            refDesOf(o) + ': "' + pinNum(pins[0]) + '" pin etiketi ' + pins.length + ' kez kullanılmış',
            { kind: kind, refId: o.id, pinId: pins[1].id },
            refDesOf(o),
            'Yinelenen pin etiketlerini benzersiz yapın; numaralandırma şemasını yeniden uygulamak da düzeltir.');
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
      const kinds = items.map((i) => kindLabel(i.kind));
      add('refdes-duplicate',
        '"' + refDesOf(items[0].obj) + '" Ref Des ' + items.length + ' varlıkta kullanılmış (' + joinShort(kinds, 5) + ')',
        { kind: items[1].kind, refId: items[1].obj.id },
        refDesOf(items[0].obj),
        'Referans tanımlayıcıları benzersiz yapın; aksi hâlde malzeme listesi ve test planı satırları karışır.');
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
        refDesOf(c) + ': ekranlı/sızdırmaz konektörde backshell tanımlı değil',
        { kind: 'connector', refId: c.id },
        refDesOf(c),
        'Aksesuarlar bölümünde uygun bir backshell seçin (ekran sonlandırması için EMI bantlı tip önerilir).');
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
        refDesOf(c) + ': konektör kütüphane kaydına bağlı değil — parça tanımsız' +
        (pn ? ' (parça numarası elle girilmiş: ' + pn + ')' : ', parça numarası da boş'),
        { kind: 'connector', refId: c.id },
        refDesOf(c),
        'Denetçideki "Kütüphane Kaydı" alanından parçayı seçin veya kütüphaneye ekleyin. ' +
        'Kayıt olmadan kavite/insert boyutu denetimi ve karşılık konektör satırı sessizce ' +
        'çalışmaz; elle girilen numara da hiçbir katalogla doğrulanmaz.');
    });
  };

  RUNNERS['part-number-missing'] = function (ctx, add) {
    /* --- 1. Konektörün kendi numarası --- */
    ctx.connectors.forEach((c) => {
      if (!c || !c.id) return;
      if (hasText(c.partNumber)) return;
      add('part-number-missing',
        refDesOf(c) + ': konektörün parça numarası girilmemiş — malzeme listesinde tanımsız kalem',
        { kind: 'connector', refId: c.id },
        refDesOf(c),
        'Konektörün parça numarasını girin ya da kütüphane kaydını seçin; seçim numarayı da getirir.');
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
        refDesOf(c) + ': ' + miss.length + ' aksesuarın parça numarası boş (' +
        miss.map((d) => d.tr).join(', ') + ')',
        { kind: 'connector', refId: c.id },
        refDesOf(c),
        'Aksesuarlar bölümünde bu kalemlerin parça numarasını girin; her biri malzeme ' +
        'listesinde ayrı bir sipariş satırıdır ve numarasız sipariş edilemez.');
    });

    /* --- 3. Terminal / ek noktası / hat üstü eleman --- */
    const scan = (kind, arr, want, what) => arr.forEach((o) => {
      if (!o || !o.id) return;
      if (want && !want(o)) return;
      if (hasText(o.partNumber)) return;
      add('part-number-missing',
        refDesOf(o) + ': ' + what + ' parça numarası girilmemiş — malzeme listesinde tanımsız kalem',
        { kind: kind, refId: o.id },
        refDesOf(o),
        'Parça numarasını denetçiden girin; numarasız kalem tedarik listesine boş gider.');
    });
    scan('terminal', ctx.terminals, null, 'terminalin');
    /* Yalnızca BOM satırı üreten düğümler: dallanma / topraklama / ekran
     * bağlantı noktası sipariş kalemi değildir. */
    scan('node', ctx.nodes, (n) => n.type === 'splice' || n.type === 'junction', 'ek noktasının');
    scan('component', ctx.components, null, 'hat üstü elemanın');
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
        kindLabel(kind) + ' ' + refDesOf(o) + ' hiçbir kabloya bağlı değil',
        { kind: kind, refId: o.id },
        refDesOf(o),
        'Varlığı devreye bağlayın veya kullanılmıyorsa çizimden silin.');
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
        'Proje tek parça değil: ' + groups.length + ' ayrı demete ayrılmış. ' +
        'Bu kopuk grupta ' + g.size + ' varlık var (' + joinShort(g.refDesList, 6) + '). ' +
        'En büyük demet ' + main.size + ' varlık içeriyor (' + joinShort(main.refDesList, 6) + ').',
        target ? { kind: target.kind, refId: target.refId } : null,
        target ? target.refDes : '',
        'Bu grubu bir kabloyla ana demete bağlayın ya da ayrı bir proje olarak kaydedin. ' +
        'Henüz ana demete bağlanmamış hazır kablaj takımı eklediyseniz bu uyarı beklenen davranıştır ' +
        've çalışmanızı engellemez.');
    });
  };

  RUNNERS['splice-underused'] = function (ctx, add) {
    ctx.nodes.forEach((n) => {
      if (!n || !n.id) return;
      if (n.type !== 'splice' && n.type !== 'junction') return;
      const cnt = entityConnectionCount(ctx, 'node', n.id);
      if (cnt >= 2) return;
      add('splice-underused',
        refDesOf(n) + ': ek noktasında ' + cnt + ' bağlantı var (en az 2 olmalı)',
        { kind: 'node', refId: n.id },
        refDesOf(n),
        'Ek noktasına birleşmesi gereken kabloları bağlayın veya gereksizse noktayı silin.');
    });
  };

  /* ---------------- UZUNLUK ---------------- */

  RUNNERS['length-missing'] = function (ctx, add) {
    ctx.links.forEach((l) => {
      const len = toNum(l.wire.lengthMm);
      if (len !== null && len > 0) return;
      add('length-missing',
        l.label + ': kablo uzunluğu ' + (len === null ? 'tanımsız' : len + ' mm'),
        { kind: 'wire', refId: l.wire.id },
        l.label,
        'Kablonun uzunluğunu mm cinsinden girin; uzunluk olmadan kesim listesi ve malzeme miktarı hesaplanamaz.');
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
        l.a.refDes + ' ↔ ' + l.b.refDes + ' arasındaki ' + items.length +
        ' kablonun uzunlukları farklı: ' + lens.join(' / ') + ' mm',
        { kind: 'wire', refId: l.wire.id },
        l.a.refDes + '↔' + l.b.refDes,
        'Aynı yolu izleyen kabloları en uzun değere (' + lens[lens.length - 1] + ' mm) eşitleyin.');
    });
  };

  /* ================= Denetim girişi ================= */

  function makeAdder(findings) {
    return function (ruleId, message, entity, refDes, hint) {
      const r = RULE_BY_ID[ruleId];
      findings.push({
        ruleId: ruleId,
        severity: r ? r.severity : 'info',
        category: r ? r.category : '',
        message: message,
        entity: entity || null,
        refDes: refDes || '',
        hint: hint || ''
      });
    };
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
   */
  function check(state, opts) {
    opts = opts || {};
    const ctx = buildContext(state, opts);
    const findings = [];
    const add = makeAdder(findings);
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
        /* Bir kuralın hatası tüm denetimi durdurmamalı. */
        findings.push({
          ruleId: r.id, severity: 'warning', category: r.category,
          message: r.tr + ' kuralı çalıştırılamadı: ' + ((e && e.message) || e),
          entity: null, refDes: '',
          hint: 'Bu kural atlandı; proje verisinde beklenmeyen bir alan olabilir.'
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

  function categoryLabel(id) {
    const c = CATEGORIES.find((x) => x.id === id);
    return c ? c.tr : (id || '');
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

  window.HDrc = {
    RULES, CATEGORIES, AMPACITY, ACCESS_KIND_TR, ACCESSORY_DEFS,
    check, checkRule, ruleById, categoryLabel, ampacity, harnessGroups,
    nets, accessKind, isAccessPoint, netAccess
  };
})();
