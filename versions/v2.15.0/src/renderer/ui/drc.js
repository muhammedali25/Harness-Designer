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

  /* ================= Çeviri sözlüğü =================
   * Sözlük bu dosyada durur (core/i18n.js bölüm 4). Yerel yedeğin gerekçesi
   * ui/notes.js başındaki notta; bu dosya tests/split-test.js'te core/i18n.js
   * OLMADAN yükleniyor ve splitSummary orada metin üretmek zorunda. */
  const TEXT = {
    tr: {
      'ui.drc.title': 'Tasarım Kural Denetimi',
      'ui.drc.sub': '{rules} kural denetlendi · {findings} bulgu',
      'ui.drc.failed': 'Kural denetimi çalıştırılamadı: {err}',
      'ui.drc.filter.all': 'Tümü',
      'ui.drc.sev.error': 'Hata',
      'ui.drc.sev.warning': 'Uyarı',
      'ui.drc.sev.info': 'Bilgi',
      'ui.drc.clean': 'Tanımlı kuralların hiçbiri ihlal edilmedi.',
      'ui.drc.emptyLevel': 'Bu seviyede bulgu yok.',
      'ui.drc.count': '{n} bulgu',
      'ui.drc.show': 'Şemada göster',
      'ui.drc.footer': 'Kural denetimi tasarımı bilinen hata kalıplarına karşı tarar; geçerli tasarım şartnamesinin ' +
        'yerine geçmez. Akım ve kontak değerleri referans tablolara dayanır, üretici verisiyle doğrulanmalıdır.',
      /* --- Tek parça afişi / splitSummary --- */
      'ui.drc.split.parts': '{n} parça',
      'ui.drc.split.rule': 'Blok şemadaki tüm kablajlar birbirine bağlı olmak zorundadır: proje tek bir demet olmalıdır.',
      'ui.drc.split.main': 'Ana demet',
      'ui.drc.split.orphanShort': 'Kopuk {i}',
      'ui.drc.split.orphan': 'Kopuk grup {i}',
      'ui.drc.split.okTitle': 'Proje tek parça',
      'ui.drc.split.okOne': 'Tüm kablaj tek bir demet oluşturuyor.',
      'ui.drc.split.okNone': 'Kablolarla bağlanmış bir demet henüz yok.',
      'ui.drc.split.title': 'Proje {n} ayrı kablaja bölünmüş',
      'ui.drc.split.text': 'Blok şemadaki kablajın tamamı birbirine bağlı olmalı; şu anda {n} ayrı parça var — {detail}.',
      'ui.drc.split.advice': 'Kopuk grubu bir kabloyla ana demete bağlayın ya da ayrı bir proje olarak kaydedin. ' +
        'Henüz bağlanmamış hazır kablaj takımı eklediyseniz bu uyarı beklenen davranıştır; ' +
        'kaydetmeyi veya PDF almayı engellemez.'
    },
    en: {
      'ui.drc.title': 'Design Rule Check',
      'ui.drc.sub': '{rules} rules checked · {findings} findings',
      'ui.drc.failed': 'The rule check could not be run: {err}',
      'ui.drc.filter.all': 'All',
      'ui.drc.sev.error': 'Error',
      'ui.drc.sev.warning': 'Warning',
      'ui.drc.sev.info': 'Info',
      'ui.drc.clean': 'None of the defined rules were violated.',
      'ui.drc.emptyLevel': 'No findings at this level.',
      'ui.drc.count': '{n} findings',
      'ui.drc.show': 'Show on diagram',
      'ui.drc.footer': 'The rule check scans the design against known error patterns; it does not replace the applicable ' +
        'design specification. Current and contact ratings are based on reference tables and must be verified against ' +
        'manufacturer data.',
      'ui.drc.split.parts': '{n} pieces',
      'ui.drc.split.rule': 'All wiring on the block diagram must be interconnected: the project must form a single harness.',
      'ui.drc.split.main': 'Main harness',
      'ui.drc.split.orphanShort': 'Detached {i}',
      'ui.drc.split.orphan': 'Detached group {i}',
      'ui.drc.split.okTitle': 'Project is a single piece',
      'ui.drc.split.okOne': 'All wiring forms a single harness.',
      'ui.drc.split.okNone': 'There is no wire-connected harness yet.',
      'ui.drc.split.title': 'The project is split into {n} separate harnesses',
      'ui.drc.split.text': 'All wiring on the block diagram must be interconnected; right now there are {n} separate pieces — {detail}.',
      'ui.drc.split.advice': 'Connect the detached group to the main harness with a wire, or save it as a separate project. ' +
        'If you have added a ready-made cable assembly that is not connected yet, this warning is expected behaviour; ' +
        'it does not block saving or producing a PDF.'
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
    left.appendChild(h('div', 'panel-sub',
      T('ui.drc.sub', { rules: HDrc.RULES.length, findings: res.findings.length })));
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
    header.appendChild(actions);
    container.appendChild(header);

    /* Tek parça kuralı afişi — seviye süzgecinden bağımsız, hep en üstte. */
    renderSplitBanner(container, splitSummary(state));

    /* Özet şeridi */
    const sum = h('div', 'drc-summary');
    [['error', res.summary.error], ['warning', res.summary.warning], ['info', res.summary.info]]
      .forEach(([sev, n]) => {
        const card = h('div', 'drc-sum-card ' + SEV_CLS[sev]);
        card.appendChild(h('div', 'drc-sum-n', String(n)));
        card.appendChild(h('div', 'drc-sum-t', sevLabel(sev)));
        sum.appendChild(card);
      });
    container.appendChild(sum);

    if (!res.findings.length) {
      const okBox = h('div', 'drc-clean');
      okBox.appendChild(h('div', 'drc-clean-icon', '✓'));
      okBox.appendChild(h('div', null, T('ui.drc.clean')));
      container.appendChild(okBox);
      return;
    }

    const shown = res.findings.filter((f) => filter === 'all' || f.severity === filter);
    if (!shown.length) {
      container.appendChild(h('div', 'empty-note', T('ui.drc.emptyLevel')));
      return;
    }

    /* Kurala göre grupla */
    const byRule = {};
    shown.forEach((f) => {
      if (!byRule[f.ruleId]) byRule[f.ruleId] = [];
      byRule[f.ruleId].push(f);
    });

    Object.keys(byRule).forEach((ruleId) => {
      const list = byRule[ruleId];
      const first = list[0];
      /* Kural adı ÇEKİRDEKTEN, istenen dilde. İki parametreli biçim
         kullanılır; tek parametreli eski biçim her zaman Türkçe döner. */
      const ruleName = (window.HDrc && HDrc.ruleLabel) ? (HDrc.ruleLabel(ruleId, lang) || ruleId) : ruleId;

      const group = h('div', 'drc-group ' + SEV_CLS[first.severity]);
      const gh = h('div', 'drc-group-head');
      gh.appendChild(h('span', 'drc-sev-tag ' + SEV_CLS[first.severity], sevLabel(first.severity)));
      const nameEl = h('span', 'drc-rule-name', ruleName);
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
        if (f.refDes) msg.appendChild(h('span', 'drc-ref', f.refDes));
        msg.appendChild(document.createTextNode(f.message));
        row.appendChild(msg);
        if (f.hint) row.appendChild(h('div', 'drc-hint', f.hint));

        if (f.entity && f.entity.kind && f.entity.refId) {
          const go = h('button', 'mini-btn', T('ui.drc.show'));
          go.addEventListener('click', () => {
            HDiagram.setSelection({ type: f.entity.kind, id: f.entity.refId });
            if (window.HApp) HApp.switchTab('diagram');
          });
          row.appendChild(go);
        }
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
