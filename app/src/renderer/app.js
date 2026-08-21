/* Harness Designer - uygulama başlatma ve genel kabuk */
(function () {
  let currentState = HSchema.createEmpty();
  let currentFilePath = null;
  let dirty = false;
  let activeTab = 'diagram';

  const isElectron = !!(window.harnessAPI);

  function getState() { return currentState; }

  /* ================= Bildirim ================= */

  function toast(message, kind, ms) {
    const host = document.getElementById('toastHost');
    if (!host) return;
    const el = document.createElement('div');
    el.className = 'toast' + (kind ? ' ' + kind : '');
    el.textContent = message;
    host.appendChild(el);
    setTimeout(() => {
      el.classList.add('out');
      setTimeout(() => el.remove(), 240);
    }, ms || 2800);
  }

  /* ================= Durum çubuğu ================= */

  function setStatus(text) {
    const el = document.getElementById('statusText');
    if (el) el.textContent = text;
  }

  function refreshStats() {
    const s = currentState;
    const el = document.getElementById('statsText');
    if (!el) return;
    const totalMm = s.wires.reduce((a, w) => a + (Number(w.lengthMm) || 0), 0);
    el.textContent = s.connectors.length + ' konektör · ' + s.wires.length + ' kablo · ' +
      s.terminals.length + ' terminal · ' + s.nodes.length + ' nokta · ' +
      s.components.length + ' eleman · toplam ' + totalMm + ' mm';
  }

  function refreshDirtyIndicator() {
    const dot = document.getElementById('dirtyDot');
    const txt = document.getElementById('dirtyText');
    if (dot) dot.classList.toggle('dirty', dirty);
    if (txt) txt.textContent = dirty ? 'Kaydedilmemiş değişiklik' : (currentFilePath ? 'Kaydedildi' : 'Kaydedilmedi');
  }

  /* Kanvas uyarı rozetleri DRC sonucunu önbelleğe alır. Önbellek kendi ucuz
   * imzasıyla da korunuyor; burada her durum değişikliğinde açıkça
   * geçersizleştirilmesi ikinci güvence — imzanın gözden kaçırdığı bir alan
   * düzenlense bile rozetler bayat kalmaz. */
  function invalidateDrcBadges() {
    if (window.HDiagram && HDiagram.invalidateWarnings) HDiagram.invalidateWarnings();
  }

  function markDirty() {
    invalidateDrcBadges();
    dirty = true;
    if (isElectron) window.harnessAPI.setDirty(true);
    refreshDirtyIndicator();
  }

  function clearDirty() {
    invalidateDrcBadges();
    dirty = false;
    if (isElectron) window.harnessAPI.setDirty(false);
    refreshDirtyIndicator();
  }

  /* ================= Değişiklik akışı ================= */

  /* Yapısal değişiklik: geçmişe kaydet + aktif sekmeyi yeniden çiz. */
  function onChange(label) {
    markDirty();
    HHistory.commit(label || 'duzenle');
    renderActiveTab();
    refreshStats();
  }

  /* Alan düzenlemesi: geçmişe kaydet ama tam yeniden çizim yapma. */
  function onEdit(label) {
    markDirty();
    HHistory.commit(label || 'alan');
    refreshStats();
  }

  function refreshHistoryButtons(st) {
    const u = document.getElementById('btnUndo');
    const r = document.getElementById('btnRedo');
    if (u) u.disabled = !st.canUndo;
    if (r) r.disabled = !st.canRedo;
  }

  /* ================= Sekmeler ================= */

  function moveTabIndicator() {
    const ind = document.getElementById('tabIndicator');
    const btn = document.querySelector('.tab-btn.active');
    if (!ind || !btn) return;
    ind.style.left = btn.offsetLeft + 'px';
    ind.style.width = btn.offsetWidth + 'px';
  }

  function switchTab(tabName) {
    activeTab = tabName;
    document.querySelectorAll('.tab-btn').forEach((b) => b.classList.toggle('active', b.dataset.tab === tabName));
    document.querySelectorAll('.tab-panel').forEach((p) => p.classList.toggle('active', p.id === 'tab-' + tabName));
    moveTabIndicator();
    renderActiveTab();
  }

  function renderAssembly() {
    const boxEl = document.getElementById('assemblyPanel');
    if (!boxEl) return;
    const res = HAssembly.build(currentState);

    let warn = '';
    (res.warnings || []).forEach((w) => {
      warn += '<div class="warn-banner"><span>⚠</span><span>' + escHtml(w) + '</span></div>';
    });

    let labelRows = res.labels.map((l) =>
      '<tr><td style="text-align:center;font-weight:700;width:38px">' + l.no + '</td><td>' + escHtml(l.text) + '</td></tr>').join('');
    if (!labelRows) labelRows = '<tr><td colspan="2" class="empty-note">—</td></tr>';

    boxEl.innerHTML = '<style>' + HAssembly.CSS + '</style>' + warn +
      '<div class="print-surface drawing-wrap">' + res.svg + '</div>' +
      '<div class="drawing-side">' +
      '  <div class="drawing-col"><table class="data-table"><thead><tr><th style="width:38px">NO</th><th>ETİKET AÇIKLAMASI</th></tr></thead><tbody>' + labelRows + '</tbody></table></div>' +
      '  <div class="drawing-col narrow print-surface drawing-wrap">' + HAssembly.buildCoveringGuide(currentState) + '</div>' +
      '</div>';
  }

  function renderWiring() {
    const boxEl = document.getElementById('wiringPanel');
    if (!boxEl) return;
    boxEl.innerHTML = '<style>' + HWireDrawing.CSS + '</style>' +
      '<div class="print-surface drawing-wrap">' + HWireDrawing.buildSvg(currentState) + '</div>';
  }

  /* Blok şema üstündeki kopuk demet şeridi.
   *
   * Kural: blok şemadaki tüm kablajlar tek bir demet oluşturmalıdır. Denetimin
   * kendisi HDrc'de (harness-split kuralı), özeti HDrcUi.splitSummary()'de.
   * Şerit yalnızca proje kopuksa görünür ve engelleyici değildir — henüz ana
   * demete bağlanmamış hazır kablaj takımı da bu şeridi gösterir. */
  function refreshSplitAlert() {
    const box = document.getElementById('diagramAlert');
    if (!box) return;
    const sum = (window.HDrcUi && HDrcUi.splitSummary) ? HDrcUi.splitSummary(currentState) : null;
    if (!sum || !sum.split) { box.style.display = 'none'; box.innerHTML = ''; return; }

    box.innerHTML = '';
    const banner = document.createElement('div');
    banner.className = 'warn-banner';
    const icon = document.createElement('span');
    icon.textContent = '⚠';
    const text = document.createElement('span');
    text.style.flex = '1';
    text.innerHTML = '<b>' + escHtml(sum.title) + '</b><br />' + escHtml(sum.text) +
      (sum.advice ? '<br />' + escHtml(sum.advice) : '');
    const btn = document.createElement('button');
    btn.className = 'tbtn';
    btn.textContent = 'Kural Denetimi';
    btn.title = 'Kopuk demetleri Kural Denetimi sayfasında görün';
    btn.addEventListener('click', () => switchTab('drc'));
    banner.appendChild(icon);
    banner.appendChild(text);
    banner.appendChild(btn);
    box.appendChild(banner);
    box.style.display = '';
  }

  function renderActiveTab() {
    refreshSplitAlert();
    if (activeTab === 'diagram') { HDiagram.render(); HDiagram.onShown(); }
    else if (activeTab === 'assembly') renderAssembly();
    else if (activeTab === 'wiring') renderWiring();
    else if (activeTab === 'faces') HFaces.render();
    else if (activeTab === 'crimp') HCrimp.render();
    else if (activeTab === 'drc') HDrcUi.render();
    else if (activeTab === 'notes') HNotes.render();
    else if (activeTab === 'bom') HBom.render();
    else if (activeTab === 'testplan') HTestPlan.render();
    else if (activeTab === 'cirris') HCirrisUi.render();
  }

  function renderAll() {
    refreshSplitAlert();
    HDiagram.render();
    renderAssembly();
    renderWiring();
    HFaces.render();
    HCrimp.render();
    HDrcUi.render();
    HNotes.render();
    HBom.render();
    HTestPlan.render();
    HCirrisUi.render();
    refreshStats();
  }

  function escHtml(v) {
    return String(v == null ? '' : v).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  }

  /* ================= Antet alanları ================= */

  const META_FIELD_MAP = {
    projectName: ['metaProjectName'],
    drawingNumber: ['metaDrawingNumber', 'metaDrawingNumber2'],
    revision: ['metaRevision', 'metaRevision2'],
    date: ['metaDate', 'metaDate2'],
    description: ['metaDescription'],
    partNumber: ['metaPartNumber'],
    ehsimPartNumber: ['metaEhsimPartNumber'],
    platform: ['metaPlatform'],
    sheetSize: ['metaSheetSize'],
    scale: ['metaScale'],
    cageCode: ['metaCageCode'],
    classification: ['metaClassification'],
    lengthTolerance: ['metaLengthTolerance'],
    drawnBy: ['metaDrawnBy'],
    designerName: ['metaDesignerName'],
    groupLeader: ['metaGroupLeader'],
    configuration: ['metaConfiguration'],
    quality: ['metaQuality'],
    projectManager: ['metaProjectManager']
  };

  /* Onay kutusu META_FIELD_MAP'e girmez: o harita `.value` okuyan metin
   * kutuları içindir, onay kutusunda `.checked` okunur. */
  function bindFormboardToggle() {
    const box = document.getElementById('metaIncludeFormboard');
    if (!box) return;
    box.addEventListener('change', () => {
      currentState.meta.includeFormboard = !!box.checked;
      onEdit('antet');
      setStatus(box.checked
        ? 'Formboard yaprakları PDF\'e eklenecek — belge gerçek ölçek nedeniyle uzayacaktır.'
        : 'Formboard yaprakları PDF\'e eklenmeyecek.');
    });
  }

  function bindMetaFields() {
    bindFormboardToggle();
    Object.keys(META_FIELD_MAP).forEach((key) => {
      META_FIELD_MAP[key].forEach((elId) => {
        const input = document.getElementById(elId);
        if (!input) return;
        input.addEventListener('input', () => {
          currentState.meta[key] = input.value;
          META_FIELD_MAP[key].forEach((otherId) => {
            if (otherId !== elId) {
              const other = document.getElementById(otherId);
              if (other) other.value = input.value;
            }
          });
          onEdit('antet');
        });
      });
    });
  }

  function refreshMetaFields() {
    Object.keys(META_FIELD_MAP).forEach((key) => {
      META_FIELD_MAP[key].forEach((elId) => {
        const input = document.getElementById(elId);
        if (input) input.value = currentState.meta[key] || '';
      });
    });
    const fb = document.getElementById('metaIncludeFormboard');
    if (fb) fb.checked = !!currentState.meta.includeFormboard;
  }

  function renderRevisionEditor() {
    const boxEl = document.getElementById('revisionEditor');
    boxEl.innerHTML = '';
    const table = document.createElement('table');
    table.className = 'mini-table';
    const head = document.createElement('tr');
    ['No', 'Tarih', 'B/S', 'Tr', 'Açıklama', ''].forEach((t) => {
      const th = document.createElement('th'); th.textContent = t; head.appendChild(th);
    });
    table.appendChild(head);

    currentState.revisionHistory.forEach((r) => {
      const tr = document.createElement('tr');
      [['no', 'text'], ['date', 'date'], ['bs', 'text'], ['tr', 'text'], ['description', 'text']].forEach(([key, type]) => {
        const td = document.createElement('td');
        const inp = document.createElement('input');
        inp.type = type; inp.value = r[key] || '';
        inp.addEventListener('input', () => { r[key] = inp.value; onEdit('revizyon'); });
        td.appendChild(inp); tr.appendChild(td);
      });
      const tdDel = document.createElement('td');
      const del = document.createElement('button');
      del.className = 'row-del-btn'; del.textContent = '✕';
      del.addEventListener('click', () => {
        currentState.revisionHistory = currentState.revisionHistory.filter((x) => x.id !== r.id);
        onEdit('revizyon-sil'); renderRevisionEditor();
      });
      tdDel.appendChild(del); tr.appendChild(tdDel);
      table.appendChild(tr);
    });
    boxEl.appendChild(table);
  }

  function renderMfgNotesEditor() {
    const boxEl = document.getElementById('mfgNotesEditor');
    boxEl.innerHTML = '';
    currentState.manufacturingNotes.forEach((note, idx) => {
      const row = document.createElement('div');
      row.className = 'note-row';
      const num = document.createElement('span');
      num.className = 'note-num'; num.textContent = idx + 1;
      const inp = document.createElement('input');
      inp.type = 'text'; inp.value = note;
      inp.addEventListener('input', () => { currentState.manufacturingNotes[idx] = inp.value; onEdit('imalat-not'); });
      const del = document.createElement('button');
      del.className = 'row-del-btn'; del.textContent = '✕';
      del.addEventListener('click', () => {
        currentState.manufacturingNotes.splice(idx, 1);
        onEdit('not-sil'); renderMfgNotesEditor();
      });
      row.appendChild(num); row.appendChild(inp); row.appendChild(del);
      boxEl.appendChild(row);
    });
  }

  /* ================= Kütüphane modalı ================= */

  function libSymbolPreview(symbolType) {
    const m = HSymbols.symbolMeta(symbolType);
    const pad = 6;
    const w = m.len + pad * 2, hh = m.h + pad * 2;
    return '<svg viewBox="' + (-m.len - pad) + ' ' + (-hh / 2) + ' ' + w + ' ' + hh + '" class="lib-sym">' + m.svg + '</svg>';
  }

  function renderLibList() {
    const boxEl = document.getElementById('libList');
    if (!boxEl) return;
    boxEl.innerHTML = '';
    HLibrary.all().forEach((e) => {
      const row = document.createElement('div');
      row.className = 'lib-row';
      row.innerHTML = libSymbolPreview(e.symbol) +
        '<span class="lib-name">' + escHtml(e.name) + '</span>' +
        '<span class="lib-mfr">' + escHtml(e.manufacturer || '') + '</span>' +
        '<span class="lib-pn">' + escHtml(e.partPattern || '') + '</span>' +
        '<span class="lib-tag ' + (e.custom ? 'user' : '') + '">' + (e.custom ? 'Kullanıcı' : 'Yerleşik') + '</span>';
      if (e.custom) {
        const del = document.createElement('button');
        del.className = 'row-del-btn'; del.textContent = '✕';
        del.addEventListener('click', () => { HLibrary.removeCustom(e.id); renderLibList(); toast('Kütüphane kaydı silindi.'); });
        row.appendChild(del);
      }
      boxEl.appendChild(row);
    });
  }

  function fillSelect(id, options, valueKey, labelKey) {
    const sel = document.getElementById(id);
    if (!sel) return;
    sel.innerHTML = '';
    options.forEach((o) => {
      const opt = document.createElement('option');
      if (typeof o === 'string') { opt.value = o; opt.textContent = o; }
      else { opt.value = o[valueKey || 'id']; opt.textContent = o[labelKey || 'tr']; }
      sel.appendChild(opt);
    });
  }

  function initLibModal() {
    fillSelect('libSymbol', Object.keys(HSymbols.SYMBOLS)
      .filter((k) => HSymbols.SYMBOLS[k].group === 'Konektör')
      .map((k) => ({ id: k, tr: HSymbols.SYMBOLS[k].label })));
    fillSelect('libGender', HSchema.GENDERS);
    /* Yerleşim listesi HFace'ten gelir; burada sabit tutulursa yeni eklenen
       yerleşimler (RJ, USB, header, halka…) kütüphane formunda seçilemiyordu. */
    fillSelect('libFace', (window.HFace && HFace.LAYOUTS) ? HFace.LAYOUTS : [{ id: 'grid', tr: 'Dikdörtgen Izgara' }]);
    fillSelect('libBoot', HSchema.BOOT_TYPES);
    fillSelect('libBackshell', HSchema.BACKSHELL_TYPES);

    const overlay = document.getElementById('connLibOverlay');
    document.getElementById('btnConnLib').addEventListener('click', () => {
      overlay.style.display = 'flex'; renderLibList();
    });
    document.getElementById('btnConnLibClose').addEventListener('click', () => { overlay.style.display = 'none'; });
    overlay.addEventListener('mousedown', (e) => { if (e.target === overlay) overlay.style.display = 'none'; });

    document.getElementById('btnLibAdd').addEventListener('click', () => {
      const name = document.getElementById('libName').value.trim();
      if (!name) { toast('Ad / Seri alanı zorunludur.', 'warn'); return; }
      HLibrary.addCustom({
        name,
        family: name,
        manufacturer: document.getElementById('libMfr').value.trim(),
        partPattern: document.getElementById('libPn').value.trim(),
        symbol: document.getElementById('libSymbol').value,
        faceLayout: document.getElementById('libFace').value,
        gender: document.getElementById('libGender').value,
        mountType: 'plug',
        shell: { present: document.getElementById('libShell').value === '1', groundable: true },
        numbering: { scheme: 'numeric', order: 'row' },
        defaultBoot: document.getElementById('libBoot').value,
        defaultBackshell: document.getElementById('libBackshell').value,
        commonPinCounts: []
      });
      ['libName', 'libMfr', 'libPn'].forEach((id) => { document.getElementById(id).value = ''; });
      renderLibList();
      toast('Kütüphaneye eklendi.');
    });
  }

  /* ================= Ekleme menüleri ================= */

  function buildDropdown(menuId, items, onPick) {
    const menu = document.getElementById(menuId);
    if (!menu) return;
    menu.innerHTML = '';
    items.forEach((it) => {
      if (it.head) { menu.appendChild(Object.assign(document.createElement('div'), { className: 'dropdown-head', textContent: it.head })); return; }
      if (it.sep) { menu.appendChild(Object.assign(document.createElement('div'), { className: 'dropdown-sep' })); return; }
      const b = document.createElement('button');
      b.className = 'dropdown-item';
      b.type = 'button';
      b.innerHTML = (it.symbol ? '<span class="di-sym">' + libSymbolPreview(it.symbol) + '</span>' : '') +
        '<span>' + escHtml(it.tr) + '</span>';
      b.addEventListener('click', () => {
        menu.parentElement.classList.remove('open');
        onPick(it.id);
      });
      menu.appendChild(b);
    });
  }

  function initDropdowns() {
    document.querySelectorAll('[data-dd-toggle]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const dd = btn.parentElement;
        const wasOpen = dd.classList.contains('open');
        document.querySelectorAll('.dropdown.open').forEach((d) => d.classList.remove('open'));
        dd.classList.toggle('open', !wasOpen);
      });
    });
    document.addEventListener('click', () => {
      document.querySelectorAll('.dropdown.open').forEach((d) => d.classList.remove('open'));
    });
    /* Dosya menüsündeki komutlar seçilince menü kapanır */
    document.querySelectorAll('#ddFileMenu .dropdown-item').forEach((it) => {
      it.addEventListener('click', () => {
        const dd = it.closest('.dropdown');
        if (dd) dd.classList.remove('open');
      });
    });

    buildAddMenu();
  }

  /* Tek "Ekle" menüsü: eskiden araç çubuğunda beş ayrı açılır düğme vardı
   * (Konektör / Terminal / Demet Noktası / Eleman / Hazır Kablo). Hepsi burada
   * başlıklara ayrılmış tek listede toplandı; aynı komutlar kanvasa sağ
   * tıklayınca da çıkıyor. Kimlikler önekli, çünkü farklı listelerdeki
   * kimlikler çakışabilir. */
  function buildAddMenu() {
    const items = [{ head: 'Konektör' }, { id: 'conn', tr: 'Konektör Ekle' }];

    items.push({ head: 'Terminal Tipleri' });
    HSchema.TERMINAL_TYPES.forEach((t) => items.push({ id: 'term:' + t.id, tr: t.tr, symbol: t.symbol }));

    items.push({ head: 'Demet Üzerindeki Noktalar' });
    HSchema.NODE_TYPES.forEach((t) => items.push({ id: 'node:' + t.id, tr: t.tr }));

    items.push({ head: 'Hat Üstü Elemanlar' });
    HSchema.COMPONENT_TYPES.forEach((t) => items.push({ id: 'comp:' + t.id, tr: t.tr }));

    /* Hazır kablo kataloğu: seçilen kayıttan damarları hazır bir kablo üretir.
     * Kablo kanvasa yerleşmez; damarları kablo denetçisinden atanır. (İki ucu
     * konektörlü hazır KABLAJ takımı için kanvasa sağ tıklayın.) */
    if (window.HCables) {
      HCables.categories().forEach((cat) => {
        items.push({ head: 'Hazır Kablo · ' + (HCables.categoryLabel ? HCables.categoryLabel(cat) : cat) });
        HCables.byCategory(cat).forEach((e) => {
          items.push({
            id: 'cable:' + e.id,
            tr: e.name + (e.conductorCount ? '  ·  ' + e.conductorCount + ' damar' : '')
          });
        });
      });
    }

    buildDropdown('ddAddMenu', items, (id) => {
      const sep = id.indexOf(':');
      const kind = sep < 0 ? id : id.slice(0, sep);
      const rest = sep < 0 ? '' : id.slice(sep + 1);

      if (kind === 'conn') { HDiagram.addConnector(); toast('Konektör eklendi.'); return; }
      if (kind === 'term') { HDiagram.addTerminal(rest); toast('Terminal eklendi.'); return; }
      if (kind === 'node') { HDiagram.addNode(rest); toast('Demet noktası eklendi.'); return; }
      if (kind === 'comp') { HDiagram.addComponent(rest); toast('Eleman eklendi.'); return; }
      if (kind === 'cable' && window.HCables) {
        const entry = HCables.findById(rest);
        if (!entry) return;
        const cab = HCables.createCable(currentState, rest, {});
        onChange('kablo-katalog');
        toast(cab.refDes + ' eklendi: ' + entry.name + ' (' + cab.conductors.length + ' damar). ' +
          'Damarları bir kabloya atamak için kabloyu seçin.', null, 4200);
      }
    });
  }

  /* ================= Proje işlemleri ================= */

  function applyState(newState) {
    currentState = newState;
    refreshMetaFields();
    HDiagram.setSelection(null);
    renderAll();
    markDirty();
  }

  function loadState(newState, filePath) {
    currentState = newState;
    currentFilePath = filePath || null;
    clearDirty();
    HDiagram.setSelection(null);
    refreshMetaFields();
    renderAll();
    HHistory.reset();
    HDiagram.fitToView();
    setStatus(currentState.meta.projectName + (currentFilePath ? '  —  ' + currentFilePath : ''));
  }

  function newProject() {
    if (dirty && !window.confirm('Kaydedilmemiş değişiklikler kaybolacak. Yeni proje oluşturulsun mu?')) return;
    loadState(HSchema.createEmpty(), null);
    toast('Yeni proje oluşturuldu.');
  }

  function suggestedName(ext) {
    return (currentState.meta.drawingNumber || 'harness-projesi').replace(/[^a-z0-9\-_]+/gi, '_') + ext;
  }

  async function saveProject(saveAs) {
    currentState.appVersion = HVersion.APP_VERSION;
    const json = JSON.stringify(currentState, null, 2);
    const name = suggestedName('.hwproj.json');

    if (!isElectron) {
      const blob = new Blob([json], { type: 'application/json' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = name;
      a.click();
      clearDirty();
      toast('Proje indirildi (tarayıcı önizleme modu).');
      return;
    }

    const res = saveAs
      ? await window.harnessAPI.saveProjectAs({ json, suggestedName: name })
      : await window.harnessAPI.saveProject({ json, suggestedName: name, existingPath: currentFilePath });

    if (res.canceled) return;
    currentFilePath = res.filePath;
    clearDirty();
    setStatus(currentState.meta.projectName + '  —  ' + currentFilePath);
    toast('Kaydedildi: ' + currentFilePath.split(/[\\/]/).pop());
  }

  function openParsed(raw, filePath) {
    const before = Number(raw.schemaVersion || 1);
    const migrated = HMigrate.migrate(raw);
    loadState(migrated, filePath);
    if (before < HSchema.SCHEMA_VERSION) {
      toast('Proje şema v' + before + ' → v' + HSchema.SCHEMA_VERSION + ' sürümüne taşındı.', null, 4200);
    } else {
      toast('Proje açıldı.');
    }
  }

  async function openProject() {
    if (dirty && !window.confirm('Kaydedilmemiş değişiklikler kaybolacak. Devam edilsin mi?')) return;

    if (!isElectron) {
      const input = document.createElement('input');
      input.type = 'file';
      input.accept = '.json';
      input.addEventListener('change', () => {
        const file = input.files[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onload = () => {
          try { openParsed(JSON.parse(reader.result), null); }
          catch (e) { toast('Dosya okunamadı: ' + e.message, 'error', 5000); }
        };
        reader.readAsText(file);
      });
      input.click();
      return;
    }

    const res = await window.harnessAPI.openProject();
    if (res.canceled) return;
    try { openParsed(JSON.parse(res.json), res.filePath); }
    catch (e) { toast('Dosya okunamadı: ' + e.message, 'error', 5000); }
  }

  async function exportPdf() {
    HDerive.syncAll(currentState);
    renderAll();
    const svgEl = document.getElementById('canvasSvg');
    const html = HPdf.buildPdfHtml(currentState, svgEl);
    const name = suggestedName('.pdf');

    if (!isElectron) {
      const w = window.open('', '_blank');
      w.document.write(html);
      w.document.close();
      toast('Tarayıcı önizleme modu — Ctrl+P ile PDF olarak kaydedebilirsiniz.', null, 5000);
      return;
    }

    setStatus('PDF oluşturuluyor...');
    const res = await window.harnessAPI.exportPdf({ html, suggestedName: name });
    if (res.canceled) { setStatus('PDF dışa aktarma iptal edildi.'); return; }
    setStatus('PDF oluşturuldu: ' + res.filePath);
    toast('PDF oluşturuldu.');
  }

  /* ================= Görünüm anahtarları (alt bar paneli + kanvas çubuğu) ====
   *
   * Anahtarlar kullanıcı GÖRÜNÜM tercihidir: proje dosyasına yazılmaz,
   * localStorage'da tutulur (durum yönetimi HDiagram tarafında).
   *
   * ARAYÜZ KARARI: anahtarların TAMAMI alt bardaki tek "Görünüm" panelinde
   * durur — orası kanonik listedir. Ama en sık çevrilenler için panel açmak
   * üç tıklık bir yol; bu yüzden kanvasın sağ alt köşesinde ikon düğmelerinden
   * oluşan bir hızlı erişim çubuğu var (HDiagram.VIEW_BAR). Çubuk ve panel
   * AYNI durumu gösterir: hangi yüzden çevrilirse çevrilsin HDiagram
   * 'harness:viewopt' olayını yayınlar, syncViewUi() iki yüzü de tazeler.
   * Klavye kısayolları da (ui/diagram.js onKeyDown) aynı yoldan geçer. */

  function refreshViewCount() {
    const badge = document.getElementById('viewCount');
    if (!badge || !window.HDiagram) return;
    const on = HDiagram.VIEW_OPTIONS.filter((o) => HDiagram.getViewOption(o.id)).length;
    badge.textContent = on ? String(on) : '';
    badge.style.display = on ? '' : 'none';
  }

  function buildViewMenu() {
    const menu = document.getElementById('ddViewMenu');
    if (!menu || !window.HDiagram || !HDiagram.VIEW_OPTIONS) return;
    menu.innerHTML = '';

    let lastGroup = null;
    HDiagram.VIEW_OPTIONS.forEach((o) => {
      if (o.group && o.group !== lastGroup) {
        lastGroup = o.group;
        const h = document.createElement('div');
        h.className = 'dropdown-head';
        h.textContent = o.group;
        menu.appendChild(h);
      }

      const row = document.createElement('button');
      row.type = 'button';
      row.className = 'dropdown-item vt-row';
      row.dataset.viewOpt = o.id;
      row.title = o.hint || o.tr;

      const box = document.createElement('span');
      box.className = 'vt-box';

      const txt = document.createElement('span');
      txt.className = 'vt-text';
      txt.textContent = o.tr;

      row.appendChild(box);
      row.appendChild(txt);

      /* Kısayolu olan anahtarlarda harfi panelde de göster: kullanıcı
       * çubuktaki baloncuğu görmeden de kısayolu öğrenebilsin. */
      if (o.key) {
        const k = document.createElement('span');
        k.className = 'dd-key';
        k.textContent = o.key;
        row.appendChild(k);
      }

      /* Panel açık kalır: kullanıcı arka arkaya birkaç anahtar çevirebilsin.
       * Durumun boyanması ve durum metni 'harness:viewopt' olayından gelir —
       * anahtarın çubuktan mı, panelden mi, klavyeden mi çevrildiği fark
       * etmesin diye tek bir yol var. */
      row.addEventListener('click', (e) => {
        e.stopPropagation();
        HDiagram.toggleViewOption(o.id);
      });

      menu.appendChild(row);
    });

    syncViewUi();
  }

  /* Kanvasın sağ alt köşesindeki hızlı erişim çubuğu. Düğme sırası, simgesi ve
   * kısayol harfi HDiagram.VIEW_BAR'dan gelir; burada yalnızca DOM kurulur. */
  function buildViewBar() {
    const bar = document.getElementById('viewBar');
    if (!bar || !window.HDiagram || !HDiagram.VIEW_BAR) return;

    /* Yeniden kurulumda yalnızca üretilen düğmeler temizlenir; statik
     * "Ekrana Sığdır" düğmesi ve ayracı yerinde kalır (app.js onu açılışta
     * bağlıyor, yeniden üretilirse bağ kopar). */
    Array.from(bar.querySelectorAll('[data-generated]')).forEach((n) => n.remove());

    const tip = (btn, text, key) => {
      const t = document.createElement('span');
      t.className = 'vb-tip';
      t.textContent = text;
      if (key) {
        const k = document.createElement('kbd');
        k.textContent = key;
        t.appendChild(k);
      }
      btn.appendChild(t);
    };

    HDiagram.VIEW_BAR.forEach((o) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'vb-btn';
      btn.dataset.viewOpt = o.id;
      btn.dataset.generated = '1';
      btn.setAttribute('aria-label', o.tr);
      if (window.HIcons) HIcons.prepend(btn, o.icon);
      tip(btn, o.tr, o.key);
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        HDiagram.toggleViewOption(o.id);
      });
      bar.appendChild(btn);
    });

    /* Taşma düğmesi: çubuğa girmeyen anahtarlar (Izgara, Yapıştır, Ölçüler,
     * Pin Numaraları, Netleri Vurgula, Eleman ID'leri) alt bardaki panelde
     * durur; bu düğme onu açar. Çubuk kısa, panel eksiksizdir. */
    const sep = document.createElement('span');
    sep.className = 'vb-sep';
    sep.dataset.generated = '1';
    bar.appendChild(sep);

    const more = document.createElement('button');
    more.type = 'button';
    more.className = 'vb-btn';
    more.dataset.generated = '1';
    more.setAttribute('aria-label', 'Tüm görünüm anahtarları');
    if (window.HIcons) HIcons.prepend(more, 'eye');
    tip(more, 'Tüm Görünüm Anahtarları');
    more.addEventListener('click', (e) => {
      e.stopPropagation();
      const dd = document.getElementById('ddView');
      if (!dd) return;
      const wasOpen = dd.classList.contains('open');
      document.querySelectorAll('.dropdown.open').forEach((d) => d.classList.remove('open'));
      dd.classList.toggle('open', !wasOpen);
    });
    bar.appendChild(more);

    syncViewUi();
  }

  /* Anahtar durumunu arayüzün TÜM yüzlerine yazar. Panel satırları ve çubuk
   * düğmeleri aynı 'data-view-opt' işaretini taşıdığı için tek geçiş yeter. */
  function syncViewUi() {
    if (!window.HDiagram) return;
    document.querySelectorAll('[data-view-opt]').forEach((node) => {
      const on = HDiagram.getViewOption(node.dataset.viewOpt);
      node.classList.toggle('on', on);
      node.setAttribute('aria-pressed', on ? 'true' : 'false');
      const box = node.querySelector('.vt-box');
      if (box) box.textContent = on ? '✓' : '';
    });
    refreshViewCount();
  }

  /* Anahtar nereden çevrilirse çevrilsin tek noktadan yankılanır. */
  function initViewOptionSync() {
    document.addEventListener('harness:viewopt', (e) => {
      syncViewUi();
      const d = (e && e.detail) || {};
      const opt = window.HDiagram && HDiagram.VIEW_OPTIONS.find((o) => o.id === d.id);
      if (opt) setStatus(opt.tr + ': ' + (d.on ? 'açık' : 'kapalı'));
    });
  }

  /* ================= Arama =================
   *
   * Arama MANTIĞI HDiagram.searchProject() içindedir ve DOM'a dokunmaz;
   * buradaki kod yalnızca katmanı açıp kapatır, sonuçları listeler ve seçilen
   * sonucu kanvasta ortalar. Ctrl+F bilinçli olarak Electron menüsüne
   * accelerator olarak EKLENMEDİ: accelerator metin kutusundayken de tetiklenir
   * ve odak denetimi yapılamaz (bkz. DEVAM.md "bilinen tuzaklar"). */

  let searchRes = null;
  let searchActiveIdx = -1;

  function searchEls() {
    return {
      layer: document.getElementById('searchLayer'),
      input: document.getElementById('searchInput'),
      list: document.getElementById('searchResults'),
      count: document.getElementById('searchCount')
    };
  }

  function isSearchOpen() {
    const l = document.getElementById('searchLayer');
    return !!(l && l.style.display !== 'none');
  }

  function openSearch() {
    const e = searchEls();
    if (!e.layer) return;
    if (activeTab !== 'diagram') switchTab('diagram');
    e.layer.style.display = '';
    e.input.focus();
    e.input.select();
    runSearch();
  }

  function closeSearch() {
    const e = searchEls();
    if (!e.layer) return;
    e.layer.style.display = 'none';
    searchRes = null;
    searchActiveIdx = -1;
    if (window.HDiagram && HDiagram.setSearchHighlight) HDiagram.setSearchHighlight(null);
  }

  /* Düz liste — klavye ile gezinmek için sıralı sonuç dizisi */
  function searchFlatItems() {
    const out = [];
    ((searchRes && searchRes.groups) || []).forEach((g) => {
      g.items.forEach((it) => out.push(it));
    });
    return out;
  }

  function runSearch() {
    const e = searchEls();
    if (!e.layer || !window.HDiagram || !HDiagram.searchProject) return;
    const q = e.input.value;
    searchRes = HDiagram.searchProject(currentState, q);
    searchActiveIdx = -1;
    HDiagram.setSearchHighlight(searchRes);

    e.count.textContent = q.trim()
      ? (searchRes.total + ' sonuç' + (searchRes.truncated ? '+' : ''))
      : '';

    e.list.innerHTML = '';
    if (!q.trim()) return;
    if (!searchRes.total) {
      const empty = document.createElement('div');
      empty.className = 'search-empty';
      empty.textContent = '"' + q + '" için sonuç yok.';
      e.list.appendChild(empty);
      return;
    }

    let idx = 0;
    searchRes.groups.forEach((g) => {
      const head = document.createElement('div');
      head.className = 'search-group-head';
      head.textContent = g.title + ' · ' + g.items.length;
      e.list.appendChild(head);
      g.items.forEach((it) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'search-item';
        b.dataset.idx = String(idx++);
        const t = document.createElement('span');
        t.textContent = it.label;
        const d = document.createElement('span');
        d.className = 'si-detail';
        d.textContent = it.detail || '';
        b.appendChild(t);
        b.appendChild(d);
        b.addEventListener('click', () => pickSearchItem(it));
        e.list.appendChild(b);
      });
    });
  }

  /* Sonucu seçer ve kanvasta ortalar. Arama katmanı açık kalır ki kullanıcı
   * sonuçlar arasında gezinebilsin. */
  function pickSearchItem(it) {
    if (!it) return;
    if (!it.sel) { toast(it.label + ' — kanvasta yeri yok (kayıt listesi öğesi).', 'warn'); return; }
    if (activeTab !== 'diagram') switchTab('diagram');
    if (HDiagram.focusEntity(it.sel)) setStatus('Arama: ' + it.label);
    else toast('Öğe bulunamadı; proje değişmiş olabilir.', 'warn');
  }

  function moveSearchActive(dir) {
    const items = searchFlatItems();
    if (!items.length) return;
    searchActiveIdx = (searchActiveIdx + dir + items.length) % items.length;
    const list = document.getElementById('searchResults');
    Array.prototype.forEach.call(list.querySelectorAll('.search-item'), (b) => {
      const on = Number(b.dataset.idx) === searchActiveIdx;
      b.classList.toggle('active', on);
      if (on && b.scrollIntoView) b.scrollIntoView({ block: 'nearest' });
    });
  }

  /* Arama, arayüze düğme EKLEMEDEN iki yoldan açılır: Ctrl+F ve kanvas sağ tık
   * menüsündeki "Ara…" girdisi (o girdi HApp.openSearch'ü çağırır). */
  function initSearch() {
    const e = searchEls();
    if (!e.layer) return;
    document.getElementById('btnSearchClose').addEventListener('click', closeSearch);

    e.input.addEventListener('input', runSearch);
    e.input.addEventListener('keydown', (ev) => {
      if (ev.key === 'Escape') { ev.preventDefault(); ev.stopPropagation(); closeSearch(); return; }
      if (ev.key === 'ArrowDown') { ev.preventDefault(); moveSearchActive(1); return; }
      if (ev.key === 'ArrowUp') { ev.preventDefault(); moveSearchActive(-1); return; }
      if (ev.key === 'Enter') {
        ev.preventDefault();
        const items = searchFlatItems();
        if (!items.length) return;
        pickSearchItem(items[searchActiveIdx >= 0 ? searchActiveIdx : 0]);
      }
    });
  }

  /* ================= Klavye kısayolları ================= */

  function isTyping(e) {
    const t = e.target;
    if (!t) return false;
    const tag = (t.tagName || '').toLowerCase();
    return tag === 'input' || tag === 'textarea' || tag === 'select' || t.isContentEditable;
  }

  /* Masaüstü sürümde Ctrl'lü kısayollar uygulama menüsünün accelerator'ları
   * tarafından karşılanır; burada tekrar işlenirse komut iki kez çalışır
   * (ör. iki kaydetme penceresi). Bu yüzden Electron'da yalnızca menüsüz
   * tuşlar (Esc, Delete, +/-) renderer tarafında ele alınır. */
  function initShortcuts() {
    document.addEventListener('keydown', (e) => {
      const ctrl = e.ctrlKey || e.metaKey;

      /* Ctrl+F: aramayı açar. Uygulama menüsüne accelerator OLARAK EKLENMEZ —
       * accelerator metin kutusundayken de tetiklenir ve odak denetimi
       * yapılamaz. Burada renderer'da yakalandığı için odak bizde. */
      if (ctrl && !e.shiftKey && (e.key === 'f' || e.key === 'F')) {
        e.preventDefault();
        openSearch();
        return;
      }

      if (e.key === 'Escape') {
        const openOverlay = Array.from(document.querySelectorAll('.modal-overlay'))
          .find((o) => o.style.display !== 'none');
        if (openOverlay) { openOverlay.style.display = 'none'; return; }
        if (isSearchOpen()) { closeSearch(); return; }
        HDiagram.cancelPending();
        return;
      }

      if (ctrl && !isElectron) {
        const k = e.key.toLowerCase();
        if (e.shiftKey && k === 'd') { e.preventDefault(); toggleTheme(); return; }
        if (k === 's') { e.preventDefault(); saveProject(e.shiftKey); return; }
        if (k === 'o') { e.preventDefault(); openProject(); return; }
        if (k === 'n') { e.preventDefault(); newProject(); return; }
        if (k === 'e') { e.preventDefault(); exportPdf(); return; }
        if (e.key === '0') { e.preventDefault(); HDiagram.fitToView(); return; }
        if (!e.shiftKey && k === 'z') { e.preventDefault(); doUndo(); return; }
        if (k === 'y' || (e.shiftKey && k === 'z')) { e.preventDefault(); doRedo(); return; }
      }

      if (isTyping(e)) return;

      if (e.key === 'Delete') {
        if (activeTab === 'diagram' && HDiagram.deleteSelection()) { e.preventDefault(); toast('Seçili öğe silindi.'); }
        return;
      }
      if (e.key === 'F1') { e.preventDefault(); showHelp(); return; }
      if (activeTab === 'diagram' && !ctrl) {
        if (e.key === '+' || e.key === '=') { e.preventDefault(); HDiagram.setZoom(HDiagram.getView().zoom * 1.2); }
        else if (e.key === '-' || e.key === '_') { e.preventDefault(); HDiagram.setZoom(HDiagram.getView().zoom / 1.2); }
      }
    });
  }

  /* Uygulama menüsünden gelen komutlar */
  function initMenuBridge() {
    if (!isElectron || !window.harnessAPI.onMenuCommand) return;
    const commands = {
      new: newProject,
      open: openProject,
      save: () => saveProject(false),
      saveAs: () => saveProject(true),
      exportPdf: exportPdf,
      undo: doUndo,
      redo: doRedo,
      theme: toggleTheme,
      fit: () => HDiagram.fitToView(),
      zoomIn: () => HDiagram.setZoom(HDiagram.getView().zoom * 1.2),
      zoomOut: () => HDiagram.setZoom(HDiagram.getView().zoom / 1.2),
      help: showHelp,
      delete: () => { if (HDiagram.deleteSelection()) toast('Seçili öğe silindi.'); },
      /* Odak bir metin alanındaysa metni, değilse kanvastaki tüm öğeleri seçer. */
      selectAll: () => {
        const ae = document.activeElement;
        const tag = ae && ae.tagName ? ae.tagName.toLowerCase() : '';
        if (tag === 'input' || tag === 'textarea' || (ae && ae.isContentEditable)) {
          if (ae.select) ae.select();
          return;
        }
        if (activeTab === 'diagram' && HDiagram.selectAll) {
          const n = HDiagram.selectAll();
          toast((typeof n === 'number' ? n : HDiagram.getSelections().length) + ' öğe seçildi.', null, 1400);
        }
      }
    };
    window.harnessAPI.onMenuCommand((cmd) => { if (commands[cmd]) commands[cmd](); });
    window.harnessAPI.onMenuTab((tab) => switchTab(tab));
  }

  const SHORTCUTS = [
    ['Ctrl + N', 'Yeni proje'],
    ['Ctrl + O', 'Proje aç'],
    ['Ctrl + S', 'Kaydet'],
    ['Ctrl + Shift + S', 'Farklı kaydet'],
    ['Ctrl + E', 'PDF dışa aktar'],
    ['Ctrl + Z / Ctrl + Y', 'Geri al / yinele'],
    ['Ctrl + 1…6', 'Sayfalar arasında geçiş'],
    ['Ctrl + 0', 'Çizimi ekrana sığdır'],
    ['Ctrl + Shift + D', 'Açık / koyu tema'],
    ['Ctrl + F', 'Blok şemada / kablajda ara'],
    ['Delete', 'Seçili öğeyi sil'],
    ['Esc', 'Kablo çizimini / pencereyi iptal et'],
    ['+ / −', 'Yakınlaştır / uzaklaştır'],
    ['Fare tekerleği', 'Yakınlaştır'],
    ['Sağ tuşla sürükle', 'Kanvası kaydır'],
    ['Pine tıkla → hedefe tıkla', 'Kablo çiz']
  ];

  function showHelp() {
    let rows = '';
    SHORTCUTS.forEach(([k, d]) => {
      rows += '<tr><td style="white-space:nowrap;font-weight:600">' + escHtml(k) + '</td><td>' + escHtml(d) + '</td></tr>';
    });

    /* Görünüm anahtarı kısayolları listeden ÜRETİLİR; yeni bir anahtar
     * eklendiğinde yardım ekranı kendiliğinden güncellenir. Bu tuşlar
     * yalnızca Blok Şema etkinken ve metin kutusuna yazılmıyorken çalışır. */
    const viewKeys = ((window.HDiagram && HDiagram.VIEW_OPTIONS) || []).filter((o) => o.key);
    if (viewKeys.length) {
      rows += '<tr><td colspan="2" style="padding-top:12px;font-weight:700;color:var(--fg-muted)">' +
        'Görünüm anahtarları — yalnızca Blok Şema sayfasında</td></tr>';
      viewKeys.forEach((o) => {
        rows += '<tr><td style="white-space:nowrap;font-weight:600">' + escHtml(o.key) +
          '</td><td>' + escHtml(o.tr) + '</td></tr>';
      });
    }
    const overlay = document.createElement('div');
    overlay.className = 'modal-overlay';
    overlay.innerHTML = '<div class="modal-box" style="width:520px">' +
      '<h2>Klavye Kısayolları</h2>' +
      '<table class="mini-table"><tbody>' + rows + '</tbody></table>' +
      '<div class="modal-actions"><button data-close>Kapat</button></div></div>';
    document.body.appendChild(overlay);
    const close = () => overlay.remove();
    overlay.querySelector('[data-close]').addEventListener('click', close);
    overlay.addEventListener('mousedown', (e) => { if (e.target === overlay) close(); });
  }

  function doUndo() {
    if (HHistory.undo()) { toast('Geri alındı.', null, 1400); }
  }
  function doRedo() {
    if (HHistory.redo()) { toast('Yinelendi.', null, 1400); }
  }

  /* ================= Tema ================= */

  function toggleTheme() {
    const t = HTheme.toggle();
    updateThemeButton();
    renderActiveTab();
    toast(t === 'dark' ? 'Koyu tema' : 'Açık tema', null, 1400);
  }

  function updateThemeButton() {
    const b = document.getElementById('btnTheme');
    if (!b || !window.HIcons) return;
    b.innerHTML = HIcons.svg(HTheme.get() === 'dark' ? 'sun' : 'moon');
    b.title = (HTheme.get() === 'dark' ? 'Açık' : 'Koyu') + ' temaya geç (Ctrl+Shift+D)';
  }

  /* ================= Başlatma ================= */

  /* data-icon taşıyan her düğme / sekme için simgeyi başa ekler. */
  function applyIcons() {
    if (!window.HIcons) return;
    document.querySelectorAll('[data-icon]').forEach((el) => {
      if (el.querySelector('svg.icn')) return;
      HIcons.prepend(el, el.dataset.icon);
    });
  }

  function applyVersionBadge() {
    const n = document.getElementById('brandName');
    const v = document.getElementById('brandVer');
    if (n) n.textContent = HVersion.APP_NAME;
    if (v) v.textContent = 'v' + HVersion.APP_VERSION;
    document.title = HVersion.full();
  }

  function init() {
    HTheme.init();
    applyIcons();
    updateThemeButton();
    applyVersionBadge();
    bindMetaFields();

    document.querySelectorAll('.tab-btn').forEach((btn) => {
      btn.addEventListener('click', () => switchTab(btn.dataset.tab));
    });

    document.getElementById('btnNew').addEventListener('click', newProject);
    document.getElementById('btnOpen').addEventListener('click', openProject);
    document.getElementById('btnSave').addEventListener('click', () => saveProject(false));
    document.getElementById('btnSaveAs').addEventListener('click', () => saveProject(true));
    document.getElementById('btnExportPdf').addEventListener('click', exportPdf);
    document.getElementById('btnTheme').addEventListener('click', toggleTheme);
    const helpBtn = document.getElementById('btnHelp');
    if (helpBtn) helpBtn.addEventListener('click', showHelp);

    document.getElementById('btnUndo').addEventListener('click', doUndo);
    document.getElementById('btnRedo').addEventListener('click', doRedo);
    /* Otomatik yerleşim: durum metnini ve geri alma adımını HDiagram.autoArrange
     * kendisi yönetir; burada yalnızca düğme bağlanır. */
    const autoBtn = document.getElementById('btnAutoLayout');
    if (autoBtn) autoBtn.addEventListener('click', () => HDiagram.autoArrange());
    document.getElementById('btnCancelWire').addEventListener('click', () => HDiagram.cancelPending());

    document.getElementById('btnZoomIn').addEventListener('click', () => HDiagram.setZoom(HDiagram.getView().zoom * 1.2));
    document.getElementById('btnZoomOut').addEventListener('click', () => HDiagram.setZoom(HDiagram.getView().zoom / 1.2));
    document.getElementById('btnZoomFit').addEventListener('click', () => HDiagram.fitToView());

    /* Izgara ve yapıştırma artık alt bardaki Görünüm panelinde
     * (HDiagram.VIEW_OPTIONS içinde showGrid / snapToGrid). */

    initLibModal();
    initDropdowns();
    applyIcons();
    initShortcuts();
    initMenuBridge();
    initSearch();

    const antetOverlay = document.getElementById('antetModalOverlay');
    document.getElementById('btnAntet').addEventListener('click', () => {
      antetOverlay.style.display = 'flex';
      renderRevisionEditor();
      renderMfgNotesEditor();
    });
    document.getElementById('btnAddRevision').addEventListener('click', () => {
      currentState.revisionHistory.push({
        id: HSchema.nextId('rev'), no: '', date: new Date().toISOString().slice(0, 10),
        bs: '', tr: '', description: ''
      });
      onEdit('revizyon-ekle'); renderRevisionEditor();
    });
    document.getElementById('btnAddMfgNote').addEventListener('click', () => {
      currentState.manufacturingNotes.push('');
      onEdit('not-ekle'); renderMfgNotesEditor();
    });
    document.getElementById('btnAntetClose').addEventListener('click', () => { antetOverlay.style.display = 'none'; });
    antetOverlay.addEventListener('mousedown', (e) => { if (e.target === antetOverlay) antetOverlay.style.display = 'none'; });

    HDiagram.init({
      svg: document.getElementById('canvasSvg'),
      getState, onChange, onEdit,
      onSelectionChange: () => { if (window.HInspector) HInspector.render(); }
    });
    HInspector.init({ container: document.getElementById('inspector'), getState, onChange, onEdit });
    HFaces.init({ container: document.getElementById('facesPanel'), getState, onChange, onEdit });
    HCrimp.init({ container: document.getElementById('crimpPanel'), getState, onChange, onEdit });
    HDrcUi.init({ container: document.getElementById('drcPanel'), getState, onChange, onEdit });
    HNotes.init({ container: document.getElementById('notesPanel'), getState, onChange, onEdit });
    HBom.init({ container: document.getElementById('bomPanel'), getState, onChange, onEdit });
    HTestPlan.init({ container: document.getElementById('testplanPanel'), getState, onChange, onEdit });
    /* Cirris sayfası projeyi yalnızca OKUR (hesap ve denetim); onChange/onEdit
     * yine de kalıp gereği verilir. Parametreleri localStorage'da tutar. */
    HCirrisUi.init({ container: document.getElementById('cirrisPanel'), getState, onChange, onEdit });

    HHistory.init({
      getState,
      applyState,
      onUpdate: refreshHistoryButtons
    });

    /* Görünüm anahtarları HDiagram kurulduktan sonra üretilir (liste oradan
     * gelir ve durum localStorage'dan okunur). Önce olay dinleyicisi kurulur:
     * panel ve çubuk kendi durumlarını ondan alıyor. */
    initViewOptionSync();
    buildViewMenu();
    buildViewBar();

    window.addEventListener('resize', moveTabIndicator);

    loadState(HDemo.build(), null);
    moveTabIndicator();
    setStatus('Hazır — örnek proje yüklendi. Yeni bir proje için Ctrl+N.');
  }

  window.HApp = { toast, getState, renderActiveTab, renderAll, switchTab, openSearch, closeSearch };

  document.addEventListener('DOMContentLoaded', init);
})();
