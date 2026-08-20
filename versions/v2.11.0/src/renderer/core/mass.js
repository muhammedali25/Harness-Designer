/* Harness Designer - Demet çapı ve ağırlık hesabı
 *
 * Askeri ve havacılık projelerinde demetin AĞIRLIĞI ve DIŞ ÇAPI iki kritik
 * çıktıdır: ağırlık uçuş bütçesine, çap ise geçiş deliği / kanal / kılıf
 * ölçüsüne girer.
 *
 * DEMET ÇAPI YÖNTEMİ
 *   Kabloların kesit alanları toplanır, bu toplam bir DOLULUK FAKTÖRÜNE
 *   bölünerek demetin eşdeğer kesit alanı bulunur ve oradan çap hesaplanır:
 *       A_demet = Σ(π·d_i²/4) / k        D_demet = 2·√(A_demet/π)
 *   k = doluluk faktörü. Yuvarlak kabloların rastgele demetlenmesinde tipik
 *   değer 0.60–0.75 arasındadır; burada 0.65 kullanılır (sıkı sarılmış demet).
 *   Tek kabloda demet çapı doğrudan o kablonun çapıdır.
 *   Bu, sektörde yaygın kullanılan yaklaşık yöntemdir; kritik geçişlerde
 *   fiziksel numune ile doğrulanmalıdır.
 *
 * AĞIRLIK
 *   Kablo kütlesi HWireSpec'teki birim ağırlıktan (g/m) gelir. Konektör,
 *   kontak ve aksesuar kütleleri veritabanında tanımlı değildir; bunlar
 *   "bilinmeyen" olarak raporlanır ve toplama SIFIR katkı verir — uydurma
 *   değer kullanılmaz.
 */
(function () {
  const PACKING = 0.65;         // demet doluluk faktörü
  const DEFAULT_OD = 1.4;       // kablo çapı bilinmiyorsa varsayılan (mm)

  /* --- Yardımcılar --- */

  const keyOf = (end) => end.kind + ':' + end.refId;

  function wireOd(state, wire) {
    if (!window.HWireSpec) return { od: DEFAULT_OD, known: false };
    const awg = HSchema.wireAwg(state, wire);
    /* Önce parça numarasından tip çözümlenir, olmazsa kablo tipine bakılır. */
    let od = null;
    try {
      if (wire.partNumber && HWireSpec.parsePartNumber) {
        const p = HWireSpec.parsePartNumber(wire.partNumber);
        if (p && p.typeId) od = HWireSpec.odFor(p.typeId, awg);
      }
      if (od == null && HWireSpec.odFor) od = HWireSpec.odFor('M22759/16', awg);
    } catch (e) { od = null; }
    return od != null ? { od, known: true } : { od: DEFAULT_OD, known: false };
  }

  function wireMassPerM(state, wire) {
    if (!window.HWireSpec) return { gPerM: null, known: false };
    const awg = HSchema.wireAwg(state, wire);
    let g = null;
    try {
      if (wire.partNumber && HWireSpec.parsePartNumber) {
        const p = HWireSpec.parsePartNumber(wire.partNumber);
        if (p && p.typeId) g = HWireSpec.massPerMeter(p.typeId, awg);
      }
      if (g == null && HWireSpec.massPerMeter) g = HWireSpec.massPerMeter('M22759/16', awg);
    } catch (e) { g = null; }
    return g != null ? { gPerM: g, known: true } : { gPerM: null, known: false };
  }

  /* --- Demet çapı --- */

  /* ods: dış çap dizisi (mm). Dönüş: demet dış çapı (mm). */
  function bundleODFromDiameters(ods) {
    const list = (ods || []).filter((d) => d > 0);
    if (!list.length) return 0;
    if (list.length === 1) return list[0];
    const area = list.reduce((a, d) => a + Math.PI * d * d / 4, 0);
    const eff = area / PACKING;
    return Math.round(2 * Math.sqrt(eff / Math.PI) * 100) / 100;
  }

  /* Bir kablo listesinden demet çapı */
  function bundleOD(state, wires) {
    return bundleODFromDiameters((wires || []).map((w) => wireOd(state, w).od));
  }

  /* Hesaplanan çapa uyan standart kılıf ölçüsü (çaptan küçük öneri verilmez) */
  function sleeveSizeFor(od) {
    const SIZES = [3, 4, 6, 8, 10, 12, 16, 20, 25, 32, 40, 50];
    const need = od * 1.15;                       // %15 montaj payı
    const hit = SIZES.find((s) => s >= need);
    return hit != null ? hit : null;
  }

  /* --- Kütle --- */

  function wireMass(state, wire) {
    const m = wireMassPerM(state, wire);
    if (!m.known) return { grams: 0, known: false };
    const lenM = (Number(wire.lengthMm) || 0) / 1000;
    return { grams: Math.round(m.gPerM * lenM * 100) / 100, known: true };
  }

  /* Demet parçaları: aynı iki varlık arasındaki kablolar tek parça sayılır. */
  function segmentSummary(state) {
    const groups = {};
    (state.wires || []).forEach((w) => {
      if (!w.endA || !w.endB) return;
      const ka = keyOf(w.endA), kb = keyOf(w.endB);
      if (ka === kb) return;
      const id = ka < kb ? ka + '|' + kb : kb + '|' + ka;
      if (!groups[id]) groups[id] = { id, a: ka < kb ? ka : kb, b: ka < kb ? kb : ka, wires: [], lengthMm: 0 };
      groups[id].wires.push(w);
      groups[id].lengthMm = Math.max(groups[id].lengthMm, Number(w.lengthMm) || 0);
    });

    return Object.values(groups).map((g) => {
      const od = bundleOD(state, g.wires);
      const gPerM = g.wires.reduce((a, w) => {
        const m = wireMassPerM(state, w);
        return a + (m.known ? m.gPerM : 0);
      }, 0);
      const refA = HSchema.findEntity(state, g.a.split(':')[0], g.a.slice(g.a.indexOf(':') + 1));
      const refB = HSchema.findEntity(state, g.b.split(':')[0], g.b.slice(g.b.indexOf(':') + 1));
      return {
        id: g.id,
        from: refA ? refA.refDes : '?',
        to: refB ? refB.refDes : '?',
        count: g.wires.length,
        lengthMm: g.lengthMm,
        odMm: od,
        sleeveSize: sleeveSizeFor(od),
        massPerMeter: Math.round(gPerM * 100) / 100,
        massGrams: Math.round(gPerM * (g.lengthMm / 1000) * 100) / 100
      };
    }).sort((a, b) => b.count - a.count);
  }

  /* Proje geneli ağırlık dökümü */
  function projectMass(state) {
    const out = {
      wires: 0, connectors: 0, contacts: 0, accessories: 0, sleeving: 0, total: 0,
      unknown: [], wireCount: 0, knownWireCount: 0
    };
    if (!state) return out;

    (state.wires || []).forEach((w) => {
      out.wireCount++;
      const m = wireMass(state, w);
      if (m.known) { out.wires += m.grams; out.knownWireCount++; }
      else {
        const lbl = (w.partNumber || HSchema.wireAwg(state, w) || '?');
        if (out.unknown.indexOf('Kablo: ' + lbl) < 0) out.unknown.push('Kablo: ' + lbl);
      }
    });

    /* Kılıf: parça bazında birim ağırlık × uzunluk */
    if (window.HWireSpec && HWireSpec.sleeveMassPerMeter) {
      (state.wires || []).forEach((w) => {
        if (!w.sleeveType || w.sleeveType === 'none') return;
        try {
          const g = HWireSpec.sleeveMassPerMeter(w.sleeveType);
          if (g != null) out.sleeving += g * ((Number(w.lengthMm) || 0) / 1000);
        } catch (e) { /* yoksay */ }
      });
    }

    /* Konektör / kontak / aksesuar kütlesi veritabanında yok — uydurulmaz. */
    if ((state.connectors || []).length) out.unknown.push('Konektör gövde kütleleri tanımlı değil');
    const contactCount = (state.connectors || []).reduce((a, c) =>
      a + HSchema.signalPins(c).filter((p) => HSchema.wiresAtPin(state, 'connector', c.id, p.id).length).length, 0);
    if (contactCount) out.unknown.push(contactCount + ' kontak kütlesi tanımlı değil');

    out.wires = Math.round(out.wires * 100) / 100;
    out.sleeving = Math.round(out.sleeving * 100) / 100;
    out.total = Math.round((out.wires + out.connectors + out.contacts + out.accessories + out.sleeving) * 100) / 100;
    return out;
  }

  function formatGrams(g) {
    if (g == null) return '—';
    return g >= 1000 ? (Math.round(g / 10) / 100) + ' kg' : (Math.round(g * 10) / 10) + ' g';
  }

  window.HMass = {
    PACKING, bundleOD, bundleODFromDiameters, sleeveSizeFor,
    wireOd, wireMassPerM, wireMass, segmentSummary, projectMass, formatGrams
  };
})();
