/* Harness Designer - Konektör Yüz (Face) Diyagramı
 *
 * Konektörün pinlerini şematik yerleşimle çizer. Üretici koordinat haritası değildir.
 *
 * ÇİZİM İLKESİ (MIL-STD-1560 insert düzeni sayfalarındaki gösterim)
 *   - Pin = numarası İÇİNE yazılan daire. Numaranın üstünü kapatan hiçbir
 *     işaret konmaz; cinsiyet, pin çemberinin biçimiyle belirtilir:
 *       pim (erkek)  : tek, kalın çemberli pin
 *       soket (dişi) : içte ince ikinci çember (yuva ağzı)
 *   - Dielektrik (insert) yüzeyi pin desenini sarar; kabuk cidarı ve
 *     kavrama tırtılı ayrı çizilir. Böylece gövde ile insert ayırt edilir.
 *   - Anahtarlama, kabuğa açılmış kama yuvası (keyway) çentiği olarak çizilir.
 *
 * GÖRÜNÜŞ YÖNÜ
 *   mating (kontakt tarafı) : eşleşme yüzünden bakış
 *   rear   (lehim tarafı)   : kablo tarafından bakış — yatay AYNA
 *   Pin numaraları değişmez; hangi taraftan bakıldığı çizime yazılır.
 */
(function () {
  const CR = 13;          // pin yarıçapı
  const PITCH = 32;       // pin adımı (altıgen kafes)
  const INSERT_PAD = 10;  // dielektrik kenarı ile pin arası
  const WALL = 9;         // kabuk cidar kalınlığı
  const KNURL = 7;        // kavrama tırtılı bandı
  const ROUND_LAYOUTS = new Set(['circular', 'ring', 'ring-center']);
  const MAX_PIN_COORD = 16384;
  const MIN_PIN_DISTANCE = 2 * CR + 1;

  /* D biçimli kabuk (D-Sub / Micro-D) payları.
   * Pin ile dielektrik iç kenarı arasında GÖRÜNÜR boşluk kalması,
   * kontakların cidara değmemesi için bu paylar kabuk boyutuna eklenir. */
  const D_INSET_X = 9;    // kabuk dış kenarı ile dielektrik arası (yatay)
  const D_INSET_Y = 8;    // kabuk dış kenarı ile dielektrik arası (dikey)
  const D_CLEAR = 10;     // dielektrik iç kenarı ile pin arası boşluk
  const D_CHAMFER = 11;   // D profilinde DAR kenarın daralma miktarı
  const TAG_R = 10;       // gövde (SH) rozeti yarıçapı

  const LAYOUTS = [
    { id: 'circular', tr: 'Dairesel (MIL / Circular)' },
    { id: 'round-single', tr: 'Dairesel — Tek Kontak', en: 'Circular — Single Contact' },
    { id: 'ring', tr: 'Dairesel — Tek Halka (XLR / M12 D / M8)' },
    { id: 'ring-center', tr: 'Dairesel — Halka + Merkez Kontak (M12 A)' },
    { id: 'dsub', tr: 'D-Sub — 2 Sıra' },
    { id: 'dsub3', tr: 'D-Sub HD — 3 Sıra' },
    { id: 'microd', tr: 'Micro-D — 2 Sıra' },
    /* Nano-D (MIL-DTL-32139): Micro-D ile aynı 2 sıralı D düzeni ama adımı
     * yarısı kadardır. Ayrı düzen olmasının gerekçesi pin ADIMI ve
     * yarıçapıdır — Micro-D düzeniyle çizilirse aynı kabuğa sığan pin
     * sayısı gerçekte olduğundan az görünür. Kimlik data/inserts.js'teki
     * insertFamily 'nanod' ile BİLEREK aynıdır. */
    { id: 'nanod', tr: 'Nano-D — 2 Sıra (MIL-DTL-32139)' },
    { id: 'row', tr: 'Tek Sıra (Klemens / Genel)' },
    { id: 'grid', tr: 'Dikdörtgen Izgara' },
    { id: 'grid-2', tr: 'Dikdörtgen — İki Sıra', en: 'Rectangular — Two Rows' },
    { id: 'header', tr: 'Header / IDC (1. Pim Kare)' },
    { id: 'rj', tr: 'Modüler Jak (RJ45 / RJ11)' },
    { id: 'usb', tr: 'USB Tip A / Mini-B / Micro-B' },
    { id: 'usbb', tr: 'USB Tip B (2×2)' },
    { id: 'usbc', tr: 'USB Tip C (A / B sıraları)' },
    { id: 'single', tr: 'Tek Pin (Faston / Geçmeli)' },
    { id: 'coax', tr: 'Koaksiyel (Merkez Kontak + Ekran)' },
    /* Raf & panel (ARINC 600 / EN 4165 / MIL-DTL-83733): dikdörtgen ızgara ama
     * kabuğun iki ucunda KILAVUZ PİMİ vardır. 'grid' ile çizilirse pimler
     * görünmez; oysa yüz diyagramının işi montaj sırasında hangi tarafın nereye
     * oturduğunu göstermektir. Üç aile tek düzeni paylaşır: yüz çiziminde
     * ayrıldıkları nokta pin deseni değil, parça numarasıdır. */
    { id: 'rack-panel', tr: 'Raf & Panel Modüler (ARINC 600 / EN 4165)' },
    /* Twinax / triax kombine yuva: merkezde iki kontak, kalanlar çevrede.
     * 'coax' düzeni TEK merkez kontak çizer ve ikinci kontağı sessizce
     * yutardı — pin sayısı yanlış görünürdü. */
    { id: 'twinax', tr: 'Twinax / Triax — Merkez Çift + Halka' }
  ];

  function esc(v) {
    return String(v == null ? '' : v)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }
  const n1 = (v) => Number(v).toFixed(1);

  /* ================= Pin konumları ================= */

  /* Altıgen kafes: merkeze en yakın n nokta.
   * Gerçek dairesel insert düzenlerinin yapısı budur (1, 7, 19, 37 …). */
  function hexPositions(n) {
    if (n <= 0) return [];
    if (n === 1) return [{ x: 0, y: 0 }];
    const pts = [];
    const R = Math.ceil(Math.sqrt(n)) + 2;
    for (let q = -R; q <= R; q++) {
      for (let r = -R; r <= R; r++) {
        const x = PITCH * (q + r / 2);
        const y = PITCH * r * (Math.sqrt(3) / 2);
        pts.push({ x, y, d: Math.hypot(x, y) });
      }
    }
    pts.sort((a, b) => (a.d - b.d) || (angleOf(a) - angleOf(b)));
    return pts.slice(0, n).map((p) => ({ x: p.x, y: p.y }));
  }

  /* 12 yönünden başlayarak saat yönünde açı (0 … 2π) */
  function angleOf(p) {
    let a = Math.atan2(p.x, -p.y);
    if (a < 0) a += Math.PI * 2;
    return a;
  }

  /* Halka (merkezden uzaklık) ve açıya göre numaralandırma sırası. */
  function ringOrder(points, dir) {
    const idx = points.map((p, i) => ({ i, d: Math.hypot(p.x, p.y), a: angleOf(p) }));
    idx.forEach((o) => { o.ring = Math.round(o.d / (PITCH * 0.87)); });
    idx.sort((a, b) => {
      if (a.ring !== b.ring) return a.ring - b.ring;
      const aa = dir < 0 ? (Math.PI * 2 - a.a) : a.a;
      const bb = dir < 0 ? (Math.PI * 2 - b.a) : b.a;
      return aa - bb;
    });
    return idx.map((o) => o.i);
  }

  /* Kaydırmalı sıralar (D-Sub ailesi)
   *
   * SIRA SAYILARI — 1. sıra (üstteki) daima en kalabalık sıradır.
   *   DE-9  : 5 + 4      DB-25 : 13 + 12     DC-37 : 19 + 18
   *   HD-15 : 5 + 5 + 5
   *
   * YATAY KAYDIRMA — Gerçek D-Sub'da kontaklar üçgen kafes üzerindedir.
   *   2 sırada sıraların kontak sayısı farklı olduğu için ortalama zaten
   *   yarım adımlık kaydırma üretir. 3 sıralı yüksek yoğunluklu (HD)
   *   düzende sıralar eşit sayıda olduğundan kaydırma AYRICA verilmelidir:
   *   her sıra bir öncekine göre ~1/3 adım kayar (HD-15'te 2.29 mm adımda
   *   0.76 mm). Aksi hâlde sıralar sütun sütun hizalı çıkar.
   */
  function rowPositions(n, rows, pitch, rowGap, specifiedCounts) {
    const counts = [];
    let left = n;
    for (let r = 0; r < rows; r++) {
      const c = specifiedCounts ? specifiedCounts[r] : Math.ceil(left / (rows - r));
      counts.push(c);
      left -= c;
    }
    /* 2 sırada kaydırma sıra sayılarından doğar; 3+ sırada açıkça verilir. */
    const stagger = rows > 2 ? pitch / rows : 0;
    const pts = [];
    counts.forEach((c, r) => {
      const w = (c - 1) * pitch;
      const x0 = -w / 2 + stagger * (r - (rows - 1) / 2);
      const y = (r - (rows - 1) / 2) * rowGap;
      for (let i = 0; i < c; i++) pts.push({ x: x0 + i * pitch, y });
    });
    /* Desenin gerçek yatay yayılımı (kaydırma dâhil) */
    const xs = pts.map((p) => p.x);
    const maxW = xs.length ? Math.max.apply(null, xs) - Math.min.apply(null, xs) : 0;
    return { pts, counts, maxW, stagger };
  }

  function gridPositions(n, cols, pitch) {
    const c = Math.max(1, cols || Math.ceil(n / 2));
    const rows = Math.ceil(n / c);
    const pts = [];
    for (let i = 0; i < n; i++) {
      const r = Math.floor(i / c);
      const col = i % c;
      pts.push({ x: (col - (c - 1) / 2) * pitch, y: (r - (rows - 1) / 2) * pitch });
    }
    return { pts, rows, cols: c };
  }

  /* ================= Kabuk geometrileri ================= */

  /* Dairesel MIL kabuğu: kavrama tırtılı + cidar + dielektrik yüzey + kama yuvaları */
  function circularShell(insertR, keying, mount) {
    const wallR = insertR + WALL;
    const outerR = wallR + KNURL;
    let s = '';

    /* Kavrama somunu / kabuk dış çemberi */
    s += '<circle cx="0" cy="0" r="' + n1(outerR) + '" class="fc-shell-outer" />';
    /* Tırtıl çentikleri */
    const teeth = Math.max(28, Math.round(outerR / 4));
    for (let i = 0; i < teeth; i++) {
      const a = (i / teeth) * Math.PI * 2;
      const c = Math.cos(a), sn = Math.sin(a);
      s += '<line x1="' + n1(c * wallR) + '" y1="' + n1(sn * wallR) +
        '" x2="' + n1(c * outerR) + '" y2="' + n1(sn * outerR) + '" class="fc-knurl" />';
    }
    /* Cidar iç çemberi */
    s += '<circle cx="0" cy="0" r="' + n1(wallR) + '" class="fc-shell-wall" />';
    /* Dielektrik (insert) yüzeyi */
    s += '<circle cx="0" cy="0" r="' + n1(insertR) + '" class="fc-insert" />';

    /* Kama yuvaları: ana kama üstte, yardımcı kamalar anahtarlama harfine göre.
     * Yuvalar cidara açılmış çentiklerdir; kabuk dışına taşmaz. */
    const KEY_SETS = {
      N: [0, 100, 145, 215, 260],
      A: [0, 95, 150, 210, 265],
      B: [0, 90, 155, 205, 270],
      C: [0, 105, 140, 220, 255],
      D: [0, 110, 135, 225, 250],
      E: [0, 85, 160, 200, 275]
    };
    const angles = KEY_SETS[String(keying || 'N').toUpperCase()] || KEY_SETS.N;
    angles.forEach((deg, i) => {
      const master = i === 0;
      const half = (master ? 7 : 5) * Math.PI / 180;
      const a = (deg - 90) * Math.PI / 180;
      const rOut = wallR + 1;
      const rIn = insertR + 1.5;
      const p = (ang, r) => n1(Math.cos(ang) * r) + ' ' + n1(Math.sin(ang) * r);
      s += '<path d="M ' + p(a - half, rIn) + ' L ' + p(a - half, rOut) +
        ' L ' + p(a + half, rOut) + ' L ' + p(a + half, rIn) + ' Z" class="fc-keyway' +
        (master ? ' master' : '') + '" />';
    });

    /* Panel montajı ise flanş delikleri */
    if (mount === 'receptacle') {
      [45, 135, 225, 315].forEach((deg) => {
        const a = deg * Math.PI / 180;
        const r = outerR + 11;
        s += '<circle cx="' + n1(Math.cos(a) * r) + '" cy="' + n1(Math.sin(a) * r) + '" r="4.6" class="fc-flange-hole" />';
      });
      s += '<rect x="' + n1(-outerR - 17) + '" y="' + n1(-outerR - 17) + '" width="' + n1((outerR + 17) * 2) +
        '" height="' + n1((outerR + 17) * 2) + '" rx="7" class="fc-flange" />';
    }
    return { svg: s, outerR: mount === 'receptacle' ? outerR + 17 : outerR, wallR, insertR };
  }

  /* D biçimli kabuk (D-Sub / Micro-D): kilit vidası kulakları ile
   *
   * D PROFİLİNİN YÖNÜ — Gerçek D-Sub kabuğunda GENİŞ kenar, kontak sayısı
   * FAZLA olan 1. sıranın bulunduğu taraftadır (DE-9: üstte 5, altta 4 →
   * üst kenar geniş, alt kenar dar). rowPositions() 1. sırayı üste koyduğu
   * için trapez üstten geniş, alttan dar çizilir.
   */
  function dShell(w, h, screws) {
    const hw = w / 2, hh = h / 2;
    const c = Math.min(D_CHAMFER, hh * 0.55);   // alt köşelerin içeri kaçması
    const hasEar = screws !== false;
    /* Kilit vidası bosu: yan kenarın ORTASINA oturan yarım daire. Merkez
     * kenarın üzerinde olduğu için kulak ile kabuk TEK bir siluet oluşturur —
     * kenar çizgisi kulağın içinden geçmez, kulak kopuk durmaz. */
    const earR = hasEar ? Math.min(13, hh * 0.34) : 0;
    /* Sağ kenar: (hw, -hh) → (hw - c, hh). Birim yön ve dışa normal. */
    const eLen = Math.hypot(-c, 2 * hh);
    const dx = -c / eLen, dy = (2 * hh) / eLen;      // kenar boyunca (yukarıdan aşağı)
    const nx = dy, ny = -dx;                          // dışa doğru normal (+x tarafı)
    const mx = hw - c / 2, my = 0;                    // sağ kenarın orta noktası
    /* Bos tabanının üst / alt bağlanma noktaları */
    const aRx = mx - dx * earR, aRy = my - dy * earR;
    const bRx = mx + dx * earR, bRy = my + dy * earR;
    const P = (x, y) => n1(x) + ' ' + n1(y);

    let s = '';
    /* Dış kabuk: geniş kenar ÜSTTE (1. sıra tarafı), dar kenar altta.
     * Yan kenarlardaki yarım daire yaylar kilit vidası kulaklarıdır. */
    let d = 'M ' + P(-hw, -hh) + ' L ' + P(hw, -hh);
    if (hasEar) {
      d += ' L ' + P(aRx, aRy) + ' A ' + n1(earR) + ' ' + n1(earR) + ' 0 0 1 ' + P(bRx, bRy);
    }
    d += ' L ' + P(hw - c, hh) + ' L ' + P(-hw + c, hh);
    if (hasEar) {
      d += ' L ' + P(-bRx, bRy) + ' A ' + n1(earR) + ' ' + n1(earR) + ' 0 0 1 ' + P(-aRx, aRy);
    }
    d += ' L ' + P(-hw, -hh) + ' Z';
    s += '<path d="' + d + '" class="fc-shell-outer" />';

    /* İç dielektrik, kabuktan içeri girintili — aynı D yönünde */
    const iw = hw - D_INSET_X, ih = hh - D_INSET_Y, ic = c * 0.7;
    s += '<path d="M ' + P(-iw, -ih) + ' L ' + P(iw, -ih) +
      ' L ' + P(iw - ic, ih) + ' L ' + P(-iw + ic, ih) + ' Z" class="fc-insert" />';

    /* Vida delikleri bosun ortasına, kabuk cidarının dışına doğru kaçık */
    let earTip = 0;
    if (hasEar) {
      const hx = mx + nx * earR * 0.3, hy = my + ny * earR * 0.3;
      [1, -1].forEach((sg) => {
        s += '<circle cx="' + n1(sg * hx) + '" cy="' + n1(hy) + '" r="' + n1(earR * 0.38) +
          '" class="fc-flange-hole" />';
      });
      earTip = mx + earR;                 // bosun en dış noktası
    }
    return {
      svg: s, w, h, earR,
      outerR: (hasEar ? earTip : hw) + 4
    };
  }

  /* Dikdörtgen gövde (Molex / Deutsch / header): kilit dili ile */
  function rectShell(w, h) {
    const hw = w / 2, hh = h / 2;
    let s = '<rect x="' + n1(-hw) + '" y="' + n1(-hh) + '" width="' + n1(w) + '" height="' + n1(h) +
      '" rx="6" class="fc-shell-outer" />';
    s += '<rect x="' + n1(-hw + 6) + '" y="' + n1(-hh + 6) + '" width="' + n1(w - 12) + '" height="' + n1(h - 12) +
      '" rx="3" class="fc-insert" />';
    /* Üstte kilit dili */
    s += '<path d="M ' + n1(-w * 0.16) + ' ' + n1(-hh) + ' L ' + n1(-w * 0.16) + ' ' + n1(-hh - 9) +
      ' L ' + n1(w * 0.16) + ' ' + n1(-hh - 9) + ' L ' + n1(w * 0.16) + ' ' + n1(-hh) + '" class="fc-latch" />';
    return { svg: s, outerR: hw + 6, w, h: h + 9 };
  }

  /* Yuvarlak endüstriyel / ses kabuğu (M12 · M8 · XLR)
   *
   * MIL dairesel kabuğundan (circularShell) AYRILIR: beş kama yuvası yerine
   * tek bir kilit çentiği, kavrama tırtılı yerine vida dişi profili vardır. */
  function roundShell(insertR) {
    const wallR = insertR + WALL;
    const outerR = wallR + KNURL;
    let s = '<circle cx="0" cy="0" r="' + n1(outerR) + '" class="fc-shell-outer" />';
    const teeth = Math.max(22, Math.round(outerR / 5));
    for (let i = 0; i < teeth; i++) {
      const a = (i / teeth) * Math.PI * 2;
      const c = Math.cos(a), sn = Math.sin(a);
      s += '<line x1="' + n1(c * wallR) + '" y1="' + n1(sn * wallR) +
        '" x2="' + n1(c * outerR) + '" y2="' + n1(sn * outerR) + '" class="fc-knurl" />';
    }
    s += '<circle cx="0" cy="0" r="' + n1(wallR) + '" class="fc-shell-wall" />';
    s += '<circle cx="0" cy="0" r="' + n1(insertR) + '" class="fc-insert" />';
    /* tek kilit / kodlama çentiği — saat 12 yönünde */
    const half = 8 * Math.PI / 180, a0 = -Math.PI / 2;
    const p = (ang, r) => n1(Math.cos(ang) * r) + ' ' + n1(Math.sin(ang) * r);
    s += '<path d="M ' + p(a0 - half, insertR + 1.5) + ' L ' + p(a0 - half, wallR + 1) +
      ' L ' + p(a0 + half, wallR + 1) + ' L ' + p(a0 + half, insertR + 1.5) +
      ' Z" class="fc-keyway master" />';
    return { svg: s, outerR, wallR, insertR };
  }

  /* Modüler jak (RJ45 / RJ11): kilit dili AŞAĞIDA */
  function modularShell(w, h) {
    const hw = w / 2, hh = h / 2;
    let s = '<rect x="' + n1(-hw) + '" y="' + n1(-hh) + '" width="' + n1(w) + '" height="' + n1(h) +
      '" rx="5" class="fc-shell-outer" />';
    s += '<rect x="' + n1(-hw + 6) + '" y="' + n1(-hh + 6) + '" width="' + n1(w - 12) + '" height="' + n1(h - 12) +
      '" rx="3" class="fc-insert" />';
    const lw = Math.min(w * 0.24, 40);
    s += '<path d="M ' + n1(-lw / 2) + ' ' + n1(hh) + ' L ' + n1(-lw / 2 + 4) + ' ' + n1(hh + 14) +
      ' L ' + n1(lw / 2 - 4) + ' ' + n1(hh + 14) + ' L ' + n1(lw / 2) + ' ' + n1(hh) + ' Z" class="fc-latch" />';
    return { svg: s, outerR: hw + 6, w, h: h + 14 };
  }

  /* USB Tip A / Mini-B / Micro-B: metal kabuk + yalıtkan dil */
  function usbShell(w, h) {
    const hw = w / 2, hh = h / 2;
    let s = '<rect x="' + n1(-hw) + '" y="' + n1(-hh) + '" width="' + n1(w) + '" height="' + n1(h) +
      '" rx="3" class="fc-shell-outer" />';
    s += '<rect x="' + n1(-hw + 7) + '" y="' + n1(-hh + 7) + '" width="' + n1(w - 14) + '" height="' + n1(h - 14) +
      '" rx="2" class="fc-insert" />';
    return { svg: s, outerR: hw + 5, w, h };
  }

  /* USB Tip B: üst köşeleri pahlı kare kabuk */
  function usbBShell(w, h) {
    const hw = w / 2, hh = h / 2, c = Math.min(14, w * 0.24);
    const P = (x, y) => n1(x) + ' ' + n1(y);
    let s = '<path d="M ' + P(-hw, -hh + c) + ' L ' + P(-hw + c, -hh) + ' L ' + P(hw - c, -hh) +
      ' L ' + P(hw, -hh + c) + ' L ' + P(hw, hh) + ' L ' + P(-hw, hh) + ' Z" class="fc-shell-outer" />';
    const iw = hw - 7, ih = hh - 7, ic = c * 0.7;
    s += '<path d="M ' + P(-iw, -ih + ic) + ' L ' + P(-iw + ic, -ih) + ' L ' + P(iw - ic, -ih) +
      ' L ' + P(iw, -ih + ic) + ' L ' + P(iw, ih) + ' L ' + P(-iw, ih) + ' Z" class="fc-insert" />';
    return { svg: s, outerR: hw + 5, w, h };
  }

  /* USB Tip C: hap (stadyum) biçimli oval kabuk */
  function usbCShell(w, h) {
    const hw = w / 2, hh = h / 2;
    let s = '<rect x="' + n1(-hw) + '" y="' + n1(-hh) + '" width="' + n1(w) + '" height="' + n1(h) +
      '" rx="' + n1(hh) + '" class="fc-shell-outer" />';
    s += '<rect x="' + n1(-hw + 7) + '" y="' + n1(-hh + 7) + '" width="' + n1(w - 14) + '" height="' + n1(h - 14) +
      '" rx="' + n1(hh - 7) + '" class="fc-insert" />';
    return { svg: s, outerR: hw + 5, w, h };
  }

  /* Header / IDC: koruyucu çerçeve + üst kenarda kutuplama çentiği */
  function headerShell(w, h) {
    const hw = w / 2, hh = h / 2;
    let s = '<rect x="' + n1(-hw) + '" y="' + n1(-hh) + '" width="' + n1(w) + '" height="' + n1(h) +
      '" rx="4" class="fc-shell-outer" />';
    s += '<rect x="' + n1(-hw + 7) + '" y="' + n1(-hh + 7) + '" width="' + n1(w - 14) + '" height="' + n1(h - 14) +
      '" rx="2" class="fc-insert" />';
    const nw = Math.min(w * 0.26, 48);
    s += '<rect x="' + n1(-nw / 2) + '" y="' + n1(-hh - 1) + '" width="' + n1(nw) + '" height="9" rx="2" class="fc-keyway master" />';
    return { svg: s, outerR: hw + 6, w, h };
  }

  /* Raf & panel kabuğu (ARINC 600 / EN 4165): dikdörtgen gövde + İKİ KILAVUZ PİMİ.
   *
   * Kılavuz pimleri KAVİTE DEĞİLDİR: numaralanmaz, tele bağlanmaz. Bu yüzden
   * pin çizim döngüsünün dışında, kabuğun bir parçası olarak çizilirler.
   * Dielektrik alanı pimlerin arasında kalır; pinler asla pim bosuna
   * girmesin diye yerleşim hesabında yanlara ayrıca pay bırakılır. */
  function rackPanelShell(w, h) {
    const hw = w / 2, hh = h / 2;
    let s = '<rect x="' + n1(-hw) + '" y="' + n1(-hh) + '" width="' + n1(w) + '" height="' + n1(h) +
      '" rx="4" class="fc-shell-outer" />';
    s += '<rect x="' + n1(-hw + 28) + '" y="' + n1(-hh + 7) + '" width="' + n1(w - 56) + '" height="' + n1(h - 14) +
      '" rx="3" class="fc-insert" />';
    [-1, 1].forEach((sg) => {
      s += '<circle cx="' + n1(sg * (hw - 14)) + '" cy="0" r="10" class="fc-keyway master" />';
      s += '<circle cx="' + n1(sg * (hw - 14)) + '" cy="0" r="4.4" class="fc-flange-hole" />';
    });
    return { svg: s, outerR: hw + 6, w, h };
  }

  /* Koaksiyel: dış iletken + dielektrik + merkez kontak */
  function coaxShell(insertR) {
    const wallR = insertR + WALL;
    const outerR = wallR + KNURL;
    let s = '<circle cx="0" cy="0" r="' + n1(outerR) + '" class="fc-shell-outer" />';
    const teeth = 26;
    for (let i = 0; i < teeth; i++) {
      const a = (i / teeth) * Math.PI * 2;
      s += '<line x1="' + n1(Math.cos(a) * wallR) + '" y1="' + n1(Math.sin(a) * wallR) +
        '" x2="' + n1(Math.cos(a) * outerR) + '" y2="' + n1(Math.sin(a) * outerR) + '" class="fc-knurl" />';
    }
    s += '<circle cx="0" cy="0" r="' + n1(wallR) + '" class="fc-shell-wall" />';
    s += '<circle cx="0" cy="0" r="' + n1(insertR) + '" class="fc-insert" />';
    return { svg: s, outerR, wallR, insertR };
  }

  /* ================= Yerleşim hesabı ================= */

  function roundFaceLayout(conn, items) {
    const maxDist = items.reduce((radius, point) => Math.max(radius, Math.hypot(point.x, point.y)), 0);
    const insertR = faceReferenceRadius(conn) ?? maxDist + CR + INSERT_PAD;
    const shell = (conn.faceLayout || 'circular') === 'circular'
      ? circularShell(insertR, conn.shell.keying, conn.mountType)
      : roundShell(insertR);
    return {
      items, cr: CR, shellSvg: shell.svg, outerR: shell.outerR, insertR,
      w: Math.max(shell.outerR, maxDist + CR) * 2 + 24,
      h: Math.max(shell.outerR, maxDist + CR) * 2 + 24, kind: 'circular'
    };
  }

  function canEditPinPositions(conn) {
    return ROUND_LAYOUTS.has(conn.faceLayout || 'circular') && HSchema.signalPins(conn).length > 1;
  }

  function facePinContext(conn) {
    // A face pattern belongs to the selected physical part and pin count.
    return JSON.stringify([conn.faceLayout || 'circular', conn.libraryId || '',
      conn.partNumber || '', HSchema.signalPins(conn).length]);
  }

  function faceReferenceRadius(conn) {
    const value = conn.faceReferenceRadius;
    return (conn.facePinContext == null || conn.facePinContext === facePinContext(conn)) &&
      typeof value === 'number' && Number.isFinite(value) &&
      value >= CR + INSERT_PAD && value <= MAX_PIN_COORD ? value : null;
  }

  function indexPinPositions(conn, points) {
    if (!canEditPinPositions(conn) || !Array.isArray(points)) return null;
    const pins = HSchema.signalPins(conn);
    if (points.length !== pins.length) return null;
    const byId = new Map();
    for (const point of points) {
      if (!point || !Number.isFinite(point.x) || !Number.isFinite(point.y) ||
        Math.abs(point.x) > MAX_PIN_COORD || Math.abs(point.y) > MAX_PIN_COORD ||
        byId.has(point.pinId)) return null;
      byId.set(point.pinId, point);
    }
    return pins.every((pin) => byId.has(pin.id)) ? byId : null;
  }

  function overlappingPinIds(points) {
    for (let i = 0; i < points.length; i++) {
      for (let j = 0; j < i; j++) {
        if (Math.hypot(points[i].x - points[j].x, points[i].y - points[j].y) < MIN_PIN_DISTANCE)
          return [points[j].pinId, points[i].pinId];
      }
    }
    return [];
  }

  function pinPositionsProblem(conn, points, referenceRadius = faceReferenceRadius(conn)) {
    if (!indexPinPositions(conn, points)) return 'invalid';
    if (overlappingPinIds(points).length) return 'overlap';
    if (referenceRadius != null && (!Number.isFinite(referenceRadius) || referenceRadius < CR + INSERT_PAD ||
        referenceRadius > MAX_PIN_COORD || points.some(({ x, y }) => Math.hypot(x, y) + CR + INSERT_PAD > referenceRadius + 0.000001)))
      return 'boundary';
    return null;
  }

  function pinPositionsStatus(conn) {
    const pins = HSchema.signalPins(conn);
    if (!canEditPinPositions(conn) || (conn.facePinContext == null && !pins.some(pin => pin.facePosition != null)))
      return { status: 'automatic' };
    const points = pins.map(pin => ({ ...pin.facePosition, pinId: pin.id }));
    const contextMatches = conn.facePinContext === facePinContext(conn);
    const issue = pinPositionsProblem(conn, points);
    if (contextMatches && !issue) return { status: 'saved', points };
    return { status: contextMatches ? issue : 'context', points, recoverable: !issue };
  }

  function storedPinPositions(conn) {
    const { status, points } = pinPositionsStatus(conn);
    return status === 'saved' ? points : null;
  }

  function hasPinPositions(conn) {
    return !!storedPinPositions(conn);
  }

  function editablePinPositions(conn, opts) {
    if (!canEditPinPositions(conn)) return [];
    const draft = opts && opts.automatic ? null : undefined;
    return computeLayout(conn, draft).items.map(({ pin, x, y }) => ({ pinId: pin.id, x, y }));
  }

  function ringPinPositions(conn, counts, settings = [], referenceRadius = faceReferenceRadius(conn)) {
    if (!canEditPinPositions(conn) || !Array.isArray(counts)) return null;
    const pins = HSchema.signalPins(conn);
    if (counts.length < 2 || counts.length > pins.length + 1 || (counts[0] !== 0 && counts[0] !== 1) ||
      counts.slice(1).some((count) => !Number.isInteger(count) || count < 1) ||
      counts.reduce((sum, count) => sum + count, 0) !== pins.length) return null;

    const direction = conn.numbering?.order === 'ring-ccw' ? -1 : 1;
    const points = [];
    if (counts[0]) points.push({ pinId: pins[0].id, x: 0, y: 0 });
    let radius = counts[0] ? 0 : -PITCH / 2;
    for (const [index, count] of counts.slice(1).entries()) {
      const setting = settings[index] || {};
      const slotCount = setting.slotCount ?? count;
      const skipped = new Set(setting.skipped || []);
      const startDeg = setting.startDeg ?? 0;
      if (!Number.isInteger(slotCount) || slotCount < count || slotCount > Math.max(512, count) ||
          skipped.size !== slotCount - count ||
          [...skipped].some(slot => !Number.isInteger(slot) || slot < 1 || slot > slotCount) ||
          !Number.isFinite(startDeg)) return null;
      const minRadius = slotCount > 1 ? PITCH / (2 * Math.sin(Math.PI / slotCount)) : 0;
      radius = setting.radius ?? Math.max(radius + PITCH, minRadius);
      if (!Number.isFinite(radius) || radius <= 0 || radius > MAX_PIN_COORD) return null;
      for (let slot = 1; slot <= slotCount; slot++) {
        if (skipped.has(slot)) continue;
        const angle = (startDeg % 360) * Math.PI / 180 + direction * (slot - 1) * 2 * Math.PI / slotCount;
        points.push({ pinId: pins[points.length].id, x: radius * Math.sin(angle), y: -radius * Math.cos(angle) });
      }
    }
    return pinPositionsProblem(conn, points, referenceRadius) ? null : points;
  }

  function applyPinPositions(conn, points, options = {}) {
    if (!canEditPinPositions(conn)) return false;
    const pins = HSchema.signalPins(conn);
    if (points === null) {
      if (conn.facePinContext == null && conn.faceReferenceRadius == null &&
          !pins.some((pin) => pin.facePosition != null)) return false;
      delete conn.facePinContext;
      delete conn.faceReferenceRadius;
      pins.forEach((pin) => { delete pin.facePosition; });
      return true;
    }
    const referenceRadius = options.referenceRadius === undefined ? faceReferenceRadius(conn) : options.referenceRadius;
    if (pinPositionsProblem(conn, points, referenceRadius)) return false;
    const byId = indexPinPositions(conn, points);
    const unchanged = editablePinPositions(conn).every(({ pinId, x, y }) => {
      const point = byId.get(pinId);
      return Math.abs(point.x - x) < 1e-6 && Math.abs(point.y - y) < 1e-6;
    });
    if (unchanged && referenceRadius === faceReferenceRadius(conn) &&
        ['saved', 'automatic'].includes(pinPositionsStatus(conn).status)) return false;
    pins.forEach((pin) => {
      const { x, y } = byId.get(pin.id);
      pin.facePosition = { x, y };
    });
    conn.facePinContext = facePinContext(conn);
    if (referenceRadius == null) delete conn.faceReferenceRadius;
    else conn.faceReferenceRadius = referenceRadius;
    return true;
  }

  function computeLayout(conn, draftPositions) {
    const pins = HSchema.signalPins(conn);
    const n = pins.length;
    const layout = conn.faceLayout || 'circular';
    const order = (conn.numbering && conn.numbering.order) || 'row';
    const positions = indexPinPositions(conn,
      draftPositions === undefined ? storedPinPositions(conn) : draftPositions);
    if (positions) {
      return roundFaceLayout(conn, pins.map((pin) => {
        const { x, y } = positions.get(pin.id);
        return { pin, x, y };
      }));
    }
    if (layout === 'round-single' && n <= 1) {
      return roundFaceLayout(conn, pins.map((pin) => ({ pin, x: 0, y: 0 })));
    }

    /* Koaksiyel gövde: açıkça istendiğinde ya da YUVARLAK bir ailede tek
     * kontak kaldığında. Dikdörtgen aileler (usb, rj, header, ızgara…) tek
     * kontakta da kendi kabuğunu korur. */
    if ((layout === 'coax' && n <= 1) || (n === 1 && ROUND_LAYOUTS.has(layout))) {
      const cr = CR * 1.15;
      const insertR = cr + INSERT_PAD + 4;
      const shell = coaxShell(insertR);
      return {
        items: [{ pin: pins[0], x: 0, y: 0 }], cr,
        shellSvg: shell.svg, outerR: shell.outerR,
        insertR: shell.insertR, wallR: shell.wallR,
        w: shell.outerR * 2 + 24, h: shell.outerR * 2 + 24, kind: 'coax'
      };
    }

    /* Tek halka düzeni (XLR · M12 · M8)
     *
     * Pinler tek bir çember üzerinde eşit aralıkla dizilir; 1 numara saat
     * 12 yönündedir, sıra numbering.order ile saat yönü / ters yöndedir.
     * M12 A-kodlu 5 kontaklı düzende 5. kontak MERKEZDEDİR; 'ring-center'
     * bunu YALNIZCA n === 5 için uygular (3, 4 ve 8 kontakta hepsi halkada). */
    if (layout === 'ring' || layout === 'ring-center') {
      const center = layout === 'ring-center' && n === 5;
      const ringN = center ? n - 1 : n;
      /* Halka yarıçapı: komşu pinler çakışmayacak kadar büyük olmalı.
       * Merkezde kontak varsa yarıçap ayrıca merkez pini de temizler. */
      let R = Math.max(PITCH * 0.65, (CR * 2.9 * ringN) / (Math.PI * 2));
      if (center) R = Math.max(R, CR * 2.35);
      const dir = order === 'ring-ccw' ? -1 : 1;
      const items = [];
      for (let i = 0; i < ringN; i++) {
        const a = -Math.PI / 2 + dir * (i / ringN) * Math.PI * 2;
        items.push({ pin: pins[i], x: Math.cos(a) * R, y: Math.sin(a) * R });
      }
      if (center) items.push({ pin: pins[n - 1], x: 0, y: 0 });
      const insertR = R + CR + INSERT_PAD;
      const shell = roundShell(insertR);
      return {
        items, cr: CR, shellSvg: shell.svg, outerR: shell.outerR, insertR,
        w: shell.outerR * 2 + 24, h: shell.outerR * 2 + 24, kind: 'circular'
      };
    }

    /* Modüler jak: tek sıra, 1 → n soldan sağa, kilit dili aşağıda */
    if (layout === 'rj') {
      const res = gridPositions(n, n, PITCH);
      const w = (n - 1) * PITCH + CR * 2 + 26;
      const hh = CR * 2 + 26;
      const shell = modularShell(w, hh);
      return {
        items: res.pts.map((p, i) => ({ pin: pins[i], x: p.x, y: p.y })),
        cr: CR, shellSvg: shell.svg, outerR: shell.outerR, shellW: w, shellH: hh,
        w: w + 24, h: shell.h + 26, kind: 'grid'
      };
    }

    /* USB Tip A / Mini-B / Micro-B: tek sıra, metal kabuk içinde */
    if (layout === 'usb') {
      const res = gridPositions(n, n, PITCH);
      const w = (n - 1) * PITCH + CR * 2 + 28;
      const hh = CR * 2 + 26;
      const shell = usbShell(w, hh);
      return {
        items: res.pts.map((p, i) => ({ pin: pins[i], x: p.x, y: p.y })),
        cr: CR, shellSvg: shell.svg, outerR: shell.outerR, shellW: w, shellH: hh,
        w: w + 24, h: hh + 26, kind: 'grid'
      };
    }

    /* USB Tip B: 4 kontak 2×2.
     * 1 ve 2 ALT sırada (soldan sağa), 3 ve 4 ÜST sırada (sağdan sola);
     * yani numaralar kabuk içinde saat yönünün tersine ilerler. */
    if (layout === 'usbb') {
      const pitch = PITCH, half = pitch / 2;
      const slots = [
        { x: -half, y: half }, { x: half, y: half },
        { x: half, y: -half }, { x: -half, y: -half }
      ];
      const res = n === 4 ? { pts: slots, cols: 2, rows: 2 } : gridPositions(n, 2, pitch);
      const w = pitch + CR * 2 + 30;
      const hh = pitch + CR * 2 + 26;
      const shell = usbBShell(w, hh);
      return {
        items: res.pts.map((p, i) => ({ pin: pins[i], x: p.x, y: p.y })),
        cr: CR, shellSvg: shell.svg, outerR: shell.outerR, shellW: w, shellH: hh,
        w: w + 24, h: hh + 26, kind: 'grid'
      };
    }

    /* USB Tip C: A sırası soldan sağa (A1…A12), B sırası SAĞDAN SOLA
     * (B1 sağda). Konektör 180° döndürülünce A ve B sıraları eşleşir. */
    if (layout === 'usbc') {
      const cr = 9.5, pitch = 23, rowGap = 30;
      const topN = Math.ceil(n / 2), botN = n - topN;
      const items = [];
      for (let i = 0; i < n; i++) {
        const top = i < topN;
        const idx = top ? i : (n - 1 - i);
        const cols = top ? topN : botN;
        items.push({
          pin: pins[i],
          x: (idx - (cols - 1) / 2) * pitch,
          y: top ? -rowGap / 2 : rowGap / 2
        });
      }
      const w = (Math.max(topN, botN) - 1) * pitch + cr * 2 + 30;
      const hh = rowGap + cr * 2 + 24;
      const shell = usbCShell(w, hh);
      return {
        items, cr, shellSvg: shell.svg, outerR: shell.outerR, shellW: w, shellH: hh,
        w: w + 24, h: hh + 26, kind: 'grid'
      };
    }

    /* Raf & panel: ızgara + kılavuz pimli dikdörtgen kabuk.
     * Yanlardaki 56 birimlik pay kılavuz pimlerinindir; pinler bu payın
     * içine taşarsa pim bosunun üstüne biner ve numara okunmaz olur. */
    if (layout === 'rack-panel') {
      const rows = n > 4 ? 2 : 1;
      const res = gridPositions(n, Math.ceil(n / rows), PITCH);
      const w = (res.cols - 1) * PITCH + CR * 2 + 26 + 56;
      const h = (res.rows - 1) * PITCH + CR * 2 + 26;
      const shell = rackPanelShell(w, h);
      return {
        items: res.pts.map((p, i) => ({ pin: pins[i], x: p.x, y: p.y })),
        cr: CR, shellSvg: shell.svg, outerR: shell.outerR, shellW: w, shellH: h,
        w: w + 24, h: h + 26, kind: 'grid'
      };
    }

    /* Twinax / triax kombine yuva
     *
     * Merkezde İKİ kontak yan yana durur (dengeli çift); fazladan pin varsa
     * çevrelerinde tek halkaya dizilir. Halka yarıçapı hem komşu pinler hem
     * de MERKEZ ÇİFT için temizlik bırakacak kadar büyütülür — aksi hâlde
     * kalabalık düzenlerde daireler üst üste biner ve numaralar okunmaz.
     * Tek pinli durumda kontak merkeze oturur (o zaman düzen koaksiyele
     * dönüşmüş demektir, ama kabuk YUVARLAK kalır: parça hâlâ twinax gövdesi). */
    if (layout === 'twinax') {
      const dx = CR * 1.25;
      const centerN = Math.min(2, n);
      const items = [];
      if (centerN === 1) items.push({ pin: pins[0], x: 0, y: 0 });
      else {
        items.push({ pin: pins[0], x: -dx, y: 0 });
        items.push({ pin: pins[1], x: dx, y: 0 });
      }
      const ringN = n - centerN;
      let R = 0;
      if (ringN > 0) {
        R = Math.max(dx + CR * 2.3, (CR * 2.9 * ringN) / (Math.PI * 2));
        const dir = order === 'ring-ccw' ? -1 : 1;
        for (let i = 0; i < ringN; i++) {
          const a = -Math.PI / 2 + dir * (i / ringN) * Math.PI * 2;
          items.push({ pin: pins[centerN + i], x: Math.cos(a) * R, y: Math.sin(a) * R });
        }
      }
      const insertR = (ringN > 0 ? R : dx) + CR + INSERT_PAD;
      const shell = roundShell(insertR);
      return {
        items, cr: CR, shellSvg: shell.svg, outerR: shell.outerR, insertR,
        w: shell.outerR * 2 + 24, h: shell.outerR * 2 + 24, kind: 'circular'
      };
    }

    /* Header / IDC: satır-sütun ızgarası, 1 numaralı pim KARE pad */
    if (layout === 'header') {
      const rows = n > 3 ? 2 : 1;
      const res = gridPositions(n, Math.ceil(n / rows), PITCH);
      let items = res.pts.map((p, i) => ({ pin: pins[i], x: p.x, y: p.y }));
      if (order === 'zigzag') items = applyZigzagGrid(items, res.cols);
      const w = (res.cols - 1) * PITCH + CR * 2 + 26;
      const h = (res.rows - 1) * PITCH + CR * 2 + 26;
      const shell = headerShell(w, h);
      return {
        items, cr: CR, shellSvg: shell.svg, outerR: shell.outerR, shellW: w, shellH: h,
        w: w + 24, h: h + 26, kind: 'grid', pin1Square: true
      };
    }

    /* Tek pin (faston / geçmeli terminal gövdesi) */
    if (layout === 'single' && n <= 1) {
      const cr = CR * 1.1;
      const w = cr * 2 + 34, h = cr * 2 + 26;
      const shell = rectShell(w, h);
      return {
        items: [{ pin: pins[0], x: 0, y: 0 }], cr,
        shellSvg: shell.svg, outerR: shell.outerR, shellW: w, shellH: h,
        w: w + 24, h: shell.h + 26, kind: 'grid'
      };
    }

    /* D biçimli aileler.
     *
     * NANO-D NEDEN AYRI: MIL-DTL-32139 adımı (0,635 mm) Micro-D'nin (1,27 mm)
     * yarısıdır. Çizimde bunu gösteren şey mutlak ölçü değil, pin yarıçapı
     * ile adım arasındaki ORANDIR: daha küçük pin + daha sık adım, aynı
     * kabuk genişliğine daha çok pin sığdığını görünür kılar. Micro-D
     * düzeniyle çizilseydi 51 pinli bir Nano-D, 51 pinli bir Micro-D
     * kadar geniş görünürdü — yerleşim kararı buna göre yanlış verilirdi.
     * Vida kulakları: Micro-D ve Nano-D'de kilitleme jackscrew donanımıyla
     * yapılır, kabuğun kendi kulağı yoktur (dShell'e screws=false gider). */
    if (layout === 'dsub' || layout === 'dsub3' || layout === 'microd' || layout === 'nanod') {
      const arrangement = window.HInserts && HInserts.forConnector(conn);
      let counts = arrangement && arrangement.rows;
      if (!counts && layout === 'microd') counts = ({51:[18,17,16],100:[26,25,24,25]})[n];
      if (!counts && layout === 'dsub' && n === 50) counts = [17,16,17];
      if (!counts && layout === 'dsub3' && n === 78) counts = [20,19,20,19];
      if (counts && counts.reduce((a,b)=>a+b,0) !== n) counts = null;
      const rows = counts ? counts.length : (layout === 'dsub3' ? 3 : 2);
      const pitch = layout === 'nanod' ? 19 : (layout === 'microd' ? 25 : 32);
      const rowGap = layout === 'nanod' ? 18 : (layout === 'microd' ? 24 : 30);
      const cr = layout === 'nanod' ? 7.5
        : (layout === 'microd' ? 9.5 : (layout === 'dsub3' ? 11.5 : CR));
      const res = rowPositions(n, rows, pitch, rowGap, counts);
      /* Kabuk, pinlerin GERÇEK yayılımından türetilir (kaydırma dâhil).
       * Payların toplamı, en dış kontağın kenarı ile dielektrik iç kenarı
       * arasında D_CLEAR kadar görünür boşluk bırakır; D profilinin dar
       * kenarı için ayrıca pah (D_CHAMFER) payı eklenir. Böylece DB-25 gibi
       * kalabalık düzenlerde de kontaklar cidara değmez. */
      const maxAbsX = Math.max.apply(null, res.pts.map((p) => Math.abs(p.x)));
      const maxAbsY = (rows - 1) * rowGap / 2;
      const w = (maxAbsX + cr + D_CLEAR + D_CHAMFER * 0.7 + D_INSET_X) * 2;
      const h = (maxAbsY + cr + D_CLEAR + D_INSET_Y) * 2;
      const shell = dShell(w, h, layout !== 'microd' && layout !== 'nanod');
      return {
        items: res.pts.map((p, i) => ({ pin: pins[i], x: p.x, y: p.y })), cr,
        shellSvg: shell.svg, outerR: shell.outerR,
        shellW: w, shellH: h,
        w: shell.outerR * 2 + 24, h: h + 34, kind: 'dsub'
      };
    }

    if (layout === 'row' || layout === 'single') {
      /* Tek sıra: tüm pinler yan yana (klemens, güç dağıtımı, genel) */
      const res = gridPositions(n, n, PITCH);
      const w = (n - 1) * PITCH + CR * 2 + 24;
      const hh = CR * 2 + 24;
      const shell = rectShell(w, hh);
      return {
        items: res.pts.map((p, i) => ({ pin: pins[i], x: p.x, y: p.y })),
        cr: CR, shellSvg: shell.svg, outerR: shell.outerR,
        w: w + 24, h: shell.h + 26, kind: 'grid'
      };
    }

    if (layout === 'grid' || layout === 'grid-2') {
      const rows = (layout === 'grid-2' && n > 1) || n > 6 ? 2 : 1;
      const cols = Math.max(1, Math.ceil(n / rows));
      const positions = layout === 'grid-2' ? rowPositions(n, rows, PITCH, PITCH) : gridPositions(n, cols, PITCH);
      const w = (cols - 1) * PITCH + CR * 2 + 24;
      const h = (rows - 1) * PITCH + CR * 2 + 24;
      const shell = rectShell(w, h);
      let items = positions.pts.map((p, i) => ({ pin: pins[i], x: p.x, y: p.y }));
      if (order === 'zigzag') items = applyZigzagGrid(items, cols);
      return {
        items, cr: CR, shellSvg: shell.svg, outerR: shell.outerR,
        shellW: w, shellH: h,
        w: w + 24, h: shell.h + 26, kind: 'grid'
      };
    }

    /* circular */
    const pts = hexPositions(n);
    const dir = order === 'ring-ccw' ? -1 : 1;
    const seq = ringOrder(pts, dir);
    const items = seq.map((ptIdx, i) => ({ pin: pins[i], x: pts[ptIdx].x, y: pts[ptIdx].y }));
    return roundFaceLayout(conn, items);
  }

  /* IDC / pin header (zikzak) yerleşimi — pin KONUMLARINI pin sırasına eşler.
   *
   * Gerçek 2 sıralı IDC header'da tek numaralar ÜST sırada soldan sağa
   * (1, 3, 5, 7, 9), çift numaralar ALT sırada soldan sağa (2, 4, 6, 8, 10)
   * durur.
   *
   * Tek/çift ayrımını core/numbering.js zaten yapıyor: 'zigzag' sıralamada
   * pin dizisi [1,3,5,7,9, 2,4,6,8,10] biçiminde gelir. Dolayısıyla burada
   * yapılacak tek iş, dizinin ilk yarısını üst sıraya, kalanını alt sıraya
   * soldan sağa dağıtmaktır. Burada İKİNCİ bir permütasyon uygulanırsa
   * numaralar karışır (eski hata: üst sıra 1, 5, 9, 4, 8 çıkıyordu).
   *
   * Pinlerin num alanına DOKUNULMAZ; yalnızca konum eşlemesi değişir.
   */
  function applyZigzagGrid(items, cols) {
    const rows = Math.ceil(items.length / cols);
    if (rows !== 2) return items.slice();
    /* Pin konumlarını sıraya göre düzenle: önce üst sıra (küçük y),
     * her sıra kendi içinde soldan sağa. Konum dizisinin geliş sırasına
     * güvenilmez, sıralama açıkça yapılır. */
    const slots = items.map((it) => ({ x: it.x, y: it.y }))
      .sort((a, b) => (a.y - b.y) || (a.x - b.x));
    return items.map((it, i) => ({ pin: it.pin, x: slots[i].x, y: slots[i].y }));
  }

  /* ================= Pin çizimi ================= */

  function contactState(pin, connected, plugged) {
    if (!connected) return 'unknown';
    if (connected.has(pin.id)) return 'used';
    if (plugged.has(pin.id)) return 'plugged';
    if (pin.contactInstalled) return 'installed';
    return pin.required ? 'required' : 'free';
  }

  /* Pin: numarası içine yazılan daire.
   * Numaranın üstünü kapatacak hiçbir işaret çizilmez.
   * square=true ise KARE pad çizilir; header / IDC düzenlerinde 1 numaralı
   * pimi göstermenin yerleşik yoludur. */
  function drawCavity(x, y, cr, label, state, isSocket, square) {
    const cls = 'fc-contact fc-' + state + (isSocket ? ' fc-socket' : ' fc-pin');
    let s;
    if (square) {
      s = '<rect x="' + n1(x - cr) + '" y="' + n1(y - cr) + '" width="' + n1(cr * 2) +
        '" height="' + n1(cr * 2) + '" rx="2" class="' + cls + '" />';
      if (isSocket) {
        s += '<rect x="' + n1(x - cr + 3.2) + '" y="' + n1(y - cr + 3.2) + '" width="' + n1((cr - 3.2) * 2) +
          '" height="' + n1((cr - 3.2) * 2) + '" rx="1.5" class="fc-bore" />';
      }
    } else {
      s = '<circle cx="' + n1(x) + '" cy="' + n1(y) + '" r="' + n1(cr) + '" class="' + cls + '" />';
      /* Soket: yuva ağzını gösteren ince iç çember (numaranın dışında kalır) */
      if (isSocket) {
        s += '<circle cx="' + n1(x) + '" cy="' + n1(y) + '" r="' + n1(cr - 3.2) + '" class="fc-bore" />';
      }
    }
    const len = String(label).length;
    const fs = len <= 1 ? cr * 0.98 : (len === 2 ? cr * 0.78 : cr * 0.6);
    s += '<text x="' + n1(x) + '" y="' + n1(y + fs * 0.35) + '" text-anchor="middle" class="fc-label" ' +
      'style="font-size:' + fs.toFixed(1) + 'px">' + esc(label) + '</text>';
    return s;
  }

  /* ================= SVG üretimi ================= */

  const FACE_TEXT = {
    tr: {
      rear: 'LEHİM TARAFINDAN GÖRÜNÜŞ (REAR) — AYNA', mating: 'KONTAKT TARAFINDAN GÖRÜNÜŞ (MATING)',
      schematic: 'ŞEMATİK — ÜRETİCİ PİN HARİTASI DEĞİLDİR',
      shell: 'Gövde / ekran bağlantısı', size: 'gövde ', keying: 'kama ',
      contact: 'kontak ', used: 'bağlı', plugged: 'tıpalı', installed: 'kontak takılı', required: 'bağlantı bekliyor', empty: 'boş'
    },
    en: {
      rear: 'REAR VIEW — MIRRORED', mating: 'MATING FACE VIEW',
      schematic: 'SCHEMATIC ONLY — NOT A MANUFACTURER PIN MAP',
      shell: 'Shell / shield connection', size: 'shell ', keying: 'keying ',
      contact: 'contact ', used: 'connected', plugged: 'plugged', installed: 'contact installed', required: 'awaits connection', empty: 'unused'
    }
  };

  function buildSvg(conn, opts) {
    opts = opts || {};
    const lang = opts.lang === 'en' ? 'en' : 'tr';
    const t = FACE_TEXT[lang];
    const view = opts.view || conn.faceView || 'mating';
    const L = computeLayout(conn, opts.draftPositions);
    const cr = L.cr || CR;
    const mirror = view === 'rear' ? -1 : 1;
    const connected = opts.state ? new Set() : null;
    for (const wire of opts.state?.wires || []) {
      for (const end of [wire?.endA, wire?.endB]) {
        if (end?.kind === 'connector' && end.refId === conn.id) connected.add(end.pinId);
      }
    }
    const plugged = opts.state ? new Set(HSchema.sealingPlugStatus(opts.state, conn).plugged.map(pin => pin.id)) : null;

    const titleH = opts.title === false ? 8 : 32;
    const noteH = 58;
    const halfH = L.h / 2;

    let s = '';

    const title = conn.refDes + (conn.name ? ' — ' + conn.name : '');
    const titleChars = Array.from(title);
    const titleShown = titleChars.length > 44 ? titleChars.slice(0, 43).join('') + '…' : title;
    if (opts.title !== false) {
      if (titleShown !== title) s += '<title>' + esc(title) + '</title>';
      s += '<text x="0" y="' + n1(-halfH - 11) + '" text-anchor="middle" class="fc-title">' +
        esc(titleShown) + '</text>';
    }

    /* Kabuk — aynalamadan etkilenir (kama yuvası konumu yön bilgisidir) */
    s += '<g transform="scale(' + mirror + ',1)">' + L.shellSvg + '</g>';

    /* Koaksiyelde gövde / ekran (SH) kabuğun KENDİSİDİR: rozet yerine
     * cidar halkası pin gibi işaretlenir. Halka pinlerden ÖNCE çizilir,
     * yoksa dielektrik dairesi merkez kontağın üstünü kapatır. */
    let coaxShield = false;
    if (L.kind === 'coax' && conn.shell.present) {
      const shPin = HSchema.shellPin(conn);
      const shUsed = shPin && opts.state
        ? HSchema.wiresAtPin(opts.state, 'connector', conn.id, shPin.id).length > 0 : false;
      coaxShield = true;
      s += '<g class="fc-cav" data-pin="' + (shPin ? esc(shPin.id) : '') + '">';
      s += '<circle cx="0" cy="0" r="' + n1(L.wallR) + '" class="fc-shield-ring' + (shUsed ? ' used' : '') + '" />';
      s += '<circle cx="0" cy="0" r="' + n1(L.insertR) + '" class="fc-insert" />';
      s += '<text x="0" y="' + n1((L.insertR + L.wallR) / 2 + 3.4) + '" text-anchor="middle" class="fc-shell-tag-text">SH</text>';
      s += '<title>' + esc(t.shell + ' (' + (shUsed ? t.used : t.empty) + ')') + '</title>';
      s += '</g>';
    }

    /* Pinler */
    L.items.forEach((it, index) => {
      if (!it.pin) return;
      const x = it.x * mirror;
      const st = contactState(it.pin, connected, plugged);
      const isSocket = it.pin.contactType === 'socket' || conn.gender === 'socket';
      const square = !!L.pin1Square && String(it.pin.num) === '1';
      const draftIndex = opts.draftPositions === undefined ? '' : ' data-face-pin-index="' + index + '"';
      s += '<g class="fc-cav" data-pin="' + esc(it.pin.id) + '"' + draftIndex + '>';
      s += drawCavity(x, it.y, cr, it.pin.num, st, isSocket, square);
      s += '<title>' + esc('Pin ' + it.pin.num + (it.pin.signal ? ' — ' + it.pin.signal : '') +
        (it.pin.contactSize ? '  ·  ' + t.contact + it.pin.contactSize : '') +
        '  ·  ' + (t[st] || t.empty)) + '</title>';
      s += '</g>';
    });

    /* Gövde (shell) rozeti — kabuğun sağ ÜST tarafına konur.
     *
     * Rozet eskiden 45° ile SAĞ ALTA, üstelik yatay yarı genişlik (outerR)
     * yarıçapıyla konumlanıyordu; yassı D kabuklarında bu, rozeti kabuğun
     * çok altına düşürüp alttaki kırmızı görünüş notunun üstüne bindiriyordu.
     * Artık dayanak noktası kabuğun üst kenarı; rozet yazı alanının dışında,
     * başlık satırının da altında kalır. */
    let tagX = 0;
    let hasTag = false;
    if (conn.shell.present && !coaxShield) {
      const shellPin = HSchema.shellPin(conn);
      const used = shellPin && opts.state
        ? HSchema.wiresAtPin(opts.state, 'connector', conn.id, shellPin.id).length > 0 : false;
      let ax, ay, bx, by;
      if (L.kind === 'circular') {
        /* Dairesel kabuk: sağ üst çeyrekte, kavrama tırtılından dışarı */
        const a = -45 * Math.PI / 180;
        ax = Math.cos(a) * L.outerR;
        ay = Math.sin(a) * L.outerR;
        bx = Math.cos(a) * (L.outerR + TAG_R + 6);
        by = Math.sin(a) * (L.outerR + TAG_R + 6);
      } else {
        /* Yassı kabuklar (D-Sub / ızgara): üst kenarın sağ ucundan çıkar */
        const shw = (L.shellW || L.outerR * 2) / 2;
        const shh = (L.shellH || L.h) / 2;
        ax = shw * 0.72;
        ay = -shh;
        bx = shw + TAG_R + 7;
        by = -shh + TAG_R * 0.3;
      }
      tagX = bx;
      hasTag = true;
      s += '<g class="fc-cav" data-pin="' + (shellPin ? esc(shellPin.id) : '') + '">';
      s += '<line x1="' + n1(mirror * ax) + '" y1="' + n1(ay) + '" x2="' + n1(mirror * bx) + '" y2="' + n1(by) +
        '" class="fc-shell-leader" />';
      s += '<circle cx="' + n1(mirror * bx) + '" cy="' + n1(by) + '" r="' + n1(TAG_R) +
        '" class="fc-shell-tag' + (used ? ' used' : '') + '" />';
      s += '<text x="' + n1(mirror * bx) + '" y="' + n1(by + 3.4) + '" text-anchor="middle" class="fc-shell-tag-text">SH</text>';
      s += '<title>' + esc(t.shell + ' (' + (used ? t.used : t.empty) + ')') + '</title>';
      s += '</g>';
    }

    /* Görünüş yönü — çizimin anlamı buna bağlı */
    const noteText = view === 'rear' ? t.rear : t.mating;
    s += '<text x="0" y="' + n1(halfH + 18) + '" text-anchor="middle" class="fc-view-note">' + esc(noteText) + '</text>';

    const sub = [];
    sub.push(HSchema.signalPins(conn).length + ' pin');
    if (conn.shell.size) sub.push(t.size + conn.shell.size);
    if (conn.shell.present && conn.shell.keying) sub.push(t.keying + conn.shell.keying);
    sub.push(HSchema.labelIn(HSchema.GENDERS, conn.gender, lang));
    s += '<text x="0" y="' + n1(halfH + 32) + '" text-anchor="middle" class="fc-sub-note">' + esc(sub.join('  ·  ')) + '</text>';
    const schematicNote = t.schematic;
    s += '<text x="0" y="' + n1(halfH + 48) + '" text-anchor="middle" class="fc-sub-note">' + esc(schematicNote) + '</text>';

    /* Görünüş notu uzun; tuval genişliği metni kırpmayacak kadar geniş tutulur.
     * Gövde rozeti kabuğun dışına taştığı için tuval ona da yer açar. */
    const textW = Math.max(noteText.length * 6.6, sub.join('  ·  ').length * 5.4, schematicNote.length * 5.4) + 24;
    const tagW = hasTag ? (Math.abs(tagX) + TAG_R + 6) * 2 : 0;
    const titleW = opts.title === false ? 0 : Array.from(titleShown).reduce((width, ch) =>
      width + ('MWmw@%&…'.includes(ch) || ch.codePointAt(0) > 0x2ff ? 16 : 12), 24);
    const w = Math.max(L.w, textW, tagW, titleW);
    const h = L.h + titleH + noteH;
    const vbX = -w / 2, vbY = -halfH - titleH;

    return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="' + n1(vbX) + ' ' + n1(vbY) + ' ' + n1(w) + ' ' + n1(h) +
      '" class="fc-svg" preserveAspectRatio="xMidYMid meet">' + s + '</svg>';
  }

  function buildAll(state, view) {
    return state.connectors.map((c) => ({
      conn: c,
      svg: buildSvg(c, { state, view: view || c.faceView })
    }));
  }

  const CSS = [
    '.fc-svg { width: 100%; height: 100%; display: block; }',
    '.fc-title { font-size: 15px; font-weight: 700; fill: #14202c; }',
    /* Kabuk */
    '.fc-shell-outer { fill: #dfe5ea; stroke: #14202c; stroke-width: 2; }',
    '.fc-shell-wall { fill: #f2f5f7; stroke: #14202c; stroke-width: 1.4; }',
    '.fc-knurl { stroke: #8b97a3; stroke-width: 1; }',
    '.fc-insert { fill: #fbf7ee; stroke: #14202c; stroke-width: 1.4; }',
    '.fc-keyway { fill: #ffffff; stroke: #14202c; stroke-width: 1.2; }',
    '.fc-keyway.master { fill: #d8dee4; }',
    '.fc-flange { fill: none; stroke: #14202c; stroke-width: 1.6; }',
    '.fc-flange-hole { fill: #ffffff; stroke: #14202c; stroke-width: 1.2; }',
    '.fc-latch { fill: #dfe5ea; stroke: #14202c; stroke-width: 1.4; }',
    /* Pinler */
    '.fc-contact { fill: #ffffff; stroke: #14202c; stroke-width: 1.7; }',
    '.fc-contact.fc-plugged { fill: #f2c66d; stroke: #875600; stroke-width: 2; }',
    '.fc-contact.fc-used { fill: #d5ead9; stroke: #1e7a3a; stroke-width: 2; }',
    '.fc-contact.fc-installed { fill: #dce9f6; stroke: #24547a; stroke-width: 2; }',
    '.fc-contact.fc-required { fill: #fff; stroke: #a44224; stroke-dasharray: 2 2; }',
    '.fc-bore { fill: none; stroke: #6c7a88; stroke-width: 0.9; }',
    '.fc-used + .fc-bore, .fc-contact.fc-used ~ .fc-bore { stroke: #1e7a3a; }',
    '.fc-label { fill: #14202c; font-weight: 700; letter-spacing: -0.2px; }',
    /* Gövde etiketi */
    /* Koaksiyel ekran halkası (SH) */
    '.fc-shield-ring { fill: #f2f5f7; stroke: #1e7a3a; stroke-width: 1.7; }',
    '.fc-shield-ring.used { fill: #d5ead9; }',
    '.fc-shell-tag { fill: #ffffff; stroke: #1e7a3a; stroke-width: 1.7; }',
    '.fc-shell-tag.used { fill: #d5ead9; }',
    '.fc-shell-tag-text { font-size: 9px; font-weight: 700; fill: #1e7a3a; }',
    '.fc-shell-leader { stroke: #1e7a3a; stroke-width: 1.1; }',
    /* Notlar */
    '.fc-view-note { font-size: 10.5px; font-weight: 700; fill: #b93a3a; letter-spacing: 0.3px; }',
    '.fc-sub-note { font-size: 9.5px; fill: #5a6b7a; }',
    '.fc-cav { cursor: pointer; }',
    '.fc-cav:hover .fc-contact { stroke: #2f7fd8; stroke-width: 2.6; }',
    '.fc-cav.selected .fc-contact { stroke: #2f7fd8; stroke-width: 2.8; fill: #dbeafe; }'
  ].join('\n');

  window.HFace = {
    LAYOUTS, CR, PITCH, MAX_PIN_COORD, computeLayout, buildSvg, buildAll, CSS,
    hexPositions, ringOrder, rowPositions, gridPositions,
    canEditPinPositions, editablePinPositions, ringPinPositions, pinPositionsProblem,
    hasPinPositions, applyPinPositions, pinPositionsStatus, overlappingPinIds, faceReferenceRadius
  };
})();
