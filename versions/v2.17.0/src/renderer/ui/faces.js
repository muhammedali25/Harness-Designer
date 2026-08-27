/* Harness Designer - Konektör Yüz Diyagramları sayfası
 *
 * Projedeki tüm konektörlerin kavite yerleşimini kart olarak gösterir.
 * Görünüş yönü (kontakt / lehim tarafı) tüm kartlar için topluca ya da
 * konektör bazında değiştirilebilir.
 *
 * KAVİTE BOYUTU KATMANI
 *   Yüz diyagramı render/face.js tarafından üretilir; bu sayfa üretilen SVG'ye
 *   kavite boyutu bilgisini SONRADAN işler (DOM üzerinde), böylece çizim
 *   modülüne dokunulmaz.
 *
 *   NEREYE YAZILIR: boyut yazısı kavitenin İÇİNE, pin numarasının altına konur
 *   ve numara bir tık yukarı kaydırılır. Kavitenin DIŞINA yazmak dairesel
 *   insertlerde işe yaramaz — altıgen kafeste komşu kaviteler arasında yalnızca
 *   1–2 birimlik boşluk vardır, yazı bir alttaki kavitenin üstüne biner.
 *
 *   NE ZAMAN YAZILIR: düzen KARIŞIK boyutlu olduğunda (karışıklık asıl orada
 *   çıkar) ve uyumsuz kavitelerde. Tek boyutlu insertte her kaviteye aynı
 *   yazıyı basmak çizimi kalabalıklaştırır; orada boyut kartın altında bir kez
 *   yazılır. Uyumsuz kavite KIRMIZI çerçevelenir, üstünde PİNDE YAZILI boyut
 *   görünür ve kartta uyarı şeridi çıkar.
 *
 *   Boyut yalnızca data/inserts.js karar verebildiğinde gösterilir. Düzen
 *   çözülemiyorsa ya da kavite boyutu tanımlı/doğrulanmış değilse hiçbir şey
 *   yazılmaz; kart altında bunun gerekçesi belirtilir. Eksik veriden boyut
 *   TÜRETİLMEZ.
 *
 * ============ ÇEVİRİ (v2.14.0) ============
 * ÇEVRİLİR : başlık, düğmeler, ipuçları, "kavite boyutu tanımlı değil" gibi
 *            durum cümleleri ve bu dosyanın ürettiği gerekçe metinleri.
 * ÇEVRİLMEZ: parça numarası, Ref Des, insert kodu (DB-13W3), kavite boyutu
 *            etiketleri (16 / 22D), pin numaraları — hepsi katalog ya da proje
 *            verisidir. Ayrıca data/inserts.js'in ürettiği `rep.reason` gibi
 *            çekirdek metinler; onlar bu ajanın dosyalarında değildir ve
 *            oldukları dilde geçirilir (bkz. dosya sonundaki not).
 */
(function () {
  let container, getState, onChange, onEdit;
  let globalView = null;   // null = her konektör kendi ayarını kullanır

  const SVG_NS = 'http://www.w3.org/2000/svg';

  /* ================= Çeviri sözlüğü =================
   * Sözlük bu dosyada durur (core/i18n.js bölüm 4); yerel yedeğin gerekçesi
   * ui/notes.js başındaki notta. */
  const TEXT = {
    tr: {
      'ui.faces.title': 'Konektör Yüz Diyagramları',
      'ui.faces.sub': '{n} konektör · kavite yerleşimi, pin numaraları, kavite boyutu ve doluluk durumu',
      'ui.faces.viewOwn': 'Konektör Ayarı',
      'ui.faces.viewOwn.title': 'Her konektör kendi görünüş yönünü kullanır',
      'ui.faces.viewMating': 'Tümü Kontakt Tarafı',
      'ui.faces.viewMating.title': 'Tüm diyagramları eşleşme yüzünden göster',
      'ui.faces.viewRear': 'Tümü Lehim Tarafı',
      'ui.faces.viewRear.title': 'Tüm diyagramları kablo/lehim tarafından göster',
      'ui.faces.hint': 'Kontakt tarafı (mating) görünüşü konektöre eşleşme yüzünden bakışı, lehim tarafı (rear) görünüşü ' +
        'kablo tarafından bakışı gösterir; ikincisi birincinin yatay aynasıdır ve pin numaraları değişmez. ' +
        'Yeşil kaviteler bağlı, beyaz kaviteler boştur. Kontak boyutu, insert düzeni karışık boyutluysa ' +
        'pin numarasının altına yazılır; tek boyutlu düzende kartın altında bir kez belirtilir. ' +
        'Pinde yazılı boyut kavitenin kabul ettiğinden farklıysa kavite kırmızı çerçevelenir. ' +
        'Düzen çözülemeyen konektörlerde boyut gösterilmez. Bu sayfa PDF çıktısına da eklenir.',
      'ui.faces.empty': 'Henüz konektör tanımlanmadı (Blok Şema sayfası).',
      'ui.faces.noSizeTable': 'kavite boyutu tablosu yüklü değil',
      'ui.faces.sizeUnresolved': 'kavite boyutu çözülemedi',
      'ui.faces.tip.cavitySize': '  ·  kavite boyutu {size}',
      'ui.faces.tip.pinSays': ' — pinde {size} yazılı',
      'ui.faces.tip.notInInsert': '  ·  {size} boyutu bu düzende yok',
      'ui.faces.tip.sizeUnknown': '  ·  kavite boyutu bilinmiyor: {reason}',
      'ui.faces.tip.notDefined': 'tanımlı değil',
      'ui.faces.fill': '{used} / {total} kavite dolu',
      'ui.faces.insert': 'Insert {code}',
      'ui.faces.sizeUndefined': 'Kavite boyutu: tanımlı değil',
      'ui.faces.sizeUndefinedWhy': 'Kavite boyutu: tanımlı değil ({reason})',
      'ui.faces.mismatch': '⚠ {n} kavitede kontak boyutu uyumsuz: {list}',
      'ui.faces.toMating': '⇄ Kontakt Tarafına Çevir',
      'ui.faces.toRear': '⇄ Lehim Tarafına Çevir',
      'ui.faces.edit': 'Düzenle'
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
        'Green cavities are connected, white cavities are empty. Contact size is written under the pin number when ' +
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
      'ui.faces.fill': '{used} / {total} cavities filled',
      'ui.faces.insert': 'Insert {code}',
      'ui.faces.sizeUndefined': 'Cavity size: not defined',
      'ui.faces.sizeUndefinedWhy': 'Cavity size: not defined ({reason})',
      'ui.faces.mismatch': '⚠ contact size mismatch in {n} cavities: {list}',
      'ui.faces.toMating': '⇄ Flip to Mating Side',
      'ui.faces.toRear': '⇄ Flip to Rear Side',
      'ui.faces.edit': 'Edit'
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

  /* Kavite boyutu katmanının stili — render/face.js CSS'ine EKLENİR. */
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

  /* .fc-contact öğesinin merkezi ve yarıçapı (daire ya da kare kavite). */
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

  /* Üretilmiş SVG'ye kavite boyutu katmanını işler.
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

      /* Başlığa (tooltip) kavite boyutu bilgisi eklenir. Boyut DEĞERLERİ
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

      /* Boyut yazısı: karışık düzende her bilinen kavitede, tek boyutlu
       * düzende yalnızca uyumsuz kavitelerde. Uyumsuzda PİNDE YAZILI boyut
       * gösterilir — hata gözle okunsun diye. */
      const text = bad ? row.actual : (mixed && row.expectedKnown ? row.expected : null);
      if (!text) return;
      const box = contactBox(g.querySelector('.fc-contact'));
      if (!box || box.r <= 0) return;

      /* Numara kavitenin ortasında duruyor; boyut yazısına yer açmak için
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
      const view = globalView || c.faceView;
      const card = h('div', 'face-card');

      const svgBox = h('div', 'face-card-svg print-surface');
      svgBox.innerHTML = HFace.buildSvg(c, { state, view });
      card.appendChild(svgBox);

      const sizeInfo = decorateSizes(svgBox, c);

      /* Kavite tıklaması ilgili konektörü seçer ve denetçiyi açar */
      svgBox.querySelectorAll('.fc-cav').forEach((g) => {
        g.addEventListener('click', () => {
          HDiagram.setSelection({ type: 'connector', id: c.id });
          if (window.HApp) HApp.switchTab('diagram');
        });
      });

      const meta = h('div', 'face-card-meta');
      const used = HSchema.signalPins(c).filter((p) => HSchema.wiresAtPin(state, 'connector', c.id, p.id).length).length;
      const total = HSchema.signalPins(c).length;
      /* Parça numarası KULLANICI / KATALOG verisidir: çevrilmez. */
      meta.appendChild(h('span', null, c.partNumber || '—'));
      meta.appendChild(h('span', 'face-fill', T('ui.faces.fill', { used: used, total: total })));
      card.appendChild(meta);

      /* Kavite boyutu satırı — bilinmeyen durum da AÇIKÇA yazılır */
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

      const edit = h('button', 'tbtn', T('ui.faces.edit'));
      edit.addEventListener('click', () => {
        HDiagram.setSelection({ type: 'connector', id: c.id });
        if (window.HApp) HApp.switchTab('diagram');
      });
      btns.appendChild(edit);
      card.appendChild(btns);

      grid.appendChild(card);
    });
    container.appendChild(grid);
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

  window.HFaces = { init, render };
})();
