/* Montaj görünümü ve elle yerleşim etkileşimi. Yerleşim proje komutuyla kaydedilir. */
(function () {
  const TEXT = {
    tr: {
      drawing: 'Çizimi sığdır', page: 'Tüm sayfayı sığdır', out: 'Uzaklaştır',
      zoom: 'Yakınlaştır', actual: '%100', focus: 'Parçaya odaklan',
      toolbar: 'Montaj çizimi araçları', region: 'Montaj çizimi',
      hint: 'Ölçeksiz çizim · 1 Çizimi sığdır · 0 Tüm sayfayı sığdır · + / − Yakınlaştır',
      selected: 'Seçili parça: ', none: 'Parça seçilmedi',
      edit: 'Elle yerleştir', done: 'Yerleşimi bitir', reset: 'Otomatik yerleşim',
      auto: 'Otomatik düzen', manual: 'Elle düzenlendi',
      editHint: 'Parçayı sürükleyin veya seçip ok tuşlarıyla taşıyın. Shift daha büyük adım, Esc iptal.',
      resetHint: 'Elle taşınan parçaları otomatik düzene döndür',
      layoutSettings: 'Yerleşim Ayarları', root: 'Başlangıç konektörü',
      strategy: 'Yerleşim biçimi', classic: 'Klasik ana hat', balanced: 'Simetrik dağılım',
      chooseConnector: 'Çizimden konektör seçin', direction: 'Konektör yüzü',
      useRoot: 'Başlangıç yap', automaticChoice: 'Otomatik',
      left: '← Sol', right: 'Sağ →', up: '↑ Yukarı', down: '↓ Aşağı',
      routeSegment: 'Güzergâh parçası', selectRoute: 'Parça seçin',
      corridor: 'Geçiş koridoru', upper: 'Üstten', lower: 'Alttan',
      leftCorridor: 'Soldan', rightCorridor: 'Sağdan',
      lock: 'Konumu kilitle', unlock: 'Konum kilidini aç', locked: 'Parçanın çizim konumu kilitli',
      previewTitle: 'Yerleşim önizlemesi', before: 'Kayıtlı düzen', after: 'Önerilen düzen',
      apply: 'Yerleşimi uygula', cancel: 'Vazgeç', scope: 'Düzenleme kapsamı',
      whole: 'Kilitsiz tüm parçalar', selectedScope: 'Seçili parça', branchScope: 'Seçilen dal',
      mirrorScope: 'Seçili parçaları aynala', mirrorAxis: 'Dikey simetri ekseni X (çizim birimi)',
      mirrorTargets: 'Aynalanacak parçalar',
      layoutCrossings: 'Çizimde kesişen veya örtüşen güzergâh çiftleri',
      noPlan: 'Bu kapsamda geri alınacak elle yerleşim veya değişen yerleşim biçimi yok.',
      planWarning: 'Kilitli konumlar, pin bağlantıları ve ölçüler korunur.',
      sections: 'Demet kesiti', sectionRoute: 'İncelenecek dal', sectionPosition: 'Güzergâh konumu',
      sectionNotToScale: 'Şematik kesit · Damar konumları temsili',
      sectionLayer: 'Kaplama katmanı', sectionNoLayers: 'Bu parçada kayıtlı ortak kaplama yok.',
      sectionWires: 'Damarlar', sectionAt: 'Kayıtlı başlangıçtan uzaklık',
      sectionSteps: 'Ölçü eksik · Parça sırasına göre gez',
      sectionRadius: 'Kayıtlı bükülme yarıçapı', sectionMinimum: 'Proje alt sınırı',
      sectionShield: 'Kayıtlı ekran sonlandırmaları', sectionSplice: 'Ek parçasına giren teller',
      sectionTwist: 'Şematik büküm', sectionTurns: 'tur/m',
      sectionBranches: 'Dalları çizimde ayır',
      sectionNone: 'Kesit göstermek için geçerli bir kayıtlı güzergâh gerekir.',
      formboardPreview: 'Üretim şablonunu önizle', formboardPaper: 'Yaprak',
      formboardScreen: 'Ekran önizlemesi · Fiziksel 1:1 şablonu PDF’den yazdırın.',
      replay: 'Yerleşim sırasını oynat'
    },
    en: {
      drawing: 'Fit drawing', page: 'Fit full page', out: 'Zoom out',
      zoom: 'Zoom in', actual: '100%', focus: 'Focus on part',
      toolbar: 'Assembly drawing controls', region: 'Assembly drawing',
      hint: 'Not to scale · 1 Fit drawing · 0 Fit full page · + / − Zoom',
      selected: 'Selected part: ', none: 'No part selected',
      edit: 'Place manually', done: 'Finish placement', reset: 'Auto layout',
      auto: 'Automatic layout', manual: 'Manually arranged',
      editHint: 'Drag a part or select it and use the arrow keys. Shift moves farther, Esc cancels.',
      resetHint: 'Restore automatic placement for manually moved parts',
      layoutSettings: 'Layout Settings', root: 'Starting connector',
      strategy: 'Arrangement', classic: 'Classic trunk', balanced: 'Symmetric distribution',
      chooseConnector: 'Select a connector in the drawing', direction: 'Connector face',
      useRoot: 'Set as start', automaticChoice: 'Automatic',
      left: '← Left', right: 'Right →', up: '↑ Up', down: '↓ Down',
      routeSegment: 'Route segment', selectRoute: 'Select a segment',
      corridor: 'Routing corridor', upper: 'Over', lower: 'Under',
      leftCorridor: 'Via left', rightCorridor: 'Via right',
      lock: 'Lock position', unlock: 'Unlock position', locked: 'Part position is locked',
      previewTitle: 'Layout preview', before: 'Recorded layout', after: 'Proposed layout',
      apply: 'Apply layout', cancel: 'Cancel', scope: 'Layout scope',
      whole: 'All unlocked parts', selectedScope: 'Selected part', branchScope: 'Selected branch',
      mirrorScope: 'Mirror chosen parts', mirrorAxis: 'Vertical mirror axis X (drawing units)',
      mirrorTargets: 'Parts to mirror',
      layoutCrossings: 'Crossing or overlapping route pairs in the drawing',
      noPlan: 'There are no manual positions to reset or a new layout strategy to apply in this scope.',
      planWarning: 'Locked positions, pin connections and measurements are retained.',
      sections: 'Bundle section', sectionRoute: 'Branch to inspect', sectionPosition: 'Position along route',
      sectionNotToScale: 'Schematic section · Conductor positions are illustrative',
      sectionLayer: 'Covering layer', sectionNoLayers: 'No shared covering is recorded on this segment.',
      sectionWires: 'Conductors', sectionAt: 'Distance from the recorded start',
      sectionSteps: 'Measurements incomplete · Move by segment',
      sectionRadius: 'Recorded bend radius', sectionMinimum: 'Project minimum',
      sectionShield: 'Recorded shield terminations', sectionSplice: 'Wires entering splice',
      sectionTwist: 'Schematic twist', sectionTurns: 'turns/m',
      sectionBranches: 'Separate branch labels in the drawing',
      sectionNone: 'A valid recorded route is required to show a section.',
      formboardPreview: 'Preview formboard', formboardPaper: 'Sheet',
      formboardScreen: 'Screen preview · Print the physical 1:1 template from the PDF.',
      replay: 'Play the assembly sequence'
    }
  };
  const EDGE_SPACE = 16;
  const sheets = new WeakMap();
  const partSelector = '[data-assembly-ref], .as-sym[data-ref], .as-part[data-ref], .as-callout[data-ref]';
  const symbolSelector = '.as-sym[data-ref], .as-part[data-ref]';
  const placementSelector = '[data-assembly-key][data-assembly-x][data-assembly-y]';
  const routeSelector = 'path[data-segment-key]';
  const PREVIEW_INTERVAL_MS = 80;
  const DRAG_THRESHOLD_PX = 3;
  const nudgeDirection = {
    ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1]
  };

  function init(panel, options) {
    const previous = sheets.get(panel);
    if (previous) previous.dispose();
    const svg = panel.querySelector('.assembly-sheet > svg');
    const viewport = panel.querySelector('.assembly-viewport');
    const toolbar = panel.querySelector('.assembly-toolbar');
    if (!svg || !viewport || !toolbar) {
      sheets.delete(panel);
      return;
    }

    const config = options || {};
    const view = previous && previous.key === config.projectKey ? previous.view :
      { mode: config.overview ? 'overview' : 'drawing', zoom: 1, center: null, selected: null, selectedRoute: '',
        editing: false, settings: false, restoreFocus: null };
    const layout = config.layout;
    const advanced = layout?.advanced;
    const diagram = svg.querySelector('.as-diagram-content');
    const movables = layout && diagram ? [...diagram.querySelectorAll(placementSelector)] : [];
    const language = window.HI18n ? HI18n.getUiLang() : document.documentElement.lang;
    const text = TEXT[language === 'en' ? 'en' : 'tr'];
    const { x, y, width, height } = svg.viewBox.baseVal;
    const pageBounds = { x, y, width, height };
    const abort = new AbortController();
    const eventOptions = { signal: abort.signal };
    let observer;
    let measured = false;
    let drag = null;
    let previewTimer = null;
    let previewDiagram = null;
    let advancedRow;
    let syncAdvanced;
    let pickRoute;
    let layoutDialog;
    let formboardDialog;
    let sectionPanel;
    let lockButton;
    let guides;
    const settingsFocusTargets = new Map();

    toolbar.replaceChildren();
    toolbar.setAttribute('aria-label', text.toolbar);
    viewport.tabIndex = 0;
    viewport.setAttribute('role', 'region');
    viewport.setAttribute('aria-label', text.region);

    const hint = panel.querySelector('.assembly-hint');
    if (hint) hint.textContent = text.hint;

    const status = document.createElement('output');
    status.className = 'assembly-zoom';
    const selection = document.createElement('span');
    selection.className = 'assembly-selection';
    selection.setAttribute('role', 'status');
    selection.hidden = true;

    function group() {
      const div = document.createElement('div');
      div.className = 'assembly-controls';
      toolbar.appendChild(div);
      return div;
    }
    function button(row, id, label, action, ariaLabel) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'tbtn';
      b.dataset.assemblyAction = id;
      b.textContent = label;
      b.setAttribute('aria-label', ariaLabel || label);
      b.title = ariaLabel || label;
      b.addEventListener('click', action, eventOptions);
      row.appendChild(b);
      return b;
    }

    const fits = group();
    const drawingButton = button(fits, 'fit-drawing', text.drawing, () => fit('drawing'));
    const pageButton = button(fits, 'fit-page', text.page, () => fit('page'));
    const zoomControls = group();
    button(zoomControls, 'zoom-out', '−', () => change(1 / 1.25), text.out);
    zoomControls.appendChild(status);
    button(zoomControls, 'zoom-in', '+', () => change(1.25), text.zoom);
    button(zoomControls, 'actual', text.actual, () => manualZoom(1));
    const focusButton = button(group(), 'focus-part', text.focus, focusPart);
    let editButton;
    if (layout) {
      const controls = group();
      controls.classList.add('assembly-layout-controls');
      editButton = button(controls, 'edit-layout', text.edit, () => setEditing(!view.editing));
      editButton.disabled = movables.length === 0;
      const reset = button(controls, 'auto-layout', text.reset, resetPlacement);
      reset.disabled = !layout.manual && !layout.plan;
      reset.title = text.resetHint;
      const modeLabel = document.createElement('span');
      modeLabel.className = 'assembly-layout-status';
      modeLabel.textContent = layout.manual ? text.manual : text.auto;
      controls.appendChild(modeLabel);
      if (layout.setLock) {
        lockButton = button(controls, 'lock-position', text.lock, () => {
          const part = movables.find(item => refOf(item) === view.selected);
          if (!part) return;
          const key = part.dataset.assemblyKey;
          view.restoreFocus = key;
          if (!layout.setLock(key, anchorOf(part), !layout.locked?.has(key))) view.restoreFocus = null;
        });
      }
    }
    toolbar.appendChild(selection);
    if (advanced && movables.length) buildLayoutSettings();
    if (typeof config.sections === 'function' && diagram) buildSectionPanel();
    if (typeof config.formboardPreview === 'function' && window.HFormboard)
      button(group(), 'formboard-preview', text.formboardPreview, openFormboardPreview);

    function openFormboardPreview() {
      if (formboardDialog?.open) return;
      const board = config.formboardPreview();
      if (!board?.sheets?.length) return;
      const dialog = document.createElement('dialog');
      formboardDialog = dialog;
      dialog.className = 'modal-box assembly-formboard-preview';
      dialog.setAttribute('aria-label', text.formboardPreview);
      const title = document.createElement('h2');
      title.textContent = text.formboardPreview;
      const note = document.createElement('p');
      note.textContent = text.formboardScreen;
      const sheet = document.createElement('div');
      sheet.className = 'assembly-formboard-sheet';
      const actions = document.createElement('div');
      actions.className = 'assembly-plan-controls';
      const picker = appendChoice(actions, text.formboardPaper, 'formboard-sheet',
        board.sheets.map(page => [String(page.index), page.index + ' / ' + page.total]));
      const style = document.createElement('style');
      style.textContent = HFormboard.CSS;
      const showSheet = () => {
        const page = board.sheets.find(page => String(page.index) === picker.value);
        sheet.innerHTML = page?.svg || '';
        if (!page || window.HMotion?.reduced()) return;
        for (const [i, node] of [...sheet.querySelectorAll('.fb-node')].entries())
          node.style.setProperty('--assembly-formboard-pin', String(Math.min(10, i)));
        sheet.classList.add('assembly-formboard-replay');
      };
      const replay = button(actions, 'formboard-replay', text.replay, showSheet);
      replay.disabled = !!window.HMotion?.reduced();
      const close = button(actions, 'formboard-close', text.cancel, () => dialog.close());
      const warnings = document.createElement('ul');
      warnings.hidden = !board.warnings?.length;
      for (const warning of board.warnings || []) {
        const row = document.createElement('li');
        row.textContent = warning;
        warnings.appendChild(row);
      }
      dialog.append(title, note, actions, warnings, style, sheet);
      picker.addEventListener('change', showSheet, eventOptions);
      dialog.addEventListener('close', () => { dialog.remove(); formboardDialog = null; });
      dialog.addEventListener('keydown', event => {
        event.stopPropagation();
        window.HDialogKeyboard?.trapTab(event, dialog);
      });
      viewport.before(dialog);
      dialog.showModal();
      showSheet();
      close.focus();
    }

    function appendChoice(parent, caption, id, items) {
      const label = document.createElement('label');
      label.textContent = caption + ' ';
      const select = document.createElement('select');
      select.dataset.assemblyOption = id;
      for (const [value, text] of items) {
        const option = document.createElement('option');
        option.value = value;
        option.textContent = text;
        select.appendChild(option);
      }
      label.appendChild(select);
      parent.appendChild(label);
      return select;
    }

    function openLayoutPreview(rootRequest) {
      if (layoutDialog?.open) return;
      const dialog = document.createElement('dialog');
      layoutDialog = dialog;
      dialog.className = 'modal-box assembly-plan-dialog';
      dialog.setAttribute('aria-label', text.previewTitle);
      const title = document.createElement('h2');
      title.textContent = text.previewTitle;
      const controls = document.createElement('div');
      controls.className = 'assembly-plan-controls';
      const selected = movables.find(part => refOf(part) === view.selected);
      const routes = rootRequest ? [] : config.sections?.() || [];
      const scope = rootRequest ? null : appendChoice(controls, text.scope, 'plan-scope', [
        ['all', text.whole], ...(selected ? [['selected', text.selectedScope + ' · ' + refOf(selected)]] : []),
        ...(routes.length ? [['branch', text.branchScope]] : []), ['mirror', text.mirrorScope]
      ]);
      const route = rootRequest ? null : appendChoice(controls, text.sectionRoute, 'plan-route',
        routes.map(item => [item.key, item.label]));
      const strategy = rootRequest ? null : appendChoice(controls, text.strategy, 'plan-strategy',
        [['classic', text.classic], ['balanced', text.balanced]]);
      if (strategy) strategy.value = advanced?.strategy === 'balanced' ? 'balanced' : 'classic';
      const mirror = document.createElement('fieldset');
      mirror.className = 'assembly-mirror-controls';
      let axis;
      if (!rootRequest) {
        const name = document.createElement('legend');
        name.textContent = text.mirrorTargets;
        const field = document.createElement('label');
        field.textContent = text.mirrorAxis + ' ';
        axis = document.createElement('input');
        axis.type = 'number';
        axis.step = 'any';
        const rootPart = movables.find(part => part.dataset.assemblyKey === config.rootKey) || movables[0];
        axis.value = rootPart ? String(anchorOf(rootPart).x) : '0';
        field.append(axis);
        const targets = document.createElement('div');
        targets.className = 'assembly-mirror-targets';
        for (const part of movables) {
          const label = document.createElement('label');
          const check = document.createElement('input');
          check.type = 'checkbox';
          check.value = part.dataset.assemblyKey;
          check.disabled = !!layout.locked?.has(check.value);
          check.checked = part === selected && !check.disabled;
          label.append(check, document.createTextNode(' ' + refOf(part)));
          targets.append(label);
        }
        mirror.append(name, field, targets);
        controls.append(mirror);
      }
      const status = document.createElement('p');
      status.setAttribute('role', 'status');
      const comparison = document.createElement('div');
      comparison.className = 'assembly-plan-comparison';
      const picture = (caption, drawing) => {
        const area = document.createElement('figure');
        const label = document.createElement('figcaption');
        label.textContent = caption;
        const body = document.createElement('div');
        body.className = 'print-surface';
        if (drawing) body.innerHTML = drawing;
        area.append(label, body);
        comparison.appendChild(area);
        return body;
      };
      const originalSvg = svg.cloneNode(true);
      originalSvg.style.removeProperty('width');
      originalSvg.style.removeProperty('height');
      originalSvg.querySelectorAll('g.as-impact-paths,.assembly-section-highlight').forEach(node => node.remove());
      picture(text.before).appendChild(originalSvg);
      const proposed = picture(text.after);
      function measureCrossings(markup) {
        const paths = [...markup.querySelectorAll('.as-diagram-content path[data-a][data-b]')]
          .filter(path => ['as-wire', 'as-bundle-edge'].some(name => path.classList.contains(name)));
        const result = HAssembly.layoutCrossings(paths.map(path => path.getAttribute('d') || ''));
        result.dense.forEach(index => paths[index]?.classList.add('assembly-layout-hotspot'));
        return result.pairs;
      }
      const beforeCrossings = measureCrossings(originalSvg);
      const actions = document.createElement('div');
      actions.className = 'modal-actions';
      let plan;
      const apply = button(actions, 'apply-layout-plan', text.apply, () => {
        dialog.close();
        if (rootRequest) rootRequest.apply();
        else if (plan) layout.commitPlan(plan);
      });
      const close = button(actions, 'cancel-layout-plan', text.cancel, () => dialog.close());
      function refresh() {
        const scopeType = scope?.value || 'all';
        let keys = null;
        if (scopeType === 'selected' && selected) keys = [selected.dataset.assemblyKey];
        if (scopeType === 'branch') {
          const path = routes.find(item => item.key === route?.value);
          keys = [...new Set(path?.sections.flatMap(section => section.key.split('|')) || [])];
        }
        if (route) route.parentElement.hidden = scopeType !== 'branch';
        if (strategy) strategy.disabled = scopeType !== 'all';
        mirror.hidden = scopeType !== 'mirror';
        let mode = strategy?.value;
        if (scopeType === 'mirror') {
          keys = [...mirror.querySelectorAll('input[type="checkbox"]:checked')].map(check => check.value);
          const wanted = new Set(keys);
          mode = {
            type: 'mirror', axisX: axis.valueAsNumber,
            points: movables.filter(part => wanted.has(part.dataset.assemblyKey))
              .map(part => [part.dataset.assemblyKey, anchorOf(part)])
          };
        }
        plan = rootRequest ? null : layout.plan(keys, mode);
        const drawing = rootRequest?.svg || plan?.svg;
        proposed.replaceChildren();
        if (drawing) {
          proposed.innerHTML = drawing;
          proposed.classList.add('assembly-plan-reveal');
          if (scopeType === 'mirror') showMirrorAxis(proposed.querySelector('svg'), mode.axisX);
        }
        apply.disabled = !drawing;
        status.textContent = drawing ? text.planWarning + ' ' + text.layoutCrossings + ' · ' +
          beforeCrossings + ' → ' + measureCrossings(proposed) : text.noPlan;
      }
      controls.addEventListener('change', refresh);
      dialog.addEventListener('close', () => {
        dialog.remove();
        if (layoutDialog === dialog) layoutDialog = null;
      });
      dialog.addEventListener('keydown', event => {
        event.stopPropagation();
        window.HDialogKeyboard?.trapTab(event, dialog);
      });
      dialog.append(title, controls, status, comparison, actions);
      viewport.before(dialog);
      refresh();
      dialog.showModal();
      close.focus();
    }

    function showMirrorAxis(markup, x) {
      if (!markup || !Number.isFinite(x)) return;
      const { y, height } = markup.viewBox.baseVal;
      const line = document.createElementNS('http://www.w3.org/2000/svg', 'line');
      for (const [key, value] of Object.entries({ x1: x, x2: x, y1: y + 12, y2: y + height - 12 }))
        line.setAttribute(key, value);
      line.setAttribute('class', 'assembly-mirror-axis');
      line.setAttribute('aria-hidden', 'true');
      markup.append(line);
    }

    function buildSectionPanel() {
      const tools = group();
      const toggle = button(tools, 'bundle-section', text.sections, () => {
        if (!sectionPanel) {
          sectionPanel = createSectionPanel({ config, text, language, diagram, events: eventOptions });
          viewport.before(sectionPanel);
          sectionPanel.id = 'assembly-bundle-section';
          toggle.setAttribute('aria-controls', sectionPanel.id);
        } else {
          sectionPanel.hidden = !sectionPanel.hidden;
          sectionPanel.toggleHighlight();
        }
        toggle.setAttribute('aria-expanded', String(!sectionPanel.hidden));
      });
      toggle.setAttribute('aria-expanded', 'false');
    }

    function buildLayoutSettings() {
      const connectors = movables.filter((part) => part.dataset.assemblyKey.startsWith('connector:'));
      const collator = new Intl.Collator(language, { numeric: true });
      connectors.sort((a, b) => collator.compare(refOf(a), refOf(b)));
      advancedRow = document.createElement('div');
      advancedRow.className = 'assembly-layout-settings';
      advancedRow.setAttribute('role', 'group');
      advancedRow.setAttribute('aria-label', text.layoutSettings);
      advancedRow.id = 'assembly-layout-settings';
      advancedRow.hidden = !view.settings;
      const settings = button(toolbar, 'layout-settings', text.layoutSettings, () => {
        view.settings = !view.settings;
        advancedRow.hidden = !view.settings;
        settings.setAttribute('aria-expanded', String(view.settings));
      });
      settings.setAttribute('aria-controls', advancedRow.id);
      settings.setAttribute('aria-expanded', String(!!view.settings));

      function choice(label, id, row = advancedRow) {
        const field = document.createElement('label');
        field.className = 'assembly-layout-choice';
        const name = document.createElement('span');
        name.textContent = label;
        const select = document.createElement('select');
        select.dataset.assemblySetting = id;
        settingsFocusTargets.set(id, select);
        field.append(name, select);
        row.appendChild(field);
        return select;
      }

      function option(select, value, label) {
        const el = document.createElement('option');
        el.value = value;
        el.textContent = label;
        select.appendChild(el);
        return el;
      }

      function selectedConnector() {
        return connectors.find((part) => refOf(part) === view.selected);
      }

      function changeLayout(focus, action, refit) {
        cancelPlacement();
        window.HConnectionTraceView?.stop();
        const mode = view.mode;
        if (refit) view.mode = 'drawing';
        view.restoreFocus = focus;
        if (!action()) {
          view.mode = mode;
          view.restoreFocus = null;
          syncAdvanced();
        }
      }

      const root = choice(text.root, 'start-connector');
      const effective = connectors.find((part) => part.dataset.assemblyKey === advanced.effectiveRootKey);
      option(root, '', effective ? text.automaticChoice + ' (' + refOf(effective) + ')' : text.automaticChoice);
      const connectorKeys = new Set(connectors.map((part) => part.dataset.assemblyKey));
      connectors.forEach((part) => option(root, part.dataset.assemblyKey, refOf(part)));
      root.disabled = !connectors.length;
      root.addEventListener('change', () => {
        const next = root.value;
        proposeRoot(next);
      }, eventOptions);
      function proposeRoot(key) {
        const svg = advanced.previewRoot && advanced.previewRoot(key);
        if (!svg) {
          changeLayout('start-connector', () => advanced.setRoot(key), true);
          return;
        }
        syncAdvanced();
        openLayoutPreview({ svg,
          apply: () => changeLayout('start-connector', () => advanced.setRoot(key), true) });
      }

      const strategy = choice(text.strategy, 'strategy');
      option(strategy, 'classic', text.classic);
      option(strategy, 'balanced', text.balanced);
      strategy.addEventListener('change', () => {
        changeLayout('strategy', () => advanced.setStrategy(strategy.value), true);
      }, eventOptions);

      const direction = choice(text.direction, 'connector-direction');
      direction.parentElement.classList.add('assembly-layout-facing');
      const automaticDirection = option(direction, '', text.automaticChoice);
      for (const side of ['left', 'right', 'up', 'down']) option(direction, side, text[side]);
      direction.addEventListener('change', () => {
        const part = selectedConnector();
        if (!part) return;
        const key = part.dataset.assemblyKey;
        const next = direction.value;
        const apply = () => changeLayout('connector-direction', () => advanced.setDirection(key, next), false);
        const svg = advanced.previewDirection?.(key, next);
        if (!svg) { apply(); return; }
        syncAdvanced();
        openLayoutPreview({ svg, apply });
      }, eventOptions);

      const useRoot = button(advancedRow, 'use-start-connector', text.useRoot, () => {
        const part = selectedConnector();
        if (part) proposeRoot(part.dataset.assemblyKey);
      });

      const routes = Array.isArray(advanced.routeOptions) ? advanced.routeOptions : [];
      if (routes.length && advanced.setRoute) {
        const rows = new Map(routes.map((route) => [route.key, route]));
        const paths = [...diagram.querySelectorAll(routeSelector)].map((path) => [path, path.dataset.segmentKey]);
        const routeRow = document.createElement('div');
        routeRow.className = 'assembly-route-settings';
        advancedRow.appendChild(routeRow);

        const segment = choice(text.routeSegment, 'route-segment', routeRow);
        option(segment, '', text.selectRoute);
        const labels = new Map(movables.map((part) => [part.dataset.assemblyKey, refOf(part)]));
        const display = ({ from, to }) => (labels.get(from) || from) + ' ↔ ' + (labels.get(to) || to);
        [...rows.values()].sort((a, b) => collator.compare(display(a), display(b))).forEach((entry) => {
          option(segment, entry.key, display(entry));
        });

        const corridor = choice(text.corridor, 'route-corridor', routeRow);
        option(corridor, '', text.automaticChoice);
        option(corridor, 'upper', text.upper);
        option(corridor, 'lower', text.lower);
        option(corridor, 'left', text.leftCorridor);
        option(corridor, 'right', text.rightCorridor);
        pickRoute = (key) => {
          if (key && !rows.has(key)) return;
          view.selectedRoute = key;
          segment.value = key;
          corridor.disabled = !key;
          corridor.value = key && advanced.routes?.[key] || '';
          for (const [path, routeKey] of paths) {
            path.classList.toggle('assembly-route-selected', !!key && routeKey === key);
          }
        };
        segment.addEventListener('change', () => pickRoute(segment.value), eventOptions);
        corridor.addEventListener('change', () => {
          const key = view.selectedRoute;
          if (!key) return;
          changeLayout('route-corridor', () => advanced.setRoute(key, corridor.value), false);
        }, eventOptions);
        pickRoute(rows.has(view.selectedRoute) ? view.selectedRoute : '');
      }

      syncAdvanced = () => {
        const part = selectedConnector();
        const key = part?.dataset.assemblyKey;
        root.value = connectorKeys.has(advanced.rootKey) ? advanced.rootKey : '';
        strategy.value = advanced.strategy === 'balanced' ? 'balanced' : 'classic';
        const facing = part?.dataset.assemblyDirection;
        const automaticLabel = facing && !advanced.directions?.[key] ? ' (' + text[facing] + ')' : '';
        automaticDirection.textContent = key ? text.automaticChoice + automaticLabel : text.chooseConnector;
        direction.disabled = !key;
        direction.value = (key && advanced.directions?.[key]) || '';
        direction.setAttribute('aria-label', part ? text.direction + ' · ' + refOf(part) : text.direction);
        useRoot.disabled = !key || key === advanced.rootKey;
        pickRoute?.(view.selectedRoute);
      };

      toolbar.after(advancedRow);
    }

    function syncStatus() {
      drawingButton.classList.toggle('on', view.mode === 'drawing');
      pageButton.classList.toggle('on', view.mode === 'page');
      drawingButton.setAttribute('aria-pressed', String(view.mode === 'drawing'));
      pageButton.setAttribute('aria-pressed', String(view.mode === 'page'));
      status.value = Math.round(view.zoom * 100) + '%';
      status.textContent = status.value;
    }

    function applySize(zoom) {
      view.zoom = Math.max(0.001, Math.min(4, zoom));
      svg.style.width = width * view.zoom + 'px';
      svg.style.height = height * view.zoom + 'px';
      syncStatus();
    }

    function offset() {
      const canvas = svg.getBoundingClientRect();
      const area = viewport.getBoundingClientRect();
      return {
        x: canvas.left - area.left - viewport.clientLeft,
        y: canvas.top - area.top - viewport.clientTop
      };
    }

    function centerOn(point) {
      const d = offset();
      viewport.scrollLeft += d.x + (point.x - x) * view.zoom - viewport.clientWidth / 2;
      viewport.scrollTop += d.y + (point.y - y) * view.zoom - viewport.clientHeight / 2;
    }

    function currentCenter() {
      const d = offset();
      return {
        x: x + (viewport.clientWidth / 2 - d.x) / view.zoom,
        y: y + (viewport.clientHeight / 2 - d.y) / view.zoom
      };
    }

    function boundsOf(node) {
      if (!node) return null;
      const rect = node.getBoundingClientRect();
      const canvas = svg.getBoundingClientRect();
      if (!rect.width || !rect.height || !canvas.width || !canvas.height) return null;
      const sx = width / canvas.width;
      const sy = height / canvas.height;
      return {
        x: x + (rect.left - canvas.left) * sx,
        y: y + (rect.top - canvas.top) * sy,
        width: rect.width * sx,
        height: rect.height * sy
      };
    }

    function fitBounds(bounds, maxZoom) {
      // Önceki yakınlaştırma kaydırma çubuklarını açmış olabilir. Sığdırma
      // alanını çubukların durumundan bağımsız ölç ve kenarlara boşluk bırak.
      const rect = viewport.getBoundingClientRect();
      const border = getComputedStyle(viewport);
      const innerWidth = rect.width - parseFloat(border.borderLeftWidth) - parseFloat(border.borderRightWidth);
      const innerHeight = rect.height - parseFloat(border.borderTopWidth) - parseFloat(border.borderBottomWidth);
      const roomWidth = Math.max(1, innerWidth - 2 * EDGE_SPACE - 2);
      const roomHeight = Math.max(1, innerHeight - 2 * EDGE_SPACE - 2);
      applySize(Math.min(maxZoom, roomWidth / bounds.width, roomHeight / bounds.height));
      centerOn({ x: bounds.x + bounds.width / 2, y: bounds.y + bounds.height / 2 });
    }

    function fit(mode) {
      view.mode = mode;
      if (!viewport.clientWidth || !viewport.clientHeight) return;
      const bounds = (mode === 'drawing' || mode === 'overview') &&
        (boundsOf(svg.querySelector('.as-diagram-content')) || config.diagramBounds);
      if (mode === 'overview' && bounds && bounds.height > 3 * bounds.width) {
        // Start near the chosen connector at a workable zoom. Full fit remains available.
        const root = movables.find((part) => part.dataset.assemblyKey === config.rootKey) || movables[0];
        const anchor = root ? anchorOf(root).y : bounds.y + bounds.height / 2;
        const height = Math.min(bounds.height, bounds.width * .7);
        const y = Math.max(bounds.y, Math.min(anchor - height / 2, bounds.y + bounds.height - height));
        fitBounds({ ...bounds, y, height }, 1);
      } else {
        fitBounds(bounds && bounds.width > 0 && bounds.height > 0 ? bounds : pageBounds, 4);
      }
      measured = true;
    }

    function manualZoom(zoom) {
      const center = currentCenter();
      view.mode = 'manual';
      applySize(zoom);
      centerOn(center);
      view.center = currentCenter();
    }

    function change(factor) { manualZoom(view.zoom * factor); }

    function refOf(element) {
      return element.getAttribute('data-assembly-ref') || element.getAttribute('data-ref');
    }
    function nodesFor(selector, ref) {
      return [...panel.querySelectorAll(selector)].filter((element) => refOf(element) === ref);
    }
    function select(ref, notify = false) {
      const nodes = ref ? nodesFor(partSelector, ref) : [];
      view.selected = nodes.length ? ref : null;
      panel.querySelectorAll('.assembly-selected').forEach((element) => element.classList.remove('assembly-selected'));
      panel.querySelectorAll('.assembly-part-btn').forEach((button) => button.setAttribute('aria-pressed', 'false'));
      nodes.forEach((element) => {
        element.classList.add('assembly-selected');
        const button = element.querySelector('.assembly-part-btn');
        if (button) button.setAttribute('aria-pressed', 'true');
      });
      selection.hidden = !view.selected;
      selection.textContent = view.selected ? text.selected + view.selected : '';
      focusButton.disabled = !view.selected || !nodesFor(symbolSelector, view.selected).length;
      if (lockButton) {
        const key = movables.find(part => refOf(part) === view.selected)?.dataset.assemblyKey;
        const locked = !!layout.locked?.has(key);
        lockButton.textContent = locked ? text.unlock : text.lock;
        lockButton.setAttribute('aria-label', lockButton.textContent);
        lockButton.setAttribute('aria-pressed', String(locked));
        lockButton.disabled = !key;
      }
      syncAdvanced?.();
      if (notify && view.selected) config.onFocusRef?.(view.selected);
    }

    function focusPart() {
      const symbol = nodesFor(symbolSelector, view.selected)[0];
      const b = boundsOf(symbol);
      if (!b) return;
      view.mode = 'manual';
      fitBounds({ x: b.x - 48, y: b.y - 36, width: b.width + 96, height: b.height + 72 }, 2.5);
      view.center = currentCenter();
      viewport.focus({ preventScroll: true });
    }

    function setEditing(enabled) {
      if (!enabled) cancelPlacement();
      view.editing = Boolean(enabled && movables.length);
      viewport.classList.toggle('assembly-layout-editing', view.editing);
      if (editButton) {
        editButton.classList.toggle('on', view.editing);
        editButton.setAttribute('aria-pressed', String(view.editing));
        editButton.textContent = view.editing ? text.done : text.edit;
        editButton.setAttribute('aria-label', editButton.textContent);
        editButton.title = editButton.textContent;
      }
      if (hint) {
        hint.textContent = view.editing ? text.editHint : text.hint;
        hint.classList.toggle('assembly-layout-hint', view.editing);
      }
      movables.forEach((part) => {
        if (view.editing) {
          part.setAttribute('tabindex', '0');
          part.setAttribute('aria-label', refOf(part) || part.dataset.assemblyKey);
        } else {
          part.removeAttribute('tabindex');
          part.removeAttribute('aria-label');
        }
      });
    }

    function anchorOf(part) {
      return { x: Number(part.dataset.assemblyX), y: Number(part.dataset.assemblyY) };
    }

    function canvasPoint(event) {
      const matrix = svg.getScreenCTM();
      if (!matrix) return null;
      const point = new DOMPoint(event.clientX, event.clientY).matrixTransform(matrix.inverse());
      return Number.isFinite(point.x) && Number.isFinite(point.y) ? point : null;
    }

    function movePart(part, position) {
      if (!layout || !Number.isFinite(position.x) || !Number.isFinite(position.y)) return;
      const mode = view.mode;
      const center = view.center;
      view.mode = 'manual';
      view.center = currentCenter();
      view.restoreFocus = part.dataset.assemblyKey;
      if (!layout.move(part.dataset.assemblyKey, position)) {
        view.mode = mode;
        view.center = center;
        view.restoreFocus = null;
      }
    }

    function resetPlacement() {
      cancelPlacement();
      if (layout.plan && layout.commitPlan) {
        openLayoutPreview();
        return;
      }
      const mode = view.mode;
      view.mode = 'drawing';
      view.restoreFocus = 'edit';
      if (!layout.reset()) {
        view.mode = mode;
        view.restoreFocus = null;
      }
    }

    function showPlacementPreview() {
      previewTimer = null;
      if (!drag?.position || !layout.preview || !diagram) return;
      const markup = layout.preview(drag.part.dataset.assemblyKey, drag.position);
      const template = document.createElement('template');
      template.innerHTML = markup || '';
      const next = template.content.querySelector('.as-diagram-content');
      if (!next) return;
      next.classList.add('assembly-layout-preview');
      next.setAttribute('aria-hidden', 'true');
      next.querySelectorAll(placementSelector).forEach((el) => {
        if (el.dataset.assemblyKey === drag.part.dataset.assemblyKey) el.classList.add('assembly-selected');
      });
      if (previewDiagram) previewDiagram.replaceWith(next);
      else diagram.after(next);
      previewDiagram = next;
      diagram.classList.add('assembly-layout-preview-source');
    }

    function cancelPlacement() {
      const active = drag;
      drag = null;
      if (previewTimer !== null) window.clearTimeout(previewTimer);
      previewTimer = null;
      previewDiagram?.remove();
      previewDiagram = null;
      guides?.remove();
      guides = null;
      diagram?.classList.remove('assembly-layout-preview-source');
      viewport.classList.remove('assembly-layout-placing');
      if (active && viewport.hasPointerCapture(active.pointerId)) {
        viewport.releasePointerCapture(active.pointerId);
      }
    }

    function beginPlacement(event) {
      if (!view.editing || event.button !== 0 || !event.isPrimary || drag) return;
      const part = event.target.closest(placementSelector);
      if (!part || !movables.includes(part)) return;
      if (layout.locked?.has(part.dataset.assemblyKey)) {
        select(refOf(part), true);
        selection.textContent = refOf(part) + ' · ' + text.locked;
        return;
      }
      const point = canvasPoint(event);
      const anchor = anchorOf(part);
      if (!point || !Number.isFinite(anchor.x) || !Number.isFinite(anchor.y)) return;
      try { viewport.setPointerCapture(event.pointerId); } catch (error) { return; }
      window.HConnectionTraceView?.stop();
      select(refOf(part), true);
      part.focus({ preventScroll: true });
      drag = {
        part, pointerId: event.pointerId, anchor, point, clientX: event.clientX, clientY: event.clientY, position: null,
        peers: movables.filter(item => item !== part).map(anchorOf).filter(item => Number.isFinite(item.x) && Number.isFinite(item.y))
      };
      event.preventDefault();
    }

    function updatePlacement(event) {
      if (!drag || event.pointerId !== drag.pointerId) return;
      if (!drag.position && Math.hypot(event.clientX - drag.clientX, event.clientY - drag.clientY) < DRAG_THRESHOLD_PX) return;
      const point = canvasPoint(event);
      if (!point) return;
      const raw = {
        x: drag.anchor.x + point.x - drag.point.x,
        y: drag.anchor.y + point.y - drag.point.y
      };
      drag.position = positionGuides(raw, event.altKey);
      viewport.classList.add('assembly-layout-placing');
      if (previewTimer === null && layout.preview) {
        previewTimer = window.setTimeout(showPlacementPreview, PREVIEW_INTERVAL_MS);
      }
    }

    function positionGuides(raw, ignore) {
      guides?.remove();
      guides = null;
      if (ignore || !diagram || !drag.peers.length) return raw;
      const distance = 6 / Math.max(.15, view.zoom);
      const point = { ...raw };
      const ns = 'http://www.w3.org/2000/svg';
      const lines = [];
      for (const axis of ['x', 'y']) {
        const other = axis === 'x' ? 'y' : 'x';
        const match = drag.peers.reduce((best, peer) =>
          Math.abs(peer[axis] - raw[axis]) < Math.abs((best?.[axis] ?? Infinity) - raw[axis]) ? peer : best,
        null);
        if (!match || Math.abs(match[axis] - raw[axis]) > distance) continue;
        point[axis] = match[axis];
        lines.push(axis === 'x'
          ? [match.x, Math.min(raw.y, match.y) - 24, match.x, Math.max(raw.y, match.y) + 24]
          : [Math.min(raw.x, match.x) - 24, match.y, Math.max(raw.x, match.x) + 24, match.y]);
        const aligned = drag.peers.filter(peer => Math.abs(peer[axis] - point[axis]) <= distance)
          .sort((a, b) => a[other] - b[other]);
        const before = aligned.filter(peer => peer[other] < raw[other]).at(-1);
        const after = aligned.find(peer => peer[other] > raw[other]);
        const middle = before && after ? (before[other] + after[other]) / 2 : null;
        if (middle !== null && Math.abs(raw[other] - middle) <= distance) {
          point[other] = middle;
          lines.push(axis === 'x' ? [match.x - 14, middle, match.x + 14, middle]
            : [middle, match.y - 14, middle, match.y + 14]);
        }
      }
      if (!lines.length) return point;
      guides = document.createElementNS(ns, 'g');
      guides.setAttribute('class', 'assembly-align-guides');
      guides.setAttribute('aria-hidden', 'true');
      for (const [x1, y1, x2, y2] of lines) {
        const line = document.createElementNS(ns, 'line');
        for (const [key, value] of Object.entries({ x1, y1, x2, y2 })) line.setAttribute(key, value);
        guides.append(line);
      }
      svg.appendChild(guides);
      return point;
    }

    function commitPlacement(event) {
      if (!drag || event.pointerId !== drag.pointerId) return;
      updatePlacement(event);
      const { part, position } = drag;
      cancelPlacement();
      if (position) movePart(part, position);
    }

    function restoreView() {
      if (drag) return;
      if (!viewport.clientWidth || !viewport.clientHeight) {
        measured = false;
        return;
      }
      if (view.mode !== 'manual') fit(view.mode);
      else if (!measured) {
        applySize(view.zoom);
        if (view.center) centerOn(view.center);
        measured = true;
      }
    }

    viewport.addEventListener('scroll', () => {
      if (measured && view.mode === 'manual' && viewport.clientWidth) view.center = currentCenter();
    }, eventOptions);
    if (layout) {
      viewport.addEventListener('pointerdown', beginPlacement, eventOptions);
      viewport.addEventListener('pointermove', updatePlacement, eventOptions);
      viewport.addEventListener('pointerup', commitPlacement, eventOptions);
      viewport.addEventListener('pointercancel', cancelPlacement, eventOptions);
      viewport.addEventListener('lostpointercapture', cancelPlacement, eventOptions);
      viewport.addEventListener('focusin', (event) => {
        if (view.editing && movables.includes(event.target)) select(refOf(event.target), true);
      }, eventOptions);
    }
    viewport.addEventListener('keydown', (event) => {
      if (event.ctrlKey || event.metaKey || event.altKey) return;
      if (event.key === 'Escape' && drag) cancelPlacement();
      else if (view.editing && nudgeDirection[event.key]) {
        const part = movables.includes(event.target) ? event.target :
          movables.find((element) => refOf(element) === view.selected);
        if (!part) return;
        if (layout.locked?.has(part.dataset.assemblyKey)) {
          selection.textContent = refOf(part) + ' · ' + text.locked;
          event.preventDefault();
          return;
        }
        if (!event.repeat) {
          const [dx, dy] = nudgeDirection[event.key];
          const step = event.shiftKey ? 24 : 8;
          const anchor = anchorOf(part);
          movePart(part, { x: anchor.x + dx * step, y: anchor.y + dy * step });
        }
      } else if (event.key === '+' || event.key === '=') change(1.25);
      else if (event.key === '-') change(1 / 1.25);
      else if (event.key === '0') fit('page');
      else if (event.key === '1') fit('drawing');
      else if (event.key === 'Escape' && view.selected) select(null);
      else return;
      event.preventDefault();
      event.stopPropagation();
    }, eventOptions);
    panel.addEventListener('click', (event) => {
      const target = event.target.closest(partSelector);
      if (target) select(refOf(target), true);
      const segment = pickRoute && event.target.closest(routeSelector);
      if (segment && diagram.contains(segment)) pickRoute(segment.dataset.segmentKey);
    }, eventOptions);

    setEditing(view.editing);
    applySize(view.zoom);
    select(config.focusRef || view.selected);
    if (typeof ResizeObserver !== 'undefined') {
      observer = new ResizeObserver(restoreView);
      observer.observe(viewport);
    }
    restoreView();
    sheets.set(panel, {
      key: config.projectKey,
      view,
      cancelPlacement,
      dispose() {
        abort.abort();
        cancelPlacement();
        sectionPanel?.destroy();
        layoutDialog?.remove();
        formboardDialog?.remove();
        advancedRow?.remove();
        if (observer) observer.disconnect();
      }
    });
    if (view.restoreFocus) {
      const target = view.restoreFocus === 'edit' ? editButton :
        settingsFocusTargets.get(view.restoreFocus) ||
        movables.find((element) => element.dataset.assemblyKey === view.restoreFocus);
      view.restoreFocus = null;
      const beforeMount = document.activeElement;
      queueMicrotask(() => {
        if (!viewport.isConnected || !viewport.getClientRects().length) return;
        if (document.activeElement !== beforeMount && document.activeElement !== document.body) return;
        (target || viewport).focus({ preventScroll: true });
      });
    }
  }

  function createSectionPanel({ config, text, language, diagram, events }) {
    const ns = 'http://www.w3.org/2000/svg';
    const box = document.createElement('section');
    box.className = 'assembly-section';
    const heading = document.createElement('h3');
    heading.textContent = text.sections;
    box.append(heading);
    const highlight = document.createElementNS(ns, 'g');
    highlight.classList.add('assembly-section-highlight');
    highlight.setAttribute('aria-hidden', 'true');
    diagram.appendChild(highlight);
    function transparentCover(refs) {
      for (const cover of diagram.querySelectorAll('[data-cover-groups]')) {
        const labels = String(cover.dataset.coverGroups || '').split(', ');
        cover.classList.toggle('assembly-section-transparent', labels.some(ref => refs.has(ref)));
      }
    }
    let currentCovers = new Set();
    box.toggleHighlight = () => {
      highlight.style.display = box.hidden ? 'none' : '';
      transparentCover(box.hidden ? new Set() : currentCovers);
    };
    box.destroy = () => { transparentCover(new Set()); highlight.remove(); box.remove(); };
    const records = config.sections();
    if (!records.length) {
      const message = document.createElement('p');
      message.textContent = text.sectionNone;
      box.append(message);
      return box;
    }
    const routeLabel = document.createElement('label');
    routeLabel.textContent = text.sectionRoute + ' ';
    const route = document.createElement('select');
    route.dataset.assemblySectionRoute = '';
    for (const item of records) {
      const option = document.createElement('option');
      option.value = item.key;
      option.textContent = item.label;
      route.append(option);
    }
    routeLabel.append(route);
    const positionLabel = document.createElement('label');
    positionLabel.textContent = text.sectionPosition + ' ';
    const position = document.createElement('input');
    position.type = 'range';
    position.dataset.assemblySectionPosition = '';
    position.min = '0';
    positionLabel.append(position);
    const location = document.createElement('output');
    const contents = document.createElement('div');
    contents.className = 'assembly-section-content';
    box.append(routeLabel, positionLabel, location, contents);

    const paths = [...diagram.querySelectorAll('path[data-segment-key], path[data-fanout-keys]')].map(path => {
      let keys = [];
      try { keys = JSON.parse(path.dataset.fanoutKeys || '[]'); } catch (error) {}
      if (path.dataset.segmentKey) keys.push(path.dataset.segmentKey);
      return { path, keys, trunk: path.dataset.fanoutOrder === '0' };
    });
    const format = new Intl.NumberFormat(language === 'en' ? 'en-US' : 'tr-TR', { maximumFractionDigits: 2 });
    let entries = [];
    let measured = false;
    let rendered;
    let branchOverlay;
    function switchRoute() {
      const choice = records.find(item => item.key === route.value);
      entries = choice?.sections || [];
      measured = entries.every(section => Number.isFinite(section.mm));
      position.max = String(measured ? entries.reduce((sum, section) => sum + section.mm, 0) : entries.length - 1);
      position.step = measured ? 'any' : '1';
      position.disabled = Number(position.max) === 0;
      position.value = '0';
      position.title = measured ? text.sectionAt : text.sectionSteps;
      render();
    }
    function render() {
      const value = Number(position.value);
      let walked = 0;
      const active = measured ? entries.find(section => {
        walked += section.mm;
        return value < walked;
      }) || entries.at(-1) : entries[value];
      if (!active) return;
      location.textContent = active.label + (measured ? ' · ' + format.format(value) + ' mm' : ' · ' + text.sectionSteps);
      if (rendered === active) return;
      rendered = active;
      currentCovers = new Set(active.covers.map(cover => cover.ref).filter(Boolean));
      transparentCover(currentCovers);
      branchOverlay?.remove();
      branchOverlay = null;

      highlight.replaceChildren();
      for (const { path, keys, trunk } of paths) {
        if (active.sharedVirtual ? !trunk || !active.highlightKeys.some(key => keys.includes(key))
          : trunk || !keys.includes(active.key)) continue;
        const mark = document.createElementNS(ns, 'path');
        mark.setAttribute('d', path.getAttribute('d'));
        highlight.append(mark);
        if (active.covers.length && active.mm !== null && path.getPointAtLength) {
          const length = path.getTotalLength();
          for (const edge of [0, length]) {
            const point = path.getPointAtLength(edge);
            const cap = document.createElementNS(ns, 'circle');
            cap.setAttribute('cx', point.x);
            cap.setAttribute('cy', point.y);
            cap.setAttribute('r', '3');
            cap.setAttribute('class', 'assembly-section-cover-boundary');
            highlight.append(cap);
          }
        }
      }
      contents.replaceChildren();
      const illustration = document.createElementNS(ns, 'svg');
      illustration.setAttribute('viewBox', '-75 -75 150 150');
      illustration.setAttribute('role', 'img');
      illustration.setAttribute('aria-label', text.sectionNotToScale);
      const circle = (r, cx, cy, fill, style) => {
        const node = document.createElementNS(ns, 'circle');
        for (const [attr, value] of Object.entries({ r, cx, cy, fill, class: style })) node.setAttribute(attr, value);
        illustration.append(node);
        return node;
      };
      const coverList = document.createElement('ul');
      if (!active.covers.length) {
        const note = document.createElement('li');
        note.textContent = text.sectionNoLayers;
        coverList.append(note);
      }
      active.covers.forEach((cover, i) => {
        circle(Math.max(49, 73 - i * 5), 0, 0, 'none', 'assembly-section-layer');
        const li = document.createElement('li');
        li.textContent = [
          text.sectionLayer + ' ' + (i + 1), cover.ref, cover.label,
          Number.isFinite(cover.mm) && format.format(cover.mm) + ' mm'
        ].filter(Boolean).join(' · ');
        coverList.append(li);
      });
      const rows = document.createElement('ul');
      rows.className = 'assembly-section-wires';
      rows.setAttribute('aria-label', text.sectionWires);
      const visible = active.wires.slice(0, 40);
      const columns = Math.ceil(Math.sqrt(visible.length));
      const pitch = Math.min(20, 64 / columns);
      const dot = Math.min(8, pitch / 2.2);
      visible.forEach((wire, i) => {
        const x = (i % columns - (columns - 1) / 2) * pitch;
        const y = (Math.floor(i / columns) - (Math.ceil(visible.length / columns) - 1) / 2) * pitch;
        const contact = circle(dot, x, y, wire.fill, 'assembly-section-wire');
        if (wire.stripe) {
          contact.setAttribute('stroke', wire.stripe);
          contact.style.strokeWidth = '2px';
        }
      });
      if (active.wires.length > visible.length) {
        const more = document.createElementNS(ns, 'text');
        more.setAttribute('text-anchor', 'middle');
        more.setAttribute('y', 57);
        more.textContent = '+' + (active.wires.length - visible.length);
        illustration.append(more);
      }
      for (const wire of active.wires) {
        const li = document.createElement('li');
        const swatch = document.createElement('i');
        swatch.style.backgroundColor = wire.fill;
        swatch.setAttribute('aria-hidden', 'true');
        li.append(swatch, document.createTextNode([
          wire.label, wire.awg && 'AWG ' + wire.awg, wire.colorLabel, wire.sleeve
        ].filter(Boolean).join(' · ')));
        rows.append(li);
      }
      const details = document.createElement('div');
      const summary = document.createElement('p');
      summary.textContent = text.sectionNotToScale + ' · ' + active.wires.length + ' ' + text.sectionWires.toLowerCase();
      details.append(summary, coverList, rows);
      const numberedMm = number => format.format(number) + ' mm';
      if (active.dimensions?.measured != null) {
        const note = document.createElement('p');
        note.className = 'assembly-section-radius';
        const arc = document.createElementNS(ns, 'svg');
        arc.setAttribute('viewBox', '0 0 32 32');
        arc.setAttribute('aria-hidden', 'true');
        const curve = document.createElementNS(ns, 'path');
        curve.setAttribute('d', 'M2 30 Q2 2 30 2');
        arc.append(curve);
        const limits = active.dimensions.minimum == null ? '' : ' · ' + text.sectionMinimum + ' ' + numberedMm(active.dimensions.minimum);
        note.append(arc, document.createTextNode(text.sectionRadius + ' ' + numberedMm(active.dimensions.measured) + limits));
        details.append(note);
      }
      if (active.shieldPoints?.length) {
        const shield = document.createElement('p');
        shield.className = 'assembly-section-shield';
        shield.textContent = text.sectionShield + ' · ' + active.shieldPoints.join(', ');
        details.append(shield);
      }
      for (const splice of active.splices || []) {
        const view = document.createElement('details');
        view.className = 'assembly-section-splice';
        const caption = document.createElement('summary');
        caption.textContent = [text.sectionSplice, splice.ref, splice.partNumber].filter(Boolean).join(' · ');
        const members = document.createElement('ul');
        for (const wire of splice.wires) {
          const li = document.createElement('li');
          li.textContent = wire;
          members.append(li);
        }
        view.append(caption, members);
        details.append(view);
      }
      for (const group of active.twists || []) {
        const note = document.createElement('p');
        note.className = 'assembly-section-twist';
        const plot = document.createElementNS(ns, 'svg');
        plot.setAttribute('viewBox', '0 0 68 20');
        plot.setAttribute('aria-hidden', 'true');
        for (const d of ['M2 10 Q10 -4 18 10 T34 10 T50 10 T66 10', 'M2 10 Q10 24 18 10 T34 10 T50 10 T66 10']) {
          const curve = document.createElementNS(ns, 'path');
          curve.setAttribute('d', d);
          plot.append(curve);
        }
        const label = [text.sectionTwist, group.ref, group.label,
          group.perMeter && format.format(group.perMeter) + ' ' + text.sectionTurns].filter(Boolean).join(' · ');
        note.append(plot, document.createTextNode(label));
        details.append(note);
      }
      if (active.branches?.length) {
        const choice = document.createElement('label');
        const check = document.createElement('input');
        check.type = 'checkbox';
        choice.append(check, document.createTextNode(' ' + text.sectionBranches));
        check.addEventListener('change', () => {
          branchOverlay?.remove();
          branchOverlay = check.checked ? fanoutComb(active.branches, paths, diagram) : null;
          if (branchOverlay) highlight.append(branchOverlay);
        }, events);
        details.append(choice);
      }
      contents.append(illustration, details);
    }
    route.value = records[0].key;
    route.addEventListener('change', switchRoute, events);
    position.addEventListener('input', render, events);
    switchRoute();
    return box;
  }

  function fanoutComb(branches, paths, diagram) {
    const ns = 'http://www.w3.org/2000/svg';
    const svg = diagram.ownerSVGElement;
    if (!svg) return null;
    const view = svg.viewBox.baseVal;
    const stroke = (tag, attrs, caption) => {
      const node = document.createElementNS(ns, tag);
      for (const [attr, value] of Object.entries(attrs)) node.setAttribute(attr, value);
      if (caption) node.textContent = caption;
      return node;
    };
    const marks = branches.flatMap(branch => {
      const source = paths.find(item => !item.trunk && item.keys.includes(branch.key))?.path;
      if (!source?.getPointAtLength) return [];
      const position = source.getPointAtLength(source.getTotalLength() * .62);
      return [{ label: branch.label, x: position.x, y: position.y }];
    }).sort((a, b) => a.y - b.y);
    if (!marks.length) return null;
    const group = stroke('g', { class: 'assembly-fanout-comb' });
    const guideX = Math.min(view.x + view.width - 75, Math.max(...marks.map(mark => mark.x)) + 24);
    const top = Math.max(view.y + 13, Math.min(marks[0].y, view.y + view.height - 20 - marks.length * 14));
    let y = top - 14;
    for (const mark of marks) {
      y = Math.min(view.y + view.height - 10, Math.max(y + 14, mark.y));
      group.append(
        stroke('path', { d: 'M' + mark.x + ' ' + mark.y + ' L' + guideX + ' ' + y + ' h9' }),
        stroke('text', { x: guideX + 12, y: y + 3 }, mark.label)
      );
    }
    return group;
  }

  window.HAssemblyView = { init, cancel: (panel) => sheets.get(panel)?.cancelPlacement() };
})();
