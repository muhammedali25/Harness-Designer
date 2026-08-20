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
    { id: 'topology', tr: 'Topoloji' },
    { id: 'length', tr: 'Uzunluk' }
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

    /* --- Kontak / Crimp --- */
    { id: 'contact-awg-mismatch', severity: 'error', category: 'contact',
      tr: 'Kontak boyutu ile kablonun AWG değeri uyumsuz' },
    { id: 'contact-size-missing', severity: 'warning', category: 'contact',
      tr: 'Bağlı pinde kontak boyutu tanımsız' },
    { id: 'contact-pn-missing', severity: 'info', category: 'contact',
      tr: 'Kontak parça numarası boş' },

    /* --- Akım / Gerilim --- */
    { id: 'current-over-awg', severity: 'error', category: 'current',
      tr: 'Kablonun akımı AWG taşıma kapasitesini aşıyor' },
    { id: 'current-over-contact', severity: 'error', category: 'current',
      tr: 'Kablonun akımı kontak boyutunun akım sınırını aşıyor' },

    /* --- Ekran / Topraklama --- */
    { id: 'shield-not-terminated', severity: 'warning', category: 'shield',
      tr: 'Ekranlı kablonun ekranı hiçbir uçta sonlandırılmamış' },
    { id: 'shell-pin-no-shell', severity: 'error', category: 'shield',
      tr: 'Gövdesi olmayan konektörde gövde (SH) pinine bağlantı' },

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
      tr: 'Aynı iki nokta arasındaki kabloların uzunlukları farklı' }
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

  RUNNERS['shield-not-terminated'] = function (ctx, add) {
    ctx.links.forEach((l) => {
      if (!isShielded(ctx, l.wire)) return;
      if (isShieldTermination(l.a) || isShieldTermination(l.b)) return;
      add('shield-not-terminated',
        l.label + ': ekranlı kablonun hiçbir ucu gövde (SH) pinine, topraklama noktasına veya ekran bağlantı noktasına gitmiyor',
        { kind: 'wire', refId: l.wire.id },
        l.label,
        'Ekran ucunu konektörün gövde (SH) pinine, bir topraklama noktasına ya da ekran bağlantı noktasına (shield tie) bağlayın.');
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

  window.HDrc = {
    RULES, CATEGORIES, AMPACITY,
    check, checkRule, ruleById, categoryLabel, ampacity, harnessGroups
  };
})();
