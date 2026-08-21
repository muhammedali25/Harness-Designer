/* PDF baskı belgesi testleri
 *
 * v2.7.0 hatası: uzun tablolar (BOM, test planı, bağlantı listesi) A4 yatay
 * yaprağa sığmıyor, tarayıcı bunları kendiliğinden ikinci yaprağa taşıyordu.
 * O yaprakta ne antet ne gizlilik bandı vardı ve antetteki "SAYFA n / m"
 * basılan yaprak sayısını tutmuyordu (8 mantıksal sayfa → 12 fiziksel yaprak).
 *
 * v2.7.1 modeli: her sayfanın içeriği .pdf-flow kutusundadır; baskı belgesine
 * gömülen sayfalayıcı taşan akışı bölüp yeni yaprak açar, her yaprağa üst
 * bandı ve anteti kopyalar, sonunda hepsini yeniden numaralar. Bu paket
 * belgenin sayfalayıcının çalışabilmesi için gereken yapıya sahip olduğunu
 * doğrular (görsel doğrulama Electron ile ayrıca yapılır).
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
  'core/demo.js', 'render/assembly.js', 'render/formboard.js', 'render/wiredrawing.js',
  /* ui/crimp.js yüklenmezse HCrimp bulunmadığı için kıvırma yaprağı hiç
   * üretilmiyor ve o yapraktaki tekrarlar test dışında kalıyordu. Dosya
   * modül düzeyinde DOM'a dokunmaz, sahte pencerede sorunsuz yüklenir. */
  'ui/crimp.js', 'pdf-template.js'].forEach(load);

const { HSchema, HDemo, HDerive, HPdf } = sandbox;

let pass = 0, fail = 0;
function t(name, fn) {
  try { fn(); pass++; console.log('  ✓ ' + name); }
  catch (e) { fail++; console.log('  ✗ ' + name + '\n      ' + e.message); }
}
function eq(a, b, m) { if (a !== b) throw new Error((m || '') + ' beklenen=' + JSON.stringify(b) + ' gelen=' + JSON.stringify(a)); }
function ok(v, m) { if (!v) throw new Error(m || 'false'); }

function buildDoc(state) {
  HDerive.syncAll(state);
  return HPdf.buildPdfHtml(state, null);
}

/* <section class="pdf-page"> … </section> parçaları (iç içe section yok) */
function sections(html) {
  const out = [];
  const re = /<section class="pdf-page">/g;
  let m;
  while ((m = re.exec(html))) {
    const end = html.indexOf('</section>', m.index);
    out.push(html.slice(m.index, end + 10));
  }
  return out;
}
function count(s, needle) {
  return s.split(needle).length - 1;
}

const demo = HDemo.build();
const html = buildDoc(demo);
const pages = sections(html);

console.log('\n=== Belge yapısı ===');

t('sayfalar üretiliyor', () => {
  ok(pages.length >= 6, 'sayfa sayısı: ' + pages.length);
});

t('her sayfada tam olarak bir içerik akışı var', () => {
  pages.forEach((p, i) => eq(count(p, '<div class="pdf-flow">'), 1, 'sayfa ' + (i + 1) + ':'));
});

t('her sayfada yeniden numaralanabilir başlık var', () => {
  pages.forEach((p, i) => {
    eq(count(p, 'js-sheet-title'), 1, 'sayfa ' + (i + 1) + ' başlık:');
    ok(/data-sheet="[^"]+"/.test(p), 'sayfa ' + (i + 1) + ': data-sheet yok');
  });
});

t('her sayfada antet ve sayfa numarası kutusu var', () => {
  pages.forEach((p, i) => {
    eq(count(p, 'pdf-page-bottom'), 1, 'sayfa ' + (i + 1) + ' antet:');
    eq(count(p, 'js-page-num'), 1, 'sayfa ' + (i + 1) + ' numara:');
  });
});

/* Gizlilik derecesi HER yaprakta bulunmak zorundadır; yalnızca biçimi değişir:
 * ilk yaprakta kutu (pdf-classif-box), sonraki yapraklarda ince şeritteki
 * etiket (pdf-slim-classif). v2.9.0'da Doküman Değişiklik Çizelgesi ilk
 * yaprağa indirilirken bu kuralın korunduğu buradan doğrulanır. */
t('her sayfada gizlilik derecesi var', () => {
  pages.forEach((p, i) => {
    eq(count(p, 'pdf-classif-box') + count(p, 'pdf-slim-classif'), 1, 'sayfa ' + (i + 1) + ':');
  });
});

t('revizyon çizelgesi yalnızca ilk yaprakta', () => {
  eq(count(pages[0], 'pdf-dcc-table'), 1, 'ilk yaprakta çizelge yok:');
  pages.slice(1).forEach((p, i) => {
    eq(count(p, 'pdf-dcc-table'), 0, 'sayfa ' + (i + 2) + ' çizelgeyi tekrarlıyor:');
    eq(count(p, 'pdf-top-slim'), 1, 'sayfa ' + (i + 2) + ' ince şerit yok:');
  });
});

t('imalat notları belgede tek kez basılır', () => {
  const tum = pages.join('');
  eq(count(tum, 'pdf-notes-title">NOTLAR:'), 1, 'not listesi tekrarlanıyor:');
});

/* Notlar antetin solundaki ayrılmış alanda durur, akışın içinde değil.
 * Alan sabit yüksekliktedir; not listesi sığmayacak kadar uzunsa sayfalayıcı
 * onu çalışma anında akışa geri alır — o davranış gerçek yerleşim ölçümü
 * gerektirdiği için burada değil, tarayıcıda doğrulanır. */
t('imalat notları antetin solundaki alanda', () => {
  const p1 = pages[0];
  const alan = p1.indexOf('pdf-bottom-left');
  const not = p1.indexOf('pdf-notes-title">NOTLAR:');
  const antet = p1.indexOf('pdf-antet');
  ok(alan >= 0, 'not alanı yok');
  ok(not > alan && not < antet, 'notlar ayrılmış alanda değil');
  ok(p1.indexOf('pdf-notes-title">NOTLAR:', p1.indexOf('pdf-flow')) > alan, 'notlar akışın içinde');
});

t('antet ve üst bant akışın dışında (sayfalayıcı taşımasın)', () => {
  pages.forEach((p, i) => {
    const flow = p.slice(p.indexOf('<div class="pdf-flow">'));
    ok(flow.indexOf('pdf-page-bottom') > flow.indexOf('</div>'), 'sayfa ' + (i + 1) + ': antet akışın içinde');
    const bant = Math.max(p.indexOf('pdf-top-row'), p.indexOf('pdf-top-slim'));
    ok(bant >= 0, 'sayfa ' + (i + 1) + ': üst bant yok');
    ok(bant < p.indexOf('pdf-flow'), 'sayfa ' + (i + 1) + ': üst bant akıştan sonra');
  });
});

t('çizim + yan sütun satırları içten bölünebilir işaretli', () => {
  ok(count(html, 'data-split-inner') >= 2, 'işaretli satır sayısı: ' + count(html, 'data-split-inner'));
});

/* ---- Tekrar denetimi (v2.10.1) ----
 *
 * Bildirilen sorun: "etiket detayları iki kez verilmiş", "malzeme listesi
 * birkaç defa verilmiş… çok fazla kendini tekrar eden liste var".
 * Her büyük liste belgede TEK yaprakta, tek kez basılmalıdır; bir yaprakta
 * özet gerekiyorsa özet kısa kalır ve tam listenin yaprağına atıf verir.
 *
 * Her liste, yalnızca kendisine ait olan bir sütun başlığıyla aranır. */
console.log('\n=== Liste tekrarı yok ===');

const TEK = {
  'etiket detayları (montaj çizimi balon açıklaması)': 'ETİKET DETAYLARI',
  'bağlantı listesi': '<th>Uzunluk (mm)</th>',
  'konektör listesi': '<th>Keying</th>',
  'malzeme listesi (BOM)': 'class="pdf-table bom"',
  'kıvırma çizelgesi': '<th>Soyma Boyu</th>',
  'hazırlanacak alet listesi': 'Hazırlanacak Alet Listesi'
};
Object.keys(TEK).forEach((ad) => {
  t(ad + ' belgede tam olarak bir kez', () => {
    eq(count(html, TEK[ad]), 1, ad + ':');
  });
});

/* Kaldırılan kopyalar: içerikleri belgede başka bir yerde TAM olarak duruyor.
 *  - "Kontak Sipariş Özeti" → BOM'daki "Kontak (Crimp)" satırları
 *  - konektör listesindeki Parça No / EHSİM Stok No → BOM konektör satırları */
t('kontak sipariş özeti kaldırıldı (BOM ile birebir aynıydı)', () => {
  eq(count(html, 'Kontak Sipariş Özeti'), 0, 'kopya geri gelmiş:');
  ok(demo.bom.some((r) => r.item === 'Kontak (Crimp)'), 'BOM kontak satırı yok');
});

t('konektör tedarik bilgisi yalnız BOM\'da, atıf var', () => {
  eq(count(html, '<th>EHSİM Stok No</th>'), 0, 'konektör listesi stok no sütununu geri almış:');
  ok(html.indexOf('pdf-ref-line') > 0, 'atıf satırı yok');
  /* Bilgi kaybı denetimi: her konektörün parça numarası belgede duruyor */
  demo.connectors.forEach((c) => {
    if (c.partNumber) ok(html.indexOf(c.partNumber) > 0, 'konektör parça no eksik: ' + c.partNumber);
  });
});

t('kablo etiketi (marker) bilgi kaybı olmadan bağlantı listesinde', () => {
  const s = HDemo.build();
  s.wires[0].markerText = 'MRK-TEST-1';
  const h = buildDoc(s);
  eq(count(h, 'MRK-TEST-1'), 1, 'marker metni tek kez basılmalı:');
  ok(h.indexOf('class="mk"') > 0, 'marker satırı bağlantı listesine girmemiş');
});

/* Bağlantı bazlı özel notlar tablosu artık yalnızca notu OLAN kabloları
 * taşır; eskiden her kablo için bir satır basılıp bağlantı listesi ikinci
 * kez çıkıyordu. */
t('özel not tablosunda yalnızca notu olan kablolar var', () => {
  const s = HDemo.build();
  s.wires.forEach((w) => { w.notes = ''; });
  s.wires[0].notes = 'Bu kablo ısıl kalkan altından geçirilecek.';
  const p = sections(buildDoc(s)).find((x) => x.indexOf('Bağlantı Bazlı Özel Notlar') >= 0);
  ok(p, 'özel not bölümü yok');
  /* Antet de tablodur; ölçüm akışın sonunda (alt bandın başında) kesilir. */
  const tablo = p.slice(p.indexOf('Bağlantı Bazlı Özel Notlar'), p.indexOf('pdf-page-bottom'));
  eq(count(tablo, '<tr>'), 2, 'başlık + 1 not satırı olmalı:');   /* thead + tbody */
});

t('hiç özel not yoksa tablo yerine tek satırlık atıf basılır', () => {
  const s = HDemo.build();
  s.wires.forEach((w) => { w.notes = ''; });
  const h = buildDoc(s);
  eq(count(h, 'Bağlantı Bazlı Özel Notlar'), 0, 'boş tablo basılmış:');
  ok(h.indexOf('Bağlantı bazlı özel not girilmemiştir') > 0, 'atıf satırı yok');
});

/* Not kutuları: sayıları sınırlı ve başlıkları benzersiz olmalı.
 * Belgede en fazla üç kutu bulunur: imalat notları (NOTLAR), kıvırma kabul
 * kriterleri, kapsam dışı standart testler. */
t('not kutusu sayısı sınırlı ve başlıkları benzersiz', () => {
  const kutu = count(html, 'class="pdf-notes-box"');
  ok(kutu <= 3, 'not kutusu sayısı: ' + kutu);
  const bas = (html.match(/pdf-notes-title">([^<]+)</g) || []).map((s) => s);
  eq(bas.length, new Set(bas).size, 'aynı başlıklı not kutusu iki kez basılmış: ' + bas.join(' | '));
});

t('kabul kriterleri yalnız çizelgeye atıf yapan maddeleri taşır', () => {
  const p = pages.find((x) => x.indexOf('KABUL KRİTERLERİ') >= 0);
  ok(p, 'kabul kriterleri kutusu yok');
  const kutu = p.slice(p.indexOf('KABUL KRİTERLERİ'));
  const madde = count(kutu.slice(0, kutu.indexOf('</ol>')), '<li>');
  ok(madde <= 2, 'genel geçer maddeler geri gelmiş, madde sayısı: ' + madde);
  ok(kutu.indexOf('kalibrasyon') < 0, 'kalibrasyon maddesi geri gelmiş');
});

/* Görsel muayene metni kabloya göre değişmiyordu; her kablo için ayrı satır
 * basılınca test planı aynı cümleyi kablo sayısı kadar tekrarlıyordu. */
t('görsel muayene test planında tek satır', () => {
  const n = demo.testPlan.filter((r) => r.testName === 'Görsel Muayene').length;
  eq(n, 1, 'görsel muayene satır sayısı:');
  eq(demo.testPlan.filter((r) => /^wire:/.test(r.autoKey || '') && /Görsel/.test(r.autoKey)).length, 0,
    'kablo bazlı kopyalar geri gelmiş:');
  ok(demo.testPlan.some((r) => r.autoKey === 'general:visual'), 'demet geneli satır yok');
});

/* Belgenin toplam tablo satırı, tekrar eden listeler kaldırıldıktan sonra
 * örnek projede 203'ten 167'ye indi. Üst sınır, kaldırılan bir listenin
 * fark edilmeden geri gelmesini yakalar (bkz. CHANGELOG v2.10.1).
 *
 * ANTET SATIRLARI SAYIMA GİRMEZ: antet de bir tablodur ve her yaprakta 6 satır
 * getirir, yani sayım yaprak sayısına bağlı hale gelir. Yeni ve meşru bir
 * yaprak (formboard) eklenince eşik, hiçbir liste tekrarlanmadığı halde
 * aşılıyordu. Ölçüt VERİ SATIRI olmalıdır; antet çerçeve öğesidir. */
function dataRows(doc) {
  return count(doc.replace(/<table class="pdf-antet">[\s\S]*?<\/table>/g, ''), '<tr');
}
t('örnek projede toplam tablo satırı tekrar şişmiyor', () => {
  const tr = dataRows(html);
  ok(tr <= 185, 'toplam veri satırı: ' + tr + ' (tekrar eden bir liste geri gelmiş olabilir)');
});

console.log('\n=== Sayfalayıcı ===');

t('sayfalayıcı belgeye gömülü', () => {
  ok(html.indexOf('<script>') >= 0, 'script yok');
  ok(html.indexOf('paginateDocument') >= 0 || html.indexOf('pdf-flow') >= 0, 'sayfalayıcı gövdesi yok');
  ok(html.indexOf('<\/script>') >= 0 || html.indexOf('</script>') >= 0, 'script kapanmıyor');
});

t('sayfalayıcı gövde sonunda (yerleşim kurulduktan sonra çalışır)', () => {
  const s = html.lastIndexOf('<script>');
  const b = html.lastIndexOf('</body>');
  ok(s > 0 && s < b, 'script gövde sonunda değil');
  ok(html.lastIndexOf('</section>') < s, 'script sayfalardan önce');
});

t('sayfalayıcı yaprağı kesirli ölçüyor (yuvarlama taşmayı doğuruyordu)', () => {
  const src = HPdf.paginateDocument.toString();
  ok(src.indexOf('getBoundingClientRect().height') > 0, 'kesirli ölçüm yok');
  ok(src.indexOf('probe.offsetHeight') < 0, 'yuvarlayan offsetHeight ölçümü geri gelmiş');
});

t('sayfalayıcı sonsuz döngüye karşı korumalı', () => {
  const src = HPdf.paginateDocument.toString();
  ok(/MAX_PAGES/.test(src), 'sayfa üst sınırı yok');
});

t('sayfalayıcı uygulama global\'lerine dokunmuyor', () => {
  const src = HPdf.paginateDocument.toString();
  ['HSchema', 'HColors', 'HApp', 'HDiagram', 'window.'].forEach((g) => {
    ok(src.indexOf(g) < 0, 'baskı belgesinde bulunmayan global kullanılmış: ' + g);
  });
});

console.log('\n=== İçerik kaybı olmuyor ===');

t('tüm kablolar bağlantı listesinde', () => {
  demo.wires.forEach((w) => {
    const label = HSchema.computeWireLabel(demo, w);
    ok(html.indexOf(label) > 0, 'listede yok: ' + label);
  });
});

t('tüm BOM satırları belgede', () => {
  eq(count(html, '<tr>') > demo.bom.length, true, 'BOM satır sayısı: ');
  demo.bom.forEach((r) => {
    if (r.partNumber) ok(html.indexOf(r.partNumber) > 0, 'BOM parça no eksik: ' + r.partNumber);
  });
});

t('boş projede de belge üretiliyor', () => {
  const empty = HSchema.createEmpty();
  const h = buildDoc(empty);
  const p = sections(h);
  ok(p.length >= 6, 'sayfa sayısı: ' + p.length);
  p.forEach((s, i) => eq(count(s, '<div class="pdf-flow">'), 1, 'sayfa ' + (i + 1) + ':'));
});

t('büyük projede sayfa sayısı ve yapı bozulmuyor', () => {
  const big = HDemo.build();
  const base = big.connectors[0];
  for (let i = 0; i < 20; i++) {
    const c = JSON.parse(JSON.stringify(base));
    c.id = HSchema.nextId('conn');
    c.refDes = 'J' + (100 + i);
    c.pins.forEach((p, k) => { p.id = HSchema.nextId('pin') + '_' + k; });
    big.connectors.push(c);
  }
  const h = buildDoc(big);
  const p = sections(h);
  ok(p.length >= 12, 'konektör yüz sayfaları çoğalmalı, sayfa: ' + p.length);
  p.forEach((s, i) => {
    eq(count(s, 'js-page-num'), 1, 'sayfa ' + (i + 1) + ' numara:');
    eq(count(s, '<div class="pdf-flow">'), 1, 'sayfa ' + (i + 1) + ' akış:');
  });
});

/* ---- Formboard yaprakları (1:1 üretim şablonu) ----
 *
 * Formboard'un tek anlamı GERÇEK ÖLÇEKTE basılmasıdır. Belgeye girerken iki
 * şey bozulabilir: (1) sayfalayıcının küçültme adımı (`pdf-fitbox`) yaprağı
 * %70'e indirir, (2) bir CSS kuralı SVG'ye yüzde genişlik verir. İkisi de
 * şablonu işe yaramaz hale getirir; aşağıdaki testler ikisini de kilitler. */
console.log('\n=== Formboard yaprakları (1:1) ===');

/* Formboard VARSAYILAN KAPALI: 1:1 şablon doğası gereği onlarca yaprak eder
 * (W-2201'de 42 yaprak, 11 sayfalık belgeyi 53'e çıkarıyordu) ve gözden
 * geçirme çıktısını kullanılamaz hale getirir. Antet penceresindeki anahtarla
 * açılır; aşağıdaki testler açık hâli denetler. */
t('formboard varsayılan olarak belgeye GİRMEZ', () => {
  eq(pages.filter((p) => p.indexOf('pdf-fb-sheet') >= 0).length, 0,
    'anahtar kapalıyken formboard yaprağı basılmamalı:');
});

const fbDemo = HDemo.build();
fbDemo.meta.includeFormboard = true;
const fbHtml = buildDoc(fbDemo);
const fbSections = sections(fbHtml);
const fbPages = fbSections.filter((p) => p.indexOf('pdf-fb-sheet') >= 0);

t('formboard yaprakları belgeye giriyor', () => {
  const beklenen = sandbox.HFormboard.build(demo).sheets.length;
  eq(fbPages.length, beklenen, 'formboard yaprağı:');
  ok(beklenen >= 2, 'örnek proje tek yaprağa sığmamalı: ' + beklenen);
  ok(fbHtml.indexOf('Formboard — 1:1 Üretim Şablonu') > 0, 'yaprak adı yok');
});

t('formboard montaj çiziminin hemen ardında', () => {
  eq(fbSections[0].indexOf('pdf-asm-row') >= 0, true, 'ilk yaprak montaj çizimi değil');
  eq(fbSections[1].indexOf('pdf-fb-sheet') >= 0, true, 'formboard ikinci yaprakta değil');
});

t('formboard SVG\'si mm ölçüsünü koruyor (yüzde genişlik yok)', () => {
  fbPages.forEach((p, i) => {
    ok(/<svg[^>]*width="[\d.]+mm"[^>]*height="[\d.]+mm"/.test(p), 'yaprak ' + (i + 1) + ': mm ölçüsü yok');
    ok(p.indexOf('data-scale="1:1"') > 0, 'yaprak ' + (i + 1) + ': ölçek bildirimi yok');
  });
  /* Kutuya genişlik verilirse SVG kapsayıcıya göre esner. */
  const kural = html.split('\n').find((l) => l.indexOf('.pdf-fb-sheet {') >= 0);
  ok(kural, '.pdf-fb-sheet kuralı yok');
  ok(kural.indexOf('width') < 0 && kural.indexOf('height') < 0, 'kutuya ölçü verilmiş: ' + kural);
});

t('formboard yaprakları ölçeklenmeye karşı işaretli', () => {
  fbPages.forEach((p, i) => ok(p.indexOf('pdf-noscale') > 0, 'yaprak ' + (i + 1) + ': işaret yok'));
  /* Diğer yapraklar işaretlenmemiş olmalı; aksi halde sayfalama bozulur. */
  pages.filter((p) => p.indexOf('pdf-fb-sheet') < 0)
    .forEach((p, i) => eq(count(p, 'pdf-noscale'), 0, 'yaprak ' + (i + 1) + ' yanlışlıkla işaretli:'));
});

t('sayfalayıcı 1:1 yaprakları bölmüyor ve küçültmüyor', () => {
  const src = HPdf.paginateDocument.toString();
  const kesme = src.indexOf('function reflow');
  const kucultme = src.indexOf('pdf-fitbox');
  ok(kesme > 0 && kucultme > 0, 'sayfalayıcı gövdesi tanınmadı');
  eq(count(src, 'pdf-noscale'), 2, 'hem bölme hem küçültme adımında koruma olmalı:');
  ok(src.indexOf('pdf-noscale') < kucultme, 'bölme adımındaki koruma eksik');
  ok(src.lastIndexOf('pdf-noscale') < kucultme, 'küçültme koruması fitbox\'tan sonra kalmış');
});

t('sayfa numaraları formboard yapraklarını da sayıyor', () => {
  const m = /js-page-num">(\d+) \/ (\d+)</.exec(pages[0]);
  ok(m, 'sayfa numarası okunamadı');
  eq(Number(m[2]), pages.length, 'antetteki toplam basılan yaprak sayısını tutmuyor:');
});

/* En önemli geri çekilme yolu: HFormboard index.html'e henüz eklenmemişse
 * belge ESKİ HALİYLE üretilmelidir — çökme yok, eksik yaprak yok. */
t('HFormboard yokken belge eskisi gibi üretiliyor', () => {
  const yedek = sandbox.HFormboard;
  sandbox.HFormboard = null;
  let h, p;
  try {
    h = buildDoc(HDemo.build());
    p = sections(h);
  } finally {
    sandbox.HFormboard = yedek;
  }
  /* '<div class="pdf-fb-sheet' aranır: aynı sınıf adı CSS kuralında da geçer. */
  eq(count(h, '<div class="pdf-fb-sheet'), 0, 'modül yokken formboard yaprağı basılmış:');
  ok(p.length >= 6, 'sayfa sayısı: ' + p.length);
  p.forEach((s, i) => {
    eq(count(s, '<div class="pdf-flow">'), 1, 'sayfa ' + (i + 1) + ' akış:');
    eq(count(s, 'js-page-num'), 1, 'sayfa ' + (i + 1) + ' numara:');
  });
  eq(count(p[0], 'pdf-dcc-table'), 1, 'revizyon çizelgesi ilk yaprakta değil:');
});

t('formboard yaprakları liste tekrarı üretmiyor', () => {
  const fb = fbPages.join('');
  /* Antet her yaprakta bulunur; sayılan VERİ satırlarıdır (bkz. dataRows). */
  eq(dataRows(fb), 0, 'formboard yaprağında veri tablosu satırı var:');
  eq(count(fb, 'pdf-notes-box'), 0, 'formboard yaprağında not kutusu var:');
  eq(count(fb, 'pdf-dcc-table'), 0, 'formboard yaprağı revizyon çizelgesini tekrarlıyor:');
  fbPages.forEach((p, i) => eq(count(p, 'pdf-top-slim'), 1, 'yaprak ' + (i + 1) + ' ince şerit:'));
});

console.log('\n' + (fail ? '❌ ' : '✅ ') + pass + ' başarılı, ' + fail + ' başarısız\n');
process.exit(fail ? 1 : 0);
