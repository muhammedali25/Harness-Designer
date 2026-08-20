/* Harness Designer - Cirris Test sayfası
 *
 * Hesabın tamamı core/cirris.js içindedir (DOM'suz, saf mantık). Bu dosya
 * yalnızca gösterir ve parametre alanlarını yönetir.
 *
 * ============ PARAMETRELER NEREDE SAKLANIR? ============
 * Kontak direnci payı, ölçüm/imalat payı, örgü düzeltmesi ve ölçüm sıcaklığı
 * KULLANICI / TESİS TERCİHİDİR, proje verisi DEĞİLDİR:
 *   - Kullanılan test cihazına, adaptör takımına ve ölçüm ortamına bağlıdır;
 *     aynı proje dosyası başka bir tesiste başka değerlerle sınanır.
 *   - Çizimin, BOM'un veya PDF'in içeriğini değiştirmezler; yalnızca bu
 *     sayfadaki öneri sayısını etkilerler.
 *   - Değişmeleri projeyi "kaydedilmemiş" duruma düşürmemelidir.
 * Bu yüzden localStorage'da tutulurlar (core/theme.js ve blok şema görünüm
 * anahtarlarıyla aynı kalıp). Ayrıca proje verisi olsalardı core/schema.js'e
 * yeni alan eklemek gerekirdi; bu tur o dosyaya dokunulmuyor.
 *
 * ============ CİHAZA DOSYA DIŞA AKTARIMI YOK ============
 * Cirris'e program dosyası üretmek, hedef cihazın ve yazılım sürümünün içe
 * aktarma biçimini bilmeyi gerektirir. Kullanıcı bunu henüz bildirmedi;
 * biçimi varsaymak projenin "uydurma veri yok" kuralına aykırı olurdu.
 * Bu turda yalnızca CSV verilir, cihaza elle girilmek üzere.
 */
(function () {
  let container, getState;
  let params = null;
  let resultsBox = null;

  const LS_KEY = 'hd.cirris.params';

  /* ================= Küçük yardımcılar ================= */

  function h(tag, cls, text) {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }

  /* Türkçe ondalık ayracı virgüldür. */
  function tr(v, digits) {
    if (v == null || !isFinite(v)) return '—';
    return Number(v).toFixed(digits).replace('.', ',');
  }

  function ohm(v) { return v == null ? '—' : tr(v, 4) + ' Ω'; }

  function mm(v) { return v == null ? '—' : tr(v, 0) + ' mm'; }

  /* localStorage yoksa / bozuksa varsayılanlarla devam edilir; hiçbir koşulda
   * hata fırlatmaz. */
  function loadParams() {
    let raw = null;
    try { raw = localStorage.getItem(LS_KEY); } catch (e) { raw = null; }
    let obj = null;
    if (raw) { try { obj = JSON.parse(raw); } catch (e) { obj = null; } }
    return HCirris.normalizeParams(obj || HCirris.DEFAULTS);
  }

  function saveParams() {
    try { localStorage.setItem(LS_KEY, JSON.stringify(params)); } catch (e) { /* yoksay */ }
  }

  /* ================= CSV ================= */

  /* ui/testplan.js ve ui/bom.js ile aynı kalıp: BOM işareti + noktalı virgül
   * ayraç (Türkçe Excel yerel ayarı) + CRLF. */
  function toCsv(state) {
    const res = HCirris.analyze(state, params);
    const esc = (v) => '"' + String(v == null ? '' : v).replace(/"/g, '""') + '"';
    const lines = [];

    /* Parametreler dosyanın başına yazılır: sayının hangi varsayımla üretildiği
     * dosyadan ayrılmasın. */
    lines.push(['# Cirris süreklilik testi — önerilen üst limitler'].map(esc).join(';'));
    lines.push(['# Kontak direnci payı (mΩ/kontak)',
      res.params.contactMilliOhm == null ? 'GİRİLMEDİ — limit hesaplanmadı' : res.params.contactMilliOhm].map(esc).join(';'));
    lines.push(['# Ölçüm / imalat payı (%)', res.params.tolerancePct].map(esc).join(';'));
    lines.push(['# Örgü / kaplama düzeltmesi (×)', res.params.strandFactor].map(esc).join(';'));
    lines.push(['# Ölçüm sıcaklığı (°C)',
      res.params.tempC == null ? 'düzeltme uygulanmadı (tablo 20 °C)' : res.params.tempC].map(esc).join(';'));
    lines.push(['# Bu dosya cihaz programı DEĞİLDİR; değerler Cirris arayüzüne elle girilir.'].map(esc).join(';'));
    lines.push('');

    const head = ['#', 'Ağ', 'Sinyal', 'Erişim Noktaları', 'Ölçüm Yolu', 'Damar', 'Toplam Uzunluk (mm)',
      'AWG', 'Yol Direnci (Ω)', 'Ağ Toplam İletken Direnci (Ω)', 'Kontak Sayısı',
      'Önerilen Üst Limit (Ω)', 'Bileşen', 'Not'];
    lines.push(head.map(esc).join(';'));

    res.nets.forEach((n, i) => {
      lines.push([
        i + 1,
        n.label,
        n.signals.join(' / '),
        n.accessPoints.map((a) => a.label).join(' · '),
        n.pathFrom ? (n.pathFrom.label + ' ↔ ' + n.pathTo.label) : '',
        n.wireCount,
        n.totalLengthMm == null ? '' : n.totalLengthMm,
        n.awgList.join(' / '),
        n.pathOhm == null ? '' : String(n.pathOhm).replace('.', ','),
        n.segmentOhm == null ? '' : String(n.segmentOhm).replace('.', ','),
        n.contactCount == null ? '' : n.contactCount,
        n.limitOhm == null ? '' : String(n.limitOhm).replace('.', ','),
        n.hasComponent ? 'VAR — ' + n.componentPoints.map((c) => c.label).join(', ') : 'yok',
        n.notes.join(' ')
      ].map(esc).join(';'));
    });
    return '﻿' + lines.join('\r\n');
  }

  /* ================= Parametre alanları ================= */

  function buildParams() {
    const box = h('div', 'cirris-params');
    box.appendChild(h('div', 'cirris-params-title', 'Hesap Parametreleri'));

    const grid = h('div', 'cirris-param-grid');
    HCirris.PARAM_DEFS.forEach((d) => {
      const lab = h('label', 'cirris-param');
      const head = h('span', 'cirris-param-head');
      head.appendChild(h('span', 'cirris-param-name', d.tr));
      head.appendChild(h('span', 'cirris-param-unit', d.unit));
      lab.appendChild(head);

      const inp = document.createElement('input');
      inp.type = 'number';
      inp.step = String(d.step);
      inp.min = String(d.min);
      inp.max = String(d.max);
      inp.value = params[d.key] == null ? '' : String(params[d.key]);
      if (d.placeholder) inp.placeholder = d.placeholder;
      inp.title = d.hint;
      inp.addEventListener('input', () => {
        const raw = inp.value.trim();
        const next = Object.assign({}, params);
        next[d.key] = raw === '' ? null : Number(raw);
        params = HCirris.normalizeParams(next);
        saveParams();
        refreshResults();
      });
      lab.appendChild(inp);
      lab.appendChild(h('span', 'cirris-param-hint', d.hint));
      grid.appendChild(lab);
    });
    box.appendChild(grid);

    const reset = h('button', 'mini-btn', '↺ Varsayılanlara Dön');
    reset.title = 'Parametreleri modülün gerekçeli varsayılanlarına döndürür.';
    reset.addEventListener('click', () => {
      params = HCirris.normalizeParams(HCirris.DEFAULTS);
      saveParams();
      render();
      if (window.HApp) HApp.toast('Cirris parametreleri varsayılana döndü.');
    });
    box.appendChild(reset);
    return box;
  }

  /* ================= Test edilebilirlik özeti ================= */

  function buildFindings(state) {
    const box = h('div', 'cirris-findings');
    let findings = [];
    try {
      findings = HDrc.check(state).findings.filter((f) => f.category === 'testability');
    } catch (e) { findings = []; }

    const title = h('div', 'cirris-params-title', 'Test Edilebilirlik Denetimi');
    box.appendChild(title);

    if (!findings.length) {
      box.appendChild(h('div', 'cirris-ok',
        '✓ Test edilebilirlik bulgusu yok: her ağın uçları erişilebilir ve adreslenebilir.'));
      return box;
    }

    const byRule = {};
    findings.forEach((f) => { (byRule[f.ruleId] = byRule[f.ruleId] || []).push(f); });

    Object.keys(byRule).forEach((ruleId) => {
      const arr = byRule[ruleId];
      const rule = HDrc.ruleById(ruleId);
      const row = h('div', 'cirris-finding sev-' + arr[0].severity);
      const head = h('div', 'cirris-finding-head');
      head.appendChild(h('span', 'drc-sev-tag sev-' + arr[0].severity,
        arr[0].severity === 'error' ? 'HATA' : (arr[0].severity === 'warning' ? 'UYARI' : 'BİLGİ')));
      head.appendChild(h('span', 'cirris-finding-name', (rule && rule.tr) || ruleId));
      head.appendChild(h('span', 'cirris-finding-count', arr.length + ' ağ'));
      row.appendChild(head);
      arr.slice(0, 6).forEach((f) => row.appendChild(h('div', 'cirris-finding-msg', '· ' + f.message)));
      if (arr.length > 6) row.appendChild(h('div', 'cirris-finding-msg', '… (+' + (arr.length - 6) + ')'));
      box.appendChild(row);
    });

    const go = h('button', 'mini-btn', 'Kural Denetimi sayfasında aç');
    go.addEventListener('click', () => { if (window.HApp) HApp.switchTab('drc'); });
    box.appendChild(go);
    return box;
  }

  /* ================= Sonuç tablosu ================= */

  function buildTable(res) {
    const table = document.createElement('table');
    table.className = 'data-table cirris-table';
    const thead = document.createElement('tr');
    ['#', 'Ağ / Sinyal', 'Erişim Noktaları', 'Damar', 'Toplam Uzunluk', 'AWG',
      'Yol Direnci', 'Kontak', 'Önerilen Üst Limit', 'Bileşen'].forEach((t) => {
        const th = document.createElement('th'); th.textContent = t; thead.appendChild(th);
      });
    table.appendChild(thead);

    res.nets.forEach((n, idx) => {
      const trow = document.createElement('tr');
      if (n.accessPoints.length < 2) trow.className = 'cirris-row-untestable';

      const td = (txt, cls) => {
        const c = document.createElement('td');
        if (cls) c.className = cls;
        if (txt != null) c.textContent = txt;
        trow.appendChild(c);
        return c;
      };

      td(idx + 1);

      const cName = td(null);
      cName.appendChild(h('div', 'cirris-net-label', n.label));
      if (n.signals.length) cName.appendChild(h('div', 'cirris-net-sig', n.signals.join(' / ')));
      if (n.notes.length) {
        const note = h('div', 'cirris-net-note', n.notes.join(' '));
        cName.appendChild(note);
      }

      const cAcc = td(null);
      if (!n.accessPoints.length) {
        cAcc.appendChild(h('span', 'cirris-warn', 'yok'));
      } else {
        n.accessPoints.forEach((a) => {
          const chip = h('span', 'cirris-ap', a.label);
          chip.title = a.kindTr + ' · bağlantı: ' + a.probe;
          if (a.probe === 'manuel') chip.classList.add('manual');
          cAcc.appendChild(chip);
        });
      }
      if (n.breakoutCount) {
        const b = h('span', 'cirris-ap cont', '+' + n.breakoutCount + ' dallanma');
        b.title = 'Hat dallanma noktasında sürüyor; ölçüm karşı taraftaki ağla birlikte yapılır.';
        cAcc.appendChild(b);
      }

      td(n.wireCount);
      td(mm(n.totalLengthMm));
      td(n.awgList.length ? n.awgList.join(' / ') : '—');

      const cR = td(null, 'cirris-num');
      if (n.pathOhm != null) {
        cR.textContent = ohm(n.pathOhm);
        cR.title = 'Ölçüm yolu: ' + n.pathFrom.label + ' ↔ ' + n.pathTo.label +
          ' (en kötü hâl). 20 °C iletken direnci.';
      } else if (n.segmentOhm != null) {
        cR.textContent = '(' + ohm(n.segmentOhm) + ')';
        cR.className = 'cirris-num cirris-faint';
        cR.title = 'Ölçülebilir bir yol yok; bu, ağdaki kabloların toplam iletken direncidir.';
      } else {
        cR.textContent = '—';
      }

      td(n.contactCount == null ? '—' : n.contactCount, 'cirris-num');

      const cL = td(null, 'cirris-num');
      if (n.limitOhm != null) {
        cL.textContent = ohm(n.limitOhm);
        cL.classList.add('cirris-limit');
      } else {
        cL.textContent = '—';
        cL.className = 'cirris-num cirris-faint';
        cL.title = n.limitReason === 'kontak-payi-yok'
          ? 'Kontak direnci payı girilmedi; limit uydurulmaz.'
          : (n.limitReason === 'erisim-yetersiz'
            ? 'İki erişim noktası yok; ölçülecek yol tanımlı değil.'
            : 'Kablo verisi eksik.');
      }

      const cC = td(null);
      if (n.hasComponent) {
        const b = h('span', 'cirris-comp', n.componentPoints.map((c) => c.label).join(', '));
        b.title = 'Bu ağda hat üstü eleman bacağı var; saf iletken direnci ölçüme esas değildir.';
        cC.appendChild(b);
      } else {
        cC.textContent = '—';
      }

      table.appendChild(trow);
    });
    return table;
  }

  function refreshResults() {
    if (!resultsBox) return;
    const state = getState();
    resultsBox.innerHTML = '';

    const res = HCirris.analyze(state, params);

    const s = res.summary;
    const bar = h('div', 'cirris-summary');
    const card = (n, label, cls) => {
      const c = h('div', 'cirris-sum-card' + (cls ? ' ' + cls : ''));
      c.appendChild(h('div', 'cirris-sum-n', String(n)));
      c.appendChild(h('div', 'cirris-sum-l', label));
      bar.appendChild(c);
    };
    card(s.netCount, 'elektriksel ağ');
    card(s.measurable, 'ölçülebilir (≥2 erişim)');
    card(s.withLimit, 'limit önerildi', s.withLimit ? 'good' : 'muted');
    card(s.withComponent, 'bileşen içeren', s.withComponent ? 'warn' : 'muted');
    resultsBox.appendChild(bar);

    if (res.params.contactMilliOhm == null) {
      resultsBox.appendChild(h('div', 'warn-banner cirris-banner',
        '⚠ Kontak direnci payı girilmediği için üst limit HESAPLANMADI. Bu değer bilinçli olarak ' +
        'uydurulmamıştır: kullanacağınız kontağın veri sayfasındaki milivolt düşümünü test akımına ' +
        'bölerek elde edin ve yukarıdaki alana girin. Alan doldurulduğu anda tablo güncellenir.'));
    }
    if (!res.tempApplied) {
      resultsBox.appendChild(h('div', 'panel-hint',
        'Sıcaklık düzeltmesi UYGULANMADI: direnç tablosu 20 °C içindir. Ölçümü belirgin farklı bir ' +
        'sıcaklıkta yapıyorsanız "Ölçüm sıcaklığı" alanını doldurun.'));
    }

    resultsBox.appendChild(buildTable(res));

    if (!res.nets.length) {
      resultsBox.appendChild(h('div', 'empty-note',
        'Elektriksel ağ yok. Blok Şema sayfasında konektörler arasına kablo çizdiğinizde bu tablo dolar.'));
    }
  }

  /* ================= Sayfa ================= */

  function render() {
    const state = getState();
    container.innerHTML = '';
    if (!params) params = loadParams();

    const header = h('div', 'panel-header');
    const left = h('div');
    left.appendChild(h('h2', null, 'Cirris Test'));
    left.appendChild(h('div', 'panel-sub', 'Süreklilik direnç limitleri ve test edilebilirlik denetimi'));
    header.appendChild(left);

    const actions = h('div', 'panel-actions');
    const csvBtn = h('button', 'tbtn', '⤓ CSV');
    csvBtn.title = 'Ağ tablosunu ve kullanılan parametreleri CSV olarak indir';
    csvBtn.addEventListener('click', () => {
      const blob = new Blob([toCsv(getState())], { type: 'text/csv;charset=utf-8' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = (state.meta.drawingNumber || 'harness').replace(/[^a-z0-9\-_]+/gi, '_') + '_Cirris.csv';
      a.click();
      if (window.HApp) HApp.toast('Cirris tablosu, CSV olarak indirildi.');
    });
    actions.appendChild(csvBtn);
    header.appendChild(actions);
    container.appendChild(header);

    container.appendChild(h('div', 'panel-hint',
      'Her elektriksel ağ için beklenen döngü direnci ve Cirris süreklilik testine girecek üst limit önerisi. ' +
      'Direnç, data/wirespec.js AWG tablosundan (20 °C, tavlanmış bakır) hesaplanır: R = Ω/km × mm / 1.000.000. ' +
      'Üst limit = (bakır direnci × örgü düzeltmesi × sıcaklık düzeltmesi + kontak sayısı × kontak payı) × (1 + ölçüm payı). ' +
      'Ağlar Kural Denetimi ile aynı kurallarla kurulur: pin düzeyinde birleşme, elemanın iki yakası ayrı ağ, ' +
      'dallanma noktası birleştirilmez.'));

    container.appendChild(h('div', 'cirris-note',
      'Bu sayfa Cihaza PROGRAM DOSYASI ÜRETMEZ. Hangi Cirris cihazını ve yazılım sürümünü kullandığınız ' +
      'henüz belirtilmediği için içe aktarma biçimi varsayılmadı — biçimi uydurmak yanlış test programı ' +
      'üretirdi. Değerler cihaz arayüzüne elle girilmek üzere verilir; CSV dışa aktarımı vardır. ' +
      'Cihaz/sürüm bilgisini paylaştığınızda dosya çıktısı eklenebilir.'));

    container.appendChild(buildParams());
    container.appendChild(buildFindings(state));

    resultsBox = h('div', 'cirris-results');
    container.appendChild(resultsBox);
    refreshResults();
  }

  function init(opts) {
    container = opts.container;
    getState = opts.getState;
    params = loadParams();
  }

  window.HCirrisUi = { init, render, toCsv };
})();
