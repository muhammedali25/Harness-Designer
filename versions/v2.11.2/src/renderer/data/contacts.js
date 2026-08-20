/* Harness Designer - Kontak (crimp) ve kıvırma aleti veritabanı
 *
 * MIL-DTL-38999 / MIL-DTL-26482 ailesinde kullanılan M39029 kontakları ve
 * M22520 kıvırma aletleri için REFERANS değerlerdir. Akım değerleri
 * MIL-STD-1560'a göre serbest havada tek kontak içindir.
 *
 * UYARI: Bu tablo tasarım kolaylığı için sunulan bir başlangıç referansıdır.
 * Nihai parça numarası, alet ve pozisyoner seçimi her zaman konektör
 * üreticisinin ilgili veri sayfasından doğrulanmalıdır.
 */
(function () {
  const CONTACTS = [
    {
      size: '23', awgMin: 28, awgMax: 24, currentA: 3,
      pinPN: 'M39029/58-359', socketPN: 'M39029/56-347',
      tool: 'M22520/2-01', positioner: 'M22520/2-06',
      note: 'Yüksek yoğunluklu Micro-D / minyatür dairesel'
    },
    {
      size: '22D', awgMin: 28, awgMax: 22, currentA: 5,
      pinPN: 'M39029/58-360', socketPN: 'M39029/56-348',
      tool: 'M22520/2-01', positioner: 'M22520/2-08',
      note: 'D38999 standart sinyal kontağı'
    },
    {
      size: '20', awgMin: 24, awgMax: 20, currentA: 7.5,
      pinPN: 'M39029/58-363', socketPN: 'M39029/56-351',
      tool: 'M22520/1-01', positioner: 'M22520/1-02',
      note: 'Genel amaçlı sinyal / düşük güç'
    },
    {
      size: '16', awgMin: 20, awgMax: 16, currentA: 13,
      pinPN: 'M39029/58-364', socketPN: 'M39029/56-352',
      tool: 'M22520/1-01', positioner: 'M22520/1-04',
      note: 'Güç hattı'
    },
    {
      size: '12', awgMin: 14, awgMax: 12, currentA: 23,
      pinPN: 'M39029/58-365', socketPN: 'M39029/56-353',
      tool: 'M22520/1-01', positioner: 'M22520/1-05',
      note: 'Yüksek akım'
    },
    {
      size: '8', awgMin: 10, awgMax: 8, currentA: 46,
      pinPN: 'M39029/58-366', socketPN: 'M39029/56-354',
      tool: 'M22520/23-01', positioner: 'M22520/23-02',
      note: 'Ana güç besleme'
    },
    {
      size: '4', awgMin: 6, awgMax: 4, currentA: 80,
      pinPN: 'M39029/90-529', socketPN: 'M39029/90-530',
      tool: 'M22520/23-01', positioner: 'M22520/23-04',
      note: 'Ağır güç'
    },
    {
      size: '0', awgMin: 2, awgMax: 0, currentA: 150,
      pinPN: '—', socketPN: '—',
      tool: 'Hidrolik / pnömatik pres', positioner: '—',
      note: 'Baraya yakın kesitler; üretici verisi zorunlu'
    }
  ];

  const BY_SIZE = {};
  CONTACTS.forEach((c) => { BY_SIZE[c.size] = c; });

  const SIZES = CONTACTS.map((c) => c.size);

  function info(size) {
    return BY_SIZE[String(size || '').toUpperCase()] || null;
  }

  /* AWG değerinde küçük sayı = kalın kablo. awgMin kalın uçtur. */
  function fitsAwg(contact, awg) {
    const n = Number(awg);
    if (!isFinite(n)) return false;
    return n >= contact.awgMax && n <= contact.awgMin;
  }

  /* Verilen AWG için uygun kontak boyutları (en küçükten büyüğe). */
  function sizesForAwg(awg) {
    return CONTACTS.filter((c) => fitsAwg(c, awg));
  }

  /* Verilen AWG için önerilen (en küçük uygun) kontak boyutu. */
  function suggestSize(awg) {
    const list = sizesForAwg(awg);
    return list.length ? list[0].size : null;
  }

  /* Kontak boyutu ile AWG uyumlu mu? */
  function isCompatible(size, awg) {
    const c = info(size);
    if (!c) return null;          // bilinmeyen boyut -> karar verilemez
    return fitsAwg(c, awg);
  }

  function awgRangeLabel(size) {
    const c = info(size);
    if (!c) return '';
    return c.awgMax === c.awgMin ? ('AWG ' + c.awgMin) : ('AWG ' + c.awgMin + '–' + c.awgMax);
  }

  /* Cinsiyete göre kontak parça numarası */
  function partNumberFor(size, contactType) {
    const c = info(size);
    if (!c) return '';
    return contactType === 'socket' ? c.socketPN : c.pinPN;
  }

  function toolFor(size) {
    const c = info(size);
    if (!c) return { tool: '', positioner: '' };
    return { tool: c.tool, positioner: c.positioner };
  }

  function currentFor(size) {
    const c = info(size);
    return c ? c.currentA : null;
  }

  window.HContacts = {
    CONTACTS, SIZES, info, sizesForAwg, suggestSize, isCompatible,
    awgRangeLabel, partNumberFor, toolFor, currentFor, fitsAwg
  };
})();
