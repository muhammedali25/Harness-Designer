/* Harness Designer - Page 3: Bill of Materials */
(function () {
  let container, getState, onChange, onEdit;

  function textCell(value, onInput) {
    const td = document.createElement('td');
    const i = document.createElement('input'); i.type = 'text'; i.value = value || '';
    i.addEventListener('input', () => onInput(i.value));
    td.appendChild(i);
    return td;
  }

  function numCell(value, onInput) {
    const td = document.createElement('td');
    const i = document.createElement('input'); i.type = 'number'; i.value = value != null ? value : '';
    i.addEventListener('input', () => onInput(i.value));
    td.appendChild(i);
    return td;
  }

  function render() {
    const state = getState();
    container.innerHTML = '';

    const header = document.createElement('div'); header.className = 'panel-header';
    header.innerHTML = '<h2>3. Malzeme Listesi (BOM)</h2>';
    const actions = document.createElement('div'); actions.className = 'panel-actions';
    const syncBtn = document.createElement('button'); syncBtn.textContent = 'Diyagramdan Otomatik Senkronize Et';
    syncBtn.addEventListener('click', () => { HState.syncAutoBom(state); onChange(); render(); });
    const addBtn = document.createElement('button'); addBtn.textContent = '+ Manuel Satir Ekle';
    addBtn.addEventListener('click', () => {
      state.bom.push({ id: HState.nextId('bom'), auto: false, locked: true, item: '', refDes: '', partNumber: '', description: '', qty: 1, unit: 'adet', manufacturer: '', notes: '' });
      onChange(); render();
    });
    actions.appendChild(syncBtn); actions.appendChild(addBtn);
    header.appendChild(actions);
    container.appendChild(header);

    const hint = document.createElement('div'); hint.style.fontSize = '11px'; hint.style.color = '#5a6b7a'; hint.style.margin = '-4px 0 12px';
    hint.textContent = 'Kilit acikken (Oto) satirlar diyagramla otomatik guncellenir. Kilitli satirlar manuel duzenlemenizi korur ve senkronizasyondan etkilenmez.';
    container.appendChild(hint);

    const table = document.createElement('table'); table.className = 'data-table';
    const thead = document.createElement('tr');
    ['#', 'Kalem', 'Ref Des', 'Parca No', 'Aciklama', 'Miktar', 'Birim', 'Uretici', 'Not', 'Durum', ''].forEach((t) => {
      const th = document.createElement('th'); th.textContent = t; thead.appendChild(th);
    });
    table.appendChild(thead);

    state.bom.forEach((row, idx) => {
      const tr = document.createElement('tr');
      const tdIdx = document.createElement('td'); tdIdx.textContent = idx + 1;
      tr.appendChild(tdIdx);
      tr.appendChild(textCell(row.item, (v) => { row.item = v; onEdit(); }));
      tr.appendChild(textCell(row.refDes, (v) => { row.refDes = v; onEdit(); }));
      tr.appendChild(textCell(row.partNumber, (v) => { row.partNumber = v; onEdit(); }));
      tr.appendChild(textCell(row.description, (v) => { row.description = v; onEdit(); }));
      tr.appendChild(numCell(row.qty, (v) => { row.qty = v; onEdit(); }));
      tr.appendChild(textCell(row.unit, (v) => { row.unit = v; onEdit(); }));
      tr.appendChild(textCell(row.manufacturer, (v) => { row.manufacturer = v; onEdit(); }));
      tr.appendChild(textCell(row.notes, (v) => { row.notes = v; onEdit(); }));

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
      del.addEventListener('click', () => { state.bom = state.bom.filter((r) => r.id !== row.id); onChange(); render(); });
      tdDel.appendChild(del);
      tr.appendChild(tdDel);

      table.appendChild(tr);
    });
    container.appendChild(table);

    if (!state.bom.length) {
      const empty = document.createElement('div'); empty.style.padding = '14px'; empty.style.color = '#8a97a3'; empty.style.fontSize = '12px';
      empty.textContent = 'BOM bos. "Diyagramdan Otomatik Senkronize Et" ile konektor/kablo listesini olusturabilirsiniz.';
      container.appendChild(empty);
    }
  }

  function init(opts) {
    container = opts.container;
    getState = opts.getState;
    onChange = opts.onChange;
    onEdit = opts.onEdit || opts.onChange;
  }

  window.HBom = { init, render };
})();
