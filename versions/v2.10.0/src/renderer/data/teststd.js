/* Harness Designer - Standart kablo takımı kabul testleri
 *
 * Kablo demeti (harness) kabul dokümanına giren MIL-STD-202G tabanlı test
 * paketi. Metinler ve limit değerleri şartname niteliğindedir; buradaki
 * ifadeler proje gerekliliği olarak VERİLDİĞİ ŞEKİLDE korunur, kelime
 * değişikliği yapılmaz.
 *
 * Bazı testler yalnızca tasarımda karşılığı varsa çizelgeye girer:
 *   - Dış ekran direnci  -> projede ekranlı kablo veya topraklanabilir gövde varsa
 *   - Sızdırmazlık       -> sızdırmaz konektör (toz kapağı / kavite tıpası) varsa
 * Diğer üçü her kablo takımı için geçerlidir.
 */
(function () {

  /* Metinler direktörlük tarafından verilen şartname ifadeleridir; olduğu gibi
   * kullanılır (yazım biçimi dâhil). */
  const STANDARD_TESTS = [
    {
      id: 'baglanti',
      name: 'BAĞLANTI TESTİ',
      standard: 'MIL-STD-202G',
      method: 'Metod 303',
      equipment: 'Mikro-ohmmetre / dört telli direnç ölçer',
      procedure:
        'MIL-STD-202G, METOD 303\'E GÖRE TEST EDİLDİĞİNDE AYNI TELE BAĞLI KONNEKTÖR ' +
        'PİNLERİ ARASINDAKİ DİRENÇ 1 OHM\'DAN DÜŞÜK OLMALIDIR.',
      expectedResult: 'R < 1 Ω',
      appliesTo: 'net',              // her bağlantı (net) için ayrı satır
      alwaysApplies: true
    },
    {
      id: 'dielektrik',
      name: 'DİELEKTRİK DAYANIM TESTİ',
      standard: 'MIL-STD-202G',
      method: 'Metod 301',
      equipment: 'Yüksek gerilim (Hi-Pot) test cihazı',
      procedure:
        'MIL-STD-202G, METOD 301, KABLODA BİRBİRİNDEN AYRIK HATLAR VE VARSA EKRAN ' +
        'ARASINDAKİ YÜKSEK GERİLİM DAYANIKLILIĞI 1000V DC DEĞERİNDE TEST EDİLECEKTİR.',
      expectedResult: '1000 V DC\'de atlama (breakdown) veya aşırı sızıntı akımı yok',
      appliesTo: 'harness',          // demet geneli, tek satır
      alwaysApplies: true
    },
    {
      id: 'izolasyon',
      name: 'İZOLASYON DİRENCİ TESTİ',
      standard: 'MIL-STD-202G',
      method: 'Metod 302, Test Koşulu B',
      equipment: 'Megommetre (500 V DC ± %10)',
      procedure:
        'MIL-STD-202G, METOD 302, KABLODA BİRBİRİNDEN AYRIK HATLAR VE VARSA EKRAN ' +
        'ARASINDAKİ İZOLASYON DİRENCİ TEST KOŞULU B (500V DC ± %10)\'YE GÖRE TEST ' +
        'EDİLDİĞİNDE ÖLÇÜLEN DEĞER 100 MEGAOHM\'DAN BÜYÜK OLACAKTIR.',
      expectedResult: 'R > 100 MΩ',
      appliesTo: 'harness',
      alwaysApplies: true
    },
    {
      id: 'dis-ekran',
      name: 'DIŞ EKRAN DİRENÇ ÖLÇÜMÜ',
      standard: '—',
      method: 'Mili-ohmmetre ile ölçüm',
      equipment: 'Mili-ohmmetre',
      procedure:
        'KABLONUN İKİ UCUNDAKİ KONNEKTÖRLER ÜZERİNDEN DIŞ EKRAN DİRENCİ MİLİOHMMETRE ' +
        'İLE ÖLÇÜLÜR. ÖLÇÜLEN DİRENÇ DEĞERİ 100 MİLİOHM\'DAN KÜÇÜK OLACAKTIR.',
      expectedResult: 'R < 100 mΩ',
      appliesTo: 'harness',
      alwaysApplies: false,
      /* Yalnızca ekranlı kablo ya da topraklanabilir gövde varsa uygulanır. */
      condition: function (state) { return hasShielding(state); },
      skipNote: 'Projede ekranlı kablo veya topraklanabilir konektör gövdesi tanımlı değil.'
    },
    {
      id: 'sizdirmazlik',
      name: 'SIZDIRMAZLIK TESTİ',
      standard: 'MIL-STD-202G',
      method: 'Metod 104A',
      equipment: 'Sızdırmazlık test düzeneği (HTR-IST-URG-006)',
      procedure:
        'MIL-STD-202G, METOD 104A, SIZDIRMAZLIK TESTİ KONNEKTÖR KAPAKLARI KAPALI İKEN ' +
        'YAPILACAKTIR. SIZDIRMAZLIK TESTİ HTR-IST-URG-006 İŞ TALİMATINA UYGUN OLARAK ' +
        'YAPILACAKTIR.',
      expectedResult: 'HTR-IST-URG-006 iş talimatındaki kabul kriterine uygun',
      appliesTo: 'harness',
      alwaysApplies: false,
      /* Yalnızca sızdırmaz konektör (toz kapağı, kavite tıpası, sızdırmaz kavite) varsa. */
      condition: function (state) { return hasSealedConnector(state); },
      skipNote: 'Projede toz kapağı / kavite tıpası tanımlı sızdırmaz konektör yok.'
    }
  ];

  /* ---------------- Uygulanabilirlik ---------------- */

  function hasShielding(state) {
    if (!state) return false;
    if ((state.wires || []).some((w) => w.shielded)) return true;
    return (state.connectors || []).some((c) => {
      if (!c.shell || !c.shell.present || !c.shell.groundable) return false;
      const sp = HSchema.shellPin(c);
      return !!(sp && HSchema.wiresAtPin(state, 'connector', c.id, sp.id).length);
    });
  }

  function hasSealedConnector(state) {
    if (!state) return false;
    return (state.connectors || []).some((c) => {
      const a = c.accessories || {};
      if (a.dustCover && a.dustCover.present) return true;
      if (a.grommet && a.grommet.present) return true;
      if (a.sealingPlug && Number(a.sealingPlug.qty) > 0) return true;
      return false;
    });
  }

  function applies(test, state) {
    if (test.alwaysApplies) return true;
    try { return !!(test.condition && test.condition(state)); } catch (e) { return false; }
  }

  /* Uygulanmayan testler ve gerekçeleri (dokümanda "kapsam dışı" olarak belirtilebilir) */
  function skipped(state) {
    return STANDARD_TESTS
      .filter((t) => !applies(t, state))
      .map((t) => ({ id: t.id, name: t.name, reason: t.skipNote || 'Tasarımda karşılığı yok.' }));
  }

  /* ---------------- Test planı satırları ---------------- */

  /* Standart paketi test planı satırlarına çevirir.
   * appliesTo === 'net' olan testler her bağlantı için ayrı satır üretir;
   * 'harness' olanlar demet geneli tek satırdır. */
  function buildRows(state) {
    const rows = [];
    STANDARD_TESTS.forEach((t) => {
      if (!applies(t, state)) return;

      if (t.appliesTo === 'net') {
        (state.wires || []).forEach((w) => {
          const label = HSchema.computeWireLabel(state, w);
          const a = HSchema.endpointInfo(state, w.endA);
          const b = HSchema.endpointInfo(state, w.endB);
          rows.push({
            autoKey: 'std:' + t.id + ':' + w.id,
            wireId: w.id,
            netLabel: label,
            testName: t.name + ' (' + t.standard + ' ' + t.method + ')',
            procedure: t.procedure + '  Ölçüm noktaları: ' + a.label + ' ↔ ' + b.label + '.',
            equipment: t.equipment,
            expectedResult: t.expectedResult
          });
        });
        return;
      }

      rows.push({
        autoKey: 'std:' + t.id,
        wireId: null,
        netLabel: 'GENEL / TÜM KABLO TAKIMI',
        testName: t.name + (t.standard !== '—' ? ' (' + t.standard + ' ' + t.method + ')' : ''),
        procedure: t.procedure,
        equipment: t.equipment,
        expectedResult: t.expectedResult
      });
    });
    return rows;
  }

  function byId(id) {
    return STANDARD_TESTS.find((t) => t.id === id) || null;
  }

  window.HTestStd = {
    STANDARD_TESTS, buildRows, applies, skipped, byId,
    hasShielding, hasSealedConnector
  };
})();
