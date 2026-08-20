/* Harness Designer - Montaj ve entegrasyon notları sayfası */
(function () {
  let container, getState, onChange, onEdit;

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
    left.appendChild(h('h2', null, 'Montaj ve Entegrasyon Notları'));
    left.appendChild(h('div', 'panel-sub', 'Genel montajcı talimatları ve bağlantı bazlı özel notlar'));
    header.appendChild(left);

    const actions = h('div', 'panel-actions');
    const addBtn = h('button', 'tbtn', '＋ Genel Adım Ekle');
    addBtn.addEventListener('click', () => {
      state.assemblySteps.push({ id: HSchema.nextId('step'), order: state.assemblySteps.length + 1, text: '' });
      onChange('adim-ekle');
    });
    actions.appendChild(addBtn);
    header.appendChild(actions);
    container.appendChild(header);

    container.appendChild(h('div', 'section-title', 'Genel Montajcı Talimatları'));

    const list = h('div', 'steps-list');
    state.assemblySteps.forEach((step, idx) => {
      const row = h('div', 'step-row');
      row.appendChild(h('div', 'step-num', String(idx + 1)));

      const ta = document.createElement('textarea');
      ta.value = step.text;
      ta.placeholder = 'Montaj adımını yazın...';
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
      btns.appendChild(mk('↑', 'Yukarı taşı', () => {
        if (idx > 0) {
          const t = state.assemblySteps[idx - 1];
          state.assemblySteps[idx - 1] = step; state.assemblySteps[idx] = t;
          onChange('adim-sirala');
        }
      }));
      btns.appendChild(mk('↓', 'Aşağı taşı', () => {
        if (idx < state.assemblySteps.length - 1) {
          const t = state.assemblySteps[idx + 1];
          state.assemblySteps[idx + 1] = step; state.assemblySteps[idx] = t;
          onChange('adim-sirala');
        }
      }));
      const del = h('button', 'row-del-btn', '✕');
      del.title = 'Sil';
      del.addEventListener('click', () => {
        state.assemblySteps = state.assemblySteps.filter((s) => s.id !== step.id);
        onChange('adim-sil');
      });
      btns.appendChild(del);
      row.appendChild(btns);
      list.appendChild(row);
    });
    if (!state.assemblySteps.length) list.appendChild(h('div', 'empty-note', 'Henüz genel montaj adımı eklenmedi.'));
    container.appendChild(list);

    /* Ekranda tüm kablolar listelenir (not girebilmek için gerekli); PDF'e
     * yalnızca doldurulmuş notlar basılır — boş satırlar bağlantı listesinin
     * ikinci bir kopyasına dönüşüyordu. Kullanıcı bunu bilsin diye başlıkta
     * belirtilir. */
    container.appendChild(h('div', 'section-title',
      'Bağlantı Bazlı Özel Notlar (otomatik listelenir — PDF\'e yalnız dolu notlar basılır)'));

    const table = document.createElement('table');
    table.className = 'data-table';
    const thead = document.createElement('tr');
    ['Bağlantı Adı', 'Uç A', 'Uç B', 'Kablo Tipi', 'AWG', 'Renk', 'Ekran', 'Montaj / Özel Notu'].forEach((t) => {
      const th = document.createElement('th'); th.textContent = t; thead.appendChild(th);
    });
    table.appendChild(thead);

    state.wires.forEach((w) => {
      const a = HSchema.endpointInfo(state, w.endA);
      const b = HSchema.endpointInfo(state, w.endB);
      const color = HSchema.wireColor(state, w);
      const tr = document.createElement('tr');

      const tdLabel = document.createElement('td');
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
      tdColor.appendChild(document.createTextNode(HColors.codeLabel(color) || '—'));
      tr.appendChild(tdColor);

      const tdShield = document.createElement('td');
      tdShield.textContent = w.shielded ? 'Evet' : 'Hayır';
      tr.appendChild(tdShield);

      const tdNote = document.createElement('td');
      const ta = document.createElement('textarea');
      ta.value = w.notes || '';
      ta.placeholder = 'Özel montaj notu...';
      ta.addEventListener('input', () => { w.notes = ta.value; onEdit('kablo-not'); });
      tdNote.appendChild(ta);
      tr.appendChild(tdNote);

      table.appendChild(tr);
    });
    container.appendChild(table);

    if (!state.wires.length) {
      container.appendChild(h('div', 'empty-note', 'Henüz kablo bağlantısı tanımlanmadı (Blok Şema sayfası).'));
    }
  }

  function init(opts) {
    container = opts.container;
    getState = opts.getState;
    onChange = opts.onChange;
    onEdit = opts.onEdit || opts.onChange;
  }

  window.HNotes = { init, render };
})();
