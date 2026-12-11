/* Harness Designer - Kıvırma (Crimp) Çizelgesi
 *
 * Üretim sahasının ihtiyacı olan sayfa: her kıvrılacak uç için kontak, alet,
 * pozisyoner, soyma boyu ve kabul kriteri tek tabloda. Ayrıca hangi aletlerin
 * hazırlanacağını gösteren alet listesi ve kontak sipariş özeti.
 *
 * Veri kaynakları: pin.contactSize / contactPN / crimpTool (elle girilebilir),
 * eksikse HContacts referans tablosundan tamamlanır; kabul kriterleri
 * HCrimpSpec'ten gelir.
 *
 * ============ ÇEVİRİ (v2.14.0) ============
 * ÇEVRİLİR : sayfa başlığı, sütun adları, düğmeler, uyarı ve kabul kriteri
 *            metinleri, satırın "Soket / Pim" gibi TÜRETİLEN sınıf adı.
 * ÇEVRİLMEZ: Ref Des, pin numarası, sinyal adı, kontak ve kablo parça
 *            numaraları, AWG, renk kodu, alet ve pozisyoner adları
 *            (M22520/1-01 …), HCrimpSpec / HContacts metinleri. Bunlar
 *            katalog ve proje verisidir; sipariş ve tezgâh kaydıyla birebir
 *            tutmak zorundadır.
 *
 * ============ buildRows(state, opts) NİÇİN DİL ALIYOR ============
 * Satırların ÜÇ tüketicisi var ve üçünün doğru dili farklı:
 *   ekran        -> ARAYÜZ dili (kullanıcının tercihi),
 *   CSV          -> BELGE dili  (çıktıdır, ekran tercihi değil),
 *   PDF yaprağı  -> BELGE dili  (pdf-template.js `HCrimp.buildRows(state)`
 *                   diye DİLSİZ çağırıyor ve o dosya bu ajanın kapsamında
 *                   değil).
 * Bu yüzden `opts.lang` verilmezse varsayılan BELGE DİLİDİR: dilsiz kalan tek
 * çağıran belge üreticisidir ve bir belge, üretenin ekran tercihine göre dil
 * değiştirmemelidir. Arayüz kendi dilini açıkça geçirir.
 */
(function () {
  let container, getState, onChange, onEdit;

  /* ================= Çeviri sözlüğü =================
   * Sözlük bu dosyada durur (core/i18n.js bölüm 4); yerel yedeğin gerekçesi
   * ui/notes.js başındaki notta. */
  const TEXT = {
    tr: {
      'ui.crimp.title': 'Uç Sonlandırma Çizelgesi',
      'ui.crimp.sub': '{rows} sonlandırma · {tools} farklı sıkma aleti kurulumu',
      'ui.crimp.operation.screw': 'Vidalı klemens bağlantısı',
      'ui.crimp.operation.spring': 'Yaylı klemens bağlantısı',
      'ui.crimp.operation.clamp': 'Klemens bağlantısı',
      'ui.crimp.operation.solder': 'Lehimli sonlandırma',
      'ui.crimp.operation.integral': 'Sabit kontak bağlantısı',
      'ui.crimp.operation.seal': 'Kablo ucu kapatma',
      'ui.crimp.operation.ultrasonic': 'Ultrasonik kaynak',
      'ui.crimp.fill': 'Önerilen Kontak Boyutlarını Kaydet',
      'ui.crimp.fill.title': 'Yalnız boş kontak boyutlarını kablonun AWG değerinden doldurur.',
      'ui.crimp.fill.done': '{n} ucun kontak boyutu kaydedildi.',
      'ui.crimp.fill.none': 'Tamamlanacak eksik bilgi yok.',
      'ui.crimp.csv': 'CSV',
      'ui.crimp.csvDone': 'Kıvırma çizelgesi CSV olarak indirildi.',
      'ui.crimp.hint': 'Desteklenen konektör ailelerinde M39029 / M22520 referansları öneri olarak gösterilir. ' +
        'Kontak, alet ve kabul değerlerini üretici belgesi ve proje şartnamesiyle doğrulayın.',
      'ui.crimp.pullForSplice': 'Şartname gerekli',
      'ui.crimp.empty': 'Sonlandırılacak uç yok. Blok Şema sayfasında konektör pinlerine kablo bağladığınızda bu çizelge otomatik dolar.',
      'ui.crimp.mismatch': '{n} uçta kontak boyutu ile kablo kesiti uyumsuz: {list}. Kontak boyutunu ya da kablo AWG değerini düzeltin.',
      /* --- satır değerleri (ekran + CSV + PDF ortak) --- */
      'ui.crimp.socket': 'Soket',
      'ui.crimp.pin': 'Pim',
      'ui.crimp.cores': '{n} damar',
      /* --- ana çizelge sütunları --- */
      'ui.crimp.col.no': '#',
      'ui.crimp.col.refDes': 'Ref Des',
      'ui.crimp.col.cavity': 'Pin yuvası',
      'ui.crimp.col.signal': 'Sinyal',
      'ui.crimp.col.contact': 'Kontak',
      'ui.crimp.col.contactType': 'Kontak Tipi',
      'ui.crimp.col.size': 'Boyut',
      'ui.crimp.col.contactPn': 'Kontak P/N',
      'ui.crimp.col.awg': 'AWG',
      'ui.crimp.col.wirePn': 'Kablo P/N',
      'ui.crimp.col.color': 'Renk',
      'ui.crimp.col.strip': 'Soyma Boyu',
      'ui.crimp.col.tool': 'Kıvırma Aleti',
      'ui.crimp.col.positioner': 'Pozisyoner',
      'ui.crimp.col.pull': 'Asgari Çekme',
      'ui.crimp.col.pullFull': 'Asgari Çekme Kuvveti',
      /* --- alet listesi / kontak özeti --- */
      'ui.crimp.tools.title': 'Hazırlanacak Alet Listesi',
      'ui.crimp.tools.size': 'Kontak Boyutu',
      'ui.crimp.tools.count': 'Uç Adedi',
      'ui.crimp.tools.empty': 'Kıvırma aleti tanımlı değil.',
      'ui.crimp.order.title': 'Bağlı Hatlardaki Kontaklar',
      'ui.crimp.pn.status': 'Kontak P/N Kaynağı',
      'ui.crimp.pn.catalog': 'Katalogdan atanmış',
      'ui.crimp.pn.entered': 'Kayıtlı P/N · inceleyin',
      'ui.crimp.pn.review': 'Katalog bağı · inceleyin',
      'ui.crimp.pn.saved': 'Arşiv P/N · katalog bulunamadı',
      'ui.crimp.pn.suggested': 'Referans önerisi · {pn}',
      'ui.crimp.pn.missing': 'P/N atanmamış',
      'ui.crimp.order.type': 'Tip',
      'ui.crimp.order.qty': 'Adet',
      'ui.crimp.order.conns': 'Konektörler',
      /* --- kabul kriterleri --- */
      'ui.crimp.acc.title': 'Kabul Kriterleri',
      'ui.crimp.acc.visual': 'Görsel muayene',
      'ui.crimp.acc.visual.body': 'Tel telciklerinin tamamı kıvırma namlusunda olmalı; yalıtım kıvırma bölgesinde yalıtım kavranmış, ' +
        'iletken kıvırmasında dışarıda telcik kalmamış olmalıdır (IPC/WHMA-A-620 Sınıf 3).',
      'ui.crimp.acc.pull': 'Çekme testi',
      'ui.crimp.acc.pull.body': 'Tel uçları için AWG bazlı referans değerleri çizelgededir. ' +
        'Ek manşonunun çekme eşiğini üretici belgesi ve proje şartnamesinden belirleyin.',
      'ui.crimp.acc.height': 'Kıvırma yüksekliği',
      'ui.crimp.acc.cal': 'Alet kalibrasyonu',
      'ui.crimp.acc.cal.body': 'Kıvırma aletleri kalibrasyon geçerlilik süresi içinde olmalı; her vardiya başında ' +
        'ilk parça onayı yapılmalıdır.'
    },
    en: {
      'ui.crimp.title': 'Termination Schedule',
      'ui.crimp.sub': '{rows} terminations · {tools} distinct tool setups',
      'ui.crimp.fill': 'Save Suggested Contact Sizes',
      'ui.crimp.fill.title': 'Fills blank contact sizes from the connected wire gauge.',
      'ui.crimp.fill.done': 'Contact size saved for {n} terminations.',
      'ui.crimp.fill.none': 'There is no missing data to complete.',
      'ui.crimp.csv': 'CSV',
      'ui.crimp.csvDone': 'Crimp schedule downloaded as CSV.',
      'ui.crimp.hint': 'M39029 / M22520 references appear as suggestions for supported connector families. ' +
        'Verify the contacts, tools and acceptance values against manufacturer documentation and project specifications.',
      'ui.crimp.operation.screw': 'Screw clamp termination',
      'ui.crimp.operation.spring': 'Spring clamp termination',
      'ui.crimp.operation.clamp': 'Terminal block connection',
      'ui.crimp.operation.solder': 'Solder termination',
      'ui.crimp.operation.integral': 'Integral contact connection',
      'ui.crimp.operation.seal': 'Wire end sealing',
      'ui.crimp.operation.ultrasonic': 'Ultrasonic weld',
      'ui.crimp.pullForSplice': 'Specification required',
      'ui.crimp.empty': 'No terminations to crimp. This schedule fills automatically once wires are connected to connector pins on the Block Diagram page.',
      'ui.crimp.mismatch': 'Contact size and wire gauge are incompatible at {n} terminations: {list}. Correct the contact size or the wire AWG.',
      'ui.crimp.socket': 'Socket',
      'ui.crimp.pin': 'Pin',
      'ui.crimp.cores': '{n} conductors',
      'ui.crimp.col.no': '#',
      'ui.crimp.col.refDes': 'Ref Des',
      'ui.crimp.col.cavity': 'Cavity',
      'ui.crimp.col.signal': 'Signal',
      'ui.crimp.col.contact': 'Contact',
      'ui.crimp.col.contactType': 'Contact Type',
      'ui.crimp.col.size': 'Size',
      'ui.crimp.col.contactPn': 'Contact P/N',
      'ui.crimp.col.awg': 'AWG',
      'ui.crimp.col.wirePn': 'Wire P/N',
      'ui.crimp.col.color': 'Colour',
      'ui.crimp.col.strip': 'Strip Length',
      'ui.crimp.col.tool': 'Crimp Tool',
      'ui.crimp.col.positioner': 'Positioner',
      'ui.crimp.col.pull': 'Min. Pull',
      'ui.crimp.col.pullFull': 'Minimum Pull Force',
      'ui.crimp.tools.title': 'Tool Set-up List',
      'ui.crimp.tools.size': 'Contact Size',
      'ui.crimp.tools.count': 'Terminations',
      'ui.crimp.tools.empty': 'No crimp tool specified.',
      'ui.crimp.order.title': 'Contacts on Connected Wires',
      'ui.crimp.pn.status': 'Contact P/N Source',
      'ui.crimp.pn.catalog': 'Assigned from catalog',
      'ui.crimp.pn.entered': 'Saved P/N · review',
      'ui.crimp.pn.review': 'Catalog link · review',
      'ui.crimp.pn.saved': 'Archived P/N · catalog unavailable',
      'ui.crimp.pn.suggested': 'Reference suggestion · {pn}',
      'ui.crimp.pn.missing': 'P/N unassigned',
      'ui.crimp.order.type': 'Type',
      'ui.crimp.order.qty': 'Qty',
      'ui.crimp.order.conns': 'Connectors',
      'ui.crimp.acc.title': 'Acceptance Criteria',
      'ui.crimp.acc.visual': 'Visual inspection',
      'ui.crimp.acc.visual.body': 'All strands must be inside the crimp barrel; the insulation crimp must grip the insulation and ' +
        'no strand may be left outside the conductor crimp (IPC/WHMA-A-620 Class 3).',
      'ui.crimp.acc.pull': 'Pull test',
      'ui.crimp.acc.pull.body': 'The schedule lists AWG-based reference values for wire terminations. ' +
        'Determine the splice pull-force limit from manufacturer documentation and project specifications.',
      'ui.crimp.acc.height': 'Crimp height',
      'ui.crimp.acc.cal': 'Tool calibration',
      'ui.crimp.acc.cal.body': 'Crimp tools must be within their calibration validity period; a first-article approval must be ' +
        'performed at the start of every shift.'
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
  /* ARAYÜZ metni */
  function T(key, vars) {
    if (typeof window !== 'undefined' && window.HI18n) { ensureRegistered(); return HI18n.t(key, vars); }
    return localText(key, 'tr', vars);
  }
  /* BELGE / satır metni — dil ZORUNLU */
  function D(key, lang, vars) {
    if (typeof window !== 'undefined' && window.HI18n) { ensureRegistered(); return HI18n.d(key, lang, vars); }
    return localText(key, lang, vars);
  }
  function docLang(state) {
    if (typeof window !== 'undefined' && window.HI18n && HI18n.docLangOf) return HI18n.docLangOf(state);
    const v = state && state.meta ? state.meta.docLang : null;
    return v === 'en' ? 'en' : 'tr';
  }
  function uiLang() {
    if (typeof window !== 'undefined' && window.HI18n && HI18n.getUiLang) return HI18n.getUiLang();
    return 'tr';
  }

  ensureRegistered();

  function h(tag, cls, text) {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }

  function describeStripAt(state, wires, target) {
    const values = [];
    for (const wire of wires) {
      for (const side of ['endA', 'endB']) {
        const end = wire[side];
        if (!end || end.kind !== target.kind || end.refId !== target.refId ||
            (target.pinId != null && end.pinId !== target.pinId)) continue;
        const mm = window.HCutLength?.wireStripInfo(state, wire, side).effectiveMm;
        values.push({ wire, text: mm == null ? '—' : mm + ' mm' });
      }
    }
    if (!values.length) return '—';
    if (values.every((row) => row.text === values[0].text)) return values[0].text;
    return values.map((row) => HSchema.computeWireLabel(state, row.wire) + ' · ' + row.text).join(' / ');
  }

  /* Kıvırma çizelgesi satırlarını üretir.
     opts.lang verilmezse BELGE dili kullanılır (gerekçe dosya başında). */
  function buildRows(state, opts) {
    const lang = (opts && (opts.lang === 'en' || opts.lang === 'tr')) ? opts.lang : docLang(state);
    const rows = [];

    const catalog = new Map(HContacts.catalogParts().map(entry => [entry.id, entry]));
    state.connectors.forEach((c) => {
      HSchema.signalPins(c).forEach((p) => {
        const wires = HSchema.wiresAtPin(state, 'connector', c.id, p.id);
        const w = wires[0];
        if (!w) return;
        const operation = HSchema.connectorTermination(c, p);
        const isCrimp = operation === 'crimp';
        const awg = HSchema.wireAwg(state, w);
        const pnOrigin = HContacts.pinContact(c, p, awg, catalog);
        const { size, pn, type } = pnOrigin;
        const referenceTool = isCrimp && pnOrigin.reference && size ? HContacts.toolFor(size, type) : {};
        const tool = isCrimp ? p.crimpTool || referenceTool.tool || '' : '';
        const positioner = isCrimp
          ? p.contactPositioner || (tool === referenceTool.tool ? referenceTool.positioner : '') || ''
          : '';
        const compat = isCrimp && size && awg ? HContacts.pinCompatible(p, awg) : null;

        rows.push({
          kind: 'connector',
          entity: c, pin: p, wire: w,
          refDes: c.refDes,
          cavity: p.num,
          signal: p.signal || '',
          /* Kontak sınıfı TÜRETİLEN bir etikettir (cinsiyet alanından), veri
             değil: çevrilir. Kontak PARÇA NUMARASI ise çevrilmez. */
          contactType: D(isCrimp ? (type === 'socket' ? 'ui.crimp.socket' : 'ui.crimp.pin') :
            'ui.crimp.operation.' + operation, lang),
          operation, size: isCrimp ? size : '', pn: isCrimp || operation === 'solder' ? pn : '',
          pnOrigin: isCrimp ? pnOrigin : undefined, tool, positioner, awg,
          wirePN: w.partNumber || '',
          color: HColors.codeLabel(HSchema.wireColor(state, w)),
          strip: describeStripAt(state, wires, { kind: 'connector', refId: c.id, pinId: p.id }),
          pull: isCrimp ? HCrimpSpec.pullForceLabel(awg) : '—',
          mismatch: compat === false,
          fromPin: isCrimp
        });
      });
    });

    state.terminals.forEach((t) => {
      const operation = HSchema.terminalTermination(t);
      if (!operation) return;
      const ws = HSchema.wiresAtEntity(state, 'terminal', t.id);
      if (!ws.length) return;
      const w = ws[0];
      const awg = HSchema.wireAwg(state, w);
      rows.push({
        kind: 'terminal',
        entity: t, pin: null, wire: w,
        refDes: t.refDes,
        cavity: '—',
        signal: t.signal || '',
        /* Terminal / ek yöntemi adları KATALOG metnidir (HSchema tabloları,
           bu ajanın dosyaları değil): oldukları dilde geçirilir. */
        contactType: operation === 'crimp' ? HSchema.labelOf(HSchema.TERMINAL_TYPES, t.type).split(' (')[0]
          : D('ui.crimp.operation.' + operation, lang),
        operation,
        size: t.awgRange || '',
        pn: t.partNumber || '',
        tool: operation === 'crimp' ? t.crimpTool || '' : '',
        positioner: '',
        awg,
        wirePN: w.partNumber || '',
        color: HColors.codeLabel(HSchema.wireColor(state, w)),
        strip: describeStripAt(state, ws, { kind: 'terminal', refId: t.id }),
        pull: operation === 'crimp' ? HCrimpSpec.pullForceLabel(awg) : '—',
        mismatch: false,
        fromPin: false
      });
    });

    state.nodes.filter(n => n.type === 'splice' && HSchema.SPLICE_METHODS.some(method => method.id === n.method)).forEach(n => {
      const ws = HSchema.wiresAtEntity(state, 'node', n.id);
      if (!ws.length) return;
      const awg = [...new Set(ws.map(wire => HSchema.wireAwg(state, wire) || '—'))].join(' / ');
      rows.push({
        kind: 'splice',
        entity: n, pin: null, wire: ws[0],
        refDes: n.refDes,
        cavity: D('ui.crimp.cores', lang, { n: ws.length }),
        signal: '',
        contactType: n.method === 'crimp' ? HSchema.labelOf(HSchema.SPLICE_METHODS, n.method).split(' (')[0]
          : D('ui.crimp.operation.' + (n.method === 'solder-sleeve' ? 'solder' : n.method), lang),
        operation: n.method,
        size: '', pn: n.partNumber || '', tool: '', positioner: '',
        awg, wirePN: '', color: '',
        strip: '—',
        pull: n.method === 'crimp' ? D('ui.crimp.pullForSplice', lang) : '—',
        mismatch: false,
        fromPin: false
      });
    });

    return rows;
  }

  /* Hazırlanacak alet listesi */
  function toolSummary(rows) {
    const map = {};
    rows.forEach((r) => {
      if (!r.tool) return;
      const key = r.tool + '|' + (r.positioner || '');
      if (!map[key]) map[key] = { tool: r.tool, positioner: r.positioner, count: 0, sizes: [] };
      map[key].count++;
      if (r.size && map[key].sizes.indexOf(r.size) < 0) map[key].sizes.push(r.size);
    });
    return Object.values(map).sort((a, b) => b.count - a.count);
  }

  /* Atanmış ve önerilmiş P/N'ler ayrı sayılır. */
  function contactSummary(rows) {
    const map = {};
    rows.filter((r) => r.fromPin).forEach((r) => {
      const key = JSON.stringify([r.pn, r.size, r.contactType, r.pnOrigin?.kind]);
      if (!map[key]) map[key] = { pn: r.pn, pnOrigin: r.pnOrigin, size: r.size, type: r.contactType, count: 0, refs: [] };
      map[key].count++;
      if (map[key].refs.indexOf(r.refDes) < 0) map[key].refs.push(r.refDes);
    });
    return Object.values(map).sort((a, b) => b.count - a.count);
  }

  function pnStatus(row, lang) {
    const origin = row.pnOrigin;
    return origin ? D('ui.crimp.pn.' + origin.kind, lang, { pn: origin.pn }) : '';
  }

  function toCsv(state) {
    /* Sütun başlıkları ve satırların türetilen etiketleri BELGE dilinde:
       CSV bir ÇIKTIDIR, ekran tercihi değil (ui/bom.js toCsv ile aynı karar). */
    const lang = docLang(state);
    const rows = buildRows(state, { lang: lang });
    const head = ['ui.crimp.col.refDes', 'ui.crimp.col.cavity', 'ui.crimp.col.signal',
      'ui.crimp.col.contactType', 'ui.crimp.col.size', 'ui.crimp.col.contactPn',
      'ui.crimp.col.awg', 'ui.crimp.col.wirePn', 'ui.crimp.col.color', 'ui.crimp.col.strip',
      'ui.crimp.col.tool', 'ui.crimp.col.positioner', 'ui.crimp.col.pullFull', 'ui.crimp.pn.status'].map((k) => D(k, lang));
    const esc = (v) => '"' + String(v == null ? '' : v).replace(/"/g, '""') + '"';
    const lines = [head.map(esc).join(';')];
    rows.forEach((r) => {
      lines.push([r.refDes, r.cavity, r.signal, r.contactType, r.size, r.pnOrigin?.assigned === false ? '' : r.pn,
        r.awg, r.wirePN, r.color, r.strip, r.tool, r.positioner, r.pull, pnStatus(r, lang)].map(esc).join(';'));
    });
    return '﻿' + lines.join('\r\n');
  }

  /* ================= Çizim ================= */

  function render() {
    const state = getState();
    container.innerHTML = '';
    /* Ekranda ARAYÜZ dili geçerlidir; CSV ve PDF kendi dillerini kendileri
       ister (bkz. buildRows başlığı). */
    const rows = buildRows(state, { lang: uiLang() });

    const header = h('div', 'panel-header');
    const left = h('div');
    left.appendChild(h('h2', null, T('ui.crimp.title')));
    left.appendChild(h('div', 'panel-sub',
      T('ui.crimp.sub', { rows: rows.length, tools: toolSummary(rows).length })));
    header.appendChild(left);

    const actions = h('div', 'panel-actions');
    const fillBtn = h('button', 'tbtn', T('ui.crimp.fill'));
    fillBtn.title = T('ui.crimp.fill.title');
    fillBtn.addEventListener('click', () => {
      let n = 0;
      state.connectors.forEach((c) => {
        HSchema.signalPins(c).forEach((p) => {
          if (p.contactCatalogId || p.contactPN || p.contactSize || !HContacts.referenceAllowed(c) ||
              HSchema.connectorTermination(c, p) !== 'crimp') return;
          const w = wireAt(state, c, p);
          const size = w && HContacts.suggestSize(HSchema.wireAwg(state, w));
          if (!size) return;
          p.contactSize = size;
          n++;
        });
      });
      if (n) onChange('crimp-doldur');
      if (window.HApp) {
        HApp.toast(n ? T('ui.crimp.fill.done', { n: n }) : T('ui.crimp.fill.none'), n ? null : 'warn');
      }
    });
    const csvBtn = h('button', 'tbtn', T('ui.crimp.csv'));
    csvBtn.addEventListener('click', () => {
      const blob = new Blob([toCsv(state)], { type: 'text/csv;charset=utf-8' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      /* Dosya adı ASCII kalır (tezgâha USB ile gider); dile bağlanmaz. */
      a.download = (state.meta.drawingNumber || 'harness').replace(/[^a-z0-9\-_]+/gi, '_') + '_KivirmaCizelgesi.csv';
      a.click();
      if (window.HApp) HApp.toast(T('ui.crimp.csvDone'));
    });
    actions.appendChild(fillBtn); actions.appendChild(csvBtn);
    header.appendChild(actions);
    container.appendChild(header);

    container.appendChild(h('div', 'panel-hint', T('ui.crimp.hint')));

    if (!rows.length) {
      container.appendChild(h('div', 'empty-note', T('ui.crimp.empty')));
      return;
    }

    const mismatches = rows.filter((r) => r.mismatch);
    if (mismatches.length) {
      const w = h('div', 'warn-banner');
      w.appendChild(h('span', null, '⚠'));
      /* Ref Des ve pin numarası listesi VERİDİR: cümlenin içine olduğu gibi
         yerleştirilir, çeviriden geçmez. */
      w.appendChild(h('span', null, T('ui.crimp.mismatch', {
        n: mismatches.length,
        list: mismatches.map((r) => r.refDes + '-' + r.cavity).join(', ')
      })));
      container.appendChild(w);
    }

    /* --- Ana çizelge --- */
    const table = document.createElement('table');
    table.className = 'data-table';
    const thead = document.createElement('tr');
    ['ui.crimp.col.no', 'ui.crimp.col.refDes', 'ui.crimp.col.cavity', 'ui.crimp.col.signal',
      'ui.crimp.col.contact', 'ui.crimp.col.size', 'ui.crimp.col.contactPn', 'ui.crimp.col.awg',
      'ui.crimp.col.color', 'ui.crimp.col.strip', 'ui.crimp.col.tool', 'ui.crimp.col.positioner',
      'ui.crimp.col.pull'].forEach((k) => {
        const th = document.createElement('th'); th.textContent = T(k); thead.appendChild(th);
      });
    table.appendChild(thead);

    rows.forEach((r, i) => {
      const tr = document.createElement('tr');
      if (r.mismatch) tr.className = 'crimp-mismatch';

      const td = (v, cls) => { const e = document.createElement('td'); e.textContent = v; if (cls) e.className = cls; tr.appendChild(e); return e; };
      td(i + 1);
      td(r.refDes, 'b');
      td(r.cavity);
      td(r.signal || '—');
      td(r.contactType);
      td(r.size || '—');

      /* Kontak P/N — elle girilebilir (pinden geliyorsa) */
      const tdPn = document.createElement('td');
      if (r.fromPin) {
        const inp = document.createElement('input');
        inp.type = 'text';
        inp.value = r.pin.contactPN || '';
        inp.setAttribute('aria-label', T('ui.crimp.col.contactPn') + ' · ' + r.refDes + ':' + r.cavity);
        const source = h('small', 'contact-ref-note', pnStatus(r, uiLang()));
        inp.addEventListener('change', () => {
          if (HContacts.setManualPartNumber(r.pin, inp.value, window.HInspector?.warnLegacyCatalogFields)) {
            onChange('kontak-pn');
          }
        });
        tdPn.append(inp, source);
      } else {
        tdPn.textContent = r.pn || '—';
      }
      tr.appendChild(tdPn);

      td(r.awg || '—');
      td(r.color || '—');
      td(r.strip);

      /* Kıvırma aleti — elle girilebilir */
      const tdTool = document.createElement('td');
      if (r.fromPin) {
        const inp = document.createElement('input');
        inp.type = 'text';
        inp.value = r.pin.crimpTool || '';
        inp.placeholder = r.tool || '';
        if (!r.pin.crimpTool && r.tool) inp.classList.add('inherited');
        inp.addEventListener('input', () => {
          const pin = r.pin;
          HContacts.setManualField(pin, 'crimpTool', inp.value, 'contactCatalogFields', !!pin.contactCatalogId);
          onEdit('crimp-alet');
        });
        tdTool.appendChild(inp);
      } else {
        tdTool.textContent = r.tool || '—';
      }
      tr.appendChild(tdTool);

      td(r.positioner || '—');
      td(r.pull);
      table.appendChild(tr);
    });
    container.appendChild(table);

    /* --- Alet listesi ve kontak özeti --- */
    const side = h('div', 'drawing-side');
    side.style.marginTop = '20px';

    const toolCol = h('div', 'drawing-col');
    toolCol.appendChild(h('div', 'section-title', T('ui.crimp.tools.title')));
    const tt = document.createElement('table');
    tt.className = 'data-table';
    const tth = document.createElement('tr');
    ['ui.crimp.col.tool', 'ui.crimp.col.positioner', 'ui.crimp.tools.size', 'ui.crimp.tools.count']
      .forEach((k) => {
        const th = document.createElement('th'); th.textContent = T(k); tth.appendChild(th);
      });
    tt.appendChild(tth);
    const tools = toolSummary(rows);
    if (!tools.length) {
      const tr = document.createElement('tr');
      const tdE = document.createElement('td');
      tdE.colSpan = 4; tdE.className = 'empty-note';
      tdE.textContent = T('ui.crimp.tools.empty');
      tr.appendChild(tdE); tt.appendChild(tr);
    }
    tools.forEach((t) => {
      const tr = document.createElement('tr');
      /* Alet ve pozisyoner adları katalog verisidir; çevrilmez. */
      [t.tool, t.positioner || '—', t.sizes.join(', ') || '—', t.count].forEach((v, i) => {
        const e = document.createElement('td');
        e.textContent = v;
        if (i === 0) e.className = 'b';
        tr.appendChild(e);
      });
      tt.appendChild(tr);
    });
    toolCol.appendChild(tt);
    side.appendChild(toolCol);

    const cCol = h('div', 'drawing-col');
    cCol.appendChild(h('div', 'section-title', T('ui.crimp.order.title')));
    const ct = document.createElement('table');
    ct.className = 'data-table';
    const cth = document.createElement('tr');
    ['ui.crimp.col.contactPn', 'ui.crimp.col.size', 'ui.crimp.order.type',
      'ui.crimp.order.qty', 'ui.crimp.order.conns', 'ui.crimp.pn.status'].forEach((k) => {
      const th = document.createElement('th'); th.textContent = T(k); cth.appendChild(th);
    });
    ct.appendChild(cth);
    contactSummary(rows).forEach((c) => {
      const tr = document.createElement('tr');
      [c.pnOrigin?.assigned ? c.pn : '—', c.size || '—', c.type, c.count, c.refs.join(', '), pnStatus(c, uiLang())].forEach((v, i) => {
        const e = document.createElement('td');
        e.textContent = v;
        if (i === 0) e.className = 'b';
        tr.appendChild(e);
      });
      ct.appendChild(tr);
    });
    cCol.appendChild(ct);
    side.appendChild(cCol);
    container.appendChild(side);

    /* --- Kabul kriterleri ---
       Kıvırma yüksekliği YÖNTEMİ çekirdek metnidir (HCrimpSpec); burada ikinci
       bir kopyası tutulmaz, olduğu gibi taşınır. */
    container.appendChild(h('div', 'section-title', T('ui.crimp.acc.title')));
    const acc = h('div', 'crimp-acceptance');
    [
      [T('ui.crimp.acc.visual'), T('ui.crimp.acc.visual.body')],
      [T('ui.crimp.acc.pull'), T('ui.crimp.acc.pull.body')],
      [T('ui.crimp.acc.height'), HCrimpSpec.CRIMP_HEIGHT_METHOD],
      [T('ui.crimp.acc.cal'), T('ui.crimp.acc.cal.body')]
    ].forEach(([t, d]) => {
      const item = h('div', 'crimp-acc-item');
      item.appendChild(h('div', 'crimp-acc-title', t));
      item.appendChild(h('div', 'crimp-acc-body', d));
      acc.appendChild(item);
    });
    container.appendChild(acc);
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

  window.HCrimp = { init, render, buildRows, toolSummary, contactSummary, pnStatus, toCsv };
})();
