/* Harness Designer - Pin numaralandırma motoru
 *
 * Bir konektörün kavite etiketlerini (1, 2, 3… / A, B, C… / A1, A2, B1… gibi)
 * seçilen şemaya göre üretir.
 *
 * ŞEMALAR
 *   numeric    1, 2, 3, …                       sayısal
 *   alphaMil   A, B, C, D, E, F, G, H, J, …     MIL usulü; I O Q S X Z atlanır,
 *                                               tükenince AA, AB, AC… devam eder
 *   alphaFull  A … Z, AA, AB, …                 tam alfabe
 *   rowAlpha   A1, A2, … B1, B2, …              sıra harfi + sütun numarası
 *   custom     kullanıcının verdiği liste
 *
 * SIRALAMA (order)
 *   Etiketlerin kavitelere hangi geometrik sırayla dağıtılacağını belirler.
 *   Saf dizi dönüşümü olanlar (row, reverse, zigzag) burada uygulanır;
 *   dairesel sıralamalar (ring-cw / ring-ccw) yüz diyagramının geometrisini
 *   gerektirir ve HFace tarafından tüketilir.
 *
 * GRUPLAR
 *   Karışık kontak boyutlu konektörler için (ör. 1–4 arası güç size 16,
 *   5–20 arası sinyal size 22) kavite aralıklarına ayrı şema, ön ek ve
 *   kontak boyutu atanabilir.
 */
(function () {
  /* MIL bağlantı standartlarında karışıklığa yol açtığı için kullanılmayan harfler */
  const MIL_EXCLUDED = ['I', 'O', 'Q', 'S', 'X', 'Z'];
  const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');
  const MIL_LETTERS = ALPHABET.filter((c) => MIL_EXCLUDED.indexOf(c) < 0);

  const SCHEMES = [
    { id: 'numeric', tr: 'Sayısal (1, 2, 3 …)', sample: '1, 2, 3, 4' },
    { id: 'alphaMil', tr: 'Alfabetik — MIL (A, B, C … I O Q S X Z atlanır)', sample: 'A, B, C, D, E, F, G, H, J' },
    { id: 'alphaFull', tr: 'Alfabetik — Tam (A … Z, AA, AB …)', sample: 'A, B, C, …, Z, AA' },
    { id: 'rowAlpha', tr: 'Sıra Harfi + Sütun No (A1, A2 … B1, B2 …)', sample: 'A1, A2, A3, B1' },
    { id: 'custom', tr: 'Özel Liste (elle girilir)', sample: 'TX+, TX−, RX+, RX−' }
  ];

  const ORDERS = [
    { id: 'row', tr: 'Satır Öncelikli (soldan sağa, yukarıdan aşağıya)' },
    { id: 'column', tr: 'Sütun Öncelikli (yukarıdan aşağıya, soldan sağa)' },
    { id: 'zigzag', tr: 'Zikzak / IDC (1-2 / 3-4 … karşılıklı)' },
    { id: 'ring-cw', tr: 'Dairesel — Saat Yönü (içten dışa)' },
    { id: 'ring-ccw', tr: 'Dairesel — Saat Yönünün Tersi (içten dışa)' }
  ];

  /* ---- Harf dizisi üretimi ---- */

  /* n. sırayı (0 tabanlı) verilen harf kümesiyle bijektif tabana çevirir:
     A, B, …, Y, AA, AB, … (Excel sütun mantığı) */
  function letterAt(n, letters) {
    const base = letters.length;
    let s = '';
    let i = n;
    do {
      s = letters[i % base] + s;
      i = Math.floor(i / base) - 1;
    } while (i >= 0);
    return s;
  }

  function milLetterAt(n) { return letterAt(n, MIL_LETTERS); }
  function fullLetterAt(n) { return letterAt(n, ALPHABET); }

  /* ---- Etiket üretimi ---- */

  /* count adet etiket üretir.
   * opts: { scheme, start, prefix, suffix, reverse, customLabels, rowSize } */
  function generate(count, opts) {
    opts = opts || {};
    const scheme = opts.scheme || 'numeric';
    const start = Number(opts.start) || 1;
    const prefix = opts.prefix || '';
    const suffix = opts.suffix || '';
    const rowSize = Math.max(1, Number(opts.rowSize) || 10);
    const out = [];

    for (let i = 0; i < count; i++) {
      let label;
      switch (scheme) {
        case 'alphaMil':
          label = milLetterAt(i + (start - 1));
          break;
        case 'alphaFull':
          label = fullLetterAt(i + (start - 1));
          break;
        case 'rowAlpha': {
          const idx = i + (start - 1);
          const rowIdx = Math.floor(idx / rowSize);
          const colIdx = idx % rowSize;
          label = fullLetterAt(rowIdx) + (colIdx + 1);
          break;
        }
        case 'custom': {
          const list = opts.customLabels || [];
          label = list[i] != null && String(list[i]).trim() !== '' ? String(list[i]).trim() : String(i + start);
          break;
        }
        case 'numeric':
        default:
          label = String(i + start);
      }
      out.push(prefix + label + suffix);
    }

    if (opts.reverse) out.reverse();
    if (opts.order === 'zigzag') return zigzag(out);
    return out;
  }

  /* IDC / header sırası: etiketler karşılıklı sıralara çapraz dağıtılır.
   * [1,2,3,4,5,6] -> [1,3,5,2,4,6] (üst sıra tek, alt sıra çift) */
  function zigzag(labels) {
    const odd = [], even = [];
    labels.forEach((l, i) => (i % 2 === 0 ? odd : even).push(l));
    return odd.concat(even);
  }

  /* İlk n etiketin önizlemesi */
  function preview(opts, n) {
    const list = generate(Math.min(n || 8, 40), opts);
    return list.join(', ');
  }

  /* ---- Gruplar ---- */

  /* Grup: { id, name, count, scheme, start, prefix, suffix, contactSize, netClass }
   * Kaviteler gruplara sırayla dağıtılır; artan kaviteler için konektörün
   * ana şeması kullanılır. */
  function makeGroup(opts) {
    opts = opts || {};
    return {
      id: HSchema.nextId('grp'),
      name: opts.name || 'Grup',
      count: opts.count != null ? opts.count : 1,
      scheme: opts.scheme || 'numeric',
      start: opts.start || 1,
      prefix: opts.prefix || '',
      suffix: opts.suffix || '',
      contactSize: opts.contactSize || '',
      netClass: opts.netClass || ''
    };
  }

  /* Konektörün numaralandırma ayarlarına göre tüm sinyal pinlerinin
   * etiketlerini (ve varsa grup / kontak boyutlarını) yeniden üretir.
   * Gövde (shell) pini bu işlemden etkilenmez. */
  function applyToConnector(conn) {
    const pins = HSchema.signalPins(conn);
    const N = conn.numbering || {};
    const groups = (N.groups || []).filter((g) => Number(g.count) > 0);

    let idx = 0;
    groups.forEach((g) => {
      const n = Math.min(Number(g.count) || 0, pins.length - idx);
      if (n <= 0) return;
      const labels = generate(n, {
        scheme: g.scheme, start: g.start, prefix: g.prefix, suffix: g.suffix,
        rowSize: N.rowSize, reverse: false
      });
      for (let i = 0; i < n; i++) {
        const p = pins[idx + i];
        p.num = labels[i];
        p.group = g.name;
        if (g.contactSize) p.contactSize = g.contactSize;
        if (g.netClass) p.netClass = g.netClass;
      }
      idx += n;
    });

    const rest = pins.length - idx;
    if (rest > 0) {
      const labels = generate(rest, {
        scheme: N.scheme, start: N.start, prefix: N.prefix, suffix: N.suffix,
        reverse: N.reverse, order: N.order, rowSize: N.rowSize,
        customLabels: N.customLabels
      });
      for (let i = 0; i < rest; i++) {
        pins[idx + i].num = labels[i];
        if (groups.length) pins[idx + i].group = '';
      }
    }

    /* Çakışan etiketleri işaretle (kullanıcı özel liste girdiyse olabilir) */
    return validate(conn);
  }

  /* Konektördeki etiket çakışmalarını ve boş etiketleri döndürür. */
  function validate(conn) {
    const seen = {};
    const duplicates = [];
    const empties = [];
    HSchema.signalPins(conn).forEach((p) => {
      const key = String(p.num || '').trim();
      if (!key) { empties.push(p.id); return; }
      if (seen[key]) { if (duplicates.indexOf(key) < 0) duplicates.push(key); }
      seen[key] = true;
    });
    return { duplicates, empties, ok: !duplicates.length && !empties.length };
  }

  /* Konektörün mevcut etiketlerini özel liste olarak yakalar
   * (elle düzenlemeye geçerken kullanılır). */
  function captureCustom(conn) {
    return HSchema.signalPins(conn).map((p) => p.num);
  }

  window.HNumbering = {
    SCHEMES, ORDERS, MIL_LETTERS, MIL_EXCLUDED,
    generate, preview, zigzag, letterAt, milLetterAt, fullLetterAt,
    makeGroup, applyToConnector, validate, captureCustom
  };
})();
