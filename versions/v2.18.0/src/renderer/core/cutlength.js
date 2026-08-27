/* Harness Designer - Kesim uzunluğu hesabı
 *
 * Saf hesap modülüdür: proje durumunu yalnızca OKUR, DOM'a dokunmaz.
 * Çıktısı malzeme listesi sayfasındaki "Kesim Listesi" bölümüdür (ui/bom.js).
 *
 *   HCutLength.DEFAULTS               varsayılan paylar
 *   HCutLength.PARAM_DEFS             arayüzün alan üreteceği parametre tanımları
 *   HCutLength.END_KINDS              uç türleri ve payın NEREDEN geldiği
 *   HCutLength.normalizeParams(p)     eksik / bozuk parametreleri düzeltir
 *   HCutLength.endKindOf(state, end)  ucun türünü çözer
 *   HCutLength.endAllowance(...)      tek ucun payı
 *   HCutLength.forWire(state, w, p)   tek telin kesim satırı
 *   HCutLength.analyze(state, p)      { params, rows:[…], summary:{…} }
 *
 *
 * ================= 1) NEDEN AYRI BİR BOY =================
 *
 * Tezgâhta kesilen tel, uçtan uca mesafe DEĞİLDİR. Kesilen boy:
 *
 *     kesim boyu = güzergâh boyu
 *                + uç A payı
 *                + uç B payı
 *                + servis kıvrımı
 *
 * Güzergâh boyu, telin geçtiği demet yolunun boyudur — elle girilmiş
 * (`lengthMode: 'manual'`) ya da demet parçalarından türetilmiş
 * (`lengthMode: 'segment'`) değer; ikisini de `HSchema.effectiveWireLength`
 * verir.
 *
 * ÖLÇÜ SÖZLEŞMESİ (çift sayma buradan doğar, bu yüzden açıkça yazılıdır):
 * güzergâh boyu, telin uç VARLIKLARI arasındaki DEMET GÖVDESİNİN boyudur;
 * referans nokta konektörün ARKA yüzü / demete giriş noktasıdır. Konektörün
 * arkasından kontak kavitesine kadarki mesafe güzergâha DAHİL DEĞİLDİR; o
 * mesafe uç payı olarak ayrıca eklenir. Montaj çizimi de (render/assembly.js)
 * konektörü demete arkasındaki kısa bir sapla bağlar — aynı sözleşme.
 *
 *
 * ================= 2) UÇ PAYLARI VE KAYNAKLARI =================
 *
 * Pay UCUN TÜRÜNE göre değişir. Her türün payının nereden geldiği aşağıda
 * tek tek yazılıdır; hiçbiri "standart değer" diye sunulmaz.
 *
 * (a) KONEKTÖR KONTAĞI → pay = breakoutMm + stripLengthMm
 *     KAYNAK: konektörün KENDİ KAYDI (kullanıcının girdiği proje verisi;
 *     denetçide "Dal Mesafesi" ve "Soyma Boyu" alanları).
 *       · breakoutMm — dallanma noktasından konektörün arkasına kadarki
 *         mesafe. Yukarıdaki sözleşme gereği güzergâha dahil değildir, bu
 *         yüzden çift sayılmaz.
 *       · stripLengthMm — kontak namlusunda tüketilen soyulmuş uç. Soyulan
 *         kısım güzergâhı kat etmez; tel bu kadar UZUN kesilmelidir ki
 *         kıvırma sonrası güzergâh boyu korunsun.
 *     NOT: bu iki alanın program varsayılanları (30 mm / 6 mm) bu modülden
 *     ÖNCE, konektör fabrikasında vardı; burada üretilmiş sayılar değildir.
 *     Gerçek değer kullanılan backshell ve kontak veri sayfasından
 *     doğrulanmalıdır.
 *
 * (b) HALKA / ÇATAL / YÜKSÜK / FASTON UÇ → pay = terminal.stripLengthMm,
 *     yoksa `terminalMm` parametresi.
 *     KAYNAK YOK — VARSAYILANI BOŞTUR (null). Bir pabucun namlusunda tüketilen
 *     boy o pabucun ölçüsüdür; tek bir "genel" sayı yoktur. Boşken bu uçlu
 *     tellerin KESİM BOYU HESAPLANMAZ ve satırda gerekçesi yazılır.
 *     Topraklama (ground stud) ve ekran bağı (shield tie) noktaları da bu
 *     türe girer: oralarda tel bir pabuç / bant ile sonlandırılır.
 *
 * (c) EK NOKTASI (splice / junction) → pay = `spliceMm` parametresi.
 *     KAYNAK YOK — VARSAYILANI BOŞTUR (null). Bindirme boyu kullanılan ek
 *     manşonuna ve yöntemine (kıvırma / ultrasonik / lehimli manşon) göre
 *     değişir; manşonun veri sayfasından girilmelidir.
 *
 * (d) HAT ÜSTÜ ELEMAN BACAĞI → pay = `componentMm` parametresi.
 *     KAYNAK YOK — VARSAYILANI BOŞTUR (null). Elemanın bacak boyu ve
 *     birleştirme yöntemi veri sayfasından gelir.
 *
 * (e) SERBEST UÇ (açık uç) ve DALLANMA NOKTASI → pay = `freeEndMm`,
 *     VARSAYILAN 0. GEREKÇE: serbest uçta tel tüketen bir sonlandırma
 *     donanımı yoktur, tel güzergâhın bittiği yerde biter; dallanma noktası
 *     ise bir sonlandırma değil GEÇİŞ noktasıdır (iletken oradan devam eder).
 *     0 burada uydurulmuş bir sayı değil, "pay yok" demektir. Tezgâhta kesme
 *     payı isteyen atölyeler alanı doldurabilir.
 *
 *
 * ================= 3) SERVİS KIVRIMI (SERVICE LOOP) =================
 *
 * `serviceLoopMm` — VARSAYILANI YOKTUR (null).
 * KAYNAK YOK. Servis kıvrımı için sayı veren bir standart bilinmiyor:
 * IPC/WHMA-A-620 işçilik kabul kriterlerini tanımlar, servis payı ölçüsü
 * vermez. Değer müşteri şartnamesi ya da atölye uygulamasıyla belirlenir
 * (ör. bir onarım için konektörün yeniden sonlandırılmasına yetecek pay).
 * Bu yüzden BOŞ bırakılmıştır ve boşken:
 *     · kesim boyuna hiçbir şey eklenmez,
 *     · her satırda ve CSV başlığında "uygulanmadı" yazar.
 * Sessizce 0 varsaymak ile uydurma bir sayı koymak arasındaki fark budur:
 * hesap yapılır ama neyin eksik olduğu gizlenmez.
 *
 * Kıvrım tel BAŞINA bir kez eklenir (telin üzerinde tek bir servis kıvrımı
 * bırakıldığı kabulüyle); uç başına iki kez sayılmaz.
 *
 *
 * ================= 4) NE ZAMAN SAYI ÜRETİLMEZ =================
 *
 *   · Ucun payı bilinmiyorsa (yukarıdaki boş parametreler)  → cutMm = null
 *   · Güzergâh boyu girilmemişse (0 / negatif)              → cutMm = null
 *   · Uç varlığı bulunamıyorsa (bozuk / eksik veri)         → cutMm = null
 * Her durumda satır YİNE BASILIR ve `missing` alanında eksiğin ne olduğu
 * Türkçe yazar; satırın kaybolması eksikliği görünmez yapardı.
 */
(function () {
  /* Varsayılanlar. null = BİLİNMİYOR (0 ile karıştırılmamalıdır). */
  const DEFAULTS = {
    serviceLoopMm: null,
    terminalMm: null,
    spliceMm: null,
    componentMm: null,
    freeEndMm: 0
  };

  /* Arayüz alanlarını bu tanımdan üretir; gerekçeler kullanıcıya da gösterilir. */
  const PARAM_DEFS = [
    {
      key: 'serviceLoopMm', tr: 'Servis kıvrımı', unit: 'mm / tel',
      min: 0, max: 2000, step: 5, allowEmpty: true,
      placeholder: 'boş — uygulanmaz',
      hint: 'Onarım / yeniden sonlandırma payı. Sayı veren bir standart yoktur ' +
        '(IPC/WHMA-A-620 işçilik kriteri verir, ölçü vermez); değer müşteri şartnamesinden ' +
        'ya da atölye uygulamasından gelir. Boşken kesim boyuna hiçbir şey eklenmez ve ' +
        'satırlarda "uygulanmadı" yazar. Tel başına BİR kez eklenir.'
    },
    {
      key: 'terminalMm', tr: 'Halka / çatal / yüksük uç payı', unit: 'mm',
      min: 0, max: 500, step: 1, allowEmpty: true,
      placeholder: 'boş — bu uçlu tellerde kesim boyu hesaplanmaz',
      hint: 'Pabucun namlusunda tüketilen boy. Varsayılanı YOKTUR ve uydurulmaz: ' +
        'kullandığınız terminalin veri sayfasındaki namlu boyundan girin. Terminalin ' +
        'kendi "Soyma Boyu" alanı doluysa ONA öncelik verilir. Topraklama ve ekran bağı ' +
        'noktaları da bu payı kullanır.'
    },
    {
      key: 'spliceMm', tr: 'Ek noktası (splice) payı', unit: 'mm',
      min: 0, max: 500, step: 1, allowEmpty: true,
      placeholder: 'boş — bu uçlu tellerde kesim boyu hesaplanmaz',
      hint: 'Ek manşonundaki bindirme boyu. Manşona ve yönteme göre değişir; ' +
        'manşonun veri sayfasından girin.'
    },
    {
      key: 'componentMm', tr: 'Hat üstü eleman bacağı payı', unit: 'mm',
      min: 0, max: 500, step: 1, allowEmpty: true,
      placeholder: 'boş — bu uçlu tellerde kesim boyu hesaplanmaz',
      hint: 'Diyot / direnç / sigorta bacağına bağlanan telin payı. Elemanın veri ' +
        'sayfasındaki bacak boyu ve birleştirme yöntemine göre girin.'
    },
    {
      key: 'freeEndMm', tr: 'Serbest uç payı', unit: 'mm',
      min: 0, max: 500, step: 1, allowEmpty: false,
      hint: 'Varsayılan 0. Serbest uçta tel tüketen sonlandırma donanımı yoktur; ' +
        'dallanma noktası da sonlandırma değil geçiş noktasıdır. 0 burada "pay yok" ' +
        'demektir. Tezgâhta kesme payı isteyen atölyeler doldurabilir.'
    }
  ];

  /* Uç türleri. `paramKey` null ise pay varlığın KENDİ kaydından gelir. */
  const END_KINDS = [
    {
      id: 'connector', tr: 'Konektör kontağı', paramKey: null,
      source: 'Konektör kaydı: Dal Mesafesi (breakoutMm) + Soyma Boyu (stripLengthMm)'
    },
    {
      id: 'terminal', tr: 'Halka / çatal / yüksük uç', paramKey: 'terminalMm',
      source: 'Terminalin kendi Soyma Boyu; boşsa proje parametresi (varsayılanı yok)'
    },
    {
      id: 'splice', tr: 'Ek noktası (splice)', paramKey: 'spliceMm',
      source: 'Proje parametresi — ek manşonunun veri sayfasından (varsayılanı yok)'
    },
    {
      id: 'component', tr: 'Hat üstü eleman bacağı', paramKey: 'componentMm',
      source: 'Proje parametresi — elemanın veri sayfasından (varsayılanı yok)'
    },
    {
      id: 'free', tr: 'Serbest uç / dallanma noktası', paramKey: 'freeEndMm',
      source: 'Pay yok (0): sonlandırma donanımı yoktur, dallanma noktası geçiş noktasıdır'
    },
    {
      id: 'unknown', tr: 'Çözümlenemeyen uç', paramKey: null,
      source: 'Uç varlığı projede bulunamadı'
    }
  ];

  function endKindDef(id) {
    return END_KINDS.find((k) => k.id === id) || END_KINDS[END_KINDS.length - 1];
  }

  /* ================= Küçük yardımcılar ================= */

  function num(v) {
    if (v === null || v === undefined || v === '') return null;
    const n = Number(v);
    return isFinite(n) ? n : null;
  }

  function clamp(v, lo, hi) {
    if (lo != null && v < lo) return lo;
    if (hi != null && v > hi) return hi;
    return v;
  }

  function rnd1(v) {
    return (v == null || !isFinite(v)) ? null : Math.round(v * 10) / 10;
  }

  /* Eksik / bozuk parametreler düzeltilir; boşluğa izin verilen alanlar null
     kalabilir (null = "bilinmiyor", 0 ile karıştırılmaz). */
  function normalizeParams(p) {
    const src = (p && typeof p === 'object') ? p : {};
    const out = {};
    PARAM_DEFS.forEach((d) => {
      const v = num(src[d.key]);
      if (v === null) { out[d.key] = d.allowEmpty ? null : DEFAULTS[d.key]; return; }
      out[d.key] = clamp(v, d.min, d.max);
    });
    return out;
  }

  /* Projeye gömülü parametreler (state.cutParams). Eski projelerde alan hiç
     bulunmaz — savunmacı okunur ve varsayılana düşülür. */
  function paramsOf(state) {
    return normalizeParams(state && state.cutParams);
  }

  function findEntity(state, end) {
    if (!state || !end || !end.kind || !end.refId) return null;
    if (!window.HSchema || !HSchema.findEntity) return null;
    try { return HSchema.findEntity(state, end.kind, end.refId); } catch (e) { return null; }
  }

  /* ================= Uç türü ve payı ================= */

  /* Ucun türünü çözer. Bozuk / eksik veride 'unknown' döner, ÇÖKMEZ. */
  function endKindOf(state, end) {
    const e = findEntity(state, end);
    if (!e) return 'unknown';
    if (end.kind === 'connector') return 'connector';
    if (end.kind === 'component') return 'component';
    if (end.kind === 'terminal') return e.type === 'loose' ? 'free' : 'terminal';
    if (end.kind === 'node') {
      if (e.type === 'splice' || e.type === 'junction') return 'splice';
      if (e.type === 'ground' || e.type === 'shieldTie') return 'terminal';
      return 'free';   /* breakout: sonlandırma değil, geçiş noktası */
    }
    return 'unknown';
  }

  /* Tek ucun payı.
     Dönen: { kindId, kindTr, refDes, mm, parts:[{tr,mm}], source, missing } */
  function endAllowance(state, end, params) {
    const p = params || paramsOf(state);
    const kindId = endKindOf(state, end);
    const def = endKindDef(kindId);
    const e = findEntity(state, end);
    const refDes = e && e.refDes ? e.refDes : '—';
    const out = { kindId, kindTr: def.tr, refDes, mm: null, parts: [], source: def.source, missing: '' };

    if (kindId === 'unknown') {
      out.missing = 'Uç varlığı projede bulunamadı.';
      return out;
    }

    if (kindId === 'connector') {
      /* Eski projelerde alanlar eksik olabilir; savunmacı okunur. */
      const br = num(e.breakoutMm);
      const st = num(e.stripLengthMm);
      if (br === null && st === null) {
        out.missing = refDes + ' konektöründe dal mesafesi ve soyma boyu tanımsız.';
        return out;
      }
      const brv = br === null ? 0 : br;
      const stv = st === null ? 0 : st;
      out.parts.push({ tr: 'dal mesafesi', mm: brv });
      out.parts.push({ tr: 'soyma boyu', mm: stv });
      out.mm = brv + stv;
      if (br === null) out.missing = refDes + ' konektöründe dal mesafesi tanımsız, 0 sayıldı.';
      else if (st === null) out.missing = refDes + ' konektöründe soyma boyu tanımsız, 0 sayıldı.';
      return out;
    }

    if (kindId === 'terminal') {
      /* Terminalin KENDİ soyma boyu varsa proje parametresini ezer: parça
         bazlı veri her zaman genel paydan daha doğrudur. */
      const own = (end.kind === 'terminal') ? num(e.stripLengthMm) : null;
      if (own !== null) {
        out.parts.push({ tr: refDes + ' soyma boyu', mm: own });
        out.mm = own;
        out.source = 'Terminal kaydındaki Soyma Boyu';
        return out;
      }
      const v = p.terminalMm;
      if (v === null) {
        out.missing = 'Halka / çatal uç payı girilmemiş (' + refDes + ').';
        return out;
      }
      out.parts.push({ tr: 'uç payı', mm: v });
      out.mm = v;
      return out;
    }

    const key = def.paramKey;
    const v = key ? p[key] : null;
    if (v === null || v === undefined) {
      out.missing = def.tr + ' payı girilmemiş (' + refDes + ').';
      return out;
    }
    out.parts.push({ tr: 'uç payı', mm: v });
    out.mm = v;
    return out;
  }

  /* ================= Tel bazında kesim satırı ================= */

  /* Güzergâh boyu: parça kipinde türetilen toplam, elle kipte girilen değer.
     HSchema eski bir sürümse ham alana düşülür (çökme yok). */
  function routeLengthMm(state, wire) {
    if (window.HSchema && HSchema.effectiveWireLength) {
      const v = num(HSchema.effectiveWireLength(state, wire));
      if (v !== null) return v;
    }
    const raw = num(wire && wire.lengthMm);
    return raw === null ? 0 : raw;
  }

  function wireLabel(state, wire) {
    if (window.HSchema && HSchema.computeWireLabel) {
      try { return HSchema.computeWireLabel(state, wire); } catch (e) { /* yoksay */ }
    }
    return wire && wire.id ? wire.id : '—';
  }

  function forWire(state, wire, params) {
    const p = params || paramsOf(state);
    const missing = [];
    const routeMm = rnd1(routeLengthMm(state, wire));

    const a = endAllowance(state, wire && wire.endA, p);
    const b = endAllowance(state, wire && wire.endB, p);
    if (a.missing) missing.push('Uç A: ' + a.missing);
    if (b.missing) missing.push('Uç B: ' + b.missing);
    if (!(routeMm > 0)) missing.push('Güzergâh boyu girilmemiş.');

    const serviceApplied = p.serviceLoopMm !== null;
    const serviceMm = serviceApplied ? p.serviceLoopMm : null;

    const allowanceMm = (a.mm === null || b.mm === null) ? null : rnd1(a.mm + b.mm);
    let cutMm = null;
    if (allowanceMm !== null && routeMm > 0) {
      cutMm = rnd1(routeMm + allowanceMm + (serviceApplied ? serviceMm : 0));
    }

    const awg = (window.HSchema && HSchema.wireAwg) ? HSchema.wireAwg(state, wire) : (wire ? wire.awg : '');
    const color = (window.HSchema && HSchema.wireColor) ? HSchema.wireColor(state, wire) : (wire ? wire.color : null);
    const colorCode = (window.HColors && HColors.codeLabel) ? HColors.codeLabel(color) : '';
    const colorTr = (window.HColors && HColors.trLabel) ? HColors.trLabel(color) : '';

    const endInfo = (end) => {
      if (window.HSchema && HSchema.endpointInfo) {
        try { return HSchema.endpointInfo(state, end).label; } catch (e) { /* yoksay */ }
      }
      return '—';
    };

    return {
      wireId: wire ? wire.id : '',
      label: wireLabel(state, wire),
      endALabel: endInfo(wire && wire.endA),
      endBLabel: endInfo(wire && wire.endB),
      lengthMode: (wire && wire.lengthMode) || 'manual',
      routeMm: routeMm,
      ends: [a, b],
      allowanceMm: allowanceMm,
      serviceMm: serviceMm,
      serviceApplied: serviceApplied,
      cutMm: cutMm,
      awg: awg || '',
      colorCode: colorCode || '',
      colorTr: colorTr || '',
      markerText: (wire && wire.markerText) || '',
      missing: missing
    };
  }

  /* Projenin tamamı. Satır sırası bağlantı adına göredir (kesim listesi
     tezgâhta bu adla okunur). */
  function analyze(state, params) {
    const p = normalizeParams(params || (state && state.cutParams));
    const wires = (state && Array.isArray(state.wires)) ? state.wires : [];
    const rows = wires.map((w) => forWire(state, w, p));
    rows.sort((x, y) => String(x.label).localeCompare(String(y.label), 'tr'));

    let computed = 0, totalCutMm = 0, totalRouteMm = 0;
    rows.forEach((r) => {
      totalRouteMm += Number(r.routeMm) || 0;
      if (r.cutMm !== null) { computed++; totalCutMm += r.cutMm; }
    });

    return {
      params: p,
      rows: rows,
      summary: {
        wireCount: rows.length,
        computed: computed,
        missing: rows.length - computed,
        totalRouteMm: rnd1(totalRouteMm),
        /* Bir tek satır bile hesaplanamıyorsa toplam EKSİKTİR; yine de
           hesaplananların toplamı verilir, `missing` sayısıyla birlikte
           okunmalıdır. */
        totalCutMm: computed ? rnd1(totalCutMm) : null,
        serviceApplied: p.serviceLoopMm !== null
      }
    };
  }

  window.HCutLength = {
    DEFAULTS, PARAM_DEFS, END_KINDS,
    normalizeParams, paramsOf, endKindDef, endKindOf, endAllowance,
    routeLengthMm, forWire, analyze
  };
})();
