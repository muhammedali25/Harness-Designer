/* Harness Designer - Konektor / Backshell / Sonlandirma kutuphanesi
 *
 * Her sembol, KABLO CIKIS NOKTASI (0,0) olacak sekilde cizilir; govde -X
 * yonunde uzanir. flip=true ile yatay aynalanir (saga bakan konektorler icin).
 * Kullanici kendi kayitlarini ekleyebilir (localStorage'da saklanir).
 */
(function () {
  const LS_KEY = 'harness_connector_library_v1';

  function r(x, y, w, h, cls) {
    return `<rect x="${x}" y="${y}" width="${w}" height="${h}" class="${cls || 'as-body'}" />`;
  }
  function ln(x1, y1, x2, y2, cls) {
    return `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" class="${cls || 'as-detail'}" />`;
  }
  function taper(x1, h1, x2, h2, cls) {
    return `<path d="M ${x1} ${-h1 / 2} L ${x2} ${-h2 / 2} L ${x2} ${h2 / 2} L ${x1} ${h1 / 2} Z" class="${cls || 'as-body'}" />`;
  }

  /* ---------------- Konektor sembolleri ---------------- */

  function circularPlug() {
    const H = 34, L = 64;
    let s = '';
    s += r(-L, -H / 2, 7, H);                       // birlesme yuzeyi
    s += r(-L + 7, -H / 2 - 3.5, 22, H + 7);        // kavrama somunu
    for (let i = 1; i < 7; i++) s += ln(-L + 7 + i * 3, -H / 2 - 3.5, -L + 7 + i * 3, H / 2 + 3.5);
    s += r(-L + 29, -H / 2, 17, H);                 // govde
    s += r(-L + 46, -H / 2 + 5, 11, H - 10);        // arka dis
    s += taper(-L + 57, H - 10, 0, 12);             // gerilim azaltici
    return { svg: s, len: L, h: H + 7 };
  }

  function circularReceptacle() {
    const H = 34, L = 60;
    let s = '';
    s += r(-L, -H / 2 - 8, 8, H + 16);              // flans
    s += `<circle cx="${-L + 4}" cy="${-H / 2 - 4}" r="2.2" class="as-hole" />`;
    s += `<circle cx="${-L + 4}" cy="${H / 2 + 4}" r="2.2" class="as-hole" />`;
    s += r(-L + 8, -H / 2, 22, H);
    s += r(-L + 30, -H / 2 + 5, 12, H - 10);
    s += taper(-L + 42, H - 10, 0, 12);
    return { svg: s, len: L, h: H + 16 };
  }

  function dsub() {
    const H = 30, L = 58;
    let s = '';
    s += `<path d="M ${-L} ${-H / 2 + 5} L ${-L + 11} ${-H / 2} L ${-L + 11} ${H / 2} L ${-L} ${H / 2 - 5} Z" class="as-body" />`;
    s += r(-L + 11, -H / 2 - 5, 18, H + 10);
    s += `<circle cx="${-L + 20}" cy="${-H / 2 - 5}" r="2.6" class="as-hole" />`;
    s += `<circle cx="${-L + 20}" cy="${H / 2 + 5}" r="2.6" class="as-hole" />`;
    s += taper(-L + 29, H, 0, 12);
    return { svg: s, len: L, h: H + 10 };
  }

  function microD() {
    const H = 20, L = 46;
    let s = '';
    s += `<path d="M ${-L} ${-H / 2 + 3} L ${-L + 8} ${-H / 2} L ${-L + 8} ${H / 2} L ${-L} ${H / 2 - 3} Z" class="as-body" />`;
    s += r(-L + 8, -H / 2 - 4, 14, H + 8);
    s += taper(-L + 22, H, 0, 9);
    return { svg: s, len: L, h: H + 8 };
  }

  function rectHousing() {
    const H = 26, L = 46;
    let s = '';
    s += r(-L, -H / 2, 28, H);
    s += `<path d="M ${-L + 7} ${-H / 2} L ${-L + 7} ${-H / 2 - 6} L ${-L + 20} ${-H / 2 - 6} L ${-L + 20} ${-H / 2}" class="as-body" />`;
    s += taper(-L + 28, H, 0, 10);
    return { svg: s, len: L, h: H + 6 };
  }

  function coaxConnector() {
    const H = 22, L = 54;
    let s = '';
    s += ln(-L - 7, 0, -L, 0, 'as-body-line');      // merkez pim
    s += r(-L, -H / 2, 10, H);
    s += r(-L + 10, -H / 2 - 3.5, 15, H + 7);       // bayonet
    for (let i = 1; i < 5; i++) s += ln(-L + 10 + i * 3, -H / 2 - 3.5, -L + 10 + i * 3, H / 2 + 3.5);
    s += r(-L + 25, -H / 2 + 3, 17, H - 6);
    s += taper(-L + 42, H - 6, 0, 9);
    return { svg: s, len: L, h: H + 7 };
  }

  function ringTerminal() {
    const L = 40;
    let s = '';
    s += `<circle cx="${-L + 12}" cy="0" r="11.5" class="as-body" />`;
    s += `<circle cx="${-L + 12}" cy="0" r="5" class="as-hole" />`;
    s += r(-L + 21, -5.5, 19, 11);
    s += ln(-L + 26, -5.5, -L + 26, 5.5);
    return { svg: s, len: L, h: 23 };
  }

  function spadeTerminal() {
    const L = 40;
    let s = '';
    s += `<path d="M ${-L} ${-10} L ${-L + 16} ${-10} L ${-L + 16} ${-3.5} L ${-L + 7} ${-3.5}
      L ${-L + 7} ${3.5} L ${-L + 16} ${3.5} L ${-L + 16} ${10} L ${-L} ${10} Z" class="as-body" />`;
    s += r(-L + 16, -5.5, 24, 11);
    s += ln(-L + 24, -5.5, -L + 24, 5.5);
    return { svg: s, len: L, h: 20 };
  }

  function bananaPlug() {
    const L = 44;
    let s = '';
    s += r(-L, -5, 24, 10);
    for (let i = 1; i < 4; i++) s += ln(-L + i * 6, -5, -L + i * 6, 5);
    s += r(-L + 24, -7, 20, 14);
    return { svg: s, len: L, h: 14 };
  }

  function ferrule() {
    const L = 26;
    let s = r(-L, -4.5, L, 9);
    s += ln(-L + 9, -4.5, -L + 9, 4.5);
    return { svg: s, len: L, h: 9 };
  }

  function openEnd() {
    const L = 20;
    let s = '';
    for (let i = -2; i <= 2; i++) s += ln(0, i * 1.6, -L, i * 3.6, 'as-strand');
    return { svg: s, len: L, h: 16 };
  }

  function heatShrinkCap() {
    const L = 28;
    let s = `<path d="M 0 -7 L ${-L + 8} -6 Q ${-L} -6 ${-L} 0 Q ${-L} 6 ${-L + 8} 6 L 0 7 Z" class="as-body" />`;
    return { svg: s, len: L, h: 14 };
  }

  const SYMBOLS = {
    'circular-plug': { label: 'Dairesel Fis (Circular Plug)', draw: circularPlug },
    'circular-receptacle': { label: 'Dairesel Prizli (Receptacle)', draw: circularReceptacle },
    'dsub': { label: 'D-Sub', draw: dsub },
    'micro-d': { label: 'Micro-D', draw: microD },
    'rect-housing': { label: 'Dikdortgen Govde (Molex/JST/Deutsch)', draw: rectHousing },
    'coax': { label: 'Koaksiyel / RF (BNC-TNC-SMA)', draw: coaxConnector },
    'ring-terminal': { label: 'Ring Terminal', draw: ringTerminal },
    'spade-terminal': { label: 'Spade Terminal', draw: spadeTerminal },
    'banana-plug': { label: 'Banana Plug', draw: bananaPlug },
    'ferrule': { label: 'Ferrule', draw: ferrule },
    'open-end': { label: 'Acik Uc', draw: openEnd },
    'heatshrink-cap': { label: 'Yalitimli Uc (Heat Shrink Cap)', draw: heatShrinkCap }
  };

  /* ---------------- Buson / backshell sembolleri ----------------
   * Kablo cikis noktasindan (0,0) baslar, +X yonunde (kabloya dogru) uzanir.
   */
  function bootStraight(L) {
    let s = `<path d="M 0 -8 L ${L} -5.5 L ${L} 5.5 L 0 8 Z" class="as-boot" />`;
    for (let i = 1; i < 3; i++) s += ln(i * L / 3, -7.4 + i * 0.5, i * L / 3, 7.4 - i * 0.5);
    return s;
  }
  function bootAngled(L) {
    let s = `<path d="M 0 -8 L ${L * 0.55} -8 L ${L} -2 L ${L} 6 L ${L * 0.5} 8 L 0 8 Z" class="as-boot" />`;
    s += ln(L * 0.55, -8, L * 0.5, 8);
    return s;
  }
  function boot90(L) {
    let s = `<path d="M 0 -9 L ${L} -9 L ${L} 9 L ${L * 0.55} 9 L ${L * 0.55} 5 L 0 8 Z" class="as-boot" />`;
    s += ln(L * 0.55, -9, L * 0.55, 5);
    return s;
  }
  function bootShrink(L) {
    return `<path d="M 0 -7.5 Q ${L * 0.5} -7 ${L} -4.5 L ${L} 4.5 Q ${L * 0.5} 7 0 7.5 Z" class="as-boot" />`;
  }

  const BOOT_SYMBOLS = {
    'Yok': null,
    'Duz Buson (Straight Boot)': { len: 30, draw: bootStraight },
    '45 Derece Buson': { len: 30, draw: bootAngled },
    '90 Derece Buson': { len: 26, draw: boot90 },
    'Isiyla Daralan Buson (Heat Shrink Boot)': { len: 28, draw: bootShrink },
    'Kalipli Buson (Molded Boot)': { len: 32, draw: bootShrink }
  };

  /* ---------------- Yerlesik konektor kutuphanesi ---------------- */
  const BUILTIN = [
    { id: 'd38999-3-plug', name: 'MIL-DTL-38999 Seri III Fis', manufacturer: 'Amphenol / ITT Cannon / Souriau', partPattern: 'D38999/26W__ __', symbol: 'circular-plug', gender: 'Erkek (Pin)', defaultBoot: 'Duz Buson (Straight Boot)', note: 'Askeri dairesel, bayonet kilitli' },
    { id: 'd38999-3-recep', name: 'MIL-DTL-38999 Seri III Priz', manufacturer: 'Amphenol / ITT Cannon / Souriau', partPattern: 'D38999/24W__ __', symbol: 'circular-receptacle', gender: 'Disi (Socket)', defaultBoot: 'Duz Buson (Straight Boot)', note: 'Panel montaj, kare flans' },
    { id: 'd38999-1-plug', name: 'MIL-DTL-38999 Seri I Fis', manufacturer: 'Amphenol / Glenair', partPattern: 'D38999/20W__ __', symbol: 'circular-plug', gender: 'Erkek (Pin)', defaultBoot: 'Duz Buson (Straight Boot)', note: '' },
    { id: 'm26482-plug', name: 'MIL-DTL-26482 Seri 2 Fis', manufacturer: 'Amphenol / Souriau', partPattern: 'MS3476L__-__', symbol: 'circular-plug', gender: 'Erkek (Pin)', defaultBoot: 'Duz Buson (Straight Boot)', note: '' },
    { id: 'm5015-plug', name: 'MIL-DTL-5015 Fis', manufacturer: 'Amphenol', partPattern: 'MS3106__-__', symbol: 'circular-plug', gender: 'Erkek (Pin)', defaultBoot: '90 Derece Buson', note: 'Agir hizmet, vida kilitli' },
    { id: 'glenair-mm-plug', name: 'Glenair Serisi 80 Mighty Mouse Fis', manufacturer: 'Glenair', partPattern: '801-007-__', symbol: 'circular-plug', gender: 'Erkek (Pin)', defaultBoot: 'Duz Buson (Straight Boot)', note: 'Minyatur dairesel' },
    { id: 'glenair-mm-recep', name: 'Glenair Serisi 80 Mighty Mouse Priz', manufacturer: 'Glenair', partPattern: '801-001-__', symbol: 'circular-receptacle', gender: 'Disi (Socket)', defaultBoot: 'Yok', note: '' },
    { id: 'souriau-8sta', name: 'Souriau 8STA Serisi', manufacturer: 'Souriau (Eaton)', partPattern: '8STA6__-__', symbol: 'circular-plug', gender: 'Erkek (Pin)', defaultBoot: 'Duz Buson (Straight Boot)', note: 'Hafif dairesel' },
    { id: 'amphenol-2m', name: 'Amphenol 2M Minyatur Dairesel', manufacturer: 'Amphenol', partPattern: '2M801-__', symbol: 'circular-plug', gender: 'Erkek (Pin)', defaultBoot: 'Duz Buson (Straight Boot)', note: '' },
    { id: 'dsub-9', name: 'D-Sub 9 Pin', manufacturer: 'Amphenol / Harwin / Positronic', partPattern: 'DE-9', symbol: 'dsub', gender: 'Erkek (Pin)', defaultBoot: 'Kalipli Buson (Molded Boot)', note: '' },
    { id: 'dsub-15', name: 'D-Sub 15 Pin', manufacturer: 'Amphenol / Harwin / Positronic', partPattern: 'DA-15', symbol: 'dsub', gender: 'Erkek (Pin)', defaultBoot: 'Kalipli Buson (Molded Boot)', note: '' },
    { id: 'dsub-25', name: 'D-Sub 25 Pin', manufacturer: 'Amphenol / Positronic', partPattern: 'DB-25', symbol: 'dsub', gender: 'Disi (Socket)', defaultBoot: 'Kalipli Buson (Molded Boot)', note: '' },
    { id: 'microd-m83513', name: 'Micro-D MIL-DTL-83513', manufacturer: 'Glenair / Harwin / Ulti-Mate', partPattern: 'M83513/__-__', symbol: 'micro-d', gender: 'Erkek (Pin)', defaultBoot: 'Isiyla Daralan Buson (Heat Shrink Boot)', note: 'Yuksek yogunluk, hafif' },
    { id: 'harwin-datamate', name: 'Harwin Datamate M80', manufacturer: 'Harwin', partPattern: 'M80-___', symbol: 'rect-housing', gender: 'Erkek (Pin)', defaultBoot: 'Yok', note: '2mm adim, kilitli' },
    { id: 'harwin-gecko', name: 'Harwin Gecko G125', manufacturer: 'Harwin', partPattern: 'G125-___', symbol: 'rect-housing', gender: 'Erkek (Pin)', defaultBoot: 'Yok', note: '1.25mm adim, minyatur' },
    { id: 'deutsch-dt', name: 'Deutsch DT Serisi', manufacturer: 'TE Connectivity (Deutsch)', partPattern: 'DT06-__S', symbol: 'rect-housing', gender: 'Disi (Socket)', defaultBoot: 'Yok', note: 'Sizdirmaz, arazi araci' },
    { id: 'deutsch-dtm', name: 'Deutsch DTM Serisi', manufacturer: 'TE Connectivity (Deutsch)', partPattern: 'DTM06-__S', symbol: 'rect-housing', gender: 'Disi (Socket)', defaultBoot: 'Yok', note: '' },
    { id: 'molex-microfit', name: 'Molex Micro-Fit 3.0', manufacturer: 'Molex', partPattern: '43025-____', symbol: 'rect-housing', gender: 'Erkek (Pin)', defaultBoot: 'Yok', note: '3mm adim' },
    { id: 'jst-sm', name: 'JST SM Serisi', manufacturer: 'JST', partPattern: 'SMR-__V-B', symbol: 'rect-housing', gender: 'Disi (Socket)', defaultBoot: 'Yok', note: '' },
    { id: 'bnc', name: 'BNC Koaksiyel', manufacturer: 'Amphenol / Radiall', partPattern: '31-___', symbol: 'coax', gender: 'Erkek (Pin)', defaultBoot: 'Isiyla Daralan Buson (Heat Shrink Boot)', note: '50 Ohm / 75 Ohm' },
    { id: 'tnc', name: 'TNC Koaksiyel', manufacturer: 'Amphenol / Huber+Suhner', partPattern: '__-TNC-__', symbol: 'coax', gender: 'Erkek (Pin)', defaultBoot: 'Isiyla Daralan Buson (Heat Shrink Boot)', note: 'Vidali, titresim dayanimli' },
    { id: 'sma', name: 'SMA Koaksiyel', manufacturer: 'Radiall / Huber+Suhner', partPattern: 'R125___', symbol: 'coax', gender: 'Erkek (Pin)', defaultBoot: 'Isiyla Daralan Buson (Heat Shrink Boot)', note: 'DC-18 GHz' },
    { id: 'ring-term', name: 'Ring Terminal (Halka Uc)', manufacturer: 'TE / Panduit', partPattern: 'PIDG ___', symbol: 'ring-terminal', gender: '-', defaultBoot: 'Yok', note: 'Topraklama / civata baglantisi' },
    { id: 'spade-term', name: 'Spade Terminal (Catal Uc)', manufacturer: 'TE / Panduit', partPattern: '___', symbol: 'spade-terminal', gender: '-', defaultBoot: 'Yok', note: '' },
    { id: 'banana-4mm', name: 'Banana Plug 4mm', manufacturer: 'Staubli / Hirschmann', partPattern: '___', symbol: 'banana-plug', gender: 'Erkek (Pin)', defaultBoot: 'Yok', note: 'Test / olcum' },
    { id: 'ferrule-term', name: 'Ferrule (Yuksuk)', manufacturer: 'Weidmuller / Phoenix', partPattern: '___', symbol: 'ferrule', gender: '-', defaultBoot: 'Yok', note: 'Klemens baglantisi' }
  ];

  /* ---------------- Kullanici kayitlari ---------------- */
  function getCustom() {
    try { return JSON.parse(localStorage.getItem(LS_KEY) || '[]'); } catch (e) { return []; }
  }
  function saveCustom(list) {
    try { localStorage.setItem(LS_KEY, JSON.stringify(list)); } catch (e) { /* yoksay */ }
  }
  function addCustom(entry) {
    const list = getCustom();
    entry.id = entry.id || ('user_' + Date.now().toString(36));
    entry.custom = true;
    list.push(entry);
    saveCustom(list);
    return entry;
  }
  function removeCustom(id) {
    saveCustom(getCustom().filter((e) => e.id !== id));
  }
  function all() {
    return BUILTIN.concat(getCustom().map((e) => Object.assign({ custom: true }, e)));
  }
  function findById(id) {
    return all().find((e) => e.id === id) || null;
  }

  /* ---------------- Cizim yardimcilari ---------------- */
  function symbolMeta(type) {
    const def = SYMBOLS[type] || SYMBOLS['circular-plug'];
    return def.draw();
  }

  function renderConnector(type, x, y, scale, flip) {
    const m = symbolMeta(type);
    const sx = (flip ? -1 : 1) * (scale || 1);
    return {
      svg: `<g transform="translate(${x},${y}) scale(${sx},${scale || 1})">${m.svg}</g>`,
      len: m.len * (scale || 1),
      h: m.h * (scale || 1)
    };
  }

  function renderBoot(bootType, x, y, scale, flip) {
    const def = BOOT_SYMBOLS[bootType];
    if (!def) return { svg: '', len: 0 };
    const sc = scale || 1;
    const sx = (flip ? -1 : 1) * sc;
    return {
      svg: `<g transform="translate(${x},${y}) scale(${sx},${sc})">${def.draw(def.len)}</g>`,
      len: def.len * sc
    };
  }

  /* Sonlandirma tipinden sembol turet */
  function symbolForTermination(t) {
    const s = String(t || '');
    if (/Ring/i.test(s)) return 'ring-terminal';
    if (/Spade/i.test(s)) return 'spade-terminal';
    if (/Banana/i.test(s)) return 'banana-plug';
    if (/Ferrule/i.test(s)) return 'ferrule';
    if (/Heat Shrink Cap|Yalitimli/i.test(s)) return 'heatshrink-cap';
    return 'open-end';
  }

  window.HConnDB = {
    SYMBOLS, BOOT_SYMBOLS, BUILTIN,
    all, findById, getCustom, addCustom, removeCustom, saveCustom,
    renderConnector, renderBoot, symbolMeta, symbolForTermination
  };
})();
