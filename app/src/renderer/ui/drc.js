/* Harness Designer - Tasarım Kural Denetimi (DRC) sayfası
 *
 * core/drc.js'in ürettiği bulguları kategori kategori gösterir. Her bulgu,
 * kaynağı olan varlığa tıklanarak düzeltilebilir: seçim blok şemaya taşınır.
 *
 * Ayrıca "proje tek parça olmalı" kuralı için sayfanın en üstünde belirgin bir
 * uyarı afişi çizer. Afişin METNİ DOM'dan bağımsız üretilir ve dışarıya açılır:
 *
 *   HDrcUi.splitSummary(state) ->
 *     {
 *       split:      true/false,   proje kopuk demetlere ayrılmış mı
 *       groupCount: sayı,         kaç ayrı demet var (kopuk değilse 0/1)
 *       groups:     [ { size, refDesList, entities, main, label } ],
 *       title:      'Proje N ayrı kablaja bölünmüş',
 *       text:       tek satır özet (bildirim şeridi / PDF öncesi uyarı için),
 *       detail:     [ satır, satır… ] grup dökümü,
 *       advice:     ne yapılmalı (tek cümle)
 *     }
 *
 * Bu uyarı ENGELLEYİCİ DEĞİLDİR: yalnızca görünür ve açıklayıcıdır. İki ucunda
 * kendi konektörleri olan hazır bir kablaj takımı eklendiğinde proje geçici
 * olarak iki parçalı olur ve uyarı bilerek görünür.
 *
 * ============ ÇEVİRİ (v2.14.0) — İŞ BÖLÜMÜ ============
 * Bu panelde İKİ AYRI metin kaynağı var ve karıştırılmaz:
 *
 *   BULGU METİNLERİ (mesaj, ipucu, kural adı, kategori adı) core/drc.js'e
 *   aittir. Buradan ÇEVİRİ İSTENİR, çeviri YAPILMAZ:
 *       HDrc.check(state, { lang })   ·   HDrc.ruleLabel(id, lang)
 *   Aynı cümlenin ikinci bir kopyası bu dosyada tutulsaydı kural değiştiği gün
 *   ekrandaki metin sessizce bayatlardı.
 *
 *   PANELİN KENDİ metinleri (başlık, süzgeç düğmeleri, özet kartları, afiş,
 *   boş-durum notu) aşağıdaki sözlükten gelir.
 *
 * splitSummary()'nin metinleri de ARAYÜZ metnidir: ekranda ve bildirim
 * şeridinde okunur, belgeye basılmaz. Bu yüzden t() yolundan (arayüz dili)
 * üretilir, d() yolundan değil.
 */
(function () {
  let container, getState, onChange, onEdit;
  let filter = 'all';   // all | error | warning | info
  let coverageOpen = false;
  let groupByLocation = false;
  const lastRun = new WeakMap();
  const lastInstallation = new WeakMap();

  /* ================= Çeviri sözlüğü =================
   * Sözlük bu dosyada durur (core/i18n.js bölüm 4). Yerel yedeğin gerekçesi
   * ui/notes.js başındaki notta; bu dosya tests/split-test.js'te core/i18n.js
   * OLMADAN yükleniyor ve splitSummary orada metin üretmek zorunda. */
  const TEXT = {
    tr: {
      'ui.drc.title': 'Tasarım Kural Denetimi',
      'ui.drc.ampacity.title': 'Ampacity Ön Kontrolü',
      'ui.drc.ampacity.legend': 'Montaj koşulu',
      'ui.drc.ampacity.auto': 'Otomatik',
      'ui.drc.ampacity.freeAir': 'Free air',
      'ui.drc.ampacity.bundled': 'Demet veya kapalı kanal',
      'ui.drc.ampacity.mixed': 'Karma güzergâh',
      'ui.drc.ampacity.help.auto': 'Kayıtlı demetlerdeki ve çok damarlı kablolardaki iletkenlere demet sınırı uygulanır. Diğer iletkenlerde montaj koşulu açık kalır. Free air sınırını aşan akımlar yine gösterilir.',
      'ui.drc.ampacity.help.freeAir': 'Demet veya kanal dışında, havaya açık tek iletken için verilen sınır kullanılır. Bu seçenek projedeki bütün tellere uygulanır.',
      'ui.drc.ampacity.help.bundled': 'Tablonun daha düşük demet içi sınırı projedeki tüm iletkenlere uygulanır. Kapalı kanal için de aynı tablo değeri kullanılır.',
      'ui.drc.ampacity.coverage.bundled': 'Demet sınırıyla',
      'ui.drc.ampacity.coverage.freeAir': 'Free air sınırıyla',
      'ui.drc.ampacity.coverage.mixed': 'Belgelenen karma güzergâh',
      'ui.drc.ampacity.coverage.unknown': 'Değerlendirme eksik',
      'ui.drc.ampacity.reference': 'Referans tablo bakır iletken, deniz seviyesi ve yaklaşık 200 °C yalıtım sınıfını esas alır. Sıcaklık, irtifa ve ısıl düzeltmeler ayrıca değerlendirilir.',
      'ui.drc.ampacity.missing': 'Eksik değerlendirme nedenleri',
      'ui.drc.ampacity.current': 'Geçerli bir akım değeri girilmemiş',
      'ui.drc.ampacity.gauge': 'AWG değeri eksik veya tabloda yok',
      'ui.drc.ampacity.installation': 'Montaj koşulu belirlenemedi',
      'ui.drc.sub': '{checked} kuralda veri değerlendirildi · {findings} bulgu',
      'ui.drc.failed': 'Kural denetimi çalıştırılamadı: {err}',
      'ui.drc.filter.all': 'Tümü',
      'ui.drc.sev.error': 'Hata',
      'ui.drc.sev.warning': 'Uyarı',
      'ui.drc.sev.info': 'Bilgi',
      'ui.drc.clean': 'Tanımlı kuralların hiçbiri ihlal edilmedi.',
      'ui.drc.emptyLevel': 'Bu seviyede bulgu yok.',
      'ui.drc.count': '{n} bulgu',
      'ui.drc.show': 'Şemada göster',
      'ui.drc.profile.title': 'Denetim profili',
      'ui.drc.profile.design': 'Tasarım',
      'ui.drc.profile.production': 'Üretim',
      'ui.drc.profile.test': 'Test Planı',
      'ui.drc.scope.title': 'Montaj kapsamı',
      'ui.drc.scope.unspecified': 'Belirtilmedi',
      'ui.drc.scope.single': 'Tek demet',
      'ui.drc.scope.multiple': 'Birden fazla demet',
      'ui.drc.ground.title': 'Şasi bağlantısı gereksinimi',
      'ui.drc.ground.single': 'Tek nokta',
      'ui.drc.ground.multiple': 'Birden fazla noktaya izin var',
      'ui.drc.tolerance': 'Ortak güzergâh boy farkı sınırı (mm)',
      'ui.drc.coverage': 'Kural kapsamı ve sonuçları',
      'ui.drc.coverage.passed': 'Geçti',
      'ui.drc.coverage.findings': 'Bulgu var',
      'ui.drc.coverage.unevaluated': 'Veri eksik',
      'ui.drc.coverage.notApplicable': 'Uygulanmaz',
      'ui.drc.coverage.failed': 'Denetim hatası',
      'ui.drc.coverage.count': '{done} değerlendirildi · {missing} eksik',
      'ui.drc.coverage.required': 'Bu profil için gerekli',
      'ui.drc.coverage.incomplete': 'Bu profilin gerekli denetimlerinde eksik veri veya işlem hatası var.',
      'ui.drc.evidence.value': 'Gözlenen değer',
      'ui.drc.evidence.limit': 'Kabul sınırı',
      'ui.drc.evidence.source': 'Kaynak',
      'ui.drc.review.title': 'İnceleme kaydı ekle',
      'ui.drc.review.current': 'Revizyon için incelendi',
      'ui.drc.review.stale': 'Tasarım değişti · yeniden incelenecek',
      'ui.drc.review.reason': 'Gerekçe',
      'ui.drc.review.reviewer': 'İnceleyen',
      'ui.drc.review.save': 'Kaydı oluştur',
      'ui.drc.review.remove': 'İnceleme kaydını kaldır',
      'ui.drc.footer': 'Kural denetimi tasarımı bilinen hata kalıplarına karşı tarar; geçerli tasarım şartnamesinin ' +
        'yerine geçmez. Akım ve kontak değerleri referans tablolara dayanır, üretici verisiyle doğrulanmalıdır.',
      /* --- Tek parça afişi / splitSummary --- */
      'ui.drc.split.parts': '{n} parça',
      'ui.drc.split.rule': 'Kablajda fiziksel olarak ayrık gruplar var.',
      'ui.drc.split.main': 'Ana demet',
      'ui.drc.split.orphanShort': 'Kopuk {i}',
      'ui.drc.split.orphan': 'Kopuk grup {i}',
      'ui.drc.split.okTitle': 'Proje tek parça',
      'ui.drc.split.okOne': 'Tüm kablaj tek bir demet oluşturuyor.',
      'ui.drc.split.okNone': 'Kablolarla bağlanmış bir demet henüz yok.',
      'ui.drc.split.title': 'Proje {n} ayrı kablaja bölünmüş',
      'ui.drc.split.text': '{n} ayrı fiziksel grup var · {detail}.',
      'ui.drc.split.advice': 'Kural Denetimi’nde montaj kapsamını ve grup kimliklerini kontrol edin.'
    },
    en: {
      'ui.drc.title': 'Design Rule Check',
      'ui.drc.ampacity.title': 'Wire Current Screening',
      'ui.drc.ampacity.legend': 'Installation condition',
      'ui.drc.ampacity.auto': 'Automatic',
      'ui.drc.ampacity.freeAir': 'Free air',
      'ui.drc.ampacity.bundled': 'Bundle or enclosed raceway',
      'ui.drc.ampacity.mixed': 'Mixed route',
      'ui.drc.ampacity.help.auto': 'Wires in recorded bundles and multicore cables use the bundle limit. Other wires are marked as installation unknown. The check still flags current above the free-air limit.',
      'ui.drc.ampacity.help.freeAir': 'All wires in the project use the table limit for a single wire in free air. Choose this when every wire operates under those conditions.',
      'ui.drc.ampacity.help.bundled': 'All wires in the project use the lower bundle limit. Enclosed raceways use the same table value.',
      'ui.drc.ampacity.coverage.bundled': 'Using bundle limit',
      'ui.drc.ampacity.coverage.freeAir': 'Using free-air limit',
      'ui.drc.ampacity.coverage.mixed': 'Documented mixed routes',
      'ui.drc.ampacity.coverage.unknown': 'Incomplete checks',
      'ui.drc.ampacity.reference': 'The reference table assumes copper conductors, sea level and an insulation class of about 200 °C. Temperature, altitude and thermal derating require separate evaluation.',
      'ui.drc.ampacity.missing': 'Reasons for incomplete checks',
      'ui.drc.ampacity.current': 'Missing or invalid current value',
      'ui.drc.ampacity.gauge': 'AWG value missing or outside the table',
      'ui.drc.ampacity.installation': 'Installation condition could not be determined',
      'ui.drc.sub': 'Data evaluated by {checked} checks · {findings} findings',
      'ui.drc.failed': 'The rule check could not be run: {err}',
      'ui.drc.filter.all': 'All',
      'ui.drc.sev.error': 'Error',
      'ui.drc.sev.warning': 'Warning',
      'ui.drc.sev.info': 'Info',
      'ui.drc.clean': 'None of the defined rules were violated.',
      'ui.drc.emptyLevel': 'No findings at this level.',
      'ui.drc.count': '{n} findings',
      'ui.drc.show': 'Show on diagram',
      'ui.drc.profile.title': 'Check profile',
      'ui.drc.profile.design': 'Design',
      'ui.drc.profile.production': 'Production',
      'ui.drc.profile.test': 'Test Plan',
      'ui.drc.scope.title': 'Assembly scope',
      'ui.drc.scope.unspecified': 'Unspecified',
      'ui.drc.scope.single': 'Single harness',
      'ui.drc.scope.multiple': 'Multiple harnesses',
      'ui.drc.ground.title': 'Chassis bonding requirement',
      'ui.drc.ground.single': 'Single point',
      'ui.drc.ground.multiple': 'Multiple points allowed',
      'ui.drc.tolerance': 'Shared route length tolerance (mm)',
      'ui.drc.coverage': 'Check coverage and results',
      'ui.drc.coverage.passed': 'Passed',
      'ui.drc.coverage.findings': 'Finding',
      'ui.drc.coverage.unevaluated': 'Data missing',
      'ui.drc.coverage.notApplicable': 'Not applicable',
      'ui.drc.coverage.failed': 'Check failed to run',
      'ui.drc.coverage.count': '{done} evaluated · {missing} incomplete',
      'ui.drc.coverage.required': 'Required by this profile',
      'ui.drc.coverage.incomplete': 'Required checks in this profile have missing data or execution errors.',
      'ui.drc.evidence.value': 'Observed value',
      'ui.drc.evidence.limit': 'Acceptance limit',
      'ui.drc.evidence.source': 'Source',
      'ui.drc.review.title': 'Record review',
      'ui.drc.review.current': 'Reviewed for this revision',
      'ui.drc.review.stale': 'Design changed · review again',
      'ui.drc.review.reason': 'Reason',
      'ui.drc.review.reviewer': 'Reviewer',
      'ui.drc.review.save': 'Save review',
      'ui.drc.review.remove': 'Remove review',
      'ui.drc.footer': 'The rule check scans the design against known error patterns; it does not replace the applicable ' +
        'design specification. Current and contact ratings are based on reference tables and must be verified against ' +
        'manufacturer data.',
      'ui.drc.split.parts': '{n} pieces',
      'ui.drc.split.rule': 'The project contains physically separate groups.',
      'ui.drc.split.main': 'Main harness',
      'ui.drc.split.orphanShort': 'Detached {i}',
      'ui.drc.split.orphan': 'Detached group {i}',
      'ui.drc.split.okTitle': 'Project is a single piece',
      'ui.drc.split.okOne': 'All wiring forms a single harness.',
      'ui.drc.split.okNone': 'There is no wire-connected harness yet.',
      'ui.drc.split.title': 'The project is split into {n} separate harnesses',
      'ui.drc.split.text': '{n} separate physical groups · {detail}.',
      'ui.drc.split.advice': 'Check the assembly scope and group definitions in Design Rule Check.'
    }
  };

  let REGISTERED = false;
  function ensureRegistered() {
    if (REGISTERED || typeof window === 'undefined' || !window.HI18n) return;
    HI18n.register(TEXT);
    REGISTERED = true;
  }
  function localText(key, lang, vars) {
    const map = TEXT[lang] || TEXT.tr;
    const tpl = Object.prototype.hasOwnProperty.call(map, key) ? map[key]
      : (Object.prototype.hasOwnProperty.call(TEXT.tr, key) ? TEXT.tr[key] : key);
    if (!vars) return tpl;
    return String(tpl).replace(/\{([A-Za-z0-9_]+)\}/g, (m, n) =>
      (Object.prototype.hasOwnProperty.call(vars, n) ? String(vars[n] == null ? '' : vars[n]) : m));
  }
  function T(key, vars) {
    if (typeof window !== 'undefined' && window.HI18n) { ensureRegistered(); return HI18n.t(key, vars); }
    return localText(key, 'tr', vars);
  }
  /* Çekirdeğe (HDrc) hangi dilde metin isteneceğini söylemek için gerekir.
     HI18n yoksa 'tr': bu dosyanın tek başına yüklendiği testlerde bugünkü
     davranış birebir korunur. */
  function uiLang() {
    if (typeof window !== 'undefined' && window.HI18n && HI18n.getUiLang) return HI18n.getUiLang();
    return 'tr';
  }

  ensureRegistered();

  function h(tag, cls, text) {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }

  function commitEdit(label) {
    onEdit(label);
    render();
  }

  /* Seviye kimliği -> CSS sınıfı. Etiket metni artık burada DEĞİL, sözlükte:
     tablo eskiden 'tr' alanıyla tek dil taşıyordu. */
  const SEV_CLS = { error: 'sev-error', warning: 'sev-warning', info: 'sev-info' };
  function sevLabel(sev) { return T('ui.drc.sev.' + sev); }

  /* ================= "Proje tek parça olmalı" özeti =================
   * Saf mantık: DOM'a dokunmaz, yalnızca durumu okur. Test edilebilir ve
   * blok şema bildirim şeridi / PDF öncesi uyarı gibi yerlerden çağrılabilir. */
  function splitSummary(state) {
    let groups = [];
    try {
      groups = (window.HDrc && HDrc.harnessGroups) ? HDrc.harnessGroups(state) : [];
    } catch (e) {
      groups = [];
    }
    const out = {
      split: groups.length > 1,
      intentional: state?.electricalSettings?.harnessScope === 'multiple' && !!window.HDrc &&
        !HDrc.checkRule(state, 'harness-split').some((row) => row.severity === 'error' || row.severity === 'warning'),
      groupCount: groups.length,
      groups: groups,
      title: '',
      text: '',
      detail: [],
      advice: ''
    };
    if (!out.split) {
      out.title = T('ui.drc.split.okTitle');
      out.text = groups.length === 1 ? T('ui.drc.split.okOne') : T('ui.drc.split.okNone');
      return out;
    }

    out.title = T('ui.drc.split.title', { n: groups.length });
    /* g.label çekirdekten gelir ('2 varlık (J1, J2)') ve Ref Des taşır:
       ÇEVRİLMEZ, olduğu gibi eklenir. */
    out.detail = groups.map((g, i) => (
      (g.main ? T('ui.drc.split.main') : T('ui.drc.split.orphan', { i: i })) + ': ' + g.label
    ));
    out.text = T('ui.drc.split.text', { n: groups.length, detail: out.detail.join(' | ') });
    out.advice = T('ui.drc.split.advice');
    return out;
  }

  /* Afişi çizer; proje tek parçaysa hiçbir şey eklemez.
   * Yalnızca DRC panelinde hâlihazırda kullanılan sınıflar kullanılır. */
  function renderSplitBanner(parent, sum) {
    if (!sum || !sum.split) return;

    const box = h('div', 'drc-group sev-error');

    const head = h('div', 'drc-group-head');
    head.appendChild(h('span', 'drc-sev-tag sev-error', sevLabel('error')));
    head.appendChild(h('span', 'drc-rule-name', sum.title));
    head.appendChild(h('span', 'drc-count', T('ui.drc.split.parts', { n: sum.groupCount })));
    box.appendChild(head);

    const lead = h('div', 'drc-item');
    lead.appendChild(h('div', 'drc-msg', T('ui.drc.split.rule')));
    box.appendChild(lead);

    sum.groups.forEach((g, i) => {
      const row = h('div', 'drc-item');
      const msg = h('div', 'drc-msg');
      msg.appendChild(h('span', 'drc-ref',
        g.main ? T('ui.drc.split.main') : T('ui.drc.split.orphanShort', { i: i })));
      msg.appendChild(document.createTextNode(g.label));
      row.appendChild(msg);
      const target = g.entities && g.entities[0];
      if (target && target.kind && target.refId && window.HDiagram) {
        const go = h('button', 'mini-btn', T('ui.drc.show'));
        go.addEventListener('click', () => {
          HDiagram.setSelection({ type: target.kind, id: target.refId });
          if (window.HApp) HApp.switchTab('diagram');
        });
        row.appendChild(go);
      }
      box.appendChild(row);
    });

    const foot = h('div', 'drc-item');
    foot.appendChild(h('div', 'drc-hint', sum.advice));
    box.appendChild(foot);

    parent.appendChild(box);
  }

  function renderAmpacity(state, coverage) {
    if (!coverage) return;
    const box = h('section', 'drc-group drc-ampacity');
    const title = h('h3', 'drc-rule-name', T('ui.drc.ampacity.title'));
    title.id = 'ampacityTitle';
    box.setAttribute('aria-labelledby', title.id);
    const head = h('div', 'drc-group-head');
    head.append(title);

    const content = h('div', 'drc-ampacity-content');
    const field = h('fieldset', 'drc-ampacity-field');
    field.id = 'ampacityInstallation';
    field.append(h('legend', '', T('ui.drc.ampacity.legend')));
    const options = h('div', 'drc-ampacity-options');
    const help = h('p', 'drc-ampacity-help', T('ui.drc.ampacity.help.' + coverage.mode));
    help.id = 'ampacityModeHelp';
    HDrc.AMPACITY_INSTALLATIONS.forEach(mode => {
      const label = h('label', 'drc-ampacity-option');
      const choice = h('input');
      choice.type = 'radio';
      choice.id = 'ampacityInstallation-' + mode;
      choice.name = 'ampacityInstallation';
      choice.value = mode;
      choice.checked = mode === coverage.mode;
      choice.setAttribute('aria-describedby', help.id + ' ampacityCoverage');
      choice.addEventListener('change', () => {
        if (!choice.checked) return;
        (state.electricalSettings ||= {}).ampacityInstallation = mode;
        onChange('ampacity-installation');
        document.getElementById(choice.id)?.focus({ preventScroll: true });
      });
      label.append(choice, h('span', '', T('ui.drc.ampacity.' + mode)));
      options.append(label);
    });
    field.append(options, help);

    const changedMode = lastInstallation.has(state) && lastInstallation.get(state) !== coverage.mode;
    lastInstallation.set(state, coverage.mode);
    const summary = h('dl', 'drc-ampacity-coverage' + (changedMode ? ' engineering-reveal' : ''));
    summary.id = 'ampacityCoverage';
    [['bundled', coverage.bundled], ['freeAir', coverage.freeAir], ['mixed', coverage.mixed || 0], ['unknown', coverage.unevaluated.length]]
      .filter(([key, count]) => key !== 'mixed' || count > 0)
      .forEach(([key, count]) => {
        const metric = h('div', 'drc-ampacity-metric');
        if (key === 'unknown' && count) metric.classList.add('incomplete');
        metric.append(h('dt', '', T('ui.drc.ampacity.coverage.' + key)), h('dd', '', String(count)));
        summary.append(metric);
      });
    content.append(field, summary, h('p', 'drc-ampacity-reference', T('ui.drc.ampacity.reference')));

    if (coverage.unevaluated.length) {
      const details = h('details', 'drc-ampacity-details');
      details.append(h('summary', '', T('ui.drc.ampacity.missing')));
      const list = h('ul');
      coverage.unevaluated.forEach(row => {
        list.append(h('li', '', row.label + ' · ' + T('ui.drc.ampacity.' + row.reason)));
      });
      details.append(list);
      content.append(details);
    }
    if (coverage.rows?.length) {
      const en = uiLang() === 'en';
      const details = h('details', 'engineering-details');
      details.append(h('summary', '', en ? 'Current and installation by wire' : 'Tel bazında akım ve montaj koşulu'));
      if (coverage.rows.some(wire => wire.current > 0) && window.HApp) {
        const map = h('button', 'mini-btn', en ? 'Show design current on drawing' : 'Tasarım akımını çizimde göster');
        map.type = 'button';
        map.addEventListener('click', () => showDesignCurrents(coverage.rows, en));
        details.append(map);
      }
      if (coverage.mode === 'auto') {
        details.append(h('p', 'drc-hint', en
          ? 'Mixed routes require supported limits for every condition. Configure source-backed segment conditions in the evidence editor.'
          : 'Karma güzergâhta her montaj koşulu için geçerli sınır gerekir. Kaynaklı segment koşullarını denetim verilerinde düzenleyin.'));
        details.append(editEvidence(state, 'segmentConditions', '', en));
      }
      const sourceLabel = { group: en ? 'Bundle' : 'Demet', cable: en ? 'Cable body' : 'Kablo gövdesi',
        profile: en ? 'Project condition' : 'Proje koşulu', unresolved: en ? 'Unresolved' : 'Belirsiz' };
      const condition = value => value === 'unknown' ? sourceLabel.unresolved : T('ui.drc.ampacity.' + value);
      details.addEventListener('toggle', () => {
        if (!details.open || details.querySelector('.engineering-wire-list')) return;
        const rows = h('div', 'engineering-wire-list engineering-reveal');
        for (const wire of coverage.rows) {
          const row = h('details', 'engineering-wire');
          row.append(h('summary', '', wire.label + ' · ' + condition(wire.installation)));
          const metric = h('p', 'drc-hint', (en ? 'Design current' : 'Tasarım akımı') + ' ' +
            engineeringNumber(wire.current, en, 'A') + ' · ' +
            (wire.verified ? (en ? 'Source limit' : 'Belgelenen sınır') : (en ? 'Screening reference' : 'Ön denetim referansı')) +
            ' ' + engineeringNumber(wire.limit, en, 'A'));
          row.append(metric);
          if (wire.current !== null && wire.limit !== null && wire.limit > 0)
            row.append(valueBar(wire.current, wire.limit, en));
          const route = h('ol', 'engineering-installation');
          for (const segment of wire.segments) {
            const item = h('li', '', [segment.label || segment.from + ' ↔ ' + segment.to,
              condition(segment.condition), sourceLabel[segment.source] || segment.source,
              Number.isFinite(segment.documentedLimit) ? engineeringNumber(segment.documentedLimit, en, 'A') : ''].filter(Boolean).join(' · '));
            item.dataset.installation = segment.condition;
            route.append(item);
          }
          if (route.children.length) row.append(route);
          row.append(drawingButton(state, { kind: 'wire', refId: wire.wireId }));
          rows.append(row);
        }
        details.append(rows);
      }, { passive: true });
      content.append(details);
    }
    box.append(head, content);
    container.append(box);
  }

  function showDesignCurrents(rows, en) {
    const byId = new Map(rows.filter(row => row.current > 0).map(row => [String(row.wireId), row]));
    const peak = Math.max(0, ...Array.from(byId.values(), row => row.current));
    if (!peak) return;
    HApp.switchTab('diagram');
    const diagram = document.getElementById('canvasSvg');
    let painted = 0;
    for (const group of diagram?.querySelectorAll('g.wire-group[data-id]') || []) {
      const item = byId.get(group.dataset.id);
      const wire = group.querySelector('.wire-line[d]');
      if (!item || !wire) continue;
      const overlay = document.createElementNS(wire.namespaceURI, 'path');
      overlay.setAttribute('d', wire.getAttribute('d'));
      overlay.setAttribute('stroke-width', (1 + item.current / peak * 6).toFixed(2));
      overlay.setAttribute('vector-effect', 'non-scaling-stroke');
      overlay.setAttribute('class', 'engineering-current-overlay');
      const title = document.createElementNS(wire.namespaceURI, 'title');
      title.textContent = item.label + ' · ' + engineeringNumber(item.current, en, 'A');
      overlay.append(title);
      wire.after(overlay);
      painted++;
    }
    HApp.toast((en ? 'Design current' : 'Tasarım akımı') + ' · ' + painted + ' · ' +
      (en ? 'Peak' : 'En yüksek') + ' ' + engineeringNumber(peak, en, 'A'));
  }

  function setupControls(state, res) {
    const form = h('div', 'drc-setup');
    const settings = HDrcConfig.settings(state);
    const addSelect = (id, title, values, current, labelFor, parent = form) => {
      const label = h('label', 'drc-setup-field');
      const select = h('select');
      select.id = id;
      for (const value of values) {
        const item = h('option', '', labelFor(value));
        item.value = value;
        select.append(item);
      }
      select.value = current;
      select.addEventListener('change', () => {
        HDrcConfig.setSetting(state, id, select.value);
        commitEdit('drc-' + id);
        document.getElementById(id)?.focus({ preventScroll: true });
      });
      label.append(h('span', '', title), select);
      parent.append(label);
    };
    addSelect('drcProfile', T('ui.drc.profile.title'), HDrcConfig.PROFILES, res.profile || HDrcConfig.profile(state),
      (value) => T('ui.drc.profile.' + value));
    addSelect('harnessScope', T('ui.drc.scope.title'), HDrcConfig.SCOPES, settings.harnessScope || 'unspecified',
      (value) => T('ui.drc.scope.' + value));
    const advanced = h('details', 'drc-setup-advanced');
    advanced.append(h('summary', '', uiLang() === 'en' ? 'Project limits' : 'Proje sınırları'));
    const extra = h('div', 'drc-setup');
    addSelect('groundingPolicy', T('ui.drc.ground.title'), HDrcConfig.SCOPES, settings.groundingPolicy || 'unspecified',
      (value) => T(value === 'unspecified' ? 'ui.drc.scope.unspecified' : 'ui.drc.ground.' + value), extra);
    const tolerance = h('label', 'drc-setup-field');
    const input = h('input');
    input.type = 'number';
    input.min = '0';
    input.step = 'any';
    input.value = HDrcConfig.requirements(state).sharedRouteToleranceMm ?? '';
    input.addEventListener('change', () => {
      if (!input.validity.valid) return;
      HDrcConfig.setRequirement(state, 'sharedRouteToleranceMm', input.value === '' ? null : Number(input.value));
      commitEdit('drc-route-tolerance');
    });
    tolerance.append(h('span', '', T('ui.drc.tolerance')), input);
    extra.append(tolerance);
    const required = h('label', 'drc-setup-field');
    const check = h('input');
    check.type = 'checkbox';
    check.checked = HDrcConfig.requirements(state).requirePhysicalLengths === true;
    check.addEventListener('change', () => {
      HDrcConfig.setRequirement(state, 'requirePhysicalLengths', check.checked);
      commitEdit('drc-route-length-required');
    });
    required.append(check, h('span', '', uiLang() === 'en' ? 'Require physical lengths for production' : 'Üretimde fiziksel boy denetimi zorunlu'));
    extra.append(required);
    advanced.append(extra);
    form.append(advanced);
    return form;
  }

  function coveragePanel(checks, lang, changed) {
    const details = h('details', 'drc-group drc-coverage');
    details.open = coverageOpen;
    details.addEventListener('toggle', () => { coverageOpen = details.open; });
    const irrelevant = checks.filter((check) => check.status === 'notApplicable').length;
    details.append(h('summary', 'drc-group-head', T('ui.drc.coverage') +
      ' · ' + T('ui.drc.coverage.notApplicable') + ' ' + irrelevant));
    const list = h('ul', 'drc-coverage-list');
    for (const check of checks) {
      const row = h('li', 'drc-coverage-row');
      const title = HDrc.ruleLabel(check.ruleId, lang);
      row.append(h('strong', '', title), h('span', 'drc-check-status check-' + check.status, T('ui.drc.coverage.' + check.status)));
      row.append(h('small', '', T('ui.drc.coverage.count', { done: check.evaluated || 0, missing: check.unevaluated || 0 })));
      if (check.required) row.append(h('small', '', T('ui.drc.coverage.required')));
      if (check.reason) row.append(h('p', 'drc-hint', check.reason));
      if (changed.has(check.ruleId)) row.append(h('small', 'drc-hint', lang === 'en' ? 'Result updated' : 'Sonuç güncellendi'));
      list.append(row);
    }
    details.append(list);
    return details;
  }

  function evidenceDetails(finding) {
    const evidence = finding.evidence;
    if (!evidence) return null;
    const details = h('dl', 'drc-finding-evidence');
    for (const key of ['value', 'limit', 'source']) {
      if (evidence[key] == null || evidence[key] === '') continue;
      const group = h('div');
      const value = typeof evidence[key] === 'object' ? JSON.stringify(evidence[key]) : String(evidence[key]);
      group.append(h('dt', '', T('ui.drc.evidence.' + key)), h('dd', '', value));
      details.append(group);
    }
    return details.children.length ? details : null;
  }

  function engineeringNumber(value, en, unit) {
    return value == null ? '—' : value.toLocaleString(en ? 'en-US' : 'tr-TR',
      { maximumFractionDigits: 6, useGrouping: false }) + (unit ? ' ' + unit : '');
  }

  function valueBar(value, limit, en) {
    const bar = h('div', 'engineering-scale');
    const position = Math.min(100, Math.max(0, value / Math.max(limit, value, Number.EPSILON) * 100));
    bar.setAttribute('aria-label', (en ? 'Value and limit' : 'Değer ve sınır') + ' · ' +
      engineeringNumber(value, en) + ' / ' + engineeringNumber(limit, en));
    bar.setAttribute('role', 'img');
    const fill = h('div', 'engineering-scale-fill' + (value > limit ? ' is-over' : ''));
    fill.style.setProperty('--portion', position + '%');
    const mark = h('div', 'engineering-scale-limit');
    mark.style.setProperty('--portion', Math.min(100, limit / Math.max(limit, value, Number.EPSILON) * 100) + '%');
    bar.append(fill, mark);
    return bar;
  }

  function drawingButton(state, target) {
    const go = h('button', 'mini-btn', T('ui.drc.show'));
    go.type = 'button';
    const wires = target.kind === 'segment'
      ? HSchema.wiresOnSegment(state, state.segments.find(row => row.id === target.refId))
      : target.kind === 'cable' ? HSchema.cableWires(state, HSchema.findCable(state, target.refId))
        : target.kind === 'wireGroup'
          ? (HSchema.findWireGroup(state, target.refId)?.wireIds || []).map(id => ({ id })) : null;
    const picks = wires?.length ? wires.map(wire => ({ type: 'wire', id: wire.id }))
      : wires ? [] : [{ type: target.kind, id: target.refId }];
    go.disabled = !window.HDiagram || !window.HApp || !picks.length;
    go.addEventListener('click', () => {
      HApp.switchTab('diagram');
      HDiagram.focusEntity(picks[0]);
      if (picks.length > 1) HDiagram.setSelections(picks);
      const diagram = document.getElementById('tab-diagram');
      const cls = { connector: 'conn-group', terminal: 'term-group', node: 'node-group',
        component: 'comp-group', wire: 'wire-group' };
      const marker = target.pinId != null
        ? [...diagram?.querySelectorAll('.pin-dot[data-end]') || []].find(node =>
          node.dataset.end === target.kind + ':' + target.refId + ':' + target.pinId)
        : [...diagram?.querySelectorAll('g[data-id]') || []].find(node =>
          node.classList.contains(cls[picks[0].type]) && node.dataset.id === String(picks[0].id));
      marker?.classList.add('engineering-focus');
    });
    return go;
  }

  function editEvidence(state, dataset, id, en, fields) {
    const button = h('button', 'mini-btn', en ? 'Show inputs' : 'Girdileri göster');
    button.type = 'button';
    button.addEventListener('click', () => {
      if (!window.HDrcInputs?.openRecord?.(state, dataset, id, fields)) return;
      render();
      const editor = container.querySelector('.drc-evidence');
      editor?.scrollIntoView({ block: 'nearest', behavior: 'instant' });
      editor?.querySelector('summary')?.focus({ preventScroll: true });
      editor?.classList.add('engineering-reveal');
    });
    return button;
  }

  function stackedMeasure(parts, total, label) {
    const strip = h('div', 'engineering-stack');
    strip.setAttribute('aria-label', label + ' · ' + parts.map(part => part.label).join(' / '));
    strip.setAttribute('role', 'img');
    if (!(total > 0)) return strip;
    parts.forEach((part, index) => {
      if (!(part.amount > 0)) return;
      const section = h('span', 'engineering-stack-section' + (part.alternate ? ' is-alternate' : ''));
      section.style.setProperty('--part-width', Math.min(100, part.amount / total * 100) + '%');
      section.style.setProperty('--part-delay', Math.min(240, index * 60) + 'ms');
      section.title = part.label;
      strip.append(section);
    });
    return strip;
  }

  function awgRange(item, en) {
    const band = h('div', 'engineering-awg');
    const label = value => value == null ? '—' : 'AWG ' + engineeringNumber(value, en);
    const rangeLabel = item.minAwg === null ? (en ? 'Range unknown' : 'Aralık bilinmiyor')
      : label(item.minAwg) + '–' + engineeringNumber(item.maxAwg, en);
    const source = item.verified ? (en ? 'Documented range' : 'Belgelenen aralık')
      : item.minAwg !== null ? (en ? 'Reference range' : 'Referans aralığı') : '';
    band.append(h('p', '', [item.wire, label(item.value), rangeLabel, source].filter(Boolean).join(' · ')));
    if (item.minAwg === null) return band;
    const axis = h('div', 'engineering-awg-axis');
    const min = Math.min(item.minAwg, item.value ?? item.minAwg) - 1;
    const max = Math.max(item.maxAwg, item.value ?? item.maxAwg) + 1;
    const position = value => (value - min) * 100 / (max - min) + '%';
    const segment = h('div', 'engineering-awg-range');
    segment.style.setProperty('--awg-start', position(item.minAwg));
    segment.style.setProperty('--awg-end', position(item.maxAwg));
    axis.append(segment);
    if (item.value !== null) {
      const mark = h('div', 'engineering-awg-mark' + (item.fit ? '' : ' is-over'));
      mark.style.setProperty('--awg-position', position(item.value));
      axis.append(mark);
    }
    axis.setAttribute('aria-hidden', 'true');
    const scale = h('div', 'engineering-awg-labels');
    scale.append(h('span', '', en ? 'Thicker wire · lower AWG' : 'Kalın tel · düşük AWG'),
      h('span', '', en ? 'Thinner wire · higher AWG' : 'İnce tel · yüksek AWG'));
    band.append(axis, scale);
    return band;
  }

  function engineeringDetails(state, res, en) {
    const rows = [...(res.analysis || []).filter(item => item.type !== 'segmentTolerance'), ...(res.routeTolerances || [])];
    if (!rows.length) return null;
    const section = h('details', 'drc-group engineering-details');
    section.append(h('summary', 'drc-group-head', (en ? 'Calculation details' : 'Hesap ayrıntıları') + ' (' + rows.length + ')'));
    section.addEventListener('toggle', () => {
      if (!section.open || section.querySelector('.engineering-analysis')) return;
      const body = h('div', 'engineering-analysis');
      for (const item of rows) {
        const entry = h('details', 'engineering-wire');
        const kind = item.type === 'voltageDrop' ? (en ? 'Voltage drop' : 'Gerilim düşümü')
          : item.type === 'routeFill' ? (en ? 'Section fill' : 'Kesit doluluğu')
            : item.type === 'contactRange' ? (en ? 'Contact and wire gauge' : 'Kontak ve tel kesiti')
            : item.type === 'routeTolerance' ? (en ? 'Route-length tolerance' : 'Güzergâh boy toleransı')
              : item.metricLabel[en ? 'en' : 'tr'];
        entry.append(h('summary', '', item.label + ' · ' + kind));
        const content = h('div', 'engineering-reveal');
        const fmt = (value, unit) => engineeringNumber(value, en, unit);
        if (item.type === 'voltageDrop') {
          content.append(h('p', '', fmt(item.dropV, 'V') + ' / ' + fmt(item.limitV, 'V') +
            ' · ' + fmt(item.currentA, 'A') + ' · ' + fmt(item.temperatureC, '°C')));
          content.append(valueBar(item.dropV, item.limitV, en), stackedMeasure([
            ...item.contributions.map(part => ({ amount: part.dropV, alternate: part.leg === 'return',
              label: part.label + ' · ' + fmt(part.dropV, 'V') })),
            { amount: item.jointDropV, alternate: true, label: en ? 'Joints' : 'Ek ve bağlantılar' }
          ], item.dropV, en ? 'Voltage drop by wire' : 'Tel bazında gerilim düşümü'));
          const list = h('ol', 'engineering-cascade');
          const largest = Math.max(item.jointDropV, ...item.contributions.map(part => part.dropV));
          for (const part of item.contributions) {
            const input = h('li', part.dropV === largest ? 'engineering-dominant' : '', [
              part.leg === 'supply' ? (en ? 'Supply' : 'Gidiş') : (en ? 'Return' : 'Dönüş'),
              part.label, fmt(part.lengthMm, 'mm'), part.material || (en ? 'Material unspecified' : 'Malzeme belirtilmemiş'),
              fmt(part.resistanceOhmPerKm20, 'Ω/km'), fmt(part.dropV, 'V')
            ].join(' · '));
            if (part.alpha !== null) input.title = fmt(part.alpha, '1/°C') + ' · ' + fmt(part.low, '°C') + ' ↔ ' + fmt(part.high, '°C');
            list.append(input);
          }
          if (item.jointDropV > 0) list.append(h('li', item.jointDropV === largest ? 'engineering-dominant' : '',
            (en ? 'Joints' : 'Ek ve bağlantılar') + ' · ' + fmt(item.jointDropV, 'V')));
          content.append(list);
        } else if (item.type === 'contactRange') {
          content.append(awgRange(item, en));
        } else if (item.type === 'routeFill') {
          content.append(h('p', '', fmt(item.percent, '%') + ' / ' + fmt(item.maxPercent, '%') +
            ' · ' + (en ? 'Sleeve ID' : 'Kılıf iç çapı') + ' ' + fmt(item.innerMm, 'mm')));
          const cross = h('div', 'engineering-diameters');
          const upper = Math.max(item.innerMm, ...item.diameters.map(wire => wire.mm));
          const parts = [{ label: en ? 'Sleeve ID' : 'Kılıf iç çapı', mm: item.innerMm }, ...item.diameters];
          for (const part of parts) {
            const diameter = h('div', 'engineering-diameter');
            const disc = h('span', 'engineering-diameter-disc');
            disc.setAttribute('aria-hidden', 'true');
            disc.style.setProperty('--diameter', (part.mm / upper * 70) + 'px');
            diameter.append(disc, h('span', '', part.label + ' · ' + fmt(part.mm, 'mm')));
            cross.append(diameter);
          }
          content.append(valueBar(item.percent, item.maxPercent, en), cross,
            h('p', 'drc-hint', en ? 'Area ratio. Circles illustrate relative diameters.' : 'Alan oranı. Daireler göreli çapları gösterir.'));
        } else if (item.type === 'routeTolerance') {
          const summary = item.missing ? (en ? 'Segments with missing tolerance' : 'Toleransı eksik segment') +
            ' ' + item.missing + ' / ' + item.partCount
            : [fmt(item.lowMm, 'mm'), fmt(item.nominalMm, 'mm'), fmt(item.highMm, 'mm')].join(' → ');
          content.append(h('p', '', summary));
          if (item.highMm !== null) {
            const lower = item.parts.map(part => ({ amount: part.minusMm, label: part.label + ' · −' +
              fmt(part.minusMm, 'mm'), alternate: true })).reverse();
            const upper = item.parts.map(part => ({ amount: part.plusMm, label: part.label + ' · +' +
              fmt(part.plusMm, 'mm') }));
            content.append(stackedMeasure([...lower, ...upper], item.highMm - item.lowMm,
              en ? 'Worst-case total allowance' : 'En büyük toplam tolerans aralığı'));
          }
          const list = h('ol', 'engineering-cascade');
          for (const part of item.parts) list.append(h('li', '', part.label + ' · ' + fmt(part.nominalMm, 'mm') +
            ' · −' + fmt(part.minusMm, 'mm') + ' / +' + fmt(part.plusMm, 'mm')));
          content.append(list);
        } else {
          const limitLabel = item.relation === 'min' ? (en ? 'Minimum' : 'Alt sınır') : (en ? 'Maximum' : 'Üst sınır');
          content.append(h('p', '', (en ? 'Physical dimension' : 'Fiziksel ölçü') + ' · ' +
            fmt(item.measuredMm, 'mm') + ' / ' + limitLabel + ' ' + fmt(item.limitMm, 'mm')));
        }
        if (item.source) content.append(h('p', 'drc-hint', item.source));
        content.append(drawingButton(state, item.target));
        const inputs = item.type === 'voltageDrop'
          ? ['forwardWireIds', 'returnWireIds', 'resistanceOhmPerKm20', 'materialModel', 'tempC', 'currentA', 'maxDropV']
          : item.type === 'routeFill' ? ['segmentId', 'fill'] : ['segmentId', 'measured', 'limits'];
        if (item.dataset) content.append(editEvidence(state, item.dataset, item.recordId, en, inputs));
        entry.append(content);
        body.append(entry);
      }
      section.append(body);
    }, { passive: true });
    return section;
  }

  function reviewDetails(state, finding) {
    if (finding.severity === 'error' || !window.HDrcConfig || !HDrcConfig.findingKey(finding) || !HDrcConfig.revision(state)) return null;
    const details = h('details', 'drc-review');
    const review = finding.review;
    details.append(h('summary', '', T('ui.drc.review.' + (review ? review.current ? 'current' : 'stale' : 'title'))));
    const form = h('form', 'drc-review-form');
    const reason = h('input');
    reason.required = true;
    reason.maxLength = 700;
    reason.value = review?.reason || '';
    const author = h('input');
    author.required = true;
    author.maxLength = 120;
    author.value = review?.reviewer || '';
    for (const [key, input] of [['reason', reason], ['reviewer', author]]) {
      const label = h('label', 'drc-setup-field');
      label.append(h('span', '', T('ui.drc.review.' + key)), input);
      form.append(label);
    }
    if (review) form.append(h('p', 'drc-hint', review.revision + ' · ' + review.date?.slice(0, 10)));
    const save = h('button', 'mini-btn', T('ui.drc.review.save'));
    save.type = 'submit';
    form.append(save);
    if (review) {
      const remove = h('button', 'mini-btn', T('ui.drc.review.remove'));
      remove.type = 'button';
      remove.addEventListener('click', () => {
        HDrcConfig.removeReview(state, review.key);
        commitEdit('drc-review-remove');
      });
      form.append(remove);
    }
    form.addEventListener('submit', (event) => {
      event.preventDefault();
      if (HDrcConfig.recordReview(state, finding, reason.value, author.value)) commitEdit('drc-review');
    });
    details.append(form);
    return details;
  }

  function render() {
    const state = getState();
    container.innerHTML = '';
    const lang = uiLang();

    let res;
    try {
      /* Bulgu metinleri ARAYÜZ dilinde istenir. Denetim SONUCU dilden
         etkilenmez (core/drc.js check başlığı); yalnızca sunum değişir. */
      res = HDrc.check(state, { lang: lang });
    } catch (e) {
      container.appendChild(h('div', 'warn-banner', T('ui.drc.failed', { err: e.message })));
      return;
    }

    const header = h('div', 'panel-header');
    const left = h('div');
    left.appendChild(h('h2', null, T('ui.drc.title')));
    const checks = res.checks || [];
    const evaluated = checks.filter((check) => check.evaluated > 0).length;
    left.appendChild(h('div', 'panel-sub', T('ui.drc.sub', { checked: evaluated, findings: res.findings.length })));
    const en = lang === 'en';
    const scope = HDrcConfig.revision(state) || '—';
    const previous = lastRun.get(state);
    const findingId = f => JSON.stringify([f.ruleId, f.key, f.msg?.key, f.entity, f.refDes]);
    const active = new Set(res.findings.map(findingId));
    const ruleStates = new Map(checks.map(check => [check.ruleId, JSON.stringify([check.status, check.evaluated,
      check.unevaluated, res.findings.filter(f => f.ruleId === check.ruleId)
        .map(f => [findingId(f), f.evidence]), (res.analysis || []).filter(row => row.ruleId === check.ruleId)])]));
    const checkState = JSON.stringify([...ruleStates]);
    const designMark = HDrcConfig.designFingerprint(state);
    const sameScope = previous && previous.profile === res.profile && previous.scope === scope && previous.lang === lang;
    const changed = sameScope ? new Set([...ruleStates].filter(([id, snapshot]) =>
      snapshot !== previous.ruleStates.get(id)).map(([id]) => id)) : new Set();
    const dated = sameScope && previous.checkState === checkState && previous.designMark === designMark ? previous : {
      profile: res.profile, scope, lang, checkState, ruleStates, designMark, at: new Date(),
      findings: res.findings,
      changed,
      resolved: sameScope ? previous.findings.filter(f => !active.has(findingId(f)) &&
        checks.some(check => check.ruleId === f.ruleId && check.evaluated > 0 &&
          check.unevaluated === 0 && ['passed', 'findings'].includes(check.status))) : []
    };
    lastRun.set(state, dated);
    left.append(h('p', 'drc-hint', (en ? 'Checked' : 'Denetlendi') + ' · ' +
      dated.at.toLocaleString(en ? 'en-US' : 'tr-TR') + ' · Rev ' + scope));
    header.appendChild(left);

    const actions = h('div', 'panel-actions');
    const mk = (label, val, n) => {
      const b = h('button', 'tbtn' + (filter === val ? ' on' : ''), label + (n != null ? ' (' + n + ')' : ''));
      b.addEventListener('click', () => { filter = val; render(); });
      return b;
    };
    actions.appendChild(mk(T('ui.drc.filter.all'), 'all', res.findings.length));
    actions.appendChild(mk(sevLabel('error'), 'error', res.summary.error));
    actions.appendChild(mk(sevLabel('warning'), 'warning', res.summary.warning));
    actions.appendChild(mk(sevLabel('info'), 'info', res.summary.info));
    const grouping = h('button', 'tbtn' + (groupByLocation ? ' on' : ''),
      en ? 'Group by location' : 'Konuma göre grupla');
    grouping.type = 'button';
    grouping.setAttribute('aria-pressed', String(groupByLocation));
    grouping.addEventListener('click', () => { groupByLocation = !groupByLocation; render(); });
    actions.append(grouping);
    header.appendChild(actions);
    container.appendChild(header);

    if (window.HDrcConfig) container.append(setupControls(state, res));

    /* Özet şeridi */
    const sum = h('div', 'drc-summary');
    const missing = checks.filter((rule) => rule.status === 'unevaluated' || rule.unevaluated > 0).length;
    const failed = checks.filter((rule) => rule.status === 'failed').length;
    [[en ? 'Blockers' : 'Engel', res.summary.error, 'error'],
      [en ? 'Review' : 'İnceleme', res.summary.warning, 'warning'],
      [T('ui.drc.coverage.unevaluated'), missing, 'info'],
      [T('ui.drc.coverage.failed'), failed, failed ? 'error' : 'info']]
      .forEach(([label, n, severity]) => {
        const card = h('div', 'drc-sum-card ' + SEV_CLS[severity]);
        card.appendChild(h('div', 'drc-sum-n', String(n)));
        card.appendChild(h('div', 'drc-sum-t', label));
        sum.appendChild(card);
      });
    container.appendChild(sum);
    if (checks.some((check) => check.required &&
      (check.status === 'failed' || check.status === 'unevaluated' || check.unevaluated > 0))) {
      container.append(h('div', 'warn-banner', T('ui.drc.coverage.incomplete')));
    }
    renderAmpacity(state, res.ampacityCoverage);
    const calculations = engineeringDetails(state, res, en);
    if (calculations) container.append(calculations);
    if (window.HDrcInputs) container.append(HDrcInputs.render(state, commitEdit, render, lang));
    if (checks.length) container.append(coveragePanel(checks, lang, dated.changed));
    if (dated.resolved.length) {
      const details = h('details', 'drc-group engineering-details engineering-reveal');
      details.append(h('summary', 'drc-group-head', (en ? 'Resolved since previous check' : 'Son denetimde çözülen bulgular') +
        ' (' + dated.resolved.length + ')'));
      const history = h('ul');
      dated.resolved.forEach(f => history.append(h('li', '', [f.refDes, f.message].filter(Boolean).join(' · '))));
      details.append(history);
      container.append(details);
    }

    if (!res.findings.length) {
      const okBox = h('div', 'drc-clean');
      okBox.appendChild(h('div', 'drc-clean-icon', '✓'));
      okBox.appendChild(h('div', null, missing || failed ? T('ui.drc.coverage') : T('ui.drc.clean')));
      container.appendChild(okBox);
      return;
    }

    const shown = res.findings.filter((f) => filter === 'all' || f.severity === filter);
    if (!shown.length) {
      container.appendChild(h('div', 'empty-note', T('ui.drc.emptyLevel')));
      return;
    }

    /* Kurala göre grupla */
    const groups = new Map();
    shown.forEach((f) => {
      const where = groupByLocation && f.entity ? JSON.stringify([f.entity.kind, f.entity.refId, f.entity.pinId]) : '';
      const id = where ? 'location:' + where : f.ruleId;
      if (!groups.has(id)) groups.set(id, []);
      groups.get(id).push(f);
    });

    groups.forEach((list, id) => {
      const first = list[0];
      const location = id.startsWith('location:');
      const ruleId = first.ruleId;
      /* Kural adı ÇEKİRDEKTEN, istenen dilde. İki parametreli biçim
         kullanılır; tek parametreli eski biçim her zaman Türkçe döner. */
      const ruleName = (window.HDrc && HDrc.ruleLabel) ? (HDrc.ruleLabel(ruleId, lang) || ruleId) : ruleId;

      const group = h(location ? 'details' : 'div', 'drc-group ' + SEV_CLS[first.severity]);
      const gh = h(location ? 'summary' : 'div', 'drc-group-head');
      gh.appendChild(h('span', 'drc-sev-tag ' + SEV_CLS[first.severity], sevLabel(first.severity)));
      const nameEl = h('span', 'drc-rule-name', location
        ? first.refDes + (first.entity.pinId != null
          ? ' · ' + (HSchema.findPin(state, first.entity.kind, first.entity.refId, first.entity.pinId)?.num || first.entity.pinId) : '')
        : ruleName);
      /* Kategori adı GÖRÜNÜMÜ değiştirmeden ipucuna konur: satır zaten dolu,
         yeni bir rozet eklemek listeyi kalabalıklaştırırdı; ama "bu kural hangi
         konuya ait" bilgisi tümüyle kaybolmamalı. Kategori de çekirdekten,
         istenen dilde alınır — kural adıyla aynı yoldan. */
      if (first.category && window.HDrc && HDrc.categoryLabel) {
        nameEl.title = HDrc.categoryLabel(first.category, lang);
      }
      gh.appendChild(nameEl);
      gh.appendChild(h('span', 'drc-count', T('ui.drc.count', { n: list.length })));
      group.appendChild(gh);

      list.forEach((f) => {
        const row = h('div', 'drc-item');
        const msg = h('div', 'drc-msg');
        /* f.refDes PROJE VERİSİDİR; f.message / f.hint çekirdekten zaten
           istenen dilde geldi — burada ikinci bir çeviri YAPILMAZ. */
        if (location) msg.appendChild(h('span', 'drc-ref', HDrc.ruleLabel(f.ruleId, lang)));
        else if (f.refDes) msg.appendChild(h('span', 'drc-ref', f.refDes));
        msg.appendChild(document.createTextNode(f.message));
        row.appendChild(msg);
        if (f.hint) row.appendChild(h('div', 'drc-hint', f.hint));

        const evidence = evidenceDetails(f);
        if (evidence) row.append(evidence);
        if (f.affected?.length) {
          const details = h('details', 'engineering-affected');
          details.append(h('summary', '', (en ? 'Affected locations' : 'Etkilenen konumlar') + ' (' + f.affected.length + ')'));
          const locations = h('ul');
          for (const target of f.affected) {
            const go = drawingButton(state, target);
            go.textContent = target.label;
            const item = h('li');
            item.append(go);
            locations.append(item);
          }
          details.append(locations);
          row.append(details);
        }
        if (f.entity && f.entity.kind && f.entity.refId != null && window.HDiagram)
          row.appendChild(drawingButton(state, f.entity));
        const review = reviewDetails(state, f);
        if (review) row.append(review);
        group.appendChild(row);
      });
      container.appendChild(group);
    });

    container.appendChild(h('div', 'panel-hint', T('ui.drc.footer')));
  }

  function init(opts) {
    container = opts.container;
    getState = opts.getState;
    onChange = opts.onChange;
    onEdit = opts.onEdit || opts.onChange;
  }

  if (typeof window !== 'undefined' && window.HI18n && HI18n.onUiLangChange) {
    HI18n.onUiLangChange(() => {
      if (!container) return;
      try { render(); } catch (e) { /* yoksay */ }
    });
  }

  window.HDrcUi = { init, render, splitSummary, renderSplitBanner };
})();
