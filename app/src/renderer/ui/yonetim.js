/* Yönetici ekranı — HYonetim.
 *
 * YALNIZCA YÖNETİCİDE AÇILIR. Menü öğesi de gizlenir, ama asıl kapı sunucudadır:
 * buradaki her işlem bir API çağrısına dönüşür ve sunucu yetkiyi yeniden
 * sorar. İstemcideki gizleme bir güvenlik önlemi DEĞİL, gereksiz düğme
 * göstermeme nezaketidir.
 *
 * DÖRT İŞ, DÖRT SEKME — ve sırası kasıtlı:
 *
 *   1. Doğrulama kuyruğu  Biriken iş. Kullanıcı bekliyor; en üstte.
 *   2. Stok numaraları    Düzeltme talebi. Kilitli alan gören kullanıcı
 *                         yöneticiye başvuruyor, cevabı burada veriliyor.
 *   3. Kilitler           Sıkışmış proje. Nadir ama acil.
 *   4. Denetim izi        Geçmişe bakış. Acil değil, en altta.
 *
 * Sekme başlıklarında BEKLEYEN İŞ SAYISI yazar. Yönetici ekranı açtığında
 * "yapılacak bir şey var mı" sorusunun cevabını aramak zorunda kalmamalı.
 */
(function () {
  'use strict';

  let overlay = null, tabsEl = null, bodyEl = null, ozetEl = null;
  let aktif = 'kuyruk';
  let veri = { kayitlar: [], stoklar: {}, projeler: [], denetim: [], kullanicilar: [] };
  let yukleniyor = false;

  function T(k, v) {
    return (window.HI18n && HI18n.t) ? HI18n.t(k, v) : k;
  }

  const SEKMELER = [
    { id: 'kuyruk', anahtar: 'ui.yon.tab.kuyruk' },
    { id: 'kullanici', anahtar: 'ui.yon.tab.kullanici' },
    { id: 'stok', anahtar: 'ui.yon.tab.stok' },
    { id: 'kilit', anahtar: 'ui.yon.tab.kilit' },
    { id: 'denetim', anahtar: 'ui.yon.tab.denetim' }
  ];

  /* ================= Yardımcılar ================= */

  function h(etiket, sinif, metin) {
    const e = document.createElement(etiket);
    if (sinif) e.className = sinif;
    if (metin != null) e.textContent = metin;
    return e;
  }

  function dugme(metin, sinif, tiklama) {
    const b = h('button', sinif || 'mini-btn', metin);
    b.type = 'button';
    b.addEventListener('click', tiklama);
    return b;
  }

  /* "3 dakika önce" — yöneticinin sorduğu soru "ne zaman" değil "ne kadar
   * oldu". Ölü kilit ve bayat kayıt bu ölçekte görünür. */
  function gecenSure(iso) {
    const t = new Date(iso).getTime();
    if (!isFinite(t)) return '?';
    const dk = Math.floor((Date.now() - t) / 60000);
    if (dk < 1) return T('ui.yon.sure.simdi');
    if (dk < 60) return T('ui.yon.sure.dk', { n: dk });
    const sa = Math.floor(dk / 60);
    if (sa < 24) return T('ui.yon.sure.sa', { n: sa });
    return T('ui.yon.sure.gun', { n: Math.floor(sa / 24) });
  }

  function tarihSaat(iso) {
    const d = new Date(iso);
    if (!isFinite(d.getTime())) return '?';
    const ik = (n) => (String(n).length < 2 ? '0' + n : String(n));
    return ik(d.getDate()) + '.' + ik(d.getMonth() + 1) + '.' + d.getFullYear() +
      ' ' + ik(d.getHours()) + ':' + ik(d.getMinutes());
  }

  function bos(mesaj) {
    const d = h('div', 'yon-bos');
    d.appendChild(h('div', 'yon-bos-im', '✓'));
    d.appendChild(h('div', null, mesaj));
    return d;
  }

  function tablo(basliklar) {
    const sar = h('div', 'yon-tsar');
    const t = h('table', 'yon-tablo');
    const th = h('tr');
    basliklar.forEach((b) => th.appendChild(h('th', null, b)));
    t.appendChild(th);
    sar.appendChild(t);
    return { sar: sar, t: t };
  }

  function bildir(mesaj, tur) {
    if (window.HApp && HApp.toast) HApp.toast(mesaj, tur);
  }

  /* ================= Veri ================= */

  function tazele() {
    if (!window.HSunucu || !HSunucu.acik()) return Promise.resolve();
    yukleniyor = true;
    render();
    return Promise.all([
      HSunucu.kutuphaneTazele().then(() => ({
        kayitlar: HSunucu.kayitlar(),
        stoklar: {}
      })),
      HSunucu.projeListe().catch(() => ({ projeler: [] })),
      HSunucu.denetimIzi().catch(() => ({ kayitlar: [] })),
      HSunucu.kullaniciListe().catch(() => ({ kullanicilar: [] }))
    ]).then((sonuc) => {
      veri.kayitlar = HSunucu.kayitlar();
      veri.kullanicilar = sonuc[3].kullanicilar || [];
      /* Stok listesi kütüphane yanıtından geliyor; HSunucu onu bellekte
         tutuyor ama dışa tek tek veriyor. Tüm kimlikleri gezmek yerine
         yanıtı doğrudan okumak gerekirdi — burada kayıt kimliklerinden
         toplanıyor, yerleşikler dahil. */
      veri.stoklar = topluStok();
      veri.projeler = sonuc[1].projeler || [];
      veri.denetim = sonuc[2].kayitlar || [];
      yukleniyor = false;
      render();
    }, (e) => {
      yukleniyor = false;
      bildir(e.message, 'warn');
      render();
    });
  }

  /* Bütün stok numaraları: hem sunucu kayıtları hem YERLEŞİK kayıtlar için.
   * Yerleşiklere de numara girilebiliyor (üstyazım katmanı) ve yöneticinin
   * düzeltmesi gereken numara çoğunlukla orada olur. */
  function topluStok() {
    const cikti = [];
    if (!window.HLibrary) return cikti;
    HLibrary.all().forEach((k) => {
      const s = HSunucu.stok(k.id);
      if (!s) return;
      cikti.push({
        kayitId: k.id,
        ad: k.name || k.id,
        parcaNo: k.partPattern || k.partNumber || '',
        deger: s.deger,
        giren: s.giren,
        giris: s.giris
      });
    });
    return cikti.sort((a, b) => String(b.giris).localeCompare(String(a.giris)));
  }

  function bekleyenler() {
    return veri.kayitlar.filter((k) => k.sunucuDurum === 'dogrulanmamis');
  }

  function aktifKilitler() {
    return veri.projeler.filter((p) => p.kilitHam);
  }

  /* ================= Sekmeler ================= */

  function renderKuyruk() {
    const liste = bekleyenler();
    if (!liste.length) return bos(T('ui.yon.kuyruk.bos'));

    const g = h('div');
    g.appendChild(h('p', 'yon-aciklama', T('ui.yon.kuyruk.aciklama')));

    const { sar, t } = tablo([
      T('ui.yon.k.ad'), T('ui.yon.k.uretici'), T('ui.yon.k.pin'),
      T('ui.yon.k.ekleyen'), T('ui.yon.k.ne zaman'), ''
    ]);

    liste.forEach((k) => {
      const tr = h('tr');
      tr.appendChild(h('td', 'yon-ad', k.name || k.id));
      tr.appendChild(h('td', null, k.manufacturer || '—'));
      tr.appendChild(h('td', 'yon-say', k.fixedPinCount != null ? String(k.fixedPinCount) : '—'));
      tr.appendChild(h('td', null, k.ekleyen || '—'));
      tr.appendChild(h('td', 'yon-sure', gecenSure(k.eklenme)));

      const eylem = h('td', 'yon-eylem');
      eylem.appendChild(dugme(T('ui.yon.k.dogrula'), 'mini-btn primary', () => {
        HSunucu.kutuphaneDurum(k.id, 'dogrulanmis').then(() => {
          bildir(T('ui.yon.k.dogrulandi', { ad: k.name || k.id }));
          tazele();
        }, (e) => bildir(e.message, 'warn'));
      }));
      eylem.appendChild(dugme(T('ui.yon.k.sil'), 'mini-btn danger', () => {
        /* ONAY ŞART: silme, o kaydı kullanan projelerin kütüphane bağını
           kopmuş hâle getirir. Geri alma yolu yok. */
        if (!window.confirm(T('ui.yon.k.silOnay', { ad: k.name || k.id }))) return;
        HSunucu.kutuphaneSil(k.id).then(() => {
          bildir(T('ui.yon.k.silindi', { ad: k.name || k.id }));
          tazele();
        }, (e) => bildir(e.message, 'warn'));
      }));
      tr.appendChild(eylem);
      t.appendChild(tr);
    });

    g.appendChild(sar);
    return g;
  }

  function renderStok() {
    if (!veri.stoklar.length) return bos(T('ui.yon.stok.bos'));

    const g = h('div');
    g.appendChild(h('p', 'yon-aciklama', T('ui.yon.stok.aciklama')));

    const { sar, t } = tablo([
      T('ui.yon.s.kayit'), T('ui.yon.s.numara'),
      T('ui.yon.s.giren'), T('ui.yon.s.ne zaman'), ''
    ]);

    veri.stoklar.forEach((s) => {
      const tr = h('tr');
      const ad = h('td', 'yon-ad');
      ad.appendChild(h('div', null, s.ad));
      if (s.parcaNo) ad.appendChild(h('div', 'yon-alt', s.parcaNo));
      tr.appendChild(ad);

      const dtd = h('td');
      const giris = h('input', 'yon-giris');
      giris.type = 'text';
      giris.value = s.deger;
      dtd.appendChild(giris);
      tr.appendChild(dtd);

      tr.appendChild(h('td', null, s.giren || '—'));
      tr.appendChild(h('td', 'yon-sure', gecenSure(s.giris)));

      const eylem = h('td', 'yon-eylem');
      eylem.appendChild(dugme(T('ui.yon.s.kaydet'), 'mini-btn primary', () => {
        const yeni = giris.value.trim();
        if (yeni === s.deger) { bildir(T('ui.yon.s.degismedi')); return; }
        HLibrary.setStockNoAsync(s.kayitId, yeni).then((r) => {
          if (!r.ok) { bildir(r.sebep, 'warn'); return; }
          bildir(T('ui.yon.s.yazildi', { ad: s.ad }));
          tazele();
        });
      }));
      tr.appendChild(eylem);
      t.appendChild(tr);
    });

    g.appendChild(sar);
    return g;
  }

  function renderKilit() {
    const liste = aktifKilitler();
    if (!liste.length) return bos(T('ui.yon.kilit.bos'));

    const g = h('div');
    g.appendChild(h('p', 'yon-aciklama', T('ui.yon.kilit.aciklama')));

    const { sar, t } = tablo([
      T('ui.yon.l.proje'), T('ui.yon.l.kim'), T('ui.yon.l.alindi'),
      T('ui.yon.l.sinyal'), ''
    ]);

    liste.forEach((p) => {
      const k = p.kilitHam;
      const tr = h('tr');
      if (k.olu) tr.className = 'yon-olu';

      const ad = h('td', 'yon-ad');
      ad.appendChild(h('div', null, p.ad || T('ui.yon.l.adsiz')));
      if (p.dokNo) ad.appendChild(h('div', 'yon-alt', p.dokNo));
      tr.appendChild(ad);

      tr.appendChild(h('td', null, k.uid));
      tr.appendChild(h('td', 'yon-sure', gecenSure(k.alindi)));

      const sinyal = h('td', 'yon-sure');
      /* ÖLÜ KİLİT AYRI GÖSTERİLİR. Ölü kilit zaten kimseyi engellemez —
         sunucu onu yok sayar. Ama yönetici "burada bir sorun var mı"
         diye bakarken canlı olanla karıştırmamalı. */
      if (k.olu) {
        const r = h('span', 'yon-rozet olu', T('ui.yon.l.olu'));
        sinyal.appendChild(r);
        sinyal.appendChild(h('span', 'yon-alt', gecenSure(k.sonCanlilik)));
      } else {
        sinyal.appendChild(h('span', 'yon-rozet canli', T('ui.yon.l.canli')));
      }
      tr.appendChild(sinyal);

      const eylem = h('td', 'yon-eylem');
      eylem.appendChild(dugme(T('ui.yon.l.birak'), 'mini-btn danger', () => {
        if (!k.olu && !window.confirm(T('ui.yon.l.birakOnay', { kim: k.uid }))) return;
        HSunucu.kilitBirak(p.id).then(() => {
          bildir(T('ui.yon.l.birakildi'));
          tazele();
        }, (e) => bildir(e.message, 'warn'));
      }));
      tr.appendChild(eylem);
      t.appendChild(tr);
    });

    g.appendChild(sar);
    return g;
  }

  /* Denetim izi. Ham JSON gösterilmez — okunabilir bir cümleye çevrilir.
   * Ham veriyi göstermek "kayıt var" demektir, "ne olduğunu anlıyorum"
   * demek değildir. */
  const EYLEM_ANAHTAR = {
    'stok-no-yaz': 'ui.yon.d.stok',
    'kutuphane-ekle': 'ui.yon.d.libEkle',
    'kutuphane-guncelle': 'ui.yon.d.libGuncelle',
    'kutuphane-durum': 'ui.yon.d.libDurum',
    'kutuphane-sil': 'ui.yon.d.libSil',
    'proje-olustur': 'ui.yon.d.projeYeni',
    'proje-sil': 'ui.yon.d.projeSil',
    'kilit-zorla-al': 'ui.yon.d.kilitAl'
  };

  function coz(ham) {
    if (!ham) return null;
    try { return JSON.parse(ham); } catch (e) { return null; }
  }

  function denetimCumle(d) {
    const anahtar = EYLEM_ANAHTAR[d.eylem];
    const eski = coz(d.eski), yeni = coz(d.yeni);

    if (d.eylem === 'stok-no-yaz') {
      if (eski && yeni) return T('ui.yon.d.stokDegis', { eski: eski.deger, yeni: yeni.deger });
      if (yeni) return T('ui.yon.d.stokYeni', { deger: yeni.deger });
      return T('ui.yon.d.stokSil', { eski: eski ? eski.deger : '?' });
    }
    if (d.eylem === 'kutuphane-durum' && yeni) {
      return yeni.durum === 'dogrulanmis' ? T('ui.yon.d.dogrulandi') : T('ui.yon.d.dogrulamaKalkti');
    }
    if (d.eylem === 'kutuphane-ekle' && yeni) {
      return T('ui.yon.d.eklendi', { ad: yeni.ad || d.hedef_id, durum: yeni.durum });
    }
    return anahtar ? T(anahtar) : d.eylem;
  }

  function renderDenetim() {
    if (!veri.denetim.length) return bos(T('ui.yon.denetim.bos'));

    const g = h('div');
    g.appendChild(h('p', 'yon-aciklama', T('ui.yon.denetim.aciklama')));

    const { sar, t } = tablo([
      T('ui.yon.d.zaman'), T('ui.yon.d.kim'), T('ui.yon.d.ne'), T('ui.yon.d.hedef')
    ]);

    veri.denetim.forEach((d) => {
      const tr = h('tr');
      const z = h('td', 'yon-sure');
      z.appendChild(h('div', null, gecenSure(d.zaman)));
      z.appendChild(h('div', 'yon-alt', tarihSaat(d.zaman)));
      tr.appendChild(z);
      tr.appendChild(h('td', null, d.uid));
      tr.appendChild(h('td', null, denetimCumle(d)));
      const hedef = h('td', 'yon-hedef');
      hedef.appendChild(h('div', 'yon-alt', d.hedef_tur));
      hedef.appendChild(h('div', null, String(d.hedef_id).slice(0, 28)));
      tr.appendChild(hedef);
      t.appendChild(tr);
    });

    g.appendChild(sar);
    return g;
  }

  /* ================= Kullanıcılar ================= */

  const ROL_SECENEK = ['kullanici', 'yonetici'];   // root buradan atanamaz

  function renderKullanici() {
    const g = h('div');
    g.appendChild(h('p', 'yon-aciklama', T('ui.yon.ku.aciklama')));

    /* Yeni kullanıcı */
    const yeniSar = h('div', 'yon-ku-yeni');
    const yKul = h('input', 'yon-giris'); yKul.type = 'text'; yKul.placeholder = T('ui.yon.ku.kadi');
    const yAd = h('input', 'yon-giris'); yAd.type = 'text'; yAd.placeholder = T('ui.yon.ku.ad');
    const yPar = h('input', 'yon-giris'); yPar.type = 'text'; yPar.placeholder = T('ui.yon.ku.parola');
    const yRol = h('select', 'yon-giris');
    ROL_SECENEK.forEach((r) => { const o = h('option', null, T('ui.yon.ku.rol.' + r)); o.value = r; yRol.appendChild(o); });
    yeniSar.appendChild(yKul); yeniSar.appendChild(yAd); yeniSar.appendChild(yPar); yeniSar.appendChild(yRol);
    yeniSar.appendChild(dugme(T('ui.yon.ku.ekle'), 'mini-btn primary', () => {
      const kadi = yKul.value.trim().toLowerCase();
      if (!/^[a-z0-9._-]{3,32}$/.test(kadi)) { bildir(T('ui.yon.ku.kadiHata'), 'warn'); return; }
      if (yPar.value.length < 4) { bildir(T('ui.yon.ku.parolaHata'), 'warn'); return; }
      HSunucu.kullaniciEkle({ uid: kadi, ad: yAd.value.trim() || kadi, parola: yPar.value, rol: yRol.value })
        .then(() => { bildir(T('ui.yon.ku.eklendi', { ad: kadi })); tazele(); },
          (e) => bildir(e.message, 'warn'));
    }));
    g.appendChild(yeniSar);

    if (!veri.kullanicilar.length) { g.appendChild(bos(T('ui.yon.ku.bos'))); return g; }

    const { sar, t } = tablo([
      T('ui.yon.ku.ad'), T('ui.yon.ku.kadi'), T('ui.yon.ku.rolBaslik'),
      T('ui.yon.ku.durum'), T('ui.yon.ku.sonGiris'), ''
    ]);

    veri.kullanicilar.forEach((u) => {
      const tr = h('tr');
      const kok = u.rol === 'root';

      const ad = h('td', 'yon-ad');
      ad.appendChild(h('div', null, u.ad || u.uid));
      if (!u.parola_var) ad.appendChild(h('div', 'yon-alt', T('ui.yon.ku.parolasiz')));
      tr.appendChild(ad);
      tr.appendChild(h('td', null, u.uid));

      /* Rol */
      const rtd = h('td');
      if (kok) {
        rtd.appendChild(h('span', 'yon-rozet', 'root'));
      } else {
        const sel = h('select', 'yon-giris');
        ROL_SECENEK.forEach((r) => {
          const o = h('option', null, T('ui.yon.ku.rol.' + r)); o.value = r;
          if (r === u.rol) o.selected = true;
          sel.appendChild(o);
        });
        sel.addEventListener('change', () => {
          HSunucu.kullaniciGuncelle(u.uid, { rol: sel.value })
            .then(() => { bildir(T('ui.yon.ku.rolDegisti', { ad: u.uid, rol: sel.value })); tazele(); },
              (e) => { bildir(e.message, 'warn'); tazele(); });
        });
        rtd.appendChild(sel);
      }
      tr.appendChild(rtd);

      /* Durum */
      tr.appendChild(h('td', null, u.aktif ? T('ui.yon.ku.aktif') : T('ui.yon.ku.pasif')));
      tr.appendChild(h('td', 'yon-sure', u.son_giris ? gecenSure(u.son_giris) : '—'));

      /* Eylemler */
      const eylem = h('td', 'yon-eylem');
      if (!kok) {
        eylem.appendChild(dugme(
          u.aktif ? T('ui.yon.ku.pasiflestir') : T('ui.yon.ku.aktiflestir'),
          'mini-btn' + (u.aktif ? ' danger' : ''),
          () => {
            HSunucu.kullaniciGuncelle(u.uid, { aktif: !u.aktif })
              .then(() => { bildir(T('ui.yon.ku.durumDegisti', { ad: u.uid })); tazele(); },
                (e) => bildir(e.message, 'warn'));
          }));
      }
      eylem.appendChild(dugme(T('ui.yon.ku.parolaSifirla'), 'mini-btn', () => {
        const yeni = window.prompt(T('ui.yon.ku.yeniParolaSor', { ad: u.uid }));
        if (yeni == null) return;
        if (yeni.length < 4) { bildir(T('ui.yon.ku.parolaHata'), 'warn'); return; }
        HSunucu.kullaniciGuncelle(u.uid, { parola: yeni })
          .then(() => bildir(T('ui.yon.ku.parolaSifirlandi', { ad: u.uid })),
            (e) => bildir(e.message, 'warn'));
      }));
      tr.appendChild(eylem);
      t.appendChild(tr);
    });

    g.appendChild(sar);
    return g;
  }

  /* ================= Çizim ================= */

  function sayac(id) {
    if (id === 'kuyruk') return bekleyenler().length;
    if (id === 'kilit') return aktifKilitler().filter((p) => !p.kilitHam.olu).length;
    if (id === 'stok') return veri.stoklar.length;
    if (id === 'kullanici') return veri.kullanicilar.filter((u) => !u.aktif).length;
    return 0;
  }

  function renderSekmeler() {
    tabsEl.innerHTML = '';
    SEKMELER.forEach((s) => {
      const b = h('button', 'yon-tab' + (s.id === aktif ? ' aktif' : ''));
      b.type = 'button';
      b.appendChild(h('span', null, T(s.anahtar)));
      const n = sayac(s.id);
      if (n > 0) {
        /* Rozet YALNIZCA sıfırdan büyükken. "0" göstermek, bakılacak bir şey
           varmış izlenimi verir ve rozet anlamını yitirir. */
        b.appendChild(h('span', 'yon-tab-say' + (s.id === 'kuyruk' ? ' vurgu' : ''), String(n)));
      }
      b.addEventListener('click', () => { aktif = s.id; render(); });
      tabsEl.appendChild(b);
    });
  }

  function renderOzet() {
    ozetEl.innerHTML = '';
    const bek = bekleyenler().length;
    const kil = aktifKilitler().filter((p) => !p.kilitHam.olu).length;
    const olu = aktifKilitler().filter((p) => p.kilitHam.olu).length;

    function kart(deger, etiket, vurgu) {
      const k = h('div', 'yon-kart' + (vurgu ? ' vurgu' : ''));
      k.appendChild(h('div', 'yon-kart-say', String(deger)));
      k.appendChild(h('div', 'yon-kart-et', etiket));
      return k;
    }
    ozetEl.appendChild(kart(bek, T('ui.yon.ozet.bekleyen'), bek > 0));
    ozetEl.appendChild(kart(kil, T('ui.yon.ozet.kilit')));
    ozetEl.appendChild(kart(olu, T('ui.yon.ozet.olu'), olu > 0));
    ozetEl.appendChild(kart(veri.projeler.length, T('ui.yon.ozet.proje')));
  }

  function render() {
    if (!overlay) return;
    renderSekmeler();
    renderOzet();
    bodyEl.innerHTML = '';

    if (yukleniyor) {
      bodyEl.appendChild(h('div', 'yon-bos', T('ui.yon.yukleniyor')));
      return;
    }
    if (aktif === 'kuyruk') bodyEl.appendChild(renderKuyruk());
    else if (aktif === 'kullanici') bodyEl.appendChild(renderKullanici());
    else if (aktif === 'stok') bodyEl.appendChild(renderStok());
    else if (aktif === 'kilit') bodyEl.appendChild(renderKilit());
    else bodyEl.appendChild(renderDenetim());
  }

  /* ================= Dış yüzey ================= */

  function acik() { return !!(overlay && overlay.style.display !== 'none'); }

  function ac(sekme) {
    if (!overlay) return;
    if (!window.HSunucu || !HSunucu.acik()) {
      bildir(T('ui.yon.sunucuYok'), 'warn');
      return;
    }
    if (!HSunucu.yonetici()) {
      bildir(T('ui.yon.yetkiYok'), 'warn');
      return;
    }
    if (sekme && SEKMELER.some((s) => s.id === sekme)) aktif = sekme;
    overlay.style.display = 'flex';
    tazele();
  }

  function kapat() { if (overlay) overlay.style.display = 'none'; }

  function init() {
    overlay = document.getElementById('yonOverlay');
    if (!overlay) return;
    tabsEl = document.getElementById('yonTabs');
    bodyEl = document.getElementById('yonBody');
    ozetEl = document.getElementById('yonOzet');

    const kapa = document.getElementById('btnYonKapat');
    if (kapa) kapa.addEventListener('click', kapat);
    const yenile = document.getElementById('btnYonYenile');
    if (yenile) yenile.addEventListener('click', tazele);

    overlay.addEventListener('click', (e) => { if (e.target === overlay) kapat(); });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && acik()) kapat();
    });
  }


  /* ================= Sözlük =================
   * Modül kendi metnini kendi kaydeder — kodun geri kalanındaki desen bu.
   * Metni çağıran ekrana koymak, aynı kavrama iki ekranda iki ad verilmesine
   * yol açar. */
  if (window.HI18n && window.HI18n.register) {
    window.HI18n.register({
      tr: {
        'ui.yon.title': 'Yönetim',
        'ui.yon.yenile': '⟳ Yenile',
        'ui.yon.kapat': 'Kapat',
        'ui.yon.yukleniyor': 'Yükleniyor…',
        'ui.yon.sunucuYok': 'Bu ekran yalnızca sunucu kipinde çalışır.',
        'ui.yon.yetkiYok': 'Bu ekran yönetici yetkisi gerektirir.',
        'ui.yon.tab.kuyruk': 'Doğrulama Kuyruğu',
        'ui.yon.tab.kullanici': 'Kullanıcılar',
        'ui.yon.tab.stok': 'Stok Numaraları',
        'ui.yon.tab.kilit': 'Kilitler',
        'ui.yon.tab.denetim': 'Denetim İzi',
        'ui.yon.ku.aciklama': 'Kullanıcılar giriş ekranından kendileri hesap açar. Buradan rollerini değiştirir, pasifleştirir veya parolalarını sıfırlarsınız. root hesabı değiştirilemez.',
        'ui.yon.ku.bos': 'Henüz kayıtlı kullanıcı yok.',
        'ui.yon.ku.ad': 'Ad soyad',
        'ui.yon.ku.kadi': 'Kullanıcı adı',
        'ui.yon.ku.parola': 'Parola',
        'ui.yon.ku.rolBaslik': 'Rol',
        'ui.yon.ku.durum': 'Durum',
        'ui.yon.ku.sonGiris': 'Son giriş',
        'ui.yon.ku.aktif': 'Aktif',
        'ui.yon.ku.pasif': 'PASİF',
        'ui.yon.ku.parolasiz': 'parola atanmamış',
        'ui.yon.ku.rol.kullanici': 'Kullanıcı',
        'ui.yon.ku.rol.yonetici': 'Yönetici',
        'ui.yon.ku.ekle': '＋ Ekle',
        'ui.yon.ku.eklendi': '{ad} eklendi.',
        'ui.yon.ku.kadiHata': 'Kullanıcı adı 3-32 karakter olmalı (küçük harf, rakam, . _ -).',
        'ui.yon.ku.parolaHata': 'Parola en az 4 karakter olmalı.',
        'ui.yon.ku.rolDegisti': '{ad} rolü: {rol}',
        'ui.yon.ku.aktiflestir': 'Aktifleştir',
        'ui.yon.ku.pasiflestir': 'Pasifleştir',
        'ui.yon.ku.durumDegisti': '{ad} güncellendi.',
        'ui.yon.ku.parolaSifirla': 'Parola sıfırla',
        'ui.yon.ku.yeniParolaSor': '{ad} için yeni parola:',
        'ui.yon.ku.parolaSifirlandi': '{ad} parolası değiştirildi.',
        'ui.yon.ozet.bekleyen': 'Bekleyen doğrulama',
        'ui.yon.ozet.kilit': 'Canlı kilit',
        'ui.yon.ozet.olu': 'Ölü kilit',
        'ui.yon.ozet.proje': 'Toplam proje',
        'ui.yon.sure.simdi': 'az önce',
        'ui.yon.sure.dk': '{n} dk önce',
        'ui.yon.sure.sa': '{n} saat önce',
        'ui.yon.sure.gun': '{n} gün önce',
        'ui.yon.kuyruk.bos': 'Bekleyen doğrulama yok. Kütüphaneye eklenen her kayıt onaylanmış durumda.',
        'ui.yon.kuyruk.aciklama': 'Kullanıcıların eklediği kayıtlar DOĞRULANMAMIŞ olarak açılır ve rozetleri malzeme listesine kadar gider. Doğruladığınızda rozet kalkar. Kaydı silmek, onu kullanan projelerin kütüphane bağını koparır.',
        'ui.yon.k.ad': 'Kayıt',
        'ui.yon.k.uretici': 'Üretici',
        'ui.yon.k.pin': 'Pin',
        'ui.yon.k.ekleyen': 'Ekleyen',
        'ui.yon.k.ne zaman': 'Eklenme',
        'ui.yon.k.dogrula': 'Doğrula',
        'ui.yon.k.sil': 'Sil',
        'ui.yon.k.dogrulandi': '{ad} doğrulandı.',
        'ui.yon.k.silindi': '{ad} kütüphaneden silindi.',
        'ui.yon.k.silOnay': '"{ad}" kütüphaneden silinecek. Bu kaydı kullanan projelerin kütüphane bağı kopar ve parça numaraları düşer. Geri alınamaz. Devam edilsin mi?',
        'ui.yon.stok.bos': 'Henüz hiç EHSİM stok numarası girilmemiş.',
        'ui.yon.stok.aciklama': 'Kullanıcılar boş bir numarayı doldurabilir ve 15 dakika içinde düzeltebilir. Süre dolduktan sonra yalnızca siz değiştirebilirsiniz. Her değişiklik denetim izine yazılır.',
        'ui.yon.s.kayit': 'Kayıt',
        'ui.yon.s.numara': 'EHSİM Stok No',
        'ui.yon.s.giren': 'Giren',
        'ui.yon.s.ne zaman': 'Giriş',
        'ui.yon.s.kaydet': 'Kaydet',
        'ui.yon.s.degismedi': 'Değer değişmedi.',
        'ui.yon.s.yazildi': '{ad} için stok numarası güncellendi.',
        'ui.yon.kilit.bos': 'Şu anda hiçbir proje kilitli değil.',
        'ui.yon.kilit.aciklama': 'Bir projeyi ilk açan yazma kilidini alır. Canlılık sinyali 5 dakika kesilirse kilit kendiliğinden düşer; ölü kilitler zaten kimseyi engellemez. Canlı bir kilidi devralmak, o kişinin kaydedememesine yol açar ve denetim izine yazılır.',
        'ui.yon.l.proje': 'Proje',
        'ui.yon.l.kim': 'Kilitleyen',
        'ui.yon.l.alindi': 'Alındı',
        'ui.yon.l.sinyal': 'Sinyal',
        'ui.yon.l.birak': 'Kilidi Bırak',
        'ui.yon.l.birakildi': 'Kilit bırakıldı.',
        'ui.yon.l.birakOnay': 'Kilit şu anda {kim} kullanıcısında ve CANLI. Devralırsanız o kişi kaydedemez ve ekranında uyarı görür. Devam edilsin mi?',
        'ui.yon.l.canli': 'Canlı',
        'ui.yon.l.olu': 'Ölü',
        'ui.yon.l.adsiz': '(adsız proje)',
        'ui.yon.denetim.bos': 'Denetim izinde henüz kayıt yok.',
        'ui.yon.denetim.aciklama': 'Kim, ne zaman, neyi değiştirdi. Bu kayıtlar yalnızca EKLENİR — silinmez ve düzenlenmez.',
        'ui.yon.d.zaman': 'Zaman',
        'ui.yon.d.kim': 'Kullanıcı',
        'ui.yon.d.ne': 'İşlem',
        'ui.yon.d.hedef': 'Hedef',
        'ui.yon.d.stok': 'Stok numarası yazıldı',
        'ui.yon.d.stokYeni': 'Stok numarası girildi: {deger}',
        'ui.yon.d.stokDegis': 'Stok numarası değiştirildi: {eski} → {yeni}',
        'ui.yon.d.stokSil': 'Stok numarası silindi ({eski})',
        'ui.yon.d.libEkle': 'Kütüphaneye kayıt eklendi',
        'ui.yon.d.eklendi': '{ad} kütüphaneye eklendi ({durum})',
        'ui.yon.d.libGuncelle': 'Kütüphane kaydı güncellendi',
        'ui.yon.d.libDurum': 'Kayıt durumu değiştirildi',
        'ui.yon.d.dogrulandi': 'Kayıt DOĞRULANDI',
        'ui.yon.d.dogrulamaKalkti': 'Kaydın doğrulaması kaldırıldı',
        'ui.yon.d.libSil': 'Kütüphane kaydı silindi',
        'ui.yon.d.projeYeni': 'Proje oluşturuldu',
        'ui.yon.d.projeSil': 'Proje silindi',
        'ui.yon.d.kilitAl': 'Kilit yönetici tarafından devralındı',
      },
      en: {
        'ui.yon.title': 'Administration',
        'ui.yon.yenile': '⟳ Refresh',
        'ui.yon.kapat': 'Close',
        'ui.yon.yukleniyor': 'Loading…',
        'ui.yon.sunucuYok': 'This screen only works in server mode.',
        'ui.yon.yetkiYok': 'This screen requires administrator rights.',
        'ui.yon.tab.kuyruk': 'Approval Queue',
        'ui.yon.tab.kullanici': 'Users',
        'ui.yon.tab.stok': 'Stock Numbers',
        'ui.yon.tab.kilit': 'Locks',
        'ui.yon.ku.aciklama': 'Users create their own accounts from the sign-in screen. Here you change their roles, deactivate them or reset passwords. The root account cannot be changed.',
        'ui.yon.ku.bos': 'No users yet.',
        'ui.yon.ku.ad': 'Full name',
        'ui.yon.ku.kadi': 'Username',
        'ui.yon.ku.parola': 'Password',
        'ui.yon.ku.rolBaslik': 'Role',
        'ui.yon.ku.durum': 'Status',
        'ui.yon.ku.sonGiris': 'Last sign-in',
        'ui.yon.ku.aktif': 'Active',
        'ui.yon.ku.pasif': 'INACTIVE',
        'ui.yon.ku.parolasiz': 'no password set',
        'ui.yon.ku.rol.kullanici': 'User',
        'ui.yon.ku.rol.yonetici': 'Administrator',
        'ui.yon.ku.ekle': '＋ Add',
        'ui.yon.ku.eklendi': '{ad} added.',
        'ui.yon.ku.kadiHata': 'Username must be 3-32 chars (lowercase, digits, . _ -).',
        'ui.yon.ku.parolaHata': 'Password must be at least 4 characters.',
        'ui.yon.ku.rolDegisti': '{ad} role: {rol}',
        'ui.yon.ku.aktiflestir': 'Activate',
        'ui.yon.ku.pasiflestir': 'Deactivate',
        'ui.yon.ku.durumDegisti': '{ad} updated.',
        'ui.yon.ku.parolaSifirla': 'Reset password',
        'ui.yon.ku.yeniParolaSor': 'New password for {ad}:',
        'ui.yon.ku.parolaSifirlandi': "{ad}'s password changed.",
        'ui.yon.tab.denetim': 'Audit Trail',
        'ui.yon.ozet.bekleyen': 'Awaiting approval',
        'ui.yon.ozet.kilit': 'Live locks',
        'ui.yon.ozet.olu': 'Stale locks',
        'ui.yon.ozet.proje': 'Total projects',
        'ui.yon.sure.simdi': 'just now',
        'ui.yon.sure.dk': '{n} min ago',
        'ui.yon.sure.sa': '{n} h ago',
        'ui.yon.sure.gun': '{n} d ago',
        'ui.yon.kuyruk.bos': 'Nothing awaiting approval. Every library entry is verified.',
        'ui.yon.kuyruk.aciklama': 'Entries added by users open as UNVERIFIED and carry that badge all the way into the Bill of Materials. Approving removes the badge. Deleting an entry detaches the library link in every project that uses it.',
        'ui.yon.k.ad': 'Entry',
        'ui.yon.k.uretici': 'Manufacturer',
        'ui.yon.k.pin': 'Pins',
        'ui.yon.k.ekleyen': 'Added by',
        'ui.yon.k.ne zaman': 'Added',
        'ui.yon.k.dogrula': 'Approve',
        'ui.yon.k.sil': 'Delete',
        'ui.yon.k.dogrulandi': '{ad} approved.',
        'ui.yon.k.silindi': '{ad} deleted from the library.',
        'ui.yon.k.silOnay': '"{ad}" will be deleted from the library. Projects using it lose their library link and their part numbers. This cannot be undone. Continue?',
        'ui.yon.stok.bos': 'No EHSİM stock numbers entered yet.',
        'ui.yon.stok.aciklama': 'Users can fill an empty number and correct it within 15 minutes. After that only you can change it. Every change is written to the audit trail.',
        'ui.yon.s.kayit': 'Entry',
        'ui.yon.s.numara': 'EHSİM Stock No',
        'ui.yon.s.giren': 'Entered by',
        'ui.yon.s.ne zaman': 'Entered',
        'ui.yon.s.kaydet': 'Save',
        'ui.yon.s.degismedi': 'Value unchanged.',
        'ui.yon.s.yazildi': 'Stock number updated for {ad}.',
        'ui.yon.kilit.bos': 'No project is currently locked.',
        'ui.yon.kilit.aciklama': 'The first person to open a project takes the write lock. If the heartbeat stops for 5 minutes the lock expires on its own; stale locks block nobody. Taking over a live lock stops that person from saving and is written to the audit trail.',
        'ui.yon.l.proje': 'Project',
        'ui.yon.l.kim': 'Held by',
        'ui.yon.l.alindi': 'Taken',
        'ui.yon.l.sinyal': 'Heartbeat',
        'ui.yon.l.birak': 'Release Lock',
        'ui.yon.l.birakildi': 'Lock released.',
        'ui.yon.l.birakOnay': 'The lock is held by {kim} and is LIVE. Taking it over stops them from saving and shows a warning on their screen. Continue?',
        'ui.yon.l.canli': 'Live',
        'ui.yon.l.olu': 'Stale',
        'ui.yon.l.adsiz': '(untitled project)',
        'ui.yon.denetim.bos': 'No entries in the audit trail yet.',
        'ui.yon.denetim.aciklama': 'Who changed what, and when. These records are APPEND ONLY — never edited, never deleted.',
        'ui.yon.d.zaman': 'When',
        'ui.yon.d.kim': 'User',
        'ui.yon.d.ne': 'Action',
        'ui.yon.d.hedef': 'Target',
        'ui.yon.d.stok': 'Stock number written',
        'ui.yon.d.stokYeni': 'Stock number entered: {deger}',
        'ui.yon.d.stokDegis': 'Stock number changed: {eski} → {yeni}',
        'ui.yon.d.stokSil': 'Stock number cleared ({eski})',
        'ui.yon.d.libEkle': 'Library entry added',
        'ui.yon.d.eklendi': '{ad} added to the library ({durum})',
        'ui.yon.d.libGuncelle': 'Library entry updated',
        'ui.yon.d.libDurum': 'Entry status changed',
        'ui.yon.d.dogrulandi': 'Entry APPROVED',
        'ui.yon.d.dogrulamaKalkti': 'Entry approval withdrawn',
        'ui.yon.d.libSil': 'Library entry deleted',
        'ui.yon.d.projeYeni': 'Project created',
        'ui.yon.d.projeSil': 'Project deleted',
        'ui.yon.d.kilitAl': 'Lock taken over by an administrator',
      }
    });
  }

  window.HYonetim = { init: init, ac: ac, kapat: kapat, acik: acik, tazele: tazele };
})();
