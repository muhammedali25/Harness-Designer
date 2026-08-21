/* Harness Designer - Demet çapı ve kütle hesabı
 *
 * Askeri ve havacılık projelerinde demetin KÜTLESİ ve DIŞ ÇAPI iki kritik
 * çıktıdır: kütle uçuş bütçesine, çap ise geçiş deliği / kanal / kılıf
 * ölçüsüne girer.
 *
 * ==================== TEMEL İLKE ====================
 * BİLİNMEYEN SIFIR SAYILMAZ. Kütlesi tanımlı olmayan her kalem ayrıca
 * sayılır ve raporda "bilinen kütle + N kalem bilinmiyor" biçiminde
 * gösterilir. Hiçbir kütle değeri uydurulmaz.
 * ====================================================
 *
 * DEMET ÇAPI YÖNTEMİ
 *   1) Tüm kablolar AYNI çapta ve sayıları 7 veya daha az ise, eşit çaplı
 *      dairelerin bir daire içine KESİN paketlenme oranı kullanılır
 *      (HWireSpec.CORE_RATIO — 2 -> 2.000, 3 -> 2.155, 4 -> 2.414 …).
 *      Bu geometrik bir teoremdir, kestirim değildir.
 *   2) Diğer bütün hâllerde kesit alanları toplanıp doluluk faktörüne bölünür:
 *          A_demet = Σ(π·d_i²/4) / k        D_demet = 2·√(A_demet/π)
 *      k = doluluk faktörü.
 *
 *   DOLULUK FAKTÖRÜ (k = 0.65) BİR ŞARTNAMEDEN GELMEZ. Yuvarlak kabloların
 *   rastgele demetlenmesinde sektörde 0.60–0.75 aralığı kullanılır; 0.65 sıkı
 *   sarılmış demet için orta değerdir. Bu yüzden SABİT DEĞİL, AYARLANABİLİR
 *   PARAMETREDİR: bütün çap fonksiyonları `opts.packing` kabul eder.
 *   Kritik geçişlerde fiziksel numune ile doğrulanmalıdır.
 *
 *   KAPLAMA: demetin üstüne kılıf / örgü / makaron geçiyorsa çap
 *   HWireSpec.sleeveGrowthMm(id) kadar büyür (kılıf duvarının iki katı).
 *
 * KÜTLE KAYNAKLARI
 *   Kablo    : HWireSpec.massPerMeter — kesit × bakır yoğunluğu (8.89 g/cm³,
 *              malzeme kataloğu) × örgü yatış payı + yalıtım halkası hacmi ×
 *              yalıtım yoğunluğu. Tablo değil, GEOMETRİDEN hesaplanır; ayrıntı
 *              ve doğrulama örneği data/wirespec.js 8. bölümdedir.
 *   Kılıf    : HWireSpec.sleeveMassPerMeter(id, demetÇapı) — kılıf halkasının
 *              hacmi × malzeme yoğunluğu × doluluk oranı.
 *   Konektör / kontak / terminal / düğüm / eleman:
 *              nesnenin `massG` alanından (gram) SAVUNMACI okunur. Alan yoksa
 *              ya da sayı değilse o kalem BİLİNMİYOR sayılır; toplama katkı
 *              vermez ve `unknown` listesine girer.
 *
 * BİLİNMEYEN KABLO TİPİ
 *   Kablonun parça numarası çözülemezse çap ve kütle M22759/16 varsayılan
 *   tipinden hesaplanır ve o kalem `assumed` (varsayılan tipten) işaretlenir.
 *   Varsayım sayısı raporda ayrıca gösterilir; "bilinen" ile karıştırılmaz.
 */
(function () {
  /* Doluluk faktörü — şartname değeri DEĞİLDİR, bkz. dosya başı. */
  const PACKING = 0.65;
  const DEFAULT_OD = 1.4;             // kablo çapı bilinmiyorsa varsayılan (mm)
  const DEFAULT_TYPE = 'M22759/16';   // parça numarası çözülemezse varsayılan tip

  /* Kütle dökümünün kalemleri; toplam bunların toplamıdır. */
  const BUCKETS = ['wires', 'sleeving', 'connectors', 'contacts', 'accessories',
    'terminals', 'nodes', 'components'];

  const BUCKET_TR = {
    wires: 'Kablo', sleeving: 'Kılıf / koruma', connectors: 'Konektör gövdesi',
    contacts: 'Kontak', accessories: 'Aksesuar (backshell / boot / tıpa)',
    terminals: 'Terminal', nodes: 'Demet noktası', components: 'Hat üstü eleman'
  };

  /* --- Yardımcılar --- */

  const keyOf = (end) => end.kind + ':' + end.refId;

  const r2 = (v) => (v == null || !isFinite(v)) ? null : Math.round(v * 100) / 100;

  /* Bozuk proje dosyalarında alan dizi olmayabilir; okuyan taraf çökmemeli. */
  const arr = (o, k) => (o && Array.isArray(o[k])) ? o[k] : [];

  /* Doluluk faktörünü seçenekten alır; geçersizse varsayılana döner. */
  function packingOf(opts) {
    const k = opts && Number(opts.packing);
    return (isFinite(k) && k > 0 && k <= 1) ? k : PACKING;
  }

  /* Bir varlığın kütlesi (gram). Alan HENÜZ ŞEMADA OLMAYABİLİR: savunmacı
   * okunur, yoksa/geçersizse null döner — sıfır DEĞİL. */
  function massGOf(obj) {
    if (!obj || typeof obj !== 'object') return null;
    const v = obj.massG;
    if (v === null || v === undefined || v === '') return null;
    const n = Number(v);
    return (isFinite(n) && n >= 0) ? n : null;
  }

  /* Kaplamanın (kılıf / örgü / makaron) çapa eklediği artış (mm). */
  function coverGrowth(sleeveType) {
    if (!sleeveType || sleeveType === 'none') return 0;
    if (!window.HWireSpec || !HWireSpec.sleeveGrowthMm) return 0;
    try {
      const g = HWireSpec.sleeveGrowthMm(sleeveType);
      return (g != null && isFinite(g)) ? g : 0;
    } catch (e) { return 0; }
  }

  /* Kablonun kendi parça numarasından çözülen tip; yoksa null. */
  function wireTypeId(wire) {
    if (!wire || !wire.partNumber || !window.HWireSpec || !HWireSpec.parsePartNumber) return null;
    try {
      const p = HWireSpec.parsePartNumber(wire.partNumber);
      return (p && p.typeId) ? p.typeId : null;
    } catch (e) { return null; }
  }

  /* Kablonun dış çapı.
   *   { od, known, assumed, source }
   *   known   : bir değer üretilebildi mi
   *   assumed : değer kablonun KENDİ tipinden değil, varsayılan tipten geldi */
  function wireOd(state, wire) {
    if (!window.HWireSpec || !HWireSpec.odFor) {
      return { od: DEFAULT_OD, known: false, assumed: false, source: 'bilinmiyor' };
    }
    const awg = HSchema.wireAwg(state, wire);
    let od = null;
    const tid = wireTypeId(wire);
    try {
      if (tid) od = HWireSpec.odFor(tid, awg);
      if (od != null) return { od, known: true, assumed: false, source: tid };
      od = HWireSpec.odFor(DEFAULT_TYPE, awg);
    } catch (e) { od = null; }
    if (od != null) return { od, known: true, assumed: true, source: DEFAULT_TYPE + ' (varsayılan)' };
    return { od: DEFAULT_OD, known: false, assumed: false, source: 'bilinmiyor' };
  }

  /* Kablonun birim kütlesi (g/m). Alanlar wireOd ile aynı anlamdadır. */
  function wireMassPerM(state, wire) {
    if (!window.HWireSpec || !HWireSpec.massPerMeter) {
      return { gPerM: null, known: false, assumed: false, source: 'bilinmiyor' };
    }
    const awg = HSchema.wireAwg(state, wire);
    let g = null;
    const tid = wireTypeId(wire);
    try {
      if (tid) g = HWireSpec.massPerMeter(tid, awg);
      if (g != null) return { gPerM: g, known: true, assumed: false, source: tid };
      g = HWireSpec.massPerMeter(DEFAULT_TYPE, awg);
    } catch (e) { g = null; }
    if (g != null) return { gPerM: g, known: true, assumed: true, source: DEFAULT_TYPE + ' (varsayılan)' };
    return { gPerM: null, known: false, assumed: false, source: 'bilinmiyor' };
  }

  /* Kablonun iletken / yalıtım kütle ayrımı (g/m). Yalıtım payı bilinmiyorsa
   * yalnızca iletken döner; eksik pay UYDURULMAZ. */
  function wireMassBreakdown(state, wire) {
    const out = { conductorGPerM: null, insulationGPerM: null, totalGPerM: null, source: 'bilinmiyor' };
    if (!window.HWireSpec || !HWireSpec.massInfo) return out;
    const awg = HSchema.wireAwg(state, wire);
    const tid = wireTypeId(wire) || DEFAULT_TYPE;
    let info = null;
    try { info = HWireSpec.massInfo(tid, awg) || HWireSpec.massInfo(DEFAULT_TYPE, awg); } catch (e) { info = null; }
    if (!info) return out;
    out.totalGPerM = info.gPerM != null ? info.gPerM : null;
    out.source = info.source || 'bilinmiyor';
    const parts = info.parts || {};
    if (parts.conductor != null) out.conductorGPerM = parts.conductor;
    else if (parts.conductors != null) out.conductorGPerM = parts.conductors;
    if (parts.insulation != null) out.insulationGPerM = parts.insulation;
    return out;
  }

  /* --- Demet çapı --- */

  /* ods: dış çap dizisi (mm).
   * opts.packing : doluluk faktörü (varsayılan PACKING)
   * opts.cover   : kaplama (kılıf) kimliği — çapa büyüme eklenir
   * Dönüş: demet dış çapı (mm). */
  function bundleODFromDiameters(ods, opts) {
    return bundleODInfo(ods, opts).odMm;
  }

  /* Aynı hesabın gerekçeli hâli:
   *   { odMm, coreMm, method, packing, coverMm, count } */
  function bundleODInfo(ods, opts) {
    const list = (ods || []).filter((d) => Number(d) > 0).map(Number);
    const cover = coverGrowth(opts && opts.cover);
    const out = { odMm: 0, coreMm: 0, method: 'boş', packing: packingOf(opts), coverMm: cover, count: list.length };
    if (!list.length) return out;

    if (list.length === 1) {
      out.coreMm = list[0];
      out.method = 'tek kablo';
    } else {
      /* Eşit çaplı ve ≤7 kablo: kesin daire paketleme oranı (geometrik teorem) */
      const same = list.every((d) => Math.abs(d - list[0]) < 1e-9);
      const ratio = (window.HWireSpec && HWireSpec.CORE_RATIO) ? HWireSpec.CORE_RATIO[list.length] : null;
      if (same && ratio) {
        out.coreMm = ratio * list[0];
        out.method = 'kesin daire paketleme (' + list.length + ' eşit çap)';
      } else {
        const area = list.reduce((a, d) => a + Math.PI * d * d / 4, 0);
        const eff = area / out.packing;
        out.coreMm = 2 * Math.sqrt(eff / Math.PI);
        out.method = 'alan / doluluk faktörü (k=' + out.packing + ')';
      }
    }
    out.coreMm = r2(out.coreMm);
    out.odMm = r2(out.coreMm + cover);
    return out;
  }

  /* Bir kablo listesinden demet çapı */
  function bundleOD(state, wires, opts) {
    return bundleODFromDiameters((wires || []).map((w) => wireOd(state, w).od), opts);
  }

  /* Demet çapı + hangi kabloların çapının varsayıldığı:
   *   { odMm, coreMm, method, packing, coverMm, count, assumedCount, unknownCount } */
  function bundleODReport(state, wires, opts) {
    const list = (wires || []).map((w) => wireOd(state, w));
    const info = bundleODInfo(list.map((x) => x.od), opts);
    info.assumedCount = list.filter((x) => x.assumed).length;
    info.unknownCount = list.filter((x) => !x.known).length;
    return info;
  }

  /* Hesaplanan çapa uyan standart kılıf ölçüsü (çaptan küçük öneri verilmez).
   * %15 montaj payı bir şartname değeri değil, geçirme kolaylığı için
   * kullanılan pratik paydır; opts.margin ile değiştirilebilir. */
  function sleeveSizeFor(od, opts) {
    const SIZES = [3, 4, 6, 8, 10, 12, 16, 20, 25, 32, 40, 50];
    const margin = (opts && Number(opts.margin) > 0) ? Number(opts.margin) : 1.15;
    const need = od * margin;
    const hit = SIZES.find((s) => s >= need);
    return hit != null ? hit : null;
  }

  /* --- Kütle --- */

  function wireMass(state, wire) {
    const m = wireMassPerM(state, wire);
    if (!m.known) return { grams: 0, known: false, assumed: false, source: m.source };
    const lenM = (Number(wire.lengthMm) || 0) / 1000;
    return { grams: r2(m.gPerM * lenM), known: true, assumed: !!m.assumed, source: m.source };
  }

  /* Demet parçasının kaplaması: önce state.segments içinde aynı iki ucu
   * birleştiren parça kaydına, yoksa gruptaki kabloların ORTAK kılıf tipine
   * bakılır (hepsi aynı değilse kaplama yok sayılır). */
  function segmentCover(state, a, b, wires) {
    const segs = arr(state, 'segments');
    for (let i = 0; i < segs.length; i++) {
      const s = segs[i];
      if (!s || !s.fromRef || !s.toRef) continue;
      const ks = keyOf(s.fromRef), kt = keyOf(s.toRef);
      if ((ks === a && kt === b) || (ks === b && kt === a)) {
        return { type: s.sleeveType && s.sleeveType !== 'none' ? s.sleeveType : null, from: 'parça' };
      }
    }
    const types = (wires || []).map((w) => w.sleeveType || 'none');
    if (types.length && types.every((t) => t === types[0]) && types[0] !== 'none') {
      return { type: types[0], from: 'kablo' };
    }
    return { type: null, from: '' };
  }

  /* Demet parçaları: aynı iki varlık arasındaki kablolar tek parça sayılır. */
  function segmentSummary(state, opts) {
    if (!state || typeof state !== 'object') return [];
    const groups = {};
    (Array.isArray(state.wires) ? state.wires : []).forEach((w) => {
      if (!w || !w.endA || !w.endB || !w.endA.refId || !w.endB.refId) return;
      const ka = keyOf(w.endA), kb = keyOf(w.endB);
      if (ka === kb) return;
      const id = ka < kb ? ka + '|' + kb : kb + '|' + ka;
      if (!groups[id]) groups[id] = { id, a: ka < kb ? ka : kb, b: ka < kb ? kb : ka, wires: [], lengthMm: 0 };
      groups[id].wires.push(w);
      groups[id].lengthMm = Math.max(groups[id].lengthMm, Number(w.lengthMm) || 0);
    });

    return Object.values(groups).map((g) => {
      const cover = segmentCover(state, g.a, g.b, g.wires);
      const info = bundleODReport(state, g.wires, Object.assign({}, opts || {}, { cover: cover.type }));
      const od = info.odMm;
      const lenM = (g.lengthMm || 0) / 1000;

      let gPerM = 0, unknownMass = 0, assumedMass = 0;
      g.wires.forEach((w) => {
        const m = wireMassPerM(state, w);
        if (!m.known) { unknownMass++; return; }
        if (m.assumed) assumedMass++;
        gPerM += m.gPerM;
      });

      /* Kaplama kütlesi demet ÇEKİRDEK çapına göre hesaplanır. */
      let coverGPerM = 0;
      if (cover.type && window.HWireSpec && HWireSpec.sleeveMassPerMeter) {
        try {
          const cg = HWireSpec.sleeveMassPerMeter(cover.type, info.coreMm);
          if (cg != null) coverGPerM = cg;
        } catch (e) { /* yoksay */ }
      }

      const refA = HSchema.findEntity(state, g.a.split(':')[0], g.a.slice(g.a.indexOf(':') + 1));
      const refB = HSchema.findEntity(state, g.b.split(':')[0], g.b.slice(g.b.indexOf(':') + 1));
      return {
        id: g.id,
        from: refA ? refA.refDes : '?',
        to: refB ? refB.refDes : '?',
        count: g.wires.length,
        lengthMm: g.lengthMm,
        odMm: od,
        coreOdMm: info.coreMm,
        odMethod: info.method,
        packing: info.packing,
        coverType: cover.type,
        coverSource: cover.from,
        coverGrowthMm: info.coverMm,
        assumedOdCount: info.assumedCount,
        unknownOdCount: info.unknownCount,
        unknownMassCount: unknownMass,
        assumedMassCount: assumedMass,
        sleeveSize: sleeveSizeFor(od),
        massPerMeter: r2(gPerM + coverGPerM),
        wireMassPerMeter: r2(gPerM),
        coverMassPerMeter: r2(coverGPerM),
        massGrams: r2((gPerM + coverGPerM) * lenM)
      };
    }).sort((a, b) => b.count - a.count);
  }

  /* Aksesuarların kütlesi: her aksesuar ayrı bir kalemdir. */
  const ACC_TR = {
    boot: 'boot', backshell: 'backshell', dustCover: 'toz kapağı', sealingPlug: 'sızdırmazlık tıpası'
  };

  function accessoryItems(conn) {
    const acc = (conn && conn.accessories) || {};
    const out = [];
    Object.keys(ACC_TR).forEach((k) => {
      const a = acc[k];
      if (!a || typeof a !== 'object') return;
      /* Tanımsız aksesuar kalem sayılmaz: type 'none'/boş ve present false ise yok. */
      const present = a.present === true || (a.type && a.type !== 'none') ||
        (Number(a.qty) > 0) || !!a.partNumber;
      if (!present) return;
      const qty = Number(a.qty) > 0 ? Number(a.qty) : 1;
      out.push({ key: k, tr: ACC_TR[k], qty: qty, massG: massGOf(a), partNumber: a.partNumber || '' });
    });
    return out;
  }

  /* Proje geneli kütle dökümü — DÜRÜST RAPOR.
   *
   *   BUCKETS içindeki her alan gram cinsinden BİLİNEN kütle toplamıdır.
   *   total       = bilinen kütlelerin toplamı (bilinmeyenler SIFIR sayılmaz,
   *                 sadece toplamın dışında kalır)
   *   unknown     : kullanıcıya gösterilecek Türkçe satırlar
   *   unknownItems: { kind, label, count } yapısal döküm
   *   unknownCount: kütlesi bilinmeyen KALEM adedi
   *   assumedWireCount : kablo tipi çözülemediği için varsayılan tiple
   *                      hesaplanan kablo adedi (bilinen sayılır ama ayrı gösterilir)
   */
  function projectMass(state, opts) {
    const out = {
      total: 0,
      unknown: [], unknownItems: [], unknownCount: 0,
      wireCount: 0, knownWireCount: 0, assumedWireCount: 0, unknownWireCount: 0,
      itemCount: 0, knownItemCount: 0
    };
    BUCKETS.forEach((b) => { out[b] = 0; });
    if (!state || typeof state !== 'object') return out;

    const addUnknown = (kind, label, count) => {
      const n = count || 1;
      out.unknownItems.push({ kind: kind, label: label, count: n });
      out.unknown.push(label + (n > 1 ? ' (' + n + ' adet)' : ''));
      out.unknownCount += n;
    };

    /* --- Kablolar --- */
    const unknownWireLabels = {};
    arr(state, 'wires').forEach((w) => {
      if (!w) return;
      out.wireCount++;
      out.itemCount++;
      const m = wireMass(state, w);
      if (m.known) {
        out.wires += m.grams;
        out.knownWireCount++;
        out.knownItemCount++;
        if (m.assumed) out.assumedWireCount++;
      } else {
        out.unknownWireCount++;
        const lbl = 'Kablo kütlesi bilinmiyor: ' + (w.partNumber || ('AWG' + (HSchema.wireAwg(state, w) || '?')));
        unknownWireLabels[lbl] = (unknownWireLabels[lbl] || 0) + 1;
      }
    });
    Object.keys(unknownWireLabels).forEach((k) => addUnknown('wire', k, unknownWireLabels[k]));

    /* --- Kılıf / koruma ---
     * Kablo düzeyindeki kılıf o kablonun KENDİ çapına, demet parçası
     * düzeyindeki kılıf parçanın çekirdek çapına göre hesaplanır. İkisi ayrı
     * kalemdir; aynı kılıf iki kez sayılmaz çünkü parça kılıfı yalnızca
     * state.segments kaydından ya da kabloların ortak kılıfından gelir. */
    if (window.HWireSpec && HWireSpec.sleeveMassPerMeter) {
      arr(state, 'wires').forEach((w) => {
        if (!w || !w.sleeveType || w.sleeveType === 'none') return;
        try {
          const g = HWireSpec.sleeveMassPerMeter(w.sleeveType, wireOd(state, w).od);
          if (g != null) out.sleeving += g * ((Number(w.lengthMm) || 0) / 1000);
        } catch (e) { /* yoksay */ }
      });
      /* Demet parçasının kendi kılıfı — yalnızca state.segments kaydından
       * gelenler; 'kablo' kaynaklı kaplama yukarıda zaten sayıldı. */
      segmentSummary(state, opts).forEach((s) => {
        if (s.coverSource !== 'parça' || !s.coverMassPerMeter) return;
        out.sleeving += s.coverMassPerMeter * ((s.lengthMm || 0) / 1000);
      });
    }

    /* --- Konektör gövdeleri --- */
    const unknownConn = {};
    arr(state, 'connectors').forEach((c) => {
      if (!c) return;
      out.itemCount++;
      const g = massGOf(c);
      if (g != null) { out.connectors += g; out.knownItemCount++; }
      else {
        const lbl = 'Konektör gövde kütlesi tanımlı değil: ' + (c.partNumber || c.refDes || '?');
        unknownConn[lbl] = (unknownConn[lbl] || 0) + 1;
      }
    });
    Object.keys(unknownConn).forEach((k) => addUnknown('connector', k, unknownConn[k]));

    /* --- Kontaklar (yalnızca kablo bağlı pinlerde gerçek kontak vardır) --- */
    let contactUnknown = 0;
    arr(state, 'connectors').forEach((c) => {
      if (!c) return;
      let pins = [];
      try { pins = HSchema.signalPins(c) || []; } catch (e) { pins = []; }
      pins.forEach((p) => {
        if (!p) return;
        let loaded = false;
        try { loaded = HSchema.wiresAtPin(state, 'connector', c.id, p.id).length > 0; } catch (e) { loaded = false; }
        if (!loaded) return;
        out.itemCount++;
        const g = massGOf(p);
        if (g != null) { out.contacts += g; out.knownItemCount++; }
        else contactUnknown++;
      });
    });
    if (contactUnknown) addUnknown('contact', 'Kontak kütlesi tanımlı değil', contactUnknown);

    /* --- Aksesuarlar --- */
    let accUnknown = 0;
    arr(state, 'connectors').forEach((c) => {
      accessoryItems(c).forEach((a) => {
        out.itemCount += a.qty;
        if (a.massG != null) { out.accessories += a.massG * a.qty; out.knownItemCount += a.qty; }
        else accUnknown += a.qty;
      });
    });
    if (accUnknown) addUnknown('accessory', 'Aksesuar kütlesi tanımlı değil', accUnknown);

    /* --- Terminal / demet noktası / hat üstü eleman --- */
    [['terminals', 'terminals', 'Terminal kütlesi tanımlı değil'],
      ['nodes', 'nodes', 'Demet noktası kütlesi tanımlı değil'],
      ['components', 'components', 'Hat üstü eleman kütlesi tanımlı değil']
    ].forEach(([bucket, key, label]) => {
      let miss = 0;
      arr(state, key).forEach((o) => {
        if (!o) return;
        out.itemCount++;
        const g = massGOf(o);
        if (g != null) { out[bucket] += g; out.knownItemCount++; }
        else miss++;
      });
      if (miss) addUnknown(key, label, miss);
    });

    BUCKETS.forEach((b) => { out[b] = r2(out[b]) || 0; });
    out.total = r2(BUCKETS.reduce((a, b) => a + out[b], 0)) || 0;
    return out;
  }

  function formatGrams(g) {
    if (g == null) return '—';
    return g >= 1000 ? (Math.round(g / 10) / 100) + ' kg' : (Math.round(g * 10) / 10) + ' g';
  }

  /* "Bilinen kütle 184.3 g · 34 kalem bilinmiyor" — DÜRÜST tek satır özet:
   * bilinmeyen kalem sayısı kütlenin yanında, hep birlikte gösterilir. */
  function summaryText(m) {
    if (!m) return '—';
    const parts = ['Bilinen kütle ' + formatGrams(m.total)];
    if (m.unknownCount) parts.push(m.unknownCount + ' kalem bilinmiyor');
    if (m.assumedWireCount) parts.push(m.assumedWireCount + ' kablo varsayılan tiple hesaplandı');
    return parts.join('  ·  ');
  }

  /* Arayüzün tek çağrıda kullanabileceği birleşik rapor. */
  function report(state, opts) {
    const mass = projectMass(state, opts);
    const segments = segmentSummary(state, opts);
    return {
      mass: mass,
      segments: segments,
      buckets: BUCKETS.map((b) => ({ id: b, tr: BUCKET_TR[b], grams: mass[b] })),
      maxOdMm: segments.reduce((a, s) => Math.max(a, s.odMm || 0), 0),
      summary: summaryText(mass),
      packing: packingOf(opts),
      note: 'Bilinmeyen kütleler toplama SIFIR katkı vermez; ayrıca sayılır. ' +
        'Demet çapı doluluk faktörü (k=' + packingOf(opts) + ') şartname değeri değildir, ayarlanabilir.'
    };
  }

  window.HMass = {
    PACKING, DEFAULT_TYPE, BUCKETS, BUCKET_TR,
    bundleOD, bundleODFromDiameters, bundleODInfo, bundleODReport, sleeveSizeFor,
    coverGrowth, massGOf, accessoryItems,
    wireOd, wireMassPerM, wireMass, wireMassBreakdown,
    segmentSummary, projectMass, report, summaryText, formatGrams
  };
})();
