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

  const esc = (v) => '"' + String(v == null ? '' : v).replace(/"/g, '""') + '"';

  /* Kesim listesi CSV bloğu. core/cutlength.js yüklü değilse BOŞ dizi döner —
     malzeme listesi CSV'si eskisi gibi çalışmaya devam eder. */
  function cutCsvLines(state) {
    if (!window.HCutLength || !HCutLength.analyze) return [];
    const res = HCutLength.analyze(state, null);
    const out = ['', esc('# KESİM LİSTESİ')];
    /* Payların değerleri ve boş olanların gerekçesi başlıkta taşınır: CSV'yi
       tek başına okuyan kişi hangi payın uygulanmadığını görebilmelidir. */
    HCutLength.PARAM_DEFS.forEach((d) => {
      const v = res.params[d.key];
      out.push([esc('# ' + d.tr + ' (' + d.unit + ')'),
        esc(v === null ? 'girilmedi — uygulanmadı' : v)].join(';'));
    });
    out.push([esc('# Hesaplanan / toplam tel'), esc(res.summary.computed + ' / ' + res.summary.wireCount)].join(';'));
    out.push('');
    out.push(['#', 'Tel', 'Uç A', 'Uç B', 'Boy Kaynağı', 'Güzergâh (mm)',
      'Uç A Payı (mm)', 'Uç B Payı (mm)', 'Servis Kıvrımı (mm)', 'Kesim Boyu (mm)',
      'AWG', 'Renk', 'Etiket', 'Eksik'].map(esc).join(';'));
    res.rows.forEach((r, i) => {
      out.push([
        i + 1, r.label, r.endALabel, r.endBLabel,
        r.lengthMode === 'segment' ? 'demet parçası' : 'elle',
        r.routeMm,
        r.ends[0].mm === null ? 'BİLİNMİYOR' : r.ends[0].mm,
        r.ends[1].mm === null ? 'BİLİNMİYOR' : r.ends[1].mm,
        r.serviceApplied ? r.serviceMm : 'uygulanmadı',
        r.cutMm === null ? 'HESAPLANAMADI' : r.cutMm,
        r.awg, r.colorCode, r.markerText, r.missing.join(' ')
      ].map(esc).join(';'));
    });
    return out;
  }

  function toCsv(state) {
    const head = ['#', 'Kalem', 'Ref Des', 'Parça No', 'EHSİM Stok No', 'Açıklama', 'Miktar', 'Birim', 'Üretici', 'Not'];
    const lines = [head.map(esc).join(';')];
    state.bom.forEach((r, i) => {
      lines.push([i + 1, r.item, r.refDes, r.partNumber, r.ehsimStockNo, r.description, r.qty, r.unit, r.manufacturer, r.notes].map(esc).join(';'));
    });
    cutCsvLines(state).forEach((l) => lines.push(l));
    return '﻿' + lines.join('\r\n');
  }

  /* ================= Kesim Listesi =================
   *
   * Tezgâhta kesilen tel, uçtan uca mesafe DEĞİLDİR:
   *   kesim boyu = güzergâh boyu + uç payları + servis kıvrımı
   * Hesabın tamamı ve her payın KAYNAĞI core/cutlength.js başında yazılıdır.
   *
   * Paylar proje dosyasında (state.cutParams) tutulur; imalat evrakının
   * parçasıdır ve projeyle birlikte taşınır.
   */

  function cutParamsOf(state) {
    if (!state.cutParams || typeof state.cutParams !== 'object') {
      state.cutParams = HCutLength.normalizeParams(null);
    }
    return state.cutParams;
  }

  function renderCutParams(state) {
    const box = h('div', 'cirris-params');
    box.appendChild(h('div', 'cirris-params-title', 'Kesim Payları'));
    const params = cutParamsOf(state);

    HCutLength.PARAM_DEFS.forEach((d) => {
      const fld = h('div', 'fld');
      fld.appendChild(h('label', null, d.tr + ' (' + d.unit + ')'));
      const inp = document.createElement('input');
      inp.type = 'number';
      if (d.min != null) inp.min = d.min;
      if (d.max != null) inp.max = d.max;
      if (d.step != null) inp.step = d.step;
      if (d.placeholder) inp.placeholder = d.placeholder;
      inp.value = params[d.key] == null ? '' : String(params[d.key]);
      /* change: her tuş vuruşunda değil, onayda uygulanır — aksi hâlde tablo
         yeniden çizilir ve alan odağı kaybolurdu. */
      inp.addEventListener('change', () => {
        const next = Object.assign({}, params);
        next[d.key] = inp.value === '' ? null : inp.value;
        state.cutParams = HCutLength.normalizeParams(next);
        onChange('kesim-pay');
      });
      fld.appendChild(inp);
      fld.appendChild(h('div', 'fld-hint', d.hint));
      box.appendChild(fld);
    });
    return box;
  }

  function renderCutList(state) {
    const wrap = h('div', 'cut-list-block');
    const res = HCutLength.analyze(state, null);

    const header = h('div', 'panel-header');
    const left = h('div');
    left.appendChild(h('h2', null, 'Kesim Listesi'));
    left.appendChild(h('div', 'panel-sub',
      res.summary.wireCount + ' tel · ' + res.summary.computed + ' tanesinin kesim boyu hesaplandı' +
      (res.summary.missing ? ' · ' + res.summary.missing + ' tel eksik veri' : '') +
      (res.summary.totalCutMm != null ? ' · hesaplananların toplamı ' + res.summary.totalCutMm + ' mm' : '')));
    header.appendChild(left);
    wrap.appendChild(header);

    wrap.appendChild(h('div', 'panel-hint',
      'Kesim boyu = güzergâh boyu + her iki uçtaki pay + servis kıvrımı. Güzergâh boyu, telin uç ' +
      'varlıkları arasındaki demet gövdesidir; konektörün arkasından kontağa kadarki mesafe güzergâha ' +
      'dahil değildir, uç payı olarak eklenir. Konektör uçlarında pay konektörün kendi kaydından ' +
      '(dal mesafesi + soyma boyu) gelir; diğer uç türlerinin payları aşağıda girilir. ' +
      'Boş bırakılan pay UYDURULMAZ: o uca sahip tellerin kesim boyu hesaplanmaz.'));

    if (!res.summary.serviceApplied) {
      wrap.appendChild(h('div', 'panel-hint',
        'Servis kıvrımı girilmedi ve hesaba KATILMADI. Bu pay için sayı veren bir standart ' +
        'bilinmiyor; değer müşteri şartnamesinden ya da atölye uygulamasından gelir.'));
    }

    wrap.appendChild(renderCutParams(state));

    const table = document.createElement('table');
    table.className = 'data-table';
    const thead = document.createElement('tr');
    ['#', 'Tel', 'Uçlar', 'Boy Kaynağı', 'Güzergâh (mm)', 'Uç A Payı', 'Uç B Payı',
      'Servis (mm)', 'Kesim Boyu (mm)', 'AWG', 'Renk', 'Not'].forEach((t) => {
        const th = document.createElement('th'); th.textContent = t; thead.appendChild(th);
      });
    table.appendChild(thead);

    const td = (text, cls) => {
      const c = document.createElement('td');
      c.textContent = text;
      if (cls) c.className = cls;
      return c;
    };
    const endCell = (e) => {
      const c = document.createElement('td');
      c.textContent = e.mm === null ? '— bilinmiyor —' : String(e.mm);
      c.title = e.kindTr + ' — ' + e.source +
        (e.parts.length ? '  (' + e.parts.map((x) => x.tr + ' ' + x.mm).join(' + ') + ')' : '');
      return c;
    };

    res.rows.forEach((r, i) => {
      const tr = document.createElement('tr');
      tr.appendChild(td(String(i + 1)));
      tr.appendChild(td(r.label));
      tr.appendChild(td(r.endALabel + ' → ' + r.endBLabel));
      tr.appendChild(td(r.lengthMode === 'segment' ? 'demet parçası' : 'elle'));
      tr.appendChild(td(String(r.routeMm)));
      tr.appendChild(endCell(r.ends[0]));
      tr.appendChild(endCell(r.ends[1]));
      tr.appendChild(td(r.serviceApplied ? String(r.serviceMm) : 'uygulanmadı'));
      tr.appendChild(td(r.cutMm === null ? '—' : String(r.cutMm)));
      tr.appendChild(td(r.awg || '—'));
      tr.appendChild(td(r.colorCode || '—'));
      tr.appendChild(td(r.missing.join(' ')));
      table.appendChild(tr);
    });
    wrap.appendChild(table);

    if (!res.rows.length) {
      wrap.appendChild(h('div', 'empty-note', 'Projede tel yok; kesim listesi boş.'));
    }
    return wrap;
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
    csvBtn.title = 'Malzeme listesini ve kesim listesini CSV olarak indir';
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

    /* Kesim listesi — core/cutlength.js yüklü değilse bölüm sessizce atlanır
       (script satırı index.html'de bulunmayabilir); sayfa çökmez. */
    if (window.HCutLength && HCutLength.analyze) {
      container.appendChild(renderCutList(state));
    }
  }

  function init(opts) {
    container = opts.container;
    getState = opts.getState;
    onChange = opts.onChange;
    onEdit = opts.onEdit || opts.onChange;
  }

  window.HBom = { init, render, toCsv, cutCsvLines };
})();
