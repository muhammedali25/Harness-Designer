/* Harness Designer - Wiring Diagram (elektriksel bağlantı şeması)
 *
 * ================= TASARIM KARARI =================
 * Önceki sürüm tek bir "ana konektör" seçiyor (pickMain) ve YALNIZCA o
 * konektöre değen kabloları satır satır çiziyordu. Ana konektöre değmeyen
 * kablolar çizimin altında "DİĞER BAĞLANTILAR" başlığı altında düz metin
 * satırına düşüyordu — yani projedeki kabloların bir kısmı şemada hiç
 * görünmüyordu (örnek projede 11 kablonun 6'sı metne düşüyordu).
 *
 * Değerlendirilen seçenekler:
 *   (a) Bölüm bölüm şema: her konektör/varlık için kendi satır bloğu,
 *       kablolar iki blok arasında çizilir.
 *   (b) Kaynak-hedef (from-to) merdiven şeması: her kablo tek bir satır;
 *       solda kaynak ucu, sağda hedef ucu, ortada gerçek renkli hat.
 *   (c) Mevcut düzeni koruyup her varlık için ayrı bir blok üretip
 *       blokları alt alta dizmek.
 *
 * SEÇİLEN: (b) + (a) karması — "varlık çiftine göre bloklanmış from-to
 * merdiveni". Gerekçe:
 *   · Her kablo TAM OLARAK bir satır üretir. Kapsam (hiçbir kablo düşmez)
 *     ve tekrarsızlık (aynı kablo iki kez çizilmez) ek bir hesap yapmadan,
 *     yapının kendisinden garanti olur: satır sayısı = kablo sayısı.
 *   · Topolojiden bağımsızdır. Konektör-konektör, konektör-nokta,
 *     nokta-nokta, aynı konektör içi köprü, kopuk demet — hepsi aynı
 *     biçimde çizilir; "ana konektör" varsayımı tamamen kalkar.
 *   · (c) aynı kabloyu iki farklı varlığın bloğunda iki kez çizerdi.
 *     (a) tek başına bloklar arası hatların çakışmasını yönetmek zorunda
 *     kalırdı; kablo sayısı arttıkça okunmaz hâle gelirdi.
 *   · Aynı iki varlık arasındaki kablolar tek blokta toplandığı için
 *     çizim yine "bölüm bölüm" okunur: bir blok = bir arayüz.
 *
 * Bloklar içerik yüksekliğine göre birden çok sütuna dağıtılır; böylece
 * çok kablolu projelerde sayfa oranı (viewBox) makul kalır ve baskıda
 * okunabilir bir ölçek elde edilir.
 *
 * Her hatta korunan bilgiler: pin numarası, net adı, AWG, gerçek renk +
 * renk kodu, uzunluk, ekran (kesikli çift çizgi) ve büküm (dalgalı çizgi)
 * göstergesi, balon numarası.
 */
(function () {
  /* ================= Ölçüler ================= */
  const CELL_W = 30;          /* pin hücresi genişliği */
  const CELL_H = 22;          /* satır aralığına yakın: pin kolonu bütün görünür */
  const SYM_W = 34;           /* soldaki terminal/nokta sembolü için ayrılan yer */
  const LINE_W = 306;         /* yatay kablo hattının uzunluğu */
  const BALLOON_R = 9;
  const BALLOON_GAP = 26;
  const COL_W = 470;          /* bir sütunun toplam genişliği */
  const MARGIN = 26;
  const TITLE_H = 58;         /* başlık şeridinin yüksekliği */
  const HEADER_H = 22;        /* blok başlığının yüksekliği */
  const ROW_H = 28;           /* satır aralığı (spec + hat + net yazısı sığar) */
  const BLOCK_GAP = 16;
  const MIN_W = 680;
  const TARGET_RATIO = 2.35;  /* hedeflenen genişlik/yükseklik oranı */
  const MAX_COLS = 8;
  const MAX_ROWS_PER_BLOCK = 30;
  const FOOT_EST = 74;        /* sütun sayısı seçilirken kullanılan alt not tahmini */

  /* Yaklaşık karakter genişlikleri (yazı üst üste binmesin diye kırpma için) */
  const CW_HEAD = 6.2;        /* 10.5px kalın */
  const CW_SPEC = 5.5;        /* 9px kalın */
  const CW_NET = 4.3;         /* 7.5px */

  const TEXT = {
    tr: {
      title: 'WIRING DIAGRAM / ELEKTRİKSEL BAĞLANTI ŞEMASI',
      empty: 'Bağlantı tanımlanmadı — önce Blok Şema sayfasında kablo çizin.',
      subtitle: (wires, groups) => 'Projedeki tüm bağlantılar — ' + wires + ' kablo, ' + groups + ' arayüz',
      note: (n) => 'Her satır bir kabloyu gösterir; projedeki ' + n +
        ' kablonun tamamı bu şemada çizilmiştir. Balon numarası bağlantı listesindeki sıra numarasıdır.',
      shielding: 'Kesikli çift çizgi ekranlı kabloyu; iki karşıt fazlı iplikten oluşan örgü hat ' +
        'bükümlü damarı gösterir. Balonların sağındaki köşeli parantez ve etiket (TP1 …) ' +
        'aynı bükümlü grubun damarlarını birleştirir. Ekran, belirtilen topraklama noktasına sonlandırılacaktır.',
      continued: 'devam'
    },
    en: {
      title: 'WIRING DIAGRAM',
      empty: 'No connections defined. Draw wires in the block diagram first.',
      subtitle: (wires, groups) => 'All project connections — ' + wires + ' wires, ' + groups + ' interfaces',
      note: (n) => 'Each row shows one wire. All ' + n + ' project wires are shown. Balloon numbers refer to the connection list.',
      shielding: 'The dashed double line identifies shielding. The two crossing traces identify twisted conductors. ' +
        'A bracket and tag (TP1 …) group the conductors of the same twist group. Terminate the shield at the specified ground point.',
      continued: 'continued'
    }
  };

  function esc(v) {
    return String(v == null ? '' : v)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  /* Metni verilen piksel genişliğine sığacak şekilde kısaltır. */
  function fit(text, maxPx, charW) {
    const s = String(text == null ? '' : text);
    const max = Math.max(3, Math.floor(maxPx / charW));
    return s.length <= max ? s : (s.slice(0, max - 1) + '…');
  }

  /* Sayısal alan; eski dosyalarda metin olarak gelmiş olabilir. */
  function num(v) {
    const n = typeof v === 'number' ? v : parseFloat(v);
    return isFinite(n) ? n : 0;
  }

  /* ================= Uç noktası yardımcıları ================= */

  function keyOf(end) {
    return end && end.kind ? (end.kind + ':' + end.refId) : 'yok:yok';
  }

  function entityOf(state, end) {
    if (!end || !end.kind) return null;
    return HSchema.findEntity(state, end.kind, end.refId);
  }

  function pinOf(state, end) {
    const e = entityOf(state, end);
    if (!e || !e.pins || !end) return null;
    return e.pins.find((p) => p.id === end.pinId) || null;
  }

  function pinNumOf(state, end) {
    const p = pinOf(state, end);
    if (!p) return '';
    return String(p.num == null ? '' : p.num);
  }

  /* Pinli uç (konektör/eleman) kare hücreyle, diğerleri sembolle çizilir. */
  function hasCell(end) {
    return !!end && (end.kind === 'connector' || end.kind === 'component');
  }

  function entTitle(state, end) {
    const e = entityOf(state, end);
    return e && e.refDes ? String(e.refDes) : '?';
  }

  function entDesc(state, end, lang) {
    const e = entityOf(state, end);
    if (!e || !end) return '';
    if (end.kind === 'connector') return e.name || '';
    if (end.kind === 'terminal') return e.signal || HSchema.labelIn(HSchema.TERMINAL_TYPES, e.type, lang, '');
    if (end.kind === 'node') return HSchema.labelIn(HSchema.NODE_TYPES, e.type, lang, '');
    if (end.kind === 'component') return e.value || HSchema.labelIn(HSchema.COMPONENT_TYPES, e.type, lang, '');
    return '';
  }

  function endCaption(state, end, lang) {
    const t = entTitle(state, end);
    const d = entDesc(state, end, lang);
    return d ? (t + ' · ' + d) : t;
  }

  /* Pin numaralarını doğal sırada karşılaştırır; gövde (SH) pini en sona gider. */
  function pinRankVal(s) {
    const v = String(s == null ? '' : s).trim();
    if (!v) return 1e9;
    if (/^sh/i.test(v)) return 9e8;
    const m = v.match(/\d+/);
    if (m) return parseInt(m[0], 10);
    return 5e8 + v.charCodeAt(0);
  }
  function cmpPin(a, b) { return pinRankVal(a) - pinRankVal(b); }

  /* ================= Büküm gösterimi =================
   *
   * Eski çizim, hattın ÜSTÜNE tek taraflı küçük Q yayları diziyordu; bu
   * "kabarcık dizisi" gibi okunuyor, büküme benzemiyordu. Bükümlü çift
   * teknik çizimde İKİ karşıt fazlı iplik olarak gösterilir: iplikler
   * yarım sarımda bir kesişir, kesişme noktaları hattın ekseninde toplanır.
   * Burada hat zaten tek bir kabloyu (satırı) temsil ettiği için iki iplik
   * de kablonun KENDİ renginde çizilir — okuyucu "bu damar bükümlüdür"
   * bilgisini alır; hangi damarla büküldüğü ise satırları birleştiren
   * köşeli parantez ve grup etiketiyle (TP1 …) verilir.
   */
  /* Sarım, genliğin ~7 katı uzunlukta seçilir: daha kısası "kabarcık dizisi"
     gibi yuvarlanır, daha uzunu büküm olduğu anlaşılmayacak kadar yayılır. */
  const TW_AMP = 3;             /* iplik genliği */
  const TW_PERIOD = 21;         /* bir tam sarımın yatay uzunluğu */

  function twistStrand(x1, x2, y, phase) {
    const len = x2 - x1;
    if (!(len > 8)) return '';
    const turns = Math.max(2, Math.round(len / TW_PERIOD));
    const steps = turns * 12;
    let d = '';
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const px = x1 + len * t;
      const py = y + TW_AMP * Math.sin(2 * Math.PI * turns * t + phase);
      d += (i ? ' L ' : 'M ') + px.toFixed(2) + ' ' + py.toFixed(2);
    }
    return d;
  }

  /* Açık renkli kablolar beyaz zeminde kaybolmasın diye altına gölge hat çizilir. */
  function isPale(hex) {
    const h = String(hex || '').replace('#', '');
    if (h.length !== 6) return false;
    const r = parseInt(h.slice(0, 2), 16), g = parseInt(h.slice(2, 4), 16), b = parseInt(h.slice(4, 6), 16);
    if (isNaN(r) || isNaN(g) || isNaN(b)) return false;
    return (0.299 * r + 0.587 * g + 0.114 * b) > 190;
  }

  /* ================= Uç sembolleri (yerel koordinat: hattın ucu = 0,0) ================= */

  function endSymbolLocal(state, end) {
    if (end && end.kind === 'terminal') {
      const t = entityOf(state, end);
      const type = t ? t.type : 'loose';
      if (type === 'ring') {
        return '<circle cx="10" cy="0" r="7" class="wd-term" /><circle cx="10" cy="0" r="3" class="wd-term-hole" />';
      }
      if (type === 'banana') return '<rect x="0" y="-4" width="20" height="8" rx="4" class="wd-term" />';
      if (type === 'spade') return '<path d="M 0 -5 L 16 -5 L 16 5 L 0 5 Z" class="wd-term" />';
      if (type === 'ferrule') return '<rect x="0" y="-4" width="18" height="8" class="wd-term" />';
      if (type === 'faston-m' || type === 'blade') {
        return '<rect x="0" y="-5" width="17" height="10" class="wd-term" /><circle cx="8" cy="0" r="2" class="wd-term-hole" />';
      }
      if (type === 'faston-f') {
        return '<rect x="0" y="-6" width="18" height="12" class="wd-term" />' +
          '<rect x="2" y="-3.4" width="14" height="6.8" class="wd-term-hole" />';
      }
      if (type === 'butt') {
        return '<rect x="0" y="-4" width="20" height="8" rx="2" class="wd-term" />' +
          '<line x1="10" y1="-4" x2="10" y2="4" class="wd-line" />';
      }
      if (type === 'cap') return '<path d="M 0 -5 L 12 -5 Q 20 0 12 5 L 0 5 Z" class="wd-term" />';
      if (type === 'alligator') {
        return '<path d="M 0 -5 L 18 -2 L 10 0 L 18 2 L 0 5 Z" class="wd-term" />';
      }
      return '<path d="M 0 -5 L 14 0 L 0 5 Z" class="wd-term" />';
    }
    if (end && end.kind === 'node') {
      const n = entityOf(state, end);
      const type = n ? n.type : 'breakout';
      if (type === 'ground') {
        return '<line x1="8" y1="-7" x2="8" y2="0" class="wd-line" />' +
          '<line x1="1" y1="0" x2="15" y2="0" class="wd-line" />' +
          '<line x1="4" y1="3.5" x2="12" y2="3.5" class="wd-line" />' +
          '<line x1="6.5" y1="7" x2="9.5" y2="7" class="wd-line" />';
      }
      if (type === 'splice') {
        return '<rect x="0" y="-4" width="18" height="8" class="wd-term" />' +
          '<line x1="9" y1="-4" x2="9" y2="4" class="wd-line" />';
      }
      if (type === 'shieldTie') {
        return '<circle cx="9" cy="0" r="6" class="wd-term" /><circle cx="9" cy="0" r="2.4" class="wd-node-dot" />';
      }
      return '<circle cx="8" cy="0" r="4.5" class="wd-node-dot" />';
    }
    /* tanımsız / silinmiş uç */
    return '<path d="M 0 -5 L 14 0 L 0 5 Z" class="wd-term" />';
  }
  const SYM_REACH = 22;   /* sembolün hattan itibaren kapladığı yatay genişlik */

  /* ================= Varlık sıralaması ================= */

  /* En çok kabloya sahip varlık en solda; sıralama blokların dizilişini belirler. */
  function entityRanks(state, wires) {
    const KIND_ORDER = { connector: 0, component: 1, node: 2, terminal: 3 };
    const cnt = {}, meta = {};
    wires.forEach((w) => {
      [w.endA, w.endB].forEach((e) => {
        const k = keyOf(e);
        cnt[k] = (cnt[k] || 0) + 1;
        if (!meta[k]) meta[k] = { key: k, kind: e && e.kind ? e.kind : '', title: entTitle(state, e) };
      });
    });
    const ord = (k) => (KIND_ORDER[k] == null ? 9 : KIND_ORDER[k]);
    const list = Object.keys(meta).map((k) => meta[k]);
    list.sort((a, b) => (cnt[b.key] - cnt[a.key]) || (ord(a.kind) - ord(b.kind)) ||
      (a.title < b.title ? -1 : (a.title > b.title ? 1 : 0)));
    const rank = {};
    list.forEach((m, i) => { rank[m.key] = i; });
    return rank;
  }

  /* ================= Blokları sütunlara dağıtma ================= */

  /* Blokları sırayı bozmadan, hiçbir sütun `limit` yüksekliğini aşmayacak
   * şekilde sütunlara dizer. maxCols verilirse son sütun taşabilir. */
  function fillColumns(blocks, limit, maxCols) {
    const cols = [[]];
    const heights = [0];
    blocks.forEach((b) => {
      let ci = cols.length - 1;
      const add = heights[ci] ? BLOCK_GAP + b.h : b.h;
      if (heights[ci] && heights[ci] + add > limit && (!maxCols || cols.length < maxCols)) {
        cols.push([]); heights.push(0); ci = cols.length - 1;
      }
      cols[ci].push(b);
      heights[ci] += heights[ci] ? BLOCK_GAP + b.h : b.h;
    });
    return { cols: cols, heights: heights, maxH: Math.max.apply(null, heights) };
  }

  /* n sütuna sığdıran EN KÜÇÜK sütun yüksekliğini ikili arama ile bulur;
   * böylece sütunlar dengeli dolar (biri yarı boş kalmaz). */
  function packColumns(blocks, n) {
    let total = 0, maxBlock = 0;
    blocks.forEach((b, i) => { total += b.h + (i ? BLOCK_GAP : 0); if (b.h > maxBlock) maxBlock = b.h; });
    let lo = Math.max(1, maxBlock), hi = Math.max(lo, total);
    while (lo < hi) {
      const mid = Math.floor((lo + hi) / 2);
      if (fillColumns(blocks, mid, 0).cols.length <= n) hi = mid; else lo = mid + 1;
    }
    return fillColumns(blocks, lo, n);
  }

  /* ================= Boş çizim ================= */

  function emptySvg(t) {
    return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 900 220" class="wd-svg" preserveAspectRatio="xMidYMid meet">' +
      '<text x="450" y="96" text-anchor="middle" class="wd-title">' +
      esc(t.title) + '</text>' +
      '<text x="450" y="132" text-anchor="middle" class="wd-empty">' + esc(t.empty) + '</text></svg>';
  }

  /* ================= Ana çizim ================= */

  function buildSvg(state, opts) {
    const lang = opts && opts.lang === 'en' ? 'en' : 'tr';
    const t = TEXT[lang];
    state = state || {};
    const all = Array.isArray(state.wires) ? state.wires : [];
    const wires = all.filter((w) => !!w);
    if (!wires.length) {
      return emptySvg(t);
    }

    /* --- 1) Kabloları varlık çiftine göre bloklara ayır --- */
    const rank = entityRanks(state, wires);
    const rankOf = (k) => (rank[k] == null ? 9999 : rank[k]);
    const groups = [];
    const byKey = {};
    wires.forEach((w) => {
      const ka = keyOf(w.endA), kb = keyOf(w.endB);
      const swap = rankOf(kb) < rankOf(ka);
      const left = swap ? w.endB : w.endA;
      const right = swap ? w.endA : w.endB;
      const gk = swap ? (kb + '|' + ka) : (ka + '|' + kb);
      if (!byKey[gk]) {
        byKey[gk] = {
          key: gk, left: left, right: right, rows: [],
          rl: Math.min(rankOf(ka), rankOf(kb)), rr: Math.max(rankOf(ka), rankOf(kb))
        };
        groups.push(byKey[gk]);
      }
      byKey[gk].rows.push({ wire: w, left: left, right: right });
    });
    groups.sort((a, b) => (a.rl - b.rl) || (a.rr - b.rr) || (a.key < b.key ? -1 : (a.key > b.key ? 1 : 0)));
    groups.forEach((g) => {
      g.rows.sort((p, q) =>
        cmpPin(pinNumOf(state, p.left), pinNumOf(state, q.left)) ||
        cmpPin(pinNumOf(state, p.right), pinNumOf(state, q.right)));
    });

    /* --- 2) Çok satırlı blokları parçalara böl (sütun yüksekliği kontrol altında kalsın) --- */
    const blocks = [];
    groups.forEach((g) => {
      for (let i = 0; i < g.rows.length; i += MAX_ROWS_PER_BLOCK) {
        const part = g.rows.slice(i, i + MAX_ROWS_PER_BLOCK);
        blocks.push({
          left: g.left, right: g.right, rows: part,
          cont: i > 0, h: HEADER_H + part.length * ROW_H
        });
      }
    });

    /* --- 3) Sütun sayısını sayfa oranına göre seç --- */
    let best = null;
    const maxCols = Math.max(1, Math.min(MAX_COLS, blocks.length));
    for (let n = 1; n <= maxCols; n++) {
      const packed = packColumns(blocks, n);
      const w = Math.max(MIN_W, MARGIN * 2 + packed.cols.length * COL_W);
      const h = TITLE_H + packed.maxH + FOOT_EST;
      const score = Math.abs((w / h) - TARGET_RATIO);
      if (!best || score < best.score - 1e-9) best = { score: score, packed: packed };
    }

    const cols = best.packed.cols;
    const contentW = MARGIN * 2 + cols.length * COL_W;
    const totalW = Math.max(contentW, MIN_W);
    const xOff = (totalW - contentW) / 2 + MARGIN;
    cols.forEach((col, ci) => {
      const x0 = xOff + ci * COL_W;
      let y = TITLE_H;
      col.forEach((b) => { b.x0 = x0; b.y = y; y += b.h + BLOCK_GAP; });
    });

    /* --- 4) Çizim --- */
    let out = '';
    out += '<text x="' + (totalW / 2) + '" y="30" text-anchor="middle" class="wd-title">' +
      esc(t.title) + '</text>';
    out += '<text x="' + (totalW / 2) + '" y="46" text-anchor="middle" class="wd-subtitle">' +
      esc(t.subtitle(wires.length, groups.length)) + '</text>';

    const rowGeom = {};
    blocks.forEach((b) => { out += drawBlock(state, b, rowGeom, lang); });
    out += drawGroupMarks(state, rowGeom);

    /* --- 5) Alt notlar --- */
    let bottom = TITLE_H + best.packed.maxH;
    const noteX = xOff;
    const anyShield = wires.some((w) => w.shielded);
    const anyTwist = wires.some((w) => w.twisted);
    bottom += 26;
    out += '<line x1="' + noteX + '" y1="' + (bottom - 12) + '" x2="' + (totalW - MARGIN) + '" y2="' + (bottom - 12) +
      '" class="wd-rule" />';
    function noteLines(x, text) {
      const max = Math.floor((totalW - MARGIN - x) / 4.9);
      let line = '';
      const lines = [];
      text.split(' ').forEach((word) => {
        if (line && line.length + word.length + 1 > max) { lines.push(line); line = ''; }
        line += (line ? ' ' : '') + word;
      });
      if (line) lines.push(line);
      lines.forEach((value, index) => {
        out += '<text x="' + x + '" y="' + (bottom + index * 13) + '" class="wd-note">' + esc(value) + '</text>';
      });
      bottom += Math.max(0, lines.length - 1) * 13;
    }
    noteLines(noteX, t.note(wires.length));
    if (anyShield || anyTwist) {
      bottom += 26;
      out += '<path d="M ' + (noteX + 8) + ' ' + (bottom - 10) + ' L ' + (noteX + 19) + ' ' + (bottom + 2) +
        ' L ' + (noteX - 3) + ' ' + (bottom + 2) + ' Z" class="wd-warn" />';
      out += '<text x="' + (noteX + 8) + '" y="' + bottom + '" text-anchor="middle" class="wd-warn-text">!</text>';
      noteLines(noteX + 28, t.shielding);
    }
    bottom += 18;

    return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + totalW + ' ' + bottom +
      '" class="wd-svg" preserveAspectRatio="xMidYMid meet">' + out + '</svg>';
  }

  /* ================= Bükümlü grup işareti (satırlar arası ilişki) =================
   * Bir satır bir kabloyu gösterir; bükümlü çift ise İKİ satırdır. İkisinin
   * aynı fiziksel çifti oluşturduğu, balonların sağındaki köşeli parantez ve
   * grup etiketiyle (TP1 …) bildirilir. Üyeler farklı bloklara düşmüşse
   * parantez çizilemez; o zaman her satır kendi yanında grup etiketini alır.
   */
  function drawGroupMarks(state, rowGeom) {
    if (typeof HSchema === 'undefined' || !HSchema.wireGroupList) return '';
    const groups = HSchema.wireGroupList(state).filter((g) => HSchema.isTwistedGroupType(g.type));
    let out = '';
    groups.forEach((g) => {
      const byCol = {};
      (g.wireIds || []).forEach((id) => {
        const r = rowGeom[id];
        if (!r) return;
        (byCol[r.colX] = byCol[r.colX] || []).push(r);
      });
      Object.keys(byCol).forEach((k) => {
        const rows = byCol[k].slice().sort((p, q) => p.y - q.y);
        const bx = rows[0].balloonX + BALLOON_R + 6;
        const lab = g.refDes || 'TP';
        if (rows.length >= 2) {
          const y1 = rows[0].y, y2 = rows[rows.length - 1].y;
          out += '<path d="M ' + (bx + 5) + ' ' + y1 + ' L ' + bx + ' ' + y1 +
            ' L ' + bx + ' ' + y2 + ' L ' + (bx + 5) + ' ' + y2 + '" class="wd-group-brace" />';
          out += '<text x="' + (bx + 8) + '" y="' + ((y1 + y2) / 2 + 3) + '" class="wd-group-label">' +
            esc(lab) + '</text>';
        } else {
          out += '<text x="' + (bx + 3) + '" y="' + (rows[0].y + 3) + '" class="wd-group-label">' +
            esc(lab) + '</text>';
        }
      });
    });
    return out;
  }

  /* Bir arayüz bloğu: başlık + pin kolonları + kablo satırları */
  function drawBlock(state, b, rowGeom, lang) {
    const x0 = b.x0;
    const cellX = x0 + SYM_W;
    const x1 = cellX + CELL_W;
    const x2 = x1 + LINE_W;
    const balloonX = x2 + CELL_W + BALLOON_GAP;
    const rowY = (i) => b.y + HEADER_H + ROW_H / 2 + i * ROW_H;
    let out = '';

    /* başlık: KAYNAK → HEDEF */
    const head = endCaption(state, b.left, lang) + '  →  ' + endCaption(state, b.right, lang) +
      (b.cont ? '  (' + TEXT[lang].continued + ')' : '');
    out += '<text x="' + x0 + '" y="' + (b.y + 12) + '" class="wd-block-head">' +
      esc(fit(head, COL_W - 24, CW_HEAD)) + '</text>';

    /* pin kolonu çerçeveleri */
    const yTop = rowY(0) - CELL_H / 2;
    const yBot = rowY(b.rows.length - 1) + CELL_H / 2;
    if (hasCell(b.left)) {
      out += '<rect x="' + cellX + '" y="' + yTop + '" width="' + CELL_W + '" height="' + (yBot - yTop) + '" class="wd-col-frame" />';
    }
    if (hasCell(b.right)) {
      out += '<rect x="' + x2 + '" y="' + yTop + '" width="' + CELL_W + '" height="' + (yBot - yTop) + '" class="wd-col-frame" />';
    }

    b.rows.forEach((r, i) => {
      const y = rowY(i);
      const w = r.wire;
      const color = HSchema.wireColor(state, w) || { base: '', stripe: '' };
      const hex = color.base ? HColors.hexOf(color.base) : '#14202c';
      const stripe = HColors.stripeHexOf(color);
      const idx = (state.wires || []).indexOf(w) + 1;

      out += '<g class="wd-row" data-wire="' + esc(w.id || ('w' + idx)) + '">';
      if (rowGeom && w.id) rowGeom[w.id] = { y: y, colX: x0, balloonX: balloonX };

      /* --- sol uç --- */
      if (hasCell(r.left)) {
        const p = pinOf(state, r.left);
        out += '<rect x="' + cellX + '" y="' + (y - CELL_H / 2) + '" width="' + CELL_W + '" height="' + CELL_H +
          '" class="wd-cell' + (p && p.isShell ? ' wd-cell-shell' : '') + '" />';
        out += '<text x="' + (cellX + CELL_W / 2) + '" y="' + (y + 4) + '" text-anchor="middle" class="wd-pin">' +
          esc(pinNumOf(state, r.left) || '—') + '</text>';
      } else {
        out += '<g transform="translate(' + x1 + ',' + y + ') scale(-1,1)">' + endSymbolLocal(state, r.left) + '</g>';
      }

      /* --- yatay hat: gerçek kablo renginde --- */
      if (w.twisted) {
        /* Bükümlü: iki karşıt fazlı iplik (örgü) */
        const dA = twistStrand(x1, x2, y, 0);
        const dB = twistStrand(x1, x2, y, Math.PI);
        if (isPale(hex)) {
          out += '<path d="' + dA + '" class="wd-line-casing" />';
          out += '<path d="' + dB + '" class="wd-line-casing" />';
        }
        out += '<path d="' + dA + '" class="wd-twist" stroke="' + hex + '" />';
        out += '<path d="' + dB + '" class="wd-twist" stroke="' + hex + '" />';
        if (stripe) {
          out += '<path d="' + dA + '" class="wd-line-stripe" stroke="' + stripe + '" />';
        }
      } else {
        if (isPale(hex)) {
          out += '<line x1="' + x1 + '" y1="' + y + '" x2="' + x2 + '" y2="' + y + '" class="wd-line-casing" />';
        }
        out += '<line x1="' + x1 + '" y1="' + y + '" x2="' + x2 + '" y2="' + y + '" class="wd-line-color" stroke="' + hex + '" />';
        if (stripe) {
          out += '<line x1="' + x1 + '" y1="' + y + '" x2="' + x2 + '" y2="' + y +
            '" class="wd-line-stripe" stroke="' + stripe + '" />';
        }
      }
      if (w.shielded) {
        /* Örgü ±TW_AMP kadar salındığından ekran çizgileri dışarı alınır. */
        const sh = w.twisted ? TW_AMP + 2.2 : 3.2;
        out += '<line x1="' + x1 + '" y1="' + (y - sh) + '" x2="' + x2 + '" y2="' + (y - sh) + '" class="wd-shield" />';
        out += '<line x1="' + x1 + '" y1="' + (y + sh) + '" x2="' + x2 + '" y2="' + (y + sh) + '" class="wd-shield" />';
      }

      /* --- AWG + renk kodu (hattın üstünde, zemini beyaz) --- */
      const awg = HSchema.wireAwg(state, w) || '';
      const codeLbl = HColors.codeLabel(color) || '—';
      const spec = (awg ? 'AWG' + awg + ' · ' : '') + codeLbl;
      const mx = (x1 + x2) / 2;
      const sw = spec.length * CW_SPEC + 10;
      out += '<rect x="' + (mx - sw / 2) + '" y="' + (y - 9.5) + '" width="' + sw + '" height="12" class="wd-spec-bg" />';
      out += '<text x="' + mx + '" y="' + (y - 1) + '" text-anchor="middle" class="wd-spec">' + esc(spec) + '</text>';

      /* --- net adı + uzunluk (hattın altında) --- */
      const net = HSchema.computeWireLabel(state, w) || '';
      const mm = HSchema.effectiveWireLength(state, w);
      const sub = net + (mm === null ? '' : '  ·  ' + mm + ' mm');
      out += '<text x="' + mx + '" y="' + (y + 11) + '" text-anchor="middle" class="wd-net">' +
        esc(fit(sub, LINE_W - 8, CW_NET)) + '</text>';

      /* --- sağ uç --- */
      let rightEdge;
      if (hasCell(r.right)) {
        const p2 = pinOf(state, r.right);
        out += '<rect x="' + x2 + '" y="' + (y - CELL_H / 2) + '" width="' + CELL_W + '" height="' + CELL_H +
          '" class="wd-cell' + (p2 && p2.isShell ? ' wd-cell-shell' : '') + '" />';
        out += '<text x="' + (x2 + CELL_W / 2) + '" y="' + (y + 4) + '" text-anchor="middle" class="wd-pin">' +
          esc(pinNumOf(state, r.right) || '—') + '</text>';
        rightEdge = x2 + CELL_W;
      } else {
        out += '<g transform="translate(' + x2 + ',' + y + ')">' + endSymbolLocal(state, r.right) + '</g>';
        rightEdge = x2 + SYM_REACH;
      }

      /* --- balon --- */
      out += '<line x1="' + rightEdge + '" y1="' + y + '" x2="' + (balloonX - BALLOON_R) + '" y2="' + y + '" class="wd-leader" />';
      out += '<circle cx="' + balloonX + '" cy="' + y + '" r="' + BALLOON_R + '" class="wd-balloon" />';
      out += '<text x="' + balloonX + '" y="' + (y + 3.5) + '" text-anchor="middle" class="wd-balloon-text">' + idx + '</text>';

      out += '</g>';
    });

    return out;
  }

  const CSS = [
    '.wd-svg { width: 100%; height: 100%; display: block; }',
    '.wd-title { font-size: 13px; font-weight: 700; fill: #14202c; text-decoration: underline; }',
    '.wd-subtitle { font-size: 9px; fill: #46566a; }',
    '.wd-block-head { font-size: 10.5px; font-weight: 700; fill: #14202c; }',
    '.wd-rule { stroke: #c3cad2; stroke-width: 0.8; }',
    '.wd-col-frame { fill: none; stroke: #14202c; stroke-width: 1.4; }',
    '.wd-cell { fill: #fff; stroke: #14202c; stroke-width: 1; }',
    '.wd-cell-shell { fill: #e8f2e9; }',
    '.wd-pin { font-size: 10px; fill: #14202c; font-weight: 600; }',
    '.wd-line { stroke: #14202c; stroke-width: 1.1; fill: none; }',
    '.wd-line-casing { stroke: #98a1aa; stroke-width: 3.4; fill: none; }',
    '.wd-line-color { stroke-width: 2.2; fill: none; }',
    '.wd-line-stripe { stroke-width: 2.2; fill: none; stroke-dasharray: 4 7; }',
    '.wd-shield { stroke: #6a7480; stroke-width: 0.7; stroke-dasharray: 5 3; }',
    /* Büküm iplikleri: renk her elemanda stroke özniteliğiyle verilir. */
    '.wd-twist { stroke-width: 1.9; fill: none; stroke-linecap: round; }',
    '.wd-group-brace { stroke: #14202c; stroke-width: 1.1; fill: none; }',
    '.wd-group-label { font-size: 8px; fill: #14202c; font-weight: 700; letter-spacing: 0.3px; }',
    '.wd-spec-bg { fill: #fff; }',
    '.wd-spec { font-size: 9px; fill: #14202c; font-weight: 700; }',
    '.wd-net { font-size: 7.5px; fill: #6a7480; }',
    '.wd-term { fill: #fff; stroke: #14202c; stroke-width: 1.2; }',
    '.wd-term-hole { fill: #fff; stroke: #14202c; stroke-width: 1; }',
    '.wd-node-dot { fill: #14202c; stroke: none; }',
    '.wd-leader { stroke: #b93a3a; stroke-width: 0.8; }',
    '.wd-balloon { fill: #fff; stroke: #b93a3a; stroke-width: 1.2; }',
    '.wd-balloon-text { font-size: 9.5px; fill: #b93a3a; font-weight: 700; }',
    '.wd-note { font-size: 8.5px; fill: #46566a; }',
    '.wd-warn { fill: #fff; stroke: #14202c; stroke-width: 1.2; }',
    '.wd-warn-text { font-size: 9px; fill: #14202c; font-weight: 700; }',
    '.wd-empty { font-size: 13px; fill: #8a97a3; }'
  ].join('\n');

  window.HWireDrawing = { buildSvg, CSS };
})();
