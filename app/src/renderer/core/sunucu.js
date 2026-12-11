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

  /* API yolu uygulamanın KÖKÜNE göredir, mutlak değildir.
   *
   * Uygulama ters vekilin arkasında bir ALT DİZİNDEN sunulabilir
   * (uygulama.ehsim.net/kablaj/). Sabit '/api' yazılırsa istek
   * uygulama.ehsim.net/api adresine gider — /kablaj/api'ye değil — ve
   * sunucu kipi SESSİZCE çalışmaz: HSunucu.baslat() 404 alır, uygulama
   * tek kullanıcı kipine düşer, kimse hata görmez.
   *
   * window.location.pathname'den kök çıkarılır: '/kablaj/index.html' ve
   * '/kablaj/' -> '/kablaj/api';  '/' ve '/index.html' -> '/api'. */
  var API = (function () {
    var yol = String(window.location.pathname || '/').replace(/[^/]*$/, '');
    return yol.replace(/\/$/, '') + '/api';
  })();

  var durum = {
    acik: false,          // sunucu kipi mi (giriş yapılmış)
    girisGerekli: false,  // sunucu VAR ama giriş yapılmamış -> giriş ekranı
    ben: null,            // { uid, ad, admin, rol, kaynak, pdfSunucu, ... }
    kayitlar: [],         // sunucudaki kütüphane kayıtları
    stoklar: {},          // { kayitId: { deger, giren, giris } }
    hazir: false
  };

  /* Parola hash'i İSTEMCİDE üretilir (SubtleCrypto, SHA-256 hex). Düz parola
   * sunucuya hiç gitmez. malzeme_talep ile aynı biçim. Güvenli bağlam
   * (HTTPS ya da localhost) şart — üretimde HTTPS zaten zorunlu. */
  function parolaHash(duz) {
    var enc = new TextEncoder().encode(String(duz));
    return crypto.subtle.digest('SHA-256', enc).then(function (buf) {
      var b = new Uint8Array(buf);
      var s = '';
      for (var i = 0; i < b.length; i++) s += ('0' + b[i].toString(16)).slice(-2);
      return s;
    });
  }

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
    const controller = new AbortController();
    ayar.signal = controller.signal;
    const timer = setTimeout(() => controller.abort(), 12000);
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
    }).finally(() => clearTimeout(timer));
  }

  /* ================= Açılış ================= */

  /* -> Promise<'acik' | 'giris' | 'yok'>
   *
   *   'acik'  sunucu var, giriş yapılmış -> merkezî kip
   *   'giris' sunucu var, giriş YOK      -> app.js giriş ekranını gösterir
   *   'yok'   sunucu yok                 -> tek kullanıcı kipi (Electron/dosya)
   */
  function baslat() {
    return istek('GET', '/ben').then(function (ben) {
      // A static host can return its HTML start page with HTTP 200 at /api/ben.
      // Only a real user record enables the application server.
      if (!ben || typeof ben.uid !== 'string' || !ben.uid.trim()) {
        throw new Error('Invalid /api/ben response');
      }
      durum.acik = true;
      durum.girisGerekli = false;
      durum.ben = ben;
      return kutuphaneTazele().then(function () {
        durum.hazir = true;
        return 'acik';
      });
    }).catch(function (err) {
      durum.hazir = true;
      durum.acik = false;
      durum.ben = null;
      durum.girisGerekli = false;
      if (err && err.kod === 401 && err.govde && err.govde.girisGerekli) {
        durum.girisGerekli = true;
        return 'giris';
      }
      /* Sunucu yok. SESSİZCE tek kullanıcı kipi — Electron'da ve dosyadan
         açılışta normal durum. */
      return 'yok';
    });
  }

  /* Giriş.
   *   kimlikKipi 'yerel'  -> parola istemcide hash'lenir, sifreHash gönderilir
   *   kimlikKipi 'ldap'   -> düz parola gönderilir (HTTPS), sunucu LDAP'a bind eder
   *   kimlikKipi 'karma'  -> ikisi de gönderilir
   * Başarılıysa sunucu çerezi kurar; app.js sayfayı yeniler. */
  function giris(kullanici, duzParola, kimlikKipi) {
    var kip = kimlikKipi || 'yerel';
    var govde = { kullanici: kullanici };
    if (kip === 'ldap' || kip === 'karma') govde.parola = duzParola;
    var p = (kip === 'yerel' || kip === 'karma')
      ? parolaHash(duzParola).then(function (h) { govde.sifreHash = h; })
      : Promise.resolve();
    return p.then(function () { return istek('POST', '/giris', govde); });
  }

  /* Kendi kendine kayıt (yalnız yerel/karma kimlik + kayıt açıkken).
   * 'acik' -> hemen giriş (çerez), 'onay' -> { onayBekliyor:true }, aksi -> hata. */
  function kayit(kullanici, ad, duzParola) {
    return parolaHash(duzParola).then(function (h) {
      return istek('POST', '/kayit', { kullanici: kullanici, ad: ad, sifreHash: h });
    });
  }

  /* Giriş ekranı için: { kimlik: 'yerel'|'ldap'|'karma', kayit: 'acik'|'onay'|'kapali' } */
  function girisBilgi() {
    return istek('GET', '/giris-bilgi').then(function (y) {
      return { kimlik: (y && y.kimlik) || 'yerel', kayit: (y && y.kayit) || 'kapali' };
    }).catch(function () { return { kimlik: 'yerel', kayit: 'kapali' }; });
  }

  function cikis() {
    return istek('POST', '/cikis').catch(function () { /* yine de çıkılır */ })
      .then(function () { durum.acik = false; durum.ben = null; durum.girisGerekli = true; });
  }

  function parolaDegistir(eskiDuz, yeniDuz) {
    return Promise.all([
      eskiDuz ? parolaHash(eskiDuz) : Promise.resolve(null),
      parolaHash(yeniDuz)
    ]).then(function (h) {
      return istek('POST', '/parola', { eskiSifreHash: h[0], yeniSifreHash: h[1] });
    });
  }

  /* ================= Kullanıcı yönetimi (yönetici) ================= */

  function kullaniciListe() { return istek('GET', '/kullanicilar'); }
  function kullaniciEkle(veri) {
    var g = { uid: veri.uid, ad: veri.ad, rol: veri.rol, sicil: veri.sicil };
    var p = veri.parola ? parolaHash(veri.parola) : Promise.resolve(null);
    return p.then(function (h) { g.sifreHash = h; return istek('POST', '/kullanicilar', g); });
  }
  function kullaniciGuncelle(uid, alanlar) {
    var g = {};
    ['ad', 'rol', 'sicil', 'aktif'].forEach(function (a) {
      if (alanlar[a] !== undefined) g[a] = alanlar[a];
    });
    var p = alanlar.parola ? parolaHash(alanlar.parola) : Promise.resolve(undefined);
    return p.then(function (h) {
      if (h !== undefined) g.sifreHash = h;
      return istek('PUT', '/kullanicilar/' + encodeURIComponent(uid), g);
    });
  }

  /* ================= Doğrudan PDF ================= */

  /* Sunucu başsız Chrome'la PDF üretir ve indirtir. Sunucuda Chrome yoksa
   * durum.ben.pdfSunucu false'tur; çağıran o zaman eski yola düşer. */
  function pdfUret(html, isim) {
    return fetch(API + '/pdf', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Accept': 'application/pdf' },
      cache: 'no-store',
      body: JSON.stringify({ html: html, isim: isim || 'harness' })
    }).then(function (y) {
      if (!y.ok) {
        return y.text().then(function (m) {
          var j = null; try { j = JSON.parse(m); } catch (e) {}
          var e2 = new Error((j && j.hata) || ('PDF hatası ' + y.status));
          e2.kod = y.status;
          throw e2;
        });
      }
      return y.blob();
    });
  }

  function pdfSunucuVar() { return !!(durum.ben && durum.ben.pdfSunucu); }

  function acik() { return durum.acik; }
  function girisGerekli() { return durum.girisGerekli; }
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

  function kutuphaneAktar(records, mode, expected) {
    return istek('POST','/kutuphane/aktar',{records:records,mode:mode,expected:expected}).then(function(y) {
      return kutuphaneTazele().then(function(){return y;});
    });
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

  function projeKaydet(id, icerik, tur, beklenenSurum) {
    return istek('PUT', '/proje/' + encodeURIComponent(id), { icerik: icerik, tur: tur || 'kayit', beklenenSurum: beklenenSurum });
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
    girisGerekli: girisGerekli,
    ben: ben,
    yonetici: yonetici,

    giris: giris,
    kayit: kayit,
    girisBilgi: girisBilgi,
    cikis: cikis,
    parolaDegistir: parolaDegistir,
    kullaniciListe: kullaniciListe,
    kullaniciEkle: kullaniciEkle,
    kullaniciGuncelle: kullaniciGuncelle,

    pdfUret: pdfUret,
    pdfSunucuVar: pdfSunucuVar,

    kutuphaneTazele: kutuphaneTazele,
    kayitlar: kayitlar,
    stok: stok,
    stokDeger: stokDeger,
    stokYazilabilir: stokYazilabilir,
    stokYaz: stokYaz,
    kutuphaneyeEkle: kutuphaneyeEkle,
    kutuphaneGuncelle: kutuphaneGuncelle,
    kutuphaneAktar: kutuphaneAktar,
    kutuphaneSil: kutuphaneSil,
    kutuphaneDurum: kutuphaneDurum,

    kurtarmaListe: () => istek('GET', '/kurtarma'),
    kurtarmaYaz: (id, kayit) => istek('PUT', '/kurtarma/' + encodeURIComponent(id), { kayit }),
    kurtarmaSil: (id) => istek('DELETE', '/kurtarma/' + encodeURIComponent(id)),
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
