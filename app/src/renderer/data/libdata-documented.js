/* Çevrimdışı üretici kayıtları. Kaynaklar parça bazında saklanır.
 * checkedFields, üretici kaynağıyla karşılaştırılan alanları belirtir.
 * verified uygulamadaki ayrı kurum onayıdır. */
(function () {
  const checkedAt = '2026-11-29';
  const deutschSource = 'https://www.te.com/content/dam/te-com/documents/industrial-and-commercial-transportation/global/dt-inline-catalog.pdf';
  const supersealSource = 'https://www.te.com/content/dam/te-com/documents/automotive/global/1654292-2%20AMP-SUPERSEAL-1-5.pdf';

  const deutsch = [
    [2, 'DT06-2S', 'DT04-2P'],
    [3, 'DT06-3S', 'DT04-3P'],
    [4, 'DT06-4S', 'DT04-4P'],
    [6, 'DT06-6S', 'DT04-6P'],
    [8, 'DT06-08SA', 'DT04-08PA', 'A'],
    [12, 'DT06-12SA', 'DT04-12PA', 'A']
  ];
  const superseal = [
    [1, '282079-2', '282103-1'],
    [2, '282080-1', '282104-1'],
    [3, '282087-1', '282105-1'],
    [4, '282088-1', '282106-1'],
    [5, '282089-1', '282107-1'],
    [6, '282090-1', '282108-1']
  ];

  const connectors = [];
  const matingPairs = {};
  function addHousingPairs(rows, family, source, isSuperseal) {
    for (const [count, socketPN, pinPN, key = ''] of rows) {
      const housing = (partNumber, gender) => ({
        id: 'te-' + partNumber.toLowerCase(),
        name: partNumber + ' · ' + (gender === 'socket' ? 'Soket kontaklı fiş gövdesi' : 'Pim kontaklı karşı gövde'),
        family, manufacturer: 'TE Connectivity', category: 'rect-crimp',
        partNumber, partPattern: partNumber, symbol: 'rect-housing', gender, mountType: 'inline',
        faceLayout: count === 1 ? 'round-single' : (isSuperseal || count === 2 ? 'row' : 'grid-2'),
        shell: { present: false, groundable: false, keying: key },
        numbering: { scheme: 'numeric', order: 'row' },
        fixedPinCount: count, commonPinCounts: [count],
        ...(isSuperseal && count >= 2 ? { pitchMm: 6 } : {}),
        defaultBoot: 'none', defaultBackshell: 'none',
        source, sourceCheckedAt: checkedAt, verified: false,
        checkedFields: ['partNumber', 'fixedPinCount', 'gender', 'faceLayout']
          .concat(key ? ['shell.keying'] : [], isSuperseal && count >= 2 ? ['pitchMm'] : []),
        note: (isSuperseal ? 'AMP SUPERSEAL 1.5 telden tele gövde. Kontak ve tel contası ayrı seçilir. '
          : 'DEUTSCH DT telden tele gövde. Boyut 16 kontak ve ikincil kilit ayrı seçilir. ') +
          'Yüz çiziminde sıra sayısı gösterilir. Pinlerin kesin konumu için üretici çizimine bakın.'
      });
      const socket = housing(socketPN, 'socket');
      const pin = housing(pinPN, 'pin');
      connectors.push(socket, pin);
      matingPairs[socket.id] = pin.id;
      matingPairs[pin.id] = socket.id;
    }
  }
  addHousingPairs(deutsch, 'Deutsch DT', deutschSource, false);
  addHousingPairs(superseal, 'AMP SUPERSEAL 1.5', supersealSource, true);

  const terminalGuide = 'https://www.te.com/content/dam/te-com/documents/appliances/global/terminal-and-splices-sample-kit.pdf';
  const terminals = [
    ['320572', 'ring', 'PIDG Halka Pabuç', '22–16'],
    ['320569', 'ring', 'PIDG Halka Pabuç', '12–10'],
    ['324043', 'ring', 'Halka Pabuç', '8'],
    ['320665', 'spade', 'PLASTI-GRIP Çatal Pabuç', '22–16'],
    ['322249', 'spade', 'PLASTI-GRIP Çatal Pabuç', '22–16'],
    ['640907-1', 'faston-f', 'PIDG Dişi Faston', '12–10'],
    ['640919-1', 'faston-f', 'PIDG Dişi Faston', '16–14'],
    ['320559', 'butt', 'PIDG Düz Ek Manşonu', '22–16', 'https://www.te.com/en/product-320559.html'],
    ['320562', 'butt', 'PIDG Düz Ek Manşonu', '16–14'],
    ['53550-1', 'butt', 'PIDG Düz Ek Manşonu', '12–10']
  ].map(([partNumber, terminalType, family, awgRange, source = terminalGuide]) => ({
    id: 'te-' + partNumber, name: family + ' · ' + partNumber,
    family, manufacturer: 'TE Connectivity', partNumber, terminalType, awgRange,
    symbol: { ring: 'ring-terminal', spade: 'spade-terminal', 'faston-f': 'faston-female', butt: 'butt-splice' }[terminalType],
    source, sourceCheckedAt: checkedAt, checkedFields: ['partNumber', 'terminalType', 'awgRange'],
    verified: false,
    note: 'Üretici kılavuzundaki iletken aralığı: ' + awgRange + ' AWG. ' +
      'Saplama veya bıçak ölçüsü ve kıvırma aleti, montajdan önce parça çiziminden doğrulanmalıdır.'
  }));

  const rs485Colors = ['BU', 'OG', 'GN', 'BN'].map(code => ['WH/' + code, code + '/WH']);
  const cableRows = [
    ['9841', 'RS-485', '24', 5.89, 120, 'both', rs485Colors.slice(0, 1)],
    ['9842', 'RS-485', '24', 8.64, 120, 'both', rs485Colors.slice(0, 2)],
    ['9843', 'RS-485', '24', 9.14, 120, 'both', rs485Colors.slice(0, 3)],
    ['9844', 'RS-485', '24', 9.91, 120, 'both', rs485Colors],
    ['8760', 'Enstrümantasyon', '18', 5.64, null, 'foil', [['BK', '']]],
    ['8761', 'Enstrümantasyon', '22', 4.45, 64, 'foil', [['BK', '']],
      'https://www.belden.com/products/cable/electronic-wire-cable/multi-pair-cable/8761'],
    ['8761MN', 'Enstrümantasyon', '22', 3.429, null, 'foil', [['BK', 'WH']],
      'https://www.belden.com/products/cable/electronic-wire-cable/multi-pair-cable/8761mn']
  ];
  const cables = cableRows.map(([partNumber, family, awg, odMm, impedanceOhm, shieldType, colors, productSource]) => {
    const pairs = colors.map((_, index) => ({
      id: 'P' + (index + 1), tr: 'Çift ' + (index + 1),
      conductors: [String(index * 2 + 1), String(index * 2 + 2)]
    }));
    const conductors = colors.flatMap((pair, index) => pair.map((value, offset) => {
      const [base, stripe = ''] = value.split('/');
      return { num: pairs[index].conductors[offset], pair: pairs[index].id, color: { base, stripe } };
    }));
    return {
      id: 'belden-' + partNumber.toLowerCase(), name: 'Belden ' + partNumber + ' · ' + family + ' · ' + pairs.length + ' çift',
      manufacturer: 'Belden', manufacturerExamples: ['Belden'], category: 'data',
      partNumber, partPattern: partNumber,
      conductorCount: conductors.length, conductors, pairs, awg, odMm, impedanceOhm,
      jacketMaterial: 'PVC', jacketColor: '', shielded: true, shieldType, twisted: true,
      schemaType: pairs.length === 1 ? 'stp' : 'shielded-multicore',
      source: productSource || 'https://catalog.belden.com/techdata/EN/' + partNumber + '_techdata.pdf',
      sourceCheckedAt: checkedAt, verified: false,
      checkedFields: ['partNumber', 'conductorCount', 'conductors', 'awg', 'odMm', 'shieldType']
        .concat(impedanceOhm === null ? [] : ['impedanceOhm']),
      note: (shieldType === 'both' ? 'Genel ekran folyo ve örgüdür. ' :
        (partNumber === '8761MN' ? 'Çiftin izolasyon renkleri siyah ve beyazdır. ' : 'Çiftin izolasyon renkleri siyah ve şeffaftır. ')) +
        'Drenaj teli sinyal damarı sayısına dahil edilmez. Numara temel kabloyu belirtir. Rulo ve renk eki siparişte ayrıca seçilir.'
    };
  });

  window.HLibraryDocumented = { connectors, terminals, cables, matingPairs };
})();
