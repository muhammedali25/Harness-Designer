/* Harness Designer - Kablo tipi tutarlılık kuralları (SAF MANTIK, DOM YOK)
 *
 * ============================ NEDEN VAR ============================
 * Denetçideki "Kablo Özellikleri" paneli birbiriyle çelişen seçimlere izin
 * veriyordu: tek bir damara "bükümlü çift" denebiliyor, ekransız kabloya ekran
 * işareti konabiliyor, katalogdan gelen hazır kablonun damarında renk/AWG elle
 * ezilebiliyor, bükümsüz kabloda büküm adımı dolu kalabiliyordu. Bu dosya
 * hangi alanın hangi kablo tipinde GEÇERLİ, ANLAMSIZ ya da ZORUNLU olduğunu
 * tek yerde tanımlar; arayüz (ui/inspector.js) yalnızca burayı okur.
 * ===================================================================
 *
 * TEMEL ANLAM SABİTLEMESİ
 *   · state.wires[i]  = TEK BİR İLETKEN (damar). Uç A -> uç B.
 *   · state.cables[i] = ÇOK DAMARLI KABLO GÖVDESİ (damarlar bu tanımdan gelir).
 *   · wire.cableType  = damarın geldiği kablo GÖVDESİNİN tipi.
 *
 *   Buradan doğrudan çıkan kural: "bükümlü çift", "ribbon", "çok damarlı" gibi
 *   tipler birden çok iletken taşıyan bir gövdeyi anlatır; TEK bir damara elle
 *   verilemez. Böyle bir tip ancak damar gerçekten böyle bir kablo kaydının
 *   (wire.cableId) parçasıysa geçerlidir ve o zaman da değer kablo kaydından
 *   TÜRETİLİR, elle seçilmez. Elle seçilebilen tipler yalnızca tek iletkenli
 *   olanlardır: tek damar, ekranlı tek damar, koaksiyel.
 *
 * BÜKÜM (v2.7.0 kararı KORUNUR)
 *   Büküm bu projede kablolar ARASI bir ilişkidir (state.wireGroups) ve
 *   wire.twisted o üyelikten TÜRETİLİR (HSchema.refreshWireTwist). Bu dosya o
 *   türetmeyi BOZMAZ: wire.twisted'ı yalnızca büküm grubu üyeliğinden hesaplar,
 *   kablo tipinden ASLA yazmaz. Bükümlü bir gövdeden gelip eş damarıyla grubu
 *   kurulmamış damarlar hata değil UYARI üretir ve doğru yol gösterilir
 *   (iki damarı birlikte seçip "Bükümlü Çift Yap").
 *
 * GERİYE DÖNÜK UYUM
 *   Bu katman veriyi KENDİLİĞİNDEN DEĞİŞTİRMEZ. validate() yalnızca rapor
 *   üretir; düzeltme normalize() / applyType() ile ve YALNIZCA kullanıcı o
 *   damarı düzenlerken yapılır. Proje açılışında hiçbir şey çağrılmaz, böylece
 *   eski projeler açıldığı gibi kalır (bkz. dosya sonundaki karar notu).
 *
 * BAĞIMLILIK: yok (saf). HSchema varsa tip etiketleri ve tip tablosu oradan
 *   okunur; yoksa aşağıdaki yerel tablo tek başına yeterlidir.
 */
(function () {
  /* ================= Alanlar ================= */

  const FIELDS = [
    { id: 'cableType', tr: 'Kablo Tipi' },
    { id: 'cableId', tr: 'Ait Olduğu Kablo' },
    { id: 'conductorId', tr: 'Damar' },
    { id: 'awg', tr: 'AWG (kesit)' },
    { id: 'color', tr: 'Renk' },
    { id: 'shielded', tr: 'Ekranlı' },
    { id: 'twisted', tr: 'Bükümlü' },
    { id: 'twistPerMeter', tr: 'Büküm Adımı (tur/m)' },
    { id: 'shieldTermination', tr: 'Ekran Sonlandırma' },
    { id: 'sleeveType', tr: 'Kılıf / Koruma' },
    { id: 'partNumber', tr: 'Kablo Parça Numarası' },
    { id: 'ehsimStockNo', tr: 'EHSİM Stok No' },
    { id: 'lengthMm', tr: 'Uzunluk (mm)' }
  ];

  const FIELD_LABEL = {};
  FIELDS.forEach((f) => { FIELD_LABEL[f.id] = f.tr; });

  /* Alan durumu (mode):
   *   'edit'    -> serbestçe düzenlenir
   *   'derived' -> değer başka bir kaynaktan gelir; arayüzde KİLİTLİ gösterilir
   *   'hidden'  -> bu birleşimde ANLAMSIZ; arayüzde hiç gösterilmez
   */
  const MODES = ['edit', 'derived', 'hidden'];

  /* ================= Kablo tipi kural tablosu =================
   *
   * conductors : gövdedeki nominal iletken sayısı
   * shielded   : gövdenin ekranı VAR MI (tipin tanımı gereği; tartışmaya açık
   *              değildir — ekranlısı isteniyorsa shieldSwap ile eş tipe geçilir)
   * twisted    : gövde fabrikada bükümlü mü (imalatta ayrıca büküm grubu istenir)
   * selectable : denetçide TEK damar için elle seçilebilir mi
   * colorMeans : 'conductor' -> alandaki renk damarın kendi rengidir
   *              'jacket'    -> alandaki renk dış kılıf rengidir (koaksiyel)
   * shieldSwap : ekran açılıp kapatıldığında geçilecek eş tip (yoksa null)
   */
  const TYPE_RULES = [
    {
      id: 'single', conductors: 1, shielded: false, twisted: false,
      selectable: true, colorMeans: 'conductor', shieldSwap: 'shielded-single',
      tr: 'Tek Damar',
      note: 'Tek yalıtımlı iletken. Ekranı ve bükümü yoktur; bükümlü çift ' +
        'gerekiyorsa iki tek damar birlikte seçilip büküm grubu kurulur.'
    },
    {
      id: 'shielded-single', conductors: 1, shielded: true, twisted: false,
      selectable: true, colorMeans: 'conductor', shieldSwap: 'single',
      tr: 'Ekranlı Tek Damar',
      note: 'Kendi ekranı olan tek iletken. Ekranın nerede sonlandırıldığı ' +
        'imalat için tanımlanmalıdır.'
    },
    {
      id: 'coax', conductors: 1, shielded: true, twisted: false,
      selectable: true, colorMeans: 'jacket', shieldSwap: null,
      tr: 'Koaksiyel / RF (Coax)',
      note: 'Tek iç iletken + eşmerkezli ekran. Ekran yapının parçasıdır, ' +
        'kaldırılamaz; renk alanı iç iletkenin değil DIŞ KILIFIN rengidir. ' +
        'Empedans kablo kaydında (state.cables) tutulur.'
    },
    {
      id: 'twisted-pair', conductors: 2, shielded: false, twisted: true,
      selectable: false, colorMeans: 'conductor', shieldSwap: 'stp',
      tr: 'Bükümlü Çift (Twisted Pair)',
      note: 'İki iletkenli ekransız gövde (UTP). Tek damara verilemez.'
    },
    {
      id: 'stp', conductors: 2, shielded: true, twisted: true,
      selectable: false, colorMeans: 'conductor', shieldSwap: 'twisted-pair',
      tr: 'Ekranlı Bükümlü Çift (STP)',
      note: 'İki iletkenli ekranlı gövde. Tek damara verilemez.'
    },
    {
      id: 'twisted-triple', conductors: 3, shielded: false, twisted: true,
      selectable: false, colorMeans: 'conductor', shieldSwap: 'shielded-triple',
      tr: 'Bükümlü Üçlü (Twisted Triple)',
      note: 'Üç iletkenli ekransız gövde. Tek damara verilemez.'
    },
    {
      id: 'shielded-triple', conductors: 3, shielded: true, twisted: true,
      selectable: false, colorMeans: 'conductor', shieldSwap: 'twisted-triple',
      tr: 'Ekranlı Bükümlü Üçlü',
      note: 'Üç iletkenli ekranlı gövde. Tek damara verilemez.'
    },
    {
      id: 'ribbon', conductors: 10, shielded: false, twisted: false,
      selectable: false, colorMeans: 'conductor', shieldSwap: null,
      tr: 'Ribbon (Şerit) Kablo',
      note: 'Yan yana yapıştırılmış çok iletkenli şerit. Bükülmez ve ' +
        'tek damara verilemez; damar rengi şerit sırasından gelir.'
    },
    {
      id: 'multicore', conductors: 4, shielded: false, twisted: false,
      selectable: false, colorMeans: 'conductor', shieldSwap: 'shielded-multicore',
      tr: 'Çok Damarlı (Multicore)',
      note: 'Ekransız çok damarlı gövde. Tek damara verilemez.'
    },
    {
      id: 'shielded-multicore', conductors: 4, shielded: true, twisted: false,
      selectable: false, colorMeans: 'conductor', shieldSwap: 'multicore',
      tr: 'Ekranlı Çok Damarlı',
      note: 'Ekranlı çok damarlı gövde. Tek damara verilemez.'
    }
  ];

  const RULE_BY_ID = {};
  TYPE_RULES.forEach((r) => { RULE_BY_ID[r.id] = r; });

  const DEFAULT_TYPE = 'single';

  function typeRule(id) {
    return RULE_BY_ID[String(id == null ? '' : id)] || null;
  }

  /* Tek damara elle verilebilen tipler (tek iletkenli olanlar). */
  function selectableTypes() {
    return TYPE_RULES.filter((r) => r.selectable);
  }

  function typeLabel(id) {
    const r = typeRule(id);
    if (r) return r.tr;
    /* HSchema yüklüyse oradan da denenir; yoksa ham kimlik döner. */
    const list = schemaTypes();
    const e = list.find((x) => x.id === id);
    return e ? e.tr : String(id == null ? '' : id);
  }

  function schemaTypes() {
    const S = (typeof window !== 'undefined' && window.HSchema) || null;
    return (S && Array.isArray(S.CABLE_TYPES)) ? S.CABLE_TYPES : [];
  }

  /* Yerel kural tablosu ile HSchema.CABLE_TYPES arasındaki tutarlılık denetimi.
     İki tablo elle bakımlıdır; testler bu fonksiyonla senkron kalmalarını
     güvence altına alır. Dönen: eksik / çelişen kayıtların Türkçe listesi. */
  function checkAgainstSchema() {
    const problems = [];
    const list = schemaTypes();
    if (!list.length) return problems;
    list.forEach((t) => {
      const r = typeRule(t.id);
      if (!r) { problems.push('HSchema.CABLE_TYPES içindeki "' + t.id + '" tipi kural tablosunda yok.'); return; }
      if (!!t.shielded !== r.shielded) problems.push(t.id + ': ekran bilgisi çelişiyor.');
      if (!!t.twisted !== r.twisted) problems.push(t.id + ': büküm bilgisi çelişiyor.');
      if (Number(t.cond) !== r.conductors) problems.push(t.id + ': iletken sayısı çelişiyor.');
    });
    TYPE_RULES.forEach((r) => {
      if (!list.some((t) => t.id === r.id)) problems.push('Kural tablosundaki "' + r.id + '" tipi HSchema.CABLE_TYPES içinde yok.');
    });
    return problems;
  }

  /* ================= Bağlam çıkarımı (saf, savunmacı) ================= */

  function arr(v) { return Array.isArray(v) ? v : []; }

  function findCable(state, cableId) {
    if (!state || !cableId) return null;
    return arr(state.cables).find((c) => c && c.id === cableId) || null;
  }

  function findConductor(cable, conductorId) {
    if (!cable || !conductorId) return null;
    return arr(cable.conductors).find((c) => c && c.id === conductorId) || null;
  }

  function groupsOfWire(state, wireId) {
    if (!state || !wireId) return [];
    return arr(state.wireGroups).filter((g) => g && arr(g.wireIds).indexOf(wireId) >= 0);
  }

  /* Büküm grubu tipleri HSchema'dan okunur; yoksa yerel yedek liste kullanılır
     (WIRE_GROUP_TYPES içinde twisted:true olanlar). */
  const FALLBACK_TWISTED_GROUPS = ['twisted-pair', 'twisted-triple', 'twisted-quad'];

  function isTwistedGroupType(id) {
    const S = (typeof window !== 'undefined' && window.HSchema) || null;
    if (S && typeof S.isTwistedGroupType === 'function') return !!S.isTwistedGroupType(id);
    return FALLBACK_TWISTED_GROUPS.indexOf(String(id)) >= 0;
  }

  /* Bir damarın tüm bağlamı tek nesnede. Bozuk / eksik veride ÇÖKMEZ. */
  function context(state, wire) {
    const w = (wire && typeof wire === 'object') ? wire : {};
    const cable = findCable(state, w.cableId);
    const conductor = findConductor(cable, w.conductorId);
    const groups = groupsOfWire(state, w.id);
    const twistGroups = groups.filter((g) => isTwistedGroupType(g.type));
    const shieldGroups = groups.filter((g) => !!g.shielded);

    /* Kabloya bağlıysa tip KABLO KAYDINDAN gelir; damarın kendi alanı yalnızca
       önbellektir ve çelişirse hata olarak bildirilir. */
    const effectiveType = cable && cable.type ? String(cable.type) : String(w.cableType || '');
    const rule = typeRule(effectiveType);

    const shieldSources = [];
    if (rule && rule.shielded) shieldSources.push('kablo tipi (' + rule.tr + ')');
    if (cable && cable.shielded) shieldSources.push(cable.refDes + ' kablo kaydı');
    if (conductor && conductor.isShield) shieldSources.push('damarın kendisi ekran (drenaj) teli');
    shieldGroups.forEach((g) => shieldSources.push((g.refDes || 'grup') + ' ortak ekranı'));

    return {
      wire: w,
      cable: cable,
      conductor: conductor,
      groups: groups,
      twistGroups: twistGroups,
      shieldGroups: shieldGroups,
      bound: !!cable,
      effectiveType: effectiveType,
      rule: rule,
      /* TÜRETİLEN değerler */
      shielded: shieldSources.length > 0,
      shieldSources: shieldSources,
      /* Büküm YALNIZCA grup üyeliğinden gelir — v2.7.0 türetmesi bozulmaz. */
      twisted: twistGroups.length > 0,
      twistSource: twistGroups.length ? (twistGroups[0].refDes || 'büküm grubu') : '',
      twistPerMeter: (twistGroups.find((g) => g.twistPerMeter) || {}).twistPerMeter || ''
    };
  }

  /* ================= Tip seçenekleri ================= */

  /* Denetçinin kablo tipi açılır listesine ne koyacağını söyler.
     Dönen: [{ id, tr, allowed, reason }] — allowed=false olanlar arayüzde
     kilitlenir/gizlenir, reason kullanıcıya gösterilecek Türkçe gerekçedir. */
  function typeOptions(state, wire) {
    const ctx = context(state, wire);
    return TYPE_RULES.map((r) => {
      if (ctx.bound) {
        const same = r.id === ctx.effectiveType;
        return {
          id: r.id, tr: r.tr, allowed: same,
          reason: same ? '' :
            'Bu damar ' + (ctx.cable.refDes || 'bir kablo') + ' kablosunun parçası; ' +
            'tipi kablo kaydından gelir ve damar üzerinden değiştirilemez. ' +
            'Değiştirmek için damarı kablodan ayırın ya da kablo kaydını düzenleyin.'
        };
      }
      if (r.selectable) return { id: r.id, tr: r.tr, allowed: true, reason: '' };
      let reason = r.tr + ' ' + r.conductors + ' iletkenli bir kablo GÖVDESİDİR; ' +
        'tek bir damara verilemez. Damarı "Ait Olduğu Kablo" alanından böyle bir ' +
        'kablo kaydına bağlayın, tip oradan gelsin.';
      if (r.twisted) {
        reason += ' Ayrı iki damarı birbirine büktürmek istiyorsanız kanvasta ' +
          'Ctrl ile iki kabloyu birlikte seçip "Bükümlü Çift Yap" düğmesini kullanın.';
      }
      return { id: r.id, tr: r.tr, allowed: false, reason: reason };
    });
  }

  function isTypeAllowed(state, wire, typeId) {
    const o = typeOptions(state, wire).find((x) => x.id === typeId);
    return !!(o && o.allowed);
  }

  /* ================= Alan durumları ================= */

  function st(mode, opts) {
    opts = opts || {};
    return {
      mode: MODES.indexOf(mode) >= 0 ? mode : 'edit',
      required: !!opts.required,
      reason: opts.reason || '',
      source: opts.source || '',
      value: opts.value !== undefined ? opts.value : undefined,
      hint: opts.hint || ''
    };
  }

  /* Tek bir alanın durumu. Bilinmeyen alan kimliği için 'edit' döner. */
  function fieldState(state, wire, fieldId) {
    return fieldStates(state, wire)[fieldId] || st('edit');
  }

  /* Tüm alanların durumu: { alanId: { mode, required, reason, source, value } } */
  function fieldStates(state, wire) {
    const ctx = context(state, wire);
    const w = ctx.wire;
    const out = {};

    /* -- Kablo tipi -- */
    out.cableType = ctx.bound
      ? st('derived', {
        value: ctx.effectiveType, source: ctx.cable.refDes,
        reason: 'Tip ' + ctx.cable.refDes + ' kablo kaydından geliyor.'
      })
      : st('edit', { required: true, hint: 'Tek damara yalnızca tek iletkenli tipler verilebilir.' });

    /* -- Kablo / damar bağı -- */
    out.cableId = st('edit', {
      hint: 'Damar çok damarlı bir kablonun parçasıysa renk, kesit ve tip oradan gelir.'
    });
    out.conductorId = ctx.bound
      ? st('edit', {
        required: true,
        reason: ctx.conductor ? '' :
          'Kabloya bağlı damarda hangi damar olduğu seçilmelidir; renk ve kesit oradan gelir.'
      })
      : st('hidden', { reason: 'Damar seçimi yalnızca bir kablo kaydına bağlıyken anlamlıdır.' });

    /* -- Kesit / renk: damara bağlıysa KİLİTLİ (katalogdan gelir) -- */
    out.awg = ctx.conductor
      ? st('derived', {
        value: ctx.conductor.awg || '',
        source: ctx.cable.refDes + ' · damar ' + (ctx.conductor.num || '?'),
        reason: ctx.conductor.isShield
          ? 'Ekran (drenaj) telinin kesiti kablo kaydında tanımlı değildir.'
          : 'Kesit kablonun damarından geliyor, damar üzerinden değiştirilemez.'
      })
      : st('edit', { required: true });

    out.color = ctx.conductor
      ? st('derived', {
        value: ctx.conductor.color,
        source: ctx.cable.refDes + ' · damar ' + (ctx.conductor.num || '?'),
        reason: 'Renk kablonun damarından geliyor, damar üzerinden değiştirilemez.'
      })
      : st('edit', {
        required: true,
        hint: (ctx.rule && ctx.rule.colorMeans === 'jacket')
          ? 'Koaksiyelde bu renk iç iletkenin değil DIŞ KILIFIN rengidir.'
          : ''
      });

    /* -- Ekran: HER ZAMAN TÜRETİLİR --
       Ekran; kablo tipinden, bağlı kablo kaydından, damarın kendisinin ekran
       teli olmasından veya ortak ekranlı grup üyeliğinden gelir. Elle işaretlemek
       "ekransız kabloya ekran demek" anlamına geldiği için kapatıldı. */
    out.shielded = st('derived', {
      value: ctx.shielded,
      source: ctx.shieldSources.join(', '),
      reason: ctx.shielded
        ? 'Ekran şuradan geliyor: ' + ctx.shieldSources.join(', ') + '.'
        : 'Bu damarın ekranı yok. Ekran eklemek için ekranlı bir kablo tipi seçin ' +
          'ya da damarları ortak ekranlı grup altında toplayın.'
    });

    /* -- Büküm: HER ZAMAN grup üyeliğinden türetilir (v2.7.0) -- */
    out.twisted = st('derived', {
      value: ctx.twisted,
      source: ctx.twistSource,
      reason: ctx.twisted
        ? 'Büküm ' + ctx.twistSource + ' grubundan geliyor.'
        : 'Büküm tek bir damarın özelliği değildir. İki damarı birlikte seçip ' +
          '"Bükümlü Çift Yap" düğmesiyle büküm grubu kurun.'
    });

    /* -- Büküm adımı: bükümsüz damarda ANLAMSIZ -- */
    if (!ctx.twisted) {
      out.twistPerMeter = st('hidden', {
        reason: 'Büküm adımı yalnızca bükümlü damarda anlamlıdır.'
      });
    } else if (ctx.twistGroups.length) {
      out.twistPerMeter = st('derived', {
        value: ctx.twistPerMeter, source: ctx.twistSource,
        reason: 'Büküm adımı grup düzeyinde girilir; gruptaki tüm damarlara yansır.'
      });
    } else {
      out.twistPerMeter = st('edit');
    }

    /* -- Ekran sonlandırma: ekransız damarda ANLAMSIZ -- */
    out.shieldTermination = ctx.shielded
      ? st('edit', {
        required: true,
        hint: 'Ekranın hangi uçta ve nasıl sonlandırıldığı imalat için gereklidir.'
      })
      : st('hidden', { reason: 'Ekran sonlandırma yalnızca ekranlı damarda anlamlıdır.' });

    /* -- Kılıf: her tipte geçerli; EMI örgüsü ekran anlamına gelir (uyarı) -- */
    out.sleeveType = st('edit', {
      hint: 'EMI ekran örgüsü seçilirse damar fiilen ekranlanmış olur; kablo tipi de buna uymalıdır.'
    });

    /* -- Sipariş alanları: çok damarlı kabloda malzeme kablonun TAMAMIDIR -- */
    const orderReason = ctx.bound
      ? 'Sipariş edilen malzeme ' + ctx.cable.refDes + ' kablosunun tamamıdır; ' +
        'numara kablo kaydında tutulur.'
      : '';
    out.partNumber = ctx.bound
      ? st('derived', { value: ctx.cable.partNumber || '', source: ctx.cable.refDes, reason: orderReason })
      : st('edit');
    out.ehsimStockNo = ctx.bound
      ? st('derived', { value: ctx.cable.ehsimStockNo || '', source: ctx.cable.refDes, reason: orderReason })
      : st('edit');

    /* -- Uzunluk: takım damarları birlikte kesilir (kilitlenmez, bağlıdır) -- */
    const siblings = ctx.bound
      ? arr(state && state.wires).filter((x) => x && x.cableId === ctx.cable.id).length : 0;
    out.lengthMm = st('edit', {
      required: true,
      hint: siblings > 1
        ? ctx.cable.refDes + ' kablosundaki ' + siblings + ' damar aynı boyda kesilir; ' +
          '"Takım Uzunluğu" alanından hepsini birlikte değiştirin.'
        : ''
    });
    out.lengthMm.linked = siblings > 1;

    return out;
  }

  /* ================= Doğrulama ================= */

  const SEVERITY = { ERROR: 'error', WARN: 'warn', INFO: 'info' };

  function issue(field, severity, tr, fix) {
    return { field: field, fieldTr: FIELD_LABEL[field] || field, severity: severity, tr: tr, fix: fix || '' };
  }

  /* Bir damarın kablo özelliklerini denetler.
     Dönen: { ok, issues: [{ field, fieldTr, severity, tr, fix }] }
     ok = hiç 'error' yok demektir (uyarılar ok'u bozmaz). */
  function validate(state, wire) {
    const issues = [];
    if (!wire || typeof wire !== 'object') {
      return { ok: false, issues: [issue('cableType', SEVERITY.ERROR, 'Damar nesnesi bulunamadı.')] };
    }
    const ctx = context(state, wire);
    const w = ctx.wire;

    /* 1) Tip bilinmiyor */
    if (!ctx.rule) {
      issues.push(issue('cableType', SEVERITY.ERROR,
        'Bilinmeyen kablo tipi: "' + (ctx.effectiveType || '(boş)') + '".',
        'Tipi "' + typeLabel(DEFAULT_TYPE) + '" olarak düzeltin.'));
    }

    /* 2) Kabloya bağlı olmayan damarda çok iletkenli tip — asıl şikâyet */
    if (!ctx.bound && ctx.rule && !ctx.rule.selectable) {
      issues.push(issue('cableType', SEVERITY.ERROR,
        ctx.rule.tr + ' ' + ctx.rule.conductors + ' iletkenli bir kablo gövdesini anlatır, ' +
        'ama bu damar hiçbir kablo kaydına bağlı değil — tek bir iletken kendi başına ' +
        (ctx.rule.twisted ? 'bükümlü çift olamaz.' : 'çok damarlı olamaz.'),
        ctx.rule.twisted
          ? 'İki damarı birlikte seçip "Bükümlü Çift Yap" ile büküm grubu kurun, ' +
            'ya da damarı çok damarlı bir kablo kaydına bağlayın.'
          : 'Damarı "Ait Olduğu Kablo" alanından çok damarlı bir kablo kaydına bağlayın.'));
    }

    /* 3) Kablo kaydıyla çelişen tip önbelleği */
    if (ctx.bound && ctx.cable.type && w.cableType && String(w.cableType) !== String(ctx.cable.type)) {
      issues.push(issue('cableType', SEVERITY.ERROR,
        'Damarın tipi (' + typeLabel(w.cableType) + ') bağlı olduğu ' + ctx.cable.refDes +
        ' kablosunun tipiyle (' + typeLabel(ctx.cable.type) + ') çelişiyor.',
        'Tip kablo kaydından alınmalı.'));
    }

    /* 4) Kabloya bağlı ama damar seçilmemiş */
    if (ctx.bound && !w.conductorId) {
      issues.push(issue('conductorId', SEVERITY.ERROR,
        ctx.cable.refDes + ' kablosuna bağlanmış ama hangi damar olduğu seçilmemiş; ' +
        'renk ve kesit belirsiz kalıyor.',
        'Damar listesinden bir damar seçin.'));
    }

    /* 5) Var olmayan damar kimliği */
    if (ctx.bound && w.conductorId && !ctx.conductor) {
      issues.push(issue('conductorId', SEVERITY.ERROR,
        'Seçili damar ' + ctx.cable.refDes + ' kablosunda bulunamadı (kablo yeniden tanımlanmış olabilir).',
        'Damarı yeniden seçin.'));
    }
    if (!ctx.bound && w.conductorId) {
      issues.push(issue('conductorId', SEVERITY.WARN,
        'Damar hiçbir kabloya bağlı değil ama üzerinde damar seçimi kalmış.',
        'Damar seçimi temizlenmeli.'));
    }

    /* 6) Ekran işareti türetilenle çelişiyor */
    if (!!w.shielded !== ctx.shielded) {
      if (w.shielded) {
        issues.push(issue('shielded', SEVERITY.ERROR,
          'Damar "ekranlı" işaretli ama ekranı hiçbir yerden gelmiyor: kablo tipi ' +
          (ctx.rule ? ctx.rule.tr : '(bilinmiyor)') + ' ekransız, bağlı kablo kaydı ve ' +
          'ortak ekranlı grup yok.',
          'Ekranlı bir kablo tipi seçin, ortak ekranlı grup kurun ya da ekran işaretini kaldırın.'));
      } else {
        issues.push(issue('shielded', SEVERITY.ERROR,
          'Damar ekranlı olmalı (' + ctx.shieldSources.join(', ') + ') ama "ekransız" işaretli.',
          'Ekran işareti kaynağından türetilmeli.'));
      }
    }

    /* 7) Bükümlü gövde ama büküm grubu yok / eski büküm işareti */
    if (ctx.rule && ctx.rule.twisted && !ctx.twisted) {
      issues.push(issue('twisted', SEVERITY.WARN,
        ctx.rule.tr + ' gövdesinden gelen bu damarın hangi damarla birlikte ' +
        'büküldüğü tanımlı değil.',
        'Eş damarıyla birlikte seçip "Bükümlü Çift Yap" düğmesiyle büküm grubu kurun.'));
    }
    if (!!w.twisted && !ctx.twisted) {
      issues.push(issue('twisted', SEVERITY.WARN,
        'Damarda "bükümlü" işareti var ama birlikte sarıldığı damar tanımlı değil ' +
        '(eski projeden gelmiş olabilir).',
        'Eş damarıyla birlikte seçip "Bükümlü Çift Yap" düğmesiyle grubu kurun ' +
        'ya da eski büküm işaretini kaldırın.'));
    }
    if (!w.twisted && ctx.twisted) {
      issues.push(issue('twisted', SEVERITY.ERROR,
        'Damar ' + ctx.twistSource + ' büküm grubunun üyesi ama "bükümsüz" işaretli.',
        'Büküm işareti grup üyeliğinden türetilmeli.'));
    }

    /* 8) Bükümsüz damarda dolu kalmış büküm adımı */
    if (!ctx.twisted && String(w.twistPerMeter || '').trim()) {
      issues.push(issue('twistPerMeter', SEVERITY.WARN,
        'Büküm adımı ("' + w.twistPerMeter + '") dolu ama damar bükümlü değil; bu değer anlamsız.',
        'Büküm adımı temizlenmeli ya da büküm grubu kurulmalı.'));
    }

    /* 9) Ekransız damarda ekran sonlandırma */
    if (!ctx.shielded && String(w.shieldTermination || '').trim()) {
      issues.push(issue('shieldTermination', SEVERITY.WARN,
        'Ekran sonlandırma girilmiş ("' + w.shieldTermination + '") ama damarın ekranı yok.',
        'Ekran sonlandırma temizlenmeli ya da ekranlı bir tip seçilmeli.'));
    }
    if (ctx.shielded && !String(w.shieldTermination || '').trim()) {
      issues.push(issue('shieldTermination', SEVERITY.WARN,
        'Ekranlı damarda ekranın nerede sonlandırıldığı tanımlanmamış.',
        'Ekran sonlandırmayı girin (ör. J1 gövdesine 360° backshell).'));
    }

    /* 10) EMI ekran örgüsü kılıfı ekransız damarda */
    if (String(w.sleeveType) === 'emi-braid' && !ctx.shielded) {
      issues.push(issue('sleeveType', SEVERITY.WARN,
        'Damara EMI ekran örgüsü kılıfı seçilmiş ama damar ekransız sayılıyor; ' +
        'ekran örgüsü takılan damar fiilen ekranlıdır.',
        'Ekranlı bir kablo tipi seçin ya da damarları ortak ekranlı grup altında toplayın.'));
    }

    /* 11) Kesit / renk eksik (türetilemiyorsa) */
    const awgVal = ctx.conductor ? (ctx.conductor.awg || '') : (w.awg || '');
    if (!String(awgVal).trim() && !(ctx.conductor && ctx.conductor.isShield)) {
      issues.push(issue('awg', SEVERITY.WARN, 'Damarın kesiti (AWG) tanımsız.', 'Bir AWG değeri seçin.'));
    }
    const colorVal = ctx.conductor ? ctx.conductor.color : w.color;
    if (!(colorVal && String(colorVal.base || '').trim())) {
      issues.push(issue('color', SEVERITY.WARN, 'Damarın rengi tanımsız; kesim ve işaretleme için gereklidir.',
        'Bir ana renk seçin.'));
    }

    return { ok: !issues.some((i) => i.severity === SEVERITY.ERROR), issues: issues };
  }

  /* Projedeki tüm damarları denetler. Veriyi DEĞİŞTİRMEZ.
     Dönen: [{ wireId, issues }] — yalnızca sorunlu damarlar. */
  function validateAll(state) {
    const out = [];
    arr(state && state.wires).forEach((w) => {
      if (!w) return;
      const r = validate(state, w);
      if (r.issues.length) out.push({ wireId: w.id, ok: r.ok, issues: r.issues });
    });
    return out;
  }

  /* ================= Yönlendirme (düzeltme) =================
   *
   * DİKKAT: bu fonksiyonlar veriyi DEĞİŞTİRİR ve YALNIZCA kullanıcı ilgili
   * damarı düzenlerken çağrılmalıdır. Proje açılışında çağrılmaz.
   */

  /* Türetilen alanları yeniden hesaplar, anlamsız alanları temizler.
     Dönen: { changes: [{ field, fieldTr, from, to, tr }] } */
  function normalize(state, wire) {
    const changes = [];
    if (!wire || typeof wire !== 'object') return { changes: changes };
    const ctx = context(state, wire);
    const w = ctx.wire;

    const set = (field, to, tr) => {
      const from = w[field];
      if (from === to) return;
      w[field] = to;
      changes.push({ field: field, fieldTr: FIELD_LABEL[field] || field, from: from, to: to, tr: tr });
    };

    /* Bilinmeyen tip -> tek damar */
    if (!ctx.rule && !ctx.bound) {
      set('cableType', DEFAULT_TYPE, 'Bilinmeyen kablo tipi "' + typeLabel(DEFAULT_TYPE) + '" olarak düzeltildi.');
    }
    /* Kabloya bağlı damarın tipi kablo kaydından gelir */
    if (ctx.bound && ctx.cable.type && String(w.cableType) !== String(ctx.cable.type)) {
      set('cableType', String(ctx.cable.type),
        'Kablo tipi ' + ctx.cable.refDes + ' kaydından alındı: ' + typeLabel(ctx.cable.type) + '.');
    }
    /* Kabloya bağlı değilse damar seçimi anlamsız */
    if (!ctx.bound && w.conductorId) {
      set('conductorId', null, 'Kabloya bağlı olmayan damarda damar seçimi temizlendi.');
    }

    /* Yeniden bağlam: tip değişmiş olabilir */
    const c2 = context(state, w);

    /* Ekran türetilir */
    if (!!w.shielded !== c2.shielded) {
      set('shielded', c2.shielded, c2.shielded
        ? 'Ekran işareti açıldı (kaynak: ' + c2.shieldSources.join(', ') + ').'
        : 'Ekran işareti kaldırıldı — damarın ekranı hiçbir yerden gelmiyor.');
    }
    /* Büküm YALNIZCA grup üyeliğinden türetilir (v2.7.0 kararı) */
    if (!!w.twisted !== c2.twisted) {
      set('twisted', c2.twisted, c2.twisted
        ? 'Büküm işareti ' + c2.twistSource + ' grubundan alındı.'
        : 'Büküm işareti kaldırıldı — damar hiçbir büküm grubunda değil.');
    }
    /* Bükümsüzde büküm adımı anlamsız; bükümlüde grup değeri geçerlidir */
    if (!c2.twisted) {
      if (String(w.twistPerMeter || '')) set('twistPerMeter', '', 'Büküm adımı temizlendi — damar bükümlü değil.');
    } else if (c2.twistPerMeter && w.twistPerMeter !== c2.twistPerMeter) {
      set('twistPerMeter', c2.twistPerMeter, 'Büküm adımı ' + c2.twistSource + ' grubundan alındı.');
    }
    /* Ekransızda ekran sonlandırma anlamsız */
    if (!c2.shielded && String(w.shieldTermination || '')) {
      set('shieldTermination', '', 'Ekran sonlandırma temizlendi — damarın ekranı yok.');
    }
    /* Katalogdan gelen renk / kesit önbelleği tazelenir */
    if (c2.conductor) {
      if (!c2.conductor.isShield && c2.conductor.awg && w.awg !== c2.conductor.awg) {
        set('awg', c2.conductor.awg, 'Kesit ' + c2.cable.refDes + ' kablosunun damarından alındı.');
      }
      const cc = c2.conductor.color || { base: '', stripe: '' };
      const wc = w.color || { base: '', stripe: '' };
      if (wc.base !== cc.base || wc.stripe !== cc.stripe) {
        const from = { base: wc.base, stripe: wc.stripe };
        w.color = { base: cc.base || '', stripe: cc.stripe || '' };
        changes.push({
          field: 'color', fieldTr: FIELD_LABEL.color, from: from, to: w.color,
          tr: 'Renk ' + c2.cable.refDes + ' kablosunun damarından alındı.'
        });
      }
    }
    return { changes: changes };
  }

  /* Kullanıcı kablo tipini değiştirdiğinde çağrılır: izin kontrolü + bağımlı
     alanların tutarlanması TEK adımda.
     Dönen: { ok, reason, changes } */
  function applyType(state, wire, typeId) {
    if (!wire || typeof wire !== 'object') {
      return { ok: false, reason: 'Damar bulunamadı.', changes: [] };
    }
    const opt = typeOptions(state, wire).find((x) => x.id === typeId);
    if (!opt) {
      return { ok: false, reason: 'Bilinmeyen kablo tipi: ' + typeId, changes: [] };
    }
    if (!opt.allowed) {
      return { ok: false, reason: opt.reason, changes: [] };
    }
    wire.cableType = typeId;
    const res = normalize(state, wire);
    return { ok: true, reason: '', changes: res.changes };
  }

  /* Ekran anahtarının karşılığı: ekranı açıp kapatmak tip değiştirmektir.
     Dönen: { ok, typeId, reason } — typeId null ise geçiş yoktur. */
  function shieldToggleTarget(state, wire) {
    const ctx = context(state, wire);
    if (ctx.bound) {
      return {
        ok: false, typeId: null,
        reason: 'Ekran, ' + ctx.cable.refDes + ' kablo kaydının özelliğidir; ' +
          'damar üzerinden açılıp kapatılamaz.'
      };
    }
    if (!ctx.rule) return { ok: false, typeId: null, reason: 'Kablo tipi bilinmiyor.' };
    if (!ctx.rule.shieldSwap) {
      return {
        ok: false, typeId: null,
        reason: ctx.rule.tr + ' yapısında ekran sabittir; ekranlı/ekransız karşılığı yoktur.'
      };
    }
    return { ok: true, typeId: ctx.rule.shieldSwap, reason: '' };
  }

  /* Tipin insan diliyle açıklaması (denetçide ipucu olarak gösterilir). */
  function describe(typeId) {
    const r = typeRule(typeId);
    if (!r) return '';
    const parts = [r.conductors + ' iletken'];
    parts.push(r.shielded ? 'ekranlı' : 'ekransız');
    if (r.twisted) parts.push('fabrikada bükümlü');
    return r.tr + ' — ' + parts.join(', ') + '. ' + r.note;
  }

  /* ================= GERİYE DÖNÜK UYUM KARARI =================
   *
   * Mevcut projelerde bu kurallara göre geçersiz sayılacak birleşimler
   * bulunabilir (ör. v1'den taşınmış, cableType'ı "twisted-pair" olan tekil
   * damarlar — core/migrate.js bunları böyle üretiyordu).
   *
   * KARAR: proje AÇILIRKEN HİÇBİR DÜZELTME YAPILMAZ.
   *   Gerekçe 1 — Sessiz veri değişimi imalat evrakını kullanıcı fark etmeden
   *     değiştirir; onaylanmış bir çizimde bu kabul edilemez.
   *   Gerekçe 2 — Açılışta düzeltme, geri alma (undo) yığınının dışında kalır;
   *     kullanıcı yaptığımız değişikliği geri alamaz.
   *   Gerekçe 3 — core/migrate.js'in görevi ŞEMA sürümü taşımaktır, mühendislik
   *     kararı vermek değil.
   *
   * BUNUN YERİNE:
   *   · validateAll() ile durum RAPOR EDİLİR (denetçi şeridi / kural denetimi),
   *   · düzeltme kullanıcı O DAMARI DÜZENLERKEN normalize() / applyType() ile
   *     yapılır ve ne değiştiği kullanıcıya tek tek bildirilir.
   */

  window.HWireRules = {
    FIELDS, FIELD_LABEL, MODES, TYPE_RULES, SEVERITY, DEFAULT_TYPE,
    typeRule, typeLabel, selectableTypes, checkAgainstSchema,
    context, typeOptions, isTypeAllowed,
    fieldState, fieldStates,
    validate, validateAll,
    normalize, applyType, shieldToggleTarget, describe
  };
})();
