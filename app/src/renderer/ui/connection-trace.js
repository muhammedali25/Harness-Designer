/* The trace uses exact paths from the assembly SVG, with controls outside the sheet. */
(function () {
  const NS = 'http://www.w3.org/2000/svg';
  let stopActivePlayback = null;
  const views = new WeakMap();
  const TEXT = {
    tr: {
      title: 'Bağlantı İzi', wire: 'Tel / damar', noWires: 'İzlenecek tel veya damar yok.',
      steps: 'Güzergâh adımları', previous: 'Önceki parça', next: 'Sonraki parça',
      play: 'İzi oynat', replay: 'Yeniden oynat', stop: 'Durdur', show: 'Tüm yolu göster',
      progress: 'İzleme ilerlemesi', unavailable: 'Güzergâhın tamamı çizimde bulunamadı.',
      playing: 'Uç A’dan Uç B’ye', complete: 'Uç B’ye ulaşıldı', allShown: 'Güzergâhın tamamı vurgulandı',
      endpointA: 'Uç A', endpointB: 'Uç B',
      route: 'Güzergâh boyu', cut: 'Kesim boyu',
      manual: 'Elle girilen boy', segment: 'Demet parçalarının toplamı', fixed: 'Kabloda tanımlı kesim boyu',
      noRouteLength: 'Ayrı güzergâh boyu uygulanmaz',
      allowanceA: 'Uç A payı', allowanceB: 'Uç B payı', service: 'Servis payı',
      noService: 'Servis payı tanımlanmamış',
      length: 'Kayıtlı parça boyu', absent: 'Bu demet parçası için boy kaydı yok.',
      missing: 'Demet parçasına boy girilmemiş.', duplicate: 'Bu demet parçası için birden fazla kayıt var.',
      unresolved: 'Bu adımın montaj çiziminde gösterilecek bir yolu yok.',
      sameEntity: 'Her iki uç aynı öğede. İzlenecek demet parçası yok.',
      active: 'Seçili parça', fullPath: 'Telin diğer parçaları',
      'invalid-endpoint': 'Tel ucundaki öğe veya pin bulunamadı. Blok Şema’da bağlantıyı kontrol edin.',
      'invalid-route': 'Güzergâhta çözülemeyen bir ara nokta var. Blok Şema’da telin güzergâhını kontrol edin.',
      'manual-length-missing': 'Tel için güzergâh boyu girilmemiş.',
      'segment-length-missing': 'Güzergâh boyu için tüm demet parçalarının boyu gerekli.',
      'end-allowance-missing': 'Kesim boyu için eksik uç paylarını tamamlayın.'
    },
    en: {
      title: 'Connection Trace', wire: 'Wire / conductor', noWires: 'No wires or conductors to trace.',
      steps: 'Route steps', previous: 'Previous segment', next: 'Next segment',
      play: 'Play trace', replay: 'Replay trace', stop: 'Stop', show: 'Show full route',
      progress: 'Trace progress', unavailable: 'The full route could not be found on the drawing.',
      playing: 'From end A to end B', complete: 'Reached end B', allShown: 'The full route is highlighted',
      endpointA: 'End A', endpointB: 'End B',
      route: 'Route length', cut: 'Cut length',
      manual: 'Manually entered length', segment: 'Sum of harness segments', fixed: 'Cut length specified on cable',
      noRouteLength: 'Separate route length does not apply',
      allowanceA: 'End A allowance', allowanceB: 'End B allowance', service: 'Service allowance',
      noService: 'Service allowance unspecified',
      length: 'Recorded segment length', absent: 'This harness segment has no length record.',
      missing: 'This harness segment is missing its length.', duplicate: 'This harness segment has multiple records.',
      unresolved: 'There is no path to highlight for this step in the assembly drawing.',
      sameEntity: 'Both ends are on the same item. There are no harness segments to trace.',
      active: 'Selected segment', fullPath: 'Other segments of this wire',
      'invalid-endpoint': 'A wire end or pin could not be found. Check the connection in the block diagram.',
      'invalid-route': 'A waypoint could not be found. Check the wire route in the block diagram.',
      'manual-length-missing': 'The wire is missing its route length.',
      'segment-length-missing': 'A route length requires lengths for all its harness segments.',
      'end-allowance-missing': 'A cut length requires the missing end allowances.'
    }
  };

  function element(tag, className, text) {
    const el = document.createElement(tag);
    if (className) el.className = className;
    if (text) el.textContent = text;
    return el;
  }

  function button(className, text, action, label) {
    const el = element('button', className, text);
    el.type = 'button';
    if (label) {
      el.title = label;
      el.setAttribute('aria-label', label);
    }
    el.addEventListener('click', action);
    return el;
  }

  function endpoint(label, name) {
    const item = element('span', 'connection-trace__endpoint');
    item.append(element('span', 'connection-trace__eyebrow', label), element('strong', '', name));
    return item;
  }

  function measurement(label, value) {
    const item = element('div', 'connection-trace__measurement');
    const heading = element('dt', 'connection-trace__eyebrow', label);
    item.append(heading, element('dd', '', value));
    return item;
  }

  function pathIndex(diagram) {
    const index = new Map();
    diagram.querySelectorAll('path[data-segment-key], path[data-fanout-keys]').forEach((path) => {
      const keys = path.dataset.fanoutKeys ? JSON.parse(path.dataset.fanoutKeys) : [path.dataset.segmentKey];
      keys.forEach((key) => {
        const list = index.get(key) || [];
        list.push(path);
        index.set(key, list);
      });
    });
    return index;
  }

  function directedPaths(sources, fromKey) {
    if (!sources.length) return [];
    const forward = sources[0].dataset.segmentFrom === fromKey;
    const hasFanout = sources.some((path) => path.dataset.fanoutOrder !== undefined);
    if (!hasFanout) {
      return (forward ? sources : sources.slice().reverse()).map((source) =>
        ({ source, reversed: !forward }));
    }

    const ordered = [];
    for (const order of ['0', '1']) {
      const group = sources.filter((path) => path.dataset.fanoutOrder === order);
      if (!group.length) continue;
      const reversed = group[0].dataset.fanoutReverse === '1';
      if (reversed) group.reverse();
      group.forEach((source) => ordered.push({ source, reversed }));
    }
    if (forward) return ordered;
    return ordered.reverse().map(({ source, reversed }) => ({ source, reversed: !reversed }));
  }

  function tracePath(layer, source, className) {
    const path = document.createElementNS(NS, 'path');
    path.setAttribute('class', className);
    path.setAttribute('d', source.getAttribute('d'));
    layer.appendChild(path);
    return path;
  }

  function pointOnPath(part, progress) {
    return part.source.getPointAtLength((part.reversed ? 1 - progress : progress) * part.length);
  }

  function endMarker(layer, part, atEnd) {
    const point = pointOnPath(part, atEnd ? 1 : 0);
    const marker = document.createElementNS(NS, 'g');
    marker.setAttribute('class', 'connection-trace__end-marker');
    marker.dataset.end = atEnd ? 'B' : 'A';
    marker.setAttribute('transform', 'translate(' + point.x + ' ' + point.y + ')');
    const circle = document.createElementNS(NS, 'circle');
    circle.setAttribute('r', '8');
    const label = document.createElementNS(NS, 'text');
    label.setAttribute('y', '0.5');
    label.textContent = marker.dataset.end;
    marker.append(circle, label);
    layer.appendChild(marker);
  }

  function revealInViewport(viewport, paths) {
    if (!paths.length) return;
    const rect = viewport.getBoundingClientRect();
    const left = rect.left + viewport.clientLeft;
    const top = rect.top + viewport.clientTop;
    const right = left + viewport.clientWidth;
    const bottom = top + viewport.clientHeight;
    const boxes = paths.map((path) => path.getBoundingClientRect());
    if (boxes.some((box) => box.right >= left && box.left <= right && box.bottom >= top && box.top <= bottom)) return;
    const box = boxes[0];
    viewport.scrollLeft += (box.left + box.right - left - right) / 2;
    viewport.scrollTop += (box.top + box.bottom - top - bottom) / 2;
  }

  function mount(panel, options) {
    const previous = views.get(panel);
    if (previous) previous.dispose();

    const { state, wireId, lang, onWireChange, animateOnOpen } = options;
    const toolbar = panel.querySelector('.assembly-toolbar');
    const viewport = panel.querySelector('.assembly-viewport');
    const diagram = viewport && viewport.querySelector('.as-diagram-content');
    if (!toolbar || !viewport) {
      views.delete(panel);
      return;
    }

    const en = lang === 'en';
    const t = TEXT[en ? 'en' : 'tr'];
    const number = new Intl.NumberFormat(en ? 'en-US' : 'tr-TR', { maximumFractionDigits: 4 });
    const mm = (value) => value === null ? '—' : number.format(value) + ' mm';
    const wires = state.wires;
    const available = wires.some((wire) => wire.id === wireId);
    const section = element('section', 'connection-trace');
    section.id = 'connection-trace';
    section.setAttribute('aria-labelledby', 'connection-trace-title');
    const header = element('header', 'connection-trace__header');
    const title = element('h3', 'connection-trace__title', t.title);
    title.id = 'connection-trace-title';
    const selectorLabel = element('label', 'connection-trace__field');
    const select = element('select', 'connection-trace__select');
    selectorLabel.append(element('span', 'connection-trace__eyebrow', t.wire), select);
    header.append(title, selectorLabel);

    wires.forEach((wire) => {
      const from = HSchema.endpointInfo(state, wire.endA).short;
      const to = HSchema.endpointInfo(state, wire.endB).short;
      const option = element('option', '', HSchema.computeWireLabel(state, wire) + ' · ' + from + ' ↔ ' + to);
      option.value = wire.id;
      select.appendChild(option);
    });
    selectorLabel.hidden = !wires.length;
    if (available) select.value = wireId;

    const body = element('div', 'connection-trace__body');
    section.append(header, body);
    const workspace = element('div', 'connection-trace-workspace');
    viewport.before(workspace);
    workspace.append(section, viewport);
    const toggle = button('tbtn connection-trace__toggle', t.title, () => {
      const open = section.hidden;
      setOpen(open);
      renderWire(0, open);
      if (onWireChange) onWireChange(open ? select.value : '');
      if (open && wires.length) select.focus();
    });
    toggle.setAttribute('aria-controls', section.id);
    toolbar.appendChild(toggle);

    const index = diagram ? pathIndex(diagram) : new Map();
    const layer = document.createElementNS(NS, 'g');
    layer.setAttribute('class', 'as-connection-trace');
    layer.setAttribute('aria-hidden', 'true');
    const playbackLayer = document.createElementNS(NS, 'g');
    playbackLayer.setAttribute('class', 'as-connection-trace connection-trace__playback-layer');
    playbackLayer.setAttribute('aria-hidden', 'true');
    if (diagram) diagram.after(layer, playbackLayer);
    const motion = window.HMotion?.preference || matchMedia('(prefers-reduced-motion: reduce)');
    let stopPlayback = () => {};
    let preferencesChanged = () => {};

    let activeStep = 0;
    let activeWire = '';
    let reversed = false;
    select.addEventListener('change', () => {
      renderWire(0, true);
      if (onWireChange) onWireChange(select.value);
    });

    function setOpen(open) {
      section.hidden = !open;
      workspace.classList.toggle('connection-trace-workspace--open', open);
      toggle.classList.toggle('on', open);
      toggle.setAttribute('aria-expanded', String(open));
    }

    function renderWire(start, animate) {
      stopPlayback();
      preferencesChanged = () => {};
      body.replaceChildren();
      layer.replaceChildren();
      if (section.hidden) { activeWire = ''; return; }
      const trace = wires.length ? HConnectionTrace.inspect(state, select.value) : null;
      activeWire = trace ? select.value : '';
      if (!trace) {
        body.appendChild(element('p', 'connection-trace__message', t.noWires));
        return;
      }

      const facts = element('div', 'connection-trace__facts');
      const ends = element('div', 'connection-trace__ends');
      const pair = element('div', 'connection-trace__ends-pair');
      const link = element('span', 'connection-trace__link');
      link.setAttribute('aria-hidden', 'true');
      pair.append(endpoint(t.endpointA, trace.endA), link, endpoint(t.endpointB, trace.endB));
      ends.append(pair);
      const attributes = [trace.awg && trace.awg + ' AWG', trace.colorCode].filter(Boolean).join(' · ');
      if (attributes) ends.append(element('span', 'connection-trace__attributes', attributes));
      const sizes = element('dl', 'connection-trace__sizes');
      sizes.append(measurement(t.route, mm(trace.routeMm)), measurement(t.cut, mm(trace.cutMm)));
      sizes.firstChild.lastChild.append(element('span', 'connection-trace__source', trace.mode === 'fixed' ? t.noRouteLength : t[trace.mode]));
      if (trace.mode === 'fixed') sizes.lastChild.lastChild.append(element('span', 'connection-trace__source', t.fixed));
      facts.append(ends, sizes);
      body.appendChild(facts);

      if (trace.steps.length) {
        const en = lang === 'en';
        const direction = button('tbtn connection-trace__direction',
          reversed ? (en ? 'Start at End B' : 'B ucundan izle') : (en ? 'Start at End A' : 'A ucundan izle'),
          () => { reversed = !reversed; renderWire(0, false); body.querySelector('.connection-trace__direction')?.focus(); });
        direction.setAttribute('aria-pressed', String(reversed));
        body.appendChild(direction);
        const ordered = reversed ? trace.steps.slice().reverse().map(step =>
          ({ ...step, from: step.to, to: step.from, fromKey: step.toKey, toKey: step.fromKey })) : trace.steps;
        renderSteps(ordered, start, animate, trace.mode === 'segment');
      }
      else if (trace.topologyValid) body.appendChild(element('p', 'connection-trace__message', t.sameEntity));

      const cutInputs = element('ul', 'connection-trace__allowances');
      if (trace.mode !== 'fixed' && trace.topologyValid) {
        cutInputs.append(
          element('li', '', t.allowanceA + ' · ' + mm(trace.endAMm)),
          element('li', '', t.allowanceB + ' · ' + mm(trace.endBMm)),
          element('li', '', trace.serviceMm === null ? t.noService : t.service + ' · ' + mm(trace.serviceMm))
        );
        body.appendChild(cutInputs);
      }
      if (trace.issues.length) {
        const issues = element('ul', 'connection-trace__issues');
        trace.issues.forEach((issue) => issues.appendChild(element('li', '', t[issue])));
        body.appendChild(issues);
      }
    }

    function renderSteps(steps, start, animate, requiresMeasurements) {
      const bar = element('div', 'connection-trace__steps');
      bar.setAttribute('role', 'group');
      bar.setAttribute('aria-label', t.steps);
      const chips = element('div', 'connection-trace__chips');
      let frame = null;
      let completed = false;
      let prepared;
      let selectedPaths = [];
      let pulses = [];
      const missingAt = requiresMeasurements ? steps.findIndex(step => step.lengthMm === null) : -1;
      const measuredSteps = missingAt < 0 ? steps : steps.slice(0, missingAt);
      const missingNotice = en ? 'The trace pauses at the first segment without a measure.' :
        'İz, ilk ölçüsüz segmentte durur.';
      function go(index) {
        if (frame !== null) clearPlayback();
        choose(index, true);
      }
      const prev = button('connection-trace__nav', '‹', () => go(activeStep - 1), t.previous);
      const next = button('connection-trace__nav', '›', () => go(activeStep + 1), t.next);
      const legend = element('div', 'connection-trace__legend');
      const detail = element('p', 'connection-trace__message');
      detail.setAttribute('role', 'status');
      const keys = new Set(steps.map((step) => step.key));
      const outlines = new Map();
      keys.forEach((key) => {
        (index.get(key) || []).forEach((source) => {
          if (!outlines.has(source)) outlines.set(source, tracePath(layer, source, 'connection-trace__path'));
        });
      });
      const buttons = steps.map((step, i) => {
        const title = step.from + ' → ' + step.to;
        const chip = button('connection-trace__chip', '', () => go(i));
        if (i === missingAt) chip.classList.add('connection-trace__chip--missing');
        chip.append(element('span', 'connection-trace__number', String(i + 1)));
        const description = element('span', 'connection-trace__chip-text');
        description.append(element('strong', '', title), element('span', '', mm(step.lengthMm)));
        chip.appendChild(description);
        chips.appendChild(chip);
        return chip;
      });
      bar.append(prev, chips, next);
      legend.append(element('span', 'connection-trace__key connection-trace__key--active', t.active));
      if (keys.size > 1) legend.append(element('span', 'connection-trace__key', t.fullPath));
      const playback = element('div', 'connection-trace__playback');
      const play = button('tbtn connection-trace__play', '', () => {
        if (frame !== null) stopPlayback();
        else if (motion.matches) showRoute();
        else startPlayback();
      });
      const playIcon = element('span', 'connection-trace__play-icon');
      playIcon.setAttribute('aria-hidden', 'true');
      const playLabel = element('span');
      play.append(playIcon, playLabel);
      const progress = element('progress', 'connection-trace__progress');
      progress.max = 1;
      progress.value = 0;
      progress.setAttribute('aria-label', t.progress);
      const playbackStatus = element('output', 'connection-trace__play-status');
      playbackStatus.setAttribute('role', 'status');
      playback.append(play, progress, playbackStatus);
      play.disabled = !measuredSteps.length || !measuredSteps.every((step) => index.get(step.key)?.length);
      if (play.disabled) play.title = missingAt === 0 ? missingNotice : t.unavailable;
      body.append(playback, bar, legend, detail);

      function updatePlaybackButton() {
        const playing = frame !== null;
        play.dataset.playing = String(playing);
        playIcon.textContent = playing ? '■' : motion.matches ? '↔' : '▶';
        playLabel.textContent = playing ? t.stop : motion.matches ? t.show : completed ? t.replay : t.play;
      }

      function clearPulses() {
        pulses.forEach((node) => node.remove());
        pulses = [];
      }

      function clearPlayback() {
        if (frame !== null) cancelAnimationFrame(frame);
        if (stopActivePlayback === clearPlayback) stopActivePlayback = null;
        document.removeEventListener('visibilitychange', visibilityChanged);
        frame = null;
        completed = false;
        detail.removeAttribute('aria-live');
        playbackLayer.replaceChildren();
        progress.value = 0;
        playbackStatus.textContent = '';
        updatePlaybackButton();
      }

      function visibilityChanged() {
        if (document.hidden) clearPlayback();
      }

      function routeParts() {
        if (prepared) return prepared;
        const parts = [];
        const stepLengths = measuredSteps.map(() => 0);
        for (const [stepIndex, step] of measuredSteps.entries()) {
          for (const { source, reversed } of directedPaths(index.get(step.key) || [], step.fromKey)) {
            const length = source.getTotalLength();
            if (!Number.isFinite(length) || length <= 0) continue;
            parts.push({ source, stepIndex, length, reversed });
            stepLengths[stepIndex] += length;
          }
        }
        if (stepLengths.some((length) => length === 0)) {
          play.disabled = true;
          play.title = t.unavailable;
          prepared = [];
          return prepared;
        }
        const total = stepLengths.reduce((sum, length) => sum + length, 0);
        prepared = parts.map((part) => ({
          ...part,
          share: 0.75 * part.length / total + 0.25 * part.length / (measuredSteps.length * stepLengths[part.stepIndex])
        }));
        return prepared;
      }

      function routeMarkers(parts) {
        endMarker(playbackLayer, parts[0], false);
        endMarker(playbackLayer, parts.at(-1), true);
      }

      function showRoute(message = t.allShown) {
        clearPlayback();
        clearPulses();
        const parts = routeParts();
        if (!parts.length) return;
        const drawn = new Set(parts.map(part => part.source));
        drawn.forEach(source => tracePath(playbackLayer, source, 'connection-trace__travelled'));
        routeMarkers(parts);
        completed = true;
        progress.value = 1;
        playbackStatus.textContent = missingAt < 0 ? message : missingNotice;
        if (missingAt >= 0) choose(missingAt, true, false);
        updatePlaybackButton();
      }

      function startPlayback() {
        clearPlayback();
        clearPulses();
        if (motion.matches) { showRoute(); return; }
        const parts = routeParts();
        if (!parts.length) return;

        const trails = parts.map(({ source, reversed }) => {
          const path = tracePath(playbackLayer, source, 'connection-trace__travelled connection-trace__trail');
          path.setAttribute('pathLength', '1');
          path.setAttribute('stroke-dasharray', '1 1');
          path.setAttribute('stroke-dashoffset', reversed ? '-1' : '1');
          return path;
        });
        routeMarkers(parts);
        const dot = document.createElementNS(NS, 'circle');
        dot.setAttribute('class', 'connection-trace__traveler');
        dot.setAttribute('r', '5.5');
        playbackLayer.appendChild(dot);
        const placeDot = (part, ratio) => {
          const point = pointOnPath(part, ratio);
          dot.setAttribute('cx', point.x);
          dot.setAttribute('cy', point.y);
        };
        placeDot(parts[0], 0);

        const duration = Math.min(3200, Math.max(1350, steps.length * 520));
        let started;
        let i = 0;
        let covered = 0;
        detail.setAttribute('aria-live', 'off');
        choose(0, true, false);
        let drawnStep = activeStep;
        playbackStatus.textContent = t.playing;
        const advance = (now) => {
          if (motion.matches) { showRoute(); return; }
          if (started === undefined) started = now;
          const ratio = Math.min(1, (now - started) / duration);
          if (ratio === 1) {
            choose(missingAt < 0 ? steps.length - 1 : missingAt, true, false);
            showRoute(t.complete);
            return;
          }
          while (i < parts.length - 1 && ratio >= covered + parts[i].share) {
            trails[i].removeAttribute('stroke-dasharray');
            trails[i].removeAttribute('stroke-dashoffset');
            covered += parts[i++].share;
          }
          const part = parts[i];
          if (part.stepIndex !== drawnStep) {
            drawnStep = part.stepIndex;
            choose(drawnStep, true, false);
          }
          const walked = Math.max(0, Math.min(1, (ratio - covered) / part.share));
          trails[i].setAttribute('stroke-dashoffset', String((part.reversed ? -1 : 1) * (1 - walked)));
          placeDot(part, walked);
          progress.value = ratio;
          frame = requestAnimationFrame(advance);
        };
        document.addEventListener('visibilitychange', visibilityChanged);
        stopActivePlayback = clearPlayback;
        frame = requestAnimationFrame(advance);
        updatePlaybackButton();
      }

      stopPlayback = clearPlayback;
      preferencesChanged = () => {
        clearPulses();
        if (motion.matches && frame !== null) showRoute();
        else updatePlaybackButton();
      };
      updatePlaybackButton();

      function choose(requested, reveal, pulse = reveal) {
        activeStep = Math.max(0, Math.min(steps.length - 1, requested));
        const step = steps[activeStep];
        const paths = index.get(step.key) || [];
        buttons.forEach((chip, i) => chip.setAttribute('aria-pressed', String(i === activeStep)));
        prev.disabled = activeStep === 0;
        next.disabled = activeStep === steps.length - 1;

        const label = step.from + ' → ' + step.to + ' · ';
        const length = step.lengthMm !== null ? t.length + ' · ' + mm(step.lengthMm) :
          step.lengthSource === 'segment' ? t.missing : t[step.lengthSource];
        detail.textContent = label + length + (paths.length ? '' : ' ' + t.unresolved);

        clearPulses();
        selectedPaths.forEach((path) => path.classList.remove('connection-trace__path--active'));
        selectedPaths = paths.map((source) => outlines.get(source));
        selectedPaths.forEach((path) => path.classList.add('connection-trace__path--active'));
        if (pulse && !motion.matches) {
          pulses = paths.map((source) => {
            const path = tracePath(layer, source, 'connection-trace__pulse');
            path.addEventListener('animationend', () => path.remove(), { once: true });
            return path;
          });
        }

        if (reveal) {
          const chip = buttons[activeStep];
          const area = chips.getBoundingClientRect();
          const current = chip.getBoundingClientRect();
          if (current.left < area.left) chips.scrollLeft -= area.left - current.left;
          if (current.right > area.right) chips.scrollLeft += current.right - area.right;
          if (current.top < area.top) chips.scrollTop -= area.top - current.top;
          if (current.bottom > area.bottom) chips.scrollTop += current.bottom - area.bottom;
          revealInViewport(viewport, paths);
        }
      }

      choose(start, animate);
    }

    const onMotionChange = () => preferencesChanged();
    motion.addEventListener('change', onMotionChange);
    setOpen(available);
    const savedStep = !animateOnOpen && previous && previous.wire() === wireId ? previous.step() : 0;
    renderWire(savedStep, available && animateOnOpen);
    views.set(panel, {
      wire: () => activeWire,
      step: () => activeStep,
      dispose: () => {
        stopPlayback();
        motion.removeEventListener('change', onMotionChange);
        toggle.remove();
        workspace.before(viewport);
        workspace.remove();
        layer.remove();
        playbackLayer.remove();
      }
    });
  }

  window.HConnectionTraceView = { mount, stop: () => stopActivePlayback?.() };
})();

