/* Harness Designer - Tasarım Kural Denetimi (DRC) sayfası
 *
 * core/drc.js'in ürettiği bulguları kategori kategori gösterir. Her bulgu,
 * kaynağı olan varlığa tıklanarak düzeltilebilir: seçim blok şemaya taşınır.
 */
(function () {
  let container, getState, onChange, onEdit;
  let filter = 'all';   // all | error | warning | info

  function h(tag, cls, text) {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }

  const SEV = {
    error: { tr: 'Hata', cls: 'sev-error' },
    warning: { tr: 'Uyarı', cls: 'sev-warning' },
    info: { tr: 'Bilgi', cls: 'sev-info' }
  };

  function render() {
    const state = getState();
    container.innerHTML = '';

    let res;
    try {
      res = HDrc.check(state);
    } catch (e) {
      container.appendChild(h('div', 'warn-banner', 'Kural denetimi çalıştırılamadı: ' + e.message));
      return;
    }

    const header = h('div', 'panel-header');
    const left = h('div');
    left.appendChild(h('h2', null, 'Tasarım Kural Denetimi'));
    left.appendChild(h('div', 'panel-sub',
      HDrc.RULES.length + ' kural denetlendi · ' + res.findings.length + ' bulgu'));
    header.appendChild(left);

    const actions = h('div', 'panel-actions');
    const mk = (label, val, n) => {
      const b = h('button', 'tbtn' + (filter === val ? ' on' : ''), label + (n != null ? ' (' + n + ')' : ''));
      b.addEventListener('click', () => { filter = val; render(); });
      return b;
    };
    actions.appendChild(mk('Tümü', 'all', res.findings.length));
    actions.appendChild(mk('Hata', 'error', res.summary.error));
    actions.appendChild(mk('Uyarı', 'warning', res.summary.warning));
    actions.appendChild(mk('Bilgi', 'info', res.summary.info));
    header.appendChild(actions);
    container.appendChild(header);

    /* Özet şeridi */
    const sum = h('div', 'drc-summary');
    [['error', res.summary.error], ['warning', res.summary.warning], ['info', res.summary.info]]
      .forEach(([sev, n]) => {
        const card = h('div', 'drc-sum-card ' + SEV[sev].cls);
        card.appendChild(h('div', 'drc-sum-n', String(n)));
        card.appendChild(h('div', 'drc-sum-t', SEV[sev].tr));
        sum.appendChild(card);
      });
    container.appendChild(sum);

    if (!res.findings.length) {
      const okBox = h('div', 'drc-clean');
      okBox.appendChild(h('div', 'drc-clean-icon', '✓'));
      okBox.appendChild(h('div', null, 'Tanımlı kuralların hiçbiri ihlal edilmedi.'));
      container.appendChild(okBox);
      return;
    }

    const shown = res.findings.filter((f) => filter === 'all' || f.severity === filter);
    if (!shown.length) {
      container.appendChild(h('div', 'empty-note', 'Bu seviyede bulgu yok.'));
      return;
    }

    /* Kurala göre grupla */
    const byRule = {};
    shown.forEach((f) => {
      if (!byRule[f.ruleId]) byRule[f.ruleId] = [];
      byRule[f.ruleId].push(f);
    });

    Object.keys(byRule).forEach((ruleId) => {
      const list = byRule[ruleId];
      const first = list[0];
      const rule = HDrc.ruleById ? HDrc.ruleById(ruleId) : null;

      const group = h('div', 'drc-group ' + SEV[first.severity].cls);
      const gh = h('div', 'drc-group-head');
      gh.appendChild(h('span', 'drc-sev-tag ' + SEV[first.severity].cls, SEV[first.severity].tr));
      gh.appendChild(h('span', 'drc-rule-name', (rule && rule.tr) || ruleId));
      gh.appendChild(h('span', 'drc-count', list.length + ' bulgu'));
      group.appendChild(gh);

      list.forEach((f) => {
        const row = h('div', 'drc-item');
        const msg = h('div', 'drc-msg');
        if (f.refDes) msg.appendChild(h('span', 'drc-ref', f.refDes));
        msg.appendChild(document.createTextNode(f.message));
        row.appendChild(msg);
        if (f.hint) row.appendChild(h('div', 'drc-hint', f.hint));

        if (f.entity && f.entity.kind && f.entity.refId) {
          const go = h('button', 'mini-btn', 'Şemada göster');
          go.addEventListener('click', () => {
            HDiagram.setSelection({ type: f.entity.kind, id: f.entity.refId });
            if (window.HApp) HApp.switchTab('diagram');
          });
          row.appendChild(go);
        }
        group.appendChild(row);
      });
      container.appendChild(group);
    });

    container.appendChild(h('div', 'panel-hint',
      'Kural denetimi tasarımı bilinen hata kalıplarına karşı tarar; geçerli tasarım şartnamesinin ' +
      'yerine geçmez. Akım ve kontak değerleri referans tablolara dayanır, üretici verisiyle doğrulanmalıdır.'));
  }

  function init(opts) {
    container = opts.container;
    getState = opts.getState;
    onChange = opts.onChange;
    onEdit = opts.onEdit || opts.onChange;
  }

  window.HDrcUi = { init, render };
})();
