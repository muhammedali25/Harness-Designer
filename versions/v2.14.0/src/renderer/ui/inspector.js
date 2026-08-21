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

  /* Pin sayısı değiştiği için KOPAN kütüphane bağlarının notu: { connId: metin }.
     Yalnızca ekranda yaşar, projeye yazılmaz — gerekçesi afterPinCount'ta. */
  const detachNotes = {};

  /* Her parçanın kendi EHSİM stok numarası vardır; üreticinin parça
     numarasından bağımsızdır ve malzeme listesine ayrı sütun olarak taşınır. */
  const EHSIM_HINT = 'Firmanın kendi iç stok numarası; üretici parça numarasından bağımsızdır.';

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
  function lockedInput(value, title) {
    const i = document.createElement('input');
    i.type = 'text';
    i.value = value == null ? '' : String(value);
    i.readOnly = true;
    i.disabled = true;
    i.className = 'locked-field';
    i.style.opacity = '0.7';
    i.style.cursor = 'not-allowed';
    if (title) i.title = title;
    return i;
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
    return field(labelText || 'Referans (Ref Des)', inp,
      'Proje genelinde benzersiz olmalıdır. Büyük/küçük harf ve baştaki/sondaki ' +
      'boşluk farkı çakışmayı ortadan kaldırmaz; tüm varlık türleri aynı isim uzayını paylaşır.');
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
      opt.textContent = o.tr + (o.disabled ? '  — bu damara verilemez' : '');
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
    wrap.appendChild(lockedInput(HColors.trLabel(c) || '— tanımsız —', reason));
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
  const MASS_HINT =
    'Malzeme Listesi sayfasındaki ağırlık dökümünü besler. Boş bırakılırsa kütle ' +
    'BİLİNMİYOR sayılır (sıfır değil) ve toplama katılmaz. Değer parçanın veri ' +
    'sayfasındaki ağırlıktan girilmelidir.';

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
        inp.title = 'Kütle negatif olamaz.';
        return;
      }
      inp.classList.remove('mismatch');
      inp.title = '';
      entity.massG = n;
      onEdit('kutle');
    }, { min: 0, step: 0.1 });
    return field(labelText || 'Kütle (g)', inp, MASS_HINT);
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
      wrap.appendChild(h('label', null, 'Birim Kütle (g/m)'));
      wrap.appendChild(lockedInput('— bu damarda girilmez —', pol.reason));
      wrap.appendChild(h('div', 'fld-hint', pol.reason +
        ' Kablonun tamamının ağırlığı, kablo kaydının fiziksel boyu modele girdiği gün ' +
        'oraya yazılacaktır; damara yazılan bir sayı bugün toplamı yanlışlardı.'));
      /* Daha önce girilmiş (ya da elle düzenlenmiş dosyadan gelen) değer
         SİLİNMEZ — kullanıcının verisidir — ama hesaba katılmadığı söylenir.
         Sessizce yok saymak, sessizce damar sayısıyla çarpmak kadar kötüdür. */
      if (pol.present) {
        wrap.appendChild(infoChip('⚠ Bu damarda ' + w.massGPerM +
          ' g/m girilmiş ancak kütle hesabına KATILMIYOR. Değer silinmedi; kablo kaydı ' +
          'tek damarlıya dönerse yeniden geçerli olur.', 'warn'));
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
        inp.title = 'Birim kütle negatif olamaz.';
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
    if (cat.known && !cat.assumed) {
      hint = 'Katalog bu kablo için ' + cat.gPerM + ' g/m hesaplıyor (' + cat.source + '). ' +
        'Buraya bir değer girilirse katalog hesabı EZİLİR ve Malzeme Listesi kütleyi ' +
        '"elle girildi" olarak kullanır — kendi tarttığınız değer katalogtan üstündür.';
    } else if (cat.known && cat.assumed) {
      hint = 'Kablonun tipi çözülemedi; kütle şu an ' + cat.source + ' üzerinden ' + cat.gPerM +
        ' g/m VARSAYILARAK hesaplanıyor. Buraya girilen değer bu varsayımın yerine geçer ve ' +
        'kablo "varsayılan tiple hesaplandı" sayımından çıkar.';
    } else {
      hint = 'Katalog bu kablonun birim ağırlığını bilmiyor (' + cat.source + ') ve sayı ' +
        'UYDURMUYOR. Alan boş kaldıkça kablo, Malzeme Listesi\'nde "kütlesi bilinmeyen kalem" ' +
        'olarak sayılır. Tartılmış / veri sayfasından doğrulanmış değeri buraya girmek o satırı kapatır.';
    }
    hint += ' Birim GRAM/METREDİR (parçanın tamamı değil). Boş bırakılırsa kütle BİLİNMİYOR ' +
      'sayılır — sıfır değil.';

    const node = field('Birim Kütle (g/m)', inp, hint);
    if (w.massGPerM != null && cat.known) {
      node.appendChild(infoChip('Bu kabloda katalog değeri (' + cat.gPerM +
        ' g/m) değil, girdiğiniz ' + w.massGPerM + ' g/m kullanılıyor.', 'info'));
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
      note: 'Projeden üretildi: ' + conn.refDes
    };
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
    return infoChip('Pin sayısı (' + n + '): ' + HConnectorFit.FIT_TR[f.fit] +
      ' — ' + f.reason, 'warn');
  }

  function libraryLinkRow(conn) {
    const wrap = h('div', 'fld');
    const entry = conn.libraryId ? HLibrary.findById(conn.libraryId) : null;

    /* Bağ yeniden kurulduğunda kopma notu düşer — artık geçmişte kalmıştır. */
    if (conn.libraryId) delete detachNotes[conn.id];

    if (entry) {
      wrap.appendChild(infoChip('Bu konektör kütüphane kaydından geliyor: ' + entry.name +
        (entry.custom ? '  (kullanıcı kaydı)' : '  (yerleşik kayıt)'), 'info'));
      wrap.appendChild(miniButton('Kütüphanede Göster', () => {
        if (window.HApp && HApp.openLibrary) HApp.openLibrary('connectors', entry.id);
      }, { title: 'Kütüphane yöneticisini bu kayıtta açar' }));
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
      wrap.appendChild(infoChip('Bağlı kütüphane kaydı (' + conn.libraryId +
        ') bu bilgisayarda bulunamadı. Aşağıdaki düğme konektörü yeniden kaydeder.', 'warn'));
    }

    wrap.appendChild(miniButton('＋ Bu Konektörü Kütüphaneye Ekle', () => {
      /* Ad ZORUNLU. Doğrulamanın kendisi HLibrary.addCustom içinde; burada
       * yalnızca gerekçe kullanıcıya Türkçe bildiriliyor. */
      const added = HLibrary.addCustom(connectorToLibraryEntry(conn));
      if (!added) {
        toast('Konektörün "Adı / İşlevi" alanı boş; kütüphaneye eklenmedi.', 'warn');
        return;
      }
      conn.libraryId = added.id;
      onEdit('kutuphane-ekle');
      render();
      toast('Kütüphaneye eklendi: ' + added.name);
    }, { title: 'Konektörün mevcut alanlarından bir kütüphane kaydı üretir ve bu konektörü ona bağlar' }));

    wrap.appendChild(h('div', 'fld-hint',
      'Kütüphaneden seçilmemiş konektörler yalnızca bu projede yaşar. Kaydettiğinizde ' +
      'sembol, cinsiyet, yüz yerleşimi, aksesuar ve parça numarası bir sonraki projede ' +
      'hazır gelir. Kayıt, konektörün ŞU ANKİ pin sayısını (' +
      HSchema.signalPins(conn).length + ') tipik değer olarak taşır; parça numarasını ' +
      'kaydetmeden ÖNCE girin.'));
    return wrap;
  }

  /* ================= Konektör ================= */

  function renderConnector(state, conn) {
    box.appendChild(headerBar('Konektör', conn.refDes, () => {
      HSchema.removeEntity(state, 'connector', conn.id);
      clearSelection();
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
    idn.body.appendChild(libraryLinkRow(conn));

    idn.body.appendChild(row(
      refDesField(state, conn),
      field('Adı / İşlevi', textInput(conn.name, (v) => { conn.name = v; onEdit('ad'); HDiagram.renderSvg(); }))
    ));
    idn.body.appendChild(field('Parça Numarası', textInput(conn.partNumber, (v) => { conn.partNumber = v; onEdit('pn'); HDiagram.renderSvg(); })));
    idn.body.appendChild(field('EHSİM Stok No', textInput(conn.ehsimStockNo, (v) => { conn.ehsimStockNo = v; onEdit('ehsim-stok'); }), EHSIM_HINT));
    /* Kütle konektörün (buşon/backshell hariç) kendi ağırlığıdır. Kütüphane
     * kaydında değer varsa kayıt seçilince buraya kendiliğinden yazılır
     * (HLibrary.applyToConnector) — aynı parçayı her projede tartmak gerekmez. */
    idn.body.appendChild(massField(conn));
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
      acc.body.appendChild(field('Buşon EHSİM Stok No', textInput(A.boot.ehsimStockNo, (v) => { A.boot.ehsimStockNo = v; onEdit('boot-stok'); })));
      /* Aksesuar kütlesi core/mass.js tarafından ayrı kalem olarak okunuyordu
         ama girilecek yeri yoktu; buşon ve backshell demetin ağırlığında
         küçümsenecek kalemler değil. */
      acc.body.appendChild(massField(A.boot, 'Buşon Kütlesi (g)'));
    }
    acc.body.appendChild(field('Backshell Tipi', selectInput(HSchema.BACKSHELL_TYPES, A.backshell.type, (v) => {
      A.backshell.type = v;
      const def = HSchema.BACKSHELL_TYPES.find((b) => b.id === v);
      A.backshell.emiBand = !!(def && def.emi);
      A.backshell.strainRelief = v === 'strain-relief';
      onChange('backshell');
    })));
    if (A.backshell.type !== 'none') {
      acc.body.appendChild(row(
        field('Backshell Parça No', textInput(A.backshell.partNumber, (v) => { A.backshell.partNumber = v; onEdit('bs-pn'); })),
        field('Backshell EHSİM Stok No', textInput(A.backshell.ehsimStockNo, (v) => { A.backshell.ehsimStockNo = v; onEdit('bs-stok'); }))
      ));
      acc.body.appendChild(massField(A.backshell, 'Backshell Kütlesi (g)'));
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
      acc.body.appendChild(field('Toz Kapağı EHSİM Stok No', textInput(A.dustCover.ehsimStockNo, (v) => { A.dustCover.ehsimStockNo = v; onEdit('dust-stok'); })));
    }
    acc.body.appendChild(checkRow('Kilit halkası / kaplin (lock ring)', A.lockRing.present, (v) => { A.lockRing.present = v; onChange('lock'); }));
    if (A.lockRing.present) {
      acc.body.appendChild(row(
        field('Kilit Parça No', textInput(A.lockRing.partNumber, (v) => { A.lockRing.partNumber = v; onEdit('lock-pn'); })),
        field('Kilit Tipi', textInput(A.lockRing.type, (v) => { A.lockRing.type = v; onEdit('lock-type'); }, 'bayonet / vidalı'))
      ));
      acc.body.appendChild(field('Kilit Halkası EHSİM Stok No', textInput(A.lockRing.ehsimStockNo, (v) => { A.lockRing.ehsimStockNo = v; onEdit('lock-stok'); })));
    }
    acc.body.appendChild(checkRow('Panel somunu (jam nut)', A.jamNut.present, (v) => { A.jamNut.present = v; onChange('jamnut'); }));
    if (A.jamNut.present) {
      acc.body.appendChild(row(
        field('Jam Nut Parça No', textInput(A.jamNut.partNumber, (v) => { A.jamNut.partNumber = v; onEdit('jn-pn'); })),
        field('Jam Nut EHSİM Stok No', textInput(A.jamNut.ehsimStockNo, (v) => { A.jamNut.ehsimStockNo = v; onEdit('jn-stok'); }))
      ));
    }
    acc.body.appendChild(checkRow('Sızdırmazlık lastiği (grommet)', A.grommet.present, (v) => { A.grommet.present = v; onChange('grommet'); }));
    if (A.grommet.present) {
      acc.body.appendChild(row(
        field('Grommet Parça No', textInput(A.grommet.partNumber, (v) => { A.grommet.partNumber = v; onEdit('gr-pn'); })),
        field('Grommet EHSİM Stok No', textInput(A.grommet.ehsimStockNo, (v) => { A.grommet.ehsimStockNo = v; onEdit('gr-stok'); }))
      ));
    }

    acc.body.appendChild(h('div', 'insp-divider'));
    const emptyCav = Math.max(0, HSchema.signalPins(conn).length - usedPinCount(state, conn));
    acc.body.appendChild(row(
      field('Boş Kavite Tıpası (Sealing Plug) P/N', textInput(A.sealingPlug.partNumber, (v) => { A.sealingPlug.partNumber = v; onEdit('sp-pn'); })),
      field('Tıpa Adedi', numInput(A.sealingPlug.qty, (v) => { A.sealingPlug.qty = Number(v) || 0; onEdit('sp-qty'); }))
    ));
    acc.body.appendChild(field('Kavite Tıpası EHSİM Stok No', textInput(A.sealingPlug.ehsimStockNo, (v) => { A.sealingPlug.ehsimStockNo = v; onEdit('sp-stok'); })));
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

    let hint = 'Gövde (SH) bu sayıya dahil değildir.';
    if (lim.snap && lim.snap.length) hint += ' Kaydın standart kavite sayıları: ' + lim.snap.join(', ') + '.';
    if (lim.reason) hint += ' ' + lim.reason;

    const node = field('Pin Sayısı', inp, hint);

    if (lim.fixed) {
      inp.disabled = true;
      inp.title = lim.reason;
      node.appendChild(infoChip('🔒 ' + lim.reason, 'warn'));
      node.appendChild(miniButton('Bağı Kopar ve Pin Sayısını Serbest Bırak', () => {
        const res = HSchema.setPinCount(state, conn, sig.length, { detach: true, entry: entry });
        afterPinCount(conn, res);
        onChange('pin-sayisi-serbest');
        render();
      }, { title: 'Kütüphane bağını koparır; kayıttan gelen parça numarası ve kabuk bilgisi temizlenir.' }));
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
      toast(res.warning || 'Pin sayısı değiştirilemedi.', 'warn');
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
    const names = (res.clearedFields || []).map((f) => f.tr);
    detachNotes[conn.id] = 'Pin sayısı ' + res.from + ' → ' + res.to +
      ' olduğu için bu konektör artık seçtiğiniz kütüphane kaydı değildir; bağ KOPTU' +
      (names.length ? ' ve şu alanlar temizlendi: ' + names.join(', ') + '.' : '.') +
      ' Yeni parça numarasını girip aşağıdaki düğmeyle kütüphaneye kaydedebilirsiniz.';
    toast('Kütüphane bağı koptu' + (names.length ? '; temizlenen alanlar: ' + names.join(', ') : '') + '.', 'warn');
  }

  function buildPinSection(state, conn) {
    const sig = HSchema.signalPins(conn);
    const sec = section('Pinler', { badge: String(sig.length) + (conn.shell.present ? ' + SH' : '') });

    sec.body.appendChild(pinCountField(state, conn, sig));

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
          /* Akım null olabilir: kontak tablosuna doğrulanmamış akım değeriyle bir
           * boyut eklendiğinde (data/contacts.js bunu bilerek yapabiliyor) düz
           * birleştirme ipucuya "null A" yazardı — uydurma değerden beter, çünkü
           * hata gibi görünmez, veri gibi görünür. Bilinmiyorsa alan hiç yazılmaz. */
          const amp = HContacts.currentFor(p.contactSize);
          sel.title = HContacts.awgRangeLabel(p.contactSize) +
            (amp == null ? ' · akım değeri doğrulanmamış' : ' · ' + amp + ' A') +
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
      clearSelection();
      onChange('sil');
    }));

    const s1 = section('Tanım');
    s1.body.appendChild(row(
      refDesField(state, t),
      field('Sinyal Adı', textInput(t.signal, (v) => { t.signal = v; onEdit('signal'); HDiagram.renderSvg(); }))
    ));
    s1.body.appendChild(field('Terminal Tipi', selectInput(HSchema.TERMINAL_TYPES, t.type, (v) => { t.type = v; onChange('term-tip'); })));
    s1.body.appendChild(row(
      field('Parça Numarası', textInput(t.partNumber, (v) => { t.partNumber = v; onEdit('pn'); })),
      field('Üretici', textInput(t.manufacturer, (v) => { t.manufacturer = v; onEdit('mfr'); }))
    ));
    s1.body.appendChild(field('EHSİM Stok No', textInput(t.ehsimStockNo, (v) => { t.ehsimStockNo = v; onEdit('ehsim-stok'); }), EHSIM_HINT));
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
    /* Kesim uzunluğu payı: pabucun namlusunda tüketilen boy. Doluysa proje
       düzeyindeki genel terminal payını EZER (parça bazlı veri daha doğrudur). */
    s2.body.appendChild(field('Soyma Boyu (mm)',
      numInput(t.stripLengthMm == null ? '' : t.stripLengthMm, (v) => {
        t.stripLengthMm = v === '' ? null : (Number(v) || 0);
        onEdit('strip');
      }, { min: 0, step: 1 }),
      'Kesim uzunluğu hesabında bu ucun payıdır. Boş bırakılırsa Kesim Listesi ' +
      'sayfasındaki genel terminal payı kullanılır; o da boşsa kesim boyu üretilmez. ' +
      'Değer terminalin veri sayfasındaki namlu boyundan girilmelidir.'));
    s2.body.appendChild(massField(t));
    s2.body.appendChild(field('Not', textArea(t.note, (v) => { t.note = v; onEdit('note'); })));
    box.appendChild(s2);
  }

  /* ================= Demet noktası ================= */

  function renderNode(state, n) {
    box.appendChild(headerBar('Demet Noktası', n.refDes, () => {
      HSchema.removeEntity(state, 'node', n.id);
      clearSelection();
      onChange('sil');
    }));

    const s1 = section('Tanım');
    s1.body.appendChild(refDesField(state, n));
    s1.body.appendChild(field('Nokta Tipi', selectInput(HSchema.NODE_TYPES, n.type, (v) => { n.type = v; onChange('node-tip'); })));
    const wires = HSchema.wiresAtEntity(state, 'node', n.id);
    s1.body.appendChild(infoChip('Bu noktaya bağlı kablo sayısı: ' + wires.length, 'info'));
    /* Demet noktasının da kütlesi olabilir: ek manşonu, lehimli manşon,
       topraklama pabucu ve civatası hafif değildir ve toplam ağırlığa girer. */
    s1.body.appendChild(massField(n));
    box.appendChild(s1);

    if (n.type === 'splice' || n.type === 'junction') {
      const s2 = section('Ek (Splice) Detayı');
      s2.body.appendChild(field('Birleştirme Yöntemi', selectInput(HSchema.SPLICE_METHODS, n.method, (v) => { n.method = v; onEdit('method'); })));
      s2.body.appendChild(row(
        field('Splice Parça No', textInput(n.partNumber, (v) => { n.partNumber = v; onEdit('pn'); }, 'ör. D-436-36')),
        field('Manşon / Kılıf P/N', textInput(n.sleevePartNumber, (v) => { n.sleevePartNumber = v; onEdit('sleeve'); }))
      ));
      s2.body.appendChild(field('EHSİM Stok No', textInput(n.ehsimStockNo, (v) => { n.ehsimStockNo = v; onEdit('ehsim-stok'); }), EHSIM_HINT));
      box.appendChild(s2);
    }

    if (n.type === 'ground') {
      const s3 = section('Topraklama Detayı');
      s3.body.appendChild(field('Topraklama Noktası P/N', textInput(n.partNumber, (v) => { n.partNumber = v; onEdit('pn'); }, 'ör. şase civatası M5')));
      s3.body.appendChild(field('EHSİM Stok No', textInput(n.ehsimStockNo, (v) => { n.ehsimStockNo = v; onEdit('ehsim-stok'); }), EHSIM_HINT));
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
      clearSelection();
      onChange('sil');
    }));

    const s1 = section('Tanım');
    s1.body.appendChild(row(
      refDesField(state, c),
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
    s1.body.appendChild(field('EHSİM Stok No', textInput(c.ehsimStockNo, (v) => { c.ehsimStockNo = v; onEdit('ehsim-stok'); }), EHSIM_HINT));
    s1.body.appendChild(field('Anma Değeri / Rating', textInput(c.rating, (v) => { c.rating = v; onEdit('rating'); }, 'ör. 1A / 1000V / 5A 250V')));
    s1.body.appendChild(massField(c));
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
      clearSelection();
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
    const s1 = section('Kablo Özellikleri');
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
      const cabOpts = [{ id: '', tr: '— bağımsız damar —' }].concat(
        cables.map((c) => ({ id: c.id, tr: c.refDes + ' · ' + (c.partNumber || HSchema.labelOf(HSchema.CABLE_TYPES, c.type)) })));
      s1.body.appendChild(field('Ait Olduğu Kablo', selectInput(cabOpts, w.cableId || '', (v) => {
        w.cableId = v || null;
        w.conductorId = null;
        normalizeNow('kablo-ata');
      }), fhint('cableId')));

      const cab = w.cableId ? HSchema.findCable(state, w.cableId) : null;
      if (cab && fmode('conductorId') !== 'hidden') {
        const condOpts = [{ id: '', tr: '— damar seçin —' }].concat(
          cab.conductors.map((cd) => ({
            id: cd.id,
            tr: (cd.isShield ? 'EKRAN' : 'Damar ' + cd.num) +
              (cd.awg ? ' · AWG' + cd.awg : '') +
              (HColors.codeLabel(cd.color) ? ' · ' + HColors.codeLabel(cd.color) : '') +
              (cd.fn ? ' · ' + cd.fn : '')
          })));
        s1.body.appendChild(field('Damar', selectInput(condOpts, w.conductorId || '', (v) => {
          w.conductorId = v || null;
          normalizeNow('damar-ata');
        }), fwhy('conductorId')));
        /* Kablo kaydının kendi stok numarası: çok damarlı kabloda sipariş
           edilen malzeme kablonun tamamıdır, tek tek damarlar değil. */
        s1.body.appendChild(field(cab.refDes + ' Kablosunun EHSİM Stok No',
          textInput(cab.ehsimStockNo, (v) => { cab.ehsimStockNo = v; onEdit('kablo-stok'); }),
          'Damarın kendi stok numarası boşsa malzeme listesine bu değer yazılır.'));
      }
    }

    /* --- Kablo tipi ---
     * Kabloya bağlı damarda tip KİLİTLİDİR (kablo kaydından gelir); bağımsız
     * damarda yalnızca TEK İLETKENLİ tipler seçilebilir, çok iletkenli tipler
     * gerekçesiyle birlikte kilitli olarak listede kalır. */
    if (fmode('cableType') === 'derived') {
      s1.body.appendChild(field('Kablo Tipi',
        lockedInput(HSchema.labelOf(HSchema.CABLE_TYPES, w.cableType), fwhy('cableType')),
        fwhy('cableType')));
    } else if (WR) {
      const opts = WR.typeOptions(state, w).map((o) => ({
        id: o.id, tr: o.tr, disabled: !o.allowed, title: o.reason
      }));
      s1.body.appendChild(field('Kablo Tipi', selectLimited(opts, w.cableType, (v) => {
        const res = WR.applyType(state, w, v);
        if (!res.ok) { toast(res.reason, 'warn'); onChange('kablo-tipi'); return; }
        onChange('kablo-tipi');
        reportChanges(res.changes);
      }), WR.describe(w.cableType)));
    } else {
      s1.body.appendChild(field('Kablo Tipi', selectInput(HSchema.CABLE_TYPES, w.cableType, (v) => {
        w.cableType = v;
        onChange('kablo-tipi');
      })));
    }

    /* --- Kesit ve uzunluk --- */
    const awgNode = fmode('awg') === 'derived'
      ? lockedInput(w.cableId && HSchema.wireAwg(state, w) ? 'AWG ' + HSchema.wireAwg(state, w) : '—', fwhy('awg'))
      : selectInput(HSchema.AWG_OPTIONS, w.awg, (v) => { w.awg = v; onEdit('awg'); HDiagram.renderSvg(); });
    s1.body.appendChild(field('AWG', awgNode, fmode('awg') === 'derived' ? fwhy('awg') : null));
    /* Uzunluk ARTIK ayrı bir bölümdedir (bkz. buildWireLengthSection): boy
       telin değil, telin geçtiği demet parçasının özelliğidir. */

    /* AWG'ye uygun kontak boyutu önerisi */
    const sugSize = HContacts.suggestSize(HSchema.wireAwg(state, w));
    if (sugSize) {
      const tool = HContacts.toolFor(sugSize);
      s1.body.appendChild(infoChip(
        'AWG' + HSchema.wireAwg(state, w) + ' için önerilen kontak: boyut ' + sugSize +
        ' · ' + HContacts.currentFor(sugSize) + ' A' + (tool.tool ? ' · alet ' + tool.tool : ''), 'info'));
    }

    /* --- Renk ---
     * Katalogdan gelen damarda renk damardan gelir ve KİLİTLİDİR; koaksiyelde
     * alanın anlamı iç iletken değil dış kılıf rengidir (ipucu kural katmanından). */
    if (fmode('color') === 'derived') {
      s1.body.appendChild(field('Renk', colorReadonly(HSchema.wireColor(state, w), fwhy('color')), fwhy('color')));
    } else {
      s1.body.appendChild(field('Renk', colorPicker(w.color, () => { onEdit('renk'); HDiagram.renderSvg(); }), fhint('color') || null));
    }

    /* --- Sipariş alanları: kabloya bağlı damarda malzeme kablonun tamamıdır --- */
    if (fmode('partNumber') === 'derived') {
      s1.body.appendChild(field('Kablo Parça Numarası',
        lockedInput((FS.partNumber.value || '— kablo kaydında tanımsız —'), fwhy('partNumber')), fwhy('partNumber')));
    } else {
      s1.body.appendChild(field('Kablo Parça Numarası', textInput(w.partNumber, (v) => { w.partNumber = v; onEdit('pn'); }, 'ör. M22759/16-22-9')));
      s1.body.appendChild(field('EHSİM Stok No', textInput(w.ehsimStockNo, (v) => { w.ehsimStockNo = v; onEdit('ehsim-stok'); }), EHSIM_HINT));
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
      s1.body.appendChild(infoChip((shielded ? '⛨ Ekranlı — ' : 'Ekransız — ') + fwhy('shielded'),
        shielded ? 'info' : 'computed'));
      const sw = WR.shieldToggleTarget(state, w);
      if (sw.ok) {
        s1.body.appendChild(miniButton(
          shielded ? 'Ekranı Kaldır (' + HSchema.labelOf(HSchema.CABLE_TYPES, sw.typeId) + ')'
            : 'Ekranlı Yap (' + HSchema.labelOf(HSchema.CABLE_TYPES, sw.typeId) + ')',
          () => {
            const res = WR.applyType(state, w, sw.typeId);
            if (!res.ok) { toast(res.reason, 'warn'); return; }
            onChange('ekran');
            reportChanges(res.changes);
          }, { title: 'Ekran, kablo tipinin parçasıdır; bu düğme eş tipe geçirir.' }));
      } else {
        s1.body.appendChild(h('div', 'fld-hint', sw.reason));
      }
      /* Ekran sonlandırma: ekransız damarda ANLAMSIZ olduğu için hiç çizilmez. */
      if (fmode('shieldTermination') !== 'hidden') {
        s1.body.appendChild(field('Ekran Sonlandırma',
          textInput(w.shieldTermination || '', (v) => { w.shieldTermination = v; onEdit('ekran-son'); },
            'ör. J1 gövdesine 360° backshell'),
          fhint('shieldTermination')));
      }
    } else {
      s1.body.appendChild(checkRow('Ekranlı (shielded)', w.shielded, (v) => { w.shielded = v; onChange('ekran'); }));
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
        s1.body.appendChild(miniButton('Bu Damarı Kurallara Göre Düzelt', () => {
          const res = WR.normalize(state, w);
          onChange('kablo-tutarla');
          if (res.changes.length) reportChanges(res.changes);
          else toast('Otomatik düzeltilebilecek bir alan yok; kalan uyarılar elle çözülmeli.', 'warn');
        }, { title: 'Türetilen alanları yeniden hesaplar, anlamsız alanları temizler. Yalnızca bu damarı etkiler.' }));
      }
    }
    box.appendChild(s1);

    /* -- Uzunluk ve demet parçaları -- */
    box.appendChild(buildWireLengthSection(state, w));

    /* -- Damar grubu (eski "Bükümlü (twisted)" onay kutusunun yerine) -- */
    box.appendChild(buildWireGroupSection(state, w));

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
    ['Parça', 'Arası', 'Boy (mm)', 'Paylaşan'].forEach((t) => {
      const th = document.createElement('th'); th.textContent = t; thead.appendChild(th);
    });
    table.appendChild(thead);

    path.forEach((step) => {
      const tr = document.createElement('tr');
      const tdRef = document.createElement('td');
      tdRef.textContent = step.segment ? step.segment.refDes : '— tanımsız —';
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
      line.appendChild(h('span', null, (idx + 1) + '. ' + (e ? e.refDes : '— bulunamayan öğe —')));
      if (idx > 0) {
        line.appendChild(miniButton('↑', () => {
          const t = route[idx - 1]; route[idx - 1] = route[idx]; route[idx] = t;
          commit('ara-nokta-sirala');
        }, { title: 'Yukarı taşı' }));
      }
      line.appendChild(miniButton('✕', () => {
        w.route = route.filter((x, i) => i !== idx);
        commit('ara-nokta-sil');
      }, { title: 'Ara noktayı çıkar' }));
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
    const sec = section('Uzunluk', { badge: segMode ? 'PARÇA' : 'ELLE' });

    sec.body.appendChild(field('Uzunluk Kaynağı', selectInput([
      { id: 'manual', tr: 'Elle girilen boy' },
      { id: 'segment', tr: 'Demet parçalarından türet' }
    ], segMode ? 'segment' : 'manual', (v) => {
      const res = HSchema.setWireLengthMode(state, w, v);
      onChange('uzunluk-kip');
      if (res.reason) toast(res.reason, 'warn');
      else if (v === 'segment') toast('Boy demet parçalarından türetiliyor: ' + res.derivedMm + ' mm.');
    }), 'Boy aslında telin değil, telin geçtiği demet parçasının özelliğidir. ' +
      'Parça kipinde aynı parçadan geçen bütün teller tek bir boyu paylaşır.'));

    if (segMode) {
      sec.body.appendChild(field('Uzunluk (mm)',
        lockedInput(w.lengthMm, 'Demet parçalarından türetildi; parçanın boyunu aşağıdaki çizelgeden değiştirin.'),
        sum != null
          ? 'Geçtiği ' + path.length + ' parçanın toplamı.'
          : 'Parça toplamı hesaplanamadı; son bilinen değer korunuyor.'));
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
        sec.body.appendChild(field('Takım Uzunluğu (mm)',
          numCommit(uniform ? lens[0] : '', (v) => {
            const n = Number(v);
            if (!(n > 0)) return;
            if (window.HCables && HCables.setAssemblyLength) HCables.setAssemblyLength(state, asmCable.id, n);
            else { sibs.forEach((x) => { x.lengthMm = Math.round(n); }); asmCable.lengthMm = Math.round(n); }
            onChange('takim-uzunluk');
          }, { min: 1, step: 10 }),
          asmCable.refDes + ' kablosundaki ' + sibs.length + ' damarın tamamına ve kablo kaydına birlikte yazılır.' +
          (uniform ? '' : ' (Şu an damarların uzunlukları farklı.)')));
      }
    }

    /* --- Geçtiği demet parçaları --- */
    if (path.length) {
      sec.body.appendChild(h('div', 'fld-hint',
        'Telin yolu: ' + [refShortLabel(state, HSchema.wirePathRefs(state, w)[0])]
          .concat(path.map((st) => refShortLabel(state, st.toRef))).join(' → ')));
      sec.body.appendChild(segmentTable(state, w, path));
      sec.body.appendChild(h('div', 'fld-hint',
        'Buradaki boy PARÇAYA yazılır; aynı parçadan geçen bütün tellerin boyu birlikte değişir.'));
    }

    const missing = path.filter((st) => !st.segment).length;
    if (missing) {
      sec.body.appendChild(miniButton('Bu Yolun Demet Parçalarını Oluştur', () => {
        const rep = HSchema.syncSegments(state);
        HSchema.syncWireLengths(state);
        onChange('parca-uret');
        toast(rep.created.length + ' demet parçası oluşturuldu. Boylar mevcut tel boylarından tohumlandı; ' +
          'çok parçalı yollarda boy 0 bırakıldı ve elle girilmelidir.', rep.created.length ? null : 'warn');
      }, { title: 'Diyagramdaki bütün tel uçlarından eksik demet parçalarını üretir. Var olan parçalara dokunmaz.' }));
    }

    /* --- Ara noktalar (route) --- */
    if ((state.nodes || []).length) {
      const rsec = h('div', 'route-block');
      rsec.appendChild(h('div', 'fld-hint',
        'Tel birden çok parçadan geçiyorsa (J1 → BP1 → J2) aradaki noktaları buraya ekleyin; ' +
        'boy o parçaların toplamı olur.'));
      rsec.appendChild(routeEditor(state, w));
      sec.body.appendChild(field('Geçtiği Ara Noktalar', rsec));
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
          '✂ Kesim boyu: ' + cut.cutMm + ' mm  =  güzergâh ' + cut.routeMm +
          ' + uç payları ' + cut.allowanceMm +
          (cut.serviceApplied ? ' + servis kıvrımı ' + cut.serviceMm : ' (servis kıvrımı uygulanmadı)'),
          'computed'));
      } else {
        sec.body.appendChild(infoChip(
          '✂ Kesim boyu hesaplanamadı — ' + (cut.missing.join(' ') || 'eksik veri.'), 'info'));
      }
      sec.body.appendChild(h('div', 'fld-hint',
        'Paylar ve kaynakları Malzeme Listesi sayfasındaki Kesim Listesi bölümünde düzenlenir.'));
    }

    return sec;
  }

  /* ================= Damar grupları (bükümlü çift / üçlü / demet) =================
   *
   * Bükümlülük tek bir kablonun onay kutusu DEĞİLDİR: en az iki damarın birbirine
   * sarılmasıyla oluşan bir ilişkidir. Bu yüzden büküm burada grup üzerinden
   * yönetilir; kullanıcı tek bir kabloyu "bükümlü" işaretlemeye zorlanmaz.
   */

  const GROUP_BTN_LABELS = {
    'twisted-pair': 'Bükümlü Çift Yap',
    'twisted-triple': 'Bükümlü Üçlü Yap',
    'twisted-quad': 'Bükümlü Dörtlü Yap',
    'bundle': 'Demet Olarak Grupla',
    'shielded-group': 'Ortak Ekranlı Grup Yap'
  };

  function groupTypeName(type) {
    const def = HSchema.wireGroupType(type);
    return def ? def.tr.split(' (')[0] : (type || 'Grup');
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
    ['Bağlantı', 'AWG', 'Renk'].forEach((t) => {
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
    if (res === 'silindi') toast(refDes + ' grubu kaldırıldı — tek damar kalan grup fiziksel olarak anlamsızdır.', 'warn');
    else if (res === 'demete-dusuruldu') toast(refDes + ' artık damar demeti (bundle) — üye sayısı büküm tipine uymadığı için büküm iddiası kaldırıldı.', 'warn');
    else toast('Kablo gruptan çıkarıldı.');
  }

  /* -- Tek kablo görünümündeki grup bölümü -- */
  function buildWireGroupSection(state, w) {
    const groups = HSchema.groupsOfWire(state, w.id);
    const sec = section('Damar Grubu (Büküm / Demet)', { badge: groups.length ? String(groups.length) : 'YOK' });

    if (!groups.length) {
      sec.body.appendChild(infoChip(
        'Bu kablo bir damar grubuna bağlı değil. Bükümlülük tek bir kablonun özelliği değildir; ' +
        'bükümlü çift için kanvasta Ctrl (veya Shift) ile 2 kabloyu birlikte seçip "Bükümlü Çift Yap" düğmesini kullanın.', 'info'));
      if (w.twisted) {
        /* Eski projeler: wire.twisted true ama eş damar tanımlı değil — bozmuyoruz, bilgi veriyoruz. */
        sec.body.appendChild(infoChip(
          'Eski projeden gelen "bükümlü" işareti korunuyor, ancak birlikte sarıldığı damar tanımlı değil. ' +
          'İmalat için eşiyle birlikte seçip bükümlü çift tanımlamanız önerilir.', 'warn'));
        sec.body.appendChild(field('Büküm / metre', textInput(w.twistPerMeter, (v) => {
          w.twistPerMeter = v; onEdit('twist');
        }, 'ör. 12 tur/m')));
        sec.body.appendChild(miniButton('Eski Büküm İşaretini Kaldır', () => {
          w.twisted = false;
          onChange('bukum-temizle');
        }, { title: 'Yalnızca bu kablodaki eski işareti siler; grup oluşturmaz.' }));
      }
      return sec;
    }

    groups.forEach((g) => {
      const card = h('div', 'group-card');
      const head = h('div', 'group-card-head');
      head.appendChild(h('span', null, HSchema.wireGroupLabel(state, g)));
      const del = h('button', 'row-del-btn', '✕');
      del.type = 'button';
      del.title = 'Grubu çöz (kablolar silinmez)';
      del.addEventListener('click', () => {
        HSchema.removeWireGroup(state, g.id);
        onChange('grup-coz');
        toast(g.refDes + ' grubu çözüldü; kablolar korundu.');
      });
      head.appendChild(del);
      card.appendChild(head);

      const members = (g.wireIds || []).map((id) => HSchema.findWire(state, id)).filter(Boolean);
      card.appendChild(wireListTable(state, members, w.id));

      if (HSchema.isTwistedGroupType(g.type)) {
        card.appendChild(field('Büküm / metre (grup düzeyinde)', textInput(g.twistPerMeter, (v) => {
          g.twistPerMeter = v;
          HSchema.syncWireGroupMembers(state, g);
          onEdit('grup-twist');
        }, 'ör. 12 tur/m'), 'Değer gruptaki tüm damarlara yansıtılır.'));
      }
      /* Ortak ekran açılıp kapandığında üyelerin TÜRETİLEN ekran bayrağı da
         tazelenir; yoksa grup ekranlı olurken damarlar "ekransız" kalırdı. */
      card.appendChild(checkRow('Grubun ortak ekranı var', g.shielded, (v) => {
        g.shielded = v;
        syncGroupMemberRules(state, g);
        onChange('grup-ekran');
      }));
      if (g.shielded) {
        card.appendChild(field('Ekran Sonlandırma', textInput(g.shieldTermination, (v) => {
          g.shieldTermination = v; onEdit('grup-ekran-son');
        }, 'ör. J1 gövdesine 360° backshell')));
      }
      card.appendChild(field('Grup Notu', textInput(g.note, (v) => { g.note = v; onEdit('grup-not'); })));

      card.appendChild(miniButton('Bu Kabloyu Gruptan Çıkar', () => {
        const ref = g.refDes;
        const res = HSchema.removeWireFromGroup(state, g.id, w.id);
        onChange('gruptan-cikar');
        reportShrink(res, ref);
      }, { title: 'Kablo silinmez, yalnızca grup üyeliği kalkar.' }));

      const val = HSchema.validateWireGroup(state, g);
      if (!val.ok) card.appendChild(infoChip('Grup uyarısı: ' + val.errors.join(' · '), 'warn'));

      sec.body.appendChild(card);
    });
    return sec;
  }

  /* -- Çoklu kablo seçimi: grup oluşturma -- */
  function buildGroupCreateSection(state, wires) {
    const ids = wires.map((w) => w.id);
    const sec = section('Damar Grubu Oluştur', { badge: String(wires.length) });

    sec.body.appendChild(field('Büküm Adımı (tur/m)', textInput(pendingTwist, (v) => { pendingTwist = v; }),
      'Bükümlü tipler için kaydedilir; ör. 12 tur/m'));

    HSchema.WIRE_GROUP_TYPES.forEach((def) => {
      const probe = { id: '__yeni__', type: def.id, wireIds: ids };
      const val = HSchema.validateWireGroup(state, probe);
      const label = GROUP_BTN_LABELS[def.id] || (groupTypeName(def.id) + ' Yap');
      if (val.ok) {
        sec.body.appendChild(miniButton(label, () => {
          const g = HSchema.addWireGroup(state, {
            type: def.id, wireIds: ids, twistPerMeter: pendingTwist
          });
          /* Üyelerin ekran / büküm alanları grup üyeliğinden türetilir. */
          syncGroupMemberRules(state, g);
          onChange('grup-olustur');
          toast(HSchema.wireGroupLabel(state, g) + ' oluşturuldu.');
        }, { title: def.tr }));
      } else {
        sec.body.appendChild(miniButton(label, null, { disabled: true, title: val.errors.join(' · ') }));
        sec.body.appendChild(h('div', 'fld-hint', val.errors[0]));
      }
    });

    sec.body.appendChild(infoChip(
      'Bükümlü çift/üçlü iki veya daha fazla damarın birbirine sarılmasıdır; ' +
      'tek kablo üzerinden işaretlenemez. Bir damar aynı anda yalnızca bir büküm grubunda olabilir, ' +
      'ancak ayrıca bir demetin içinde yer alabilir.', 'info'));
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

    const sec = section('Seçimdeki Mevcut Gruplar', { badge: String(groups.length) });
    groups.forEach((g) => {
      const card = h('div', 'group-card');
      const head = h('div', 'group-card-head');
      head.appendChild(h('span', null, HSchema.wireGroupLabel(state, g)));
      head.appendChild(miniButton('Grubu Çöz', () => {
        HSchema.removeWireGroup(state, g.id);
        onChange('grup-coz');
        toast(g.refDes + ' grubu çözüldü; kablolar korundu.');
      }, { title: 'Kablolar silinmez, yalnızca grup kalkar.' }));
      card.appendChild(head);
      sec.body.appendChild(card);
    });
    return sec;
  }

  /* -- Çoklu kablo seçimi: ortak alanların toplu düzenlenmesi -- */
  function buildBulkEditSection(state, wires) {
    const sec = section('Toplu Düzenleme', { badge: String(wires.length) });
    const common = (fn) => {
      const first = fn(wires[0]);
      return wires.every((w) => fn(w) === first) ? first : null;
    };
    const MIXED = '— karışık, değiştirmek için seçin —';

    /* AWG */
    const awgCommon = common((w) => w.awg);
    const awgOpts = [{ id: '', tr: awgCommon == null ? MIXED : '— değiştirme —' }]
      .concat(HSchema.AWG_OPTIONS.map((a) => ({ id: a, tr: 'AWG ' + a })));
    /* Katalog damarına bağlı kablolarda kesit/renk damardan gelir; toplu
       düzenleme bu damarları ATLAR, yoksa katalog verisi sessizce ezilirdi. */
    const R0 = window.HWireRules || null;
    const editable = (w, fieldId) => !R0 || R0.fieldState(state, w, fieldId).mode === 'edit';
    const skipNote = (n) => (n ? ' ' + n + ' damar atlandı (değer kablo kaydından geliyor).' : '');

    sec.body.appendChild(field('AWG', selectInput(awgOpts, '', (v) => {
      if (!v) return;
      let n = 0, skip = 0;
      wires.forEach((w) => { if (editable(w, 'awg')) { w.awg = v; n++; } else skip++; });
      onChange('toplu-awg');
      toast(n + ' kablonun kesiti AWG' + v + ' yapıldı.' + skipNote(skip), skip ? 'warn' : null);
    }), awgCommon == null ? 'Seçili kablolarda farklı değerler var.' : 'Şu an hepsi: AWG' + awgCommon));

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
      if (segCount) toast(done + ' telin boyu değişti; ' + segCount + ' tel demet parçası kipinde olduğu için atlandı.', 'warn');
    }), (lenCommon == null ? 'Seçili kablolarda farklı uzunluklar var; girilen değer hepsine uygulanır. ' : '') +
      (segCount ? segCount + ' tel demet parçası kipinde — boyları parçadan türetildiği için değişmez.' : '')));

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
      ? 'Seçili kablolarda farklı renkler var; seçim, rengi kablo kaydından gelmeyen damarlara uygulanır.'
      : 'Rengi kablo kaydından gelen damarlar değişmez.'));

    /* Kılıf tipi */
    const slCommon = common((w) => w.sleeveType);
    const slOpts = [{ id: '', tr: slCommon == null ? MIXED : '— değiştirme —' }].concat(HSchema.SLEEVE_TYPES);
    sec.body.appendChild(field('Kılıf / Koruma', selectInput(slOpts, '', (v) => {
      if (!v) return;
      wires.forEach((w) => { w.sleeveType = v; });
      onChange('toplu-kilif');
    }), slCommon == null ? 'Seçili kablolarda farklı kılıf tipleri var.' : 'Şu an hepsi: ' + HSchema.labelOf(HSchema.SLEEVE_TYPES, slCommon)));

    /* Kablo tipi — toplu değişimde de kural katmanı geçerlidir:
     * bir damara verilemeyen tip (çok iletkenli gövde) listede KİLİTLİ durur ve
     * uygulanamayan damarlar tek tek raporlanır. Büküm bilgisi tipten değil
     * damar grubundan gelir; tip yalnızca malzemeyi anlatır. */
    const ctBase = R0
      ? R0.TYPE_RULES.map((r) => {
        const usable = wires.some((w) => R0.isTypeAllowed(state, w, r.id));
        return {
          id: r.id, tr: r.tr, disabled: !usable,
          title: usable ? r.note : 'Seçili damarların hiçbirine verilemez: ' + r.note
        };
      })
      : HSchema.CABLE_TYPES.map((c) => ({ id: c.id, tr: c.tr }));
    const ctOpts = [{ id: '', tr: '— değiştirme —' }].concat(ctBase);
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
        toast(done + ' damar değiştirildi; ' + skipped.length + ' damarda bu tip geçersiz (' +
          skipped.slice(0, 3).join(', ') + (skipped.length > 3 ? '…' : '') + ').', 'warn');
      } else if (changes.length) {
        toast(done + ' damarın tipi değişti ve bağımlı alanlar tutarlandı.');
      }
    }), 'Büküm bilgisi kablo tipinden değil, damar grubundan gelir.'));

    return sec;
  }

  /* -- Çoklu KABLO seçimi paneli -- */
  function renderWireMulti(state, wires) {
    box.appendChild(headerBar('Seçili Kablolar', wires.length + ' bağlantı', () => {
      wires.forEach((w) => HSchema.removeWire(state, w.id));
      clearSelection();
      onChange('coklu-sil');
    }));

    const list = section('Seçili Kablolar (' + wires.length + ')');
    list.body.appendChild(wireListTable(state, wires, null));
    const total = wires.reduce((a, w) => a + (Number(w.lengthMm) || 0), 0);
    list.body.appendChild(infoChip('Toplam kablo boyu: ' + total + ' mm', 'computed'));
    box.appendChild(list);

    box.appendChild(buildGroupCreateSection(state, wires));

    const exist = buildExistingGroupsSection(state, wires);
    if (exist) box.appendChild(exist);

    box.appendChild(buildBulkEditSection(state, wires));
  }

  /* -- Karışık (kablo + varlık) çoklu seçim -- */
  function renderMixedSelection(state, sels) {
    box.appendChild(headerBar('Çoklu Seçim', sels.length + ' öğe', () => {
      sels.forEach((s) => {
        if (s.type === 'wire') HSchema.removeWire(state, s.id);
        else HSchema.removeEntity(state, s.type, s.id);
      });
      clearSelection();
      onChange('coklu-sil');
    }));

    const sec = section('Seçim Özeti', { badge: String(sels.length) });
    const counts = {};
    sels.forEach((s) => { counts[s.type] = (counts[s.type] || 0) + 1; });
    Object.keys(counts).forEach((k) => {
      sec.body.appendChild(infoChip((HSchema.KIND_LABELS[k] || k) + ': ' + counts[k] + ' adet', 'info'));
    });
    sec.body.appendChild(h('div', 'fld-hint',
      'Toplu düzenleme ve damar grubu oluşturma yalnızca kablo seçiminde çalışır. ' +
      'Yalnızca kabloları seçmek için diğer öğelere Ctrl ile tıklayıp seçimden çıkarın.'));
    box.appendChild(sec);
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
    const sels = currentSelections();
    const sel = sels[0] || null;

    if (!sel) {
      const empty = h('div', 'inspector-empty');
      empty.appendChild(h('div', 'inspector-empty-icon', '⚙'));
      empty.appendChild(h('div', null, 'Düzenlemek için kanvastan bir öğe seçin.'));
      const tips = h('ul', 'inspector-tips');
      [
        'Kablo çizmek için bir pine, sonra hedef pine tıklayın.',
        'Taşımak için başlık çubuğundan sürükleyin.',
        'Yakınlaştırma: fare tekerleği · Kaydırma: sağ tuşla sürükleme',
        'Çoklu seçim: Ctrl (veya Shift) ile tıklayın — 2 kablo seçince bükümlü çift yapabilirsiniz.',
        'Seçili öğeyi silmek için Delete tuşuna basın.'
      ].forEach((t) => tips.appendChild(h('li', null, t)));
      empty.appendChild(tips);
      box.appendChild(empty);
      return;
    }

    /* Çoklu seçim: yalnızca kablolar -> toplu kablo paneli, karışıksa özet panel */
    if (sels.length > 1) {
      const wires = sels.filter((s) => s.type === 'wire')
        .map((s) => HSchema.findWire(state, s.id)).filter(Boolean);
      if (wires.length === sels.length && wires.length > 1) return renderWireMulti(state, wires);
      return renderMixedSelection(state, sels);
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

  window.HInspector = { init, render };
})();
