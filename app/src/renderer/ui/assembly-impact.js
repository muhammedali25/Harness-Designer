/* Compare production measurements against an explicit segment draft. */
(function () {
  'use strict';

  const NS = 'http://www.w3.org/2000/svg';
  const mounts = new WeakMap();
  const TEXT = {
    tr: {
      title: 'Fiziksel Etki',
      segment: 'Demet parçası',
      choose: 'Parça seçin',
      noSegments: 'Bu projede kayıtlı demet parçası yok.',
      noVisible: 'Gösterilen güzergâhlarda kayıtlı demet parçası yok. Dal kapsamını veya Blok Şema’daki demet parçalarını kontrol edin.',
      prepare: 'Segmentleri oluştur',
      prepareHelp: 'Yalnızca çizimde görünen aşağıdaki güzergâhlar hazırlanır. Kayıtlı ölçüler korunur.',
      prepareScope: 'Oluşturulacak demet parçaları',
      prepared: 'Demet parçaları oluşturuldu. Ölçülen boyları girebilirsiniz.',
      prepareFailed: 'Demet parçaları oluşturulamadı.',
      length: 'Yeni boy (mm)',
      clearLength: 'Pozitif bir ölçü girin. Ölçü artık geçerli değilse Ölçüyü kaldır’ı seçin.',
      remove: 'Ölçüyü kaldır',
      unmeasured: 'Ölçülmedi',
      preview: 'Etkiyi önizle',
      apply: 'Boyu uygula',
      cancel: 'Vazgeç',
      current: 'Kayıtlı boy',
      draft: 'Taslak boy',
      difference: 'Fark',
      noChange: 'Taslak boy, kayıtlı boyla aynı.',
      previewReady: 'Önizleme hazır. Boyu uygulamadan önce etkileri inceleyin.',
      applied: 'Parça boyu güncellendi.',
      pathLegend: 'Aynı güzergâh, yeni ölçü. Kesik çizgi etkilenen parçayı vurgular.',
      wires: 'Teller ve kesim boyu',
      covers: 'Kaplamalar ve malzeme listesi',
      bodies: 'Kablo gövdeleri',
      continuity: 'Süreklilik testinin bağlantı uçları korunur.',
      noneChanged: 'Bu parçadan geçen kayıtlı tel yok.',
      wire: 'Tel',
      route: 'Güzergâh',
      physicalRoute: 'Fiziksel güzergâh',
      wireLength: 'Kayıtlı tel boyu',
      cut: 'Kesim',
      wireCut: 'Kesim / hazırlık',
      wirePrep: 'Kablo damarı hazırlığı',
      cutBasis: 'Kesim boyunun bileşenleri',
      endA: 'A ucu payı',
      endB: 'B ucu payı',
      service: 'Servis payı',
      strip: 'Soyma A / B',
      coverMarks: 'Çizimde vurgula',
      cover: 'Kaplama',
      group: 'Ortak kaplama',
      coveringLength: 'Kaplama boyu',
      bom: 'Malzeme listesi boyu',
      bomChanges: 'Malzeme listesi değişiklikleri',
      material: 'Malzeme',
      bomLocked: 'Kilitli',
      bomAggregated: 'Ortak malzeme satırı',
      cable: 'Kablo',
      purchase: 'Satın alma',
      derived: 'Parçalardan hesaplanan boy',
      manual: 'Elle girilmiş boy',
      unresolved: 'Güzergâh boyu eksik',
      'fixed-cut': 'Sabit kesim boyu',
      'invalid-proposal': 'Uygulanacak boy değişikliği bulunamadı.',
      'segment-not-found': 'Demet parçası bulunamadı.',
      'invalid-segment': 'Parçanın güzergâh uçlarını kontrol edin.',
      'duplicate-segment': 'Aynı güzergâh için birden fazla demet parçası kayıtlı.',
      'invalid-length': 'Sıfırdan büyük, geçerli bir milimetre değeri girin.',
      'calculation-failed': 'Etki hesaplanamadı. Demet parçalarını ve tel güzergâhlarını kontrol edin.',
      'stale-preview': 'Proje önizlemeden sonra değişti. Etkiyi yeniden önizleyin.',
      'apply-failed': 'Parça boyu uygulanamadı.',
      'invalid-endpoint': 'Teldeki uç veya pin başvurusu çözülemedi.',
      'invalid-cable-body': 'Kablo gövdesi veya damar başvurusu çözülemedi.',
      'unresolved-route': 'Güzergâh boyu hesaplanamadı.',
      'unresolved-cut': 'Kesim için gerekli boy veya uç payı eksik.',
      'manual-wire-preserved': 'Elle girilen tel boyu korunur.',
      'cable-body-cut-undeclared': 'Kablo gövdesinin sabit kesim boyu girilmemiş.',
      'cable-body-shorter-than-route': 'Sabit kablo gövdesi boyu ölçülen güzergâhı karşılamıyor.',
      'cover-length-unresolved': 'Kaplamanın fiziksel boyu hesaplanamadı.',
      'bom-row-preserved': 'Kilitli malzeme satırı korunur.',
      'segment-unused': 'Kayıtlı bir tel bu parçayı kullanmıyor.',
      warning: 'Hesaplama için eksik veya sabit değer var.'
    },
    en: {
      title: 'Physical Impact',
      segment: 'Harness segment',
      choose: 'Select a segment',
      noSegments: 'This project has no recorded harness segments.',
      noVisible: 'The displayed routes have no recorded harness segments. Check the drawing scope or the segments in the block diagram.',
      prepare: 'Create segments',
      prepareHelp: 'Only the routes listed below and visible in the drawing will be prepared. Recorded measurements are retained.',
      prepareScope: 'Harness segments to create',
      prepared: 'Harness segments created. You can now enter the measured lengths.',
      prepareFailed: 'Harness segments could not be created.',
      length: 'New length (mm)',
      clearLength: 'Enter a positive measurement. Select Remove measurement when the recorded length no longer applies.',
      remove: 'Remove measurement',
      unmeasured: 'Unmeasured',
      preview: 'Preview impact',
      apply: 'Apply length',
      cancel: 'Cancel',
      current: 'Recorded length',
      draft: 'Draft length',
      difference: 'Difference',
      noChange: 'The draft length matches the recorded length.',
      previewReady: 'Preview ready. Review the impact before applying the length.',
      applied: 'Segment length updated.',
      pathLegend: 'Same route, new measurement. The dashed line marks the affected segment.',
      wires: 'Wires and cut lengths',
      covers: 'Coverings and bill of materials',
      bodies: 'Cable bodies',
      continuity: 'Continuity tests retain their connection endpoints.',
      noneChanged: 'No recorded wires run through this segment.',
      wire: 'Wire',
      route: 'Route',
      physicalRoute: 'Physical route',
      wireLength: 'Recorded wire length',
      cut: 'Cut',
      wireCut: 'Cut / preparation',
      wirePrep: 'Cable core preparation',
      cutBasis: 'Cut length breakdown',
      endA: 'End A allowance',
      endB: 'End B allowance',
      service: 'Service allowance',
      strip: 'Strip A / B',
      coverMarks: 'Highlight in drawing',
      cover: 'Covering',
      group: 'Shared covering',
      coveringLength: 'Covering length',
      bom: 'BOM length',
      bomChanges: 'Bill of materials changes',
      material: 'Material',
      bomLocked: 'Locked',
      bomAggregated: 'Shared material row',
      cable: 'Cable',
      purchase: 'Purchase',
      derived: 'Length derived from segments',
      manual: 'Manually entered length',
      unresolved: 'Route length incomplete',
      'fixed-cut': 'Fixed cut length',
      'invalid-proposal': 'There is no length change to apply.',
      'segment-not-found': 'The harness segment could not be found.',
      'invalid-segment': 'Check the routing endpoints of the harness segment.',
      'duplicate-segment': 'More than one harness segment is recorded for the same route.',
      'invalid-length': 'Enter a valid length greater than zero, in millimeters.',
      'calculation-failed': 'Impact could not be calculated. Check the harness segments and wire routes.',
      'stale-preview': 'The project changed after this preview. Preview the impact again.',
      'apply-failed': 'The segment length could not be applied.',
      'invalid-endpoint': 'A wire endpoint or pin reference could not be resolved.',
      'invalid-cable-body': 'A cable body or conductor reference could not be resolved.',
      'unresolved-route': 'Route length could not be calculated.',
      'unresolved-cut': 'The cut requires a missing length or end allowance.',
      'manual-wire-preserved': 'Manually entered wire length is retained.',
      'cable-body-cut-undeclared': 'The cable body has no declared fixed cut length.',
      'cable-body-shorter-than-route': 'The fixed cable-body length is shorter than the measured route.',
      'cover-length-unresolved': 'The physical covering length could not be calculated.',
      'bom-row-preserved': 'The locked BOM row is retained.',
      'segment-unused': 'No recorded wire uses this segment.',
      warning: 'A calculation has a missing or fixed value.'
    }
  };

  function element(tag, className, value) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (value !== undefined) node.textContent = value;
    return node;
  }

  function button(action, label, type = 'button') {
    const node = element('button', 'tbtn', label);
    node.type = type;
    node.dataset.assemblyImpact = action;
    return node;
  }

  function routePaths(diagram) {
    const index = new Map();
    const keysByPath = new WeakMap();
    diagram?.querySelectorAll('path[data-segment-key], path[data-fanout-keys]').forEach(path => {
      const keys = path.dataset.fanoutKeys ? JSON.parse(path.dataset.fanoutKeys) : [path.dataset.segmentKey];
      keysByPath.set(path, keys);
      keys.forEach(key => {
        if (!index.has(key)) index.set(key, []);
        index.get(key).push(path);
      });
    });
    return { index, keysByPath };
  }

  function lengthValue(value) {
    const trimmed = value.trim();
    if (!/^(?:\d+(?:[.,]\d*)?|[.,]\d+)$/.test(trimmed)) return null;
    const parsed = Number(trimmed.replace(',', '.'));
    return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
  }

  function mount(panel, { state, lang, projectKey, onApply, onPrepare }) {
    const previous = mounts.get(panel);
    const view = previous?.key === projectKey ? previous.view : { open: false, segmentId: '', applied: false };
    const restoredNotice = view.applied;
    const preparedKey = view.preparedKey;
    const precedingMeasurement = view.currentMeasurement;
    view.applied = false;
    view.preparedKey = '';
    previous?.dispose();
    const toolbar = panel.querySelector('.assembly-toolbar');
    const viewport = panel.querySelector('.assembly-viewport');
    if (!toolbar || !viewport) {
      mounts.delete(panel);
      return;
    }

    const t = TEXT[lang === 'en' ? 'en' : 'tr'];
    const localized = lang === 'en' ? 'en-US' : 'tr-TR';
    const collator = new Intl.Collator(localized, { numeric: true });
    const numbers = new Intl.NumberFormat(localized, { maximumFractionDigits: 5 });
    const signed = new Intl.NumberFormat(localized, { maximumFractionDigits: 5, signDisplay: 'exceptZero' });
    const mm = value => Number.isFinite(value) ? numbers.format(value) + ' mm' : '—';
    const delta = value => Number.isFinite(value) ? signed.format(value) + ' mm' : '—';
    const diagram = viewport.querySelector('.as-diagram-content');
    const { index, keysByPath } = routePaths(diagram);
    const label = ref => HSchema.findEntity(state, ref?.kind, ref?.refId)?.refDes || '—';
    const allSegments = Array.isArray(state.segments) ? state.segments : [];
    const registered = new Set(allSegments.filter(Boolean).map(segment => HSchema.segmentKey(segment)));
    const missingPaths = new Set([...index.keys()].filter(key => !registered.has(key)));
    const validEnd = ref => ref && HSchema.findEntity(state, ref.kind, ref.refId) &&
      (!['connector', 'component'].includes(ref.kind) || HSchema.findPin(state, ref.kind, ref.refId, ref.pinId));
    const eligible = typeof onPrepare === 'function' && missingPaths.size
      ? HSchema.segmentCandidates({
          ...state,
          wires: (state.wires || []).filter(wire => HSchema.wireRouteValid(state, wire) &&
            validEnd(wire.endA) && validEnd(wire.endB))
        }).filter(candidate => missingPaths.has(candidate.key))
      : [];
    const segments = allSegments.filter(Boolean).map(segment => ({
      segment,
      key: HSchema.segmentKey(segment),
      title: [segment.refDes, label(segment.fromRef) + ' ↔ ' + label(segment.toRef)].filter(Boolean).join(' · ')
    })).filter(row => row.segment.id != null && row.segment.id !== '' && index.has(row.key));
    segments.sort((a, b) => collator.compare(a.title, b.title));
    if (preparedKey && !view.segmentId) {
      const prepared = segments.find(row => row.key === preparedKey);
      if (prepared) view.segmentId = String(prepared.segment.id);
    }
    const abort = new AbortController();
    const events = { signal: abort.signal };

    const layer = document.createElementNS(NS, 'g');
    layer.setAttribute('class', 'as-impact-paths');
    layer.setAttribute('aria-hidden', 'true');
    diagram?.after(layer);

    const toggle = button('toggle', t.title);
    toggle.setAttribute('aria-controls', 'assembly-impact');
    toolbar.appendChild(toggle);
    const section = element('section', 'assembly-impact');
    section.id = 'assembly-impact';
    section.setAttribute('aria-labelledby', 'assembly-impact-title');
    const heading = element('h3', 'assembly-impact__title', t.title);
    heading.id = 'assembly-impact-title';
    const form = element('form', 'assembly-impact__form');
    const select = element('select');
    select.dataset.assemblyImpact = 'segment';
    const emptyOption = element('option', '', t.choose);
    emptyOption.value = '';
    select.append(emptyOption);
    for (const row of segments) {
      const option = element('option', '', row.title);
      option.value = row.segment.id;
      select.append(option);
    }
    const len = element('input');
    len.type = 'text';
    len.inputMode = 'decimal';
    len.autocomplete = 'off';
    len.dataset.assemblyImpact = 'length';
    const recorded = element('output', 'assembly-impact__recorded');
    const preview = button('preview', t.preview, 'submit');
    const remove = button('remove', t.remove);
    const apply = button('apply', t.apply);
    const cancel = button('cancel', t.cancel);
    const controls = element('div', 'assembly-impact__actions');
    controls.append(preview, remove, apply);
    const selectLabel = element('label', 'assembly-impact__field');
    selectLabel.append(element('span', '', t.segment), select);
    const lengthLabel = element('label', 'assembly-impact__field');
    lengthLabel.append(element('span', '', t.length), len);
    const recordedLabel = element('div', 'assembly-impact__field');
    recordedLabel.append(element('span', '', t.current), recorded);
    form.append(selectLabel, recordedLabel, lengthLabel, controls);
    const header = element('div', 'assembly-impact__header');
    header.append(heading, cancel);
    const help = element('p', 'assembly-impact__help',
      segments.length ? t.clearLength : (allSegments.length ? t.noVisible : t.noSegments));
    help.id = 'assembly-impact-help';
    len.setAttribute('aria-describedby', help.id);
    let prepare;
    if (eligible.length) {
      prepare = button('prepare', t.prepare);
      prepare.setAttribute('aria-describedby', 'assembly-impact-prepare-help');
    }
    const status = element('p', 'assembly-impact__status');
    status.setAttribute('role', 'status');
    const summary = element('div', 'assembly-impact__results');
    section.append(header, form, help);
    if (prepare) {
      const preparation = element('div', 'assembly-impact__actions');
      const preparationHelp = element('p', 'assembly-impact__help', t.prepareHelp);
      preparationHelp.id = 'assembly-impact-prepare-help';
      preparation.append(prepare, preparationHelp);
      const scope = element('details', 'assembly-impact__scope');
      scope.open = eligible.length <= 6;
      scope.append(element('summary', '', t.prepareScope + ' (' + eligible.length + ')'));
      const candidates = element('ul');
      for (const candidate of eligible) {
        candidates.append(element('li', '', label(candidate.fromRef) + ' ↔ ' + label(candidate.toRef)));
      }
      scope.append(candidates);
      section.append(scope, preparation);
    }
    section.append(status, summary);
    const layoutSettings = panel.querySelector('.assembly-layout-settings');
    (layoutSettings || toolbar).after(section);

    let row;
    let calculation;

    function setStatus(message = '', warning = false) {
      status.textContent = message;
      status.dataset.warning = String(warning);
      status.hidden = !message;
    }

    function focusCover(ref) {
      for (const cover of diagram?.querySelectorAll('[data-cover-groups]') || []) {
        const present = String(cover.dataset.coverGroups || '').split(', ').includes(ref);
        cover.classList.toggle('as-impact-cover-active', !!ref && present);
      }
    }

    function highlight(draft) {
      layer.replaceChildren();
      if (!view.open || !row) return;
      for (const [position, source] of (index.get(row.key) || []).entries()) {
        const path = document.createElementNS(NS, 'path');
        path.setAttribute('class', 'as-impact-path as-impact-path--' + (draft ? 'draft' : 'recorded'));
        if (!draft && !(Number(row.segment.lengthMm) > 0)) path.classList.add('as-impact-path--unmeasured');
        path.setAttribute('d', source.getAttribute('d'));
        layer.append(path);
        if (!draft || position || !source.getPointAtLength) continue;
        const change = calculation?.segments.find(item => item.segmentId === row.segment.id);
        if (!change || !Number.isFinite(change.afterMm)) continue;
        const anchor = source.getPointAtLength(source.getTotalLength() / 2);
        if (!Number.isFinite(anchor.x) || !Number.isFinite(anchor.y)) continue;
        const flag = document.createElementNS(NS, 'text');
        flag.setAttribute('class', 'as-impact-dimension');
        flag.setAttribute('x', anchor.x);
        flag.setAttribute('y', anchor.y - 13);
        flag.setAttribute('text-anchor', 'middle');
        flag.textContent = compare(change.beforeMm, change.afterMm);
        layer.append(flag);
      }
    }

    function resetDraft() {
      calculation = null;
      summary.replaceChildren();
      apply.disabled = true;
      focusCover('');
      len.removeAttribute('aria-invalid');
      setStatus();
      highlight(false);
    }

    function selectSegment(id) {
      row = segments.find(item => String(item.segment.id) === id);
      view.segmentId = row ? id : '';
      select.value = view.segmentId;
      const value = Number(row?.segment.lengthMm);
      recorded.textContent = row && !(value > 0) ? t.unmeasured : mm(value > 0 ? value : null);
      view.currentMeasurement = row ? { id, mm: value > 0 ? value : null } : null;
      len.value = value > 0 ? String(value) : '';
      len.disabled = !row;
      preview.disabled = !row;
      remove.disabled = !(value > 0);
      resetDraft();
    }

    function setOpen(open, focus) {
      view.open = open;
      section.hidden = !open;
      toggle.setAttribute('aria-expanded', String(open));
      toggle.classList.toggle('on', open);
      selectSegment(view.segmentId);
      if (open && focus) (segments.length ? select : prepare || cancel).focus();
      if (!open && focus) toggle.focus();
    }

    function compare(before, after) {
      return mm(before) + ' → ' + mm(after);
    }

    function table(headingText, headers, rows) {
      const detail = element('details', 'assembly-impact__table');
      detail.open = rows.length <= 8;
      detail.append(element('summary', '', headingText + ' (' + rows.length + ')'));
      const wrap = element('div', 'assembly-impact__scroll');
      const grid = element('table', 'data-table');
      grid.setAttribute('aria-label', headingText);
      const top = element('tr');
      for (const name of headers) {
        const column = element('th', '', name);
        column.scope = 'col';
        top.append(column);
      }
      const head = element('thead');
      head.append(top);
      const body = element('tbody');
      for (const values of rows) {
        const line = element('tr');
        const item = element('th');
        item.scope = 'row';
        item.append(element('span', '', values[0]));
        if (values[1]) item.append(element('small', '', values[1]));
        line.append(item);
        for (const text of values.slice(2)) line.append(element('td', '', text));
        body.append(line);
      }
      grid.append(head, body);
      wrap.append(grid);
      detail.append(wrap);
      return detail;
    }

    function explain(problem) {
      return [problem.label, t[problem.code] || t.warning].filter(Boolean).join(' · ');
    }

    function showCutBreakdown(wires) {
      const supported = wires.filter(wire => wire.cutJob && wire.breakdown);
      if (!supported.length) return;
      const detail = element('details', 'assembly-impact__table assembly-impact__cut');
      detail.append(element('summary', '', t.cutBasis));
      const select = element('select');
      select.setAttribute('aria-label', t.wire);
      for (const wire of supported) {
        const option = element('option', '', wire.label);
        option.value = wire.wireId;
        select.append(option);
      }
      const display = element('div', 'assembly-impact__cut-detail');
      const draw = () => {
        const wire = supported.find(entry => String(entry.wireId) === select.value);
        if (!wire) return;
        const model = wire.breakdown;
        const sequence = [[t.endA, model.endA], [wire.mode === 'manual' ? t.wireLength : t.physicalRoute, model.route], [t.endB, model.endB],
          ...(model.service ? [[t.service, model.service]] : [])];
        const scale = element('div', 'assembly-impact__cut-scale');
        scale.setAttribute('aria-hidden', 'true');
        const terms = element('ul');
        sequence.forEach(([caption, length], i) => {
          if (length > 0) {
            const block = element('span');
            block.style.flexGrow = String(length);
            block.style.setProperty('--cut-step', String(i));
            block.title = caption + ' · ' + mm(length);
            scale.append(block);
          }
          terms.append(element('li', '', caption + ' · ' + mm(length)));
        });
        const total = element('strong', '', t.cut + ' · ' + mm(model.total));
        display.replaceChildren(scale, terms, total);
      };
      select.addEventListener('change', draw, events);
      detail.append(select, display);
      summary.append(detail);
      draw();
    }

    function results(result) {
      const change = result.segments.find(item => item.segmentId === row.segment.id);
      if (change) {
        const numbers = element('dl', 'assembly-impact__measurements');
        for (const [caption, value] of [
          [t.current, change.beforeMm == null ? t.unmeasured : mm(change.beforeMm)],
          [t.draft, change.afterMm == null ? t.unmeasured : mm(change.afterMm)], [t.difference, delta(change.deltaMm)]
        ]) {
          const measure = element('div');
          measure.append(element('dt', '', caption), element('dd', '', value));
          numbers.append(measure);
        }
        summary.append(numbers);
      }
      if (result.wires.length) {
        const manual = result.wires.some(wire => wire.mode === 'manual');
        const columns = [t.wire, t.physicalRoute, ...(manual ? [t.wireLength] : []), t.wireCut, t.difference];
        const wireTable = table(t.wires, columns, result.wires.map(wire => [
          wire.label, [t[wire.status], wire.cutJob ? '' : t.wirePrep, wire.endpoints?.join(' ↔ '),
            wire.stripMm && t.strip + ' ' + wire.stripMm.map(mm).join(' / ')].filter(Boolean).join(' · '),
          compare(wire.beforePhysicalMm, wire.afterPhysicalMm),
          ...(manual ? [compare(wire.beforeRouteMm, wire.afterRouteMm)] : []),
          compare(wire.beforeCutMm, wire.afterCutMm), delta(wire.deltaCutMm)
        ]));
        wireTable.classList.add('assembly-impact__stage', 'assembly-impact__stage--wires');
        summary.append(wireTable);
        showCutBreakdown(result.wires);
      } else if (result.changed) {
        summary.append(element('p', 'assembly-impact__help', t.noneChanged));
      }
      if (result.covers.length) {
        const coveringTable = table(t.covers, [t.cover, t.coveringLength, t.bom], result.covers.map(cover => [
          cover.refDes, [t[cover.kind] || cover.kind, cover.bomLocked ? t.bomLocked : ''].filter(Boolean).join(' · '),
          compare(cover.beforeMm, cover.afterMm), cover.bomAggregated && !cover.bomLocked
            ? t.bomAggregated : compare(cover.bomBeforeMm, cover.bomAfterMm)
        ]));
        const rows = coveringTable.querySelectorAll('tbody th');
        result.covers.forEach((cover, i) => {
          if (cover.kind !== 'group' || !rows[i]) return;
          const pick = button('cover-focus', t.coverMarks);
          pick.addEventListener('click', () => focusCover(cover.refDes), events);
          rows[i].append(pick);
        });
        summary.append(coveringTable);
      }
      if (result.bodies.length) {
        summary.append(table(t.bodies, [t.cable, t.route, t.cut, t.purchase], result.bodies.map(body => [
          body.label, body.fixedCut ? t['fixed-cut'] : '', compare(body.beforeRouteMm, body.afterRouteMm),
          compare(body.beforeCutMm, body.afterCutMm), compare(body.beforePurchaseMm, body.afterPurchaseMm)
        ])));
      }
      if (result.bom?.length) {
        const bomTable = table(t.bomChanges, [t.material, t.bom, t.difference], result.bom.map(item => [
          item.label, item.refDes, compare(item.beforeMm, item.afterMm), delta(item.deltaMm)
        ]));
        bomTable.classList.add('assembly-impact__stage', 'assembly-impact__stage--bom');
        summary.append(bomTable);
      }
      if (result.warnings.length) {
        const warnings = element('ul', 'assembly-impact__warnings');
        result.warnings.forEach(problem => warnings.append(element('li', '', explain(problem))));
        summary.append(warnings);
      }
      if (result.continuityUnchanged) summary.append(element('p', 'assembly-impact__help', t.continuity));
      if (result.changed) summary.append(element('p', 'assembly-impact__help', t.pathLegend));
    }

    toggle.addEventListener('click', () => setOpen(!view.open, true), events);
    cancel.addEventListener('click', () => setOpen(false, true), events);
    prepare?.addEventListener('click', () => {
      view.preparedKey = eligible[0].key;
      const outcome = onPrepare(eligible.map(candidate => candidate.key));
      const success = outcome === true || (typeof outcome === 'number' && outcome > 0) ||
        (outcome?.ok && outcome.changed);
      if (!success) {
        view.preparedKey = '';
        setStatus(t.prepareFailed, true);
        return;
      }
      if (section.isConnected) mount(panel, { state, lang, projectKey, onApply, onPrepare });
      queueMicrotask(() => {
        if (document.activeElement !== document.body && document.activeElement !== prepare) return;
        const length = panel.querySelector('[data-assembly-impact="length"]');
        const target = length?.disabled ? panel.querySelector('[data-assembly-impact="segment"]') : length;
        target?.focus({ preventScroll: true });
      });
    }, events);
    select.addEventListener('change', () => selectSegment(select.value), events);
    len.addEventListener('input', resetDraft, events);
    section.addEventListener('keydown', event => {
      if (event.key !== 'Escape' || event.defaultPrevented) return;
      event.preventDefault();
      event.stopPropagation();
      setOpen(false, true);
    }, events);
    viewport.addEventListener('click', event => {
      if (!view.open || viewport.classList.contains('assembly-layout-editing')) return;
      const keys = keysByPath.get(event.target);
      if (!keys) return;
      const matches = segments.filter(item => keys.includes(item.key));
      if (matches.length === 1) selectSegment(String(matches[0].segment.id));
    }, events);
    function showProposal(edits) {
      calculation = HAssemblyImpact.preview(state, { segmentId: row.segment.id, ...edits });
      if (!calculation.ok) {
        setStatus(calculation.errors.map(explain).join(' ') || t['calculation-failed'], true);
        return;
      }
      results(calculation);
      setStatus(calculation.changed ? t.previewReady : t.noChange);
      apply.disabled = !calculation.changed;
      highlight(calculation.changed);
    }
    remove.addEventListener('click', () => {
      if (!row || remove.disabled) return;
      resetDraft();
      showProposal({ removeMeasurement: true });
    }, events);
    form.addEventListener('submit', event => {
      event.preventDefault();
      if (!row) return;
      resetDraft();
      const lengthMm = lengthValue(len.value);
      if (lengthMm === null) {
        len.setAttribute('aria-invalid', 'true');
        len.focus();
        setStatus(t['invalid-length'], true);
        return;
      }
      showProposal({ lengthMm });
    }, events);
    apply.addEventListener('click', () => {
      if (!calculation?.ok || !calculation.changed) return;
      view.applied = true;
      const outcome = onApply(calculation);
      if (!outcome?.ok || !outcome.changed) {
        view.applied = false;
        resetDraft();
        setStatus(outcome?.errors?.map(explain).join(' ') || t['apply-failed'], true);
        return;
      }
      if (section.isConnected) {
        selectSegment(view.segmentId);
        setStatus(t.applied);
      }
      queueMicrotask(() => {
        const target = panel.querySelector('[data-assembly-impact="length"]');
        if (document.activeElement === document.body || document.activeElement === apply) {
          target?.focus({ preventScroll: true });
        }
      });
    }, events);

    select.disabled = !segments.length;
    form.hidden = !segments.length;
    setOpen(view.open, false);
    if (view.open && precedingMeasurement && view.currentMeasurement?.id === precedingMeasurement.id &&
        view.currentMeasurement.mm !== precedingMeasurement.mm) {
      recorded.classList.add('assembly-impact__measurement-change');
    }
    if (view.open && (restoredNotice || preparedKey)) setStatus(preparedKey ? t.prepared : t.applied);
    mounts.set(panel, {
      key: projectKey, view,
      dispose() {
        abort.abort();
        toggle.remove();
        section.remove();
        layer.remove();
      }
    });
  }

  window.HAssemblyImpactView = { mount };
})();
