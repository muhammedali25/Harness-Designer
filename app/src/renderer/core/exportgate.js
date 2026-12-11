/* Harness Designer — Dışa Aktarma Kapıları (Export Gate)
 *
 * Saf mantık modülü: proje durumunu (state) yalnızca OKUR, asla değiştirmez.
 * Arayüzden bağımsızdır; bir çağrı, çıktının dışarı çıkmaya hazır olup
 * olmadığını söyleyen bir rapor döndürür.
 *
 * İKİ KAPI VARDIR ve ikisi de bu dosyadadır:
 *
 *   HExportGate.check(state)        PDF belgesi kapısı
 *   HExportGate.checkCirris(state)  Cirris test çıktısı (CSV) kapısı
 *
 * İkisi de AYNI sözleşmeyi döndürür: { ok, blockers, warnings, drc, drcErrors }
 * ve aynı bulgu biçimini kullanır: { code, kind, message, hint, focus }.
 * Ne İSTEDİKLERİ farklıdır, NASIL söyledikleri aynıdır — farkın gerekçesi
 * checkCirris'in kendi başlığında tek tek yazılıdır.
 *
 * Tek dosyada durmalarının sebebi ayrışmayı önlemektir: iki ayrı modül olsaydı
 * birine eklenen kural diğerine eklenmez, gruplama biçimleri kayar ve "hata
 * durumunda kapalı kal" ilkesi birinde er geç unutulurdu.
 *
 *   HExportGate.META_REQUIRED         PDF için ZORUNLU antet alanları
 *   HExportGate.META_ADVISED          doldurulması önerilen alanlar (uyarı)
 *   HExportGate.PLACEHOLDERS          şablon değeri olarak bırakılamayacak alanlar
 *   HExportGate.CIRRIS_META_REQUIRED  Cirris çıktısı için zorunlu alanlar
 *   HExportGate.CIRRIS_ESCALATED      DRC'de uyarı, Cirris'te ENGEL olan kurallar
 *
 * NEDEN VAR
 *   Bu belge tezgâha iner. Kritik kural ihlali içeren ya da kimliği eksik bir
 *   çizimin PDF olarak elden ele dolaşması, ekrandaki hatadan çok daha pahalıdır:
 *   PDF'in üstünde "bu tasarımda 3 hata var" yazmaz — imzalanır ve imal edilir.
 *   Bu yüzden kapı, ekranda serbestçe çalışmayı engellemez; YALNIZCA belge
 *   üretimini durdurur. Tasarım yarım kalabilir, belge yarım kalamaz.
 *
 * ENGEL (blocker) / UYARI (warning) AYRIMI
 *   Engel : düzeltilmeden PDF üretilemez. Ölçüt — "bu haliyle basılırsa yanlış
 *           parça imal edilir" ya da "belgenin kimliği yoktur".
 *   Uyarı : listelenir, kullanıcı görüp devam edebilir. Ölçüt — belge eksiktir
 *           ama yanlış değildir; süreç ilerledikçe dolar.
 *
 * ONAY BLOĞU BİLEREK ENGEL DEĞİLDİR
 *   Grup Lideri / Konfigürasyon / Kalite / Proje Yöneticisi adları uyarıdır,
 *   engel değil. Sebebi süreçseldir: bu adlar GÖZDEN GEÇİRME sırasında dolar,
 *   gözden geçirme ise bu PDF'in kendisiyle yapılır. Engel yapılsaydı, imza
 *   alınacak belge hiç üretilemezdi. "Çizen" ise engeldir — belgeyi kimin
 *   ürettiği üretim anında bellidir ve sahipsiz çizim dolaşıma girmemelidir.
 *
 * HATA DURUMUNDA KAPALI KALIR (fail closed)
 *   Denetim modülü yüklenmemişse veya denetim çökerse kapı AÇILMAZ. Bilinmeyen
 *   bir durumda belgeyi salıvermek, kapıyı hiç koymamakla aynı şeydir.
 */
(function () {
  /* ================= Antet alan tanımları =================
   *
   * elId alanı antet kipindeki (modal) giriş kutusunun kimliğidir; arayüz
   * bulguya tıklandığında o kutuya odaklanır. app.js'teki META_FIELD_MAP ile
   * aynı kimlikleri kullanır — orada bir kimlik değişirse burası da değişmeli.
   */

  /* Boş bırakılamaz. Her birinin karşısındaki gerekçe, alanın antette nereye
   * bastığıdır: bastığı hücre boş kalırsa belge o bilgiyi taşımıyor demektir. */
  const META_REQUIRED = [
    { key: 'description', tr: 'Tanım', elId: 'metaDescription',
      why: 'Antetin "Tanım" hücresi boş kalır; belge neyin çizimi olduğunu söylemez.' },
    { key: 'partNumber', tr: 'Parça No', elId: 'metaPartNumber',
      why: 'Antetin "Parça No" hücresi boş kalır; çizim hiçbir parçaya bağlanamaz.' },
    { key: 'drawingNumber', tr: 'Doküman No', elId: 'metaDrawingNumber2',
      why: 'Antetin "Dok. No" hücresi boş kalır; belge kayıt altına alınamaz.' },
    { key: 'revision', tr: 'Revizyon No', elId: 'metaRevision2',
      why: 'Rev.No kutusu boş kalır; hangi sürümün imal edileceği belirsizdir.' },
    { key: 'date', tr: 'Tarih', elId: 'metaDate2',
      why: 'TARİH kutusu boş kalır; belgenin ne zaman yayımlandığı bilinmez.' },
    { key: 'classification', tr: 'Gizlilik Derecesi', elId: 'metaClassification',
      why: 'Gizlilik derecesi basılmaz; işaretsiz belge askerî dolaşıma giremez.' },
    { key: 'drawnBy', tr: 'Çizen', elId: 'metaDrawnBy',
      why: 'Antetin "Çizen" hücresi boş kalır; belge sahipsiz çıkar.' }
  ];

  /* Boş olabilir ama uyarılır — süreç ilerledikçe dolan alanlar. */
  const META_ADVISED = [
    { key: 'designerName', tr: 'Tasarım', elId: 'metaDesignerName',
      why: 'Tasarım sorumlusu antette boş görünür.' },
    { key: 'groupLeader', tr: 'Grup Lideri (Kontrol)', elId: 'metaGroupLeader',
      why: 'Kontrol imzası alınmamış belge yayımlanmış sayılmaz.' },
    { key: 'configuration', tr: 'Konfigürasyon (Kontrol)', elId: 'metaConfiguration',
      why: 'Konfigürasyon kontrolü antette boş görünür.' },
    { key: 'quality', tr: 'Kalite (Kontrol)', elId: 'metaQuality',
      why: 'Kalite kontrolü antette boş görünür.' },
    { key: 'projectManager', tr: 'Proje Yöneticisi (Onay)', elId: 'metaProjectManager',
      why: 'Onay imzası alınmamış belge imalata verilemez.' },
    { key: 'cageCode', tr: 'CAGE Kodu', elId: 'metaCageCode',
      why: 'CAGE KODU kutusu boş basılır.' },
    { key: 'ehsimPartNumber', tr: 'EHSİM Parça No', elId: 'metaEhsimPartNumber',
      why: 'EHSİM P/N hücresi boş basılır; iç stok takibi bu numaraya bağlıdır.' },
    { key: 'platform', tr: 'Platform', elId: 'metaPlatform',
      why: 'Demetin hangi platforma ait olduğu belgede yazmaz.' },
    { key: 'lengthTolerance', tr: 'Uzunluk Toleransı', elId: 'metaLengthTolerance',
      why: 'Ölçü toleransı belirtilmez; imalat kendi toleransını varsayar.' }
  ];

  /* ================= Yer tutucu değerler =================
   *
   * Şemanın açılış varsayılanları. Boş alandan DAHA tehlikelidirler: boş hücre
   * "doldurulmamış" diye okunur, 999-99-9999-99 ise gerçek bir numara gibi
   * okunur ve öyle imal edilir. Bu yüzden engeldirler, uyarı değil.
   *
   * Bu, şemanın kendi duruşuyla da tutarlıdır: ehsimPartNumber varsayılanı
   * "gerçek numara bilinmediği için yer tutucu uydurulmaz" diye boş bırakılmıştı.
   * Kapı aynı ölçütü partNumber / drawingNumber için de uygular.
   */
  const PLACEHOLDERS = [
    { key: 'partNumber', tr: 'Parça No', elId: 'metaPartNumber', value: '999-99-9999-99' },
    { key: 'drawingNumber', tr: 'Doküman No', elId: 'metaDrawingNumber2', value: '999-99-9999-99WW' }
  ];

  /* projectName engel DEĞİLDİR: antede basmaz, yalnızca dosya adına ve PDF
   * başlığına gider — yanlış parça imal ettirmez. */
  const PLACEHOLDER_ADVISED = [
    { key: 'projectName', tr: 'Proje Adı', elId: 'metaProjectName', value: 'Yeni Harness Projesi' }
  ];

  /* ================= Yardımcılar ================= */

  function txt(v) { return String(v == null ? '' : v).trim(); }

  function isEmpty(state, key) {
    return txt(state && state.meta ? state.meta[key] : '') === '';
  }

  function item(code, kind, message, hint, focus) {
    return { code: code, kind: kind, message: message, hint: hint || '', focus: focus || null };
  }

  function reportCoverage(res, blockers, kind) {
    for (const rule of Array.isArray(res?.checks) ? res.checks : []) {
      if (!rule.required || (rule.status !== 'failed' && rule.status !== 'unevaluated' && !rule.unevaluated)) continue;
      const label = window.HDrc?.ruleLabel?.(rule.ruleId, 'tr') || rule.ruleId;
      blockers.push(item('drc-coverage:' + rule.ruleId, kind,
        label + ' · ' + (rule.status === 'failed' ? 'Denetim çalıştırılamadı.' : 'Zorunlu değerlendirmede veri eksik.'),
        rule.reason || 'Kural Denetimi sayfasından ilgili kural için eksik veriyi girin.', drcFocus()));
    }
  }

  function drcOutputOpts(opts, profile) {
    return { lang: opts?.lang, bundled: opts?.bundled, profile };
  }

  /* Antet kipini açıp ilgili kutuya odaklanma hedefi. */
  function antetFocus(elId) { return { type: 'antet', elId: elId }; }

  /* Kural Denetimi sekmesine gitme hedefi. */
  function drcFocus() { return { type: 'tab', tab: 'drc' }; }

  /* Kural BAŞINA tek satır üretir, bulgu başına değil: 400 kabloluk bir
   * projede aynı hata yüzlerce kez çıkabilir ve kip okunamaz hale gelir.
   * Tam liste raporun drcErrors alanında durur, sekmede tek tek görülür.
   *
   * İKİ KAPI DA BUNU KULLANIR (PDF ve Cirris). Ayrı ayrı yazılsalardı biri
   * gruplanır diğeri gruplanmaz olurdu; aynı projede aynı hata iki kapıda
   * farklı sayıda satır üretirse kullanıcı hangisine bakacağını bilemez. */
  /* `noun` bulguların NE olduğunu söyler. Varsayılan 'kritik bulgu'dur, ama
   * bu işlev artık uyarı ve bilgi seviyesindeki bulguları da grupluyor —
   * onlara "kritik" demek, kullanıcıya bulgunun seviyesi hakkında YANLIŞ bilgi
   * verir ve engelle uyarının ayrımını bulanıklaştırır. */
  function groupByRule(findings, codePrefix, kind, sink, noun) {
    const label = noun || 'kritik bulgu';
    const byRule = {};
    const order = [];
    findings.forEach((f) => {
      if (!byRule[f.ruleId]) { byRule[f.ruleId] = []; order.push(f.ruleId); }
      byRule[f.ruleId].push(f);
    });
    order.forEach((ruleId) => {
      const list = byRule[ruleId];
      const rule = window.HDrc && window.HDrc.ruleById ? window.HDrc.ruleById(ruleId) : null;
      const uniq = [];
      list.forEach((f) => { if (f.refDes && uniq.indexOf(f.refDes) < 0) uniq.push(f.refDes); });
      const where = uniq.length
        ? uniq.slice(0, 6).join(', ') + (uniq.length > 6 ? ' (+' + (uniq.length - 6) + ')' : '')
        : '';
      sink.push(item(codePrefix + ruleId, kind,
        ((rule && rule.tr) || ruleId) + ' — ' + list.length + ' ' + label +
        (where ? ' · ' + where : ''),
        (rule && rule.hint) || list[0].hint || 'Bulguları Kural Denetimi sekmesinden tek tek görün.',
        drcFocus()));
    });
  }

  /* ================= Denetim ================= */

  /* opts:
   *   drcOpts : HDrc.check'e olduğu gibi aktarılır (ör. { bundled: true })
   *
   * Döner:
   *   ok        : engel yoksa true (uyarı varken de true olabilir)
   *   blockers  : PDF'i durduran bulgular
   *   warnings  : gösterilen ama durdurmayan bulgular
   *   drc       : { error, warning, info, total } — denetim çalışmadıysa null
   *   drcErrors : kritik DRC bulgularının tam listesi
   */
  function check(state, opts) {
    opts = opts || {};
    const blockers = [];
    const warnings = [];

    /* --- 0. Proje okunabilir mi? --- */
    if (!state || !state.meta) {
      blockers.push(item('project-invalid', 'project',
        'Proje verisi okunamadı.',
        'Dosya bozuk olabilir; projeyi yeniden açın.'));
      return { ok: false, blockers: blockers, warnings: warnings, drc: null, drcErrors: [] };
    }

    /* Boş projenin PDF'i, antedi dolu olsa bile boş bir yapraktır. */
    const entityCount = (state.connectors || []).length + (state.terminals || []).length +
      (state.nodes || []).length + (state.components || []).length;
    const wireCount = (state.wires || []).length;
    if (entityCount === 0 && wireCount === 0) {
      blockers.push(item('project-empty', 'project',
        'Proje boş — hiç konektör, terminal veya kablo yok.',
        'En az bir konektör ekleyip kablolayın; boş çizimin belge değeri yoktur.'));
    }

    /* --- 1. Kritik tasarım hataları (DRC) --- */
    let drc = null;
    let drcErrors = [];
    if (!window.HDrc || typeof window.HDrc.check !== 'function') {
      /* Kapı bilinmeyen durumda AÇILMAZ — başlıktaki "fail closed". */
      blockers.push(item('drc-unavailable', 'drc',
        'Kural denetimi modülü yüklenmedi; tasarım doğrulanamıyor.',
        'Denetim çalıştırılamadan PDF üretilmez. Uygulamayı yeniden başlatın.'));
    } else {
      let res = null;
      try {
        res = window.HDrc.check(state, drcOutputOpts(opts.drcOpts, 'production'));
        if (!res || !Array.isArray(res.findings)) {
          blockers.push(item('drc-invalid-result', 'drc',
            'Üretim denetiminden okunabilir sonuç alınamadı.',
            'Kural Denetimi sayfasını açıp denetimi yeniden çalıştırın.', drcFocus()));
          res = null;
        }
      } catch (e) {
        blockers.push(item('drc-crashed', 'drc',
          'Kural denetimi çalıştırılamadı: ' + ((e && e.message) || e),
          'Denetim sonuç vermeden PDF üretilmez. Kural Denetimi sekmesini açıp hatayı görün.',
          drcFocus()));
      }
      if (res) {
        drc = res.summary;
        drcErrors = res.findings.filter((f) => f.severity === 'error');

        groupByRule(drcErrors, 'drc-error:', 'drc', blockers);
        reportCoverage(res, blockers, 'drc');

        // Boy, üretim belgesindeki ölçü ve miktarlar için zorunludur.
        // Genel DRC uyarı seviyesi çizim sırasında değişmez.
        const missingLengths = (state.wires || []).filter((wire) =>
          HSchema.effectiveWireLength(state, wire) === null);
        if (missingLengths.length) {
          const labels = missingLengths.map((wire) => HSchema.computeWireLabel(state, wire));
          blockers.push(item('physical-length:length-missing', 'drc',
            'Fiziksel boyu belirlenemeyen kablolar: ' + labels.join(', '),
            'Kablo güzergâhını kontrol edin ve eksik ölçüleri girin.', drcFocus()));
        }

        if (res.summary.warning > 0) {
          warnings.push(item('drc-warning', 'drc',
            'Kural denetiminde ' + res.summary.warning + ' uyarı var.',
            'Uyarılar PDF üretimini durdurmaz, ancak yayımlamadan önce gözden geçirilmelidir.',
            drcFocus()));
        }
      }
    }

    /* --- 2. Antet: zorunlu alanlar --- */
    META_REQUIRED.forEach((f) => {
      if (isEmpty(state, f.key)) {
        blockers.push(item('meta-empty:' + f.key, 'meta',
          'Antette "' + f.tr + '" alanı boş.', f.why, antetFocus(f.elId)));
      }
    });

    /* --- 3. Antet: yer tutucu değerler --- */
    PLACEHOLDERS.forEach((f) => {
      if (txt(state.meta[f.key]) === f.value) {
        blockers.push(item('meta-placeholder:' + f.key, 'meta',
          'Antetteki "' + f.tr + '" hâlâ yer tutucu değerinde (' + f.value + ').',
          'Yer tutucu numara belgede gerçek numara gibi okunur. Gerçek değeri girin.',
          antetFocus(f.elId)));
      }
    });

    /* --- 4. Antet: önerilen alanlar (uyarı) --- */
    META_ADVISED.forEach((f) => {
      if (isEmpty(state, f.key)) {
        warnings.push(item('meta-advised:' + f.key, 'meta',
          'Antette "' + f.tr + '" alanı boş.', f.why, antetFocus(f.elId)));
      }
    });

    PLACEHOLDER_ADVISED.forEach((f) => {
      if (txt(state.meta[f.key]) === f.value) {
        warnings.push(item('meta-placeholder-advised:' + f.key, 'meta',
          '"' + f.tr + '" hâlâ varsayılan değerinde (' + f.value + ').',
          'Dosya adı ve PDF başlığı bu addan üretilir.',
          antetFocus(f.elId)));
      }
    });

    /* --- 5. Antetteki revizyon, revizyon geçmişinde var mı? --- */
    const revs = state.revisionHistory || [];
    const curRev = txt(state.meta.revision);
    if (curRev && revs.length && !revs.some((r) => txt(r.no) === curRev)) {
      warnings.push(item('rev-not-in-history', 'meta',
        'Antetteki revizyon "' + curRev + '" revizyon geçmişinde yok.',
        'Revizyon geçmişine bu revizyon için bir satır ekleyin; izlenebilirlik ona dayanır.',
        antetFocus('metaRevision2')));
    }

    return {
      ok: blockers.length === 0,
      blockers: blockers,
      warnings: warnings,
      drc: drc,
      drcErrors: drcErrors
    };
  }

  /* ================= Cirris tezgâh taslağı kapısı =================
   *
   * Çıktı çizime ve revizyona bağlı bir çalışma kâğıdıdır. Kritik topoloji
   * hataları ile izlenebilirlik eksikleri dışa aktarımı durdurur. Hesap,
   * nokta haritası ve bileşen tanımı eksikleri taslakta gerekçeleriyle taşınır.
   * Fiziksel cihaz ve fikstür doğrulaması ayrı bir kabul adımıdır. */

  const CIRRIS_META_REQUIRED = [
    { key: 'drawingNumber', tr: 'Doküman No', elId: 'metaDrawingNumber2',
      why: 'Tezgâh taslağını çizimle eşleştirmek için doküman numarasını yazın.' },
    { key: 'revision', tr: 'Revizyon No', elId: 'metaRevision2',
      why: 'Tezgâh taslağını doğru çizim revizyonuyla eşleştirmek için revizyonu yazın.' }
  ];

  /* DRC'de uyarı, Cirris kapısında ENGEL olan kurallar. Gerekçe yukarıda. */
  const CIRRIS_ESCALATED = ['net-single-access-point'];

  function addCirrisDraftIssues(issues, section, warnings) {
    const groups = new Map();
    for (const finding of issues) {
      if (!finding || (finding.severity !== 'warning' && finding.severity !== 'error')) continue;
      const id = finding.id || finding.code || 'issue';
      if (!groups.has(id)) groups.set(id, []);
      groups.get(id).push(finding);
    }
    groups.forEach((group, id) => {
      const first = group[0];
      const scope = { adapter: 'Adaptör haritası', component: 'Bileşen tanımı', coverage: 'Ölçüm kapsamı' };
      const label = first.tr || scope[section];
      warnings.push(item('cirris-' + section + ':' + id, 'testability',
        label + ' · ' + group.length + ' bulgu',
        (first.message || '') + (group.length > 1 ? ' Ayrıntıların tamamı Cirris sayfasında ve taslaktadır.' : '')));
    });
  }

  function assessCirrisDraft(state, analysis, blockers, warnings) {
    if (!analysis || !Array.isArray(analysis.nets) || !analysis.params ||
        !analysis.adapters || !Array.isArray(analysis.adapters.rows) || !Array.isArray(analysis.adapters.issues) ||
        !analysis.components || !Array.isArray(analysis.components.rows) || !Array.isArray(analysis.components.issues) ||
        ((state.wires || []).length > 0 && analysis.nets.length === 0)) {
      blockers.push(item('cirris-analysis-unavailable', 'project',
        'Cirris hesap sonucu okunamadı.',
        'Projeyi ve bağlantıları kontrol edip Cirris sayfasını yeniden açın.'));
      return null;
    }

    const pins = analysis.adapters.rows;
    const draft = {
      format: 'worksheet',
      deviceValidated: false,
      netCount: analysis.nets.length,
      limitCount: analysis.nets.filter(n => n && Number.isFinite(n.limitOhm)).length,
      pointCount: pins.length,
      suggestedPointCount: pins.filter(row => row && (row.source === 'auto' || row.adapterAuto)).length,
      mappedPointCount: pins.filter(row => row && row.mappingStatus === 'entered').length,
      adapterCapacityKnown: Number.isFinite(analysis.adapters.capacity) && analysis.adapters.capacity > 0,
      blockingComponentCount: analysis.components.rows.filter(row => row && (row.blocking || row.executionBlocking)).length
    };

    warnings.push(item('cirris-hardware-unvalidated', 'testability',
      'Cihaz modeli, yazılım sürümü ve fikstür doğrulanmadı. Fiziksel test yapılmadı.',
      'Tezgâha aktarmadan önce cihaz modelini, yazılım sürümünü, fikstürü ve pin eşlemesini sorumlu mühendisle doğrulayın.'));

    if (!draft.netCount) {
      warnings.push(item('cirris-networks-empty', 'testability',
        'Taslakta ölçülecek elektriksel ağ bulunmuyor.',
        'Kablo uçlarını tanımlayın. Taslak varsa adaptör ve bileşen listesini içerir.'));
    } else if (draft.limitCount < draft.netCount) {
      const hint = analysis.params.contactMilliOhm == null
        ? 'Kontak direnci payını doğrulayarak girin ve ağ satırlarındaki diğer eksiklere bakın.'
        : 'Ağ tablosundaki erişim, güzergâh ve paralel yol açıklamalarını inceleyin.';
      warnings.push(item('cirris-limits-incomplete', 'testability',
        draft.limitCount + '/' + draft.netCount + ' ağ için tasarım tahmini hesaplandı.', hint));
    }
    if (draft.suggestedPointCount) {
      warnings.push(item('cirris-adapter-points-suggested', 'testability',
        draft.suggestedPointCount + ' satırda yerel numara önerisi bulunuyor.',
        'Gerçek cihaz noktalarını fiziksel fikstür haritasından ayrı olarak girin.'));
    }
    if (draft.pointCount && !draft.adapterCapacityKnown) {
      warnings.push(item('cirris-adapter-capacity-missing', 'testability',
        'Adaptör kapasite denetimi yapılmadı.',
        'Kullanılacak adaptörün nokta kapasitesini Tezgâh Donanımı bölümünde girin.'));
    }
    if (draft.mappedPointCount < draft.pointCount) {
      warnings.push(item('cirris-physical-points-incomplete', 'testability',
        draft.mappedPointCount + '/' + draft.pointCount + ' konektör pini için fiziksel cihaz noktası girildi.',
        'Çakışmaları ve fiziksel fikstür eşlemelerini Cirris sayfasında inceleyin.'));
    }
    addCirrisDraftIssues(analysis.adapters.issues, 'adapter', warnings);
    addCirrisDraftIssues(analysis.components.issues, 'component', warnings);
    addCirrisDraftIssues((analysis.coverageIssues || []).filter(issue => issue.code !== 'fixture-endpoint-unmapped'), 'coverage', warnings);
    return draft;
  }

  /* opts:
   *   drcOpts      : HDrc.check'e olduğu gibi aktarılır
   *   analysis     : dışa aktarılacak HCirris.analyze sonucu. Arayüz bir kez
   *                  hesaplar. Açıkça gönderilen okunamaz sonuç engeldir.
   *   tempApplied  : analiz göndermeyen çağıranlar için sıcaklık bilgisi.
   *
   * Döner: check() ile AYNI sözleşme — { ok, blockers, warnings, drc, drcErrors }.
   * Bulgular aynı biçimdedir; tek fark, test edilebilirlik bulgularının
   * `kind: 'testability'` taşımasıdır (kip onları ayrı ve önce gösterir).
   */
  function checkCirris(state, opts) {
    opts = opts || {};
    const blockers = [];
    const warnings = [];

    /* --- 0. Proje okunabilir mi? --- */
    if (!state || !state.meta) {
      blockers.push(item('project-invalid', 'project',
        'Proje verisi okunamadı.',
        'Dosya bozuk olabilir; projeyi yeniden açın.'));
      return { ok: false, blockers: blockers, warnings: warnings, drc: null, drcErrors: [], draft: null };
    }

    /* --- 1. Kritik tasarım hataları + test edilebilirlik (DRC) ---
     * Sıra ÖNEMLİDİR: test edilebilirlik bulguları listenin BAŞINA konur,
     * çünkü bu kapının konusu doğrudan odur. */
    let drc = null;
    let drcErrors = [];
    if (!window.HDrc || typeof window.HDrc.check !== 'function') {
      blockers.push(item('drc-unavailable', 'drc',
        'Kural denetimi modülü yüklenmedi; tasarım doğrulanamıyor.',
        'Denetim çalıştırılamadan test çıktısı üretilmez. Uygulamayı yeniden başlatın.'));
    } else {
      let res = null;
      try {
        res = window.HDrc.check(state, drcOutputOpts(opts.drcOpts, 'test'));
        if (!res || !Array.isArray(res.findings)) {
          blockers.push(item('drc-invalid-result', 'drc',
            'Kural denetiminden okunabilir bir sonuç alınamadı.',
            'Kural Denetimi sayfasını açıp denetimi yeniden çalıştırın.', drcFocus()));
          res = null;
        }
      } catch (e) {
        blockers.push(item('drc-crashed', 'drc',
          'Kural denetimi çalıştırılamadı: ' + ((e && e.message) || e),
          'Denetim sonuç vermeden test çıktısı üretilmez. Kural Denetimi sekmesini açıp hatayı görün.',
          drcFocus()));
      }
      if (res) {
        drc = res.summary;
        const findings = res.findings || [];
        drcErrors = findings.filter((f) => f.severity === 'error');
        reportCoverage(res, blockers, 'testability');

        const isTest = (f) => {
          const rule = window.HDrc.ruleById ? window.HDrc.ruleById(f.ruleId) : null;
          return !!(rule && rule.category === 'testability');
        };

        /* (a) Test edilebilirlik HATALARI — en başa. */
        groupByRule(drcErrors.filter(isTest), 'drc-error:', 'testability', blockers);

        /* (b) DRC'de uyarı olan ama Cirris'te ölçümü imkânsız kılan kurallar.
         * Ayrı bir kod öneki (`cirris-untestable:`) taşırlar ki rapora bakan
         * biri bunun DRC'nin kendi seviyesi DEĞİL, bu kapının yükseltmesi
         * olduğunu görebilsin. */
        const escalated = findings.filter((f) =>
          f.severity !== 'error' && CIRRIS_ESCALATED.indexOf(f.ruleId) >= 0);
        groupByRule(escalated, 'cirris-untestable:', 'testability', blockers,
          'ölçülemeyen ağ');

        /* (c) Kalan kritik hatalar — test edilebilirlik dışındakiler. */
        groupByRule(drcErrors.filter((f) => !isTest(f)), 'drc-error:', 'drc', blockers);

        /* (d) Uyarılar. Yükseltilenler engele geçtiği için burada sayılmaz;
         * aynı bulgu hem engel hem uyarı olarak görünürse kip kendi kendisiyle
         * çelişir. */
        const restWarn = findings.filter((f) =>
          f.severity === 'warning' && CIRRIS_ESCALATED.indexOf(f.ruleId) < 0);
        if (restWarn.length) {
          warnings.push(item('drc-warning', 'drc',
            'Kural denetiminde ' + restWarn.length + ' uyarı var.',
            'Uyarılar test çıktısını durdurmaz, ancak cihaza girmeden önce gözden geçirilmelidir.',
            drcFocus()));
        }

        /* (e) Bilgi seviyesindeki test edilebilirlik bulguları (ör.
         * net-behind-component): ölçüm YAPILABİLİR ama okunan değer saf
         * iletken direnci değildir. Durdurmaz, söylenir. */
        const infoTest = findings.filter((f) => f.severity === 'info' && isTest(f));
        groupByRule(infoTest, 'testability-info:', 'testability', warnings, 'bulgu');
      }
    }

    /* --- 2. Boş proje --- */
    const entityCount = (state.connectors || []).length + (state.terminals || []).length +
      (state.nodes || []).length + (state.components || []).length;
    if (entityCount === 0 && (state.wires || []).length === 0) {
      blockers.push(item('project-empty', 'project',
        'Proje boş — hiç konektör, terminal veya kablo yok.',
        'Bir tezgâh taslağı oluşturmak için projeye bağlantı veya parça ekleyin.'));
    }

    /* --- 3. İzlenebilirlik: doküman no + revizyon --- */
    CIRRIS_META_REQUIRED.forEach((f) => {
      if (isEmpty(state, f.key)) {
        blockers.push(item('meta-empty:' + f.key, 'meta',
          'Antette "' + f.tr + '" alanı boş.', f.why, antetFocus(f.elId)));
      }
    });

    /* Yer tutucu, boştan tehlikelidir: 999-99-9999-99WW gerçek bir numara gibi
     * okunur ve test programı yanlış çizime iliştirilir. PDF kapısıyla AYNI
     * liste kullanılır — ama yalnız Cirris'in istediği alanlar için. */
    PLACEHOLDERS.forEach((f) => {
      if (CIRRIS_META_REQUIRED.some((c) => c.key === f.key) &&
        txt(state.meta[f.key]) === f.value) {
        blockers.push(item('meta-placeholder:' + f.key, 'meta',
          'Antetteki "' + f.tr + '" hâlâ yer tutucu değerinde (' + f.value + ').',
          'Yer tutucu numara dosya adına da geçer ve gerçek numara gibi okunur. ' +
          'Gerçek değeri girin.',
          antetFocus(f.elId)));
      }
    });

    /* --- 4. Sıcaklık düzeltmesi (uyarı) ---
     * Arayüzden gelir; core burada HCirris'e bağlanmaz (kapı, hesap modülünü
     * çağırmadan da çalışabilmelidir). Bilinmiyorsa hiç söylenmez — bilinmeyen
     * bir şey hakkında uyarı üretmek gürültüdür. */
    const supplied = Object.prototype.hasOwnProperty.call(opts, 'analysis');
    const draft = supplied ? assessCirrisDraft(state, opts.analysis, blockers, warnings) : null;
    const tempApplied = draft ? opts.analysis.tempApplied : opts.tempApplied;
    if (tempApplied === false) {
      warnings.push(item('cirris-temp-uncorrected', 'meta',
        'Sıcaklık düzeltmesi uygulanmadı; direnç tablosu 20 °C içindir.',
        'Ölçümü belirgin farklı bir sıcaklıkta yapıyorsanız Cirris sayfasındaki ' +
        '"Ölçüm sıcaklığı" alanını doldurun.'));
    }

    return {
      ok: blockers.length === 0,
      blockers: blockers,
      warnings: warnings,
      drc: drc,
      drcErrors: drcErrors,
      draft: draft
    };
  }

  window.HExportGate = {
    META_REQUIRED, META_ADVISED, PLACEHOLDERS, PLACEHOLDER_ADVISED,
    CIRRIS_META_REQUIRED, CIRRIS_ESCALATED,
    check, checkCirris
  };
})();
