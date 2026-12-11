/* Offline manufacturing detail models. Reported dimensions and schematic
 * coordinates stay distinct, and no catalog candidate is treated as verified. */
(function (root) {
  'use strict';

  function decimal(value) {
    if (typeof value === 'number') return Number.isFinite(value) ? value : null;
    const text = String(value ?? '').trim();
    if (!/^[+-]?(?:\d+(?:[.,]\d+)?|[.,]\d+)$/.test(text)) return null;
    const number = Number(text.replace(',', '.'));
    return Number.isFinite(number) ? number : null;
  }

  const reference = value => String(value ?? '').trim().slice(0, 300);
  const positive = value => {
    const number = decimal(value);
    return number !== null && number > 0 ? number : null;
  };
  const names = values => values.map(value => String(value.num));
  const exactPN = value => {
    const text = reference(value);
    return text && !/_{2,}|\*/.test(text) ? text : '';
  };
  const mapRows = values => String(values || '').split(/\r?\n/).map(value => value.trim())
    .filter(Boolean).map(value => value.split(';').map(part => part.trim()));

  function pinMap(text, available) {
    const known = new Set(available.map(String)), used = new Set();
    const rows = mapRows(text);
    if (!rows.length || rows.length > 256 || known.size !== available.length) return null;
    const items = [];
    for (const [label, rawX, rawY, ...rest] of rows) {
      const x = decimal(rawX), y = decimal(rawY);
      if (rest.length || !known.has(label) || used.has(label) || x === null || y === null ||
          Math.abs(x) > 1e6 || Math.abs(y) > 1e6) return null;
      used.add(label);
      items.push({ label, x, y });
    }
    return items;
  }

  function pinPairs(text, left, right) {
    const validLeft = new Set(left.map(String)), validRight = new Set(right.map(String));
    const usedLeft = new Set(), usedRight = new Set();
    const rows = mapRows(text);
    if (!rows.length || rows.length > 256 || validLeft.size !== left.length || validRight.size !== right.length) return null;
    const result = [];
    for (const [a, b, ...rest] of rows) {
      if (rest.length || !validLeft.has(a) || !validRight.has(b) || usedLeft.has(a) || usedRight.has(b)) return null;
      usedLeft.add(a);
      usedRight.add(b);
      result.push([a, b]);
    }
    return result;
  }

  function shrinkPlan(expanded, recovered, source) {
    const expandedMinMm = positive(expanded), recoveredMaxMm = positive(recovered);
    if (!reference(source) || expandedMinMm === null || recoveredMaxMm === null || recoveredMaxMm >= expandedMinMm)
      return null;
    return { expandedMinMm, recoveredMaxMm, source: reference(source), ratio: expandedMinMm / recoveredMaxMm };
  }

  function clampPlan(length, offset) {
    const lengthMm = positive(length), offsetMm = decimal(offset);
    if (lengthMm === null || offsetMm === null || offsetMm < 0 || offsetMm > lengthMm) return null;
    return { lengthMm, offsetMm, position: offsetMm / lengthMm };
  }

  function sparePlan(cable, wires, selected) {
    const responsible = new Map();
    for (const wire of wires || []) {
      if (wire.cableId !== cable.id || !wire.conductorId) continue;
      const list = responsible.get(wire.conductorId) || [];
      list.push(wire);
      responsible.set(wire.conductorId, list);
    }
    const explicitlySpare = new Set(Array.isArray(selected) ? selected : []);
    return (cable.conductors || []).filter(pin => !pin.isShield).map(pin => ({
      pin, spare: explicitlySpare.has(pin.id), wires: responsible.get(pin.id) || []
    }));
  }

  function sourcePoints(items, bounds) {
    const minX = Math.min(...items.map(item => item.x)), maxX = Math.max(...items.map(item => item.x));
    const minY = Math.min(...items.map(item => item.y)), maxY = Math.max(...items.map(item => item.y));
    const scale = Math.min(bounds.width / Math.max(1e-6, maxX - minX), bounds.height / Math.max(1e-6, maxY - minY));
    return items.map(item => ({
      label: item.label, x: bounds.x + (item.x - (minX + maxX) / 2) * scale,
      y: bounds.y + (item.y - (minY + maxY) / 2) * scale
    }));
  }

  const COPY = {
    tr: {
      openFace: 'Parça hareketleri', openAssembly: 'Montaj hareketleri', title: 'Montaj ayrıntısı',
      contact: 'Kontak takma', mating: 'Eşleşme', panel: 'Panel montajı', shrink: 'Makaron daralması',
      clamp: 'Kelepçe konumu', spare: 'Yedek damarlar', catalog: 'Kaynak pin haritası',
      close: 'Kapat', play: 'Oynat', stop: 'Durdur', save: 'Kaydet ve göster', preview: 'Önizle',
      movement: 'Hareket aşaması', schematic: 'Şematik gösterim · Ölçekli imalat çizimi değildir.',
      source: 'Belge / çizim referansı', select: 'Parça seçin', noItems: 'Bu görünüm için uygun kayıt bulunamadı.',
      noContact: 'Takılabilir bir kontak ve kayıtlı kontak P/N’si olan sinyal pini gerekiyor.',
      inputError: 'Alanları ve kaynak referansını kontrol edin.', stale: 'Proje değişti. Ayrıntıyı yeniden açın.',
      saved: 'Ayrıntı projeye kaydedildi.', rear: 'Kablo giriş yönü', matingFace: 'Eşleşme yüzü',
      pin: 'Pin', direction: 'Takma yönü', from: 'Başlangıç', to: 'Hedef',
      pair: 'Karşı konektör', pairMap: 'Doğrulanmış pin çiftleri (her satır A;B)',
      mateInfo: 'Katalogdaki aile önerisi adaydır. Önizleme için kayıtlı tam P/N’ler, iki anahtarlama referansı ve belgeye göre eşleştirilmiş pin çiftleri gerekir.',
      candidate: 'Katalog adayı', alignment: 'Anahtarlama referansı', panelReference: 'Panel referansı',
      fastening: 'Sabitleme', flange: 'Flanşlı bağlantı', nut: 'Panel somunu', ring: 'Tutucu halka',
      thickness: 'Kayıtlı panel kalınlığı (mm, isteğe bağlı)', panelDirection: 'Gövdenin takıldığı taraf',
      front: 'Panel önü', back: 'Panel arkası', body: 'Gövde', panelLayer: 'Panel',
      expanded: 'Başlangıç min. iç çapı (mm)', recovered: 'Toparlanmış maks. iç çap (mm)',
      specified: 'Ürün verisi', notSimulation: 'Ürün çapları arasındaki geçişi gösterir. Montajda oluşacak çap ve işlem koşulları ürün dokümanında tanımlanır.',
      section: 'Ölçülü segment', offset: 'Başlangıçtan konum (mm)', part: 'Parça numarası (isteğe bağlı)',
      spareHint: 'Tasarımda yedek olarak ayrılan damarları işaretleyin. Mevcut bağlantılar korunur.',
      assigned: 'Atanmış', unconnected: 'Bağlantısız', reserve: 'Yedek', shield: 'Ekran damarları bu listede ayrı tutulur.',
      coordinates: 'Belgedeki pin noktaları (her satır Pin;X;Y)', sourceView: 'Belgenin görünüşü',
      sourceMap: 'Belgedeki konum', schematicMap: 'Uygulamadaki şema', mapHint: 'Aynı görünüşteki aynı pin etiketleri eşleştirilir. Koordinatlar kendi çizimlerinden okunur; haritalar ekranda bağımsız olarak sığdırılır.',
      pinMark: 'Pin vurgusu', partial: 'Kaynakta koordinatı verilen pinler gösterilir.',
      selected: 'Seçili pinler'
    },
    en: {
      openFace: 'Part motion', openAssembly: 'Assembly motion', title: 'Assembly detail',
      contact: 'Contact insertion', mating: 'Connector mating', panel: 'Panel assembly', shrink: 'Heat-shrink recovery',
      clamp: 'Clamp position', spare: 'Spare conductors', catalog: 'Source pin map',
      close: 'Close', play: 'Play', stop: 'Stop', save: 'Save and show', preview: 'Preview',
      movement: 'Motion stage', schematic: 'Schematic illustration · Dimensions do not scale with the illustration.',
      source: 'Document / drawing reference', select: 'Select a part', noItems: 'No suitable record for this view.',
      noContact: 'A removable signal contact with a recorded part number is required.',
      inputError: 'Check the fields and the source reference.', stale: 'The project changed. Reopen the detail.',
      saved: 'The detail was saved to the project.', rear: 'Wire entry', matingFace: 'Mating face',
      pin: 'Pin', direction: 'Insertion side', from: 'Start', to: 'Target',
      pair: 'Other connector', pairMap: 'Verified pin pairs (one A;B pair per line)',
      mateInfo: 'A catalog family suggestion is a candidate. The preview requires two exact recorded P/Ns, keying references and pin pairs checked against a document.',
      candidate: 'Catalog candidate', alignment: 'Keying reference', panelReference: 'Panel reference',
      fastening: 'Fastener', flange: 'Flange fastener', nut: 'Panel nut', ring: 'Retaining ring',
      thickness: 'Recorded panel thickness (mm, optional)', panelDirection: 'Connector installation side',
      front: 'Panel front', back: 'Panel rear', body: 'Body', panelLayer: 'Panel',
      expanded: 'Minimum expanded ID (mm)', recovered: 'Maximum recovered ID (mm)',
      specified: 'Product data', notSimulation: 'Shows the transition between product diameters. Refer to the product documentation for installed diameter and process conditions.',
      section: 'Measured segment', offset: 'Position from start (mm)', part: 'Part number (optional)',
      spareHint: 'Mark conductors explicitly reserved in the design. Existing connections remain in place.',
      assigned: 'Assigned', unconnected: 'Unconnected', reserve: 'Spare', shield: 'Shield conductors are handled separately.',
      coordinates: 'Pin points in document (one Pin;X;Y per line)', sourceView: 'Document view',
      sourceMap: 'Document coordinates', schematicMap: 'App schematic', mapHint: 'Identical labels on the same face are matched. Coordinates come from their respective drawings; each map is fitted independently.',
      pinMark: 'Highlighted pin', partial: 'Only pins with recorded coordinates are shown.',
      selected: 'Selected pins'
    }
  };

  let active;
  const types = category => category === 'faces' ? ['contact', 'mating', 'panel', 'catalog'] : ['shrink', 'clamp', 'spare'];
  const namespace = 'http://www.w3.org/2000/svg';
  const limits = { x: 210, y: 93, width: 270, height: 105 };

  function svgElement(name, attrs, text) {
    const node = document.createElementNS(namespace, name);
    for (const [key, val] of Object.entries(attrs)) node.setAttribute(key, String(val));
    if (text != null) node.textContent = String(text);
    return node;
  }

  function figure(label) {
    const svg = svgElement('svg', { viewBox: '0 0 420 180', role: 'img', 'aria-label': label });
    svg.append(svgElement('title', {}, label));
    return svg;
  }

  const line = (svg, x1, y1, x2, y2, kind = '') =>
    svg.append(svgElement('line', { x1, y1, x2, y2, class: kind }));
  const rect = (svg, x, y, width, height, kind) =>
    svg.append(svgElement('rect', { x, y, width, height, rx: 3, class: kind }));
  const marker = (svg, cx, cy, r, kind) =>
    svg.append(svgElement('circle', { cx, cy, r, class: kind }));
  const svgText = (svg, x, y, text) =>
    svg.append(svgElement('text', { x, y, 'text-anchor': 'middle' }, text));

  function open(opts) {
    const t = COPY[opts.lang === 'en' ? 'en' : 'tr'];
    const state = opts.windowState?.();
    if (!state) return null;
    active?.close();
    const dialog = document.createElement('dialog');
    dialog.className = 'part-motion-dialog';
    dialog.setAttribute('aria-label', t.title);
    const create = (name, text, cls) => {
      const node = document.createElement(name);
      if (text != null) node.textContent = text;
      if (cls) node.className = cls;
      return node;
    };
    const header = create('header');
    const heading = create('h2', t.title);
    const close = create('button', t.close, 'tbtn');
    close.type = 'button';
    close.addEventListener('click', () => dialog.close());
    header.append(heading, close);
    const intro = create('p', t.schematic, 'part-motion-intro');
    const section = create('div', null, 'part-motion-main');
    const selector = create('select');
    selector.setAttribute('aria-label', t.title);
    for (const name of types(opts.category)) {
      const option = create('option', t[name]);
      option.value = name;
      selector.append(option);
    }
    if (types(opts.category).includes(opts.type)) selector.value = opts.type;
    dialog.append(header, intro, selector, section);
    document.body.append(dialog);
    const opener = document.activeElement;
    let frame = null, started = 0, slider = null, play = null, draw = null;
    let elementChoice = opts.connectorId || '';
    let selectedPin = '';
    let sliderHasPlayback = true;

    function stop() {
      if (frame !== null) cancelAnimationFrame(frame);
      frame = null;
      if (play) play.textContent = t.play;
    }

    const prefers = () => root.HMotion?.reduced() || !!root.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;
    const preference = root.HMotion?.preference;
    const onMotion = () => {
      if (prefers()) {
        stop();
        if (slider && draw && sliderHasPlayback) { slider.value = '100'; draw(1); }
      }
      if (play) play.hidden = Boolean(prefers()) || !sliderHasPlayback;
    };
    preference?.addEventListener('change', onMotion);
    dialog.addEventListener('close', () => {
      stop();
      preference?.removeEventListener('change', onMotion);
      if (active === dialog) active = null;
      dialog.remove();
      if (opener?.isConnected) opener.focus({ preventScroll: true });
    }, { once: true });

    function field(label, input) {
      const wrap = create('label', null, 'part-motion-field');
      wrap.append(create('span', label), input);
      return wrap;
    }
    function editable(label, value, mode) {
      const node = create(mode === 'area' ? 'textarea' : 'input');
      if (mode === 'area') node.rows = 4;
      else if (mode === 'decimal') node.inputMode = 'decimal';
      node.maxLength = mode === 'area' ? 16000 : 300;
      node.value = String(value ?? '');
      form.append(field(label, node));
      return node;
    }
    function choose(label, options, current, parent = form) {
      const input = create('select');
      options.forEach(([id, value]) => {
        const option = create('option', value);
        option.value = id;
        input.append(option);
      });
      if (options.some(([id]) => String(id) === String(current))) input.value = current;
      parent.append(field(label, input));
      return input;
    }

    let toolbar, form, picture, status;
    function reset() {
      stop();
      slider = null;
      play = null;
      draw = null;
      sliderHasPlayback = true;
      section.replaceChildren();
      toolbar = create('div', null, 'part-motion-toolbar');
      form = create('div', null, 'part-motion-form');
      picture = create('div', null, 'part-motion-picture');
      status = create('p', null, 'part-motion-status');
      status.setAttribute('role', 'status');
      section.append(toolbar, form, status, picture);
    }
    function mountDiagram(label, build, startAtOrigin = false, allowPlayback = true) {
      stop();
      picture.replaceChildren();
      const stage = create('div', null, 'part-motion-stage');
      const controls = create('div', null, 'part-motion-controls');
      slider = create('input');
      slider.type = 'range';
      slider.min = '0';
      slider.max = '100';
      slider.step = 'any';
      slider.value = startAtOrigin && !prefers() ? '0' : '100';
      const reduce = Boolean(prefers());
      sliderHasPlayback = allowPlayback;
      draw = fraction => stage.replaceChildren(build(Math.min(1, Math.max(0, fraction)), label));
      slider.addEventListener('input', () => { stop(); draw(Number(slider.value) / 100); });
      play = create('button', t.play, 'tbtn');
      play.type = 'button';
      play.hidden = reduce || !allowPlayback;
      play.addEventListener('click', () => {
        if (frame !== null) { stop(); return; }
        if (prefers()) { slider.value = '100'; draw(1); return; }
        started = performance.now();
        play.textContent = t.stop;
        const tick = time => {
          const ratio = prefers() ? 1 : Math.min(1, (time - started) / 850);
          slider.value = String(Math.round(ratio * 100));
          draw(ratio);
          if (ratio < 1 && dialog.isConnected) frame = requestAnimationFrame(tick);
          else stop();
        };
        frame = requestAnimationFrame(tick);
      });
      controls.append(field(t.movement, slider), play);
      picture.append(stage, controls);
      draw(Number(slider.value) / 100);
    }
    function commit(entity, key, details) {
      if (opts.windowState() !== state) return false;
      entity.motionDetails = { ...(entity.motionDetails || {}), [key]: details };
      opts.commit?.('montaj-ayrinti-' + key);
      return true;
    }
    function actions(read, show, entity, key) {
      const group = create('div', null, 'part-motion-actions');
      const act = (text, store) => {
        const button = create('button', text, 'tbtn');
        button.type = 'button';
        button.addEventListener('click', () => {
          const model = read();
          if (!model) { stop(); picture.replaceChildren(); status.textContent = t.inputError; return; }
          if (store && !commit(entity, key, model)) { status.textContent = t.stale; return; }
          status.textContent = store ? t.saved : '';
          show(model);
        });
        return button;
      };
      group.append(act(t.preview, false));
      if (opts.commit) group.append(act(t.save, true));
      form.append(group);
    }
    function connectorFromId(id) { return (state.connectors || []).find(c => c.id === id); }
    function savedFor(entity, key) {
      const model = entity.motionDetails?.[key];
      return model && model.part === exactPN(entity.partNumber || entity.sleevePartNumber) ? model : {};
    }

    function contact(conn) {
      const pins = HSchema.signalPins(conn)
        .filter(pin => HSchema.hasSeparateContact(conn, pin) && exactPN(pin.contactPN));
      if (!pins.length) { status.textContent = t.noContact; return; }
      const pinChoice = choose(t.pin, pins.map(pin => [pin.id, pin.num + ' · ' + pin.contactPN]), selectedPin, toolbar);
      const pin = pins.find(item => item.id === pinChoice.value);
      pinChoice.addEventListener('change', () => { selectedPin = pinChoice.value; renderBody(); });
      const old = savedFor(conn, 'contact');
      const saved = old.pinId === pin.id && old.contactPN === pin.contactPN ? old : {};
      const direction = choose(t.direction, [['', t.select], ['rear', t.rear], ['mating', t.matingFace]], saved.direction);
      const source = editable(t.source, saved.source);
      const read = () => reference(source.value) && direction.value && {
        part: exactPN(conn.partNumber), pinId: pin.id, contactPN: pin.contactPN,
        source: reference(source.value), direction: direction.value
      };
      const show = model => mountDiagram(t.contact + ' · ' + pin.num + ' · ' + model.contactPN, (progress, label) => {
        const svg = figure(label);
        line(svg, 35, 86, 385, 86, 'part-motion-axis');
        const from = model.direction === 'rear' ? 57 : 310;
        const start = from + (186 - from) * progress;
        rect(svg, 161, 52, 98, 68, 'part-motion-body');
        rect(svg, 168, 77, 84, 18, 'part-motion-opening');
        rect(svg, start, 80, 46, 12, 'part-motion-moving');
        svgText(svg, 210, 36, conn.refDes + ' · ' + t.pin + ' ' + pin.num);
        svgText(svg, 210, 146, model.contactPN);
        svgText(svg, 210, 166, model.direction === 'rear' ? t.rear : t.matingFace);
        return svg;
      }, true);
      actions(read, show, conn, 'contact');
      if (saved.source) show(saved);
    }

    function mating(conn) {
      const other = (state.connectors || []).filter(item => item.id !== conn.id && exactPN(item.partNumber));
      const candidate = HLibrary.matingForConnector(conn);
      form.append(create('p', t.mateInfo));
      if (candidate?.name) form.append(create('p', t.candidate + ' · ' + candidate.name, 'part-motion-intro'));
      if (!other.length || !exactPN(conn.partNumber)) { status.textContent = t.noItems; return; }
      const saved = savedFor(conn, 'mating');
      const mateSelect = choose(t.pair, other.map(item => [item.id, item.refDes + ' · ' + item.partNumber]), saved.mateId);
      const keyA = editable(t.alignment + ' · ' + conn.refDes, saved.keyA);
      const keyB = editable(t.alignment + ' · ' + t.pair, saved.keyB);
      const source = editable(t.source, saved.source);
      const pairs = editable(t.pairMap, saved.rows, 'area');
      const read = () => {
        const mate = connectorFromId(mateSelect.value);
        if (!mate || !reference(source.value) || !reference(keyA.value) || !reference(keyB.value)) return null;
        const valid = pinPairs(pairs.value, names(HSchema.signalPins(conn)), names(HSchema.signalPins(mate)));
        if (!valid) return null;
        return {
          part: exactPN(conn.partNumber), mateId: mate.id, matePN: exactPN(mate.partNumber),
          keyA: reference(keyA.value), keyB: reference(keyB.value), projectKeyA: reference(conn.shell?.keying),
          projectKeyB: reference(mate.shell?.keying),
          source: reference(source.value), rows: valid.map(row => row.join(';')).join('\n')
        };
      };
      const show = model => {
        const mate = connectorFromId(model.mateId);
        const verified = mate && pinPairs(model.rows, names(HSchema.signalPins(conn)), names(HSchema.signalPins(mate)));
        if (!verified) return;
        mountDiagram(t.mating + ' · ' + conn.refDes + ' / ' + mate.refDes, (progress, label) => {
          const svg = figure(label);
          line(svg, 36, 91, 384, 91, 'part-motion-axis');
          const left = 55 + 67 * progress, right = 284 - 67 * progress;
          rect(svg, left, 57, 85, 68, 'part-motion-body');
          rect(svg, right, 57, 85, 68, 'part-motion-moving');
          line(svg, left + 73, 53, left + 73, 68, 'part-motion-key');
          line(svg, right + 12, 53, right + 12, 68, 'part-motion-key');
          svgText(svg, left + 42, 43, conn.refDes + ' · ' + model.keyA);
          svgText(svg, right + 42, 43, mate.refDes + ' · ' + model.keyB);
          svgText(svg, 210, 151, verified.slice(0, 6).map(([a, b]) => a + ' ↔ ' + b).join('   ') +
            (verified.length > 6 ? '  +' + (verified.length - 6) : ''));
          return svg;
        }, true);
        const list = create('p', verified.map(([a, b]) => a + ' ↔ ' + b).join(' · '), 'part-motion-pairs');
        picture.append(list);
      };
      actions(read, show, conn, 'mating');
      const currentMate = connectorFromId(saved.mateId);
      if (saved.source && currentMate && exactPN(currentMate.partNumber) === saved.matePN &&
          reference(currentMate.shell?.keying) === saved.projectKeyB && reference(conn.shell?.keying) === saved.projectKeyA) show(saved);
    }

    function panel(conn) {
      const saved = savedFor(conn, 'panel');
      const panelRef = editable(t.panelReference, saved.panelRef);
      const method = choose(t.fastening, [['', t.select], ['flange', t.flange], ['nut', t.nut], ['ring', t.ring]],
        saved.method || (conn.accessories?.jamNut?.present ? 'nut' : ''));
      const direction = choose(t.panelDirection, [['', t.select], ['front', t.front], ['back', t.back]], saved.direction);
      const thickness = editable(t.thickness, saved.thicknessMm, 'decimal');
      const source = editable(t.source, saved.source);
      const read = () => {
        const value = positive(thickness.value);
        if (!reference(source.value) || !reference(panelRef.value) || !method.value || !direction.value ||
            (thickness.value.trim() && value === null)) return null;
        return { part: exactPN(conn.partNumber), panelRef: reference(panelRef.value), method: method.value,
          direction: direction.value, thicknessMm: value, source: reference(source.value) };
      };
      const show = model => mountDiagram(t.panel + ' · ' + conn.refDes, (progress, label) => {
        const svg = figure(label);
        const sign = model.direction === 'back' ? -1 : 1;
        const bodyCenter = 210 - (42 + (1 - progress) * 76) * sign;
        const fastenerCenter = 210 + (31 + (1 - progress) * 78) * sign;
        line(svg, 36, 87, 384, 87, 'part-motion-axis');
        rect(svg, bodyCenter - 31, 57, 62, 60, 'part-motion-body');
        rect(svg, sign < 0 ? bodyCenter - 56 : bodyCenter + 26, 77, 29, 20, 'part-motion-body');
        rect(svg, 201, 30, 18, 47, 'part-motion-panel');
        rect(svg, 201, 97, 18, 47, 'part-motion-panel');
        if (model.method === 'flange') {
          rect(svg, fastenerCenter - 4, 59, 8, 12, 'part-motion-moving');
          rect(svg, fastenerCenter - 4, 103, 8, 12, 'part-motion-moving');
        } else {
          const width = model.method === 'ring' ? 5 : 12;
          rect(svg, fastenerCenter - width / 2, 58, width, 58, 'part-motion-moving');
        }
        svgText(svg, bodyCenter, 46, t.body);
        svgText(svg, fastenerCenter, 46, t[model.method]);
        svgText(svg, 210, 165, model.panelRef + (model.thicknessMm ? ' · ' + model.thicknessMm + ' mm' : ''));
        return svg;
      }, true);
      actions(read, show, conn, 'panel');
      if (saved.source) show(saved);
    }

    function shrink(item) {
      const saved = savedFor(item, 'shrink');
      const part = exactPN(item.sleevePartNumber);
      const product = editable(t.specified + ' · P/N', part || saved.productPN);
      product.readOnly = Boolean(part);
      const expanded = editable(t.expanded, saved.expandedMinMm, 'decimal');
      const recovered = editable(t.recovered, saved.recoveredMaxMm, 'decimal');
      const source = editable(t.source, saved.source);
      form.append(create('p', t.notSimulation));
      const read = () => {
        const model = shrinkPlan(expanded.value, recovered.value, source.value);
        const productPN = exactPN(product.value);
        return model && productPN && { ...model, part, productPN };
      };
      const show = model => mountDiagram(t.shrink + ' · ' + item.refDes, (progress, label) => {
        const svg = figure(label);
        const recoveredR = 55 * model.recoveredMaxMm / model.expandedMinMm;
        const radius = recoveredR + (55 - recoveredR) * (1 - progress);
        marker(svg, 210, 80, 55, 'part-motion-envelope');
        marker(svg, 210, 80, radius, 'part-motion-shrink');
        line(svg, 210 - radius, 80, 210 + radius, 80, 'part-motion-dimension');
        svgText(svg, 210, 153, 'Ø ' + model.expandedMinMm + ' → Ø ' + model.recoveredMaxMm + ' mm');
        svgText(svg, 210, 170, model.productPN + ' · ' + model.ratio.toFixed(2) + ':1');
        return svg;
      }, true);
      actions(read, show, item, 'shrink');
      if (saved.source && saved.productPN && shrinkPlan(saved.expandedMinMm, saved.recoveredMaxMm, saved.source)) show(saved);
    }

    function clamp(segment) {
      const endpointId = end => end ? [end.kind, end.refId, end.pinId ?? ''].join(':') : '';
      const fromKey = endpointId(segment.fromRef), toKey = endpointId(segment.toRef);
      const old = segment.motionDetails?.clamp;
      const saved = old?.fromKey === fromKey && old?.toKey === toKey ? old : {};
      const info = [HSchema.endpointInfo(state, segment.fromRef).short,
        HSchema.endpointInfo(state, segment.toRef).short];
      const offset = editable(t.offset, saved.offsetMm, 'decimal');
      const part = editable(t.part, saved.partNumber);
      const read = () => {
        const position = clampPlan(segment.lengthMm, offset.value);
        return position && { offsetMm: position.offsetMm, partNumber: exactPN(part.value), fromKey, toKey };
      };
      const show = model => {
        const valid = clampPlan(segment.lengthMm, model.offsetMm);
        if (!valid) { status.textContent = t.inputError; return; }
        mountDiagram(t.clamp + ' · ' + segment.refDes, (progress, label) => {
          const svg = figure(label);
          const x = 55 + 310 * progress;
          const recordedX = 55 + 310 * valid.position;
          line(svg, 55, 85, 365, 85, 'part-motion-route');
          line(svg, recordedX, 54, recordedX, 115, 'part-motion-axis');
          marker(svg, 55, 85, 4, 'part-motion-reference');
          marker(svg, 365, 85, 4, 'part-motion-reference');
          rect(svg, x - 10, 72, 20, 26, 'part-motion-moving');
          svgText(svg, 55, 122, info[0]);
          svgText(svg, 365, 122, info[1]);
          svgText(svg, 210, 152, Number((progress * valid.lengthMm).toFixed(2)) + ' / ' + valid.lengthMm + ' mm');
          return svg;
        });
        sliderHasPlayback = false;
        slider.value = String(valid.position * 100);
        draw(valid.position);
        /*
         * This slider is an offset along the measured segment, not time.
         * A drag updates the proposed offset field for an explicit commit.
         */
        slider.addEventListener('input', () => {
          offset.value = String(Number((Number(slider.value) / 100 * valid.lengthMm).toFixed(4)));
        });
        play.hidden = true;
        if (!prefers()) {
          const activeMarker = picture.querySelector('.part-motion-moving');
          root.HMotion?.play(activeMarker, [{ opacity: .4 }, { opacity: 1 }], 180);
        }
      };
      actions(read, show, segment, 'clamp');
      if (clampPlan(segment.lengthMm, saved.offsetMm)) show(saved);
    }

    function spare(cable) {
      const saved = cable.motionDetails?.spare;
      const initial = Array.isArray(saved?.ids) ? saved.ids : [];
      const entries = sparePlan(cable, state.wires, initial);
      const inputs = new Map();
      form.append(create('p', t.spareHint));
      const checks = create('div', null, 'part-motion-spare-list');
      for (const row of entries) {
        const checked = create('input');
        checked.type = 'checkbox';
        checked.checked = row.spare;
        inputs.set(row.pin.id, checked);
        const label = create('label');
        label.append(checked, create('span', String(row.pin.num ?? row.pin.id) + ' · ' +
          (row.wires.length ? t.assigned : t.unconnected)));
        checks.append(label);
      }
      form.append(checks);
      if ((cable.conductors || []).some(pin => pin.isShield)) form.append(create('p', t.shield));
      const read = () => ({ ids: [...inputs].filter(([, node]) => node.checked).map(([id]) => id) });
      const show = model => {
        const rows = sparePlan(cable, state.wires, model.ids);
        const classified = row => row.spare ? 'reserve' : row.wires.length ? 'assigned' : 'unconnected';
        const labeled = ['reserve', 'assigned', 'unconnected'].flatMap(kind =>
          rows.filter(row => classified(row) === kind).slice(0, 4));
        mountDiagram(t.spare + ' · ' + cable.refDes, (progress, label) => {
          const svg = figure(label);
          rect(svg, 30, 51, 106, 72, 'part-motion-body');
          svgText(svg, 83, 42, cable.refDes);
          const reserved = 48, assigned = 23, unused = 139;
          const targets = { reserve: 0, assigned: 0, unconnected: 0 };
          for (const [i, row] of labeled.entries()) {
            const kind = classified(row);
            const target = ((row.spare ? reserved : row.wires.length ? assigned : unused) + targets[kind]++ * 3);
            const start = 60 + i * 4.4;
            const finish = start + (target - start) * progress;
            line(svg, 136, start, 205, start, 'part-motion-route');
            line(svg, 205, start, 276, finish, row.spare ? 'part-motion-dimension' : 'part-motion-route');
          }
          if (rows.some(row => row.spare)) svgText(svg, 337, reserved + 2, t.reserve);
          if (rows.some(row => !row.spare && row.wires.length)) svgText(svg, 337, assigned + 2, t.assigned);
          if (rows.some(row => !row.spare && !row.wires.length)) svgText(svg, 337, unused + 2, t.unconnected);
          return svg;
        }, true);
        const list = create('ul', null, 'part-motion-conductors');
        for (const row of rows) {
          const ends = row.wires.map(wire => HSchema.endpointInfo(state, wire.endA).short + ' ↔ ' +
            HSchema.endpointInfo(state, wire.endB).short);
          list.append(create('li', String(row.pin.num ?? row.pin.id) + ' · ' + (row.spare ? t.reserve + ' · ' : '') +
            (ends.length ? ends.join(' / ') : t.unconnected)));
        }
        picture.append(list);
      };
      actions(read, show, cable, 'spare');
      show({ ids: initial });
    }

    function catalog(conn) {
      const saved = savedFor(conn, 'catalog'), pins = HSchema.signalPins(conn);
      const source = editable(t.source, saved.source);
      const view = choose(t.sourceView, [['mating', t.matingFace], ['rear', t.rear]], saved.view);
      const coords = editable(t.coordinates, saved.coordinates, 'area');
      form.append(create('p', t.mapHint));
      const read = () => {
        const items = pinMap(coords.value, names(pins));
        return items && reference(source.value) && {
          part: exactPN(conn.partNumber), source: reference(source.value), view: view.value,
          coordinates: items.map(item => [item.label, item.x, item.y].join(';')).join('\n')
        };
      };
      const show = model => {
        const items = pinMap(model.coordinates, names(pins));
        if (!items || !HFace?.computeLayout) return;
        const lookup = new Set(items.map(item => item.label));
        const geometry = HFace.computeLayout(conn).items.filter(item => item.pin && lookup.has(String(item.pin.num)));
        if (!geometry.length) { status.textContent = t.noItems; return; }
        const a = sourcePoints(items, limits);
        const b = sourcePoints(geometry.map(item => ({
          label: String(item.pin.num), x: model.view === 'rear' ? -item.x : item.x, y: item.y
        })), limits);
        const byLabel = new Map(b.map(item => [item.label, item]));
        let highlighted = items[0].label;
        mountDiagram(t.catalog + ' · ' + conn.refDes, (progress, label) => {
          const svg = figure(label);
          rect(svg, 32, 22, 356, 135, 'part-motion-envelope');
          for (const item of a) {
            const schematic = byLabel.get(item.label);
            if (!schematic) continue;
            const x = item.x + progress * (schematic.x - item.x);
            const y = item.y + progress * (schematic.y - item.y);
            marker(svg, x, y, item.label === highlighted ? 5 : 3.5,
              item.label === highlighted ? 'part-motion-reference' : 'part-motion-neutral');
            svgText(svg, x, y - 7, item.label);
          }
          svgText(svg, 210, 172, progress === 0 ? t.sourceMap : progress === 1 ? t.schematicMap :
            t.sourceMap + ' → ' + t.schematicMap);
          return svg;
        }, true);
        const selection = choose(t.pinMark, items.map(item => [item.label, item.label]), highlighted, picture);
        selection.addEventListener('change', () => {
          highlighted = selection.value;
          draw(Number(slider.value) / 100);
        });
        picture.append(create('p', t.sourceMap + ' → ' + t.schematicMap + ' · ' + model.source));
        if (items.length < pins.length) picture.append(create('p', t.partial));
      };
      actions(read, show, conn, 'catalog');
      if (saved.source) show(saved);
    }

    function renderBody() {
      reset();
      const type = selector.value;
      let models;
      if (type === 'shrink') models = [...(state.segments || []), ...(state.wireGroups || [])].filter(item => item.sleeveType === 'heatshrink');
      else if (type === 'clamp') models = (state.segments || []).filter(item => positive(item.lengthMm) !== null);
      else if (type === 'spare') models = (state.cables || []).filter(item => (item.conductors || []).filter(pin => !pin.isShield).length >= 2);
      else models = (state.connectors || []).filter(item => type !== 'panel' || item.mountType === 'receptacle');
      if (!models.length) { status.textContent = t.noItems; return; }
      const pick = choose(type === 'clamp' ? t.section : t.select, models.map(item =>
        [item.id, String(item.refDes || item.id) + ((item.sleevePartNumber || item.partNumber) ?
          ' · ' + (item.sleevePartNumber || item.partNumber) : '')]), elementChoice, toolbar);
      const model = models.find(item => String(item.id) === pick.value);
      pick.addEventListener('change', () => { elementChoice = pick.value; selectedPin = ''; renderBody(); });
      ({ contact, mating, panel, shrink, clamp, spare, catalog }[type])(model);
    }
    selector.addEventListener('change', () => { elementChoice = ''; selectedPin = ''; renderBody(); });
    active = dialog;
    renderBody();
    if (typeof dialog.showModal === 'function') dialog.showModal();
    else dialog.setAttribute('open', '');
    return dialog;
  }

  function button(opts) {
    const t = COPY[opts.lang === 'en' ? 'en' : 'tr'];
    const node = document.createElement('button');
    node.type = 'button';
    node.className = 'tbtn part-motion-open';
    node.textContent = opts.type ? t[opts.type] : opts.category === 'faces' ? t.openFace : t.openAssembly;
    node.addEventListener('click', () => open(opts));
    return node;
  }

  root.HPartDetailMotion = { open, button, decimal, pinMap, pinPairs, shrinkPlan, clampPlan, sparePlan, sourcePoints };
})(window);
