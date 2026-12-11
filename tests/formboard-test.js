/* Formboard (1:1 üretim şablonu) testleri
 *
 * Şablonun tek anlamı ÖLÇÜNÜN DOĞRU OLMASIDIR: baskıda 1:1 çıkmazsa tahtaya
 * çakılamaz. Bu yüzden bu paketin ağırlığı ölçek ve sayfaya bölme üzerindedir:
 *   · bilinen bir boy, çizimde tam o kadar mm yer kaplıyor mu,
 *   · SVG'nin kullanıcı birimi gerçekten 1 mm mi (width/viewBox oranı),
 *   · yapraklara bölünce içerik kayboluyor mu,
 *   · her yaprakta ölçek doğrulama cetveli var mı ve 100 mm mi,
 *   · boş / tek parçalı / bozuk projede çöküyor mu.
 */
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const R = path.resolve(__dirname, '..', 'app', 'src', 'renderer');
const store = {};
const sandbox = {
  console,
  localStorage: {
    getItem: (k) => (k in store ? store[k] : null),
    setItem: (k, v) => { store[k] = String(v); },
    removeItem: (k) => { delete store[k]; }
  },
  Date, JSON, Math, Object, Array, String, Number, Set, Map, RegExp, Boolean, Error,
  parseInt, parseFloat, isNaN, isFinite
};
sandbox.window = sandbox;
vm.createContext(sandbox);
const load = (rel) => vm.runInContext(fs.readFileSync(path.join(R, rel), 'utf8'), sandbox, { filename: rel });

['core/version.js', 'data/colors.js', 'data/contacts.js', 'data/crimpspec.js', 'core/schema.js',
  'core/numbering.js', 'render/symbols.js', 'render/face.js', 'data/library.js', 'data/inserts.js',
  'data/wirespec.js', 'data/cables.js', 'data/teststd.js', 'core/migrate.js', 'core/derive.js',
  'core/demo.js', 'render/formboard.js'].forEach(load);

const { HSchema, HDemo, HFormboard } = sandbox;

let pass = 0, fail = 0;
function t(name, fn) {
  try { fn(); pass++; console.log('  ✓ ' + name); }
  catch (e) { fail++; console.log('  ✗ ' + name + '\n      ' + e.message); }
}
function eq(a, b, m) { if (a !== b) throw new Error((m || '') + ' beklenen=' + JSON.stringify(b) + ' gelen=' + JSON.stringify(a)); }
function near(a, b, tol, m) {
  if (!(Math.abs(a - b) <= tol)) throw new Error((m || '') + ' beklenen≈' + b + ' gelen=' + a);
}
function ok(v, m) { if (!v) throw new Error(m || 'false'); }

/* İki konektör + tek kablo; boy testin verdiği değerdir. */
function iki(lengthMm) {
  const s = HSchema.createEmpty();
  const j1 = HSchema.addConnector(s, { refDes: 'J1', pinCount: 2 });
  const j2 = HSchema.addConnector(s, { refDes: 'J2', pinCount: 2 });
  HSchema.addWire(s, {
    endA: { kind: 'connector', refId: j1.id, pinId: HSchema.signalPins(j1)[0].id },
    endB: { kind: 'connector', refId: j2.id, pinId: HSchema.signalPins(j2)[0].id },
    lengthMm
  });
  return s;
}

/* Y biçimli demet: J1 → BP1 → (J2, J3) */
function yDemet(l1, l2, l3) {
  const s = HSchema.createEmpty();
  const j1 = HSchema.addConnector(s, { refDes: 'J1', pinCount: 4 });
  const j2 = HSchema.addConnector(s, { refDes: 'J2', pinCount: 2 });
  const j3 = HSchema.addConnector(s, { refDes: 'J3', pinCount: 2 });
  const bp = HSchema.addNode(s, { type: 'breakout', refDes: 'BP1' });
  const p = (c, i) => ({ kind: 'connector', refId: c.id, pinId: HSchema.signalPins(c)[i].id });
  const nd = { kind: 'node', refId: bp.id };
  HSchema.addWire(s, { endA: p(j1, 0), endB: nd, lengthMm: l1 });
  HSchema.addWire(s, { endA: nd, endB: p(j2, 0), lengthMm: l2 });
  HSchema.addWire(s, { endA: nd, endB: p(j3, 0), lengthMm: l3 });
  return s;
}

console.log('\n=== 1:1 ölçek ===');

/* Ölçeğin temeli: SVG kullanıcı birimi = 1 mm. width mm değeri ile viewBox
 * genişliği aynı sayı olmalı; olmazsa her şey bir çarpanla kayar. */
t('SVG kullanıcı birimi 1 mm (width mm = viewBox birimi)', () => {
  const res = HFormboard.build(iki(200));
  const svg = res.sheets[0].svg;
  const w = /width="([\d.]+)mm"/.exec(svg);
  const h = /height="([\d.]+)mm"/.exec(svg);
  const vb = /viewBox="0 0 ([\d.]+) ([\d.]+)"/.exec(svg);
  ok(w && h && vb, 'width/height/viewBox okunamadı');
  eq(Number(vb[1]), Number(w[1]), 'viewBox genişliği width mm ile aynı olmalı:');
  eq(Number(vb[2]), Number(h[1]), 'viewBox yüksekliği height mm ile aynı olmalı:');
  ok(svg.indexOf('data-scale="1:1"') > 0, 'ölçek bildirimi yok');
});

t('bilinen boy çizimde tam o kadar mm yer kaplar (260 mm → 260 birim)', () => {
  const lay = HFormboard.buildLayout(iki(260));
  eq(lay.segments.length, 1, 'parça sayısı:');
  const s = lay.segments[0];
  near(s.routedMm, 260, 0.01, 'yol boyu:');
  const a = s.pts[0], b = s.pts[s.pts.length - 1];
  near(Math.abs(b.x - a.x), 260, 0.01, 'yatay çizim boyu:');
});

t('ölçek çarpanı yok: iki kat boy iki kat çizim', () => {
  const k1 = HFormboard.buildLayout(iki(150)).segments[0].routedMm;
  const k2 = HFormboard.buildLayout(iki(300)).segments[0].routedMm;
  near(k1, 150, 0.01, '150 mm:');
  near(k2, 300, 0.01, '300 mm:');
  near(k2 / k1, 2, 0.001, 'oran:');
  eq(HFormboard.buildLayout(iki(150)).scale, 1, 'ölçek alanı:');
});

/* Montaj çizimindeki sıkıştırmanın TERSİ: orada 90 mm ile 450 mm aynı banda
 * indirilir; burada aradaki fark birebir korunmalıdır. */
t('her ağaç parçasının yol boyu girilen boya EŞİT (örnek proje)', () => {
  const lay = HFormboard.buildLayout(HDemo.build());
  const agac = lay.segments.filter((s) => !s.ret);
  ok(agac.length >= 5, 'parça sayısı: ' + agac.length);
  agac.forEach((s) => {
    if (!s.known) return;                          /* boyu girilmemiş parça ayrı ele alınır */
    near(s.routedMm, s.lengthMm, 0.01, 'parça ' + s.a + '→' + s.b + ':');
  });
});

t('dallanmada L rotası boyu bozmuyor (dik + dik = toplam boy)', () => {
  const lay = HFormboard.buildLayout(yDemet(300, 250, 400));
  const dirsek = lay.segments.filter((s) => s.mode === 'dirsek');
  ok(dirsek.length >= 1, 'dirsekli parça yok');
  dirsek.forEach((s) => {
    eq(s.pts.length, 3, 'L rotası üç noktalıdır:');
    near(s.routedMm, s.lengthMm, 0.01, 'yol boyu:');
  });
});

t('açılar dik veya 45° (gönye ile tahtaya aktarılabilir)', () => {
  const lay = HFormboard.buildLayout(HDemo.build());
  lay.segments.forEach((s) => {
    if (s.mismatch) return;                        /* tutarsız çevrim ayrıca işaretlenir */
    for (let i = 1; i < s.pts.length; i++) {
      const dx = Math.abs(s.pts[i].x - s.pts[i - 1].x);
      const dy = Math.abs(s.pts[i].y - s.pts[i - 1].y);
      const dik = dx < 0.01 || dy < 0.01;
      const k45 = Math.abs(dx - dy) < 0.01;
      ok(dik || k45, 'geçersiz açı: dx=' + dx.toFixed(2) + ' dy=' + dy.toFixed(2));
    }
  });
});

console.log('\n=== Ölçek doğrulama cetveli ===');

t('her yaprakta 100 mm referans cetvel var', () => {
  const res = HFormboard.build(HDemo.build());
  ok(res.sheets.length > 1, 'tek yaprak, bölme testi anlamsız kalır');
  res.sheets.forEach((sh) => {
    ok(sh.svg.indexOf('ÖLÇEK DOĞRULAMA') > 0, 'yaprak ' + sh.index + ': cetvel yazısı yok');
    const m = /<line x1="([\d.-]+)" y1="[\d.-]+" x2="([\d.-]+)" y2="[\d.-]+" class="fb-ruler-line"/.exec(sh.svg);
    ok(m, 'yaprak ' + sh.index + ': cetvel çizgisi yok');
    near(Number(m[2]) - Number(m[1]), HFormboard.RULER_MM, 0.01, 'yaprak ' + sh.index + ' cetvel boyu:');
  });
});

t('cetvel boş projede de basılır (doğrulama her zaman mümkün)', () => {
  const res = HFormboard.build(HSchema.createEmpty());
  ok(res.sheets[0].svg.indexOf('ÖLÇEK DOĞRULAMA') > 0, 'cetvel yok');
});

t('baskı uyarısı yazılı (sayfaya sığdır kapalı)', () => {
  const res = HFormboard.build(iki(200));
  ok(res.sheets[0].svg.indexOf('sayfaya sığdır') > 0, 'baskı uyarısı yok');
  ok(HFormboard.notes().some((n) => n.indexOf('%100') >= 0), 'not listesinde %100 baskı yok');
});

console.log('\n=== Sayfaya bölme ===');

t('küçük demet tek yaprağa sığar', () => {
  const res = HFormboard.build(iki(120));
  eq(res.cols, 1, 'sütun:');
  eq(res.rows, 1, 'satır:');
  eq(res.sheets.length, 1, 'yaprak:');
});

t('gerçek ölçekte uzun demet birden çok yaprağa bölünür', () => {
  const res = HFormboard.build(HDemo.build());
  ok(res.sheets.length >= 2, 'yaprak sayısı: ' + res.sheets.length);
  eq(res.sheets.length, res.cols * res.rows, 'yaprak = sütun × satır:');
  res.sheets.forEach((sh, i) => {
    eq(sh.index, i + 1, 'yaprak sırası:');
    eq(sh.total, res.sheets.length, 'toplam:');
    ok(sh.svg.indexOf('Yaprak ' + (i + 1) + ' / ' + res.sheets.length) > 0,
      'yaprak ' + (i + 1) + ': "Yaprak n / m" bilgisi yok');
  });
});

/* İçerik kaybı denetimi: bölme yalnız çizimi paylaştırır, hiçbir düğüm
 * yaprakların dışında kalmamalıdır. */
t('bölme içeriği kaybetmiyor — her düğüm en az bir yaprağın penceresinde', () => {
  const res = HFormboard.build(HDemo.build());
  const win = res.tile.win;
  res.layout.nodes.forEach((nd) => {
    const kapsayan = res.sheets.filter((sh) =>
      nd.x >= sh.originX && nd.x <= sh.originX + win.w &&
      nd.y >= sh.originY && nd.y <= sh.originY + win.h);
    ok(kapsayan.length >= 1, nd.refDes + ' hiçbir yaprağa düşmüyor');
  });
});

t('bölme içeriği kaybetmiyor — her Ref Des en az bir yaprakta basılı', () => {
  const res = HFormboard.build(HDemo.build());
  const tum = res.sheets.map((s) => s.svg).join('');
  res.layout.nodes.forEach((nd) => {
    ok(tum.indexOf('data-ref="' + nd.refDes + '"') >= 0, 'basılmamış düğüm: ' + nd.refDes);
  });
});

t('bölme içeriği kaybetmiyor — her parça en az bir yaprakta basılı', () => {
  const res = HFormboard.build(HDemo.build());
  const tum = res.sheets.map((s) => s.svg).join('');
  res.layout.segments.forEach((s) => {
    ok(tum.indexOf('data-a="' + s.a + '" data-b="' + s.b + '"') >= 0,
      'basılmamış parça: ' + s.a + '→' + s.b);
  });
});

t('yapraklar birbirini örtüyor (yapıştırma payı)', () => {
  const res = HFormboard.build(HDemo.build());
  const win = res.tile.win;
  ok(res.overlapMm > 0, 'örtüşme payı yok');
  if (res.cols > 1) eq(res.stepX, win.w - res.overlapMm, 'yatay adım:');
  if (res.rows > 1) eq(res.stepY, win.h - res.overlapMm, 'düşey adım:');
  res.sheets.forEach((sh) => {
    if (sh.col < res.cols) {
      const sag = res.sheets.find((x) => x.row === sh.row && x.col === sh.col + 1);
      ok(sag && sag.originX < sh.originX + win.w, 'sağ komşuyla örtüşme yok');
      near(sh.originX + win.w - sag.originX, res.overlapMm, 0.01, 'yatay örtüşme:');
    }
  });
});

/* Kapsama bağıntısı: (sütun − 1) · adım + pencere ≥ genişlik */
t('planTiles kapsama bağıntısı her ölçüde sağlanıyor', () => {
  const win = HFormboard.WIN;
  [10, 264, 265, 500, 1000, 2500, 7000].forEach((w) => {
    const p = HFormboard.planTiles({ minX: 0, minY: 0, w, h: 50 }, { win, overlapMm: HFormboard.OVERLAP_MM });
    ok((p.cols - 1) * p.stepX + win.w >= w - 1e-6, 'genişlik ' + w + ' kapsanmıyor (sütun ' + p.cols + ')');
    eq(p.tiles.length, p.cols * p.rows, 'yaprak sayısı:');
  });
});

t('yaprakta kesim ve hizalama işaretleri var', () => {
  const res = HFormboard.build(HDemo.build());
  res.sheets.forEach((sh) => {
    ok(sh.svg.indexOf('fb-trim') > 0, 'yaprak ' + sh.index + ': kesim çerçevesi yok');
    ok(sh.svg.indexOf('fb-align') > 0, 'yaprak ' + sh.index + ': hizalama işareti yok');
  });
  /* Komşusu olan yaprakta örtüşme bandı gösterilir */
  const cokluk = res.sheets.find((s) => s.col < res.cols || s.row < res.rows);
  ok(cokluk && cokluk.svg.indexOf('fb-ov-band') > 0, 'örtüşme bandı çizilmemiş');
});

t('yaprak başlangıç koordinatı yaprağın üstünde yazıyor', () => {
  const res = HFormboard.build(HDemo.build());
  res.sheets.forEach((sh) => {
    ok(sh.svg.indexOf('Yaprak başlangıcı: X = ') > 0, 'yaprak ' + sh.index + ': başlangıç bilgisi yok');
  });
});

t('yaprak sayısı üst sınırla korumalı', () => {
  const res = HFormboard.build(HDemo.build(), { maxSheets: 3 });
  eq(res.sheets.length, 3, 'yaprak:');
  ok(res.warnings.some((w) => w.indexOf('yaprağa bölünüyor') >= 0), 'üst sınır uyarısı yok');
});

console.log('\n=== Model ve veri dürüstlüğü ===');

t('ara konektör arkasından dallanır (eşleşme yüzünden demet geçmez)', () => {
  const s = HSchema.createEmpty();
  const j1 = HSchema.addConnector(s, { refDes: 'J1', pinCount: 2 });
  const j2 = HSchema.addConnector(s, { refDes: 'J2', pinCount: 4, breakoutMm: 40 });
  const j3 = HSchema.addConnector(s, { refDes: 'J3', pinCount: 2 });
  const p = (c, i) => ({ kind: 'connector', refId: c.id, pinId: HSchema.signalPins(c)[i].id });
  HSchema.addWire(s, { endA: p(j1, 0), endB: p(j2, 0), lengthMm: 300 });
  HSchema.addWire(s, { endA: p(j2, 1), endB: p(j3, 0), lengthMm: 250 });
  const lay = HFormboard.buildLayout(s);
  const sap = lay.segments.filter((x) => x.stub);
  eq(sap.length, 1, 'sap sayısı:');
  near(sap[0].routedMm, 40, 0.01, 'sap boyu konektörün breakoutMm alanından gelir:');
  /* Sap dik çıkar: J2 gövdeye değil, arkasındaki dallanma noktasına asılır. */
  near(sap[0].pts[0].x, sap[0].pts[1].x, 0.01, 'sap dik değil:');
  ok(lay.nodes.some((n) => n.virtual), 'sanal dallanma noktası kurulmamış');
  /* Sap boyu ait olduğu parçadan düşülür: toplam yine 300 mm. */
  const anahat = lay.segments.filter((x) => !x.stub && !x.ret);
  const toplam = anahat.reduce((a, x) => a + x.routedMm, 0) + sap[0].routedMm;
  near(toplam, 300 + 250, 0.01, 'toplam yol boyu:');
});

t('boyu girilmemiş parça uydurulmuyor, işaretleniyor', () => {
  const s = iki(0);
  const lay = HFormboard.buildLayout(s);
  eq(lay.segments[0].known, false, 'bilinen boy sayılmış:');
  ok(lay.warnings.some((w) => w.indexOf('boyu girilmemiş') >= 0), 'uyarı yok');
  const res = HFormboard.build(s);
  ok(res.sheets[0].svg.indexOf('BOY YOK') > 0, 'yaprakta işaret yok');
  ok(res.sheets[0].svg.indexOf('fb-run-unknown') > 0, 'kesikli alarm biçimi yok');
});

t('çevrimle tutarsız boy düz çizilir ve uyarı üretir', () => {
  const lay = HFormboard.buildLayout(HDemo.build());
  const kotu = lay.segments.filter((x) => x.mismatch);
  ok(kotu.length >= 1, 'örnek projedeki tutarsız çevrim yakalanmamış');
  ok(lay.warnings.some((w) => w.indexOf('Çevrim boyu tutarsız') >= 0), 'uyarı metni yok');
});

t('düğüm koordinatları yaprakta yazılı (çivi ölçüyle çakılır)', () => {
  const res = HFormboard.build(iki(200));
  ok(/class="fb-coord">X\d+ Y-?\d+</.test(res.sheets[0].svg), 'koordinat yazısı yok');
});

t('parça etiketi gerçek boyu ve damar sayısını taşır', () => {
  const res = HFormboard.build(iki(260));
  ok(res.sheets[0].svg.indexOf('260 mm · 1 damar') > 0, 'parça etiketi yok');
  ok(res.sheets[0].svg.indexOf('data-len="260"') > 0, 'data-len yok');
});

console.log('\n=== Dayanıklılık ===');

t('boş projede çökmüyor', () => {
  const res = HFormboard.build(HSchema.createEmpty());
  eq(res.sheets.length, 1, 'yaprak:');
  eq(res.layout.empty, true, 'boş bildirimi:');
  ok(res.sheets[0].svg.indexOf('Çizilebilir bağlantı bulunamadı') > 0, 'açıklama yok');
});

t('tek parçalı projede çökmüyor', () => {
  const res = HFormboard.build(iki(180));
  eq(res.layout.segments.length, 1, 'parça:');
  eq(res.layout.nodes.length, 2, 'düğüm:');
  ok(res.sheets[0].svg.length > 500, 'yaprak üretilmemiş');
});

t('bozuk / eksik veride çökmüyor', () => {
  [null, undefined, {}, { wires: null }, { wires: [{}] }, { wires: [{ endA: {}, endB: {} }] },
    { wires: 'abc', connectors: 5 }, { wires: [{ endA: { kind: 'connector', refId: 'yok' }, endB: null }] }]
    .forEach((s, i) => {
      const res = HFormboard.build(s);
      ok(res && Array.isArray(res.sheets) && res.sheets.length >= 1, 'girdi ' + i + ': yaprak yok');
    });
});

t('çağıranın proje nesnesi değiştirilmiyor', () => {
  const s = { wires: [] };
  HFormboard.build(s);
  eq(Object.keys(s).length, 1, 'proje nesnesine alan eklenmiş:');
});

t('resmi güzergâh ara noktası ve demet parça ölçüleri 1:1 şablona aynen geçer', () => {
  const s = iki(999);
  const w = s.wires[0];
  const bp = HSchema.addNode(s, { type: 'breakout', refDes: 'BP1' });
  const mid = { kind: 'node', refId: bp.id };
  w.route = [bp.id];
  HSchema.addSegment(s, { fromRef: w.endA, toRef: mid, lengthMm: 75 });
  const second = HSchema.addSegment(s, { fromRef: mid, toRef: w.endB, lengthMm: 120 });
  const layout = HFormboard.build(s, { production: true }).layout;
  eq(layout.segments.length, 2, 'ara nokta çizilen fiziksel güzergâhta yok');
  eq(layout.segments[0].routedMm, 75, 'ilk parça boyu');
  eq(layout.segments[1].routedMm, 120, 'ikinci parça boyu');
  eq(w.lengthMm, 999, 'telin kayıtlı kesim boyu değişti');

  second.lengthMm = 0;
  const fail = HFormboard.build(s, { production: true }).failure;
  eq(fail.reason, 'geometry', 'eksik parça boyu üretim şablonunu durdurmadı');
});

t('aynı proje aynı çizimi üretir (deterministik)', () => {
  const s = HDemo.build();
  const a = HFormboard.build(s).sheets.map((x) => x.svg).join('');
  const b = HFormboard.build(s).sheets.map((x) => x.svg).join('');
  eq(a === b, true, 'çizim koşumdan koşuma değişiyor');
});

t('CSS 1:1 kilidini bozan genişlik kuralı içermiyor', () => {
  ok(HFormboard.CSS.indexOf('.fb-svg') >= 0, 'kök sınıf kuralı yok');
  const kural = HFormboard.CSS.split('\n').find((l) => l.indexOf('.fb-svg {') === 0);
  ok(kural, '.fb-svg kuralı bulunamadı');
  ok(kural.indexOf('width') < 0 && kural.indexOf('height') < 0,
    '.fb-svg kuralına ölçü verilmiş, şablon 1:1 olmaktan çıkar: ' + kural);
});

t('çakışan kısa kol uçları ve çizgileri 1:1 üretim çıktısını durdurur', () => {
  for (const length of [12, 100]) {
    const state = HSchema.createEmpty();
    const source = HSchema.addConnector(state, { refDes: 'J1', pinCount: 5 });
    HSchema.signalPins(source).forEach((pin, index) => {
      const terminal = HSchema.addTerminal(state, { refDes: 'E' + (index + 1), type: 'ring' });
      HSchema.addWire(state, {
        endA: { kind: 'connector', refId: source.id, pinId: pin.id },
        endB: { kind: 'terminal', refId: terminal.id },
        lengthMm: length
      });
    });
    // Belirtilen boylar geçerli, fakat aynı fikstür noktası çakışıyor.
    const preview = HFormboard.build(state);
    preview.layout.segments.forEach(seg => near(seg.routedMm, length, 0.01));
    ok(preview.warnings.some(message => message.includes('aynı koordinatta') && /E[1-5]/.test(message)));
    ok(preview.warnings.some(message => message.includes('aynı çizgi üzerinde')));
    const production = HFormboard.build(state, { production: true, lang: 'en' });
    eq(production.failure.reason, 'geometry');
    ok(production.failure.details.some(message => message.includes('share a location')));
    eq(production.sheets, undefined, 'çakışan şablonun üretim yaprakları olmamalı');
  }
});

t('iki damar aynı fiziksel yolu paylaştığında 1:1 üretim geçerlidir', () => {
  const state = iki(200);
  const pinsA = HSchema.signalPins(state.connectors[0]);
  const pinsB = HSchema.signalPins(state.connectors[1]);
  HSchema.addWire(state, {
    endA: { kind: 'connector', refId: state.connectors[0].id, pinId: pinsA[1].id },
    endB: { kind: 'connector', refId: state.connectors[1].id, pinId: pinsB[1].id },
    lengthMm: 200
  });
  const production = HFormboard.build(state, { production: true });
  eq(production.failure, undefined);
  eq(production.layout.segments.length, 1);
  eq(production.layout.segments[0].count, 2);
  near(production.layout.segments[0].routedMm, 200, 0.01);
});

console.log('\n' + (fail ? '❌ ' : '✅ ') + pass + ' başarılı, ' + fail + ' başarısız\n');
process.exit(fail ? 1 : 0);
