/* A read-only walkthrough of one saved wire across the working views. */
(function (root) {
  'use strict';
  let dismiss = () => {};
  const element = (tag, text, className) => {
    const node = document.createElement(tag);
    if (text != null) node.textContent = text;
    if (className) node.className = className;
    return node;
  };
  function open(api, state, wireId) {
    dismiss();
    const wire = HSchema.findWire(state, wireId);
    const trace = wire && HConnectionTrace.inspect(state, wireId);
    if (!trace) return false;
    const en = root.HI18n?.getUiLang() === 'en';
    const terms = en
      ? { title: 'Wire walkthrough', diagram: 'Schematic', route: 'Assembly', face: 'Connector face',
        cut: 'Workbench', test: 'Test record', back: 'Previous', next: 'Next', play: 'Play', stop: 'Pause',
        close: 'Close', missing: 'No recorded value', unknown: 'No test record',
        measuring: 'Drawing cut target', noConnector: 'This wire has no connector end.',
        noBench: 'No workbench serial has this wire yet.', before: 'Series', inspection: 'Show step' }
      : { title: 'Çizimden tezgâha tel izi', diagram: 'Blok Şema', route: 'Montaj Çizimi', face: 'Konektör yüzü',
        cut: 'Tezgâh Modu', test: 'Test kaydı', back: 'Önceki', next: 'Sonraki', play: 'Oynat', stop: 'Duraklat',
        close: 'Kapat', missing: 'Kayıtlı değer yok', unknown: 'Test sonucu kaydedilmemiş',
        measuring: 'Çizimdeki kesim hedefi', noConnector: 'Bu telin konektör ucu yok.',
        noBench: 'Bu tel için bir tezgâh seri kaydı bulunamadı.', before: 'Seri', inspection: 'Adımı göster' };
    const number = new Intl.NumberFormat(en ? 'en' : 'tr', { maximumFractionDigits: 3 });
    const mm = value => Number.isFinite(value) ? number.format(value) + ' mm' : terms.missing;
    const series = (root.HBench?.runs(state) || []).flatMap(run => {
      const task = run.snapshot.tasks.find(step => step.kind === 'wire' && step.sourceId === wireId);
      return task ? [{ run, task }] : [];
    });
    const opener = document.activeElement;
    const dock = element('aside', null, 'journey-dock');
    dock.setAttribute('aria-label', terms.title);
    const heading = element('div', null, 'journey-title');
    heading.append(element('h2', terms.title), element('strong', trace.label));
    const steps = element('nav', null, 'journey-steps');
    const contents = element('div', null, 'journey-card');
    contents.setAttribute('aria-live', 'polite');
    const foot = element('div', null, 'journey-actions');
    const button = (name, fn) => {
      const control = element('button', name, 'tbtn');
      control.type = 'button';
      control.addEventListener('click', fn);
      return control;
    };

    let timer = null, index = 0, selectedSeries = Math.max(0, series.length - 1), selectedEnd = 0;
    const ends = [wire.endA, wire.endB].filter(end => end?.kind === 'connector');
    const headings = ['diagram', 'route', 'face', 'cut', 'test'];
    const previous = button(terms.back, () => { pause(); show(index - 1, true); });
    const next = button(terms.next, () => { pause(); show(index + 1, true); });
    const play = button(terms.play, () => {
      if (timer !== null) { pause(); return; }
      if (index === headings.length - 1) show(0, true);
      play.textContent = terms.stop;
      schedule();
    });
    const close = button(terms.close, () => dismiss());
    function pause() {
      if (timer !== null) root.clearTimeout(timer);
      timer = null;
      play.textContent = terms.play;
    }
    function schedule() {
      timer = root.setTimeout(() => {
        if (show(index + 1, true) && index < headings.length - 1) schedule();
        else pause();
      }, 2500);
    }
    function designStillOpen() {
      return api.getState() === state && HSchema.findWire(state, wireId) === wire;
    }
    const navigation = headings.map((key, i) => button(terms[key], () => { pause(); show(i, true); }));
    steps.setAttribute('aria-label', terms.title);
    steps.append(...navigation);

    function show(requested, navigate) {
      if (!designStillOpen()) { dismiss(); return false; }
      index = Math.max(0, Math.min(headings.length - 1, requested));
      navigation.forEach((btn, i) => btn.setAttribute('aria-current', i === index ? 'step' : 'false'));
      previous.disabled = index === 0;
      next.disabled = index === headings.length - 1;
      contents.replaceChildren();
      const item = series[selectedSeries];
      if (navigate) api.showStage(headings[index], wire, item);
      const write = text => contents.append(element('p', text));
      if (index === 0) write(trace.endA + ' ↔ ' + trace.endB + ' · ' + [trace.awg, trace.colorCode].filter(Boolean).join(' · '));
      if (index === 1) {
        write(mm(trace.routeMm));
        const list = element('ol', null, 'journey-route');
        trace.steps.forEach(step => list.append(element('li', step.from + ' → ' + step.to + ' · ' + mm(step.lengthMm))));
        contents.append(list);
      }
      if (index === 2) {
        const end = ends[selectedEnd];
        const connector = end && HSchema.findConnector(state, end.refId);
        if (!connector) write(terms.noConnector);
        else {
          const label = HSchema.endpointInfo(state, end).short;
          write(label);
          if (ends.length > 1) {
            const toggle = button(HSchema.endpointInfo(state, ends[selectedEnd ? 0 : 1]).short,
              () => { selectedEnd = selectedEnd ? 0 : 1; show(index, false); });
            contents.append(toggle);
          }
          const drawing = element('div', null, 'journey-face');
          drawing.innerHTML = HFace.buildSvg(connector, { state, view: connector.faceView || 'mating', title: false, lang: en ? 'en' : 'tr' });
          arrayPins(drawing).filter(pin => pin.getAttribute('data-pin') === String(end.pinId))
            .forEach(pin => root.HMotion?.focus(pin));
          contents.append(drawing);
        }
      }
      if (index >= 3) {
        if (series.length) {
          const label = element('label', terms.before + ' ');
          const selector = element('select');
          for (const [i, record] of series.entries()) {
            const option = element('option', record.run.serial + ' · ' + record.run.project.revision);
            option.value = String(i);
            selector.append(option);
          }
          selector.value = String(selectedSeries);
          selector.addEventListener('change', () => {
            pause(); selectedSeries = Number(selector.value);
            show(index, true);
            contents.querySelector('select')?.focus();
          });
          label.append(selector);
          contents.append(label);
        }
        if (index === 3) {
          write(terms.measuring + ' · ' + mm(item ? item.task.target.cutMm : trace.cutMm));
          if (!item) write(terms.noBench);
        } else {
        const done = item && root.HBench?.completion(item.run, item.task.id);
        const records = (item?.run.tests || []).filter(record =>
          record.taskId === item.task.id && record.completionId === done?.id);
          if (!records.length) write(terms.unknown);
          const states = en ? { pass: 'Pass', fail: 'Fail', inconclusive: 'Inconclusive' } :
            { pass: 'Geçti', fail: 'Kaldı', inconclusive: 'Belirsiz' };
          for (const record of records.slice(-5).reverse()) {
            const source = record.source === 'external' ? record.provider : en ? 'Operator' : 'Operatör';
            write([states[record.result], source,
              Number.isFinite(record.resistanceOhm) ? number.format(record.resistanceOhm) + ' Ω' : '',
              record.evidence].filter(Boolean).join(' · '));
          }
        }
      }
      root.HMotion?.reveal(contents);
      return true;
    }
    const arrayPins = drawing => [...drawing.querySelectorAll('.fc-cav[data-pin]')];
    const motionChanged = () => {
      if (root.HMotion?.reduced()) pause();
      play.hidden = !!root.HMotion?.reduced();
    };
    dismiss = () => {
      pause();
      root.HMotion?.preference.removeEventListener('change', motionChanged);
      dock.remove();
      if (opener?.isConnected) opener.focus({ preventScroll: true });
      dismiss = () => {};
    };
    dock.addEventListener('keydown', event => {
      if (event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); dismiss(); }
    });
    foot.append(previous, next, play, close);
    dock.append(heading, steps, contents, foot);
    document.body.append(dock);
    root.HMotion?.preference.addEventListener('change', motionChanged);
    motionChanged();
    show(0, true);
    navigation[0].focus();
    return true;
  }
  root.HWireJourney = { open, close: () => dismiss() };
})(window);
