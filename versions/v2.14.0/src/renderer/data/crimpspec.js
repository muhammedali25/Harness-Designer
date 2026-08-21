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
  /* AWG -> asgari çekme kuvveti. lbf birimindeki referans değer, N karşılığıyla.
   *
   * DAYANAK: MIL-T-7928 / SAE AS7928 ailesinin ve IPC/WHMA-A-620'nin yaygın
   * olarak alıntılanan asgari kopma yükü tablosu.
   *
   * FİZİKSEL TUTARLILIK KURALI: liste AWG numarası BÜYÜKTEN KÜÇÜĞE sıralıdır ve
   * kuvvet bu yönde ARTAR (AWG numarası büyüdükçe tel incelir, kopma yükü düşer).
   * Bu yön tests/libdata-contacts-test.js tarafından bekçilenir; tersine yazılmış
   * bir satır, kabul edilemez bir kıvırmayı tezgâhta "geçti" göstereceği için
   * sessiz ve tehlikeli bir kırılmadır.
   *
   * NEDEN EKSİK: AWG 6 / 4 / 2 / 1 / 0 satırları BİLEREK yoktur. Bu kesitlerde
   * kopma yükü kontak ve kıvırma yöntemine (el aleti değil hidrolik pres) göre
   * belirgin biçimde ayrışır ve tek bir referans değer verilemez; doğrulanmamış
   * bir sayı yazmaktansa pullForce() null döndürüp ui/crimp.js'in '—' yazması
   * tercih edilmiştir. Bu satırlar üretici/şartname verisinden doldurulmalıdır. */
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
   * Kesin değer kontak veri sayfasındaki "wire strip length" alanından gelir.
   *
   * KAPSAM: data/contacts.js içindeki 8 kontak boyutunun tamamı burada karşılığını
   * bulur. Tabloda olmayan bir boyut için stripLength() null döner ve tezgâh
   * çizelgesinde '—' çıkar — bu KASITLIDIR: yanlış bir soyma boyu, ya yalıtımı
   * kıvırma namlusuna sokar ya da çıplak iletkeni namlu dışında bırakır; ikisi de
   * IPC/WHMA-A-620 Sınıf 3'te ret sebebidir. Yeni bir kontak boyutu eklendiğinde
   * soyma boyu üretici veri sayfasından okunup buraya yazılmalıdır. */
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

  /* ---------------------------------------------------------------------
   * KIVIRMA ALETİ SEÇİM ÇİZELGESİ  (gövde + pozisyoner + seçici ayarı)
   *
   * Tezgâhta bir kıvırma üç bilgiyle yapılır: alet GÖVDESİ, POZİSYONER ve
   * aletin SEÇİCİ AYARI (selector setting). İlk ikisi kontak boyutuna bağlıdır
   * ve data/contacts.js'ten okunur — burada KOPYALANMAZ, çünkü iki yerde duran
   * bir alet numarası er ya da geç birbirinden ayrışır ve hangisinin doğru
   * olduğu tezgâhta anlaşılmaz.
   *
   * SEÇİCİ AYARI BİLEREK null'dır: ayar yalnızca kontak boyutuna değil, kıvrılan
   * telin kesitine, telcik sayısına ve aletin kalibrasyon durumuna göre değişir;
   * alet/kontak veri sayfasından okunur. Uydurulmuş bir ayar numarası, ölçüsü
   * tutmayan ve çekme testinde kopan bir kıvırma demektir. Bu yüzden çizelge
   * ayarı boş bırakır ve operatöre AÇIKÇA nereden okuyacağını söyler.
   * ------------------------------------------------------------------- */
  const SELECTOR_SETTING_NOTE =
    'Seçici (selector) ayarı bu tabloda VERİLMEZ. Ayar, alet veri sayfasındaki ' +
    'kontak boyutu + tel kesiti satırından okunur ve her alet değişiminde ilk parça ' +
    'onayı (çekme testi + gözle muayene) ile teyit edilir.';

  /* Bir kontak boyutu için tezgâh satırı. contacts.js yüklü değilse null döner
   * (bu dosya tek başına da yüklenebilmelidir). */
  function toolSelection(contactSize) {
    const HC = (typeof window !== 'undefined') ? window.HContacts : null;
    if (!HC || !HC.info) return null;
    const c = HC.info(contactSize);
    if (!c) return null;
    const t = HC.toolFor(c.size);
    return {
      size: c.size,
      tool: t.tool || null,
      positioner: t.positioner || null,
      selectorSetting: null,              // bkz. SELECTOR_SETTING_NOTE
      stripLength: stripLength(c.size),
      verified: !!c.verified,
      note: SELECTOR_SETTING_NOTE
    };
  }

  /* Tüm boyutlar için çizelge. Kaynak tek: data/contacts.js sıralaması. */
  function toolSelectionTable() {
    const HC = (typeof window !== 'undefined') ? window.HContacts : null;
    if (!HC || !HC.SIZES) return [];
    return HC.SIZES.map(toolSelection).filter((r) => !!r);
  }

  /* ---------------------------------------------------------------------
   * GÖZLE MUAYENE MADDELERİ  —  IPC/WHMA-A-620 Sınıf 3 (askeri/uzay)
   *
   * Burada SAYISAL bir kabul sınırı yoktur ve bilinçli olarak konulmamıştır:
   * A-620'nin sayısal sınırları (çan ağzı ölçüsü, izin verilen telcik hasarı,
   * kıvırma yüksekliği toleransı) revizyona ve kontak ailesine göre değişir.
   * Maddeler NİTELİKSEL yazılmıştır; sayısal sınır, projenin geçerli A-620
   * revizyonundan ve kontak veri sayfasından alınır.
   * ------------------------------------------------------------------- */
  const INSPECTION = [
    { id: 'strand-containment', tr: 'Telciklerin tamamı iletken kıvırma namlusunun içinde; namlu dışında kalmış tek telcik bile ret sebebidir.', ref: 'IPC/WHMA-A-620 Sınıf 3', limit: null },
    { id: 'bell-mouth', tr: 'Namlunun tel giriş ucunda çan ağzı (bell mouth) görülebilir olmalı; keskin kenar teli zamanla keser.', ref: 'IPC/WHMA-A-620 Sınıf 3', limit: null },
    { id: 'inspection-hole', tr: 'Muayene deliği olan kontaklarda iletken delikten GÖRÜLMELİ, ancak deliği aşıp ilerlememelidir.', ref: 'IPC/WHMA-A-620 Sınıf 3', limit: null },
    { id: 'insulation-crimp', tr: 'Yalıtım kıvırması yalıtımı kavramalı; yalıtımı delmemeli ve iletkene basmamalıdır.', ref: 'IPC/WHMA-A-620 Sınıf 3', limit: null },
    { id: 'strand-damage', tr: 'Kesilmiş, çentiklenmiş veya kopmuş telcik bulunmamalı (soyma hatası buradan yakalanır).', ref: 'IPC/WHMA-A-620 Sınıf 3', limit: null },
    { id: 'contact-deformity', tr: 'Kıvırma sonrası kontak gövdesi ve çiftleşme (mating) ucu deforme, eğri veya çapaklı olmamalı.', ref: 'IPC/WHMA-A-620 Sınıf 3', limit: null },
    { id: 'indent-symmetry', tr: '4 çeneli aletle yapılan kıvırmada dört iz de mevcut ve birbirine benzer derinlikte olmalı; eksik iz alet/pozisyoner hatasıdır.', ref: 'IPC/WHMA-A-620 Sınıf 3', limit: null },
    { id: 'conductor-visibility', tr: 'İletken kıvırması ile yalıtım arasında iletken görünür olmalı; yalıtım iletken namlusuna girmemelidir.', ref: 'IPC/WHMA-A-620 Sınıf 3', limit: null }
  ];

  /* Bir kıvırma işlemi için kabul kriteri özeti */
  function acceptance(awg, contactSize) {
    return {
      pullForce: pullForce(awg),
      pullForceLabel: pullForceLabel(awg),
      stripLength: stripLength(contactSize),
      stripLengthLabel: stripLengthLabel(contactSize),
      visual: 'Tel telciklerinin tamamı kıvırma namlusunda, yalıtım kıvırma bölgesinde ' +
        'yalıtım kavranmış, iletken kıvırmasında telcik dışarıda kalmamış olmalı (IPC/WHMA-A-620 Sınıf 3).',
      heightMethod: CRIMP_HEIGHT_METHOD,
      /* --- ek alanlar (mevcut alanlar değiştirilmedi) --- */
      inspection: INSPECTION,
      tool: toolSelection(contactSize),
      selectorSettingNote: SELECTOR_SETTING_NOTE
    };
  }

  window.HCrimpSpec = {
    PULL_FORCE, STRIP_LENGTH, CRIMP_HEIGHT_METHOD, LBF_TO_N,
    INSPECTION, SELECTOR_SETTING_NOTE,
    pullForce, pullForceLabel, stripLength, stripLengthLabel, acceptance,
    toolSelection, toolSelectionTable
  };
})();
