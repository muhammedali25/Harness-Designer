(function (root) {
  'use strict';

  let container, getState, commit, projectState;
  let runId = '', taskId = '', view = 'rear', endIndex = 0;
  let motion = '', changedSteps = [];
  let shownReport = '';
  const bookmarks = new Map();
  const reportDrafts = new Map();
  const rows = value => Array.isArray(value) ? value : [];
  const lang = () => root.HI18n?.getUiLang() === 'en' ? 'en' : 'tr';
  const L = (tr, en) => lang() === 'en' ? en : tr;
  const mm = value => value == null ? L('Bilinmiyor', 'Unknown') :
    new Intl.NumberFormat(lang(), { maximumFractionDigits: 4 }).format(value) + ' mm';
  const at = value => {
    const date = new Date(value);
    return Number.isFinite(date.valueOf()) ? date.toLocaleString(lang()) : '—';
  };

  const problems = {
    runs: ['Projedeki tezgâh kayıtları okunamadı.', 'The project workbench records could not be read.'],
    serial: ['1–64 karakterlik geçerli bir seri numarası girin.', 'Enter a valid serial number of 1–64 characters.'],
    revision: ['Çizim revizyonunu proje bilgilerinde tanımlayın.', 'Set the drawing revision in the project properties.'],
    duplicate: ['Bu revizyon ve seri numarası için bir çalışma var. Kayıt listesinden açın.', 'This revision and serial already have a run. Open it from the list.'],
    empty: ['Tezgâh çalışması için çizime en az bir tel ekleyin.', 'Add at least one wire to the drawing.'],
    preflight: ['Çalışma açılmadan önce çizimdeki eksik adımları düzeltin.', 'Resolve the incomplete drawing steps before starting a run.'],
    task: ['Adım kaydı çözülemedi.', 'The step could not be resolved.'],
    unchanged: ['Adım zaten bu durumda.', 'This step already has that status.'],
    taskIssues: ['Donmuş çizimdeki eksik bağlantı bilgisi tamamlanmadan bu adım uygulanamaz.', 'This step requires the missing connection data in the frozen drawing.'],
    dependencies: ['Önce listelenen hazırlık adımlarını tamamlayın.', 'Finish the listed prerequisite steps first.'],
    dependents: ['Önce bu adıma bağlı tamamlanmış adımları yeniden açın.', 'Reopen the completed dependent steps first.'],
    measurement: ['Ölçüleri geçerli, pozitif değerlerle girin. Soyma ve direnç kaydında sıfır girilebilir.', 'Enter valid positive measurements. Zero is accepted for stripping and resistance.'],
    test: ['Ölçüm türünü ve gözlenen sonucu seçin.', 'Select the type of test and the observed result.'],
    testPending: ['Süreklilik kaydı için bu tel adımını tamamlayın.', 'Complete this wire step before recording continuity.'],
    evidence: ['Harici test için sağlayıcı adını ve kanıt başvurusunu girin.', 'Enter the provider name and evidence reference for an external test.'],
    reportRun: ['Raporu bağlamak için etkin bir seri kaydı seçin.', 'Choose an active serial record to attach a report.'],
    reportFormat: ['Rapor biçimi okunamadı. Örnek JSON alanlarını kontrol edin.', 'Cannot read the report. Check the example JSON fields.'],
    reportIdentity: ['Raporun seri, çizim veya revizyon bilgisi uyuşmuyor.', 'The report serial, drawing, or revision does not match.'],
    reportDuplicate: ['Aynı cihaz ve referansa ait rapor bu seride kayıtlı.', 'A report with this provider and reference is already on record.'],
    reportNone: ['Güvenle kaydedilebilecek eşleşme bulunamadı.', 'There are no confirmed matches to save.'],
    reportStale: ['Kayıt değişti. Raporu tekrar önizleyin.', 'The record changed. Preview the report again.']
  };
  const taskIssues = {
    endA: ['A ucu çözülemedi', 'End A cannot be resolved'],
    endB: ['B ucu çözülemedi', 'End B cannot be resolved'],
    sameEnd: ['İki uç aynı noktaya bağlı', 'Both ends share the same point'],
    conductor: ['Kablo gövdesi veya damar eşleşmesi eksik', 'The cable body or conductor assignment is missing'],
    duplicateConductor: ['Damar birden fazla tel kaydına atanmış', 'The conductor is assigned to multiple wires'],
    members: ['Demetin üye telleri eksik', 'The bundle has missing wire members'],
    segment: ['Demet parçasının güzergâhı veya üye telleri çözülemedi', 'The segment route or member wires could not be resolved']
  };

  function h(tag, cls, content) {
    const el = document.createElement(tag);
    if (cls) el.className = cls;
    if (content != null) el.textContent = content;
    return el;
  }

  function button(label, cls = 'tbtn', type = 'button') {
    const el = h('button', cls, label);
    el.type = type;
    return el;
  }

  function field(label, input) {
    const out = h('label', 'bench-field');
    out.append(h('span', '', label), input);
    return out;
  }

  function option(select, value, label) {
    const el = h('option', '', label);
    el.value = value;
    select.append(el);
  }

  function errorLine() {
    const el = h('p', 'bench-error');
    el.setAttribute('role', 'status');
    return el;
  }

  function showError(target, result) {
    target.textContent = L(...(problems[result.error] || problems.task));
  }

  function changed(label, movement = 'status') {
    motion = movement;
    if (commit) commit(label);
    render();
  }

  function kindLabel(kind, task = {}) {
    if (kind === 'cable') return L('Kablo gövdesi', 'Cable body');
    if (kind === 'preload') return L('Kılıfı önceden geçir', 'Preload covering');
    if (kind === 'cover') return task.coveringScope === 'wire'
      ? L('Tel kılıfı', 'Wire covering') : L('Ortak kılıf', 'Shared covering');
    return L('Tel', 'Wire');
  }

  function sleeve(type) {
    return root.HSchema.labelIn(root.HSchema.SLEEVE_TYPES, type, lang());
  }

  function currentTask(run, id = taskId) {
    return rows(run?.snapshot?.tasks).find(item => item?.id === id);
  }

  function selectTask(run, id, focus = false) {
    if (id !== taskId) {
      taskId = id;
      endIndex = 0;
      bookmarks.set(run.id, id);
      motion = 'task';
    }
    render();
    if (focus) {
      const item = Array.from(container.querySelectorAll('[data-bench-task]')).find(el => el.dataset.benchTask === id);
      item?.focus({ preventScroll: true });
      item?.scrollIntoView({ block: 'nearest' });
    }
  }

  function inputDecimal() {
    const input = h('input');
    input.inputMode = 'decimal';
    input.placeholder = L('Ölçülmedi', 'Not measured');
    return input;
  }

  function makeRunPlan(state) {
    const details = h('details', 'bench-plan');
    details.append(h('summary', '', L('Çalışma planı', 'Work plan')));
    const panel = h('div', 'bench-plan-fields');
    const required = h('input');
    required.type = 'checkbox';
    required.dataset.benchRequireMeasurements = '';
    const reviewed = h('input');
    reviewed.type = 'checkbox';
    const confirm = field(L('Aynı revizyondaki farklı tasarım kaydını gözden geçirdim.', 'I reviewed the different design for this revision.'), reviewed);
    confirm.hidden = true;
    const differences = h('p', 'bench-hint');
    const coverings = h('fieldset');
    const tolerances = new Map();
    const limits = h('div', 'bench-plan-tolerances');
    for (const key of ['cutMm', 'stripAMm', 'stripBMm', 'coverMm']) {
      const input = inputDecimal();
      input.placeholder = '—';
      tolerances.set(key, input);
      limits.append(field(measureLabel(key) + ' ± mm', input));
    }
    const checks = new Map();
    let planned = false;
    function setup() {
      if (planned) return;
      planned = true;
      for (const task of root.HBench.preflight(state).snapshot.tasks) {
        if (task.kind !== 'cover' || task.issues.length) continue;
        const input = h('input');
        input.type = 'checkbox';
        input.dataset.benchPreload = task.id;
        checks.set(task.id, input);
        coverings.append(field(task.label + ' · ' + sleeve(task.sleeveType), input));
      }
      coverings.hidden = !checks.size;
    }
    coverings.append(h('legend', '', L('Uçlar takılmadan önce geçirilecek kılıflar', 'Coverings to preload before termination')));
    panel.append(coverings, field(L('Çizim hedefi olan alanları ölçümde zorunlu tut', 'Require measurements for fields with design targets'), required),
      h('p', 'bench-hint', L('Varsa iş emrindeki toleransı girin.', 'Enter work-order tolerances when specified.')), limits, differences, confirm);
    details.append(panel);
    details.addEventListener('toggle', () => { if (details.open) setup(); });
    return {
      details, reviewed,
      options: () => ({
        preloadCoverIds: [...checks].filter(([, input]) => input.checked).map(([key]) => key),
        requireMeasurements: required.checked,
        tolerances: Object.fromEntries([...tolerances].filter(([, input]) => input.value.trim())
          .map(([key, input]) => [key, input.value]))
      }),
      review: (drawing, others) => {
        setup();
        details.open = true;
        differences.textContent = L('Yeni tasarım ', 'New design ') + drawing.designId + ' · ' +
          others.map(item => item.serial + ' ' + root.HBench.designId(item)).join(', ');
        confirm.hidden = false;
        reviewed.focus();
      }
    };
  }

  function renderRunBar(state, run) {
    const bar = h('div', 'bench-runbar');
    const saved = root.HBench.runs(state);
    if (saved.length) {
      const picker = h('select');
      picker.dataset.benchRun = '';
      const revise = item => JSON.stringify([item.project.drawingNumber, item.project.revision]);
      const serials = new Map(), signatures = new Map();
      for (const item of saved) {
        const key = revise(item), serial = key + ' ' + item.serial;
        serials.set(serial, (serials.get(serial) || 0) + 1);
        if (!signatures.has(key)) signatures.set(key, new Set());
        signatures.get(key).add(item.project.designId);
      }
      const hasParallel = item => signatures.get(revise(item)).size > 1 || serials.get(revise(item) + ' ' + item.serial) > 1;
      saved.slice().reverse().forEach(item => option(picker, item.id, item.serial + ' · Rev. ' + item.project.revision +
        (hasParallel(item) ? ' · ' + root.HBench.designId(item) : '') +
        (item.archivedAt ? L(' · Arşiv', ' · Archived') : '')));
      picker.value = run.id;
      picker.addEventListener('change', () => {
        runId = picker.value;
        const selection = root.HBench.getRun(state, runId);
        taskId = bookmarks.get(runId) || root.HBench.resumeTask(selection);
        motion = 'serial';
        render();
        container.querySelector('[data-bench-run]')?.focus({ preventScroll: true });
      });
      bar.append(field(L('Kayıtlı seri', 'Saved serial'), picker));
    }
    const form = h('form', 'bench-create');
    const serial = h('input');
    serial.dataset.benchSerial = '';
    serial.required = true;
    serial.maxLength = 64;
    serial.autocomplete = 'off';
    serial.placeholder = L('Örn. SN-0001', 'E.g. SN-0001');
    const add = button(L('Çalışma Aç', 'Start Run'), 'tbtn on', 'submit');
    add.dataset.benchNew = '';
    const error = errorLine();
    const planner = makeRunPlan(state);
    form.append(field(L('Yeni seri numarası', 'New serial number'), serial), add, error, planner.details);
    form.addEventListener('submit', event => {
      event.preventDefault();
      const options = planner.options();
      const invalidTolerance = Object.values(options.tolerances).some(value => !/^\+?(?:\d+(?:[.,]\d+)?|[.,]\d+)$/.test(value.trim()) ||
        !Number.isFinite(Number(value.replace(',', '.'))));
      if (invalidTolerance) return showError(error, { error: 'measurement' });
      const verification = root.HBench.preflight(state, options);
      if (verification.conflicting.length && !planner.reviewed.checked && !verification.issues.length) {
        planner.review(verification.drawing, verification.conflicting);
        return;
      }
      const result = root.HBench.createRun(state, serial.value, options);
      if (!result.ok) {
        showError(error, result);
        if (result.issues?.length) error.textContent += ' ' + result.issues.map(item => item.label + ' — ' +
          item.issues.map(key => L(...(taskIssues[key] || problems.task))).join(', ')).join(' · ');
        return;
      }
      runId = result.run.id;
      taskId = '';
      changed('bench-run', 'serial');
      container.querySelector('[data-bench-run]')?.focus({ preventScroll: true });
    });
    bar.append(form);
    return bar;
  }

  function renderTaskList(run, active) {
    const list = h('nav', 'bench-task-list');
    list.setAttribute('aria-label', L('Hazırlık ve montaj adımları', 'Preparation and installation steps'));
    const tasks = rows(run.snapshot.tasks).filter(Boolean);
    tasks.forEach((task, index) => {
      const done = root.HBench.completion(run, task.id);
      const measurements = root.HBench.measureState(task, done);
      const blocked = rows(task.issues).length || root.HBench.blockers(run, task).length;
      const control = button('', 'bench-task-button');
      control.dataset.benchTask = task.id;
      control.dataset.status = done ? 'done' : blocked ? 'blocked' : 'pending';
      if (done && (measurements.missing.length || measurements.outside.length)) control.dataset.benchMeasureDue = '';
      if (changedSteps.includes(task.id)) {
        control.dataset.benchChanged = '';
        control.style.setProperty('--bench-state-delay', Math.min(180, changedSteps.indexOf(task.id) * 45) + 'ms');
      }
      control.tabIndex = task === active ? 0 : -1;
      if (task === active) control.setAttribute('aria-current', 'step');
      const statusText = done ? L('Tamamlandı', 'Done') + (measurements.missing.length
        ? L(' · Ölçüm eksik', ' · Measurement due') : measurements.outside.length ? L(' · Tolerans dışında', ' · Outside tolerance') : '')
        : blocked ? L('Bekliyor', 'Blocked') : L('Hazır', 'Ready');
      control.setAttribute('aria-label', (index + 1) + ' · ' + kindLabel(task.kind, task) + ' · ' + task.label + ' · ' + statusText);
      control.append(h('span', 'bench-step-index', String(index + 1)), h('span', 'bench-task-label', task.label),
        h('small', '', kindLabel(task.kind, task)), h('span', 'bench-dot',
          done ? measurements.missing.length || measurements.outside.length ? '!' : '✓' : blocked ? '!' : '○'));
      control.lastChild.setAttribute('aria-hidden', 'true');
      control.addEventListener('click', () => selectTask(run, task.id, true));
      control.addEventListener('keydown', event => {
        const where = { ArrowUp: index - 1, ArrowDown: index + 1, Home: 0, End: tasks.length - 1 }[event.key];
        if (where == null) return;
        event.preventDefault();
        event.stopPropagation();
        selectTask(run, tasks[Math.max(0, Math.min(tasks.length - 1, where))].id, true);
      });
      list.append(control);
    });
    return list;
  }

  function pinnedSvg(node, depth = 0) {
    if (typeof node === 'string') return document.createTextNode(node);
    if (depth > 10 || !Array.isArray(node) || !root.HBench.faceTags.includes(node[0])) return null;
    const svg = document.createElementNS('http://www.w3.org/2000/svg', node[0]);
    for (const [name, value] of root.HBench.faceAttributes(node[1])) svg.setAttribute(name, value);
    for (const child of rows(node[2])) {
      const el = pinnedSvg(child, depth + 1);
      if (el) svg.append(el);
    }
    return svg;
  }

  function renderEnds(run, task) {
    const area = h('div', 'bench-ends');
    const endpoints = rows(task.ends);
    const controls = h('div', 'bench-end-controls');
    const face = h('section', 'bench-face');
    const available = new Map(rows(run.snapshot.connectors).filter(Boolean).map(conn => [conn.id, conn]));
    const focused = endpoints[endIndex];
    if (!available.has(focused?.ref?.refId)) {
      const alternate = endpoints.findIndex(end => available.has(end?.ref?.refId));
      if (alternate !== -1) endIndex = alternate;
    }
    const endButtons = endpoints.map((end, index) => {
      const label = (index ? L('B ucu', 'End B') : L('A ucu', 'End A')) + ' · ' +
        (end?.label || L('Tanımsız', 'Unresolved'));
      if (!available.has(end?.ref?.refId)) {
        return h('div', 'bench-end-label', label + (end?.temporary ? L(' · Açık uç', ' · Open end') : ''));
      }
      const el = button(label, 'tbtn');
      el.dataset.benchEnd = String(index);
      el.addEventListener('click', () => { endIndex = index; draw(); });
      return el;
    });
    controls.append(...endButtons);
    area.append(controls, face);

    function draw() {
      endButtons.forEach((el, index) => {
        if (el.tagName !== 'BUTTON') return;
        el.classList.toggle('on', index === endIndex);
        el.setAttribute('aria-pressed', String(index === endIndex));
      });
      const end = endpoints[endIndex];
      const conn = available.get(end?.ref?.refId);
      face.replaceChildren();
      if (!conn) return;
      const bar = h('div', 'bench-face-bar');
      const title = h('strong', '', end.label);
      const views = h('div', 'tbtn-group');
      views.setAttribute('role', 'group');
      views.setAttribute('aria-label', L('Konektör görünüş yönü', 'Connector viewing side'));
      for (const [key, label] of [
        ['rear', L('Kablo giriş yönü', 'Wire entry side')], ['mating', L('Eşleşme yüzü', 'Mating face')]
      ]) {
        const el = button(label, 'tbtn' + (view === key ? ' on' : ''));
        el.dataset.benchView = key;
        el.setAttribute('aria-pressed', String(view === key));
        el.addEventListener('click', () => {
          view = key;
          draw();
          face.querySelector('[data-bench-view="' + key + '"]')?.focus({ preventScroll: true });
        });
        views.append(el);
      }
      bar.append(title, views);
      const visual = h('div', 'bench-face-svg print-surface');
      const svg = pinnedSvg(conn.views?.[view]);
      if (svg?.localName === 'svg') {
        svg.setAttribute('role', 'img');
        svg.setAttribute('aria-label', end.label + ' · ' + (view === 'rear' ? L('Kablo giriş yönü', 'Wire entry side') : L('Eşleşme yüzü', 'Mating face')));
        visual.append(svg);
        const pin = Array.from(visual.querySelectorAll('[data-pin]')).find(el => el.getAttribute('data-pin') === String(end.ref.pinId));
        pin?.classList.add('bench-pin-target');
        if (!pin) {
          visual.append(h('p', 'bench-pin-note', L('Seçili pin bu şematik görünüşte çizilemedi.', 'The selected pin could not be drawn in this schematic view.')));
        }
      } else {
        visual.append(h('p', 'bench-pin-note', L('Bu çalışma için sabitlenmiş konektör görünüşü yok.',
          'This run has no frozen connector view.')));
      }
      const foot = h('p', 'bench-hint', L('Şematik görünüş. Üretici pin haritasını çizimden doğrulayın.',
        'Schematic view. Check the pin positions against the manufacturer drawing.'));
      face.append(bar, visual, foot);
    }
    draw();
    return area;
  }

  function measureLabel(key) {
    if (key === 'stripAMm') return L('A ucu soyma boyu', 'End A strip length');
    if (key === 'stripBMm') return L('B ucu soyma boyu', 'End B strip length');
    if (key === 'coverMm') return L('Kılıf boyu', 'Covering length');
    return L('Kesim boyu', 'Cut length');
  }

  function metric(parent, key, value) {
    parent.append(h('dt', '', key), h('dd', '', value));
  }

  function renderStripping(task) {
    const stripKeys = ['stripAMm', 'stripBMm'];
    const applicable = root.HBench.measurementFields(task);
    if (!stripKeys.some(key => applicable.includes(key))) return null;
    const drawing = h('figure', 'bench-stripping');
    drawing.append(h('figcaption', 'bench-hint', L('Soyma görünümü · şematik', 'Strip view · schematic')));
    const wire = h('div', 'bench-strip-wire');
    wire.setAttribute('aria-hidden', 'true');
    stripKeys.forEach((key, index) => {
      const known = applicable.includes(key) && task.target?.[key] != null && task.target[key] > 0;
      const end = h('span', 'bench-strip-end' + (known ? ' bench-strip-end--bare' : ''));
      end.textContent = index ? 'B' : 'A';
      wire.append(end);
    });
    drawing.append(wire);
    const labels = h('div', 'bench-strip-labels');
    for (const key of stripKeys) labels.append(h('span', '', measureLabel(key) + ' · ' +
      (applicable.includes(key) ? mm(task.target?.[key]) : L('Uygulanmaz', 'Not applicable'))));
    drawing.append(labels);
    return drawing;
  }

  function renderRuler(task, key, actual) {
    const target = task.target?.[key];
    const limits = task.measurementLimits?.[key];
    if (target == null && actual == null) return null;
    const length = Math.max(1, target || 0, limits?.max || 0, actual || 0) * 1.07;
    const pct = value => String(Math.max(0, Math.min(100, 100 * value / length))) + '%';
    const ruler = h('div', 'bench-ruler');
    ruler.append(h('strong', '', measureLabel(key)));
    const track = h('div', 'bench-ruler-track');
    track.setAttribute('aria-hidden', 'true');
    if (limits) {
      const band = h('span', 'bench-ruler-band');
      band.style.insetInlineStart = pct(limits.min);
      band.style.inlineSize = pct(limits.max - limits.min);
      track.append(band);
    }
    for (const [value, cls] of [[target, 'target'], [actual, 'actual']]) {
      if (value == null) continue;
      const marker = h('span', 'bench-ruler-marker bench-ruler-marker--' + cls);
      marker.style.insetInlineStart = pct(value);
      track.append(marker);
    }
    const text = [L('Hedef ', 'Target ') + mm(target), L('Ölçüm ', 'Measured ') + mm(actual)];
    if (limits) text.push(L('Tolerans ', 'Tolerance ') + mm(limits.min) + ' – ' + mm(limits.max));
    ruler.append(track, h('span', 'bench-hint', text.join(' · ')));
    return ruler;
  }

  function renderTaskFacts(run, task) {
    const description = h('div', 'bench-facts');
    const details = h('dl', 'bench-kv');
    if (task.kind === 'wire') {
      metric(details, L('Kesit', 'Wire size'), task.awg ? 'AWG ' + task.awg : L('Bilinmiyor', 'Unknown'));
      const swatch = h('span', 'bench-color-value');
      if (task.color?.base && root.HColors) {
        const chip = h('span', 'bench-color-chip');
        chip.style.backgroundColor = root.HColors.hexOf(task.color.base);
        const stripe = task.color.stripe && root.HColors.hexOf(task.color.stripe);
        if (stripe) chip.style.borderInlineEnd = '8px solid ' + stripe;
        chip.setAttribute('aria-hidden', 'true');
        swatch.append(chip);
      }
      swatch.append(document.createTextNode(task.colorCode || L('Bilinmiyor', 'Unknown')));
      const colorLabel = h('dd');
      colorLabel.append(swatch);
      details.append(h('dt', '', L('Renk', 'Color')), colorLabel);
      if (task.individualCover) metric(details, L('Tel kılıfı', 'Individual wire cover'), sleeve(task.individualCover));
      if (task.markerText) metric(details, L('İşaretleme', 'Marking'), task.markerText);
      rows(task.ends).forEach((end, index) => {
        if (end?.partNumber) metric(details, index ? L('B ucu parça numarası', 'End B part number') :
          L('A ucu parça numarası', 'End A part number'), end.partNumber);
      });
      if (rows(task.dependsOn).some(id => id.startsWith('cable:'))) metric(details, L('Kesim boyu', 'Cut length'),
        L('Kablo gövdesi adımına bakın.', 'See the cable body step.'));
    } else if (task.kind === 'cover' || task.kind === 'preload') {
      metric(details, L('Kılıf türü', 'Covering type'), sleeve(task.sleeveType));
      metric(details, L('Kaplama kapsamı', 'Covering scope'), task.coveringScope === 'segment'
        ? L('Demet parçası', 'Harness segment') : task.coveringScope === 'wire'
          ? L('Tek tel', 'Individual wire') : L('Demet grubu', 'Bundle group'));
      metric(details, L('Üye teller', 'Member wires'), rows(task.memberIds || task.dependsOn)
        .map(id => currentTask(run, id)?.label || id).join(', ') || '—');
      const preload = currentTask(run, 'preload:' + task.id);
      if (preload && task.kind === 'cover') metric(details, L('Hazırlık', 'Preparation'),
        L('Önceden geçirilen kılıfı konumlandırın.', 'Position the preloaded covering.'));
      const locations = rows(task.spans).map(span => [span.from, span.to].filter(Boolean).join(' ↔ ')).filter(Boolean);
      if (task.fanout || locations.length) metric(details, L('Ortak güzergâh', 'Shared route'), task.fanout || locations.join(' · '));
    } else if (!task.openEnded) {
      metric(details, L('Gövde hazırlığı', 'Body preparation'), L('Hazır kablo boyunu kontrol edin.', 'Check the supplied cable length.'));
    }
    if (task.partNumber) metric(details, L('Parça numarası', 'Part number'), task.partNumber);
    for (const key of root.HBench.measurementFields(task)) {
      metric(details, measureLabel(key) + ' · ' + L('Çizim hedefi', 'Design target'), mm(task.target?.[key]));
    }
    description.append(details);
    const strips = task.kind === 'wire' ? renderStripping(task) : null;
    if (strips) description.append(strips);
    if (task.kind === 'wire') {
      for (const end of rows(task.ends)) {
        if (!end?.crimpTool || !end.partNumber) continue;
        const setup = h('aside', 'bench-tool-setup');
        setup.append(h('strong', '', end.label), h('span', '', L('Takım', 'Tool') + ' · ' +
          [end.crimpTool, end.positioner].filter(Boolean).join(' / ')),
        h('span', '', L('Kontak / terminal', 'Contact / terminal') + ' · ' + end.partNumber),
        h('span', '', L('Tel', 'Wire') + ' · ' + (task.awg ? 'AWG ' + task.awg : L('Bilinmiyor', 'Unknown'))));
        description.append(setup);
      }
    }
    return description;
  }

  function measurementInputs(form, task, actual, disabled) {
    return root.HBench.measurementFields(task).map(key => {
      const input = inputDecimal();
      input.value = actual?.[key] ?? '';
      input.dataset.benchMeasure = key;
      input.disabled = disabled;
      form.append(field(measureLabel(key) + ' (mm)' +
        (rows(task.requiredMeasures).includes(key) ? L(' · Gerekli', ' · Required') : ''), input));
      return [key, input];
    });
  }

  const enteredMeasurements = fields => Object.fromEntries(fields.map(([key, input]) => [key, input.value]));

  function renderProgress(state, run, task) {
    const done = root.HBench.completion(run, task.id);
    const section = h('section', 'bench-progress');
    section.append(h('h4', '', done ? L('Ölçüm kaydı', 'Measurement record') : L('Ölçülen değerler', 'Measured values')));
    for (const key of root.HBench.measurementFields(task)) {
      if (key !== 'cutMm' && !task.measurementLimits?.[key]) continue;
      const ruler = renderRuler(task, key, done?.actual?.[key]);
      if (ruler) section.append(ruler);
    }
    const error = errorLine();
    if (done) {
      const status = root.HBench.measureState(task, done);
      section.append(h('p', status.missing.length || status.outside.length ? 'bench-error' : 'bench-hint',
        status.missing.length ? L('Montaj tamamlandı · Ölçüm bekleniyor', 'Installation completed · Measurements due')
          : status.outside.length ? L('Ölçüm tolerans dışında', 'Measurement outside tolerance')
            : L('Montaj tamamlandı', 'Installation completed')));
      const measured = h('dl', 'bench-kv');
      for (const key of root.HBench.measurementFields(task)) metric(measured, measureLabel(key),
        done.actual?.[key] == null ? L('Ölçülmedi', 'Not measured') : mm(done.actual[key]));
      metric(measured, L('Tamamlanma zamanı', 'Completed at'), at(done.at));
      if (done.measuredAt) metric(measured, L('Son ölçüm düzeltmesi', 'Last measurement update'), at(done.measuredAt));
      section.append(measured);
      if (run.archivedAt) return section;
      const detail = h('details', 'bench-test-entry');
      detail.append(h('summary', '', L('Ölçümü güncelle', 'Update measurements')));
      const form = h('form', 'bench-measurements');
      const fields = measurementInputs(form, task, done.actual, false);
      if (fields.length) {
        form.append(button(L('Ölçümü Kaydet', 'Save Measurements'), 'tbtn on', 'submit'));
        form.addEventListener('submit', event => {
          event.preventDefault();
          const response = root.HBench.recordMeasurements(state, run.id, task.id, enteredMeasurements(fields));
          if (!response.ok) return showError(error, response);
          changed('bench-measure', 'task');
        });
        detail.append(form);
        section.append(detail);
      }
      const reopen = button(L('Adımı Yeniden Aç', 'Reopen Step'));
      reopen.dataset.benchReopen = '';
      const cascade = button(L('Bağlı adımlarla birlikte yeniden aç', 'Reopen with dependent steps'));
      cascade.hidden = true;
      cascade.addEventListener('click', () => {
        const result = root.HBench.reopenChain(state, run.id, task.id);
        if (!result.ok) return showError(error, result);
        changedSteps = result.reopened;
        changed('bench-reopen-chain', 'status');
        container.querySelector('[data-bench-complete]')?.focus({ preventScroll: true });
      });
      reopen.addEventListener('click', () => {
        const result = root.HBench.setTaskStatus(state, run.id, task.id, 'pending');
        if (!result.ok) {
          showError(error, result);
          if (result.dependents?.length) {
            error.textContent += ' · ' + result.dependents.map(id => currentTask(run, id)?.label || id).join(', ');
            cascade.hidden = false;
          }
          return;
        }
        changedSteps = [task.id];
        changed('bench-task');
        container.querySelector('[data-bench-complete]')?.focus({ preventScroll: true });
      });
      section.append(reopen, cascade, error);
      return section;
    }
    if (run.archivedAt) return section;

    const missing = root.HBench.blockers(run, task);
    const issues = rows(task.issues).map(id => L(...(taskIssues[id] || problems.task)));
    if (!missing.length && !issues.length && task.kind === 'cover' && rows(task.memberIds).length > 1) {
      const join = h('div', 'bench-cover-ready');
      join.setAttribute('role', 'status');
      const group = h('ol');
      for (const id of task.memberIds) group.append(h('li', '', currentTask(run, id)?.label || id));
      join.append(group, h('strong', '', L('Kaplama adımına hazır', 'Covering step ready')));
      section.append(join);
    }
    if (missing.length || issues.length) {
      const list = h('ul', 'bench-prerequisites');
      for (const issue of issues) list.append(h('li', '', issue));
      for (const id of missing) {
        const entry = h('li');
        const go = button(currentTask(run, id)?.label || id, 'tbtn');
        go.addEventListener('click', () => selectTask(run, id, true));
        entry.append(go);
        list.append(entry);
      }
      section.append(h('p', '', L('Bu adımın ön koşulları', 'Prerequisites for this step')), list);
    }
    const form = h('form', 'bench-measurements');
    const fields = measurementInputs(form, task, null, !!(missing.length || issues.length));
    if (fields.length) form.append(h('p', 'bench-hint',
      L('Boş bırakılan değerler ölçülmedi olarak kaydedilir.', 'Empty fields are recorded as not measured.')));
    const complete = button(L('Adımı Tamamla', 'Complete Step'), 'tbtn on', 'submit');
    complete.dataset.benchComplete = '';
    complete.disabled = !!(missing.length || issues.length);
    form.append(complete, error);
    form.addEventListener('submit', event => {
      event.preventDefault();
      const waitingCovers = rows(run.snapshot.tasks).filter(item => item.dependsOn.includes(task.id) &&
        root.HBench.blockers(run, item).length === 1);
      const result = root.HBench.setTaskStatus(state, run.id, task.id, 'done', enteredMeasurements(fields));
      if (!result.ok) return showError(error, result);
      changedSteps = [task.id, ...waitingCovers.map(item => item.id)];
      changed('bench-task');
      container.querySelector('[data-bench-reopen]')?.focus({ preventScroll: true });
    });
    section.append(form);
    return section;
  }

  function outcome(result) {
    if (result === 'pass') return L('Geçti', 'Pass');
    if (result === 'fail') return L('Kaldı', 'Fail');
    return L('Belirsiz', 'Inconclusive');
  }

  function renderTests(state, run, task) {
    const section = h('section', 'bench-tests');
    section.append(h('h4', '', L('Süreklilik kayıtları', 'Continuity records')));
    const done = root.HBench.completion(run, task.id);
    const attempts = rows(run.tests).filter(entry => entry?.taskId === task.id);
    if (attempts.length) {
      const list = h('ol', 'bench-test-history');
      for (const entry of attempts) {
        const label = outcome(entry.result) + ' · ' + (entry.source === 'external'
          ? L('Harici kayıt', 'External record') + ' · ' + entry.provider : L('Manuel gözlem', 'Manual observation'));
        const item = h('li');
        item.append(h('strong', '', label), h('span', 'bench-hint', at(entry.at) +
          (entry.completionId !== done?.id ? L(' · Önceki montaj', ' · Prior installation') : '') +
          (entry.resistanceOhm != null ? ' · ' + entry.resistanceOhm + ' Ω' : '')));
        if (entry.evidence) item.append(h('span', '', entry.evidence));
        const acceptance = [
          entry.limitOhm == null ? '' : L('Sınır ', 'Limit ') + entry.limitOhm + ' Ω',
          entry.criterion, entry.operator && L('Operatör ', 'Operator ') + entry.operator
        ].filter(Boolean);
        if (acceptance.length) item.append(h('span', 'bench-hint', acceptance.join(' · ')));
        if (entry.resistanceOhm != null && entry.limitOhm != null) {
          item.append(renderResistance(entry.resistanceOhm, entry.limitOhm, entry.result));
        }
        list.append(item);
      }
      section.append(list);
      const measured = attempts.filter(entry => entry.resistanceOhm != null).slice(-2);
      if (measured.length === 2) {
        const comparison = h('div', 'bench-test-compare');
        for (const [index, entry] of measured.entries()) {
          const card = h('article');
          card.append(h('strong', '', index ? L('Son ölçüm', 'Latest measurement') : L('Önceki ölçüm', 'Previous measurement')),
            h('span', '', entry.resistanceOhm + ' Ω · ' + outcome(entry.result)), h('small', '', at(entry.at)));
          comparison.append(card);
        }
        section.append(comparison);
      }
    }
    if (!done || run.archivedAt) return attempts.length ? section : null;
    const detail = h('details', 'bench-test-entry');
    detail.append(h('summary', '', L('Süreklilik sonucu kaydet', 'Record continuity result')));
    const form = h('form', 'bench-test-fields');
    const source = h('select');
    source.dataset.benchTestSource = '';
    option(source, 'manual', L('Manuel gözlem', 'Manual observation'));
    option(source, 'external', L('Harici test kaydı', 'External test record'));
    const result = h('select');
    result.dataset.benchTestResult = '';
    result.required = true;
    option(result, '', L('Sonuç seçin', 'Choose result'));
    root.HBench.testResults.forEach(key => option(result, key, outcome(key)));
    const provider = h('input');
    provider.dataset.benchTestProvider = '';
    provider.maxLength = 120;
    const providerWrap = field(L('Test sağlayıcısı veya cihaz adı', 'Test provider or device name'), provider);
    providerWrap.hidden = true;
    const evidence = h('input');
    evidence.dataset.benchTestEvidence = '';
    evidence.maxLength = 1024;
    const resistance = inputDecimal();
    resistance.dataset.benchTestResistance = '';
    const limit = inputDecimal();
    limit.dataset.benchTestLimit = '';
    const criterion = h('input');
    criterion.maxLength = 200;
    const operator = h('input');
    operator.maxLength = 120;
    source.addEventListener('change', () => {
      const external = source.value === 'external';
      providerWrap.hidden = !external;
      provider.required = external;
      evidence.required = external;
    });
    const error = errorLine();
    const save = button(L('Sonucu Kaydet', 'Save Result'), 'tbtn on', 'submit');
    save.dataset.benchTestSave = '';
    form.append(field(L('Kayıt türü', 'Record type'), source), field(L('Gözlenen sonuç', 'Observed result'), result),
      providerWrap, field(L('Kanıt başvurusu veya not', 'Evidence reference or note'), evidence),
      field(L('Ölçülen direnç (Ω)', 'Measured resistance (Ω)'), resistance), field(L('Uygulanan sınır (Ω)', 'Applied limit (Ω)'), limit),
      field(L('Kabul ölçütü / talimat', 'Acceptance criterion / procedure'), criterion),
      field(L('Operatör', 'Operator'), operator), save, error);
    form.addEventListener('submit', event => {
      event.preventDefault();
      const response = root.HBench.recordTest(state, run.id, task.id, {
        source: source.value, result: result.value, provider: provider.value,
        evidence: evidence.value, resistanceOhm: resistance.value, limitOhm: limit.value,
        criterion: criterion.value, operator: operator.value
      });
      if (!response.ok) return showError(error, response);
      changed('bench-test', 'test');
      container.querySelector('.bench-test-entry summary')?.focus({ preventScroll: true });
    });
    detail.append(h('p', 'bench-hint', L('Bu kayıt operatör gözlemini veya harici test kanıtını saklar.',
      'This record stores an operator observation or external test evidence.')), form);
    section.append(detail);
    return section;
  }

  function renderTask(state, run, task) {
    const article = h('article', 'bench-task-panel');
    const tasks = rows(run.snapshot.tasks);
    const index = tasks.indexOf(task);
    const title = h('div', 'bench-task-heading');
    title.append(h('h3', '', kindLabel(task.kind, task) + ' · ' + task.label));
    const controls = h('div', 'bench-step-actions');
    for (const [offset, label] of [[-1, L('Önceki', 'Previous')], [1, L('Sonraki', 'Next')]]) {
      const step = button(label);
      step.disabled = !tasks[index + offset];
      step.addEventListener('click', () => selectTask(run, tasks[index + offset].id, true));
      controls.append(step);
    }
    title.append(controls);
    article.append(title);
    if (task.kind === 'wire') article.append(renderEnds(run, task));
    article.append(renderTaskFacts(run, task), renderProgress(state, run, task));
    if (task.kind === 'wire') {
      const tests = renderTests(state, run, task);
      if (tests) article.append(tests);
    }
    return article;
  }

  function renderResistance(value, limit, result) {
    const scale = Math.max(value, limit, 0.01) * 1.07;
    const wrap = h('div', 'bench-resistance');
    const track = h('div', 'bench-ruler-track');
    track.setAttribute('aria-hidden', 'true');
    const threshold = h('span', 'bench-ruler-marker bench-ruler-marker--target');
    threshold.style.insetInlineStart = (100 * limit / scale) + '%';
    const point = h('span', 'bench-ruler-marker bench-ruler-marker--actual');
    point.style.insetInlineStart = (100 * value / scale) + '%';
    track.append(threshold, point);
    wrap.append(track, h('span', 'bench-hint', value + ' Ω · ' + L('Sınır ', 'Limit ') + limit + ' Ω · ' + outcome(result)));
    return wrap;
  }

  function resultLabel(value) {
    return value === 'unmeasured' ? L('Ölçülmedi', 'Not measured') : outcome(value);
  }

  function sourceLabel(value) {
    return value === 'external' ? L('Harici kayıt', 'External record') : value === 'manual'
      ? L('Manuel gözlem', 'Manual observation') : '—';
  }

  function reportRowLabel(value) {
    const labels = {
      invalid: ['Geçersiz satır', 'Invalid row'], ambiguous: ['Birden fazla eşleşme', 'Ambiguous match'],
      matched: ['Tel adımıyla eşleşti', 'Matched a wire step'], unmatched: ['Eşleşme bekliyor', 'Mapping due'],
      observation: ['Seriyle eşleşen gözlem', 'Observation for this serial'], pending: ['Montaj tamamlanmadı', 'Installation pending']
    };
    return labels[value] ? L(...labels[value]) : '—';
  }

  function reportExample(run) {
    const task = rows(run.snapshot.tasks).find(item => item.kind === 'wire');
    return JSON.stringify({
      format: root.HBench.evidenceFormat, serial: run.serial,
      drawing: run.project.drawingNumber || run.project.name, revision: run.project.revision, designId: root.HBench.designId(run),
      provider: L('Raporun cihaz / sağlayıcı adı', 'Report provider / tester'),
      reference: L('Rapor no', 'Report reference'),
      rows: [{ kind: 'continuity', from: task?.ends?.[0]?.label || 'J1-1', to: task?.ends?.[1]?.label || 'J2-1',
        result: 'inconclusive', resistanceOhm: null, limitOhm: null }]
    }, null, 2);
  }

  function renderImport(state, run) {
    const details = h('details', 'bench-plan bench-report-import');
    details.append(h('summary', '', L('Harici rapor içe al', 'Import external report')));
    const input = h('textarea');
    input.rows = 4;
    input.maxLength = 2000000;
    input.spellcheck = false;
    input.placeholder = L('Düzenlenmiş JSON raporu yapıştırın', 'Paste a normalized JSON report');
    const picker = h('input');
    picker.type = 'file';
    picker.accept = '.json,application/json';
    const help = h('details', 'bench-test-entry');
    help.append(h('summary', '', L('Desteklenen JSON biçimi', 'Supported JSON format')),
      h('p', 'bench-hint', L('Alanları test raporundaki bilgilerle doldurun. Desteklenen sonuçlar pass, fail ve inconclusive. Ölçü birimi Ω. İzolasyon için kind: isolation ve groupA / groupB pin dizileri kullanılır. Rapor sırası varsa her satıra order ekleyin.',
        'Fill the fields from the test report. Results are pass, fail, and inconclusive. Unit: Ω. For isolation use kind: isolation with groupA / groupB pin arrays. Add order to every row when sequence information exists.')),
      h('pre', '', reportExample(run)));
    const feedback = errorLine();
    const preview = h('section', 'bench-report-preview');
    const buttonPreview = button(L('Eşlemeyi Önizle', 'Preview Mapping'));
    const held = reportDrafts.get(run.id) || { text: '', open: false, previewed: false };
    reportDrafts.set(run.id, held);
    details.open = held.open;
    input.value = held.text;
    details.addEventListener('toggle', () => { held.open = details.open; });
    let source = '', plan = null;
    const apply = button(L('Raporu Bu Seriye Kaydet', 'Save Report to This Serial'), 'tbtn on');
    apply.disabled = true;
    const clear = () => {
      plan = null;
      preview.replaceChildren();
      feedback.textContent = '';
      apply.disabled = true;
    };
    input.addEventListener('input', () => {
      held.text = input.value;
      held.previewed = false;
      clear();
    });
    picker.addEventListener('change', async () => {
      clear();
      const file = picker.files?.[0];
      if (!file) return;
      if (file.size > 2000000) return showError(feedback, { error: 'reportFormat' });
      try {
        const content = await file.text();
        if (picker.files?.[0] !== file || !picker.isConnected) return;
        input.value = content;
        held.text = content;
        held.previewed = false;
      } catch (error) { showError(feedback, { error: 'reportFormat' }); }
    });
    function updatePreview() {
      clear();
      source = input.value;
      held.text = source;
      held.previewed = true;
      plan = root.HBench.planTestReport(state, run.id, source);
      if (!plan.ok) {
        showError(feedback, plan);
        if (plan.expected) feedback.textContent += ' ' + L('Beklenen ', 'Expected ') + plan.field + ' · ' + plan.expected;
        return;
      }
      preview.append(h('h4', '', plan.provider + ' · ' + plan.reference));
      const groups = ['matched', 'observation', 'ambiguous', 'unmatched', 'pending', 'invalid'];
      for (const status of groups) {
        const items = plan.rows.filter(row => row.status === status);
        if (!items.length) continue;
        const heading = h('details', 'bench-plan');
        heading.open = status === 'matched';
        heading.append(h('summary', '', reportRowLabel(status) + ' · ' + items.length));
        const list = h('ol', 'bench-run-timeline');
        for (const row of items) {
          const line = h('li', '', '#' + (row.index + 1) + (row.groupA ? ' · ' + row.groupA.join(' / ') +
            ' ↔ ' + row.groupB.join(' / ') + ' · ' + outcome(row.result) : ''));
          if (row.taskId) {
            const go = button(L('Tel adımına git', 'Go to wire step'), 'tbtn');
            go.addEventListener('click', () => selectTask(run, row.taskId, true));
            line.append(go);
          }
          list.append(line);
        }
        heading.append(list);
        preview.append(heading);
      }
      apply.disabled = plan.accepted === 0;
    }
    buttonPreview.addEventListener('click', updatePreview);
    apply.addEventListener('click', () => {
      const saved = root.HBench.applyTestReport(state, run.id, source, plan);
      if (!saved.ok) return showError(feedback, saved);
      reportDrafts.delete(run.id);
      shownReport = saved.report.id;
      changed('bench-test-report', 'test');
    });
    const controls = h('div', 'bench-step-actions');
    controls.append(buttonPreview, apply);
    details.append(field(L('Yerel JSON dosyası', 'Local JSON file'), picker), field(L('Rapor içeriği', 'Report contents'), input),
      controls, help, feedback, preview);
    if (held.previewed) updatePreview();
    return details;
  }

  function motionReduced() {
    return root.HMotion?.reduced?.() || root.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  }

  function renderEvidenceSample(state, run, row) {
    const result = h('div', 'bench-evidence-sample');
    const first = row.groupA.join(' / '), second = row.groupB.join(' / ');
    result.dataset.benchEvidenceKind = row.kind === 'isolation' ? 'isolation' : row.fault || 'continuity';
    const bridge = h('div', 'bench-evidence-link');
    bridge.append(h('strong', '', first), h('span', 'bench-evidence-line'), h('strong', '', second));
    bridge.children[1].setAttribute('aria-hidden', 'true');
    const fault = row.fault === 'open' ? L('Raporda açık devre · Kopukluk konumu belirsiz', 'Reported open circuit · Break location unknown')
      : row.fault === 'short' ? L('Raporda beklenmeyen süreklilik', 'Reported unexpected continuity')
        : row.kind === 'isolation' ? L('İzolasyon testindeki kayıtlı gruplar', 'Recorded groups for isolation test')
          : L('Süreklilik ölçümü', 'Continuity measurement');
    result.append(h('strong', '', fault), bridge, h('span', 'bench-hint', outcome(row.result) + ' · ' + reportRowLabel(row.status)));
    if (row.resistanceOhm != null && row.limitOhm != null) result.append(renderResistance(row.resistanceOhm, row.limitOhm, row.result));
    else if (row.resistanceOhm != null) result.append(h('span', '', row.resistanceOhm + ' Ω'));
    if (row.note) result.append(h('span', 'bench-hint', row.note));
    if (row.taskId && root.HApp?.openConnectionTrace) {
      const go = button(L('Güzergâhı göster', 'Show route'));
      go.addEventListener('click', () => {
        const task = currentTask(run, row.taskId);
        const live = root.HBench.preflight(state).drawing.designId;
        if (run.project.designId !== live) {
          const error = errorLine();
          error.textContent = L('Güncel çizim bu kaydın tasarımından farklı.', 'The current drawing differs from the recorded design.');
          result.append(error);
          go.disabled = true;
          return;
        }
        root.HApp.openConnectionTrace(task.sourceId);
      });
      result.append(go);
    }
    return result;
  }

  function renderPlayback(state, run, report) {
    const detail = h('details', 'bench-plan bench-report-player');
    detail.open = shownReport === report.id;
    detail.append(h('summary', '', report.provider + ' · ' + report.reference + ' · ' + at(report.at)));
    let items = report.rows.filter(row => row.status !== 'invalid');
    if (report.sequence) items = items.slice().sort((a, b) => a.order - b.order);
    if (!items.length) return detail;
    const controls = h('div', 'bench-step-actions');
    const result = h('div');
    const status = h('span', 'bench-hint');
    status.setAttribute('role', 'status');
    const previous = button(L('Önceki', 'Previous')), next = button(L('Sonraki', 'Next'));
    const play = button(L('Oynat', 'Play'));
    let index = 0, timer = null;
    const stop = () => {
      clearInterval(timer);
      timer = null;
      root.HMotion?.preference?.removeEventListener('change', stop);
      play.textContent = L('Oynat', 'Play');
      play.setAttribute('aria-pressed', 'false');
    };
    function show() {
      const row = items[index];
      status.textContent = (index + 1) + ' / ' + items.length + (row.order ? L(' · Rapor sırası ', ' · Report order ') + row.order : '');
      result.replaceChildren(renderEvidenceSample(state, run, row));
      previous.disabled = index === 0;
      next.disabled = index === items.length - 1;
    }
    previous.addEventListener('click', () => { stop(); index--; show(); });
    next.addEventListener('click', () => { stop(); index++; show(); });
    play.addEventListener('click', () => {
      if (timer) return stop();
      if (!report.sequence) return;
      if (motionReduced()) {
        status.textContent = L('Azaltılmış hareket etkin. Önceki ve Sonraki ile adımlayın.',
          'Reduced motion is active. Use Previous and Next to step through.');
        return;
      }
      if (index >= items.length - 1) { index = 0; show(); }
      play.textContent = L('Duraklat', 'Pause');
      play.setAttribute('aria-pressed', 'true');
      root.HMotion?.preference?.addEventListener('change', stop, { once: true });
      timer = setInterval(() => {
        if (!detail.isConnected || !detail.open || !detail.getClientRects().length || motionReduced() ||
            document.visibilityState === 'hidden' || index >= items.length - 1) { stop(); return; }
        index++;
        show();
        if (index === items.length - 1) stop();
      }, 1200);
    });
    detail.addEventListener('toggle', () => { if (!detail.open) stop(); });
    controls.append(previous, next);
    if (report.sequence) {
      controls.append(play);
    }
    controls.append(status);
    detail.append(controls, result);
    show();
    return detail;
  }

  function exportCells(run) {
    const headers = [
      L('Adım', 'Step'), L('A ucu / grup', 'End / group A'), L('B ucu / grup', 'End / group B'), L('Test', 'Test'),
      L('Kaynak', 'Source'), L('Sonuç', 'Result'), L('Direnç (Ω)', 'Resistance (Ω)'), L('Sınır (Ω)', 'Limit (Ω)'),
      L('Sağlayıcı', 'Provider'), L('Kanıt', 'Evidence'), L('Kabul ölçütü', 'Acceptance criterion'), L('Operatör', 'Operator'),
      L('Kayıt zamanı', 'Record time'), L('Kapsam', 'Scope')
    ];
    const items = root.HBench.evidenceRows(run).map(row => [
      row.task || '—', row.from || '—', row.to || '—', row.kind === 'isolation' ? L('İzolasyon', 'Isolation') : L('Süreklilik', 'Continuity'),
      sourceLabel(row.source), resultLabel(row.result), row.resistanceOhm ?? '', row.limitOhm ?? '',
      row.provider || '', row.evidence || '', row.criterion || '', row.operator || '', row.at || '',
      row.stale ? L('Önceki montaj', 'Prior installation') : row.unbound ? reportRowLabel(row.status) : ''
    ]);
    return { headers, items };
  }

  function evidenceTitle(run) {
    return [run.serial, run.project.drawingNumber || run.project.name, 'Rev. ' + run.project.revision,
      root.HBench.designId(run)].join(' · ');
  }

  function toEvidenceCsv(run) {
    const { headers, items } = exportCells(run);
    const esc = value => {
      const raw = String(value ?? '');
      const safe = typeof value === 'string' && /^\s*[=+@-]/.test(raw) ? "'" + raw : raw;
      return '"' + safe.replace(/"/g, '""') + '"';
    };
    const meta = [[L('Seri', 'Serial'), run.serial], [L('Çizim', 'Drawing'), run.project.drawingNumber || run.project.name],
      [L('Revizyon', 'Revision'), run.project.revision], [L('Tasarım kaydı', 'Design record'), root.HBench.designId(run)]];
    return '\uFEFF' + [...meta, [], headers, ...items].map(row => row.map(esc).join(';')).join('\r\n') + '\r\n';
  }

  function toEvidenceHtml(run) {
    const { headers, items } = exportCells(run);
    const esc = value => String(value ?? '').replace(/[&<>"']/g, char =>
      ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);
    const title = L('Seri test kayıtları', 'Serial test records');
    return '<!doctype html><html lang="' + lang() + '"><meta charset="utf-8"><title>' + title + '</title>' +
      '<style>@page{size:A4 landscape;margin:10mm}body{font:12px system-ui,sans-serif;color:#18222b}h1{font-size:19px} ' +
      'table{border-collapse:collapse;width:100%;font-size:9px;overflow-wrap:anywhere}thead{display:table-header-group} ' +
      'th,td{text-align:left;border:1px solid #cad4dc;padding:4px}th{background:#eef3f6}tr{break-inside:avoid}</style>' +
      '<h1>' + title + '</h1><p>' + esc(evidenceTitle(run)) + '</p><table><thead><tr>' +
      headers.map(cell => '<th scope="col">' + esc(cell) + '</th>').join('') + '</tr></thead><tbody>' +
      items.map(row => '<tr>' + row.map(cell => '<td>' + esc(cell) + '</td>').join('') + '</tr>').join('') +
      '</tbody></table></html>';
  }

  function saveFile(blob, name) {
    const url = URL.createObjectURL(blob);
    const link = h('a');
    link.href = url;
    link.download = name;
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 5000);
  }

  function renderEvidence(state, run) {
    const section = h('section', 'bench-evidence');
    const matrix = h('details', 'bench-plan');
    matrix.append(h('summary', '', L('Test kapsamı ve çıktılar', 'Test coverage and exports')));
    const tools = h('div', 'bench-step-actions');
    const csv = button(L('Test Kayıtlarını CSV Al', 'Export Test Records as CSV'));
    const pdf = button(L('Test Kayıtlarını PDF Al', 'Export Test Records as PDF'));
    const filename = ('Tezgah-' + run.serial + '-Rev-' + run.project.revision).replace(/[<>:"/\\|?*\x00-\x1f]/g, '-').slice(0, 140);
    const status = errorLine();
    csv.addEventListener('click', () => saveFile(new Blob([toEvidenceCsv(run)], { type: 'text/csv;charset=utf-8' }), filename + '.csv'));
    pdf.addEventListener('click', async () => {
      const html = toEvidenceHtml(run);
      status.textContent = '';
      try {
        if (root.harnessAPI?.exportPdf) {
          const response = await root.harnessAPI.exportPdf({ html, suggestedName: filename + '.pdf' });
          if (!response?.filePath && !response?.canceled) throw Error('pdf');
        } else if (root.HSunucu?.pdfSunucuVar?.()) {
          const blob = await root.HSunucu.pdfUret(html, filename);
          saveFile(blob, filename + '.pdf');
        } else {
          const tab = root.open('', '_blank');
          if (!tab) throw Error('popup');
          tab.document.open();
          tab.document.write(html);
          tab.document.close();
          tab.focus();
          tab.print();
        }
      } catch (error) {
        status.textContent = L('PDF açılamadı veya kaydedilemedi.', 'Could not open or save the PDF.');
      }
    });
    tools.append(csv, pdf);
    matrix.append(tools, status);
    matrix.addEventListener('toggle', () => {
      if (!matrix.open || matrix.querySelector('table')) return;
      const frame = h('div', 'bench-evidence-scroll');
      const table = h('table', 'data-table bench-evidence-matrix');
      const columns = [0, 1, 2, 3, 4, 5, 13];
      const { headers, items } = exportCells(run);
      const head = h('thead'), heading = h('tr'), body = h('tbody');
      for (const index of columns) {
        const col = h('th', '', headers[index]);
        col.scope = 'col';
        heading.append(col);
      }
      head.append(heading);
      items.forEach(values => {
        const line = h('tr');
        const evaluated = values[5] !== resultLabel('unmeasured');
        line.dataset.benchMeasured = String(evaluated);
        for (const index of columns) line.append(h('td', '', values[index] || '—'));
        body.append(line);
      });
      table.append(head, body);
      frame.append(table);
      matrix.append(frame);
    });
    section.append(matrix);
    if (!run.archivedAt) section.append(renderImport(state, run));
    for (const report of rows(run.reports).slice().reverse()) section.append(renderPlayback(state, run, report));
    return section;
  }

  function renderRunHistory(run, tasks) {
    const details = h('details', 'bench-plan');
    details.append(h('summary', '', L('Seri özeti ve işlem geçmişi', 'Serial summary and event history')));
    const counts = h('ul', 'bench-history-counts');
    for (const kind of ['cable', 'wire', 'preload', 'cover']) {
      const selected = tasks.filter(task => task.kind === kind);
      if (!selected.length) continue;
      const finished = selected.filter(task => root.HBench.completion(run, task.id)).length;
      counts.append(h('li', '', kind === 'cover' ? L('Kaplamalar', 'Coverings') + ' · ' + finished + '/' + selected.length
        : kindLabel(kind) + ' · ' + finished + '/' + selected.length));
    }
    details.append(counts);
    details.addEventListener('toggle', () => {
      if (!details.open || details.querySelector('.bench-run-timeline')) return;
      const timeline = h('ol', 'bench-run-timeline');
      const taskLabels = new Map(tasks.map(task => [task.id, task.label]));
      const records = [
        ...rows(run.progress).map(event => ({ at: event.at, taskId: event.taskId,
          status: event.status === 'done' ? L('Montaj tamamlandı', 'Installation completed') : event.status === 'measurement'
            ? L('Ölçüm kaydı güncellendi', 'Measurement updated') : L('Yeniden açıldı', 'Reopened') })),
        ...rows(run.tests).map(event => ({ at: event.at, taskId: event.taskId, status: outcome(event.result) + ' · ' +
          (event.source === 'manual' ? L('Manuel gözlem', 'Manual observation') : L('Harici kayıt', 'External record')) }))
      ].sort((left, right) => String(left.at).localeCompare(String(right.at)));
      for (const event of records) timeline.append(h('li', '', at(event.at) + ' · ' + taskLabels.get(event.taskId) + ' · ' + event.status));
      if (!records.length) timeline.append(h('li', '', L('Henüz kayıt yok.', 'No events recorded.')));
      details.append(timeline);
    });
    return details;
  }

  function render() {
    if (!container) return;
    const state = getState();
    if (!state) return;
    if (state !== projectState) {
      projectState = state;
      runId = '';
      taskId = '';
      view = 'rear';
      endIndex = 0;
      bookmarks.clear();
      reportDrafts.clear();
      shownReport = '';
    }
    const available = root.HBench.runs(state);
    const run = root.HBench.getRun(state, runId) || available.findLast(item => !item.archivedAt) || available.at(-1);
    if (run) runId = run.id;
    container.replaceChildren();
    if (motion) container.dataset.benchMovement = motion;
    else delete container.dataset.benchMovement;
    const header = h('div', 'panel-header');
    header.append(h('h2', '', L('Tezgâh Modu', 'Workbench Mode')));
    container.append(header, renderRunBar(state, run));
    const isolated = root.HBench.auditRuns(state).filter(item => !item.valid);
    if (isolated.length) {
      const details = h('details', 'bench-plan');
      details.append(h('summary', 'bench-error', L('İnceleme bekleyen tezgâh kayıtları · ', 'Workbench records needing review · ') + isolated.length));
      const issues = h('ul', 'bench-hint');
      for (const row of isolated) issues.append(h('li', '', (row.serial || '#' + (row.index + 1)) + ' · ' +
        row.errors.map(code => ({
          recordShape: L('Eksik kayıt alanı', 'Incomplete record'),
          duplicateRun: L('Yinelenen kayıt kimliği', 'Duplicate run identifier'),
          taskShape: L('Adım kimliği veya biçimi geçersiz', 'Invalid step identity or shape'),
          dependency: L('Adım bağımlılığı çözülemiyor', 'Step dependency cannot be resolved'),
          progress: L('Montaj ilerleme kaydı çözülemiyor', 'Progress record cannot be resolved'),
          evidence: L('Test–montaj kaydı bağlantısı çözülemiyor', 'Test-to-installation reference cannot be resolved')
        })[code]).join(', ')));
      const recover = button(L('İnceleme kayıtlarını dışa aktar', 'Export records for review'));
      recover.addEventListener('click', () => {
        const copy = isolated.map(item => ({ index: item.index, errors: item.errors, record: state.benchRuns[item.index] }));
        saveFile(new Blob([JSON.stringify(copy, null, 2)], { type: 'application/json;charset=utf-8' }), 'tezgah-inceleme-kayitlari.json');
      });
      details.append(issues, recover);
      container.append(details);
    }
    if (!run) {
      container.append(h('p', 'panel-hint', L('Montaj ve süreklilik kayıtlarını bir seri numarası ve çizim revizyonuyla başlatın.',
        'Start installation and continuity records with a serial number and drawing revision.')));
      motion = '';
      changedSteps = [];
      return;
    }
    const tasks = rows(run.snapshot.tasks).filter(Boolean);
    const selected = currentTask(run) || currentTask(run, root.HBench.resumeTask(run)) || tasks.find(task => !root.HBench.completion(run, task.id) &&
      !rows(task.issues).length && !root.HBench.blockers(run, task).length) || tasks[0];
    if (!selected) return;
    taskId = selected.id;
    const completed = tasks.filter(task => root.HBench.completion(run, task.id)).length;
    const info = h('div', 'bench-summary');
    const display = [run.serial, run.project.drawingNumber || run.project.name, 'Rev. ' + run.project.revision].filter(Boolean).join(' · ');
    const progress = h('progress');
    progress.max = tasks.length;
    progress.value = completed;
    progress.setAttribute('aria-label', L('Tamamlanan adımlar', 'Completed steps'));
    info.append(h('strong', '', display), progress, h('span', '', completed + ' / ' + tasks.length + L(' adım', ' steps')),
      h('p', 'bench-hint', L('Sabitlenmiş çalışma kaydı · ', 'Frozen work record · ') + at(run.createdAt)));
    info.append(h('p', 'bench-hint', L('Tasarım kaydı · ', 'Design record · ') + root.HBench.designId(run)));
    const current = root.HBench.project(state).revision;
    if (current !== run.project.revision) info.append(h('p', 'bench-hint',
      L('Güncel çizim revizyonu ' + (current || 'tanımsız') + '. Bu çalışma ' + run.project.revision + ' revizyonunun kayıtlı adımlarını gösterir.',
        'Current drawing revision: ' + (current || 'unspecified') + '. This run displays the saved steps for revision ' + run.project.revision + '.')));
    const missing = tasks.filter(task => {
      const done = root.HBench.completion(run, task.id);
      return done && root.HBench.measureState(task, done).missing.length;
    }).length;
    if (missing) info.append(h('p', 'bench-error', L('Ölçüm bekleyen tamamlanmış adım · ', 'Completed steps awaiting measurements · ') + missing));
    if (run.archivedAt) info.append(h('p', 'bench-hint', L('Arşivlendi · ', 'Archived · ') + at(run.archivedAt)));
    else {
      const archive = button(L('Çalışmayı arşivle', 'Archive run'));
      archive.addEventListener('click', () => {
        if (!root.confirm(L('Çalışma ve ölçümler arşivde tutulacak. Arşivlensin mi?', 'Archive this run and retain its measurements?'))) return;
        if (root.HBench.archiveRun(state, run.id).ok) changed('bench-archive', 'serial');
      });
      info.append(archive);
    }
    const grid = h('div', 'bench-layout');
    grid.append(renderTaskList(run, selected), renderTask(state, run, selected));
    const style = h('style');
    style.textContent = root.HFace?.CSS || '';
    const closedCovers = tasks.filter(task => changedSteps.includes(task.id) && task.kind === 'cover' &&
      !root.HBench.blockers(run, task).length && !root.HBench.completion(run, task.id) && !task.issues.length);
    container.append(style, info);
    for (const task of closedCovers) {
      const settled = h('div', 'bench-cover-ready bench-cover-notice');
      settled.setAttribute('role', 'status');
      const completed = h('ol', 'bench-cover-members');
      for (const [index, id] of rows(task.memberIds).entries()) {
        const member = h('li', '', currentTask(run, id)?.label || id);
        member.style.setProperty('--bench-state-delay', Math.min(175, index * 30) + 'ms');
        completed.append(member);
      }
      const go = button(task.label + L(' · Kaplamaya hazır', ' · Ready to cover'));
      go.addEventListener('click', () => selectTask(run, task.id, true));
      settled.append(completed, go);
      container.append(settled);
    }
    container.append(grid, renderRunHistory(run, tasks), renderEvidence(state, run));
    motion = '';
    changedSteps = [];
  }

  function init(opts) {
    container = opts.container;
    getState = opts.getState;
    commit = opts.onEdit || opts.onChange;
  }

  function openTask(requestedRun, requestedTask) {
    const state = getState?.();
    if (!state) return false;
    if (state !== projectState) render();
    const run = root.HBench.getRun(state, requestedRun);
    if (!run || !currentTask(run, requestedTask)) return false;
    if (runId !== run.id) {
      taskId = '';
      motion = 'serial';
    }
    runId = run.id;
    selectTask(run, requestedTask, true);
    return true;
  }

  if (root.HI18n?.onUiLangChange) root.HI18n.onUiLangChange(() => {
    if (container && container.childElementCount) render();
  });
  root.HBenchUi = { init, render, openTask, toEvidenceCsv, toEvidenceHtml };
})(window);
