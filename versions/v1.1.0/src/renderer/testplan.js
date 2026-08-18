/* Harness Designer - Page 4: Test plan */
(function () {
  let container, getState, onChange, onEdit;

  function textCell(value, onInput, big) {
    const td = document.createElement('td');
    const i = document.createElement(big ? 'textarea' : 'input');
    if (!big) i.type = 'text';
    i.value = value || '';
    i.addEventListener('input', () => onInput(i.value));
    td.appendChild(i);
    return td;
  }

  function render() {
    const state = getState();
    container.innerHTML = '';

    const header = document.createElement('div'); header.className = 'panel-header';
    header.innerHTML = '<h2>4. Test Plani</h2>';
    const actions = document.createElement('div'); actions.className = 'panel-actions';
    const syncBtn = document.createElement('button'); syncBtn.textContent = 'Diyagramdan Otomatik Oner';
    syncBtn.addEventListener('click', () => { HState.syncAutoTestPlan(state); onChange(); render(); });
    const addBtn = document.createElement('button'); addBtn.textContent = '+ Manuel Test Ekle';
    addBtn.addEventListener('click', () => {
      state.testPlan.push({ id: HState.nextId('test'), auto: false, locked: true, wireId: null, netLabel: 'GENEL', testName: '', procedure: '', equipment: '', expectedResult: '' });
      onChange(); render();
    });
    actions.appendChild(syncBtn); actions.appendChild(addBtn);
    header.appendChild(actions);
    container.appendChild(header);

    const hint = document.createElement('div'); hint.style.fontSize = '11px'; hint.style.color = '#5a6b7a'; hint.style.margin = '-4px 0 12px';
    hint.textContent = 'Kablo tipine gore (RF/Coax, Twisted Pair, Ekranli vb.) test onerileri otomatik olusturulur; RF hatlari icin VSWR/empedans testi otomatik eklenir. Kilitli satirlar senkronizasyondan etkilenmez.';
    container.appendChild(hint);

    const table = document.createElement('table'); table.className = 'data-table';
    const thead = document.createElement('tr');
    ['#', 'Baglanti / Ag', 'Test Adi', 'Prosedur', 'Ekipman', 'Beklenen Sonuc', 'Durum', ''].forEach((t) => {
      const th = document.createElement('th'); th.textContent = t; thead.appendChild(th);
    });
    table.appendChild(thead);

    state.testPlan.forEach((row, idx) => {
      const tr = document.createElement('tr');
      const tdIdx = document.createElement('td'); tdIdx.textContent = idx + 1;
      tr.appendChild(tdIdx);
      tr.appendChild(textCell(row.netLabel, (v) => { row.netLabel = v; onEdit(); }));
      tr.appendChild(textCell(row.testName, (v) => { row.testName = v; onEdit(); }));
      tr.appendChild(textCell(row.procedure, (v) => { row.procedure = v; onEdit(); }, true));
      tr.appendChild(textCell(row.equipment, (v) => { row.equipment = v; onEdit(); }));
      tr.appendChild(textCell(row.expectedResult, (v) => { row.expectedResult = v; onEdit(); }, true));

      const tdStatus = document.createElement('td');
      const chip = document.createElement('span');
      chip.className = 'lock-chip' + (row.locked ? ' locked' : '');
      chip.textContent = row.locked ? 'Kilitli' : (row.auto ? 'Oto' : 'Manuel');
      chip.title = 'Kilit durumunu degistirmek icin tiklayin';
      chip.addEventListener('click', () => { row.locked = !row.locked; onChange(); render(); });
      tdStatus.appendChild(chip);
      tr.appendChild(tdStatus);

      const tdDel = document.createElement('td');
      const del = document.createElement('button'); del.className = 'row-del-btn'; del.textContent = '✕';
      del.addEventListener('click', () => { state.testPlan = state.testPlan.filter((r) => r.id !== row.id); onChange(); render(); });
      tdDel.appendChild(del);
      tr.appendChild(tdDel);

      table.appendChild(tr);
    });
    container.appendChild(table);

    if (!state.testPlan.length) {
      const empty = document.createElement('div'); empty.style.padding = '14px'; empty.style.color = '#8a97a3'; empty.style.fontSize = '12px';
      empty.textContent = 'Test plani bos. "Diyagramdan Otomatik Oner" ile kablo tipine gore test onerileri olusturabilirsiniz.';
      container.appendChild(empty);
    }
  }

  function init(opts) {
    container = opts.container;
    getState = opts.getState;
    onChange = opts.onChange;
    onEdit = opts.onEdit || opts.onChange;
  }

  window.HTestPlan = { init, render };
})();
