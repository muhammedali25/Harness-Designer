/* Harness Designer - application bootstrap */
(function () {
  let currentState = HState.createEmptyState();
  let currentFilePath = null;
  let dirty = false;
  let activeTab = 'diagram';

  const isElectron = !!(window.harnessAPI);

  function getState() { return currentState; }

  function setStatus(text) {
    document.getElementById('statusText').textContent = text;
  }

  function markDirty() {
    dirty = true;
    if (isElectron) window.harnessAPI.setDirty(true);
    setStatus(`${currentState.meta.projectName} - kaydedilmemis degisiklikler var${currentFilePath ? ' (' + currentFilePath + ')' : ''}`);
  }

  function clearDirty() {
    dirty = false;
    if (isElectron) window.harnessAPI.setDirty(false);
  }

  function onChange() {
    markDirty();
    renderActiveTab();
  }

  function renderWiring() {
    const box = document.getElementById('wiringPanel');
    if (!box) return;
    box.innerHTML = `<style>${HWireDrawing.CSS}</style>` + HWireDrawing.buildSvg(currentState);
  }

  function renderAssembly() {
    const box = document.getElementById('assemblyPanel');
    if (!box) return;
    const res = HAssembly.build(currentState);
    let labelRows = res.labels.map((l) =>
      `<tr><td style="text-align:center;font-weight:700">${l.no}</td><td>${l.text}</td></tr>`).join('');
    if (!labelRows) labelRows = '<tr><td colspan="2" style="color:#8a97a3">-</td></tr>';
    box.innerHTML = `<style>${HAssembly.CSS}</style>
      <div style="background:#fff;border:1px solid #d7dee4;padding:8px">${res.svg}</div>
      <div style="display:flex;gap:16px;margin-top:14px;align-items:flex-start">
        <table class="data-table" style="flex:1">
          <thead><tr><th style="width:40px">NO</th><th>ETIKET ACIKLAMASI</th></tr></thead>
          <tbody>${labelRows}</tbody>
        </table>
        <div style="width:420px;background:#fff;border:1px solid #d7dee4;padding:6px">${HAssembly.buildCoveringGuide()}</div>
      </div>`;
  }

  function renderActiveTab() {
    if (activeTab === 'diagram') HDiagram.render();
    else if (activeTab === 'assembly') renderAssembly();
    else if (activeTab === 'wiring') renderWiring();
    else if (activeTab === 'notes') HNotes.render();
    else if (activeTab === 'bom') HBom.render();
    else if (activeTab === 'testplan') HTestPlan.render();
  }

  function renderAll() {
    HDiagram.render();
    renderAssembly();
    renderWiring();
    HNotes.render();
    HBom.render();
    HTestPlan.render();
  }

  const META_FIELD_MAP = {
    projectName: ['metaProjectName'],
    drawingNumber: ['metaDrawingNumber', 'metaDrawingNumber2'],
    revision: ['metaRevision', 'metaRevision2'],
    date: ['metaDate', 'metaDate2'],
    description: ['metaDescription'],
    partNumber: ['metaPartNumber'],
    platform: ['metaPlatform'],
    sheetSize: ['metaSheetSize'],
    scale: ['metaScale'],
    cageCode: ['metaCageCode'],
    classification: ['metaClassification'],
    drawnBy: ['metaDrawnBy'],
    designerName: ['metaDesignerName'],
    groupLeader: ['metaGroupLeader'],
    configuration: ['metaConfiguration'],
    quality: ['metaQuality'],
    projectManager: ['metaProjectManager']
  };

  function bindMetaFields() {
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
          onEditMeta();
        });
      });
    });
  }

  function onEditMeta() {
    markDirty();
  }

  function renderRevisionEditor() {
    const box = document.getElementById('revisionEditor');
    box.innerHTML = '';
    const table = document.createElement('table'); table.className = 'mini-table';
    const head = document.createElement('tr');
    ['No', 'Tarih', 'B/S', 'Tr', 'Aciklama', ''].forEach((t) => { const th = document.createElement('th'); th.textContent = t; head.appendChild(th); });
    table.appendChild(head);

    currentState.revisionHistory.forEach((r) => {
      const tr = document.createElement('tr');
      [['no', 'text'], ['date', 'date'], ['bs', 'text'], ['tr', 'text'], ['description', 'text']].forEach(([key, type]) => {
        const td = document.createElement('td');
        const inp = document.createElement('input'); inp.type = type; inp.value = r[key] || '';
        inp.addEventListener('input', () => { r[key] = inp.value; markDirty(); });
        td.appendChild(inp); tr.appendChild(td);
      });
      const tdDel = document.createElement('td');
      const del = document.createElement('button'); del.className = 'row-del-btn'; del.textContent = '✕';
      del.addEventListener('click', () => {
        currentState.revisionHistory = currentState.revisionHistory.filter((x) => x.id !== r.id);
        markDirty(); renderRevisionEditor();
      });
      tdDel.appendChild(del); tr.appendChild(tdDel);
      table.appendChild(tr);
    });
    box.appendChild(table);
  }

  /* ---- Konektor kutuphanesi ---- */
  function libSymbolPreview(symbolType) {
    const m = HConnDB.symbolMeta(symbolType);
    const pad = 6;
    const w = m.len + pad * 2, h = m.h + pad * 2;
    return `<svg viewBox="${-m.len - pad} ${-h / 2} ${w} ${h}" class="lib-sym">
      <style>${HAssembly.CSS}</style>${m.svg}</svg>`;
  }

  function renderLibList() {
    const box = document.getElementById('libList');
    if (!box) return;
    box.innerHTML = '';
    HConnDB.all().forEach((e) => {
      const row = document.createElement('div');
      row.className = 'lib-row';
      row.innerHTML = `${libSymbolPreview(e.symbol)}
        <span class="lib-name">${e.name}</span>
        <span class="lib-mfr">${e.manufacturer || ''}</span>
        <span class="lib-pn">${e.partPattern || ''}</span>
        <span class="lib-tag ${e.custom ? 'user' : ''}">${e.custom ? 'Kullanici' : 'Yerlesik'}</span>`;
      if (e.custom) {
        const del = document.createElement('button');
        del.className = 'row-del-btn'; del.textContent = '✕';
        del.addEventListener('click', () => { HConnDB.removeCustom(e.id); renderLibList(); });
        row.appendChild(del);
      }
      box.appendChild(row);
    });
  }

  function initLibModal() {
    const symSel = document.getElementById('libSymbol');
    Object.keys(HConnDB.SYMBOLS).forEach((k) => {
      const o = document.createElement('option');
      o.value = k; o.textContent = HConnDB.SYMBOLS[k].label;
      symSel.appendChild(o);
    });
    const bootSel = document.getElementById('libBoot');
    Object.keys(HConnDB.BOOT_SYMBOLS).forEach((k) => {
      const o = document.createElement('option'); o.value = k; o.textContent = k;
      bootSel.appendChild(o);
    });

    const overlay = document.getElementById('connLibOverlay');
    document.getElementById('btnConnLib').addEventListener('click', () => {
      overlay.style.display = 'flex'; renderLibList();
    });
    document.getElementById('btnConnLibClose').addEventListener('click', () => { overlay.style.display = 'none'; });
    overlay.addEventListener('mousedown', (e) => { if (e.target === overlay) overlay.style.display = 'none'; });

    document.getElementById('btnLibAdd').addEventListener('click', () => {
      const name = document.getElementById('libName').value.trim();
      if (!name) { alert('Ad / Seri alani zorunludur.'); return; }
      HConnDB.addCustom({
        name,
        manufacturer: document.getElementById('libMfr').value.trim(),
        partPattern: document.getElementById('libPn').value.trim(),
        symbol: symSel.value,
        gender: document.getElementById('libGender').value,
        defaultBoot: bootSel.value
      });
      ['libName', 'libMfr', 'libPn'].forEach((id) => { document.getElementById(id).value = ''; });
      renderLibList();
    });
  }

  function renderMfgNotesEditor() {
    const box = document.getElementById('mfgNotesEditor');
    box.innerHTML = '';
    currentState.manufacturingNotes.forEach((note, idx) => {
      const row = document.createElement('div'); row.className = 'note-row';
      const num = document.createElement('span'); num.className = 'note-num'; num.textContent = idx + 1;
      const inp = document.createElement('input'); inp.type = 'text'; inp.value = note;
      inp.addEventListener('input', () => { currentState.manufacturingNotes[idx] = inp.value; markDirty(); });
      const del = document.createElement('button'); del.className = 'row-del-btn'; del.textContent = '✕';
      del.addEventListener('click', () => {
        currentState.manufacturingNotes.splice(idx, 1);
        markDirty(); renderMfgNotesEditor();
      });
      row.appendChild(num); row.appendChild(inp); row.appendChild(del);
      box.appendChild(row);
    });
  }

  function refreshMetaFields() {
    Object.keys(META_FIELD_MAP).forEach((key) => {
      META_FIELD_MAP[key].forEach((elId) => {
        const input = document.getElementById(elId);
        if (input) input.value = currentState.meta[key] || '';
      });
    });
  }

  function switchTab(tabName) {
    activeTab = tabName;
    document.querySelectorAll('.tab-btn').forEach((b) => b.classList.toggle('active', b.dataset.tab === tabName));
    document.querySelectorAll('.tab-panel').forEach((p) => p.classList.toggle('active', p.id === 'tab-' + tabName));
    renderActiveTab();
  }

  function loadState(newState, filePath) {
    currentState = newState;
    currentFilePath = filePath || null;
    clearDirty();
    HDiagram.setSelection(null);
    refreshMetaFields();
    renderAll();
    setStatus(`${currentState.meta.projectName}${currentFilePath ? ' - ' + currentFilePath : ' - kaydedilmedi'}`);
  }

  function newProject() {
    if (dirty && !window.confirm('Kaydedilmemis degisiklikler kaybolacak. Yeni proje olusturulsun mu?')) return;
    loadState(HState.createEmptyState(), null);
  }

  async function saveProject(saveAs) {
    const json = JSON.stringify(currentState, null, 2);
    const suggested = (currentState.meta.drawingNumber || 'harness-project').replace(/[^a-z0-9\-_]+/gi, '_') + '.hwproj.json';

    if (!isElectron) {
      const blob = new Blob([json], { type: 'application/json' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = suggested;
      a.click();
      clearDirty();
      setStatus('Proje indirildi (tarayici onizleme modu): ' + suggested);
      return;
    }

    const res = saveAs
      ? await window.harnessAPI.saveProjectAs({ json, suggestedName: suggested })
      : await window.harnessAPI.saveProject({ json, suggestedName: suggested, existingPath: currentFilePath });

    if (res.canceled) return;
    currentFilePath = res.filePath;
    clearDirty();
    setStatus(`Kaydedildi: ${currentFilePath}`);
  }

  async function openProject() {
    if (dirty && !window.confirm('Kaydedilmemis degisiklikler kaybolacak. Devam edilsin mi?')) return;

    if (!isElectron) {
      const input = document.createElement('input');
      input.type = 'file';
      input.accept = '.json';
      input.addEventListener('change', () => {
        const file = input.files[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onload = () => {
          try {
            const parsed = JSON.parse(reader.result);
            loadState(normalizeState(parsed), null);
          } catch (e) {
            alert('Dosya okunamadi: ' + e.message);
          }
        };
        reader.readAsText(file);
      });
      input.click();
      return;
    }

    const res = await window.harnessAPI.openProject();
    if (res.canceled) return;
    try {
      const parsed = JSON.parse(res.json);
      loadState(normalizeState(parsed), res.filePath);
    } catch (e) {
      alert('Dosya okunamadi: ' + e.message);
    }
  }

  function normalizeState(parsed) {
    const base = HState.createEmptyState();
    return Object.assign(base, parsed);
  }

  async function exportPdf() {
    HState.syncAutoBom(currentState);
    HState.syncAutoTestPlan(currentState);
    renderAll();
    const svgEl = document.getElementById('canvasSvg');
    const html = HPdf.buildPdfHtml(currentState, svgEl);
    const suggested = (currentState.meta.drawingNumber || 'harness-report').replace(/[^a-z0-9\-_]+/gi, '_') + '.pdf';

    if (!isElectron) {
      const w = window.open('', '_blank');
      w.document.write(html);
      w.document.close();
      setStatus('Tarayici onizleme modu: PDF olusturma yalnizca masaustu uygulamasinda calisir. Onizleme yeni sekmede acildi (Ctrl+P ile PDF olarak kaydedebilirsiniz).');
      return;
    }

    setStatus('PDF olusturuluyor...');
    const res = await window.harnessAPI.exportPdf({ html, suggestedName: suggested });
    if (res.canceled) { setStatus('PDF disa aktarma iptal edildi.'); return; }
    setStatus('PDF olusturuldu: ' + res.filePath);
  }

  function applyVersionBadge() {
    if (!window.HVersion) return;
    const n = document.getElementById("brandName");
    const v = document.getElementById("brandVer");
    if (n) n.textContent = HVersion.APP_NAME;
    if (v) v.textContent = "v" + HVersion.APP_VERSION;
    document.title = HVersion.full();
  }

  function init() {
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

    initLibModal();

    const antetOverlay = document.getElementById('antetModalOverlay');
    document.getElementById('btnAntet').addEventListener('click', () => { antetOverlay.style.display = 'flex'; renderRevisionEditor(); renderMfgNotesEditor(); });
    document.getElementById('btnAddRevision').addEventListener('click', () => {
      currentState.revisionHistory.push({ id: HState.nextId('rev'), no: '', date: new Date().toISOString().slice(0, 10), bs: '', tr: '', description: '' });
      markDirty(); renderRevisionEditor();
    });
    document.getElementById('btnAddMfgNote').addEventListener('click', () => {
      currentState.manufacturingNotes.push('');
      markDirty(); renderMfgNotesEditor();
    });
    document.getElementById('btnAntetClose').addEventListener('click', () => { antetOverlay.style.display = 'none'; });
    antetOverlay.addEventListener('mousedown', (e) => { if (e.target === antetOverlay) antetOverlay.style.display = 'none'; });

    HDiagram.init({ svg: document.getElementById('canvasSvg'), getState, onChange, onEdit: markDirty });
    HNotes.init({ container: document.getElementById('notesPanel'), getState, onChange, onEdit: markDirty });
    HBom.init({ container: document.getElementById('bomPanel'), getState, onChange, onEdit: markDirty });
    HTestPlan.init({ container: document.getElementById('testplanPanel'), getState, onChange, onEdit: markDirty });

    loadState(HState.demoState(), null);
  }

  document.addEventListener('DOMContentLoaded', init);
})();
