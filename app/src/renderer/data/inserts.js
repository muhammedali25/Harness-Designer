/* Harness Designer - Insert (kavite düzeni) tablosu
 *
 * ==================== UYARI ====================
 * BU TABLO TASARIM KOLAYLIĞI İÇİNDİR. Nihai kavite düzeni, kontak boyutu,
 * kavite konumu ve parça numarası HER ZAMAN konektör üreticisinin ilgili
 * veri sayfasından (ve MIL-STD-1560 / ilgili standardın düzen sayfasından)
 * DOĞRULANMALIDIR. Buradaki değerler imalat için tek başına yeterli değildir.
 * ===============================================
 *
 * VERİ GÜVENİLİRLİĞİ
 *   Her kaydın `verified` alanı vardır:
 *     true  -> kabuk boyutu / kavite sayısı ilişkisi yaygın olarak yayımlanmış
 *              ve birbirini doğrulayan kaynaklarda aynı; güvenle kullanılabilir.
 *     false -> kavite sayısı düzen kodundan türetilmiştir veya kontak boyutu
 *              dağılımı kesin değildir; üretici verisiyle doğrulanmadan
 *              imalata girmemelidir.
 *   Emin olunmayan düzenler tabloya HİÇ eklenmemiştir; tablo bilinçli olarak
 *   eksiktir (uydurma kayıt yerine boşluk tercih edilmiştir).
 *
 * KAYIT ALANLARI
 *   contacts  kavite (kontak) sayısı
 *   sizes     { kontakBoyutu: adet }  — bilinmiyorsa null
 *   rows      sıra dağılımı (sıra tabanlı yerleşimlerde), yoksa null
 *   source    kaydın dayandığı kaynak
 *   note      ek açıklama / doğrulama uyarısı
 */
(function () {
  /* ================= Aileler ================= */

  const FAMILIES = [
    {
      id: '38999', tr: 'MIL-DTL-38999 (MIL-STD-1560 düzenleri)',
      note: 'Seri I, II, III ve IV aynı MIL-STD-1560 insert düzenlerini kullanır; ' +
        'kabuk boyutu kodu D38999 parça numarasında A=9, B=11, C=13, D=15, E=17, ' +
        'F=19, G=21, H=23, J=25 harfleriyle gösterilir.'
    },
    { id: 'microd', tr: 'Micro-D (MIL-DTL-83513)', note: '1.27 mm adım, 2 sıra, #23 kontak.' },
    { id: 'nanod', tr: 'Nano-D (MIL-DTL-32139)', note: '0.635 mm adım, 2 sıra.' },
    { id: 'dsub', tr: 'D-Sub (DE/DA/DB/DC/DD, HD ve kombine-D)', note: 'Standart yoğunluk 2-3 sıra.' }
  ];

  /* Aile adının serbest yazımlarını tek anahtara indirger. */
  const FAMILY_ALIASES = {
    'D38999': '38999', '38999-I': '38999', '38999-II': '38999', '38999-III': '38999',
    '38999-IV': '38999', 'MIL-DTL-38999': '38999', 'MIL-DTL-38999 I': '38999',
    'MIL-DTL-38999 II': '38999', 'MIL-DTL-38999 III': '38999', 'MIL-DTL-38999 IV': '38999',
    'MIL-STD-1560': '38999',
    'MICRO-D': 'microd', 'MICROD': 'microd', 'M83513': 'microd', 'MIL-DTL-83513': 'microd',
    'NANO-D': 'nanod', 'NANOD': 'nanod', 'M32139': 'nanod', 'MIL-DTL-32139': 'nanod',
    'D-SUB': 'dsub', 'DSUB': 'dsub', 'DSUB3': 'dsub', 'D-SUB HD': 'dsub'
  };

  /* ================= Düzen tabloları ================= */

  /* Kaynak kısaltmaları (kayıtların `source` alanında kullanılır) */
  const S1560 = 'MIL-STD-1560 / D38999 kabuk boyutuna göre azami #22D kavite sayısı ' +
    '(Amphenol, ITT Cannon ve Souriau D38999 kataloglarında aynı değerler yayımlanır)';
  const S1560_DERIVED = 'D38999 düzen kodu (kavite sayısı düzen numarasından okunur); ' +
    'kontak boyutu dağılımı üretici veri sayfasından doğrulanmalıdır';
  const S83513 = 'MIL-DTL-83513 standart Micro-D kavite sayıları; 2 sıra, ' +
    'üst sıra bir fazla kavite içerir';
  const S32139 = 'MIL-DTL-32139 standart Nano-D kavite sayıları (Micro-D ile aynı ' +
    'kavite sayısı ailesi, 0.635 mm adım)';
  const SDSUB = 'D-subminyatür standart kabuk/sıra düzenleri (DE/DA/DB/DC/DD kabukları)';
  const SDSUB_HD = 'D-subminyatür yüksek yoğunluk (HD) düzenleri; 3 sıra, ' +
    'standart kabuklara daha fazla kavite sığdırır';
  const SCOMBO = 'Kombine-D (combo-D) gösterimi: W harfinden önceki sayı toplam kavite, ' +
    'sonraki sayı özel (güç / koaksiyel) kavite adedidir';

  const ARRANGEMENTS = {
    /* ---------------- MIL-DTL-38999 ---------------- */
    '38999': {
      /* -35 ailesi: kabuk boyutunun azami yoğunluklu, tamamı #22D olan düzeni.
       * Bu dokuz değer (6, 13, 22, 37, 55, 66, 79, 100, 128) D38999 kataloglarında
       * kabuk boyutu başına azami kontak sayısı olarak birebir aynı yayımlanır. */
      '9-35': { contacts: 6, sizes: { '22D': 6 }, rows: null, verified: true, source: S1560, note: 'Kabuk 9, azami yoğunluk' },
      '11-35': { contacts: 13, sizes: { '22D': 13 }, rows: null, verified: true, source: S1560, note: 'Kabuk 11, azami yoğunluk' },
      '13-35': { contacts: 22, sizes: { '22D': 22 }, rows: null, verified: true, source: S1560, note: 'Kabuk 13, azami yoğunluk' },
      '15-35': { contacts: 37, sizes: { '22D': 37 }, rows: null, verified: true, source: S1560, note: 'Kabuk 15, azami yoğunluk' },
      '17-35': { contacts: 55, sizes: { '22D': 55 }, rows: null, verified: true, source: S1560, note: 'Kabuk 17, azami yoğunluk' },
      '19-35': { contacts: 66, sizes: { '22D': 66 }, rows: null, verified: true, source: S1560, note: 'Kabuk 19, azami yoğunluk' },
      '21-35': { contacts: 79, sizes: { '22D': 79 }, rows: null, verified: true, source: S1560, note: 'Kabuk 21, azami yoğunluk' },
      '23-35': { contacts: 100, sizes: { '22D': 100 }, rows: null, verified: true, source: S1560, note: 'Kabuk 23, azami yoğunluk' },
      '25-35': { contacts: 128, sizes: { '22D': 128 }, rows: null, verified: true, source: S1560, note: 'Kabuk 25, azami yoğunluk' },

      /* Aşağıdaki düzenlerde -35 ailesinin aksine düzen numarası kavite sayısını
       * verir (11-5 -> 5 kavite gibi). Kontak boyutu dağılımı sık kullanılan
       * karşılıklarıdır ancak DOĞRULANMALIDIR -> verified: false. */
      '11-2': {
        contacts: 2, sizes: { '16': 2 }, rows: null, verified: false, source: S1560_DERIVED,
        note: 'Güç düzeni; kontak boyutu (#16 / #12) üretici veri sayfasından doğrulanmalıdır'
      },
      '11-5': {
        contacts: 5, sizes: { '16': 5 }, rows: null, verified: false, source: S1560_DERIVED,
        note: 'Yaygın güç düzeni; kontak boyutu doğrulanmalıdır'
      },
      '17-26': {
        contacts: 26, sizes: { '20': 26 }, rows: null, verified: false, source: S1560_DERIVED,
        note: 'Kontak boyutu (#20) doğrulanmalıdır'
      },
      '21-41': {
        contacts: 41, sizes: { '20': 41 }, rows: null, verified: false, source: S1560_DERIVED,
        note: 'Kontak boyutu (#20) doğrulanmalıdır'
      },
      '25-61': {
        contacts: 61, sizes: { '20': 61 }, rows: null, verified: false, source: S1560_DERIVED,
        note: 'Kontak boyutu (#20) doğrulanmalıdır'
      }
      /* NOT: 9-98, 11-98, 13-4, 15-19, 19-32, 23-53 gibi diğer MIL-STD-1560
       * düzenleri, kavite sayısı veya kontak boyutu kesin doğrulanamadığı için
       * bilinçli olarak eklenmemiştir. Gerekirse üretici kataloğundan eklenmelidir. */
    },

    /* ---------------- Micro-D (MIL-DTL-83513) ---------------- */
    /* Kavite sayıları standart Micro-D ailesidir; 2 sıra, üst sıra bir fazla. */
    'microd': {
      '9': { contacts: 9, sizes: { '23': 9 }, rows: [5, 4], verified: true, source: S83513, note: '' },
      '15': { contacts: 15, sizes: { '23': 15 }, rows: [8, 7], verified: true, source: S83513, note: '' },
      '21': { contacts: 21, sizes: { '23': 21 }, rows: [11, 10], verified: true, source: S83513, note: '' },
      '25': { contacts: 25, sizes: { '23': 25 }, rows: [13, 12], verified: true, source: S83513, note: '' },
      '31': { contacts: 31, sizes: { '23': 31 }, rows: [16, 15], verified: true, source: S83513, note: '' },
      '37': { contacts: 37, sizes: { '23': 37 }, rows: [19, 18], verified: true, source: S83513, note: '' },
      '51': { contacts: 51, sizes: { '23': 51 }, rows: [26, 25], verified: true, source: S83513, note: '' },
      '100': { contacts: 100, sizes: { '23': 100 }, rows: [50, 50], verified: true, source: S83513, note: 'Eşit iki sıra' }
    },

    /* ---------------- Nano-D (MIL-DTL-32139) ---------------- */
    /* Kavite sayıları Micro-D ile aynı ailedendir; kontak boyutu MIL kontak
     * boyut sistemine göre adlandırılmadığı için sizes bilinçli olarak null. */
    'nanod': {
      '9': { contacts: 9, sizes: null, rows: [5, 4], verified: true, source: S32139, note: 'Kontak AWG 30-32 arası; boyut kodu üreticiye göre değişir' },
      '15': { contacts: 15, sizes: null, rows: [8, 7], verified: true, source: S32139, note: '' },
      '21': { contacts: 21, sizes: null, rows: [11, 10], verified: true, source: S32139, note: '' },
      '25': { contacts: 25, sizes: null, rows: [13, 12], verified: true, source: S32139, note: '' },
      '31': { contacts: 31, sizes: null, rows: [16, 15], verified: true, source: S32139, note: '' },
      '37': { contacts: 37, sizes: null, rows: [19, 18], verified: true, source: S32139, note: '' },
      '51': { contacts: 51, sizes: null, rows: [26, 25], verified: true, source: S32139, note: '' }
    },

    /* ---------------- D-Sub ---------------- */
    'dsub': {
      /* Standart yoğunluk — 2 sıra (DD-50 hariç, o 3 sıradır) */
      'DE-9': { contacts: 9, sizes: { '20': 9 }, rows: [5, 4], verified: true, source: SDSUB, note: 'DE kabuk' },
      'DA-15': { contacts: 15, sizes: { '20': 15 }, rows: [8, 7], verified: true, source: SDSUB, note: 'DA kabuk' },
      'DB-25': { contacts: 25, sizes: { '20': 25 }, rows: [13, 12], verified: true, source: SDSUB, note: 'DB kabuk' },
      'DC-37': { contacts: 37, sizes: { '20': 37 }, rows: [19, 18], verified: true, source: SDSUB, note: 'DC kabuk' },
      'DD-50': { contacts: 50, sizes: { '20': 50 }, rows: [17, 16, 17], verified: true, source: SDSUB, note: 'DD kabuk, 3 sıra' },
      /* Yüksek yoğunluk (HD) — 3 sıra, standart kabuklarda */
      'DE-15HD': { contacts: 15, sizes: { '22': 15 }, rows: [5, 5, 5], verified: true, source: SDSUB_HD, note: 'DE kabuk (VGA)' },
      'DA-26HD': { contacts: 26, sizes: { '22': 26 }, rows: [9, 9, 8], verified: true, source: SDSUB_HD, note: 'DA kabuk' },
      'DB-44HD': { contacts: 44, sizes: { '22': 44 }, rows: [15, 15, 14], verified: true, source: SDSUB_HD, note: 'DB kabuk' },
      'DC-62HD': { contacts: 62, sizes: { '22': 62 }, rows: [21, 21, 20], verified: true, source: SDSUB_HD, note: 'DC kabuk' },
      /* Kombine (combo-D): sinyal + güç / koaksiyel kaviteler bir arada */
      'DB-13W3': {
        contacts: 13, sizes: { '20': 10, 'özel': 3 }, rows: null, verified: true, source: SCOMBO,
        note: '10 sinyal + 3 koaksiyel/güç kavitesi; DB kabuk. Özel kavite kontağı (koaksiyel veya #8 güç) uygulamaya göre seçilir'
      },
      '24W7': {
        contacts: 24, sizes: { '20': 17, 'özel': 7 }, rows: null, verified: false, source: SCOMBO,
        note: '17 sinyal + 7 güç kavitesi. Kabuk boyutu ve güç kontağı boyutu üretici kataloğundan doğrulanmalıdır'
      }
    }
  };

  /* Aynı düzenin farklı yazımları (kullanıcı "15" yazarsa "DA-15" bulunur). */
  const CODE_ALIASES = {
    'dsub': {
      '9': 'DE-9', '15': 'DA-15', '25': 'DB-25', '37': 'DC-37', '50': 'DD-50',
      '15HD': 'DE-15HD', '26': 'DA-26HD', '26HD': 'DA-26HD', 'HD-26': 'DA-26HD',
      '44': 'DB-44HD', '44HD': 'DB-44HD', 'HD-44': 'DB-44HD',
      '62': 'DC-62HD', '62HD': 'DC-62HD', 'HD-62': 'DC-62HD',
      'HD-15': 'DE-15HD', 'DB-9': 'DE-9', 'DB-15': 'DA-15',
      '13W3': 'DB-13W3', 'DB13W3': 'DB-13W3', 'DB-24W7': '24W7'
    },
    'microd': { 'MD-9': '9', 'MD-15': '15', 'MD-21': '21', 'MD-25': '25', 'MD-31': '31', 'MD-37': '37', 'MD-51': '51', 'MD-100': '100' },
    'nanod': { 'ND-9': '9', 'ND-15': '15', 'ND-21': '21', 'ND-25': '25', 'ND-31': '31', 'ND-37': '37', 'ND-51': '51' },
    '38999': {}
  };

  /* Yüz yerleşimi -> insert ailesi (konektörde kütüphane kaydı yoksa kullanılır) */
  const LAYOUT_FAMILY = { dsub: 'dsub', dsub3: 'dsub', microd: 'microd' };

  /* ================= Normalleştirme ================= */

  function normFamily(family) {
    if (!family) return null;
    const raw = String(family).trim();
    if (ARRANGEMENTS[raw]) return raw;
    const up = raw.toUpperCase();
    if (FAMILY_ALIASES[up]) return FAMILY_ALIASES[up];
    const low = raw.toLowerCase();
    return ARRANGEMENTS[low] ? low : null;
  }

  /* '15 - 35', '15/35', 'D15-35' -> '15-35' */
  function normCode(family, code) {
    if (code == null) return null;
    let c = String(code).trim().toUpperCase().replace(/\s+/g, '').replace(/\//g, '-');
    if (!c) return null;
    const fam = normFamily(family);
    if (!fam) return c;
    const table = ARRANGEMENTS[fam];
    if (table[c]) return c;
    const alias = CODE_ALIASES[fam] || {};
    if (alias[c]) return alias[c];
    /* Küçük harfli anahtarlar (Micro-D / Nano-D sayısal kodları) */
    const keys = Object.keys(table);
    for (let i = 0; i < keys.length; i++) {
      if (keys[i].toUpperCase() === c) return keys[i];
    }
    return c;
  }

  /* ================= Sorgular ================= */

  /* lookup('38999', '15-35') -> { code, family, contacts, sizes, ... } | null */
  function lookup(family, code) {
    const fam = normFamily(family);
    if (!fam) return null;
    const c = normCode(fam, code);
    const rec = c ? ARRANGEMENTS[fam][c] : null;
    if (!rec) return null;
    return Object.assign({ family: fam, code: c }, rec, { sizeGroups: sizeGroups(rec) });
  }

  /* Ailedeki düzen kodları. opts.verifiedOnly -> sadece doğrulanmış kayıtlar. */
  function list(family, opts) {
    const fam = normFamily(family);
    if (!fam) return [];
    const codes = Object.keys(ARRANGEMENTS[fam]);
    if (opts && opts.verifiedOnly) return codes.filter((c) => ARRANGEMENTS[fam][c].verified);
    return codes;
  }

  /* Ailedeki tüm kayıtlar (kod dahil) */
  function entries(family, opts) {
    const fam = normFamily(family);
    if (!fam) return [];
    return list(fam, opts).map((c) => lookup(fam, c));
  }

  function families() {
    return FAMILIES.map((f) => Object.assign({}, f, { count: list(f.id).length }));
  }

  function contactsOf(family, code) {
    const r = lookup(family, code);
    return r ? r.contacts : null;
  }

  /* { '22D': 37 } -> [ { size: '22D', count: 37 } ] */
  function sizeGroups(rec) {
    if (!rec || !rec.sizes) return [];
    return Object.keys(rec.sizes).map((k) => ({ size: k, count: rec.sizes[k] }));
  }

  /* Verilen kavite sayısına uyan düzen kodları */
  function byContactCount(family, n) {
    const fam = normFamily(family);
    if (!fam) return [];
    const count = Number(n);
    return Object.keys(ARRANGEMENTS[fam]).filter((c) => ARRANGEMENTS[fam][c].contacts === count);
  }

  /* Konektörün insert ailesi: önce kütüphane kaydı, sonra yüz yerleşimi. */
  function familyOf(conn) {
    if (!conn) return null;
    if (conn.insertFamily) return normFamily(conn.insertFamily);
    if (conn.shell && conn.shell.insertFamily) return normFamily(conn.shell.insertFamily);
    if (conn.libraryId && typeof window !== 'undefined' && window.HLibrary) {
      const e = window.HLibrary.findById(conn.libraryId);
      if (e && e.insertFamily) return normFamily(e.insertFamily);
    }
    return normFamily(LAYOUT_FAMILY[conn.faceLayout] || null);
  }

  /* Konektörde yazılı düzen kodu (varsa). Kabuk boyutu ayrı alanda tutulduğu
   * için '35' gibi kısa kodlar kabuk boyutuyla birleştirilir: '15' + '35'. */
  function codeOf(conn, fam) {
    if (!conn) return null;
    const sh = conn.shell || {};
    let raw = conn.insertCode || sh.insert || sh.arrangement || sh.insertCode || '';
    raw = String(raw).trim();
    if (!raw) return null;
    if (raw.indexOf('-') < 0 && fam === '38999' && sh.size) raw = String(sh.size).trim() + '-' + raw;
    return normCode(fam, raw);
  }

  function pinCountOf(conn) {
    if (!conn || !conn.pins) return 0;
    if (typeof window !== 'undefined' && window.HSchema) return window.HSchema.signalPins(conn).length;
    return conn.pins.filter((p) => !p.isShell).length;
  }

  /* Konektöre karşılık gelen düzen kaydı.
   *   1) Konektörde düzen kodu yazılıysa doğrudan onunla,
   *   2) yoksa kabuk boyutu + kavite sayısıyla eşleştirerek bulunur.
   * Tek bir aday kalmıyorsa null döner (yanlış eşleşme yerine boş sonuç). */
  function forConnector(conn, family) {
    const fam = normFamily(family) || familyOf(conn);
    if (!fam || !conn) return null;

    const code = codeOf(conn, fam);
    if (code) {
      const direct = lookup(fam, code);
      if (direct) return direct;
    }

    const n = pinCountOf(conn);
    if (!n) return null;
    let cands = byContactCount(fam, n);
    if (!cands.length) return null;

    const size = conn.shell && conn.shell.size ? String(conn.shell.size).trim() : '';
    if (size && cands.length > 1) {
      const bySize = cands.filter((c) => c.indexOf(size + '-') === 0);
      if (bySize.length) cands = bySize;
    }
    /* Doğrulanmış kayıt varsa onu tercih et */
    if (cands.length > 1) {
      const ver = cands.filter((c) => ARRANGEMENTS[fam][c].verified);
      if (ver.length) cands = ver;
    }
    if (cands.length !== 1) return null;
    return lookup(fam, cands[0]);
  }

  /* '15-35 · 37 kavite · 22D×37' */
  function label(family, code) {
    const r = lookup(family, code);
    if (!r) return '';
    const parts = [r.code, r.contacts + ' kavite'];
    const g = r.sizeGroups.map((x) => x.size + '×' + x.count).join(' + ');
    if (g) parts.push(g);
    if (!r.verified) parts.push('doğrulanmalı');
    return parts.join('  ·  ');
  }

  window.HInserts = {
    ARRANGEMENTS, FAMILIES, FAMILY_ALIASES, CODE_ALIASES, LAYOUT_FAMILY,
    lookup, list, entries, families, contactsOf, sizeGroups, byContactCount,
    familyOf, codeOf, forConnector, label, normFamily, normCode
  };
})();
