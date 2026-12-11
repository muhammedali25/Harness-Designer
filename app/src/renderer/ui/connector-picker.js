/* Ortak konektör seçici. Arama/önizleme proje veya katalog verisine yazmaz. */
(function () {
  'use strict';
  const TEXT = {
    tr: {
      title:'Konektör seç', search:'Parça numarası, ad, aile veya üretici ara',
      pins:'Pin sayısı (SH hariç)', category:'Kategori', all:'Tümü', clear:'Filtreleri sıfırla',
      clearPins:'Pin filtresini kaldır', includeUnknown:'Pin sayısı belirtilmemiş kayıtları da göster',
      pinAvailability:'{n} kayıtta {pins} pin tanımlı · {unknown} kayıtta pin sayısı belirtilmemiş.', refine:'Ek filtreler', filterCount:'Ek filtreler ({n})',
      chooseCategory:'Kategoriye göre göz at', allRecords:'Tüm kayıtları listele', categories:'{n} kategori · {total} kayıt',
      source:'Katalog kaynağı', sourceBuiltin:'Yerleşik katalog', sourceCustom:'Eklenen kayıtlar',
      familyNarrow:'Önce kategori seçin veya aile adını arayın', uncategorized:'Kategorisiz',
      results:'{n} kayıt', oneResult:'1 kayıt', empty:'Bu filtrelerle kayıt bulunamadı.',
      emptyHint:'Daha kısa bir P/N ile arayın veya filtreleri genişletin.',
      select:'Ayrıntıları görmek için bir kayıt seçin.', apply:'Seçili kaydı uygula', cancel:'Vazgeç',
      current:'Şu an bağlı kayıt', exactPn:'Sipariş parça numarası', pattern:'P/N deseni / temel P/N', stock:'Stok numarası', manufacturer:'Üretici', family:'Aile / seri',
      counts:'Kayıtta tanımlı pin sayıları', unknown:'Pin sayısı belirtilmemiş',
      verified:'Doğrulanmış kayıt', pending:'DOĞRULANMAMIŞ', builtin:'Yerleşik katalog',
      manualCount:'Katalogda pin sayısı belirtilmemiş. Kullanacağınız pin sayısını girin.',
      warning:'Pin sayısı eşleşmesi, kontak/insert/anahtarlama ve karşılık uyumunu tek başına doğrulamaz.',
      pinsN:'{n} pin', fixed:'Sabit {n} pin', exact:'{n} pin kayıtta tanımlı', chooseCount:'Eklenecek pin sayısı',
      variant:'Pin sayısını seçin', invalid:'1–256 arasında tam bir pin sayısı girin.',
      change:'{from} → {to} pin. Uygulamada bağlı pinlerin korunması ayrıca kontrol edilir.',
      keep:'{n} pin korunacak.', flexible:'Kayıtta {options} pin seçenekleri var. {n} pin korunur ve sonraki seçim denetçiden yapılır.',
      wiredLoss:'Kaldırılacak {lost} pinden {wired} tanesine kablo bağlı. Uygularken onay gerekir.',
      note:'Katalog notu', choose:'Kütüphanede ara ve seç…', unlink:'Kütüphane bağını kopar',
      add:'Kütüphaneden konektör ekle…', addApply:'Konektörü ekle', more:'Daha fazla göster',
      shown:'{n} / {total} kayıt gösteriliyor', pinMismatch:'Bu pin sayısı kayıtta tanımlı değil.',
      shortcut:'↑ ↓ sonuçlarda gezinir · Enter ayrıntıyı seçer · Esc kapatır',
      compare:'Katalog değerlerini karşılaştır', pinCompare:'Karşılaştırma için sabitle',
      clearCompare:'Sabitlemeyi kaldır', pinned:'Karşılaştırma için sabitlendi',
      compareBase:'Sabit kayıt', compareCandidate:'Seçili kayıt', difference:'Değerler farklı',
      insert:'Pin yerleşim ailesi', mount:'Montaj tipi', gender:'Kontak cinsiyeti', keying:'Anahtarlama', pitch:'Pin adımı (mm)'
    },
    en: {
      title:'Choose connector', search:'Search part number, name, family or manufacturer',
      pins:'Pin count (excluding SH)', category:'Category', all:'All', clear:'Reset filters',
      clearPins:'Clear pin filter', includeUnknown:'Include records without a pin count',
      pinAvailability:'Recorded {pins}-pin matches ({n}) · Unspecified pin count ({unknown})', refine:'More filters', filterCount:'More filters ({n})',
      chooseCategory:'Browse by category', allRecords:'List all records', categories:'{n} categories · {total} records',
      source:'Catalog source', sourceBuiltin:'Built-in catalog', sourceCustom:'Added records',
      familyNarrow:'Choose a category or search for a family', uncategorized:'Uncategorized',
      results:'{n} records', oneResult:'1 record', empty:'No records match these filters.',
      emptyHint:'Search for a shorter P/N or broaden the filters.',
      select:'Select a record to see its details.', apply:'Apply selected record', cancel:'Cancel',
      current:'Currently linked record', exactPn:'Orderable part number', pattern:'P/N pattern / base P/N', stock:'Stock number', manufacturer:'Manufacturer', family:'Family / series',
      counts:'Pin counts defined in the record', unknown:'Pin count not specified',
      verified:'Verified record', pending:'UNVERIFIED', builtin:'Built-in catalog',
      manualCount:'This record does not specify a pin count. Enter the count you will use.',
      warning:'Matching pin counts alone do not confirm contact, insert, keying or mating compatibility.',
      pinsN:'{n} pins', fixed:'Fixed {n} pins', exact:'{n} pins defined', chooseCount:'Pin count to add',
      variant:'Choose a pin count', invalid:'Enter a whole pin count between 1 and 256.',
      change:'{from} → {to} pins. Connected pins are checked again when applying.',
      keep:'{n} pins will be retained.', flexible:'The record lists {options} pins. The current {n} pins stay until you choose a count in the inspector.',
      wiredLoss:'{wired} of the {lost} pins being removed have wires. Applying requires confirmation.',
      note:'Catalog note', choose:'Search and select from library…', unlink:'Unlink library record',
      add:'Add connector from library…', addApply:'Add connector', more:'Show more',
      shown:'Showing {n} / {total} records', pinMismatch:'This pin count is not defined in the record.',
      shortcut:'↑ ↓ browse results · Enter selects details · Esc closes',
      compare:'Compare catalog values', pinCompare:'Pin for comparison',
      clearCompare:'Clear pinned record', pinned:'Pinned for comparison',
      compareBase:'Pinned record', compareCandidate:'Selected record', difference:'Values differ',
      insert:'Insert family', mount:'Mount type', gender:'Contact gender', keying:'Keying', pitch:'Pin pitch (mm)'
    }
  };
  if (window.HI18n) HI18n.register(Object.fromEntries(Object.entries(TEXT).map(([lang,words])=>
    [lang,Object.fromEntries(Object.entries(words).map(([k,v])=>['ui.pick.'+k,v]))])));
  function t(key,vars) {
    const lang=window.HI18n?HI18n.getUiLang():'tr';
    const value=(TEXT[lang]||TEXT.tr)[key]||key;
    return value.replace(/\{(\w+)\}/g,(m,k)=>vars&&vars[k]!=null?String(vars[k]):m);
  }
  function fold(value) {
    return String(value==null?'':value).normalize('NFKD').replace(/[\u0300-\u036f]/g,'')
      .replace(/ı/g,'i').toLowerCase();
  }
  function parsePinCount(value) {
    if (typeof value !== 'number' && typeof value !== 'string') return null;
    const text = String(value ?? '').trim();
    const n = Number(text);
    return !/^0[xob]/i.test(text) && Number.isInteger(n) && n >= 1 && n <= 256 ? n : null;
  }

  function pinCounts(entry) {
    const fixed = parsePinCount(entry.fixedPinCount);
    if (fixed != null) return [fixed];
    const recorded = Array.isArray(entry.commonPinCounts) ? entry.commonPinCounts : [];
    return [...new Set(recorded.map(parsePinCount).filter(n => n != null))].sort((a, b) => a - b);
  }
  const UNCATEGORIZED = '__uncategorized__';
  const FACETS = ['family', 'mount', 'gender', 'source'];
  const SELECT_FILTERS = ['category', ...FACETS];
  const RESULT_PAGE = 60;

  function compactPart(value) {
    return fold(value).replace(/[^a-z0-9]/g, '');
  }

  function categoryOf(entry) {
    const definitions = window.HLibrary?.CATEGORIES;
    if (!Array.isArray(definitions)) return entry.category || UNCATEGORIZED;
    return definitions.some(def => def.id === entry.category) ? entry.category : UNCATEGORIZED;
  }

  function sourceOf(entry) {
    return entry.custom ? 'custom' : 'builtin';
  }

  function facetValue(entry, key) {
    if (key === 'category') return categoryOf(entry);
    if (key === 'mount') return entry.mountType || '';
    if (key === 'source') return sourceOf(entry);
    return String(entry[key] || '').trim();
  }

  function exactPartNumber(entry) {
    return window.HLibrary?.catalogPartNumber?.(entry, 'connector') || '';
  }

  function partPattern(entry, number = exactPartNumber(entry)) {
    return entry.partPattern || entry.basePartNumber || (!number ? entry.partNumber : '');
  }

  function rankEntries(entries, query) {
    const q = fold(query).trim();
    const candidates = (entries || []).filter(entry => entry?.id);
    if (!q) return candidates;
    const tokens = q.split(/\s+/).map(word => ({ word, compact: compactPart(word) }));
    const compactQuery = compactPart(q);
    return candidates.map(entry => {
      const specific = [exactPartNumber(entry), entry.ehsimStockNo].filter(Boolean).map(fold);
      const templates = [entry.partPattern, entry.basePartNumber, entry.partNumber].filter(Boolean).map(fold);
      const numbers = [...specific, ...templates];
      const compact = numbers.map(compactPart).filter(Boolean);
      const exact = compactQuery.length >= 3 && compact.includes(compactQuery);
      const hay = fold([entry.id, entry.name, entry.family, entry.manufacturer,
        entry.insertFamily, entry.shell?.keying, ...numbers].join(' '));
      if (!exact && !tokens.every(({ word, compact: token }) =>
        hay.includes(word) || (token.length >= 3 && compact.some(value => value.includes(token))))) return null;

      let rank = 4;
      if (specific.includes(q)) rank = 0;
      else if (exact && specific.some(value => compactPart(value) === compactQuery)) rank = 1;
      else if (exact || numbers.includes(q)) rank = 2;
      else if (numbers.some(value => value.startsWith(q))) rank = 3;
      return { entry, rank };
    }).filter(Boolean).sort((a, b) => a.rank - b.rank).map(result => result.entry);
  }

  function searchCatalog(entries, options = {}) {
    const pinFilter = String(options.pinCount ?? '').trim();
    const pin = parsePinCount(pinFilter);
    const valid = !pinFilter || pin != null;
    const visible = [];
    const facets = Object.fromEntries(SELECT_FILTERS.map(key => [key, new Map()]));
    const pinChoices = new Map();
    let unknownPinCount = 0;
    const count = (map, value) => { if (value) map.set(value, (map.get(value) || 0) + 1); };

    for (const entry of rankEntries(entries, options.query)) {
      const values = Object.fromEntries(SELECT_FILTERS.map(key => [key, facetValue(entry, key)]));
      const mismatches = SELECT_FILTERS.filter(key => options[key] && options[key] !== values[key]);
      if (mismatches.length > 1) continue;
      const pins = pinCounts(entry);
      if (!mismatches.length) {
        pins.forEach(n => count(pinChoices, n));
        if (!pins.length) unknownPinCount++;
      }
      if (!valid || (pinFilter && !pins.includes(pin) && !(options.includeUnknown && !pins.length))) continue;

      // A facet shows the choices available after applying all the other filters.
      if (mismatches.length) {
        const key = mismatches[0];
        count(facets[key], values[key]);
        continue;
      }
      visible.push(entry);
      SELECT_FILTERS.forEach(key => count(facets[key], values[key]));
    }
    return { visible, facets, pinChoices, unknownPinCount, pinValid: valid };
  }

  function searchEntries(entries, options) {
    return searchCatalog(entries, options || {}).visible;
  }

  function facetOptions(entries, options, key) {
    return searchCatalog(entries, options || {}).facets[key] || new Map();
  }

  function facetLabel(key, id) {
    if (key === 'source') return t(id === 'custom' ? 'sourceCustom' : 'sourceBuiltin');
    if (key === 'category') {
      if (id === UNCATEGORIZED) return t('uncategorized');
      const key = 'ui.lib.cat.' + id;
      const def = window.HLibrary?.CATEGORIES?.find(item => item.id === id);
      return window.HI18n?.has(key, HI18n.getUiLang()) ? HI18n.t(key) : (def?.tr || id);
    }
    const values = key === 'mount' ? window.HSchema?.MOUNT_TYPES : key === 'gender' ? window.HSchema?.GENDERS : null;
    if (!values?.some(item => item.id === id)) return id;
    return HSchema.labelIn(values, id, window.HI18n?.getUiLang());
  }

  function compareFacts(base, candidate) {
    const spec = [
      ['exactPn', exactPartNumber],
      ['pattern', partPattern],
      ['stock', e => e.ehsimStockNo],
      ['manufacturer', e => e.manufacturer],
      ['family', e => e.family],
      ['counts', e => pinCounts(e).join(', ')],
      ['gender', e => e.gender],
      ['mount', e => e.mountType],
      ['insert', e => e.insertFamily],
      ['keying', e => e.shell?.keying]
    ];
    return spec.map(([key, read]) => {
      const left = String(read(base) || '').trim();
      const right = String(read(candidate) || '').trim();
      return { key, left, right, different: !!(left && right && fold(left) !== fold(right)) };
    });
  }

  const el=(tag,cls,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text!=null)n.textContent=text;return n;};
  let activeClose=null;
  function open(opts) {
    if(activeClose)activeClose();
    const o=opts||{},entries=window.HLibrary?HLibrary.all():[],previous=document.activeElement;
    let selected=null,limit=RESULT_PAGE,visible=[],closed=false,browseAll=false;
    let reference = entries.find(e => e.id === o.currentId) || null;
    const overlay=el('div','connector-picker-overlay');
    const dialog=el('section','connector-picker');dialog.setAttribute('role','dialog');dialog.setAttribute('aria-modal','true');
    dialog.setAttribute('aria-labelledby','connectorPickerTitle');overlay.appendChild(dialog);
    const heading=el('div','cp-header');const title=el('h2',null,t('title')+(o.refDes?' · '+o.refDes:''));title.id='connectorPickerTitle';heading.appendChild(title);
    const cancel=el('button','tbtn',t('cancel'));cancel.type='button';heading.appendChild(cancel);dialog.appendChild(heading);
    const controls = el('div', 'cp-controls');
    const filters = el('div', 'cp-filters');
    controls.appendChild(filters);
    dialog.appendChild(controls);
    function inputField(parent, label, node, cls) {
      const wrap = el('label', 'cp-field' + (cls ? ' ' + cls : ''));
      wrap.append(el('span', null, label), node);
      node.setAttribute('aria-label', label);
      parent.appendChild(wrap);
      return node;
    }
    const search = inputField(filters, t('search'), el('input'), 'cp-search');
    search.type = 'search';
    search.placeholder = t('search');
    search.autocomplete = 'off';
    const initial = entries.find(entry => entry.id === o.initialId);
    if (initial) search.value = initial.partNumber || initial.partPattern || initial.name || '';
    const pins = inputField(filters, t('pins'), el('input'));
    Object.assign(pins, { type: 'number', min: '1', max: '256', step: '1', value: o.pinCount == null ? '' : String(o.pinCount) });

    pins.dataset.pinFilter = '';
    const pinOptions = el('datalist');
    pinOptions.id = 'connectorPickerPinCounts';
    pins.setAttribute('list', pinOptions.id);
    filters.appendChild(pinOptions);

    const selects = {};
    selects.category = inputField(filters, t('category'), el('select'));
    const clear = el('button', 'tbtn cp-clear', t('clear'));
    clear.type = 'button';
    filters.appendChild(clear);
    const refinements = el('details', 'cp-refine');
    const summary = el('summary', null, t('refine'));
    const advanced = el('div', 'cp-advanced');
    FACETS.forEach(key => {
      const select = inputField(advanced, t(key), el('select'));
      select.dataset.facet = key;
      selects[key] = select;
    });
    refinements.append(summary, advanced);
    const pinControls = el('div', 'cp-pin-controls');
    const include = el('input');
    include.type = 'checkbox';
    include.dataset.pinUnrecorded = '';
    const includeLabel = el('label');
    includeLabel.append(include, document.createTextNode(t('includeUnknown')));
    const removePins = el('button', 'mini-btn', t('clearPins'));
    removePins.type = 'button';
    removePins.dataset.clearPinFilter = '';
    const hint = el('p', 'cp-hint');
    hint.id = 'connectorPickerPinHint';
    pins.setAttribute('aria-describedby', hint.id);
    pinControls.append(includeLabel, removePins, hint);
    const sub = el('div', 'cp-subcontrols');
    sub.append(refinements);
    controls.append(pinControls, sub);

    const body=el('div','cp-body'),left=el('div','cp-results'),details=el('div','cp-details');body.appendChild(left);body.appendChild(details);dialog.appendChild(body);
    details.id = 'connectorPickerDetail';
    const status=el('div','cp-status');status.setAttribute('role','status');status.setAttribute('aria-live','polite');left.appendChild(status);
    const list=el('div','cp-list');left.appendChild(list);
    const more=el('button','tbtn cp-more',t('more'));more.type='button';left.appendChild(more);
    const footer=el('div','cp-footer');footer.appendChild(el('span','cp-hint',t('shortcut')));
    const apply=el('button','tbtn primary',t(o.newConnector?'addApply':'apply'));apply.type='button';apply.disabled=true;footer.appendChild(apply);dialog.appendChild(footer);
    const compactDetails = window.matchMedia('(max-width: 640px)');
    let addCount=null;
    function close() {
      if (closed) return;
      closed = true;
      overlay.remove();
      document.removeEventListener('keydown', keyHandler, true);
      activeClose = null;
      HDialogKeyboard.restoreFocus(previous, document.getElementById('canvasSvg'));
    }
    activeClose=close;cancel.addEventListener('click',close);overlay.addEventListener('click',e=>{if(e.target===overlay)close();});
    const compare = el('section', 'cp-compare');
    function paintComparison() {
      compare.replaceChildren();
      if (!selected && !reference) return;
      const actions = el('div', 'cp-compare-actions');
      if (selected && selected !== reference) {
        const pin = el('button', 'mini-btn', t('pinCompare'));
        pin.type = 'button';
        pin.addEventListener('click', () => {
          reference = selected;
          paintComparison();
          compare.querySelector('button')?.focus();
        });
        actions.appendChild(pin);
      }
      if (reference) {
        const clear = el('button', 'mini-btn', t('clearCompare'));
        clear.type = 'button';
        clear.addEventListener('click', () => {
          reference = null;
          paintComparison();
          (compare.querySelector('button') || search).focus();
        });
        actions.appendChild(clear);
      }
      compare.appendChild(actions);
      if (!reference) return;
      if (!selected || reference === selected) {
        compare.appendChild(el('p', 'cp-hint', t('pinned') + ' · ' + reference.name));
        return;
      }
      const table = el('table', 'cp-compare-table');
      table.appendChild(el('caption', null, t('compare')));
      const head = el('thead');
      const labels = el('tr');
      labels.appendChild(el('td'));
      [[t('compareBase'), reference.name], [t('compareCandidate'), selected.name]].forEach(([label, name]) => {
        const h = el('th', null, label);
        h.scope = 'col';
        h.appendChild(el('strong', null, name));
        labels.appendChild(h);
      });
      head.appendChild(labels);
      table.appendChild(head);
      const tbody = el('tbody');
      function display(key, value) {
        return value ? facetLabel(key, value) : '—';
      }
      compareFacts(reference, selected).filter(fact => fact.left || fact.right).forEach(fact => {
        const tr = el('tr', fact.different ? 'cp-compare-diff' : '');
        const field = el('th', null, t(fact.key));
        field.scope = 'row';
        if (fact.different) field.title = t('difference');
        tr.append(field, el('td', null, display(fact.key, fact.left)), el('td', null, display(fact.key, fact.right)));
        tbody.appendChild(tr);
      });
      table.appendChild(tbody);
      compare.appendChild(table);
    }
    function detail(entry) {
      selected=entry;details.replaceChildren();details.scrollTop=0;addCount=null;apply.disabled=!entry;
      if(!entry){
        details.append(el('p','cp-hint',t('select')), compare);
        paintComparison();
        return;
      }
      details.appendChild(el('h3',null,entry.name));
      if(entry.id===o.currentId)details.appendChild(el('div','cp-current',t('current')));
      const pending=HLibrary.isUnverified&&HLibrary.isUnverified(entry);
      details.appendChild(el('div',pending?'cp-pending':'cp-hint',pending?t('pending'):entry.custom?t('verified'):t('builtin')));
      const dl=el('dl','cp-spec');
      const number = exactPartNumber(entry);
      const pattern = partPattern(entry, number);
      const facts = [
        ['exactPn', number || '—'], ['pattern', pattern], ['stock', entry.ehsimStockNo],
        ['manufacturer', entry.manufacturer], ['family', entry.family],
        ['counts', pinCounts(entry).join(', ') || t('unknown')],
        ['mount', facetLabel('mount', entry.mountType)], ['gender', facetLabel('gender', entry.gender)],
        ['insert', entry.insertFamily], ['keying', entry.shell?.keying], ['pitch', entry.pitchMm]
      ];
      facts.filter(([, value]) => value != null && value !== '').forEach(([key, value]) => {
        dl.append(el('dt',null,t(key)), el('dd',null,String(value)));
      });
      details.appendChild(dl);
      if(o.newConnector){
        const wrap=el('label','cp-field');wrap.appendChild(el('span',null,t('chooseCount')));
        addCount=el('select');addCount.setAttribute('aria-label',t('chooseCount'));addCount.appendChild(new Option(t('variant'),''));
        const counts=pinCounts(entry);counts.forEach(n=>addCount.appendChild(new Option(String(n),String(n))));
        if(counts.length===1)addCount.value=String(counts[0]);
        else if(counts.includes(Number(pins.value)))addCount.value=pins.value;
        if (!counts.length) {
          addCount = el('input');
          Object.assign(addCount, { type: 'number', min: '1', max: '256', step: '1' });
          addCount.setAttribute('aria-label', t('chooseCount'));
          // A search constraint is not a documented or chosen contact count.
          wrap.appendChild(el('span', 'cp-hint', t('manualCount')));
        }
        wrap.appendChild(addCount);details.appendChild(wrap);
        const check = () => { apply.disabled = parsePinCount(addCount.value) == null; };
        addCount.addEventListener('change',check);addCount.addEventListener('input',check);check();
      } else if(o.pinCount!=null) {
        const plan=window.HConnectorFit?HConnectorFit.applyPlan(o.connector,entry,{state:o.state}):null;
        const target=plan&&plan.pinCount;
        const impact = plan?.ask ? t('flexible', { n: o.pinCount, options: plan.options.join(' / ') })
          : target != null && target !== o.pinCount ? t('change', { from: o.pinCount, to: target })
          : t('keep', { n: o.pinCount });
        details.appendChild(el('p', 'cp-impact', impact));
        if (plan?.wiredLost.length) details.appendChild(el('p', 'cp-pending',
          t('wiredLoss', { lost: plan.lostPins.length, wired: plan.wiredLost.length })));
        const mapping = o.pinPreview?.(entry) || [];
        if (mapping.length) {
          const en = window.HI18n?.getUiLang() === 'en';
          const table = el('table', 'lib-comparison');
          const head = el('tr');
          for (const title of (en ? ['Wired pin', 'Proposed pin', 'Wires'] : ['Bağlı pin', 'Önerilen pin', 'Tel']))
            head.appendChild(el('th', null, title));
          const header = el('thead');
          header.appendChild(head);
          const rows = el('tbody');
          for (const pin of mapping) {
            const row = el('tr', pin.from === pin.to ? '' : 'lib-comparison-diff');
            row.append(el('td', null, String(pin.from)), el('td', null, pin.to == null ? (en ? 'Unmapped' : 'Eşleme yok') : String(pin.to)),
              el('td', null, String(pin.count)));
            rows.appendChild(row);
          }
          table.append(header, rows);
          details.appendChild(table);
          window.HMotion?.reveal(table);
          if (mapping.some(pin => pin.to === null)) apply.disabled = true;
        }
      }
      details.append(el('p','cp-hint',t('warning')), compare);
      paintComparison();
      if (window.HLibraryUi?.catalogEvidence) details.appendChild(HLibraryUi.catalogEvidence(entry));
      if(entry.note){details.appendChild(el('h4',null,t('note')));details.appendChild(el('p','cp-note',entry.note));}
      list.querySelectorAll('button[data-entry]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.entry===entry.id)));
    }
    function criteria() {
      return {
        query: search.value, pinCount: pins.validity.badInput ? 'invalid' : pins.value, includeUnknown: include.checked,
        ...Object.fromEntries(Object.entries(selects).map(([key, node]) => [key, node.value]))
      };
    }

    function paintOptions(options, facets) {
      const locale = window.HI18n?.getUiLang() || 'tr';
      Object.entries(selects).forEach(([key, node]) => {
        const current = options[key];
        const counts = facets[key];
        const help = key === 'family' && !options.category && counts.size > 85 && !current;
        node.replaceChildren(new Option(help ? t('familyNarrow') : t('all'), ''));
        node.disabled = help;
        if (help) return;
        const values = [...counts.keys()];
        if (current && !counts.has(current)) values.push(current);
        values.sort((a,b) => facetLabel(key,a).localeCompare(facetLabel(key,b), locale));
        values.forEach(id => node.appendChild(new Option(facetLabel(key,id) + ' (' + (counts.get(id) || 0) + ')', id)));
        node.value = current;
        node.classList.toggle('on', !!current);
      });
      const active = FACETS.filter(key => options[key]).length;
      summary.textContent = active ? t('filterCount', { n: active }) : t('refine');
    }

    function paintCategories(counts) {
      const grid = el('div', 'cp-category-grid');
      const preferred = window.HLibrary?.CATEGORIES?.map(category => category.id) || [];
      const ids = [...new Set([...preferred, ...counts.keys()])].filter(id => counts.has(id));
      ids.forEach(id => {
        const button = el('button', 'cp-category');
        button.type = 'button';
        button.dataset.category = id;
        button.append(el('span', 'cp-category-name', facetLabel('category', id)),
          el('span', 'cp-category-count', String(counts.get(id))));
        button.addEventListener('click', () => {
          selects.category.value = id;
          paint(true);
          list.querySelector('button[data-entry]')?.focus();
        });
        grid.appendChild(button);
      });
      const all = el('button', 'tbtn cp-all', t('allRecords'));
      all.type = 'button';
      all.addEventListener('click', () => {
        browseAll = true;
        paint(true);
        list.querySelector('button[data-entry]')?.focus();
      });
      list.append(el('div', 'cp-browse-title', t('chooseCategory')), grid, all);
      status.textContent = t('categories', { n: ids.length, total: entries.length });
    }

    function paint(reset) {
      if (reset) limit = RESULT_PAGE;
      const options = criteria();
      const filtered = !!(options.query.trim() || options.pinCount || SELECT_FILTERS.some(key => options[key]));
      const browse = entries.length && !filtered && !browseAll;
      dialog.classList.toggle('cp-is-browsing', !!browse);
      const result = searchCatalog(entries, options);
      visible = browse ? [] : result.visible;
      list.replaceChildren();
      if (reset) {
        list.scrollTop = 0;
        body.scrollTop = 0;
      }
      if (selected && !visible.some(entry => entry.id === selected.id)) detail(null);
      paintOptions(options, result.facets);
      clear.disabled = !filtered && !browseAll;
      pinOptions.replaceChildren(...[...result.pinChoices.keys()].sort((a, b) => a - b)
        .map(n => new Option(String(n), String(n))));
      pinControls.hidden = !options.pinCount;
      includeLabel.hidden = !result.pinValid;
      pins.setAttribute('aria-invalid', String(!result.pinValid));
      hint.textContent = !options.pinCount ? '' : result.pinValid
        ? t('pinAvailability', { n: result.pinChoices.get(Number(options.pinCount)) || 0,
          pins: Number(options.pinCount), unknown: result.unknownPinCount })
        : t('invalid');
      more.hidden = visible.length <= limit;
      if (browse) {
        paintCategories(result.facets.category);
        return;
      }

      status.textContent = more.hidden ? t(visible.length === 1 ? 'oneResult' : 'results', { n: visible.length }) :
        t('shown', { n: limit, total: visible.length });
      if (!visible.length) {
        list.append(el('p', 'cp-empty', t('empty')), el('p', 'cp-hint', t('emptyHint')));
      }
      visible.slice(0, limit).forEach(entry => {
        const b = el('button', 'cp-result');
        b.type = 'button';
        b.dataset.entry = entry.id;
        b.setAttribute('aria-pressed', String(!!selected && entry.id === selected.id));
        b.setAttribute('aria-controls', details.id);
        b.appendChild(el('strong', null, entry.name));
        b.appendChild(el('span', 'cp-result-meta', [entry.partNumber || entry.partPattern, entry.manufacturer].filter(Boolean).join(' · ')));
        const counts = pinCounts(entry);
        const fixed = parsePinCount(entry.fixedPinCount);
        const label = fixed != null ? t('fixed', { n: fixed })
          : counts.length ? t('pinsN', { n: counts.join(' / ') }) : t('unknown');
        b.appendChild(el('span', 'cp-result-pins', label));
        b.addEventListener('click', () => {
          detail(entry);
          if (compactDetails.matches) body.scrollTop = details.offsetTop;
        });
        list.appendChild(b);
      });
    }
    function keyHandler(event) {
      if(event.key==='Escape'){event.preventDefault();event.stopImmediatePropagation();close();return;}
      if((event.ctrlKey||event.metaKey)&&['s','o','n','e','p','f'].includes(event.key.toLowerCase())){
        event.preventDefault();event.stopImmediatePropagation();if(event.key.toLowerCase()==='f'){search.focus();search.select();}return;
      }
      HDialogKeyboard.trapTab(event, dialog);
      if (HDialogKeyboard.navigateResults(event, search, list, 'button[data-entry], button[data-category]')) {
        event.stopImmediatePropagation();
        return;
      }
      /* Uygulamanın Delete / Ctrl+Z / Alt+sayfa kısayolları modalın arkasında çalışmaz. */
      event.stopPropagation();
    }
    search.addEventListener('input',()=>paint(true));
    pins.addEventListener('input', () => {
      if (!pins.value && !pins.validity.badInput) include.checked = false;
      paint(true);
      if (o.newConnector && selected && pinCounts(selected).length) detail(selected);
    });
    include.addEventListener('change', () => paint(true));
    removePins.addEventListener('click', () => {
      pins.value = '';
      include.checked = false;
      paint(true);
      pins.focus();
    });
    Object.values(selects).forEach(select => select.addEventListener('change', () => paint(true)));
    clear.addEventListener('click', () => {
      search.value = pins.value = '';
      include.checked = false;
      Object.values(selects).forEach(select => { select.value = ''; });
      browseAll = false;
      paint(true);
      search.focus();
    });
    more.addEventListener('click', () => {
      const nextIndex = limit;
      limit += RESULT_PAGE;
      paint(false);
      list.querySelectorAll('button[data-entry]')[nextIndex]?.focus();
    });
    apply.addEventListener('click',()=>{
      if(!selected||apply.disabled)return;
      if(o.onSelect&&o.onSelect(selected,o.newConnector?Number(addCount.value):null)===false)return;
      close();
    });
    paint(true);detail(visible.includes(initial)?initial:null);document.body.appendChild(overlay);document.addEventListener('keydown',keyHandler,true);search.focus();
    return {close};
  }
  window.HConnectorPicker={open,searchEntries,pinCounts,compareFacts,facetOptions,fold,t};
})();
