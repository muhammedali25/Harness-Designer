/* Harness Designer - Özellik denetçisi (sağ panel)
 *
 * Seçili varlığın tüm mühendislik alanlarını düzenler. Bölümler katlanabilir;
 * açık/kapalı durumu oturum boyunca korunur.
 */
(function () {
  let box, getState, onChange, onEdit;
  const openSections = {};   // bölüm başlığı -> açık mı

  /* ================= Form yapı taşları ================= */

  function h(tag, cls, text) {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }

  function field(labelText, input, hint) {
    const wrap = h('div', 'fld');
    const lab = h('label', null, labelText);
    wrap.appendChild(lab);
    wrap.appendChild(input);
    if (hint) wrap.appendChild(h('div', 'fld-hint', hint));
    return wrap;
  }

  function row(...nodes) {
    const r = h('div', 'row' + nodes.length);
    nodes.forEach((n) => { const d = h('div'); d.appendChild(n); r.appendChild(d); });
    return r;
  }

  function textInput(value, onInput, placeholder) {
    const i = document.createElement('input');
    i.type = 'text';
    i.value = value || '';
    if (placeholder) i.placeholder = placeholder;
    i.addEventListener('input', () => onInput(i.value));
    return i;
  }

  function numInput(value, onInput, opts) {
    const i = document.createElement('input');
    i.type = 'number';
    i.value = value != null && value !== '' ? value : '';
    if (opts && opts.min != null) i.min = opts.min;
    if (opts && opts.max != null) i.max = opts.max;
    if (opts && opts.step != null) i.step = opts.step;
    i.addEventListener('input', () => onInput(i.value));
    return i;
  }

  /* Enter / blur'da işleyen sayı alanı (pin sayısı gibi yıkıcı işlemler için) */
  function numCommit(value, onCommit, opts) {
    const i = numInput(value, () => {}, opts);
    i.addEventListener('change', () => onCommit(i.value));
    i.addEventListener('keydown', (e) => { if (e.key === 'Enter') i.blur(); });
    return i;
  }

  /* options: [{id, tr}] veya [string] */
  function selectInput(options, value, onInput) {
    const s = document.createElement('select');
    options.forEach((o) => {
      const opt = document.createElement('option');
      if (typeof o === 'string') { opt.value = o; opt.textContent = o; }
      else { opt.value = o.id; opt.textContent = o.tr; }
      if (opt.value === String(value)) opt.selected = true;
      s.appendChild(opt);
    });
    s.addEventListener('change', () => onInput(s.value));
    return s;
  }

  function checkRow(labelText, checked, onToggle) {
    const r = h('div', 'chk-row');
    const c = document.createElement('input');
    c.type = 'checkbox';
    c.checked = !!checked;
    c.addEventListener('change', () => onToggle(c.checked));
    const l = h('label', null, labelText);
    l.addEventListener('click', () => { c.checked = !c.checked; onToggle(c.checked); });
    r.appendChild(c); r.appendChild(l);
    return r;
  }

  function textArea(value, onInput, placeholder) {
    const t = document.createElement('textarea');
    t.value = value || '';
    if (placeholder) t.placeholder = placeholder;
    t.addEventListener('input', () => onInput(t.value));
    return t;
  }

  /* Renk seçici: ana renk + şerit rengi + canlı önizleme */
  function colorPicker(color, onPick) {
    const wrap = h('div', 'color-picker');
    const preview = h('span', 'color-swatch');
    const paint = () => {
      const hex = color.base ? HColors.hexOf(color.base) : 'transparent';
      const st = HColors.stripeHexOf(color);
      preview.style.background = st
        ? 'repeating-linear-gradient(60deg, ' + hex + ' 0 6px, ' + st + ' 6px 10px)'
        : hex;
      preview.title = HColors.trLabel(color) || 'Renk seçilmedi';
    };

    const noneOpt = [{ id: '', tr: '— seçilmedi —' }];
    const opts = noneOpt.concat(HColors.COLORS.map((c) => ({ id: c.code, tr: c.code + ' · ' + c.tr })));

    const base = selectInput(opts, color.base, (v) => { color.base = v; paint(); onPick(color); });
    const stripe = selectInput(opts, color.stripe, (v) => { color.stripe = v; paint(); onPick(color); });

    const grid = h('div', 'color-grid');
    grid.appendChild(field('Ana Renk', base));
    grid.appendChild(field('Şerit (Tracer)', stripe));

    wrap.appendChild(preview);
    wrap.appendChild(grid);
    paint();
    return wrap;
  }

  /* Katlanabilir bölüm */
  function section(title, opts) {
    const key = title;
    if (openSections[key] === undefined) openSections[key] = !(opts && opts.collapsed);
    const wrap = h('div', 'insp-section');
    const head = h('button', 'insp-section-head');
    head.type = 'button';
    const caret = h('span', 'caret', '▾');
    head.appendChild(caret);
    head.appendChild(h('span', null, title));
    if (opts && opts.badge) head.appendChild(h('span', 'insp-badge', opts.badge));
    const body = h('div', 'insp-section-body');

    const sync = () => {
      const open = openSections[key];
      body.style.display = open ? 'block' : 'none';
      caret.textContent = open ? '▾' : '▸';
      head.classList.toggle('collapsed', !open);
    };
    head.addEventListener('click', () => { openSections[key] = !openSections[key]; sync(); });
    sync();

    wrap.appendChild(head);
    wrap.appendChild(body);
    wrap.body = body;
    return wrap;
  }

  function dangerButton(label, onClick) {
    const b = h('button', 'danger-btn', label);
    b.type = 'button';
    b.addEventListener('click', onClick);
    return b;
  }

  function infoChip(text, cls) {
    return h('div', 'insp-chip ' + (cls || ''), text);
  }

  /* ================= Konektör ================= */

  function renderConnector(state, conn) {
    box.appendChild(headerBar('Konektör', conn.refDes, () => {
      HSchema.removeEntity(state, 'connector', conn.id);
      HDiagram.setSelection(null);
      onChange('sil');
    }));

    /* -- Kimlik -- */
    const idn = section('Kimlik');
    const libOpts = [{ id: '', tr: '— Kütüphaneden seç —' }].concat(
      HLibrary.all().map((e) => ({ id: e.id, tr: e.name + (e.manufacturer ? '  |  ' + e.manufacturer : '') })));
    idn.body.appendChild(field('Kütüphane Kaydı', selectInput(libOpts, conn.libraryId, (v) => {
      HLibrary.applyToConnector(conn, HLibrary.findById(v));
      onChange('kutuphane');
    }), 'Seçim; sembol, shell, numaralandırma ve varsayılan aksesuarları doldurur.'));

    idn.body.appendChild(row(
      field('Referans (Ref Des)', textInput(conn.refDes, (v) => { conn.refDes = v; onEdit('refdes'); HDiagram.renderSvg(); })),
      field('Adı / İşlevi', textInput(conn.name, (v) => { conn.name = v; onEdit('ad'); HDiagram.renderSvg(); }))
    ));
    idn.body.appendChild(field('Parça Numarası', textInput(conn.partNumber, (v) => { conn.partNumber = v; onEdit('pn'); HDiagram.renderSvg(); })));
    idn.body.appendChild(row(
      field('Üretici', textInput(conn.manufacturer, (v) => { conn.manufacturer = v; onEdit('uretici'); })),
      field('Aile / Seri', textInput(conn.family, (v) => { conn.family = v; onEdit('aile'); }))
    ));
    idn.body.appendChild(row(
      field('Cinsiyet', selectInput(HSchema.GENDERS, conn.gender, (v) => {
        conn.gender = v;
        conn.pins.forEach((p) => { if (!p.isShell) p.contactType = v === 'socket' ? 'socket' : 'pin'; });
        onChange('cinsiyet');
      })),
      field('Montaj Tipi', selectInput(HSchema.MOUNT_TYPES, conn.mountType, (v) => { conn.mountType = v; onEdit('montaj'); }))
    ));
    idn.body.appendChild(field('Çizim Sembolü', selectInput(
      Object.keys(HSymbols.SYMBOLS).filter((k) => HSymbols.SYMBOLS[k].group === 'Konektör')
        .map((k) => ({ id: k, tr: HSymbols.SYMBOLS[k].label })),
      conn.symbol, (v) => { conn.symbol = v; onChange('sembol'); })));
    box.appendChild(idn);

    /* -- Gövde (Shell) -- */
    const sh = section('Gövde / Shell', { badge: conn.shell.present ? 'VAR' : 'YOK' });
    sh.body.appendChild(checkRow('Konektörde metal gövde (shell) var', conn.shell.present, (v) => {
      conn.shell.present = v;
      if (v) HSchema.attachShellPin(conn); else HSchema.detachShellPin(conn);
      onChange('shell');
    }));
    if (conn.shell.present) {
      sh.body.appendChild(checkRow('Gövde bağlanabilir (ekran / şase topraklama noktası)', conn.shell.groundable, (v) => {
        conn.shell.groundable = v; onEdit('shell-gnd');
      }));
      sh.body.appendChild(row(
        field('Gövde Boyutu (Shell Size)', textInput(conn.shell.size, (v) => { conn.shell.size = v; onEdit('shell-size'); }, 'ör. 13')),
        field('Anahtarlama (Keying)', textInput(conn.shell.keying, (v) => { conn.shell.keying = v; onEdit('keying'); }, 'N / A / B / C / D / E'))
      ));
      sh.body.appendChild(field('Gövde Stili', textInput(conn.shell.style, (v) => { conn.shell.style = v; onEdit('shell-style'); }, 'ör. MIL-DTL-38999 Seri III')));
      sh.body.appendChild(row(
        field('Malzeme', textInput(conn.shell.material, (v) => { conn.shell.material = v; onEdit('shell-mat'); }, 'Alüminyum / Kompozit')),
        field('Kaplama', textInput(conn.shell.finish, (v) => { conn.shell.finish = v; onEdit('shell-fin'); }, 'Kadmiyum / Zn-Ni'))
      ));
      sh.body.appendChild(infoChip('Gövde, pin listesinde "SH" olarak yer alır; ekran kablolarını doğrudan buraya bağlayabilirsiniz.', 'info'));
    }
    box.appendChild(sh);

    /* -- Aksesuarlar -- */
    const acc = section('Aksesuarlar', { collapsed: true, badge: accessoryCount(conn) ? String(accessoryCount(conn)) : '' });
    const A = conn.accessories;
    acc.body.appendChild(field('Buşon (Boot) Tipi', selectInput(HSchema.BOOT_TYPES, A.boot.type, (v) => { A.boot.type = v; onChange('boot'); })));
    if (A.boot.type !== 'none') {
      acc.body.appendChild(row(
        field('Buşon Parça No', textInput(A.boot.partNumber, (v) => { A.boot.partNumber = v; onEdit('boot-pn'); })),
        field('Buşon Boyu (mm)', numInput(A.boot.lengthMm, (v) => { A.boot.lengthMm = Number(v) || 0; onEdit('boot-len'); }))
      ));
    }
    acc.body.appendChild(field('Backshell Tipi', selectInput(HSchema.BACKSHELL_TYPES, A.backshell.type, (v) => {
      A.backshell.type = v;
      const def = HSchema.BACKSHELL_TYPES.find((b) => b.id === v);
      A.backshell.emiBand = !!(def && def.emi);
      A.backshell.strainRelief = v === 'strain-relief';
      onChange('backshell');
    })));
    if (A.backshell.type !== 'none') {
      acc.body.appendChild(field('Backshell Parça No', textInput(A.backshell.partNumber, (v) => { A.backshell.partNumber = v; onEdit('bs-pn'); })));
      acc.body.appendChild(checkRow('EMI bandı (band-strap ile ekran sonlandırma)', A.backshell.emiBand, (v) => { A.backshell.emiBand = v; onEdit('emi'); }));
      acc.body.appendChild(checkRow('Gerilim azaltıcı (strain relief) kelepçesi', A.backshell.strainRelief, (v) => { A.backshell.strainRelief = v; onEdit('sr'); }));
    }

    acc.body.appendChild(h('div', 'insp-divider'));
    acc.body.appendChild(checkRow('Toz kapağı (dust cover)', A.dustCover.present, (v) => { A.dustCover.present = v; onChange('dust'); }));
    if (A.dustCover.present) {
      acc.body.appendChild(row(
        field('Toz Kapağı Parça No', textInput(A.dustCover.partNumber, (v) => { A.dustCover.partNumber = v; onEdit('dust-pn'); })),
        field('', checkRow('Zincirli (lanyard)', A.dustCover.lanyard, (v) => { A.dustCover.lanyard = v; onEdit('lanyard'); }))
      ));
    }
    acc.body.appendChild(checkRow('Kilit halkası / kaplin (lock ring)', A.lockRing.present, (v) => { A.lockRing.present = v; onChange('lock'); }));
    if (A.lockRing.present) {
      acc.body.appendChild(row(
        field('Kilit Parça No', textInput(A.lockRing.partNumber, (v) => { A.lockRing.partNumber = v; onEdit('lock-pn'); })),
        field('Kilit Tipi', textInput(A.lockRing.type, (v) => { A.lockRing.type = v; onEdit('lock-type'); }, 'bayonet / vidalı'))
      ));
    }
    acc.body.appendChild(checkRow('Panel somunu (jam nut)', A.jamNut.present, (v) => { A.jamNut.present = v; onChange('jamnut'); }));
    if (A.jamNut.present) acc.body.appendChild(field('Jam Nut Parça No', textInput(A.jamNut.partNumber, (v) => { A.jamNut.partNumber = v; onEdit('jn-pn'); })));
    acc.body.appendChild(checkRow('Sızdırmazlık lastiği (grommet)', A.grommet.present, (v) => { A.grommet.present = v; onChange('grommet'); }));
    if (A.grommet.present) acc.body.appendChild(field('Grommet Parça No', textInput(A.grommet.partNumber, (v) => { A.grommet.partNumber = v; onEdit('gr-pn'); })));

    acc.body.appendChild(h('div', 'insp-divider'));
    const emptyCav = Math.max(0, HSchema.signalPins(conn).length - usedPinCount(state, conn));
    acc.body.appendChild(row(
      field('Boş Kavite Tıpası (Sealing Plug) P/N', textInput(A.sealingPlug.partNumber, (v) => { A.sealingPlug.partNumber = v; onEdit('sp-pn'); })),
      field('Tıpa Adedi', numInput(A.sealingPlug.qty, (v) => { A.sealingPlug.qty = Number(v) || 0; onEdit('sp-qty'); }))
    ));
    if (emptyCav > 0) {
      const b = h('button', 'mini-btn', 'Boş kavite sayısından doldur (' + emptyCav + ')');
      b.type = 'button';
      b.addEventListener('click', () => { A.sealingPlug.qty = emptyCav; onChange('sp-auto'); });
      acc.body.appendChild(b);
    }
    acc.body.appendChild(field('Konektör Etiketi (Marker) Metni', textInput(A.label.text, (v) => { A.label.text = v; onEdit('mark'); })));
    box.appendChild(acc);

    /* -- İmalat ölçüleri -- */
    const mfg = section('İmalat Ölçüleri', { collapsed: true });
    mfg.body.appendChild(row(
      field('Dal Mesafesi (mm)', numInput(conn.breakoutMm, (v) => { conn.breakoutMm = Number(v) || 0; onEdit('breakout'); })),
      field('Soyma Boyu (mm)', numInput(conn.stripLengthMm, (v) => { conn.stripLengthMm = Number(v) || 0; onEdit('strip'); }))
    ));
    mfg.body.appendChild(field('Yüz Diyagramı Görünüş Yönü', selectInput(HSchema.VIEW_SIDES, conn.faceView, (v) => { conn.faceView = v; onChange('faceview'); })));
    box.appendChild(mfg);

    /* -- Numaralandırma -- */
    box.appendChild(buildNumberingSection(state, conn));

    /* -- Yüz diyagramı -- */
    box.appendChild(buildFaceSection(state, conn));

    /* -- Pinler -- */
    box.appendChild(buildPinSection(state, conn));
  }

  /* ---------- Konektör yüz diyagramı ---------- */

  let focusPinId = null;

  function buildFaceSection(state, conn) {
    const sec = section('Konektör Yüzü', {
      badge: conn.faceView === 'rear' ? 'LEHİM' : 'KONTAKT'
    });

    sec.body.appendChild(field('Yüz Yerleşimi', selectInput(HFace.LAYOUTS, conn.faceLayout, (v) => {
      conn.faceLayout = v; onChange('face-layout');
    })));

    /* Görünüş yönü — iki durumlu düğme çifti */
    const viewWrap = h('div', 'fld');
    viewWrap.appendChild(h('label', null, 'Görünüş Yönü'));
    const grp = h('div', 'tbtn-group face-view-group');
    HSchema.VIEW_SIDES.forEach((vs) => {
      const b = h('button', 'tbtn' + (conn.faceView === vs.id ? ' on' : ''), vs.tr.split(' (')[0]);
      b.type = 'button';
      b.title = vs.tr;
      b.addEventListener('click', () => { conn.faceView = vs.id; onChange('face-view'); });
      grp.appendChild(b);
    });
    viewWrap.appendChild(grp);
    sec.body.appendChild(viewWrap);

    /* Diyagram */
    const wrap = h('div', 'face-wrap print-surface');
    wrap.innerHTML = '<style>' + HFace.CSS + '</style>' + HFace.buildSvg(conn, { state, view: conn.faceView });
    sec.body.appendChild(wrap);

    /* Kavitelere tıklayınca ilgili pin satırı işaretlenir */
    wrap.querySelectorAll('.fc-cav').forEach((g) => {
      const pid = g.getAttribute('data-pin');
      if (pid === focusPinId) g.classList.add('selected');
      g.addEventListener('click', () => {
        focusPinId = (focusPinId === pid) ? null : pid;
        render();
        if (focusPinId) {
          const rowEl = box.querySelector('tr[data-pin="' + focusPinId + '"]');
          if (rowEl) {
            rowEl.scrollIntoView({ block: 'center', behavior: 'smooth' });
            const inp = rowEl.querySelector('input[type=text]:nth-of-type(1)');
            const sig = rowEl.querySelectorAll('input[type=text]')[1] || inp;
            if (sig) sig.focus();
          }
        }
      });
    });

    sec.body.appendChild(h('div', 'fld-hint',
      conn.faceView === 'rear'
        ? 'Lehim tarafı görünüşü kontakt tarafının yatay aynasıdır; pin numaraları değişmez. Kabloları bu yönden takarken sağ–sol karışıklığına dikkat edin.'
        : 'Kontakt tarafı görünüşü, konektöre eşleşme yüzünden bakışı gösterir. Kablolama lehim tarafından yapılıyorsa görünüşü değiştirin.'));

    return sec;
  }

  /* ---------- Pin numaralandırma ---------- */

  function buildNumberingSection(state, conn) {
    const N = conn.numbering;
    const sig = HSchema.signalPins(conn);
    const schemeLabel = HSchema.labelOf(HNumbering.SCHEMES, N.scheme).split(' (')[0].split(' —')[0];
    const sec = section('Pin Numaralandırma', { collapsed: true, badge: schemeLabel });

    sec.body.appendChild(field('Numaralandırma Şeması', selectInput(HNumbering.SCHEMES, N.scheme, (v) => {
      N.scheme = v;
      if (v === 'custom' && !N.customLabels.length) N.customLabels = HNumbering.captureCustom(conn);
      onChange('num-sema');
    })));

    if (N.scheme === 'custom') {
      sec.body.appendChild(field('Etiket Listesi (virgül veya satır ile ayırın)',
        textArea(N.customLabels.join(', '), (v) => {
          N.customLabels = v.split(/[,\n;]/).map((x) => x.trim()).filter((x) => x !== '');
          onEdit('num-liste');
        }), sig.length + ' kavite için ' + N.customLabels.length + ' etiket girildi.'));
    } else {
      sec.body.appendChild(row(
        field('Başlangıç', numInput(N.start, (v) => { N.start = Number(v) || 1; onEdit('num-start'); }, { min: 1 })),
        field('Ön Ek', textInput(N.prefix, (v) => { N.prefix = v; onEdit('num-prefix'); }, 'ör. P'))
      ));
      sec.body.appendChild(row(
        field('Son Ek', textInput(N.suffix, (v) => { N.suffix = v; onEdit('num-suffix'); })),
        N.scheme === 'rowAlpha'
          ? field('Sıra Uzunluğu', numInput(N.rowSize, (v) => { N.rowSize = Number(v) || 10; onEdit('num-rowsize'); }, { min: 1 }))
          : field('Sıralama', selectInput(HNumbering.ORDERS, N.order, (v) => { N.order = v; onEdit('num-order'); }))
      ));
      if (N.scheme === 'rowAlpha') {
        sec.body.appendChild(field('Sıralama', selectInput(HNumbering.ORDERS, N.order, (v) => { N.order = v; onEdit('num-order'); })));
      }
      sec.body.appendChild(checkRow('Ters sırada numaralandır', N.reverse, (v) => { N.reverse = v; onEdit('num-reverse'); }));
    }

    /* Önizleme */
    const previewOpts = {
      scheme: N.scheme, start: N.start, prefix: N.prefix, suffix: N.suffix,
      reverse: N.reverse, order: N.order, rowSize: N.rowSize, customLabels: N.customLabels
    };
    const groups = (N.groups || []).filter((g) => Number(g.count) > 0);
    let previewText;
    if (groups.length) {
      const parts = [];
      let used = 0;
      groups.forEach((g) => {
        const n = Math.min(Number(g.count) || 0, sig.length - used);
        if (n <= 0) return;
        parts.push(g.name + ': ' + HNumbering.generate(n, g).slice(0, 4).join(', ') + (n > 4 ? ' …' : ''));
        used += n;
      });
      if (sig.length - used > 0) {
        parts.push('Diğer: ' + HNumbering.generate(sig.length - used, previewOpts).slice(0, 4).join(', ') +
          (sig.length - used > 4 ? ' …' : ''));
      }
      previewText = parts.join('   |   ');
    } else {
      previewText = HNumbering.preview(previewOpts, Math.min(sig.length, 10)) + (sig.length > 10 ? ' …' : '');
    }
    sec.body.appendChild(infoChip('Önizleme: ' + previewText, 'computed'));

    const applyBtn = h('button', 'mini-btn', '⟳ Şemayı Pinlere Uygula');
    applyBtn.type = 'button';
    applyBtn.title = 'Elle girilmiş pin etiketlerinin üzerine yazar.';
    applyBtn.addEventListener('click', () => {
      const res = HNumbering.applyToConnector(conn);
      onChange('num-uygula');
      if (window.HApp) {
        HApp.toast(res.duplicates.length
          ? 'Uygulandı — dikkat: çakışan etiket var (' + res.duplicates.join(', ') + ')'
          : 'Pin numaraları yeniden üretildi.', res.duplicates.length ? 'warn' : null);
      }
    });
    sec.body.appendChild(applyBtn);

    /* Çakışma uyarısı */
    const val = HNumbering.validate(conn);
    if (val.duplicates.length) {
      sec.body.appendChild(infoChip('Çakışan pin etiketi: ' + val.duplicates.join(', '), 'warn'));
    }
    if (val.empties.length) {
      sec.body.appendChild(infoChip(val.empties.length + ' pinin etiketi boş.', 'warn'));
    }

    /* -- Gruplar -- */
    sec.body.appendChild(h('div', 'insp-divider'));
    const gLabel = h('div', 'fld');
    gLabel.appendChild(h('label', null, 'Kavite Grupları (karışık kontak boyutu için)'));
    sec.body.appendChild(gLabel);

    if (!(N.groups || []).length) {
      sec.body.appendChild(h('div', 'fld-hint',
        'Grup tanımlanmadı — tüm kaviteler yukarıdaki şemayı kullanır. ' +
        'Örnek: ilk 4 kavite güç (size 16), kalanlar sinyal (size 22).'));
    }

    (N.groups || []).forEach((g, gi) => {
      const gw = h('div', 'group-card');
      const head = h('div', 'group-card-head');
      head.appendChild(h('span', null, 'Grup ' + (gi + 1)));
      const del = h('button', 'row-del-btn', '✕');
      del.type = 'button';
      del.addEventListener('click', () => {
        N.groups.splice(gi, 1);
        onChange('grup-sil');
      });
      head.appendChild(del);
      gw.appendChild(head);

      gw.appendChild(row(
        field('Grup Adı', textInput(g.name, (v) => { g.name = v; onEdit('grup-ad'); }, 'ör. Güç')),
        field('Kavite Adedi', numInput(g.count, (v) => { g.count = Number(v) || 0; onEdit('grup-adet'); }, { min: 0 }))
      ));
      gw.appendChild(row(
        field('Şema', selectInput(HNumbering.SCHEMES.filter((s) => s.id !== 'custom'), g.scheme, (v) => { g.scheme = v; onEdit('grup-sema'); })),
        field('Başlangıç', numInput(g.start, (v) => { g.start = Number(v) || 1; onEdit('grup-start'); }, { min: 1 }))
      ));
      gw.appendChild(row(
        field('Ön Ek', textInput(g.prefix, (v) => { g.prefix = v; onEdit('grup-prefix'); })),
        field('Kontak Boyutu', selectInput(
          [{ id: '', tr: '— seçilmedi —' }].concat(HContacts.CONTACTS.map((c) => ({ id: c.size, tr: c.size + '  (' + HContacts.awgRangeLabel(c.size) + ')' }))),
          g.contactSize, (v) => { g.contactSize = v; onEdit('grup-kontak'); }))
      ));
      sec.body.appendChild(gw);
    });

    const addG = h('button', 'mini-btn', '＋ Kavite Grubu Ekle');
    addG.type = 'button';
    addG.addEventListener('click', () => {
      if (!N.groups) N.groups = [];
      const used = N.groups.reduce((a, g) => a + (Number(g.count) || 0), 0);
      const remaining = Math.max(0, sig.length - used);
      const isFirst = N.groups.length === 0;
      /* Sonraki grup, aynı şemada kaldığı sürece numaralandırmayı kaldığı
         yerden sürdürür; aksi halde etiketler çakışır. */
      const scheme = isFirst ? 'alphaMil' : N.scheme;
      N.groups.push(HNumbering.makeGroup({
        name: isFirst ? 'Güç' : (N.groups.length === 1 ? 'Sinyal' : 'Grup ' + (N.groups.length + 1)),
        count: isFirst ? Math.min(4, sig.length) : remaining,
        scheme: scheme,
        start: isFirst ? 1 : used + 1,
        contactSize: isFirst ? '16' : '22D'
      }));
      onChange('grup-ekle');
    });
    sec.body.appendChild(addG);

    return sec;
  }

  /* ---------- Pin tablosu ---------- */

  /* Bir pine bağlı kablonun AWG değeri (kontak uyum kontrolü için) */
  function awgAtPin(state, conn, pin) {
    const wires = HSchema.wiresAtPin(state, 'connector', conn.id, pin.id);
    if (!wires.length) return null;
    return HSchema.wireAwg(state, wires[0]);
  }

  function buildPinSection(state, conn) {
    const sig = HSchema.signalPins(conn);
    const sec = section('Pinler', { badge: String(sig.length) + (conn.shell.present ? ' + SH' : '') });

    sec.body.appendChild(field('Pin Sayısı', numCommit(sig.length, (v) => {
      HSchema.resizeConnectorPins(conn, parseInt(v, 10) || 1);
      onChange('pin-sayisi');
    }, { min: 1, max: 256 }), 'Gövde (SH) bu sayıya dahil değildir.'));

    /* Toplu kontak doldurma */
    const fillBtn = h('button', 'mini-btn', '⟳ Kontakları Bağlı Kablo AWG\'sinden Doldur');
    fillBtn.type = 'button';
    fillBtn.title = 'Her pine bağlı kablonun AWG değerine göre kontak boyutu, parça no ve kıvırma aleti önerilir.';
    fillBtn.addEventListener('click', () => {
      let n = 0;
      sig.forEach((p) => {
        const awg = awgAtPin(state, conn, p);
        if (!awg) return;
        const size = HContacts.suggestSize(awg);
        if (!size) return;
        p.contactSize = size;
        p.contactPN = HContacts.partNumberFor(size, conn.gender === 'socket' ? 'socket' : 'pin');
        p.crimpTool = HContacts.toolFor(size).tool;
        n++;
      });
      onChange('kontak-doldur');
      if (window.HApp) HApp.toast(n ? n + ' pinin kontak bilgisi dolduruldu.' : 'Bağlı kablosu olan pin bulunamadı.', n ? null : 'warn');
    });
    sec.body.appendChild(fillBtn);

    const table = document.createElement('table');
    table.className = 'pin-table pin-table-wide';
    const thead = document.createElement('tr');
    ['Pin', 'Sinyal Adı', 'Kontak', ''].forEach((t) => {
      const th = document.createElement('th'); th.textContent = t; thead.appendChild(th);
    });
    table.appendChild(thead);

    const sizeOpts = [{ id: '', tr: '—' }].concat(HContacts.CONTACTS.map((c) => ({ id: c.size, tr: c.size })));
    const mismatches = [];

    conn.pins.forEach((p) => {
      const tr = document.createElement('tr');
      tr.setAttribute('data-pin', p.id);
      if (p.isShell) tr.className = 'shell-row';
      if (p.id === focusPinId) tr.classList.add('focus-row');

      /* Pin etiketi */
      const tdNum = document.createElement('td');
      if (p.isShell) {
        tdNum.textContent = 'SH';
        tdNum.title = 'Gövde / ekran bağlantısı';
      } else {
        const ni = document.createElement('input');
        ni.type = 'text'; ni.value = p.num; ni.className = 'pin-num-input';
        ni.addEventListener('input', () => { p.num = ni.value; onEdit('pin-num'); HDiagram.renderSvg(); });
        tdNum.appendChild(ni);
        if (p.group) tdNum.title = 'Grup: ' + p.group;
      }

      /* Sinyal */
      const tdSig = document.createElement('td');
      const si = document.createElement('input');
      si.type = 'text'; si.value = p.signal || '';
      si.placeholder = p.isShell ? 'SHIELD' : 'ör. ADC1_GND';
      si.addEventListener('input', () => { p.signal = si.value; onEdit('pin-signal'); HDiagram.renderSvg(); });
      tdSig.appendChild(si);

      /* Kontak boyutu */
      const tdCon = document.createElement('td');
      if (p.isShell) {
        tdCon.textContent = '—';
      } else {
        const sel = selectInput(sizeOpts, p.contactSize, (v) => {
          p.contactSize = v;
          if (v) {
            p.contactPN = HContacts.partNumberFor(v, conn.gender === 'socket' ? 'socket' : 'pin');
            p.crimpTool = HContacts.toolFor(v).tool;
          }
          onChange('pin-kontak');
        });
        sel.className = 'pin-contact-select';
        const awg = awgAtPin(state, conn, p);
        if (p.contactSize) {
          const t = HContacts.toolFor(p.contactSize);
          sel.title = HContacts.awgRangeLabel(p.contactSize) +
            ' · ' + HContacts.currentFor(p.contactSize) + ' A' +
            (t.tool ? ' · Alet: ' + t.tool + ' / ' + t.positioner : '');
        }
        if (awg && p.contactSize) {
          const compat = HContacts.isCompatible(p.contactSize, awg);
          if (compat === false) {
            sel.classList.add('mismatch');
            mismatches.push(p.num + ' (kontak ' + p.contactSize + ' ↔ AWG' + awg + ')');
          }
        }
        tdCon.appendChild(sel);
      }

      /* Durum */
      const tdSt = document.createElement('td');
      const used = HSchema.wiresAtPin(state, 'connector', conn.id, p.id).length;
      const dot = h('span', 'pin-state ' + (used ? 'used' : 'free'));
      dot.title = used ? used + ' bağlantı' : 'Boş kavite';
      tdSt.appendChild(dot);

      tr.appendChild(tdNum); tr.appendChild(tdSig); tr.appendChild(tdCon); tr.appendChild(tdSt);
      table.appendChild(tr);
    });
    sec.body.appendChild(table);

    if (mismatches.length) {
      sec.body.appendChild(infoChip('Kontak / kablo kesiti uyumsuz: ' + mismatches.join(', '), 'warn'));
    }
    sec.body.appendChild(h('div', 'fld-hint',
      'Kontak parça numaraları ve kıvırma aletleri M39029 / M22520 referans tablosundan gelir; ' +
      'nihai seçimi konektör üreticisinin veri sayfasından doğrulayın.'));

    return sec;
  }

  function accessoryCount(conn) {
    const A = conn.accessories;
    let n = 0;
    if (A.boot.type !== 'none') n++;
    if (A.backshell.type !== 'none') n++;
    if (A.dustCover.present) n++;
    if (A.lockRing.present) n++;
    if (A.jamNut.present) n++;
    if (A.grommet.present) n++;
    return n;
  }

  function usedPinCount(state, conn) {
    return HSchema.signalPins(conn).filter((p) => HSchema.wiresAtPin(state, 'connector', conn.id, p.id).length > 0).length;
  }

  /* ================= Terminal ================= */

  function renderTerminal(state, t) {
    box.appendChild(headerBar('Terminal', t.refDes, () => {
      HSchema.removeEntity(state, 'terminal', t.id);
      HDiagram.setSelection(null);
      onChange('sil');
    }));

    const s1 = section('Tanım');
    s1.body.appendChild(row(
      field('Referans (Ref Des)', textInput(t.refDes, (v) => { t.refDes = v; onEdit('refdes'); HDiagram.renderSvg(); })),
      field('Sinyal Adı', textInput(t.signal, (v) => { t.signal = v; onEdit('signal'); HDiagram.renderSvg(); }))
    ));
    s1.body.appendChild(field('Terminal Tipi', selectInput(HSchema.TERMINAL_TYPES, t.type, (v) => { t.type = v; onChange('term-tip'); })));
    s1.body.appendChild(row(
      field('Parça Numarası', textInput(t.partNumber, (v) => { t.partNumber = v; onEdit('pn'); })),
      field('Üretici', textInput(t.manufacturer, (v) => { t.manufacturer = v; onEdit('mfr'); }))
    ));
    box.appendChild(s1);

    const s2 = section('İmalat Detayı');
    const def = HSchema.TERMINAL_TYPES.find((x) => x.id === t.type);
    if (def && def.stud) {
      s2.body.appendChild(field('Cıvata / Stud Boyutu', textInput(t.studSize, (v) => { t.studSize = v; onEdit('stud'); }, 'ör. M5 / #10')));
    }
    s2.body.appendChild(row(
      field('Uygun AWG Aralığı', textInput(t.awgRange, (v) => { t.awgRange = v; onEdit('awg'); }, 'ör. 22-18')),
      field('Yalıtım', textInput(t.insulation, (v) => { t.insulation = v; onEdit('ins'); }, 'PIDG / yalıtımsız'))
    ));
    s2.body.appendChild(field('Kıvırma Aleti (Crimp Tool)', textInput(t.crimpTool, (v) => { t.crimpTool = v; onEdit('tool'); }, 'ör. M22520/5-01')));
    s2.body.appendChild(field('Not', textArea(t.note, (v) => { t.note = v; onEdit('note'); })));
    box.appendChild(s2);
  }

  /* ================= Demet noktası ================= */

  function renderNode(state, n) {
    box.appendChild(headerBar('Demet Noktası', n.refDes, () => {
      HSchema.removeEntity(state, 'node', n.id);
      HDiagram.setSelection(null);
      onChange('sil');
    }));

    const s1 = section('Tanım');
    s1.body.appendChild(field('Referans (Ref Des)', textInput(n.refDes, (v) => { n.refDes = v; onEdit('refdes'); HDiagram.renderSvg(); })));
    s1.body.appendChild(field('Nokta Tipi', selectInput(HSchema.NODE_TYPES, n.type, (v) => { n.type = v; onChange('node-tip'); })));
    const wires = HSchema.wiresAtEntity(state, 'node', n.id);
    s1.body.appendChild(infoChip('Bu noktaya bağlı kablo sayısı: ' + wires.length, 'info'));
    box.appendChild(s1);

    if (n.type === 'splice' || n.type === 'junction') {
      const s2 = section('Ek (Splice) Detayı');
      s2.body.appendChild(field('Birleştirme Yöntemi', selectInput(HSchema.SPLICE_METHODS, n.method, (v) => { n.method = v; onEdit('method'); })));
      s2.body.appendChild(row(
        field('Splice Parça No', textInput(n.partNumber, (v) => { n.partNumber = v; onEdit('pn'); }, 'ör. D-436-36')),
        field('Manşon / Kılıf P/N', textInput(n.sleevePartNumber, (v) => { n.sleevePartNumber = v; onEdit('sleeve'); }))
      ));
      box.appendChild(s2);
    }

    if (n.type === 'ground') {
      const s3 = section('Topraklama Detayı');
      s3.body.appendChild(field('Topraklama Noktası P/N', textInput(n.partNumber, (v) => { n.partNumber = v; onEdit('pn'); }, 'ör. şase civatası M5')));
      s3.body.appendChild(infoChip('Topraklama noktasına çekilen kablolar varsayılan olarak yeşil/sarı renklendirilir.', 'info'));
      box.appendChild(s3);
    }

    const s4 = section('Not', { collapsed: true });
    s4.body.appendChild(textArea(n.note, (v) => { n.note = v; onEdit('note'); }));
    box.appendChild(s4);
  }

  /* ================= Eleman ================= */

  function renderComponent(state, c) {
    box.appendChild(headerBar('Eleman', c.refDes, () => {
      HSchema.removeEntity(state, 'component', c.id);
      HDiagram.setSelection(null);
      onChange('sil');
    }));

    const s1 = section('Tanım');
    s1.body.appendChild(row(
      field('Referans (Ref Des)', textInput(c.refDes, (v) => { c.refDes = v; onEdit('refdes'); HDiagram.renderSvg(); })),
      field('Değer', textInput(c.value, (v) => { c.value = v; onEdit('value'); HDiagram.renderSvg(); }, 'ör. 1N4007 / 10k'))
    ));
    s1.body.appendChild(field('Eleman Tipi', selectInput(HSchema.COMPONENT_TYPES, c.type, (v) => {
      const def = HSchema.COMPONENT_TYPES.find((t) => t.id === v);
      c.type = v;
      if (def && def.pins.length !== c.pins.length) {
        c.pins = def.pins.map((label, i) => HSchema.makePin({ index: i, num: label, contactType: 'lead' }));
      } else if (def) {
        def.pins.forEach((label, i) => { if (c.pins[i]) c.pins[i].num = label; });
      }
      onChange('comp-tip');
    })));
    s1.body.appendChild(row(
      field('Parça Numarası', textInput(c.partNumber, (v) => { c.partNumber = v; onEdit('pn'); })),
      field('Üretici', textInput(c.manufacturer, (v) => { c.manufacturer = v; onEdit('mfr'); }))
    ));
    s1.body.appendChild(field('Anma Değeri / Rating', textInput(c.rating, (v) => { c.rating = v; onEdit('rating'); }, 'ör. 1A / 1000V / 5A 250V')));
    const def = HSchema.COMPONENT_TYPES.find((t) => t.id === c.type);
    if (def && def.polar) s1.body.appendChild(infoChip('Bu eleman kutupludur — uç sırasına dikkat edin (' + def.pins.join(' → ') + ').', 'warn'));
    box.appendChild(s1);

    const s2 = section('Uçlar');
    const table = document.createElement('table');
    table.className = 'pin-table';
    const thead = document.createElement('tr');
    ['Uç', 'Sinyal Adı', ''].forEach((t) => { const th = document.createElement('th'); th.textContent = t; thead.appendChild(th); });
    table.appendChild(thead);
    c.pins.forEach((p) => {
      const tr = document.createElement('tr');
      const td1 = document.createElement('td'); td1.textContent = p.num;
      const td2 = document.createElement('td');
      const si = document.createElement('input'); si.type = 'text'; si.value = p.signal || '';
      si.addEventListener('input', () => { p.signal = si.value; onEdit('comp-signal'); HDiagram.renderSvg(); });
      td2.appendChild(si);
      const td3 = document.createElement('td');
      const used = HSchema.wiresAtPin(state, 'component', c.id, p.id).length;
      const dot = h('span', 'pin-state ' + (used ? 'used' : 'free'));
      dot.title = used ? used + ' bağlantı' : 'Bağlanmadı';
      td3.appendChild(dot);
      tr.appendChild(td1); tr.appendChild(td2); tr.appendChild(td3);
      table.appendChild(tr);
    });
    s2.body.appendChild(table);
    box.appendChild(s2);

    const s3 = section('Not', { collapsed: true });
    s3.body.appendChild(textArea(c.note, (v) => { c.note = v; onEdit('note'); }));
    box.appendChild(s3);
  }

  /* ================= Kablo ================= */

  function renderWire(state, w) {
    box.appendChild(headerBar('Kablo Bağlantısı', HSchema.computeWireLabel(state, w), () => {
      HSchema.removeWire(state, w.id);
      HDiagram.setSelection(null);
      onChange('sil');
    }));

    const a = HSchema.endpointInfo(state, w.endA);
    const b = HSchema.endpointInfo(state, w.endB);

    const s0 = section('Bağlantı');
    const route = h('div', 'wire-route');
    route.appendChild(h('span', 'route-end', a.label));
    route.appendChild(h('span', 'route-arrow', '→'));
    route.appendChild(h('span', 'route-end', b.label));
    s0.body.appendChild(route);

    const swapBtn = h('button', 'mini-btn', 'Uçları Yer Değiştir');
    swapBtn.type = 'button';
    swapBtn.addEventListener('click', () => {
      const t = w.endA; w.endA = w.endB; w.endB = t;
      onChange('uc-degistir');
    });
    s0.body.appendChild(swapBtn);

    s0.body.appendChild(infoChip('Bağlantı Adı: ' + HSchema.computeWireLabel(state, w), 'computed'));
    s0.body.appendChild(checkRow('Bağlantı adını elle belirle', w.labelOverride, (v) => {
      w.labelOverride = v;
      if (v && !w.label) w.label = HSchema.computeWireLabel(state, w);
      onChange('label-mode');
    }));
    if (w.labelOverride) {
      s0.body.appendChild(field('Özel Bağlantı Adı', textInput(w.label, (v) => { w.label = v; onEdit('label'); HDiagram.renderSvg(); })));
    }
    box.appendChild(s0);

    /* -- Elektriksel -- */
    const s1 = section('Kablo Özellikleri');
    s1.body.appendChild(field('Kablo Tipi', selectInput(HSchema.CABLE_TYPES, w.cableType, (v) => {
      w.cableType = v;
      const def = HSchema.CABLE_TYPES.find((c) => c.id === v);
      if (def) { w.twisted = def.twisted; w.shielded = def.shielded || w.shielded; }
      onChange('kablo-tipi');
    })));
    s1.body.appendChild(row(
      field('AWG', selectInput(HSchema.AWG_OPTIONS, w.awg, (v) => { w.awg = v; onEdit('awg'); HDiagram.renderSvg(); })),
      field('Uzunluk (mm)', numInput(w.lengthMm, (v) => { w.lengthMm = Number(v) || 0; onEdit('uzunluk'); HDiagram.renderSvg(); }))
    ));
    /* AWG'ye uygun kontak boyutu önerisi */
    const sugSize = HContacts.suggestSize(HSchema.wireAwg(state, w));
    if (sugSize) {
      const tool = HContacts.toolFor(sugSize);
      s1.body.appendChild(infoChip(
        'AWG' + HSchema.wireAwg(state, w) + ' için önerilen kontak: boyut ' + sugSize +
        ' · ' + HContacts.currentFor(sugSize) + ' A' + (tool.tool ? ' · alet ' + tool.tool : ''), 'info'));
    }

    s1.body.appendChild(field('Renk', colorPicker(w.color, () => { onEdit('renk'); HDiagram.renderSvg(); })));
    s1.body.appendChild(field('Kablo Parça Numarası', textInput(w.partNumber, (v) => { w.partNumber = v; onEdit('pn'); }, 'ör. M22759/16-22-9')));
    s1.body.appendChild(checkRow('Ekranlı (shielded)', w.shielded, (v) => { w.shielded = v; onChange('ekran'); }));
    s1.body.appendChild(checkRow('Bükümlü (twisted)', w.twisted, (v) => { w.twisted = v; onChange('bukum'); }));
    if (w.twisted) {
      s1.body.appendChild(field('Büküm / metre', textInput(w.twistPerMeter, (v) => { w.twistPerMeter = v; onEdit('twist'); }, 'ör. 12 tur/m')));
    }
    box.appendChild(s1);

    /* -- Koruma ve etiket -- */
    const s2 = section('Koruma ve Etiketleme', { collapsed: true });
    s2.body.appendChild(field('Kılıf / Koruma', selectInput(HSchema.SLEEVE_TYPES, w.sleeveType, (v) => { w.sleeveType = v; onChange('kilif'); })));
    s2.body.appendChild(field('Kablo Etiketi (Marker)', textInput(w.markerText, (v) => { w.markerText = v; onEdit('marker'); })));
    box.appendChild(s2);

    /* -- Elektriksel yük -- */
    const s3 = section('Elektriksel Yük', { collapsed: true });
    s3.body.appendChild(row(
      field('Akım (A)', numInput(w.currentA, (v) => { w.currentA = v; onEdit('akim'); }, { step: 0.1 })),
      field('Gerilim (V)', numInput(w.voltageV, (v) => { w.voltageV = v; onEdit('gerilim'); }))
    ));
    const cap = ampacity(HSchema.wireAwg(state, w));
    if (cap) {
      const load = Number(w.currentA);
      const cls = load && load > cap ? 'warn' : 'info';
      s3.body.appendChild(infoChip('AWG' + HSchema.wireAwg(state, w) + ' için tipik taşıma kapasitesi ≈ ' + cap + ' A'
        + (load ? ' (tanımlı yük: ' + load + ' A)' : ''), cls));
    }
    box.appendChild(s3);

    const s4 = section('Montaj Notu', { collapsed: true });
    s4.body.appendChild(textArea(w.notes, (v) => { w.notes = v; onEdit('note'); }, 'Bu bağlantıya özel montaj talimatı...'));
    box.appendChild(s4);
  }

  /* MIL-W-5088 tek kablo, serbest hava, yaklaşık değerler */
  const AMPACITY = { '32': 0.5, '30': 0.8, '28': 1.4, '26': 2.2, '24': 3.5, '22': 5, '20': 7.5, '18': 10, '16': 13, '14': 17, '12': 23, '10': 33, '8': 46 };
  function ampacity(awg) { return AMPACITY[String(awg)] || null; }

  /* ================= Ortak ================= */

  function headerBar(kind, title, onDelete) {
    const bar = h('div', 'insp-head');
    const left = h('div', 'insp-head-left');
    left.appendChild(h('div', 'insp-kind', kind));
    left.appendChild(h('div', 'insp-title', title || '—'));
    bar.appendChild(left);
    const del = h('button', 'insp-del', '🗑');
    del.type = 'button';
    del.title = 'Sil (Delete tuşu)';
    del.addEventListener('click', onDelete);
    bar.appendChild(del);
    return bar;
  }

  function render() {
    if (!box) return;
    box.innerHTML = '';
    const state = getState();
    const sel = HDiagram.getSelection();

    if (!sel) {
      const empty = h('div', 'inspector-empty');
      empty.appendChild(h('div', 'inspector-empty-icon', '⚙'));
      empty.appendChild(h('div', null, 'Düzenlemek için kanvastan bir öğe seçin.'));
      const tips = h('ul', 'inspector-tips');
      [
        'Kablo çizmek için bir pine, sonra hedef pine tıklayın.',
        'Taşımak için başlık çubuğundan sürükleyin.',
        'Yakınlaştırma: fare tekerleği · Kaydırma: sağ tuşla sürükleme',
        'Seçili öğeyi silmek için Delete tuşuna basın.'
      ].forEach((t) => tips.appendChild(h('li', null, t)));
      empty.appendChild(tips);
      box.appendChild(empty);
      return;
    }

    if (sel.type === 'connector') {
      const c = HSchema.findConnector(state, sel.id);
      if (c) return renderConnector(state, c);
    } else if (sel.type === 'terminal') {
      const t = HSchema.findTerminal(state, sel.id);
      if (t) return renderTerminal(state, t);
    } else if (sel.type === 'node') {
      const n = HSchema.findNode(state, sel.id);
      if (n) return renderNode(state, n);
    } else if (sel.type === 'component') {
      const c = HSchema.findComponent(state, sel.id);
      if (c) return renderComponent(state, c);
    } else if (sel.type === 'wire') {
      const w = HSchema.findWire(state, sel.id);
      if (w) return renderWire(state, w);
    }

    HDiagram.setSelection(null);
  }

  function init(opts) {
    box = opts.container;
    getState = opts.getState;
    onChange = opts.onChange;
    onEdit = opts.onEdit || opts.onChange;
  }

  window.HInspector = { init, render };
})();
