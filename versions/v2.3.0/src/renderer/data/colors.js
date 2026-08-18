/* Harness Designer - Kablo renk kodu veritabanı
 *
 * MIL-STD-681 / IEC 60757 kısaltmaları ve ekrandaki gerçek renk karşılıkları.
 * Bir kablonun rengi { base, stripe } çifti ile tanımlanır:
 *   { base: 'BK' }              -> düz siyah
 *   { base: 'WH', stripe: 'BU' } -> beyaz üzerine mavi şerit (WH/BU)
 */
(function () {
  const COLORS = [
    { code: 'BK', tr: 'Siyah',      en: 'Black',   hex: '#1f1f22', milDigit: '0' },
    { code: 'BN', tr: 'Kahverengi', en: 'Brown',   hex: '#7a4a2b', milDigit: '1' },
    { code: 'RD', tr: 'Kırmızı',    en: 'Red',     hex: '#d23b32', milDigit: '2' },
    { code: 'OG', tr: 'Turuncu',    en: 'Orange',  hex: '#e8791a', milDigit: '3' },
    { code: 'YE', tr: 'Sarı',       en: 'Yellow',  hex: '#efc314', milDigit: '4' },
    { code: 'GN', tr: 'Yeşil',      en: 'Green',   hex: '#2f9e51', milDigit: '5' },
    { code: 'BU', tr: 'Mavi',       en: 'Blue',    hex: '#2f6fd0', milDigit: '6' },
    { code: 'VT', tr: 'Mor',        en: 'Violet',  hex: '#7d4ea9', milDigit: '7' },
    { code: 'GY', tr: 'Gri',        en: 'Grey',    hex: '#98a1aa', milDigit: '8' },
    { code: 'WH', tr: 'Beyaz',      en: 'White',   hex: '#f4f6f8', milDigit: '9' },
    { code: 'PK', tr: 'Pembe',      en: 'Pink',    hex: '#e88ab2', milDigit: '' },
    { code: 'TQ', tr: 'Turkuaz',    en: 'Turquoise', hex: '#19b3ab', milDigit: '' },
    { code: 'SR', tr: 'Gümüş',      en: 'Silver',  hex: '#c3c9cf', milDigit: '' },
    { code: 'GD', tr: 'Altın',      en: 'Gold',    hex: '#d0a12c', milDigit: '' },
    { code: 'CL', tr: 'Şeffaf',     en: 'Clear',   hex: '#dfe6ec', milDigit: '' },
    { code: 'GNYE', tr: 'Yeşil/Sarı (Topraklama)', en: 'Green/Yellow', hex: '#2f9e51', stripeHex: '#efc314', milDigit: '' }
  ];

  const BY_CODE = {};
  COLORS.forEach((c) => { BY_CODE[c.code] = c; });

  /* Eski sürümlerdeki serbest metin renklerini koda çevirir. */
  const LEGACY_MAP = {
    'siyah': 'BK', 'black': 'BK', 'blk': 'BK',
    'kahverengi': 'BN', 'brown': 'BN', 'kahve': 'BN',
    'kirmizi': 'RD', 'kırmızı': 'RD', 'red': 'RD',
    'turuncu': 'OG', 'orange': 'OG',
    'sari': 'YE', 'sarı': 'YE', 'yellow': 'YE',
    'yesil': 'GN', 'yeşil': 'GN', 'green': 'GN',
    'mavi': 'BU', 'blue': 'BU',
    'mor': 'VT', 'violet': 'VT', 'purple': 'VT',
    'gri': 'GY', 'grey': 'GY', 'gray': 'GY',
    'beyaz': 'WH', 'white': 'WH',
    'pembe': 'PK', 'pink': 'PK',
    'turkuaz': 'TQ',
    'gumus': 'SR', 'gümüş': 'SR', 'silver': 'SR',
    'altin': 'GD', 'altın': 'GD', 'gold': 'GD',
    'seffaf': 'CL', 'şeffaf': 'CL', 'clear': 'CL'
  };

  function info(code) {
    return BY_CODE[String(code || '').toUpperCase()] || null;
  }

  function hexOf(code, fallback) {
    const c = info(code);
    return c ? c.hex : (fallback || '#6b7683');
  }

  function stripeHexOf(color) {
    if (!color) return null;
    if (color.stripe) return hexOf(color.stripe, null);
    const c = info(color.base);
    return c && c.stripeHex ? c.stripeHex : null;
  }

  /* "WH/BU" biçiminde kısa etiket */
  function codeLabel(color) {
    if (!color || !color.base) return '';
    return color.stripe ? `${color.base}/${color.stripe}` : color.base;
  }

  /* "Beyaz / Mavi şeritli" biçiminde uzun etiket */
  function trLabel(color) {
    if (!color || !color.base) return '';
    const b = info(color.base);
    const s = color.stripe ? info(color.stripe) : null;
    if (!b) return codeLabel(color);
    return s ? `${b.tr} / ${s.tr} şeritli` : b.tr;
  }

  /* Serbest metin ya da kod -> {base, stripe} */
  function parse(value) {
    if (!value) return { base: '', stripe: '' };
    if (typeof value === 'object') {
      return { base: (value.base || '').toUpperCase(), stripe: (value.stripe || '').toUpperCase() };
    }
    const raw = String(value).trim();
    if (!raw) return { base: '', stripe: '' };

    /* "WH/BU" veya "Beyaz/Mavi" */
    const parts = raw.split(/[\/\-]/).map((p) => p.trim()).filter(Boolean);
    const toCode = (p) => {
      const up = p.toUpperCase();
      if (BY_CODE[up]) return up;
      const lower = p.toLocaleLowerCase('tr');
      return LEGACY_MAP[lower] || LEGACY_MAP[lower.replace(/[ıi]/g, 'i')] || '';
    };
    const base = toCode(parts[0]) || '';
    const stripe = parts.length > 1 ? (toCode(parts[1]) || '') : '';
    return { base, stripe };
  }

  /* SVG'de renkli kablo çizimi için: gövde rengi + şerit deseni id'si */
  function svgDefsFor(color, idPrefix) {
    const st = stripeHexOf(color);
    if (!st) return { fill: hexOf(color && color.base), defs: '', patternId: null };
    const id = `${idPrefix}_stripe`;
    const base = hexOf(color && color.base);
    const defs = `<pattern id="${id}" width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(60)">
        <rect width="8" height="8" fill="${base}" />
        <rect width="3.4" height="8" fill="${st}" />
      </pattern>`;
    return { fill: `url(#${id})`, defs, patternId: id };
  }

  window.HColors = { COLORS, info, hexOf, stripeHexOf, codeLabel, trLabel, parse, svgDefsFor };
})();
