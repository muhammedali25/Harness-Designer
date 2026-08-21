/* Harness Designer - Test Planı sayfası */
(function () {
  let container, getState, onChange, onEdit;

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
    i.addEventListener('input', () => onInput(i.value));
    td.appendChild(i);
    return td;
  }

  function toCsv(state) {
    const head = ['#', 'Bağlantı / Ağ', 'Test Adı', 'Prosedür', 'Ekipman', 'Beklenen Sonuç'];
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
    left.appendChild(h('h2', null, 'Test Planı'));
    left.appendChild(h('div', 'panel-sub', state.testPlan.length + ' test adımı'));
    header.appendChild(left);

    const actions = h('div', 'panel-actions');
    const syncBtn = h('button', 'tbtn', '⟳ Diyagramdan Öner');
    syncBtn.addEventListener('click', () => { HDerive.syncTestPlan(state); onChange('test-sync'); });
    const addBtn = h('button', 'tbtn', '＋ Manuel Test');
    addBtn.addEventListener('click', () => {
      state.testPlan.push({
        id: HSchema.nextId('test'), auto: false, locked: true, wireId: null,
        netLabel: 'GENEL', testName: '', procedure: '', equipment: '', expectedResult: ''
      });
      onChange('test-ekle');
    });
    const csvBtn = h('button', 'tbtn', '⤓ CSV');
    csvBtn.addEventListener('click', () => {
      const blob = new Blob([toCsv(state)], { type: 'text/csv;charset=utf-8' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = (state.meta.drawingNumber || 'harness').replace(/[^a-z0-9\-_]+/gi, '_') + '_TestPlani.csv';
      a.click();
      if (window.HApp) HApp.toast('Test planı, CSV olarak indirildi.');
    });
    actions.appendChild(syncBtn); actions.appendChild(addBtn); actions.appendChild(csvBtn);
    header.appendChild(actions);
    container.appendChild(header);

    container.appendChild(h('div', 'panel-hint',
      'Testler kablo tipine göre otomatik önerilir: koaksiyel hatlar için VSWR/empedans, ekranlı kablolar için ekran sürekliliği, ' +
      'bükümlü çiftler için büküm adımı, ek noktaları için çekme testi, kutuplu elemanlar için yön doğrulama. ' +
      'Kilitli satırlar senkronizasyondan etkilenmez.'));

    const table = document.createElement('table');
    table.className = 'data-table';
    const thead = document.createElement('tr');
    ['#', 'Bağlantı / Ağ', 'Test Adı', 'Prosedür', 'Ekipman', 'Beklenen Sonuç', 'Durum', ''].forEach((t) => {
      const th = document.createElement('th'); th.textContent = t; thead.appendChild(th);
    });
    table.appendChild(thead);

    state.testPlan.forEach((r, idx) => {
      const tr = document.createElement('tr');
      const tdIdx = document.createElement('td'); tdIdx.textContent = idx + 1;
      tr.appendChild(tdIdx);
      tr.appendChild(cell(r.netLabel, (v) => { r.netLabel = v; onEdit('test'); }));
      tr.appendChild(cell(r.testName, (v) => { r.testName = v; onEdit('test'); }));
      tr.appendChild(cell(r.procedure, (v) => { r.procedure = v; onEdit('test'); }, true));
      tr.appendChild(cell(r.equipment, (v) => { r.equipment = v; onEdit('test'); }));
      tr.appendChild(cell(r.expectedResult, (v) => { r.expectedResult = v; onEdit('test'); }, true));

      const tdStatus = document.createElement('td');
      const chip = h('span', 'lock-chip' + (r.locked ? ' locked' : ''), r.locked ? 'Kilitli' : (r.auto ? 'Oto' : 'Manuel'));
      chip.title = 'Kilit durumunu değiştirmek için tıklayın';
      chip.addEventListener('click', () => { r.locked = !r.locked; onChange('test-kilit'); });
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
      container.appendChild(h('div', 'empty-note',
        'Test planı boş. "Diyagramdan Öner" ile kablo tipine göre test önerileri oluşturabilirsiniz.'));
    }
  }

  function init(opts) {
    container = opts.container;
    getState = opts.getState;
    onChange = opts.onChange;
    onEdit = opts.onEdit || opts.onChange;
  }

  window.HTestPlan = { init, render, toCsv };
})();
