/* Harness Designer - Malzeme Listesi (BOM) sayfası */
(function () {
  let container, getState, onChange, onEdit;

  function h(tag, cls, text) {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }

  function cell(value, onInput, type) {
    const td = document.createElement('td');
    const i = document.createElement('input');
    i.type = type || 'text';
    i.value = value != null ? value : '';
    i.addEventListener('input', () => onInput(i.value));
    td.appendChild(i);
    return td;
  }

  function toCsv(state) {
    const head = ['#', 'Kalem', 'Ref Des', 'Parça No', 'EHSİM Stok No', 'Açıklama', 'Miktar', 'Birim', 'Üretici', 'Not'];
    const esc = (v) => '"' + String(v == null ? '' : v).replace(/"/g, '""') + '"';
    const lines = [head.map(esc).join(';')];
    state.bom.forEach((r, i) => {
      lines.push([i + 1, r.item, r.refDes, r.partNumber, r.ehsimStockNo, r.description, r.qty, r.unit, r.manufacturer, r.notes].map(esc).join(';'));
    });
    return '﻿' + lines.join('\r\n');
  }

  function render() {
    const state = getState();
    container.innerHTML = '';

    const header = h('div', 'panel-header');
    const left = h('div');
    left.appendChild(h('h2', null, 'Malzeme Listesi (BOM)'));
    left.appendChild(h('div', 'panel-sub', state.bom.length + ' kalem · toplam ' +
      state.bom.filter((r) => r.unit === 'adet').reduce((s, r) => s + (Number(r.qty) || 0), 0) + ' adet parça'));
    header.appendChild(left);

    const actions = h('div', 'panel-actions');
    const syncBtn = h('button', 'tbtn', '⟳ Diyagramdan Senkronize Et');
    syncBtn.addEventListener('click', () => { HDerive.syncBom(state); onChange('bom-sync'); });
    const addBtn = h('button', 'tbtn', '＋ Manuel Satır');
    addBtn.addEventListener('click', () => {
      state.bom.push({
        id: HSchema.nextId('bom'), auto: false, locked: true, item: '', refDes: '',
        partNumber: '', ehsimStockNo: '', description: '', qty: 1, unit: 'adet', manufacturer: '', notes: ''
      });
      onChange('bom-ekle');
    });
    const csvBtn = h('button', 'tbtn', '⤓ CSV');
    csvBtn.title = 'Malzeme listesini CSV olarak indir';
    csvBtn.addEventListener('click', () => {
      const blob = new Blob([toCsv(state)], { type: 'text/csv;charset=utf-8' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = (state.meta.drawingNumber || 'harness').replace(/[^a-z0-9\-_]+/gi, '_') + '_BOM.csv';
      a.click();
      if (window.HApp) HApp.toast('BOM, CSV olarak indirildi.');
    });
    actions.appendChild(syncBtn); actions.appendChild(addBtn); actions.appendChild(csvBtn);
    header.appendChild(actions);
    container.appendChild(header);

    container.appendChild(h('div', 'panel-hint',
      'Kilit açıkken (Oto) satırlar diyagramla otomatik güncellenir. Kilitli satırlar manuel düzenlemenizi korur ve senkronizasyondan etkilenmez. ' +
      'Durum rozetine tıklayarak kilidi değiştirebilirsiniz.'));

    const table = document.createElement('table');
    table.className = 'data-table';
    const thead = document.createElement('tr');
    ['#', 'Kalem', 'Ref Des', 'Parça No', 'EHSİM Stok No', 'Açıklama', 'Miktar', 'Birim', 'Üretici', 'Not', 'Durum', ''].forEach((t) => {
      const th = document.createElement('th'); th.textContent = t; thead.appendChild(th);
    });
    table.appendChild(thead);

    state.bom.forEach((r, idx) => {
      const tr = document.createElement('tr');
      const tdIdx = document.createElement('td'); tdIdx.textContent = idx + 1;
      tr.appendChild(tdIdx);
      tr.appendChild(cell(r.item, (v) => { r.item = v; onEdit('bom'); }));
      tr.appendChild(cell(r.refDes, (v) => { r.refDes = v; onEdit('bom'); }));
      tr.appendChild(cell(r.partNumber, (v) => { r.partNumber = v; onEdit('bom'); }));
      /* EHSİM stok numarası: manuel satırlarda da elle girilebilir. */
      tr.appendChild(cell(r.ehsimStockNo, (v) => { r.ehsimStockNo = v; onEdit('bom'); }));
      tr.appendChild(cell(r.description, (v) => { r.description = v; onEdit('bom'); }));
      tr.appendChild(cell(r.qty, (v) => { r.qty = v; onEdit('bom'); }, 'number'));
      tr.appendChild(cell(r.unit, (v) => { r.unit = v; onEdit('bom'); }));
      tr.appendChild(cell(r.manufacturer, (v) => { r.manufacturer = v; onEdit('bom'); }));
      tr.appendChild(cell(r.notes, (v) => { r.notes = v; onEdit('bom'); }));

      const tdStatus = document.createElement('td');
      const chip = h('span', 'lock-chip' + (r.locked ? ' locked' : ''), r.locked ? 'Kilitli' : (r.auto ? 'Oto' : 'Manuel'));
      chip.title = 'Kilit durumunu değiştirmek için tıklayın';
      chip.addEventListener('click', () => { r.locked = !r.locked; onChange('bom-kilit'); });
      tdStatus.appendChild(chip);
      tr.appendChild(tdStatus);

      const tdDel = document.createElement('td');
      const del = h('button', 'row-del-btn', '✕');
      del.addEventListener('click', () => {
        state.bom = state.bom.filter((x) => x.id !== r.id);
        onChange('bom-sil');
      });
      tdDel.appendChild(del);
      tr.appendChild(tdDel);

      table.appendChild(tr);
    });
    container.appendChild(table);

    if (!state.bom.length) {
      container.appendChild(h('div', 'empty-note',
        'BOM boş. "Diyagramdan Senkronize Et" ile konektör, kontak, aksesuar, terminal, eleman ve kablo listesini otomatik oluşturabilirsiniz.'));
    }
  }

  function init(opts) {
    container = opts.container;
    getState = opts.getState;
    onChange = opts.onChange;
    onEdit = opts.onEdit || opts.onChange;
  }

  window.HBom = { init, render, toCsv };
})();
