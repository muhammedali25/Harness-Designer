/* Harness Designer - Demet çapı ve kütle hesabı
 *
 * Askeri ve havacılık projelerinde demetin KÜTLESİ ve DIŞ ÇAPI iki kritik
 * çıktıdır: kütle uçuş bütçesine, çap ise geçiş deliği / kanal / kılıf
 * ölçüsüne girer.
 *
 * ==================== TEMEL İLKE ====================
 * BİLİNMEYEN SIFIR SAYILMAZ. Kütlesi tanımlı olmayan her kalem ayrıca
 * sayılır ve raporda "bilinen kütle + N kalem bilinmiyor" biçiminde
 * gösterilir. Hiçbir kütle değeri uydurulmaz.
 * ====================================================
 *
 * DEMET ÇAPI YÖNTEMİ
 *   1) Tüm kablolar AYNI çapta ve sayıları 7 veya daha az ise, eşit çaplı
 *      dairelerin bir daire içine KESİN paketlenme oranı kullanılır
 *      (HWireSpec.CORE_RATIO — 2 -> 2.000, 3 -> 2.155, 4 -> 2.414 …).
 *      Bu geometrik bir teoremdir, kestirim değildir.
 *   2) Diğer bütün hâllerde kesit alanları toplanıp doluluk faktörüne bölünür:
 *          A_demet = Σ(π·d_i²/4) / k        D_demet = 2·√(A_demet/π)
 *      k = doluluk faktörü.
 *
 *   DOLULUK FAKTÖRÜ (k = 0.65) BİR ŞARTNAMEDEN GELMEZ. Yuvarlak kabloların
 *   rastgele demetlenmesinde sektörde 0.60–0.75 aralığı kullanılır; 0.65 sıkı
 *   sarılmış demet için orta değerdir. Bu yüzden SABİT DEĞİL, AYARLANABİLİR
 *   PARAMETREDİR: bütün çap fonksiyonları `opts.packing` kabul eder.
 *   Kritik geçişlerde fiziksel numune ile doğrulanmalıdır.
 *
 *   KAPLAMA: demetin üstüne kılıf / örgü / makaron geçiyorsa çap
 *   HWireSpec.sleeveGrowthMm(id) kadar büyür (kılıf duvarının iki katı).
 *
 * KÜTLE KAYNAKLARI
 *   Kablo    : ÖNCE kullanıcının girdiği birim kütle (wire.massGPerM, g/m),
 *              yoksa katalogtan hesaplanan değer. Sıranın gerekçesi
 *              manualWireMassPerM başlığındadır: elle girilen değer tartılmış
 *              veridir, katalog ise nominal geometriden hesaplanan tahmindir.
 *              Bu alan, katalogun "birim ağırlığını bilmiyorum" dediği
 *              kablolarda (koaksiyeller) eksik verinin KAPATILABİLDİĞİ tek
 *              yoldur; öncesinde kullanıcının o satırı kapatma yolu yoktu.
 *              Katalog yolu: HWireSpec.massPerMeter — kesit × bakır yoğunluğu (8.89 g/cm³,
 *              malzeme kataloğu) × örgü yatış payı + yalıtım halkası hacmi ×
 *              yalıtım yoğunluğu. Tablo değil, GEOMETRİDEN hesaplanır; ayrıntı
 *              ve doğrulama örneği data/wirespec.js 8. bölümdedir.
 *   Kılıf    : HWireSpec.sleeveMassPerMeter(id, demetÇapı) — kılıf halkasının
 *              hacmi × malzeme yoğunluğu × doluluk oranı.
 *   Konektör / kontak / terminal / düğüm / eleman:
 *              nesnenin `massG` alanından (gram) SAVUNMACI okunur. Alan yoksa
 *              ya da sayı değilse o kalem BİLİNMİYOR sayılır; toplama katkı
 *              vermez ve `unknown` listesine girer.
 *
 * BİLİNMEYEN KABLO TİPİ
 *   Kablonun parça numarası çözülemezse çap ve kütle M22759/16 varsayılan
 *   tipinden hesaplanır ve o kalem `assumed` (varsayılan tipten) işaretlenir.
 *   Varsayım sayısı raporda ayrıca gösterilir; "bilinen" ile karıştırılmaz.
 *
 *   AMA: tip ÇÖZÜLDÜ ve katalog o tipin birim ağırlığını BİLMEDİĞİNİ söylüyorsa
 *   (koaksiyeller — data/wirespec.js "massGm: null bırakılmıştır (uydurulmadı)")
 *   varsayılan tipe DÜŞÜLMEZ: kütle bilinmiyor kalır ve bilinmeyen olarak
 *   sayılır. Gerekçesi massLookup başlığındadır. Bu kural yalnız KÜTLE için
 *   geçerlidir; koaksiyelin ÇAPI gerçek veridir ve hesaplanmaya devam eder.
 *
 *   O KALEM ARTIK KAPATILABİLİR: kullanıcı kablonun birim kütlesini denetçiden
 *   girerse (wire.massGPerM) kalem bilinene döner. Katalog yine değişmez —
 *   "bilmiyorum" cevabı doğru cevaptır; değişen, kullanıcının kendi ölçümünü
 *   yazabildiği bir yerin AÇILMIŞ olmasıdır.
 */
(function () {
  /* Doluluk faktörü — şartname değeri DEĞİLDİR, bkz. dosya başı. */
  const PACKING = 0.65;
  const DEFAULT_OD = 1.4;             // kablo çapı bilinmiyorsa varsayılan (mm)
  const DEFAULT_TYPE = 'M22759/16';   // parça numarası çözülemezse varsayılan tip

  /* Kütle dökümünün kalemleri; toplam bunların toplamıdır. */
  const BUCKETS = ['wires', 'sleeving', 'connectors', 'contacts', 'accessories',
    'terminals', 'nodes', 'components'];

  const BUCKET_TR = {
    wires: 'Kablo', sleeving: 'Kılıf / koruma', connectors: 'Konektör gövdesi',
    contacts: 'Kontak', accessories: 'Aksesuar (backshell / boot / tıpa)',
    terminals: 'Terminal', nodes: 'Demet noktası', components: 'Hat üstü eleman'
  };

  /* --- Yardımcılar --- */


  const r2 = (v) => (v == null || !isFinite(v)) ? null : Math.round(v * 100) / 100;

  /* Bozuk proje dosyalarında alan dizi olmayabilir; okuyan taraf çökmemeli. */
  const arr = (o, k) => (o && Array.isArray(o[k])) ? o[k] : [];

  /* Doluluk faktörünü seçenekten alır; geçersizse varsayılana döner. */
  function packingOf(opts) {
    const k = opts && Number(opts.packing);
    return (isFinite(k) && k > 0 && k <= 1) ? k : PACKING;
  }

  /* Bir varlığın kütlesi (gram). Alan HENÜZ ŞEMADA OLMAYABİLİR: savunmacı
   * okunur, yoksa/geçersizse null döner — sıfır DEĞİL. */
  function massGOf(obj) {
    if (!obj || typeof obj !== 'object') return null;
    const v = obj.massG;
    if (v === null || v === undefined || v === '') return null;
    const n = Number(v);
    return (isFinite(n) && n >= 0) ? n : null;
  }

  /* Kaplamanın (kılıf / örgü / makaron) çapa eklediği artış (mm). */
  function coverGrowth(sleeveType) {
    if (!sleeveType || sleeveType === 'none') return 0;
    if (!window.HWireSpec || !HWireSpec.sleeveGrowthMm) return 0;
    try {
      const g = HWireSpec.sleeveGrowthMm(sleeveType);
      return (g != null && isFinite(g)) ? g : 0;
    } catch (e) { return 0; }
  }

  /* Kablonun kendi parça numarasından çözülen tip; yoksa null. */
  function wireTypeId(wire) {
    if (!wire || !wire.partNumber || !window.HWireSpec || !HWireSpec.parsePartNumber) return null;
    try {
      const p = HWireSpec.parsePartNumber(wire.partNumber);
      return (p && p.typeId) ? p.typeId : null;
    } catch (e) { return null; }
  }

  /* Kablonun dış çapı.
   *   { od, known, assumed, source }
   *   known   : bir değer üretilebildi mi
   *   assumed : değer kablonun KENDİ tipinden değil, varsayılan tipten geldi */
  function wireOd(state, wire) {
    if (!window.HWireSpec || !HWireSpec.odFor) {
      return { od: DEFAULT_OD, known: false, assumed: false, source: 'bilinmiyor' };
    }
    const awg = HSchema.wireAwg(state, wire);
    let od = null;
    const tid = wireTypeId(wire);
    try {
      if (tid) od = HWireSpec.odFor(tid, awg);
      if (od != null) return { od, known: true, assumed: false, source: tid };
      od = HWireSpec.odFor(DEFAULT_TYPE, awg);
    } catch (e) { od = null; }
    if (od != null) return { od, known: true, assumed: true, source: DEFAULT_TYPE + ' (varsayılan)' };
    return { od: DEFAULT_OD, known: false, assumed: false, source: 'bilinmiyor' };
  }

  /* Bir tipin KÜTLE kaydını ÜÇ DURUMLU okur — kütle yolunun tamamı buna dayanır.
   *
   *   'değer'      : katalog gram değeri verdi
   *   'bilinmiyor' : katalog tipi TANIYOR ama birim ağırlığını BİLMEDİĞİNİ söylüyor
   *                  (data/wirespec.js koaksiyeller: "massGm: null bırakılmıştır
   *                  (uydurulmadı)"). massInfo bu durumda gPerM'i null olan bir
   *                  NESNE döndürür — "nesne geldi" ile "değer geldi" aynı şey değil.
   *   'yok'        : katalog bu tip + AWG için hiçbir şey döndüremedi (tip yok,
   *                  ya da tip bu AWG'yi desteklemiyor)
   *
   * ÜÇÜNCÜ DURUM NEDEN AYRI — birleştirmeyin:
   * 'bilinmiyor' ile 'yok' dışarıdan bakınca "değer üretilemedi" diye aynı görünür
   * ama VARSAYIM HAKKI bakımından zıttırlar. 'yok' hâlinde elimizde hiçbir bilgi
   * yoktur; tipik bir montaj teli (DEFAULT_TYPE) varsaymak makul bir tabandır.
   * 'bilinmiyor' hâlinde ise katalog o tipi tanıyıp "ağırlığını bilmiyorum"
   * DEMİŞTİR: RG-316 / RG-142 gibi koaksiyeller örgü ekran + dielektrik + kılıf
   * taşır, aynı nominal AWG'de tek damarlı PTFE montaj telinden bambaşka ağırlıktadır.
   * Oraya M22759/16'nın gramını koyup "varsayıldı" etiketi yapıştırmak, BAŞKA BİR
   * NESNENİN değerini bu nesnenin değeriymiş gibi raporlamaktır; `assumed` etiketi
   * "makul varsayılan" diye okunur ve bu okuma orada yanlıştır. Modülün "veri
   * uydurmama" ilkesi tam olarak bunu yasaklar.
   *
   * SONUÇ: 'bilinmiyor' varsayıma DÜŞMEZ, bilinmeyen kalır ve raporda sayılır.
   * Bu ayrım YALNIZCA kütle yolundadır. wireOd (çap) aynı şeyi YAPMAZ, çünkü
   * koaksiyelde çap GERÇEK VERİDİR (fixedOdMm: RG-316 -> 2.49 mm); orada katalog
   * "bilmiyorum" demiyor, biliyor. İki yolu tek kurala indirmeye çalışan, çalışan
   * çap hesabını bozar. */
  function massLookup(typeRef, awg) {
    if (!typeRef || !window.HWireSpec || !HWireSpec.massInfo) return { state: 'yok', info: null };
    let i = null;
    try { i = HWireSpec.massInfo(typeRef, awg); } catch (e) { i = null; }
    if (!i) return { state: 'yok', info: null };
    return (i.gPerM != null) ? { state: 'değer', info: i } : { state: 'bilinmiyor', info: i };
  }

  /* ============ ELLE GİRİLEN BİRİM KÜTLE (wire.massGPerM, g/m) ============
   *
   * NEDEN VAR: katalog bir tipin ağırlığını bilmediğini söylediğinde (yukarıya
   * bakınız) kalem "bilinmiyor" kalıyordu ve kullanıcının bunu kapatmasının
   * HİÇBİR YOLU yoktu. Malzeme Listesi eksik kütle kalemlerini "kapatılacak
   * liste" diye sunarken kablo satırı için çıkmaz sokaktı. Bu alan, kullanıcının
   * KENDİ ölçtüğü değeri projeye yazmasıdır.
   *
   * NEDEN KATALOGTAN ÖNCE GELİR: elle girilen değer bu makaranın tartılmış /
   * doğrulanmış ağırlığıdır; katalog ise tipin nominal geometrisinden
   * hesaplanan bir tahmindir (bkz. data/wirespec.js 8. bölüm). Elinde ölçüm
   * olan kullanıcıya "hayır, ben hesabıma güveniyorum" demek, alanı baştan
   * anlamsız kılardı. Bu yüzden ezme SESSİZ DEĞİLDİR: denetçi alanı katalog
   * değeri bilinen kabloda da gösterir ve "girilen değer katalogu EZER" der.
   *
   * ÇOK DAMARLI KABLODA YOK SAYILIR — KARARIN TAMAMI BURADADIR:
   * Kullanıcı bir kabloyu tarttığında ölçtüğü şey ÇOK DAMARLI KABLONUN
   * TAMAMIDIR, tek damar değil. Bu model damarı (wire) tutar, kablo takımını
   * (cable) ayrı bir kayıtta tutar ve her damarın kendi boyu vardır. 12 damarlı
   * bir kablonun 45 g/m'sini 12 damarın her birine yazmak toplamı 12 KATINA
   * çıkarır; üstelik sessizce, çünkü her satır tek başına makul görünür.
   *   REDDEDİLEN 1 — "değeri damar sayısına böl": kablonun ekranı, dolgusu ve
   *     dış kılıfı damarlara ait değildir; bölme işlemi ölçülen değeri
   *     ölçülmemiş bir şeye dönüştürür, yani veri uydurur.
   *   REDDEDİLEN 2 — "değeri yalnızca ilk damara say": hangi damarın 'ilk'
   *     olduğu sıralamaya bağlıdır; damar silinince kütle sessizce kaybolur.
   *   REDDEDİLEN 3 — "kütleyi cable kaydına koy": DOĞRU YER BUDUR ama kablonun
   *     FİZİKSEL BOYU modelde tanımlı değildir (boy damarındır ve damarlar ayrı
   *     ayrı güzergâh izleyebilir). Boy tanımlanmadan g/m toplama çevrilemez;
   *     yarım yapılmış bir alan, olmayan alandan kötüdür. Kablo boyu modele
   *     girdiği gün bu kararın yeri burasıdır.
   * SONUÇ: alan yalnızca kablo takımına bağlı OLMAYAN ya da takımı tek
   * damardan ibaret olan tellerde geçerlidir. Geçersiz olduğu yerde değer
   * SİLİNMEZ (kullanıcının verisidir) ama HESABA KATILMAZ ve denetçi bunu
   * ekranda yazar — sessizce yok saymak, sessizce 12'yle çarpmak kadar kötüdür.
   *
   * 0 g/m KABUL EDİLİR: massGOf ile aynı sözleşme (bkz. tests: "massG = 0
   * geçerli bir değerdir"). 0 bir İDDİADIR ("ağırlığı yok"), boş alan ise
   * iddiasızdır; ikisini ayıran şey alanın boş olup olmamasıdır, ikinci bir
   * kural icat edilmedi. Negatif değer fiziksel değildir, bilinmiyor sayılır.
   *
   * Dönüş: { gPerM, allowed, present, reason }
   *   gPerM   : hesaba katılacak değer (yok/geçersiz/izinsizse null)
   *   present : kullanıcı bir değer girmiş mi (izinli olmasa bile)
   *   allowed : bu kablo türünde elle giriş anlamlı mı
   *   reason  : izin yoksa Türkçe gerekçe (denetçi ekrana basar) */
  function manualWireMassPerM(state, wire) {
    const out = { gPerM: null, allowed: true, present: false, reason: '' };
    if (!wire || typeof wire !== 'object') { out.allowed = false; return out; }

    const v = wire.massGPerM;
    const n = (v === null || v === undefined || v === '') ? null : Number(v);
    out.present = (n != null && isFinite(n) && n >= 0);

    if (wire.cableId) {
      /* Kablo kaydı BULUNAMAZSA damar fiilen bağımsızdır: modelin geri kalanı
         (AWG, renk, parça no) da bu durumda damarın kendi alanlarına düşer.
         Burada farklı davranıp değeri yok saymak, kopuk bir bağ yüzünden
         kullanıcının ölçümünü sessizce çöpe atmak olurdu. */
      const cable = arr(state, 'cables').find((c) => c && c.id === wire.cableId) || null;
      const condCount = cable ? (Array.isArray(cable.conductors) ? cable.conductors.length : 0) : 0;
      if (cable && condCount > 1) {
        out.allowed = false;
        out.reason = (cable.refDes || 'Kablo') + ' kaydı ' + condCount +
          ' damarlı: tartılan ağırlık kablonun TAMAMINA aittir, tek damara değil. ' +
          'Damar başına yazılırsa proje toplamı damar sayısı kadar katlanır.';
        return out;
      }
    }
    if (out.present) out.gPerM = n;
    return out;
  }

  /* Kablonun KATALOGTAN gelen birim kütlesi (g/m) — elle girilen değere
   * BAKMAZ. Ayrı durmasının sebebi denetçidir: kullanıcıya "katalog ne diyor,
   * senin girdiğin değer neyi eziyor" diye göstermek için katalogun kendi
   * cevabı gerekir. wireMassPerM bu fonksiyonu sarar; kararın kendisi tek
   * yerde (burada) kalır.
   *
   * Alanlar wireOd ile aynı anlamdadır; ayrımın gerekçesi massLookup
   * başlığındadır. Değerin kendisi HWireSpec.massPerMeter'dan alınır (yuvarlama
   * tek yerde kalsın diye); massLookup yalnızca KARARI verir. */
  function wireCatalogMassPerM(state, wire) {
    const none = { gPerM: null, known: false, assumed: false, source: 'bilinmiyor' };
    if (!window.HWireSpec || !HWireSpec.massPerMeter) return none;
    const awg = HSchema.wireAwg(state, wire);
    const tid = wireTypeId(wire);
    const own = massLookup(tid, awg);
    if (own.state === 'değer') {
      return { gPerM: HWireSpec.massPerMeter(tid, awg), known: true, assumed: false, source: tid };
    }
    /* Katalog "bu tipi tanıyorum, ağırlığını bilmiyorum" dedi -> varsayıma DÜŞÜLMEZ. */
    if (own.state === 'bilinmiyor') {
      return { gPerM: null, known: false, assumed: false, source: tid + ' (katalogda birim ağırlık yok)' };
    }
    const def = massLookup(DEFAULT_TYPE, awg);
    if (def.state === 'değer') {
      return {
        gPerM: HWireSpec.massPerMeter(DEFAULT_TYPE, awg), known: true, assumed: true,
        source: DEFAULT_TYPE + ' (varsayılan)'
      };
    }
    return none;
  }

  /* Kablonun birim kütlesi (g/m) — kütle yolunun tek giriş noktası.
   *
   * SIRA: önce ELLE GİRİLEN değer, sonra katalog. Gerekçesi
   * manualWireMassPerM başlığındadır.
   *
   * Elle girilen değer varsayım DEĞİLDİR (assumed: false): varsayım "biz
   * seçtik", bu ise "kullanıcı ölçtü". İkisini aynı sayaca koymak,
   * `assumedWireCount` kartını okuyan mühendise kendi girdiği ölçümü
   * "uydurulmuş" diye gösterirdi.
   *
   * NEDEN HWireSpec KONTROLÜNDEN ÖNCE: elle girilen değerin kataloga ihtiyacı
   * yoktur. data/wirespec.js yüklenmemiş olsa bile kullanıcının verisi
   * çalışmalıdır. */
  function wireMassPerM(state, wire) {
    const man = manualWireMassPerM(state, wire);
    if (man.gPerM != null) {
      return { gPerM: man.gPerM, known: true, assumed: false, source: 'elle girildi (g/m)' };
    }
    return wireCatalogMassPerM(state, wire);
  }

  /* Kablonun iletken / yalıtım kütle ayrımı (g/m). Yalıtım payı bilinmiyorsa
   * yalnızca iletken döner; eksik pay UYDURULMAZ.
   *
   *   { conductorGPerM, insulationGPerM, totalGPerM, source, assumed, assumedTypeId }
   *   assumed       : değer kablonun KENDİ tipinden değil, varsayılan tipten geldi
   *   assumedTypeId : varsayımın düşüldüğü tip (assumed false ise null)
   *
   * NEDEN `assumed` EKLENDİ — bu bir TUZAK KALDIRMADIR:
   * Fonksiyon eskiden tipi `wireTypeId(wire) || DEFAULT_TYPE` diye seçiyor, yani
   * parça numarası çözülemeyen kabloyu SESSİZCE varsayılan tipe düşürüyor ama
   * bunu çağırana SÖYLEMİYORDU. Çağıran her arayüz varsayımı "bilinen" diye
   * raporlardı; modülün "veri uydurmama" duruşu tam da orada kırılırdı. Nitekim
   * ağırlık panelini yazan taraf fonksiyonu bu yüzden bilerek kullanmadı — yani
   * fonksiyon kullanılamaz durumdaydı ve sebebini bilmeyen biri onu kullanıp
   * sessizce yanlış rapor üretebilirdi.
   *
   * ÖLÇÜT wireMassPerM İLE AYNIDIR, öyle kalmalıdır: ikisi de massLookup'ın üç
   * durumlu kararını kullanır — kendi tipi değer verdiyse varsayım yok; katalog
   * o tipin ağırlığını BİLMEDİĞİNİ söylediyse (koaksiyeller) varsayıma DÜŞÜLMEZ,
   * bilinmeyen kalır; katalog hiçbir şey döndüremediyse varsayılan tipe düşülür
   * ve varsayım işaretlenir. Gerekçesi massLookup başlığındadır.
   * Bu, projectMass'in `assumedWireCount` sayacının kullandığı ölçütün ta
   * kendisidir; İKİNCİ BİR "varsayım" kavramı icat edilmedi. Aynı kablo iki
   * yoldan sorulduğunda aynı cevap gelir ve tests/cavity-mass-test.js bunu iki
   * yolu karşılaştırarak bekçiler.
   *
   * `source` alanının anlamı DEĞİŞMEDİ: o hâlâ değerin YÖNTEMİ ('hesaplanan' /
   * 'tablo'), tipin adı değil. Hangi tipe düşüldüğü assumedTypeId'dedir; mevcut
   * çağıranların okuduğu alanların anlamı bozulmasın diye böyle ayrıldı.
   *
   * İletken / yalıtım dökümünü GÖSTEREN bir arayüz BİLEREK EKLENMEDİ:
   * kullanılmayan bir arayüz yazmak yerine, kullanıldığı gün doğru olacak bir
   * fonksiyon bırakıldı. */
  function wireMassBreakdown(state, wire) {
    const out = {
      conductorGPerM: null, insulationGPerM: null, totalGPerM: null,
      source: 'bilinmiyor', assumed: false, assumedTypeId: null
    };
    /* ELLE GİRİLEN DEĞER burada da katalogtan öncedir; iki fonksiyon aynı
     * kararı vermek zorundadır (bkz. yukarıdaki "ÖLÇÜT wireMassPerM İLE
     * AYNIDIR" notu ve onu bekçileyen test).
     *
     * AMA AYRIM UYDURULMAZ: kullanıcı tek bir sayı girer (g/m), bu sayı
     * iletken ile yalıtımın nasıl paylaştığını SÖYLEMEZ. Toplam yazılır,
     * paylar null bırakılır. Payları katalogun oranıyla bölmek —
     * "%77 iletken, %23 yalıtım" — ölçülen değeri ölçülmemiş bir varsayımla
     * karıştırıp ikisini de "girilen değer" diye sunardı; zaten kullanıcının
     * bu alanı doldurmasının sebebi katalogun o kabloyu bilmemesidir. */
    const man = manualWireMassPerM(state, wire);
    if (man.gPerM != null) {
      out.totalGPerM = man.gPerM;
      out.source = 'elle girildi (g/m)';
      return out;
    }
    if (!window.HWireSpec || !HWireSpec.massInfo) return out;
    const awg = HSchema.wireAwg(state, wire);
    const tid = wireTypeId(wire);
    const own = massLookup(tid, awg);
    /* Katalog o tipin ağırlığını bilmediğini SÖYLEDİYSE varsayıma düşülmez:
     * dönüş bilinmiyor kalır (bkz. massLookup başlığı). */
    if (own.state === 'bilinmiyor') return out;
    let info = own.info;
    if (own.state !== 'değer') {
      const def = massLookup(DEFAULT_TYPE, awg);
      if (def.state !== 'değer') return out;
      info = def.info;
      out.assumed = true;
      out.assumedTypeId = DEFAULT_TYPE;
    }
    out.totalGPerM = info.gPerM != null ? info.gPerM : null;
    out.source = info.source || 'bilinmiyor';
    const parts = info.parts || {};
    if (parts.conductor != null) out.conductorGPerM = parts.conductor;
    else if (parts.conductors != null) out.conductorGPerM = parts.conductors;
    if (parts.insulation != null) out.insulationGPerM = parts.insulation;
    return out;
  }

  /* --- Demet çapı --- */

  /* ods: dış çap dizisi (mm).
   * opts.packing : doluluk faktörü (varsayılan PACKING)
   * opts.cover   : kaplama (kılıf) kimliği — çapa büyüme eklenir
   * Dönüş: demet dış çapı (mm). */
  function bundleODFromDiameters(ods, opts) {
    return bundleODInfo(ods, opts).odMm;
  }

  /* Aynı hesabın gerekçeli hâli:
   *   { odMm, coreMm, method, packing, coverMm, count } */
  function bundleODInfo(ods, opts) {
    const list = (ods || []).filter((d) => Number.isFinite(Number(d)) && Number(d) > 0).map(Number);
    const cover = coverGrowth(opts && opts.cover);
    const out = { odMm: 0, coreMm: 0, method: 'boş', packing: packingOf(opts), coverMm: cover, count: list.length };
    if (!list.length) return out;

    if (list.length === 1) {
      out.coreMm = list[0];
      out.method = 'tek kablo';
    } else {
      /* Eşit çaplı ve ≤7 kablo: kesin daire paketleme oranı (geometrik teorem) */
      const same = list.every((d) => Math.abs(d - list[0]) < 1e-9);
      const ratio = (window.HWireSpec && HWireSpec.CORE_RATIO) ? HWireSpec.CORE_RATIO[list.length] : null;
      if (same && ratio) {
        out.coreMm = ratio * list[0];
        out.method = 'kesin daire paketleme (' + list.length + ' eşit çap)';
      } else {
        const area = list.reduce((a, d) => a + Math.PI * d * d / 4, 0);
        const eff = area / out.packing;
        out.coreMm = 2 * Math.sqrt(eff / Math.PI);
        /* Her iki dairenin çap toplamı, onları içeren çemberin alt sınırıdır.
           Alan yaklaşımı az sayıda / farklı çapta bu sınırın altına inebilir. */
        const sorted = list.slice().sort((a, b) => b - a);
        out.method = 'alan / doluluk faktörü (k=' + out.packing + ')';
        if (out.coreMm < sorted[0] + sorted[1]) {
          out.coreMm = sorted[0] + sorted[1];
          out.method += ' · iki en büyük kablonun geometrik alt sınırı';
        }
      }
    }
    out.coreMm = r2(out.coreMm);
    out.odMm = r2(out.coreMm + cover);
    return out;
  }

  function positiveMm(value) {
    if (typeof value !== 'number' && typeof value !== 'string') return null;
    const mm = Number(value);
    return Number.isFinite(mm) && mm > 0 ? mm : null;
  }

  function cableBodyOd(body) {
    if (!body) return null;
    const entered = positiveMm(body.odMm);
    if (entered !== null) return entered;
    return positiveMm(window.HCables?.findById(body.catalogId)?.odMm);
  }

  /* Bir kablonun bağlantı modeli damar başına kayıt tutar. Ortak kılıfın
     altında ise kablo kendi dış çapıyla tek bir fiziksel elemandır. */
  function bundleODReport(state, wires, opts) {
    const items = [];
    const bodies = new Map();
    const cableById = new Map(arr(state, 'cables').filter(Boolean).map(body => [body.id, body]));
    (wires || []).filter(Boolean).forEach(wire => {
      if (wire.cableId) {
        if (!bodies.has(wire.cableId)) {
          bodies.set(wire.cableId, cableBodyOd(cableById.get(wire.cableId)));
        }
      } else {
        const spec = wireOd(state, wire);
        items.push({ ...spec, od: spec.od + (opts?.individualCovers ? coverGrowth(wire.sleeveType) : 0) });
      }
    });
    bodies.forEach(od => items.push({ od, known: od !== null, assumed: false }));
    const unknownCount = items.filter(item => !item.known).length;
    const info = bundleODInfo(items.filter(item => item.known).map(item => item.od), opts);
    if (unknownCount) {
      info.odMm = null;
      info.coreMm = null;
      info.method = 'Fiziksel elemanın dış çapı bilinmiyor';
    }
    info.count = items.length;
    info.assumedCount = items.filter(item => item.assumed).length;
    info.unknownCount = unknownCount;
    return info;
  }

  function bundleOD(state, wires, opts) {
    return bundleODReport(state, wires, opts).odMm;
  }

  /* Hesaplanan çapa uyan standart kılıf ölçüsü (çaptan küçük öneri verilmez).
   * %15 montaj payı bir şartname değeri değil, geçirme kolaylığı için
   * kullanılan pratik paydır; opts.margin ile değiştirilebilir. */
  function sleeveSizeFor(od, opts) {
    if (positiveMm(od) === null) return null;
    const SIZES = [3, 4, 6, 8, 10, 12, 16, 20, 25, 32, 40, 50];
    const margin = (opts && Number(opts.margin) > 0) ? Number(opts.margin) : 1.15;
    const need = od * margin;
    const hit = SIZES.find((s) => s >= need);
    return hit != null ? hit : null;
  }

  /* --- Kütle --- */

  function wireMass(state, wire) {
    const m = wireMassPerM(state, wire);
    if (!m.known) return { grams: 0, known: false, assumed: false, source: m.source };
    const length = physicalLength(state, wire);
    if (length === null) return { grams: 0, known: false, assumed: false, source: 'Kablo boyu eksik veya geçersiz' };
    const lenM = length / 1000;
    return { grams: m.gPerM * lenM, known: true, assumed: !!m.assumed, source: m.source };
  }

  function physicalLength(state, wire) {
    return HSchema.effectiveWireLength(state, wire);
  }

  function sleeveRate(type, coreMm) {
    if (!type || type === 'none') return 0;
    if (!(coreMm > 0)) return null;
    return window.HWireSpec?.sleeveMassPerMeter?.(type, coreMm) ?? null;
  }

  function isSleeved(item) {
    return Boolean(item?.sleeveType && item.sleeveType !== 'none');
  }

  /* Her telin uçları ve ara noktaları fiziksel parçaları belirler. Ölçülen
     parça boyu, o parça üzerindeki kılıf için tek uzunluk kaynağıdır. */
  function segmentSummary(state, opts) {
    if (!state || typeof state !== 'object') return [];
    const groups = new Map();
    const seenSegments = new Set();
    arr(state, 'wires').forEach(wire => {
      const path = HSchema.wireSegmentPath(state, wire);
      path.forEach(step => {
        if (!step.key || step.duplicate) return;
        const group = groups.get(step.key) || { ...step, wires: new Set(), directLengths: new Set() };
        group.wires.add(wire);
        if (path.length === 1) group.directLengths.add(physicalLength(state, wire));
        if (step.segment) seenSegments.add(step.segment);
        groups.set(step.key, group);
      });
    });

    /* Üzerinden tel çözülemeyen fiziksel kılıfın ölçüsü BOM'da bulunabilir.
       Çekirdek çapı olmadığında kütlesi belirsiz olarak listelenir. */
    const rows = [...groups.values()];
    arr(state, 'segments').forEach((segment, index) => {
      if (isSleeved(segment) && !seenSegments.has(segment)) {
        rows.push({ key: segment.id || 'segment:' + index, segment, fromRef: segment.fromRef,
          toRef: segment.toRef, wires: new Set(), directLengths: new Set() });
      }
    });

    return rows.map(group => {
      const wires = [...group.wires];
      const seg = group.segment;
      const sole = wires.length === 1 ? wires[0] : null;
      const localCover = !seg && sole && !sole.cableId && isSleeved(sole);
      const cover = isSleeved(seg) ? seg.sleeveType : localCover ? sole.sleeveType : null;
      const coverSource = isSleeved(seg) ? 'parça' : localCover ? 'kablo' : '';
      const info = bundleODReport(state, wires, { ...opts, cover, individualCovers: !localCover });
      const lengthMm = seg
        ? positiveMm(seg.lengthMm)
        : group.directLengths.size === 1 ? [...group.directLengths][0] : null;

      let gPerM = 0, ownSleeveGPerM = 0, unknownMass = 0, assumedMass = 0;
      wires.forEach(wire => {
        const m = wireMassPerM(state, wire);
        if (!m.known) unknownMass++;
        else {
          if (m.assumed) assumedMass++;
          gPerM += m.gPerM;
        }
        if (!localCover && !wire.cableId && isSleeved(wire)) {
          const spec = wireOd(state, wire);
          ownSleeveGPerM += sleeveRate(wire.sleeveType, spec.known ? spec.od : null) ?? 0;
        }
      });

      const coverGPerM = sleeveRate(cover, info.coreMm);
      const perMeter = wires.length > unknownMass || cover && coverGPerM !== null
        ? gPerM + ownSleeveGPerM + (coverGPerM ?? 0) : null;
      const ref = ep => ep && HSchema.findEntity(state, ep.kind, ep.refId)?.refDes || '?';
      return {
        id: seg?.id || group.key,
        from: ref(group.fromRef),
        to: ref(group.toRef),
        count: wires.length,
        lengthMm,
        odMm: info.odMm || null,
        coreOdMm: info.coreMm || null,
        odMethod: info.method,
        packing: info.packing,
        coverType: cover,
        coverSource,
        coverGrowthMm: info.coverMm,
        assumedOdCount: info.assumedCount,
        unknownOdCount: info.unknownCount,
        unknownMassCount: unknownMass,
        assumedMassCount: assumedMass,
        sleeveSize: sleeveSizeFor(info.odMm),
        massPerMeter: r2(perMeter),
        wireMassPerMeter: wires.length > unknownMass ? r2(gPerM) : null,
        coverMassPerMeter: r2(coverGPerM),
        massGrams: lengthMm !== null && perMeter !== null ? r2(perMeter * lengthMm / 1000) : null,
        coverMassGrams: coverGPerM !== null && lengthMm !== null ? coverGPerM * lengthMm / 1000 : null
      };
    }).sort((a, b) => b.count - a.count);
  }

  /* Aksesuarların kütlesi: her aksesuar ayrı bir kalemdir. */
  const ACC_TR = {
    boot: 'boot', backshell: 'backshell', dustCover: 'toz kapağı', sealingPlug: 'sızdırmazlık tıpası',
    lockRing: 'kilit halkası', jamNut: 'panel somunu', grommet: 'sızdırmazlık lastiği', label: 'etiket'
  };

  function accessoryItems(conn, state) {
    const acc = (conn && conn.accessories) || {};
    const out = [];
    Object.keys(ACC_TR).forEach((k) => {
      const a = k === 'sealingPlug' && state ? Object.assign({}, acc[k], { qty: HSchema.sealingPlugStatus(state, conn).qty }) : acc[k];
      if (k === 'sealingPlug' && !(Number(a && a.qty) > 0)) return;
      if (!a || typeof a !== 'object') return;
      /* Tanımsız aksesuar kalem sayılmaz: type 'none'/boş ve present false ise yok. */
      const present = a.present === true || (a.type && a.type !== 'none') ||
        (Number(a.qty) > 0) || !!a.partNumber;
      if (!present) return;
      const qty = Number(a.qty) > 0 ? Number(a.qty) : 1;
      out.push({ key: k, tr: ACC_TR[k], qty: qty, massG: massGOf(a), partNumber: a.partNumber || '' });
    });
    return out;
  }

  /* Proje geneli kütle dökümü — DÜRÜST RAPOR.
   *
   *   BUCKETS içindeki her alan gram cinsinden BİLİNEN kütle toplamıdır.
   *   total       = bilinen kütlelerin toplamı (bilinmeyenler SIFIR sayılmaz,
   *                 sadece toplamın dışında kalır)
   *   unknown     : kullanıcıya gösterilecek Türkçe satırlar
   *   unknownItems: { kind, label, count } yapısal döküm
   *   unknownCount: kütlesi bilinmeyen KALEM adedi
   *   assumedWireCount : kablo tipi çözülemediği için varsayılan tiple
   *                      hesaplanan kablo adedi (bilinen sayılır ama ayrı gösterilir)
   */
  function projectMass(state, opts, segments = segmentSummary(state, opts)) {
    const out = {
      total: 0,
      unknown: [], unknownItems: [], unknownCount: 0,
      wireCount: 0, knownWireCount: 0, assumedWireCount: 0, unknownWireCount: 0,
      itemCount: 0, knownItemCount: 0, estimatedSharedSleeveCount: 0
    };
    BUCKETS.forEach((b) => { out[b] = 0; });
    if (!state || typeof state !== 'object') return out;

    const addUnknown = (kind, label, count) => {
      const n = count || 1;
      out.unknownItems.push({ kind: kind, label: label, count: n });
      out.unknown.push(label + (n > 1 ? ' (' + n + ' adet)' : ''));
      out.unknownCount += n;
    };

    /* --- Kablolar --- */
    const unknownWireLabels = {};
    arr(state, 'wires').forEach((w) => {
      if (!w) return;
      out.wireCount++;
      out.itemCount++;
      const m = wireMass(state, w);
      if (m.known) {
        out.wires += m.grams;
        out.knownWireCount++;
        out.knownItemCount++;
        if (m.assumed) out.assumedWireCount++;
      } else {
        out.unknownWireCount++;
        const lbl = 'Kablo kütlesi bilinmiyor: ' + (w.partNumber || ('AWG' + (HSchema.wireAwg(state, w) || '?')));
        unknownWireLabels[lbl] = (unknownWireLabels[lbl] || 0) + 1;
      }
    });
    Object.keys(unknownWireLabels).forEach((k) => addUnknown('wire', k, unknownWireLabels[k]));

    /* Tel kılıfı tel boyundan, fiziksel parça kılıfı kendi ölçüsünden gelir. */
    const addSleeve = (grams, label) => {
      out.itemCount++;
      if (grams === null) {
        addUnknown('sleeving', 'Kılıf kütlesi veya ölçüsü bilinmiyor: ' + label);
        return;
      }
      out.sleeving += grams;
      out.knownItemCount++;
    };
    arr(state, 'wires').filter(isSleeved).forEach(wire => {
      const od = wireOd(state, wire);
      const rate = sleeveRate(wire.sleeveType, od.known ? od.od : null);
      const length = physicalLength(state, wire);
      addSleeve(rate !== null && length !== null ? rate * length / 1000 : null, wire.label || wire.id);
    });
    segments.filter(segment => segment.coverSource === 'parça').forEach(segment => {
      addSleeve(segment.coverMassGrams, segment.from + ' → ' + segment.to);
    });

    /* Ortak kılıf demetin üyelerinin etrafındadır. Aynı güzergâhı kullanan
       başka teller bu çap hesabına girmez. */
    arr(state, 'wireGroups').forEach((bundle) => {
      if (!bundle?.sleeveType || bundle.sleeveType === 'none') return;
      const cover = HSchema.groupCovering(state, bundle);
      const label = bundle.refDes || bundle.id;
      out.itemCount++;
      if (cover.lengthMm === null) {
        addUnknown('sleeving', 'Ortak kaplamanın güzergâhı veya boyu eksik: ' + label);
        return;
      }

      const wireIds = new Set(bundle.wireIds);
      const members = arr(state, 'wires').filter(wire => wire && wireIds.has(wire.id));
      const { coreMm } = bundleODReport(state, members, { ...opts, individualCovers: true });
      const gramsPerMeter = sleeveRate(bundle.sleeveType, coreMm);
      if (gramsPerMeter == null) {
        addUnknown('sleeving', 'Ortak kaplama kütlesi hesaplanamadı: ' + label);
        return;
      }

      out.sleeving += gramsPerMeter * cover.lengthMm / 1000;
      out.knownItemCount++;
      out.estimatedSharedSleeveCount++;
    });

    /* --- Konektör gövdeleri --- */
    const unknownConn = {};
    arr(state, 'connectors').forEach((c) => {
      if (!c) return;
      out.itemCount++;
      const g = massGOf(c);
      if (g != null) { out.connectors += g; out.knownItemCount++; }
      else {
        const lbl = 'Konektör gövde kütlesi tanımlı değil: ' + (c.partNumber || c.refDes || '?');
        unknownConn[lbl] = (unknownConn[lbl] || 0) + 1;
      }
    });
    Object.keys(unknownConn).forEach((k) => addUnknown('connector', k, unknownConn[k]));

    /* --- Kontaklar (yalnızca kablo bağlı pinlerde gerçek kontak vardır) --- */
    let contactUnknown = 0;
    arr(state, 'connectors').forEach((c) => {
      if (!c) return;
      let pins = [];
      try { pins = HSchema.signalPins(c) || []; } catch (e) { pins = []; }
      pins.forEach((p) => {
        if (!p) return;
        let loaded = false;
        try { loaded = HContacts.isInstalled(state, c, p); } catch (e) { loaded = false; }
        if (!loaded || !HSchema.hasSeparateContact(c, p)) return;
        out.itemCount++;
        const g = massGOf(p);
        if (g != null) { out.contacts += g; out.knownItemCount++; }
        else contactUnknown++;
      });
    });
    if (contactUnknown) addUnknown('contact', 'Kontak kütlesi tanımlı değil', contactUnknown);

    /* --- Aksesuarlar --- */
    let accUnknown = 0;
    arr(state, 'connectors').forEach((c) => {
      accessoryItems(c, state).forEach((a) => {
        out.itemCount += a.qty;
        if (a.massG != null) { out.accessories += a.massG * a.qty; out.knownItemCount += a.qty; }
        else accUnknown += a.qty;
      });
    });
    if (accUnknown) addUnknown('accessory', 'Aksesuar kütlesi tanımlı değil', accUnknown);

    /* --- Terminal / demet noktası / hat üstü eleman --- */
    [['terminals', 'terminals', 'Terminal kütlesi tanımlı değil'],
      ['nodes', 'nodes', 'Demet noktası kütlesi tanımlı değil'],
      ['components', 'components', 'Hat üstü eleman kütlesi tanımlı değil']
    ].forEach(([bucket, key, label]) => {
      let miss = 0;
      arr(state, key).forEach((o) => {
        if (!o) return;
        if (key === 'terminals' && !HSchema.isPhysicalTerminal(o)) return;
        if (key === 'nodes' && !HSchema.isPhysicalNode(o)) return;
        out.itemCount++;
        const g = massGOf(o);
        if (g != null) { out[bucket] += g; out.knownItemCount++; }
        else miss++;
      });
      if (miss) addUnknown(key, label, miss);
    });

    BUCKETS.forEach((b) => { out[b] = r2(out[b]) || 0; });
    out.total = r2(BUCKETS.reduce((a, b) => a + out[b], 0)) || 0;
    return out;
  }

  function formatGrams(g) {
    if (g == null) return '—';
    return g >= 1000 ? (Math.round(g / 10) / 100) + ' kg' : (Math.round(g * 10) / 10) + ' g';
  }

  /* "Bilinen kütle 184.3 g · 34 kalem bilinmiyor" — DÜRÜST tek satır özet:
   * bilinmeyen kalem sayısı kütlenin yanında, hep birlikte gösterilir. */
  function summaryText(m) {
    if (!m) return '—';
    const parts = ['Bilinen kütle ' + formatGrams(m.total)];
    if (m.unknownCount) parts.push(m.unknownCount + ' kalem bilinmiyor');
    if (m.assumedWireCount) parts.push(m.assumedWireCount + ' kablo varsayılan tiple hesaplandı');
    return parts.join('  ·  ');
  }

  /* Arayüzün tek çağrıda kullanabileceği birleşik rapor. */
  function report(state, opts) {
    const segments = segmentSummary(state, opts);
    const mass = projectMass(state, opts, segments);
    return {
      mass: mass,
      segments: segments,
      buckets: BUCKETS.map((b) => ({ id: b, tr: BUCKET_TR[b], grams: mass[b] })),
      maxOdMm: segments.reduce((a, s) => Math.max(a, s.odMm || 0), 0),
      unknownOdSegments: segments.filter(segment => segment.odMm === null).length,
      summary: summaryText(mass),
      packing: packingOf(opts),
      note: 'Bilinmeyen kütleler toplama SIFIR katkı vermez; ayrıca sayılır. ' +
        'Demet çapı doluluk faktörü (k=' + packingOf(opts) + ') şartname değeri değildir, ayarlanabilir.'
    };
  }

  window.HMass = {
    PACKING, DEFAULT_TYPE, BUCKETS, BUCKET_TR,
    bundleOD, bundleODFromDiameters, bundleODInfo, bundleODReport, sleeveSizeFor,
    coverGrowth, massGOf, accessoryItems,
    wireOd, wireMassPerM, wireCatalogMassPerM, manualWireMassPerM, wireMass, wireMassBreakdown,
    segmentSummary, projectMass, report, summaryText, formatGrams
  };
})();
