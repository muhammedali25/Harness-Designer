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
 */
(function () {
  let container, getState, onChange, onEdit;
  let globalView = null;   // null = her konektör kendi ayarını kullanır

  const SVG_NS = 'http://www.w3.org/2000/svg';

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
      out.reason = 'kavite boyutu tablosu yüklü değil';
      return out;
    }

    let rep;
    try { rep = HInserts.connectorSizeReport(conn); } catch (e) { rep = null; }
    if (!rep) { out.reason = 'kavite boyutu çözülemedi'; return out; }
    out.decidable = rep.decidable;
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

      /* Başlığa (tooltip) kavite boyutu bilgisi eklenir */
      const title = g.querySelector('title');
      if (title) {
        const extra = row.expectedKnown
          ? ('  ·  kavite boyutu ' + row.expected + (bad ? ' — pinde ' + row.actual + ' yazılı' : ''))
          : (row.status === 'not-in-insert'
            ? ('  ·  ' + row.actual + ' boyutu bu düzende yok')
            : ('  ·  kavite boyutu bilinmiyor: ' + (row.expectedReason || 'tanımlı değil')));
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
    left.appendChild(h('h2', null, 'Konektör Yüz Diyagramları'));
    left.appendChild(h('div', 'panel-sub',
      state.connectors.length + ' konektör · kavite yerleşimi, pin numaraları, kavite boyutu ve doluluk durumu'));
    header.appendChild(left);

    const actions = h('div', 'panel-actions');
    const mk = (label, val, title) => {
      const b = h('button', 'tbtn' + (globalView === val ? ' on' : ''), label);
      b.title = title;
      b.addEventListener('click', () => { globalView = val; render(); });
      return b;
    };
    actions.appendChild(mk('Konektör Ayarı', null, 'Her konektör kendi görünüş yönünü kullanır'));
    actions.appendChild(mk('Tümü Kontakt Tarafı', 'mating', 'Tüm diyagramları eşleşme yüzünden göster'));
    actions.appendChild(mk('Tümü Lehim Tarafı', 'rear', 'Tüm diyagramları kablo/lehim tarafından göster'));
    header.appendChild(actions);
    container.appendChild(header);

    container.appendChild(h('div', 'panel-hint',
      'Kontakt tarafı (mating) görünüşü konektöre eşleşme yüzünden bakışı, lehim tarafı (rear) görünüşü ' +
      'kablo tarafından bakışı gösterir; ikincisi birincinin yatay aynasıdır ve pin numaraları değişmez. ' +
      'Yeşil kaviteler bağlı, beyaz kaviteler boştur. Kontak boyutu, insert düzeni karışık boyutluysa ' +
      'pin numarasının altına yazılır; tek boyutlu düzende kartın altında bir kez belirtilir. ' +
      'Pinde yazılı boyut kavitenin kabul ettiğinden farklıysa kavite kırmızı çerçevelenir. ' +
      'Düzen çözülemeyen konektörlerde boyut gösterilmez. Bu sayfa PDF çıktısına da eklenir.'));

    if (!state.connectors.length) {
      container.appendChild(h('div', 'empty-note', 'Henüz konektör tanımlanmadı (Blok Şema sayfası).'));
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
      meta.appendChild(h('span', null, c.partNumber || '—'));
      meta.appendChild(h('span', 'face-fill', used + ' / ' + total + ' kavite dolu'));
      card.appendChild(meta);

      /* Kavite boyutu satırı — bilinmeyen durum da AÇIKÇA yazılır */
      const sizeLine = h('div', 'face-card-meta');
      if (sizeInfo.decidable && sizeInfo.code) {
        sizeLine.appendChild(h('span', null,
          'Insert ' + sizeInfo.code + (sizeInfo.distribution ? '  ·  ' + sizeInfo.distribution : '')));
      } else {
        sizeLine.appendChild(h('span', null,
          'Kavite boyutu: tanımlı değil' + (sizeInfo.reason ? ' (' + sizeInfo.reason + ')' : '')));
      }
      if (sizeInfo.mismatches.length) {
        sizeLine.appendChild(h('span', 'face-size-bad',
          '⚠ ' + sizeInfo.mismatches.length + ' kavitede kontak boyutu uyumsuz: ' +
          sizeInfo.mismatches.map((m) => m.num + ' (' + m.actual + (m.expected ? '≠' + m.expected : '') + ')').join(', ')));
      }
      card.appendChild(sizeLine);

      const btns = h('div', 'face-card-actions');
      const flip = h('button', 'tbtn', view === 'rear' ? '⇄ Kontakt Tarafına Çevir' : '⇄ Lehim Tarafına Çevir');
      flip.addEventListener('click', () => {
        c.faceView = view === 'rear' ? 'mating' : 'rear';
        globalView = null;
        onChange('face-view');
      });
      btns.appendChild(flip);

      const edit = h('button', 'tbtn', 'Düzenle');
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

  window.HFaces = { init, render };
})();
