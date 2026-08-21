/* Harness Designer - Revizyon karşılaştırma kipi (core/diffproject.js'in kabuğu)
 *
 * NİYE VAR
 *   core/diffproject.js iki proje durumu arasındaki farkı eksiksiz üretiyordu:
 *   yazılmış, 30 testle doğrulanmış, index.html'de yüklenmiş — ve hiçbir ekran
 *   onu ÇAĞIRMIYORDU. Modül YETİM kaldığı için kullanıcı iki revizyonun farkını
 *   hiç göremedi. Böyle bir kopukluk ne çekirdek testinden ne de tarayıcı
 *   hatasından belli olur: her şey "geçer", ekranda hiçbir şey yoktur. Bu depoda
 *   aynı hata daha önce core/mass.js ve core/pinpropagate.js'te de yaşandı.
 *   Bu dosya o bağı kurar; bekçisi tests/diffui-test.js'tir.
 *
 * BURADA KARŞILAŞTIRMA MANTIĞI YOKTUR
 *   Hangi alanın karşılaştırılacağı, kimliklerin nasıl eşleştirileceği, neyin
 *   "gürültü" sayılacağı kararlarının TAMAMI core/diffproject.js'te durur ve
 *   orada kalmalıdır: iki yerde iki ölçüt tutmak, biri değiştiğinde ötekini
 *   bayat bırakır. Bu dosya yalnızca HDiffProject.diff() çıktısını satırlara
 *   çevirir ve çizer.
 *
 * KİP KENDİ DOM'UNU KURAR
 *   Kütüphane yöneticisi (ui/library.js) kabuğunu index.html'den okur. O desen
 *   burada BİLEREK kullanılmadı: modül, index.html'e tek satır bile eklenmeden
 *   çalışabilmeli. Aksi halde "modül bağlanmamış" hatası bir kez daha, bu sefer
 *   "kabuğu HTML'e eklemeyi unuttuk" biçiminde tekrarlanırdı — ve yine sessizce.
 *   Örnek alınan desen app.js showHelp(): overlay JS ile kurulup
 *   document.body'ye eklenir.
 *   Overlay BİR KEZ kurulup saklanır, açılıp kapanması display ile olur.
 *   REDDEDİLEN ALTERNATİF: her açılışta kurup kapanışta remove() etmek. O zaman
 *   yüklenmiş karşılaştırma dosyası ve süzgeç seçimi her kapanışta kaybolur;
 *   kullanıcı "şu kategoriye bir daha bakayım" dediğinde dosyayı yeniden
 *   seçmek zorunda kalırdı.
 *
 * "NE'DEN NE'YE" — ASIL DEĞER BURADA
 *   "J1-3 değişti" demek hiçbir işe yaramaz. Revizyon farkının bütün değeri
 *   ESKİ ve YENİ değerin YAN YANA görünmesidir; bu yüzden her değişiklik satırı
 *   üç sütundur: alan | eski | yeni. Tezgâhta iş değiştiren (fiziksel) alanlar
 *   ayrıca işaretlenir — ölçütü core/diffproject.js başlığında yazılıdır.
 *
 * YÖN SESSİZ BIRAKILMAZ
 *   "Karşılaştır" tek başına belirsizdir: seçilen dosya eski revizyon mu, yeni
 *   revizyon mu? Varsayılan, AÇIK PROJENİN yeni durum olmasıdır (kullanıcı
 *   üstünde çalıştığı şeyi "şimdi" sayar). Ama bu bir varsayımdır, o yüzden
 *   hangi tarafın hangisi olduğu başlıkta METİN olarak yazılır ve yönü tersine
 *   çeviren bir düğme vardır. Sessiz bir yön varsayımı, ekleme ile silmenin yer
 *   değiştirdiği bir liste üretir; imalata inen bir belgede bunun bedeli yüksek.
 *
 * BOZUK DOSYA SESSİZCE "BOŞ PROJE" OLMAZ
 *   HMigrate.migrate() tanımadığı bir nesneye HSchema.createEmpty() döndürür.
 *   Doğrudan migrate'e verilseydi rastgele bir JSON dosyası "boş proje" olur ve
 *   ekranda "her şey silinmiş" diye devasa, tamamen yanlış bir fark listesi
 *   çıkardı. Bu yüzden dosya migrate'ten ÖNCE elenir (looksLikeProject) ve
 *   tanınmayan dosya hata mesajıyla reddedilir.
 *
 * BÜYÜK FARK ARAYÜZÜ KİLİTLEMEZ
 *   Boş proje ile dolu proje karşılaştırıldığında binlerce satır çıkar. Her
 *   bölüm MAX_ROWS satırda kesilir ve kaç satırın gizlendiği YAZILIR. Kırpıldığı
 *   söylenmeden kesmek, eksik listeyi tam liste diye göstermek olurdu.
 */
(function () {
  /* Bölüm başına çizilen en fazla satır. Kesme sınırı, sayfanın kilitlenmemesi
   * için vardır; sayının kendisi ölçüm değil, deneyle seçilmiş bir üst sınırdır. */
  const MAX_ROWS = 150;

  /* Görüntü sırası. Üretim etkisi EN ÜSTTE, çünkü sahadan gelen soru
   * "hangi konektör açılacak" sorusudur; ham fark listesi onun dayanağıdır. */
  const SECTIONS = [
    { id: 'production', tr: 'Üretim etkisi' },
    { id: 'changed', tr: 'Değişen' },
    { id: 'added', tr: 'Eklenen' },
    { id: 'removed', tr: 'Silinen' },
    { id: 'moved', tr: 'Taşınan' },
    { id: 'meta', tr: 'Antet' }
  ];

  /* Antet alan adlarının Türkçesi.
   * REDDEDİLEN ALTERNATİF: etiketleri HExportGate.META_REQUIRED / META_ADVISED
   * listelerinden okumak. O listeler "hangi alan PDF'i durdurur" sorusunun
   * cevabıdır, genel bir etiket kütüğü değildir; kapının ölçütü değişince
   * buradaki başlıklar sessizce ham anahtar adına düşerdi. HDiffProject'in
   * karşılaştırdığı dokuz alan burada tek tek yazılıdır. */
  const META_TR = {
    projectName: 'Proje adı',
    partNumber: 'Parça no',
    ehsimPartNumber: 'EHSİM parça no',
    drawingNumber: 'Doküman no',
    revision: 'Revizyon no',
    description: 'Tanım',
    classification: 'Gizlilik derecesi',
    configuration: 'Konfigürasyon (kontrol)',
    lengthTolerance: 'Uzunluk toleransı'
  };

  let overlay = null;          /* bir kez kurulup saklanan kip kabuğu */
  let leadEl = null, sumEl = null, filterEl = null, bodyEl = null, dirBtn = null;
  let getStateFn = null;

  let loadedState = null;      /* seçilen dosyadan gelen proje durumu */
  let loadedLabel = '';        /* kullanıcıya gösterilecek dosya adı */
  let reversed = false;        /* yön çevrildi mi */
  let report = null;           /* geçerli rapor (buildReport çıktısı) */
  let filter = 'all';

  /* ================= Küçük yardımcılar ================= */

  function h(tag, cls, text) {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }

  /* Boş değer tabloda görünmez olurdu; farkın yönü okunamaz hale gelir. */
  function shown(v) {
    return (v == null || v === '') ? '—' : String(v);
  }

  function currentState() {
    if (typeof getStateFn === 'function') return getStateFn();
    /* Kabuk init() çağırmamış olabilir; app.js durumu HApp üzerinden açıyor.
     * Böylece modül app.js'e tek satır eklenmeden de çalışır. */
    if (window.HApp && typeof HApp.getState === 'function') return HApp.getState();
    return null;
  }

  function notify(msg, kind) {
    if (window.HApp && typeof HApp.toast === 'function') { HApp.toast(msg, kind || null, 5000); return; }
    if (typeof window.alert === 'function') window.alert(msg);
  }

  function isElectronMode() {
    return !!(window.harnessAPI && typeof window.harnessAPI.openProject === 'function');
  }

  /* ================= Saf katman: dosya metni -> proje durumu ================= */

  /* migrate() KABUL ÖLÇÜTÜNÜN AYNISI. Burada tekrarlanmasının sebebi:
   * migrate tanımadığı nesneyi sessizce boş projeye çevirir, biz ise
   * reddetmek istiyoruz. Ölçüt aynı kalmalı ki migrate'in kabul edeceği
   * eski (v1) bir dosya burada haksız yere elenmesin. */
  function looksLikeProject(raw) {
    const hasList = Array.isArray(raw.connectors) || Array.isArray(raw.wires) ||
      Array.isArray(raw.looseEnds) || Array.isArray(raw.nodes) ||
      Array.isArray(raw.terminals) || Array.isArray(raw.components);
    if (Number(raw.schemaVersion || 0) >= 2) {
      return hasList || !!(raw.meta && typeof raw.meta === 'object');
    }
    return hasList;
  }

  /* DOM'suz, saf: metin -> { ok, state, schemaFrom, migrated } veya { ok:false, error }.
   * Hiçbir durumda istisna fırlatmaz — bozuk dosya kipi çökertmemeli. */
  function parseProject(text) {
    if (typeof text !== 'string' || !text.trim()) {
      return { ok: false, error: 'Dosya boş.' };
    }
    let raw;
    try {
      raw = JSON.parse(text);
    } catch (e) {
      return { ok: false, error: 'Dosya geçerli bir JSON değil: ' + e.message };
    }
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
      return { ok: false, error: 'Dosya bir proje nesnesi içermiyor.' };
    }
    if (!looksLikeProject(raw)) {
      return {
        ok: false,
        error: 'Bu dosya bir Harness Designer projesi gibi görünmüyor ' +
          '(konektör / kablo listesi ve antet bulunamadı).'
      };
    }
    const from = Number(raw.schemaVersion || 1);
    let state;
    try {
      state = (window.HMigrate && typeof HMigrate.migrate === 'function') ? HMigrate.migrate(raw) : raw;
    } catch (e) {
      return { ok: false, error: 'Proje geçerli şemaya taşınamadı: ' + e.message };
    }
    if (!state || typeof state !== 'object') {
      return { ok: false, error: 'Şema taşıması boş sonuç üretti; dosya okunamadı.' };
    }
    const target = (window.HSchema && HSchema.SCHEMA_VERSION) || from;
    return { ok: true, state: state, schemaFrom: from, migrated: from < target };
  }

  /* ================= Saf katman: fark -> gösterilecek satırlar ================= */

  /* Türlerin kanonik sırası ve Türkçe adı HDiffProject.KINDS'ten gelir; burada
   * ikinci bir liste tutulmaz (yeni bir tür eklenince bu ekran kendiliğinden
   * öğrenir). */
  function kindOrder() {
    const kinds = (window.HDiffProject && HDiffProject.KINDS) || [];
    const idx = {};
    kinds.forEach((k, i) => { idx[k.kind] = i; });
    return idx;
  }

  /* Öğeleri türüne göre gruplar; gruplar KINDS sırasına göre dizilir. */
  function groupByKind(items, mapRow) {
    const idx = kindOrder();
    const map = {};
    const order = [];
    items.forEach((it) => {
      const k = it.kind || 'other';
      if (!map[k]) { map[k] = { kind: k, kindTr: it.kindTr || k, rows: [] }; order.push(k); }
      map[k].rows.push(mapRow(it));
    });
    order.sort((a, b) => {
      const ia = idx[a] == null ? 99 : idx[a];
      const ib = idx[b] == null ? 99 : idx[b];
      return ia - ib;
    });
    return order.map((k) => map[k]);
  }

  function fieldRows(fields) {
    return (Array.isArray(fields) ? fields : []).map((f) => ({
      label: f.label || f.field,
      from: f.from,
      to: f.to,
      phys: !!f.phys
    }));
  }

  /* Kavite (pin) farkları, ait olduğu öğenin satırının altında durur: kavite
   * numarası tek başına anlamsızdır, hangi konektörün kavitesi olduğu görünmeli. */
  function pinRows(pins) {
    if (!pins) return [];
    const out = [];
    (pins.added || []).forEach((p) => out.push({ num: p.num, state: 'added', changes: [] }));
    (pins.removed || []).forEach((p) => out.push({ num: p.num, state: 'removed', changes: [] }));
    (pins.changed || []).forEach((p) => out.push({
      num: p.num, state: 'changed', rebuilt: !!p.rebuilt, changes: fieldRows(p.fields)
    }));
    return out;
  }

  /* DOM'suz, saf: iki durumdan çizilecek raporu üretir.
   * Çekirdek modül yoksa ya da çökerse hata döner, istisna fırlatmaz. */
  function buildReport(oldState, newState) {
    if (!window.HDiffProject || typeof HDiffProject.diff !== 'function') {
      return { ok: false, error: 'Karşılaştırma modülü (core/diffproject.js) yüklenmemiş.' };
    }
    let d;
    try {
      d = HDiffProject.diff(oldState, newState);
    } catch (e) {
      return { ok: false, error: 'Karşılaştırma yapılamadı: ' + e.message };
    }
    if (!d || !d.counts) {
      return { ok: false, error: 'Karşılaştırma beklenen sonucu üretmedi.' };
    }

    const sections = {
      changed: groupByKind(d.changed, (it) => ({
        name: it.name,
        oldName: it.oldName,
        rebuilt: !!it.rebuilt,
        changes: fieldRows(it.fields),
        pins: pinRows(it.pins)
      })),
      added: groupByKind(d.added, (it) => ({ name: it.name })),
      removed: groupByKind(d.removed, (it) => ({ name: it.name })),
      moved: groupByKind(d.moved, (it) => ({ name: it.name, changes: fieldRows(it.fields) })),
      meta: (d.meta || []).map((m) => ({
        label: META_TR[m.field] || m.field, from: m.from, to: m.to, phys: false
      })),
      production: d.production || { connectors: [], openConnectors: [], wires: [], recrimp: [], lines: [] }
    };

    const counts = {
      changed: d.counts.changed,
      added: d.counts.added,
      removed: d.counts.removed,
      moved: d.counts.moved,
      rebuilt: d.counts.rebuilt,
      meta: sections.meta.length,
      production: sections.production.openConnectors.length + sections.production.recrimp.length
    };

    /* HDiffProject.identical YALNIZ tasarım içeriğini ölçer: antet alanı ya da
     * kanvas konumu değişmişse identical yine true olur. Kullanıcıya "hiç fark
     * yok" demek için ikisinin de boş olması gerekir, yoksa gördüğü satırla
     * okuduğu cümle çelişir. */
    const designIdentical = !!d.identical;
    const nothingAtAll = designIdentical && !counts.meta && !counts.moved;

    return {
      ok: true,
      diff: d,
      sections: sections,
      counts: counts,
      designIdentical: designIdentical,
      nothingAtAll: nothingAtAll,
      warnings: d.warnings || []
    };
  }

  /* Süzgeç dışarıdan da sınanabilsin diye saf erişimci. */
  function sectionOf(rep, id) {
    if (!rep || !rep.ok || !rep.sections) return null;
    return rep.sections[id] == null ? null : rep.sections[id];
  }

  /* ================= Kip kabuğu (bir kez kurulur) ================= */

  function ensureShell() {
    if (overlay) return overlay;

    overlay = h('div', 'modal-overlay');
    overlay.style.display = 'none';

    const box = h('div', 'modal-box modal-box-wide diff-box');
    overlay.appendChild(box);

    box.appendChild(h('h2', null, 'Revizyon Karşılaştırma'));

    leadEl = h('div', 'diff-lead');
    box.appendChild(leadEl);

    sumEl = h('div', 'diff-sum');
    box.appendChild(sumEl);

    filterEl = h('div', 'panel-actions diff-filter');
    box.appendChild(filterEl);

    bodyEl = h('div', 'diff-scroll');
    box.appendChild(bodyEl);

    /* Düğme sırası ve rengi app.js showExportGate() ile aynı sözleşmeye uyar:
     * onay yeşilini YALNIZCA ilerleten düğme taşır. Burada ilerleten eylem
     * dosya seçmektir; "Kapat" ve "Yönü Çevir" ikincildir. */
    const actions = h('div', 'modal-actions');

    dirBtn = h('button', 'btn-secondary', 'Yönü Çevir');
    dirBtn.addEventListener('click', () => {
      reversed = !reversed;
      recompute();
    });
    actions.appendChild(dirBtn);

    const closeBtn = h('button', 'btn-secondary', 'Kapat');
    closeBtn.addEventListener('click', close);
    actions.appendChild(closeBtn);

    const pick = h('button', null, 'Dosya Seç…');
    pick.addEventListener('click', pickFile);
    actions.appendChild(pick);

    box.appendChild(actions);

    overlay.addEventListener('mousedown', (e) => { if (e.target === overlay) close(); });
    document.body.appendChild(overlay);
    return overlay;
  }

  function open() {
    /* Çekirdek modül yoksa kip HİÇ AÇILMAZ. Boş bir pencere açmak, kullanıcıya
     * "özellik var ama bozuk" demektir; sebebini söyleyip hiç açmamak dürüst. */
    if (!window.HDiffProject || typeof HDiffProject.diff !== 'function') {
      notify('Revizyon karşılaştırma modülü (core/diffproject.js) yüklenmedi; ' +
        'karşılaştırma açılamıyor.', 'error');
      return false;
    }
    if (!currentState()) {
      notify('Açık bir proje yok; karşılaştırılacak bir taraf bulunamadı.', 'error');
      return false;
    }
    ensureShell();
    overlay.style.display = 'flex';
    /* Daha önce bir dosya seçildiyse rapor tazelenir: kullanıcı bu arada
     * projeyi düzenlemiş olabilir, bayat bir fark listesi göstermek yanıltır. */
    if (loadedState) recompute(); else renderIntro();
    return true;
  }

  function close() {
    if (overlay) overlay.style.display = 'none';
  }

  function isOpen() {
    return !!(overlay && overlay.style.display !== 'none');
  }

  /* ================= Dosya seçme ================= */

  /* app.js openProject() ile aynı iki yol (Electron / tarayıcı). app.js'teki
   * işlev ÇAĞRILMIYOR, çünkü o dosyanın işi projeyi AÇMAK: açık projeyi
   * değiştirir ve geri alma yığınına dokunur. Karşılaştırma hiçbir şeyi
   * değiştirmez, yalnızca okur. */
  function pickFile() {
    if (isElectronMode()) {
      Promise.resolve()
        .then(() => window.harnessAPI.openProject())
        .then((res) => {
          if (!res || res.canceled) return;
          const name = res.filePath ? String(res.filePath).split(/[\\/]/).pop() : 'seçilen dosya';
          applyProjectText(res.json, name);
        })
        .catch((e) => showError('Dosya okunamadı: ' + e.message));
      return;
    }

    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.json';
    input.addEventListener('change', () => {
      const file = input.files && input.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onerror = () => showError('Dosya okunamadı.');
      reader.onload = () => applyProjectText(reader.result, file.name);
      reader.readAsText(file);
    });
    input.click();
  }

  /* Her iki yolun da buluştuğu tek nokta. Testler bu kapıdan geçerek gerçek
   * kod yolunu sınayabilsin diye dışa açılır. */
  function applyProjectText(text, label) {
    const parsed = parseProject(text);
    if (!parsed.ok) { showError(parsed.error); return false; }
    loadedState = parsed.state;
    loadedLabel = label || 'seçilen dosya';
    if (parsed.migrated) {
      loadedLabel += ' (şema v' + parsed.schemaFrom + ' → v' + HSchema.SCHEMA_VERSION + ')';
    }
    return recompute();
  }

  /* ================= Çizim ================= */

  function recompute() {
    const mine = currentState();
    if (!mine) { showError('Açık proje okunamadı.'); return false; }
    if (!loadedState) { renderIntro(); return false; }

    /* Varsayılan yön: seçilen dosya ESKİ, açık proje YENİ. */
    const oldState = reversed ? mine : loadedState;
    const newState = reversed ? loadedState : mine;
    report = buildReport(oldState, newState);
    if (!report.ok) { showError(report.error); return false; }
    render();
    return true;
  }

  function clear(el) { if (el) el.innerHTML = ''; }

  function showError(msg) {
    ensureShell();
    overlay.style.display = 'flex';
    report = null;
    clear(sumEl); clear(filterEl); clear(bodyEl);
    leadEl.className = 'diff-lead sev-error';
    leadEl.textContent = 'Karşılaştırma yapılamadı.';
    const box = h('div', 'warn-banner', msg);
    bodyEl.appendChild(box);
    bodyEl.appendChild(h('div', 'drc-hint',
      'Yalnızca bu uygulamanın kaydettiği .hwproj.json dosyaları karşılaştırılabilir. ' +
      'Eski şema sürümleri kabul edilir, otomatik olarak taşınır.'));
  }

  function renderIntro() {
    report = null;
    clear(sumEl); clear(filterEl); clear(bodyEl);
    leadEl.className = 'diff-lead';
    leadEl.textContent = 'Açık projeyi kayıtlı başka bir proje dosyasıyla karşılaştırın.';
    const note = h('div', 'diff-intro');
    note.appendChild(h('div', null,
      'Karşılaştırma açık projeyi DEĞİŞTİRMEZ; seçilen dosya yalnızca okunur.'));
    note.appendChild(h('div', 'drc-hint',
      'Sonuç üç soruya cevap verir: hangi konektör açılacak, hangi damar ' +
      'değişecek, hangi kontak yeniden kıvrılacak. Başlamak için "Dosya Seç…" düğmesine basın.'));
    bodyEl.appendChild(note);
  }

  function render() {
    const rep = report;
    if (!rep || !rep.ok) return;

    /* --- Başlık: hangi taraf hangisi --- */
    const mineName = projectLabel(currentState());
    leadEl.className = 'diff-lead';
    clear(leadEl);
    const left = reversed ? mineName : loadedLabel;
    const right = reversed ? loadedLabel : mineName;
    leadEl.appendChild(h('span', 'diff-side diff-old-side', 'ESKİ: ' + left));
    leadEl.appendChild(h('span', 'diff-arrow', '→'));
    leadEl.appendChild(h('span', 'diff-side diff-new-side', 'YENİ: ' + right));

    /* --- Sayı özeti --- */
    clear(sumEl);
    const cards = [
      ['Eklenen', rep.counts.added, 'sev-info'],
      ['Silinen', rep.counts.removed, 'sev-error'],
      ['Değişen', rep.counts.changed, 'sev-warning'],
      ['Taşınan', rep.counts.moved, 'sev-info'],
      ['Yeniden oluşturulan', rep.counts.rebuilt, 'sev-info'],
      ['Antet', rep.counts.meta, 'sev-info']
    ];
    const sum = h('div', 'drc-summary');
    cards.forEach(([tr, n, cls]) => {
      const card = h('div', 'drc-sum-card ' + (n ? cls : 'sev-info'));
      card.appendChild(h('div', 'drc-sum-n', String(n)));
      card.appendChild(h('div', 'drc-sum-t', tr));
      sum.appendChild(card);
    });
    sumEl.appendChild(sum);

    /* --- Kategori süzgeci (ui/drc.js panelindeki desenle aynı) --- */
    clear(filterEl);
    const total = rep.counts.added + rep.counts.removed + rep.counts.changed +
      rep.counts.moved + rep.counts.meta;
    filterEl.appendChild(mkFilter('Tümü', 'all', total));
    SECTIONS.forEach((s) => filterEl.appendChild(mkFilter(s.tr, s.id, rep.counts[s.id])));

    /* --- Gövde --- */
    clear(bodyEl);

    (rep.warnings || []).forEach((w) => bodyEl.appendChild(h('div', 'warn-banner', w)));

    if (rep.nothingAtAll) {
      const okBox = h('div', 'drc-clean');
      okBox.appendChild(h('div', 'drc-clean-icon', '✓'));
      okBox.appendChild(h('div', null, 'İki proje arasında hiçbir fark yok.'));
      bodyEl.appendChild(okBox);
      return;
    }
    if (rep.designIdentical) {
      bodyEl.appendChild(h('div', 'diff-note',
        'Tasarımda fark yok: konektör, damar, kontak ve bağlantılar birebir aynı. ' +
        'Aşağıdaki farklar yalnızca antet ve kanvas yerleşimindedir — tezgâhta iş değiştirmez.'));
    }

    /* Çizilen bölüm SAYILIR; "bodyEl boş mu" diye bakmak yanlış olurdu, çünkü
     * uyarı bandı ve açıklama notu da aynı kabın içinde duruyor. */
    let drawn = 0;
    SECTIONS.forEach((s) => {
      if (filter !== 'all' && filter !== s.id) return;
      const node = renderSection(s, rep);
      if (node) { bodyEl.appendChild(node); drawn++; }
    });

    /* Süzgeç bir kategoriyi seçtiyse ve o kategori boşsa, boş ekran bırakmak
     * "arayüz bozuldu" gibi okunur; açıkça söylenir. */
    if (!drawn) {
      bodyEl.appendChild(h('div', 'empty-note', 'Bu kategoride fark yok.'));
    }

    bodyEl.appendChild(h('div', 'panel-hint',
      'Kanvas konumu değişiklikleri ayrı "Taşınan" kategorisindedir ve üretimi etkilemez. ' +
      'Revizyon geçmişi çizelgesi (Doküman Değişiklik Çizelgesi) karşılaştırmaya GİRMEZ: ' +
      'o bir belge kütüğüdür, tasarımın kendisi değil.'));
  }

  function projectLabel(state) {
    const m = (state && state.meta) || {};
    const name = m.drawingNumber || m.projectName || 'açık proje';
    return 'Açık proje — ' + name + (m.revision ? ' (Rev ' + m.revision + ')' : '');
  }

  function mkFilter(label, id, n) {
    const b = h('button', 'tbtn' + (filter === id ? ' on' : ''),
      label + (n != null ? ' (' + n + ')' : ''));
    b.addEventListener('click', () => { filter = id; render(); });
    return b;
  }

  /* ================= Bölümler ================= */

  function renderSection(def, rep) {
    if (def.id === 'production') return renderProduction(rep);
    if (def.id === 'meta') return renderMeta(rep);
    if (def.id === 'changed') return renderChanged(rep);
    if (def.id === 'moved') return renderMoved(rep);
    return renderPlain(def, rep);
  }

  function sectionTitle(text, n) {
    return h('div', 'modal-section-title', text + (n != null ? ' (' + n + ')' : ''));
  }

  /* Kırpma uyarısı — kaç satırın gizlendiği yazılır. */
  function trimNote(parent, total, drawnCount) {
    if (total > drawnCount) {
      parent.appendChild(h('div', 'diff-more',
        '…+' + (total - drawnCount) + ' satır daha gösterilmedi (sayfa kilitlenmesin diye ' +
        MAX_ROWS + ' satırda kesildi).'));
    }
  }

  /* Alan | Eski | Yeni tablosu. Üç sütun ŞART: "değişti" demek yetmez. */
  function changeTable(changes) {
    const table = h('table', 'mini-table diff-table');
    const tb = h('tbody');
    const head = h('tr');
    head.appendChild(h('th', null, 'Alan'));
    head.appendChild(h('th', null, 'Eski'));
    head.appendChild(h('th', null, 'Yeni'));
    tb.appendChild(head);
    changes.forEach((c) => {
      const tr = h('tr');
      const label = h('td', 'diff-field');
      label.appendChild(h('span', null, c.label));
      /* Fiziksel alan = tezgâhta iş değişir. Belge alanından ayırt edilmezse
       * kullanıcı her satırı aynı ağırlıkta okur. */
      if (c.phys) label.appendChild(h('span', 'diff-phys', 'tezgâh'));
      tr.appendChild(label);
      tr.appendChild(h('td', 'diff-old', shown(c.from)));
      tr.appendChild(h('td', 'diff-new', shown(c.to)));
      tb.appendChild(tr);
    });
    table.appendChild(tb);
    return table;
  }

  const PIN_STATE_TR = { added: 'kavite eklendi', removed: 'kavite silindi', changed: 'kavite değişti' };
  const PIN_STATE_CLS = { added: 'sev-info', removed: 'sev-error', changed: 'sev-warning' };

  function renderChanged(rep) {
    const groups = rep.sections.changed;
    if (!groups.length) return null;
    const wrap = h('div');
    wrap.appendChild(sectionTitle('Değişen', rep.counts.changed));

    groups.forEach((g) => {
      const box = h('div', 'drc-group sev-warning');
      const head = h('div', 'drc-group-head');
      head.appendChild(h('span', 'drc-sev-tag sev-warning', 'Değişti'));
      head.appendChild(h('span', 'drc-rule-name', g.kindTr));
      head.appendChild(h('span', 'drc-count', g.rows.length + ' öğe'));
      box.appendChild(head);

      const rows = g.rows.slice(0, MAX_ROWS);
      rows.forEach((r) => {
        const item = h('div', 'drc-item');
        const msg = h('div', 'drc-msg');
        msg.appendChild(h('span', 'drc-ref', r.name));
        /* Ad da değiştiyse (Ref Des yeniden yazıldıysa) eski adı görünmeli,
         * yoksa kullanıcı satırı kendi listesinde bulamaz. */
        if (r.oldName && r.oldName !== r.name) {
          msg.appendChild(document.createTextNode('eski adı: ' + r.oldName));
        }
        item.appendChild(msg);
        if (r.rebuilt) {
          item.appendChild(h('div', 'drc-hint',
            'Kimliği değişmiş; Ref Des / bağlantı imzasıyla eşleştirildi — büyük ' +
            'olasılıkla yeniden oluşturulmuş öğe. Eşleştirme kesin değildir.'));
        }
        if (r.changes.length) item.appendChild(changeTable(r.changes));

        (r.pins || []).slice(0, MAX_ROWS).forEach((p) => {
          const pin = h('div', 'diff-pin');
          const tag = h('span', 'drc-sev-tag ' + PIN_STATE_CLS[p.state], PIN_STATE_TR[p.state]);
          pin.appendChild(tag);
          pin.appendChild(h('span', 'drc-ref', 'Kavite ' + shown(p.num)));
          if (p.changes && p.changes.length) pin.appendChild(changeTable(p.changes));
          item.appendChild(pin);
        });
        box.appendChild(item);
      });
      trimNote(box, g.rows.length, rows.length);
      wrap.appendChild(box);
    });
    return wrap;
  }

  function renderPlain(def, rep) {
    const groups = rep.sections[def.id];
    if (!groups || !groups.length) return null;
    const isAdd = def.id === 'added';
    const sev = isAdd ? 'sev-info' : 'sev-error';

    const wrap = h('div');
    wrap.appendChild(sectionTitle(def.tr, rep.counts[def.id]));
    groups.forEach((g) => {
      const box = h('div', 'drc-group ' + sev);
      const head = h('div', 'drc-group-head');
      head.appendChild(h('span', 'drc-sev-tag ' + sev, def.tr));
      head.appendChild(h('span', 'drc-rule-name', g.kindTr));
      head.appendChild(h('span', 'drc-count', g.rows.length + ' öğe'));
      box.appendChild(head);

      const rows = g.rows.slice(0, MAX_ROWS);
      rows.forEach((r) => {
        const item = h('div', 'drc-item');
        const msg = h('div', 'drc-msg');
        msg.appendChild(h('span', 'drc-ref', r.name));
        msg.appendChild(document.createTextNode(isAdd
          ? 'yeni revizyonda var, eskisinde yoktu'
          : 'eski revizyonda vardı, yenisinde yok'));
        item.appendChild(msg);
        box.appendChild(item);
      });
      trimNote(box, g.rows.length, rows.length);
      wrap.appendChild(box);
    });
    return wrap;
  }

  function renderMoved(rep) {
    const groups = rep.sections.moved;
    if (!groups.length) return null;
    const wrap = h('div');
    wrap.appendChild(sectionTitle('Taşınan (yalnız kanvas konumu)', rep.counts.moved));
    wrap.appendChild(h('div', 'drc-hint',
      'Bu öğelerin yalnızca çizimdeki yeri değişti; üretimde hiçbir karşılığı yoktur.'));
    groups.forEach((g) => {
      const box = h('div', 'drc-group sev-info');
      const head = h('div', 'drc-group-head');
      head.appendChild(h('span', 'drc-sev-tag sev-info', 'Taşındı'));
      head.appendChild(h('span', 'drc-rule-name', g.kindTr));
      head.appendChild(h('span', 'drc-count', g.rows.length + ' öğe'));
      box.appendChild(head);
      const rows = g.rows.slice(0, MAX_ROWS);
      rows.forEach((r) => {
        const item = h('div', 'drc-item');
        const msg = h('div', 'drc-msg');
        msg.appendChild(h('span', 'drc-ref', r.name));
        msg.appendChild(document.createTextNode(
          (r.changes || []).map((c) => c.label + ': ' + shown(c.from) + ' → ' + shown(c.to)).join(', ')));
        item.appendChild(msg);
        box.appendChild(item);
      });
      trimNote(box, g.rows.length, rows.length);
      wrap.appendChild(box);
    });
    return wrap;
  }

  function renderMeta(rep) {
    const rows = rep.sections.meta;
    if (!rows.length) return null;
    const wrap = h('div');
    wrap.appendChild(sectionTitle('Antet / başlık bloğu', rows.length));
    const box = h('div', 'drc-group sev-info');
    const item = h('div', 'drc-item');
    item.appendChild(changeTable(rows));
    box.appendChild(item);
    wrap.appendChild(box);
    return wrap;
  }

  /* Üretim etkisi: "hangi konektör açılacak, hangi damar değişecek, hangi
   * kontak yeniden kıvrılacak". Bu bölüm ham fark listesinin ÖZETİ değil,
   * farklı bir sorunun cevabıdır; o yüzden en üstte ve kendi başlığıyla durur. */
  function renderProduction(rep) {
    const p = rep.sections.production;
    const wrap = h('div');
    wrap.appendChild(sectionTitle('Üretim etkisi'));

    const lines = h('div', 'drc-group ' + (p.openConnectors.length ? 'sev-warning' : 'sev-info'));
    (p.lines || []).forEach((l) => {
      const row = h('div', 'drc-item');
      row.appendChild(h('div', 'drc-msg', l));
      lines.appendChild(row);
    });
    if (!(p.lines || []).length) {
      lines.appendChild(h('div', 'empty-note', 'Üretim özeti üretilmedi.'));
    }
    wrap.appendChild(lines);

    if (p.openConnectors.length) {
      wrap.appendChild(sectionTitle('Açılacak konektör / uç', p.openConnectors.length));
      const box = h('div', 'drc-group sev-warning');
      p.openConnectors.slice(0, MAX_ROWS).forEach((c) => {
        const item = h('div', 'drc-item');
        const msg = h('div', 'drc-msg');
        msg.appendChild(h('span', 'drc-ref', c.refDes));
        msg.appendChild(document.createTextNode(
          c.cavities.length ? 'kaviteler: ' + c.cavities.join(', ') : 'gövde / aksesuar işi'));
        item.appendChild(msg);
        (c.reasons || []).forEach((r) => item.appendChild(h('div', 'drc-hint', r)));
        box.appendChild(item);
      });
      trimNote(box, p.openConnectors.length, Math.min(p.openConnectors.length, MAX_ROWS));
      wrap.appendChild(box);
    }

    if (p.recrimp.length) {
      wrap.appendChild(sectionTitle('Yeniden kıvrılacak kontak', p.recrimp.length));
      const table = h('table', 'data-table diff-table');
      const tb = h('tbody');
      const head = h('tr');
      ['Ref Des', 'Kavite', 'Damar', 'Gerekçe'].forEach((x) => head.appendChild(h('th', null, x)));
      tb.appendChild(head);
      p.recrimp.slice(0, MAX_ROWS).forEach((r) => {
        const tr = h('tr');
        tr.appendChild(h('td', null, shown(r.refDes)));
        tr.appendChild(h('td', null, shown(r.cavity)));
        tr.appendChild(h('td', null, shown(r.wire)));
        tr.appendChild(h('td', null, shown(r.reason)));
        tb.appendChild(tr);
      });
      table.appendChild(tb);
      wrap.appendChild(table);
      trimNote(wrap, p.recrimp.length, Math.min(p.recrimp.length, MAX_ROWS));
    }

    /* Yalnız belge güncellemesi gerektiren uçlar: tezgâhta iş yok ama çizim
     * değişti. Ayrı listelenmezse "hiç iş yok" sanılıp belge güncellenmez. */
    const docOnly = (p.connectors || []).filter((c) => !c.open && c.documentation.length);
    if (docOnly.length) {
      wrap.appendChild(sectionTitle('Yalnız belge güncellemesi (tezgâhta iş yok)', docOnly.length));
      const box = h('div', 'drc-group sev-info');
      docOnly.slice(0, MAX_ROWS).forEach((c) => {
        const item = h('div', 'drc-item');
        const msg = h('div', 'drc-msg');
        msg.appendChild(h('span', 'drc-ref', c.refDes));
        msg.appendChild(document.createTextNode(c.documentation.join(' · ')));
        item.appendChild(msg);
        box.appendChild(item);
      });
      trimNote(box, docOnly.length, Math.min(docOnly.length, MAX_ROWS));
      wrap.appendChild(box);
    }
    return wrap;
  }

  /* ================= Kurulum ================= */

  function init(opts) {
    const o = opts || {};
    if (typeof o.getState === 'function') getStateFn = o.getState;
  }

  window.HDiffUi = {
    init, open, close, isOpen,
    /* Saf katman — DOM'suz sınanabilir. */
    parseProject, buildReport, sectionOf, looksLikeProject,
    /* Her iki dosya seçme yolunun buluştuğu kapı; testler gerçek yolu buradan
     * sürer (dosya seçici sahnesi olmadan). */
    applyProjectText,
    SECTIONS, META_TR, MAX_ROWS
  };
})();
