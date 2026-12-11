/* Project evidence editor for offline DRC. Controls write only on submit. */
(function () {
  'use strict';

  let active = 'intent';
  let editorOpen = false;
  let editIndex = -1;
  let intentKey = '';
  let editState;
  let focusedInputs = [];

  const field = (key, tr, en, type, extra) => ({ key, tr, en, type, ...extra });
  const text = (key, tr, en) => field(key, tr, en, 'text');
  const number = (key, tr, en) => field(key, tr, en, 'number');
  const json = (key, tr, en, example, array = true) => field(key, tr, en, 'json', { example, array });
  const option = (key, tr, en, values) => field(key, tr, en, 'choice', { values });
  const source = text('source', 'Kaynak doküman ve bölüm', 'Source document and section');
  const revision = text('revision', 'Kaynak revizyonu', 'Source revision');
  const label = text('label', 'Tanım', 'Name');
  const confirmed = field('confirmed', 'Kaynağı ve varyantı kontrol ettim', 'I checked the source and variant', 'checkbox');
  const wireIds = (key, tr, en) => field(key, tr, en, 'wires');
  const variants = (key, tr, en) => field(key, tr, en, 'variant');
  const target = { kind: 'connector', refId: 'connector-id', pinId: 'pin-id' };

  const datasets = {
    intent: ['Tasarım niyeti', 'Design intent'],
    expectedNetlist: ['Beklenen Netlist', 'Expected Netlist'],
    matingPairs: ['Konektör eşleşmeleri', 'Connector mating'],
    contactQualifications: ['Kontak ve Crimp', 'Contact and crimp'],
    voltageDrops: ['Gerilim düşümü', 'Voltage drop'],
    protection: ['Devre koruması', 'Circuit protection'],
    voltageLimits: ['Gerilim dayanımı', 'Voltage ratings'],
    testGroups: ['Süreklilik ve izolasyon', 'Continuity and isolation'],
    splices: ['Splice üretilebilirliği', 'Splice workmanship'],
    routes: ['Fiziksel güzergâh', 'Physical routing'],
    segmentConditions: ['Segment montaj koşulu', 'Segment installation condition'],
    pairs: ['Diferansiyel çift', 'Differential pair']
  };

  const recordFields = {
    matingPairs: [
      field('aId', 'Konektör A', 'Connector A', 'connectors'), field('bId', 'Konektör B', 'Connector B', 'connectors'),
      variants('a', 'A varyantı', 'Variant A'), variants('b', 'B varyantı', 'Variant B'),
      json('contacts', 'Belgelendirilmiş pin eşleri', 'Documented pin pairs', [{ aPinId: 'pin-a', bPinId: 'pin-b' }]),
      field('samePlating', 'Aynı kontak kaplaması zorunlu', 'Matching contact plating required', 'checkbox'), confirmed
    ],
    contactQualifications: [
      field('endpoint', 'Kontak konumu', 'Contact location', 'endpoint'), text('contactPN', 'Kontak P/N', 'Contact P/N'),
      json('combinations', 'İzinli tel kombinasyonları', 'Permitted wire combinations', [[{ awg: '20' }], [{ minMm2: 0.25, maxMm2: 0.5 }]]),
      number('minOdMm', 'En küçük izolasyon çapı (mm)', 'Minimum insulation OD (mm)'),
      number('maxOdMm', 'En büyük izolasyon çapı (mm)', 'Maximum insulation OD (mm)'),
      json('constructions', 'İzinli iletken yapıları', 'Permitted conductor constructions', ['stranded']),
      field('sealRequired', 'Seal gereksinimi', 'Seal requirement', 'tri'),
      json('sealPNs', 'İzinli seal P/N değerleri', 'Approved seal P/Ns', ['PART-NUMBER']),
      text('tool', 'Crimp tool P/N', 'Crimp tool P/N'), text('positioner', 'Positioner P/N', 'Positioner P/N'),
      json('actual', 'Uygulanan takım ve tel verileri', 'Installed tool and wire data',
        { wires: [{ wireId: 'wire-id', areaMm2: 0.5, insulationOdMm: 1.4, construction: 'stranded' }],
          sealPN: '', sealInstalled: true, tool: '', positioner: '', setting: '', pullTestReference: '' }, false), confirmed
    ],
    voltageDrops: [
      wireIds('forwardWireIds', 'Gidiş telleri', 'Supply wires'), wireIds('returnWireIds', 'Dönüş telleri', 'Return wires'),
      number('currentA', 'Akım (A)', 'Current (A)'), number('tempC', 'İletken sıcaklığı (°C)', 'Conductor temperature (°C)'),
      number('maxDropV', 'İzinli en büyük düşüm (V)', 'Maximum permitted drop (V)'),
      number('extraResistanceMilliOhm', 'Bağlantı ve ek dirençleri (mΩ)', 'Joint and contact resistance (mΩ)'),
      json('resistanceOhmPerKm20', 'Tel direnci, 20 °C (Ω/km)', 'Wire resistance at 20 °C (Ω/km)', { 'wire-id': 0 }, false),
      field('materialModel', 'Belgelenen sıcaklık modeli', 'Documented temperature model', 'dimensions',
        { fields: [['material', 'İletken malzemesi', 'Conductor material', 'text'],
          ['coefficientPerC', 'Direnç sıcaklık katsayısı (1/°C)', 'Resistance temperature coefficient (1/°C)'],
          ['minTemperatureC', 'En düşük geçerli sıcaklık (°C)', 'Minimum valid temperature (°C)'],
          ['maxTemperatureC', 'En yüksek geçerli sıcaklık (°C)', 'Maximum valid temperature (°C)']] }),
      json('wireMaterialModels', 'Tele özel sıcaklık modeli', 'Wire-specific temperature model',
        { 'wire-id': { material: '', coefficientPerC: null, minTemperatureC: null, maxTemperatureC: null } }, false)
    ],
    protection: [
      wireIds('wireIds', 'Korumaya bağlı teller', 'Protected wires'),
      number('ambientC', 'Ortam sıcaklığı (°C)', 'Ambient temperature (°C)'),
      number('continuousA', 'Sürekli akım (A)', 'Continuous current (A)'),
      number('deviceLimitA', 'Koruma elemanı sürekli sınırı (A)', 'Protection device continuous limit (A)'),
      number('deviceMaxHoldingA', 'Belgelenen en büyük açmama akımı (A)', 'Documented maximum holding current (A)'),
      number('deviceInterruptRatingA', 'Koruma elemanı kesme kapasitesi (A)', 'Device interrupt rating (A)'),
      json('parts', 'Korunan elemanlar ve akım sınırları', 'Protected parts and current limits', [{ target, limitA: 0 }]),
      json('faults', 'Hata akımı ve açma zamanları', 'Fault current and clearing times',
        [{ currentA: 0, deviceClearingS: 0, withstand: [{ target, seconds: 0 }] }])
    ],
    voltageLimits: [
      wireIds('wireIds', 'Devre telleri', 'Circuit wires'),
      option('mode', 'Gerilim türü', 'Voltage mode', [['dc','DC'], ['ac-rms','AC RMS'], ['ac-peak','AC Peak']]),
      number('workingV', 'Çalışma gerilimi (V)', 'Working voltage (V)'),
      number('transientPeakV', 'Geçici tepe gerilimi (V)', 'Transient peak voltage (V)'),
      json('items', 'Eleman gerilim sınırları', 'Part voltage ratings', [{ target, workingRatedV: 0, transientRatedPeakV: 0 }])
    ],
    testGroups: [
      option('kind', 'Test türü', 'Test type', [['continuity','Süreklilik','Continuity'], ['isolation-resistance','İzolasyon direnci (IR)','Insulation resistance (IR)']]),
      json('groups', 'Test grupları ve test uçları', 'Test groups and endpoints', [[target]]),
      number('continuityLimitOhm', 'Süreklilik direnci üst sınırı (Ω)', 'Maximum continuity resistance (Ω)'),
      number('testVoltageV', 'Şartnamedeki IR gerilimi (V DC)', 'Specified IR voltage (V DC)'),
      number('minInsulationMohm', 'Şartnamedeki en küçük IR (MΩ)', 'Specified minimum IR (MΩ)'),
      number('dwellS', 'Şartnamedeki IR bekleme süresi (s)', 'Specified IR dwell time (s)'),
      number('circuitLimitV', 'Devre test gerilimi sınırı (V)', 'Circuit test voltage limit (V)'),
      number('fixtureLimitV', 'Fikstür test gerilimi sınırı (V)', 'Fixture test voltage limit (V)'),
      json('componentLimits', 'Bileşen test gerilimi sınırları', 'Component test voltage limits', [{ componentId: 'component-id', limitV: 0 }])
    ],
    splices: [
      field('nodeId', 'Splice noktası', 'Splice point', 'splices'),
      text('partNumber', 'Splice P/N', 'Splice P/N'),
      wireIds('sideAWireIds', 'A tarafındaki teller', 'Side A wires'),
      json('combinations', 'Belgelenen A/B tel kombinasyonları', 'Documented A/B wire combinations', [{ sideAAwg: ['20'], sideBAwg: ['22', '22'] }]),
      field('sealingRequired', 'Sızdırmazlık gerekli', 'Sealing required', 'tri'),
      field('sealingPresent', 'Sızdırmazlık uygulandı', 'Sealing installed', 'tri'),
      field('sleeveRequired', 'Kılıf gerekli', 'Sleeve required', 'tri')
    ],
    routes: [
      field('segmentId', 'Ölçülen demet segmenti', 'Measured harness segment', 'segments'),
      field('measured','Fiziksel ölçüler (mm)','Physical measurements (mm)','dimensions',
        { fields: [['bendRadiusMm','Bükülme yarıçapı','Bend radius'], ['exitAllowanceMm','Çıkış payı','Exit allowance'],
          ['sleeveOuterDiameterMm','Kılıf dış çapı','Sleeve outside diameter'], ['supportSpacingMm','Destek aralığı','Support spacing'],
          ['separationMm','Kablo ayrımı','Cable separation']] }),
      field('limits','Şartname sınırları (mm)','Specified limits (mm)','dimensions',
        { fields: [['minBendRadiusMm','Min. bükülme yarıçapı','Min. bend radius'], ['minExitAllowanceMm','Min. çıkış payı','Min. exit allowance'],
          ['maxSleeveOuterDiameterMm','Maks. dış çap','Max. outside diameter'], ['maxSupportSpacingMm','Maks. destek aralığı','Max. support spacing'],
          ['minSeparationMm','Min. kablo ayrımı','Min. cable separation']] }),
      field('lengthToleranceMm', 'Segment boy toleransı (mm)', 'Segment length tolerance (mm)', 'dimensions',
        { fields: [['minus','Eksi pay','Minus allowance'], ['plus','Artı pay','Plus allowance']] }),
      json('fill','Doluluk girdileri','Fill inputs',
        { sleeveInsideDiameterMm: null, wireOuterDiameterMm: { 'wire-id': null }, maxFillPercent: null }, false)
    ],
    segmentConditions: [
      field('segmentId', 'Güzergâh segmenti', 'Route segment', 'segments'),
      option('installation', 'Belgelenen koşul', 'Documented condition',
        [['freeAir','Free air'], ['bundled','Demet veya kapalı kanal','Bundle or enclosed raceway']]),
      json('ampacityByWireId','Bu segmentte belgelenen tel sınırları (A)','Documented wire limits for this segment (A)',
        { 'wire-id': null }, false)
    ],
    pairs: [
      field('plusWireId', '+ teli', '+ wire', 'wire'), field('minusWireId', '− teli', '− wire', 'wire'),
      number('maxSkewMm', 'En büyük boy farkı (mm)', 'Maximum length mismatch (mm)'),
      number('plusMeasuredLengthMm', '+ ölçülen boy (mm)', '+ measured length (mm)'),
      number('minusMeasuredLengthMm', '− ölçülen boy (mm)', '− measured length (mm)')
    ]
  };

  const variantFields = [
    ['partNumber','P/N','P/N'], ['series','Seri','Series'], ['shellSize','Gövde boyutu','Shell size'],
    ['locking','Kilit mekanizması','Locking mechanism'], ['keying','Keying kodu','Keying code'],
    ['insert','Insert düzeni','Insert arrangement'], ['interface','Eşleşme arayüzü','Mating interface'],
    ['plating','Kontak kaplaması','Contact plating']
  ];

  function h(tag, textContent, className) {
    const el = document.createElement(tag);
    if (textContent != null) el.textContent = textContent;
    if (className) el.className = className;
    return el;
  }

  function button(label, type = 'button') {
    const el = h('button', label, 'tbtn');
    el.type = type;
    return el;
  }

  function select(rows, value, t) {
    const el = h('select');
    const empty = h('option', t('Seçin', 'Select'));
    empty.value = '';
    el.append(empty);
    const lookup = new Map();
    const keyOf = (item) => item && typeof item === 'object' && item.kind && item.refId != null
      ? HDrcConfig.endpointKey(item) : JSON.stringify(item);
    for (const row of rows) {
      const id = keyOf(row.value);
      if (lookup.has(id)) continue;
      lookup.set(id, row.value);
      const item = h('option', row.label);
      item.value = id;
      el.append(item);
    }
    const stored = value == null ? '' : keyOf(value);
    if (stored && !lookup.has(stored)) {
      const unresolved = h('option', t('Başvuru çözülemedi','Unresolved reference') + ' · ' + stored);
      unresolved.value = stored;
      lookup.set(stored, value);
      el.append(unresolved);
    }
    el.value = stored;
    return { el, read: () => lookup.get(el.value) };
  }

  function repeatingChoice(rows, values, t) {
    const list = h('div', null, 'drc-repeat');
    const activeRows = [];
    const add = button(t('Satır ekle', 'Add row'));
    const append = (value) => {
      const row = h('div', null, 'drc-repeat-row');
      const input = select(rows, value, t);
      const remove = button(t('Kaldır','Remove'));
      input.el.setAttribute('aria-label', t('Kayıt seçin','Select entry'));
      remove.addEventListener('click', () => { activeRows.splice(activeRows.indexOf(input), 1); row.remove(); });
      activeRows.push(input);
      row.append(input.el, remove);
      list.insertBefore(row, add);
    };
    add.addEventListener('click', () => append());
    list.append(add);
    if (Array.isArray(values)) for (const value of values) append(value);
    return { el: list, read: () => activeRows.map((row) => row.read()).filter((value) => value != null) };
  }

  function buildField(spec, value, choices, t) {
    const title = t(spec.tr, spec.en);
    const lab = h('div', null, 'drc-evidence-field');
    lab.dataset.evidenceField = spec.key;
    if (spec.type === 'variant' || spec.type === 'dimensions') {
      const group = h('fieldset', null, 'drc-evidence-field drc-evidence-variant');
      group.dataset.evidenceField = spec.key;
      group.append(h('legend', title));
      const nested = (spec.fields || variantFields).map(([key, tr, en, type]) =>
        buildField(field(key, tr, en, type || (spec.type === 'variant' ? 'text' : 'number')), value?.[key], choices, t));
      const grid = h('div', null, 'drc-evidence-grid');
      for (const item of nested) grid.append(item.el);
      group.append(grid);
      return { el: group, read: () => {
        const result = collect(nested);
        return Object.keys(result).length ? result : undefined;
      }, key: spec.key };
    }
    let control;
    if (spec.type === 'json') {
      const el = h('textarea');
      el.rows = 3;
      el.placeholder = JSON.stringify(spec.example, null, 2);
      el.value = value == null ? '' : JSON.stringify(value, null, 2);
      control = { el, read: () => {
        if (!el.value.trim()) return undefined;
        const parsed = HProjectFile.parseJson(el.value);
        if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed) !== spec.array) {
          throw new Error(title + ' · ' + (spec.array ? '[…]' : '{…}'));
        }
        return parsed;
      } };
    } else if (spec.type === 'wires' || spec.type === 'endpoints' || spec.type === 'testEndpoints') {
      control = repeatingChoice(choices[spec.type === 'wires' ? 'wire' : spec.type === 'testEndpoints' ? 'testEndpoint' : 'endpoint'], value, t);
    } else if (spec.type === 'choice' || spec.type === 'tri') {
      const values = spec.values || [[true,'Gerekli / Evet','Required / Yes'],[false,'Gerekli değil / Hayır','Not required / No']];
      control = select(values.map(([value, tr, en]) => ({ value, label: t(tr, en || tr) })), value, t);
    } else if (choices[spec.type]) {
      control = select(choices[spec.type], value, t);
    } else {
      const el = h('input');
      el.type = spec.type === 'checkbox' ? 'checkbox' : spec.type === 'number' ? 'number' : 'text';
      if (spec.type === 'number') el.step = 'any';
      if (spec.type === 'checkbox') el.checked = value === true;
      else el.value = value == null ? '' : String(value);
      control = { el, read: () => {
        if (spec.type === 'checkbox') return el.checked;
        const raw = el.value.trim();
        if (!raw) return undefined;
        return spec.type === 'number' ? Number(raw) : raw;
      } };
    }
    if (['DIV','FIELDSET'].includes(control.el.tagName)) {
      lab.append(h('span', title), control.el);
    } else {
      const caption = h('label');
      caption.append(h('span', title), control.el);
      lab.append(caption);
    }
    return { el: lab, read: control.read, key: spec.key };
  }

  function collect(inputs) {
    return Object.fromEntries(inputs.map((input) => [input.key, input.read()])
      .filter(([, value]) => value !== undefined && !(Array.isArray(value) && !value.length)));
  }

  function fieldGrid(specs, values, choices, t) {
    const el = h('div', null, 'drc-evidence-grid');
    const fields = specs.map((spec) => buildField(spec, values?.[spec.key], choices, t));
    for (const input of fields) el.append(input.el);
    return { el, read: () => collect(fields) };
  }

  function bindForm(parent, controls, commit, t, label) {
    const form = h('form', null, 'drc-evidence-form');
    const error = h('p', null, 'drc-evidence-error');
    error.setAttribute('role', 'status');
    form.append(controls, error, button(label || t('Kaydet', 'Save'), 'submit'));
    form.addEventListener('submit', (event) => {
      event.preventDefault();
      try { commit(event.submitter?.value); } catch (errorInfo) { error.textContent = errorInfo.message; }
    });
    parent.append(form);
    return { form, error };
  }

  function wires(state) {
    return (state.wires || []).map((wire) => ({ value: wire.id, label: HSchema.computeWireLabel(state, wire) + ' · ' + wire.id }));
  }

  function options(state, pts) {
    const list = (key) => (state[key] || []).map((entity) => ({ value: entity.id, label: entity.refDes || entity.name || entity.id }));
    const endpoints = pts.map((point) => ({ value: point.ref, label: point.label }));
    return {
      wire: wires(state), connectors: list('connectors'), segments: list('segments'),
      splices: (state.nodes || []).filter((node) => node.type === 'splice').map((node) => ({ value: node.id, label: node.refDes || node.id })),
      endpoint: endpoints,
      references: list('cables').map((row) => ({ value: { kind: 'cable', refId: row.value }, label: row.label }))
        .concat(list('connectors').map((row) => ({ value: { kind: 'connector', refId: row.value }, label: row.label })),
          wires(state).map((row) => ({ value: { kind: 'wire', refId: row.value }, label: row.label })), endpoints),
      testEndpoint: endpoints.filter((point) => point.value.kind === 'connector' || point.value.kind === 'terminal' ||
        (point.value.kind === 'node' && (state.nodes || []).find((node) => node.id === point.value.refId)?.type === 'ground'))
    };
  }

  function referenceList(choices, t) {
    const details = h('details', null, 'drc-reference-list');
    details.append(h('summary', t('JSON alanları için proje kimlikleri', 'Project IDs for JSON fields')));
    details.addEventListener('toggle', () => {
      if (!details.open || details.childElementCount > 1) return;
      const text = h('textarea');
      text.rows = 8;
      text.readOnly = true;
      text.setAttribute('aria-label', t('Kopyalanabilir proje kimlikleri','Copyable project IDs'));
      text.value = choices.references.map((row) => row.label + '   ' + JSON.stringify(row.value)).join('\n');
      details.append(text);
    });
    return details;
  }

  function editList(host, state, choices, refresh, t) {
    const rows = Array.isArray(HDrcConfig.requirements(state)[active]) ? HDrcConfig.requirements(state)[active] : [];
    const list = h('div', null, 'drc-evidence-actions');
    const picker = select(rows.map((row, index) => ({
      value: index,
      label: row?.label || row?.partNumber || row?.contactPN || row?.id || String(index + 1)
    })), editIndex >= 0 ? editIndex : undefined, t);
    picker.el.setAttribute('aria-label', t('Kayıt', 'Record'));
    picker.el.addEventListener('change', () => { editIndex = picker.read() ?? -1; refresh(); });
    const add = button(t('Yeni kayıt', 'New record'));
    add.addEventListener('click', () => { editIndex = rows.length; refresh(); });
    list.append(picker.el, add);
    host.append(list);
    if (editIndex < 0 || editIndex > rows.length) return;
    const current = rows[editIndex];
    const key = active;
    host.append(referenceList(choices, t));
    const form = fieldGrid([label, source, revision, ...recordFields[key]], current, choices, t);
    form.el.querySelectorAll('[data-evidence-field]').forEach(node => {
      const index = focusedInputs.indexOf(node.dataset.evidenceField);
      if (index === -1) return;
      node.classList.add('engineering-input-used');
      node.style.setProperty('--input-delay', (index * 45) + 'ms');
    });
    const { form: formEl } = bindForm(host, form.el, () => {
      const fields = form.read();
      const id = current?.id ?? (crypto.randomUUID ? crypto.randomUUID() : 'drc-' + Date.now().toString(36));
      const next = rows.slice();
      next[editIndex] = { ...current, id };
      for (const spec of [label, source, revision, ...recordFields[key]]) {
        if (fields[spec.key] === undefined) delete next[editIndex][spec.key];
        else next[editIndex][spec.key] = fields[spec.key];
      }
      HDrcConfig.setRequirement(state, key, next);
      refresh('drc-evidence');
    }, t);
    if (current) {
      const remove = button(t('Kaydı kaldır', 'Remove record'));
      remove.addEventListener('click', () => {
        HDrcConfig.setRequirement(state, key, rows.filter((_, i) => i !== editIndex));
        editIndex = -1;
        refresh('drc-evidence');
      });
      formEl.append(remove);
    }
  }

  function editNetlist(host, state, choices, refresh, t) {
    const plan = HDrcConfig.requirements(state).expectedNetlist || {};
    const controls = h('div', null, 'drc-netlist');
    const file = h('input');
    file.type = 'file';
    file.accept = '.json,application/json';
    file.setAttribute('aria-label', t('Netlist JSON dosyası', 'Netlist JSON file'));
    const importLabel = h('label', t('JSON içe aktar', 'Import JSON'));
    importLabel.append(file);
    controls.append(h('p', t('Uçları çizimden seçin. Tek uçlu bir net, ayrı kalması gereken bir test noktasını temsil eder. İçe aktarılan kayıtlar incelemeye açılır.',
      'Select endpoints from the drawing. A single-point net represents an endpoint that should stay isolated. Imported records start as drafts.'), 'panel-hint'), importLabel);
    const schema = h('details');
    schema.append(h('summary', t('JSON örneği','JSON example')),
      h('pre', JSON.stringify({ revision: '', source: '', complete: false, nets: [{ id: 'NET-A', points: [target, 'J2 · 1'] }] }, null, 2)));
    controls.append(schema);
    const data = fieldGrid([source, revision, field('complete','Tüm ilgili uçları kapsıyor','Covers every relevant endpoint','checkbox')], plan, choices, t);
    controls.append(data.el);
    const confirmed = plan.confirmed === true && plan.projectRevision === HDrcConfig.revision(state);
    controls.append(h('p', confirmed ? t('Bu çizim revizyonu için onaylı.', 'Confirmed for this drawing revision.') :
      t('İnceleme bekliyor. Çizim revizyonu ve kaynak belirtilince onaylanabilir.', 'Review required. Add the source and drawing revision to confirm.'), 'panel-hint'));
    const rows = h('div', null, 'drc-netlist-rows');
    const added = [];
    const add = (net) => {
      const el = h('fieldset');
      el.append(h('legend', t('Net', 'Net')));
      const name = buildField(text('id', 'Net adı', 'Net name'), net?.id, choices, t);
      const members = repeatingChoice(choices.netEndpoint, net?.points, t);
      const entry = { name, members };
      const remove = button(t('Neti kaldır', 'Remove net'));
      remove.addEventListener('click', () => { added.splice(added.indexOf(entry), 1); el.remove(); });
      el.append(name.el, members.el, remove);
      rows.append(el);
      added.push(entry);
    };
    for (const net of Array.isArray(plan.nets) ? plan.nets : []) add(net);
    const newNet = button(t('Net ekle', 'Add net'));
    newNet.addEventListener('click', () => add());
    controls.append(rows, newNet);
    const form = bindForm(host, controls, (action) => {
      const entry = { ...data.read(), projectRevision: HDrcConfig.revision(state), confirmed: false,
        nets: added.map(({ name, members }) => ({ id: name.read() || '', points: members.read() })) };
      if (action === 'confirm') {
        if (!HDrcConfig.canConfirmExpected(entry, state)) throw new Error(t('Kaynağı, revizyonları, benzersiz net adlarını ve uçları kontrol edin.',
          'Check the source, revisions, unique net names, and endpoint assignments.'));
        entry.confirmed = true;
      }
      HDrcConfig.setRequirement(state, 'expectedNetlist', entry);
      refresh('drc-netlist');
    }, t, t('Taslağı kaydet', 'Save draft'));
    const confirm = button(t('Bu revizyon için onayla', 'Confirm for this revision'), 'submit');
    confirm.value = 'confirm';
    form.form.append(confirm);
    file.addEventListener('change', async () => {
      const selected = file.files?.[0];
      if (!selected) return;
      try {
        if (selected.size > 4 * 1024 * 1024) throw new Error('4 MB');
        if (plan.nets?.length && !window.confirm(t('Kaydedilmiş Netlist taslağı bu dosyadaki taslakla değiştirilsin mi?',
          'Replace the saved netlist draft with the one in this file?'))) return;
        const next = HDrcConfig.parseExpected(await selected.text(), state);
        if (editState !== state) return;
        HDrcConfig.setRequirement(state, 'expectedNetlist', next);
        refresh('drc-netlist-import');
      } catch (error) {
        form.error.textContent = error.message;
      } finally {
        file.value = '';
      }
    });
  }

  function editIntent(host, state, pts, choices, refresh, t) {
    const base = [text('assemblyId','Montaj kimliği','Assembly ID'), field('draft','Henüz üretime hazır değil','Draft item','checkbox')];
    const shield = [
      option('shieldPolicy','Ekran sonlandırma kuralı','Shield termination requirement',
        [['one-end','Tek uç','One end'], ['both-ends','İki uç','Both ends'], ['floating','Açık bırak','Leave floating']]),
      field('shieldTerminations','Ekranın fiziksel uçları','Physical shield endpoints','testEndpoints')
    ];
    const entityFields = {
      connectors: [...base, field('sealingRequired','Sealing plug gereksinimi','Sealing plug requirement','tri'),
        field('strainReliefRequired','Strain relief gereksinimi','Strain relief requirement','tri'),
        field('integratedStrainRelief','Yerleşik strain relief var','Integrated strain relief installed','tri')],
      terminals: base, nodes: base, components: base,
      wires: [...base, option('currentDirection','Akım yönü','Current direction',
        [['a-to-b','A → B'], ['b-to-a','B → A']]), text('currentScenario','Akım senaryosu','Current scenario'),
        number('ampacityA','Belgelenen Ampacity sınırı (A)','Documented ampacity limit (A)'),
        text('ampacitySource','Ampacity kaynağı','Ampacity source'),
        option('ampacityInstallation','Belgelenen montaj koşulu','Documented installation condition',
          [['freeAir','Free air'], ['bundled','Demet / kapalı kanal','Bundle / raceway']]),
        text('parallelId','Belgelenen paralel bağlantı kimliği','Documented parallel connection ID'),
        field('openEndA','A ucu tasarım gereği açık','End A intentionally open','checkbox'),
        field('openEndB','B ucu tasarım gereği açık','End B intentionally open','checkbox'),
        field('shieldId','Bağlı ekran kimliği','Bonded shield ID','shieldId'), ...shield],
      cables: [...base, ...shield], wireGroups: [...base, ...shield]
    };
    const role = [
      option('netClass','Devre rolü','Circuit role',[['power','Besleme','Power'],['ground','Dönüş / toprak','Return / ground'],
        ['signal','Sinyal','Signal'],['shield','Ekran','Shield']]),
      number('nominalVoltageV','Nominal gerilim, işaretli (V)','Signed nominal voltage (V)'),
      text('referencePotential','Referans potansiyelinin adı','Reference potential name'),
      field('required','Bağlantı zorunlu','Connection required','tri'),
      field('noConnect','NC · Açık bırak','NC · Leave open','checkbox')
    ];
    const projectTargets = new Map();
    for (const [collection, fields] of Object.entries(entityFields)) {
      for (const entity of state[collection] || []) {
        const key = collection + ':' + entity.id;
        const prefix = collection === 'wires' ? HSchema.computeWireLabel(state, entity) : entity.refDes || entity.name || entity.id;
        projectTargets.set(key, { label: prefix + ' · ' + collection, fields, entity });
      }
    }
    for (const point of pts.filter((row) => row.ref.kind === 'connector' || row.ref.kind === 'terminal')) {
      projectTargets.set(HDrcConfig.endpointKey(point.ref), { label: point.label, fields: role, entity: point.value });
    }
    choices.shieldId = [['wires','wire'], ['cables','cable'], ['wireGroups','group']].flatMap(([key, kind]) =>
      (state[key] || []).map((entity) => ({ value: kind + ':' + entity.id, label: (entity.refDes || entity.name || entity.label || entity.id) + ' · ' + kind })));
    const picker = select([...projectTargets].map(([value, row]) => ({ value, label: row.label })), intentKey || undefined, t);
    picker.el.setAttribute('aria-label', t('Tasarım öğesi', 'Design item'));
    picker.el.addEventListener('change', () => { intentKey = picker.read() || ''; refresh(); });
    host.append(h('p', t('Pin rolü, montaj kimliği, Ampacity kaynağı veya ekran bağlantısı için çizimdeki öğeyi seçin.',
      'Choose a drawing item to declare its pin role, assembly ID, ampacity source, or shield termination.'), 'panel-hint'), picker.el);
    const selected = projectTargets.get(intentKey);
    if (!selected) return;
    const inputs = fieldGrid(selected.fields, selected.entity, choices, t);
    bindForm(host, inputs.el, () => {
      const data = inputs.read();
      for (const spec of selected.fields) {
        if (data[spec.key] === undefined) delete selected.entity[spec.key];
        else selected.entity[spec.key] = data[spec.key];
      }
      refresh('drc-intent');
    }, t);
  }

  function render(state, onEdit, rerender, lang) {
    const t = (tr, en) => lang === 'en' ? en : tr;
    if (editState !== state) {
      editState = state;
      editIndex = -1;
      intentKey = '';
    }
    const details = h('details', null, 'drc-evidence drc-group');
    details.open = editorOpen;
    details.addEventListener('toggle', () => { editorOpen = details.open; });
    details.append(h('summary', t('Denetim verilerini düzenle', 'Edit check evidence'), 'drc-group-head'));
    const body = h('div', null, 'drc-evidence-body');
    details.append(body);
    const refresh = (label) => label ? onEdit(label) : rerender();
    const picker = select(Object.entries(datasets).map(([value, [tr, en]]) => ({ value, label: t(tr, en) })), active, t);
    picker.el.setAttribute('aria-label', t('Denetim veri türü','Evidence type'));
    picker.el.remove(0);
    picker.el.addEventListener('change', () => { active = picker.read(); editIndex = -1; refresh(); });
    body.append(picker.el);
    let built = false;
    const build = () => {
      if (!details.open || built) return;
      built = true;
      const pts = HDrcConfig.endpoints(state);
      const choices = options(state, pts);
      choices.netEndpoint = pts.filter((point) => point.ref.kind !== 'node' || point.entity.type !== 'breakout')
        .map((point) => ({ value: point.ref, label: point.label }));
      if (active === 'intent') editIntent(body, state, pts, choices, refresh, t);
      else if (active === 'expectedNetlist') editNetlist(body, state, choices, refresh, t);
      else editList(body, state, choices, refresh, t);
    };
    details.addEventListener('toggle', build);
    build();
    return details;
  }

  function openRecord(state, key, id, fields = []) {
    if (!Object.hasOwn(datasets, key)) return false;
    editState = state;
    editorOpen = true;
    active = key;
    focusedInputs = Array.isArray(fields) ? fields : [];
    const records = HDrcConfig.requirements(state)[key];
    editIndex = id && Array.isArray(records) ? records.findIndex(row => row?.id === id) : -1;
    return true;
  }

  window.HDrcInputs = { render, openRecord };
})();
