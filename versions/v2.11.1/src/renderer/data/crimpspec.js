/* Harness Designer - Kıvırma (crimp) kalite değerleri
 *
 * Kıvrılmış bir bağlantının kabul kriterleri: minimum çekme kuvveti (pull /
 * tensile test) ve kıvırma yüksekliği kontrolü.
 *
 * UYARI: Buradaki değerler IPC/WHMA-A-620 ve MIL-T-7928 ailesinde yaygın olarak
 * kullanılan REFERANS asgari çekme kuvvetleridir. Nihai kabul kriteri her zaman
 * kontak üreticisinin veri sayfasından ve projenin geçerli kalite şartnamesinden
 * doğrulanmalıdır. Kıvırma yüksekliği kontak/alet çiftine özgüdür; genel bir
 * tablo verilemez, bu yüzden burada değer değil YÖNTEM tanımlanır.
 */
(function () {
  /* AWG -> asgari çekme kuvveti. lbf birimindeki referans değer, N karşılığıyla. */
  const PULL_FORCE = [
    { awg: '32', lbf: 0.5 },
    { awg: '30', lbf: 1.5 },
    { awg: '28', lbf: 3 },
    { awg: '26', lbf: 5 },
    { awg: '24', lbf: 8 },
    { awg: '22', lbf: 13 },
    { awg: '20', lbf: 19 },
    { awg: '18', lbf: 38 },
    { awg: '16', lbf: 50 },
    { awg: '14', lbf: 70 },
    { awg: '12', lbf: 110 },
    { awg: '10', lbf: 150 },
    { awg: '8', lbf: 225 }
  ];

  const BY_AWG = {};
  PULL_FORCE.forEach((r) => { BY_AWG[r.awg] = r; });

  const LBF_TO_N = 4.4482;

  function pullForce(awg) {
    const r = BY_AWG[String(awg)];
    if (!r) return null;
    return { lbf: r.lbf, newton: Math.round(r.lbf * LBF_TO_N * 10) / 10 };
  }

  function pullForceLabel(awg) {
    const p = pullForce(awg);
    if (!p) return '—';
    return p.lbf + ' lbf  (' + p.newton + ' N)';
  }

  /* Soyma boyu önerisi: kontak boyutuna göre tipik aralık (mm).
   * Kesin değer kontak veri sayfasındaki "wire strip length" alanından gelir. */
  const STRIP_LENGTH = {
    '23': [3.2, 4.0],
    '22D': [3.8, 4.8],
    '20': [4.4, 5.6],
    '16': [5.6, 7.1],
    '12': [7.1, 9.5],
    '8': [9.5, 12.7],
    '4': [12.7, 16.0],
    '0': [16.0, 22.0]
  };

  function stripLength(contactSize) {
    const r = STRIP_LENGTH[String(contactSize || '').toUpperCase()];
    if (!r) return null;
    return { min: r[0], max: r[1], nominal: Math.round((r[0] + r[1]) / 2 * 10) / 10 };
  }

  function stripLengthLabel(contactSize) {
    const s = stripLength(contactSize);
    return s ? (s.min + '–' + s.max + ' mm') : '—';
  }

  /* Kıvırma yüksekliği kontak + alet çiftine özgüdür; sayısal tablo verilmez,
   * uygulanacak yöntem tanımlanır. */
  const CRIMP_HEIGHT_METHOD =
    'Kıvırma yüksekliği, kontak ve alet çiftine özgüdür. Üretim öncesi ilk parça ' +
    'onayında mikrometre ile ölçülüp alet veri sayfasındaki aralıkla karşılaştırılır; ' +
    'her vardiya başında ve alet değişiminde tekrarlanır.';

  /* Bir kıvırma işlemi için kabul kriteri özeti */
  function acceptance(awg, contactSize) {
    return {
      pullForce: pullForce(awg),
      pullForceLabel: pullForceLabel(awg),
      stripLength: stripLength(contactSize),
      stripLengthLabel: stripLengthLabel(contactSize),
      visual: 'Tel telciklerinin tamamı kıvırma namlusunda, yalıtım kıvırma bölgesinde ' +
        'yalıtım kavranmış, iletken kıvırmasında telcik dışarıda kalmamış olmalı (IPC/WHMA-A-620 Sınıf 3).',
      heightMethod: CRIMP_HEIGHT_METHOD
    };
  }

  window.HCrimpSpec = {
    PULL_FORCE, STRIP_LENGTH, CRIMP_HEIGHT_METHOD, LBF_TO_N,
    pullForce, pullForceLabel, stripLength, stripLengthLabel, acceptance
  };
})();
