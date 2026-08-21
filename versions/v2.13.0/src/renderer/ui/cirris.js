/* Harness Designer - Cirris Test sayfası
 *
 * Hesabın tamamı core/cirris.js içindedir (DOM'suz, saf mantık). Bu dosya
 * yalnızca gösterir ve parametre alanlarını yönetir.
 *
 * ============ NE NEREDE SAKLANIR? ============
 *
 * (1) HESAP PARAMETRELERİ ve ADAPTÖR NOKTA SAYISI → localStorage.
 * Kontak direnci payı, ölçüm/imalat payı, örgü düzeltmesi, ölçüm sıcaklığı ve
 * bir adaptör plakasının nokta sayısı KULLANICI / TESİS TERCİHİDİR, proje
 * verisi DEĞİLDİR:
 *   - Kullanılan test cihazına, adaptör takımına ve ölçüm ortamına bağlıdır;
 *     aynı proje dosyası başka bir tesiste başka değerlerle sınanır.
 *   - Çizimin, BOM'un veya PDF'in içeriğini değiştirmezler; yalnızca bu
 *     sayfadaki öneri sayısını etkilerler.
 *   - Değişmeleri projeyi "kaydedilmemiş" duruma düşürmemelidir.
 * Bu yüzden localStorage'da tutulurlar (core/theme.js ve blok şema görünüm
 * anahtarlarıyla aynı kalıp).
 *
 * (2) ADAPTÖR / TEST NOKTASI HARİTASI ve BİLEŞEN TEST PARAMETRELERİ → PROJE.
 * Bunlar bilinçli olarak ZIT karardır ve projenin içinde durur
 * (`connector.testAdapter`, `component.test`):
 *   - Harita bu kablajın KENDİ pinlerine atıf yapar; başka projede hiçbir
 *     anlamı yoktur. Parametreler ise her projede aynı anlamı taşır.
 *   - Harita bir sayı önerisi değil ADRES TABLOSUDUR: değişmesi test
 *     programının hangi teli ölçtüğünü değiştirir. Projeyi "kaydedilmemiş"
 *     yapması DOĞRUDUR — bu yüzden düzenlemeler onEdit ile geçmişe yazılır.
 *   - Test programı çizimin yanında yürüyen kontrollü bir belgedir. Harita
 *     localStorage'da dursaydı makine değişiminde sessizce kaybolur, AYNI
 *     resim numarası için BAŞKA bir test programı üretilirdi.
 * Ayrımın sınırı şudur: KABLAJA ait olan projede, TEZGÂHA ait olan tercihte
 * durur. Adaptörün kaç noktası olduğu tezgâha aittir, hangi pinin hangi
 * noktaya bağlandığı kablaja.
 *
 * Şema alanlarını başka bir ajan ekliyor; bu dosya alanları core/cirris.js
 * üzerinden SAVUNMACI okur (alan yoksa varsayılan üretilir) ve yazarken
 * gerekirse çalışma anında oluşturur (HCirris.ensureAdapter / setPoint /
 * setComponentTest). core/schema.js'e dokunulmaz.
 *
 * ============ CİHAZA DOSYA DIŞA AKTARIMI YOK ============
 * Cirris'e program dosyası üretmek, hedef cihazın ve yazılım sürümünün içe
 * aktarma biçimini bilmeyi gerektirir. Kullanıcı bunu henüz bildirmedi;
 * biçimi varsaymak projenin "uydurma veri yok" kuralına aykırı olurdu.
 * Bu turda yalnızca CSV verilir, cihaza elle girilmek üzere.
 *
 * ============ ÇIKTININ ÖNÜNDEKİ İKİ FARKLI ŞEY ============
 * CSV düğmesine basıldığında sırayla iki şey çalışır ve ikisi FARKLI işler
 * görür — biri diğerinin yerine geçmez:
 *
 *   KAPI (core/exportgate.js — HExportGate.checkCirris) ENGELLER. Tasarım
 *   ölçülemez ya da hatalıysa dosya HİÇ ÜRETİLMEZ; çıkış yolu düzeltmektir.
 *   BETA AFİŞİ / ONAYI ise CAYDIRIR. Tasarım geçerli olsa bile bu özelliğin
 *   çıktısı doğrulanmamıştır ve kullanıcı bunu bilerek almalıdır.
 *
 * Kapı ÖNCE gelir: bozuk bir tasarım için "beta olduğunu kabul ediyorum" diye
 * sormanın anlamı yoktur, onaylasa bile ortada indirilmeye değer dosya yoktur.
 *
 * ============ BETA İŞARETLEMESİ — NEDEN ÜÇ AYRI YERDE? ============
 *
 * Bu sayfanın çıktısı bir TEST PROGRAMIDIR. Yanlış bir test programının
 * maliyeti, yanlış bir çizimin maliyetinden farklıdır: çizim hatası imalatta
 * göze çarpar, test programı hatası ise hatalı kablajı "GEÇTİ" diye ONAYLAR
 * ve demet doğrulanmış sayılarak sahaya çıkar. Sessiz kalan tek hata türü
 * budur, bu yüzden uyarı tek bir yerde durmaz — çıktının geçtiği HER kapıda
 * tekrarlanır:
 *
 *   (1) SAYFA AFİŞİ (`betaBanner`) — sayfanın en üstünde, süzgeçten ve
 *       tablolardan bağımsız, her koşulda. Kullanıcı sayfaya bakarken görür.
 *   (2) İNDİRME ONAYI (`confirmBeta`) — dosya üretilmeden önce açık bir
 *       onay. Afiş pasiftir, göz onu bir süre sonra görmez olur; onay ise
 *       kullanıcıyı kararın içine sokar ve "görmedim" savunmasını kaldırır.
 *   (3) DOSYANIN İÇİ + DOSYA ADI (`toCsv`, `csvFileName`) — EN ÖNEMLİSİ.
 *       Dosya USB'ye kopyalanıp tezgâha götürüldüğünde ekrandaki afiş onunla
 *       BİRLİKTE GELMEZ. Dosyayı tezgâhta açan operatör bu sayfayı hiç
 *       görmemiş olabilir. Uyarı dosyanın kendisine yazılmazsa, çıktının
 *       BETA olduğu bilgisi dosya bilgisayardan çıkar çıkmaz kaybolur.
 *
 * Metin TEK KAYNAKTAN gelir (aşağıdaki `BETA` sabiti) ve üç yol da onu
 * kullanır. Ayrı ayrı yazılsaydı biri güncellenip diğerleri unutulurdu;
 * o durumda dosyadaki uyarı ekrandakinden daha zayıf kalabilirdi.
 *
 * CSV'YE NİÇİN YORUM SATIRI OLARAK YAZILABİLDİ (biçim araştırması)
 *   Bu CSV bir CİHAZ GİRDİ DOSYASI DEĞİLDİR — bkz. yukarıdaki başlık ve
 *   core/cirris.js'in kendi uyarı bloğu: cihaza program dosyası üretilmiyor.
 *   Dosya, Türkçe Excel yerel ayarı için üretilen bir İNSAN RAPORUDUR
 *   (BOM + ';' ayraç + CRLF, ui/testplan.js ve ui/bom.js ile aynı kalıp) ve
 *   `toCsv` ZATEN dosyanın başında '# ' ile başlayan parametre satırları
 *   yazmaktadır. Yani serbest yorum satırı bu biçimin var olan bir parçasıdır;
 *   uyarıyı başa eklemek hiçbir ayrıştırıcıyı bozmaz.
 *   Cihazın içe aktarma biçimi bilinseydi bu güvenli OLMAYABİLİRDİ; o gün
 *   geldiğinde (cihaz/sürüm bildirilip gerçek dosya çıktısı eklendiğinde)
 *   uyarının o biçime nasıl gireceği YENİDEN kararlaştırılmalıdır — bu
 *   satırlar oraya körlemesine taşınmamalıdır.
 *   Buna rağmen uyarı AYRICA DOSYA ADINA da konur: dosya adı, dosya hiç
 *   açılmadan (USB'de, e-posta ekinde, tezgâhtaki dosya listesinde) görünen
 *   tek alandır ve yanlış dosyanın makineye yüklenmesini açılmadan önce
 *   durdurabilir. İkisi birbirinin yedeğidir, alternatifi değil.
 */
(function () {
  let container, getState, onEdit;
  let params = null;
  let resultsBox = null;
  let adapterBox = null;
  let componentBox = null;

  const LS_KEY = 'hd.cirris.params';

  /* ================= BETA uyarısı — TEK KAYNAK =================
   *
   * Afiş, indirme onayı ve CSV başlığı bu dört parçadan kurulur. Metin burada
   * PARÇALI tutulur (tek bir uzun cümle değil), çünkü her yolun biçimi farklı:
   * afiş tek satır akar, onay kutusu satır sonlarıyla ayrılır, CSV'de her
   * parça ayrı bir yorum satırı olur. Tek bir birleşik metin tutulsaydı üç
   * yerden biri onu kendince kırpar ve metinler ayrışırdı.
   *
   * Parçaların sırası bilinçlidir: ÖNCE ne olduğu (title), SONRA neden
   * güvenilmeyeceği (why), SONRA yanlış giderse ne olacağı (risk), EN SONDA
   * ne yapılması gerektiği (rule). Kullanıcı metni yarıda bıraksa bile ilk
   * iki parça "bu çıktıya güvenme" demeye yeter.
   *
   * KISA TUTULMUŞTUR. Uzun uyarı okunmaz; okunmayan uyarı yoktur.
   *
   * METİNDE ÇİFT TIRNAK KULLANILMAZ. Sebep biçimseldir: CSV alanları çift
   * tırnakla sarılır ve içerideki tırnak ikizlenerek kaçışlanır ("" olur).
   * Metinde tırnak olsaydı dosyadaki uyarı, ekrandakinden FARKLI görünürdü —
   * üç yolun aynı metni taşıdığını sınamak da imkânsızlaşırdı. Vurgu için
   * tırnak yerine BÜYÜK HARF kullanılır.
   */
  const BETA = {
    title: 'BETA — DOĞRULANMAMIŞ TEST ÇIKTISI',
    why: 'Bu sayfanın ürettiği direnç limitleri, adaptör/nokta haritası ve bileşen test ' +
      'parametreleri gerçek bir Cirris cihazında DOĞRULANMAMIŞTIR.',
    risk: 'Hatalı bir test programı, hatalı kablajı GEÇTİ diye onaylar; demet doğrulanmış ' +
      'sayılarak sahaya çıkar.',
    rule: 'ÜRETİM TESTİNDE KULLANMAYIN. Her değer, cihaza girilmeden önce sorumlu mühendis ' +
      'tarafından elle doğrulanmalıdır.'
  };

  /* ================= Küçük yardımcılar ================= */

  function h(tag, cls, text) {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }

  /* Türkçe ondalık ayracı virgüldür. */
  function tr(v, digits) {
    if (v == null || !isFinite(v)) return '—';
    return Number(v).toFixed(digits).replace('.', ',');
  }

  function ohm(v) { return v == null ? '—' : tr(v, 4) + ' Ω'; }

  function mm(v) { return v == null ? '—' : tr(v, 0) + ' mm'; }

  /* localStorage yoksa / bozuksa varsayılanlarla devam edilir; hiçbir koşulda
   * hata fırlatmaz. */
  function loadParams() {
    let raw = null;
    try { raw = localStorage.getItem(LS_KEY); } catch (e) { raw = null; }
    let obj = null;
    if (raw) { try { obj = JSON.parse(raw); } catch (e) { obj = null; } }
    return HCirris.normalizeParams(obj || HCirris.DEFAULTS);
  }

  function saveParams() {
    try { localStorage.setItem(LS_KEY, JSON.stringify(params)); } catch (e) { /* yoksay */ }
  }

  /* ================= CSV ================= */

  /* ui/testplan.js ve ui/bom.js ile aynı kalıp: BOM işareti + noktalı virgül
   * ayraç (Türkçe Excel yerel ayarı) + CRLF. */
  /* Erişim noktası → cihaz adresi ('ADP-1:14'). Konektör olmayan uçlarda
   * adaptör yoktur: topraklama saplaması ve serbest uç terminaline test
   * kablosu elle klipslenir. */
  function pointIndex(res) {
    const map = new Map();
    ((res.adapters && res.adapters.rows) || []).forEach((r) => {
      map.set(r.connId + ':' + r.pinId, r);
    });
    return map;
  }

  function addrOf(map, ap) {
    if (!ap || !ap.ref || ap.ref.kind !== 'connector' || !ap.ref.pinId) {
      return ap && ap.probe === 'manuel' ? 'elle klipslenir' : 'adaptörsüz';
    }
    const r = map.get(ap.ref.refId + ':' + ap.ref.pinId);
    return r ? (r.adapterId + ':' + r.point) : 'haritada yok';
  }

  function toCsv(state) {
    const res = HCirris.analyze(state, params);
    const esc = (v) => '"' + String(v == null ? '' : v).replace(/"/g, '""') + '"';
    const row = (arr) => arr.map(esc).join(';');
    const dec = (v) => (v == null ? '' : String(v).replace('.', ','));
    const lines = [];
    const pmap = pointIndex(res);

    /* ---- BETA uyarısı: dosyanın MUTLAK BAŞINDA ----
     *
     * Parametrelerin bile ÜSTÜNDE durur, çünkü okuma sırası önem sırasıdır:
     * dosyayı Excel'de açan kişinin göreceği ilk satır, sayılara güvenip
     * güvenmeyeceğini söylemelidir. Parametreleri okuyup uyarıyı ıskalayan
     * bir sıralama, uyarıyı hiç yazmamakla aynı kapıya çıkar.
     *
     * Çerçeve satırları göz içindir: '#' ile başlayan satırların hepsi aynı
     * göründüğünden, uyarı blok olarak ayrılmazsa parametre listesinin bir
     * satırı sanılır. */
    const rule = '# ' + new Array(69).join('=');
    lines.push(row([rule]));
    lines.push(row(['# ' + BETA.title]));
    lines.push(row(['# ' + BETA.why]));
    lines.push(row(['# ' + BETA.risk]));
    lines.push(row(['# ' + BETA.rule]));
    lines.push(row([rule]));
    lines.push('');

    /* Parametreler dosyanın başına yazılır: sayının hangi varsayımla üretildiği
     * dosyadan ayrılmasın. */
    lines.push(row(['# Cirris süreklilik testi — önerilen üst limitler']));
    lines.push(row(['# Kontak direnci payı (mΩ/kontak)',
      res.params.contactMilliOhm == null ? 'GİRİLMEDİ — limit hesaplanmadı' : res.params.contactMilliOhm]));
    lines.push(row(['# Ölçüm / imalat payı (%)', res.params.tolerancePct]));
    lines.push(row(['# Örgü / kaplama düzeltmesi (×)', res.params.strandFactor]));
    lines.push(row(['# Ölçüm sıcaklığı (°C)',
      res.params.tempC == null ? 'düzeltme uygulanmadı (tablo 20 °C)' : res.params.tempC]));
    lines.push(row(['# Adaptör nokta sayısı',
      res.params.adapterPoints == null ? 'GİRİLMEDİ — kapasite denetlenmedi' : res.params.adapterPoints]));
    lines.push(row(['# Bu dosya cihaz programı DEĞİLDİR; değerler Cirris arayüzüne elle girilir.']));
    lines.push('');

    /* ---- 1) Ağ tablosu (v2.11.0) + cihaz adresi sütunları ---- */
    lines.push(row(['# 1) AĞ TABLOSU — direnç limitleri']));
    lines.push(row(['#', 'Ağ', 'Sinyal', 'Erişim Noktaları', 'Erişim Noktaları (adaptör:nokta)',
      'Ölçüm Yolu', 'Ölçüm Yolu (adaptör:nokta)', 'Damar', 'Toplam Uzunluk (mm)',
      'AWG', 'Yol Direnci (Ω)', 'Ağ Toplam İletken Direnci (Ω)', 'Kontak Sayısı',
      'Önerilen Üst Limit (Ω)', 'Bileşen', 'Not']));

    res.nets.forEach((n, i) => {
      lines.push(row([
        i + 1,
        n.label,
        n.signals.join(' / '),
        n.accessPoints.map((a) => a.label).join(' · '),
        n.accessPoints.map((a) => addrOf(pmap, a)).join(' · '),
        n.pathFrom ? (n.pathFrom.label + ' ↔ ' + n.pathTo.label) : '',
        n.pathFrom ? (addrOf(pmap, n.pathFrom) + ' ↔ ' + addrOf(pmap, n.pathTo)) : '',
        n.wireCount,
        n.totalLengthMm == null ? '' : n.totalLengthMm,
        n.awgList.join(' / '),
        dec(n.pathOhm),
        dec(n.segmentOhm),
        n.contactCount == null ? '' : n.contactCount,
        dec(n.limitOhm),
        n.hasComponent ? 'VAR — ' + n.componentPoints.map((c) => c.label).join(', ') : 'yok',
        n.notes.join(' ')
      ]));
    });

    /* ---- 2) Adaptör / test noktası haritası ---- */
    const ad = res.adapters || { rows: [], adapters: [], issues: [] };
    lines.push('');
    lines.push(row(['# 2) ADAPTÖR / TEST NOKTASI HARİTASI']));
    lines.push(row(['# Cirris konektör adıyla değil nokta numarasıyla çalışır. "otomatik" satırlar ' +
      'öneridir ve henüz projeye yazılmamıştır.']));
    ad.adapters.forEach((a) => {
      lines.push(row(['# Adaptör ' + a.id, a.connectors.join(' + '), a.pointCount + ' nokta',
        'en yüksek nokta: ' + a.maxPoint,
        a.capacity == null ? 'kapasite girilmedi' : ('kapasite: ' + a.capacity + (a.over ? ' — AŞILDI' : ''))]));
    });
    lines.push(row(['Konektör', 'Konektör Adı', 'Pin', 'Sinyal', 'Kabloya Bağlı',
      'Adaptör', 'Nokta', 'Kaynak', 'Uyarı']));
    ad.rows.forEach((r) => {
      lines.push(row([
        r.refDes, r.connName, r.pinNum, r.signal,
        r.wired ? 'evet' : 'hayır (izolasyon için haritalanır)',
        r.adapterId, r.point,
        r.source === 'manual' ? 'elle' : 'otomatik',
        r.issues.map((k) => HCirris.ADAPTER_ISSUE_TR[k] || k).join(' / ')
      ]));
    });

    /* ---- 3) Gömülü bileşen test parametreleri ---- */
    const cm = res.components || { rows: [], issues: [] };
    lines.push('');
    lines.push(row(['# 3) GÖMÜLÜ BİLEŞEN TEST PARAMETRELERİ']));
    lines.push(row(['# Boş bırakılmış değerler UYDURULMAMIŞTIR; eleman veri sayfasından girilmelidir.']));
    lines.push(row(['Ref Des', 'Tip', 'Değer', 'Sınıf', 'Beklenen Davranış', 'Yön',
      'Bacaklar (adaptör:nokta)', 'İleri Gerilim (V)', 'Beklenen Direnç (Ω)', 'Tolerans (%)',
      'Test Notu', 'Durum']));
    cm.rows.forEach((c) => {
      const legs = c.legs.map((l) => l.num + '→' + (l.accessPoints.length
        ? l.accessPoints.map((lbl) => {
          const hit = ad.rows.find((r) => r.label === lbl);
          return hit ? (lbl + ' (' + hit.adapterId + ':' + hit.point + ')') : lbl;
        }).join(' | ')
        : 'erişim noktası yok')).join('  ');
      lines.push(row([
        c.refDes, c.typeTr, c.value, c.modeTr, c.expectTr,
        c.direction.text || 'yönsüz', legs,
        c.fields.indexOf('forwardV') < 0 ? 'ilgisiz' : (c.test.forwardV || 'GİRİLMEDİ'),
        c.fields.indexOf('expectedOhm') < 0 ? 'ilgisiz' : (c.test.expectedOhm || 'GİRİLMEDİ'),
        c.fields.indexOf('tolerancePct') < 0 ? 'ilgisiz' : (c.test.tolerancePct || 'GİRİLMEDİ'),
        c.test.note,
        c.blocking ? 'TANIMLANMADAN TEST PROGRAMI ÜRETİLEMEZ' : (c.advisory.length ? 'test koşulu eksik' : 'tanımlı')
      ]));
    });

    /* ---- 4) Bulgular ---- */
    const all = ad.issues.concat(cm.issues);
    lines.push('');
    lines.push(row(['# 4) BULGULAR']));
    if (!all.length) lines.push(row(['—', 'Adaptör haritası ve bileşen tanımlarında bulgu yok.']));
    all.forEach((f) => {
      lines.push(row([
        f.severity === 'error' ? 'HATA' : (f.severity === 'warning' ? 'UYARI' : 'BİLGİ'),
        f.tr || f.id, f.message
      ]));
    });

    return '﻿' + lines.join('\r\n');
  }

  /* ================= BETA kapıları =================
   *
   * Afiş `warn-banner` sınıfını kullanır (kendi kutu stili icat edilmedi);
   * `cirris-beta-banner` yalnızca rengi warn'dan danger'a çeker. Gerekçe:
   * sayfada ZATEN bir warn-banner var ("kontak direnci payı girilmedi").
   * İkisi aynı renkte olsaydı BETA uyarısı, düzeltilebilir bir eksiklik
   * uyarısıyla aynı ağırlıkta görünürdü — oysa biri alan doldurunca kaybolur,
   * diğeri özelliğin durumudur ve kaybolmaz.
   */
  function betaBanner() {
    return h('div', 'warn-banner cirris-beta-banner',
      '⚠ ' + BETA.title + ' — ' + BETA.why + ' ' + BETA.risk + ' ' + BETA.rule);
  }

  /* Dosya üretilmeden önceki onay. app.js'teki window.confirm kalıbıyla aynı.
   *
   * Metin "Emin misiniz?" DEĞİLDİR: boş bir soruya kullanıcı ne onayladığını
   * bilmeden "evet" der ve onay bir tıklama gürültüsüne dönüşür. Burada soru,
   * neyi kabul ettiğini açıkça söyledikten SONRA sorulur.
   *
   * confirm YOKSA DOSYA ÜRETİLMEZ (fail closed, core/exportgate.js ile aynı
   * ilke). Onay alınamayan bir ortamda dosyayı yine de vermek, kapıyı hiç
   * koymamakla aynı şeydir; sessizce onaysız indirmektense indirmemek yeğdir. */
  function confirmBeta() {
    if (typeof window.confirm !== 'function') return false;
    return window.confirm(
      BETA.title + '\n\n' +
      BETA.why + '\n' +
      BETA.risk + '\n\n' +
      BETA.rule + '\n\n' +
      'Bu dosyanın DOĞRULANMAMIŞ bir taslak olduğunu ve üretim testinde ' +
      'kullanılmayacağını kabul ediyor musunuz?');
  }

  /* ================= Denetim kapısı kipi =================
   *
   * BETA işareti CAYDIRIR, kapı ENGELLER — ikisi farklı işler görür ve biri
   * diğerinin yerine geçmez. Afiş "bu çıktıya güvenme" der; kapı, tasarımın
   * kendisi ölçülemez durumdayken dosyanın hiç üretilmemesini sağlar.
   *
   * SIRA: önce KAPI, sonra BETA onayı. Bozuk ya da ölçülemez bir tasarım için
   * "beta olduğunu kabul ediyorum" diye sormanın anlamı yoktur — kullanıcı
   * onaylasa bile ortada indirilmeye değer bir dosya yoktur. Onay, ancak
   * çıktının teknik olarak geçerli olduğu durumda anlamlı bir karardır.
   *
   * Kip app.js'teki showExportGate DESENİNİ izler (aynı .modal-* / .drc-*
   * sınıfları, engel varken "indir" düğmesinin HİÇ OLMAMASI). Onu çağırmaz:
   * app.js bu turda bu ajanın dosyası değildir ve showExportGate özeldir.
   */

  /* Bulgu odak hedefine gitme. app.js'teki focusGateTarget IIFE içinde
   * kapalıdır; buradan erişilemez. Bu yüzden kullanıcının kendisinin
   * tıklayacağı yollar kullanılır: sekme için HApp.switchTab, antet için
   * antet düğmesine tıklamak. Kabuk davranışı böylece tek yerde kalır —
   * app.js'in iç işleyişi buradan taklit edilmez. */
  function goToFocus(focus) {
    if (!focus) return;
    if (focus.type === 'tab') {
      if (window.HApp && HApp.switchTab) HApp.switchTab(focus.tab);
      return;
    }
    if (focus.type === 'antet') {
      const open = document.getElementById('btnAntet');
      if (open && open.click) open.click();
      const el = document.getElementById(focus.elId);
      if (el && el.focus) el.focus();
    }
  }

  /* Kapı raporunu gösterir.
   *   engel varsa  : "İndir" düğmesi YOKTUR — çıkış yolu düzeltmektir.
   *   yalnız uyarı : kullanıcı görüp devam edebilir; devam BETA onayına gider.
   * onProceed yalnızca engel yokken çağrılabilir. */
  function showCirrisGate(report, onProceed) {
    const blocked = report.blockers.length > 0;

    const overlay = h('div', 'modal-overlay');
    const box = h('div', 'modal-box');
    box.style.width = '640px';
    overlay.appendChild(box);

    box.appendChild(h('h2', null, blocked
      ? 'Cirris test çıktısı üretilemez'
      : 'Cirris test çıktısından önce'));

    /* Giriş metni NİÇİN durdurulduğunu söyler. "3 engel var" tek başına bir
     * bürokrasi cümlesidir; asıl anlaşılması gereken, bu dosyayı MAKİNENİN
     * okuyup uygulayacağıdır. */
    box.appendChild(h('div', 'gate-lead ' + (blocked ? 'sev-error' : 'sev-warning'),
      blocked
        ? report.blockers.length + ' engel giderilmeden test çıktısı üretilmez. ' +
          'Bu dosyayı insan değil MAKİNE okur ve uygular: ölçülemeyen ya da hatalı bir ' +
          'tasarımdan üretilen test programı, hatalı kablajı GEÇTİ diye onaylar.'
        : 'Engel yok. Aşağıdaki ' + report.warnings.length + ' bulgu çıktıyı durdurmaz, ' +
          'ancak değerleri cihaza girmeden önce gözden geçirilmelidir.'));

    /* Test edilebilirlik bulguları AYRI ve ÖNCE: bu kapının asıl konusu odur.
     * Diğer hatalarla aynı yığında dursalardı, "ağ ölçülemez" satırı bir
     * kablo rengi hatasının arasında kaybolurdu. */
    function section(title, list, sevCls) {
      if (!list.length) return;
      box.appendChild(h('div', 'modal-section-title', title + ' (' + list.length + ')'));
      const group = h('div', 'drc-group ' + sevCls);
      list.forEach((f) => {
        const row = h('div', 'drc-item');
        row.appendChild(h('div', 'drc-msg', f.message));
        if (f.hint) row.appendChild(h('div', 'drc-hint', f.hint));
        if (f.focus) {
          const go = h('button', 'mini-btn',
            f.focus.type === 'antet' ? 'Antette düzelt' : 'Denetime git');
          go.addEventListener('click', () => { overlay.remove(); goToFocus(f.focus); });
          row.appendChild(go);
        }
        group.appendChild(row);
      });
      box.appendChild(group);
    }

    const isTest = (f) => f.kind === 'testability';
    section('Ölçülemez — test edilebilirlik engelleri',
      report.blockers.filter(isTest), 'sev-error');
    section('Diğer engeller — düzeltilmeden çıktı üretilmez',
      report.blockers.filter((f) => !isTest(f)), 'sev-error');
    section('Uyarılar — çıktıyı durdurmaz', report.warnings, 'sev-warning');

    const actions = h('div', 'modal-actions');
    const close = () => overlay.remove();

    if (!blocked) {
      const proceed = h('button', null, 'Devam Et');
      proceed.addEventListener('click', () => { close(); onProceed(); });
      actions.appendChild(proceed);
    }
    const cancel = h('button', 'btn-secondary', blocked ? 'Kapat' : 'Vazgeç');
    cancel.addEventListener('click', close);
    actions.appendChild(cancel);

    box.appendChild(actions);
    document.body.appendChild(overlay);
    overlay.addEventListener('mousedown', (e) => { if (e.target === overlay) close(); });
    if (cancel.focus) cancel.focus();
  }

  /* Dosya adı da uyarı taşır: dosya açılmadan görünen tek alan budur.
   * Ekleme, uzantıdan ÖNCE ve adın SONUNA gelir; baştaki resim numarası
   * korunur, yoksa dosyalar ada göre sıralandığında hepsi "BETA_" altında
   * toplanır ve resim numarasıyla arama yapılamaz hale gelir.
   * Türkçe karakter KULLANILMAZ (DOGRULANMAMIS): dosya adı FAT32 biçimli bir
   * USB üzerinden tezgâh bilgisayarına geçer ve orada bozulabilir. */
  function csvFileName(state) {
    const base = ((state && state.meta && state.meta.drawingNumber) || 'harness')
      .replace(/[^a-z0-9\-_]+/gi, '_');
    return base + '_Cirris_BETA_DOGRULANMAMIS.csv';
  }

  /* Dosyayı üreten TEK yol. Kapıdan geçtikten SONRA çağrılır; kendisi denetim
   * yapmaz ama BETA onayını sorar — onay, dosyanın son adımıdır.
   *
   * İndirme mantığı bilerek tek bir işlevde toplanmıştır: ikinci bir
   * `a.download` yolu açılırsa kapı ve onay atlanabilir hale gelir ve bu
   * SESSİZ bir kırılma olur (core/exportgate.js'in buildAndSendPdf'i tek
   * yerde tutmasıyla aynı gerekçe). */
  function downloadCsv(state) {
    /* Onay ALINMADAN dosya üretilmez. Blob ve URL onaydan SONRA kurulur:
     * vazgeçilen bir indirmenin arkada nesne bırakmaması için. */
    if (!confirmBeta()) {
      if (window.HApp) HApp.toast('CSV indirilmedi.');
      return;
    }
    const blob = new Blob([toCsv(state)], { type: 'text/csv;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = csvFileName(state);
    a.click();
    if (window.HApp) HApp.toast('Cirris tablosu indirildi — BETA, doğrulanmamıştır.');
  }

  /* ================= Parametre alanları ================= */

  function paramGrid(defs) {
    const grid = h('div', 'cirris-param-grid');
    defs.forEach((d) => {
      const lab = h('label', 'cirris-param');
      const head = h('span', 'cirris-param-head');
      head.appendChild(h('span', 'cirris-param-name', d.tr));
      head.appendChild(h('span', 'cirris-param-unit', d.unit));
      lab.appendChild(head);

      const inp = document.createElement('input');
      inp.type = 'number';
      inp.step = String(d.step);
      inp.min = String(d.min);
      inp.max = String(d.max);
      inp.value = params[d.key] == null ? '' : String(params[d.key]);
      if (d.placeholder) inp.placeholder = d.placeholder;
      inp.title = d.hint;
      inp.addEventListener('input', () => {
        const raw = inp.value.trim();
        const next = Object.assign({}, params);
        next[d.key] = raw === '' ? null : Number(raw);
        params = HCirris.normalizeParams(next);
        saveParams();
        refreshResults();
        refreshAdapters();
      });
      lab.appendChild(inp);
      lab.appendChild(h('span', 'cirris-param-hint', d.hint));
      grid.appendChild(lab);
    });
    return grid;
  }

  function buildParams() {
    const box = h('div', 'cirris-params');
    box.appendChild(h('div', 'cirris-params-title', 'Hesap Parametreleri'));
    box.appendChild(paramGrid(HCirris.PARAM_DEFS));

    /* Adaptör donanımı ayrı başlık: kablaja değil TEZGÂHA aittir, bu yüzden
     * aşağıdaki nokta haritasının aksine projeye değil tercihe yazılır. */
    box.appendChild(h('div', 'cirris-params-title', 'Tezgâh Donanımı'));
    box.appendChild(paramGrid(HCirris.ADAPTER_PARAM_DEFS));

    const reset = h('button', 'mini-btn', '↺ Varsayılanlara Dön');
    reset.title = 'Parametreleri modülün gerekçeli varsayılanlarına döndürür. ' +
      'Adaptör / nokta haritasına DOKUNMAZ (o proje verisidir).';
    reset.addEventListener('click', () => {
      params = HCirris.normalizeParams(HCirris.DEFAULTS);
      saveParams();
      render();
      if (window.HApp) HApp.toast('Cirris parametreleri varsayılana döndü.');
    });
    box.appendChild(reset);
    return box;
  }

  /* ================= Adaptör / test noktası haritası ================= */

  function issueChips(keys) {
    const wrap = document.createElement('span');
    keys.forEach((k) => {
      const sev = (k === 'nokta-eksik') ? 'warn' : 'err';
      const c = h('span', sev === 'err' ? 'cirris-comp' : 'cirris-ap manual',
        HCirris.ADAPTER_ISSUE_TR[k] || k);
      wrap.appendChild(c);
    });
    return wrap;
  }

  function buildAdapterTable(res) {
    const ad = res.adapters;
    const table = document.createElement('table');
    table.className = 'data-table cirris-table';
    const thead = document.createElement('tr');
    ['Konektör', 'Pin', 'Sinyal', 'Adaptör', 'Nokta', 'Durum'].forEach((t) => {
      const th = document.createElement('th'); th.textContent = t; thead.appendChild(th);
    });
    table.appendChild(thead);

    /* Satırlar adaptöre göre gruplu gelir; aynı konektörün satırları bitişiktir.
     * Konektör ve adaptör hücreleri blok başına bir kez, rowSpan ile yazılır. */
    let i = 0;
    while (i < ad.rows.length) {
      let j = i;
      while (j < ad.rows.length &&
        ad.rows[j].connId === ad.rows[i].connId &&
        ad.rows[j].adapterId === ad.rows[i].adapterId) j++;
      const block = ad.rows.slice(i, j);
      block.forEach((r, k) => {
        const trow = document.createElement('tr');
        if (r.issues.length) trow.className = 'cirris-row-untestable';

        if (k === 0) {
          const cConn = document.createElement('td');
          cConn.rowSpan = block.length;
          cConn.appendChild(h('div', 'cirris-net-label', r.refDes));
          if (r.connName) cConn.appendChild(h('div', 'cirris-net-sig', r.connName));
          trow.appendChild(cConn);
        }

        const cPin = document.createElement('td');
        cPin.textContent = r.pinNum + (r.isShell ? ' (gövde)' : '');
        if (!r.wired) {
          cPin.title = 'Bu kavitede kablo yok. Yine de haritalanır: Cirris izolasyon ' +
            'denetimi haritada olmayan bir noktaya kaçmış teli göremez.';
          cPin.className = 'cirris-faint';
        }
        trow.appendChild(cPin);

        const cSig = document.createElement('td');
        cSig.textContent = r.signal || '—';
        trow.appendChild(cSig);

        if (k === 0) {
          const cAd = document.createElement('td');
          cAd.rowSpan = block.length;
          const ai = document.createElement('input');
          ai.type = 'text';
          ai.value = r.adapterAuto ? '' : r.adapterId;
          ai.placeholder = r.adapterId + ' (otomatik)';
          ai.title = 'Bu konektörün takıldığı adaptör. Aynı plakayı paylaşan konektörlere ' +
            'AYNI adı verin; nokta numaraları adaptör içinde benzersizdir.';
          ai.addEventListener('change', () => {
            const conn = findConn(r.connId);
            if (!conn) return;
            HCirris.setAdapterId(conn, ai.value);
            commit('cirris-adaptor');
          });
          cAd.appendChild(ai);
          trow.appendChild(cAd);
        }

        const cPt = document.createElement('td');
        cPt.className = 'cirris-num';
        const pi = document.createElement('input');
        pi.type = 'number';
        pi.min = '1';
        pi.step = '1';
        /* Nokta alanlarını AYIRT EDİCİ olarak işaretle: sayfadaki parametre
         * kutuları da sayısal ve bir kısmının alt sınırı 1, dolayısıyla
         * "type=number && min=1" ölçütü onları da yakalıyordu. Denetim bu
         * bildirimden yapılır (projedeki data-* doğrulama kancası kalıbı). */
        pi.setAttribute('data-point-input', '1');
        pi.value = r.source === 'manual' ? String(r.point) : '';
        pi.placeholder = String(r.point);
        pi.title = r.source === 'manual'
          ? 'Elle atanmış nokta. Alanı boşaltırsanız otomatik numaraya döner.'
          : ('Otomatik öneri (' + r.point + '). Buraya yazarsanız numara sabitlenir ve ' +
            'otomatik atama bu numaraya dokunmaz.');
        if (r.source === 'auto') pi.classList.add('inherited');
        pi.addEventListener('change', () => {
          const conn = findConn(r.connId);
          if (!conn) return;
          HCirris.setPoint(conn, r.pinId, pi.value);
          commit('cirris-nokta');
        });
        cPt.appendChild(pi);
        trow.appendChild(cPt);

        const cSt = document.createElement('td');
        if (r.issues.length) cSt.appendChild(issueChips(r.issues));
        else cSt.appendChild(h('span', 'cirris-ap' + (r.source === 'auto' ? ' cont' : ''),
          r.source === 'manual' ? 'elle' : 'otomatik'));
        trow.appendChild(cSt);

        table.appendChild(trow);
      });
      i = j;
    }
    return table;
  }

  function findConn(id) {
    const st = getState();
    return (Array.isArray(st && st.connectors) ? st.connectors : []).find((c) => c && c.id === id) || null;
  }

  function findComp(id) {
    const st = getState();
    return (Array.isArray(st && st.components) ? st.components : []).find((c) => c && c.id === id) || null;
  }

  /* Harita ve bileşen parametreleri PROJE VERİSİDİR: düzenleme geçmişe yazılır
   * ve projeyi "kaydedilmemiş" duruma düşürür. */
  function commit(label) {
    if (onEdit) onEdit(label);
    refreshAdapters();
    refreshComponents();
    refreshResults();
  }

  function refreshAdapters() {
    if (!adapterBox) return;
    const res = HCirris.analyze(getState(), params);
    const ad = res.adapters;
    adapterBox.innerHTML = '';

    adapterBox.appendChild(h('div', 'cirris-params-title', 'Adaptör / Test Noktası Haritası'));
    adapterBox.appendChild(h('div', 'cirris-param-hint',
      'Cirris konektör adıyla değil KENDİ nokta numarasıyla çalışır: her konektör bir adaptöre takılır ve ' +
      'her pin o adaptörde bir nokta numarası alır (J1-A → adaptör 1, nokta 14). Numaralar adaptör başına ' +
      '1\'den başlayarak ardışık önerilir; elle girdiğiniz numaralar korunur ve otomatik atama onların ' +
      'üzerinden atlar. Kablo bağlanmamış kaviteler de haritalanır — izolasyon denetimi haritada olmayan ' +
      'bir noktaya kaçmış teli göremez. Bu harita PROJE VERİSİDİR ve dosyayla birlikte taşınır.'));

    if (!ad.rows.length) {
      adapterBox.appendChild(h('div', 'empty-note',
        'Konektör yok. Blok Şema sayfasında konektör eklediğinizde adaptör haritası burada üretilir.'));
      return;
    }

    /* Adaptör özeti */
    const bar = h('div', 'cirris-summary');
    ad.adapters.forEach((a) => {
      const c = h('div', 'cirris-sum-card' + (a.over ? ' warn' : (a.manualCount ? ' good' : ' muted')));
      c.appendChild(h('div', 'cirris-sum-n', String(a.pointCount)));
      c.appendChild(h('div', 'cirris-sum-l', a.id + ' · ' + a.connectors.join(' + ') +
        (a.capacity == null ? '' : (' · kapasite ' + a.capacity))));
      c.title = 'En yüksek nokta: ' + a.maxPoint + ', elle atanmış: ' + a.manualCount +
        (a.capacity == null ? ' · kapasite girilmedi, denetim yapılmadı' : '');
      bar.appendChild(c);
    });
    adapterBox.appendChild(bar);

    if (!ad.summary.storedCount) {
      adapterBox.appendChild(h('div', 'panel-hint',
        'Bu projede henüz kayıtlı nokta ataması yok; tablodaki numaraların tamamı ÖNERİDİR. ' +
        '"Önerilen numaraları projeye yaz" düğmesi bunları sabitler, ondan sonra otomatik atama ' +
        'onlara dokunmaz.'));
    }

    const errs = ad.issues.filter((f) => f.severity === 'error');
    const warns = ad.issues.filter((f) => f.severity === 'warning');
    [].concat(errs, warns).forEach((f) => {
      const b = h('div', 'cirris-finding sev-' + (f.severity === 'error' ? 'error' : 'warning'));
      const head = h('div', 'cirris-finding-head');
      head.appendChild(h('span', 'drc-sev-tag sev-' + f.severity, f.severity === 'error' ? 'HATA' : 'UYARI'));
      head.appendChild(h('span', 'cirris-finding-name', f.tr || f.id));
      b.appendChild(head);
      b.appendChild(h('div', 'cirris-finding-msg', f.message));
      adapterBox.appendChild(b);
    });
    if (!errs.length && !warns.length) {
      adapterBox.appendChild(h('div', 'cirris-ok',
        '✓ Nokta haritasında çakışma, eksik atama veya kapasite aşımı yok.'));
    }
    if (ad.capacity == null) {
      adapterBox.appendChild(h('div', 'panel-hint',
        'Adaptör kapasitesi girilmediği için kapasite aşımı DENETLENMEDİ. Değer uydurulmaz: ' +
        'Cirris adaptörleri farklı nokta sayılarında gelir, yukarıdaki "Adaptör nokta sayısı" ' +
        'alanına tezgâhınızdaki donanımın değerini girin.'));
    }

    adapterBox.appendChild(buildAdapterTable(res));

    const tools = h('div', 'panel-actions');
    const apply = h('button', 'mini-btn', '✓ Önerilen numaraları projeye yaz');
    apply.title = 'Tablodaki otomatik numaraları projeye kaydeder; bundan sonra elle atanmış sayılırlar.';
    apply.addEventListener('click', () => {
      const st = getState();
      let n = 0;
      ad.rows.forEach((r) => {
        if (r.source !== 'auto') return;
        const conn = (Array.isArray(st.connectors) ? st.connectors : []).find((c) => c && c.id === r.connId);
        if (!conn) return;
        if (r.adapterAuto) HCirris.setAdapterId(conn, r.adapterId);
        HCirris.setPoint(conn, r.pinId, r.point);
        n++;
      });
      if (!n) { if (window.HApp) HApp.toast('Yazılacak otomatik numara yok.'); return; }
      commit('cirris-harita-yaz');
      if (window.HApp) HApp.toast(n + ' test noktası projeye yazıldı.');
    });
    tools.appendChild(apply);

    const clear = h('button', 'mini-btn', '↺ Haritayı temizle');
    clear.title = 'Kayıtlı adaptör adlarını ve nokta atamalarını siler; tablo tümüyle otomatiğe döner.';
    clear.addEventListener('click', () => {
      const st = getState();
      (Array.isArray(st.connectors) ? st.connectors : []).forEach((c) => {
        if (!c) return;
        const ta = HCirris.ensureAdapter(c);
        if (!ta) return;
        ta.adapterId = '';
        ta.pointMap = {};
      });
      commit('cirris-harita-temizle');
      if (window.HApp) HApp.toast('Adaptör / nokta haritası temizlendi.');
    });
    tools.appendChild(clear);
    adapterBox.appendChild(tools);
  }

  /* ================= Gömülü bileşen test parametreleri ================= */

  function buildComponentTable(cm, ad) {
    const table = document.createElement('table');
    table.className = 'data-table cirris-table';
    const thead = document.createElement('tr');
    ['Eleman', 'Beklenen Davranış', 'Yön', 'Bacaklar (adaptör:nokta)',
      'Test Parametreleri', 'Durum'].forEach((t) => {
        const th = document.createElement('th'); th.textContent = t; thead.appendChild(th);
      });
    table.appendChild(thead);

    cm.rows.forEach((c) => {
      const trow = document.createElement('tr');
      if (c.blocking) trow.className = 'cirris-row-untestable';

      const cName = document.createElement('td');
      cName.appendChild(h('div', 'cirris-net-label', c.refDes));
      cName.appendChild(h('div', 'cirris-net-sig', c.typeTr + (c.value ? ' · ' + c.value : '')));
      if (c.partNumber) cName.appendChild(h('div', 'cirris-net-note', c.partNumber));
      trow.appendChild(cName);

      const cMode = document.createElement('td');
      cMode.appendChild(h('div', 'cirris-net-label', c.modeTr));
      cMode.appendChild(h('div', 'cirris-net-note', c.expectTr));
      trow.appendChild(cMode);

      const cDir = document.createElement('td');
      if (c.direction.text) {
        const chip = h('span', 'cirris-ap', c.direction.text);
        chip.title = c.direction.tr + ' — yön eleman tipinden türetildi, ayrıca sorulmaz.';
        cDir.appendChild(chip);
      } else {
        cDir.appendChild(h('span', 'cirris-ap cont', 'yönsüz'));
      }
      trow.appendChild(cDir);

      const cLegs = document.createElement('td');
      c.legs.forEach((l) => {
        const line = h('div', 'cirris-net-note');
        if (!l.accessPoints.length) {
          line.textContent = l.num + ' → erişim noktası yok';
        } else {
          line.textContent = l.num + ' → ' + l.accessPoints.map((lbl) => {
            const hit = ad.rows.find((r) => r.label === lbl);
            return hit ? (lbl + ' [' + hit.adapterId + ':' + hit.point + ']') : lbl;
          }).join(', ');
        }
        cLegs.appendChild(line);
      });
      trow.appendChild(cLegs);

      const cPar = document.createElement('td');
      HCirris.COMPONENT_TEST_FIELDS.forEach((f) => {
        if (c.fields.indexOf(f.key) < 0) return;      /* bu tip için anlamsız */
        const lab = h('label', 'cirris-param');
        const head = h('span', 'cirris-param-head');
        head.appendChild(h('span', 'cirris-param-name',
          f.tr + (c.needs.indexOf(f.key) >= 0 ? ' *' : '')));
        if (f.unit) head.appendChild(h('span', 'cirris-param-unit', f.unit));
        lab.appendChild(head);

        const inp = document.createElement('input');
        inp.type = f.numeric ? 'number' : 'text';
        if (f.numeric) inp.step = 'any';
        inp.value = c.test[f.key] || '';
        inp.title = f.hint;
        const sug = c.suggestions[f.key];
        inp.placeholder = sug != null
          ? ('değerden okunabilen: ' + sug + ' — doğrulayın')
          : (c.needs.indexOf(f.key) >= 0 ? 'veri sayfasından girilmelidir' : '');
        if (c.invalid.indexOf(f.key) >= 0) inp.classList.add('cirris-warn');
        inp.addEventListener('change', () => {
          const comp = findComp(c.id);
          if (!comp) return;
          HCirris.setComponentTest(comp, f.key, inp.value);
          commit('cirris-bilesen');
        });
        lab.appendChild(inp);
        if (sug != null) {
          const b = h('button', 'mini-btn', '↧ ' + sug + ' (değerden al)');
          b.title = '"' + (c.value || '') + '" alanından KESİN olarak okunabildi. Otomatik ' +
            'yazılmaz; onaylamak için tıklayın.';
          b.addEventListener('click', () => {
            const comp = findComp(c.id);
            if (!comp) return;
            HCirris.setComponentTest(comp, f.key, sug);
            commit('cirris-bilesen-oneri');
          });
          lab.appendChild(b);
        }
        cPar.appendChild(lab);
      });
      if (!c.fields.length) cPar.appendChild(h('span', 'cirris-ap cont', 'parametre gerekmez'));
      trow.appendChild(cPar);

      const cSt = document.createElement('td');
      if (c.blocking) {
        const b = h('span', 'cirris-comp', 'TANIMLANMADAN TEST PROGRAMI ÜRETİLEMEZ');
        b.title = c.notes.join(' ');
        cSt.appendChild(b);
      } else if (c.advisory.length) {
        cSt.appendChild(h('span', 'cirris-ap manual', 'test koşulu eksik'));
      } else {
        cSt.appendChild(h('span', 'cirris-ok', '✓ tanımlı'));
      }
      c.notes.forEach((n) => cSt.appendChild(h('div', 'cirris-net-note', n)));
      trow.appendChild(cSt);

      table.appendChild(trow);
    });
    return table;
  }

  function refreshComponents() {
    if (!componentBox) return;
    const res = HCirris.analyze(getState(), params);
    const cm = res.components;
    componentBox.innerHTML = '';

    componentBox.appendChild(h('div', 'cirris-params-title', 'Gömülü Bileşen Test Parametreleri'));
    componentBox.appendChild(h('div', 'cirris-param-hint',
      'Cihaza "burada diyot var, yönü şu, ileri gerilimi şu" denmezse o bağlantı kopuk ya da tek yönlü ' +
      'kaçak sayılır ve HER KOŞUMDA hata verir. Hangi parametrenin anlamlı olduğu eleman tipinden gelir; ' +
      'yön modelden türetilir, ayrıca sorulmaz. Yıldızlı (*) alanlar girilmeden test programı üretilemez. ' +
      'Değerlerin VARSAYILANI YOKTUR ve uydurulmaz — eleman veri sayfasından girilmelidir. İleri gerilim ' +
      'serbest metinden hiç okunmaz: "1 A / 1000 V" gibi bir künyedeki gerilim ters dayanma gerilimidir.'));

    if (!cm.rows.length) {
      componentBox.appendChild(h('div', 'empty-note',
        'Projede hat üstü eleman yok; tanımlanacak bileşen test parametresi de yok.'));
      return;
    }

    const bar = h('div', 'cirris-summary');
    const card = (n, label, cls) => {
      const c = h('div', 'cirris-sum-card' + (cls ? ' ' + cls : ''));
      c.appendChild(h('div', 'cirris-sum-n', String(n)));
      c.appendChild(h('div', 'cirris-sum-l', label));
      bar.appendChild(c);
    };
    card(cm.summary.total, 'hat üstü eleman');
    card(cm.summary.ready, 'tanımlı', cm.summary.ready ? 'good' : 'muted');
    card(cm.summary.blocking, 'eksik — program üretilemez', cm.summary.blocking ? 'warn' : 'muted');
    componentBox.appendChild(bar);

    if (cm.summary.blocking) {
      componentBox.appendChild(h('div', 'warn-banner cirris-banner',
        '⚠ ' + cm.summary.blocking + ' elemanın test parametresi girilmemiş. Bu elemanlar ' +
        'tanımlanmadan test programı üretilemez; cihaz o bağlantıları her koşumda hatalı gösterir. ' +
        'Değerler bilinçli olarak UYDURULMAMIŞTIR, eleman veri sayfasından girilmelidir.'));
    }

    componentBox.appendChild(buildComponentTable(cm, res.adapters));
  }

  /* ================= Test edilebilirlik özeti ================= */

  function buildFindings(state) {
    const box = h('div', 'cirris-findings');
    let findings = [];
    try {
      findings = HDrc.check(state).findings.filter((f) => f.category === 'testability');
    } catch (e) { findings = []; }

    const title = h('div', 'cirris-params-title', 'Test Edilebilirlik Denetimi');
    box.appendChild(title);

    if (!findings.length) {
      box.appendChild(h('div', 'cirris-ok',
        '✓ Test edilebilirlik bulgusu yok: her ağın uçları erişilebilir ve adreslenebilir.'));
      return box;
    }

    const byRule = {};
    findings.forEach((f) => { (byRule[f.ruleId] = byRule[f.ruleId] || []).push(f); });

    Object.keys(byRule).forEach((ruleId) => {
      const arr = byRule[ruleId];
      const rule = HDrc.ruleById(ruleId);
      const row = h('div', 'cirris-finding sev-' + arr[0].severity);
      const head = h('div', 'cirris-finding-head');
      head.appendChild(h('span', 'drc-sev-tag sev-' + arr[0].severity,
        arr[0].severity === 'error' ? 'HATA' : (arr[0].severity === 'warning' ? 'UYARI' : 'BİLGİ')));
      head.appendChild(h('span', 'cirris-finding-name', (rule && rule.tr) || ruleId));
      head.appendChild(h('span', 'cirris-finding-count', arr.length + ' ağ'));
      row.appendChild(head);
      arr.slice(0, 6).forEach((f) => row.appendChild(h('div', 'cirris-finding-msg', '· ' + f.message)));
      if (arr.length > 6) row.appendChild(h('div', 'cirris-finding-msg', '… (+' + (arr.length - 6) + ')'));
      box.appendChild(row);
    });

    const go = h('button', 'mini-btn', 'Kural Denetimi sayfasında aç');
    go.addEventListener('click', () => { if (window.HApp) HApp.switchTab('drc'); });
    box.appendChild(go);
    return box;
  }

  /* ================= Sonuç tablosu ================= */

  function buildTable(res) {
    const pmap = pointIndex(res);
    const table = document.createElement('table');
    table.className = 'data-table cirris-table';
    const thead = document.createElement('tr');
    ['#', 'Ağ / Sinyal', 'Erişim Noktaları', 'Damar', 'Toplam Uzunluk', 'AWG',
      'Yol Direnci', 'Kontak', 'Önerilen Üst Limit', 'Bileşen'].forEach((t) => {
        const th = document.createElement('th'); th.textContent = t; thead.appendChild(th);
      });
    table.appendChild(thead);

    res.nets.forEach((n, idx) => {
      const trow = document.createElement('tr');
      if (n.accessPoints.length < 2) trow.className = 'cirris-row-untestable';

      const td = (txt, cls) => {
        const c = document.createElement('td');
        if (cls) c.className = cls;
        if (txt != null) c.textContent = txt;
        trow.appendChild(c);
        return c;
      };

      td(idx + 1);

      const cName = td(null);
      cName.appendChild(h('div', 'cirris-net-label', n.label));
      if (n.signals.length) cName.appendChild(h('div', 'cirris-net-sig', n.signals.join(' / ')));
      if (n.notes.length) {
        const note = h('div', 'cirris-net-note', n.notes.join(' '));
        cName.appendChild(note);
      }

      const cAcc = td(null);
      if (!n.accessPoints.length) {
        cAcc.appendChild(h('span', 'cirris-warn', 'yok'));
      } else {
        n.accessPoints.forEach((a) => {
          /* Cihazın gördüğü adres pin adı değil nokta numarasıdır; ağ satırında
           * ikisi birlikte gösterilir. */
          const addr = addrOf(pmap, a);
          const isPoint = a.ref && a.ref.kind === 'connector' && a.ref.pinId;
          const chip = h('span', 'cirris-ap', a.label + (isPoint ? ' · ' + addr : ''));
          chip.title = a.kindTr + ' · bağlantı: ' + a.probe +
            (isPoint ? ' · cihaz adresi: ' + addr : ' · adaptöre takılmaz');
          if (a.probe === 'manuel') chip.classList.add('manual');
          cAcc.appendChild(chip);
        });
      }
      if (n.breakoutCount) {
        const b = h('span', 'cirris-ap cont', '+' + n.breakoutCount + ' dallanma');
        b.title = 'Hat dallanma noktasında sürüyor; ölçüm karşı taraftaki ağla birlikte yapılır.';
        cAcc.appendChild(b);
      }

      td(n.wireCount);
      td(mm(n.totalLengthMm));
      td(n.awgList.length ? n.awgList.join(' / ') : '—');

      const cR = td(null, 'cirris-num');
      if (n.pathOhm != null) {
        cR.textContent = ohm(n.pathOhm);
        cR.title = 'Ölçüm yolu: ' + n.pathFrom.label + ' ↔ ' + n.pathTo.label +
          ' (en kötü hâl). 20 °C iletken direnci.';
      } else if (n.segmentOhm != null) {
        cR.textContent = '(' + ohm(n.segmentOhm) + ')';
        cR.className = 'cirris-num cirris-faint';
        cR.title = 'Ölçülebilir bir yol yok; bu, ağdaki kabloların toplam iletken direncidir.';
      } else {
        cR.textContent = '—';
      }

      td(n.contactCount == null ? '—' : n.contactCount, 'cirris-num');

      const cL = td(null, 'cirris-num');
      if (n.limitOhm != null) {
        cL.textContent = ohm(n.limitOhm);
        cL.classList.add('cirris-limit');
      } else {
        cL.textContent = '—';
        cL.className = 'cirris-num cirris-faint';
        cL.title = n.limitReason === 'kontak-payi-yok'
          ? 'Kontak direnci payı girilmedi; limit uydurulmaz.'
          : (n.limitReason === 'erisim-yetersiz'
            ? 'İki erişim noktası yok; ölçülecek yol tanımlı değil.'
            : 'Kablo verisi eksik.');
      }

      const cC = td(null);
      if (n.hasComponent) {
        const b = h('span', 'cirris-comp', n.componentPoints.map((c) => c.label).join(', '));
        b.title = 'Bu ağda hat üstü eleman bacağı var; saf iletken direnci ölçüme esas değildir.';
        cC.appendChild(b);
      } else {
        cC.textContent = '—';
      }

      table.appendChild(trow);
    });
    return table;
  }

  function refreshResults() {
    if (!resultsBox) return;
    const state = getState();
    resultsBox.innerHTML = '';

    const res = HCirris.analyze(state, params);

    const s = res.summary;
    const bar = h('div', 'cirris-summary');
    const card = (n, label, cls) => {
      const c = h('div', 'cirris-sum-card' + (cls ? ' ' + cls : ''));
      c.appendChild(h('div', 'cirris-sum-n', String(n)));
      c.appendChild(h('div', 'cirris-sum-l', label));
      bar.appendChild(c);
    };
    card(s.netCount, 'elektriksel ağ');
    card(s.measurable, 'ölçülebilir (≥2 erişim)');
    card(s.withLimit, 'limit önerildi', s.withLimit ? 'good' : 'muted');
    card(s.withComponent, 'bileşen içeren', s.withComponent ? 'warn' : 'muted');
    resultsBox.appendChild(bar);

    if (res.params.contactMilliOhm == null) {
      resultsBox.appendChild(h('div', 'warn-banner cirris-banner',
        '⚠ Kontak direnci payı girilmediği için üst limit HESAPLANMADI. Bu değer bilinçli olarak ' +
        'uydurulmamıştır: kullanacağınız kontağın veri sayfasındaki milivolt düşümünü test akımına ' +
        'bölerek elde edin ve yukarıdaki alana girin. Alan doldurulduğu anda tablo güncellenir.'));
    }
    if (!res.tempApplied) {
      resultsBox.appendChild(h('div', 'panel-hint',
        'Sıcaklık düzeltmesi UYGULANMADI: direnç tablosu 20 °C içindir. Ölçümü belirgin farklı bir ' +
        'sıcaklıkta yapıyorsanız "Ölçüm sıcaklığı" alanını doldurun.'));
    }

    resultsBox.appendChild(buildTable(res));

    if (!res.nets.length) {
      resultsBox.appendChild(h('div', 'empty-note',
        'Elektriksel ağ yok. Blok Şema sayfasında konektörler arasına kablo çizdiğinizde bu tablo dolar.'));
    }
  }

  /* ================= Sayfa ================= */

  function render() {
    const state = getState();
    container.innerHTML = '';
    if (!params) params = loadParams();

    /* Afiş HER ŞEYDEN ÖNCE eklenir — başlığın bile üstünde. Panel içindeki
     * hiçbir süzgeç, sekme ya da kısmi yenileme (refreshResults / refreshAdapters
     * yalnız kendi kutularını temizler) bu düğüme dokunmaz; dolayısıyla sayfa
     * durduğu sürece afiş de durur. */
    container.appendChild(betaBanner());

    const header = h('div', 'panel-header');
    const left = h('div');
    left.appendChild(h('h2', null, 'Cirris Test'));
    left.appendChild(h('div', 'panel-sub',
      'Adaptör / nokta haritası, gömülü bileşen parametreleri, süreklilik direnç limitleri ve ' +
      'test edilebilirlik denetimi'));
    header.appendChild(left);

    const actions = h('div', 'panel-actions');
    const csvBtn = h('button', 'tbtn', '⤓ CSV (BETA)');
    csvBtn.title = 'Nokta haritasını, bileşen parametrelerini, ağ tablosunu ve kullanılan ' +
      'parametreleri CSV olarak indir. BETA: çıktı doğrulanmamıştır, üretim testinde ' +
      'kullanılmamalıdır.';
    /* İndirme sırası: 1) KAPI  2) BETA onayı  3) dosya.
     * Gerekçeler `showCirrisGate` ve `confirmBeta` başlıklarında. */
    csvBtn.addEventListener('click', () => {
      /* Kapı modülü hiç yüklenmemişse üretim yapılmaz: kapıyı atlamak, kapıyı
       * hiç koymamakla aynı şeydir (core/exportgate.js — "fail closed"). */
      if (!window.HExportGate || typeof HExportGate.checkCirris !== 'function') {
        if (window.HApp) HApp.toast('Dışa aktarma denetimi yüklenemedi; CSV üretilmedi.', 'error', 5000);
        return;
      }

      const cur = getState();
      const res = HCirris.analyze(cur, params);
      const report = HExportGate.checkCirris(cur, { tempApplied: !!res.tempApplied });

      if (!report.ok) {
        if (window.HApp) HApp.toast('CSV üretilmedi — ' + report.blockers.length + ' engel var.', 'error', 5000);
        showCirrisGate(report, null);
        return;
      }
      if (report.warnings.length) {
        showCirrisGate(report, () => downloadCsv(cur));
        return;
      }
      downloadCsv(cur);
    });
    actions.appendChild(csvBtn);
    header.appendChild(actions);
    container.appendChild(header);

    container.appendChild(h('div', 'panel-hint',
      'Her elektriksel ağ için beklenen döngü direnci ve Cirris süreklilik testine girecek üst limit önerisi. ' +
      'Direnç, data/wirespec.js AWG tablosundan (20 °C, tavlanmış bakır) hesaplanır: R = Ω/km × mm / 1.000.000. ' +
      'Üst limit = (bakır direnci × örgü düzeltmesi × sıcaklık düzeltmesi + kontak sayısı × kontak payı) × (1 + ölçüm payı). ' +
      'Ağlar Kural Denetimi ile aynı kurallarla kurulur: pin düzeyinde birleşme, elemanın iki yakası ayrı ağ, ' +
      'dallanma noktası birleştirilmez.'));

    /* CİHAZA ÖZGÜ DOSYA BİÇİMİ HÂLÂ YOK — not korunuyor, kapsamı bu turdaki
     * iki yeni tabloyu da içerecek biçimde güncellendi. */
    container.appendChild(h('div', 'cirris-note',
      'Bu sayfa cihaza PROGRAM DOSYASI ÜRETMEZ. Hangi Cirris cihazını ve yazılım sürümünü kullandığınız ' +
      'henüz belirtilmediği için içe aktarma biçimi varsayılmadı — biçimi uydurmak yanlış test programı ' +
      'üretirdi. Nokta haritası ve bileşen parametreleri dâhil bütün değerler cihaz arayüzüne elle ' +
      'girilmek üzere verilir; CSV dışa aktarımı vardır. Cihaz/sürüm bilgisini paylaştığınızda dosya ' +
      'çıktısı eklenebilir.'));

    container.appendChild(buildParams());
    container.appendChild(buildFindings(state));

    /* Sıra kullanıcının önem sıralamasını izler: önce adaptör / nokta haritası
     * (asıl engel), sonra gömülü bileşen parametreleri, sonra ağ tablosu. */
    adapterBox = h('div', 'cirris-params');
    container.appendChild(adapterBox);
    componentBox = h('div', 'cirris-params');
    container.appendChild(componentBox);

    resultsBox = h('div', 'cirris-results');
    container.appendChild(resultsBox);

    refreshAdapters();
    refreshComponents();
    refreshResults();
  }

  function init(opts) {
    container = opts.container;
    getState = opts.getState;
    /* Adaptör haritası ve bileşen parametreleri PROJE VERİSİDİR; düzenlemeleri
     * geçmişe yazmak için onEdit gerekir (sayfa artık salt okur değildir). */
    onEdit = opts.onEdit || opts.onChange || null;
    params = loadParams();
  }

  /* BETA ve csvFileName DIŞARI VERİLİR ki testler uyarının üç yolda da
   * gerçekten göründüğünü tek kaynak üzerinden bekçileyebilsin. Uyarı metni
   * sessizce silinirse ya da yollardan biri kendi metnini yazmaya başlarsa
   * test kırılır — asıl korunmak istenen kayıp budur. */
  window.HCirrisUi = { init, render, toCsv, BETA, csvFileName };
})();
