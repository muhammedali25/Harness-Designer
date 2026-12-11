/* Harness Designer - İki proje durumu arasındaki farkın çıkarılması
 *
 * NİYE VAR
 *   Antet bir Doküman Değişiklik Çizelgesi tutuyor, ama çizelge yalnızca
 *   "ne zaman, kim, ne yazdı" bilgisini taşır. Kablaj revize olunca sahadan
 *   gelen soru başkadır ve elle cevaplanıyordu:
 *     · hangi konektör AÇILACAK (backshell sökülecek),
 *     · hangi tel DEĞİŞECEK / eklenecek / sökülecek,
 *     · hangi kontak YENİDEN KIVRILACAK.
 *   Bu modül iki JSON proje durumunu karşılaştırıp bu üç soruya cevap üretir.
 *
 * KİMLİK EŞLEŞTİRMESİ — İKİ TUR, GEREKÇESİYLE
 *   1. TUR — `id`. Kimlikler uygulama içinde kalıcıdır (nextId ile üretilir,
 *      düzenleme sırasında değişmez). Aynı id, aynı varlık demektir. Doğru
 *      olan eşleştirme budur ve önce o denenir.
 *   2. TUR — Ref Des. Bir varlık projeden silinip yeniden oluşturulduğunda
 *      (ya da proje bir betikle / içe aktarmayla yeniden üretildiğinde) id
 *      DEĞİŞİR, ama Ref Des değişmez: Ref Des kullanıcının verdiği, çizimde ve
 *      üretimde kullanılan addır ve şema onu benzersiz tutar (bkz. schema.js →
 *      uniqueRefDes). Bu yüzden 1. turdan artan öğeler Ref Des ile bir kez daha
 *      eşleştirilir ve sonuç `rebuilt: true` diye İŞARETLENİR — "aynı öğe"
 *      demek değil, "büyük olasılıkla yeniden oluşturulmuş" demektir. Karar
 *      okuyana bırakılır; sessizce "değişmedi" denmez.
 *      Ref Des karşılaştırması Türkçe büyük harfe göre yapılır (schema.js
 *      refDesKey ile aynı ölçüt), böylece "j1" ile "J1" ayrı öğe sayılmaz.
 *   KABLONUN REF DES'İ YOKTUR. Karşılığı, kablonun BAĞLANTI İMZASIDIR:
 *      iki ucun insan tarafından okunan etiketi (örn. "J1-3|SP1"), sıralanmış.
 *      Bu imza id yenilenmesinden etkilenmez, çünkü Ref Des ve pin numarası
 *      korunur. Pinler için ikinci tur anahtarı pin NUMARASIDIR (pin).
 *
 * GÜRÜLTÜ ÜRETİLMEZ
 *   · Kanvas konumu (x / y) üretimi değiştirmez. Ayrı `moved` kategorisindedir
 *     ve `changed` içine ASLA karışmaz; yalnız konumu değişen bir öğe
 *     "değişti" sayılmaz. `opts.ignoreMoves` ile tamamen bastırılır.
 *   · Ölçülmüş demet parçaları ve el ile düzenlenen BOM kalemleri üretim
 *     kaynağıdır. Otomatik BOM miktarları ve otomatik test satırları türetilir.
 *   · Sınıflandırılmamış alan değişiklikleri ayrı bir karşılaştırma uyarısıdır.
 *   · "Açılacak konektör" listesi yalnız FİZİKSEL iş gerektiren değişiklikleri
 *     taşır. Sinyal adı / açıklama değişikliği belgeyi değiştirir, tezgâhı
 *     değiştirmez; ayrı `documentation` gerekçesi olarak listelenir ve
 *     konektörü açtırmaz.
 *
 * DOM'SUZDUR, saf mantıktır. Bozuk / eksik veriye karşı savunmacıdır:
 * eksik diziler boş sayılır, bulunamayan uçlar '?' ile gösterilir, hiçbir
 * durumda özel durum fırlatmaz.
 */
(function () {
  /* ================= Yardımcılar ================= */

  function arr(v) { return Array.isArray(v) ? v.filter((x) => x && typeof x === 'object') : []; }

  function safe(state) {
    const src = state && typeof state === 'object' ? state : {};
    const s = {};
    Object.keys(src).forEach((k) => { s[k] = src[k]; });
    ['connectors', 'terminals', 'nodes', 'components', 'cables', 'wires', 'wireGroups', 'segments']
      .forEach((k) => { if (!Array.isArray(s[k])) s[k] = []; });
    if (!s.meta || typeof s.meta !== 'object') s.meta = {};
    s.manualBom = arr(s.bom).filter(row => !row.auto || row.locked || row.pnSelected || Object.keys(row.manualFields || {}).length)
      .map(row => !row.auto || row.locked ? row : {
        id: row.id, autoKey: row.autoKey, name: row.item,
        ...Object.fromEntries(Object.keys(row.manualFields || {}).map(field => [field, row[field]])),
        ...(row.pnSelected ? { partNumber: row.partNumber } : {})
      });
    s.productionSettings = [{
      id: 'production-settings', refDes: 'Proje üretim bilgileri',
      cutParams: s.cutParams, assemblyLayout: s.assemblyLayout, electricalSettings: s.electricalSettings,
      manufacturingNotes: s.manufacturingNotes,
      assemblySteps: arr(s.assemblySteps).map(({ order, text }) => ({ order, text }))
    }];
    return s;
  }

  function getPath(obj, path) {
    let cur = obj;
    const parts = String(path).split('.');
    for (let i = 0; i < parts.length; i++) {
      if (cur == null || typeof cur !== 'object') return undefined;
      cur = cur[parts[i]];
    }
    return cur;
  }

  /* Karşılaştırma değeri: her alan metne indirgenir ki 300 ile "300",
   * false ile undefined aynı sayılsın (eski projelerde alan hiç bulunmaz). */
  function norm(v) {
    if (v == null) return '';
    if (typeof v === 'boolean') return v ? 'E' : 'H';
    if (typeof v === 'number') return isFinite(v) ? String(v) : '';
    if (Array.isArray(v)) return v.map(norm).join(',');
    if (typeof v === 'object') {
      return Object.keys(v).sort().map((k) => k + '=' + norm(v[k])).join(';');
    }
    return String(v).trim();
  }

  function stableJson(value) {
    if (Array.isArray(value)) return '[' + value.map(stableJson).join(',') + ']';
    if (value && typeof value === 'object') {
      return '{' + Object.keys(value).sort().map(key => JSON.stringify(key) + ':' + stableJson(value[key])).join(',') + '}';
    }
    return JSON.stringify(value);
  }

  function uncovered(a, b, paths, prefix, out) {
    if (stableJson(a) === stableJson(b)) return;
    const keys = new Set([...Object.keys(a || {}), ...Object.keys(b || {})]);
    const aa = a && typeof a === 'object' ? a : {};
    const bb = b && typeof b === 'object' ? b : {};
    for (const key of keys) {
      if (paths.includes(key) || stableJson(aa[key]) === stableJson(bb[key])) continue;
      const nested = paths.filter(path => path.startsWith(key + '.')).map(path => path.slice(key.length + 1));
      if (nested.length && (aa[key] == null || typeof aa[key] === 'object') &&
          (bb[key] == null || typeof bb[key] === 'object')) {
        uncovered(aa[key], bb[key], nested, prefix + key + '.', out);
      } else {
        out.add(prefix + key);
      }
    }
  }

  function refKey(v) {
    return String(v == null ? '' : v).trim().toLocaleUpperCase('tr');
  }

  function colorText(c) {
    if (!c) return '';
    if (typeof HColors !== 'undefined' && HColors.codeLabel) {
      const t = HColors.codeLabel(c);
      if (t) return t;
    }
    return norm(c);
  }

  function endLabel(state, end) {
    if (!end) return '—';
    if (typeof HSchema !== 'undefined' && HSchema.endpointInfo) {
      const i = HSchema.endpointInfo(state, end);
      if (i && i.label && i.label !== '?') return i.label;
    }
    return String(end.kind || '?') + ':' + String(end.refId || '?');
  }

  function refName(state, ref) {
    if (!ref) return '';
    return (typeof HSchema !== 'undefined' && HSchema.findEntity(state, ref.kind, ref.refId)?.refDes) ||
      String(ref.refId ?? '?');
  }

  function routeLabel(wire, state) {
    return (Array.isArray(wire.route) ? wire.route : []).map(id => {
      const ref = typeof HSchema !== 'undefined' && HSchema.refOfEntityId(state, id);
      return ref ? refName(state, ref) : String(id);
    }).join(' → ');
  }

  function wireSignature(state, w) {
    const a = endLabel(state, w.endA), b = endLabel(state, w.endB);
    return (a < b ? a + '|' + b : b + '|' + a);
  }

  function wireLabel(state, w) {
    if (typeof HSchema !== 'undefined' && HSchema.computeWireLabel) {
      try { return HSchema.computeWireLabel(state, w); } catch (e) { /* yoksay */ }
    }
    return wireSignature(state, w);
  }

  function effAwg(state, w) {
    if (typeof HSchema !== 'undefined' && HSchema.wireAwg) {
      try { return HSchema.wireAwg(state, w); } catch (e) { /* yoksay */ }
    }
    return w.awg || '';
  }

  function effColor(state, w) {
    if (typeof HSchema !== 'undefined' && HSchema.wireColor) {
      try { return colorText(HSchema.wireColor(state, w)); } catch (e) { /* yoksay */ }
    }
    return colorText(w.color);
  }

  /* ================= Karşılaştırılan alanlar =================
   * Yalnız ANLAMLI alanlar. `phys` işaretli alanlar tezgâhta iş değiştirir
   * (tel değişir, kontak yeniden kıvrılır, konektör açılır); işaretsizler
   * belge düzeyindedir. x / y burada YOKTUR — ayrı kategoridedir. */

  const F = (f, tr, phys, get) => ({ f, tr, phys: !!phys, get: get || null });

  const CONNECTOR_FIELDS = [
    F('refDes', 'Ref Des', true),
    F('name', 'Adı', false),
    F('partNumber', 'Parça no', true),
    F('ehsimStockNo', 'EHSİM stok no', false),
    F('manufacturer', 'Üretici', false),
    F('gender', 'Cinsiyet', true),
    F('mountType', 'Montaj tipi', true),
    F('shell.size', 'Gövde boyu', true),
    F('shell.keying', 'Keying', true),
    F('accessories.boot.type', 'Buşon tipi', true),
    F('accessories.boot.partNumber', 'Buşon parça no', true),
    F('accessories.boot.lengthMm', 'Buşon boyu (mm)', true),
    F('accessories.boot.ehsimStockNo', 'Buşon stok no', false),
    F('accessories.backshell.type', 'Backshell tipi', true),
    F('accessories.backshell.partNumber', 'Backshell parça no', true),
    F('accessories.backshell.ehsimStockNo', 'Arka kapak stok no', false),
    F('accessories.backshell.emiBand', 'EMI bandı', true),
    F('accessories.backshell.strainRelief', 'Kablo sabitleme', true),
    F('accessories.dustCover.present', 'Toz kapağı takılı', true),
    F('accessories.dustCover.partNumber', 'Toz kapağı parça no', true),
    F('accessories.dustCover.ehsimStockNo', 'Toz kapağı stok no', false),
    F('accessories.dustCover.lanyard', 'Toz kapağı bağlantı ipi', true),
    F('accessories.lockRing', 'Kilit halkası', true),
    F('accessories.jamNut', 'Panel somunu', true),
    F('accessories.grommet', 'Sızdırmazlık lastiği', true),
    F('accessories.sealingPlug', 'Pin tıpası', true),
    F('accessories.label', 'Konektör etiketi', true),
    F('breakoutMm', 'Dallanma payı (mm)', true),
    F('stripLengthMm', 'Soyma boyu (mm)', true)
  ];

  const PIN_FIELDS = [
    F('num', 'Pin no', true),
    F('signal', 'Sinyal adı', false),
    F('contactType', 'Kontak tipi', true),
    F('contactSize', 'Kontak boyutu', true),
    F('contactPN', 'Kontak parça no', true),
    F('contactStripLengthMm', 'Kontak soyma boyu (mm)', true),
    F('contactPositioner', 'Kontak pozisyoneri', true),
    F('contactStockNo', 'Kontak stok no', false),
    F('contactInstalled', 'Kontak takılı', true),
    F('crimpTool', 'Kıvırma aleti', true),
    F('sealed', 'Tıkaç / sızdırmazlık', true),
    F('netClass', 'Ağ sınıfı', false),
    F('note', 'Not', false)
  ];

  const WIRE_FIELDS = [
    F('endA', 'Uç A', true, (w, s) => endLabel(s, w.endA)),
    F('endB', 'Uç B', true, (w, s) => endLabel(s, w.endB)),
    F('lengthMm', 'Boy (mm)', true, (w, s) =>
      typeof HSchema !== 'undefined' ? HSchema.effectiveWireLength(s, w) : w.lengthMm),
    F('lengthMode', 'Boy kaynağı', true, w => w.lengthMode || 'manual'),
    F('route', 'Fiziksel güzergâh', true, routeLabel),
    F('cableId', 'Kablo gövdesi', true, (w, s) =>
      refName(s, w.cableId ? { kind: 'cable', refId: w.cableId } : null)),
    F('conductorId', 'Kablo gövdesindeki damar', true, (w, s) => {
      const c = arr(s.cables).find(cable => cable.id === w.cableId);
      return arr(c?.conductors).find(cd => cd.id === w.conductorId)?.num ?? w.conductorId;
    }),
    F('stripLengthAMm', 'Uç A soyma boyu (mm)', true),
    F('stripLengthBMm', 'Uç B soyma boyu (mm)', true),
    F('awg', 'AWG', true, (w, s) => effAwg(s, w)),
    F('color', 'Renk', true, (w, s) => effColor(s, w)),
    F('cableType', 'Kablo tipi', true),
    F('shielded', 'Ekran', true),
    F('twisted', 'Büküm', true),
    F('twistPerMeter', 'Büküm adımı', true),
    F('shieldTermination', 'Ekran sonlandırma', true),
    F('sleeveType', 'Kılıf', true),
    F('markerText', 'Etiket metni', true),
    F('partNumber', 'Parça no', true),
    F('ehsimStockNo', 'EHSİM stok no', false),
    F('currentA', 'Akım (A)', false),
    F('currentDirection', 'Akım yönü', false, (w, s) => {
      if (w.currentDirection === 'a-to-b') return endLabel(s, w.endA) + ' → ' + endLabel(s, w.endB);
      if (w.currentDirection === 'b-to-a') return endLabel(s, w.endB) + ' → ' + endLabel(s, w.endA);
      return '';
    }),
    F('voltageV', 'Gerilim (V)', false),
    F('notes', 'Not', false)
  ];

  const NODE_FIELDS = [
    F('refDes', 'Ref Des', true),
    F('type', 'Tip', true),
    F('method', 'Yöntem', true),
    F('partNumber', 'Parça no', true),
    F('ehsimStockNo', 'EHSİM stok no', false),
    F('sleevePartNumber', 'Makaron parça no', true),
    F('note', 'Not', false)
  ];

  const TERMINAL_FIELDS = [
    F('refDes', 'Ref Des', true),
    F('type', 'Tip', true),
    F('partNumber', 'Parça no', true),
    F('ehsimStockNo', 'EHSİM stok no', false),
    F('studSize', 'Cıvata boyu', true),
    F('stripLengthMm', 'Terminal soyma boyu (mm)', true),
    F('insulation', 'Yalıtım', true),
    F('awgRange', 'AWG aralığı', true),
    F('crimpTool', 'Kıvırma aleti', true),
    F('signal', 'Sinyal adı', false),
    F('note', 'Not', false)
  ];

  const COMPONENT_FIELDS = [
    F('refDes', 'Ref Des', true),
    F('type', 'Tip', true),
    F('value', 'Değer', true),
    F('rating', 'Anma değeri', true),
    F('partNumber', 'Parça no', true),
    F('ehsimStockNo', 'EHSİM stok no', false),
    F('note', 'Not', false)
  ];

  const CABLE_FIELDS = [
    F('refDes', 'Ref Des', true),
    F('type', 'Tip', true),
    F('partNumber', 'Parça no', true),
    F('ehsimStockNo', 'EHSİM stok no', false),
    F('shielded', 'Ekran', true),
    F('twisted', 'Büküm', true),
    F('lengthMm', 'Sabit kablo boyu (mm)', true),
    F('odMm', 'Dış çap (mm)', true),
    F('jacketColor', 'Kablo kılıfı rengi', true, c => colorText(c.jacketColor)),
    F('manufacturer', 'Üretici', false),
    F('conductors', 'Damarlar', true,
      (c) => arr(c.conductors).map((x) => x.num + ':' + (x.awg || '') + ':' + colorText(x.color)).join(', '))
  ];

  const GROUP_FIELDS = [
    F('refDes', 'Ref Des', true),
    F('type', 'Tip', true),
    /* Üyeler id ile tutulur; id yenilenmesi karşılaştırmayı bozmasın diye
     * damarın okunabilir adına çevrilip sıralanır. */
    F('wireIds', 'Üye damarlar', true, (g, s) => (Array.isArray(g.wireIds) ? g.wireIds : [])
      .map((id) => {
        const w = (s && Array.isArray(s.wires)) ? s.wires.find((y) => y && y.id === id) : null;
        return w ? wireLabel(s, w) : String(id);
      }).sort().join(', ')),
    F('twistPerMeter', 'Büküm adımı', true),
    F('sleeveType', 'Ortak kaplama', true, (g) => g.sleeveType || 'none'),
    F('fanoutLengthMm', 'Ortak çıkış boyu (mm)', true),
    F('shielded', 'Ekran', true),
    F('shieldTermination', 'Ekran sonlandırma', true),
    F('note', 'Not', false)
  ];

  const SEGMENT_FIELDS = [
    F('refDes', 'Demet parçası', false),
    F('fromRef', 'Başlangıç', true, (e, s) => refName(s, e.fromRef)),
    F('toRef', 'Bitiş', true, (e, s) => refName(s, e.toRef)),
    F('lengthMm', 'Demet parçası boyu (mm)', true),
    F('sleeveType', 'Kaplama tipi', true),
    F('sleevePartNumber', 'Kaplama parça no', true),
    F('ehsimStockNo', 'Kaplama stok no', false),
    F('note', 'Not', false)
  ];

  const BOM_FIELDS = [
    F('item', 'Malzeme', false), F('refDes', 'Ref Des', false),
    F('partNumber', 'Parça no', true), F('ehsimStockNo', 'Stok no', true),
    F('description', 'Açıklama', false), F('manufacturer', 'Üretici', true),
    F('qty', 'Miktar', true), F('unit', 'Birim', true), F('notes', 'Not', false),
    F('locked', 'Kilitli', false)
  ];

  const SETTINGS_FIELDS = [
    F('cutParams', 'Kesim payları', true),
    F('electricalSettings', 'Akım denetimi koşulları', false),
    F('manufacturingNotes', 'İmalat notları', true, e => stableJson(e.manufacturingNotes)),
    F('assemblySteps', 'Montaj adımları', true, e => stableJson(e.assemblySteps)),
    F('assemblyLayout', 'Montaj çizimi düzeni', false, e => stableJson(e.assemblyLayout))
  ];
  const META_FIELDS = ['projectName', 'partNumber', 'ehsimPartNumber', 'drawingNumber', 'revision',
    'description', 'classification', 'configuration', 'lengthTolerance', 'sheetSize', 'docLang',
    'includeFormboard', 'date', 'platform', 'cageCode', 'drawnBy', 'designerName',
    'groupLeader', 'quality', 'projectManager', 'units'];

  /* Konum alanları — ayrı kategori (üretimi etkilemez) */
  const POS_FIELDS = ['x', 'y'];

  const KINDS = [
    { kind: 'connector', coll: 'connectors', tr: 'Konektör', fields: CONNECTOR_FIELDS, pins: true },
    { kind: 'terminal', coll: 'terminals', tr: 'Terminal', fields: TERMINAL_FIELDS },
    { kind: 'node', coll: 'nodes', tr: 'Demet noktası', fields: NODE_FIELDS },
    { kind: 'component', coll: 'components', tr: 'Eleman', fields: COMPONENT_FIELDS, pins: true },
    { kind: 'cable', coll: 'cables', tr: 'Kablo', fields: CABLE_FIELDS },
    { kind: 'wire', coll: 'wires', tr: 'Damar', fields: WIRE_FIELDS },
    { kind: 'wireGroup', coll: 'wireGroups', tr: 'Kablo grubu', fields: GROUP_FIELDS },
    { kind: 'segment', coll: 'segments', tr: 'Demet parçası', fields: SEGMENT_FIELDS },
    { kind: 'bom', coll: 'manualBom', tr: 'Elle düzenlenen malzeme', fields: BOM_FIELDS },
    { kind: 'productionSettings', coll: 'productionSettings', tr: 'Üretim bilgileri', fields: SETTINGS_FIELDS }
  ];

  /* ================= Eşleştirme ================= */

  /* İki tur: önce id, sonra ikinci anahtar (Ref Des / bağlantı imzası / pin).
   * İkinci turla eşleşenler `rebuilt` işaretini alır. */
  function matchLists(oldList, newList, keyFn) {
    const pairs = [], added = [], removed = [];
    const usedNew = {};
    const byId = new Map();
    newList.forEach((n, i) => { if (n.id != null) byId.set(n.id, i); });

    const leftOld = [];
    oldList.forEach((o) => {
      const i = byId.get(o.id) ?? -1;
      if (i >= 0 && !usedNew[i]) { usedNew[i] = true; pairs.push({ o, n: newList[i], rebuilt: false }); }
      else leftOld.push(o);
    });

    /* 2. tur: ikinci anahtar. Anahtar çift kayıtta bulunuyorsa (benzersiz
     * değilse) eşleştirme yapılmaz — yanlış eşleştirmektense ekleme+silme
     * göstermek daha az zararlıdır. */
    const bucket = new Map();
    const oldKeys = new Map();
    leftOld.forEach(o => {
      const k = keyFn?.(o);
      oldKeys.set(k, (oldKeys.get(k) || 0) + 1);
    });
    newList.forEach((n, i) => {
      if (usedNew[i]) return;
      const k = keyFn?.(n);
      if (!k) return;
      if (!bucket.has(k)) bucket.set(k, []);
      bucket.get(k).push(i);
    });
    leftOld.forEach((o) => {
      const k = keyFn ? keyFn(o) : '';
      const list = k && oldKeys.get(k) === 1 ? bucket.get(k) : null;
      if (list && list.length === 1 && !usedNew[list[0]]) {
        usedNew[list[0]] = true;
        pairs.push({ o, n: newList[list[0]], rebuilt: true });
      } else {
        removed.push(o);
      }
    });
    newList.forEach((n, i) => { if (!usedNew[i]) added.push(n); });
    return { pairs, added, removed };
  }

  function fieldDiff(oldEnt, newEnt, fields, oldState, newState) {
    const out = [];
    fields.forEach((fd) => {
      const a = fd.get ? fd.get(oldEnt, oldState) : getPath(oldEnt, fd.f);
      const b = fd.get ? fd.get(newEnt, newState) : getPath(newEnt, fd.f);
      const na = norm(a), nb = norm(b);
      if (na === nb) return;
      out.push({ field: fd.f, label: fd.tr, phys: fd.phys, from: na, to: nb });
    });
    return out;
  }

  function posDiff(oldEnt, newEnt) {
    const out = [];
    POS_FIELDS.forEach((f) => {
      const na = norm(getPath(oldEnt, f)), nb = norm(getPath(newEnt, f));
      if (na !== nb) out.push({ field: f, label: f.toUpperCase(), from: na, to: nb });
    });
    return out;
  }

  function nameOf(def, state, ent) {
    if (def.kind === 'wire') return wireLabel(state, ent);
    return (def.kind === 'bom' && (ent.partNumber || ent.item || ent.name)) || ent.refDes || ent.id || '?';
  }

  /* ================= Ana karşılaştırma ================= */

  function diff(oldState, newState, opts) {
    const o = opts || {};
    const A = safe(oldState), B = safe(newState);

    const added = [], removed = [], changed = [], moved = [], rebuilt = [];
    const byKind = {};
    const warnings = [];
    const outside = new Set();
    uncovered(A, B, [...KINDS.map(def => def.coll), 'meta', 'schemaVersion', 'appVersion',
      'bom', 'testPlan', 'view', 'revisionHistory', 'looseEnds', 'cutParams', 'manufacturingNotes',
      'assemblySteps', 'assemblyLayout', 'electricalSettings'], '', outside);
    uncovered(A.meta, B.meta, [...META_FIELDS, 'pageNoText', 'scale'], 'meta.', outside);

    KINDS.forEach((def) => {
      const oldList = arr(A[def.coll]);
      const newList = arr(B[def.coll]);
      /* Damarın Ref Des'i yoktur; ikinci tur anahtarı bağlantı imzasıdır. */
      const m = def.kind === 'wire'
        ? matchWires(A, B, oldList, newList)
        : matchLists(oldList, newList, (e) => refKey(def.kind === 'bom' ? e.autoKey : e.refDes));

      const bucket = { added: [], removed: [], changed: [], moved: [], rebuilt: [] };
      byKind[def.kind] = bucket;

      m.added.forEach((n) => {
        const it = { kind: def.kind, kindTr: def.tr, id: n.id, name: nameOf(def, B, n), entity: n };
        added.push(it); bucket.added.push(it);
      });
      m.removed.forEach((p) => {
        const it = { kind: def.kind, kindTr: def.tr, id: p.id, name: nameOf(def, A, p), entity: p };
        removed.push(it); bucket.removed.push(it);
      });

      m.pairs.forEach((pr) => {
        const fields = fieldDiff(pr.o, pr.n, def.fields, A, B);
        const pins = def.pins ? pinDiff(pr.o, pr.n, outside, def.coll + '.pins.') : null;
        uncovered(pr.o, pr.n, [...def.fields.map(f => f.f), ...POS_FIELDS, 'id', 'pins',
          'shell.pinId', 'autoKey', 'auto', 'manualFields', 'name', 'supplySource', 'supplyConflict',
          'lengthIssue', 'coverLengthIssue', 'undefLibrary', 'unverifiedLibrary'], def.coll + '.', outside);
        const it = {
          kind: def.kind, kindTr: def.tr,
          id: pr.n.id, oldId: pr.o.id,
          name: nameOf(def, B, pr.n), oldName: nameOf(def, A, pr.o),
          rebuilt: pr.rebuilt, fields, pins,
          entity: pr.n, oldEntity: pr.o
        };
        const hasPin = pins && (pins.added.length || pins.removed.length || pins.changed.length);
        if (fields.length || hasPin) { changed.push(it); bucket.changed.push(it); }
        if (pr.rebuilt) { rebuilt.push(it); bucket.rebuilt.push(it); }

        if (!o.ignoreMoves) {
          const pd = posDiff(pr.o, pr.n);
          if (pd.length) {
            const mv = {
              kind: def.kind, kindTr: def.tr, id: pr.n.id,
              name: it.name, fields: pd
            };
            moved.push(mv); bucket.moved.push(mv);
          }
        }
      });
    });

    if (arr(A.wires).length && !['connectors','nodes','terminals','components'].some(kind => arr(A[kind]).length)) {
      warnings.push('Eski durumda uç varlık bulunamadı; kablo uçları çözülemedi.');
    }

    const production = buildProduction(A, B, { added, removed, changed });
    const uncomparedFields = Array.from(outside).sort();
    const identical = !added.length && !removed.length && !changed.length && !rebuilt.length &&
      !uncomparedFields.length && !warnings.length;

    return {
      identical,
      counts: {
        added: added.length, removed: removed.length, changed: changed.length,
        moved: moved.length, rebuilt: rebuilt.length
      },
      added, removed, changed, moved, rebuilt, byKind,
      production, warnings, uncomparedFields,
      meta: metaDiff(A, B)
    };
  }

  /* Damar eşleştirmesi: 1) id, 2) bağlantı imzası (Ref Des + pin tabanlı).
   * İmza iki tarafta da benzersiz olmalıdır; aynı iki uç arasında birden çok
   * damar varsa (çok damarlı köprü) eşleştirme yapılmaz. */
  function matchWires(A, B, oldList, newList) {
    /* İmza, damarın AİT OLDUĞU duruma göre çözülmelidir (uç kimlikleri yalnız
     * kendi durumunda bulunur). Bu yüzden imzalar önceden hesaplanıp damar
     * nesnesine bağlanır; anahtar işlevi yalnız hazır değeri okur. */
    const sig = new Map();
    const cntOld = {}, cntNew = {};
    oldList.forEach((w) => { const k = wireSignature(A, w); sig.set(w, k); cntOld[k] = (cntOld[k] || 0) + 1; });
    newList.forEach((w) => { const k = wireSignature(B, w); sig.set(w, k); cntNew[k] = (cntNew[k] || 0) + 1; });
    return matchLists(oldList, newList, (w) => {
      const k = sig.get(w);
      /* Aynı iki uç arasında birden çok damar varsa (çok damarlı köprü) imza
       * ayırt edici değildir; yanlış eşleştirmektense ekleme + silme gösterilir. */
      if (!k || (cntOld[k] || 0) > 1 || (cntNew[k] || 0) > 1) return '';
      return k;
    });
  }

  /* Pin karşılaştırması: 1) pin id, 2) pin numarası. */
  function pinDiff(oldEnt, newEnt, outside, prefix) {
    const m = matchLists(arr(oldEnt.pins), arr(newEnt.pins), (p) => refKey(p.num));
    const changed = [];
    m.pairs.forEach((pr) => {
      const fields = fieldDiff(pr.o, pr.n, PIN_FIELDS, null, null);
      if (outside) uncovered(pr.o, pr.n, [...PIN_FIELDS.map(f => f.f), 'id', 'index'], prefix, outside);
      if (fields.length || pr.rebuilt) {
        changed.push({
          id: pr.n.id, num: pr.n.num, oldNum: pr.o.num,
          rebuilt: pr.rebuilt, fields, pin: pr.n, oldPin: pr.o
        });
      }
    });
    return {
      added: m.added.map((p) => ({ id: p.id, num: p.num, pin: p })),
      removed: m.removed.map((p) => ({ id: p.id, num: p.num, pin: p })),
      changed
    };
  }

  function metaDiff(A, B) {
    const out = [];
    META_FIELDS.forEach((k) => {
      const a = norm(getPath(A.meta, k)), b = norm(getPath(B.meta, k));
      if (a !== b) out.push({ field: k, from: a, to: b });
    });
    return out;
  }

  /* ================= Üretim özeti =================
   *
   * "Hangi konektör açılacak, hangi tel değişecek, hangi kontak yeniden
   * kıvrılacak" sorusunun cevabı. Ölçüt: TEZGÂHTA YAPILAN İŞ DEĞİŞİYOR MU.
   *   · Konektör AÇILIR: ucundaki bir damar eklendi / söküldü / fiziksel
   *     olarak değişti (boy, AWG, renk, uç), ya da pinsindeki kontak
   *     değişti, ya da konektörün kendisi / aksesuarı değişti.
   *   · Kontak YENİDEN KIVRILIR: o pindeki damar değişti/eklendi/söküldü,
   *     ya da kontağın parça no / boyutu / aleti değişti.
   *   · Sinyal adı, açıklama, not gibi belge alanları konektörü AÇTIRMAZ;
   *     `documentation` gerekçesi olarak listelenir.
   */
  function buildProduction(A, B, sets) {
    const conn = Object.create(null);     /* refDes -> kayıt */
    const wires = [];
    const recrimp = [];

    const touchConn = (refDes, id) => {
      const key = refKey(refDes) || String(id || '?');
      if (!conn[key]) {
        conn[key] = { refDes: refDes || '?', id: id || null, open: false, reasons: [], documentation: [], cavities: [] };
      }
      return conn[key];
    };
    const addCavity = (rec, cav) => {
      if (cav == null || cav === '' || cav === '-') return;
      if (rec.cavities.indexOf(String(cav)) < 0) rec.cavities.push(String(cav));
    };

    /* Damarın uçlarındaki konektör / terminal / eleman kayıtlarını dolaş */
    const eachEnd = (state, w, fn) => {
      [w.endA, w.endB].forEach((end) => {
        if (!end) return;
        let ent = null;
        if (typeof HSchema !== 'undefined' && HSchema.findEntity) {
          ent = HSchema.findEntity(state, end.kind, end.refId);
        }
        const info = (typeof HSchema !== 'undefined' && HSchema.endpointInfo)
          ? HSchema.endpointInfo(state, end) : null;
        fn(end, ent, info);
      });
    };

    function isCrimpEndpoint(state, end, connector) {
      if (end.kind !== 'connector' || !connector) return false;
      return HSchema.connectorTermination(connector, HSchema.findPin(state, end.kind, end.refId, end.pinId)) === 'crimp';
    }

    /* --- Eklenen / silinen damarlar --- */
    const wireEvent = (it, state, verb, detail) => {
      const w = it.entity;
      const row = { label: it.name, id: it.id, change: verb, reasons: detail ? [detail] : [], ends: [] };
      eachEnd(state, w, (end, ent, info) => {
        const ref = (ent && ent.refDes) || (info && info.refDes) || '?';
        row.ends.push(ref + (info && info.pinNum && info.pinNum !== '-' ? '-' + info.pinNum : ''));
        if (end.kind !== 'connector' && end.kind !== 'component' && end.kind !== 'terminal') return;
        const rec = touchConn(ref, end.refId);
        rec.open = true;
        rec.reasons.push(verb + ': ' + it.name + (info && info.pinNum !== '-' ? ' (pin ' + info.pinNum + ')' : ''));
        addCavity(rec, info && info.pinNum);
        if (isCrimpEndpoint(state, end, ent)) {
          recrimp.push({
            refDes: ref, cavity: (info && info.pinNum) || '-', wire: it.name,
            reason: verb === 'eklendi' ? 'Yeni damar kıvrılacak'
              : (verb === 'söküldü' ? 'Kontak sökülecek' : 'Damar değişti, kontak yeniden kıvrılacak')
          });
        }
      });
      wires.push(row);
    };

    sets.added.filter((x) => x.kind === 'wire').forEach((it) => wireEvent(it, B, 'eklendi', null));
    sets.removed.filter((x) => x.kind === 'wire').forEach((it) => wireEvent(it, A, 'söküldü', null));

    /* --- Değişen damarlar --- */
    sets.changed.filter((x) => x.kind === 'wire').forEach((it) => {
      const phys = it.fields.filter((f) => f.phys);
      const doc = it.fields.filter((f) => !f.phys);
      const row = {
        label: it.name, id: it.id, change: 'değişti',
        reasons: it.fields.map((f) => f.label + ': ' + (f.from || '—') + ' → ' + (f.to || '—')),
        ends: []
      };
      eachEnd(B, it.entity, (end, ent, info) => {
        const ref = (ent && ent.refDes) || (info && info.refDes) || '?';
        row.ends.push(ref + (info && info.pinNum && info.pinNum !== '-' ? '-' + info.pinNum : ''));
        if (end.kind !== 'connector' && end.kind !== 'component' && end.kind !== 'terminal') return;
        const rec = touchConn(ref, end.refId);
        if (phys.length) {
          rec.open = true;
          rec.reasons.push('damar değişti: ' + it.name + ' (' + phys.map((f) => f.label).join(', ') + ')');
          addCavity(rec, info && info.pinNum);
          if (isCrimpEndpoint(B, end, ent)) {
            recrimp.push({
              refDes: ref, cavity: (info && info.pinNum) || '-', wire: it.name,
              reason: phys.map((f) => f.label).join(', ') + ' değişti'
            });
          }
        } else if (doc.length) {
          rec.documentation.push('damar belgesi güncellendi: ' + it.name +
            ' (' + doc.map((f) => f.label).join(', ') + ')');
        }
      });
      wires.push(row);
    });

    /* --- Eklenen / silinen uç varlıklar --- */
    sets.added.filter((x) => x.kind === 'connector' || x.kind === 'component' || x.kind === 'terminal')
      .forEach((it) => {
        const rec = touchConn(it.name, it.id);
        rec.open = true;
        rec.reasons.push(it.kindTr + ' eklendi');
      });
    sets.removed.filter((x) => x.kind === 'connector' || x.kind === 'component' || x.kind === 'terminal')
      .forEach((it) => {
        const rec = touchConn(it.name, it.id);
        rec.open = true;
        rec.reasons.push(it.kindTr + ' silindi');
      });

    /* --- Değişen uç varlıklar: alan + pin --- */
    sets.changed.filter((x) => x.kind === 'connector' || x.kind === 'component' || x.kind === 'terminal')
      .forEach((it) => {
        const rec = touchConn(it.name, it.id);
        it.fields.forEach((f) => {
          if (f.phys) {
            rec.open = true;
            rec.reasons.push(f.label + ': ' + (f.from || '—') + ' → ' + (f.to || '—'));
          } else {
            rec.documentation.push(f.label + ': ' + (f.from || '—') + ' → ' + (f.to || '—'));
          }
        });
        if (!it.pins) return;
        it.pins.added.forEach((p) => {
          rec.open = true;
          rec.reasons.push('pin eklendi: ' + p.num);
          addCavity(rec, p.num);
          if (it.kind === 'connector' && HSchema.connectorTermination(it.entity, p.pin) === 'crimp')
            recrimp.push({ refDes: it.name, cavity: p.num, wire: '', reason: 'Yeni pin' });
        });
        it.pins.removed.forEach((p) => {
          rec.open = true;
          rec.reasons.push('pin silindi: ' + p.num);
          addCavity(rec, p.num);
          if (it.kind === 'connector' && HSchema.connectorTermination(it.oldEntity, p.pin) === 'crimp')
            recrimp.push({ refDes: it.name, cavity: p.num, wire: '', reason: 'Pin kaldırıldı' });
        });
        it.pins.changed.forEach((p) => {
          const phys = p.fields.filter((f) => f.phys);
          const doc = p.fields.filter((f) => !f.phys);
          if (phys.length) {
            rec.open = true;
            rec.reasons.push('pin ' + p.num + ': ' + phys.map((f) => f.label).join(', ') + ' değişti');
            addCavity(rec, p.num);
            if (it.kind === 'connector' && HSchema.connectorTermination(it.entity, p.pin) === 'crimp') {
              recrimp.push({
                refDes: it.name, cavity: p.num, wire: '',
                reason: phys.map((f) => f.label).join(', ') + ' değişti'
              });
            }
          }
          if (doc.length) {
            rec.documentation.push('pin ' + p.num + ': ' + doc.map((f) => f.label).join(', ') + ' değişti');
          }
        });
      });

    /* Aynı pin birden çok gerekçeyle listelenebilir; tekilleştirilir. */
    const seen = {};
    const recrimpUnique = recrimp.filter((r) => {
      const k = refKey(r.refDes) + '|' + r.cavity + '|' + r.reason;
      if (seen[k]) return false;
      seen[k] = true;
      return true;
    });

    const connectors = Object.keys(conn).map((k) => conn[k]).sort((a, b) =>
      String(a.refDes).localeCompare(String(b.refDes), 'tr'));

    return {
      connectors,
      openConnectors: connectors.filter((c) => c.open),
      wires,
      recrimp: recrimpUnique,
      lines: summaryLines(connectors, wires, recrimpUnique)
    };
  }

  /* Üretime verilecek, tek bakışta okunan Türkçe özet satırları. */
  function summaryLines(connectors, wires, recrimp) {
    const out = [];
    const open = connectors.filter((c) => c.open);
    out.push(open.length
      ? 'Açılacak konektör / uç: ' + open.map((c) => c.refDes).join(', ')
      : 'Açılacak konektör yok.');

    const ekle = wires.filter((w) => w.change === 'eklendi').map((w) => w.label);
    const sok = wires.filter((w) => w.change === 'söküldü').map((w) => w.label);
    const deg = wires.filter((w) => w.change === 'değişti').map((w) => w.label);
    if (ekle.length) out.push('Eklenecek damar (' + ekle.length + '): ' + ekle.join(', '));
    if (sok.length) out.push('Sökülecek damar (' + sok.length + '): ' + sok.join(', '));
    if (deg.length) out.push('Değişecek damar (' + deg.length + '): ' + deg.join(', '));
    if (!ekle.length && !sok.length && !deg.length) out.push('Damarlarda değişiklik yok.');

    out.push(recrimp.length
      ? 'Yeniden kıvrılacak kontak (' + recrimp.length + '): ' +
        recrimp.map((r) => r.refDes + '-' + r.cavity).join(', ')
      : 'Yeniden kıvrılacak kontak yok.');

    const belge = connectors.filter((c) => !c.open && c.documentation.length);
    if (belge.length) {
      out.push('Yalnız belge güncellemesi (tezgâhta iş yok): ' + belge.map((c) => c.refDes).join(', '));
    }
    return out;
  }

  window.HDiffProject = {
    diff,
    matchLists, pinDiff, fieldDiff, wireSignature, summaryLines,
    CONNECTOR_FIELDS, PIN_FIELDS, WIRE_FIELDS, NODE_FIELDS,
    TERMINAL_FIELDS, COMPONENT_FIELDS, CABLE_FIELDS, GROUP_FIELDS, KINDS
  };
})();
