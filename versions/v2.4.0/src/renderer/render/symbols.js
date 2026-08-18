/* Harness Designer - SVG sembol kütüphanesi
 *
 * ÇİZİM KURALI
 *   Konektör ve terminal sembolleri, KABLO ÇIKIŞ NOKTASI (0,0) olacak şekilde
 *   çizilir; gövde -X yönünde uzanır. flip=true ile yatay aynalanır.
 *   Buşon / backshell sembolleri (0,0)'dan +X yönünde (kabloya doğru) uzanır.
 *
 *   Eleman (diyot, direnç...) sembolleri merkezlenmiş çizilir; bağlantı uçları
 *   -X ve +X yönlerindedir.
 */
(function () {
  function r(x, y, w, h, cls) {
    return '<rect x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" class="' + (cls || 'as-body') + '" />';
  }
  function ln(x1, y1, x2, y2, cls) {
    return '<line x1="' + x1 + '" y1="' + y1 + '" x2="' + x2 + '" y2="' + y2 + '" class="' + (cls || 'as-detail') + '" />';
  }
  function ci(cx, cy, rad, cls) {
    return '<circle cx="' + cx + '" cy="' + cy + '" r="' + rad + '" class="' + (cls || 'as-body') + '" />';
  }
  function pth(d, cls) {
    return '<path d="' + d + '" class="' + (cls || 'as-body') + '" />';
  }
  function taper(x1, h1, x2, h2, cls) {
    return pth('M ' + x1 + ' ' + (-h1 / 2) + ' L ' + x2 + ' ' + (-h2 / 2) +
      ' L ' + x2 + ' ' + (h2 / 2) + ' L ' + x1 + ' ' + (h1 / 2) + ' Z', cls);
  }

  /* ================= Konektör gövdeleri ================= */

  function circularPlug() {
    const H = 34, L = 64;
    let s = '';
    s += r(-L, -H / 2, 7, H);
    s += r(-L + 7, -H / 2 - 3.5, 22, H + 7);
    for (let i = 1; i < 7; i++) s += ln(-L + 7 + i * 3, -H / 2 - 3.5, -L + 7 + i * 3, H / 2 + 3.5);
    s += r(-L + 29, -H / 2, 17, H);
    s += r(-L + 46, -H / 2 + 5, 11, H - 10);
    s += taper(-L + 57, H - 10, 0, 12);
    return { svg: s, len: L, h: H + 7 };
  }

  function circularReceptacle() {
    const H = 34, L = 60;
    let s = '';
    s += r(-L, -H / 2 - 8, 8, H + 16);
    s += ci(-L + 4, -H / 2 - 4, 2.2, 'as-hole');
    s += ci(-L + 4, H / 2 + 4, 2.2, 'as-hole');
    s += r(-L + 8, -H / 2, 22, H);
    s += r(-L + 30, -H / 2 + 5, 12, H - 10);
    s += taper(-L + 42, H - 10, 0, 12);
    return { svg: s, len: L, h: H + 16 };
  }

  function dsub() {
    const H = 30, L = 58;
    let s = '';
    s += pth('M ' + (-L) + ' ' + (-H / 2 + 5) + ' L ' + (-L + 11) + ' ' + (-H / 2) +
      ' L ' + (-L + 11) + ' ' + (H / 2) + ' L ' + (-L) + ' ' + (H / 2 - 5) + ' Z');
    s += r(-L + 11, -H / 2 - 5, 18, H + 10);
    s += ci(-L + 20, -H / 2 - 5, 2.6, 'as-hole');
    s += ci(-L + 20, H / 2 + 5, 2.6, 'as-hole');
    s += taper(-L + 29, H, 0, 12);
    return { svg: s, len: L, h: H + 10 };
  }

  function microD() {
    const H = 20, L = 46;
    let s = '';
    s += pth('M ' + (-L) + ' ' + (-H / 2 + 3) + ' L ' + (-L + 8) + ' ' + (-H / 2) +
      ' L ' + (-L + 8) + ' ' + (H / 2) + ' L ' + (-L) + ' ' + (H / 2 - 3) + ' Z');
    s += r(-L + 8, -H / 2 - 4, 14, H + 8);
    s += taper(-L + 22, H, 0, 9);
    return { svg: s, len: L, h: H + 8 };
  }

  function rectHousing() {
    const H = 26, L = 46;
    let s = '';
    s += r(-L, -H / 2, 28, H);
    s += pth('M ' + (-L + 7) + ' ' + (-H / 2) + ' L ' + (-L + 7) + ' ' + (-H / 2 - 6) +
      ' L ' + (-L + 20) + ' ' + (-H / 2 - 6) + ' L ' + (-L + 20) + ' ' + (-H / 2));
    s += taper(-L + 28, H, 0, 10);
    return { svg: s, len: L, h: H + 6 };
  }

  function headerConnector() {
    const H = 24, L = 44;
    let s = r(-L, -H / 2, 20, H);
    for (let i = 0; i < 4; i++) s += ln(-L - 6, -H / 2 + 4 + i * 5.3, -L, -H / 2 + 4 + i * 5.3, 'as-body-line');
    s += taper(-L + 20, H, 0, 10);
    return { svg: s, len: L + 6, h: H };
  }

  function coaxConnector() {
    const H = 22, L = 54;
    let s = '';
    s += ln(-L - 7, 0, -L, 0, 'as-body-line');
    s += r(-L, -H / 2, 10, H);
    s += r(-L + 10, -H / 2 - 3.5, 15, H + 7);
    for (let i = 1; i < 5; i++) s += ln(-L + 10 + i * 3, -H / 2 - 3.5, -L + 10 + i * 3, H / 2 + 3.5);
    s += r(-L + 25, -H / 2 + 3, 17, H - 6);
    s += taper(-L + 42, H - 6, 0, 9);
    return { svg: s, len: L + 7, h: H + 7 };
  }

  /* ================= Terminal sembolleri ================= */

  function ringTerminal() {
    const L = 40;
    let s = ci(-L + 12, 0, 11.5);
    s += ci(-L + 12, 0, 5, 'as-hole');
    s += r(-L + 21, -5.5, 19, 11);
    s += ln(-L + 26, -5.5, -L + 26, 5.5);
    return { svg: s, len: L, h: 23 };
  }

  function spadeTerminal() {
    const L = 40;
    let s = pth('M ' + (-L) + ' -10 L ' + (-L + 16) + ' -10 L ' + (-L + 16) + ' -3.5 L ' + (-L + 7) + ' -3.5 ' +
      'L ' + (-L + 7) + ' 3.5 L ' + (-L + 16) + ' 3.5 L ' + (-L + 16) + ' 10 L ' + (-L) + ' 10 Z');
    s += r(-L + 16, -5.5, 24, 11);
    s += ln(-L + 24, -5.5, -L + 24, 5.5);
    return { svg: s, len: L, h: 20 };
  }

  function bananaPlug() {
    const L = 44;
    let s = r(-L, -5, 24, 10);
    for (let i = 1; i < 4; i++) s += ln(-L + i * 6, -5, -L + i * 6, 5);
    s += r(-L + 24, -7, 20, 14);
    return { svg: s, len: L, h: 14 };
  }

  function ferrule() {
    const L = 30;
    let s = r(-L, -4.5, 20, 9);
    for (let i = 1; i < 4; i++) s += ln(-L + i * 5, -4.5, -L + i * 5, 4.5);
    s += r(-L + 20, -6, 10, 12, 'as-boot');   /* yalıtım yakası */
    return { svg: s, len: L, h: 12 };
  }

  /* Erkek hızlı bağlantı (faston bıçak ucu) */
  function fastonMale() {
    const L = 40;
    let s = r(-L, -6.3, 22, 12.6);
    s += ci(-L + 11, 0, 2.6, 'as-hole');
    s += pth('M ' + (-L + 22) + ' -6.3 L ' + (-L + 27) + ' -5.5 L ' + (-L + 27) + ' 5.5 L ' + (-L + 22) + ' 6.3 Z');
    s += r(-L + 27, -5.5, 13, 11);
    s += ln(-L + 33, -5.5, -L + 33, 5.5);
    return { svg: s, len: L, h: 13 };
  }

  /* Dişi hızlı bağlantı (faston yuva) */
  function fastonFemale() {
    const L = 42;
    let s = pth('M ' + (-L) + ' -8 L ' + (-L + 24) + ' -8 L ' + (-L + 24) + ' 8 L ' + (-L) + ' 8 Z');
    s += pth('M ' + (-L + 3) + ' -4.6 L ' + (-L + 21) + ' -4.6 L ' + (-L + 21) + ' 4.6 L ' + (-L + 3) + ' 4.6 Z', 'as-hole');
    s += ln(-L + 8, -8, -L + 8, -4.6);
    s += ln(-L + 8, 4.6, -L + 8, 8);
    s += r(-L + 24, -5.5, 18, 11);
    s += ln(-L + 31, -5.5, -L + 31, 5.5);
    return { svg: s, len: L, h: 16 };
  }

  function pinTerminal() {
    const L = 38;
    let s = ln(-L, 0, -L + 16, 0, 'as-body-line');
    s += pth('M ' + (-L + 16) + ' -4 L ' + (-L + 20) + ' -5.5 L ' + (-L + 20) + ' 5.5 L ' + (-L + 16) + ' 4 Z');
    s += r(-L + 20, -5.5, 18, 11);
    s += ln(-L + 27, -5.5, -L + 27, 5.5);
    return { svg: s, len: L, h: 11 };
  }

  function buttSplice() {
    const L = 36;
    let s = r(-L, -6, L, 12);
    s += ln(-L + 12, -6, -L + 12, 6);
    s += ln(-L + 24, -6, -L + 24, 6);
    s += ln(-L - 8, 0, -L, 0, 'as-body-line');
    return { svg: s, len: L + 8, h: 12 };
  }

  function alligatorClip() {
    const L = 46;
    let s = pth('M ' + (-L) + ' -9 L ' + (-L + 18) + ' -3 L ' + (-L + 26) + ' -4.5 L ' + (-L + 26) + ' -1 L ' + (-L + 14) + ' 0 Z');
    s += pth('M ' + (-L) + ' 9 L ' + (-L + 18) + ' 3 L ' + (-L + 26) + ' 4.5 L ' + (-L + 26) + ' 1 L ' + (-L + 14) + ' 0 Z');
    s += r(-L + 26, -6, 20, 12, 'as-boot');
    return { svg: s, len: L, h: 18 };
  }

  function openEnd() {
    const L = 22;
    let s = '';
    for (let i = -2; i <= 2; i++) s += ln(0, i * 1.6, -L, i * 3.8, 'as-strand');
    return { svg: s, len: L, h: 16 };
  }

  function heatShrinkCap() {
    const L = 28;
    const s = pth('M 0 -7 L ' + (-L + 8) + ' -6 Q ' + (-L) + ' -6 ' + (-L) + ' 0 Q ' + (-L) + ' 6 ' + (-L + 8) + ' 6 L 0 7 Z', 'as-boot');
    return { svg: s, len: L, h: 14 };
  }

  const SYMBOLS = {
    'circular-plug': { label: 'Dairesel Fiş (Circular Plug)', group: 'Konektör', draw: circularPlug },
    'circular-receptacle': { label: 'Dairesel Priz (Receptacle)', group: 'Konektör', draw: circularReceptacle },
    'dsub': { label: 'D-Sub', group: 'Konektör', draw: dsub },
    'micro-d': { label: 'Micro-D', group: 'Konektör', draw: microD },
    'rect-housing': { label: 'Dikdörtgen Gövde (Molex / JST / Deutsch)', group: 'Konektör', draw: rectHousing },
    'header': { label: 'Kart Üstü Header', group: 'Konektör', draw: headerConnector },
    'coax': { label: 'Koaksiyel / RF (BNC-TNC-SMA)', group: 'Konektör', draw: coaxConnector },
    'ring-terminal': { label: 'Halka Uç (Ring)', group: 'Terminal', draw: ringTerminal },
    'spade-terminal': { label: 'Çatal Uç (Spade)', group: 'Terminal', draw: spadeTerminal },
    'ferrule': { label: 'Yüksük (Ferrule)', group: 'Terminal', draw: ferrule },
    'faston-male': { label: 'Erkek Hızlı Bağlantı (Faston)', group: 'Terminal', draw: fastonMale },
    'faston-female': { label: 'Dişi Hızlı Bağlantı (Faston)', group: 'Terminal', draw: fastonFemale },
    'pin-terminal': { label: 'Pim Uç (Pin Terminal)', group: 'Terminal', draw: pinTerminal },
    'butt-splice': { label: 'Ek Manşonu (Butt Splice)', group: 'Terminal', draw: buttSplice },
    'banana-plug': { label: 'Muz Fiş (Banana)', group: 'Terminal', draw: bananaPlug },
    'alligator-clip': { label: 'Timsah Klips', group: 'Terminal', draw: alligatorClip },
    'open-end': { label: 'Açık Uç', group: 'Terminal', draw: openEnd },
    'heatshrink-cap': { label: 'Yalıtımlı Kapak', group: 'Terminal', draw: heatShrinkCap }
  };

  /* ================= Buşon / Backshell ================= */

  function bootStraight(L) {
    let s = pth('M 0 -8 L ' + L + ' -5.5 L ' + L + ' 5.5 L 0 8 Z', 'as-boot');
    for (let i = 1; i < 3; i++) s += ln(i * L / 3, -7.4 + i * 0.5, i * L / 3, 7.4 - i * 0.5);
    return s;
  }
  function bootAngled(L) {
    let s = pth('M 0 -8 L ' + (L * 0.55) + ' -8 L ' + L + ' -2 L ' + L + ' 6 L ' + (L * 0.5) + ' 8 L 0 8 Z', 'as-boot');
    s += ln(L * 0.55, -8, L * 0.5, 8);
    return s;
  }
  function boot90(L) {
    let s = pth('M 0 -9 L ' + L + ' -9 L ' + L + ' 9 L ' + (L * 0.55) + ' 9 L ' + (L * 0.55) + ' 5 L 0 8 Z', 'as-boot');
    s += ln(L * 0.55, -9, L * 0.55, 5);
    return s;
  }
  function bootShrink(L) {
    return pth('M 0 -7.5 Q ' + (L * 0.5) + ' -7 ' + L + ' -4.5 L ' + L + ' 4.5 Q ' + (L * 0.5) + ' 7 0 7.5 Z', 'as-boot');
  }
  /* EMI bantlı backshell: gövde + bant halkaları */
  function backshellEmi(L) {
    let s = pth('M 0 -9 L ' + (L * 0.7) + ' -8 L ' + L + ' -6 L ' + L + ' 6 L ' + (L * 0.7) + ' 8 L 0 9 Z', 'as-boot');
    s += r(L * 0.68, -8.6, 3.2, 17.2, 'as-emi-band');
    s += r(L * 0.84, -7.6, 3.2, 15.2, 'as-emi-band');
    return s;
  }
  function backshellStrain(L) {
    let s = pth('M 0 -9 L ' + (L * 0.6) + ' -9 L ' + (L * 0.6) + ' 9 L 0 9 Z', 'as-boot');
    s += r(L * 0.6, -7, L * 0.4, 14, 'as-boot');
    s += ln(L * 0.72, -7, L * 0.72, 7);
    s += ln(L * 0.86, -7, L * 0.86, 7);
    return s;
  }

  const BOOT_SYMBOLS = {
    'none': null,
    'straight': { len: 30, draw: bootStraight },
    'angle45': { len: 30, draw: bootAngled },
    'angle90': { len: 26, draw: boot90 },
    'heatshrink': { len: 28, draw: bootShrink },
    'molded': { len: 32, draw: bootShrink }
  };

  const BACKSHELL_SYMBOLS = {
    'none': null,
    'straight': { len: 26, draw: bootStraight },
    'angle45': { len: 28, draw: bootAngled },
    'angle90': { len: 26, draw: boot90 },
    'emi-band': { len: 34, draw: backshellEmi },
    'emi-shrink': { len: 30, draw: bootShrink },
    'strain-relief': { len: 32, draw: backshellStrain },
    'self-locking': { len: 28, draw: bootStraight }
  };

  /* ================= Hat üstü elemanlar (merkezlenmiş) ================= */

  function compDiode() {
    let s = pth('M -8 -8 L 8 0 L -8 8 Z');
    s += ln(8, -8, 8, 8, 'as-body-line');
    s += ln(-16, 0, -8, 0, 'as-body-line');
    s += ln(8, 0, 16, 0, 'as-body-line');
    return { svg: s, w: 32, h: 18 };
  }
  function compLed() {
    const d = compDiode();
    let s = d.svg;
    s += ln(2, -11, 8, -17, 'as-detail');
    s += ln(7, -11, 13, -17, 'as-detail');
    return { svg: s, w: 32, h: 26 };
  }
  function compResistor() {
    let s = r(-11, -6, 22, 12);
    s += ln(-16, 0, -11, 0, 'as-body-line');
    s += ln(11, 0, 16, 0, 'as-body-line');
    return { svg: s, w: 32, h: 12 };
  }
  function compCapacitor() {
    let s = ln(-3, -9, -3, 9, 'as-body-line');
    s += pth('M 3 -9 Q 8 0 3 9', 'as-body-open');
    s += ln(-16, 0, -3, 0, 'as-body-line');
    s += ln(5, 0, 16, 0, 'as-body-line');
    return { svg: s, w: 32, h: 18 };
  }
  function compFuse() {
    let s = r(-13, -6, 26, 12);
    s += ln(-13, 0, 13, 0, 'as-detail');
    s += ln(-18, 0, -13, 0, 'as-body-line');
    s += ln(13, 0, 18, 0, 'as-body-line');
    return { svg: s, w: 36, h: 12 };
  }
  function compFerrite() {
    let s = r(-10, -7, 20, 14, 'as-boot');
    s += ln(-16, 0, -10, 0, 'as-body-line');
    s += ln(10, 0, 16, 0, 'as-body-line');
    return { svg: s, w: 32, h: 14 };
  }
  function compThermistor() {
    let s = r(-11, -6, 22, 12);
    s += ln(-14, 8, 12, -8, 'as-detail');
    s += ln(-16, 0, -11, 0, 'as-body-line');
    s += ln(11, 0, 16, 0, 'as-body-line');
    return { svg: s, w: 32, h: 16 };
  }
  function compTvs() {
    let s = pth('M -8 -8 L 8 0 L -8 8 Z');
    s += pth('M 8 -8 L 12 -11 M 8 8 L 4 11', 'as-body-line');
    s += ln(8, -8, 8, 8, 'as-body-line');
    s += ln(-16, 0, -8, 0, 'as-body-line');
    s += ln(8, 0, 16, 0, 'as-body-line');
    return { svg: s, w: 32, h: 22 };
  }
  function compRelay() {
    let s = r(-16, -14, 32, 28);
    s += r(-11, -9, 8, 18, 'as-boot');
    s += ln(2, -8, 12, -8, 'as-body-line');
    s += ln(2, 2, 12, -5, 'as-body-line');
    s += ln(2, 8, 12, 8, 'as-body-line');
    return { svg: s, w: 32, h: 28 };
  }
  function compSwitch() {
    let s = ci(-9, 0, 2.4);
    s += ci(9, 0, 2.4);
    s += ln(-8, -1, 8, -8, 'as-body-line');
    s += ln(-18, 0, -11, 0, 'as-body-line');
    s += ln(11, 0, 18, 0, 'as-body-line');
    return { svg: s, w: 36, h: 18 };
  }

  const COMPONENT_SYMBOLS = {
    diode: compDiode, led: compLed, resistor: compResistor, capacitor: compCapacitor,
    fuse: compFuse, ferrite: compFerrite, thermistor: compThermistor, tvs: compTvs,
    relay: compRelay, switch: compSwitch
  };

  /* ================= Demet noktaları ================= */

  function nodeBreakout() {
    return { svg: ci(0, 0, 5, 'as-node-dot'), w: 12, h: 12 };
  }
  function nodeSplice() {
    let s = r(-14, -5, 28, 10, 'as-boot');
    s += ln(-7, -5, -7, 5);
    s += ln(7, -5, 7, 5);
    return { svg: s, w: 28, h: 10 };
  }
  function nodeJunction() {
    let s = ci(0, 0, 8);
    s += ci(0, 0, 3.4, 'as-node-dot');
    return { svg: s, w: 16, h: 16 };
  }
  function nodeGround() {
    let s = ln(0, -10, 0, 0, 'as-body-line');
    s += ln(-11, 0, 11, 0, 'as-body-line');
    s += ln(-7, 4, 7, 4, 'as-body-line');
    s += ln(-3.5, 8, 3.5, 8, 'as-body-line');
    return { svg: s, w: 22, h: 20 };
  }
  function nodeShieldTie() {
    let s = ci(0, 0, 9, 'as-shield-tie');
    s += ln(-9, 0, 9, 0, 'as-detail');
    s += ln(0, -9, 0, 9, 'as-detail');
    return { svg: s, w: 18, h: 18 };
  }

  const NODE_SYMBOLS = {
    breakout: nodeBreakout, splice: nodeSplice, junction: nodeJunction,
    ground: nodeGround, shieldTie: nodeShieldTie
  };

  /* ================= Çizim yardımcıları ================= */

  function symbolMeta(type) {
    const def = SYMBOLS[type] || SYMBOLS['circular-plug'];
    return def.draw();
  }

  function renderConnector(type, x, y, scale, flip) {
    const m = symbolMeta(type);
    const sc = scale || 1;
    const sx = (flip ? -1 : 1) * sc;
    return {
      svg: '<g transform="translate(' + x + ',' + y + ') scale(' + sx + ',' + sc + ')">' + m.svg + '</g>',
      len: m.len * sc,
      h: m.h * sc
    };
  }

  function renderBoot(bootType, x, y, scale, flip) {
    const def = BOOT_SYMBOLS[bootType];
    if (!def) return { svg: '', len: 0 };
    const sc = scale || 1;
    const sx = (flip ? -1 : 1) * sc;
    return {
      svg: '<g transform="translate(' + x + ',' + y + ') scale(' + sx + ',' + sc + ')">' + def.draw(def.len) + '</g>',
      len: def.len * sc
    };
  }

  function renderBackshell(type, x, y, scale, flip) {
    const def = BACKSHELL_SYMBOLS[type];
    if (!def) return { svg: '', len: 0 };
    const sc = scale || 1;
    const sx = (flip ? -1 : 1) * sc;
    return {
      svg: '<g transform="translate(' + x + ',' + y + ') scale(' + sx + ',' + sc + ')">' + def.draw(def.len) + '</g>',
      len: def.len * sc
    };
  }

  function renderComponent(type, x, y, scale, rotate) {
    const fn = COMPONENT_SYMBOLS[type] || compResistor;
    const m = fn();
    const sc = scale || 1;
    const rot = rotate ? ' rotate(' + rotate + ')' : '';
    return {
      svg: '<g transform="translate(' + x + ',' + y + ') scale(' + sc + ')' + rot + '">' + m.svg + '</g>',
      w: m.w * sc, h: m.h * sc
    };
  }

  function renderNode(type, x, y, scale) {
    const fn = NODE_SYMBOLS[type] || nodeBreakout;
    const m = fn();
    const sc = scale || 1;
    return {
      svg: '<g transform="translate(' + x + ',' + y + ') scale(' + sc + ')">' + m.svg + '</g>',
      w: m.w * sc, h: m.h * sc
    };
  }

  /* Terminal tipi -> sembol kimliği */
  function symbolForTerminal(type) {
    const def = (window.HSchema ? HSchema.TERMINAL_TYPES : []).find((t) => t.id === type);
    return (def && def.symbol) || 'open-end';
  }

  /* Konektör ailesi -> sembol kimliği (eski metin tabanlı kayıtlar için) */
  function symbolForTermination(t) {
    const s = String(t || '');
    if (/Ring|Halka/i.test(s)) return 'ring-terminal';
    if (/Spade|Çatal|Catal/i.test(s)) return 'spade-terminal';
    if (/Banana|Muz/i.test(s)) return 'banana-plug';
    if (/Ferrule|Yüksük|Yuksuk/i.test(s)) return 'ferrule';
    if (/Cap|Yalıtımlı|Yalitimli/i.test(s)) return 'heatshrink-cap';
    return 'open-end';
  }

  window.HSymbols = {
    SYMBOLS, BOOT_SYMBOLS, BACKSHELL_SYMBOLS, COMPONENT_SYMBOLS, NODE_SYMBOLS,
    symbolMeta, renderConnector, renderBoot, renderBackshell, renderComponent, renderNode,
    symbolForTerminal, symbolForTermination
  };
})();
