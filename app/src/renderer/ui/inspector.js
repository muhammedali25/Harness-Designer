/* Harness Designer - Özellik denetçisi (sağ panel)
 *
 * Seçili varlığın tüm mühendislik alanlarını düzenler. Bölümler katlanabilir;
 * açık/kapalı durumu oturum boyunca korunur.
 *
 * Çoklu seçim: kanvas (ui/diagram.js) birden fazla öğe seçilmesine izin verir.
 * Birden çok KABLO seçiliyse denetçi toplu düzenleme ve damar grubu (bükümlü
 * çift / üçlü / demet) oluşturma panelini gösterir.
 */
(function () {
  let box, getState, onChange, onEdit;
  const openSections = {};   // bölüm başlığı -> açık mı
  let pendingTwist = '';     // toplu panelde girilen büküm adımı (yeniden çizimde korunur)

  /* Pin adı yapıştırma kutusunun durumu. MODÜL DÜZEYİNDE tutuluyor çünkü
     app.js onChange -> renderActiveTab -> HInspector.render() zinciri paneli
     baştan çizer; yerel bir değişken olsaydı kullanıcının 61 satırlık
     yapıştırması ilk düzenlemede buharlaşırdı. Projeye YAZILMAZ: geçici bir
     giriş kutusudur, geri alma ile dönmesi gerekmez. */
  let pasteOpenFor = null;   // konektör id'si (kutu hangi konektörde açık)
  let pasteText = '';
  let pasteField = 'signal'; // 'signal' | 'num'

  /* Toplu düzenlemede "değeri BOŞALT" isteğinin ortak metni.
     İŞLEV, sabit DEĞİL: sözlük dosyanın sonunda tanımlı ve modül yüklenirken
     henüz kurulmamış olur; ayrıca dil değişince metnin tazelenmesi gerekir. */
  function mixedTr() { return T('ui.insp.bulk.mixed'); }

  /* Pin sayısı değiştiği için KOPAN kütüphane bağlarının notu: { connId: metin }.
     Yalnızca ekranda yaşar, projeye yazılmaz — gerekçesi afterPinCount'ta. */
  const detachNotes = {};

  /* Her parçanın kendi EHSİM stok numarası vardır; üreticinin parça
     numarasından bağımsızdır ve malzeme listesine ayrı sütun olarak taşınır. */
  function ehsimHint() { return T('ui.insp.ehsim.hint'); }

  /* ================= ORTAK KÜTÜPHANE KİLİTLERİ =================
   *
   * Sunucu kipinde kütüphane HERKESE ORTAKTIR. Bir kaydın üretici bilgisi
   * o kaydı kullanan bütün projeleri ilgilendirir; tek kullanıcının
   * denetçisinden değiştirilemez.
   *
   * Sunucu kapalıyken (Electron, dosyadan açılış) hiçbir kilit yoktur —
   * orada kütüphane zaten kullanıcının kendisine aittir.
   */

  /* Bu konektörün üretici alanları kilitli mi? -> gerekçe metni | null
   *
   * YÖNETİCİ DE MUAF DEĞİLDİR. Bu kasıtlı ve EHSİM stok numarasından farklı:
   *
   *   stok no   kuruma özgü, TEK BİR kaydın alanı, yönetici düzeltebilmeli
   *   parça no  katalogdan gelir; bu ekrandan değiştirilmesi, o kaydı
   *             kullanan BÜTÜN projelerin malzeme listesini değiştirmek olur
   *
   * Yöneticinin kütüphane kaydını düzeltmesi gereken bir durum varsa yeri
   * Kütüphane Yöneticisi ekranıdır — orada hangi kaydı değiştirdiğini görür
   * ve işlem denetim izine yazılır. Konektör denetçisi bir PROJE ekranıdır;
   * oradan ortak veriye yazmak, yaptığı işin kapsamını gizler. */
  function libLocked(conn) {
    if (!window.HLibrary || !HLibrary.sunucuAcik || !HLibrary.sunucuAcik()) return null;
    if (!conn || !conn.libraryId) return null;                 // bağsız kayıt: serbest
    return T('ui.insp.lib.locked');
  }

  /* EHSİM stok numarası alanı.
   *
   * Kütüphaneye BAĞLI konektörde bu alan kütüphaneye de yazar — kullanıcının
   * istediği davranış. Yazılabilirlik kuralı sunucudan gelir (boşsa herkes,
   * girenin kısa düzeltme süresi, sonrası yönetici) ve alan kilitliyse
   * SEBEBİ yazılır: "yapamazsınız" demek yetmez, neden yapamadığını
   * bilmeyen insan kuralı dolanmanın yolunu arar.
   *
   * Proje KENDİ KOPYASINI saklamaya devam eder. Yayımlanmış bir çizimin
   * malzeme listesi, kütüphanede sonradan yapılan bir değişiklikle geriye
   * dönük değişmemelidir. İkisi farklılaşırsa aşağıda uyarı çıkar. */
  function stockNoField(conn) {
    const sunucu = window.HLibrary && HLibrary.sunucuAcik && HLibrary.sunucuAcik();
    if (!sunucu || !conn.libraryId) {
      return field(T('ui.insp.f.stockNo'),
        textInput(conn.ehsimStockNo, (v) => { conn.ehsimStockNo = v; onEdit('ehsim-stok'); }),
        ehsimHint());
    }

    const durum = HLibrary.stockNoWritable(conn.libraryId);
    const ortak = HLibrary.getStockNo(conn.libraryId) || '';

    if (!durum.izin) {
      const f = field(T('ui.insp.f.stockNo'), lockedInput(ortak || T('ui.insp.v.undefined'), durum.sebep), durum.sebep);
      return f;
    }

    const ipucu = durum.kalanDk
      ? T('ui.insp.stock.window', { n: durum.kalanDk })
      : T('ui.insp.stock.shared');

    const f = field(T('ui.insp.f.stockNo'), textCommit(ortak, (v) => {
      /* Yazma eşzamansız: kural sunucuda uygulanır ve reddedilebilir.
         İyimser davranıp ekranda yazılmış gibi göstermek, reddedilen bir
         değeri girilmiş sanmaya yol açardı. */
      HLibrary.setStockNoAsync(conn.libraryId, v).then((s) => {
        if (!s.ok) { toast(s.sebep, 'warn'); render(); return; }
        conn.ehsimStockNo = v;              // projedeki kopya da tazelenir
        onEdit('ehsim-stok');
        if (s.sebep) toast(s.sebep, 'info');
        render();
      });
    }), ipucu);

    /* Projedeki kopya ile kütüphanedeki değer AYRIŞMIŞSA söylenir. Sessiz
       kalmak, malzeme listesinin hangi numarayı taşıdığını belirsiz bırakır. */
    const projedeki = String(conn.ehsimStockNo || '').trim();
    if (projedeki && ortak && projedeki !== ortak) {
      f.appendChild(infoChip(T('ui.insp.stock.diverged', { proje: projedeki, kutuphane: ortak }), 'warn'));
    }
    return f;
  }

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

  /* Enter / odak kaybında işleyen metin alanı.
     Doğrulaması olan alanlar (Ref Des) bunu kullanır: yazarken müdahale
     edilmez, yalnızca onayda denetlenir. */
  function textCommit(value, onCommit, placeholder) {
    const i = document.createElement('input');
    i.type = 'text';
    i.value = value == null ? '' : String(value);
    if (placeholder) i.placeholder = placeholder;
    i.addEventListener('change', () => onCommit(i.value, i));
    i.addEventListener('keydown', (e) => { if (e.key === 'Enter') i.blur(); });
    return i;
  }

  /* Salt-okunur (türetilen) alan kutusu — değeri gösterir, düzenlemeye kapalıdır. */
  /* Kilitli alan.
   *
   * DEVRE DIŞI OLDUĞU GÖRÜLMELİ, tahmin edilmemeli. Yalnızca `disabled`
   * koymak yetmiyordu: tarayıcı varsayılanı soluk bir metin veriyor ve
   * kullanıcı alanın dolmadığını mı yoksa dokunulamaz olduğunu mu
   * anlamıyor. Kilit simgesi + ayrı zemin, farkı bakışta anlatır.
   *
   * `title` ŞART: simgeye ya da alana gelince NEDEN kilitli olduğu yazar.
   * Sebepsiz bir kilit, kullanıcıyı kuralı dolanmanın yolunu aramaya iter. */
  function lockedInput(value, title) {
    const sar = document.createElement('div');
    sar.className = 'locked-wrap';

    const i = document.createElement('input');
    i.type = 'text';
    i.value = value == null ? '' : String(value);
    i.readOnly = true;
    i.disabled = true;
    i.className = 'locked-field';
    if (title) i.title = title;
    sar.appendChild(i);

    const kilit = document.createElement('span');
    kilit.className = 'locked-icon';
    kilit.textContent = '🔒';
    kilit.setAttribute('aria-hidden', 'true');
    if (title) kilit.title = title;
    sar.appendChild(kilit);

    return sar;
  }

  /* ================= Referans tanımlayıcı (Ref Des) alanı =================
   *
   * DAVRANIŞ KARARI: çakışan ya da boş Ref Des KABUL EDİLMEZ; alan eski değere
   * döner ve gerekçe Türkçe bildirilir. Sessizce benzersize çevirmek (J1 -> J2)
   * seçilmedi — kullanıcı yazdığı referansı bilinçli olarak istiyor, altından
   * değiştirmek şema ile imalat evrakı arasında sessiz bir sapma yaratırdı.
   *
   * DOĞRULAMA ANI: her tuş vuruşunda DEĞİL, onayda (Enter / odak kaybı).
   * Sebebi: "J10" yazarken ara durum "J1"dir ve J1 kullanımda olabilir; her
   * vuruşta müdahale edilseydi kullanıcı hedeflediği değeri hiç yazamazdı.
   */
  function refDesField(state, entity, labelText) {
    const inp = textCommit(entity.refDes, (v) => {
      const res = HSchema.setRefDes(state, entity, v);
      if (!res.ok) {
        inp.value = res.value;
        inp.classList.add('mismatch');
        toast(res.reason, 'warn');
        return;
      }
      inp.classList.remove('mismatch');
      inp.value = res.value;
      onEdit('refdes');
      if (window.HDiagram && HDiagram.renderSvg) HDiagram.renderSvg();
    });
    return field(labelText || T('ui.insp.f.refDes'), inp, T('ui.insp.f.refDes.hint'));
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

  /* Bazı seçenekleri KİLİTLİ gösterebilen açılır liste.
     options: [{ id, tr, disabled, title }] — kilitli seçenek listede kalır ama
     seçilemez; gerekçesi title olarak taşınır (gizlemek yerine kilitlemek,
     kullanıcıya "neden olmuyor" sorusunun cevabını da verir). */
  function selectLimited(options, value, onInput) {
    const s = document.createElement('select');
    options.forEach((o) => {
      const opt = document.createElement('option');
      opt.value = o.id;
      opt.textContent = o.tr + (o.disabled ? T('ui.insp.opt.notAllowed') : '');
      if (o.disabled) opt.disabled = true;
      if (o.title) opt.title = o.title;
      if (opt.value === String(value)) opt.selected = true;
      s.appendChild(opt);
    });
    s.addEventListener('change', () => onInput(s.value));
    return s;
  }

  /* Türetilen rengin salt-okunur gösterimi (örnek kare + etiket). */
  function colorReadonly(color, reason) {
    const wrap = h('div', 'color-picker');
    const preview = h('span', 'color-swatch');
    const c = color || { base: '', stripe: '' };
    const hex = c.base ? HColors.hexOf(c.base) : 'transparent';
    const stx = HColors.stripeHexOf(c);
    preview.style.background = stx
      ? 'repeating-linear-gradient(60deg, ' + hex + ' 0 6px, ' + stx + ' 6px 10px)'
      : hex;
    preview.title = reason || '';
    wrap.appendChild(preview);
    /* HColors.trLabel data/colors.js'ten HAZIR METİNDİR (renk adı katalog
       verisidir); yalnız "değer yok" notu çevrilir. */
    wrap.appendChild(lockedInput(HColors.trLabel(c) || T('ui.insp.v.undefined'), reason));
    return wrap;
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
      preview.title = HColors.trLabel(color) || T('ui.insp.color.none');
    };

    const noneOpt = [{ id: '', tr: T('ui.insp.opt.unselected') }];
    const opts = noneOpt.concat(HColors.COLORS.map((c) => ({ id: c.code, tr: c.code + ' · ' + c.tr })));

    const base = selectInput(opts, color.base, (v) => { color.base = v; paint(); onPick(color); });
    const stripe = selectInput(opts, color.stripe, (v) => { color.stripe = v; paint(); onPick(color); });

    const grid = h('div', 'color-grid');
    grid.appendChild(field(T('ui.insp.f.colorBase'), base));
    grid.appendChild(field(T('ui.insp.f.colorStripe'), stripe));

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

  function miniButton(label, onClick, opts) {
    const b = h('button', 'mini-btn', label);
    b.type = 'button';
    if (opts && opts.title) b.title = opts.title;
    if (opts && opts.disabled) {
      b.disabled = true;
      b.style.opacity = '0.45';
      b.style.cursor = 'default';
    } else {
      b.addEventListener('click', onClick);
    }
    return b;
  }

  function toast(msg, kind) {
    if (window.HApp && HApp.toast) HApp.toast(msg, kind || null);
  }

  /* ================= Bu panele ÖZGÜ biçimlendirme =================
   *
   * NEDEN styles/app.css'e YAZILMADI (ui/bom.js ile aynı gerekçe ve aynı desen)
   *   Aşağıdaki üç kural yalnızca bu dosyanın ürettiği düğümlerde geçerlidir ve
   *   buradaki mantıkla birlikte okunur: "karışık değer" kutusunun soluk
   *   görünmesi, toplu düzenleme panelinin okunduğu yerde anlam taşır. Ayrı bir
   *   dosyada dursaydı biri değişince (ör. sınıf adı) ötekinin unutulması işten
   *   değildi. Ayrıca styles/ dizini başka bir ajanda düzenleniyor.
   *
   *   Renk UYDURULMAZ: temanın kendi değişkenleri kullanılır; böylece açık ve
   *   koyu temada aynı anlamı taşır ve tema değişince burası geride kalmaz. */
  let styleDone = false;
  function ensureStyle() {
    if (styleDone) return;
    styleDone = true;
    /* Sahte / kısıtlı DOM'da (testler) head olmayabilir; panel çökmemeli. */
    if (typeof document === 'undefined' || !document.head || !document.createElement) return;
    /* Dil değiştiğinde blok YENİDEN kurulur ("· karışık" metni içinde);
       eskisi kalırsa iki kural üst üste biner ve hangisinin kazandığı
       yükleme sırasına kalırdı. */
    const old = document.getElementById ? document.getElementById('inspector-bulk-style') : null;
    if (old && old.parentNode && old.parentNode.removeChild) old.parentNode.removeChild(old);
    const st = document.createElement('style');
    st.id = 'inspector-bulk-style';
    st.textContent =
      /* Karışık değerli alan: kutu BOŞTUR ve boş olduğu görülsün diye soluktur.
         Dolu görünen bir kutu "hepsinin değeri bu" diye okunur ve kaydederken
         dokunulmamış alanın herkesi ezmesine yol açar. */
      '.insp-mixed input, .insp-mixed select, .insp-mixed textarea' +
      ' { border-style: dashed; opacity: 0.85; }' +
      '.insp-mixed > label::after { content: "' + T('ui.insp.mixedSuffix') + '"; opacity: 0.7; font-weight: normal; }' +
      /* Yapıştırma kutusu: 61 satır girilecek, tek satırlık bir alan olmamalı. */
      '.pin-paste-box textarea { width: 100%; min-height: 120px; font-family: monospace; }';
    document.head.appendChild(st);
  }

  /* ================= Kütle (g) alanı =================
   *
   * NEDEN ORTAK YARDIMCI
   *   Aynı alan dört varlıkta (konektör, terminal, demet noktası, eleman)
   *   birebir aynı kuralla duruyor. Dört kez yazmak, kuralın dördünde de aynı
   *   kalacağının hiçbir güvencesini vermez — biri "boş = 0" yapsa kütle
   *   raporu sessizce yanlışlanırdı.
   *
   * BOŞ = BİLİNMİYOR (null), SIFIR DEĞİL
   *   core/mass.js veri UYDURMAYAN bir modüldür: kütlesi bilinmeyen kalemi
   *   toplama katmaz ve ayrıca "şu kadar kalem bilinmiyor" diye sayar. Boş
   *   alanı 0 diye yazmak "bu parça ağırlıksız" demektir; hem toplam sessizce
   *   küçülür hem de eksik veri uyarısı kaybolur. Yani uydurulmuş bir cevap,
   *   dürüst bir "bilmiyorum"un yerine geçer. Bu yüzden boş metin null olur.
   *
   * NEGATİF DEĞER KABUL EDİLMEZ
   *   Negatif kütle fiziksel olarak yoktur. Girilen değer yazılmaz, alan
   *   işaretlenir ve önceki değer korunur — sessizce 0'a yuvarlamak, kullanıcı
   *   yazdığını sanırken başka bir değerin kaydedilmesi olurdu.
   */
  function massHint() { return T('ui.insp.mass.hint'); }

  function massField(entity, labelText) {
    const inp = numInput(entity.massG == null ? '' : entity.massG, (v) => {
      if (v === '') {
        inp.classList.remove('mismatch');
        entity.massG = null;
        onEdit('kutle');
        return;
      }
      const n = Number(v);
      if (!isFinite(n) || n < 0) {
        inp.classList.add('mismatch');
        inp.title = T('ui.insp.mass.negative');
        return;
      }
      inp.classList.remove('mismatch');
      inp.title = '';
      entity.massG = n;
      onEdit('kutle');
    }, { min: 0, step: 0.1 });
    return field(labelText || T('ui.insp.f.massG'), inp, massHint());
  }

  /* ================= Kablo birim kütlesi (g/m) alanı =================
   *
   * NEDEN massField'İN AYNISI DEĞİL — İKİ FARKLI BÜYÜKLÜK
   *   massField GRAM yazar (parçanın tamamı); kablonun kütlesi boyuna bağlıdır,
   *   bu yüzden girilen sayı GRAM/METREDİR. Aynı yardımcıyı iki birim için
   *   kullanmak, ekranda "Kütle (g)" yazan bir alana g/m yazdırırdı: hata
   *   SESSİZ olurdu (450 mm'lik kabloda 2.2 kat sapma, hiçbir uyarı yok).
   *   Bu yüzden ayrı alan, ayrı ad, ayrı etiket. SÖZLEŞME AYNIDIR: boş = null
   *   (bilinmiyor, sıfır değil), negatif REDDEDİLİR ve önceki değer korunur.
   *
   * NEDEN KATALOG DEĞERİ BİLİNEN KABLODA DA GÖSTERİLİR
   *   Kullanıcı kabloyu tartmış olabilir; ölçüm, nominal geometriden yapılan
   *   hesabın önündedir (bkz. core/mass.js manualWireMassPerM). Alanı gizlemek
   *   "katalog seni dinlemiyor" demek olurdu. Ama ezme SESSİZ DEĞİLDİR: ipucu
   *   katalogun ne dediğini SAYIYLA yazar ve girilen değerin onu ezeceğini
   *   söyler. Kullanıcı neyin yerine ne koyduğunu görmeden karar vermemelidir.
   *
   * ÇOK DAMARLI KABLONUN DAMARI
   *   Alan giriş kabul etmez, GİZLENMEZ: gerekçesiyle birlikte kilitli durur.
   *   Gizlemek, kullanıcıyı "neden bu kabloda yok?" sorusuyla baş başa
   *   bırakırdı — panelin bütün derdi eksik veriyi kapatmanın yolunu
   *   göstermek. Kararın gerekçesi core/mass.js'tedir ve ekrana ORADAN gelir;
   *   burada ikinci kez yazılsa ikisi zamanla ayrışırdı. */
  function wireMassPerMField(state, w) {
    /* Kütle modülü yüklenmemişse alan hiç çizilmez: hangi değerin geçerli
       olduğunu söyleyemeyeceğimiz bir kutu, boş kutudan kötüdür. */
    if (!window.HMass || !HMass.manualWireMassPerM || !HMass.wireCatalogMassPerM) return null;

    const pol = HMass.manualWireMassPerM(state, w);
    if (!pol.allowed) {
      const wrap = h('div', 'fld');
      wrap.appendChild(h('label', null, T('ui.insp.f.massPerM')));
      wrap.appendChild(lockedInput(T('ui.insp.massPerM.locked'), pol.reason));
      /* pol.reason core/mass.js'ten HAZIR METİNDİR; karar orada verilir ve
         burada ikinci kez yazılmaz (dosya başındaki gerekçe). */
      wrap.appendChild(h('div', 'fld-hint', pol.reason + T('ui.insp.massPerM.lockedHint')));
      /* Daha önce girilmiş (ya da elle düzenlenmiş dosyadan gelen) değer
         SİLİNMEZ — kullanıcının verisidir — ama hesaba katılmadığı söylenir.
         Sessizce yok saymak, sessizce damar sayısıyla çarpmak kadar kötüdür. */
      if (pol.present) {
        wrap.appendChild(infoChip(T('ui.insp.massPerM.present', { v: w.massGPerM }), 'warn'));
      }
      return wrap;
    }

    const cat = HMass.wireCatalogMassPerM(state, w);
    const inp = numInput(w.massGPerM == null ? '' : w.massGPerM, (v) => {
      if (v === '') {
        inp.classList.remove('mismatch');
        inp.title = '';
        w.massGPerM = null;
        onEdit('birim-kutle');
        return;
      }
      const n = Number(v);
      if (!isFinite(n) || n < 0) {
        inp.classList.add('mismatch');
        inp.title = T('ui.insp.massPerM.negative');
        return;
      }
      inp.classList.remove('mismatch');
      inp.title = '';
      w.massGPerM = n;
      onEdit('birim-kutle');
    }, { min: 0, step: 0.1 });

    /* İpucu katalogun O ANDAKİ cevabına göre değişir: kullanıcı neyin yerine
       ne koyduğunu bilmeden karar vermemelidir. */
    let hint;
    /* cat.source çekirdekten gelen kaynak adıdır (katalog/varsayım künyesi);
       çevrilmez, değişken olarak girer. */
    if (cat.known && !cat.assumed) {
      hint = T('ui.insp.massPerM.known', { g: cat.gPerM, src: cat.source });
    } else if (cat.known && cat.assumed) {
      hint = T('ui.insp.massPerM.assumed', { g: cat.gPerM, src: cat.source });
    } else {
      hint = T('ui.insp.massPerM.unknown', { src: cat.source });
    }
    hint += T('ui.insp.massPerM.unit');

    const node = field(T('ui.insp.f.massPerM'), inp, hint);
    if (w.massGPerM != null && cat.known) {
      node.appendChild(infoChip(T('ui.insp.massPerM.override',
        { g: cat.gPerM, v: w.massGPerM }), 'info'));
    }
    return node;
  }

  /* ================= Seçim köprüsü =================
   * Çoklu seçim API'si (getSelections/setSelections) kanvasta bulunmayabilir;
   * o durumda tek öğe API'sine düşülür. */

  function currentSelections() {
    if (!window.HDiagram) return [];
    if (HDiagram.getSelections) {
      const list = HDiagram.getSelections();
      return Array.isArray(list) ? list.filter(Boolean) : [];
    }
    const one = HDiagram.getSelection ? HDiagram.getSelection() : null;
    return one ? [one] : [];
  }

  function clearSelection() {
    if (!window.HDiagram) return;
    if (HDiagram.setSelections) HDiagram.setSelections([]);
    else if (HDiagram.setSelection) HDiagram.setSelection(null);
  }

  /* ================= Konektör — kütüphane bağı =================
   *
   * SORUN
   *   Kullanıcı kanvasa konektör ekleyip alanlarını (sembol, cinsiyet, yüz
   *   yerleşimi, pin sayısı, buşon/backshell, parça no) elle doldurabiliyor.
   *   O emeğin tamamı TEK PROJENİN içinde kalıyordu: bir sonraki projede aynı
   *   konektör için her şey baştan giriliyordu. Kütüphaneye ekleme yolu
   *   yalnızca kütüphane penceresindeki boş formdu — yani kullanıcı aynı
   *   bilgiyi ikinci kez, bu kez elle kopyalayarak girmek zorundaydı.
   *
   * ÇÖZÜM
   *   Konektör bir kütüphane kaydına BAĞLI DEĞİLSE "Bu Konektörü Kütüphaneye
   *   Ekle" düğmesi çıkar; konektörün mevcut alanlarından bir kayıt üretir ve
   *   konektörü ona bağlar. Bağlıysa düğme yerine hangi kayıttan geldiği
   *   yazar — düğmenin orada durması, kaydın ikinci kez kopyalanmasına
   *   davetiye olurdu.
   *
   * NEDEN applyToConnector ÇAĞRILMIYOR
   *   Kayıt zaten konektörden üretiliyor; geri uygulamak hiçbir şey
   *   kazandırmaz ama numaralandırma şemasını yeniden çalıştırıp elle
   *   düzenlenmiş pin etiketlerini ezerdi. Yalnızca libraryId yazılır.
   *
   * NEDEN fixedPinCount YAZILMIYOR
   *   fixedPinCount, kaydı seçen HER konektörün pin sayısını zorla değiştirir
   *   (data/library.js applyToConnector) ve core/connectorfit.js'te alanı
   *   KİLİTLER. Bu konektörün pin sayısı o parça numarasının değişmez özelliği
   *   olmak zorunda değil (aynı seri farklı insert düzenleriyle sipariş
   *   edilir), o yüzden değer commonPinCounts'a "tipik" olarak yazılır.
   *
   *   Kayıp yok: commonPinCounts TEK elemanlıysa core/connectorfit.js onu
   *   "yalnızca bu pin sayısı için yazılmış kayıt" sayar ve 'exact' döndürür —
   *   yani kullanıcının az önce kaydettiği kayıt "Kütüphaneden Uygula"
   *   menüsünün EN BAŞINDA çıkar, ama kimsenin pin sayısını zorla değiştirmez.
   *
   * PİN SAYISI DEĞİŞİP BAĞ KOPTUKTAN SONRA DA AYNI YOL
   *   Kopan bağ libraryId'yi boşalttığı için aşağıdaki düğme yeniden görünür;
   *   üretilen kayıt konektörün O ANKİ (yeni) pin sayısını taşır ve konektör
   *   ona bağlanır. Döngü böyle kapanır: değiştir -> kütüphanede yok -> ekle ->
   *   artık bağlı. Parça numarası detach ile temizlendiği için kullanıcının
   *   yeni numarayı ÖNCE girmesi gerekir; ipucu bunu söyler.
   */
  function connectorToLibraryEntry(conn) {
    return {
      name: conn.name,
      family: conn.family || conn.name,
      manufacturer: conn.manufacturer || '',
      partPattern: conn.partNumber || '',
      symbol: conn.symbol,
      faceLayout: conn.faceLayout,
      gender: conn.gender,
      mountType: conn.mountType,
      shell: Object.assign({}, conn.shell),
      numbering: Object.assign({}, conn.numbering),
      defaultBoot: conn.accessories.boot.type,
      defaultBackshell: conn.accessories.backshell.type,
      commonPinCounts: [HSchema.signalPins(conn).length],
      massG: conn.massG == null ? null : conn.massG,
      note: T('ui.insp.lib.fromProject', { ref: conn.refDes })
    };
  }

  /* ================= Kütüphane kaydını UYGULAMA (tek giriş noktası) =========
   *
   *   applyLibraryToConnector(state, conn, entry, opts) -> rapor
   *
   * NEDEN HLibrary.applyToConnector DOĞRUDAN ÇAĞRILMIYOR
   *   O fonksiyon, kayıtta `fixedPinCount` varsa HSchema.resizeConnectorPins'i
   *   doğrudan çağırıyor: pin sayısı değişiyor ama VERİ KAYBI KAPISI atlanıyor.
   *   25 pinli, kabloları çizilmiş bir konektöre D-Sub 9 uygulandığında 16 pin
   *   ve o pinlerdeki kablolar hiçbir şey sorulmadan gidiyordu. Kayıtta yalnızca
   *   `commonPinCounts` varsa ise pin sayısı HİÇ değişmiyordu: 4 pinli konektör
   *   9 kaviteli bir parça numarasını üstünde taşıyordu — parça numarası ile
   *   şema birbirini yalanlıyor.
   *
   * SIRA ÖNEMLİ: ÖNCE PİN SAYISI, SONRA KAYIT
   *   Pin sayısı HSchema.setPinCount ile (kapıdan geçerek) ayarlanır; ardından
   *   HLibrary.applyToConnector çağrılır. O sırada pin sayısı zaten hedeftedir,
   *   dolayısıyla içerideki resizeConnectorPins çağrısı BOŞA DÖNER ve kapı
   *   atlanamaz. Ters sıra (önce kayıt) kapıyı işlevsiz bırakırdı.
   *
   *   `detach: false` bilerek veriliyor: pin sayısı ESKİ kayda uymadığı için
   *   değil, YENİ kayda uysun diye değişiyor. Bağın kopması burada bir kayıp
   *   olurdu — zaten hemen ardından yeni kayda bağlanıyor.
   *
   * ÇOK SEÇENEKLİ KAYITTA KARAR VERİLMEZ
   *   HConnectorFit.applyPlan `ask: true` derse (D38999 gibi 3, 6, 8, 10, 13…
   *   kaviteli üretilen aileler) kayıt uygulanır ama PİN SAYISINA DOKUNULMAZ;
   *   kullanıcıya denetçideki "Kavite Sayısı" düğmeleriyle sorulur. Tahmin
   *   yürütmek (ör. "en yakını"), 55 kaviteli bir parça numarasını 66 kaviteli
   *   bir şemaya yapıştırmak demektir.
   *
   * BU FONKSİYON onChange ÇAĞIRMAZ: çağıran taraf düzenleme bittikten sonra
   * TEK anlık görüntü alır, böylece pin sayısı + kayıt alanları TEK Ctrl+Z ile
   * birlikte geri gelir. Kanvastaki "Kütüphaneden Uygula" menüsü de (ui/diagram.js)
   * bu yüzden aynı fonksiyonu çağırıp ardından kendi onChange'ini yapmalıdır.
   */
  function applyLibraryToConnector(state, conn, entry, opts) {
    opts = opts || {};
    const rep = { applied: false, resized: false, cancelled: false, plan: null, message: '' };
    /* Onay sorusu dışarıdan verilebilir (testler); verilmezse tarayıcının
       confirm'i. Hiçbiri yoksa CEVAP "HAYIR"dır — onay alınamayan bir ortamda
       veri silinmez. */
    const ask = opts.confirm || ((typeof window !== 'undefined' && window.confirm)
      ? (m) => window.confirm(m) : () => false);

    if (!entry) {
      HLibrary.applyToConnector(conn, null);
      rep.applied = true;
      rep.message = T('ui.insp.lib.unlinked');
      return rep;
    }

    const plan = (window.HConnectorFit && HConnectorFit.applyPlan)
      ? HConnectorFit.applyPlan(conn, entry, { state: state })
      : null;
    rep.plan = plan;

    /* Uyum modülü yüklenmemişse bile sabit kaviteli kayıt kapıdan geçmelidir:
       veri kaybı koruması başka bir modülün varlığına bağlanamaz. */
    const target = plan ? plan.pinCount : (Number(entry.fixedPinCount) || null);
    const from = HSchema.signalPins(conn).length;

    if (target != null && target !== from) {
      const warn = (plan && plan.warning) || null;
      const risky = plan
        ? (plan.wiredLost.length > 0 || (plan.lostPins.length > 0 && !plan.wiredKnown))
        : target < from;
      if (risky && warn && !ask(T('ui.insp.lib.applyAnyway', { warn: warn }))) {
        rep.cancelled = true;
        rep.message = T('ui.insp.lib.cancelled');
        return rep;
      }
      const sopts = { entry: entry, detach: false };
      if (plan && plan.wiredLost.length) sopts.wires = 'delete';
      let res = HSchema.setPinCount(state, conn, target, sopts);
      if (res.needsConfirm) {
        /* İkinci kapı (bkz. applyPinCount'taki aynı desen): birinci kapı
           konuşmadıysa şema kendi kapısını kurar. */
        if (!ask(T('ui.insp.lib.proceed', { warn: res.warning }))) {
          rep.cancelled = true;
          rep.message = T('ui.insp.lib.cancelled');
          return rep;
        }
        res = HSchema.setPinCount(state, conn, target, { entry: entry, detach: false, wires: 'delete' });
      }
      if (!res.ok) {
        rep.cancelled = true;
        rep.message = res.warning || T('ui.insp.lib.pinFail');
        return rep;
      }
      rep.resized = res.changed;
    }

    HLibrary.applyToConnector(conn, entry);
    rep.applied = true;

    /* conn.refDes ve entry.name KULLANICI/KATALOG VERİSİDİR; şablona girer. */
    const bits = [T('ui.insp.lib.applied', { ref: conn.refDes, name: entry.name })];
    if (rep.resized) bits.push(T('ui.insp.lib.resized', { from: from, to: target }));
    if (plan && plan.ask) {
      bits.push(T('ui.insp.lib.askPins', { list: plan.options.join(', ') }));
    }
    rep.message = bits.join('; ') + '.';
    rep.needPinChoice = !!(plan && plan.ask);
    return rep;
  }

  /* Bağ AYAKTA ama pin sayısı kayda uymuyor olabilir: kullanıcı kaydı
   * uyguladıktan sonra pin sayısını 'range' bir değere çekmiş olabilir ya da
   * kayıtta pin sayısı hiç yazmıyordur. İkisi de bağı KOPARMAZ (gerekçesi
   * core/connectorfit.js başlığında) ama sessiz de kalmamalı: kullanıcı "bu
   * kayıt bu pin sayısını tarif etmiyor" bilgisini burada görmelidir.
   * Uyan (exact/common) durumda satır hiç çizilmez — her şey yolundayken
   * çıkan bir rozet, gerçekten uyarı olduğunda okunmamasına yol açar. */
  function libraryFitChip(conn, entry) {
    if (!window.HConnectorFit || !entry) return null;
    const n = HSchema.signalPins(conn).length;
    const f = HConnectorFit.fitFor(entry, n);
    if (f.fit !== 'range' && f.fit !== 'unknown') return null;
    /* Derece etiketi ve f.reason core/connectorfit.js'ten hazır metindir. */
    return infoChip(T('ui.insp.lib.fitChip',
      { n: n, fit: HConnectorFit.fitLabelOf(f.fit), reason: f.reason }), 'warn');
  }

  function libraryLinkRow(conn) {
    const wrap = h('div', 'fld');
    const entry = conn.libraryId ? HLibrary.findById(conn.libraryId) : null;

    /* Bağ yeniden kurulduğunda kopma notu düşer — artık geçmişte kalmıştır. */
    if (conn.libraryId) delete detachNotes[conn.id];

    if (entry) {
      wrap.appendChild(infoChip(T('ui.insp.lib.source', {
        name: entry.name,
        kind: T(entry.custom ? 'ui.insp.lib.kindUser' : 'ui.insp.lib.kindBuiltin')
      }), 'info'));
      wrap.appendChild(miniButton(T('ui.insp.lib.show'), () => {
        if (window.HApp && HApp.openLibrary) HApp.openLibrary('connectors', entry.id);
      }, { title: T('ui.insp.lib.show.title') }));
      /* Uyum rozeti kaynak kaydın ve düğmenin ARDINDAN gelir: önce "bu kayıttan
         geliyor", sonra "ama pin sayısı kayıtta yazmıyor". Sıra bilinçli —
         tests/library-test.js kaynak kayıt satırı ile düğmenin arasına kod
         girmediğini metin üzerinden bekçiliyor, araya girmek o bağı koparır. */
      const fitChip = libraryFitChip(conn, entry);
      if (fitChip) wrap.appendChild(fitChip);
      return wrap;
    }

    /* Pin sayısı değiştiği için KOPAN bağın kaydı. Bu satır olmasaydı işlem
     * ekranda izsiz kalırdı: bağ satırı kaybolur, parça numarası boşalır ve
     * kullanıcı numarayı kendisinin sildiğini sanırdı. */
    if (detachNotes[conn.id]) {
      wrap.appendChild(infoChip('⚠ ' + detachNotes[conn.id], 'warn'));
    }

    /* Kayıt kimliği var ama kayıt YOK: kullanıcı kaydı silinmiş ya da proje
     * başka bir bilgisayardan gelmiş olabilir. Sessiz kalmak yerine söylenir —
     * yoksa "kütüphaneden geldi" sanılan bir konektör aslında bağsızdır. */
    if (conn.libraryId) {
      wrap.appendChild(infoChip(T('ui.insp.lib.missing', { id: conn.libraryId }), 'warn'));
    }

    wrap.appendChild(miniButton(T('ui.insp.lib.add'), () => {
      /* Ad ZORUNLU. Doğrulamanın kendisi HLibrary içinde; burada yalnızca
       * gerekçe kullanıcıya bildiriliyor.
       *
       * SUNUCU KİPİNDE KAYIT ORTAK KÜTÜPHANEYE GİDER ve DOĞRULANMAMIŞ
       * durumda açılır — kütüphanede kaydın olması, o kaydın doğru olduğu
       * anlamına gelmez. Rozet malzeme listesine kadar gider.
       *
       * Yazma eşzamansız (bkz. data/library.js addCustomAsync başlığı):
       * iyimser davranıp "eklendi" demek, sunucunun reddettiği bir kaydı
       * eklenmiş sanmaya yol açardı. */
      HLibrary.addCustomAsync(connectorToLibraryEntry(conn)).then((s) => {
        if (!s.ok) {
          toast(s.sebep === 'ad-yok' ? T('ui.insp.lib.noName') : s.sebep, 'warn');
          return;
        }
        conn.libraryId = s.kayit ? s.kayit.id : conn.libraryId;
        onEdit('kutuphane-ekle');
        render();
        toast(T('ui.insp.lib.added', { name: (s.kayit && s.kayit.name) || conn.name || '' }));
        if (s.durum === 'dogrulanmamis') toast(T('ui.insp.lib.unverified'), 'warn');
      });
    }, { title: T('ui.insp.lib.add.title') }));

    wrap.appendChild(h('div', 'fld-hint',
      T('ui.insp.lib.hint', { n: HSchema.signalPins(conn).length })));
    return wrap;
  }

  /* ================= Konektör ================= */

  function renderConnector(state, conn) {
    box.appendChild(headerBar(T('ui.insp.kind.connector'), conn.refDes, () => {
      HSchema.removeEntity(state, 'connector', conn.id);
      clearSelection();
      onChange('sil');
    }));

    /* -- Kimlik -- */
    const idn = section(T('ui.insp.sec.identity'));
    /* Kayıt adı ve üretici KATALOG VERİSİDİR; çevrilmez. */
    const libOpts = [{ id: '', tr: T('ui.insp.opt.fromLibrary') }].concat(
      HLibrary.all().map((e) => ({ id: e.id, tr: e.name + (e.manufacturer ? '  |  ' + e.manufacturer : '') })));
    idn.body.appendChild(field(T('ui.insp.f.libEntry'), selectInput(libOpts, conn.libraryId, (v) => {
      /* Kayıt uygulanması artık PİN SAYISINI da ayarlar (gerekçesi
         applyLibraryToConnector başlığında); işlem iptal edilirse panel
         yeniden çizilir ve açılır liste eski kayda geri döner. */
      const rep = applyLibraryToConnector(state, conn, v ? HLibrary.findById(v) : null);
      if (rep.cancelled) { toast(rep.message, 'warn'); render(); return; }
      onChange('kutuphane');
      toast(rep.message, rep.needPinChoice ? 'warn' : null);
    }), T('ui.insp.f.libEntry.hint')));
    idn.body.appendChild(libraryLinkRow(conn));

    idn.body.appendChild(row(
      refDesField(state, conn),
      field(T('ui.insp.f.name'), textInput(conn.name, (v) => { conn.name = v; onEdit('ad'); HDiagram.renderSvg(); }))
    ));
    /* ÜRETİCİ ALANLARI KÜTÜPHANEYE BAĞLIYKEN KİLİTLİDİR.
     *
     * Parça numarası katalogdan gelir ve o kayıt HERKESİN kütüphanesindedir;
     * tek kullanıcının projesinden değiştirilmesi, başka herkesin malzeme
     * listesini değiştirmek olurdu. Kilidi kaldırmanın yolu alanı zorlamak
     * değil, BAĞI KOPARMAKTIR — o da izli bir işlemdir ve parça numarasını
     * zaten temizler (core/connectorfit.js detachPlan).
     *
     * Kilit deseni yeni değil: kataloğa bağlı kablolarda AWG ve parça
     * numarası aynı şekilde kilitli gösteriliyor (bkz. fwhy). */
    const kilitliPn = libLocked(conn);
    idn.body.appendChild(field(T('ui.insp.f.partNumber'),
      kilitliPn
        ? lockedInput(conn.partNumber || T('ui.insp.v.undefined'), kilitliPn)
        : textInput(conn.partNumber, (v) => { conn.partNumber = v; onEdit('pn'); HDiagram.renderSvg(); }),
      kilitliPn || ''));

    idn.body.appendChild(stockNoField(conn));
    /* Kütle konektörün (buşon/backshell hariç) kendi ağırlığıdır. Kütüphane
     * kaydında değer varsa kayıt seçilince buraya kendiliğinden yazılır
     * (HLibrary.applyToConnector) — aynı parçayı her projede tartmak gerekmez. */
    idn.body.appendChild(massField(conn));
    idn.body.appendChild(row(
      field(T('ui.insp.f.manufacturer'), libLocked(conn)
        ? lockedInput(conn.manufacturer || T('ui.insp.v.undefined'), libLocked(conn))
        : textInput(conn.manufacturer, (v) => { conn.manufacturer = v; onEdit('uretici'); }), libLocked(conn) || ''),
      field(T('ui.insp.f.family'), libLocked(conn)
        ? lockedInput(conn.family || T('ui.insp.v.undefined'), libLocked(conn))
        : textInput(conn.family, (v) => { conn.family = v; onEdit('aile'); }), libLocked(conn) || '')
    ));
    idn.body.appendChild(row(
      field(T('ui.insp.f.gender'), selectInput(localOpts(HSchema.GENDERS), conn.gender, (v) => {
        conn.gender = v;
        conn.pins.forEach((p) => { if (!p.isShell) p.contactType = v === 'socket' ? 'socket' : 'pin'; });
        onChange('cinsiyet');
      })),
      field(T('ui.insp.f.mountType'), selectInput(localOpts(HSchema.MOUNT_TYPES), conn.mountType, (v) => { conn.mountType = v; onEdit('montaj'); }))
    ));
    /* Sembol ADLARI render/symbols.js'in kütüğünden gelir (çizim adı, veri). */
    idn.body.appendChild(field(T('ui.insp.f.symbol'), selectInput(
      Object.keys(HSymbols.SYMBOLS).filter((k) => HSymbols.SYMBOLS[k].group === T('ui.insp.x.connector'))
        .map((k) => ({ id: k, tr: HSymbols.SYMBOLS[k].label })),
      conn.symbol, (v) => { conn.symbol = v; onChange('sembol'); })));
    box.appendChild(idn);

    /* -- Gövde (Shell) -- */
    const sh = section(T('ui.insp.sec.shell'), { badge: T(conn.shell.present ? 'ui.insp.badge.present' : 'ui.insp.badge.absent') });
    sh.body.appendChild(checkRow(T('ui.insp.chk.shell'), conn.shell.present, (v) => {
      conn.shell.present = v;
      if (v) HSchema.attachShellPin(conn); else HSchema.detachShellPin(conn);
      onChange('shell');
    }));
    if (conn.shell.present) {
      sh.body.appendChild(checkRow(T('ui.insp.chk.shellGnd'), conn.shell.groundable, (v) => {
        conn.shell.groundable = v; onEdit('shell-gnd');
      }));
      sh.body.appendChild(row(
        field(T('ui.insp.f.shellSize'), textInput(conn.shell.size, (v) => { conn.shell.size = v; onEdit('shell-size'); }, T('ui.insp.ph.shellSize'))),
        field(T('ui.insp.f.keying'), textInput(conn.shell.keying, (v) => { conn.shell.keying = v; onEdit('keying'); }, T('ui.insp.ph.keying')))
      ));
      sh.body.appendChild(field(T('ui.insp.f.shellStyle'), textInput(conn.shell.style, (v) => { conn.shell.style = v; onEdit('shell-style'); }, T('ui.insp.ph.shellStyle'))));
      sh.body.appendChild(row(
        field(T('ui.insp.f.material'), textInput(conn.shell.material, (v) => { conn.shell.material = v; onEdit('shell-mat'); }, T('ui.insp.ph.material'))),
        field(T('ui.insp.f.finish'), textInput(conn.shell.finish, (v) => { conn.shell.finish = v; onEdit('shell-fin'); }, T('ui.insp.ph.finish')))
      ));
      sh.body.appendChild(infoChip(T('ui.insp.shell.chip'), 'info'));
    }
    box.appendChild(sh);

    /* -- Aksesuarlar -- */
    const acc = section(T('ui.insp.sec.accessories'), { collapsed: true, badge: accessoryCount(conn) ? String(accessoryCount(conn)) : '' });
    const A = conn.accessories;
    acc.body.appendChild(field(T('ui.insp.f.bootType'), selectInput(localOpts(HSchema.BOOT_TYPES), A.boot.type, (v) => { A.boot.type = v; onChange('boot'); })));
    if (A.boot.type !== 'none') {
      acc.body.appendChild(row(
        field(T('ui.insp.f.bootPN'), textInput(A.boot.partNumber, (v) => { A.boot.partNumber = v; onEdit('boot-pn'); })),
        field(T('ui.insp.f.bootLen'), numInput(A.boot.lengthMm, (v) => { A.boot.lengthMm = Number(v) || 0; onEdit('boot-len'); }))
      ));
      acc.body.appendChild(field(T('ui.insp.f.bootStock'), textInput(A.boot.ehsimStockNo, (v) => { A.boot.ehsimStockNo = v; onEdit('boot-stok'); })));
      /* Aksesuar kütlesi core/mass.js tarafından ayrı kalem olarak okunuyordu
         ama girilecek yeri yoktu; buşon ve backshell demetin ağırlığında
         küçümsenecek kalemler değil. */
      acc.body.appendChild(massField(A.boot, T('ui.insp.f.bootMass')));
    }
    acc.body.appendChild(field(T('ui.insp.f.backshellType'), selectInput(localOpts(HSchema.BACKSHELL_TYPES), A.backshell.type, (v) => {
      A.backshell.type = v;
      const def = HSchema.BACKSHELL_TYPES.find((b) => b.id === v);
      A.backshell.emiBand = !!(def && def.emi);
      A.backshell.strainRelief = v === 'strain-relief';
      onChange('backshell');
    })));
    if (A.backshell.type !== 'none') {
      acc.body.appendChild(row(
        field(T('ui.insp.f.backshellPN'), textInput(A.backshell.partNumber, (v) => { A.backshell.partNumber = v; onEdit('bs-pn'); })),
        field(T('ui.insp.f.backshellStock'), textInput(A.backshell.ehsimStockNo, (v) => { A.backshell.ehsimStockNo = v; onEdit('bs-stok'); }))
      ));
      acc.body.appendChild(massField(A.backshell, T('ui.insp.f.backshellMass')));
      acc.body.appendChild(checkRow(T('ui.insp.chk.emiBand'), A.backshell.emiBand, (v) => { A.backshell.emiBand = v; onEdit('emi'); }));
      acc.body.appendChild(checkRow(T('ui.insp.chk.strainRelief'), A.backshell.strainRelief, (v) => { A.backshell.strainRelief = v; onEdit('sr'); }));
    }

    acc.body.appendChild(h('div', 'insp-divider'));
    acc.body.appendChild(checkRow(T('ui.insp.chk.dustCover'), A.dustCover.present, (v) => { A.dustCover.present = v; onChange('dust'); }));
    if (A.dustCover.present) {
      acc.body.appendChild(row(
        field(T('ui.insp.f.dustPN'), textInput(A.dustCover.partNumber, (v) => { A.dustCover.partNumber = v; onEdit('dust-pn'); })),
        field('', checkRow(T('ui.insp.chk.lanyard'), A.dustCover.lanyard, (v) => { A.dustCover.lanyard = v; onEdit('lanyard'); }))
      ));
      acc.body.appendChild(field(T('ui.insp.f.dustStock'), textInput(A.dustCover.ehsimStockNo, (v) => { A.dustCover.ehsimStockNo = v; onEdit('dust-stok'); })));
    }
    acc.body.appendChild(checkRow(T('ui.insp.chk.lockRing'), A.lockRing.present, (v) => { A.lockRing.present = v; onChange('lock'); }));
    if (A.lockRing.present) {
      acc.body.appendChild(row(
        field(T('ui.insp.f.lockPN'), textInput(A.lockRing.partNumber, (v) => { A.lockRing.partNumber = v; onEdit('lock-pn'); })),
        field(T('ui.insp.f.lockType'), textInput(A.lockRing.type, (v) => { A.lockRing.type = v; onEdit('lock-type'); }, T('ui.insp.ph.lockType')))
      ));
      acc.body.appendChild(field(T('ui.insp.f.lockStock'), textInput(A.lockRing.ehsimStockNo, (v) => { A.lockRing.ehsimStockNo = v; onEdit('lock-stok'); })));
    }
    acc.body.appendChild(checkRow(T('ui.insp.chk.jamNut'), A.jamNut.present, (v) => { A.jamNut.present = v; onChange('jamnut'); }));
    if (A.jamNut.present) {
      acc.body.appendChild(row(
        field(T('ui.insp.f.jamPN'), textInput(A.jamNut.partNumber, (v) => { A.jamNut.partNumber = v; onEdit('jn-pn'); })),
        field(T('ui.insp.f.jamStock'), textInput(A.jamNut.ehsimStockNo, (v) => { A.jamNut.ehsimStockNo = v; onEdit('jn-stok'); }))
      ));
    }
    acc.body.appendChild(checkRow(T('ui.insp.chk.grommet'), A.grommet.present, (v) => { A.grommet.present = v; onChange('grommet'); }));
    if (A.grommet.present) {
      acc.body.appendChild(row(
        field(T('ui.insp.f.grommetPN'), textInput(A.grommet.partNumber, (v) => { A.grommet.partNumber = v; onEdit('gr-pn'); })),
        field(T('ui.insp.f.grommetStock'), textInput(A.grommet.ehsimStockNo, (v) => { A.grommet.ehsimStockNo = v; onEdit('gr-stok'); }))
      ));
    }

    acc.body.appendChild(h('div', 'insp-divider'));
    const emptyCav = Math.max(0, HSchema.signalPins(conn).length - usedPinCount(state, conn));
    acc.body.appendChild(row(
      field(T('ui.insp.f.plugPN'), textInput(A.sealingPlug.partNumber, (v) => { A.sealingPlug.partNumber = v; onEdit('sp-pn'); })),
      field(T('ui.insp.f.plugQty'), numInput(A.sealingPlug.qty, (v) => { A.sealingPlug.qty = Number(v) || 0; onEdit('sp-qty'); }))
    ));
    acc.body.appendChild(field(T('ui.insp.f.plugStock'), textInput(A.sealingPlug.ehsimStockNo, (v) => { A.sealingPlug.ehsimStockNo = v; onEdit('sp-stok'); })));
    if (emptyCav > 0) {
      const b = h('button', 'mini-btn', T('ui.insp.plug.fill', { n: emptyCav }));
      b.type = 'button';
      b.addEventListener('click', () => { A.sealingPlug.qty = emptyCav; onChange('sp-auto'); });
      acc.body.appendChild(b);
    }
    acc.body.appendChild(field(T('ui.insp.f.markerText'), textInput(A.label.text, (v) => { A.label.text = v; onEdit('mark'); })));
    box.appendChild(acc);

    /* -- İmalat ölçüleri -- */
    const mfg = section(T('ui.insp.sec.mfg'), { collapsed: true });
    mfg.body.appendChild(row(
      field(T('ui.insp.f.breakout'), numInput(conn.breakoutMm, (v) => { conn.breakoutMm = Number(v) || 0; onEdit('breakout'); })),
      field(T('ui.insp.f.strip'), numInput(conn.stripLengthMm, (v) => { conn.stripLengthMm = Number(v) || 0; onEdit('strip'); }))
    ));
    mfg.body.appendChild(field(T('ui.insp.f.faceViewSide'), selectInput(localOpts(HSchema.VIEW_SIDES), conn.faceView, (v) => { conn.faceView = v; onChange('faceview'); })));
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
    const sec = section(T('ui.insp.sec.face'), {
      badge: T(conn.faceView === 'rear' ? 'ui.insp.badge.solder' : 'ui.insp.badge.contact')
    });

    sec.body.appendChild(field(T('ui.insp.f.faceLayout'), selectInput(localOpts(HFace.LAYOUTS), conn.faceLayout, (v) => {
      conn.faceLayout = v; onChange('face-layout');
    })));

    /* Görünüş yönü — iki durumlu düğme çifti */
    const viewWrap = h('div', 'fld');
    viewWrap.appendChild(h('label', null, T('ui.insp.f.viewSide')));
    const grp = h('div', 'tbtn-group face-view-group');
    HSchema.VIEW_SIDES.forEach((vs) => {
      /* Görünüş adı çekirdekten dilli okunur; parantezli açıklama düğmeye
         sığmadığı için kırpılır ama ipucunda tam hâliyle durur. */
      const label = labelIn(HSchema.VIEW_SIDES, vs.id);
      const b = h('button', 'tbtn' + (conn.faceView === vs.id ? ' on' : ''), label.split(' (')[0]);
      b.type = 'button';
      b.title = label;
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
      T(conn.faceView === 'rear' ? 'ui.insp.face.rearHint' : 'ui.insp.face.frontHint')));

    return sec;
  }

  /* ---------- Pin numaralandırma ---------- */

  function buildNumberingSection(state, conn) {
    const N = conn.numbering;
    const sig = HSchema.signalPins(conn);
    /* Şema adı core/numbering.js kütüğünden dilli okunur. */
    const schemeLabel = labelIn(HNumbering.SCHEMES, N.scheme).split(' (')[0].split(' —')[0];
    const sec = section(T('ui.insp.sec.numbering'), { collapsed: true, badge: schemeLabel });

    sec.body.appendChild(field(T('ui.insp.f.scheme'), selectInput(localOpts(HNumbering.SCHEMES), N.scheme, (v) => {
      N.scheme = v;
      if (v === 'custom' && !N.customLabels.length) N.customLabels = HNumbering.captureCustom(conn);
      onChange('num-sema');
    })));

    if (N.scheme === 'custom') {
      sec.body.appendChild(field(T('ui.insp.f.customLabels'),
        textArea(N.customLabels.join(', '), (v) => {
          N.customLabels = v.split(/[,\n;]/).map((x) => x.trim()).filter((x) => x !== '');
          onEdit('num-liste');
        }), T('ui.insp.num.customHint', { cav: sig.length, n: N.customLabels.length })));
    } else {
      sec.body.appendChild(row(
        field(T('ui.insp.f.start'), numInput(N.start, (v) => { N.start = Number(v) || 1; onEdit('num-start'); }, { min: 1 })),
        field(T('ui.insp.f.prefix'), textInput(N.prefix, (v) => { N.prefix = v; onEdit('num-prefix'); }, T('ui.insp.ph.prefix')))
      ));
      sec.body.appendChild(row(
        field(T('ui.insp.f.suffix'), textInput(N.suffix, (v) => { N.suffix = v; onEdit('num-suffix'); })),
        N.scheme === 'rowAlpha'
          ? field(T('ui.insp.f.rowSize'), numInput(N.rowSize, (v) => { N.rowSize = Number(v) || 10; onEdit('num-rowsize'); }, { min: 1 }))
          : field(T('ui.insp.f.order'), selectInput(localOpts(HNumbering.ORDERS), N.order, (v) => { N.order = v; onEdit('num-order'); }))
      ));
      if (N.scheme === 'rowAlpha') {
        sec.body.appendChild(field(T('ui.insp.f.order'), selectInput(localOpts(HNumbering.ORDERS), N.order, (v) => { N.order = v; onEdit('num-order'); })));
      }
      sec.body.appendChild(checkRow(T('ui.insp.chk.reverse'), N.reverse, (v) => { N.reverse = v; onEdit('num-reverse'); }));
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
        parts.push(T('ui.insp.num.other') + ': ' + HNumbering.generate(sig.length - used, previewOpts).slice(0, 4).join(', ') +
          (sig.length - used > 4 ? ' …' : ''));
      }
      previewText = parts.join('   |   ');
    } else {
      previewText = HNumbering.preview(previewOpts, Math.min(sig.length, 10)) + (sig.length > 10 ? ' …' : '');
    }
    sec.body.appendChild(infoChip(T('ui.insp.num.preview', { text: previewText }), 'computed'));

    const applyBtn = h('button', 'mini-btn', T('ui.insp.num.apply'));
    applyBtn.type = 'button';
    applyBtn.title = T('ui.insp.num.apply.title');
    applyBtn.addEventListener('click', () => {
      const res = HNumbering.applyToConnector(conn);
      onChange('num-uygula');
      if (window.HApp) {
        HApp.toast(res.duplicates.length
          ? T('ui.insp.num.appliedDup', { list: res.duplicates.join(', ') })
          : T('ui.insp.num.applied'), res.duplicates.length ? 'warn' : null);
      }
    });
    sec.body.appendChild(applyBtn);

    /* Çakışma uyarısı */
    const val = HNumbering.validate(conn);
    if (val.duplicates.length) {
      sec.body.appendChild(infoChip(T('ui.insp.num.dup', { list: val.duplicates.join(', ') }), 'warn'));
    }
    if (val.empties.length) {
      sec.body.appendChild(infoChip(T('ui.insp.num.empties', { n: val.empties.length }), 'warn'));
    }

    /* -- Gruplar -- */
    sec.body.appendChild(h('div', 'insp-divider'));
    const gLabel = h('div', 'fld');
    gLabel.appendChild(h('label', null, T('ui.insp.f.cavityGroups')));
    sec.body.appendChild(gLabel);

    if (!(N.groups || []).length) {
      sec.body.appendChild(h('div', 'fld-hint', T('ui.insp.num.noGroups')));
    }

    (N.groups || []).forEach((g, gi) => {
      const gw = h('div', 'group-card');
      const head = h('div', 'group-card-head');
      head.appendChild(h('span', null, T('ui.insp.num.groupN', { n: gi + 1 })));
      const del = h('button', 'row-del-btn', '✕');
      del.type = 'button';
      del.addEventListener('click', () => {
        N.groups.splice(gi, 1);
        onChange('grup-sil');
      });
      head.appendChild(del);
      gw.appendChild(head);

      gw.appendChild(row(
        field(T('ui.insp.f.groupName'), textInput(g.name, (v) => { g.name = v; onEdit('grup-ad'); }, T('ui.insp.ph.groupName'))),
        field(T('ui.insp.f.groupCount'), numInput(g.count, (v) => { g.count = Number(v) || 0; onEdit('grup-adet'); }, { min: 0 }))
      ));
      gw.appendChild(row(
        field(T('ui.insp.f.groupScheme'), selectInput(
          localOpts(HNumbering.SCHEMES).filter((s) => s.id !== 'custom'), g.scheme, (v) => { g.scheme = v; onEdit('grup-sema'); })),
        field(T('ui.insp.f.start'), numInput(g.start, (v) => { g.start = Number(v) || 1; onEdit('grup-start'); }, { min: 1 }))
      ));
      gw.appendChild(row(
        field(T('ui.insp.f.prefix'), textInput(g.prefix, (v) => { g.prefix = v; onEdit('grup-prefix'); })),
        field(T('ui.insp.f.contactSize'), selectInput(
          [{ id: '', tr: T('ui.insp.opt.unselected') }].concat(HContacts.CONTACTS.map((c) => ({ id: c.size, tr: c.size + '  (' + HContacts.awgRangeLabel(c.size) + ')' }))),
          g.contactSize, (v) => { g.contactSize = v; onEdit('grup-kontak'); }))
      ));
      sec.body.appendChild(gw);
    });

    const addG = h('button', 'mini-btn', T('ui.insp.num.addGroup'));
    addG.type = 'button';
    addG.addEventListener('click', () => {
      if (!N.groups) N.groups = [];
      const used = N.groups.reduce((a, g) => a + (Number(g.count) || 0), 0);
      const remaining = Math.max(0, sig.length - used);
      const isFirst = N.groups.length === 0;
      /* Sonraki grup, aynı şemada kaldığı sürece numaralandırmayı kaldığı
         yerden sürdürür; aksi halde etiketler çakışır. */
      const scheme = isFirst ? 'alphaMil' : N.scheme;
      /* Grup ADI PROJEYE yazılır; arayüz dili değişince projedeki veri
         değişmemeli, bu yüzden başlangıç adı ÇEVRİLMEZ (kullanıcı verisi). */
      N.groups.push(HNumbering.makeGroup({
        name: isFirst ? T('ui.insp.x.power') : (N.groups.length === 1 ? 'Sinyal' : 'Grup ' + (N.groups.length + 1)),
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

  /* ---------- Pin sayısı alanı ----------
   *
   * NEDEN AYRI FONKSİYON, NEDEN DOĞRUDAN resizeConnectorPins DEĞİL
   *   Eskiden bu alan tek satırdı: `HSchema.resizeConnectorPins(conn, v)`.
   *   Üç şeyi sessizce yapıyordu: kablosu olan pinleri onaysız siliyordu,
   *   yeni pinleri numaralandırma şemasını yok sayıp "7, 8, 9" diye
   *   etiketliyordu ve konektör 9 kaviteli bir kütüphane kaydından gelmiş
   *   olsa bile 10 pinli hâlde o kaydın PARÇA NUMARASINI üstünde tutuyordu.
   *   Sonuncusu en pahalısı: numara malzeme listesine yazılır ve o listeden
   *   sipariş verilir. Üçünün de kararı artık core/connectorfit.js +
   *   HSchema.setPinCount'ta; burası yalnızca SORAR, GÖSTERİR ve ONAY ALIR.
   *
   * KİLİT NEDEN DUVAR DEĞİL
   *   Sabit kaviteli kayıtlarda (D-Sub, koaksiyel…) alan kilitlenir ama
   *   yanına "Bağı Kopar" düğmesi konur. Kilidi duvara çevirmek, o kaydı
   *   seçen kullanıcıya tek çıkış olarak konektörü silip yeniden çizmeyi
   *   bırakırdı — çizilmiş kabloları da birlikte götüren bir çıkış.
   */
  function pinCountField(state, conn, sig) {
    const entry = conn.libraryId ? HLibrary.findById(conn.libraryId) : null;
    const lim = window.HConnectorFit
      ? HConnectorFit.pinCountLimits(conn, entry)
      : { min: 1, max: 256, step: 1, snap: [], fixed: false, hardMin: 1, hardMax: 256, reason: '' };

    const inp = numCommit(sig.length, (v) => applyPinCount(state, conn, parseInt(v, 10), inp), {
      min: lim.hardMin != null ? lim.hardMin : lim.min,
      max: lim.hardMax != null ? lim.hardMax : lim.max,
      step: 1
    });

    /* lim.reason core/connectorfit.js'ten hazır metindir. */
    let hint = T('ui.insp.pin.hintBase');
    if (lim.snap && lim.snap.length) hint += T('ui.insp.pin.hintSnap', { list: lim.snap.join(', ') });
    if (lim.reason) hint += ' ' + lim.reason;

    const node = field(T('ui.insp.f.pinCount'), inp, hint);

    if (lim.fixed) {
      inp.disabled = true;
      inp.title = lim.reason;
      node.appendChild(infoChip(T('ui.insp.pin.locked', { reason: lim.reason }), 'warn'));
      node.appendChild(miniButton(T('ui.insp.pin.detach'), () => {
        const res = HSchema.setPinCount(state, conn, sig.length, { detach: true, entry: entry });
        afterPinCount(conn, res);
        onChange('pin-sayisi-serbest');
        render();
      }, { title: T('ui.insp.pin.detach.title') }));
    }

    /* ---- "Hangi kavite sayısı?" — kayıt SORDUĞUNDA ----
     *
     * Kayıt birden çok kavite sayısı tanıyor (D38999: 3, 6, 8, 10, 13…) ve
     * konektörün şu anki sayısı o listede yok. HConnectorFit.applyPlan bu
     * durumda bilerek KARAR VERMEZ; soru burada, kullanıcının önünde durur.
     *
     * NEDEN AÇILIR PENCERE (prompt) DEĞİL: soru kaydın uygulandığı ANDA
     * sorulsaydı ve kullanıcı kapatsaydı iz kalmazdı. Buradaki düğmeler panel
     * her çizildiğinde DURUMDAN hesaplanır; sayı listeye uyana kadar görünür
     * kalır ve hiçbir yerde saklı bir "beklemede" durumu tutulmaz.
     *
     * Düğmeler pin sayısını applyPinCount üzerinden değiştirir — yani veri
     * kaybı kapısı bu yoldan da geçerlidir. */
    if (lim.snap && lim.snap.length > 1 && lim.snap.indexOf(sig.length) < 0) {
      node.appendChild(infoChip(T('ui.insp.pin.askWhich',
        { list: lim.snap.join(', '), n: sig.length }), 'warn'));
      const grp = h('div', 'tbtn-group');
      lim.snap.forEach((n) => {
        const b = h('button', 'tbtn', String(n));
        b.type = 'button';
        b.title = T('ui.insp.pin.makeN', { n: n });
        b.addEventListener('click', () => applyPinCount(state, conn, n, inp));
        grp.appendChild(b);
      });
      node.appendChild(grp);
    }
    return node;
  }

  /* Pin sayısı değişimini uygular. Onay alınmadan hiçbir kablo silinmez.
   *
   * İKİ KAPI ÜST ÜSTE (bilerek): önce HConnectorFit.pinCountChange raporuyla
   * kullanıcıya sorulur; sonra HSchema.setPinCount kendi kapısını yine kurar.
   * Fazlalık değil — uyum modülü yüklenmemişse birinci kapı hiç konuşmaz ve
   * ikinci kapı `needsConfirm` ile devreye girer. Veri kaybı koruması başka
   * bir modülün varlığına bağlanamaz. */
  function applyPinCount(state, conn, want, inp) {
    const cur = HSchema.signalPins(conn).length;
    if (!isFinite(want)) { inp.value = cur; return; }

    const opts = {};
    if (window.HConnectorFit) {
      const chg = HConnectorFit.pinCountChange(conn, want, undefined, { state: state });
      if (!chg.allowed) { toast(chg.warning, 'warn'); inp.value = cur; return; }
      if (chg.warning && (chg.wiredLost.length || chg.detach)) {
        if (!window.confirm(chg.warning + '\n\nDevam edilsin mi?')) { inp.value = cur; return; }
        if (chg.wiredLost.length) opts.wires = 'delete';
      }
    }

    let res = HSchema.setPinCount(state, conn, want, opts);
    if (res.needsConfirm) {
      if (!window.confirm(res.warning + '\n\nDevam edilsin mi?')) { inp.value = cur; return; }
      res = HSchema.setPinCount(state, conn, want, { wires: 'delete' });
    }
    if (!res.ok) {
      toast(res.warning || T('ui.insp.pin.changeFail'), 'warn');
      inp.value = cur;
      return;
    }
    if (!res.changed) return;

    afterPinCount(conn, res);
    /* onChange BİR KEZ çağrılır: pin sayısı da, kopan bağın temizlediği
       alanlar da tek anlık görüntüye girsin ve TEK Ctrl+Z hepsini geri
       getirsin (bkz. core/schema.js setPinCount "GERİ ALMA"). */
    onChange('pin-sayisi');
    render();
  }

  /* Kopan bağın kullanıcıya BİLDİRİLMESİ.
   *
   * Bağ koptuğunda conn.libraryId boşalır ve denetçi bir sonraki çizimde
   * "kütüphaneden geliyor" satırını göstermez — yani ekranda hiçbir şey
   * OLMADI gibi görünür. Oysa parça numarası silinmiştir. Bu not, bağın niçin
   * koptuğunu ve hangi alanların temizlendiğini konektör yeniden bir kayda
   * bağlanana kadar ekranda tutar (bkz. libraryLinkRow).
   *
   * Notun kendisi dosya başında (detachNotes) tutulur; projeye YAZILMAZ —
   * geçici bir arayüz bilgisidir ve geri alma ile dönmesi gerekmez, bağ geri
   * geldiğinde libraryLinkRow onu kendisi düşürür. */
  function afterPinCount(conn, res) {
    if (!res || !res.detached) return;
    /* Alan ADLARI çekirdekten (res.clearedFields[].tr) gelir. */
    const names = (res.clearedFields || []).map((f) => f.tr);
    detachNotes[conn.id] = T('ui.insp.pin.detachNote', {
      from: res.from, to: res.to,
      fields: names.length ? T('ui.insp.pin.detachFields', { list: names.join(', ') }) : '.'
    });
    toast(T('ui.insp.pin.detachToast', {
      fields: names.length ? T('ui.insp.pin.detachToastFields', { list: names.join(', ') }) : ''
    }), 'warn');
  }

  /* ================= Pin adlarını YAPIŞTIRARAK doldurma =================
   *
   * SORUN
   *   61 kaviteli bir konektörün sinyal adlarını tek tek yazmak, arayüzde
   *   61 ayrı tıklama + yazma demektir. Bilgi zaten Excel'de bir sütun hâlinde
   *   duruyor; kopyalanabilmesi gerekir.
   *
   * NEDEN ÖNİZLEME + ONAY, DOĞRUDAN UYGULAMA DEĞİL
   *   Yapıştırma, tek bir hamlede 61 alanı değiştirebilen TEK işlemdir.
   *   Geri alınabilir olması onu görünür yapmaz: kullanıcı neyin ezildiğini
   *   fark etmezse geri de almaz. Bu yüzden onay kutusu ne yazılacağını, kaç
   *   satırın fazla/eksik olduğunu ve HANGİ pinlerin mevcut adının EZİLECEĞİNİ
   *   tek tek söyler.
   *
   * HEDEF ALAN SEÇİLEBİLİR — VARSAYILAN "SİNYAL ADI"
   *   "Pin adı" iki ayrı sütun olabilir: kavitenin ETİKETİ (1, 2, A, B…) ya da
   *   o kaviteye giden SİNYALİN adı (ADC1_GND…). Etiketler zaten
   *   numaralandırma şemasından üretiliyor (core/numbering.js) ve elle
   *   girilmesi istisnadır; asıl elle doldurulan sütun sinyal adıdır. Bu yüzden
   *   varsayılan odur. Ama seçenek KAPATILMADI: üreticinin kendi kavite düzeni
   *   (atlanan harfler, bölünmüş bloklar) bir şemadan üretilemez ve o listenin
   *   de yapıştırılabilmesi gerekir. Hangi sütuna yazılacağı onay metninde de
   *   yazar — yanlış sütuna 61 ad yazmak, doğru sütunu boş bırakmaktan kötüdür.
   */
  function buildPinPasteBlock(state, conn) {
    const wrap = h('div', 'pin-paste-box');
    const open = pasteOpenFor === conn.id;

    wrap.appendChild(miniButton(T(open ? 'ui.insp.paste.open' : 'ui.insp.paste.closed'), () => {
      pasteOpenFor = open ? null : conn.id;
      if (!open) { pasteText = ''; }
      render();
    }, { title: T('ui.insp.paste.title') }));
    if (!open) return wrap;

    wrap.appendChild(field(T('ui.insp.paste.target'), selectInput([
      { id: 'signal', tr: T('ui.insp.paste.optSignal') },
      { id: 'num', tr: T('ui.insp.paste.optNum') }
    ], pasteField, (v) => { pasteField = v; render(); }),
    T('ui.insp.paste.targetHint')));

    const ta = textArea(pasteText, (v) => { pasteText = v; }, T('ui.insp.paste.ph'));
    wrap.appendChild(field(T('ui.insp.paste.list'), ta));

    wrap.appendChild(h('div', 'fld-hint',
      T('ui.insp.paste.hint', { n: HSchema.signalPins(conn).length })));

    /* Canlı önizleme: onaydan önce de görünür. Onay metni ile AYNI kaynaktan
       (HConnectorFit.pinPastePlan) gelir; ikisi ayrışamaz. */
    const plan = window.HConnectorFit && HConnectorFit.pinPastePlan
      ? HConnectorFit.pinPastePlan(conn, pasteText, { field: pasteField })
      : null;
    if (plan && plan.ok) {
      /* plan.summary çekirdekten hazır metindir; pin adları kullanıcı verisi. */
      wrap.appendChild(infoChip(T('ui.insp.paste.preview', { summary: plan.summary }),
        plan.overwrites.length ? 'warn' : 'computed'));
      if (plan.overwrites.length) {
        wrap.appendChild(infoChip(T('ui.insp.paste.overwrites', {
          list: plan.overwrites.map((o) => o.num + ' "' + o.from + '" → "' + o.to + '"').join(' · ')
        }), 'warn'));
      }
    } else if (pasteText.trim() !== '' && plan) {
      wrap.appendChild(infoChip(plan.warning || T('ui.insp.paste.noPreview'), 'warn'));
    }

    wrap.appendChild(miniButton(T('ui.insp.paste.apply'), () => {
      const p = window.HConnectorFit && HConnectorFit.pinPastePlan
        ? HConnectorFit.pinPastePlan(conn, pasteText, { field: pasteField })
        : null;
      if (!p || !p.ok) { toast((p && p.warning) || T('ui.insp.paste.noRows'), 'warn'); return; }
      if (!p.writes) {
        toast(T('ui.insp.paste.nothing', { summary: p.summary }), 'warn');
        return;
      }
      const what = T(p.field === 'num' ? 'ui.insp.paste.colNum' : 'ui.insp.paste.colSignal');
      if (!window.confirm(T('ui.insp.paste.confirm',
        { ref: conn.refDes, what: what, summary: p.summary }))) return;

      const n = applyPinPaste(conn, p);
      /* onChange BİR KEZ: 61 pinin tamamı TEK anlık görüntüye girer ve TEK
         Ctrl+Z hepsini birlikte geri getirir (bkz. core/history.js commit). */
      onChange('pin-yapistir');
      pasteOpenFor = null;
      pasteText = '';
      toast(T('ui.insp.paste.done', {
        n: n,
        what: T(p.field === 'num' ? 'ui.insp.paste.doneNum' : 'ui.insp.paste.doneSignal'),
        skips: p.skips ? T('ui.insp.paste.skips', { n: p.skips }) : '',
        extra: p.extraRows ? T('ui.insp.paste.extra', { n: p.extraRows }) : '',
        untouched: p.untouchedPins ? T('ui.insp.paste.untouched', { n: p.untouchedPins }) : ''
      }), (p.extraRows || p.untouchedPins) ? 'warn' : null);
    }, { title: T('ui.insp.paste.apply.title') }));

    return wrap;
  }

  /* Yapıştırma planını UYGULAR. Plan dışında hiçbir pine dokunmaz; 'skip' ve
     'same' işaretli hedefler ATLANIR (boş satır boşaltma değildir).
     onChange ÇAĞIRMAZ — çağıran taraf tek anlık görüntü alır. */
  function applyPinPaste(conn, plan) {
    if (!conn || !plan || !plan.ok) return 0;
    let n = 0;
    const byId = {};
    conn.pins.forEach((p) => { byId[p.id] = p; });
    plan.targets.forEach((t) => {
      if (t.action !== 'write') return;
      const p = byId[t.pinId];
      if (!p) return;
      p[plan.field] = t.next;
      n++;
    });
    return n;
  }

  function buildPinSection(state, conn) {
    const sig = HSchema.signalPins(conn);
    const sec = section(T('ui.insp.sec.pins'), { badge: String(sig.length) + (conn.shell.present ? ' + SH' : '') });

    sec.body.appendChild(pinCountField(state, conn, sig));

    /* Toplu kontak doldurma */
    const fillBtn = h('button', 'mini-btn', T('ui.insp.pin.fill'));
    fillBtn.type = 'button';
    fillBtn.title = T('ui.insp.pin.fill.title');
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
      if (window.HApp) HApp.toast(n ? T('ui.insp.pin.filled', { n: n }) : T('ui.insp.pin.noWired'), n ? null : 'warn');
    });
    sec.body.appendChild(fillBtn);
    sec.body.appendChild(buildPinPasteBlock(state, conn));

    const table = document.createElement('table');
    table.className = 'pin-table pin-table-wide';
    const thead = document.createElement('tr');
    [T('ui.insp.pin.col.pin'), T('ui.insp.pin.col.signal'), T('ui.insp.pin.col.contact'), ''].forEach((t) => {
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
        tdNum.title = T('ui.insp.pin.shellTitle');
      } else {
        const ni = document.createElement('input');
        ni.type = 'text'; ni.value = p.num; ni.className = 'pin-num-input';
        ni.addEventListener('input', () => { p.num = ni.value; onEdit('pin-num'); HDiagram.renderSvg(); });
        tdNum.appendChild(ni);
        if (p.group) tdNum.title = T('ui.insp.pin.groupTitle', { name: p.group });
      }

      /* Sinyal */
      const tdSig = document.createElement('td');
      const si = document.createElement('input');
      si.type = 'text'; si.value = p.signal || '';
      /* 'SHIELD' bir SİNYAL ADI kalıbıdır (kullanıcı verisi biçimi), çevrilmez. */
      si.placeholder = p.isShell ? 'SHIELD' : T('ui.insp.pin.sigPh');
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
          /* Akım null olabilir: kontak tablosuna doğrulanmamış akım değeriyle bir
           * boyut eklendiğinde (data/contacts.js bunu bilerek yapabiliyor) düz
           * birleştirme ipucuya "null A" yazardı — uydurma değerden beter, çünkü
           * hata gibi görünmez, veri gibi görünür. Bilinmiyorsa alan hiç yazılmaz. */
          const amp = HContacts.currentFor(p.contactSize);
          sel.title = HContacts.awgRangeLabel(p.contactSize) +
            (amp == null ? T('ui.insp.pin.contactNoAmp') : T('ui.insp.pin.contactAmp', { a: amp })) +
            (t.tool ? T('ui.insp.pin.contactTool', { tool: t.tool, pos: t.positioner }) : '');
        }
        if (awg && p.contactSize) {
          const compat = HContacts.isCompatible(p.contactSize, awg);
          if (compat === false) {
            sel.classList.add('mismatch');
            mismatches.push(T('ui.insp.pin.mismatchItem', { num: p.num, size: p.contactSize, awg: awg }));
          }
        }
        tdCon.appendChild(sel);
      }

      /* Durum */
      const tdSt = document.createElement('td');
      const used = HSchema.wiresAtPin(state, 'connector', conn.id, p.id).length;
      const dot = h('span', 'pin-state ' + (used ? 'used' : 'free'));
      dot.title = used ? T('ui.insp.pin.used', { n: used }) : T('ui.insp.pin.free');
      tdSt.appendChild(dot);

      tr.appendChild(tdNum); tr.appendChild(tdSig); tr.appendChild(tdCon); tr.appendChild(tdSt);
      table.appendChild(tr);
    });
    sec.body.appendChild(table);

    if (mismatches.length) {
      sec.body.appendChild(infoChip(T('ui.insp.pin.mismatch', { list: mismatches.join(', ') }), 'warn'));
    }
    sec.body.appendChild(h('div', 'fld-hint', T('ui.insp.pin.tableHint')));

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
    box.appendChild(headerBar(T('ui.insp.kind.terminal'), t.refDes, () => {
      HSchema.removeEntity(state, 'terminal', t.id);
      clearSelection();
      onChange('sil');
    }));

    const s1 = section(T('ui.insp.sec.def'));
    s1.body.appendChild(row(
      refDesField(state, t),
      field(T('ui.insp.f.signal'), textInput(t.signal, (v) => { t.signal = v; onEdit('signal'); HDiagram.renderSvg(); }))
    ));
    s1.body.appendChild(field(T('ui.insp.f.terminalType'), selectInput(localOpts(HSchema.TERMINAL_TYPES), t.type, (v) => { t.type = v; onChange('term-tip'); })));
    s1.body.appendChild(row(
      field(T('ui.insp.f.partNumber'), textInput(t.partNumber, (v) => { t.partNumber = v; onEdit('pn'); })),
      field(T('ui.insp.f.manufacturer'), textInput(t.manufacturer, (v) => { t.manufacturer = v; onEdit('mfr'); }))
    ));
    s1.body.appendChild(field(T('ui.insp.f.stockNo'), textInput(t.ehsimStockNo, (v) => { t.ehsimStockNo = v; onEdit('ehsim-stok'); }), ehsimHint()));
    box.appendChild(s1);

    const s2 = section(T('ui.insp.sec.mfgDetail'));
    const def = HSchema.TERMINAL_TYPES.find((x) => x.id === t.type);
    if (def && def.stud) {
      s2.body.appendChild(field(T('ui.insp.f.studSize'), textInput(t.studSize, (v) => { t.studSize = v; onEdit('stud'); }, T('ui.insp.ph.studSize'))));
    }
    s2.body.appendChild(row(
      field(T('ui.insp.f.awgRange'), textInput(t.awgRange, (v) => { t.awgRange = v; onEdit('awg'); }, T('ui.insp.ph.awgRange'))),
      field(T('ui.insp.f.insulation'), textInput(t.insulation, (v) => { t.insulation = v; onEdit('ins'); }, T('ui.insp.ph.insulation')))
    ));
    s2.body.appendChild(field(T('ui.insp.f.crimpTool'), textInput(t.crimpTool, (v) => { t.crimpTool = v; onEdit('tool'); }, T('ui.insp.ph.crimpTool'))));
    /* Kesim uzunluğu payı: pabucun namlusunda tüketilen boy. Doluysa proje
       düzeyindeki genel terminal payını EZER (parça bazlı veri daha doğrudur). */
    s2.body.appendChild(field(T('ui.insp.f.strip'),
      numInput(t.stripLengthMm == null ? '' : t.stripLengthMm, (v) => {
        t.stripLengthMm = v === '' ? null : (Number(v) || 0);
        onEdit('strip');
      }, { min: 0, step: 1 }),
      T('ui.insp.term.stripHint')));
    s2.body.appendChild(massField(t));
    s2.body.appendChild(field(T('ui.insp.f.note'), textArea(t.note, (v) => { t.note = v; onEdit('note'); })));
    box.appendChild(s2);
  }

  /* ================= Demet noktası ================= */

  function renderNode(state, n) {
    box.appendChild(headerBar(T('ui.insp.kind.node'), n.refDes, () => {
      HSchema.removeEntity(state, 'node', n.id);
      clearSelection();
      onChange('sil');
    }));

    const s1 = section(T('ui.insp.sec.def'));
    s1.body.appendChild(refDesField(state, n));
    s1.body.appendChild(field(T('ui.insp.f.nodeType'), selectInput(localOpts(HSchema.NODE_TYPES), n.type, (v) => { n.type = v; onChange('node-tip'); })));
    const wires = HSchema.wiresAtEntity(state, 'node', n.id);
    s1.body.appendChild(infoChip(T('ui.insp.node.wireCount', { n: wires.length }), 'info'));
    /* Demet noktasının da kütlesi olabilir: ek manşonu, lehimli manşon,
       topraklama pabucu ve civatası hafif değildir ve toplam ağırlığa girer. */
    s1.body.appendChild(massField(n));
    box.appendChild(s1);

    if (n.type === 'splice' || n.type === 'junction') {
      const s2 = section(T('ui.insp.sec.splice'));
      s2.body.appendChild(field(T('ui.insp.f.spliceMethod'), selectInput(localOpts(HSchema.SPLICE_METHODS), n.method, (v) => { n.method = v; onEdit('method'); })));
      s2.body.appendChild(row(
        field(T('ui.insp.f.splicePN'), textInput(n.partNumber, (v) => { n.partNumber = v; onEdit('pn'); }, T('ui.insp.ph.splicePN'))),
        field(T('ui.insp.f.sleevePN'), textInput(n.sleevePartNumber, (v) => { n.sleevePartNumber = v; onEdit('sleeve'); }))
      ));
      s2.body.appendChild(field(T('ui.insp.f.stockNo'), textInput(n.ehsimStockNo, (v) => { n.ehsimStockNo = v; onEdit('ehsim-stok'); }), ehsimHint()));
      box.appendChild(s2);
    }

    if (n.type === 'ground') {
      const s3 = section(T('ui.insp.sec.ground'));
      s3.body.appendChild(field(T('ui.insp.f.groundPN'), textInput(n.partNumber, (v) => { n.partNumber = v; onEdit('pn'); }, T('ui.insp.ph.groundPN'))));
      s3.body.appendChild(field(T('ui.insp.f.stockNo'), textInput(n.ehsimStockNo, (v) => { n.ehsimStockNo = v; onEdit('ehsim-stok'); }), ehsimHint()));
      s3.body.appendChild(infoChip(T('ui.insp.node.groundChip'), 'info'));
      box.appendChild(s3);
    }

    const s4 = section(T('ui.insp.f.note'), { collapsed: true });
    s4.body.appendChild(textArea(n.note, (v) => { n.note = v; onEdit('note'); }));
    box.appendChild(s4);
  }

  /* ================= Eleman ================= */

  function renderComponent(state, c) {
    box.appendChild(headerBar(T('ui.insp.kind.component'), c.refDes, () => {
      HSchema.removeEntity(state, 'component', c.id);
      clearSelection();
      onChange('sil');
    }));

    const s1 = section(T('ui.insp.sec.def'));
    s1.body.appendChild(row(
      refDesField(state, c),
      field(T('ui.insp.f.value'), textInput(c.value, (v) => { c.value = v; onEdit('value'); HDiagram.renderSvg(); }, T('ui.insp.ph.value')))
    ));
    s1.body.appendChild(field(T('ui.insp.f.compType'), selectInput(localOpts(HSchema.COMPONENT_TYPES), c.type, (v) => {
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
      field(T('ui.insp.f.partNumber'), textInput(c.partNumber, (v) => { c.partNumber = v; onEdit('pn'); })),
      field(T('ui.insp.f.manufacturer'), textInput(c.manufacturer, (v) => { c.manufacturer = v; onEdit('mfr'); }))
    ));
    s1.body.appendChild(field(T('ui.insp.f.stockNo'), textInput(c.ehsimStockNo, (v) => { c.ehsimStockNo = v; onEdit('ehsim-stok'); }), ehsimHint()));
    s1.body.appendChild(field(T('ui.insp.f.rating'), textInput(c.rating, (v) => { c.rating = v; onEdit('rating'); }, T('ui.insp.ph.rating'))));
    s1.body.appendChild(massField(c));
    const def = HSchema.COMPONENT_TYPES.find((t) => t.id === c.type);
    /* def.pins uç ADLARIDIR (A/K gibi) — çevrilmez. */
    if (def && def.polar) s1.body.appendChild(infoChip(T('ui.insp.comp.polar', { pins: def.pins.join(' → ') }), 'warn'));
    box.appendChild(s1);

    const s2 = section(T('ui.insp.sec.leads'));
    const table = document.createElement('table');
    table.className = 'pin-table';
    const thead = document.createElement('tr');
    [T('ui.insp.comp.col.lead'), T('ui.insp.pin.col.signal'), ''].forEach((t) => { const th = document.createElement('th'); th.textContent = t; thead.appendChild(th); });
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
      dot.title = used ? T('ui.insp.pin.used', { n: used }) : T('ui.insp.comp.notConnected');
      td3.appendChild(dot);
      tr.appendChild(td1); tr.appendChild(td2); tr.appendChild(td3);
      table.appendChild(tr);
    });
    s2.body.appendChild(table);
    box.appendChild(s2);

    const s3 = section(T('ui.insp.f.note'), { collapsed: true });
    s3.body.appendChild(textArea(c.note, (v) => { c.note = v; onEdit('note'); }));
    box.appendChild(s3);
  }

  /* ================= Kablo ================= */

  function renderWire(state, w) {
    box.appendChild(headerBar(T('ui.insp.kind.wire'), HSchema.computeWireLabel(state, w), () => {
      HSchema.removeWire(state, w.id);
      clearSelection();
      onChange('sil');
    }));

    const a = HSchema.endpointInfo(state, w.endA);
    const b = HSchema.endpointInfo(state, w.endB);

    const s0 = section(T('ui.insp.sec.connection'));
    const route = h('div', 'wire-route');
    route.appendChild(h('span', 'route-end', a.label));
    route.appendChild(h('span', 'route-arrow', '→'));
    route.appendChild(h('span', 'route-end', b.label));
    s0.body.appendChild(route);

    const swapBtn = h('button', 'mini-btn', T('ui.insp.wire.swap'));
    swapBtn.type = 'button';
    swapBtn.addEventListener('click', () => {
      const t = w.endA; w.endA = w.endB; w.endB = t;
      onChange('uc-degistir');
    });
    s0.body.appendChild(swapBtn);

    s0.body.appendChild(infoChip(T('ui.insp.wire.label', { label: HSchema.computeWireLabel(state, w) }), 'computed'));
    s0.body.appendChild(checkRow(T('ui.insp.chk.labelOverride'), w.labelOverride, (v) => {
      w.labelOverride = v;
      if (v && !w.label) w.label = HSchema.computeWireLabel(state, w);
      onChange('label-mode');
    }));
    if (w.labelOverride) {
      s0.body.appendChild(field(T('ui.insp.f.customLabel'), textInput(w.label, (v) => { w.label = v; onEdit('label'); HDiagram.renderSvg(); })));
    }
    box.appendChild(s0);

    /* -- Elektriksel --
     *
     * Bu bölümün TAMAMI core/wirerules.js kural katmanına bağlıdır: hangi alan
     * geçerli, hangisi türetildiği için kilitli, hangisi bu tipte anlamsız
     * olduğu için hiç gösterilmiyor — kararı orası verir, burası yalnızca
     * uygular. Böylece "tek damara bükümlü çift demek" gibi çelişkili
     * birleşimler ARAYÜZDE HİÇ SUNULMAZ.
     *
     * Kural dosyası yüklenmemişse (index.html'de script sırası eksikse) eski
     * serbest davranışa düşülür; denetçi çökmez. */
    const s1 = section(T('ui.insp.sec.wireProps'));
    const WR = window.HWireRules || null;
    const FS = WR ? WR.fieldStates(state, w) : null;
    const fmode = (id) => (FS && FS[id] ? FS[id].mode : 'edit');
    const fwhy = (id) => (FS && FS[id] ? FS[id].reason : '');
    const fhint = (id) => (FS && FS[id] ? (FS[id].hint || FS[id].reason) : '');

    /* Kural katmanı bir alanı düzelttiğinde ne olduğunu kullanıcıya bildirir. */
    const reportChanges = (changes) => {
      if (!changes || !changes.length) return;
      toast(changes.map((c) => c.tr).join(' '), 'warn');
    };
    const normalizeNow = (tag) => {
      const res = WR ? WR.normalize(state, w) : { changes: [] };
      onChange(tag);
      reportChanges(res.changes);
    };

    /* --- Hazır kabloya bağlama ---
     * Bir damar, projedeki çok damarlı bir kablonun belirli bir damarı olabilir.
     * Bağlandığında tip, renk ve kesit o kayıttan gelir; elle girilenler kilitlenir. */
    const cables = state.cables || [];
    if (cables.length) {
      const cabOpts = [{ id: '', tr: T('ui.insp.opt.standalone') }].concat(
        cables.map((c) => ({ id: c.id, tr: c.refDes + ' · ' + (c.partNumber || labelIn(HSchema.CABLE_TYPES, c.type)) })));
      s1.body.appendChild(field(T('ui.insp.f.ownerCable'), selectInput(cabOpts, w.cableId || '', (v) => {
        w.cableId = v || null;
        w.conductorId = null;
        normalizeNow('kablo-ata');
      }), fhint('cableId')));

      const cab = w.cableId ? HSchema.findCable(state, w.cableId) : null;
      if (cab && fmode('conductorId') !== 'hidden') {
        /* Damar numarası, renk kodu ve işlev adı KATALOG VERİSİDİR. */
        const condOpts = [{ id: '', tr: T('ui.insp.opt.pickConductor') }].concat(
          cab.conductors.map((cd) => ({
            id: cd.id,
            tr: (cd.isShield ? T('ui.insp.wire.shieldCond') : T('ui.insp.wire.condN', { n: cd.num })) +
              (cd.awg ? ' · AWG' + cd.awg : '') +
              (HColors.codeLabel(cd.color) ? ' · ' + HColors.codeLabel(cd.color) : '') +
              (cd.fn ? ' · ' + cd.fn : '')
          })));
        s1.body.appendChild(field(T('ui.insp.f.conductor'), selectInput(condOpts, w.conductorId || '', (v) => {
          w.conductorId = v || null;
          normalizeNow('damar-ata');
        }), fwhy('conductorId')));
        /* Kablo kaydının kendi stok numarası: çok damarlı kabloda sipariş
           edilen malzeme kablonun tamamıdır, tek tek damarlar değil. */
        s1.body.appendChild(field(T('ui.insp.f.cableStock', { ref: cab.refDes }),
          textInput(cab.ehsimStockNo, (v) => { cab.ehsimStockNo = v; onEdit('kablo-stok'); }),
          T('ui.insp.f.cableStock.hint')));
      }
    }

    /* --- Kablo tipi ---
     * Kabloya bağlı damarda tip KİLİTLİDİR (kablo kaydından gelir); bağımsız
     * damarda yalnızca TEK İLETKENLİ tipler seçilebilir, çok iletkenli tipler
     * gerekçesiyle birlikte kilitli olarak listede kalır. */
    if (fmode('cableType') === 'derived') {
      s1.body.appendChild(field(T('ui.insp.f.cableType'),
        lockedInput(labelIn(HSchema.CABLE_TYPES, w.cableType), fwhy('cableType')),
        fwhy('cableType')));
    } else if (WR) {
      /* ETİKET ŞEMADAN OKUNUR, kural katmanından değil.
       *
       * HWireRules.typeOptions() kendi TYPE_RULES tablosundaki `tr` alanını
       * döndürüyor ve o tablo yalnızca Türkçedir (core/wirerules.js dil
       * desteğine hiç girmedi). Doğrudan kullanılınca açılır liste İngilizce
       * arayüzde de Türkçe kalıyordu.
       *
       * Kimlikler HSchema.CABLE_TYPES ile birebir aynı ('single', 'coax', …),
       * o yüzden etiket oradan alınıyor — aynı gerçeğin iki tablodaki iki
       * kopyasından, `en` alanı OLANI kazanır. Kimlik bulunamazsa labelIn
       * yedek olarak kimliği döndürür; o durumda kural katmanının kendi
       * metnine düşülür ki liste boş görünmesin.
       *
       * `reason` (neden seçilemez) hâlâ kural katmanından ve Türkçe geliyor —
       * core/wirerules.js çevrilene kadar öyle kalacak. */
      const opts = WR.typeOptions(state, w).map((o) => ({
        id: o.id,
        tr: labelIn(HSchema.CABLE_TYPES, o.id) || o.tr,
        disabled: !o.allowed,
        title: o.reason
      }));
      s1.body.appendChild(field(T('ui.insp.f.cableType'), selectLimited(opts, w.cableType, (v) => {
        const res = WR.applyType(state, w, v);
        if (!res.ok) { toast(res.reason, 'warn'); onChange('kablo-tipi'); return; }
        onChange('kablo-tipi');
        reportChanges(res.changes);
      }), WR.describe(w.cableType)));
    } else {
      s1.body.appendChild(field(T('ui.insp.f.cableType'), selectInput(localOpts(HSchema.CABLE_TYPES), w.cableType, (v) => {
        w.cableType = v;
        onChange('kablo-tipi');
      })));
    }

    /* --- Kesit ve uzunluk --- */
    const awgNode = fmode('awg') === 'derived'
      ? lockedInput(w.cableId && HSchema.wireAwg(state, w) ? 'AWG ' + HSchema.wireAwg(state, w) : '—', fwhy('awg'))
      : selectInput(HSchema.AWG_OPTIONS, w.awg, (v) => { w.awg = v; onEdit('awg'); HDiagram.renderSvg(); });
    s1.body.appendChild(field(T('ui.insp.f.awg'), awgNode, fmode('awg') === 'derived' ? fwhy('awg') : null));
    /* Uzunluk ARTIK ayrı bir bölümdedir (bkz. buildWireLengthSection): boy
       telin değil, telin geçtiği demet parçasının özelliğidir. */

    /* AWG'ye uygun kontak boyutu önerisi */
    const sugSize = HContacts.suggestSize(HSchema.wireAwg(state, w));
    if (sugSize) {
      const tool = HContacts.toolFor(sugSize);
      s1.body.appendChild(infoChip(T('ui.insp.wire.suggestContact', {
        awg: HSchema.wireAwg(state, w), size: sugSize, a: HContacts.currentFor(sugSize),
        tool: tool.tool ? T('ui.insp.wire.suggestTool', { tool: tool.tool }) : ''
      }), 'info'));
    }

    /* --- Renk ---
     * Katalogdan gelen damarda renk damardan gelir ve KİLİTLİDİR; koaksiyelde
     * alanın anlamı iç iletken değil dış kılıf rengidir (ipucu kural katmanından). */
    if (fmode('color') === 'derived') {
      s1.body.appendChild(field(T('ui.insp.f.color'), colorReadonly(HSchema.wireColor(state, w), fwhy('color')), fwhy('color')));
    } else {
      s1.body.appendChild(field(T('ui.insp.f.color'), colorPicker(w.color, () => { onEdit('renk'); HDiagram.renderSvg(); }), fhint('color') || null));
    }

    /* --- Sipariş alanları: kabloya bağlı damarda malzeme kablonun tamamıdır --- */
    if (fmode('partNumber') === 'derived') {
      s1.body.appendChild(field(T('ui.insp.f.cablePN'),
        lockedInput((FS.partNumber.value || T('ui.insp.wire.pnUndefined')), fwhy('partNumber')), fwhy('partNumber')));
    } else {
      s1.body.appendChild(field(T('ui.insp.f.cablePN'), textInput(w.partNumber, (v) => { w.partNumber = v; onEdit('pn'); }, T('ui.insp.ph.cablePN'))));
      s1.body.appendChild(field(T('ui.insp.f.stockNo'), textInput(w.ehsimStockNo, (v) => { w.ehsimStockNo = v; onEdit('ehsim-stok'); }), ehsimHint()));
    }

    /* Birim kütle: parça numarasının HEMEN ALTINDA duruyor çünkü katalog
       cevabını o alan belirler — kullanıcı parça numarasını yazıp katalogun ne
       dediğini gördükten sonra kendi ölçümünü girer. Ayrı bir "Kütle" bölümüne
       koymak, alanı sorunun sorulduğu yerden koparırdı. */
    const wmField = wireMassPerMField(state, w);
    if (wmField) s1.body.appendChild(wmField);

    /* --- Ekran ---
     * Ekran ARTIK ELLE İŞARETLENMEZ: kablo tipinden, bağlı kablo kaydından,
     * damarın ekran teli olmasından ya da ortak ekranlı grup üyeliğinden
     * TÜRETİLİR. "Ekransız kabloya ekran demek" bu yüzden mümkün değil.
     * Ekranı açıp kapatmak = eş kablo tipine geçmek (ör. Tek Damar <-> Ekranlı
     * Tek Damar); karşılığı olmayan yapılarda (koaksiyel, ribbon) geçiş yoktur. */
    if (WR) {
      const shielded = !!FS.shielded.value;
      s1.body.appendChild(infoChip(T(shielded ? 'ui.insp.wire.shielded' : 'ui.insp.wire.unshielded') + fwhy('shielded'),
        shielded ? 'info' : 'computed'));
      const sw = WR.shieldToggleTarget(state, w);
      if (sw.ok) {
        s1.body.appendChild(miniButton(
          T(shielded ? 'ui.insp.wire.shieldOff' : 'ui.insp.wire.shieldOn',
            { type: labelIn(HSchema.CABLE_TYPES, sw.typeId) }),
          () => {
            const res = WR.applyType(state, w, sw.typeId);
            if (!res.ok) { toast(res.reason, 'warn'); return; }
            onChange('ekran');
            reportChanges(res.changes);
          }, { title: T('ui.insp.wire.shieldBtn.title') }));
      } else {
        s1.body.appendChild(h('div', 'fld-hint', sw.reason));
      }
      /* Ekran sonlandırma: ekransız damarda ANLAMSIZ olduğu için hiç çizilmez. */
      if (fmode('shieldTermination') !== 'hidden') {
        s1.body.appendChild(field(T('ui.insp.f.shieldTerm'),
          textInput(w.shieldTermination || '', (v) => { w.shieldTermination = v; onEdit('ekran-son'); },
            T('ui.insp.ph.shieldTerm')),
          fhint('shieldTermination')));
      }
    } else {
      s1.body.appendChild(checkRow(T('ui.insp.chk.shieldedOld'), w.shielded, (v) => { w.shielded = v; onChange('ekran'); }));
    }

    /* --- Tutarlılık raporu ---
     * Eski projelerden gelen geçersiz birleşimler açılışta SESSİZCE
     * DÜZELTİLMEZ (bkz. core/wirerules.js karar notu); burada bildirilir ve
     * düzeltme kullanıcının açık isteğiyle yapılır. */
    if (WR) {
      const val = WR.validate(state, w);
      val.issues.forEach((iss) => {
        s1.body.appendChild(infoChip(
          (iss.severity === 'error' ? '✖ ' : '⚠ ') + iss.fieldTr + ': ' + iss.tr +
          (iss.fix ? ' → ' + iss.fix : ''),
          iss.severity === 'error' ? 'warn' : 'info'));
      });
      if (val.issues.length) {
        s1.body.appendChild(miniButton(T('ui.insp.wire.fix'), () => {
          const res = WR.normalize(state, w);
          onChange('kablo-tutarla');
          if (res.changes.length) reportChanges(res.changes);
          else toast(T('ui.insp.wire.noAutoFix'), 'warn');
        }, { title: T('ui.insp.wire.fix.title') }));
      }
    }
    box.appendChild(s1);

    /* -- Uzunluk ve demet parçaları -- */
    box.appendChild(buildWireLengthSection(state, w));

    /* -- Damar grubu (eski "Bükümlü (twisted)" onay kutusunun yerine) -- */
    box.appendChild(buildWireGroupSection(state, w));

    /* -- Koruma ve etiket -- */
    const s2 = section(T('ui.insp.sec.protection'), { collapsed: true });
    s2.body.appendChild(field(T('ui.insp.f.sleeveType'), selectInput(localOpts(HSchema.SLEEVE_TYPES), w.sleeveType, (v) => { w.sleeveType = v; onChange('kilif'); })));
    s2.body.appendChild(field(T('ui.insp.f.markerWire'), textInput(w.markerText, (v) => { w.markerText = v; onEdit('marker'); })));
    box.appendChild(s2);

    /* -- Elektriksel yük -- */
    const s3 = section(T('ui.insp.sec.load'), { collapsed: true });
    s3.body.appendChild(row(
      field(T('ui.insp.f.currentA'), numInput(w.currentA, (v) => { w.currentA = v; onEdit('akim'); }, { step: 0.1 })),
      field(T('ui.insp.f.voltageV'), numInput(w.voltageV, (v) => { w.voltageV = v; onEdit('gerilim'); }))
    ));
    const cap = ampacity(HSchema.wireAwg(state, w));
    if (cap) {
      const load = Number(w.currentA);
      const cls = load && load > cap ? 'warn' : 'info';
      s3.body.appendChild(infoChip(T('ui.insp.wire.ampacity', {
        awg: HSchema.wireAwg(state, w), cap: cap,
        load: load ? T('ui.insp.wire.ampacityLoad', { a: load }) : ''
      }), cls));
    }
    box.appendChild(s3);

    const s4 = section(T('ui.insp.sec.assemblyNote'), { collapsed: true });
    s4.body.appendChild(textArea(w.notes, (v) => { w.notes = v; onEdit('note'); }, T('ui.insp.ph.assemblyNote')));
    box.appendChild(s4);
  }

  /* ================= Uzunluk ve demet parçaları =================
   *
   * Boy, telin değil DEMET PARÇASININ özelliğidir: J1–BP1 arası 260 mm ise
   * oradan geçen bütün teller o boyu paylaşır. Bu bölüm iki kipi de sunar:
   *
   *   Elle    (manual)  — eski davranış, hiç değişmedi. VARSAYILAN budur;
   *                       mevcut projelerin girilmiş boyları olduğu gibi kalır.
   *   Parça   (segment) — boy, telin geçtiği parçaların toplamıdır.
   *
   * Kip değişimi ve parça üretimi KULLANICI EYLEMİDİR; açılışta hiçbir
   * dönüşüm yapılmaz (bkz. core/schema.js karar notu ve CHANGELOG [2.11.0]).
   */

  /* Bir parça ucunun kısa adı (J1 / BP1 / SP2…). */
  function refShortLabel(state, ref) {
    if (!ref) return '?';
    const e = HSchema.findEntity(state, ref.kind, ref.refId);
    return e && e.refDes ? e.refDes : '?';
  }

  function segStepTitle(state, step) {
    return refShortLabel(state, step.fromRef) + ' — ' + refShortLabel(state, step.toRef);
  }

  /* Telin geçtiği parçaların çizelgesi. Buradaki boy düzenlemesi PARÇAYA
     yazılır; aynı parçadan geçen bütün tellerin boyu birlikte değişir. */
  function segmentTable(state, w, path) {
    const table = document.createElement('table');
    table.className = 'pin-table';
    const thead = document.createElement('tr');
    [T('ui.insp.x.segment'), T('ui.insp.x.between'), 'Boy (mm)', T('ui.insp.x.shared')].forEach((t) => {
      const th = document.createElement('th'); th.textContent = t; thead.appendChild(th);
    });
    table.appendChild(thead);

    path.forEach((step) => {
      const tr = document.createElement('tr');
      const tdRef = document.createElement('td');
      tdRef.textContent = step.segment ? step.segment.refDes : T('ui.insp.x.undef');
      const tdBetween = document.createElement('td');
      tdBetween.textContent = segStepTitle(state, step);
      const tdLen = document.createElement('td');
      if (step.segment) {
        const inp = numInput(step.segment.lengthMm, (v) => {
          step.segment.lengthMm = Number(v) || 0;
          /* Parça boyu değişti: ondan beslenen BÜTÜN tellerin boyu tazelenir. */
          HSchema.syncWireLengths(state);
          onEdit('parca-boy');
          if (window.HDiagram && HDiagram.renderSvg) HDiagram.renderSvg();
        }, { min: 0, step: 5 });
        tdLen.appendChild(inp);
      } else {
        tdLen.textContent = '—';
      }
      const tdShare = document.createElement('td');
      tdShare.textContent = step.segment
        ? String(HSchema.wiresOnSegment(state, step.segment).length) + ' tel'
        : '—';
      tr.appendChild(tdRef); tr.appendChild(tdBetween); tr.appendChild(tdLen); tr.appendChild(tdShare);
      table.appendChild(tr);
    });
    return table;
  }

  /* Ara nokta (route) düzenleyici: telin hangi demet noktalarından geçtiği.
     Uçlar burada yer almaz; yalnızca ARADAKİ noktalar sıralanır. */
  function routeEditor(state, w) {
    const wrap = h('div', 'route-editor');
    const route = Array.isArray(w.route) ? w.route : (w.route = []);

    const commit = (tag) => {
      HSchema.refreshWireLength(state, w);
      onChange(tag);
    };

    route.forEach((id, idx) => {
      const e = HSchema.findEntity(state, 'node', id) ||
        HSchema.findEntity(state, 'connector', id) ||
        HSchema.findEntity(state, 'terminal', id) ||
        HSchema.findEntity(state, 'component', id);
      const line = h('div', 'chk-row');
      line.appendChild(h('span', null, (idx + 1) + '. ' + (e ? e.refDes : T('ui.insp.x.missingItem'))));
      if (idx > 0) {
        line.appendChild(miniButton('↑', () => {
          const t = route[idx - 1]; route[idx - 1] = route[idx]; route[idx] = t;
          commit('ara-nokta-sirala');
        }, { title: T('ui.insp.x.moveUp') }));
      }
      line.appendChild(miniButton('✕', () => {
        w.route = route.filter((x, i) => i !== idx);
        commit('ara-nokta-sil');
      }, { title: T('ui.insp.x.removeVia') }));
      wrap.appendChild(line);
    });

    const endIds = [w.endA && w.endA.refId, w.endB && w.endB.refId];
    const candidates = (state.nodes || []).filter((n) => endIds.indexOf(n.id) < 0 && route.indexOf(n.id) < 0);
    const opts = [{ id: '', tr: '— ara nokta ekle —' }].concat(
      candidates.map((n) => ({ id: n.id, tr: n.refDes + ' · ' + HSchema.labelOf(HSchema.NODE_TYPES, n.type) })));
    wrap.appendChild(selectInput(opts, '', (v) => {
      if (!v) return;
      route.push(v);
      commit('ara-nokta-ekle');
    }));
    return wrap;
  }

  function buildWireLengthSection(state, w) {
    const segMode = HSchema.isSegmentMode(w);
    const path = HSchema.wireSegmentPath(state, w);
    const sum = HSchema.segmentLengthSum(state, w);
    const sec = section('Uzunluk', { badge: segMode ? T('ui.insp.x.segBadge') : 'ELLE' });

    sec.body.appendChild(field(T('ui.insp.len.source'), selectInput([
      { id: 'manual', tr: 'Elle girilen boy' },
      { id: 'segment', tr: T('ui.insp.len.deriveFromSeg') }
    ], segMode ? 'segment' : 'manual', (v) => {
      const res = HSchema.setWireLengthMode(state, w, v);
      onChange('uzunluk-kip');
      if (res.reason) toast(res.reason, 'warn');
      else if (v === 'segment') toast(T('ui.insp.len.derivedPrefix') + res.derivedMm + ' mm.');
    }), T('ui.insp.len.why1') +
      T('ui.insp.len.why2')));

    if (segMode) {
      sec.body.appendChild(field('Uzunluk (mm)',
        lockedInput(w.lengthMm, T('ui.insp.len.derivedHint')),
        sum != null
          ? T('ui.insp.len.passesPrefix') + path.length + T('ui.insp.len.segSumSuffix')
          : T('ui.insp.len.sumFailed')));
    } else {
      sec.body.appendChild(field('Uzunluk (mm)', numInput(w.lengthMm, (v) => {
        w.lengthMm = Number(v) || 0;
        onEdit('uzunluk');
        if (window.HDiagram && HDiagram.renderSvg) HDiagram.renderSvg();
      })));
    }

    /* --- Takım uzunluğu ---
     * Hazır kablaj takımında tüm damarlar aynı kablodan çıkar ve aynı boyda
     * kesilir. Damarları tek tek girmemek için buradan hepsi birlikte
     * değiştirilir; değer kablo kaydına da (cable.lengthMm) yazılır.
     * numCommit kullanılır: her tuş vuruşunda değil, Enter / odak kaybında uygulanır. */
    const asmCable = w.cableId ? HSchema.findCable(state, w.cableId) : null;
    if (asmCable && !segMode) {
      const sibs = state.wires.filter((x) => x.cableId === asmCable.id);
      if (sibs.length > 1) {
        const lens = sibs.map((x) => Number(x.lengthMm) || 0);
        const uniform = lens.every((v) => v === lens[0]);
        sec.body.appendChild(field(T('ui.insp.len.assyLen'),
          numCommit(uniform ? lens[0] : '', (v) => {
            const n = Number(v);
            if (!(n > 0)) return;
            if (window.HCables && HCables.setAssemblyLength) HCables.setAssemblyLength(state, asmCable.id, n);
            else { sibs.forEach((x) => { x.lengthMm = Math.round(n); }); asmCable.lengthMm = Math.round(n); }
            onChange('takim-uzunluk');
          }, { min: 1, step: 10 }),
          asmCable.refDes + ' kablosundaki ' + sibs.length + T('ui.insp.len.allCores') +
          (uniform ? '' : T('ui.insp.len.coresDiffer'))));
      }
    }

    /* --- Geçtiği demet parçaları --- */
    if (path.length) {
      sec.body.appendChild(h('div', 'fld-hint',
        'Telin yolu: ' + [refShortLabel(state, HSchema.wirePathRefs(state, w)[0])]
          .concat(path.map((st) => refShortLabel(state, st.toRef))).join(' → ')));
      sec.body.appendChild(segmentTable(state, w, path));
      sec.body.appendChild(h('div', 'fld-hint',
        T('ui.insp.len.writesToSeg')));
    }

    const missing = path.filter((st) => !st.segment).length;
    if (missing) {
      sec.body.appendChild(miniButton(T('ui.insp.len.buildSegs'), () => {
        const rep = HSchema.syncSegments(state);
        HSchema.syncWireLengths(state);
        onChange('parca-uret');
        toast(rep.created.length + T('ui.insp.len.segsCreated') +
          T('ui.insp.len.multiZero'), rep.created.length ? null : 'warn');
      }, { title: T('ui.insp.len.buildAllHint') }));
    }

    /* --- Ara noktalar (route) --- */
    if ((state.nodes || []).length) {
      const rsec = h('div', 'route-block');
      rsec.appendChild(h('div', 'fld-hint',
        T('ui.insp.len.viaHint1') +
        T('ui.insp.len.viaHint2')));
      rsec.appendChild(routeEditor(state, w));
      sec.body.appendChild(field(T('ui.insp.len.viaPoints'), rsec));
    }

    /* --- Tutarlılık (DENETÇİ raporu; DRC'ye girmez) --- */
    HSchema.lengthIssues(state, w).forEach((iss) => {
      sec.body.appendChild(infoChip('⚠ ' + iss.tr, 'warn'));
    });

    /* --- Kesim boyu önizlemesi ---
     * core/cutlength.js yüklü değilse bölüm sessizce atlanır (index.html
     * script satırı başka bir dosyanın sorumluluğunda). */
    if (window.HCutLength && HCutLength.forWire) {
      const cut = HCutLength.forWire(state, w, null);
      if (cut.cutMm !== null) {
        sec.body.appendChild(infoChip(
          '✂ Kesim boyu: ' + cut.cutMm + T('ui.insp.len.cutRoute') + cut.routeMm +
          T('ui.insp.len.cutEnds') + cut.allowanceMm +
          (cut.serviceApplied ? T('ui.insp.len.cutService') + cut.serviceMm : T('ui.insp.len.cutNoService')),
          'computed'));
      } else {
        sec.body.appendChild(infoChip(
          T('ui.insp.len.cutFailed') + (cut.missing.join(' ') || 'eksik veri.'), 'info'));
      }
      sec.body.appendChild(h('div', 'fld-hint',
        T('ui.insp.len.allowanceHint')));
    }

    return sec;
  }

  /* ================= Damar grupları (bükümlü çift / üçlü / demet) =================
   *
   * Bükümlülük tek bir kablonun onay kutusu DEĞİLDİR: en az iki damarın birbirine
   * sarılmasıyla oluşan bir ilişkidir. Bu yüzden büküm burada grup üzerinden
   * yönetilir; kullanıcı tek bir kabloyu "bükümlü" işaretlemeye zorlanmaz.
   */

  /* Grup düğmelerinin metni sözlükten okunur; anahtar GRUP TÜRÜNÜN KİMLİĞİDİR
     (core/schema.js WIRE_GROUP_TYPES). Tanınmayan bir tür için sözlükte
     anahtar yoksa aşağıdaki genel kalıp devreye girer. */
  const GROUP_BTN_IDS = ['twisted-pair', 'twisted-triple', 'twisted-quad', 'bundle', 'shielded-group'];

  function groupButtonLabel(typeId) {
    if (GROUP_BTN_IDS.indexOf(typeId) >= 0) return T('ui.insp.grp.' + typeId);
    return T('ui.insp.grp.makeGeneric', { name: groupTypeName(typeId) });
  }

  function groupTypeName(type) {
    const def = HSchema.wireGroupType(type);
    if (!def) return type || T('ui.insp.grp.fallbackName');
    /* Tür adı ÇEKİRDEKTEN dilli okunur; parantezli açıklama düğme metnine
       sığmadığı için kırpılır. */
    return labelIn(HSchema.WIRE_GROUP_TYPES, def.id).split(' (')[0];
  }

  /* Bir kablonun kısa künyesi: net adı · AWG · renk */
  function wireBrief(state, w) {
    const parts = [HSchema.computeWireLabel(state, w)];
    const awg = HSchema.wireAwg(state, w);
    if (awg) parts.push('AWG' + awg);
    const col = HColors.trLabel(HSchema.wireColor(state, w));
    if (col) parts.push(col);
    return parts.join(' · ');
  }

  /* Seçili / üye kabloları listeleyen tablo */
  function wireListTable(state, wires, highlightId) {
    const table = document.createElement('table');
    table.className = 'pin-table';
    const thead = document.createElement('tr');
    [T('ui.insp.x.connection'), 'AWG', 'Renk'].forEach((t) => {
      const th = document.createElement('th'); th.textContent = t; thead.appendChild(th);
    });
    table.appendChild(thead);
    wires.forEach((w) => {
      const tr = document.createElement('tr');
      if (highlightId && w.id === highlightId) tr.classList.add('focus-row');
      const td1 = document.createElement('td');
      td1.textContent = HSchema.computeWireLabel(state, w) + (highlightId && w.id === highlightId ? '  (bu kablo)' : '');
      const td2 = document.createElement('td');
      td2.textContent = HSchema.wireAwg(state, w) || '—';
      const td3 = document.createElement('td');
      td3.textContent = HColors.trLabel(HSchema.wireColor(state, w)) || '—';
      tr.appendChild(td1); tr.appendChild(td2); tr.appendChild(td3);
      table.appendChild(tr);
    });
    return table;
  }

  /* Grup değişince üyelerin türetilen alanlarını (ekran / büküm / büküm adımı)
     kural katmanına göre tazeler. Kural dosyası yoksa hiçbir şey yapmaz. */
  function syncGroupMemberRules(state, group) {
    if (!window.HWireRules || !group) return [];
    const changes = [];
    (group.wireIds || []).forEach((id) => {
      const w = HSchema.findWire(state, id);
      if (!w) return;
      changes.push.apply(changes, HWireRules.normalize(state, w).changes);
    });
    return changes;
  }

  /* Grup küçülünce ne olduğunu kullanıcıya bildirir */
  function reportShrink(res, refDes) {
    if (res === 'silindi') toast(refDes + T('ui.insp.grp.removedSingle'), 'warn');
    else if (res === 'demete-dusuruldu') toast(refDes + T('ui.insp.grp.demotedBundle'), 'warn');
    else toast(T('ui.insp.grp.detached'));
  }

  /* -- Tek kablo görünümündeki grup bölümü -- */
  function buildWireGroupSection(state, w) {
    const groups = HSchema.groupsOfWire(state, w.id);
    const sec = section(T('ui.insp.grp.title'), { badge: groups.length ? String(groups.length) : 'YOK' });

    if (!groups.length) {
      sec.body.appendChild(infoChip(
        T('ui.insp.grp.noneHint1') +
        T('ui.insp.grp.noneHint2'), 'info'));
      if (w.twisted) {
        /* Eski projeler: wire.twisted true ama eş damar tanımlı değil — bozmuyoruz, bilgi veriyoruz. */
        sec.body.appendChild(infoChip(
          T('ui.insp.grp.legacy1') +
          T('ui.insp.grp.legacy2'), 'warn'));
        sec.body.appendChild(field(T('ui.insp.grp.twistPerM'), textInput(w.twistPerMeter, (v) => {
          w.twistPerMeter = v; onEdit('twist');
        }, T('ui.insp.grp.pitchPh'))));
        sec.body.appendChild(miniButton(T('ui.insp.grp.clearLegacy'), () => {
          w.twisted = false;
          onChange('bukum-temizle');
        }, { title: T('ui.insp.grp.clearLegacyHint') }));
      }
      return sec;
    }

    groups.forEach((g) => {
      const card = h('div', 'group-card');
      const head = h('div', 'group-card-head');
      head.appendChild(h('span', null, HSchema.wireGroupLabel(state, g)));
      const del = h('button', 'row-del-btn', '✕');
      del.type = 'button';
      del.title = T('ui.insp.grp.dissolve');
      del.addEventListener('click', () => {
        HSchema.removeWireGroup(state, g.id);
        onChange('grup-coz');
        toast(g.refDes + T('ui.insp.grp.dissolved'));
      });
      head.appendChild(del);
      card.appendChild(head);

      const members = (g.wireIds || []).map((id) => HSchema.findWire(state, id)).filter(Boolean);
      card.appendChild(wireListTable(state, members, w.id));

      if (HSchema.isTwistedGroupType(g.type)) {
        card.appendChild(field(T('ui.insp.grp.twistPerMGroup'), textInput(g.twistPerMeter, (v) => {
          g.twistPerMeter = v;
          HSchema.syncWireGroupMembers(state, g);
          onEdit('grup-twist');
        }, T('ui.insp.grp.pitchPh')), T('ui.insp.grp.appliesAll')));
      }
      /* Ortak ekran açılıp kapandığında üyelerin TÜRETİLEN ekran bayrağı da
         tazelenir; yoksa grup ekranlı olurken damarlar "ekransız" kalırdı. */
      card.appendChild(checkRow(T('ui.insp.grp.sharedShield'), g.shielded, (v) => {
        g.shielded = v;
        syncGroupMemberRules(state, g);
        onChange('grup-ekran');
      }));
      if (g.shielded) {
        card.appendChild(field(T('ui.insp.grp.shieldTerm'), textInput(g.shieldTermination, (v) => {
          g.shieldTermination = v; onEdit('grup-ekran-son');
        }, T('ui.insp.grp.shieldTermPh'))));
      }
      card.appendChild(field('Grup Notu', textInput(g.note, (v) => { g.note = v; onEdit('grup-not'); })));

      card.appendChild(miniButton(T('ui.insp.grp.detachBtn'), () => {
        const ref = g.refDes;
        const res = HSchema.removeWireFromGroup(state, g.id, w.id);
        onChange('gruptan-cikar');
        reportShrink(res, ref);
      }, { title: T('ui.insp.grp.detachHint') }));

      const val = HSchema.validateWireGroup(state, g);
      if (!val.ok) card.appendChild(infoChip(T('ui.insp.grp.warnPrefix') + val.errors.join(' · '), 'warn'));

      sec.body.appendChild(card);
    });
    return sec;
  }

  /* -- Çoklu kablo seçimi: grup oluşturma -- */
  function buildGroupCreateSection(state, wires) {
    const ids = wires.map((w) => w.id);
    const sec = section(T('ui.insp.grp.create'), { badge: String(wires.length) });

    sec.body.appendChild(field(T('ui.insp.grp.pitch'), textInput(pendingTwist, (v) => { pendingTwist = v; }),
      T('ui.insp.grp.pitchHint')));

    HSchema.WIRE_GROUP_TYPES.forEach((def) => {
      const probe = { id: '__yeni__', type: def.id, wireIds: ids };
      const val = HSchema.validateWireGroup(state, probe);
      /* GROUP_BTN_LABELS sabiti v2.15.0'da SİLİNDİ ama çağrı yeri kaldı:
       * dil dönüşümünü yapan ajan etiketleri sözlüğe taşımak için sabiti
       * kaldırdı, çağrıyı güncelleyemeden kesildi. Sonuç, ÇOKLU KABLO
       * seçiminde denetçinin ReferenceError ile çökmesiydi — v2.15.0 ve
       * v2.16.0'da yayımlanan gerçek bir kusur.
       *
       * Etiket artık doğrudan sözlükten okunuyor; ara sabit geri konmadı,
       * çünkü aynı metnin iki yerde (sabit + sözlük) durması tam olarak bu
       * kopukluğu üreten şeydi. Tanımsız tipte groupTypeName'e düşülür. */
      const labelKey = 'ui.insp.grp.btn.' + def.id;
      const label = HI18n && HI18n.has && HI18n.has(labelKey)
        ? T(labelKey)
        : T('ui.insp.grp.btn.generic', { type: groupTypeName(def.id) });
      if (val.ok) {
        sec.body.appendChild(miniButton(label, () => {
          const g = HSchema.addWireGroup(state, {
            type: def.id, wireIds: ids, twistPerMeter: pendingTwist
          });
          /* Üyelerin ekran / büküm alanları grup üyeliğinden türetilir. */
          syncGroupMemberRules(state, g);
          onChange('grup-olustur');
          toast(HSchema.wireGroupLabel(state, g) + T('ui.insp.grp.created'));
        }, { title: def.tr }));
      } else {
        sec.body.appendChild(miniButton(label, null, { disabled: true, title: val.errors.join(' · ') }));
        sec.body.appendChild(h('div', 'fld-hint', val.errors[0]));
      }
    });

    sec.body.appendChild(infoChip(
      T('ui.insp.grp.explain1') +
      T('ui.insp.grp.explain2') +
      T('ui.insp.grp.explain3'), 'info'));
    return sec;
  }

  /* -- Çoklu kablo seçimi: seçimi kapsayan mevcut gruplar -- */
  function buildExistingGroupsSection(state, wires) {
    const seen = {};
    const groups = [];
    wires.forEach((w) => {
      HSchema.groupsOfWire(state, w.id).forEach((g) => {
        if (!seen[g.id]) { seen[g.id] = true; groups.push(g); }
      });
    });
    if (!groups.length) return null;

    const sec = section(T('ui.insp.grp.existing'), { badge: String(groups.length) });
    groups.forEach((g) => {
      const card = h('div', 'group-card');
      const head = h('div', 'group-card-head');
      head.appendChild(h('span', null, HSchema.wireGroupLabel(state, g)));
      head.appendChild(miniButton(T('ui.insp.grp.dissolveBtn'), () => {
        HSchema.removeWireGroup(state, g.id);
        onChange('grup-coz');
        toast(g.refDes + T('ui.insp.grp.dissolved'));
      }, { title: T('ui.insp.grp.dissolveHint') }));
      card.appendChild(head);
      sec.body.appendChild(card);
    });
    return sec;
  }

  /* -- Çoklu kablo seçimi: ortak alanların toplu düzenlenmesi -- */
  function buildBulkEditSection(state, wires) {
    const sec = section(T('ui.insp.bulk.title'), { badge: String(wires.length) });
    const common = (fn) => {
      const first = fn(wires[0]);
      return wires.every((w) => fn(w) === first) ? first : null;
    };
    const MIXED = T('ui.insp.x.mixedPick');

    /* AWG */
    const awgCommon = common((w) => w.awg);
    const awgOpts = [{ id: '', tr: awgCommon == null ? MIXED : T('ui.insp.x.noChange') }]
      .concat(HSchema.AWG_OPTIONS.map((a) => ({ id: a, tr: 'AWG ' + a })));
    /* Katalog damarına bağlı kablolarda kesit/renk damardan gelir; toplu
       düzenleme bu damarları ATLAR, yoksa katalog verisi sessizce ezilirdi. */
    const R0 = window.HWireRules || null;
    const editable = (w, fieldId) => !R0 || R0.fieldState(state, w, fieldId).mode === 'edit';
    const skipNote = (n) => (n ? ' ' + n + T('ui.insp.bulk.skippedFromCable') : '');

    sec.body.appendChild(field('AWG', selectInput(awgOpts, '', (v) => {
      if (!v) return;
      let n = 0, skip = 0;
      wires.forEach((w) => { if (editable(w, 'awg')) { w.awg = v; n++; } else skip++; });
      onChange('toplu-awg');
      toast(n + ' kablonun kesiti AWG' + v + T('ui.insp.bulk.done') + skipNote(skip), skip ? 'warn' : null);
    }), awgCommon == null ? T('ui.insp.bulk.diffValues') : T('ui.insp.bulk.allNowAwg') + awgCommon));

    /* Uzunluk — DEMET PARÇASI kipindeki teller ATLANIR: onların boyu parçadan
       türetilir, elle yazılan değer ilk tazelemede geri alınırdı. */
    const lenCommon = common((w) => w.lengthMm);
    const segCount = wires.filter((w) => HSchema.isSegmentMode(w)).length;
    sec.body.appendChild(field('Uzunluk (mm)', numInput(lenCommon == null ? '' : lenCommon, (v) => {
      if (v === '') return;
      const n = Number(v) || 0;
      let done = 0;
      wires.forEach((w) => { if (!HSchema.isSegmentMode(w)) { w.lengthMm = n; done++; } });
      onEdit('toplu-uzunluk');
      HDiagram.renderSvg();
      if (segCount) toast(done + T('ui.insp.bulk.lenChanged') + segCount + T('ui.insp.bulk.skippedSegMode'), 'warn');
    }), (lenCommon == null ? T('ui.insp.bulk.diffLengths') : '') +
      (segCount ? segCount + T('ui.insp.bulk.segModeNote') : '')));

    /* Renk */
    const colCommon = common((w) => (HSchema.wireColor(state, w).base || '') + '/' + (HSchema.wireColor(state, w).stripe || ''));
    const bulkColor = colCommon != null ? HColors.parse(HSchema.wireColor(state, wires[0])) : HColors.parse('');
    sec.body.appendChild(field('Renk', colorPicker(bulkColor, (c) => {
      wires.forEach((w) => {
        if (editable(w, 'color')) w.color = HColors.parse({ base: c.base, stripe: c.stripe });
      });
      onEdit('toplu-renk');
      HDiagram.renderSvg();
    }), colCommon == null
      ? T('ui.insp.bulk.diffColors')
      : T('ui.insp.bulk.colorFromCable')));

    /* Kılıf tipi */
    const slCommon = common((w) => w.sleeveType);
    const slOpts = [{ id: '', tr: slCommon == null ? MIXED : T('ui.insp.x.noChange') }].concat(HSchema.SLEEVE_TYPES);
    sec.body.appendChild(field(T('ui.insp.bulk.covering'), selectInput(slOpts, '', (v) => {
      if (!v) return;
      wires.forEach((w) => { w.sleeveType = v; });
      onChange('toplu-kilif');
    }), slCommon == null ? T('ui.insp.bulk.diffCovering') : T('ui.insp.bulk.allNow') + HSchema.labelOf(HSchema.SLEEVE_TYPES, slCommon)));

    /* Kablo tipi — toplu değişimde de kural katmanı geçerlidir:
     * bir damara verilemeyen tip (çok iletkenli gövde) listede KİLİTLİ durur ve
     * uygulanamayan damarlar tek tek raporlanır. Büküm bilgisi tipten değil
     * damar grubundan gelir; tip yalnızca malzemeyi anlatır. */
    const ctBase = R0
      ? R0.TYPE_RULES.map((r) => {
        const usable = wires.some((w) => R0.isTypeAllowed(state, w, r.id));
        return {
          id: r.id, tr: r.tr, disabled: !usable,
          title: usable ? r.note : T('ui.insp.bulk.noneAccept') + r.note
        };
      })
      : HSchema.CABLE_TYPES.map((c) => ({ id: c.id, tr: c.tr }));
    const ctOpts = [{ id: '', tr: T('ui.insp.x.noChange') }].concat(ctBase);
    sec.body.appendChild(field('Kablo Tipi', selectLimited(ctOpts, '', (v) => {
      if (!v) return;
      if (!R0) {
        wires.forEach((w) => { w.cableType = v; });
        onChange('toplu-kablo-tipi');
        return;
      }
      let done = 0;
      const skipped = [];
      const changes = [];
      wires.forEach((w) => {
        const res = R0.applyType(state, w, v);
        if (res.ok) { done++; changes.push.apply(changes, res.changes); }
        else skipped.push(HSchema.computeWireLabel(state, w));
      });
      onChange('toplu-kablo-tipi');
      if (skipped.length) {
        toast(done + T('ui.insp.bulk.coresChanged') + skipped.length + T('ui.insp.bulk.typeInvalid') +
          skipped.slice(0, 3).join(', ') + (skipped.length > 3 ? '…' : '') + ').', 'warn');
      } else if (changes.length) {
        toast(done + T('ui.insp.bulk.typeChanged'));
      }
    }), T('ui.insp.bulk.twistFromGroup')));

    return sec;
  }

  /* -- Çoklu KABLO seçimi paneli -- */
  function renderWireMulti(state, wires) {
    box.appendChild(headerBar(T('ui.insp.bulk.selWires'), wires.length + T('ui.insp.x.connectionSuffix'), () => {
      wires.forEach((w) => HSchema.removeWire(state, w.id));
      clearSelection();
      onChange('coklu-sil');
    }));

    const list = section(T('ui.insp.bulk.selWiresPrefix') + wires.length + ')');
    list.body.appendChild(wireListTable(state, wires, null));
    const total = wires.reduce((a, w) => a + (Number(w.lengthMm) || 0), 0);
    list.body.appendChild(infoChip('Toplam kablo boyu: ' + total + ' mm', 'computed'));
    box.appendChild(list);

    box.appendChild(buildGroupCreateSection(state, wires));

    const exist = buildExistingGroupsSection(state, wires);
    if (exist) box.appendChild(exist);

    box.appendChild(buildBulkEditSection(state, wires));
  }

  /* ================= ÇOKLU SEÇİMDE TOPLU DÜZENLEME (kablo dışı varlıklar) ===
   *
   * SORUN
   *   Beş konektör seçiliyken denetçi TEK bir konektörün panelini gösteriyordu
   *   (sels[0]) ya da yalnızca bir sayım özeti veriyordu. Kullanıcı beşinin
   *   backshell tipini değiştirmek için beş kez tıklamak zorundaydı.
   *
   * ============ FARKLI TÜRLER: TÜR TÜR GRUPLANIR ============
   *   Seçimde konektör + terminal varsa "ortak alanların kesişimi" GÖSTERİLMEZ.
   *   Kesişim yalnızca kütle ve stok numarasına inerdi: kullanıcı panelin asıl
   *   geldiği alanları (cinsiyet, backshell) hiç göremez ve gördüğü şeyin neden
   *   bu kadar az olduğunu da anlayamazdı — "kesişim" ekranda görünmeyen bir
   *   kuraldır. Bunun yerine her tür KENDİ paneline sahiptir; başlığında kaç
   *   öğeye yazacağı yazar. Böylece bir yazının hangi varlıklara gittiği
   *   TARTIŞMASIZDIR ve hiçbir alan gizlenmez.
   *
   * ============ KARIŞIK DEĞER GİZLENMEZ AMA GÖSTERİLMEZ DE ============
   *   Beşin üçü "pin", ikisi "soket" ise alan BOŞ görünür ve "karışık" der;
   *   ilkinin değerini göstermez. Dolu görünen bir kutu "hepsinin değeri bu"
   *   diye okunur, kullanıcı dokunmadığını sanır ve kaydederken diğer dördü
   *   sessizce ezilir. Kararın kendisi ve testi core/connectorfit.js
   *   bulkRead'dedir.
   *
   * ============ YAZMA ANI: DOKUNMA ============
   *   Panelin AÇILMASI hiçbir şey yazmaz. Her alan yalnızca kendi denetimi
   *   değiştirildiğinde (açılır listede seçim, metin/sayı alanında Enter veya
   *   odak kaybı) yazılır ve o alan için TEK onChange yapılır: tek Ctrl+Z beş
   *   konektörün tamamını birlikte geri getirir, parça parça değil.
   */

  /* Nokta yolunu yazar ('accessories.backshell.type' gibi). */
  function writePath(obj, path, value) {
    const keys = String(path).split('.');
    let cur = obj;
    for (let i = 0; i < keys.length - 1; i++) {
      if (cur[keys[i]] == null || typeof cur[keys[i]] !== 'object') return false;
      cur = cur[keys[i]];
    }
    cur[keys[keys.length - 1]] = value;
    return true;
  }

  /* Planı UYGULAR. Plan dışında hiçbir alana dokunmaz.
   *
   * YAN ETKİLER tek tek yazılmıştır çünkü tek alan yazmak yetmez:
   *   gender    -> pinlerin contactType'ı da değişmeli; yoksa "dişi" bir
   *                konektörün kontakları "pin" kalır ve malzeme listesine
   *                yanlış kontak parça numarası girer (renderConnector'daki
   *                tek öğe yolunun aynısı).
   *   backshell -> EMI bandı ve gerilim azaltıcı bayrakları tipin özelliğidir;
   *                elle işaretlenmiş eski değer yeni tiple çelişirdi.
   *
   * onChange ÇAĞIRMAZ — çağıran taraf tek anlık görüntü alır. */
  function applyBulkEdit(entities, kind, edits) {
    const plan = HConnectorFit.bulkPlan(entities, kind, edits);
    plan.writes.forEach((w) => {
      if (!writePath(w.entity, w.path, w.to)) return;
      if (w.side === 'contactType' && Array.isArray(w.entity.pins)) {
        w.entity.pins.forEach((p) => {
          if (!p.isShell) p.contactType = w.to === 'socket' ? 'socket' : 'pin';
        });
      } else if (w.side === 'backshell') {
        const def = HSchema.BACKSHELL_TYPES.find((b) => b.id === w.to);
        w.entity.accessories.backshell.emiBand = !!(def && def.emi);
        w.entity.accessories.backshell.strainRelief = w.to === 'strain-relief';
      }
    });
    return plan;
  }

  /* Bir alanın toplu yazımı: onay (gerekiyorsa) -> uygula -> bildir -> commit. */
  function commitBulkField(entities, kind, def, value) {
    const edits = {};
    edits[def.id] = value;
    const preview = HConnectorFit.bulkPlan(entities, kind, edits);

    if (preview.rejected.length) {
      toast(preview.rejected[0].reason, 'warn');
      render();
      return;
    }
    if (!preview.total) {
      toast(T('ui.insp.bulk.selPrefix') + entities.length + T('ui.insp.bulk.inItems') + def.tr + T('ui.insp.bulk.alreadyValue') +
        T('ui.insp.bulk.nothingWritten'), 'warn');
      return;
    }

    /* DOLU bir değeri BOŞALTMAK ayrıca sorulur: boş bir kutuda Enter'a basmak
       kolaydır ve sonucu (beş parçanın stok numarasının silinmesi) ekranda
       bir "değişiklik" gibi görünmez. */
    const clears = preview.writes.filter((w) =>
      (w.to == null || String(w.to).trim() === '') &&
      w.from != null && String(w.from).trim() !== '');
    if (clears.length && typeof window !== 'undefined' && window.confirm) {
      if (!window.confirm('"' + def.tr + T('ui.insp.bulk.fieldIs') + clears.length +
        T('ui.insp.bulk.willClear') +
        clears.slice(0, 5).map((w) => (w.refDes || '?') + ': "' + w.from + '"').join(', ') +
        (clears.length > 5 ? ', …' : '') + T('ui.insp.bulk.clearConfirm'))) {
        render();
        return;
      }
    }

    applyBulkEdit(entities, kind, edits);
    /* TEK onChange -> TEK anlık görüntü -> TEK Ctrl+Z. */
    onChange('toplu-' + def.id);
    toast(preview.counts[def.id] + T('ui.insp.bulk.ofItems') + def.tr + T('ui.insp.bulk.fieldWritten') +
      (preview.counts[def.id] < entities.length
        ? ' (' + (entities.length - preview.counts[def.id]) + T('ui.insp.bulk.sameAlready')
        : '.'));
  }

  function buildEntityBulkSection(state, kind, entities) {
    const label = kindLabel(kind);
    const defs = HConnectorFit.bulkFields(kind);
    const sec = section(T('ui.insp.bulk.titlePrefix') + label, { badge: String(entities.length) });

    sec.body.appendChild(infoChip(T('ui.insp.bulk.selPrefix') + entities.length + ' ' + label.toLowerCase() +
      ': ' + entities.map((e) => e.refDes || '?').join(', '), 'info'));

    if (!defs.length) {
      sec.body.appendChild(h('div', 'fld-hint',
        T('ui.insp.bulk.noFields')));
      return sec;
    }

    const st = HConnectorFit.bulkRead(entities, kind);

    defs.forEach((def) => {
      const s = st[def.id];
      let node;

      if (def.type === 'select') {
        const list = HSchema[def.optionsKey] || [];
        /* Boş seçenek "değiştirme"dir. Karışık alanda metni bunu SÖYLER;
           listedeki gerçek değerlerden biri ÖN SEÇİLİ GELMEZ. */
        const opts = [{ id: '', tr: s.mixed ? T('ui.insp.x.mixedPick') : T('ui.insp.x.noChange') }]
          /* localOpts: kimlik korunur, etiket arayüz diline çevrilir.
             Ham o.tr okunuyordu ve İngilizce arayüzde bu açılır listeler
             Türkçe kalıyordu — paneldeki tek Türkçe ada kalan yer burasıydı. */
          .concat(localOpts(list));
        node = field(def.tr, selectInput(opts, '', (v) => {
          if (!v) return;                       // dokunulmadı sayılır
          commitBulkField(entities, kind, def, v);
        }), (s.mixed
          ? T('ui.insp.bulk.mixedBlank')
          : T('ui.insp.bulk.allNow') + (s.value == null ? T('ui.insp.x.empty') : labelIn(list, s.value))) +
          (def.hint ? ' ' + def.hint : ''));

      } else if (def.type === 'mass') {
        node = field(def.tr, numCommit(s.mixed || s.value == null ? '' : s.value, (v) => {
          commitBulkField(entities, kind, def, v);
        }, { min: 0, step: 0.1 }),
        (s.mixed ? T('ui.insp.bulk.mixedMass') : '') +
          massHint());

      } else {
        node = field(def.tr, textCommit(s.mixed || s.value == null ? '' : s.value, (v) => {
          commitBulkField(entities, kind, def, v);
        }, s.mixed ? T('ui.insp.x.mixed') : ''),
        (s.mixed ? T('ui.insp.bulk.mixedBlank2') : '') +
          (def.id === 'ehsimStockNo' ? ehsimHint() : ''));
      }

      if (s.mixed) node.classList.add('insp-mixed');
      sec.body.appendChild(node);
    });

    sec.body.appendChild(h('div', 'fld-hint',
      T('ui.insp.bulk.rule1') +
      T('ui.insp.bulk.rule2') +
      T('ui.insp.bulk.rule3') +
      T('ui.insp.bulk.rule4')));
    return sec;
  }

  /* -- Çoklu seçim: türlere göre gruplanmış panel -- */
  function renderMultiSelection(state, sels) {
    box.appendChild(headerBar(T('ui.insp.sel.multi'), sels.length + T('ui.insp.sel.items'), () => {
      sels.forEach((s) => {
        if (s.type === 'wire') HSchema.removeWire(state, s.id);
        else HSchema.removeEntity(state, s.type, s.id);
      });
      clearSelection();
      onChange('coklu-sil');
    }));

    /* Tür sırası SABİT: seçim sırası değiştiğinde paneller yer değiştirseydi
       kullanıcı aradığı alanı her seferinde başka yerde bulurdu. */
    const ORDER = ['connector', 'terminal', 'node', 'component', 'wire'];
    const groups = {};
    sels.forEach((s) => { (groups[s.type] = groups[s.type] || []).push(s); });

    const sec = section(T('ui.insp.sel.summary'), { badge: String(sels.length) });
    const shown = {};
    ORDER.concat(Object.keys(groups)).forEach((k) => {
      if (!groups[k] || shown[k]) return;
      shown[k] = true;
      sec.body.appendChild(infoChip(T('ui.insp.multi.kindCount', { kind: kindLabel(k), n: groups[k].length }), 'info'));
    });
    box.appendChild(sec);

    ORDER.forEach((kind) => {
      const list = groups[kind];
      if (!list || !list.length) return;

      if (kind === 'wire') {
        const wires = list.map((s) => HSchema.findWire(state, s.id)).filter(Boolean);
        if (wires.length > 1) {
          /* Kablolar kendi kural katmanına sahip (kesit/renk kablo kaydından
             türeyebilir); mevcut kablo paneli aynen kullanılır. */
          box.appendChild(buildGroupCreateSection(state, wires));
          const exist = buildExistingGroupsSection(state, wires);
          if (exist) box.appendChild(exist);
          box.appendChild(buildBulkEditSection(state, wires));
        }
        return;
      }

      const ents = list.map((s) => HSchema.findEntity(state, kind, s.id)).filter(Boolean);
      if (ents.length > 1) box.appendChild(buildEntityBulkSection(state, kind, ents));
    });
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
    del.title = T('ui.insp.sel.delete');
    del.addEventListener('click', onDelete);
    bar.appendChild(del);
    return bar;
  }

  function render() {
    if (!box) return;
    ensureStyle();
    box.innerHTML = '';
    const state = getState();
    const sels = currentSelections();
    const sel = sels[0] || null;

    if (!sel) {
      const empty = h('div', 'inspector-empty');
      empty.appendChild(h('div', 'inspector-empty-icon', '⚙'));
      empty.appendChild(h('div', null, T('ui.insp.hint.pick')));
      const tips = h('ul', 'inspector-tips');
      [
        T('ui.insp.hint.wire'),
        T('ui.insp.hint.move'),
        T('ui.insp.hint.zoom'),
        T('ui.insp.hint.multi'),
        T('ui.insp.hint.del')
      ].forEach((t) => tips.appendChild(h('li', null, t)));
      empty.appendChild(tips);
      box.appendChild(empty);
      return;
    }

    /* Çoklu seçim: yalnızca kablolar -> mevcut toplu kablo paneli (uzunluk
       toplamı, damar grubu kurma gibi yalnız kabloya özgü bölümleriyle);
       diğer her durumda TÜRE GÖRE gruplanmış toplu düzenleme paneli. */
    if (sels.length > 1) {
      const wires = sels.filter((s) => s.type === 'wire')
        .map((s) => HSchema.findWire(state, s.id)).filter(Boolean);
      if (wires.length === sels.length && wires.length > 1) return renderWireMulti(state, wires);
      return renderMultiSelection(state, sels);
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

    clearSelection();
  }

  function init(opts) {
    box = opts.container;
    getState = opts.getState;
    onChange = opts.onChange;
    onEdit = opts.onEdit || opts.onChange;
  }

  /* ================= Çeviri sözlüğü (ui.insp.*) =================
   *
   * Desen ui/bom.js ile aynı (core/i18n.js bölüm 4): sözlük bu dosyada durur,
   * HI18n varsa ona kaydedilir, yoksa yerel yedekten TÜRKÇE okunur —
   * tests/connectorfit-test.js ve tests/library-test.js bu dosyayı core/i18n.js
   * OLMADAN yüklüyor.
   *
   * NEDEN SÖZLÜK DOSYANIN SONUNDA (öteki panellerde başta)
   *   tests/library-test.js "Kütüphanede Göster" düğmesinin KAYITLI konektör
   *   dalında üretildiğini, metnin kaynaktaki İLK geçişinden geriye doğru en
   *   yakın `if (entry)` koşulunu arayarak bekçiliyor. Sözlük başta olsaydı ilk
   *   geçiş sözlük satırı olur ve bekçi — davranış doğruyken — kırılırdı.
   *   Sona alınca ilk geçiş yine kodun içinde kalır. Sözlüğün yeri metnin
   *   anlamını değiştirmez; bekçinin gördüğü sırayı değiştirir.
   *
   * ---- NELER ÇEVRİLMEZ ----
   *
   * (1) ÇEKİRDEK TİP ADLARI BURAYA KOPYALANMAZ. TERMINAL_TYPES, NODE_TYPES,
   *     COMPONENT_TYPES, BOOT_TYPES, BACKSHELL_TYPES, GENDERS, MOUNT_TYPES,
   *     VIEW_SIDES, SLEEVE_TYPES, CABLE_TYPES, SPLICE_METHODS, AWG_OPTIONS,
   *     WIRE_GROUP_TYPES ve KIND_LABELS core/schema.js'te `en` alanlarıyla
   *     duruyor; buradan HSchema.labelIn / kindLabelIn ile OKUNUR. İki kopya
   *     zamanla ayrışır ve aynı tip iki ekranda iki ad taşırdı.
   *     Aynı gerekçeyle HNumbering.SCHEMES/ORDERS, HFace.LAYOUTS,
   *     HWireRules alan/uyarı metinleri, HConnectorFit derece etiketi ve bulkFields
   *     etiketleri de kendi modüllerinden gelir.
   * (2) KULLANICI VERİSİ: Ref Des, ad, sinyal adı, parça/stok numarası, kablo
   *     etiketi, montaj notu, grup adı. Yeni kavite grubuna verilen
   *     BAŞLANGIÇ ADI ('Güç' / 'Sinyal') da çevrilmez: o ad projeye yazılır ve
   *     dosyayla birlikte taşınır — arayüz dili değişince projedeki veri
   *     değişmemelidir.
   * (3) DRC bulguları bu panelde üretilmiyor; üretenler kendi dillerini
   *     çekirdekten alıyor.
   */
  const TEXT = {
    tr: {
      /* v2.15.0 — denetçinin kalan metinleri */
      'ui.insp.x.connector': 'Konektör',
      'ui.insp.x.power': 'Güç',
      'ui.insp.x.segment': 'Parça',
      'ui.insp.x.between': 'Arası',
      'ui.insp.x.shared': 'Paylaşan',
      'ui.insp.x.undef': '— tanımsız —',
      'ui.insp.x.missingItem': '— bulunamayan öğe —',
      'ui.insp.x.noChange': '— değiştirme —',
      'ui.insp.x.empty': '— boş —',
      'ui.insp.x.mixed': '— karışık —',
      'ui.insp.x.mixedPick': '— karışık, değiştirmek için seçin —',
      'ui.insp.x.moveUp': 'Yukarı taşı',
      'ui.insp.x.removeVia': 'Ara noktayı çıkar',
      'ui.insp.x.segBadge': 'PARÇA',
      'ui.insp.x.connection': 'Bağlantı',
      'ui.insp.x.connectionSuffix': ' bağlantı',
      'ui.insp.len.source': 'Uzunluk Kaynağı',
      'ui.insp.len.deriveFromSeg': 'Demet parçalarından türet',
      'ui.insp.len.derivedPrefix': 'Boy demet parçalarından türetiliyor: ',
      'ui.insp.len.why1': 'Boy aslında telin değil, telin geçtiği demet parçasının özelliğidir. ',
      'ui.insp.len.why2': 'Parça kipinde aynı parçadan geçen bütün teller tek bir boyu paylaşır.',
      'ui.insp.len.derivedHint': 'Demet parçalarından türetildi; parçanın boyunu aşağıdaki çizelgeden değiştirin.',
      'ui.insp.len.passesPrefix': 'Geçtiği ',
      'ui.insp.len.segSumSuffix': ' parçanın toplamı.',
      'ui.insp.len.sumFailed': 'Parça toplamı hesaplanamadı; son bilinen değer korunuyor.',
      'ui.insp.len.assyLen': 'Takım Uzunluğu (mm)',
      'ui.insp.len.allCores': ' damarın tamamına ve kablo kaydına birlikte yazılır.',
      'ui.insp.len.coresDiffer': ' (Şu an damarların uzunlukları farklı.)',
      'ui.insp.len.writesToSeg': 'Buradaki boy PARÇAYA yazılır; aynı parçadan geçen bütün tellerin boyu birlikte değişir.',
      'ui.insp.len.buildSegs': 'Bu Yolun Demet Parçalarını Oluştur',
      'ui.insp.len.segsCreated': ' demet parçası oluşturuldu. Boylar mevcut tel boylarından tohumlandı; ',
      'ui.insp.len.multiZero': 'çok parçalı yollarda boy 0 bırakıldı ve elle girilmelidir.',
      'ui.insp.len.buildAllHint': 'Diyagramdaki bütün tel uçlarından eksik demet parçalarını üretir. Var olan parçalara dokunmaz.',
      'ui.insp.len.viaHint1': 'Tel birden çok parçadan geçiyorsa (J1 → BP1 → J2) aradaki noktaları buraya ekleyin; ',
      'ui.insp.len.viaHint2': 'boy o parçaların toplamı olur.',
      'ui.insp.len.viaPoints': 'Geçtiği Ara Noktalar',
      'ui.insp.len.cutRoute': ' mm  =  güzergâh ',
      'ui.insp.len.cutEnds': ' + uç payları ',
      'ui.insp.len.cutService': ' + servis kıvrımı ',
      'ui.insp.len.cutNoService': ' (servis kıvrımı uygulanmadı)',
      'ui.insp.len.cutFailed': '✂ Kesim boyu hesaplanamadı — ',
      'ui.insp.len.allowanceHint': 'Paylar ve kaynakları Malzeme Listesi sayfasındaki Kesim Listesi bölümünde düzenlenir.',
      'ui.insp.grp.removedSingle': ' grubu kaldırıldı — tek damar kalan grup fiziksel olarak anlamsızdır.',
      'ui.insp.grp.demotedBundle': ' artık damar demeti (bundle) — üye sayısı büküm tipine uymadığı için büküm iddiası kaldırıldı.',
      'ui.insp.grp.detached': 'Kablo gruptan çıkarıldı.',
      'ui.insp.grp.title': 'Damar Grubu (Büküm / Demet)',
      'ui.insp.grp.noneHint1': 'Bu kablo bir damar grubuna bağlı değil. Bükümlülük tek bir kablonun özelliği değildir; ',
      'ui.insp.grp.noneHint2': 'bükümlü çift için kanvasta Ctrl (veya Shift) ile 2 kabloyu birlikte seçip "Bükümlü Çift Yap" düğmesini kullanın.',
      'ui.insp.grp.legacy1': 'Eski projeden gelen "bükümlü" işareti korunuyor, ancak birlikte sarıldığı damar tanımlı değil. ',
      'ui.insp.grp.legacy2': 'İmalat için eşiyle birlikte seçip bükümlü çift tanımlamanız önerilir.',
      'ui.insp.grp.twistPerM': 'Büküm / metre',
      'ui.insp.grp.clearLegacyHint': 'Yalnızca bu kablodaki eski işareti siler; grup oluşturmaz.',
      'ui.insp.grp.twistPerMGroup': 'Büküm / metre (grup düzeyinde)',
      'ui.insp.grp.appliesAll': 'Değer gruptaki tüm damarlara yansıtılır.',
      'ui.insp.grp.sharedShield': 'Grubun ortak ekranı var',
      'ui.insp.grp.shieldTerm': 'Ekran Sonlandırma',
      'ui.insp.grp.shieldTermPh': 'ör. J1 gövdesine 360° backshell',
      'ui.insp.grp.detachBtn': 'Bu Kabloyu Gruptan Çıkar',
      'ui.insp.grp.detachHint': 'Kablo silinmez, yalnızca grup üyeliği kalkar.',
      'ui.insp.grp.warnPrefix': 'Grup uyarısı: ',
      /* Damar grubu oluşturma düğmeleri. v2.15.0'da GROUP_BTN_LABELS sabiti
         silinip çağrı yeri güncellenmeyince çoklu seçim çöküyordu; etiketler
         artık YALNIZCA burada duruyor, ara sabit yok. */
      'ui.insp.grp.btn.twisted-pair': 'Bükümlü Çift Yap',
      'ui.insp.grp.btn.twisted-triple': 'Bükümlü Üçlü Yap',
      'ui.insp.grp.btn.twisted-quad': 'Bükümlü Dörtlü Yap',
      'ui.insp.grp.btn.bundle': 'Demet Olarak Grupla',
      'ui.insp.grp.btn.shielded-group': 'Ortak Ekranlı Grup Yap',
      'ui.insp.grp.btn.generic': '{type} Yap',
      'ui.insp.grp.create': 'Damar Grubu Oluştur',
      'ui.insp.grp.pitch': 'Büküm Adımı (tur/m)',
      'ui.insp.grp.pitchPh': 'ör. 12 tur/m',
      'ui.insp.grp.pitchHint': 'Bükümlü tipler için kaydedilir; ör. 12 tur/m',
      'ui.insp.grp.explain1': 'Bükümlü çift/üçlü iki veya daha fazla damarın birbirine sarılmasıdır; ',
      'ui.insp.grp.explain2': 'tek kablo üzerinden işaretlenemez. Bir damar aynı anda yalnızca bir büküm grubunda olabilir, ',
      'ui.insp.grp.explain3': 'ancak ayrıca bir demetin içinde yer alabilir.',
      'ui.insp.grp.existing': 'Seçimdeki Mevcut Gruplar',
      'ui.insp.grp.dissolveBtn': 'Grubu Çöz',
      'ui.insp.grp.dissolveHint': 'Kablolar silinmez, yalnızca grup kalkar.',
      'ui.insp.bulk.title': 'Toplu Düzenleme',
      'ui.insp.bulk.titlePrefix': 'Toplu Düzenleme — ',
      'ui.insp.bulk.allNow': 'Şu an hepsi: ',
      'ui.insp.bulk.allNowAwg': 'Şu an hepsi: AWG',
      'ui.insp.bulk.selPrefix': 'Seçili ',
      'ui.insp.bulk.skippedFromCable': ' damar atlandı (değer kablo kaydından geliyor).',
      'ui.insp.bulk.done': ' yapıldı.',
      'ui.insp.bulk.diffValues': 'Seçili kablolarda farklı değerler var.',
      'ui.insp.bulk.lenChanged': ' telin boyu değişti; ',
      'ui.insp.bulk.skippedSegMode': ' tel demet parçası kipinde olduğu için atlandı.',
      'ui.insp.bulk.diffLengths': 'Seçili kablolarda farklı uzunluklar var; girilen değer hepsine uygulanır. ',
      'ui.insp.bulk.segModeNote': ' tel demet parçası kipinde — boyları parçadan türetildiği için değişmez.',
      'ui.insp.bulk.diffColors': 'Seçili kablolarda farklı renkler var; seçim, rengi kablo kaydından gelmeyen damarlara uygulanır.',
      'ui.insp.bulk.colorFromCable': 'Rengi kablo kaydından gelen damarlar değişmez.',
      'ui.insp.bulk.covering': 'Kılıf / Koruma',
      'ui.insp.bulk.diffCovering': 'Seçili kablolarda farklı kılıf tipleri var.',
      'ui.insp.bulk.noneAccept': 'Seçili damarların hiçbirine verilemez: ',
      'ui.insp.bulk.coresChanged': ' damar değiştirildi; ',
      'ui.insp.bulk.typeInvalid': ' damarda bu tip geçersiz (',
      'ui.insp.bulk.typeChanged': ' damarın tipi değişti ve bağımlı alanlar tutarlandı.',
      'ui.insp.bulk.twistFromGroup': 'Büküm bilgisi kablo tipinden değil, damar grubundan gelir.',
      'ui.insp.bulk.selWires': 'Seçili Kablolar',
      'ui.insp.bulk.selWiresPrefix': 'Seçili Kablolar (',
      'ui.insp.bulk.inItems': ' öğede "',
      'ui.insp.bulk.alreadyValue': '" zaten bu değerde; ',
      'ui.insp.bulk.nothingWritten': 'hiçbir şey yazılmadı.',
      'ui.insp.bulk.fieldIs': '" alanı ',
      'ui.insp.bulk.willClear': ' öğede DOLU ve boşaltılacak (',
      'ui.insp.bulk.ofItems': ' öğenin "',
      'ui.insp.bulk.fieldWritten': '" alanı yazıldı',
      'ui.insp.bulk.sameAlready': ' öğede değer zaten aynıydı).',
      'ui.insp.bulk.mixedBlank': 'Seçili öğelerde farklı değerler var; alan bilerek boş bırakıldı.',
      'ui.insp.bulk.mixedMass': 'Seçili öğelerde farklı kütleler var; alan bilerek boş bırakıldı. ',
      'ui.insp.bulk.mixedBlank2': 'Seçili öğelerde farklı değerler var; alan bilerek boş bırakıldı. ',
      'ui.insp.bulk.rule1': 'Bir alan YALNIZCA dokunulduğunda yazılır; panelin açılması hiçbir şeyi ',
      'ui.insp.bulk.rule2': 'değiştirmez. Karışık alanlar bilerek boş görünür — ilk öğenin değeri ',
      'ui.insp.bulk.rule3': 'gösterilseydi, dokunulmamış bir alan kaydederken hepsini ezerdi. Her ',
      'ui.insp.bulk.rule4': 'yazı tek bir geri alma adımıdır: Ctrl+Z değişikliğin tamamını geri alır.',
      'ui.insp.sel.multi': 'Çoklu Seçim',
      'ui.insp.sel.items': ' öğe',
      'ui.insp.sel.summary': 'Seçim Özeti',
      'ui.insp.sel.delete': 'Sil (Delete tuşu)',
      'ui.insp.hint.pick': 'Düzenlemek için kanvastan bir öğe seçin.',
      'ui.insp.hint.wire': 'Kablo çizmek için bir pine, sonra hedef pine tıklayın.',
      'ui.insp.hint.move': 'Taşımak için başlık çubuğundan sürükleyin.',
      'ui.insp.hint.zoom': 'Yakınlaştırma: fare tekerleği · Kaydırma: sağ tuşla sürükleme',
      'ui.insp.hint.multi': 'Çoklu seçim: Ctrl (veya Shift) ile tıklayın — 2 kablo seçince bükümlü çift yapabilirsiniz.',
      'ui.insp.hint.del': 'Seçili öğeyi silmek için Delete tuşuna basın.',
      /* --- ortak yapı taşları --- */
      'ui.insp.f.refDes': 'Referans (Ref Des)',
      'ui.insp.f.refDes.hint': 'Proje genelinde benzersiz olmalıdır. Büyük/küçük harf ve baştaki/sondaki ' +
        'boşluk farkı çakışmayı ortadan kaldırmaz; tüm varlık türleri aynı isim uzayını paylaşır.',
      'ui.insp.opt.notAllowed': '  — bu damara verilemez',
      'ui.insp.v.undefined': '— tanımsız —',
      'ui.insp.v.empty': '— boş —',
      'ui.insp.opt.unselected': '— seçilmedi —',
      'ui.insp.opt.noChange': '— değiştirme —',
      'ui.insp.color.none': 'Renk seçilmedi',
      'ui.insp.f.colorBase': 'Ana Renk',
      'ui.insp.f.colorStripe': 'Şerit (Tracer)',
      'ui.insp.mixedSuffix': '  · karışık',
      'ui.insp.del.title': 'Sil (Delete tuşu)',
      'ui.insp.f.stockNo': 'EHSİM Stok No',
      /* Ortak kütüphane kilitleri. Sebep metni ŞART: neden yapamadığını
         bilmeyen kullanıcı kuralı dolanmanın yolunu arar. */
      'ui.insp.lib.unverified': 'Kayıt DOĞRULANMAMIŞ olarak eklendi. Yönetici onaylayana kadar listede ve malzeme listesinde bu rozetle görünür.',
      'ui.insp.lib.locked': 'Kütüphane kaydından gelir — bu ekrandan değiştirilemez. Farklı bir parça kullanacaksanız kütüphane bağını koparın; kaydın kendisi hatalıysa Kütüphane Yöneticisi ekranından düzeltilmelidir.',
      'ui.insp.stock.shared': 'Bu numara ORTAK kütüphaneye yazılır; girdikten sonra yalnızca kısa bir süre düzeltebilirsiniz.',
      'ui.insp.stock.window': 'Kendi girdiğiniz numarayı düzeltiyorsunuz. Düzeltme süreniz {n} dakika sonra doluyor.',
      'ui.insp.stock.diverged': 'Projedeki numara ({proje}) kütüphanedekinden ({kutuphane}) farklı. Malzeme listesi projedeki değeri kullanır.',
      'ui.insp.ehsim.hint': 'Firmanın kendi iç stok numarası; üretici parça numarasından bağımsızdır.',
      'ui.insp.f.note': 'Not',
      /* --- kütle --- */
      'ui.insp.f.massG': 'Kütle (g)',
      'ui.insp.mass.hint': 'Malzeme Listesi sayfasındaki ağırlık dökümünü besler. Boş bırakılırsa kütle ' +
        'BİLİNMİYOR sayılır (sıfır değil) ve toplama katılmaz. Değer parçanın veri ' +
        'sayfasındaki ağırlıktan girilmelidir.',
      'ui.insp.mass.negative': 'Kütle negatif olamaz.',
      /* --- birim kütle (g/m) --- */
      'ui.insp.f.massPerM': 'Birim Kütle (g/m)',
      'ui.insp.massPerM.locked': '— bu damarda girilmez —',
      'ui.insp.massPerM.lockedHint': ' Kablonun tamamının ağırlığı, kablo kaydının fiziksel boyu modele girdiği gün ' +
        'oraya yazılacaktır; damara yazılan bir sayı bugün toplamı yanlışlardı.',
      'ui.insp.massPerM.present': '⚠ Bu damarda {v} g/m girilmiş ancak kütle hesabına KATILMIYOR. Değer silinmedi; kablo kaydı ' +
        'tek damarlıya dönerse yeniden geçerli olur.',
      'ui.insp.massPerM.negative': 'Birim kütle negatif olamaz.',
      'ui.insp.massPerM.known': 'Katalog bu kablo için {g} g/m hesaplıyor ({src}). ' +
        'Buraya bir değer girilirse katalog hesabı EZİLİR ve Malzeme Listesi kütleyi ' +
        '"elle girildi" olarak kullanır — kendi tarttığınız değer katalogtan üstündür.',
      'ui.insp.massPerM.assumed': 'Kablonun tipi çözülemedi; kütle şu an {src} üzerinden {g}' +
        ' g/m VARSAYILARAK hesaplanıyor. Buraya girilen değer bu varsayımın yerine geçer ve ' +
        'kablo "varsayılan tiple hesaplandı" sayımından çıkar.',
      'ui.insp.massPerM.unknown': 'Katalog bu kablonun birim ağırlığını bilmiyor ({src}) ve sayı ' +
        'UYDURMUYOR. Alan boş kaldıkça kablo, Malzeme Listesi\'nde "kütlesi bilinmeyen kalem" ' +
        'olarak sayılır. Tartılmış / veri sayfasından doğrulanmış değeri buraya girmek o satırı kapatır.',
      'ui.insp.massPerM.unit': ' Birim GRAM/METREDİR (parçanın tamamı değil). Boş bırakılırsa kütle BİLİNMİYOR ' +
        'sayılır — sıfır değil.',
      'ui.insp.massPerM.override': 'Bu kabloda katalog değeri ({g} g/m) değil, girdiğiniz {v} g/m kullanılıyor.',
      /* --- kütüphane bağı --- */
      'ui.insp.lib.fromProject': 'Projeden üretildi: {ref}',
      'ui.insp.lib.unlinked': 'Kütüphane bağı kaldırıldı.',
      'ui.insp.lib.applyAnyway': '{warn}\n\nKayıt yine de uygulansın mı?',
      'ui.insp.lib.cancelled': 'İşlem iptal edildi; konektöre dokunulmadı.',
      'ui.insp.lib.proceed': '{warn}\n\nDevam edilsin mi?',
      'ui.insp.lib.pinFail': 'Pin sayısı ayarlanamadı; kayıt uygulanmadı.',
      'ui.insp.lib.applied': '{ref} konektörüne "{name}" kaydı uygulandı',
      'ui.insp.lib.resized': 'pin sayısı {from} → {to} yapıldı',
      'ui.insp.lib.askPins': 'kayıt {list} kaviteli hâllerde üretiliyor; ' +
        'hangisinin isteneceğine KARAR VERİLMEDİ — Pinler bölümünden seçin',
      'ui.insp.lib.fitChip': 'Pin sayısı ({n}): {fit} — {reason}',
      'ui.insp.lib.source': 'Bu konektör kütüphane kaydından geliyor: {name}{kind}',
      'ui.insp.lib.kindUser': '  (kullanıcı kaydı)',
      'ui.insp.lib.kindBuiltin': '  (yerleşik kayıt)',
      'ui.insp.lib.show': 'Kütüphanede Göster',
      'ui.insp.lib.show.title': 'Kütüphane yöneticisini bu kayıtta açar',
      'ui.insp.lib.missing': 'Bağlı kütüphane kaydı ({id}) bu bilgisayarda bulunamadı. ' +
        'Aşağıdaki düğme konektörü yeniden kaydeder.',
      'ui.insp.lib.add': '＋ Bu Konektörü Kütüphaneye Ekle',
      'ui.insp.lib.add.title': 'Konektörün mevcut alanlarından bir kütüphane kaydı üretir ve bu konektörü ona bağlar',
      'ui.insp.lib.noName': 'Konektörün "Adı / İşlevi" alanı boş; kütüphaneye eklenmedi.',
      'ui.insp.lib.added': 'Kütüphaneye eklendi: {name}',
      'ui.insp.lib.hint': 'Kütüphaneden seçilmemiş konektörler yalnızca bu projede yaşar. Kaydettiğinizde ' +
        'sembol, cinsiyet, yüz yerleşimi, aksesuar ve parça numarası bir sonraki projede ' +
        'hazır gelir. Kayıt, konektörün ŞU ANKİ pin sayısını ({n}) tipik değer olarak taşır; ' +
        'parça numarasını kaydetmeden ÖNCE girin.',
      /* --- konektör paneli --- */
      'ui.insp.kind.connector': 'Konektör',
      'ui.insp.sec.identity': 'Kimlik',
      'ui.insp.opt.fromLibrary': '— Kütüphaneden seç —',
      'ui.insp.f.libEntry': 'Kütüphane Kaydı',
      'ui.insp.f.libEntry.hint': 'Seçim; sembol, shell, numaralandırma, varsayılan aksesuarlar ve — kayıt ' +
        'tek bir kavite sayısı tanımlıyorsa — PİN SAYISI dahil doldurur.',
      'ui.insp.f.name': 'Adı / İşlevi',
      'ui.insp.f.partNumber': 'Parça Numarası',
      'ui.insp.f.manufacturer': 'Üretici',
      'ui.insp.f.family': 'Aile / Seri',
      'ui.insp.f.gender': 'Cinsiyet',
      'ui.insp.f.mountType': 'Montaj Tipi',
      'ui.insp.f.symbol': 'Çizim Sembolü',
      'ui.insp.sec.shell': 'Gövde / Shell',
      'ui.insp.badge.present': 'VAR',
      'ui.insp.badge.absent': 'YOK',
      'ui.insp.chk.shell': 'Konektörde metal gövde (shell) var',
      'ui.insp.chk.shellGnd': 'Gövde bağlanabilir (ekran / şase topraklama noktası)',
      'ui.insp.f.shellSize': 'Gövde Boyutu (Shell Size)',
      'ui.insp.ph.shellSize': 'ör. 13',
      'ui.insp.f.keying': 'Anahtarlama (Keying)',
      'ui.insp.ph.keying': 'N / A / B / C / D / E',
      'ui.insp.f.shellStyle': 'Gövde Stili',
      'ui.insp.ph.shellStyle': 'ör. MIL-DTL-38999 Seri III',
      'ui.insp.f.material': 'Malzeme',
      'ui.insp.ph.material': 'Alüminyum / Kompozit',
      'ui.insp.f.finish': 'Kaplama',
      'ui.insp.ph.finish': 'Kadmiyum / Zn-Ni',
      'ui.insp.shell.chip': 'Gövde, pin listesinde "SH" olarak yer alır; ekran kablolarını doğrudan buraya bağlayabilirsiniz.',
      'ui.insp.sec.accessories': 'Aksesuarlar',
      'ui.insp.f.bootType': 'Buşon (Boot) Tipi',
      'ui.insp.f.bootPN': 'Buşon Parça No',
      'ui.insp.f.bootLen': 'Buşon Boyu (mm)',
      'ui.insp.f.bootStock': 'Buşon EHSİM Stok No',
      'ui.insp.f.bootMass': 'Buşon Kütlesi (g)',
      'ui.insp.f.backshellType': 'Backshell Tipi',
      'ui.insp.f.backshellPN': 'Backshell Parça No',
      'ui.insp.f.backshellStock': 'Backshell EHSİM Stok No',
      'ui.insp.f.backshellMass': 'Backshell Kütlesi (g)',
      'ui.insp.chk.emiBand': 'EMI bandı (band-strap ile ekran sonlandırma)',
      'ui.insp.chk.strainRelief': 'Gerilim azaltıcı (strain relief) kelepçesi',
      'ui.insp.chk.dustCover': 'Toz kapağı (dust cover)',
      'ui.insp.f.dustPN': 'Toz Kapağı Parça No',
      'ui.insp.chk.lanyard': 'Zincirli (lanyard)',
      'ui.insp.f.dustStock': 'Toz Kapağı EHSİM Stok No',
      'ui.insp.chk.lockRing': 'Kilit halkası / kaplin (lock ring)',
      'ui.insp.f.lockPN': 'Kilit Parça No',
      'ui.insp.f.lockType': 'Kilit Tipi',
      'ui.insp.ph.lockType': 'bayonet / vidalı',
      'ui.insp.f.lockStock': 'Kilit Halkası EHSİM Stok No',
      'ui.insp.chk.jamNut': 'Panel somunu (jam nut)',
      'ui.insp.f.jamPN': 'Jam Nut Parça No',
      'ui.insp.f.jamStock': 'Jam Nut EHSİM Stok No',
      'ui.insp.chk.grommet': 'Sızdırmazlık lastiği (grommet)',
      'ui.insp.f.grommetPN': 'Grommet Parça No',
      'ui.insp.f.grommetStock': 'Grommet EHSİM Stok No',
      'ui.insp.f.plugPN': 'Boş Kavite Tıpası (Sealing Plug) P/N',
      'ui.insp.f.plugQty': 'Tıpa Adedi',
      'ui.insp.f.plugStock': 'Kavite Tıpası EHSİM Stok No',
      'ui.insp.plug.fill': 'Boş kavite sayısından doldur ({n})',
      'ui.insp.f.markerText': 'Konektör Etiketi (Marker) Metni',
      'ui.insp.sec.mfg': 'İmalat Ölçüleri',
      'ui.insp.f.breakout': 'Dal Mesafesi (mm)',
      'ui.insp.f.strip': 'Soyma Boyu (mm)',
      'ui.insp.f.faceViewSide': 'Yüz Diyagramı Görünüş Yönü',
      /* --- konektör yüzü --- */
      'ui.insp.sec.face': 'Konektör Yüzü',
      'ui.insp.badge.solder': 'LEHİM',
      'ui.insp.badge.contact': 'KONTAKT',
      'ui.insp.f.faceLayout': 'Yüz Yerleşimi',
      'ui.insp.f.viewSide': 'Görünüş Yönü',
      'ui.insp.face.rearHint': 'Lehim tarafı görünüşü kontakt tarafının yatay aynasıdır; pin numaraları değişmez. ' +
        'Kabloları bu yönden takarken sağ–sol karışıklığına dikkat edin.',
      'ui.insp.face.frontHint': 'Kontakt tarafı görünüşü, konektöre eşleşme yüzünden bakışı gösterir. ' +
        'Kablolama lehim tarafından yapılıyorsa görünüşü değiştirin.',
      /* --- numaralandırma --- */
      'ui.insp.sec.numbering': 'Pin Numaralandırma',
      'ui.insp.f.scheme': 'Numaralandırma Şeması',
      'ui.insp.f.customLabels': 'Etiket Listesi (virgül veya satır ile ayırın)',
      'ui.insp.num.customHint': '{cav} kavite için {n} etiket girildi.',
      'ui.insp.f.start': 'Başlangıç',
      'ui.insp.f.prefix': 'Ön Ek',
      'ui.insp.ph.prefix': 'ör. P',
      'ui.insp.f.suffix': 'Son Ek',
      'ui.insp.f.rowSize': 'Sıra Uzunluğu',
      'ui.insp.f.order': 'Sıralama',
      'ui.insp.chk.reverse': 'Ters sırada numaralandır',
      'ui.insp.num.other': 'Diğer',
      'ui.insp.num.preview': 'Önizleme: {text}',
      'ui.insp.num.apply': '⟳ Şemayı Pinlere Uygula',
      'ui.insp.num.apply.title': 'Elle girilmiş pin etiketlerinin üzerine yazar.',
      'ui.insp.num.appliedDup': 'Uygulandı — dikkat: çakışan etiket var ({list})',
      'ui.insp.num.applied': 'Pin numaraları yeniden üretildi.',
      'ui.insp.num.dup': 'Çakışan pin etiketi: {list}',
      'ui.insp.num.empties': '{n} pinin etiketi boş.',
      'ui.insp.f.cavityGroups': 'Kavite Grupları (karışık kontak boyutu için)',
      'ui.insp.num.noGroups': 'Grup tanımlanmadı — tüm kaviteler yukarıdaki şemayı kullanır. ' +
        'Örnek: ilk 4 kavite güç (size 16), kalanlar sinyal (size 22).',
      'ui.insp.num.groupN': 'Grup {n}',
      'ui.insp.f.groupName': 'Grup Adı',
      'ui.insp.ph.groupName': 'ör. Güç',
      'ui.insp.f.groupCount': 'Kavite Adedi',
      'ui.insp.f.groupScheme': 'Şema',
      'ui.insp.f.contactSize': 'Kontak Boyutu',
      'ui.insp.num.addGroup': '＋ Kavite Grubu Ekle',
      /* --- pinler --- */
      'ui.insp.sec.pins': 'Pinler',
      'ui.insp.f.pinCount': 'Pin Sayısı',
      'ui.insp.pin.hintBase': 'Gövde (SH) bu sayıya dahil değildir.',
      'ui.insp.pin.hintSnap': ' Kaydın standart kavite sayıları: {list}.',
      'ui.insp.pin.locked': '🔒 {reason}',
      'ui.insp.pin.detach': 'Bağı Kopar ve Pin Sayısını Serbest Bırak',
      'ui.insp.pin.detach.title': 'Kütüphane bağını koparır; kayıttan gelen parça numarası ve kabuk bilgisi temizlenir.',
      'ui.insp.pin.askWhich': 'Bu kayıt {list} kaviteli hâllerde üretiliyor; konektör {n} pinli. ' +
        'Hangisi isteniyor? (Karar sizin — yanlış seçim, parça numarasının tarif etmediği bir şema demektir.)',
      'ui.insp.pin.makeN': '{n} kaviteli hâle getir',
      'ui.insp.pin.changeFail': 'Pin sayısı değiştirilemedi.',
      'ui.insp.pin.detachNote': 'Pin sayısı {from} → {to} olduğu için bu konektör artık seçtiğiniz ' +
        'kütüphane kaydı değildir; bağ KOPTU{fields} Yeni parça numarasını girip aşağıdaki düğmeyle ' +
        'kütüphaneye kaydedebilirsiniz.',
      'ui.insp.pin.detachFields': ' ve şu alanlar temizlendi: {list}.',
      'ui.insp.pin.detachToast': 'Kütüphane bağı koptu{fields}.',
      'ui.insp.pin.detachToastFields': '; temizlenen alanlar: {list}',
      /* --- pin adı yapıştırma --- */
      'ui.insp.paste.open': '▾ Pin Adlarını Yapıştır',
      'ui.insp.paste.closed': '▸ Pin Adlarını Yapıştır…',
      'ui.insp.paste.title': 'Excel’den kopyalanan bir sütunu pin listesine dağıtır. Önizleme ve onay ister.',
      'ui.insp.paste.target': 'Hedef Sütun',
      'ui.insp.paste.optSignal': 'Sinyal Adı',
      'ui.insp.paste.optNum': 'Pin Etiketi (kavite numarası)',
      'ui.insp.paste.targetHint': 'Pin etiketleri normalde numaralandırma şemasından üretilir; elle liste ' +
        'yapıştırmak üreticinin kendi kavite düzeni için gerekir.',
      'ui.insp.paste.ph': 'Excel’den bir sütun kopyalayıp buraya yapıştırın.\nHer satır bir pin.',
      'ui.insp.paste.list': 'Yapıştırılan Liste',
      'ui.insp.paste.hint': 'Satır ayracı yeni satırdır. Çok sütunlu bir kopyada (sekme ya da noktalı ' +
        'virgülle ayrılmış) YALNIZCA İLK SÜTUN alınır; virgül bilerek ayraç ' +
        'SAYILMAZ, çünkü adların içinde geçebilir. BOŞ SATIR o pini ATLAR — adını ' +
        'SİLMEZ. Satır sayısı pin sayısından ({n}) fazlaysa fazlası yok sayılır, azsa kalan pinlere dokunulmaz.',
      'ui.insp.paste.preview': 'Önizleme: {summary}',
      'ui.insp.paste.overwrites': '⚠ EZİLECEK adlar: {list}',
      'ui.insp.paste.noPreview': 'Önizleme üretilemedi.',
      'ui.insp.paste.apply': 'Önizlemeyi Onayla ve Uygula',
      'ui.insp.paste.apply.title': 'Önce onay kutusu çıkar; kaç pine yazılacağını ve hangi adların ezileceğini gösterir.',
      'ui.insp.paste.noRows': 'Yapıştırılacak satır yok.',
      'ui.insp.paste.nothing': 'Yazılacak bir şey yok: {summary}',
      'ui.insp.paste.colNum': 'PİN ETİKETİ',
      'ui.insp.paste.colSignal': 'SİNYAL ADI',
      'ui.insp.paste.confirm': '{ref} — yazılacak sütun: {what}\n\n{summary}\n\nUygulansın mı?',
      'ui.insp.paste.doneNum': 'etiketi',
      'ui.insp.paste.doneSignal': 'sinyal adı',
      'ui.insp.paste.done': '{n} pinin {what} yazıldı{skips}{extra}{untouched}.',
      'ui.insp.paste.skips': '; {n} pin boş satır olduğu için atlandı',
      'ui.insp.paste.extra': '; {n} fazla satır yok sayıldı',
      'ui.insp.paste.untouched': '; son {n} pine dokunulmadı',
      /* --- pin tablosu --- */
      'ui.insp.pin.fill': '⟳ Kontakları Bağlı Kablo AWG\'sinden Doldur',
      'ui.insp.pin.fill.title': 'Her pine bağlı kablonun AWG değerine göre kontak boyutu, parça no ve kıvırma aleti önerilir.',
      'ui.insp.pin.filled': '{n} pinin kontak bilgisi dolduruldu.',
      'ui.insp.pin.noWired': 'Bağlı kablosu olan pin bulunamadı.',
      'ui.insp.pin.col.pin': 'Pin',
      'ui.insp.pin.col.signal': 'Sinyal Adı',
      'ui.insp.pin.col.contact': 'Kontak',
      'ui.insp.pin.shellTitle': 'Gövde / ekran bağlantısı',
      'ui.insp.pin.groupTitle': 'Grup: {name}',
      'ui.insp.pin.sigPh': 'ör. ADC1_GND',
      'ui.insp.pin.contactNoAmp': ' · akım değeri doğrulanmamış',
      'ui.insp.pin.contactAmp': ' · {a} A',
      'ui.insp.pin.contactTool': ' · Alet: {tool} / {pos}',
      'ui.insp.pin.mismatchItem': '{num} (kontak {size} ↔ AWG{awg})',
      'ui.insp.pin.used': '{n} bağlantı',
      'ui.insp.pin.free': 'Boş kavite',
      'ui.insp.pin.mismatch': 'Kontak / kablo kesiti uyumsuz: {list}',
      'ui.insp.pin.tableHint': 'Kontak parça numaraları ve kıvırma aletleri M39029 / M22520 referans tablosundan gelir; ' +
        'nihai seçimi konektör üreticisinin veri sayfasından doğrulayın.',
      /* --- terminal --- */
      'ui.insp.kind.terminal': 'Terminal',
      'ui.insp.sec.def': 'Tanım',
      'ui.insp.f.signal': 'Sinyal Adı',
      'ui.insp.f.terminalType': 'Terminal Tipi',
      'ui.insp.sec.mfgDetail': 'İmalat Detayı',
      'ui.insp.f.studSize': 'Cıvata / Stud Boyutu',
      'ui.insp.ph.studSize': 'ör. M5 / #10',
      'ui.insp.f.awgRange': 'Uygun AWG Aralığı',
      'ui.insp.ph.awgRange': 'ör. 22-18',
      'ui.insp.f.insulation': 'Yalıtım',
      'ui.insp.ph.insulation': 'PIDG / yalıtımsız',
      'ui.insp.f.crimpTool': 'Kıvırma Aleti (Crimp Tool)',
      'ui.insp.ph.crimpTool': 'ör. M22520/5-01',
      'ui.insp.term.stripHint': 'Kesim uzunluğu hesabında bu ucun payıdır. Boş bırakılırsa Kesim Listesi ' +
        'sayfasındaki genel terminal payı kullanılır; o da boşsa kesim boyu üretilmez. ' +
        'Değer terminalin veri sayfasındaki namlu boyundan girilmelidir.',
      /* --- demet noktası --- */
      'ui.insp.kind.node': 'Demet Noktası',
      'ui.insp.f.nodeType': 'Nokta Tipi',
      'ui.insp.node.wireCount': 'Bu noktaya bağlı kablo sayısı: {n}',
      'ui.insp.sec.splice': 'Ek (Splice) Detayı',
      'ui.insp.f.spliceMethod': 'Birleştirme Yöntemi',
      'ui.insp.f.splicePN': 'Splice Parça No',
      'ui.insp.ph.splicePN': 'ör. D-436-36',
      'ui.insp.f.sleevePN': 'Manşon / Kılıf P/N',
      'ui.insp.sec.ground': 'Topraklama Detayı',
      'ui.insp.f.groundPN': 'Topraklama Noktası P/N',
      'ui.insp.ph.groundPN': 'ör. şase civatası M5',
      'ui.insp.node.groundChip': 'Topraklama noktasına çekilen kablolar varsayılan olarak yeşil/sarı renklendirilir.',
      /* --- eleman --- */
      'ui.insp.kind.component': 'Eleman',
      'ui.insp.f.value': 'Değer',
      'ui.insp.ph.value': 'ör. 1N4007 / 10k',
      'ui.insp.f.compType': 'Eleman Tipi',
      'ui.insp.f.rating': 'Anma Değeri / Rating',
      'ui.insp.ph.rating': 'ör. 1A / 1000V / 5A 250V',
      'ui.insp.comp.polar': 'Bu eleman kutupludur — uç sırasına dikkat edin ({pins}).',
      'ui.insp.sec.leads': 'Uçlar',
      'ui.insp.comp.col.lead': 'Uç',
      'ui.insp.comp.notConnected': 'Bağlanmadı',
      /* --- kablo --- */
      'ui.insp.kind.wire': 'Kablo Bağlantısı',
      'ui.insp.sec.connection': 'Bağlantı',
      'ui.insp.wire.swap': 'Uçları Yer Değiştir',
      'ui.insp.wire.label': 'Bağlantı Adı: {label}',
      'ui.insp.chk.labelOverride': 'Bağlantı adını elle belirle',
      'ui.insp.f.customLabel': 'Özel Bağlantı Adı',
      'ui.insp.sec.wireProps': 'Kablo Özellikleri',
      'ui.insp.opt.standalone': '— bağımsız damar —',
      'ui.insp.f.ownerCable': 'Ait Olduğu Kablo',
      'ui.insp.opt.pickConductor': '— damar seçin —',
      'ui.insp.wire.shieldCond': 'EKRAN',
      'ui.insp.wire.condN': 'Damar {n}',
      'ui.insp.f.conductor': 'Damar',
      'ui.insp.f.cableStock': '{ref} Kablosunun EHSİM Stok No',
      'ui.insp.f.cableStock.hint': 'Damarın kendi stok numarası boşsa malzeme listesine bu değer yazılır.',
      'ui.insp.f.cableType': 'Kablo Tipi',
      'ui.insp.f.awg': 'AWG',
      'ui.insp.wire.suggestContact': 'AWG{awg} için önerilen kontak: boyut {size} · {a} A{tool}',
      'ui.insp.wire.suggestTool': ' · alet {tool}',
      'ui.insp.f.color': 'Renk',
      'ui.insp.f.cablePN': 'Kablo Parça Numarası',
      'ui.insp.ph.cablePN': 'ör. M22759/16-22-9',
      'ui.insp.wire.pnUndefined': '— kablo kaydında tanımsız —',
      'ui.insp.wire.shielded': '⛨ Ekranlı — ',
      'ui.insp.wire.unshielded': 'Ekransız — ',
      'ui.insp.wire.shieldOff': 'Ekranı Kaldır ({type})',
      'ui.insp.wire.shieldOn': 'Ekranlı Yap ({type})',
      'ui.insp.wire.shieldBtn.title': 'Ekran, kablo tipinin parçasıdır; bu düğme eş tipe geçirir.',
      'ui.insp.f.shieldTerm': 'Ekran Sonlandırma',
      'ui.insp.ph.shieldTerm': 'ör. J1 gövdesine 360° backshell',
      'ui.insp.chk.shieldedOld': 'Ekranlı (shielded)',
      'ui.insp.wire.fix': 'Bu Damarı Kurallara Göre Düzelt',
      'ui.insp.wire.fix.title': 'Türetilen alanları yeniden hesaplar, anlamsız alanları temizler. Yalnızca bu damarı etkiler.',
      'ui.insp.wire.noAutoFix': 'Otomatik düzeltilebilecek bir alan yok; kalan uyarılar elle çözülmeli.',
      'ui.insp.sec.protection': 'Koruma ve Etiketleme',
      'ui.insp.f.sleeveType': 'Kılıf / Koruma',
      'ui.insp.f.markerWire': 'Kablo Etiketi (Marker)',
      'ui.insp.sec.load': 'Elektriksel Yük',
      'ui.insp.f.currentA': 'Akım (A)',
      'ui.insp.f.voltageV': 'Gerilim (V)',
      'ui.insp.wire.ampacity': 'AWG{awg} için tipik taşıma kapasitesi ≈ {cap} A{load}',
      'ui.insp.wire.ampacityLoad': ' (tanımlı yük: {a} A)',
      'ui.insp.sec.assemblyNote': 'Montaj Notu',
      'ui.insp.ph.assemblyNote': 'Bu bağlantıya özel montaj talimatı...',
      /* --- uzunluk ve demet parçaları --- */
      'ui.insp.sec.length': 'Uzunluk',
      'ui.insp.badge.segment': 'PARÇA',
      'ui.insp.badge.manual': 'ELLE',
      'ui.insp.f.lengthSource': 'Uzunluk Kaynağı',
      'ui.insp.len.manual': 'Elle girilen boy',
      'ui.insp.len.segment': 'Demet parçalarından türet',
      'ui.insp.len.sourceHint': 'Boy aslında telin değil, telin geçtiği demet parçasının özelliğidir. ' +
        'Parça kipinde aynı parçadan geçen bütün teller tek bir boyu paylaşır.',
      'ui.insp.len.derived': 'Boy demet parçalarından türetiliyor: {mm} mm.',
      'ui.insp.f.lengthMm': 'Uzunluk (mm)',
      'ui.insp.len.lockedWhy': 'Demet parçalarından türetildi; parçanın boyunu aşağıdaki çizelgeden değiştirin.',
      'ui.insp.len.sumHint': 'Geçtiği {n} parçanın toplamı.',
      'ui.insp.len.sumFail': 'Parça toplamı hesaplanamadı; son bilinen değer korunuyor.',
      'ui.insp.f.assemblyLength': 'Takım Uzunluğu (mm)',
      'ui.insp.len.assemblyHint': '{ref} kablosundaki {n} damarın tamamına ve kablo kaydına birlikte yazılır.{extra}',
      'ui.insp.len.assemblyMixed': ' (Şu an damarların uzunlukları farklı.)',
      'ui.insp.len.path': 'Telin yolu: {path}',
      'ui.insp.len.segHint': 'Buradaki boy PARÇAYA yazılır; aynı parçadan geçen bütün tellerin boyu birlikte değişir.',
      'ui.insp.len.createSegs': 'Bu Yolun Demet Parçalarını Oluştur',
      'ui.insp.len.createSegs.title': 'Diyagramdaki bütün tel uçlarından eksik demet parçalarını üretir. Var olan parçalara dokunmaz.',
      'ui.insp.len.created': '{n} demet parçası oluşturuldu. Boylar mevcut tel boylarından tohumlandı; ' +
        'çok parçalı yollarda boy 0 bırakıldı ve elle girilmelidir.',
      'ui.insp.len.routeHint': 'Tel birden çok parçadan geçiyorsa (J1 → BP1 → J2) aradaki noktaları buraya ekleyin; ' +
        'boy o parçaların toplamı olur.',
      'ui.insp.f.route': 'Geçtiği Ara Noktalar',
      'ui.insp.cut.ok': '✂ Kesim boyu: {cut} mm  =  güzergâh {route} + uç payları {allow}{service}',
      'ui.insp.cut.service': ' + servis kıvrımı {mm}',
      'ui.insp.cut.noService': ' (servis kıvrımı uygulanmadı)',
      'ui.insp.cut.fail': '✂ Kesim boyu hesaplanamadı — {why}',
      'ui.insp.cut.missing': 'eksik veri.',
      'ui.insp.cut.hint': 'Paylar ve kaynakları Malzeme Listesi sayfasındaki Kesim Listesi bölümünde düzenlenir.',
      'ui.insp.seg.col.segment': 'Parça',
      'ui.insp.seg.col.between': 'Arası',
      'ui.insp.seg.col.length': 'Boy (mm)',
      'ui.insp.seg.col.shared': 'Paylaşan',
      'ui.insp.seg.wires': '{n} tel',
      'ui.insp.route.missing': '— bulunamayan öğe —',
      'ui.insp.route.up': 'Yukarı taşı',
      'ui.insp.route.remove': 'Ara noktayı çıkar',
      'ui.insp.opt.addRoute': '— ara nokta ekle —',
      /* --- damar grupları --- */
      'ui.insp.grp.twisted-pair': 'Bükümlü Çift Yap',
      'ui.insp.grp.twisted-triple': 'Bükümlü Üçlü Yap',
      'ui.insp.grp.twisted-quad': 'Bükümlü Dörtlü Yap',
      'ui.insp.grp.bundle': 'Demet Olarak Grupla',
      'ui.insp.grp.shielded-group': 'Ortak Ekranlı Grup Yap',
      'ui.insp.grp.makeGeneric': '{name} Yap',
      'ui.insp.grp.fallbackName': 'Grup',
      'ui.insp.wl.col.link': 'Bağlantı',
      'ui.insp.wl.col.awg': 'AWG',
      'ui.insp.wl.col.color': 'Renk',
      'ui.insp.wl.thisWire': '  (bu kablo)',
      'ui.insp.grp.removed': '{ref} grubu kaldırıldı — tek damar kalan grup fiziksel olarak anlamsızdır.',
      'ui.insp.grp.demoted': '{ref} artık damar demeti (bundle) — üye sayısı büküm tipine uymadığı için büküm iddiası kaldırıldı.',
      'ui.insp.grp.removedWire': 'Kablo gruptan çıkarıldı.',
      'ui.insp.sec.wireGroup': 'Damar Grubu (Büküm / Demet)',
      'ui.insp.grp.none': 'Bu kablo bir damar grubuna bağlı değil. Bükümlülük tek bir kablonun özelliği değildir; ' +
        'bükümlü çift için kanvasta Ctrl (veya Shift) ile 2 kabloyu birlikte seçip "Bükümlü Çift Yap" düğmesini kullanın.',
      'ui.insp.grp.legacyTwist': 'Eski projeden gelen "bükümlü" işareti korunuyor, ancak birlikte sarıldığı damar tanımlı değil. ' +
        'İmalat için eşiyle birlikte seçip bükümlü çift tanımlamanız önerilir.',
      'ui.insp.f.twistPerM': 'Büküm / metre',
      'ui.insp.ph.twistPerM': 'ör. 12 tur/m',
      'ui.insp.grp.clearLegacy': 'Eski Büküm İşaretini Kaldır',
      'ui.insp.grp.clearLegacy.title': 'Yalnızca bu kablodaki eski işareti siler; grup oluşturmaz.',
      'ui.insp.grp.dissolveX.title': 'Grubu çöz (kablolar silinmez)',
      'ui.insp.grp.dissolved': '{ref} grubu çözüldü; kablolar korundu.',
      'ui.insp.f.twistPerMGroup': 'Büküm / metre (grup düzeyinde)',
      'ui.insp.grp.twistHint': 'Değer gruptaki tüm damarlara yansıtılır.',
      'ui.insp.chk.groupShield': 'Grubun ortak ekranı var',
      'ui.insp.f.groupNote': 'Grup Notu',
      'ui.insp.grp.removeWire': 'Bu Kabloyu Gruptan Çıkar',
      'ui.insp.grp.removeWire.title': 'Kablo silinmez, yalnızca grup üyeliği kalkar.',
      'ui.insp.grp.warning': 'Grup uyarısı: {list}',
      'ui.insp.sec.groupCreate': 'Damar Grubu Oluştur',
      'ui.insp.f.twistStep': 'Büküm Adımı (tur/m)',
      'ui.insp.grp.twistStepHint': 'Bükümlü tipler için kaydedilir; ör. 12 tur/m',
      'ui.insp.grp.created': '{name} oluşturuldu.',
      'ui.insp.grp.explain': 'Bükümlü çift/üçlü iki veya daha fazla damarın birbirine sarılmasıdır; ' +
        'tek kablo üzerinden işaretlenemez. Bir damar aynı anda yalnızca bir büküm grubunda olabilir, ' +
        'ancak ayrıca bir demetin içinde yer alabilir.',
      'ui.insp.sec.existingGroups': 'Seçimdeki Mevcut Gruplar',
      'ui.insp.grp.dissolve': 'Grubu Çöz',
      'ui.insp.grp.dissolve.title': 'Kablolar silinmez, yalnızca grup kalkar.',
      /* --- toplu düzenleme (kablo) --- */
      'ui.insp.sec.bulk': 'Toplu Düzenleme',
      'ui.insp.bulk.mixed': '— karışık, değiştirmek için seçin —',
      'ui.insp.bulk.awgOpt': 'AWG {a}',
      'ui.insp.bulk.skipNote': ' {n} damar atlandı (değer kablo kaydından geliyor).',
      'ui.insp.bulk.awgDone': '{n} kablonun kesiti AWG{v} yapıldı.{skip}',
      'ui.insp.bulk.awgMixed': 'Seçili kablolarda farklı değerler var.',
      'ui.insp.bulk.awgSame': 'Şu an hepsi: AWG{v}',
      'ui.insp.bulk.lenMixed': 'Seçili kablolarda farklı uzunluklar var; girilen değer hepsine uygulanır. ',
      'ui.insp.bulk.lenSeg': '{n} tel demet parçası kipinde — boyları parçadan türetildiği için değişmez.',
      'ui.insp.bulk.lenDone': '{n} telin boyu değişti; {seg} tel demet parçası kipinde olduğu için atlandı.',
      'ui.insp.bulk.colorMixed': 'Seçili kablolarda farklı renkler var; seçim, rengi kablo kaydından gelmeyen damarlara uygulanır.',
      'ui.insp.bulk.colorSame': 'Rengi kablo kaydından gelen damarlar değişmez.',
      'ui.insp.bulk.sleeveMixed': 'Seçili kablolarda farklı kılıf tipleri var.',
      'ui.insp.bulk.sleeveSame': 'Şu an hepsi: {v}',
      'ui.insp.bulk.typeUnusable': 'Seçili damarların hiçbirine verilemez: {note}',
      'ui.insp.bulk.typeHint': 'Büküm bilgisi kablo tipinden değil, damar grubundan gelir.',
      'ui.insp.bulk.typeSkipped': '{n} damar değiştirildi; {s} damarda bu tip geçersiz ({list}).',
      'ui.insp.bulk.typeDone': '{n} damarın tipi değişti ve bağımlı alanlar tutarlandı.',
      /* --- çoklu kablo seçimi --- */
      'ui.insp.kind.wiresSel': 'Seçili Kablolar',
      'ui.insp.multi.wireCount': '{n} bağlantı',
      'ui.insp.sec.selectedWires': 'Seçili Kablolar ({n})',
      'ui.insp.multi.totalLen': 'Toplam kablo boyu: {mm} mm',
      /* --- toplu düzenleme (kablo dışı) --- */
      'ui.insp.bulk.nothing': 'Seçili {n} öğede "{field}" zaten bu değerde; hiçbir şey yazılmadı.',
      'ui.insp.bulk.clearConfirm': '"{field}" alanı {n} öğede DOLU ve boşaltılacak ({list}).\n\nBoşaltılsın mı?',
      'ui.insp.bulk.written': '{n} öğenin "{field}" alanı yazıldı{rest}',
      'ui.insp.bulk.writtenSame': ' ({n} öğede değer zaten aynıydı).',
      'ui.insp.sec.bulkKind': 'Toplu Düzenleme — {kind}',
      'ui.insp.bulk.selected': 'Seçili {n} {kind}: {list}',
      'ui.insp.bulk.noFields': 'Bu tür için toplu düzenlenebilir alan tanımlı değil.',
      'ui.insp.bulk.mixedHint': 'Seçili öğelerde farklı değerler var; alan bilerek boş bırakıldı.',
      'ui.insp.bulk.sameHint': 'Şu an hepsi: {v}',
      'ui.insp.bulk.mixedMassHint': 'Seçili öğelerde farklı kütleler var; alan bilerek boş bırakıldı. ',
      'ui.insp.bulk.mixedTextHint': 'Seçili öğelerde farklı değerler var; alan bilerek boş bırakıldı. ',
      'ui.insp.bulk.mixedPh': '— karışık —',
      'ui.insp.bulk.footer': 'Bir alan YALNIZCA dokunulduğunda yazılır; panelin açılması hiçbir şeyi ' +
        'değiştirmez. Karışık alanlar bilerek boş görünür — ilk öğenin değeri ' +
        'gösterilseydi, dokunulmamış bir alan kaydederken hepsini ezerdi. Her ' +
        'yazı tek bir geri alma adımıdır: Ctrl+Z değişikliğin tamamını geri alır.',
      /* --- çoklu seçim --- */
      'ui.insp.kind.multi': 'Çoklu Seçim',
      'ui.insp.multi.count': '{n} öğe',
      'ui.insp.sec.selSummary': 'Seçim Özeti',
      'ui.insp.multi.kindCount': '{kind}: {n} adet',
      /* --- boş panel --- */
      'ui.insp.empty.lead': 'Düzenlemek için kanvastan bir öğe seçin.',
      'ui.insp.empty.tip1': 'Kablo çizmek için bir pine, sonra hedef pine tıklayın.',
      'ui.insp.empty.tip2': 'Taşımak için başlık çubuğundan sürükleyin.',
      'ui.insp.empty.tip3': 'Yakınlaştırma: fare tekerleği · Kaydırma: sağ tuşla sürükleme',
      'ui.insp.empty.tip4': 'Çoklu seçim: Ctrl (veya Shift) ile tıklayın — 2 kablo seçince bükümlü çift yapabilirsiniz.',
      'ui.insp.empty.tip5': 'Seçili öğeyi silmek için Delete tuşuna basın.'
    },
    en: {
      /* v2.15.0 — denetçinin kalan metinleri */
      'ui.insp.x.connector': 'Connector',
      'ui.insp.x.power': 'Power',
      'ui.insp.x.segment': 'Segment',
      'ui.insp.x.between': 'Between',
      'ui.insp.x.shared': 'Shared by',
      'ui.insp.x.undef': '— undefined —',
      'ui.insp.x.missingItem': '— missing item —',
      'ui.insp.x.noChange': '— no change —',
      'ui.insp.x.empty': '— empty —',
      'ui.insp.x.mixed': '— mixed —',
      'ui.insp.x.mixedPick': '— mixed, choose to change —',
      'ui.insp.x.moveUp': 'Move up',
      'ui.insp.x.removeVia': 'Remove waypoint',
      'ui.insp.x.segBadge': 'SEGMENT',
      'ui.insp.x.connection': 'Connection',
      'ui.insp.x.connectionSuffix': ' connection',
      'ui.insp.len.source': 'Length Source',
      'ui.insp.len.deriveFromSeg': 'Derive from harness segments',
      'ui.insp.len.derivedPrefix': 'Length derived from harness segments: ',
      'ui.insp.len.why1': 'Length is a property of the harness segment the wire runs through, not of the wire itself. ',
      'ui.insp.len.why2': 'In segment mode every wire through the same segment shares one length.',
      'ui.insp.len.derivedHint': 'Derived from harness segments; change the segment length in the table below.',
      'ui.insp.len.passesPrefix': 'Passes through ',
      'ui.insp.len.segSumSuffix': ' segments in total.',
      'ui.insp.len.sumFailed': 'Segment total could not be computed; the last known value is kept.',
      'ui.insp.len.assyLen': 'Assembly Length (mm)',
      'ui.insp.len.allCores': ' cores and the cable record are written together.',
      'ui.insp.len.coresDiffer': ' (Core lengths currently differ.)',
      'ui.insp.len.writesToSeg': 'This length is written to the SEGMENT; every wire through that segment changes together.',
      'ui.insp.len.buildSegs': 'Create Harness Segments For This Path',
      'ui.insp.len.segsCreated': ' harness segments created. Lengths were seeded from existing wire lengths; ',
      'ui.insp.len.multiZero': 'on multi-segment paths the length was left at 0 and must be entered manually.',
      'ui.insp.len.buildAllHint': 'Creates the missing harness segments from every wire end in the diagram. Existing segments are untouched.',
      'ui.insp.len.viaHint1': 'If the wire runs through several segments (J1 → BP1 → J2), add the intermediate points here; ',
      'ui.insp.len.viaHint2': 'the length becomes the sum of those segments.',
      'ui.insp.len.viaPoints': 'Intermediate Points',
      'ui.insp.len.cutRoute': ' mm  =  route ',
      'ui.insp.len.cutEnds': ' + end allowances ',
      'ui.insp.len.cutService': ' + service loop ',
      'ui.insp.len.cutNoService': ' (service loop not applied)',
      'ui.insp.len.cutFailed': '✂ Cut length could not be computed — ',
      'ui.insp.len.allowanceHint': 'Allowances and their sources are edited in the Cut List section of the Bill of Materials page.',
      'ui.insp.grp.removedSingle': ' group removed — a group with a single core left is physically meaningless.',
      'ui.insp.grp.demotedBundle': ' is now a bundle — the twist claim was dropped because the member count does not match the twist type.',
      'ui.insp.grp.detached': 'Wire removed from the group.',
      'ui.insp.grp.title': 'Core Group (Twist / Bundle)',
      'ui.insp.grp.noneHint1': 'This wire is not part of a core group. Twisting is not a property of a single wire; ',
      'ui.insp.grp.noneHint2': 'for a twisted pair select 2 wires on the canvas with Ctrl (or Shift) and use the "Make Twisted Pair" button.',
      'ui.insp.grp.legacy1': 'The "twisted" flag from an older project is kept, but the core it is wound with is not defined. ',
      'ui.insp.grp.legacy2': 'For manufacturing, select it together with its mate and define a twisted pair.',
      'ui.insp.grp.twistPerM': 'Twists / metre',
      'ui.insp.grp.clearLegacyHint': 'Clears only the legacy flag on this wire; it does not create a group.',
      'ui.insp.grp.twistPerMGroup': 'Twists / metre (group level)',
      'ui.insp.grp.appliesAll': 'The value is applied to every core in the group.',
      'ui.insp.grp.sharedShield': 'The group has a common shield',
      'ui.insp.grp.shieldTerm': 'Shield Termination',
      'ui.insp.grp.shieldTermPh': 'e.g. 360° backshell to the J1 shell',
      'ui.insp.grp.detachBtn': 'Remove This Wire From The Group',
      'ui.insp.grp.detachHint': 'The wire is not deleted, only its group membership is removed.',
      'ui.insp.grp.warnPrefix': 'Group warning: ',
      'ui.insp.grp.btn.twisted-pair': 'Make Twisted Pair',
      'ui.insp.grp.btn.twisted-triple': 'Make Twisted Triple',
      'ui.insp.grp.btn.twisted-quad': 'Make Twisted Quad',
      'ui.insp.grp.btn.bundle': 'Group As Bundle',
      'ui.insp.grp.btn.shielded-group': 'Make Commonly Shielded Group',
      'ui.insp.grp.btn.generic': 'Make {type}',
      'ui.insp.grp.create': 'Create Core Group',
      'ui.insp.grp.pitch': 'Twist Pitch (turns/m)',
      'ui.insp.grp.pitchPh': 'e.g. 12 turns/m',
      'ui.insp.grp.pitchHint': 'Recorded for twisted types; e.g. 12 turns/m',
      'ui.insp.grp.explain1': 'A twisted pair/triple is two or more cores wound around each other; ',
      'ui.insp.grp.explain2': 'it cannot be marked on a single wire. A core can belong to only one twist group at a time, ',
      'ui.insp.grp.explain3': 'but it may additionally sit inside a bundle.',
      'ui.insp.grp.existing': 'Existing Groups In Selection',
      'ui.insp.grp.dissolveBtn': 'Dissolve Group',
      'ui.insp.grp.dissolveHint': 'The wires are not deleted, only the group is removed.',
      'ui.insp.bulk.title': 'Bulk Edit',
      'ui.insp.bulk.titlePrefix': 'Bulk Edit — ',
      'ui.insp.bulk.allNow': 'Currently all: ',
      'ui.insp.bulk.allNowAwg': 'Currently all: AWG',
      'ui.insp.bulk.selPrefix': 'Selected ',
      'ui.insp.bulk.skippedFromCable': ' cores skipped (the value comes from the cable record).',
      'ui.insp.bulk.done': ' done.',
      'ui.insp.bulk.diffValues': 'The selected wires have different values.',
      'ui.insp.bulk.lenChanged': ' wire lengths changed; ',
      'ui.insp.bulk.skippedSegMode': ' wires were skipped because they are in harness-segment mode.',
      'ui.insp.bulk.diffLengths': 'The selected wires have different lengths; the entered value is applied to all of them. ',
      'ui.insp.bulk.segModeNote': ' wires are in harness-segment mode — their lengths are derived from the segment and will not change.',
      'ui.insp.bulk.diffColors': 'The selected wires have different colours; the choice is applied to cores whose colour does not come from the cable record.',
      'ui.insp.bulk.colorFromCable': 'Cores whose colour comes from the cable record are unchanged.',
      'ui.insp.bulk.covering': 'Sleeve / Covering',
      'ui.insp.bulk.diffCovering': 'The selected wires have different sleeve types.',
      'ui.insp.bulk.noneAccept': 'Cannot be applied to any selected core: ',
      'ui.insp.bulk.coresChanged': ' cores changed; ',
      'ui.insp.bulk.typeInvalid': ' cores reject this type (',
      'ui.insp.bulk.typeChanged': ' cores changed type and their dependent fields were reconciled.',
      'ui.insp.bulk.twistFromGroup': 'Twist information comes from the core group, not from the cable type.',
      'ui.insp.bulk.selWires': 'Selected Wires',
      'ui.insp.bulk.selWiresPrefix': 'Selected Wires (',
      'ui.insp.bulk.inItems': ' items "',
      'ui.insp.bulk.alreadyValue': '" already have this value; ',
      'ui.insp.bulk.nothingWritten': 'nothing was written.',
      'ui.insp.bulk.fieldIs': '" field is ',
      'ui.insp.bulk.willClear': ' items are FILLED and will be cleared (',
      'ui.insp.bulk.ofItems': ' items\\u2019 "',
      'ui.insp.bulk.fieldWritten': '" field written',
      'ui.insp.bulk.sameAlready': ' items already had the same value).',
      'ui.insp.bulk.mixedBlank': 'The selected items have different values; the field is intentionally left blank.',
      'ui.insp.bulk.mixedMass': 'The selected items have different masses; the field is intentionally left blank. ',
      'ui.insp.bulk.mixedBlank2': 'The selected items have different values; the field is intentionally left blank. ',
      'ui.insp.bulk.rule1': 'A field is written ONLY when you touch it; opening the panel changes ',
      'ui.insp.bulk.rule2': 'nothing. Mixed fields intentionally appear blank — if the first item\\u2019s value ',
      'ui.insp.bulk.rule3': 'were shown, an untouched field would overwrite them all on save. Each ',
      'ui.insp.bulk.rule4': 'write is a single undo step: Ctrl+Z reverts the whole change.',
      'ui.insp.sel.multi': 'Multiple Selection',
      'ui.insp.sel.items': ' items',
      'ui.insp.sel.summary': 'Selection Summary',
      'ui.insp.sel.delete': 'Delete (Delete key)',
      'ui.insp.hint.pick': 'Select an item on the canvas to edit it.',
      'ui.insp.hint.wire': 'To draw a wire click one pin, then the target pin.',
      'ui.insp.hint.move': 'Drag by the title bar to move.',
      'ui.insp.hint.zoom': 'Zoom: mouse wheel · Pan: right-button drag',
      'ui.insp.hint.multi': 'Multiple selection: click with Ctrl (or Shift) — selecting 2 wires lets you make a twisted pair.',
      'ui.insp.hint.del': 'Press Delete to remove the selected item.',
      'ui.insp.f.refDes': 'Reference (Ref Des)',
      'ui.insp.f.refDes.hint': 'Must be unique across the project. A difference in letter case or in leading/trailing ' +
        'whitespace does not remove a clash; all entity kinds share the same name space.',
      'ui.insp.opt.notAllowed': '  — not available for this conductor',
      'ui.insp.v.undefined': '— undefined —',
      'ui.insp.v.empty': '— empty —',
      'ui.insp.opt.unselected': '— not selected —',
      'ui.insp.opt.noChange': '— leave unchanged —',
      'ui.insp.color.none': 'No colour selected',
      'ui.insp.f.colorBase': 'Base Colour',
      'ui.insp.f.colorStripe': 'Stripe (Tracer)',
      'ui.insp.mixedSuffix': '  · mixed',
      'ui.insp.del.title': 'Delete (Delete key)',
      'ui.insp.f.stockNo': 'EHSİM Stock No',
      'ui.insp.lib.unverified': 'The entry was added as UNVERIFIED. Until an administrator approves it, it carries this badge in the library and the Bill of Materials.',
      'ui.insp.lib.locked': 'Comes from the library entry — it cannot be changed on this screen. To use a different part, detach the library link; if the entry itself is wrong, correct it in the Library Manager.',
      'ui.insp.stock.shared': 'This number is written to the SHARED library; after entering it you can only correct it for a short while.',
      'ui.insp.stock.window': 'You are correcting a number you entered. Your correction window closes in {n} minutes.',
      'ui.insp.stock.diverged': 'The number in this project ({proje}) differs from the library ({kutuphane}). The Bill of Materials uses the project value.',
      'ui.insp.ehsim.hint': 'The company\'s own internal stock number; independent of the manufacturer part number.',
      'ui.insp.f.note': 'Note',
      'ui.insp.f.massG': 'Mass (g)',
      'ui.insp.mass.hint': 'Feeds the weight breakdown on the Bill of Materials page. If left empty the mass counts as ' +
        'UNKNOWN (not zero) and is excluded from the total. The value must be taken from the part datasheet.',
      'ui.insp.mass.negative': 'Mass cannot be negative.',
      'ui.insp.f.massPerM': 'Mass per Metre (g/m)',
      'ui.insp.massPerM.locked': '— not entered on this conductor —',
      'ui.insp.massPerM.lockedHint': ' The weight of the whole cable will be written on the cable record the day its ' +
        'physical length enters the model; a number written on the conductor would falsify today\'s total.',
      'ui.insp.massPerM.present': '⚠ {v} g/m is entered on this conductor but is NOT INCLUDED in the mass calculation. ' +
        'The value was not deleted; it becomes valid again if the cable record returns to a single conductor.',
      'ui.insp.massPerM.negative': 'Mass per metre cannot be negative.',
      'ui.insp.massPerM.known': 'The catalog computes {g} g/m for this cable ({src}). ' +
        'If you enter a value here the catalog calculation is OVERRIDDEN and the Bill of Materials uses the mass as ' +
        '"entered manually" — your own weighed value outranks the catalog.',
      'ui.insp.massPerM.assumed': 'The cable type could not be resolved; the mass is currently computed by ASSUMING {g}' +
        ' g/m from {src}. A value entered here replaces that assumption and the cable leaves the ' +
        '"computed with the default type" count.',
      'ui.insp.massPerM.unknown': 'The catalog does not know the mass per metre of this cable ({src}) and does NOT ' +
        'INVENT a number. While the field stays empty the cable counts as an "item with unknown mass" in the Bill of ' +
        'Materials. Entering a weighed / datasheet-verified value closes that line.',
      'ui.insp.massPerM.unit': ' The unit is GRAMS PER METRE (not the whole part). If left empty the mass counts as ' +
        'UNKNOWN — not zero.',
      'ui.insp.massPerM.override': 'This cable uses the {v} g/m you entered, not the catalog value ({g} g/m).',
      'ui.insp.lib.fromProject': 'Generated from the project: {ref}',
      'ui.insp.lib.unlinked': 'Library link removed.',
      'ui.insp.lib.applyAnyway': '{warn}\n\nApply the record anyway?',
      'ui.insp.lib.cancelled': 'Operation cancelled; the connector was not touched.',
      'ui.insp.lib.proceed': '{warn}\n\nContinue?',
      'ui.insp.lib.pinFail': 'The pin count could not be set; the record was not applied.',
      'ui.insp.lib.applied': 'The "{name}" record was applied to connector {ref}',
      'ui.insp.lib.resized': 'the pin count was changed {from} → {to}',
      'ui.insp.lib.askPins': 'the record is produced in {list} cavity variants; ' +
        'which one is wanted was NOT DECIDED — choose it in the Pins section',
      'ui.insp.lib.fitChip': 'Pin count ({n}): {fit} — {reason}',
      'ui.insp.lib.source': 'This connector comes from a library record: {name}{kind}',
      'ui.insp.lib.kindUser': '  (user record)',
      'ui.insp.lib.kindBuiltin': '  (built-in record)',
      'ui.insp.lib.show': 'Show in Library',
      'ui.insp.lib.show.title': 'Opens the library manager on this record',
      'ui.insp.lib.missing': 'The linked library record ({id}) was not found on this computer. ' +
        'The button below saves the connector again.',
      'ui.insp.lib.add': '＋ Add This Connector to the Library',
      'ui.insp.lib.add.title': 'Creates a library record from the connector\'s current fields and links this connector to it',
      'ui.insp.lib.noName': 'The connector\'s "Name / Function" field is empty; it was not added to the library.',
      'ui.insp.lib.added': 'Added to the library: {name}',
      'ui.insp.lib.hint': 'Connectors not chosen from the library live only in this project. Once you save it, the ' +
        'symbol, gender, face layout, accessories and part number come ready in the next project. The record carries ' +
        'the connector\'s CURRENT pin count ({n}) as a typical value; enter the part number BEFORE saving.',
      'ui.insp.kind.connector': 'Connector',
      'ui.insp.sec.identity': 'Identity',
      'ui.insp.opt.fromLibrary': '— choose from the library —',
      'ui.insp.f.libEntry': 'Library Record',
      'ui.insp.f.libEntry.hint': 'The choice fills the symbol, shell, numbering, default accessories and — if the record ' +
        'defines a single cavity count — the PIN COUNT as well.',
      'ui.insp.f.name': 'Name / Function',
      'ui.insp.f.partNumber': 'Part Number',
      'ui.insp.f.manufacturer': 'Manufacturer',
      'ui.insp.f.family': 'Family / Series',
      'ui.insp.f.gender': 'Gender',
      'ui.insp.f.mountType': 'Mount Type',
      'ui.insp.f.symbol': 'Drawing Symbol',
      'ui.insp.sec.shell': 'Shell',
      'ui.insp.badge.present': 'YES',
      'ui.insp.badge.absent': 'NO',
      'ui.insp.chk.shell': 'The connector has a metal shell',
      'ui.insp.chk.shellGnd': 'Shell is groundable (shield / chassis ground point)',
      'ui.insp.f.shellSize': 'Shell Size',
      'ui.insp.ph.shellSize': 'e.g. 13',
      'ui.insp.f.keying': 'Keying',
      'ui.insp.ph.keying': 'N / A / B / C / D / E',
      'ui.insp.f.shellStyle': 'Shell Style',
      'ui.insp.ph.shellStyle': 'e.g. MIL-DTL-38999 Series III',
      'ui.insp.f.material': 'Material',
      'ui.insp.ph.material': 'Aluminium / Composite',
      'ui.insp.f.finish': 'Finish',
      'ui.insp.ph.finish': 'Cadmium / Zn-Ni',
      'ui.insp.shell.chip': 'The shell appears as "SH" in the pin list; shield wires can be connected directly to it.',
      'ui.insp.sec.accessories': 'Accessories',
      'ui.insp.f.bootType': 'Boot Type',
      'ui.insp.f.bootPN': 'Boot Part No',
      'ui.insp.f.bootLen': 'Boot Length (mm)',
      'ui.insp.f.bootStock': 'Boot EHSİM Stock No',
      'ui.insp.f.bootMass': 'Boot Mass (g)',
      'ui.insp.f.backshellType': 'Backshell Type',
      'ui.insp.f.backshellPN': 'Backshell Part No',
      'ui.insp.f.backshellStock': 'Backshell EHSİM Stock No',
      'ui.insp.f.backshellMass': 'Backshell Mass (g)',
      'ui.insp.chk.emiBand': 'EMI band (shield termination with a band strap)',
      'ui.insp.chk.strainRelief': 'Strain relief clamp',
      'ui.insp.chk.dustCover': 'Dust cover',
      'ui.insp.f.dustPN': 'Dust Cover Part No',
      'ui.insp.chk.lanyard': 'With lanyard',
      'ui.insp.f.dustStock': 'Dust Cover EHSİM Stock No',
      'ui.insp.chk.lockRing': 'Lock ring / coupling',
      'ui.insp.f.lockPN': 'Lock Ring Part No',
      'ui.insp.f.lockType': 'Lock Type',
      'ui.insp.ph.lockType': 'bayonet / threaded',
      'ui.insp.f.lockStock': 'Lock Ring EHSİM Stock No',
      'ui.insp.chk.jamNut': 'Jam nut',
      'ui.insp.f.jamPN': 'Jam Nut Part No',
      'ui.insp.f.jamStock': 'Jam Nut EHSİM Stock No',
      'ui.insp.chk.grommet': 'Sealing grommet',
      'ui.insp.f.grommetPN': 'Grommet Part No',
      'ui.insp.f.grommetStock': 'Grommet EHSİM Stock No',
      'ui.insp.f.plugPN': 'Sealing Plug P/N (empty cavities)',
      'ui.insp.f.plugQty': 'Plug Quantity',
      'ui.insp.f.plugStock': 'Sealing Plug EHSİM Stock No',
      'ui.insp.plug.fill': 'Fill from the empty cavity count ({n})',
      'ui.insp.f.markerText': 'Connector Marker Text',
      'ui.insp.sec.mfg': 'Manufacturing Dimensions',
      'ui.insp.f.breakout': 'Breakout Distance (mm)',
      'ui.insp.f.strip': 'Strip Length (mm)',
      'ui.insp.f.faceViewSide': 'Face Diagram View Side',
      'ui.insp.sec.face': 'Connector Face',
      'ui.insp.badge.solder': 'SOLDER',
      'ui.insp.badge.contact': 'CONTACT',
      'ui.insp.f.faceLayout': 'Face Layout',
      'ui.insp.f.viewSide': 'View Side',
      'ui.insp.face.rearHint': 'The solder side view is the horizontal mirror of the contact side; pin numbers do not ' +
        'change. Watch out for left–right confusion when fitting wires from this side.',
      'ui.insp.face.frontHint': 'The contact side view shows the connector seen from the mating face. ' +
        'If wiring is done from the solder side, change the view.',
      'ui.insp.sec.numbering': 'Pin Numbering',
      'ui.insp.f.scheme': 'Numbering Scheme',
      'ui.insp.f.customLabels': 'Label List (separate by comma or line)',
      'ui.insp.num.customHint': '{n} labels entered for {cav} cavities.',
      'ui.insp.f.start': 'Start',
      'ui.insp.f.prefix': 'Prefix',
      'ui.insp.ph.prefix': 'e.g. P',
      'ui.insp.f.suffix': 'Suffix',
      'ui.insp.f.rowSize': 'Row Length',
      'ui.insp.f.order': 'Order',
      'ui.insp.chk.reverse': 'Number in reverse order',
      'ui.insp.num.other': 'Other',
      'ui.insp.num.preview': 'Preview: {text}',
      'ui.insp.num.apply': '⟳ Apply the Scheme to the Pins',
      'ui.insp.num.apply.title': 'Overwrites manually entered pin labels.',
      'ui.insp.num.appliedDup': 'Applied — careful: there are clashing labels ({list})',
      'ui.insp.num.applied': 'Pin numbers regenerated.',
      'ui.insp.num.dup': 'Clashing pin label: {list}',
      'ui.insp.num.empties': 'The label of {n} pin(s) is empty.',
      'ui.insp.f.cavityGroups': 'Cavity Groups (for mixed contact sizes)',
      'ui.insp.num.noGroups': 'No group defined — every cavity uses the scheme above. ' +
        'Example: the first 4 cavities power (size 16), the rest signal (size 22).',
      'ui.insp.num.groupN': 'Group {n}',
      'ui.insp.f.groupName': 'Group Name',
      'ui.insp.ph.groupName': 'e.g. Power',
      'ui.insp.f.groupCount': 'Cavity Count',
      'ui.insp.f.groupScheme': 'Scheme',
      'ui.insp.f.contactSize': 'Contact Size',
      'ui.insp.num.addGroup': '＋ Add Cavity Group',
      'ui.insp.sec.pins': 'Pins',
      'ui.insp.f.pinCount': 'Pin Count',
      'ui.insp.pin.hintBase': 'The shell (SH) is not included in this count.',
      'ui.insp.pin.hintSnap': ' Standard cavity counts of the record: {list}.',
      'ui.insp.pin.locked': '🔒 {reason}',
      'ui.insp.pin.detach': 'Break the Link and Release the Pin Count',
      'ui.insp.pin.detach.title': 'Breaks the library link; the part number and shell data coming from the record are cleared.',
      'ui.insp.pin.askWhich': 'This record is produced in {list} cavity variants; the connector has {n} pins. ' +
        'Which one is wanted? (The decision is yours — a wrong choice means a schematic the part number does not describe.)',
      'ui.insp.pin.makeN': 'Make it {n} cavities',
      'ui.insp.pin.changeFail': 'The pin count could not be changed.',
      'ui.insp.pin.detachNote': 'Because the pin count went {from} → {to}, this connector is no longer the library ' +
        'record you chose; the link is BROKEN{fields} Enter the new part number and you can save it to the library ' +
        'with the button below.',
      'ui.insp.pin.detachFields': ' and these fields were cleared: {list}.',
      'ui.insp.pin.detachToast': 'The library link broke{fields}.',
      'ui.insp.pin.detachToastFields': '; cleared fields: {list}',
      'ui.insp.paste.open': '▾ Paste Pin Names',
      'ui.insp.paste.closed': '▸ Paste Pin Names…',
      'ui.insp.paste.title': 'Distributes a column copied from Excel over the pin list. Shows a preview and asks for confirmation.',
      'ui.insp.paste.target': 'Target Column',
      'ui.insp.paste.optSignal': 'Signal Name',
      'ui.insp.paste.optNum': 'Pin Label (cavity number)',
      'ui.insp.paste.targetHint': 'Pin labels are normally produced from the numbering scheme; pasting a list by hand ' +
        'is needed for a manufacturer\'s own cavity arrangement.',
      'ui.insp.paste.ph': 'Copy a column from Excel and paste it here.\nOne pin per line.',
      'ui.insp.paste.list': 'Pasted List',
      'ui.insp.paste.hint': 'The row separator is the newline. In a multi-column copy (tab or semicolon separated) ' +
        'ONLY THE FIRST COLUMN is taken; the comma is deliberately NOT a separator, because names may contain one. ' +
        'AN EMPTY LINE SKIPS that pin — it does not clear its name. If the number of lines exceeds the pin count ' +
        '({n}) the surplus is ignored; if it is fewer, the remaining pins are left untouched.',
      'ui.insp.paste.preview': 'Preview: {summary}',
      'ui.insp.paste.overwrites': '⚠ Names TO BE OVERWRITTEN: {list}',
      'ui.insp.paste.noPreview': 'The preview could not be produced.',
      'ui.insp.paste.apply': 'Confirm the Preview and Apply',
      'ui.insp.paste.apply.title': 'A confirmation box appears first; it shows how many pins will be written and which names will be overwritten.',
      'ui.insp.paste.noRows': 'There is no line to paste.',
      'ui.insp.paste.nothing': 'There is nothing to write: {summary}',
      'ui.insp.paste.colNum': 'PIN LABEL',
      'ui.insp.paste.colSignal': 'SIGNAL NAME',
      'ui.insp.paste.confirm': '{ref} — column to be written: {what}\n\n{summary}\n\nApply?',
      'ui.insp.paste.doneNum': 'label',
      'ui.insp.paste.doneSignal': 'signal name',
      'ui.insp.paste.done': 'The {what} of {n} pin(s) was written{skips}{extra}{untouched}.',
      'ui.insp.paste.skips': '; {n} pin(s) skipped because the line was empty',
      'ui.insp.paste.extra': '; {n} surplus line(s) ignored',
      'ui.insp.paste.untouched': '; the last {n} pin(s) were left untouched',
      'ui.insp.pin.fill': '⟳ Fill Contacts from the Connected Wire AWG',
      'ui.insp.pin.fill.title': 'Suggests contact size, part number and crimp tool from the AWG of the wire connected to each pin.',
      'ui.insp.pin.filled': 'Contact data filled for {n} pin(s).',
      'ui.insp.pin.noWired': 'No pin with a connected wire was found.',
      'ui.insp.pin.col.pin': 'Pin',
      'ui.insp.pin.col.signal': 'Signal Name',
      'ui.insp.pin.col.contact': 'Contact',
      'ui.insp.pin.shellTitle': 'Shell / shield connection',
      'ui.insp.pin.groupTitle': 'Group: {name}',
      'ui.insp.pin.sigPh': 'e.g. ADC1_GND',
      'ui.insp.pin.contactNoAmp': ' · current rating not verified',
      'ui.insp.pin.contactAmp': ' · {a} A',
      'ui.insp.pin.contactTool': ' · Tool: {tool} / {pos}',
      'ui.insp.pin.mismatchItem': '{num} (contact {size} ↔ AWG{awg})',
      'ui.insp.pin.used': '{n} connection(s)',
      'ui.insp.pin.free': 'Empty cavity',
      'ui.insp.pin.mismatch': 'Contact / wire size mismatch: {list}',
      'ui.insp.pin.tableHint': 'Contact part numbers and crimp tools come from the M39029 / M22520 reference table; ' +
        'verify the final choice from the connector manufacturer\'s datasheet.',
      'ui.insp.kind.terminal': 'Terminal',
      'ui.insp.sec.def': 'Definition',
      'ui.insp.f.signal': 'Signal Name',
      'ui.insp.f.terminalType': 'Terminal Type',
      'ui.insp.sec.mfgDetail': 'Manufacturing Detail',
      'ui.insp.f.studSize': 'Bolt / Stud Size',
      'ui.insp.ph.studSize': 'e.g. M5 / #10',
      'ui.insp.f.awgRange': 'Suitable AWG Range',
      'ui.insp.ph.awgRange': 'e.g. 22-18',
      'ui.insp.f.insulation': 'Insulation',
      'ui.insp.ph.insulation': 'PIDG / uninsulated',
      'ui.insp.f.crimpTool': 'Crimp Tool',
      'ui.insp.ph.crimpTool': 'e.g. M22520/5-01',
      'ui.insp.term.stripHint': 'This is the allowance of this end in the cut length calculation. If left empty the ' +
        'general terminal allowance on the Cut List page is used; if that is empty too, no cut length is produced. ' +
        'The value must be taken from the barrel length on the terminal datasheet.',
      'ui.insp.kind.node': 'Harness Point',
      'ui.insp.f.nodeType': 'Point Type',
      'ui.insp.node.wireCount': 'Number of wires connected to this point: {n}',
      'ui.insp.sec.splice': 'Splice Detail',
      'ui.insp.f.spliceMethod': 'Joining Method',
      'ui.insp.f.splicePN': 'Splice Part No',
      'ui.insp.ph.splicePN': 'e.g. D-436-36',
      'ui.insp.f.sleevePN': 'Sleeve P/N',
      'ui.insp.sec.ground': 'Grounding Detail',
      'ui.insp.f.groundPN': 'Ground Point P/N',
      'ui.insp.ph.groundPN': 'e.g. chassis bolt M5',
      'ui.insp.node.groundChip': 'Wires drawn to a ground point are coloured green/yellow by default.',
      'ui.insp.kind.component': 'Component',
      'ui.insp.f.value': 'Value',
      'ui.insp.ph.value': 'e.g. 1N4007 / 10k',
      'ui.insp.f.compType': 'Component Type',
      'ui.insp.f.rating': 'Rating',
      'ui.insp.ph.rating': 'e.g. 1A / 1000V / 5A 250V',
      'ui.insp.comp.polar': 'This component is polarised — mind the lead order ({pins}).',
      'ui.insp.sec.leads': 'Leads',
      'ui.insp.comp.col.lead': 'Lead',
      'ui.insp.comp.notConnected': 'Not connected',
      'ui.insp.kind.wire': 'Wire Connection',
      'ui.insp.sec.connection': 'Connection',
      'ui.insp.wire.swap': 'Swap the Ends',
      'ui.insp.wire.label': 'Connection Name: {label}',
      'ui.insp.chk.labelOverride': 'Set the connection name manually',
      'ui.insp.f.customLabel': 'Custom Connection Name',
      'ui.insp.sec.wireProps': 'Wire Properties',
      'ui.insp.opt.standalone': '— standalone conductor —',
      'ui.insp.f.ownerCable': 'Parent Cable',
      'ui.insp.opt.pickConductor': '— choose a conductor —',
      'ui.insp.wire.shieldCond': 'SHIELD',
      'ui.insp.wire.condN': 'Conductor {n}',
      'ui.insp.f.conductor': 'Conductor',
      'ui.insp.f.cableStock': 'EHSİM Stock No of Cable {ref}',
      'ui.insp.f.cableStock.hint': 'If the conductor has no stock number of its own, this value is written to the bill of materials.',
      'ui.insp.f.cableType': 'Cable Type',
      'ui.insp.f.awg': 'AWG',
      'ui.insp.wire.suggestContact': 'Suggested contact for AWG{awg}: size {size} · {a} A{tool}',
      'ui.insp.wire.suggestTool': ' · tool {tool}',
      'ui.insp.f.color': 'Colour',
      'ui.insp.f.cablePN': 'Cable Part Number',
      'ui.insp.ph.cablePN': 'e.g. M22759/16-22-9',
      'ui.insp.wire.pnUndefined': '— undefined in the cable record —',
      'ui.insp.wire.shielded': '⛨ Shielded — ',
      'ui.insp.wire.unshielded': 'Unshielded — ',
      'ui.insp.wire.shieldOff': 'Remove the Shield ({type})',
      'ui.insp.wire.shieldOn': 'Make it Shielded ({type})',
      'ui.insp.wire.shieldBtn.title': 'The shield is part of the cable type; this button switches to the matching type.',
      'ui.insp.f.shieldTerm': 'Shield Termination',
      'ui.insp.ph.shieldTerm': 'e.g. 360° backshell on the J1 shell',
      'ui.insp.chk.shieldedOld': 'Shielded',
      'ui.insp.wire.fix': 'Fix This Conductor According to the Rules',
      'ui.insp.wire.fix.title': 'Recomputes derived fields and clears meaningless ones. Affects only this conductor.',
      'ui.insp.wire.noAutoFix': 'There is no field that can be fixed automatically; the remaining warnings must be solved by hand.',
      'ui.insp.sec.protection': 'Protection and Marking',
      'ui.insp.f.sleeveType': 'Sleeve / Protection',
      'ui.insp.f.markerWire': 'Wire Marker',
      'ui.insp.sec.load': 'Electrical Load',
      'ui.insp.f.currentA': 'Current (A)',
      'ui.insp.f.voltageV': 'Voltage (V)',
      'ui.insp.wire.ampacity': 'Typical ampacity for AWG{awg} ≈ {cap} A{load}',
      'ui.insp.wire.ampacityLoad': ' (defined load: {a} A)',
      'ui.insp.sec.assemblyNote': 'Assembly Note',
      'ui.insp.ph.assemblyNote': 'Assembly instruction specific to this connection...',
      'ui.insp.sec.length': 'Length',
      'ui.insp.badge.segment': 'SEGMENT',
      'ui.insp.badge.manual': 'MANUAL',
      'ui.insp.f.lengthSource': 'Length Source',
      'ui.insp.len.manual': 'Manually entered length',
      'ui.insp.len.segment': 'Derive from harness segments',
      'ui.insp.len.sourceHint': 'Length is really a property not of the wire but of the harness segment the wire runs ' +
        'through. In segment mode every wire running through the same segment shares one length.',
      'ui.insp.len.derived': 'The length is derived from the harness segments: {mm} mm.',
      'ui.insp.f.lengthMm': 'Length (mm)',
      'ui.insp.len.lockedWhy': 'Derived from the harness segments; change the segment length in the table below.',
      'ui.insp.len.sumHint': 'Sum of the {n} segment(s) it runs through.',
      'ui.insp.len.sumFail': 'The segment sum could not be computed; the last known value is kept.',
      'ui.insp.f.assemblyLength': 'Assembly Length (mm)',
      'ui.insp.len.assemblyHint': 'Written together to all {n} conductor(s) of cable {ref} and to the cable record.{extra}',
      'ui.insp.len.assemblyMixed': ' (The conductor lengths currently differ.)',
      'ui.insp.len.path': 'Wire path: {path}',
      'ui.insp.len.segHint': 'The length here is written to the SEGMENT; the length of every wire running through that segment changes with it.',
      'ui.insp.len.createSegs': 'Create the Harness Segments of This Path',
      'ui.insp.len.createSegs.title': 'Creates the missing harness segments from every wire end in the diagram. Existing segments are not touched.',
      'ui.insp.len.created': '{n} harness segment(s) created. Lengths were seeded from the existing wire lengths; ' +
        'on multi-segment paths the length was left at 0 and must be entered by hand.',
      'ui.insp.len.routeHint': 'If the wire runs through more than one segment (J1 → BP1 → J2), add the intermediate ' +
        'points here; the length becomes the sum of those segments.',
      'ui.insp.f.route': 'Intermediate Points',
      'ui.insp.cut.ok': '✂ Cut length: {cut} mm  =  route {route} + end allowances {allow}{service}',
      'ui.insp.cut.service': ' + service loop {mm}',
      'ui.insp.cut.noService': ' (no service loop applied)',
      'ui.insp.cut.fail': '✂ The cut length could not be computed — {why}',
      'ui.insp.cut.missing': 'missing data.',
      'ui.insp.cut.hint': 'Allowances and their sources are edited in the Cut List section of the Bill of Materials page.',
      'ui.insp.seg.col.segment': 'Segment',
      'ui.insp.seg.col.between': 'Between',
      'ui.insp.seg.col.length': 'Length (mm)',
      'ui.insp.seg.col.shared': 'Shared by',
      'ui.insp.seg.wires': '{n} wire(s)',
      'ui.insp.route.missing': '— item not found —',
      'ui.insp.route.up': 'Move up',
      'ui.insp.route.remove': 'Remove the intermediate point',
      'ui.insp.opt.addRoute': '— add an intermediate point —',
      'ui.insp.grp.twisted-pair': 'Make a Twisted Pair',
      'ui.insp.grp.twisted-triple': 'Make a Twisted Triple',
      'ui.insp.grp.twisted-quad': 'Make a Twisted Quad',
      'ui.insp.grp.bundle': 'Group as a Bundle',
      'ui.insp.grp.shielded-group': 'Make a Commonly Shielded Group',
      'ui.insp.grp.makeGeneric': 'Make {name}',
      'ui.insp.grp.fallbackName': 'Group',
      'ui.insp.wl.col.link': 'Connection',
      'ui.insp.wl.col.awg': 'AWG',
      'ui.insp.wl.col.color': 'Colour',
      'ui.insp.wl.thisWire': '  (this wire)',
      'ui.insp.grp.removed': 'Group {ref} was removed — a group left with a single conductor is physically meaningless.',
      'ui.insp.grp.demoted': '{ref} is now a wire bundle — the twist claim was removed because the member count does not match the twist type.',
      'ui.insp.grp.removedWire': 'The wire was removed from the group.',
      'ui.insp.sec.wireGroup': 'Wire Group (Twist / Bundle)',
      'ui.insp.grp.none': 'This wire is not part of a wire group. Twisting is not a property of a single wire; ' +
        'for a twisted pair select 2 wires together on the canvas with Ctrl (or Shift) and use the "Make a Twisted Pair" button.',
      'ui.insp.grp.legacyTwist': 'The "twisted" mark coming from an older project is kept, but the conductor it is ' +
        'wound with is not defined. For manufacturing it is recommended to select it with its partner and define a twisted pair.',
      'ui.insp.f.twistPerM': 'Twists / metre',
      'ui.insp.ph.twistPerM': 'e.g. 12 turns/m',
      'ui.insp.grp.clearLegacy': 'Remove the Legacy Twist Mark',
      'ui.insp.grp.clearLegacy.title': 'Deletes only the legacy mark on this wire; it does not create a group.',
      'ui.insp.grp.dissolveX.title': 'Dissolve the group (wires are not deleted)',
      'ui.insp.grp.dissolved': 'Group {ref} was dissolved; the wires were kept.',
      'ui.insp.f.twistPerMGroup': 'Twists / metre (group level)',
      'ui.insp.grp.twistHint': 'The value is reflected to every conductor in the group.',
      'ui.insp.chk.groupShield': 'The group has a common shield',
      'ui.insp.f.groupNote': 'Group Note',
      'ui.insp.grp.removeWire': 'Remove This Wire from the Group',
      'ui.insp.grp.removeWire.title': 'The wire is not deleted, only its group membership ends.',
      'ui.insp.grp.warning': 'Group warning: {list}',
      'ui.insp.sec.groupCreate': 'Create a Wire Group',
      'ui.insp.f.twistStep': 'Twist Pitch (turns/m)',
      'ui.insp.grp.twistStepHint': 'Saved for twisted types; e.g. 12 turns/m',
      'ui.insp.grp.created': '{name} created.',
      'ui.insp.grp.explain': 'A twisted pair/triple is two or more conductors wound around each other; ' +
        'it cannot be marked on a single wire. A conductor can be in only one twist group at a time, ' +
        'but it may also sit inside a bundle.',
      'ui.insp.sec.existingGroups': 'Existing Groups in the Selection',
      'ui.insp.grp.dissolve': 'Dissolve the Group',
      'ui.insp.grp.dissolve.title': 'The wires are not deleted, only the group is removed.',
      'ui.insp.sec.bulk': 'Bulk Edit',
      'ui.insp.bulk.mixed': '— mixed, choose to change —',
      'ui.insp.bulk.awgOpt': 'AWG {a}',
      'ui.insp.bulk.skipNote': ' {n} conductor(s) skipped (the value comes from the cable record).',
      'ui.insp.bulk.awgDone': 'The size of {n} wire(s) was set to AWG{v}.{skip}',
      'ui.insp.bulk.awgMixed': 'The selected wires have different values.',
      'ui.insp.bulk.awgSame': 'Currently all: AWG{v}',
      'ui.insp.bulk.lenMixed': 'The selected wires have different lengths; the entered value is applied to all of them. ',
      'ui.insp.bulk.lenSeg': '{n} wire(s) are in segment mode — their lengths are derived from the segment and do not change.',
      'ui.insp.bulk.lenDone': 'The length of {n} wire(s) changed; {seg} wire(s) were skipped because they are in segment mode.',
      'ui.insp.bulk.colorMixed': 'The selected wires have different colours; the choice is applied to conductors whose colour does not come from a cable record.',
      'ui.insp.bulk.colorSame': 'Conductors whose colour comes from a cable record do not change.',
      'ui.insp.bulk.sleeveMixed': 'The selected wires have different sleeve types.',
      'ui.insp.bulk.sleeveSame': 'Currently all: {v}',
      'ui.insp.bulk.typeUnusable': 'Cannot be given to any of the selected conductors: {note}',
      'ui.insp.bulk.typeHint': 'Twist information comes from the wire group, not from the cable type.',
      'ui.insp.bulk.typeSkipped': '{n} conductor(s) changed; the type is invalid on {s} conductor(s) ({list}).',
      'ui.insp.bulk.typeDone': 'The type of {n} conductor(s) changed and the dependent fields were made consistent.',
      'ui.insp.kind.wiresSel': 'Selected Wires',
      'ui.insp.multi.wireCount': '{n} connection(s)',
      'ui.insp.sec.selectedWires': 'Selected Wires ({n})',
      'ui.insp.multi.totalLen': 'Total wire length: {mm} mm',
      'ui.insp.bulk.nothing': '"{field}" already has this value on the {n} selected item(s); nothing was written.',
      'ui.insp.bulk.clearConfirm': 'The "{field}" field is FILLED on {n} item(s) and will be cleared ({list}).\n\nClear it?',
      'ui.insp.bulk.written': 'The "{field}" field of {n} item(s) was written{rest}',
      'ui.insp.bulk.writtenSame': ' ({n} item(s) already had the same value).',
      'ui.insp.sec.bulkKind': 'Bulk Edit — {kind}',
      'ui.insp.bulk.selected': '{n} {kind} selected: {list}',
      'ui.insp.bulk.noFields': 'No bulk-editable field is defined for this kind.',
      'ui.insp.bulk.mixedHint': 'The selected items have different values; the field was deliberately left empty.',
      'ui.insp.bulk.sameHint': 'Currently all: {v}',
      'ui.insp.bulk.mixedMassHint': 'The selected items have different masses; the field was deliberately left empty. ',
      'ui.insp.bulk.mixedTextHint': 'The selected items have different values; the field was deliberately left empty. ',
      'ui.insp.bulk.mixedPh': '— mixed —',
      'ui.insp.bulk.footer': 'A field is written ONLY when it is touched; opening the panel changes nothing. ' +
        'Mixed fields deliberately look empty — if the first item\'s value were shown, an untouched field would ' +
        'overwrite all of them on save. Every write is a single undo step: Ctrl+Z undoes the whole change.',
      'ui.insp.kind.multi': 'Multiple Selection',
      'ui.insp.multi.count': '{n} item(s)',
      'ui.insp.sec.selSummary': 'Selection Summary',
      'ui.insp.multi.kindCount': '{kind}: {n}',
      'ui.insp.empty.lead': 'Select an item on the canvas to edit it.',
      'ui.insp.empty.tip1': 'To draw a wire click a pin, then the target pin.',
      'ui.insp.empty.tip2': 'To move an item drag it by its title bar.',
      'ui.insp.empty.tip3': 'Zoom: mouse wheel · Pan: drag with the right button',
      'ui.insp.empty.tip4': 'Multiple selection: click with Ctrl (or Shift) — selecting 2 wires lets you make a twisted pair.',
      'ui.insp.empty.tip5': 'Press the Delete key to delete the selected item.'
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
  /* ARAYÜZ metni. Bu panel dosya/belge üretmez; belge dili (HI18n.d) karşılığı
   * bilerek YOKTUR. */
  function T(key, vars) {
    if (typeof window !== 'undefined' && window.HI18n) { ensureRegistered(); return HI18n.t(key, vars); }
    return localText(key, 'tr', vars);
  }
  function uiLang() {
    if (typeof window !== 'undefined' && window.HI18n && HI18n.getUiLang) return HI18n.getUiLang();
    return 'tr';
  }
  /* Çekirdek listelerinin etiketi, arayüz dilinde. Liste core/schema.js'te
   * `en` alanı taşımıyorsa labelIn Türkçeye düşer — yarım çeviri yüzünden boş
   * etiket basmaktansa Türkçe etiket basmak yeğdir. */
  function labelIn(list, id) {
    if (window.HSchema && HSchema.labelIn) return HSchema.labelIn(list || [], id, uiLang(), id);
    const e = (list || []).find((x) => x && x.id === id);
    return e ? e.tr : (id || '');
  }
  /* Açılır liste seçenekleri: kimlik korunur, etiket dile çevrilir. */
  function localOpts(list) {
    return (list || []).map((o) => ({ id: o.id, tr: labelIn(list, o.id) }));
  }
  function kindLabel(kind) {
    if (window.HSchema && HSchema.kindLabelIn) return HSchema.kindLabelIn(kind, uiLang());
    return (window.HSchema && HSchema.KIND_LABELS && HSchema.KIND_LABELS[kind]) || kind;
  }

  ensureRegistered();

  /* Dil değişince panel yeniden çizilir; enjekte edilen biçim bloğu da
   * ("· karışık" metnini taşıdığı için) tazelenmelidir. */
  if (typeof window !== 'undefined' && window.HI18n && HI18n.onUiLangChange) {
    HI18n.onUiLangChange(() => {
      styleDone = false;
      try { render(); } catch (e) { /* yoksay */ }
    });
  }

  /* DIŞA AÇILAN UYGULAYICILAR
   *
   * `applyLibraryToConnector` bilerek dışarıdan çağrılabilir: kanvastaki
   * "Kütüphaneden Uygula…" menüsü (ui/diagram.js) de aynı kapıdan geçmelidir,
   * yoksa aynı işlem iki farklı sonuç verir — menü sessizce pin siler, denetçi
   * sorar. Çağıran taraf kendi onChange'ini SONRA yapar (tek Ctrl+Z).
   *
   * `applyBulkEdit` / `applyPinPaste` durumu değiştiren ama DOM'a dokunmayan
   * saf uygulayıcılardır; tests/connectorfit-test.js bunları doğrudan çağırır
   * (sessiz ezme yakalayıcı testler DOM olmadan çalışmalıdır). */
  window.HInspector = {
    init, render,
    applyLibraryToConnector, applyBulkEdit, applyPinPaste
  };
})();
