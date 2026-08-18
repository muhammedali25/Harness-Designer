/* Harness Designer - Konektör Yüz Diyagramları sayfası
 *
 * Projedeki tüm konektörlerin kavite yerleşimini kart olarak gösterir.
 * Görünüş yönü (kontakt / lehim tarafı) tüm kartlar için topluca ya da
 * konektör bazında değiştirilebilir.
 */
(function () {
  let container, getState, onChange, onEdit;
  let globalView = null;   // null = her konektör kendi ayarını kullanır

  function h(tag, cls, text) {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }

  function render() {
    const state = getState();
    container.innerHTML = '';

    const header = h('div', 'panel-header');
    const left = h('div');
    left.appendChild(h('h2', null, 'Konektör Yüz Diyagramları'));
    left.appendChild(h('div', 'panel-sub',
      state.connectors.length + ' konektör · kavite yerleşimi, pin numaraları ve doluluk durumu'));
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
      'Yeşil kaviteler bağlı, beyaz kaviteler boştur. Bu sayfa PDF çıktısına da eklenir.'));

    if (!state.connectors.length) {
      container.appendChild(h('div', 'empty-note', 'Henüz konektör tanımlanmadı (Blok Şema sayfası).'));
      return;
    }

    const style = document.createElement('style');
    style.textContent = HFace.CSS;
    container.appendChild(style);

    const grid = h('div', 'face-grid');
    state.connectors.forEach((c) => {
      const view = globalView || c.faceView;
      const card = h('div', 'face-card');

      const svgBox = h('div', 'face-card-svg print-surface');
      svgBox.innerHTML = HFace.buildSvg(c, { state, view });
      card.appendChild(svgBox);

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
