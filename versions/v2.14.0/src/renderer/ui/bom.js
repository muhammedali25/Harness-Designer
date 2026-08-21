/* Harness Designer - Malzeme Listesi (BOM) sayfası */
(function () {
  let container, getState, onChange, onEdit;

  function h(tag, cls, text) {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }

  function cell(value, onInput, type) {
    const td = document.createElement('td');
    const i = document.createElement('input');
    i.type = type || 'text';
    i.value = value != null ? value : '';
    i.addEventListener('input', () => onInput(i.value));
    td.appendChild(i);
    return td;
  }

  /* CSV hücresi. SAYILARDA ondalık ayraç VİRGÜLE çevrilir.
   *
   * Dosyanın geri kalanı zaten Türkçe/Avrupa Excel sözleşmesine göre yazılıyor:
   * UTF-8 BOM, ';' ayracı, CRLF satır sonu. Ondalıkların noktayla kalması bu
   * sözleşmenin yarım bırakılmış hâliydi — Türkçe yereldeki Excel "30.82"yi
   * sayı değil METİN okur, hücre sola yaslanır ve toplam alınamaz. Ağırlık
   * bütçesi Excel'de tutulduğu için bu sessiz bir kusurdur: kimse hata görmez,
   * yalnız toplamlar tutmaz.
   *
   * Çevrim YALNIZCA gerçek sayılara uygulanır (typeof 'number'). Metin
   * değerlerine dokunulmaz — parça numaraları ve şartname referansları nokta
   * içerir ('MIL-DTL-17/113', 'HW-1042.01'); onlarda virgüle çevirmek veriyi
   * bozardı.
   *
   * Cirris CSV'si BU YOLDAN GEÇMEZ (ui/cirris.js kendi yazıcısını kullanır) ve
   * geçmemelidir: onu insan değil MAKİNE okur, biçimi test cihazı dayatır. */
  const esc = (v) => {
    const s = typeof v === 'number' && isFinite(v) ? String(v).replace('.', ',') : String(v == null ? '' : v);
    return '"' + s.replace(/"/g, '""') + '"';
  };

  /* ================= "TANIMSIZ" kalem işaretlemesi =================
   *
   * Bir satır İKİ AYRI sebeple tanımsız olabilir ve ikisi bilerek
   * KARIŞTIRILMAZ — kullanıcı hangi eksiği kapatacağını bilmelidir:
   *
   *   P/N yok             Satırın parça numarası boş; kalem sipariş edilemez.
   *   Kütüphane bağı yok  Satırı üreten konektör hiçbir kütüphane kaydına
   *                       bağlı değil. Bu iz satıra core/derive.js tarafından
   *                       bırakılır (undefLibrary = bağsız Ref Des listesi),
   *                       çünkü libraryId VARLIĞIN üstündedir, satırın değil.
   *
   * Biri olmadan öteki olabilir: kullanıcı elle bir P/N yazıp parçayı
   * kütüphaneye hiç eklememiş olabilir (bu MEŞRUDUR — kütüphanede olmayan özel
   * parça), ya da kaydı seçmiş ama numara henüz boş kalmış olabilir.
   *
   * NEDEN P/N SATIRIN KENDİSİNDEN OKUNUR, TÜRETME ANINDA HESAPLANMAZ:
   * kilitli ve elle eklenen satırlara senkronizasyon hiç dokunmaz. Türetme
   * anında konmuş bir bayrak, kullanıcı numarayı yazdıktan sonra da satırda
   * ASILI KALIRDI; işaretin yalan söylemesi, hiç işaret olmamasından kötüdür.
   *
   * Kural Denetimi'ndeki `library-link-missing` / `part-number-missing`
   * kuralları AYNI eksiği varlık düzeyinde raporlar. İki ekran bilerek farklı
   * düzeyde konuşur: denetim "git şu konektörü düzelt" der, malzeme listesi
   * "bu satır tedariğe boş gidiyor" der. Kablo ve kılıf satırları bu yüzden
   * burada işaretlenir ama denetimde bulgu üretmez (gerekçesi core/drc.js'te).
   */
  function undefOf(r) {
    const noPn = String(r && r.partNumber != null ? r.partNumber : '').trim() === '';
    const lib = String(r && r.undefLibrary != null ? r.undefLibrary : '').trim();
    const parts = [];
    if (noPn) parts.push('parça numarası yok');
    if (lib) parts.push('kütüphane kaydına bağlı değil: ' + lib);
    return {
      noPn: noPn,
      noLibrary: lib,
      undef: parts.length > 0,
      text: parts.join(' · ')
    };
  }

  /* Satır numarası (no) ekrandaki ve CSV'deki "#" sütunuyla AYNI sayıdır:
     kullanıcı özet listedeki kalemi tabloda bulabilmelidir.

     Nesne olmayan satır ATLANIR. Bozuk proje dosyasında state.bom içinde null
     bulunabilir; böyle bir satır zaten hiç çizilemez, onun için "tanımsız"
     demek de anlamsızdır. Atlamak sessiz veri kaybı değildir — o satırın
     görünür bir karşılığı hiç yoktur. */
  function undefRows(state) {
    const out = [];
    (state && Array.isArray(state.bom) ? state.bom : []).forEach((r, i) => {
      if (!r || typeof r !== 'object') return;
      const u = undefOf(r);
      if (u.undef) out.push({ no: i + 1, row: r, undef: u });
    });
    return out;
  }

  /* Tanımsız satırın zemini ve şerit imi.
     styles/app.css'e YAZILMADI: bu iki kural yalnızca bu sayfanın tablosunda
     geçerlidir ve buradaki işaretleme mantığıyla birlikte okunur; ayrı dosyada
     dursaydı biri değişince ötekinin unutulması işten değildi.
     Renk UYDURULMAZ: temanın kendi uyarı değişkenleri kullanılır, böylece açık
     ve koyu temada aynı anlamı taşır. */
  let styleDone = false;
  function ensureStyle() {
    if (styleDone) return;
    styleDone = true;
    /* Sahte / kısıtlı DOM'da (testler) head olmayabilir; sayfa çökmemeli. */
    if (typeof document === 'undefined' || !document.head || !document.createElement) return;
    const st = document.createElement('style');
    st.id = 'bom-undef-style';
    st.textContent =
      '.data-table tr.bom-undef td { background: var(--warn-soft); }' +
      '.data-table tr.bom-undef td:first-child { box-shadow: inset 3px 0 0 var(--warn); }';
    document.head.appendChild(st);
  }

  /* Tanımsız kalemler CSV bloğu.
     NEDEN CSV'NİN İÇİNDE: ekrandaki "TANIMSIZ" rozeti dosya Excel'e gidince
     KULLANICIYLA GELMEZ. Kütle uyarısı ve Cirris BETA afişi tam bu gerekçeyle
     dosyanın içine yazılıyor (bkz. massCsvLines, ui/cirris.js BETA bloğu);
     burada da aynısı yapılır. Satırın kendi sütununda da işaret vardır
     (toCsv'deki "Tanım Durumu"), bu blok ise listeyi tek tek taramadan
     görülsün diye özet çıkarır. */
  function undefCsvLines(state) {
    const rows = undefRows(state);
    const out = ['', esc('# TANIMSIZ KALEMLER')];
    if (!rows.length) {
      out.push(esc((state && state.bom && state.bom.length)
        ? '# Tanımsız kalem yok — listedeki her satırın parça numarası var.'
        : '# Malzeme listesi boş.'));
      return out;
    }
    out.push(esc('# UYARI: aşağıdaki ' + rows.length + ' kalem BU HÂLİYLE SİPARİŞ EDİLEMEZ. ' +
      'Parça numarası boş olan satır tedariğe boş gider; kütüphane kaydına bağlı olmayan ' +
      'konektörün numarası da hiçbir katalogla doğrulanmamıştır.'));
    out.push(['#', 'Kalem', 'Ref Des', 'Açıklama', 'Miktar', 'Birim', 'Eksik olan'].map(esc).join(';'));
    rows.forEach((x) => {
      out.push([x.no, x.row.item, x.row.refDes, x.row.description,
        x.row.qty, x.row.unit, x.undef.text].map(esc).join(';'));
    });
    return out;
  }

  /* Kesim listesi CSV bloğu. core/cutlength.js yüklü değilse BOŞ dizi döner —
     malzeme listesi CSV'si eskisi gibi çalışmaya devam eder. */
  function cutCsvLines(state) {
    if (!window.HCutLength || !HCutLength.analyze) return [];
    const res = HCutLength.analyze(state, null);
    const out = ['', esc('# KESİM LİSTESİ')];
    /* Payların değerleri ve boş olanların gerekçesi başlıkta taşınır: CSV'yi
       tek başına okuyan kişi hangi payın uygulanmadığını görebilmelidir. */
    HCutLength.PARAM_DEFS.forEach((d) => {
      const v = res.params[d.key];
      out.push([esc('# ' + d.tr + ' (' + d.unit + ')'),
        esc(v === null ? 'girilmedi — uygulanmadı' : v)].join(';'));
    });
    out.push([esc('# Hesaplanan / toplam tel'), esc(res.summary.computed + ' / ' + res.summary.wireCount)].join(';'));
    out.push('');
    out.push(['#', 'Tel', 'Uç A', 'Uç B', 'Boy Kaynağı', 'Güzergâh (mm)',
      'Uç A Payı (mm)', 'Uç B Payı (mm)', 'Servis Kıvrımı (mm)', 'Kesim Boyu (mm)',
      'AWG', 'Renk', 'Etiket', 'Eksik'].map(esc).join(';'));
    res.rows.forEach((r, i) => {
      out.push([
        i + 1, r.label, r.endALabel, r.endBLabel,
        r.lengthMode === 'segment' ? 'demet parçası' : 'elle',
        r.routeMm,
        r.ends[0].mm === null ? 'BİLİNMİYOR' : r.ends[0].mm,
        r.ends[1].mm === null ? 'BİLİNMİYOR' : r.ends[1].mm,
        r.serviceApplied ? r.serviceMm : 'uygulanmadı',
        r.cutMm === null ? 'HESAPLANAMADI' : r.cutMm,
        r.awg, r.colorCode, r.markerText, r.missing.join(' ')
      ].map(esc).join(';'));
    });
    return out;
  }

  /* Kütle dökümü CSV bloğu. core/mass.js yüklü değilse BOŞ dizi döner —
     kesim listesiyle birebir aynı gerekçe (bkz. cutCsvLines).

     NEDEN CSV'YE GİRİYOR: kullanıcı ağırlık bütçesini Excel'de tutuyor; ekrandaki
     kütle bölümünü elle kopyalamak hem yorucu hem hataya açıktır.

     NEDEN UYARI SATIRLARI DA CSV'NİN İÇİNDE: ekranda toplamın yanında
     "KESİN AĞIRLIK DEĞİLDİR" bandı ve bilinmeyen kalem sayısı duruyor. CSV
     Excel'e taşınınca ekrandan KOPUYOR; uyarı kullanıcıyla birlikte gelmezse
     geriye bağlamsız bir sayı kalır ve o sayı bütçeye "kesin ağırlık" diye
     girer. Sayıyı bağlamından koparmak verinin kendisini yanlışlamaktır, bu
     yüzden uyarı satırları dosyanın İÇİNE yazılır.

     İkinci bir hesap YAPILMAZ: bütün sayılar ekranı besleyen HMass.report()
     çıktısından gelir — CSV ile ekran ayrışamasın diye. Aynı nedenle tür
     adları da aşağıdaki kütle bölümünün UNKNOWN_KIND_TR tablosundan okunur;
     ikinci bir Türkçe karşılık tablosu açılmadı. (Tanım bu işlevin ALTINDA
     kalıyor ama çağrı modül yüklendikten sonra olduğu için sorun değil;
     tablo, ait olduğu bölümün yanında duruyor.) */
  function massCsvLines(state) {
    if (!window.HMass || !HMass.report) return [];
    const rep = HMass.report(state);
    const m = rep.mass;
    const out = ['', esc('# KÜTLE / AĞIRLIK')];

    out.push(esc('# Bu blok yalnızca kütlesi BİLİNEN kalemleri toplar. Kütlesi tanımlı ' +
      'olmayan kalem sıfır sayılmaz, toplamın DIŞINDA bırakılır.'));
    if (m.unknownCount) {
      out.push(esc('# UYARI: Aşağıdaki toplam KESİN AĞIRLIK DEĞİLDİR. Kütlesi tanımlı olmayan ' +
        m.unknownCount + ' kalem hesabın dışındadır; gerçek ağırlık gösterilen toplamdan ' +
        'BÜYÜKTÜR. Eksik kalemler aşağıda "KÜTLESİ BİLİNMEYEN KALEMLER" başlığı altında satır ' +
        'satır listelenmiştir.'));
    }
    if (m.assumedWireCount) {
      out.push(esc('# UYARI: ' + m.assumedWireCount + ' kablonun parça numarası çözülemedi; kütlesi ' +
        HMass.DEFAULT_TYPE + ' varsayılan tipinden hesaplandı. Değer üretildi ama kablonun ' +
        'KENDİ tipinden gelmiyor.'));
    }
    out.push(esc('# ' + rep.note));

    /* Özet satırları kesim listesindeki "# etiket";"değer" desenini izler. */
    out.push([esc('# Bilinen kütle (g)'), esc(m.total)].join(';'));
    out.push([esc('# Kütlesi bilinmeyen kalem'), esc(m.unknownCount)].join(';'));
    out.push([esc('# Varsayılan tiple hesaplanan kablo'), esc(m.assumedWireCount)].join(';'));
    out.push([esc('# Kütlesi girili kalem / toplam kalem'),
      esc(m.knownItemCount + ' / ' + m.itemCount)].join(';'));

    /* --- Kategori dökümü: ekrandaki tabloyla aynı satırlar, aynı sıra --- */
    out.push('');
    out.push(['#', 'Kategori', 'Bilinen kütle (g)', 'Toplamdaki payı (%)'].map(esc).join(';'));
    rep.buckets.forEach((b, i) => {
      /* Pay ekrandakiyle AYNI biçimde yuvarlanır; '%' imi başlıkta olduğu için
         hücreye yazılmaz — Excel'de sayı kalsın diye. */
      const share = m.total > 0 ? (Math.round((b.grams / m.total) * 1000) / 10) : '';
      out.push([i + 1, b.tr, b.grams, share].map(esc).join(';'));
    });
    out.push(['', 'Bilinen toplam', m.total, m.total > 0 ? 100 : ''].map(esc).join(';'));
    /* Ekrandaki "0 g iki şey anlatabilir" ipucu CSV'de de gerekli — hatta daha
       çok: Excel'de "Konektör gövdesi 0" satırını gören kişi projede konektör
       olmadığını sanabilir, oysa kütleleri girilmemiş olabilir. */
    out.push(esc('# 0 yazan kategori iki farklı şey anlatabilir: o türde parça yoktur, ya da ' +
      'parçalar vardır ama kütleleri tanımlı değildir. Hangisi olduğu aşağıdaki bilinmeyen ' +
      'kalemler listesinden görülür.'));

    /* --- Bilinmeyen kalemler: Excel'e taşınması gereken ASIL bilgi --- */
    out.push('');
    out.push(esc('# KÜTLESİ BİLİNMEYEN KALEMLER'));
    if (!m.unknownItems.length) {
      out.push(esc(m.itemCount
        ? '# Kütlesi bilinmeyen kalem yok — toplam, projedeki tüm kalemleri kapsıyor.'
        : '# Projede kütlesi hesaplanacak kalem yok.'));
    } else {
      out.push(['#', 'Tür', 'Kalem', 'Adet'].map(esc).join(';'));
      m.unknownItems.forEach((it, i) => {
        out.push([i + 1, UNKNOWN_KIND_TR[it.kind] || it.kind, it.label, it.count].map(esc).join(';'));
      });
    }
    return out;
  }

  function toCsv(state) {
    /* "Tanım Durumu" sütunu SONA eklenir: mevcut sütunların yeri kaymasın diye.
       Bu dosyayı okuyan (ve sütun sırasına göre yazılmış) tablolar, makrolar ve
       testler vardır; araya sütun sokmak onları sessizce bozar. */
    const head = ['#', 'Kalem', 'Ref Des', 'Parça No', 'EHSİM Stok No', 'Açıklama', 'Miktar', 'Birim', 'Üretici', 'Not', 'Tanım Durumu'];
    const lines = [head.map(esc).join(';')];
    state.bom.forEach((r, i) => {
      const u = undefOf(r);
      lines.push([i + 1, r.item, r.refDes, r.partNumber, r.ehsimStockNo, r.description, r.qty, r.unit, r.manufacturer, r.notes,
        u.undef ? ('TANIMSIZ — ' + u.text) : ''].map(esc).join(';'));
    });
    undefCsvLines(state).forEach((l) => lines.push(l));
    cutCsvLines(state).forEach((l) => lines.push(l));
    massCsvLines(state).forEach((l) => lines.push(l));
    return '﻿' + lines.join('\r\n');
  }

  /* ================= Kesim Listesi =================
   *
   * Tezgâhta kesilen tel, uçtan uca mesafe DEĞİLDİR:
   *   kesim boyu = güzergâh boyu + uç payları + servis kıvrımı
   * Hesabın tamamı ve her payın KAYNAĞI core/cutlength.js başında yazılıdır.
   *
   * Paylar proje dosyasında (state.cutParams) tutulur; imalat evrakının
   * parçasıdır ve projeyle birlikte taşınır.
   */

  function cutParamsOf(state) {
    if (!state.cutParams || typeof state.cutParams !== 'object') {
      state.cutParams = HCutLength.normalizeParams(null);
    }
    return state.cutParams;
  }

  function renderCutParams(state) {
    const box = h('div', 'cirris-params');
    box.appendChild(h('div', 'cirris-params-title', 'Kesim Payları'));
    const params = cutParamsOf(state);

    HCutLength.PARAM_DEFS.forEach((d) => {
      const fld = h('div', 'fld');
      fld.appendChild(h('label', null, d.tr + ' (' + d.unit + ')'));
      const inp = document.createElement('input');
      inp.type = 'number';
      if (d.min != null) inp.min = d.min;
      if (d.max != null) inp.max = d.max;
      if (d.step != null) inp.step = d.step;
      if (d.placeholder) inp.placeholder = d.placeholder;
      inp.value = params[d.key] == null ? '' : String(params[d.key]);
      /* change: her tuş vuruşunda değil, onayda uygulanır — aksi hâlde tablo
         yeniden çizilir ve alan odağı kaybolurdu. */
      inp.addEventListener('change', () => {
        const next = Object.assign({}, params);
        next[d.key] = inp.value === '' ? null : inp.value;
        state.cutParams = HCutLength.normalizeParams(next);
        onChange('kesim-pay');
      });
      fld.appendChild(inp);
      fld.appendChild(h('div', 'fld-hint', d.hint));
      box.appendChild(fld);
    });
    return box;
  }

  function renderCutList(state) {
    const wrap = h('div', 'cut-list-block');
    const res = HCutLength.analyze(state, null);

    const header = h('div', 'panel-header');
    const left = h('div');
    left.appendChild(h('h2', null, 'Kesim Listesi'));
    left.appendChild(h('div', 'panel-sub',
      res.summary.wireCount + ' tel · ' + res.summary.computed + ' tanesinin kesim boyu hesaplandı' +
      (res.summary.missing ? ' · ' + res.summary.missing + ' tel eksik veri' : '') +
      (res.summary.totalCutMm != null ? ' · hesaplananların toplamı ' + res.summary.totalCutMm + ' mm' : '')));
    header.appendChild(left);
    wrap.appendChild(header);

    wrap.appendChild(h('div', 'panel-hint',
      'Kesim boyu = güzergâh boyu + her iki uçtaki pay + servis kıvrımı. Güzergâh boyu, telin uç ' +
      'varlıkları arasındaki demet gövdesidir; konektörün arkasından kontağa kadarki mesafe güzergâha ' +
      'dahil değildir, uç payı olarak eklenir. Konektör uçlarında pay konektörün kendi kaydından ' +
      '(dal mesafesi + soyma boyu) gelir; diğer uç türlerinin payları aşağıda girilir. ' +
      'Boş bırakılan pay UYDURULMAZ: o uca sahip tellerin kesim boyu hesaplanmaz.'));

    if (!res.summary.serviceApplied) {
      wrap.appendChild(h('div', 'panel-hint',
        'Servis kıvrımı girilmedi ve hesaba KATILMADI. Bu pay için sayı veren bir standart ' +
        'bilinmiyor; değer müşteri şartnamesinden ya da atölye uygulamasından gelir.'));
    }

    wrap.appendChild(renderCutParams(state));

    const table = document.createElement('table');
    table.className = 'data-table';
    const thead = document.createElement('tr');
    ['#', 'Tel', 'Uçlar', 'Boy Kaynağı', 'Güzergâh (mm)', 'Uç A Payı', 'Uç B Payı',
      'Servis (mm)', 'Kesim Boyu (mm)', 'AWG', 'Renk', 'Not'].forEach((t) => {
        const th = document.createElement('th'); th.textContent = t; thead.appendChild(th);
      });
    table.appendChild(thead);

    const td = (text, cls) => {
      const c = document.createElement('td');
      c.textContent = text;
      if (cls) c.className = cls;
      return c;
    };
    const endCell = (e) => {
      const c = document.createElement('td');
      c.textContent = e.mm === null ? '— bilinmiyor —' : String(e.mm);
      c.title = e.kindTr + ' — ' + e.source +
        (e.parts.length ? '  (' + e.parts.map((x) => x.tr + ' ' + x.mm).join(' + ') + ')' : '');
      return c;
    };

    res.rows.forEach((r, i) => {
      const tr = document.createElement('tr');
      tr.appendChild(td(String(i + 1)));
      tr.appendChild(td(r.label));
      tr.appendChild(td(r.endALabel + ' → ' + r.endBLabel));
      tr.appendChild(td(r.lengthMode === 'segment' ? 'demet parçası' : 'elle'));
      tr.appendChild(td(String(r.routeMm)));
      tr.appendChild(endCell(r.ends[0]));
      tr.appendChild(endCell(r.ends[1]));
      tr.appendChild(td(r.serviceApplied ? String(r.serviceMm) : 'uygulanmadı'));
      tr.appendChild(td(r.cutMm === null ? '—' : String(r.cutMm)));
      tr.appendChild(td(r.awg || '—'));
      tr.appendChild(td(r.colorCode || '—'));
      tr.appendChild(td(r.missing.join(' ')));
      table.appendChild(tr);
    });
    wrap.appendChild(table);

    if (!res.rows.length) {
      wrap.appendChild(h('div', 'empty-note', 'Projede tel yok; kesim listesi boş.'));
    }
    return wrap;
  }

  /* ================= Kütle / Ağırlık =================
   *
   * Bölüm BOM sayfasındadır çünkü eksik kütle bir MALZEME verisidir: kapatıldığı
   * yer parça kaydıdır, çizim değil. Kullanıcı burada zaten parça listesine
   * bakarken hangi parçanın kütlesinin girilmediğini görür.
   *
   * TASARIM KURALI — core/mass.js "bilinmeyeni sıfır saymaz"; bu bölüm de o
   * duruşu bozmaz. Toplam TEK BAŞINA gösterilmez, bilinmeyen kalem adedi hep
   * yanındadır. Aksi hâlde konektör kütleleri hiç girilmemiş bir demetin
   * "184 g" yazan toplamı uçuş ağırlık bütçesine doğru sayı diye girerdi;
   * gerçek ağırlık birkaç katı olabilir. Bu yüzden başlık "Bilinen kütle"dir,
   * "Toplam ağırlık" değil.
   *
   * Kütlesi bilinmeyen kalemler listesi bölümün EN DEĞERLİ parçasıdır: eksik
   * veriyi kapatmanın yol haritası odur, bu yüzden gizlenmez ve katlanmaz.
   */

  /* unknownItems[].kind çekirdek modülün iç kimliğidir; kullanıcıya Türkçesi
     gösterilir. Karşılığı olmayan kimlik SATIRI DÜŞÜRMEZ, kimliğiyle yazılır —
     sessizce kaybolan kalem, kapatılmamış eksik veri demektir. */
  const UNKNOWN_KIND_TR = {
    wire: 'Kablo', connector: 'Konektör', contact: 'Kontak', accessory: 'Aksesuar',
    terminals: 'Terminal', nodes: 'Demet noktası', components: 'Hat üstü eleman'
  };

  function massCard(cls, value, label, title) {
    const card = h('div', 'drc-sum-card' + (cls ? ' ' + cls : ''));
    card.appendChild(h('div', 'drc-sum-n', value));
    card.appendChild(h('div', 'drc-sum-t', label));
    if (title) card.title = title;
    return card;
  }

  function massTable(heads) {
    const table = document.createElement('table');
    table.className = 'data-table';
    const thead = document.createElement('tr');
    heads.forEach((t) => { const th = document.createElement('th'); th.textContent = t; thead.appendChild(th); });
    table.appendChild(thead);
    return table;
  }

  function massRow(table, values, title) {
    const tr = document.createElement('tr');
    values.forEach((v) => { const c = document.createElement('td'); c.textContent = v; tr.appendChild(c); });
    if (title) tr.title = title;
    table.appendChild(tr);
    return tr;
  }

  /* Bir parçanın belirsizlik özeti. Boş dönmek YERİNE '—' yazılır; boş hücre
     "sorun yok" ile "bakılmadı" arasındaki farkı gizlerdi. */
  function segUncertainty(s) {
    const bits = [];
    if (s.unknownMassCount) bits.push(s.unknownMassCount + ' kablo kütlesi yok');
    if (s.assumedMassCount) bits.push(s.assumedMassCount + ' kütle varsayıldı');
    if (s.unknownOdCount) bits.push(s.unknownOdCount + ' kablo çapı yok');
    if (s.assumedOdCount) bits.push(s.assumedOdCount + ' çap varsayıldı');
    return bits.length ? bits.join(' · ') : '—';
  }

  function renderMassBlock(state) {
    const wrap = h('div', 'mass-block');
    const rep = HMass.report(state);
    const m = rep.mass;

    const header = h('div', 'panel-header');
    const left = h('div');
    left.appendChild(h('h2', null, 'Kütle / Ağırlık'));
    /* Özet cümlesi çekirdek modülün kendi metnidir; arayüz onu yeniden
       yazmaz ki "bilinen kütle" ifadesi iki yerde ayrışmasın. */
    left.appendChild(h('div', 'panel-sub', HMass.summaryText(m)));
    header.appendChild(left);
    wrap.appendChild(header);

    if (m.unknownCount) {
      const w = h('div', 'warn-banner');
      w.appendChild(h('span', null, '⚠'));
      w.appendChild(h('span', null,
        'Aşağıdaki toplam KESİN AĞIRLIK DEĞİLDİR. Kütlesi tanımlı olmayan ' + m.unknownCount +
        ' kalem toplamın dışındadır — sıfır sayılmamış, hesabın dışında bırakılmıştır. ' +
        'Ağırlık bütçesine girmeden önce "Kütlesi Bilinmeyen Kalemler" listesindeki ' +
        'parçaların kütlesi (massG, gram) girilmelidir.'));
      wrap.appendChild(w);
    }

    const cards = h('div', 'drc-summary');
    /* Kart sayısı DRC sayfasındakinden fazla; dar pencerede taşmak yerine alt
       satıra insin diye tek özellik burada geçilir (yeni sınıf açmaya değmez). */
    cards.style.flexWrap = 'wrap';
    cards.appendChild(massCard('sev-info', HMass.formatGrams(m.total), 'Bilinen kütle',
      'Yalnızca kütlesi tanımlı kalemlerin toplamı. Bilinmeyenler dahil DEĞİLDİR.'));
    cards.appendChild(massCard(m.unknownCount ? 'sev-error' : '', String(m.unknownCount),
      'Kalem kütlesi bilinmiyor',
      'Bu kalemler toplama hiç katılmadı. Gerçek ağırlık gösterilen toplamdan büyüktür.'));
    cards.appendChild(massCard(m.assumedWireCount ? 'sev-warning' : '', String(m.assumedWireCount),
      'Kablo varsayılan tiple hesaplandı',
      'Parça numarası çözülemeyen kablolar ' + HMass.DEFAULT_TYPE +
      ' tipinden hesaplandı. Değer üretildi ama kablonun KENDİ tipinden gelmiyor.'));
    cards.appendChild(massCard('', m.knownItemCount + ' / ' + m.itemCount, 'Kütlesi girili kalem',
      'Kütle verisi olan kalem / toplam kalem.'));
    if (rep.maxOdMm > 0) {
      /* Birim kart sayısının içinde değil etiketinde: "5.01 mm" 26 px yazıyla
         kart genişliğine sığmıyor ve kartı komşularından uzun yapıyordu. */
      cards.appendChild(massCard('', String(rep.maxOdMm), 'En kalın demet parçası Ø (mm)',
        'Geçiş deliği, kanal ve kılıf ölçüsü bu çapa göre seçilir.'));
    }
    wrap.appendChild(cards);

    /* Yöntem notu doğrudan çekirdek modülden gelir: doluluk faktörünün
       şartname değeri OLMADIĞI uyarısı arayüzde kopyalanmaz, taşınır. */
    wrap.appendChild(h('div', 'panel-hint', rep.note));

    if (rep.maxOdMm > 0) {
      const sz = HMass.sleeveSizeFor(rep.maxOdMm);
      wrap.appendChild(h('div', 'panel-hint',
        'En kalın demet parçası ' + rep.maxOdMm + ' mm. Bu çapa uyan standart kılıf ölçüsü: ' +
        (sz != null ? sz + ' mm' : 'ölçü tablosunun dışında — özel çözüm gerekir') +
        '. Öneri %15 montaj payı içerir; bu pay bir şartname değeri değil, geçirme kolaylığı içindir.'));
    }

    /* --- 1. Kategori dökümü --- */
    wrap.appendChild(h('div', 'section-title', 'Kategori Dökümü'));
    const bt = massTable(['Kategori', 'Bilinen kütle', 'Toplamdaki payı']);
    rep.buckets.forEach((b) => {
      const share = m.total > 0 ? (Math.round((b.grams / m.total) * 1000) / 10) + ' %' : '—';
      massRow(bt, [b.tr, HMass.formatGrams(b.grams), share]);
    });
    /* Toplam satırı: kalemlerin toplamı ile üstteki kartın aynı sayı olduğunu
       kullanıcı gözle doğrulayabilsin diye tabloda da tekrarlanır. */
    massRow(bt, ['Bilinen toplam', HMass.formatGrams(m.total), m.total > 0 ? '100 %' : '—'])
      .style.fontWeight = '700';
    wrap.appendChild(bt);
    wrap.appendChild(h('div', 'panel-hint',
      '0 g yazan kategori iki farklı şey anlatabilir: o türde parça yoktur ya da parçalar vardır ' +
      'ama kütleleri tanımlı değildir. Hangisi olduğu aşağıdaki bilinmeyen kalemler listesinden görülür.'));

    /* --- 2. Kütlesi bilinmeyen kalemler --- */
    wrap.appendChild(h('div', 'section-title', 'Kütlesi Bilinmeyen Kalemler'));
    if (!m.unknownItems.length) {
      wrap.appendChild(h('div', 'empty-note',
        m.itemCount ? 'Kütlesi bilinmeyen kalem yok — toplam, projedeki tüm kalemleri kapsıyor.'
          : 'Projede kütlesi hesaplanacak kalem yok.'));
    } else {
      wrap.appendChild(h('div', 'panel-hint',
        'Eksik kütle verisini kapatmanın yol haritası budur. Konektör, kontak, aksesuar, terminal ve ' +
        'eleman kütleleri parça kaydındaki massG (gram) alanından okunur; üretici kataloğundan ya da ' +
        'tartımdan girilir. Kablo kütlesi normalde kesitten HESAPLANIR — kablo satırı burada ' +
        'görünüyorsa üç sebepten biri vardır: AWG çözülememiştir, parça numarası çözülememiştir, ' +
        'ya da katalog o tipi tanıyor ama birim ağırlığını bilmiyordur (koaksiyeller). Üçünde de ' +
        'çözüm aynı: kabloyu seçip denetçideki "Birim Kütle (g/m)" alanına ölçtüğünüz değeri girin — ' +
        'elle girilen değer katalogun önüne geçer.'));
      const ut = massTable(['#', 'Tür', 'Kalem', 'Adet']);
      m.unknownItems.forEach((it, i) => {
        massRow(ut, [String(i + 1), UNKNOWN_KIND_TR[it.kind] || it.kind, it.label, String(it.count)]);
      });
      wrap.appendChild(ut);
    }

    /* --- 3. Demet parçaları: çap, kılıf ölçüsü, birim kütle --- */
    wrap.appendChild(h('div', 'section-title', 'Demet Parçaları — Çap ve Kütle'));
    if (!rep.segments.length) {
      wrap.appendChild(h('div', 'empty-note',
        'Projede iki varlığı birleştiren kablo yok; demet parçası çıkarılamadı.'));
    } else {
      wrap.appendChild(h('div', 'panel-hint',
        'Parça kütlesi YALNIZCA o parçadaki kabloların ve kaplamanın kütlesidir; konektör, kontak ve ' +
        'aksesuar dahil değildir. Ayrıca parça boyu, gruptaki en uzun kablonun boyu alınır. Bu iki ' +
        'nedenle parça kütlelerinin toplamı proje toplamına eşit olmak zorunda değildir — bu bir ' +
        'tutarsızlık değil, iki farklı sorunun iki farklı cevabıdır. Çap hesabının yöntemi her satırın ' +
        'ipucu metnindedir.'));
      const st = massTable(['#', 'Parça', 'Kablo', 'Boy (mm)', 'Çekirdek Ø (mm)', 'Dış Ø (mm)',
        'Kaplama', 'Önerilen kılıf (mm)', 'Birim kütle (g/m)', 'Kütle (g)', 'Belirsizlik']);
      rep.segments.forEach((s, i) => {
        massRow(st, [
          String(i + 1),
          s.from + ' → ' + s.to,
          String(s.count),
          String(s.lengthMm || 0),
          s.coreOdMm == null ? '—' : String(s.coreOdMm),
          s.odMm == null ? '—' : String(s.odMm),
          s.coverType ? s.coverType + ' (' + s.coverSource + ')' : '—',
          /* sleeveSize, HMass.sleeveSizeFor() çıktısıdır; null = ölçü tablosu dışı,
             yani öneri UYDURULMAZ. */
          s.sleeveSize == null ? '— tablo dışı' : String(s.sleeveSize),
          s.massPerMeter == null ? '—' : String(s.massPerMeter),
          s.massGrams == null ? '—' : String(s.massGrams),
          segUncertainty(s)
        ], 'Çap yöntemi: ' + s.odMethod + ' · doluluk faktörü k=' + s.packing +
          (s.coverGrowthMm ? ' · kaplama çapa +' + s.coverGrowthMm + ' mm ekledi' : ''));
      });
      wrap.appendChild(st);
    }

    return wrap;
  }

  function render() {
    const state = getState();
    container.innerHTML = '';
    ensureStyle();

    const undefList = undefRows(state);

    const header = h('div', 'panel-header');
    const left = h('div');
    left.appendChild(h('h2', null, 'Malzeme Listesi (BOM)'));
    /* Sayaç özetin İÇİNDE: kullanıcı listeyi tek tek taramadan kaç kalemin
       tanımsız olduğunu görmeli. Sıfırken hiç yazılmaz — "0 tanımsız" satırı
       her açılışta yer kaplar ve bir süre sonra okunmaz olur. */
    left.appendChild(h('div', 'panel-sub', state.bom.length + ' kalem · toplam ' +
      state.bom.filter((r) => r.unit === 'adet').reduce((s, r) => s + (Number(r.qty) || 0), 0) + ' adet parça' +
      (undefList.length ? ' · ' + undefList.length + ' kalem TANIMSIZ' : '')));
    header.appendChild(left);

    const actions = h('div', 'panel-actions');
    const syncBtn = h('button', 'tbtn', '⟳ Diyagramdan Senkronize Et');
    syncBtn.addEventListener('click', () => { HDerive.syncBom(state); onChange('bom-sync'); });
    const addBtn = h('button', 'tbtn', '＋ Manuel Satır');
    addBtn.addEventListener('click', () => {
      state.bom.push({
        id: HSchema.nextId('bom'), auto: false, locked: true, item: '', refDes: '',
        partNumber: '', ehsimStockNo: '', description: '', qty: 1, unit: 'adet', manufacturer: '', notes: ''
      });
      onChange('bom-ekle');
    });
    const csvBtn = h('button', 'tbtn', '⤓ CSV');
    csvBtn.title = 'Malzeme listesini, kesim listesini ve kütle dökümünü CSV olarak indir';
    csvBtn.addEventListener('click', () => {
      const blob = new Blob([toCsv(state)], { type: 'text/csv;charset=utf-8' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = (state.meta.drawingNumber || 'harness').replace(/[^a-z0-9\-_]+/gi, '_') + '_BOM.csv';
      a.click();
      if (window.HApp) HApp.toast('BOM, CSV olarak indirildi.');
    });
    actions.appendChild(syncBtn); actions.appendChild(addBtn); actions.appendChild(csvBtn);
    header.appendChild(actions);
    container.appendChild(header);

    container.appendChild(h('div', 'panel-hint',
      'Kilit açıkken (Oto) satırlar diyagramla otomatik güncellenir. Kilitli satırlar manuel düzenlemenizi korur ve senkronizasyondan etkilenmez. ' +
      'Durum rozetine tıklayarak kilidi değiştirebilirsiniz.'));

    /* Tanımsız kalem afişi — kütle bölümündeki uyarı bandıyla AYNI sınıfı
       kullanır (warn-banner). Yeni bir uyarı biçimi açılmadı: aynı ağırlıkta
       iki uyarı ekranda farklı görünürse kullanıcı birini önemsiz sanır. */
    if (undefList.length) {
      const noLib = undefList.filter((x) => x.undef.noLibrary).length;
      const noPn = undefList.filter((x) => x.undef.noPn).length;
      const w = h('div', 'warn-banner');
      w.appendChild(h('span', null, '⚠'));
      w.appendChild(h('span', null,
        undefList.length + ' kalem TANIMSIZ ve bu hâliyle SİPARİŞ EDİLEMEZ' +
        ' — ' + noPn + ' kalemin parça numarası boş, ' + noLib +
        ' kalem kütüphane kaydına bağlı değil. (Bir kalem her iki eksiği birden ' +
        'taşıyabilir; sayıların toplamı kalem sayısını aşabilir.) Kütüphane bağı ' +
        'olmayan konektörün numarası elle girilmiş olsa bile hiçbir katalogla ' +
        'doğrulanmamıştır. Tanımsız satırlar aşağıda işaretlidir ve CSV çıktısına ' +
        'da "Tanım Durumu" sütunuyla girer.'));
      container.appendChild(w);
    }

    const table = document.createElement('table');
    table.className = 'data-table';
    const thead = document.createElement('tr');
    ['#', 'Kalem', 'Ref Des', 'Parça No', 'EHSİM Stok No', 'Açıklama', 'Miktar', 'Birim', 'Üretici', 'Not', 'Durum', ''].forEach((t) => {
      const th = document.createElement('th'); th.textContent = t; thead.appendChild(th);
    });
    table.appendChild(thead);

    state.bom.forEach((r, idx) => {
      const tr = document.createElement('tr');
      const u = undefOf(r);
      if (u.undef) tr.className = 'bom-undef';
      const tdIdx = document.createElement('td'); tdIdx.textContent = idx + 1;
      tr.appendChild(tdIdx);
      tr.appendChild(cell(r.item, (v) => { r.item = v; onEdit('bom'); }));
      tr.appendChild(cell(r.refDes, (v) => { r.refDes = v; onEdit('bom'); }));
      tr.appendChild(cell(r.partNumber, (v) => { r.partNumber = v; onEdit('bom'); }));
      /* EHSİM stok numarası: manuel satırlarda da elle girilebilir. */
      tr.appendChild(cell(r.ehsimStockNo, (v) => { r.ehsimStockNo = v; onEdit('bom'); }));
      tr.appendChild(cell(r.description, (v) => { r.description = v; onEdit('bom'); }));
      tr.appendChild(cell(r.qty, (v) => { r.qty = v; onEdit('bom'); }, 'number'));
      tr.appendChild(cell(r.unit, (v) => { r.unit = v; onEdit('bom'); }));
      tr.appendChild(cell(r.manufacturer, (v) => { r.manufacturer = v; onEdit('bom'); }));
      tr.appendChild(cell(r.notes, (v) => { r.notes = v; onEdit('bom'); }));

      const tdStatus = document.createElement('td');
      const chip = h('span', 'lock-chip' + (r.locked ? ' locked' : ''), r.locked ? 'Kilitli' : (r.auto ? 'Oto' : 'Manuel'));
      chip.title = 'Kilit durumunu değiştirmek için tıklayın';
      chip.addEventListener('click', () => { r.locked = !r.locked; onChange('bom-kilit'); });
      tdStatus.appendChild(chip);
      /* Rozet, Kural Denetimi'nin uyarı etiketiyle AYNI sınıfı taşır
         (drc-sev-tag sev-warning): iki ekranda aynı şeyin aynı görünmesi
         için. Yeni sütun AÇILMADI — "Durum" sütunu zaten satırın hâlini
         anlatıyor ve sütun eklemek tabloyu dar pencerede taşırırdı. */
      if (u.undef) {
        const tag = h('span', 'drc-sev-tag sev-warning', 'TANIMSIZ');
        tag.title = 'Bu kalem tanımsız — ' + u.text +
          '. Tanımsız kalem bu hâliyle sipariş edilemez; parça numarasını girin ' +
          'ya da konektörü kütüphane kaydına bağlayın.';
        tdStatus.appendChild(tag);
      }
      tr.appendChild(tdStatus);

      const tdDel = document.createElement('td');
      const del = h('button', 'row-del-btn', '✕');
      del.addEventListener('click', () => {
        state.bom = state.bom.filter((x) => x.id !== r.id);
        onChange('bom-sil');
      });
      tdDel.appendChild(del);
      tr.appendChild(tdDel);

      table.appendChild(tr);
    });
    container.appendChild(table);

    if (!state.bom.length) {
      container.appendChild(h('div', 'empty-note',
        'BOM boş. "Diyagramdan Senkronize Et" ile konektör, kontak, aksesuar, terminal, eleman ve kablo listesini otomatik oluşturabilirsiniz.'));
    }

    /* Kesim listesi — core/cutlength.js yüklü değilse bölüm sessizce atlanır
       (script satırı index.html'de bulunmayabilir); sayfa çökmez. */
    if (window.HCutLength && HCutLength.analyze) {
      container.appendChild(renderCutList(state));
    }

    /* Kütle bölümü — core/mass.js yüklü değilse sessizce atlanır (kesim
       listesiyle aynı gerekçe). Bu modül uzun süre index.html'de YÜKLÜ ama
       hiçbir yerden ÇAĞRILMIYORDU; aşağıdaki satır o bağı kuran tek yerdir,
       bu yüzden tests/massui-test.js kaynak metninde ayrıca bekçiler. */
    if (window.HMass && HMass.report) {
      container.appendChild(renderMassBlock(state));
    }
  }

  function init(opts) {
    container = opts.container;
    getState = opts.getState;
    onChange = opts.onChange;
    onEdit = opts.onEdit || opts.onChange;
  }

  /* massCsvLines dışa açıktır çünkü cutCsvLines de öyle: bloklar tek tek
     sınanabilsin ve HMass yokken gerçekten BOŞ döndüğü kanıtlanabilsin.
     undefOf / undefRows / undefCsvLines aynı gerekçeyle açıktır: "hangi satır
     neden tanımsız" kararı DOM'a hiç girmeden sınanabilmelidir. */
  window.HBom = { init, render, toCsv, cutCsvLines, massCsvLines, undefOf, undefRows, undefCsvLines };
})();
