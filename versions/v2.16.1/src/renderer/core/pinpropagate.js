/* Harness Designer — Pin Adının Nete Yayılması (Pin Name Propagation)
 *
 * Saf mantık modülü: proje durumunu preview() ile yalnızca OKUR, yalnızca
 * apply() yazar. Arayüzden bağımsızdır, DOM'a dokunmaz.
 *
 *   HPinPropagate.preview(state, end)  { ok, reason, signal, source,
 *                                        targets, conflicts, sameName,
 *                                        skipped, stoppedAtBreakout }
 *   HPinPropagate.apply(state, end, opts)   -> yazılan uç SAYISI
 *
 * `end` = { kind, refId, pinId } biçiminde bir kablo ucudur.
 *
 * NEDEN VAR
 *   Aynı sinyal, karşılıklı iki konektörde iki ayrı kutuya elle yazılıyor.
 *   İki yazımın birbirini tutmaması belgede görünmez: kablo listesi ve Cirris
 *   test programı uçtaki ada bakarak üretilir, yani "ADC1_GND" ile "ADC_GND"
 *   iki ayrı sinyalmiş gibi basılır. Elle kopyalamayı ortadan kaldırmak bu
 *   sessiz hatayı kaynağında keser.
 *
 * YAYMA NEYİN ÜZERİNDEN YAPILIR: ELEKTRİKSEL NET
 *   Aynı elektriksel nette olan iki uç, tanımı gereği aynı iletkenin iki
 *   ucudur; dolayısıyla aynı sinyaldir. Bu, tasarımcının niyetinden bağımsız
 *   olarak DOĞRUDUR — bu yüzden yayma güvenle otomatikleştirilebilir.
 *
 *   Netler YENİDEN KURULMAZ: core/drc.js'in HDrc.nets(state) çıktısı kullanılır.
 *   Tek bir net tanımının olması şart, çünkü kural denetimi, test programı ve
 *   bu modül aynı şeye "net" demek zorundadır.
 *
 * REDDEDİLEN ALTERNATİFLER
 *   1) FİZİKSEL EŞLEŞME (J1 kavite 3  ->  P1 kavite 3).
 *      Reddedildi: bu projede konektörlerin çiftleşme (mate) ilişkisi hiç
 *      modellenmemiştir. "Aynı kavite numarası = aynı sinyal" varsayımı ise
 *      yanlıştır; ters cinsiyetli ve farklı ekleme (insert) düzenli çiftlerde
 *      kavite numaraları eşleşmez. Var olmayan bir ilişkiyi tahmin etmek,
 *      yanlış adı sessizce yazmak demektir.
 *   2) SİNYAL ADI ÜZERİNDEN NET KURMAK (ui/diagram.js içindeki buildNets).
 *      Reddedildi: o net kurulumu, uçları ADLARINA bakarak da birleştirir.
 *      Ad yaymak için ada bakan bir net kullanmak kendi kuyruğunu ısırır —
 *      adı zaten aynı olanlar birleşir, asıl doldurulması gereken boş uçlar
 *      ise ayrı kalır. Yayma yalnızca FİZİKSEL bağlantıya bakmalıdır.
 *   3) YALNIZCA KOMŞU UCA YAYMAK (kablonun öbür ucu).
 *      Reddedildi: ek noktası (splice) üzerinden giden bir sinyalde komşu uç
 *      bir noktadır, karşı konektör değil. Tek adımlık yayma tam da gerçek
 *      demetlerde işe yaramazdı.
 *
 * DALLANMA NOKTASI (breakout) YAYMAYI DURDURUR
 *   core/drc.js dallanma noktasını BİLEREK elektriksel birleşme saymaz:
 *   dallanma, demetin mekanik olarak ayrıldığı yerdir ve farklı devrelerin
 *   kabloları aynı noktada sonlanabilir. Buradaki sonucu da aynıdır — yayma
 *   dallanma noktasında durur. Durmasaydı, yalnızca aynı yerden geçtiği için
 *   başka bir devrenin pinine ad yazılabilirdi; bu "mantıksız sonuç" tarifinin
 *   ta kendisidir. Kullanıcı sebebini görebilsin diye durulan noktaların
 *   referansları stoppedAtBreakout listesinde döndürülür.
 *
 * SESSİZCE ÜZERİNE YAZMAMA KURALLARI (işin özü)
 *   · Kaynak adı BOŞSA hiçbir şey yapılmaz. Boş ad yaymak, dolu uçları
 *     silmek ya da hiçbir işe yaramamak olurdu; ikisi de kullanıcının
 *     beklediği şey değildir.
 *   · Hedefte AYNI ad varsa dokunulmaz ve SAYILMAZ (sameName). Sayılsaydı
 *     "12 uca yazıldı" denip aslında hiçbir şey değişmemiş olabilirdi.
 *   · Hedefte FARKLI ve dolu bir ad varsa bu bir ÇAKIŞMADIR (conflicts).
 *     Üzerine YAZILMAZ; yazılması için apply(..., { overwrite: true })
 *     çağrılmalıdır. Arayüzün görevi bu sayıyı söyleyip onay almaktır.
 *     Gerekçe: dolu bir ad bir insanın kararıdır, otomatik bir işlem onu
 *     sormadan silemez.
 *   · Karşılaştırma BİREBİRDİR (büyük/küçük harf dâhil). "ADC1_GND" ile
 *     "adc1_gnd" aynı sayılsaydı, hangisinin doğru olduğuna bu modül karar
 *     vermiş olurdu; onun yerine çakışma sayılıp kullanıcıya sorulur.
 *
 * GÖVDE (SH) PİNİ NE KAYNAK NE HEDEFTİR
 *   Gövde pini bir kavite değildir; taşıdığı "SHIELD" adı bir sinyal adı değil
 *   yapısal bir etikettir. Ekran bağı ile şase topraklaması çoğu zaman aynı
 *   nete düşer — oraya sinyal adı yazmak kablo listesini bozar.
 *
 * DEMET NOKTALARININ (splice / şase / dallanma) SİNYAL ALANI YOKTUR
 *   Şemada ad taşımazlar; hedef listesine hiç girmezler. Ama ek noktası
 *   elektriksel birleşme olduğu için yayma onun ÜZERİNDEN GEÇER.
 */
(function () {
  /* Sinyal adının hangi nesnenin hangi alanında durduğu varlık tipine göre
   * değişir. Tek yerde çözülür ki okuma (preview) ile yazma (apply) asla
   * farklı alanlara bakmasın. */
  function holderOf(state, ref) {
    if (!state || !ref || !ref.kind || !ref.refId) return null;
    if (typeof HSchema === 'undefined' || !HSchema.findEntity) return null;
    const ent = HSchema.findEntity(state, ref.kind, ref.refId);
    if (!ent) return null;

    /* Konektör ve eleman: ad PİNİN üstündedir (kavite başına ayrı ad). */
    if (ref.kind === 'connector' || ref.kind === 'component') {
      const pins = Array.isArray(ent.pins) ? ent.pins : [];
      const pin = pins.find((p) => p && p.id === ref.pinId);
      if (!pin) return null;
      return { obj: pin, field: 'signal', isShell: !!pin.isShell };
    }
    /* Terminal: varlığın kendisi TEK uçtur, ad onun üstündedir. */
    if (ref.kind === 'terminal') {
      return { obj: ent, field: 'signal', isShell: false };
    }
    /* Demet noktası (node): sinyal alanı yoktur. */
    return null;
  }

  function trim(v) { return String(v == null ? '' : v).trim(); }

  function refOf(end) {
    return {
      kind: String((end && end.kind) || ''),
      refId: String((end && end.refId) || ''),
      pinId: (end && end.pinId) ? String(end.pinId) : ''
    };
  }

  /* HDrc'nin çözdüğü uçtan bizim sade uç referansımıza. */
  function refOfResolved(e) {
    return { kind: e.kind, refId: e.refId, pinId: e.pin ? e.pin.id : '' };
  }

  function sameRef(a, b) {
    return a.kind === b.kind && a.refId === b.refId && (a.pinId || '') === (b.pinId || '');
  }

  /* Kullanıcıya gösterilecek kısa etiket (ör. "J2-3", "E1"). */
  function labelOf(state, ref) {
    if (typeof HSchema === 'undefined' || !HSchema.endpointInfo) return ref.refId;
    const info = HSchema.endpointInfo(state, ref);
    return info.short || info.label || ref.refId;
  }

  function item(state, ref, current) {
    return {
      kind: ref.kind, refId: ref.refId, pinId: ref.pinId,
      label: labelOf(state, ref),
      current: current
    };
  }

  /* ================= preview ================= */

  /* Durumu DEĞİŞTİRMEZ. Arayüz önce bunu çağırır, kaç uca yazılacağını ve kaç
   * çakışma olduğunu gösterir, sonra apply()'a gelir. */
  function preview(state, end) {
    const out = {
      ok: false, reason: '', signal: '',
      source: null, targets: [], conflicts: [], sameName: [],
      skipped: [], stoppedAtBreakout: []
    };

    const ref = refOf(end);
    if (!state || !ref.kind || !ref.refId) {
      out.reason = 'Geçerli bir uç seçilmedi.';
      return out;
    }
    if (typeof HDrc === 'undefined' || !HDrc.nets) {
      /* Ağları kuran tek yer core/drc.js'tir; o yoksa tahmin yürütülmez. */
      out.reason = 'Kural denetimi modülü yüklenmedi; net bulunamıyor.';
      return out;
    }

    const src = holderOf(state, ref);
    if (!src) {
      out.reason = ref.kind === 'node'
        ? 'Demet noktalarının sinyal adı yoktur; yaymayı bir pinden başlatın.'
        : 'Bu uçta sinyal adı tutulmuyor.';
      return out;
    }
    if (src.isShell) {
      out.reason = 'Gövde (SH) pini bir kavite değildir; ekran bağının adı sinyal olarak yayılmaz.';
      return out;
    }

    out.signal = trim(src.obj[src.field]);
    out.source = item(state, ref, out.signal);
    if (!out.signal) {
      out.reason = 'Önce bu pine bir sinyal adı girin; boş ad yayılmaz.';
      return out;
    }

    let nets;
    try {
      nets = HDrc.nets(state) || [];
    } catch (e) {
      out.reason = 'Elektriksel ağlar kurulamadı: ' + ((e && e.message) || e);
      return out;
    }

    const net = nets.find((n) => (n.ends || []).some((e) => sameRef(refOfResolved(e), ref)));
    if (!net) {
      /* Ağa girebilmek için kablonun İKİ ucunun da çözülebilir olması gerekir
       * (bkz. core/drc.js netsOf). Bozuk uçlu kablo ayrıca DRC'de raporlanır. */
      out.reason = 'Bu uç bir nete bağlı değil: takılı kablo yok ya da kablonun diğer ucu geçersiz.';
      return out;
    }

    const seenBreakout = {};
    net.ends.forEach((e) => {
      const r = refOfResolved(e);
      if (sameRef(r, ref)) return;

      if (r.kind === 'node') {
        /* Dallanma noktası: yayma burada durur, kullanıcıya sebebi söylenir. */
        if (e.entity && e.entity.type === 'breakout') {
          const rd = e.refDes || e.entity.refDes || '?';
          if (!seenBreakout[rd]) { seenBreakout[rd] = true; out.stoppedAtBreakout.push(rd); }
        }
        return;   /* ek / şase / ekran noktası: üzerinden geçilir, ad yazılmaz */
      }

      const h = holderOf(state, r);
      if (!h) return;
      const it = item(state, r, trim(h.obj[h.field]));
      if (h.isShell) { it.why = 'gövde (SH) pini'; out.skipped.push(it); return; }
      if (it.current === out.signal) { out.sameName.push(it); return; }
      if (it.current) { out.conflicts.push(it); return; }
      out.targets.push(it);
    });

    out.ok = true;
    return out;
  }

  /* ================= apply ================= */

  /* Boş adlı hedefleri doldurur. opts.overwrite doğruysa ÇAKIŞMALARI da ezer —
   * bu kararı yalnızca kullanıcı onayı verebilir, varsayılanı yanlıştır.
   * Dönen sayı GERÇEKTEN DEĞİŞEN uç sayısıdır: adı zaten aynı olanlar
   * sayılmaz, yoksa "yazıldı" denip hiçbir şey değişmemiş olabilirdi. */
  function apply(state, end, opts) {
    const o = opts || {};
    const p = preview(state, end);
    if (!p.ok) return 0;

    let n = 0;
    const write = (it) => {
      const h = holderOf(state, it);
      if (!h) return;
      if (trim(h.obj[h.field]) === p.signal) return;
      h.obj[h.field] = p.signal;
      n++;
    };
    p.targets.forEach(write);
    if (o.overwrite) p.conflicts.forEach(write);
    return n;
  }

  window.HPinPropagate = { preview, apply };
})();
