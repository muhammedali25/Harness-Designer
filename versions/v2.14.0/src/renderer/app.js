/* Harness Designer - uygulama başlatma ve genel kabuk */
(function () {
  let currentState = HSchema.createEmpty();
  let currentFilePath = null;
  let dirty = false;
  let activeTab = 'diagram';

  const isElectron = !!(window.harnessAPI);

  /* ---- Otomatik kayıt durumu ----
   * Zaman damgaları yalnızca burada tutulur; "yazılsın mı" kararını
   * HAutosave.planWrite() verir (saf mantık, core/autosave.js).
   *
   * autosaveArmed: kurtarma kaydı OKUNUP kullanıcıya sorulana kadar false
   * kalır. Sebebi bir sıralama tuzağıdır: açılışta loadState(demo) çağrılır,
   * o da clearDirty() çağırır, clearDirty ise kurtarma kaydını siler. Bayrak
   * olmasaydı, uygulama daha kullanıcıya sormadan kurtarılacak işi silerdi. */
  let autosaveArmed = false;
  let autosaveLastEditAt = null;
  let autosaveLastWriteAt = null;
  let autosaveBusy = false;
  let autosaveFailed = false;
  let autosaveTimer = null;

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
    /* Otomatik kaydın zamanlaması buradan beslenir. Damga her düzenlemede
     * yenilenir ama YAZMA yapılmaz — yazma kararı zamanlayıcıda verilir
     * (gerekçe: core/autosave.js "NEDEN İKİ ZAMANLAMA BİRDEN"). */
    autosaveLastEditAt = Date.now();
    if (isElectron) window.harnessAPI.setDirty(true);
    refreshDirtyIndicator();
  }

  function clearDirty() {
    invalidateDrcBadges();
    dirty = false;
    if (isElectron) window.harnessAPI.setDirty(false);
    refreshDirtyIndicator();
    /* KULLANICI GERÇEKTEN KAYDETTİ → KURTARMA KAYDI SİLİNİR.
     * Kalsaydı bir sonraki açılışta "kurtarılacak iş var" denip ARTIK ESKİ
     * olan bir kopya önerilirdi; kullanıcı onu kabul ederse kaydettiği
     * sürümün üstüne eski hâli gelirdi. Yani bayat kurtarma kaydı, koruma
     * değil veri kaybı kaynağıdır.
     * autosaveArmed denetimi açılış sırası içindir (yukarıdaki gerekçe). */
    autosaveLastEditAt = null;
    autosaveLastWriteAt = null;
    autosaveFailed = false;
    if (autosaveArmed) {
      recoveryClear();
      updateAutosavePill();
    }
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

  /* Araç çubuğundaki düğmeler ve Düzen menüsündeki satırlar aynı durumu
   * gösterir: menüde tıklanabilir görünen ama hiçbir şey yapmayan bir "Geri
   * Al" satırı, kullanıcıya komutun bozuk olduğunu düşündürür. */
  function refreshHistoryButtons(st) {
    [['btnUndo', st.canUndo], ['mnUndo', st.canUndo],
      ['btnRedo', st.canRedo], ['mnRedo', st.canRedo]].forEach(([id, on]) => {
      const el = document.getElementById(id);
      if (el) el.disabled = !on;
    });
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

  /* Antet penceresini açar. ÜÇ yerden çağrılıyor (üst çubuk düğmesi, Dosya
   * menüsü, PDF kapısındaki "Antette düzelt"); açma sırası — pencereyi göster,
   * sonra düzenleyicileri tazele — üç yerde de aynı olmak zorunda, o yüzden
   * tek işlevde toplandı. */
  function openAntet() {
    const overlay = document.getElementById('antetModalOverlay');
    if (!overlay) return;
    overlay.style.display = 'flex';
    renderRevisionEditor();
    renderMfgNotesEditor();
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

  /* ================= Kütüphane =================
   *
   * Kütüphane penceresinin TAMAMI ui/library.js'e taşındı (sekmeler, arama,
   * detay, kategori başına form). app.js burada yalnızca pencereyi AÇAR —
   * kabuk dosyasının işi budur. Sembol önizlemesi burada kaldı çünkü onu
   * kullanan asıl yer aşağıdaki "Ekle" menüsüdür. */

  function libSymbolPreview(symbolType) {
    const m = HSymbols.symbolMeta(symbolType);
    const pad = 6;
    const w = m.len + pad * 2, hh = m.h + pad * 2;
    return '<svg viewBox="' + (-m.len - pad) + ' ' + (-hh / 2) + ' ' + w + ' ' + hh + '" class="lib-sym">' + m.svg + '</svg>';
  }

  function openLibrary(tabId, focusId) {
    if (!window.HLibraryUi) { toast('Kütüphane modülü yüklenemedi.', 'error'); return; }
    HLibraryUi.open(tabId, focusId);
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

  function closeAllDropdowns() {
    document.querySelectorAll('.dropdown.open').forEach((d) => d.classList.remove('open'));
    document.querySelectorAll('.dropdown-item.mb-active').forEach((i) => i.classList.remove('mb-active'));
  }

  /* YALNIZCA menü çubuğunu kapatır. Ayrımın nedeni: menü çubuğundaki bir
   * komut alt bardaki Görünüm panelini AÇABİLİR ("Görünüm Anahtarları…").
   * Komut satırı hepsini kapatsaydı, az önce açılan paneli de kapatırdı —
   * düğme hiçbir şey yapmıyor gibi görünürdü. */
  function closeMenubar() {
    document.querySelectorAll('#menubar .dropdown.open').forEach((d) => d.classList.remove('open'));
    document.querySelectorAll('#menubar .dropdown-item.mb-active').forEach((i) => i.classList.remove('mb-active'));
  }

  function initDropdowns() {
    document.querySelectorAll('[data-dd-toggle]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const dd = btn.parentElement;
        const wasOpen = dd.classList.contains('open');
        closeAllDropdowns();
        dd.classList.toggle('open', !wasOpen);
      });
    });
    document.addEventListener('click', closeAllDropdowns);
    /* Menü çubuğundaki komutlar seçilince menü kapanır. Eskiden bu yalnızca
     * #ddFileMenu için yapılıyordu; menü çubuğu beş menüye çıkınca kural
     * çubuğun tamamına genelleştirildi — menü başına bağlayıcı yazmak,
     * unutulan menünün açık kalmasıyla biterdi. Alt bardaki görünüm paneli
     * bilinçli olarak DIŞARIDA: orada arka arkaya birkaç anahtar çevrilir. */
    document.querySelectorAll('#menubar .dropdown-item').forEach((it) => {
      it.addEventListener('click', () => closeMenubar());
    });

    initMenubarNav();
    buildAddMenu();
  }

  /* ================= Menü çubuğu gezinmesi =================
   *
   * İki davranış eklenir; ikisi de masaüstü menü çubuklarının yerleşik
   * beklentisidir ve olmadıklarında menü "yarım" hissettirir:
   *
   *   1. FARE: bir menü açıkken başka bir menü başlığının ÜSTÜNE gelmek o
   *      menüyü açar (tıklamak gerekmez). Menüler arasında gezinirken her
   *      seferinde tıklamak zorunda kalmak masaüstü alışkanlığını bozar.
   *
   *   2. KLAVYE: ↓/↑ satırlar arasında, ←/→ menüler arasında gezinir,
   *      Enter seçer (düğmenin kendi tıklaması), Esc kapatır ve odağı menü
   *      başlığına geri verir. Klavyeyle açılan bir menüde ok tuşu çalışmazsa
   *      menü fareye mahkûm olur.
   *
   * Ayraçlar ve kilitli satırlar atlanır: gezinme yalnızca SEÇİLEBİLİR
   * satırlarda durur, yoksa kullanıcı boş satırda takılır. */

  function menubarMenus() {
    return Array.from(document.querySelectorAll('#menubar .dropdown'));
  }

  /* Gizlenmiş satırlar da elenir: "Son Açılanlar" bölümünde liste boşken
   * "Listeyi Temizle" satırı display:none olur. Yalnızca disabled bakılsaydı,
   * ok tuşuyla gezerken görünmeyen bir satıra odak düşer ve menü kilitlenmiş
   * gibi görünürdü. */
  function menuItems(dd) {
    return Array.from(dd.querySelectorAll('.dropdown-item'))
      .filter((b) => !b.disabled && b.style.display !== 'none');
  }

  function highlightItem(dd, idx) {
    const items = menuItems(dd);
    if (!items.length) return;
    items.forEach((b) => b.classList.remove('mb-active'));
    const el = items[(idx + items.length) % items.length];
    el.classList.add('mb-active');
    el.focus();
  }

  function moveInMenu(dd, dir) {
    const items = menuItems(dd);
    if (!items.length) return;
    const cur = items.findIndex((b) => b.classList.contains('mb-active'));
    highlightItem(dd, cur < 0 ? (dir > 0 ? 0 : items.length - 1) : cur + dir);
  }

  /* Yan menüye geçer. Menü AÇIKSA yan menü de açılır ve ilk satırı işaretlenir
   * (masaüstü menü çubuğu davranışı); menü kapalıyken yalnızca odak kayar —
   * çubukta ok tuşuyla dolaşmak menü açmamalı. */
  function moveToMenu(dd, dir) {
    const menus = menubarMenus();
    const i = menus.indexOf(dd);
    if (i < 0) return;
    const wasOpen = dd.classList.contains('open');
    const next = menus[(i + dir + menus.length) % menus.length];
    closeAllDropdowns();
    if (wasOpen) {
      next.classList.add('open');
      highlightItem(next, 0);
      return;
    }
    const toggle = next.querySelector('[data-dd-toggle]');
    if (toggle) toggle.focus();
  }

  function initMenubarNav() {
    const bar = document.getElementById('menubar');
    if (!bar) return;

    menubarMenus().forEach((dd) => {
      dd.addEventListener('mouseenter', () => {
        /* Yalnızca ZATEN bir menü açıkken devral: menü kapalıyken fareyi
         * çubuğun üstünden geçirmek menü açmamalı. */
        const anyOpen = document.querySelector('#menubar .dropdown.open');
        if (!anyOpen || anyOpen === dd) return;
        closeAllDropdowns();
        dd.classList.add('open');
      });
    });

    bar.addEventListener('keydown', (e) => {
      const dd = e.target.closest ? e.target.closest('.dropdown') : null;
      if (!dd) return;
      const open = dd.classList.contains('open');

      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        closeAllDropdowns();
        const toggle = dd.querySelector('[data-dd-toggle]');
        if (toggle) toggle.focus();
        return;
      }
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        if (!open) { closeAllDropdowns(); dd.classList.add('open'); highlightItem(dd, 0); }
        else moveInMenu(dd, 1);
        return;
      }
      if (e.key === 'ArrowUp') {
        e.preventDefault();
        if (!open) { closeAllDropdowns(); dd.classList.add('open'); highlightItem(dd, -1); }
        else moveInMenu(dd, -1);
        return;
      }
      if (e.key === 'ArrowRight') { e.preventDefault(); moveToMenu(dd, 1); return; }
      if (e.key === 'ArrowLeft') { e.preventDefault(); moveToMenu(dd, -1); }
    });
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
    pushRecent(currentFilePath);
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
    try { openParsed(JSON.parse(res.json), res.filePath); pushRecent(res.filePath); }
    catch (e) { toast('Dosya okunamadı: ' + e.message, 'error', 5000); }
  }

  /* ================= Otomatik kayıt ve kurtarma =================
   *
   * KARARLARIN GEREKÇESİ core/autosave.js BAŞLIĞINDADIR (neden kullanıcının
   * dosyasına yazılmaz, neden localStorage değil, neden iki zamanlama birden).
   * Burada yalnızca o kararların arayüz ve depolama tarafı durur.
   *
   * İKİ DEPO, TEK ARAYÜZ
   *   Electron : main.js, userData/recovery/autosave.json (geçici dosya+taşıma).
   *   Tarayıcı : IndexedDB. localStorage DEĞİL — proje JSON'u megabaytlara
   *              çıkar ve localStorage kotası kullanıcı kütüphanesiyle
   *              paylaşılır; doldurursak kütüphane yazılamaz olur.
   *   Aşağıdaki üç işlev (recoveryWrite/Read/Clear) bu farkı gizler ve HİÇBİR
   *   KOŞULDA reddedilen bir söz (rejected promise) döndürmez: otomatik kayıt
   *   arka plan güvencesidir, başarısızlığı kullanıcının işini durduramaz.
   *
   * GEÇMİŞLE İLİŞKİSİ YOKTUR
   *   Otomatik kayıt HHistory.commit() ÇAĞIRMAZ ve durumu DEĞİŞTİRMEZ; yalnızca
   *   okuyup diske yazar. Bu yüzden kullanıcının Ctrl+Z'si otomatik kaydı geri
   *   almaz, otomatik kayıt da geri alma yığınına adım eklemez.
   *
   * TEMİZ KAPANIŞTA SİLME
   *   Electron'da main.js'teki 'close' işleyicisi siler (orada gerekçesi var).
   *   Tarayıcı kipinde beforeunload üzerinden SİLİNMEZ: orada yapılacak
   *   IndexedDB işlemi eşzamansızdır ve sayfa kapanırken tamamlanacağının
   *   garantisi yoktur — yarım kalan bir silme, kaydı bozuk bırakabilirdi.
   *   Zaten temiz belgede kayıt clearDirty() ile çoktan silinmiştir; geriye
   *   yalnızca "kaydedilmemiş işle sekmeyi kapatma" durumu kalır ki orada
   *   kaydın DURMASI zaten doğru davranıştır.
   */

  const IDB_NAME = 'harness-designer';
  const IDB_STORE = 'recovery';
  const IDB_KEY = 'autosave';

  /* Zamanlayıcı sıklığı. Kararın kendisi ucuz (birkaç sayı karşılaştırması),
   * asıl maliyet yazmada; bu yüzden sık bakıp nadiren yazmak doğru dengedir. */
  const AUTOSAVE_TICK_MS = 1000;

  function idbOpen() {
    return new Promise((resolve) => {
      let req;
      try { req = indexedDB.open(IDB_NAME, 1); } catch (e) { resolve(null); return; }
      req.onupgradeneeded = () => {
        try { req.result.createObjectStore(IDB_STORE); } catch (e) { /* zaten var */ }
      };
      req.onsuccess = () => resolve(req.result);
      /* Gizli kip, kapalı depolama izni ya da bozuk veritabanı: hepsinde
       * "kurtarma yok" gibi davranılır, uygulama açılmaya devam eder. */
      req.onerror = () => resolve(null);
      req.onblocked = () => resolve(null);
    });
  }

  function idbRun(mode, fn) {
    return idbOpen().then((db) => {
      if (!db) return null;
      return new Promise((resolve) => {
        let tx;
        try { tx = db.transaction(IDB_STORE, mode); } catch (e) { resolve(null); return; }
        let out = null;
        const req = fn(tx.objectStore(IDB_STORE));
        if (req) req.onsuccess = () => { out = req.result; };
        tx.oncomplete = () => { db.close(); resolve(out === undefined ? null : out); };
        /* KOTA AŞIMI BURADAN GEÇER: işlem iptal olur, söz null ile biter.
         * Sessizce başarısız olunur — uygulama kilitlenmez, yalnızca alt
         * bardaki gösterge "yazılamadı" der. */
        tx.onerror = () => { try { db.close(); } catch (e) {} resolve(null); };
        tx.onabort = () => { try { db.close(); } catch (e) {} resolve(null); };
      });
    }).catch(() => null);
  }

  /* json: metin. Dönüş: true = yazıldı. */
  async function recoveryWrite(json) {
    if (isElectron) {
      try {
        const res = await window.harnessAPI.autosaveWrite(json);
        return !!(res && res.ok);
      } catch (e) { return false; }
    }
    const ok = await idbRun('readwrite', (store) => store.put(json, IDB_KEY));
    /* put() sonucu anahtardır; işlem iptal olduysa null döner. */
    return ok !== null;
  }

  /* Dönüş: geçerli kurtarma kaydı ya da null. Bozuk / eksik / yabancı biçimli
   * her şey null'dır (HAutosave.parseRecord asla çökmez). */
  async function recoveryRead() {
    let raw = null;
    if (isElectron) {
      try {
        const res = await window.harnessAPI.autosaveRead();
        raw = (res && res.exists) ? res.json : null;
      } catch (e) { raw = null; }
    } else {
      raw = await idbRun('readonly', (store) => store.get(IDB_KEY));
    }
    if (!raw) return null;
    return HAutosave.parseRecord(raw);
  }

  async function recoveryClear() {
    if (isElectron) {
      try { await window.harnessAPI.autosaveClear(); } catch (e) { /* yoksay */ }
      return;
    }
    await idbRun('readwrite', (store) => store.delete(IDB_KEY));
  }

  /* Alt bardaki gösterge. Üç durum: yazılmadı / yazıldı (saatiyle) /
   * yazılamadı. Üçüncüsü bilerek görünür: koruma çalışmıyorsa kullanıcı bunu
   * bilmeli, yoksa var sandığı bir güvenceye dayanarak kaydetmeyi erteler. */
  function updateAutosavePill() {
    const dot = document.getElementById('autosaveDot');
    const txt = document.getElementById('autosaveText');
    const pill = document.getElementById('autosavePill');
    if (!txt || !dot) return;

    if (autosaveFailed) {
      dot.classList.remove('saved');
      dot.classList.add('failed');
      txt.textContent = 'Oto. kayıt: yazılamadı';
      if (pill) pill.title = 'Kurtarma kaydı yazılamadı (disk/kota). İşinizi Ctrl+S ile kaydedin.';
      return;
    }
    dot.classList.remove('failed');
    if (autosaveLastWriteAt) {
      dot.classList.add('saved');
      txt.textContent = 'Oto. kayıt: ' + HAutosave.formatTime(new Date(autosaveLastWriteAt).toISOString()).slice(11);
      if (pill) pill.title = 'Son otomatik kurtarma kaydı. Kendi proje dosyanızın üzerine YAZILMAZ; ' +
        'yalnızca çökme durumunda işi geri getirmek içindir.';
      return;
    }
    dot.classList.remove('saved');
    txt.textContent = 'Oto. kayıt: —';
    if (pill) pill.title = 'Kaydedilmemiş değişiklik yok — kurtarma kaydı tutulmuyor.';
  }

  async function runAutosave() {
    autosaveBusy = true;
    try {
      const rec = HAutosave.makeRecord(currentState, {
        filePath: currentFilePath,
        appVersion: HVersion.APP_VERSION
      });
      let json;
      /* Döngüsel referans ya da beklenmedik veri: yazma başarısız sayılır,
       * uygulama çalışmaya devam eder. */
      try { json = JSON.stringify(rec); } catch (e) { json = null; }
      const ok = json ? await recoveryWrite(json) : false;
      if (ok) {
        autosaveLastWriteAt = Date.now();
        autosaveFailed = false;
      } else {
        autosaveFailed = true;
      }
      updateAutosavePill();
    } finally {
      autosaveBusy = false;
    }
  }

  function autosaveTick() {
    if (!autosaveArmed || autosaveBusy || !window.HAutosave) return;
    const plan = HAutosave.planWrite({
      dirty,
      now: Date.now(),
      lastEditAt: autosaveLastEditAt,
      lastWriteAt: autosaveLastWriteAt
    });
    if (plan.write) runAutosave();
  }

  /* ---- Açılışta kurtarma ----
   * SESSİZCE YÜKLENMEZ, SORULUR. Kurtarma kaydı kullanıcının en son gördüğü
   * ekran olmayabilir (başka bir projeyi açmak üzere olabilir); sormadan
   * yüklemek, onun niyetinin yerine bizim tahminimizi koymak olurdu.
   * Kip üç bilgiyi verir: hangi proje, ne zaman yazıldı, içinde ne var. */
  function showRecoveryPrompt(rec) {
    return new Promise((resolve) => {
      const d = HAutosave.describe(rec, Date.now());

      const overlay = document.createElement('div');
      overlay.className = 'modal-overlay';
      const box = document.createElement('div');
      box.className = 'modal-box';
      box.style.width = '540px';
      overlay.appendChild(box);

      const h2 = document.createElement('h2');
      h2.textContent = 'Kurtarılacak çalışma var';
      box.appendChild(h2);

      const lead = document.createElement('div');
      lead.className = 'recovery-lead';
      lead.textContent = 'Uygulama en son düzgün kapatılmamış görünüyor. Aşağıdaki otomatik ' +
        'kurtarma kaydı bulundu. Bu kayıt sizin proje dosyanıza YAZILMADI — dosyanız en son ' +
        'kaydettiğiniz hâlindedir.';
      box.appendChild(lead);

      const facts = document.createElement('dl');
      facts.className = 'recovery-facts';
      const rows = [
        ['Proje', d.projectName + (d.drawingNumber ? '  ·  ' + d.drawingNumber : '')],
        ['Son otomatik kayıt', d.savedAtText + (d.savedAtRelative ? '  (' + d.savedAtRelative + ')' : '')],
        ['İçerik', d.itemsText],
        ['Dosya', d.filePath || 'Henüz kaydedilmemiş (dosya yolu yok)']
      ];
      rows.forEach(([k, v]) => {
        const dt = document.createElement('dt');
        dt.textContent = k;
        const dd = document.createElement('dd');
        dd.textContent = v;
        facts.appendChild(dt);
        facts.appendChild(dd);
      });
      box.appendChild(facts);

      const actions = document.createElement('div');
      actions.className = 'modal-actions';

      const finish = (choice) => { overlay.remove(); resolve(choice); };

      const recover = document.createElement('button');
      recover.textContent = 'Kurtar';
      recover.addEventListener('click', () => finish('recover'));
      actions.appendChild(recover);

      /* "Yoksay" GERÇEKTEN SİLER. Kaydı yerinde bırakmak, kullanıcıya
       * reddettiğini sandığı şeyi her açılışta yeniden sormak demektir;
       * düğmenin adı ile yaptığı iş ayrılırsa kipe güven kalmaz. */
      const discard = document.createElement('button');
      discard.className = 'btn-secondary';
      discard.textContent = 'Yoksay (sil)';
      discard.addEventListener('click', () => finish('discard'));
      actions.appendChild(discard);

      box.appendChild(actions);
      document.body.appendChild(overlay);
      /* Diğer kiplerin aksine zemine tıklayarak KAPANMAZ: burada verilecek
       * karar iki yönlü ve yıkıcıdır (kurtar / sil). Kazara kapatma, hangi
       * yorumu seçersek seçelim yanlış olurdu. */
      recover.focus();
    });
  }

  async function initAutosave() {
    /* Modül yüklenmediyse otomatik kayıt sessizce devre dışı kalır: kurtarma
     * yokluğu uygulamayı açılmaz yapmamalı (index.html yükleme sırası notu). */
    if (!window.HAutosave) return;

    /* SIRA ÖNEMLİ: önce OKU (henüz hiçbir şey silinmedi), sonra sor, en sonda
     * yazma/silme serbest bırakılır. Bkz. autosaveArmed. */
    let rec = null;
    try { rec = await recoveryRead(); } catch (e) { rec = null; }

    if (rec) {
      const choice = await showRecoveryPrompt(rec);
      let loaded = false;
      if (choice === 'recover') {
        try {
          const migrated = HMigrate.migrate(rec.state);
          loadState(migrated, rec.filePath || null);
          /* Kurtarılan içerik diskteki dosyadan FARKLIDIR; kirli işaretlenir
           * ki kullanıcı Ctrl+S'e basana kadar "kaydedildi" yazmasın. */
          markDirty();
          loaded = true;
          toast('Kurtarıldı. İşiniz henüz dosyaya yazılmadı — Ctrl+S ile kaydedin.', null, 5200);
          setStatus('Otomatik kurtarma kaydından geri yüklendi — kaydedilmedi.');
        } catch (e) {
          /* Kayıt geçerli görünüp taşıma sırasında patlarsa: örnek proje
           * ekranda kalır, kullanıcı boş ekranla baş başa bırakılmaz. */
          toast('Kurtarma kaydı yüklenemedi: ' + e.message, 'error', 5000);
        }
      }
      /* Kayıt SİLİNİR: kurtarıldıysa artık ekranda, yoksayıldıysa kullanıcı
       * öyle istedi. Tek istisna, kurtarmanın PATLADIĞI durumdur — orada dosya
       * yerinde bırakılır: elimizdeki tek kopyayı, onu okuyamadığımız için yok
       * etmek en kötü sonuçtur (kullanıcı en azından dosyayı inceleyebilir). */
      if (choice === 'discard' || loaded) await recoveryClear();
    }

    autosaveArmed = true;
    updateAutosavePill();
    if (autosaveTimer) clearInterval(autosaveTimer);
    autosaveTimer = setInterval(autosaveTick, AUTOSAVE_TICK_MS);
  }

  /* ================= Son açılan projeler =================
   *
   * Liste localStorage'da; NEDEN orada olduğu core/autosave.js başlığında.
   * Buradaki iş yalnızca okuma/yazma sarmalayıcıları ve menünün üretimi.
   *
   * TARAYICI KİPİNDE LİSTE YOKTUR
   *   Tarayıcı bir dosya YOLUNU yeniden açamaz — dosya seçici dışında dosya
   *   sistemine erişim yoktur. Yol biriktirip menüde göstermek, tıklandığında
   *   hiçbir şey yapamayan satırlar üretirdi. Bu yüzden o kipte liste hiç
   *   TUTULMAZ ve menüde bunun nedenini söyleyen tek bir açıklama satırı
   *   gösterilir.
   *   İLERİDE: File System Access API (showOpenFilePicker) tutamakları
   *   IndexedDB'de saklanabilir ve kullanıcıdan tek tıkla izin istenerek
   *   yeniden açılabilir. ŞİMDİ YAPILMADI: izin akışı, tarayıcı desteği ve
   *   tutamak geçerliliği ayrı bir tasarım işi; yarım yapılırsa "bazen açılan"
   *   bir liste olurdu ki hiç olmamasından kötüdür. */

  function readRecent() {
    try { return HAutosave.normalizeRecent(localStorage.getItem(HAutosave.RECENT_LS_KEY)); }
    catch (e) { return []; }
  }

  function writeRecent(list) {
    try { localStorage.setItem(HAutosave.RECENT_LS_KEY, JSON.stringify(list)); }
    catch (e) { /* kota / gizli kip: liste bir kolaylıktır, kaybı zararsızdır */ }
  }

  function pushRecent(filePath) {
    if (!isElectron || !window.HAutosave || !filePath) return;
    writeRecent(HAutosave.addRecent(readRecent(), filePath));
    renderRecentMenu();
  }

  function dropRecent(filePath) {
    if (!window.HAutosave) return;
    writeRecent(HAutosave.removeRecent(readRecent(), filePath));
    renderRecentMenu();
  }

  /* Silinmiş / taşınmış dosya BEKLENEN bir durumdur (arşivleme, ağ sürücüsü,
   * yeniden adlandırma). Çökmez: listeden düşürülür ve kullanıcıya söylenir. */
  async function openRecent(filePath) {
    if (dirty && !window.confirm('Kaydedilmemiş değişiklikler kaybolacak. Devam edilsin mi?')) return;

    let res = null;
    try { res = await window.harnessAPI.openProjectPath(filePath); }
    catch (e) { res = null; }

    if (!res || res.missing) {
      dropRecent(filePath);
      toast('Dosya bulunamadı, listeden çıkarıldı: ' + HAutosave.fileLabel(filePath), 'error', 5000);
      return;
    }
    try { openParsed(JSON.parse(res.json), filePath); pushRecent(filePath); }
    catch (e) {
      /* Dosya YERİNDE ama içeriği bozuk: listeden DÜŞÜRÜLMEZ. Yol hâlâ
       * geçerlidir; kullanıcı dosyayı düzeltip yeniden deneyebilir. */
      toast('Dosya okunamadı: ' + e.message, 'error', 5000);
    }
  }

  function renderRecentMenu() {
    const host = document.getElementById('recentList');
    const clearBtn = document.getElementById('btnClearRecent');
    if (!host) return;
    host.innerHTML = '';

    const note = (text) => {
      const el = document.createElement('div');
      el.className = 'recent-note';
      el.textContent = text;
      host.appendChild(el);
    };

    if (!isElectron) {
      note('Tarayıcı önizleme kipinde kullanılamaz: tarayıcı bir dosya yolunu yeniden açamaz.');
      if (clearBtn) clearBtn.style.display = 'none';
      return;
    }

    const list = readRecent();
    if (!list.length) {
      note('Henüz proje açılmadı.');
      if (clearBtn) clearBtn.style.display = 'none';
      return;
    }
    if (clearBtn) clearBtn.style.display = '';

    list.forEach((p) => {
      const btn = document.createElement('button');
      btn.className = 'dropdown-item recent-item';
      btn.title = p;
      const name = document.createElement('span');
      name.className = 'recent-name';
      name.textContent = HAutosave.fileLabel(p);
      btn.appendChild(name);
      const dir = HAutosave.fileDir(p);
      if (dir) {
        const d = document.createElement('span');
        d.className = 'recent-dir';
        d.textContent = dir;
        btn.appendChild(d);
      }
      /* Menüyü kapatma bağlayıcısı initDropdowns() içinde yalnızca AÇILIŞTA
       * var olan satırlara kuruluyor; bu satırlar sonradan üretildiği için
       * kapanma burada açıkça çağrılır. */
      btn.addEventListener('click', () => { closeMenubar(); openRecent(p); });
      host.appendChild(btn);
    });
  }

  /* ================= PDF dışa aktarma kapısı =================
   *
   * Kapının GEREKÇESİ core/exportgate.js başlığında yazılıdır; burada yalnızca
   * arayüz tarafı durur. Kural: kapı ÜRETİMDEN ÖNCE çalışır — engel varsa
   * HPdf.buildPdfHtml() hiç çağrılmaz, tarayıcı önizlemesi de açılmaz. Yarım
   * üretilmiş bir belgenin ekranda görünmesi bile onun paylaşılmasına yeter.
   */

  /* Bulgudaki hedefe gider: antet alanına odaklanır ya da sekmeye geçer. */
  function focusGateTarget(focus) {
    if (!focus) return;
    if (focus.type === 'tab') { switchTab(focus.tab); return; }
    if (focus.type === 'antet') {
      openAntet();
      const el = document.getElementById(focus.elId);
      if (el) {
        el.focus();
        if (el.select) { try { el.select(); } catch (e) { /* date girdisi seçilemez */ } }
        el.classList.add('field-flash');
        setTimeout(() => el.classList.remove('field-flash'), 1200);
      }
    }
  }

  /* Kapı raporunu gösterir.
   *   engel varsa  : "Oluştur" düğmesi YOKTUR — çıkış yolu düzeltmektir.
   *   yalnız uyarı : kullanıcı görüp "Yine de Oluştur" diyebilir.
   * onProceed yalnızca engel yokken çağrılabilir. */
  function showExportGate(report, onProceed) {
    const blocked = report.blockers.length > 0;

    const overlay = document.createElement('div');
    overlay.className = 'modal-overlay';
    const box = document.createElement('div');
    box.className = 'modal-box';
    box.style.width = '640px';
    overlay.appendChild(box);

    const h2 = document.createElement('h2');
    h2.textContent = blocked ? 'PDF oluşturulamaz' : 'PDF oluşturulmadan önce';
    box.appendChild(h2);

    const lead = document.createElement('div');
    lead.className = 'gate-lead ' + (blocked ? 'sev-error' : 'sev-warning');
    lead.textContent = blocked
      ? report.blockers.length + ' engel giderilmeden belge üretilmez. ' +
        'Bu belge imalata iner; kritik hata veya eksik antet ile dışarı çıkamaz.'
      : 'Engel yok. Aşağıdaki ' + report.warnings.length + ' eksik belgeyi durdurmaz, ' +
        'ancak yayımlamadan önce gözden geçirilmelidir.';
    box.appendChild(lead);

    /* Bulgu listesi — DRC panelinin görsel diliyle aynı (drc-* sınıfları). */
    function section(title, list, sevCls) {
      if (!list.length) return;
      const t = document.createElement('div');
      t.className = 'modal-section-title';
      t.textContent = title + ' (' + list.length + ')';
      box.appendChild(t);

      const group = document.createElement('div');
      group.className = 'drc-group ' + sevCls;
      list.forEach((f) => {
        const row = document.createElement('div');
        row.className = 'drc-item';
        const msg = document.createElement('div');
        msg.className = 'drc-msg';
        msg.textContent = f.message;
        row.appendChild(msg);
        if (f.hint) {
          const hint = document.createElement('div');
          hint.className = 'drc-hint';
          hint.textContent = f.hint;
          row.appendChild(hint);
        }
        if (f.focus) {
          const go = document.createElement('button');
          go.className = 'mini-btn';
          go.textContent = f.focus.type === 'antet' ? 'Antette düzelt' : 'Denetime git';
          go.addEventListener('click', () => { overlay.remove(); focusGateTarget(f.focus); });
          row.appendChild(go);
        }
        group.appendChild(row);
      });
      box.appendChild(group);
    }

    section('Engeller — düzeltilmeden PDF üretilmez', report.blockers, 'sev-error');
    section('Uyarılar — belgeyi durdurmaz', report.warnings, 'sev-warning');

    const actions = document.createElement('div');
    actions.className = 'modal-actions';

    const close = () => overlay.remove();

    if (!blocked) {
      const proceed = document.createElement('button');
      proceed.textContent = 'Yine de Oluştur';
      proceed.addEventListener('click', () => { close(); onProceed(); });
      actions.appendChild(proceed);
    }

    const cancel = document.createElement('button');
    cancel.className = 'btn-secondary';
    cancel.textContent = blocked ? 'Kapat' : 'Vazgeç';
    cancel.addEventListener('click', close);
    actions.appendChild(cancel);

    box.appendChild(actions);
    document.body.appendChild(overlay);
    overlay.addEventListener('mousedown', (e) => { if (e.target === overlay) close(); });
    cancel.focus();
  }

  async function exportPdf() {
    HDerive.syncAll(currentState);
    renderAll();

    /* Kapı modülü hiç yüklenmemişse üretim yapılmaz: kapıyı atlamak, kapıyı
     * hiç koymamakla aynı şeydir (core/exportgate.js — "fail closed"). */
    if (!window.HExportGate) {
      toast('Dışa aktarma denetimi yüklenemedi; PDF üretilmedi.', 'error', 5000);
      setStatus('PDF üretilmedi — denetim modülü yok.');
      return;
    }

    const report = HExportGate.check(currentState);
    if (!report.ok) {
      setStatus('PDF üretilmedi — ' + report.blockers.length + ' engel var.');
      showExportGate(report, null);
      return;
    }
    if (report.warnings.length) {
      showExportGate(report, () => { buildAndSendPdf(); });
      return;
    }
    buildAndSendPdf();
  }

  /* Kapıdan geçtikten SONRA çağrılır; kendisi denetim yapmaz. */
  async function buildAndSendPdf() {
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
        /* Açık menü EN ÖNCE kapanır: menü ekranın en üstündeki katmandır,
         * Esc'in altındaki pencereyi kapatması şaşırtıcı olurdu. */
        if (document.querySelector('.dropdown.open')) { closeAllDropdowns(); return; }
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

  /* Odak bir metin alanındaysa metni, değilse kanvastaki tüm öğeleri seçer. */
  function doSelectAll() {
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

  function doDelete() {
    if (HDiagram.deleteSelection()) toast('Seçili öğe silindi.');
  }

  function showAbout() {
    const overlay = document.createElement('div');
    overlay.className = 'modal-overlay';
    overlay.innerHTML = '<div class="modal-box" style="width:460px">' +
      '<h2>' + escHtml(HVersion.APP_NAME) + '</h2>' +
      '<div style="font-size:12.5px;line-height:1.6;color:var(--fg-muted)">' +
      'Sürüm <b>' + escHtml(HVersion.APP_VERSION) + '</b><br />' +
      'Askeri kablo demeti (harness) tasarım, montaj çizimi, malzeme listesi ve ' +
      'test planı üretim aracı.</div>' +
      '<div class="modal-actions"><button data-close>Kapat</button></div></div>';
    document.body.appendChild(overlay);
    const close = () => overlay.remove();
    overlay.querySelector('[data-close]').addEventListener('click', close);
    overlay.addEventListener('mousedown', (e) => { if (e.target === overlay) close(); });
  }

  /* ================= Menü çubuğu komutları =================
   *
   * Buradaki harita, işletim sistemi menüsünün (app/src/main.js) ve
   * initMenuBridge() içindeki commands nesnesinin AYNI komutlarını gösterir.
   * Yeni komut icat edilmez: tarayıcı önizlemesinde işletim sistemi menüsü
   * yoktur ve eskiden bu komutların çoğuna oradan hiç ulaşılamıyordu; menü
   * çubuğu o boşluğu kapatır. */
  function bindMenubar() {
    const map = {
      mnAntet: openAntet,
      /* Revizyon karşılaştırma: açık projeyi DEĞİŞTİRMEZ, yalnız okur.
         Kip kabuğunu ui/diffui.js kendi kurar, burada bağlanacak DOM yok. */
      mnDiffProject: () => { if (window.HDiffUi) HDiffUi.open(); },
      mnExportPdf: exportPdf,
      mnUndo: doUndo,
      mnRedo: doRedo,
      mnSelectAll: doSelectAll,
      mnDelete: doDelete,
      mnFind: openSearch,
      mnAutoLayout: () => HDiagram.autoArrange(),
      mnFit: () => HDiagram.fitToView(),
      mnZoomIn: () => HDiagram.setZoom(HDiagram.getView().zoom * 1.2),
      mnZoomOut: () => HDiagram.setZoom(HDiagram.getView().zoom / 1.2),
      mnTheme: toggleTheme,
      mnAbout: showAbout,
      btnLibraryManager: () => openLibrary(null)
    };
    Object.keys(map).forEach((id) => {
      const el = document.getElementById(id);
      if (el) el.addEventListener('click', map[id]);
    });

    /* Kütüphane sekmesine doğrudan açan kısa yollar. Sekme kimlikleri
     * ui/library.js TABS listesinden gelir; buradaki data-dd-lib değeri
     * tanınmazsa yönetici varsayılan sekmeyle açılır (sessiz kırılma yerine
     * çalışan bir pencere). */
    document.querySelectorAll('#menubar [data-dd-lib]').forEach((el) => {
      el.addEventListener('click', () => openLibrary(el.dataset.ddLib));
    });

    /* Görünüm anahtarları paneli alt bardadır; menü satırı onu açar. Olayın
     * yayılması DURDURULUR: yayılırsa belgeye bağlı "her tıkta menüleri kapat"
     * dinleyicisi az önce açtığımız paneli hemen kapatırdı. */
    const viewOpts = document.getElementById('mnViewOpts');
    if (viewOpts) {
      viewOpts.addEventListener('click', (e) => {
        e.stopPropagation();
        closeMenubar();
        const dd = document.getElementById('ddView');
        if (dd) dd.classList.add('open');
      });
    }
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
      delete: doDelete,
      selectAll: doSelectAll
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
    ['Ctrl + A', 'Tümünü seç'],
    ['Ctrl + L', 'Otomatik yerleşim'],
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

    /* Listeyi temizleme: kullanıcı hangi projeleri açtığını göstermek
     * istemeyebilir (paylaşılan makine, sunum). Onay sorulmaz — yıkıcı değil,
     * yalnızca bir kolaylık listesi siliniyor ve dosyalara dokunulmuyor. */
    const clearRecentBtn = document.getElementById('btnClearRecent');
    if (clearRecentBtn) {
      clearRecentBtn.addEventListener('click', () => {
        writeRecent([]);
        renderRecentMenu();
        toast('Son açılanlar listesi temizlendi.', null, 1800);
      });
    }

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

    if (window.HLibraryUi) HLibraryUi.init();
    /* getState AÇIK bağlanır: modül bağsız kalırsa HApp.getState()'e düşüyor,
       ama o dolaylı yol bağın koptuğunu gizler. */
    if (window.HDiffUi) HDiffUi.init({ getState });
    bindMenubar();
    initDropdowns();
    applyIcons();
    initShortcuts();
    initMenuBridge();
    initSearch();

    const antetOverlay = document.getElementById('antetModalOverlay');
    document.getElementById('btnAntet').addEventListener('click', openAntet);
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

    /* Otomatik kayıt EN SONDA kurulur: kurtarma kipi, örnek proje yüklendikten
     * sonra açılmalı ki kullanıcı "Yoksay" derse arkasında çalışan bir ekran
     * bulsun. initAutosave() eşzamansızdır ve BEKLENMEZ — açılışı bir dosya
     * okumasına bağlamak, disk yavaşsa uygulamayı donmuş gösterirdi. */
    renderRecentMenu();
    initAutosave();
  }

  window.HApp = {
    toast, getState, renderActiveTab, renderAll, switchTab, openSearch, closeSearch,
    /* Denetçideki "Kütüphanede göster" bağlantısı buradan geçer — ui/inspector.js
     * HLibraryUi'yi doğrudan çağırmasın diye kabuk üzerinden veriliyor. */
    openLibrary
  };

  document.addEventListener('DOMContentLoaded', init);
})();
