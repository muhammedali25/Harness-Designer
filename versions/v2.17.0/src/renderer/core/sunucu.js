/* Sunucu istemcisi — HSunucu.
 *
 * SUNUCU VARSA uygulama merkezî kipe geçer: projeler ve kütüphane sunucuda,
 * kütüphane herkeste ORTAK. Sunucu yoksa hiçbir şey değişmez ve uygulama
 * bugünkü gibi tek başına çalışır — Electron'da ve dosyadan açıldığında.
 *
 * TESPİT AÇILIŞTA BİR KEZ. /api/ben yanıt verirse sunucu kipi açıktır. Her
 * çağrıda yoklamak, sunucusuz kurulumda her işlemi bir başarısız istek kadar
 * geciktirirdi.
 *
 * ================= KÜTÜPHANE NEDEN BELLEĞE ALINIYOR =================
 * data/library.js'in okuma fonksiyonları (getCustom, getStockNo, all…)
 * EŞZAMANLIDIR ve arayüzün her yerinden çağrılır. Sunucuya taşırken bunları
 * async yapmak, async'i çağrı zincirinde yukarı doğru yayardı — denetçi,
 * kanvas, malzeme listesi, DRC… hepsi.
 *
 * Bunun yerine kütüphane AÇILIŞTA BİR KEZ indirilip bellekte tutulur:
 *   okumalar  -> eşzamanlı kalır, tek bir çağrı yeri değişmez
 *   yazmalar  -> eşzamansız olur; zaten kullanıcının düğmeye bastığı,
 *                sayıca az yerlerdir
 * Yazma başarılı olunca bellekteki kopya tazelenir.
 */
(function () {
  'use strict';

  var API = '/api';

  var durum = {
    acik: false,          // sunucu kipi mi
    ben: null,            // { uid, ad, admin, duzeltmeSuresiDk, kilitZamanAsimiDk }
    kayitlar: [],         // sunucudaki kütüphane kayıtları
    stoklar: {},          // { kayitId: { deger, giren, giris } }
    hazir: false
  };

  /* ================= Alt seviye ================= */

  function istek(yontem, yol, govde) {
    var ayar = {
      method: yontem,
      headers: { 'Accept': 'application/json' },
      cache: 'no-store'
    };
    if (govde !== undefined && govde !== null) {
      ayar.headers['Content-Type'] = 'application/json';
      ayar.body = JSON.stringify(govde);
    }
    return fetch(API + yol, ayar).then(function (y) {
      return y.text().then(function (m) {
        var j = null;
        try { j = m ? JSON.parse(m) : null; } catch (e) { /* metin cevap */ }
        if (!y.ok) {
          var e2 = new Error((j && j.hata) || ('sunucu hatası ' + y.status));
          e2.kod = y.status;
          e2.govde = j;
          throw e2;
        }
        return j;
      });
    });
  }

  /* ================= Açılış ================= */

  /* -> Promise<bool>  sunucu kipi açıldı mı */
  function baslat() {
    return istek('GET', '/ben').then(function (ben) {
      durum.acik = true;
      durum.ben = ben;
      return kutuphaneTazele().then(function () {
        durum.hazir = true;
        return true;
      });
    }).catch(function () {
      /* Sunucu yok ya da kimlik verilmemiş. SESSİZCE tek kullanıcı kipinde
         devam edilir — bu, Electron'da ve dosyadan açılışta normal durumdur. */
      durum.acik = false;
      durum.hazir = true;
      return false;
    });
  }

  function acik() { return durum.acik; }
  function ben() { return durum.ben; }
  function yonetici() { return !!(durum.ben && durum.ben.admin); }

  /* ================= Kütüphane ================= */

  function kutuphaneTazele() {
    if (!durum.acik) return Promise.resolve();
    return istek('GET', '/kutuphane').then(function (y) {
      durum.kayitlar = (y && y.kayitlar) || [];
      durum.stoklar = (y && y.stoklar) || {};
    });
  }

  /* Eşzamanlı okumalar — bellekteki kopyadan. */
  function kayitlar() { return durum.kayitlar.slice(); }

  function stok(kayitId) { return durum.stoklar[kayitId] || null; }

  function stokDeger(kayitId) {
    var s = durum.stoklar[kayitId];
    return s ? s.deger : '';
  }

  /* Bu kullanıcı bu stok numarasını YAZABİLİR Mİ?
   *
   * Kural sunucuda da uygulanıyor (sunucu/yetki.js) — burası yalnızca ARAYÜZ
   * içindir: alanı kilitli göstermek ve SEBEBİNİ yazmak için. İstemcideki
   * kontrol bir güvenlik önlemi DEĞİLDİR; sunucu her hâlükârda reddeder. */
  function stokYazilabilir(kayitId) {
    if (!durum.acik) return { izin: true, sebep: '' };
    if (yonetici()) return { izin: true, sebep: '' };

    var s = durum.stoklar[kayitId];
    if (!s || !String(s.deger || '').trim()) return { izin: true, sebep: '' };

    var sure = (durum.ben && durum.ben.duzeltmeSuresiDk) || 15;
    if (s.giren === durum.ben.uid) {
      var gecenDk = (Date.now() - new Date(s.giris).getTime()) / 60000;
      if (gecenDk <= sure) {
        return { izin: true, sebep: '', kalanDk: Math.max(1, Math.ceil(sure - gecenDk)) };
      }
      return {
        izin: false,
        sebep: 'Bu numarayı siz girdiniz ama ' + sure +
          ' dakikalık düzeltme süresi doldu. Değiştirmek için yöneticiye başvurun.'
      };
    }
    return {
      izin: false,
      sebep: 'Bu numara ' + tarih(s.giris) + ' tarihinde ' + s.giren +
        ' tarafından girildi. Değiştirmek için yöneticiye başvurun.'
    };
  }

  function stokYaz(kayitId, deger) {
    if (!durum.acik) return Promise.resolve(null);
    return istek('PUT', '/stok/' + encodeURIComponent(kayitId), { deger: deger })
      .then(function (y) {
        if (y && y.deger) {
          durum.stoklar[kayitId] = { deger: y.deger, giren: y.giren, giris: y.giris };
        } else {
          delete durum.stoklar[kayitId];
        }
        return y;
      });
  }

  function kutuphaneyeEkle(veri) {
    return istek('POST', '/kutuphane', { veri: veri }).then(function (y) {
      return kutuphaneTazele().then(function () { return y; });
    });
  }

  function kutuphaneGuncelle(id, veri) {
    return istek('PUT', '/kutuphane/' + encodeURIComponent(id), { veri: veri })
      .then(function (y) { return kutuphaneTazele().then(function () { return y; }); });
  }

  function kutuphaneSil(id) {
    return istek('DELETE', '/kutuphane/' + encodeURIComponent(id))
      .then(function (y) { return kutuphaneTazele().then(function () { return y; }); });
  }

  function kutuphaneDurum(id, yeniDurum) {
    return istek('POST', '/kutuphane/' + encodeURIComponent(id) + '/durum', { durum: yeniDurum })
      .then(function (y) { return kutuphaneTazele().then(function () { return y; }); });
  }

  /* ================= Projeler ================= */

  function projeListe() { return istek('GET', '/proje'); }
  function projeAc(id) { return istek('GET', '/proje/' + encodeURIComponent(id)); }
  function projeOlustur(icerik) { return istek('POST', '/proje', { icerik: icerik }); }

  function projeKaydet(id, icerik, tur) {
    return istek('PUT', '/proje/' + encodeURIComponent(id), { icerik: icerik, tur: tur || 'kayit' });
  }

  function projeSil(id) { return istek('DELETE', '/proje/' + encodeURIComponent(id)); }
  function kilitBirak(id) { return istek('DELETE', '/proje/' + encodeURIComponent(id) + '/kilit'); }
  function canlilik(id) { return istek('POST', '/proje/' + encodeURIComponent(id) + '/canlilik'); }
  function surumListe(id) { return istek('GET', '/proje/' + encodeURIComponent(id) + '/surumler'); }
  function surumAl(id, no) { return istek('GET', '/proje/' + encodeURIComponent(id) + '/surum/' + no); }

  function denetimIzi() { return istek('GET', '/yonetim/denetim'); }

  /* ================= Yardımcı ================= */

  function tarih(iso) {
    var d = new Date(iso);
    if (!isFinite(d.getTime())) return '?';
    function ik(n) { return String(n).length < 2 ? '0' + n : String(n); }
    return ik(d.getDate()) + '.' + ik(d.getMonth() + 1) + '.' + d.getFullYear();
  }

  window.HSunucu = {
    baslat: baslat,
    acik: acik,
    ben: ben,
    yonetici: yonetici,

    kutuphaneTazele: kutuphaneTazele,
    kayitlar: kayitlar,
    stok: stok,
    stokDeger: stokDeger,
    stokYazilabilir: stokYazilabilir,
    stokYaz: stokYaz,
    kutuphaneyeEkle: kutuphaneyeEkle,
    kutuphaneGuncelle: kutuphaneGuncelle,
    kutuphaneSil: kutuphaneSil,
    kutuphaneDurum: kutuphaneDurum,

    projeListe: projeListe,
    projeAc: projeAc,
    projeOlustur: projeOlustur,
    projeKaydet: projeKaydet,
    projeSil: projeSil,
    kilitBirak: kilitBirak,
    canlilik: canlilik,
    surumListe: surumListe,
    surumAl: surumAl,
    denetimIzi: denetimIzi,

    tarih: tarih
  };
})();
