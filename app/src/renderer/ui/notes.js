/* Harness Designer - Montaj ve entegrasyon notları sayfası
 *
 * ============ ÇEVİRİ (v2.14.0) ============
 * Bu sayfanın SABİT metinleri (başlık, sütun adı, düğme, boş-durum notu)
 * çevrilir. Sayfadaki VERİNİN tamamı — montaj adımı metni, kablo notu,
 * bağlantı adı, sinyal adı, kablo tipi/renk/AWG etiketleri — ÇEVRİLMEZ.
 *
 * NEDEN: montaj adımı ile kablo notunu operatör yazar, mühendis imzalar. Onu
 * çeviri katmanından geçirmek, imzalanan metni değiştirmek demektir; belge
 * artık onaylanan belge olmaz. Kablo tipi ve renk kodu ise KATALOG verisidir
 * (HSchema.CABLE_TYPES, HColors) — bu ajanın dosyalarında bile değildir ve
 * kablo etiketiyle birebir tutmak zorundadır.
 */
(function () {
  let container, getState, onChange, onEdit;

  /* ================= Çeviri sözlüğü =================
   *
   * Sözlük BU DOSYADA durur ve HI18n'e register() ile bildirilir; merkezî tek
   * sözlük bilerek yoktur (gerekçe core/i18n.js, bölüm 4).
   *
   * NEDEN YEREL YEDEK VAR (localText)
   *   Bu dosya ve kardeşleri, test paketlerinde core/i18n.js OLMADAN
   *   yükleniyor (bkz. tests/massui-test.js, tests/cirris-test.js yükleme
   *   listeleri). HI18n yokken metin üretemezsek panel etiketsiz çizilir.
   *   Asıl korunmak istenen şey test değil, betik sırası bozulduğu gün
   *   ekranın SESSİZCE boşalmaması: boş etiket "burada bir şey eksik" demez,
   *   "burada bir şey yok" der. Yedek core/drc.js'teki localText ile aynı
   *   desendir — iki kod yolu aynı metni üretsin diye.
   */
  const TEXT = {
    tr: {
      'ui.notes.title': 'Montaj ve Entegrasyon Notları',
      'ui.notes.sub': 'Genel montajcı talimatları ve bağlantı bazlı özel notlar',
      'ui.notes.addStep': '＋ Genel Adım Ekle',
      'ui.notes.stepsTitle': 'Genel Montajcı Talimatları',
      'ui.notes.stepPlaceholder': 'Montaj adımını yazın...',
      'ui.notes.moveUp': 'Yukarı taşı',
      'ui.notes.moveDown': 'Aşağı taşı',
      'ui.notes.delete': 'Sil',
      'ui.notes.emptySteps': 'Henüz genel montaj adımı eklenmedi.',
      'ui.notes.wireTitle': 'Bağlantı Bazlı Özel Notlar (otomatik listelenir — PDF\'e yalnız dolu notlar basılır)',
      'ui.notes.col.label': 'Bağlantı Adı',
      'ui.notes.col.endA': 'Uç A',
      'ui.notes.col.endB': 'Uç B',
      'ui.notes.col.cableType': 'Kablo Tipi',
      'ui.notes.col.awg': 'AWG',
      'ui.notes.col.color': 'Renk',
      'ui.notes.col.shield': 'Ekran',
      'ui.notes.col.note': 'Montaj / Özel Notu',
      'ui.notes.yes': 'Evet',
      'ui.notes.no': 'Hayır',
      'ui.notes.notePlaceholder': 'Özel montaj notu...',
      'ui.notes.emptyWires': 'Henüz kablo bağlantısı tanımlanmadı (Blok Şema sayfası).'
    },
    en: {
      'ui.notes.title': 'Assembly and Integration Notes',
      'ui.notes.sub': 'General assembler instructions and per-connection special notes',
      'ui.notes.addStep': '＋ Add General Step',
      'ui.notes.stepsTitle': 'General Assembler Instructions',
      'ui.notes.stepPlaceholder': 'Write the assembly step...',
      'ui.notes.moveUp': 'Move up',
      'ui.notes.moveDown': 'Move down',
      'ui.notes.delete': 'Delete',
      'ui.notes.emptySteps': 'No general assembly step has been added yet.',
      'ui.notes.wireTitle': 'Per-Connection Special Notes (listed automatically — only filled notes are printed to the PDF)',
      'ui.notes.col.label': 'Connection Name',
      'ui.notes.col.endA': 'End A',
      'ui.notes.col.endB': 'End B',
      'ui.notes.col.cableType': 'Cable Type',
      'ui.notes.col.awg': 'AWG',
      'ui.notes.col.color': 'Colour',
      'ui.notes.col.shield': 'Shield',
      'ui.notes.col.note': 'Assembly / Special Note',
      'ui.notes.yes': 'Yes',
      'ui.notes.no': 'No',
      'ui.notes.notePlaceholder': 'Special assembly note...',
      'ui.notes.emptyWires': 'No wire connection has been defined yet (Block Diagram page).'
    }
  };

  let REGISTERED = false;
  function ensureRegistered() {
    if (REGISTERED || typeof window === 'undefined' || !window.HI18n) return;
    HI18n.register(TEXT);
    REGISTERED = true;
  }

  /* Yedek arama. Yer tutucular ({ad}) HI18n ile aynı biçimde doldurulur;
     iç içe metin ve $join bu panellerde kullanılmıyor, o yüzden desteklenmez. */
  function localText(key, lang, vars) {
    const map = TEXT[lang] || TEXT.tr;
    const tpl = Object.prototype.hasOwnProperty.call(map, key) ? map[key]
      : (Object.prototype.hasOwnProperty.call(TEXT.tr, key) ? TEXT.tr[key] : key);
    if (!vars) return tpl;
    return String(tpl).replace(/\{([A-Za-z0-9_]+)\}/g, (m, n) =>
      (Object.prototype.hasOwnProperty.call(vars, n) ? String(vars[n] == null ? '' : vars[n]) : m));
  }

  /* ARAYÜZ metni — dil sorulmaz (core/i18n.js bölüm 1). */
  function T(key, vars) {
    if (typeof window !== 'undefined' && window.HI18n) {
      ensureRegistered();
      return HI18n.t(key, vars);
    }
    return localText(key, 'tr', vars);
  }

  ensureRegistered();

  function h(tag, cls, text) {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }

  function render() {
    const state = getState();
    container.innerHTML = '';

    const header = h('div', 'panel-header');
    const left = h('div');
    left.appendChild(h('h2', null, T('ui.notes.title')));
    left.appendChild(h('div', 'panel-sub', T('ui.notes.sub')));
    header.appendChild(left);

    const actions = h('div', 'panel-actions');
    const addBtn = h('button', 'tbtn', T('ui.notes.addStep'));
    addBtn.addEventListener('click', () => {
      state.assemblySteps.push({ id: HSchema.nextId('step'), order: state.assemblySteps.length + 1, text: '' });
      onChange('adim-ekle');
    });
    actions.appendChild(addBtn);
    header.appendChild(actions);
    container.appendChild(header);

    container.appendChild(h('div', 'section-title', T('ui.notes.stepsTitle')));

    const list = h('div', 'steps-list');
    state.assemblySteps.forEach((step, idx) => {
      const row = h('div', 'step-row');
      row.appendChild(h('div', 'step-num', String(idx + 1)));

      const ta = document.createElement('textarea');
      /* step.text KULLANICI VERİSİDİR: olduğu gibi basılır, çeviriye girmez. */
      ta.value = step.text;
      ta.placeholder = T('ui.notes.stepPlaceholder');
      ta.addEventListener('input', () => { step.text = ta.value; onEdit('adim'); });
      row.appendChild(ta);

      const btns = h('div');
      btns.style.cssText = 'display:flex;flex-direction:column;gap:3px';
      const mk = (label, title, fn) => {
        const b = h('button', 'row-del-btn', label);
        b.title = title;
        b.style.background = 'var(--node-title)';
        b.addEventListener('click', fn);
        return b;
      };
      btns.appendChild(mk('↑', T('ui.notes.moveUp'), () => {
        if (idx > 0) {
          const t = state.assemblySteps[idx - 1];
          state.assemblySteps[idx - 1] = step; state.assemblySteps[idx] = t;
          onChange('adim-sirala');
        }
      }));
      btns.appendChild(mk('↓', T('ui.notes.moveDown'), () => {
        if (idx < state.assemblySteps.length - 1) {
          const t = state.assemblySteps[idx + 1];
          state.assemblySteps[idx + 1] = step; state.assemblySteps[idx] = t;
          onChange('adim-sirala');
        }
      }));
      const del = h('button', 'row-del-btn', '✕');
      del.title = T('ui.notes.delete');
      del.addEventListener('click', () => {
        state.assemblySteps = state.assemblySteps.filter((s) => s.id !== step.id);
        onChange('adim-sil');
      });
      btns.appendChild(del);
      row.appendChild(btns);
      list.appendChild(row);
    });
    if (!state.assemblySteps.length) list.appendChild(h('div', 'empty-note', T('ui.notes.emptySteps')));
    container.appendChild(list);

    /* Ekranda tüm kablolar listelenir (not girebilmek için gerekli); PDF'e
     * yalnızca doldurulmuş notlar basılır — boş satırlar bağlantı listesinin
     * ikinci bir kopyasına dönüşüyordu. Kullanıcı bunu bilsin diye başlıkta
     * belirtilir. */
    container.appendChild(h('div', 'section-title', T('ui.notes.wireTitle')));

    const table = document.createElement('table');
    table.className = 'data-table';
    const thead = document.createElement('tr');
    ['ui.notes.col.label', 'ui.notes.col.endA', 'ui.notes.col.endB', 'ui.notes.col.cableType',
      'ui.notes.col.awg', 'ui.notes.col.color', 'ui.notes.col.shield', 'ui.notes.col.note'].forEach((k) => {
      const th = document.createElement('th'); th.textContent = T(k); thead.appendChild(th);
    });
    table.appendChild(thead);

    state.wires.forEach((w) => {
      const a = HSchema.endpointInfo(state, w.endA);
      const b = HSchema.endpointInfo(state, w.endB);
      const color = HSchema.wireColor(state, w);
      const tr = document.createElement('tr');

      const tdLabel = document.createElement('td');
      /* Bağlantı adı, uç adları, kablo tipi ve AWG: proje / katalog verisi.
         Hiçbiri çeviriden geçmez — kablo etiketiyle ve test cihazının nokta
         listesiyle birebir tutmak zorundadır. */
      tdLabel.textContent = HSchema.computeWireLabel(state, w);
      tdLabel.style.fontWeight = '600';
      tr.appendChild(tdLabel);

      [a.label, b.label, HSchema.labelOf(HSchema.CABLE_TYPES, w.cableType), HSchema.wireAwg(state, w)].forEach((v) => {
        const td = document.createElement('td'); td.textContent = v; tr.appendChild(td);
      });

      const tdColor = document.createElement('td');
      if (color.base) {
        const sw = h('span');
        const st = HColors.stripeHexOf(color);
        sw.style.cssText = 'display:inline-block;width:11px;height:11px;border-radius:2px;margin-right:6px;vertical-align:-1px;border:1px solid var(--border-strong);background:'
          + (st ? 'repeating-linear-gradient(60deg,' + HColors.hexOf(color.base) + ' 0 4px,' + st + ' 4px 7px)' : HColors.hexOf(color.base));
        tdColor.appendChild(sw);
      }
      /* Renk KODU (BK/WH/RD…) katalog verisidir; çevrilmez. */
      tdColor.appendChild(document.createTextNode(HColors.codeLabel(color) || '—'));
      tr.appendChild(tdColor);

      const tdShield = document.createElement('td');
      tdShield.textContent = w.shielded ? T('ui.notes.yes') : T('ui.notes.no');
      tr.appendChild(tdShield);

      const tdNote = document.createElement('td');
      const ta = document.createElement('textarea');
      /* w.notes KULLANICI VERİSİDİR (imalat notu): aynen durur. */
      ta.value = w.notes || '';
      ta.placeholder = T('ui.notes.notePlaceholder');
      ta.addEventListener('input', () => { w.notes = ta.value; onEdit('kablo-not'); });
      tdNote.appendChild(ta);
      tr.appendChild(tdNote);

      table.appendChild(tr);
    });
    container.appendChild(table);

    if (!state.wires.length) {
      container.appendChild(h('div', 'empty-note', T('ui.notes.emptyWires')));
    }
  }

  function init(opts) {
    container = opts.container;
    getState = opts.getState;
    onChange = opts.onChange;
    onEdit = opts.onEdit || opts.onChange;
  }

  /* Arayüz dili değişince panel yeniden çizilir. app.js bu turda dile hiç
     dokunmuyor (başka ajanın dosyası), bu yüzden her panel kendi aboneliğini
     kendisi kurar; kabuk sonradan genel bir yeniden çizim eklerse bu abonelik
     zararsız biçimde ikinci kez çizer, eksik çizmez. */
  if (typeof window !== 'undefined' && window.HI18n && HI18n.onUiLangChange) {
    HI18n.onUiLangChange(() => {
      if (!container) return;
      try { render(); } catch (e) { /* yoksay: dil değişimi paneli çökertmemeli */ }
    });
  }

  window.HNotes = { init, render };
})();
