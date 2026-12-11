/* Harness Designer - Formboard (1:1 Üretim Şablonu)
 *
 * NE İŞE YARAR
 *   Demet, tahtaya çakılan çivilerin arasına gerilerek imal edilir. Montaj
 *   çizimi bu iş için yetmez: o çizim ÖLÇEKSİZDİR ve boyları sayfaya sığsın
 *   diye sıkıştırır (bkz. render/assembly.js → segmentDrawLengths). Formboard
 *   bunun tam tersidir: kâğıda basılan şablon GERÇEK ölçüdedir, doğrudan
 *   tahtanın üstüne yapıştırılır, çiviler kâğıttaki noktalara çakılır.
 *
 * ÖLÇEK — 1:1 NASIL GARANTİ EDİLİYOR
 *   1) SVG kullanıcı birimi = 1 mm seçildi. Kök öğe
 *        <svg width="272mm" height="145mm" viewBox="0 0 272 145">
 *      biçimindedir; en/boy oranı viewBox ile birebir aynı olduğu için
 *      preserveAspectRatio devreye girmez ve 1 kullanıcı birimi tam 1 mm basar.
 *   2) Çizimde HİÇBİR ölçek çarpanı yoktur. Yerleşim doğrudan mm cinsinden
 *      kurulur; 260 mm'lik bir parça kâğıtta 260 mm'dir.
 *   3) Baskı zinciri de küçültmemelidir: PDF sayfalayıcısının `pdf-fitbox`
 *      küçültmesi bu yaprakları atlar (bkz. pdf-template.js → `.pdf-noscale`).
 *   4) Kalan tek risk yazıcı sürücüsüdür ("sayfaya sığdır" seçeneği). Bu
 *      yüzden HER yaprağa ÖLÇEK DOĞRULAMA CETVELİ basılır: 100 mm'lik,
 *      10 mm bölmeli bir referans çizgi. Basılan yaprakta cetvel cetvelle
 *      ölçülür; 100 mm değilse şablon kullanılmaz.
 *
 * SAYFAYA BÖLME (TILING) — NASIL ÇÖZÜLDÜ
 *   Gerçek ölçekte bir demet tek yaprağa sığmaz. Çizim, birbirini ÖRTEN
 *   yapraklara bölünür:
 *     · Yaprak başına çizim penceresi 264 × 113 mm (A4 yatay yaprağın antet ve
 *       üst bant düşüldükten sonra kalan alanı).
 *     · Komşu yapraklar 12 mm ÖRTÜŞÜR. Örtüşme payı hem yapıştırma payıdır
 *       hem de kesim hatasını yutar; örtüşme bandı yaprakta taralı gösterilir.
 *     · Adım = pencere − örtüşme (252 × 101 mm). Sütun sayısı
 *       ceil((genişlik − örtüşme) / adım) ile bulunur; bu bağıntı son yaprağın
 *       çizimin sağ/alt kenarını kapsamasını GARANTİ eder, yani içerik kaybı
 *       olmaz (testte her düğüm için doğrulanır).
 *     · Her yaprakta: kesim çizgisi (kesikli dış çerçeve), dört köşede hizalama
 *       artısı, kenarlarda komşu yaprağı gösteren hizalama çentikleri ve
 *       "Yaprak 5 / 12 (satır 2, sütun 1)" bilgisi bulunur.
 *     · Yaprağa düşmeyen öğeler o yaprağın işaretlemesine HİÇ girmez (kırpma
 *       yerine eleme); böylece yaprak markup'ı gerçekten o yaprakta basılanı
 *       gösterir. Pencere sınırında kalan parçalar clipPath ile kesilir.
 *
 * YERLEŞİM — YOL BOYU UZUNLUK GERÇEKTİR
 *   Şablonun tek anlamı ölçülerin doğru olmasıdır, bu yüzden yerleşim
 *   uzunluktan TÜRETİLİR (montaj çizimindeki gibi uzunluk yerleşime
 *   uydurulmaz):
 *     · Ana hat: düğümden düğüme yatay, çizilen boy = gerçek boy.
 *     · Dallanma: dik "L" rotası — önce d kadar düşey, sonra (L − d) kadar
 *       yatay. Yol boyu toplam d + (L − d) = L, yani tahtaya çakıldığında
 *       kablonun izlediği yol tam olarak girilen boydur.
 *     · Şeride sığmayacak kadar kısa dallar 45° tek doğru olarak çizilir;
 *       doğrunun geometrik boyu yine L'dir.
 *     · Açılar yalnız 90° ve 45°'dir — gönye ve 45° şablonla tahtaya
 *       aktarılabilsin diye.
 *     · Çevrim kapatan (geri dönüş) parçalarda iki uç zaten yerleşmiştir;
 *       şerit derinliği yr, yol boyu toplam yine L olacak şekilde ÇÖZÜLÜR.
 *       Girilen boy iki nokta arasındaki asgari yolu karşılamıyorsa parça
 *       düz çizilir ve uyarı üretilir (bu gerçek bir veri tutarsızlığıdır).
 *
 * KONEKTÖRÜN ARKASI
 *   Konektör hattın sonudur; demet eşleşme yüzünden geçemez. Ara düğüm olan
 *   konektör, montaj çizimindeki modelle aynı şekilde arkasındaki dallanma
 *   noktasına bir SAPLA asılır. Sap boyu uydurulmaz: konektörün kendi
 *   `breakoutMm` alanından okunur.
 *
 * UYDURMA VERİ YOK
 *   Boyu girilmemiş parça, varsayılan bir ölçüyle çizilmez: kesikli çizilir,
 *   "BOY YOK" diye işaretlenir ve uyarı listesine girer. Konektör gövde
 *   sembolü şematiktir (gerçek gövde ölçüleri veritabanında yoktur); yaprak
 *   notu bunu açıkça yazar — GERÇEK olan, düğüm merkezleri arası mesafelerdir.
 *
 * DOM'SUZDUR: yalnız metin üretir, test edilebilir.
 */
(function () {
  /* ---- Yaprak geometrisi (mm) ---- */
  const SHEET = { w: 272, h: 145 };            /* basılabilir yaprak alanı */
  const WIN = { x: 4, y: 13, w: 264, h: 113 }; /* yaprak içindeki çizim penceresi */
  const OVERLAP_MM = 12;                       /* komşu yaprakla örtüşme payı */
  const RULER_MM = 100;                        /* ölçek doğrulama cetveli */
  const MAX_SHEETS = 60;

  /* ---- Yerleşim (mm) ---- */
  const LANE_MM = 55;        /* dal şeritleri arası düşey mesafe */
  const MIN_H_MM = 25;       /* L rotasında dirsekten sonra kalması gereken yatay boy */
  const MAX_LANE = 16;       /* denenecek şerit sayısı (her iki yön) */
  const MIN_DIAG_MM = 20;    /* 45° kaçış için gereken en küçük boy */
  const PAD_MM = 16;         /* sembol ve yazılar için çizim kenar payı */
  const COMP_GAP_MM = 90;    /* ayrı demetler arası boşluk */
  const NOMINAL_MM = 120;    /* BOYU GİRİLMEMİŞ parçanın çizim boyu (işaretlenir) */

  function esc(v) {
    return String(v == null ? '' : v)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }
  const n2 = (v) => (Math.round(Number(v) * 100) / 100).toFixed(2);
  const mmTxt = (v) => String(Math.round(Number(v) || 0));

  /* ================= Bağlantı grafiği =================
   * render/assembly.js → buildGraph ile AYNI kuralları uygular (o dosya başka
   * bir ajanın sahipliğinde olduğu için burada bağımsız bir kopyası tutulur):
   * her kablo, uçlarını DOĞRUDAN birleştiren bir kenar üretir; aynı iki uç
   * arasındaki kablolar tek parçada toplanır; parçanın boyu o kenardaki en
   * uzun kablodur. Graf çevrimli olabilir. */

  const keyOf = (end) => end.kind + ':' + end.refId;
  const kindOf = (key) => String(key).slice(0, String(key).indexOf(':'));

  function entityOf(state, key) {
    const i = String(key).indexOf(':');
    if (i < 0) return null;
    if (typeof HSchema === 'undefined' || !HSchema.findEntity) return null;
    return HSchema.findEntity(state, key.slice(0, i), key.slice(i + 1));
  }

  /* Eksik dizileri olan (bozuk / eski) proje verisi çökmeye yol açmasın.
   * Çağıranın nesnesi DEĞİŞTİRİLMEZ: sığ kopya üzerinde eksikler tamamlanır. */
  function normalize(state) {
    const src = state && typeof state === 'object' ? state : {};
    const s = {};
    Object.keys(src).forEach((k) => { s[k] = src[k]; });
    ['connectors', 'terminals', 'nodes', 'components', 'cables', 'wires', 'wireGroups', 'segments']
      .forEach((k) => { if (!Array.isArray(s[k])) s[k] = []; });
    if (!s.meta || typeof s.meta !== 'object') s.meta = {};
    return s;
  }

  function buildGraph(state, warnings, lang) {
    const adj = {}, edges = {};
    const nodeKeys = new Set();
    state.wires.forEach((w, index) => {
      const parts = w && HSchema.wireSegmentPath(state, w);
      if (!parts || !parts.length ||
          parts.some((part) => !entityOf(state, keyOf(part.fromRef)) || !entityOf(state, keyOf(part.toRef)))) {
        const label = w ? HSchema.computeWireLabel(state, w) : '#' + (index + 1);
        warnings.push(label + (lang === 'en' ? ': no valid physical route.' : ': geçerli bir fiziksel güzergâh yok.'));
        return;
      }

      const used = new Set();
      parts.forEach(({ key, fromRef, toRef, segment, duplicate }) => {
        const ka = keyOf(fromRef), kb = keyOf(toRef);
        if (used.has(key)) {
          const label = HSchema.computeWireLabel(state, w);
          warnings.push(label + (lang === 'en'
            ? ': the same harness segment occurs more than once in the route.'
            : ': güzergâhta aynı demet parçası birden çok kez geçiliyor.'));
          return;
        }
        used.add(key);
        if (!edges[key]) {
          edges[key] = {
            id: key, a: ka < kb ? ka : kb, b: ka < kb ? kb : ka,
            wires: [], lengthMm: 0, dimensionsKnown: true,
            sleeve: segment && segment.sleeveType || 'none'
          };
          (adj[ka] = adj[ka] || []).push(key);
          (adj[kb] = adj[kb] || []).push(key);
        }
        const e = edges[key];
        e.wires.push(w);
        const directLength = parts.length === 1 && !segment ? HSchema.effectiveWireLength(state, w) : null;
        const length = Number(duplicate ? NaN : segment ? segment.lengthMm : directLength);
        if (!Number.isFinite(length) || length <= 0 || (e.lengthMm && e.lengthMm !== length)) {
          e.dimensionsKnown = false;
        } else {
          e.lengthMm = length;
        }
        if (!segment && w.sleeveType && w.sleeveType !== 'none' && e.sleeve === 'none') e.sleeve = w.sleeveType;
        nodeKeys.add(ka);
        nodeKeys.add(kb);
      });
    });
    Object.values(edges).forEach((edge) => {
      if (!edge.dimensionsKnown) edge.lengthMm = 0;
    });
    return { adj, edges, nodeKeys: Array.from(nodeKeys) };
  }

  function pickRoot(state, g, pool) {
    let best = null, bestScore = -1;
    pool.forEach((k) => {
      const deg = (g.adj[k] || []).length;
      /* Uç konektör (tek dallı) tercih edilir: şablon soldan sağa okunur. */
      const score = (kindOf(k) === 'connector' ? 100 : 0) + (deg === 1 ? 50 : 0) - deg;
      if (score > bestScore) { bestScore = score; best = k; }
    });
    return best;
  }

  /* Kapsayan ağaç (yerleşim için). Ağaca girmeyen kenarlar `extra`ya düşer;
   * onlar da GERÇEK parçalardır, geri dönüş şeridinde çizilir. */
  function buildTree(g, rootKey, visited) {
    const children = {}, parentEdge = {}, order = [], extra = [];
    const queue = [rootKey];
    visited[rootKey] = true;
    children[rootKey] = [];
    while (queue.length) {
      const cur = queue.shift();
      order.push(cur);
      (g.adj[cur] || []).forEach((eid) => {
        const e = g.edges[eid];
        const other = e.a === cur ? e.b : e.a;
        if (visited[other]) {
          if (parentEdge[cur] !== eid && parentEdge[other] !== eid && extra.indexOf(eid) < 0) extra.push(eid);
          return;
        }
        visited[other] = true;
        children[other] = [];
        parentEdge[other] = eid;
        children[cur].push({ key: other, edge: e });
        queue.push(other);
      });
    }
    return { rootKey, children, parentEdge, order, extra };
  }

  function subtreeSize(tree, key, memo) {
    if (memo[key] != null) return memo[key];
    memo[key] = 1;
    let v = 1;
    (tree.children[key] || []).forEach((c) => { v += subtreeSize(tree, c.key, memo); });
    memo[key] = v;
    return v;
  }

  /* ---- Sap ağacı: konektör hattın SONUDUR ----
   * Ara düğüm olan konektörün yerine arkasına sanal bir dallanma noktası konur;
   * konektör oraya `breakoutMm` boyunda bir sapla asılır. Sap boyu, ait olduğu
   * parçanın boyundan DÜŞÜLÜR: yol boyu toplam yine gerçek boydur. */
  const VIRT = '$fb:';
  const isVirtual = (k) => String(k).indexOf(VIRT) === 0;

  function stubLenOf(state, key) {
    const e = entityOf(state, key);
    const v = e ? Number(e.breakoutMm) : 0;
    return v > 0 ? v : 30;                    /* şema varsayılanı; uydurma değil */
  }

  function isEndpointKind(key) {
    const k = kindOf(key);
    return k === 'connector' || k === 'terminal';
  }

  function drawTreeOf(state, g, tree) {
    const children = {}, attachOf = {}, order = [];
    let vi = 0;
    const memo = {};
    const add = (p, k, entry) => {
      (children[p] = children[p] || []).push(entry);
      children[k] = children[k] || [];
    };
    children[tree.rootKey] = [];
    attachOf[tree.rootKey] = tree.rootKey;

    /* Çevrim kapatan kenarlar da o konektörden çıkan gerçek dallardır. */
    const extraDeg = {};
    (tree.extra || []).forEach((eid) => {
      const e = g.edges[eid];
      if (!e) return;
      extraDeg[e.a] = (extraDeg[e.a] || 0) + 1;
      extraDeg[e.b] = (extraDeg[e.b] || 0) + 1;
    });
    const needsStub = (k) =>
      k !== tree.rootKey && isEndpointKind(k) &&
      ((tree.children[k] || []).length + (extraDeg[k] || 0)) > 0;

    (function walk(orig, drawParent) {
      const kids = (tree.children[orig] || []).slice()
        .sort((a, b) => subtreeSize(tree, b.key, memo) - subtreeSize(tree, a.key, memo));
      kids.forEach((c) => {
        const L = Number(c.edge.lengthMm) || 0;
        if (!needsStub(c.key)) {
          attachOf[c.key] = c.key;
          add(drawParent, c.key, { key: c.key, edge: c.edge, routeLen: L, stub: false });
          walk(c.key, c.key);
          return;
        }
        const vk = VIRT + (vi++);
        const stub = stubLenOf(state, c.key);
        attachOf[c.key] = vk;
        add(drawParent, vk, { key: vk, edge: c.edge, routeLen: Math.max(0, L - stub), stub: false, virtual: true });
        walk(c.key, vk);                    /* konektörün diğer dalları da buradan ayrılır */
        add(vk, c.key, { key: c.key, edge: c.edge, routeLen: stub, stub: true });
      });
    })(tree.rootKey, tree.rootKey);

    /* Çizim sırası */
    const queue = [tree.rootKey];
    while (queue.length) {
      const cur = queue.shift();
      order.push(cur);
      (children[cur] || []).forEach((c) => queue.push(c.key));
    }
    return { rootKey: tree.rootKey, children, attachOf, order, extra: tree.extra };
  }

  /* ================= Yerleşim (gerçek mm) ================= */

  function polyLen(pts) {
    let L = 0;
    for (let i = 1; i < pts.length; i++) {
      L += Math.sqrt(Math.pow(pts[i].x - pts[i - 1].x, 2) + Math.pow(pts[i].y - pts[i - 1].y, 2));
    }
    return L;
  }

  function nodeRecord(state, key) {
    if (isVirtual(key)) return { key, kind: 'breakout', refDes: '', virtual: true };
    const e = entityOf(state, key);
    return {
      key, kind: kindOf(key), virtual: false,
      refDes: (e && e.refDes) || '?',
      typeId: (e && e.type) || '',
      name: (e && e.name) || ''
    };
  }

  function placeComponent(state, g, dt, warnings, lang) {
    const pos = {};                       /* key -> {x, y} */
    const segs = [];
    const lanes = [];                     /* {y, x1, x2} — dolu yatay şeritler */

    const laneFree = (y, x1, x2) => !lanes.some((u) =>
      Math.abs(u.y - y) < LANE_MM * 0.6 && !(x2 < u.x1 - 5 || x1 > u.x2 + 5));
    const claim = (y, x1, x2) => lanes.push({ y, x1: Math.min(x1, x2), x2: Math.max(x1, x2) });

    pos[dt.rootKey] = { x: 0, y: 0 };
    claim(0, -5, 5);

    const stack = [dt.rootKey];
    while (stack.length) {
      const k = stack.shift();
      const p = pos[k];
      const kids = dt.children[k] || [];
      kids.forEach((c, i) => {
        const known = c.routeLen > 0;
        const L = known ? c.routeLen : NOMINAL_MM;
        let pts = null, mode = '';

        if (c.stub) {
          /* Sap: konektörün arkasından dik çıkar, boyu tam sap boyudur. */
          const sgn = laneFree(p.y - L, p.x - 3, p.x + 3) ? -1 : 1;
          pts = [{ x: p.x, y: p.y }, { x: p.x, y: p.y + sgn * L }];
          mode = 'stub';
          claim(p.y + sgn * L, p.x - 3, p.x + 3);
        } else if (i === 0) {
          pts = [{ x: p.x, y: p.y }, { x: p.x + L, y: p.y }];
          mode = 'duz';
          claim(p.y, p.x, p.x + L);
        } else {
          /* Dik "L" rotası: d düşey + (L − d) yatay, toplam = L */
          for (let m = 1; m <= MAX_LANE && !pts; m++) {
            const dirs = (i % 2) ? [-1, 1] : [1, -1];
            for (let di = 0; di < dirs.length && !pts; di++) {
              const d = m * LANE_MM;
              if (d + MIN_H_MM > L) continue;
              const ly = p.y + dirs[di] * d;
              const x2 = p.x + (L - d);
              if (!laneFree(ly, p.x, x2)) continue;
              pts = [{ x: p.x, y: p.y }, { x: p.x, y: ly }, { x: x2, y: ly }];
              mode = 'dirsek';
              claim(ly, p.x, x2);
            }
          }
          if (!pts && L >= MIN_DIAG_MM) {
            /* 45° kaçış: doğrunun GEOMETRİK boyu yine L'dir. */
            const dd = L / Math.SQRT2;
            const sgn = laneFree(p.y - dd, p.x, p.x + dd) ? -1 : 1;
            pts = [{ x: p.x, y: p.y }, { x: p.x + dd, y: p.y + sgn * dd }];
            mode = '45';
            claim(p.y + sgn * dd, p.x, p.x + dd);
          }
          if (!pts) {
            pts = [{ x: p.x, y: p.y }, { x: p.x + L, y: p.y }];
            mode = 'duz';
            claim(p.y, p.x, p.x + L);
          }
        }

        const end = pts[pts.length - 1];
        pos[c.key] = { x: end.x, y: end.y };
        segs.push({
          a: k, b: c.key, pts, mode, stub: !!c.stub, ret: false, mismatch: false,
          lengthMm: c.routeLen, known, routedMm: polyLen(pts),
          count: c.edge ? c.edge.wires.length : 0,
          sleeve: c.edge ? c.edge.sleeve : 'none'
        });
        if (!known) {
          const span = shortOf(state, k) + ' → ' + shortOf(state, c.key);
          warnings.push(lang === 'en' ? 'Missing or conflicting segment length: ' + span
            : 'Parça boyu girilmemiş veya tutarsız: ' + span);
        }
        stack.push(c.key);
      });
    }

    /* ---- Geri dönüş (çevrim kapatan) parçaları ----
     * İki uç zaten yerleşmiştir; şerit derinliği yr, yol boyu toplam gerçek
     * boya EŞİT olacak şekilde çözülür:
     *   (yr − yA) + |dx| + (yr − yB) = L  →  yr = (L − |dx| + yA + yB) / 2 */
    (dt.extra || []).forEach((eid) => {
      const e = g.edges[eid];
      if (!e) return;
      const ka = dt.attachOf[e.a] || e.a;
      const kb = dt.attachOf[e.b] || e.b;
      const A = pos[ka], B = pos[kb];
      if (!A || !B) return;
      const L = Number(e.lengthMm) || 0;
      const dx = Math.abs(B.x - A.x);
      const yr = (L - dx + A.y + B.y) / 2;
      let pts, mismatch = false;
      if (L > 0 && yr > Math.max(A.y, B.y) + 8) {
        pts = [{ x: A.x, y: A.y }, { x: A.x, y: yr }, { x: B.x, y: yr }, { x: B.x, y: B.y }];
        claim(yr, A.x, B.x);
      } else {
        /* ÇEVRİM TUTARSIZLIĞI: iki uç, ağaç parçalarının boylarıyla zaten
         * yerleşmiştir; bu kenarın girilen boyu o iki nokta arasındaki asgari
         * yolu karşılamıyorsa şablon geometrik olarak kurulamaz. Uydurulmuş
         * bir yol çizilmez: parça düz ve alarm biçiminde çizilip işaretlenir. */
        pts = [{ x: A.x, y: A.y }, { x: B.x, y: B.y }];
        mismatch = true;
        const span = shortOf(state, e.a) + ' — ' + shortOf(state, e.b);
        const length = mmTxt(L);
        const minimum = mmTxt(Math.abs(B.x - A.x) + Math.abs(B.y - A.y));
        warnings.push(lang === 'en'
          ? 'Loop does not fit the layout — ' + span + '. Entered length ' + length + ' mm. Minimum orthogonal path ' + minimum + ' mm.'
          : 'Çevrim boyu tutarsız — ' + span + '. Girilen boy ' + length + ' mm. En kısa dik açılı güzergâh ' + minimum + ' mm.');
      }
      segs.push({
        a: ka, b: kb, pts, mode: 'geri', stub: false, ret: true, mismatch,
        lengthMm: L, known: L > 0, routedMm: polyLen(pts),
        count: e.wires.length, sleeve: e.sleeve
      });
    });

    return { pos, segs };
  }

  function shortOf(state, key) {
    if (isVirtual(key)) return 'dallanma';
    const e = entityOf(state, key);
    return (e && e.refDes) || String(key);
  }

  /* Basılan hassasiyette aynı yer veya yol farklı bağlantılar için tekrar
     kullanılırsa cetvel doğru olsa bile yerleştirme şablonu ayırt edilemez.
     Aynı fiziksel kenarı kullanan teller grafikte zaten tek parçadır. */
  function checkCoincidentGeometry(nodes, segments, warnings, lang) {
    const coordinate = ({ x, y }) => n2(x) + ', ' + n2(y);
    const append = (map, key, item) => {
      if (!map.has(key)) map.set(key, []);
      map.get(key).push(item);
    };
    const byPosition = new Map();
    const byKey = new Map();
    for (const node of nodes) {
      append(byPosition, coordinate(node), node.refDes);
      byKey.set(node.key, node.refDes);
    }
    for (const [point, refs] of byPosition) {
      if (refs.length < 2) continue;
      warnings.push((lang === 'en' ? 'Distinct connection points share a location — '
        : 'Farklı bağlantı noktaları aynı koordinatta — ') + refs.join(', ') + ' (' + point + ' mm).');
    }

    const byPath = new Map();
    for (const segment of segments) {
      const points = segment.pts.map(coordinate).filter((point, i, all) => i === 0 || point !== all[i - 1]);
      const forward = points.join(';');
      const reverse = points.slice().reverse().join(';');
      append(byPath, forward < reverse ? forward : reverse,
        (byKey.get(segment.a) || segment.a) + ' ↔ ' + (byKey.get(segment.b) || segment.b));
    }
    for (const refs of byPath.values()) {
      if (refs.length < 2) continue;
      warnings.push((lang === 'en' ? 'Distinct harness segments share the same drawn path — '
        : 'Farklı demet parçaları aynı çizgi üzerinde — ') + refs.join(', ') + '.');
    }
  }

  /* Tüm demet ağaçlarını gerçek ölçekte yerleştirir. */
  function buildLayout(state, lang) {
    const st = normalize(state);
    const warnings = [];
    const g = buildGraph(st, warnings, lang);
    const nodes = [];
    const segments = [];

    if (!g.nodeKeys.length) {
      return {
        nodes, segments, warnings,
        bounds: { minX: 0, minY: 0, maxX: 0, maxY: 0, w: 0, h: 0 },
        empty: true, scale: 1
      };
    }

    const visited = {};
    let baseY = 0;
    let vSeq = 0;

    while (g.nodeKeys.some((k) => !visited[k])) {
      const pool = g.nodeKeys.filter((k) => !visited[k]);
      const tree = buildTree(g, pickRoot(st, g, pool), visited);
      const dt = drawTreeOf(st, g, tree);
      const res = placeComponent(st, g, dt, warnings, lang);

      /* Bileşen yerel koordinatlarda kuruldu; dikeyde bir öncekinin altına alınır. */
      let lo = Infinity, hi = -Infinity;
      Object.keys(res.pos).forEach((k) => {
        lo = Math.min(lo, res.pos[k].y);
        hi = Math.max(hi, res.pos[k].y);
      });
      res.segs.forEach((s) => s.pts.forEach((pt) => {
        lo = Math.min(lo, pt.y); hi = Math.max(hi, pt.y);
      }));
      if (!isFinite(lo)) { lo = 0; hi = 0; }
      const dy = baseY - lo;

      Object.keys(res.pos).forEach((k) => {
        const rec = nodeRecord(st, k);
        /* Sanal dallanma noktası: modelde karşılığı yoktur, bu yüzden gerçek
         * BP referanslarıyla karışmayan bir ad alır (yıldız = türetilmiş). */
        if (rec.virtual) rec.refDes = 'BO' + (++vSeq) + '*';
        rec.x = res.pos[k].x;
        rec.y = res.pos[k].y + dy;
        nodes.push(rec);
      });
      res.segs.forEach((s) => {
        s.pts = s.pts.map((pt) => ({ x: pt.x, y: pt.y + dy }));
        segments.push(s);
      });
      baseY = baseY + (hi - lo) + COMP_GAP_MM;
    }

    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    const grow = (x, y) => {
      minX = Math.min(minX, x); maxX = Math.max(maxX, x);
      minY = Math.min(minY, y); maxY = Math.max(maxY, y);
    };
    nodes.forEach((n) => grow(n.x, n.y));
    segments.forEach((s) => s.pts.forEach((pt) => grow(pt.x, pt.y)));
    if (!isFinite(minX)) { minX = 0; minY = 0; maxX = 0; maxY = 0; }

    minX -= PAD_MM; minY -= PAD_MM; maxX += PAD_MM; maxY += PAD_MM;
    checkCoincidentGeometry(nodes, segments, warnings, lang);
    return {
      nodes, segments, warnings, empty: false, scale: 1,
      bounds: { minX, minY, maxX, maxY, w: maxX - minX, h: maxY - minY }
    };
  }

  /* ================= Sayfaya bölme =================
   * Adım = pencere − örtüşme. Sütun sayısı ceil((genişlik − örtüşme) / adım):
   *   (sütun − 1) · adım + pencere ≥ genişlik
   * eşitsizliğini sağlar, yani son yaprak çizimin kenarını mutlaka kapsar. */
  function planTiles(bounds, opts) {
    const o = opts || {};
    const win = o.win || WIN;
    const ov = o.overlapMm != null ? o.overlapMm : OVERLAP_MM;
    const stepX = Math.max(10, win.w - ov);
    const stepY = Math.max(10, win.h - ov);
    const w = Math.max(0, bounds.w), h = Math.max(0, bounds.h);
    const cols = w <= win.w ? 1 : Math.max(1, Math.ceil((w - ov) / stepX));
    const rows = h <= win.h ? 1 : Math.max(1, Math.ceil((h - ov) / stepY));
    const tiles = [];
    const maxTiles = o.maxTiles == null ? Infinity : o.maxTiles;
    for (let r = 0; r < rows && tiles.length < maxTiles; r++) {
      for (let c = 0; c < cols && tiles.length < maxTiles; c++) {
        tiles.push({
          row: r + 1, col: c + 1,
          originX: bounds.minX + c * stepX,
          originY: bounds.minY + r * stepY,
          w: win.w, h: win.h
        });
      }
    }
    return { cols, rows, stepX, stepY, overlapMm: ov, tiles };
  }

  /* ================= Çizim yardımcıları ================= */

  function crossMark(x, y, r, cls) {
    return '<path d="M ' + n2(x - r) + ' ' + n2(y) + ' H ' + n2(x + r) +
      ' M ' + n2(x) + ' ' + n2(y - r) + ' V ' + n2(y + r) + '" class="' + cls + '" />';
  }

  /* Ölçek doğrulama cetveli — basılan yaprakta ELLE ölçülür. */
  function scaleRuler(x, y, lang) {
    let s = '<g class="fb-ruler">';
    s += '<line x1="' + n2(x) + '" y1="' + n2(y) + '" x2="' + n2(x + RULER_MM) + '" y2="' + n2(y) + '" class="fb-ruler-line" />';
    for (let i = 0; i <= RULER_MM; i += 10) {
      const h = (i % 50 === 0) ? 3.2 : 1.8;
      s += '<line x1="' + n2(x + i) + '" y1="' + n2(y - h) + '" x2="' + n2(x + i) + '" y2="' + n2(y) + '" class="fb-ruler-tick" />';
    }
    s += '<text x="' + n2(x) + '" y="' + n2(y - 4.6) + '" class="fb-ruler-cap">0</text>';
    s += '<text x="' + n2(x + RULER_MM) + '" y="' + n2(y - 4.6) + '" text-anchor="middle" class="fb-ruler-cap">100</text>';
    s += '<text x="' + n2(x) + '" y="' + n2(y + 4.2) + '" class="fb-ruler-text">' +
      (lang === 'en' ? 'SCALE CHECK — the printed line must measure exactly 100 mm. Reprint at 100% with fit to page disabled if needed.' :
        'ÖLÇEK DOĞRULAMA — bu çizginin basılı boyu tam 100 mm olmalıdır (1:1). ' +
        'Değilse baskıyı %100 ölçekte, "sayfaya sığdır" KAPALI olarak yineleyin.') +
      '</text>';
    s += '</g>';
    return s;
  }

  /* Kesim / hizalama işaretleri: kesikli kesim çerçevesi + köşe artıları +
   * kenarlarda komşu yaprağı gösteren çentikler. */
  function tileMarks(tile, plan) {
    /* Kesim payı, hizalama artısının YARIÇAPINDAN büyük olmalıdır: aksi halde
     * artının kolları yaprağın dışına taşar ve baskıda kesilir. */
    const W = SHEET.w, H = SHEET.h, m = 3;
    let s = '<g class="fb-marks">';
    s += '<rect x="' + n2(m) + '" y="' + n2(m) + '" width="' + n2(W - 2 * m) + '" height="' + n2(H - 2 * m) + '" class="fb-trim" />';
    [[m, m], [W - m, m], [m, H - m], [W - m, H - m]].forEach((p) => {
      s += crossMark(p[0], p[1], 2.5, 'fb-align');
    });
    /* Kenar çentikleri yalnız komşusu OLAN kenara konur; hangi kenardan
     * yapıştırılacağı böylece yaprağın kendisinden okunur. */
    const mid = (a, b) => (a + b) / 2;
    if (tile.col > 1) s += '<path d="M ' + n2(m) + ' ' + n2(mid(m, H - m)) + ' h 6" class="fb-align" />';
    if (tile.col < plan.cols) s += '<path d="M ' + n2(W - m) + ' ' + n2(mid(m, H - m)) + ' h -6" class="fb-align" />';
    if (tile.row > 1) s += '<path d="M ' + n2(mid(m, W - m)) + ' ' + n2(m) + ' v 6" class="fb-align" />';
    if (tile.row < plan.rows) s += '<path d="M ' + n2(mid(m, W - m)) + ' ' + n2(H - m) + ' v -6" class="fb-align" />';
    s += '</g>';
    return s;
  }

  /* Örtüşme bandı: komşu yaprağın da bastığı şerit. Yapıştırma payıdır. */
  function overlapBands(tile, plan, ov) {
    let s = '<g class="fb-overlap">';
    if (tile.col < plan.cols) {
      s += '<rect x="' + n2(WIN.x + WIN.w - ov) + '" y="' + n2(WIN.y) + '" width="' + n2(ov) +
        '" height="' + n2(WIN.h) + '" class="fb-ov-band" />';
    }
    if (tile.row < plan.rows) {
      s += '<rect x="' + n2(WIN.x) + '" y="' + n2(WIN.y + WIN.h - ov) + '" width="' + n2(WIN.w) +
        '" height="' + n2(ov) + '" class="fb-ov-band" />';
    }
    s += '</g>';
    return s;
  }

  function sheetStrip(state, tile, plan, index, total, lang) {
    const m = state.meta || {};
    const en = lang === 'en';
    const y = 8.2;
    let s = '<g class="fb-strip">';
    s += '<text x="' + n2(WIN.x) + '" y="' + n2(y) + '" class="fb-strip-main">FORMBOARD 1:1 — ' +
      esc(m.projectName || '') + '</text>';
    s += '<text x="' + n2(SHEET.w / 2) + '" y="' + n2(y) + '" text-anchor="middle" class="fb-strip-sheet">' +
      (en ? 'Sheet ' : 'Yaprak ') + index + ' / ' + total + (en ? '  (row ' : '  (satır ') + tile.row + '/' + plan.rows +
      (en ? ', column ' : ', sütun ') + tile.col + '/' + plan.cols + ')</text>';
    s += '<text x="' + n2(WIN.x + WIN.w) + '" y="' + n2(y) + '" text-anchor="end" class="fb-strip-doc">' +
      esc(m.drawingNumber || '') + '  Rev. ' + esc(m.revision || '-') + '</text>';
    s += '<text x="' + n2(WIN.x) + '" y="' + n2(y + 3.4) + '" class="fb-strip-org">' +
      (en ? 'Sheet origin: X = ' : 'Yaprak başlangıcı: X = ') + mmTxt(tile.originX) + ' mm, Y = ' + mmTxt(tile.originY) +
      (en ? ' mm · Overlap ' : ' mm · Örtüşme ') + mmTxt(plan.overlapMm) +
      (en ? ' mm (align shaded band with adjoining sheet)' : ' mm (taralı band komşu yaprakla üst üste getirilir)') + '</text>';
    s += '</g>';
    return s;
  }

  /* ---- İçerik ---- */

  function segBBox(seg) {
    let x1 = Infinity, y1 = Infinity, x2 = -Infinity, y2 = -Infinity;
    seg.pts.forEach((p) => {
      x1 = Math.min(x1, p.x); x2 = Math.max(x2, p.x);
      y1 = Math.min(y1, p.y); y2 = Math.max(y2, p.y);
    });
    return { x1, y1, x2, y2 };
  }

  function hits(box, win) {
    return !(box.x2 < win.x1 || box.x1 > win.x2 || box.y2 < win.y1 || box.y1 > win.y2);
  }

  function segClass(seg) {
    if (!seg.known || seg.mismatch) return 'fb-run fb-run-unknown';
    if (seg.ret) return 'fb-run fb-run-ret';
    if (seg.stub) return 'fb-run fb-run-stub';
    return 'fb-run';
  }

  function drawSegment(seg, lang) {
    const d = seg.pts.map((p, i) => (i ? 'L ' : 'M ') + n2(p.x) + ' ' + n2(p.y)).join(' ');
    let s = '<path d="' + d + '" class="' + segClass(seg) + '" data-a="' + esc(seg.a) +
      '" data-b="' + esc(seg.b) + '" data-len="' + mmTxt(seg.lengthMm) +
      '" data-routed="' + n2(seg.routedMm) + '" data-mode="' + esc(seg.mode) + '" />';

    /* Her bacağın kendi ölçüsü: tahtaya çakan operatör bacak bacak ölçer. */
    for (let i = 1; i < seg.pts.length; i++) {
      const a = seg.pts[i - 1], b = seg.pts[i];
      const len = Math.sqrt(Math.pow(b.x - a.x, 2) + Math.pow(b.y - a.y, 2));
      if (len < 14) continue;
      const cx = (a.x + b.x) / 2, cy = (a.y + b.y) / 2;
      const vertical = Math.abs(b.x - a.x) < 0.01;
      s += '<text x="' + n2(cx + (vertical ? 2.2 : 0)) + '" y="' + n2(cy - (vertical ? 0 : 1.6)) +
        '" text-anchor="' + (vertical ? 'start' : 'middle') + '" class="fb-leg">' + mmTxt(len) + '</text>';
    }
    /* Parçanın toplam yol boyu + damar sayısı */
    const mid = seg.pts[Math.floor(seg.pts.length / 2)];
    const en = lang === 'en';
    const length = mmTxt(seg.lengthMm) + ' mm';
    const cap = (!seg.known ? (en ? 'LENGTH MISSING' : 'BOY YOK') :
      (seg.mismatch ? (en ? 'LENGTH CONFLICT' : 'BOY TUTARSIZ') + ' (' + length + ')' : length)) + ' · ' + seg.count +
      (en ? (seg.count === 1 ? ' conductor' : ' conductors') : ' damar');
    s += '<text x="' + n2(mid.x + 2) + '" y="' + n2(mid.y + 3.6) + '" class="fb-seg-cap' +
      (seg.known && !seg.mismatch ? '' : ' fb-alarm') + '">' + esc(cap) + '</text>';
    return s;
  }

  /* Çivi noktası: gerçek konum. Konektör gövdesi ŞEMATİKTİR (gerçek gövde
   * ölçüsü veritabanında yok), ama merkezinin konumu gerçektir. */
  function drawNode(nd) {
    let s = '<g class="fb-node" data-ref="' + esc(nd.refDes) + '" data-kind="' + esc(nd.kind) +
      '" data-x="' + n2(nd.x) + '" data-y="' + n2(nd.y) + '">';
    if (nd.kind === 'connector' || nd.kind === 'terminal') {
      s += '<rect x="' + n2(nd.x - 7) + '" y="' + n2(nd.y - 5) + '" width="14" height="10" class="fb-conn-box" />';
    }
    s += '<circle cx="' + n2(nd.x) + '" cy="' + n2(nd.y) + '" r="1.6" class="fb-nail" />';
    s += crossMark(nd.x, nd.y, 5, 'fb-nail-cross');
    s += '<text x="' + n2(nd.x) + '" y="' + n2(nd.y - 6.4) + '" text-anchor="middle" class="fb-ref">' +
      esc(nd.refDes) + '</text>';
    s += '<text x="' + n2(nd.x) + '" y="' + n2(nd.y + 9.2) + '" text-anchor="middle" class="fb-coord">X' +
      mmTxt(nd.x) + ' Y' + mmTxt(nd.y) + '</text>';
    s += '</g>';
    return s;
  }

  /* ================= Yaprak üretimi ================= */

  function renderSheet(state, layout, plan, tile, index, total, ov, lang) {
    const win = {
      x1: tile.originX, y1: tile.originY,
      x2: tile.originX + tile.w, y2: tile.originY + tile.h
    };
    const cid = 'fbclip' + index;
    let body = '';

    layout.segments.forEach((s) => { if (hits(segBBox(s), win)) body += drawSegment(s, lang); });
    layout.nodes.forEach((nd) => {
      const b = { x1: nd.x - 14, y1: nd.y - 12, x2: nd.x + 14, y2: nd.y + 12 };
      if (hits(b, win)) body += drawNode(nd);
    });

    const tx = WIN.x - tile.originX, ty = WIN.y - tile.originY;

    let s = '<svg xmlns="http://www.w3.org/2000/svg" width="' + SHEET.w + 'mm" height="' + SHEET.h +
      'mm" viewBox="0 0 ' + SHEET.w + ' ' + SHEET.h + '" class="fb-svg" data-sheet="' + index +
      '" data-total="' + total + '" data-row="' + tile.row + '" data-col="' + tile.col +
      '" data-origin-x="' + n2(tile.originX) + '" data-origin-y="' + n2(tile.originY) + '" data-scale="1:1">';
    s += '<defs><clipPath id="' + cid + '"><rect x="' + n2(WIN.x) + '" y="' + n2(WIN.y) +
      '" width="' + n2(WIN.w) + '" height="' + n2(WIN.h) + '" /></clipPath></defs>';
    s += '<rect x="0" y="0" width="' + SHEET.w + '" height="' + SHEET.h + '" class="fb-paper" />';
    s += tileMarks(tile, plan);
    s += sheetStrip(state, tile, plan, index, total, lang);
    s += overlapBands(tile, plan, ov);
    s += '<rect x="' + n2(WIN.x) + '" y="' + n2(WIN.y) + '" width="' + n2(WIN.w) + '" height="' + n2(WIN.h) +
      '" class="fb-win" />';
    s += '<g clip-path="url(#' + cid + ')"><g transform="translate(' + n2(tx) + ' ' + n2(ty) + ')">' +
      body + '</g></g>';
    s += scaleRuler(WIN.x, SHEET.h - 9, lang);
    s += '<text x="' + n2(SHEET.w - 4) + '" y="' + n2(SHEET.h - 4.2) + '" text-anchor="end" class="fb-foot">' +
      (lang === 'en' ? 'Dimensions in mm · measure along the route · connector bodies are schematic, node centers are to scale' :
        'Ölçüler mm · yol boyu ölçülür · konektör gövdesi şematiktir, düğüm merkezleri gerçektir') +
      '</text>';
    s += '</svg>';
    return s;
  }

  function emptySheet(msg, lang) {
    return '<svg xmlns="http://www.w3.org/2000/svg" width="' + SHEET.w + 'mm" height="60mm" viewBox="0 0 ' +
      SHEET.w + ' 60" class="fb-svg" data-scale="1:1">' +
      '<rect x="0" y="0" width="' + SHEET.w + '" height="60" class="fb-paper" />' +
      '<text x="' + n2(SHEET.w / 2) + '" y="26" text-anchor="middle" class="fb-empty">' + esc(msg) + '</text>' +
      scaleRuler(WIN.x, 48, lang) + '</svg>';
  }

  /* Ana giriş: gerçek ölçekli, sayfaya bölünmüş formboard yaprakları. */
  function build(state, opts) {
    const o = opts || {};
    const lang = o.lang === 'en' ? 'en' : 'tr';
    const st = normalize(state);
    const layout = buildLayout(st, lang);
    const warnings = layout.warnings.slice();
    const ov = o.overlapMm != null ? o.overlapMm : OVERLAP_MM;

    const geometryInvalid = warnings.length > 0 ||
      !Number.isFinite(layout.bounds.w) || !Number.isFinite(layout.bounds.h);
    if (o.production && geometryInvalid) {
      return { failure: { reason: 'geometry', details: warnings } };
    }
    if (layout.empty) {
      if (o.production) return { failure: { reason: 'empty', details: null } };
      return {
        sheets: [{ index: 1, total: 1, row: 1, col: 1, originX: 0, originY: 0, svg: emptySheet(
          lang === 'en' ? 'No drawable connection. The formboard requires a wire and two endpoints.' :
            'Çizilebilir bağlantı bulunamadı — formboard için en az bir kablo ve iki uç gerekir.', lang) }],
        cols: 1, rows: 1, layout, warnings, scale: '1:1',
        overlapMm: ov, tile: { w: SHEET.w, h: SHEET.h, win: WIN }
      };
    }

    const limit = o.maxSheets > 0 ? o.maxSheets : MAX_SHEETS;
    const plan = planTiles(layout.bounds, { win: WIN, overlapMm: ov, maxTiles: limit });
    const required = plan.cols * plan.rows;
    const tiles = plan.tiles;
    if (required > limit) {
      if (o.production) return { failure: { reason: 'pageLimit', details: { required, limit } } };
      warnings.push(lang === 'en'
        ? 'The formboard requires ' + required + ' sheets. The preview contains the first ' + limit + ' sheets.'
        : 'Formboard ' + required + ' yaprağa bölünüyor; önizleme ilk ' + limit + ' yaprağı içeriyor.');
    }

    const total = tiles.length;
    const sheets = tiles.map((tile, i) => ({
      index: i + 1, total, row: tile.row, col: tile.col,
      originX: tile.originX, originY: tile.originY,
      widthMm: SHEET.w, heightMm: SHEET.h,
      svg: renderSheet(st, layout, plan, tile, i + 1, total, ov, lang)
    }));

    return {
      sheets, cols: plan.cols, rows: plan.rows, layout, warnings,
      scale: '1:1', overlapMm: ov, stepX: plan.stepX, stepY: plan.stepY,
      tile: { w: SHEET.w, h: SHEET.h, win: WIN }
    };
  }

  /* Yaprak notları — PDF yaprağının kendisi çizimden ibarettir; bu satırlar
   * çağıranın (PDF / arayüz) yanına koyabileceği hazır metinlerdir. */
  function notes() {
    return [
      'Şablon 1:1 ölçeklidir. Baskı %100 ölçekte, "sayfaya sığdır" kapalı yapılacaktır.',
      'Basılan her yaprakta ölçek doğrulama cetveli 100 mm ölçülmeden tahtaya yapıştırılmayacaktır.',
      'Yapraklar örtüşme bandından üst üste getirilerek birleştirilir; kesim kesikli çerçeveden yapılır.',
      'Ölçüler mm ve yol boyudur. Çiviler düğüm merkezlerine çakılır.',
      'Konektör gövde sembolü şematiktir; geçerli olan düğüm merkezleri arası mesafelerdir.',
      'Kırmızı kesikli parçanın boyu girilmemiş ya da çevrimle tutarsızdır; çakılmadan önce düzeltilecektir.'
    ];
  }

  const CSS = [
    /* 1:1 KRİTİK: bu sınıfa width/height VERİLMEZ. SVG kendi mm ölçüsünü
     * taşır; yüzde genişlik verilirse kapsayıcıya göre ölçeklenir ve şablon
     * işe yaramaz hale gelir. */
    '.fb-svg { display: block; }',
    '.fb-paper { fill: #ffffff; stroke: none; }',
    '.fb-trim { fill: none; stroke: #8a97a3; stroke-width: 0.25; stroke-dasharray: 3 2; }',
    '.fb-align { stroke: #14202c; stroke-width: 0.3; fill: none; }',
    '.fb-win { fill: none; stroke: #d7dee4; stroke-width: 0.2; }',
    '.fb-ov-band { fill: #eef2f6; stroke: #c3ced8; stroke-width: 0.2; }',
    '.fb-strip-main { font-size: 3.6px; font-weight: 700; fill: #14202c; }',
    '.fb-strip-sheet { font-size: 3.6px; font-weight: 700; fill: #14202c; }',
    '.fb-strip-doc { font-size: 3px; fill: #46566a; }',
    '.fb-strip-org { font-size: 2.4px; fill: #46566a; }',
    /* Demet parçası: gerçek yol. Kalınlık okunabilirlik içindir, ölçü değildir. */
    '.fb-run { fill: none; stroke: #14202c; stroke-width: 1.1; stroke-linejoin: round; stroke-linecap: round; }',
    '.fb-run-stub { stroke-width: 0.8; }',
    '.fb-run-ret { stroke-width: 0.8; stroke-dasharray: 4 1.6; }',
    '.fb-run-unknown { stroke: #b93a3a; stroke-dasharray: 2 1.6; }',
    '.fb-nail { fill: #ffffff; stroke: #14202c; stroke-width: 0.35; }',
    '.fb-nail-cross { stroke: #14202c; stroke-width: 0.25; fill: none; }',
    '.fb-conn-box { fill: none; stroke: #14202c; stroke-width: 0.4; }',
    '.fb-ref { font-size: 3.4px; font-weight: 700; fill: #14202c; }',
    '.fb-coord { font-size: 2.2px; fill: #6a7885; }',
    '.fb-leg { font-size: 2.6px; fill: #14202c; font-weight: 600; }',
    '.fb-seg-cap { font-size: 2.3px; fill: #46566a; }',
    '.fb-alarm { fill: #b93a3a; font-weight: 700; }',
    '.fb-ruler-line { stroke: #14202c; stroke-width: 0.4; }',
    '.fb-ruler-tick { stroke: #14202c; stroke-width: 0.3; }',
    '.fb-ruler-cap { font-size: 2.6px; font-weight: 700; fill: #14202c; }',
    '.fb-ruler-text { font-size: 2.5px; fill: #14202c; }',
    '.fb-foot { font-size: 2.3px; fill: #6a7885; }',
    '.fb-empty { font-size: 4px; fill: #8a97a3; }'
  ].join('\n');

  window.HFormboard = {
    build, buildLayout, planTiles, notes, CSS,
    buildGraph, buildTree, drawTreeOf, pickRoot, polyLen,
    SHEET, WIN, OVERLAP_MM, RULER_MM, LANE_MM, MAX_SHEETS
  };
})();
