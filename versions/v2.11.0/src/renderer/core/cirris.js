/* Harness Designer - Cirris süreklilik testi hesapları
 *
 * Saf hesap modülüdür: proje durumunu yalnızca OKUR, DOM'a dokunmaz.
 * Arayüzü ui/cirris.js'dedir.
 *
 *   HCirris.DEFAULTS              varsayılan parametreler
 *   HCirris.PARAM_DEFS            arayüzün alan üreteceği parametre tanımları
 *   HCirris.normalizeParams(p)    eksik / bozuk parametreleri varsayılana çeker
 *   HCirris.wireOhm(awg, mm)      tek kablonun 20 °C iletken direnci (Ω)
 *   HCirris.analyze(state, p)     { params, nets:[…], summary:{…} }
 *
 * ============================ UYARI ============================
 * Bu modül Cirris cihazına GİRDİ DOSYASI ÜRETMEZ. Kullanıcı hangi cihaz ve
 * yazılım sürümünü kullandığını bildirmedi; içe aktarma biçimini varsaymak
 * projenin "uydurma veri yok" kuralına aykırıdır. Buradaki değerler cihaz
 * arayüzüne ELLE girilecek ÖNERİLERDİR.
 * ===============================================================
 *
 *
 * ================= 1) DİRENÇ FORMÜLÜ =================
 *
 * Tek kablonun iletken direnci:
 *
 *     R20 [Ω] = ohmKm(AWG) [Ω/km] × lengthMm [mm] / 1 000 000
 *
 * ohmKm değerleri `data/wirespec.js` AWG_TABLE tablosundan gelir; masif
 * tavlanmış bakır, 20 °C, ρ = 0.017241 Ω·mm²/m (IEC 60228).
 * Elle doğrulama: AWG 22 → 52.96 Ω/km, 1 m = 1000 mm →
 *     52.96 × 1000 / 1e6 = 0.05296 Ω.
 *
 * Ağın ölçüme esas direnci, ağın kablo ÇİZGESİ üzerinde iki ERİŞİM NOKTASI
 * arasındaki yolun direncidir (tek kablonun direnci değil, yolun toplamı).
 * En kötü hâl alınır: erişim noktası çiftleri arasındaki EN YÜKSEK yol
 * direnci raporlanır, çünkü önerilecek üst limit hepsini kapsamalıdır.
 *
 *
 * ================= 2) DÜZELTMELER VE PAYLAR =================
 *
 * Aşağıdaki dört parametrenin her birinin NEREDEN geldiği açıkça yazılmıştır.
 * Hiçbiri "Cirris standardı" değildir; ikisi izlenebilir bir kaynağa dayanır,
 * biri açıkça mühendislik seçimidir, biri de VARSAYILAN OLARAK BOŞTUR.
 *
 * (a) strandFactor — örgü + kaplama düzeltmesi. Varsayılan 1.08.
 *     KAYNAK: `data/wirespec.js` dosyasının kendi kaynak notu:
 *     "Kalay/gümüş kaplı ÖRGÜ iletkende gerçek direnç kaplama ve örgü yatışı
 *     nedeniyle yaklaşık %3-8 DAHA YÜKSEKTİR." Üst limit önerisi muhafazakâr
 *     olmalı, bu yüzden aralığın EN KÖTÜ ucu (%8) alınmıştır. AWG tablosu
 *     masif iletken içindir; havacılık kabloları örgülüdür.
 *
 * (b) tolerancePct — ölçüm / imalat payı. Varsayılan %10.
 *     KAYNAK YOK — bu bir MÜHENDİSLİK SEÇİMİDİR, standarttan alınmamıştır.
 *     Gerekçe: (i) kesim uzunluğu toleransı — antetteki "Uzunluk Toleransı"
 *     alanı tipik olarak ±10 mm'dir, 300 mm'lik bir kabloda bu ≈ %3'tür;
 *     (ii) cihazın kendi ölçüm belirsizliği ve test kablosu / adaptör
 *     direncinin sıfırlama sonrası artığı. İkisi toplanıp yuvarlanmıştır.
 *     PROJENİZE UYARLAYIN — alan ayarlanabilir bırakılmıştır.
 *     NOT: `meta.lengthTolerance` serbest metin bir alandır ("±10" gibi);
 *     bilinçli olarak AYRIŞTIRILMAZ, çünkü biçimi garanti değildir.
 *
 * (c) contactMilliOhm — kontak başına direnç payı. VARSAYILAN: null (BOŞ).
 *     UYDURULMAMIŞTIR. Kıvırma ve ayrılabilir kontak direnci için elimizde
 *     doğrulanmış bir kaynak yoktur; MIL-DTL-39029 kontak direncini doğrudan
 *     ohm olarak değil, belirli bir test akımındaki MİLİVOLT DÜŞÜMÜ olarak
 *     şartlandırır. Bu yüzden değer boş bırakılır ve boşken ÜST LİMİT
 *     HESAPLANMAZ (limitOhm = null).
 *     Bu kasıtlıdır: kısa bir demette bakır direnci çok küçüktür (450 mm
 *     AWG 24 ≈ 0.038 Ω), kontak payı olmadan üretilecek limit gerçekçi
 *     olmayacak kadar dar kalır ve sahada TOPLU YANLIŞ RED üretir.
 *     NASIL DOLDURULUR: kullanacağınız kontağın veri sayfasındaki milivolt
 *     düşümünü test akımına bölün (hesap yöntemi örneği: 50 mV / 7.5 A =
 *     6.7 mΩ — bu bir ÖNERİ DEĞİL, yalnızca işlemin gösterimidir).
 *
 * (d) tempC — ölçüm ortam sıcaklığı. VARSAYILAN: null → DÜZELTME UYGULANMAZ.
 *     AWG tablosu 20 °C içindir. Değer girilirse standart bakır sıcaklık
 *     katsayısıyla düzeltilir:
 *         R_T = R_20 × (1 + α × (T − 20)),  α = 0.00393 1/°C
 *     α, tavlanmış standart bakır için 20 °C'deki yerleşik değerdir
 *     (IEC 60028 / %100 IACS). Tabloyu 25 °C'ye taşımak direnci ≈ %2 artırır.
 *
 * ÖNERİLEN ÜST LİMİT (Cirris süreklilik eşiği):
 *
 *     Rbakır = yolDirenci × strandFactor × sıcaklıkDüzeltmesi
 *     Rkontak = kontakSayısı × contactMilliOhm / 1000
 *     limit  = (Rbakır + Rkontak) × (1 + tolerancePct / 100)
 *
 * kontakSayısı: yol üzerindeki ayrılabilir / kıvrılmış birleşme sayısıdır —
 * yolun geçtiği konektör kaviteleri, terminaller, ek noktaları, birleşme ve
 * topraklama noktaları sayılır. Dallanma noktası SAYILMAZ (orada kontak
 * yoktur). Cihazın KENDİ test kablosu ve adaptörü sayılmaz; onlar ölçüm
 * öncesi sıfırlama (zeroing) ile giderilir.
 *
 *
 * ================= 3) NE ZAMAN SAYI ÜRETİLMEZ =================
 *
 *   - Ağda iki erişim noktası yoksa    → pathOhm = null (ölçülecek yol yok)
 *   - Yoldaki bir kablonun AWG ya da uzunluğu eksikse → pathOhm = null
 *   - contactMilliOhm boşsa            → limitOhm = null
 *   - Ağda hat üstü eleman bacağı varsa ve iki erişim noktası yoksa
 *       → limitOhm = null. Diyot / direnç / sigorta üzerinden yapılan ölçüm
 *         SAF İLETKEN DİRENCİ DEĞİLDİR; beklenen değer elemanın veri
 *         sayfasından gelir ve burada UYDURULMAZ.
 *
 * Ağ kurulumu `core/drc.js` içindeki union-find'ın AYNISIDIR (HDrc.nets):
 * pin düzeyinde birleşme, elemanın iki yakası ayrı ağ, dallanma noktası
 * birleştirilmez. Uç sınıflandırması da oradan gelir (HDrc.accessKind).
 */
(function () {
  /* Direnç sonuçlarının yuvarlanma basamağı. Demet dirençleri miliohm
   * mertebesindedir (450 mm AWG 24 ≈ 0,038 Ω); 6 basamak = 1 µΩ çözünürlük,
   * yani yuvarlama hesaba gürültü katmaz. Arayüz zaten 4 basamak gösterir. */
  const OHM_DIGITS = 6;

  /* Tavlanmış standart bakırın 20 °C'deki direnç sıcaklık katsayısı (1/°C). */
  const COPPER_ALPHA = 0.00393;

  const DEFAULTS = {
    strandFactor: 1.08,
    tolerancePct: 10,
    contactMilliOhm: null,
    tempC: null
  };

  /* Arayüz alanlarını bu tanımdan üretir; gerekçe metinleri ipucu olarak
   * kullanıcıya da gösterilir. */
  const PARAM_DEFS = [
    {
      key: 'contactMilliOhm', tr: 'Kontak direnci payı', unit: 'mΩ / kontak',
      min: 0, max: 1000, step: 0.1, allowEmpty: true,
      placeholder: 'boş — girilene kadar limit hesaplanmaz',
      hint: 'Kontak başına direnç payı. Varsayılanı YOKTUR ve uydurulmaz: kullanacağınız ' +
        'kontağın veri sayfasındaki milivolt düşümünü test akımına bölerek elde edin ' +
        '(işlem örneği: 50 mV / 7,5 A = 6,7 mΩ — önerilen değer değil, yöntem gösterimi). ' +
        'Bu alan boşken önerilen üst limit hesaplanmaz.'
    },
    {
      key: 'tolerancePct', tr: 'Ölçüm / imalat payı', unit: '%',
      min: 0, max: 200, step: 1, allowEmpty: false,
      hint: 'Standarttan gelmez, mühendislik seçimidir: kesim uzunluğu toleransı (±10 mm, ' +
        '300 mm kabloda ≈ %3) + cihazın ölçüm belirsizliği ve sıfırlama artığı. ' +
        'Projenize göre değiştirin.'
    },
    {
      key: 'strandFactor', tr: 'Örgü / kaplama düzeltmesi', unit: '×',
      min: 1, max: 1.5, step: 0.01, allowEmpty: false,
      hint: 'AWG tablosu MASİF iletken içindir. data/wirespec.js kaynak notu: kalay/gümüş ' +
        'kaplı örgü iletkende gerçek direnç %3-8 daha yüksektir. Muhafazakâr olsun diye ' +
        'aralığın en kötü ucu (1,08) varsayılan alınmıştır.'
    },
    {
      key: 'tempC', tr: 'Ölçüm sıcaklığı', unit: '°C',
      min: -60, max: 200, step: 1, allowEmpty: true,
      placeholder: 'boş — düzeltme uygulanmaz (tablo 20 °C)',
      hint: 'Boş bırakılırsa SICAKLIK DÜZELTMESİ UYGULANMAZ; direnç tablosu 20 °C içindir. ' +
        'Değer girilirse R_T = R_20 × (1 + 0,00393 × (T − 20)) uygulanır (tavlanmış bakır).'
    }
  ];

  /* ================= Küçük yardımcılar ================= */

  function num(v) {
    if (v === null || v === undefined || v === '') return null;
    const n = Number(v);
    return isFinite(n) ? n : null;
  }

  function rnd(v, n) {
    return (v == null || !isFinite(v)) ? null : Math.round(v * Math.pow(10, n)) / Math.pow(10, n);
  }

  function clamp(v, lo, hi) {
    if (lo != null && v < lo) return lo;
    if (hi != null && v > hi) return hi;
    return v;
  }

  /* Eksik / bozuk parametreler varsayılana çekilir; boşluğa izin verilen
   * alanlar null kalabilir (null = "bilinmiyor", 0 ile karıştırılmaz). */
  function normalizeParams(p) {
    const src = (p && typeof p === 'object') ? p : {};
    const out = {};
    PARAM_DEFS.forEach((d) => {
      const v = num(src[d.key]);
      if (v === null) {
        out[d.key] = d.allowEmpty ? null : DEFAULTS[d.key];
        return;
      }
      out[d.key] = clamp(v, d.min, d.max);
    });
    return out;
  }

  /* Tek kablonun 20 °C iletken direnci (Ω). Bilinmeyen AWG / uzunluk → null. */
  function wireOhm(awg, lengthMm) {
    const perKm = (typeof HWireSpec !== 'undefined') ? HWireSpec.resistancePerKm(awg) : null;
    const L = num(lengthMm);
    if (perKm == null || L === null || L <= 0) return null;
    return perKm * L / 1e6;
  }

  /* Sıcaklık düzeltmesi. tempC null ise düzeltme UYGULANMAZ (tablo 20 °C). */
  function tempFactor(tempC) {
    const t = num(tempC);
    if (t === null) return 1;
    return 1 + COPPER_ALPHA * (t - 20);
  }

  /* Kablonun etkin AWG değeri; çok damarlı kablo tanımından gelebilir.
   * core/drc.js içindeki wireAwg ile aynı önceliği izler. */
  function effectiveAwg(cableById, w) {
    if (w.cableId && w.conductorId) {
      const cab = cableById.get(w.cableId);
      if (cab) {
        const list = Array.isArray(cab.conductors) ? cab.conductors : [];
        const cd = list.find((c) => c && c.id === w.conductorId);
        if (cd && cd.awg) return String(cd.awg);
      }
    }
    return w.awg ? String(w.awg) : '';
  }

  /* ================= Ağ çizgesi üzerinde yol direnci ================= */

  /* Ağı, uç anahtarları düğüm / kablolar kenar olacak biçimde çizgeye çevirir.
   * Anahtarlar HDrc.nets() tarafından yerleştirilmiştir (netKey / netKeyA / netKeyB). */
  function buildGraph(net, cableById) {
    const adj = new Map();
    const edges = [];
    const addEdge = (u, v, e) => {
      if (!adj.has(u)) adj.set(u, []);
      adj.get(u).push({ to: v, edge: e });
    };
    (net.links || []).forEach((l) => {
      const u = l.netKeyA, v = l.netKeyB;
      if (!u || !v || u === v) return;                 /* kendi üstüne kapanan kablo */
      const awg = effectiveAwg(cableById, l.wire);
      const e = {
        wire: l.wire, label: l.label, awg: awg,
        lengthMm: num(l.wire.lengthMm),
        ohm: wireOhm(awg, l.wire.lengthMm)
      };
      edges.push(e);
      addEdge(u, v, e);
      addEdge(v, u, e);
    });
    return { adj: adj, edges: edges };
  }

  /* Tek kaynaktan Dijkstra. Direnci bilinmeyen kenar 0 ağırlıkla geçilir ama
   * `unknown` sayacı artar — sonuç "bilinmiyor" olarak işaretlenir. */
  function shortestFrom(graph, source) {
    const dist = new Map([[source, 0]]);
    const unknown = new Map([[source, 0]]);
    const prev = new Map();
    const done = new Set();
    for (;;) {
      let best = null, bestD = Infinity;
      dist.forEach((d, k) => { if (!done.has(k) && d < bestD) { bestD = d; best = k; } });
      if (best === null) break;
      done.add(best);
      (graph.adj.get(best) || []).forEach((n) => {
        const w = n.edge.ohm == null ? 0 : n.edge.ohm;
        const nd = bestD + w;
        if (dist.has(n.to) && dist.get(n.to) <= nd) return;
        dist.set(n.to, nd);
        unknown.set(n.to, (unknown.get(best) || 0) + (n.edge.ohm == null ? 1 : 0));
        prev.set(n.to, { from: best, edge: n.edge });
      });
    }
    return { dist: dist, unknown: unknown, prev: prev };
  }

  function pathVertices(res, source, target) {
    const out = [target];
    let cur = target;
    let guard = 0;
    while (cur !== source && guard++ < 10000) {
      const p = res.prev.get(cur);
      if (!p) return null;
      out.push(p.from);
      cur = p.from;
    }
    return out.reverse();
  }

  /* Yol üzerindeki kontak (ayrılabilir / kıvrılmış birleşme) sayısı.
   * Dallanma noktası sayılmaz — orada kontak yoktur. */
  function contactsOnPath(vertices, endByKey) {
    let n = 0;
    vertices.forEach((k) => {
      const e = endByKey.get(k);
      if (!e) return;
      if (HDrc.accessKind(e) === 'breakout') return;
      n++;
    });
    return n;
  }

  /* ================= Ağ analizi ================= */

  function endInfo(e) {
    const kind = HDrc.accessKind(e);
    return {
      label: e.label,
      refDes: e.refDes,
      kind: kind,
      kindTr: HDrc.ACCESS_KIND_TR[kind] || kind,
      /* Topraklama saplamasına test adaptörü takılmaz; kablo elle klipslenir. */
      probe: kind === 'ground' ? 'manuel' : (kind === 'connector' ? 'adaptör' : 'prob'),
      ref: { kind: e.kind, refId: e.refId, pinId: e.pin ? e.pin.id : undefined }
    };
  }

  function analyzeNet(net, cableById, p) {
    const acc = HDrc.netAccess(net);
    const endByKey = new Map();
    (net.ends || []).forEach((e) => { if (e.netKey) endByKey.set(e.netKey, e); });

    const graph = buildGraph(net, cableById);
    const notes = [];

    const wireCount = (net.links || []).length;
    let totalLengthMm = 0, lengthKnown = true;
    const awgSet = [];
    graph.edges.forEach((e) => {
      if (e.lengthMm === null || e.lengthMm <= 0) lengthKnown = false;
      else totalLengthMm += e.lengthMm;
      if (e.awg && awgSet.indexOf(e.awg) < 0) awgSet.push(e.awg);
    });

    const row = {
      id: net.id,
      label: net.label,
      signals: [],
      accessPoints: acc.access.map(endInfo),
      componentPoints: acc.component.map(endInfo),
      buriedPoints: acc.buried.map(endInfo),
      breakoutCount: acc.breakout.length,
      hasComponent: acc.component.length > 0,
      wireCount: wireCount,
      totalLengthMm: lengthKnown ? totalLengthMm : null,
      awgList: awgSet,
      pathFrom: null, pathTo: null,
      pathOhm: null, pathUnknown: false,
      /* segmentOhm: ağdaki TÜM kabloların 20 °C iletken direnci toplamı.
       * Ölçüme esas değildir (ölçüm iki nokta arasındaki YOLU görür); dallanma
       * noktasında sonlanan tek kablolu parçalarda tek bilgi kaynağıdır. */
      segmentOhm: null,
      copperOhm: null, contactCount: null, contactOhm: null,
      limitOhm: null, limitReason: '',
      notes: notes
    };

    let segSum = 0, segUnknown = false;
    graph.edges.forEach((e) => { if (e.ohm == null) segUnknown = true; else segSum += e.ohm; });
    if (graph.edges.length && !segUnknown) row.segmentOhm = rnd(segSum, OHM_DIGITS);

    /* Sinyal adları — cihaz nokta listesinde ağı tanımayı kolaylaştırır. */
    (net.ends || []).forEach((e) => {
      const sig = (e.pin && e.pin.signal) || (e.entity && e.entity.signal) || '';
      if (sig && row.signals.indexOf(sig) < 0) row.signals.push(String(sig));
    });

    if (!lengthKnown) notes.push('Bazı kabloların uzunluğu girilmemiş; toplam uzunluk gösterilmiyor.');

    if (acc.access.length < 2) {
      row.limitReason = 'erisim-yetersiz';
      if (acc.breakout.length) {
        /* Hat burada BİTMİYOR, dallanma noktasında sürüyor. "Ölçülemez"
         * demek yanlış olurdu; ölçüm karşı taraftaki ağla birlikte yapılır. */
        notes.push('Hat dallanma noktasında sürüyor; bu parçanın kendi uçlarında ' +
          (acc.access.length ? 'tek erişim noktası var' : 'erişim noktası yok') +
          '. Ölçüm, dallanmanın karşı tarafındaki ağla birlikte uçtan uca yapılır — ' +
          'aşağıdaki direnç yalnızca bu parçaya aittir.');
      } else {
        notes.push(acc.access.length === 0
          ? 'Erişim noktası yok — bu ağ cihazdan ölçülemez.'
          : 'Tek erişim noktası var — süreklilik ölçümü iki nokta ister.');
      }
      if (row.hasComponent) {
        notes.push('Ağın ucunda hat üstü eleman var: ölçüm elemanın kendi karakteristiğinden ' +
          'geçer, SAF İLETKEN DİRENCİ ANLAMSIZDIR. Beklenen değer eleman veri sayfasından ' +
          'alınmalıdır — burada üretilmez.');
      }
      return row;
    }

    /* En kötü hâl: erişim noktası çiftleri arasındaki EN YÜKSEK yol direnci. */
    let worst = null;
    acc.access.forEach((src) => {
      if (!src.netKey) return;
      const res = shortestFrom(graph, src.netKey);
      acc.access.forEach((dst) => {
        if (!dst.netKey || dst.netKey === src.netKey) return;
        if (!res.dist.has(dst.netKey)) return;
        const d = res.dist.get(dst.netKey);
        if (worst && d <= worst.ohm) return;
        worst = {
          ohm: d,
          unknown: (res.unknown.get(dst.netKey) || 0) > 0,
          from: src, to: dst,
          vertices: pathVertices(res, src.netKey, dst.netKey)
        };
      });
    });

    if (!worst || !worst.vertices) {
      row.limitReason = 'yol-bulunamadi';
      notes.push('Erişim noktaları arasında kablo yolu çözülemedi.');
      return row;
    }

    row.pathFrom = endInfo(worst.from);
    row.pathTo = endInfo(worst.to);
    row.contactCount = contactsOnPath(worst.vertices, endByKey);

    if (worst.unknown) {
      row.pathUnknown = true;
      row.limitReason = 'kablo-verisi-eksik';
      notes.push('Yol üzerindeki bir kablonun AWG değeri veya uzunluğu eksik; direnç hesaplanamıyor.');
      return row;
    }

    row.pathOhm = rnd(worst.ohm, OHM_DIGITS);
    row.copperOhm = rnd(worst.ohm * p.strandFactor * tempFactor(p.tempC), OHM_DIGITS);

    if (row.hasComponent) {
      notes.push('Bu ağa bir hat üstü eleman bacağı da bağlı (' +
        row.componentPoints.map((c) => c.label).join(', ') + '). Aşağıdaki limit YALNIZCA ' +
        row.pathFrom.label + ' ↔ ' + row.pathTo.label + ' bakır yolu içindir; elemanın ' +
        'üzerinden geçen ölçüm ayrı bir eleman testi olarak tanımlanmalıdır.');
    }

    if (p.contactMilliOhm === null) {
      row.limitReason = 'kontak-payi-yok';
      notes.push('Üst limit hesaplanmadı: kontak direnci payı girilmedi. Bu değer ' +
        'uydurulmaz — kullanacağınız kontağın veri sayfasından türetip parametre alanına girin.');
      return row;
    }

    const contactOhm = row.contactCount * (p.contactMilliOhm / 1000);
    row.contactOhm = rnd(contactOhm, OHM_DIGITS);
    row.limitOhm = rnd((row.copperOhm + contactOhm) * (1 + p.tolerancePct / 100), OHM_DIGITS);
    return row;
  }

  /* ================= Giriş ================= */

  function analyze(state, params) {
    const p = normalizeParams(params);
    const empty = {
      params: p, nets: [],
      summary: { netCount: 0, measurable: 0, withLimit: 0, withComponent: 0, unresolved: 0 },
      tempApplied: p.tempC !== null
    };
    if (!state || typeof state !== 'object') return empty;
    if (typeof HDrc === 'undefined' || !HDrc.nets) return empty;

    let nets;
    try { nets = HDrc.nets(state); } catch (e) { return empty; }

    const cableById = new Map();
    (Array.isArray(state.cables) ? state.cables : []).forEach((c) => {
      if (c && c.id) cableById.set(c.id, c);
    });

    const rows = nets.map((n) => analyzeNet(n, cableById, p));
    rows.sort((a, b) => {
      const la = (a.pathFrom && a.pathFrom.label) || a.label || '';
      const lb = (b.pathFrom && b.pathFrom.label) || b.label || '';
      return la < lb ? -1 : (la > lb ? 1 : 0);
    });

    const summary = {
      netCount: rows.length,
      measurable: rows.filter((r) => r.accessPoints.length >= 2).length,
      withLimit: rows.filter((r) => r.limitOhm !== null).length,
      withComponent: rows.filter((r) => r.hasComponent).length,
      unresolved: rows.filter((r) => r.pathUnknown).length
    };

    return { params: p, nets: rows, summary: summary, tempApplied: p.tempC !== null };
  }

  window.HCirris = {
    DEFAULTS, PARAM_DEFS, COPPER_ALPHA,
    normalizeParams, wireOhm, tempFactor, analyze
  };
})();
