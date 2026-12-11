/* Harness Designer - Test Planı sayfası
 *
 * ============ ÇEVİRİ (v2.14.0) ============
 * ÇEVRİLİR   : sayfa başlığı, sütun adları, düğmeler, ipuçları, durum rozeti.
 * ÇEVRİLMEZ  : test planı SATIRLARININ kendisi (ağ adı, test adı, prosedür,
 *              ekipman, beklenen sonuç). Bunlar kullanıcı verisidir; kısmen
 *              core/derive.js'in ürettiği mühendislik metnidir ve test
 *              tezgâhındaki kayıtla birebir tutmak zorundadır.
 *
 * CSV DİLİ: BELGE DİLİ (state.meta.docLang), arayüz dili DEĞİL.
 *   Gerekçe ui/bom.js toCsv başlığında ayrıntılı yazılıdır; kısaca: CSV bir
 *   ÇIKTIDIR, ekran tercihi değil. Aynı projeden aynı revizyonda üretilen iki
 *   dosyanın, üreten kişinin ekran diline göre farklı sütun başlıkları taşıması
 *   belgeyi izlenemez yapar. Yeni satır metinleri yine çevrilmez.
 */
(function () {
  let container, getState, onChange, onEdit;

  /* ================= Çeviri sözlüğü =================
   * Sözlük bu dosyada durur (core/i18n.js bölüm 4). Yerel yedeğin gerekçesi
   * ui/notes.js başındaki notta; kısaca: bu dosyalar HI18n olmadan da
   * yüklenebiliyor ve o hâlde ekran metinsiz kalmamalı. */
  const TEXT = {
    tr: {
      'ui.test.title': 'Test Planı',
      'ui.test.sub': '{n} test adımı',
      'ui.test.suggest': '⟳ Diyagramdan Öner',
      'ui.test.addManual': '＋ Manuel Test',
      'ui.test.csv': '⤓ CSV',
      'ui.test.csvDone': 'Test planı, CSV olarak indirildi.',
      'ui.test.hint': 'Testler kablo tipine göre otomatik önerilir: koaksiyel hatlar için VSWR/empedans, ekranlı kablolar için ekran sürekliliği, ' +
        'bükümlü çiftler için büküm adımı, ek noktaları için çekme testi, kutuplu elemanlar için yön doğrulama. ' +
        'Otomatik bir satır düzenlendiğinde değişikliklerin korunması için satır kilitlenir. Mevcut kurum şablonundaki gerilim ve direnç limitlerinin bu projeye uygunluğu ayrıca onaylanmalıdır; öneri listesi ürün kalifikasyonu değildir.',
      'ui.test.col.no': '#',
      'ui.test.col.net': 'Bağlantı / Ağ',
      'ui.test.col.name': 'Test Adı',
      'ui.test.col.procedure': 'Prosedür',
      'ui.test.col.equipment': 'Ekipman',
      'ui.test.col.expected': 'Beklenen Sonuç',
      'ui.test.col.status': 'Durum',
      'ui.test.locked': 'Kilitli',
      'ui.test.auto': 'Otomatik',
      'ui.test.manual': 'Manuel',
      'ui.test.lockHint': 'Kilit durumunu değiştirmek için tıklayın',
      'ui.test.empty': 'Test planı boş. "Diyagramdan Öner" ile kablo tipine göre test önerileri oluşturabilirsiniz.'
    },
    en: {
      'ui.test.title': 'Test Plan',
      'ui.test.sub': '{n} test steps',
      'ui.test.suggest': '⟳ Suggest from Diagram',
      'ui.test.addManual': '＋ Manual Test',
      'ui.test.csv': '⤓ CSV',
      'ui.test.csvDone': 'Test plan downloaded as CSV.',
      'ui.test.hint': 'Tests are suggested automatically by cable type: VSWR/impedance for coaxial lines, shield continuity for shielded cables, ' +
        'twist rate for twisted pairs, pull test for splices, polarity verification for polarised components. ' +
        'Editing an automatic row locks it to preserve the changes. Voltage and resistance limits in the existing organisation template require project-specific approval; suggested tests do not constitute product qualification.',
      'ui.test.col.no': '#',
      'ui.test.col.net': 'Connection / Net',
      'ui.test.col.name': 'Test Name',
      'ui.test.col.procedure': 'Procedure',
      'ui.test.col.equipment': 'Equipment',
      'ui.test.col.expected': 'Expected Result',
      'ui.test.col.status': 'Status',
      'ui.test.locked': 'Locked',
      'ui.test.auto': 'Auto',
      'ui.test.manual': 'Manual',
      'ui.test.lockHint': 'Click to toggle the lock',
      'ui.test.empty': 'The test plan is empty. Use "Suggest from Diagram" to create test suggestions by cable type.'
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
  /* ARAYÜZ metni */
  function T(key, vars) {
    if (typeof window !== 'undefined' && window.HI18n) { ensureRegistered(); return HI18n.t(key, vars); }
    return localText(key, 'tr', vars);
  }
  /* BELGE metni — dil ZORUNLU (CSV başlıkları buradan gelir). */
  function D(key, lang, vars) {
    if (typeof window !== 'undefined' && window.HI18n) { ensureRegistered(); return HI18n.d(key, lang, vars); }
    return localText(key, lang, vars);
  }
  /* Belge dili: alan yoksa / bozuksa 'tr' (core/i18n.js docLangOf ile aynı kural). */
  function docLang(state) {
    if (typeof window !== 'undefined' && window.HI18n && HI18n.docLangOf) return HI18n.docLangOf(state);
    const v = state && state.meta ? state.meta.docLang : null;
    return v === 'en' ? 'en' : 'tr';
  }

  ensureRegistered();

  function h(tag, cls, text) {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }

  function cell(value, onInput, big) {
    const td = document.createElement('td');
    const i = document.createElement(big ? 'textarea' : 'input');
    if (!big) i.type = 'text';
    i.value = value || '';
      const resize = () => { if (big) { i.style.height = 'auto'; i.style.height = Math.max(48, i.scrollHeight + 2) + 'px'; } };
      i.addEventListener('input', () => { resize(); onInput(i.value); });
      if (big && window.requestAnimationFrame) window.requestAnimationFrame(() => {
        resize();
        /* Tablo/scrollbar yerleşimi ilk yükseklikten sonra genişliği değiştirebilir. */
        window.requestAnimationFrame(resize);
      });
    td.appendChild(i);
    return td;
  }

  function toCsv(state) {
    /* Sütun başlıkları BELGE dilinden (bkz. dosya başı). Satırların İÇERİĞİ
       hiçbir dilde çevrilmez: kullanıcı verisidir. */
    const lang = docLang(state);
    const head = ['ui.test.col.no', 'ui.test.col.net', 'ui.test.col.name', 'ui.test.col.procedure',
      'ui.test.col.equipment', 'ui.test.col.expected'].map((k) => D(k, lang));
    const esc = (v) => '"' + String(v == null ? '' : v).replace(/"/g, '""') + '"';
    const lines = [head.map(esc).join(';')];
    state.testPlan.forEach((r, i) => {
      lines.push([i + 1, r.netLabel, r.testName, r.procedure, r.equipment, r.expectedResult].map(esc).join(';'));
    });
    return '﻿' + lines.join('\r\n');
  }

  function render() {
    const state = getState();
    container.innerHTML = '';

    const header = h('div', 'panel-header');
    const left = h('div');
    left.appendChild(h('h2', null, T('ui.test.title')));
    left.appendChild(h('div', 'panel-sub', T('ui.test.sub', { n: state.testPlan.length })));
    header.appendChild(left);

    const actions = h('div', 'panel-actions');
    const syncBtn = h('button', 'tbtn', T('ui.test.suggest'));
    syncBtn.addEventListener('click', () => { HDerive.syncTestPlan(state); onChange('test-sync'); });
    const addBtn = h('button', 'tbtn', T('ui.test.addManual'));
    addBtn.addEventListener('click', () => {
      state.testPlan.push({
        id: HSchema.nextId('test'), auto: false, locked: true, wireId: null,
        /* 'GENEL' ÇEVRİLMEZ: bu bir ekran etiketi değil, satırın VERİSİDİR —
           kullanıcı üzerine yazana kadar dosyada öyle durur ve test tezgâhındaki
           kayıtla eşleşmesi gerekir. Arayüz diline bağlansaydı aynı proje iki
           makinede iki farklı ağ adı taşırdı. */
        netLabel: 'GENEL', testName: '', procedure: '', equipment: '', expectedResult: ''
      });
      onChange('test-ekle');
    });
    const csvBtn = h('button', 'tbtn', T('ui.test.csv'));
    csvBtn.addEventListener('click', () => {
      const blob = new Blob([toCsv(state)], { type: 'text/csv;charset=utf-8' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      /* Dosya adı ASCII kalır (FAT32 üzerinden tezgâha gider); dile bağlanmaz. */
      a.download = (state.meta.drawingNumber || 'harness').replace(/[^a-z0-9\-_]+/gi, '_') + '_TestPlani.csv';
      a.click();
      if (window.HApp) HApp.toast(T('ui.test.csvDone'));
    });
    actions.appendChild(syncBtn); actions.appendChild(addBtn); actions.appendChild(csvBtn);
    header.appendChild(actions);
    container.appendChild(header);

    container.appendChild(h('div', 'panel-hint', T('ui.test.hint')));

    const table = document.createElement('table');
    table.className = 'data-table';
    const thead = document.createElement('tr');
    ['ui.test.col.no', 'ui.test.col.net', 'ui.test.col.name', 'ui.test.col.procedure',
      'ui.test.col.equipment', 'ui.test.col.expected', 'ui.test.col.status'].forEach((k) => {
      const th = document.createElement('th'); th.textContent = T(k); thead.appendChild(th);
    });
    /* Son sütun (satır silme) başlıksızdır; boş metin çevrilecek bir şey değil. */
    thead.appendChild(document.createElement('th'));
    table.appendChild(thead);

    state.testPlan.forEach((r, idx) => {
      const tr = document.createElement('tr');
      const tdIdx = document.createElement('td'); tdIdx.textContent = idx + 1;
      tr.appendChild(tdIdx);
      const chip = h('button', 'lock-chip');
      chip.type = 'button';
      chip.title = T('ui.test.lockHint');
      function updateLock() {
        chip.classList.toggle('locked', Boolean(r.locked));
        chip.setAttribute('aria-pressed', String(Boolean(r.locked)));
        chip.textContent = r.locked ? T('ui.test.locked') : (r.auto ? T('ui.test.auto') : T('ui.test.manual'));
      }
      updateLock();
      chip.addEventListener('click', () => { r.locked = !r.locked; onChange('test-kilit'); });

      function edit(field) {
        return (value) => {
          if ((r[field] || '') === value) return;
          r[field] = value;
          if (r.autoKey && !r.locked) {
            r.locked = true;
            updateLock();
          }
          onEdit('test');
        };
      }
      tr.appendChild(cell(r.netLabel, edit('netLabel')));
      tr.appendChild(cell(r.testName, edit('testName')));
      tr.appendChild(cell(r.procedure, edit('procedure'), true));
      tr.appendChild(cell(r.equipment, edit('equipment')));
      tr.appendChild(cell(r.expectedResult, edit('expectedResult'), true));

      const tdStatus = document.createElement('td');
      tdStatus.appendChild(chip);
      tr.appendChild(tdStatus);

      const tdDel = document.createElement('td');
      const del = h('button', 'row-del-btn', '✕');
      del.addEventListener('click', () => {
        state.testPlan = state.testPlan.filter((x) => x.id !== r.id);
        onChange('test-sil');
      });
      tdDel.appendChild(del);
      tr.appendChild(tdDel);

      table.appendChild(tr);
    });
    container.appendChild(table);

    if (!state.testPlan.length) {
      container.appendChild(h('div', 'empty-note', T('ui.test.empty')));
    }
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

  window.HTestPlan = { init, render, toCsv };
})();
