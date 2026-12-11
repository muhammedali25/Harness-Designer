/* Neutrik ve Amphenol RF ürün sayfalarındaki somut sipariş numaraları.
 * XLR yüzleri şematiktir. Koaksiyel kayıtlarda merkez kontak bir sinyal
 * konumu, dış iletken ise kabuk bağlantısı olarak modellenir. */
(function () {
  const sourceCheckedAt = '2026-11-29';

  function xlr(partNumber, pinCount, gender, source, note) {
    const contactGender = gender === 'socket' ? 'dişi' : 'erkek';
    return {
      id: 'neutrik-' + partNumber.toLowerCase(),
      name: 'XLR ' + pinCount + ' kontaklı ' + contactGender + ' kablo konektörü (' + partNumber + ')',
      family: 'Neutrik XX XLR ' + pinCount + ' kontak',
      category: 'audio',
      manufacturer: 'Neutrik',
      partNumber,
      partPattern: partNumber,
      symbol: 'xlr',
      faceLayout: 'circular',
      gender,
      mountType: 'plug',
      shell: {
        present: true, style: 'Mandallı XLR', material: 'Döküm çinko alaşımı',
        finish: 'Nikel', groundable: true
      },
      numbering: { scheme: 'numeric' },
      commonPinCounts: [pinCount],
      fixedPinCount: pinCount,
      ehsimStockNo: null,
      source,
      sourceCheckedAt,
      checkedFields: ['identity', 'manufacturer', 'partNumber', 'partPattern', 'commonPinCounts', 'fixedPinCount', 'gender', 'mountType'],
      verified: false,
      note: note + ' Yüz şematiktir. Üretim için kontak yerleşimini üretici çiziminden kontrol edin.'
    };
  }

  function coax({ partNumber, name, family, symbol, gender, mountType, material, finish, style, source, note }) {
    return {
      id: 'amphenol-rf-' + partNumber.toLowerCase(),
      name: name + ' (' + partNumber + ')',
      family,
      category: 'rf-coax',
      manufacturer: 'Amphenol RF',
      partNumber,
      partPattern: partNumber,
      symbol,
      faceLayout: 'coax',
      gender,
      mountType,
      shell: { present: true, style, material, finish, groundable: true },
      numbering: { scheme: 'custom', customLabels: ['C'] },
      commonPinCounts: [1],
      fixedPinCount: 1,
      ehsimStockNo: null,
      source,
      sourceCheckedAt,
      checkedFields: ['identity', 'manufacturer', 'partNumber', 'partPattern', 'commonPinCounts', 'fixedPinCount', 'gender', 'mountType'],
      verified: false,
      note: note + ' Merkez kontak C, dış iletken kabuk bağlantısıdır.'
    };
  }

  window.HLibraryBenchCatalog = [
    xlr('NC4MXX', 4, 'pin', 'https://www.neutrik.com/en/product/nc4mxx',
      'Lehim kontaklıdır. Üretici kontak başına 10 A ve 3,5–8,0 mm kablo dış çapı belirtir.'),
    xlr('NC5FXX', 5, 'socket', 'https://www.neutrik.com/en/product/nc5fxx',
      'Lehim kontaklıdır. Üretici kontak başına 7,5 A ve 3,5–8,0 mm kablo dış çapı belirtir.'),
    xlr('NC5MXX', 5, 'pin', 'https://www.neutrik.com/en/product/nc5mxx',
      'Lehim kontaklıdır. Üretici kontak başına 7,5 A ve 3,5–8,0 mm kablo dış çapı belirtir.'),
    xlr('NC6FXX', 6, 'socket', 'https://www.neutrik.com/en/product/nc6fxx',
      'Lehim kontaklıdır. Üretici kontak başına 7,5 A ve 3,5–8,0 mm kablo dış çapı belirtir.'),
    xlr('NC6MXX', 6, 'pin', 'https://www.neutrik.com/en/product/nc6mxx',
      'Lehim kontaklıdır. Üretici kontak başına 7,5 A ve 3,5–8,0 mm kablo dış çapı belirtir.'),
    coax({
      partNumber: '031-221-RFX', name: 'BNC 50 Ω dişi lehim kupalı panel prizi',
      family: 'Amphenol RF BNC 50 Ω', symbol: 'bnc', gender: 'socket', mountType: 'receptacle',
      material: 'Döküm çinko alaşımı', finish: 'Nikel', style: 'Bayonet kilitli BNC',
      source: 'https://www.amphenolrf.com/en-us/part/031-221-rfx/1986/',
      note: 'Önden panel montajlı düz priz. Merkez kontak lehim kupasıyla sonlandırılır.'
    }),
    coax({
      partNumber: '031-320', name: 'BNC 50 Ω erkek kıvırmalı kablo fişi',
      family: 'Amphenol RF BNC 50 Ω', symbol: 'bnc', gender: 'pin', mountType: 'plug',
      material: 'Pirinç', finish: 'Nikel', style: 'Bayonet kilitli BNC',
      source: 'https://www.amphenolrf.com/en-us/part/031-320/2046/',
      note: 'Düz kablo fişi. Üreticinin kablo listesinde RG-58 ve RG-141 bulunur. Merkez kontak ve yüksük kıvırmalıdır.'
    }),
    coax({
      partNumber: '112123', name: 'BNC 75 Ω erkek kıvırmalı kablo fişi',
      family: 'Amphenol RF BNC 75 Ω', symbol: 'bnc', gender: 'pin', mountType: 'plug',
      material: 'Pirinç', finish: 'Nikel', style: 'Bayonet kilitli BNC',
      source: 'https://www.amphenolrf.com/en-us/part/112123/371/',
      note: 'Düz kablo fişi. Üreticinin kablo listesinde RG-59 ve RG-62 bulunur. Merkez kontak ve yüksük kıvırmalıdır.'
    }),
    coax({
      partNumber: '132114', name: 'SMA 50 Ω erkek düz kablo fişi',
      family: 'Amphenol RF SMA 50 Ω', symbol: 'sma', gender: 'pin', mountType: 'plug',
      material: 'Pirinç', finish: 'Altın', style: 'Vidalı SMA',
      source: 'https://www.amphenolrf.com/en-us/part/132114/644/',
      note: 'Üreticinin kablo listesinde RG-174, RG-188 ve RG-316 bulunur. Merkez kontak lehimli, yüksük kıvırmalıdır.'
    })
  ];
})();
