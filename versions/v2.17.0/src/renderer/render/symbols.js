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
  /* Yuvarlatılmış köşeli gövde (USB-C gibi hap biçimli ağızlar için) */
  function rr(x, y, w, h, rad, cls) {
    return '<rect x="' + x + '" y="' + y + '" width="' + w + '" height="' + h +
      '" rx="' + rad + '" class="' + (cls || 'as-body') + '" />';
  }

  /* Vidalı somun (SMA / TNC / M12): üst ve alt kenarı testere dişi profilli kutu.
   *
   * NOT — DİŞ, ÇİZGİ TARAMASIYLA DEĞİL KENAR PROFİLİYLE gösterilir.
   * Sembol SVG'si iki ayrı CSS ortamında kullanılır: montaj çiziminde
   * (.as-* sınıfları tanımlı) ve kütüphane / terminal önizlemesinde
   * (.lib-sym, .term-symbol). İkinci ortamda `line` ögelerinin çizgi rengi
   * tanımlı olmadığından ince tarama çizgileri GÖRÜNMEZ. Bu yüzden bir aileyi
   * ayırt eden ana özellik daima DOLU BİR ŞEKİL (rect / path / circle) ile
   * çizilir; çizgiler yalnızca ek ayrıntıdır.
   */
  function threadedNut(x, w, h, teeth, cls) {
    const half = h / 2, step = w / teeth, d0 = Math.min(1.6, h * 0.09);
    let d = 'M ' + x + ' ' + (-half);
    for (let i = 0; i < teeth; i++) {
      d += ' L ' + (x + i * step + step / 2) + ' ' + (-half + d0) + ' L ' + (x + (i + 1) * step) + ' ' + (-half);
    }
    d += ' L ' + (x + w) + ' ' + half;
    for (let i = teeth; i > 0; i--) {
      d += ' L ' + (x + i * step - step / 2) + ' ' + (half - d0) + ' L ' + (x + (i - 1) * step) + ' ' + half;
    }
    d += ' Z';
    return pth(d, cls);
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

  /* Kart üstü header / IDC: kutuplama çentikli koruyucu çerçeve (shroud) +
   * iki sıra pim ızgarası. 1 numaralı pim KARE pad ile işaretlenir. */
  function headerConnector() {
    const H = 28, L = 52, bw = 24;
    let s = r(-L, -H / 2, bw, H);
    s += r(-L + 3, -H / 2 + 3, bw - 6, H - 6, 'as-hole');
    /* kutuplama çentiği (üst kenar ortası) */
    s += r(-L + bw / 2 - 3.5, -H / 2 - 1, 7, 4.6, 'as-hole');
    /* 2 sıra x 4 pim; 1 numaralı pim kare */
    for (let row = 0; row < 2; row++) {
      for (let i = 0; i < 4; i++) {
        const x = -L + 6.5 + i * 3.9, y = (row ? 1 : -1) * 4.2;
        if (row === 0 && i === 0) s += r(x - 1.7, y - 1.7, 3.4, 3.4);
        else s += ci(x, y, 1.5);
      }
    }
    s += r(-L + bw, -H / 2 + 4, 12, H - 8, 'as-boot');   // kablo kelepçesi
    s += taper(-L + bw + 12, H - 8, 0, 11);
    return { svg: s, len: L, h: H };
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

  /* ================= USB ailesi =================
   * Kurgu: en soldaki blok KABUK AĞZININ silueti, sağa doğru dökme gövde ve
   * kabloya geçiş gelir. Aileler yalnızca ağız biçimiyle ayrılır:
   *   Tip A         : dikdörtgen kabuk, içinde yalıtkan dil
   *   Tip B         : kare kabuk, üst köşesi pahlı
   *   Mini-B/Micro-B: yamuk (trapez) kabuk — micro daha ince ve daha eğik
   *   Tip C         : hap (stadyum) biçimli oval kabuk
   */
  function usbA() {
    const H = 22, L = 56, head = 22;
    let s = r(-L, -H / 2, head, H);
    s += r(-L + 4, -H / 2 + 4, 14, 9, 'as-hole');          // yalıtkan dil
    for (let i = 0; i < 4; i++) {
      s += ln(-L + 6.5 + i * 3, -H / 2 + 5.2, -L + 6.5 + i * 3, -H / 2 + 11.8, 'as-detail');
    }
    s += r(-L + head, -H / 2 - 2.5, 20, H + 5);            // dökme gövde
    s += taper(-L + head + 20, H + 5, 0, 11);
    return { svg: s, len: L, h: H + 5 };
  }

  function usbB() {
    const H = 24, L = 54, head = 20, x0 = -L;
    let s = pth('M ' + x0 + ' ' + (-H / 2 + 7) + ' L ' + (x0 + 7) + ' ' + (-H / 2) +
      ' L ' + (x0 + head) + ' ' + (-H / 2) + ' L ' + (x0 + head) + ' ' + (H / 2) +
      ' L ' + x0 + ' ' + (H / 2) + ' Z');
    s += r(x0 + 4, -H / 2 + 8, 12, H - 12, 'as-hole');      // yalıtkan gövde
    for (let row = 0; row < 2; row++) {
      for (let i = 0; i < 2; i++) s += ci(x0 + 7 + i * 6, (row ? 1 : -1) * 3.4, 1.4);
    }
    s += r(x0 + head, -H / 2 - 2, 18, H + 4);
    s += taper(x0 + head + 18, H + 4, 0, 11);
    return { svg: s, len: L, h: H + 4 };
  }

  /* Mini-B / Micro-B ortak gövdesi: ağız trapez, kontaklar 5 adet */
  function usbTrapezoid(L, hFront, hBack, head, bodyLen) {
    let s = pth('M ' + (-L) + ' ' + (-hFront / 2) + ' L ' + (-L + head) + ' ' + (-hBack / 2) +
      ' L ' + (-L + head) + ' ' + (hBack / 2) + ' L ' + (-L) + ' ' + (hFront / 2) + ' Z');
    const f = hFront / 2 - 1.8, b = hBack / 2 - 1.8;
    s += pth('M ' + (-L + 2.5) + ' ' + (-f) + ' L ' + (-L + head - 2.5) + ' ' + (-b) +
      ' L ' + (-L + head - 2.5) + ' ' + b + ' L ' + (-L + 2.5) + ' ' + f + ' Z', 'as-hole');
    for (let i = 0; i < 5; i++) {
      const x = -L + 4 + i * ((head - 9) / 4);
      s += ln(x, -1.8, x, 1.8, 'as-detail');
    }
    s += r(-L + head, -hBack / 2 - 2, bodyLen, hBack + 4);
    s += taper(-L + head + bodyLen, hBack + 4, 0, 10);
    return { svg: s, len: L, h: hBack + 4 };
  }
  function usbMiniB() { return usbTrapezoid(52, 10, 19, 17, 18); }
  function usbMicroB() { return usbTrapezoid(48, 7, 16, 15, 16); }

  function usbC() {
    const H = 15, L = 54, head = 22;
    const rad = H / 2;
    let s = pth('M ' + (-L + head) + ' ' + (-rad) + ' L ' + (-L + rad) + ' ' + (-rad) +
      ' A ' + rad + ' ' + rad + ' 0 0 0 ' + (-L + rad) + ' ' + rad +
      ' L ' + (-L + head) + ' ' + rad + ' Z');
    s += rr(-L + 4, -H / 2 + 3.2, 14, H - 6.4, (H - 6.4) / 2, 'as-hole');
    s += r(-L + head, -H / 2 - 5, 20, H + 10);
    s += taper(-L + head + 20, H + 10, 0, 11);
    return { svg: s, len: L, h: H + 10 };
  }

  /* ================= Modüler jak (RJ45 / RJ11) =================
   * Kilit dili ön alt köşeden arkaya doğru yükselen kama olarak çizilir;
   * kontak yuvaları dilin KARŞI yüzünde, ön yüze yakın durur. */
  function modularPlug(slots, H, L) {
    const head = 26, boot = 14;
    let s = r(-L, -H / 2, head, H);
    s += pth('M ' + (-L + 4) + ' ' + (-H / 2) + ' L ' + (-L + 6) + ' ' + (-H / 2 - 7) +
      ' L ' + (-L + 21) + ' ' + (-H / 2 - 9) + ' L ' + (-L + 21) + ' ' + (-H / 2) + ' Z', 'as-boot');
    const step = (head - 8) / slots;
    for (let i = 0; i < slots; i++) {
      const x = -L + 4 + i * step + step / 2;
      s += ln(x, H / 2 - 9, x, H / 2 - 1.5, 'as-detail');
    }
    s += r(-L + 5, H / 2 - 9.5, head - 10, 8.5, 'as-hole');  // kontak bloğu
    s += r(-L + head, -H / 2 + 2, boot, H - 4, 'as-boot');   // kablo koruması
    s += taper(-L + head + boot, H - 4, 0, 11);
    return { svg: s, len: L, h: H + 9 };
  }
  function rj45Plug() { return modularPlug(8, 26, 54); }
  function rj11Plug() { return modularPlug(6, 22, 50); }

  /* ================= Koaksiyel aileler ================= */

  /* BNC: bayonet bilezikli — bilezikte iki adet J biçimli yuva */
  function bncConnector() {
    const H = 24, L = 58;
    let s = r(-L - 8, -1.7, 8, 3.4);                    // merkez kontak
    s += r(-L, -H / 2 + 5, 12, H - 10);                 // yalıtkan ön yüz
    s += r(-L + 12, -H / 2, 18, H);                     // bayonet bileziği
    [-1, 1].forEach((sy) => {
      const y0 = sy * (H / 2);
      s += pth('M ' + (-L + 15) + ' ' + y0 + ' L ' + (-L + 15) + ' ' + (y0 - sy * 6.5) +
        ' L ' + (-L + 25) + ' ' + (y0 - sy * 6.5) + ' L ' + (-L + 25) + ' ' + (y0 - sy * 4) +
        ' L ' + (-L + 18) + ' ' + (y0 - sy * 4) + ' L ' + (-L + 18) + ' ' + y0 + ' Z', 'as-hole');
    });
    s += r(-L + 30, -H / 2 + 4, 14, H - 8);
    s += taper(-L + 44, H - 8, 0, 10);
    return { svg: s, len: L + 8, h: H };
  }

  /* SMA / TNC: vidalı somunlu — merkez kontak görünür */
  function coaxThreaded() {
    const H = 22, L = 56;
    let s = r(-L - 7, -1.5, 7, 3);                      // merkez kontak
    s += r(-L, -H / 2 + 4, 7, H - 8);                   // yalıtkan
    s += threadedNut(-L + 7, 19, H, 9);                 // vidalı somun
    s += r(-L + 26, -H / 2 + 4, 14, H - 8);
    s += taper(-L + 40, H - 8, 0, 9);
    return { svg: s, len: L + 7, h: H };
  }

  /* ================= Endüstriyel yuvarlak (M12 / M8) =================
   * Dairesel MIL konektöründen AYRILIR: kavrama tırtılı yerine vida dişi
   * profili ve conta (O-ring) bandı çizilir. */
  function m12Connector() {
    const H = 26, L = 56;
    let s = r(-L, -H / 2 + 4, 6, H - 8);                // yalıtkan yüz
    s += threadedNut(-L + 6, 22, H, 10);                // dişli kaplin somunu
    s += r(-L + 28, -H / 2 + 1, 6, H - 2, 'as-boot');   // conta (O-ring)
    s += r(-L + 34, -H / 2 + 3, 8, H - 6);              // dökme gövde
    s += taper(-L + 42, H - 6, 0, 12);
    return { svg: s, len: L, h: H };
  }

  /* ================= Klemens (terminal blok) =================
   * kind: 'screw' (DIN ray vidalı) | 'spring' (DIN ray yaylı/geçmeli)
   *       'plug' (fişli / Combicon) | 'barrier' (baryer şeridi) */
  function terminalBlock(kind) {
    const H = 30, L = 46, bw = 30;
    let s = r(-L, -H / 2, bw, H);
    if (kind === 'screw' || kind === 'barrier') {
      s += ci(-L + 11, -H / 2 + 9, 5);                          // vida başı
      s += r(-L + 8.2, -H / 2 + 8, 5.6, 2, 'as-hole');          // vida yarığı
    }
    if (kind === 'spring') {
      s += pth('M ' + (-L + 6) + ' ' + (-H / 2 + 2) + ' L ' + (-L + 17) + ' ' + (-H / 2 + 2) +
        ' L ' + (-L + 14) + ' ' + (-H / 2 + 13) + ' L ' + (-L + 9) + ' ' + (-H / 2 + 13) + ' Z', 'as-boot');
    }
    if (kind === 'barrier') {
      s += r(-L + 1.5, -H / 2 - 5, 3.5, 6);                     // baryer duvarları
      s += r(-L + bw - 5, -H / 2 - 5, 3.5, 6);
    }
    s += r(-L + 6, 1.5, bw - 11, 6, 'as-hole');                 // iletken yolu
    if (kind === 'screw' || kind === 'spring') {
      s += pth('M ' + (-L + 4) + ' ' + (H / 2) + ' L ' + (-L + 4) + ' ' + (H / 2 + 7) +
        ' L ' + (-L + bw - 4) + ' ' + (H / 2 + 7) + ' L ' + (-L + bw - 4) + ' ' + (H / 2) + ' Z', 'as-boot');
      s += r(-L + 8, H / 2 + 2.4, bw - 16, 4.2, 'as-hole');     // DIN 35 ray kanalı
    }
    if (kind === 'plug') {
      s += ci(-L + 11, -H / 2 + 9, 5);                                       // vida başı
      s += r(-L + 8.2, -H / 2 + 8, 5.6, 2, 'as-hole');
      [-1, 1].forEach((sy) => { s += r(-L - 8, sy * 5 - 1.7, 8, 3.4); });   // fiş bıçakları
    }
    s += taper(-L + bw, H, 0, 11);
    return { svg: s, len: kind === 'plug' ? L + 8 : L, h: H + 14 };
  }

  /* ================= Şebeke gücü / ses / güç dağıtımı ================= */

  /* IEC 60320 C13/C14: üst köşeleri pahlı gövde + 3 kontak yuvası */
  function iecPower() {
    const H = 26, L = 52, head = 20;
    let s = pth('M ' + (-L) + ' ' + (-H / 2 + 7) + ' L ' + (-L + 7) + ' ' + (-H / 2) +
      ' L ' + (-L + head) + ' ' + (-H / 2) + ' L ' + (-L + head) + ' ' + (H / 2) +
      ' L ' + (-L) + ' ' + (H / 2) + ' Z');
    [-5.5, 0.5, 6.5].forEach((dy) => { s += r(-L + 5, dy - 1.8, 9, 3.6, 'as-hole'); });
    s += r(-L + head, -H / 2 + 2, 16, H - 4);
    s += taper(-L + head + 16, H - 4, 0, 11);
    return { svg: s, len: L, h: H };
  }

  /* XLR: kilit mandallı yuvarlak gövde + görünür kontaklar */
  function xlrConnector() {
    const H = 30, L = 58, head = 18;
    let s = r(-L, -H / 2, head, H);
    [-8.5, 0, 8.5].forEach((dy) => { s += ci(-L + 9, dy, 3.4, 'as-hole'); });
    s += r(-L + 4, -H / 2 - 5, 10, 5, 'as-boot');       // kilit mandalı düğmesi
    s += r(-L + head, -H / 2 + 3, 20, H - 6);
    s += taper(-L + head + 20, H - 6, 0, 12);
    return { svg: s, len: L, h: H + 5 };
  }

  /* Jak (TRS): uç (tip) - halka (ring) - gövde (sleeve) */
  function jackTrs() {
    const L = 52;
    let s = pth('M ' + (-L + 8) + ' -4.6 L ' + (-L + 2.5) + ' -3.6 Q ' + (-L) + ' 0 ' +
      (-L + 2.5) + ' 3.6 L ' + (-L + 8) + ' 4.6 Z');
    s += r(-L + 8, -4.6, 2.6, 9.2, 'as-hole');          // yalıtkan boğaz
    s += r(-L + 10.6, -4.6, 7, 9.2);                    // halka (ring)
    s += r(-L + 17.6, -4.6, 2.6, 9.2, 'as-hole');       // yalıtkan boğaz
    s += r(-L + 20.2, -4.6, 10, 9.2);                   // gövde (sleeve)
    s += r(-L + 30.2, -8.5, 12, 17);                    // metal gövde
    s += taper(-L + 42.2, 17, 0, 10, 'as-boot');
    return { svg: s, len: L, h: 17 };
  }

  /* Anderson Powerpole: iki geçmeli gövde (hermafrodit) */
  function powerpole() {
    const H = 26, L = 46, bw = 26;
    let s = r(-L, -H / 2, bw, H / 2 - 1);
    s += r(-L, 1, bw, H / 2 - 1);
    s += r(-L + 3, -H / 2 + 3, 9, H / 2 - 7, 'as-hole');
    s += r(-L + 3, 4, 9, H / 2 - 7, 'as-hole');
    s += taper(-L + bw, H, 0, 12);
    return { svg: s, len: L, h: H };
  }

  /* Bıçak sigorta yuvası (ATO / ATC): yuva + sigorta gövdesi + bıçaklar */
  function fuseHolder() {
    const H = 28, L = 50, bw = 32;
    let s = r(-L, -H / 2, bw, H);
    s += pth('M ' + (-L + 8) + ' ' + (-H / 2 + 3) + ' L ' + (-L + 24) + ' ' + (-H / 2 + 3) +
      ' L ' + (-L + 24) + ' 2 L ' + (-L + 20) + ' 6 L ' + (-L + 12) + ' 6 L ' + (-L + 8) + ' 2 Z', 'as-boot');
    s += r(-L + 10.6, 5, 3.4, 7, 'as-hole');
    s += r(-L + 18, 5, 3.4, 7, 'as-hole');
    s += taper(-L + bw, H, 0, 11);
    return { svg: s, len: L, h: H };
  }

  /* Ağır hizmet muhafazası (Harting Han): kollu kilitler + kablo rakoru */
  function heavyDuty() {
    const H = 36, L = 58, bw = 30;
    let s = r(-L, -H / 2, bw, H);
    s += r(-L + 4, -H / 2 + 4, bw - 8, H - 8, 'as-hole');
    s += r(-L + 6, -H / 2 - 5, 15, 5, 'as-boot');
    s += r(-L + 6, H / 2, 15, 5, 'as-boot');
    s += r(-L + bw, -9, 14, 18, 'as-boot');
    s += taper(-L + bw + 14, 18, 0, 12);
    return { svg: s, len: L, h: H + 10 };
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

  /* Dişi hızlı bağlantı (faston yuva — ör. 6,3 mm bıçak için düz tip)
   *
   * Kovan ağzı huni biçiminde açılır (bıçağın girdiği taraf), gövdenin
   * ortasında bıçağı tutan gamze (dimple) çizilir, arkada kıvırma kovanı
   * yer alır. Bu siluet erkek bıçak ucundan (fastonMale) bakışta ayrılır. */
  function fastonFemale() {
    const L = 44;
    /* kovan gövdesi; ağız kısa bir huniyle açılır */
    let s = pth('M ' + (-L) + ' -9 L ' + (-L + 4) + ' -7 L ' + (-L + 24) + ' -7 ' +
      'L ' + (-L + 24) + ' 7 L ' + (-L + 4) + ' 7 L ' + (-L) + ' 9 Z');
    /* bıçak yuvası: sabit yükseklikte boşluk */
    s += r(-L + 1.5, -3.4, 20, 6.8, 'as-hole');
    /* tutucu gamzeler (dimple): yuvanın içine doğru çıkıntı */
    s += ci(-L + 13, -3.4, 1.6);
    s += ci(-L + 13, 3.4, 1.6);
    /* kıvırma kovanı */
    s += r(-L + 24, -5.5, 20, 11);
    s += ln(-L + 32, -5.5, -L + 32, 5.5);
    return { svg: s, len: L, h: 18 };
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

  /* ================= Raf & panel modüler (ARINC 600 / EN 4165 / 83733) ======
   * Aviyonik rafı konektörü. rect-housing'ten AYRI bir sembol olmasının
   * gerekçesi İKİ KILAVUZ PİMİDİR: konektör rafa körlemesine (blind mate)
   * girer, hizalamayı kilit dili değil bu pimler yapar. Genel dikdörtgen
   * gövdeyle çizilirse montaj çiziminde "elle takılıp kilitlenen bir
   * muhafaza" gibi okunur ki takma yöntemi bambaşkadır. Kabuğun içindeki
   * yatay bloklar MODÜLER insert yuvalarıdır (sinyal / güç / koaksiyel
   * modülleri ayrı ayrı takılır).
   *
   * TEK SEMBOL, ÜÇ AİLE: ARINC 600, EN 4165 ve MIL-DTL-83733 farklı
   * şartnamelerdir ama montaj çizimi açısından üçü de "kılavuz pimli, modüler
   * insertli raf konektörü"dür. Her biri için ayrı sembol çizmek kopya varyant
   * üretmek olurdu; aileyi parça numarası ve kayıt adı ayırır. */
  function rackPanel() {
    const H = 46, L = 64, bw = 36;
    let s = r(-L, -H / 2, bw, H);
    /* Kılavuz pimleri — ailenin ayırt edici özelliği */
    s += ci(-L + 8, -H / 2 + 8, 5);
    s += ci(-L + 8, H / 2 - 8, 5);
    /* Modüler insert yuvaları */
    for (let i = 0; i < 3; i++) s += r(-L + 16, -H / 2 + 4 + i * 13, bw - 22, 10, 'as-hole');
    s += r(-L + bw, -H / 2 + 9, 14, H - 18, 'as-boot');
    s += taper(-L + bw + 14, H - 18, 0, 14);
    return { svg: s, len: L, h: H };
  }

  /* ================= Minyatür dairesel (Mighty Mouse / 2M) =================
   * Dairesel MIL fişiyle aynı ailedendir ama gövde boyu ve çapı kabaca yarısı
   * kadardır. Ayrı sembolün gerekçesi ÖLÇEKTİR: montaj çiziminde bir 38999'un
   * yanında duran minyatür konektör aynı büyüklükte çizilirse çizim, kablo
   * demetinin gerçek görünümü hakkında yanlış bilgi verir. Kavrama somunu
   * tırtılı da daha ince adımlıdır. */
  function miniCircular() {
    const H = 22, L = 46;
    let s = r(-L, -H / 2 + 3, 5, H - 6);
    s += r(-L + 5, -H / 2 - 2.5, 16, H + 5);
    for (let i = 1; i < 8; i++) s += ln(-L + 5 + i * 2, -H / 2 - 2.5, -L + 5 + i * 2, H / 2 + 2.5);
    s += r(-L + 21, -H / 2 + 1, 9, H - 2);
    s += r(-L + 30, -H / 2 + 4, 7, H - 8);
    s += taper(-L + 37, H - 8, 0, 8);
    return { svg: s, len: L, h: H + 5 };
  }

  /* ================= Nano-D (MIL-DTL-32139) =================
   * Micro-D ile aynı D silueti ailesindendir; farkı ADIMDIR (0,635 mm'ye
   * karşı 1,27 mm). Sembolü yalnızca küçülterek çizmek işe yaramaz: montaj
   * çiziminde her sembol kendi ölçeğinde durur, küçültme fark edilmez.
   * Bu yüzden ayırt edici öge KONTAK YOĞUNLUĞUDUR — aynı ağız genişliğinde
   * Micro-D'nin iki katı kontak çizgisi — ve gövdenin daha yassı oranı.
   * Uçlardaki bosler jackscrew (vida) donanımıdır; Nano-D'de kilitleme
   * vidayla yapılır, kabuk kendi başına tutmaz. */
  function nanoD() {
    const H = 16, L = 44, head = 12;
    let s = pth('M ' + (-L) + ' ' + (-H / 2 + 2.6) + ' L ' + (-L + head) + ' ' + (-H / 2) +
      ' L ' + (-L + head) + ' ' + (H / 2) + ' L ' + (-L) + ' ' + (H / 2 - 2.6) + ' Z');
    for (let i = 0; i < 11; i++) {
      const x = -L + 1.2 + i;
      s += ln(x, -3.2, x, 3.2, 'as-detail');
    }
    s += r(-L + head, -H / 2 - 3, 12, H + 6);
    s += ci(-L + head + 6, -H / 2 - 3, 2.2, 'as-hole');   // jackscrew bosu
    s += ci(-L + head + 6, H / 2 + 3, 2.2, 'as-hole');
    s += taper(-L + head + 12, H + 6, 0, 8);
    /* h, jackscrew boslarının dış kenarını da kapsar: sembol önizlemesi
     * viewBox'ı h üzerinden simetrik kurar, dar verilirse bosler kırpılır. */
    return { svg: s, len: L, h: H + 11 };
  }

  /* ================= Push-pull dairesel (LEMO B / FGG-EGG tipi) =============
   * Kilit MEKANİZMASI dairesel MIL konektöründen bambaşkadır: vidalı somun ya
   * da bayonet yoktur, dış bilezik geriye ÇEKİLEREK açılır. Tezgâhta "somunu
   * sık" ile "bileziği geri çek" farkı yanlış işçilik demektir; bu yüzden
   * çevresel tırtıl yerine UZUNLAMASINA kilit dilleri ve kavrama olukları
   * çizilir — siluetin yönü mekanizmayı anlatır. */
  function pushPullCircular() {
    const H = 26, L = 56;
    let s = r(-L, -H / 2 + 4, 6, H - 8);                  // yalıtkan yüz
    s += r(-L + 6, -H / 2, 26, H);                        // kilit bileziği
    s += r(-L + 9, -H / 2 + 2.5, 20, 3.4, 'as-hole');     // uzunlamasına kilit dilleri
    s += r(-L + 9, H / 2 - 5.9, 20, 3.4, 'as-hole');
    for (let i = 0; i < 4; i++) s += ln(-L + 12 + i * 4, -H / 2 + 7, -L + 12 + i * 4, H / 2 - 7);
    s += r(-L + 32, -H / 2 + 5, 12, H - 10);              // arka gövde
    s += taper(-L + 44, H - 10, 0, 10);
    return { svg: s, len: L, h: H };
  }

  /* ================= Twinax / Triax =================
   * Genel koaksiyel sembolünden AYRILMALARININ nedeni kontak sayısıdır:
   *   twinax : tek ekran içinde İKİ merkez kontak (dengeli veri yolu —
   *            ör. MIL-STD-1553 sonlandırmaları)
   *   triax  : merkez kontak + İÇ EKRAN KOVANI + dış gövde (üç iletken)
   * Tek merkez kontaklı koaksiyel çizimi bu iki ailede kavite sayısını
   * yanlış gösterir; yüz diyagramıyla montaj çizimi çelişir. */
  function twinaxConnector() {
    const H = 24, L = 54;
    let s = r(-L - 8, -4.8, 8, 3.2);                    // 1. merkez kontak
    s += r(-L - 8, 1.6, 8, 3.2);                        // 2. merkez kontak
    s += r(-L, -H / 2 + 3, 8, H - 6);                   // yalıtkan yüz
    s += threadedNut(-L + 8, 18, H, 8);                 // vidalı kaplin
    s += r(-L + 26, -H / 2 + 4, 14, H - 8);
    s += taper(-L + 40, H - 8, 0, 10);
    return { svg: s, len: L + 8, h: H };
  }

  function triaxConnector() {
    const H = 26, L = 56;
    let s = r(-L - 7, -7, 7, 14, 'as-hole');            // iç kovanın ağzı
    s += r(-L - 7, -7, 7, 2.6);                         // iç ekran kovanı (üst cidar)
    s += r(-L - 7, 4.4, 7, 2.6);                        // iç ekran kovanı (alt cidar)
    s += r(-L - 12, -1.6, 12, 3.2);                     // merkez kontak
    s += r(-L, -H / 2 + 3, 9, H - 6);
    s += threadedNut(-L + 9, 17, H, 9);
    s += r(-L + 26, -H / 2 + 4, 16, H - 8);
    s += taper(-L + 42, H - 8, 0, 10);
    return { svg: s, len: L + 12, h: H };
  }

  /* Bayrak (flag) tipi hızlı bağlantı: bıçak, kabloya DİK durur. Düz
   * fastondan (fastonMale) siluetiyle ayrılır; dar hacimlerde kabloyu 90°
   * kıvırmadan bağlamak için kullanılır, yani seçim üretim yöntemini
   * değiştirir. */
  function flagTerminal() {
    const L = 36;
    let s = r(-L + 8, -23, 13, 18);            // dik duran bıçak
    s += ci(-L + 14.5, -14, 2.4, 'as-hole');
    s += r(-L + 5, -6, 18, 12);                // omuz
    s += r(-L + 23, -5.5, 13, 11);             // kıvırma kovanı
    s += ln(-L + 29, -5.5, -L + 29, 5.5);
    /* Çizim kablo ekseninin YALNIZCA ÜSTÜNE taşar (bıçak yukarı bakar) ama
     * h simetrik yorumlanır (viewBox -h/2 … +h/2); bu yüzden h, en uzak
     * noktanın İKİ KATIDIR — dar verilseydi bıçak kırpılırdı. */
    return { svg: s, len: L, h: 46 };
  }

  /* Lehimli ek manşonu (solder sleeve): manşonun ORTASINDAKİ lehim halkası
   * ısıyla erir, manşon büzüşerek ek yerini yalıtır. Kıvırmalı ek manşonundan
   * (butt-splice) bu halka ile ayrılır — ikisi farklı alet ve farklı muayene
   * kriteri ister, çizimde karışmamalıdır. */
  function solderSleeve() {
    const L = 44;
    let s = pth('M ' + (-L + 5) + ' -8 Q ' + (-L) + ' 0 ' + (-L + 5) + ' 8 L -5 8 Q 0 0 -5 -8 Z', 'as-boot');
    s += r(-L / 2 - 4, -8.6, 8, 17.2, 'as-emi-band');   // lehim halkası
    s += ln(-L - 8, 0, -L + 5, 0, 'as-body-line');      // giren damar
    return { svg: s, len: L + 8, h: 18 };
  }

  /* Paralel ek (parallel splice): birden çok damar TEK kovanda birleşir.
   * butt-splice iki damarı uç uca ekler; bu sembol dallanmayı gösterir.
   * İkisi karıştırılırsa kovan kesiti ve kıvırma aleti yanlış seçilir. */
  function parallelSplice() {
    const L = 42;
    let s = r(-L + 16, -7, L - 16, 14);
    s += ln(-L + 24, -7, -L + 24, 7);
    s += ln(-L + 33, -7, -L + 33, 7);
    [-1, 0, 1].forEach((k) => { s += ln(-L - 6, k * 7, -L + 16, k * 3, 'as-strand'); });
    return { svg: s, len: L + 6, h: 20 };
  }

  /* Ekranlı çok damarlı kablo ucu: kılıf soyulur, ekran örgüsü GERİ KIVRILIR
   * ve bant / manşon altında sonlandırılır; damarlar örgünün önünden çıkar.
   * Ekran sonlandırmasının çizimde görünmesi "ekran nereye bağlanıyor?"
   * sorusunu üretimden ÖNCE sordurur — açık uç sembolü bu soruyu gizler. */
  function shieldedCableEnd() {
    const L = 52;
    let s = '';
    [-1, 0, 1].forEach((k) => { s += r(-L, k * 7 - 1.6, 20, 3.2, 'as-hole'); });
    s += r(-L + 20, -10, 12, 20, 'as-emi-band');        // geri kıvrılmış örgü
    s += r(-L + 32, -9, 20, 18, 'as-boot');             // dış kılıf
    return { svg: s, len: L, h: 22 };
  }

  /* Ekran sonlandırıcı (shield terminator — MIL-S-83519 tipi lehimli manşon)
   *
   * Kablonun EKRANINI yandan çıkan kısa bir uca (pigtail) lehimle aktarır.
   * Ek manşonundan (butt-splice) farkı iki damarı uç uca EKLEMEMESİDİR:
   * burada bir damar geçer, ekran ayrı bir uca döner. Askeri demetlerde bu
   * ayrı bir imalat adımıdır (ayrı ısı takımı, ayrı muayene); ek manşonuyla
   * aynı gösterilirse tezgâhta yanlış işçilik yapılır. Ayırt edici öge
   * YANDAN ÇIKAN UÇTUR. */
  function shieldTerminator() {
    const L = 46;
    let s = pth('M ' + (-L + 6) + ' -8.5 Q ' + (-L) + ' 0 ' + (-L + 6) + ' 8.5 L -6 8.5 Q 0 0 -6 -8.5 Z', 'as-boot');
    s += r(-L + 14, -8.5, 7, 17, 'as-emi-band');         // lehim halkası (ekran bandı)
    s += pth('M ' + (-L + 17) + ' 6 L ' + (-L + 24) + ' 15.5 L ' + (-L + 30) + ' 15.5 L ' + (-L + 20) + ' 5 Z');
    s += ln(-L - 8, 0, -L + 6, 0, 'as-body-line');       // geçen damar
    return { svg: s, len: L + 8, h: 32 };
  }

  const SYMBOLS = {
    'circular-plug': { label: 'Dairesel Fiş (Circular Plug)', group: 'Konektör', draw: circularPlug },
    'circular-receptacle': { label: 'Dairesel Priz (Receptacle)', group: 'Konektör', draw: circularReceptacle },
    'dsub': { label: 'D-Sub', group: 'Konektör', draw: dsub },
    'micro-d': { label: 'Micro-D', group: 'Konektör', draw: microD },
    'rect-housing': { label: 'Dikdörtgen Gövde (Molex / JST / Deutsch)', group: 'Konektör', draw: rectHousing },
    'header': { label: 'Kart Üstü Header / IDC', group: 'Konektör', draw: headerConnector },
    'coax': { label: 'Koaksiyel / RF (Genel)', group: 'Konektör', draw: coaxConnector },
    'bnc': { label: 'BNC (Bayonet Kilitli)', group: 'Konektör', draw: bncConnector },
    'sma': { label: 'SMA / TNC (Vidalı)', group: 'Konektör', draw: coaxThreaded },
    'usb-a': { label: 'USB Tip A', group: 'Konektör', draw: usbA },
    'usb-b': { label: 'USB Tip B', group: 'Konektör', draw: usbB },
    'usb-mini': { label: 'USB Mini-B', group: 'Konektör', draw: usbMiniB },
    'usb-micro': { label: 'USB Micro-B', group: 'Konektör', draw: usbMicroB },
    'usb-c': { label: 'USB Tip C', group: 'Konektör', draw: usbC },
    'rj45': { label: 'RJ45 Modüler Jak (8P8C)', group: 'Konektör', draw: rj45Plug },
    'rj11': { label: 'RJ11 / RJ12 Modüler Jak', group: 'Konektör', draw: rj11Plug },
    'm12': { label: 'M12 / M8 Endüstriyel Yuvarlak', group: 'Konektör', draw: m12Connector },
    'terminal-block': { label: 'Klemens — DIN Ray Vidalı', group: 'Konektör', draw: () => terminalBlock('screw') },
    'terminal-block-spring': { label: 'Klemens — DIN Ray Yaylı (Push-in)', group: 'Konektör', draw: () => terminalBlock('spring') },
    'terminal-block-plug': { label: 'Klemens — Fişli (Combicon)', group: 'Konektör', draw: () => terminalBlock('plug') },
    'barrier-strip': { label: 'Klemens — Baryer Şeridi', group: 'Konektör', draw: () => terminalBlock('barrier') },
    'iec-power': { label: 'IEC 60320 C13 / C14 Şebeke', group: 'Konektör', draw: iecPower },
    'xlr': { label: 'XLR (Ses / DMX)', group: 'Konektör', draw: xlrConnector },
    'jack-trs': { label: 'Jak 6.35 / 3.5 mm (TRS)', group: 'Konektör', draw: jackTrs },
    'powerpole': { label: 'Anderson Powerpole', group: 'Konektör', draw: powerpole },
    'fuse-holder': { label: 'Bıçak Sigorta Yuvası (ATO / ATC)', group: 'Konektör', draw: fuseHolder },
    'heavy-duty': { label: 'Ağır Hizmet Muhafazası (Han)', group: 'Konektör', draw: heavyDuty },
    'rack-panel': { label: 'Raf & Panel Modüler (ARINC 600 / EN 4165 / 83733)', group: 'Konektör', draw: rackPanel },
    'mini-circular': { label: 'Minyatür Dairesel (Mighty Mouse / 2M)', group: 'Konektör', draw: miniCircular },
    'nano-d': { label: 'Nano-D (MIL-DTL-32139)', group: 'Konektör', draw: nanoD },
    'push-pull': { label: 'Push-Pull Dairesel (LEMO B / FGG-EGG)', group: 'Konektör', draw: pushPullCircular },
    'twinax': { label: 'Twinax (İki Merkez Kontak)', group: 'Konektör', draw: twinaxConnector },
    'triax': { label: 'Triax (Merkez + İç Ekran Kovanı)', group: 'Konektör', draw: triaxConnector },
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
    'heatshrink-cap': { label: 'Yalıtımlı Kapak', group: 'Terminal', draw: heatShrinkCap },
    'flag-terminal': { label: 'Bayrak Tipi Hızlı Bağlantı (Flag Faston)', group: 'Terminal', draw: flagTerminal },
    'solder-sleeve': { label: 'Lehimli Ek Manşonu (Solder Sleeve)', group: 'Terminal', draw: solderSleeve },
    'parallel-splice': { label: 'Paralel Ek (Parallel Splice)', group: 'Terminal', draw: parallelSplice },
    'shielded-cable-end': { label: 'Ekranlı Çok Damarlı Kablo Ucu', group: 'Terminal', draw: shieldedCableEnd },
    /* NOT: bu sembolün karşılığı olan terminal TİPİ henüz HSchema.TERMINAL_TYPES
     * içinde yoktur (o dosya bu çalışmada başka bir ajandaydı). Tip eklenene
     * kadar sembol yalnızca kütüphane kaydı üzerinden seçilebilir. */
    'shield-terminator': { label: 'Ekran Sonlandırıcı (MIL-S-83519 Manşon)', group: 'Terminal', draw: shieldTerminator }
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

  /* ---- Açı × sonlandırma birleşimleri (yalnızca KATALOG çizimi) ----
   *
   * NEDEN BUNLAR AYRI SEMBOL: gerçek bir backshell iki bağımsız şeyi birden
   * söyler — gövdenin AÇISI (düz / 45° / 90°) ve ekranın SONLANDIRMA YÖNTEMİ
   * (bant, kelepçe, ısıyla daralan). HSchema.BACKSHELL_TYPES bir konektöre
   * yalnızca TEK bir çizim tipi bağlayabildiği için "90°, EMI bantlı" gibi bir
   * parça o listede tam karşılığını bulamaz; katalog kaydı (data/backshells.js)
   * ikisini birlikte gösteren bu sembolleri kullanır. Kısacası: BACKSHELL_TYPES
   * konektörün nasıl çizileceğini, buradaki ek anahtarlar katalog satırında
   * PARÇANIN nasıl görüneceğini belirler. Bu anahtarlar konektöre atanamaz —
   * atanabilseydi şema listesine de eklenmeleri gerekirdi. */
  function backshellEmiAngled(L) {
    let s = bootAngled(L);
    s += r(L * 0.58, -8.4, 3.2, 16.4, 'as-emi-band');
    s += r(L * 0.73, -8.0, 3.2, 15.2, 'as-emi-band');
    return s;
  }
  function backshellEmi90(L) {
    let s = boot90(L);
    s += r(L * 0.62, -9.4, 3.2, 18.8, 'as-emi-band');
    s += r(L * 0.78, -9.4, 3.2, 18.8, 'as-emi-band');
    return s;
  }
  function backshellStrainAngled(L) {
    let s = bootAngled(L);
    s += r(L * 0.55, -7.2, L * 0.42, 14.4, 'as-boot');
    s += ln(L * 0.68, -7.2, L * 0.68, 7.2);
    s += ln(L * 0.84, -7.2, L * 0.84, 7.2);
    return s;
  }
  function backshellStrain90(L) {
    let s = boot90(L);
    s += r(L * 0.58, -7.6, L * 0.4, 15.2, 'as-boot');
    s += ln(L * 0.70, -7.6, L * 0.70, 7.6);
    s += ln(L * 0.86, -7.6, L * 0.86, 7.6);
    return s;
  }

  /* Kendinden kilitli backshell: konektör tarafında yaylı kilit bileziği
   * vardır (titreşimde gevşemeyi önler).
   * DÜZELTME: bu tip eskiden düz backshell ile TIPATIP aynı çizimi
   * veriyordu; katalogda iki kayıt yan yana geldiğinde kullanıcı hangisinin
   * hangisi olduğunu göremiyordu. Ayırt edici öge bileziktir. */
  function backshellSelfLock(L) {
    let s = pth('M 0 -8.5 L ' + L + ' -5.5 L ' + L + ' 5.5 L 0 8.5 Z', 'as-boot');
    s += r(1.5, -10.5, 7, 21);
    for (let i = 1; i < 5; i++) s += ln(1.5 + i * 1.4, -10.5, 1.5 + i * 1.4, 10.5, 'as-detail');
    s += ln(L * 0.62, -7, L * 0.62, 7);
    return s;
  }

  /* Toz kapağı (protective cover): konektör YÜZÜNÜ kapatır, içinden kablo
   * geçmez — kapalı uç ve zincir (lanyard) bu yüzden çizilir. Bir backshell
   * değildir; katalogda neden durduğu data/backshells.js başlığında yazılıdır. */
  function backshellDustCover(L) {
    let s = pth('M 0 -9.5 L ' + (L * 0.6) + ' -9.5 Q ' + L + ' -9.5 ' + L + ' 0 Q ' +
      L + ' 9.5 ' + (L * 0.6) + ' 9.5 L 0 9.5 Z', 'as-boot');
    s += r(1.5, -10.5, 6, 21);
    for (let i = 0; i < 3; i++) s += ci(L * 0.3 + i * 7, 14.5, 2.8, 'as-hole');
    return s;
  }

  /* h alanı: sembolün DİKEY yayılımı. renderBoot / renderBackshell yalnızca
   * len kullanır (montaj çiziminde sembol kablo ekseni üzerinde oturur); h,
   * katalog önizlemesinin (backshellMeta) viewBox'ını doğru kurabilmesi için
   * eklendi — zincirli toz kapağı gibi aşağı taşan çizimler kırpılmasın. */
  const BOOT_SYMBOLS = {
    'none': null,
    'straight': { len: 30, h: 18, draw: bootStraight },
    'angle45': { len: 30, h: 18, draw: bootAngled },
    'angle90': { len: 26, h: 20, draw: boot90 },
    'heatshrink': { len: 28, h: 17, draw: bootShrink },
    'molded': { len: 32, h: 17, draw: bootShrink }
  };

  const BACKSHELL_SYMBOLS = {
    'none': null,
    'straight': { len: 26, h: 18, draw: bootStraight },
    'angle45': { len: 28, h: 18, draw: bootAngled },
    'angle90': { len: 26, h: 20, draw: boot90 },
    'emi-band': { len: 34, h: 20, draw: backshellEmi },
    'emi-shrink': { len: 30, h: 17, draw: bootShrink },
    'strain-relief': { len: 32, h: 20, draw: backshellStrain },
    'self-locking': { len: 28, h: 23, draw: backshellSelfLock },
    /* Katalog çizimi için açı × sonlandırma birleşimleri (yukarıdaki gerekçe) */
    'emi-band-45': { len: 32, h: 20, draw: backshellEmiAngled },
    'emi-band-90': { len: 30, h: 22, draw: backshellEmi90 },
    'strain-relief-45': { len: 34, h: 20, draw: backshellStrainAngled },
    'strain-relief-90': { len: 32, h: 22, draw: backshellStrain90 },
    'dust-cover': { len: 26, h: 36, draw: backshellDustCover }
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

  /* Buşon / backshell sembolünü ölçüleriyle birlikte döndürür (katalog ve
   * kütüphane önizlemesi için).
   *
   * NEDEN symbolMeta() KULLANILAMAZ: o fonksiyon tanımadığı kimliği SESSİZCE
   * 'circular-plug'a düşürür. Backshell kimliği ('emi-band' gibi) SYMBOLS'ta
   * bulunmadığı için kütüphanede bir backshell satırının yanında dairesel fiş
   * çizilirdi — kullanıcıya YANLIŞ PARÇA göstermek, hiç göstermemekten kötüdür.
   * Burada bilinmeyen kimlikte null döner ve çağıran taraf çizim yapmaz. */
  function backshellMeta(type) {
    const def = BACKSHELL_SYMBOLS[type] || BOOT_SYMBOLS[type];
    if (!def) return null;
    return { svg: def.draw(def.len), len: def.len, h: def.h || 20 };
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
    symbolMeta, backshellMeta,
    renderConnector, renderBoot, renderBackshell, renderComponent, renderNode,
    symbolForTerminal, symbolForTermination
  };
})();
