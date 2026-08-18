/* Harness Designer - Page 2: assembly / integration notes */
(function () {
  let container, getState, onChange, onEdit;

  function render() {
    const state = getState();
    container.innerHTML = '';

    const header = document.createElement('div'); header.className = 'panel-header';
    header.innerHTML = '<h2>2. Montaj ve Entegrasyon Notlari</h2>';
    const actions = document.createElement('div'); actions.className = 'panel-actions';
    const addBtn = document.createElement('button'); addBtn.textContent = '+ Genel Adim Ekle';
    addBtn.addEventListener('click', () => {
      state.assemblySteps.push({ id: HState.nextId('step'), order: state.assemblySteps.length + 1, text: '' });
      onChange(); render();
    });
    actions.appendChild(addBtn);
    header.appendChild(actions);
    container.appendChild(header);

    const secTitle1 = document.createElement('div'); secTitle1.className = 'section-title'; secTitle1.textContent = 'Genel Montajci Talimatlari';
    container.appendChild(secTitle1);

    const list = document.createElement('div'); list.className = 'steps-list';
    state.assemblySteps.forEach((step, idx) => {
      const row = document.createElement('div'); row.className = 'step-row';
      const num = document.createElement('div'); num.className = 'step-num'; num.textContent = idx + 1;
      const ta = document.createElement('textarea');
      ta.value = step.text;
      ta.placeholder = 'Montaj adimini yazin...';
      ta.addEventListener('input', () => { step.text = ta.value; onEdit(); });

      const btns = document.createElement('div'); btns.style.display = 'flex'; btns.style.flexDirection = 'column'; btns.style.gap = '3px';
      const up = document.createElement('button'); up.textContent = '↑'; up.className = 'row-del-btn'; up.style.background = '#2c3e50';
      up.addEventListener('click', () => { if (idx > 0) { const t = state.assemblySteps[idx - 1]; state.assemblySteps[idx - 1] = step; state.assemblySteps[idx] = t; onChange(); render(); } });
      const down = document.createElement('button'); down.textContent = '↓'; down.className = 'row-del-btn'; down.style.background = '#2c3e50';
      down.addEventListener('click', () => { if (idx < state.assemblySteps.length - 1) { const t = state.assemblySteps[idx + 1]; state.assemblySteps[idx + 1] = step; state.assemblySteps[idx] = t; onChange(); render(); } });
      const del = document.createElement('button'); del.textContent = '✕'; del.className = 'row-del-btn';
      del.addEventListener('click', () => { state.assemblySteps = state.assemblySteps.filter((s) => s.id !== step.id); onChange(); render(); });
      btns.appendChild(up); btns.appendChild(down); btns.appendChild(del);

      row.appendChild(num); row.appendChild(ta); row.appendChild(btns);
      list.appendChild(row);
    });
    if (!state.assemblySteps.length) {
      const empty = document.createElement('div'); empty.style.padding = '14px'; empty.style.color = '#8a97a3'; empty.style.fontSize = '12px';
      empty.textContent = 'Henuz genel montaj adimi eklenmedi.';
      list.appendChild(empty);
    }
    container.appendChild(list);

    const secTitle2 = document.createElement('div'); secTitle2.className = 'section-title'; secTitle2.textContent = 'Baglanti Bazli Ozel Notlar (otomatik listelenir)';
    container.appendChild(secTitle2);

    const table = document.createElement('table'); table.className = 'data-table';
    const thead = document.createElement('tr');
    ['Baglanti Adi', 'Uc A', 'Uc B', 'Kablo Tipi', 'Ekranli', 'Montaj / Ozel Notu'].forEach((t) => {
      const th = document.createElement('th'); th.textContent = t; thead.appendChild(th);
    });
    table.appendChild(thead);

    state.wires.forEach((w) => {
      const a = HState.endpointInfo(state, w.endA);
      const b = HState.endpointInfo(state, w.endB);
      const tr = document.createElement('tr');
      const tdLabel = document.createElement('td'); tdLabel.textContent = HState.computeWireLabel(state, w); tdLabel.style.fontWeight = '600';
      const tdA = document.createElement('td'); tdA.textContent = a.label;
      const tdB = document.createElement('td'); tdB.textContent = b.label;
      const tdType = document.createElement('td'); tdType.textContent = w.cableType;
      const tdShield = document.createElement('td'); tdShield.textContent = w.shielded ? 'Evet' : 'Hayir';
      const tdNote = document.createElement('td');
      const ta = document.createElement('textarea'); ta.value = w.notes || ''; ta.placeholder = 'Ozel montaj notu...';
      ta.addEventListener('input', () => { w.notes = ta.value; onEdit(); });
      tdNote.appendChild(ta);
      tr.appendChild(tdLabel); tr.appendChild(tdA); tr.appendChild(tdB); tr.appendChild(tdType); tr.appendChild(tdShield); tr.appendChild(tdNote);
      table.appendChild(tr);
    });
    container.appendChild(table);

    if (!state.wires.length) {
      const empty = document.createElement('div'); empty.style.padding = '14px'; empty.style.color = '#8a97a3'; empty.style.fontSize = '12px';
      empty.textContent = 'Henuz kablo baglantisi tanimlanmadi (Sayfa 1 - Diyagram).';
      container.appendChild(empty);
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
