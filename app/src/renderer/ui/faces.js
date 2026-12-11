/* Harness Designer - Konektör Yüz Diyagramları sayfası
 *
 * Projedeki tüm konektörlerin pin yerleşimini kart olarak gösterir.
 * Görünüş yönü (kontakt / lehim tarafı) tüm kartlar için topluca ya da
 * konektör bazında değiştirilebilir.
 *
 * PİN BOYUTU KATMANI
 *   Yüz diyagramı render/face.js tarafından üretilir; bu sayfa üretilen SVG'ye
 *   pin boyutu bilgisini SONRADAN işler (DOM üzerinde), böylece çizim
 *   modülüne dokunulmaz.
 *
 *   NEREYE YAZILIR: boyut yazısı pinin İÇİNE, pin numarasının altına konur
 *   ve numara bir tık yukarı kaydırılır. Pinin DIŞINA yazmak dairesel
 *   insertlerde işe yaramaz — altıgen kafeste komşu pinler arasında yalnızca
 *   1–2 birimlik boşluk vardır, yazı bir alttaki pinin üstüne biner.
 *
 *   NE ZAMAN YAZILIR: düzen KARIŞIK boyutlu olduğunda (karışıklık asıl orada
 *   çıkar) ve uyumsuz pinlerde. Tek boyutlu insertte her pine aynı
 *   yazıyı basmak çizimi kalabalıklaştırır; orada boyut kartın altında bir kez
 *   yazılır. Uyumsuz pin KIRMIZI çerçevelenir, üstünde PİNDE YAZILI boyut
 *   görünür ve kartta uyarı şeridi çıkar.
 *
 *   Boyut yalnızca data/inserts.js karar verebildiğinde gösterilir. Düzen
 *   çözülemiyorsa ya da pin boyutu tanımlı/doğrulanmış değilse hiçbir şey
 *   yazılmaz; kart altında bunun gerekçesi belirtilir. Eksik veriden boyut
 *   TÜRETİLMEZ.
 *
 * ============ ÇEVİRİ (v2.14.0) ============
 * ÇEVRİLİR : başlık, düğmeler, ipuçları, "pin boyutu tanımlı değil" gibi
 *            durum cümleleri ve bu dosyanın ürettiği gerekçe metinleri.
 * ÇEVRİLMEZ: parça numarası, Ref Des, insert kodu (DB-13W3), pin boyutu
 *            etiketleri (16 / 22D), pin numaraları — hepsi katalog ya da proje
 *            verisidir. Ayrıca data/inserts.js'in ürettiği `rep.reason` gibi
 *            çekirdek metinler; onlar bu ajanın dosyalarında değildir ve
 *            oldukları dilde geçirilir (bkz. dosya sonundaki not).
 */
(function () {
  let container, getState, onChange, onEdit;
  let globalView = null;   // null = her konektör kendi ayarını kullanır
  const selectedPins = new WeakMap();
  const lastDrawnFaces = new WeakMap();

  const SVG_NS = 'http://www.w3.org/2000/svg';

  /* ================= Çeviri sözlüğü =================
   * Sözlük bu dosyada durur (core/i18n.js bölüm 4); yerel yedeğin gerekçesi
   * ui/notes.js başındaki notta. */
  const TEXT = {
    tr: {
      'ui.faces.title': 'Konektör Yüz Diyagramları',
      'ui.faces.sub': '{n} konektör · pin yerleşimi, pin numaraları, pin boyutu ve doluluk durumu',
      'ui.faces.viewOwn': 'Konektör Ayarı',
      'ui.faces.viewOwn.title': 'Her konektör kendi görünüş yönünü kullanır',
      'ui.faces.viewMating': 'Tümü Kontakt Tarafı',
      'ui.faces.viewMating.title': 'Tüm diyagramları eşleşme yüzünden göster',
      'ui.faces.viewRear': 'Tümü Lehim Tarafı',
      'ui.faces.viewRear.title': 'Tüm diyagramları kablo/lehim tarafından göster',
      'ui.faces.hint': 'Kontak tarafı görünüşü konektöre eşleşme yüzünden bakışı, kablo tarafı görünüşü ' +
        'kablo tarafından bakışı gösterir; ikincisi birincinin yatay aynasıdır ve pin numaraları değişmez. ' +
        'Yeşil pinler bağlı, turuncu pinler tıpalı, mavi pinlerde kontak takılıdır. Kesik çerçeve, bağlantı bekleyen pini gösterir. Kontak boyutu, pin yerleşimi karışık boyutluysa ' +
        'pin numarasının altına yazılır; tek boyutlu düzende kartın altında bir kez belirtilir. ' +
        'Pinde yazılı boyut pinin kabul ettiğinden farklıysa pin kırmızı çerçevelenir. ' +
        'Düzen çözülemeyen konektörlerde boyut gösterilmez. Bu sayfa PDF çıktısına da eklenir.',
      'ui.faces.empty': 'Henüz konektör tanımlanmadı (Blok Şema sayfası).',
      'ui.faces.noSizeTable': 'pin boyutu tablosu yüklü değil',
      'ui.faces.sizeUnresolved': 'pin boyutu çözülemedi',
      'ui.faces.tip.cavitySize': '  ·  pin boyutu {size}',
      'ui.faces.tip.pinSays': ' — pinde {size} yazılı',
      'ui.faces.tip.notInInsert': '  ·  {size} boyutu bu düzende yok',
      'ui.faces.tip.sizeUnknown': '  ·  pin boyutu bilinmiyor: {reason}',
      'ui.faces.tip.notDefined': 'tanımlı değil',
      'ui.faces.fill': '{used} bağlı · {plugged} tıpalı · {free} boş / {total} pin',
      'ui.faces.insert': 'Pin Yerleşimi {code}',
      'ui.faces.sizeUndefined': 'Pin boyutu: tanımlı değil',
      'ui.faces.sizeUndefinedWhy': 'Pin boyutu: tanımlı değil ({reason})',
      'ui.faces.mismatch': '⚠ {n} pinde kontak boyutu uyumsuz: {list}',
      'ui.faces.toMating': '⇄ Kontakt Tarafına Çevir',
      'ui.faces.toRear': '⇄ Lehim Tarafına Çevir',
      'ui.faces.edit': 'Düzenle',
      'ui.faces.openDrawing': 'Blok Şema’da aç',
      'ui.faces.pinDetails': '{ref} · {pin}',
      'ui.faces.unconnectedInstalled': '{n} kontak takılı ve bağlantısız',
      'ui.faces.exploded': 'Arka parçaları göster',
      'ui.faces.exploded.schematic': 'Kayıtlı parçalar · Şematik montaj ekseni',
      'ui.faces.numbering.review': 'Pin numarası değişiklikleri',
      'ui.faces.numbering.duplicates': 'Yinelenen etiketler: {labels}',
      'ui.faces.numbering.notes': 'Pin konumları ve bağlantı kimlikleri korunur. Gruptan türetilen kontak boyutlarını da kontrol edin.',
      'ui.faces.layout.edit': 'Pin Yerleşimini Düzenle',
      'ui.faces.layout.heading': '{ref} · Pin Yerleşimi',
      'ui.faces.layout.side': 'Önizleme yönü',
      'ui.faces.layout.mating': 'Kontak tarafı',
      'ui.faces.layout.rear': 'Kablo tarafı',
      'ui.faces.layout.rings': 'Merkez ve halka pin adetleri',
      'ui.faces.layout.ringsHint': '{count} pin. Merkez boşsa 0, doluysa 1 ile başlayın.',
      'ui.faces.layout.ringsPreview': 'Halkaları Önizle',
      'ui.faces.layout.ringsInvalid': 'Sayıları + ile ayırın. Merkez 0 veya 1, halka adetleri pozitif ve toplam {count} olmalı.',
      'ui.faces.layout.ringsAdvanced': 'Halka açıları ve boş konumlar',
      'ui.faces.layout.ringNumber': 'Halka {n}',
      'ui.faces.layout.startAngle': 'Başlangıç açısı (°)',
      'ui.faces.layout.radius': 'Yarıçap (çizim birimi)',
      'ui.faces.layout.slots': 'Toplam konum',
      'ui.faces.layout.skipped': 'Boş konumlar',
      'ui.faces.layout.ringUnits': 'Açı saat 12 yönünden saat yönüne ölçülür. Boş konumları, ilk konum 1 olacak şekilde virgülle ayırın.',
      'ui.faces.layout.badRingGeometry': 'Halka açılarını, yarıçaplarını ve boş konumları kontrol edin. Toplam konum eksi boş konum, pin sayısına eşit olmalı.',
      'ui.faces.layout.referenceRadius': 'Sabit çerçeve yarıçapı (çizim birimi)',
      'ui.faces.layout.pending': 'Kayıtlı özel pin dizilimi bu parçada doğrulanamadı. Şematik yerleşim gösteriliyor.',
      'ui.faces.layout.prior': 'Önceki pin konumları',
      'ui.faces.layout.previewPrior': 'Önceki konumları önizle',
      'ui.faces.layout.pin': 'Pin',
      'ui.faces.layout.pinChoice': 'Pin {pin}',
      'ui.faces.layout.coordinates': 'Pinleri sürükleyin veya koordinatlarını girin. X sağa, Y aşağıya artar. Değerler kontak tarafına göre çizim birimidir.',
      'ui.faces.layout.overlap': 'Pinler birbirine çok yakın. Çizimde aralarında boşluk bırakın.',
      'ui.faces.layout.overlapNames': 'Pin {a} ve pin {b} üst üste geliyor.',
      'ui.faces.layout.boundary': 'Pinler sabit çerçevenin dışına çıkıyor veya çerçevenin ölçüsü geçersiz.',
      'ui.faces.layout.invalid': 'X ve Y için geçerli bir çizim koordinatı girin.',
      'ui.faces.layout.reset': 'Otomatik Yerleşime Dön',
      'ui.faces.layout.cancel': 'Vazgeç',
      'ui.faces.layout.apply': 'Uygula'
    },
    en: {
      'ui.faces.title': 'Connector Face Diagrams',
      'ui.faces.sub': '{n} connectors · cavity layout, pin numbers, cavity size and fill state',
      'ui.faces.viewOwn': 'Per Connector',
      'ui.faces.viewOwn.title': 'Each connector uses its own view direction',
      'ui.faces.viewMating': 'All Mating Side',
      'ui.faces.viewMating.title': 'Show every diagram from the mating face',
      'ui.faces.viewRear': 'All Rear Side',
      'ui.faces.viewRear.title': 'Show every diagram from the wire/solder side',
      'ui.faces.hint': 'The mating-side view looks at the connector from its mating face; the rear-side view looks at it ' +
        'from the wire side. The second is the horizontal mirror of the first and the pin numbers do not change. ' +
        'Green pins are connected, orange pins are plugged, and blue pins have an installed contact. A dashed outline marks a pin awaiting connection. Contact size is written under the pin number when ' +
        'the insert arrangement is mixed-size; in a single-size arrangement it is stated once below the card. ' +
        'If the size written on the pin differs from the size the cavity accepts, the cavity is outlined in red. ' +
        'No size is shown for connectors whose arrangement cannot be resolved. This page is also added to the PDF output.',
      'ui.faces.empty': 'No connector has been defined yet (Block Diagram page).',
      'ui.faces.noSizeTable': 'the cavity size table is not loaded',
      'ui.faces.sizeUnresolved': 'cavity size could not be resolved',
      'ui.faces.tip.cavitySize': '  ·  cavity size {size}',
      'ui.faces.tip.pinSays': ' — pin says {size}',
      'ui.faces.tip.notInInsert': '  ·  size {size} does not exist in this arrangement',
      'ui.faces.tip.sizeUnknown': '  ·  cavity size unknown: {reason}',
      'ui.faces.tip.notDefined': 'not defined',
      'ui.faces.fill': '{used} connected · {plugged} plugged · {free} unused / {total} pins',
      'ui.faces.insert': 'Insert {code}',
      'ui.faces.sizeUndefined': 'Cavity size: not defined',
      'ui.faces.sizeUndefinedWhy': 'Cavity size: not defined ({reason})',
      'ui.faces.mismatch': '⚠ contact size mismatch in {n} cavities: {list}',
      'ui.faces.toMating': '⇄ Flip to Mating Side',
      'ui.faces.toRear': '⇄ Flip to Rear Side',
      'ui.faces.edit': 'Edit',
      'ui.faces.openDrawing': 'Open in Block Diagram',
      'ui.faces.pinDetails': '{ref} · {pin}',
      'ui.faces.unconnectedInstalled': '{n} installed and unconnected contacts',
      'ui.faces.exploded': 'Show rear parts',
      'ui.faces.exploded.schematic': 'Recorded parts · Schematic mounting axis',
      'ui.faces.numbering.review': 'Pin number changes',
      'ui.faces.numbering.duplicates': 'Duplicate labels: {labels}',
      'ui.faces.numbering.notes': 'Pin positions and connection identities are retained. Review any contact sizes inherited from pin groups.',
      'ui.faces.layout.edit': 'Edit Pin Layout',
      'ui.faces.layout.heading': '{ref} · Pin Layout',
      'ui.faces.layout.side': 'Preview side',
      'ui.faces.layout.mating': 'Mating side',
      'ui.faces.layout.rear': 'Wire side',
      'ui.faces.layout.rings': 'Center and ring pin counts',
      'ui.faces.layout.ringsHint': '{count} pins. Start with 0 for an empty center or 1 for an occupied center.',
      'ui.faces.layout.ringsPreview': 'Preview Rings',
      'ui.faces.layout.ringsInvalid': 'Separate counts with +. The center must be 0 or 1, ring counts must be positive, and the total must be {count}.',
      'ui.faces.layout.ringsAdvanced': 'Ring angles and vacant positions',
      'ui.faces.layout.ringNumber': 'Ring {n}',
      'ui.faces.layout.startAngle': 'Start angle (°)',
      'ui.faces.layout.radius': 'Radius (drawing units)',
      'ui.faces.layout.slots': 'Total positions',
      'ui.faces.layout.skipped': 'Vacant positions',
      'ui.faces.layout.ringUnits': 'Angles start at 12 o’clock and increase clockwise. List vacant positions separated by commas, with the first position numbered 1.',
      'ui.faces.layout.badRingGeometry': 'Check the ring angles, radii and vacant positions. The total positions less the vacant positions must equal the pin count.',
      'ui.faces.layout.referenceRadius': 'Fixed frame radius (drawing units)',
      'ui.faces.layout.pending': 'The saved custom pin arrangement could not be confirmed for this part. A schematic arrangement is displayed.',
      'ui.faces.layout.prior': 'Previous pin positions',
      'ui.faces.layout.previewPrior': 'Preview previous positions',
      'ui.faces.layout.pin': 'Pin',
      'ui.faces.layout.pinChoice': 'Pin {pin}',
      'ui.faces.layout.coordinates': 'Drag pins or enter their coordinates. X increases to the right and Y downward. Values use drawing units from the mating side.',
      'ui.faces.layout.overlap': 'Pins are too close together. Leave a gap between them.',
      'ui.faces.layout.overlapNames': 'Pin {a} overlaps with pin {b}.',
      'ui.faces.layout.boundary': 'Pins extend beyond the fixed frame or the frame has an invalid size.',
      'ui.faces.layout.invalid': 'Enter valid drawing coordinates for X and Y.',
      'ui.faces.layout.reset': 'Reset to Automatic',
      'ui.faces.layout.cancel': 'Cancel',
      'ui.faces.layout.apply': 'Apply'
    }
  };

  let REGISTERED = false;
  function ensureRegistered() {
    if (REGISTERED || typeof window === 'undefined' || !window.HI18n) return;
    HI18n.register(TEXT);
    REGISTERED = true;
  }
  function localText(key, lang, vars) {
    const map = TEXT[lang] || TEXT.tr;
    const tpl = Object.prototype.hasOwnProperty.call(map, key) ? map[key]
      : (Object.prototype.hasOwnProperty.call(TEXT.tr, key) ? TEXT.tr[key] : key);
    if (!vars) return tpl;
    return String(tpl).replace(/\{([A-Za-z0-9_]+)\}/g, (m, n) =>
      (Object.prototype.hasOwnProperty.call(vars, n) ? String(vars[n] == null ? '' : vars[n]) : m));
  }
  function T(key, vars) {
    if (typeof window !== 'undefined' && window.HI18n) { ensureRegistered(); return HI18n.t(key, vars); }
    return localText(key, 'tr', vars);
  }

  ensureRegistered();

  /* Pin boyutu katmanının stili — render/face.js CSS'ine EKLENİR. */
  const SIZE_CSS = [
    '.fc-cav-size { font-size: 7.5px; font-weight: 700; fill: #5a6b7a; }',
    '.fc-cav-bad .fc-contact { stroke: #b93a3a; stroke-width: 2.8; fill: #fbe3e0; }',
    '.fc-cav-bad .fc-cav-size { fill: #b93a3a; }',
    '.fc-cav-bad .fc-label { fill: #8c2b2b; }',
    /* Kart altındaki uyarı şeridi (SVG dışı) */
    '.face-size-bad { color: #b93a3a; font-weight: 700; }'
  ].join('\n');

  function h(tag, cls, text) {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }

  /* .fc-contact öğesinin merkezi ve yarıçapı (daire ya da kare pin). */
  function contactBox(el) {
    if (!el) return null;
    if (el.tagName === 'circle') {
      const r = parseFloat(el.getAttribute('r')) || 0;
      return { cx: parseFloat(el.getAttribute('cx')) || 0, cy: parseFloat(el.getAttribute('cy')) || 0, r: r };
    }
    if (el.tagName === 'rect') {
      const w = parseFloat(el.getAttribute('width')) || 0;
      const ht = parseFloat(el.getAttribute('height')) || 0;
      return {
        cx: (parseFloat(el.getAttribute('x')) || 0) + w / 2,
        cy: (parseFloat(el.getAttribute('y')) || 0) + ht / 2,
        r: Math.max(w, ht) / 2
      };
    }
    return null;
  }

  /* Üretilmiş SVG'ye pin boyutu katmanını işler.
   * Dönüş: { decidable, reason, code, shown, mismatches } */
  function decorateSizes(svgBox, conn) {
    const out = { decidable: false, reason: '', code: null, distribution: '', shown: 0, mismatches: [] };
    if (!svgBox || !window.HInserts || !HInserts.connectorSizeReport) {
      out.reason = T('ui.faces.noSizeTable');
      return out;
    }

    let rep;
    try { rep = HInserts.connectorSizeReport(conn); } catch (e) { rep = null; }
    if (!rep) { out.reason = T('ui.faces.sizeUnresolved'); return out; }
    out.decidable = rep.decidable;
    /* rep.reason ÇEKİRDEK metnidir (data/inserts.js). Bu ajanın dosyası
       olmadığı için çevirisi yoktur ve olduğu gibi taşınır: yanlış dilde bir
       gerekçe, hiç gerekçe olmamasından iyidir. */
    out.reason = rep.reason;
    out.code = rep.code;
    out.distribution = rep.arrangement
      ? (rep.arrangement.sizeGroups || []).map((g) => g.size + '×' + g.count).join(' + ') : '';

    /* Karışık düzen: insertte birden çok kontak boyutu var. */
    const mixed = rep.arrangement && (rep.arrangement.sizeGroups || []).length > 1;
    out.mixed = !!mixed;

    const byPin = {};
    rep.pins.forEach((row) => { byPin[row.pinId] = row; });

    svgBox.querySelectorAll('.fc-cav[data-pin]').forEach((g) => {
      const row = byPin[g.getAttribute('data-pin')];
      if (!row) return;

      const bad = row.status === 'mismatch' || row.status === 'not-in-insert';
      if (bad) {
        g.setAttribute('class', (g.getAttribute('class') || '') + ' fc-cav-bad');
        out.mismatches.push(row);
      }

      /* Başlığa (tooltip) pin boyutu bilgisi eklenir. Boyut DEĞERLERİ
         (16, 22D…) katalog verisidir; yalnızca çerçeve cümlesi çevrilir. */
      const title = g.querySelector('title');
      if (title) {
        const extra = row.expectedKnown
          ? (T('ui.faces.tip.cavitySize', { size: row.expected }) +
            (bad ? T('ui.faces.tip.pinSays', { size: row.actual }) : ''))
          : (row.status === 'not-in-insert'
            ? T('ui.faces.tip.notInInsert', { size: row.actual })
            : T('ui.faces.tip.sizeUnknown', { reason: row.expectedReason || T('ui.faces.tip.notDefined') }));
        title.textContent = title.textContent + extra;
      }

      /* Boyut yazısı: karışık düzende her bilinen pinde, tek boyutlu
       * düzende yalnızca uyumsuz pinlerde. Uyumsuzda PİNDE YAZILI boyut
       * gösterilir — hata gözle okunsun diye. */
      const text = bad ? row.actual : (mixed && row.expectedKnown ? row.expected : null);
      if (!text) return;
      const box = contactBox(g.querySelector('.fc-contact'));
      if (!box || box.r <= 0) return;

      /* Numara pinin ortasında duruyor; boyut yazısına yer açmak için
       * yukarı kaydırılır (render/face.js'e dokunmadan, DOM üzerinde). */
      const num = g.querySelector('.fc-label');
      if (num) num.setAttribute('y', (box.cy + box.r * 0.02).toFixed(1));

      const t = document.createElementNS(SVG_NS, 'text');
      t.setAttribute('x', box.cx.toFixed(1));
      t.setAttribute('y', (box.cy + box.r * 0.72).toFixed(1));
      t.setAttribute('text-anchor', 'middle');
      t.setAttribute('class', 'fc-cav-size');
      t.setAttribute('style', 'font-size:' + (box.r * 0.40).toFixed(1) + 'px');
      t.textContent = text;
      g.appendChild(t);
      out.shown++;
    });

    return out;
  }

  function openPinLayout(state, conn, view, lang, trigger) {
    const initial = HFace.editablePinPositions(conn);
    const prior = HFace.pinPositionsStatus(conn);
    const initiallyCustom = prior.status !== 'automatic';
    const initialRadius = HFace.faceReferenceRadius(conn);
    const pins = HSchema.signalPins(conn);
    const initialById = new Map(initial.map((point) => [point.pinId, point]));
    const limit = HFace.MAX_PIN_COORD;
    let draft = initial.map((point) => ({ ...point }));
    let automatic = !initiallyCustom;
    let activeDrag = null;
    let side = view === 'rear' ? 'rear' : 'mating';

    const text = (key, vars) => T('ui.faces.layout.' + key, vars);
    const dialog = h('dialog', 'modal-box face-editor');
    dialog.dataset.faceEditor = conn.id;
    const heading = h('h2', null, text('heading', { ref: conn.refDes }));
    heading.id = 'face-editor-title';
    dialog.setAttribute('aria-labelledby', heading.id);

    const sideButtons = h('div', 'tbtn-group face-editor-sides');
    sideButtons.setAttribute('role', 'group');
    sideButtons.setAttribute('aria-label', text('side'));
    ['mating', 'rear'].forEach((value) => {
      const button = h('button', 'tbtn', text(value));
      button.type = 'button';
      button.dataset.faceSide = value;
      button.addEventListener('click', () => {
        if (activeDrag) return;
        if (side === value) return;
        side = value;
        drawPreview('flip');
      });
      sideButtons.appendChild(button);
    });
    const preview = h('div', 'print-surface face-editor-preview');
    preview.dataset.facePreview = '';

    const controls = h('div', 'face-editor-controls');
    const ringsLabel = h('label', null, text('rings'));
    ringsLabel.htmlFor = 'face-editor-rings';
    const ringsInput = h('input');
    ringsInput.id = ringsLabel.htmlFor;
    ringsInput.dataset.faceRings = '';
    ringsInput.placeholder = '1+6+7';
    ringsInput.value = pins.length === 14 ? '1+6+7' : '';
    ringsInput.autocomplete = 'off';
    const ringsPreview = h('button', 'tbtn', text('ringsPreview'));
    ringsPreview.type = 'button';
    ringsPreview.dataset.faceRingsPreview = '';
    const ringsRow = h('div', 'face-editor-ring-row');
    ringsRow.append(ringsInput, ringsPreview);
    const ringsHint = h('p', 'face-editor-hint', text('ringsHint', { count: pins.length }));
    ringsHint.id = 'face-editor-rings-hint';
    ringsHint.setAttribute('aria-live', 'polite');
    ringsInput.setAttribute('aria-describedby', ringsHint.id);
    const ringAdvanced = h('details', 'face-editor-ring-options');
    const ringFields = h('div', 'face-editor-ring-fields');
    ringAdvanced.append(h('summary', null, text('ringsAdvanced')),
      h('p', 'face-editor-hint', text('ringUnits')), ringFields);
    function numericField(labelText, axis, value) {
      const label = h('label', null, labelText);
      const input = h('input');
      input.type = 'number';
      input.step = 'any';
      input.dataset.faceRingSetting = axis;
      input.value = value ?? '';
      label.append(input);
      return { label, input };
    }
    const frame = numericField(text('referenceRadius'), 'frame', initialRadius);
    function ringCounts() {
      const value = ringsInput.value.trim();
      return /^[01](?:\s*\+\s*[1-9]\d*)+$/.test(value) ? value.split('+').map(Number) : null;
    }
    function refreshRingFields() {
      ringFields.replaceChildren();
      const counts = ringCounts();
      if (!counts || counts.reduce((sum, value) => sum + value, 0) !== pins.length) return;
      counts.slice(1).forEach((count, index) => {
        const fieldset = h('fieldset');
        fieldset.append(h('legend', '', text('ringNumber', { n: index + 1 })),
          numericField(text('startAngle'), 'startDeg', 0).label,
          numericField(text('radius'), 'radius').label, numericField(text('slots'), 'slotCount', count).label);
        const skipped = h('input');
        skipped.dataset.faceRingSetting = 'skipped';
        skipped.placeholder = '2,5';
        const skippedLabel = h('label', '', text('skipped'));
        skippedLabel.append(skipped);
        fieldset.append(skippedLabel);
        ringFields.append(fieldset);
      });
    }
    refreshRingFields();

    const pinLabel = h('label', null, text('pin'));
    const pinSelect = h('select');
    pinSelect.id = 'face-editor-pin';
    pinSelect.dataset.facePin = '';
    pinLabel.htmlFor = pinSelect.id;
    pins.forEach((pin, index) => {
      const option = h('option', null, text('pinChoice', { pin: pin.num }));
      option.value = String(index);
      pinSelect.appendChild(option);
    });

    const coordinateHint = h('p', 'face-editor-hint', text('coordinates'));
    coordinateHint.id = 'face-editor-coordinate-hint';
    const coordinateFields = h('div', 'modal-grid face-editor-coordinate-fields');
    const inputs = ['x', 'y'].map((axis) => {
      const label = h('label', null, axis.toUpperCase());
      const input = h('input');
      input.type = 'number';
      input.step = 'any';
      input.min = -limit;
      input.max = limit;
      input.dataset.faceAxis = axis;
      input.setAttribute('aria-describedby', coordinateHint.id);
      label.appendChild(input);
      coordinateFields.appendChild(label);
      return input;
    });
    const status = h('div', 'face-editor-status');
    status.setAttribute('role', 'status');
    controls.append(ringsLabel, ringsRow, ringsHint, ringAdvanced, frame.label, pinLabel, pinSelect,
      coordinateFields, coordinateHint, status);
    if (prior.status !== 'saved' && prior.points) {
      const details = h('details', 'face-editor-prior');
      const records = h('ul');
      for (const point of prior.points) {
        const name = pins.find(pin => pin.id === point.pinId)?.num;
        records.append(h('li', '', text('pinChoice', { pin: name }) +
          ' · X ' + (point.x ?? '—') + ' · Y ' + (point.y ?? '—')));
      }
      details.append(h('summary', '', text('prior')), h('p', 'face-editor-hint', text('pending')), records);
      if (prior.recoverable) {
        const recover = h('button', 'tbtn', text('previewPrior'));
        recover.type = 'button';
        recover.addEventListener('click', () => {
          if (activeDrag) return;
          draft = prior.points.map(point => ({ ...point }));
          automatic = false;
          showCoordinates();
          drawPreview('flip');
        });
        details.append(recover);
      }
      controls.prepend(details);
    }

    const actions = h('div', 'modal-actions face-editor-actions');
    const reset = h('button', 'btn-secondary', text('reset'));
    const cancel = h('button', 'btn-secondary', text('cancel'));
    const apply = h('button', null, text('apply'));
    reset.type = cancel.type = apply.type = 'button';
    reset.dataset.faceReset = '';
    cancel.dataset.faceCancel = '';
    apply.dataset.faceApply = '';
    actions.append(reset, cancel, apply);
    const layout = h('div', 'face-editor-layout');
    layout.append(preview, controls);
    dialog.append(heading, sideButtons, layout, actions);

    function selectedPoint() {
      const pin = pins[Number(pinSelect.value)];
      return draft.find((point) => point.pinId === pin.id);
    }

    function showCoordinates() {
      const point = selectedPoint();
      inputs.forEach((input) => { input.value = String(Math.round(point[input.dataset.faceAxis] * 100) / 100); });
    }

    function referenceRadius() {
      return frame.input.value === '' ? null : frame.input.valueAsNumber;
    }

    function updateStatus() {
      const badInput = inputs.some((input) => input.value === '' || !input.validity.valid);
      inputs.forEach((input) => input.setAttribute('aria-invalid', String(input.value === '' || !input.validity.valid)));
      const problem = badInput ? 'invalid' : frame.input.validity.badInput
        ? 'boundary' : HFace.pinPositionsProblem(conn, draft, referenceRadius());
      const changed = automatic ? initiallyCustom : draft.some((point) => {
        const original = initialById.get(point.pinId);
        return Math.abs(point.x - original.x) >= 1e-6 || Math.abs(point.y - original.y) >= 1e-6;
      });
      const overlap = problem === 'overlap' ? HFace.overlappingPinIds(draft) : [];
      const pinNumber = id => pins.find(pin => pin.id === id)?.num;
      status.textContent = overlap.length
        ? text('overlapNames', { a: pinNumber(overlap[0]), b: pinNumber(overlap[1]) })
        : problem ? text(problem) : '';
      const frameChanged = initialRadius !== referenceRadius();
      reset.disabled = automatic;
      apply.disabled = !!problem || (!changed && !frameChanged) || !!activeDrag;
    }

    function selectPin(index) {
      pinSelect.value = index;
      showCoordinates();
      preview.querySelectorAll('[data-face-pin-index]').forEach((group) => {
        group.classList.toggle('face-editor-selected', group.dataset.facePinIndex === index);
      });
      updateStatus();
    }

    function drawPreview(effect, ringIds = [], ringStarts = []) {
      const radius = referenceRadius();
      const model = { ...conn, faceReferenceRadius: radius, facePinContext: undefined };
      preview.innerHTML = HFace.buildSvg(model, {
        state, lang, view: side, draftPositions: automatic ? null : draft
      });
      preview.querySelectorAll('[data-face-pin-index]').forEach((group) => {
        group.classList.add('face-editor-pin');
        group.classList.toggle('face-editor-selected', group.dataset.facePinIndex === pinSelect.value);
        if (effect === 'rings') {
          group.classList.add('face-ring-enter');
          group.style.setProperty('--face-ring-step', String(Math.min(4, ringIds[Number(group.dataset.facePinIndex)] || 0)));
        } else if (effect === 'flip' && group.dataset.facePinIndex === pinSelect.value) {
          group.classList.add('face-pin-flip');
        }
      });
      if (effect === 'rings' && ringStarts.some(Number.isFinite)) {
        const svg = preview.querySelector('svg');
        const insert = HFace.computeLayout(model, draft).insertR;
        if (svg && Number.isFinite(insert)) {
          const guide = document.createElementNS(SVG_NS, 'g');
          guide.setAttribute('class', 'face-angle-guide');
          guide.setAttribute('aria-hidden', 'true');
          const mirror = side === 'rear' ? -1 : 1;
          ringStarts.forEach((deg, index) => {
            if (!Number.isFinite(deg) || deg % 360 === 0) return;
            const angle = (deg % 360) * Math.PI / 180;
            const radius = Math.max(insert * .38, insert + 6 - index * 7);
            const path = document.createElementNS(SVG_NS, 'path');
            const x = mirror * radius * Math.sin(angle);
            const y = -radius * Math.cos(angle);
            path.setAttribute('d', 'M0,' + (-radius) + ' A' + radius + ',' + radius + ' 0 ' +
              (Math.abs(deg % 360) > 180 ? '1' : '0') + ' ' + (angle * mirror > 0 ? '1' : '0') + ' ' + x + ',' + y);
            const mark = document.createElementNS(SVG_NS, 'circle');
            mark.setAttribute('cx', x);
            mark.setAttribute('cy', y);
            mark.setAttribute('r', '2.7');
            guide.append(path, mark);
          });
          svg.append(guide);
        }
      }
      sideButtons.querySelectorAll('button').forEach((button) => {
        const active = button.dataset.faceSide === side;
        button.classList.toggle('on', active);
        button.setAttribute('aria-pressed', String(active));
      });
      updateStatus();
    }

    function clearRingError() {
      ringsInput.removeAttribute('aria-invalid');
      ringsHint.textContent = text('ringsHint', { count: pins.length });
    }

    function showRings() {
      if (activeDrag) return;
      const counts = ringCounts();
      const validCounts = counts && counts.reduce((sum, count) => sum + count, 0) === pins.length;
      const settings = [...ringFields.querySelectorAll('fieldset')].map(fieldset => {
        const entry = Object.fromEntries([...fieldset.querySelectorAll('input')].map(input => [
          input.dataset.faceRingSetting, input.dataset.faceRingSetting === 'skipped'
            ? input.value.split(',').map(value => value.trim()).filter(Boolean).map(Number)
            : input.value === '' ? undefined : input.valueAsNumber
        ]));
        return entry;
      });
      const points = validCounts && HFace.ringPinPositions(conn, counts, settings, referenceRadius());
      if (!points) {
        ringsInput.setAttribute('aria-invalid', 'true');
        ringsHint.textContent = text(validCounts ? 'badRingGeometry' : 'ringsInvalid', { count: pins.length });
        ringsInput.focus();
        return;
      }
      clearRingError();
      draft = points;
      automatic = false;
      showCoordinates();
      drawPreview('rings', counts.flatMap((count, index) => Array(count).fill(index)),
        settings.map(setting => setting.startDeg));
    }

    pinSelect.addEventListener('change', () => selectPin(pinSelect.value));
    ringsInput.addEventListener('input', () => { clearRingError(); refreshRingFields(); });
    ringsPreview.addEventListener('click', showRings);
    frame.input.addEventListener('input', () => {
      if (!activeDrag) {
        automatic = false;
        drawPreview();
      }
    });
    ringsInput.addEventListener('keydown', (event) => {
      if (event.key === 'Enter') {
        event.preventDefault();
        showRings();
      }
    });
    inputs.forEach((input) => input.addEventListener('input', () => {
      if (activeDrag) return;
      if (input.value === '' || !input.validity.valid) {
        updateStatus();
        return;
      }
      selectedPoint()[input.dataset.faceAxis] = input.valueAsNumber;
      automatic = false;
      drawPreview();
    }));

    preview.addEventListener('pointerdown', (event) => {
      if (activeDrag || event.button !== 0) return;
      const group = event.target.closest('.face-editor-pin');
      if (!group) return;
      selectPin(group.dataset.facePinIndex);
      const transform = group.ownerSVGElement.getScreenCTM();
      if (!transform) return;
      const inverse = transform.inverse();
      const start = new DOMPoint(event.clientX, event.clientY).matrixTransform(inverse);
      const point = selectedPoint();
      activeDrag = {
        id: event.pointerId, group, inverse, start, point, automatic,
        x: point.x, y: point.y, clientX: event.clientX, clientY: event.clientY, moved: false
      };
      preview.setPointerCapture(event.pointerId);
      event.preventDefault();
      updateStatus();
    });
    preview.addEventListener('pointermove', (event) => {
      const drag = activeDrag;
      if (!drag || drag.id !== event.pointerId) return;
      if (!drag.moved && Math.hypot(event.clientX - drag.clientX, event.clientY - drag.clientY) < 3) return;
      const position = new DOMPoint(event.clientX, event.clientY).matrixTransform(drag.inverse);
      const mirror = side === 'rear' ? -1 : 1;
      drag.moved = true;
      automatic = false;
      drag.point.x = Math.max(-limit, Math.min(limit, Math.round((drag.x + (position.x - drag.start.x) * mirror) * 100) / 100));
      drag.point.y = Math.max(-limit, Math.min(limit, Math.round((drag.y + position.y - drag.start.y) * 100) / 100));
      drag.group.setAttribute('transform', 'translate(' + ((drag.point.x - drag.x) * mirror) + ',' + (drag.point.y - drag.y) + ')');
      showCoordinates();
      updateStatus();
    });
    function finishDrag(event, cancelled) {
      const drag = activeDrag;
      if (!drag || drag.id !== event.pointerId) return;
      activeDrag = null;
      if (cancelled) {
        drag.point.x = drag.x;
        drag.point.y = drag.y;
        automatic = drag.automatic;
      }
      showCoordinates();
      drawPreview();
    }
    preview.addEventListener('pointerup', (event) => finishDrag(event, false));
    preview.addEventListener('pointercancel', (event) => finishDrag(event, true));
    preview.addEventListener('lostpointercapture', (event) => finishDrag(event, true));

    reset.addEventListener('click', () => {
      if (activeDrag) return;
      draft = HFace.editablePinPositions(conn, { automatic: true });
      automatic = true;
      frame.input.value = '';
      clearRingError();
      showCoordinates();
      drawPreview();
    });
    cancel.addEventListener('click', () => dialog.close());
    apply.addEventListener('click', () => {
      if (apply.disabled) return;
      const current = getState();
      const liveConnector = current === state && current.connectors.find((item) => item.id === conn.id);
      const changed = liveConnector === conn &&
        HFace.applyPinPositions(conn, automatic ? null : draft, { referenceRadius: referenceRadius() });
      dialog.close();
      if (changed) onChange('face-pin-positions');
    });
    dialog.addEventListener('keydown', (event) => {
      event.stopPropagation();
      if (window.HDialogKeyboard) HDialogKeyboard.trapTab(event, dialog);
    });
    dialog.addEventListener('close', () => {
      dialog.remove();
      const button = trigger.isConnected ? trigger : Array.from(container.querySelectorAll('[data-face-layout-edit]'))
        .find((item) => item.dataset.faceLayoutEdit === String(conn.id));
      if (button) button.focus({ preventScroll: true });
    });

    showCoordinates();
    drawPreview();
    document.body.appendChild(dialog);
    dialog.showModal();
    ringsInput.focus({ preventScroll: true });
  }

  function render() {
    const state = getState();
    container.innerHTML = '';

    const header = h('div', 'panel-header');
    const left = h('div');
    left.appendChild(h('h2', null, T('ui.faces.title')));
    left.appendChild(h('div', 'panel-sub', T('ui.faces.sub', { n: state.connectors.length })));
    header.appendChild(left);

    const actions = h('div', 'panel-actions');
    const mk = (labelKey, val, titleKey) => {
      const b = h('button', 'tbtn' + (globalView === val ? ' on' : ''), T(labelKey));
      b.title = T(titleKey);
      b.addEventListener('click', () => { globalView = val; render(); });
      return b;
    };
    actions.appendChild(mk('ui.faces.viewOwn', null, 'ui.faces.viewOwn.title'));
    actions.appendChild(mk('ui.faces.viewMating', 'mating', 'ui.faces.viewMating.title'));
    actions.appendChild(mk('ui.faces.viewRear', 'rear', 'ui.faces.viewRear.title'));
    header.appendChild(actions);
    container.appendChild(header);

    container.appendChild(h('div', 'panel-hint', T('ui.faces.hint')));

    if (!state.connectors.length) {
      container.appendChild(h('div', 'empty-note', T('ui.faces.empty')));
      return;
    }

    const style = document.createElement('style');
    style.textContent = HFace.CSS + '\n' + SIZE_CSS;
    container.appendChild(style);

    const grid = h('div', 'face-grid');
    state.connectors.forEach((c) => {
      const view = globalView || c.faceView || 'mating';
      const card = h('div', 'face-card');

      const svgBox = h('div', 'face-card-svg print-surface');
      const lang = window.HI18n ? HI18n.getUiLang() : 'tr';
      svgBox.innerHTML = HFace.buildSvg(c, { state, view, lang });
      card.appendChild(svgBox);

      const sizeInfo = decorateSizes(svgBox, c);

      const pinDetails = h('div', 'face-card-meta face-pin-details');
      const pinText = h('span');
      pinText.setAttribute('role', 'status');
      const openDrawing = h('button', 'tbtn', T('ui.faces.openDrawing'));
      openDrawing.type = 'button';
      openDrawing.addEventListener('click', () => {
        HDiagram.setSelection({ type: 'connector', id: c.id });
        if (window.HApp) HApp.switchTab('diagram');
      });
      pinDetails.append(pinText, openDrawing);
      const pinGroups = [...svgBox.querySelectorAll('.fc-cav[data-pin]')];
      const pins = new Map(c.pins.map(pin => [String(pin.id), pin]));
      const previousFace = lastDrawnFaces.get(c);
      const currentStates = new Map();
      function selectPin(pinId, flipped) {
        const pin = pins.get(pinId);
        if (pin) selectedPins.set(c, pinId);
        else selectedPins.delete(c);
        for (const group of pinGroups) {
          const picked = !!pin && group.dataset.pin === pinId;
          group.classList.toggle('face-pin-active', picked);
          group.classList.toggle('face-pin-flip', picked && flipped);
          group.setAttribute('aria-pressed', String(picked));
        }
        pinDetails.hidden = !pin;
        pinText.textContent = pin ? [T('ui.faces.pinDetails', { ref: c.refDes, pin: pin.num }),
          pin.signal, pin.contactPartNumber].filter(Boolean).join(' · ') : '';
      }
      pinGroups.forEach((group) => {
        group.setAttribute('role', 'button');
        group.setAttribute('tabindex', '0');
        group.setAttribute('aria-label', group.querySelector('title')?.textContent || group.dataset.pin);
        const flags = group.querySelector('.fc-contact')?.getAttribute('class') || '';
        const id = group.dataset.pin;
        currentStates.set(id, flags);
        if (previousFace?.states.has(id) && previousFace.states.get(id) !== flags) {
          group.classList.add('face-pin-state-change');
        }
        group.addEventListener('click', () => selectPin(id, false));
        group.addEventListener('dblclick', () => openDrawing.click());
        group.addEventListener('keydown', (event) => {
          if (event.key !== 'Enter' && event.key !== ' ') return;
          event.preventDefault();
          selectPin(id, false);
        });
      });
      lastDrawnFaces.set(c, { view, states: currentStates });
      selectPin(selectedPins.get(c), Boolean(previousFace && previousFace.view !== view));
      card.append(pinDetails);

      const meta = h('div', 'face-card-meta');
      const used = svgBox.querySelectorAll('.fc-contact.fc-used').length;
      const total = HSchema.signalPins(c).length;
      /* Parça numarası KULLANICI / KATALOG verisidir: çevrilmez. */
      meta.appendChild(h('span', null, c.partNumber || '—'));
      const plugs = HSchema.sealingPlugStatus(state, c);
      meta.appendChild(h('span', 'face-fill', T('ui.faces.fill', { used: used, total: total,
        plugged: plugs.plugged.length, free: plugs.unfilled.length })));
      const installed = svgBox.querySelectorAll('.fc-contact.fc-installed').length;
      if (installed) meta.append(h('span', '', T('ui.faces.unconnectedInstalled', { n: installed })));
      card.appendChild(meta);
      const geometry = HFace.pinPositionsStatus(c);
      if (geometry.points && geometry.status !== 'saved') {
        card.append(h('p', 'face-card-meta face-size-bad', T('ui.faces.layout.pending')));
      }

      /* Pin boyutu satırı — bilinmeyen durum da AÇIKÇA yazılır */
      const sizeLine = h('div', 'face-card-meta');
      if (sizeInfo.decidable && sizeInfo.code) {
        /* Insert kodu ve boyut dağılımı ('20×10 + 16×3') katalog verisidir. */
        sizeLine.appendChild(h('span', null,
          T('ui.faces.insert', { code: sizeInfo.code }) +
          (sizeInfo.distribution ? '  ·  ' + sizeInfo.distribution : '')));
      } else {
        sizeLine.appendChild(h('span', null, sizeInfo.reason
          ? T('ui.faces.sizeUndefinedWhy', { reason: sizeInfo.reason })
          : T('ui.faces.sizeUndefined')));
      }
      if (sizeInfo.mismatches.length) {
        sizeLine.appendChild(h('span', 'face-size-bad', T('ui.faces.mismatch', {
          n: sizeInfo.mismatches.length,
          list: sizeInfo.mismatches
            .map((m) => m.num + ' (' + m.actual + (m.expected ? '≠' + m.expected : '') + ')').join(', ')
        })));
      }
      card.appendChild(sizeLine);

      const btns = h('div', 'face-card-actions');
      const flip = h('button', 'tbtn', view === 'rear' ? T('ui.faces.toMating') : T('ui.faces.toRear'));
      flip.addEventListener('click', () => {
        c.faceView = view === 'rear' ? 'mating' : 'rear';
        globalView = null;
        onChange('face-view');
      });
      btns.appendChild(flip);

      const canEditLayout = HFace.canEditPinPositions(c);
      const edit = h('button', 'tbtn', T(canEditLayout ? 'ui.faces.layout.edit' : 'ui.faces.edit'));
      edit.type = 'button';
      if (canEditLayout) {
        edit.setAttribute('data-face-layout-edit', c.id);
        edit.setAttribute('aria-haspopup', 'dialog');
        edit.addEventListener('click', () => openPinLayout(state, c, view, lang, edit));
      } else {
        edit.addEventListener('click', () => {
          HDiagram.setSelection({ type: 'connector', id: c.id });
          if (window.HApp) HApp.switchTab('diagram');
        });
      }
      btns.appendChild(edit);
      card.appendChild(btns);
      appendRearParts(card, c, lang);

      grid.appendChild(card);
    });
    container.appendChild(grid);
  }

  function appendRearParts(card, connector, lang) {
    const accessories = connector.accessories || {};
    const parts = [
      [accessories.backshell, HSchema.BACKSHELL_TYPES],
      [accessories.boot, HSchema.BOOT_TYPES]
    ].filter(([part]) => part?.type && part.type !== 'none');
    if (!parts.length) return;
    const view = h('details', 'face-exploded');
    view.append(h('summary', null, T('ui.faces.exploded')));
    const stage = h('div', 'face-exploded-stage');
    const rows = [[connector.refDes, connector.partNumber], ...parts.map(([part, types]) =>
      [HSchema.labelIn(types, part.type, lang, part.type), part.partNumber])];
    rows.forEach(([name, pn], index) => {
      const part = h('div', 'face-exploded-part');
      part.style.setProperty('--assembly-axis-index', String(index));
      part.append(h('span', 'face-exploded-symbol', ''), h('strong', '', name), h('small', '', pn || '—'));
      stage.append(part);
    });
    view.append(h('p', 'face-editor-hint', T('ui.faces.exploded.schematic')), stage);
    card.append(view);
  }

  function reviewNumbering(conn, state, onApply, trigger) {
    if (!window.HNumbering || !conn || !conn.pins?.length) return false;
    const candidate = HSchema.clone(conn);
    const validation = HNumbering.applyToConnector(candidate);
    const previous = new Map(HSchema.signalPins(conn).map(pin => [pin.id, pin]));
    const changed = HSchema.signalPins(candidate).filter(pin => {
      const current = previous.get(pin.id);
      return ['num', 'group', 'contactSize', 'netClass'].some(field => pin[field] !== current?.[field]);
    });
    if (!changed.length) return false;
    const dialog = h('dialog', 'modal-box face-numbering-review');
    dialog.setAttribute('aria-label', T('ui.faces.numbering.review'));
    const heading = h('h2', '', T('ui.faces.numbering.review') + ' · ' + conn.refDes);
    const list = h('ol', 'face-number-list');
    for (const next of changed) {
      const old = previous.get(next.id);
      const fields = [old.num + ' → ' + next.num];
      if (next.contactSize !== old.contactSize) fields.push((old.contactSize || '—') + ' → ' + (next.contactSize || '—'));
      const row = h('li', '', fields.join(' · '));
      const given = HSchema.wiresAtPin(state, 'connector', conn.id, next.id).map(wire => wire.label || wire.id);
      if (given.length) row.append(h('small', '', given.join(', ')));
      list.append(row);
    }
    const actions = h('div', 'modal-actions');
    const cancel = h('button', 'btn-secondary', T('ui.faces.layout.cancel'));
    const apply = h('button', '', T('ui.faces.layout.apply'));
    cancel.type = apply.type = 'button';
    cancel.addEventListener('click', () => dialog.close());
    apply.addEventListener('click', () => {
      if (getState() !== state || !state.connectors.includes(conn)) { dialog.close(); return; }
      dialog.close();
      onApply();
    });
    actions.append(cancel, apply);
    dialog.append(heading, h('p', 'face-editor-hint', T('ui.faces.numbering.notes')), list);
    if (validation.duplicates.length) {
      dialog.append(h('p', 'face-editor-status', T('ui.faces.numbering.duplicates', { labels: validation.duplicates.join(', ') })));
      apply.disabled = true;
    }
    dialog.append(actions);
    dialog.addEventListener('keydown', (event) => {
      event.stopPropagation();
      window.HDialogKeyboard?.trapTab(event, dialog);
    });
    dialog.addEventListener('close', () => {
      dialog.remove();
      if (trigger.isConnected) trigger.focus({ preventScroll: true });
    });
    document.body.append(dialog);
    dialog.showModal();
    cancel.focus();
    return true;
  }

  function init(opts) {
    container = opts.container;
    getState = opts.getState;
    onChange = opts.onChange;
    onEdit = opts.onEdit || opts.onChange;
  }

  if (typeof window !== 'undefined' && window.HI18n && HI18n.onUiLangChange) {
    HI18n.onUiLangChange(() => {
      if (!container) return;
      try { render(); } catch (e) { /* yoksay */ }
    });
  }

  window.HFaces = { init, render, reviewNumbering };
})();
