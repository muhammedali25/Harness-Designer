/* Kütle bölümünün arayüze BAĞLI olduğunun testi (ui/bom.js × core/mass.js)
 *
 * Bu paket neden var: core/mass.js aylarca tam yazılmış, index.html'de yüklü ve
 * kendi testleriyle doğrulanmış hâlde durdu — ama hiçbir arayüz dosyası onu
 * ÇAĞIRMADI. Modül yetim kaldığı için kullanıcı kablaj ağırlığını hiç göremedi.
 * Böyle bir kopukluk ne çekirdek testinden ne de tarayıcı hatasından belli olur:
 * her şey "geçer", ekranda hiçbir şey yoktur.
 *
 * Bu yüzden paketin ASIL işi hesabın doğruluğunu değil (o cavity-mass-test.js'in
 * işi) BAĞIN VARLIĞINI bekçilemektir:
 *
 *   1. ui/bom.js gerçekten HMass'i çağırıyor ve çağrı render() yolunda.
 *   2. bom.js'in kullandığı her HMass adı modülün dışa açtığı listede var —
 *      yazım hatası istisna fırlatmaz, sessizce boş/eksik panel üretir.
 *   3. Demo ve boş projede bölüm gerçekten çiziliyor, çökmüyor.
 *   4. VERİ DÜRÜSTLÜĞÜ ekranda korunuyor: toplam "kesin ağırlık" diye
 *      sunulmuyor, bilinmeyen kalem adedi ve listesi görünür durumda.
 */
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const R = path.resolve(__dirname, '..', 'app', 'src', 'renderer');
const BOM_SRC = fs.readFileSync(path.join(R, 'ui', 'bom.js'), 'utf8');

/* ================= Sahte DOM =================
 * ui/bom.js DOM'a bağlıdır; bölümü GERÇEKTEN çizdirmek, kaynak metnine bakmakla
 * yakalanamayan çalışma anı hatalarını (yanlış alan adı, null üzerinde erişim)
 * ortaya çıkarır. Aşağısı yalnızca bom.js'in kullandığı yüzey kadardır. */

function makeNode(tag) {
  const node = {
    tagName: tag,
    children: [],
    attrs: {},
    style: {},
    title: '',
    value: '',
    textContent: '',
    parentNode: null,
    setAttribute(k, v) { this.attrs[k] = String(v); },
    getAttribute(k) { return this.attrs[k] == null ? null : this.attrs[k]; },
    appendChild(c) { this.children.push(c); c.parentNode = this; return c; },
    addEventListener() { },
    removeEventListener() { },
    all() {
      const out = [];
      this.children.forEach((c) => { out.push(c); c.all().forEach((x) => out.push(x)); });
      return out;
    },
    /* Desteklenen biçimler: 'tag', '.cls', 'tag.cls' */
    querySelectorAll(sel) {
      const m = /^([a-zA-Z0-9]*)(?:\.([\w-]+))?$/.exec(String(sel).trim());
      if (!m) return [];
      const [, tag2, cls] = m;
      return this.all().filter((n) => {
        if (tag2 && n.tagName !== tag2) return false;
        if (cls && String(n.attrs['class'] || '').split(/\s+/).indexOf(cls) < 0) return false;
        return true;
      });
    },
    querySelector(sel) { return this.querySelectorAll(sel)[0] || null; }
  };
  Object.defineProperty(node, 'className', {
    get() { return this.attrs['class'] || ''; },
    set(v) { this.attrs['class'] = String(v); }
  });
  /* bom.js render() başında container.innerHTML = '' ile temizler. Boştan
     başka bir değer atanmıyor; ayrıştırıcıya gerek yok. */
  Object.defineProperty(node, 'innerHTML', {
    get() { return ''; },
    set(v) { if (String(v) === '') this.children = []; }
  });
  return node;
}

/* Alt ağacın tüm yazısı — "şu uyarı ekranda yazıyor mu" sorusunun cevabı. */
function deepText(node) {
  let s = node.textContent || '';
  node.children.forEach((c) => { s += ' ' + deepText(c); });
  return s;
}

const store = {};
const sandbox = {
  console,
  localStorage: {
    getItem: (k) => (k in store ? store[k] : null),
    setItem: (k, v) => { store[k] = String(v); },
    removeItem: (k) => { delete store[k]; }
  },
  document: {
    createElement: (tag) => makeNode(tag),
    createElementNS: (ns, tag) => makeNode(tag),
    getElementById: () => null,
    querySelectorAll: () => [],
    querySelector: () => null,
    addEventListener: () => { },
    body: makeNode('body')
  },
  addEventListener: () => { },
  setTimeout, clearTimeout,
  Date, JSON, Math, Object, Array, String, Number, Set, Map, RegExp, Boolean, Error,
  parseInt, parseFloat, isNaN, isFinite
};
sandbox.window = sandbox;
vm.createContext(sandbox);
const load = (rel) => vm.runInContext(fs.readFileSync(path.join(R, rel), 'utf8'), sandbox, { filename: rel });

/* index.html'deki sırayla — bom.js en sonda, çünkü tükettiği modüller önce
   window'a yazılmalı. */
['core/version.js', 'data/colors.js', 'data/contacts.js', 'data/crimpspec.js', 'core/schema.js',
  'core/wirerules.js', 'core/cutlength.js', 'core/numbering.js', 'render/symbols.js',
  'render/face.js', 'data/library.js', 'data/wirespec.js', 'data/inserts.js', 'data/cables.js',
  'core/migrate.js', 'data/teststd.js', 'core/derive.js', 'core/drc.js', 'core/mass.js',
  'core/demo.js', 'ui/bom.js'].forEach(load);

const { HSchema, HMass, HDemo, HBom } = sandbox;

let pass = 0, fail = 0;
function t(name, fn) {
  try { fn(); pass++; console.log('  ✓ ' + name); }
  catch (e) { fail++; console.log('  ✗ ' + name + '\n      ' + e.message); }
}
function eq(a, b, m) { if (a !== b) throw new Error((m || '') + ' beklenen=' + JSON.stringify(b) + ' gelen=' + JSON.stringify(a)); }
function ok(v, m) { if (!v) throw new Error(m || 'false'); }

/* BOM sayfasını çizip kapsayıcıyı döndürür. */
function renderBom(state) {
  const container = makeNode('div');
  HBom.init({ container: container, getState: () => state, onChange: () => { }, onEdit: () => { } });
  HBom.render();
  return container;
}

/* Kütle bölümü kapsayıcısı — bulunamazsa test anlamlı bir hata versin. */
function massBlock(container) {
  const b = container.querySelector('.mass-block');
  ok(b, 'kütle bölümü hiç çizilmemiş (.mass-block yok)');
  return b;
}

/* ==================================================================== */
console.log('\n=== 1. Yetim modül bekçisi: bağ gerçekten kurulu ===');

t('ui/bom.js HMass\'i çağırıyor', () => {
  /* Yorum satırlarında geçen ad çağrı değildir; önce ayıklanır. */
  const code = BOM_SRC.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
  ok(/HMass\.report\s*\(/.test(code), 'HMass.report çağrılmıyor — modül yine yetim');
  ok(code.indexOf('window.HMass') >= 0, 'modül varlığı denetlenmiyor');
});

t('kütle bölümü render() yolundan çiziliyor', () => {
  const code = BOM_SRC.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
  ok(/appendChild\(renderMassBlock\(/.test(code),
    'renderMassBlock tanımlı ama sayfaya eklenmiyor');
  /* Tanım ile çağrı arasındaki sıra: çağrı render() içinde olmalı. */
  const iRender = code.indexOf('function render()');
  ok(iRender >= 0, 'render() bulunamadı');
  ok(code.indexOf('renderMassBlock(state)', iRender) > iRender,
    'renderMassBlock render() dışından çağrılıyor');
});

t('core/mass.js index.html\'de ui/bom.js\'ten ÖNCE yükleniyor', () => {
  /* Sıra tersine dönerse window.HMass henüz yoktur; bölüm sessizce atlanır ve
     yetim modül durumu geri gelir. */
  /* Yalnız <script src="..."> geçişleri sayılır: dosya adı yükleme sırasını
     açıklayan HTML yorumlarında da geçiyor, düz metin araması yanıltır. */
  const html = fs.readFileSync(path.join(R, 'index.html'), 'utf8');
  const iMass = html.indexOf('src="core/mass.js"');
  const iBom = html.indexOf('src="ui/bom.js"');
  ok(iMass >= 0, 'core/mass.js yüklenmiyor');
  ok(iBom >= 0, 'ui/bom.js yüklenmiyor');
  ok(iMass < iBom, 'core/mass.js, ui/bom.js\'ten sonra geliyor');
});

/* ==================================================================== */
console.log('\n=== 2. Kullanılan HMass adları gerçekten dışa açık ===');

t('bom.js\'in kullandığı her HMass adı modülde tanımlı', () => {
  /* Yazım hatası istisna fırlatmaz: undefined bir alan sessizce boş hücre
     üretir. Bu yüzden adlar metinden çıkarılıp listeyle karşılaştırılır. */
  const code = BOM_SRC.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
  const used = new Set();
  let m;
  const re = /HMass\.([A-Za-z_$][\w$]*)/g;
  while ((m = re.exec(code))) used.add(m[1]);
  ok(used.size >= 4, 'HMass neredeyse hiç kullanılmıyor: ' + [...used].join(', '));
  const exported = Object.keys(HMass);
  [...used].forEach((name) => {
    ok(exported.indexOf(name) >= 0, 'HMass.' + name + ' dışa açık değil (yazım hatası?)');
  });
  console.log('      kullanılan: ' + [...used].sort().join(', '));
});

t('kullanılan işlev adları gerçekten çağrılabilir', () => {
  ['report', 'summaryText', 'formatGrams', 'sleeveSizeFor'].forEach((n) => {
    eq(typeof HMass[n], 'function', 'HMass.' + n);
  });
  ok(Array.isArray(HMass.BUCKETS) && HMass.BUCKETS.length > 0, 'BUCKETS yok');
  ok(HMass.BUCKET_TR && Object.keys(HMass.BUCKET_TR).length === HMass.BUCKETS.length,
    'BUCKET_TR ile BUCKETS eşleşmiyor');
});

/* ==================================================================== */
console.log('\n=== 3. Rapor demo ve boş projede çalışıyor ===');

t('HMass.report demo projede beklenen alanları döndürüyor', () => {
  const rep = HMass.report(HDemo.build());
  ok(rep.mass && rep.segments && rep.buckets, 'temel alanlar eksik');
  ok(Array.isArray(rep.mass.unknownItems), 'unknownItems dizi değil');
  ok(typeof rep.mass.unknownCount === 'number', 'unknownCount yok');
  ok(typeof rep.mass.assumedWireCount === 'number', 'assumedWireCount yok');
  ok(typeof rep.mass.itemCount === 'number' && typeof rep.mass.knownItemCount === 'number');
  ok(typeof rep.maxOdMm === 'number', 'maxOdMm yok');
  ok(rep.note && rep.note.length > 20, 'yöntem notu yok');
  ok(rep.buckets.every((b) => b.tr && typeof b.grams === 'number'), 'kalem satırları eksik');
});

t('demo projede bilinmeyen kütle kalemleri var (arayüzün asıl gösterdiği şey)', () => {
  const m = HMass.projectMass(HDemo.build());
  ok(m.unknownCount > 0, 'demo projede hiç bilinmeyen yok — bölüm sınanamaz');
  ok(m.unknownItems.length > 0, 'unknownItems boş');
  m.unknownItems.forEach((it) => {
    ok(it.kind && it.label && it.count > 0, 'eksik kalem kaydı: ' + JSON.stringify(it));
  });
  console.log('      demo projede ' + m.unknownCount + ' bilinmeyen kalem, ' +
    m.unknownItems.length + ' satır, bilinen kütle ' + HMass.formatGrams(m.total));
});

t('demo parça özetinde çap ve kılıf ölçüsü üretiliyor', () => {
  const rep = HMass.report(HDemo.build());
  ok(rep.segments.length > 0, 'parça yok');
  rep.segments.forEach((s) => {
    ok(s.odMm > 0, s.from + '→' + s.to + ' çapı yok');
    ok(s.odMethod && s.odMethod.length > 3, 'çap yöntemi yazılmamış');
    /* sleeveSize null OLABİLİR (ölçü tablosu dışı) ama tanımsız olamaz. */
    ok(s.sleeveSize === null || typeof s.sleeveSize === 'number', 'sleeveSize alanı yok');
  });
});

t('boş projede rapor çökmüyor ve sıfır/boş dönüyor', () => {
  const rep = HMass.report(HSchema.createEmpty());
  eq(rep.mass.total, 0);
  eq(rep.mass.unknownCount, 0);
  eq(rep.segments.length, 0);
  eq(rep.buckets.length, HMass.BUCKETS.length);
  eq(rep.maxOdMm, 0);
});

/* ==================================================================== */
console.log('\n=== 4. Bölüm gerçekten çiziliyor ===');

t('demo projede kütle bölümü sayfaya basılıyor', () => {
  const box = massBlock(renderBom(HDemo.build()));
  ok(/Kütle \/ Ağırlık/.test(deepText(box)), 'başlık yok');
  ok(box.querySelectorAll('.drc-sum-card').length >= 4, 'özet kartları eksik');
  ok(box.querySelectorAll('table').length >= 3,
    'üç tablo bekleniyor (kategori, bilinmeyen, demet parçası)');
});

t('kategori dökümü BUCKETS üzerinden ve Türkçe başlıkla çiziliyor', () => {
  const box = massBlock(renderBom(HDemo.build()));
  const table = box.querySelectorAll('table')[0];
  /* başlık satırı + her kategori + bilinen toplam satırı */
  eq(table.querySelectorAll('tr').length, HMass.BUCKETS.length + 2, 'kategori satır sayısı');
  const txt = deepText(table);
  HMass.BUCKETS.forEach((b) => {
    ok(txt.indexOf(HMass.BUCKET_TR[b]) >= 0, HMass.BUCKET_TR[b] + ' kategorisi tabloda yok');
  });
});

t('bilinmeyen kalemlerin HEPSİ listeleniyor (kırpılmıyor)', () => {
  const state = HDemo.build();
  const m = HMass.projectMass(state);
  const box = massBlock(renderBom(state));
  const table = box.querySelectorAll('table')[1];
  eq(table.querySelectorAll('tr').length, m.unknownItems.length + 1, 'bilinmeyen satır sayısı');
  const txt = deepText(table);
  m.unknownItems.forEach((it) => {
    ok(txt.indexOf(it.label) >= 0, 'listede yok: ' + it.label);
  });
});

t('demet parçası tablosunda her parça bir satır', () => {
  const state = HDemo.build();
  const rep = HMass.report(state);
  const box = massBlock(renderBom(state));
  const table = box.querySelectorAll('table')[2];
  eq(table.querySelectorAll('tr').length, rep.segments.length + 1, 'parça satır sayısı');
  const txt = deepText(table);
  ok(txt.indexOf('Önerilen kılıf') >= 0, 'kılıf ölçüsü sütunu yok');
  ok(txt.indexOf('Çekirdek') >= 0, 'çekirdek çapı sütunu yok');
  rep.segments.forEach((s) => {
    ok(txt.indexOf(s.from + ' → ' + s.to) >= 0, 'parça satırı yok: ' + s.id);
  });
});

t('boş projede bölüm çökmüyor, boş-durum notu veriyor', () => {
  const box = massBlock(renderBom(HSchema.createEmpty()));
  const txt = deepText(box);
  ok(/Kütle \/ Ağırlık/.test(txt), 'başlık yok');
  ok(box.querySelectorAll('.empty-note').length >= 1, 'boş-durum notu yok');
  ok(/demet parçası çıkarılamadı/.test(txt), 'boş demet notu yok');
  /* Uyarı bandı yalnız bilinmeyen varken çıkar; boş projede bilinmeyen yok. */
  eq(box.querySelectorAll('.warn-banner').length, 0, 'boş projede uyarı bandı çıktı');
});

t('bozuk / eksik alanlı projede bölüm çökmüyor', () => {
  const s = HDemo.build();
  s.connectors.push(null);
  s.wires.push({ id: 'w-bozuk', endA: null, endB: null });
  s.terminals = null;
  const box = massBlock(renderBom(s));
  ok(deepText(box).length > 100, 'bölüm boş çizildi');
});

/* ==================================================================== */
console.log('\n=== 5. Veri dürüstlüğü ekranda korunuyor ===');

t('toplam "kesin ağırlık" diye sunulmuyor', () => {
  const box = massBlock(renderBom(HDemo.build()));
  const txt = deepText(box);
  ok(txt.indexOf('Bilinen kütle') >= 0, '"Bilinen kütle" ifadesi yok');
  ok(/KESİN AĞIRLIK DEĞİLDİR/.test(txt), 'toplamın kesin olmadığı yazılmamış');
  ok(!/Toplam ağırlık/i.test(txt), '"Toplam ağırlık" ifadesi kullanılmış');
});

t('bilinmeyen kalem adedi göze çarpar biçimde gösteriliyor', () => {
  const state = HDemo.build();
  const m = HMass.projectMass(state);
  const box = massBlock(renderBom(state));
  eq(box.querySelectorAll('.warn-banner').length, 1, 'uyarı bandı yok');
  ok(deepText(box).indexOf(String(m.unknownCount)) >= 0, 'bilinmeyen adedi yazılmamış');
  /* Sayı ayrıca kendi kartında ve hata rengiyle durmalı. */
  const bad = box.querySelectorAll('.drc-sum-card').filter((c) => /sev-error/.test(c.className));
  eq(bad.length, 1, 'bilinmeyen sayısı vurgulu kartta değil');
  ok(deepText(bad[0]).indexOf(String(m.unknownCount)) >= 0, 'kartta yanlış sayı');
});

t('varsayılan tiple hesaplanan kablo sayısı ayrıca yazılıyor', () => {
  const box = massBlock(renderBom(HDemo.build()));
  ok(/varsayılan tiple hesaplandı/.test(deepText(box)), 'varsayım kartı yok');
});

/* Projedeki HER kalemi "kütlesi biliniyor" durumuna getirir.
 *
 * Konektör / kontak / aksesuar / terminal / nokta / eleman kütlesi massG (gram)
 * ile girilir. KABLODA massG ALANI YOKTUR — kablo kütlesi boya bağlıdır, o
 * yüzden kabloda birim kütle (massGPerM, g/m) alanı vardır ve katalogun önüne
 * geçer. Yani katalogda birim ağırlığı bulunmayan kablo (koaksiyeller —
 * data/wirespec.js massGm'i BİLEREK null bırakır, uydurmaz) ARTIK veri girerek
 * kapatılabilir.
 *
 * Bu kurulum yine de massGPerM YOLUNU KULLANMAZ, kabloları bilinen tiple
 * değiştirir. Sebebi bilinçli: bu paketin işi kütle HESABI değil, ekrandaki
 * uyarının veriye BAĞLI olduğunu göstermektir. Elle girilen değer yolunun
 * kendisi cavity-mass-test.js'te sınanıyor; burada da kullanılsaydı iki paket
 * aynı şeyi bekçiler, uyarının katalog yolundan da kalktığı ise sınanmamış
 * kalırdı. "Her şey biliniyor" durumuna ulaşabilmek için o kablolar bilinen
 * bir tiple değiştirilir; bu testin kolaya kaçması değil KURULUMUDUR. */
function fillAllMasses(s) {
  s.connectors.forEach((c) => {
    c.massG = 20;
    (Array.isArray(c.pins) ? c.pins : []).forEach((p) => { if (p) p.massG = 0.4; });
    const acc = c.accessories || {};
    Object.keys(acc).forEach((k) => { if (acc[k] && typeof acc[k] === 'object') acc[k].massG = 5; });
  });
  ['terminals', 'nodes', 'components'].forEach((k) => {
    (Array.isArray(s[k]) ? s[k] : []).forEach((o) => { if (o) o.massG = 3; });
  });
  (Array.isArray(s.wires) ? s.wires : []).forEach((w) => {
    if (!w || HMass.wireMassPerM(s, w).known) return;
    w.partNumber = 'M22759/16-22';
    if (!w.awg) w.awg = '22';
  });
  return s;
}

t('bütün kütleler girilince uyarı bandı kalkıyor', () => {
  /* Karşı sınama: uyarı her durumda basılan sabit metin değil, veriye bağlı. */
  const s = fillAllMasses(HDemo.build());
  const m = HMass.projectMass(s);
  eq(m.unknownCount, 0, 'hâlâ bilinmeyen var: ' + m.unknown.join(' | '));
  const box = massBlock(renderBom(s));
  eq(box.querySelectorAll('.warn-banner').length, 0, 'bilinmeyen yokken uyarı bandı çıktı');
  ok(/Kütlesi bilinmeyen kalem yok/.test(deepText(box)), 'temiz durum notu yok');
  ok(m.total > 0, 'kütle üretilmedi');
});

t('yöntem notu (doluluk faktörü uyarısı) ekranda taşınıyor', () => {
  const box = massBlock(renderBom(HDemo.build()));
  const txt = deepText(box);
  ok(/doluluk faktörü/.test(txt), 'doluluk faktörü notu yok');
  ok(/şartname değeri değil/.test(txt), 'faktörün şartname olmadığı yazılmamış');
});

t('BOM sayfasının eski bölümleri bozulmadı', () => {
  /* Kütle bölümü eklenirken malzeme listesi ve kesim listesi yerinde kalmalı. */
  const box = renderBom(HDemo.build());
  const txt = deepText(box);
  ok(/Malzeme Listesi \(BOM\)/.test(txt), 'BOM başlığı kayboldu');
  ok(/Kesim Listesi/.test(txt), 'kesim listesi kayboldu');
  ok(box.querySelectorAll('.mass-block').length === 1, 'kütle bölümü tek kez çizilmeli');
});

/* ==================================================================== */
console.log('\n=== 6. Kütle dökümü CSV\'ye taşınıyor (Excel ağırlık bütçesi) ===');

/* Kullanıcı ağırlık bütçesini Excel'de tutuyor. CSV ekrandan KOPTUĞU için bu
   paketin buradaki işi iki şeyi bekçilemektir:
     - bilgi gerçekten taşınıyor (kategoriler, bilinmeyen kalemler, varsayım),
     - bağlam de taşınıyor: uyarı metni dosyanın İÇİNDE ve toplam ekrandakiyle
       AYNI sayı. İki hesap ayrışırsa yakalanmalı. */

/* CSV'yi satır satır, hücre hücre çözer (ayraç ';', hücreler "..." içinde). */
function csvCells(csv) {
  return csv.replace(/^﻿/, '').split('\r\n')
    .map((l) => l.split(';').map((c) => c.replace(/^"|"$/g, '').replace(/""/g, '"')));
}

/* '# etiket';'değer' desenindeki bir özet satırının değeri. */
function csvValueOf(csv, label) {
  const row = csvCells(csv).find((c) => c[0] === label);
  ok(row, 'CSV\'de satır yok: ' + label);
  return row[1];
}

/* CSV sayısını okur. Ondalık ayraç VİRGÜLDÜR (Türkçe Excel sözleşmesi; gerekçe
 * ui/bom.js esc() başlığında). Number('30,82') NaN döner, bu yüzden testin
 * kendi çeviricisi var — ayrıca ayracın sessizce noktaya dönmesini de yakalar. */
function csvNum(v) { return Number(String(v).replace(',', '.')); }

t('CSV kütle bloğu üretiliyor ve kategori dökümünü içeriyor', () => {
  const csv = HBom.toCsv(HDemo.build());
  ok(csv.indexOf('# KÜTLE / AĞIRLIK') >= 0, 'kütle bloğu başlığı yok');
  ok(csv.indexOf('Bilinen kütle (g)') >= 0, 'bilinen kütle satırı yok');
  /* Kategoriler ekrandakiyle aynı Türkçe başlıklarla (BUCKET_TR) gelmeli. */
  HMass.BUCKETS.forEach((b) => {
    ok(csv.indexOf(HMass.BUCKET_TR[b]) >= 0, HMass.BUCKET_TR[b] + ' kategorisi CSV\'de yok');
  });
  ok(csv.indexOf('Bilinen toplam') >= 0, 'bilinen toplam satırı yok');
});

t('CSV kütle bloğu kesim listesi bloğuyla AYNI deseni kullanıyor', () => {
  /* Yeni bir biçim icat edilmedi: blok ayracı boş satır + '# BAŞLIK', özet
     satırları '# etiket';'değer'. Desen ayrışırsa dosya iki dille konuşur. */
  const csv = HBom.toCsv(HDemo.build());
  const lines = csv.replace(/^﻿/, '').split('\r\n');
  const iCut = lines.indexOf('"# KESİM LİSTESİ"');
  const iMass = lines.indexOf('"# KÜTLE / AĞIRLIK"');
  ok(iCut > 0, 'kesim listesi başlığı beklenen biçimde değil');
  ok(iMass > iCut, 'kütle bloğu kesim listesinden sonra gelmiyor');
  eq(lines[iMass - 1], '', 'blok boş satırla ayrılmamış');
  /* Malzeme listesinin kendi başlık satırı hâlâ ilk satır. */
  ok(lines[0].indexOf('Kalem') >= 0, 'BOM başlık satırı bozulmuş');
});

t('bilinmeyen kalemlerin HEPSİ CSV\'de satır satır', () => {
  /* Excel'e taşınması gereken asıl bilgi budur: kaç kalem hesap dışı kaldı ve
     HANGİLERİ. Özet sayı tek başına eksik veriyi kapatmaya yaramaz. */
  const state = HDemo.build();
  const m = HMass.projectMass(state);
  const csv = HBom.toCsv(state);
  ok(m.unknownItems.length > 0, 'demo projede bilinmeyen yok — sınama anlamsız');
  ok(csv.indexOf('# KÜTLESİ BİLİNMEYEN KALEMLER') >= 0, 'bilinmeyenler başlığı yok');
  m.unknownItems.forEach((it) => {
    ok(csv.indexOf(it.label) >= 0, 'CSV\'de yok: ' + it.label);
  });
  eq(csvValueOf(csv, '# Kütlesi bilinmeyen kalem'), String(m.unknownCount), 'bilinmeyen adedi:');
});

t('varsayılan tiple hesaplanan kablo sayısı CSV\'de', () => {
  const state = HDemo.build();
  const m = HMass.projectMass(state);
  const csv = HBom.toCsv(state);
  eq(csvValueOf(csv, '# Varsayılan tiple hesaplanan kablo'), String(m.assumedWireCount));
});

t('UYARI METNİ CSV\'nin İÇİNDE (dosya ekrandan koptuğunda da geliyor)', () => {
  const csv = HBom.toCsv(HDemo.build());
  ok(/KESİN AĞIRLIK DEĞİLDİR/.test(csv), 'toplamın kesin olmadığı uyarısı CSV\'de yok');
  ok(/sıfır sayılmaz/.test(csv), 'bilinmeyenin sıfır sayılmadığı yazılmamış');
  ok(/doluluk faktörü/.test(csv), 'yöntem notu CSV\'ye taşınmamış');
  /* Ekrandaki kuralın aynısı: toplam "kesin ağırlık" gibi sunulmamalı. */
  ok(!/Toplam ağırlık/i.test(csv), 'CSV\'de "Toplam ağırlık" ifadesi kullanılmış');
  ok(csv.indexOf('Bilinen kütle (g)') >= 0, '"Bilinen kütle" ifadesi yok');
});

t('uyarı sabit metin değil: bütün kütleler girilince kalkıyor', () => {
  /* Karşı sınama — uyarı veriye bağlı olmasa hiçbir şey söylemezdi. */
  const s = fillAllMasses(HDemo.build());
  eq(HMass.projectMass(s).unknownCount, 0, 'hâlâ bilinmeyen var');
  const csv = HBom.toCsv(s);
  ok(!/KESİN AĞIRLIK DEĞİLDİR/.test(csv), 'bilinmeyen yokken uyarı yine basıldı');
  ok(/Kütlesi bilinmeyen kalem yok/.test(csv), 'temiz durum notu CSV\'de yok');
});

t('EKRANDAKİ toplam ile CSV\'deki toplam AYNI (iki hesap ayrışamaz)', () => {
  const state = HDemo.build();
  const csv = HBom.toCsv(state);
  const csvTotal = csvNum(csvValueOf(csv, '# Bilinen kütle (g)'));
  ok(isFinite(csvTotal), 'CSV toplamı sayı değil');
  eq(csvTotal, HMass.projectMass(state).total, 'CSV toplamı çekirdek raporla ayrıştı:');
  /* Ve ekranda gerçekten o sayı yazıyor: kart metni formatGrams çıktısıdır. */
  const txt = deepText(massBlock(renderBom(state)));
  ok(txt.indexOf(HMass.formatGrams(csvTotal)) >= 0,
    'ekranda ' + HMass.formatGrams(csvTotal) + ' yazmıyor — ekran ile CSV ayrıştı');
  /* Kategori toplamları da ekranla aynı satırlardan gelmeli. */
  const cells = csvCells(csv);
  HMass.report(state).buckets.forEach((b) => {
    const row = cells.find((c) => c[1] === b.tr && c.length === 4);
    ok(row, b.tr + ' kategori satırı CSV\'de yok');
    eq(csvNum(row[2]), b.grams, b.tr + ' kütlesi ayrıştı:');
  });
});

/* Ondalık ayraç Türkçe Excel sözleşmesi gereği VİRGÜL. Sessizce noktaya
 * dönerse hiçbir şey "hata" vermez — Excel sayıyı metin okur, hücre sola
 * yaslanır, toplam alınamaz ve kimse fark etmez. O yüzden bekçilenir. */
t('CSV ondalık ayracı virgül, metin değerler bozulmadan geçiyor', () => {
  const state = HDemo.build();
  const csv = HBom.toCsv(state);
  const total = HMass.projectMass(state).total;
  ok(String(total).indexOf('.') >= 0, 'ön koşul: demo toplamı ondalıklı olmalı');
  const cell = csvValueOf(csv, '# Bilinen kütle (g)');
  ok(cell.indexOf(',') >= 0, 'ondalık ayraç virgül değil: ' + cell);
  ok(cell.indexOf('.') < 0, 'hücrede hâlâ nokta var: ' + cell);
  eq(csvNum(cell), total, 'virgüle çevrilirken değer bozuldu:');

  /* Metin hücreler ASLA çevrilmemeli: parça numaraları ve şartname
   * referansları nokta içerir, virgüle çevirmek veriyi bozar. */
  const withDot = 'MIL-DTL-17/113 v1.2';
  state.connectors[0].partNumber = withDot;
  ok(HBom.toCsv(state).indexOf(withDot) >= 0, 'metin değerdeki nokta virgüle çevrilmiş');
});

t('boş projede CSV çökmüyor ve blok yine dürüst', () => {
  const csv = HBom.toCsv(HSchema.createEmpty());
  ok(csv.indexOf('# KÜTLE / AĞIRLIK') >= 0, 'boş projede kütle bloğu yok');
  eq(csvValueOf(csv, '# Bilinen kütle (g)'), '0');
  eq(csvValueOf(csv, '# Kütlesi bilinmeyen kalem'), '0');
  ok(/kütlesi hesaplanacak kalem yok/.test(csv), 'boş-durum notu CSV\'de yok');
  /* Sıfır toplam "kesin ağırlık" diye sunulmamalı; blok yine de kendini anlatmalı. */
  ok(/sıfır sayılmaz/.test(csv), 'boş projede dürüstlük notu düştü');
});

t('bozuk / eksik alanlı projede CSV çökmüyor', () => {
  const s = HDemo.build();
  s.connectors.push(null);
  s.wires.push({ id: 'w-bozuk', endA: null, endB: null });
  s.terminals = null;
  const csv = HBom.toCsv(s);
  ok(csv.indexOf('# KÜTLE / AĞIRLIK') >= 0, 'bozuk projede blok düştü');
});

t('CSV\'nin Excel uyumu bozulmadı (BOM, ayraç, satır sonu)', () => {
  /* Kütle bloğu eklenirken dosyanın kabuğuna dokunulmamalı: BOM olmadan
     Excel Türkçe karakterleri bozar. */
  const csv = HBom.toCsv(HDemo.build());
  eq(csv.charCodeAt(0), 0xFEFF, 'BOM kaybolmuş');
  ok(csv.indexOf('\r\n') > 0, 'satır sonu CRLF değil');
  const massLines = csv.split('\r\n').slice(csv.split('\r\n').indexOf('"# KÜTLE / AĞIRLIK"'));
  ok(massLines.every((l) => l === '' || l.charAt(0) === '"'),
    'kütle bloğunda tırnaklanmamış hücre var (ayraç içeren metin dosyayı kaydırır)');
});

console.log('\n' + (fail ? '❌ ' : '✅ ') + pass + ' geçti, ' + fail + ' hata');
process.exit(fail ? 1 : 0);
